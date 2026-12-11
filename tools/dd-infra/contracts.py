"""Strict JSON Schema validation for local contracts."""

from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import ValidationError

from observation import Hold, read_json

SCHEMAS = Path(__file__).resolve().parent / "schema"


def validate(kind, data):
    schema = read_json(SCHEMAS / f"{kind}.schema.json")
    try:
        Draft202012Validator(schema, format_checker=FormatChecker()).validate(data)
    except ValidationError as exc:
        location = ".".join(map(str, exc.absolute_path)) or "<root>"
        raise Hold(f"Invalid {kind} at {location} ({exc.validator})") from exc
