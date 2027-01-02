#!/usr/bin/env python3
"""Replay saved states without modifying original archives or model outcomes."""
import pathlib,json,tarfile,hashlib,subprocess,sys
E=pathlib.Path(sys.argv[1]).resolve();T=pathlib.Path(sys.argv[2]).resolve();C=pathlib.Path(sys.argv[3]).resolve();C.mkdir(parents=True,exist_ok=True);X=E/'experiments'
sha=lambda x:hashlib.sha256(x).hexdigest()
bindings_file=X/'jan02-archive-bindings.json'
baseline={**json.loads((X/'dec29-archive-bindings.json').read_text()),**json.loads((X/'dec30-archive-bindings.json').read_text()),**json.loads((X/'dec30b-archive-bindings.json').read_text()),**json.loads((X/'dec30c-archive-bindings.json').read_text()),**json.loads((X/'dec31-archive-bindings.json').read_text())}
known={**baseline,**(json.loads(bindings_file.read_text()) if bindings_file.exists() else {})}
current_rules=json.loads((T/'tests/rules.json').read_text())
# JSON rubric in the immutable new integration build is used only when the
# archived build has disappeared and its trusted asset bindings still match.
built=pathlib.Path(sys.argv[4]).resolve();current_rubric=json.loads((built/'tests/rubrics.json').read_text())
def matches_current(state):
 blobs=state.get('apps',{}).get('files',{}).get('resources',{}).get('bundle',{}).get('blobs',{})
 import base64
 checks=[('packet_asset_id','packet_sha256'),('corrected_asset_id','corrected_sha256'),('metadata_asset_id','metadata_sha256'),('task_asset_id','task_descriptions_sha256')]
 return all(isinstance(blobs.get(current_rules[k]),str) and sha(base64.b64decode(blobs[current_rules[k]]))==current_rules[h] for k,h in checks if k in current_rules)
rows=[];skipped=[]
for archive in sorted((E/'runs').glob('*.tar.gz')):
 ab=archive.read_bytes();ah=sha(ab)
 try:
  with tarfile.open(archive) as tar:
   names={m.name:m for m in tar.getmembers() if m.isfile()};states=[n for n in names if n.endswith('/steps/s3/verifier/state.json')]
   if not states:skipped.append({'archive':'runs/'+archive.name,'sha256':ah,'reason':'no final s3 verifier state (source, early pilot, or setup-only archive)'});continue
   paths=[]
   for n in names:
    if not n.endswith('/config.json'):continue
    try:cfg=json.load(tar.extractfile(names[n]))
    except (ValueError,TypeError):continue
    if isinstance(cfg.get('tasks'),list):paths.extend(v.get('path') for v in cfg['tasks'] if isinstance(v,dict))
    if isinstance(cfg.get('task'),dict):paths.append(cfg['task'].get('path'))
   source=None
   for raw in paths:
    if not raw:continue
    p=pathlib.Path(raw)
    if (p/'tests/rules.json').exists() and (p/'tests/rubrics.json').exists():source=p;break
   for n in states:
    raw=tar.extractfile(names[n]).read();state=json.loads(raw);ident=archive.name+'::'+n;rb=None
    if ident in known and known[ident]['archive_sha256']==ah:rb=known[ident]
    elif source:
     rb={'archive_sha256':ah,'origin':'original_archived_job_build','original_build_path':str(source),'rules':json.loads((source/'tests/rules.json').read_text()),'rubric':json.loads((source/'tests/rubrics.json').read_text())}
    elif matches_current(state):rb={'archive_sha256':ah,'origin':'current_task_bindings_with_exact_trusted_asset_hash_match','rules':current_rules,'rubric':current_rubric}
    if rb:known[ident]=rb
    statefile=C/(sha(raw)+'.json');statefile.write_bytes(raw)
    on=n.rsplit('/',1)[0]+'/outcome.json';original=json.load(tar.extractfile(names[on])) if on in names else None
    rows.append({'id':ident,'archive':'runs/'+archive.name,'archive_sha256':ah,'member':n,'state_sha256':sha(raw),'state_file':str(statefile),'original':original,'binding':rb})
 except (tarfile.TarError,ValueError) as error:skipped.append({'archive':'runs/'+archive.name,'sha256':ah,'reason':'archive parse error: '+str(error)})
bindings_file.write_text(json.dumps({k:v for k,v in known.items() if baseline.get(k)!=v},indent=2)+'\n');inp=C/'inputs.json';inp.write_text(json.dumps({'rows':rows,'skipped_archives':skipped}));subprocess.run(['node',str(X/'jan02-regrade-archives.cjs'),str(T/'tests/test_outcomes.cjs'),str(X/'jan02-before-review-fix.cjs'),str(inp),str(X/'jan02-archived-outcomes.json')],check=True)
