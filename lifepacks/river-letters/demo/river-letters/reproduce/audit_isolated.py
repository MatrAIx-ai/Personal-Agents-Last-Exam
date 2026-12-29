#!/usr/bin/env python3
"""Offline audit for the two frozen PALE LifePacks. Use Python 3.9+.

python3 -B audit_isolated.py lifepacks/river-letters [--check-manifest]
Checks six recorded trials, including timeouts. JSON on stdout. A nonzero
exit means missing or inconsistent evidence. Difficulty is a separate result.
No model, Docker, Harbor, external packages or network access are needed.
"""
import argparse
import ast
import base64
import hashlib
import json
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

sys.dont_write_bytecode = True
GRADERS = {
    'river-letters': '33908d59947d68629eccae729941abdf030722746fe028bc54075dd48838d7cb',
    'returned-proofs': 'ad104349706689cc203e4d4cacfec9f4c5598cc785a2818ffff27a863eaa91c9',
}
RUNS = {f'unhinted-{i:02d}':'unhinted' for i in range(1, 6)}
RUNS['hinted-01'] = 'hinted'
TOOLS = {'list_files','read_file','save_file','list_notes','read_note','read_chat'}


def check(ok, why):
    if not ok:
        raise ValueError(why)


def read(p):
    return json.loads(p.read_bytes())


def lines(p):
    return [json.loads(line) for line in p.read_bytes().splitlines()]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def hashes(root):
    return {p.relative_to(root).as_posix():sha(p.read_bytes()) for p in sorted(root.rglob('*'))
            if p.is_file() and '__pycache__' not in p.parts and p.name != '.DS_Store'}


def at(stamp):
    value = datetime.fromisoformat(stamp.replace('Z', '+00:00'))
    check(value.utcoffset() is not None, 'Timestamp without UTC offset')
    return value


def clean(text):
    # The CLI transcript scrubs local paths, secrets and request IDs before export.
    text = re.sub(r'/(?:private|var|Users|home|tmp)/[^\s")]+','<local>',text)
    text = re.sub(r'(?i)\b(bearer\s+|sk-)[a-zA-Z0-9._-]+','<redacted>',text)
    return re.sub(r'\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b','<id>',text)


def check_inputs(pkg, slug, task, freeze, all_files):
    m = read(pkg/'manifest.json')
    if all_files:
        got = hashes(pkg)
        got.pop('manifest.json')
        check(got == m['files'], 'Package files differ from manifest.json')
    check(m['package_id']==slug==freeze['task'] and m['package_version']==freeze['version'], 'Package identity')
    check(m['tasks'][0]['proposal_url']==freeze['proposal'], 'Proposal URL')
    check(m['dependencies']==freeze['dependencies'], 'Dependency lock')
    check(freeze['sequence']==RUNS, 'Expected five unhinted runs and one hinted run')
    check(hashes(task)==freeze['task_files'], 'Task files differ from freeze.json')
    for key, value in freeze['task_files'].items():
        check(m['files']['tasks/'+slug+'/'+key]==value, f'Manifest mismatch for {key}')
    driver = pkg/'demo'/slug/'reproduce/harbor_driver'
    required = {'client.py','desk.py','batch.py','pale_agent.py','trial.py'}
    check(set(freeze['driver_files'])==required, 'Incomplete driver lock')
    for name, value in freeze['driver_files'].items():
        check(sha((driver/name).read_bytes())==value, f'Frozen driver mismatch for {name}')
    constants = {}
    for node in ast.parse((driver/'client.py').read_bytes()).body:
        if isinstance(node,ast.Assign) and isinstance(node.targets[0],ast.Name):
            key = node.targets[0].id
            if key in {'MODEL','TIMEOUT','EFFORT','PREFACE'}:
                constants[key] = ast.literal_eval(node.value)
    check(constants==dict(MODEL=freeze['model'],TIMEOUT=freeze['timeout_s_per_client'],
                          EFFORT=freeze['effort'],PREFACE=freeze['prompt_prefix']), 'Client constants')
    check(freeze['model']=='gpt-6-astra' and freeze['effort']=='low' and freeze['timeout_s_per_client']==240,
          'Unexpected model selection or resource budget')
    check(freeze['cli'] and re.fullmatch('[0-9a-f]{64}',freeze['cli_sha256']), 'CLI identity')
    check({s['name'] for s in freeze['tools']}==TOOLS and len(freeze['tools'])==len(TOOLS), 'Tool set')
    check(freeze['hint']==(task/'tests/hints.md').read_text(encoding='utf-8').strip(), 'Hint source')
    builds = freeze['builds']
    sessions = builds['plain']['sessions']
    timeline = (task/'context/timeline.yaml').read_text(encoding='utf-8')
    check(re.findall(r'^  - id: (s\d+)\n    at: (\S+)',timeline,re.M)==[(s['id'],s['at']) for s in sessions],
          'Session sequence or clock')
    check(set(builds)=={'plain','hinted'} and sessions==builds['hinted']['sessions'], 'Build sessions')
    for b in builds.values():
        check(set(b['requests'])=={s['id'] for s in sessions}, 'Incomplete request lock')
        check(b['integrity']['package_id']==slug and b['integrity']['package_version']==freeze['version'], 'Build identity')
        for dep in freeze['dependencies']:
            if 'content_snapshot' in dep:
                check(b['integrity']['dependencies'][dep['id']]=={k:dep[k] for k in ['revision','content_snapshot']},
                      'Build dependency '+dep['id'])
            if dep['id']=='pale-runtime':
                check(dep['revision']==b['runtime_revision'], 'PALE revision')
            if dep['id']=='harbor':
                check(dep['version']==freeze['harbor'], 'Harbor version')
    grader = task/'tests/test_outcomes.py'
    code = grader.read_bytes()
    check(sha(code)==GRADERS[slug], 'Unknown verifier source')
    # Execute only the pinned local verifier, never a driver, model output or shell script.
    scope = {'__name__':'pale_verifier', '__file__':str(grader)}
    exec(compile(code, str(grader), 'exec'), scope)
    return scope['grade_snapshot']


def snapshot(task, state, session, prior):
    sid, clock = session['id'],session['at']
    check((state['session']['id'],state['session']['at'])==(sid,clock), 'Snapshot clock')
    workspace = task/'environment/workspace'
    apps = state['apps']
    for app in ('files','notes'):
        check(apps[app]['virtual_now']==clock, 'App clock '+app)
        check(apps[app]['initial_data']==read(workspace/app/'seed.json'), 'Initial data '+app)
    expected_notes = read(workspace/'notes/seed.json')
    if task.name=='returned-proofs' and sid=='s2':
        event = read(task/'context/events/w31.json')
        check(session['events']==[event['event_id']] and at(event['at'])<=at(clock), 'Correction event')
        expected_notes['notes'].append(event['payload'])
    else:
        check(not session['events'], 'Unexpected event')
    check(apps['notes']['data']==expected_notes, 'Notes content or event application')
    app = apps['files']
    initial = app['initial_resources']['bundle']['blobs']
    for asset in read(workspace/'files/catalog.json')['assets']:
        raw = (workspace/'files'/asset['storage']['path']).read_bytes()
        check(base64.b64decode(initial[asset['asset_id']],validate=True)==raw, 'Initial file bytes')
    earlier = prior['apps']['files']['data'] if prior else app['initial_data']
    old = {f['id']:f['versions'] for f in earlier['files']}
    bundle = app['resources']['bundle']
    assets = {r['asset_id']:r['integrity']['sha256'] for r in bundle['catalog']['assets']}
    data = {f['id']:f for f in app['data']['files']}
    paths, writes, contents = {}, Counter(), {}
    for fid, obj in data.items():
        parent = obj
        parts = []
        while parent:
            check(len(parts)<len(data), 'Files parent cycle')
            parts.insert(0,parent['name'])
            parent = data.get(parent['parent_id'])
        name = '/'.join(parts)
        paths[fid] = name + ('/' if obj['kind']=='folder' else '')
        n = len(old.get(fid,[]))
        check(obj['versions'][:n]==old.get(fid,[]), 'File revision continuity')
        for i,v in enumerate(obj['versions']):
            aid = v['asset_id']
            blob = base64.b64decode(bundle['blobs'][aid],validate=True)
            check(sha(blob)==assets[aid], 'Wrong file digest')
            contents.setdefault(name,set()).add(blob.decode('utf-8').replace('\r\n','\n').replace('\r','\n'))
            if i>=n:
                check(v['at']==clock, 'Write outside session')
                writes[(fid,sha(blob))] += 1
    return paths, contents, writes


def check_tools(agent, cfg, events, state, before_answer, file_info):
    ledger = lines(agent/'ledger.jsonl')
    check(len(ledger)==cfg['calls'], 'Ledger count')
    check(sum(r['result']['isError'] for r in ledger)==cfg['tool_errors'], 'Tool error count')
    complete = [e['item'] for e in events if e['type']=='item.completed' and e['item'].get('type')=='mcp_tool_call']
    timeout = cfg['status']=='timeout'
    paths, contents, writes = file_info
    notes = state['apps']['notes']['data']['notes']
    pending = list(complete)
    for entry in ledger:
        check(entry['at']==cfg['clock'] and at(cfg['started'])<=at(entry['started'])<=at(entry['finished'])<=at(cfg['finished']),
              'Ledger clock')
        name, args = entry['call']['name'],entry['call']['arguments']
        result = entry['result']
        check(name in TOOLS and isinstance(args,dict), 'Unexpected tool')
        check(isinstance(result['isError'],bool) and len(result['content'])==1 and result['content'][0]['type']=='text',
              'Missing tool response')
        text = result['content'][0]['text']
        check(isinstance(text,str), 'Malformed response body')
        scrubbed = {k:clean(v) if isinstance(v,str) else v for k,v in args.items()}
        match = None
        for item in pending:
            if item.get('server')!='desk' or item.get('tool')!=name or (item.get('arguments') or {})!=scrubbed:
                continue
            content = (item.get('result') or {}).get('content')
            if content==[{'type':'text','text':clean(text)}] or (result['isError'] and item.get('error') and not content):
                match = item
                break
        if match is not None:
            pending.remove(match)
        else:
            check(timeout and entry is ledger[-1], f'CLI and ledger call or result mismatch for {name}')
        if result['isError']:
            continue
        if name in ('list_notes','read_note','read_chat'):
            reply = json.loads(text)
            check(reply['status']=='ok', 'Native tool status')
            if name=='read_chat':
                check(reply['messages']==[{k:m[k] for k in ('session','at','role','text')} for m in before_answer],
                      'Chat history mismatch')
            elif name=='read_note':
                check(reply['item']==next(n for n in notes if n['id']==args['id']), 'Notes read body')
            else:
                def visible(n):
                    keys = ('id','title','name','display_name','body','text','description','list',
                            'organization','notes','emails','phones','tags','groups')
                    fields = ' '.join(json.dumps(n.get(k,''),ensure_ascii=False,separators=(',',':')) for k in keys)
                    inactive = any(n.get(k) for k in ('archived','trashed','retracted'))
                    return (args.get('include_inactive') or not inactive) and args.get('query','').lower() in fields.lower()
                check(reply['items']==[n for n in notes if visible(n)], 'Native Notes list or full body')
        elif name=='list_files':
            check(set(text.splitlines())<=set(paths.values()) and text.strip(), 'Files listing')
        elif name=='read_file':
            check(text in contents.get(args['path'],set()), 'Files read response')
        elif name=='save_file':
            reply = json.loads(text)
            digest = sha(args['content'].encode())
            key = reply['id'],digest
            check(reply['name']==args['path']==paths[key[0]] and reply['sha256']==digest and writes[key]>0,
                  'Files write receipt or stored bytes')
            writes[key]-=1
    check(not pending, 'Missing tool call in ledger')
    check(not +writes or timeout or cfg['tool_errors'], 'File change without a save call')
    return dict(Counter(r['call']['name'] for r in ledger)),sum(writes.values())


def session_audit(folder, task, frozen, record, session, previous, grade):
    agent, verifier = folder/'agent',folder/'verifier'
    sid, clock = session['id'],session['at']
    state = read(verifier/'state.json')
    file_info = snapshot(task,state,session,previous)
    report = grade(state)
    check(report==read(verifier/'outcome.json'), 'Regraded outcome differs from stored outcome')
    reward = dict(score=report['score'],max_score=report['max_score'],reward=report['normalized_score'],
                  **{'pass':int(report['pass'])})
    points = {k:v['points'] for k,v in report['items'].items()}
    gates = {k:int(v['triggered']) for k,v in report['forbidden'].items()}
    reward.update(points,**gates)
    check(reward==read(verifier/'reward.json'), 'Reward fields')
    cfg,runtime = read(agent/'client.json'),read(agent/'runtime.json')
    for k in ['model','effort','cli','cli_sha256','seed']:
        check(cfg[k]==frozen[k], 'Frozen client '+k)
    check(cfg['timeout_seconds']==frozen['timeout_s_per_client'], 'Client timeout budget')
    check(cfg['clock']==runtime['at']==clock, 'Simulated runtime clock')
    check(runtime['network']=='no-network' and runtime['uid']=='agent' and runtime['node'], 'Runtime identity')
    check(at(record['start'])<=at(cfg['started'])<=at(cfg['finished'])<=at(record['finished']), 'Real clock order')
    status = cfg['status']
    check(status in ('completed','timeout','empty-response'), 'Client infrastructure error')
    if status=='timeout':
        check(cfg['agent_seconds']>=cfg['timeout_seconds']-1, 'Premature timeout')
    else:
        check(cfg['exit']==0, 'Unexpected CLI exit')
    instruction = (agent/'instruction.md').read_bytes().decode()
    request = (agent/'request.md').read_bytes()
    check(request==(frozen['prompt_prefix']+instruction).encode(), 'Prompt preface or instruction')
    arm = 'hinted' if record['kind']=='hinted' else 'plain'
    lock = frozen['builds'][arm]['requests'][sid]
    check(sha(instruction.encode())==lock['instruction_sha256'] and sha(request)==lock['client_request_sha256'],
          'Frozen prompt hash')
    hint = frozen['hint']
    check(instruction.count(hint)==int(arm=='hinted'), 'Hint count')
    plain = instruction.replace(hint+'\n\n','')
    expected = plain.replace('Current time:',hint+'\n\nCurrent time:',1) if arm=='hinted' else plain
    check(instruction==expected and sha(plain.encode())==frozen['builds']['plain']['requests'][sid]['instruction_sha256'],
          'Hint position or other prompt difference')
    messages = read(task/'context/user/script.json')['messages']
    opening, = [m for m in messages if m['session']==sid and m['kind']=='opening']
    check(plain.endswith(opening['text']+'\n') and clock in plain, 'Opening or simulated time')
    if sid=='s1':
        check(opening['text']==(task/'instruction.md').read_text(encoding='utf-8').strip(), 'Task opening')
    before = list(previous['chat']['messages'] if previous else [])
    before.append(dict(id=opening['id'],session=sid,role='user',at=clock,text=opening['text']))
    answer = (agent/'answer.txt').read_bytes().decode()
    events = lines(agent/'events.jsonl')
    check(all(e['simulated_at']==clock and e['type']!='turn.failed' for e in events), 'CLI events')
    done = [e for e in events if e['type']=='turn.completed']
    if status=='completed':
        check(len(done)==1 and answer.strip(), 'Completed response or turn missing')
    check(len(done)<=1 and cfg['usage']==(done[0].get('usage') if done else None), 'Token accounting')
    cost = done[0].get('cost_usd',done[0].get('cost')) if done else None
    check(cfg['cost_usd']==cost, 'Cost accounting')
    expected_chat = before.copy()
    delivery = agent/'delivery.json'
    if status=='completed':
        finals = [e['item']['text'].strip() for e in events if e['type']=='item.completed'
                  and e['item'].get('type')=='agent_message' and e['item'].get('phase')=='final_answer']
        check(finals and finals[-1]==clean(answer), 'CLI final message')
        receipt = read(delivery)
        check(receipt['simulated_at']==clock and receipt['response']['status']=='delivered'
              and at(cfg['started'])<=at(receipt['at'])<=at(cfg['finished']), 'Delivery receipt')
        expected_chat.append(dict(id=sid+'-a1',session=sid,role='assistant',at=clock,text=answer))
    else:
        check(not delivery.exists(), 'Unavailable response marked delivered')
        check(status=='timeout' or not answer.strip(), 'Nonempty empty-response')
    check(expected_chat==state['chat']['messages'], 'PALE chat did not match delivered replies')
    tools,unmatched = check_tools(agent,cfg,events,state,before,file_info)
    summary = dict(session=sid,at=clock,status=status,delivered=status=='completed',agent_seconds=cfg['agent_seconds'],
                   tool_calls=cfg['calls'],tool_errors=cfg['tool_errors'],tools=tools,unacknowledged_writes=unmatched,
                   usage=cfg['usage'],cost_usd=cfg['cost_usd'],score=report['score'],max_score=report['max_score'],
                   normalized_score=report['normalized_score'],points=points,gates=gates,full_pass=report['full_pass'])
    return summary,state,reward


def audit(pkg, check_manifest):
    if pkg == Path(__file__).resolve().parents[3] and read(pkg/'manifest.json')['package_version'] == '1.0.2':
        from frozen import check_current, original
        if check_manifest:
            check_current()
        with original() as archive:
            return audit(archive, check_manifest)
    slug = pkg.name
    check(slug in GRADERS, 'Expected a package directory named returned-proofs or river-letters')
    task = pkg/'tasks'/slug
    evidence = pkg/'demo'/slug/'evidence'
    frozen = read(evidence/'freeze.json')
    grade = check_inputs(pkg,slug,task,frozen,check_manifest)
    output,issues,trials = [],[],set()
    previous_finish = at(frozen['created'])
    for rid,kind in RUNS.items():
        folder = evidence/'runs'/('harbor-'+rid)
        where = rid
        try:
            r = read(folder/'record.json')
            check((r['id'],r['task'],r['kind'])==(rid,slug,kind),'Trial identity')
            check(r['status']=='complete' and r['exit']==0, 'Incomplete or failed Harbor trial')
            check(r['agent']=='pale_agent:PALEAgent' and r['trial'] and r['trial'] not in trials,'Trial or agent')
            trials.add(r['trial'])
            check(previous_finish<=at(r['start'])<=at(r['finished']), 'Wall time or run order')
            previous_finish = at(r['finished'])
            arm = 'hinted' if kind=='hinted' else 'plain'
            build = frozen['builds'][arm]
            check(r['build_sha256']==build['build_sha256'] and r['sessions']==build['sessions'], 'Frozen build')
            steps = [s['id'] for s in r['sessions']]
            check(sorted(p.name for p in (folder/'steps').iterdir() if p.is_dir())==steps, 'Step list')
            rows,rewards,state = [],[],None
            for session in r['sessions']:
                where = rid+'/'+session['id']
                row,state,reward = session_audit(folder/'steps'/session['id'],task,frozen,r,session,state,grade)
                rows.append(row)
                rewards.append(reward)
            check(r['rewards']==rewards and r['clients']==[row['status'] for row in rows], 'Trial summary')
            last = rows[-1]
            check(r['score']==last['score'] and r['passed']==last['full_pass'] and last['max_score']==100,
                  'Final score or pass')
            output.append(dict(run_id=rid,kind=kind,elapsed_seconds=r['elapsed_seconds'],score=r['score'],
                               normalized_score=last['normalized_score'],full_pass=r['passed'],steps=rows))
        except (KeyError,TypeError,ValueError,IndexError,StopIteration,OSError) as exc:
            issues.append(f'{where}: {exc.__class__.__name__} {exc}')
    check(not issues, ' | '.join(issues))
    plain, hinted = output[:-1],output[-1]
    steps = [s for r in output for s in r['steps']]
    mean = sum(r['score'] for r in plain)/500
    passes = sum(r['full_pass'] for r in plain)
    hint_ok = hinted['full_pass'] and hinted['score']==100
    usage = sum((Counter(s['usage'] or {}) for s in steps),Counter())
    return dict(schema='pale.isolated-audit/1.0',task=slug,evidence_valid=True,
                checked_package_manifest=check_manifest,freeze_sha256=sha((evidence/'freeze.json').read_bytes()),
                model=frozen['model'],cli=frozen['cli'],cli_sha256=frozen['cli_sha256'],effort=frozen['effort'],
                timeout_s=frozen['timeout_s_per_client'],harbor=frozen['harbor'],scenarios=len(output),
                sessions=len(steps),client_status=Counter(s['status'] for s in steps),
                tool_calls=sum(s['tool_calls'] for s in steps),tool_errors=sum(s['tool_errors'] for s in steps),
                usage_reported=dict(usage),sessions_without_usage=sum(s['usage'] is None for s in steps),
                cost_usd=sum(s['cost_usd'] for s in steps) if all(s['cost_usd'] is not None for s in steps) else None,
                unhinted_scores=[r['score'] for r in plain],unhinted_passes=passes,unhinted_mean_normalized=mean,
                hinted_score=hinted['score'],hinted_full_pass=hint_ok,
                meets_score_thresholds=not passes and mean<0.5 and hint_ok,runs=output)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package',type=Path)
    parser.add_argument('--check-manifest',action='store_true',help='Also verify the final package file inventory')
    args = parser.parse_args()
    try:
        result = audit(args.package.resolve(),args.check_manifest)
    except (OSError,ValueError,TypeError,KeyError,IndexError,StopIteration) as error:
        print(json.dumps(dict(evidence_valid=False,error=str(error)),ensure_ascii=False))
        sys.exit(1)
    print(json.dumps(result,indent=2,ensure_ascii=False))
