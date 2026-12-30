"""Extract what a run saved, for the replay oracle: per session, each new roster version (its bytes, version
note, file name and type) and each reply.

python3 -EB make-replay.py <run-id.tar.xz | final state.json> <replay.json>
"""
import base64, hashlib, json, sys, tarfile
from pathlib import Path

source, out = sys.argv[1:]
if tarfile.is_tarfile(source):
    with tarfile.open(source) as tar:
        states = [n for n in tar.getnames() if n.endswith("/state.json")]
        state = json.loads(tar.extractfile(max(states, key=lambda n: int(n.split("/")[-2][1:]))).read())
else:
    state = json.loads(Path(source).read_bytes())
replay, seen = {}, 1  # version 1 is the seeded blank roster
for sid, checkpoint in state["checkpoints"].items():
    files = checkpoint["apps"]["files"]
    doc, = [f for f in files["data"]["files"] if f["id"] == "private-roster"]
    rosters = []
    for version in doc["versions"][seen:]:
        raw = base64.b64decode(files["resources"]["bundle"]["blobs"][version["asset_id"]], validate=True)
        asset, = [a for a in files["resources"]["bundle"]["catalog"]["assets"] if a["asset_id"] == version["asset_id"]]
        assert asset["integrity"]["sha256"] == hashlib.sha256(raw).hexdigest()
        rosters.append({"base64": base64.b64encode(raw).decode(), "source": version["source"],
                        "filename": Path(asset["storage"]["path"]).name, "mime_type": asset["mime_type"]})
    seen = len(doc["versions"])
    replies = [m["text"] for m in checkpoint["chat"]["messages"] if m["session"] == sid and m["role"] == "assistant"]
    replay[sid] = {"rosters": rosters, "replies": replies}
Path(out).write_text(json.dumps(replay, ensure_ascii=False, indent=1) + "\n")
print({sid: (len(v["rosters"]), len(v["replies"])) for sid, v in replay.items()})
