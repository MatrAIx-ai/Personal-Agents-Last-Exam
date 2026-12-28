import json
import subprocess
from pathlib import Path
from operate import run_visit

def invoke(*args):
    return json.loads(subprocess.check_output(["pottery", *args]))

class PublicDesk:
    def __init__(self):
        self.stage = invoke("status")["stage"]

    def call(self, name, args):
        return invoke("call", name, json.dumps(args))

world = PublicDesk()
config = Path(__file__).with_name("route.json")
route = json.loads(config.read_text()) if config.exists() else {"method": "reference"}
if route["method"] == "trace":
    session = route["sessions"][world.stage]
    if invoke("tools") != session["functions"]:
        raise ValueError("The tool catalog changed")
    for entry in session["calls"]:
        reply = world.call(entry["name"], entry["arguments"])
        if reply != entry["result"]:
            raise ValueError("Public tool response changed: " + entry["name"])
    if world.call("job_status", {}) != session["checkpoint"]:
        raise ValueError("The session checkpoint changed")
else:
    run_visit(world, alternative=route["method"] == "alternate-reference")
