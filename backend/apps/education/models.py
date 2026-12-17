from django.db import models  # noqa: F401

# TODO: models for this app (from the spec's core data model):
#   - No per-patient models here by design.
#   - Possibly: a QR handoff/short-link record that points at an approved template version
#     (no patient identifiers, no dates tied to a patient).
