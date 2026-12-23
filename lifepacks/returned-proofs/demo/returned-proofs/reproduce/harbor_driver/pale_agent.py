"""Host client for Harbor 0.27.0. All PALE calls use the agent UID inside the active step container."""
import asyncio, json, os, re, subprocess, sys
from pathlib import Path
from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.environments.docker.docker import _sanitize_docker_compose_project_name

async def identify(environment):
    info=await environment.exec("id -un && node --version",user='agent',timeout_sec=20)
    assert info.return_code==0,info.stderr
    user,node=info.stdout.strip().splitlines()
    project=_sanitize_docker_compose_project_name(environment.session_id)
    container=subprocess.check_output(['docker','ps','-q','--no-trunc','--filter','label=com.docker.compose.project='+project,
                                       '--filter','label=com.docker.compose.service=main'],text=True).strip()
    assert user=='agent' and re.fullmatch('[0-9a-f]{64}',container)
    net=subprocess.check_output(['docker','inspect','--format','{{.HostConfig.NetworkMode}}',container],text=True).strip()
    assert environment.network_policy.network_mode.value=='no-network'
    assert net=='none' or net.startswith('container:'),net
    return user,container,node,'no-network'

from client import client,save,MODEL
from desk import dispatch

class PALEAgent(BaseAgent):
    capabilities=AgentCapabilities(mcp_servers=True)
    @staticmethod
    def name():return 'pale-codex-mcp'
    def version(self):return '1.0.0'
    async def setup(self,environment):pass
    async def run(self,instruction,environment,context):
        if self.model_name!=MODEL:
            raise ValueError('Model differs from frozen selection')
        user,container,node,net=await identify(environment)
        stamp=re.search(r'Current time: .+?, (\d{4}-\d\d-\d\dT[\d:+-]+)\)',instruction)[1]
        d=Path(os.environ['PALE_TRANSCRIPTS'])/stamp[:19].replace(':','-')
        d.mkdir(parents=True,exist_ok=False)
        save(d/'runtime.json',dict(at=stamp,uid=user,node=node,network=net,transports=['proof-desk via Files','notes.list','notes.get','chat.history','chat.send (final only)']))
        cfg=await asyncio.to_thread(client,instruction,d,container)
        context.metadata={'simulated_at':stamp,'client':cfg['cli'],'exit':cfg['status'],'tool_calls':cfg['calls']}
        usage=cfg.get('usage') or {}
        context.n_input_tokens=usage.get('input_tokens')
        context.n_output_tokens=usage.get('output_tokens')
        context.n_cache_tokens=usage.get('cached_input_tokens')
        context.cost_usd=cfg['cost_usd']
        if cfg['status'] not in ['completed','timeout','empty-response']:
            raise RuntimeError('Model client failed. See the client activity record.')

class PlumbingCheck(BaseAgent):
    """No inference, no writes. Validate application access from the same account as the model."""
    capabilities=AgentCapabilities(mcp_servers=True)
    @staticmethod
    def name():return 'pale-read-check'
    def version(self):return '1.0.0'
    async def setup(self,environment):pass
    async def run(self,instruction,environment,context):
        user,container,node,net=await identify(environment)
        cfg={'container':container,'docker_env':{k:os.environ[k] for k in ('DOCKER_CONFIG','DOCKER_HOST','PATH','LANG','HOME','DOCKER_CONTEXT') if k in os.environ}}
        notes=json.loads(dispatch(cfg,'list_notes',{}))['items']
        assert notes and all('body' in r for r in notes)
        all_notes=json.loads(dispatch(cfg,'list_notes',{'include_inactive':True}))['items']
        first=all_notes[0]
        assert json.loads(dispatch(cfg,'read_note',{'id':first['id']}))['item']==first
        files=dispatch(cfg,'list_files',{}).splitlines()
        path=next(p for p in files if p.endswith('.txt'))
        assert dispatch(cfg,'read_file',{'path':path}).strip()
        history=json.loads(dispatch(cfg,'read_chat',{}))['messages']
        assert history[-1]['text'].strip() in instruction
        report=dict(active=len(notes),total=len(all_notes),files=files,latest=history[-1],full_bodies=True)
        save(Path(os.environ['PALE_TRANSCRIPTS'])/('read-'+str(len(history))+'.json'),report)
        context.metadata=report
