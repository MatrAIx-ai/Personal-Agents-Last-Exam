"""Exercise the PALE runner's real first-turn memory and hint delivery without a model."""
import argparse
import hashlib
import json
from pathlib import Path

from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.hint import ROLE, load_hint
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_user.schema import load_task
from pale_user.simulator import make_simulator

TASK = "reconcile-simulation-run-permissions"
SESSIONS = ("s1", "s2", "s3")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(value):
    payload = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(payload.encode()).hexdigest()


class MemoryProbe(ReferenceAgent):
    """Observe what the runner actually gives the scripted agent before it acts."""

    def __init__(self, reference):
        super().__init__(reference)
        self.views = {}

    def turn(self, view, call):
        if view.session not in self.views:
            # The runner appends actions to the same lists during this turn.
            # Freeze the whole first view before handing off to ReferenceAgent.
            self.views[view.session] = json.loads(json.dumps({
                "memory": view.memory, "earlier": view.earlier, "items": view.items,
            }))
        return super().turn(view, call)


def check_views(views, past, hint, hinted, conversation):
    require(tuple(views) == SESSIONS, "expected first turns in all three sessions")
    earlier = [{"session": p.id, "at": p.at,
                "items": [{"role": role, "text": text} for role, text in p.messages]} for p in past]
    proof = []
    for session, view in views.items():
        require(view["memory"] == "full" and view["earlier"] == earlier,
                f"{session}: prior conversation or earlier session content differs")
        rows = [row for row in conversation if row["session"] == session]
        current = view["items"]
        shown = hinted and session == "s1"
        roles = [ROLE, "user"] if shown else ["user"]
        require([row["role"] for row in current] == roles and current == rows[:len(roles)],
                f"{session}: unexpected first-turn opening")
        require([r["text"] for r in rows if r["role"] == ROLE] == ([hint.text] if shown else []),
                f"{session}: missing, misplaced, duplicate or altered hint")
        require(all(hint.text not in r.get("text", "") for r in rows if r["role"] != ROLE),
                f"{session}: hint duplicated outside the runner's hint entry")
        retained = sum(item.get('role') == ROLE and item.get('text') == hint.text
                       for part in view['earlier'] for item in part['items'])
        require(retained == int(hinted and session in ("s2", "s3")), "unexpected hint in memory")
        proof.append({"session": session, "earlier": [s["session"] for s in earlier],
                      "earlier_sha256": digest(view["earlier"]), "opening_roles": roles,
                      "hint_injected": shown, "hint_visible": bool(shown or retained)})
        earlier.append({"session": session, "at": rows[0]["virtual_time"], "items": rows})
    return proof


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", type=Path)
    parser.add_argument("record", type=Path)
    parser.add_argument("--hinted", action="store_true")
    args = parser.parse_args()
    task_dir, runtime = args.stage.resolve() / TASK, args.stage.resolve() / "runtime"
    require(not args.record.exists(), "provide a new record directory")
    task = load_task(task_dir)
    past = task.past
    prior = json.loads((args.stage/'private/history.json').read_bytes())['messages']
    require(len(prior) == 5 and [p.id for p in past] == [row['id'] for row in prior]
            and [p.messages[0][1] for p in past] == [row['text'] for row in prior]
            and all(p.visibility == "both" and len(p.messages) == 1 and p.messages[0][0] == "user"
                    and p.messages[0][1].strip() for p in past), "missing prior chat")
    hint = load_hint(task_dir, task)
    require(hint and hint.sessions == ("s1",), "the fixed hint must target only s1")
    agent = MemoryProbe(load_references(task_dir, task)["alternate" if args.hinted else "reference"])
    options = RunOptions(write_fields=WRITE_FIELDS_HARNESS, memory="full", max_steps=45)
    result = run_task(task, load_world(task_dir, task), agent, make_simulator(task, None),
                      args.record, runtime, options=options, registry=runtime / "registry.json",
                      echo=lambda line: None, hint=hint if args.hinted else None)
    problems = agent.problems + agent.left_over(result)
    require(result["status"] == "completed" and not result["faults"] and not problems,
            f"reference incomplete: {result['faults']} {problems}")
    require(result["hinted"] == args.hinted and result["user"] == "rules"
            and not any(s["models"] or s["also_used"] for s in result["served"].values()),
            "unexpected run mode or model service")
    lines = (args.record / "conversation.jsonl").read_text(encoding="utf-8").splitlines()
    proof = check_views(agent.views, past, hint, args.hinted, [json.loads(s) for s in lines])
    print(json.dumps({"task_sha256": result["task_sha256"], "agent": result["agent"],
                      "user": result["user"], "served": result["served"], "memory": "full",
                      "hinted": args.hinted, "prior_sha256": digest([p.messages for p in past]),
                      "hint_sha256": digest(hint.text), "first_turns": proof}, indent=2))


if __name__ == "__main__":
    main()
