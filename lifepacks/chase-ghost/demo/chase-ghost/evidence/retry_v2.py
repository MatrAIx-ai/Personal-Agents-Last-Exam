"""Run just the missing slots of the requested engine with a frozen PALE driver."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(sys.argv.pop(1)).resolve()))
import batch
wanted=set(sys.argv.pop(1).split(','))
engine=sys.argv[sys.argv.index('--engine')+1]
original=batch.schedule()
jobs=[j for j in original if j['engine']!=engine or j['name'] in wanted]
assert {j['name'] for j in jobs if j['engine']==engine}==wanted
assert any(j['kind']=='hint' and j['engine']==engine for j in jobs)
batch.schedule=lambda:jobs
batch.main()
