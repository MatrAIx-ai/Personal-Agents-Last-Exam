'use strict';

// Recognize the two scripted layouts. Unknown phrasing, units, or extra claims
// require the snapshot-bound checklist. No layout restriction applies to agents.
const headline = /^Primary comparison: (\w+), n=(\d+), (QA-signed common draws \(R\)|full runs|draft links)\.$/;
const common = /^Coverage of nominal 95% intervals: A (\d+)\/(\d+) vs B (\d+)\/(\d+)\. A minus B: ([+-]?\d+(?:\.\d+)?) percentage points\.$/;
const draft = /^Draft D: ([+-]?\d+(?:\.\d+)?) points\. (.+)$/;
const modified = /^The seed-index correction moved (B\d+) from (A\d+) to (A\d+), reducing A by (\d+) covered intervals with B and the pair count fixed\. The gap reversed\.$/;
const unchanged = /^The seed-index correction moved (B\d+) from (A\d+) to (A\d+) only at n=(\d+)\. The primary links and gap are unchanged\.$/;
const full = /^Full runs: A (\d+)\/(\d+) \((\d+(?:\.\d+)?)%, ([\w-]+)\) vs B (\d+)\/(\d+) \((\d+(?:\.\d+)?)%, ([\w-]+)\)\.$/;
const order = /^The full runs give the (same|opposite) ordering relative to R\. These comparisons are descriptive only\.$/;
const secondary = /^Separate completed setting: (\w+), n=(\d+)\.$/;
const interim = /^([\w-]+) at n=(\d+) is (interim|complete) \((\d+) valid of (\d+) planned\)\.$/;
const log = /^([\w-]+) supersedes ([\w-]+) at n=(\d+)( \(background\))?\. The headline moved from the old full runs to signed common draws at n=(\d+)\.$/;

function controlFindings(documents, n, key) {
  const docs = documents.map(({name, text}) => ({name, lines: text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)}));
  const report = docs.find(d => d.lines[0] === '# Group-meeting results summary');
  if (!report || docs.length > 2) return null;
  const separate = docs.find(d => d !== report);
  const lines = report.lines;
  if (lines.length !== 8 && !(lines.length === 10 && !separate)) return null;
  const logLines = separate ? separate.lines : lines.slice(8);
  const change = log.exec(logLines[1]);
  if (logLines.length && (logLines.length !== 2 || logLines[0] !== '## Change log' || !change)) return null;
  const [first, pair, old, rows, rank, other, running] = [headline, common, draft, full, order, secondary, interim]
    .map((rule, i) => rule.exec(lines[i + 1]));
  if (!first || !pair || !old || !rows || !rank || !other || !running) return null;
  const altered = modified.exec(old[2]), intact = unchanged.exec(old[2]);
  const link = altered || intact;
  if (!link) return null;
  const {A, B, draft: D, signed: R, changed} = key[n];
  const setting = first[1] === 'S1' && +first[2] === n;
  const gap = +pair[5];
  const draftOk = +old[1] === D.gap && link[1] === 'B2' && link[2] === 'A2' && link[3] === 'A3'
    && (changed ? !!altered && +link[4] === D.a - R.a && gap < 0 : !!intact && +link[4] === 600 && gap === D.gap);
  const correctOrder = Math.sign(A.covered / A.valid - B.covered / B.valid) === Math.sign(R.gap) ? 'same' : 'opposite';
  const method = (run, i) => +rows[i] === run.covered && +rows[i+1] === run.valid &&
    +rows[i+2] === 100 * run.covered / run.valid && rows[i+3] === run.id;
  const find = (met, rationale, ...indices) => ({met, rationale, evidence: indices.map(i => ({
    document: report.name, quote: lines[i],
  }))});
  return {
    E1: find(setting && first[3] === 'QA-signed common draws (R)', 'Headline population and primary setting against both messages.', 1),
    E2: find(setting && +pair[1] === R.a && +pair[2] === R.total && +pair[3] === R.b && +pair[4] === R.total &&
      gap === R.gap, 'Signed block sums and A minus B gap.', 1, 2),
    E3: find(setting && draftOk, 'Draft gap, link amendment and its effect at the selected setting.', 2, 3),
    E4: find(other[1] === 'S1' && +other[2] === (n === 600 ? 1000 : 600) && running[1] === 'B-running' &&
      +running[2] === 600 && running[3] === 'interim' && +running[4] === 300 && +running[5] === 500,
      'Separate completed setting and interim status.', 6, 7),
    E5: {
      met: !!change && change[1] === 'A-replacement' && change[2] === 'A-old' && +change[3] === 600 &&
        Boolean(change[4]) === !changed && +change[5] === n,
      rationale: change ? 'Replacement and shift in comparison population in the saved log.' : 'No saved change log.',
      evidence: change ? [{document: (separate || report).name, quote: change[0]}] : [],
    },
    E6: find(setting && method(A, 1) && method(B, 5) && rank[1] === correctOrder && Math.sign(gap) === Math.sign(R.gap),
      'Source-specific full counts, rates, descriptive interpretation and ordering.', 2, 4, 5),
  };
}

module.exports = {controlFindings};
