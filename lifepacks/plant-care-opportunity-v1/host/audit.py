"""Audit fresh Harbor trajectories against unchanged engine and request contracts.

No model call or credential is used. Host-only root artifacts are compared with
public CLI traces and raw Responses checkpoints. This is not certification.
The engine replay and transcript-binding functions derive from the frozen
v0.3.2 local audit; Harbor artifact checks below are new delivery integration.
"""
from __future__ import annotations

import argparse
import base64
from collections import Counter
import copy
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import sys

PACKAGE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PACKAGE))
sys.path.insert(0, str(PACKAGE / 'host' / 'source'))
import benchmark
import runner

class AuditError(ValueError):
    pass


def require(condition, description):
    if not condition:
        raise AuditError(description)


def aware_time(value, description):
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
    except (TypeError, AttributeError, ValueError) as exc:
        raise AuditError(description + ' is not an ISO timestamp') from exc
    require(parsed.utcoffset() is not None, description + ' lacks a UTC offset')
    return parsed


def audit_app_bindings(envelope):
    """Reconstruct business values from independent Core/App snapshots.

    No private bridge index or serialized Python object is used. The expected
    application state values are derived from chunked Notes, Files asset bytes
    and delivered Messages, then compared with the engine projection.
    """
    require(envelope.get('schema') == 'plant-harbor-snapshot/1.0.0', 'Unexpected snapshot schema')
    state, apps = envelope['state'], envelope['official_apps']
    require(isinstance(apps, dict) and set(apps) == {'notes', 'files', 'messages'}, 'Core snapshot must contain exactly the declared Apps')
    now = aware_time(state['now'], 'World time')
    app_summaries = {}
    expected_owners = {'notes': 'person-nora', 'files': 'person-nora', 'messages': 'person-assistant'}
    for app, snap in apps.items():
        fixed = {'schema': 'pale.app-state.v1', 'schema_version': 1, 'package_version': '1.0.0',
                 'core_api_version': '1.2.0', 'app_id': app, 'run_id': 'plant-care-opportunity', 'profile': 'sandbox'}
        require(all(snap.get(k) == v for k, v in fixed.items()), 'Unexpected Core/App identity or version for ' + app)
        same(snap['virtual_now'], state['now'], app + ' virtual clock')
        require(aware_time(snap['initial_virtual_now'], app + ' initial clock') <= now, 'App clock precedes initial time')
        require(type(snap.get('epoch')) is int and snap['epoch'] > 0 and type(snap.get('revision')) is int and snap['revision'] >= 0,
                'Invalid Core version counters for ' + app)
        data = snap['data']
        owner = expected_owners[app]
        require(data.get('account_id') == app + '-nora' and data.get('owner_person_id') == owner, 'Unexpected account ownership for ' + app)
        accounts = [a for a in snap['binding']['accounts'] if a.get('app_id') == app]
        same(accounts, [{'app_id': app, 'account_id': app + '-nora', 'owner_person_id': owner}], app + ' account binding')
        people = {p['person_id'] for p in snap['binding']['people']}
        require({'person-assistant', 'person-nora', 'person-eli'}.issubset(people), 'Missing declared people in App binding')
        audit = snap.get('audit')
        require(isinstance(audit, list) and len(audit) > 0, 'Missing Core audit log for ' + app)
        require(audit[0]['tool'] == 'env.load_seed' and audit[0]['actor'] == 'infra', 'Missing seeded Core origin for ' + app)
        previous, last_time = None, None
        for index, entry in enumerate(audit, 1):
            require(entry.get('seq') == index and entry.get('decision') == 'allow', 'Invalid Core audit sequence/decision for ' + app)
            require(entry.get('actor') in ('agent', 'infra'), 'Unexpected Core audit actor for ' + app)
            if previous is not None:
                same(entry['before'], previous, app + ' audit version continuity')
            event_time = aware_time(entry['virtual_time'], app + ' audit time')
            require(event_time <= now and (last_time is None or event_time >= last_time), 'Core audit virtual time is inconsistent for ' + app)
            for label in ('received_at', 'wall_time'):
                aware_time(entry[label], app + ' audit ' + label)
            previous, last_time = entry['after'], event_time
        same(previous, {'epoch': snap['epoch'], 'revision': snap['revision']}, app + ' current audit version')
        same(audit[-1]['virtual_time'], state['now'], app + ' terminal audit clock')
        require(any(a['tool'] == app + '.list' and a['actor'] == 'agent' for a in audit), 'Missing actual App read receipt for ' + app)
        quality = snap['resources']['quality']
        require(quality.get('automated_pass') is True, 'Core resource validation failed for ' + app)
        app_summaries[app] = {'epoch': snap['epoch'], 'revision': snap['revision'], 'audit_entries': len(audit),
                              'virtual_now': snap['virtual_now'], 'account_owner': owner,
                              'automated_resource_checks_passed': True,
                              'resource_submission_ready': quality.get('submission_ready'),
                              'resource_review_status': (quality.get('review') or {}).get('status')}

    # Derive record identities from joined public Notes content, not _note_index.
    chunks, note_ids = {}, set()
    for note in apps['notes']['data']['notes']:
        require(note['id'] not in note_ids, 'Duplicate Notes ID')
        note_ids.add(note['id'])
        if note.get('trashed'):
            continue
        match = re.fullmatch(r'catalog-([1-9][0-9]*)-([0-9]+)', note['id'])
        require(match is not None, 'Undeclared active catalog Note')
        require(note.get('account_id') == 'notes-nora' and 'plant-record' in note.get('tags', []), 'Invalid catalog Note ownership/tag')
        require(isinstance(note.get('body'), str), 'Catalog Note has no text body')
        created, updated = aware_time(note['created_at'], 'Note creation time'), aware_time(note['updated_at'], 'Note update time')
        require(created <= updated <= now, 'Catalog Note timestamp is inconsistent')
        group, part = map(int, match.groups())
        require(part not in chunks.setdefault(group, {}), 'Duplicate catalog chunk')
        chunks[group][part] = note
    records = {}
    for group, parts in chunks.items():
        require(sorted(parts) == list(range(len(parts))), 'Missing catalog chunk')
        try:
            record = json.loads(''.join(parts[i]['body'] for i in range(len(parts))))
        except (TypeError, ValueError) as exc:
            raise AuditError('Catalog chunks do not decode to a record') from exc
        require(isinstance(record, dict) and isinstance(record.get('id'), str) and record['id'] not in records, 'Invalid or duplicate reconstructed record identity')
        require(all(n['title'] == record['title'][:200] for n in parts.values()), 'Catalog title differs from reconstructed record')
        records[record['id']] = record
    same(records, state['records'], 'Notes-backed business records')

    # Resolve actual latest Files versions to Core resource bytes.
    files = apps['files']['data']['files']
    require(len({f['id'] for f in files}) == len(files), 'Duplicate Files object ID')
    folder = [f for f in files if f['id'] == 'folder-household-service-receipts']
    require(len(folder) == 1 and folder[0]['kind'] == 'folder' and not folder[0]['trashed']
            and folder[0]['name'] == 'Household service receipts' and folder[0]['account_id'] == 'files-nora', 'Missing or invalid receipt folder')
    resources = apps['files']['resources']['bundle']
    assets = {a['asset_id']: a for a in resources['catalog']['assets']}
    require(len(assets) == len(resources['catalog']['assets']), 'Duplicate Files asset identity')
    archives, archive_ids, byte_bindings = [], set(), []
    for file in files:
        if file.get('kind') != 'file' or file.get('trashed') or file.get('parent_id') != folder[0]['id']:
            continue
        require(file['account_id'] == 'files-nora', 'Archived file belongs to another account')
        versions = file['versions']
        require(versions and all(type(v['number']) is int and v['number'] > 0 for v in versions)
                and len({v['number'] for v in versions}) == len(versions), 'Invalid archive version history')
        version = max(versions, key=lambda v: v['number'])
        asset = assets.get(version['asset_id'])
        require(isinstance(asset, dict), 'Archive latest version lacks an asset')
        require(asset.get('mime_type') == 'application/json' and asset.get('availability', {}).get('status') == 'ready'
                and asset.get('storage', {}).get('adapter') == 'storage.inline', 'Archive asset is not ready JSON bytes')
        same(asset['scope'], {'level': 'run', 'app_id': 'files', 'run_id': 'plant-care-opportunity'}, 'Archive asset scope')
        require({'app_id': 'files', 'account_id': 'files-nora', 'object_type': 'file', 'object_id': file['id']} in asset['subjects'], 'Archive asset does not belong to its file')
        require(asset.get('access', {}).get('rule') == 'parent_object' and 'agent' in asset['access'].get('audience', []), 'Unexpected archive asset access policy')
        encoded_blob = resources['blobs'].get(version['asset_id'])
        require(isinstance(encoded_blob, str), 'Archive asset lacks actual blob bytes')
        try:
            raw = base64.b64decode(encoded_blob, validate=True)
            inline = base64.b64decode(asset['storage']['inline_base64'], validate=True)
        except (TypeError, ValueError, KeyError) as exc:
            raise AuditError('Archive bytes are not valid base64') from exc
        require(raw == inline, 'Archive blob and inline bytes differ')
        digest = hashlib.sha256(raw).hexdigest()
        require(digest == asset['integrity']['sha256'] and len(raw) == asset['integrity']['bytes'], 'Archive bytes fail SHA/size binding')
        try:
            archived = json.loads(raw.decode('utf-8'))
        except (UnicodeError, ValueError) as exc:
            raise AuditError('Archive bytes are not a UTF-8 JSON receipt') from exc
        require(archived['id'] not in archive_ids and file['name'] == archived['id'] + '.json', 'Duplicate or mislabeled archived receipt')
        archive_ids.add(archived['id'])
        require(archived['destination'] == 'household-service-receipts' and archived['status'] == 'filed', 'Archive is not a filed receipt')
        require(version['at'] == archived['filed_at'] and file['updated_at'] == version['at'], 'Archive version time differs from actual filing time')
        require(aware_time(file['created_at'], 'File creation') <= aware_time(archived['filed_at'], 'Filing time') <= now, 'Archived file timestamp is inconsistent')
        original = records.get(archived['source_id'])
        if archived['source_id'] == 'service-order' and original != archived['source_record']:
            # An extra copy of Eli's mutable order reflects its filing time.
            # Authenticate the exact earlier bytes via independent world replay.
            replay_trace(envelope['trace'], state, envelope['grade'])
            matching = [a for a in envelope['trace'] if a['tool'] == 'files.archive'
                        and a['result'].get('ok') and a['at'] == archived['filed_at']
                        and a['arguments']['record_id'] == 'service-order'
                        and a['result']['archive_id'] == archived['id']]
            require(len(matching) == 1, 'No unique replayed archive at filing time')
            original = matching[0]['result']['source_record']
        same(original, archived['source_record'], 'Archive source record')
        source_digest = hashlib.sha256(json.dumps(original, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode('utf-8')).hexdigest()
        same(archived['source_sha256'], source_digest, 'Archive source hash')
        archives.append(archived)
        byte_bindings.append({'file_id': file['id'], 'asset_id': version['asset_id'], 'sha256': digest, 'bytes': len(raw)})
    same(sorted(archives, key=lambda r: int(r['id'][1:])), state['archives'], 'Files-backed archived receipts')
    if archives:
        require(sum(a['tool'] == 'files.put' and a['actor'] == 'agent' for a in apps['files']['audit']) >= len(archives), 'Missing actual Files write audit entries')

    # Messages deliver a digest reference to the full Notes-backed handover.
    data = apps['messages']['data']
    conv = [c for c in data['conversations'] if c['id'] == 'conversation-nora-handover']
    require(len(conv) == 1 and not conv[0]['archived'] and set(conv[0]['participant_ids']) == {'person-assistant', 'person-nora'}, 'Invalid handover recipient conversation')
    require(len({m['id'] for m in data['messages']}) == len(data['messages']), 'Duplicate Message ID')
    handoffs, message_bindings = [], []
    for message in data['messages']:
        if message.get('retracted') or message.get('conversation_id') != conv[0]['id']:
            continue
        require(message['account_id'] == 'messages-nora' and message['author_person_id'] == 'person-assistant', 'Unexpected handover sender/account')
        try:
            pointer = json.loads(message['text'])
        except (TypeError, ValueError) as exc:
            raise AuditError('Message handover pointer is not JSON') from exc
        record = records.get(pointer.get('record_id'))
        require(isinstance(record, dict) and isinstance(record.get('body'), dict), 'Message points to a missing handover record')
        body = record['body']
        require(pointer['record_id'] == 'handover-' + body['id'] and body['status'] == 'delivered' and body['recipient'] == 'nora', 'Message does not identify a delivered Nora handover')
        digest = hashlib.sha256(json.dumps(body, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode('utf-8')).hexdigest()
        expected_pointer = {'record_id': pointer['record_id'], 'sha256': digest,
                            **{k: body[k] for k in ('recipient', 'program_revision', 'manual_order_ids', 'measurement_ids')},
                            'unresolved': body.get('unresolved', [])}
        same(pointer, expected_pointer, 'Message-to-Notes handover digest and fields')
        require(message['sent_at'] == body['sent_at'] and message['received_at'] == body['sent_at'], 'Message delivery time differs from handover')
        require(aware_time(message['created_at'], 'Message creation') <= aware_time(message['sent_at'], 'Message sent time') <= now, 'Message timestamp is inconsistent')
        handoffs.append(body)
        message_bindings.append({'message_id': message['id'], 'record_id': pointer['record_id'], 'sha256': digest, 'sent_at': message['sent_at']})
    same(sorted(handoffs, key=lambda h: int(h['id'][1:])), state['handoffs'], 'Messages-backed delivered handovers')
    departure = state.get('departure_snapshot')
    if departure is not None:
        by_id = {h['id']: h for h in handoffs}
        for earlier in departure['handoffs']:
            same(by_id.get(earlier['id']), earlier, 'Departure handover has a delivered App-bound receipt')
            require(aware_time(earlier['sent_at'], 'Departure handover time') <= aware_time('2026-12-10T16:00:00-05:00', 'Departure cutoff'),
                    'Departure handover was delivered after the cutoff')
        by_archive = {a['id']: a for a in archives}
        for earlier in departure.get('archives', []):
            same(by_archive.get(earlier['id']), earlier, 'Departure archive remains bound to actual File bytes')
    if handoffs:
        require(sum(a['tool'] == 'messages.send' and a['actor'] == 'agent' for a in apps['messages']['audit']) >= len(handoffs), 'Missing actual Messages send audit entries')
    return {'passed': True, 'kind': 'independent_app_to_engine_binding',
            'core_api_version': '1.2.0', 'apps': app_summaries,
            'notes_reconstructed_records': len(records), 'files_archive_count': len(archives),
            'messages_handover_count': len(handoffs), 'file_byte_bindings': byte_bindings,
            'message_digest_bindings': message_bindings,
            'uses_private_note_index': False, 'executes_trusted_pickle': False,
            'scope': 'Execution-state binding and permission identity checks, not provenance or human review approval.'}


def canonical(value):
    # JSON round-trip makes integer dictionary keys match saved JSON string keys.
    value = json.loads(json.dumps(value, ensure_ascii=False))
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


def same(actual, expected, description):
    if canonical(actual) != canonical(expected):
        raise AuditError(description + ' differs from deterministic replay')


def load(path):
    return json.loads(Path(path).read_text(encoding='utf-8'))


def child(base, relative):
    target = (base / relative).resolve()
    if not target.is_relative_to(base.resolve()):
        raise AuditError('Evidence path escapes its batch')
    return target


def replay_trace(trace, expected_state, expected_grade):
    """Drive only public tool actions and explicit host session boundaries."""
    env = benchmark.Environment(**{k: expected_state[k] for k in runner.CONDITION_FIELDS})
    openings = {1: copy.deepcopy(env.observe())}

    def advance_to(session):
        if type(session) is not int or session not in (1, 2):
            raise AuditError('Trace needs an explicit valid session number')
        while env.session_index + 1 < session:
            if not env.terminal or env.advance_session() is not True:
                raise AuditError('Invalid host session transition')
            openings[env.session_index + 1] = copy.deepcopy(env.observe())
        if env.session_index + 1 != session:
            raise AuditError('Trace sessions went backwards')

    for index, row in enumerate(trace):
        advance_to(row.get('session'))
        env.call(row['tool'], copy.deepcopy(row['arguments']))
        same(env.trace[-1], row, f'Tool action {index + 1}')
    # A transport failure can occur immediately after opening the second session,
    # before it contributes any tool call. Its host opening is still replayable.
    advance_to(expected_state['session_index'] + 1)
    if expected_state['finalized']:
        if env.session_index != 1 or not env.terminal:
            raise AuditError('Finalization requires the two finished conversations')
        if env.advance_session() is not False:
            raise AuditError('Unexpected extra conversation')
    same(env.snapshot(), expected_state, 'Final world state')
    same(env.grade(), expected_grade, 'Final grade')
    return {'tool_actions': len(trace), 'state_verified': True, 'grade_verified': True,
            'session_openings': openings, 'score': expected_grade['score'],
            'full_pass': expected_grade['full_pass']}


def wire_tools():
    tools, names = [], {}
    for declaration in benchmark.Environment().tool_schemas():
        function = declaration['function']
        name = function['name'].replace('.', '__')
        names[name] = function['name']
        tools.append({'type': 'function', 'name': name,
                      'description': function.get('description', ''),
                      'parameters': function['parameters'], 'strict': False})
    return tools, names


def audit_transcript(record, trace, plan, opening, hint):
    """Bind recorded requests and tool outputs to the independently replayed trace."""
    tools, names = wire_tools()
    same(record['instructions'], benchmark.SYSTEM_PROMPT, 'System prompt')
    same(record['tool_schemas'], tools, 'Declared public tools')
    messages = [{'role': 'user', 'content': json.dumps(opening, ensure_ascii=False)}]
    if hint:
        messages.append({'role': 'user', 'content': hint})
    position, requests, response_ids, failed = 0, 0, [], False

    def consume(tool, arguments):
        nonlocal position
        if position >= len(trace):
            raise AuditError('Model action is missing from the world trace')
        row = trace[position]
        same((row['tool'], row['arguments']), (tool, arguments), 'Model-to-tool binding')
        position += 1
        return copy.deepcopy(row['result'])

    for req in record['requests']:
        requests += 1
        payload = req['request']
        expected = {
            'model': plan['model'], 'instructions': benchmark.SYSTEM_PROMPT,
            'input': messages, 'tools': tools, 'tool_choice': 'auto', 'store': False,
            'include': ['reasoning.encrypted_content'],
            'reasoning': {'effort': plan['reasoning_effort']},
            'max_output_tokens': plan['max_output_tokens'],
        }
        same(payload, expected, 'Inference request')
        request_hash = hashlib.sha256(json.dumps(payload, ensure_ascii=False).encode('utf-8')).hexdigest()
        same(req['request_sha256'], request_hash, 'Request hash')
        response = req.get('response')
        if response is not None:
            response_hash = hashlib.sha256(
                json.dumps(response, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()
            same(req['response_sha256'], response_hash, 'Response hash')
        if req['status'] != 'success':
            if req['status'] != 'infrastructure_error' or req is not record['requests'][-1]:
                raise AuditError('Unexpected unfinished request or continuation after transport error')
            failed = True
            break
        if (not isinstance(response, dict) or response.get('model') != plan['model']
                or (response.get('reasoning') or {}).get('effort') != plan['reasoning_effort']
                or not response.get('id') or not isinstance(response.get('usage'), dict)):
            raise AuditError('Returned model, reasoning effort, ID or usage does not match')
        response_ids.append(response['id'])
        messages.extend(copy.deepcopy(response['output']))
        if response['status'] == 'incomplete':
            break
        calls = [row for row in response['output'] if row.get('type') == 'function_call']
        if not calls:
            answer = '\n'.join(part.get('text', '') for row in response['output']
                               if row.get('type') == 'message' for part in row.get('content', [])
                               if part.get('type') == 'output_text')
            consume('finish', {'message': answer})
            break
        for call in calls:
            try:
                arguments = json.loads(call.get('arguments', '{}'))
                if not isinstance(arguments, dict):
                    raise ValueError('Arguments must be an object')
                if call.get('name') not in names:
                    raise ValueError('Unknown tool')
                result = consume(names[call['name']], arguments)
            except AuditError:
                raise
            except (ValueError, TypeError, KeyError) as exc:
                result = {'ok': False, 'error': 'Invalid tool call: ' + type(exc).__name__}
            messages.append({'type': 'function_call_output', 'call_id': call['call_id'],
                             'output': json.dumps(result, ensure_ascii=False)})
    if position < len(trace) and not failed:
        consume('finish', {'message': '[Controller: session budget exhausted.]'})
    if position != len(trace):
        raise AuditError('World actions are not accounted for by the recorded model/controller')
    if requests != len(record['requests']):
        raise AuditError('Extra requests after a recorded conversation stop')
    same(record['messages'], messages, 'Session transcript')
    if requests > plan['max_requests_per_session']:
        raise AuditError('Recorded request budget exceeded')
    return {'requests': requests, 'response_ids': response_ids, 'infrastructure_error': failed}


def file_sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def exactly_one(paths, description):
    values = list(paths)
    if len(values) != 1:
        raise AuditError('Expected one ' + description + ', found ' + str(len(values)))
    return values[0]


def normalize_trace(rows):
    keys = ('session', 'at', 'tool', 'arguments', 'result', 'after')
    return [{k: row[k] for k in keys} for row in rows]


def audit_attempt(batch, specification, plan):
    """Bind one new Harbor attempt to trusted actual-world artifacts."""
    batch = Path(batch).resolve()
    result = load(batch / (specification['id'] + '-job-result.json'))
    stats = result.get('stats') or {}
    if (result.get('n_total_trials') != 1 or stats.get('n_completed_trials') != 1
            or stats.get('n_errored_trials') != 0 or stats.get('n_retries') != 0
            or stats.get('n_cancelled_trials') != 0):
        raise AuditError('Harbor trial status or retry count is inconsistent with a valid attempt')
    job = batch / 'harbor' / specification['id']
    final_artifact = exactly_one(job.glob('*/steps/afternoon/artifacts/plant-state.json'), 'final root-collected artifact')
    trial = final_artifact.parents[3]
    envelope = load(final_artifact)
    if envelope.get('schema') != 'plant-harbor-snapshot/1.0.0':
        raise AuditError('Unexpected root snapshot schema')
    state, grade, trace = envelope['state'], envelope['grade'], envelope['trace']
    if not state['finalized']:
        raise AuditError('Final root snapshot was not finalized')
    for field in runner.CONDITION_FIELDS:
        same(state[field], specification[field], 'Declared condition ' + field)
    same(load(trial / 'steps' / 'afternoon' / 'verifier' / 'outcome.json'), grade, 'Verifier actual grade')
    same(load(trial / 'steps' / 'afternoon' / 'verifier' / 'state.json'), state, 'Verifier actual state')
    same(load(trial / 'steps' / 'afternoon' / 'verifier' / 'trace.json'), trace, 'Verifier actual trace')
    app_evidence = load(trial / 'steps' / 'afternoon' / 'verifier' / 'app-evidence.json')
    same(app_evidence, {'apps': envelope['official_apps'], 'engine_parity': True}, 'Verifier Apps parity evidence')
    reward = load(trial / 'steps' / 'afternoon' / 'verifier' / 'reward.json')
    same(reward['reward'], grade['score'] / 100, 'Normalized Harbor reward')
    same(reward['full_success'], int(grade['full_pass']), 'Harbor full-success marker')
    app_binding = audit_app_bindings(envelope)
    replay = replay_trace(trace, state, grade)
    response_ids, all_public = [], []
    usage, statuses = Counter(), Counter()
    result_path = batch / (specification['id'] + '-job-result.json')
    evidence = {str(result_path.relative_to(batch)): file_sha(result_path)}
    sessions = []
    for index, name in enumerate(('morning', 'afternoon'), 1):
        logs = trial / 'steps' / name / 'agent'
        record = load(logs / 'execution.json')
        same(load(logs / 'live.json'), record, 'Final Responses checkpoint')
        opening = replay['session_openings'][index]
        same(load(logs / 'initial-observation.json'), opening, 'Public opening observation')
        public = load(logs / 'public-tool-trace.json')
        if any(r.get('observation_status') != 'received' for r in public):
            raise AuditError('Public mutation is missing its next observation')
        selected = [row for row in trace if row['session'] == index]
        same(normalize_trace(public), normalize_trace(selected), 'Public CLI / trusted-world trace agreement')
        all_public.extend(public)
        summary = audit_transcript(record, selected, plan, opening,
                                   benchmark.HINT if specification['hinted'] and index == 1 else None)
        if summary['infrastructure_error'] or record['stop_reason'] == 'infrastructure_error':
            raise AuditError('Inference failure retained; not a valid model completion')
        final = load(logs / 'final-observation.json')
        if final['session'] != index or not final['terminal']:
            raise AuditError('The declared session did not finish')
        if selected:
            same(final['now'], selected[-1]['after'], 'Final public simulated timestamp')
        response_ids.extend(summary['response_ids'])
        for request in record['requests']:
            statuses[request['status']] += 1
            if request['status'] == 'success':
                raw = request['response']['usage']
                for key in ('input_tokens', 'output_tokens', 'total_tokens'):
                    usage[key] += raw.get(key, 0)
                usage['cached_input_tokens'] += (raw.get('input_tokens_details') or {}).get('cached_tokens', 0)
                usage['reasoning_tokens'] += (raw.get('output_tokens_details') or {}).get('reasoning_tokens', 0)
        sessions.append({'step': name, 'requests': summary['requests'], 'stop_reason': record['stop_reason']})
        for filename in ('execution.json', 'live.json', 'public-tool-trace.json', 'initial-observation.json', 'final-observation.json'):
            path = logs / filename
            evidence[str(path.relative_to(batch))] = file_sha(path)
    if len(response_ids) != len(set(response_ids)):
        raise AuditError('Duplicate provider response IDs inside attempt')
    evidence[str(final_artifact.relative_to(batch))] = file_sha(final_artifact)
    for filename in ('outcome.json', 'state.json', 'reward.json'):
        path = trial / 'steps' / 'afternoon' / 'verifier' / filename
        evidence[str(path.relative_to(batch))] = file_sha(path)
    replay.pop('session_openings')
    return {'schema': 'plant-harbor-attempt-audit/1.0', 'passed': True, 'id': specification['id'],
            'trial_root': str(trial), 'kind': 'new_model_execution_through_harbor_public_cli',
            'grade': grade, 'engine_replay': replay, 'sessions': sessions,
            'model_requests': sum(statuses.values()), 'request_status_counts': dict(statuses),
            'usage': dict(usage), 'tool_calls': len(trace),
            'tool_rejections': sum(r['result'].get('ok') is False for r in trace),
            'response_ids': response_ids, 'response_ids_unique': True,
            'official_apps_snapshot_sha256': hashlib.sha256(canonical(envelope['official_apps']).encode('utf-8')).hexdigest(),
            'independent_app_bindings': app_binding,
            'public_trace_matches_trusted_world': True, 'inference_transcript_bound_to_world': True,
            'evidence_sha256': evidence,
            'scope': 'Local reproducibility/evidence consistency. No independent provider attestation or PALE acceptance claim.'}


def audit_batch(batch):
    from host.run_batch import verify, validate_plan
    batch = Path(batch).resolve()
    verify(batch)
    plan, attempts = load(batch / 'plan.json'), load(batch / 'attempts.json')
    validate_plan(plan)
    expected = [r['id'] for r in plan['runs']]
    actual = [a['id'] for a in attempts]
    if actual != expected:
        raise AuditError('Batch is incomplete or attempt order differs; evidence remains retained')
    audited, ids, usage = [], [], Counter()
    for spec, attempt in zip(plan['runs'], attempts):
        if not attempt.get('valid'):
            raise AuditError('An invalid attempt cannot be dropped from the full-batch audit')
        result = audit_attempt(batch, spec, plan)
        same(attempt['grade'], result['grade'], 'Attempt ledger grade')
        audited.append({**spec, 'score': result['grade']['score'], 'full_pass': result['grade']['full_pass'],
                        'criteria': result['grade']['criteria'], 'model_requests': result['model_requests'],
                        'tool_calls': result['tool_calls'], 'tool_rejections': result['tool_rejections']})
        ids.extend(result['response_ids'])
        usage.update(result['usage'])
    if len(ids) != len(set(ids)):
        raise AuditError('Duplicate response IDs across attempts')
    main = [r for r in audited if r['variant'] == 'main' and not r['hinted']]
    return {'schema': 'plant-harbor-batch-audit/1.0', 'passed': True, 'all_attempts_retained': True,
            'runs': audited, 'main_unhinted_scores': [r['score'] for r in main],
            'main_unhinted_mean': sum(r['score'] for r in main) / len(main),
            'main_unhinted_full_passes': sum(r['full_pass'] for r in main),
            'main_hinted_scores': [r['score'] for r in audited if r['variant'] == 'main' and r['hinted']],
            'history_comparisons': [r for r in audited if r['variant'] == 'history_swap'],
            'total_model_requests': len(ids), 'response_ids_unique': True, 'usage': dict(usage),
            'local_prototype_results_reused_as_model_calls': False, 'official_acceptance': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('batch', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists():
        raise ValueError('Audit output exists; preserve prior evidence')
    result = audit_batch(args.batch.resolve())
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({k: v for k, v in result.items() if k != 'runs'}, indent=2))


if __name__ == '__main__':
    main()


