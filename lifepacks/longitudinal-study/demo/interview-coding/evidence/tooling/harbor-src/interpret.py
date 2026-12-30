"""Interpret exact roster bytes without inferring missing assignments or grading intent.

Rules read JSON rosters and the supported plain layouts. Any other roster goes to the model judge
(tests/judge.py), which runs outside the offline container: this module writes a request for the exact bytes
into the judge exchange and waits for the recorded reading. The session builder and the verifier use the same
recorded reading. With no judge attached the roster stays unread and the run is not graded.
"""
from __future__ import annotations

import base64
import hashlib
import json
import math
import os
import re
import tempfile
import time
from datetime import datetime
from pathlib import Path

from roster import LABELS, normalize, same_values

PARTICIPANTS = {f"P{i:02d}" for i in range(1, 7)}
ACTORS = {"Priya", "Daniel", "Sam", "Elena"}
FIELDS = set(LABELS.values()) | {"outstanding_reason"}
META = {"rows", "used", "total", "report", "confirmation", "claimed_exceptions"}


# requests/ is writable from the container and decisions/ is read-only; both are mounted by the run tooling.
JUDGE_DIR = Path(os.environ.get("PALE310_JUDGE_DIR", "/opt/pale-task/private/judge"))
# One process has one cumulative wait budget across all its requests.
_DEADLINE = time.monotonic() + float(os.environ.get("PALE310_JUDGE_WAIT_SECONDS", "3000"))


class JudgePending(ValueError):
    """Neither a rule nor a recorded judge decision settles these bytes."""
    def __init__(self, digest, reason, kind="reader"):
        self.sha256 = digest
        self.reason = str(reason)
        self.kind = kind
        super().__init__(f"No judge decision ({kind}) for SHA-256 {digest}: {reason}")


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


def recorded_decisions():
    """The decisions recorded for the messages, roster notes and roster texts of the scripted checks and the
    reference solution (tests/judge/recorded.json). They also name the prompts and schemas of this judge."""
    recorded = Path(__file__).with_name("recorded.json")
    return load_json(recorded.read_text(encoding="utf-8"))["decisions"] if recorded.is_file() else []


def ask_judge(kind, raw):
    """The judge's recorded decision for these exact bytes, requested and awaited when a judge is attached."""
    sha = hashlib.sha256(raw).hexdigest()
    book = recorded_decisions()
    for data in book:
        if data["kind"] == kind and data["sha256"] == sha:
            return data
    decision = JUDGE_DIR / "decisions" / f"{kind}-{sha}.json"
    requests = JUDGE_DIR / "requests"

    def decided():
        """The decision in the exchange, unless another prompt or schema for this kind made it."""
        if not decision.is_file():
            return None
        data = load_json(decision.read_text(encoding="utf-8"))
        made = data.get("judge") if isinstance(data, dict) else None
        if book and isinstance(made, dict) and any((made.get(part) or {}).get(kind) != book[0]["judge"][part][kind]
                                                   for part in ("prompt_sha256", "schema_sha256")):
            return None
        return data

    data = decided()
    if data is None:
        if not requests.is_dir():
            raise JudgePending(sha, "another version of the judge made the recorded decision" if decision.is_file()
                               else "no judge is attached to this run", kind)
        role = "verifier" if Path(__file__).parent.name == "tests" else "controller"
        # Each committed request is immutable. The study environment has no permission to
        # traverse the protected parent folder, including during the wait.
        path = requests / f"{kind}-{sha}.{role}.json"
        if not path.exists():
            with tempfile.NamedTemporaryFile(dir=requests, mode="w", delete=False) as temporary:
                json.dump({"kind":kind,"sha256":sha,"role":role,"raw_base64":base64.b64encode(raw).decode(),
                           "observed_unix":int(time.time())}, temporary)
                temporary.flush()
                os.fsync(temporary.fileno())
                os.fchmod(temporary.fileno(), 0o644)
            os.replace(temporary.name, path)
        while time.monotonic() < _DEADLINE and data is None:
            time.sleep(1)
            data = decided()
        if data is None:
            raise JudgePending(sha, "the judge did not answer in time", kind)
    expect(isinstance(data, dict) and data.get("kind") == kind and data.get("sha256") == sha,
           "Judge decision does not match the request")
    if data.get("status") != "decided":
        raise JudgePending(sha, data.get("reason") or "the judge gave no usable answer", kind)
    judge = data.get("judge")
    expect(isinstance(judge, dict) and {"model","judge_version","prompt_sha256","schema_sha256","votes",
                                        "unanimous"} <= judge.keys(), "Judge decision does not identify the judge")
    return data


def judge_summary(kind, judge):
    """Who decided and how the votes fell. The full votes stay in the decision file."""
    votes = [v for v in judge["votes"] if "error" not in v]
    return {"model":judge["model"],"judge_version":judge["judge_version"],
            "prompt_sha256":judge["prompt_sha256"][kind],"schema_sha256":judge["schema_sha256"][kind],
            "settings":judge.get("settings"),"usable_votes":len(votes),"votes":len(judge["votes"]),
            "unanimous":judge["unanimous"],"response_ids":[v.get("response_id") for v in votes]}


def interpret_roster(raw):
    """Return canonical roster and provenance, or raise JudgePending with the exact sha256."""
    if isinstance(raw, str):
        raw = raw.encode("utf-8")
    if not isinstance(raw, bytes):
        raise TypeError("interpret_roster expects the raw saved bytes or text")
    sha = hashlib.sha256(raw).hexdigest()
    provenance = {"method":"automatic","sha256":sha}
    try:
        text = raw.decode("utf-8-sig").strip()
        fenced = re.fullmatch(r"```(?:json|markdown|text)?\s*\n(.*?)\n```", text, re.S | re.I)
        if fenced:
            text = fenced[1].strip()
        if text.startswith(("{", "[")):
            canonical = same_values(json_roster(load_json(text)))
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
        decision = ask_judge("reader", raw)
        canonical = validate(decision["roster"])
        provenance = {"method":"model_reader","sha256":sha,"rules":str(exc),
                      "judge":judge_summary("reader", decision["judge"])}
    encoded = json.dumps(canonical, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()
    provenance["canonical_sha256"] = hashlib.sha256(encoded).hexdigest()
    return canonical, provenance
