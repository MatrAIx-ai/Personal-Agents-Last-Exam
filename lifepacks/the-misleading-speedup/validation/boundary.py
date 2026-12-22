"""Check the full task tree against the frozen v46 run ledger, including the hint and grader."""
import hashlib,json
from pathlib import Path
p=Path(__file__).resolve().parents[1]
f=p/'demo'/p.name/'evidence'/'inputs.json'
assert hashlib.sha256(f.read_bytes()).hexdigest()=='fe688a0fbaa2ab436dcf7e012b1f019c66ce459a2a2f2d861140fef8b54830c5'
expected={k:h for k,h in json.loads(f.read_bytes()).items() if k.startswith(('tasks/','authoring/'))}
actual={str(a.relative_to(p)):hashlib.sha256(a.read_bytes()).hexdigest() for d in ('tasks','authoring') for a in (p/d).rglob('*') if a.is_file()}
assert actual==expected and expected
print('PASS v46 task, grader, hint, reference, user history, workspace and controls')
