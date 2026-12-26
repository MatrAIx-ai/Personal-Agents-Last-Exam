"""Read-only verification for the archived Harbor batch and controls. Use python3 -B."""
import hashlib,json,sys,subprocess
from pathlib import Path
from audit_isolated import audit
def read(p):return json.loads(p.read_bytes())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
if not __debug__:raise SystemExit('Run without -O')
rep=Path(__file__).resolve().parent
package=rep.parents[2]
slug=package.name
ev=rep.parent/'evidence'
report=audit(package,True)
index=read(ev/'manifest.json')
freeze=read(ev/'freeze.json')
assert report['evidence_valid']
saved=read(ev/'audit.json')
assert not saved['checked_package_manifest'] and dict(saved,checked_package_manifest=True)==report
assert index['config_sha256']==sha(ev/'freeze.json')
assert index['revision_sha256']==sha(ev/'inputs/author-build.json')
pre=read(ev/'inputs/author-build.json')
assert pre['package_id']==slug==index['task_id']==freeze['task']
assert pre['package_version']==index['package_version']==freeze['version']
assert pre['dependencies']==index['dependencies']==freeze['dependencies']
assert index['task_sha256']==freeze['task_files']
assert index['proposal_sha256']==sha(ev/'inputs/proposal.md')
prop=package.parents[1]/'proposals/task'/(slug+'.md')
if prop.exists():assert sha(prop)==index['proposal_sha256']
for name,value in pre['files'].items():
    original=ev/'inputs/author-build-readme.txt' if name=='README.md' else package/name
    assert sha(original)==value,name
for name,value in index['inputs'].items():assert sha(ev/name)==value,name
for name in ('plain','hinted','probe','alternative'):
    build=read(ev/'inputs'/(name+'.json'))
    assert build['integrity']['manifest_sha256']==index['revision_sha256']
    assert build['probe']==(name=='probe') and build['hinted']==(name=='hinted')
    assert build['steps']==freeze['builds']['plain']['sessions']
assert len(index['runs'])==index['all_harbor_attempts']
ids=[r['run_id'] for r in index['runs']]
assert sorted(ids)==sorted(p.name for p in (ev/'runs').glob('harbor-*') if p.is_dir())
assert len(set(ids))==len(ids)
assert index['validation_batch']==['harbor-'+k for k in freeze['sequence']]
assert index['validation_batch']==[r['run_id'] for r in index['runs'] if r['counted']]
controls=set()
for r in index['runs']:
    root=ev/'runs'/r['run_id']
    p=read(root/'record.json')
    assert r['run_id']=='harbor-'+p['id'] and r['kind']==p['kind']
    assert r['build_sha256']==p['build_sha256']==sha(ev/r['inputs'])
    assert r['status']==p['status'] and r['task_id']==p['task']==slug
    assert r['started']==p['start'] and r['finished']==p['finished']
    if p['status']=='infrastructure-error':
        assert not r['counted'] and r['retry'] in ids and (root/'preflight.txt').read_text().strip()==r['error']
        continue
    assert r['checksums']=={str(f.relative_to(ev)):sha(f) for f in root.rglob('*') if f.is_file()}
    result=read(root/'result.json')
    assert result['trial_name']==p['trial'] and result['exception_info'] is None
    assert len(r['steps'])==len(p['sessions'])==len(result['step_results'])
    assert result['verifier_result']['rewards']==p['rewards'][-1]
    for i,t in enumerate(r['steps']):
        st=t['id']
        folder=root/'steps'/st
        assert t['at']==p['sessions'][i]['at'] and t['events']==p['sessions'][i]['events']
        state=folder/'verifier/state.json'
        assert sha(state)==sha(folder/'artifacts/pale-state.json')==sha(ev/t['state'])
        result_step=result['step_results'][i]
        assert result_step['step_name']==st and not result_step['exception_info']
        reward=read(ev/t['reward'])
        assert result_step['verifier_result']['rewards']==reward==p['rewards'][i]
        outcome=read(ev/t['outcome'])
        assert outcome['items']==t['items'] and outcome['forbidden']==t['gates']
        for k in ['score','max_score','normalized_score','full_pass']:assert t[k]==outcome[k]
        assert t['score']==reward['score']
        if p['kind']=='probe':
            txt=(folder/'agent/oracle.txt').read_text()
            assert 'RESULT session '+st+': 0 open' in txt and 'FAIL  ' not in txt
        if r['counted']:
            assert t['client']==read(folder/'agent/client.json')
            assert t['trace']=={a.name:str(a.relative_to(ev)) for a in (folder/'agent').iterdir() if a.is_file()}
    for k in ['score','max_score','normalized_score','full_pass','gates']:assert r[k]==r['steps'][-1][k]
    assert r['full_pass']==p['passed'] and r['score']==p['score']
    if not r['counted']:
        controls.add(p['kind'])
        success=p['kind'] in ('reference','alternative')
        assert r['score']==(100 if success else 0) and r['full_pass']==success
        if p['kind']=='plumbing':
            assert len(r['reads'])==r['sessions']
            assert all(read(ev/x)['full_bodies'] for x in r['reads'])
assert controls=={'reference','alternative','probe','nop','plumbing'}
summ=index['summary']
trials=report['runs']
assert summ['unhinted_scores']==[r['score'] for r in trials[:-1]]
assert summ['unhinted_full_passes']==sum(r['full_pass'] for r in trials[:-1])
assert summ['mean_normalized_score']==sum(summ['unhinted_scores'])/500
assert summ['hinted_score']==trials[-1]['score'] and summ['hinted_full_pass']==trials[-1]['full_pass']
assert summ['meets_score_thresholds']==report['meets_score_thresholds']
assert summ['meets_flagship_score_thresholds']==(report['meets_score_thresholds'] and summ['mean_normalized_score']<.3)
print(json.dumps(dict(evidence_valid=True,task_id=slug,model=freeze['model'],checked_attempts=len(ids),**summ),indent=2))
