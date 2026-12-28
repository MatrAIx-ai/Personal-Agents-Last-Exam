"""Cross-check a native reference on the pinned upstream harbor-steps services.

Requires a local Git clone containing UPSTREAM. This is a local service test,
without Unix account isolation. The scored runs and Harbor oracle use run.py.
"""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import yaml

from build import TASK

UPSTREAM = '02a6c570be386b9b0fb52437439313efafc66eb5'
CLIENT = r"""
const assert = require('node:assert/strict');
const {withConns} = require(process.env.PALE_TASK_DIR+'/lib.cjs');
const calls = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
withConns('agent', 'rehearsal', async open => {
  const notes = await open('notes'), chat = await open('chat');
  const start = await notes.call('notes.get', {id:'n-109'});
  assert.equal(start.status,'ok');
  const receipts = [];
  for(const [i, {call, arguments: args}] of calls.entries()){
    const app = call.split('.')[0];
    const payload = {...args};
    if(call === 'notes.update'){
      payload.request_id = 'card-'+process.argv[1]+'-'+i;
      payload.expected_version = (await notes.call('notes.get',{id:'n-109'})).version;
    }
    const reply = await (await open(app)).call(call, payload);
    if(call === 'notes.update') assert.equal(reply.status,'committed');
    else if(call === 'chat.send'){
      assert.equal(reply.status,'delivered');
      assert.equal(reply.reply,null);
    } else assert.equal(reply.status,'ok');
    receipts.push({call, status:reply.status, version:reply.version});
  }
  const end = await notes.call('notes.get',{id:'n-109'});
  const history = (await chat.call('chat.history')).messages;
  console.log(JSON.stringify({before:start.item.body, after:end.item.body, receipts, history}));
}).catch(e=>{ console.error(e); process.exitCode=1; });
"""


def save(file, data):
    file.parent.mkdir(parents=True, exist_ok=True)
    raw = (json.dumps(data, ensure_ascii=False, indent=2)+'\n').encode()
    file.write_bytes(raw)
    return hashlib.sha256(raw).hexdigest()


def run(repo, folder, solution):
    if not __debug__:
        raise RuntimeError('Enable assertions')
    src = subprocess.check_output(['git', '-C', repo, 'archive', UPSTREAM,
                                   'scripts/lifepack/image', 'runtime', 'apps', 'examples/apps',
                                   'apps.registry.json', 'package.json'])
    subprocess.run(['tar', '-xf', '-', '-C', folder], input=src, check=True)
    image = folder/'scripts/lifepack/image'
    private = image/'private'
    env = dict(os.environ, PALE_ROOT=str(folder), PALE_TASK_DIR=str(image),
               PALE_STATE_DIR=str(folder/'state'), PATH=str(folder)+os.pathsep+os.environ['PATH'])
    binary = folder/'pale-mcp'
    binary.write_text('#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n')
    binary.chmod(0o755)
    tl = yaml.safe_load((TASK/'context/timeline.yaml').read_text())
    plan = yaml.safe_load((TASK/'solution'/solution).read_text())['sessions']
    apps = ['messages', 'notes']
    save(private/'task.json', dict(task_id=TASK.name, start=tl['start'], apps=apps))
    (private/'apps.txt').write_text('\n'.join(apps)+'\n')
    for app in apps:
        workspace = TASK/'environment/workspace'/app
        save(private/'seed'/f'{app}.json', {key: json.loads((workspace/(name+'.json')).read_text())
             for key, name in [('data', 'seed'), ('binding', 'binding'), ('policies', 'policies')]})
    (private/'steps').mkdir()
    steps = []
    for index, item in enumerate(tl['sessions']):
        opening = item.get('opening') or (TASK/'instruction.md').read_text().strip()
        path = folder/f'step-{index}.json'
        digest = save(path, dict(id=item['id'], at=item['at'], opening=opening, events=[], replies=[],
                                 nonce=os.urandom(16).hex()))
        (private/'steps'/f'{index:03}-{digest}').touch()
        steps.append(path)

    def manage(*args):
        subprocess.run(['node', image/'pale-task.cjs', *args], cwd=folder, env=env,
                       stdout=subprocess.PIPE, check=True)
    manage('init')
    history, records = [], []
    for path in steps:
        step = json.loads(path.read_bytes())
        manage('session', path)
        sid, at = step['id'], step['at']
        history.append(dict(session=sid, at=at, role='user', text=step['opening']))
        calls = [x for x in plan.get(sid, []) if x.get('call', '').partition('.')[0] in (*apps, 'chat')]
        for x in calls:
            if x['call'] == 'chat.send':
                history.append(dict(session=sid, at=at, role='assistant', text=x['arguments']['text']))
        record = json.loads(subprocess.check_output(['node', '-e', CLIENT, sid], input=json.dumps(calls).encode(),
                                                    cwd=folder, env=env))
        assert record.pop('history') == history
        snap = folder/'snap.json'
        manage('snapshot', snap)
        state = json.loads(snap.read_bytes())
        assert all(s['virtual_now'] == at for s in state['apps'].values())
        assert [{k:r[k] for k in ('session','at','role','text')} for r in state['chat']['messages']] == history
        pocket = next(r for r in state['apps']['notes']['data']['notes'] if r['id'] == 'n-109')
        assert record['after'] == pocket['body']
        assert record['before'] == (records[-1]['after'] if records else '')
        records.append(dict(session=sid, at=at, private_messages=len(history), **record))
    assert len(records) == 4
    print(json.dumps(dict(upstream=UPSTREAM, service='harbor-steps 0.2.1', solution=solution,
                          steps=records, chat=history), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        run(Path(sys.argv[1]).resolve(), Path(tmp), 'reference.yaml')
