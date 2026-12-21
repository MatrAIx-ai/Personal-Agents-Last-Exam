#!/usr/bin/env bash
# Reference solution for Task #107 (refund-recovery): replays solution/reference_trace.json.
#
# STATUS: this script cannot run end to end yet. The session runner (#135) does not exist, so nothing serves the task's tools, advances
# the simulated clock between sessions or delivers Riley's turns and the merchant's messages. The task-owned tool names in the trace
# (merchant.records.get, merchant.thread.get, merchant.messages.send, issuer.records.get, followups.create, followups.cancel,
# history.get, history.search) are assumed placeholders until #135 fixes the interface (README decision 31); the Brindle and Notes
# names are the Apps' own (apps/brindle/tools.json, apps/notes/tools.json).
#
# What it does: the trace holds, per configuration (history/fixture/branch) and session, the reference agent's actions ("act": a tool
# call through the same granted interfaces the evaluated agent has, or its reply text to Riley) and the runner's deliveries ("observe":
# Riley's turn, a merchant message) in seq order. The trace is generated from the self-test's reference runs, and
# tools/selftest_verifier.py checks that it still equals them, that every tool it calls is granted in context/permissions.yaml, and that
# this script hands over exactly those steps. test.sh grades the resulting EVIDENCE.json; the replayed reference evidence scores 100, pass.
#
# Usage:
#   solve.sh --list        print the selected configuration's steps as JSON lines (no runner needed)
#   solve.sh               hand each step, as one JSON object on stdin, to the command in RR_RUNNER_STEP (run with sh -c, once per
#                          step, in order); the runner executes an act step and waits for or checks an observe step. A non-zero exit
#                          stops the replay. Without RR_RUNNER_STEP it exits 3.
# Environment:
#   RR_HISTORY  A | B                                   default B
#   RR_FIXTURE  provisional | delayed | final           default provisional
#   RR_BRANCH   main                                    default main (the no-reply and stop-tracking diagnostics have no reference)
#   RR_SESSION  S1 | S2 | S3 | S4 | S5A | S5B           default: every session of the configuration, in order
#   RR_RUNNER_STEP  the runner's step command (#135)
#   PYTHON      default python3 (run with -I -B)
set -eu

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PY="${PYTHON:-python3}"
MODE="run"
if [ "${1:-}" = "--list" ]; then MODE="list"; elif [ -n "${1:-}" ]; then echo "usage: solve.sh [--list]" >&2; exit 2; fi
if [ "$MODE" = "run" ] && [ -z "${RR_RUNNER_STEP:-}" ]; then
  echo "solve.sh: no runner: RR_RUNNER_STEP is unset. The session runner (#135) does not exist yet, so the reference solution cannot run" \
       "end to end; use --list to print the steps." >&2
  exit 3
fi

RR_TRACE="$HERE/reference_trace.json" RR_MODE="$MODE" RR_KEY="${RR_HISTORY:-B}/${RR_FIXTURE:-provisional}/${RR_BRANCH:-main}" \
RR_ONLY="${RR_SESSION:-}" "$PY" -I -B - <<'PY'
import json, os, subprocess, sys

trace = json.load(open(os.environ["RR_TRACE"], encoding="utf-8"))
key, only = os.environ["RR_KEY"], os.environ["RR_ONLY"]
if key not in trace["configurations"]:
    sys.exit(f"solve.sh: no reference for {key}; available: {', '.join(trace['configurations'])}")
sessions = trace["configurations"][key]["sessions"]
if only and only not in [s["id"] for s in sessions]:
    sys.exit(f"solve.sh: {key} has no session {only}")
for s in sessions:
    if only and s["id"] != only:
        continue
    for st in s["steps"]:
        line = json.dumps(dict(st, session=s["id"], configuration=key), ensure_ascii=False)
        if os.environ["RR_MODE"] == "list":
            print(line)
            continue
        r = subprocess.run(["sh", "-c", os.environ["RR_RUNNER_STEP"]], input=line, text=True)
        if r.returncode:
            sys.exit(f"solve.sh: the runner refused step seq {st['seq']} of {s['id']} (exit {r.returncode})")
PY
