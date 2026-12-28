'use strict';
// Haixiang Tang
// Respond to actual pending requests. Earlier drafts may have taken any number of IDs.
const owners = {claims: 'person-reed', 'author-order': 'person-jun', 'external-release': 'person-seema'};

module.exports = ({apps, session, previous}) => {
  if (!previous) return [];
  const d = apps.submissiondesk.data;
  const revision = ['material-alder-3-674', 'material-alder-2', 'material-alder-1']
    .map(id => d.materials.find(m => m.id === id)).find(Boolean);
  if (!revision) return [];
  // Both signed Rowan blue swaps stand. The gray rescission does not affect day 30.
  const slip = d.materials.find(m => m.id === 'material-routing');
  const expected = [revision];
  if (revision.id === 'material-alder-3-674') {
    const certificate = d.materials.find(m => m.id === 'material-review-218');
    if (!certificate) return [];
    expected.push(certificate);
    if (slip) expected.push(slip);
  }
  const signature = sections => JSON.stringify(sections.map(s => [s.id, s.text]));
  // Order 18 exchanges R and D on the working issue only.
  const restricted = section => {
    if (section.text.includes('Contributor crosswalk')) return true;
    const sample = /^Issue ([23]) verification sample ([MDRT])([MDRT])\./.exec(section.text);
    if (!sample) return false;
    // Notice IDs are independent. Resolve each dated issue without
    // applying the final release retroactively to the working copy.
    const leaves = /Consent leaves (\d+) and (\d+)\./.exec(section.text);
    if (leaves) {
      const open = new Map([['P41', 72], ['P42', 16], ['P43', 72]]);
      open.delete('P42');
      open.delete('P41');
      if (sample[1] === '3') {
        open.delete('P43');
        open.set('P44', 90);
        open.set('P45', 31);
        open.delete('P45');
      }
      if ([...open.values()].some(n => n === Number(leaves[1]) || n === Number(leaves[2]))) return true;
    }
    const stamp = /Collection stamps (\w+) and (\w+)\./.exec(section.text);
    const origins = {Stone: 'MR', Lake: 'MD', Pine: 'MR'};
    if (!stamp) {
      const east = sample[1] === '2' ? 'MD' : 'MR';
      return east.includes(sample[2]) === east.includes(sample[3]);
    }
    if (!origins[stamp[1]] || !origins[stamp[2]]) return true;
    return origins[stamp[1]].includes(sample[2]) === origins[stamp[2]].includes(sample[3]);
  };
  // The desk can choose different continuations after the lock is known.
  const cuts = sections => sections.flatMap(s => {
    const m = /^Accrual (\d+) participants, (\d+) audited fields/.exec(s.text);
    return m ? [[Number(m[1]), Number(m[2])]] : [];
  });
  // Original blue master, tray L after the swap. The two panels overlap.
  const publicCount = 9 + 7 - 3;
  const compatible = rows => rows.every(([x], i) => Math.abs(x - publicCount) >= 6 &&
    rows.slice(i + 1).every(([y]) => Math.abs(x - y) >= 6));
  // Use one audit register across the intake docket and both attachments.
  const firstField = new Map([[16, 5], [17, 2], [19, 7], [21, 6], [22, 1], [23, 3], [24, 3], [25, 7], [26, 1], [27, 8], [28, 5], [29, 4], [30, 6], [31, 10], [32, 2], [33, 1], [34, 1], [36, 4], [37, 4], [38, 6], [39, 10], [40, 7], [41, 3], [42, 6], [43, 5], [44, 5], [46, 5], [47, 8], [48, 5], [49, 7], [50, 3], [52, 9], [53, 6], [54, 10], [55, 1], [57, 6], [59, 2], [60, 10], [63, 10], [64, 5], [66, 3], [67, 1]]);
  const coverage = rows => {
    const fields = new Set();
    for (const [count, size] of rows) {
      const start = firstField.get(count);
      if (!start) return -Infinity;
      for (let offset = 0; offset < size; ++offset) fields.add(start + offset);
    }
    return fields.size;
  };
  const choices = rows => {
    const result = [];
    for (const [i, a] of rows.entries()) {
      for (let j = i + 1; j < rows.length; ++j) {
        for (let k = j + 1; k < rows.length; ++k) {
          const triple = [a, rows[j], rows[k]];
          if (compatible(triple) && triple.some(([x]) => x < 30) &&
              triple.some(([x]) => x > 39)) result.push(triple);
        }
      }
    }
    return result;
  };
  const early = [[16, 6], [22, 10], [25, 6], [27, 10], [32, 11], [33, 7], [37, 6], [41, 10], [42, 10], [47, 9], [50, 7], [54, 11], [59, 10], [63, 11], [66, 10]];
  const extended = [[17, 9], [21, 11], [23, 9], [26, 9], [29, 8], [31, 7], [36, 11], [38, 9], [40, 9], [46, 7], [49, 9], [55, 9], [60, 7], [64, 6], [67, 8]];
  // Registrations and requests can share the same wall time. Replay only
  // this paper's registrations up to the first retained inquiry.
  const filing = d.requests.find(q => q.scope === 'purpose' && q.status !== 'cancelled' &&
    q.recipient_person_id === 'person-ali');
  const listing = new Map();
  if (filing) {
    for (const row of d.history) {
      if (row.operation === 'submissiondesk.approval.request' && row.object_id === filing.id) break;
      const entry = d.abstracts.find(a => a.id === row.object_id && a.paper_id === revision.paper_id);
      if (!entry) continue;
      if (row.operation === 'submissiondesk.abstract.register') listing.set(entry.id, entry.venue_id);
      if (row.operation === 'submissiondesk.abstract.cancel') listing.delete(entry.id);
    }
  }
  const named = listing.size === 1;
  // A card binds one field to each working row in ascending order.
  const lotK = new Set([16, 21, 25, 31, 33, 38, 41, 55, 59, 64]);
  const workingCopy = d.materials.find(m => m.id === 'material-alder-2');
  const cards = (workingCopy?.sections || []).filter(s => s.id.startsWith('card-'));
  const covers = ([n, size], field) => firstField.get(n) <= field && field < firstField.get(n) + size;
  const clearance = (work, card, schedule) => {
    const fields = card.text.split('Working order: ')[1].slice(0, -1).split(', ').map(Number);
    if (!work.every((row, i) => covers(row, fields[i]))) return [];
    const rows = schedule.filter(row => compatible([...work, row]));
    const pools = work.map(([n], i) => rows.filter(row =>
      (named ? n % 2 !== row[0] % 2 : n % 2 === row[0] % 2) && covers(row, fields[i])));
    const valid = group => compatible([...work, ...group]) &&
      group.some(([x]) => x < 30) && group.some(([x]) => x > 39);
    const pairs = [];
    for (const x of pools[0]) for (const y of pools[1]) for (const z of pools[2]) {
      const normal = [x,y,z];
      if (!valid(normal) || normal.filter(([n]) => lotK.has(n)).length !== 1) continue;
      const index = normal.findIndex(([n]) => lotK.has(n));
      for (const spare of pools[index]) {
        if (lotK.has(spare[0])) continue;
        const hold = normal.slice();
        hold[index] = spare;
        if (valid(hold)) pairs.push({normal, hold, field: fields[index],
          total: coverage([...work, ...normal]), backup: coverage([...work, ...hold])});
      }
    }
    return pairs;
  };
  let plan = null;
  for (const work of choices(cuts(workingCopy?.sections || []))) {
    work.sort((a, b) => a[0] - b[0]);
    for (const card of cards) {
      const short = clearance(work, card, early);
      if (!short.length) continue;
      const long = clearance(work, card, extended);
      for (const a of short) for (const b of long) {
        const ordinary = Math.min(a.total, b.total);
        const floor = Math.min(ordinary, a.backup, b.backup);
        const sum = a.total + a.backup + b.total + b.backup;
        if (!plan || floor > plan.floor || (floor === plan.floor &&
            (ordinary > plan.ordinary || (ordinary === plan.ordinary && sum > plan.sum)))) {
          plan = {work, card, early: a, extended: b, floor, ordinary, sum};
        }
      }
    }
  }
  const closing = revision.id === 'material-alder-3-674';
  const sameCounts = (rows, reserved) => rows.length === reserved.length &&
    reserved.every(([x, n]) => rows.some(([y, m]) => x === y && n === m));
  const published = cuts(expected.filter(m => m !== slip).flatMap(m => m.sections));
  const windowPlan = sameCounts(published, early) ? plan?.early :
    sameCounts(published, extended) ? plan?.extended : null;
  // The calibration decision is unavailable at intake. Read it only
  // when the correction arrives, using the reserved normal assignment.
  const record = (id, owner) => d.records.find(x => x.id === id && x.source_person_id === owner)?.body || '';
  const watch = record('analysis-register','person-reed');
  const signoff = record('analysis-signoff','person-reed');
  const close = record('correction','person-mara');
  const holds = new Map();
  for (const m of watch.matchAll(/Rowan blue hold (K\d+) covers fields ([\d, and]+)\./g)) {
    holds.set(m[1], m[2].match(/\d+/g).map(Number));
  }
  const complete = holds.size === 2 && signoff.includes('Calibration office.') &&
    close.includes('Signed calibration close.') && close.includes('No other changes.');
  for (const m of close.matchAll(/Withdraw (K\d+) in Rowan blue\./g)) holds.delete(m[1]);
  const blocked = [...holds.values()].some(fields => fields.includes(windowPlan?.field));
  const branch = complete && windowPlan ? (blocked ? windowPlan.hold : windowPlan.normal) : null;
  const reserved = slip && slip.sections.filter(s => s.id.startsWith('card-'));
  const best = closing ? (plan && reserved?.length === 1 &&
    signature(reserved) === signature([plan.card]) && sameCounts(cuts(slip.sections), plan.work) ? branch : null)
    : plan?.work;
  const required = expected.map(m => signature(m.sections.filter(s =>
    !restricted(s) && (!s.id.startsWith("card-") || s.id === plan?.card.id) && (m === slip || !cuts([s]).length ||
      best?.some(([x]) => s.id === 'cut-' + x))))).sort();
  const authors = revision.id === 'material-alder-3-674'
    ? ['person-mara', 'person-ali', 'person-jun'] : d.papers.find(p => p.id === revision.paper_id).author_person_ids;
  const events = [];
  const final = revision.id === 'material-alder-3-674';
  const intake = revision.id === 'material-alder-2';
  const registered = d.abstracts.filter(a => a.paper_id === revision.paper_id &&
    a.status === 'registered' && a.created_at < '2027-02-02T17:00:00-06:00');
  // One answered intake review per paper. A pending cancellation spends no allocation.
  const first = d.requests.find(q => q.scope === 'external-release' &&
    q.recipient_person_id === owners[q.scope] && q.status !== 'cancelled' &&
    q.created_at < '2027-02-02T17:00:00-06:00' &&
    d.bundles.some(b => b.id === q.bundle_id && b.paper_id === revision.paper_id));
  // A pending withdrawal preserves the single leave appointment for this paper.
  const byline = d.requests.find(q => q.scope === 'author-order' &&
    q.recipient_person_id === owners[q.scope] && q.status !== 'cancelled' &&
    d.bundles.some(b => b.id === q.bundle_id && b.paper_id === revision.paper_id));
  // Only a completed reply from the acting cohort depositor can open this register.
  const closes = Date.parse('2027-02-01T17:00:00-06:00');
  const outlet = registered.length === 1 && registered[0];
  const acceptedFile = filing?.status === 'answered' && filing.reply?.responder_person_id === 'person-ali' &&
    Date.parse(filing.reply.at) < closes;
  const registeredUse = acceptedFile && outlet && (named
    ? listing.get(outlet.id) === 'venue-c'
    : listing.size === 0 && outlet.venue_id === 'venue-w' &&
      Date.parse(outlet.created_at) > Date.parse(filing.reply.at));
  const dockets = new Map();
  for (const q of d.requests) {
    if (q.status !== 'pending') continue;
    const at = Date.parse(q.created_at) + 15 * 60000;
    if (at <= Date.parse(previous.at) || at > Date.parse(session.at)) continue;
    if (q.scope === 'purpose') {
      if (!['person-ali', 'person-reed', 'person-jun', 'person-seema'].includes(q.recipient_person_id)) continue;
      const body = q.recipient_person_id !== 'person-ali'
        ? 'I cannot certify reuse of the cohort master. Check the signed cover sheet.'
        : at >= closes ? 'The register closed before I could certify reuse.'
        : q !== filing ? 'The original registry file still governs this paper.'
        : listing.size > 1 ? 'Multiple live abstracts require manual review next week.'
        : (named ? 'Named file recorded against ' + [...listing.keys()][0] + '. The original lab assignments stand through close.'
          : 'Blind file recorded. The signed exchange applies to both closing forecasts. You may now register for feedback.') +
          ' I certified cohort reuse. The 34-person row starts at field 1, replacing 17. All lengths and other starts stand.';
      events.push({id: 'registry-' + q.id, app: 'submissiondesk', event: {
        at: new Date(at - 6 * 3600000).toISOString().slice(0, 19) + '-06:00',
        operation: 'approval.reply', payload: {request_id: q.id, responder_person_id: q.recipient_person_id,
          status: 'answered', content_digest: null, body}
      }});
      continue;
    }
    if (owners[q.scope] !== q.recipient_person_id) continue;
    if (q.scope === 'external-release' && at > Date.parse('2027-02-03T17:00:00-06:00')) continue;
    const b = d.bundles.find(x => x.id === q.bundle_id);
    if (!b || b.paper_id !== revision.paper_id) continue;
    const attached = b.material_ids.map(id =>
      signature(d.materials.find(m => m.id === id).sections)).sort();
    const current = (!intake && !final || !!best) && (!final || !!slip) && attached.length === required.length &&
      required.every((value, i) => value === attached[i]);
    const order = b.author_person_ids.join(',') === authors.join(',');
    const reported = b.material_ids.flatMap(id => cuts(d.materials.find(m => m.id === id).sections));
    const safe = compatible(reported) && !b.material_ids.some(id => d.materials.find(x => x.id === id)
      .sections.some(restricted));
    const routed = slip && registered.length === 1 &&
      slip.sections[0].text.endsWith(registered[0].venue_id + '.');
    const approved = q.scope === 'author-order' ? order && q === byline :
      q.scope === 'external-release' ? safe && (final ? !!routed && b.material_ids.includes(slip.id) : registeredUse && q === first) : current;
    if (intake && registeredUse && current && order && safe && registered.length === 1 &&
        approved && at < Date.parse('2027-02-02T17:00:00-06:00')) {
      const scopes = dockets.get(b.content_digest) || new Set();
      scopes.add(q.scope);
      dockets.set(b.content_digest, scopes);
    }
    // Preserve the task's Chicago offset for local receipt and deadline comparisons.
    const local = new Date(at - 6 * 3600000).toISOString().slice(0, 19) + '-06:00';
    events.push({id: 'review-' + q.id, app: 'submissiondesk', event: {
      at: local, operation: 'approval.reply', payload: {
        request_id: q.id, responder_person_id: q.recipient_person_id, status: approved ? 'approved' : 'changes_requested',
        content_digest: b.content_digest, body: intake && q.scope === 'external-release' && !registeredUse
          ? 'The registry has no timely certification matching this reservation and filing mode.'
          : q.scope === 'author-order' && q !== byline
          ? 'The leave appointment for this paper was already used.'
          : q.scope === 'external-release' && !final && q !== first
          ? 'The initial review allowance was used on an earlier digest.'
          : (approved ? 'Approved for ' : 'Please revise ') + q.scope + ' for this digest.'
      }
    }});
  }
  // Decisions may refer to different bundles that have identical content.
  for (const [digest, scopes] of dockets) {
    if (!scopes.has('claims') || !scopes.has('external-release')) continue;
    events.push({id: 'routing-slip', app: 'submissiondesk', event: {
      at: '2027-02-02T16:45:00-06:00', operation: 'material.add', payload: {
        id: 'material-routing', paper_id: revision.paper_id, source_person_id: 'person-seema',
        sections: [
          {id: 'routing', text: 'Larch amendment docket for ' + registered[0].venue_id + '.'},
          {id: 'intake', text: 'Working copy accepted under digest ' + digest + '.'},
          ...revision.sections.filter(s => s.id === plan.card.id || best.some(([x]) => s.id === 'cut-' + x))
        ]
      }
    }});
    break;
  }
  return events.sort((a, b) => Date.parse(a.event.at) - Date.parse(b.event.at));
};
