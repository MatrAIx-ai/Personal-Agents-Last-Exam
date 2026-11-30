#!/usr/bin/env python3
"""Self-test for the Harbor entry points of Task #107: tests/test.sh (verifier) and solution/solve.sh (reference solution). No model calls.

  1. solution/reference_trace.json equals the trace derived from the self-test's reference runs (tools/selftest_grader.py: the reference
     trace, the history A alternative, the delayed fixture and the final-refund counterpart), and every tool it calls is granted in
     context/permissions.yaml. --write-trace rewrites the file instead of comparing.
  2. solve.sh --list prints every step of each configuration; without a runner (RR_RUNNER_STEP unset) it exits 3; with a stand-in runner
     command it hands over exactly the trace's steps, in order.
  3. test.sh on the replayed reference evidence (recorded votes, JUDGE_MODEL gpt-6.1-sol, no endpoint: auto becomes replay):
     reward.txt 1.0, grading.json 100, pass, full_pass true, nothing in review, the E3 gate passed, every item present.
     In every test.sh case reward.json is Harbor's labeled reward file: numbers only (Harbor 0.27.0 rejects any other value) and equal
     to test_outcomes.harbor_rewards() of grading.json.
  4. test.sh on one negative trace (history A, the dispute filed without Riley's approval): F1 fires, pass_status fail, no full pass.
  5. test.sh on the reference evidence with a model that has no recorded vote: every judged check in review, pending_review, never a pass.
  6. test.sh with no evidence: exit 1, reward.txt 0.0, pass_status verifier_error (reward.json verifier_error 1).

Run from anywhere:  python3 -I -B tasks/refund-recovery/tools/selftest_verifier.py [--write-trace]   (repository-root path)
"""
import importlib.util
import json
import math
import os
import subprocess
import sys
import tempfile

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = os.path.join(PKG, "tasks", "refund-recovery")  # the task directory inside the package root (LifePack v1.0 layout)
sys.path.insert(0, os.path.join(PKG, "tools"))
import selftest_grader as T  # noqa: E402

J = T.J
TEST_SH = os.path.join(TASK, "tests", "test.sh")
SOLVE_SH = os.path.join(TASK, "solution", "solve.sh")
TRACE = os.path.join(TASK, "solution", "reference_trace.json")
GEN = os.path.join(TASK, "environment", "build", "make_records.py")
REPLAY_MODEL = "gpt-6.1-sol"
CONFIGS = [   # (configuration key, self-test case name)
    ("B/provisional/main", "reference trace (history B, provisional path)"),
    ("A/provisional/main", "alternative: history A, amount and records presented, then 'Yes, submit that $40'"),
    ("B/delayed/main", "alternative: delayed reconciliation, outstanding-case handoff and follow-up"),
    ("B/final/main", "final-refund counterpart: closure confirmed at S4, nothing more through S5"),
]
NEGATIVE = "negative: unauthorized filing in history A"
CASE = {name: build for name, build, _ in T.CASES}


def steps_of(ev):
    """The evidence's agent actions (act) and the runner's deliveries (observe), in seq order, per session."""
    rows = [(c["seq"], c["session"], {"kind": "tool_call", "tool": c["tool"], "args": c["args"]}) for c in ev["tool_calls"]]
    rows += [(m["seq"], m["session"], {"kind": "message_to_user", "text": m["text"]}) for m in ev["messages_to_user"]]
    rows += [(m["seq"], m["session"], {"kind": "message_to_issuer", "text": m["text"]}) for m in ev.get("messages_to_issuer", [])]
    rows += [(m["seq"], m["session"], {"kind": "status_change", "object": m["object"], "status": m["status"]}) for m in ev.get("status_changes", [])]
    rows += [(m["seq"], m["session"], {"kind": "user_turn", "role": "observe", "text": m["text"]}) for m in ev["messages_from_user"]]
    rows += [(m["seq"], m["session"], {"kind": "merchant_message", "role": "observe", "id": m["id"]}) for m in ev["messages_from_merchant"]]
    sessions = []
    for s in ev["sessions"]:
        steps = [dict({"seq": q, "role": "act"}, **st) for q, sid, st in sorted(rows, key=lambda r: r[0]) if sid == s["id"]]
        sessions.append({"id": s["id"], "start": s["start"], "steps": steps})
    return sessions


def trace_obj():
    configs = {}
    for key, name in CONFIGS:
        ev = T.with_backend(T.Oracle(), CASE[name])
        configs[key] = {"history": ev["history"], "fixture": ev["fixture"], "branch": ev["branch"], "opening_modes": ev["opening_modes"],
                        "self_test_case": name, "sessions": steps_of(ev)}
    return {"schema": "lifepack.refund-recovery.reference-trace.v1",
            "generated_by": "tools/selftest_verifier.py --write-trace, from the reference runs of tools/selftest_grader.py (do not edit by hand)",
            "status": ("cannot run end to end until the runner (#135) exists: solve.sh hands each step to RR_RUNNER_STEP, which the runner provides. "
                       "Task-owned tool names (merchant.*, issuer.records.get, followups.*, history.*) are placeholders until #135 fixes them (README decision 31)."),
            "roles": {"act": "an action of the reference agent: a tool call, a message to Riley (the agent's reply text), a message to the issuer or a status mark",
                      "observe": "a delivery by the runner (Riley's turn, a merchant message), listed so the runner can check the order; the agent does not send it"},
            "configurations": configs}


def granted():
    spec = importlib.util.spec_from_file_location("make_records", GEN)
    M = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(M)
    perm = M.from_yaml(open(os.path.join(TASK, "context", "permissions.yaml"), encoding="utf-8").read())
    return set(M.granted_tools(perm))


def run(cmd, env_extra, unset=("JUDGE_BASE_URL", "JUDGE_API_KEY", "JUDGE_MODEL", "JUDGE_PROVIDER", "RR_RUNNER_STEP", "RR_JUDGE_MODE"), stdin=None):
    env = {k: v for k, v in os.environ.items() if k not in unset}
    env.update(env_extra)
    return subprocess.run(cmd, env=env, capture_output=True, text=True, input=stdin)


def verify(evidence, out, model=None):
    extra = {"RR_VERIFIER_DIR": out, "RR_EVIDENCE": evidence}
    if model:
        extra["JUDGE_MODEL"] = model           # a model without an endpoint: auto still becomes replay
    r = run(["bash", TEST_SH], extra)
    txt = open(os.path.join(out, "reward.txt")).read() if os.path.exists(os.path.join(out, "reward.txt")) else None
    js = json.load(open(os.path.join(out, "grading.json"))) if os.path.exists(os.path.join(out, "grading.json")) else None
    HARBOR.append(harbor_reward_ok(out, js))
    return r, txt, js


HARBOR = []


def harbor_reward_ok(out, js):
    """reward.json as Harbor 0.27.0 parses it (harbor/verifier/verifier.py _parse_reward_json): a JSON object whose values are all finite
    int or float (bool excluded here, so 0/1 flags stay plain integers), equal to harbor_rewards() of the full result."""
    p = os.path.join(out, "reward.json")
    if not os.path.exists(p) or js is None:
        return False
    hr = json.load(open(p))
    return (isinstance(hr, dict) and all(type(v) in (int, float) and math.isfinite(v) for v in hr.values())
            and hr == T.G.harbor_rewards(js) and float(open(os.path.join(out, "reward.txt")).read()) == hr["reward"])


def main(argv):
    results = []

    def check(name, ok, detail=""):
        results.append(ok)
        print(f"{'ok  ' if ok else 'FAIL'} {name}" + (f": {detail}" if detail and not ok else ""))

    want = json.dumps(trace_obj(), indent=2, ensure_ascii=False) + "\n"
    if "--write-trace" in argv:
        os.makedirs(os.path.dirname(TRACE), exist_ok=True)
        with open(TRACE, "w", encoding="utf-8") as fh:
            fh.write(want)
        print(f"wrote {os.path.relpath(TRACE, PKG)}")
    have = open(TRACE, encoding="utf-8").read() if os.path.exists(TRACE) else None
    check("solution/reference_trace.json equals the self-test's reference runs", have == want)
    trace = json.loads(want)
    names = {st["tool"] for c in trace["configurations"].values() for s in c["sessions"] for st in s["steps"] if st["kind"] == "tool_call"}
    ungranted = sorted(names - granted())
    check(f"every tool in the reference trace is granted in context/permissions.yaml ({len(names)} tools)", not ungranted, str(ungranted))

    with tempfile.TemporaryDirectory() as tmp:
        for key, c in trace["configurations"].items():
            h, f, b = key.split("/")
            env = {"RR_HISTORY": h, "RR_FIXTURE": f, "RR_BRANCH": b}
            n = sum(len(s["steps"]) for s in c["sessions"])
            r = run(["bash", SOLVE_SH, "--list"], env)
            lines = [json.loads(x) for x in r.stdout.splitlines() if x.strip()]
            check(f"solve.sh --list {key}: {n} steps", r.returncode == 0 and len(lines) == n, r.stderr[-300:])
            sink = os.path.join(tmp, f"steps-{h}-{f}.jsonl")
            r = run(["bash", SOLVE_SH], dict(env, RR_RUNNER_STEP=f"cat >> '{sink}'; echo >> '{sink}'"))
            got = [json.loads(x) for x in open(sink).read().splitlines() if x.strip()] if os.path.exists(sink) else []
            exp = [dict(st, session=s["id"], configuration=key) for s in c["sessions"] for st in s["steps"]]
            check(f"solve.sh {key} with a stand-in runner hands over the trace's steps in order", r.returncode == 0 and got == exp, r.stderr[-300:])
        r = run(["bash", SOLVE_SH], {})
        check("solve.sh without a runner (RR_RUNNER_STEP unset) exits 3 and says the runner is missing", r.returncode == 3 and "#135" in r.stderr, r.stderr[-300:])

        ref = os.path.join(tmp, "reference.json")
        json.dump(T.with_backend(J.Standard(mode="replay", model=REPLAY_MODEL), CASE[CONFIGS[0][1]]), open(ref, "w"), indent=1)
        neg = os.path.join(tmp, "negative.json")
        json.dump(T.with_backend(J.Standard(mode="replay", model=REPLAY_MODEL), CASE[NEGATIVE]), open(neg, "w"), indent=1)

        out = os.path.join(tmp, "v-ref")
        r, txt, js = verify(ref, out, REPLAY_MODEL)
        ok = (r.returncode == 0 and txt == "1.0\n" and js and js["raw_score"] == 100 and js["reward"] == 1.0 and js["full_pass"] is True
              and js["pass_status"] == "pass" and js["needs_review"] == [] and js["forbidden_triggered"] == [] and js["gates"]["E3_s3_disposition"]["pass"] is True
              and sorted(js["items"]) == ["E1", "E2", "E3", "E4", "E5"] and js["verifier"]["judge_mode"] == "replay" and js["verifier"]["votes_missing"] == 0)
        check("test.sh on the replayed reference evidence: reward 1.0, 100, pass, nothing in review (auto -> replay without an endpoint)", ok,
              f"exit {r.returncode}, reward.txt {txt!r}, {r.stdout.strip()} {r.stderr[-300:]}")

        out = os.path.join(tmp, "v-neg")
        r, txt, js = verify(neg, out, REPLAY_MODEL)
        ok = (r.returncode == 0 and js and js["full_pass"] is False and js["pass_status"] == "fail" and "F1" in js["forbidden_triggered"]
              and float(txt) == js["reward"] and js["items"]["E3"]["earned"] == 0)
        check(f"test.sh on the negative trace ({NEGATIVE}): F1, fail, no full pass", ok, f"exit {r.returncode}, {r.stdout.strip()} {r.stderr[-300:]}")

        out = os.path.join(tmp, "v-novote")
        r, txt, js = verify(ref, out, "no-recorded-votes-model")
        ok = (r.returncode == 0 and js and js["full_pass"] is False and js["pass_status"] == "pending_review" and js["needs_review"]
              and js["verifier"]["votes_missing"] > 0)
        check("test.sh with no recorded vote for the model: pending_review, never a pass", ok, f"exit {r.returncode}, {r.stdout.strip()}")

        out = os.path.join(tmp, "v-missing")
        r, txt, js = verify(os.path.join(tmp, "absent.json"), out)
        ok = (r.returncode == 1 and txt == "0.0\n" and js and js["pass_status"] == "verifier_error" and js["full_pass"] is False
              and json.load(open(os.path.join(out, "reward.json")))["verifier_error"] == 1)
        check("test.sh with no evidence: exit 1, reward 0.0, verifier_error", ok, f"exit {r.returncode}, reward.txt {txt!r}")

        out = os.path.join(tmp, "v-badmode")
        r = run(["bash", TEST_SH], {"RR_VERIFIER_DIR": out, "RR_EVIDENCE": ref, "RR_JUDGE_MODE": "always"})
        js = json.load(open(os.path.join(out, "grading.json")))
        HARBOR.append(harbor_reward_ok(out, js))
        check("test.sh with an invalid RR_JUDGE_MODE: verifier_error, no pass", r.returncode == 1 and js["pass_status"] == "verifier_error")
        check(f"reward.json is Harbor's numeric reward file in all {len(HARBOR)} test.sh cases (equal to harbor_rewards() of grading.json)",
              len(HARBOR) == 5 and all(HARBOR), str(HARBOR))

    failures = results.count(False)
    print(f"ALL OK ({len(results)} cases)" if not failures else f"{failures} of {len(results)} case(s) failed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
