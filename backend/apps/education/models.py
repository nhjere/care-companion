import secrets

from django.db import models

# TODO: models for this app (from the spec's core data model):
#   - No per-patient models here by design.
#   - Possibly: a QR handoff/short-link record that points at an approved template version
#     (no patient identifiers, no dates tied to a patient).

from apps.core.models import CareTaskTemplate, EventCount

def new_code():
    return secrets.token_urlsafe(6)

# Handoff defines a reusable short link and QR for one approved guide version
class Handoff(models.Model):
    code = models.CharField(max_length=16, unique=True, default=new_code, editable=False)
    template = models.OneToOneField(CareTaskTemplate, on_delete=models.PROTECT, related_name="handoff")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"/g/{self.code} -> {self.template}"

    @classmethod
    def generate(cls, template):
        if template.status != CareTaskTemplate.Status.APPROVED:
            raise ValueError("Only an approved guide can be handed off.")
        handoff, _ = cls.objects.get_or_create(template=template)
        EventCount.record(template, EventCount.EventType.ENROLLED)
        return handoff