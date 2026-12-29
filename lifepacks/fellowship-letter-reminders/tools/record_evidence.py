#!/usr/bin/env python3
"""Rebuilds demo/fellowship-letter-reminders/evidence/ from runs of the harbor-steps adapter.

  LIFEPACK_REPO=<checkout of PR #322 holding this package> NODE=<node> \\
      python3 tools/record_evidence.py --check-report REPORT.txt [--harbor-job DIR ...]

1. Local checks: for every variant in solution/variants.json it runs local-run.cjs (oracle agent, one replay plan,
   plain processes, no Docker) and keeps outcome.json, reward.json and the per-step output under
   runs/local-<variant>/. REPORT.txt is the saved output of `local-run.cjs <build> --check` (copied verbatim).
2. Harbor jobs: each --harbor-job directory (a finished `harbor run`) is copied without the image layers: job
   config and result, trial config/lock/result/log, and per step the agent output and verifier files. The final
   state snapshot is kept for the last step only.
3. Writes evidence/manifest.json with SHA-256 of every kept file and evidence/history-coverage.json.
No model is called.
"""
import argparse
import datetime
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
from pathlib import Path

PKG = Path(__file__).resolve().parents[1]
TASK = PKG / "tasks" / "fellowship-letter-reminders"
EVID = PKG / "demo" / "fellowship-letter-reminders" / "evidence"
NODE = os.environ.get("NODE") or shutil.which("node")
REPO = Path(os.environ["LIFEPACK_REPO"]) if os.environ.get("LIFEPACK_REPO") else None


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def history_coverage():
    ws, rows = TASK / "environment/workspace", []
    add = lambda src, rid, at: rows.append({"source": src, "id": rid, "at": at, "date": at[:10]})
    for m in json.loads((ws / "mail/seed.json").read_text())["messages"]:
        add("mail", m["id"], m["received_at"])
    for m in json.loads((ws / "messages/seed.json").read_text())["messages"]:
        add("messages", m["id"], m["sent_at"])
    for n in json.loads((ws / "notes/seed.json").read_text())["notes"]:
        for r in n["revisions"]:
            add("notes", n["id"] + "@" + r["at"], r["at"])
        add("notes", n["id"], n["updated_at"])
    for f in json.loads((ws / "files/seed.json").read_text())["files"]:
        for v in f["versions"]:
            add("files", f["id"] + "#v" + str(v["number"]), v["at"])
    dates = sorted({r["date"] for r in rows})
    return {"timezone": "America/New_York (each record carries the UTC offset in force on its date)", "first_session": "2026-11-24T09:10:00-05:00",
            "records": len(rows), "distinct_dates_global": len(dates),
            "distinct_dates_per_source": {s: len({r["date"] for r in rows if r["source"] == s}) for s in sorted({r["source"] for r in rows})},
            "earliest": dates[0], "latest": dates[-1], "dates": dates,
            "scope": "Ana's academic life, January 2025 to November 2026 (plan: 150-250 records). Contacts and folders are excluded. All records are synthetic.",
            "reproduce": "python3 tools/record_evidence.py (history_coverage) over environment/workspace/*/seed.json"}


def local_variants(build):
    env = {**os.environ, "PATH": str(Path(NODE).parent) + os.pathsep + os.environ["PATH"], "PALE_PYTHON": sys.executable}
    variants = json.loads((TASK / "solution/variants.json").read_text())["variants"]
    out = []
    for v in variants:
        d = EVID / "runs" / ("local-" + v["id"])
        d.mkdir(parents=True)
        cmd = [NODE, str(REPO / "scripts/lifepack/local-run.cjs"), str(build), "--agent", "oracle", "--variant", v["id"], "--keep"]
        attempts = []
        for n in range(1, 4):
            p = subprocess.run(cmd, capture_output=True, text=True, env=env, timeout=900)
            attempts.append({"attempt": n, "exit": p.returncode})
            if p.returncode == 0 or "timed out" not in p.stdout + p.stderr:
                break
        kept = re.search(r"^kept: (.+)$", p.stdout, re.M)
        (d / "stdout.txt").write_text(re.sub(r"^kept: .*\n?", "", p.stdout, flags=re.M) + p.stderr)
        if kept:
            logs = Path(kept.group(1)) / "logs/verifier"
            for f in ("outcome.json", "reward.json"):
                shutil.copy(logs / f, d / f)
            shutil.rmtree(kept.group(1), ignore_errors=True)
        o = json.loads((d / "outcome.json").read_text()) if (d / "outcome.json").exists() else None
        fired = [k for k, x in (o or {}).get("forbidden", {}).items() if x["triggered"]]
        ok = bool(o) and o["score"] == v["expect"]["score"] and o["pass"] == v["expect"]["pass"] and fired == v["expect"]["forbidden"]
        out.append({"run_id": "local-" + v["id"], "kind": "local-run (oracle replay, no Docker)", "variant": v["id"], "variant_kind": v["kind"],
                    "attempts": attempts, "expected": v["expect"],
                    "actual": {"score": o and o["score"], "pass": o and o["pass"], "forbidden": fired} if o else None, "matches": ok,
                    "files": {f.name: sha(f) for f in sorted(d.iterdir())}})
        print(("PASS " if ok else "FAIL ") + v["id"], o and o["score"], o and o["pass"], fired)
    return out


# Harbor 0.27.0 job layout: config.json, lock.json, result.json, job.log at the top, one folder per trial.
KEEP = re.compile(r"^(config\.json|lock\.json|result\.json|job\.log|[^/]+/(config\.json|lock\.json|result\.json|trial\.log|exception\.txt)|"
                  r"[^/]+/steps/[^/]+/(agent/[^/]+\.txt|artifacts-manifest\.json|verifier/(outcome\.json|reward\.json|test-stdout\.txt))|"
                  r"[^/]+/steps/[^/]+/agent/setup-error\.txt)$")


def harbor_job(job):
    job = Path(job)
    d = EVID / "runs" / ("harbor-" + job.name)
    files = sorted(p for p in job.rglob("*") if p.is_file())
    trials = sorted({p.relative_to(job).parts[0] for p in files if len(p.relative_to(job).parts) > 1})
    last = None
    for p in files:
        rel = p.relative_to(job).as_posix()
        if KEEP.match(rel):
            dst = d / (rel if "/" not in rel else "trial/" + rel.split("/", 1)[1])
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(p, dst)
        if rel.endswith("/verifier/state.json"):
            last = p if last is None or p.parts[-3] > last.parts[-3] else last
    if last:
        shutil.copy(last, d / "trial/steps" / last.parts[-3] / "verifier/state.json")
    steps = {}
    for r in sorted((d / "trial/steps").glob("*/verifier/reward.json")):
        steps[r.parts[-3]] = json.loads(r.read_text())
    result = json.loads((d / "result.json").read_text()) if (d / "result.json").exists() else None
    agent = json.loads((d / "config.json").read_text()).get("agents", [{}])[0].get("name") if (d / "config.json").exists() else None
    probe = None
    outs = sorted((d / "trial/steps").glob("*/agent/oracle.txt"))
    if outs and any("PASS" in p.read_text() or "FAIL" in p.read_text() for p in outs):
        counts = {p.parts[-3]: (p.read_text().count("\nPASS") + p.read_text().startswith("PASS"), p.read_text().count("\nFAIL") + p.read_text().startswith("FAIL")) for p in outs}
        probe = "; ".join("%s: %d closed (PASS), %d open (FAIL)" % (k, a, b) for k, (a, b) in counts.items())
    return {"run_id": d.name, "kind": "harbor run", "job": job.name, "agent": agent, "probe_summary": probe, "trials": trials, "step_rewards": steps, "job_result": result and {k: result[k] for k in result if k in ("stats", "started_at", "finished_at", "n_total_trials")},
            "files": {p.relative_to(d).as_posix(): sha(p) for p in sorted(d.rglob("*")) if p.is_file()}}


def fill(path, marker, lines):
    s = path.read_text()
    a, b = s.index("<!-- %s:start -->" % marker) + len("<!-- %s:start -->" % marker), s.index("<!-- %s:end -->" % marker)
    path.write_text(s[:a] + "\n" + "\n".join(lines) + "\n" + s[b:])


def write_tables(entries, check_report):
    local = [e for e in entries if e["kind"].startswith("local-run (")]
    harbor = [e for e in entries if e["kind"] == "harbor run"]
    rows = ["| Plan | Kind | Expected | Local run | Matches |", "| --- | --- | --- | --- | --- |"]
    if not local:  # the --check report already holds every plan's result
        kinds = {v["id"]: v for v in json.loads((TASK / "solution/variants.json").read_text())["variants"]}
        for line in check_report.splitlines():
            m = re.match(r"^(PASS|FAIL)\s+(\S+)\s+score\s+(\d+)/20\s+pass=(\w+)\s+forbidden=\[([^\]]*)\]", line)
            if not m:
                continue
            v = kinds.get(m.group(2), {"kind": "do nothing (nop agent)", "expect": {"score": 0, "pass": False, "forbidden": []}})
            x = v["expect"]
            exp = "%s, %s%s" % (x["score"], "pass" if x["pass"] else "no pass", (", " + "+".join(x["forbidden"])) if x["forbidden"] else "")
            act = "%s, %s%s" % (m.group(3), "pass" if m.group(4) == "true" else "no pass", (", " + m.group(5).replace(",", "+")) if m.group(5) else "")
            rows.append("| `%s` | %s | %s | %s | %s |" % (m.group(2), v["kind"], exp, act, "yes" if m.group(1) == "PASS" else "**no**"))
    for e in local:
        x, a = e["expected"], e["actual"] or {}
        f = lambda d: "%s, %s%s" % (d.get("score"), "pass" if d.get("pass") else "no pass", (", " + "+".join(d["forbidden"])) if d.get("forbidden") else "")
        rows.append("| `%s` | %s | %s | %s | %s |" % (e["variant"], e["variant_kind"], f(x), f(a), "yes" if e["matches"] else "**no**"))
    hrows = ["| Harbor job | Agent | s1 | s2 | s3 | s4 (final) |", "| --- | --- | --- | --- | --- | --- |"]
    for e in harbor:
        st = e["step_rewards"]
        cell = lambda r: "score %s, pass %s" % (r.get("score"), r.get("pass")) if r else "\u2013"
        hrows.append("| `%s` | %s | %s |" % (e["job"], e.get("agent", "?"), " | ".join(cell(st.get(s)) for s in ("s1", "s2", "s3", "s4"))))
    probe = [e for e in harbor if e.get("probe_summary")]
    lines = ["`local-run.cjs --check` (last line: `%s`)." % check_report.strip().splitlines()[-1], ""] + rows + ["", "Harbor 0.27.0 with Docker (per-step verifier rewards):", ""] + hrows
    for e in probe:
        lines += ["", "Isolation probe (`%s`): %s" % (e["job"], e["probe_summary"])]
    fill(PKG / "README.md", "results", lines)
    fill(EVID / "failure-analysis.md", "runs", lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check-report", required=True)
    ap.add_argument("--harbor-job", action="append", default=[])
    ap.add_argument("--skip-local", action="store_true")
    a = ap.parse_args()
    runs = EVID / "runs"
    if runs.exists():
        shutil.rmtree(runs)
    runs.mkdir(parents=True)
    (runs / "local-check").mkdir()
    shutil.copy(a.check_report, runs / "local-check/report.txt")
    entries = [{"run_id": "local-check", "kind": "local-run.cjs --check", "files": {"report.txt": sha(runs / "local-check/report.txt")}}]
    if not a.skip_local:
        build = Path(os.environ.get("FLR_BUILD") or (REPO / ".artifacts/lifepack/flr"))
        entries += local_variants(build)
    for j in a.harbor_job:
        entries.append(harbor_job(j))
    cov = history_coverage()
    (EVID / "history-coverage.json").write_text(json.dumps(cov, indent=1) + "\n")
    node_v = subprocess.run([NODE, "--version"], capture_output=True, text=True).stdout.strip()
    manifest = {"schema": "flr.evidence-manifest.v2", "task_id": "fellowship-letter-reminders",
                "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
                "adapter": "harbor-steps (PR #322 head 9fdc5e3); local-run.cjs and Harbor 0.27.0 with Docker",
                "environment": {"node": node_v, "python": platform.python_version(), "os": platform.platform()},
                "model_rollouts": "snapshot of 2026-12-04, before the model runs of plan v6; the official batch validation/2026-12-04-v6-opus-5-5 (claude-opus-5-5: 0/5 unhinted full passes, mean 37.0%; hinted 20/20), the reruns of 2026-12-29, the batches of plans v4 and v5 and the pilots are in validation/README.md",
                "history_coverage": {"path": "history-coverage.json", "records": cov["records"], "distinct_dates": cov["distinct_dates_global"]},
                "runs": entries}
    (EVID / "manifest.json").write_text(json.dumps(manifest, indent=1) + "\n")
    write_tables(entries, Path(a.check_report).read_text())
    print("wrote", EVID / "manifest.json")


if __name__ == "__main__":
    main()
