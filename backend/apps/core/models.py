from zoneinfo import available_timezones

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.db import models, transaction
from django.db.models import F, Q
from django.utils import timezone
from phonenumber_field.modelfields import PhoneNumberField

#   - Site (name, callback number, hours, after-hours text)
#   - StaffUser (name, role: nurse/admin/approver, site)  -- caregivers never log in
#   - CareTaskTemplate (task type, site, version, status, content JSON, source document)
#   - Approval (template version, approver, role, date)  -- locks the version
#   - Event (enrollment?, type, time)  -- anonymous aggregate counts in education mode

def validate_timezone(value):
    if value not in available_timezones():
        raise ValidationError(f"{value} is not a valid IANA time zone.")


# Site defines information associated with registered partners (i.e. suregery centers)
class Site(models.Model):
    name = models.CharField(max_length=100, unique=True)
    callback_number = PhoneNumberField(region="US")
    time_zone = models.CharField(
        max_length=64, default="America/Chicago", validators=[validate_timezone]
    )
    after_hours_text = models.TextField(blank=True)

    def __str__(self):
        return self.name

# SiteHours is a foreign table to store site's hours (each row is an open window)
class SiteHours(models.Model):
    class Weekday(models.IntegerChoices):
        MONDAY = 0
        TUESDAY = 1
        WEDNESDAY = 2
        THURSDAY = 3
        FRIDAY = 4
        SATURDAY = 5
        SUNDAY = 6

    site = models.ForeignKey(Site, on_delete=models.CASCADE, related_name="hours")
    weekday = models.IntegerField(choices=Weekday.choices)
    opens_at = models.TimeField()
    closes_at = models.TimeField()

    class Meta:
        ordering = ["site", "weekday", "opens_at"] # default sort order for querying
        constraints = [ # rules enforced by SQL
            models.CheckConstraint(
                condition=Q(closes_at__gt=F("opens_at")),
                name="sitehours_close_after_open",
            ),
            models.UniqueConstraint(
                fields=["site", "weekday", "opens_at"],
                name="sitehours_unique_window_start",
            ),
        ]

    def __str__(self): 
        return f"{self.site}: {self.get_weekday_display()} {self.opens_at:%H:%M}-{self.closes_at:%H:%M}"


# User Staff model defines username, password hashing, first and last name fields automatically along with role and site
class User(AbstractUser): 
    class Role(models.TextChoices):
        NURSE = "nurse", "Nurse"
        ADMIN = "admin", "Admin"
        APPROVER = "approver", "Approver"

    role = models.CharField(max_length=20, choices=Role.choices, default=Role.NURSE)
    site = models.ForeignKey(
        Site,
        on_delete=models.PROTECT,
        related_name="staff",
        null=True,
        blank=True,
    )

# CareTask Template defines structures of each care task guide (i.e. incision_care)
class CareTaskTemplate(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        APPROVED = "approved", "Approved"
        RETIRED = "retired", "Retired"

    LOCKED_FIELDS = ["site_id", "task_type", "title", "version", "content", "source_document"]

    site = models.ForeignKey(Site, on_delete=models.PROTECT, related_name="templates")
    task_type = models.SlugField(max_length=50)
    title = models.CharField(max_length=200)
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)
    content = models.JSONField(default=dict)
    source_document = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["site", "task_type", "-version"]
        constraints = [
            models.UniqueConstraint(fields=["site", "task_type", "version"], name="template_unique_version"),
            models.UniqueConstraint(
                fields=["site", "task_type"],
                condition=Q(status="approved"),
                name="template_one_approved_per_task",
            ),
        ]

    def __str__(self):
        return f"{self.title} v{self.version} ({self.status})"

    def save(self, *args, **kwargs):
        if self.pk:
            old = type(self).objects.get(pk=self.pk)
            if old.status != self.Status.DRAFT:
                changed = [f for f in self.LOCKED_FIELDS if getattr(old, f) != getattr(self, f)]
                if changed:
                    raise ValidationError(f"Version is {old.status} and locked. Changed: {', '.join(changed)}")
        super().save(*args, **kwargs)

    @transaction.atomic
    def approve(self, user):
        if user.role != User.Role.APPROVER:
            raise ValidationError("Only an approver can approve a guide.")
        if self.status != self.Status.DRAFT:
            raise ValidationError("Only a draft can be approved.")
        CareTaskTemplate.objects.filter(
            site=self.site, task_type=self.task_type, status=self.Status.APPROVED
        ).update(status=self.Status.RETIRED)
        self.status = self.Status.APPROVED
        self.save()
        return Approval.objects.create(
            template=self,
            approver=user,
            approver_name=user.get_full_name() or user.username,
            approver_role=user.role,
        )

# Approval stores and enforces approval activities
class Approval(models.Model):
    template = models.OneToOneField(CareTaskTemplate, on_delete=models.PROTECT, related_name="approval")
    approver = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="approvals")
    approver_name = models.CharField(max_length=150)  # copied at approval time
    approver_role = models.CharField(max_length=20)
    approved_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.template} approved by {self.approver_name} on {self.approved_at:%Y-%m-%d}"

# Event Count contains amount of times one event (enrollment, guide opened, step_done, 
# log_saved, warning checked) happened, for one guide, on one day
class EventCount(models.Model):
    """Anonymous counts: one row per (version, event type, day). Never one row per event."""

    class EventType(models.TextChoices):
        ENROLLED = "enrolled", "Enrolled (QR generated)"
        GUIDE_OPENED = "guide_opened", "Guide opened"
        STEP_DONE = "step_done", "Step done"
        LOG_SAVED = "log_saved", "Daily log saved"
        WARNING_CHECKED = "warning_checked", "Warning sign checked"

    template = models.ForeignKey(CareTaskTemplate, on_delete=models.PROTECT, related_name="event_counts")
    event_type = models.CharField(max_length=20, choices=EventType.choices)
    day = models.DateField()
    count = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-day", "template", "event_type"]
        constraints = [
            models.UniqueConstraint(fields=["template", "event_type", "day"], name="eventcount_unique_bucket"),
        ]

    def __str__(self):
        return f"{self.day} {self.template} {self.event_type}: {self.count}"

    @classmethod
    def record(cls, template, event_type):
        row, _ = cls.objects.get_or_create(template=template, event_type=event_type, day=timezone.localdate())
        cls.objects.filter(pk=row.pk).update(count=F("count") + 1)