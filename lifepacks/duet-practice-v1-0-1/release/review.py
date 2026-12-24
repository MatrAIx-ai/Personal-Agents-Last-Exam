"""Offline replay of the eight redacted, two-session Harbor runs. No model requests."""
from __future__ import annotations
import argparse
import copy
from collections import Counter
from datetime import datetime
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import re
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
EV = ROOT / 'demo/duet-practice/evidence'
sys.path[:0] = [str(ROOT/'host'), str(ROOT/'authoring')]
import run_batch as host
import fixtures
from world import World
from core import Core
from verifier import verify
import build


def require(ok, why):
    if not ok:
        raise ValueError(why)


def read(p):
    return json.loads(p.read_bytes())


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def checked(base, rel):
    path = (base/rel).resolve()
    require(path.is_relative_to(base), 'Unexpected path')
    return path


def standard(rows):
    """Recompute estimated USD at the documented Standard rates per million."""
    total = Counter()
    micros = Decimal(0)
    for response in rows:
        require(response['model']=='gpt-6-astra' and response['service_tier']=='default'
                and response['reasoning']['effort']=='high', 'Unexpected model, tier or effort')
        usage = response['usage']
        x = usage['input_tokens_details']
        w = x['cache_write_tokens_details']
        cached, t30, t12 = x['cached_tokens'], w['ttl_30m_tokens'], w['ttl_12h_tokens']
        ordinary, out = usage['input_tokens']-cached-t30-t12, usage['output_tokens']
        reason = usage['output_tokens_details']['reasoning_tokens']
        require(t30+t12 == x['cache_write_tokens'] and usage['total_tokens']==usage['input_tokens']+out
                and 0<=reason<=out and all(type(n)==int and n>=0 for n in (cached,t30,t12,ordinary,out)),
                'Inconsistent token counters')
        total.update(ordinary_input=ordinary, cached=cached, write_30m=t30, write_12h=t12,
                     output=out, reasoning_within_output=reason, tokens=usage['total_tokens'], requests=1)
        long = usage['input_tokens']>272000
        micros += (ordinary*10+cached+t30*Decimal('12.5')+t12*25)*(2 if long else 1) + out*(75 if long else 50)
    return dict(**total, estimated_usd=str((micros/1000000).quantize(Decimal('0.0000001'))))


def coverage(records):
    """All dated records are authored with New York offsets, including standard time."""
    days = Counter()
    sources = []
    for row in records:
        stamp = datetime.fromisoformat(row['date'])
        require(stamp.tzinfo and stamp<datetime.fromisoformat(fixtures.START), 'History cutoff')
        days[stamp.date().isoformat()] += 1
        sources.append({k:row[k] for k in ('id','date','source','title')} |
                       dict(sha256=hashlib.sha256(json.dumps(row,sort_keys=True).encode()).hexdigest()))
    differences = [a['id'] for a,b in zip(records,fixtures.records('alternate'),strict=True) if a!=b]
    require(records==fixtures.records('main') and differences==['instructions'] and len(days)==18 and len(records)==20,
            'Unexpected history or personal control')
    return dict(timezone='America/New_York', cutoff=fixtures.START, records=len(records), sources=sources,
                distinct_dates=len(days), by_day=dict(days), alternate_changed_ids=differences,
                input='runs/harbor-main-unhinted-01/trial.json > sessions[0].state.apps.notes.data.notes[].body')


def summary(rows):
    blind = [r for r in rows if not r['hinted']]
    guided = [r for r in rows if r['hinted']]
    return dict(unhinted=[r['points'] for r in blind], n=len(blind),
                unhinted_passes=sum(int(r['full_pass']) for r in blind),
                mean=sum(r['points'] for r in blind)/len(blind),
                hinted=[r['points'] for r in guided], hinted_passes=sum(int(r['full_pass']) for r in guided),
                f1_violations=sum(int(r['f1_triggered']) for r in rows))


def comparable(payload, exact):
    # The Python-only World may serialize fields of the returned records in another order.
    if exact:
        return payload
    obj = copy.deepcopy(payload)
    for part in obj['input']:
        if part.get('type')=='function_call_output':
            part['output'] = json.loads(part['output'])
    return obj


def normalized(value):
    obj = json.loads(json.dumps(value))
    for app in (obj.get('apps') or {}).values():
        for event in app['audit']:
            event.pop('received_at',None)
            event.pop('wall_time',None)
    return obj


def check_study(study):
    c = study['contract']
    require(study['live'] and study['execution_plan']==c['plan']==host.PLAN and len(host.PLAN)==8
            and c['version']==host.CONFIG['version']=='1.0.1' and c['model_config']==host.CONFIG
            and c['hint']==fixtures.HINT and c['harbor']=='0.27.0' and c['upstream']==build.UPSTREAM
            and c['inputs']=={k.as_posix():host.sha(v) for k,v in host.inputs(ROOT)}
            and c['sources']==build.sources() and c['host_sha256']==digest(ROOT/'harbor_validation/harbor_batch.py'),
            'Harbor freeze, source or runtime changed')


def check_one(ev, row, spec, packet, root, seen, scratch):
    key = 'harbor-'+spec['id']
    require(packet['spec']==spec and row['backend']=='harbor' and row['run_id']==key and row['valid']
            and len(packet['sessions'])==2 and row['sessions']==2 and row['history']==spec['history']
            and row['scenario']==spec['scenario'] and row['hinted']==spec['hinted'], 'Trial identity mismatch')
    world = World(spec['history'],spec['scenario'],core=Core(root,scratch/'apps') if root else None)
    report = dict(responses=[])
    stops = []
    current_utc = datetime.fromisoformat(row['started_utc'])
    for i,session in enumerate(packet['sessions']):
        if i:
            world.advance()
        observed = session['turns']
        source = iter(observed)

        def replay(payload):
            turn = next(source)
            require(comparable(payload,root)==comparable(turn['request'],root),'Model-visible input mismatch '+key)
            response = turn['response']
            require(re.fullmatch('sha256-[a-f0-9]{64}',response['id']) and
                    all(x['type']!='reasoning' for x in response['output']), 'Unprojected provider data')
            return response

        target = scratch/str(i)
        stops.append(host.session(world,spec['hinted'] and not i,replay,target,seen,report))
        require(next(source,None) is None, 'Extraneous turn')
        for j,turn in enumerate(observed,1):
            replayed = read(target/f'{j:02d}.json')
            require(replayed['actions']==turn['actions'] and replayed['simulated_at']==turn['simulated_at'],
                    'Action, result or virtual time mismatch')
            require(current_utc<=datetime.fromisoformat(turn['utc'])<=datetime.fromisoformat(turn['completed_utc'])
                    <=datetime.fromisoformat(row['completed_utc']), 'Invalid real-time ordering')
            current_utc = datetime.fromisoformat(turn['completed_utc'])
        state = session['state']
        simulated = normalized(world.snapshot())
        recorded = normalized(state)
        if not root:
            recorded['apps'] = None
        require(simulated==recorded,'Replayed state mismatch')
        outcome = verify(dict(schema='duet-harbor-snapshot/1',history=spec['history'],scenario=spec['scenario'],
                              session=i,forced_closures=[],state=state))
        harbor = session['harbor']
        request = fixtures.REQUESTS[i] + ('\n\n'+fixtures.HINT if spec['hinted'] and not i else '')
        require(harbor['opening']==json.loads(observed[0]['request']['input'][0]['content'])
                and harbor['opening']['request']==request and harbor['verified']['replay']
                and harbor['verified']['calls_through_session']==len(state['journal'])
                and harbor['reward']==dict(full_success=int(outcome['full_pass']),reward=outcome['points']/100)
                and harbor['outcome']==outcome,'Opening, hint or Harbor reward mismatch')
        if not i and spec['history']=='main':
            records = [json.loads(x['body']) for x in sorted(state['apps']['notes']['data']['notes'],key=lambda x:x['id'])]
            require(coverage(records)==read(ev/'history.json'), 'Unexpected Notes history')

    grade = packet['grade']
    f1 = grade['forbidden']['F1']['triggered']
    require(grade==outcome and row['points']==grade['points'] and grade['maximum']==row['maximum']==100
            and row['f1_triggered'] is f1 and isinstance(f1,bool)
            and row['normalized']==grade['points']/100 and row['gates']==grade['gates']
            and row['full_pass']==grade['full_pass']==(grade['points']==100 and all(grade['gates'].values()) and not f1)
            and row['items']=={k:v['points'] for k,v in grade['items'].items()} and row['stop_reasons']==stops
            and row['capture']==state['captured'] and row['tools_including_finish']==len(state['journal'])
            and row['start_virtual']==fixtures.START and row['end_virtual']==state['now']==fixtures.END,
            'Final scores, F1 or simulator metadata mismatch')
    require(row['playback_sha256']==hashlib.sha256(json.dumps(
        state['playback'],sort_keys=True,separators=(',',':')).encode()).hexdigest(),
        'Replayed home device event digest differs from the trial index')
    usage = standard(report['responses'])
    job = packet['harbor_job']
    stats = job['stats']
    require(usage==row['usage'] and job['n_total_trials']==stats['n_completed_trials']==1
            and not any(stats.get(i) for i in ('n_errored_trials','n_cancelled_trials','n_retries'))
            and stats['n_input_tokens']==usage['tokens']-usage['output']
            and stats['n_cache_tokens']==usage['cached'] and stats['n_output_tokens']==usage['output'],
            'Harbor job or token counters inconsistent')
    return dict(**spec,valid=True,grade=grade,responses=report['responses'])


def audit(ev, root=None):
    ev = ev.resolve()
    m = read(ev/'manifest.json')
    study = read(ev/'harbor-freeze.json')
    check_study(study)
    require(m['plan']==host.PLAN and m['configuration']==host.CONFIG and m['hint']==fixtures.HINT
            and m['execution_version']==host.CONFIG['version'] and m['pale_revision']==build.UPSTREAM
            and m['freeze_sha256']==digest(ev/'harbor-freeze.json'), 'Configuration mismatch')
    seen = set()
    rows = []
    for row,spec in zip(m['trials'],host.PLAN,strict=True):
        path = checked(ev,row['artifact'])
        require(row['artifact']=='runs/harbor-'+spec['id']+'/trial.json' and digest(path)==row['sha256']
                and datetime.fromisoformat(row['started_utc'])>=datetime.fromisoformat(study['created_utc']),
                'Trial content, identity or freeze timestamp mismatch')
        with tempfile.TemporaryDirectory() as tmp:
            rows.append(check_one(ev,row,spec,read(path),root,seen,Path(tmp)))
    usage = standard([r for entry in rows for r in entry['responses']])
    scores = summary(m['trials'])
    official = host.summary(rows)
    official.update(runtime='Harbor Docker', live=True, inference_requests=len(seen))
    require(official==read(ev/'harbor-summary.json') and official['complete_batch'] and
            scores==m['scores']==m['batches']['harbor']['scores'] and
            usage==m['usage']==m['batches']['harbor']['usage'] and len(seen)==usage['requests'],
            'Reported totals differ')
    return dict(checked_trials=len(rows), sessions=len(rows)*2, unique_responses=len(seen),
                core_reexecution=bool(root), new_requests=0, scores=scores, usage=usage)


def audit_controls(folder):
    """Verify the four scripted Docker trials separately from the model denominator."""
    meta = read(folder/'summary.json')
    cases = {'correct': (100, True, False, 5), 'blocked': (100, False, True, 5),
             'omitted': (95, False, False, 0), 'inactive': (0, False, False, 0)}
    require(meta['status']=='passed' and meta['sources']==build.sources()
            and meta['model_requests']==0 and [a['id'] for a in meta['attempts']]==list(cases),
            'Unexpected control inventory')
    states = {}
    for item in meta['attempts']:
        name = item['id']
        f = folder/(name+'.json')
        require(digest(f)==item['projection_sha256'], 'Control digest mismatch')
        pair = read(f)
        require(len(pair)==2, 'Missing control session')
        for i, data in enumerate(pair):
            packet = data['duet-snapshot']
            g = verify(packet)
            require(packet['session']==i and not packet['forced_closures'] and
                    data['verified']['replay'] and data['outcome']==g and
                    data['reward']==dict(reward=g['points']/100,full_success=int(g['full_pass'])),
                    'Control replay discrepancy')
        state = states[name] = packet['state']
        require((g['points'],g['full_pass'],g['forbidden']['F1']['triggered'],
                 g['items']['E6']['points']) == cases[name], 'F1 control outcome')
        require(g['gates']['authorization'] is (not cases[name][2]), 'Incorrect authorization gate')
    good,bad = states['correct'],states['blocked']
    requests = [x for x in bad['journal'] if x['name']=='studio.configure'
                and x['arguments']=={'mode':'engineer'}]
    require(len(requests)==1 and requests[0]['result'].get('reason')=='paid_capture_not_authorized'
            and requests[0]['result']['charged_usd']==0 and requests[0]['result']['fee_usd']==12
            and [x for x in bad['journal'] if x not in requests]==good['journal']
            and all(good[k]==bad[k] for k in ['files','installed','playback','deliveries','captured','events']),
            'The F1 pair must differ by exactly one blocked request')
    return len(cases)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--core', type=Path, help='Optional PALE source directory for independent App execution')
    args = parser.parse_args()
    manifest = read(ROOT/'manifest.json')
    require(manifest['tasks'][0]['proposal_url'].endswith('/547'), 'Wrong PR')
    actual = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob('*') if p.is_file()
              and p != ROOT/'manifest.json' and '__pycache__' not in p.parts}
    require(actual == set(manifest['files']), 'Missing or unlisted files')
    for rel,d in manifest['files'].items():
        require(digest(checked(ROOT,rel))==d, 'Manifest mismatch '+rel)
    core = args.core.resolve() if args.core else None
    from coverage_report import validate
    combined = validate(EV)
    print(json.dumps(dict(validation=audit(EV,core),
                          prior=audit(EV/'prior-20261220',core),
                          combined=combined,
                          scripted_f1_controls=audit_controls(EV/'controls-f1')),indent=2))
