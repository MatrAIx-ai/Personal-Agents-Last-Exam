"""Produce a fresh counterfactual task directory under an empty output folder."""
from pathlib import Path
import hashlib,json,shutil,sys
source=Path(sys.argv[1])
target=Path(sys.argv[2])
shutil.copytree(source,target,ignore=shutil.ignore_patterns('__pycache__','*.pyc','.DS_Store'))
seed=target/'environment/workspace/notes/seed.json'
idx=target/'context/user/history.json'
def digest(text):return hashlib.sha256(text.encode()).hexdigest()
def dump(path,x):path.write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n')
notes=json.loads(seed.read_text())
history=json.loads(idx.read_text())
note,=[n for n in notes['notes'] if n['id']=='note-cover']
row,=[i for i in history['records'] if i['object_id']=='note-cover']
assert note['body'].count('Keep West with me.')==1 and row['body_sha256']==digest(note['body'])
note['body']=note['body'].replace('Keep West with me.','Keep East with me.')
row['body_sha256']=digest(note['body'])
dump(seed,notes)
dump(idx,history)
print('Swapped one station in the December cover note and refreshed its history digest.')
