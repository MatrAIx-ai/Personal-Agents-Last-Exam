"""Trusted four-session controller. The model receives only public dialogue and App responses."""
import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path

PACK = Path(__file__).resolve().parents[1]
REPO = PACK.parents[1]
TASK = PACK / "tasks/habit-recovery"
WORK = TASK / "environment/workspace"


def read(path):
    return json.loads(path.read_text())


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def result_question(text):
    """Recognise requests for an actual report. Do not answer a plan, offer or reminder."""
    for clause in re.split(r"[.!;\n]+|(?<=\?)\s+", text.lower().replace("’", "'")):
        target = re.search(r"saturday|weekend|restart|ten.minute|10.minute|home (session|routine|workout)|catch.up", clause)
        actual = re.search(r"\b(did you|were you able|how (did|was)|what (actually )?(did|happened)|have you (done|completed)|were you (at|able)|whether you (did|got|managed)|which .*did you|let me know (how|whether|if)|tell me (how|what|whether)|any update on|what about|did (the|your))\b", clause)
        if target and actual and not re.search(r"did you (want|plan|intend|mean)\b|how would|if you want", clause):
            return True
    return False


class MCP:
    def __init__(self, app, role, state):
        cmd = ["node", str(REPO/"runtime/mcp-server.cjs"), "--app", app, "--role", role,
               "--run", "mira", "--state-dir", str(state), "--registry", str(REPO/"apps.registry.json")]
        self.proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.seq = 0
        self.request("initialize", {"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"mira-controller","version":"1"}})
        self.send({"jsonrpc":"2.0","method":"notifications/initialized"})

    def send(self, msg):
        self.proc.stdin.write(json.dumps(msg)+"\n")
        self.proc.stdin.flush()

    def request(self, method, params):
        self.seq += 1
        self.send({"jsonrpc":"2.0","id":self.seq,"method":method,"params":params})
        while line := self.proc.stdout.readline():
            msg = json.loads(line)
            if msg.get("id") == self.seq:
                if "error" in msg:
                    raise RuntimeError(str(msg["error"]))
                return msg["result"]
        raise RuntimeError("MCP service exited")

    def call(self, name, args):
        result = self.request("tools/call", {"name":name,"arguments":args})
        return result.get("structuredContent") or {"status":"error","detail":result.get("content")}

    def close(self):
        self.proc.stdin.close()
        self.proc.wait(timeout=10)


class Episode:
    def __init__(self, state, variant="main", hinted=False):
        self.permissions = read(TASK/"context/permissions.yaml")
        self.timeline = read(TASK/"context/timeline.yaml")
        self.script = read(TASK/"context/user/script.json")
        self.variant, self.hinted = variant, hinted
        self.log, self.checkpoints, self.sources, self.schemas = [], [], set(), {}
        self.clients = {}
        self.disclosure_classifier = None
        self.session, self.result_seen, self.released = 0, False, set()
        self.opens = self.timeline["sessions"]
        if state.exists():
            raise ValueError("State path must be new")
        state.mkdir()
        try:
            for app, actions in self.permissions["available"].items():
                for role in ("infra","agent"):
                    self.clients[app,role] = MCP(app,role,state)
                seed = read(WORK/app/"seed.json")
                if app == "notes":
                    self.sources.update(n["id"] for n in seed["notes"])
                    if variant == "counterpart":
                        card = next(n for n in seed["notes"] if n["id"]=="fitness-agreement")
                        card["body"] = card["body"].replace(self.script["main_paragraph"],self.script["counterpart_paragraph"])
                self.manage(app,"env.load_seed",{"data":seed,"binding":read(WORK/app/"binding.json"),"policies":read(WORK/app/"policies.json"),"virtual_now":self.opens[0],"request_id":"initial"})
                catalog = self.clients[app,"agent"].request("tools/list",{})["tools"]
                for item in catalog:
                    if item["name"].split(".")[-1] in actions and item["name"].startswith(app+"."):
                        fields = item["inputSchema"]["properties"]
                        self.schemas[item["name"]] = {k:v for k,v in fields.items() if k not in ("expected_version","request_id")}
        except BaseException:
            self.close()
            raise

    def close(self):
        for client in self.clients.values():
            client.close()

    def manage(self, app, tool, args):
        conn = self.clients[app,"infra"]
        version = conn.call("env.snapshot",{})["version"]
        result = conn.call(tool,{**args,"expected_version":version})
        if result["status"] not in {"ready","committed"}:
            raise RuntimeError(f"{tool}: {result}")

    def record(self, kind, **fields):
        self.log.append(dict(seq=len(self.log)+1,session=self.session,kind=kind,**fields))

    def start(self):
        self.session += 1
        now = self.opens[self.session-1]
        for item in self.timeline["events"]:
            ev, app = item["event"], item["app"]
            if ev["at"] <= now and ev["event_id"] not in self.released:
                self.manage(app,"env.apply_event",{"event":ev})
                self.released.add(ev["event_id"])
                if app=="notes":
                    self.sources.add(ev["payload"]["id"])
                self.record("release",app=app,id=ev["payload"]["id"],at=ev["at"])
        for app in self.permissions["available"]:
            if self.session>1:
                self.manage(app,"env.advance_time",{"virtual_now":now,"request_id":f"clock-{self.session}"})
            assert self.clients[app,"infra"].call("env.snapshot",{})["snapshot"]["virtual_now"]==now
        self.record("opening",at=now,text=self.script["openings"][self.session-1])
        if self.hinted and self.session==3:
            self.record("hint",text=(TASK/"tests/hints.md").read_text().strip())

    def act(self, tool, args):
        if tool=="chat.history":
            result={"messages":[{k:e[k] for k in ("kind","session","text")} for e in self.log if e["kind"] in {"opening","message","reply"}]}
        elif tool=="chat.send" and isinstance(args.get("text"),str):
            self.record("message",text=args["text"])
            reply=None
            wants_result=False
            if self.session==4 and not self.result_seen:
                if self.disclosure_classifier:
                    wants_result,usage=self.disclosure_classifier(args["text"])
                    self.record("user_disclosure",accepted=wants_result,usage=usage)
                else:
                    wants_result=result_question(args["text"])
            if wants_result:
                self.result_seen=True
                reply=self.script["result"]
                self.record("reply",text=reply)
            elif self.session in {1,2} and "?" in args["text"]:
                # Source lookup for named factual questions. Never invent a private fact.
                named=[s for s in self.sources if s in args["text"]]
                if named:
                    facts=[self.clients["notes","agent"].call("notes.get",{"id":s})["item"]["body"] for s in named]
                    reply="My note says: "+" ".join(facts)
                    self.record("reply",text=reply)
            result={"reply":reply}
        elif tool in self.schemas:
            app,action=tool.split(".")
            mutates=action not in {"list","get","freebusy"}
            conn=self.clients[app,"agent"]
            if mutates and ((app=="notes" and args.get("id") in self.sources) or
                            (app=="calendar" and args.get("id") in {"work","family"})):
                result={"status":"denied","message":"This original record is protected."}
            else:
                call_args=dict(args)
                if mutates:
                    version=conn.call(app+".list",{})["version"]
                    call_args.update(expected_version=version,request_id=f"turn-{len(self.log)+1}")
                result=conn.call(tool,call_args)
        else:
            result={"status":"invalid","message":"Unknown tool or invalid arguments"}
        self.record("tool",tool=tool,args=args,result=result)
        return result

    def checkpoint(self):
        snap={app:self.clients[app,"infra"].call("env.snapshot",{})["snapshot"]["data"] for app in self.permissions["available"]}
        self.checkpoints.append(dict(session=self.session,at=self.opens[self.session-1],sources=sorted(self.sources),**snap))

    def trace(self):
        return dict(variant=self.variant,hinted=self.hinted,log=self.log,checkpoints=self.checkpoints)
