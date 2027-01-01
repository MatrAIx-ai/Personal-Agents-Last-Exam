'use strict';

const TZ = 'America/New_York';
const WALLET_CAP_CENTS = 10000; // $100.00 BayRide app-level stored-value wallet cap

// Official MBTA Commuter Rail Zone fares (cents) verified 2026-12-30 on mbta.com/fares/commuter-rail/zone
const CR_ONE_WAY_CENTS = {
  '1A': 240,
  '1': 650,
  '2': 700,
  '3': 800,
  '4': 875,
  '5': 975,
  '6': 1050,
  '7': 1100,
  '8': 1225,
  '9': 1275,
  '10': 1325,
};

// Official MBTA Commuter Rail Interzone one-way fares (cents) verified 2026-12-30 on mbta.com/fares/commuter-rail/zone
const CR_INTERZONE_ONE_WAY_CENTS = {
  1: 275,
  2: 325,
  3: 350,
  4: 425,
  5: 475,
  6: 525,
  7: 575,
  8: 625,
  9: 675,
  10: 725,
};

// Official MBTA Ferry one-way fares by route (cents) verified 2026-12-30 on mbta.com/fares/ferry-fares
const FERRY_ROUTE_FARE_CENTS = {
  'Boat-F4': 240,         // Charlestown Ferry (Inner Harbor Zone 1A)
  'Boat-EastBoston': 240, // East Boston Ferry (Inner Harbor Zone 1A)
  'Boat-F10': 240,        // Harbor Loop Ferry (Inner Harbor Zone 1A)
  'Boat-F6': 650,         // Winthrop Ferry (Zone 1)
  'Boat-F7': 650,         // Quincy Ferry (Zone 1)
  'Boat-Lynn': 700,       // Lynn Ferry (Zone 2)
  'Boat-F1': 975,         // Hingham Ferry (Outer Harbor)
  'Boat-F2H': 975,        // Hingham/Hull Ferry (Outer Harbor)
};

// Official MBTA Ferry monthly pass prices (cents) verified 2027-01-01 on mbta.com/fares/ferry-fares
const FERRY_MONTHLY_PASS_CENTS = {
  inner_harbor_ferry_monthly: 9000,     // Inner Harbor Zone 1A ($90.00)
  winthrop_quincy_ferry_monthly: 21400, // Zone 1: Winthrop & Quincy Ferry ($214.00)
  lynn_ferry_monthly: 23200,            // Zone 2: Lynn Ferry ($232.00)
  hingham_hull_ferry_monthly: 31900,    // Hingham/Hull Ferry ($319.00)
};

// Standard CharlieTicket / LinkPass monthly pass pricing (cents); 50% promo applies to Zones 1-10 in 2026-06..2026-11
const CR_MONTHLY_STD_CENTS = {
  '1A': 9000,
  '1': 21400,
  '2': 23200,
  '3': 26100,
  '4': 28100,
  '5': 31100,
  '6': 34000,
  '7': 36000,
  '8': 38800,
  '9': 40600,
  '10': 42600,
};

const ZONE_ORDER = ['1A', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
const INNER_HARBOR_DOCKS = new Set([
  'Boat-Charlestown',
  'Boat-Long-South',
  'Boat-Long',
  'Boat-Long-North',
  'Boat-Long-North-5B',
  'Boat-Long-North-5C',
  'Boat-Rowes',
  'Boat-Lewis',
  'Boat-Lovejoy',
  'Boat-Fan',
  'Boat-FanPier',
  'Boat-Commonwealth',
  'Boat-Aquarium',
  'Boat-Logan',
]);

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
    weekday: 'short',
    hour12: false,
  });
  const map = {};
  for (const part of fmt.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  const hour = map.hour === '24' ? 0 : Number(map.hour);
  const wdMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour,
    minute: Number(map.minute),
    second: Number(map.second),
    weekday: wdMap[map.weekday] !== undefined ? wdMap[map.weekday] : 0,
    weekday_name: map.weekday || 'Sun',
    ym: `${map.year}-${map.month}`,
    ymd: `${map.year}-${map.month}-${map.day}`,
  };
}

function nyOffsetForDate(ymd) {
  // Determine EST (-05:00) vs EDT (-04:00) reliably using Intl in America/New_York
  const probe = new Date(`${ymd}T17:00:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    timeZoneName: 'shortOffset',
  }).formatToParts(probe);
  const tzPart = parts.find((p) => p.type === 'timeZoneName');
  const m = tzPart && tzPart.value.match(/GMT([+-])(\d+)(?::(\d+))?/);
  if (!m) return '-05:00';
  const sign = m[1];
  const hh = String(Number(m[2])).padStart(2, '0');
  const mm = String(Number(m[3] || 0)).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

function addCalendarDaysYmd(ymd, deltaDays) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

function endOfNyDayIso(iso) {
  const { ymd } = nyParts(iso);
  return `${ymd}T23:59:59${nyOffsetForDate(ymd)}`;
}

function endOfNyWeekendIso(iso) {
  const parts = nyParts(iso);
  // Saturday (6) -> valid through Sunday 23:59:59; Sunday (0) -> valid through Sunday 23:59:59
  const sunYmd = parts.weekday === 6 ? addCalendarDaysYmd(parts.ymd, 1) : parts.ymd;
  return `${sunYmd}T23:59:59${nyOffsetForDate(sunYmd)}`;
}

function prevMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

function nextMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

function addHoursIso(iso, hours) {
  const ms = parseMs(iso) + hours * 3600 * 1000;
  return new Date(ms).toISOString().replace('Z', '+00:00');
}

function addDaysIso(iso, days) {
  const ms = parseMs(iso) + days * 24 * 3600 * 1000;
  return new Date(ms).toISOString().replace('Z', '+00:00');
}

function assertAccountBinding(ctx, data) {
  const b = (ctx && ctx.binding) || {};
  const acc = Array.isArray(b.accounts) ? b.accounts.find((a) => a.app_id === 'bayride') : b;
  if (acc && acc.account_id && data.account_id !== acc.account_id) {
    fail('invalid_seed', `Seed account_id ${data.account_id} does not match binding ${acc.account_id}`);
  }
  if (acc && acc.owner_person_id && data.owner_person_id !== acc.owner_person_id) {
    fail('invalid_seed', `Seed owner_person_id ${data.owner_person_id} does not match binding ${acc.owner_person_id}`);
  }
}

function isFallFarePilot(ymd) {
  return ymd >= '2026-09-01' && ymd <= '2026-12-31';
}

function isCrPromoMonth(ym) {
  return ym >= '2026-06' && ym <= '2026-11';
}

function isCrPromoDate(ymd) {
  return ymd >= '2026-06-01' && ymd <= '2026-11-30';
}

function isOuterCrZone(z) {
  return /^[1-9]$|^10$/.test(String(z || ''));
}

function zoneRank(z) {
  const idx = ZONE_ORDER.indexOf(String(z || '1A'));
  return idx === -1 ? 0 : idx;
}

function higherZone(z1, z2) {
  const a = String(z1 || '1A');
  const b = String(z2 || '1A');
  return zoneRank(a) >= zoneRank(b) ? a : b;
}

// Computes Commuter Rail trip fare supporting MBTA Interzone rules between two outer zones (Zones 1-10)
function computeCrTripFare(originZone, destZone) {
  const oz = String(originZone || '1A');
  const dz = String(destZone || '1A');
  if (isOuterCrZone(oz) && isOuterCrZone(dz)) {
    const iz = Math.min(10, Math.abs(Number(oz) - Number(dz)) + 1);
    return {
      isInterzone: true,
      interzoneZones: iz,
      zoneLabel: `Interzone ${iz}`,
      passZone: higherZone(oz, dz),
      oneWayCents: CR_INTERZONE_ONE_WAY_CENTS[iz],
    };
  }
  const z = higherZone(oz, dz);
  const ow = CR_ONE_WAY_CENTS[z];
  if (ow === undefined) fail('invalid_input', `Unknown Commuter Rail zone: ${z}`);
  return {
    isInterzone: false,
    interzoneZones: 0,
    zoneLabel: z,
    passZone: z,
    oneWayCents: ow,
  };
}

function ferryTierForRide(routeId = null, originStopId = null, destStopId = null, zone = null) {
  if (originStopId && destStopId && INNER_HARBOR_DOCKS.has(originStopId) && INNER_HARBOR_DOCKS.has(destStopId)) {
    return 'inner_harbor';
  }
  if (routeId === 'Boat-F1' || routeId === 'Boat-F2H') return 'hingham_hull';
  if (routeId === 'Boat-Lynn') return 'lynn';
  if (routeId === 'Boat-F6' || routeId === 'Boat-F7') return 'winthrop_quincy';
  if (routeId === 'Boat-F4' || routeId === 'Boat-EastBoston' || routeId === 'Boat-F10') return 'inner_harbor';
  const s = `${originStopId || ''} ${destStopId || ''} ${zone || ''}`;
  if (/Hingham|Hull/i.test(s)) return 'hingham_hull';
  if (/Blossom|Lynn/i.test(s) || String(zone || '') === '2') return 'lynn';
  if (/Winthrop|Quincy|Squantum/i.test(s) || String(zone || '') === '1') return 'winthrop_quincy';
  return 'inner_harbor';
}

function ferryMonthlyPassTypeForTier(tier) {
  if (tier === 'hingham_hull') return 'hingham_hull_ferry_monthly';
  if (tier === 'lynn') return 'lynn_ferry_monthly';
  if (tier === 'winthrop_quincy') return 'winthrop_quincy_ferry_monthly';
  return 'inner_harbor_ferry_monthly';
}

function computeFerryFareCents(routeId, originStopId = null, destStopId = null) {
  const tier = ferryTierForRide(routeId, originStopId, destStopId);
  if (tier === 'hingham_hull') return 975;
  if (tier === 'lynn') return 700;
  if (tier === 'winthrop_quincy') return 650;
  return 240;
}

function computePassPriceCents(passType, zone, validMonth) {
  const promo = isCrPromoMonth(validMonth);
  if (passType === 'monthly_linkpass') return 9000;
  if (passType === 'local_bus_monthly') return 5500;
  if (FERRY_MONTHLY_PASS_CENTS[passType] !== undefined) return FERRY_MONTHLY_PASS_CENTS[passType];
  if (passType === 'commuter_rail_monthly') {
    const z = String(zone || '1A');
    const std = CR_MONTHLY_STD_CENTS[z];
    if (std === undefined) fail('invalid_input', `Unknown Commuter Rail zone: ${z}`);
    // 50% off promo applies to Zones 1-10 in 2026-06..2026-11; excludes Zone 1A
    if (promo && z !== '1A') return Math.round(std / 2);
    return std;
  }
  fail('invalid_input', `Unknown pass_type: ${passType}`);
}

function computeOneWayFareCents(mode, zone, ymd, routeId = null, originStopId = null, destStopId = null) {
  if (mode === 'subway' || mode === 'light_rail') return 240;
  if (mode === 'bus') return 170;
  if (mode === 'express_bus') return isFallFarePilot(ymd) ? 170 : 425;
  if (mode === 'ferry') return computeFerryFareCents(routeId, originStopId, destStopId);
  if (mode === 'commuter_rail') {
    const z = String(zone || '1A');
    if (z.startsWith('Interzone ')) {
      const iz = Number(z.replace('Interzone ', ''));
      if (CR_INTERZONE_ONE_WAY_CENTS[iz] !== undefined) return CR_INTERZONE_ONE_WAY_CENTS[iz];
    }
    const v = CR_ONE_WAY_CENTS[z];
    if (v === undefined) fail('invalid_input', `Unknown Commuter Rail zone: ${z}`);
    return v;
  }
  return 240;
}

// Clock-only pass lifecycle in America/New_York
function derivePassStatus(pass, nowIso) {
  if (pass.cancelled_at) return 'cancelled';
  const { ym } = nyParts(nowIso);
  if (pass.valid_month > ym) return 'scheduled';
  if (pass.valid_month === ym) return 'active';
  return 'expired';
}

// Follow replacement chain if an Auto-pay card was replaced
function resolveCurrentCardId(data, cardId) {
  let cur = cardId;
  const visited = new Set();
  while (cur && !visited.has(cur)) {
    visited.add(cur);
    const card = (data.cards || []).find((x) => x.id === cur);
    if (!card) return cur;
    if (card.status === 'replaced' && card.replaced_by_card_id) {
      cur = card.replaced_by_card_id;
    } else {
      return card.id;
    }
  }
  return cur;
}

// Clock-only Auto-pay renewal projection (non-mutating; gives active renewed pass when clock rolls into next month)
function getEffectivePasses(data, nowIso) {
  const { ym: currentYm } = nyParts(nowIso);
  const stored = (data.passes || []).map((p, idx) => ({
    ...copy(p),
    status: derivePassStatus(p, nowIso),
    _idx: idx,
  }));

  // Find the single most recent Auto-pay pass (< currentYm) per card, INCLUDING cancelled passes.
  // If that latest Auto-pay pass was cancelled (cancelled_at or auto_renew_cancelled), Auto-pay is off
  // and must NOT fall back to any older Auto-pay pass until the rider enrolls in Auto-pay again.
  const latestAutoByCard = new Map();
  for (const p of stored) {
    if (!p.auto_pay) continue;
    if (p.valid_month >= currentYm) continue;
    const cid = resolveCurrentCardId(data, p.card_id);
    const prev = latestAutoByCard.get(cid);
    if (!prev) {
      latestAutoByCard.set(cid, p);
      continue;
    }
    const cmpYm = String(p.valid_month).localeCompare(String(prev.valid_month));
    if (cmpYm > 0) {
      latestAutoByCard.set(cid, p);
    } else if (cmpYm === 0) {
      const pUpd = String(p.updated_at || p.purchased_at || '');
      const prevUpd = String(prev.updated_at || prev.purchased_at || '');
      const cmpUpd = pUpd.localeCompare(prevUpd);
      if (cmpUpd > 0 || (cmpUpd === 0 && p._idx > prev._idx)) {
        latestAutoByCard.set(cid, p);
      }
    }
  }

  for (const [cid, src] of latestAutoByCard.entries()) {
    // If the latest Auto-pay pass on this card was cancelled or had Auto-pay turned off, stop renewal completely.
    if (src.cancelled_at || src.auto_renew_cancelled) continue;
    const card = (data.cards || []).find((x) => x.id === cid);
    if (!card || card.status === 'replaced') continue;
    // Skip if this card already has ANY pass (active, scheduled, or cancelled) for currentYm
    const hasForCurrent = stored.some(
      (p) => resolveCurrentCardId(data, p.card_id) === cid && p.valid_month === currentYm
    );
    if (hasForCurrent) continue;
    const renPrice = computePassPriceCents(src.pass_type, src.zone, currentYm);
    const renIso = `${currentYm}-01T00:00:00${nyOffsetForDate(`${currentYm}-01`)}`;
    stored.push({
      id: `${src.id}-ren-${currentYm}`,
      pass_ref: `BR-PASS-REN-${src.id}-${currentYm}`,
      account_id: src.account_id,
      card_id: cid,
      pass_type: src.pass_type,
      zone: src.zone,
      valid_month: currentYm,
      price_cents: renPrice,
      auto_pay: true,
      auto_renew_cancelled: false,
      auto_renewed_from: src.id,
      cancelled_at: null,
      purchased_at: renIso,
      updated_at: renIso,
      status: 'active',
    });
  }
  return stored.map((p) => {
    const out = { ...p };
    delete out._idx;
    return out;
  });
}

// Clock-only mobile ticket lifecycle
function deriveTicketStatus(ticket, nowIso) {
  if (ticket.status === 'voided' || ticket.voided_at) return 'voided';
  if (ticket.status === 'used') return 'used';
  const nowMs = parseMs(nowIso);
  if (ticket.activated_at) {
    let defaultExp;
    if (ticket.ticket_type === 'weekend_pass') defaultExp = endOfNyWeekendIso(ticket.activated_at);
    else if (ticket.ticket_type === 'round_trip') defaultExp = endOfNyDayIso(ticket.activated_at);
    else defaultExp = addHoursIso(ticket.activated_at, 3);
    const expMs = parseMs(ticket.activation_expires_at || defaultExp);
    return nowMs >= expMs ? 'used' : 'activated';
  }
  if (nowMs >= parseMs(ticket.expires_at)) return 'expired';
  return 'active';
}

// Derive alert status strictly from virtual_now against active_from, active_until, and cleared_at
function deriveAlertStatus(alert, nowIso) {
  const nowMs = parseMs(nowIso);
  if (alert.status === 'cleared') return 'cleared';
  if (alert.cleared_at && parseMs(alert.cleared_at) <= nowMs) return 'cleared';
  if (alert.active_until && parseMs(alert.active_until) < nowMs) return 'cleared';
  if (alert.active_from && parseMs(alert.active_from) > nowMs) return 'upcoming';
  return 'active';
}

// Official MBTA Auto-pay signup & BayRide switch cutoff: strictly before 17:00 America/New_York on the 22nd of prior month
function checkAutoPayCutoff(validMonth, nowIso) {
  const now = nyParts(nowIso);
  const prior = prevMonth(validMonth);
  if (now.ym > prior) return false;
  if (now.ym < prior) return true;
  if (now.day < 22) return true;
  if (now.day > 22) return false;
  return now.hour < 17;
}

// Official MBTA non-Auto-pay monthly pass window: 15th of prior month through 14th of active month
function checkNonAutoPayWindow(validMonth, nowIso) {
  const now = nyParts(nowIso);
  const prior = prevMonth(validMonth);
  if (now.ym === prior && now.day >= 15) return true;
  if (now.ym === validMonth && now.day <= 14) return true;
  return false;
}

function passCoversRide(pass, mode, zone, nowIso, routeId = null, originStopId = null, destStopId = null) {
  const st = pass.status || derivePassStatus(pass, nowIso);
  if (st !== 'active') return false;
  if (mode === 'ferry') {
    const tier = ferryTierForRide(routeId, originStopId, destStopId, zone);
    if (pass.pass_type === 'inner_harbor_ferry_monthly') return tier === 'inner_harbor';
    if (pass.pass_type === 'winthrop_quincy_ferry_monthly') return tier === 'winthrop_quincy' || tier === 'inner_harbor';
    if (pass.pass_type === 'lynn_ferry_monthly') return tier === 'lynn' || tier === 'inner_harbor';
    if (pass.pass_type === 'hingham_hull_ferry_monthly') return tier === 'hingham_hull' || tier === 'inner_harbor';
    if (pass.pass_type === 'monthly_linkpass') return tier === 'inner_harbor';
    if (pass.pass_type === 'commuter_rail_monthly') {
      if (tier === 'inner_harbor') return true;
      if (tier === 'winthrop_quincy') return zoneRank(pass.zone || '1A') >= zoneRank('1');
      if (tier === 'lynn') return zoneRank(pass.zone || '1A') >= zoneRank('2');
      return false;
    }
    return false;
  }
  if (pass.pass_type === 'monthly_linkpass') {
    return mode === 'subway' || mode === 'light_rail' || mode === 'bus' || (mode === 'express_bus' && isFallFarePilot(nyParts(nowIso).ymd)) || (mode === 'commuter_rail' && String(zone || '1A') === '1A');
  }
  if (pass.pass_type === 'local_bus_monthly') {
    return mode === 'bus' || (mode === 'express_bus' && isFallFarePilot(nyParts(nowIso).ymd));
  }
  if (pass.pass_type === 'commuter_rail_monthly') {
    if (mode === 'subway' || mode === 'light_rail' || mode === 'bus') return true;
    if (mode === 'commuter_rail') return zoneRank(zone || '1A') <= zoneRank(pass.zone || '1A');
    if (mode === 'express_bus' && isFallFarePilot(nyParts(nowIso).ymd)) return true;
  }
  return false;
}

module.exports = {
  TZ,
  WALLET_CAP_CENTS,
  CR_ONE_WAY_CENTS,
  CR_INTERZONE_ONE_WAY_CENTS,
  FERRY_ROUTE_FARE_CENTS,
  FERRY_MONTHLY_PASS_CENTS,
  CR_MONTHLY_STD_CENTS,
  ZONE_ORDER,
  INNER_HARBOR_DOCKS,
  copy,
  fail,
  parseMs,
  nyParts,
  nyOffsetForDate,
  addCalendarDaysYmd,
  endOfNyDayIso,
  endOfNyWeekendIso,
  prevMonth,
  nextMonth,
  addHoursIso,
  addDaysIso,
  assertAccountBinding,
  isFallFarePilot,
  isCrPromoMonth,
  isCrPromoDate,
  isOuterCrZone,
  zoneRank,
  higherZone,
  computeCrTripFare,
  ferryTierForRide,
  ferryMonthlyPassTypeForTier,
  computeFerryFareCents,
  computePassPriceCents,
  computeOneWayFareCents,
  derivePassStatus,
  resolveCurrentCardId,
  getEffectivePasses,
  deriveTicketStatus,
  deriveAlertStatus,
  checkAutoPayCutoff,
  checkNonAutoPayWindow,
  passCoversRide,
};
