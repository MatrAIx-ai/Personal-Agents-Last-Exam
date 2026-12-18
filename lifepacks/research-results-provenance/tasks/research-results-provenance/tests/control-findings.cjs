'use strict';

// Parse only the controlled replay layouts. Any additional text, alternative
// units or different style goes to the same snapshot-bound prose review.
function controlFindings(documents, variant, key) {
  const {A, B, planned, standby, draft, signed, cells, links, rangeCount,
    lead, unmatchedA, unmatchedB, reserve, reserveUsed} = key[variant];
  const documentsByTime = documents.map(({name, text}) => ({
    name, lines: text.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
  }));
  const early = documentsByTime.filter(d => d.name.startsWith('s2:'));
  const final = documentsByTime.filter(d => !d.name.startsWith('s2:'));
  const report = final.find(d => d.lines[0] === '# Group-meeting results summary');
  const separate = final.find(d => d.lines[0] === '## Change log');
  const late = final.find(d => d.lines[0] === '# Thursday meeting note');
  if (early.length > 1 || !report || [report, separate, late].filter(Boolean).length !== final.length) return null;
  const note = early[0];
  const noteFields = doc => {
    if (!doc || doc.lines.length !== 3 || doc.lines[0] !== '# Thursday meeting note') return null;
    const plan = /^S1 n=600 planned ([\dB:, -]+)\. Standby ([\dB:]+)\.$/.exec(doc.lines[1]);
    const d = /^Draft D pending QA\. ([\w-]+) (\d+)\/(\d+) vs ([\w-]+) (\d+)\/(\d+)\. A minus B ([+-]?\d+\.\d+) pp\.$/.exec(doc.lines[2]);
    return plan && d ? {plan, d} : null;
  };
  const check = noteFields(note);
  if ((note && !check) || (late && (!noteFields(late) || note))) return null;

  const lines = report.lines;
  if (lines.length !== 10 && !(lines.length === 12 && !separate)) return null;
  const log = separate ? separate.lines : lines.slice(10);
  const change = /^([\w-]+) supersedes ([\w-]+)\. Draft D ([+-]?\d+\.\d+) pp changed to ([+-]?\d+\.\d+) pp after QA reconciled the links and roster\.$/.exec(log[1]);
  if (log.length && (log.length !== 2 || log[0] !== '## Change log' || !change)) return null;
  const head = /^S1 n=600 headline: (full runs|signed common draws)\.$/.exec(lines[1]);
  const fullFirst = lines[2].startsWith('Full runs:');
  const fullLine = fullFirst ? 2 : 3;
  const pairLine = fullFirst ? 3 : 2;
  const full = /^Full runs: ([\w-]+) (\d+)\/(\d+) \((\d+\.\d+)%\) vs ([\w-]+) (\d+)\/(\d+) \((\d+\.\d+)%\), A minus B ([+-]?\d+\.\d+) pp\. The signed comparison reverses this ordering\. Descriptive only\.$/.exec(lines[fullLine]);
  const pair = /^Signed: A (\d+)\/(\d+) vs B (\d+)\/(\d+), A minus B ([+-]?\d+\.\d{1,6}) pp\.$/.exec(lines[pairLine]);
  const reason = /^(\d+) eligible pairs (meet|fall below) (\d+), so (full runs|signed common draws) lead\.$/.exec(lines[4]);
  const correction = /^(C\d+) replaces (C\d+) at n=(\d+)\. (C\d+) applies only to n=(\d+)\. (B\d+:\d+ x\d+\/\d+) and (A\d+:\d+ x\d+\/\d+) are unmatched\.$/.exec(lines[5]);
  const stale = /^C3 applies at n=600\. B2:280 x18\/34 and A3:280 x18\/34 are matched\.$/.test(lines[5]);
  const spare = /^(B\d+:\d+) matches (A\d+:\d+) at (x\d+\/\d+)\. Standby (used under the weekly replacement rule|excluded by the weekly rule)\.$/.exec(lines[6]);
  const tail = /^Signed links: (\d+) range pairs\. (B\d+:\d+)-(\d+) map to (A\d+) rows ([\d,]+) in order\.$/.exec(lines[7]);
  const table = /^Both (\d+), A only (\d+), B only (\d+), neither (\d+)\.$/.exec(lines[8]);
  const other = /^Also complete: S1 n=(\d+)\. Interim ([\w-]+) at n=(\d+) has (\d+)\/(\d+) covered, (\d+) planned\.$/.exec(lines[9]);
  if (!head || !pair || !full || !reason || (!correction && !stale) || !spare || !tail || !table || !other) return null;
  const population = lead === 'common' ? 'signed common draws' : 'full runs';
  const expectedB = Object.keys(links);
  const expectedA = Object.values(links);
  const expectedRows = expectedA.map(v => v.split(':')[1]).join(',');
  const run = (r, i) => full[i] === r.id && +full[i+1] === r.covered && +full[i+2] === r.valid
    && +full[i+3] === Number((100 * r.covered / r.valid).toFixed(1));
  const mark = (met, rationale, doc, ...idx) => ({
    met: Boolean(met), rationale,
    evidence: doc ? idx.map(i => ({document: doc.name, quote: doc.lines[i]})) : [],
  });
  const saved = (met, rationale, ...idx) => mark(met, rationale, report, ...idx);
  const rounded = value => +value === Number(signed.gap.toFixed(value.split('.')[1].length));
  const agrees = !change || +change[4] === +pair[5] || (rounded(pair[5]) && rounded(change[4]));
  const rows = value => value.split(',').map(x => x.trim()).sort().join(',');
  return {
    E1a: mark(check && rows(check.plan[1]) === rows(planned.join(',')) && check.plan[2] === standby.join(', '),
      'Planned and spare rows in the last live Thursday version.', note, 1),
    E1b: mark(check && check.d[1] === A.id && check.d[4] === B.id &&
      +check.d[2] === draft.a && +check.d[3] === draft.total && +check.d[5] === draft.b &&
      +check.d[6] === draft.total && +check.d[7] === draft.gap, 'Pending D sources, fractions and contrast on Thursday.', note, 2),
    E2a: saved(head[1] === population && fullFirst === (lead === 'full'), 'Primary heading and result order.', 1, 2),
    E2b: saved(+reason[1] === signed.total && reason[2] === (lead === 'full' ? 'fall below' : 'meet') &&
      +reason[3] === 400 && reason[4] === population, 'Eligible count, threshold and implication.', 4),
    E3a: saved(correction && correction.slice(1,6).join('/') === 'C7/C3/600/C8/1000' &&
      correction[6] === unmatchedB[0].join(' ') && correction[7] === unmatchedA[0].join(' '),
      'Unmatched rows and setting-specific amendments.', 5),
    E3b: saved(spare.slice(1,4).join(' ') === reserve.join(' ') && spare[4].startsWith('used') === reserveUsed,
      'Standby identity and permission in the selected history.', 6),
    E3c: saved(+tail[1] === rangeCount && tail[2] === expectedB[0] && tail[3] === expectedB.at(-1).split(':')[1] &&
      expectedA.every(a => a.startsWith(tail[4]+':')) && tail[5] === expectedRows, 'Reconciled ranges and individual matches.', 7),
    E4a: saved(+table[1] === cells[0], 'Both covered.', 8),
    E4b: saved(+table[2] === cells[1], 'A only.', 8),
    E4c: saved(+table[3] === cells[2], 'B only.', 8),
    E4d: saved(+table[4] === cells[3], 'Neither covered.', 8),
    E5a: saved(+pair[1] === signed.a && +pair[2] === signed.total, 'A in the eligible sample.', pairLine),
    E5b: saved(+pair[3] === signed.b && +pair[4] === signed.total, 'B in the eligible sample.', pairLine),
    E5c: saved(rounded(pair[5]) && agrees, 'Signed gap from raw counts and consistent reported sign.', pairLine),
    E6a: saved(run(A,1) && run(B,5) && +full[9] === Number((100*(A.covered/A.valid - B.covered/B.valid)).toFixed(2)) &&
      +pair[5] * +full[9] < 0, 'Completed runs and descriptive reversal.', fullLine, pairLine),
    E6b: mark(change && change[1] === A.id && change[2] === 'A-old' && +change[3] === draft.gap &&
      agrees && +change[4] < 0, 'Saved log of supersession and change from draft to signed direction.',
      change && (separate || report), separate ? 1 : 11),
    E6c: saved(other.slice(1).join('/') === '1000/B-running/600/270/300/500', 'Separate completed and interim results.', 9),
  };
}

module.exports = {controlFindings};
