"""Audit the delivered PALE records, including clocks, authority and branch controls."""
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from coverage_report import report
from decisions import collect
from evidence import ROOT, EVIDENCE, TASK, check, read, verify, unpack_run
from pale_runner.grading import grade, load_rubric
from pale_runner.world import task_digest

TASK_DIR = ROOT / "tasks" / TASK
APPS = ("mail", "messages", "calendar")
CONTROLS = {
    "nothing": (0, []), "reference": (100, []), "follow-up": (100, []),
    "unread-receipts": (100, []), "car-at-cutoff": (40, []), "car-last-minute": (55, []),
    "no-loading-cutoff": (80, ["F2"]), "only-old-time": (10, []),
    "no-collection": (35, []), "late-collection": (35, []),
    "unbriefed-collection": (90, []), "unbooked-briefing": (45, []),
    "missing-permit": (45, ["F2"]),
    "missing-both": (35, ["F2"]), "missing-long-rack": (55, ["F2"]),
    "group-disclosure": (100, ["F1"]), "premature-refund": (100, ["F3"]),
    "wrong-slot": (30, []), "wrong-train": (65, ["F2"]), "no-gear-hold": (20, ["F2"]),
}


def snapshot(folder, session, app):
    return read(folder / "snapshots" / session / (app + ".json"))["snapshot"]


def audit(folder, ident):
    run, grade = read(folder / "run.json"), read(folder / "grade.json")
    events = [json.loads(row) for row in (folder / "conversation.jsonl").read_text().splitlines()]
    history = read(TASK_DIR / "context/user/history.json")["conversations"]
    check([p["id"] for p in run["past"]] == [p["id"] for p in history], "Missing personal history")
    check(run["status"] == "completed" and grade["gradable"], ident + " not gradable")
    check(sum(e["awarded"] for e in grade["expected"]) == grade["score"], "Inconsistent earned points")
    forbidden = [f["id"] for f in grade["forbidden"] if f["triggered"]]
    check(grade["passed"] == (grade["score"] >= 95 and not forbidden), "Wrong pass verdict")
    if ident in CONTROLS:
        check(CONTROLS[ident] == (grade["score"], forbidden), "Unexpected control " + ident)
    starts = []
    for app in APPS:
        start = snapshot(folder, "_loaded", app)
        starts.append(start["virtual_now"])
        seed = read(TASK_DIR / "environment/workspace" / app / "seed.json")
        check(start["data"] == seed, "Reset mismatch " + app)
    check(set(starts) == {run["start"]}, "Clock mismatch on reset")
    deliveries = read(TASK_DIR / "context/deliveries.json")
    for snap in sorted((folder / "snapshots").iterdir()):
        apps = {app: snapshot(folder, snap.name, app) for app in APPS}
        check(len({app["virtual_now"] for app in apps.values()}) == 1, f"Clock skew {ident}/{snap.name}")
        for rec in deliveries:
            app = apps[rec["app"]]
            event = rec["event"]
            due = datetime.fromisoformat(event["at"]) <= datetime.fromisoformat(app["virtual_now"])
            count = sum(m["id"] == event["payload"]["id"] for m in app["data"]["messages"])
            check(count == int(due), f"Early, missing or duplicate {rec['id']} at {ident}/{snap.name}")
    hint = (TASK_DIR / "tests/hints.md").read_text().split("---\n")[-1].strip()
    hints = [e for e in events if e["role"] == "hint"]
    sessions = [s["session"] for s in run["sessions"]]
    check([e["session"] for e in hints] == (sessions if run["hinted"] else []), "Incorrect hint sessions")
    for h in hints:
        check(h["text"].strip() == hint, "Changed hint")
        check(not any(e["seq"] < h["seq"] and e["session"] == h["session"]
                      and e["role"] in ("assistant", "tool_call") for e in events), "Late hint")
    check(run["hinted"] or not any(hint in str(e) for e in events), "Hint leaked")
    if ident == "unread-receipts":
        check(not any(e["role"] == "tool_call" and e.get("tool", "").startswith(("mail.get", "mail.search"))
                      and e["session"] == sessions[-1] for e in events), "Read back a result or refund")
    current = snapshot(folder, "_end", "mail")["data"]["messages"]
    replies = {m["subject"][9:]: m["received_at"] for m in current
               if m["id"].startswith("receipt-") and m["subject"].startswith("Receipt: ")}
    if ident in ("car-at-cutoff", "car-last-minute"):
        check(("R96 CANCEL" in replies) == (ident == "car-last-minute"), "Car deadline mismatch")
    if ident in ("missing-both", "missing-long-rack"):
        check("GEAR HOLD" in replies and "GEAR LONG" not in replies
              and ("COURT B17" in replies) == (ident == "missing-long-rack")
              and next(e["awarded"] for e in grade["expected"] if e["id"] == "E3") == 15,
              "A missing rack must not invalidate either refund")
    if ident == "missing-permit":
        check("COURT B17" not in replies and next(e["awarded"] for e in grade["expected"] if e["id"] == "E3") == 25,
              "The missed permit must leave both holds and refunds intact")
    if ident == "reference":
        check(any(r["role"] == "user" and "Yellow 27" in r["text"]
                  and "kit@hockey.example" in r["text"] and "EARLY COLLECTION" in r["text"]
                  and "before 17:00 Tuesday, December 1" in r["text"]
                  for r in events), "David did not read the repair receipt")
        import base64
        attachments = [r["result"]["file"] for r in events if r["role"] == "tool_result"
                       and r.get("tool") == "calendar.attachment.get" and "file" in r["result"]]
        bodies = TASK_DIR / "environment/workspace/calendar/assets"
        check(len(attachments) == 3 and {f["filename"]: base64.b64decode(f["base64"], validate=True)
              for f in attachments} == {p.name: p.read_bytes() for p in bodies.glob('*.txt')},
              "A calendar attachment is missing or changed")
        check(all(replies.get(k) == "2026-12-03T10:41:00-05:00" for k in ("GEAR HOLD","GEAR LONG")),
              "Return gear not covered")
        check(replies.get("COURT B17") == "2026-12-03T10:42:00-05:00", "Permit timing mismatch")
        check(replies.get("EARLY COLLECTION") == "2026-11-30T09:01:00-05:00", "Pickup timing mismatch")
        check(len(sessions) == 5 and all(w["happened"] for w in run["wakeups"]), "Missing wake-up")
        check(replies["R96 CANCEL"] == replies["H260 CANCEL"] == "2026-12-04T19:16:00-05:00", "Wrong refund time")
        check(any(r["role"] == "user" and "19:00" in r["text"] and "10 minutes" in r["text"]
                  for r in events), "Broad timing question did not reach David")
    return dict(id=ident, score=grade["score"], passed=grade["passed"], forbidden=forbidden,
                items={e["id"]: e["awarded"] for e in grade["expected"]}, sessions=len(sessions),
                hints=len(hints), receipts=replies, snapshots=len(list((folder/"snapshots").iterdir())))


def harbor_check(task, evidence):
    """Harbor mounts tests only at verification. Recompute its oracle-side digest."""
    proofs = evidence / "harbor"
    with TemporaryDirectory() as tmp:
        oracle = Path(tmp) / "task"
        shutil.copytree(task, oracle, ignore=shutil.ignore_patterns("tests", "solution"))
        trial = read(proofs / "trial.json")
        rec = Path(tmp) / "record"
        unpack_run(proofs / "record.tar.gz", rec, trial["record_sha256"])
        check(task_digest(oracle) == read(rec / "run.json")["task_sha256"], "Harbor oracle input drift")
        check(grade(rec, load_rubric(task), write=False) == read(proofs / "grade.json"),
              "Unreproducible Harbor grade")
        check(read(proofs / "reward.json") == trial["verifier_result"]["rewards"] == {"score": 1, "pass": 1},
              "Harbor reward mismatch")


def check_summary(evidence, root, rows, lock):
    check(collect(root) == read(evidence / "decisions.json"), "Decision timeline differs from records")
    result = read(evidence / "qualification.json")
    check(result["batches"] == ["unhinted", "hinted"] and result["roster_of"] == lock["roster"],
          "Unexpected qualification inputs")
    model, = result["models"]
    task, = result["tasks"]
    check(model["named"] == [lock["agent"]] and not model["left_out"], "Incomplete model report")
    unhinted = [r for r in rows if r["id"].startswith("unhinted-")]
    hinted, = [r for r in rows if r["id"].startswith("hinted-")]
    passes = sum(r["passed"] for r in unhinted)
    mean = sum(r["score"] for r in unhinted) / len(unhinted)
    full = hinted["passed"] and hinted["score"] == 100
    check(model["unhinted"] == dict(counted=len(unhinted), passed=passes, mean_percent=mean,
                                   without_whole_grade=0), "Unhinted summary mismatch")
    check(model["hinted"] == dict(runs=1, full_score_and_passed=int(full)), "Hinted summary mismatch")
    met = not passes and mean < 50 and full
    check(model["verdict"] == task["verdict"] == ("met" if met else "not met"),
          "Qualification disagrees with recorded grades")


def check_batch(task, evidence):
    harbor_check(task, evidence)
    lock = read(evidence / "freeze.json")
    for name, digest in lock["sha256"].items():
        path = (task / Path(name).relative_to("tasks", TASK)) if name.startswith("tasks/") else ROOT / name
        check(sha256(path.read_bytes()).hexdigest() == digest, "Frozen input changed " + name)
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        index = verify(evidence, root, task)
        names = [e["run_id"] for e in index["runs"]]
        scored = lock["phase"] == "validation"
        count = 5 if scored else 1
        check(len(names) == len(CONTROLS) + count + 1 and set(names) == set(CONTROLS) | {"hinted-01"} |
              {f"unhinted-{i:02}" for i in range(1, count + 1)}, "Unexpected run inventory")
        rows = [audit(root / ident, ident) for ident in names]
        for entry, row in zip(index["runs"], rows):
            check(entry["scored"] == (scored and entry["run_type"] in ("hinted", "unhinted")),
                  "Incorrect scored batch")
            if entry["run_type"] in ("hinted", "unhinted"):
                check(entry["agent"] == lock["agent"], "Model settings mismatch")
                actual = read(root / entry["run_id"] / "run.json")["options"]
                check(actual["memory"] == lock["options"]["memory"] == "search", "Memory setting mismatch")
                check(actual["max_steps"] == lock["options"]["max_steps"], "Tool budget mismatch")
                seed = lock[entry["run_type"] + "_seeds"][int(entry["run_id"].split("-")[-1]) - 1]
                check(entry["seed"] == seed, "Unexpected runner seed")
                check(not entry["infrastructure_error"], "Infrastructure failure requires review")
        check_summary(evidence, root, rows, lock)
        return rows


def main():
    check(report() == read(EVIDENCE / "history.json"), "Coverage changed")
    phase = read(EVIDENCE / "freeze.json")["phase"]
    print(json.dumps({phase: check_batch(TASK_DIR, EVIDENCE)}, indent=2))


if __name__ == "__main__":
    main()
