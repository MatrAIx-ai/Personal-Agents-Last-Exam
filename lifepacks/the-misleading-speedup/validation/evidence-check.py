"""Ephemeral transport fixtures only. No network access or evaluation runs."""
import json,gzip,hashlib,tempfile,subprocess,os
from pathlib import Path
from formal import export, ROOT, EV, MODEL, LOCK, read, save, sha
V=ROOT/'validation'
def build(w,tag,variant):
    hint=(ROOT/'tasks'/ROOT.name/'tests/hints.md').read_text().strip()
    rec=w/'attempts'/tag
    rec.mkdir(parents=True)
    (rec/'start').write_text('2026-01-01T12:00:00Z')
    (rec/'end').write_text('2026-01-01T12:00:10Z')
    (rec/'exit').write_text('0')
    (w/(tag+'.ok')).touch()
    trial=w/'jobs'/tag/'synthetic'
    trial.mkdir(parents=True)
    save(trial/'result.json',{'exception_info':None,'reward_valid':True})
    def response(role,sid,content):
        label='fixture-'+tag+sid+role
        receipt=dict(role=role,run=tag,response=hashlib.sha256(label.encode()).hexdigest(),request_id=label,
            usage=dict(prompt=10,cached=5,output=2,usd=0),
            routing=dict(model=MODEL,deployment_sha256=LOCK['route']['id_sha256'],base_sha256=LOCK['api_base_sha256'],
                         lite_version=LOCK['litellm_version'],fallbacks='0'),cache_hit=None)
        save(w/'receipts'/(label+'.json'),receipt)
        return dict(model=MODEL,id=label,usage=dict(prompt_tokens=10,completion_tokens=2,cache_read_input_tokens=5),
             choices=[dict(finish_reason='stop',message=dict(content=content))])
    for sid in ['s1','s2']:
        src=EV/'runs'/('harbor-'+variant)/sid
        step=trial/'steps'/sid
        for name in ['agent','verifier','artifacts']:(step/name).mkdir(parents=True)
        data=gzip.decompress((src/'state.json.gz').read_bytes())
        (step/'artifacts/pale-state.json').write_bytes(data)
        (step/'verifier/state.json').write_bytes(data)
        log=[dict(messages=[dict(role='system',content=hint if tag.startswith('hinted') else 'fixture')]),
             dict(reply=response('agent',sid,'fixture'))]
        (step/'agent/calls.jsonl').write_text(''.join(json.dumps(x)+'\n' for x in log))
        outcome=read(src/'outcome.json')
        outcome['profile']='semantic'
        items=outcome['items']
        if items:
            for i,c in enumerate(outcome['claims']): c.update(index=i,quote=items[i]['text'])
            js="const s=require('./semantic.cjs'),p=s.request('records',JSON.parse(process.argv[1]),process.argv[2]);console.log(JSON.stringify({payload:p,sha256:s.hash(p)}))"
            doc=json.loads(subprocess.check_output(['node','-e',js,json.dumps(items),MODEL],cwd=ROOT/'tasks'/ROOT.name/'tests'))
            doc['reply']=response('judge',sid,json.dumps(dict(claims=outcome['claims'])))
            save(step/'verifier/judge-records.json',doc)
        save(step/'verifier/outcome.json',outcome)
        save(step/'verifier/reward.json',read(src/'reward.json'))

def test():
    with tempfile.TemporaryDirectory() as temp:
        root=Path(temp)
        w=root/'mock'
        (w/'receipts').mkdir(parents=True)
        (w/'input.sha256').write_text(sha(ROOT/'manifest.json'))
        build(w,'plain-1','nop')
        build(w,'hinted-1','reference')
        fail=w/'attempts/plain-2'
        fail.mkdir()
        (fail/'start').write_text('2026-01-01T12:00:00Z')
        out=root/'evidence'
        export(out,[w])
        doc=read(out/'manifest.json')
        s=doc['summary']
        assert (s['n'],s['passes'],s['mean_percent'],s['errors'])==(1,0,0,['b1-plain-2'])
        assert s['hinted'][0]['score']==100
        assert all(t['usage']['cache_fraction']==0.5 for t in doc['runs'] if t.get('reward_valid'))
        def reject():
            r=subprocess.run(['node',V/'verify.cjs',out],capture_output=True)
            assert r.returncode and b'AssertionError' in r.stderr
        f=out/'runs/b1-hinted-1/s2/judge-records.json'
        before=f.read_bytes()
        j=read(f);j['sha256']='unrelated'
        save(f,j)
        reject()
        row=next(x for x in doc['runs'] if x['run_id']=='b1-hinted-1')
        key=str(f.relative_to(out))
        row['artifacts'][key]=sha(f);save(out/'manifest.json',doc)
        reject()
        f.write_bytes(before);row['artifacts'][key]=sha(f)
        doc['summary']['n']=2;save(out/'manifest.json',doc)
        reject()
        print('PASS synthetic only: controls, semantic records, hint, no-op, interruption, usage, cache, tamper, foreign binding and denominator')
if __name__=='__main__':test()
