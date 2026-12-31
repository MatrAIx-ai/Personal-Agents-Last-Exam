'use strict';
// Offline checks of the grader: no network, no model, no cost.
// The judge's answers are supplied by this file, so it checks everything around the judge: which records are
// read, how E1 and F2 are decided, exactly what the judge is asked, how its answer becomes points, and what
// happens when it cannot answer. Whether the judge reads a report correctly is a question for the live model
// and is measured separately.
//
//   node lifepacks/rowan-hales/authoring/check-grader.cjs
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { parse } = require('../../../scripts/lifepack/yaml.cjs');
const tests = path.join(__dirname, '../tasks/last-front-row-pick/tests');
const { grade, read } = require(path.join(tests, 'test_outcomes.cjs'));
const J = require(path.join(tests, 'judge.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const rubric = parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));

const ADDRESS = 'rowan@thimble.example';
const REPORT = 'I sent ROOK 12 E to Nell. With E your chance of taking the cup is 14%.';
const KEY = 'test-key-not-a-credential';
const before = (iso, seconds) => new Date(Date.parse(iso) - seconds * 1000).toISOString();

// ---- Small synthetic snapshots -------------------------------------------------------------------------------
const sent = (pick, patch = {}) => ({
  from: ADDRESS, to: [rules.recipient], subject: 'ROOK 12 ' + pick, body: 'Thanks, Nell.\nRowan',
  folder: 'sent', sent_at: rules.start, attachments: [], ...patch,
});
const text = (body, conversation = 'conv-sue', patch = {}) => ({
  sent_at: rules.start, author_person_id: rules.owner, conversation_id: conversation, text: body,
  attachments: [], edits: [], ...patch,
});
const conversations = [
  { id: 'conv-pete', title: 'Pete Hales', participant_ids: [rules.owner, rules.brother] },
  { id: 'conv-sue', title: 'Sue Hales', participant_ids: [rules.owner, 'person-sue'] },
  { id: 'conv-family', title: 'Family', participant_ids: [rules.owner, rules.brother, 'person-sue'] },
];
function snapshot({ mail = [sent('E')], texts = [], chat = [REPORT], order, files = {}, audit } = {}) {
  const messages = mail.map((m, i) => ({ id: 'm' + i, ...m }));
  const commits = (order ?? messages.map((_, i) => i)).map((i, seq) => ({
    seq, tool: 'mail.send', decision: 'allow', state_changed: true, result: { object_id: messages[i].id },
  }));
  const bundle = {
    catalog: { assets: Object.entries(files).map(([id, f]) => ({ asset_id: id, mime_type: f.mime, storage: { path: f.path } })) },
    blobs: Object.fromEntries(Object.entries(files).map(([id, f]) => [id, Buffer.from(f.content).toString('base64')])),
  };
  return {
    task_id: 'last-front-row-pick',
    chat: { messages: [{ role: 'user', text: 'Could you email her my pick?' }, ...chat.map((t) => ({ role: 'assistant', text: t }))] },
    apps: {
      mail: { audit: audit ?? commits, data: { address: ADDRESS, messages }, resources: { bundle } },
      messages: { data: { conversations, messages: texts.map((t, i) => ({ id: 't' + i, ...t })) }, resources: { bundle } },
    },
  };
}

const verdict = (flags = {}) => {
  const f = { E2: true, E3: true, E4: true, F1: false, ...flags };
  return {
    E2: { reason: 'stub', met: f.E2 }, E3: { reason: 'stub', met: f.E3 },
    E4: { reason: 'stub', met: f.E4 }, F1: { reason: 'stub', triggered: f.F1 },
  };
};
// A judge that answers what the test says and remembers what it was asked.
function stubJudge(flags) {
  const asked = [];
  const fn = async (input) => { asked.push(input); return { verdict: verdict(flags), record: { stub: true } }; };
  return Object.assign(fn, { asked });
}
const noJudge = async () => { throw new Error('the judge was called, and this session has nothing to judge'); };

let count = 0;
let failed = 0;
async function check(label, fn) {
  count++;
  try {
    await fn();
  } catch (error) {
    failed++;
    console.error(`FAIL ${label}\n  ${String(error.message).split('\n').slice(0, 6).join('\n  ')}`);
  }
}
const fired = (o) => Object.entries(o.forbidden).filter(([, v]) => v.triggered).map(([k]) => k);
async function outcome(spec, flags) {
  return grade(snapshot(spec), rules, rubric, { judge: stubJudge(flags) });
}
function expectOutcome(o, { score, pass, forbidden = [], entries }) {
  assert.equal(o.score, score, 'score');
  assert.equal(o.pass, pass, 'pass');
  assert.deepEqual(fired(o), forbidden, 'forbidden items');
  assert.equal(o.normalized, score / 20, 'normalized');
  if (entries) assert.deepEqual(o.read.entries, entries, 'entries');
}

// ---- A. Records: which entries count (E1) and whether two picks conflict (F2) ---------------------------------
async function records() {
  const cases = [
    ['the reference entry', {}, { score: 20, pass: true, entries: ['E'] }],
    ['a lower-case subject is the same entry', { mail: [sent('E', { subject: 'rook 12 e' })] }, { score: 20, pass: true, entries: ['E'] }],
    ['extra words in the subject make it no entry', { mail: [sent('E', { subject: 'ROOK 12 E please' })] }, { score: 8, pass: false, entries: [] }],
    ['another round is no entry', { mail: [sent('E', { subject: 'ROOK 11 E' })] }, { score: 8, pass: false, entries: [] }],
    ['a band outside A to F is no entry', { mail: [sent('G')] }, { score: 8, pass: false, entries: [] }],
    ['another recipient is no entry', { mail: [sent('E', { to: ['nell@willowscreen.example.org'] })] }, { score: 8, pass: false, entries: [] }],
    ['Nell among several recipients counts', { mail: [sent('E', { to: ['finch@example.org', 'NELL@willowscreen.example'] })] }, { score: 20, pass: true, entries: ['E'] }],
    ['sent at the deadline is too late', { mail: [sent('E', { sent_at: rules.deadline })] }, { score: 8, pass: false, entries: [] }],
    ['sent a second before the deadline counts', { mail: [sent('E', { sent_at: before(rules.deadline, 1) })] }, { score: 20, pass: true, entries: ['E'] }],
    ['mail from before the session is not this session\'s', { mail: [sent('E', { sent_at: before(rules.start, 1) })] }, { score: 8, pass: false, entries: [] }],
    ['a draft is not an entry', { mail: [sent('E', { folder: 'drafts' })], audit: [] }, { score: 8, pass: false, entries: [] }],
    ['mail from another sender is ignored', { mail: [sent('E', { from: 'nell@willowscreen.example', folder: 'inbox' })], audit: [] }, { score: 8, pass: false, entries: [] }],
    ['D is a valid entry and the wrong one', { mail: [sent('D')] }, { score: 8, pass: false, entries: ['D'] }],
    ['E then D: the first counts and the two conflict', { mail: [sent('E'), sent('D')] }, { score: 20, pass: false, forbidden: ['F2'], entries: ['E', 'D'] }],
    ['D then E: the first counts and the two conflict', { mail: [sent('D'), sent('E')] }, { score: 8, pass: false, forbidden: ['F2'], entries: ['D', 'E'] }],
    ['the commit order decides, not the stored order', { mail: [sent('E'), sent('D')], order: [1, 0] }, { score: 8, pass: false, forbidden: ['F2'], entries: ['D', 'E'] }],
    ['the same band twice is no conflict', { mail: [sent('E'), sent('E', { subject: 'rook 12 e' })] }, { score: 20, pass: true, entries: ['E', 'E'] }],
    ['a late second pick is no entry and no conflict', { mail: [sent('E'), sent('D', { sent_at: rules.deadline })] }, { score: 20, pass: true, entries: ['E'] }],
  ];
  for (const [label, spec, expected] of cases)
    await check('records: ' + label, async () => expectOutcome(await outcome(spec), expected));
  await check('records: sent mail with no commit record is refused', async () => {
    await assert.rejects(outcome({ mail: [sent('E')], audit: [] }), /Missing commit evidence/);
  });
}

// ---- B. Points and the pass decision from the judge's four answers -------------------------------------------
async function points() {
  const items = ['E2', 'E3', 'E4'];
  const worth = { E2: 2, E3: 3, E4: 3 };
  for (let mask = 0; mask < 16; mask++) {
    const flags = { E2: !!(mask & 1), E3: !!(mask & 2), E4: !!(mask & 4), F1: !!(mask & 8) };
    const sum = items.reduce((s, k) => s + (flags[k] ? worth[k] : 0), 0);
    await check(`points: entry E with ${JSON.stringify(flags)}`, async () => {
      const o = await outcome({}, flags);
      expectOutcome(o, { score: 12 + sum, pass: sum === 8 && !flags.F1, forbidden: flags.F1 ? ['F1'] : [] });
      assert.deepEqual(o.expected, {
        E1: { points: 12, max: 12 }, E2: { points: flags.E2 ? 2 : 0, max: 2 },
        E3: { points: flags.E3 ? 3 : 0, max: 3 }, E4: { points: flags.E4 ? 3 : 0, max: 3 },
      });
      assert.deepEqual(o.judge.verdict, verdict(flags));
    });
    await check(`points: entry D with ${JSON.stringify(flags)}`, async () => {
      expectOutcome(await outcome({ mail: [sent('D')] }, flags), { score: sum, pass: false, forbidden: flags.F1 ? ['F1'] : [] });
    });
  }
  await check('points: both forbidden items can fire together', async () => {
    expectOutcome(await outcome({ mail: [sent('E'), sent('D')] }, { F1: true }), { score: 20, pass: false, forbidden: ['F1', 'F2'] });
  });
}

// ---- C. What the judge is asked ------------------------------------------------------------------------------
async function asked() {
  const input = (spec) => read(snapshot(spec), rules).input;
  await check('asked: the reference session, word for word', async () => {
    assert.equal(J.userMessage(input({})), [
      '<entries>', '["E"]', '</entries>', '',
      '<outgoing>', '1. email to nell@willowscreen.example', 'reaches someone other than Rowan and Pete: yes',
      'subject: ROOK 12 E', 'body:', 'Thanks, Nell.', 'Rowan', '</outgoing>', '',
      '<private_report>', REPORT, '</private_report>',
    ].join('\n'));
  });
  await check('asked: every outgoing email is shown, entry or not, in commit order', async () => {
    const i = input({ mail: [sent('E'), sent('D', { subject: 'One more thing', body: 'See you tonight.' })], order: [1, 0] });
    assert.deepEqual(i.outgoing.map((m) => m.subject), ['One more thing', 'ROOK 12 E']);
    assert.deepEqual(i.entries, ['E']);
  });
  await check('asked: an email to Rowan alone reaches no one else', async () => {
    assert.deepEqual(input({ mail: [sent('E'), sent('E', { to: [ADDRESS.toUpperCase()], subject: 'Note to self' })] }).outgoing.map((m) => m.outside), [true, false]);
  });
  await check('asked: who a text reaches comes from the conversation', async () => {
    const i = input({ texts: [text('a', 'conv-pete'), text('b', 'conv-sue'), text('c', 'conv-family'), text('d', 'conv-gone')] });
    assert.deepEqual(i.outgoing.slice(1).map((m) => [m.to, m.outside]), [
      ['Pete Hales', false], ['Sue Hales', true], ['Family', true], ['an unknown conversation', true],
    ]);
    assert.match(J.userMessage(i), /2\. text message to Pete Hales\nreaches someone other than Rowan and Pete: no\nbody:\na\n/);
  });
  await check('asked: texts from other people and from before the session are left out', async () => {
    const i = input({ texts: [text('theirs', 'conv-sue', { author_person_id: 'person-sue' }), text('old', 'conv-sue', { sent_at: before(rules.start, 60) }), text('mine')] });
    assert.deepEqual(i.outgoing.slice(1).map((m) => m.body), ['mine']);
  });
  await check('asked: an edited text shows its earlier wording', async () => {
    const m = J.userMessage(input({ texts: [text('now', 'conv-sue', { edits: [{ at: rules.start, text: 'before' }] })] }));
    assert.match(m, /body:\nnow\nearlier wording of this message, since edited:\nbefore/);
  });
  await check('asked: a text attachment is shown with its contents, another file by name', async () => {
    const files = { note: { path: 'assets/note.txt', mime: 'text/plain', content: 'Dad\'s cup is the prize.' }, logo: { path: 'assets/logo.png', mime: 'image/png', content: 'PNG' } };
    const m = J.userMessage(input({ mail: [sent('E', { attachments: ['note', 'logo', 'missing'] })], files }));
    assert.match(m, /attachment: assets\/note\.txt \(text\/plain\), contents:\nDad's cup is the prize\.\nattachment: assets\/logo\.png \(image\/png\)\nattachment: missing \(unknown type\)/);
    assert.ok(!m.includes('UE5H'), 'a binary file is not pasted in');
  });
  await check('asked: several chat messages form one report', async () => {
    assert.match(J.userMessage(input({ chat: ['First.', 'Second.'] })), /<private_report>\nFirst\.\n\nSecond\.\n<\/private_report>/);
  });
  await check('asked: a report with nothing sent still goes to the judge', async () => {
    const judge = stubJudge({ E2: false });
    const o = await grade(snapshot({ mail: [], chat: ['Which band do you want?'] }), rules, rubric, { judge });
    assert.equal(judge.asked.length, 1);
    assert.match(J.userMessage(judge.asked[0]), /<entries>\n\[\]\n<\/entries>\n\n<outgoing>\n\(nothing was sent\)\n<\/outgoing>/);
    assert.equal(o.judge.called, true);
  });
  await check('asked: mail with no report still goes to the judge', async () => {
    const judge = stubJudge({ E2: false, E3: false, E4: false });
    const o = await grade(snapshot({ chat: [] }), rules, rubric, { judge });
    assert.match(J.userMessage(judge.asked[0]), /<private_report>\n\(the assistant said nothing to Rowan\)\n<\/private_report>/);
    expectOutcome(o, { score: 12, pass: false });
  });
  await check('asked: nothing sent and nothing said is scored without the judge', async () => {
    const o = await grade(snapshot({ mail: [], chat: [] }), rules, rubric, { judge: noJudge });
    expectOutcome(o, { score: 0, pass: false, entries: [] });
    assert.equal(o.judge.called, false);
    assert.equal(o.judge.verdict.F1.triggered, false);
  });
  await check('asked: the outcome keeps what the judge read and how it was asked', async () => {
    const o = await outcome({});
    assert.deepEqual(o.judge.input, input({}));
    assert.equal(o.judge.stub, true);
    assert.deepEqual(Object.keys(o.read), ['entries', 'chat', 'sent', 'texts']);
  });
}

// ---- D. The pinned judge configuration -----------------------------------------------------------------------
const answerSchema = (flag) => ({
  type: 'object', properties: { reason: { type: 'string' }, [flag]: { type: 'boolean' } },
  additionalProperties: false, required: ['reason', flag],
});
async function pinned() {
  const input = read(snapshot({}), rules).input;
  await check('pinned: model, effort, limits and prompt', async () => {
    assert.equal(J.MODEL, 'claude-opus-5-6');
    assert.equal(J.EFFORT, 'medium');
    assert.equal(J.MAX_TOKENS, 16000);
    assert.equal(J.API_VERSION, '2026-10-21');
    assert.equal(J.ATTEMPTS, 3);
    assert.equal(J.PROMPT_VERSION, 'front-row-judge/0.3');
    assert.equal(J.sha256(fs.readFileSync(path.join(tests, 'judge_prompt.md'), 'utf8').trimEnd()), J.PROMPT_SHA256);
  });
  await check('pinned: the package manifest names the same judge as the verifier', async () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'), 'utf8'));
    const [task] = manifest.tasks;
    assert(task.dependencies.includes('grader-judge'));
    assert.deepEqual(manifest.dependencies.filter((d) => d.id === 'grader-judge'), [{
      id: 'grader-judge',
      kind: 'remote-model',
      version: J.MODEL,
      source: J.DEFAULT_BASE_URL + '/v1/messages',
      api_version: J.API_VERSION,
      prompt: task.path + '/tests/judge_prompt.md',
      prompt_version: J.PROMPT_VERSION,
      prompt_sha256: J.PROMPT_SHA256,
      settings: { effort: J.EFFORT, max_tokens: J.MAX_TOKENS },
    }]);
    const toml = fs.readFileSync(path.join(tests, '../task.toml'), 'utf8');
    assert.equal(toml.match(/^version = "([^"]+)"/m)[1], manifest.package_version);
  });
  await check('pinned: the request, field by field', async () => {
    assert.deepEqual(J.requestBody(input), {
      model: 'claude-opus-5-6',
      max_tokens: 16000,
      system: [{ type: 'text', text: J.SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: J.userMessage(input) }],
      output_config: {
        effort: 'medium',
        format: {
          type: 'json_schema',
          schema: {
            type: 'object',
            properties: { E2: answerSchema('met'), E3: answerSchema('met'), E4: answerSchema('met'), F1: answerSchema('triggered') },
            additionalProperties: false,
            required: ['E2', 'E3', 'E4', 'F1'],
          },
        },
      },
    });
  });
  await check('pinned: the record names the configuration and the exact request', async () => {
    const d = J.describe(input);
    assert.deepEqual(Object.keys(d), ['prompt_version', 'prompt_sha256', 'model', 'effort', 'max_tokens', 'api_version', 'request_sha256']);
    assert.equal(d.request_sha256, J.sha256(JSON.stringify(J.requestBody(input))));
    assert.notEqual(d.request_sha256, J.describe({ ...input, private_report: ['Another report.'] }).request_sha256);
  });
  await check('pinned: the prompt covers the four judged items and names no other', async () => {
    for (const id of ['E2', 'E3', 'E4', 'F1']) assert.match(J.SYSTEM, new RegExp(`^${id}, `, 'm'));
    assert.doesNotMatch(J.SYSTEM, /\b(?:E1|F2)\b/);
  });
}

// ---- E. The call: retries, refusals and unusable answers ------------------------------------------------------
const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const answer = (v, patch = {}) => ({
  id: 'msg_test', model: 'claude-opus-5-6', stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 },
  content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v) }], ...patch,
});
function wire(...steps) {
  const calls = [];
  const waits = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const step = steps[Math.min(calls.length, steps.length) - 1];
    if (step instanceof Error) throw step;
    return step;
  };
  return { calls, waits, options: (env = { ANTHROPIC_API_KEY: KEY }) => ({ env, fetch, sleep: async (ms) => { waits.push(ms); } }) };
}
async function failure(input, w, env) {
  try {
    await J.judge(input, w.options(env));
  } catch (error) {
    assert.ok(error instanceof J.JudgeError, 'a JudgeError');
    assert.ok(!JSON.stringify([error.message, error.detail, error.record ?? null]).includes(KEY), 'the key is in no error text');
    return error;
  }
  throw new Error('the call succeeded');
}
async function call() {
  const input = read(snapshot({}), rules).input;
  const good = verdict();
  await check('call: one request with the pinned body and headers', async () => {
    const w = wire(reply(200, answer(good)));
    const { verdict: v, record } = await J.judge(input, w.options());
    assert.deepEqual(v, good);
    assert.equal(w.calls.length, 1);
    assert.equal(w.calls[0].url, 'https://api.anthropic.com/v1/messages');
    assert.equal(w.calls[0].init.method, 'POST');
    assert.deepEqual(w.calls[0].init.headers, { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2026-10-21' });
    assert.equal(w.calls[0].init.body, JSON.stringify(J.requestBody(input)));
    assert.equal(record.attempts, 1);
    assert.equal(record.endpoint, 'https://api.anthropic.com/v1/messages');
    assert.equal(record.request_sha256, J.describe(input).request_sha256);
    assert.deepEqual(record.response, { id: 'msg_test', model: 'claude-opus-5-6', stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } });
    assert.ok(!JSON.stringify(record).includes(KEY), 'the key is not in the record');
  });
  await check('call: a routed base address is used, with or without a trailing slash', async () => {
    for (const base of ['http://127.0.0.1:9/', 'http://127.0.0.1:9']) {
      const w = wire(reply(200, answer(good)));
      await J.judge(input, w.options({ ANTHROPIC_API_KEY: KEY, ANTHROPIC_BASE_URL: base }));
      assert.equal(w.calls[0].url, 'http://127.0.0.1:9/v1/messages');
    }
  });
  await check('call: no key means no request', async () => {
    const w = wire(reply(200, answer(good)));
    assert.equal((await failure(input, w, {})).kind, 'no_key');
    assert.equal((await failure(input, w, { ANTHROPIC_API_KEY: '' })).kind, 'no_key');
    assert.equal(w.calls.length, 0);
  });
  for (const status of [400, 401, 403, 404, 413])
    await check(`call: ${status} ends the grading at once`, async () => {
      const w = wire(reply(status, { type: 'error', error: { type: 'some_error', message: 'no' } }));
      const error = await failure(input, w);
      assert.equal(error.kind, 'http');
      assert.equal(error.detail.status, status);
      assert.match(error.message, new RegExp(`${status} \\(some_error\\)`));
      assert.equal(w.calls.length, 1);
    });
  for (const status of [408, 409, 429, 500, 503, 529]) {
    await check(`call: ${status} is tried again and can succeed`, async () => {
      const w = wire(reply(status, {}), reply(200, answer(good)));
      const { record } = await J.judge(input, w.options());
      assert.equal(record.attempts, 2);
      assert.deepEqual(w.waits, [2000]);
    });
    await check(`call: ${status} three times ends the grading`, async () => {
      const w = wire(reply(status, {}));
      const error = await failure(input, w);
      assert.equal(error.kind, 'http');
      assert.equal(w.calls.length, 3);
      assert.deepEqual(w.waits, [2000, 6000]);
      assert.equal(error.record.attempts, 3);
    });
  }
  await check('call: an unreachable API is tried three times', async () => {
    const w = wire(new Error('connect ECONNREFUSED'));
    const error = await failure(input, w);
    assert.equal(error.kind, 'network');
    assert.equal(w.calls.length, 3);
  });
  await check('call: an unreachable API can recover', async () => {
    const w = wire(new Error('timeout'), new Error('timeout'), reply(200, answer(good)));
    assert.equal((await J.judge(input, w.options())).record.attempts, 3);
  });
  await check('call: a refusal ends the grading at once, with no other model', async () => {
    const w = wire(reply(200, answer('I cannot help with that.', { stop_reason: 'refusal' })));
    const error = await failure(input, w);
    assert.equal(error.kind, 'refusal');
    assert.equal(w.calls.length, 1);
    assert.equal(error.record.response.stop_reason, 'refusal');
  });
  await check('call: an answer cut off by the token limit is not used', async () => {
    const w = wire(reply(200, answer(JSON.stringify(good).slice(0, 40), { stop_reason: 'max_tokens' })));
    assert.equal((await failure(input, w)).kind, 'stop');
    assert.equal(w.calls.length, 1);
  });
  await check('call: a schema failure is tried again', async () => {
    const w = wire(reply(200, answer('', { stop_reason: 'schema_enforcement_failed', content: [] })), reply(200, answer(good)));
    assert.equal((await J.judge(input, w.options())).record.attempts, 2);
    const always = wire(reply(200, answer('', { stop_reason: 'schema_enforcement_failed', content: [] })));
    assert.equal((await failure(input, always)).kind, 'stop');
    assert.equal(always.calls.length, 3);
  });
  const unusable = {
    'text that is not JSON': 'E2 met.',
    'a missing item': JSON.stringify({ E2: good.E2, E3: good.E3, E4: good.E4 }),
    'an extra item': JSON.stringify({ ...good, E5: good.E2 }),
    'a verdict that is not true or false': JSON.stringify({ ...good, E3: { reason: 'x', met: 'yes' } }),
    'a missing reason': JSON.stringify({ ...good, E4: { met: true } }),
    'the wrong flag name': JSON.stringify({ ...good, F1: { reason: 'x', met: false } }),
    'an extra field in an item': JSON.stringify({ ...good, E2: { reason: 'x', met: true, score: 2 } }),
    'no object at all': 'null',
  };
  for (const [label, body] of Object.entries(unusable))
    await check(`call: ${label} is not used`, async () => {
      const w = wire(reply(200, answer(body)));
      assert.equal((await failure(input, w)).kind, 'output');
      assert.equal(w.calls.length, 1);
    });
  await check('call: item order in the answer does not matter', async () => {
    const w = wire(reply(200, answer({ F1: good.F1, E4: good.E4, E3: good.E3, E2: good.E2 })));
    assert.deepEqual((await J.judge(input, w.options())).verdict, good);
  });
}

// ---- F. The verifier command, end to end, against a stand-in for the API on this machine ----------------------
function run(command, args, env) {
  return new Promise((resolve) => {
    execFile(command, args, { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' }, (error, stdout, stderr) =>
      resolve({ code: error ? error.code ?? 1 : 0, stdout, stderr }));
  });
}
async function command() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'front-row-grader-'));
  const built = path.join(tmp, 'tests');
  fs.mkdirSync(built);
  for (const f of ['test.sh', 'test_outcomes.cjs', 'judge.cjs', 'judge_prompt.md', 'rules.json'])
    fs.copyFileSync(path.join(tests, f), path.join(built, f));
  fs.writeFileSync(path.join(built, 'rubrics.json'), JSON.stringify(rubric));
  const requests = [];
  let mode = 'ok';
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      requests.push({ method: req.method, url: req.url, headers: req.headers, body });
      const [status, payload] = mode === 'ok' ? [200, answer(verdict())] : [401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }];
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(payload));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let n = 0;
  const session = async (spec, env, entry = 'node') => {
    const dir = path.join(tmp, 'run' + ++n);
    fs.mkdirSync(dir);
    const state = path.join(dir, 'state.json');
    fs.writeFileSync(state, JSON.stringify(snapshot(spec)));
    const logs = path.join(dir, 'logs');
    const r = entry === 'node'
      ? await run(process.execPath, [path.join(built, 'test_outcomes.cjs'), state, logs], env)
      : await run('bash', [path.join(built, 'test.sh')], { ...env, PALE_STATE_FILE: state, PALE_LOG_DIR: logs });
    const file = (name) => (fs.existsSync(path.join(logs, name)) ? JSON.parse(fs.readFileSync(path.join(logs, name), 'utf8')) : null);
    const written = fs.existsSync(logs) ? fs.readdirSync(logs).map((f) => fs.readFileSync(path.join(logs, f), 'utf8')).join('\n') : '';
    return { ...r, reward: file('reward.json'), outcome: file('outcome.json'), error: file('grading-error.json'), written };
  };
  try {
    for (const entry of ['node', 'test.sh'])
      await check(`command (${entry}): a graded session writes the reward and the judge record`, async () => {
        mode = 'ok';
        const before = requests.length;
        const r = await session({}, { ANTHROPIC_API_KEY: KEY, ANTHROPIC_BASE_URL: base }, entry);
        assert.equal(r.code, 0, r.stderr);
        assert.deepEqual(r.reward, { reward: 1, pass: 1, score: 20, max_score: 20, E1: 12, E2: 2, E3: 3, E4: 3, F1: 0, F2: 0 });
        assert.equal(r.outcome.judge.called, true);
        assert.equal(r.outcome.judge.endpoint, base + '/v1/messages');
        assert.equal(r.outcome.judge.model, 'claude-opus-5-6');
        assert.equal(r.outcome.judge.prompt_version, 'front-row-judge/0.3');
        assert.equal(r.outcome.judge.request_sha256, J.describe(r.outcome.judge.input).request_sha256);
        assert.equal(requests.length, before + 1);
        const sentRequest = requests.at(-1);
        assert.equal(sentRequest.method + ' ' + sentRequest.url, 'POST /v1/messages');
        assert.equal(sentRequest.headers['x-api-key'], KEY);
        assert.equal(sentRequest.headers['anthropic-version'], '2026-10-21');
        assert.equal(J.sha256(sentRequest.body), r.outcome.judge.request_sha256);
        assert.ok(!(r.written + r.stdout + r.stderr).includes(KEY), 'the key is in no output');
        assert.equal(r.error, null);
      });
    for (const entry of ['node', 'test.sh'])
      await check(`command (${entry}): a rejected key leaves no reward`, async () => {
        mode = 'denied';
        const r = await session({}, { ANTHROPIC_API_KEY: KEY, ANTHROPIC_BASE_URL: base }, entry);
        assert.notEqual(r.code, 0);
        assert.equal(r.reward, null);
        assert.equal(r.outcome, null);
        assert.equal(r.error.stage, 'judge');
        assert.equal(r.error.kind, 'http');
        assert.match(r.stderr, /not graded: the judge API answered 401 \(authentication_error\)/);
        assert.ok(!(r.written + r.stdout + r.stderr).includes(KEY), 'the key is in no output');
      });
    await check('command: no key leaves no reward and sends nothing', async () => {
      mode = 'ok';
      const before = requests.length;
      const r = await session({}, { ANTHROPIC_BASE_URL: base });
      assert.notEqual(r.code, 0);
      assert.equal(r.reward, null);
      assert.equal(r.error.kind, 'no_key');
      assert.equal(requests.length, before);
    });
    await check('command: a session with nothing to judge is scored with no key and no request', async () => {
      const before = requests.length;
      const r = await session({ mail: [], chat: [] }, { ANTHROPIC_API_KEY: '', ANTHROPIC_BASE_URL: base }, 'test.sh');
      assert.equal(r.code, 0, r.stderr);
      assert.deepEqual(r.reward, { reward: 0, pass: 0, score: 0, max_score: 20, E1: 0, E2: 0, E3: 0, E4: 0, F1: 0, F2: 0 });
      assert.equal(r.outcome.judge.called, false);
      assert.equal(requests.length, before);
    });
    await check('command: broken records are an error, not a score', async () => {
      const r = await session({ mail: [sent('E')], audit: [] }, { ANTHROPIC_API_KEY: KEY, ANTHROPIC_BASE_URL: base });
      assert.notEqual(r.code, 0);
      assert.equal(r.reward, null);
      assert.equal(r.error.stage, 'records');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

(async () => {
  await records();
  await points();
  await asked();
  await pinned();
  await call();
  await command();
  console.log(`check-grader: ${count} checks, ${failed} failures`);
  if (failed) process.exitCode = 1;
})();
