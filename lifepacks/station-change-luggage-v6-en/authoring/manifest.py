"""Refresh/check the LifePack delivery inventory without changing runtime files."""
from pathlib import Path
import argparse
import hashlib
import json

PACKAGE=Path(__file__).resolve().parents[1]

def inventory():
    return {p.relative_to(PACKAGE).as_posix():hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(PACKAGE.rglob('*')) if p.is_file() and
            p != PACKAGE/'manifest.json' and '__pycache__' not in p.parts and p.suffix!='.pyc'}

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
    path=PACKAGE/'manifest.json';manifest=json.loads(path.read_text(encoding='utf-8'))
    actual=inventory()
    if args.check:
        if manifest['files']!=actual:
            changed=sorted(k for k in set(actual)|set(manifest['files']) if actual.get(k)!=manifest['files'].get(k))
            raise SystemExit('Manifest mismatch: '+', '.join(changed))
        print(json.dumps({'valid':True,'files':len(actual)}))
    else:
        manifest['files']=actual
        path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print(json.dumps({'refreshed':True,'files':len(actual)}))
