from pathlib import Path
import json, os, subprocess,sys
v=Path(os.environ['V'])
w=v.parent
def checked(j):
    if not (v/(j+'.complete')).is_file():
        assert not (v/'traces'/j).exists(),'Inspect incomplete attempt, never overwrite'
        subprocess.run(['bash',w/'one.sh',j],check=True)
    base=v/'traces'/j
    assert (base/'freeze.sha256').read_bytes()==(v/'freeze.sha256').read_bytes()
    assert (base/'revision').read_text().strip()==subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
    replay=json.loads((base/'replay.json').read_bytes())
    assert len(replay)==3 and all(x['grade_matches'] and x['business_state_matches'] and x['calls']==x['identical_observations'] for x in replay.values())
    o=json.loads(next((v/'jobs'/j).glob('*/steps/s3/verifier/outcome.json')).read_bytes())
    print(j,o['score'],o['pass'],flush=True)
    return o
def result(status):
    print(status,flush=True)
    (v/'decision.json').write_text(json.dumps(dict(status=status,unhinted=plain,hinted=hint),indent=2)+'\n')
    sys.exit(0)
plain=[]
hint=None
for i in range(1,6):
    o=checked(f'plain-{i}')
    plain.append(o['score'])
    if o['pass']:result('unhinted-success')
    if sum(plain)>=250:result('mean-cannot-qualify')
    if i==1:
        h=checked('hint-1')
        hint=h['score']
        if not (h['pass'] and hint==100):result('hint-incomplete')
result('meets-numerical-thresholds')
