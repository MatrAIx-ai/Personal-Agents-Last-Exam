"""Regrade the post-approval Harbor snapshots from the task repository. No provider access."""
from collections import Counter
import re, gzip, hashlib, json, subprocess, tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
read=lambda p:json.loads(p.read_bytes())
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
report=read(here/'manifest.json')
task=report['task']
package=here.parents[2]
tests=package/'tasks'/task/'tests'
reference=read(here/'inputs.json')
for f,h in reference['files'].items():
    assert digest(package/f)==h, f
assert digest(here/'inputs.json')==report['input_manifest_sha256']
ctx=tests.parent/'context'
sessions=re.findall(r'^  - id: s[0-9]+\n    at: (.+)$',(ctx/'timeline.yaml').read_text(),re.M)
assert len(sessions)==report['sessions']
events=[read(f) for f in (ctx/'events').glob('*.json')]
assert len(events)==len(sessions)-1
seed=tests.parent/'environment/workspace'
initial={m['id'] for m in read(seed/'mail/seed.json')['messages']}
assert len({r['id'] for r in report['runs']})==len(report['runs'])
for row in report['runs']:
    path=here/row['artifact']
    assert digest(path)==row['sha256'], path
    record=json.loads(gzip.decompress(path.read_bytes()))
    if row['status']!='valid':
        print(row['id'],row['status'])
        if 'observed_unscored_reward' not in row or not row['observed_unscored_reward']:
            continue
    assert record['trial_name']==row['id']
    assert len(record['steps'])==report['sessions']
    for i,s in enumerate(record['steps'],1):
        assert s['id']=='s'+str(i)
        apps=s['state']['apps']
        moment=sessions[i-1]
        assert moment==row['simulated_steps'][i-1]
        assert all(apps[a]['virtual_now']==moment for a in ('notes','files','mail'))
        messages={m['id']:m for m in apps['mail']['data']['messages']}
        assert initial.issubset(messages)
        for event in events:
            payload=event['payload']
            assert (payload['id'] in messages)==(event['at']<=moment)
            if payload['id'] in messages:
                assert messages[payload['id']]['body']==payload['body']
        if row['kind']!='reference':
            assert s['client']['metadata']['cli_timeout']==600
            assert s['client']['metadata']['effort']=='high'
            assert all('event' in x for x in s['tools'])
            assert s['client']['metadata']['model']==row['model']
            if s['id'] in row.get('incomplete_sessions',[]):
                assert row['status']!='valid' and s['client']['status']=='incomplete'
                calls=s['client'].get('read_only_discovery',[])
                if not calls:
                    miss=s['client']['missing_completion_events']
                    assert {x['event'] for x in miss}=={x['event'] for x in s['tools'] if 'completion_event' not in x}
                    assert all(x['tool']=='chat.history' for x in miss)
                for call in calls:
                    assert call['tool'] in ('list_mcp_resources','list_mcp_resource_templates')
                    obj=json.loads(call['result']['content'][0]['text'])
                    assert not obj.get('resourceTemplates')
                    assert all(r['server']=='files' and r['uri'].startswith('pale://task/files/') for r in obj.get('resources',[]))
            else:
                assert s['client']['status']=='complete'
            assert s['instruction'].count((tests/'hints.md').read_text().strip())==int(row['kind']=='hint')
            assert all(x.get('returned') and x.get('error') is None for x in s['tools'])
            if s['client']['status']=='complete':
                assert Counter(x['tool'] for x in s['tools'])==s['client']['metadata']['tools']
        with tempfile.TemporaryDirectory() as d:
            state=Path(d)/'state.json'
            state.write_text(json.dumps(s['state']))
            subprocess.run(['node',tests/'test_outcomes.cjs',state,d],stdout=subprocess.DEVNULL,check=True)
            for key in ('reward','outcome'):
                assert read(Path(d)/(key+'.json'))==s[key],(path,key)
    assert s['reward']==row.get('reward',row.get('observed_unscored_reward'))==record['verifier_result']['rewards']
    print(row['id'],row['kind'],s['reward']['score'],s['reward']['pass'])
for model,stats in report['results'].items():
    valid=[r for r in report['runs'] if r.get('model')==model and r['status']=='valid']
    blind=[r for r in valid if r['kind']=='blind']
    hint=[r for r in valid if r['kind']=='hint']
    assert len(blind)==5 and len(hint)==1
    assert sorted(r['index'] for r in blind)==[1,2,3,4,5]
    scores=[r['reward']['score'] for r in sorted(blind,key=lambda x:x['index'])]
    passes=sum(r['reward']['pass'] for r in blind)
    assert scores==stats['scores'] and passes==stats['passes']
    assert sum(scores)==stats['mean_percent']
    h=hint[0]['reward']
    assert h['score']==stats['hint']
    assert stats['qualifies']==bool(not passes and sum(scores)<50 and h['score']==20 and h['pass'])
    print(model,stats)
