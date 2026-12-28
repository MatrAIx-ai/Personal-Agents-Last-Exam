"""Subscription-only candidate runner. Recheck every response against fresh App instances."""
import argparse
from datetime import datetime, timezone
import gzip
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import booth
import booth_mcp
import episode as ep
from booth_harbor import inputs

HERE = Path(__file__).resolve().parent


def command():
    # Codex receives only the simulated tool. The two paths are private MCP settings.
    args = ep.command(HERE/'booth_mcp.py')
    for key in ('PALE_ROOT', 'CUTROOM_ROOT'):
        path = Path(os.environ[key]).resolve(strict=True)
        args[-1:-1] = ['-c', 'mcp_servers.episode.env.'+key+'='+json.dumps(str(path))]
    return args


def configuration(hinted):
    cfg = ep.trial_config(hinted)
    cfg['inputs'] = dict(inputs(), runner=ep.digest(Path(__file__)))
    cfg['adapter'] = 'projection-booth/core-v1'
    return cfg


def replay(record):
    cfg = record['config']
    ep.check(configuration(cfg['hint'] is not None) == cfg, 'Changed configuration')
    with booth.session() as desk:
        ep.check(desk.game.prompt(cfg) == record['prompt'], 'Changed prompt')
        for item in record['transcript']:
            if 'action' in item:
                result = booth_mcp.batch(desk,item['action'])
                ep.check(ep.canon(result) == item['observation'], 'Observation mismatch')
        proof = desk.finish()
        ep.check(proof['actions'] == record['actions'], 'Action mismatch')
        if 'proof' in record:
            ep.check(record['proof'] == proof, 'Different screening evidence')
        return proof


def live(output, hinted):
    ep.check(not output.exists(), 'Use a new trial path')
    account = ep.check_subscription()
    cfg = configuration(hinted)
    game = ep.Game()
    record = dict(config=cfg, account=account, prompt=game.prompt(cfg),
                  started_at=datetime.now(timezone.utc).isoformat(), transcript=[])
    start = time.monotonic()
    try:
        with tempfile.TemporaryDirectory() as temp:
            proc = subprocess.run(command(), cwd=temp, env=ep.clean_env(), input=record['prompt'],
                                  text=True, capture_output=True, timeout=ep.TIMEOUT)
        ep.parse(proc.stdout,game,record)
        ep.check(proc.returncode == 0 and record.get('thread_hash') and record.get('usage'),
                 'Incomplete subscription turn')
        record.update(actions=game.steps, stop=game.stop or 'agent_return')
        record['proof'] = replay(record)
        record['grade'] = record['proof']['grade']
    except Exception as exc:
        record['error'] = type(exc).__name__ + (': timeout' if isinstance(exc,subprocess.TimeoutExpired)
                                               else ': '+str(exc)[:160])
        raise
    finally:
        record['duration_sec'] = round(time.monotonic()-start,3)
        output.parent.mkdir(parents=True,exist_ok=True)
        with output.open('xb') as f:
            f.write(gzip.compress(json.dumps(record).encode(),mtime=0))
    return record['grade']


def control(actions):
    cfg = configuration(False)
    g = ep.Game()
    raw = json.dumps(actions)
    rows = [] if not actions else [dict(action=raw,observation=g.act(raw))]
    record = dict(config=cfg, prompt=g.prompt(cfg), transcript=rows, actions=g.steps)
    record['proof'] = replay(record)
    return replay(record)['grade']


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--live',type=Path)
    mode.add_argument('--verify',type=Path)
    mode.add_argument('--check',action='store_true')
    parser.add_argument('--hinted',action='store_true')
    args = parser.parse_args()
    if args.check:
        for actions,score in [(ep.s.REF,100),([],0)]:
            result = control(actions)
            ep.check(result['score']==score, 'Grade mismatch')
            print(result)
    elif args.verify:
        data=json.loads(gzip.decompress(args.verify.read_bytes()))
        ep.check('proof' in data and 'error' not in data,'Incomplete run')
        grade=replay(data)['grade']
        ep.check(grade==data['grade'],'Stored grade changed')
        print(grade)
    else:
        print(live(args.live,args.hinted))
