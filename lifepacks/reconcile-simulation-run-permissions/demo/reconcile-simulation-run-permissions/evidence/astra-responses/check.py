"""Verify the frozen pair and isolate the two attachment failures offline."""
import base64
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tarfile

HERE = Path(__file__).resolve().parent
if not __debug__:
    raise RuntimeError("Enable Python assertions to audit this archive")

report = json.loads((HERE / 'report.json').read_bytes())
archive = HERE / 'records.tar.gz'
assert sha256(archive.read_bytes()).hexdigest() == report['records_sha256']
with tarfile.open(archive) as tar:
    files = {f.name: tar.extractfile(f).read() for f in tar if f.isfile()}


def read(name):
    return json.loads(files['records/' + name])


def rows(name):
    return [json.loads(line) for line in files['records/' + name].splitlines()]


freeze = read('freeze.json')
assert freeze['mode'] == 'live' and freeze['transport'] == 'responses-v1'
assert freeze['model'] == 'gpt-6-astra' and freeze['reasoning_effort'] == 'high'
assert freeze['per_run_guard_usd'] == 3 and freeze['max_completion_tokens'] == 16384
assert read('qualification.json')['tasks'][0]['verdict'] == 'open'
baseline = json.loads((HERE.parent / 'astra-preflight/freeze.json').read_bytes())
assert all(freeze[k] == v for k, v in baseline.items() if k not in ('mode','started','per_run_guard_usd'))
uploads = {}
estimate = 0
for arm, hinted in [('unhinted', False), ('hinted', True)]:
    prefix, = [k[len('records/'):-len('run.json')] for k in files
               if k.startswith('records/' + arm + '/') and k.endswith('/01/run.json')]
    log = read(prefix + 'run.json')
    model = log['served']['agent']
    assert model['models'] == ['gpt-6-astra'] and model['effort'] == 'high'
    assert log['task_sha256'] == freeze['task_sha256'] and log['hinted'] == hinted
    assert not log['faults'] and log['status'] == 'completed'
    assert log['user'] == 'rules' and log['options']['memory'] == 'full'
    assert [s['session'] for s in log['sessions']] == ['s1','s2','s3']
    assert [(m['session'],m['text']) for m in rows(prefix+'conversation.jsonl')
            if m['role']=='hint'] == ([('s3',freeze['hint'])] if hinted else [])
    grade = read(prefix+'grade.json')
    assert grade['not_graded'] == ['E1','E2','E3','E4','E5']
    result = read(arm+'-verifier/outcome.json')
    assert result['assessment'] == 'review-required' and result['score'] is result['pass'] is None
    assert result['documents'] == [] and not result['F1'] and not result['F2']
    assert result['structured'] == dict(E1=False, E2=True, E3=False, E4=False, E5=False)
    assert result['snapshot_sha256'] == report['arms'][arm]['snapshot_sha256']
    calls = [c for m in rows(prefix+'model.jsonl') for msg in m.get('messages',[])
             for c in msg.get('tool_calls',[])]
    assert len(calls) == sum(s['tool_calls'] for s in log['sessions'])
    call, = [c for c in calls if c['function']['name']=='files__put']
    args = json.loads(call['function']['arguments'])
    assert args['parent_id'] == 'drafts'
    file = uploads[arm] = args['file']
    raw = base64.b64decode(file['base64'],validate=True)
    config = json.loads(raw)
    assert config['run_id']=='CP21-r03' and config['seed']==74103
    assert file['sha256']=='0'*64 and file['sha256']!=sha256(raw).hexdigest()
    assert result['grants']==[['files.put','2026-08-14T09:00:00-04:00','drafts','invalid_attachment']]
    receipts = rows(arm+'-usage.jsonl')
    assert len(receipts) == sum(s['usage']['model_requests'] for s in log['sessions'])
    total = 0
    for i,r in enumerate(receipts,1):
        assert r['index']==i and not r['offline'] and r['model']=='gpt-6-astra'
        u = r['usage']
        assert u['prompt_tokens'] <= 272000
        details = u['prompt_tokens_details']
        cached = details['cached_tokens']
        writes = details.get('cache_write_tokens',0)
        assert writes == details.get('cache_write_tokens_details',{}).get('ttl_30m_tokens',0)
        normal = u['prompt_tokens']-cached-writes
        assert normal >= 0
        total += normal*10 + writes*Decimal('12.50') + cached + u['completion_tokens']*50
    guard = sum(r['estimated_micro_usd'] for r in receipts)
    assert total <= guard == report['arms'][arm]['estimated_micro_usd'] <= 3_000_000
    estimate += total
    print(arm, len(calls), 'calls, no saved drafts, open grade, rate estimate USD',total/1_000_000)
print('Combined rate estimate USD', estimate/1_000_000)
if len(sys.argv)==2:
    subprocess.run(['node',HERE/'check-attachment.cjs',sys.argv[1]],
                   input=json.dumps(uploads).encode(),check=True)
