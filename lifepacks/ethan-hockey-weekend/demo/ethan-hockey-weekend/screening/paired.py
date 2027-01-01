"""One conditional comparison. Replay the exact arrival rule delta with the July workshop fixed."""
from pathlib import Path
from difflib import SequenceMatcher
import json, shutil
from build import digest, TASK
X=Path(__file__).resolve().parent
base=X/'recheck/m00'
alternate=X/'recheck/m01'
for ident in ['m02b','m02b01']:
    root=X/'paired'/ident
    shutil.copytree(X/'summer/m02b',root)
    for rel in [Path('adapter/user_layer.py'),TASK/'context/user/script.json']:
        p=root/rel
        p.write_text(p.read_text().replace('November pad repair receipt','July pad repair receipt'))
    if ident=='m02b01':
        for src in base.rglob('*'):
            if not src.is_file(): continue
            name=src.relative_to(base)
            a=src.read_text().splitlines(keepends=True)
            b=(alternate/name).read_text().splitlines(keepends=True)
            if a==b:continue
            target=root/name
            data=target.read_text()
            for tag,i,j,r,s in reversed(SequenceMatcher(a=a,b=b,autojunk=False).get_opcodes()):
                if tag=='equal':continue
                prefix=suffix=''
                before=''.join(a[i:j])
                after=''.join(b[r:s])
                for k in range(12):
                    if before and data.count(prefix+before+suffix)==1:break
                    if data.count(prefix+before+suffix)==1:break
                    prefix=''.join(a[max(0,i-k-1):i])
                    suffix=''.join(a[j:j+k+1])
                assert data.count(prefix+before+suffix)==1,(name,i,j)
                data=data.replace(prefix+before+suffix,prefix+after+suffix)
            target.write_text(data)
    for rel in ['tests/test_outcomes.py','tests/rubrics.yaml','instruction.md','context/permissions.yaml','context/timeline.yaml','tests/hints.md']:
        assert (root/TASK/rel).read_bytes()==(X/'summer/m02b'/TASK/rel).read_bytes()
    (root.parent/(ident+'.json')).write_text(json.dumps(digest(root),indent=2)+'\n')
    print(ident,len(digest(root)))
