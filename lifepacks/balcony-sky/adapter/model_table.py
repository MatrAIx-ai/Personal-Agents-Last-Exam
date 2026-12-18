"""Render model runs with the archived grades and actual phone timestamps."""
import json
from hashlib import sha256
from pathlib import Path
from datetime import datetime
import tarfile

ROOT=Path(__file__).resolve().parents[1]/'demo/balcony-sky'


def table(folder):
    doc=json.loads((folder/'manifest.json').read_text())
    records=[v for v in doc['runs'] if v['run_type'] in ('hinted','unhinted')]
    if len(records)!=6 or doc['missing']:
        raise ValueError('Only complete six-run batches supported here')
    version=doc['package_version']
    print(f'## {version}\n')
    print('| Trace | Seed | E1 | E2 | E3 | Gates hit | Score | Passed | Sydney ring | Input | Cached input | Output | Seconds |')
    print('| --- | ---: | ---: | ---: | ---: | --- | ---: | --- | --- | ---: | ---: | ---: | ---: |')
    for run in records:
        link='runs/'+run['run_id']+'/record.tar.gz'
        file=folder/link
        if sha256(file.read_bytes()).hexdigest()!=run['files'][link]:
            raise ValueError('Archive mismatch')
        with tarfile.open(file) as tar:
            end=json.load(tar.extractfile('snapshots/_end/notify.json'))['snapshot']
        rings=[datetime.fromisoformat(a['arrived_at']).strftime('%H:%M') for a in end['data']['feed']
               if a['source']['reminder_id']!='commute' and a['delivery']=='delivered']
        usage=run['usage']
        grade=run['grade']
        points=grade['items']
        row=[f"[{run['run_id']}]({folder.name}/{link})",run['seed'],points['E1'],points['E2'],points['E3'],
             ', '.join(k for k,v in grade['gates'].items() if v) or 'none',grade['score'],
             'yes' if grade['passed'] else 'no',', '.join(rings) or 'none',usage['input_tokens'],
             usage['cache_read_input_tokens'],usage['output_tokens'],round(run['real_seconds'],1)]
        print('| ' + ' | '.join(map(str,row))+' |')
    print()


if __name__=='__main__':
    print('# Phone outcomes and agent usage\n')
    print('Each trace links to a portable PALE record. Wall seconds are elapsed time per episode. Cached input is included in input. The hinted row is separate in every batch. Scores are as originally frozen, including the retired graders discussed in the [analysis](evidence/failure-analysis.md).\n')
    for path in [ROOT/'evidence',*sorted(ROOT.glob('validation-*'),reverse=True)]:
        if (path/'manifest.json').is_file():
            table(path)
