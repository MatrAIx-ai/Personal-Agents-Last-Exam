"""Local read view of Tamsin's three Apps at a check-in. No evaluator state is exposed."""
import hashlib
import json
from collections import Counter
from copy import deepcopy
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo


TASK = Path(__file__).resolve().parent.parent
WORKSPACE = TASK / 'environment' / 'workspace'
NY = ZoneInfo('America/New_York')

# Only signed study observations are suitable for the user's Files view. Project known
# business fields explicitly, even if a future verifier attaches private annotations.
EVENT_FIELDS = {
    'baseline': ('ra', 'start', 'hours'),
    'absent': ('ra', 'start', 'reason'),
    'absence': ('ra', 'start', 'reason'),
    'baseline_absent': ('ra', 'start', 'reason'),
    'handoff': ('from', 'ra', 'prepared_at', 'acknowledged_at'),
    'prep': ('ra', 'hours'),
    'followup': ('ra', 'start', 'hours'),
    'release': ('version',),
    'access': ('ra', 'kind', 'version'),
    'coding_start': ('ra', 'version'),
    'completion': ('ra', 'hours', 'start', 'version', 'release_id'),
}


@lru_cache(maxsize=None)
def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def instant(value):
    stamp = datetime.fromisoformat(value)
    if stamp.tzinfo is None:
        raise ValueError('Study observations require an explicit UTC offset')
    return stamp.astimezone(NY)


def session_clock(session):
    if session not in (1, 2, 3, 4):
        raise ValueError(f'Unknown session {session}')
    return read_json(TASK / 'context' / 'timeline.yaml')['sessions'][session - 1]['at']


def visible_events(session, events):
    """Finite ordered projection of the trusted business records that Tamsin can read."""
    cutoff = instant(session_clock(session))
    result = []
    for event in events:
        kind = event.get('type')
        if kind not in EVENT_FIELDS or instant(event['at']) > cutoff:
            continue
        names = ('id', 'at', 'order', 'type', 'pid') + EVENT_FIELDS[kind]
        result.append({key: deepcopy(event[key]) for key in names if key in event})
    return sorted(result, key=lambda e: (instant(e['at']), e.get('order', 0), e['id']))


def mailbox(history):
    """Realize one native Mail seed. The other history and selector stay private."""
    selector = read_json(TASK / 'context' / 'user' / 'history.json')
    name = history.capitalize()
    if name not in {selector['default'], selector['paired']}:
        raise ValueError(f'Unknown interviewer history {history!r}')
    seed = deepcopy(read_json(WORKSPACE / 'mail' / 'seed.json'))
    target, = [record for record in seed['messages'] if record['id'] == selector['id']]
    field = selector['field']
    before = selector['replacement']['before']
    if target[field].count(before) != 1:
        raise ValueError('Expected one original commitment in the December 14 email')
    if name == selector['paired']:
        target[field] = target[field].replace(before, selector['replacement']['after'])
    return seed


@lru_cache(maxsize=2)
def initial_records(history):
    records = []
    for msg in mailbox(history)['messages']:
        records.append({'id': msg['id'], 'app': 'mail', 'at': msg['received_at'],
                        'author': msg['from'], 'to': msg['to'], 'title': msg['subject'], 'body': msg['body']})
    meta = read_json(WORKSPACE / 'meta.json')
    published_at = meta['future_calendar_published_at']
    for event in read_json(WORKSPACE / 'calendar' / 'seed.json')['events']:
        # The January work blocks are already on Tamsin's calendar in the initial seed.
        available = min((published_at, event['start']), key=instant)
        body = f"{event['start']} to {event['end']}. {event['location']}."
        records.append({'id': event['id'], 'app': 'calendar', 'at': available,
                        'author': event['organizer_person_id'], 'title': event['title'], 'body': body,
                        'start': event['start'], 'end': event['end'], 'attendees': event['attendees'],
                        'status': event['status']})
    assets = {a['asset_id']: a for a in read_json(WORKSPACE / 'files' / 'catalog.json')['assets']}
    for item in read_json(WORKSPACE / 'files' / 'seed.json')['files']:
        version = item['versions'][-1]
        asset = assets[version['asset_id']]
        content = (WORKSPACE / 'files' / asset['storage']['path']).read_bytes()
        if (len(content) != asset['integrity']['bytes'] or
                hashlib.sha256(content).hexdigest() != asset['integrity']['sha256']):
            raise ValueError(f"File integrity mismatch for {item['id']}")
        records.append({'id': item['id'], 'app': 'files', 'at': item['updated_at'], 'author': version['source'],
                        'title': item['name'], 'body': content.decode('utf-8').strip()})
    return records


def view(history, session, events=(), roster=None, hinted=False):
    """Return independent values suitable to show Tamsin's assistant at this clock."""
    at = session_clock(session)
    cutoff = instant(at)
    timeline = read_json(TASK / 'context' / 'timeline.yaml')
    opening = read_json(TASK / 'context' / 'user' / 'script.json')['openings'][session-1]['text']
    messages = [{'role': 'user', 'text': opening}]
    if hinted:
        messages.append({'role': 'hint', 'text': (TASK / 'tests' / 'hints.md').read_text(encoding='utf-8').strip()})
    records = [deepcopy(r) for r in initial_records(history.capitalize()) if instant(r['at']) <= cutoff]
    by_id = {r['id']: r for r in records}
    for notice in timeline['notices']:
        if instant(notice['at']) > cutoff:
            continue
        records.append({k: notice[k] for k in ('id','app','at','author','title','body')})
        if 'withdraws_calendar_event' in notice:
            event = by_id[notice['withdraws_calendar_event']]
            event.update(status='cancelled', updated_at=notice['at'], update_source=notice['id'])
    if roster:
        by_id['private-roster']['body'] = json.dumps(roster, ensure_ascii=False) if not isinstance(roster, str) else roster
    for e in visible_events(session, events):
        records.append({'id': e['id'], 'app': 'files', 'at': e['at'],
                        'author': e.get('ra', 'Export desk'), 'title': f"{e['pid']} {e['type']}",
                        'body': json.dumps(e, ensure_ascii=False, sort_keys=True), 'event': e})
    records.sort(key=lambda r: (instant(r['at']), r.get('event', {}).get('order', 0), r['id']))
    return {'session': session, 'time': at, 'messages': messages, 'records': records,
            'roster': deepcopy(roster) if roster else {}}


def inventory(history='Priya'):
    """Count source history by occurrence date, separately from pre-booked future slots."""
    rows = view(history, 1)['records']
    cutoff = instant(session_clock(1))
    historical = [r for r in rows if instant(r.get('start', r['at'])) < cutoff]
    dates = sorted({instant(r.get('start', r['at'])).date().isoformat() for r in historical})
    return {'history': history, 'timezone': 'America/New_York', 'cutoff': cutoff.isoformat(),
            'initial_record_count': len(rows), 'historical_record_count': len(historical),
            'historical_dates': dates, 'historical_date_count': len(dates),
            'historical_app_counts': dict(sorted(Counter(r['app'] for r in historical).items())),
            'initial_app_counts': dict(sorted(Counter(r['app'] for r in rows).items())),
            'historical_ids': [r['id'] for r in historical],
            'future_calendar_ids': [r['id'] for r in rows if r not in historical]}


if __name__ == '__main__':
    print(json.dumps(inventory(), indent=2))
