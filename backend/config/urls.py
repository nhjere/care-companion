"""Top-level URL routes. Each app owns its own `urls.py` under /api/<app>/."""

from django.contrib import admin
from django.urls import include, path, re_path

from apps.core.views import health, spa_index

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    # Staff sign-in page (DRF's). Unlike /admin/, it lets in nurses without is_staff.
    path("api/auth/", include("rest_framework.urls")),
    path("api/core/", include("apps.core.urls")),
    path("api/education/", include("apps.education.urls")),
    path("api/connected/", include("apps.connected.urls")),
    path("api/drafting/", include("apps.drafting.urls")),
    # Everything else falls through to the React app (client-side routing).
    re_path(r"^(?!api/|admin/|static/).*$", spa_index, name="spa"),
]
