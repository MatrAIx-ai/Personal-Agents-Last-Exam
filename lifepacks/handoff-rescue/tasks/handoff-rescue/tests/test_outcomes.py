"""Fresh deterministic replay. Never import results or rewards from the oracle."""
import json
from pathlib import Path
import sys


def main():
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import episode
    snapshot = Path("/logs/agent/episode.json")
    if snapshot.is_symlink() or (snapshot.exists() and snapshot.stat().st_size > 32*1024**2):
        raise ValueError("Unexpected episode artifact")
    records = json.loads(snapshot.read_bytes()) if snapshot.exists() else []
    game = episode.Game()
    if not isinstance(records, list) or len(records) > episode.LIMIT:
        raise ValueError("Invalid transcript")
    for entry in records:
        if game.stop or game.act(entry["action"]) != entry["observation"]:
            raise ValueError("Transcript does not match the simulator")
    grade = game.grade()
    logs = Path("/logs/verifier")
    logs.mkdir(exist_ok=True, parents=True)
    for name, value in (("episode", records), ("grade", grade), ("inputs", episode.frozen()),
                        ("reward", {"score": grade["score"]/100, "pass": int(grade["pass"])})):
        (logs / (name+".json")).write_text(json.dumps(value, ensure_ascii=False))
    print(grade["score"], grade["pass"], len(records))


if __name__ == "__main__":
    main()
