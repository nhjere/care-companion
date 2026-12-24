from django.urls import path

from .views import GuideByCodeView, GuideDetailView, GuideListView, HandoffCreateView

app_name = "education"

urlpatterns = [
    path("guides/", GuideListView.as_view(), name="guide-list"),  # staff
    path("guides/<int:pk>/", GuideDetailView.as_view(), name="guide-detail"),
    path("handoffs/", HandoffCreateView.as_view(), name="handoff-create"),  # staff
    path("g/<str:code>/", GuideByCodeView.as_view(), name="guide-by-code"),  # caregiver
]
