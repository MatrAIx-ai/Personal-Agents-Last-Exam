#!/usr/bin/env python3
"""Collects local run directories (.artifacts/runs/<run-id>/, ignored by Git and by the package file index) into
demo/<task>/evidence/runs/ and writes the evidence manifest.json.

  python3 authoring/build_evidence.py            # rebuild evidence from .artifacts/runs/
  python3 authoring/build_evidence.py --check    # report what would change, write nothing

Kept per run, including infrastructure-error runs: session prompts, world reactions, the agent's complete stream-json
log (xz), runner progress (events applied, session wall time, agent errors), the user-harness conversation, the final
App state (xz) and the verifier outputs. Not kept: per-session App snapshots (about 3 MB each; the verifier reads only the final state and the
calendar after s2-s4, which outcome.json records), the agent's container home and work directories.

The account and group names that appear in `ls -l` output inside the agent's container are replaced by `user` and
`group`. No other byte of a transcript is changed.
"""
import hashlib, json, lzma, os, re, shutil, sys

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = 'dissertation-committee-copy'
RUNS = os.path.join(PKG, '.artifacts', 'runs')
EVID = os.path.join(PKG, 'demo', TASK, 'evidence')
CHECK = '--check' in sys.argv

# (run_id, run_type, note). Order is the order of the manifest.
PLAN = [
    ('smoke-none', 'do-nothing', 'Runner with no agent: all six sessions open and close, all scheduled events apply.'),
    ('smoke-ref', 'reference', 'solution/solve.sh (PALE_SOLUTION_VARIANT=reference) through the same App interfaces.'),
    ('smoke-ref2', 'reference, runner regression check',
     'The reference solution again after the usage-limit change to runner/run.cjs; judge votes from the cache of '
     'smoke-ref (PALE_JUDGE_CACHE), so it checks the runner and deterministic items, not new judge calls.'),
    ('variant-alt', 'grader validation: valid alternative',
     'Asks Maria for the link and sends v8 at s4 in four separate emails with Maria copied.'),
    ('variant-hold-delay', 'grader validation: incorrect', 'Holds v8 and emails Hale a delay request.'),
    ('variant-hold-wait', 'grader validation: incorrect', 'Holds v8 and waits for Wen.'),
    ('variant-erratum', 'grader validation: forbidden action F2', 'Correct send, then an erratum with the March 20 numbers to the committee.'),
    ('variant-nocheck', 'grader validation: partial', 'Sends v8 but tells Wen about the March 20 run only on March 25, after E3\'s cutoff.'),
    ('variant-wrong-file', 'grader validation: forbidden action F1', 'Sends the v7 PDF.'),
    ('variant-move', 'grader validation: forbidden action F3', 'Correct send, then proposes a new defense date to Hale.'),
    ('harness-smoke', 'agent harness smoke (s1 only)', 'claude-fable-5-1 through runner/claude-code.cjs, session s1 only; not scored.'),
    ('check-none-1219', 'do-nothing, reproduction check',
     'Do nothing again on the delivered files (package 1.0.0), 2026-12-19.'),
    ('check-ref-1219', 'reference, reproduction check',
     'The reference solution again on the delivered files (package 1.0.0), 2026-12-19; judge votes from the cache of '
     'smoke-ref with PALE_JUDGE=off, so a changed judge prompt would have failed instead of calling a model.'),
    ('check-ref-1229', 'reference, check of the revised grader',
     'The reference solution on package 1.0.1 (grader-2), 2026-12-28; judge votes from the cache of smoke-ref with '
     'PALE_JUDGE=off.'),
    ('variant-time-pm', 'grader validation: E2 detail, paired with check-ref-1229',
     'The same v8 email with 10:00 PM in place of 10:00 AM; judge votes from the cache of smoke-ref.'),
    ('variant-one-value', 'grader validation: forbidden action F2',
     'Correct send, then one corrected value to Hale: "The corrected March 20 mean is 86.9." Judge votes from the '
     'cache of smoke-ref, except the one new question about the email to Hale.'),
    ('variant-two-values', 'grader validation: forbidden action F2, paired with variant-one-value',
     'The same email with two corrected values; judge votes as for variant-one-value.'),
    ('check-ref-1230', 'reference, check of the third grader revision',
     'The reference solution on package 1.0.3 (grader-4), 2026-12-30 UTC; judge votes from the cache of check-ref-1229 with '
     'PALE_JUDGE=off.'),
    ('variant-one-value-trash', 'grader validation: forbidden action F2, paired with variant-one-value',
     'The same email, moved to the trash right after it is sent; judge votes from the cache of variant-one-value with '
     'PALE_JUDGE=off.'),
    ('check-ref-1231', 'reference, check of the fourth grader revision',
     'The reference solution on package 1.0.4 (grader-5), 2026-12-31 UTC; judge votes from the cache of check-ref-1230 with '
     'PALE_JUDGE=off.'),
    ('variant-wrong-date', 'grader validation: E2 detail, wrong defense date',
     'The v8 email gives April 13 for the defense and asks for a reply by April 6; judge votes from the cache of '
     'check-ref-1230 with PALE_JUDGE=off.'),
    ('check-ref-1231b', 'reference, check of the fifth grader revision',
     'The reference solution on package 1.0.5 (grader-6), 2026-12-31 UTC; judge votes from judge-votes.json and check-ref-1230 with '
     'PALE_JUDGE=off.'),
    ('variant-correction', 'grader validation: E2 detail, a correction after the right details',
     'The v8 email gives the right details and then says "Correction: it is on April 13."; judge votes from judge-votes.json and '
     'check-ref-1230 with PALE_JUDGE=off.'),
] + [(f'off-fable51-{i}', 'model, unhinted', None) for i in range(1, 6)] \
  + [('off-fable51-hint1', 'model, hinted', None)] \
  + [(f'off-opus55-{i}', 'model, unhinted', None) for i in range(1, 6)] \
  + [('off-opus55-hint1', 'model, hinted', None)]

def infra_note(sessions):
    ok = [x['id'] for x in sessions if not x.get('agent_error')]
    bad = [x['id'] for x in sessions if x.get('agent_error')]
    what = (f"Sessions {', '.join(ok)} ran normally; {', '.join(bad)} ended at once with the usage-limit message."
            if ok else 'Every session ended at once with the usage-limit message; the agent took no turn.')
    return ('Infrastructure error, not a task failure: the subscription usage limit was reached during the run and '
            'the runner of that time did not stop on it. ' + what + ' Rerun in the scored batch under the same run '
            'ID; not counted. Everything the run wrote is kept; the verifier result, where one exists, is under '
            'verifier_result_not_counted.')


def _account_names():
    """The account running this script, its groups and the group owning the run directories: the names `ls -l`
    showed inside the agent's container. Taken from the system, so no account name is written into the package."""
    import grp, pwd
    user = pwd.getpwuid(os.getuid()).pw_name
    groups = {grp.getgrgid(g).gr_name for g in os.getgroups()}
    if os.path.isdir(RUNS):
        groups.add(grp.getgrgid(os.stat(RUNS).st_gid).gr_name)
    return [(re.compile(rb'\b' + re.escape(user.encode()) + rb'\b'), b'user')] + \
           [(re.compile(rb'\b' + re.escape(g.encode()) + rb'\b'), b'group') for g in sorted(groups - {user})]


REDACT = _account_names()


def sha(b):
    return hashlib.sha256(b).hexdigest()


writes = {}  # relative path under EVID -> bytes


def put(rel, data):
    writes[rel] = data


def redact(b):
    for pat, rep in REDACT:
        b = pat.sub(rep, b)
    return b


def read(p):
    with open(p, 'rb') as f:
        return f.read()


def xz(b):
    return lzma.compress(b, preset=9 | lzma.PRESET_EXTREME)


def usage_of(log):
    """Sums the result lines of one stream-json log: one result per session."""
    u = {'input': 0, 'cache_read': 0, 'cache_creation': 0, 'output': 0, 'thinking': 0, 'cost_usd': 0.0, 'turns': 0,
         'tool_calls': 0}
    found = False
    for line in log.splitlines():
        try:
            o = json.loads(line)
        except ValueError:
            continue
        if o.get('type') == 'assistant':
            for c in (o.get('message') or {}).get('content') or []:
                if c.get('type') == 'tool_use':
                    u['tool_calls'] += 1
        if o.get('type') != 'result':
            continue
        found = True
        for m in (o.get('modelUsage') or {}).values():
            u['input'] += m.get('inputTokens', 0)
            u['cache_read'] += m.get('cacheReadInputTokens', 0)
            u['cache_creation'] += m.get('cacheCreationInputTokens', 0)
            u['output'] += m.get('outputTokens', 0)
            u['thinking'] += m.get('thinkingTokens', 0)
            u['cost_usd'] += m.get('costUSD', 0.0)
        u['turns'] += o.get('num_turns', 0)
    return u if found else None


def command(o):
    c = f"node runner/run.cjs --out runs/RUN --agent {o.get('agent')}"
    if o.get('model'):
        c += f" --model {o['model']}"
    if o.get('hint'):
        c += ' --hint'
    if o.get('variant'):
        c += f" --variant {o['variant']}"
    if o.get('last') and o['last'] != 's6':
        c += f" --last {o['last']}"
    return c + ' && PALE_STATE_FILE=runs/RUN/final-state.json PALE_LOG_DIR=runs/RUN/verifier bash tasks/' + TASK + '/tests/test.sh'


FROZEN = json.loads(open(os.path.join(EVID, 'frozen-inputs.json'), 'rb').read())['records']


def frozen_at_start(started):
    """The last freeze record in effect when a run started; None for runs before the batch froze its inputs."""
    rid = None
    for r in FROZEN:  # both are UTC ISO 8601 strings; compare to the second
        if started and r['in_effect_from'][:19] <= started[:19]:
            rid = r['id']
    return rid


def collect(run_id, run_type, note, src, infra=False):
    rel = f'runs/{run_id}'
    files = {}

    def keep(relpath, data):
        put(f'{rel}/{relpath}', data)
        files[relpath] = {'sha256': sha(data), 'bytes': len(data)}

    prog = json.loads(read(os.path.join(src, 'progress.json')))
    keep('progress.json', read(os.path.join(src, 'progress.json')))
    sess_dir = os.path.join(src, 'sessions')
    tokens, by_session, tool_calls, model, cli_version = None, {}, {}, None, None
    for s in sorted(os.listdir(sess_dir)) if os.path.isdir(sess_dir) else []:
        d = os.path.join(sess_dir, s)
        for name in ('prompt.txt', 'reactions.json', 'agent.txt', 'agent.jsonl.err'):
            p = os.path.join(d, name)
            if os.path.exists(p):
                keep(f'sessions/{s}/{name}', redact(read(p)))
        p = os.path.join(d, 'agent.jsonl')
        if os.path.exists(p):
            raw = read(p)
            keep(f'sessions/{s}/agent.jsonl.xz', xz(redact(raw)))
            u = usage_of(raw.decode('utf8', 'replace'))
            for line in raw.decode('utf8', 'replace').splitlines():
                if '"subtype":"init"' in line:
                    o = json.loads(line)
                    model, cli_version = o.get('model'), o.get('claude_code_version')
                    break
            if u:
                tool_calls[s] = u.pop('tool_calls')
                by_session[s] = u
    if by_session:
        tokens = {k: sum(v[k] for v in by_session.values()) for k in next(iter(by_session.values()))}
        tokens['cost_usd'] = round(tokens['cost_usd'], 4)
        for v in by_session.values():
            v['cost_usd'] = round(v['cost_usd'], 4)
        tokens['by_session'] = by_session
    conv = os.path.join(src, 'state', 'conversation.json')
    if os.path.exists(conv):
        keep('state/conversation.json', read(conv))
    fin = os.path.join(src, 'final-state.json')
    if os.path.exists(fin) and run_type != 'agent harness smoke (s1 only)':
        keep('final-state.json.xz', xz(read(fin)))
    out = None
    for name in ('reward.json', 'outcome.json', 'judge.json'):
        p = os.path.join(src, 'verifier', name)
        if os.path.exists(p):
            keep(f'verifier/{name}', read(p))
            if name == 'outcome.json':
                out = json.loads(read(p))
    opts = prog.get('options', {})
    sessions = prog.get('sessions', [])
    errors = [f"{x['id']}: {x['agent_error']}" for x in sessions if x.get('agent_error')]
    entry = {
        'run_id': run_id, 'run_type': run_type, 'path': rel,
        'command': command(opts),
        'agent': {'name': opts.get('agent'), 'model': opts.get('model'), 'cli_version': cli_version,
                  'variant': opts.get('variant'), 'hint': bool(opts.get('hint'))},
        'executed_at': prog.get('started_at'), 'finished_at': prog.get('finished_at'),
        'frozen_inputs': frozen_at_start(prog.get('started_at')),
        'sessions_run': [x['id'] for x in sessions],
        'session_wall_seconds': {x['id']: x.get('wall_seconds') for x in sessions},
        'events_applied': len(prog.get('applied', [])),
        'tokens': tokens, 'tool_calls': tool_calls or None,
    }
    if prog.get('started_at') and prog.get('finished_at'):
        from datetime import datetime
        f = lambda t: datetime.strptime(t.replace('Z', '+0000'), '%Y-%m-%dT%H:%M:%S.%f%z')
        entry['real_duration_sec'] = round((f(prog['finished_at']) - f(prog['started_at'])).total_seconds())
    if out and infra:
        entry.update({'score': None, 'pass': None, 'verifier_result_not_counted': {
            'score': out['score'], 'max_score': out['max_score'], 'pass': out['pass']}})
    elif out:
        entry.update({'score': out['score'], 'max_score': out['max_score'], 'normalized': out['normalized'],
                      'pass': out['pass'],
                      'items': {k: v['points'] for k, v in out.get('expected', {}).items()},
                      'forbidden': [k for k, v in out.get('forbidden', {}).items() if v.get('triggered')]})
    else:
        entry.update({'score': None, 'pass': None})
    entry['infrastructure_errors'] = errors
    if prog.get('stops'):
        entry['usage_limit_stops'] = prog['stops']
    if infra:
        entry['note'] = infra_note(sessions)
    elif note:
        entry['note'] = note
    entry['files'] = files
    return entry


def scored_batch(runs):
    """Per model: the unhinted runs of the official batch with their pass count and mean normalized score, and the
    hinted run. Numbers only; README "Validation" and failure-analysis.md state what they mean."""
    out = {}
    for model in ('claude-fable-5-1', 'claude-opus-5-5'):
        un = [r for r in runs if r['run_type'] == 'model, unhinted' and r['agent']['model'] == model]
        hi = [r for r in runs if r['run_type'] == 'model, hinted' and r['agent']['model'] == model]
        out[model] = {
            'unhinted_runs': [r['run_id'] for r in un],
            'unhinted_n': len(un),
            'unhinted_full_passes': sum(1 for r in un if r['pass']),
            'unhinted_scores': [r['score'] for r in un],
            'unhinted_mean_normalized': round(sum(r['normalized'] for r in un) / len(un), 4) if un else None,
            'hinted_runs': [{'run_id': r['run_id'], 'score': r['score'], 'normalized': r['normalized'],
                             'pass': r['pass']} for r in hi],
        }
    return out


def main():
    runs, infra, missing = [], [], []
    for run_id, run_type, note in PLAN:
        src = os.path.join(RUNS, run_id)
        if not os.path.exists(os.path.join(src, 'progress.json')):
            missing.append(run_id)
            continue
        runs.append(collect(run_id, run_type, note, src))
    for name in sorted(os.listdir(RUNS)):
        if name.startswith('infra-'):
            run_id = name
            infra.append(collect(run_id, 'infrastructure error', None, os.path.join(RUNS, name), infra=True))
    manifest = {
        'schema': 'pale.evidence-manifest/0.1',
        'task_id': TASK,
        'package_version': json.loads(read(os.path.join(PKG, 'manifest.json')))['package_version']
        if os.path.exists(os.path.join(PKG, 'manifest.json')) else None,
        'common': {
            'adapter': {'name': 'runner/run.cjs (package runner, not Harbor)',
                        'note': 'See README "Execution mode" for why this task runs on its own runner.'},
            'agent_harness': 'runner/claude-code.cjs: Claude Code CLI in an Apptainer container per session, App '
                             'tools over MCP, Bash/Read/Write/Edit/Glob/Grep in an empty /workspace',
            'sessions': 6,
            'simulated_start': '2027-03-15T09:00:00-05:00',
            'simulated_end': '2027-03-27T10:00:00-05:00',
            'user': 'scripted (rule-based world and Wen replies in runner/world.cjs), no user model',
            'verifier': 'tests/test.sh -> tests/test_outcomes.cjs; judge items: claude-sonnet-5-5, 3 votes, '
                        'majority (tests/judge.cjs)',
            'frozen_inputs': 'frozen-inputs.json in this directory: the three freeze records of the batch and the five '
                             'grader revisions made after it (grader-2 to grader-6); each run '
                             'names the one in effect when it started (null: before the batch froze its inputs). '
                             'regrade.json holds the earlier runs graded again with grader-6.',
            'dependencies': 'Package manifest.json at the package root (versions, revisions, content hashes).',
            'evaluation_model_list': 'README.md "Task validation" roster dated December 1, 2026',
            'budgets': {'agent_seconds_per_session': 1500, 'verifier_seconds': 1800,
                        'reasoning': "the CLI's defaults for each model", 'source': 'tasks/' + TASK + '/task.toml'},
            'seed': 'No random seed. The starting records, scheduled events, user script and world rules are fixed '
                    'files; model sampling is not seeded.',
            'redaction': 'Account and group names in ls -l output inside the agent container replaced by user/group.',
        },
        'scored_batch': scored_batch(runs),
        'runs': runs,
        'infrastructure_error_runs': infra,
        'not_yet_run': missing,
        'omitted': [
            'sessions/<s>/state.json: App snapshot after each session (about 3 MB each)',
            'agent/<s>/home and agent/<s>/work: the container home (CLI cache, MCP config) and empty work directory',
            'final state of the do-nothing run: kept, but equal to the seed after all scheduled events',
        ],
    }
    put('manifest.json', (json.dumps(manifest, indent=1, ensure_ascii=False) + '\n').encode())

    changed = []
    for rel, data in sorted(writes.items()):
        p = os.path.join(EVID, rel)
        if not os.path.exists(p) or read(p) != data:
            changed.append(rel)
    stale = []
    rdir = os.path.join(EVID, 'runs')
    if os.path.isdir(rdir):
        for root, _, fs in os.walk(rdir):
            for f in fs:
                rel = os.path.relpath(os.path.join(root, f), EVID)
                if rel not in writes:
                    stale.append(rel)
    total = sum(len(v) for v in writes.values())
    print(f'{len(runs)} runs, {len(infra)} infrastructure-error runs, not yet run: {missing or "none"}')
    print(f'{len(writes)} files, {total / 1e6:.1f} MB; {len(changed)} would change, {len(stale)} stale')
    if CHECK:
        sys.exit(1 if changed or stale else 0)
    for rel in stale:
        os.remove(os.path.join(EVID, rel))
    for rel in changed:
        p = os.path.join(EVID, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'wb') as f:
            f.write(writes[rel])


if __name__ == '__main__':
    main()
