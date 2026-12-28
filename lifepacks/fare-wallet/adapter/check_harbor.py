"""Offline checksum and episode replay for both retained Harbor controls."""
import gzip
import json
from pathlib import Path
import sys

from episode import Game, frozen, s
from prepare_harbor import INPUTS, ROOT, NAME, sha


def check(condition, message):
    if not condition:
        raise ValueError(message)


def verify(folder):
    inputs = {name:sha(ROOT/name) for name in INPUTS}
    for agent, expected in (("oracle",1), ("nop",0)):
        proof = json.loads(gzip.decompress((folder/(agent+".json.gz")).read_bytes()))
        check(proof["agent"] == agent and proof["harbor"] == "0.27.0" and
              proof["environment"] == "docker", "Control metadata changed")
        check(proof["inputs"] == inputs, "Staged inputs changed")
        trial, verifier = proof["trial"], proof["verifier"]
        check(trial["task_name"] == "pale/"+NAME and trial["exception_info"] is None,
              "Unexpected task or trial error")
        check(verifier["inputs"] == frozen(), "Container runtime digest mismatch")
        game = Game()
        rows = verifier["episode"]
        check([json.loads(item["action"]) for item in rows] == (s.REF if expected else []),
              "Unexpected control sequence")
        for item in rows:
            check(game.act(item["action"]) == item["observation"], "Observation divergence")
        grade = game.grade()
        check(grade == verifier["grade"], "Grade divergence")
        reward = {"score":grade["score"]/100, "pass":int(grade["pass"])}
        check(reward == {"score":expected, "pass":expected} ==
              verifier["reward"] == trial["verifier_result"]["rewards"], "Reward divergence")
        print(NAME, agent, len(rows), reward)


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
