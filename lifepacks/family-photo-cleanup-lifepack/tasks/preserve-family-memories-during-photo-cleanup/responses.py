"""Optional paid mode for the trusted host only. No credentials enter App containers."""
import os,json,urllib.request
from decimal import Decimal

def request(trial,protocol,view):
    model="gpt-6-astra"
    text=json.dumps(view,ensure_ascii=False,separators=(",",":"))
    reserve=(10*(len(protocol.encode())+len(text.encode())+512)+50*2304)/1_000_000
    if trial.cost+reserve>2.5:raise RuntimeError("Estimated trial limit reached")
    payload=dict(model=model,input=[dict(role="developer",content=protocol),dict(role="user",content=text)],
                 reasoning=dict(effort="low"),text=dict(format=dict(type="json_object")),max_output_tokens=2304,service_tier="default",store=False)
    req=urllib.request.Request("https://api.openai.com/v1/responses",json.dumps(payload).encode(),
            {"Authorization":"Bearer "+os.environ["OPENAI_API_KEY"],"Content-Type":"application/json"})
    with urllib.request.urlopen(req,timeout=100) as res:obj=json.load(res)
    usage=obj["usage"]
    usd=(10*usage["input_tokens"]-9*usage["input_tokens_details"]["cached_tokens"]+50*usage["output_tokens"])/Decimal(1000000)
    trial.cost+=float(usd)
    reply="".join(c["text"] for m in obj["output"] if m["type"]=="message" for c in m["content"] if c["type"]=="output_text")
    trial.log("calls.jsonl",dict(model=obj["model"],id=obj["id"],provider="OpenAI",usage=usage,estimated_usd=str(usd),
        protocol=protocol,view=view,audio_bytes=0,reply=reply,stop=obj["status"]))
    if obj["model"]!=model or obj["status"]!="completed" or not reply:raise RuntimeError("Unexpected model or incomplete response")
    return json.loads(reply)
