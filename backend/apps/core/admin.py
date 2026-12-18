
from django.contrib.auth.admin import UserAdmin
from django.contrib import admin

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