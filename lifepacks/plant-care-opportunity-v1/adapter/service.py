"""Private serialized service. Public entrypoints do not expose host internals."""
from __future__ import annotations
import base64
import fcntl
import json
import os
from pathlib import Path
import pickle
import subprocess
import sys

sys.path.insert(0,'/opt/plant/source')
sys.path.insert(0,'/opt/plant')
from bridge import BridgeEnvironment, core

ROOT=Path('/var/plant')
STATE=ROOT/'environment.pkl'
CONFIG=Path('/opt/plant/config.json')


def emit(value): print(json.dumps(value,ensure_ascii=False))


def load():
    with STATE.open('rb') as handle: env=pickle.load(handle)
    env.sync_clock();env.refresh_apps()
    return env


def save(env):
    env.sync_clock();env.refresh_apps();env.drop_app_projections()
    temp=STATE.with_suffix('.tmp');temp.write_bytes(pickle.dumps(env,protocol=5))
    temp.chmod(0o600);temp.replace(STATE)


def operate(argv):
    config=json.loads(CONFIG.read_text())
    command=argv[0] if argv else ''
    if command=='init' and len(argv)==1:
        if STATE.exists(): raise ValueError('Already initialized')
        axes={k:config[k] for k in ('variant','physics','request_style','opportunity')}
        env=BridgeEnvironment(**axes);env._opened_session=None
        env.initialize_core();save(env)
        return {'initialized':True}
    env=load()
    if command=='observe' and len(argv)==1: result=env.observe()
    elif command=='schemas' and len(argv)==1: result=env.tool_schemas()
    elif command=='tool' and len(argv)==3:
        result=env.call(argv[1],json.loads(argv[2]))
    elif command=='session' and len(argv)==2:
        target=next((k for k,v in config['session_tokens'].items() if v==argv[1]),None)
        if target is None: raise ValueError('Invalid session authorization')
        if target==env._opened_session: result={'session':target,'already_open':True}
        elif target=='morning' and env._opened_session is None:
            env._opened_session=target;result={'session':target}
        elif target=='afternoon' and env._opened_session=='morning':
            if not env.terminal: env.call('finish',{'message':'[Controller: session boundary.]'})
            env.advance_session();env._opened_session=target;result={'session':target}
        else: raise ValueError('Session transition not authorized')
    elif command=='internal-snapshot' and len(argv)==1:
        if env._opened_session=='afternoon' and not env.finalized:
            if not env.terminal: env.call('finish',{'message':'[Controller: final boundary.]'})
            env.advance_session()
        env.sync_clock();env.refresh_apps()
        result={'schema':'plant-harbor-snapshot/1.0.0','state':env.snapshot(),'grade':env.grade(),
                'trace':env.trace,'official_apps':core(op='snapshot'),
                'trusted_pickle':base64.b64encode(pickle.dumps(env,protocol=5)).decode()}
    else: raise ValueError('Unknown service operation')
    save(env)
    return result


def locked(argv):
    ROOT.mkdir(mode=0o700,parents=True,exist_ok=True)
    with (ROOT/'lock').open('a') as handle:
        fcntl.flock(handle,fcntl.LOCK_EX)
        return operate(argv)


def door(argv):
    if not argv or argv[0] not in ('observe','schemas','tool','session'):
        raise ValueError('Public operations are observe, schemas and tool')
    return locked(argv)


def main():
    if len(sys.argv)==3 and sys.argv[1]=='snapshot':
        if os.geteuid()!=0: raise PermissionError('Root collector required')
        output=Path(sys.argv[2])
        if output!=ROOT/'collect/state.json': raise ValueError('Fixed snapshot path required')
        child=subprocess.run(['/usr/sbin/runuser','-u','pale','--','/usr/bin/python3','-I',
                              '/opt/plant/service.py','internal-snapshot'],capture_output=True,text=True,check=True)
        data=json.loads(child.stdout);output.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
        output.write_text(json.dumps(data,ensure_ascii=False),encoding='utf-8');output.chmod(0o600)
        emit({'collected':True,'score':data['grade']['score'],'finalized':data['grade']['finalized']})
    else: emit(locked(sys.argv[1:]))


if __name__=='__main__': main()
