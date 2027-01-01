"""Collect public, portable fields from a local Harbor oracle trial."""
import hashlib
import io
import json
from pathlib import Path
import shutil
import sys
import tarfile
from harbor_proof import PROOF, ROOT, TASK, read, check, main

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def archive(job):
    folder,=job.glob('grandmas-camping-page__*')
    result=read(folder/'result.json')
    check(result['verifier_result']['rewards']=={'score':1.0,'pass':1},'Harbor failed')
    PROOF.mkdir(parents=True,exist_ok=True)
    for filename in ['grade.json','reward.json']:
        shutil.copyfile(folder/'verifier'/filename,PROOF/filename)
    output=PROOF/'oracle.tar.gz'
    run=folder/'agent/pale'
    with tarfile.open(output,'w:gz') as pack:
        for p in sorted(run.rglob('*')):
            if not p.is_file(): continue
            data=p.read_bytes()
            check(not any(x in data for x in [b'/Users/',b'/private/tmp/',b'/home/']),p.name)
            part=tarfile.TarInfo(p.relative_to(run).as_posix())
            part.size=len(data)
            pack.addfile(part,io.BytesIO(data))
    files=[p for p in TASK.rglob('*') if p.is_file() and '__pycache__' not in p.parts]
    files+=[ROOT/'adapter'/s for s in ['prepare_harbor.py','printing.py','run.py']]
    trial={k:result[k] for k in ('task_name','trial_name','task_checksum','started_at','finished_at','verifier_result','exception_info')}
    trial.update(harbor='0.27.0',agent='oracle',record_sha256=digest(output),
                 inputs={p.relative_to(ROOT).as_posix():digest(p) for p in sorted(files)})
    (PROOF/'trial.json').write_text(json.dumps(trial,indent=2)+'\n')
    main()

if __name__=='__main__':
    archive(Path(sys.argv[1]))
