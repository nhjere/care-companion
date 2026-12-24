from django.urls import path

from .views import csrf, me

app_name = "core"

# TODO: more routes for the core API, mounted at /api/core/.
urlpatterns = [
    path("csrf/", csrf, name="csrf"),
    path("me/", me, name="me"),
]
