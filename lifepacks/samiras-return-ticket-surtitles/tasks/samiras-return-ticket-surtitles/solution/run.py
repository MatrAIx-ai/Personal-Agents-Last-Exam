import json
import subprocess
from pathlib import Path
from operate import practice, setup_cast

def invoke(*args):
    return json.loads(subprocess.check_output(["surtitles", *args]))

class PublicDesk:
    def __init__(self):
        self.room = invoke("status")["room"]

    def call(self, name, args):
        return invoke("call", name, json.dumps(args))

world = PublicDesk()
config = Path(__file__).with_name("route.json")
route = json.loads(config.read_text()) if config.exists() else {"method": "recorded"}
if route["method"] == "trace":
    session = route["sessions"][world.room]
    if invoke("tools") != session["functions"]:
        raise ValueError("The tool catalog changed")
    for entry in session["calls"]:
        reply = world.call(entry["name"], entry["arguments"])
        if reply != entry["result"]:
            raise ValueError("Public tool response changed: " + entry["name"])
    if world.call("job_status", {}) != session["checkpoint"]:
        raise ValueError("The session checkpoint changed")
else:
    manual = route["method"] == "handwired"
    setup_cast(world, manual)
    practice(world, manual)
    result = world.call("play_to_room", {"output": "audience wall only"})
    if "error" in result:
        raise ValueError(result)
