import base64, json, subprocess as sp, sys, tempfile, hashlib, time
from pathlib import Path
root=Path(__file__).resolve().parent
job=sys.argv[1]
trace=root/'traces'/job
trial,=[p for p in (root/'jobs'/job).iterdir() if (p/'steps').is_dir()]
mode='hinted' if job.startswith('hint') else 'normal'
target=root/mode/'bistro-reunion-seating-rebook'
def docker(*args,data=None):
    return sp.run(['docker',*map(str,args)],input=data,stdout=sp.PIPE,stderr=sp.PIPE,check=True).stdout
def read(p): return json.loads(p.read_bytes())
def comparable(state):return dict(chat=state['chat'],apps={k:a['data'] for k,a in state['apps'].items()})
def sha(o):return hashlib.sha256(json.dumps(o,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def main():
    result={}
    image=(root/(mode+'.image')).read_text().strip()
    cid=docker('run','-d','--network','none',image,'sleep','900').decode().strip()
    try:
        for s in ('s1','s2','s3'):
            docker('exec','-u','agent','-i',cid,'pale-session',data=(target/'steps'/s/'workdir/.pale-step.json').read_bytes())
            def run(batch):
                arg=base64.b64encode(json.dumps(batch).encode()).decode()
                return json.loads(docker('exec','-u','agent',cid,'node','-e',(root/'mcp.cjs').read_text(),arg))
            n=0; same=0; batch=None
            records=[json.loads(l) for l in (trace/s/'trajectory.jsonl').read_text().splitlines()]
            assert records[-1]['kind'] in ('finish','stop')
            assert run([dict(name='chat.history',args={})])[0]==records[0]['chat']
            for row in records:
                if row['kind']=='calls':
                    assert batch is None
                    batch=row['batch']
                if row['kind']=='observations':
                    outs=run(batch)
                    assert len(outs)==len(batch)==len(row['results'])
                    for recorded,actual in zip(row['results'],outs):
                        n+=1
                        if recorded==actual:same+=1
                    batch=None
            assert batch is None
            state='/var/pale/collect/state.json'
            docker('exec','-u','root',cid,'node','/opt/pale-task/pale-task.cjs','snapshot',state)
            orig=trial/'steps'/s/'verifier'
            with tempfile.TemporaryDirectory() as d:
                dst=Path(d)
                docker('cp',cid+':'+state,dst/'state.json')
                actual=comparable(read(dst/'state.json'))
                ok=actual==comparable(read(orig/'state.json'))
                vc=docker('create','--network','none',image,'bash','/tests/test.sh').decode().strip()
                try:
                    docker('cp',target/'tests',vc+':/tests')
                    docker('cp',dst/'state.json',vc+':'+state)
                    docker('start','-a',vc)
                    for file in ('outcome.json','reward.json'):
                        docker('cp',vc+':/logs/verifier/'+file,dst/file)
                    match=all(read(orig/p)==read(dst/p) for p in ['outcome.json','reward.json'])
                finally:docker('rm','-f',vc)
            result[s]=dict(calls=n,identical_observations=same,business_state_matches=ok,grade_matches=match,state_sha256=sha(actual))
            print(s,result[s],flush=True)
            (trace/'replay.json').write_text(json.dumps(result,indent=2)+'\n')
    finally:docker('rm','-f',cid)
    assert all(x['business_state_matches'] and x['grade_matches'] and x['identical_observations']==x['calls'] for x in result.values())
if __name__=='__main__':main()
