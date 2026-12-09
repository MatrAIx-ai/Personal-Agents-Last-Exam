"""Consume one Vertex SSE response; return model parts and final provider usage."""
import json
from copy import deepcopy


class StreamError(RuntimeError):
    """Incomplete provider stream. Its outstanding cost reservation stays held."""


async def sse_objects(lines):
    fields = []
    async for line in lines:
        if line == "":
            if fields:
                data = "\n".join(fields)
                fields = []
                if data == "[DONE]":
                    return
                yield json.loads(data)
        elif line.startswith(":"):
            continue
        elif line == "data" or line.startswith("data:"):
            value = line.partition(":")[2]
            fields.append(value[1:] if value.startswith(" ") else value)
    if fields:
        data = "\n".join(fields)
        if data != "[DONE]":
            yield json.loads(data)


async def assemble(lines):
    # The API sends token deltas, final usage is cumulative. Keep each Part
    # verbatim, including opaque signature-only parts and IDs of parallel calls.
    parts, ids, models = [], [], set()
    terminal = None
    usage = None
    last_usage = last_content = -1
    index = 0
    partial_functions = False
    async for event in sse_objects(lines):
        index += 1
        if not isinstance(event, dict) or "error" in event:
            raise StreamError("Vertex returned an error event")
        if event.get("responseId") and (not ids or ids[-1] != event["responseId"]):
            ids.append(event["responseId"])
        if event.get("modelVersion"):
            models.add(event["modelVersion"])
        for candidate in event.get("candidates", []):
            if candidate.get("index", 0) != 0:
                raise StreamError("Unexpected extra candidate in single-candidate stream")
            content = candidate.get("content", {})
            if content and content.get("role", "model") != "model":
                raise StreamError("Unexpected role in model response stream")
            chunk_parts = content.get("parts", [])
            if chunk_parts:
                last_content = index
                if terminal:
                    raise StreamError("Received new content after the candidate terminated")
                if not isinstance(chunk_parts, list) or not all(
                    isinstance(p, dict) for p in chunk_parts
                ):
                    raise StreamError("Invalid Part list in stream")
                for part in chunk_parts:
                    function = part.get("functionCall", {})
                    if "partialArgs" in function or function.get("willContinue"):
                        partial_functions = True
                parts.extend(chunk_parts)
            if candidate.get("finishReason"):
                if terminal and terminal != candidate["finishReason"]:
                    raise StreamError("Conflicting terminal reasons in one response")
                terminal = candidate["finishReason"]
        if "usageMetadata" in event:
            usage = deepcopy(event["usageMetadata"])
            last_usage = index
    if not terminal or last_usage < last_content or not usage or len(models) != 1:
        raise StreamError(
            "Response ended without a finished candidate, final usage, or unique model ID"
        )
    # Fine-grained argument streaming is not requested. Never execute fragments.
    return {
        "responseId": ids[-1] if ids else None,
        "streamResponseIds": ids,
        "streamEvents": index,
        "modelVersion": models.pop(),
        "usageMetadata": usage,
        "partialFunctionArguments": partial_functions,
        "candidates": [{"content": {"role": "model", "parts": parts}, "finishReason": terminal}],
    }
