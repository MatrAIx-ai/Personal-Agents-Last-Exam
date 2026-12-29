#!/usr/bin/env python3
"""Live judge adapter. Sends the pinned prompt and the extract to an OpenAI-compatible chat endpoint.

Set PALE_JUDGE_BASE_URL and PALE_JUDGE_API_KEY. The model comes from pin.json. The request omits temperature to use the model's default.
A different PALE_JUDGE_MODEL is refused.
The endpoint receives the prompt as the system message and the extract as the user message.
Stdout is the model's JSON object.
"""
import json
import os
import sys
import urllib.request
from pathlib import Path

PIN = json.loads((Path(__file__).resolve().parent / "pin.json").read_text())

def main():
    payload = json.loads(sys.stdin.read() or "{}")
    base = os.environ.get("PALE_JUDGE_BASE_URL", "").rstrip("/")
    key = os.environ.get("PALE_JUDGE_API_KEY", "")
    model = PIN["model"]
    temperature = PIN.get("temperature")
    if temperature != "default":
        print(json.dumps({"error": "judge pin must use the default temperature"}))
        return 1
    requested = os.environ.get("PALE_JUDGE_MODEL", "")
    if requested and requested != model:
        print(json.dumps({"error": "model does not match the pin"}))
        return 1
    if payload.get("model") and payload.get("model") != model:
        print(json.dumps({"error": "model does not match the pin"}))
        return 1
    if payload.get("temperature") is not None and payload.get("temperature") != temperature:
        print(json.dumps({"error": "temperature does not match the pin"}))
        return 1
    if not base or not key:
        print(json.dumps({"error": "live judge endpoint is not configured"}))
        return 1
    body = {
        "model": model,
        "messages": [
            {"role": "system", "content": payload.get("prompt") or ""},
            {"role": "user", "content": json.dumps(payload.get("extract") or {}, ensure_ascii=False)},
        ],
    }
    request = urllib.request.Request(
        base + "/chat/completions",
        data=json.dumps(body).encode("utf-8"),
        headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        parsed = json.loads(response.read().decode("utf-8"))
    content = parsed["choices"][0]["message"]["content"]
    start = content.find("{")
    end = content.rfind("}")
    if start < 0 or end < start:
        print(content)
        return 1
    json.dump(json.loads(content[start:end + 1]), sys.stdout)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
