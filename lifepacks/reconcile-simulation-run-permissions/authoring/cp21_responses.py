"""Responses wire adapter for the pinned PALE openai-tools client.

One controller belongs to one trial. Carry provider output items only within a
single harness turn. Only the harness can execute tools and supply their results.
"""
import json


def check(ok, why):
    if not ok:
        raise ValueError(why)


def wire(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()


def usage(result):
    u = result["usage"]
    return dict(prompt_tokens=u["input_tokens"], completion_tokens=u["output_tokens"],
                prompt_tokens_details=u.get("input_tokens_details") or {},
                completion_tokens_details=u.get("output_tokens_details") or {})


def scripted(reply):
    """Encode the deterministic test answer at the same boundary as an API reply."""
    msg = reply["choices"][0]["message"]
    items = []
    if msg.get("content"):
        items.append(dict(type="message", role="assistant",
                          content=[dict(type="output_text", text=msg["content"])]))
    for call in msg.get("tool_calls", []):
        items.append(dict(type="function_call", call_id=call["id"], **call["function"]))
    return dict(status="completed", output=items, model=reply["model"],
                usage=dict(input_tokens=0, output_tokens=0))


class Responses:
    def __init__(self):
        self.history = []
        self.items = []
        self.pending = []

    def request(self, body):
        messages = body["messages"]
        check([m["role"] for m in messages[:2]] == ["system", "user"], "invalid opening")
        if not self.pending:
            check(len(messages) == 2, "unexpected history at start")
            self.history = messages[:]
            self.items = messages[:]
        else:
            n = len(self.history)
            check(messages[:n] == self.history, "changed turn history")
            results = messages[n:]
            check([(r["role"], r["tool_call_id"]) for r in results] ==
                  [("tool", cid) for cid in self.pending], "missing or reordered tool results")
            self.items.extend(dict(type="function_call_output", call_id=r["tool_call_id"],
                                   output=r["content"]) for r in results)
            self.history = messages[:]
            self.pending = []
        tools = []
        for t in body["tools"]:
            check(t["type"] == "function" and set(t["function"]) ==
                  {"name", "description", "parameters"}, "unexpected tool definition")
            # Preserve optional fields and the original function schema.
            tools.append(dict(type="function", strict=False, **t["function"]))
        return wire(dict(model=body["model"], input=self.items, tools=tools,
                         store=False, service_tier="default", include=["reasoning.encrypted_content"],
                         reasoning={"effort": body["reasoning_effort"]},
                         max_output_tokens=body["max_completion_tokens"]))

    def reply(self, result):
        check(result["status"] == "completed", "incomplete response")
        calls, text = [], []
        for item in result["output"]:
            kind = item["type"]
            if kind == "function_call":
                check(item.get("status", "completed") == "completed", "incomplete tool call")
                calls.append(dict(id=item["call_id"], type="function",
                                  function=dict(name=item["name"], arguments=item["arguments"])))
            elif kind == "message":
                check(item["role"] == "assistant", "unexpected speaker")
                for part in item["content"]:
                    check(part["type"] == "output_text", "refusal or unknown content")
                    text.append(part["text"])
            else:
                check(kind == "reasoning", "out-of-scope provider action")
        msg = dict(role="assistant", content="".join(text) or None)
        check(calls or text, "empty response")
        if calls:
            msg["tool_calls"] = calls
            self.pending = [call["id"] for call in calls]
            check(len(set(self.pending)) == len(calls), "duplicate call ID")
            self.history.append(msg)
            self.items.extend(result["output"])
        else:
            self.history, self.items, self.pending = [], [], []
        return dict(model=result["model"], usage=usage(result),
                    choices=[dict(message=msg, finish_reason="tool_calls" if calls else "stop")])
