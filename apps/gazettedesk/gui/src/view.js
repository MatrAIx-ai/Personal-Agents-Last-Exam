'use strict';

// Read-only host reviewer HTML renderer for GazetteDesk.
function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function render(state) {
  const s = state || {};
  const docs = Array.isArray(s.documents) ? s.documents : [];
  const subs = Array.isArray(s.subscriptions) ? s.subscriptions : [];
  const cmps = Array.isArray(s.compliance_items) ? s.compliance_items : [];
  const mtgs = Array.isArray(s.meetings) ? s.meetings : [];
  const rsvps = Array.isArray(s.rsvps) ? s.rsvps : [];
  const binders = Array.isArray(s.binders) ? s.binders : [];

  const cmpRows = cmps.slice(0, 20).map((c) => (
    `<tr><td>${esc(c.item_id)}</td><td>${esc(c.document_number)}</td><td>${esc(c.title)}</td><td>${esc(c.effective_on || 'None')}</td><td>${esc(c.due_date)}</td><td>${esc(c.status)}</td><td>${c.amendment_review_required ? 'REVIEW' : 'OK'}</td></tr>`
  )).join('');

  const rsvpRows = rsvps.slice(0, 20).map((r) => (
    `<tr><td>${esc(r.rsvp_id)}</td><td>${esc(r.meeting_document_number)}</td><td>${esc(r.attendance_mode)}</td><td>${r.request_speaker_slot ? 'Yes' : 'No'}</td><td>${esc(r.status)}</td><td>${esc(r.speaker_slot || '')}</td></tr>`
  )).join('');

  const binderRows = binders.slice(0, 20).map((b) => (
    `<tr><td>${esc(b.binder_id)}</td><td>${esc(b.name)}</td><td>${esc(b.status)}</td><td>${(b.entries || []).length}</td></tr>`
  )).join('');

  return [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8"><title>GazetteDesk Reviewer Snapshot</title></head><body>',
    `<h1>GazetteDesk State Snapshot (${esc(s.account_id || 'acct-jordan')})</h1>`,
    `<p>Documents: ${docs.length} | Meetings: ${mtgs.length} | Subscriptions: ${subs.length} | Compliance Items: ${cmps.length} | RSVPs: ${rsvps.length} | Binders: ${binders.length}</p>`,
    '<h2>Compliance Checklists</h2>',
    `<table><thead><tr><th>ID</th><th>Doc</th><th>Title</th><th>Effective</th><th>Due</th><th>Status</th><th>Amendment</th></tr></thead><tbody>${cmpRows}</tbody></table>`,
    '<h2>Meeting RSVPs</h2>',
    `<table><thead><tr><th>ID</th><th>Notice</th><th>Mode</th><th>Speaker</th><th>Status</th><th>Slot</th></tr></thead><tbody>${rsvpRows}</tbody></table>`,
    '<h2>Research Binders</h2>',
    `<table><thead><tr><th>ID</th><th>Name</th><th>Status</th><th>Entries</th></tr></thead><tbody>${binderRows}</tbody></table>`,
    '<footer><p>GazetteDesk is a simulated regulatory monitoring workspace for research and is not affiliated with or endorsed by the Office of the Federal Register or NARA.</p></footer>',
    '</body></html>',
  ].join('\n');
}

module.exports = { render };
