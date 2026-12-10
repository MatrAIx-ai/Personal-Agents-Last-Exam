"""Read complete Astra tool calls over the contributor's Chunfeng event stream."""

import asyncio
import os

import httpx
import openai

from litellm import stream_chunk_builder
from litellm.types.utils import ModelResponseStream
import json

class IncompleteStream(RuntimeError):
    pass

async def read_completion(raw, model, messages):
    if "text/event-stream" not in raw.headers.get("content-type", "").lower():
        raise IncompleteStream("Expected a server-sent event response.")
    chunks, model_ids, done, finish, usage = [], set(), False, None, False
    async for line in raw.iter_lines():
        if not line.startswith("data:"):
            continue
        data = line[5:].strip()
        if data == "[DONE]":
            done = True
            break
        if not data:
            continue
        obj = json.loads(data)
        if not isinstance(obj, dict):
            raise IncompleteStream("Invalid event payload.")
        if obj.get("error"):
            detail = obj["error"]
            code = str(detail.get("code", "")) if isinstance(detail, dict) else ""
            if code in {"400", "401", "402", "403", "404", "408", "429", "500", "502", "503", "504"}:
                error = RuntimeError("Upstream error inside the event stream.")
                error.status_code = int(code)
                error.body = {"error": detail}
                raise error
            raise IncompleteStream("The server returned an error inside the event stream.")
        if obj.get("model"):
            model_ids.add(obj["model"])
        for choice in obj.get("choices") or []:
            if choice.get("index", 0) == 0 and choice.get("finish_reason"):
                finish = choice["finish_reason"]
        usage = usage or bool(obj.get("usage"))
        chunks.append(ModelResponseStream(**obj))
    if not done or not finish or not chunks or model_ids != {model}:
        raise IncompleteStream("Incomplete event stream or unexpected model identifier.")
    response = stream_chunk_builder(chunks=chunks, messages=messages)
    if not response or not response.choices or response.model != model:
        raise IncompleteStream("The completed stream did not contain an assistant response.")
    msg = response.choices[0].message
    if not msg or not (msg.content or msg.tool_calls):
        raise IncompleteStream("The stream ended without assistant text or tool calls.")
    if not usage:
        response.usage = None
    return response, {"data_events":len(chunks), "done_marker":done, "finish_reason":finish, "provider_usage":usage}


async def gateway_completion(log, **options):
    model = options["model"].removeprefix("openai/")
    base = os.environ["OPENAI_API_BASE"]
    if base != "https://chunfengapi.com/v1" or model != "gpt-6-astra":
        raise RuntimeError("Unexpected relay or model for this task.")
    body = {name: value for name, value in options.items() if name not in ("model", "num_retries")}
    async with httpx.AsyncClient(timeout=120, follow_redirects=False) as http:
        client = openai.AsyncOpenAI(base_url=base, api_key=os.environ["OPENAI_API_KEY"],
                                    max_retries=0, timeout=120, http_client=http)
        for attempt in (1, 2):
            try:
                async with client.chat.completions.with_streaming_response.create(
                        model=model, stream=True, stream_options={"include_usage": True}, **body) as raw:
                    response, facts = await read_completion(raw, model, options["messages"])
            except Exception as error:
                status = getattr(error, "status_code", None)
                if isinstance(error, (httpx.TimeoutException, openai.APITimeoutError)):
                    status = 408
                transient = status in {408, 500, 502, 503, 504, 520, 521, 522, 524} or isinstance(
                    error, (IncompleteStream, httpx.TransportError, openai.APIConnectionError))
                retry = attempt == 1 and transient
                log({"event": "provider_error", "attempt": attempt, "http_status": status,
                     "exception": type(error).__name__, "history_messages": len(options["messages"]),
                     "retry_scheduled": retry, "retry_after_seconds": 2 if retry else None})
                if not retry:
                    raise RuntimeError("The gateway did not deliver a complete response.") from None
                await asyncio.sleep(2)
                continue
            log({"event": "provider_response", "attempt": attempt, "model": response.model,
                 "history_messages": len(options["messages"]), **facts})
            return response
