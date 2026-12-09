"""A two-session booth with a private App worker and a recoverable event journal."""

import base64
import hashlib
import json
import os
import selectors
import socket
import subprocess
import sys
from pathlib import Path

TASK = Path(os.getenv("SAMIRA_TASK", "/opt/show/task"))
CORE = os.getenv("PALE_CORE", "/opt/pale")
BASE = Path(os.getenv("SAMIRA_RUN", "/run/samira"))
sys.path.insert(0, str(TASK / "environment/show"))
from social_scenarios.ticket_surtitles import TicketSurtitles

def load(path):
    return json.loads(path.read_text())

def encoded(data):
    return base64.b64encode(data).decode()

class Apps:
    def __init__(self, history):
        self.worker = subprocess.Popen(["node", str(Path(__file__).with_name("apps.cjs")), CORE,
                                        str(TASK), history], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                       text=True, encoding="utf-8")

    def call(self, op, **args):
        self.worker.stdin.write(json.dumps({"op": op, **args}) + "\n")
        self.worker.stdin.flush()
        line = self.worker.stdout.readline()
        if not line:
            raise RuntimeError("Notes/Files worker exited")
        data = json.loads(line)
        if "error" in data:
            raise RuntimeError(data["error"])
        return data["value"]

class Booth(TicketSurtitles):
    def __init__(self, apps, history, event):
        self.apps = apps
        self.archive = apps.call("leaves")
        super().__init__(history, event)

    def documents(self):
        return self.apps.call("notices")

    def library(self):
        return self.archive

    def act(self, name, args):
        if name == "read_leaves":
            keys = args["ids"]
            for key in keys:
                if key not in self.archive:
                    raise KeyError(key)
            return self.apps.call("leaves", keys=keys)
        return super().act(name, args)

class Controller:
    def __init__(self):
        meta = load(TASK / "environment/workspace/meta.json")
        timeline = load(TASK / "context/timeline.yaml")
        self.sessions = timeline["sessions"]
        self.apps = Apps(meta["history"])
        self.world = Booth(self.apps, meta["history"], meta["equipment"])
        self.closed, self.events, self.measurements = [], [], []
        paths = sorted(p for top in ["context", "environment/show", "environment/workspace", "environment/adapter"]
                       for p in (TASK / top).rglob("*") if p.is_file() and "__pycache__" not in p.parts)
        self.identity = hashlib.sha256(json.dumps([(str(p.relative_to(TASK)),
            hashlib.sha256(p.read_bytes()).hexdigest()) for p in paths]).encode()).hexdigest()
        self.file = BASE / "private/checkpoint.json"
        if self.file.exists():
            saved = load(self.file)
            if saved["schema"] != 1 or saved["identity"] != self.identity:
                raise ValueError("Checkpoint input mismatch")
            for event in saved["events"]:
                self.apply(event)
                self.events.append(event)
            if self.closed != saved["closed"]:
                raise ValueError("Checkpoint session mismatch")
        self.save()

    def save(self):
        tmp = self.file.with_suffix(".tmp")
        tmp.write_text(json.dumps({"schema": 1, "identity": self.identity, "closed": self.closed,
                                   "events": self.events}, ensure_ascii=False))
        tmp.replace(self.file)

    def publish(self, name, data):
        return self.apps.call("publish", name=name, data=encoded(data), source=self.world.room)

    def close(self, session):
        if session in self.closed:
            return {"closed": session}
        if session != self.sessions[self.world.phase]["id"]:
            raise ValueError("Unexpected session")
        self.publish(self.world.room + "-meter-captures.json", json.dumps(self.measurements).encode())
        self.measurements = []
        for name, data in self.world.evidence_files().items():
            self.publish(name, data)
        self.closed.append(session)
        if len(self.closed) == 1:
            self.world.advance()
            self.apps.call("time", at=self.sessions[1]["at"])
        return {"closed": session}

    def apply(self, q):
        if q["op"] == "close":
            return self.close(q["session"])
        if len(self.closed) == 2:
            raise ValueError("The show is closed")
        name, args = q["name"], q["arguments"]
        result = self.world.call(name, args)
        if isinstance(result, dict) and "error" not in result:
            if name in {"run_line_check", "run_box_practice", "meter_practice_slip"}:
                self.measurements.append({"name": name, "arguments": args, "result": result})
        return result

    def dispatch(self, q, private):
        op = q["op"]
        if private and op == "evidence":
            names = list(self.world.evidence_files())
            snap = self.apps.call("snapshot", names=names)
            return {**snap, "closed": self.closed, "fixture_sha256": self.identity,
                    "tools_executed": sum(i["op"] == "call" for i in self.events)}
        if op == "status":
            return {"phase":self.world.phase, "room":self.world.room, "closed":self.closed}
        if op == "tools":
            return self.world.tools()
        if op != "call" and not (private and op == "close"):
            raise ValueError("Operation unavailable")
        result = self.apply(q)
        self.events.append(q)
        self.save()
        return result

def main():
    (BASE / "private").mkdir(mode=0o700, parents=True, exist_ok=True)
    server = Controller()
    sel = selectors.DefaultSelector()
    for name, private in [("agent.sock", False), ("private/control.sock", True)]:
        path = BASE / name
        path.unlink(missing_ok=True)
        sock = socket.socket(socket.AF_UNIX)
        sock.bind(str(path))
        path.chmod(0o600 if private else 0o666)
        sock.listen()
        sel.register(sock, selectors.EVENT_READ, private)
    while True:
        for key, _ in sel.select():
            conn, _ = key.fileobj.accept()
            with conn, conn.makefile("rb") as stream:
                try:
                    conn.settimeout(10)
                    line = stream.readline(2**20)
                    if not line.endswith(b"\n"):
                        raise ValueError("Incomplete request")
                    value = server.dispatch(json.loads(line), key.data)
                    reply = {"value": value}
                except (ValueError, KeyError, TypeError) as exc:
                    reply = {"error": str(exc)}
                conn.sendall(json.dumps(reply, ensure_ascii=False).encode() + b"\n")

if __name__ == "__main__":
    main()
