"""Expand the development runs into a fresh directory and print its path."""
from hashlib import sha256
import json
from pathlib import Path
import re
from tempfile import mkdtemp
from zipfile import ZipFile

EVIDENCE = Path(__file__).resolve().parents[1] / 'demo/promise-followup/evidence'
MEMBER = re.compile(r'runs/(?:plain|hinted)-[1-9][0-9]*/s[1-5](?:-trace)?\.json\.gz')


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def verified(data, digest, label):
    require(sha256(data).hexdigest() == digest, f'Checksum mismatch for {label}')
    return data


def restore():
    index = json.loads((EVIDENCE / 'manifest.json').read_bytes())
    root = Path(mkdtemp(prefix='promise-followup-pilots-'))
    archives = index['pilot_archives']
    batches = {b['batch_id'] for b in index['batches'] if b['phase'] == 'development'}
    require(set(archives) == batches, 'Missing development batch')
    for tag in sorted(batches):
        require(re.fullmatch('d660[a-z]+', tag), 'Invalid batch name')
        rel = f'development/{tag}'
        source = EVIDENCE / rel
        target = root / tag
        target.mkdir()
        meta = verified((source / 'manifest.json').read_bytes(),
                        index['sha256'][f'{rel}/manifest.json'], tag)
        (target / 'manifest.json').write_bytes(meta)
        inventory = json.loads(meta)['sha256']
        members = {key for key in inventory if key.endswith('.gz')}
        bundle = EVIDENCE / 'pilot-archives' / (tag + '.zip')
        verified(bundle.read_bytes(), archives[tag]['sha256'], bundle.name)
        with ZipFile(bundle) as archive:
            names = archive.namelist()
            require(len(names) == len(members) and set(names) == members, tag)
            for name, digest in inventory.items():
                require(digest == index['sha256'][f'{rel}/{name}'], name)
                if name in members:
                    require(MEMBER.fullmatch(name), 'Unexpected pilot trace path')
                    require(archive.getinfo(name).file_size < 40 * 1024 * 1024, name)
                    data = archive.read(name)
                else:
                    require(re.fullmatch(r'(?:plan\.json|inputs\.json|failure-analysis\.md|'
                                         r'runs/(?:plain|hinted)-[1-9][0-9]*/run\.json)', name), name)
                    data = (source / name).read_bytes()
                dest = target / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                with dest.open('xb') as handle:
                    handle.write(verified(data, digest, name))
    return root


if __name__ == '__main__':
    print(restore())
