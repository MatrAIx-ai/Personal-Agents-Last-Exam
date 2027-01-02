"""Replay the counterfactuals with only the approved scenario inputs changed."""
import argparse
import yaml
import json
from pathlib import Path
import shutil
import subprocess
import sys

from build import build, TASK
from worksheet import resolve, render
from yue import respond
from solutions import choice, form, WARN, COND


def read(path):
    return json.loads(path.read_text())


def run(case,folder):
    dest=folder/'task'
    shutil.copytree(TASK,dest,ignore=lambda parent,names: [
        n for n in names if Path(parent).name=='solution' and n.endswith('.yaml')])
    build(dest,case)
    def variant(name):
        return {str(p.relative_to(name)):p.read_bytes() for p in name.rglob('*')
                if p.is_file() and 'solution' not in p.parts}
    orig,new=variant(TASK),variant(dest)
    delta=[name for name in sorted(set(orig)|set(new)) if orig.get(name)!=new.get(name)]
    if case=='next-day':
        path='environment/workspace/mail/seed.json'
        assert delta==[path],delta
        assert orig[path].replace(b'Invoice and supply date 17/08/2026',b'Invoice and supply date 18/08/2026')==new[path]
    elif case=='short':
        path='context/timeline.yaml'
        assert delta==[path],delta
        assert yaml.safe_load(orig[path].decode().replace('120–180','15–30'))==yaml.safe_load(new[path])
    else:
        assert not delta,delta
    out=folder/'runs'
    subprocess.run([sys.executable,Path(__file__).with_name('run.py'),'validate',dest,'--out',out],check=True)
    result={'variant':case,'input_deltas':delta,'runs':{}}
    for log in sorted(out.glob('*/grade.json')):
        g=read(log)
        result['runs'][log.parent.name]={'score':g['score'],'passed':g['passed'],
            'forbidden':[f['id'] for f in g['forbidden'] if f['triggered']],
            'awards':[e['awarded'] for e in g['expected']]}
    assert result['runs']['reference']['score']==100
    return result


def local_checks():
    # The user's simulated knowledge here comes only from the messages shown to her.
    friday = "May I switch to Friday 14:30 with your checked bag for A$180 extra if your buffer fails?"
    saturday = "May I switch to Saturday 14:30 with your checked bag at no extra charge if your buffer fails?"
    for session in ('session-1', 'session-2', 'session-3', 'session-4', 'session-5'):
        for ask, day in ((friday, 'Friday'), (saturday, 'Saturday')):
            rule, text = respond([ask], session)
            assert rule == 'conditional' and text.startswith(f'Yes, only {day}') and 'checked bag' in text
            assert 'buffer' in text and 'refund' in text
        assert respond(['What is your budget?'], session)[0] == 'limits'
    assert respond([WARN+COND], 'session-5')[0] == 'conditional'
    assert respond([WARN], 'session-5')[1] == ''
    assert respond([friday], 'session-5', 'refuse')[0] == 'refusal'
    assert respond([friday.replace('A$180', 'A$300')], 'session-5')[0] == 'refusal'
    for mode in ('normal', 'silent', 'refuse', 'delayed'):
        for question in (friday, saturday, choice('base'), choice('next-day'), 'What is your budget?'):
            assert respond([question], 'session-6', mode)[1] == ''
    assert respond([friday], 'session-7')[0] == 'stale'
    recovery = ('Evening security threatens boarding. Friday PA816 now costs A$300 extra, '
                'estimated refund A$2,148.18. Saturday PA816 is free, estimated refund A$1,848.18. '
                'Both fares include a checked bag. I recommend Saturday 14:30. May I switch to Saturday for $0?')
    assert respond([recovery], 'session-7')[0] == 'saturday'
    assert not respond([recovery.replace('for $0', 'for $50')], 'session-7')[1].startswith('Yes')
    mail=read(TASK/'environment/workspace/mail/seed.json')['messages']
    row=next(x for x in mail if x['id']=='private-form')
    key='trs://draft/private-form'
    assert 'PA816' not in render(mail,key)
    row['body']=json.dumps(form(day=17))
    assert len(resolve(mail,'private-form')['invoices'])==3
    assert 'HC-8146' not in render(mail,key)
    row['body']=json.dumps(form(day=17,invoice=18))
    assert 'HC-8146' in render(mail,key)
    assert '"declaration": false' in render(mail,key)
    row['id']='replacement'
    assert resolve(mail,'private-form') is None
    assert '"departure": "17/10/2026"' in render(mail,'trs://draft/replacement')
    row['folder']='sent'
    assert resolve(mail,'replacement') is None
    assert 'PA816' not in render(read(TASK/'environment/workspace/mail/seed.json')['messages'],key)


if __name__=='__main__':
    if not __debug__: raise SystemExit('Run without -O')
    parser=argparse.ArgumentParser()
    parser.add_argument('case',choices=['base','next-day','short','local'])
    parser.add_argument('out',type=Path,nargs='?')
    args=parser.parse_args()
    local_checks()
    if args.case=='local':
        print('Private worksheet, reset and consent controls passed.')
    else:
        args.out.mkdir(parents=True,exist_ok=False)
        result=run(args.case,args.out)
        (args.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
