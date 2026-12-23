from rest_framework.generics import RetrieveAPIView
from rest_framework.permissions import AllowAny

from apps.core.models import CareTaskTemplate

from .serializers import GuideSerializer


class GuideDetailView(RetrieveAPIView):
    """Public, read-only: one approved guide version plus the site's contact details."""

    queryset = (
        CareTaskTemplate.objects.filter(status=CareTaskTemplate.Status.APPROVED)
        .select_related("site")
        .prefetch_related("site__hours")
    )
    serializer_class = GuideSerializer
    permission_classes = [AllowAny]