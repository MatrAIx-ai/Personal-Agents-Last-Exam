"""Carry stopped model attempts alongside the completed development history, with no score."""
from pathlib import Path
from datetime import datetime
import gzip,hashlib,json,tarfile
def require(value,detail):
    if not value:raise ValueError(detail)
def digest(data):return hashlib.sha256(data).hexdigest()
def encode(data):return gzip.compress(data,mtime=0)
def read(f):return json.loads(f.read_bytes())
def files(path,base):return {str(f.relative_to(base)):digest(f.read_bytes()) for f in sorted(path.rglob('*')) if f.is_file()}
def collect(root,prefix):
    stopped={}
    for path in sorted((root/'release').glob(prefix+'*/result.json')):
        release=read(path)
        if release['ok'] is True:continue
        version=path.parent.name
        require(release['ok'] is False and release['exit_code']!=0 and not release['deliverables'],'unexpected release state')
        receipts=[root/'interruptions'/(version+'-'+mode+'.json') for mode in ('unhinted','hinted') if (root/'interruptions'/(version+'-'+mode+'.json')).is_file()]
        require(len(receipts)==1,'missing or duplicate failed-attempt receipt for '+version)
        stopped[version]=receipts[0]
    recorded={p for p in (root/'interruptions').glob(prefix+'*.json') if p.name.endswith(('-hinted.json','-unhinted.json'))}
    require(recorded==set(stopped.values()),'unmatched failed-attempt receipt')
    return stopped
def append_stops(root,prefix,slug,proof):
    runs=[]
    for tag,path in collect(root,prefix).items():
        row=read(path)
        name=path.stem
        arc=path.with_suffix('.tar.gz')
        ref=root/'candidates'/tag
        plan=read(ref/'batch.json')
        check=read(ref/'control-checks.json')
        require(row['name']==name==tag+'-unhinted' and row['tag']==tag==plan['tag'] and plan['task']==slug,'identity')
        require(row['score'] is None and row['included_for_difficulty'] is False and row['started_unhinted']==1 and row['started_hinted']==0,'invalid score')
        require(row['partial_usage_only'] is True and row['extra_api_usd']==0 and row['completed_rollouts']==0,'invalid cost or status')
        require(digest(arc.read_bytes())==row['archive_sha256'],'archive mismatch')
        require(all(digest((ref/k).read_bytes())==v for k,v in check['files'].items()),'control mismatch')
        rid=row['trial']
        require(Path(rid).name==rid and rid.startswith(slug+'__'),'invalid trial name')
        with tarfile.open(arc) as z:
            raw=lambda k:z.extractfile(k).read()
            tr='job/'+rid+'/'
            result=json.loads(raw(tr+'result.json'))
            require(result['trial_name']==rid and result['finished_at']==row['finished'] and row['started']==result['started_at'],'terminal receipt mismatch')
            require(raw('release/result.json')==(root/'release'/tag/'result.json').read_bytes(),'different release')
            require(raw('batch.json')==(ref/'batch.json').read_bytes() and row['batch']==digest(raw('batch.json'))==json.loads(raw('release/result.json'))['batch'],'batch mismatch')
            require(row['manifest']==plan['manifest_sha256']==digest((ref/'lifepacks'/slug/'manifest.json').read_bytes()),'manifest mismatch')
            first,last=result['step_results']
            require(first['exception_info'] is None and last['exception_info']['exception_message']==row['session_error']=='allowance reserve stop','missing stage failure')
            vp=proof/'versions'/tag
            vp.mkdir(parents=True)
            (vp/'batch.json').write_bytes(raw('batch.json'))
            pkg=ref/'lifepacks'/slug
            for key in read(pkg/'manifest.json')['files']:
                if key.startswith('tasks/'+slug+'/') or key=='authoring/review.md':
                    dest=vp/(key+'.gz')
                    dest.parent.mkdir(parents=True,exist_ok=True)
                    dest.write_bytes(encode((pkg/key).read_bytes()))
            dst=proof/'runs'/rid
            dst.mkdir(parents=True)
            error='Included subscription quota reached during session two. Its terminal usage receipt is missing. No final model score or hinted trial.'
            failure=dict(category='subscription-limit',started=True,completed=False,step='s2',error=error,score=None,attempted_hinted=False,valid_for_difficulty=False)
            (dst/'failure.json').write_text(json.dumps(failure,indent=2)+'\n')
            for i in (1,2):
                step=tr+f'steps/s{i}/'
                here=dst/f's{i}';here.mkdir()
                trace=raw(step+f'agent/visible-{i}.jsonl')
                (here/'visible.jsonl.gz').write_bytes(encode(trace))
                (here/'state.json.gz').write_bytes(encode(raw(step+'verifier/state.json')))
            run=dict(scope='development',type='model',label='interrupted',version=tag,task_id=slug,run_id=rid,trial_id=result['id'],
                     directory=str(dst.relative_to(proof)),batch_sha256=row['batch'],started_at=row['started'],finished_at=row['finished'],
                     wall_seconds=(datetime.fromisoformat(row['finished'])-datetime.fromisoformat(row['started'])).total_seconds(),
                     model=plan['model'],seed=plan['seed'],agent=plan['agent'],task_checksum=result['task_checksum'],max_retries=plan['max_retries'],
                     session_count=2,completed_sessions=1,valid_for_difficulty=False,rewards=None,hinted=False,api_cost_usd=0,
                     usage=[q['observed_usage'] for q in row['sessions']],partial_usage_only=True,errors=[error],
                     openings=plan['openings']['unhinted'],files=files(dst,proof))
            verify_stop(proof,run)
            runs.append(run)
    return runs

def verify_stop(proof,run):
    require(run['scope']=='development' and run['type']=='model' and run['label']=='interrupted','wrong classification')
    require(run['rewards'] is None and run['valid_for_difficulty'] is False and run['partial_usage_only'] is True and run['hinted'] is False,'attempt cannot be scored')
    require(run['session_count']==2 and run['completed_sessions']==1 and len(run['usage'])==2,'inconsistent usage')
    vp=proof/'versions'/run['version']
    plan=read(vp/'batch.json')
    require(plan['task']==run['task_id'] and plan['tag']==run['version'] and plan['model']==run['model'] and digest((vp/'batch.json').read_bytes())==run['batch_sha256'],'wrong inputs')
    folder=proof/'runs'/run['run_id']
    require(str(folder.relative_to(proof))==run['directory'] and files(folder,proof)==run['files'],'file list mismatch')
    fail=read(folder/'failure.json')
    require(fail['step']=='s2' and fail['valid_for_difficulty'] is False and fail['completed'] is False and fail['score'] is None and fail['error']==run['errors'][0],'incorrect reason')
    for i in (1,2):
        p=folder/f's{i}'
        rows=[json.loads(l) for l in gzip.decompress((p/'visible.jsonl.gz').read_bytes()).splitlines()]
        require(digest(rows[0]['instruction'].strip().encode())==plan['openings']['unhinted'][i-1] and rows[0]['model']==plan['model'],'mismatched opening')
        allowed={'instruction','model','method','session','utc','effort','visible_apps','tools','isolated','inherited','at','assistant','request','result','ok','usage','final_usage','calls','status'}
        require(all(set(r)<=allowed and (r.get('isolated',True) and not r.get('inherited')) for r in rows),'unexpected metadata')
        require([r['usage'] for r in rows if 'usage' in r][-1]==run['usage'][i-1],'inconsistent usage counters')
        require(sum('final_usage' in r for r in rows)==int(i==1),'missing or unexpected completion')
        state=json.loads(gzip.decompress((p/'state.json.gz').read_bytes()))
        require(state['task_id']==plan['task'] and state['session']['opened']==['s1','s2'][:i],'wrong session')
        task=vp/'tasks'/plan['task']
        for name,app in state['apps'].items():
            data=gzip.decompress((task/'environment/workspace'/name/'seed.json.gz').read_bytes())
            require(app['initial_data']==json.loads(data),'app seed mismatch')
        from timed_event import verify_event
        verify_event(i,state,json.loads(gzip.decompress((task/'context/events/update.json.gz').read_bytes())))

def verify_stops(proof,manifest):
    expected=manifest['interrupted_attempts']
    failures=[r for r in manifest['runs'] if r.get('label')=='interrupted']
    require(len(expected)==len(set(expected))==len(failures) and set(expected)=={r['run_id'] for r in failures},'interruption ledger mismatch')
    require(set(expected)=={p.parent.name for p in (proof/'runs').glob('*/failure.json') if read(p).get('category')=='subscription-limit'},'orphan failure receipt')
    require(not set(expected).intersection(manifest['qualification_attempts']),'interruption counted as qualification')
    for r in failures:verify_stop(proof,r)
