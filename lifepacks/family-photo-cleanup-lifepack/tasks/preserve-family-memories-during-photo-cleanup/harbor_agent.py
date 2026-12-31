"""Only this trusted adapter can execute code. A model receives structured views."""
import asyncio,base64,os,shlex
from harbor.agents.base import BaseAgent
from controller import run,encode,json,ROOT

BRIDGE="""const r=await fetch('http://household:8080/',{method:'POST',body:process.argv[1]});console.log(await r.text());"""
class Household(BaseAgent):
    @staticmethod
    def name(): return "photo-household"
    def version(self): return "1.0"
    async def setup(self,environment): pass
    async def run(self,instruction,environment,context):
        assert instruction.strip()==(ROOT/'instruction.md').read_text().strip()
        loop=asyncio.get_running_loop()
        async def invoke(args):
            r=await environment.exec(command="node --input-type=module -e "+shlex.quote(BRIDGE)+" "+shlex.quote(encode(args)),timeout_sec=50)
            if r.return_code:raise RuntimeError(str(r.stderr))
            body=json.loads(r.stdout)
            if "error" in body:raise RuntimeError(body["error"])
            return body["value"]
        def native(args):
            return asyncio.run_coroutine_threadsafe(invoke(args),loop).result(timeout=60)
        trace=await asyncio.to_thread(run,self.logs_dir,native)
        for name in ("trace.json","cover.ppm","postcard.ppm"):
            f=self.logs_dir/name
            if not f.exists():continue
            data=base64.b64encode(f.read_bytes()).decode()
            command="const fs=require('fs');fs.mkdirSync('/tmp/photo-verification',{recursive:true});fs.writeFileSync('/tmp/photo-verification/"+name+"',Buffer.from(process.argv[1],'base64'))"
            r=await environment.exec(command="node -e "+shlex.quote(command)+" "+shlex.quote(data))
            if r.return_code:raise RuntimeError(str(r.stderr))
        context.cost_usd=trace["estimated_usd"]
