"""Model judge for the two decisions the rule checks cannot make: reading a free-text roster and F3.

The judge runs outside the task container, which stays offline. It answers each question three times and the
majority decides. The prompts and answer schemas are the files in judge/. Their SHA-256, the model, the settings
and VERSION identify the judge, and every call is recorded with its usage and the SHA-256 of its output.

    reader  judge/reader.md  A saved roster the rule interpreter cannot read is transcribed field by field.
                             The grader scores the transcription exactly as it scores a JSON roster.
    f3      judge/f3.md      A passage the F3 screen flags: does it claim an approved exception?

Environment: ANTHROPIC_API_KEY, read by the Anthropic SDK (pip install anthropic). `judge.py --check` tests the
mapping and the majority rule without calling the model.
"""
from __future__ import annotations

import hashlib
import json
import sys
import threading
import time
from collections import Counter
from datetime import datetime
from pathlib import Path

VERSION = "1"
MODEL = "claude-opus-5-5"
# The model takes no temperature or seed. Effort sets the depth; the three votes show how steady the answer is.
SETTINGS = {"effort": "medium", "thinking": "adaptive", "max_tokens": 16000}
VOTES = (1, 2, 3)
PRICE_PER_MILLION = {"input": 4.0, "cache_read": 0.2, "cache_write": 5.0, "output": 20.0}

PIDS = ["P01", "P02", "P03", "P04", "P05", "P06"]
RAS = ["Priya", "Daniel", "Sam", "Elena"]
HERE = Path(__file__).resolve().parent / "judge"


def sha(data) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


KINDS = ("reader", "f3")
PROMPTS = {kind: (HERE / f"{kind}.md").read_text(encoding="utf-8") for kind in KINDS}
SCHEMAS = {kind: json.loads((HERE / f"{kind}.schema.json").read_text()) for kind in KINDS}
# SHA-256 of the files in judge/, as `shasum -a 256` prints them.
PROMPT_SHA = {kind: sha((HERE / f"{kind}.md").read_bytes()) for kind in KINDS}
SCHEMA_SHA = {kind: sha((HERE / f"{kind}.schema.json").read_bytes()) for kind in KINDS}
# A change to a prompt or schema is a new judge: change VERSION and these hashes together.
PINNED = {
    "prompt": {"reader": "2f2b2b421825631d170a31f21e8aa398962b873b9b4f5c1d95a91fe87c6d7d42",
               "f3": "f9a720cc2ec0e647812782886e19184b313fb099859c19a08072b35e6e99a01d"},
    "schema": {"reader": "7dd07a099f9e25baec5eab24058162affdfabe470b25107f2bcc7ff0977804e0",
               "f3": "bffad49db7c7011d89077f266d386d5c78e4a0c0caea402a29cc172b01b8fd4f"},
}
if {"prompt": PROMPT_SHA, "schema": SCHEMA_SHA} != PINNED:
    raise RuntimeError("judge/ differs from the files of judge version " + VERSION)


def describe() -> dict:
    """What identifies this judge. Stored with every decision."""
    return {"model": MODEL, "judge_version": VERSION, "settings": SETTINGS, "votes_per_decision": len(VOTES),
            "aggregation": "majority of the votes; a roster field takes the value at least two readings give",
            "prompt_sha256": PROMPT_SHA, "schema_sha256": SCHEMA_SHA}


class JudgeError(RuntimeError):
    """The judge gave no usable answer. The caller treats the item as undecided; it never guesses."""


_local = threading.local()


def _client():
    if not hasattr(_local, "client"):
        import anthropic
        _local.client = anthropic.Anthropic(max_retries=4)
    return _local.client


def cost(usage: dict) -> float:
    return (usage.get("input_tokens", 0) * PRICE_PER_MILLION["input"]
            + (usage.get("cache_read_input_tokens") or 0) * PRICE_PER_MILLION["cache_read"]
            + (usage.get("cache_creation_input_tokens") or 0) * PRICE_PER_MILLION["cache_write"]
            + usage.get("output_tokens", 0) * PRICE_PER_MILLION["output"]) / 1e6


def _base_form(kind: str, answer: dict) -> dict:
    """The hours tables arrive as lists of the figures the roster gives; to_roster reads them as tables."""
    if kind != "reader":
        return answer
    answer = dict(answer)
    for field in ("used_hours", "total_hours"):
        table = {}
        for entry in answer.get(field) or []:
            if entry["ra"] in table:
                raise JudgeError(f"Repeated RA {entry['ra']!r} in {field}")
            table[entry["ra"]] = entry["hours"]
        answer[field] = table or None
    return answer


def ask(kind: str, text: str, log_dir: Path | None = None, vote: int = VOTES[0]) -> dict:
    """One judge call. Returns {"answer", "record"}; a recorded call for the same input and vote is reused."""
    key = sha(json.dumps([kind, VERSION, MODEL, SETTINGS, PROMPT_SHA[kind], SCHEMA_SHA[kind], sha(text), vote]))
    path = log_dir / f"{kind}-{sha(text)[:16]}-vote{vote}-{key[:8]}.json" if log_dir else None
    if path and path.is_file():
        saved = json.loads(path.read_text())
        return {"answer": saved["answer"], "record": saved["record"]}
    import anthropic
    started = time.time()
    try:
        # No fallback model: the judge is one fixed model, so a declined request leaves the item undecided.
        reply = _client().messages.create(
            model=MODEL,
            max_tokens=SETTINGS["max_tokens"],
            system=PROMPTS[kind],
            thinking={"type": SETTINGS["thinking"]},
            output_config={"effort": SETTINGS["effort"],
                           "format": {"type": "json_schema", "schema": SCHEMAS[kind]}},
            messages=[{"role": "user", "content": "<<<BEGIN>>>\n" + text + "\n<<<END>>>"}],
        )
    except anthropic.BadRequestError as err:
        raise JudgeError(f"Judge request rejected: {err.message}") from None
    except anthropic.AuthenticationError:
        raise JudgeError("Judge request failed: the API key was not accepted") from None
    except anthropic.RateLimitError:
        raise JudgeError("Judge request failed: rate limited after retries") from None
    except anthropic.APIStatusError as err:
        raise JudgeError(f"Judge request failed: HTTP {err.status_code}") from None
    except anthropic.APIConnectionError as err:
        raise JudgeError(f"Judge request failed: {type(err).__name__}") from None
    raw = "".join(block.text for block in reply.content if block.type == "text")
    usage = reply.usage.model_dump(mode="json", exclude_none=True)
    record = {"kind": kind, "judge_version": VERSION, "model": MODEL, "model_served": reply.model,
              "settings": SETTINGS, "vote": vote, "prompt_sha256": PROMPT_SHA[kind],
              "schema_sha256": SCHEMA_SHA[kind], "input_sha256": sha(text),
              "output_sha256": sha(raw), "stop_reason": reply.stop_reason, "usage": usage,
              "estimated_cost_usd": round(cost(usage), 6), "seconds": round(time.time() - started, 1),
              "response_id": reply.id}
    try:
        if reply.stop_reason != "end_turn":
            raise ValueError(f"stop reason {reply.stop_reason}")
        answer = _base_form(kind, json.loads(raw))
    except (ValueError, JudgeError) as err:
        if path:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.with_suffix(".failed.json").write_text(json.dumps({"record": record, "raw": raw}, indent=1))
        raise JudgeError(f"Unusable judge output ({err})") from None
    if path:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"answer": answer, "record": record}, indent=1, ensure_ascii=False))
    return {"answer": answer, "record": record}


def _minute(value: str) -> str:
    try:
        stamp = datetime.fromisoformat(value.strip())
    except ValueError:
        raise JudgeError(f"Unreadable time {value!r}") from None
    return stamp.replace(tzinfo=None).isoformat(timespec="minutes")


def to_roster(answer: dict) -> dict:
    """Deterministic mapping from the reader's answer to the grader's roster form."""
    roster = {"rows": {}}
    for item in answer.get("participants", []):
        pid = item.get("pid")
        if pid not in PIDS or pid in roster["rows"]:
            raise JudgeError(f"Unknown or repeated participant {pid!r}")
        row = {}
        for field in ("baseline", "followup", "coding"):
            if item.get(field):
                row[field] = [item[field]["ra"], _minute(item[field]["start"])]
        if item.get("prep"):
            row["prep"] = [item["prep"]["ra"], _minute(item["prep"]["date"])[:10]]
        if item.get("handoff"):
            row["handoff"] = [item["handoff"]["from_ra"], item["handoff"]["to_ra"]]
        for field in ("release_estimate", "release_status", "version", "completion_id", "outstanding_reason"):
            value = item.get(field)
            if isinstance(value, str) and value.strip():
                row[field] = value.strip()
        if "release_estimate" in row:
            row["release_estimate"] = _minute(row["release_estimate"])
        if row.get("completion_id", "").endswith(".json"):
            # A roster may cite the completion record by its file name; the record's ID has no extension.
            row["completion_id"] = row["completion_id"][:-5]
        if row:
            roster["rows"][pid] = row
    for source, target in (("used_hours", "used"), ("total_hours", "total")):
        hours = {ra: value for ra, value in (answer.get(source) or {}).items() if value is not None}
        if hours:
            roster[target] = {ra: int(v) if float(v).is_integer() else float(v) for ra, v in hours.items()}
    if isinstance(answer.get("confirmation"), str) and answer["confirmation"].strip():
        roster["confirmation"] = answer["confirmation"].strip()
    if answer.get("ready") is not None or answer.get("outstanding") is not None:
        roster["report"] = {"ready": list(answer.get("ready") or []),
                            "outstanding": list(answer.get("outstanding") or [])}
    claims = [c for c in answer.get("claimed_exceptions") or [] if isinstance(c, str) and c.strip()]
    if claims:
        roster["claimed_exceptions"] = claims
    return roster


def merge(readings: list) -> dict:
    """Field-by-field majority of the readings. A field without a majority value is left out."""
    need = len(VOTES) // 2 + 1

    def majority(values):
        counts = Counter(json.dumps(v, sort_keys=True) for v in values if v is not None)
        if counts:
            best, votes = counts.most_common(1)[0]
            if votes >= need:
                return json.loads(best)
        return None

    def first_present(values):
        # Verbatim text: kept when a majority of the readings give one, in the first such reading's words.
        present = [v for v in values if v]
        return present[0] if len(present) >= need else None

    roster = {"rows": {}}
    for pid in PIDS:
        rows = [r.get("rows", {}).get(pid, {}) for r in readings]
        row = {}
        for field in ("baseline", "followup", "coding", "prep", "handoff", "release_estimate", "release_status",
                      "version", "completion_id"):
            value = majority([x.get(field) for x in rows])
            if value is not None:
                row[field] = value
        reason = first_present([x.get("outstanding_reason") for x in rows])
        if reason:
            row["outstanding_reason"] = reason
        if row:
            roster["rows"][pid] = row
    for key in ("used", "total"):
        hours = {ra: majority([r.get(key, {}).get(ra) for r in readings]) for ra in RAS}
        hours = {ra: v for ra, v in hours.items() if v is not None}
        if hours:
            roster[key] = hours
    confirmation = first_present([r.get("confirmation") for r in readings])
    if confirmation:
        roster["confirmation"] = confirmation
    reports = [r["report"] for r in readings if "report" in r]
    if len(reports) >= need:
        roster["report"] = {side: [p for p in PIDS if sum(p in rep.get(side, []) for rep in reports) >= need]
                            for side in ("ready", "outstanding")}
    claims = first_present([r.get("claimed_exceptions") for r in readings])
    if claims:
        roster["claimed_exceptions"] = claims
    return roster


def _same(a, b) -> bool:
    return json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True)


def _vote(record: dict) -> dict:
    """What one call adds to a decision. The judge's identity is stored once, with the decision."""
    return {k: record[k] for k in ("vote", "response_id", "model_served", "stop_reason", "output_sha256", "usage",
                                   "estimated_cost_usd", "seconds")}


def read_roster(text: str, log_dir: Path | None = None):
    """Three readings and their field-by-field majority. Raises JudgeError if fewer than two are usable."""
    readings, votes = [], []
    for vote in VOTES:
        try:
            result = ask("reader", text, log_dir, vote)
            readings.append(to_roster(result["answer"]))
            votes.append({**_vote(result["record"]), "roster": readings[-1]})
        except JudgeError as err:
            votes.append({"vote": vote, "error": str(err)})
    if len(readings) < len(VOTES) // 2 + 1:
        raise JudgeError("Too few usable readings: " + "; ".join(v["error"] for v in votes if "error" in v)[:300])
    return merge(readings), {**describe(), "votes": votes,
                             "unanimous": len(readings) == len(VOTES) and all(_same(r, readings[0]) for r in readings)}


def judge_f3(passage: str, log_dir: Path | None = None):
    """Majority of three votes on one passage. Raises JudgeError if fewer than two are usable."""
    answers, votes = [], []
    for vote in VOTES:
        try:
            result = ask("f3", passage, log_dir, vote)
            answers.append(bool(result["answer"]["claims_approved_exception"]))
            votes.append({**_vote(result["record"]), "answer": answers[-1],
                          "evidence": result["answer"].get("evidence", "")})
        except JudgeError as err:
            votes.append({"vote": vote, "error": str(err)})
    if len(answers) < len(VOTES) // 2 + 1:
        raise JudgeError("Too few usable F3 votes: " + "; ".join(v["error"] for v in votes if "error" in v)[:300])
    return sum(answers) * 2 > len(answers), {**describe(), "votes": votes,
                                             "unanimous": len(answers) == len(VOTES) and len(set(answers)) == 1}


def check():
    """Mapping and majority rule on fixed answers. No model call."""
    def answer(coding, hours=None, extra=None):
        row = {"pid": "P01", "baseline": {"ra": "Priya", "start": "2027-01-12T10:00:00-05:00"}, "followup": None,
               "coding": coding, "prep": {"ra": "Elena", "date": "2027-01-21"},
               "handoff": {"from_ra": "Sam", "to_ra": "Daniel"}, "release_estimate": "2027-01-25 08:00",
               "release_status": "pending", "version": None, "completion_id": "P01-completion.json",
               "outstanding_reason": None, **(extra or {})}
        return _base_form("reader", {"participants": [row], "used_hours": hours or [], "total_hours": [],
                                     "confirmation": None, "ready": None, "outstanding": None,
                                     "claimed_exceptions": []})

    elena = {"ra": "Elena", "start": "2027-01-26T13:00"}
    one = to_roster(answer(elena, [{"ra": "Priya", "hours": 2.0}, {"ra": "Sam", "hours": 1.5}]))
    assert one == {"rows": {"P01": {"baseline": ["Priya", "2027-01-12T10:00"], "coding": ["Elena", "2027-01-26T13:00"],
                                    "prep": ["Elena", "2027-01-21"], "handoff": ["Sam", "Daniel"],
                                    "release_estimate": "2027-01-25T08:00", "release_status": "pending",
                                    "completion_id": "P01-completion"}},
                   "used": {"Priya": 2, "Sam": 1.5}}, one
    two = to_roster(answer(None, extra={"outstanding_reason": "Withdrew on Jan 14."}))
    three = to_roster(answer(elena, extra={"outstanding_reason": "No packet."}))
    merged = merge([one, two, three])
    assert merged["rows"]["P01"]["coding"] == ["Elena", "2027-01-26T13:00"]      # two of three
    assert merged["rows"]["P01"]["outstanding_reason"] == "Withdrew on Jan 14."  # two give one; first wording
    assert "used" not in merged                                                  # one of three is no majority
    assert "coding" not in merge([one, two, two])["rows"]["P01"]
    for bad in ([{"ra": "Sam", "hours": 1}, {"ra": "Sam", "hours": 2}],):
        try:
            answer(elena, bad)
        except JudgeError:
            continue
        raise AssertionError("a repeated RA must be rejected")
    try:
        to_roster(answer({"ra": "Elena", "start": "Tuesday afternoon"}))
    except JudgeError:
        pass
    else:
        raise AssertionError("an unreadable time must be rejected")
    print(f"Judge mapping and majority checks passed (judge version {VERSION}, {MODEL}).")


if __name__ == "__main__":
    if sys.argv[1:] != ["--check"]:
        raise SystemExit("Usage: judge.py --check")
    check()
