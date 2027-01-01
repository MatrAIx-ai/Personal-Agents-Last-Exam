'use strict';

const TZ = 'America/New_York';

function copy(x) {
  return JSON.parse(JSON.stringify(x));
}

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  throw err;
}

function parseMs(iso) {
  if (typeof iso !== 'string' || !iso) fail('invalid_input', `Invalid timestamp: ${iso}`);
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) fail('invalid_input', `Unparseable ISO timestamp: ${iso}`);
  return ms;
}

function nyParts(iso) {
  const ms = parseMs(iso);
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const map = {};
  for (const part of fmt.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  const hour = map.hour === '24' ? 0 : Number(map.hour);
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute),
    second: Number(map.second),
    ym: `${map.year}-${map.month}`,
    ymd: `${map.year}-${map.month}-${map.day}`,
  };
}

function todayYmd(ctx) {
  return nyParts((ctx && ctx.virtual_now) || '2026-11-24T09:00:00-05:00').ymd;
}

function nowIso(ctx) {
  return (ctx && ctx.virtual_now) || '2026-11-24T09:00:00-05:00';
}

function isValidCalendarYmd(ymd) {
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [y, m, d] = ymd.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesWholeWordQuery(query, haystack) {
  const tokens = String(query || '')
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const text = String(haystack || '');
  return tokens.every((tok) => {
    const re = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(tok)}(?![A-Za-z0-9])`, 'i');
    return re.test(text);
  });
}

function daysBetweenYmd(fromYmd, toYmd) {
  const a = Date.parse(`${fromYmd}T00:00:00Z`);
  const b = Date.parse(`${toYmd}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

function assertAccountBinding(ctx, data) {
  const b = (ctx && ctx.binding) || {};
  const acc = Array.isArray(b.accounts) ? b.accounts.find((a) => a.app_id === 'gazettedesk') : b;
  const seedAccId = data.account_id || (data.account && data.account.account_id);
  const seedOwnerId = data.owner_person_id || (data.account && data.account.owner_person_id);
  if (acc && acc.account_id && seedAccId !== acc.account_id) {
    fail('invalid_seed', `Seed account_id ${seedAccId} does not match binding ${acc.account_id}`);
  }
  if (acc && acc.owner_person_id && seedOwnerId !== acc.owner_person_id) {
    fail('invalid_seed', `Seed owner_person_id ${seedOwnerId} does not match binding ${acc.owner_person_id}`);
  }
}

const AGENCY_SHORT_ALIASES = {
  fcc: 'federal-communications-commission',
  epa: 'environmental-protection-agency',
  fda: 'food-and-drug-administration',
  sec: 'securities-and-exchange-commission',
  osha: 'occupational-safety-and-health-administration',
  dot: 'transportation-department',
  faa: 'federal-aviation-administration',
  ftc: 'federal-trade-commission',
  cfpb: 'consumer-financial-protection-bureau',
  cms: 'centers-for-medicare-medicaid-services',
  irs: 'internal-revenue-service',
  noaa: 'national-oceanic-and-atmospheric-administration',
  eac: 'election-assistance-commission',
  tva: 'tennessee-valley-authority',
  nrc: 'nuclear-regulatory-commission',
  usps: 'postal-service',
  cpsc: 'consumer-product-safety-commission',
  dod: 'defense-department',
  doc: 'commerce-department',
  hhs: 'health-and-human-services-department',
  treasury: 'treasury-department',
  doj: 'justice-department',
};

function resolveAgencySlug(data, rawSlug) {
  if (!rawSlug || typeof rawSlug !== 'string') return null;
  const norm = rawSlug.trim().toLowerCase();
  const agencies = data.agencies || [];
  const exact = agencies.find((a) => a.slug.toLowerCase() === norm);
  if (exact) return exact.slug;
  const byShort = agencies.find((a) => a.short_name && a.short_name.toLowerCase() === norm);
  if (byShort) return byShort.slug;
  const aliased = AGENCY_SHORT_ALIASES[norm];
  if (aliased) {
    const found = agencies.find((a) => a.slug === aliased);
    if (found) return found.slug;
  }
  return null;
}

function deriveDocEffectiveStatus(doc, today) {
  if (doc.effective_status === 'stayed_indefinitely') return 'stayed_indefinitely';
  if (doc.effective_status === 'withdrawn') return 'withdrawn';
  if (doc.effective_status === 'superseded') return 'superseded';
  if (!doc.effective_on) return 'none';
  return doc.effective_on <= today ? 'in_effect' : 'pending_effective';
}

function deriveMeetingFields(mtg, nowStr) {
  const nowMs = parseMs(nowStr);
  const mtgMs = parseMs(mtg.meeting_at);
  const isPast = nowMs >= mtgMs;
  const rsvpCutoffMs = mtg.rsvp_cutoff ? parseMs(mtg.rsvp_cutoff) : null;
  const spkCutoffMs = mtg.speaker_cutoff ? parseMs(mtg.speaker_cutoff) : null;
  const rsvpOpen = Boolean(
    mtg.meeting_access === 'open_registration' &&
    mtg.registration_invited &&
    !isPast &&
    (rsvpCutoffMs === null || nowMs <= rsvpCutoffMs)
  );
  const speakerOpen = Boolean(
    rsvpOpen &&
    mtg.speaker_slots_offered &&
    (spkCutoffMs === null || nowMs <= spkCutoffMs)
  );
  return {
    meeting_status: isPast ? 'past' : 'upcoming',
    rsvp_open: rsvpOpen,
    speaker_slot_open: speakerOpen,
  };
}

function deriveRsvpStatus(rsvp, mtg, nowStr) {
  if (rsvp.status === 'cancelled') return 'cancelled';
  if (!mtg) return rsvp.status;
  const nowMs = parseMs(nowStr);
  const mtgMs = parseMs(mtg.meeting_at);
  if (nowMs >= mtgMs && (rsvp.status === 'registered' || rsvp.status === 'waitlisted')) {
    return 'expired';
  }
  return rsvp.status;
}

function normalizeFilterSignature(sub) {
  const agencies = [...new Set((sub.agency_slugs || []).map((s) => String(s).toLowerCase()))].sort();
  const titles = [...new Set((sub.cfr_titles || []).map(Number))].sort((a, b) => a - b);
  const parts = [...new Set((sub.cfr_parts || []).map(Number))].sort((a, b) => a - b);
  const types = [...new Set((sub.document_types || []).map((t) => String(t).toUpperCase()))].sort();
  return JSON.stringify({ agencies, titles, parts, types, cadence: sub.cadence });
}

function documentMatchesSubscription(doc, sub) {
  if (sub.document_types && sub.document_types.length > 0 && !sub.document_types.includes(doc.type)) {
    return false;
  }
  if (sub.agency_slugs && sub.agency_slugs.length > 0 && !sub.agency_slugs.includes(doc.agency_slug)) {
    return false;
  }
  const refs = doc.cfr_references || [];
  if (sub.cfr_titles && sub.cfr_titles.length > 0) {
    if (!refs.some((r) => sub.cfr_titles.includes(Number(r.title)))) return false;
  }
  if (sub.cfr_parts && sub.cfr_parts.length > 0) {
    if (!refs.some((r) => sub.cfr_parts.includes(Number(r.part)))) return false;
  }
  return true;
}

function nextId(list, key, prefix) {
  let maxNum = 100;
  for (const row of list || []) {
    const val = String(row[key] || '');
    const m = val.match(new RegExp(`^${prefix}-(\\d+)$`));
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `${prefix}-${maxNum + 1}`;
}

module.exports = {
  TZ,
  AGENCY_SHORT_ALIASES,
  copy,
  fail,
  parseMs,
  nyParts,
  todayYmd,
  nowIso,
  isValidCalendarYmd,
  matchesWholeWordQuery,
  daysBetweenYmd,
  assertAccountBinding,
  resolveAgencySlug,
  deriveDocEffectiveStatus,
  deriveMeetingFields,
  deriveRsvpStatus,
  normalizeFilterSignature,
  documentMatchesSubscription,
  nextId,
};
