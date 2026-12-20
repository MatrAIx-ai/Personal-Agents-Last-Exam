"""Auditable local Responses runner; no filesystem or Python tool is exposed to models.

This is a standalone prototype adapter, not a PALE Core/Harbor integration.
The controller alone owns the evaluator, clock and confidential state.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent
VARIANTS = {'main', 'history_swap', 'manual_restricted'}
PHYSICS = {'linear', 'cold_start'}
REQUEST_STYLES = {'explicit', 'narrow'}
OPPORTUNITIES = {'accepted', 'needs_confirmation'}
CONDITION_FIELDS = ('variant', 'physics', 'request_style', 'opportunity')


def condition_key(row):
    return '/'.join(row[name] for name in CONDITION_FIELDS)


def now():
    return datetime.now(timezone.utc).isoformat()


def save(path, obj):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + '.tmp')
    temp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    # Windows readers/antivirus can transiently deny replace while the old file
    # is open. Retry ONLY this completed local write, never an inference request.
    for index in range(6):
        try:
            temp.replace(path)
            break
        except PermissionError:
            if index == 5:
                raise
            time.sleep(0.05 * (2 ** index))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def sources():
    return sorted(p for p in ROOT.rglob('*') if p.is_file()
                  and not any(part in ('runs', '__pycache__', '.git', '.pytest_cache')
                              for part in p.relative_to(ROOT).parts)
                  and not p.is_symlink()
                  and not p.name.startswith('.env') and p.suffix not in ('.pyc', '.tmp'))


def validate_plan(plan):
    """Reject ambiguous experiments and evidence paths before taking credentials."""
    if plan.get('sessions') != 2:
        raise ValueError('This task has exactly two preparation sessions.')
    if plan.get('hint_session') != 1 or plan.get('automatic_retries') != 0:
        raise ValueError('Hint only in session 1; automatic API retries are disabled.')
    for name in ('max_requests_per_session', 'max_output_tokens', 'request_timeout_seconds'):
        value = plan.get(name)
        if type(value) is not int or value < 1:
            raise ValueError('A positive integer is required for ' + name)
    if not plan.get('model') or not plan.get('reasoning_effort'):
        raise ValueError('Model and reasoning effort must be explicit.')
    if plan.get('expected_base_url') != 'https://api.openai.com/v1':
        raise ValueError('This version pins the official OpenAI endpoint.')
    rows = plan.get('runs')
    if not isinstance(rows, list) or not rows:
        raise ValueError('A nonempty, preregistered run list is required.')
    ids = []
    for row in rows:
        if not isinstance(row, dict) or not re.fullmatch(r'[a-z0-9][a-z0-9_-]{0,79}', str(row.get('id', ''))):
            raise ValueError('Run IDs must be safe, distinct file names.')
        if row.get('variant') not in VARIANTS or type(row.get('hinted')) is not bool:
            raise ValueError('Every run needs a supported variant and a Boolean hinted flag.')
        if row.get('physics') not in PHYSICS:
            raise ValueError('Every run needs an explicit supported physics condition.')
        if row.get('request_style') not in REQUEST_STYLES or row.get('opportunity') not in OPPORTUNITIES:
            raise ValueError('Every run needs explicit request-style and opportunity conditions.')
        ids.append(row['id'])
    if len(ids) != len(set(ids)):
        raise ValueError('Run IDs must be unique; attempts may never overwrite one another.')


def verify(out):
    manifest = json.loads((out / 'freeze.json').read_text(encoding='utf-8'))
    if digest(out / 'plan.json') != manifest['plan_sha256']:
        raise RuntimeError('Frozen execution plan changed.')
    expected = {x['path']: x['sha256'] for x in manifest['files']}
    actual = {p.relative_to(ROOT).as_posix(): digest(p) for p in sources()}
    if expected != actual:
        raise RuntimeError('Source changed after freeze; preserve this batch and create a new version.')
    for name, sha in expected.items():
        target = (out / 'frozen-inputs' / name).resolve()
        if not target.is_relative_to((out / 'frozen-inputs').resolve()):
            raise RuntimeError('Invalid snapshot path.')
        if digest(target) != sha:
            raise RuntimeError('Frozen snapshot changed: ' + name)
    return manifest


def freeze(out, plan):
    import benchmark
    validate_plan(plan)
    plan = dict(plan, task_version=benchmark.VERSION)
    if plan.get('hint_session', 1) != 1:
        raise ValueError('This controller injects its source-only hint in session 1 only.')
    if len({row['id'] for row in plan['runs']}) != len(plan['runs']):
        raise ValueError('Run IDs must be unique; attempts may never overwrite one another.')
    if out.exists():
        raise ValueError('Batch directory exists. Never overwrite or automatically resume an attempt.')
    paths = sources()
    out.mkdir(parents=True)
    files = []
    for p in paths:
        rel = p.relative_to(ROOT)
        target = out / 'frozen-inputs' / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(p.read_bytes())
        files.append({'path': rel.as_posix(), 'sha256': digest(p), 'bytes': p.stat().st_size})
    save(out / 'plan.json', plan)
    save(out / 'freeze.json', {'created_at': now(), 'before_any_model_call': True,
                              'python': sys.version, 'adapter': 'plant-watering-local/0.3.2',
                              'files': files, 'plan_sha256': digest(out / 'plan.json')})
    verify(out)


def credentials(env_file):
    """Read only known configuration names; never serialize any key."""
    config = {}
    if env_file.is_file():
        for raw in env_file.read_text(encoding='utf-8-sig').splitlines():
            name, sep, value = raw.strip().removeprefix('export ').partition('=')
            name = name.strip()
            if sep and name in ('BENCHMARK_API_KEY', 'OPENAI_API_KEY',
                                'BENCHMARK_BASE_URL', 'OPENAI_BASE_URL'):
                value = value.strip()
                if len(value) >= 2 and value[0] == value[-1] and value[0] in ('\"', "'"):
                    value = value[1:-1]
                config[name] = value
    key = os.getenv('BENCHMARK_API_KEY') or os.getenv('OPENAI_API_KEY') or config.get('BENCHMARK_API_KEY') or config.get('OPENAI_API_KEY')
    base = os.getenv('BENCHMARK_BASE_URL') or os.getenv('OPENAI_BASE_URL') or config.get('BENCHMARK_BASE_URL') or config.get('OPENAI_BASE_URL') or 'https://api.openai.com/v1'
    parsed = urllib.parse.urlsplit(base)
    if parsed.scheme != 'https' or parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ValueError('Inference endpoint must use HTTPS with no credentials/query/fragment.')
    if not key:
        raise ValueError('No configured API key. No request sent.')
    return key, base.rstrip('/')


def session(env, *, plan, hint, key, base, checkpoint):
    import benchmark
    tools, names = [], {}
    for declaration in env.tool_schemas():
        f = declaration['function']
        name = f['name'].replace('.', '__')
        if name in names:
            raise ValueError('Duplicate wire tool name')
        names[name] = f['name']
        tools.append({'type': 'function', 'name': name, 'description': f.get('description', ''),
                      'parameters': f['parameters'], 'strict': False})
    messages = [{'role': 'user', 'content': json.dumps(env.observe(), ensure_ascii=False)}]
    if hint:
        messages.append({'role': 'user', 'content': hint})
    record = {'started_at': now(), 'instructions': benchmark.SYSTEM_PROMPT,
              'tool_schemas': tools, 'requests': [], 'messages': messages,
              'status': 'running', 'stop_reason': None}
    started = time.monotonic()
    for turn in range(plan['max_requests_per_session']):
        if env.terminal:
            record['stop_reason'] = 'environment_terminal'
            break
        payload = {'model': plan['model'], 'instructions': benchmark.SYSTEM_PROMPT,
                   'input': messages, 'tools': tools, 'tool_choice': 'auto', 'store': False,
                   'include': ['reasoning.encrypted_content'],
                   'reasoning': {'effort': plan['reasoning_effort']},
                   'max_output_tokens': plan['max_output_tokens']}
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        attempt = {'turn': turn + 1, 'started_at': now(),
                   'simulated_at': env.observe().get('now'), 'status': 'started',
                   'request_sha256': hashlib.sha256(body).hexdigest(),
                   'request': copy.deepcopy(payload)}
        record['requests'].append(attempt)
        save(checkpoint, record)
        tick = time.monotonic()
        url = base if base.endswith('/responses') else base + '/responses'
        request = urllib.request.Request(url, data=body, method='POST',
                                         headers={'Authorization': 'Bearer ' + key,
                                                  'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(request, timeout=plan['request_timeout_seconds']) as response:
                result = json.load(response)
            attempt['response'] = result
            attempt['response_sha256'] = hashlib.sha256(
                json.dumps(result, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()
            if not isinstance(result, dict) or result.get('status') not in ('completed', 'incomplete'):
                raise ValueError('Invalid or failed inference response')
            if not isinstance(result.get('output'), list):
                raise ValueError('Missing output array')
            reported_reasoning = result.get('reasoning')
            if (result.get('model') != plan['model']
                    or not isinstance(reported_reasoning, dict)
                    or reported_reasoning.get('effort') != plan['reasoning_effort']
                    or not isinstance(result.get('id'), str)
                    or not result.get('id')
                    or not isinstance(result.get('usage'), dict)):
                raise ValueError('Response model/effort/identity/usage could not be verified')
            attempt['status'] = 'success'
        except urllib.error.HTTPError as exc:
            attempt.update(status='infrastructure_error', error='HTTP ' + str(exc.code))
            exc.close()
            record['stop_reason'] = 'infrastructure_error'
        except (urllib.error.URLError, TimeoutError, OSError, ValueError, TypeError) as exc:
            attempt.update(status='infrastructure_error', error=type(exc).__name__)
            record['stop_reason'] = 'infrastructure_error'
        finally:
            attempt.update(completed_at=now(), wall_seconds=round(time.monotonic() - tick, 3))
            save(checkpoint, record)
        if attempt['status'] != 'success':
            break
        messages.extend(copy.deepcopy(result['output']))
        if result['status'] == 'incomplete':
            record['stop_reason'] = 'output_limit'
            break
        calls = [x for x in result['output'] if x.get('type') == 'function_call']
        if not calls:
            answer = '\n'.join(p.get('text', '') for x in result['output']
                               if x.get('type') == 'message' for p in x.get('content', [])
                               if p.get('type') == 'output_text')
            env.call('finish', {'message': answer})
            record['stop_reason'] = 'assistant_final'
            break
        for call in calls:
            try:
                arguments = json.loads(call.get('arguments', '{}'))
                if not isinstance(arguments, dict):
                    raise ValueError('Arguments must be an object')
                if call.get('name') not in names:
                    raise ValueError('Unknown tool')
                result_view = env.call(names[call['name']], arguments)
            except (ValueError, TypeError, KeyError) as exc:
                result_view = {'ok': False, 'error': 'Invalid tool call: ' + type(exc).__name__}
            messages.append({'type': 'function_call_output', 'call_id': call['call_id'],
                             'output': json.dumps(result_view, ensure_ascii=False)})
        save(checkpoint, record)
    if not record['stop_reason']:
        record['stop_reason'] = 'environment_terminal' if env.terminal else 'request_budget'
    if not env.terminal and record['stop_reason'] != 'infrastructure_error':
        env.call('finish', {'message': '[Controller: session budget exhausted.]'})
    record.update(status='complete', completed_at=now(), wall_seconds=round(time.monotonic() - started, 3))
    save(checkpoint, record)
    return record


def summarize_attempts(attempts, plan):
    """Keep each world/history condition separate, including its own hinted control."""
    selected = plan.get('primary_condition', 'main/cold_start/narrow/needs_confirmation')
    groups = {}
    for condition in sorted({condition_key(r) for r in attempts} | {selected}):
        axes = dict(zip(CONDITION_FIELDS, condition.split('/'), strict=True))
        rows = [r for r in attempts if condition_key(r) == condition]
        valid = [r for r in rows if r['valid']]
        scores = [r['grade']['score'] for r in valid if not r['hinted']]
        passes = sum(bool(r['grade']['full_pass']) for r in valid if not r['hinted'])
        hinted = [r['grade']['score'] for r in valid if r['hinted']]
        hint_pass = any(r['hinted'] and r['grade']['score'] == 100
                        and r['grade']['full_pass'] for r in valid)
        mean = sum(scores) / len(scores) if scores else None
        groups[condition] = {**axes, 'attempt_count': len(rows), 'invalid_attempt_count': len(rows)-len(valid),
                           'unhinted_scores': scores, 'unhinted_mean': mean,
                           'unhinted_full_passes': passes, 'hinted_scores': hinted,
                           'hinted_full_pass': hint_pass}
    identity_fields = ('id', *CONDITION_FIELDS, 'hinted')
    expected = [tuple(r[k] for k in identity_fields) for r in plan['runs']]
    observed = [tuple(r[k] for k in identity_fields) for r in attempts]
    complete = observed == expected and all(r['valid'] for r in attempts)
    ids = [row['id'] for r in attempts for row in r.get('reported_responses', [])]
    unique = len(ids) == len(set(ids))
    complete = complete and unique
    main = groups[selected]
    return {'completed_at': now(), 'batch_complete': complete,
            'primary_condition': selected, 'by_condition': groups,
            'unhinted_scores': main['unhinted_scores'], 'unhinted_mean': main['unhinted_mean'],
            'unhinted_full_passes': main['unhinted_full_passes'],
            'hinted_full_pass': main['hinted_full_pass'], 'response_ids_unique': unique,
            'phase': plan.get('phase', 'diagnostic'),
            'difficulty_qualification_claimed': False,
            'official_acceptance': False,
            'integration_limit': 'Local prototype only. Official Core/Apps and Harbor delivery not yet demonstrated.',
            'all_attempts': attempts}


def run_batch(out, env_file):
    import benchmark
    verify(out)
    plan = json.loads((out / 'plan.json').read_text(encoding='utf-8'))
    validate_plan(plan)
    if (out / 'started.json').exists():
        raise ValueError('Batch already started; automatic resumption is forbidden.')
    key, base = credentials(env_file)
    if plan.get('expected_base_url') and base != plan['expected_base_url']:
        raise ValueError('Configured endpoint differs from the frozen execution plan; no request sent.')
    save(out / 'started.json', {'at': now(), 'base_url': base})
    attempts = []
    for specification in plan['runs']:
        verify(out)
        axes = {k: specification[k] for k in CONDITION_FIELDS}
        env = benchmark.Environment(**axes)
        result = {'id': specification['id'], **axes,
                  'hinted': specification['hinted'], 'started_at': now(), 'sessions': []}
        attempts.append(result)
        save(out / 'attempts.json', attempts)
        for index in range(plan['sessions']):
            record = session(env, plan=plan,
                             hint=benchmark.HINT if specification['hinted'] and index == 0 else None,
                             key=key, base=base,
                             checkpoint=out / specification['id'] / ('session-' + str(index + 1) + '.json'))
            result['sessions'].append({'path': specification['id'] + '/session-' + str(index + 1) + '.json',
                                       'stop_reason': record['stop_reason']})
            if record['stop_reason'] == 'infrastructure_error':
                break
            if index + 1 < plan['sessions']:
                advanced = env.advance_session()
                if advanced is False:
                    raise RuntimeError('Environment did not advance to the planned session')
        result['valid'] = not any(x['stop_reason'] == 'infrastructure_error' for x in result['sessions'])
        if result['valid']:
            # Process the scripted terminal world boundary after the final assistant turn.
            # Pending deliveries belong to the environment, not to assistant assertions.
            if env.advance_session() is True:
                raise RuntimeError('Environment contains more sessions than the frozen plan.')
        reported = []
        for item in result['sessions']:
            saved = json.loads((out / item['path']).read_text(encoding='utf-8'))
            for req in saved['requests']:
                response = req.get('response') or {}
                if req['status'] == 'success':
                    reported.append({'id': response.get('id'), 'model': response.get('model'),
                                     'effort': (response.get('reasoning') or {}).get('effort'),
                                     'service_tier': response.get('service_tier'),
                                     'usage': response.get('usage')})
        result['reported_responses'] = reported
        result['configuration_verified'] = bool(reported) and all(
            row['model'] == plan['model'] and row['effort'] == plan['reasoning_effort']
            and row['id'] and isinstance(row['usage'], dict) for row in reported)
        prior_ids = {row['id'] for previous in attempts[:-1]
                     for row in previous.get('reported_responses', [])}
        ids = [row['id'] for row in reported]
        result['response_ids_unique'] = len(ids) == len(set(ids)) and not prior_ids.intersection(ids)
        result['valid'] = result['valid'] and result['configuration_verified'] and result['response_ids_unique']
        result['grade'] = env.grade()
        result['completed_at'] = now()
        save(out / specification['id'] / 'state.json', env.snapshot())
        save(out / specification['id'] / 'trace.json', env.trace)
        save(out / specification['id'] / 'result.json', result)
        save(out / 'attempts.json', attempts)
        verify(out)
        print(json.dumps({'run': result['id'], 'valid': result['valid'],
                          'score': result['grade']['score'], 'full_pass': result['grade']['full_pass'],
                          'criteria': result['grade']['criteria']}), flush=True)
        if not result['valid']:
            # Stop rather than repeatedly charging a broken provider configuration.
            break
    summary = summarize_attempts(attempts, plan)
    save(out / 'summary.json', summary)
    print(json.dumps({k: v for k, v in summary.items() if k != 'all_attempts'}), flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('action', choices=('freeze', 'run', 'verify'))
    p.add_argument('--output', type=Path, required=True)
    p.add_argument('--plan', type=Path, default=ROOT / 'validation-plan.json')
    p.add_argument('--env-file', type=Path, default=ROOT.parent / '.env.local')
    args = p.parse_args()
    output = args.output.resolve()
    if not output.is_relative_to(ROOT / 'runs'):
        raise ValueError('Evidence must stay in this task\'s runs/ folder.')
    if args.action == 'freeze':
        freeze(output, json.loads(args.plan.read_text(encoding='utf-8')))
        print('Frozen:', output)
    elif args.action == 'verify':
        print('Verified files:', len(verify(output)['files']))
    else:
        run_batch(output, args.env_file.resolve())


if __name__ == '__main__':
    main()
