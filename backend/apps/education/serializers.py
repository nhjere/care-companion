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

    class Meta:
        model = CareTaskTemplate
        fields = ["id", "title", "task_type", "version", "content", "site"]


class GuideSummarySerializer(serializers.ModelSerializer):
    """Just enough to fill the nurse's guide dropdown."""

    class Meta:
        model = CareTaskTemplate
        fields = ["id", "title", "task_type", "version"]


class HandOffSerializer(serializers.Serializer):
    template_id = serializers.IntegerField()