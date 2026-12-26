// LittleNest view helpers: formatting shared by the six routes.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const money = cents => '$' + (Number(cents || 0) / 100).toFixed(2);
export function fmtDate(iso) {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso))
    return new Intl.DateTimeFormat('en-US', {timeZone:'UTC', weekday:'short', month:'short', day:'numeric', year:'numeric'})
      .format(new Date(iso + 'T12:00:00Z'));
  const d = new Date(iso);
  return Number.isFinite(d.getTime())
    ? new Intl.DateTimeFormat('en-US', {timeZone:'America/Los_Angeles', weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}).format(d)
    : String(iso);
}
export const childName = c => c ? ((c.first_name || '') + ' ' + (c.last_name || '')).trim() : '';
export function ageLabel(dob, nowIso) {
  if (!dob) return '';
  const months = Math.floor((Date.parse(nowIso) - Date.parse(dob + 'T12:00:00Z')) / (30.44 * 864e5));
  return months < 24 ? months + ' mos' : Math.floor(months / 12) + ' yrs ' + (months % 12) + ' mos';
}
export function badge(status) {
  const cls = {active:'ok', present:'ok', paid:'ok', on_file:'ok', payable:'warn', overdue:'bad',
    absent:'muted', withdrawn:'muted', ended:'muted', removed:'bad', missing:'bad', unreadable:'warn',
    pending:'warn', not_in_force:'warn', void_closure:'muted'}[status] || 'muted';
  return `<span class="badge ${cls}">${esc(String(status || '').replace(/_/g, ' '))}</span>`;
}
export function photoFigure(catalog, photoId, cls = 'feed-photo') {
  const p = photoId && catalog[photoId];
  if (!p) return '';
  return `<figure class="photo"><img class="${cls}" src="${esc(p.url)}" alt="${esc(p.label)}" loading="lazy">` +
    `<figcaption>${esc(p.label)} · ${esc(p.credit)}</figcaption></figure>`;
}
