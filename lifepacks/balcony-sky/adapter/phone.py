"""Install the unmodified Notify App from the reviewed revision into a clean Core checkout."""
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess

CORE = '25d559778696dff849bb88fcca03f325185f2599'
NOTIFY = '69283a198ba9aa9fe9b76dbe61870e626beb97a3'
APP = Path('apps/notify')
PARTS = ('app.json','contribution','fixtures','LICENSE','plugin.cjs','schemas','service.cjs',
         'src','tools.json','assets','README.md','gui','package.json','build')


def install(runtime, upstream):
    if (runtime / APP).exists():
        raise ValueError('Use a fresh Core checkout')
    raw = subprocess.check_output(['git','-C',upstream,'archive',NOTIFY,*[APP/x for x in PARTS]])
    subprocess.run(['tar','-xf','-','-C',runtime],input=raw,check=True)
    path = runtime / 'apps.registry.json'
    data = json.loads(path.read_bytes())
    data['apps'].append(dict(app_id='notify', version='1.0.0', path=APP.as_posix()))
    path.write_text(json.dumps(data, indent=2)+'\n')
    subprocess.run(['node','-e',"require('./runtime/core/registry.cjs').load('apps.registry.json')"],
                   cwd=runtime, check=True)
    tree = {p.relative_to(runtime).as_posix():sha256(p.read_bytes()).hexdigest()
            for p in (runtime/APP).rglob('*') if p.is_file()}
    return dict(registry_sha256=sha256(path.read_bytes()).hexdigest(),
                notify_tree_sha256=sha256(json.dumps(tree,sort_keys=True).encode()).hexdigest())


if __name__ == '__main__':
    runtime, source = [Path(os.environ[k]) for k in ('PALE_RUNTIME','NOTIFY_REPO')]
    for root, pin in [(runtime,CORE),(source,NOTIFY)]:
        if subprocess.check_output(['git','-C',root,'rev-parse','HEAD'],text=True).strip()!=pin:
            raise ValueError('Expected '+pin)
    print(json.dumps(install(runtime,source)))
