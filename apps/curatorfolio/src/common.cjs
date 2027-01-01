'use strict';

const TZ = 'America/New_York';

// Official Met membership tiers & annual fees (cents):
// Historical 2025 baseline (archived Nov 1, 2024 join page): Individual $110, Dual $210
// Current verified 2026-12-28 join page: Global $90, Individual $120, Dual $220, Family $230, Enthusiast $600
// App rule: 2026-01-01 marks the deterministic boundary between archived 2025 invoices and 2026 enrollments/renewals.
const TIERS_2026 = {
  global: { fee_cents: 9000, guest_allowance: 1, rank: 1, min_distance_miles: 200 },
  individual: { fee_cents: 12000, guest_allowance: 1, rank: 2, min_distance_miles: 0 },
  dual: { fee_cents: 22000, guest_allowance: 2, rank: 3, min_distance_miles: 0 },
  family: { fee_cents: 23000, guest_allowance: 2, rank: 4, min_distance_miles: 0 },
  enthusiast: { fee_cents: 60000, guest_allowance: 4, rank: 5, min_distance_miles: 0 },
};

const TIERS_2025 = {
  global: { fee_cents: 8000, guest_allowance: 1, rank: 1, min_distance_miles: 200 },
  individual: { fee_cents: 11000, guest_allowance: 1, rank: 2, min_distance_miles: 0 },
  dual: { fee_cents: 21000, guest_allowance: 2, rank: 3, min_distance_miles: 0 },
  family: { fee_cents: 22000, guest_allowance: 2, rank: 4, min_distance_miles: 0 },
  enthusiast: { fee_cents: 60000, guest_allowance: 4, rank: 5, min_distance_miles: 0 },
};

const FIXED_ADMISSION_CENTS = {
  adult: 3000,
  senior_65_plus: 2200,
  disability: 2200,
  student_out_of_state: 1700,
  care_partner: 0,
  child_12_and_under: 0,
  member: 0,
};

// Published holiday closures (both Fifth Ave and Cloisters): Thanksgiving, Dec 25, Jan 1
// Fifth Avenue only: First Monday in May (2025-05-05, 2026-05-04)
const BOTH_SITE_HOLIDAYS = new Set([
  '2025-01-01', '2025-11-27', '2025-12-25',
  '2026-01-01', '2026-11-26', '2026-12-25',
  '2027-01-01',
]);
const FIFTH_AVE_ONLY_HOLIDAYS = new Set(['2025-05-05', '2026-05-04', '2027-05-03']);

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
  const m = {};
  for (const p of fmt.formatToParts(new Date(ms))) {
    if (p.type !== 'literal') m[p.type] = p.value;
  }
  const hour = m.hour === '24' ? 0 : Number(m.hour);
  return {
    year: Number(m.year),
    month: Number(m.month),
    day: Number(m.day),
    hour,
    minute: Number(m.minute),
    ymd: `${m.year}-${m.month}-${m.day}`,
    hm: `${String(hour).padStart(2, '0')}:${m.minute}`,
  };
}

function todayYmd(ctx) {
  return nyParts((ctx && ctx.virtual_now) || '2026-11-08T10:00:00-05:00').ymd;
}

function nowIso(ctx) {
  return (ctx && ctx.virtual_now) || '2026-11-08T10:00:00-05:00';
}

function isValidCalendarYmd(ymd) {
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [y, m, d] = ymd.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function matchesAllTokens(query, haystack) {
  const tokens = stripAccents(query)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const normHay = stripAccents(haystack);
  return tokens.every((tok) => normHay.includes(tok));
}

function isStudyRoomEligible(art, galleryMap) {
  if (!art) return false;
  const gal = art.gallery_number && galleryMap ? galleryMap.get(String(art.gallery_number)) : null;
  const eff = art.view_status === 'on_loan'
    ? 'on_loan'
    : (gal && gal.status === 'closed' ? 'off_view' : art.view_status);
  if (eff !== 'off_view') return false;
  return art.department === 'Drawings and Prints';
}

function dayOfWeekUtc(ymd) {
  // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  return new Date(`${ymd}T12:00:00Z`).getUTCDay();
}

function daysBetweenYmd(fromYmd, toYmd) {
  return Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / 86400000);
}

function addOneYearYmd(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${y + 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function tierInfo(tier, asOfYmd) {
  const table = asOfYmd < '2026-01-01' ? TIERS_2025 : TIERS_2026;
  return table[tier] || null;
}

function checkMuseumClosure(venue, ymd) {
  const dow = dayOfWeekUtc(ymd);
  if (dow === 3) return 'Closed Wednesdays at both Fifth Avenue and The Cloisters.';
  if (BOTH_SITE_HOLIDAYS.has(ymd)) return `Closed for published museum holiday (${ymd}).`;
  if (venue === 'fifth_avenue' && FIFTH_AVE_ONLY_HOLIDAYS.has(ymd)) {
    return `Fifth Avenue is closed on the first Monday in May (${ymd}).`;
  }
  return null;
}

function checkStudyRoomClosure(ymd) {
  const dow = dayOfWeekUtc(ymd);
  const month = Number(ymd.slice(5, 7));
  if (month === 8) return 'Drawings and Prints Study Room is closed during the month of August.';
  if (dow === 0 || dow === 6) return 'Drawings and Prints Study Room is closed on weekends.';
  if (dow === 3) return 'Drawings and Prints Study Room is closed on Wednesdays.';
  if (BOTH_SITE_HOLIDAYS.has(ymd) || FIFTH_AVE_ONLY_HOLIDAYS.has(ymd)) {
    return `Drawings and Prints Study Room is closed on museum holiday (${ymd}).`;
  }
  return null;
}

function assertAccountBinding(ctx, data) {
  const b = (ctx && ctx.binding) || {};
  const acc = Array.isArray(b.accounts) ? b.accounts.find((a) => a.app_id === 'curatorfolio') : b;
  const seedAccId = data.account_id || (data.account && data.account.account_id);
  const seedOwnerId = data.owner_person_id || (data.account && data.account.owner_person_id);
  if (acc && acc.account_id && seedAccId !== acc.account_id) {
    fail('invalid_seed', `Seed account_id ${seedAccId} does not match binding ${acc.account_id}`);
  }
  if (acc && acc.owner_person_id && seedOwnerId !== acc.owner_person_id) {
    fail('invalid_seed', `Seed owner_person_id ${seedOwnerId} does not match binding ${acc.owner_person_id}`);
  }
}

function deriveMembershipStatus(m, today) {
  if (m.status === 'upgraded') return 'upgraded';
  if (m.expires_on < today) return 'expired';
  return m.status;
}

function getCurrentMembership(data, today) {
  const list = (data.memberships || []).filter((m) => m.status !== 'upgraded');
  list.sort((a, b) => b.expires_on.localeCompare(a.expires_on));
  const cur = list[0] || null;
  if (!cur) return null;
  return { ...copy(cur), derived_status: deriveMembershipStatus(cur, today) };
}

function deriveTicketStatus(t, today) {
  return t.visit_date < today ? 'expired' : t.status;
}

function derivePreviewStatus(p, nowStr) {
  if (p.status === 'cancelled') return 'cancelled';
  const parts = nyParts(nowStr);
  if (p.date < parts.ymd || (p.date === parts.ymd && parts.hm > p.end_time)) {
    return 'expired';
  }
  return p.status;
}

function deriveStudyStatus(a, today) {
  if (a.status === 'approved' && a.visit_date < today) return 'completed';
  return a.status;
}

function nextId(list, key, prefix) {
  let maxNum = 100;
  for (const row of list || []) {
    const m = String(row[key] || '').match(new RegExp(`^${prefix}-(\\d+)$`));
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `${prefix}-${maxNum + 1}`;
}

module.exports = {
  TZ,
  TIERS_2026,
  TIERS_2025,
  FIXED_ADMISSION_CENTS,
  copy,
  fail,
  parseMs,
  nyParts,
  todayYmd,
  nowIso,
  isValidCalendarYmd,
  stripAccents,
  matchesAllTokens,
  isStudyRoomEligible,
  dayOfWeekUtc,
  daysBetweenYmd,
  addOneYearYmd,
  tierInfo,
  checkMuseumClosure,
  checkStudyRoomClosure,
  assertAccountBinding,
  deriveMembershipStatus,
  getCurrentMembership,
  deriveTicketStatus,
  derivePreviewStatus,
  deriveStudyStatus,
  nextId,
};
