"""Materialize the redacted pilot in a fresh directory for the pinned Harbor driver.

By default two recorded controls run in Harbor with no model request.
Explicit --live starts eight new metered trials. Use a new working directory.
"""
from pathlib import Path
import argparse
import json
import os
import shutil
import sys

ROOT=Path(__file__).resolve().parents[1]
EV=ROOT/'demo/duet-practice/evidence'


def put(file,value):
    file.parent.mkdir(parents=True,exist_ok=True)
    file.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--vendor',type=Path,required=True)
    parser.add_argument('--work',type=Path,required=True)
    parser.add_argument('--live',action='store_true',help='Call the official API for all 8 runs (charges apply)')
    args=parser.parse_args()
    location=args.work.resolve()
    if location.is_relative_to(ROOT):
        parser.error('Choose a new location outside the package')
    location.mkdir(parents=True,exist_ok=False)
    source=location/'source'
    for tree in ('host','tasks','adapter','authoring','harbor_validation'):
        shutil.copytree(ROOT/tree,source/tree,ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
    runs=source/'demo/duet-practice/evidence/runs'
    runs.mkdir(parents=True)
    if not args.live:
        for name in ('main-hinted-01','main-unhinted-01'):
            data=json.loads((EV/'runs'/('harbor-'+name)/'trial.json').read_bytes())
            responses=[]
            for index,session in enumerate(data['sessions']):
                for turn,item in enumerate(session['turns'],1):
                    put(runs/name/f'session-{index}/{turn:02}.json',item)
                    responses.append({k:item['response'][k] for k in ('id','usage','model','reasoning','service_tier')})
            put(runs/name/'result.json',dict(grade=data['grade'],responses=responses))
    driver=source/'harbor_validation/harbor_batch.py'
    cmd=[sys.executable,'-B',str(driver),'--stage',str(location/'stage'),'--vendor',str(args.vendor.resolve()),
        '--output',str(location/'result'),'--work',str(location/'jobs'),'--jobs','4' if args.live else '2']
    if args.live:
        cmd.append('--live')
    else:
        for key in ('OPENAI_API_KEY','BENCHMARK_API_KEY'):
            os.environ.pop(key,None)
    os.execv(sys.executable,cmd)


if __name__=='__main__':
    main()
