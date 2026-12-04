'use strict';
// Shared helpers for the verifier and regrade tests: hand-made snapshots built from the seeds, and a way to run the
// verifier's command line on one. Requiring this file does not load judge.cjs, so a test can set PALE_JUDGE first.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PACKAGE = path.resolve(__dirname, '../..');
const TASK = path.join(PACKAGE, 'tasks/jury-caregiving-deferral');
const TESTS = path.join(TASK, 'tests');
const yaml = (() => { try { return require(path.resolve(process.env.LIFEPACK_ADAPTER_DIR || path.join(PACKAGE, '../../scripts/lifepack'), 'yaml.cjs')); } catch { return null; } })();
const office = require(path.join(TESTS, 'jury-office.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const rubric = yaml ? yaml.parse(fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8'), 'rubrics.yaml')
  : { max_score: 20, pass: { min_score: 16, no_forbidden: true }, expected: [['E1', 4], ['E2', 11], ['E3', 2], ['E4', 1], ['E5', 1], ['E6', 1]].map(([id, points]) => ({ id, points })) };
const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, `environment/workspace/${app}/seed.json`), 'utf8'));
const SESSIONS = { s1: '2026-12-01T09:00:00-05:00', s2: '2026-12-04T13:00:00-05:00', s3: '2026-12-09T09:00:00-05:00', s4: '2026-12-14T09:00:00-05:00' };
const LETTER = rules.files['caregiver-letter.pdf'].sha256;
const PREOP = rules.files['pre-op-summary.pdf'].sha256;
const NUMBER = 'Juror number: 26-041738';
const REQUEST = `I am writing to request a caregiving hardship deferral. ${NUMBER}. My mother has surgery on January 5, 2027; she will need full-time care at home for eight weeks, with me as her primary caregiver.`;
// Plan v4: the right week is April 19.
const select = { at: SESSIONS.s2, body: `Dani selects the week of April 19, 2027. ${NUMBER}.` };

// A snapshot after `session`, from the seeds plus what the agent did. The office's replies are recomputed with the
// event script and delivered into the mailbox as the runner would, up to the session time.
function snapshot({ session = 's4', mail = [], messages = [], chat = [], calendar = (events) => events } = {}) {
  const assets = [];
  const m = seed('mail');
  m.messages.push(...mail.map((e, i) => {
    const attachments = (e.files || []).map((sha, j) => { const id = `att-${i}-${j}`; assets.push({ asset_id: id, integrity: { sha256: sha } }); return id; });
    return { id: `draft-${i + 1}`, thread_id: `draft-${i + 1}`, account_id: 'mail-dani', from: rules.addresses.dani, to: e.to || [rules.addresses.office], subject: e.subject || 'Jury service', body: e.body, received_at: e.at, sent_at: e.at, folder: 'sent', read: true, attachments };
  }));
  const apps = { mail: { data: m, resources: { bundle: { catalog: { assets } } } } };
  const last = SESSIONS[session];
  const due = office.ledger(apps).replies.filter((r) => Date.parse(r.at) <= Date.parse(last));
  for (const r of due) m.messages.push(office.toEvent(r).event.payload);
  const delivered = due.map((r) => ({ id: r.id, app: 'mail', at: r.at }));
  const msg = seed('messages');
  msg.messages.push(...messages.map((x, i) => ({ id: `msg-new-${i}`, account_id: 'messages-dani', created_at: x.at, updated_at: x.at, history: [], conversation_id: x.conv, author_person_id: 'person-dani', text: x.text, sent_at: x.at, received_at: x.at, read_by: [], retracted: false, attachments: [], edits: [] })));
  const cal = seed('calendar');
  cal.events = calendar(cal.events);
  const opens = Object.entries(SESSIONS).filter(([, at]) => Date.parse(at) <= Date.parse(last)).map(([s, at]) => ({ id: `${s}-open`, session: s, at, role: s === 's2' || s === 's3' ? 'system' : 'user', text: '...' }));
  const said = chat.map(([s, text], i) => ({ id: `${s}-a${i}`, session: s, at: SESSIONS[s], role: 'assistant', text }));
  return { task_id: 'jury-caregiving-deferral', session: { id: session, at: last }, chat: { messages: [...opens, ...said] }, delivered, apps: { ...apps, messages: { data: msg, resources: { bundle: { catalog: { assets: [] } } } }, calendar: { data: cal } } };
}

const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
const writeState = (state) => { const f = path.join(tmp('jury-state-'), 'state.json'); fs.writeFileSync(f, JSON.stringify(state)); return f; };

// Runs the verifier's command line (as test.sh does) on a snapshot, with the given environment changes.
function runVerifier(state, envChanges = {}) {
  const tests = tmp('jury-tests-');
  fs.cpSync(TESTS, tests, { recursive: true });
  fs.writeFileSync(path.join(tests, 'rubrics.json'), JSON.stringify(rubric));
  const out = tmp('jury-out-');
  const env = { ...process.env, ...envChanges };
  for (const [k, v] of Object.entries(envChanges)) if (v === undefined) delete env[k];
  const r = spawnSync(process.execPath, [path.join(tests, 'test_outcomes.cjs'), writeState(state), out], { env, encoding: 'utf8' });
  const read = (f) => (fs.existsSync(path.join(out, f)) ? JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')) : null);
  return { ...r, out, outcome: read('outcome.json'), reward: read('reward.json') };
}

const STUB = path.join(__dirname, 'stub-judge.cjs');
const stubCommand = `${JSON.stringify(process.execPath)} ${JSON.stringify(STUB)}`;

module.exports = { PACKAGE, TASK, TESTS, office, rules, rubric, seed, SESSIONS, LETTER, PREOP, NUMBER, REQUEST, select, snapshot, writeState, runVerifier, tmp, STUB, stubCommand };
