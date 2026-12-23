"""Check the 1.0.0 snapshot, compare task/client inputs and run both verifiers offline."""
from pathlib import Path
from copy import deepcopy
import sys,json,importlib.util,gzip,hashlib
if not __debug__:raise SystemExit('Run without -O')
sys.dont_write_bytecode=True
slug='river-letters'
demo=Path(__file__).resolve().parents[1]
current=demo.parents[1]
old=demo/'previous/1.0.0/lifepacks'/slug
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def evidence(root):return root/'demo'/slug/'evidence'
def verifier(root,name):
    path=root/'tasks'/slug/'tests/test_outcomes.py'
    spec=importlib.util.spec_from_file_location(name,path)
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.grade_snapshot
def files(p):return {str(x.relative_to(p)):sha(x) for x in sorted(p.rglob('*')) if x.is_file()}
def compare():
    assert files(old)==dict(read(old/'manifest.json')['files'], **{'manifest.json':sha(old/'manifest.json')})
    a,b=evidence(old),evidence(current)
    oldfreeze,newfreeze=read(a/'freeze.json'),read(b/'freeze.json')
    assert oldfreeze['version']=='1.0.0' and newfreeze['version']=='1.0.1'
    diffs={k for k in oldfreeze.keys()|newfreeze.keys() if newfreeze.get(k)!=oldfreeze.get(k)}
    assert diffs=={'created','version','task_files','builds'},diffs
    for arm in ('plain','hinted'):
        for key in ('requests','sessions','runtime_revision','adapter'):
            assert oldfreeze['builds'][arm][key]==newfreeze['builds'][arm][key],(arm,key)
    assert len(oldfreeze['sequence'])==6
    assert (old.parent.parent/'proposals/task'/f'{slug}.md').read_bytes()==(b/'inputs/proposal.md').read_bytes()
    for root,fr in [(old,oldfreeze),(current,newfreeze)]:
        assert files(root/'tasks'/slug)==fr['task_files']
    changes=sorted(k for k in oldfreeze['task_files'] if oldfreeze['task_files'][k]!=newfreeze['task_files'][k])
    assert changes==['task.toml','tests/test_outcomes.py']
    g0,g1=verifier(old,'v100'),verifier(current,'v101')
    checks=[]
    for rid in oldfreeze['sequence']:
        folder=a/'runs'/('harbor-'+rid)/'steps/s1/verifier'
        snap=read(folder/'state.json')
        result0,result1=g0(snap),g1(snap)
        assert result1==result0==read(folder/'outcome.json')
        checks.append(dict(run_id='1.0.0/harbor-'+rid,state_sha256=sha(folder/'state.json'),
                           original_score=result0['score'],rescore=result1['score'],identical_outcome=True))
    locals_=sorted((a/'runs').glob('local-*/state.json.gz'))
    assert len(locals_)==37
    for f in locals_:
        snap=read(f)
        assert g1(snap)==g0(snap)==read(f.with_name('outcome.json')),f.name
    controls=read(b/'validation/controls.json')['language_regressions']
    assert len(controls)==76
    examples=[]
    for row in controls:
        source=b/'runs'/row['source']/'state.json.gz'
        snap=read(source)
        message,=[m for m in snap['chat']['messages'] if m['id']==row['message_id']]
        assert message['role']=='assistant'
        message['text']=row['text']
        first,second=g0(snap),g1(snap)
        assert second['score']==row['expected']==row['score']
        assert second['full_pass']==row['full_pass']
        assert first['forbidden']==second['forbidden']
        assert first['items']['E2']==second['items']['E2']
        examples.append(dict(history=row['source'],text=row['text'],target=row['expected'],
                             old=first['score'],new=second['score'],changed=first['score']!=second['score']))
    return dict(schema='river-letters.version-comparison/1.0',original='1.0.0',current='1.0.1',
                original_manifest_sha256=sha(old/'manifest.json'),original_evidence_sha256=sha(a/'manifest.json'),
                original_freeze_sha256=sha(a/'freeze.json'),current_freeze_sha256=sha(b/'freeze.json'),
                task_changes=changes,unchanged_requests_and_model_config=True,previous_rollout_rescores=checks,
                counts_toward_current_batch=False,unchanged_previous_scripted=37,language_checks=len(examples),
                corrected_count=sum(x['changed'] for x in examples),examples=examples)
if __name__=='__main__':
    data=compare()
    dest=evidence(current)/'version-comparison.json'
    if sys.argv[1:]==['--create'] and not dest.exists():
        dest.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
    else:assert read(dest)==data
    print('Version check passed. 6 archived model and 37 scripted results unchanged. '
          f'{data["corrected_count"]} corrected cases among {data["language_checks"]} language checks.')
