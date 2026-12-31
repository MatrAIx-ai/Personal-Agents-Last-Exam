"""Schedule only specified lost blind slots, then the outstanding hint. Use the original adapter."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(sys.argv.pop(1)).resolve()))
import batch
wanted=set(sys.argv.pop(1).split(','))
jobs=[j for j in batch.schedule() if j['name'] in wanted]
assert len(jobs)==len(wanted) and any(j['kind']=='hint' for j in jobs)
batch.schedule=lambda:jobs
batch.main()
