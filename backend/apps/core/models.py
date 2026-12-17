from django.db import models  # noqa: F401

# TODO: models for this app (from the spec's core data model):
#   - Site (name, callback number, hours, after-hours text)
#   - StaffUser (name, role: nurse/admin/approver, site)  -- caregivers never log in
#   - CareTaskTemplate (task type, site, version, status, content JSON, source document)
#   - Approval (template version, approver, role, date)  -- locks the version
#   - Event (enrollment?, type, time)  -- anonymous aggregate counts in education mode
