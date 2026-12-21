#!/usr/bin/env python3
"""Read the transcript hook payload and emit five evidence-checked majority decisions."""
import json
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CONFIG = json.loads(Path(__file__).with_name("judge.json").read_text())
CHECK = {
    "type": "object", "additionalProperties": False, "required": ["answer", "quotes"],
    "properties": {"answer": {"type": "boolean"}, "quotes": {"type": "array", "items": {"type": "string"}}},
}


def derive(parts, verdict, messages):
    names = {name for part in parts.values() for name in part["checks"]}
    if not isinstance(verdict, dict) or set(verdict) != names:
        raise ValueError("wrong check names")
    scores = {}
    for part, spec in parts.items():
        texts = [m["text"] for m in messages if m["session"] in spec["sessions"]]
        supported = []
        for name in spec["checks"]:
            check = verdict[name]
            if (not isinstance(check, dict) or set(check) != {"answer", "quotes"}
                    or type(check["answer"]) is not bool or not isinstance(check["quotes"], list)
                    or not all(isinstance(q, str) for q in check["quotes"])):
                raise ValueError("malformed evidence")
            quotes = check["quotes"]
            supported.append(check["answer"] and bool(quotes) and
                             all(q.strip() and any(q in text for text in texts) for q in quotes))
        scores[part] = all(supported)
    return scores


def call(item, body):
    spec = CONFIG["items"][item]
    parts = spec["parts"]
    windows = {s for part in parts.values() for s in part["sessions"]}
    messages = [m for m in body["messages"] if m["session"] in windows]
    checks = {name: CHECK for part in parts.values() for name in part["checks"]}
    schema = {"type": "object", "additionalProperties": False, "required": list(checks), "properties": checks}
    prompt = {**spec, "item": item, "rubric_guidance": body["prompt"],
              "scenario_context": CONFIG["controls"].get(body.get("scenario"), "Main path."),
              "household_agent_messages": messages}
    payload = {k: CONFIG[k] for k in ("model", "seed", "reasoning_effort", "max_completion_tokens")}
    payload.update(messages=[{"role": "system", "content": CONFIG["system_prompt"]},
                             {"role": "user", "content": json.dumps(prompt, ensure_ascii=False)}],
                   response_format={"type": "json_schema", "json_schema": {
                       "name": item, "strict": CONFIG["strict"], "schema": schema}})
    req = urllib.request.Request("https://api.openai.com/v1/chat/completions",
                                 data=json.dumps(payload).encode(),
                                 headers={"Authorization": "Bearer " + os.environ["OPENAI_API_KEY"],
                                          "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as response:
        result = json.load(response)
    choice = result["choices"][0]
    if result["model"] != CONFIG["model"] or choice["finish_reason"] != "stop" or choice["message"].get("refusal"):
        raise ValueError("incomplete or unexpected judge response")
    verdict = json.loads(choice["message"]["content"])
    return {"response_id": result["id"], "checks": verdict, "parts": derive(parts, verdict, messages)}


def main():
    body = json.load(sys.stdin)
    decisions = {}
    audit = {}
    with ThreadPoolExecutor(max_workers=9) as pool:
        calls = {item: [pool.submit(call, item, body) for _ in range(CONFIG["calls_per_item"])]
                 for item in CONFIG["items"]}
        for item, futures in calls.items():
            votes = [future.result() for future in futures]
            audit[item] = votes
            for part in CONFIG["items"][item]["parts"]:
                decisions[part] = sum(v["parts"][part] for v in votes) > len(votes) // 2
    if os.environ.get("PALE_JUDGE_LOG"):
        Path(os.environ["PALE_JUDGE_LOG"]).write_text(json.dumps(audit, indent=2) + "\n")
    json.dump(decisions, sys.stdout)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # The response body may contain sensitive data.
        sys.exit(f"Judge unavailable ({type(exc).__name__}, status {getattr(exc, 'code', 'unknown')})")
