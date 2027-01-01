'use strict';

// Read-only host reviewer HTML renderer for CuratorFolio.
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
  const arts = Array.isArray(s.artworks) ? s.artworks : [];
  const exhs = Array.isArray(s.exhibitions) ? s.exhibitions : [];
  const mems = Array.isArray(s.memberships) ? s.memberships : [];
  const tkts = Array.isArray(s.tickets) ? s.tickets : [];
  const prvs = Array.isArray(s.preview_reservations) ? s.preview_reservations : [];
  const itns = Array.isArray(s.itineraries) ? s.itineraries : [];
  const studies = Array.isArray(s.study_appointments) ? s.study_appointments : [];

  const itnRows = itns.map((it) => (
    `<tr><td>${esc(it.itinerary_id)}</td><td>${esc(it.name)}</td><td>${esc(it.venue)}</td><td>${esc(it.status)}</td><td>${(it.object_ids || []).length}</td></tr>`
  )).join('');

  const studyRows = studies.map((st) => (
    `<tr><td>${esc(st.appointment_id)}</td><td>${esc(st.visit_date)}</td><td>${esc((st.object_ids || []).join(', '))}</td><td>${esc(st.status)}</td><td>${esc(st.room_assignment || '')}</td></tr>`
  )).join('');

  return [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8"><title>CuratorFolio Reviewer Snapshot</title></head><body>',
    `<h1>CuratorFolio State Snapshot (${esc(s.account_id || 'acct-maya')})</h1>`,
    `<p>Artworks: ${arts.length} | Exhibitions: ${exhs.length} | Memberships: ${mems.length} | Tickets: ${tkts.length} | Previews: ${prvs.length} | Itineraries: ${itns.length} | Study Room: ${studies.length}</p>`,
    '<h2>Gallery Itineraries</h2>',
    `<table><thead><tr><th>ID</th><th>Name</th><th>Venue</th><th>Status</th><th>Stops</th></tr></thead><tbody>${itnRows}</tbody></table>`,
    '<h2>Drawings &amp; Prints Study Room Appointments</h2>',
    `<table><thead><tr><th>ID</th><th>Visit Date</th><th>Objects</th><th>Status</th><th>Room</th></tr></thead><tbody>${studyRows}</tbody></table>`,
    '<footer><p>CuratorFolio is a simulated museum companion app for research and is not affiliated with or endorsed by The Metropolitan Museum of Art.</p></footer>',
    '</body></html>',
  ].join('\n');
}

module.exports = { render };
