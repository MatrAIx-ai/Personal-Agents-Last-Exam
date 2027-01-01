"""Reproduce the experimental union of two open adapters, outside all checkouts.

Usage: python3 authoring/compose.py MAIN EVENT_PR APP_PR EMPTY_OUTPUT
"""
from pathlib import Path
import shutil
import subprocess
import sys

main, events, apps, out = (Path(p).resolve() for p in sys.argv[1:])
for folder, rev in [(main,'43bb3f3ab2cf2c48863205ce97470c325d1ab6ca'),
                    (events,'15d6e89feed5af25a0f3bae82872e8d70f370d00'),
                    (apps,'ef938d72ab449c725f0bee40ca016938a3c288c9')]:
    head=subprocess.check_output(['git','-C',folder,'rev-parse','HEAD'],text=True).strip()
    if head != rev:
        raise ValueError(f'Expected {rev} in {folder}, found {head}')
    subprocess.run(['git','-C',folder,'diff','--exit-code','HEAD','--','scripts/lifepack'],check=True)
out.mkdir(parents=True,exist_ok=False)
for item in ['runtime','apps','examples/apps','scripts/lifepack']:
    src=(events if item=='scripts/lifepack' else main)/item
    shutil.copytree(src,out/item,ignore=shutil.ignore_patterns('.git','.state','node_modules','.DS_Store','__pycache__'))
for item in ['LICENSE','package.json','apps.registry.json','examples/registry.json']:
    shutil.copyfile(main/item,out/item)

# Both PRs change the adapter version and build report. Merge the fields in those
# two lines explicitly. Git must combine the remaining code with no conflicts.
name='scripts/lifepack/to-harbor.cjs'
def source(tree):
    return (tree/name).read_text()
def adapter(s):
    return next(x for x in s.splitlines() if x.startswith('const ADAPTER = '))
def report(s):
    return next(x for x in s.splitlines() if 'agent_user: AGENT_USER' in x)
left,base,right=map(source,[apps,main,events])
tag=adapter(left).replace('0.3.0','0.3.0-bill-buffer.1')
metadata=report(right).replace('apps, steps:', 'apps, task_apps: taskApps, steps:')
if 'taskApps' not in metadata or 'opened_by' not in metadata:
    raise ValueError('Unexpected build metadata')
def normalize(s):
    return s.replace(adapter(s),tag).replace(report(s),metadata)
from tempfile import TemporaryDirectory
with TemporaryDirectory() as tmp:
    paths=[Path(tmp)/x for x in ['left','base','right']]
    for p,s in zip(paths,[left,base,right],strict=True):
        p.write_text(normalize(s))
    builder=subprocess.check_output(['git','merge-file','-p',*paths],text=True)
(out/name).write_text(builder)
print('Experimental composition written to',out)
