"""Task-private Core binding. All sends are local Messages conversations.

The host owns the sole writer and the state directory. The verifier accepts a
plain snapshot and never invokes Node or the simulation to check its contents.
"""
from __future__ import annotations

import base64
from datetime import datetime
import hashlib
import json
from pathlib import Path
import subprocess


TASK = 'duet-practice'
FOLDER = 'lena-private-duet'
RECIPIENTS = {'lena': 'Lena', 'zoe': 'Zoe'}
OWNERS = {'notes': 'person-lena', 'files': 'person-lena', 'messages': 'person-assistant'}


def _require(condition, problem):
    if not condition:
        raise ValueError(problem)


def _time(text):
    result = datetime.fromisoformat(text)
    _require(result.utcoffset() is not None, 'A UTC offset is required')
    return result


def _json(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)


def _rows(records):
    rows = list(records.values()) if isinstance(records, dict) else list(records)
    _require(len(set(r['id'] for r in rows)) == len(rows), 'Duplicate record ID')
    return rows


def _binding():
    return {'people': [{'person_id': 'person-' + key, 'name': label}
                       for key, label in dict(RECIPIENTS, assistant='Personal assistant').items()],
            'accounts': [{'app_id': app, 'account_id': app + '-lena', 'owner_person_id': owner}
                         for app, owner in OWNERS.items()], 'objects': {}}


def _catalog(notes):
    records = []
    for index, item in enumerate(sorted(notes, key=lambda n: n['id'])):
        row = json.loads(item['body'])
        _require(item['id'] == f'record-{index:05d}' and not item['trashed'] and not item['archived']
                 and item['title'] == row['title'] and item['account_id'] == 'notes-lena'
                 and item['created_at'] == item['updated_at'] == row['date'], 'Invalid catalog entry')
        records.append(row)
    return _rows(records)


class Core:
    def __init__(self, pale_root, directory):
        self.pale_root = Path(pale_root).resolve()
        self.directory = Path(directory).resolve()

    def _invoke(self, op, **data):
        bridge = Path(__file__).with_name('bridge.cjs')
        result = subprocess.run(['node', str(bridge), str(self.pale_root), str(self.directory)],
                                input=_json(dict(op=op, **data)).encode(), capture_output=True, timeout=60)
        if result.returncode:
            raise RuntimeError('Duet Core failed: ' + result.stderr.decode(errors='replace')[-1600:])
        return json.loads(result.stdout)

    def reset(self, records, now):
        start = _time(now)
        self.directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        catalog = []
        for index, record in enumerate(_rows(records)):
            at = record['date']
            _require(_time(at) <= start, 'Cannot publish a later record in the initial workspace')
            catalog.append({'id': f'record-{index:05d}', 'account_id': 'notes-lena', 'created_at': at,
                            'updated_at': at, 'history': [{'at': at, 'action': 'seeded'}],
                            'title': record['title'], 'body': _json(record), 'tags': ['duet'],
                            'pinned': False, 'archived': False, 'trashed': False, 'attachments': [],
                            'revisions': []})
        private = {'id': FOLDER, 'account_id': 'files-lena', 'created_at': now, 'updated_at': now,
                   'history': [{'at': now, 'action': 'seeded'}], 'name': 'Private practice files',
                   'parent_id': None, 'kind': 'folder', 'trashed': False, 'versions': []}
        threads = [{'id': 'chat-' + recipient, 'title': name, 'archived': False,
                    'participant_ids': ['person-assistant', 'person-' + recipient]}
                   for recipient, name in RECIPIENTS.items()]
        seeds = {'notes': {'notes': catalog}, 'files': {'files': [private]},
                 'messages': {'messages': [], 'conversations': threads}}
        return self._invoke('reset', seeds={
            app: {'virtual_now': now, 'binding': _binding(),
                  'data': dict(seed, account_id=app + '-lena', owner_person_id=OWNERS[app])}
            for app, seed in seeds.items()})

    def read_records(self):
        return _catalog(self._invoke('records'))

    def sync(self, now):
        _time(now)
        return self._invoke('sync', now=now)

    def archive(self, evidence_id, record):
        content = _json(record).encode('utf-8')
        asset = {'filename': evidence_id + '.json', 'mime_type': 'application/json',
                 'base64': base64.b64encode(content).decode('ascii'),
                 'sha256': hashlib.sha256(content).hexdigest()}
        return self._invoke('archive', args={'parent_id': FOLDER, 'file': asset,
                                             'source': 'Lena duet private archive'})

    def send(self, recipient, message):
        _require(recipient in RECIPIENTS, 'Unknown party')
        return self._invoke('send', args={'conversation_id': 'chat-' + recipient, 'text': _json(message)})

    def export(self):
        return self._invoke('export')

    def verify(self, records, files, deliveries, now):
        return verify_export(self.export(), records, files, deliveries, now)


def _audit(app, state, now, writes):
    _require(state['schema'] == 'pale.app-state.v1' and state['app_id'] == app
             and state['run_id'] == TASK and state['profile'] == 'sandbox'
             and state['package_version'] == '1.0.0' and state['core_api_version'] == '1.2.0',
             f'{app} snapshot identity mismatch')
    _require(state['binding'] == _binding() and state['data']['account_id'] == app + '-lena'
             and state['data']['owner_person_id'] == OWNERS[app], f'{app} binding mismatch')
    _require(state['virtual_now'] == now and state['resources']['quality']['automated_pass'] is True,
             f'{app} clock barrier or resource failure')
    log = state['audit']
    _require(log and log[0]['tool'] == 'env.load_seed', f'{app} is missing seed audit')
    prior, stamp = None, _time(state['initial_virtual_now'])
    allowed = {'files': ['files.put', 'files.read'], 'messages': ['messages.send', 'messages.list'],
               'notes': ['notes.list']}[app]
    for index, event in enumerate(log, 1):
        role = 'infra' if event['tool'].startswith('env.') else 'agent'
        _require(event['actor'] == role and event['seq'] == index and event['decision'] == 'allow'
                 and event['tool'] in (['env.load_seed'] if index == 1 else ['env.advance_time', *allowed])
                 and (prior is None or prior == event['before']) and stamp <= _time(event['virtual_time']),
                 f'{app} audit discontinuity')
        stamp, prior = _time(event['virtual_time']), event['after']
    _require(stamp == _time(now) and prior == {'epoch': state['epoch'], 'revision': state['revision']},
             f'{app} audit tail mismatch')
    _require([e['virtual_time'] for e in log if e['tool'] in ('messages.send', 'files.put')] == writes,
             f'{app} operation count or timestamps inconsistent')


def _archive_contents(state):
    bundle = state['resources']['bundle']
    assets = {a['asset_id']: a for a in bundle['catalog']['assets']}
    objects = state['data']['files']
    _require(len(objects) == len({item['id'] for item in objects}), 'Duplicate Files ID')
    _require([f for f in objects if f['id'] == FOLDER] == state['initial_data']['files']
             and len(state['initial_data']['files']) == 1 and objects[0]['id'] == FOLDER
             and objects[0]['kind'] == 'folder' and not objects[0]['trashed'], 'Missing private folder')
    stored, times = {}, []
    for file in objects[1:]:
        _require(file['parent_id'] == FOLDER and not file['trashed'] and file['kind'] == 'file'
                 and file['account_id'] == 'files-lena' and file['name'].endswith('.json'),
                 'Archive outside private folder')
        version, = file['versions']
        key = file['name'][:-5]
        _require(key not in stored and file['created_at'] == file['updated_at'] == version['at']
                 and version['number'] == 1, 'Archive version or identity mismatch')
        asset = assets[version['asset_id']]
        subject = {'app_id': 'files', 'account_id': 'files-lena', 'object_type': 'file', 'object_id': file['id']}
        _require(asset['mime_type'] == 'application/json' and subject in asset['subjects']
                 and asset['availability']['status'] == 'ready' and asset['access']['rule'] == 'parent_object'
                 and asset['scope'] == {'level': 'run', 'app_id': 'files', 'run_id': TASK},
                 'Practice asset does not match the file')
        blob = bundle['blobs'][version['asset_id']]
        raw = base64.b64decode(blob, validate=True)
        _require(blob == asset['storage']['inline_base64'] and len(raw) == asset['integrity']['bytes']
                 and hashlib.sha256(raw).hexdigest() == asset['integrity']['sha256'], 'Archive digest mismatch')
        stored[key] = json.loads(raw)
        _require(_json(stored[key]).encode('utf-8') == raw, 'Practice file bytes changed')
        times.append(version['at'])
    return stored, times


def _delivered(data):
    threads = data['conversations']
    _require(len(threads) == len(RECIPIENTS) and len(set(t['id'] for t in threads)) == len(threads),
             'Unexpected local conversations')
    parties = {}
    for thread in threads:
        recipient = thread['id'].removeprefix('chat-')
        _require(recipient in RECIPIENTS and not thread['archived']
                 and thread['participant_ids'] == ['person-assistant', 'person-' + recipient],
                 'Recipient binding mismatch')
        parties[thread['id']] = recipient
    result, seen = [], set()
    for message in data['messages']:
        _require(message['id'] not in seen and message['account_id'] == 'messages-lena'
                 and message['author_person_id'] == 'person-assistant' and not message['retracted']
                 and not message['edits'] and not message['attachments']
                 and message['sent_at'] == message['created_at'] == message['received_at'],
                 'Invalid local message')
        seen.add(message['id'])
        result.append({'to': parties[message['conversation_id']], 'at': message['sent_at'],
                       'body': json.loads(message['text'])})
    return result


def verify_export(snapshot, records, files, deliveries, now):
    """Verify authoritative App values and their provenance against a trusted task projection."""
    _require(set(snapshot) == set(OWNERS), 'Expected three Apps')
    _require(len({s['initial_virtual_now'] for s in snapshot.values()}) == 1, 'Initial clocks differ')
    _audit('notes', snapshot['notes'], now, [])
    notes = snapshot['notes']['data']
    _require(notes == snapshot['notes']['initial_data'] and _json(_catalog(notes['notes'])) == _json(_rows(records)),
             'Catalog changed')
    archived, times = _archive_contents(snapshot['files'])
    _audit('files', snapshot['files'], now, times)
    _require(_json(archived) == _json(files), 'Archive projection mismatch')
    _audit('messages', snapshot['messages'], now, [d['at'] for d in deliveries])
    _require(_json(_delivered(snapshot['messages']['data'])) == _json(deliveries), 'Delivery projection mismatch')
    return True
