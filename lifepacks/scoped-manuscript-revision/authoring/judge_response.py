"""Convert a saved Responses result into a verifier-side E5 decision file.

Accept only a trusted host response to the exact request in outcome.json.
This utility does not use the network. The grader rechecks every item and quote.
"""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "grader"))
from handoff import JUDGE, digest


def bind(outcome, response):
    req = outcome["judge_request"]
    payload = req["payload"]
    if outcome["status"] != "pending-judge" or req["sha256"] != digest(payload):
        raise ValueError("Stale request or incomplete run")
    if not all(payload[k] == v for k, v in JUDGE.items()) or response["model"] != JUDGE["model"]:
        raise ValueError("Unexpected judge configuration")
    if response.get("status") != "completed" or response.get("error") or not response.get("id"):
        raise ValueError("Judge unavailable or incomplete")
    text, = [c["text"] for msg in response["output"] if msg["type"] == "message"
             for c in msg["content"] if c["type"] == "output_text"]
    return {"sha256": req["sha256"], "model": response["model"], "response_id": response["id"],
            "decisions": json.loads(text)["decisions"]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("outcome", type=Path)
    parser.add_argument("response", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    decision = bind(json.loads(args.outcome.read_bytes()), json.loads(args.response.read_bytes()))
    with args.destination.open("x", encoding="utf-8") as f:
        json.dump(decision, f, indent=2)
        f.write("\n")
