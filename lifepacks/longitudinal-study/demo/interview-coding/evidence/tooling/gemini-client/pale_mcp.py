"""Expose the PALE agent's advertised MCP tools to Vertex function calling."""

import base64
import hashlib
import json
import re
import shlex


SERVERS = ("mail", "calendar", "files", "chat")


async def _rpc(environment, server, method, params):
    if server not in SERVERS:
        raise ValueError("Unknown MCP server")
    messages = [
        {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2025-11-25",
                "capabilities": {},
                "clientInfo": {"name": "vertex-agent", "version": "1"},
            },
        },
        {"jsonrpc": "2.0", "method": "notifications/initialized"},
        {"jsonrpc": "2.0", "id": 2, "method": method, "params": params},
    ]
    payload = "\n".join(json.dumps(m, separators=(",", ":"), allow_nan=False) for m in messages)
    # Fixed printf format: the quoted JSON goes only to the selected server's stdin.
    command = "printf '%s\\n' " + shlex.quote(payload) + " | pale-mcp " + server
    result = await environment.exec(command=command, user="agent", timeout_sec=45)
    if result.return_code:
        raise RuntimeError(
            f"{server} MCP process exited {result.return_code}: {result.stderr or ''}"
        )
    responses = []
    for line in (result.stdout or "").splitlines():
        if not line.strip() or re.fullmatch(r"sudo: unable to resolve host [\w.-]+: (?:Temporary failure in name resolution|Name or service not known)",line.strip()):
            continue
        message = json.loads(line)
        if not isinstance(message,dict) or message.get("jsonrpc") != "2.0":
            raise RuntimeError(f"{server} returned a non-MCP response")
        responses.append(message)
    replies = {m["id"]: m for m in responses if "id" in m}
    if "result" not in replies.get(1, {}) or 2 not in replies:
        raise RuntimeError(
            f"{server} MCP handshake or response missing: {replies.get(1, {}).get('error')}"
        )
    return replies[2]


async def discover_tools(environment):
    declarations, routing = [], {}
    for server in SERVERS:
        reply = await _rpc(environment, server, "tools/list", {})
        if "error" in reply:
            raise RuntimeError(f"{server} tools/list failed: {reply['error']}")
        for tool in reply["result"]["tools"]:
            original = tool["name"]
            name = original.replace(".", "_")
            schema = provider_schema(tool["inputSchema"])
            if schema.get("type") != "object" or name in routing:
                raise ValueError(f"Unsupported tool declaration for {original}")
            declarations.append(
                {"name": name, "description": tool["description"], "parametersJsonSchema": schema,}
            )
            routing[name] = (server, original)
    if routing.get("files_put") == ("files", "files.put"):
        original = next(d["parametersJsonSchema"] for d in declarations if d["name"] == "files_put")
        props = original["properties"]
        declarations.append(
            {
                "name": "files_put_text",
                "description": "Save UTF-8 text through files.put with identical App version and permission checks. The client encodes the text and computes its SHA-256.",
                "parametersJsonSchema": {
                    "type": "object",
                    "properties": {
                        **{
                            k: props[k]
                            for k in ("id", "parent_id", "expected_version", "request_id")
                        },
                        "filename": props["file"]["properties"]["filename"],
                        "mime_type": {
                            "type": "string",
                            "enum": ["text/plain", "text/calendar", "application/json"],
                        },
                        "text": {"type": "string"},
                    },
                    "required": ["expected_version", "request_id", "filename", "mime_type", "text"],
                    "additionalProperties": False,
                },
            }
        )
        routing["files_put_text"] = ("files", "files.put")
    return declarations, routing


async def call_tool(environment, routing, name, args):
    if name not in routing or not isinstance(args, dict):
        return {
            "isError": True,
            "status": "invalid",
            "message": "Unknown function or invalid arguments",
        }
    server, original = routing[name]
    if name == "files_put_text":
        try:
            args = text_put_args(args)
        except (ValueError, TypeError, UnicodeError) as exc:
            return {"isError": True, "status": "invalid", "message": str(exc)}
    reply = await _rpc(environment, server, "tools/call", {"name": original, "arguments": args})
    if "error" in reply:
        return {"isError": True, "error": reply["error"]}
    result = reply["result"]
    output = result.get("structuredContent")
    if not isinstance(output, dict):
        output = {"content": result.get("content", [])}
    if result.get("isError"):
        output = {**output, "isError": True}
    if original == "files.read" and not result.get("isError"):
        expose_text(output)
    return output


def provider_schema(schema):
    """Make homogeneous string enums explicit for Vertex without changing App validation."""
    if isinstance(schema, list):
        return [provider_schema(item) for item in schema]
    if not isinstance(schema, dict):
        return schema
    result = {key: provider_schema(value) for key, value in schema.items()}
    enum = result.get("enum")
    if isinstance(enum, list) and enum and all(isinstance(item, str) for item in enum):
        result.setdefault("type", "string")
    return result


def text_put_args(args):
    required = {"expected_version", "request_id", "filename", "mime_type", "text"}
    if not required <= args.keys() or args.keys() - required - {"id", "parent_id"}:
        raise ValueError("Unexpected or missing text-file arguments")
    if args["mime_type"] not in {
        "text/plain",
        "text/calendar",
        "application/json",
    } or not isinstance(args["text"], str):
        raise ValueError("Expected UTF-8 text and a supported text MIME type")
    raw = args["text"].encode("utf-8")
    return {
        **{k: args[k] for k in ("expected_version", "request_id", "id", "parent_id") if k in args},
        "file": {
            "filename": args["filename"],
            "mime_type": args["mime_type"],
            "base64": base64.b64encode(raw).decode("ascii"),
            "sha256": hashlib.sha256(raw).hexdigest(),
        },
    }


def expose_text(output):
    file = output.get("file")
    if not isinstance(file, dict) or file.get("mime_type") not in {
        "text/plain",
        "application/json",
        "text/calendar",
    }:
        return
    raw = base64.b64decode(file["base64"], validate=True)
    if hashlib.sha256(raw).hexdigest() != file.get("sha256"):
        raise RuntimeError("Files returned a byte payload inconsistent with its digest")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return
    output["file"] = {k: v for k, v in file.items() if k != "base64"}
    output["file"]["text"] = text
