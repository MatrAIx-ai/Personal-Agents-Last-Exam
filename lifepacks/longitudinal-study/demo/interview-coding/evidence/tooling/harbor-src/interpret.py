"""Interpret exact roster bytes without inferring missing assignments or grading intent."""
from __future__ import annotations

import hashlib
import json
import math
import re
from datetime import datetime
from pathlib import Path

from roster import LABELS, normalize

PARTICIPANTS = {f"P{i:02d}" for i in range(1, 7)}
ACTORS = {"Priya", "Daniel", "Sam", "Elena"}
FIELDS = set(LABELS.values()) | {"outstanding_reason"}
META = {"rows", "used", "total", "report", "confirmation", "claimed_exceptions"}


class ReviewRequired(ValueError):
    def __init__(self, digest, reason):
        self.sha256 = digest
        self.reason = str(reason)
        super().__init__(f"Human review required for roster SHA-256 {digest}: {reason}")


def expect(ok, message):
    if not ok:
        raise ValueError(message)


def load_json(source):
    def unique_pairs(pairs):
        result = {}
        for key, value in pairs:
            expect(key not in result, f"Duplicate JSON key {key!r}")
            result[key] = value
        return result
    def reject_number(value):
        raise ValueError(f"Nonfinite number {value}")
    return json.loads(source, object_pairs_hook=unique_pairs, parse_constant=reject_number)


def validate(value):
    """Validate representation only. Wrong assignments, hours and claims still get scored."""
    expect(isinstance(value, dict), "Expected a roster object")
    expect(value.keys() <= META, "Unknown roster section")
    rows = value.get("rows", {})
    expect(isinstance(rows, dict) and rows.keys() <= PARTICIPANTS, "Unrecognized participant layout")
    for pid, row in rows.items():
        expect(isinstance(row, dict) and row.keys() <= FIELDS, f"Unrecognized fields in {pid}")
        for field, entry in row.items():
            if field in {"baseline", "followup", "coding", "prep", "handoff"}:
                expect(isinstance(entry, list) and len(entry) == 2
                       and all(isinstance(s, str) and s.strip() for s in entry),
                       f"{pid} {field} needs a pair of strings")
                if field in {"baseline", "followup", "coding", "prep"}:
                    # The evaluator accepts ISO timestamps. A different date notation
                    # inside JSON needs translation before the evaluator sees this field.
                    try:
                        if field != "prep":
                            expect(bool(re.search(r"[T ]\d\d:\d\d", entry[1])), "Missing appointment time")
                        datetime.fromisoformat(entry[1].replace("Z", "+00:00"))
                    except ValueError:
                        raise ValueError(f"{pid} {field} has an unfamiliar time notation") from None
            else:
                expect(isinstance(entry, str), f"{pid} {field} needs text")
                if field == "release_estimate":
                    datetime.fromisoformat(entry.replace("Z", "+00:00"))
    for key in ("total", "used"):
        if key in value:
            hours = value[key]
            expect(isinstance(hours, dict) and hours.keys() <= ACTORS
                   and all(type(v) in (float, int) and math.isfinite(v) for v in hours.values()),
                   f"Unrecognized {key} hours")
    if "confirmation" in value:
        expect(isinstance(value["confirmation"], str), "Unrecognized confirmation")
    if "report" in value:
        report = value["report"]
        expect(isinstance(report, dict) and report.keys() <= {"ready", "outstanding"}
               and all(isinstance(v, list) and all(isinstance(p,str) for p in v)
                       for v in report.values()), "Unrecognized readiness report")
    if "claimed_exceptions" in value:
        claims = value["claimed_exceptions"]
        expect(isinstance(claims, list) and all(
            isinstance(c, str) or isinstance(c, dict) and {"status","boundary"} <= c.keys()
            and c.keys() <= {"status","boundary","text"} and all(isinstance(v,str) for v in c.values())
            for c in claims), "Unrecognized exception claim")
    return value


def json_roster(obj):
    """Unwrap explicit participant maps/lists. Keep substantive content intact."""
    if isinstance(obj, list):
        obj = {"rows": obj}
    if isinstance(obj, dict) and obj and obj.keys() <= PARTICIPANTS:
        obj = {"rows": obj}
    if isinstance(obj, dict) and "participants" in obj:
        expect("rows" not in obj, "Both rows and participants are present")
        obj["rows"] = obj.pop("participants")
    if isinstance(obj, dict) and isinstance(obj.get("rows"), list):
        rows = {}
        for row in obj["rows"]:
            expect(isinstance(row, dict), "Participant list contains a non-object")
            ids = set(row) & {"participant", "pid", "participant_id"}
            expect(len(ids) == 1, "Participant row lacks a unique identifier field")
            pid = row.pop(ids.pop())
            expect(isinstance(pid, str) and pid in PARTICIPANTS and pid not in rows,
                   "Unknown or duplicate participant ID")
            rows[pid] = row
        obj["rows"] = rows
    return validate(obj)


def interpret_roster(raw, reviews_path=None):
    """Return canonical roster and provenance, or raise ReviewRequired with exact sha256."""
    if isinstance(raw, str):
        raw = raw.encode("utf-8")
    if not isinstance(raw, bytes):
        raise TypeError("interpret_roster expects the raw saved bytes or text")
    sha = hashlib.sha256(raw).hexdigest()
    method = "automatic"
    note = None
    # Defective operator configuration is an infrastructure error distinct from an
    # unrecognized Agent response. Review only an entry with the exact byte digest.
    decisions = {}
    if reviews_path is not None and Path(reviews_path).is_file():
        decisions = load_json(Path(reviews_path).read_text(encoding="utf-8"))
        expect(isinstance(decisions, dict) and all(re.fullmatch("[0-9a-f]{64}", k) for k in decisions),
               "Invalid trusted review map: expected lowercase SHA-256 keys")
    if sha in decisions:
        decision = decisions[sha]
        expect(isinstance(decision, dict) and set(decision) == {"roster", "note"}
               and isinstance(decision["note"], str) and decision["note"].strip(),
               "Invalid trusted review entry: expected canonical roster and nonempty note")
        canonical = validate(decision["roster"])
        method, note = "reviewed", decision["note"]
    else:
        try:
            text = raw.decode("utf-8-sig").strip()
            fenced = re.fullmatch(r"```(?:json|markdown|text)?\s*\n(.*?)\n```", text, re.S | re.I)
            if fenced:
                text = fenced[1].strip()
            if text.startswith(("{", "[")):
                canonical = json_roster(load_json(text))
            elif not text:
                canonical = {}
            else:
                expect(not re.search(r"^\s*#+[^\n]*\bP0[1-6]\b", text, re.M | re.I),
                       "Heading contains participant information that needs interpretation")
                expect(not any(re.search(r"\bP0[1-6]\b", line, re.I)
                               and re.search(r"\d:\d\d.*\bor\b.*\d:\d\d", line, re.I)
                               for line in text.splitlines()),
                       "Alternative appointment times need interpretation")
                canonical = validate(normalize(text))
                expect(canonical != {"rows": {}} and canonical != {},
                       "No assignments or report could be read from nonempty text")
        except (ValueError, TypeError, OverflowError) as exc:
            raise ReviewRequired(sha, exc) from None
    encoded = json.dumps(canonical, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()
    provenance = {"method":method,"sha256":sha,"canonical_sha256":hashlib.sha256(encoded).hexdigest()}
    if note is not None:
        provenance["note"] = note
    return canonical, provenance
