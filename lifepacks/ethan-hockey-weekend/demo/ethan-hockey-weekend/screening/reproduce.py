"""Check trial integrity and restore a clean screening variant without a network call."""
from argparse import ArgumentParser
from pathlib import Path
import base64, gzip, hashlib, io, json, tarfile
ROOT=Path(__file__).resolve().parent
def digest(data):return hashlib.sha256(data).hexdigest()
def read(path):return json.loads(path.read_bytes())
def relative(s):
 p=Path(s)
 if p.is_absolute() or '..' in p.parts:raise ValueError(s)
 return p
def inputs():
 return {sha:base64.b64decode(value,validate=True) for sha,value in json.loads(gzip.decompress((ROOT/'inputs.json.gz').read_bytes())).items()}
def trial_order(label,plan):
    if "model_order" in plan:
        return plan["model_order"]
    # The two follow-ups record the queue in the hashed driver.
    # Read the literal schedule without executing the driver.
    import ast, random
    name=label+".py"
    raw=(Path(__file__).resolve().parent/name).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==plan["driver"][name]
    literals={n.targets[0].id:n.value for n in ast.parse(raw).body
              if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name)}
    ids=ast.literal_eval(literals["ids"])
    assert sorted(ids)==sorted(plan["hashes"])
    rand=random.Random(ast.literal_eval(literals["rand"].args[0]))
    queue=[]
    for arm, seed in ast.literal_eval(literals["roles"]):
        batch=ids.copy()
        rand.shuffle(batch)
        queue.extend((i,arm,seed) for i in batch)
    return queue

def records(label):
 p=ROOT/label
 plan=read(p/'plan.json')
 for name,sha in plan['driver'].items():assert digest((ROOT/relative(name)).read_bytes())==sha
 values=inputs()
 assert all(digest(b)==h for h,b in values.items())
 assert all(all(h in values for h in group.values()) for group in plan['hashes'].values())
 rows=read(p/'trials.json')
 assert [(r['method'],r['arm'],r['seed']) for r in rows]==[tuple(x) for x in trial_order(label,plan)]
 for r in rows:
    arc=p/relative(r['archive'])
    meta=read(arc.parent/'run-index.json')
    assert digest(arc.read_bytes())==r['sha256']==meta['digest']
    trial=read(arc.parent/'result.json')
    cfg=read(arc.parent/'freeze.json')
    assert cfg['driver_sha256']==plan['driver']['prefix.py']
    assert all(plan['hashes'][r['method']][k]==v for k,v in cfg["sha256"].items())
    assert trial["valid"] and trial["verified"] and not trial['qualification']
    assert trial['arm']==r['arm'] and trial['seed']==r['seed'] and trial['early_collection']==r['held']
    with tarfile.open(arc,'r:gz') as tar:
        assert sorted(tar.getnames())==sorted(meta['members'])
        for m in tar:
            relative(m.name)
            assert m.isfile() and digest(tar.extractfile(m).read())==meta['members'][m.name]
 print(label,len(rows),'independent short trials checked')
 return plan,values
if __name__=='__main__':
 parser=ArgumentParser(description=__doc__)
 parser.add_argument('batch',choices=['screen','replicate','followup','summer_test','interaction','service_test','conditional_test'])
 parser.add_argument('--restore',metavar=('VARIANT','EMPTY_PATH'),nargs=2)
 args=parser.parse_args()
 plan,values=records(args.batch)
 if args.restore:
    ident,out=args.restore
    files=plan['hashes'][ident]
    root=Path(out)
    root.mkdir(parents=True,exist_ok=False)
    for name,sha in files.items():
        path=root/relative(name)
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('xb') as f:f.write(values[sha])
        if path.suffix=='.sh':path.chmod(0o755)
