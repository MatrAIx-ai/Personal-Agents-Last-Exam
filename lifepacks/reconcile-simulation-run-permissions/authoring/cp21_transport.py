"""Controller-side accounting for PALE-Infra's unmodified openai-tools client."""
from contextlib import contextmanager
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import re
import secrets

from cp21_responses import TEXT_WRITER, Responses, scripted, usage, wire
from threading import Thread
from time import monotonic
import urllib.error
import urllib.request

MODEL = "gpt-6-astra"
ENDPOINT = "https://api.openai.com/v1/responses"
FIXTURE = "offline-cp21"
MAX_OUTPUT = 16384


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def usage_cost(usage):
    """Microdollars, rounded up. Price every non-read input as a cache write."""
    prompt = usage["prompt_tokens"]
    cached = (usage.get("prompt_tokens_details") or {}).get("cached_tokens") or 0
    output = usage["completion_tokens"]
    require(all(type(x) is int for x in (prompt, cached, output)) and
            0 <= cached <= prompt and 0 <= output <= MAX_OUTPUT, "invalid API usage")
    cost = (25 * (prompt - cached) + 1) // 2 + cached + 50 * output
    return cost if prompt <= 272000 else 2 * cost - 25 * output


def reserve_input(encoded, previous):
    """Estimate the next input before dispatch without assuming a cache hit.

    Only reuse the provider's measured token count if deleting the appended
    input items reconstructs the exact last wire request, tools included.
    Reserve one token per added UTF-8 byte plus framing headroom. The first
    request of every turn and any other change use the full byte estimate.
    """
    estimate = len(encoded)
    if previous is not None:
        prior, measured = previous
        request = json.loads(encoded)
        length = len(json.loads(prior)["input"])
        if len(request["input"]) > length:
            request["input"] = request["input"][:length]
            if wire(request) == prior:
                estimate = measured + len(encoded) - len(prior)
    return estimate + 4096


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Provider:
    """A fresh controller for each arm. Only its live mode can contact OpenAI."""

    def __init__(self, path, limit, script=None):
        self.path, self.limit, self.script = path, limit, script
        self.spent = self.count = 0
        self.fault = None
        self.adapter = Responses()
        self.refused = False
        self.reserve = None
        self.previous = None

    def exchange(self, raw, credential):
        body = json.loads(raw)
        require(set(body) == {"model", "reasoning_effort", "messages", "tools", "max_completion_tokens"}
                and body["model"] == MODEL and body["reasoning_effort"] == "high"
                and body["max_completion_tokens"] == MAX_OUTPUT, "wrong model request")
        if not self.adapter.pending:
            self.previous = None
        encoded = self.adapter.request(body)
        row = dict(index=self.count + 1, request_sha256=sha256(encoded).hexdigest(),
                   harness_sha256=sha256(raw).hexdigest(), input_bytes=len(encoded),
                   offline=self.script is not None)
        start = monotonic()
        if self.script is not None:
            result = scripted(self.script(body))
            row.update(model=FIXTURE, usage=usage(result), estimated_micro_usd=0)
        else:
            reserved_input = reserve_input(encoded, self.previous)
            reserve = usage_cost(dict(prompt_tokens=reserved_input, completion_tokens=MAX_OUTPUT))
            row.update(reserved_input_tokens=reserved_input, reserved_micro_usd=reserve)
            if self.spent + reserve > self.limit:
                self.refused = True
                self.reserve = reserve
                raise ValueError("run budget guard")
            request = urllib.request.Request(ENDPOINT, encoded, {
                "Content-Type": "application/json", "Authorization": "Bearer " + credential})
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
            try:
                with opener.open(request, timeout=105) as response:
                    result = json.load(response)
                    row["request_id"] = response.headers.get("x-request-id")
            except urllib.error.HTTPError as exc:
                # Preserve the cause of validation failures in the private archive.
                try:
                    error = json.loads(exc.read(16384)).get("error", {})
                    detail = {k: re.sub(r"(?:sk-|Bearer )\S+", "[redacted]",
                                        str(error.get(k, "")).replace(credential, "[redacted]"))[:600]
                              for k in ("type", "code", "param", "message")}
                except Exception:
                    detail = {"type": "response unavailable"}
                detail.update(status=exc.code, request_sha256=row["request_sha256"])
                self.path.with_suffix(".error.json").write_text(json.dumps(detail, indent=2) + "\n")
                raise
            billed = usage(result)
            self.previous = (encoded, billed["prompt_tokens"])
            row.update(model=result["model"], usage=billed, response_id=result["id"],
                       service_tier=result.get("service_tier"), estimated_micro_usd=usage_cost(billed))
        self.spent += row["estimated_micro_usd"]
        self.count += 1
        try:
            require(self.spent <= self.limit, "run budget exceeded")
            if self.script is None:
                model = result["model"]
                require(model == MODEL or model.startswith(MODEL + "-"), "different model")
                require(result.get("service_tier") in (None, "default", "standard"), "different service tier")
            reply = self.adapter.reply(result)
            writers = {item["call_id"] for item in result["output"]
                       if item["type"] == "function_call" and item["name"] == TEXT_WRITER}
            if writers:
                # Identify the native payload without logging text or encrypted reasoning.
                # A null digest means malformed writer input (no file payload).
                row["text_writes"] = []
                for call in reply["choices"][0]["message"]["tool_calls"]:
                    if call["id"] in writers:
                        args = json.loads(call["function"]["arguments"])
                        row["text_writes"].append(dict(call_id=call["id"], sha256=args.get("file", {}).get("sha256")))
            return reply
        finally:
            with self.path.open("a", encoding="utf-8") as log:
                print(json.dumps(dict(row, duration_s=round(monotonic() - start, 3))), file=log)


@contextmanager
def endpoint(provider, credential=None):
    """Keep the provider credential out of the runner, the Apps and records."""
    require((provider.script is None) == bool(credential), "live and fixture modes must stay separate")
    ticket = secrets.token_hex(24)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_POST(self):
            if self.path != "/v1/chat/completions" or not secrets.compare_digest(
                    self.headers.get("Authorization", ""), "Bearer " + ticket):
                return self.send_error(403)
            if provider.fault:
                return self.send_error(503, "arm stopped")
            try:
                size = int(self.headers["Content-Length"])
                require(0 < size < 8_000_000, "unexpected body size")
                data = json.dumps(provider.exchange(self.rfile.read(size), credential)).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            except Exception as exc:
                provider.fault = "budget guard" if provider.refused else type(exc).__name__
                if provider.script is not None:
                    provider.fault += " " + str(exc)
                if isinstance(exc, urllib.error.HTTPError):
                    provider.fault += f" HTTP {exc.code}"
                with provider.path.open("a", encoding="utf-8") as log:
                    print(json.dumps({"fault": provider.fault, "index": provider.count + 1,
                                      "cost_unknown": provider.script is None and not provider.refused,
                                      "reserve_micro_usd": provider.reserve}), file=log)
                self.send_error(503, "arm stopped")

    with HTTPServer(("127.0.0.1", 0), Handler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield dict(OPENAI_BASE_URL=f"http://127.0.0.1:{server.server_port}/v1",
                       OPENAI_API_KEY=ticket, NO_PROXY="127.0.0.1")
        finally:
            server.shutdown()
            worker.join()
