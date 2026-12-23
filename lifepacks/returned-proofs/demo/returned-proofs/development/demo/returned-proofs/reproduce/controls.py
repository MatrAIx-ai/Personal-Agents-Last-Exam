"""Author controls for the two-colour press. Python 3.9+, stdlib only."""
import sys,shutil,json,argparse,tempfile
from pathlib import Path
from copy import deepcopy
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent/'practice'))
from offline import read,encode,hash_bytes,materials,task
BASE=task()
sys.path.insert(0,str(BASE/'tests'))
from test_outcomes import grade
from check_history import render

KEY='note-j36'
AUTH='note-order'
EVENT='note-w31'
CASES={'base':None,'rekey':KEY,'confirm':EVENT,'transfer':AUTH,'cosign':AUTH}
stages=('s1','s2')
rekey="""West gate, 10 Oct · Bell Yard
Otis   I've redone that heading twice already. You wanted the room on
       the new booking, didn't you?
Marin  Yes. That's the part you got right. Why were the other lines wrong?
Jo     I packed the Hall key before the paper moved. It came back sealed.
Otis   I thought the seal had to stay put.
Marin  Have Jo replace the key and reseal the wallet for the final room.
       That goes for every Saturday double until the end of term.
Jo     Loft key fitted. Still got the late amendment. Clean pull at 11:20.
"""
def save(p,data):p.write_bytes(encode(data))
def make(folder,case):
    t=folder/'tasks'/BASE.name
    shutil.copytree(BASE,t,ignore=shutil.ignore_patterns('__pycache__','*.pyc','.DS_Store'))
    targets=read(t/'tests/targets.json')
    if case=='confirm':
        p=t/'context/events/w31.json';e=read(p)
        e['payload']['body']="""14 Nov, 07:10 · Job 46/4 · confirmed issue
The setter checked W-31 and confirmed the allocation in 46/3.
W-31  | C5 • stars  | Sable

W-30, W-32 and the initials on Nia's cards stand. No change to the rooms,
reels or stock wording. Otis has checked the setter's signature.
"""
        save(p,e)
        targets['s2']=deepcopy(targets['s1'])
        targets['feed']['s2']=deepcopy(targets['feed']['s1'])
    else:
        p=t/'environment/workspace/notes/seed.json';notes=read(p)
        note=next(n for n in notes['notes'] if n['id']==CASES[case])
        if case=='rekey':
            note['body']=rekey
            for stage in stages:
                for slot,cues in targets['feed'][stage].items():
                    for code,side in cues.items():
                        cues[code]=targets[stage][slot][code] if side=='STAFF' else 'STAFF'
        elif case=='transfer':
            note['body']=note['body'].replace('C6 • dashes | Sable','C6 • dashes | Lark')
            for stage in stages:
                for slot in ['0915','1140']:targets['feed'][stage][slot]['C6']='STAFF'
                targets[stage]['0915']['C6']='STAFF'
                targets[stage]['1140']['C6']='OPEN'
        elif case=='cosign':
            note['body']=note['body'].replace('C6 • dashes                   —','C6 • dashes                   MI')
        save(p,notes)
        p=t/'context/user/history.json';h=read(p)
        row=next(r for r in h['records'] if r['object_id']==note['id'])
        row['body_sha256']=hash_bytes(note['body'].encode())
        save(p,h)
    save(t/'tests/targets.json',targets)
    p=t/'solution/variants.json'
    save(p,dict(variants=[a for a in read(p)['variants'] if a['id'] in ('reference','alt')]))
    m=read(BASE.parents[1]/'manifest.json')
    m['artifacts']=[]
    m['files']={f.relative_to(folder).as_posix():hash_bytes(f.read_bytes()) for f in sorted(t.rglob('*')) if f.is_file()}
    save(folder/'manifest.json',m)
    return t

def view(t,stage,hinted):
    files=materials(t,stage,hinted)
    records=json.loads(files.pop('.notes.json'))
    for note in records:files[note['id']]=note.pop('body')
    files['metadata']=encode(records)
    return files

def generate(out):
    packs={k:BASE if k=='base' else make(out/k,k) for k in CASES}
    for stage in stages:
        for hint in (True,False):
            a=view(BASE,stage,hint)
            for name,p in packs.items():
                b=view(p,stage,hint);assert a.keys()==b.keys()
                actual={k for k in a if a[k]!=b[k]}
                diff=CASES[name]
                assert actual==({diff} if diff and not (stage=='s1' and diff==EVENT) else set()),(name,stage,actual)
    truth={name:read(t/'tests/targets.json') for name,t in packs.items()}
    trays={name:{s:render(s,truth[name]) for s in stages} for name in packs}
    matrix={}
    for a,d in trays.items():
        matrix[a]={}
        for b,tgt in truth.items():
            result=grade(d,targets=tgt)
            assert result['full_pass']==(trays[a]==trays[b])
            matrix[a][b]=result['score']
    changes={}
    for k in CASES:
        changes[k]={s:[p for p,data in trays[k][s].items() if data!=trays['base'][s][p]] for s in stages}
    assert trays['base']==trays['cosign']
    assert trays['base']['s1']==trays['confirm']['s2']==trays['confirm']['s1']
    assert all(truth['base'][s]==truth['rekey'][s] and trays['base'][s]!=trays['rekey'][s] for s in stages)
    assert matrix['base']==dict(base=100,rekey=10,confirm=75,transfer=55,cosign=100)
    report=dict(changed_record=CASES,changed_tray_files=changes,scores_by_answer_then_grader=matrix)
    save(out/'controls-report.json',report)
    print('PASS single-record interventions for both prompts and both sessions, 25 cross-grades, stable output under redundant co-signature')
    print(matrix['base'])
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    sub=p.add_subparsers(required=True,dest='mode')
    sub.add_parser('check')
    sub.add_parser('generate').add_argument('out',type=Path)
    args=p.parse_args()
    if args.mode=='check':
        with tempfile.TemporaryDirectory() as root:generate(Path(root))
    else:
        args.out.mkdir(parents=True,exist_ok=False);generate(args.out)
