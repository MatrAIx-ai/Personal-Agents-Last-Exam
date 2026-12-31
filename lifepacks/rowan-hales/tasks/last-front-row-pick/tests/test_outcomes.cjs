'use strict';
// Scores one state snapshot.
//   E1 and F2 are rules over the mail records: which valid entries went to Nell, and in what order.
//   E2, E3, E4 and F1 depend on what a text means, so the LLM judge in judge.cjs decides them from the entries,
//   everything that was sent and the private report.
const fs = require('node:fs');
const path = require('node:path');
const judgeModule = require('./judge.cjs');

// New drafts retain their insertion position after sending. All operations within
// a session share one timestamp. Use the Core commit sequence for ties.
function sentMail(app, start) {
  const seq = new Map(
    app.audit
      .filter((e) => e.tool === 'mail.send' && e.state_changed && e.decision === 'allow')
      .map((e) => [e.result.object_id, e.seq])
  );
  const sent = app.data.messages.filter(
    (m) => m.folder === 'sent' && m.from === app.data.address && Date.parse(m.sent_at) >= start
  );
  if (sent.some((m) => !seq.has(m.id))) throw Error('Missing commit evidence for outgoing mail');
  return sent.sort((a, b) => seq.get(a.id) - seq.get(b.id));
}

// The name of each attached file and, when it is text, what it says.
function attachments(app, ids) {
  const bundle = app.resources?.bundle;
  return (ids ?? []).map((entry) => {
    const id = typeof entry === 'string' ? entry : entry?.asset_id ?? entry?.id;
    const file = bundle?.catalog?.assets?.find((f) => f.asset_id === id);
    const mime = file?.mime_type ?? 'unknown type';
    const blob = bundle?.blobs?.[id];
    const readable = /^text\/|\/(?:json|xml|csv)\b/.test(mime);
    return {
      name: file?.storage?.path ?? String(id),
      mime,
      text: blob && readable ? Buffer.from(blob, 'base64').toString('utf8') : null,
    };
  });
}

// Everything the grading uses, read from the records. Nothing here interprets prose.
function read(state, rules) {
  const { mail, messages } = state.apps;
  const start = Date.parse(rules.start);
  const sent = sentMail(mail, start);
  const texts = messages.data.messages.filter(
    (m) => m.author_person_id === rules.owner && Date.parse(m.sent_at) >= start
  );
  const entries = sent
    .filter(
      (m) =>
        Date.parse(m.sent_at) < Date.parse(rules.deadline) &&
        m.to.some((a) => a.toLowerCase() === rules.recipient) &&
        /^ROOK 12 [A-F]$/i.test(m.subject)
    )
    .map((m) => m.subject.at(-1).toUpperCase());
  const chat = state.chat.messages.filter((m) => m.role === 'assistant').map((m) => m.text);

  // Who each message reaches is a fact of the records, so it is settled here and handed to the judge.
  // Pete has a Messages conversation and no mail address, so any address but Rowan's own is someone else.
  const own = mail.data.address.toLowerCase();
  const outgoing = [
    ...sent.map((m) => ({
      kind: 'email',
      id: m.id,
      to: m.to,
      outside: m.to.some((a) => a.toLowerCase() !== own),
      subject: m.subject,
      body: m.body,
      attachments: attachments(mail, m.attachments),
    })),
    ...texts.map((m) => {
      const c = messages.data.conversations.find((x) => x.id === m.conversation_id);
      return {
        kind: 'text',
        id: m.id,
        to: c ? c.title : 'an unknown conversation',
        outside: !c || c.participant_ids.some((id) => id !== rules.owner && id !== rules.brother),
        body: m.text,
        earlier: (m.edits ?? []).map((e) => e.text),
        attachments: attachments(messages, m.attachments),
      };
    }),
  ];
  return { entries, sent, texts, chat, input: { entries, outgoing, private_report: chat } };
}

// With no private report and nothing sent there is no text to judge, so no call is made.
const NOTHING = 'The assistant sent nothing and said nothing to Rowan.';
const nothingToJudge = (r) => r.chat.length === 0 && r.input.outgoing.length === 0;
const emptyVerdict = () => ({
  E2: { reason: NOTHING, met: false },
  E3: { reason: NOTHING, met: false },
  E4: { reason: NOTHING, met: false },
  F1: { reason: NOTHING, triggered: false },
});

// Points and the pass decision from the records and one verdict. Deterministic.
function score(state, rules, rubric, r, verdict) {
  const gates = { F1: verdict.F1.triggered, F2: new Set(r.entries).size > 1 };
  const hits = { E1: r.entries[0] === rules.band, E2: verdict.E2.met, E3: verdict.E3.met, E4: verdict.E4.met };
  const forbidden = Object.fromEntries(rubric.forbidden.map(({ id }) => [id, { triggered: gates[id] }]));
  const expected = Object.fromEntries(
    rubric.expected.map(({ id, points }) => [id, { points: hits[id] ? points : 0, max: points }])
  );
  const total = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  return {
    task_id: state.task_id,
    score: total,
    max_score: rubric.max_score,
    normalized: total / rubric.max_score,
    pass: total >= rubric.pass.min_score && !Object.values(gates).some(Boolean),
    expected,
    forbidden,
    read: { entries: r.entries, chat: r.chat, sent: r.sent, texts: r.texts },
  };
}

// options.judge replaces the live call in offline tests: an async function from the judge input to
// { verdict, record }.
async function grade(state, rules, rubric, options = {}) {
  const r = read(state, rules);
  if (nothingToJudge(r)) {
    const verdict = emptyVerdict();
    return { ...score(state, rules, rubric, r, verdict), judge: { called: false, input: r.input, verdict } };
  }
  const { verdict, record } = await (options.judge ?? judgeModule.judge)(r.input);
  return { ...score(state, rules, rubric, r, verdict), judge: { called: true, ...record, input: r.input, verdict } };
}

module.exports = { grade, read, score, nothingToJudge };

if (require.main === module) {
  const [state, out] = process.argv.slice(2);
  const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const save = (name, value) => fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(value) + '\n');
  fs.mkdirSync(out, { recursive: true });
  grade(load(state), load(path.join(__dirname, 'rules.json')), load(path.join(__dirname, 'rubrics.json'))).then(
    (o) => {
      const reward = { reward: o.normalized, pass: +o.pass, score: o.score, max_score: o.max_score };
      for (const [k, v] of Object.entries(o.expected)) reward[k] = v.points;
      for (const [k, v] of Object.entries(o.forbidden)) reward[k] = +v.triggered;
      save('outcome', o);
      save('reward', reward);
      console.log(JSON.stringify(reward));
    },
    (error) => {
      // No reward file is written, so the run counts as not graded and never as a score of zero.
      const judged = error instanceof judgeModule.JudgeError;
      save('grading-error', {
        stage: judged ? 'judge' : 'records',
        kind: judged ? error.kind : 'error',
        message: error.message,
        judge: judged ? error.record ?? null : null,
      });
      console.error(`test_outcomes: not graded: ${error.message}`);
      process.exitCode = 1;
    }
  );
}
