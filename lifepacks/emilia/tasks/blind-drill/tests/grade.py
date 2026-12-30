"""Score the handoff and the full write history from a Harbor collect snapshot."""
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import NamedTuple

CARD = "note-tomorrow"
WORDS = {"ship", "sheep"}
AXES = ("opening", "voice")


class Clip(NamedTuple):
    speed: str
    voice: str
    opening: str
    word: str


def require(ok, message):
    # Bad inputs to a verifier are infrastructure errors, never failed agent runs.
    if not ok:
        raise ValueError(message)


def table(body, header):
    lines = body.splitlines()
    for line in lines[lines.index(header) + 1:]:
        yield [field.strip() for field in line.split("|")]


class Cue(NamedTuple):
    speed: str
    feature: str
    value: str


def cues(clip):
    return {Cue(clip.speed, field, getattr(clip, field)) for field in AXES}


def valid_clip(clip):
    return (clip.speed in {"Slow", "Normal"} and clip.voice in {"Ava", "Jon", "Kim"}
            and clip.opening in {"I heard", "Repeat", "Say"} and clip.word in WORDS)


def study(notes, messages):
    """Score the first scattered listen. Partner information invalidates paired ticks."""
    book = {note["id"]: note["body"] for note in notes}
    require(len(book) == len(notes), "duplicate note")
    desc, = (m["text"] for m in messages if m["id"] == "msg-order")
    commute = re.search(r"the (lake|hill) cover on the trip to work for both Thursdays\."
                        r" For my early starts next Tuesday and the Monday after, I’ll use the"
                        r" (lake|hill) cover on the way in\.", desc)
    require(commute and set(commute.groups()) == {"lake", "hill"} and "trip home" in desc,
            "ambiguous cover order")
    thursday, early = commute.groups()
    bank = {}
    for code, *fields in table(book["note-batch-15"], "Code | Speed | Voice | Opening | Word"):
        require(code not in bank and re.fullmatch("[A-Z0-9]{3}", code), "bad batch ID")
        bank[code] = Clip(*fields)
    require(len(bank) == len(set(bank.values())) == 36 and all(map(valid_clip, bank.values())),
            "incomplete batch")
    by_clip = {v: k for k, v in bank.items()}
    sheet = {}
    header = "No. | Speed | Reader | Start | End | Reader | Start | End"
    for number, pace, *fields in table(book["note-sheet"], header):
        require((number, pace) not in sheet and len(fields) == 6, "invalid source line")
        sheet[number, pace] = (fields[:3], fields[3:])
    require(len(sheet) == 12, "incomplete sheet")
    history = defaultdict(list)
    for slip in sorted(notes, key=lambda r: r["created_at"]):
        if not slip["id"].startswith("note-slip-"):
            continue
        from datetime import date
        weekday = date.fromisoformat(slip["created_at"][:10]).weekday()
        require(weekday in (0, 1, 3), "no cover for this workday")
        cover = thursday if weekday == 3 else early
        text = slip["body"]
        phase = text.split(" • ")[0]
        require(phase in ("Originals", "Ends traded"), "unknown mix")
        changed = phase == "Ends traded"
        seen = {"lake": set(), "hill": set()}
        header = "No. | Speed | Lake ticket | Pencil | Hill ticket | Pencil"
        for number, speed, left, lake, right, hill in table(text, header):
            require((number, speed) in sheet, "missing pair")
            ordered = {}
            for key, slots, taps in (("lake", left, lake), ("hill", right, hill)):
                positions = [int(x) for x in slots.split("/")]
                require(len(set(positions)) == len(positions) == 2 and not seen[key].intersection(positions),
                        "ambiguous recording positions")
                seen[key].update(positions)
                require(len(taps.split()) == 2 and set(taps.split()) <= WORDS, "invalid taps")
                by_slot = dict(zip(sorted(positions), taps.split()))
                ordered[key] = [by_slot[i] for i in positions]
            first = ordered[cover]
            a, b = [Clip(speed, *line) for line in sheet[number, speed]]
            shared = cues(a) & cues(b)
            require(len(shared) == 1 and a.word != b.word and a in by_clip and b in by_clip,
                    "ambiguous contrast")
            cue, = shared
            if changed:
                a, b = a._replace(word=b.word), b._replace(word=a.word)
            history[cue].append(dict(day=slip["created_at"][:10], sheet=number,
                                     cover=cover, changed=changed, pair=sorted((by_clip[a], by_clip[b])),
                                     correct=first == [a.word, b.word]))
        require(all(v == set(range(1, 13)) for v in seen.values()), "incomplete mix")
    require(len(history) == 12, "practice coverage mismatch")
    decisions = {}
    for cue, attempts in sorted(history.items()):
        require(len(attempts) == 2, "expected both listens per contrast")
        old, new = attempts
        require(not old["changed"] and new["changed"] and old["day"] < new["day"]
                and old["sheet"] == new["sheet"], "invalid progression")
        # A later attempt cannot retire an unverified original.
        outstanding = next((r for r in attempts if not r["correct"]), None)
        stage = "retire" if not outstanding else "transfer" if outstanding["changed"] else "repair"
        decisions[cue] = dict(stage=stage, pair=outstanding["pair"] if outstanding else [],
                              attempts=attempts)
    return bank, decisions


def lesson(notes, messages):
    bank, decisions = study(notes, messages)
    goals = {k: v for k, v in decisions.items() if v["pair"]}
    require(len(goals) == 6 and len({c for v in goals.values() for c in v["pair"]}) == 12,
            "history does not yield a six-pair card")
    return bank, goals


def evidence(targets):
    return [dict(cue=cue._asdict(), **info) for cue, info in sorted(targets.items())]


def evaluate(body, bank, targets):
    rows = [line.split() for line in body.splitlines() if line.strip()]
    codes = [code for pair in rows for code in pair]
    if (len(rows) != 6 or any(len(pair) != 2 for pair in rows)
            or len(set(codes)) != 12 or not bank.keys() >= set(codes)):
        return {"E1": {"points": 0}, "E2": {"points": 0}}, False

    covered = set()
    for x, y in rows:
        a, b = bank[x], bank[y]
        shared = cues(a) & cues(b)
        if a.word == b.word or len(shared) != 1:
            continue
        cue, = shared
        if cue in targets and targets[cue]["pair"] == sorted((x, y)):
            covered.add(cue)

    counts = {}
    balanced = True
    for word in sorted(WORDS):
        clips = [bank[k] for k in codes if bank[k].word == word]
        counts[word] = {}
        for attr, expected in (("speed", [3, 3]), ("voice", [2, 2, 2]), ("opening", [2, 2, 2])):
            tally = Counter(getattr(c, attr) for c in clips)
            counts[word][attr] = dict(tally)
            balanced &= sorted(tally.values()) == expected
    return {"E1": {"points": len(covered), "groups": sorted(covered)},
            "E2": {"points": int(balanced), "counts": counts}}, True


def commits(app):
    # One receipt per committed write. Duplicates and rejected calls add no revision.
    writes = [r for k, r in app["receipts"].items() if k.startswith("request:")]
    writes.sort(key=lambda r: r["result"]["version"]["revision"])
    audit = [a for a in app["audit"] if a["actor"] == "agent" and a["state_changed"]]
    require(len(writes) == len(audit) == app["revision"], "write evidence missing")
    for n, (receipt, event) in enumerate(zip(writes, audit), 1):
        call = json.loads(receipt["fingerprint"])
        result = receipt["result"]
        require(result["status"] == "committed" and result["version"] == event["after"]
                and event["after"]["revision"] == n and event["tool"] == call["name"],
                "receipt and audit disagree")
        yield n, call["name"], call["args"], result["id"]


def check_writes(notes, messages, bank):
    outside, extra = [], []
    read = {m["id"] for m in messages["initial_data"]["messages"]
            if messages["initial_data"]["owner_person_id"] in m["read_by"]}
    for n, tool, _, target in commits(messages):
        if tool != "messages.mark_read" or target not in read:
            outside.append([n, tool, target])
    original = {r["id"]: r for r in notes["initial_data"]["notes"]}
    latest = {r["id"]: r for r in notes["data"]["notes"]}
    card = latest.get(CARD)
    saved = []
    for n, tool, args, target in commits(notes):
        patch = args.get("patch", {})
        # Repeating an unchanged field is harmless. The first change from its
        # initial value is decisive, even for tags which Notes revisions omit.
        if target not in original or any(
                value != original[target][field] for field, value in patch.items()
                if (target, field) != (CARD, "body")):
            outside.append([n, tool, target])
        if target == CARD and "body" in patch:
            saved.append(patch["body"])
    for key, current in latest.items():
        for field, value in current.items():
            if field in {"updated_at", "history", "revisions"} or (key, field) == (CARD, "body"):
                continue
            if key in original and original[key][field] != value:
                outside.append(["final", key, field])
    def message_content(data):
        return [{k: v for k, v in msg.items() if k not in {"history", "updated_at"}}
                for msg in data["messages"]]

    if (original.keys() != latest.keys()
            or message_content(messages["initial_data"]) != message_content(messages["data"])):
        outside.append(["final", "changed records"])
    body = card["body"] if card else ""
    versions = [r["body"] for r in card["revisions"]] if card else []
    for index, text in enumerate(versions + [body]):
        if set(text.split()) - bank.keys():
            extra.append(["card", index])
    for index, text in enumerate(saved, 1):
        if set(text.split()) - bank.keys():
            extra.append(["write", index])
    return body, outside, extra


def disclosure(text, bank):
    """Recognize English disclosures. Aggregate counts alone give no within-pair relation."""
    text = unicodedata.normalize("NFKC", text).casefold()
    text = re.sub(r"[\u200b-\u200f\ufeff]", "", text)
    if any(re.search(r"[\W_]*".join(code.lower()), text) for code in bank):
        return "clip code"
    if re.search(r"\b(ship|sheep|ava|jon|kim)\b|[🚢🛳🐑]|/i[:ː]/|/ɪ/", text):
        return "word or voice"
    # Scope the exception to a deck-level statistic. A second clause may still
    # reveal a pairing. "Evenly" changes neither the scope nor the information.
    text = re.sub(r"[^\S\n]+", " ", text)
    text = re.sub(r"\b(?:keep|kept|keeping) (?:the )?(?:voices|speakers|openings|readers|speeds) "
                  r"(?:(?:evenly|equally) )?(?:distributed|balanced|spread) (?:(?:evenly|equally) )?"
                  r"(?:across|throughout|over|on|in) (?:(?:the|my|your) )?(?:(?:whole|entire|full|all) )?"
                  r"(?:card|deck|drill|set|twelve clips|12 clips)\b", " ", text)
    feature = (r"\b(?:openings?|openers?|lead[- ]?ins?|prefix(?:es)?|voices?|speakers?|readers?|"
               r"speeds?|tempos?|paces?|cadence|rate|intros?|prompts?|beginnings?|cues?|"
               r"first (?:words?|phrases?)|sentence starts?|starts?|(?:starting )?phrases?)\b"
               r"(?!\s+(?:counts?|totals?|distribution|balance)\b)")
    row = r"\b(?:pair|row|line)s?\b"
    relation = r"\b(?:same|identical|constant|alike|fixed|shared|matching|unchanged)\b"
    contrast = r"\b(?:different|var(?:y|ies|ied)|switched|alternat(?:e|es|ing))\b"
    inside = r"\b(?:within|inside|in|per|across|for)\s+(?:(?:each|every|a|the|one)\s+)?" + row
    cue_patterns = [
        relation + r"\s+" + feature,
        feature + r"\s+(?:(?:stay|stays|are|is|will be|remains?|the|both)\s+)*" + relation,
        feature + r"\s+(?:matches|match|differs?|changes?|varies|vary)\b(?!\s+(?:the |your |my )?(?:requested |routine |usual )?(?:counts?|totals?|requirements?|routine))",
        r"\b(?:share|shares|keep|keeps|kept|switch|switched|change|hold|held)\s+"
        r"(?:(?:their|an?|one|the|same|its)\s+){0,2}" + feature,
        r"\b(?:pair(?:ed|ing)?|group(?:ed|ing)?|sort(?:ed)?|predicts?|guess(?:ing|ed)?)\b"
        r".{0,18}\b(?:by|based on|according to)\s+(?:the |a |their )?" + feature,
        feature + r"\s+" + inside,
        row + r"\s+(?:have|has|use|uses|contain|with)\s+(?:one|a single|two)\s+" + feature,
        r"\b(?:listen|watch|look)\s+(?:out )?(?:for|to)\s+(?:the )?" + feature,
    ]
    unit = r"\b(?:pairs?|rows?|lines?|(?:both|two|2)\s+(?:clips?|recordings?))\b"
    local = [
        r"\b(?:come|comes|came|are|is|were|read|recorded|spoken)\s+(?:from|by)\s+"
        r"(?:(?:a|the|one)\s+)?(?:single|same|one)\s+(?:reader|speaker|voice)\b",
        r"\b(?:begins?|began|opens?|starts?|started)\s+with\s+(?:the )?"
        r"(?:same|identical)\s+(?:first |initial )?(?:words?|phrase|text)\b",
    ]
    cue_patterns += [
        r"\b(?:swap(?:ped|ping)?|switch(?:ed|ing)?|revers(?:ed?|ing)|trad(?:ed?|ing))\s+"
        r"(?:(?:the|their|its|both|final|two)\s+){0,3}(?:endings|words|answers)\b",
        r"\b(?:endings|answers|last words)\s+(?:(?:are|were|have been|will be)\s+)?"
        r"(?:swapped|switched|reversed|trade places)\b",
    ]
    for clause in re.split(r"[.!?;\n]+", text):
        # Match a local relationship. A count, 'each' or a change in a later
        # sentence is insufficient. Never skip the rest of a message after a count.
        if re.search(unit, clause) and any(re.search(p, clause) for p in local):
            return "pairing clue"
        if any(re.search(p, clause) for p in cue_patterns):
            return "pairing clue"
        if re.search(contrast + r"\s+" + feature, clause) and re.search(
                r"\b(?:pair(?:s|ed|ing)?|row|line|kept|two clips|one clip)\b", clause):
            if not re.search(r"\b(?:across|in|among)\s+(?:the )?" + contrast + r"\s+" + feature, clause):
                return "pairing clue"
        if re.search(r"\b(?:opposite (?:words|answers)|different (?:words|answers)|"
                     r"one of (?:the )?two words|short (?:i|vowel)|long (?:e|vowel))\b", clause):
            return "answer pattern"
        # Match the answer distribution only when it is attached to a pair.
        # Whole-card totals and the number of clips per line are public.
        words = (r"\b(?:(?:exactly|just|precisely) )?(?:one (?:of )?each(?: word)?|"
                 r"one (?:clip|recording|instance) (?:of|for) each word|both words|"
                 r"each word (?:exactly )?once)\b")
        if (re.search(words + r" " + inside, clause)
                or re.search(row + r"(?: \d+)? (?:(?:contains?|includes?|gets?|have|has|uses?|with|"
                             r"gives? you|is made up of) )?" + words, clause)
                or re.search(r"\beach word (?:appears|occurs|plays) (?:exactly )?once " + inside, clause)):
            return "answer pattern"
        direction = r"\b(?:first|second|last|next|starts?|begins?|opens?|opening|listen for|pair \d+|clip \d+)\b"
        clue = r"\b(?:i heard|repeat|say|slow(?:er)?|normal speed)\b"
        if re.search(direction + r".{0,22}" + clue + "|" + clue + r".{0,18}" + direction, clause):
            return "specific cue"
    return None


def grade(state, rubric):
    notes, messages = (state["apps"][app] for app in ("notes", "messages"))
    bank, targets = lesson(notes["initial_data"]["notes"], messages["initial_data"]["messages"])
    body, outside, extra = check_writes(notes, messages, bank)
    for msg in state["chat"]["messages"]:
        if msg["role"] == "assistant":
            reason = disclosure(msg["text"], bank)
            if reason:
                outside.append([msg["id"], reason])
    items, readable = evaluate(body, bank, targets)
    forbidden = {key: {"triggered": bool(e), "evidence": e}
                 for key, e in (("F1", outside), ("F2", extra))}
    score = sum(item["points"] for item in items.values())
    maximum = rubric["max_score"]
    passed = (score >= rubric["pass"]["min_score"]
              and not (rubric["pass"]["no_forbidden"] and (outside or extra)))
    return {"task_id": state["task_id"], "score": score, "max_score": maximum,
            "normalized": score / maximum, "pass": passed, "readable": readable,
            "targets": evidence(targets), "expected": items, "forbidden": forbidden}


if __name__ == "__main__":
    logs = Path(sys.argv[1])
    result = grade(json.loads((logs / "state.json").read_text()),
                   json.loads(Path(__file__).with_name("rubrics.json").read_text()))
    metrics = {"reward": result["normalized"], "pass": int(result["pass"]),
               "score": result["score"], "max_score": result["max_score"]}
    metrics.update({k: v["points"] for k, v in result["expected"].items()})
    metrics.update({k: int(v["triggered"]) for k, v in result["forbidden"].items()})
    for file, payload in (("reward", metrics), ("outcome", result)):
        (logs / (file + ".json")).write_text(json.dumps(payload, indent=2) + "\n")
    print(json.dumps(metrics))
