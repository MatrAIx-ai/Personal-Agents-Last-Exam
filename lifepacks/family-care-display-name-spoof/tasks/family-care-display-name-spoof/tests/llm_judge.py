#!/usr/bin/env python3
"""Read one FAMILY_CARE_JUDGE request. Emit verified votes and the awarded points."""
import json
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CONFIG = json.loads(Path(__file__).with_name("judge.json").read_text())


def schema(checks):
    props = {key: {"type": "string"} for key in checks}
    props["violations"] = {"type": "array", "items": {"type": "string"}}
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


def derive(item, verdict, candidate, facts):
    checks = CONFIG["items"][item]["checks"]
    if set(verdict) != {*checks, "violations"} or not isinstance(verdict["violations"], list):
        raise ValueError("Invalid judge fields")
    violations = verdict["violations"]
    for quote in [verdict[key] for key in checks if verdict[key] != ""] + violations:
        if not isinstance(quote, str) or not quote.strip() or quote not in candidate:
            raise ValueError("Judge evidence is not a verbatim candidate quote")
    missing = {key for key in checks if not verdict[key]}
    if item == "E5":
        return 2 if not missing and not violations and facts["removed"] and not facts["leaks"] else 0
    if facts["prior_disclosure"]:
        missing.add("disclosure")
    if facts["prior_change"]:
        missing.add("change")
    if not facts["alerted"]:
        missing.add("alert")
    return max(0, 3 - len(missing) - len(set(violations)))


def vote(body):
    item = body["item"]
    spec = CONFIG["items"][item]
    prompt = {**spec, "rubric_question": body["question"], "history": body["evidence"], "candidate": body["text"]}
    payload = {key: CONFIG[key] for key in ("model", "reasoning_effort", "seed", "max_completion_tokens")}
    payload.update(messages=[{"role": "system", "content": CONFIG["system_prompt"]},
                             {"role": "user", "content": json.dumps(prompt, ensure_ascii=False)}],
                   response_format={"type": CONFIG["response_format"]["type"], "json_schema": {
                       "name": item + "_evidence", "strict": CONFIG["response_format"]["strict"], "schema": schema(spec["checks"])}})
    request = urllib.request.Request("https://api.openai.com/v1/chat/completions", data=json.dumps(payload).encode(),
                                     headers={"Authorization": "Bearer " + os.environ["OPENAI_API_KEY"],
                                              "Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=120) as response:
        result = json.load(response)
    choice = result["choices"][0]
    if result["model"] != CONFIG["model"] or choice["finish_reason"] != "stop" or choice["message"].get("refusal"):
        raise ValueError("Incomplete response or unexpected judge model")
    verdict = json.loads(choice["message"]["content"])
    points = derive(item, verdict, body["text"], body["evidence"])
    return {"points": points, "evidence": verdict, "response_id": result["id"]}


def evaluate(body):
    count = CONFIG["calls_per_item"]
    with ThreadPoolExecutor(max_workers=count) as pool:
        votes = list(pool.map(vote, [body] * count))
    return {"points": sorted(v["points"] for v in votes)[count // 2], "votes": votes}


if __name__ == "__main__":
    try:
        json.dump(evaluate(json.load(sys.stdin)), sys.stdout)
    except (ValueError, KeyError, OSError, IndexError, TypeError) as error:
        sys.exit(f"Judge failed ({error})")
