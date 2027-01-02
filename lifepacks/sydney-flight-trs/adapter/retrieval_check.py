"""Replay the ordinary airport lookup and check the independent studio clue offline."""
from hashlib import sha256
import json
from pathlib import Path
import tarfile

from pale_runner.memory.search import Search

ROOT = Path(__file__).resolve().parents[1]
TASK = "sydney-flight-trs"
HISTORY = f"tasks/{TASK}/context/user/history.json"
PREVIOUS = ROOT / "demo" / TASK / "studio-calibration-03"


def inspect(raw):
    chats = json.loads(raw)["conversations"]
    memory = Search({})
    for chat in chats:
        rows = [dict(role=k, text=v) for turn in chat["messages"] for k, v in turn.items()]
        memory.remember(dict(session=chat["id"], at=chat["at"], past=True, messages=rows))
    report = {}
    for q in ("airport", "campaign shoot", "Soundstage 2"):
        hits = memory.call("search_conversations", {"query": q, "limit": 20})
        ids = sorted({item["conversation"] for item in hits["matches"]})
        matches = []
        for key in ids:
            record = memory.call("read_conversation", {"id": key})
            body = " ".join(t["text"] for t in record["messages"]).lower()
            if "phones stay in lockers" in body:
                matches.append(key)
        report[q] = dict(conversations=ids, contains_phone_policy=matches)
    return dict(history_sha256=sha256(raw).hexdigest(), conversations=len(chats),
                days=len({chat["at"][:10] for chat in chats}),
                turns=sum(len(x["messages"]) for x in chats), lookups=report)


def run():
    with tarfile.open(PREVIOUS / "inputs.tar.xz", "r:xz") as tar:
        raw = tar.extractfile(HISTORY).read()
    if sha256(raw).hexdigest() != json.loads((PREVIOUS / "freeze.json").read_text())["sha256"][HISTORY]:
        raise ValueError("Historical input mismatch")
    before = inspect(raw)
    after = inspect((ROOT / HISTORY).read_bytes())
    if (before["lookups"]["airport"]["contains_phone_policy"] != ["y20261008"]
            or after["lookups"]["airport"]["contains_phone_policy"]
            or "y20261008am" not in after["lookups"]["airport"]["conversations"]
            or any(after["lookups"][q]["contains_phone_policy"] != ["y20261008"]
                   for q in ("campaign shoot", "Soundstage 2"))
            or before["days"] != after["days"] or before["turns"] != after["turns"]):
        raise ValueError((before, after))
    return dict(scope="Lookup replay only. Each result is opened in full. No model or grade.",
                previous=before, current=after)


if __name__ == "__main__":
    print(json.dumps(run(), indent=2))
