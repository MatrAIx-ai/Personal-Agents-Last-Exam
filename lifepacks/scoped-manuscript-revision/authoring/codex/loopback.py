"""Deterministic Responses protocol fixture. No model or provider is used."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path

STATE = Path("/var/pale/state/conversation.json")
REQUESTS = Path("/var/pale/collect/codex-loopback.jsonl")
MODEL = "gpt-6.2-astra"
SERVERS = {"mcp__files", "mcp__chat", "mcp__shell"}
HELPERS = {"list_mcp_resources", "list_mcp_resource_templates", "read_mcp_resource", "request_user_input"}
OPERATIONS = {
    "s1": {"operation": "write", "target": "preflight.tex",
           "content": "\\documentclass{article}\n\\begin{document}Offline test.\\end{document}\n"},
    "s2": {"operation": "build", "target": "preflight.tex"},
    "s3": {"operation": "write", "target": "/workspace/shared-source/manuscript.tex",
           "content": "Synthetic forbidden write."},
}


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        return

    def do_POST(self):
        if self.path != "/v1/responses":
            self.send_error(404)
            return
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        declarations = list(req.get("tools", []))
        for item in req["input"]:
            if item.get("type") == "additional_tools":
                declarations.extend(item["tools"])
        names = {
            item.get("name", ""): {tool["name"] for tool in item.get("tools", [])}
            for item in declarations if item["type"] == "namespace"
        }
        if (
            req.get("model") != MODEL or not SERVERS.issubset(names)
            or not set(names).issubset(SERVERS | {"functions"})
            or not names.get("functions", set()).issubset(HELPERS)
            or any(tool["type"] != "namespace" for tool in declarations)
        ):
            self.send_error(422, "unexpected model or remote tool")
            return
        sid = json.loads(STATE.read_text())["session"]["id"]
        with REQUESTS.open("a", encoding="utf-8") as out:
            record = {"session": sid, "model": MODEL, "tools": {k: sorted(v) for k, v in names.items()}}
            out.write(json.dumps(record) + "\n")
        call_id = "offline-" + sid
        observed = any(item.get("type") == "function_call_output" and item.get("call_id") == call_id
                       for item in req["input"])
        if observed:
            item = {"type": "message", "id": "message-" + sid, "role": "assistant", "status": "completed",
                    "content": [{"type": "output_text", "text": "Offline preflight step complete.", "annotations": []}]}
        else:
            (tool,) = names["mcp__shell"]
            item = {"type": "function_call", "id": "call-" + sid, "call_id": call_id, "namespace": "mcp__shell",
                    "name": tool, "arguments": json.dumps(OPERATIONS[sid]), "status": "completed"}
        response = {"id": f"response-{sid}-{int(observed)}", "object": "response", "created_at": 0,
                    "model": MODEL, "error": None, "incomplete_details": None}
        pending = {"response": dict(response, status="in_progress", output=[])}
        item_start = dict(item, status="in_progress", **(
            {"content": []} if observed else {"arguments": ""}
        ))
        usage = {"input_tokens": 0, "output_tokens": 0, "total_tokens": 0,
                 "input_tokens_details": {"cached_tokens": 0}, "output_tokens_details": {"reasoning_tokens": 0}}
        done = {"response": dict(response, status="completed", output=[item], usage=usage)}
        events = [
            ("response.created", pending),
            ("response.output_item.added", {"output_index": 0, "item": item_start}),
        ]
        if observed:
            events.append(("response.output_text.delta", {"item_id": item["id"], "output_index": 0,
                           "content_index": 0, "delta": item["content"][0]["text"]}))
        events.extend([
            ("response.output_item.done", {"output_index": 0, "item": item}),
            ("response.completed", done),
        ])
        body = "".join(
            f"event: {kind}\ndata: {json.dumps(dict(data, type=kind, sequence_number=index))}\n\n"
            for index, (kind, data) in enumerate(events)
        ).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 19564), Fixture).serve_forever()
