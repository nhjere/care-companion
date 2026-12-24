import segno
from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.models import CareTaskTemplate

from .models import Handoff
from .serializers import GuideSerializer, GuideSummarySerializer, HandOffSerializer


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