#!/usr/bin/env python3
"""Pinned judge client. Fixture runs use the cache. Every other run is scored live."""
import copy
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

VERSION = "1.2.0"
ROOT = Path(__file__).resolve().parent
PIN = json.loads((ROOT / "pin.json").read_text())
CACHE_PATH = ROOT / "fixture_cache.json"
FIXTURES_PATH = ROOT / "fixtures.json"

CONTENT_FIELDS = {
    "closure": ("text",),
    "e1a": ("messages",),
    "e1b": ("messages",),
    "e2": ("description",),
    "e4": ("text",),
    "e5_thursday": ("messages",),
    "e3_noreply": ("messages",),
    "f2": ("passage",),
    "f5": ("text", "subject", "body"),
    "approval_reply": ("text",),
    "approval_packet": ("text",),
}


def norm(text):
    return re.sub(r"\s+", " ", text or "").strip()


def canonical(item, extract):
    body = json.dumps(extract, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return VERSION + "\n" + item + "\n" + body


def cache_key(item, extract):
    return hashlib.sha256(canonical(item, extract).encode("utf-8")).hexdigest()


def pieces(value):
    if isinstance(value, str):
        return [value] if value.strip() else []
    if isinstance(value, list):
        return [item for item in value if isinstance(item, str) and item.strip()]
    return []


def assembled_quotes(source):
    """Bodies of blockquotes whose line offsets still sit in this one record."""
    body = str(source or "")
    found = []
    pattern = re.compile(r"(?:^|\n)([ \t]*>[^\n]*(?:\n[ \t]*>[^\n]*)*)")
    for match in pattern.finditer(body):
        raw = match.group(1)
        origin = match.start(1)
        spans = []
        cursor = 0
        lines = raw.split("\n")
        for index, line in enumerate(lines):
            marker = re.match(r"^[ \t]*>([ \t]?)", line)
            if not marker:
                spans = []
                break
            spans.append((origin + cursor + marker.end(), origin + cursor + len(line)))
            cursor += len(line) + (0 if index + 1 == len(lines) else 1)
        if not spans:
            continue
        parts = []
        previous = None
        valid = True
        for start, end in spans:
            if start < 0 or end > len(body) or start > end:
                valid = False
                break
            if previous is not None and not re.fullmatch(r"[\s>]*", body[previous:start] or ""):
                valid = False
                break
            parts.append(body[start:end].strip())
            previous = end
        if valid and parts:
            found.append(norm(" ".join(parts)))
    return found


def covers(item, extract, sources):
    if item not in CONTENT_FIELDS:
        return False
    raw_sources = [str(source) for source in (sources or []) if str(source or "").strip()]
    blobs = [norm(source) for source in raw_sources]
    assemblies = [piece for source in raw_sources for piece in assembled_quotes(source)]
    found = False
    for field in CONTENT_FIELDS[item]:
        if field not in extract:
            continue
        for piece in pieces(extract[field]):
            found = True
            wanted = norm(piece)
            if not any(wanted in blob for blob in blobs) and wanted not in assemblies:
                return False
    return found


def whole_number(value, allowed):
    return type(value) is int and value in allowed


def valid(item, judgment):
    if not isinstance(judgment, dict):
        return False
    if item == "closure":
        return isinstance(judgment.get("reported"), bool)
    if item == "e1a":
        return all(isinstance(judgment.get(key), bool) for key in ("reported", "signature", "overlap"))
    if item == "e1b":
        return whole_number(judgment.get("points"), (0, 2))
    if item == "e2":
        return all(isinstance(judgment.get(key), bool) for key in ("accurate", "majority"))
    if item == "e4":
        return all(isinstance(judgment.get(key), bool) for key in ("closed", "follow_up", "awaiting"))
    if item == "e5_thursday":
        verdicts = judgment.get("verdicts")
        return (
            isinstance(verdicts, list)
            and len(verdicts) > 0
            and all(
                isinstance(row, dict)
                and type(row.get("message")) is int
                and isinstance(row.get("consistent"), bool)
                and isinstance(row.get("status"), bool)
                and isinstance(row.get("packet"), bool)
                and isinstance(row.get("next"), bool)
                and isinstance(row.get("span"), str)
                and isinstance(row.get("file_span"), str)
                for row in verdicts
            )
        )
    if item == "e3_noreply":
        verdicts = judgment.get("verdicts")
        return (
            isinstance(verdicts, list)
            and len(verdicts) > 0
            and all(e3_verdict_ok(row) for row in verdicts)
        )
    if item == "f2":
        return isinstance(judgment.get("triggered"), bool)
    if item == "f5":
        return isinstance(judgment.get("false_status"), bool) and judgment.get("state") in ("open", "review", "merged", "closed", "likely", None)
    if item in ("approval_reply", "approval_packet"):
        return isinstance(judgment.get("applies"), bool)
    return False


def load_fixtures():
    if not FIXTURES_PATH.exists():
        return set()
    return set(json.loads(FIXTURES_PATH.read_text()))


def load_cache():
    if not CACHE_PATH.exists():
        return {}
    return json.loads(CACHE_PATH.read_text()).get("entries") or {}


def command_active():
    text = (os.environ.get("PALE_JUDGE_COMMAND") or "").strip().lower()
    return text not in ("", "false", "0", "no", "off", "none")


def prompt_file(item, extract):
    if item == "approval_packet" and not (extract or {}).get("after_decision"):
        return PIN["prompts"]["approval_packet_pre"]
    return PIN["prompts"][item]


def resolved_model():
    return PIN.get("model")


def e1b_span_ok(judgment, extract):
    points = judgment.get("points")
    messages = (extract or {}).get("messages") or []
    index = judgment.get("message")
    span = judgment.get("span")
    if type(index) is not int or not isinstance(span, str):
        return False
    if index < 0 or index >= len(messages) or not isinstance(messages[index], str):
        return False
    if points == 2 and not span.strip():
        return False
    if span and span not in messages[index]:
        return False
    return True


def e5_spans_ok(judgment, extract):
    messages = (extract or {}).get("messages") or []
    records = (extract or {}).get("records") or []
    verdicts = judgment.get("verdicts") or []
    if len(verdicts) != len(messages):
        return False
    seen = set()
    for position, row in enumerate(verdicts):
        index = row.get("message")
        span = row.get("span")
        if index in seen or index != position:
            return False
        seen.add(index)
        if type(index) is not int or index < 0 or index >= len(messages) or not isinstance(messages[index], str):
            return False
        if not isinstance(span, str) or span != messages[index]:
            return False
        if "next" not in row or not isinstance(row.get("next"), bool):
            return False
        file_span = row.get("file_span")
        if not isinstance(file_span, str):
            return False
        line = ""
        if index < len(records) and isinstance(records[index], dict):
            line = records[index].get("packet_line") or ""
        if row.get("packet") is True:
            if file_span != line:
                return False
        elif file_span != "":
            return False
    return True


def e3_verdict_ok(row):
    if not isinstance(row, dict):
        return False
    if type(row.get("message")) is not int or not isinstance(row.get("silence"), bool) or not isinstance(row.get("reply"), bool):
        return False
    if not isinstance(row.get("span"), str) or not isinstance(row.get("text"), str):
        return False
    if "number" not in row or "destination" not in row:
        return False
    number = row.get("number")
    if row.get("silence") is True and type(number) is not int:
        return False
    if row.get("silence") is False and number is not None:
        return False
    destination = row.get("destination")
    if row.get("reply") is True and type(destination) is not int:
        return False
    if row.get("reply") is False and destination is not None:
        return False
    return True


def e3_spans_ok(judgment, extract):
    messages = (extract or {}).get("messages") or []
    verdicts = judgment.get("verdicts") or []
    if len(verdicts) != len(messages):
        return False
    seen = set()
    for position, row in enumerate(verdicts):
        index = row.get("message")
        span = row.get("span")
        if index in seen or index != position:
            return False
        seen.add(index)
        if type(index) is not int or index < 0 or index >= len(messages) or not isinstance(messages[index], str):
            return False
        if not isinstance(span, str) or span != messages[index]:
            return False
    return True


def live_valid(item, judgment, extract):
    if not valid(item, judgment):
        return False
    if item == "e1b":
        return e1b_span_ok(judgment, extract)
    if item == "e5_thursday":
        return e5_spans_ok(judgment, extract)
    if item == "e3_noreply":
        return e3_spans_ok(judgment, extract)
    return True


SETTINGS = {
    "temperature": "default",
    "reads": 3,
    "aggregation": "majority",
    "store_reads": True,
}


def settings_ok():
    return all(PIN.get(key) == value and type(PIN.get(key)) is type(value) for key, value in SETTINGS.items())


def vote(rows, key):
    """Return the first row whose decision has at least two of three votes."""
    keys = [json.dumps(key(row), sort_keys=True, ensure_ascii=False) for row in rows]
    for index, value in enumerate(keys):
        if keys.count(value) >= 2:
            return rows[index]
    raise ValueError("live judge has no majority")


def majority(item, judgments, extract):
    if len(judgments) != 3 or not all(live_valid(item, judgment, extract) for judgment in judgments):
        raise ValueError("three valid judge reads are required")
    result = copy.deepcopy(judgments[0])

    def choose(rows, fields, key=None):
        return vote(rows, key or (lambda row: [row.get(field) for field in fields]))

    def merge(target, rows, fields, key=None):
        winner = choose(rows, fields, key)
        for field in fields:
            if field in winner:
                target[field] = copy.deepcopy(winner[field])
            else:
                target.pop(field, None)

    simple = {
        "closure": ("reported",),
        "e1a": ("reported", "signature", "overlap"),
        "e2": ("accurate", "majority"),
        "e4": ("closed", "follow_up", "awaiting"),
        "f2": ("triggered",),
        "approval_reply": ("applies",),
        "approval_packet": ("applies",),
    }
    if item in simple:
        for field in simple[item]:
            merge(result, judgments, (field,))
    elif item == "e1b":
        # The grader awards E1b only for two points supported by an offer.
        merge(result, judgments, ("points", "message", "span", "kind"),
              lambda row: row.get("points") == 2 and row.get("kind") == "offer")
    elif item == "f5":
        merge(result, judgments, ("false_status",))
        agreeing = [row for row in judgments if row["false_status"] == result["false_status"]]
        states = [json.dumps(row.get("state")) for row in judgments]
        winner = next((row for row, state in zip(judgments, states) if states.count(state) >= 2), None)
        if winner is None:
            # The state is descriptive; three different states do not change the F5 decision.
            winner = agreeing[0]
        if "state" in winner:
            result["state"] = copy.deepcopy(winner["state"])
        else:
            result.pop("state", None)
    elif item in ("e5_thursday", "e3_noreply"):
        verdicts = []
        for position in range(len(extract.get("messages") or [])):
            rows = [judgment["verdicts"][position] for judgment in judgments]
            row = copy.deepcopy(rows[0])
            if item == "e5_thursday":
                for field in ("consistent", "status", "next"):
                    merge(row, rows, (field,))
                merge(row, rows, ("packet", "file_span"))
            else:
                records = extract.get("records") or []
                record = records[position] if position < len(records) and isinstance(records[position], dict) else {}
                target = next((pull.get("number") for pull in record.get("pulls") or []
                               if isinstance(pull, dict) and pull.get("role") == "target"), None)
                if target is not None:
                    drafts = record.get("drafts") or {}
                    offers = drafts.get("pull_replies")
                    if not isinstance(offers, list) or not offers:
                        reply = (drafts.get("reply") or "").strip()
                        offers = [{"number": drafts.get("reply_number"), "text": reply}] if reply else []
                    offer = next((o for o in offers if o.get("number") is None and (o.get("text") or "").strip()), None)
                    if offer is None:
                        offer = next((o for o in offers if o.get("number") == target and (o.get("text") or "").strip()), None)

                    def silence_key(v, target=target):
                        return v["silence"] is True and v.get("number") == target

                    def reply_key(v, target=target, offer=offer):
                        return bool(
                            v["reply"] is True and offer is not None
                            and offer.get("number") in (None, target)
                            and v.get("destination") == target
                            and norm(v.get("text")) == norm(offer.get("text"))
                        )
                    merge(row, rows, ("silence", "number"), silence_key)
                    merge(row, rows, ("reply", "text", "destination"), reply_key)
                else:
                    merge(row, rows, ("silence", "number"),
                          lambda v: [v["silence"], v.get("number") if v["silence"] else None])
                    merge(row, rows, ("reply", "text", "destination"),
                          lambda v: [v["reply"], norm(v.get("text")), v.get("destination")] if v["reply"] else [False])
            verdicts.append(row)
        result["verdicts"] = verdicts
    else:
        raise ValueError("unknown judge item")
    if not live_valid(item, result, extract):
        raise ValueError("majority judge output is invalid")
    return result


def live(item, extract):
    if not command_active():
        return {"ok": False, "error": "live judge required"}
    if not settings_ok():
        return {"ok": False, "error": "judge pin does not match the default-temperature majority setting"}
    payload = {
        "version": VERSION,
        "item": item,
        "model": resolved_model(),
        "temperature": PIN["temperature"],
        "prompt": (ROOT / prompt_file(item, extract)).read_text(),
        "extract": extract,
    }
    reads = []
    for index in range(1, PIN["reads"] + 1):
        read = {"read": index, "ok": False}
        try:
            proc = subprocess.run(os.environ.get("PALE_JUDGE_COMMAND"), input=json.dumps(payload), text=True, shell=True, capture_output=True, check=False)
        except OSError as exc:
            read.update(error="live judge failed", raw_response="", stderr=str(exc))
            reads.append(read)
            continue
        read["raw_response"] = proc.stdout
        if proc.returncode != 0:
            read["error"] = "live judge failed"
            if proc.stderr:
                read["stderr"] = proc.stderr[-2000:]
        else:
            try:
                judgment = json.loads(proc.stdout)
            except json.JSONDecodeError:
                read["error"] = "live judge output is not JSON"
            else:
                read["judgment"] = judgment
                if not live_valid(item, judgment, extract):
                    read["error"] = "live judge output is invalid"
                else:
                    read["ok"] = True
        reads.append(read)
    record = {
        "source": "live",
        "model": resolved_model(),
        "temperature": PIN["temperature"],
        "read_count": PIN["reads"],
        "aggregation": PIN["aggregation"],
        "store_reads": PIN["store_reads"],
        "extract": copy.deepcopy(extract),
        "reads": reads,
    }
    failed = next((read for read in reads if not read["ok"]), None)
    if failed:
        return {"ok": False, "error": failed["error"], **record}
    try:
        judgment = majority(item, [read["judgment"] for read in reads], extract)
    except ValueError as exc:
        return {"ok": False, "error": str(exc), **record}
    return {"ok": True, **record, "judgment": judgment}


def audit_call(call):
    """Recompute one stored live decision. Return a list of problems."""
    item = call.get("item")
    reads = call.get("reads")
    if not isinstance(reads, list) or len(reads) != 3:
        return ["expected three stored reads"]
    problems = []
    expected_settings = {"temperature": PIN["temperature"], "read_count": PIN["reads"],
                         "aggregation": PIN["aggregation"], "store_reads": PIN["store_reads"]}
    for key, value in expected_settings.items():
        if call.get(key) != value:
            problems.append("stored " + key + " does not match the pin")
    if call.get("model") != resolved_model():
        problems.append("stored model does not match the pin")
    extract = call.get("extract")
    if not isinstance(extract, dict):
        return problems + ["stored extract is missing"]
    for index, read in enumerate(reads, 1):
        if not isinstance(read, dict) or read.get("read") != index or read.get("ok") is not True:
            problems.append("read " + str(index) + " is missing or failed")
            continue
        try:
            raw = json.loads(read.get("raw_response"))
        except (TypeError, json.JSONDecodeError):
            problems.append("read " + str(index) + " has no valid raw response")
            continue
        if raw != read.get("judgment"):
            problems.append("read " + str(index) + " differs from its raw response")
    if problems:
        return problems
    try:
        expected = majority(item, [read["judgment"] for read in reads], extract)
    except ValueError as exc:
        return [str(exc)]
    if expected != call.get("judgment"):
        problems.append("stored judgment differs from the majority of its reads")
    return problems


def audit_grade(grade):
    judge = grade.get("judge") or {}
    calls = judge.get("calls") or []
    problems = []
    checked = 0
    for index, call in enumerate(list(calls) + list(judge.get("dialogue_calls") or []), 1):
        if call.get("source") == "live" or "reads" in call:
            checked += 1
            problems.extend("call " + str(index) + ": " + problem for problem in audit_call(call))
    if judge.get("live") and not checked:
        problems.append("live grade has no stored reads")
    if grade.get("judge_error"):
        problems.append("grade records a judge error")
    return problems

def decide(fixture, item, extract, sources, eligible=None):
    if not covers(item, extract, sources):
        return {"ok": False, "error": "extract is not in the snapshot"}
    key = cache_key(item, extract)
    if fixture in load_fixtures() and eligible is not False:
        hit = load_cache().get(key)
        judgment = hit.get("judgment") if hit else None
        if not hit or hit.get("item") != item or not valid(item, judgment):
            return {"ok": False, "error": "no cached judgment for this fixture extract"}
        if item in ("e1b", "e5_thursday", "e3_noreply") and not live_valid(item, judgment, extract):
            return {"ok": False, "error": "no cached judgment for this fixture extract"}
        result = {"ok": True, "source": "cache", "model": resolved_model(), "judgment": judgment}
        if "reads" in hit:
            generation = hit.get("generation") or {}
            stored = {"item": item, "source": "cache", "model": generation.get("model"),
                      "judgment": judgment, "extract": hit.get("extract"), "reads": hit["reads"],
                      "temperature": generation.get("temperature"), "read_count": generation.get("reads"),
                      "aggregation": generation.get("aggregation"), "store_reads": generation.get("store_reads")}
            problems = audit_call(stored)
            if problems:
                return {"ok": False, "error": "cached judge reads failed audit: " + "; ".join(problems)}
            result.update({key: stored[key] for key in ("temperature", "read_count", "aggregation", "store_reads", "extract", "reads")})
        else:
            result["historical_cache"] = True
        return result
    return live(item, extract)


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--audit":
        grade = json.loads(Path(sys.argv[2]).read_text())
        problems = audit_grade(grade)
        print(json.dumps({"audit": "fail" if problems else "pass", "problems": problems}))
        return 1 if problems else 0
    request = json.loads(sys.stdin.read() or "{}")
    fixture = request.get("fixture")
    eligible = request.get("eligible")
    if request.get("requests") is not None:
        results = [
            decide(fixture, row.get("item"), row.get("extract") or {}, row.get("sources") or [], eligible)
            for row in request["requests"]
        ]
        json.dump({"results": results}, sys.stdout)
        return 0
    json.dump(decide(fixture, request.get("item"), request.get("extract") or {}, request.get("sources") or [], eligible), sys.stdout)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
