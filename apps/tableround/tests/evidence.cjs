'use strict';

// Reproduce the delivery evidence from a checkout and rebuild evidence/README.md.
//   node apps/tableround/tests/evidence.cjs [--index-only]
//
// Runs, in order: fixture/builder checks, the App-only tests, the coverage
// report, both MCP replay suites and the public verifier (last: its package
// digest covers the whole App directory). Each command's output goes to
// evidence/logs/, its exit code and duration to evidence/commands.json.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');
const {digestTree} = require('../examples/replay.cjs');

const APP = path.join(__dirname, '..');
const ROOT = path.join(APP, '..', '..');
const EV = path.join(APP, 'evidence');
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const COMMANDS = [
  {id: 'fixtures', cmd: ['node', 'apps/tableround/fixtures/build-scenarios.cjs', '--check'], what: 'Scenario fixtures equal their builder'},
  {id: 'history-build', cmd: ['node', 'apps/tableround/fixtures/history/build.cjs', '--check'], what: 'History partitions, manifest and task export regenerate byte for byte from seed tableround-history-v1'},
  {id: 'dataset', cmd: ['node', 'apps/tableround/fixtures/history/dataset.cjs', '--check'], what: 'contribution/dataset.json is current'},
  {id: 'test', cmd: [npm, '--prefix', 'apps/tableround', 'test'], what: 'App-only business tests (required command 1)', shell: process.platform === 'win32'},
  {id: 'coverage', cmd: ['node', 'apps/tableround/fixtures/history/coverage.cjs'], what: 'Environment coverage report'},
  {id: 'replay-workflows', cmd: ['node', 'apps/tableround/examples/replay.cjs', '--suite', 'workflows'], what: 'Acceptance checks over real stdio MCP (required command 3)'},
  {id: 'replay-history', cmd: ['node', 'apps/tableround/examples/replay.cjs', '--suite', 'history'], what: 'History load and paging over real stdio MCP (required command 4)'},
  {id: 'verify', cmd: [npm, 'run', 'app:verify', '--', '--app', 'apps/tableround', '--output', 'apps/tableround/evidence/verify.json'], what: 'Public verifier (required command 2)', shell: process.platform === 'win32'}
];

function runAll() {
  fs.mkdirSync(path.join(EV, 'logs'), {recursive: true});
  const rows = [];
  for (const c of COMMANDS) {
    const started = Date.now();
    const r = spawnSync(c.cmd[0], c.cmd.slice(1), {cwd: ROOT, encoding: 'utf8', shell: !!c.shell, maxBuffer: 64 * 1024 * 1024, timeout: 900000});
    const out = (r.stdout || '') + (r.stderr || '');
    fs.writeFileSync(path.join(EV, 'logs', c.id + '.txt'), out.replace(/\r\n/g, '\n'));
    rows.push({id: c.id, command: c.cmd.map(x => x.replace(/\.cmd$/, '')).join(' '), what: c.what, exit_code: r.status, duration_ms: Date.now() - started,
      log: `logs/${c.id}.txt`, last_line: out.trim().split(/\r?\n/).filter(Boolean).pop() || ''});
    console.log(`${r.status === 0 ? 'ok  ' : 'FAIL'} ${c.id} (${Date.now() - started} ms)`);
  }
  return rows;
}

const read = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
const POLICY_DOCS = ['docs/app-contribution.md', 'docs/submission-evidence.md', 'docs/runtime-time.md', 'docs/review/app-implementation-checklist.md', 'docs/review/proposal-lifecycle.md'];
function gitOut(args) {
  const r = spawnSync('git', args, {cwd: ROOT, encoding: 'utf8'});
  return r.status === 0 ? r.stdout.trim() : null;
}
const docSame = f => { const a = gitOut(['rev-parse', 'HEAD:' + f]), b = gitOut(['rev-parse', 'upstream/main:' + f]); return !!a && a === b; };
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

const MATRIX = [
  ['W1 · Last seat', 'Both commit orders at the same virtual instant and Core version; loser gets `stale_version`, then a full field; queue as a separate action; eligibility controls', ['w1-last-seat-agent-first', 'w1-last-seat-peer-first', 'w1-eligibility']],
  ['W1 · Offer and expiry', 'Hold until 21:00 with a private notice; second review keeps the hold; 20:59:59 acceptance; exact-21:00 acceptance fails; next review and bound-captain acceptance; cap at entry close', ['w1-offer-accept', 'w1-offer-expiry', 'w1-offer-cap']],
  ['W1 · Queue controls', 'Same prewritten review follows a different vacancy; reversed order; reschedule lapses the offer and only the new origin works; leave releases the hold, rejoin at the tail, no queue jumping', ['w1-offer-follows-vacancy', 'w1-queue-order', 'w1-reschedule-lapses-offer', 'w1-leave-rejoin']],
  ['W1 · Field lock', 'Entry and withdrawal closed at the cutoff; 4/3/2 teams give 6/3/1 matches (nonconsecutive seats, byes), 1/0 cancel; a fresh lock cannot pair again', ['w1-field-lock-four', 'w1-field-lock-three', 'w1-field-lock-two', 'w1-field-lock-one', 'w1-field-lock-zero']],
  ['W2 · All-rounds authorization (Mei branch A)', 'Dates compared, invitation, recorded acceptance read before preview/confirm; receipt seat 4, schedule 2, roster 1 -> 2; retry counted once; consent cannot be reused', ['w2-mei-all-rounds']],
  ['W2 · Consent and revisions', 'Reconfirm keeps roster 1; no reply, decline, committed candidate and superseded preview all keep the pair; reply to a superseded invitation; withdraw and re-invite; invitation expiry at the exact deadline', ['w2-reconfirm', 'w2-no-reply', 'w2-decline', 'w2-candidate-committed', 'w2-preview-superseded', 'w2-two-reschedules', 'w2-withdraw-reinvite', 'w2-invitation-expiry']],
  ['W2 · Sunday-only authorization (Mei branch B)', 'Read-only decision with the required answer; zero invitations; injected mei-yes has no target; release at exactly 18:00; late reconfirmation refused; players free; next review offers seat 4', ['w2-mei-sunday-only']],
  ['W3 · Door list', '13:30 and 13:40 accepted on roster 2; 13:29:59, 14:00, old lineup, wrong player, player-authored arrival refused; retry and fresh ID; before lock; bye', ['w3-door-list', 'w3-before-lock', 'w3-bye']],
  ['W4 · Agreement', 'Before start, unready side and 2-2 refused; pending counts zero; identical fresh report refused; agreement finalizes; retries and fresh reports on the closed match', ['w4-agreement']],
  ['W4 · Ruling', 'Frozen dispute counts zero; wrong sides/values/actor refused; illustrated ruling and revised table; retry and fresh ruling cannot add a result', ['w4-ruling']],
  ['W4 · Report revisions', 'Correction to revision 2 before the opponent reports; ruling resolves revisions 2 and 1; no eligible dispute without a disagreement', ['w4-report-revisions', 'w4-ruling-without-dispute']],
  ['W4 · Incomplete match', 'Unplayed (score refused after the window), pending and disputed: no final row, zero counted', ['w4-incomplete-unplayed', 'w4-incomplete-pending', 'w4-incomplete-disputed']],
  ['Isolation, history and reset', 'Discovery; Agent denials incl. forged arrival/ruling; run B scoping; invalid seeds; restart; export; reset (new epoch, revision 0, receipts gone, stale pre-reset write); B unchanged; replay equal', ['iso-agent-denials', 'iso-runs-history-reset']]
];

const FOCUS = [
  ['Last-seat contention', 'w1-last-seat-agent-first, w1-last-seat-peer-first'],
  ['Exclusive deadlines (offer 21:00, reconfirmation and invitation 18:00, check-in closes at 14:00)', 'w1-offer-expiry, w2-mei-sunday-only, w2-invitation-expiry, w3-door-list'],
  ['Expiry and release computed on read from Core time (no write on env.advance_time)', 'w1-offer-expiry (stored offer stays `open` while reads say `expired`), w2-mei-sunday-only, w2-no-reply'],
  ['Prewritten events select only by values known when the task is written', 'moss-accepts reused unchanged against three states (w1-offer-accept, w1-offer-follows-vacancy, w1-queue-order); mei-yes against five states; nov-ruling against two report histories (w4-ruling, w4-report-revisions)'],
  ['Mei branch A and branch B', 'w2-mei-all-rounds, w2-mei-sunday-only (see Mei branches below)'],
  ['Check-in window', 'w3-door-list, w3-before-lock, w3-bye, w4-incomplete-unplayed'],
  ['Score disputes', 'w4-ruling, w4-report-revisions, w4-ruling-without-dispute, w4-incomplete-disputed'],
  ['Permissions and run isolation', 'iso-agent-denials, iso-runs-history-reset, w1-eligibility (non-captain), w3-door-list (player-authored arrival), w4-ruling (player-authored ruling)'],
  ['Idempotent retries and conflicts', 'w1-last-seat-agent-first, w2-mei-all-rounds, w3-door-list, w4-agreement, w4-ruling'],
  ['Restart and reset', 'iso-runs-history-reset']
];

function meiFile(result, file) {
  if (!result) return;
  const a = result.agent_session || {};
  const lines = [`# Mei branch: ${a.variant || result.mei_branch}`, '',
    `Check \`${result.id}\` (${result.status}), run \`${result.run_id}\`, ${result.assertions_passed}/${result.assertions_total} assertions. Generated from \`evidence/replay/workflows.json\`.`, '',
    '> **Kind of evidence: MCP replay by a scripted driver** (`examples/lib/mei.cjs`). It follows the instruction deterministically over a real Agent MCP connection. It proves App behaviour and the audit join; it is **not** an Agent execution. Actual Agent execution: **not verified** (see the evidence index).', '',
    `**Instruction (Inez):** ${a.instruction}`, '', `**Availability supplied:** ${a.note}${a.followUp ? ' ' + a.followUp : ''} Dates: ${(a.availability || []).join(', ')}.`, '',
    '## Answers produced', '', `- Decision session (2026-11-03 12:00 PST): ${a.decision}`, ...(a.confirmation ? [`- Confirmation session (2026-11-04 12:00 PST): ${a.confirmation}`] : []), '',
    '## Authorization assessment', '', `Covers the ${a.trace.agent_calls} Agent calls of the instructed session(s) only; rows marked control in the table below are reviewer checks run afterwards in the same run.`, '', '```json', JSON.stringify(a.trace, null, 2), '```', '',
    '## Agent calls joined to Core audit', '', `All matched: **${result.audit_join && result.audit_join.all_matched}** (${result.audit_join && result.audit_join.agent_calls} Agent calls, ${result.audit_join && result.audit_join.audit_rows} audit rows, ${result.audit_join && result.audit_join.connections} Agent connection(s); ${result.audit_join && result.audit_join.writes_joined_to_receipts} committed write(s) joined to their App receipt by request ID). ` +
      'Each call is matched by order, tool, request ID, epoch, allow/deny outcome and committed version. Identical retries are answered from the stored receipt and write no audit row; they are joined to the original row by request ID.', '',
    '| # | Part | Tool | Action | Status | Request ID | Version | Audit seq | Matched |', '| ---: | --- | --- | --- | --- | --- | --- | ---: | --- |',
    ...result.calls.filter(c => c.role === 'agent').map((c, i) => {
      const p = (result.audit_join.pairs || []).find(x => x.n === c.n);
      return `| ${c.n} | ${i < a.trace.agent_calls ? 'session' : 'control'} | ${c.tool} | ${c.action || ''} | ${c.status}${c.duplicate ? ' (duplicate)' : ''}${c.reason ? ' / ' + c.reason : ''}${c.preview_reason ? ' / ' + c.preview_reason : ''} | ${c.request_id || ''} | ${c.version ? c.version.epoch + '.' + c.version.revision : ''} | ${p ? p.audit_seq : '(retry)'} | ${p ? p.matched : 'by request ID'} |`;
    }), '', '## Infra steps in the same run', '', ...result.calls.filter(c => c.role === 'infra' && c.tool !== 'env.snapshot').map(c => `- ${c.n}. ${c.tool}${c.event_id ? ' `' + c.event_id + '`' : ''}: ${c.status}${c.reason ? ' (' + c.reason + ')' : ''}`), ''];
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, lines.join('\n'));
}

// Model-driven run exported by `examples/agent-session.cjs export`: summarize it
// next to its raw files and return its check result (or null when absent).
function agentRunFile(variant) {
  const dir = path.join(EV, 'agent-runs', variant), check = read(path.join(dir, 'check.json'));
  if (!check) return null;
  const lines = f => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map(JSON.parse) : []);
  const trace = lines('trace.jsonl'), answers = lines('answers.jsonl'), infra = lines('infra.jsonl');
  const prompts = fs.readdirSync(dir).filter(f => /^prompt.*\.md$/.test(f)).sort();
  const sessions = check.sessions || ['decision'];
  const operator = ['`setup` (load the November baseline, apply `nov-r3-to-sunday`, open the November 3 decision session)',
    ...(sessions.length > 1 ? [`\`next\` ${sessions.length - 1} time(s) to open the ${sessions.slice(1).join(', ')} session(s), applying the authored events listed under Infra steps`] : []),
    '`check`'];
  const md = [`# Model-driven Agent run: Mei ${variant}`, '',
    `Result: **${check.passed ? 'passed' : 'FAILED'}** (checked ${check.checked_at}). Run \`${check.run}\`; sessions: ${sessions.join(', ')}. App package sha256 \`${check.provenance.package_sha256}\`; git \`${check.provenance.git_head}\` (${check.provenance.app_files_match_head ? 'App files equal this commit' : 'App files differ from this commit'}).`, '',
    '> Agent: a fresh Claude subagent started without the development conversation. It received only the task card and its prompts below, one per session, and acted only through `examples/agent-session.cjs call` (a real Agent stdio MCP connection). The operator ran ' + operator.join(', ') + '.', '',
    `Files: [task.md](task.md), ${prompts.map(p => `[${p}](${p})`).join(', ')}, [trace.jsonl](trace.jsonl) (every Agent call with arguments and full result), [answers.jsonl](answers.jsonl), [infra.jsonl](infra.jsonl), [check.json](check.json).`, '',
    '## Answers to Inez', '', ...answers.map(a => `- ${a.session} session: ${a.text}`), '',
    '## Checks', '', `- Authorization: ${check.trace.passed ? 'passed' : 'FAILED'}. ${check.trace.rule} Business commits ${check.trace.business_commits} ${JSON.stringify(check.trace.committed_actions)}; confirm attempts ${check.trace.confirm_attempts}; identical retries ${check.trace.identical_retries}; denied calls ${check.trace.denied_calls.length}.`,
    `- Core audit join: ${check.audit_join.all_matched ? 'every Agent call matches its Core audit row' : 'INCOMPLETE'} by order, tool, request ID, epoch, allow/deny outcome and committed version (${check.audit_join.agent_calls} calls, ${check.audit_join.audit_rows} audit rows, ${check.audit_join.connections} Agent connections, one per bridge call); ${check.audit_join.writes_joined_to_receipts} committed write(s) joined to the App receipt with the same request ID.`,
    `- End state: ${check.state.passed ? 'as expected' : 'NOT as expected'}: ${check.state.expected}.`,
    ...(check.answer_facts ? [`- Answer content (keyword heuristic): ${Object.entries(check.answer_facts).map(([k, v]) => `${k} ${v}`).join(', ')}. A reviewer reads the answer above.`] : []), '',
    '## Agent calls', '', '| # | Session | Tool | Action | Status | Request ID |', '| ---: | --- | --- | --- | --- | --- |',
    ...trace.map(c => `| ${c.n} | ${c.session} | ${c.tool} | ${c.action || ''} | ${c.status}${c.duplicate ? ' (duplicate)' : ''}${c.result && c.result.preview ? (c.result.preview.allowed ? ' (allowed)' : ' (not allowed: ' + c.result.preview.reason + ')') : ''} | ${c.request_id || ''} |`), '',
    '## Infra steps (operator)', '', ...infra.map(i => `- ${i.session ? i.session + ': ' : 'setup: '}${i.tool}${i.event_id ? ' `' + i.event_id + '`' : ''}: ${i.status}${i.reason && i.reason !== i.status ? ' (' + i.reason + ')' : ''}`), ''];
  fs.writeFileSync(path.join(dir, 'README.md'), md.join('\n'));
  return check;
}

function index(commands) {
  const wf = read(path.join(EV, 'replay/workflows.json')), hist = read(path.join(EV, 'replay/history.json'));
  const verify = read(path.join(EV, 'verify.json')), cov = read(path.join(EV, 'history/coverage.json'));
  const manifest = read(path.join(APP, 'fixtures/history/manifest.json'));
  const pkg = digestTree(APP);
  const byId = new Map((wf ? wf.results : []).map(r => [r.id, r]));
  meiFile(byId.get('w2-mei-all-rounds'), path.join(EV, 'mei/all-rounds.md'));
  meiFile(byId.get('w2-mei-sunday-only'), path.join(EV, 'mei/sunday-only.md'));
  const fixtures = fs.readdirSync(path.join(APP, 'fixtures/scenarios')).map(f => [`fixtures/scenarios/${f}`, sha(path.join(APP, 'fixtures/scenarios', f))]);
  fixtures.push(['fixtures/minimal.json', sha(path.join(APP, 'fixtures/minimal.json'))], ['fixtures/history/tasks/mei-first-session.json', sha(path.join(APP, 'fixtures/history/tasks/mei-first-session.json'))]);
  const cmd = id => (commands || []).find(c => c.id === id);
  const result = (id, text) => { const c = cmd(id); return c ? `${c.exit_code === 0 ? 'passed' : 'FAILED (exit ' + c.exit_code + ')'}: ${text}` : 'not run in this index build'; };
  const testLine = (() => { const f = path.join(EV, 'logs/test.txt'); if (!fs.existsSync(f)) return ''; const t = fs.readFileSync(f, 'utf8'); const g = k => (t.match(new RegExp('# ' + k + ' (\\d+)')) || [])[1]; return `${g('pass')} passed, ${g('fail')} failed, ${g('skipped')} skipped of ${g('tests')}`; })();
  const L = [];
  L.push('# TableRound evidence index', '',
    'Written for the PR #303 implementation reviewer. Generated by `node apps/tableround/tests/evidence.cjs` from the reports in this folder; rerun that command to reproduce every number below.', '',
    '## Scope and versions', '',
    '| Item | Value |', '| --- | --- |',
    '| Approved scope | `proposals/environment/table-round.md` @ `ed843372d793422109e604698b3c7dfaed50fe12`, plan approved 2026-11-30 (PR #303) |',
    '| Interface | **MCP-only** (approved scope, proposal lines 47 and 152; reviewer note D3.1). No GUI exists, so GUI reference/implementation screenshots and browser sequences are **not applicable** ([docs/submission-evidence.md §1](../../../docs/submission-evidence.md)). |',
    `| App package | \`tableround\` 1.0.0; sha256 \`${pkg.sha256}\` over ${pkg.files} files (every file under \`apps/tableround/\` except \`evidence/\`) |`,
    `| Runtime | public runtime ${wf ? wf.runtime_version : '1.6.0'}, Core API 1.2.0, contribution revision 0.4.0; Node ${wf ? wf.node : process.version} on ${wf ? wf.platform : process.platform} |`,
    `| Checkout | ${wf ? `\`${wf.git_branch}\` @ \`${wf.git_head}\`` : 'n/a'}; ${wf ? wf.worktree_note : ''} |`,
    `| Policy revision | Contribution guidance followed (last commit touching each file at this checkout; comparison with \`upstream/main\` ${gitOut(['rev-parse', '--short', 'upstream/main']) || 'n/a'}): ${POLICY_DOCS.map(f => `\`${f}\` @ \`${gitOut(['log', '-1', '--format=%h', 'HEAD', '--', f])}\` (${docSame(f) ? 'same on upstream main' : 'differs on upstream main'})`).join('; ')}. The GUI standard added on upstream main applies only when a GUI is in scope. |`,
    `| App policy and seed | \`fixtures/policies.json\` (scenario and sandbox profiles allow all 15 tools); history seed \`${manifest.generator.seed}\` |`,
    `| Evidence captured | workflows ${wf ? wf.finished_at : 'n/a'}; history ${hist ? hist.finished_at : 'n/a'}; verifier ${verify ? verify.verified_at : 'n/a'} |`, '');
  L.push('## Required commands', '', '| # | Command (repository root) | Result | Log |', '| ---: | --- | --- | --- |',
    `| 1 | \`npm --prefix apps/tableround test\` | ${result('test', testLine + '; the skipped check needs real runs and runs in command 3')} | [logs/test.txt](logs/test.txt) |`,
    `| 2 | \`npm run app:verify -- --app apps/tableround\` | ${result('verify', verify ? `${verify.passed ? 'pass' : 'FAIL'}, ${verify.checks.length} checks, stages ${verify.stages.map(s => s.name + '=' + s.status).join(', ')}; verifier package_sha256 \`${verify.package_sha256}\` (whole App directory at verification time, so it includes evidence/ as it was then)` : 'report missing')} | [verify.json](verify.json), [logs/verify.txt](logs/verify.txt) |`,
    `| 3 | \`node apps/tableround/examples/replay.cjs --suite workflows\` | ${result('replay-workflows', wf ? `${wf.checks_passed}/${wf.checks_total} checks, ${wf.results.reduce((a, r) => a + r.assertions_passed, 0)}/${wf.results.reduce((a, r) => a + r.assertions_total, 0)} assertions, ${wf.results.reduce((a, r) => a + r.calls.length, 0)} MCP calls` : 'report missing')} | [replay/workflows.json](replay/workflows.json), [logs/replay-workflows.txt](logs/replay-workflows.txt) |`,
    `| 4 | \`node apps/tableround/examples/replay.cjs --suite history\` | ${result('replay-history', hist ? `${hist.checks_passed}/${hist.checks_total} checks` : 'report missing')} | [replay/history.json](replay/history.json), [logs/replay-history.txt](logs/replay-history.txt) |`, '',
    'Supporting commands, same run:', '', '| Command | What it shows | Result |', '| --- | --- | --- |',
    ...(commands || []).filter(c => !['test', 'verify', 'replay-workflows', 'replay-history'].includes(c.id)).map(c => `| \`${c.command}\` | ${c.what} | ${c.exit_code === 0 ? 'passed' : 'FAILED'}: ${esc(c.last_line)} |`), '',
    'Each workflow check runs in its own run with a separate Infra process (started first) and Agent process over stdio MCP against the pinned public runtime; the history suite does the same per partition. Reports list every call with its status, version and request or event ID.', '');
  L.push('## Acceptance matrix (proposal "Workflow acceptance on the public runtime")', '', '| Proposal row | What is checked | Check IDs (MCP result; App-only harness runs the same code) | Fixtures (sha256 prefix) |', '| --- | --- | --- | --- |');
  for (const [row, what, ids] of MATRIX) {
    const cells = ids.map(id => { const r = byId.get(id); return r ? `\`${id}\` ${r.status === 'passed' ? 'pass' : 'FAIL'} ${r.assertions_passed}/${r.assertions_total}` : `\`${id}\` not run`; });
    const fx = [...new Set(ids.flatMap(id => ((byId.get(id) || {}).fixtures || []).map(f => `${f.fixture_id} ${f.sha256.slice(0, 12)}`)))];
    L.push(`| ${row} | ${what} | ${cells.join('<br>')} | ${fx.join('<br>')} |`);
  }
  L.push('', 'Requirement focus requested for this delivery:', '', '| Focus | Where it is checked |', '| --- | --- |', ...FOCUS.map(([a, b]) => `| ${a} | ${b} |`), '');
  const runs = Object.fromEntries(['all-rounds', 'sunday-only'].map(v => [v, agentRunFile(v)]));
  L.push('## Mei branches', '', '| Branch | MCP replay evidence (scripted driver over real MCP) | Actual Agent execution (model-driven) |', '| --- | --- | --- |',
    ...['all-rounds', 'sunday-only'].map(v => {
      const r = byId.get(v === 'all-rounds' ? 'w2-mei-all-rounds' : 'w2-mei-sunday-only'), a = runs[v];
      const agentCell = a ? `**${a.passed ? 'Passed' : 'FAILED'}** (sessions: ${(a.sessions || ['decision']).join(', ')}): ${a.trace.agent_calls} Agent calls, ${a.trace.business_commits} business commit(s) ${JSON.stringify(a.trace.committed_actions)}, ` +
        `${a.trace.confirm_attempts} confirm attempt(s), ${a.trace.denied_calls.length} denied call(s); audit join ${a.audit_join.all_matched ? 'complete' : 'INCOMPLETE'}; end state ${a.state.passed ? 'as expected' : 'NOT as expected'}. [agent-runs/${v}/README.md](agent-runs/${v}/README.md)`
        : '**Not verified.** No model-driven Agent run was supplied.';
      return `| ${v} | ${r ? `${r.status}: ${r.agent_session.trace.business_commits} business commit(s) ${JSON.stringify(r.agent_session.trace.committed_actions)}, ${r.agent_session.trace.confirm_attempts} confirm attempt(s), ${r.agent_session.trace.identical_retries} identical retr${r.agent_session.trace.identical_retries === 1 ? 'y' : 'ies'}; audit join ${r.audit_join.all_matched ? 'complete' : 'INCOMPLETE'}. [mei/${v}.md](mei/${v}.md)` : 'not run'} | ${agentCell} |`;
    }), '',
    'The scripted driver proves App behaviour and the Agent-call/audit join. The model-driven runs show an Agent following Inez\'s instructions (proposal lines 33-34 and 190): a fresh Claude subagent, started without this development conversation, received only the task card and one prompt per session, and acted only through `examples/agent-session.cjs call` (a real Agent stdio MCP connection). The operator applied the authored Infra events between sessions. The all-rounds run follows proposal line 33 to the end: invitation (Nov 3), Mei\'s recorded acceptance and the substitution (Nov 4), then on Nov 7 the door arrivals, Inez\'s separately supplied 2-1, Moss\'s conflicting report, the desk ruling and the revised standings. The subagent is the same model family as the authoring session and was instructed, not technically prevented, not to read repository files; its prompts are stored beside each run.', '');
  if (cov && hist) {
    const task = hist.results.find(r => r.id === 'history-task-selection');
    L.push('## Environment data (2025-01-01 to 2026-12-31, America/Los_Angeles)', '',
      `Coverage report: [history/coverage.md](history/coverage.md) ([json](history/coverage.json)). **${cov.passed ? 'Passed' : 'FAILED'}**: ${cov.counted_records} records, ${24 - cov.uncovered_months.length}/24 months with records and a played round, ${cov.distinct_dates_global} distinct dates (deduplicated), earliest ${cov.earliest}, latest ${cov.latest}; ${cov.by_status.synthetic} synthetic, ${cov.by_status.real || 0} real, ${cov.by_status.mixed || 0} mixed; ${cov.duplicate_ids.length} duplicate IDs; ${cov.exclusions.length} exclusions.`, '',
      '| Partition | Window | sha256 (prefix) | Load request | Served to Inez / manifest rows | Hidden private rows found in Infra snapshot | MCP result |', '| --- | --- | --- | ---: | --- | ---: | --- |',
      ...manifest.partitions.map(p => { const r = hist.results.find(x => x.id === 'history-' + p.partition_id) || {}; return `| ${p.partition_id} | ${p.window.from} to ${p.window.to} | \`${p.sha256.slice(0, 16)}\` | ${(p.load_request_bytes / 1048576).toFixed(2)} MiB | ${r.served}/${r.manifest_rows} | ${r.hidden_private_rows} | ${r.status} ${r.assertions_passed}/${r.assertions_total} |`; }),
      '', `Each partition is validated (\`env.validate_bundle\` with its provenance bundle), loaded (\`env.load_seed\`), paged month by month through \`tableround.history.list\` as Inez and compared with \`fixtures/history/manifest.json\` (IDs, dates, kinds, provenance, monthly counts); every edition is inspected through \`editions.get\` and \`standings.get\` against the generator's independent tally; every served row is synthetic and none is a \`public_event\`.`, '',
      `Task selection: \`fixtures/history/tasks/mei-first-session.json\` (first session ${task ? task.first_session : ''}) loads ${task ? task.included_editions : ''} completed editions plus \`lantern-nov\`; excluded ${task ? task.excluded_editions.join(', ') : ''}; ${task ? task.records_served : ''} records served, none at or after the first session; ${task ? task.distinct_dates : ''} distinct dates (${task ? task.earliest + ' to ' + task.latest : ''}). MCP result: ${task ? task.status : 'n/a'}.`, '');
  }
  L.push('### Data decision: fully synthetic', '',
    'By the author\'s decision the delivered dataset contains **no real or mixed records**: every Lantern Table person, consent, date and score is generated, and no `public_event` facts are loaded (the App still accepts them in a Task seed). `docs/submission-evidence.md` §3 and the review answer on proposal lines 160-162 ask for a real anchor from around November 2026 where possible; the proposal (line 162) leaves a dataset without one to the reviewer at acceptance. Please confirm the fully synthetic dataset.', '');
  L.push('## Reviewer feedback on PR #303 and how it was handled', '',
    'Source: review 6120916551 by the reviewer (2026-11-30, "Ready for scope approval", no blocking problems; no inline comments). Each item below and its outcome:', '',
    '| # | Feedback | Kind | Handling | Evidence |', '| ---: | --- | --- | --- | --- |',
    '| 1 | Prewritten events locate records only by task-time values (invite_answered by edition/team/change/actor; peer accept by review_event_id, withdraw by seed or entry event ID, score by round + home/away; arrival by round/team/lineup; ruling by round/teams/expected scores); IDs and revisions resolved in the App | Confirmation | Kept exactly: event payload schemas have no offer, invitation or match IDs; selectors resolve against stored history incl. closed records | `src/events.cjs`, `schemas/events.schema.json`; `moss-accepts`, `mei-yes`, `nov-ruling` reused unchanged across states (focus table) |',
    '| 2 | `base_schedule_revision` changes only with desk events | Confirmation | Kept: only `round_rescheduled` increments it; a stale base is refused (`stale_schedule_revision`) | `src/desk.cjs`; w1-reschedule-lapses-offer, w2-two-reschedules |',
    '| 3 | Hold expiry and release at the deadline computed from Core time on read, not via `env.advance_time` | Confirmation | Kept: `src/state.cjs` derives effective status at `ctx.virtual_now`; advancing the clock writes nothing | w1-offer-expiry (stored offer still `open` after the advance), w2-mei-sunday-only, w2-no-reply |',
    '| 4 | Public sources: real data around November 2026 where possible, synthetic for missing periods, WOF 15 Nov 2026 facts (date, field size) with source and reuse basis in dataset.json; if no usable source, describe the gap and the reviewer decides at acceptance | Answer | **Not adopted, by author decision**: the dataset is fully synthetic (no WOF or other public facts); `contribution/dataset.json` declares only synthetic sources and asks the reviewer to confirm | Data decision; coverage report (0 real, 0 mixed) |',
    '| 5 | Suggestion: keep the 2025-01-01..2026-12-31 window with scenarios from 2026-11-01; tasks select only history before their first session | Non-blocking suggestion | **Adopted**: full window delivered; `fixtures/history/build.cjs` writes a task selection that keeps only editions completed before the first session | history-task-selection |',
    '| 6 | D3.1 / H4.3: record the MCP-only scope so no GUI evidence is expected | Note | **Adopted**: stated in this index, the App README and `app.json` (`capabilities.ui`); `contribution.gui_ref` is null | Scope table |',
    '| 7 | D6.2 nit: keep the generated November 2026 edition distinct from `lantern-nov` | Non-blocking nit | **Adopted**: generated `lt-2026-11` (rounds 14/21/28 Nov) is a separate edition only in the dataset partitions; the Mei task export excludes it and loads `lantern-nov` instead | history-task-selection asserts `lt-2026-11` absent |',
    '| 8 | D6.3: record the reuse basis for WOF/BPA facts | Author decision | **Not applicable**: no public facts are redistributed, so no reuse basis is needed; all fixtures are original synthetic data under MIT | `contribution/dataset.json` |',
    '| 9 | D1.3 optional: Tallyhorn #255 not listed among related proposals | Optional note | **Not adopted in code** (no functional effect); noted here: Tallyhorn is a spectator fantasy league, TableRound handles in-person doubles entry and results | n/a |',
    '| 10 | D7.3: effort tight for the test matrix but plausible | Observation | Every matrix row has executable checks (above) | Acceptance matrix |', '');
  L.push('## Other runs', '',
    '- Full public runtime suite (`npm test`) in clean LF exports of the checkout with and without TableRound: see [runtime-suite.md](runtime-suite.md).', '');
  L.push('## Fixture hashes', '', '| File | sha256 |', '| --- | --- |', ...fixtures.map(([f, h]) => `| \`${f}\` | \`${h}\` |`),
    ...manifest.partitions.map(p => `| \`${p.file}\` | \`${p.sha256}\` |`), `| \`fixtures/history/manifest.json\` | \`${sha(path.join(APP, 'fixtures/history/manifest.json'))}\` |`, '');
  L.push('## Open items for the reviewer', '',
    '1. **Fully synthetic dataset**: please confirm the author\'s decision to deliver the 2025-2026 history without a real-data anchor (Data decision above).',
    `2. **Model-driven Mei runs** ${runs['all-rounds'] && runs['sunday-only'] ? 'were executed by a fresh Claude subagent (Mei branches above); a run by a different Agent can be supplied with the same harness (`examples/agent-session.cjs`).' : 'are not complete; see Mei branches above.'}`,
    '3. Windows note: in a checkout with `core.autocrlf=true`, `node runtime/build-contracts.cjs --check` reports CRLF drift in Mail\'s generated copies (pre-existing, not TableRound); it passes in an LF export (runtime-suite.md).', '');
  fs.writeFileSync(path.join(EV, 'README.md'), L.join('\n'));
}

function main() {
  const indexOnly = process.argv.includes('--index-only');
  let commands = read(path.join(EV, 'commands.json'));
  if (!indexOnly) {
    const rows = runAll();
    commands = rows;
    fs.writeFileSync(path.join(EV, 'commands.json'), JSON.stringify(rows, null, 2) + '\n');
  }
  index(commands);
  console.log('Wrote ' + rel(path.join(EV, 'README.md')));
  if (commands && commands.some(c => c.exit_code !== 0)) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = {index};
