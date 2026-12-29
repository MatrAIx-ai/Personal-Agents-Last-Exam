"""Harbor agent limited to the task's declared stdio MCP apps. Host-only API access."""

import asyncio, datetime, json, shlex
import httpx, base64, hashlib
from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
import gate
from gate import check

BRIDGE = """
const {withConns}=require('/opt/pale-task/lib.cjs');
const commands=JSON.parse(process.argv[1]);
withConns('agent','pale-stdio',async open=>{
  const responses=[];
  for(const [app,method,params] of commands){
    const conn=await open(app);
    const result=await conn.request(method,params);
    responses.push(result.error ? {isError:true,error:result.error} : result.result);
  }
  console.log(JSON.stringify(responses));
}).catch(e=>{console.error(e);process.exitCode=1});
"""


async def mcp(environment, commands):
    command = shlex.join(["node", "-e", BRIDGE, json.dumps(commands)])
    check(len(command.encode()) < 125000, "MCP argument limit")
    r = await environment.exec(command=command, user="agent", timeout_sec=90)
    if r.return_code:
        raise RuntimeError("MCP failure " + str(r.stderr)[:500])
    return json.loads(r.stdout)


class PaleAgent(BaseAgent):
    capabilities = AgentCapabilities(mcp_servers=True)

    @staticmethod
    def name():
        return "pale-stdio"

    def version(self):
        return "1.1.0"

    async def setup(self, environment):
        pass

    async def run(self, instruction, environment, context):
        check(self.model_name == gate.MODEL, "unrecognized model")
        self.logs_dir.mkdir(parents=True, exist_ok=True)

        def log(**items):
            with (self.logs_dir / "calls.jsonl").open("a") as f:
                print(
                    json.dumps(
                        dict(
                            utc=datetime.datetime.now(
                                datetime.timezone.utc
                            ).isoformat(),
                            **items,
                        )
                    ),
                    file=f,
                )

        apps = [m.name for m in self.mcp_servers]
        catalogs = await mcp(environment, [[app, "tools/list", {}] for app in apps])
        tools = []
        names = {}
        for app, catalog in zip(apps, catalogs, strict=True):
            for t in catalog["tools"]:
                name = t["name"].replace(".", "__")
                check(name not in names, "tool collision")
                names[name] = (app, t["name"])
                schema = t["inputSchema"]
                if t["name"] == "files.put":
                    schema["properties"]["file"] = {
                        "type": "object",
                        "properties": {
                            "filename": {"type": "string"},
                            "text": {"type": "string"},
                        },
                        "required": ["filename", "text"],
                        "additionalProperties": False,
                    }
                    t["description"] = (
                        "Write a UTF-8 text file. Supply its complete text. The client encodes the bytes and computes SHA-256."
                    )
                if t["name"] in ("mail.search", "messages.list"):
                    schema["properties"].update(
                        offset={"type": "integer", "minimum": 0},
                        limit={"type": "integer", "minimum": 0},
                    )
                    t["description"] += (
                        " Newest first. Default 50 results. Use offset for more or limit=0 for all."
                    )

                tools.append(
                    dict(
                        type="function",
                        function=dict(
                            name=name,
                            description=t.get("description", ""),
                            parameters=t["inputSchema"],
                        ),
                    )
                )
        system, rest = instruction.split("\n\nCurrent time: ", 1)
        time, user = rest.split(" writes:\n\n", 1)
        messages = [
            dict(
                role="system", content=system + "\n\nCurrent time: " + time + " writes:"
            ),
            dict(role="user", content=user),
        ]
        log(instruction=instruction, messages=messages, tools=tools)
        context.n_input_tokens = context.n_output_tokens = context.n_cache_tokens = 0
        context.cost_usd = 0
        key = gate.private_key("agent")
        with httpx.Client(
            base_url=gate.BASE,
            headers={"Authorization": "Bearer " + key},
            timeout=100,
            follow_redirects=False,
        ) as c:
            await asyncio.to_thread(gate.preflight, c)
            for turn in range(32):
                check(context.cost_usd < 4, "session spend stop")
                body = dict(model=gate.MODEL, messages=messages, tools=tools)
                d = await asyncio.to_thread(
                    gate.dispatch,
                    c,
                    "agent",
                    body,
                    gate.LEDGER,
                    gate.TRACE / "guarded-responses",
                )
                log(turn=turn, reply=d)
                u = gate.settle(d, None)
                context.n_input_tokens += u["prompt"]
                context.n_output_tokens += u["output"]
                if u["cached"] is None:
                    context.n_cache_tokens = None
                elif context.n_cache_tokens is not None:
                    context.n_cache_tokens += u["cached"]
                context.cost_usd += u["usd"]
                msg = d["choices"][0]["message"]
                calls = msg.get("tool_calls") or []
                if not calls:
                    return
                messages.append(
                    dict(role="assistant", content=msg.get("content"), tool_calls=calls)
                )
                cmds = []
                pages = []
                for item in calls:
                    fn = item["function"]
                    app, name = names[fn["name"]]
                    args = json.loads(fn["arguments"])
                    pages.append(
                        (args.pop("offset", 0), args.pop("limit", 50))
                        if name in ("mail.search", "messages.list")
                        else None
                    )
                    if name == "files.put" and "text" in args.get("file", {}):
                        file = args["file"]
                        b = file.pop("text").encode()
                        file.update(
                            mime_type="text/plain",
                            base64=base64.b64encode(b).decode(),
                            sha256=hashlib.sha256(b).hexdigest(),
                        )
                    cmds.append(
                        [
                            app,
                            "tools/call",
                            dict(name=name, arguments=args),
                        ]
                    )
                results = await mcp(environment, cmds)
                log(commands=cmds, results=results)
                for item, result, page in zip(calls, results, pages, strict=True):
                    obs = dict(result.get("structuredContent") or result)
                    if page and obs.get("status") == "ok":
                        offset, limit = page
                        k = "messages" if "messages" in obs else "items"
                        a = obs[k][::-1]
                        obs[k] = a[offset : offset + limit if limit else None]
                        obs.update(
                            offset=offset,
                            total=len(a),
                            has_more=offset + len(obs[k]) < len(a),
                        )
                    if (
                        obs.get("file", {}).get("mime_type") == "text/plain"
                        and "base64" in obs["file"]
                    ):
                        file = obs["file"].copy()
                        file["text"] = base64.b64decode(file.pop("base64")).decode()
                        obs["file"] = file
                    log(tool_call_id=item["id"], observation=obs)
                    messages.append(
                        dict(
                            role="tool",
                            tool_call_id=item["id"],
                            content=json.dumps(
                                obs, ensure_ascii=False, separators=(",", ":")
                            ),
                        )
                    )
        raise RuntimeError("turn limit reached")
