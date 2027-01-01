"""Render successfully retrieved, valid UTF-8 text attachments through PALE's bridge.

The original tool result, including the encoded bytes, is delivered intact.
The bridge can see only the result of the current authorized agent request.
"""
import base64
import binascii
import json
from pale_runner import bridge

native_handle = bridge.handle


def render(reply):
    if not isinstance(reply, dict) or reply.get("isError") or not reply.get("content"):
        return reply
    first = reply["content"][0]
    if first.get("type") != "text":
        return reply
    try:
        record = json.loads(first["text"])
        file = record.get("file") if isinstance(record, dict) else None
        if not isinstance(file, dict) or file.get("mime_type") != "text/plain" or record.get("status") != "ok":
            return reply
        text = base64.b64decode(file["base64"], validate=True).decode("utf-8")
    except (ValueError, KeyError, TypeError, binascii.Error):
        return reply
    return dict(reply, content=[*reply["content"], {"type": "text", "text": text}])


def handle(path, message):
    result = native_handle(path, message)
    if message.get("method") == "tools/call":
        return render(result)
    return result


if __name__ == "__main__":
    bridge.handle = handle
    raise SystemExit(bridge.main())
