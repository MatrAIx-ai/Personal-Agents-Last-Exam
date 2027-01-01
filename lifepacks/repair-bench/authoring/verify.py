"""Recompute both sessions of the validation batch without a network, model, or user account."""
import json,hashlib,gzip,subprocess,tempfile,sys
from pathlib import Path
pkg=Path(__file__).resolve().parents[1]
slug=pkg.name
task=pkg/'tasks'/slug
proof=pkg/'demo'/slug/'evidence'
def read(f):return json.loads(f.read_bytes())
def h(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def raw(f):return gzip.decompress(f.read_bytes())
def check():
    m=read(proof/'manifest.json')
    assert m['task_id']==slug
    assert len({r['run_id'] for r in m['runs']})==len(m['runs'])
    from interrupted_evidence import verify_stops
    verify_stops(proof,m)
    from archives import verify_versions
    verify_versions(proof,m)
    assert sorted(m['qualification_attempts'])==sorted(r['run_id'] for r in m['runs'] if r['scope']=='current' and r['type']=='model')
    assert {str(f.relative_to(pkg)):h(f) for f in task.rglob('*') if f.is_file()}==m['task_files']
    assert {str(f.relative_to(pkg)):h(f) for f in pkg.rglob('*') if f.is_file() and f!=pkg/'manifest.json'}==read(pkg/'manifest.json')['files']
    for source,out in [('contrast','preference-check'),('coverage','history')]:
        assert json.loads(subprocess.check_output([sys.executable,'-B',pkg/'authoring'/(source+'.py')]))==read(proof/(out+'.json'))
    scores={};openings={}
    for r in m['runs']:
        if 'archive' in r:continue
        root=proof/r['directory']
        assert root.name==r['run_id']
        for path,digest in r['files'].items():assert h(proof/path)==digest
        if r['scope']!='current':continue
        for i in (1,2):
            here=root/f's{i}'
            snapshot=raw(here/'state.json.gz')
            state=json.loads(snapshot)
            assert state['task_id']==slug and state['session']['opened']==['s1','s2'][:i]
            for k,app in state['apps'].items():
                assert app['initial_data']==read(task/'environment/workspace'/k/'seed.json')
                assert app['virtual_now']==state['session']['at']
            from timed_event import verify_event
            verify_event(i,state,read(task/'context/events/update.json'))
            if r['type']=='model':
                seq=[json.loads(l) for l in raw(here/'visible.jsonl.gz').splitlines()]
                assert seq[0]['model']==r['model'] and seq[-1]['status']=='completed'
                assert seq[-1]['final_usage']==r['usage'][i-1]
                assert sum('request' in l for l in seq)==sum('result' in l for l in seq)==seq[-1]['calls']
                openings[r['hinted'],i]=seq[0]['instruction']
                assert hashlib.sha256(seq[0]['instruction'].strip().encode()).hexdigest()==r['openings'][i-1]
            with tempfile.TemporaryDirectory() as tmp:
                tmp=Path(tmp)
                (tmp/'state.json').write_bytes(snapshot)
                (tmp/'rubrics.json').write_bytes((proof/'rubrics.json').read_bytes())
                (tmp/'test_outcomes.cjs').write_bytes((task/'tests/test_outcomes.cjs').read_bytes())
                def replay(label,decision=None,bad=False):
                    out=tmp/label;out.mkdir()
                    cmd=['node',tmp/'test_outcomes.cjs',tmp/'state.json',out]
                    if decision is not None:cmd.append(decision)
                    proc=subprocess.run(cmd,capture_output=True,timeout=20)
                    if bad:
                        assert proc.returncode and b'AssertionError' in proc.stderr
                        return
                    assert proc.returncode==0,proc.stderr[:160]
                    assert read(out/'review-input.json')==read(here/'review-input.json')
                    for f in ['outcome.json','reward.json']:
                        assert read(out/f)==read((here if decision is None else here/'reviewed')/f)
                    return read(out/'reward.json')
                result=replay('screen')
                if i==2 and r['type']=='model' and read(here/'outcome.json')['review_required']:
                    choice=here/'span.json'
                    result=replay('review',choice)
                    bad=read(choice)
                    bad['packet_id']='different-packet'
                    (tmp/'mismatch.json').write_text(json.dumps(bad))
                    replay('bad',tmp/'mismatch.json',True)
                    bad=read(choice)
                    next(iter(bad['items'].values()))['citations'][0]['quote']='no such cited statement exists in this output'
                    (tmp/'mismatch.json').write_text(json.dumps(bad))
                    replay('bad-quote',tmp/'mismatch.json',True)
        assert result==r['rewards']
        if r['type']=='model':
            assert r['batch_sha256']==m['batch']['sha256'] and r['hinted'] not in scores
            scores[r['hinted']]=result
        print(r['run_id'],r['type'],result['score'])
    hint=(task/'tests/hints.md').read_text().strip()
    for i in (1,2):
        assert openings[True,i].count(hint)==1 and hint not in openings[False,i]
        assert openings[True,i].replace('\n\n'+hint,'')==openings[False,i]
    a,b=scores[False],scores[True]
    assert a['pass']==0 and a['reward']<.5 and b['pass']==1 and b['reward']==1 and all(not v for k,v in b.items() if k.startswith('F'))
    print('Validated one unhinted trial and one independent hinted trial. Earlier development runs are separate.')
if __name__=='__main__':
    if not __debug__:raise RuntimeError('Enable assertions to check the evidence')
    check()
