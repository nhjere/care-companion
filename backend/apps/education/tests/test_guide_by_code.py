import pytest

from apps.core.models import CareTaskTemplate, Site, User
from apps.education.models import Handoff


@pytest.mark.django_db
def test_old_qr_link_still_works_after_new_version_approved(client):
    site = Site.objects.create(name="Test Center", callback_number="+13125550100")
    approver = User.objects.create_user("approver", role=User.Role.APPROVER, site=site)

    v1 = CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care", version=1)
    v1.approve(approver)
    code = Handoff.generate(v1).code

    v2 = CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care", version=2)
    v2.approve(approver)
    v1.refresh_from_db()
    assert v1.status == CareTaskTemplate.Status.RETIRED

    response = client.get(f"/api/education/g/{code}/")
    assert response.status_code == 200
    assert response.json()["version"] == 1


@pytest.mark.django_db
def test_draft_is_never_served_by_code(client):
    site = Site.objects.create(name="Test Center", callback_number="+13125550100")
    draft = CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care")
    # Handoff.generate refuses drafts, so make the row directly.
    code = Handoff.objects.create(template=draft).code

    assert client.get(f"/api/education/g/{code}/").status_code == 404


@pytest.mark.django_db
def test_newer_version_points_old_guide_at_its_replacement(client):
    site = Site.objects.create(name="Test Center", callback_number="+13125550100")
    approver = User.objects.create_user("approver", role=User.Role.APPROVER, site=site)

    v1 = CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care", version=1)
    v1.approve(approver)
    old_code = Handoff.generate(v1).code
    v2 = CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care", version=2)
    v2.approve(approver)
    new_code = Handoff.generate(v2).code

    assert client.get(f"/api/education/g/{old_code}/").json()["newer_version"] == 2
    assert client.get(f"/api/education/g/{new_code}/").json()["newer_version"] is None


@pytest.mark.django_db
def test_retired_by_hand_with_no_replacement_has_no_newer_version(client):
    site = Site.objects.create(name="Test Center", callback_number="+13125550100")
    approver = User.objects.create_user("approver", role=User.Role.APPROVER, site=site)

    guide = CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care", version=1)
    guide.approve(approver)
    code = Handoff.generate(guide).code
    CareTaskTemplate.objects.filter(pk=guide.pk).update(status=CareTaskTemplate.Status.RETIRED)  # like the admin
    CareTaskTemplate.objects.create(site=site, task_type="incision_care", title="Incision care", version=2)  # draft

    assert client.get(f"/api/education/g/{code}/").json()["newer_version"] is None
