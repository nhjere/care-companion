"""
Django settings for Care Companion.

All environment-specific values come from environment variables (or a local
`.env` file in development). See `backend/.env.example` for the full list.
Never commit real secrets or patient data: this is a public repository.
"""

from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    DJANGO_DEBUG=(bool, False),
    DJANGO_ALLOWED_HOSTS=(list, ["localhost", "127.0.0.1"]),
    DJANGO_CSRF_TRUSTED_ORIGINS=(list, []),
    CORS_ALLOWED_ORIGINS=(list, ["http://localhost:5173"]),
    DEMO_MODE_TOGGLE_ENABLED=(bool, True),
)

# Load backend/.env if present (local development only).
environ.Env.read_env(BASE_DIR / ".env")

SECRET_KEY = env("DJANGO_SECRET_KEY")
DEBUG = env("DJANGO_DEBUG")
ALLOWED_HOSTS = env("DJANGO_ALLOWED_HOSTS")
CSRF_TRUSTED_ORIGINS = env("DJANGO_CSRF_TRUSTED_ORIGINS")

# Render and Railway set these automatically; add them so deploys work
# without hand-editing ALLOWED_HOSTS.
for _host_var in ("RENDER_EXTERNAL_HOSTNAME", "RAILWAY_PUBLIC_DOMAIN"):
    _host = env.str(_host_var, default="")
    if _host:
        ALLOWED_HOSTS.append(_host)
        CSRF_TRUSTED_ORIGINS.append(f"https://{_host}")


# Application definition

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third party
    "rest_framework",
    "corsheaders",
    # Project apps
    "apps.core",  # shared: sites, staff, care-task templates, approvals, events
    "apps.education",  # education mode: QR handoff, generic guides, no patient data
    "apps.connected",  # connected mode: enrollments, logs, flags (synthetic data only)
    "apps.drafting",  # Claude drafting agent and evaluation runs
    "phonenumber_field" # phone number package
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"


# Database: PostgreSQL via DATABASE_URL (Render and Railway both provide one).

DATABASES = {
    "default": env.db("DATABASE_URL", default="postgres://postgres:postgres@localhost:5432/care_companion"),
}
DATABASES["default"]["CONN_MAX_AGE"] = env.int("DB_CONN_MAX_AGE", default=60)


# Password validation

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# TODO: custom staff user model (nurse, admin, approver roles) belongs in
# apps.core. Set AUTH_USER_MODEL before the first real migration if you want one.
AUTH_USER_MODEL = "core.User"

# Internationalization

LANGUAGE_CODE = "en-us"
TIME_ZONE = "America/Chicago"
USE_I18N = True
USE_TZ = True


# Static files (served by WhiteNoise in production)

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
# TODO: S3-compatible storage for step images and videos (spec: Media).

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# Django REST Framework

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
    ],
    # Default to locked down; open individual caregiver endpoints explicitly.
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
}


# CORS (only needed when the Vite dev server and API run on different origins)

CORS_ALLOWED_ORIGINS = env("CORS_ALLOWED_ORIGINS")
CORS_ALLOW_CREDENTIALS = True


# Security hardening outside DEBUG

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env.bool("DJANGO_SECURE_SSL_REDIRECT", default=True)
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = env.int("DJANGO_SECURE_HSTS_SECONDS", default=0)
    SECURE_CONTENT_TYPE_NOSNIFF = True


# App-specific settings

# Claude drafting agent. Only discharge-instruction text is ever sent, never patient data.
ANTHROPIC_API_KEY = env.str("ANTHROPIC_API_KEY", default="")
DRAFTING_MODEL = env.str("DRAFTING_MODEL", default="claude-sonnet-5-5")

# One demo site with a toggle between education and connected mode.
DEMO_MODE_TOGGLE_ENABLED = env("DEMO_MODE_TOGGLE_ENABLED")

# Platform health checks may hit plain HTTP internally; don't redirect them.
SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]


# Frontend: in production the Docker build copies the Vite build here and
# Django serves it (one service to deploy). In development, use the Vite dev
# server on :5173, which proxies /api to Django.
# Where the caregiver page lives; the QR handoff links point here.
FRONTEND_URL = env.str("FRONTEND_URL", default="http://localhost:5173")
FRONTEND_DIST_DIR = Path(env.str("FRONTEND_DIST_DIR", default=str(BASE_DIR.parent / "frontend" / "dist")))
if FRONTEND_DIST_DIR.exists():
    WHITENOISE_ROOT = FRONTEND_DIST_DIR
WHITENOISE_MIMETYPES = {".webmanifest": "application/manifest+json"}
