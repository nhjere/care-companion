from django.urls import path

from .views import (
    GuideByCodeView,
    GuideDetailView,
    GuideEventView,
    GuideListView,
    GuideUsageView,
    HandoffCreateView,
)

app_name = "education"

urlpatterns = [
    path("guides/", GuideListView.as_view(), name="guide-list"),  # staff
    path("guides/<int:pk>/", GuideDetailView.as_view(), name="guide-detail"),
    path("handoffs/", HandoffCreateView.as_view(), name="handoff-create"),  # staff
    path("g/<str:code>/", GuideByCodeView.as_view(), name="guide-by-code"),  # caregiver
    path("g/<str:code>/events/", GuideEventView.as_view(), name="guide-event"),  # caregiver
    path("usage/", GuideUsageView.as_view(), name="guide-usage"),  # staff
]
