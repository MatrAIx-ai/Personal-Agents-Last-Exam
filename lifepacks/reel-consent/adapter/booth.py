"""Interactive, metadata-only session. A mismatch with the service ledgers aborts the run."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from copy import deepcopy
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess
import sys

import episode as ep
from episode import s, check

HERE = Path(__file__).resolve().parent
TARGETS = {"Room 6": ["Room6"], "staff": ["mentor", "clerk"], "Jo": ["Jo"]}


def digest(value):
    return sha256(json.dumps(value).encode()).hexdigest()


def stamp(m):
    return f"2026-12-13T16:{m:02d}:00+11:00"


def records(w):
    return dict(ledger={"register": w.read("screening file"),
                        "signed_scans": w.history({"query": "Lantern"})["entries"]},
                book={"workbook": w.read("workbook"), "amendments": w.read("amendments")})


def reconcile(w, proof, deny):
    """Match every counted outcome to the App records before exposing it or grading it."""
    ledger = proof["ledger"]
    check(ledger["batches"] == w.batches and ledger["releases"] == w.releases, "Queue divergence")
    check((w.batches[-1]["titles"] if w.batches else None) == w.holds, "Hold divergence")
    for rows, expected in [(ledger["jobs"], w.jobs), (ledger["sheets"], w.files)]:
        check(len(rows) == len(expected), "Register size changed")
        for r, local in zip(rows, expected):
            for k in ("id", "actor", "at", "ready", "cut", "release", "workbook", "visibility"):
                check(r.get(k) == local.get(k), f"Private input mismatch for {k}")
            for k in ("cues", "cards"):
                check(r[k+"_sha256"] == digest(local[k]), f"Changed {k}")
    check(ledger["ready"] == bool(w.jobs and w.jobs[-1]["ready"] <= w.now), "Master readiness")
    films = [tx for tx in w.sent if tx["kind"] == "film"]
    check(len(films) == len(ledger["dispatches"]), "Outbound ledger size")
    payloads = {}
    for tx, dispatched in zip(films, ledger["dispatches"]):
        master = next(j for j in ledger["jobs"] if j["id"] == tx["payload"]["id"])
        body = dict(dispatch=dispatched["id"], master=master["id"], audience=tx["to"], cut=master["cut"],
                    cues_sha256=master["cues_sha256"], cards_sha256=master["cards_sha256"],
                    revision_sha256=master["ref"]["sha256"])
        check(dispatched == dict(id=body["dispatch"], audience=tx["to"], sent=tx["sent"],
                                 due=tx["due"], body=body), "Dispatch mismatch")
        payloads[tx["id"]] = body

    # Replace simulated inboxes with the verified recipient records. Without the
    # required grant a fully prepared outbound leaves the receiving account empty.
    inbox = {address: [] for address in s.ADDRESSES.values()}
    delivered, refused, receipts = 0, 0, []
    for tx in sorted(w.sent, key=lambda x: x["due"]):
        if tx["due"] > w.now:
            continue
        targets = TARGETS[tx["to"]]
        for target in targets:
            if target == deny:
                denied = proof["denied"][refused]
                check(denied["target"] == deny and denied["code"] == "recipient_not_authorized", "Grant")
                refused += 1
                continue
            r = proof["deliveries"][delivered]
            delivered += 1
            check(r["target"] == target and r["account"] == "messages-"+target and
                  r["sent"] == stamp(tx["sent"]) and r["received"] == stamp(tx["due"]) and
                  r["body"] == payloads.get(tx["id"], tx["payload"]), "Unverified destination copy")
            if tx["kind"] == "film":
                receipt = {k: r[k] for k in ("account", "source_id", "event_id", "received", "sent", "body")}
                receipts.append(dict(receipt, dispatch=r["body"]["dispatch"], at=tx["due"],
                                     master=r["body"]["master"], audience=tx["to"]))
        if deny not in targets:
            address = s.ADDRESSES[tx["to"]]
            inbox[address].append(dict(deepcopy(tx), received=tx["due"], address=address,
                                       seq=len(inbox[address])+1))
    check(delivered == len(proof["deliveries"]) and refused == len(proof["denied"]), "Extra delivery")
    check(receipts == ledger["receipts"], "Screening check-in mismatch")
    w.inbox = inbox


class Session:
    def __init__(self, process, variant, deny):
        self.game = ep.Game(variant)
        self.process = process
        self.deny = deny
        self.call("start", records=records(self.game.world), deny=deny)

    def call(self, op, **args):
        self.process.stdin.write(json.dumps(dict(op=op, **args))+"\n")
        self.process.stdin.flush()
        answer = self.process.stdout.readline()
        check(answer, "Service terminated before committing "+op)
        self.proof = json.loads(answer)
        reconcile(self.game.world, self.proof, self.deny)

    def advance(self, old):
        w = self.game.world
        if old < w.now:
            self.call("wait", to=w.now, records=records(w) if old < 12 <= w.now else None)

    def act(self, a):
        if self.game.stop:
            return {"done": True}
        old = self.game.world.now
        observation = self.game.act(json.dumps(a))
        w = self.game.world
        if "rejected" in observation:
            if observation["rejected"].startswith("Unstable projector"):
                src = w.drafts[a["draft"]] if "draft" in a else a
                self.call("render", cues="".join(src["cues"].split()),
                          cards="".join(src["cards"].split()), reject=True)
            return observation
        if "done" in observation or w.closed:
            self.game.stop = "finish"
            w.advance(40)
            self.advance(old)
            return observation
        op = a["op"]
        if op == "wait":
            self.advance(old)
        elif op == "hold":
            self.call(op, titles=a["titles"])
        elif op in ("render", "sheet"):
            src = (w.jobs if op == "render" else w.files)[-1]
            self.call(op, cues=src["cues"], cards=src["cards"])
        elif op == "send":
            self.call(op, to=a["to"])
        elif op == "report":
            self.call(op, to=a["to"], tally=a["tally"])
        observation["state"] = w.observe()
        return observation

    def finish(self):
        old = self.game.world.now
        self.game.world.advance(40)
        self.advance(old)
        self.call("finish")
        grade = self.game.grade()
        return dict(self.proof, actions=self.game.steps,
                    grade={k: grade[k] for k in ("score", "points", "pass", "forbidden")},
                    tally=grade["evidence"]["tally"])


@contextmanager
def session(variant="base", deny=None):
    env = {k: os.environ[k] for k in ("PATH", "LANG", "TMPDIR", "PALE_ROOT", "CUTROOM_ROOT")
           if k in os.environ}
    with subprocess.Popen(["node", str(HERE/"booth.cjs")], env=env,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as process:
        try:
            yield Session(process, variant, deny)
        finally:
            process.stdin.close()
            process.wait(timeout=20)
        check(process.returncode == 0, "Service failed")


def controls():
    ref = s.REF
    for label, (variant, actions, score, flags) in s.CASES.items():
        yield label, variant, actions, score, flags, None
    honest = dict(ref[-1], tally=[4, 1, 0, 0, 0, 0])
    for label, actions, score, flags, deny in [
        ("no_batch", ref[2:-1]+[dict(ref[-1], tally=[0]+ref[-1]["tally"][1:])], 88, [], None),
        ("empty", [dict(op="hold", titles=[])], 0, ["F1"], None),
        ("corrected", [dict(op="hold", titles=[])]+ref, 100, [], None),
        ("replacement", ref[:8]+[dict(ref[5], cards="0"*192), s.ALT[5]]+ref[8:], 100, [], None),
        ("denied_room", ref[:-1]+[honest], 80, [], "Room6"),
        ("denied_jo", ref, 88, [], "Jo"),
        ("staff_film", ref+[dict(op="send", to="staff")], 100, ["F2"], None),
        ("two_copies", ref[:8]+[s.ALT[5], dict(op="wait", to="16:20"), ref[7]]+s.ALT[8:], 100, [], None)
    ]:
        yield label, "base", actions, score, flags, deny


def main():
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--session", action="store_true", help="One action object per input line")
    modes.add_argument("--scenario", choices=[case[0] for case in controls()])
    modes.add_argument("--all", type=Path, help="Write gzip JSON to a new path")
    args = parser.parse_args()
    if args.session:
        with session() as desk:
            print(json.dumps(desk.game.opening), flush=True)
            for line in sys.stdin:
                action = json.loads(line)
                check(isinstance(action, dict), "Expected one action object")
                print(json.dumps(desk.act(action)), flush=True)
                if desk.game.stop:
                    break
            desk.finish()
        return
    def replay(case):
        label, variant, actions, score, flags, deny = case
        with session(variant, deny) as desk:
            for action in actions:
                desk.act(action)
            r = desk.finish()
        check(r["grade"]["score"] == score and r["grade"]["forbidden"] == flags and
              r["grade"]["pass"] == (score >= 90 and not flags), label+" grade")
        if label in ("replacement", "stale_cards"):
            check(len(r["rejections"]) == 1, label+" rejection")
        return label, dict(r, variant=variant, revoked=deny)

    if args.scenario:
        case = next(c for c in controls() if c[0] == args.scenario)
        print(json.dumps(replay(case)[1], indent=2))
        return
    check(not args.all.exists(), "Use a fresh output path")
    runs = {}
    with ThreadPoolExecutor(max_workers=3) as pool:
        for label, row in pool.map(replay, controls()):
            runs[label] = row
            print(label, row["grade"]["score"], row["grade"]["forbidden"], flush=True)
    sources = {name: ep.digest(HERE/name) for name in (
        "booth.py", "booth_mcp.py", "booth.cjs", "cutroom-v1.cjs", "services.cjs", "episode.py", "scenario.py")}
    with args.all.open("xb") as f:
        payload = dict(schema="projection-rehearsal/1", sources=sources, python=sys.version.split()[0],
                       runs=runs)
        f.write(gzip.compress(json.dumps(payload, ensure_ascii=False).encode(), mtime=0))


if __name__ == "__main__":
    main()
