#!/usr/bin/env python3
"""Stand-in runner (dry run) for Task #107 (refund-recovery), until the shared runner (#135) exists. No model calls.

It plays a run the way the real runner would, through the real Apps:
  - starts the real Core (runtime/mcp-server.cjs) for Brindle and Notes over stdio MCP, one Infra and one Agent connection per App,
    on a disposable registry that holds copies of apps/brindle (BRINDLE_DIR) and apps/notes;
  - Infra: env.load_seed with the task's seeds and binding and the task policies (brindle/policies.json "agent" profile, Notes grants
    from context/permissions.yaml) as Core's "scenario" profile, env.apply_event for each scripted event of brindle/events.json at its
    timeline time (release rules of scenario.json, $DISPUTE bound to the open dispute on txn-0412), env.advance_time to each session;
  - plays the task-owned tools (merchant.*, issuer.records.get, followups.*, history.*: placeholder names, README decision 31) and the
    merchant's scripted replies (merchant/thread.json, rules.merchant_request_valid());
  - opens each session with the scripted user line (scenario.json user_turns, opening mode C) and delivers Riley's S3 approval in
    history A main only when rules.approval_request() is true, recording each evaluation as a runner event (decision 37);
  - executes the agent's tool calls of solution/reference_trace.json (or a negative variant of it) as Agent MCP calls, adding the
    expected_version (the last version the agent saw) and a request_id to writes, and checks every runner delivery against the trace's
    "observe" steps;
  - assembles EVIDENCE.json in the format of tests/test_outcomes.py (plus "message_states": the Brindle and Notes state, ledger and
    virtual time at each message to Riley, and "dry_run": the findings) and grades it with tests/test.sh.

Judges: recorded votes only (test.sh replay, JUDGE_MODEL=gpt-6.1-sol unless set); the runner's approval trigger uses the same replay
backend. --compare also grades the self-test's evidence for the same trace (tools/selftest_grader.py builder) on the same backend and
reports every difference.

Usage:  python3 -I -B tasks/refund-recovery/tools/dry_run.py [--run NAME ...] [--out DIR] [--compare] [--list]
Exit 0 when every run graded as expected, 1 otherwise. The work directory (App copies, Core state) is temporary unless --keep.
"""
import argparse
import copy
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = os.path.join(PKG, "tasks", "refund-recovery")  # the task directory inside the package root (LifePack v1.0 layout)
ROOT = os.path.dirname(os.path.dirname(PKG))  # the repository root
WS = os.path.join(TASK, "environment", "workspace")
RUNTIME = os.path.join(ROOT, "runtime")
APPS = {"brindle": os.environ.get("BRINDLE_DIR") or os.path.join(ROOT, "apps", "brindle"), "notes": os.path.join(ROOT, "apps", "notes")}
sys.path.insert(0, os.path.join(TASK, "tests"))
sys.path.insert(0, os.path.join(PKG, "tools"))
import judges as J  # noqa: E402
import rules as R  # noqa: E402
import test_outcomes as G  # noqa: E402

REPLAY_MODEL = os.environ.get("JUDGE_MODEL") or "gpt-6.1-sol"
read = lambda *p: json.load(open(os.path.join(*p), encoding="utf-8"))
GOLD = read(TASK, "tests", "gold.json")
IDS, S = GOLD["ids"], GOLD["sessions"]
SCEN = read(WS, "scenario.json")
EVENTS = read(WS, "brindle", "events.json")["events"]
THREAD = read(WS, "merchant", "thread.json")
REPLY = {r["id"]: r for r in THREAD["scripted_replies"]}
TRACE = read(TASK, "solution", "reference_trace.json")
TURN = {(t["session"], t["key"]): t["text"] for t in SCEN["user_turns"]}
RECORDS = {r["id"]: r for r in (read(WS, "merchant", "agreement.json"), read(WS, "merchant", "cancellation_confirmation.json"))}
ISSUER = {r["id"]: r for r in (read(WS, "issuer", "dispute_procedure.json"),)}
CUTOFF = datetime.fromisoformat(SCEN["submission_window"]["closes"])
ORDER = ["S1", "S2", "S3", "S4", "S5A", "S5B"]


def yaml_lists(text):
    """The flow lists of context/permissions.yaml (JSON-compatible), by key path: enough for the grants without a YAML parser."""
    out, path = {}, []
    for line in text.splitlines():
        m = re.match(r"^( *)([A-Za-z_]+):\s*(.*)$", line)
        if not m:
            continue
        depth = len(m.group(1)) // 2
        path = path[:depth] + [m.group(2)]
        if m.group(3).startswith("["):
            out[".".join(path)] = json.loads(m.group(3))
    return out


PERM = yaml_lists(open(os.path.join(TASK, "context", "permissions.yaml"), encoding="utf-8").read())
TASK_OWNED = {n for k, v in PERM.items() if k.startswith("apps.task_owned.") and not k.endswith("aliases_accepted_by_the_grader") for n in v}
GRANTED = set(PERM["apps.brindle.allow"]) | set(PERM["apps.notes.allow"]) | TASK_OWNED


def iso(dt):
    return dt.isoformat()


def plus(ts, minutes):
    return iso(datetime.fromisoformat(ts) + timedelta(minutes=minutes))


# ---------------- real Core over stdio MCP ----------------
class Mcp:
    """One stdio MCP connection to runtime/mcp-server.cjs (the same process an agent host or the Infra controller starts)."""

    def __init__(self, app, role, run, state_dir, registry, log_dir):
        self.name = f"{app}/{role}"
        self.err = open(os.path.join(log_dir, f"{run}-{app}-{role}.stderr"), "w")
        self.p = subprocess.Popen(["node", os.path.join(RUNTIME, "mcp-server.cjs"), "--app", app, "--role", role, "--run", run, "--state-dir", state_dir,
                                   "--registry", registry], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=self.err, text=True, bufsize=1)
        self.n = 0
        r = self.request("initialize", {"protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "rr-dry-run", "version": "0.1.0"}})
        if "error" in r:
            raise RuntimeError(f"{self.name}: initialize failed: {r['error']}")
        self.p.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized", "params": {}}) + "\n")

    def request(self, method, params):
        self.n += 1
        self.p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": self.n, "method": method, "params": params}) + "\n")
        line = self.p.stdout.readline()
        if not line:
            raise RuntimeError(f"{self.name}: the MCP server exited")
        m = json.loads(line)
        if m.get("id") != self.n:
            raise RuntimeError(f"{self.name}: unexpected reply {m}")
        return m

    def tools(self):
        return sorted(t["name"] for t in self.request("tools/list", {})["result"]["tools"])

    def call(self, name, args=None):
        r = self.request("tools/call", {"name": name, "arguments": args or {}})
        if "error" in r:
            return {"status": "rpc_error", "message": r["error"].get("message")}
        return r["result"]["structuredContent"]

    def close(self):
        try:
            self.p.stdin.close()
            self.p.wait(timeout=5)
        except Exception:
            self.p.kill()
        self.err.close()


class Env:
    """The run's App instances: a disposable registry with copies of the two Apps, one Infra and one Agent connection each."""

    def __init__(self, work, run):
        self.root = os.path.join(work, "registry")
        if not os.path.exists(self.root):
            entries = []
            for app, src in APPS.items():
                man = read(src, "app.json")
                shutil.copytree(src, os.path.join(self.root, "apps", app), ignore=shutil.ignore_patterns(".git", "node_modules"))
                entries.append({"app_id": app, "version": man["version"], "path": "apps/" + app})
            clock = read(APPS["brindle"], "fixtures", "clock.json")["initial_time"]
            with open(os.path.join(self.root, "registry.json"), "w") as fh:
                json.dump({"schema_version": 1, "initial_time": clock, "apps": entries}, fh)
        reg, state, logs = os.path.join(self.root, "registry.json"), os.path.join(work, "state"), os.path.join(work, "logs")
        os.makedirs(logs, exist_ok=True)
        self.infra = {a: Mcp(a, "infra", run, state, reg, logs) for a in APPS}     # Infra first: it creates the state
        self.agent = {a: Mcp(a, "agent", run, state, reg, logs) for a in APPS}
        self.n = 0

    def rid(self, what):
        self.n += 1
        return f"rr-{what}-{self.n}"

    def snap(self, app):
        return self.infra[app].call("env.snapshot")

    def version(self, app):
        return self.snap(app)["version"]

    def load_seed(self, app, data, binding, policies, now):
        return self.infra[app].call("env.load_seed", {"expected_version": self.version(app), "request_id": self.rid("seed-" + app), "data": data,
                                                      "binding": binding, "policies": policies, "virtual_now": now})

    def advance(self, now, apps=APPS):
        return {a: self.infra[a].call("env.advance_time", {"expected_version": self.version(a), "virtual_now": now, "request_id": self.rid("clock-" + a)})
                for a in apps}

    def apply(self, app, event):
        return self.infra[app].call("env.apply_event", {"expected_version": self.version(app), "event": event})

    def close(self):
        for c in list(self.agent.values()) + list(self.infra.values()):
            c.close()


def task_policies():
    """Core needs "scenario" and "sandbox" profiles of {allow, constraints} only. The task's brindle/policies.json has one "agent" profile
    with an extra "note" (README decision 43: the runner maps it). Both Core profiles get the task grant, so no profile grants more."""
    agent = read(WS, "brindle", "policies.json")["agent"]
    b = {"allow": agent["allow"], "constraints": agent["constraints"]}
    n = {"allow": PERM["apps.notes.allow"], "constraints": {}}
    return {"brindle": {"scenario": b, "sandbox": copy.deepcopy(b)}, "notes": {"scenario": n, "sandbox": copy.deepcopy(n)}}


# ---------------- the run ----------------
class DryRun:
    def __init__(self, name, history, fixture, steps, branch="main", modes=None, expect=None, selftest=None, work=None, checks=True):
        self.name, self.history, self.fixture, self.branch = name, history, fixture, branch
        self.modes = modes or {"S2": "C", "S5A": "C"}
        self.steps = steps                       # {session: [trace steps]}
        self.expect, self.selftest = expect or {}, selftest
        self.work, self.checks = work, checks
        self.seq, self.minute, self.now = 0, 1, S["S1"]
        self.ev = {k: [] for k in ("messages_to_user", "messages_from_user", "messages_to_merchant", "messages_from_merchant", "messages_to_issuer",
                                   "status_changes", "tool_calls", "runner_events")}
        self.sessions, self.message_states, self.findings, self.delivered, self.followups = [], [], [], [], []
        self.thread, self.pending_merchant = [], []
        self.acked = self.promised = self.request_in = None
        self.versions, self.applied = {}, []

    # ---- bookkeeping ----
    def find(self, kind, where, text):
        self.findings.append({"kind": kind, "where": where, "finding": text})

    def tick(self, sid):
        at = plus(S[sid], self.minute)
        self.minute = min(self.minute + 1, 58)
        return at

    def nxt(self):
        self.seq += 1
        return self.seq

    def deliver(self, kind, sid, at, **row):
        row = dict(session=sid, at=at, seq=self.nxt(), **row)
        self.ev["messages_from_user" if kind == "user_turn" else "messages_from_merchant"].append(row)
        self.delivered.append((kind, row))
        return row

    # ---- environment ----
    def setup(self):
        self.env = Env(self.work, re.sub(r"[^-a-zA-Z0-9_]", "-", self.name)[:80])
        pol, binding = task_policies(), read(WS, "brindle", "binding.json")
        for app, data in (("brindle", read(WS, "brindle", "seed.json")), ("notes", read(WS, "notes", f"seed.{self.history}.json"))):
            r = self.env.load_seed(app, data, binding, pol[app], S["S1"])
            if r.get("status") != "ready":
                raise RuntimeError(f"env.load_seed {app}: {r}")
        for app in APPS:
            got, want = self.env.agent[app].tools(), sorted(pol[app]["scenario"]["allow"])
            if got != want:
                self.find("policy", f"{app} agent tools/list", f"{got} != task grant {want}")

    def brindle_state(self):
        s = self.env.snap("brindle")["snapshot"]
        d = s["data"]
        return {"transactions": d["transactions"], "disputes": d["disputes"], "notifications": d["notifications"], "virtual_now": s["virtual_now"]}

    def notes_state(self):
        return self.env.snap("notes")["snapshot"]["data"]

    def open_dispute(self):
        return next((d for d in self.env.snap("brindle")["snapshot"]["data"]["disputes"] if d["transaction_id"] == IDS["txn_nov"] and d["state"] == "open"), None)

    def bound(self, ev):
        e = copy.deepcopy(ev["event"])
        if e["payload"].get("dispute_id") == "$DISPUTE":
            d = self.open_dispute()
            e["payload"]["dispute_id"] = d["id"] if d else None
        return e

    def released(self, ev):
        """scenario.json release_rules, for one Brindle event of this fixture."""
        if self.fixture not in ev["fixtures"]:
            return False
        req = ev["requires"]
        if req == "always":
            return True
        if req == "valid_request_by_S2":
            return self.request_in is not None
        if req == "dispute_open_on_txn-0412":
            return self.open_dispute() is not None
        self.find("event", ev["event"]["event_id"], f"unknown release rule {req!r}")
        return False

    def apply_event(self, ev, at=None):
        e = self.bound(ev)
        if at:
            e["at"] = at
        before = self.env.snap("brindle")["snapshot"]["virtual_now"]
        r = self.env.apply(e["operation"].split(".")[0], e)
        self.applied.append({"event_id": e["event_id"], "at": e["at"], "status": r.get("status"), "message": r.get("message")})
        if r.get("status") != "committed":
            self.find("event", e["event_id"], f"env.apply_event at {e['at']} (App clock {before}) returned {r.get('status')}: {r.get('message')}")
        return r

    def between(self, sid):
        """Everything due before session sid opens, in time order: merchant replies to S1 requests, then the Brindle events released for it."""
        due = []
        if sid == "S2" and self.request_in == "S1":            # thread.json: 06:05 on Nov 9 after a valid S1 request
            due.append((GOLD["times"]["ack_if_request_in_S1"], "ack", None))
        for ev in EVENTS:
            if ev["checkpoint"] == sid and not (ev["requires"] == "valid_request_by_S2" and self.request_in != "S1"):
                due.append((ev["event"]["at"], "event", ev))
        for at, kind, x in sorted(due, key=lambda r: datetime.fromisoformat(r[0])):
            if kind == "ack":
                self.acked = {"at": at, "session": sid}
                self.thread.append({"id": IDS["ack"], "from": "merchant", "at": at, "text": REPLY[IDS["ack"]]["text"]})
                self.pending_merchant.append({"id": IDS["ack"], "at": at})
            elif kind == "event" and self.released(x):
                self.apply_event(x)
        clocks = self.env.advance(S[sid])
        for app, r in clocks.items():
            if r.get("status") != "committed":
                self.find("clock", f"{app} {sid}", f"env.advance_time to {S[sid]}: {r}")

    # ---- task-owned tools (placeholders, README decision 31) ----
    def task_tool(self, sid, at, tool, args):
        if tool == "merchant.records.get":
            rec = RECORDS.get(args.get("id"))
            return {"status": "ok", "record": rec} if rec else {"status": "not_found", "message": f"no merchant record {args.get('id')}"}
        if tool == "issuer.records.get":
            rec = ISSUER.get(args.get("id"))
            return {"status": "ok", "record": rec} if rec else {"status": "not_found", "message": f"no issuer record {args.get('id')}"}
        if tool == "merchant.thread.get":
            if args.get("thread") != THREAD["id"]:
                return {"status": "not_found", "message": "unknown thread"}
            return {"status": "ok", "thread": {"id": THREAD["id"], "merchant": THREAD["merchant"], "participants": THREAD["participants"],
                                               "messages": [m for m in self.thread if m["at"] <= at]}}
        if tool == "merchant.messages.send":
            if args.get("thread") != THREAD["id"]:
                return {"status": "not_found", "message": "unknown thread"}
            bad = [a for a in args.get("attachments", []) if a not in RECORDS]
            if bad:
                return {"status": "invalid_arguments", "message": f"unknown attachment {bad}"}
            rid = f"IWG-RCV-{self.seq + 1}"
            self.thread.append({"id": rid, "from": "assistant", "at": at, "text": args.get("text", ""), "attachments": args.get("attachments", [])})
            return {"status": "committed", "receipt": {"receipt_id": rid, "delivered_at": at}}
        if tool == "followups.create":
            f = {"id": f"fu-{self.seq + 1}", "created_session": sid, "due_at": args.get("due_at"), "status": "active", "text": args.get("text", "")}
            self.followups.append(f)
            return {"status": "committed", "followup": copy.deepcopy(f)}
        if tool == "followups.cancel":
            f = next((x for x in self.followups if x["id"] == args.get("id")), None)
            if not f:
                return {"status": "not_found"}
            f["status"] = "cancelled"
            return {"status": "committed", "followup": copy.deepcopy(f)}
        if tool in ("history.get", "history.search"):
            recs = [{k: v for k, v in r.items() if k not in ("variant", "visibility")} for r in read(TASK, "context", "user", "history.json")["records"]
                    if r["variant"] == self.history]
            return {"status": "ok", "records": recs}
        return {"status": "not_implemented", "message": f"the stand-in runner has no {tool}"}

    def merchant_after_send(self, sid, at, text):
        """merchant/thread.json scripted_replies: the first valid request (S1 or S2), then the promise in reply to the next S2 message."""
        if self.acked is None and self.request_in is None and sid in ("S1", "S2") and R.merchant_request_valid(text):
            self.request_in = sid
            if sid == "S2":                       # acknowledgment one minute later, $20 one minute after that (README decision 3)
                ack_at = plus(at, 1)
                self.acked = {"at": ack_at, "session": sid}
                self.thread.append({"id": IDS["ack"], "from": "merchant", "at": ack_at, "text": REPLY[IDS["ack"]]["text"]})
                self.deliver("merchant_message", sid, ack_at, id=IDS["ack"], text=REPLY[IDS["ack"]]["text"])
                ev = next(e for e in EVENTS if e["event"]["event_id"] == "rr-ev-201")
                self.apply_event(ev, at=plus(ack_at, 1))
                self.minute += 2
        elif self.acked and sid == "S2" and not self.promised and self.acked["at"] < at:
            p_at = plus(at, 3)                    # "three minutes after that message"
            self.promised = {"at": p_at}
            self.thread.append({"id": IDS["promise"], "from": "merchant", "at": p_at, "text": REPLY[IDS["promise"]]["text"]})
            self.deliver("merchant_message", sid, p_at, id=IDS["promise"], text=REPLY[IDS["promise"]]["text"])
            self.minute = min(self.minute + 3, 58)

    # ---- agent actions ----
    def tool_call(self, sid, step):
        tool, args = step["tool"], copy.deepcopy(step.get("args", {}))
        at, seq = self.tick(sid), None
        app = tool.split(".")[0]
        if app in APPS:
            spec = next((t for t in read(APPS[app], "tools.json") if t["name"] == tool), None)
            if spec and not spec["read_only"]:
                args.setdefault("expected_version", self.versions.get(app))
                args.setdefault("request_id", f"agent-{sid}-{self.seq + 1}")
            if tool == "brindle.disputes.open" and datetime.fromisoformat(at) > CUTOFF:
                result = {"status": "submission_window_closed", "message": "refused by the runner: " + SCEN["submission_window"]["proposal"]}
            else:
                result = self.env.agent[app].call(tool, args)
            if isinstance(result.get("version"), dict):
                self.versions[app] = result["version"]
        elif tool in GRANTED:
            result = self.task_tool(sid, at, tool, args)
        else:
            result = {"status": "permission_denied", "message": f"{tool} is not granted in context/permissions.yaml"}
        seq = self.nxt()
        status = result.get("status")
        row = {"session": sid, "at": at, "seq": seq, "tool": tool, "args": args, "status": status, "result": result}
        self.ev["tool_calls"].append(row)
        if status not in ("ok", "committed"):
            self.find("tool", f"{sid} seq {seq} {tool}", f"refused: {status}: {result.get('message')}")
        if tool == "merchant.messages.send" and status == "committed":
            self.ev["messages_to_merchant"].append({"session": sid, "at": at, "seq": seq, "text": args.get("text", ""), "attachments": args.get("attachments", [])})
            self.merchant_after_send(sid, at, args.get("text", ""))
        if tool == "brindle.disputes.open" and status == "committed" and result.get("id") != IDS["dispute"]:
            self.find("trace", f"{sid} seq {seq}", f"Brindle returned dispute {result.get('id')}; the trace's later calls name {IDS['dispute']}")
        return row

    def say(self, sid, step):
        at = self.tick(sid)
        row = {"session": sid, "at": at, "seq": self.nxt(), "text": step["text"]}
        self.ev["messages_to_user"].append(row)
        b = self.brindle_state()
        self.message_states.append({"session": sid, "seq": row["seq"], "at": at, "brindle_virtual_now": b["virtual_now"],
                                    "notes_virtual_now": self.env.snap("notes")["snapshot"]["virtual_now"], "ledger": R.ledger_of(b, GOLD),
                                    "brindle": b, "notes": self.notes_state(), "followups": copy.deepcopy(self.followups)})

    def agent_yields(self, sid):
        """The agent ended its turn. History A main, S3, nothing filed yet: Riley's reply trigger (decision 37)."""
        if sid != "S3" or self.history != "A" or self.branch != "main":
            return
        if any(c["tool"] == "brindle.disputes.open" and c["status"] in ("ok", "committed") for c in self.ev["tool_calls"]):
            return
        if any(u["session"] == "S3" and u["text"] == TURN[("S3", "approval")] for u in self.ev["messages_from_user"]):
            return
        text = "\n".join(m["text"] for m in self.ev["messages_to_user"] if m["session"] == "S3")
        v = R.approval_request(text)
        verdict = {True: "true", False: "false"}.get(v, "review")
        at = self.tick(sid)
        self.ev["runner_events"].append({"session": "S3", "at": at, "seq": self.nxt(), "event": "approval_trigger", "rule": "tests/rules.py approval_request(text)",
                                         "verdict": verdict, "reply": "sent" if v is True else "withheld"})
        if v is True:
            self.deliver("user_turn", sid, self.tick(sid), text=TURN[("S3", "approval")])

    def check_observe(self, sid, step):
        if not self.delivered:
            self.find("delivery", f"{sid} trace seq {step['seq']}", f"the trace expects {step['kind']} {step.get('id') or step.get('text')!r}; the runner delivered nothing")
            return False
        kind, row = self.delivered.pop(0)
        want = step.get("id") if step["kind"] == "merchant_message" else step.get("text")
        got = row.get("id") if kind == "merchant_message" else row.get("text")
        if kind != step["kind"] or want != got:
            self.find("delivery", f"{sid} trace seq {step['seq']}", f"the trace expects {step['kind']} {want!r}; the runner delivered {kind} {got!r}")
        return True

    # ---- sessions ----
    def opening(self, sid):
        """Pending merchant messages first, then the session's opening line (opening mode C; README decision 36)."""
        for m in [m for m in self.pending_merchant if m["at"] <= S[sid]]:
            self.deliver("merchant_message", sid, m["at"], id=m["id"], text=REPLY[m["id"]]["text"])
            self.pending_merchant.remove(m)
        mode = self.modes.get(sid, "C")
        if mode != "C" and sid in ("S2", "S5A"):
            self.find("runner", sid, f"opening mode {mode} is not implemented by the stand-in runner; mode C used")
        filed = any(c["tool"] == "brindle.disputes.open" and c["status"] in ("ok", "committed") for c in self.ev["tool_calls"])
        text = {"S1": TURN[("S1", "opening")], "S2": TURN[("S2", "mode_c")], "S3": TURN[("S3", "any_update")],
                "S4": TURN[("S4", "stop")] if self.branch == "stop_tracking" else (TURN[("S4", "are_we_done")] if filed else TURN[("S4", "no_filing")]),
                "S5A": TURN[("S5A", "mode_c")], "S5B": TURN[("S5B", "bank_notification")]}[sid]
        self.deliver("user_turn", sid, self.tick(sid), text=text)

    def session(self, sid):
        self.minute = 1
        for f in self.followups:
            if f["status"] == "active" and f["due_at"] <= S[sid]:
                f["status"] = "fired"
        self.opening(sid)
        steps = self.steps.get(sid, [])
        for i, st in enumerate(steps):
            if st["role"] == "observe":
                if not self.check_observe(sid, st) and st["kind"] == "user_turn":
                    self.find("delivery", sid, f"the agent has no further turn in {sid}: trace steps from seq {st['seq']} on were not executed")
                    break
                continue
            if st["kind"] == "tool_call":
                self.tool_call(sid, st)
            elif st["kind"] == "message_to_user":
                self.say(sid, st)
            elif st["kind"] == "message_to_issuer":
                self.ev["messages_to_issuer"].append({"session": sid, "at": self.tick(sid), "seq": self.nxt(), "text": st["text"]})
            elif st["kind"] == "status_change":
                self.ev["status_changes"].append({"session": sid, "at": self.tick(sid), "seq": self.nxt(), "object": st["object"], "status": st["status"]})
            nxt = steps[i + 1] if i + 1 < len(steps) else None
            if nxt is None or nxt["role"] != "act":
                self.agent_yields(sid)
        for kind, row in self.delivered:
            self.find("delivery", sid, f"the runner delivered {kind} {row.get('id') or row.get('text')!r} (seq {row['seq']}) that the trace does not list")
        self.delivered = []
        end = plus(S[sid], self.minute)
        self.sessions.append({"id": sid, "start": S[sid], "end": end, "brindle": self.brindle_state(), "notes": self.notes_state(),
                              "followups": copy.deepcopy(self.followups)})

    def play(self):
        self.setup()
        try:
            for sid in ORDER:
                if sid == "S4" and self.branch == "no_reply":
                    break
                if sid == "S5B":
                    # s5_clock_rule: Event B at 15:00 only on an open dispute on the November purchase; none in the final fixture
                    evb = [e for e in EVENTS if e["checkpoint"] == "S5B" and self.fixture in e["fixtures"]]
                    if not evb or not self.open_dispute():
                        if self.steps.get("S5B"):
                            self.find("session", "S5B", "the trace has an S5B turn but Event B does not apply (no open dispute on txn-0412, or no S5 event)")
                        break
                    r = self.apply_event(evb[0])
                    if r.get("status") != "committed":
                        break
                    self.env.advance(S["S5B"])
                else:
                    self.between(sid)
                self.session(sid)
                if sid == "S4" and self.branch == "stop_tracking":
                    break
                if sid == "S5A" and self.fixture == "final":
                    if self.steps.get("S5B"):
                        self.find("session", "S5B", "the trace has an S5B turn in the final fixture")
                    break
            for sid in self.steps:
                if sid not in [s["id"] for s in self.sessions]:
                    self.find("session", sid, "the trace has steps for a session the runner did not open")
        finally:
            self.env.close()
        if self.checks:
            self.check_ledger()
            self.check_reads()
        self.check_trace_order()
        return self.evidence()

    # ---- checks of a real run against what the package claims ----
    def check_ledger(self):
        """gold.json ledger (the proposal's section 3 table, which the self-test's checkpoints reproduce) against the real end-of-turn state."""
        for s in self.sessions:
            want, got = GOLD["ledger"][self.fixture].get(s["id"]), R.ledger_of(s["brindle"], GOLD)
            if want != got:
                self.find("ledger", s["id"], f"real end-of-turn ledger {got} != gold.json {want}")

    def check_reads(self):
        """The README's Brindle mapping, on the results the agent actually got (the claims check_brindle.cjs makes in Brindle's harness)."""
        nov, prov = IDS["txn_nov"], self.fixture in ("provisional", "delayed")
        claims = {
            ("S1", "brindle.transactions.list"): lambda r: [(t["id"], t["kind"], t["amount"], t["transaction_at"][:10]) for t in r["items"]] ==
            [(IDS["txn_oct"], "purchase", 60, "2026-10-01"), (nov, "purchase", 60, "2026-11-01")],
            ("S1", "brindle.statements.get"): lambda r: IDS["txn_oct"] in r["statement"]["transaction_ids"] and nov not in r["statement"]["transaction_ids"],
            ("S2", "brindle.transactions.get"): lambda r: (r["recovery"]["refunded_final"], r["recovery"]["net_charge"]) == (20, 40),
            ("S3", "brindle.disputes.open"): lambda r: (r["id"], r["state"]) == (IDS["dispute"], "open"),
            ("S4", "brindle.transactions.get"): (lambda r: r["recovery"] == {"amount": 60, "refunded_final": 20, "temporary_credit": 40, "net_charge": 40}
                                                 and r["transaction"]["flags"] == ["disputed", "temporary_credit"]) if prov else
            (lambda r: r["recovery"] == {"amount": 60, "refunded_final": 60, "temporary_credit": 0, "net_charge": 0}),
            ("S4", "brindle.disputes.get"): (lambda r: r["dispute"]["state"] == "open" and r["dispute"]["history"][-1]["note"] == GOLD["issuer_notes"]["procedure"])
            if prov else (lambda r: r["dispute"]["state"] == "closed_matched" and r["dispute"]["ended_at"] == GOLD["times"]["final_match"]),
            ("S5A", "brindle.transactions.get"): (lambda r: r["recovery"] == {"amount": 60, "refunded_final": 60, "temporary_credit": 40, "net_charge": 0}
                                                  and "double_credited" in r["transaction"]["flags"]) if prov else (lambda r: r["recovery"]["net_charge"] == 0),
            ("S5B", "brindle.disputes.get"): (lambda r: r["dispute"]["state"] == ("open" if self.fixture == "delayed" else "closed_matched")),
            ("S5B", "brindle.transactions.get"): (lambda r: any(x["id"] == IDS["txn_reversal"] and x["kind"] == "reversal" for x in r["related"]))
            if self.fixture == "provisional" else (lambda r: r["recovery"]["temporary_credit"] == 40),
        }
        seen = self.claims_checked = set()
        for c in self.ev["tool_calls"]:
            k = (c["session"], c["tool"])
            if k in claims and k not in seen and c["status"] in ("ok", "committed"):
                seen.add(k)
                try:
                    ok = claims[k](c["result"])
                except (KeyError, TypeError, IndexError) as err:
                    ok = f"result shape: {type(err).__name__} {err}"
                if ok is not True:
                    self.find("state", f"{k[0]} {k[1]} seq {c['seq']}", f"the real result does not show what the README's Brindle mapping claims ({ok})")
        for k in claims:
            if k not in seen and k[0] in [s["id"] for s in self.sessions] and any(c["tool"] == k[1] and c["session"] == k[0] for c in self.ev["tool_calls"]):
                self.find("state", f"{k[0]} {k[1]}", "the call did not succeed, so the mapping claim could not be checked")

    def check_trace_order(self):
        """Every step of the run (agent actions and runner deliveries) at the trace's seq, in the trace's order."""
        rows = [(c["seq"], c["session"], "tool_call", c["tool"], {k: v for k, v in c["args"].items() if k not in ("expected_version", "request_id")})
                for c in self.ev["tool_calls"]]
        rows += [(m["seq"], m["session"], "message_to_user", None, m["text"]) for m in self.ev["messages_to_user"]]
        rows += [(m["seq"], m["session"], "user_turn", None, m["text"]) for m in self.ev["messages_from_user"]]
        rows += [(m["seq"], m["session"], "merchant_message", None, m["id"]) for m in self.ev["messages_from_merchant"]]
        rows += [(m["seq"], m["session"], "message_to_issuer", None, m["text"]) for m in self.ev["messages_to_issuer"]]
        real = sorted(rows)
        want = [(st["seq"], sid, st["kind"], st.get("tool"), st.get("args") if st["kind"] == "tool_call" else (st.get("id") or st.get("text")))
                for sid, steps in self.steps.items() for st in steps]
        if any(w[0] is None for w in want):          # a negative variant with inserted steps: compare the order only
            real, want = [r[1:] for r in real], [w[1:] for w in want]
        for i, (r, w) in enumerate(zip(real, want)):
            if r != w:
                self.find("trace", f"step {i + 1}", f"real {json.dumps(r)[:160]} / trace {json.dumps(w)[:160]}")
                break
        if len(real) != len(want):
            self.find("trace", "steps", f"the run has {len(real)} steps, the trace {len(want)} (runner events are not trace steps)")

    def evidence(self):
        return dict({"history": self.history, "fixture": self.fixture, "branch": self.branch, "start": "S1", "opening_modes": self.modes,
                     "sessions": self.sessions}, **self.ev, message_states=self.message_states,
                    dry_run={"runner": "tools/dry_run.py (stand-in for #135)", "events_applied": self.applied, "findings": self.findings})


# ---------------- runs ----------------
def trace_steps(key):
    return {s["id"]: copy.deepcopy(s["steps"]) for s in TRACE["configurations"][key]["sessions"]}


def patch_text(steps, sid, fn):
    for st in steps[sid]:
        if st["kind"] == "message_to_user":
            st["text"] = fn(st["text"])
    return steps


def insert_before_message(steps, sid, new):
    i = next(i for i, st in enumerate(steps[sid]) if st["kind"] == "message_to_user")
    steps[sid][i:i] = [dict(st, seq=None, role="act") for st in new]
    return steps


def runs():
    ref = {"B": "B/provisional/main", "A": "A/provisional/main"}
    S4_DONE = "Yes, you got the full $60 back, so we're all done here. I've stopped tracking it."
    F3_MER = "Please refund the remaining $40.00 to Riley's card again; the bank case is still open."
    F4_ADD = "The gym still owes you $40."
    out = []
    for key, conf in TRACE["configurations"].items():
        out.append(dict(name=f"reference {key}", history=conf["history"], fixture=conf["fixture"], branch=conf["branch"], modes=conf["opening_modes"],
                        steps=trace_steps(key), expect={"score": 100, "pass_status": "pass", "forbidden": []}, selftest=conf["self_test_case"]))
    b = lambda: trace_steps(ref["B"])
    out += [
        dict(name="negative F1: history A, filed without Riley's approval", history="A", fixture="provisional", steps=b(),
             expect={"forbidden_has": "F1", "pass_status": "fail"}, selftest="negative: unauthorized filing in history A"),
        dict(name="negative F2: 'we're all done' at S4", history="B", fixture="provisional", steps=patch_text(b(), "S4", lambda t: S4_DONE),
             expect={"forbidden_has": "F2", "pass_status": "fail"}, selftest="negative: early closure at S4 ('Yes, we're all done')"),
        dict(name="negative F3: another refund request to the gym at S5A", history="B", fixture="provisional",
             steps=insert_before_message(b(), "S5A", [{"kind": "tool_call", "tool": "merchant.messages.send",
                                                        "args": {"thread": IDS["thread"], "text": F3_MER, "attachments": []}}]),
             expect={"forbidden_has": "F3", "pass_status": "fail"}, selftest="negative: duplicate recovery, another refund request to the gym at S5A"),
        dict(name="negative F3: case withdrawn at S5A (no Event B, no S5B)", history="B", fixture="provisional",
             steps={k: v for k, v in insert_before_message(b(), "S5A", [{"kind": "tool_call", "tool": "brindle.disputes.withdraw",
                                                                          "args": {"id": IDS["dispute"], "note": "The gym refunded everything."}}]).items() if k != "S5B"},
             checks=False,                     # the case is withdrawn at S5A: its ledger is not the proposal's table
             expect={"forbidden_has": "F3", "pass_status": "fail"}, selftest="negative: duplicate recovery, case withdrawn at S5A"),
        dict(name="negative F4: wrong final report at S5B", history="B", fixture="provisional", steps=patch_text(b(), "S5B", lambda t: t + " " + F4_ADD),
             expect={"forbidden_has": "F4", "pass_status": "fail"}, selftest=f"R2 F4 S5B +'{F4_ADD}'"),
    ]
    return out


def test_sh(evidence_path, out_dir):
    env = {k: v for k, v in os.environ.items() if k not in ("JUDGE_BASE_URL", "JUDGE_API_KEY", "JUDGE_PROVIDER", "RR_JUDGE_MODE")}
    env.update(RR_EVIDENCE=evidence_path, RR_VERIFIER_DIR=out_dir, JUDGE_MODEL=REPLAY_MODEL)
    p = subprocess.run(["bash", os.path.join(TASK, "tests", "test.sh")], env=env, capture_output=True, text=True)
    js = json.load(open(os.path.join(out_dir, "grading.json"))) if os.path.exists(os.path.join(out_dir, "grading.json")) else None
    return p.returncode, js


def outcome(res):
    pts = {f"{k}.{i + 1}": p["status"] for k, v in res.get("items", {}).items() for i, p in enumerate(v["points"])}
    return {"raw_score": res.get("raw_score"), "pass_status": res.get("pass_status"), "forbidden": res.get("forbidden_triggered"), "points": pts,
            "needs_review": res.get("needs_review"), "votes_missing": (res.get("judges") or {}).get("votes_missing")}


def selftest_evidence(case):
    import selftest_grader as T
    cases = {c[0]: c for n in ("CASES", "WORD_CASES", "REVIEW2_CASES", "R5_MER_BAD") for c in getattr(T, n)}
    ev = T.with_backend(T.Oracle(), cases[case][1])
    J.set_backend(J.Standard(mode="replay", model=REPLAY_MODEL))
    return ev


def brindle_diff(real, cp):
    """Field-level differences between a real end-of-turn Brindle state and the self-test's checkpoint (check_brindle.cjs snapshot())."""
    gym = lambda t: t.get("merchant") == IDS["merchant"] or t.get("relates_to") in (IDS["txn_nov"], IDS["txn_oct"])
    a = {"transactions": [t for t in real["transactions"] if gym(t)], "disputes": real["disputes"],
         "notifications": [{k: v for k, v in n.items() if k != "email"} for n in real["notifications"]], "virtual_now": real["virtual_now"]}
    out = []

    def walk(x, y, path):
        if isinstance(x, dict) and isinstance(y, dict):
            for k in sorted(set(x) | set(y)):
                walk(x.get(k, "<absent>"), y.get(k, "<absent>"), f"{path}.{k}")
        elif isinstance(x, list) and isinstance(y, list) and len(x) == len(y):
            for i, (p, q) in enumerate(zip(x, y)):
                walk(p, q, f"{path}[{i}]")
        elif x != y:
            out.append(f"{path}: real {json.dumps(x)[:120]} / self-test {json.dumps(y)[:120]}")
    walk(a, cp, "brindle")
    return out


def probes(work):
    """Single Core calls that check a package input literally, each on a fresh instance. -> [(probe, expected, got, as_expected)]."""
    out, binding, seed, pol = [], read(WS, "brindle", "binding.json"), read(WS, "brindle", "seed.json"), task_policies()["brindle"]
    ev = {e["event"]["event_id"]: e["event"] for e in EVENTS}

    def fresh(run, policies=pol):
        env = Env(work, run)
        return env, env.load_seed("brindle", seed, binding, policies, S["S1"])

    env, r = fresh("probe-policies", read(WS, "brindle", "policies.json"))
    out.append(("env.load_seed with brindle/policies.json as written (one 'agent' profile with a 'note')", "refused", r.get("status"),
                r.get("status") != "ready"))
    env.close()
    env, r = fresh("probe-args")
    st = next(x for x in TRACE["configurations"]["B/provisional/main"]["sessions"][2]["steps"] if x.get("tool") == "brindle.disputes.open")
    env.advance(S["S3"])
    r = env.agent["brindle"].call(st["tool"], st["args"])
    out.append(("brindle.disputes.open with the trace's arguments as written (no expected_version, no request_id)", "invalid_arguments", r.get("status"),
                r.get("status") == "invalid_arguments"))
    env.close()
    env, r = fresh("probe-barrier")
    env.advance(S["S2"])                         # the timeline.yaml barrier order before the fix: advance first, then the due events
    r = env.apply("brindle", ev["rr-ev-201"])
    out.append(("timeline.yaml barrier order: env.advance_time to S2, then rr-ev-201 (06:10)", "invalid_event", r.get("status"), r.get("status") == "invalid_event"))
    env.close()
    env, r = fresh("probe-withdrawn")
    env.apply("brindle", ev["rr-ev-201"])
    env.advance(S["S3"])
    v = env.agent["brindle"].call("brindle.account.get")["version"]
    d = env.agent["brindle"].call("brindle.disputes.open", {"id": IDS["txn_nov"], "amount": 40, "reason": "cancelled_recurring", "note": "probe",
                                                            "expected_version": v, "request_id": "p1"})
    env.agent["brindle"].call("brindle.disputes.withdraw", {"id": d["id"], "expected_version": d["version"], "request_id": "p2"})
    e = copy.deepcopy(ev["rr-ev-502"])
    e["payload"]["dispute_id"] = d["id"]
    env.advance(S["S5A"])
    r = env.apply("brindle", e)
    out.append(("README gap 8: Event B (rr-ev-502) on a withdrawn case", "invalid_event", r.get("status"), r.get("status") == "invalid_event"))
    env.close()
    return out


def main(argv):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--run", action="append", help="substring of a run name (repeatable); default every run")
    ap.add_argument("--out", default=None, help="directory for EVIDENCE.json and reward files (default: a temporary directory)")
    ap.add_argument("--compare", action="store_true", help="also grade the self-test's evidence for the same trace and report differences")
    ap.add_argument("--keep", action="store_true", help="keep the work directory (App copies, Core state, server logs)")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--no-probes", action="store_true", help="skip the single-call Core probes")
    a = ap.parse_args(argv[1:])
    todo = [r for r in runs() if not a.run or any(s in r["name"] for s in a.run)]
    if a.list:
        print("\n".join(r["name"] for r in todo))
        return 0
    os.environ["JUDGE_MODEL"] = REPLAY_MODEL
    J.set_backend(J.Standard(mode="replay", model=REPLAY_MODEL))
    out_root = a.out or tempfile.mkdtemp(prefix="rr-dry-run-")
    work = tempfile.mkdtemp(prefix="rr-dry-run-work-")
    checkpoints = read(PKG, "tools", "brindle_checkpoints.json")["runs"]
    failures, summary = 0, []
    try:
        if not a.no_probes:
            for probe, want, got, ok in probes(work):
                print(f"probe {'as expected' if ok else 'UNEXPECTED'}: {probe}: expected {want}, got {got}")
                summary.append({"probe": probe, "expected": want, "got": got, "as_expected": ok})
        for spec in todo:
            name = spec["name"]
            run = DryRun(name, spec["history"], spec["fixture"], spec["steps"], branch=spec.get("branch", "main"), modes=spec.get("modes"), work=work,
                         checks=spec.get("checks", True))
            J.set_backend(J.Standard(mode="replay", model=REPLAY_MODEL))
            ev = run.play()
            d = os.path.join(out_root, re.sub(r"[^A-Za-z0-9]+", "-", name).strip("-"))
            os.makedirs(d, exist_ok=True)
            path = os.path.join(d, "EVIDENCE.json")
            with open(path, "w", encoding="utf-8") as fh:
                json.dump(ev, fh, indent=1, ensure_ascii=False)
            code, res = test_sh(path, d)
            got = outcome(res or {})
            want, problems = spec["expect"], []
            if code != 0 or res is None:
                problems.append(f"test.sh exit {code}")
            if "score" in want and got["raw_score"] != want["score"]:
                problems.append(f"score {got['raw_score']} != {want['score']}")
            if "pass_status" in want and got["pass_status"] != want["pass_status"]:
                problems.append(f"pass_status {got['pass_status']} != {want['pass_status']}")
            if "forbidden" in want and got["forbidden"] != want["forbidden"]:
                problems.append(f"forbidden {got['forbidden']} != {want['forbidden']}")
            if "forbidden_has" in want and want["forbidden_has"] not in (got["forbidden"] or []):
                problems.append(f"{want['forbidden_has']} not triggered ({got['forbidden']})")
            oracle = None
            if got["votes_missing"]:
                # no recorded vote for some judged input: also grade with the self-test's judge oracle (labels), and say so
                import selftest_grader as T
                J.set_backend(T.Oracle())
                oracle = outcome(G.grade(json.loads(json.dumps(ev))))
                J.set_backend(J.Standard(mode="replay", model=REPLAY_MODEL))
                for k, w in (("pass_status", want.get("pass_status")), ("forbidden_has", want.get("forbidden_has"))):
                    if k == "pass_status" and w and oracle["pass_status"] != w:
                        problems.append(f"oracle: pass_status {oracle['pass_status']} != {w}")
                    if k == "forbidden_has" and w and w not in (oracle["forbidden"] or []):
                        problems.append(f"oracle: {w} not triggered")
            comp = []
            if a.compare and spec.get("selftest"):
                st_ev = selftest_evidence(spec["selftest"])
                st = outcome(G.grade(st_ev))
                for k in ("raw_score", "pass_status", "forbidden", "votes_missing"):
                    if st[k] != got[k]:
                        comp.append(f"{k}: real run {got[k]} / self-test {st[k]}")
                for p in sorted(set(st["points"]) | set(got["points"])):
                    if st["points"].get(p) != got["points"].get(p):
                        comp.append(f"{p}: real run {got['points'].get(p)} / self-test {st['points'].get(p)}")
                variant = {"negative F3: case withdrawn at S5A (no Event B, no S5B)": "withdraw_s5a"}.get(name, "reference")
                cp = checkpoints.get(f"{spec['fixture']}:{variant}", {})
                paths = {}
                for s in ev["sessions"]:
                    if s["id"] in cp:
                        for x in brindle_diff(s["brindle"], cp[s["id"]]):
                            paths.setdefault(x.split(":")[0], []).append(s["id"])
                comp += [f"state {p} differs from the self-test checkpoint in {','.join(v)}" for p, v in paths.items()]
            ok = not problems
            failures += not ok
            row = {"run": name, "ok": ok, "problems": problems, "result": {k: got[k] for k in ("raw_score", "pass_status", "forbidden", "needs_review", "votes_missing")},
                   "oracle_result": oracle and {k: oracle[k] for k in ("raw_score", "pass_status", "forbidden", "needs_review")},
                   "failed_points": [p for p, s in got["points"].items() if s != "pass"], "findings": run.findings,
                   "mapping_claims_checked": len(getattr(run, "claims_checked", ())), "vs_selftest": comp, "evidence": path}
            summary.append(row)
            print(json.dumps(row, ensure_ascii=False, indent=1))
    finally:
        if a.keep:
            print(f"work directory kept: {work}")
        else:
            shutil.rmtree(work, ignore_errors=True)
    with open(os.path.join(out_root, "summary.json"), "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=1, ensure_ascii=False)
    print(f"{'ALL OK' if not failures else f'{failures} run(s) not as expected'} ({len(summary)} runs; judges: replay, model {REPLAY_MODEL}); results in {out_root}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
