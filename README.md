# Care Companion

A mobile web app that turns an outpatient surgery center's discharge
instructions into guided, trackable home-care routines for family caregivers.

> **Status:** project scaffold only. Feature logic is still to be written.
> All clinical content in this repo is sample content, "Sample, not for
> clinical use". Never commit real patient data or secrets: this repo is public.

## Two modes, one demo site

- **Education mode:** a nurse hands off a QR code for standard procedural care.
  The caregiver opens a generic guide with no account, and the schedule, logs
  and warning-sign checks stay on the phone. No patient data reaches the server.
- **Connected mode:** a nurse adds a personalized care plan; logs and flags go
  to a clinic dashboard. The demo uses synthetic patients only (real use needs
  a BAA and HIPAA-eligible hosting).
- **Drafting agent:** Claude restructures a site's discharge instructions into
  a template draft that a clinician reviews and approves.

## Stack

| Layer    | Choice |
| -------- | ------ |
| Backend  | Django + Django REST Framework, PostgreSQL |
| Frontend | React + TypeScript (Vite), mobile-first, installable (web manifest) |
| AI       | Claude API (drafting agent only) |
| Deploy   | One Docker image (Django serves the built React app) on Render or Railway |
| CI       | GitHub Actions: ruff, pytest, frontend lint and build |

## Repository layout

```
backend/
  config/            Django project (settings from environment variables)
  apps/
    core/            shared: sites, staff, care-task templates, approvals, events; health check
    education/       education mode (QR handoff, generic guides, no patient data)
    connected/       connected mode (enrollments, logs, flags; synthetic data)
    drafting/        Claude drafting agent: agent.py pipeline, tools.py
  evals/             drafting agent evaluation suite (samples + pytest harness)
frontend/
  src/
    api/             fetch wrapper for the Django API
    components/      layout, "Emergency? Call 911" banner, demo mode toggle
    features/        education/, connected/, staff/, drafting/ pages (placeholders)
Dockerfile           builds the frontend, then runs Django with gunicorn
render.yaml          Render Blueprint (web service + Postgres)
railway.json         Railway service config
```

Each app's `models.py` lists the entities it will hold, from the spec's data
model, as TODOs.

## Local setup

Prerequisites: Python 3.13, Node 22, PostgreSQL 16.

### 1. Database

```bash
createdb care_companion   # or: psql -c 'CREATE DATABASE care_companion;'
```

### 2. Backend (http://localhost:8000)

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env          # then set DJANGO_SECRET_KEY and DATABASE_URL
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Check it: http://localhost:8000/api/health/ returns `{"status": "ok", "database": true}`.

### 3. Frontend (http://localhost:5173)

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` and `/admin` to Django, so open
http://localhost:5173 and the home page shows the API health status.

### Tests and lint

```bash
cd backend && pytest && ruff check .
cd frontend && npm run lint && npm run build
```

## Configuration

All settings come from environment variables; see
[`backend/.env.example`](backend/.env.example).

| Variable | Purpose |
| -------- | ------- |
| `DJANGO_SECRET_KEY` | Required. Generated automatically on Render. |
| `DJANGO_DEBUG` | `True` locally, `False` in production. |
| `DATABASE_URL` | Postgres connection string (injected by Render and Railway). |
| `DJANGO_ALLOWED_HOSTS` | Extra hosts; the Render and Railway domains are added automatically. |
| `ANTHROPIC_API_KEY` | Claude API key for the drafting agent. |
| `DRAFTING_MODEL` | Claude model ID for the drafting agent. |
| `DEMO_MODE_TOGGLE_ENABLED` | Shows the education/connected toggle on the demo site. |

## Deploy

The app deploys as a single Docker service plus a Postgres database. The
health check is `GET /api/health/`. Migrations run on container start.

### Render

1. In Render, choose **New > Blueprint** and select this repo. `render.yaml`
   creates the web service and a Postgres database and wires `DATABASE_URL`.
2. Set `ANTHROPIC_API_KEY` in the service's environment when you need the agent.

Note: Render's free Postgres expires after a limited period; use a paid plan
for anything long-lived.

### Railway

1. Create a project from this GitHub repo; Railway builds the `Dockerfile`
   (`railway.json`).
2. Add a **PostgreSQL** service, then on the web service set
   `DATABASE_URL=${{Postgres.DATABASE_URL}}` and a `DJANGO_SECRET_KEY`.
3. Generate a public domain under the service's networking settings.

## Privacy rules for contributors

- No real patient data anywhere in this repo, including fixtures and eval samples.
- Education mode stores no identifiers next to health data (no IPs or device IDs with usage counts).
- Only discharge-instruction text is sent to the LLM, never patient data.

### Known gaps

- **Usage counts can be inflated.** `POST /api/education/g/<code>/events/` is public, so anyone
  with a guide's code can push its counts up. Acceptable for the demo. Before a real pilot, add
  DRF's built-in rate limit (`AnonRateThrottle`); note in the privacy notes that it holds the
  visitor's IP address briefly in the cache (memory), never in the database.
