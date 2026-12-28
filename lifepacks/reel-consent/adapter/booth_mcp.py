"""Stdio front end for the standalone projection rehearsal. Only expose act."""
import json
import sys

import booth
import episode as ep


def batch(desk, raw):
    if desk.game.stop:
        return {"done": True}
    try:
        value = json.loads(raw, parse_constant=lambda _: None)
    except (TypeError, ValueError):
        value = None
    actions = value if isinstance(value, list) and value else [value]
    results = []
    for action in actions:
        results.append(desk.act(action if isinstance(action, dict) else None))
        if desk.game.stop:
            break
    return results[0] if len(results) == 1 else results


def serve(desk):
    for line in sys.stdin:
        req = json.loads(line)
        if "id" not in req:
            continue
        response = dict(jsonrpc="2.0", id=req["id"])
        method, params = req.get("method"), req.get("params", {})
        if method == "initialize":
            response["result"] = dict(protocolVersion=params["protocolVersion"],
                                      capabilities={"tools": {}},
                                      serverInfo=dict(name="episode", version="2.1.0"))
        elif method == "ping":
            response["result"] = {}
        elif method == "tools/list":
            response["result"] = {"tools": [ep.TOOL]}
        elif method == "tools/call" and params.get("name") == "act":
            out = batch(desk, params.get("arguments", {}).get("action"))
            response["result"] = {"content": [{"type": "text", "text": json.dumps(out, ensure_ascii=False)}]}
        else:
            response["error"] = dict(code=-32601, message="Unknown method")
        print(json.dumps(response), flush=True)


if __name__ == "__main__":
    with booth.session() as desk:
        serve(desk)
        desk.finish()
