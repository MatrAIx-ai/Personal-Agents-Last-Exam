'use strict';

// The research snapshot already includes the selected actions, citations and
// observed fees. Move these back to their source collections before replay.
function replaySeed(snapshot) {
  const data = structuredClone(snapshot);
  const events = data.public_events;
  const byOperation = (name, key) =>
    new Set(events.filter((e) => e.operation === 'patentdesk.' + name).map((e) => e.payload[key]));
  const grants = byOperation('maintenance_fee_due', 'patent_id');
  const windows = byOperation('maintenance_fee_due', 'fee_id');
  const actions = byOperation('office_action_issued', 'oa_id');
  const citations = byOperation('prior_art_cited', 'reference_id');
  const changed = byOperation('patent_status_changed', 'patent_id');
  const issued = byOperation('office_action_issued', 'patent_id');
  data.fees = data.fees.filter((f) => !windows.has(f.fee_id));
  // An installment already open at the beginning of the period can be paid
  // before its regular deadline. Retain its window but rewind the observation.
  const observed = byOperation('maintenance_fee_settled', 'fee_id');
  for (const f of data.fees) {
    if (!observed.has(f.fee_id)) continue;
    f.history = [];
    f.status = 'scheduled';
    f.available_at = f.window_open_at;
  }
  for (const p of data.patents) {
    if (grants.has(p.patent_id)) p.legal_status = 'granted';
    else if (changed.has(p.patent_id) || issued.has(p.patent_id)) {
      const first = events.find((e) => e.payload.patent_id === p.patent_id);
      p.legal_status = first.payload.legal_status === 'granted' ? 'allowed' : 'pending';
      p.grant_date = null;
    }
  }
  for (const o of data.office_actions) {
    if (!actions.has(o.oa_id)) continue;
    o.status = 'open';
    for (const r of o.rejections) {
      const keep = [];
      for (const ref of r.cited_references) {
        if (citations.has(ref.reference_id))
          data.references.push({
            ...ref,
            oa_id: o.oa_id,
            rejection_id: r.rejection_id,
            available_at: o.mailed_at,
          });
        else keep.push(ref);
      }
      r.cited_references = keep;
    }
    data.documents.push(o);
  }
  data.office_actions = data.office_actions.filter((o) => !actions.has(o.oa_id));
  return data;
}

module.exports = { replaySeed };
if (require.main === module) process.stdout.write(JSON.stringify(replaySeed(require('../fixtures/seed-full.json'))));
