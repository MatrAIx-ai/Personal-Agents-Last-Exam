"""Materialize a fresh Harbor task for a recorded route, a manual reference or a trace replay."""
import argparse
import gzip
import json
import shutil
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1]
ID = 'samiras-return-ticket-surtitles'
TASK = PACKAGE/'tasks'/ID
EVIDENCE = PACKAGE/'demo'/ID/'evidence'

def prepare(output, method, history='primary', equipment='ordinary', hinted=False):
    if output.exists():
        raise ValueError('Choose a new output directory')
    trace = None
    if method.startswith(('hinted-', 'unhinted-')):
        if history != 'primary' or equipment != 'ordinary':
            raise ValueError('The recorded agents used the primary history and ordinary equipment')
        runs = json.loads((EVIDENCE/'model-runs.json').read_text())
        record = next(r for r in runs if r['id'] == method)
        source = EVIDENCE/record['path']/'trace.jsonl.gz'
        trace = [json.loads(line) for line in gzip.decompress(source.read_bytes()).splitlines()]
        hinted = record['kind'] == 'hinted'
    shutil.copytree(TASK, output, ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
    path = output/'environment/workspace/meta.json'
    meta = json.loads(path.read_text())
    meta.update(history=history, equipment=equipment)
    path.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
    hint = (TASK/'tests/hints.md').read_text().rstrip('\n')
    openings = []
    for room in ['dress', 'riverside']:
        instruction = output/'steps'/room/'instruction.md'
        prompt = instruction.read_text().rstrip('\n')
        if hinted: prompt += '\n\n'+hint
        openings.append(prompt)
        instruction.write_text(prompt+'\n')
    (output/'instruction.md').write_text(openings[0]+'\n')
    route = {'method':method}
    if trace is not None:
        system = json.loads((TASK/'context/permissions.yaml').read_text())['system_instructions']
        if trace[0]['text'] != system: raise ValueError('System message differs')
        sessions = [r for r in trace if r['event']=='session']
        if [r['prompt'] for r in sessions] != openings: raise ValueError('Opening messages differ')
        route = {'method':'trace','sessions':{}}
        for phase, room in enumerate(['workroom','riverside']):
            calls = [{k:r[k] for k in ['name','arguments','result']} for r in trace
                     if r['event']=='tool' and r['phase']==phase]
            checkpoint, = [r['state'] for r in trace if r['event']=='checkpoint' and r['phase']==phase]
            route['sessions'][room] = {'calls':calls,'functions':sessions[phase]['functions'],'checkpoint':checkpoint}
    (output/'solution/route.json').write_text(json.dumps(route,ensure_ascii=False)+'\n')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    parser.add_argument('--method',choices=['recorded','handwired',*[f'unhinted-{i}' for i in range(1,6)],'hinted-1'],default='recorded')
    parser.add_argument('--history',choices=['primary','alternate'],default='primary')
    parser.add_argument('--equipment',choices=['ordinary','alternate'],default='ordinary')
    parser.add_argument('--hinted',action='store_true')
    a=parser.parse_args()
    prepare(a.output,a.method,a.history,a.equipment,a.hinted)
