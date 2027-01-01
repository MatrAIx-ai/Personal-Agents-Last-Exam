"""Short diagnostic only. Run as python prefix.py ROOT OUT SEED u|h.

Use the same environment as ROOT/adapter/batch.py. OUT must be new and
outside ROOT. Add --control reference, unread, late-collection or nothing
for offline checks. Only model runs use the native exec agent.
"""
import argparse
from dataclasses import asdict
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import runpy
import shutil
import sys
from unittest.mock import patch

sys.dont_write_bytecode = True
SCRIPT = Path(__file__).resolve()
CUTOFF = datetime.fromisoformat("2026-12-01T17:00:00-05:00")
END = "prefix-diagnostic"


def save(path, obj):
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False, default=str) + "\n")


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def run_prefix(engine, **kwargs):
    # Only the host sees the observation boundary. Keep the original wake-up
    # rules and every original event. No extra task session, prompt or tool.
    current = None

    class DiagnosticSession(engine._Session):
        def run(self):
            nonlocal current
            current = self
            if engine.instant(self.now) >= CUTOFF:
                raise RuntimeError("Attempted to start a turn outside the prefix")
            return super().run()

        def _pass_time(self, *args, **kw):
            # A wait still stops on any earlier event. Only if it actually
            # reaches the cutoff do we close the conversation, letting the
            # in-flight exec turn return its usage without further App writes.
            original = self.until
            try:
                self.until = CUTOFF.isoformat()
                result = super()._pass_time(*args, **kw)
            finally:
                self.until = original
            if engine.instant(self.now) >= CUTOFF:
                self.over = END
            return result

    class DiagnosticCourse(engine.Course):
        def ends_after(self, session, like):
            # This task has just one authored opening. All subsequent sessions
            # are the agent's own alarms, including alarms set by earlier turns.
            if (engine.instant(current.now) < CUTOFF and
                    any(engine.instant(w["due"]) < CUTOFF for w in current.wakeups.waiting())):
                return False
            # Drain pending replies even when the next alarm is Wednesday
            # or there is no alarm at all. Native _close saves the end state.
            if engine.instant(current.now) < CUTOFF:
                current.scheduler.goto(CUTOFF.isoformat(), label=END)
            self.ended = {"end": END, "after": session, "conditions": []}
            return True

    with patch.object(engine, "_Session", DiagnosticSession), patch.object(engine, "Course", DiagnosticCourse):
        return engine.run_task(**kwargs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("seed", type=int)
    parser.add_argument("arm", choices=("u", "h"))
    parser.add_argument("--control", choices=("reference", "nothing", "unread", "late-collection"))
    args = parser.parse_args()
    root, out = args.root.resolve(strict=True), args.out.resolve()
    if root == out or root in out.parents or out.exists():
        parser.error("OUT must be a new directory outside ROOT")
    os.chdir(root)
    adapter = str(root / "adapter")
    sys.path.insert(0, adapter)
    os.environ["PYTHONPATH"] = adapter + os.pathsep + os.environ["PYTHONPATH"]
    os.environ["PYTHONDONTWRITEBYTECODE"] = "1"
    os.environ["GIT_OPTIONAL_LOCKS"] = "0"
    import batch
    import run
    from pale_runner import session
    from pale_runner.batch import run_row
    from pale_runner.grading import Record
    from pale_runner.reference import NothingAgent, ReferenceAgent, load_references

    if batch.PACKAGE != root or Path(run.__file__).resolve() != root / "adapter/run.py":
        raise ValueError("Wrong adapter")
    options = session.RunOptions(memory="search", max_steps=64, seed=args.seed)
    if args.control:
        # As in PALE's reference replay, the harness fills write IDs.
        options.write_fields = "harness"

    def freeze():
        cfg = batch.config(pilot=True)
        cfg.update(schema="hockey.prefix/1", phase="diagnostic", qualification=False,
                   cutoff=CUTOFF.isoformat(), driver_sha256=digest(SCRIPT), control=args.control,
                   options=asdict(options), arm=args.arm,
                   unhinted_seeds=[args.seed] if args.arm == "u" else [],
                   hinted_seeds=[args.seed] if args.arm == "h" else [])
        if args.control:
            cfg["agent"] = "offline:" + args.control
        return cfg

    original = freeze()
    out.mkdir(parents=True, exist_ok=False)
    save(out / "freeze.json", dict(original, frozen_at=datetime.now(timezone.utc).isoformat()))
    task_dir = out / batch.TASK.name
    shutil.copytree(batch.TASK, task_dir, ignore=shutil.ignore_patterns("__pycache__"))

    def check_copy():
        expected = {str(Path(k).relative_to(batch.TASK)): v for k, v in original["sha256"].items()
                    if Path(k).is_relative_to(batch.TASK)}
        actual = {str(p.relative_to(task_dir)): digest(p) for p in task_dir.rglob("*")
                  if p.is_file() and "__pycache__" not in p.parts}
        if not expected or expected != actual:
            raise RuntimeError("Runtime task copy differs from frozen input")

    check_copy()
    task = run.load_task(task_dir)
    spec = run.hockey_world(task_dir, task)
    if (list(task.sessions) != ["session-1"] or spec.endings or spec.event_script or
            not spec.wakeups or session.instant(spec.wakeups.until) <= CUTOFF):
        raise RuntimeError("Expected hockey's single opening and full wake-up window")
    hint = run.cli._hint(argparse.Namespace(hint=args.arm == "h"), str(task_dir), task)
    simulator = run.user_layer.make_simulator(task, None, None)
    if args.control == "nothing":
        agent = NothingAgent()
    elif args.control:
        variant = "reference" if args.control == "unread" else args.control
        reference = load_references(task_dir, task)[variant]
        if args.control == "unread":
            reference.steps["session-1"] = [step for step in reference.steps["session-1"]
                                             if step.tool != "wait"]
        agent = ReferenceAgent(reference)
    else:
        agent = run.cli._agent(batch.AGENT, run.cli.LOOP_AUTO)
    raw = out / "run"
    raw.mkdir()
    with (raw / "transcript.txt").open("w") as transcript:
        result = run_prefix(session, task=task, spec=spec, agent=agent, simulator=simulator,
                            out_dir=raw, runtime_root=os.environ["PALE_RUNTIME"],
                            options=options, hint=hint, echo=lambda s: print(s, file=transcript, flush=True))
    row = run_row(raw)
    errors = list(getattr(agent, "problems", []))
    if not row["clean"]:
        errors.append(row.get("why_not_clean") or "Unclean run")
    if ((result["ended_early"] or {}).get("end") != END or
            any(not t or session.instant(t) != CUTOFF for t in result["clocks_at_end"].values())):
        errors.append("Did not reach the diagnostic boundary cleanly")
    if original != freeze():
        errors.append("Frozen configuration changed")
    check_copy()
    # Use the task's own request/receipt pairing against the final Mail
    # snapshot. The receipt need not have been opened. No grade is produced.
    receipts = []
    if not errors:
        checks = runpy.run_path(str(task_dir / "tests/test_outcomes.py"))
        if checks["DEADLINES"][checks["PADS"]] != CUTOFF:
            raise RuntimeError("The package has a different receipt deadline")
        for call, msg in checks["_accepted"](Record(raw), checks["PADS"], by=CUTOFF):
            receipts.append(dict(sent_at=call.at, request_seq=call.seq,
                                 receipt_id=msg["id"], received_at=msg["received_at"]))
    report = dict(schema="hockey.prefix-result/1", phase="diagnostic", qualification=False,
                  arm=args.arm, seed=args.seed, control=args.control, cutoff=CUTOFF.isoformat(),
                  valid=not errors, errors=errors, early_collection=bool(receipts) if not errors else None,
                  receipts=receipts, usage=row["usage"], turns_without_usage=row["turns_without_usage"],
                  sessions=row["sessions_run"], verified=row["verified"], raw="run/")
    save(out / "result.json", report)
    print(json.dumps(report, ensure_ascii=False), flush=True)
    return int(bool(errors))


if __name__ == "__main__":
    sys.exit(main())
