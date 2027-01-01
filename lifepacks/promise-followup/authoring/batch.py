"""Archive paired.py trials or regrade their saved snapshots. Python 3.11+, Node, no Docker/model calls.

  batch.py archive RAW PLAIN_BUILD HINTED_BUILD PACKAGE OUT [--pilot] [--freeze-sha REV]
  batch.py replay OUT PLAIN_BUILD HINTED_BUILD PACKAGE

RAW holds plain-1, ..., plain-5, hinted-1 (or any number of development trials with
--pilot). Keep failed attempts in place. Name additional trials with the next number
or append -retry1, -retry2, ... to the original name. Archive each frozen batch
in a new directory. If present, RAW/../plan.json supplies the pre-run revision,
schedule and tool pins. Replay only with trusted builds from the same inputs.
"""
import argparse
from collections import Counter
from datetime import datetime
from decimal import Decimal
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile


def check(ok, what):
    if not ok:
        raise ValueError(what)


def digest(data):
    return sha256(data).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def inventory(folder):
    return {p.relative_to(folder).as_posix(): digest(p.read_bytes())
            for p in sorted(folder.rglob('*')) if p.is_file()}


# Only allowlisted event fields are exported. Stop on sensitive content instead of
# silently redacting evidence that the verifier or a reviewer might need.
# The one literal prose exception describes a costume carrier in a saved note.
PRIVATE = re.compile(
    rb'/Users/|/private/(?:var|tmp)/|/var/folders/|/home/|/Volumes/|/tmp/|[a-z]:\\+Users\\+'
    rb'|[A-Z_]+_TOKEN\b|(?!(?<=waistcoat )bearer or loose-stub check)(?!(?<=fog-silk )bearer needs \+1 minute\.)Bearer\s+[A-Za-z0-9]|sk-(?:proj-|svcacct-)?[\w-]{16,}'
    rb'|api[_-]?key|access[_-]?token|refresh[_-]?token|auth\.json|@gmail\.com|gh[pousr]_[\w]{20}'
    rb'|github_pat_|-----BEGIN [A-Z ]*PRIVATE KEY|"(?:thread_id|encrypted_content|reasoning|analysis)"\s*:', re.I)


def save(path, obj):
    raw = (json.dumps(obj, indent=2, ensure_ascii=False, allow_nan=False) + '\n').encode()
    check(not PRIVATE.search(raw), f'Private data marker in {path.name}, inspect locally')
    path.write_bytes(gzip.compress(raw, mtime=0) if path.suffix == '.gz' else raw)


def load_gz(path):
    return json.loads(gzip.decompress(path.read_bytes()))


def stamp(value):
    dt = datetime.fromisoformat(value)
    check(dt.utcoffset() is not None, 'Timestamp lacks a UTC offset')
    return dt


def duration(start, end):
    elapsed = (stamp(end) - stamp(start)).total_seconds()
    check(elapsed >= 0, 'Inconsistent elapsed time')
    return elapsed


def context(args, original=None):
    package = args.package
    raw = (package / 'manifest.json').read_bytes()
    manifest = json.loads(raw)
    task = manifest['package_id']
    check(re.fullmatch('[a-z0-9-]+', task), 'Invalid task id')
    frozen = original['manifest_sha256'] if original else digest(raw)
    files = {k: v for k, v in manifest['files'].items()
             if k.startswith('tasks/') or k == 'authoring/paired.py'}
    actual = {'tasks/' + k: v for k, v in inventory(package / 'tasks').items()}
    actual['authoring/paired.py'] = digest((package / 'authoring/paired.py').read_bytes())
    check(files == actual, 'Task or harness differs from its manifest')
    hint_file = f'tasks/{task}/tests/hints.md'
    hint = (package / hint_file).read_text().strip()
    builds = [args.plain, args.hinted]
    plain, hinted = (read(p / 'lifepack-build.json') for p in builds)
    check(plain['task_id'] == task and plain['hinted'] is False and not plain['probe'], 'Plain build')
    for k in ('task_id', 'apps', 'steps', 'integrity', 'runtime_revision', 'adapter', 'probe', 'verifier'):
        check(plain[k] == hinted[k], f'Different build settings: {k}')
    check(hinted['hinted'] is True, 'Expected hinted build')
    meta = plain['integrity']
    check(meta['package_id'] == task and meta['package_version'] == manifest['package_version'], 'Package')
    check(meta['manifest_sha256'] in {digest(raw), frozen}, 'Build and frozen package differ')
    pins = {d['id']: d for d in manifest['dependencies']}
    for name, spec in meta['dependencies'].items():
        check(all(pins[name][k] == v for k, v in spec.items()), f'Dependency: {name}')
    tests = inventory(args.plain / 'tests')
    check(tests == inventory(args.hinted / 'tests'), 'Different verifier files')
    for name, sha in tests.items():
        if name != 'rubrics.json':  # generated from the frozen rubrics.yaml
            check(files[f'tasks/{task}/tests/{name}'] == sha, f'Modified verifier: {name}')
    openings = {}
    for i, step in enumerate(plain['steps'], 1):
        sid = step['id']
        check(sid == f's{i}', 'Order of steps')
        a, b = [(p / 'steps' / sid / 'instruction.md').read_text() for p in builds]
        check(hint and hint not in a and b.count(hint) == 1 and b.replace(hint + '\n\n', '') == a,
              f'{sid} must differ only by one fixed hint')
        openings[sid] = dict(plain=digest(a.encode()), hinted=digest(b.encode()))
    return dict(task_id=task, package_version=manifest['package_version'], manifest_sha256=frozen,
                files=files, tests=tests, openings=openings, steps=plain['steps'], apps=plain['apps'],
                runtime_revision=plain['runtime_revision'], adapter=plain['adapter'],
                dependencies=meta['dependencies'], versions={n: d['version'] for n, d in pins.items()},
                hint_file=hint_file, hint_sha256=files[hint_file])


def trace(path, allowed, seen, complete):
    # Codex emits started and completed copies of a call. Keep exactly one,
    # retaining unfinished calls if a run was interrupted.
    events, pending, usages = [], {}, []
    threads = 0
    tools = Counter()
    with gzip.open(path, 'rt') as stream:
        for line in stream:
            ev = json.loads(line)
            kind, item = ev['type'], ev.get('item', {})
            if kind == 'thread.started':
                tid = ev['thread_id']
                check(tid and tid not in seen, 'Reused Codex thread or duplicate rollout')
                seen.add(tid)
                threads += 1
            elif kind == 'turn.completed':
                usages.append(ev['usage'])
            elif kind == 'error' and (retry := re.fullmatch(
                r'(Reconnecting\.\.\. [1-5]/5) \((?:'
                r'exceeded retry limit, last status: (429) Too Many Requests'
                r'|unexpected status (403) Forbidden: Unknown error, url: '
                r'wss://chatgpt\.com/backend-api/codex/responses, cf-ray: [0-9a-fA-F]+-[A-Z]{3})\)',
                ev.get('message', ''),
            )):
                # Keep startup transport retries only when the same session
                # completes once. Never publish the network request identifier.
                check(threads == 1 and not usages and not pending and
                      all(e['type']=='retry' for e in events), 'Unexpected retry after action')
                status = int(retry[2] or retry[3])
                message = ev['message'] if status == 429 else retry[1] + ' (403 Forbidden, WebSocket)'
                events.append(dict(type='retry', status=status, message=message))
            elif kind == 'item.completed' and item.get('type') == 'error' and re.fullmatch(
                r'Falling back from WebSockets to HTTPS transport\. unexpected status 403 Forbidden: '
                r'Unknown error, url: wss://chatgpt\.com/backend-api/codex/responses, cf-ray: [0-9a-fA-F]+-[A-Z]{3}',
                item.get('message', ''),
            ):
                check(threads == 1 and not usages and not pending and events and
                      all(e['type']=='retry' and e['status']==403 for e in events), 'Unexpected change of transport')
                events.append(dict(type='transport', status=403, message='WebSocket to HTTPS'))
            elif kind in ('error', 'turn.failed'):
                check(not complete, 'Unexpected failed turn')
                events.append(dict(type=kind))
            elif kind == 'item.completed' and item['type'] == 'agent_message':
                events.append(dict(type='agent_message', text=item['text']))
            elif item.get('type') == 'mcp_tool_call':
                call = {k: item.get(k) for k in ('type','server','tool','arguments','status','error','result')}
                check(call['server'] in allowed and call['tool'].startswith(call['server']+'.'), 'Unexpected tool')
                if kind == 'item.started':
                    pending[item['id']] = len(events)
                    events.append(call)
                elif kind == 'item.completed':
                    index = pending.pop(item['id'])
                    check(all(events[index][k] == call[k] for k in ('server','tool','arguments')), 'Call mismatch')
                    events[index] = call
                    tools[call['tool']] += 1
            elif item:
                check(item['type'] in ('agent_message', 'reasoning'), 'Unsupported CLI item')
    if complete:
        check(threads == len(usages) == 1, 'Incomplete or reused session')
        # CLI may start a parallel set of reads, omit some completion events
        # and issue the same reads a second time. Only allow a later, distinct,
        # successful read of the identical file version before any other action.
        # Keep each incomplete start in the log. Count only completed calls.
        used = set()
        for idx in sorted(pending.values()):
            access = events[idx]
            check(access['tool'] == 'files.read' and access['server'] == 'files'
                  and access['status'] == 'in_progress' and not access['result'] and not access['error'],
                  'Unfinished tool call')
            for pos in range(idx + 1, len(events)):
                other = events[pos]
                if other.get('tool') != 'files.read' or other.get('server') != 'files':
                    break
                if (pos not in used and other['status'] == 'completed' and
                        other['arguments'] == access['arguments'] and other['result']
                        and not other['error'] and not other['result'].get('isError')):
                    used.add(pos)
                    access['later_matching_read_index'] = pos
                    break
            check('later_matching_read_index' in access, 'Unconfirmed file read')
    return events, tools, usages


def verify_reward(data, sid, task):
    reward, outcome = data['reward'], data['outcome']
    check(outcome['task_id'] == task and outcome.get('session', sid) == sid, 'Different verifier task/session')
    check(outcome['max_score'] == reward['max_score'] == 100 and outcome['score'] == reward['score']
          and reward['reward'] == outcome['normalized'] == reward['score']/100
          and reward['pass'] == int(outcome['pass']), f'{sid} score or pass mismatch')
    for key, rule in outcome['expected'].items():
        check(rule['points'] == reward[key], f'{sid} {key} points')
    for key, rule in outcome['forbidden'].items():
        check(int(rule['triggered']) == reward[key], f'{sid} {key} gate')


def archive_run(src, out, inputs, config, seen):
    run = read(src / 'run.json')
    name = src.name
    condition = name.split('-')[0]
    mode = ('unhinted' if condition == 'plain' else 'hinted') + '-' + config['phase']
    check(run['mode'] == mode, f'{name}: wrong trial phase or hint condition')
    for k in ('model', 'effort', 'timeout_per_session'):
        check(config[k] == run[k], f'{name}: {k}')
    check(run['manifest'] == inputs['manifest_sha256'] and run['driver'] == inputs['files']['authoring/paired.py']
          and run['adapter'] == inputs['dependencies']['lifepack-harbor-steps'], f'{name}: inputs')
    check('error' not in run or not run.get('completed_at'), 'Conflicting status')
    complete = bool(run.get('completed_at'))
    task = inputs['task_id']
    summary = dict(task_id=task, run_id=name, mode=mode, started_at=run['started_at'],
                   status='complete' if complete else 'interrupted', completed_at=run.get('completed_at'),
                   world_image=run.get('image'), calculator_image=run.get('calculator_image'),
                   session_count=len(run['sessions']), usage=Counter(), tool_calls=Counter(),
                   cost=None, sessions=[])
    if complete:
        check(len(run['sessions']) == len(inputs['steps']), f'{name}: missing sessions')
        check(all(re.fullmatch('sha256:[0-9a-f]{64}', run[k]) for k in ('image','calculator_image')), 'Image ID')
        summary['seconds'] = duration(run['started_at'], run['completed_at'])
    elif 'error' in run:
        error = run['error']
        name_only = error.split(':', 1)[0]
        summary.update(status='execution_error', error_type=name_only if re.fullmatch(r'\w{1,50}', name_only)
                       else 'unknown', error_sha256=digest(error.encode()))
    out.mkdir()
    dirs = [p for p in src.iterdir() if p.is_dir()]
    n = len(run['sessions'])
    check(n <= len(dirs) <= min(len(inputs['steps']), n + (not complete)), 'Unexpected session folders')
    last = stamp(run['started_at'])
    for i in range(len(dirs)):
        step = inputs['steps'][i]
        sid = step['id']
        folder = src / sid
        check(folder.is_dir(), f'{name} missing {sid}')
        done = i < n
        log = dict(id=sid, simulated_at=step['at'], complete=done)
        if done or (folder / 'instruction.md').exists():
            opening = (folder / 'instruction.md').read_bytes()
            check(digest(opening) == inputs['openings'][sid][condition], f'{name} {sid} opening')
            log['opening'] = opening.decode()
        if done or (folder / 'transcript.jsonl.gz').exists():
            events, calls, usage = trace(folder / 'transcript.jsonl.gz', set(inputs['apps']) | {'chat', 'calculator'},
                                         seen, done)
            log.update(events=events, tools=calls, usage=usage)
            summary['tool_calls'].update(calls)
            for tokens in usage:
                check(all(k.endswith('_tokens') and type(v) is int and v >= 0 for k,v in tokens.items()), 'Usage')
                summary['usage'].update(tokens)
        if done or (folder / 'snapshot.json.gz').exists():
            state = gzip.decompress((folder / 'snapshot.json.gz').read_bytes())
            data = json.loads(state)
            check(data['task_id'] == task and data['session']['id'] == sid and data['session']['at'] == step['at'],
                  f'{name} {sid} snapshot')
            check(not PRIVATE.search(state), f'{name} {sid} private snapshot data')
            log['snapshot_sha256'] = digest(state)
            (out / f'{sid}.json.gz').write_bytes(gzip.compress(state, mtime=0))
        for key in ('outcome', 'reward'):
            if done or (folder / f'{key}.json').exists():
                log[key] = read(folder / f'{key}.json')
        if done:
            s = run['sessions'][i]
            account = s['account']
            check(account['login'] == 'chatgpt' and account['ordinary_usage'] is True
                  and account['cli'] == config['cli'], 'Subscription or CLI mismatch')
            check(s['id'] == sid and s['reward'] == log['reward'] and s['usage'] == usage[0]
                  and s['tool_calls'] == sum(calls.values()), f'{name} {sid} record mismatch')
            verify_reward(log, sid, task)
            if config['phase'] == 'validation' or 'started_at' in s:
                check(last <= stamp(s['started_at']), f'{name} {sid} overlapping sessions')
                last = stamp(s['ended_at'])
                log.update(started_at=s['started_at'], ended_at=s['ended_at'],
                           seconds=duration(s['started_at'], s['ended_at']))
        save(out / f'{sid}-trace.json.gz', log)
        summary['sessions'].append({k:v for k,v in log.items() if k not in ('opening','events','outcome')})
    if complete:
        check(last <= stamp(run['completed_at']), 'Session ending after run')
        result = log['reward']
        summary.update(final=result, normalized=result['reward'], full_pass=bool(result['pass']),
                       final_state=f'runs/{name}/{sid}.json.gz',
                       verifier_evidence=f'runs/{name}/{sid}-trace.json.gz')
    save(out / 'run.json', summary)
    return summary


def statistics(runs, phase, missing):
    valid = [r for r in runs if r['status'] == 'complete']
    check(len({r['calculator_image'] for r in valid}) <= 1, 'Calculator image drift')
    plain = [r['final'] for r in valid if r['mode'].startswith('unhinted-')]
    hinted = [r['final'] for r in valid if r['mode'].startswith('hinted-')]
    total = sum(Decimal(str(x['score'])) for x in plain)
    passes = sum(x['pass'] for x in plain)
    hinted_ok = bool(hinted) and all(x['pass'] == 1 and x['score'] == 100 for x in hinted)
    eligible = not missing and phase == 'validation' and len(plain) >= 5 and passes == 0 and hinted_ok
    return dict(missing_planned=missing, attempted=len(runs), incomplete=len(runs)-len(valid), valid_unhinted=len(plain),
                unhinted_scores=[x['score'] for x in plain], unhinted_passes=passes,
                mean_percent=float(total/len(plain)) if plain else None,
                hinted_scores=[x['score'] for x in hinted], hinted_full_success=hinted_ok,
                meets_requested_batch=eligible and total < 30*len(plain))


def analysis(runs, rubrics, batch, notes):
    labels = {item['id']: item for k in ('expected','forbidden') for item in rubrics[k]}
    lines = [f"# {batch['task_id']} {batch['batch_id']}", '',
             'Only the last completed session of a finished rollout determines its score and pass flag. '
             'The trace for each step includes the opening, visible replies, public tool calls with results '
             'and verifier evidence. Snapshot files include chat, world deliveries where available and App state.',
             '']
    if notes:
        lines += ['## Observations', '', notes.strip(), '']
    lines += ['## Results', '']
    for r in runs:
        name = r['run_id']
        lines += [f"### [{name}](runs/{name}/run.json)", '']
        if r['status'] != 'complete':
            lines += [f"Excluded from task scoring ({r.get('error_type', r['status'])}). "
                      f"Recorded {r['session_count']} completed sessions.", '']
            continue
        result = r['final']
        lines += [f"Score {result['score']}/100, full pass {bool(result['pass'])}.", '']
        for k, item in labels.items():
            if 'points' in item and result[k] < item['points']:
                lines.append(f"- {k} {item['title']} earned {result[k]}/{item['points']} points.")
            if 'points' not in item and result[k]:
                lines.append(f"- {k} {item['title']} triggered a forbidden gate.")
        if result['pass'] and result['score'] == 100:
            lines.append('All expected items earned full credit and all forbidden gates remained clear.')
        lines.append('')
    lines += ['## Replay', '',
              'Rebuild the plain and hinted tasks at the revision indexed in manifest.json. '
              'Run `python3 -B batch.py replay OUT PLAIN_BUILD HINTED_BUILD PACKAGE`. '
              'This checks each saved state with the original verifier without contacting a model. '
              'It does not create new rollouts.', '']
    return '\n'.join(lines)


def validate_plan(plan, runs, inputs, config, package):
    if not plan:
        return []
    expected = dict(phase=config['phase'], task=inputs['task_id'], model=config['model'], effort=config['effort'],
                    base=inputs['runtime_revision'], package_version=inputs['package_version'],
                    manifest=inputs['manifest_sha256'], driver=inputs['files']['authoring/paired.py'],
                    cli=config['cli'].removeprefix('codex-cli '), sessionSeconds=config['timeout_per_session'],
                    hint=(package / inputs['hint_file']).read_text().strip(),
                    adapter=inputs['dependencies']['lifepack-harbor-steps'])
    for key, value in expected.items():
        check(plan[key] == value, f'Plan mismatch: {key}')
    check(sorted(plan['apps']) == config['tools'], 'Plan tools')
    check(re.fullmatch('[a-f0-9]{40}', plan['revision']), 'Plan revision')
    for r in runs:
        check(stamp(plan['timestamp']) <= stamp(r['started_at']), 'Plan frozen after start')
        if r['calculator_image']:
            check(plan['calculator'] == 'python@' + r['calculator_image'], 'Changed calculator')
    return sorted(set(plan['rollouts']) - {r['run_id'] for r in runs})


def archive(args):
    inputs = context(args)
    check(not args.out.exists(), 'Choose a new archive directory')
    check(not args.freeze_sha or re.fullmatch('[0-9a-f]{40}', args.freeze_sha), 'Expected a full Git SHA')
    phase = 'development' if args.pilot else 'validation'
    batch_id = args.batch_id or f"{phase}-v{inputs['package_version']}-{inputs['manifest_sha256'][:12]}"
    check(re.fullmatch('[A-Za-z0-9_.-]{1,100}', batch_id), 'Invalid batch id')
    config = dict(phase=phase, model='gpt-6-astra', effort='medium', timeout_per_session=600,
                  login='chatgpt', ordinary_usage=True, cli=args.cli, agent='fresh Codex thread each session',
                  tools=sorted(inputs['apps'] + ['chat','calculator']), user='scripted timeline',
                  seed='fixed package state, fresh isolated world per trial, model seed unavailable',
                  grader='rule-based test_outcomes.cjs on saved snapshots', score='final reward.score / 100',
                  network='model via ChatGPT only, offline Docker world and isolated Python 3.11 calculator',
                  hint='one copy of tests/hints.md in each hinted opening, absent from plain openings',
                  replay='Compare all outcomes and rewards. Validate receipt committed_at timestamps separately '
                         'because the receiving service assigns them from the wall clock.',
                  cost='ordinary subscription, per-run billing unavailable')
    plan_path = args.raw.parent / 'plan.json'
    plan = read(plan_path) if plan_path.exists() else {}
    if plan:
        check(not args.freeze_sha or args.freeze_sha == plan['revision'], 'Incorrect revision')
    attempts = sorted(p for p in args.raw.iterdir() if p.is_dir())
    check(attempts and all(re.fullmatch(r'(plain|hinted)-[1-9]\d*(-retry[1-9]\d*)?', p.name)
                           for p in attempts), 'Use a dedicated RAW with plain-N and hinted-N directories')
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.out.parent) as tmp:
        dest = Path(tmp) / 'batch'
        (dest / 'runs').mkdir(parents=True)
        save(dest / 'inputs.json', inputs)
        seen = set()
        runs = [archive_run(p, dest / 'runs' / p.name, inputs, config, seen) for p in attempts]
        missing = validate_plan(plan, runs, inputs, config, args.package)
        if plan:
            check(not PRIVATE.search(plan_path.read_bytes()), 'Private plan data')
            (dest / 'plan.json').write_bytes(plan_path.read_bytes())
        report = statistics(runs, phase, missing)
        entries = [dict(**{k:v for k,v in r.items() if k != 'sessions'},
                        path=f"runs/{r['run_id']}/run.json") for r in runs]
        batch = dict(format_version=1, task_id=inputs['task_id'], package_version=inputs['package_version'],
                     batch_id=batch_id, revision=plan.get('revision', args.freeze_sha), manifest_sha256=inputs['manifest_sha256'],
                     inputs='inputs.json', config=config, simulated_start=inputs['steps'][0]['at'],
                     simulated_end=inputs['steps'][-1]['at'], runs=entries, results=report)
        notes = args.analysis.read_text() if args.analysis else ''
        text = analysis(runs, read(args.plain / 'tests/rubrics.json'), batch, notes)
        check(not PRIVATE.search(text.encode()), 'Private report data')
        (dest / 'failure-analysis.md').write_text(text)
        batch['sha256'] = inventory(dest)
        save(dest / 'manifest.json', batch)
        dest.rename(args.out)
        print(batch_id, json.dumps(report))


def comparable(outcome):
    # The receiving test service stamps each new commit with its own wall
    # clock. Keep this field in the archive and validate both timestamps.
    # Simulated send/receipt times and all event IDs must still match exactly.
    for receipt in outcome['deliveries']:
        stamp(receipt.pop('committed_at'))
    return outcome


def replay(args):
    root = args.out
    batch = read(root / 'manifest.json')
    actual = inventory(root)
    actual.pop('manifest.json')
    check(actual == batch['sha256'], 'Archive files added, removed or changed')
    inputs = read(root / 'inputs.json')
    check(context(args, inputs) == inputs, 'Frozen inputs or builds changed')
    check(batch['manifest_sha256'] == inputs['manifest_sha256'] and batch['task_id'] == inputs['task_id'],
          'Wrong package or task')
    plan = read(root / 'plan.json') if (root / 'plan.json').exists() else {}
    check(not plan or plan['revision'] == batch['revision'], 'Revision mismatch')
    missing = validate_plan(plan, batch['runs'], inputs, batch['config'], args.package)
    check(statistics(batch['runs'], batch['config']['phase'], missing) == batch['results'], 'Aggregate mismatch')
    check(sorted(p.name for p in (root / 'runs').iterdir()) == sorted(r['run_id'] for r in batch['runs']),
          'Rollout index mismatch')
    count = 0
    env = {k:v for k,v in os.environ.items() if k in ('LANG','PATH','TMPDIR')}
    for entry in batch['runs']:
        ident = entry['run_id']
        src = root / 'runs' / ident
        run = read(src / 'run.json')
        check(entry['path'] == f'runs/{ident}/run.json' and all(entry[k] == v for k,v in run.items()
              if k != 'sessions'), f'{ident} summary')
        mode = ident.split('-')[0]
        build = getattr(args, mode).resolve()
        check(run['mode'] == ('unhinted' if mode == 'plain' else 'hinted') + '-' + batch['config']['phase'],
              'Condition')
        if run['status'] == 'complete':
            check(len(run['sessions']) == len(inputs['steps']) and run['final'] == run['sessions'][-1]['reward'],
                  f'{ident} final reward')
        for i, session in enumerate(run['sessions']):
            sid = inputs['steps'][i]['id']
            log = load_gz(src / f'{sid}-trace.json.gz')
            check(log['id'] == sid and all(log[k] == v for k,v in session.items()), 'Session mismatch')
            if 'opening' in log:
                check(digest(log['opening'].encode()) == inputs['openings'][sid][mode], 'Opening changed')
            if not session['complete']:
                continue
            verify_reward(log, sid, inputs['task_id'])
            raw = gzip.decompress((src / f'{sid}.json.gz').read_bytes())
            check(digest(raw) == session['snapshot_sha256'], 'Snapshot changed')
            with tempfile.TemporaryDirectory() as tmp:
                state = Path(tmp) / 'state.json'
                state.write_bytes(raw)
                subprocess.run(['node', build/'tests/test_outcomes.cjs', state, tmp], check=True, timeout=150,
                               stdout=subprocess.PIPE, env=dict(env, PALE_ROOT=str(build/'environment/pale')))
                check(read(Path(tmp) / 'reward.json') == log['reward'], f'{ident} {sid} reward changed')
                check(comparable(read(Path(tmp) / 'outcome.json')) == comparable(log['outcome']),
                      f'{ident} {sid} outcome changed')
            count += 1
        print(ident, run['status'], run.get('final'))
    print(f'{count} rewards and outcomes matched (fresh receipt commit timestamps checked separately).', json.dumps(batch['results']))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    create = commands.add_parser('archive')
    create.add_argument('raw', type=Path)
    again = commands.add_parser('replay')
    again.add_argument('out', type=Path)
    for p in (create, again):
        for field in ('plain', 'hinted', 'package'):
            p.add_argument(field, type=Path)
    create.add_argument('out', type=Path)
    create.add_argument('--pilot', action='store_true')
    create.add_argument('--freeze-sha')
    create.add_argument('--batch-id')
    create.add_argument('--analysis', type=Path, help='Optional Markdown observations for failure-analysis.md')
    create.add_argument('--cli', default='codex-cli 0.172.0')
    options = parser.parse_args()
    (archive if options.command == 'archive' else replay)(options)
