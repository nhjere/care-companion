from django.conf import settings
from django.db import DatabaseError, connection
from django.http import FileResponse, HttpResponse, JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def health(request):
    """Liveness + database check for Render / Railway health checks."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        db_ok = True
    except DatabaseError:
        db_ok = False
    status = 200 if db_ok else 503
    return JsonResponse({"status": "ok" if db_ok else "degraded", "database": db_ok}, status=status)


@require_GET
def spa_index(request):
    """Serve the built React app's index.html so client-side routes work."""
    index = settings.FRONTEND_DIST_DIR / "index.html"
    if index.exists():
        return FileResponse(index.open("rb"), content_type="text/html")
    return HttpResponse(
        "Frontend not built. In development, run the Vite dev server: cd frontend && npm run dev",
        status=404,
        content_type="text/plain",
    )


# TODO: API views for sites, staff, care-task templates and approvals.
