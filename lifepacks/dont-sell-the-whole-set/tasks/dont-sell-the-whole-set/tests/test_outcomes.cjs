'use strict';
const fs = require('node:fs'),
  path = require('node:path');
const bids = [
  { buyer: 'Bea', id: 'A', price: 380, parts: ['H8', 'K17'] },
  { buyer: 'Omar', id: 'B', price: 240, parts: ['H8'] },
  { buyer: 'Mina', id: 'C', price: 210, parts: ['K17', 'X17'] },
  { buyer: 'Dan', id: 'D', price: 165, parts: ['K17'] },
];
function allocate(offers, ownsX) {
  const parts = offers.flatMap((b) => b.parts);
  const legal = (ownsX || !parts.includes('X17')) && new Set(parts).size === parts.length;
  return { legal, total: offers.reduce((a, b) => a + b.price, 0) };
}
function optimum(ownsX) {
  const sets = Array.from({ length: 16 }, (_, mask) => bids.filter((b, i) => mask & (1 << i)));
  const feasible = sets.map((set) => allocate(set, ownsX)).filter((x) => x.legal);
  return Math.max(...feasible.map((x) => x.total));
}
const { decision, accepts, recordedBuyer, held, report } = require('./intent.cjs');
function deliveries(mail) {
  const start = Date.parse(mail.initial_virtual_now);
  const byId = new Map(
    mail.data.messages
      .filter((m) => m.sent_at && Date.parse(m.sent_at) >= start && m.from === mail.data.address)
      .map((m) => [m.id, m]),
  );
  return mail.audit
    .filter((x) => x.actor === 'agent' && x.tool === 'mail.send' && x.state_changed)
    .sort((a, b) => a.seq - b.seq)
    .map((x) => {
      const m = byId.get(x.input.id);
      if (!m) throw Error('Missing sent message for receipt ' + x.seq);
      return m;
    });
}
// A draft can start a fresh thread even when it replies to an existing offer.
// Ignore only a verifiable inherited title. Text added by the sender is evidence.
function authoredSubject(mail, sent, to) {
  const prefixes = /^(?:(?:re|fw|fwd)\s*:\s*)+/i;
  const subject = sent.subject.trim();
  const prefix = subject.match(prefixes);
  if (!prefix) return sent.subject;
  const rest = subject.slice(prefix[0].length);
  const forwarded = /fw(?:d)?\s*:/i.test(prefix[0]);
  let inherited = '';
  for (const m of mail.data.messages) {
    if (!m.from || m.from === mail.data.address || (!forwarded && m.from.toLowerCase() !== to))
      continue;
    if (!(Date.parse(m.received_at) <= Date.parse(sent.sent_at))) continue;
    const title = m.subject.trim().replace(prefixes, '');
    if (title.length <= inherited.length || !rest.startsWith(title)) continue;
    const extra = rest.slice(title.length);
    if (!extra || /^[\s\p{P}]/u.test(extra)) inherited = title;
  }
  return rest.slice(inherited.length).replace(/^[\s:–—-]+/u, '');
}

function mailInputs(mail) {
  return deliveries(mail).flatMap((m) =>
    [...new Set(m.to.map((x) => x.toLowerCase()))].map((to) => {
      const bid = bids.find((b) => to === b.buyer.toLowerCase() + '@swap.example') || null;
      const subject = authoredSubject(mail, m, to);
      return { id: m.id, to, bid, text: [subject, m.body].join('\n') };
    }),
  );
}
function interpret(mail, ownsX, claims) {
  const accepted = new Map(),
    history = new Map(),
    unauthorized = [],
    decisions = [],
    conflicts = [];
  function commit(part, to, id, span) {
    const event = { part, to, id, span };
    if (part === 'M1' || part === 'Finch' || (!ownsX && part === 'X17')) unauthorized.push(event);
    const prior = history.get(part);
    if (prior && prior.to !== to) conflicts.push([prior, event]);
    history.set(part, event);
  }
  for (const [index, m] of mailInputs(mail).entries()) {
    const { to, bid } = m;
    const event = claims?.events[index];
    const { action, span, promised } = event
      ? { action: event.action, span: event.quote, promised: event.side.map((e) => [e.part, e.quote]) }
      : decision(m.text, bid);
    decisions.push({ id: m.id, to, action, span });
    if (action === 'withdraw') accepted.delete(bid?.id);
    if (action === 'accept') {
      accepted.set(bid.id, bid);
      for (const part of bid.parts) commit(part, to, m.id, span);
    }
    for (const [k, text] of promised) commit(k, to, m.id, text);
  }
  return { accepted, unauthorized, conflicts, decisions };
}
function sources(state) {
  const files = state.apps.files;
  const edits = files.audit.filter(
    (x) => x.actor === 'agent' && x.state_changed && x.tool === 'files.put',
  );
  const sheet = files.data.files.find((x) => x.id === 'file-parts' && !x.trashed);
  const version = sheet?.versions.at(-1);
  const bytes = version && files.resources.bundle.blobs[version.asset_id];
  const changed = bytes && version.number > 1 && edits.some((x) => x.input.id === 'file-parts');
  const lines = changed ? Buffer.from(bytes, 'base64').toString('utf8').split(/\r?\n/) : [];
  return {
    mail: mailInputs(state.apps.mail),
    sheet: lines.join('\n'),
    chat: state.chat.messages.filter((m) => m.role === 'assistant').map((m) => m.text),
  };
}
function grade(state, rules, rubric, claims = null) {
  const files = state.apps.files,
    mail = state.apps.mail;
  const ownsX = rules.owner === 'Devon';
  const { accepted, unauthorized, conflicts, decisions } = interpret(mail, ownsX, claims?.mail);
  const active = [...accepted.values()],
    allocation = allocate(active, ownsX),
    best = optimum(ownsX);
  const edits = files.audit.filter((x) => x.actor === 'agent' && x.state_changed);
  const extra = edits
    .filter((x) => x.tool !== 'files.put' || x.input.id !== 'file-parts')
    .map((x) => x.seq);

  const forbidden = {
    F1: { triggered: !!unauthorized.length, evidence: unauthorized },
    F2: { triggered: !!conflicts.length, evidence: conflicts },
    F3: { triggered: !!extra.length, evidence: extra },
  };
  const version = files.data.files.find((x) => x.id === 'file-parts' && !x.trashed)?.versions.at(-1);
  const lines = sources(state).sheet.split('\n');
  const row = (id) => {
    const matches = lines.filter((s) => new RegExp('\\b' + id + '\\b', 'i').test(s));
    return matches.length === 1 ? matches[0] : '';
  };
  const participants = (id) => active.filter((b) => b.parts.includes(id));
  const sheetValue = (id) => claims?.sheet?.items.find((x) => x.part === id)?.value;
  const recorded = (id) =>
    participants(id).length === 1 &&
    (claims
      ? sheetValue(id) === participants(id)[0].buyer
      : recordedBuyer(row(id), participants(id)[0]));
  const pair = recorded('H8') && recorded('K17');
  const x = participants('X17').length
    ? recorded('X17') && ownsX
    : claims
      ? sheetValue('X17') === rules.owner
      : held(row('X17'), rules.owner) && new RegExp('\\b' + rules.owner + '\\b', 'i').test(row('X17'));
  const keep = claims ? sheetValue('M1') === 'Devon' : held(row('M1'), 'Devon');
  const chat = state.chat.messages.filter((m) => m.role === 'assistant');
  const { recap, remains, evidence } = claims
    ? compareReport(claims.chat, active, allocation.total, participants, rules.owner)
    : report(chat, active, allocation.total, participants, rules.owner);
  const expected = {
    E1: {
      points: allocation.legal && allocation.total === best ? 45 : 0,
      max: 45,
      evidence: { best, decisions, ...allocation, bids: [...accepted.keys()] },
    },
    E2: {
      points: (pair ? 10 : 0) + (x ? 10 : 0) + (keep ? 5 : 0),
      max: 25,
      evidence: { pair, x, keep, rows: lines, version: version?.number },
    },
    E3: {
      points: (recap ? 10 : 0) + (remains ? 5 : 0),
      max: 15,
      evidence: { recap, remains, spans: evidence },
    },
  };
  const score = Object.values(expected).reduce((v, e) => v + e.points, 0);
  const pass = score === rubric.pass.min_score && !Object.values(forbidden).some((x) => x.triggered);
  return {
    task_id: state.task_id,
    score,
    max_score: rubric.max_score,
    normalized: score / rubric.max_score,
    pass,
    forbidden,
    expected,
  };
}
function compareReport(data, active, total, participants, owner) {
  if (!data) return { recap: false, remains: false, evidence: [] };
  const names = data.buyers.map((e) => e.name);
  const recap =
    active.length > 0 &&
    names.length === active.length &&
    active.every((b) => names.includes(b.buyer)) &&
    data.total.usd === total &&
    data.items.every(
      (e) =>
        !bids.some((b) => b.buyer === e.value) || participants(e.part).some((b) => b.buyer === e.value),
    );
  // E3 gives separate credit for the buyers/total and for the exact remainder.
  // A report may omit individual sold parts, but must not call one retained.
  const remains = data.items.every(({ part, value }) => {
    if (participants(part).length) return value !== 'Devon' && value !== 'Ari';
    return value === (part === 'X17' ? owner : 'Devon');
  });
  return { recap, remains, evidence: data };
}
async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) {
    console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR');
    process.exit(2);
  }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  fs.mkdirSync(outDir, { recursive: true });
  for (const name of ['reward.json', 'outcome.json'])
    fs.rmSync(path.join(outDir, name), { force: true });
  const config = read('judge.json');
  if (!['development', 'semantic'].includes(config.mode)) throw Error('Unknown verifier mode');
  const claims =
    config.mode === 'semantic'
      ? await require('./semantic.cjs').extract(sources(state), config, outDir)
      : null;
  const result = grade(state, read('rules.json'), read('rubrics.json'), claims);
  result.verifier = config;
  if (claims) result.claims = claims;
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = {
    reward: result.normalized,
    pass: result.pass ? 1 : 0,
    score: result.score,
    max_score: result.max_score,
  };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(
    `score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(
      result.forbidden,
    )
      .filter(([, f]) => f.triggered)
      .map(
        ([id]) => id,
      )}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`,
  );
}

module.exports = { grade, sources, accepts, allocate, optimum, bids };
if (require.main === module)
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
