"""Reconstruct the history from source dates and compare it to real agent-tool reads."""
import base64
from collections import defaultdict
from datetime import datetime
import hashlib
import json
from pathlib import Path
import sys
from zoneinfo import ZoneInfo

sys.dont_write_bytecode = True
from validate import TASK, digest, read, package_version


def collect(native):
    workspace = TASK/'environment/workspace'
    history = TASK/'context/user/history.json'
    ix = read(history)
    meta = read(workspace/'meta.json')
    assert meta['timezone'] == ix['timezone'] == 'Europe/London'
    zone = ZoneInfo(ix['timezone'])
    cutoff = datetime.fromisoformat(ix['cutoff'])
    assert cutoff.isoformat() == meta['simulated_time'] == '2026-12-17T10:12:00+00:00'
    timeline = (TASK/'context/timeline.yaml').read_text()
    assert '    at: ' + ix['cutoff'] in timeline
    paths = [history, TASK/'context/timeline.yaml', workspace/'meta.json', workspace/'files/catalog.json']
    data = {}
    for app in ['notes','files']:
        paths.extend(workspace/app/f'{name}.json' for name in ('seed','binding','policies'))
        data[app] = read(workspace/app/'seed.json')[app]
    inventory = {(row['app'], row['object_id']):row for row in ix['records']}
    assert len(inventory) == len(ix['records'])
    by_date = defaultdict(list)
    per_app = {app:set() for app in data}
    ids = set()
    excluded = []
    records = []
    catalog = {asset['asset_id']:asset for asset in read(workspace/'files/catalog.json')['assets']}
    queries = []
    reads = {}
    calls = read(native)['calls']
    for call in calls:
        if call['method'] != 'tools/call':
            continue
        params = call['params']
        args = params['arguments']
        result = call['result']['structuredContent']
        tool = params['name']
        assert result['status'] == 'ok'
        if tool == 'notes.list':
            items = result['items']
            queries.append(dict(arguments=args, count=len(items), ids=[n['id'] for n in items]))
            if args == {'include_inactive':True}:
                assert items == data['notes']
            if args == {}:
                assert items == [n for n in data['notes'] if not any(n.get(k) for k in ('archived','trashed','retracted'))]
            for note in items:
                assert note == next(n for n in data['notes'] if n['id'] == note['id'])
        elif tool == 'notes.get':
            assert result['item'] == next(n for n in data['notes'] if n['id'] == args['id'])
        elif tool == 'files.list':
            assert result['items'] == data['files']
        elif tool == 'files.read':
            reads[args['id']] = result
    assert [q['count'] for q in queries[:5]] == [5,69,4,10,10]
    assert queries[3]['ids'] == queries[4]['ids']
    assert set(queries[3]['ids']) & {'note-cover','note-redirects','note-handover'} == {'note-cover'}
    assert set(reads) == {f['id'] for f in data['files'] if f['kind']=='file'}
    for app, rows in data.items():
        for row in rows:
            key = (app,row['id'])
            if app == 'files' and row['kind'] == 'folder':
                excluded.append({'id':row['id'],'reason':'Folder metadata without a file version'})
                continue
            if app == 'files':
                version, = row['versions']
                at = version['at']
                asset = catalog[version['asset_id']]
                asset_path = workspace/'files'/asset['storage']['path']
                paths.append(asset_path)
                body = asset_path.read_bytes()
                result = reads[row['id']]
                assert result['number'] == version['number']
                assert base64.b64decode(result['file']['base64'], validate=True) == body
                assert result['file']['sha256'] == asset['integrity']['sha256'] == digest(asset_path)
                title = asset_path.relative_to(workspace/'files/assets').as_posix()
            else:
                at = row['updated_at']
                body = row['body'].encode('utf-8')
                title = row['title']
                assert row['archived'] == inventory[key]['archived']
            # This sealed fixture contains only valid, offset-aware timestamps.
            # Reject any malformed, date-only, future or repeated source record.
            stamp = datetime.fromisoformat(at)
            assert stamp.utcoffset() is not None and stamp < cutoff, key
            local = stamp.astimezone(zone).date().isoformat()
            sha = hashlib.sha256(body).hexdigest()
            entry = inventory[key]
            assert (at,title,sha) == (entry['at'],entry['title'],entry['body_sha256']), key
            assert key not in ids
            ids.add(key)
            per_app[app].add(local)
            by_date[local].append(row['id'])
            records.append(dict(app=app,id=row['id'],at=at,local_date=local,title=title,body_sha256=sha))
    assert ids == set(inventory) and len(records) == 72
    dates = {app:len(values) for app,values in per_app.items()}
    assert dates == {'notes':66, 'files':3}
    assert len(by_date) == ix['distinct_dates'] == 67
    assert sum(n['archived'] for n in data['notes']) == 64
    return dict(schema='river-letters.coverage/1.0', task_version=package_version(),
                timezone=ix['timezone'], cutoff_exclusive=ix['cutoff'],
                fields={'notes':'updated_at','files':'versions[].at'},
                task_file_sha256={p.relative_to(TASK).as_posix():digest(p) for p in paths},
                native_reads_sha256=digest(native), selected_records=len(records),
                invalid_dates=[], missing_dates=[], at_or_after_cutoff=[], excluded_metadata=excluded,
                records_by_source={app:sum(r['app']==app for r in records) for app in data},
                archived_notes=64, distinct_dates_by_source=dates, distinct_dates=len(by_date),
                earliest=min(by_date), latest=max(by_date), date_to_ids=dict(sorted(by_date.items())),
                records=sorted(records,key=lambda r:r['at']), note_queries=queries,
                note_fields=sorted(data['notes'][0]), files_read=sorted(reads))


if __name__ == '__main__':
    print(json.dumps(collect(Path(sys.argv[1])), indent=2, ensure_ascii=False))
