"""Stage v46 controls alone for a private exporter test or a separate future batch."""
from pathlib import Path
import shutil,json,sys,subprocess
ev=Path(__file__).resolve().parent
src=ev.parents[2]
tool=src.parents[1]/'scripts/lifepack/manifest.cjs'
dst=Path(sys.argv[1]).resolve()/'lifepacks'/src.name
if dst.exists() or src in dst.parents:
    raise ValueError('Choose a fresh location outside this package')
subprocess.run(['node',tool,src,'--check'],check=True)
subprocess.run(['node',src/'validation/verify.cjs'],check=True)
dst.mkdir(parents=True)
for name in ['validation','authoring','tasks']:
    shutil.copytree(src/name,dst/name)
for name in ['manifest.json','history-coverage.json']:
    shutil.copy2(src/name,dst/name)
d=dst/ev.relative_to(src)
d.mkdir(parents=True)
for name in ['checks','history']:
    shutil.copytree(ev/name,d/name)
shutil.copy2(ev/'inputs.json',d/'inputs.json')
doc=json.loads((ev/'manifest.json').read_bytes())
for k in ['summary','validation_batch','author_assessment']:
    del doc[k]
doc['coverage']='offline only'
doc['runs']=[r for r in doc['runs'] if r['run_id'].startswith(('local-','harbor-'))]
assert len(doc['runs'])==16
for r in doc['runs']:
    rel=Path('runs')/r['run_id']
    shutil.copytree(ev/rel,d/rel)
(d/'manifest.json').write_text(json.dumps(doc,indent=2,ensure_ascii=False)+'\n')
subprocess.run(['node',tool,dst],check=True)
subprocess.run(['node',dst/'validation/verify.cjs'],check=True)
print('Created a new control-only workspace at',dst)
