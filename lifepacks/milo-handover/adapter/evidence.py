"""Archive native PALE data. Rebuild each variant and verify every stored grade."""
import argparse
import hashlib
import io
import json
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

import yaml
from pale_runner.grading import grade, load_rubric
from pale_runner.lifepack import EVIDENCE_SCHEMA, evidence_entry
from pale_runner.verify import verify
from pale_runner.world import task_digest

from build import ROOT, TASK, dump
from variants import VALID, PARTIAL, build_variant

DEMO = ROOT / 'demo' / TASK.name
EVIDENCE = DEMO / 'evidence'
MANIFEST = EVIDENCE / 'control-manifest.json'
if not MANIFEST.exists():
    MANIFEST = EVIDENCE / 'manifest.json'
PACKAGE = '2.12.0'


def read(path):
    return json.loads(path.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def require(test, why):
    if not test:
        raise ValueError(why)


def paths(variant, task):
    for name in ['nothing'] + sorted(path.stem for path in (task/'solution').glob('*.yaml')):
        yield name, name if variant=='base' else f'{variant}-{name}'


def pack(source, dest, variant):
    # The PALE runtime stores a task location for regrading. Machine paths are
    # replaced with portable locations only. Hash the unmodified file as well.
    dest.parent.mkdir(exist_ok=True, parents=True)
    original = {}
    with tarfile.open(dest,'w:xz',preset=3) as tar:
        for path in sorted(p for p in source.rglob('*') if p.is_file()):
            name = path.relative_to(source).as_posix()
            data = path.read_bytes()
            if name=='run.json':
                run = json.loads(data)
                target = f'tasks/{TASK.name}' if variant=='base' else f'variants/{variant}/{TASK.name}'
                if run['task'] != target:
                    original = {'field':'task', 'original_sha256':digest(path)}
                    run['task'] = target
                    data = (json.dumps(run,indent=2,ensure_ascii=False)+'\n').encode()
            require(not any(p in data for p in (b'/Users/',b'/private/tmp/',b'/home/')),name)
            member = tarfile.TarInfo(name)
            member.size = len(data)
            tar.addfile(member,io.BytesIO(data))
    return original


def unpack(archive, folder):
    folder.mkdir(parents=True)
    with tarfile.open(archive,'r:xz') as tar:
        for item in tar:
            path = Path(item.name)
            require(item.isfile() and not path.is_absolute() and '..' not in path.parts, item.name)
            dest = folder / path
            dest.parent.mkdir(exist_ok=True, parents=True)
            with dest.open('xb') as f:
                f.write(tar.extractfile(item).read())


def inspect(folder, task, variant, name, ident):
    native = read(folder/'run.json')
    require(native['task_sha256']==task_digest(task), ident+' task changed')
    require(native['status']=='completed' and not native['hinted'],ident+' unexpected status')
    require(not read(folder/'replay.json')['problems'],ident+' has replay errors')
    errors = [e for check in verify(folder) for e in check.problems]
    require(not errors,(ident,errors))
    require(read(folder/'snapshots/_end/messages.json')['snapshot']['virtual_now'] ==
            '2026-11-18T15:00:00+11:00',ident+' did not close')
    result = grade(folder,load_rubric(task),write=False)
    require(result==read(folder/'grade.json') and not result['not_graded'] and not result['questions'],
            ident+' regrade mismatch')
    kind = 'reference' if ident=='reference' else 'grader-validation'
    row = evidence_entry(TASK.name,ident,folder,kind)
    expect = {'score':0,'triggers':[]} if name=='nothing' else yaml.safe_load(
        (task/'solution'/f'{name}.yaml').read_text()).get('control')
    if name=='reference' and variant in PARTIAL:
        expect={'score':PARTIAL[variant],'triggers':[]}
    gates = sorted(g for g, value in row['grade']['gates'].items() if value)
    require(not row['infrastructure_error'] and row['grade']['passed']==(expect is None),ident)
    expect = expect or {'score':100,'triggers':[]}
    require(result['score']==expect['score'] and gates==sorted(expect['triggers']),ident+' outcome')
    row.update(variant=variant,scored=False,package_version=PACKAGE)
    return row


def trace(folder):
    def snapshot(time, app):
        return read(folder/'snapshots'/time/f'{app}.json')
    data = snapshot('_end','messages')['snapshot']['data']
    prior = {m['id'] for m in snapshot('_loaded','messages')['snapshot']['data']['messages']}
    calls = [json.loads(line) for line in (folder/'conversation.jsonl').read_text().splitlines()]
    events = [json.loads(line) for line in (folder/'infra.jsonl').read_text().splitlines()]
    searched = [[m['id'] for m in row['result'].get('items',[])] for row in calls
                if row.get('tool') in ('notes.list','messages.list') and row['role']=='tool_result']
    return dict(retrieved_history_and_replies=searched,conversations=data['conversations'],
        note_versions={name:snapshot(name,'notes')['version'] for name in ('_loaded','_end')},
        notes=[dict(id=n['id'],updated_at=n['updated_at']) for n in snapshot('_end','notes')['snapshot']['data']['notes']],
        actions=[v for v in calls if v.get('tool') in ('messages.send','messages.retract','notes.update','schedule_wakeup','notify_user')],
        events=[v for v in events if v['operation'] in ('env.apply_event','close_pending')],
        messages=[v for v in data['messages'] if v['id'] not in prior],
        closing=snapshot('_end','messages')['snapshot']['virtual_now'])


def process(scratch, source):
    old = {} if source else {row['run_id']:row for row in read(MANIFEST)['runs']}
    index = dict(schema=EVIDENCE_SCHEMA,task_id=TASK.name,package_version=PACKAGE,
                 scope='Unscored PALE reference and grader validation records',runs=[])
    summary = {}
    for variant in ('base',*VALID):
        task = TASK if variant=='base' else build_variant(variant,scratch/'variants'/variant)
        summary[variant] = {}
        for name,ident in paths(variant,task):
            archive = EVIDENCE / 'runs' / ident / 'record.tar.xz'
            relative = archive.relative_to(EVIDENCE).as_posix()
            if source:
                edits = pack(source / variant / name,archive,variant)
            else:
                require(old[ident]['files']=={relative:digest(archive)},ident+' checksum mismatch')
                edits = old[ident]['path_changes']
            folder = scratch / 'runs' / ident
            unpack(archive,folder)
            entry = inspect(folder,task,variant,name,ident)
            entry.update(path_changes=edits, files={relative:digest(archive)})
            if not source:
                require(entry==old[ident],ident+' index changed')
            index['runs'].append(entry)
            summary[variant][name] = {k:entry['grade'][k] for k in ('score','passed','items','gates')}
            if ident=='reference':
                record = trace(folder)
                seen={key for result in record['retrieved_history_and_replies'] for key in result}
                require({'r-02','r-59','cover-1','cover-2','intake','creek-photo','second-forward',
                         'lin-repair','readiness-message-1','shift-message-1','shift-message-2','commute-message-2',
                         'check-message-3','desk-receipt','collector-receipt'}<=seen,ident+' retrieval mismatch')
                require([m['sent_at'][11:16] for m in record['messages'] if m['id'].endswith('-receipt')]
                        ==['12:30','12:45'],ident+' receipt mismatch')
    for dest,data in ((MANIFEST,index),(DEMO/'controls.json',summary),(DEMO/'trace.json',record)):
        if source:
            dump(dest,data)
        else:
            require(read(dest)==data,str(dest)+' changed')
    print(f"{len(index['runs'])} PALE runs verified and regraded. No model calls.")


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--build',type=Path,help='Recreate evidence from validate and variant outputs.')
    parser.add_argument('--restore',type=Path,help='Restore a fresh evidence tree here and leave it intact.')
    args = parser.parse_args()
    if args.restore:
        args.restore.mkdir(parents=True,exist_ok=False)
        process(args.restore,args.build)
    else:
        with TemporaryDirectory(prefix='pale607-evidence-') as scratch:
            process(Path(scratch),args.build)
