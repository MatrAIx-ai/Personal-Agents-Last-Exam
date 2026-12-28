"""Summarize a PALE ledger by operation and across all completed requests."""
from pathlib import Path
import json
import sys
from collections import Counter
latest={}
for line in Path(sys.argv[1]).read_text().splitlines():
    record=json.loads(line)
    latest[record['id']]=record
for label in sorted({row['label'] for row in latest.values()})+['ALL']:
    rows=[v for v in latest.values() if label=='ALL' or v['label']==label]
    ok=[r for r in rows if r['status']=='completed']
    known=[r for r in ok if r.get('cached') is not None]
    n=sum(r['prompt'] for r in known)
    cached=sum(r['cached'] for r in known)
    print(json.dumps(dict(label=label,counts=dict(Counter(r['status'] for r in rows)),
        cost_usd=sum(r['usd'] for r in ok),reserved_usd=sum(r['usd'] for r in rows if r['status']=='reserved'),
        prompt_tokens=sum(r['prompt'] for r in ok),output_tokens=sum(r['output'] for r in ok),
        cache_available_requests=len(known),cache_observed_prompt_tokens=n,cached_tokens=cached if known else None,
        cache_read_fraction=cached/n if n else None,complete_cache_coverage=bool(ok) and len(known)==len(ok))))
