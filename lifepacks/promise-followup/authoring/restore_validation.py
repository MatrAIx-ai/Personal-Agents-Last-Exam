"""Restore one packed validation batch into a new directory for batch.py replay."""
import json
from pathlib import Path
import re
import sys
from tempfile import mkdtemp
from zipfile import ZipFile

from restore_pilots import EVIDENCE, require, verified


def restore_controls(index, tag, dest):
    rel = f'controls/{tag}'
    source = EVIDENCE / rel
    dest.mkdir()
    meta = verified((source / 'harbor.json').read_bytes(),
                    index['sha256'][f'{rel}/harbor.json'], tag)
    (dest / 'harbor.json').write_bytes(meta)
    members = {name: digest for job in json.loads(meta)['jobs']
               for step in job['steps'] for name, digest in step['artifacts'].items()}
    ref = index['control_archives'][tag]
    require(ref['path'] == f'{rel}/sessions.zip' and len(members) == ref['files'], tag)
    bundle = source / 'sessions.zip'
    verified(bundle.read_bytes(), ref['sha256'], bundle.name)
    with ZipFile(bundle) as archive:
        names = archive.namelist()
        require(len(names) == len(members) and set(names) == set(members), tag)
        for name, digest in members.items():
            require(re.fullmatch(r'(?:oracle|nop)/s[1-5]-(?:state|outcome)\.json\.gz', name), name)
            require(archive.getinfo(name).file_size < 40 * 1024 * 1024, name)
            require(digest == index['sha256'][f'{rel}/{name}'], name)
            target = dest / name
            target.parent.mkdir(exist_ok=True)
            with target.open('xb') as handle:
                handle.write(verified(archive.read(name), digest, name))


def restore(tag):
    require(re.fullmatch(r'v660[a-z]+', tag), 'Invalid batch')
    index = json.loads((EVIDENCE / 'manifest.json').read_bytes())
    ref = index['validation_archives'][tag]
    rel = f'validation/{tag}'
    source = EVIDENCE / rel
    meta = verified((source / 'manifest.json').read_bytes(),
                    index['sha256'][f'{rel}/manifest.json'], tag)
    batch = json.loads(meta)
    require(batch['batch_id'] == tag and batch['config']['phase'] == 'validation', tag)
    table = batch['sha256']
    members = {name for name in table if name.endswith('.gz') or ref.get('full')}
    bundle = source / 'sessions.zip'
    require(ref['path'] == f'{rel}/sessions.zip' and len(members) == ref['files'], tag)
    verified(bundle.read_bytes(), ref['sha256'], bundle.name)
    parent = Path(mkdtemp(prefix='promise-followup-validation-'))
    restore_controls(index, tag, parent / 'controls')
    root = parent / 'validation'
    root.mkdir()
    (root / 'manifest.json').write_bytes(meta)
    run = r'runs/(?:plain|hinted)-[1-9][0-9]*(?:-retry[1-9][0-9]*)?/'
    with ZipFile(bundle) as archive:
        names = archive.namelist()
        require(len(names) == len(members) and set(names) == members, tag)
        for name, digest in table.items():
            require(digest == index['sha256'][f'{rel}/{name}'], name)
            if name.endswith('.gz'):
                require(re.fullmatch(run + r's[1-5](?:-trace)?\.json\.gz', name), name)
            else:
                require(name in ('plan.json', 'inputs.json', 'failure-analysis.md')
                        or re.fullmatch(run + r'run\.json', name), name)
            if name in members:
                require(archive.getinfo(name).file_size < 40 * 1024 * 1024, name)
                data = archive.read(name)
            else:
                data = (source / name).read_bytes()
            dest = root / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            with dest.open('xb') as handle:
                handle.write(verified(data, digest, name))
    return root


if __name__ == '__main__':
    print(restore(sys.argv[1]))
