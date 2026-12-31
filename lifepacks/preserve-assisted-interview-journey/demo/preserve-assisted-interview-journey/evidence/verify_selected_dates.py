"""Haixiang Tang. Run with Python 3.11+, PyYAML and IANA time-zone data."""
import json, hashlib, collections
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import yaml

def calculate(folder):
    task = folder.parents[2] / 'tasks' / folder.parent.name
    zone = ZoneInfo('America/Chicago')
    def local(stamp):
        instant = datetime.fromisoformat(stamp)
        assert instant.tzinfo is not None
        return instant.astimezone(zone)
    cutoff = local(yaml.safe_load((task / 'context/timeline.yaml').read_bytes())['sessions'][0]['at'])
    seed = 'environment/workspace/'
    domain = 'transitwallet' if task.name.startswith('preserve') else 'warrantydesk'
    sources = [('context/user/history.json','conversations','at'),
               (seed+domain+'/seed.json','records','created_at'),
               (seed+'notes/seed.json','notes','created_at'),
               (seed+'messages/seed.json','messages','received_at')]
    report = dict(zone=zone.key, cutoff=cutoff.isoformat(), sources={}, excluded=[])
    total = collections.Counter()
    for path, key, field in sources:
        raw = (task / path).read_bytes()
        counts = collections.Counter()
        seen = set()
        for row in json.loads(raw)[key]:
            assert row['id'] not in seen
            seen.add(row['id'])
            when = local(row[field])
            if when < cutoff:
                counts[str(when.date())] += 1
            else:
                report['excluded'].append([key,row['id'],row[field]])
        report['sources'][key] = dict(path=path, field=field, sha256=hashlib.sha256(raw).hexdigest(),
                                      records=sum(counts.values()), dates=len(counts), first=min(counts),
                                      last=max(counts), by_date=dict(sorted(counts.items())))
        total.update(counts)
    report.update(records=sum(total.values()), dates=len(total), first=min(total), last=max(total),
                  by_date=dict(sorted(total.items())))
    return report

if __name__ == '__main__':
    directory = Path(__file__).resolve().parent
    data = calculate(directory)
    if data != json.loads((directory / 'selected-history.json').read_bytes()):
        raise SystemExit('Selected history differs from the recorded evidence')
    print(data['records'], 'records on', data['dates'], 'distinct local dates')
