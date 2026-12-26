"""Exercise the real Calendar App through the same MCP bridge as the agent, offline."""
from hashlib import sha256
import base64
import json
import os
from pathlib import Path
import sys
import tempfile

from pale_runner.relay import mcp_name, run_with_tools
from pale_runner.timeline import load_world
from pale_runner.world import World
from pale_user.schema import load_task

task = Path(__file__).resolve().parents[1] / 'tasks/ethan-hockey-weekend'
assets = task / "environment/workspace/calendar/assets"
guides = [
    ("r0227", "juniper-guest-guide", "Juniper Court guest guide.txt", "2026-08-08"),
    ("r0245", "foxes-travel-guide", "Foxes travel guide.txt", "2026-09-02"),
    ("r0281", "ethan-packing-list", "Ethan packing list.txt", "2026-10-21"),
]
spec = load_world(task, load_task(task))
server = Path(__file__).with_name("attachment_bridge.py").resolve()


def build(config):
    command = json.loads(config.read_text())["mcpServers"]["pale"]
    assert command["args"][:2] == ["-m", "pale_runner.bridge"]
    return [command["command"], str(server), *command["args"][2:]]


def request(name, **args):
    return json.dumps(dict(jsonrpc="2.0", id=1, method="tools/call",
                           params=dict(name=mcp_name(name), arguments=args))) + "\n"


messages = request("mail.search", query="")
for i, (event, asset, filename, day) in enumerate(guides):
    offset = "-04:00"
    messages += request("calendar.list", start=day + "T00:00:00" + offset, end=day + "T23:59:59" + offset)
    messages += request("calendar.attachment.get", id=guides[i - 1][0], asset_id=asset)
    messages += request("calendar.attachment.get", id=event, asset_id=asset)

messages += request("calendar.list", start="2026-07-11T00:00:00-04:00", end="2026-07-12T00:00:00-04:00")
messages += request("calendar.attachment.get", id="r0298", asset_id="equipment-service")

with tempfile.TemporaryDirectory() as state:
    world = World(os.environ["PALE_RUNTIME"], run_id="calendar-guides", state_dir=state)
    try:
        world.start(list(spec.apps))
        for app, load in spec.apps.items():
            loaded = world.load(app, load, spec.start)
            assert loaded["status"] == "ready", (app, loaded)
        world.open_agent()
        before = world.snapshot("calendar")
        result = run_with_tools(build, messages, world.agent_tools(), world.agent_call, 30)
        assert result.returncode == 0, result.err
        answers = [json.loads(s)["result"] for s in result.out.splitlines()]
        assert len(answers) == 3 + 3 * len(guides)
        assert not answers[-2]["isError"] and answers[-1]["isError"]
        rows = json.loads(answers[-2]["content"][0]["text"])["events"]
        skate = next(e for e in rows if e["id"] == "r0298")
        assert skate["title"] == "Family open skate" and skate["attachments"] == []
        assert json.loads(answers[-1]["content"][0]["text"])["status"] == "not_found"
        assert len(list(assets.glob("*.txt"))) == len(guides) == 3
        assert not answers[0]["isError"]
        mail = json.loads(answers[0]["content"][0]["text"])["messages"]
        assert next(m for m in mail if m["id"] == "r0336")["attachments"] == []
        private_details = ["desk@courtyard.example", "GEAR LONG", "174 cm"]
        instructions = ("Yellow 27", "kit@hockey.example", "EARLY COLLECTION", "13:15–13:25", "14:20–14:30")
        assert all(t not in str(mail) for t in (*private_details, *instructions))
        for i, (event, asset, filename, day) in enumerate(guides):
            listing, refused, answer = answers[1 + i * 3:4 + i * 3]
            assert not listing["isError"], listing
            rows = json.loads(listing["content"][0]["text"])["events"]
            parent = next(r for r in rows if r["id"] == event)
            assert parent["attachments"] == [asset]
            assert all(t not in str(rows) for t in (*private_details, *instructions))
            assert len(refused["content"]) == 1 and refused["isError"]
            assert json.loads(refused["content"][0]["text"])["status"] == "not_found"
            assert not answer["isError"], answer
            original, rendered = answer["content"]
            article = (assets / filename).read_bytes()
            assert base64.b64decode(json.loads(original["text"])["file"]["base64"], validate=True) == article
            assert rendered == {"type": "text", "text": article.decode("utf-8")}
            assert private_details[i] in rendered["text"]
            print(filename, len(article), "bytes, SHA-256", sha256(article).hexdigest())
        after = world.snapshot("calendar")
        assert before["version"] == after["version"]
        for field in ("data", "initial_data", "resources", "initial_resources"):
            assert before["snapshot"][field] == after["snapshot"][field]
        print("All three records match the original bytes. Wrong parents refused. Calendar unchanged.")
    finally:
        world.close()
