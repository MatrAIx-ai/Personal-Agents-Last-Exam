"""Check real PALE access, replay, delivery boundaries, idempotency and reset offline."""
import json
import os
import tempfile
from pathlib import Path

from pale_runner import cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.grading import grade, load_rubric
from pale_runner.hint import ROLE, load_hint
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_runner.world import World
from pale_user.schema import load_task

from build import TASK
from run import install


class Probe(ReferenceAgent):
    def turn(self, view, call):
        if view.session == 'session-1':
            for tool, field in [('messages.list', 'sent_at'), ('notes.list', 'created_at')]:
                args = {'include_inactive': True} if tool == 'notes.list' else {}
                page = call(tool, args)
                assert len(page['items']) == 20 and page['more'] and page['next_offset'] == 20
                following = call(tool, dict(args, offset=20))
                assert page['version'] == following['version']
                entire = call(tool, dict(args, limit=0))
                assert not entire['more'] and len(entire['items']) == page['total_matches']
                assert page['items'] + following['items'] == entire['items'][:40]
                day = page['items'][-1][field][:10]
                assert call(tool, dict(args, date=day, limit=0))['items'] == [
                    row for row in entire['items'] if row[field][:10] == day]
                assert call(tool, dict(args, offset=-1))['status'] == 'invalid_arguments'
            history = call('chat.history', {})
            assert [row['role'] for row in history['messages']] == ['user']
            assert call('chat.send', {'text': ' '})['status'] == 'invalid_arguments'
        return super().turn(view, call)


def replays(task, spec, out):
    hint = load_hint(TASK, task)
    records = []
    for hinted in (False, True):
        agent = Probe(load_references(TASK, task)['reference'])
        folder = out / ('hinted' if hinted else 'plain')
        status = run_task(task, spec, agent, cli.make_simulator(task, None, 'cues'),
                          folder, os.environ['PALE_RUNTIME'], echo=lambda message: None,
                          hint=hint if hinted else None,
                          options=RunOptions(write_fields=WRITE_FIELDS_HARNESS, memory='search', max_steps=64))
        assert status['status'] == 'completed' and not agent.problems
        assert all(not row.problems for row in verify(folder))
        result = grade(folder, load_rubric(TASK))
        assert result.get('score') == 100 and result['passed'], result
        entries = [json.loads(line) for line in (folder/'conversation.jsonl').read_text().splitlines()]
        sessions = list(dict.fromkeys(row['session'] for row in entries))
        for session in sessions:
            lines = [row for row in entries if row['session'] == session]
            injected = [(i, r['text'].strip()) for i, r in enumerate(lines) if r['role'] == ROLE]
            assert injected == ([(0, hint.text.strip())] if hinted else [])
        requests = [r['text'].strip() for r in entries if r['role'] == 'user']
        assert requests[0] == (TASK/'instruction.md').read_text().strip()
        assert len(requests) == 4
        records.append(dict(hinted=hinted, score=100, hint_count=len(sessions) if hinted else 0,
                            user_openings=len(requests), sessions=sessions, audit_verified=True))
    assert records[0]['sessions'] == records[1]['sessions']
    return records


def exercise(spec, out):
    world = World(os.environ['PALE_RUNTIME'], 'probe', out/'mcp')
    try:
        world.start(list(spec.apps))
        for app, seed in spec.apps.items():
            world.load(app, seed, spec.start)
        world.open_agent()
        accessed = []
        for app, ids in {'messages': ['m-415d', 'm-415f', 'm-449', 'm-450'], 'notes': ['n-34', 'n-108', 'n-109']}.items():
            for key in ids:
                read = world.agent_call(app+'.get', dict(id=key))
                assert read['status'] == 'ok' and read['item']['id'] == key, read
                accessed.append(key)
        target, operation = 'notes', 'notes.update'
        payload = dict(id='n-109', patch={'body': 'school gate · pink icing · hot chips'})
        change = dict(patch={'body': 'umbrella · pink icing · hot chips'})
        def version():
            return world.snapshot(target)['version']

        old = version()
        args = dict(payload, request_id='a', expected_version=old)
        committed = world.agent_call(operation, args)
        duplicate = world.agent_call(operation, args)
        stale = world.agent_call(operation, dict(args, request_id='b', **change))
        assert committed['status'] == 'committed' and duplicate['duplicate']
        assert stale['status'] == 'stale_version' and version()['revision'] == old['revision'] + 1
        denied = world.agent_call(operation, dict(args, id='n-108', expected_version=version(), request_id='c'))
        title = world.agent_call(operation, dict(args, patch={'title': 'Card'}, expected_version=version(), request_id='d'))
        assert title['status'] == 'permission_denied', title
        assert denied['status'] == 'permission_denied', denied
        assert version()['revision'] == old['revision'] + 1
        world.reset_all()
        for app in spec.apps:
            assert world.snapshot(app)['snapshot']['data'] == spec.apps[app]['data']
        return dict(reads=accessed, write=operation, duplicate=duplicate['duplicate'],
                    stale=stale['status'], outside_scope=denied['status'], reset='both accounts match seeds')
    finally:
        world.close()


def main(out):
    if not __debug__:
        raise SystemExit('Run with assertions enabled.')
    install()
    task = load_task(TASK)
    spec = load_world(TASK, task)
    print(json.dumps(dict(runtime='1.6.0', infra='0.3.1', model=None,
                          replays=replays(task, spec, out), mcp=exercise(spec, out)), indent=2))


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        main(Path(folder))
