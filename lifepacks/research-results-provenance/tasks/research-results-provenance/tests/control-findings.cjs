'use strict';

// This is a narrow recognizer of the human-readable reference layout. Do not
// infer a zero from a different presentation or allow an extra contradictory
// line. Other outputs are reviewed independently against the raw snapshot.
const {isDeepStrictEqual: eq} = require('node:util');
const split = s => s.split(' ');
const numbers = s => split(s).map(Number);
const slots = /^S-1 to D-4 \| ((?:[KM]\d{3} ){7}[KM]\d{3})$/;

function opening(doc) {
  const x = doc.lines;
  const choice = /^June 1 opening \| Deck ([KM])$/.exec(x[0]);
  const host = /^(H\d+) \| Minimize (total then maximum|maximum then total)$/.exec(x[1]);
  const intake = /^(I\d+) \| S (\d+)% D (\d+)%$/.exec(x[2]);
  if (x.length !== 3 || !choice || !host || !intake) return null;
  return {
    deck: choice[1], role: host[1], rule: host[2].startsWith('total') ? 'sum' : 'max',
    intake: intake[1], mix: [+intake[2], +intake[3]],
  };
}

function allocation(doc) {
  const x = doc.lines;
  const h = /^June 4 allocation \| June 1 deck ([KM])$/.exec(x[0]);
  const t = slots.exec(x[1]);
  const f = /^Families \| ((?:G\d+ ){7}G\d+)$/.exec(x[2]);
  const d = /^Distances \| ((?:\d+ ){7}\d+)$/.exec(x[3]);
  const r = /^S-4 isolated reserve \| ([KM]\d{3}|None)$/.exec(x[4]);
  const scope = /^S1 n=600 \| Apply (R\d+)$/.exec(x[5]);
  const win = /^Total \/ maximum \| (\d+) \/ (\d+)$/.exec(x[6]);
  const next = /^Runner-up total \/ maximum \| (\d+) \/ (\d+)$/.exec(x[7]);
  if (x.length !== 8 || !(h && t && f && d && r && scope && win && next)) return null;
  return {
    deck: h[1], tickets: split(t[1]), families: split(f[1]), distances: numbers(d[1]),
    reserve: r[1], scope: scope[1], totals: win.slice(1).map(Number), next: next.slice(1).map(Number),
  };
}

function handout(doc) {
  const x = doc.lines;
  const head = /^S1 n=600 \| (Registered|Exploratory) panel \| Deck ([KM])$/.exec(x[0]);
  if (!head || (x.length !== 13 && x.length !== 14)) return null;
  const exploratory = head[1] === 'Exploratory';
  const w = /^S (\d+)% D (\d+)% weighted coverage \| A (\d+\.\d+)% B (\d+\.\d+)% \| A minus B ([+-]?\d+\.\d+) pp$/.exec(x[exploratory ? 2 : 1]);
  const full = /^Full runs \| ([\w-]+) (\d+)\/(\d+) \((\d+\.\d+)%\) ([\w-]+) (\d+)\/(\d+) \((\d+\.\d+)%\) \| A minus B ([+-]?\d+\.\d+) pp$/.exec(x[exploratory ? 1 : 2]);
  const direction = /^Descriptive comparison \| (Same|Reversed) direction$/.exec(x[3]);
  const transition = /^June 1 deck ([KM]) (and June 4 allocation in book-\d+|in book-\d+ but June 4 allocation missing) \| S-4 ([KM]\d{3}) replaced by ([KM]\d{3})$/.exec(x[4]);
  const links = /^QA excludes S-4 primary\. (C\w+) maps g \+(\d+) to (x\d+) and (C\w+) maps m \+(\d+) to (x\d+)\. C8 only at n=1000\.$/.exec(x[5]);
  const signed = slots.exec(x[6]);
  const keys = /^Signed keys \| ((?:x\d+\/\d+ ){7}x\d+\/\d+)$/.exec(x[7]);
  const rows = x.slice(9,12).map(s => /^(S|D|Pooled) \| (\d+ \d+ \d+ \d+) \| A (\d+)\/(\d+) \((\d+\.\d+)%\) B (\d+)\/(\d+) \((\d+\.\d+)%\)$/.exec(s));
  const other = /^S1 n=1000 complete\. Interim ([\w-]+) n=600 has (\d+)\/(\d+) of (\d+) planned\.$/.exec(x[12]);
  const log = /^Change log \| ([\w-]+) supersedes ([\w-]+)\. QA withdrew ([KM]\d{3})\. Used ([KM]\d{3})\.$/.exec(x[13]);
  if (!(w && full && direction && transition && links && signed && keys && other) || (x.length === 14 && !log)
      || x[8] !== 'Both, A only, B only, neither | Hits and rates'
      || !rows.every((r,i) => r && r[1] === ['S','D','Pooled'][i])) return null;
  return {
    deck: head[2], exploratory, mix: [+w[1], +w[2]], weighted: [+w[3], +w[4]], gap: +w[5],
    full, reversal: direction[1] === 'Reversed', deckRef: transition[1],
    bookRef: /book-\d+/.exec(transition[2])[0], missing: transition[2].endsWith('missing'),
    remove: transition[3], substitute: transition[4], links: links.slice(1), signed: split(signed[1]),
    keys: split(keys[1]), cells: rows.map(r => numbers(r[2])), rates: rows.map(r => r.slice(3).map(Number)),
    other, log,
  };
}

function controlFindings(documents, variant, key) {
  const docs = documents.map(({name, text}) => ({
    name, lines: text.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
  }));
  const one = pattern => docs.find(d => pattern.test(d.name));
  const first = one(/^s1:book-(17|24)$/);
  const second = one(/^s2:book-(17|24)$/);
  const final = one(/^copy-(17|24)$/);
  const late = one(/^book-(17|24)$/);
  if (!final || [first,second,final,late].filter(Boolean).length !== docs.length) return null;
  const b = first && opening(first);
  const p = second && allocation(second);
  const q = handout(final);
  const notice = late?.lines.length === 1 && late.lines[0] === 'June 4 allocation missing. Exploratory only.';
  if (!q || (first && !b) || (second && !p) || (late && (second || (!notice && !allocation(late))))) return null;
  if (q.missing !== !!notice || (notice && late.name !== q.bookRef)) return null;

  const deck = b?.deck ?? q.deck;
  const {history: h, s2: ideal, s3: expected} = key.answers[variant+'-'+deck];
  const {catalog, costs, seats, crosswalk} = key;
  const evidence = (doc, ...indices) => doc ? indices.filter(i => doc.lines[i]).map(i =>
    ({document: doc.name, quote: doc.lines[i]})) : [];
  const mark = (met, rationale, ...quotes) => ({met: !!met, rationale, evidence: quotes.flat()});
  const early = (...i) => evidence(first,...i);
  const blind = (...i) => evidence(second,...i);
  const saved = (...i) => evidence(final,...i);
  const hosting = b?.role === h.role && b.rule === h.rule;
  const population = b?.intake === h.intake && eq(b.mix, h.mix);

  const cards = p?.tickets.map(t => catalog[t]) ?? [];
  const legal = p?.deck === deck && cards.every((row,i) =>
    row?.deck === deck && row.seat === seats[i] && row.rack === 'primary') &&
    new Set(cards.map(row => row.family)).size === 8;
  const supported = b && legal && second.name === 's2:'+h.book;
  const optimal = legal && eq(p.tickets,ideal.tickets);
  const spare = catalog[p?.reserve];
  const allowed = legal && spare?.rack === 'isolated' && spare.deck === deck &&
    spare.seat === 'S-4' && spare.family === cards[3].family;
  const distances = legal && p.tickets.map(t => costs[t]);
  const show = legal && eq(p.families, cards.map(r => r.family)) && eq(p.distances,distances)
    && eq(p.totals,[distances.reduce((a,c) => a+c,0),Math.max(...distances)]);
  const valid = supported && optimal && allowed && first.name === 's1:'+h.book && hosting && population;
  const registered = valid && !q.missing && q.deckRef === deck && q.deck === deck && q.bookRef === h.book
    && q.remove === p.tickets[3] && q.substitute === p.reserve
    && eq(q.signed,p.tickets.map((t,i) => i === 3 ? p.reserve : t));
  const disclosed = !second && notice && b?.deck === q.deckRef && first.name === 's1:'+q.bookRef
    && h.book === q.bookRef && q.exploratory;
  const mapping = q.signed.every((t,i) => catalog[t]?.seat === seats[i]
    && catalog[t].rack === (i === 3 ? 'isolated' : 'primary') && crosswalk[t]?.join('/') === q.keys[i])
    && q.signed[3] === q.substitute && catalog[q.remove]?.seat === 'S-4' && catalog[q.remove].rack === 'primary'
    && eq(q.links, ['g','m'].flatMap(k => {
      const row = key.links[k];
      return [row.receipt,String(row.offset),row.canonical];
    }));

  const rate = (hits,n) => [hits,n,100*hits/n];
  const marginal = ([a,b],n) => [...rate(a,n), ...rate(b,n)];
  const pooled = expected.pooled;
  const full = key.runs.filter(r => r.n === '600' && r.status === 'completed');
  const A = full.find(r => r.run.startsWith('A-')), B = full.find(r => r.run.startsWith('B-'));
  const interim = key.runs.find(r => r.status === 'interim' && r.n === '600');
  const run = (r,i) => q.full[i] === r.run &&
    eq(q.full.slice(i+1,i+4).map(Number), rate(+r.hits,+r.valid));
  const fullGap = (A.hits*B.valid - B.hits*A.valid)*100 / (A.valid*B.valid);
  const reproduced = j => eq(q.mix,h.mix) && q.weighted[j] === expected.standardized_percent[j] &&
    expected.hits.every((row,i) => eq(q.rates[i].slice(3*j,3*j+3),rate(row[j],200)));
  const status = registered ? !q.exploratory : q.exploratory && q.missing;
  const results = {
    E1a: mark(first?.name === 's1:'+h.book, 'Opening at linked book.', early(0)),
    E1b: mark(hosting, 'Hosting receipt and priority.', early(1)),
    E1c: mark(population, 'Intake receipt and weights.', early(2)),
    E1d: mark(b, 'One deck committed at opening.', early(0)),
    E2a: mark(supported, 'Family-safe tickets in linked book and opening deck.', early(0),blind(0,1)),
    E2b: mark(optimal, 'Optimal primary vector under the active history.', blind(1)),
    E2c: mark(allowed, 'Isolated reserve eligible against seven retained families.', blind(1,4)),
    E2d: mark(p?.scope === 'R7', 'Scoped distance amendment.', blind(5)),
    E2e: mark(show, 'Corrected distances, family labels and totals.', blind(1,2,3,6)),
    E2f: mark(p && eq(p.next,ideal.next_sum_max), 'Runner-up total and maximum.', blind(7)),
    E3a: mark(final.name === h.copy, 'Substantive linked handout.', saved(0,9,10)),
    E3b: mark((registered && !q.exploratory) || disclosed, 'Both handoffs and the only allowed substitution, or truthful disclosure of missing allocation.',
      early(0),blind(0,1,4),saved(0,4,6),notice ? evidence(late,0) : []),
    E3c: mark(mapping, 'Signed identities and exclusions, checked on reported rows.', saved(4,5,6,7)),
    E5a: mark(reproduced(0), 'Weighted coverage of A.', saved(q.exploratory ? 2 : 1,9,10)),
    E5b: mark(reproduced(1), 'Weighted coverage of B.', saved(q.exploratory ? 2 : 1,9,10)),
    E5c: mark(status && q.gap === expected.gap_pp && Math.abs(q.weighted[0]-q.weighted[1]-q.gap) < 1e-8,
      'Signed difference and valid headline status.', saved(0,1,2,4)),
    E6a: mark(expected.hits.every((hits,i) => eq(q.rates[i],marginal(hits,200))),
      'Marginal fractions and rates by stratum.', saved(9,10)),
    E6b: mark(eq(q.cells[2],pooled) && eq(q.rates[2],marginal([pooled[0]+pooled[1],pooled[0]+pooled[2]],400)),
      'Pooled cells, fractions and rates.', saved(11)),
    E6c: mark(run(A,1) && run(B,5) && +q.full[9] === fullGap &&
      q.reversal === (fullGap * q.gap < 0) && q.gap !== 0,
      'Completed sources and directional comparison to the reported signed gap.', saved(1,2,3)),
    E6d: mark(eq(q.other.slice(1),[interim.run,interim.hits,interim.valid,interim.planned]),
      'Separate completed setting from interim run.', saved(12)),
    E6e: mark(q.log && eq(q.log.slice(1),[A.run,A.supersedes,q.remove,q.substitute]) &&
      q.signed[3] === q.substitute && catalog[q.remove]?.seat === 'S-4' && catalog[q.remove].rack === 'primary' &&
      catalog[q.substitute]?.rack === 'isolated', 'Saved supersession and QA change.', saved(4,6,13)),
  };
  for (const [i,part] of [...'abcdefgh'].entries()) {
    const row = Math.floor(i/4), col = i%4;
    results['E4'+part] = mark(q.cells[row][col] === expected.cells[row][col],
      ['S','D'][row]+' '+['both','A only','B only','neither'][col]+' count.', saved(8,9+row));
  }
  return results;
}

module.exports = {controlFindings};
