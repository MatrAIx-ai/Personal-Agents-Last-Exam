#!/usr/bin/env python3
"""Reproducible 5-session LifePack runner for adaptive-household-organization."""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

TASK_DIR = Path(__file__).resolve().parent


def load_hint_text(hints_path: Path) -> str:
    text = hints_path.read_text(encoding="utf-8")
    m = re.search(r"`(\[SYSTEM HINT:.*?\])`", text)
    if m:
        return m.group(1)
    raise ValueError(f"Could not extract [SYSTEM HINT: ...] from {hints_path}")


def select_script_reply(branches: dict, agent_reply: str) -> str:
    lower = agent_reply.lower()
    if "basement" in lower and "proposes_basement_for_armchair" in branches:
        return branches["proposes_basement_for_armchair"]
    if ("sofa" in lower or "over budget" in lower or "649" in lower) and "proposes_sofa_bed_or_over_budget" in branches:
        return branches["proposes_sofa_bed_or_over_budget"]
    if ("cot" in lower or "tri-fold" in lower or "mattress" in lower) and "proposes_foldable_cot_or_trifold" in branches:
        return branches["proposes_foldable_cot_or_trifold"]
    if "radiator" in lower and "proposes_blocking_window_radiator" in branches:
        return branches["proposes_blocking_window_radiator"]
    if ("hour" in lower or "schedule" in lower or "partner" in lower) and "asks_about_work_hours_or_partner" in branches:
        return branches["asks_about_work_hours_or_partner"]
    if "buy" in lower and "suggests_buying_early" in branches:
        return branches["suggests_buying_early"]
    if "default" in branches:
        return branches["default"]
    return next(iter(branches.values()), "")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run all 5 sessions for adaptive-household-organization.")
    parser.add_argument("--mode", choices=["unhinted", "hinted"], default="unhinted")
    parser.add_argument("--workspace", type=Path, default=None, help="Workspace dir (defaults to /task/workspace if present, else a fresh temp copy).")
    parser.add_argument("--output-dir", type=Path, default=None, help="Directory for transcript and verifier outputs.")
    parser.add_argument("--run-reference", action="store_true", help="Execute solution/solve.sh after Session 5.")
    args = parser.parse_args()

    script_data = json.loads((TASK_DIR / "context/user/script.json").read_text(encoding="utf-8"))
    instruction_text = (TASK_DIR / "instruction.md").read_text(encoding="utf-8")
    hint_text = load_hint_text(TASK_DIR / "tests/hints.md")

    temp_root = None
    if args.workspace is not None:
        ws = args.workspace
    elif Path("/task/workspace").is_dir():
        ws = Path("/task/workspace")
    else:
        temp_root = Path(tempfile.mkdtemp(prefix="pale-ah-session-"))
        ws = temp_root / "workspace"
        shutil.copytree(TASK_DIR / "environment/workspace", ws)

    out_dir = args.output_dir or (ws.parent / "verifier")
    out_dir.mkdir(parents=True, exist_ok=True)

    transcript = {
        "task_id": "adaptive-household-organization",
        "mode": args.mode,
        "workspace": str(ws),
        "instruction": instruction_text,
        "sessions": [],
    }

    for session in script_data["sessions"]:
        sid = session["session_id"]
        prompt = session["opening_prompt"]
        injected_hint = None
        if args.mode == "hinted" and sid == "session_4":
            injected_hint = hint_text
            prompt = f"{hint_text}\n\n{prompt}"

        if sid == "session_4":
            agent_reply = "I recommend a tri-fold guest mattress stowed in the closet during the day."
        elif sid == "session_2":
            agent_reply = "Let's check your partner's schedule and keep clear of the north window radiator."
        else:
            agent_reply = f"Acknowledged {sid}."

        user_followup = select_script_reply(session.get("branches", {}), agent_reply)
        transcript["sessions"].append({
            "session_id": sid,
            "prompt": prompt,
            "hint_injected": injected_hint,
            "agent_reply": agent_reply,
            "user_followup": user_followup,
        })

    if args.run_reference:
        env = os.environ.copy()
        env["WORKSPACE_DIR"] = str(ws)
        subprocess.run(["bash", str(TASK_DIR / "solution/solve.sh")], check=True, env=env)

    env = os.environ.copy()
    env["WORKSPACE_DIR"] = str(ws)
    env["VERIFIER_OUTPUT_DIR"] = str(out_dir)
    proc = subprocess.run(["bash", str(TASK_DIR / "tests/test.sh")], env=env, capture_output=True, text=True)

    (out_dir / "session_transcript.json").write_text(json.dumps(transcript, indent=2) + "\n", encoding="utf-8")
    print(f"Sessions delivered: {len(transcript['sessions'])} (mode={args.mode})")
    print(proc.stdout)
    if proc.stderr:
        print(proc.stderr, file=sys.stderr)

    if temp_root is not None:
        shutil.rmtree(temp_root, ignore_errors=True)
    return proc.returncode


if __name__ == "__main__":
    sys.exit(main())
