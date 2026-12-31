"""Single-host Harbor 0.27.0 runner. Each step starts an independent model process."""
import asyncio
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.environments.docker.docker import _sanitize_docker_compose_project_name
from pale_protocol import APPS,CLI,MODELS,SECONDS,SUFFIX,clean,command,events,inspect_client,inspect_mcp,require

ROOT=Path(__file__).resolve().parent


def version(engine):
    binary,pin=CLI[engine]
    text=subprocess.check_output([binary,"--version"],env=clean(),text=True,timeout=15).strip()
    require(re.search(r"(?<![0-9.])"+re.escape(pin)+r"(?![0-9.])",text),"client version mismatch")
    return text


def container(session):
    project=_sanitize_docker_compose_project_name(session)
    ids=subprocess.check_output(["docker","ps","-q","--filter","label=com.docker.compose.project="+project,
                                "--filter","label=com.docker.compose.service=main"],text=True,timeout=20).split()
    require(len(ids)==1 and re.fullmatch("[0-9a-f]{12,64}",ids[0]),"ambiguous Harbor container")
    return ids[0]


def endpoints(cid,trial):
    return {app:dict(command=sys.executable,args=["-I",str(ROOT/"pale_bridge.py"),cid,app,
                                                str(trial/(app+".jsonl"))]) for app in APPS}


async def invoke(argv, prompt, trial):
    with tempfile.TemporaryDirectory(prefix="pale-client-") as cwd, (trial/"cli.jsonl").open("xb") as out, (trial/"cli.err").open("xb") as err:
        proc=await asyncio.create_subprocess_exec(*argv,cwd=cwd,stdin=asyncio.subprocess.PIPE,stdout=out,
                                                 stderr=err,env=clean(),start_new_session=True)
        try:
            await asyncio.wait_for(proc.communicate(prompt.encode()),SECONDS)
        finally:
            if proc.returncode is None:
                try:
                    os.killpg(proc.pid,signal.SIGTERM)
                    await asyncio.wait_for(proc.wait(),5)
                except asyncio.TimeoutError:
                    os.killpg(proc.pid,signal.SIGKILL)
                    await proc.wait()
                except ProcessLookupError:
                    pass
        return proc.returncode


class Personal(BaseAgent):
    capabilities=AgentCapabilities(mcp_servers=True)

    @staticmethod
    def name():
        return "pale-personal-cli"

    def version(self):
        return "2.0"

    async def setup(self,environment):
        require(self.model_name in MODELS.values(),"unsupported model ID")

    async def run(self,instruction,environment,context):
        engine=next(k for k,v in MODELS.items() if v==self.model_name)
        trial=Path(self.logs_dir).resolve()/("trace-"+str(time.time_ns()))
        trial.mkdir(mode=0o700,parents=True,exist_ok=False)
        start=time.time()
        meta=dict(engine=engine,model=self.model_name,effort="high",cli_timeout=SECONDS,start_utc_epoch=start)
        record=dict(metadata=meta,status="incomplete")
        try:
            meta["client"]=version(engine)
            cid=container(environment.session_id)
            text=instruction+SUFFIX
            (trial/"input.txt").write_text(text)
            argv=command(engine,endpoints(cid,trial))
            meta["code"]=await invoke(argv,text,trial)
            require(meta["code"]==0,"CLI failure")
            usage=inspect_client(engine,events(trial/"cli.jsonl"))
            meta["tools"]=usage.pop("tools")
            require(meta["tools"]==inspect_mcp(trial),"MCP and model tool histories disagree")
            record.update(usage,status="complete")
            for k,v in usage.items():
                if v is not None:
                    setattr(context,k,v)
            context.metadata=meta
        except BaseException as exc:
            record["error_type"]=type(exc).__name__
            raise
        finally:
            meta["elapsed"]=time.time()-start
            record["sha256"]={p.name:hashlib.sha256(p.read_bytes()).hexdigest()
                              for p in sorted(trial.iterdir()) if p.is_file()}
            (trial/"done.json").write_text(json.dumps(record,indent=2)+"\n")
