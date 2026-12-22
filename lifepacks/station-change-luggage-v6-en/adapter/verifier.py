#!/usr/bin/python3
"""Separate-container verifier; its input is a root-collected protected snapshot."""
import base64
import json
from pathlib import Path
import pickle
import sys
sys.path.insert(0, '/opt/luggage/source')
sys.path.insert(0, '/opt/luggage')
snapshot=json.loads(Path('/var/luggage/collect/state.json').read_text())
env=pickle.loads(base64.b64decode(snapshot['trusted_pickle']))
report=env.evaluate()
if report != snapshot['report'] or env.export_state()!=snapshot['state']:
    raise RuntimeError('Trusted snapshot does not reproduce state and score')
destination=Path('/logs/verifier');destination.mkdir(exist_ok=True,parents=True)
(destination/'reward.json').write_text(json.dumps({'reward':report['score']/100,'full_success':int(report['passed'])}))
(destination/'outcome.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
(destination/'state.json').write_text(json.dumps(snapshot['state'],ensure_ascii=False,indent=2))
print(json.dumps({'score':report['score'],'passed':report['passed'],'snapshot_reproduced':True}))
