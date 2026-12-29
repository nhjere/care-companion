import pytest
from django.test import Client

from apps.core.models import CareTaskTemplate, EventCount, Site, User
from apps.education.models import Handoff


def make_site(name="Test Center"):
    return Site.objects.create(name=name, callback_number="+13125550100")


def approved_guide(site, approver, version=1):
    guide = CareTaskTemplate.objects.create(
        site=site, task_type="incision_care", title="Incision care", version=version
    )
    guide.approve(approver)
    return guide


def send_event(client, code, body):
    return client.post(f"/api/education/g/{code}/events/", body, content_type="application/json")


def counts(guide):
    return {row.event_type: row.count for row in EventCount.objects.filter(template=guide)}


@pytest.fixture
def site():
    return make_site()


@pytest.fixture
def approver(site):
    return User.objects.create_user("approver", role=User.Role.APPROVER, site=site)


# --- POST /g/<code>/events/ (caregiver) ---


@pytest.mark.django_db
def test_events_add_one_to_todays_total(site, approver):
    guide = approved_guide(site, approver)
    code = Handoff.generate(guide).code  # also records one "enrolled"
    client = Client(enforce_csrf_checks=True)  # like a real browser

    for event in ["guide_opened", "guide_opened", "log_saved"]:
        response = send_event(client, code, {"event": event})
        assert response.status_code == 204

    assert counts(guide) == {"enrolled": 1, "guide_opened": 2, "log_saved": 1}
    assert EventCount.objects.count() == 3  # one row per type per day, never one per event


@pytest.mark.django_db
def test_signed_in_nurse_is_not_blocked_by_csrf(site, approver):
    code = Handoff.generate(approved_guide(site, approver)).code
    client = Client(enforce_csrf_checks=True)
    client.force_login(approver)

    response = send_event(client, code, {"event": "guide_opened"})
    assert response.status_code == 204


@pytest.mark.django_db
def test_retired_guide_still_counts(site, approver):
    old = approved_guide(site, approver, version=1)
    code = Handoff.generate(old).code
    approved_guide(site, approver, version=2)  # retires v1

    response = send_event(Client(), code, {"event": "guide_opened"})
    assert response.status_code == 204
    assert counts(old)["guide_opened"] == 1


@pytest.mark.django_db
@pytest.mark.parametrize("body", [{"event": "enrolled"}, {"event": "warning_checked"}, {"event": "nope"}, {}])
def test_only_two_event_names_are_accepted(site, approver, body):
    guide = approved_guide(site, approver)
    code = Handoff.generate(guide).code

    response = send_event(Client(), code, body)
    assert response.status_code == 400
    assert counts(guide) == {"enrolled": 1}


@pytest.mark.django_db
def test_unknown_code_and_draft_give_404(site):
    draft = CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care")
    draft_code = Handoff.objects.create(template=draft).code

    for code in ["doesnotexist", draft_code]:
        response = send_event(Client(), code, {"event": "guide_opened"})
        assert response.status_code == 404
    assert EventCount.objects.count() == 0


# --- GET /usage/ (staff) ---


@pytest.mark.django_db
def test_usage_requires_login():
    assert Client().get("/api/education/usage/").status_code == 403


@pytest.mark.django_db
def test_usage_totals_per_version_own_site_only(site, approver):
    nurse = User.objects.create_user("nurse", role=User.Role.NURSE, site=site)

    v1 = approved_guide(site, approver, version=1)
    EventCount.objects.create(template=v1, event_type="enrolled", day="2026-12-01", count=2)
    EventCount.objects.create(template=v1, event_type="guide_opened", day="2026-12-01", count=3)
    EventCount.objects.create(template=v1, event_type="guide_opened", day="2026-12-02", count=4)
    EventCount.objects.create(template=v1, event_type="log_saved", day="2026-12-02", count=5)
    EventCount.objects.create(template=v1, event_type="warning_checked", day="2026-12-02", count=9)  # not shown

    v2 = approved_guide(site, approver, version=2)  # retires v1, has no counts yet
    CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care", version=3)  # draft

    other_site = make_site("Other Center")
    other_approver = User.objects.create_user("other", role=User.Role.APPROVER, site=other_site)
    Handoff.generate(approved_guide(other_site, other_approver))

    client = Client()
    client.force_login(nurse)  # any staff role at the site can see it
    response = client.get("/api/education/usage/")

    assert response.status_code == 200
    assert response.json() == [
        {"id": v2.id, "title": "Incision care", "task_type": "incision_care", "version": 2, "status": "approved",
         "qr_shown": 0, "phones_opened": 0, "daily_checks": 0},
        {"id": v1.id, "title": "Incision care", "task_type": "incision_care", "version": 1, "status": "retired",
         "qr_shown": 2, "phones_opened": 7, "daily_checks": 5},
    ]
