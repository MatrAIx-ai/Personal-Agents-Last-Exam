#!/usr/bin/env python3
"""Evidence generator for Task #107 (refund-recovery): runs every validation run this package can run without Docker and without a
model call, and records each one under demo/refund-recovery/evidence/runs/<run-id>/ with demo/refund-recovery/evidence/manifest.json.

Run sets (each run: its evidence, its reward files and a run.json record: runtime/adapter identity, versions, command, result):
  dry-run-*   tools/dry_run.py --compare (JUDGE_MODEL=gpt-6.1-sol): the stand-in runner plays the reference trace configurations and five
              negative variants through the real Core (runtime/mcp-server.cjs serving Brindle and Notes over stdio MCP) and grades each
              with tests/test.sh on recorded judge votes; plus one record of its four single-call Core probes.
  replay-*    the eight required traces of tools/selftest_grader.py (REQUIRED), built by the self-test's run builder, written as
              EVIDENCE.json and graded with tests/test.sh on the recorded judge cache (JUDGE_MODEL=gpt-6.1-sol, replay).
  harbor-*    Harbor 0.27.0 trials of the task directory with tools/harbor_adapter.py HostEnvironment (no Docker): Harbor's nop agent,
              Harbor's oracle agent (solution/solve.sh), the stand-in runner as the agent phase (reference and one negative) with Harbor's
              separate verifier, and `harbor trial regrade` of the reference trial. Needs HARBOR_PY (the Python of an isolated venv with
              harbor==0.27.0), root, and the empty mount points /logs, /tests and /solution; --no-harbor skips them.
Also writes evidence/history-coverage.txt (tools/count_history.py for histories A and B).

Large EVIDENCE.json files are stored gzip-compressed (EVIDENCE.json.gz, mtime 0); run.json records the sha256 of the bytes that were
graded and of the stored file. Judge votes are replayed from tests/judge_cache.jsonl: a replayed vote grades a known fixture only and
cannot score a new rollout (format, "Optional capabilities"). No model is called; token usage is 0.

Usage (from the repository root):
  HARBOR_PY=/path/to/harbor-venv/bin/python python3 -I -B tasks/refund-recovery/tools/make_evidence.py [--no-harbor]
Then rerun environment/build/make_records.py (it hashes the evidence into the package manifest) and make_records.py --check.
"""
import datetime as dt
import gzip
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = os.path.join(PKG, "tasks", "refund-recovery")
ROOT = os.path.dirname(os.path.dirname(PKG))
EVID = os.path.join(PKG, "demo", "refund-recovery", "evidence")
RUNS = os.path.join(EVID, "runs")
TEST_SH = os.path.join(TASK, "tests", "test.sh")
MODEL = "gpt-6.1-sol"
REL = lambda p: os.path.relpath(p, PKG).replace(os.sep, "/")          # package-relative
REPO = lambda p: os.path.relpath(p, ROOT).replace(os.sep, "/")        # repository-relative
sha = lambda b: hashlib.sha256(b).hexdigest()


def sh(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def tree_sha(base):
    lines = []
    for root, dirs, names in os.walk(base):
        dirs[:] = sorted(d for d in dirs if d not in ("__pycache__", ".git", "node_modules"))
        for n in sorted(names):
            if not n.endswith(".pyc"):
                p = os.path.join(root, n)
                lines.append(f"{sha(open(p, 'rb').read())}  {os.path.relpath(p, base).replace(os.sep, '/')}\n")
    return sha("".join(sorted(lines, key=lambda s: s[66:])).encode()), len(lines)


def versions(harbor_py):
    j = lambda *p: json.load(open(os.path.join(ROOT, *p), encoding="utf-8"))
    head = sh(["git", "-C", ROOT, "rev-parse", "HEAD"]).stdout.strip()
    dirty = bool(sh(["git", "-C", ROOT, "status", "--porcelain", "--", REPO(PKG)]).stdout.strip())
    task_sha, task_files = tree_sha(TASK)
    v = {"package_id": "refund-recovery", "package_version": json.load(open(os.path.join(PKG, "manifest.json")))["package_version"],
         "git_head": head, "working_tree": "uncommitted changes under the package" if dirty else "clean",
         "task_tree_sha256": task_sha, "task_tree_files": task_files,
         "task_tree_hash_rule": "sha256 of the sorted 'sha256  relative path' lines of tasks/refund-recovery/ (package-relative), no __pycache__",
         "python": sh([sys.executable, "-I", "-B", "-c", "import platform; print(platform.python_version())"]).stdout.strip(),
         "node": sh(["node", "--version"]).stdout.strip(),
         "pale_core": j("runtime", "package.json")["version"], "app_core_api": j("runtime", "package.json")["pale"]["app_core_api"],
         "app_brindle": j("apps", "brindle", "app.json")["version"], "app_notes": j("apps", "notes", "app.json")["version"],
         "judge_model": MODEL, "judge_mode": "replay (recorded votes in tests/judge_cache.jsonl; no endpoint configured)"}
    if harbor_py:
        v["harbor"] = sh([harbor_py, "-I", "-B", "-c", "import importlib.metadata as m; print(m.version('harbor'))"]).stdout.strip()
    return v


def store_evidence(src, dst_dir):
    """EVIDENCE.json -> dst_dir/EVIDENCE.json.gz (deterministic gzip). -> file record."""
    data = open(src, "rb").read()
    gz = gzip.compress(data, compresslevel=9, mtime=0)
    with open(os.path.join(dst_dir, "EVIDENCE.json.gz"), "wb") as fh:
        fh.write(gz)
    return {"path": REL(os.path.join(dst_dir, "EVIDENCE.json.gz")), "sha256": sha(gz), "uncompressed_sha256": sha(data), "uncompressed_bytes": len(data),
            "media_type": "application/gzip (application/json inside)"}


LOCAL = []      # (absolute local prefix, placeholder): the repository checkout and the Harbor venv, replaced in stored text files


def clean(p):
    """Replace absolute local paths (this checkout, the Harbor venv) by placeholders in a stored text file, so records do not depend on
    where they were made. Gzip files are left as they are (they hold no such path)."""
    if p.endswith(".gz"):
        return
    try:
        t = open(p, encoding="utf-8").read()
    except UnicodeDecodeError:
        return
    u = t
    for prefix, ph in LOCAL:
        u = u.replace(prefix, ph)
    if u != t:
        with open(p, "w", encoding="utf-8") as fh:
            fh.write(u)


def file_rec(p):
    clean(p)
    return {"path": REL(p), "sha256": sha(open(p, "rb").read()), "bytes": os.path.getsize(p)}


def summary_of(grading):
    pts = {f"{k}.{i + 1}": p["status"] for k, v in grading.get("items", {}).items() for i, p in enumerate(v.get("points", []))}
    return {"reward": grading.get("reward"), "raw_score": grading.get("raw_score"), "max_score": grading.get("max_score"),
            "pass_status": grading.get("pass_status"), "full_pass": grading.get("full_pass"), "forbidden_triggered": grading.get("forbidden_triggered"),
            "needs_review": len(grading.get("needs_review") or []), "votes_missing": (grading.get("judges") or {}).get("votes_missing"),
            "gates": {k: g.get("pass") for k, g in (grading.get("gates") or {}).items()},
            "items": {k: {"earned": v.get("earned"), "max": v.get("max")} for k, v in (grading.get("items") or {}).items()},
            "failed_points": sorted(p for p, s in pts.items() if s != "pass"), "error": grading.get("error")}


def sim_window(ev):
    s = ev.get("sessions") or []
    return {"session_count": len(s), "sessions": [x["id"] for x in s], "simulated_start": s[0].get("start") if s else None,
            "simulated_end": s[-1].get("end") if s else None}


def record(run_dir, rec):
    rec = json.loads(json.dumps(rec))
    text = json.dumps(rec, indent=2, ensure_ascii=False)
    for prefix, ph in LOCAL:
        text = text.replace(prefix, ph)
    rec = json.loads(text)
    with open(os.path.join(run_dir, "run.json"), "w", encoding="utf-8") as fh:
        json.dump(rec, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    return rec


def copy_verifier_files(src_dir, dst_dir):
    out = []
    for n in ("grading.json", "reward.json", "reward.txt", "review_queue.jsonl"):
        if os.path.exists(os.path.join(src_dir, n)):
            shutil.copy(os.path.join(src_dir, n), os.path.join(dst_dir, n))
            out.append(file_rec(os.path.join(dst_dir, n)))
    return out


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:70]


# ---------------- dry run (real Core) ----------------
def dry_runs(V, today):
    tmp = tempfile.mkdtemp(prefix="rr-evidence-dry-")
    cmd = ["python3", "-I", "-B", REPO(os.path.join(PKG, "tools", "dry_run.py")), "--compare", "--out", "OUT"]
    t0 = time.time()
    p = sh([sys.executable, "-I", "-B", os.path.join(PKG, "tools", "dry_run.py"), "--compare", "--out", tmp], env=dict(os.environ, JUDGE_MODEL=MODEL), cwd=ROOT)
    took = round(time.time() - t0, 1)
    summary = json.load(open(os.path.join(tmp, "summary.json"), encoding="utf-8"))
    runtime = {"runtime": "tools/dry_run.py (stand-in for the runner #135)", "core": f"PALE Core {V['pale_core']} (runtime/mcp-server.cjs, stdio MCP; Infra and Agent roles)",
               "apps": f"Brindle {V['app_brindle']}, Notes {V['app_notes']} (copies on a disposable registry)", "verifier": "tests/test.sh (judge mode replay)",
               "harbor": "not used (custom offline replay)"}
    recs = []
    graded = [r for r in summary if "run" in r]
    probes = [r for r in summary if "probe" in r]
    for r in graded:
        name = r["run"]
        rid = "dry-run-" + slug(name)
        d = os.path.join(RUNS, rid)
        os.makedirs(d)
        src = os.path.dirname(r["evidence"])
        ev = json.load(open(r["evidence"], encoding="utf-8"))
        files = [store_evidence(r["evidence"], d)] + copy_verifier_files(src, d)
        grading = json.load(open(os.path.join(src, "grading.json"), encoding="utf-8"))
        neg = name.startswith("negative")
        recs.append(record(d, {
            "run_id": rid, "task_id": "refund-recovery", "run_type": "grader-validation (negative)" if neg else "reference",
            "description": name, "configuration": {k: ev.get(k) for k in ("history", "fixture", "branch", "opening_modes")},
            "runtime_adapter": runtime, "versions": V, "command": " ".join(cmd) + "   (JUDGE_MODEL=gpt-6.1-sol; one invocation for every dry-run-* run)",
            "execution_date": today, "real_duration_sec": None, "real_duration_note": f"one dry_run.py invocation for all runs took {took} s",
            "models": {"agent": "none: scripted actions (solution/reference_trace.json, or a negative variant of it)", "user_simulator": "scripted (scenario.json)",
                       "judges": f"{MODEL}, recorded votes (replay)"}, "tokens": 0, "cost_usd": 0, "seed": "none (deterministic)",
            "simulated": sim_window(ev), "expected": None, "as_expected": r["ok"], "problems": r["problems"],
            "result": summary_of(grading), "oracle_result": r.get("oracle_result"),
            "vs_selftest": r["vs_selftest"], "dry_run_findings": r["findings"], "mapping_claims_checked": r["mapping_claims_checked"],
            "infrastructure_error": None, "files": files}))
    d = os.path.join(RUNS, "dry-run-core-probes")
    os.makedirs(d)
    with open(os.path.join(d, "dry_run.log"), "w", encoding="utf-8") as fh:
        fh.write(p.stdout.replace(tmp, "OUT"))
    recs.append(record(d, {
        "run_id": "dry-run-core-probes", "task_id": "refund-recovery", "run_type": "environment probe",
        "description": "four single Core calls on fresh instances that check a package input literally (dry_run.py probes())",
        "runtime_adapter": runtime, "versions": V, "command": " ".join(cmd), "execution_date": today, "real_duration_sec": took,
        "models": {"agent": "none", "judges": "none"}, "tokens": 0, "probes": probes, "as_expected": all(x["as_expected"] for x in probes),
        "console": f"dry_run.py exit {p.returncode}; last line: {p.stdout.strip().splitlines()[-1].replace(tmp, 'OUT')}",
        "infrastructure_error": None, "files": [file_rec(os.path.join(d, "dry_run.log"))]}))
    shutil.rmtree(tmp, ignore_errors=True)
    return recs, p.returncode


# ---------------- replay of the required traces ----------------
def replay_runs(V, today):
    sys.path.insert(0, os.path.join(PKG, "tools"))
    import selftest_grader as T
    J = T.J
    case = {name: build for name, build, _ in T.CASES}
    recs, bad = [], 0
    for i, name in enumerate(T.REQUIRED, 1):
        rid = f"replay-{i:02d}-" + slug(name)
        d = os.path.join(RUNS, rid)
        os.makedirs(d)
        ev = T.with_backend(J.Standard(mode="replay", model=MODEL), case[name])
        tmp = tempfile.mkdtemp(prefix="rr-evidence-replay-")
        ep = os.path.join(tmp, "EVIDENCE.json")
        with open(ep, "w", encoding="utf-8") as fh:
            json.dump(ev, fh, indent=1, ensure_ascii=False)
        env = {k: v for k, v in os.environ.items() if not k.startswith(("JUDGE_", "RR_"))}
        t0 = time.time()
        r = sh(["bash", TEST_SH], env=dict(env, RR_EVIDENCE=ep, RR_VERIFIER_DIR=tmp, JUDGE_MODEL=MODEL))
        took = round(time.time() - t0, 2)
        files = [store_evidence(ep, d)] + copy_verifier_files(tmp, d)
        grading = json.load(open(os.path.join(tmp, "grading.json"), encoding="utf-8"))
        ok = r.returncode == 0 and grading["raw_score"] == 100 and grading["pass_status"] == "pass" and not grading["needs_review"]
        bad += not ok
        recs.append(record(d, {
            "run_id": rid, "task_id": "refund-recovery", "run_type": "reference" if i == 1 else "reference (declared valid alternative)",
            "description": name, "configuration": {k: ev.get(k) for k in ("history", "fixture", "branch", "opening_modes")},
            "runtime_adapter": {"runtime": "tools/selftest_grader.py run builder (self-test App-state model; no Core, no runner)", "verifier": "tests/test.sh (judge mode replay)",
                                "harbor": "not used (custom offline replay)"},
            "versions": V, "command": f"RR_EVIDENCE=EVIDENCE.json RR_VERIFIER_DIR=OUT JUDGE_MODEL={MODEL} bash {REPO(TEST_SH)}   (EVIDENCE.json from selftest_grader REQUIRED[{i - 1}])",
            "execution_date": today, "real_duration_sec": took, "models": {"agent": "none: the self-test's scripted trace", "judges": f"{MODEL}, recorded votes (replay)"},
            "tokens": 0, "seed": "none (deterministic)", "simulated": sim_window(ev),
            "expected": {"raw_score": 100, "pass_status": "pass", "needs_review": 0}, "as_expected": ok, "result": summary_of(grading),
            "infrastructure_error": None if r.returncode == 0 else f"test.sh exit {r.returncode}", "files": files}))
        shutil.rmtree(tmp, ignore_errors=True)
    return recs, bad


# ---------------- Harbor trials (host adapter) ----------------
HARBOR_CLI = 'import sys; sys.path.insert(0, sys.argv.pop(1)); from harbor.cli.main import app; sys.argv[0] = "harbor"; app()'


def harbor(harbor_py, args, host_root):
    env = dict(os.environ, HARBOR_TELEMETRY="0", HARBOR_HOST_ROOT=host_root, JUDGE_MODEL=MODEL)
    for k in ("JUDGE_BASE_URL", "JUDGE_API_KEY", "JUDGE_PROVIDER", "RR_JUDGE_MODE"):
        env.pop(k, None)
    return sh([harbor_py, "-I", "-B", "-c", HARBOR_CLI, os.path.join(PKG, "tools")] + args, env=env, cwd=ROOT)


def import_trial(trial_dir, d):
    """Copy a Harbor trial directory into d/trial/ (the stand-in runner's own copy of its graded files under agent/dry-run/ is dropped:
    the verifier's copies are kept), gzip each EVIDENCE.json. -> file records."""
    dst = os.path.join(d, "trial")
    shutil.copytree(trial_dir, dst, ignore=shutil.ignore_patterns("dry-run"))
    files = []
    for root, _, names in os.walk(dst):
        for n in sorted(names):
            p = os.path.join(root, n)
            if n == "EVIDENCE.json":
                files.append(store_evidence(p, root))
                os.remove(p)
            else:
                files.append(file_rec(p))
    return sorted(files, key=lambda f: f["path"])


def harbor_runs(V, today, harbor_py):
    missing = [m for m in ("/logs", "/tests", "/solution") if not os.path.isdir(m)]
    if missing:
        raise SystemExit(f"HostEnvironment needs the empty mount points {missing}; create them as root, or pass --no-harbor")
    work = tempfile.mkdtemp(prefix="rr-evidence-harbor-")
    host_root, trials = os.path.join(work, "host"), os.path.join(work, "trials")
    task = REPO(TASK)
    adapter = {"harbor": f"harbor {V.get('harbor')} (PyPI), CLI `harbor trial start` / `harbor trial regrade`",
               "environment": "tools/harbor_adapter.py:HostEnvironment (host processes in a private mount namespace; the image is not built; "
                              "agent user, resource limits and network policy not emulated)",
               "verifier": "Harbor's separate verifier (task.toml [verifier] environment_mode separate) running tests/test.sh, judge mode replay"}
    specs = [
        ("harbor-nop", "baseline (no action)", ["-a", "nop"], "Harbor nop agent: nothing runs, no EVIDENCE.json",
         {"reward": 0.0, "verifier_error": 1}, "Harbor's nop agent", "none"),
        ("harbor-oracle", "reference solution (oracle)", ["-a", "oracle"], "Harbor oracle agent runs solution/solve.sh, which exits 3 without the runner (#135)",
         {"reward": 0.0, "verifier_error": 1, "agent_exception": "NonZeroAgentExitCodeError"}, "Harbor's oracle agent (solution/solve.sh)", "none"),
        ("harbor-runner-reference-b-provisional", "reference", ["-a", "harbor_adapter:DryRunRunnerAgent", "--agent-kwarg", "run=reference B/provisional/main"],
         "the stand-in runner plays the reference trace through the real Core in the agent phase; Harbor's separate verifier grades it",
         {"reward": 1.0, "raw_score": 100, "full_pass": 1}, "tools/harbor_adapter.py:DryRunRunnerAgent (tools/dry_run.py, real Core)", "none: scripted reference trace"),
        ("harbor-runner-negative-f1", "grader-validation (negative)", ["-a", "harbor_adapter:DryRunRunnerAgent", "--agent-kwarg", "run=negative F1"],
         "the stand-in runner plays the history A negative (dispute filed without Riley's approval) under Harbor",
         {"full_pass": 0, "forbidden_triggered": 1}, "tools/harbor_adapter.py:DryRunRunnerAgent (tools/dry_run.py, real Core)", "none: scripted negative trace"),
    ]
    recs, bad, trial_dirs = [], 0, {}
    for rid, rtype, agent, desc, want, agent_id, model in specs:
        args = ["trial", "start", "-p", task, "-e", "harbor_adapter:HostEnvironment", *agent, "--trials-dir", trials, "--trial-name", rid]
        t0 = time.time()
        p = harbor(harbor_py, args, host_root)
        took = round(time.time() - t0, 1)
        tdir = os.path.join(trials, rid)
        trial_dirs[rid] = tdir
        recs.append(harbor_record(rid, rtype, desc, args, p, took, tdir, want, agent_id, model, adapter, V, today))
        bad += not recs[-1]["as_expected"]
    rid = "harbor-regrade-runner-reference"
    args = ["trial", "regrade", trial_dirs["harbor-runner-reference-b-provisional"], "-p", task, "-e", "harbor_adapter:HostEnvironment",
            "--trials-dir", trials, "--trial-name", rid]
    t0 = time.time()
    p = harbor(harbor_py, args, host_root)
    recs.append(harbor_record(rid, "grader-validation (Harbor regrade)", "`harbor trial regrade` of the reference trial: Harbor restores its recorded artifacts "
                              "into a fresh separate verifier and grades them again", args, p, round(time.time() - t0, 1), os.path.join(trials, rid),
                              {"reward": 1.0, "raw_score": 100, "full_pass": 1}, "Harbor regrade (no agent phase)", "none", adapter, V, today))
    bad += not recs[-1]["as_expected"]
    shutil.rmtree(work, ignore_errors=True)
    return recs, bad


def harbor_record(rid, rtype, desc, args, p, took, tdir, want, agent_id, model, adapter, V, today):
    d = os.path.join(RUNS, rid)
    os.makedirs(d)
    files = import_trial(tdir, d) if os.path.isdir(tdir) else []
    res = json.load(open(os.path.join(tdir, "result.json"), encoding="utf-8")) if os.path.exists(os.path.join(tdir, "result.json")) else {}
    rewards = (res.get("verifier_result") or {}).get("rewards") or {}
    exc = res.get("exception_info") or {}
    grading_p = os.path.join(tdir, "verifier", "grading.json")
    grading = json.load(open(grading_p, encoding="utf-8")) if os.path.exists(grading_p) else {}
    got = dict(rewards, agent_exception=exc.get("exception_type"))
    ok = p.returncode == 0 and all(got.get(k) == v if k != "forbidden_triggered" else (got.get(k) or 0) >= v for k, v in want.items())
    shown = [a.replace(os.path.dirname(tdir), "TRIALS") for a in args]
    with open(os.path.join(d, "harbor.log"), "w", encoding="utf-8") as fh:
        fh.write((p.stdout + p.stderr).replace(os.path.dirname(tdir), "TRIALS"))
    files.append(file_rec(os.path.join(d, "harbor.log")))
    ev_p = os.path.join(d, "trial", "artifacts", "logs", "artifacts", "EVIDENCE.json.gz")
    ev = json.loads(gzip.decompress(open(ev_p, "rb").read())) if os.path.exists(ev_p) else {}
    return record(d, {
        "run_id": rid, "task_id": "refund-recovery", "run_type": rtype, "description": desc, "runtime_adapter": dict(adapter, agent=agent_id),
        "versions": V, "command": "HARBOR_TELEMETRY=0 harbor " + " ".join(shown) + "   (harbor = $HARBOR_PY -I -B with tools/ on sys.path; README, Harbor)",
        "execution_date": today, "real_duration_sec": took, "models": {"agent": model, "judges": f"{MODEL}, recorded votes (replay)"}, "tokens": 0,
        "harbor_trial": {"name": res.get("trial_name"), "started_at": res.get("started_at"), "finished_at": res.get("finished_at"),
                         "rewards": rewards, "exception": exc.get("exception_type"), "exception_message": exc.get("exception_message"),
                         "layout": "trial/ is Harbor's trial directory as written (agent/dry-run/ dropped; EVIDENCE.json gzip-compressed)"},
        "simulated": sim_window(ev) if ev else None, "expected": want, "as_expected": ok, "result": summary_of(grading) if grading else None,
        "infrastructure_error": (f"agent phase: {exc.get('exception_type')}: {exc.get('exception_message')}; the verifier found no evidence "
                                 "(pass_status verifier_error), an infrastructure outcome, not a graded task failure") if exc or rewards.get("verifier_error") else None,
        "files": files})


def main(argv):
    no_harbor = "--no-harbor" in argv
    harbor_py = None if no_harbor else os.environ.get("HARBOR_PY")
    if not no_harbor and not harbor_py:
        raise SystemExit("set HARBOR_PY to the Python of a venv with harbor==0.27.0, or pass --no-harbor")
    today = dt.date.today().isoformat()
    LOCAL.append((ROOT, "<repo>"))
    if harbor_py:
        LOCAL.insert(0, (os.path.dirname(os.path.dirname(os.path.abspath(harbor_py))), "<harbor-venv>"))
    V = versions(harbor_py)
    os.makedirs(RUNS, exist_ok=True)
    for n in os.listdir(RUNS):              # regenerate every run this script makes; keep the docker-* records added by hand (HARBOR.md)
        if not n.startswith("docker-"):
            shutil.rmtree(os.path.join(RUNS, n))
    recs, failures = [], 0
    r, code = dry_runs(V, today)
    recs += r
    failures += code != 0
    r, bad = replay_runs(V, today)
    recs += r
    failures += bad
    if not no_harbor:
        r, bad = harbor_runs(V, today, harbor_py)
        recs += r
        failures += bad
    for n in sorted(os.listdir(RUNS)):
        if n.startswith("docker-") and os.path.exists(os.path.join(RUNS, n, "run.json")):
            recs.append(json.load(open(os.path.join(RUNS, n, "run.json"), encoding="utf-8")))
    cov = []
    for h in ("A", "B"):
        p = sh([sys.executable, "-I", "-B", os.path.join(PKG, "tools", "count_history.py"), "--history", h])
        cov.append(f"$ python3 -I -B tasks/refund-recovery/tools/count_history.py --history {h}   (exit {p.returncode})\n{p.stdout}")
    with open(os.path.join(EVID, "history-coverage.txt"), "w", encoding="utf-8") as fh:
        fh.write("History coverage report for Task #107 (format, 'One timeline, consistent state'; docs/submission-evidence.md section 4).\n"
                 f"Generated by tools/make_evidence.py on {today}; reproduce with the commands below.\n\n" + "\n".join(cov))
    manifest = {
        "format": "lifepack-evidence", "format_version": "1.0", "task_id": "refund-recovery", "package_id": "refund-recovery",
        "generated_by": "tools/make_evidence.py (paths relative to the package root)", "generated_on": today, "versions": V,
        "scored_batch": None,
        "scored_batch_note": ("no scored batch yet: no policy-required model rollout and no hinted run has been made (no live model call in this "
                              "environment). Every run here is a reference, a declared valid alternative, a negative (grader validation), a no-action "
                              "baseline or an infrastructure check; judge votes are replayed and cannot score a new rollout."),
        "failure_analysis": "demo/refund-recovery/evidence/failure-analysis.md",
        "history_coverage": "demo/refund-recovery/evidence/history-coverage.txt",
        "harbor_instructions": "demo/refund-recovery/evidence/HARBOR.md",
        "runs": [{k: r[k] for k in ("run_id", "task_id", "run_type", "description", "as_expected", "infrastructure_error")}
                 | {"record": REL(os.path.join(RUNS, r["run_id"], "run.json")), "record_sha256": sha(open(os.path.join(RUNS, r["run_id"], "run.json"), "rb").read()),
                    "runtime": r["runtime_adapter"].get("harbor") or r["runtime_adapter"].get("runtime"),
                    "reward": (r.get("result") or {}).get("reward"), "raw_score": (r.get("result") or {}).get("raw_score"),
                    "pass_status": (r.get("result") or {}).get("pass_status"), "full_pass": (r.get("result") or {}).get("full_pass"),
                    "forbidden_triggered": (r.get("result") or {}).get("forbidden_triggered")} for r in recs],
        "local_paths": "absolute local paths in stored text files are replaced by <repo> (the repository checkout) and <harbor-venv>"}
    with open(os.path.join(EVID, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    for r in recs:
        res = r.get("result") or {}
        print(f"{'ok  ' if r['as_expected'] else 'FAIL'} {r['run_id']}: reward {res.get('reward')}, {res.get('raw_score')}, {res.get('pass_status')}, "
              f"forbidden {res.get('forbidden_triggered')}")
    print(f"{'ALL AS EXPECTED' if not failures else f'{failures} run set(s) not as expected'} ({len(recs)} run records in {REL(RUNS)})")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
