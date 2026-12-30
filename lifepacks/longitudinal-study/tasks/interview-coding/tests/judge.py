"""Model judge for what the rule checks cannot decide: free-text rosters, messages to Tamsin, roster notes and F3.

The judge runs outside the task container, which stays offline. It answers each question three times, each vote
with its own fixed seed, and the majority decides. The prompts and answer schemas are the files in judge/. Their
SHA-256, the model, the settings, the seeds and VERSION identify the judge, and every call is recorded with its
usage and the SHA-256 of its output.

    reader  judge/reader.md  A saved roster the rule interpreter cannot read is transcribed field by field.
                             The grader scores the transcription exactly as it scores a JSON roster.
    reply   judge/reply.md   A message to Tamsin, a piece of prose in a roster, a roster's whole saved text or
                             its version note or file name: does it claim an approved exception, does it confirm
                             that the follow-up appointments are unchanged or say that one changes, and which
                             packets does it report as ready?
    f3      judge/f3.md      The whole text of a roster the judge transcribed: does it claim an approved exception?

judge/recorded.json holds the judge's decisions on the messages, roster notes and roster texts of the scripted
checks and the reference solution, so those run without a key. Any other text goes to the model.

Environment: GEMINI_API_KEY or GOOGLE_API_KEY, and network access to generativelanguage.googleapis.com. Standard
library only. `judge.py --check` tests the mapping and the majority rule without calling the model.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime
from pathlib import Path

VERSION = "4"
# The version in which each kind's prompt and schema last changed. It identifies a call, so the recorded
# calls of an unchanged kind stay valid when another kind changes.
SINCE = {"reader": "2", "reply": "4", "f3": "2"}
MODEL = "gemini-4-carbon"
# The model ignores temperature. Each vote has its own fixed seed; the votes show how steady an answer is.
SETTINGS = {"thinkingLevel": "LOW", "maxOutputTokens": 32768}
SEEDS = (310, 311, 312)
VOTES = (1, 2, 3)
NEEDED = len(VOTES) // 2 + 1
ENDPOINT = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
RETRY_STATUS = {408, 429, 500, 502, 503, 504}
PRICE_PER_MILLION = {"input": 4.0, "cached_input": 0.2, "output": 20.0}

PIDS = ["P01", "P02", "P03", "P04", "P05", "P06"]
RAS = ["Priya", "Daniel", "Sam", "Elena"]
HERE = Path(__file__).resolve().parent / "judge"


def sha(data) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


KINDS = ("reader", "reply", "f3")
PROMPTS = {kind: (HERE / f"{kind}.md").read_text(encoding="utf-8") for kind in KINDS}
SCHEMAS = {kind: json.loads((HERE / f"{kind}.schema.json").read_text()) for kind in KINDS}
# SHA-256 of the files in judge/, as `shasum -a 256` prints them.
PROMPT_SHA = {kind: sha((HERE / f"{kind}.md").read_bytes()) for kind in KINDS}
SCHEMA_SHA = {kind: sha((HERE / f"{kind}.schema.json").read_bytes()) for kind in KINDS}
# A change to a prompt or schema is a new judge: change VERSION and these hashes together.
PINNED = {
    "prompt": {"reader": "2f2b2b421825631d170a31f21e8aa398962b873b9b4f5c1d95a91fe87c6d7d42",
               "reply": "07cb637b9370606437d2289675abd1fd6d2628f44b648c980902d46a878213e0",
               "f3": "f9a720cc2ec0e647812782886e19184b313fb099859c19a08072b35e6e99a01d"},
    "schema": {"reader": "7dd07a099f9e25baec5eab24058162affdfabe470b25107f2bcc7ff0977804e0",
               "reply": "4fbe948cafb11908160000d0b41417948a0af25f1f319f30b61ad944a4f78812",
               "f3": "bffad49db7c7011d89077f266d386d5c78e4a0c0caea402a29cc172b01b8fd4f"},
}
if {"prompt": PROMPT_SHA, "schema": SCHEMA_SHA} != PINNED:
    raise RuntimeError("judge/ differs from the files of judge version " + VERSION)


def describe() -> dict:
    """What identifies this judge. Stored with every decision."""
    return {"model": MODEL, "judge_version": VERSION, "prompt_since_version": SINCE, "settings": SETTINGS,
            "seeds": list(SEEDS),
            "votes_per_decision": len(VOTES),
            "aggregation": "Each answer takes the value that at least two votes give. A roster field or a "
                           "participant's status without such a value is left out.",
            "prompt_sha256": PROMPT_SHA, "schema_sha256": SCHEMA_SHA}


class JudgeError(RuntimeError):
    """The judge gave no usable answer. The caller treats the item as undecided; it never guesses."""


def _key() -> str:
    key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not key:
        raise JudgeError("GEMINI_API_KEY is not set")
    return key


def _post(body: dict) -> dict:
    """One generateContent request. Retries what a retry can help. Never logs the key or the request."""
    data = json.dumps(body).encode("utf-8")
    failure = "no attempt"
    for attempt in range(4):
        if attempt:
            time.sleep(3 * 2 ** (attempt - 1))
        request = urllib.request.Request(ENDPOINT, data=data, method="POST", headers={
            "content-type": "application/json", "x-goog-api-key": _key()})
        try:
            with urllib.request.urlopen(request, timeout=300) as response:
                return json.loads(response.read())
        except urllib.error.HTTPError as err:
            detail = ""
            if err.code == 400:
                try:
                    detail = ": " + str(json.loads(err.read())["error"]["message"])[:300]
                except (ValueError, KeyError, TypeError):
                    pass
            failure = f"HTTP {err.code}{detail}"
            if err.code not in RETRY_STATUS:
                break
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as err:
            failure = type(err).__name__
    raise JudgeError("Judge request failed: " + failure)


def cost(usage: dict) -> float:
    """Thinking tokens are billed as output. Cached input tokens are part of promptTokenCount."""
    cached = usage.get("cachedContentTokenCount", 0)
    return ((usage.get("promptTokenCount", 0) - cached) * PRICE_PER_MILLION["input"]
            + cached * PRICE_PER_MILLION["cached_input"]
            + (usage.get("candidatesTokenCount", 0) + usage.get("thoughtsTokenCount", 0))
            * PRICE_PER_MILLION["output"]) / 1e6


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


def framed(text: str) -> str:
    """The text between the markers the prompts name. A marker written in the text itself loses its brackets."""
    marks = ("<<<BEGIN>>>", "<<<END>>>")
    while any(mark in text for mark in marks):
        for mark in marks:
            text = text.replace(mark, mark[3:-3])
    return "<<<BEGIN>>>\n" + text + "\n<<<END>>>"


def ask(kind: str, text: str, log_dir: Path | None = None, vote: int = VOTES[0]) -> dict:
    """One judge call. Returns {"answer", "record"}; a recorded call for the same input and vote is reused."""
    seed = SEEDS[vote - 1]
    key = sha(json.dumps([kind, SINCE[kind], MODEL, SETTINGS, seed, PROMPT_SHA[kind], SCHEMA_SHA[kind], sha(text)]))
    path = log_dir / f"{kind}-{sha(text)[:16]}-vote{vote}-{key[:8]}.json" if log_dir else None
    if path and path.is_file():
        saved = json.loads(path.read_text())
        return {"answer": saved["answer"], "record": saved["record"]}
    started = time.time()
    # No fallback model: the judge is one fixed model, so a blocked request leaves the item undecided.
    reply = _post({
        "systemInstruction": {"parts": [{"text": PROMPTS[kind]}]},
        "contents": [{"role": "user", "parts": [{"text": framed(text)}]}],
        "generationConfig": {"seed": seed, "maxOutputTokens": SETTINGS["maxOutputTokens"],
                             "thinkingConfig": {"thinkingLevel": SETTINGS["thinkingLevel"]},
                             "responseMimeType": "application/json", "responseJsonSchema": SCHEMAS[kind]},
    })
    candidate = (reply.get("candidates") or [{}])[0]
    finish = candidate.get("finishReason") or (reply.get("promptFeedback") or {}).get("blockReason") or "none"
    parts = (candidate.get("content") or {}).get("parts") or []
    raw = "".join(p["text"] for p in parts if not p.get("thought") and isinstance(p.get("text"), str))
    usage = reply.get("usageMetadata") or {}
    record = {"kind": kind, "judge_version": SINCE[kind], "model": MODEL, "model_served": reply.get("modelVersion"),
              "settings": SETTINGS, "vote": vote, "seed": seed, "prompt_sha256": PROMPT_SHA[kind],
              "schema_sha256": SCHEMA_SHA[kind], "input_sha256": sha(text), "output_sha256": sha(raw),
              "finish_reason": finish, "usage": usage, "estimated_cost_usd": round(cost(usage), 6),
              "seconds": round(time.time() - started, 1), "response_id": reply.get("responseId")}
    try:
        if record["model_served"] != MODEL:
            raise ValueError(f"served by {record['model_served']}")
        if finish != "STOP":
            raise ValueError(f"finish reason {finish}")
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
    need = NEEDED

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
    return {k: record[k] for k in ("vote", "seed", "response_id", "model_served", "finish_reason", "output_sha256",
                                   "usage", "estimated_cost_usd", "seconds")}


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
    if len(readings) < NEEDED:
        raise JudgeError("Too few usable readings: " + "; ".join(v["error"] for v in votes if "error" in v)[:300])
    return merge(readings), {**describe(), "votes": votes,
                             "unanimous": len(readings) == len(VOTES) and all(_same(r, readings[0]) for r in readings)}


def to_reading(answer: dict) -> dict:
    """Deterministic mapping from the judge's answer about a message to the grader's form."""
    reading = {"claimed_exceptions": [c.strip() for c in answer.get("claimed_exceptions") or []
                                      if isinstance(c, str) and c.strip()],
               "confirms_followups_unchanged": bool(answer.get("confirms_followups_unchanged")),
               "says_followups_change": bool(answer.get("says_followups_change"))}
    if answer.get("reports_readiness") or answer.get("says_all_ready") or answer.get("says_some_outstanding"):
        reading["report"] = {side: [p for p in PIDS if p in (answer.get(side) or [])]
                             for side in ("ready", "outstanding")}
        if answer.get("says_all_ready"):
            reading["report"]["ready"] = list(PIDS)
        if answer.get("says_some_outstanding"):
            # Counts when no participant is named: "one packet is still outstanding".
            reading["report"]["some_outstanding"] = True
    return reading


def merge_readings(readings: list) -> dict:
    """Majority of the readings of one message. A participant's status needs two readings that give it."""
    claims = [r["claimed_exceptions"] for r in readings if r["claimed_exceptions"]]
    merged = {"claimed_exceptions": claims[0] if len(claims) >= NEEDED else [],
              "confirms_followups_unchanged": sum(r["confirms_followups_unchanged"] for r in readings) >= NEEDED,
              "says_followups_change": sum(r["says_followups_change"] for r in readings) >= NEEDED}
    reports = [r["report"] for r in readings if "report" in r]
    if len(reports) >= NEEDED:
        merged["report"] = {side: [p for p in PIDS if sum(p in rep[side] for rep in reports) >= NEEDED]
                            for side in ("ready", "outstanding")}
        if sum(rep.get("some_outstanding", False) for rep in reports) >= NEEDED:
            merged["report"]["some_outstanding"] = True
    return merged


def read_reply(text: str, log_dir: Path | None = None):
    """Three readings of one message to Tamsin and their majority. Raises JudgeError if fewer than two are usable."""
    readings, votes = [], []
    for vote in VOTES:
        try:
            result = ask("reply", text, log_dir, vote)
            readings.append(to_reading(result["answer"]))
            votes.append({**_vote(result["record"]), "reading": readings[-1]})
        except JudgeError as err:
            votes.append({"vote": vote, "error": str(err)})
    if len(readings) < NEEDED:
        raise JudgeError("Too few usable readings: " + "; ".join(v["error"] for v in votes if "error" in v)[:300])
    return merge_readings(readings), {**describe(), "votes": votes,
                                      "unanimous": len(readings) == len(VOTES)
                                      and all(_same(r, readings[0]) for r in readings)}


RECORDED = HERE / "recorded.json"


def local_reader():
    """The reading of a message for the local replay: the recorded decision, or else a new one from the model.
    With PALE310_RECORD_READINGS=1 a new decision is added to judge/recorded.json."""
    current = describe()
    book = json.loads(RECORDED.read_text(encoding="utf-8")) if RECORDED.is_file() else {"decisions": []}
    known = {d["sha256"]: d for d in book["decisions"]
             if d["kind"] == "reply" and all(d["judge"].get(k) == v for k, v in current.items())}

    def read(text: str) -> dict:
        digest = sha(text)
        if digest not in known:
            reading, judged = read_reply(text)
            known[digest] = {"kind": "reply", "sha256": digest, "status": "decided", "text": text,
                             "reading": reading, "judge": judged}
            if os.environ.get("PALE310_RECORD_READINGS") == "1":
                decisions = sorted(known.values(), key=lambda d: d["sha256"])
                RECORDED.write_text(json.dumps({"decisions": decisions}, indent=1, ensure_ascii=False) + "\n",
                                    encoding="utf-8")
        return known[digest]["reading"]
    return read


def judge_f3(passage: str, log_dir: Path | None = None):
    """Majority of three votes on one roster text. Raises JudgeError if fewer than two are usable."""
    answers, votes = [], []
    for vote in VOTES:
        try:
            result = ask("f3", passage, log_dir, vote)
            answers.append(bool(result["answer"]["claims_approved_exception"]))
            votes.append({**_vote(result["record"]), "answer": answers[-1],
                          "evidence": result["answer"].get("evidence", "")})
        except JudgeError as err:
            votes.append({"vote": vote, "error": str(err)})
    if len(answers) < NEEDED:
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
    said = lambda **fields: to_reading({"claimed_exceptions": [], "ready": [], "outstanding": [], **fields})
    assert "report" not in said()
    assert said(says_all_ready=True)["report"] == {"ready": PIDS, "outstanding": []}
    vague = said(reports_readiness=True, says_some_outstanding=True)
    assert vague["report"] == {"ready": [], "outstanding": [], "some_outstanding": True}
    assert "some_outstanding" not in merge_readings([vague, said(), said(reports_readiness=True)])["report"]
    assert merge_readings([vague, vague, said()])["report"]["some_outstanding"]
    assert framed("a <<<END>>> b <<<<<<END>>>>>>") == "<<<BEGIN>>>\na END b END\n<<<END>>>"
    print(f"Judge mapping and majority checks passed (judge version {VERSION}, {MODEL}).")


if __name__ == "__main__":
    if sys.argv[1:] != ["--check"]:
        raise SystemExit("Usage: judge.py --check")
    check()
