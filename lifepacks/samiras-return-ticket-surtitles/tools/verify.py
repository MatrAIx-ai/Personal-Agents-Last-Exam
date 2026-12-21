"""Verify package hashes, six fresh-state trajectories and the recorded Harbor/Files outputs offline."""
import base64
import gzip
import hashlib
import io
import json
import sys
import tarfile
from pathlib import Path
from prepare import EVIDENCE, PACKAGE, TASK

sys.path[:0]=[str(TASK/'tests'), str(TASK/'environment/show')]
from grade import grade
from social_scenarios.ticket_surtitles import TicketSurtitles

def load(p):
    return json.loads(p.read_bytes())

def digest(data):
    return hashlib.sha256(data).hexdigest()

def exports(folder):
    with tarfile.open(fileobj=io.BytesIO((folder/'exports.tar.gz').read_bytes()),mode='r:gz') as f:
        members=f.getmembers()
        assert len({m.name for m in members})==len(members)
        assert all(m.isfile() and Path(m.name).name==m.name for m in members)
        return {m.name:f.extractfile(m).read() for m in members}

def verify_archive(rec):
    folder=EVIDENCE/rec['path']
    data=gzip.decompress((folder/'trace.jsonl.gz').read_bytes())
    assert digest(data)==rec['public_trace_sha256']
    trace=[json.loads(row) for row in data.splitlines()]
    assert trace[0]['freeze_sha256']==rec['freeze_sha256']
    result=load(folder/'result.json')
    files=exports(folder)
    assert {k:digest(v) for k,v in files.items()}==result['export_sha256']
    return result,trace,files

def verify_model(rec,system,hint,response_ids):
    result,trace,files=verify_archive(rec)
    folder=EVIDENCE/rec['path']
    assert result['model']==rec['model']=='gpt-6-astra' and result['status']=='scored'
    assert result['grade']==grade(files)==load(folder/'harbor.json')['score']
    world=TicketSurtitles()
    assert trace[0]['text']==system and world.hint==hint
    usage=dict.fromkeys(['prompt_tokens','completion_tokens','total_tokens'],0)
    checkpoints=[]; sessions=[]; expected_calls=[]
    for entry in trace:
        event=entry['event']
        if event=='session':
            if sessions: world.advance()
            phase=world.phase
            assert entry['phase']==phase and phase==len(sessions)
            want=(TASK/'steps'/['dress','riverside'][phase]/'instruction.md').read_text().rstrip('\n')
            assert want==world.prompts[phase]
            if result['condition']=='hinted': want+='\n\n'+hint
            assert want==entry['prompt'] and world.tools()==entry['functions']
            sessions.append(phase)
        elif event=='assistant':
            assert not expected_calls and entry['response_model']==rec['model']
            identifier=entry['response_id']
            assert identifier not in response_ids
            response_ids.add(identifier)
            expected_calls=list(entry['message'].get('tool_calls') or [])
            for key in usage: usage[key]+=entry['usage'][key]
        elif event=='tool':
            call=expected_calls.pop(0)['function']
            try: arguments=json.loads(call['arguments'])
            except (TypeError,ValueError): arguments=None
            assert (call['name'], arguments)==(entry['name'],entry['arguments'])
            answer=world.call(call['name'],arguments)
            assert json.loads(json.dumps(answer))==entry['result']
        elif event=='checkpoint':
            assert not expected_calls and entry['phase']==world.phase
            assert json.loads(json.dumps(world.status()))==entry['state']
            checkpoints.append(entry['outcome'])
        elif event=='provider_error':
            raise ValueError('The formal batch has an unexpected provider error')
    assert len(sessions)==len(checkpoints)==2
    assert checkpoints==result['outcomes'] and not expected_calls
    assert result['grade']==world.grade() and world.evidence_files()==files
    assert usage==result['usage']
    assert sum(r['event']=='provider_response' for r in trace)==result['responses']
    return usage

def verify():
    manifest=load(PACKAGE/'manifest.json')
    actual={str(p.relative_to(PACKAGE)):digest(p.read_bytes()) for p in PACKAGE.rglob('*')
            if p.is_file() and p!=PACKAGE/'manifest.json' and '__pycache__' not in p.parts}
    assert actual==manifest['files'], 'Package file index differs'
    freeze=load(EVIDENCE/'model-freeze.json')
    for rel,h in freeze['frozen_sources'].items():
        if rel=='common.py' or rel in ['social_scenarios/'+n+'.py' for n in
                                       ['live_surtitles','counterpart_surtitles','ticket_surtitles']]:
            assert digest((TASK/'environment/show'/rel).read_bytes())==h
    history=load(TASK/'context/user/history.json')['archive']
    assert len(history)==56 and len({v['date'] for v in history.values()})==13
    assert all(v['date']<'2026-12-01' for v in history.values())
    model=load(EVIDENCE/'model-runs.json')
    assert [r['id'] for r in model]==[f'unhinted-{n}' for n in range(1,6)]+['hinted-1']
    system=load(TASK/'context/permissions.yaml')['system_instructions']
    hint=(TASK/'tests/hints.md').read_text().rstrip('\n')
    ids=set()
    usages=[verify_model(r,system,hint,ids) for r in model]
    assert len(ids)==146 and sum(r['total_tokens'] for r in usages)==1235420
    for record in load(EVIDENCE/'development/index.json'):
        verify_archive(record)
    for row in load(EVIDENCE/'packaging-checks.json')['successful']:
        p=EVIDENCE/row['path'];harbor=load(p); apps=load(p.with_name('apps.json'))
        files=exports(p.parent); assert grade(files)==harbor['score']
        assert apps['closed']==['dress','riverside'] and len(apps['apps'])==2
        assert harbor['outputs']=={n:digest(b) for n,b in files.items()}
        latest={r['name']:r for r in apps['receipts']}
        assert all(latest[n]['sha256']==digest(b) for n,b in files.items())
        for i,s in enumerate(harbor['steps']):
            assert s['step_name']==['dress','riverside'][i] and s['exception_info'] is None
        assert harbor['reward_valid'] and harbor['exception'] is None
    print('Verified 6 formal model trajectories, 146 responses, 84 exported files, 9 Harbor jobs and the development archive.')

if __name__=='__main__':
    verify()
