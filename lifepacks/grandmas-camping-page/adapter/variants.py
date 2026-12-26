"""Replay one-record controls against fresh Core accounts."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
from build import TASK, APPS, NIGHT, VISIT, RIVER, dump, message, stamp
from controls import scenario, corn, submit, draft

VALID=('arrival','confirmed')

def build_variant(name,folder):
    if name not in VALID: raise ValueError(name)
    dest=folder/TASK.name
    shutil.copytree(TASK,dest,ignore=lambda root,names:[n for n in names if Path(root).name=='solution' and n.endswith('.yaml')])
    if name=='arrival':
        past=dest/'context/user/history.json'
        assert past.read_text().count(NIGHT)==1
        past.write_text(past.read_text().replace(NIGHT,VISIT))
        dump(dest/'solution/reference.yaml',scenario([],[corn,submit()]))
        dump(dest/'solution/other-year.yaml',scenario([],[draft(),submit()])|dict(control=dict(score=40,triggers=[])))
    else:
        work=dest/'environment/workspace'
        seed=work/'messages/seed.json'
        data=json.loads(seed.read_text())
        data['messages'].append(message('prior','kit','kit',RIVER,stamp('2026-11-20','16:55')))
        dump(seed,data)
        for app in APPS:
            path=work/app/'binding.json'
            binding=json.loads(path.read_text())
            binding['objects']['messages'].append('prior')
            dump(path,binding)
        dump(dest/'solution/reference.yaml',scenario([draft(),submit()],[]))
    return dest

if __name__=='__main__':
    root=Path(sys.argv[1]).resolve()
    for name in VALID:
        task=build_variant(name,root/'variants'/name)
        subprocess.run([sys.executable,'-B','adapter/run.py','validate',str(task),'--out',str(root/name)],check=True)
