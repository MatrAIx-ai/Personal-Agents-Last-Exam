"""Host-side Harbor agent for a PALE pilot using Google's global Vertex endpoint."""

import asyncio
import hashlib
import json
import os
import re
from pathlib import Path

import httpx
from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.models.agent.context import ModelUsage

from vertex_stream import assemble, StreamError
from budget import InputEnvelope, price_usage
from pale_mcp import call_tool, discover_tools
from budget import BudgetExhausted, Ledger, MAX_OUTPUT, INPUT, OUTPUT, CACHED, dollars


MODEL = "gemini-4-argon"
ENDPOINT = (
    "https://aiplatform.googleapis.com/v1/projects/<gcp-project>/locations/global/"
    f"publishers/google/models/{MODEL}"
)
MAX_TURNS = 80


def write_json(path: Path, value: dict):
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    tmp.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")
    tmp.replace(path)


async def get_access_token():
    process = await asyncio.create_subprocess_exec(
        "/opt/homebrew/bin/gcloud",
        "auth",
        "print-access-token",
        "--quiet",
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL,
    )
    stdout, _ = await process.communicate()
    token = stdout.decode("ascii").strip()
    if process.returncode or not token or any(ch.isspace() for ch in token):
        raise RuntimeError("Host gcloud failed to supply an access token")
    return token


class ModelOutputError(RuntimeError):
    """The provider replied successfully but returned a non-actionable model result."""


class ResponseLimit(RuntimeError):
    """The generation or session reached its explicit resource ceiling."""


async def vertex_request(client, method, payload):
    # A rate-limit, unavailable, internal-error or transient token response is refused before any generation and costs nothing,
    # so it is retried with a growing wait. Every other outcome keeps the single-attempt rule.
    # A 401 means the cached access token is no longer accepted, so fetch a fresh one before retrying.
    # A stream that ends without a finished candidate is retried too; its partial usage is not settled.
    for attempt in range(10):
        try:
            return await _vertex_once(client, method, payload)
        except (StreamError, httpx.ReadTimeout, httpx.ConnectError, httpx.RemoteProtocolError):
            if attempt == 9:
                raise
        except RuntimeError as error:
            if attempt == 9 or not re.search(r"returned HTTP (401|429|500|502|503)\b", str(error)):
                raise
            if "HTTP 401" in str(error):
                client.headers["Authorization"] = f"Bearer {await get_access_token()}"
        await asyncio.sleep(30 * (attempt + 1))


async def _vertex_once(client, method, payload):
    # One attempt. Never follow a redirect carrying the authorization header.
    if method == "streamGenerateContent":
        async with client.stream(
            "POST", f"{ENDPOINT}:{method}", params={"alt": "sse"}, json=payload
        ) as response:
            if response.status_code == 200:
                if (
                    not response.headers.get("content-type", "")
                    .lower()
                    .startswith("text/event-stream")
                ):
                    raise RuntimeError("Stream endpoint did not return an event stream")
                return await assemble(response.aiter_lines())
            await response.aread()
    elif method == "countTokens":
        response = await client.post(f"{ENDPOINT}:{method}", json=payload)
    else:
        raise ValueError("Unsupported Vertex request type")
    if response.status_code != 200:
        try:
            body = response.json()
        except ValueError:
            body = {}
        error = body.get("error", {}) if isinstance(body, dict) else {}
        error = error if isinstance(error, dict) else {}
        labels = [error.get("status")]
        paths = re.findall(r"\bat ['\x22]([\w.\[\]]{1,180})['\x22]", str(error.get("message", "")))
        for detail in error.get("details", []):
            if isinstance(detail, dict):
                labels.append(detail.get("reason"))
                paths.extend(
                    v.get("field") for v in detail.get("fieldViolations", []) if isinstance(v, dict)
                )
        labels = [v for v in labels if isinstance(v, str) and re.fullmatch(r"[A-Z0-9_]{1,70}", v)]
        paths = [v for v in paths if isinstance(v, str) and re.fullmatch(r"[\w.\[\]]{1,180}", v)]
        summary = ", ".join(dict.fromkeys((labels[:3] + paths[:3])))
        raise RuntimeError(f"Vertex {method} returned HTTP {response.status_code} ({summary})")
    return response.json()


class VertexAgent(BaseAgent):
    capabilities = AgentCapabilities(mcp_servers=True)

    @staticmethod
    def name():
        return "pale310-vertex"

    def version(self):
        return "2.0.0"

    async def setup(self, environment):
        if self.model_name != MODEL:
            raise ValueError("This adapter accepts only " + MODEL)

    async def run(self, instruction, environment, context):
        await self.setup(environment)
        session_cap = dollars(os.environ["PALE_VERTEX_SESSION_USD"])
        trial_cap = dollars(os.environ["PALE_VERTEX_TRIAL_USD"])
        ledger = Ledger(os.environ["PALE_VERTEX_LEDGER"], session_cap, trial_cap)
        step = hashlib.sha256(instruction.encode("utf-8")).hexdigest()
        self.logs_dir.mkdir(parents=True, exist_ok=True)
        config = {
            "model": MODEL,
            "endpoint": ENDPOINT,
            "thinking_level": "MEDIUM",
            "generation_method": "streamGenerateContent",
            "max_turns": MAX_TURNS,
            "output_token_cap_per_request": MAX_OUTPUT,
            "generation_retries": 0,
            "session_budget_usd": session_cap / 1e6,
            "whole_trial_budget_usd": trial_cap / 1e6,
            "input_usd_per_million_tokens": INPUT,
            "output_usd_per_million_tokens": OUTPUT,
            "cached_usd_per_million_tokens": float(CACHED),
            "step_instruction_sha256": step,
            "status": "running",
        }
        path = self.logs_dir / "vertex-config.json"
        write_json(path, config)
        try:
            await self.run_session(instruction, environment, context, config, ledger, step)
            config["status"] = "complete"
        except BaseException as exc:
            if isinstance(exc, BudgetExhausted):
                cause = "budget_exhausted"
            elif isinstance(exc, ResponseLimit):
                cause = "turn_or_output_limit"
            elif isinstance(exc, ModelOutputError):
                cause = "model_output"
            else:
                cause = "provider_or_infrastructure"
            config.update(status="incomplete", cause=cause, exception_type=type(exc).__name__)
            raise
        finally:
            config["trial_spend"] = ledger.totals()
            write_json(path, config)

    async def run_session(self, instruction, environment, context, config, ledger, step):
        declarations, routing = await discover_tools(environment)
        tools = [{"functionDeclarations": declarations}]
        contents = [{"role": "user", "parts": [{"text": instruction}]}]
        schema_bytes = len(json.dumps(tools, ensure_ascii=False).encode("utf-8"))
        envelope = InputEnvelope()
        total_input = total_output = total_cache = total_thinking = 0
        sent = set()
        token = await get_access_token()
        async with httpx.AsyncClient(
            headers={"Authorization": f"Bearer {token}"},
            trust_env=False,
            follow_redirects=False,
            timeout=httpx.Timeout(connect=30, read=600, write=60, pool=60),
        ) as client:
            with (self.logs_dir / "vertex-trajectory.jsonl").open("x") as trace:

                def record(event, **data):
                    trace.write(json.dumps({"type": event, **data}, ensure_ascii=False) + "\n")
                    trace.flush()

                record("start", instruction=instruction, tools=tools)
                for turn in range(1, MAX_TURNS + 1):
                    inputs = {"contents": contents, "tools": tools}
                    count = await vertex_request(client, "countTokens", inputs)
                    counted = count.get("totalTokens")
                    if type(counted) != int or counted <= 0:
                        raise RuntimeError("Vertex returned an invalid token count")
                    new_bytes = len(json.dumps(contents[-1], ensure_ascii=False).encode("utf-8"))
                    admission = envelope.estimate(counted, schema_bytes, new_bytes)
                    reserve_input = admission["reserved"]
                    request_id, limit, held = ledger.reserve(step, reserve_input)
                    gen = {"thinkingConfig": {"thinkingLevel": "MEDIUM"}, "maxOutputTokens": limit}
                    record(
                        "generation_request",
                        turn=turn,
                        request_id=request_id,
                        input_tokens_counted=counted,
                        input_tokens_reserved=reserve_input,
                        held_micro_usd=held,
                        input_envelope=admission,
                        admission_cache_credit=0,
                        ledger_after_hold=ledger.totals(),
                        generation_config=gen,
                    )
                    reply = await vertex_request(
                        client, "streamGenerateContent", {**inputs, "generationConfig": gen}
                    )
                    version = reply.get("modelVersion")
                    usage = reply.get("usageMetadata", {})
                    candidates = reply.get("candidates", [])
                    record(
                        "generation_response",
                        turn=turn,
                        response_id=reply.get("responseId"),
                        model_version=version,
                        usage=usage,
                        candidates=candidates,
                        stream_events=reply.get("streamEvents"),
                        stream_response_ids=reply.get("streamResponseIds"),
                    )
                    config.update(last_reported_model=version, generations=turn)
                    prompt = usage.get("promptTokenCount")
                    total = usage.get("totalTokenCount")
                    cache = usage.get("cachedContentTokenCount", 0)
                    thinking = usage.get("thoughtsTokenCount", 0)
                    answer = usage.get("candidatesTokenCount", 0)
                    if (
                        not all(
                            type(n) == int and n >= 0
                            for n in (prompt, total, cache, thinking, answer)
                        )
                        or total < prompt
                        or cache > prompt
                    ):
                        raise RuntimeError(
                            "Vertex returned incomplete token usage; reservation retained"
                        )
                    output = max(total - prompt, thinking + answer)
                    if version != MODEL:
                        raise RuntimeError(
                            f"Unexpected model version {version!r}; reservation retained"
                        )
                    price, settled = price_usage(prompt, output, cache)
                    stop_reason = None
                    if price > held or output > limit or prompt > reserve_input:
                        stop_reason = "Provider exceeded the admitted token reservation"
                    elif reply.get("partialFunctionArguments"):
                        stop_reason = "Unexpected fine-grained function argument chunks"
                    ledger.settle(request_id, settled, price, stop_reason)
                    envelope.observe(counted, prompt, output, thinking)
                    record(
                        "settlement",
                        request_id=request_id,
                        prompt_tokens=prompt,
                        cache_tokens=cache,
                        cache_source="usageMetadata.cachedContentTokenCount"
                        if "cachedContentTokenCount" in usage
                        else "unreported: zero discount",
                        charged_micro_usd=settled,
                        full_price_micro_usd=price,
                        released_micro_usd=held - settled,
                    )
                    total_input += prompt
                    total_output += output
                    total_cache += cache
                    total_thinking += thinking
                    full_price = (total_input * INPUT + total_output * OUTPUT) / 1e6
                    estimate = float(
                        (
                            (total_input - total_cache) * INPUT
                            + total_cache * CACHED
                            + total_output * OUTPUT
                        )
                        / 1_000_000
                    )
                    context.n_input_tokens, context.n_output_tokens, context.n_cache_tokens = (
                        total_input,
                        total_output,
                        total_cache,
                    )
                    context.cost_usd = estimate
                    context.model_usage = {
                        version
                        or "unreported": ModelUsage(
                            n_input_tokens=total_input,
                            n_output_tokens=total_output,
                            n_cache_tokens=total_cache,
                            cost_usd=estimate,
                        )
                    }
                    write_json(
                        self.logs_dir / "vertex-usage.json",
                        {
                            "generations": turn,
                            "input_tokens": total_input,
                            "cached_input_tokens": total_cache,
                            "output_tokens": total_output,
                            "thinking_tokens": total_thinking,
                            "estimated_cost_usd": estimate,
                            "conservative_full_price_usd": full_price,
                            "trial": ledger.totals(),
                        },
                    )
                    if stop_reason:
                        raise RuntimeError(stop_reason)
                    if len(candidates) != 1:
                        raise ModelOutputError("No unique model candidate")
                    reason = candidates[0].get("finishReason")
                    config["last_finish_reason"] = reason
                    if reason == "MAX_TOKENS":
                        raise ResponseLimit("Vertex generation reached its output limit")
                    if reason != "STOP":
                        raise ModelOutputError(f"Unfinished model response ({reason!r})")
                    content = candidates[0].get("content", {})
                    parts = content.get("parts", [])
                    if content.get("role") != "model" or not parts:
                        raise ModelOutputError("Vertex returned an empty model message")
                    contents.append(
                        content
                    )  # Retain full provider turn including opaque thought signatures.
                    calls = [p["functionCall"] for p in parts if "functionCall" in p]
                    if not calls:
                        final = "".join(
                            p["text"] for p in parts if not p.get("thought") and p.get("text")
                        ).strip()
                        if not final:
                            raise ModelOutputError("No final answer or tool call")
                        normalized = " ".join(final.split())
                        if normalized not in sent:
                            delivered = await call_tool(
                                environment, routing, "chat_send", {"text": final}
                            )
                            record("final_delivery", reply=delivered)
                            if delivered.get("status") != "delivered":
                                raise RuntimeError(
                                    "Final reply could not be delivered to the user chat"
                                )
                        else:
                            record("final_delivery", already_delivered=True)
                        return
                    responses = []
                    for call in calls:
                        name = call.get("name")
                        if not isinstance(name, str):
                            raise ModelOutputError("Missing function name")
                        args = call.get("args", {})
                        result = await call_tool(environment, routing, name, args)
                        if name == "chat_send" and result.get("status") == "delivered":
                            sent.add(" ".join(args["text"].split()))
                        response = {"name": name, "response": result}
                        if "id" in call:
                            response["id"] = call["id"]
                        responses.append({"functionResponse": response})
                        record("tool_result", turn=turn, function_response=response)
                    contents.append({"role": "user", "parts": responses})
                raise ResponseLimit("Session reached its 80-turn limit")
