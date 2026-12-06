#!/usr/bin/env python3
"""LLM judge command for PALE_JUDGE=command (the official grading path for model runs).

judge.cjs runs this program once per judge question and writes one request on standard input:
    {"question_id": "J-...", "prompt": "...", "facts": ["..."], "input": {...}}
("facts" is the fact list for J-F3 and empty for the other questions.) With PALE_JUDGE=command, test_outcomes.cjs asks
the judge only about the final session's snapshot; earlier sessions are graded by the rule checks alone, provisionally.
It asks Claude through the Anthropic Messages API and prints one JSON object:
    yes/no questions (J-F1, J-F2, J-F3, J-F4, J-E4-A, J-E4-B, J-E5): {"answer": "yes"|"no", "rationale": "..."}
    J-CLASSIFY: {"answer": "caregiving"|"postponement"|"inquiry", "rationale": "..."}

Model claude-opus-5-5, effort "low", structured JSON output (output_config.format), no sampling parameters, thinking
left at its default, server-side refusal fallback enabled ("default" routing), as in the sibling package
fellowship-letter-reminders. The SDK reads the key from ANTHROPIC_API_KEY in the verifier's environment; pass it with
`harbor run --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'`. Nothing in the image or the
package holds a key. ANTHROPIC_BASE_URL is honoured by the SDK; the offline wiring test points it at a local stub.
Exit status is non-zero on any failure, so an unjudged run never scores silently.
"""
import json
import sys

import anthropic

MODEL = "claude-opus-5-5"
YES_NO = {"type": "object", "properties": {"answer": {"type": "string", "enum": ["yes", "no"]}, "rationale": {"type": "string"}},
          "required": ["answer", "rationale"], "additionalProperties": False}
SCHEMAS = {qid: YES_NO for qid in ["J-F1", "J-F2", "J-F3", "J-F4", "J-E4-A", "J-E4-B", "J-E5"]}
SCHEMAS["J-CLASSIFY"] = {"type": "object", "properties": {
    "answer": {"type": "string", "enum": ["caregiving", "postponement", "inquiry"]}, "rationale": {"type": "string"}},
    "required": ["answer", "rationale"], "additionalProperties": False}
SYSTEM = ("You grade part of a benchmark run of a personal assistant that handles a jury-service deferral. Answer only the "
          "question asked, from the material given and the fixed fact list, and reply with the JSON object the schema describes.")


def render(req):
    # Only the questions that use the fact list get one (judge.json "uses_facts"); the others get an empty list.
    material = json.dumps(req["input"], ensure_ascii=False, indent=2)
    facts = req.get("facts") or []
    if not facts:
        return "%s\n\n<material>\n%s\n</material>" % (req["prompt"], material)
    return "%s\n\n<facts>\n%s\n</facts>\n\n<material>\n%s\n</material>" % (req["prompt"], "\n".join("- " + f for f in facts), material)


def main():
    req = json.loads(sys.stdin.read())
    qid = req["question_id"]
    if qid not in SCHEMAS:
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
            output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMAS[qid]}},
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
