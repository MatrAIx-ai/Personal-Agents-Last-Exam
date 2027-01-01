"""Check the earlier trial files in place. ZIP contents are data only."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
import json
def verify_versions(proof,m):
    expected=set()
    for version,archive in m['archives'].items():
        group=[r for r in m['runs'] if r['version']==version]
        assert group and all(r['scope']=='development' and r.get('label')=='scored' for r in group)
        expected.update(r['run_id'] for r in group)
        with ZipFile(proof/archive) as z:
            names=z.namelist()
            assert len(names)==len(set(names))
            assert all(not Path(p).is_absolute() and '..' not in Path(p).parts for p in names)
            base='versions/'+version+'/'
            batch=z.read(base+'batch.json')
            assert json.loads(batch)['tag']==version
            seen=set()
            for r in group:
                assert r['archive']==archive and r['batch_sha256']==sha256(batch).hexdigest()
                assert r['directory']=='runs/'+r['run_id']
                assert {n for n in names if n.startswith(r['directory']+'/')}==set(r['files'])
                for path,digest in r['files'].items():
                    assert sha256(z.read(path)).hexdigest()==digest
                    seen.add(path)
            assert all(p.startswith(base) or p in seen for p in names)
            assert z.testzip() is None
    assert expected=={r['run_id'] for r in m['runs'] if 'archive' in r}
    print('Checked',len(expected),'earlier trials in',len(m['archives']),'version archives')
