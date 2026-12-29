import segno
from django.conf import settings
from django.db.models import Q, Sum
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.models import CareTaskTemplate, EventCount

from .models import Handoff
from .serializers import (
    GuideEventSerializer,
    GuideSerializer,
    GuideSummarySerializer,
    GuideUsageSerializer,
    HandOffSerializer,
)

# A QR link must keep working for the whole recovery, even after a newer
# version is approved and this one is retired. Drafts never reach caregivers.
CAREGIVER_STATUSES = [CareTaskTemplate.Status.APPROVED, CareTaskTemplate.Status.RETIRED]


class GuideDetailView(RetrieveAPIView):
    """Public, read-only: one approved guide version plus the site's contact details."""

    queryset = (
        CareTaskTemplate.objects.filter(status=CareTaskTemplate.Status.APPROVED)
        .select_related("site")
        .prefetch_related("site__hours")
    )
    serializer_class = GuideSerializer
    permission_classes = [AllowAny]

class GuideByCodeView(GuideDetailView):
    """ Public: the guide a caregiver opens from the nurse's QR code """

    queryset = (
        CareTaskTemplate.objects.filter(status__in=CAREGIVER_STATUSES)
        .select_related("site")
        .prefetch_related("site__hours")
    )
    lookup_field = "handoff__code"  # search templates by their handoff's code
    lookup_url_kwarg = "code"  # take the value from <str:code> in the URL


class GuideListView(ListAPIView):
    """Staff only: the approved guides at the nurse's site, for the handoff dropdown."""

    serializer_class = GuideSummarySerializer

    def get_queryset(self):
        return CareTaskTemplate.objects.filter(
            status=CareTaskTemplate.Status.APPROVED,
            site=self.request.user.site,
        ).order_by("title")


class HandoffCreateView(APIView):
    """ Staff only: make (or reuse) the QR handoff for one approved guide."""

    def post(self, request):
        # 1. Validate the input. Bad or missing template_id -> 400 automatically.
        serializer = HandOffSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # 2. Only a guide from the nurse's own site. Another site's guide gives 404,
        #    so it doesn't reveal that the guide exists.
        template = get_object_or_404(
            CareTaskTemplate,
            pk=serializer.validated_data["template_id"],
            site=request.user.site,
        )

        # 3. Get (or reuse) the code. Also bumps the "enrolled" count.
        try:
            handoff = Handoff.generate(template)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        # 4. The link the caregiver opens, and its QR as inline SVG.
        url = f"{settings.FRONTEND_URL.rstrip('/')}/guide/{handoff.code}"
        # omitsize: viewBox instead of a fixed width/height, so the page can size it.
        qr_svg = segno.make(url).svg_inline(scale=8, omitsize=True, dark="#16211f")

        # 5.
        return Response(
            {"code": handoff.code, "url": url, "qr_svg": qr_svg},
            status=status.HTTP_201_CREATED,
        )


class GuideEventView(APIView):
    """Public: a caregiver's phone reports "opened" or "daily check done" for a guide.

    Only adds 1 to that day's total. Stores no IP, device, time of day or answer.
    Known gap: anyone with a code can inflate the counts. Before a real pilot, add
    DRF's rate limit (it holds the IP in memory briefly, never in the database).
    """

    # No session login here, so DRF skips its CSRF check. Caregivers never log in,
    # and a nurse testing the guide while signed in would otherwise get a 403.
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, code):
        serializer = GuideEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        template = get_object_or_404(CareTaskTemplate, handoff__code=code, status__in=CAREGIVER_STATUSES)
        EventCount.record(template, serializer.validated_data["event"])
        return Response(status=status.HTTP_204_NO_CONTENT)


def _total(event_type):
    """All-time sum of one event type for each guide version (0 when there are none)."""
    return Coalesce(Sum("event_counts__count", filter=Q(event_counts__event_type=event_type)), 0)


class GuideUsageView(ListAPIView):
    """Staff only: all-time usage totals per guide version at the user's site."""

    serializer_class = GuideUsageSerializer
    pagination_class = None

    def get_queryset(self):
        return (
            CareTaskTemplate.objects.filter(site=self.request.user.site, status__in=CAREGIVER_STATUSES)
            .annotate(
                qr_shown=_total(EventCount.EventType.ENROLLED),
                phones_opened=_total(EventCount.EventType.GUIDE_OPENED),
                daily_checks=_total(EventCount.EventType.LOG_SAVED),
            )
            .order_by("task_type", "-version")  # a guide's versions together, newest first
        )
