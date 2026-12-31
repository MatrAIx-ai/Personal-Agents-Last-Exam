"""Fresh PALE supplemental rollouts. No score selection, real-app access, or raw reasoning logs."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time
from isolated_driver import Rpc, MODEL, evaluate_session, write_json

ROOT=Path(__file__).resolve().parent
PKG=ROOT/'repo/lifepacks/coastal-tidepool-survey'
RUN=ROOT/'results'
RUN.mkdir(parents=True, exist_ok=True)
NODE='/Applications/ChatGPT.app/Contents/Resources/node'
APPS=['mail','calendar','notes','files','messages','tasks','contacts','chat']
SHA=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()

def command(argv,cwd,env=None,input=None):
    p=subprocess.run(argv,cwd=cwd,env=env,input=input,text=True,capture_output=True,timeout=90)
    if p.returncode:raise RuntimeError('Host runtime command failed: '+p.stderr[-600:])
    return p.stdout.strip()

def setup_context(built,trial):
    state=trial/'state';state.mkdir(parents=True)
    env={**os.environ,'PATH':str(Path(NODE).parent)+os.pathsep+os.environ.get('PATH',''),
        'PALE_ROOT':str(built/'environment/pale'),'PALE_TASK_DIR':str(built/'environment/pale-task'),
        'PALE_STATE_DIR':str(state)}
    manager=built/'environment/pale-task/pale-task.cjs'
    command([NODE,str(manager),'init'],trial,env)
    return env,manager

def open_tools(built,env,cwd):
    conns={};mapping={};spec=[]
    try:
        for app in APPS:
            c=Rpc(['bash',str(built/'environment/pale-task/door'),'mcp',app],cwd,env);conns[app]=c
            c.request('initialize',{'protocolVersion':'2025-11-25','capabilities':{},
                'clientInfo':{'name':'pale-fresh-codex-agent','version':'0.1.0'}},jsonrpc=True)
            c.send({'jsonrpc':'2.0','method':'notifications/initialized','params':{}})
            listed=c.request('tools/list',{},jsonrpc=True)
            if listed.get('nextCursor'):raise RuntimeError('Unexpected paged tool catalogue')
            for t in listed['tools']:
                original=t['name']
                if original.startswith('env.'):raise RuntimeError('Management capability leaked to agent catalogue')
                name=original.replace('.','__')
                if name in mapping:raise RuntimeError('Tool-name collision')
                mapping[name]=(c,original)
                spec.append({'type':'function','name':name,'description':t.get('description',''),
                    'inputSchema':t['inputSchema']})
        return conns,mapping,spec
    except Exception:
        for c in conns.values():c.close()
        raise

def open_session(built,step,manager,env,trial):
    path=built/'steps'/step/'workdir/.pale-step.json'
    if not path.exists():raise RuntimeError('Missing immutable generated step payload')
    command([NODE,str(manager),'session','-'],trial,env,input=path.read_text())

def snapshot_and_grade(built,step,manager,env,trial):
    target=trial/step/'verifier';target.mkdir(parents=True,exist_ok=True)
    snapshot=target/'state.json'
    command([NODE,str(manager),'snapshot',str(snapshot)],trial,env)
    tests=built/'steps'/step/'tests'
    if not (tests/'test.sh').exists():tests=built/'tests'
    grade_env={**env,'PALE_LOG_DIR':str(target),'PALE_STATE_FILE':str(snapshot)}
    command(['bash',str(tests/'test.sh')],trial,grade_env)
    outcome=json.loads((target/'outcome.json').read_text())
    return {k:outcome.get(k) for k in ['score','max_score','pass','full_pass','expected','forbidden']}

def freeze_protocol():
    path=RUN/'FRESH_BATCH_PROTOCOL.json'
    files={str(p.relative_to(ROOT)):SHA(p) for p in PKG.rglob('*') if p.is_file()}
    recipe={'kind':'One fixed minimum1+1cross-modelbatch on repairedv0.1.8; prior fullGPT6.2batchuniformlypassesandfailsdifficulty, allhistoricalattemptspreserved',
        'task':'coastal-tidepool-survey','base_pr':499,'base_commit':'56614143fa245ed64b0d47200f86b7ab99584193', 'task_version':'0.1.8-independent-semantic-repair',
        'model':MODEL,'model_roster_date':'2026-12-01','model_channel':'Official Codex app-server with existing ChatGPT sign-in; no new API key or paid credit purchase',
        'model_identity_scope':'Host-acknowledged exact requested ID with fallback disabled; fail closed on reroute; no separate backend-build field asserted.',
        'reasoning_effort':'high','service_tier':'default explicitly; no paid fast override',
        'groups':[{'id':f'u{i}','hinted':False} for i in range(1,2)]+[{'id':'h1','hinted':True}],
        'sessions':['s1','s2','s3'],'fresh_thread_per_session':True,'fresh_apps_per_rollout':True,
        'shared_history_across_sessions':'Only synthetic App state and scripted chat history, as in original task',
        'max_wall_seconds_per_rollout':1800,'max_wall_seconds_per_session':600,
        'max_tool_calls_per_session':180,'max_aggregate_tokens_per_rollout':8000000,
        'budget_difference_disclosed':'New same-model 1+1 protocol uses tool-call cap, not the old Gemini max_tool_turns=30 convention. No cross-model paired claim.',
        'outcome_policy':'Run both regardless of scores. Preserve every attempt. No automatic retries. Stop batch on infrastructure failure/model mismatch. Time/token/tool exhaustion is separately marked, never relabeled infrastructure to discard a bad score.',
        'privacy':'Only public synthetic scenario data. Model gets dynamic simulation tools, no inherited instructions/MCP, filesystem/shell/network/web tools. Reasoning items and summaries are discarded, never exported.',
        'execution_mode':'Local non-Docker simulation runtime bridged to official app-server; not a new Harbor/Docker batch.',
        'hint_file_sha256':SHA(PKG/'tasks/coastal-tidepool-survey/tests/hints.md'),
        'verifier_sha256':SHA(PKG/'tasks/coastal-tidepool-survey/tests/test_outcomes.cjs'),
        'driver_sha256':SHA(ROOT/'isolated_driver.py'),'runner_sha256':SHA(Path(__file__)),
        'package_files_sha256':files,'authorization':'User Dec31 explicitly requested every benchmark be repaired, reevaluated and submitted against requirements. One fixedminimum1+1publicsyntheticcross-modelbatch; existing ChatGPT sign-in, no purchase or paid fast tier. Preserve all results; no selective retries or task edits to force failure.'}
    if path.exists():
        old=json.loads(path.read_text())
        if old!=recipe:raise RuntimeError('Frozen protocol/code/input changed; create a distinct batch instead of overwriting')
    else:write_json(path,recipe)
    return recipe

def preflight():
    trial=RUN/'mcp-engineering-preflight'
    if trial.exists():raise RuntimeError('Preflight directory already exists; inspect receipt rather than overwrite')
    trial.mkdir();built=ROOT/'built-unhinted';env,manager=setup_context(built,trial)
    open_session(built,'s1',manager,env,trial)
    conns,mapping,spec=open_tools(built,env,trial)
    try:
        c,name=mapping['chat__history'];reply=c.request('tools/call',{'name':name,'arguments':{}},jsonrpc=True)
        if reply.get('isError'):raise RuntimeError('Synthetic chat read failed')
        write_json(RUN/'MCP_ENGINEERING_PREFLIGHT.json',{'state':'PASSED','apps':APPS,
            'agent_tool_count':len(spec),'agent_tool_names':[t['name'] for t in spec],
            'management_tools_exposed':False,'synthetic_chat_read_succeeded':True,'new_model_calls':0,
            'meaning':'Runtime/MCP engineering check only, not a model rollout or benchmark result'})
        print(json.dumps({'preflight':'PASSED','apps':len(APPS),'tools':len(spec)}),flush=True)
    finally:
        for c in conns.values():c.close()

def batch():
    protocol=freeze_protocol();started=time.monotonic();finished=[]
    for group in protocol['groups']:
        gid=group['id'];trial=RUN/'fresh-rollouts'/gid
        if (trial/'trial-receipt.json').exists():
            prev=json.loads((trial/'trial-receipt.json').read_text())
            if prev['state']=='COMPLETED':finished.append(prev);continue
            raise RuntimeError('Prior noncomplete attempt retained; do not overwrite or silently retry')
        trial.mkdir(parents=True);built=ROOT/('built-hinted' if group['hinted'] else 'built-unhinted')
        t0=time.monotonic();env,manager=setup_context(built,trial);sessions=[];token_total=0
        progress={'state':'RUNNING','pid':os.getpid(),'rollout':gid,'hinted':group['hinted'],
            'completed_rollouts':len(finished),'model':MODEL,'started_utc':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
        def heartbeat(details):write_json(RUN/'BATCH_PROGRESS.json',{**progress,**details,'updated_utc':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())})
        heartbeat({});print(json.dumps({'event':'rollout_started','id':gid,'hinted':group['hinted']}),flush=True)
        trial_error=None
        for step in protocol['sessions']:
            progress['session']=step
            try:
                open_session(built,step,manager,env,trial)
                conns,mapping,spec=open_tools(built,env,trial)
                try:
                    write_json(trial/step/'tool-catalog.json',spec)
                    instruction=(built/'steps'/step/'instruction.md').read_text()
                    system,sep,prompt=instruction.partition('\n\nCurrent time:')
                    if not sep:raise RuntimeError('Unexpected generated instruction boundary')
                    prompt='Current time:'+prompt
                    write_json(trial/step/'input.json',{'system':system,'user':prompt,'hinted':group['hinted']})
                    def execute(name,args):
                        if name not in mapping:raise RuntimeError('Undeclared simulation tool')
                        c,original=mapping[name]
                        return c.request('tools/call',{'name':original,'arguments':args},timeout=60,jsonrpc=True)
                    remaining=protocol['max_wall_seconds_per_rollout']-(time.monotonic()-t0)
                    if remaining<=0:raise RuntimeError('Rollout wall-clock budget exhausted before next session')
                    result=evaluate_session(trial/step/'agent-empty',system,prompt,spec,execute,
                        timeout=min(protocol['max_wall_seconds_per_session'],remaining),
                        tool_cap=protocol['max_tool_calls_per_session'],
                        token_cap=protocol['max_aggregate_tokens_per_rollout']-token_total,heartbeat=heartbeat)
                finally:
                    for c in conns.values():c.close()
                outcome=snapshot_and_grade(built,step,manager,env,trial)
                token_total+=(result.get('usage') or {}).get('totalTokens',0)
                sessions.append({'id':step,'agent':result,'outcome':outcome})
                write_json(trial/'partial.json',sessions)
                print(json.dumps({'event':'session_finished','rollout':gid,'session':step,
                    'agent_state':result['state'],'score':outcome['score'],'tool_calls':result['tool_calls']}),flush=True)
                if result['state'] not in ['COMPLETED','TIMEOUT','BUDGET_EXHAUSTED']:
                    raise RuntimeError(result.get('error','Agent runtime did not complete'))
            except Exception as exc:
                trial_error=str(exc)[:600];break
        receipt={'id':gid,'hinted':group['hinted'],'model':MODEL,'state':'INFRA_ERROR' if trial_error else 'COMPLETED',
            'error':trial_error,'elapsed_sec':round(time.monotonic()-t0,2),'usage_total_tokens':token_total,
            'sessions':sessions,'final':sessions[-1]['outcome'] if sessions and not trial_error else None,
            'budget_exhausted_sessions':[s['id'] for s in sessions if s['agent']['state'] in ['TIMEOUT','BUDGET_EXHAUSTED']]}
        write_json(trial/'trial-receipt.json',receipt);finished.append(receipt)
        write_json(RUN/'BATCH_PARTIAL_RESULTS.json',finished)
        if trial_error:
            heartbeat({'state':'INFRA_ERROR','error':trial_error});raise RuntimeError(trial_error)
    unhint=[x for x in finished if not x['hinted']];hint=[x for x in finished if x['hinted']]
    summary={'state':'COMPLETED','model':MODEL,'kind':'Fresh #499 v0.1.8 listed-model minimum1+1batch; not official acceptance',
        'rollouts':2,'sessions':sum(len(x['sessions']) for x in finished),
        'unhinted_scores':[x['final']['score'] for x in unhint],
        'unhinted_passes':sum(bool(x['final']['pass']) for x in unhint),
        'unhinted_mean':sum(x['final']['score'] for x in unhint)/len(unhint),
        'hinted_score':hint[0]['final']['score'],'hinted_pass':hint[0]['final']['pass'],
        'elapsed_sec':round(time.monotonic()-started,1),'new_rollout_results':str(RUN/'BATCH_PARTIAL_RESULTS.json')}
    write_json(RUN/'BATCH_RESULT.json',summary);write_json(RUN/'BATCH_PROGRESS.json',summary)
    print(json.dumps(summary),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--preflight',action='store_true');args=parser.parse_args()
    if args.preflight:preflight()
    else:batch()
