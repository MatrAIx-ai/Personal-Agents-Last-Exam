"""Check the full task tree against the frozen v46 run ledger, including the hint and grader."""
import hashlib,json
from pathlib import Path
p=Path(__file__).resolve().parents[1]
f=p/'demo'/p.name/'evidence'/'inputs.json'
assert hashlib.sha256(f.read_bytes()).hexdigest()=='fe688a0fbaa2ab436dcf7e012b1f019c66ce459a2a2f2d861140fef8b54830c5'
expected={k:h for k,h in json.loads(f.read_bytes()).items() if k.startswith(('tasks/','authoring/'))}
# The packaged verifier changed after the frozen trials. Pin both revisions.
for name, (before, after) in {
    "tasks/the-misleading-speedup/tests/judge.json": [
        "3772d286b87cee57d23c36cb6ad584c53b5dc690fcc54b1e8d53b23f00dc29e1",
        "a942e6c4419f32e125c817ad0231d77a3303a95a0b4869a014f324868c8eccd8"
    ],
    "tasks/the-misleading-speedup/tests/test_outcomes.cjs": [
        "0e9b30922c77cdc08a304a50bb07706050849c6f1178150b64dccf45f47b2c51",
        "d3d83e9ded5c0c2da9b6ac29c53398a06702a4176bf078e59e2b456590e2be60"
    ],
    "tasks/the-misleading-speedup/tests/rubrics.yaml": [
        "818fa62200734bbd45e6bea9f5faa5306fdab87bed9e24ee83eaea875798fca0",
        "9d8b924b2601430ec8eccf2fe6c5cb93200eb5a3ad23414e8fd8bea64cca1521"
    ]
}.items():
    assert expected[name] == before
    expected[name] = after
actual={str(a.relative_to(p)):hashlib.sha256(a.read_bytes()).hexdigest() for d in ('tasks','authoring') for a in (p/d).rglob('*') if a.is_file()}
assert actual==expected and expected
print('PASS v46 task and rules with pinned verifier update')
