#!/usr/bin/python3
"""Private, serialized bridge service. The agent can only enter via door()."""
from __future__ import annotations
import base64
from copy import deepcopy
import fcntl
import json
import os
from pathlib import Path
import pickle
import subprocess
import sys

sys.path.insert(0, '/opt/luggage/source')
sys.path.insert(0, '/opt/luggage')
from bridge import BridgeEnvironment, core

ROOT = Path('/var/luggage')
STATE = ROOT / 'environment.pkl'
CONFIG = Path('/opt/luggage/config.json')


def emit(value):
    print(json.dumps(value, ensure_ascii=False))


def load():
    with STATE.open('rb') as handle:
        env = pickle.load(handle)
    env.clock_and_publish()
    env.refresh_apps()
    return env


def save(env):
    env.clock_and_publish()
    env.refresh_apps()
    env.drop_app_projections()
    temporary = STATE.with_suffix('.tmp')
    temporary.write_bytes(pickle.dumps(env, protocol=5))
    temporary.chmod(0o600)
    temporary.replace(STATE)


def operate(argv):
    config = json.loads(CONFIG.read_text())
    command = argv[0] if argv else ''
    if command == 'init':
        if STATE.exists():
            raise ValueError('Already initialized')
        env = BridgeEnvironment(config['variant'], seed=config['seed'], max_calls=200)
        env._bridge_opened_session = None
        env._bridge_opening = None
        env.initialize_core()
        save(env)
        return {'initialized': True}
    env = load()
    if command == 'observe' and len(argv) == 1:
        result = env.observe()
    elif command == 'schemas' and len(argv) == 1:
        result = env.tool_schemas()
    elif command == 'tool' and len(argv) == 3:
        name, arguments = argv[1], json.loads(argv[2])
        # Environment.call is an explicit name/schema dispatcher, never dynamic
        # object access. Ordinary actor mistakes remain recoverable tool results.
        result = env.call(name, arguments)
    elif command == 'session' and len(argv) == 2:
        token = argv[1]
        tokens = config['session_tokens']
        target = next((k for k,v in tokens.items() if v == token), None)
        if target is None:
            raise ValueError('Invalid session authorization')
        if target == env._bridge_opened_session:
            result = {'session_id': target, 'already_open': True}
        elif target == 'morning' and env._bridge_opened_session is None:
            env._bridge_opened_session = target
            env._bridge_opening = deepcopy(env.observe())
            result = {'session_id': target}
        elif target == 'afternoon' and env._bridge_opened_session == 'morning':
            if not env.terminal:
                env.call('finish', {'message':''})
                env.trace[-1]['source']='controller_session_boundary'
            opening = env._bridge_opening
            conversation = [{'role':'user','content':opening['request'],'timestamp':opening['now'],'session_id':'morning'}]
            finishes = [r for r in env.trace if r['tool']=='finish' and r['result']['ok'] and r.get('session_id')=='morning']
            if finishes and finishes[-1]['arguments']['message']:
                conversation.append({'role':'assistant','content':finishes[-1]['arguments']['message'],
                                     'timestamp':finishes[-1]['completed_at'],'session_id':'morning'})
            env.advance_session(conversation)
            env._bridge_opened_session = target
            env._bridge_opening = deepcopy(env.observe())
            result = {'session_id': target}
        else:
            raise ValueError('Session transition is not authorized')
    elif command == 'internal-snapshot' and len(argv) == 1:
        # Only the root collector can invoke this private entry point. The public
        # sudo door explicitly rejects internal commands and paths are private.
        result = {'schema':'luggage-harbor-snapshot/1.0.0','variant':config['variant'],
                  'state':env.export_state(),'report':env.evaluate(),'trace':env.trace,
                  'official_apps':core(op='snapshot'),
                  'trusted_pickle':base64.b64encode(pickle.dumps(env,protocol=5)).decode()}
    else:
        raise ValueError('Unknown operation')
    save(env)
    return result


def door(argv):
    if not argv or argv[0] not in ('observe','schemas','tool','session'):
        raise ValueError('Public operations are observe, schemas and tool')
    return locked(argv)


def locked(argv):
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (ROOT/'lock').open('a') as handle:
        fcntl.flock(handle, fcntl.LOCK_EX)
        return operate(argv)


def main():
    if len(sys.argv)==3 and sys.argv[1]=='snapshot':
        if os.geteuid()!=0: raise PermissionError('Root collector required')
        output=Path(sys.argv[2])
        if output != Path('/var/luggage/collect/state.json'): raise ValueError('Fixed snapshot destination required')
        response=subprocess.run(['/usr/sbin/runuser','-u','pale','--','/usr/bin/python3','-I',
                                 '/opt/luggage/service.py','internal-snapshot'],capture_output=True,text=True,check=True)
        data=json.loads(response.stdout)
        output.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
        output.write_text(json.dumps(data,ensure_ascii=False),encoding='utf-8');output.chmod(0o600)
        emit({'collected':True,'score':data['report']['score']})
    else:
        emit(locked(sys.argv[1:]))


if __name__ == '__main__':
    main()
