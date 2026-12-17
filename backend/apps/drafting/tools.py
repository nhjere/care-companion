"""Tools the drafting agent can call. Signatures only; implement each one."""


def parse_document(raw: bytes, filename: str) -> list[dict]:
    """Return [{"id": "s1", "text": "..."}, ...] from pasted text, PDF or DOCX."""
    raise NotImplementedError


def get_template_schema(task_type: str) -> dict:
    """Return the JSON schema for a care-task template."""
    raise NotImplementedError


def validate_schema(draft: dict) -> list[str]:
    """Return a list of validation errors (empty means valid)."""
    raise NotImplementedError


def readability_score(text: str) -> float:
    """Return an estimated grade level for caregiver-facing text."""
    raise NotImplementedError


def check_grounding(draft: dict, sentences: list[dict]) -> list[str]:
    """Return paths of fields with no source citation."""
    raise NotImplementedError
