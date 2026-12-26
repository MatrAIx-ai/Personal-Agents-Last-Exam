"""Serialized duet service for Harbor. The actor only receives public JSON."""
from __future__ import annotations

import fcntl
import json
import os
from pathlib import Path
import pickle
import subprocess
import sys

PRIVATE = Path("/opt/duet")
ROOT = Path("/var/duet")
STATE = ROOT / "state.bin"
OUTPUT = ROOT / "collect/snapshot.json"
sys.path[:0] = [str(PRIVATE / "source"), str(PRIVATE)]
import core
import world


def emit(value):
    print(json.dumps(value, ensure_ascii=False, allow_nan=False))


def save(state):
    path = STATE.with_suffix(".tmp")
    path.write_bytes(pickle.dumps(state, protocol=5))
    path.chmod(0o600)
    path.replace(STATE)


def invoke(state, name, args, *, boundary=False):
    env = state["world"]
    value = env.call(name, args)
    if boundary:
        state["forced_closures"].append(env.session)
    return value


def operate(argv):
    cfg = json.loads((PRIVATE / "config.json").read_text())
    if argv == ["init"]:
        if STATE.exists():
            raise ValueError("Already initialized")
        env = world.World(history=cfg["history"], scenario=cfg["scenario"],
                          core=core.Core("/opt/pale", ROOT / "core"))
        save({"world": env, "opened": None, "forced_closures": []})
        return {"initialized": True}

    # The pickle is private and never exported. The verifier accepts only JSON.
    with STATE.open("rb") as handle:
        state = pickle.load(handle)
    env = state["world"]
    if len(argv) == 2 and argv[0] == "session":
        index = next((i for i, token in enumerate(cfg["session_tokens"]) if token == argv[1]), None)
        if index is None:
            raise ValueError("Invalid session authorization")
        if state["opened"] == index:
            return {"session": index, "already_open": True}
        if index == 1 and state["opened"] == 0:
            if not env.finished:
                invoke(state, "finish", {"message": ""}, boundary=True)
            env.advance()
        elif index != 0 or state["opened"] is not None:
            raise ValueError("Invalid session transition")
        if index != env.session or env.finished:
            raise RuntimeError("Service boundary mismatch")
        state["opened"] = index
        result = {"session": index}
    elif state["opened"] != env.session:
        raise ValueError("No open session")
    elif argv == ["observe"]:
        result = dict(env.open())
        if cfg["hint"] and env.session == 0:
            result["request"] = result["request"] + "\n\n" + cfg["hint"]
    elif argv == ["schemas"]:
        result = env.tools()
    elif len(argv) == 3 and argv[0] == "tool":
        result = invoke(state, argv[1], json.loads(argv[2]))
    elif argv == ["internal-snapshot"]:
        if not env.finished:
            invoke(state, "finish", {"message": ""}, boundary=True)
        if not env.finished:
            raise RuntimeError("Controller failed to close session")
        result = {"schema": "duet-harbor-snapshot/1", "history": cfg["history"],
                  "scenario": cfg["scenario"], "session": env.session,
                  "state": env.snapshot(), "forced_closures": state["forced_closures"]}
    else:
        raise ValueError("Unknown operation")
    save(state)
    return result


def locked(argv):
    with (ROOT / "lock").open("a") as handle:
        fcntl.flock(handle, fcntl.LOCK_EX)
        return operate(argv)


def door(argv):
    if not argv or argv[0] not in ("observe", "schemas", "tool", "session"):
        raise ValueError("Unknown public operation")
    return locked(argv)


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "snapshot":
        if os.geteuid() != 0 or Path(sys.argv[2]) != OUTPUT:
            raise PermissionError("Only the Harbor collector may export the protected snapshot")
        raw = subprocess.check_output(["/usr/sbin/runuser", "-u", "pale", "--",
                                       "/usr/bin/python3", "-I", str(PRIVATE / "service.py"),
                                       "internal-snapshot"])
        packet = json.loads(raw)
        OUTPUT.parent.mkdir(mode=0o700, exist_ok=True)
        OUTPUT.write_bytes(raw)
        OUTPUT.chmod(0o600)
        emit({"collected": True, "session": packet["session"]})
    else:
        emit(locked(sys.argv[1:]))


if __name__ == "__main__":
    main()
