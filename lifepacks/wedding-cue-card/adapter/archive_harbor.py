"""Export only the test inputs and the isolated, simulated PALE execution record."""
import json
from hashlib import sha256
from pathlib import Path
import shutil
import sys
import tarfile

from harbor_proof import PROOF, ROOT, TASK, main


def save(job):
    trial_dir,=job.glob('wedding-cue-card__*')
    data=json.loads((trial_dir/'result.json').read_text())
    metadata={key:data[key] for key in ['trial_name','task_checksum','agent_info','verifier_result',
                                       'started_at','finished_at','exception_info']}
    assert metadata['exception_info'] is None
    metadata['harbor']='0.27.0'
    inputs=[p for p in sorted(TASK.rglob('*')) if p.is_file() and '__pycache__' not in p.parts]
    inputs.extend(ROOT/'adapter'/name for name in ['run.py','pages.py','prepare_harbor.py'])
    metadata['inputs']={str(p.relative_to(ROOT)):sha256(p.read_bytes()).hexdigest() for p in inputs}
    PROOF.mkdir(exist_ok=True,parents=True)
    for name in ['reward.json','grade.json']:
        shutil.copyfile(trial_dir/'verifier'/name, PROOF/name)
    run=trial_dir/'agent/pale'
    archive=PROOF/'oracle.tar.gz'
    with tarfile.open(archive,'w:gz') as tar:
        for p in sorted(run.rglob('*')):
            if p.is_file():
                assert not p.is_symlink()
                assert not any(key in p.read_bytes() for key in (b'/private/tmp/',b'/Users/',b'/home/'))
                rel=str(p.relative_to(run))
                info=tarfile.TarInfo(rel)
                info.size=p.stat().st_size
                with p.open('rb') as handle:
                    tar.addfile(info,handle)
    metadata['record_sha256']=sha256(archive.read_bytes()).hexdigest()
    (PROOF/'trial.json').write_text(json.dumps(metadata,indent=2)+'\n')
    main()


if __name__=='__main__':
    save(Path(sys.argv[1]))
