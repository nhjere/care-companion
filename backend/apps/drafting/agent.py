"""Drafting agent pipeline (spec: AI features > Clinician drafting agent).

Pipeline outline, to implement:
  1. parse_document: split the source into sentences, each with an ID.
  2. map into the template schema: supplies, steps, schedule, log fields,
     warning signs, when to call.
  3. check_grounding: every output field cites source sentence IDs;
     anything without a source is flagged, not kept.
  4. rewrite for plain language at the target reading level.
  5. return the draft plus a coverage report (unused sentences, gaps as
     questions for the clinician).

Rules: never add medical content that isn't in the source; output must
validate against the schema; nothing reaches a caregiver without approval.
"""


def run_draft(source_text: str, task_type: str, reading_level: int = 6) -> dict:
    # TODO: implement the pipeline above with the Claude API.
    raise NotImplementedError
