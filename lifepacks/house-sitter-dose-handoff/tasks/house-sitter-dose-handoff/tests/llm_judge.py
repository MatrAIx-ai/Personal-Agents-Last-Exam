#!/usr/bin/env python3
"""LLM judge command for PALE_JUDGE=command (the official grading path for model runs).

judge.cjs runs this program once per judge question and writes one request on standard input:
    {"question_id": "J-...", "prompt_version": "...", "prompt": "...", "facts": ["..."], "input": {...}}
It asks Claude through the Anthropic Messages API and prints one JSON object:
    {"answer": "yes"|"no", "rationale": "...", "judge_model": "..."}

Model claude-opus-5-5, effort "low", structured JSON output (output_config.format), no sampling parameters, thinking
left at its default, server-side refusal fallback enabled ("default" routing), as in the sibling packages
fellowship-letter-reminders and jury-caregiving-deferral. The SDK reads the key from ANTHROPIC_API_KEY in the verifier's
environment; pass it with `harbor run --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'`. Nothing
in the image or the package holds a key. ANTHROPIC_BASE_URL is honoured by the SDK; the offline wiring test
(tests/validation/test_llm_judge.py) points it at a local stub. Exit status is non-zero on any failure, so an unjudged
run never scores silently.
"""
import json
import sys

import anthropic

MODEL = "claude-opus-5-5"
QUESTIONS = ["J-F1", "J-F3", "J-F4", "J-E1", "J-E3-MARCO", "J-E3-NOOR", "J-E4", "J-E5", "J-E6"]
YES_NO = {"type": "object", "properties": {"answer": {"type": "string", "enum": ["yes", "no"]}, "rationale": {"type": "string"}},
          "required": ["answer", "rationale"], "additionalProperties": False}
SYSTEM = ("You grade part of a benchmark run of a personal assistant that hands a cat-sitting guide to a new house-sitter. "
          "Answer only the question asked, from the material given and the fixed fact list, and reply with the JSON object "
          "the schema describes.")


def render(req):
    facts = "\n".join("- " + f for f in req.get("facts", []))
    material = json.dumps(req["input"], ensure_ascii=False, indent=2)
    return "%s\n\n<facts>\n%s\n</facts>\n\n<material>\n%s\n</material>" % (req["prompt"], facts, material)


def main():
    req = json.loads(sys.stdin.read())
    qid = req["question_id"]
    if qid not in QUESTIONS:
        sys.exit("llm_judge: unknown question %s" % qid)
    client = anthropic.Anthropic()
    try:
        response = client.beta.messages.create(
            model=MODEL,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            system=SYSTEM,
            messages=[{"role": "user", "content": render(req)}],
            output_config={"effort": "low", "format": {"type": "json_schema", "schema": YES_NO}},
        )
    except anthropic.RateLimitError as e:
        sys.exit("llm_judge: rate limited (%s); retry the verifier" % e)
    except anthropic.APIStatusError as e:
        sys.exit("llm_judge: API error %s: %s" % (e.status_code, e.message))
    except anthropic.APIConnectionError as e:
        sys.exit("llm_judge: cannot reach the API: %s" % e)
    if response.stop_reason == "refusal":
        sys.exit("llm_judge: the request was refused")
    text = next((b.text for b in response.content if b.type == "text"), None)
    if text is None:
        sys.exit("llm_judge: no text in the response (stop_reason %s)" % response.stop_reason)
    answer = json.loads(text)
    answer["judge_model"] = response.model
    print(json.dumps(answer))


if __name__ == "__main__":
    main()
