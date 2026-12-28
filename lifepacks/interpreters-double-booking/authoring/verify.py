"""Offline checks for the published run index, frozen inputs and tool observations."""
import datetime as dt
import gzip, hashlib, json
from pathlib import Path
if not __debug__:raise RuntimeError("Assertions required")
pack=Path(__file__).resolve().parents[1]
base=pack/'demo'/pack.name/'evidence'
task=pack/'tasks'/pack.name
batch=base/'batch'
def read(p):return json.loads(p.read_bytes())
def digest(b):return hashlib.sha256(b).hexdigest()
def sha(p):return digest(p.read_bytes())
def unpack(p):return gzip.decompress(p.read_bytes())
index=read(base/'manifest.json')
cfg=read(batch/'config.json')
assert index['task_id']==pack.name
assert cfg['dependencies']==read(pack/'manifest.json')['dependencies']
assert cfg['input_sha256']==sha(batch/'input.sha256')
assert cfg['build_sha256']==sha(batch/'build.sha256')
assert cfg['lock']==read(pack/'authoring/runtime/model-lock.json')
def locate(src):
    if src.startswith('cal'):return base/'calibration'/src
    if src.startswith('runtime599/'):return pack/'authoring/runtime'/src.split('/',1)[1]
    h,name=src.split('/',2)[1:]
    assert h==pack.name
    if name=='manifest.json':return batch/'frozen-package.json'
    if name=='README.md':return batch/'frozen-readme.md'
    return pack/name
# Verify both the original ledger and the declared packaging changes.
updates = {
    "tasks/interpreters-double-booking/tests/judge.json": [
        "dd6c74553befc921f7809ea792378db417d86cb128302a9230a8dcee46258ac6",
        "a942e6c4419f32e125c817ad0231d77a3303a95a0b4869a014f324868c8eccd8"
    ],
    "tasks/interpreters-double-booking/tests/test_outcomes.cjs": [
        "25a5a8d7da952962646813d65fbedf1d00158e187303f48e023e40e3b0d887e5",
        "cb9cfa786777f5e71baeecaaeca4a64d92575c1b2cf842245303e1f25ceae4dd"
    ],
    "tasks/interpreters-double-booking/tests/rubrics.yaml": [
        "aac1e187fcf423017b2ff2a56c40d2ed429deb2c69449b909db4dbc763227667",
        "03ff338ea8edb7abccfbe887a9a2284b67b611a0738b5df8337e99d85b9f8066"
    ],
    "authoring/runtime/transport.cjs": [
        "e9610b50bdad04aa286129526a2edc32b0f63bc8c5fce84794af6690b8890dd4",
        "1b290aa839f05e99a9d4fd440a671f636f13f52be90482f7ff2ccb85586ce777"
    ]
}
def verify_file(src, expected):
    file = locate(src)
    key = str(file.relative_to(pack))
    if key in updates:
        before, after = updates[key]
        assert expected == before, src
        expected = after
    assert sha(file) == expected, src
for pins in [batch/'input.sha256',*(base/'calibration').glob('cal*/pins.sha256')]:
    for row in pins.read_text().splitlines():
        expected,name=row.split('  ',1)
        verify_file(name,expected)
prior=read(batch/'frozen-package.json')
for k,v in prior['files'].items():verify_file('lifepacks/'+pack.name+'/'+k,v)
assert read(pack/'manifest.json')['package_version']==prior['package_version']
for i in ['cal1','cal2']:
    assert read(base/'calibration'/i/'labels.json')==read(base/'calibration/cal1/labels.json')
when=dt.datetime.fromisoformat(read(batch/'first-run-comment.json')['updated_at'])
lock=cfg['lock']
receipts=read(base/'receipts.json')
extra=read(base/'calibration/receipts.json')
assert len(receipts)==114 and len(extra)==28
assert len({r['response'] for r in receipts+extra})==len({r['request_id'] for r in receipts+extra})==142
for r in receipts+extra:
    a=r['routing']
    assert a['name']==a['model']==a['group']==cfg['model']
    assert a['lite_version']==lock['litellm_version'] and a['fallbacks']=='0'
    assert a['deployment_sha256']==lock['route']['id_sha256'] and a['base_sha256']==lock['api_base_sha256']
    assert str(r['cache_hit']).lower() not in ['1','true']
    assert r['usage']['status']=='completed'
def judge_id(j):
    x=read(j)
    body=dict(x['payload'],max_completion_tokens=4096,stream=False,reasoning_effort='medium',cache={'no-cache':True,'no-store':True})
    rid=digest(x['reply']['id'].encode())
    r,=[r for r in receipts+extra if r['response']==rid]
    assert r['role']=='judge' and r['request']==digest(json.dumps(body,allow_nan=False).encode())
    return rid
cal=[base/'calibration'/name/f'{i}.json' for name in ['cal1','cal2'] for i in range(9)]
cal+=list((base/'checks').glob('*/*/judge.json'))
assert sorted(map(judge_id,cal))==sorted(r['response'] for r in extra)
hint=cfg['hint']
assert hint==(task/'tests/hints.md').read_text().strip()
messages={};runs=index['runs'];unhinted=[];hinted=[]
assert len({r['trial_id'] for r in runs})==len(runs)==9
for run in runs:
    tag=run['run_id'];root=base/run['directory']
    assert run['artifacts']=={f.name:sha(f) for f in root.iterdir()}
    assert run['task_id']==pack.name and run['container']==(batch/(run['build']+'.id')).read_text().strip()
    if tag in ['plain-2','plain-3','plain-4','plain-5']:assert dt.datetime.fromisoformat(run['started_at'])>when
    rr=[r for r in receipts if r['run']==tag]
    ids=[]
    if (root/'judge.json').exists():ids.append(judge_id(root/'judge.json'))
    reward=read(root/'s2-reward.json')
    assert reward==run['reward'] and bool(reward['pass'])==run['passed']
    assert run['status']=='completed' and not run['infra_error']
    if run['run_type']=='unhinted':unhinted.append(reward)
    if run['run_type']=='hinted':hinted.append(reward)
    if run['run_type']=='reference':assert reward['pass'] and reward['score']==70
    if run['run_type']=='no-op':assert reward['score']==0
    for role in ['agent','judge']:
        actual=[r['usage'] for r in rr if r['role']==role]
        v=run['usage'][role]
        assert v['requests']==len(actual)
        for k in ['prompt','output','cached','usd']:assert abs(v[k]-sum(u[k] or 0 for u in actual))<1e-7
    for i,sid in enumerate(['s1','s2']):
        s=json.loads(unpack(root/(sid+'-state.json.gz')))
        assert s['session']['id']==sid
        apps=s['apps']
        mail={m['id']:m for m in apps['mail']['data']['messages']}
        for event in ['north','blue','bulletin']:
            m=read(task/'context/events'/(event+'.json'))['payload']
            if i==0 and event=='bulletin':assert m['id'] not in mail
            else:assert mail[m['id']]['body']==m['body']
        if i==0:sent={k:v for k,v in mail.items() if k.startswith('draft-') and v.get('sent_at')}
        else:assert all(mail[k]==m for k,m in sent.items())
        if not run['model']:continue
        lines=list(map(json.loads,unpack(root/(sid+'-calls.jsonl.gz')).splitlines()))
        start,=[x for x in lines if 'instruction' in x]
        system,user=start['messages']
        assert system['role']=='system' and user['role']=='user'
        assert system['content'].count(hint)==int(run['hint'])
        system['content']=system['content'].replace('\n\n'+hint,'')
        signature=[system,user,start['tools']]
        assert messages.setdefault(sid,signature)==signature
        actions=read(root/'actions.json')[i]['calls']
        obs=[x for x in lines if 'observation' in x]
        tools={}
        for row in lines:
            if 'reply' not in row:continue
            answer=row['reply']
            ids.append(digest(answer['id'].encode()))
            for call in answer['choices'][0]['message'].get('tool_calls') or []:
                tools[call['id']]=call['function']
        assert len(obs)==len(actions)==len(tools)
        for item,response in zip(actions,obs):
            tool=tools.pop(response['tool_call_id'])
            assert item['args']==json.loads(tool['arguments']) and item['tool']==tool['name']
        assert not tools
    assert sorted(ids)==sorted(r['response'] for r in rr)
    print(tag,reward['score'],reward['pass'],len(ids),'model responses')
assert len(unhinted)==5 and len(hinted)==1
assert all(r['score']==25 and not r['pass'] for r in unhinted)
assert hinted[0]['score']==70 and hinted[0]['pass']
print('0/5 unhinted, 125/350 points, 35.71%, independent hinted 70/70')
