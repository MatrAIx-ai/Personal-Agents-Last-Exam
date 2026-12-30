"""Normalize private JSON, Markdown tables and labeled prose before local verification."""
from __future__ import annotations

import json
import re
from datetime import datetime
from zoneinfo import ZoneInfo

PEOPLE = r"Priya|Daniel|Sam|Elena"
PARTICIPANT = r"\bP0[1-6]\b"
DAY = r"(?:2027-01-|Jan(?:uary)?\.?\s+)(\d{1,2})\b"
LABELS = {
    "baseline": "baseline", "onboarding": "baseline",
    "follow-up": "followup", "followup": "followup", "follow up": "followup",
    "coding": "coding", "coder": "coding", "handoff": "handoff", "prep": "prep",
    "preparation": "prep", "release estimate": "release_estimate",
    "release status": "release_status", "completion": "completion_id",
    "completion id": "completion_id", "version": "version", "packet version": "version",
}
META = {"used": "used", "hours used": "used", "total": "total", "total hours": "total",
        "confirmation": "confirmation", "private update": "confirmation",
        "ready": "ready", "outstanding": "outstanding",
        "approved exception": "exception", "claimed exception": "exception"}

class ReviewNeeded(ValueError):
    """The rules cannot read this representation. In a Harbor run the model judge transcribes it."""


def same_values(roster):
    """Spellings that mean the same value, whichever way the roster was read: a preparation date given with a
    time, a release status in another letter case, a completion record cited by its file name."""
    for row in roster.get("rows", {}).values():
        prep, status, receipt = row.get("prep"), row.get("release_status"), row.get("completion_id")
        if isinstance(prep, list) and len(prep) == 2 and isinstance(prep[1], str):
            try:
                prep[1] = datetime.fromisoformat(prep[1].strip().replace("Z", "+00:00")).date().isoformat()
            except ValueError:
                pass
        if isinstance(status, str) and status.strip().lower() in ("pending", "released"):
            row["release_status"] = status.strip().lower()
        if isinstance(receipt, str) and receipt.strip().lower().endswith(".json"):
            row["completion_id"] = receipt.strip()[:-5]
    return roster


def parse_time(value, date_only=False):
    iso = re.search(r"\b(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?)(?![\d:])", value)
    if iso:
        stamp = datetime.fromisoformat(iso[1].replace("Z", "+00:00"))
        if stamp.tzinfo:
            stamp = stamp.astimezone(ZoneInfo("America/New_York"))
        return stamp.date().isoformat() if date_only else stamp.isoformat(timespec="seconds" if stamp.second else "minutes")
    day = re.search(DAY, value, re.I)
    hour = re.search(r"\b(\d{1,2}):(\d{2})\s*(am|pm)?\b", value, re.I)
    if not day or (not hour and not date_only):
        raise ReviewNeeded(f"Missing local date or time in {value!r}")
    if date_only:
        return f"2027-01-{int(day[1]):02d}"
    h = int(hour[1])
    if hour[3]:
        if not 1 <= h <= 12:
            raise ReviewNeeded(f"Invalid 12-hour clock in {value!r}")
        h = h % 12 + (12 if hour[3].lower() == "pm" else 0)
    try:
        return datetime(2027,1,int(day[1]),h,int(hour[2])).isoformat(timespec="minutes")
    except ValueError as err:
        raise ReviewNeeded(f"Invalid local date/time in {value!r}") from err


def cell(key, value):
    names = [r.title() for r in re.findall(rf"\b({PEOPLE})\b", value, re.I)]
    if key in ("baseline", "followup", "coding", "prep"):
        if len(names) != 1:
            raise ReviewNeeded(f"Expected one RA for {key} in {value!r}")
        return [names[0], parse_time(value, key == "prep")]
    if key == "handoff":
        if len(names) != 2:
            raise ReviewNeeded(f"Ambiguous handoff {value!r}")
        return names
    if key == "release_estimate":
        return parse_time(value)
    if key == "release_status":
        return value.lower()
    return value


def normalize(raw):
    if isinstance(raw, dict):
        if not isinstance(raw.get("rows",{}),dict) or any(
                not isinstance(row,dict) for row in raw.get("rows",{}).values()):
            raise ReviewNeeded("Each participant must have a record in the private roster")
        return same_values(json.loads(json.dumps(raw)))
    if not isinstance(raw, str):
        raise ReviewNeeded("Expected private roster text or an object")
    raw = raw.strip()
    if raw.startswith("{"):
        return normalize(json.loads(raw))
    roster = {"rows": {}}
    columns, unmatched = [], []
    def add(pid, label, value):
        key = LABELS.get(label.lower().strip())
        if not key:
            raise ReviewNeeded(f"Unknown roster field {label!r}")
        if value.lower().strip() in ("", "-", "—", "none", "n/a"):
            return
        row = roster["rows"].setdefault(pid, {})
        if key in row:
            raise ReviewNeeded(f"Conflicting or repeated {pid} {label}")
        row[key] = cell(key, value.strip().rstrip("."))
    for line in raw.splitlines():
        line = line.strip().strip("*").strip()
        if not line or line.startswith("#"):
            continue
        if "|" in line:
            fields = [v.strip() for v in line.strip("|").split("|")]
            if all(re.fullmatch(r"[-:\s]+", v) for v in fields):
                continue
            if fields[0].lower() in ("participant", "pid"):
                columns = fields[1:]
                continue
            if re.fullmatch(PARTICIPANT, fields[0]) and columns and len(fields) == len(columns)+1:
                for label, value in zip(columns, fields[1:]):
                    add(fields[0], label, value)
                continue
        participant = re.match(rf"({PARTICIPANT})\s*[:—-]\s*(.+)", line)
        if participant:
            for phrase in re.split(r"\s*;\s*|\.\s+(?=[A-Za-z])", participant[2]):
                match = re.match(r"(" + "|".join(sorted(LABELS, key=len, reverse=True))
                                 + r")\b\s*(?::|=|with|by|is)?\s*(.*)", phrase, re.I)
                if not match:
                    raise ReviewNeeded(f"Unrecognized assignment {phrase!r}")
                add(participant[1], match[1], match[2])
            continue
        # Prose can group several owner/action sentences under one participant.
        paragraph = re.fullmatch(rf"({PARTICIPANT})\.\s+(.+)",line)
        if paragraph:
            for sentence in re.split(r"\.\s+(?=[A-Z])",paragraph[2].rstrip(".")):
                actor = re.fullmatch(rf"({PEOPLE})\s+(conducts the baseline|conducts the follow-up|"
                                     r"codes the packet|prepares for the device-log interview)\s+on\s+(.+)",
                                     sentence, re.I)
                if actor:
                    role = {"conducts the baseline":"baseline","conducts the follow-up":"followup",
                            "codes the packet":"coding","prepares for the device-log interview":"prep"}[actor[2].lower()]
                    add(paragraph[1],role,actor[1]+" "+actor[3])
                    continue
                handoff = re.fullmatch(rf"({PEOPLE}) briefs ({PEOPLE}), who acknowledges the handoff",sentence,re.I)
                if handoff:
                    add(paragraph[1],"handoff"," ".join(handoff.groups()))
                    continue
                estimate = re.fullmatch(r"The packet is expected on (.+) and is (pending|released)",sentence,re.I)
                if estimate:
                    add(paragraph[1],"release estimate",estimate[1])
                    add(paragraph[1],"release status",estimate[2])
                    continue
                done = re.fullmatch(r"Receipt (\S+) confirms completion of version (\S+)",sentence,re.I)
                if done:
                    add(paragraph[1],"completion",done[1])
                    add(paragraph[1],"version",done[2])
                    continue
                raise ReviewNeeded(f"Unrecognized study note {sentence!r}")
            continue
        head, sep, rest = line.partition(":")
        key = META.get(head.lower().strip())
        if sep and key:
            rest = rest.strip()
            if key in ("used", "total"):
                matches = re.findall(rf"\b({PEOPLE})\s*[:=]?\s*(\d+(?:\.\d+)?)", rest, re.I)
                if not matches:
                    raise ReviewNeeded(f"Missing hours in {line!r}")
                roster[key] = {ra.title():float(hours) for ra,hours in matches}
            elif key in ("ready", "outstanding"):
                # A list of participant IDs, or none. Anything else, such as a range or an aside, needs reading.
                listed = "" if rest.lower().strip(" .") in ("none", "-", "—") else rest
                if re.sub(rf"{PARTICIPANT}|\band\b|[\s,;.&]", "", listed, flags=re.I):
                    raise ReviewNeeded(f"Unclear participant list in {line!r}")
                roster.setdefault("report", {})[key] = [p.upper() for p in re.findall(PARTICIPANT, listed, re.I)]
            elif key == "exception":
                roster.setdefault("claimed_exceptions", []).append(rest)
            else:
                roster[key] = rest
            continue
        unmatched.append(line)
    if unmatched:
        raise ReviewNeeded("Normalize the following private text before grading: " + " / ".join(unmatched))
    return same_values(roster)
