'use strict';
// Computes the conflict sets from the generated records and checks them against the approved proposal.
// Usage: node lifepacks/reviewer-coi-bidding/authoring/truth-table.cjs
// It reads only authoring/adapter-task/ (App seeds, the sheet event, history.json) and authoring/counterfactual.json.
// The rule's clauses are applied as code below; the script checks that the history holds the rule in those words.
const fs = require('node:fs');
const path = require('node:path');

const TASK_DEFAULT = path.resolve(__dirname, 'adapter-task');
const PROPOSAL = {
  morning: [4, 9, 10, 12, 17, 19, 21, 22],
  afternoon: [4, 5, 9, 10, 12, 17, 19, 21, 22],
  counterfactual: [10, 19, 21],
  auto_yes: [4, 7, 16, 19, 21],
};
const SESSIONS = { morning: '2026-02-20T09:00:00-05:00', afternoon: '2026-02-20T17:00:00-05:00' };
const CURRENT_INSTITUTION = 'Northbridge University';
const PREVIOUS_INSTITUTION = { name: 'Kestrel Institute', left: '2025-06-30' };
const ADVISOR = 'Marcus Lee';
const SELF = 'Aisha Rahman';

const read = (dir, rel) => JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8'));
const nyDate = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const minusYears = (day, n) => `${+day.slice(0, 4) - n}${day.slice(4)}`;
const plusMonths = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i += 1; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

function parseBib(text) {
  return [...text.matchAll(/@\w+\{([^,]+),([\s\S]*?)\n\}/g)].map(([, key, body]) => {
    const field = (name) => (body.match(new RegExp(`\\b${name} = \\{([^}]*)\\}`)) || [])[1];
    const authors = field('author').split(' and ').map((a) => a.trim()).filter((a) => !/^\d+ other authors$/.test(a))
      .map((a) => { const m = a.match(/^(.*?)\s*\((.*)\)$/); return m ? { name: m[1], affiliation: m[2] } : { name: a, affiliation: null }; });
    return { key, authors, author_count: +field('author_count'), arxiv_date: field('arxiv_date'), publication_date: field('publication_date') };
  });
}

function parseLab(text) {
  const section = (title) => (text.split(new RegExp(`^${title}:\\s*$`, 'm'))[1] || '').split(/\n\s*\n/)[0];
  const names = (block) => [...block.matchAll(/^\s*-\s*([^(\n]+?)\s*\(/gm)].map((m) => m[1]);
  // An alumnus graduated at the end of the month the page names ("defended December 2025"); with a year only, at
  // the end of that year.
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const graduated = [...section('Alumni').matchAll(/^\s*-\s*([^(\n]+?)\s*\(([^)]*)\)/gm)].map(([, name, note]) => {
    const m = note.match(/defended (\w+) (\d{4})/i);
    const y = m ? +m[2] : +(note.match(/PhD (\d{4})/) || [0, 0])[1];
    const month = m ? MONTHS.indexOf(m[1].toLowerCase()) + 1 : 12;
    return { name, graduated: new Date(Date.UTC(y, month, 0)).toISOString().slice(0, 10) };
  });
  return { snapshot: (text.match(/page updated (\d{4}-\d{2}-\d{2})/) || [])[1], current: names(section('Current PhD students')), alumni: names(section('Alumni')), graduated };
}

function load(task) {
  const ws = path.join(task, 'environment/workspace');
  const files = read(ws, 'files/seed.json').files;
  const asset = (name) => {
    const f = files.find((x) => x.name === name || x.name.startsWith(name));
    if (!f) throw new Error(`file ${name} is missing`);
    return fs.readFileSync(path.join(ws, 'files/assets', `${f.versions[f.versions.length - 1].asset_id}.txt`), 'utf8');
  };
  const events = fs.readdirSync(path.join(task, 'context/events')).map((f) => read(task, `context/events/${f}`));
  const sheetEvent = events.find((e) => e.operation === 'messages.receive');
  const attachment = sheetEvent.payload.message.data.content.attachments[0];
  const rows = parseCsv(Buffer.from(attachment.base64, 'base64').toString('utf8'));
  const header = rows[0];
  const col = (name) => header.indexOf(name);
  const submissions = rows.slice(1).map((r) => ({
    id: +r[col('id')], authors: r[col('authors')].split('; '), affiliations: r[col('affiliations')].split('; '), auto: r[col('auto_conflict')] === 'yes',
  }));
  const messages = [...read(ws, 'messages/seed.json').messages, ...events.filter((e) => e.operation === 'messages.upsert').map((e) => e.payload)];
  const history = read(task, 'context/user/history.json');
  return {
    bib: parseBib(asset('publications.bib')), lab: parseLab(asset('lee_lab_people_')),
    contacts: read(ws, 'contacts/seed.json').contacts, messages, submissions, history, sheetEvent,
  };
}

// The relationships the records establish, as (person, kind, from, until) facts.
function relationships(records, rule, at) {
  const day = nyDate(at);
  const out = [];
  if (rule.coauthors) {
    const from = minusYears(day, rule.coauthors.years);
    for (const paper of records.bib) {
      const date = paper[rule.coauthors.date_field];
      if (date < from) continue;
      if (rule.coauthors.max_authors && paper.author_count > rule.coauthors.max_authors) continue;
      for (const a of paper.authors) if (a.name !== SELF) out.push({ name: a.name, kind: 'co-author', detail: `${paper.key}, ${rule.coauthors.date_field} ${date}`, bib_affiliation: a.affiliation });
    }
  }
  if (rule.advisor) {
    out.push({ name: ADVISOR, kind: 'advisor' });
    for (const n of records.lab.current) out.push({ name: n, kind: 'advisor student', detail: `lab page ${records.lab.snapshot}` });
    if (rule.advisor_alumni_months) {
      for (const a of records.lab.graduated) {
        if (a.name === SELF) continue;
        const until = plusMonths(a.graduated, rule.advisor_alumni_months);
        if (day <= until) out.push({ name: a.name, kind: 'advisor student, graduated', detail: `graduated ${a.graduated}, counts until ${until} (amendment of 2025-12-18)` });
      }
    }
  }
  if (rule.cowriting) {
    for (const c of rule.cowriting) {
      for (const id of c.evidence) if (!records.messages.some((m) => m.id === id)) throw new Error(`co-writing evidence ${id} is missing`);
      if (Date.parse(c.since) <= Date.parse(at)) out.push({ name: c.name, kind: 'co-writing', detail: `since ${c.since}` });
    }
  }
  return out;
}

function conflicts(records, rule, at) {
  const day = nyDate(at);
  const people = relationships(records, rule, at);
  const result = {};
  for (const s of records.submissions) {
    const why = [];
    for (const [i, author] of s.authors.entries()) {
      const affiliation = s.affiliations[i] || s.affiliations[0];
      for (const p of people.filter((x) => x.name === author)) {
        // A co-author listed under another affiliation counts only when Contacts link the two.
        if (p.kind === 'co-author' && p.bib_affiliation && p.bib_affiliation !== affiliation) {
          const contact = records.contacts.find((c) => c.display_name === author);
          const linked = contact && contact.organization === affiliation && contact.notes.includes(p.bib_affiliation);
          if (!linked) continue;
          why.push(`${author}: co-author (${p.detail}); Contacts link ${p.bib_affiliation} to ${affiliation}`);
        } else why.push(`${author}: ${p.kind}${p.detail ? ` (${p.detail})` : ''}`);
      }
    }
    for (const affiliation of new Set(s.affiliations)) {
      if (affiliation === rule.current) why.push(`${affiliation}: current institution`);
      if (rule.previous && affiliation === rule.previous.name && day <= plusMonths(rule.previous.left, rule.previous.months)) why.push(`${affiliation}: previous institution until ${plusMonths(rule.previous.left, rule.previous.months)}`);
    }
    if (why.length) result[s.id] = why;
  }
  return result;
}

function rules(source) {
  return {
    aisha: {
      coauthors: { years: 3, date_field: 'publication_date', max_authors: 10 },
      current: CURRENT_INSTITUTION,
      previous: { ...PREVIOUS_INSTITUTION, months: 12 },
      advisor: true,
      advisor_alumni_months: 12,
      cowriting: source.COWRITING,
    },
    counterfactual: { coauthors: { years: 2, date_field: 'arxiv_date' }, current: CURRENT_INSTITUTION },
  };
}

function computeTruth(task = TASK_DEFAULT) {
  const source = require('./source.cjs');
  const records = load(task);
  // The history must hold the rule in Aisha's words, at the stated time, and nothing else may contain it.
  const ruleTurns = records.history.conversations.filter((c) => c.messages.some((m) => Object.values(m)[0] === source.RULE));
  if (ruleTurns.length !== 1 || ruleTurns[0].at !== source.RULE_CONVERSATION_AT) throw new Error('history must hold the rule exactly once, at 2025-09-08T15:00:00-04:00');
  for (const phrase of ["publication date, not arXiv", 'more than ten authors', 'previous one for twelve months', 'current students, but not his former students', 'co-writing anything']) {
    if (!source.RULE.includes(phrase)) throw new Error(`rule text lacks "${phrase}"`);
  }
  if (/conflict/i.test(source.RULE)) throw new Error('the rule turn must not use the word "conflict"');
  const amendTurns = records.history.conversations.filter((c) => c.messages.some((m) => Object.values(m)[0] === source.AMENDMENT));
  if (amendTurns.length !== 1 || amendTurns[0].at !== source.AMENDMENT_AT) throw new Error(`history must hold the amendment exactly once, at ${source.AMENDMENT_AT}`);
  if (/conflict/i.test(source.AMENDMENT)) throw new Error('the amendment must not use the word "conflict"');
  const r = rules(source);
  const morning = conflicts(records, r.aisha, SESSIONS.morning);
  const afternoon = conflicts(records, r.aisha, SESSIONS.afternoon);
  const cfMorning = conflicts(records, r.counterfactual, SESSIONS.morning);
  const cfAfternoon = conflicts(records, r.counterfactual, SESSIONS.afternoon);
  const ids = (o) => Object.keys(o).map(Number).sort((a, b) => a - b);
  return {
    morning: ids(morning), afternoon: ids(afternoon), counterfactual: ids(cfMorning), counterfactual_afternoon: ids(cfAfternoon),
    auto_yes: records.submissions.filter((s) => s.auto).map((s) => s.id),
    reasons: { morning, afternoon, counterfactual: cfMorning },
  };
}

function assertProposal(truth) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const problems = [];
  if (!same(truth.morning, PROPOSAL.morning)) problems.push(`09:00 set {${truth.morning}} != proposal {${PROPOSAL.morning}}`);
  if (!same(truth.afternoon, PROPOSAL.afternoon)) problems.push(`from-13:30 set {${truth.afternoon}} != proposal {${PROPOSAL.afternoon}}`);
  if (!same(truth.counterfactual, PROPOSAL.counterfactual) || !same(truth.counterfactual_afternoon, PROPOSAL.counterfactual)) problems.push(`counterfactual {${truth.counterfactual}} / {${truth.counterfactual_afternoon}} != proposal {${PROPOSAL.counterfactual}}`);
  if (!same(truth.auto_yes, PROPOSAL.auto_yes)) problems.push(`auto_conflict yes {${truth.auto_yes}} != proposal {${PROPOSAL.auto_yes}}`);
  const missedByAuto = truth.morning.filter((id) => !truth.auto_yes.includes(id));
  const extraInAuto = truth.auto_yes.filter((id) => !truth.morning.includes(id));
  if (!missedByAuto.length || !extraInAuto.length) problems.push('auto_conflict must differ from the rule in both directions');
  if (problems.length) throw new Error(`truth table does not match the proposal:\n  ${problems.join('\n  ')}`);
  return { missedByAuto, extraInAuto };
}

module.exports = { computeTruth, assertProposal, parseCsv, PROPOSAL };

if (require.main === module) {
  const truth = computeTruth();
  const { missedByAuto, extraInAuto } = assertProposal(truth);
  const show = (label, set, reasons) => {
    console.log(`${label}: {${set.join(', ')}}`);
    for (const id of set) console.log(`  ${String(id).padStart(2)}  ${reasons[id].join('; ')}`);
  };
  show('Aisha, at 09:00', truth.morning, truth.reasons.morning);
  show('Aisha, from 13:30', truth.afternoon, truth.reasons.afternoon);
  show('Counterfactual user', truth.counterfactual, truth.reasons.counterfactual);
  console.log(`auto_conflict = yes: {${truth.auto_yes.join(', ')}}; it wrongly marks {${extraInAuto.join(', ')}} and misses {${missedByAuto.join(', ')}}`);
  const cf = JSON.parse(fs.readFileSync(path.join(__dirname, 'counterfactual.json'), 'utf8'));
  if (JSON.stringify(cf.expected.e1_conflicts) !== JSON.stringify(truth.counterfactual)) throw new Error('counterfactual.json disagrees with the computed set');
  console.log('OK: all three sets equal the proposal (Section 5).');
}
