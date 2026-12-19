"""Only a deterministic harness to exercise MCP in Harbor. No language model."""
import json, sys, os
from pathlib import Path
sys.path.insert(0, "/pale/baselines/openai-tools")
from harness import Mcp
turn = json.load(sys.stdin)
m = Mcp(os.environ["PALE_MCP_CONFIG"],turn["mcp_server"])
sid = turn["session"]
schema = m.ask("tools/list", {})["tools"]
folder = Path(os.environ["PALE_AGENT_STATE"])
first = turn["new"]["first"]
body = {"prompt":turn["prompt"],"new":turn["new"],"schema":schema,"memory":turn["memory"],"calls":[]}
assert turn["memory"]=="full"
text=""
if first:
    for step in steps[sid]:
        if "say" in step:
            text=step["say"]
            break
        name=step["call"].replace(".","__")
        args=step.get("arguments",{})
        if step["call"]=="notes.update":
            args.update(request_id="scripted-"+sid,expected_version=current)
        r=m.call(name,args)
        result=json.loads(r)
        assert result["status"] in {"committed","ok"}, str(result)[:150]
        current=result["version"]
        body["calls"].append({"name":name,"input":args,"response":r})
m.close()
body["end"]=text
(folder/(sid+("-opening" if first else "-followup")+".json")).write_text(json.dumps(body,ensure_ascii=False))
print(json.dumps({"schema":"pale.turn-result/0.1","text":text}))
