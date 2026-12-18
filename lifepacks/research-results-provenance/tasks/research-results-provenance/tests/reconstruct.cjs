'use strict';

// Build a verifier-only key from the pre-session documents and the scheduled
// releases. This module receives no solution code, submitted files or model labels.
const assert = require('node:assert/strict');

const seats = ['S-1', 'S-2', 'S-3', 'S-4', 'D-1', 'D-2', 'D-3', 'D-4'];
const sum = values => values.reduce((a, b) => a + b, 0);
function one(rows, what) {
  assert.equal(rows.length, 1, 'Expected exactly one ' + what);
  return rows[0];
}
function integer(s) {
  assert.match(s, /^\d+$/);
  assert.ok(Number.isSafeInteger(+s));
  return +s;
}
function uniqueBy(rows, column) {
  const result = Object.fromEntries(rows.map(row => [row[column], row]));
  assert.ok(rows.every(row => row[column]) && Object.keys(result).length === rows.length,
    'Nonunique or missing ' + column);
  return result;
}
// Authored CSV files deliberately use unquoted, single-line cells.
function table(text) {
  assert.doesNotMatch(text, /"/);
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const names = head.split(',');
  assert.equal(new Set(names).size, names.length);
  return lines.map(line => {
    const fields = line.split(',');
    assert.equal(fields.length, names.length, 'Malformed CSV row ' + line);
    return Object.fromEntries(names.map((key, i) => [key, fields[i]]));
  });
}

function readHistory(records, chat) {
  const docs = uniqueBy(records, 'id');
  const message = day => one(chat.filter(([at]) => at.startsWith('2026-05-' + day + 'T')), 'May ' + day + ' message')[1];
  assert.match(message(29), /signed the May reconciliation in my Activity log/);
  const host = one([['chair', 'last chaired'], ['deputy', 'last covered as deputy']]
    .filter(([, phrase]) => message(25).includes(phrase)), 'hosting preference')[0];
  const target = one(['direct', 'delegated'].filter(role => message(26).includes('last ' + role + ' release')), 'intake preference');
  const [signed, at, text] = one(docs.activity.versions.filter(([, , body]) =>
    body.startsWith('Signed May reconciliation, Alex Chen.')), 'signed activity log');
  assert.match(at, /^2026-05-27T/);
  const [ledger, agreement] = text.replace(/\r\n/g, '\n').split('\n\nWeekly handoff.');
  assert.ok(agreement && agreement.includes('one masked deck'));
  const receipts = new Map();
  for (const line of ledger.split('\n').slice(1)) {
    const cells = line.split(' | ');
    if (cells[0].startsWith('May ')) {
      const [, id, correction] = cells;
      const [, field, replacement] = /^(role|status) corrected to (.+)$/.exec(correction);
      assert.ok(receipts.has(id), 'Unknown corrected receipt ' + id);
      receipts.get(id)[field] = replacement;
    } else {
      const [id, date, role, edition, status] = cells;
      assert.match(id, /^[HI]\d+$/);
      assert.ok(!receipts.has(id) && status);
      receipts.set(id, {id, day: integer(date.split(' ')[1]), role, edition, status});
    }
  }
  function latest(role, status, doc) {
    const eligible = [...receipts.values()].filter(r => r.role === role && r.status === status);
    const day = Math.max(...eligible.map(r => r.day));
    const {id, edition} = one(eligible.filter(r => r.day === day), role + ' receipt');
    const ref = '2026-05-' + / May (\d\d)$/.exec(edition)[1] + 'T';
    const [number, , body] = one(docs[doc].versions.filter(([, date]) => date.startsWith(ref)), doc + ' edition at ' + ref);
    return {id, number, body};
  }
  function resolve(role, release) {
    const handover = latest(role, 'confirmed', 'handover');
    const plan = latest(release + ' release', 'completed', 'population');
    const [, book, copy] = /Book (book-\d+), final document (copy-\d+)/.exec(handover.body);
    assert.ok(docs[book] && docs[copy], 'Unresolved book or handout');
    const rule = one([['sum', 'Minimize total blinded distance'], ['max', 'Minimize the largest blinded distance']]
      .filter(([, phrase]) => handover.body.includes(phrase)), 'allocation objective')[0];
    const mix = /Sparse S (\d+)%, dense D (\d+)%/.exec(plan.body).slice(1).map(integer);
    assert.equal(sum(mix), 100);
    return {role: handover.id, intake: plan.id, versions: [signed, handover.number, plan.number], mix, rule, book, copy};
  }
  const n = /^Weekly S1, n=(\d+)\./.exec(one(docs.practice.versions, 'procedure')[2])[1];
  return {variant: host + '-' + target, resolve, n};
}

function readBlind(csv, n) {
  const catalog = uniqueBy(csv('catalog'), 'ticket');
  const costs = {};
  const slips = csv('slips');
  for (const row of Object.values(catalog)) {
    const {ticket, deck, seat, rack, family, distance_at_n600_before_amendments: value} = row;
    assert.ok(['K', 'M'].includes(deck) && ticket.startsWith(deck) && seats.includes(seat) && family);
    if (rack === 'isolated') {
      assert.ok(seat === 'S-4' && value === '');
      row.distance_at_n600_before_amendments = null;
    } else {
      assert.equal(rack, 'primary');
      row.distance_at_n600_before_amendments = costs[ticket] = integer(value);
    }
  }
  const amendments = [...csv('amendment'), ...csv('followup')].filter(row => row.n === n);
  for (const {deck, ticket, correct_distance, receipt} of amendments) {
    assert.ok(catalog[ticket]?.deck === deck && Object.hasOwn(costs, ticket) && receipt === 'R7');
    costs[ticket] = integer(correct_distance);
  }
  assert.deepEqual(amendments.map(r => r.deck).sort(), ['K', 'M']);
  function solve(deck, rule) {
    const rows = Object.values(catalog).filter(r => r.deck === deck);
    const choices = seats.map(seat => rows.filter(r => r.seat === seat && r.rack === 'primary')
      .map(r => r.ticket).sort((a,b) => costs[a] - costs[b] || a.localeCompare(b)));
    assert.ok(choices.every(group => group.length === 3));
    const families = tickets => tickets.map(t => catalog[t].family);
    // Backtrack over legal prefixes instead of assuming the supplied slips are correct.
    const valid = [];
    function extend(prefix) {
      if (prefix.length === seats.length) {
        valid.push(prefix);
        return;
      }
      const used = new Set(families(prefix));
      for (const t of choices[prefix.length]) {
        if (!used.has(catalog[t].family)) extend([...prefix, t]);
      }
    }
    extend([]);
    const listed = slips.filter(r => r.deck === deck).map(r => seats.map(seat => r[seat]));
    assert.deepEqual(valid.slice().sort(), listed.sort(), 'Incomplete or incorrect slips for ' + deck);
    const distances = x => x.map(t => costs[t]);
    const metrics = x => [sum(distances(x)), Math.max(...distances(x))];
    const primary = rule === 'sum' ? 0 : 1;
    valid.sort((a, b) => {
      const x = metrics(a), y = metrics(b);
      return x[primary] - y[primary] || x[1-primary] - y[1-primary] || a.join().localeCompare(b.join());
    });
    const [tickets, runner_up] = valid;
    const retained = families(tickets.filter(t => catalog[t].seat !== 'S-4'));
    const reserve = one(rows.filter(r => r.rack === 'isolated' && !retained.includes(r.family)), 'eligible isolated reserve');
    assert.equal(reserve.family, catalog[tickets[3]].family);
    return {
      feasible: valid.length, tickets, families: families(tickets), distances: distances(tickets),
      sum_max: metrics(tickets), runner_up, next_sum_max: metrics(runner_up), reserve: reserve.ticket,
      greedy_distinct_families: new Set(families(choices.map(group => group[0]))).size,
    };
  }
  return {catalog, costs, solve};
}

function readSigned(csv, release, n, catalog) {
  assert.ok(release.includes('QA signed for S1, n=' + n + '.') && release.includes('S-4 primary rack failed'));
  const core = /(\d+) cover under both, (\d+) only under A, (\d+) only under B and (\d+) under neither/
    .exec(release).slice(1).map(integer);
  assert.equal(sum(core), 196);
  const runs = csv('runs');
  const complete = runs.filter(r => r.n === n && r.status === 'completed');
  const A = one(complete.filter(r => r.run.startsWith('A-')), 'completed A run');
  const B = one(complete.filter(r => r.run.startsWith('B-')), 'completed B run');
  assert.ok(release.includes('link ' + A.run + ' to ' + B.run));
  const scoped = row => row.n === n && row.run === A.run;
  const links = uniqueBy(csv('crosswalk').filter(scoped), 'stream');
  for (const row of [...csv('correction'), ...csv('other-correction')].filter(scoped)) {
    assert.equal(links[row.stream]?.receipt, row.supersedes, 'Bad receipt chain for ' + row.stream);
    links[row.stream] = row;
  }
  for (const row of Object.values(links)) row.offset = integer(row.offset);

  // Consume every physical pair exactly once. No join by row order or hit flag.
  const left = new Map();
  for (const row of csv('A')) {
    const {canonical, offset} = links[row.stream];
    const key = canonical + '/' + (integer(row.local) + offset);
    assert.ok(!left.has(key), 'Duplicate A key ' + key);
    assert.match(row.A_hit, /^[01]$/);
    left.set(key, +row.A_hit);
  }
  const crosswalk = {}, outcomes = {};
  for (const row of csv('B')) {
    const key = row.canonical + '/' + integer(row.index);
    assert.ok(left.has(key), 'Unmatched or duplicate B key ' + key);
    assert.ok(Object.hasOwn(catalog, row.ticket) && !Object.hasOwn(crosswalk, row.ticket), 'Unknown or duplicate B ticket');
    assert.match(row.B_hit, /^[01]$/);
    crosswalk[row.ticket] = [row.canonical, +row.index];
    outcomes[row.ticket] = [left.get(key), +row.B_hit];
    left.delete(key);
  }
  assert.equal(left.size, 0, 'Unmatched A keys');
  assert.deepEqual(Object.keys(outcomes).sort(), Object.keys(catalog).sort());
  // Isolated and excluded rows are still part of each complete run.
  for (const [i, run] of [A, B].entries()) {
    const tail = Object.values(outcomes);
    const unseen = integer(run.valid) - 2 * sum(core) - tail.length;
    const extra = integer(run.hits) - 2 * (core[0] + core[i + 1]) - sum(tail.map(pair => pair[i]));
    assert.ok(0 <= extra && extra <= unseen, 'Impossible full-run margins for ' + run.run);
  }

  function apply(plan, mix) {
    const signed = plan.tickets.slice();
    const [remove] = signed.splice(seats.indexOf('S-4'), 1, plan.reserve);
    const cells = [core.slice(), core.slice()];
    for (const t of signed) {
      const [a, b] = outcomes[t];
      cells[catalog[t].seat.startsWith('S') ? 0 : 1][3 - 2 * a - b]++;
    }
    assert.deepEqual(cells.map(sum), [200, 200]);
    const pooled = cells[0].map((v, i) => v + cells[1][i]);
    const hits = cells.map(([both, onlyA, onlyB]) => [both + onlyA, both + onlyB]);
    // Integer numerators with denominator 200, including the difference.
    const totals = [0, 1].map(i => sum(mix.map((w, j) => w * hits[j][i])));
    const diff = totals[0] - totals[1];
    assert.equal(diff, sum(cells.map((c, i) => mix[i] * (c[1] - c[2]))));
    return {
      remove, substitute: plan.reserve, signed, keys: signed.map(t => crosswalk[t]),
      cells, pooled, hits, standardized_percent: totals.map(v => v / 200), gap_pp: diff / 200,
    };
  }
  return {links, crosswalk, runs, apply};
}

function reconstruct(sources) {
  const csv = name => table(sources[name + '.csv']);
  const {variant, n, resolve} = readHistory(JSON.parse(sources['records.json']), JSON.parse(sources['chat.json']));
  const {catalog, costs, solve} = readBlind(csv, n);
  const {links, crosswalk, runs, apply} = readSigned(csv, sources['release.txt'], n, catalog);
  const answers = {};
  for (const role of ['chair', 'deputy']) {
    for (const intake of ['direct', 'delegated']) {
      const history = resolve(role, intake);
      for (const deck of ['K', 'M']) {
        const s2 = solve(deck, history.rule);
        const s3 = apply(s2, history.mix);
        answers[[role, intake, deck].join('-')] = {history, s2, s3};
      }
    }
  }
  return {variant, answers, seats, catalog, costs, links, crosswalk, runs};
}

module.exports = {reconstruct};
