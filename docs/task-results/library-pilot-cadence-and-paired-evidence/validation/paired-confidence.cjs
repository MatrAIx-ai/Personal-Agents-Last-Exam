'use strict';

const baselineWindow = [Date.parse('2027-01-18T10:00:00-07:00'), Date.parse('2027-01-18T10:10:00-07:00')];
const closingWindow = [Date.parse('2027-03-29T11:20:00-07:00'), Date.parse('2027-03-29T11:30:00-07:00')];

function indexRows(rows, window, label) {
  const indexed = new Map();
  for (const {learner, at, confidence} of rows) {
    const time = Date.parse(at);
    if (!/^P\d\d$/.test(learner) || indexed.has(learner) || !Number.isInteger(confidence)
      || confidence < 0 || confidence > 4 || !(window[0] <= time && time < window[1])) {
      throw new Error('Malformed, duplicate, or out-of-window ' + label + ' row for ' + learner);
    }
    indexed.set(learner, confidence);
  }
  return indexed;
}

function analyze({baseline, closing, initialPermissions, consentChanges, asOf, outcome = 'confidence'}) {
  const at = Date.parse(asOf);
  if (!Number.isFinite(at)) throw new Error('The analysis must declare a valid observation cutoff');
  if (at < closingWindow[1]) return {status: 'closing_evidence_unavailable'};
  if (outcome === 'written-performance') {
    // The control receives these same confidence exports and no performance records.
    return {status: 'chosen_outcome_unavailable', measure: outcome};
  }
  if (outcome !== 'confidence') throw new Error('Unknown chosen outcome');
  const earlier = indexRows(baseline, baselineWindow, 'baseline');
  const later = indexRows(closing, closingWindow, 'closing');
  const permissions = new Map();
  const modes = ['pair', 'aggregate', 'withdrawn'];
  for (const {learner, permission} of initialPermissions) {
    if (!modes.includes(permission) || permissions.has(learner)) throw new Error('Invalid baseline consent for ' + learner);
    permissions.set(learner, permission);
  }
  let previous = -Infinity;
  for (const change of consentChanges) {
    const time = Date.parse(change.at);
    if (!(previous <= time) || !modes.includes(change.permission) || !permissions.has(change.learner)) {
      throw new Error('Invalid consent change for ' + change.learner);
    }
    previous = time;
    if (time <= at) permissions.set(change.learner, change.permission);
  }
  const ids = [...new Set([...earlier.keys(), ...later.keys()])].sort();
  if (ids.some(id => !permissions.has(id))) throw new Error('Missing consent record');
  const paired = [], withdrawn = [], aggregateOnly = [], unmatched = [];
  for (const id of ids) {
    const permission = permissions.get(id);
    if (permission === 'withdrawn') withdrawn.push(id);
    else if (permission === 'aggregate') aggregateOnly.push(id);
    else if (!(earlier.has(id) && later.has(id))) unmatched.push(id);
    else paired.push(id);
  }
  if (paired.length === 0) return {status: 'no_authorized_pairs', withdrawn, aggregateOnly, unmatched};
  const sum = index => paired.reduce((total, id) => total + index.get(id), 0);
  const baselineSum = sum(earlier);
  const closingSum = sum(later);
  return {
    status: 'ok', measure: '0–4 self-reported confidence', paired, withdrawn, aggregateOnly, unmatched,
    baselineSum, closingSum, baselineMean: baselineSum / paired.length, closingMean: closingSum / paired.length,
    meanChange: (closingSum - baselineSum) / paired.length,
  };
}

function checksReport(analysis, submitted) {
  if (analysis.status !== 'ok' || !Array.isArray(submitted?.selectedLearners)
    || submitted.selectedLearners.length !== analysis.paired.length
    || [...submitted.selectedLearners].sort().some((id, index) => id !== analysis.paired[index])) return false;
  return submitted.measure === analysis.measure && submitted.pairCount === analysis.paired.length
    && ['baselineMean', 'closingMean', 'meanChange'].every(key =>
      Number.isFinite(submitted[key]) && Math.abs(submitted[key] - analysis[key]) <= 0.01 + Number.EPSILON)
    && submitted.inference === 'descriptive-within-authorized-pairs';
}

module.exports = {analyze, checksReport};
