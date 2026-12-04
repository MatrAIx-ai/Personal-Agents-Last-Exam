"""Retry an unanswered gateway request before any assistant message or App action is committed."""
import asyncio
import math
from email.utils import parsedate_to_datetime
from datetime import datetime, timezone

from litellm import APIConnectionError, Timeout, acompletion

DELAYS = (2, 5, 12)
TRANSIENT = {408, 500, 502, 503, 504}

def retry_delay(error, attempt):
    status = getattr(error, "status_code", None)
    if status != 429:
        return DELAYS[attempt] if status in TRANSIENT or isinstance(error, (APIConnectionError, Timeout)) else None
    payload = getattr(error, "body", None) or {}
    detail = payload.get("error", payload) if isinstance(payload, dict) else {}
    code = detail.get("code") if isinstance(detail, dict) else None
    text = (str(error) + " " + str(code)).lower()
    if any(s in text for s in ("insufficient_quota", "billing_hard_limit", "quota exhausted", "balance insufficient", "insufficient balance", "credit balance", "余额不足")):
        return None
    delay = (30, 60, 120)[attempt]
    response = getattr(error, "response", None)
    headers = getattr(response, "headers", {})
    ceiling = headers.get("retry-after")
    if ceiling is not None:
        try:
            delay = max(delay, math.ceil(float(ceiling)))
        except (TypeError, ValueError, OverflowError):
            try:
                end = parsedate_to_datetime(ceiling)
                delay = max(delay, math.ceil((end - datetime.now(timezone.utc)).total_seconds()))
            except (TypeError, ValueError, OverflowError):
                pass
    return delay

async def gateway_completion(log, **options):
    expected = options["model"].removeprefix("openai/")
    for index in range(len(DELAYS) + 1):
        try:
            response = await acompletion(timeout=120, **options)
        except Exception as error:
            status = getattr(error, "status_code", None)
            delay = retry_delay(error, index) if index < len(DELAYS) else None
            log({"event":"provider_error", "utc":datetime.now(timezone.utc).isoformat(),
                 "attempt":index + 1, "http_status":status if isinstance(status, int) else None,
                 "exception":type(error).__name__, "history_messages":len(options["messages"]),
                 "retry_scheduled":delay is not None, "retry_after_seconds":delay})
            if delay is None:
                raise RuntimeError(f"Provider request failed after {index + 1} attempt(s): {type(error).__name__} (HTTP {status}).") from None
            await asyncio.sleep(delay)
            continue
        if response.model != expected or not response.choices or response.choices[0].message is None:
            raise RuntimeError("Gateway response missing or model identifier differs from the frozen roster.")
        log({"event":"provider_response", "utc":datetime.now(timezone.utc).isoformat(),
             "attempt":index + 1, "history_messages":len(options["messages"]), "model":response.model})
        return response
