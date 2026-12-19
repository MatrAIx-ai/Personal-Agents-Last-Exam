from pathlib import Path
import json,shutil
a=Path('lifepacks/inez-calder');b=Path('.artifacts/paired585-source')
if b.exists():shutil.rmtree(b)
shutil.copytree(a,b)
p=b/'tasks/fixture-swap-limit/environment/workspace/mail/seed.json'
d=json.loads(p.read_text());m=next(x for x in d['messages'] if x['id']=='terms-0608')
m['body']='Inez, confirming our service agreement for North Clay Co. On every loan circuit always keep the original serial pairs together, even where cases travel on the same circuit. No swaps are required. The promise follows the current travel case, even if a base is moved. — Len'
p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
assert [f.relative_to(a).as_posix() for f in a.rglob('*') if f.is_file() and f.read_bytes()!=(b/f.relative_to(a)).read_bytes()]==[p.relative_to(b).as_posix()]
