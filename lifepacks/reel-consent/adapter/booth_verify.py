"""Replay only the submitted actions in fresh Core services inside Harbor."""
import json
import os
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from booth import session
from episode import check, LIMIT

if __name__ == '__main__':
    for key in ('PALE_ROOT','CUTROOM_ROOT'):
        os.environ[key] = '/tests/'+key
    src = Path('/logs/agent/actions.json')
    check(not src.is_symlink() and (not src.exists() or
          (src.is_file() and src.stat().st_size <= 1024*1024)), 'Invalid agent artifact')
    actions = json.loads(src.read_bytes()) if src.exists() else []
    check(isinstance(actions,list) and len(actions)<=LIMIT, 'Invalid count')
    with session() as desk:
        for action in actions:
            check(type(action) is dict and not desk.game.stop, 'Invalid action')
            desk.act(action)
        report = desk.finish()
    out = Path('/logs/verifier')
    (out/'booth.json').write_text(json.dumps(report))
    grade = report['grade']
    (out/'reward.json').write_text(json.dumps({'score':grade['score']/100,'pass':int(grade['pass'])}))
