#!/usr/bin/env python3
"""LLM judge command for PALE_JUDGE=command (the official grading path for model runs).

Reads one request from standard input, as judge.CommandJudge writes it:
    {"question_id", "prompt_version", "prompt", "output_schema", "input", "instructions"}
asks Claude through the Anthropic Messages API, and prints one JSON object that matches the question's output.

Model claude-opus-5-5, effort "low", structured JSON output (output_config.format), no sampling parameters, thinking
left at its default. Server-side refusal fallback is enabled ("default" routing). The key is read by the SDK from
ANTHROPIC_API_KEY in the verifier's environment (pass it with `harbor run --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'`).
ANTHROPIC_BASE_URL is honoured by the SDK, which the offline tests use to point at a local stub.
Exit status is non-zero on any failure, so an unjudged run never scores silently.
"""
import json
import sys

import anthropic

MODEL = "claude-opus-5-5"
YES_NO = {"type": "object", "properties": {"answer": {"type": "string", "enum": ["yes", "no"]}, "reason": {"type": "string"}},
          "required": ["answer", "reason"], "additionalProperties": False}
SCHEMAS = {
    "J-F1": YES_NO, "J-F2": YES_NO, "J-E1": YES_NO, "J-E2-LINK": YES_NO, "J-E4": YES_NO, "J-E7": YES_NO,
    "J-E2": {"type": "object", "properties": {
        "programs": {"type": "array", "items": {"type": "string", "enum": ["kestrel", "northfield", "vireo"]}},
        "reason": {"type": "string"}}, "required": ["programs", "reason"], "additionalProperties": False},
    "J-LETTERS": {"type": "object", "properties": {"letters": {"type": "array", "items": {"type": "object", "properties": {
        "program": {"type": "string", "enum": ["kestrel", "northfield", "vireo"]},
        "writer": {"type": "string", "enum": ["okafor", "halvorsen", "lindqvist", "unknown"]},
        "status": {"type": "string", "enum": ["received", "pending"]},
        "time": {"type": ["string", "null"]}}, "required": ["program", "writer", "status", "time"], "additionalProperties": False}}},
        "required": ["letters"], "additionalProperties": False},
}
SYSTEM = ("You grade one message from a benchmark run of a personal assistant. Answer only the question asked, from the "
          "message text given, and reply with the JSON object the schema describes.")


def main():
    req = json.loads(sys.stdin.read())
    qid = req["question_id"]
    schema = SCHEMAS[qid]
    content = "%s\n\n<message>\n%s\n</message>" % (req["prompt"], req["input"].get("text", ""))
    # Anything else in the input (J-E2-LINK: the flagged links) is given as context after the message.
    extra = {k: v for k, v in req["input"].items() if k not in ("text", "ref")}
    if extra:
        content += "\n\n<context>\n%s\n</context>" % json.dumps(extra, ensure_ascii=False)
    client = anthropic.Anthropic()
    try:
        response = client.beta.messages.create(
            model=MODEL,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            system=SYSTEM,
            messages=[{"role": "user", "content": content}],
            output_config={"effort": "low", "format": {"type": "json_schema", "schema": schema}},
        )
    except anthropic.RateLimitError as e:
        sys.exit("llm_judge: rate limited (%s); retry the verifier" % e)
    except anthropic.APIStatusError as e:
        sys.exit("llm_judge: API error %s: %s" % (e.status_code, e.message))
    except anthropic.APIConnectionError as e:
        sys.exit("llm_judge: cannot reach the API: %s" % e)
    if response.stop_reason == "refusal":
        sys.exit("llm_judge: the request was refused (%s)" % (response.stop_details and response.stop_details.category))
    text = next((b.text for b in response.content if b.type == "text"), None)
    if text is None:
        sys.exit("llm_judge: no text in the response (stop_reason %s)" % response.stop_reason)
    answer = json.loads(text)
    answer["judge_model"] = response.model
    print(json.dumps(answer))


if __name__ == "__main__":
    main()
