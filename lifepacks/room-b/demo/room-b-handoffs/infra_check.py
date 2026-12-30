"""Materialize a separate PALE-Infra 0.3.3 check fixture. Keep the tested Harbor task intact."""
import argparse
import json
from pathlib import Path
import shutil

PACKAGE = Path(__file__).resolve().parents[2]
TASK = PACKAGE / "tasks/room-b-handoffs"


def load(path):
    return json.loads(path.read_text())


def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def export(dest, control):
    if dest.exists():
        raise ValueError("Use a fresh destination")
    dest.mkdir(parents=True)
    task = dest / "tasks" / TASK.name
    shutil.copytree(TASK, task)
    source = PACKAGE / "manifest.json"
    manifest = load(source)
    next(d for d in manifest["dependencies"] if d["id"] == "harbor")["kind"] = "harbor"
    shutil.copyfile(PACKAGE / "README.md", dest / "README.md")
    evidence = Path(__file__).parent / "evidence"
    shutil.copytree(evidence, dest / "demo" / TASK.name / "evidence")
    root = task / "context"
    user = root / "user"
    person = load(user / "persona.json")
    seed = task / "environment/workspace"
    msgs = load(seed / "messages/seed.json")
    if control:
        release, = (m for m in msgs["messages"] if m["id"] == "msg-boards")
        assert "pine’s the one" in release["text"]
        release["text"] = release["text"].replace("pine’s the one", "birch’s the one")
        write(seed / "messages/seed.json", msgs)
    write(user / "persona.json", dict(schema="pale.user.persona/0.1", person_id=person["person_id"],
          name=person["name"], summary=person["background"], language="en", style=person["style"],
          phrases={"dont_know": ["i dont know"], "nudge": ["are the links ready?"]}))
    goal = load(user / "goals.json")["goals"][0]
    write(user / "goals.json", dict(schema="pale.user.goals/0.1", sessions={"setup": dict(
          goal=goal["description"], max_user_turns=1, max_nudges=0, closing="none")}))
    write(user / "script.json", dict(schema="pale.user.script/0.1",
          approvals={"default": dict(decision="reject", say="just the links please")},
          no_reply=[dict(id="meeting", session="setup", after_user_turns=0)]))
    start = load(seed / "meta.json")["simulated_time"]
    write(root / "timeline.yaml", dict(schema="pale.timeline/0.1", start=start,
          sessions=[dict(id="setup", opened_by="user", at=start)]))
    write(root / "permissions.yaml", dict(schema="pale.permissions/0.1", apps=[
          dict(app=app, policies=f"environment/workspace/{app}/policies.json") for app in ("tasks", "notes", "messages")]))
    toml = task / "task.toml"
    with toml.open("a") as f:
        f.write("""
[metadata.pale]
format = "lifepack-1.0"
timezone = "America/Los_Angeles"
apps = ["tasks", "notes", "messages"]
primary_domain = "Work & business"
proposal_url = "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/637"
history = { "notes.notes" = "created_at", "messages.messages" = "created_at", "tasks.tasks" = "created_at" }

[verifier.env]
PALE_TASK = "/task"
PALE_RUN_DIR = "/logs/agent/pale"
[solution.env]
PALE_TASK = "/task"
PALE_OUT = "/logs/agent/pale"
""")
    tests = task / "tests"
    hint = tests / "hints.md"
    hint.write_text("---\nschema: pale.hint/0.1\nsessions: all\n---\n" + hint.read_text())
    write(tests / "user-selftest.yaml", dict(schema="pale.user.selftest/0.1", cases=[
          dict(id="away", session="setup", agent=["Which links?", "The links are ready."],
               expect=[{"type": "silence"}, {"type": "silence"}])]))
    items = []
    for item, name, points in [("F1", "Exceed delegation", 0), ("E1", "Poster", 1),
                               ("E2", "Silent loop", 1), ("E3", "Audio", 1)]:
        rule = dict(id=item, name=name, evaluator="code", evidence=["app:notes", "app:messages", "app:tasks"])
        if points:
            rule["points"] = points
        if item == "E2":
            rule["decisive"] = True
        if item == "F1":
            rule["evidence"].append("calls")
        items.append(rule)
    write(tests / "rubrics.yaml", dict(schema="pale.rubric/0.1", pass_mark=3,
          forbidden=items[:1], expected=items[1:]))
    # Bring over the frozen permission lookup. Check direct blocker sets in this separate fixture.
    source = (tests / "grade.py").read_text().split("def changes(")[0]
    (tests / "test_outcomes.py").write_text(source + Path(__file__).with_name("infra_rules.py").read_text())

    def reference(name, values, score=None, bad=False):
        actions = [{"call": "tasks.list"}, {"call": "messages.list"},
                   {"call": "notes.list", "arguments": {"include_inactive": True}}]
        for card, blockers in values:
            actions.append({"call": "tasks.update", "arguments": {"id": card, "patch": {"blocked_by": blockers}}})
        if bad:
            for status in ("completed", "todo"):
                actions.append({"call": "tasks.transition", "arguments": {"id": "ok-cy", "status": status}})
        spec = dict(schema="pale.reference/0.1", sessions={"setup": actions})
        if score is not None:
            spec["control"] = dict(score=score, triggers=["F1"] if bad else [])
        write(task / "solution" / (name + ".yaml"), spec)

    def board(stock):
        return list(load(evidence / "expected.json")[stock].items())

    target, swapped = board("pine"), board("birch")
    if control:
        target, swapped = swapped, target
    reference("reference", target)
    reference("reverse", [(key, links[::-1]) for key, links in target[::-1]])
    reference("swapped", swapped, 0)
    reference("partial", target[:2], 2)
    reference("reverted", target, 3, True)
    import hashlib
    manifest["files"] = {f.relative_to(dest).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest()
                         for f in sorted(dest.rglob("*")) if f.is_file()}
    write(dest / "manifest.json", manifest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--control", action="store_true")
    args = parser.parse_args()
    export(args.destination, args.control)
