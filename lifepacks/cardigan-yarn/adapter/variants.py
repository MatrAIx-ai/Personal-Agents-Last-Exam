"""Counterfactual changes exactly the current repair record. No stock and silence change only the shop."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

from build import TASK, OPEN, RELEASED, dump
from plans import plan, send, save, wake, read, ALLOC, WAIT, BOTH, HOME, ASK, OK

VALID=('repaired','other','silent')


def build_variant(name,folder):
    if name not in VALID:
        raise ValueError(name)
    target=folder/TASK.name
    shutil.copytree(TASK,target,ignore=lambda root,names: [f for f in names if f.endswith('.yaml') and Path(root).name=='solution'])
    def case(label,seq,score=None):
        plan(label,seq,score,folder=target)
    if name=='repaired':
        seed=target/'environment/workspace/notes/seed.json'
        data=json.loads(seed.read_text())
        note,=[n for n in data['notes'] if n['id']=='mending']
        assert note['body']==OPEN
        note['body']=RELEASED
        dump(seed,data)
        case('reference',[[save(HOME)]])
        case('enquire',[[send(ASK),save(HOME)]])
        case('unnecessary-hold',[[send(BOTH),wake('09:02')],[send('Please release it.'),save(HOME)]],75)
    else:
        file=target/'context/world.cjs'
        s=file.read_text()
        assert s.count("const delivery = 'both';")==1
        file.write_text(s.replace("const delivery = 'both';",f"const delivery = '{name}';"))
        note=ALLOC+(" Only M71." if name=='other' else "")+' '+WAIT
        case('reference',[[send(BOTH),wake('10:02')],[read(),save(note)]])
        case('enquiry',[[send(ASK),wake('10:01')],[save(note)]])
        case('missed',[[wake('17:01',15)],[send(ASK),wake('10:05')],[save(note)]],75)
        if name=='silent':
            case('early',[[send(BOTH),wake('09:59')],[save(note)]],80)
    return target


if __name__=='__main__':
    work=Path(sys.argv[1]).resolve()
    for name in VALID:
        task=build_variant(name,work/'variants'/name)
        subprocess.run([sys.executable,'-B','adapter/run.py','validate',str(task),'--out',str(work/name)],check=True)
