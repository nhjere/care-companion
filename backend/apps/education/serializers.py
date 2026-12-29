from phonenumber_field.serializerfields import PhoneNumberField
from rest_framework import serializers

from apps.core.models import CareTaskTemplate, Site, SiteHours


class SiteHoursSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteHours
        fields = ["weekday", "opens_at", "closes_at"]


class SiteContactSerializer(serializers.ModelSerializer):
    callback_number = PhoneNumberField(read_only=True)
    hours = SiteHoursSerializer(many=True, read_only=True)

    class Meta:
        model = Site
        fields = ["name", "callback_number", "time_zone", "after_hours_text", "hours"]


class GuideSerializer(serializers.ModelSerializer):
    site = SiteContactSerializer(read_only=True)
    newer_version = serializers.SerializerMethodField()

    class Meta:
        model = CareTaskTemplate
        fields = ["id", "title", "task_type", "version", "content", "site", "newer_version"]

    def get_newer_version(self, obj):
        """The approved version that replaced this one, or None if this is the newest.

        Checks for a real newer approved version instead of trusting status == retired:
        a guide retired by hand in the admin has nothing replacing it.
        """
        return (
            CareTaskTemplate.objects.filter(
                site_id=obj.site_id,
                task_type=obj.task_type,
                status=CareTaskTemplate.Status.APPROVED,
                version__gt=obj.version,
            )
            .order_by("-version")
            .values_list("version", flat=True)
            .first()
        )


class GuideSummarySerializer(serializers.ModelSerializer):
    """Just enough to fill the nurse's guide dropdown."""

    class Meta:
        model = CareTaskTemplate
        fields = ["id", "title", "task_type", "version"]


class HandOffSerializer(serializers.Serializer):
    template_id = serializers.IntegerField()

class GuideEventSerializer(serializers.Serializer):
    """What a caregiver's phone may report: only these two event names, nothing else."""

    event = serializers.ChoiceField(choices=["guide_opened", "log_saved"])


class GuideUsageSerializer(serializers.ModelSerializer):
    """One guide version's all-time totals for the staff usage page."""

    qr_shown = serializers.IntegerField()
    phones_opened = serializers.IntegerField()
    daily_checks = serializers.IntegerField()

    class Meta:
        model = CareTaskTemplate
        fields = ["id", "title", "task_type", "version", "status", "qr_shown", "phones_opened", "daily_checks"]
