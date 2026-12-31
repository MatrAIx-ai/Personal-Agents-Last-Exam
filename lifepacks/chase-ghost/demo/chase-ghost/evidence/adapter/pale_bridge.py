"""One PALE agent-role MCP stream. No privileged tool, API credentials or host mounts."""
import asyncio
import base64
import datetime
import hashlib
import json
import os
import re
import sys
from pathlib import Path


def outbound(msg, app):
    result = msg.get("result", {})
    for tool in result.get("tools", []):
        tool["name"] = tool["name"].replace(".", "_")
        if tool["name"] == "files_read":
            tool["description"] += " The bridge also shows decoded text for plain text attachments."
    if app == "files":
        file = result.get("structuredContent", {}).get("file", {})
        if file.get("mime_type") == "text/plain":
            raw = base64.b64decode(file["base64"], validate=True)
            if hashlib.sha256(raw).hexdigest() != file["sha256"]:
                raise ValueError("File integrity check failed")
            result["content"].insert(0, {"type":"text", "text":raw.decode("utf8")})
    return msg


def inbound(msg, app):
    if msg.get("method") == "tools/call":
        op = msg["params"]["name"].replace("_", ".")
        if not op.startswith(app + "."):
            raise ValueError("Wrong App")
        msg["params"]["name"] = op
    return msg


async def serve(app, log, command):
    proc = await asyncio.create_subprocess_exec(*command, stdin=asyncio.subprocess.PIPE,
                                               stdout=asyncio.subprocess.PIPE, limit=8*1024*1024)
    def record(direction, data):
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        print(json.dumps([now,direction,data],ensure_ascii=False), file=log, flush=True)

    async def read_out():
        while line := await proc.stdout.readline():
            data = json.loads(line)
            record("out",data)
            print(json.dumps(outbound(data,app)),flush=True)

    async def read_in():
        reader = asyncio.StreamReader(limit=8*1024*1024)
        loop = asyncio.get_running_loop()
        handle,_ = await loop.connect_read_pipe(lambda:asyncio.StreamReaderProtocol(reader),sys.stdin.buffer)
        try:
            while line := await reader.readline():
                data = inbound(json.loads(line),app)
                record("in",data)
                proc.stdin.write(json.dumps(data).encode()+b"\n")
                await proc.stdin.drain()
        finally:
            handle.close()
            proc.stdin.close()

    upstream = asyncio.create_task(read_in())
    downstream = asyncio.create_task(read_out())
    try:
        done,_ = await asyncio.wait([upstream,downstream],return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            task.result()
        if downstream in done and not upstream.done():
            raise RuntimeError("PALE stream closed before client")
        await asyncio.wait_for(downstream,10)
        if await asyncio.wait_for(proc.wait(),10):
            raise RuntimeError("PALE server stopped with errors")
    finally:
        for task in (upstream,downstream):
            if not task.done():
                task.cancel()
        if proc.returncode is None:
            proc.kill()
            await proc.wait()


if __name__=="__main__":
    cid,app,logfile=sys.argv[1:]
    if not re.fullmatch("[0-9a-f]{12,64}",cid) or app not in ("notes","files","mail","chat"):
        raise SystemExit("Invalid PALE connection")
    os.umask(0o077)
    with Path(logfile).open("a") as log:
        asyncio.run(serve(app,log,["docker","exec","-i","-u","agent",cid,"pale-mcp",app]))
