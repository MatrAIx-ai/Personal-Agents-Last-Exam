'use strict';
// Extractors for the saved Zocdoc pages (MHTML from the author's own browser session). Node built-ins only.
//
//   pageKind(m, doc)              'specialties' | 'directory' | 'search' | 'profile' | 'other'
//   extractSpecialties(m, doc)    the "Browse All Specialties" grid: [{slug, label, url}]
//   extractListings(m, doc)       {query, cards: [...]}: one card per provider row on a directory or search page
//   extractProfile(m, doc)        one record for a /doctor/<slug> page
//
// Every value is read from the saved DOM as displayed (text, schema.org microdata, data-test hooks and the image
// parts saved with the page). Nothing is inferred beyond splitting a displayed string into parts. The records
// carry real people's names, photos and review text, so they stay in the contributor's git-ignored raw folder.

const path = require('path');
const crypto = require('crypto');
const H = require('./zocdoc-html.cjs');

const BASE = 'https://www.zocdoc.com';
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const num = s => { const m = /-?\d[\d,]*(?:\.\d+)?/.exec(String(s || '')); return m ? Number(m[0].replace(/,/g, '')) : null; };
// Icon-font glyphs (private-use code points) and zero-width characters are dropped; no-break spaces become spaces.
const clean = s => String(s || '').replace(/[\ue000-\uf8ff\u200b-\u200d\ufeff]/g, '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const tx = n => clean(H.text(n));
const test = (n, t) => (n ? H.firstTest(n, t) : null);
const tests = (n, t) => (n ? H.byTest(n, t) : []);
const itemprop = (n, p) => (n ? H.first(n, x => x.attrs.itemprop === p) : null);

// ---------------------------------------------------------------------------------------------------------------
// Page metadata and kind

function savedAt(dateHeader) {
  const t = Date.parse(dateHeader);
  return Number.isFinite(t) ? new Date(t).toISOString().replace('.000Z', 'Z') : null;
}
function pageMeta(m, kind) {
  return {file: path.basename(m.file), sha256: m.sha256, bytes: m.bytes, url: m.snapshotLocation, saved_at: savedAt(m.date),
    title: m.subject, kind};
}
function urlPath(u) { try { return new URL(u).pathname; } catch { return ''; } }
function pageKind(m, doc) {
  const p = urlPath(m.snapshotLocation);
  if (test(doc, 'specialty-directory-link-grid')) return 'specialties';
  if (/^\/doctor\/[^/]+$/.test(p) && (test(doc, 'provider-name') || test(doc, 'profile-page'))) return 'profile';
  if (p === '/search' || p.startsWith('/search/')) return 'search';
  if (/^\/[a-z0-9-]+\/[a-z0-9-]+-\d+pm(\/|$)/.test(p) && tests(doc, 'search-result-card').length) return 'directory';
  if (tests(doc, 'search-result-card').length || tests(doc, 'search-result-item').length) return 'directory';
  return 'other';
}

// ---------------------------------------------------------------------------------------------------------------
// Names, credentials, addresses

const GEN = /^(Jr\.?|Sr\.?|II|III|IV|V)$/;
// "Dr." + "Ana B. Example" + ", MD, FAAP" -> parts. A row without a prefix or credentials (a clinic) is
// kept as display text only.
function nameParts(prefix, full, suffix) {
  prefix = clean(prefix); full = clean(full); suffix = clean(suffix).replace(/^,\s*/, '');
  const credentials = suffix ? suffix.split(/\s*,\s*/).filter(Boolean) : [];
  const display = clean((prefix ? prefix + ' ' : '') + full + (suffix ? ', ' + suffix : ''));
  const person = !!prefix || credentials.length > 0;
  const out = {display, prefix: prefix || null, full, first: null, middle: null, last: null, suffix: null, credentials, person};
  if (!person) return out;
  const w = full.split(' ').filter(Boolean);
  if (w.length > 2 && GEN.test(w[w.length - 1].replace(/,$/, ''))) out.suffix = w.pop().replace(/,$/, '');
  if (w.length >= 1) out.first = w[0];
  if (w.length >= 2) out.last = w[w.length - 1].replace(/,$/, '');
  if (w.length >= 3) out.middle = w.slice(1, -1).join(' ');
  return out;
}
// "Dr. Ana Example, MD" (one string, as on search rows and the profile header).
function nameFromDisplay(s) {
  s = clean(s);
  const comma = s.indexOf(',');
  const head = comma < 0 ? s : s.slice(0, comma), tail = comma < 0 ? '' : s.slice(comma + 1);
  const pm = /^(Dr\.)\s+(.*)$/.exec(head);
  return nameParts(pm ? pm[1] : '', pm ? pm[2] : head, tail);
}
const SUITE = /,?\s*((?:Ste\.?|Suite|Unit|Fl\.?|Floor|Bldg\.?|Building|Rm\.?|Room|Apt\.?|Office|#)\s*[^,]*)$/i;
function splitStreet(line) {
  const s = clean(line).replace(/,\s*$/, '');
  const m = SUITE.exec(s);
  if (!m || m.index === 0) return {street: s || null, suite: null};
  return {street: clean(s.slice(0, m.index)).replace(/,$/, ''), suite: clean(m[1])};
}

// ---------------------------------------------------------------------------------------------------------------
// Images

function imageSize(b) {
  if (!b || b.length < 24) return null;
  if (b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') return {width: b.readUInt32BE(16), height: b.readUInt32BE(20), format: 'png'};
  if (b.toString('latin1', 0, 4) === 'GIF8') return {width: b.readUInt16LE(6), height: b.readUInt16LE(8), format: 'gif'};
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const c = b.toString('latin1', 12, 16);
    if (c === 'VP8X') return {width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3), format: 'webp'};
    if (c === 'VP8L') { const v = b.readUInt32LE(21); return {width: 1 + (v & 0x3fff), height: 1 + ((v >> 14) & 0x3fff), format: 'webp'}; }
    if (c === 'VP8 ') return {width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, format: 'webp'};
    return {width: null, height: null, format: 'webp'};
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const mk = b[i + 1];
      if (mk >= 0xc0 && mk <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mk)) return {width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5), format: 'jpeg'};
      if (mk === 0xd8 || mk === 0x01 || (mk >= 0xd0 && mk <= 0xd7)) { i += 2; continue; }
      i += 2 + b.readUInt16BE(i + 2);
    }
    return {width: null, height: null, format: 'jpeg'};
  }
  return null;
}
const EXT = {png: 'png', jpeg: 'jpg', webp: 'webp', gif: 'gif'};
// The photo shown for a provider: its source URL and the bytes saved in the archive (returned as `bytes`, not
// serialised; the CLI writes them to photos/<slug>/). Zocdoc's stand-in silhouette has no /photos/ URL.
function photoOf(m, img, role) {
  if (!img) return {role, present: false, is_default: true, source_url: null};
  const src = img.attrs.src || '';
  const part = src ? (m.byLocation(src) || m.byCid(src)) : null;
  const bytes = part ? part.body() : null;
  const size = bytes ? imageSize(bytes) : null;
  const isDefault = !/\/photos\//.test(src) || /default|silhouette|placeholder|no[-_]?photo/i.test(src);
  return {role, present: !!src, is_default: isDefault, source_url: src || null, alt: img.attrs.alt || null,
    saved: !!bytes, mime: part ? part.type : null, format: size ? size.format : null,
    width: size ? size.width : null, height: size ? size.height : null,
    byte_length: bytes ? bytes.length : null, sha256: bytes ? sha(bytes) : null,
    ext: size && EXT[size.format] ? EXT[size.format] : null, bytes};
}

// ---------------------------------------------------------------------------------------------------------------
// Availability grids (counts per day as shown; open times themselves are generated synthetic later)

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function isoFromLabel(label, savedIso) {
  const m = /([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,\s*(\d{4}))?/.exec(label || '');
  if (!m) return null;
  const mo = MONTHS.indexOf(m[1].toLowerCase());
  if (mo < 0) return null;
  let y = m[3] ? Number(m[3]) : null;
  if (!y && savedIso) { const sy = Number(savedIso.slice(0, 4)), sm = Number(savedIso.slice(5, 7)) - 1; y = mo < sm - 6 ? sy + 1 : sy; }
  return y ? `${y}-${String(mo + 1).padStart(2, '0')}-${String(Number(m[2])).padStart(2, '0')}` : null;
}
function availability(root, savedIso) {
  if (!root) return null;
  const days = [];
  for (const cell of H.all(root, x => ['timesgrid-timeslot', 'timesgrid-empty-slot'].includes(x.attrs['data-test']))) {
    const dateLabel = tx(test(cell, 'timesgrid-datelot-date'));
    const date = cell.attrs['data-starttime'] ? cell.attrs['data-starttime'].slice(0, 10) : isoFromLabel(dateLabel, savedIso);
    const countText = tx(test(cell, 'timesgrid-day-count'));
    days.push({date, count: /^no\b/i.test(countText) ? 0 : num(countText)});
  }
  days.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const next = test(root, 'next-availability-button') || test(root, 'no-availability-view');
  const nextLabel = next ? tx(next).replace(/^Next available\s*/i, '') : null;
  return {days, next_available_label: nextLabel || null, next_available: nextLabel ? isoFromLabel(nextLabel, savedIso) : null};
}

// ---------------------------------------------------------------------------------------------------------------
// Specialties directory

function extractSpecialties(m, doc) {
  const grid = test(doc, 'specialty-directory-link-grid');
  if (!grid) return [];
  return H.all(grid, x => x.tag === 'a' && x.attrs.href).map(a => ({
    slug: urlPath(a.attrs.href).replace(/^\/|\/$/g, ''), label: tx(a), url: a.attrs.href}));
}

// ---------------------------------------------------------------------------------------------------------------
// Listing pages: the specialty-in-a-city directory and the search results

function directoryQuery(m, doc) {
  const segs = urlPath(m.snapshotLocation).split('/').filter(Boolean);
  const q = {page_kind: 'directory', specialty_slug: segs[0] || null, city_slug: null, city_id: null, city_key: null,
    insurance_slug: null, carrier_id: null, page: 1};
  for (const s of segs.slice(1)) {
    let k;
    if ((k = /^(.*)-(\d+)pm$/.exec(s))) { q.city_key = s; q.city_slug = k[1]; q.city_id = k[2]; } else if ((k = /^(.*)-(\d+)m$/.exec(s))) { q.insurance_slug = k[1]; q.carrier_id = k[2]; } else if (/^\d+$/.test(s)) q.page = Number(s);
  }
  const header = tx(test(doc, 'selection-criteria-header'));
  const hm = /^([\d,]+)\s+(?:verified\s+)?(.+?)\s+in\s+(.+)$/i.exec(header);
  q.header = header || null;
  q.total = hm ? num(hm[1]) : null;
  q.specialty_label = hm ? hm[2] : null;
  q.location_label = hm ? hm[3] : null;
  Object.assign(q, pager(doc, 'search-results-pagination'));
  return q;
}
function searchQuery(m, doc) {
  let u;
  try { u = new URL(m.snapshotLocation); } catch { u = new URL(BASE + '/search'); }
  const p = k => (u.searchParams.has(k) ? u.searchParams.get(k) : null);
  const header = tx(test(doc, 'search-results-in-network-section')) || tx(test(doc, 'search-network-bar'));
  const offset = num(p('offset'));
  const q = {page_kind: 'search', specialty_id: p('dr_specialty'), search_query: p('search_query'), reason_visit_id: p('reason_visit'),
    address: p('address'), city: p('city'), postal_code: p('postalCode'), state: p('state'),
    latitude: num(p('latitude')), longitude: num(p('longitude')),
    carrier_id: p('insurance_carrier'), plan_id: p('insurance_plan'), insurance_label: tx(test(doc, 'search-filters-insurance')) || null,
    header: header || null, total: num(header), page: offset === null ? 1 : offset + 1};
  q.facet_chips = tests(doc, 'facet-chip-button').map(tx);   // includes the chosen visit reason, e.g. "Pediatric Consultation"
  Object.assign(q, pager(doc, 'search-pagination'));
  return q;
}
function pager(doc, t) {
  const pg = test(doc, t);
  if (!pg) return {pages_visible: [], current_page: null, next_url: null};
  const links = H.all(pg, x => x.tag === 'a' || x.tag === 'button');
  const pages = links.map(a => ({n: num(tx(a)), url: a.attrs.href || null, current: a.attrs['aria-current'] === 'page'})).filter(x => x.n !== null);
  const cur = pages.find(x => x.current);
  const next = links.find(a => /next/i.test((a.attrs.title || '') + (a.attrs['aria-label'] || '') + (a.attrs['data-test'] || '')));
  return {pages_visible: pages.map(x => x.n), current_page: cur ? cur.n : null, next_url: next && next.attrs.href ? next.attrs.href : null};
}

// Static map on directory pages: one marker per in-person row, in row order.
function directoryMarkers(doc) {
  const box = test(doc, 'google-static-map-image');
  const img = box ? H.first(box, x => x.tag === 'img') : null;
  if (!img) return null;
  let u;
  try { u = new URL(img.attrs.src); } catch { return null; }
  const spec = u.searchParams.get('markers');
  if (!spec) return null;
  return spec.split('|').map(s => /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(s.trim())).filter(Boolean).map(k => ({lat: Number(k[1]), lng: Number(k[2])}));
}

const CARD_ROOTS = new Set(['search-result-card', 'search-result-item', 'search-result-item-ad']);
function cardRoots(doc) {
  return H.all(doc, x => CARD_ROOTS.has(x.attrs['data-test']) && !H.closest(x.parent, y => y.attrs && CARD_ROOTS.has(y.attrs['data-test'])));
}
const slugOf = href => { const m = /\/doctor\/([^/?#]+)/.exec(href || ''); return m ? m[1] : null; };
const idOfSlug = slug => { const m = /-(\d+)$/.exec(slug || ''); return m ? m[1] : null; };

function extractCard(m, root, i, savedIso) {
  const link = H.first(root, x => x.tag === 'a' && /\/doctor\//.test(x.attrs.href || ''));
  const slug = slugOf(link && link.attrs.href);
  const uem = /search-result-item-(\d+)_(\d+)/.exec(root.attrs['data-uem-id'] || (H.first(root, x => /search-result-item-\d+_/.test(x.attrs['data-uem-id'] || '')) || {attrs: {}}).attrs['data-uem-id'] || '');
  // Name
  // Directory rows split the name into prefix, full name and suffix spans; search rows show one string.
  const name = test(root, 'doctor-card-info-name')
    ? nameParts(tx(test(root, 'doctor-card-info-name-prefix')), tx(test(root, 'doctor-card-info-name-full')), tx(test(root, 'doctor-card-info-name-suffix')))
    : nameFromDisplay(tx(test(root, 'doctor-card-info-name-full')));
  // Specialty
  let spec = tx(test(root, 'doctor-card-info-specialty')) || tx(itemprop(root, 'jobTitle')) || tx(itemprop(root, 'medicalSpecialty'));
  const virtualTag = /\(Virtual\)\s*$/i.test(spec);
  spec = spec.replace(/\s*\(Virtual\)\s*$/i, '');
  // Rating
  const rating = num(tx(test(root, 'doctor-card-info-rating-number')) || tx(test(root, 'polaris-v2-ratings')));
  const reviewCount = num(tx(test(root, 'total-review-count')) || tx(test(root, 'polaris-v2-review-count')));
  // Address
  let address = null, distance = null, locationName = null, extra = 0, virtualOnly = false;
  const dirLoc = test(root, 'doctor-card-info-location');
  const srchLoc = test(root, 'inperson-distance-and-location-wrapper');
  if (srchLoc) {
    const st = splitStreet(tx(test(srchLoc, 'doctor-card-info-location-address')));
    address = {...st, city: tx(test(srchLoc, 'doctor-card-info-location-city')).replace(/,$/, '') || null,
      state: tx(test(srchLoc, 'doctor-card-info-location-state')).replace(/,$/, '') || null, zip: tx(test(srchLoc, 'doctor-card-info-location-zip')) || null};
    const dm = /^([\d.]+)\s*mi/.exec(tx(srchLoc));
    distance = dm ? Number(dm[1]) : null;
  } else if (dirLoc) {
    const streetEl = itemprop(dirLoc, 'streetAddress');
    const st = streetEl ? splitStreet(tx(streetEl)) : {street: null, suite: null};
    address = {...st, city: tx(itemprop(dirLoc, 'addressLocality')) || null, state: tx(itemprop(dirLoc, 'addressRegion')) || null,
      zip: tx(itemprop(dirLoc, 'postalCode')) || null};
    const dm = /^([\d.]+)\s*mi/.exec(tx(dirLoc));
    distance = dm ? Number(dm[1]) : null;
  }
  const locName = test(root, 'doctor-card-info-location-name');
  if (locName) locationName = tx(locName).replace(/\s*-\s*$/, '') || null;
  const more = test(root, 'doctor-card-info-additional-location-count');
  if (more) extra = num(tx(more)) || 0;
  if (test(root, 'virtual-distance-and-location-wrapper') && !srchLoc) virtualOnly = true;
  if (virtualTag && !(address && address.street)) virtualOnly = true;
  if (address && !address.street && !address.zip && !address.city) address = null;
  // Insurance line
  const ins = {accepts: [], more_count: null, in_network: null, carrier: null, text: null};
  const st = test(root, 'insurance-status');
  if (st) {
    const t = tx(st); ins.text = t;
    const am = /Accepts\s+(.+?)(?:\s*\+\s*\d+\s+more.*)?$/i.exec(t.split(/Also offers|Accepting new|Offers video/)[0].trim());
    if (am) ins.accepts = am[1].replace(/\s*\+\s*$/, '').split(/\s*,\s*/).filter(Boolean);
    const mb = test(st, 'show-more-insurance-button');
    if (mb) ins.more_count = num(mb.attrs['aria-label'] || tx(mb));
  }
  const pick = test(root, 'insurance-picker-text');
  if (pick) {
    const t = tx(pick); ins.text = t;
    const pm = /^(In-network|Out-of-network)[^A-Za-z]*(.*)$/i.exec(t);
    if (pm) { ins.in_network = /^in/i.test(pm[1]); ins.carrier = pm[2] || null; }
  }
  // Highlights
  const HL = ['accept-new-patient', 'highly-recommended', 'excellent-wait-time', 'video-visits-text', 'offer-video-visit', 'areas-of-expertise',
    'years-of-experience', 'NewPatientAppointments', 'HighlyRecommended', 'ExcellentWaitTime', 'patients-choice-badge', 'search-top-practice-banner',
    'spo-credentials-container'];
  const highlights = [];
  for (const key of HL) for (const n of tests(root, key)) { const t = tx(n).replace(/^[•·]\s*/, '').replace(/\s*[•·]\s*$/, ''); if (t) highlights.push({key, text: t}); }
  const hasKey = (...k) => highlights.some(h => k.includes(h.key));
  const video = hasKey('video-visits-text', 'offer-video-visit') || !!test(root, 'virtual-distance-and-location-wrapper') || !!test(root, 'doctor-card-photo-with-video') || virtualTag;
  // Review snippet (directory rows): "text - Nov 5, 2026 by Ana E." (the date and display name as shown)
  let snippet = null;
  const rs = test(root, 'mobile-representative-review-text');
  if (rs) {
    const t = tx(rs); const sm = /^(.*?)\s+-\s+([A-Z][a-z]{2} \d{1,2}, \d{4}) by (.+)$/.exec(t);
    snippet = sm ? {text: sm[1], date_label: sm[2], date: isoFromLabel(sm[2]), author_label: sm[3]} : {text: t, date_label: null, date: null, author_label: null};
  }
  const img = H.first(root, x => x.tag === 'img' && (/doctor-photo|default-doctor-photo/.test(x.attrs['data-test'] || '') || /\/photos\//.test(x.attrs.src || '')));
  const bio = test(root, 'mobile-provider-bio-text');
  return {
    position: i + 1,
    slug, zocdoc_id: idOfSlug(slug) || (uem ? uem[1] : null), location_id: uem ? uem[2] : null,
    data_location_id: root.attrs['data-location-id'] || null,
    profile_url: link ? link.attrs.href : null,
    sponsored: root.attrs['data-test'] === 'search-result-item-ad' || !!test(root, 'polaris-sponsored-badge'),
    name, credentials: name.credentials, specialty_label: spec || null, virtual_tag: virtualTag, virtual_only: virtualOnly,
    rating, review_count: reviewCount,
    address, location_name: locationName, additional_locations: extra, distance_mi: distance, coords: null,
    insurance: ins, highlights, accepting_new: hasKey('accept-new-patient', 'NewPatientAppointments'), video,
    review_snippet: snippet, bio_snippet: bio ? tx(bio) : null,
    availability: availability(root, savedIso),
    photo: photoOf(m, img, 'listing'),
  };
}

function extractListings(m, doc, kind) {
  const savedIso = savedAt(m.date);
  const query = kind === 'search' ? searchQuery(m, doc) : directoryQuery(m, doc);
  const cards = cardRoots(doc).map((r, i) => extractCard(m, r, i, savedIso));
  const warnings = [];
  if (kind === 'directory') {
    const markers = directoryMarkers(doc);
    const inPerson = cards.filter(c => c.address && c.address.street);
    if (markers && markers.length === inPerson.length) inPerson.forEach((c, k) => { c.coords = {...markers[k], source: 'directory_static_map_marker', marker_index: k}; });
    else if (markers) warnings.push(`static map has ${markers.length} markers for ${inPerson.length} in-person rows: coordinates not assigned`);
    query.map_markers = markers ? markers.length : 0;
  }
  if (!cards.length) warnings.push('no provider rows found');
  return {query, cards, warnings};
}

// ---------------------------------------------------------------------------------------------------------------
// Profile

function section(doc, t) { return test(doc, t); }
function listItems(sec) { return sec ? H.all(sec, x => x.tag === 'li').map(tx).filter(Boolean) : []; }
function ratingValue(n) {
  const d = n ? H.first(n, x => x.attrs['data-test'] === 'rating-display' && /Rated/.test(x.attrs['aria-label'] || '')) : null;
  const m = d ? /Rated\s+([\d.]+)\s+out of/.exec(d.attrs['aria-label']) : null;
  return m ? Number(m[1]) : null;
}

// The in-network plans list, as saved after "View All" (markup seen in the 12-21 Chrome pilot): one element per
// carrier, data-test="insurance-carrier-<key>", holding a data-test="header-section" heading and, only once that
// carrier was clicked open, a <ul data-test="insurance-list-items"> with one <li> per plan. A group without the list
// (or with an empty list or a blank row) was not opened, so its plans are missing from the file.
const CARRIER = 'insurance-carrier-';
// The carrier name is the heading's text before its icon, as tools/check_visitwise_plans.py reads it.
function headingName(head) {
  const out = [];
  let done = false;
  H.walk(head, x => {
    if (done || x.tag === 'script' || x.tag === 'style' || x.tag === 'template') return false;
    if (x.tag === 'svg') { done = true; return false; }
    if (x.tag === '#text') { const t = x.text.replace(/\s+/g, ' ').trim(); if (t) out.push(t); }
  });
  return clean(out.join(' ')) || tx(head) || null;
}
function carrierGroups(doc) {
  const isGroup = x => (x.attrs['data-test'] || '').startsWith(CARRIER);
  const roots = H.all(doc, x => isGroup(x) && !H.closest(x.parent, y => y.attrs && isGroup(y)));
  return roots.map((g, k) => {
    const key = g.attrs['data-test'].slice(CARRIER.length) || null;
    const head = test(g, 'header-section');
    const ul = test(g, 'insurance-list-items');
    const rows = ul ? H.all(ul, x => x.tag === 'li') : null;
    const plans = rows ? rows.map(li => ({plan: tx(li), plan_id: li.attrs['data-plan-id'] || li.attrs['data-id'] || ((/(\d+)$/.exec(li.attrs['data-test'] || '') || [])[1]) || null})) : null;
    const carrier = head ? headingName(head) : null;
    return {index: k + 1, key, carrier, carrier_id: /^\d+$/.test(key || '') ? key : null, has_header: !!head, opened: !!ul,
      rows: plans ? plans.length : 0, complete: !!carrier && !!plans && plans.length > 0 && plans.every(p => p.plan), plans: plans || []};
  });
}

function extractProfile(m, doc) {
  const savedIso = savedAt(m.date);
  const slug = (/\/doctor\/([^/?#]+)/.exec(m.snapshotLocation) || [])[1] || null;
  const warnings = [];
  const name = nameFromDisplay(tx(test(doc, 'provider-name')));
  const header = test(doc, 'focal-header-doctor-card-gondola-v3') || doc;
  const photoImg = test(header, 'show-gallery') || H.first(header, x => x.tag === 'img' && /\/photos\//.test(x.attrs.src || ''));
  // Ratings: the reviews header carries each score as shown and the unrounded value in its aria-label.
  const ratings = {};
  for (const n of H.byTestPrefix(doc, 'reviews-section-header-rating-')) {
    const label = clean(H.texts(n)[0] || '');
    const key = /overall/i.test(label) ? 'overall' : /wait/i.test(label) ? 'wait_time' : /bedside/i.test(label) ? 'bedside_manner' : label.toLowerCase().replace(/\W+/g, '_');
    ratings[key] = {shown: num(tx(test(n, 'star-rating-score'))), value: ratingValue(n), label};
  }
  if (!Object.keys(ratings).length) {
    const fs = test(doc, 'user-feedback-summary');
    if (fs) { const t = H.texts(fs); const at = l => { const k = t.findIndex(s => s.toLowerCase().includes(l)); return k >= 0 ? num(t[k + 1]) : null; };
      ratings.overall = {shown: at('overall'), value: null, label: 'Overall rating'}; ratings.wait_time = {shown: at('wait'), value: null, label: 'Wait time'};
      ratings.bedside_manner = {shown: at('bedside'), value: null, label: 'Bedside manner'}; }
  }
  const reviewCount = num(tx(test(doc, 'reviews-filter-panel-review-count'))) ?? num(tx(test(doc, 'user-feedback-summary-reviews-link')));
  // Highlights ("Excellent wait time" + "95% of patients waited less than 30 minutes")
  const highlights = [];
  const sp = test(doc, 'selling-points');
  if (sp) for (const c of sp.children.filter(c => c.attrs && c.attrs['data-test'])) {
    const t = H.texts(c); if (t.length) highlights.push({key: c.attrs['data-test'], title: t[0], detail: t.slice(1).join(' ') || null});
  }
  // Insurance
  const insHeader = test(doc, 'in-network-insurances-wrapper');
  const insSec = section(doc, 'InNetworkInsurance-section');
  const moreText = tx(test(doc, 'in-network-insurances-text-link')) || (insSec ? (H.texts(insSec).find(s => /more in-network plans/i.test(s)) || '') : '');
  const mm = /\(?(\d[\d,]*)(\+?)\)?\s*more in-network plans/i.exec(moreText);
  const cgroups = carrierGroups(doc);
  const missing = cgroups.filter(g => !g.complete);
  const viewAll = !!(test(doc, 'popular-in-network-insurances-view-all-plans') || test(doc, 'in-network-insurances-text-link'));
  const plans = {
    header_carriers: insHeader ? tx(test(insHeader, 'in-network-insurances-text-content')).split(/\s*,\s*/).filter(Boolean) : [],
    popular_carriers: insSec ? H.all(insSec, x => /^popular-in-network-insurance-.+-name$/.test(x.attrs['data-test'] || '')).map(tx) : [],
    percent_confirmed: tx(test(doc, 'popular-in-network-insurances-percent-confirmed-text')) || null,
    more_label: moreText || null, more_count: mm ? num(mm[1]) : null, more_count_is_minimum: mm ? mm[2] === '+' : null,
    has_view_all: viewAll,
    // Complete only when the carrier list was saved and every carrier group in it has its plan rows.
    expanded: cgroups.length > 0 && missing.length === 0,
    carrier_groups: cgroups.length, carrier_groups_open: cgroups.length - missing.length,
    groups_missing_rows: missing.map(g => ({index: g.index, key: g.key, carrier: g.carrier, opened: g.opened, rows: g.rows})),
    groups: cgroups.map(g => ({index: g.index, key: g.key, carrier: g.carrier, carrier_id: g.carrier_id, opened: g.opened, rows: g.rows, complete: g.complete})),
    list: cgroups.flatMap(g => g.plans.filter(p => p.plan).map(p => ({carrier: g.carrier, plan: p.plan, carrier_id: g.carrier_id, carrier_key: g.key, plan_id: p.plan_id}))),
  };
  if (!cgroups.length && (plans.more_count !== null || viewAll)) warnings.push(`plans list not opened (${moreText || 'View All'})`);
  else if (missing.length) warnings.push(`${missing.length} of ${cgroups.length} carrier groups have no plan rows (not opened): ${missing.map(g => g.carrier || g.key || '#' + g.index).join(', ')}`);
  // Visit reasons: the booking select (ids), and the "Popular visit reasons" list
  const sel = test(doc, 'procedure-select');
  const groups = sel ? H.all(sel, x => x.tag === 'optgroup') : [];
  // Option values are the visit-reason ids; a reason listed in both groups has the value "all:<id>" in the second.
  const opts = g => H.all(g, x => x.tag === 'option').map(o => ({label: tx(o), id: (/(\d+)$/.exec(o.attrs.value || '') || [])[1] || null, value: o.attrs.value || null}));
  const popularGroup = groups.find(g => /popular/i.test(g.attrs.label || ''));
  const allGroup = groups.find(g => /all/i.test(g.attrs.label || '')) || (groups.length ? null : sel);
  const vrSec = section(doc, 'VisitReason-section');
  const vrDesktop = vrSec ? (test(vrSec, 'desktop-view') || vrSec) : null;
  const popularVr = vrDesktop ? tests(vrDesktop, 'visit-reason').map(tx) : [];
  const seeMore = tx(test(doc, 'see-more-visit-reasons'));
  // Practices and offices
  const practiceSec = section(doc, 'Practice-section');
  const practiceLinks = practiceSec ? tests(practiceSec, 'profile-practice-link').map(a => {
    const p = (/\/practice\/([^/?#]+)/.exec(a.attrs.href || '') || [])[1] || null;
    return {name: tx(a), slug: p, practice_id: idOfSlug(p)};
  }) : [];
  const cards = test(doc, 'location-carousel-location-cards');
  const locations = cards ? H.all(cards, x => x.attrs.itemprop === 'address' && /PostalAddress/.test(x.attrs.itemtype || '')).map((a, k) => {
    const nm = itemprop(a, 'name');
    const nameText = nm ? tx(nm) : '';
    const head = H.first(a, x => /^location-card-header-\d+$/.test(x.attrs['data-test'] || ''));
    const of = /\((\d+) of (\d+)\)\s*$/.exec(head ? tx(head) : nameText);
    // The street is the first text run of the streetAddress span; city, region and ZIP are nested inside it.
    const sa = itemprop(a, 'streetAddress');
    const st = splitStreet(sa ? (sa.children.find(c => c.tag === '#text' && c.text.trim()) || {text: ''}).text : '');
    const city = itemprop(a, 'addressLocality'), region = itemprop(a, 'addressRegion');
    const meta = p => { const e = itemprop(a, p); return e ? (e.attrs.content ?? tx(e)) : null; };
    const dir = test(a, 'location-card-directions-link');
    return {index: of ? Number(of[1]) : k + 1, of: of ? Number(of[2]) : null, name: nameText.replace(/\s*\(\d+ of \d+\)\s*$/, '') || null,
      ...st, city: city ? (city.attrs.content || tx(city).replace(/,$/, '')) : null, state: region ? (region.attrs.content || tx(region)) : null,
      zip: tx(itemprop(a, 'postalCode')) || null, lat: num(meta('latitude')), lng: num(meta('longitude')), phone: meta('telephone'),
      directions_url: dir ? dir.attrs.href : null};
  }) : [];
  // Background
  const languages = (() => { const s = section(doc, 'Languages-section'); return s ? H.all(s, x => /^language-/.test(x.attrs['data-test'] || '')).map(tx) : []; })();
  const npiText = (() => { const s = section(doc, 'NPI-section'); return s ? H.texts(s).filter(t => !/^NPI/i.test(t)).join(' ') : ''; })();
  const npi = (/\b(\d{10})\b/.exec(npiText) || [])[1] || null;
  const gender = tx(test(doc, 'provider-gender')) || null;
  const about = (() => {
    const s = test(doc, 'AboutProfessional-professional-statement');
    if (!s) return null;
    return H.texts(s).filter(t => !/^show (more|less)$/i.test(t)).join(' ').replace(/\s+/g, ' ').trim() || null;
  })();
  // Reviews, as displayed
  const reviews = tests(doc, 'review').map(r => {
    const exact = test(r, 'review-date'), range = test(r, 'review-dateRange');
    const dateLabel = tx(exact || range) || null;
    const sources = tests(r, 'review-source').map(tx);
    const rv = itemprop(itemprop(r, 'reviewRating'), 'ratingValue');
    const body = itemprop(r, 'reviewBody');
    const vt = test(r, 'review-virtual');
    return {id: r.attrs.id || null, author_label: tx(test(r, 'review-author')) || null, verified: sources.some(s => /verified/i.test(s)),
      source_label: sources[0] || null, visit_label: vt ? tx(vt) : null, date_label: dateLabel, date_kind: exact ? 'date' : range ? 'range' : null,
      date_published: exact ? isoFromLabel(dateLabel) : null, rating: rv ? num(rv.attrs.content) : null, text: body ? tx(body) : null};
  });
  const sort = test(doc, 'reviews-sort-filter');
  const booking = test(doc, 'focal-booking-section-form');
  const bookLoc = test(doc, 'location-picker-card');
  const virtualHint = /video visit/i.test(tx(header) + ' ' + highlights.map(h => h.title).join(' '));
  if (!npi) warnings.push('no NPI on the page');
  if (!photoImg) warnings.push('no profile photo element');
  return {
    slug, zocdoc_id: idOfSlug(slug), profile_url: m.snapshotLocation, overlay: !!test(doc, 'modal-styled-profile-wrapper'),
    name, credentials: name.credentials, specialty_label: tx(test(doc, 'provider-specialty')) || null,
    header_address: tx(test(header, 'doctor-card-bottom-section')) || null,
    npi, gender, languages,
    photo: photoOf(m, photoImg, 'profile'),
    rating: {overall: ratings.overall || null, wait_time: ratings.wait_time || null, bedside_manner: ratings.bedside_manner || null},
    review_count: reviewCount,
    highlights, accepting_new: highlights.some(h => /new-patient/.test(h.key)) || null, video: virtualHint || null,
    plans,
    visit_reasons: allGroup ? opts(allGroup) : [], visit_reasons_popular_in_select: popularGroup ? opts(popularGroup) : [],
    popular_visit_reasons: [...new Set(popularVr)], popular_visit_reasons_more_label: seeMore || null,
    practice_names: listItems(practiceSec), practices: practiceLinks,
    locations,
    hospital_affiliations: listItems(section(doc, 'HospitalAffiliations-section')),
    board_certifications: listItems(section(doc, 'Certifications-section')),
    education: tests(section(doc, 'Education-section'), 'education-item').map(tx),
    awards: listItems(section(doc, 'Awards-section')),
    about,
    reviews, reviews_shown: reviews.length, review_sort: tx(test(doc, 'reviews-section-wrapper') && test(test(doc, 'reviews-section-wrapper'), 'selected-text')) || (sort ? H.texts(sort)[0] : null) || null,
    booking: {heading: booking ? tx(test(booking, 'booking-header-copy')) || null : null, partner_statement: tx(test(doc, 'provider-partnership-statement')) || null,
      location_name: bookLoc ? tx(test(bookLoc, 'location-picker-card-name')) || null : null,
      location_address: bookLoc ? tx(test(bookLoc, 'location-picker-card-address')) || null : null},
    availability: availability(test(doc, 'booking-form-timesgrid-wrapper'), savedIso),
    warnings,
  };
}

module.exports = {pageKind, pageMeta, savedAt, extractSpecialties, extractListings, extractProfile, imageSize, nameParts, nameFromDisplay, splitStreet, isoFromLabel};
