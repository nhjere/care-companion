from django.contrib import admin, messages
from django.contrib.auth.admin import UserAdmin
from django.core.exceptions import ValidationError

from .models import Approval, CareTaskTemplate, EventCount, Site, SiteHours, User

from .models import Site, SiteHours, User


class SiteHoursInline(admin.TabularInline):
    model = SiteHours
    extra = 1


@admin.register(Site)
class SiteAdmin(admin.ModelAdmin):
    list_display = ["name", "callback_number", "time_zone"]
    inlines = [SiteHoursInline]


@admin.register(User)
class StaffUserAdmin(UserAdmin):
    list_display = ["username", "first_name", "last_name", "role", "site"]
    list_filter = ["role", "site"]
    fieldsets = UserAdmin.fieldsets + (("Care Companion", {"fields": ("role", "site")}),)
    add_fieldsets = UserAdmin.add_fieldsets + (("Care Companion", {"fields": ("role", "site")}),)

# Approve action
@admin.action(description="Approve selected draft versions")
def approve_templates(modeladmin, request, queryset):
    for template in queryset:
        try:
            template.approve(request.user)
            modeladmin.message_user(request, f"Approved {template}.", level=messages.SUCCESS)
        except ValidationError as e:
            modeladmin.message_user(request, f"{template}: {' '.join(e.messages)}", level=messages.ERROR)

# template admin 
@admin.register(CareTaskTemplate)
class CareTaskTemplateAdmin(admin.ModelAdmin):
    list_display = ["title", "task_type", "version", "status", "site"]
    list_filter = ["status", "site"]
    actions = [approve_templates]

    def get_readonly_fields(self, request, obj=None):
        if obj and obj.status != CareTaskTemplate.Status.DRAFT:
            return ["site", "task_type", "title", "version", "content", "source_document", "status"]
        return ["status"]

# Read only records
class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Approval)
class ApprovalAdmin(ReadOnlyAdmin):
    list_display = ["template", "approver_name", "approver_role", "approved_at"]


@admin.register(EventCount)
class EventCountAdmin(ReadOnlyAdmin):
    list_display = ["day", "template", "event_type", "count"]
    list_filter = ["event_type", "day"]