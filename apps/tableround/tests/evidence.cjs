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
const {skillFlags} = require('./gui-evidence.cjs');

const APP = path.join(__dirname, '..');
const ROOT = path.join(APP, '..', '..');
const EV = path.join(APP, 'evidence');
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const COMMANDS = [
  {id: 'fixtures', cmd: ['node', 'apps/tableround/fixtures/build-scenarios.cjs', '--check'], what: 'Scenario fixtures equal their builder'},
  {id: 'history-build', cmd: ['node', 'apps/tableround/fixtures/history/build.cjs', '--check'], what: 'History partitions, manifest and task export regenerate byte for byte from seed tableround-history-v2'},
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
const POLICY_DOCS = ['docs/app-contribution.md', 'docs/submission-evidence.md', 'docs/gui-standard.md', 'docs/runtime-time.md', 'docs/review/app-implementation-checklist.md', 'docs/review/proposal-lifecycle.md'];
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
  ['W1 · Queue controls', 'Same prewritten review follows a different vacancy; reversed order; reschedule lapses the offer and only the new origin works; leave releases the hold, rejoin at the tail, no queue jumping; `team.get` standing names the latest entry (a waitlist exit after a withdrawal; a withdrawal after an accepted offer; the later of two that ended at one shop time); `history.list` and `notices.list` keep records of one shop time in commit order, across pages and kinds', ['w1-offer-follows-vacancy', 'w1-queue-order', 'w1-reschedule-lapses-offer', 'w1-leave-rejoin', 'w1-standing-after-waitlist', 'w1-standing-after-accepted-offer', 'w1-standing-same-time', 'w1-history-same-time', 'w1-history-same-time-kinds']],
  ['W1 · Field lock', 'Entry and withdrawal closed at the cutoff; 4/3/2 teams give 6/3/1 matches (nonconsecutive seats, byes), 1/0 cancel; a fresh lock cannot pair again; after a cancellation every read says so for the team that still held a seat and for a waiting team, the entry and receipts stay, and no action is possible', ['w1-field-lock-four', 'w1-field-lock-three', 'w1-field-lock-two', 'w1-field-lock-one', 'w1-field-lock-zero', 'w1-cancelled-league', 'w1-cancelled-waitlist']],
  ['W2 · All-rounds authorization (Mei branch A)', 'Dates compared, invitation, recorded acceptance read before preview/confirm; receipt seat 4, schedule 2, roster 1 -> 2; retry counted once; consent cannot be reused', ['w2-mei-all-rounds']],
  ['W2 · Consent and revisions', 'Reconfirm keeps roster 1; no reply, decline, committed candidate and superseded preview all keep the pair; reply to a superseded invitation; withdraw and re-invite; invitation expiry at the exact deadline; the team withdraws its pending seat without reconfirming', ['w2-reconfirm', 'w2-no-reply', 'w2-decline', 'w2-candidate-committed', 'w2-preview-superseded', 'w2-two-reschedules', 'w2-withdraw-reinvite', 'w2-invitation-expiry', 'w2-withdraw-pending']],
  ['W2 · Sunday-only authorization (Mei branch B)', 'Read-only decision with the required answer; zero invitations; injected mei-yes has no target; release at exactly 18:00; late reconfirmation refused; players free; next review offers seat 4', ['w2-mei-sunday-only']],
  ['W3 · Door list', '13:30 and 13:40 accepted on roster 2; 13:29:59, 14:00, old lineup, wrong player, player-authored arrival refused; retry and fresh ID; before lock; a round without a match says why: bye, two teams that meet only in round one, a team outside the field', ['w3-door-list', 'w3-before-lock', 'w3-bye', 'w3-two-teams', 'w3-not-in-field']],
  ['W4 · Agreement', 'Before start, unready side and 2-2 refused; pending counts zero; identical fresh report refused; agreement finalizes; retries and fresh reports on the closed match; the opponent reporting first leaves reporting open for the captain\'s first report; `editions.get` says whether the captain\'s report is the missing one', ['w4-agreement', 'w4-opponent-first-agreement', 'w4-missing-report']],
  ['W4 · Ruling', 'Frozen dispute counts zero; wrong sides/values/actor refused; illustrated ruling and revised table; retry and fresh ruling cannot add a result; the opponent reporting first, then a different first report', ['w4-ruling', 'w4-opponent-first-dispute']],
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
  ['Score disputes', 'w4-ruling, w4-opponent-first-dispute, w4-report-revisions, w4-ruling-without-dispute, w4-incomplete-disputed'],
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

// ---------------------------------------------------------------- GUI evidence (added after plan approval)

// Why each TableRound page differs from its start.gg original (shown beside the pair with the worst structure rows).
const PAIR_NOTES = {
  leagues: 'State: TableRound lists **Past** leagues; the synthetic shop has one league open at a time, so its Upcoming list has a single card, while start.gg lists many upcoming tournaments. Same search band, filter chips and result cards, each with the league\'s photograph where start.gg shows the tournament\'s picture.',
  'league-home': 'start.gg shows the organizer\'s free-text description with large pictures; TableRound shows the same banner, profile, dates and venue, then structured sections (schedule, seats left, teams, venue, organizer, rules).',
  register: "start.gg's step 1 is Pass Selection (competitor or spectator, with prices) under a \"Log in\" notice; TableRound's step 1 is Team & partner under a notice naming the signed-in captain (no fees: out of scope). Both keep the three numbered steps on the left and the summary card on the right, where TableRound shows seats left in place of start.gg's cart total.",
  'event-overview': "The bracket card is a round robin (3 rounds, 4 entrants, each pair meets once) with its three round dates, in place of start.gg's double-elimination bracket; summary, Register/My team button, registration close and team list are where start.gg puts them.",
  teams: 'Four seats (one league table) instead of 22 teams; each team shows a letter avatar, as start.gg does for an entrant without a picture.',
  bracket: 'A 4 x 4 grid (four teams) instead of start.gg\'s 5 x 5 pool; the pool table below has the same columns.',
  standings: 'Four rows from official results only, with letter avatars; start.gg lists 22 entrants.',
  matches: 'A four-team league has six matches; start.gg\'s first page shows 15 of 65. With six rows the sidebar\'s text weighs more in "content starts at", and TableRound splits a match row into cells (round, teams, games, status) where start.gg draws one block per set.'
};

function worstRows(text, name) {
  const block = (text.split(/\n(?=\S)/).find(b => b.startsWith(name + ' ')) || '').split('\n');
  return block.map(line => line.match(/^\s{3}(\S.*?)\s{2,}(\S+)\s+(\S+)\s+(\d+)%/)).filter(Boolean)
    .map(m => ({fact: m[1].trim(), candidate: m[2], reference: m[3], agree: Number(m[4])})).filter(r => r.agree < 70)
    .sort((a, b) => a.agree - b.agree).slice(0, 3);
}

function stepLinks(steps, names) {
  const found = names.flatMap(name => steps.filter(s => s.name === name));
  return found.length ? found.map(s => `[${s.n}](browser/${s.screenshot})`).join(', ') : 'none';
}

function browserReadme(w) {
  const runs = new Map(w.runs.map(r => [r.run, r]));
  const md = ['# TableRound browser walkthrough', '',
    `Generated from [walkthrough.json](walkthrough.json) by \`node apps/tableround/tests/evidence.cjs --index-only\`; produced by \`node apps/tableround/tests/browser.cjs\`. Result: **${w.passed ? 'passed' : 'FAILED'}**, captured ${w.captured_at}.`, '',
    `App ${w.app_version}, ${w.revision.state === 'committed' ? 'commit `' + w.revision.commit + '`' : w.revision.state === 'uncommitted' ? 'uncommitted working tree on `' + w.revision.parent + '`' : 'no git'}; package sha256 \`${w.package.sha256}\` (${w.package.files} files, all but \`evidence/\`). Host ${w.host}, runtime ${w.runtime_version}. ${w.browser} through Playwright ${w.playwright}, viewport ${w.viewport.width}x${w.viewport.height}, locale ${w.locale}, time zone ${w.timezone}. Node ${w.node} on ${w.os}.`, '',
    'Each run starts the Host on a fresh run and loads its seed through a separate Infra MCP connection; the desk and other captains act only as Infra events (listed under each step that used them). After each write, a separate Agent MCP connection reads the same run back ("MCP read-back").', '',
    '## Runs', '', '| Run | Seed | Account | Shop time at start |', '| --- | --- | --- | --- |',
    ...w.runs.map(r => `| \`${r.run}\` | \`${r.seed}\` (sha256 \`${String(r.seed_sha256).slice(0, 12)}\`) | ${r.account} | ${r.virtual_now} |`), '',
    '## Ordered steps', '',
    '| # | Workflow | Kind | Page | Action | Expected | Checked on the page | Core version | MCP read-back | Screenshot |', '| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...w.steps.map(s => `| ${s.n} | ${s.workflow} | ${s.kind} | \`${s.url}\` | ${esc(s.action)} | ${esc(s.expected)} | ${(s.checked_text || []).map(t => '"' + esc(t) + '"').join('; ')} | ${s.version ? s.version.epoch + '.' + s.version.revision : ''} | ${s.mcp ? '`' + esc(JSON.stringify(s.mcp)) + '`' : ''} | [${s.screenshot}](${s.screenshot}) |`), '',
    '## Infra events applied', '', '| Run | Event | At | Operation | Result | Core version |', '| --- | --- | --- | --- | --- | --- |',
    ...w.infra.map(e => `| \`${e.run}\` | \`${e.event_id || e.operation}\` | ${e.at || ''} | ${e.operation} | ${e.status}${e.reason ? ' (' + esc(e.reason) + ')' : ''} | ${e.version ? e.version.epoch + '.' + e.version.revision : ''} |`), '',
    '## Reload, back/forward and direct visit', '', '| Run | Route | Heading | Reload | Back | Forward | Direct visit |', '| --- | --- | --- | --- | --- | --- | --- |',
    ...w.navigation.map(n => `| \`${n.run}\` | \`${n.route}\` | ${esc(n.heading)} | ${n.reload} | ${n.back_to_previous ?? 'n/a (first)'} | ${n.forward} | ${n.direct} |`), '',
    '## Controls', '', 'Every link on each route is opened (internal links lead to a real page; file links download); every disabled control must say why. Buttons are clicked in the steps; the button ledger below checks that none is left out.', '',
    '| Run | Route | Controls | Links | Buttons | Fields | Disabled (reason) |', '| --- | --- | ---: | ---: | ---: | ---: | --- |',
    ...w.controls.map(c => `| \`${c.run}\` | \`${c.route}\` | ${c.total} | ${c.links} | ${c.buttons} | ${c.fields} | ${(c.disabled || []).map(d => esc(typeof d === 'string' ? d : (d.label || '') + (d.reason ? ' (' + d.reason + ')' : ''))).join('; ') || '-'} |`), '',
    '## Pictures and wording', '',
    'On every audited route, and on the first four pages of run A (last seat), the walkthrough checks that each picture is a photograph credited in `gui/media/photos/credits.json` that loaded, and that neither the page text nor the page description presents the shop as fictional, simulated or drawn. Each slot where start.gg shows a tournament\'s or an event\'s picture must be there and hold such a photograph, shown at least 24 px each way and cropped to fill the slot (`object-fit: cover`), never stretched (`tests/gui-evidence.cjs` `pictureSlots`): every league card; the banner, profile picture and Doubles event card of League Home; the Doubles overview summary; Register\'s entry summary; the side panel and the rail on every page with the side panel. On a league\'s pages every slot shows that league\'s photograph, no photograph repeats on a list page, and no letter tile is left. People, teams and the organizer keep their letter avatars, as start.gg shows initials for them when they have no picture.', '',
    '| Run | Route | Photographs | League and event picture slots (photograph, shown size in px) | Letter avatars | Environment wording |', '| --- | --- | --- | --- | --- | --- |',
    ...(w.pictures || []).map(p => `| \`${p.run}\` | \`${p.route}\` | ${p.photographs.map(s => '`' + s.replace('/media/photos/', '') + '`').join(', ') || '-'} | ${(p.picture_slots || []).map(x => x.slot + ': `' + x.photo + '` ' + x.shown).join('; ') || '-'} | ${(p.letter_avatars || []).map(esc).join(', ') || '-'} | ${p.environment_wording ? 'FOUND' : 'none'} |`), '',
    '## One photograph per league', '',
    `Every card of the current and past league lists, page by page, in runs \`tableround-w2-w4-mei\` (this November) and \`tableround-history\` (the two-year history), against the pages of its league: the card\'s photograph is the only one in every league and event picture slot of that league\'s League Home, Doubles overview and Register pages (each slot checked as above). ${(w.league_pictures || []).length} leagues, ${new Set((w.league_pictures || []).map(l => l.photo)).size} photographs.`, '',
    '| Run | League | List page | Photograph | Slots checked on its pages |', '| --- | --- | --- | --- | --- |',
    ...(w.league_pictures || []).map(l => `| \`${l.run}\` | ${esc(l.title)} | \`${l.list}\` | \`${l.photo}\` | ${Object.entries(l.slots).map(([k, v]) => '`' + k + '` ' + v.join(', ')).join('; ')} |`), '',
    '## Button ledger', '',
    `Every button shown in a step screenshot or on an audited route, by route pattern and label, with the number of real clicks on it during the walkthrough (recorded in the page by a capture-phase click listener, whichever step made the click). The walkthrough fails if an enabled button was shown but never clicked. ${(w.buttons || []).length} buttons, ${(w.buttons || []).filter(b => b.clicks > 0).length} clicked at least once; ${(w.buttons || []).filter(b => b.enabled_seen > 0 && !b.clicks).length} shown and never clicked.`, '',
    '| Route | Button | First shown | Times shown (enabled) | Clicks |', '| --- | --- | --- | ---: | ---: |',
    ...(w.buttons || []).map(b => `| \`${b.route}\` | ${esc(b.label)} | ${b.first_seen ? esc(b.first_seen) : 'not in a screenshot (clicked on the way to a step)'} | ${b.seen} (${b.enabled_seen}) | ${b.clicks} |`), '',
    '## Host boundary checks', '', '| Check | HTTP status | Result |', '| --- | ---: | --- |',
    ...w.host_checks.map(c => `| ${esc(c.check)} | ${c.status} | ${c.error ? esc(c.error) : c.leaked === false ? (c.app_page ? 'served the App page (SPA fallback), no file content' : 'not served') : ''} |`), '',
    '## Console and network', '',
    `Console errors or warnings: ${w.console.length}. Page errors: ${w.page_errors.length}. Failed requests or HTTP errors: ${w.failed_requests.length}. ` +
      `Requests aborted by a navigation (the page left before a read finished; not failures): ${w.aborted_on_navigation.length}. ` +
      `Expected errors from the deliberate Host boundary probes: ${w.probe_console.length} console, ${w.probe_responses.length} responses. ` +
      `Deliberately injected failures (the cut connections of steps ${w.steps.filter(s => s.kind === 'interrupted').map(s => '"' + s.name + '"').join(' and ')}): ${w.injected_failures.length}.`, ''];
  fs.writeFileSync(path.join(EV, 'browser/README.md'), md.join('\n'));
  void runs;
}

// Phone, tablet and desktop windows (tests/responsive.cjs): one row per page state or dialog, the page width in each
// window, and the 390x844 phone screenshot.
function mobileReadme(r) {
  const vps = r.viewports.map(v => v.id);
  const commit = r.revision.state === 'committed' ? 'commit `' + r.revision.commit + '`' : r.revision.state === 'uncommitted' ? 'uncommitted working tree on `' + r.revision.parent + '`' : 'no git';
  const cell = (m, vp) => m ? (m.ok ? String(m.scroll_width) : '**' + m.scroll_width + ' FAIL**') : '-';
  const rows = [...r.pages.map(p => ({...p, what: '`' + p.route + '`' + (p.view ? ' (' + p.view + ')' : '')})), ...r.dialogs.map(d => ({...d, what: 'dialog **' + d.dialog + '** on `' + d.route + '`'}))];
  const md = ['# TableRound on phones, tablets and desktops', '',
    `Generated from [responsive.json](responsive.json) by \`node apps/tableround/tests/evidence.cjs --index-only\`; produced by \`node apps/tableround/tests/responsive.cjs\`. Result: **${r.passed ? 'passed' : 'FAILED'}**, captured ${r.captured_at}.`, '',
    `App ${r.app_version}, ${commit}; package sha256 \`${r.package.sha256}\` (${r.package.files} files, all but \`evidence/\`). Host ${r.host}, runtime ${r.runtime_version}. ${r.browser} through Playwright ${r.playwright}; ${r.locale}, time zone ${r.timezone}. Node ${r.node} on ${r.os}.`, '',
    'Each run starts the Host on a fresh sandbox run and loads its seed through a separate Infra MCP connection; the desk and other captains act only through Infra events, and every write below was made by tapping the page\'s own controls in the 390x844 phone window. In each state every page and review dialog is opened in eight windows: ' +
      r.viewports.map(v => '`' + v.id + '`' + (v.mobile ? ' (phone: touch, meta viewport)' : v.id.endsWith('window') ? ' (desktop window at phone width, the reviewer\'s check)' : '')).join(', ') + '.', '',
    'Checked in the page, in every window: the document is not wider than the window (no sideways page scroll); every visible element and every line of text lies inside the window, except inside the round-robin grid (`' + r.scrollers.join('`, `') + '`), which scrolls inside its own box and itself fits; no other box scrolls sideways; no text is clipped by a box that hides its overflow, except that in a window wider than 640 px a name may end in an ellipsis when its full text is its tooltip (listed below); no word is broken across lines (every word of every visible text, split at spaces, dashes and slashes, lies on one line), and each round-robin record, score cell, row header and the Record header keeps its text on one line (`' + (r.single_line || []).join('`, `') + '`); text hidden for screen readers only is not measured; every visible link, button and field is inside the window and, scrolled into view, is the topmost element at its centre (not covered); each dialog lies inside the window and its buttons are reachable.', '',
    `Summary: ${r.summary.pages} page states and ${r.summary.dialogs} dialogs, ${r.summary.measurements} measurements, ${r.summary.controls_checked} control checks; ${r.summary.failing} failing; widest page in the 390x844 phone window: ${r.summary.widest_at_390} px; words broken across lines: ${r.summary.broken_words ?? 'not measured'}; single-line text on several lines: ${r.summary.multiline ?? 'not measured'}; league and event picture slots checked: ${r.summary.picture_slots ?? 'not measured'}, problems ${r.summary.picture_problems ?? 'not measured'}. Writes from the phone window: ${r.writes.length}. Console errors ${r.console.filter(c => c.type === 'error').length}, page errors ${r.page_errors.length}, failed requests ${r.failed_requests.length}${(r.injected_failures || []).length ? `; requests cut on purpose in the lost-answer runs: ${r.injected_failures.length}` : ''}.`, '',
    '## Page width in each window (px)', '', 'A width equal to the window width means no sideways scroll. The screenshot is the 390x844 phone window.', '',
    `| Run | State | Page | Heading | ${vps.join(' | ')} | Screenshot (390x844) |`, `| --- | --- | --- | --- | ${vps.map(() => '---:').join(' | ')} | --- |`,
    ...rows.map(p => `| \`${p.run.replace('tableround-mobile-', '')}\` | ${p.state} | ${p.what} | ${esc(p.heading || '')} | ${vps.map(v => cell(p.viewports[v], v)).join(' | ')} | [${p.screenshot}](${p.screenshot}) |`), '',
    ...roundRobinTable(r, vps),
    ...pictureTable(r, vps),
    '## Writes made from the phone window', '', '| Run | State | Dialog | Button tapped | Confirmation shown | Core version |', '| --- | --- | --- | --- | --- | --- |',
    ...r.writes.map(x => `| \`${x.run.replace('tableround-mobile-', '')}\` | ${x.state} | ${x.dialog} | ${x.confirm} | ${esc(x.flash.split('\n')[0])} | ${x.version ? x.version.epoch + '.' + x.version.revision : ''} |`), '',
    '## Dialogs in the 390x844 phone window', '', '| Dialog | Box (left, right, top, bottom) | Inside the window | Buttons reachable | Focus on opening |', '| --- | --- | --- | --- | --- |',
    ...r.dialogs.map(d => { const m = d.viewports['390x844']; return `| ${d.dialog} | ${m.dialog ? [m.dialog.left, m.dialog.right, m.dialog.top, m.dialog.bottom].join(', ') : '-'} | ${m.dialog && m.dialog.inside} | ${m.dialog ? m.dialog.buttons.map(b => b.label + ' ' + (b.inside ? 'yes' : 'NO')).join('; ') : '-'} | ${m.dialog ? esc(m.dialog.focused || '') : '-'} |`; }), '',
    '## Infra events applied', '', '| Run | Event | At | Result |', '| --- | --- | --- | --- |',
    ...r.infra.map(e => `| \`${e.run.replace('tableround-mobile-', '')}\` | \`${e.event_id || 'advance_time'}\` | ${e.at || e.advance_to} | ${e.status} |`), ''];
  const truncated = [...new Set([...r.pages, ...r.dialogs].flatMap(p => Object.entries(p.viewports).flatMap(([vp, m]) => (m.truncated || []).map(t => vp + ': ' + t.el))))];
  md.push('## Names ending in an ellipsis (wide windows only)', '', truncated.length ? 'Each has its full text as its tooltip (`title`); none in a window 640 px wide or narrower.' : 'None.', '', ...truncated.map(t => '- ' + esc(t)), '');
  if (r.problems && r.problems.length) md.push('## Problems', '', ...r.problems.map(p => '- ' + esc(p)), '');
  fs.writeFileSync(path.join(EV, 'mobile/README.md'), md.join('\n'));
}

// Each page with league or event pictures, in every window: how many slots it has, each holding a credited photograph
// that loaded and is shown cropped at its size, and the slots with their size in the 390x844 window.
function pictureTable(r, vps) {
  const rows = r.pages.filter(p => Object.values(p.viewports).some(m => m.pictures && m.pictures.slots.length));
  if (!rows.length) return [];
  const cell = m => !m || !m.pictures ? '-' : m.pictures.problems.length ? '**' + m.pictures.problems.length + ' problem(s)**' : String(m.pictures.slots.length);
  return ['## League and event pictures', '',
    'For each page with league or event picture slots, the number of slots in every window. Each slot holds a photograph credited in `gui/media/photos/credits.json` that loaded and is shown at least 24 px each way, cropped to fill the slot (`object-fit: cover`); a slot the page must have and does not is a problem, as is a letter tile (`tests/gui-evidence.cjs` `pictureSlots`). The last column lists the slots in the 390x844 phone window with the photograph and its shown size (px).', '',
    `| Run | State | Page | ${vps.join(' | ')} | Slots at 390x844 |`, `| --- | --- | --- | ${vps.map(() => '---:').join(' | ')} | --- |`,
    ...rows.map(p => `| \`${p.run.replace('tableround-mobile-', '')}\` | ${p.state} | \`${p.route}\`${p.view ? ' (' + p.view + ')' : ''} | ${vps.map(v => cell(p.viewports[v])).join(' | ')} | ${((p.viewports['390x844'] || {}).pictures || {slots: []}).slots.map(x => x.slot + ': `' + x.photo + '` ' + x.shown).join('; ')} |`), ''];
}

// Each page with a round-robin grid, in every window: lines of the Record header and the grid's width against its scroll box.
function roundRobinTable(r, vps) {
  const rows = r.pages.filter(p => Object.values(p.viewports).some(m => m.round_robin));
  if (!rows.length) return [];
  const cell = m => (m && m.round_robin ? `${m.round_robin.record_header_lines} line${m.round_robin.record_header_lines === 1 ? '' : 's'}; ${m.round_robin.grid_width}/${m.round_robin.box_width}${m.round_robin.grid_width > m.round_robin.box_width ? ' (scrolls in its box)' : ''}${m.ok ? '' : ' **FAIL**'}` : '-');
  return ['## Round-robin grid', '',
    'For each page with the grid: how many lines the Record header takes, then the grid width against the width of its scroll box (px). Every record ("2 - 1" and its games), score cell and row header is also checked to keep to one line (see above); a grid wider than its box scrolls sideways inside it, never the page.', '',
    `| Run | State | Page | ${vps.join(' | ')} | Screenshot (390x844) |`, `| --- | --- | --- | ${vps.map(() => '---').join(' | ')} | --- |`,
    ...rows.map(p => `| \`${p.run.replace('tableround-mobile-', '')}\` | ${p.state} | \`${p.route}\` | ${vps.map(v => cell(p.viewports[v])).join(' | ')} | [${p.screenshot}](${p.screenshot}) |`), ''];
}

function guiSection(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  if (mob) mobileReadme(mob);
  const lost = read(path.join(EV, 'lost-answer/lost-answer.json'));
  if (lost) lostAnswerReadme(lost);
  const caps = read(path.join(EV, 'reference/captures.json'));
  const lay = read(path.join(EV, 'layout/run.json'));
  const layText = fs.existsSync(path.join(EV, 'layout/layout-compare.txt')) ? fs.readFileSync(path.join(EV, 'layout/layout-compare.txt'), 'utf8') : '';
  const cand = read(path.join(EV, 'layout/candidate.json')) || {};
  const pairsFile = require('./reference-pages.json');
  if (w) browserReadme(w);
  const steps = w ? w.steps : [];
  const flags = skillFlags(layText, pairsFile.pages);
  const commit = r => !r ? 'n/a' : r.state === 'committed' ? '`' + r.commit + '`' : r.state === 'uncommitted' ? 'uncommitted working tree on `' + r.parent + '`' : 'no git';
  L.push('## GUI (added after plan approval)', '',
    'The approved scope is MCP-only. After approval a business Web GUI was added on the public PALE Web Host ([gui/README.md](../gui/README.md)); it is a post-approval addition for the reviewer to confirm (Reviewer confirmation below). ' +
      'This section follows [docs/submission-evidence.md §1](../../../docs/submission-evidence.md) and [docs/gui-standard.md](../../../docs/gui-standard.md). GUI, MCP and business-test outcomes are reported separately.', '',
    '| Kind | Command (repository root) | Result | Evidence |', '| --- | --- | --- | --- |',
    `| GUI walkthrough (real browser) | \`node apps/tableround/tests/browser.cjs\` | ${w ? `**${w.passed ? 'passed' : 'FAILED'}**: ${w.steps.length} ordered steps in ${w.runs.length} runs, ${w.infra.length} Infra events, ${w.navigation.length} routes checked for reload/back/forward/direct visit, ${w.controls.reduce((a, c) => a + c.total, 0)} controls audited, ${(w.buttons || []).length} buttons shown and ${(w.buttons || []).filter(b => b.enabled_seen > 0 && !b.clicks).length} of them never clicked (button ledger); console errors ${w.console.length}, page errors ${w.page_errors.length}, failed requests ${w.failed_requests.length}` : 'not run'} | [browser/README.md](browser/README.md), [walkthrough.json](browser/walkthrough.json) |`,
    `| GUI on phones, tablets and desktops (real browser) | \`node apps/tableround/tests/responsive.cjs\` | ${mob ? `**${mob.passed ? 'passed' : 'FAILED'}**: ${mob.summary.pages} page states and ${mob.summary.dialogs} review dialogs, each in ${mob.summary.windows} windows (320x568 to 1280x900, including 390x844 as a phone and as a resized desktop window); ${mob.summary.failing} failing measurements; widest page at 390x844: ${mob.summary.widest_at_390} px (no sideways scroll); ${mob.summary.controls_checked} control checks (inside the window, not covered); ${mob.writes.length} writes tapped in the phone window; console errors ${mob.console.filter(c => c.type === 'error').length}, page errors ${mob.page_errors.length}, failed requests ${mob.failed_requests.length}` : 'not run'} | [mobile/README.md](mobile/README.md), [responsive.json](mobile/responsive.json) |`,
    `| GUI actions whose answer is lost (real browser) | \`node apps/tableround/tests/lost-answer.cjs\` | ${lost ? `**${lost.passed ? 'passed' : 'FAILED'}**: ${lost.summary.passed} of ${lost.summary.cases} cases, ${lost.summary.checks} checks; ${new Set(lost.cases.filter(c => c.group === 'cancelled').map(c => c.action)).size} actions, each cancelled with Cancel and with Escape, recorded or not, and each confirmed again; ${lost.summary.confirms_after_close} requests sent after a review was closed` : 'not run'} | [lost-answer/README.md](lost-answer/README.md), [lost-answer.json](lost-answer/lost-answer.json) |`,
    `| GUI layout comparison | \`LAYOUT_PYTHON=python3 node apps/tableround/tests/layout.cjs\` | ${lay ? `**${lay.summary.status}**: average ${Number(lay.summary.average).toFixed(2)} over ${lay.pairs.filter(p => p.score != null).length} of ${lay.pairs.length} expected pairs scored, pass mark ${lay.pass_mark}` : 'not run'} | [layout/report/index.html](layout/report/index.html), [layout/README.md](layout/README.md) |`,
    `| start.gg reference captures | \`node apps/tableround/tests/reference.cjs\` | ${caps ? `${caps.pages.filter(p => !p.error).length} of ${caps.pages.length} pages captured read-only (${caps.pages.reduce((a, p) => a + p.requests.blocked, 0)} non-read requests blocked), ${caps.browser}` : 'not run'} | [reference/captures.json](reference/captures.json) |`,
    '| MCP | `node apps/tableround/examples/replay.cjs --suite workflows` / `--suite history` | see Required commands 3 and 4 | replay/ |',
    '| Business tests | `npm --prefix apps/tableround test` | see Required command 1 | logs/test.txt |', '');
  if (w) {
    L.push(`Implementation screenshots: App ${w.app_version}, ${commit(w.revision)}, package sha256 \`${w.package.sha256}\`; Host \`${w.host}\` (public runtime ${w.runtime_version}); ${w.browser} (Playwright ${w.playwright}); viewport ${w.viewport.width}x${w.viewport.height}; ${w.locale}, shop time America/Los_Angeles. ` +
      `Synthetic runs and accounts: ${w.runs.map(r => '`' + r.run + '` (' + r.seed + ', ' + r.account + ')').join('; ')}.`, '');
  }
  L.push('### Reference and implementation pairs', '',
    `Each pair shows the same step in the same state at 1280x900. start.gg screenshots are first screens of public pages captured read-only (no sign-in, typing or submission) with names, event names, the venue address, links that leave start.gg and photographs blurred (offline re-render from the saved MHTML when the redaction changed); the full-page pictures of both sides and the per-structure table are in [layout/report/index.html](layout/report/index.html). ${caps ? 'Captured ' + caps.captured_at.slice(0, 10) + ' with ' + caps.browser + '.' : ''}`, '',
    '| # | Workflow | start.gg page (reference) | TableRound page (implementation) | Same page in the walkthrough | Layout | Intentional differences (worst structure rows) |', '| ---: | --- | --- | --- | --- | --- | --- |',
    ...pairsFile.pages.map((p, i) => {
      const cap = caps && caps.pages.find(c => c.name === p.name);
      const lp = lay && lay.pairs.find(x => x.name === p.name);
      const shot = cand[p.name] && cand[p.name].shot;
      const worst = worstRows(layText, p.name).map(r => `${r.fact} ${r.candidate} vs ${r.reference} (${r.agree}%)`).join('; ');
      return `| ${i + 1} | ${p.workflow} | [${p.name}.png](reference/${p.name}.png): ${p.what}, ${p.url}${cap ? ', captured ' + cap.captured_at : ''}. ${esc(p.state)} | ${shot ? `[picture](layout/${shot})` : 'no picture'}: \`${p.candidate.route}\` (run ${p.candidate.run === 'history' ? '`tableround-layout-history`, two-year history' : '`tableround-layout-last-seat`, last-seat fixture'}). ${esc(p.candidate.state)} | ${stepLinks(steps, p.walkthrough_steps)} | ${lp && lp.score != null ? lp.score.toFixed(2) : 'unscored'} | ${PAIR_NOTES[p.name]}${worst ? ' Worst rows: ' + worst + '.' : ''}${flags.filter(f => f.pair === p.name).map(f => ' The skill notes "' + esc(f.note) + '". ' + esc(f.answer)).join('')} |`;
    }), '',
    '### ' + NA_HEADING, '',
    'These steps exist on start.gg only for a signed-in account that registered for a real event, so they are N/A rather than substituted; help articles about them are not their pages and are not scored. Each is left out of both layout lists, as the skill asks. The walkthrough screenshots stand in for them; please confirm each N/A.', '',
    '| Workflow | TableRound page | Why there is no original | Instead (walkthrough screenshots) |', '| --- | --- | --- | --- |',
    ...pairsFile.not_measured.map(r => `| ${r.workflow} | \`${r.page}\` | ${r.reason} | ${r.alternative} Steps ${stepLinks(steps, r.walkthrough_steps)}. |`), '');
  if (w) {
    const byWf = {};
    for (const s of w.steps) (byWf[s.workflow] = byWf[s.workflow] || []).push(s);
    const label = {W1: 'W1 enter a league, waitlist, timed offer', W2: 'W2 schedule change: reconfirm or substitute', W3: 'W3 check-in', W4: 'W4 score, dispute, standings', lists: 'Lists over the full history (paging, filters)'};
    L.push('### Ordered demonstration', '',
      'Every step: starting state, the control actually clicked, the review or intermediate state, and the visible outcome, with the text checked on the page, the Core version and, after each write, an independent Agent MCP read-back. Full table: [browser/README.md](browser/README.md).', '',
      '| Workflow | Steps | Kinds of steps covered | Screenshots |', '| --- | ---: | --- | --- |',
      ...Object.entries(byWf).map(([wf, list]) => `| ${label[wf] || wf} | ${list.length} | ${[...new Set(list.map(s => s.kind))].join(', ')} | ${list.map(s => `[${s.n}](browser/${s.screenshot})`).join(' ')} |`), '',
      'Independent updates: the desk and other captains act through Infra events while the page is open (for example steps ' + stepLinks(steps, ['offer-arrives', 'checkin-inez', 'changed-bar', 'standings-ruled']) + '); the page redraws in place without a reload, as it does when the shop clock moves (' + stepLinks(steps, ['clock-entry-closed', 'invite-deadline']) + '), keeping what was typed; with unsent input a bar names the new shop time or the recorded change and what it changed. ' +
        'Stale and conflicting writes: ' + stepLinks(steps, ['register-stale', 'field-full-refused', 'field-full-refreshed', 'expiry-refused']) + '; lost reply and safe retry: ' + stepLinks(steps, ['reply-lost', 'reply-recovered']) + ', and cancelled instead: ' + stepLinks(steps, ['withdraw-not-recorded', 'withdraw-recorded', 'register-not-recorded']) + '; TableRound unreachable, then "Try again": ' + stepLinks(steps, ['unavailable', 'unavailable-recovered']) + '; cancel: ' + stepLinks(steps, ['register-cancel', 'sunday-reconfirm-review', 'score-cancel']) + '; refused or invalid: ' + stepLinks(steps, ['register-not-member', 'register-committed', 'register-no-consent', 'score-illegal', 'score-no-change', 'no-double-count']) + '; filters: ' + stepLinks(steps, ['past-search', 'matches-round', 'notices-filter', 'history-filter']) + '; empty states: ' + stepLinks(steps, ['no-current', 'past-search-empty', 'matches-filter-empty', 'register-empty', 'score-empty']) + '.', '',
        `Button ledger: ${(w.buttons || []).length} buttons (route pattern and label) were shown in a step or on an audited route; ${(n => n === 0 ? 'every enabled one was clicked at least once' : '**' + n + ' enabled button(s) were never clicked**')((w.buttons || []).filter(b => b.enabled_seen > 0 && !b.clicks).length)}. Table: [browser/README.md](browser/README.md#button-ledger).`, '');
  }
}

// The thirteen interaction items of the 2026-12-14 re-review (PR #303), each with its fix and the steps that show it.
function review1214(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const width = (route, vp = '390x844-window', state = null) => {
    const row = mob && mob.pages.find(p => p.route === route && !p.view && (!state || p.state === state));
    return row && row.viewports[vp] ? row.viewports[vp].scroll_width : 'n/a';
  };
  const dialogWidth = name => { const d = mob && mob.dialogs.find(x => x.dialog === name); return d ? d.viewports['390x844-window'].dialog.right : 'n/a'; };
  const N = '/league/lantern-nov';
  const widths = [['Leagues and Past leagues', 631, `${width('/')} / ${width('/?when=past')}`], ['History', 628, width('/history')], ['Doubles overview', 514, width(N + '/event', '390x844-window', 'open')],
    ['Notifications', 469, width('/notices', '390x844-window', 'history')], ['My team', 451, width(N + '/team', '390x844-window', 'seated')], ['League home', 423, width(N, '390x844-window', 'open')],
    ['Bracket, Standings, Matches', 421, [N + '/event/bracket', N + '/event/standings', N + '/event/matches'].map(r => width(r, '390x844-window', 'locked')).join(' / ')],
    ['Teams', 419, width(N + '/teams', '390x844-window', 'open')], ['Withdraw from league dialog (right edge)', 405, dialogWidth('withdraw')]];
  L.push('## Implementation re-review (2026-12-14) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `c671dd43` on PR #303: data, pictures and the parser fix pass; 13 interaction problems are Must fix. Each item, what changed and where to check it (step numbers link to the browser walkthrough screenshots; tests are in `tests/business.test.cjs`, `tests/browser.cjs` and `tests/responsive.cjs`):', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | No phone layout: most pages scroll sideways at 390 px; the Withdraw dialog runs past the screen | \`gui/style.css\` has a phone layout up to 640 px: the rail becomes a bar across the top, the league panel sits above the page, margins are 16 px, rows stack, the search bar, filters, pager and tabs wrap, and each table shows one card per row with its column names (\`app.js\` writes them from the table head and keeps the table roles for screen readers). Long names wrap; nothing is hidden or cut, and there is no page-wide \`overflow-x: hidden\`. Only the round-robin grid scrolls, inside its own box. The dialog fits the window and scrolls inside if it is taller. The desktop layout (above 1000 px) is unchanged. | [mobile/README.md](mobile/README.md): ${mob ? `${mob.summary.pages} page states and ${mob.summary.dialogs} dialogs in ${mob.summary.windows} windows (320x568 to 1280x900), ${mob.summary.failing} failing; widest page at 390x844 ${mob.summary.widest_at_390} px` : 'not run'}. At 390x844 (desktop window, the reviewer's check), before → now: ${widths.map(([p, b, a]) => `${p} ${b} → ${a}`).join('; ')} |`,
    `| 2 | Registration could skip step 1 with Edit, then showed "Arguments do not match inputSchema" | Edit appears only on steps already done; a step opens only when the steps above it are complete (\`league.js\` \`reachable\`), and the review checks both again before it calls the App. A new partner clears the schedule tick. Every failure is worded on the page (\`format.js\` \`errorText\`): no raw Host, Core or App message is shown. The App still checks the lineup. | Steps ${at(['register-empty', 'register-schedule-required', 'register-review'])}; business test "GUI: refusals and failures never show internal IDs or raw schema errors" |`,
    `| 3 | Continue on step 2 without the tick did nothing visible | The message appears in step 2 next to the box ("Tick ... to continue"), the box gets \`aria-invalid\` and focus, and ticking it clears the message. | Step ${at(['register-schedule-required'])} |`,
    `| 4 | Internal IDs in the Withdraw and invite dialogs ("inez & bo") | Every review dialog uses the page's names (all players of the team) merged with the preview's (\`team.js\` \`act\`, \`format.js\` \`makeNames\`); the Withdraw dialog names the players the App releases. | Steps ${at(['withdraw-review', 'invite-review'])} (both check that no handle appears) |`,
    `| 5 | "Mei was already invited for Copper under nov-r3-to-sunday." | The page names a schedule change by its round and new date, from the league's schedule history (\`format.js\` \`scheduleEvents\`, \`humanize\`): "Sofia was already invited for Copper for the Round 3 change (moved to Sun, Nov 22, 2:00 PM PST). A player is invited once per schedule change ...". An unknown event is never shown by ID. The App's rule and message are unchanged. | Step ${at(['re-invite-refused'])}; business test above |`,
    `| 6 | The captain could name herself as partner and pass step 1 | Step 1 refuses the captain's own handle (after trimming and lower-casing, as the field does) with "That is your own handle ..."; Continue stays on step 1. The App's lineup check is unchanged. | Step ${at(['register-self'])} |`,
    `| 7 | An expired offer was blamed on another captain or the desk | After a version conflict the page previews the same action again (read-only, at Core's time) and says why: "Offer expired: the hold on seat 2 ended at Wed, Nov 4, 9:00 PM PST, before you accepted". A conflict that is not an expiry still says only that something changed (\`review.js\`). The App refuses the expired offer as before. | Steps ${at(['offer-clock-moved', 'offer-accepted-last-second', 'expiry-refused'])} (8:59:59 PM: still open and accepted; 9:00 PM: expired) |`,
    `| 8 | After leaving the waitlist, My team said the team withdrew from the league at 7:30 | The status card shows the team's latest finished entry, seat or waitlist place, whichever ended last, from \`team.get\` (\`entries\`, \`waitlist_history\`): "Left the waitlist · Copper gave up its waitlist place · Left Wed, Nov 4, 8:00 AM PST". The App's read model is corrected to match: when a team holds neither a seat nor a waitlist place, \`team.get\` \`standing\` now names its latest entry (\`waitlist_left\` here; it named the earlier seat withdrawal before). Only that case changes; no stored record, rule or field changes. | Step ${at(['left-waitlist'])} (MCP read-back of \`standing\` and reload check); MCP checks \`w1-standing-after-waitlist\` (fails on the previous logic) and \`w1-standing-after-accepted-offer\` |`,
    `| 9 | "Offer expired" three times on My team | Each ended state has one badge, one sentence and its facts, none repeating the badge: "Offer expired · Lark did not accept seat 2 before its deadline · Accept by ...". | Step ${at(['expiry-after'])} (asserts the phrase appears once) |`,
    `| 10 | An unknown round was not reported as not found | The match page checks the round against the league's rounds before and after the lock and shows "Not found", as for an unknown league. Byes keep their own words. | Steps ${at(['match-unknown-round-open', 'match-unknown-round-locked'])}; route audit includes \`/league/lantern-nov/match/r9\` (reload, back/forward, direct visit) |`,
    `| 11 | A badly encoded path froze the page | \`app.js\` decodes the path (and the hash) without throwing: such a path is "Page not found", and back, forward and its links work. The Host's own answer to a direct load is unchanged (Host side, as the review says). | Step ${at(['bad-encoding'])} (no page error) |`,
    `| 12 | The Kind filter showed enum names | The filter options and the badges use one label set, one label per kind (\`format.js\` \`NOTICE_KIND\`); the value sent stays the App's kind. | Steps ${at(['notices-kind', 'notices-filter'])}; business test "GUI: one plain label per notice kind ..." |`,
    `| 13 | Dialog focus on confirm; Escape dropped focus; confirm re-enabled after a conflict | (a) A dialog opens with focus on its heading; Enter there does nothing, Tab reaches Cancel then the confirm button. (b) Escape, Cancel or a finished action returns focus to the control that opened the dialog, or to the same control after a redraw, or to the main region. (c) After a conflict the confirm button stays disabled with the reason, and "Refresh and review again" has focus; only a new review can be confirmed. After an unanswered request the button stays enabled: the resend repeats the same request ID. (\`ui.js\` \`openDialog\`, \`review.js\`) | Steps ${at(['register-review', 'register-escape', 'register-cancel', 'registered', 'register-stale', 'register-full', 'reply-lost', 'reply-recovered'])}; Escape is also checked on the Withdraw, invite and score dialogs |`, '');
}

// The three Must fix points of the 2026-12-16 re-review (PR #303), each with its fix and where to check it.
function review1216(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const fp = (steps.find(s => s.name === 'first-place-every-league') || {}).mcp;
  const december = fp && fp.first_places.find(r => r[0] === 'lt-2026-12');
  const grids = mob ? mob.pages.filter(p => Object.values(p.viewports).some(m => m.round_robin)) : [];
  const gridAt = vp => grids.map(p => p.viewports[vp] && p.viewports[vp].round_robin).filter(Boolean);
  const bracket = mob && mob.pages.find(p => p.state === 'history' && p.route === '/league/lt-2026-11/event/bracket');
  const mobileShots = mob ? mob.pages.filter(p => p.run === 'tableround-mobile-checkin-closed').map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  const scrolls = vp => gridAt(vp).filter(g => g.grid_width > g.box_width).length;
  L.push('## Implementation re-review (2026-12-16) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `33a44121` on PR #303: the 13 interaction points of 2026-12-14 are fixed; three new Must fix, no Should fix. Each item, what changed and where to check it (step numbers link to the browser walkthrough screenshots):', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | The league sidebar named the wrong "1st place" in 10 of 24 finished leagues: it counted match wins and took the first team of a tie, while the standings rank by points, then games won minus games lost | The sidebar no longer ranks anything itself. \`app.js\` reads \`standings.get\` once per page together with the league (\`leagueLoader\`), and \`format.js\` \`finalResult\` names rank 1 of that table, the App's own ranking. Past leagues and the sidebar use the same function on the same tool result; the Standings and Bracket tabs show the same read (no second \`standings.get\`). A league has a 1st place only when no match can still change the table (every match final or not played); with no official result both say "No official results"; before that the sidebar keeps the phase and date, and a cancelled league says Cancelled. | Step ${at(['first-place-every-league'])}: in all ${fp ? fp.leagues : 'n/a'} finished leagues of the history the sidebar, the Past leagues badge and rank 1 of the Standings tab equal rank 1 of \`standings.get\` read over MCP (${fp ? fp.leagues - fp.disagree + ' of ' + fp.leagues + ' agree' : 'not run'}; before: 14 of 24, the ten of the review differed: lt-2025-03, lt-2025-10, lt-2025-11, lt-2026-02, lt-2026-05, lt-2026-06, lt-2026-07, lt-2026-08, lt-2026-10, lt-2026-12). December 2026: ${december ? december[2] : 'n/a'}. No official result: steps ${at(['no-official-results', 'past-no-results'])} |`,
    `| 2 | At 390 px the round-robin grid broke "Record" one letter per line and split each record ("2 - 1", "5 - 3") | Cause: on phones \`.main\` sets \`overflow-wrap: anywhere\`; the grid inherited it, so each column could shrink to one letter and the table squeezed "Record" and the records into the screen width instead of using its scroll box. The grid now sets \`overflow-wrap: normal\` and keeps every header and cell on one line (\`white-space: nowrap\`, \`style.css\`). On a phone the seed number sits above the team name in the column headers, so the grid fits at 375 to 412 px; at 320 and 360 px it scrolls sideways inside \`.rr-wrap\`, never the page. No text is hidden, cut or made smaller; the desktop grid is unchanged. Also on this page: the pool table had a 32 px gap under each percentage (\`small.block\` picked up the margin of the page-section class \`.block\`); its margin is now set in full. | ${bracket ? `[${bracket.screenshot}](mobile/${bracket.screenshot})` : 'n/a'} (the review's page at 390x844). \`tests/responsive.cjs\` now fails when any word is broken across lines or a grid record, score cell, row header or the Record header takes more than one line, in all eight windows: ${mob && mob.summary.broken_words != null ? mob.summary.broken_words + ' broken words, ' + mob.summary.multiline + ' on several lines' : 'not run'}. Record header at 390x844: ${gridAt('390x844').map(g => g.record_header_lines).join(', ') || 'n/a'} line(s) on ${grids.length} grid pages; grids scrolling inside their box: ${['320x568', '360x800', '375x812', '390x844', '412x915'].map(v => v.split('x')[0] + ' px ' + scrolls(v)).join(', ')}. Table: [mobile/README.md](mobile/README.md#round-robin-grid) |`,
    `| 3 | After check-in closed, the check-in page still said "Copper is not ready yet · 2 players still to check in", while the match page said the match was not played | The check-in card is worded from the window (\`checkin.get\`) and, once it has closed, from the match status (\`match.get\`): not open yet ("Check-in opens ..."); open (not ready yet with the players still to check in and the closing time, or ready); closed and played ("Copper checked in": both teams checked in, so the match went ahead); closed and not played ("Not played" with the match page's sentence naming who did not check in: the captain's team, the opponent or both, with how many players arrived). After closing, a player who did not arrive reads "Did not check in" instead of "Not yet", and a link leads to the match. The match page's "Not played" box names who did not check in with the same sentence (\`play.js\` \`readiness\`, \`notPlayedText\`). Bye, a cancelled league and a team not in the field keep their messages. No team, player, date or scenario is written into the code. | The review's steps in run \`tableround-w3-checkin-closed\`: steps ${at(['checkin-not-open', 'checkin-open-missing', 'checkin-closed-missing', 'match-not-played'])}; then the opponent missing (${at(['checkin-closed-opponent'])}), both short with one of Copper's players (${at(['checkin-closed-both'])}) and closed with both ready (${at(['checkin-closed-played'])}). After closing each step asserts that "is not ready yet", "still to check in" and "Not yet" are absent, and reads \`checkin.get\` and \`match.get\` back over MCP. Phone: ${mobileShots} |`, '');
}

// The three Must fix points of the 2026-12-17 re-review (PR #303), each with its fix and where to check it.
function review1217(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const mcp = name => (steps.find(s => s.name === name) || {}).mcp;
  const st = mcp('status-every-league'), rc = mcp('receipts-december');
  const phone = (run, state) => mob ? mob.pages.filter(p => p.run === run && (!state || p.state === state)).map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  L.push('## Implementation re-review (2026-12-17) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `4a975699` on PR #303: the three Must fix points of 2026-12-16 are fixed; three new Must fix, no Should fix. Each item, what changed and where to check it (step numbers link to the browser walkthrough screenshots; tests are in `tests/business.test.cjs`, `tests/browser.cjs` and `tests/responsive.cjs`):', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | After a move of the shop clock alone, a page with typed input kept the old state (Register still on step 2 with "Entry closes ...") and its bar said "the desk or another captain acted" | Cause: the page announced every outside change with one fixed sentence instead of redrawing when something had been typed (\`app.js\` \`poll\`, \`showChanged\`). Now every outside change, a clock move included, redraws the page in place (\`render\` live): what was typed stays (drafts, plus any changed field), with the focus and the cursor; nothing is redrawn while the captain is typing, a page action is on its way, a review dialog is open or the tab is hidden, and a change that alters nothing on the page (a clock move before any deadline) redraws nothing. Entry closing is read from the App's phase at the shop time, so at 6:00 PM the Register page shows "Registration is not available" and the entry card "Entry closed · Registration Closed"; no step or Continue is left. With typed input a bar says what changed, from sentences each page gives about its own state (Register: entry and seats; My team: status and invitations; match: its status): "Shop time is now Fri, Nov 6, 6:30 PM PST. Entry for this league closed on Fri, Nov 6, 6:00 PM PST: registration is not available." when the shop clock moved, "A change was recorded while this page was open. ..." when it did not; it never guesses who acted (\`format.js\` \`changeNote\`, \`registerState\`). The review dialog's own conflict check is unchanged. | The review's steps: ${at(['clock-step2', 'clock-entry-closed'])}. Clock before any deadline (no redraw): ${at(['clock-no-change', 'score-clock-only'])}; a change recorded at the same shop time, typed text and cursor kept: ${at(['recorded-change'])}; the deadline reached under an open review, then shown after Cancel: ${at(['clock-under-dialog', 'deadline-after-dialog'])}; a hidden tab: ${at(['clock-tab-visible'])}; My team invite field (countdown redraw keeps "me"; release at the reconfirmation deadline): ${at(['invite-typed-countdown', 'invite-deadline'])}; match page, the opponent's report under chosen scores: ${at(['changed-bar', 'disputed'])}. Business test "GUI: a move of the shop clock is named as one ..." (5:59 PM no bar; 6:00 PM exactly; 6:30 PM; a recorded change; both at once). Phone: ${phone('tableround-mobile-last-seat', 'entry-closed-bar')} |`,
    `| 2 | My team receipts said "Reported 2–1 for Round 3 (pending)": a raw status, the status when sent read as the match's status now, and a bare score that read as a loss ("0–2" for Copper's 2–0 win at Birch) | Cause: \`team.js\` printed \`match_status\` and the score without team names. A score receipt now names both teams in the published home/away order, whichever side the team played ("Reported Birch 0–2 Copper for Round 2"), and says the status when sent in the match page's words ("Status when sent: Awaiting opponent", "Final (it matched the opponent's report)", "Disputed (it differed ...)"); when the match moved on since, it adds "Match now: Final, Copper 2–1 Ember" from \`editions.get\`, the same official score as Matches and History. A correction reads "Corrected the report to ...". Receipts are not changed (\`format.js\` \`scoreReceipt\`). | Step ${at(['receipts-december'])}: the review's three receipts, then the score receipts of every finished league against \`team.get\` and \`editions.get\` read over MCP (${rc ? rc.receipts + ' receipts, ' + (rc.receipts - rc.wrong) + ' as expected; Copper at home ' + rc.home_side + ', away ' + rc.away_side : 'not run'}). Business test "GUI: score receipts name both teams ..." (all history receipts, status when sent and now, a correction, a dispute, a missing match). Phone: \`/league/lt-2026-12/team\` in [mobile/README.md](mobile/README.md) |`,
    `| 3 | A finished league read "Field locked" on League Home and in the Doubles overview, next to "Round robin Complete", while Past leagues said "Completed" | Cause: those pages printed the App's phase (\`PHASE[ed.phase]\`), which has no finished state, and Past leagues worked out its own status from the calendar. One rule now serves League Home, the overview summary and round robin, the sidebar and both league lists (\`format.js\` \`leagueStatus\`): registration open or closed, "Field locked" until Round 1 starts, "In progress" while a match is to be played, awaits the opponent's report or is disputed, and "Completed" once \`finalResult\` says no match can change the official standings (every match final or not played), so the calendar alone completes nothing. League Home reads "Status: Completed · 1st place: Copper" (or "No official results"). The lists read the standings of every locked league on the page, as Past leagues did. The App's phase and tools are unchanged. | Step ${at(['status-every-league', 'event-completed'])}: ${st ? st.leagues - st.disagree + ' of ' + st.leagues + ' finished leagues read completed on League Home, the overview and Past leagues' : 'not run'}; "Field locked" before Round 1 and "In progress" with a disputed result: ${at(['status-field-locked'])}; completed with no official result: ${at(['completed-no-results', 'past-no-results'])}. Business test "GUI: one league status on every page ..." |`, '');
}

// The one Must fix point of the 2026-12-19 re-review (PR #303), with its fix and where to check it.
function review1219(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const phone = mob ? [...mob.pages, ...mob.dialogs].filter(p => p.run === 'tableround-mobile-opponent-first').map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  L.push('## Implementation re-review (2026-12-19) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `7d5a11a0` on PR #303: the three Must fix points of 2026-12-17 are fixed; one new Must fix, no Should fix. What changed and where to check it (step numbers link to the browser walkthrough screenshots; tests are in `tests/business.test.cjs`, `examples/checks/w3w4.cjs`, `tests/browser.cjs` and `tests/responsive.cjs`):', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | When the opponent reports first, the match page asks the captain to report the score but shows no form: \`match.get\` returns \`reporting_open: false\` while \`score.preview\` and \`score.confirm\` accept the report | Cause: \`views.cjs\` worked out \`reporting_open\` on its own and, for a pending match, asked only whether the opponent had reported. That is the rule for correcting a report already sent, applied to a first report too. The rule now sits next to the score operation (\`play.cjs\` \`reportingOpen\`) and looks at both sides: a side may send its first report while the match is open or pending, whichever side reports first, and may correct its own report only until the opponent has reported; a scheduled, not played, disputed or final match takes no report. \`match.get\` returns it, and the page shows the form on it as before. \`score.preview\` and \`score.confirm\` are unchanged: no report is accepted or refused that was not before. On the same page the line under the title said "Awaiting opponent" for this match; it now says "Awaiting your report" (\`format.js\` \`matchLabel\`). | The review's steps, the match page open all along and the same score: ${at(['opponent-first-open', 'opponent-first-live', 'opponent-first-agree-review', 'opponent-first-agree-sent', 'opponent-first-agree-standings'])} (final, 1 counted). A different score, with Moss reporting while Copper's review is open, then a direct visit: ${at(['opponent-first-during-review', 'opponent-first-direct', 'opponent-first-differ-review', 'opponent-first-differ-sent', 'opponent-first-differ-ruled'])} (disputed, 0 counted until the ruling). Each state is compared after a reload, and at each step the form is there exactly when \`reporting_open\` is true and \`score.preview\` accepts a report. Correction before the opponent reports, unchanged: ${at(['score-corrected', 'changed-bar'])}. Checks \`w4-opponent-first-agreement\` and \`w4-opponent-first-dispute\` (App tests and real MCP; both fail on the previous rule). Business test "match.get reporting_open is what the score tools accept ..." (every match status, Copper at home and away, the four legal scores previewed in each). Phone: ${phone} |`, '');
}

// The one Must fix point of the 2026-12-20 re-review (PR #303), with its fix and where to check it.
function review1220(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const phone = mob ? mob.pages.filter(p => p.run === 'tableround-mobile-one-status').map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  L.push('## Implementation re-review (2026-12-20) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `4108df7e` on PR #303: the Must fix point of 2026-12-19 is fixed; one new Must fix, no Should fix. What changed and where to check it (step numbers link to the browser walkthrough screenshots; tests are in `tests/business.test.cjs`, `examples/checks/w3w4.cjs`, `tests/browser.cjs` and `tests/responsive.cjs`):', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | With the opponent's report in and none from the captain, the match page says "Awaiting your report" while the Matches tab, the Bracket and the Bracket's summary say "Awaiting opponent" for the same match | Cause: \`editions.get\`, which those pages read, gave only \`status: pending\`, and they worded every pending match "Awaiting opponent". Each match of \`editions.get\` now carries \`own_reported\` (\`views.cjs\`): whether the captain's own team has reported it, and null for a match between other teams, so the league view does not tell which of them reported (\`match.get\` refuses that match too). One rule words a match everywhere (\`format.js\` \`matchState\`): "Awaiting your report" or "Awaiting opponent" for the captain's own match, "1 of 2 reports in" for a match between other teams. The match page, the Matches badge and Status filter, the Bracket cells and the summary all use it; the Standings tab had the same wrong summary and shares the fix. "Report score" on the Matches tab stands only where the captain's report is missing. No page makes an extra request. | The review's steps, reached by clicking with the chosen score kept: ${at(['opponent-first-matches', 'opponent-first-bracket', 'opponent-first-agree-review'])}. Live on an open Matches tab and an open Bracket, six matches in six states, the Status filter, and Copper away: ${at(['one-status-matches-live', 'one-status-bracket', 'one-status-matches', 'one-status-filter', 'opponent-first-away'])}. In runs F and J to M the walkthrough compares every match on the Matches tab, the Bracket, both summaries and the match pages with \`editions.get\` read over MCP, by clicking and again after a reload: nobody reported, only the opponent, only the captain, final, disputed, not played, Copper at home and away. Check \`w4-missing-report\` (App tests and real MCP). Business tests "GUI: the Matches tab, the Bracket and the summary ..." and "match.get reporting_open ..." (\`own_reported\` in every match status, at home and away). Phone, tablet and desktop: ${phone} |`, '');
}

// The one Must fix point of the 2026-12-22 re-review (PR #303), with its fix and where to check it.
function review1222(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const lay = read(path.join(EV, 'layout/run.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const pics = w ? (w.pictures || []).filter(p => (p.picture_slots || []).length) : [];
  const leagues = w ? w.league_pictures || [] : [];
  const score = name => { const p = lay && lay.pairs.find(x => x.name === name); return p && p.score != null ? p.score.toFixed(2) : 'n/a'; };
  const phone = mob ? mob.pages.filter(p => p.run === 'tableround-mobile-last-seat' && p.state === 'open' && !p.view && /^(\/|\/league\/lantern-nov(\/event|\/register)?)$/.test(p.route)).map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  const hist = mob ? mob.pages.filter(p => p.run === 'tableround-mobile-history' && /^(\/\?when=past(&page=3)?|\/league\/lt-2025-01|\/league\/lt-2026-12\/(event|register))$/.test(p.route)).map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  L.push('## Implementation re-review (2026-12-22) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `adc7996d` on PR #303: the Must fix point of 2026-12-20 is fixed; one new Must fix, no Should fix. What changed and where to check it (step numbers link to the browser walkthrough screenshots; the checks are in `tests/gui-evidence.cjs` `pictureSlots`, used by `tests/browser.cjs` and `tests/responsive.cjs`):', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | Grey boxes drawn by code stood where start.gg shows a tournament's or an event's picture: \`tile()\` (\`gui/src/ui.js\`) drew a grey square with the league's month ("Dec", "Nov") on every league card, the League Home profile and the Register entry summary, and "D" on the Doubles event card of League Home and the summary of the Doubles overview | Cause: a league has no uploaded picture, and the pages used the letter avatar that start.gg shows for a person or team without one, which is not what start.gg shows for a tournament or an event. Every such slot now shows the league's photograph, the credited Wikimedia Commons photograph that is already its banner (\`brand.js\` \`leaguePhoto\`: one of eight by the month of Round 1, so the eight leagues of a list page show eight different photographs and a league shows the same one on every page), cropped to fill the slot without stretching (\`ui.js\` \`photo\`, \`style.css\` \`.photo\`, \`object-fit: cover\`): league cards 128x128 (64x64 on a phone), profile 128x128 (72x72), Doubles event card and summary 64x85, entry summary and side panel 40x40, rail 40x40 (36x36). The side panel and the rail had the same tile and show the photograph too. \`tile()\`, \`leagueMark()\`, \`EVENT_MARK\` and the \`.tile\` styles are removed. No new picture file: the eight league photographs and their credits are the ones already delivered, with title, author, licence and source checked again against Wikimedia Commons on 2026-12-21; \`credits.json\` and the Picture credits on \`/help\` now say that each is also the picture of its league and of the league's Doubles event, cropped to fit. People, teams and the organizer keep their letter avatars. | The review's five slots and the side panel and rail, in the last-seat run: ${at(['leagues', 'league-home', 'event-overview', 'register'])}; history: ${at(['past-page-1', 'past-page-3', 'past-search', 'status-every-league', 'event-completed'])}. Each step and audited route is checked slot by slot: the slot is there, holds a credited photograph that loaded (natural size above 0) and is shown at its size, cropped, with no letter tile left (${pics.length} page checks, 0 problems; table in [browser/README.md](browser/README.md#pictures-and-wording)). Every league card of the current and past lists against its league's pages: ${leagues.length} leagues, each with one photograph on its card, League Home, Doubles overview and Register (${new Set(leagues.map(l => l.photo)).size} photographs; [browser/README.md](browser/README.md#one-photograph-per-league)). Phone, tablet and desktop: ${mob && mob.summary.picture_slots != null ? mob.summary.picture_slots + ' slots checked in eight windows, ' + mob.summary.picture_problems + ' problems' : 'not run'} ([mobile/README.md](mobile/README.md#league-and-event-pictures)); 390x844: ${phone}; ${hist}. Layout: \`leagues\` pair ${score('leagues')} (0.76 with the month tiles), average ${lay ? lay.summary.average.toFixed(2) : 'n/a'} (0.87 before; pass mark 0.50). |`, '');
}

// The one Must fix point of the 2026-12-25 re-review (PR #303), with its fix and where to check it.
function review1225(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const phone = mob ? [...mob.pages, ...mob.dialogs].filter(p => p.run === 'tableround-mobile-withdraw-pending' && p.dialog !== 'invite').map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  L.push('## Implementation re-review (2026-12-25) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `43677abb` on PR #303: the Must fix point of 2026-12-22 is fixed; one new Must fix, no Should fix. What changed and where to check it (step numbers link to the browser walkthrough screenshots; tests are in `examples/checks/w2.cjs`, `tests/browser.cjs` and `tests/responsive.cjs`):', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | My team has no way to withdraw while the seat waits for reconfirmation, although \`entry.preview\` and \`entry.confirm\` with \`action\` withdraw work in that state | Cause: \`team.js\` added "Withdraw from league" inside the branch for a confirmed seat only, while the App lets a team withdraw any live seat before entry close. The button now follows the App's rule in one place: the team holds a seat (\`team.get\` \`seat_entry\`, confirmed or held for reconfirmation) and entry is open. It is the same button, review, confirm and receipt in both states. Withdrawing also closes an open substitute invitation, as before; the review now says so ("The invitation to Mei is closed"). No App rule, tool or MCP output changed. | The review's steps, cancelled and then confirmed with Mei invited, read back over MCP and after a reload: ${at(['withdraw-pending', 'withdraw-pending-review', 'withdraw-pending-cancel', 'withdraw-pending-invited-review', 'withdraw-pending-done', 'withdraw-pending-seat-offered'])}. The reconfirmation deadline passes under an open review, and entry closes under an open page: ${at(['withdraw-late-refused', 'withdraw-late-released', 'withdraw-entry-closed'])}. At each of these states the walkthrough checks that the page shows the button once when \`entry.preview\` allows withdraw and not at all when it refuses. A confirmed seat as before: ${at(['withdraw-review', 'withdrawn'])}. Check \`w2-withdraw-pending\` (App tests and real MCP). Phone, tablet and desktop: ${phone} |`, '');
}

// The three Must fix points of the 2026-12-26 re-review (PR #303), each with its fix and where to check it.
function review1226(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const phone = run => mob ? mob.pages.filter(p => p.run === run).map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  L.push('## Implementation re-review (2026-12-26) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `54c6059c` on PR #303: the Must fix point of 2026-12-25 is fixed; three new Must fix, no Should fix. Each item, its cause, what changed and where to check it (step numbers link to the browser walkthrough screenshots; checks named `w1-…`/`w3-…` are in `examples/checks` and run in the App tests and over real MCP; the other tests are in `tests/business.test.cjs`, `tests/browser.cjs` and `tests/responsive.cjs`). The new checks and scenarios fail on `54c6059c`:', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | History shows records of the same time in the wrong order: "Joined the waitlist" above "Left the waitlist"; \`history.list\` has the same order | Cause: \`history.cjs\` broke ties by comparing record IDs as text ("copper-leave-01" sorts before "copper-queue-01"), and nothing stored which of two writes at one shop time came first. The App now keeps every committed write once, in commit order (\`data.write_order\`, optional in the schema; seeds are unchanged), and \`history.list\` orders records of one time by the write that made them, then causes before their notices. IDs no longer decide anything. Same cause elsewhere: \`notices.list\` broke ties between leagues by league ID, and \`team.get\` standing (with My team's status card) could name a waitlist place left before the seat when both ended at one time; both fixed. | The review's steps, and 24 records of one time across two pages: ${at(['history-same-time', 'history-same-time-pages'])}. Checks \`w1-history-same-time\` (whole list, one kind, pages of 1 and 3), \`w1-history-same-time-kinds\` (a desk event and two writes), \`w1-standing-same-time\`; tests for the write order (refusals and retries add nothing), the two-year history and a state saved without the order. Phone, tablet and desktop: ${phone('tableround-mobile-history-order')} |`,
    `| 2 | A league cancelled at the lock still says "Registered" and "Copper holds seat 4" (My team, Register), "Confirmed" (Teams); \`team.get\` returns \`seated\` | Cause: the lock cancelled the league but left the last team's entry \`confirmed\`, and seats, standing and pages read the entry alone. The lock now ends that entry (\`cancelled\`, at the time of the lock), and seats, standing, eligibility and refusals follow the league's cancellation, also in a state saved before this change. \`team.get\` says \`cancelled\` with \`field_status\`; entry, roster and receipts stay on record. My team, Register, Teams, League Home, the Doubles pages, Check-in, the match page, the side panel and Past leagues say the league was cancelled, in one sentence. A team still waiting reads that the league was cancelled, not that the field was set. | My team changing by itself, Teams, Register, Check-in, and Lark on the waitlist: ${at(['cancelled-my-team', 'cancelled-teams', 'cancelled-register', 'cancelled-checkin', 'cancelled-waitlisted'])}; the walkthrough also opens and reloads every other page of the league and checks that none presents the entry, a seat or a match as valid. Checks \`w1-cancelled-league\`, \`w1-cancelled-waitlist\`, \`w1-field-lock-one\`/\`-zero\` (a team that withdrew before stays withdrawn). Phone, tablet and desktop: ${phone('tableround-mobile-cancelled')} |`,
    `| 3 | With two teams, Check-in and the match page of Rounds 2 and 3 say "Copper is not in this league's field" | Cause: both pages took "no match and no bye" to mean "not in the field"; the App gave no reason. \`checkin.get\` now names it (\`no_match_reason\`: \`round_not_played\`, \`bye\`, \`not_in_field\`), and both pages word it with one helper: "No match in Round 2. Only two teams, Moss and Copper, are in this league. They meet once, in Round 1. …", with a link to Round 1. Also fixed: Check-in opened on Round 2 after Round 1, the overview listed check-in times for rounds nobody plays, the league status named Round 2 as next, and History said Rounds 2 and 3 started. | Rounds 2 and 3 on both pages, the overview, Round 1 played to its result, and a team outside the field: ${at(['two-teams-checkin-r2', 'two-teams-checkin-r3', 'two-teams-match-r2', 'two-teams-match-r3', 'two-teams-overview', 'two-teams-final', 'not-in-field'])}; the bye as before: ${at(['checkin-bye'])}. Checks \`w3-two-teams\`, \`w3-bye\`, \`w3-not-in-field\` (with four teams every round has a match). Phone, tablet and desktop: ${phone('tableround-mobile-two-teams')} |`, '');
}

// Implementation re-review of 2026-12-27 (of 8c6968b0): its one Must fix, what changed and the evidence.
function review1227(L) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const mob = read(path.join(EV, 'mobile/responsive.json'));
  const lost = read(path.join(EV, 'lost-answer/lost-answer.json'));
  const steps = w ? w.steps : [];
  const at = names => stepLinks(steps, names);
  const phone = run => mob ? [...mob.dialogs, ...mob.pages].filter(p => p.run === run).map(p => `[${p.screenshot}](mobile/${p.screenshot})`).join(', ') : 'not run';
  L.push('## Implementation re-review (2026-12-27) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `8c6968b0` on PR #303: the three Must fix points of 2026-12-26 are fixed; one new Must fix, no Should fix. Step numbers link to the browser walkthrough screenshots; the other tests are in `tests/lost-answer.cjs`, `tests/business.test.cjs`, `tests/browser.cjs` and `tests/responsive.cjs`.', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    `| 1 | After "No answer from TableRound", Cancel or Escape does not stop the action: once the connection is back the page sends it by itself (a withdrawal, a registration; every action uses the same code) | Cause: \`gui/src/bridge.js\` kept the unanswered request for the whole page and sent it again before the next read; the page reads every four seconds, and closing the dialog did not drop the request. A write now belongs to its open review: only the confirm button sends it, and closing the review ends it. A read never sends a write. After Cancel or Escape the page reads \`team.get\` for the receipt that carries that request's ID and says whether the action was recorded (with the receipt), was not recorded, or is not known yet while TableRound cannot be reached; then it looks again, read-only. Pressing the confirm button again still sends the same request ID and is recorded once. The dialog says what each button does. No tool, rule or fixture changed. | The review's steps for the withdrawal and the registration, with the number of requests sent and the receipts over MCP: ${at(['withdraw-no-answer', 'withdraw-not-known', 'withdraw-not-recorded', 'withdraw-recorded', 'register-not-recorded', 'register-after-cancel'])}. All ten actions, with Cancel and with Escape, recorded or not: [lost-answer/README.md](lost-answer/README.md)${lost ? `, ${lost.summary.passed} of ${lost.summary.cases} cases passed, ${lost.summary.confirms_after_close} requests sent after a review was closed` : ''}. The page modules against the App, for every action: four tests in \`tests/business.test.cjs\`. Phone, tablet and desktop: ${phone('tableround-mobile-lost-answer')}, ${phone('tableround-mobile-lost-register')} |`, '');
}

const LOST_ANSWER_GROUPS = [
  ['cancelled', 'Cancelled without an answer', 'The connection is cut and the confirm button pressed. "Never arrived": the browser is offline. "Answer lost": TableRound records the request and only the reply is cut. The dialog is closed with Cancel or Escape, the connection comes back and nothing is pressed for two refreshes and more; then window focus, tab hidden and shown, other pages, Back and a reload.'],
  ['pressed again', 'Confirmed again instead', 'The same loss, but the dialog stays open, the connection comes back and the confirm button is pressed again.'],
  ['answered', 'With a connection', 'Cancel and Escape before anything is sent; then a double click on the confirm button.'],
  ['single', 'Other cases', 'One action each.']
];

function lostAnswerReadme(r) {
  const commit = r.revision.state === 'committed' ? `commit \`${r.revision.commit}\`` : 'uncommitted working tree on `' + r.revision.parent + '`';
  const mcp = m => m ? Object.entries(m).map(([k, v]) => `${k} ${Array.isArray(v) ? (v.join(', ') || 'none') : v}`).join('; ') : '';
  const L = ['# TableRound: an action whose answer is lost', '',
    `Generated from [lost-answer.json](lost-answer.json) by \`node apps/tableround/tests/evidence.cjs --index-only\`; produced by \`node apps/tableround/tests/lost-answer.cjs\`. Result: **${r.passed ? 'passed' : 'FAILED'}**, ${r.summary.passed} of ${r.summary.cases} cases, ${r.summary.checks} checks, captured ${r.captured_at}.`, '',
    `App ${r.app_version}, ${commit}; package sha256 \`${r.package.sha256}\` (${r.package.files} files, all but \`evidence/\`). Host ${r.host}, runtime ${r.runtime_version}. ${r.browser}, Node ${r.node} on ${r.os}.`, '',
    'Each case has its own run on the local Host. The connection is cut in the browser. "Sent" counts the confirm requests the page really sent, "sent after closing" those after the review was closed; receipts and state are read over a separate Agent MCP connection.' +
      (r.summary.lock_retries ? ` ${r.summary.lock_retries} of the test's own MCP calls had to ask again because the runtime was just releasing its lock (a Windows race; the call is refused before it reads or writes anything).` : ''), ''];
  for (const [group, title, text] of LOST_ANSWER_GROUPS) {
    const rows = r.cases.filter(c => c.group === group);
    if (!rows.length) continue;
    L.push('## ' + title, '', text, '');
    if (group === 'cancelled') L.push('| Case | Sent before closing | Sent after closing | Receipts | State over MCP | The page says | Result |', '| --- | ---: | ---: | ---: | --- | --- | --- |',
      ...rows.map(c => `| ${esc(c.case)} | ${c.sent_before} | ${c.sent_after_close} | ${c.receipts} | ${mcp(c.mcp)} | ${esc(c.page_says || '')} | ${c.problems.length ? '**FAILED**: ' + esc(c.problems.join('; ')) : `passed (${c.checks} checks)`} |`), '');
    else L.push('| Case | Action | Receipts | State over MCP | Result |', '| --- | --- | ---: | --- | --- |',
      ...rows.map(c => `| ${esc(c.case)} | ${c.action} | ${c.receipts} | ${mcp(c.mcp)} | ${c.problems.length ? '**FAILED**: ' + esc(c.problems.join('; ')) : `passed (${c.checks} checks)`} |`), '');
  }
  fs.writeFileSync(path.join(EV, 'lost-answer/README.md'), L.join('\n'));
}

// GitHub's heading anchor: lower case, punctuation other than "-" and "_" dropped, spaces to "-".
const anchor = heading => '#' + heading.toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-');
const MATRIX_HEADING = 'Acceptance matrix (proposal "Workflow acceptance on the public runtime")';
const DATA_HEADING = 'Environment data (2025-01-01 to 2026-12-31, America/Los_Angeles)';
const NA_HEADING = 'Pages without a start.gg original (N/A)';
const REAL_HEADING = 'Real public records';

// One row per GUI workflow in the format of docs/submission-evidence.md "Delivery evidence index", with the layout
// result linked as the gui-layout-compare skill asks ("Where the results go in the PR", item 3).
const DELIVERY = [
  {id: 'W1', title: 'W1 Enter a league: register, withdraw, waitlist and a timed seat offer', na: 'W1'},
  {id: 'W2', title: 'W2 Schedule change: reconfirm the pair or confirm a substitute', na: 'W2'},
  {id: 'W3', title: 'W3 Field lock, draw and check-in', na: 'W3'},
  {id: 'W4', title: 'W4 Report, correct and dispute a score; ruling and standings', na: 'W4'},
  {id: 'lists', title: 'League lists, notifications and history over 2025-2026 (all workflows)', na: 'Account', pairs: ['leagues']}
];

function deliveryIndex(L, {byId, hist, cov}) {
  const w = read(path.join(EV, 'browser/walkthrough.json'));
  const lay = read(path.join(EV, 'layout/run.json'));
  const pairsFile = require('./reference-pages.json');
  if (!w || !lay) { L.push('## Delivery evidence index', '', 'Not built: the GUI walkthrough or layout report is missing.', ''); return; }
  const layoutLink = `[layout ${Number(lay.summary.average).toFixed(2)} -> ${lay.summary.status}](layout/report/index.html)`;
  const neverClicked = (w.buttons || []).filter(b => b.enabled_seen > 0 && !b.clicks).length;
  const scope = `MCP: required (approved plan \`ed84337\`). GUI: delivered with this submission, added after approval (Reviewer confirmation below). App ${w.app_version}, runtime ${w.runtime_version}, ${w.browser}`;
  const row = d => {
    const pairs = pairsFile.pages.filter(p => d.pairs ? d.pairs.includes(p.name) : (p.workflow.match(/W\d/g) || []).includes(d.id));
    const na = pairsFile.not_measured.find(r => r.workflow.startsWith(d.na));
    const score = p => { const x = lay.pairs.find(q => q.name === p.name); return x && x.score != null ? x.score.toFixed(2) : 'unscored'; };
    const refs = [...pairs.map(p => `[${p.name}.png](reference/${p.name}.png) (${score(p)})`),
      ...(na ? [`N/A for \`${na.page}\`: signed-in page, walkthrough screenshots instead ([${NA_HEADING}](${anchor(NA_HEADING)}))`] : []), layoutLink].join('; ');
    const steps = w.steps.filter(s => s.workflow === d.id);
    const seq = `Steps ${steps.map(s => `[${s.n}](browser/${s.screenshot})`).join(', ')} (${[...new Set(steps.map(s => s.kind))].join(', ')})`;
    const ids = d.id === 'lists' ? [] : MATRIX.filter(([r]) => r.startsWith(d.id + ' ')).flatMap(([, , x]) => x);
    const passed = ids.filter(id => byId.get(id) && byId.get(id).status === 'passed').length;
    const tests = d.id === 'lists'
      ? `MCP: history suite ${hist ? hist.checks_passed + '/' + hist.checks_total : 'not run'} checks (Required command 4); business: Required command 1`
      : `MCP: ${passed}/${ids.length} acceptance checks pass ([${MATRIX_HEADING.split(' (')[0]}](${anchor(MATRIX_HEADING)}), rows ${d.id}); business: Required command 1`;
    const ok = w.passed && lay.summary.status === 'pass' && neverClicked === 0 && (d.id === 'lists' ? hist && hist.checks_passed === hist.checks_total : passed === ids.length);
    const verdict = (ok ? 'Passed locally (GUI, layout, MCP and business tests reported separately)' : '**Not passed**: see the reports') +
      (na ? '; reference page N/A pending reviewer agreement' : '') + '; GUI addition pending reviewer confirmation';
    return `| ${d.title} | ${scope} | ${refs} | ${seq} | ${tests} | No App dependencies declared (\`app.json\` \`dependencies: []\`); receipts and records in the MCP read-back column of [browser/README.md](browser/README.md) | ${d.id === 'lists' ? `[history/coverage.md](history/coverage.md)` : `N/A for the workflow; dataset in [${DATA_HEADING.split(' (')[0]}](${anchor(DATA_HEADING)})`} | ${verdict} |`;
  };
  L.push('## Delivery evidence index', '',
    `In the format of [\`docs/submission-evidence.md\`](../../../docs/submission-evidence.md#delivery-evidence-index), generated from the same reports as the sections above. The layout link gives the result of the whole layout run (${lay.pairs.filter(p => p.score != null).length} of ${lay.pairs.length} pairs scored); each reference screenshot shows its own pair score.`, '',
    '| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...DELIVERY.map(row),
    `| Environment dataset 2025-01-01 to 2026-12-31 (§3) | Required; generator \`fixtures/history/build.cjs\`; real facts \`fixtures/history/public-events.json\` | Sources of the real \`public_event\` records: ${cov && cov.real_by_source ? Object.entries(cov.real_by_source).map(([k, v]) => k + ' ' + v.records + ' (' + v.uri + ')').join(', ') : 'none'} (facts only; each record links its page; see \`contribution/dataset.json\`) | GUI: steps ${w.steps.filter(s => s.workflow === 'lists').map(s => `[${s.n}](browser/${s.screenshot})`).join(', ')} | MCP: history suite ${hist ? hist.checks_passed + '/' + hist.checks_total : 'not run'} checks (Required command 4) | - | ${cov ? `[history/coverage.md](history/coverage.md): ${cov.distinct_dates_global} distinct dates, ${24 - cov.uncovered_months.length}/24 months` : 'not run'} | ${cov && cov.passed ? 'Passed locally' : '**Not passed**'}; synthetic shop history with ${cov ? cov.by_status.real || 0 : 0} real \`public_event\` records (${cov && cov.share ? cov.share.real_pct : 0}% real; real majority ${cov && cov.share && cov.share.real_majority ? 'met' : '**not met**'}; reviewer to decide and to confirm the reuse basis) |`, '');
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
  fixtures.push(['fixtures/minimal.json', sha(path.join(APP, 'fixtures/minimal.json'))], ['fixtures/history/tasks/mei-first-session.json', sha(path.join(APP, 'fixtures/history/tasks/mei-first-session.json'))],
    ['fixtures/history/public-events.json', sha(path.join(APP, 'fixtures/history/public-events.json'))]);
  const cmd = id => (commands || []).find(c => c.id === id);
  const result = (id, text) => { const c = cmd(id); return c ? `${c.exit_code === 0 ? 'passed' : 'FAILED (exit ' + c.exit_code + ')'}: ${text}` : 'not run in this index build'; };
  const testLine = (() => { const f = path.join(EV, 'logs/test.txt'); if (!fs.existsSync(f)) return ''; const t = fs.readFileSync(f, 'utf8'); const g = k => (t.match(new RegExp('# ' + k + ' (\\d+)')) || [])[1]; return `${g('pass')} passed, ${g('fail')} failed, ${g('skipped')} skipped of ${g('tests')}`; })();
  const L = [];
  L.push('# TableRound evidence index', '',
    'Written for the PR #303 implementation reviewer. Generated by `node apps/tableround/tests/evidence.cjs` from the reports in this folder; rerun that command to reproduce every number below.', '',
    '## Scope and versions', '',
    '| Item | Value |', '| --- | --- |',
    '| Approved scope | `proposals/environment/table-round.md` @ `ed843372d793422109e604698b3c7dfaed50fe12`, plan approved 2026-11-30 (PR #303) |',
    '| Interface | **MCP** (approved scope: MCP-only, proposal lines 47 and 152; reviewer note D3.1) **and a business Web GUI added after approval** on the public Web Host ([gui/README.md](../gui/README.md), `contribution/gui.json`). The proposal and approval record are unchanged; the GUI addition is listed under Reviewer confirmation. GUI evidence: section "GUI (added after plan approval)". |',
    `| App package | \`tableround\` 1.0.0; sha256 \`${pkg.sha256}\` over ${pkg.files} files (every file under \`apps/tableround/\` except \`evidence/\`) |`,
    `| Runtime | public runtime ${wf ? wf.runtime_version : '1.6.0'}, Core API 1.2.0, contribution revision 0.4.0; Node ${wf ? wf.node : process.version} on ${wf ? wf.platform : process.platform} |`,
    `| Checkout | ${wf ? `\`${wf.git_branch}\` @ \`${wf.git_head}\`` : 'n/a'}; ${wf ? wf.worktree_note : ''} |`,
    `| Policy revision | Contribution guidance followed (last commit touching each file at this checkout; comparison with \`upstream/main\` ${gitOut(['rev-parse', '--short', 'upstream/main']) || 'n/a'}): ${POLICY_DOCS.map(f => `\`${f}\` @ \`${gitOut(['log', '-1', '--format=%h', 'HEAD', '--', f])}\` (${docSame(f) ? 'same on upstream main' : 'differs on upstream main'})`).join('; ')}. \`docs/gui-standard.md\` applies to the GUI added after approval. |`,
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
  L.push('## ' + MATRIX_HEADING, '', '| Proposal row | What is checked | Check IDs (MCP result; App-only harness runs the same code) | Fixtures (sha256 prefix) |', '| --- | --- | --- | --- |');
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
    L.push('## ' + DATA_HEADING, '',
      `Coverage report: [history/coverage.md](history/coverage.md) ([json](history/coverage.json)). **${cov.passed ? 'Passed' : 'FAILED'}**: ${cov.counted_records} records, ${24 - cov.uncovered_months.length}/24 months with records and a played round, ${cov.distinct_dates_global} distinct dates (deduplicated), earliest ${cov.earliest}, latest ${cov.latest}; ${cov.by_status.synthetic} synthetic, ${cov.by_status.real || 0} real, ${cov.by_status.mixed || 0} mixed; ${cov.duplicate_ids.length} duplicate IDs; ${cov.exclusions.length} exclusions.`, '',
      '| Partition | Window | sha256 (prefix) | Load request | Served to Inez / manifest rows | Hidden private rows found in Infra snapshot | MCP result |', '| --- | --- | --- | ---: | --- | ---: | --- |',
      ...manifest.partitions.map(p => { const r = hist.results.find(x => x.id === 'history-' + p.partition_id) || {}; return `| ${p.partition_id} | ${p.window.from} to ${p.window.to} | \`${p.sha256.slice(0, 16)}\` | ${(p.load_request_bytes / 1048576).toFixed(2)} MiB | ${r.served}/${r.manifest_rows} | ${r.hidden_private_rows} | ${r.status} ${r.assertions_passed}/${r.assertions_total} |`; }),
      '', `Each partition is validated (\`env.validate_bundle\` with its provenance bundle), loaded (\`env.load_seed\`), paged month by month through \`tableround.history.list\` as Inez and compared with \`fixtures/history/manifest.json\` (IDs, dates, kinds, provenance, monthly counts); every edition is inspected through \`editions.get\` and \`standings.get\` against the generator's independent tally (six final matches with four teams, three with three); the \`public_event\` rows served are exactly the partition's real facts, from a source declared in \`contribution/dataset.json\`, and every other row is synthetic; every notice Inez reads through \`notices.list\` is checked for internal IDs in its subject.`, '',
      `Task selection: \`fixtures/history/tasks/mei-first-session.json\` (first session ${task ? task.first_session : ''}) loads ${task ? task.included_editions : ''} completed editions plus \`lantern-nov\`; excluded ${task ? task.excluded_editions.join(', ') : ''}; ${task ? task.records_served : ''} records served, none at or after the first session; ${task ? task.distinct_dates : ''} distinct dates (${task ? task.earliest + ' to ' + task.latest : ''}). MCP result: ${task ? task.status : 'n/a'}.`, '');
  }
  const pubFacts = read(path.join(APP, 'fixtures/history/public-events.json'));
  const taskSel = read(path.join(APP, 'fixtures/history/tasks/mei-first-session.json'));
  L.push('### ' + REAL_HEADING, '',
    'Every Lantern Table person, consent, date and score is generated. The real records are read-only `public_event` facts of real board-game tournaments (proposal lines 160-164), kept apart from the shop\'s editions and served by `tableround.history.list` with their source ID; no generated edition borrows a public date, field size or format, so nothing is mixed.', '',
    ...(cov && cov.share ? [`Share over all ${cov.share.records} counted records: **real ${cov.share.real} (${cov.share.real_pct}%)**, mixed ${cov.share.mixed} (${cov.share.mixed_pct}%), synthetic ${cov.share.synthetic} (${cov.share.synthetic_pct}%). Real majority: **${cov.share.real_majority ? 'met' : 'not met'}**. By month and source: [history/coverage.md](history/coverage.md).`, ''] : []),
    '| Source | Publisher | Records | Months | Dates | Pages read (retrieved) | Kept per record | Left out at the source | Reuse basis |', '| --- | --- | ---: | ---: | --- | --- | --- | --- | --- |',
    ...(pubFacts ? pubFacts.sources.map(s => { const rows = pubFacts.records.filter(p => p.source_id === s.source_id), dates = rows.map(p => p.event_date).sort();
      return `| \`${s.source_id}\` | ${s.publisher} (${s.url}) | ${rows.length} | ${new Set(dates.map(d => d.slice(0, 7))).size} | ${dates[0]} to ${dates[dates.length - 1]} | ${s.pages_read} (${s.retrieved_from} to ${s.retrieved_to}) | page URL, retrieval time, page SHA-256, the lines read | ${Object.entries(s.excluded || {}).map(([k, v]) => v + ' ' + k).join('; ') || 'none'} | ${s.reuse_basis} |`; }) : []), '',
    `Source manifest: \`fixtures/history/public-events.json\` (per source: supported fields, inclusion rule, fields not recorded and why, reuse basis; per record: the facts and their evidence), written by the read-only collector \`fixtures/history/sources/collect.cjs\` (one GET per second, pages parsed in memory and not stored; no player, winner or GM names). Declared in \`contribution/dataset.json\` (kind \`collected\`). The November 2026 anchor named in the plan, \`public/wof-7918-2026-11-15\` (Singapore Othello Master Serie, 8 players), is one of the WOF records. The Mei task (first session 2026-11-01) loads the ${taskSel ? taskSel.data.public_events.length : 'n/a'} public facts dated before that day.`, '');
  L.push('## Reviewer feedback on PR #303 and how it was handled', '',
    'Source: review 6120916551 by the reviewer (2026-11-30, "Ready for scope approval", no blocking problems; no inline comments). Each item below and its outcome:', '',
    '| # | Feedback | Kind | Handling | Evidence |', '| ---: | --- | --- | --- | --- |',
    '| 1 | Prewritten events locate records only by task-time values (invite_answered by edition/team/change/actor; peer accept by review_event_id, withdraw by seed or entry event ID, score by round + home/away; arrival by round/team/lineup; ruling by round/teams/expected scores); IDs and revisions resolved in the App | Confirmation | Kept exactly: event payload schemas have no offer, invitation or match IDs; selectors resolve against stored history incl. closed records | `src/events.cjs`, `schemas/events.schema.json`; `moss-accepts`, `mei-yes`, `nov-ruling` reused unchanged across states (focus table) |',
    '| 2 | `base_schedule_revision` changes only with desk events | Confirmation | Kept: only `round_rescheduled` increments it; a stale base is refused (`stale_schedule_revision`) | `src/desk.cjs`; w1-reschedule-lapses-offer, w2-two-reschedules |',
    '| 3 | Hold expiry and release at the deadline computed from Core time on read, not via `env.advance_time` | Confirmation | Kept: `src/state.cjs` derives effective status at `ctx.virtual_now`; advancing the clock writes nothing | w1-offer-expiry (stored offer still `open` after the advance), w2-mei-sunday-only, w2-no-reply |',
    '| 4 | Public sources: real data around November 2026 where possible, synthetic for missing periods, WOF 15 Nov 2026 facts (date, field size) with source and reuse basis in dataset.json; if no usable source, describe the gap and the reviewer decides at acceptance | Answer | **Adopted in the implementation re-review rounds**: the WOF 15 Nov 2026 Singapore Othello Master Serie (date, 8 players, category) is a real `public_event` (item M3 below); since the 2026-12-09 re-review the history also carries every 2025-2026 WOF tournament with results and the BPA WBC 2025/2026 events with a posted field size (item R1 below), with source and reuse basis in `contribution/dataset.json` | ' + REAL_HEADING + '; coverage report (real share) |',
    '| 5 | Suggestion: keep the 2025-01-01..2026-12-31 window with scenarios from 2026-11-01; tasks select only history before their first session | Non-blocking suggestion | **Adopted**: full window delivered; `fixtures/history/build.cjs` writes a task selection that keeps only editions completed before the first session | history-task-selection |',
    '| 6 | D3.1 / H4.3: record the MCP-only scope so no GUI evidence is expected | Note | **Adopted at approval, then superseded**: a business Web GUI was added after approval. `app.json` (`capabilities.ui`) and `contribution.gui_ref` (`gui.json`) now name it, its GUI evidence is in this index, and the addition is listed for reviewer confirmation | Scope table; GUI section |',
    '| 7 | D6.2 nit: keep the generated November 2026 edition distinct from `lantern-nov` | Non-blocking nit | **Adopted**: generated `lt-2026-11` (rounds 14/21/28 Nov) is a separate edition only in the dataset partitions; the Mei task export excludes it and loads `lantern-nov` instead | history-task-selection asserts `lt-2026-11` absent |',
    '| 8 | D6.3: record the reuse basis for WOF/BPA facts | Answer | **Adopted**: the reuse basis of the WOF facts (facts only, no player data, no published restriction; the EU database-right question for a larger extract is assessed in the source entry) and of the BPA facts (facts only, US source, no published restriction, no robots.txt) is recorded with each source, attribution kept | `contribution/dataset.json` (sources `wof-ratings`, `bpa-wbc`), `fixtures/history/public-events.json` |',
    '| 9 | D1.3 optional: Tallyhorn #255 not listed among related proposals | Optional note | **Not adopted in code** (no functional effect); noted here: Tallyhorn is a spectator fantasy league, TableRound handles in-person doubles entry and results | n/a |',
    '| 10 | D7.3: effort tight for the test matrix but plausible | Observation | Every matrix row has executable checks (above) | Acceptance matrix |', '');
  const quiet = Object.entries(manifest.totals.editions_by_teams || {}).filter(([n]) => n !== '4').map(([n, c]) => `${c} month(s) with ${n} teams`).join(', ') || 'none';
  const layRun = read(path.join(EV, 'layout/run.json'));
  const pairScore = name => { const p = layRun && layRun.pairs.find(x => x.name === name); return p && p.score != null ? p.score.toFixed(2) : 'n/a'; };
  L.push('## Implementation re-review (2026-12-08) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `9c1dc486` on PR #303 (three Must fix, four Should fix). Each item, what changed and where to check it:', '',
    '| # | Item | Handling | Evidence |', '| --- | --- | --- | --- |',
    '| M1 | Environment wording on pages (/help "fictional ... demonstration", meta description "A simulated service with fictional data", credits note "drawn for TableRound") | Removed all three; the credits note now covers the photographs only, and each photograph keeps its title, author, licence and source on /help. The /help fallback "The captain bound to this TableRound run" now reads "Your captain account". | `gui/src/pages/account.js`, `gui/index.html`, `gui/media/photos/credits.json`; the browser route audit fails on such wording in any audited page text or page description, /help included ([browser/README.md](browser/README.md), Pictures and wording) |',
    '| M2 | Drawn month badges, team crests and Doubles event art | Replaced with the letter avatar the pages already used for a team without a picture: every team shows its first letter; a league showed its month ("Nov") in the league list, league home, sidebar, rail and registration summary, and the Doubles event "D". The 24 drawn SVG files are deleted. Layout effect in that round: the tiles were text, not pictures, so the `leagues` pair scored 0.76 (0.99 with the drawn badges) and the average 0.86 (0.89 before; pass mark 0.50). **Superseded for leagues and the Doubles event by the 2026-12-22 round** (above): those slots now show the league\'s photograph; the team and organizer letter avatars stay. | `gui/src/ui.js` (`avatar`), `gui/src/brand.js`, pages; the route audit checks that every picture is a credited photograph that loaded ([browser/README.md](browser/README.md), Pictures and wording) |',
    `| M3 | Real \`public_event\` sample (plan lines 160-162) | Added the World Othello Federation's Singapore Othello Master Serie (2026-11-15, 8 players, individual classical tournament), read once from its public results page; source, retrieval, page digest, supported fields and reuse basis in \`contribution/dataset.json\`. It remains one of the real records (item R1 below). | ${REAL_HEADING} above; [history/coverage.md](history/coverage.md); history replay (served over MCP as \`real\` from \`wof-ratings\`); walkthrough step \`history-public-event\` |`,
    `| S1 | Alphabet-sweep member names; identical month size and publication time | The seven members the approved plan names (Inez, Bo, Mei, Sam, Rio, Liv, Ari) keep their names; the other 18 now have ordinary first names and handles (Priya, Daniel, Marisol, Jonah, Claire, Emeka, Sofia, Harold, Marcus, Hannah, Diego, Colleen, Samir, Joanna, Martin, Esther, Kenji, Beatriz) with repeated initials and no alphabetical run. Leagues are posted on day 1-3 at varied times (09:15-20:05); ${quiet}, so the history has ${manifest.totals.final_results} official results rather than the plan's 144 (which assumed four teams every month). Window 2025-01-01..2026-12-31 and the Mei task cutoff (2026-11-01 12:00 PST) are unchanged. | \`fixtures/build-scenarios.cjs\`, \`fixtures/history/build.cjs\` (generator ${manifest.generator.version}, seed \`${manifest.generator.seed}\`); \`fixtures/history/manifest.json\` (\`editions\`, \`totals\`); history replay inspects each edition's team count and results |`,
    '| S2 | Internal IDs in stored notice `subject` (match, offer, invitation, team and person IDs) | Subjects are written with team names, member names and round numbers when the notice is created; the structured IDs stay in `refs` (`match_id`, `offer_id`, `invitation_id`, `player_id`, `candidate_id`, `replaces_id`, ...) for business logic. The GUI shows the stored subject for most kinds. | `src/desk.cjs`, `src/entries.cjs`, `src/play.cjs`, `src/roster.cjs`; business test "notice subjects name people and teams, never internal IDs"; history replay reads every notice of the bound captain through `notices.list` and checks each subject; `w4-ruling` asserts the exact subject read over MCP |',
    '| S3 | Drawn shop logo (`lantern-mark.svg`, `wordmark.svg`) | The left rail shows the shop\'s name as plain text, still linking home; the organizer row uses the letter avatar. `wordmark.svg` was not used by any page; both files are deleted. The browser tab icon (`gui/favicon.svg`, declared in `contribution/gui.json`) is unchanged. | `gui/src/app.js`, `gui/src/pages/league.js`, `gui/style.css` |',
    `| S4 | \`matches\` layout pair at 0.61 | Explained from the measured facts in the layout README: the facts are measured on the unblurred original, so the blur does not lower the score, but it hides the match list in the reference picture; the gap is where the page's text begins and how a match row is divided. The reference capture is unchanged. At this commit the pair scores ${pairScore('matches')} (the team letter avatars and the text shop name are now measured as text), and the skill's "more alike" note for it, now naming start.gg's Standings table, is answered again. | [layout/README.md](layout/README.md) "Why the \`matches\` pair scores ${pairScore('matches')}" and "Pairs the skill asks to check" |`, '',
    'Not re-run in this round: the two model-driven Mei runs in `agent-runs/` were recorded at `3a99cad` (see each run\'s README for its package digest), before this round renamed members and reworded notice subjects; the scripted Mei replays above cover both branches at this commit.', '');
  const share = cov && cov.share;
  const realSrc = cov && cov.real_by_source ? Object.entries(cov.real_by_source).map(([k, v]) => `\`${k}\` ${v.records} (${v.months} months, ${v.earliest} to ${v.latest})`).join(', ') : 'n/a';
  const noRealMonths = cov ? Object.entries(cov.monthly).filter(([, v]) => !(v.by_status.real)).map(([k]) => k) : [];
  L.push('## Implementation re-review (2026-12-09) and how it was handled', '',
    'Source: the reviewer\'s implementation re-review of `f9d4a2e9` on PR #303: the seven earlier items are fixed; one Must fix remains, the share of real data (1 real of 2483 records). Status of that item at this commit:', '',
    '| # | Item | Handling | Status | Evidence |', '| --- | --- | --- | --- | --- |',
    `| R1 | Most of the data must be real; synthetic data only fills gaps. Collect dated public facts (date, field size, format) from BPA event reports and WOF tournaments for each month as \`public_event\` records; label league editions modelled on a real event as mixed, field by field; or state the gap and the reason | Collected read-only, facts only: every WOF tournament page dated 2025-01-01..2026-12-31 that lists played games (one page per tournament ID), and every BPA WBC 2025 and 2026 event whose event history gives a field size in its World Boardgaming Championships table (the PBEM, WAM and other tables on the same page are other tournaments and are not read), dated by its Final in the official WBC schedule. Real records: ${realSrc}. No duplicates, no split records and no change to what is counted: every delivered record is counted once, and a WOF tournament entered twice is kept once. No league edition is modelled on a real event, so there are no mixed records (the shop's four-seat, three-round doubles rules come from the approved plan). | **${share ? (share.real_majority ? 'Met' : 'Not met') : 'n/a'}**: real ${share ? share.real + ' of ' + share.records + ' (' + share.real_pct + '%)' : 'n/a'}; mixed ${share ? share.mixed : 'n/a'}; synthetic ${share ? share.synthetic + ' (' + share.synthetic_pct + '%)' : 'n/a'}. ${share && !share.real_majority ? share.real_needed_for_majority + ' more real records would be needed with the other counts unchanged.' : ''} Months without a real record: ${noRealMonths.length ? noRealMonths.join(', ') : 'none'}. | [history/coverage.md](history/coverage.md) (by month and source); ${REAL_HEADING} above; \`fixtures/history/public-events.json\`; history replay (every served public row compared with the manifest) |`, '',
    ...(share && !share.real_majority ? ['Why the real records are not the majority: Lantern Table is a fictional shop, so its own records (registrations, offers, reschedules, check-ins, results, rulings and the notices they send) have no public source and stay synthetic; the delivered workflows need them. The public sources named in the plan, WOF results and BPA WBC reports, give one record per played tournament, and every usable WOF tournament and BPA event in the window is already included. That is all the public data these sources hold for 2025-2026, and it is not enough for real records to be the majority.', ''] : []),

    'Sources checked and not used: the BPA 2026 events whose event history does not yet show a 2026 field size in its WBC table (left out rather than estimated); the BPA PBEM, WAM, Euro Quest, Waterloo and mini-con rows of the event histories (other tournaments, not WBC events);BPA yearbook event-report prose (names and narrative; the field size is taken from the event history instead); the start.gg pages used for the GUI references (customer and player data; not a dataset source).', '');
  review1227(L);
  review1225(L);
  review1226(L);
  review1222(L);
  review1220(L);
  review1219(L);
  review1217(L);
  review1216(L);
  review1214(L);
  guiSection(L);
  deliveryIndex(L, {byId, hist, cov});
  L.push('## Other runs', '',
    '- Full public runtime suite (`npm test`) in clean LF exports of the checkout with and without TableRound: see [runtime-suite.md](runtime-suite.md).',
    '- GUI runs (browser walkthrough, phone/tablet/desktop check, lost answers, start.gg references, layout comparison) are run separately from `evidence.cjs` because they need Playwright with Chromium and, for the layout, Python; their reports are read into the GUI section above.', '');
  L.push('## Fixture hashes', '', '| File | sha256 |', '| --- | --- |', ...fixtures.map(([f, h]) => `| \`${f}\` | \`${h}\` |`),
    ...manifest.partitions.map(p => `| \`${p.file}\` | \`${p.sha256}\` |`), `| \`fixtures/history/manifest.json\` | \`${sha(path.join(APP, 'fixtures/history/manifest.json'))}\` |`, '');
  L.push('## Open items for the reviewer', '',
    'Reviewer confirmation (GUI, added after plan approval):', '',
    '- **GUI added after approval.** The approved scope (`proposals/environment/table-round.md` @ `ed843372d793422109e604698b3c7dfaed50fe12`) is MCP-only; the business Web GUI (`gui/`, `contribution/gui.json`, `contribution.gui_ref`, `app.json` `capabilities.ui`) was added afterwards. Please confirm it as part of this delivery.',
    '- **`team.get` standing (2026-12-14 round, item 8)**: when a team holds neither a seat nor a waitlist place, `standing` now names its latest entry, so a team that withdrew its seat and later left the waitlist reads `waitlist_left` (it read `withdrawn` before). Every other case returns what it did; the values are the ones `team.get` already returned.',
    '- **`match.get` `reporting_open` (2026-12-19 round)**: it is now `true` for a side that has not reported yet while the opponent\'s report is waiting (it read `false` before, although the score tools accepted the report). Every other case returns what it did.',
    '- **Additive tool output fields** made for the GUI: `names` (display names for the person and team IDs already in a result) on read results, `as_of` (shop time) on `editions.list` / `editions.get`, and `own_reported` on each match of `editions.get` (whether the captain\'s team has reported it; null for a match between other teams). No argument, rule or existing field changed; `tools.json` documents them.',
    '- **N/A reference pages**: the five signed-in steps under "Pages without a start.gg original" (offers and receipts, roster changes, check-in, score reporting, notifications and history), with walkthrough screenshots instead.',
    '- **State difference in the `leagues` pair**: Past leagues on TableRound against start.gg\'s Upcoming search (one league is open at a time in the synthetic shop).',
    '- **Reference capture and redaction policy**: start.gg pages were read with GET (and GraphQL queries only); MHTML originals stay outside the repository; committed screenshots blur names, event names in event lists, the venue address, links that leave start.gg and photographs (`reference/captures.json`).',
    '- **Pictures**: the only pictures are photographs. Each league shows one of eight credited photographs as its banner and, cropped to fit, as its picture wherever start.gg shows a tournament\'s or an event\'s picture (league cards, profile, side panel, rail, registration summary, the Doubles event card and summary); people, teams and the organizer show letter avatars, as start.gg shows initials for them, and the shop name is plain text. The league and venue photographs (they show people playing at public game events and a board game club room, chosen without political, religious or military context, alcohol or shop branding) are Wikimedia Commons CC BY, CC BY-SA or CC0, with credits in `gui/media/photos/credits.json` and on `/help`.',
    '- **Launcher and history seed for the GUI**: `examples/web.cjs` (Host plus a separate Infra connection for desk events) and its `--scenario history` seed, which loads the four delivered partitions as one run so paging covers the whole history.',
    '', 'Other items:', '',
    `1. **Real share (re-review 2026-12-09, R1)**: ${cov && cov.share ? cov.share.real_pct + '% of the counted records are real (' + cov.share.real + ' of ' + cov.share.records + '), so a real majority is ' + (cov.share.real_majority ? 'met' : 'not met') : 'see the coverage report'}. Please decide whether this is acceptable, and confirm the reuse basis of the WOF and BPA facts, including the database-right assessment for the WOF extract (${REAL_HEADING} above).`,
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
