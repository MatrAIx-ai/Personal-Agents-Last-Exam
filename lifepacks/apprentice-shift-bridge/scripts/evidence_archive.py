"""Preserve exact run artifacts in deterministic ZIPs with verified file hashes."""
from pathlib import Path, PurePosixPath
import argparse
import hashlib
import json
import shutil
import zipfile

root=Path(__file__).resolve().parents[1]/'demo/apprentice-shift-bridge/evidence'
sha=lambda data:hashlib.sha256(data).hexdigest()
parser=argparse.ArgumentParser()
parser.add_argument('action',choices=['pack','verify','extract'])
parser.add_argument('--out',type=Path)
parser.add_argument('--remove-raw',action='store_true')
args=parser.parse_args()
archives=root/'archives';archives.mkdir(exist_ok=True)
index_file=archives/'index.json'
index=json.loads(index_file.read_text()) if index_file.exists() else {'schema':'pale.evidence-archives/0.1','runs':{}}
if args.action=='pack':
    for run in sorted((root/'runs').iterdir()):
        if not run.is_dir():continue
        files={}
        for p in sorted(run.rglob('*')):
            if p.is_symlink():raise ValueError('Refusing symlink: '+str(p))
            if p.is_file():files[p.relative_to(run).as_posix()]=p.read_bytes()
        archive=archives/(run.name+'.zip')
        with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
            for name,content in files.items():
                info=zipfile.ZipInfo(run.name+'/'+name,date_time=(1980,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
                z.writestr(info,content,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        with zipfile.ZipFile(archive) as z:
            for name,content in files.items():
                if z.read(run.name+'/'+name)!=content:raise ValueError('Archive verification failed')
        summary=None
        for candidate in ['reviewed-outcome.json','outcome.json','result.json']:
            if candidate in files:
                result=json.loads(files[candidate]);summary={k:result[k] for k in ['score','max_score','pass','complete','finished_at','stats'] if k in result};break
        index['runs'][run.name]={'archive':archive.name,'sha256':sha(archive.read_bytes()),'uncompressed_bytes':sum(map(len,files.values())),
            'files':{name:sha(content) for name,content in files.items()},'summary':summary}
        # Commit the index before optionally removing the verified raw copy.
        index_file.write_text(json.dumps(index,indent=2)+'\n')
        if args.remove_raw:shutil.rmtree(run)
elif args.action=='extract':
    if not args.out:parser.error('extract requires --out')
    if args.out.exists():raise ValueError('Choose a new output directory to avoid overwriting files')
    args.out.mkdir(parents=True)
for name,record in index['runs'].items():
    archive=archives/record['archive']
    if sha(archive.read_bytes())!=record['sha256']:raise ValueError('Archive hash mismatch: '+name)
    with zipfile.ZipFile(archive) as z:
        expected={name+'/'+p for p in record['files']}
        if set(z.namelist())!=expected:raise ValueError('Archive file list mismatch: '+name)
        for p,digest in record['files'].items():
            relative=PurePosixPath(name+'/'+p)
            if relative.is_absolute() or '..' in relative.parts:raise ValueError('Unsafe archive path')
            content=z.read(str(relative))
            if sha(content)!=digest:raise ValueError('Content hash mismatch: '+str(relative))
            if args.action=='extract':
                target=args.out.joinpath(*relative.parts);target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(content)
print(f"Verified {len(index['runs'])} complete run archives")
