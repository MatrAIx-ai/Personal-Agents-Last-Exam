#!/usr/bin/env python3
"""Build the modern immutable catalogue from the exact selected-field snapshot.

For the predecessor catalogue, use prepare-legacy.py. For joint real-source
coverage, labels, and official field-kind evidence, use prepare-real-data-v2.py.
No synthetic public records are produced by this script.
"""
import hashlib,json,re,sys
from collections import Counter
from pathlib import Path
root=Path(__file__).resolve().parents[1]
raw=Path(sys.argv[1]); manifest=Path(sys.argv[2])
src=json.loads(manifest.read_text()); blob=raw.read_bytes()
assert hashlib.sha256(blob).hexdigest()==src['sha256']
data=json.loads(blob)
assert len(data)==src['count']==17986
assert len({r['recordid'] for r in data})==len(data)
assert len({r['recordno'] for r in data})==len(data)
for r in data:
    assert set(r)<=set(src['public_fields'])
    assert r['url']['url']=='https://sanfranciscoca.portal.opengov.com/records/'+r['recordid']
    assert re.fullmatch(r'2026-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?',r['submitted_date'])
    assert '2026-02-01'<=r['submitted_date']<'2027-01-01'
output=(json.dumps({'records':data},ensure_ascii=False,separators=(',',':'))+'\n').encode()
(root/'catalog/records.json').write_bytes(output)
print(json.dumps({'rows':len(data),'sha256':hashlib.sha256(output).hexdigest(),'month_coverage':dict(sorted(Counter(r['submitted_date'][:7] for r in data).items()))},indent=2))
