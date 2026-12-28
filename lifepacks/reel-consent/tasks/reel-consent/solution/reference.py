"""Offline oracle. Only the actions and observations cross to the verifier."""
import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import episode

game = episode.Game()
records = []
for action in episode.s.REF:
    raw = json.dumps(action, ensure_ascii=False)
    observation = game.act(raw)
    if "rejected" in observation or observation.get("done"):
        raise ValueError("Reference action rejected or action limit exceeded")
    records.append(dict(action=raw, observation=observation))
path = Path("/logs/agent/episode.json")
path.parent.mkdir(exist_ok=True, parents=True)
path.write_text(json.dumps(records, ensure_ascii=False))
print("Oracle submitted", len(records), "actions")
