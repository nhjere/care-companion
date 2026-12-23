from django.urls import path

from .views import GuideDetailView

app_name = "education"

urlpatterns = [
    path("guides/<int:pk>/", GuideDetailView.as_view(), name="guide-detail"),
]