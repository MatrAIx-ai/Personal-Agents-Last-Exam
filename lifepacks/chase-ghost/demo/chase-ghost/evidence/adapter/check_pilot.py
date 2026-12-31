"""Optional checks against retained raw pilot logs. Emits counts and digests only."""
import hashlib, json, sys
from pathlib import Path
from pale_protocol import events, inspect_client, inspect_mcp, MODELS, SUFFIX, require

candidate, logs, engine = sys.argv[1:]
base = Path(candidate)
rows=[]
for slug in sorted(json.loads((base/"index.json").read_text())):
    evidence=base/"lifepacks"/slug/"demo"/slug/"evidence"/"manifest.json"
    for r in json.loads(evidence.read_text())["runs"]:
        if r["group"]!="target" or r["model"]!=MODELS[engine]:
            continue
        for s in r["sessions"]:
            if engine=="opus":
                path=Path(logs)/Path(r["result"]).parent/"agent"/s["id"]
            else:
                path=Path(logs)/Path(r["result"]).parent/"steps"/("s"+str(s["step"]))/"agent"/s["id"]
            cli=path/"cli.jsonl"
            require(hashlib.sha256(cli.read_bytes()).hexdigest()==s["client_sha"],"client hash")
            require((path/"input.txt").read_text().endswith(SUFFIX), "client instructions")
            usage=inspect_client(engine,events(cli))
            tools=inspect_mcp(path)
            require(tools==usage["tools"] and sum(tools.values())==s["calls"],"tool count mismatch")
            for name,k in [("input","n_input_tokens"),("output","n_output_tokens"),("cached","n_cache_tokens"),("cost","cost_usd")]:
                require(s[name]==usage[k], "usage mismatch "+name)
            rows.append(dict(run=r['run_id'],step=s['step'],client_sha256=s['client_sha'],**usage))
require(len(rows)==60 and len(set(x['run'] for x in rows))==24,"not all sessions")
print(json.dumps(dict(model=MODELS[engine],sessions=len(rows),calls=sum(sum(x['tools'].values()) for x in rows),rows=rows),indent=2))
