'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const OPEN_RUNNING_STATES = new Set(['submitted', 'acknowledged', 'partially_released']);
const TOLLED_STATES = new Set(['clarification_tolled', 'fee_tolled']);
const TERMINAL_STATES = new Set([
  'completed_full',
  'completed_with_withholdings',
  'denied',
  'no_records',
  'withdrawn',
]);
const ADVERSE_DETERMINATION_STATES = new Set(['completed_with_withholdings', 'denied', 'no_records']);

// Federal holidays observed across 2025-2027 for 5 U.S.C. § 552 20-business-day statutory clocks.
const FEDERAL_HOLIDAYS = new Set([
  '2025-01-01', '2025-01-20', '2025-02-17', '2025-05-26', '2025-06-19',
  '2025-07-04', '2025-09-01', '2025-10-13', '2025-11-11', '2025-11-27', '2025-12-25',
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19',
  '2026-07-03', '2026-09-07', '2026-10-12', '2026-11-11', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-05-31', '2027-06-18',
  '2027-07-05', '2027-09-06', '2027-10-11', '2027-11-11', '2027-11-25', '2027-12-24',
]);

function check(condition, code = 'invalid_seed', message = code.replace(/_/g, ' '), extra = {}) {
  if (!condition) {
    throw Object.assign(new Error(message), { code, error: code, applied: false, ...extra });
  }
}

function hash(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function findOrThrow(rows, key, value, code = 'not_found', label = key) {
  const found = rows.find((r) => r[key] === value);
  check(found, code, `No record found for ${label}: ${value}`);
  return found;
}

function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

function localDateInZone(isoString, timeZone) {
  const d = new Date(isoString);
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function offsetForLocal(ymd, hms, timeZone) {
  const [Y, M, D] = ymd.split('-').map(Number);
  const [h, m, s] = hms.split(':').map(Number);
  const approxUtc = new Date(Date.UTC(Y, M - 1, D, h, m, s));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'longOffset',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(approxUtc);
  const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT';
  if (tzPart === 'GMT' || tzPart === 'UTC') return 'Z';
  const match = tzPart.match(/^GMT([+-]\d{2}:\d{2})$/);
  return match ? match[1] : 'Z';
}

function zonedIsoTimestamp(ymd, hms, timeZone) {
  const off = offsetForLocal(ymd, hms, timeZone);
  return `${ymd}T${hms}${off}`;
}

function addCalendarDaysYmd(ymd, days) {
  const [Y, M, D] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(Y, M - 1, D + days, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

function isFederalBusinessDay(ymd) {
  if (FEDERAL_HOLIDAYS.has(ymd)) return false;
  const [Y, M, D] = ymd.split('-').map(Number);
  const dow = new Date(Date.UTC(Y, M - 1, D, 12, 0, 0)).getUTCDay();
  return dow !== 0 && dow !== 6;
}

function addFederalBusinessDays(startIso, businessDays, timeZone) {
  let cursor = localDateInZone(startIso, timeZone);
  let remaining = businessDays;
  while (remaining > 0) {
    cursor = addCalendarDaysYmd(cursor, 1);
    if (isFederalBusinessDay(cursor)) remaining -= 1;
  }
  return zonedIsoTimestamp(cursor, '17:00:00', timeZone);
}

function countBusinessDaysBetween(startIso, endIso, timeZone) {
  const startYmd = localDateInZone(startIso, timeZone);
  const endYmd = localDateInZone(endIso, timeZone);
  if (endYmd <= startYmd) return 0;
  let cursor = startYmd;
  let count = 0;
  while (cursor < endYmd) {
    cursor = addCalendarDaysYmd(cursor, 1);
    if (isFederalBusinessDay(cursor)) count += 1;
  }
  return count;
}

function resumeStatutoryClock(req, resumedAtIso, component) {
  const tz = component.timezone;
  const tolledSince = req.tolled_since || resumedAtIso;
  const elapsedMs = Math.max(0, Date.parse(resumedAtIso) - Date.parse(tolledSince));
  const elapsedCalendarDays = +(elapsedMs / 86400000).toFixed(4);
  const shiftBusinessDays = Math.max(0, countBusinessDaysBetween(tolledSince, resumedAtIso, tz));
  let nextDue = req.statutory_due_at;
  if (nextDue && shiftBusinessDays > 0) {
    nextDue = addFederalBusinessDays(nextDue, shiftBusinessDays, tz);
  } else if (!nextDue) {
    nextDue = addFederalBusinessDays(resumedAtIso, component.statutory_business_days, tz);
  }
  req.tolled_days_total = +((req.tolled_days_total || 0) + elapsedCalendarDays).toFixed(4);
  req.tolled_since = null;
  req.open_clarification = null;
  req.statutory_due_at = nextDue;
  return { elapsedCalendarDays, shiftBusinessDays, statutory_due_at: nextDue };
}

function computeAppealDeadline(determinedAtIso, timeZone) {
  const detYmd = localDateInZone(determinedAtIso, timeZone);
  const deadlineYmd = addCalendarDaysYmd(detYmd, 90);
  return zonedIsoTimestamp(deadlineYmd, '23:59:59', timeZone);
}

function monthsInclusive(startYmd, endYmd) {
  const [y1, m1, d1] = startYmd.split('-').map(Number);
  const [y2, m2, d2] = endYmd.split('-').map(Number);
  const days = Math.max(
    1,
    Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000) + 1,
  );
  return Math.max(1, Math.ceil(days / 30));
}

function calculateFeeAndTrack(component, dateRange, recordTypes, requesterCategory, excludeDuplicates) {
  const months = monthsInclusive(dateRange.start, dateRange.end);
  const typeCount = Math.max(1, recordTypes.length);
  const dupFactor = excludeDuplicates ? 0.5 : 1.0;
  const searchHours = Math.max(1, Math.ceil(months * typeCount * 0.35 * dupFactor));
  const duplicationPages = Math.max(12, Math.round(months * typeCount * 24 * dupFactor));
  const sched = component.fee_schedule;
  let feeCents = 0;
  if (requesterCategory === 'commercial') {
    const reviewHours = Math.ceil(searchHours * 0.5);
    feeCents =
      searchHours * sched.search_cents_per_hour +
      reviewHours * sched.review_cents_per_hour +
      duplicationPages * sched.duplication_cents_per_page;
  } else if (
    requesterCategory === 'news_media' ||
    requesterCategory === 'educational_scientific'
  ) {
    const billablePages = Math.max(0, duplicationPages - sched.free_pages_noncommercial);
    feeCents = billablePages * sched.duplication_cents_per_page;
  } else {
    const billableHours = Math.max(0, searchHours - sched.free_search_hours_noncommercial);
    const billablePages = Math.max(0, duplicationPages - sched.free_pages_noncommercial);
    feeCents =
      billableHours * sched.search_cents_per_hour +
      billablePages * sched.duplication_cents_per_page;
  }
  const track = months <= 4 && typeCount <= 2 && duplicationPages <= 180 ? 'simple' : 'complex';
  return {
    estimated_fee_cents: Math.round(feeCents),
    search_hours: searchHours,
    duplication_pages: duplicationPages,
    track,
    months_spanned: months,
  };
}

function decodeAndVerifyFile(file, maxBytes = 32768) {
  check(
    file &&
      typeof file.filename === 'string' &&
      file.filename.length > 0 &&
      file.filename.length <= 160 &&
      !/[\\/\x00-\x1f\x7f]/.test(file.filename) &&
      !['.', '..'].includes(file.filename),
    'invalid_attachment',
    'Invalid attachment filename',
  );
  check(
    ['application/pdf', 'text/plain'].includes(file.mime_type),
    'invalid_attachment',
    'Unsupported attachment MIME type; only application/pdf and text/plain are supported',
  );
  check(
    typeof file.base64 === 'string' &&
      file.base64.length % 4 === 0 &&
      /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.base64),
    'invalid_attachment',
    'Invalid canonical base64 payload',
  );
  const bytes = Buffer.from(file.base64, 'base64');
  check(bytes.toString('base64') === file.base64, 'invalid_attachment', 'Non-canonical base64 payload');
  check(bytes.length > 0, 'invalid_attachment', 'Empty file payload');
  check(bytes.length <= maxBytes, 'attachment_too_large', `Attachment exceeds ${maxBytes} byte limit`);
  const actualSha = hash(bytes);
  check(actualSha === file.sha256, 'invalid_attachment', 'SHA-256 digest does not match file bytes');
  if (file.mime_type === 'application/pdf') {
    const validPdf =
      bytes.length >= 20 &&
      /^%PDF-[12]\.[0-9]/.test(bytes.toString('ascii', 0, 8)) &&
      /%%EOF\s*$/.test(bytes.toString('ascii', Math.max(0, bytes.length - 1024)));
    check(validPdf, 'invalid_attachment', 'Invalid PDF header or %%EOF trailer');
  } else {
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      check(false, 'invalid_attachment', 'Invalid UTF-8 text encoding');
    }
    check(!text.includes('\0'), 'invalid_attachment', 'Text file cannot contain NUL bytes');
  }
  return { bytes, sha256: actualSha };
}

function loadBundledCatalog() {
  const catPath = path.join(__dirname, '..', 'contribution', 'assets.catalog.json');
  if (!fs.existsSync(catPath)) return [];
  return JSON.parse(fs.readFileSync(catPath, 'utf8')).assets || [];
}

function resolveAssetBytes(ctx, data, { asset_id, filename, mime_type, sha256, available, inline_base64, parentId }) {
  const tool = 'foildesk.release.asset_get';
  const ids = ctx.policy?.constraints?.[tool]?.ids;
  check(
    (!ctx.policy || ctx.policy.allow.includes(tool)) && (!ids || ids.includes(parentId)),
    'permission_denied',
    'Disclosure asset is outside the current caller permissions.',
  );
  check(available !== false, 'asset_unavailable', 'Disclosure asset bytes are declared missing and unavailable.');
  check(asset_id, 'asset_unavailable', 'Disclosure asset reference is unavailable.');

  if (ctx.assets && typeof ctx.assets.read === 'function') {
    try {
      const stored = ctx.assets.read(asset_id);
      const raw = Buffer.from(stored.base64, 'base64');
      check(hash(raw) === stored.sha256, 'digest_mismatch', 'Stored asset SHA-256 mismatch');
      return {
        asset_id,
        filename: stored.filename,
        mime_type: stored.mime_type,
        bytes: raw.length,
        sha256: stored.sha256,
        base64: stored.base64,
        ...(stored.mime_type === 'text/plain' ? { text: raw.toString('utf8') } : {}),
      };
    } catch {
      // Unregistered raw resource mapping falls back to verified package catalog or inline runtime import.
    }
  }

  if (inline_base64) {
    const raw = Buffer.from(inline_base64, 'base64');
    const actualSha = hash(raw);
    check(!sha256 || actualSha === sha256, 'digest_mismatch', 'Inline runtime asset SHA-256 mismatch');
    return {
      asset_id,
      filename: filename || asset_id,
      mime_type: mime_type || 'application/octet-stream',
      bytes: raw.length,
      sha256: actualSha,
      base64: inline_base64,
      ...(mime_type === 'text/plain' ? { text: raw.toString('utf8') } : {}),
    };
  }

  const catalog = loadBundledCatalog();
  const entry = catalog.find((a) => a.asset_id === asset_id);
  check(
    entry && entry.availability?.status === 'ready',
    'asset_unavailable',
    'Disclosure asset is not available in the local bundle.',
  );
  const owner = entry.subjects?.[0];
  check(
    !owner || owner.account_id === data.account_id,
    'permission_denied',
    'Asset belongs to a different account.',
  );
  let raw;
  if (entry.storage.adapter === 'storage.inline') {
    raw = Buffer.from(entry.storage.inline_base64, 'base64');
  } else {
    const abs = path.join(__dirname, '..', entry.storage.path);
    check(fs.existsSync(abs), 'asset_unavailable', 'Bundled asset file missing');
    raw = fs.readFileSync(abs);
  }
  const actualSha = hash(raw);
  check(actualSha === entry.integrity.sha256, 'digest_mismatch', 'Bundled asset SHA-256 mismatch');
  return {
    asset_id,
    filename: path.basename(entry.storage.path || filename || asset_id),
    mime_type: entry.mime_type,
    bytes: raw.length,
    sha256: actualSha,
    base64: raw.toString('base64'),
    ...(entry.mime_type === 'text/plain' ? { text: raw.toString('utf8') } : {}),
  };
}

function isEmbargoActive(req, nowMs) {
  if (req.embargo_mode === 'requester_hold') return true;
  if (req.embargo_mode === 'timed') {
    return !!req.embargo_until && nowMs < Date.parse(req.embargo_until);
  }
  return false;
}

function isRequestPublicInReadingRoom(req, nowMs) {
  const hasVisibleRelease = req.release_batches.some((b) => Date.parse(b.released_at) <= nowMs);
  if (!hasVisibleRelease) return false;
  return !isEmbargoActive(req, nowMs);
}

function projectRequest(ctx, data, req) {
  const nowMs = Date.parse(ctx.virtual_now);
  const comp = data.agency_components.find((c) => c.component_id === req.component_id);
  let clock_status = 'not_started';
  if (OPEN_RUNNING_STATES.has(req.state)) clock_status = 'running';
  else if (TOLLED_STATES.has(req.state)) clock_status = 'paused';
  else if (TERMINAL_STATES.has(req.state)) clock_status = 'closed';

  const dueMs = req.statutory_due_at ? Date.parse(req.statutory_due_at) : null;
  const is_overdue = clock_status === 'running' && dueMs !== null && nowMs > dueMs;
  const days_until_due =
    dueMs !== null && !TERMINAL_STATES.has(req.state)
      ? Math.ceil((dueMs - nowMs) / 86400000)
      : null;

  const visibleAppeals = data.appeals.filter(
    (a) => a.foia_request_id === req.id && Date.parse(a.submitted_at) <= nowMs,
  );
  const hasOpenAppeal = visibleAppeals.some((a) => ['submitted', 'under_review'].includes(a.state));

  const constructive_appeal_eligible =
    OPEN_RUNNING_STATES.has(req.state) && dueMs !== null && nowMs > dueMs && !hasOpenAppeal;

  const adverse_appeal_eligible =
    ADVERSE_DETERMINATION_STATES.has(req.state) &&
    !!req.appeal_deadline_at &&
    nowMs <= Date.parse(req.appeal_deadline_at) &&
    !hasOpenAppeal;

  const embargo_active = isEmbargoActive(req, nowMs);
  const public_in_reading_room = isRequestPublicInReadingRoom(req, nowMs);

  const visibleBatches = req.release_batches
    .filter((b) => Date.parse(b.released_at) <= nowMs)
    .map((b) => ({
      ...b,
      items: b.items.map(({ inline_base64, ...rest }) => rest),
    }));

  const cleanAttachments = req.attachments.map(({ inline_base64, ...rest }) => rest);

  return {
    ...req,
    attachments: cleanAttachments,
    release_batches: visibleBatches,
    component_name: comp?.name || req.component_id,
    component_abbreviation: comp?.abbreviation || req.component_id.toUpperCase(),
    parent_agency_id: comp?.parent_agency_id || '',
    parent_agency_name: comp?.parent_agency_name || '',
    component_timezone: comp?.timezone || 'America/New_York',
    clock_status,
    is_overdue,
    days_until_due,
    embargo_active,
    public_in_reading_room,
    constructive_appeal_eligible,
    adverse_appeal_eligible,
    linked_appeal_ids: visibleAppeals.map((a) => a.appeal_id),
  };
}

function validateSeed(ctx, d) {
  check(
    ctx.binding.people.some((p) => p.person_id === d.owner_person_id) &&
      ctx.binding.accounts.some(
        (a) =>
          a.app_id === 'foildesk' &&
          a.account_id === d.account_id &&
          a.owner_person_id === d.owner_person_id,
      ),
    'invalid_seed',
    'Account and owner_person_id must match trusted identity binding',
  );
  check(
    d.accounts.length === 1 &&
      d.accounts[0].account_id === d.account_id &&
      d.accounts[0].owner_person_id === d.owner_person_id,
    'invalid_seed',
    'Exactly one account matching top-level account_id is required per instance',
  );

  function ensureUnique(rows, key, label) {
    const seen = new Set();
    for (const r of rows) {
      const val = r[key];
      check(typeof val === 'string' && val.length > 0, 'invalid_seed', `Missing ${label}.${key}`);
      check(!seen.has(val), 'invalid_seed', `Duplicate ${label}.${key}: ${val}`);
      seen.add(val);
    }
    return seen;
  }

  const profileIds = ensureUnique(d.profiles, 'profile_id', 'profiles');
  check(profileIds.has(d.active_profile_id), 'invalid_seed', 'active_profile_id must exist in profiles');
  const compIds = ensureUnique(d.agency_components, 'component_id', 'agency_components');
  ensureUnique(d.quarterly_stats, 'stat_id', 'quarterly_stats');
  ensureUnique(d.reading_room, 'item_id', 'reading_room');
  const reqIds = ensureUnique(d.requests, 'id', 'requests');
  const appealIds = ensureUnique(d.appeals, 'appeal_id', 'appeals');
  ensureUnique(d.notices, 'id', 'notices');

  for (const c of d.agency_components) {
    check(isValidTimeZone(c.timezone), 'invalid_seed', `Invalid IANA timezone on ${c.component_id}: ${c.timezone}`);
  }

  const statCombo = new Set();
  for (const s of d.quarterly_stats) {
    check(compIds.has(s.component_id), 'invalid_seed', `Unknown component_id in quarterly_stats: ${s.component_id}`);
    check(s.period_start <= s.period_end, 'invalid_seed', `Invalid period range on ${s.stat_id}`);
    const combo = `${s.component_id}:${s.period}`;
    check(!statCombo.has(combo), 'invalid_seed', `Duplicate component+period stat row: ${combo}`);
    statCombo.add(combo);
    if (s.provenance === 'real') {
      check(typeof s.source_url === 'string' && s.source_url.startsWith('https://'), 'invalid_seed', `Real stat ${s.stat_id} requires https source_url`);
    }
  }

  const allReleaseItemIds = new Set();
  for (const r of d.reading_room) {
    check(compIds.has(r.component_id), 'invalid_seed', `Unknown component_id in reading_room: ${r.component_id}`);
    check(Number.isFinite(Date.parse(r.released_at)), 'invalid_seed', `Invalid released_at on ${r.item_id}`);
    check(!allReleaseItemIds.has(r.item_id), 'invalid_seed', `Duplicate item_id: ${r.item_id}`);
    allReleaseItemIds.add(r.item_id);
  }

  for (const req of d.requests) {
    check(req.id === req.request_id, 'invalid_seed', `Request id and request_id must match on ${req.id}`);
    check(req.account_id === d.account_id, 'invalid_seed', `Request ${req.id} account_id mismatch`);
    check(profileIds.has(req.profile_id), 'invalid_seed', `Request ${req.id} unknown profile_id`);
    check(compIds.has(req.component_id), 'invalid_seed', `Request ${req.id} unknown component_id`);
    check(req.date_range.start <= req.date_range.end, 'invalid_seed', `Request ${req.id} invalid date_range`);
    check(
      Number.isFinite(Date.parse(req.created_at)) && Number.isFinite(Date.parse(req.updated_at)),
      'invalid_seed',
      `Request ${req.id} invalid timestamps`,
    );
    check(
      Date.parse(req.created_at) <= Date.parse(req.updated_at),
      'invalid_seed',
      `Request ${req.id} updated_at precedes created_at`,
    );
    if (req.state === 'draft') {
      check(req.submitted_at === null, 'invalid_seed', `Draft ${req.id} cannot have submitted_at`);
    } else {
      check(
        req.submitted_at !== null && Date.parse(req.created_at) <= Date.parse(req.submitted_at),
        'invalid_seed',
        `Submitted request ${req.id} invalid submitted_at`,
      );
    }
    if (req.embargo_mode === 'timed') {
      check(
        req.embargo_until && Number.isFinite(Date.parse(req.embargo_until)),
        'invalid_seed',
        `Timed embargo on ${req.id} requires embargo_until`,
      );
    }
    const batchIds = new Set();
    for (const b of req.release_batches) {
      check(!batchIds.has(b.batch_id), 'invalid_seed', `Duplicate batch_id ${b.batch_id}`);
      batchIds.add(b.batch_id);
      for (const item of b.items) {
        check(!allReleaseItemIds.has(item.item_id), 'invalid_seed', `Duplicate release item_id ${item.item_id}`);
        allReleaseItemIds.add(item.item_id);
        if (item.disposition === 'withheld_full') {
          check(item.asset_id === null && item.exemptions.length > 0, 'invalid_seed', `withheld_full item ${item.item_id} must cite exemptions and have null asset_id`);
        }
      }
    }
  }

  for (const app of d.appeals) {
    check(app.account_id === d.account_id, 'invalid_seed', `Appeal ${app.appeal_id} account_id mismatch`);
    check(reqIds.has(app.foia_request_id), 'invalid_seed', `Appeal ${app.appeal_id} references unknown request ${app.foia_request_id}`);
    check(compIds.has(app.component_id), 'invalid_seed', `Appeal ${app.appeal_id} unknown component_id`);
    const parent = d.requests.find((r) => r.id === app.foia_request_id);
    check(parent.component_id === app.component_id, 'invalid_seed', `Appeal ${app.appeal_id} component mismatch with parent request`);
    check(
      parent.submitted_at && Date.parse(parent.submitted_at) <= Date.parse(app.submitted_at),
      'invalid_seed',
      `Appeal ${app.appeal_id} precedes parent request submission`,
    );
  }

  for (const n of d.notices) {
    check(n.data.recipient.id === d.owner_person_id, 'invalid_seed', `Notice ${n.id} recipient mismatch`);
    const objId = n.data.source_object.object_id;
    const objType = n.data.source_object.object_type;
    if (objType === 'foia_request') {
      check(reqIds.has(objId), 'invalid_seed', `Notice ${n.id} references unknown foia_request ${objId}`);
    } else if (objType === 'appeal') {
      check(appealIds.has(objId), 'invalid_seed', `Notice ${n.id} references unknown appeal ${objId}`);
    } else {
      check(false, 'invalid_seed', `Notice ${n.id} unsupported object_type ${objType}`);
    }
  }
}

function records(d) {
  return [
    ...d.accounts,
    ...d.profiles,
    ...d.agency_components,
    ...d.quarterly_stats,
    ...d.reading_room,
    ...d.requests,
    ...d.appeals,
    ...d.notices,
  ];
}

function objects(d) {
  return [
    ...d.accounts.map((x) => x.account_id),
    ...d.profiles.map((x) => x.profile_id),
    ...d.agency_components.map((x) => x.component_id),
    ...d.quarterly_stats.map((x) => x.stat_id),
    ...d.reading_room.map((x) => x.item_id),
    ...d.requests.map((x) => x.id),
    ...d.appeals.map((x) => x.appeal_id),
    ...d.notices.map((x) => x.id),
  ];
}

function assetReferences(d) {
  const refs = [];
  for (const rr of d.reading_room) {
    if (rr.asset_id) {
      refs.push({
        asset_id: rr.asset_id,
        object_id: rr.item_id,
        object_type: 'reading_room_item',
      });
    }
  }
  for (const req of d.requests) {
    for (const att of req.attachments) {
      if (att.asset_id) {
        refs.push({
          asset_id: att.asset_id,
          object_id: req.id,
          object_type: 'foia_request',
        });
      }
    }
    for (const b of req.release_batches) {
      for (const item of b.items) {
        if (item.asset_id) {
          refs.push({
            asset_id: item.asset_id,
            object_id: req.id,
            object_type: 'foia_request',
          });
        }
      }
    }
  }
  return refs;
}

module.exports = {
  OPEN_RUNNING_STATES,
  TOLLED_STATES,
  TERMINAL_STATES,
  ADVERSE_DETERMINATION_STATES,
  check,
  hash,
  findOrThrow,
  isValidTimeZone,
  localDateInZone,
  zonedIsoTimestamp,
  addCalendarDaysYmd,
  addFederalBusinessDays,
  resumeStatutoryClock,
  computeAppealDeadline,
  calculateFeeAndTrack,
  decodeAndVerifyFile,
  resolveAssetBytes,
  isEmbargoActive,
  isRequestPublicInReadingRoom,
  projectRequest,
  validateSeed,
  records,
  objects,
  assetReferences,
};
