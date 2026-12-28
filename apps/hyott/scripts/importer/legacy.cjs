'use strict';
// Legacy crawl parsers, ported from the Hyott Space importer (scripts/import-crawl.mjs, dataset
// version 2026-12-08.1) to CommonJS. They parse the 280 crawl files of the first waves (Dec 4 to Dec 8,
// 2026), which the Space importer was written and checked against. Logic is unchanged; the driver,
// paths and output moved to scripts/import-crawl.cjs. Dash characters inside patterns are written as
// \u2014 / \u2013 escapes because the crawl text itself uses them.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
let CRAWL = null;
const setCrawl = dir => { CRAWL = dir; };
const LEGACY_IDS = {};

// City slug (from the crawl filenames) -> display name / state, as stated
// in the crawl file headers.
const CITY_META = {
  "albuquerque": ["Albuquerque", "NM"], "atlanta": ["Atlanta", "GA"],
  "austin": ["Austin", "TX"], "baltimore": ["Baltimore", "MD"],
  "boston": ["Boston", "MA"], "buffalo": ["Buffalo", "NY"],
  "charleston": ["Charleston", "SC"], "charlotte": ["Charlotte", "NC"],
  "chicago": ["Chicago", "IL"], "cincinnati": ["Cincinnati", "OH"],
  "cleveland": ["Cleveland", "OH"], "columbus": ["Columbus", "OH"],
  "dallas": ["Dallas", "TX"], "denver": ["Denver", "CO"],
  "detroit": ["Detroit", "MI"], "el-paso": ["El Paso", "TX"],
  "houston": ["Houston", "TX"], "indianapolis": ["Indianapolis", "IN"],
  "jacksonville": ["Jacksonville", "FL"], "kansas-city": ["Kansas City", "MO"],
  "las-vegas": ["Las Vegas", "NV"], "los-angeles": ["Los Angeles", "CA"],
  "louisville": ["Louisville", "KY"], "memphis": ["Memphis", "TN"],
  "miami": ["Miami", "FL"], "milwaukee": ["Milwaukee", "WI"],
  "minneapolis": ["Minneapolis", "MN"], "nashville": ["Nashville", "TN"],
  "new-orleans": ["New Orleans", "LA"], "new-york-city": ["New York City", "NY"],
  "oklahoma-city": ["Oklahoma City", "OK"], "orlando": ["Orlando", "FL"],
  "philadelphia": ["Philadelphia", "PA"], "phoenix": ["Phoenix", "AZ"],
  "pittsburgh": ["Pittsburgh", "PA"], "portland": ["Portland", "OR"],
  "raleigh-durham": ["Raleigh-Durham", "NC"], "richmond": ["Richmond", "VA"],
  "sacramento": ["Sacramento", "CA"], "salt-lake-city": ["Salt Lake City", "UT"],
  "san-antonio": ["San Antonio", "TX"], "san-diego": ["San Diego", "CA"],
  "san-francisco": ["San Francisco", "CA"], "san-jose": ["San Jose", "CA"],
  "savannah": ["Savannah", "GA"], "seattle": ["Seattle", "WA"],
  "st-louis": ["St. Louis", "MO"], "tampa": ["Tampa", "FL"],
  "tucson": ["Tucson", "AZ"], "washington-dc": ["Washington", "DC"],
};

// ---------------------------------------------------------------- utilities
const num = (s) => Number(String(s).replace(/,/g, ""));
const money = (s) => {
  const m = /\$([\d,]+(?:\.\d{2})?)/.exec(s ?? "");
  return m ? Number(m[1].replace(/,/g, "")) : null;
};
const pts = (s) => {
  const m = /([\d,]+)\s*(?:pts|points)/.exec(s ?? "");
  return m ? num(m[1]) : null;
};
const normName = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const slugify = (s) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const tokens = (s) => new Set(normName(s).split(" ").filter(Boolean));

function deriveBrand(name) {
  const n = name;
  const prefixes = [
    "Hyatt Place", "Hyatt House", "Hyatt Regency", "Hyatt Centric", "Hyatt Select",
    "Hyatt Studios", "Hyatt Vacation Club", "Grand Hyatt", "Park Hyatt",
    "Caption by Hyatt", "Andaz", "Thompson", "Alila", "Dream", "Miraval",
    "The Unbound Collection", "JdV by Hyatt", "Mr & Mrs Smith", "Under Canvas",
    "Bunkhouse", "UrCove", "Hyatt Ziva", "Hyatt Zilara", "Hyatt",
  ];
  for (const p of prefixes) if (n.startsWith(p)) return p;
  if (/Thompson Hotel/.test(n)) return "Thompson";
  if (/Unbound Collection/.test(n)) return "The Unbound Collection";
  if (/Mr & Mrs Smith/.test(n)) return "Mr & Mrs Smith";
  if (/Bunkhouse/.test(n)) return "Bunkhouse";
  if (/^The Standard/.test(n) || n === "The Standard") return "The Standard";
  return null;
}

/** Prepaid (FULL PREPAYMENT / NO REFUND / NO CHANGES) plan names, per the
    crawl's own cancellation notes. */
const isPrepaidPlan = (name) =>
  /members save more|book now and save|advance purchase|prepaid/i.test(name);

function planFlags(plans) {
  return plans.map((p) => {
    let name = p.name.replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (name.includes("(") && !name.includes(")")) name = name.split(" (")[0].trim();
    return { name, price: p.price, prepaid: isPrepaidPlan(name) };
  });
}

/** Fill standardRate / memberRate / membersSaveMoreRate from a base-room
    plan list, by the plan names the crawl recorded. */
function classifyPlans(rec) {
  for (const p of rec.baseRates) {
    if (/^standard( rate)?$/i.test(p.name)) rec.standardRate = p.price;
    else if (/^member( rate)?$/i.test(p.name)) rec.memberRate = p.price;
    else if (/^members save more$/i.test(p.name)) rec.membersSaveMoreRate = p.price;
  }
}

function blankRecord(cityId, date, sourceFile) {
  return {
    cityId, date, propertyId: null, name: null, brand: null, category: null,
    rating: null, reviews: null, distanceMi: null, currency: "USD",
    status: "bookable", statusNote: null,
    listRate: null, listPoints: null, recordLevel: "list",
    baseRoom: null, baseRates: [], standardRate: null, memberRate: null,
    membersSaveMoreRate: null,
    points: null, pointsState: "not-recorded", pointsCash: null,
    feePerNight: 0, feeLabel: null, cancelDays: null, cancelNote: null,
    pointsNote: null, address: null, phone: null, amenities: [],
    checkInTime: null, checkOutTime: null, parking: null, holdNote: null,
    petNote: null, ladder: [], rooms: [],
    sourceFile, dataOrigin: "real",
  };
}

const report = { families: {}, unparsed: [], warnings: [] };
function unparsed(file, line) {
  report.unparsed.push(`${file}: ${line.slice(0, 160)}`);
}
function warn(msg) {
  report.warnings.push(msg);
}

// ------------------------------------------------------------- fee parsing
function parseFee(text) {
  // Returns { feePerNight, feeLabel } from a prose fragment, or null.
  let m = /\$([\d.]+)\s*(?:Georgia )?Transportation Fee/i.exec(text);
  if (m) return { feePerNight: Number(m[1]), feeLabel: "Transportation fee" };
  m = /\$([\d.]+)\s*nightly\s*(destination|resort|facility)\s*fee/i.exec(text);
  if (m) return { feePerNight: Number(m[1]), feeLabel: `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()} fee` };
  m = /(destination|resort|facility|amenity) fee[^.$]*?\$([\d.]+)/i.exec(text);
  if (m) return { feePerNight: Number(m[2]), feeLabel: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} fee` };
  m = /\$([\d.]+)\s*(?:\/night|per night|\/day|per day)[^.]*?(destination|resort|facility|amenity) fee/i.exec(text);
  if (m) return { feePerNight: Number(m[1]), feeLabel: `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()} fee` };
  m = /\$([\d.]+)\s*(destination|resort) fee/i.exec(text);
  if (m) return { feePerNight: Number(m[1]), feeLabel: `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()} fee` };
  return null;
}

function parseCancelDays(text) {
  const m = /(\d+)\s*days?\s*before/i.exec(text) ?? /cancel (\d+) day/i.exec(text);
  return m ? Number(m[1]) : null;
}

// ============================================================ DETAIL family
// Search list lines come in three segment orders; classify each segment.
function parseDetailListLine(line) {
  const m = /^\d+\.\s+(.+)$/.exec(line);
  if (!m) return null;
  const segs = m[1].split(" \u2014 ").map((s) => s.trim());
  if (segs.length < 2) return null;
  const rec = { name: segs[0], brand: null, rating: null, reviews: null, category: null, distanceMi: null, listRate: null, status: "bookable", statusNote: null };
  for (const seg of segs.slice(1)) {
    let mm;
    if ((mm = /^([\d.]+)\s*\(([\d,]+)\)$/.exec(seg))) { rec.rating = Number(mm[1]); rec.reviews = num(mm[2]); }
    else if (/^no rating/i.test(seg)) { /* stays null */ }
    else if ((mm = /^Cat\s*(\d)$/.exec(seg))) rec.category = Number(mm[1]);
    else if (/^no category/i.test(seg)) { /* null */ }
    else if ((mm = /^([\d.]+)\s*mi$/.exec(seg))) rec.distanceMi = Number(mm[1]);
    else if ((mm = /^\$([\d,]+)(?:\s*\(([^)]+)\))?$/.exec(seg))) {
      rec.listRate = num(mm[1]);
      if (mm[2]) rec.statusNote = mm[2];
    } else if (/hotel not available/i.test(seg)) { rec.status = "unavailable"; rec.statusNote = seg; }
    else if (/opening soon|coming soon/i.test(seg)) { rec.status = "opening"; rec.statusNote = seg; }
    else if (/temporarily not available|no rate/i.test(seg)) { rec.status = "temp-unavailable"; rec.statusNote = seg; }
    else if (/unavailable/i.test(seg)) { rec.status = "unavailable"; rec.statusNote = seg; }
    else if (!rec.brand && seg.length > 0 && !/^\$/.test(seg)) rec.brand = seg;
    else if (rec.statusNote == null && seg) rec.statusNote = seg;
  }
  return rec;
}

function parsePlanPairs(text, sep) {
  // "Members Save More $106 (Members Save $5), Book Now and Save 20% $112, ..."
  const out = [];
  for (const part of text.split(sep)) {
    const mm = /^(.+?)\s*\$([\d,]+(?:\.\d{2})?)\s*(?:\([^)]*\))?$/.exec(part.trim());
    if (mm) out.push({ name: mm[1].trim().replace(/\s*\([^)]*\)\s*$/, ""), price: Number(mm[2].replace(/,/g, "")) });
  }
  return out;
}

function parseRoomChunks(text) {
  // "1 Queen $346/369/419/419; 2 Double $356/379/-/429; ..." -> [{name, prices}]
  const rooms = [];
  for (const chunk of text.split(";")) {
    const c = chunk.trim();
    if (!c) continue;
    const mm = /^(.+?)\s+((?:\$?[\d,]+|\u2014)(?:\s*\/\s*(?:\$?[\d,]+|\u2014))*)\s*(?:\(([^)]*)\))?$/.exec(c);
    if (!mm) continue;
    const prices = mm[2].split("/").map((p) => {
      const t = p.trim();
      return t === "\u2014" || t === "-" ? null : Number(t.replace(/[$,]/g, ""));
    });
    let note = mm[3] ?? null;
    rooms.push({ name: mm[1].trim(), prices, note });
  }
  return rooms;
}

function parseDetailSection(rec, headerLine, body) {
  // headerLine: "### Name (address; phone) - meta" or "## Detail N - Name"
  let name = rec.name;
  if (!name) {
    const hm = /^## Detail \d+ \u2014 (.+?)(?:\s*\(|$)/.exec(headerLine);
    if (hm) name = hm[1].trim();
  }
  rec.name = name ?? rec.name;
  const addrM = /\(([^()]*?(?:Street|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Place|Plaza|Parkway|Pkwy|Way|Court|Ct|Lane|Ln|Highway|Hwy|Circle|Cir|Trail|Broadway|Square)[^()]*?)\)/.exec(headerLine);
  if (addrM && /\d/.test(addrM[1])) {
    const parts = addrM[1].split(";").map((s) => s.trim());
    rec.address = parts[0];
    const ph = parts.find((p) => /\+1|tel/i.test(p));
    if (ph) rec.phone = ph.replace(/^tel\s*/i, "");
  }
  if (/UNAVAILABLE for this date/i.test(headerLine)) rec.status = "unavailable";
  const catM = /Cat\s*(\d)/.exec(headerLine);
  if (catM && rec.category == null) rec.category = Number(catM[1]);

  const text = body.replace(/\n/g, " ");
  // Address at the start of the body (DC style).
  if (!rec.address) {
    const am = /^([A-Z0-9][^,()]{3,60},\s*[A-Z][^,()]{2,40},\s*[A-Z]{2}\s*\d{5})/.exec(body.trim());
    if (am) rec.address = am[1];
    const tm = /tel\s*(\+1\s*[\d-]+)/.exec(body);
    if (tm && !rec.phone) rec.phone = tm[1];
  }
  // Ladder declarations.
  let ladderNames = null;
  let lm = /[Ll]adder:\s*([^)]+)\)/.exec(text) ?? /Ladder:\s*([^.]+)\./.exec(text) ?? /Ladder is\s+(.+?)(?:\s+only)?\s*[.;]/.exec(text);
  if (lm) ladderNames = lm[1].split("/").map((s) => s.trim()).filter(Boolean);
  if (!ladderNames) {
    const hm = /headline\s+([^)/]+)\s*\/\s*([^)/]+)\)/.exec(text) ??
      /Rooms\s*\((?:headline\s+)?([^)/]+)\s*\/\s*([^)/]+)\)\s*:/.exec(text) ??
      /shown prices\s+([^:;]+?)\s*\/\s*([^:;]+?):/.exec(text);
    if (hm) ladderNames = [hm[1].trim(), hm[2].trim()];
  }
  // Rooms / Suites lines.
  const rooms = [];
  let sawRoomsLine = false;
  for (const rawLine of body.split("\n")) {
    const line = rawLine.replace(/^[- ]+/, "").trim();
    const rm = /^(Rooms|Suites)\s*\([^)]*\)\s*:\s*(.+)$/.exec(line) ?? /^(Rooms|Suites)\b[^:]*:\s*(.+)$/.exec(line);
    if (rm) {
      sawRoomsLine = true;
      const kind = rm[1] === "Suites" ? "suite" : "room";
      for (const r of parseRoomChunks(rm[2])) rooms.push({ ...r, kind });
      continue;
    }
    // Atlanta style: "Ladder: A / B / C. Room $x/y/z; Room2 $x/y/z."
    if (/^Ladder:/.test(line) && line.includes("$") && line.includes(";")) {
      const after = line.slice(line.indexOf(". ") + 2);
      if (after.includes("$")) {
        sawRoomsLine = true;
        for (const r of parseRoomChunks(after.replace(/\.$/, ""))) rooms.push({ ...r, kind: "room" });
      }
    }
  }
  // Base room full rate list.
  let basePlans = null;
  let baseRoomName = null;
  const fl = /([A-Za-z0-9][^:\n]{0,60}?) full rate list:\s*([^\n]+)/.exec(body) ??
    /Standard room \(([^)]+)\) ladder:\s*([^\n]+)/.exec(body);
  if (fl) {
    baseRoomName = fl[1].trim();
    // The ladder list ends at the first price followed by ". " - anything
    // past that is the next prose sentence, not another plan.
    let ladderText = fl[2];
    const cut = ladderText.search(/(?<=\$[\d,]+(?:\s*\([^)]*\))?)\.\s/);
    if (cut > 0) ladderText = ladderText.slice(0, cut);
    basePlans = ladderText.includes(";") ? parsePlanPairs(ladderText, ";") : parsePlanPairs(ladderText, ",");
  }
  if (!basePlans) {
    const fl2 = /FULL LADDER for ([^:]+):\s*([^\n]+)/.exec(body);
    if (fl2) {
      baseRoomName = fl2[1].trim();
      basePlans = parsePlanPairs(fl2[2], "/");
    }
  }
  if (ladderNames && rooms.length > 0) {
    const ladder = ladderNames.map((n) => ({ name: n, prepaid: isPrepaidPlan(n) }));
    if (basePlans) {
      for (const p of basePlans) {
        if (!ladder.some((l) => normName(l.name) === normName(p.name))) {
          ladder.push({ name: p.name, prepaid: isPrepaidPlan(p.name) });
        }
      }
    }
    rec.ladder = ladder;
    rec.rooms = rooms.map((r) => {
      const prices = ladder.map((_, i) => r.prices[i] ?? null);
      // "(Save 20% only)" style note: the single price belongs to the
      // Book Now plan slot, not the first slot.
      if (r.note && /only/i.test(r.note) && r.prices.filter((p) => p != null).length === 1) {
        const onlyIdx = ladder.findIndex((l) => /save/i.test(l.name));
        if (onlyIdx > 0) {
          const v = r.prices.find((p) => p != null);
          prices.fill(null);
          prices[onlyIdx] = v;
        }
      }
      const kind = /club/i.test(r.name) ? "club" : r.kind;
      return { name: r.name, kind, prices };
    });
    if (basePlans && baseRoomName) {
      const target =
        rec.rooms.find((r) => normName(r.name) === normName(baseRoomName)) ??
        rec.rooms.find((r) => normName(r.name).startsWith(normName(baseRoomName)) || normName(baseRoomName).startsWith(normName(r.name)));
      if (target) {
        for (const p of basePlans) {
          const idx = ladder.findIndex((l) => normName(l.name) === normName(p.name));
          if (idx >= 0) target.prices[idx] = p.price;
        }
        rec.baseRoom = target.name;
        rec.baseRates = planFlags(basePlans);
      }
    }
    if (!rec.baseRoom && rec.rooms[0]) {
      rec.baseRoom = rec.rooms[0].name;
      rec.baseRates = planFlags(
        ladder.map((l, i) => ({ name: l.name, price: rec.rooms[0].prices[i] })).filter((p) => p.price != null),
      );
    }
    rec.recordLevel = "full";
  } else if (basePlans && basePlans.length && baseRoomName) {
    // Prose-style sections (Dallas, San Diego): only the base room's full
    // ladder was captured - the record is full at that level.
    const ladder = basePlans.map((p) => ({ name: p.name, prepaid: isPrepaidPlan(p.name) }));
    rec.ladder = ladder;
    rec.rooms = [{
      name: baseRoomName,
      kind: "room",
      prices: ladder.map((l) => basePlans.find((p) => normName(p.name) === normName(l.name))?.price ?? null),
    }];
    rec.baseRoom = baseRoomName;
    rec.baseRates = planFlags(basePlans);
    classifyPlans(rec);
    rec.recordLevel = "full";
  }
  // Points / Points + Cash.
  const pm = /Points:\s*([^\n]+)/.exec(body);
  if (pm) {
    const line = pm[1];
    const pv = [pts(line), num((/([\d,]+)\s*pts\/night/.exec(line) ?? [])[1] ?? ""), num((/^([\d,]+)/.exec(line.trim()) ?? [])[1] ?? "")].find((v) => v && v > 0) ?? null;
    if (pv) { rec.points = pv; rec.pointsState = "bookable"; }
    rec.pointsNote = `Points: ${line.trim()}`;
    const pc = /Points \+ Cash(?: from)?\s+([\d,]+)\s*\+\s*\$([\d,]+)/.exec(line) ??
      /Points \+ Cash(?: from)?\s+([\d,]+)\s*\+\s*\$([\d,]+)/.exec(text);
    if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
  } else {
    const pc = /Points \+ Cash\s+([\d,]+)\s*\+\s*\$([\d,]+)/.exec(text);
    if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
    const pv = /Points:\s*([\d,]+)/.exec(text);
    if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
  }
  // Fee / policies.
  const fee = parseFee(text);
  if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
  const cm = /Cancellation:\s*([^.]+\.)/.exec(text) ?? /Standard cancellation:\s*([^.]+\.)/i.exec(text);
  if (cm) {
    rec.cancelNote = cm[1].trim();
    rec.cancelDays = parseCancelDays(cm[1]);
  }
  if (rec.cancelDays == null) rec.cancelDays = parseCancelDays(text);
  const tm2 = /Check-in (\d{1,2}:\d{2}\s*[AP]M),?\s*check-out (\d{1,2}:\d{2}\s*[AP]M)/i.exec(text);
  if (tm2) { rec.checkInTime = tm2[1]; rec.checkOutTime = tm2[2]; }
  const pk = /Parking:\s*([^.]+\.)/.exec(text);
  if (pk) rec.parking = pk[1].trim();
  const hd = /([^.]*Incidental hold[^.]+\.)/.exec(text) ?? /([^.]*incidental authorization[^.]+\.)/.exec(text);
  if (hd) rec.holdNote = hd[1].trim();
  const pet = /Pet fee\s*\$([\d,]+)[^.]*\./.exec(text);
  if (pet) rec.petNote = pet[0].trim();
  // DC-style amenity sentence: the sentence after the rating sentence in
  // the opening paragraph, when it is a plain comma list.
  const firstPara = body.split("\n")[0] ?? "";
  const sentences = firstPara.split(/(?<=\.)\s+/);
  for (const s of sentences) {
    if (s.includes(",") && !s.includes("$") && !/^\d/.test(s) && s.split(",").length >= 3 && s.length < 220 && !/Cat \d/.test(s)) {
      rec.amenities = s.replace(/\.$/, "").split(",").map((a) => a.trim()).filter(Boolean)
        .map((a) => a[0].toUpperCase() + a.slice(1));
      break;
    }
  }
  classifyPlans(rec);
  return rec;
}

function parseDetailFile(cityId, date, file, text) {
  const records = [];
  const lines = text.split("\n");
  const listStart = lines.findIndex((l) => /^## (All|Results list)/.test(l));
  const detailStart = lines.findIndex((l) => /^## (Detailed properties|Detail )/.test(l));
  const listLines = listStart >= 0 ? lines.slice(listStart + 1, detailStart >= 0 ? detailStart : undefined) : [];
  const byName = new Map();
  for (const line of listLines) {
    if (!/^\d+\.\s/.test(line)) continue;
    const parsed = parseDetailListLine(line.trim());
    if (!parsed) { unparsed(file, line); continue; }
    const rec = blankRecord(cityId, date, file);
    Object.assign(rec, parsed);
    rec.brand = parsed.brand ?? deriveBrand(parsed.name);
    records.push(rec);
    byName.set(normName(rec.name), rec);
  }
  if (detailStart >= 0) {
    const tail = lines.slice(detailStart).join("\n");
    const sections = tail.split(/^(?=#{2,3} )/m).filter((s) => /^#{2,3} /.test(s));
    for (const sec of sections) {
      const [header, ...rest] = sec.split("\n");
      const body = rest.join("\n");
      if (/^## Limitations|^## Note|^## Detailed properties/.test(header)) continue;
      let name = null;
      const hm = /^###\s+(.+?)(?:\s*\(|\s+\u2014\s|$)/.exec(header) ?? /^## Detail \d+ \u2014 (.+?)(?:\s*\(|$)/.exec(header);
      if (hm) name = hm[1].trim();
      if (!name) { unparsed(file, header); continue; }
      let rec = byName.get(normName(name));
      if (!rec) {
        rec = blankRecord(cityId, date, file);
        rec.name = name;
        rec.brand = deriveBrand(name);
        records.push(rec);
        byName.set(normName(name), rec);
      }
      rec.name = name;
      parseDetailSection(rec, header, body);
    }
  }
  return { records, reported: records.length };
}

// ============================================================ LADDER family
function parseLadderFile(cityId, date, file, text) {
  const records = [];
  const lines = text.split("\n");
  const ladderIdx = lines.findIndex((l) => /^## (Detailed ladders|Full detail)/.test(l));
  const headerText = (ladderIdx >= 0 ? lines.slice(0, ladderIdx) : lines).join("\n");
  const withFee = /cancel \/ fee/.test(lines[ladderIdx] ?? "");

  // Header counts.
  let reported = null, reportedAvail = null, reportedUnavail = null;
  const cnt = /(\d+)\s+results?,\s*(\d+)\s+available,\s*(\d+)\s+unavailable/i.exec(headerText) ??
    /(\d+)\s+results?:\s*(\d+)\s+available,\s*(\d+)\s+unavailable/i.exec(headerText) ??
    /(\d+)\s+results?,\s*(\d+)\s+available;/i.exec(headerText);
  if (cnt) { reported = Number(cnt[1]); reportedAvail = Number(cnt[2]); reportedUnavail = cnt[3] ? Number(cnt[3]) : null; }

  // Unavailable properties named in the header prose.
  const addUnavailable = (name, status, note) => {
    const clean = name.replace(/^[^A-Za-z0-9]*(?:the\s+)?/i, "").trim();
    if (!clean || clean.length < 3 || /results|available/i.test(clean)) return;
    if (records.some((r) => normName(r.name) === normName(clean))) return;
    const rec = blankRecord(cityId, date, file);
    rec.name = clean;
    rec.brand = deriveBrand(clean);
    rec.status = status;
    rec.statusNote = note ?? clean;
    records.push(rec);
  };
  for (const m of headerText.matchAll(/\(([^()]*?(?:"Hotel Not Available"|"OPENING SOON"|"Temporarily not available"|UNAVAILABLE)[^()]*)\)/g)) {
    for (const part of m[1].split(";")) {
      const pm = /^(.+?)\s*,?\s*"(Hotel Not Available|OPENING SOON|Temporarily not available)"/.exec(part.trim()) ??
        /^(.+?)\s+UNAVAILABLE/.exec(part.trim());
      if (pm) {
        const st = /Hotel Not Available/i.test(pm[2] ?? "") ? "unavailable" : /OPENING/i.test(pm[2] ?? "") ? "opening" : /Temporarily/i.test(pm[2] ?? "") ? "temp-unavailable" : "unavailable";
        addUnavailable(pm[1], st, pm[2]);
      }
    }
  }
  for (const m of headerText.matchAll(/([A-Z][A-Za-z0-9 &/'-]+?)\s*\([^()]*\)\s*UNAVAILABLE/g)) addUnavailable(m[1], "unavailable", "Hotel Not Available");
  for (const m of headerText.matchAll(/OPENING SOON\s*\(([^,)]+)/g)) addUnavailable(m[1], "opening", "OPENING SOON");
  for (const m of headerText.matchAll(/\bunavailable\s*\(([^,)]+)/gi)) addUnavailable(m[1], "unavailable", "Hotel Not Available");
  for (const m of headerText.matchAll(/([A-Z][A-Za-z0-9 &/'-]+?)\s+"Hotel Not Available"/g)) addUnavailable(m[1], "unavailable", "Hotel Not Available");

  // Ladder lines.
  for (const rawLine of ladderIdx >= 0 ? lines.slice(ladderIdx + 1) : []) {
    const line = rawLine.trim();
    if (!line.startsWith("- ")) continue;
    const bodyLine = line.slice(2);
    // "## List level only" entries: "- Name (Cat N): $list / points."
    const listOnly = /^(.+?)\s*\((?:Cat\s*(\d))?[^)]*\)\s*:\s*\$([\d,]+)\s*\/\s*([\d,]+)\.?$/.exec(bodyLine);
    if (listOnly && !bodyLine.includes(" / $")) {
      const rec = blankRecord(cityId, date, file);
      rec.name = listOnly[1].trim();
      rec.brand = deriveBrand(rec.name);
      if (listOnly[2]) rec.category = Number(listOnly[2]);
      rec.listRate = num(listOnly[3]);
      rec.listPoints = num(listOnly[4]);
      records.push(rec);
      continue;
    }
    const m = /^(.+?)\s*\(([^()]*)\)\s*:\s*(.+)$/.exec(bodyLine) ?? /^(.+?)\s*:\s*(.+)$/.exec(bodyLine);
    if (!m) { unparsed(file, line); continue; }
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim().replace(/\s+MMS$/, "");
    rec.brand = deriveBrand(rec.name);
    const meta = m[2] && /Cat|fee|suites/i.test(m[2]) ? m[2] : "";
    const rest = m[2] && /Cat|fee|suites/i.test(m[2]) ? m[3] : (m[3] ?? m[2]);
    const catM = /Cat\s*(\d)/.exec(meta);
    if (catM) rec.category = Number(catM[1]);
    const feeM = parseFee(meta);
    if (feeM) { rec.feePerNight = feeM.feePerNight; rec.feeLabel = feeM.feeLabel; }
    let fields = rest.split("/").map((s) => s.trim());
    // Status-only lines: "UNAVAILABLE (Hotel Not Available)", "OPENING
    // SOON, no rates", "COMING SOON, no rates".
    if (/^UNAVAILABLE/i.test(rest) || /^(OPENING SOON|COMING SOON)/i.test(rest)) {
      rec.status = /^UNAVAILABLE/i.test(rest) ? "unavailable" : "opening";
      rec.statusNote = rest.replace(/\.$/, "");
      records.push(rec);
      continue;
    }
    // "availability only, Standard from $129 (ladder not captured...)".
    const availM = /Standard from \$([\d,]+)/.exec(rest);
    if (fields.length === 1 && availM) {
      rec.standardRate = num(availM[1]);
      rec.baseRates = planFlags([{ name: "Standard Rate", price: num(availM[1]) }]);
      rec.pointsNote = rest;
      rec.recordLevel = "rates";
      records.push(rec);
      continue;
    }
    // Special form: "standard rooms NONE; Executive Balcony Suite $1,200 / ..."
    const soldOutM = /^standard rooms NONE;\s*(.+)$/i.exec(rest);
    if (soldOutM) {
      const sm = /^(.+?)\s+\$([\d,]+)\s*\/\s*\$([\d,]+)\s*\/\s*(.+?)\s*\/\s*(.+?)\s*\/\s*(\d+)\s*days?\.?$/.exec(soldOutM[1]);
      if (sm) {
        rec.baseRoom = sm[1].trim();
        rec.baseRates = planFlags([
          { name: "Standard Rate", price: num(sm[2]) },
          { name: "Member Rate", price: num(sm[3]) },
        ]);
        if (/NO points/i.test(sm[4])) rec.pointsState = "unavailable";
        rec.cancelDays = Number(sm[6]);
        rec.pointsNote = "Standard rooms were sold out for this date; only suites were offered, with no points availability.";
        rec.recordLevel = "rates";
        classifyPlans(rec);
        records.push(rec);
        continue;
      }
    }
    // Field layouts: 6 = std/member/points/pc/cancel/fee; 5 = without fee;
    // 4 = std/member/points/cancel OR cash/points/pc/cancel-note (Mr &
    // Mrs Smith style, second field has no $); 3 = cash/points/cancel-note.
    let stdF = null, memF = null, ptsF = null, pcF = null, cancelF = null, feeF = null;
    if (fields.length >= 5) {
      [stdF, memF, ptsF, pcF, cancelF, feeF] = fields;
    } else if (fields.length === 4 && /\$/.test(fields[1])) {
      [stdF, memF, ptsF, cancelF] = fields;
    } else if (fields.length === 4) {
      [stdF, ptsF, pcF, cancelF] = fields;
    } else if (fields.length === 3) {
      [stdF, ptsF, cancelF] = fields;
    } else {
      unparsed(file, line);
      continue;
    }
    // Cash field: may be "not offered", "no Standard/Member shown
    // (Bed and Breakfast $484)", "$154 Room Only", "Best Available $280
    // only", or a plain "$390".
    const plans = [];
    if (/no Standard/i.test(stdF)) {
      const inner = /\(([^()]*\$[\d,]+)\)/.exec(stdF) ?? /([A-Za-z &]+)\s*\$([\d,]+)/.exec(stdF);
      if (inner) {
        const nm = /([A-Za-z][A-Za-z &]+?)\s*\$/.exec(inner[1] ? `${inner[1]}` : stdF);
        const price = money(stdF);
        if (price != null) plans.push({ name: nm ? nm[1].trim() : "Recorded rate", price });
      }
    } else if (!/not offered/i.test(stdF)) {
      const price = money(stdF);
      if (price != null) {
        const pre = /^([A-Za-z][A-Za-z &]{2,30}?)\s*\$/.exec(stdF);
        const planName = pre && !/standard/i.test(pre[1]) ? pre[1].trim() : "Standard Rate";
        plans.push({ name: planName, price });
        if (planName === "Standard Rate") rec.standardRate = price;
      }
    }
    const mem = memF != null ? money(memF) : null;
    if (mem != null) {
      const memberAdvance = /advance/i.test(memF);
      plans.push({ name: memberAdvance ? "Member Advance Purchase" : "Member Rate", price: mem });
      if (!memberAdvance) rec.memberRate = mem;
    }
    if (plans.length === 0 && mem == null) { unparsed(file, line); continue; }
    rec.baseRates = planFlags(plans);
    if (/NO points|no points/i.test(ptsF ?? "")) {
      rec.pointsState = "unavailable";
      rec.pointsNote = "No points availability for this date, as recorded on the property's rates page.";
    } else if (ptsF && !/^(none|-)$/i.test(ptsF)) {
      const pv = pts(ptsF) ?? num((/^([\d,]+)/.exec(ptsF) ?? [])[1] ?? "");
      if (pv) { rec.points = pv; rec.pointsState = "bookable"; }
      const roomNote = /\(([^)]+)\)/.exec(ptsF);
      if (roomNote) rec.pointsNote = `Points recorded for the ${roomNote[1]} room only.`;
    }
    if (pcF && !/not offered|^none$|^-$/i.test(pcF)) {
      const pc = /([\d,]+)\s*\+\s*\$([\d,]+)/.exec(pcF);
      if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
    }
    const cd = cancelF ? /(\d+)\s*days?/.exec(cancelF) : null;
    if (cd) rec.cancelDays = Number(cd[1]);
    else if (cancelF && cancelF !== "-") rec.cancelNote = cancelF.replace(/\.$/, "");
    if (withFee && feeF) {
      const f = parseFee(feeF);
      if (f) { rec.feePerNight = f.feePerNight; rec.feeLabel = f.feeLabel; }
    }
    rec.baseRoom = null; // ladder files do not name the base room
    rec.recordLevel = "rates";
    records.push(rec);
  }
  return { records, reported, reportedAvail, reportedUnavail };
}

// ============================================================ MAR31 family
const MAR31_PLAN_NAMES = {
  "MSM": "Members Save More", "Member": "Member Rate", "B&S": "Book Now and Save",
  "BNS": "Book Now and Save", "Std": "Standard Rate", "AP": "Advance Purchase",
};
function parseMar31File(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const m = /^\d+\.\s+(.+?),\s*Cat\s*(\d)\s*\u2014\s*(.+)$/.exec(line);
    if (!m) {
      if (/^\d+\.\s/.test(line) && /Cat\s*\d/.test(line)) unparsed(file, line);
      continue;
    }
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    rec.category = Number(m[2]);
    const rest = m[3];
    if (/^UNAVAILABLE:/i.test(rest)) {
      rec.status = /OPENING SOON/i.test(rest) ? "opening" : /Temporarily/i.test(rest) ? "temp-unavailable" : "unavailable";
      const quoted = [...rest.matchAll(/"([^"]+)"/g)].map((q) => q[1]);
      rec.statusNote = quoted.length ? quoted.join(" · ") : rest.replace(/^UNAVAILABLE:\s*/i, "");
      records.push(rec);
      continue;
    }
    const listM = /search\s*\$([\d,]+)[^/]*\/\s*([\d,]+)\s*pts/i.exec(rest) ?? /^\$([\d,]+)\s*\/\s*([\d,]+)/.exec(rest);
    if (listM) { rec.listRate = num(listM[1]); rec.listPoints = num(listM[2]); }
    const propM = /Property:\s*([^.]+)\./.exec(rest);
    if (propM) {
      const plans = [];
      for (const part of propM[1].split(",")) {
        const pm = /^\s*([A-Za-z&+ ]+?)\s*\$([\d,]+)/.exec(part);
        if (pm) {
          const key = pm[1].trim();
          plans.push({ name: MAR31_PLAN_NAMES[key] ?? key, price: num(pm[2]) });
        }
      }
      rec.baseRates = planFlags(plans);
      classifyPlans(rec);
      rec.recordLevel = "rates";
    }
    const ptsM = /Points:\s*(YES|NONE)\b([^.]*)\./i.exec(rest);
    if (ptsM) {
      if (/NONE/i.test(ptsM[1])) {
        rec.pointsState = "unavailable";
        rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page showed no bookable points rooms (verified in this crawl).";
      } else {
        const pv = pts(ptsM[2]) ?? rec.listPoints;
        if (pv) { rec.points = pv; rec.pointsState = "bookable"; }
      }
    }
    const pcM = /Points\+Cash:\s*([\d,]+)\s*\+\s*\$([\d,]+)/i.exec(rest);
    if (pcM) rec.pointsCash = { points: num(pcM[1]), cash: num(pcM[2]) };
    records.push(rec);
  }
  return { records, reported: records.length };
}

// ============================================================ SD31 family
function parsePlanList(text) {
  // Gap-based: consecutive "Name $X" matches separated only by ", ".
  const plans = [];
  const re = /([A-Za-z0-9][A-Za-z0-9 &/+*.''-]+?)\s*\$([\d,]+)/g;
  let lastEnd = 0;
  let m;
  while ((m = re.exec(text))) {
    const gap = text.slice(lastEnd, m.index);
    if (plans.length > 0 && !/^,\s*$/.test(gap)) break;
    if (plans.length === 0 && gap.trim() !== "" && !/^[^$]*$/.test(gap)) break;
    let name = m[1].trim();
    if (/^only /i.test(name)) name = name.slice(5);
    if (name === "MSM") name = "Members Save More";
    if (name === "Standard") name = "Standard Rate";
    if (name === "Member") name = "Member Rate";
    if (name === "B&S") name = "Book Now and Save";
    if (!plans.some((p) => p.name === name)) plans.push({ name, price: num(m[2]) });
    lastEnd = m.index + m[0].length;
  }
  return plans;
}

function parseSd31File(cityId, date, file, text) {
  const records = [];
  const listM = /Search list(?: \(in order\))?:\s*([^\n]+)/.exec(text);
  if (listM) {
    for (const part of listM[1].split(";")) {
      const p = part.trim().replace(/\.$/, "");
      if (!p) continue;
      const rec = blankRecord(cityId, date, file);
      let mm = /^(.+?)\s+Cat\s*(\d),\s*\$([\d,]+)\s*\/\s*([\d,]+)(?:\s*pts)?(?:,\s*([\d.]+)\s*mi)?(?:,\s*(.+))?$/.exec(p);
      if (mm) {
        rec.name = mm[1].trim();
        rec.category = Number(mm[2]);
        rec.listRate = num(mm[3]);
        rec.listPoints = num(mm[4]);
        if (mm[5]) rec.distanceMi = Number(mm[5]);
        if (mm[6]) {
          if (/OPENING SOON/i.test(mm[6])) { rec.status = "opening"; rec.statusNote = "OPENING SOON"; }
          else rec.statusNote = mm[6];
        }
      } else if ((mm = /^(.+?),\s*no category shown,\s*.+?,\s*\$([\d,]+)(?:,\s*(.+))?$/.exec(p))) {
        rec.name = mm[1].trim();
        rec.listRate = num(mm[2]);
        if (mm[3] && /Point rates unavailable|INELIGIBLE/i.test(mm[3])) {
          rec.pointsState = "unavailable";
          rec.pointsNote = "This property was not participating in World of Hyatt for this date (point rates unavailable, per this crawl).";
        }
      } else if ((mm = /^(.+?),\s*no category(?: shown)?,\s*\$([\d,]+)(?:,\s*(.+))?$/.exec(p))) {
        rec.name = mm[1].trim();
        rec.listRate = num(mm[2]);
      } else if ((mm = /^(.+?)\s+Cat\s*(\d),\s*\$([\d,]+)(?:,\s*(OPENING SOON))?$/.exec(p))) {
        rec.name = mm[1].trim();
        rec.category = Number(mm[2]);
        rec.listRate = num(mm[3]);
        if (mm[4]) { rec.status = "opening"; rec.statusNote = "OPENING SOON"; }
      } else if ((mm = /^(.+?)\s*\u2014\s*UNAVAILABLE/.exec(p))) {
        rec.name = mm[1].trim();
        rec.status = "temp-unavailable";
        rec.statusNote = "Unavailable for this date (see the file's Unavailable note)";
      } else {
        unparsed(file, `SD31 list: ${p}`);
        continue;
      }
      rec.brand = deriveBrand(rec.name);
      records.push(rec);
    }
  }
  // "Unavailable: Name Cat 5, 1.8 mi - "quoted status"; Name2 - "...""
  const unM = /\nUnavailable:\s*([^\n]+)/.exec(text);
  if (unM) {
    for (const part of unM[1].split(/;\s*/)) {
      const um = /^(.+?)(?:\s+Cat\s*(\d))?(?:,\s*no category(?: shown)?)?(?:,\s*([\d.]+)\s*mi)?\s*\u2014\s*"([^"]+)"/.exec(part.trim());
      if (!um) continue;
      const rec = records.find((r) => normName(r.name) === normName(um[1].trim()));
      if (!rec) continue;
      if (um[2] && rec.category == null) rec.category = Number(um[2]);
      if (um[3]) rec.distanceMi = Number(um[3]);
      const q = um[4];
      rec.status = /Hotel Not Available/i.test(q) ? "unavailable" : /COMING SOON|OPENING SOON/i.test(q) ? "opening" : /Temporarily/i.test(q) ? "temp-unavailable" : "unavailable";
      rec.statusNote = q;
    }
  }
  const pagesMatch = /Property pages/.exec(text);
  const pagesIdx = pagesMatch ? pagesMatch.index : -1;
  if (pagesIdx >= 0) {
    const pagesText = text.slice(pagesIdx).split(/\n## /)[0];
    for (const rawLine of pagesText.split("\n")) {
      const line = rawLine.trim();
      if (!line.startsWith("- ")) continue;
      const m = /^-\s*([^:]+):\s*(.+)$/.exec(line);
      if (!m) continue;
      const short = m[1].trim().replace(/\s*\(.*$/, "");
      const bodyText = m[2];
      // Resolve the short name against this file's search list: token
      // subset, fewest extra tokens wins.
      let rec = null, bestExtra = Infinity;
      const st = tokens(short);
      if (st.has("sf")) { st.delete("sf"); st.add("san"); st.add("francisco"); }
      for (const cand of records) {
        const ct = tokens(cand.name);
        if ([...st].every((t) => ct.has(t)) && ct.size - st.size < bestExtra) {
          rec = cand;
          bestExtra = ct.size - st.size;
        }
      }
      if (!rec) { unparsed(file, line); continue; }
      const planText = bodyText.split(/\.\s/)[0];
      const plans = parsePlanList(planText);
      if (plans.length) {
        rec.baseRates = planFlags(plans);
        classifyPlans(rec);
        rec.recordLevel = "rates";
      }
      const fee = parseFee(bodyText);
      if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
      const holdM = /\$([\d,]+)\/day incidental authorization/.exec(bodyText);
      if (holdM) rec.holdNote = `Incidental authorization $${holdM[1]}/day at check-in.`;
      if (/Points:\s*NONE/i.test(bodyText)) {
        rec.pointsState = "unavailable";
        rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page showed no points availability (confirmed on re-check in this crawl).";
        rec.points = null;
      } else if (/Points:\s*VOLATILE/i.test(bodyText)) {
        rec.pointsState = "unavailable";
        rec.points = null;
        const vm = /Points:\s*VOLATILE\s*\u2014\s*([^.]+\.[^.]*\.)/.exec(bodyText);
        rec.pointsNote = vm ? `Points availability was volatile in this crawl: ${vm[1]}` : "Points availability was volatile in this crawl (bookable on first check, no rooms on re-check); recorded as not reliably bookable.";
      } else if (/Points:\s*SUITES ONLY/i.test(bodyText)) {
        rec.pointsState = "unavailable";
        rec.points = null;
        rec.pointsNote = "Only suites were offered for this date; no standard-room Free Night Award was bookable (the search-list points figure was not bookable).";
      } else {
        const yesM = /Points:\s*YES[^.]*?([\d,]+)\s*pts/i.exec(bodyText);
        if (yesM) { rec.points = num(yesM[1]); rec.pointsState = "bookable"; }
      }
      const pc = /Points(?: \+| Plus) Cash:\s*([\d,]+)\s*\+\s*\$([\d,]+)/i.exec(bodyText);
      if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
    }
  }
  return { records, reported: records.length };
}

// ====================================================== MILESTONE / THICKEN
function parseBoldFile(cityId, date, file, text) {
  const records = [];
  const paras = text.split(/\n\s*\n/);
  for (const para of paras) {
    const p = para.replace(/\n/g, " ").trim();
    const m = /^\*\*(.+?)\*\*\s*\u2014\s*(.+)$/.exec(p);
    if (!m) continue;
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    const rest = m[2];
    const catM = /(?:Award )?Category\s*(\d)/.exec(rest) ?? /\bCat\s*(\d)/.exec(rest);
    if (catM) rec.category = Number(catM[1]);
    const distM = /([\d.]+)\s*mi\b/.exec(rest);
    if (distM) rec.distanceMi = Number(distM[1]);
    if (/TEMPORARILY NOT AVAILABLE|Temporarily not available/i.test(rest)) {
      rec.status = "temp-unavailable";
      const q = /"([^"]+)"/.exec(rest);
      rec.statusNote = q ? q[1] : "Temporarily not available";
      records.push(rec);
      continue;
    }
    if (/COMING SOON/i.test(rest)) {
      rec.status = "opening";
      rec.statusNote = "Coming soon";
      records.push(rec);
      continue;
    }
    if (/Hotel Not Available/i.test(rest)) {
      rec.status = "unavailable";
      rec.statusNote = "Hotel Not Available";
      records.push(rec);
      continue;
    }
    const listM = /List:\s*\$([\d,]+)\s*(?:;|\/)\s*([\d,]+)\s*(?:points|pts)/i.exec(rest);
    if (listM) { rec.listRate = num(listM[1]); rec.listPoints = num(listM[2]); }
    const baseM = /Base room:\s*([^.]+)\./.exec(rest);
    if (baseM) rec.baseRoom = baseM[1].trim();
    // Cash plans: semicolon or comma separated "Name $X" runs after the
    // base-room sentence (or after List).
    const plans = [];
    const stdM = /Standard(?: Rate)?\s*\$([\d,]+)/.exec(rest);
    if (stdM) plans.push({ name: "Standard Rate", price: num(stdM[1]) });
    const memM = /(?<!Save )Member(?: Rate)?\s*\$([\d,]+)/.exec(rest);
    if (memM) plans.push({ name: "Member Rate", price: num(memM[1]) });
    const msmM = /Members Save More\s*\$([\d,]+)/.exec(rest) ?? /\bMSM\s*\$([\d,]+)/.exec(rest);
    if (msmM) plans.push({ name: "Members Save More", price: num(msmM[1]) });
    const bnsM = /Book Now & Save\s*\d*%?\s*\$([\d,]+)/.exec(rest) ?? /Book Now and Save\s*\d*%?\s*\$([\d,]+)/.exec(rest);
    if (bnsM) {
      const full = /Book Now (?:&|and) Save\s*\d+%/.exec(rest);
      plans.push({ name: full ? full[0].replace(" & ", " and ").replace("Book Now and Save", "Book Now and Save") : "Book Now and Save", price: num(bnsM[1]) });
    }
    if (plans.length) {
      // Order: MSM, Book Now, Member, Standard (display order used by the app).
      const order = ["Members Save More", "Book Now", "Member Rate", "Standard Rate"];
      plans.sort((a, b) => order.findIndex((o) => a.name.startsWith(o.slice(0, 6))) - order.findIndex((o) => b.name.startsWith(o.slice(0, 6))));
      rec.baseRates = planFlags(plans);
      classifyPlans(rec);
      rec.recordLevel = "rates";
    }
    const fee = parseFee(rest);
    if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
    const ptsM = /Points:\s*bookable,\s*([\d,]+)/i.exec(rest);
    if (ptsM) { rec.points = num(ptsM[1]); rec.pointsState = "bookable"; }
    else if (/Points:\s*NOT bookable/i.test(rest)) {
      rec.pointsState = "unavailable";
      rec.pointsNote = "The search list showed a points figure for this date, but the property's Use Points page showed no bookable points rooms after re-checking.";
    }
    const pcM = /Points \+ Cash:\s*([\d,]+)(?:\s*pts)?\s*\+\s*\$([\d,]+)/i.exec(rest);
    if (pcM) rec.pointsCash = { points: num(pcM[1]), cash: num(pcM[2]) };
    records.push(rec);
  }
  return { records, reported: records.length };
}

// ============================================================ COMPACT-A
// Split "Name - rest" / "Name - rest" at the FIRST separator that is
// followed by a known lead-in, so names containing " - " (Wild Dunes
// Resort - Sweetgrass Inn) or hyphens (San Antonio-North) stay whole.
function splitNameRest(body, leadIns) {
  const re = /\s+(?:-|\u2014)\s+/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    const rest = body.slice(m.index + m[0].length);
    if (leadIns.some((p) => p.test(rest))) return { name: body.slice(0, m.index).trim(), rest };
  }
  return null;
}

function parseCompactAFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line.startsWith("- ")) continue;
    const bodyLine = line.slice(2);
    const split = splitNameRest(bodyLine, [/^List\b/, /^List:/, /^Rates from:/, /^Award Category/, /^Category/, /^Cat\s*\d/, /^Base\b/, /^Standard\b/, /^Cash:/, /^TEMPORARILY/, /^COMING SOON/, /^Hotel Not Available/, /^Search-list/]);
    if (!split) continue;
    const name = split.name.replace(/\s*\([a-z]{4,6}\)\s*$/, "");
    const rest = split.rest;
    const rec = blankRecord(cityId, date, file);
    rec.name = name;
    rec.brand = deriveBrand(name);
    if (/Hotel Not Available/i.test(rest)) {
      rec.status = "unavailable";
      rec.statusNote = "Hotel Not Available";
      records.push(rec);
      continue;
    }
    if (/Temporarily not available|TEMPORARILY NOT AVAILABLE/i.test(rest)) {
      rec.status = "temp-unavailable";
      const note = /resuming operations expected [^.]+/i.exec(rest) ?? /Resuming[^.]+/i.exec(rest);
      rec.statusNote = note ? `Temporarily not available; ${note[0].toLowerCase()}` : "Temporarily not available";
      records.push(rec);
      continue;
    }
    if (/Coming Soon|COMING SOON/i.test(rest)) {
      rec.status = "opening";
      rec.statusNote = "Coming soon";
      records.push(rec);
      continue;
    }
    const catM = /(?:Award )?Category\s*(\d)/.exec(rest);
    if (catM) rec.category = Number(catM[1]);
    const listM = /List\s*\$([\d,]+)\s*\/\s*([\d,]+)\s*pts/.exec(rest) ??
      /List:\s*\$([\d,]+)\s*\/\s*([\d,]+)\s*pts/.exec(rest) ??
      /Rates from:\s*\$([\d,]+)\s*\/\s*([\d,]+)\s*points/.exec(rest);
    if (listM) { rec.listRate = num(listM[1]); rec.listPoints = num(listM[2]); }
    const baseM = /Base:\s*([^.]+)\./.exec(rest) ?? /Base room:\s*([^.]+)\./.exec(rest);
    if (baseM) rec.baseRoom = baseM[1].trim();
    const plans = [];
    const stdM = /Standard\s*\$([\d,]+)/.exec(rest);
    if (stdM) plans.push({ name: "Standard Rate", price: num(stdM[1]) });
    const memM = /Member\s*\$([\d,]+)/.exec(rest);
    if (memM) plans.push({ name: "Member Rate", price: num(memM[1]) });
    const msmM = /Members Save More\s*\$([\d,]+)/.exec(rest) ?? /\bMSM\s*\$([\d,]+)/.exec(rest);
    if (msmM) plans.push({ name: "Members Save More", price: num(msmM[1]) });
    if (plans.length) {
      rec.baseRates = planFlags(plans);
      classifyPlans(rec);
      rec.recordLevel = "rates";
    }
    if (/Points NOT bookable/i.test(rest)) {
      rec.pointsState = "unavailable";
      rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page (Use Points on, re-checked) showed no bookable points rooms.";
    } else {
      const pv = /Points\s+([\d,]+)\s+bookable/i.exec(rest) ??
        /Points:\s*(?:base room\s*)?([\d,]+)/i.exec(rest);
      if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
    }
    const pcM = /P\+C:\s*([\d,]+)\s*pts\s*\+\s*\$([\d,]+)/i.exec(rest) ??
      /Points \+ Cash\s*([\d,]+)\s*\+\s*\$([\d,]+)/i.exec(rest);
    if (pcM) rec.pointsCash = { points: num(pcM[1]), cash: num(pcM[2]) };
    if (/P\+C:\s*NOT offered/i.test(rest) && rec.pointsState === "bookable") {
      rec.pointsNote = "Points + Cash not offered for this date (Free Night Award only).";
    }
    const feeC = parseFee(rest);
    if (feeC) { rec.feePerNight = feeC.feePerNight; rec.feeLabel = feeC.feeLabel; }
    records.push(rec);
  }
  return { records, reported: records.length };
}

// ============================================================ COMPACT-B
function parseCompactBFile(cityId, date, file, text) {
  // Unified parser for the numbered compact waves (Jan 20 "Cash:" lines,
  // Dec 9 lines, and the Jan 23-Feb 3 lines with slash rate triples).
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!/^\d+\.\s/.test(line)) continue;
    const headSplit = splitNameRest(line.replace(/^\d+\.\s+/, ""), [/^[Ll]ist\b/, /^Hotel Not Available/, /^Cash:/, /^Base\b/, /^Rates:/, /^Villas/, /^Only\b/, /^Temporarily/, /^COMING SOON/, /^Standard\b/]);
    const headM = headSplit ? [null, headSplit.name, headSplit.rest] : null;
    if (!headM || !/[Ll]ist|Hotel Not Available|Cat\s*\d/.test(headM[2])) {
      if (/^\d+\.\s/.test(line) && /[Ll]ist\s*\$|Hotel Not Available/.test(line)) unparsed(file, line);
      continue;
    }
    const rec = blankRecord(cityId, date, file);
    rec.name = headM[1].trim().replace(/\s*\((?:Mr & Mrs Smith|MMS)\)\s*$/, "");
    if (/Mr & Mrs Smith/.test(headM[1])) rec.brand = "Mr & Mrs Smith";
    else rec.brand = deriveBrand(rec.name);
    const rest = headM[2];
    const catM = /Cat\s*(\d)/.exec(rest) ?? /\/\s*Cat\s*(\d)/.exec(line);
    if (catM) rec.category = Number(catM[1]);
    if (/Hotel Not Available/i.test(rest) && !/Cash:|Standard\s*\$/i.test(rest)) {
      rec.status = "unavailable";
      rec.statusNote = "Hotel Not Available";
      records.push(rec);
      continue;
    }
    if (/Temporarily not available/i.test(rest) && !/Cash:/i.test(rest)) {
      rec.status = "temp-unavailable";
      rec.statusNote = "Temporarily not available";
      records.push(rec);
      continue;
    }
    const listM = /[Ll]ist\s*\$([\d,]+)\s*\/\s*([\d,]+)/.exec(rest) ?? /list\s*\$([\d,]+)\s*cash/i.exec(rest) ?? /[Ll]ist\s*\$([\d,]+)/.exec(rest);
    if (listM) {
      rec.listRate = num(listM[1]);
      if (listM[2]) rec.listPoints = num(listM[2]);
    }
    const baseLead = /(?:Base room|Base):\s*([^.]+)\./.exec(rest);
    if (baseLead) rec.baseRoom = baseLead[1].trim();
    // Cash plans, in the waves' several shapes.
    let plans = [];
    const cashM = /(?:Cash base room|Cash):\s*(.+?)(?:\.\s*Points|\.\s*$|$)/.exec(rest);
    if (cashM) {
      let seg = cashM[1].trim();
      const roomSplit = /^(.+?)\s+-\s+(.+)$/.exec(seg);
      if (roomSplit && /\$/.test(roomSplit[2])) {
        rec.baseRoom = roomSplit[1].trim();
        seg = roomSplit[2];
      }
      plans = parsePlanList(seg.replace(/\.$/, ""));
    }
    if (!plans.length) {
      const tri = /Standard\s*\$([\d,]+)\s*\/\s*Member\s*\$([\d,]+)\s*\/\s*MSM\s*(\$([\d,]+)|none shown(?:\s*\(([^)]+)\))?)/.exec(rest);
      if (tri) {
        plans = [
          { name: "Standard Rate", price: num(tri[1]) },
          { name: "Member Rate", price: num(tri[2]) },
        ];
        if (tri[4]) plans.push({ name: "Members Save More", price: num(tri[4]) });
        if (tri[5]) plans.push(...parsePlanList(tri[5]));
      }
    }
    if (!plans.length) {
      const only = /[Oo]nly (?:two dialog rates|rate)\s+["']?(.+?)(?:;|\.\s*Points|\.\s*$|$)/.exec(rest);
      if (only) plans = parsePlanList(only[1].replace(/["']$/, ""));
    }
    if (plans.length) {
      rec.baseRates = planFlags(plans);
      classifyPlans(rec);
      rec.recordLevel = "rates";
    }
    const ptsRoomM = /Points base room:\s*(.+?)\s*-\s*/.exec(rest);
    if (ptsRoomM && !rec.baseRoom) rec.baseRoom = ptsRoomM[1].trim();
    if (/NOT bookable/i.test(rest)) {
      rec.pointsState = "unavailable";
      rec.points = null;
      rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page showed no available points rooms (re-tested in this crawl).";
    } else {
      const pv = /Free Night Award\s*([\d,]+),?\s*bookable/i.exec(rest) ??
        /Points\s+YES\s+([\d,]+)/i.exec(rest) ??
        /Points:\s*first card[^,;.]*,\s*([\d,]+)/i.exec(rest) ??
        /Points:\s*(?:first card[^,;.]*,\s*)?([\d,]+)/i.exec(rest) ??
        /Points\s+([\d,]+)/.exec(rest);
      if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
    }
    const pcM = /Points\s*\+\s*Cash(?:\s*\([^)]*\))?:\s*([\d,]+)\s*\+\s*\$([\d,]+)/i.exec(rest) ??
      /Points\+Cash:\s*([\d,]+)\s*\+\s*\$([\d,]+)/i.exec(rest) ??
      /P\+C\s+([\d,]+)\s*(?:pts\s*)?\+\s*\$([\d,]+)/i.exec(rest);
    if (pcM) rec.pointsCash = { points: num(pcM[1]), cash: num(pcM[2]) };
    records.push(rec);
  }
  return { records, reported: records.length };
}

// ============================================================ rules parser
function parseRules() {
  const text = readFileSync(join(CRAWL, "world-of-hyatt-rules.md"), "utf8");
  const chart = (heading) => {
    const idx = text.indexOf(heading);
    if (idx < 0) throw new Error(`rules heading not found: ${heading}`);
    const out = {};
    for (const line of text.slice(idx + heading.length).split("\n")) {
      const m = /^- Cat (\d):\s*([\d, /]+)$/.exec(line.trim());
      if (m) { out[m[1]] = m[2].split("/").map((v) => num(v)); continue; }
      // Stop at the next section heading once entries are collected.
      if (Object.keys(out).length > 0 && /:$/.test(line.trim()) && line.trim().length > 0) break;
    }
    return out;
  };
  const pcChart = (heading) => {
    const idx = text.indexOf(heading);
    if (idx < 0) throw new Error(`rules heading not found: ${heading}`);
    const line = text.slice(idx, text.indexOf("\n", idx));
    const out = {};
    for (const m of line.matchAll(/Cat (\d):\s*([\d, /]+)/g)) {
      out[m[1]] = m[2].split("/").map((v) => num(v));
    }
    return out;
  };
  const tiers = [
    { id: "member", name: "Member", bonusPct: 0, nights: 0, basePoints: 0 },
  ];
  for (const m of text.matchAll(/- (Discoverist|Explorist|Globalist): (\d+) nights OR ([\d,]+) Base Points\. \+(\d+)%/g)) {
    tiers.push({
      id: m[1].toLowerCase(), name: m[1], bonusPct: Number(m[4]),
      nights: Number(m[2]), basePoints: num(m[3]),
    });
  }
  if (tiers.length !== 4) throw new Error(`parsed ${tiers.length} tiers, expected 4`);
  const awardChart = {
    standard: chart("Hotels, Standard Room:"),
    club: chart("Hotels, Club:"),
    standardSuite: chart("Hotels, Standard Suite:"),
    premiumSuite: chart("Hotels, Premium Suite:"),
  };
  for (const [k, v] of Object.entries(awardChart)) {
    if (Object.keys(v).length !== 8) throw new Error(`award chart ${k}: ${Object.keys(v).length} categories`);
  }
  const pointsCashPoints = {
    standard: pcChart("Points component, Hotels Standard Room:"),
    standardSuite: pcChart("Points component, Standard Suite:"),
    premiumSuite: pcChart("Points component, Premium Suite:"),
  };
  return {
    basePointsPerDollar: 5,
    studiosPointsPerDollar: 2.5,
    tiers,
    awardLevels: ["Lowest", "Low", "Moderate", "Upper", "Top"],
    awardChart,
    pointsCashPoints,
    rulesVersion: "World of Hyatt Terms & Conditions effective Dec 2, 2026 (captured Dec 4, 2026)",
  };
}

// ============================================================ main driver
function detectFamily(text) {
  if (/all Hotel Not Available/.test(text) && /^\d+\.\s+.+ - Award Category \d/m.test(text)) return "unavailable-list";
  if (/^•\s+.+ \u2014 /m.test(text)) return "bullet";
  if (/^- .+ \u2014 Cat \d \u2014 list [\d,]+ \/ \$/m.test(text)) return "mar31-d";
  if (/Property pages/.test(text) && /Search list/.test(text) && /Search list \(in order\)|Search list:/.test(text)) return "sd31";
  if (/Search list[^\n]*\(Category \| list cash \/ list points\)/.test(text)) return "thicken-b";
  if (/^\| Property \|/m.test(text)) return "table";
  if (/^## List \(/m.test(text)) return "listview";
  if (/^- .+,\s*Cat\s*\d[^\u2014]*\u2014\s*list\s*(?:CA)?\$/m.test(text)) return "mar31-c";
  if (/^\d+\.\s+.+,\s*Cat\s*\d\s*\u2014\s*(?:search|UNAVAILABLE|\$)/m.test(text)) return "mar31";
  if (/^\d+\.\s+.+\s\u2014\s+Cat\s*\d\s+\u2014\s+list\s*\$/m.test(text)) return "milestone-num";
  if (/^\d+\.\s+.+-\s*[Ll]ist\s*\$/m.test(text) && /Cash:|Standard\s*\$|Base:/.test(text)) return "compact-b";
  if (/^## (Detailed ladders|Full detail)/m.test(text)) return "ladder";
  if (/\*\*.+?\*\*\s*\u2014/.test(text)) return "bold";
  if (/^- .+ \u2014 List \$/m.test(text)) return "compact-a";
  if (/^- .+ - /m.test(text) && /(?:List:?|Rates from:)\s*\$/.test(text)) return "compact-a";
  if (/^- .+ - Award Category \d/m.test(text)) return "compact-a";
  if (/^## (All|Results list|Detailed properties|Detail )/m.test(text)) return "detail";
  if (/Full per-property detail is in the Dec 7 crawl report/.test(text)) return "summary";
  return "unknown";
}

const PARSERS = {
  detail: parseDetailFile, ladder: parseLadderFile, mar31: parseMar31File,
  sd31: parseSd31File, bold: parseBoldFile, "compact-a": parseCompactAFile,
  "compact-b": parseCompactBFile, "milestone-num": parseMilestoneNumFile,
  "thicken-b": parseThickenBFile, "mar31-c": parseMar31CFile,
  table: parseTableFile, listview: parseListviewFile,
  "mar31-d": parseMar31DFile, bullet: parseBulletFile,
  summary: parseSummaryFile, "unavailable-list": parseUnavailableListFile,
};
// Formats whose property names are full names (registry sources).
const FULL_NAME_FAMILIES = new Set(["detail", "mar31", "sd31", "bold", "compact-a", "compact-b", "milestone-num", "thicken-b", "mar31-c", "table", "mar31-d", "bullet", "unavailable-list"]);


// ====================================================== MILESTONE-NUM
function parseMilestoneNumFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!/^\d+\.\s/.test(line)) continue;
    const m = /^\d+\.\s+(.+?)\s+\u2014\s+Cat\s*(\d)\s+\u2014\s+(.+)$/.exec(line);
    if (!m) {
      // No-category entries (Mr & Mrs Smith partners): list figure only.
      const nc = /^\d+\.\s+(.+?)\s+\u2014\s+(?:Mr & Mrs Smith,\s*)?no category[^\u2014]*\u2014\s+list\s*\$([\d,]+)/.exec(line);
      if (nc) {
        const rec = blankRecord(cityId, date, file);
        rec.name = nc[1].trim();
        rec.brand = /Mr & Mrs Smith/.test(line) ? "Mr & Mrs Smith" : deriveBrand(rec.name);
        rec.listRate = num(nc[2]);
        records.push(rec);
        continue;
      }
      if (/list\s*\$|Hotel Not Available/i.test(line)) unparsed(file, line);
      continue;
    }
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    rec.category = Number(m[2]);
    const rest = m[3];
    if (/Hotel Not Available/i.test(rest)) {
      rec.status = "unavailable";
      rec.statusNote = "Hotel Not Available";
      records.push(rec);
      continue;
    }
    const listM = /list\s*\$([\d,]+)\s*\/\s*([\d,]+)/i.exec(rest);
    if (listM) { rec.listRate = num(listM[1]); rec.listPoints = num(listM[2]); }
    for (const seg of rest.split(" \u2014 ")) {
      const s = seg.trim();
      if (/^base\s/i.test(s)) rec.baseRoom = s.replace(/^base\s+/i, "").trim();
      else if (/^Standard\s/i.test(s)) {
        const sm = /Standard\s*\$([\d,]+)\s*\/\s*Member\s*\$([\d,]+)(?:\s*\(([^)]*)\))?/.exec(s);
        if (sm) {
          const plans = [
            { name: "Standard Rate", price: num(sm[1]) },
            { name: "Member Rate", price: num(sm[2]) },
          ];
          if (sm[3]) {
            const save = /Save\s*\$([\d,]+)/.exec(sm[3]);
            if (save) plans.push({ name: "Members Save More", price: num(save[1]) });
            const adv = /Member Advance Purchase\s*\$([\d,]+)/.exec(sm[3]);
            if (adv) plans.push({ name: "Member Advance Purchase", price: num(adv[1]) });
          }
          rec.baseRates = planFlags(plans);
          classifyPlans(rec);
          rec.recordLevel = "rates";
        }
      } else if (/^points bookable/i.test(s)) {
        const pv = /points bookable\s*([\d,]+)/i.exec(s);
        if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
      } else if (/^points not bookable/i.test(s)) {
        rec.pointsState = "unavailable";
        rec.pointsNote = "The search list showed a points figure for this date, but no points rooms were bookable on the property's rates page.";
      } else if (/^Points \+ Cash/i.test(s)) {
        const pc = /([\d,]+)\s*\+\s*\$([\d,]+)/.exec(s);
        if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
      }
    }
    records.push(rec);
  }
  return { records, reported: records.length };
}

// ====================================================== THICKEN-B
function parseThickenBFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const m = /^\d+\.\s+(.+?)\s+\u2014\s+Cat\s*(\d)\s*\|\s*\$([\d,]+)\s*\/\s*([\d,]+)/.exec(line);
    if (!m) continue;
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    rec.category = Number(m[2]);
    rec.listRate = num(m[3]);
    rec.listPoints = num(m[4]);
    records.push(rec);
  }
  const expandAbbrev = (name) =>
    name.replace(/^HH\b/, "Hyatt House").replace(/^HP\b/, "Hyatt Place").replace(/^HR\b/, "Hyatt Regency")
      .replace(/\bIntl\b/, "International").replace(/\bNW\b/, "Northwest").replace(/\bRDU\b/, "Raleigh Durham");
  const resolveInFile = (short) => {
    const st = tokens(expandAbbrev(short));
    let best = null, bestExtra = Infinity;
    for (const cand of records) {
      const ct = tokens(cand.name);
      if ([...st].every((t) => ct.has(t)) && ct.size - st.size < bestExtra) {
        best = cand;
        bestExtra = ct.size - st.size;
      }
    }
    return best;
  };
  const findingsIdx = text.indexOf("Rates findings");
  if (findingsIdx >= 0) {
    for (const rawLine of text.slice(findingsIdx).split("\n")) {
      const line = rawLine.trim();
      if (!line.startsWith("- ")) continue;
      const m = /^-\s+(.+?)\s+\u2014\s+(.+)$/.exec(line);
      if (!m) continue;
      const rec = resolveInFile(m[1].trim());
      if (!rec) { unparsed(file, line); continue; }
      const bodyText = m[2];
      const sm = /\$([\d,]+)\s*\/\s*\$([\d,]+)\s*\(([^)]*)\)/.exec(bodyText);
      if (sm) {
        const head = bodyText.slice(0, sm.index).replace(/\.\s*$/, "").trim();
        const cashBase = /^cash base\s+(.+?)(?:;|$)/i.exec(head);
        rec.baseRoom = (cashBase ? cashBase[1] : head).trim();
        const plans = [
          { name: "Standard Rate", price: num(sm[1]) },
          { name: "Member Rate", price: num(sm[2]) },
        ];
        const msm = /Members Save More\s*\$([\d,]+)/.exec(sm[3]);
        if (msm) plans.push({ name: "Members Save More", price: num(msm[1]) });
        const adv = /Member Advance(?: Purchase)?\s*\$([\d,]+)/.exec(sm[3]);
        if (adv) plans.push({ name: "Member Advance Purchase", price: num(adv[1]) });
        rec.baseRates = planFlags(plans);
        classifyPlans(rec);
        rec.recordLevel = "rates";
      }
      if (/Points[^;.]*not bookable/i.test(bodyText)) {
        rec.pointsState = "unavailable";
        rec.pointsNote = "The search list showed a points figure for this date, but points were not bookable on the property's rates page.";
      } else {
        const pv = /Points\s+([\d,]+)\s+bookable/i.exec(bodyText);
        if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
      }
      const pc = /P\+C\s+([\d,]+)\s*\+\s*\$([\d,]+)/.exec(bodyText);
      if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
    }
  }
  return { records, reported: records.length };
}

// ============================================================ MAR31-C
// Denver-style Mar 31 wave: "- Name, Cat N - list $X / Y pts. Standard
// $A, Member $B, prepaid <plan> $C, Members Save More $D. Points NONE."
function parseMar31CFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const m = /^-\s+(.+?),\s*Cat\s*(\d)(?:\s*\([^)]*\))?\s*\u2014\s*(.+)$/.exec(line);
    if (!m) continue;
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    rec.category = Number(m[2]);
    const rest = m[3];
    if (/CA\$/.test(rest)) rec.currency = "CAD";
    const listM = /list\s*(?:CA)?\$([\d,]+)(?:\s*\([^)]*\))?\s*\/\s*([\d,]+)/i.exec(rest);
    if (listM) { rec.listRate = num(listM[1]); rec.listPoints = num(listM[2]); }
    const plans = [];
    const std = /Standard\s*(?:CA)?\$([\d,]+)/.exec(rest);
    if (std) plans.push({ name: "Standard Rate", price: num(std[1]) });
    const mem = /(?<!Save )Member\s*(?:CA)?\$([\d,]+)/.exec(rest);
    if (mem) plans.push({ name: "Member Rate", price: num(mem[1]) });
    const pre = /prepaid\s+(?:(Book Now and Save\s*\d+%|Advance Purchase|Save\s*\d+%)\s*)?(?:CA)?\$([\d,]+)/i.exec(rest);
    if (pre) plans.push({ name: pre[1] ?? "Advance Purchase", price: num(pre[2]) });
    const msm = /Members Save More\s*(?:CA)?\$([\d,]+)/.exec(rest) ?? /\bMSM\s*(?:CA)?\$([\d,]+)/.exec(rest);
    if (msm) plans.push({ name: "Members Save More", price: num(msm[1]) });
    if (plans.length) {
      rec.baseRates = planFlags(plans);
      classifyPlans(rec);
      rec.recordLevel = "rates";
    }
    if (/Points NONE/i.test(rest)) {
      rec.pointsState = "unavailable";
      rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page showed no points availability (marked MISMATCH in this crawl).";
    } else {
      const pv = /Points[:\s]+([\d,]+)\s*(?:pts)?\s*\.?\s*(?:Bookable|bookable)/.exec(rest) ?? /Points\s+bookable[^.]*?([\d,]+)/i.exec(rest);
      if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
    }
    const pc = /Points \+ Cash[:\s]+([\d,]+)\s*\+\s*\$([\d,]+)/i.exec(rest);
    if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
    const fee = parseFee(rest);
    if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
    records.push(rec);
  }
  return { records, reported: records.length };
}

// ============================================================ TABLE
function parseTableFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line.startsWith("|") || /Property|---/.test(line)) continue;
    const cells = line.split("|").map((c) => c.trim()).filter((c, i, a) => !(i === 0 || i === a.length - 1) || c !== "");
    if (cells.length < 6) continue;
    const [nameCell, catCell, stdCell, memCell, ptsCell, pcCell, cancelCell] = cells;
    const rec = blankRecord(cityId, date, file);
    const nameM = /^(.+?)(?:\s*\(([^)]+)\))?$/.exec(nameCell);
    rec.name = nameM[1].trim();
    rec.brand = deriveBrand(rec.name);
    if (nameM[2]) {
      if (/\d/.test(nameM[2]) && /(St|Rd|Ave|Blvd|Dr|Way|Road|Street|Avenue)/.test(nameM[2])) rec.address = nameM[2];
      const fee = parseFee(nameM[2]);
      if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
    }
    const cat = /(\d)/.exec(catCell);
    if (cat) rec.category = Number(cat[1]);
    const plans = [];
    const std = money(stdCell);
    if (std != null) plans.push({ name: "Standard Rate", price: std });
    const mem = money(memCell);
    if (mem != null) {
      const label = /Members Save More/i.test(memCell) ? "Members Save More" : /SAVE\s*\d+%/i.exec(memCell)?.[0] ?? "Member Rate";
      plans.push({ name: label, price: mem });
    }
    if (plans.length) {
      rec.baseRates = planFlags(plans);
      classifyPlans(rec);
      rec.recordLevel = "rates";
    }
    const pv = num((/^([\d,]+)$/.exec(ptsCell.replace(/\s/g, "")) ?? [])[1] ?? "");
    if (pv) { rec.points = pv; rec.pointsState = "bookable"; }
    const pc = /([\d,]+)\s*\+\s*\$([\d,]+)/.exec(pcCell);
    if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
    if (cancelCell) rec.cancelDays = parseCancelDays(cancelCell);
    records.push(rec);
  }
  const unM = /Unavailable as shown:\s*([^\n]+)/.exec(text);
  if (unM) {
    for (const part of unM[1].split(/;\s*/)) {
      const nm = /^(.+?)(?:\s*\(both|$)/.exec(part.trim());
      if (!nm) continue;
      const rec = blankRecord(cityId, date, file);
      rec.name = nm[1].trim();
      rec.brand = deriveBrand(rec.name);
      rec.status = "unavailable";
      rec.statusNote = "Hotel Not Available";
      records.push(rec);
    }
  }
  return { records, reported: records.length };
}

// ============================================================ LISTVIEW
function parseListviewFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const m = /^-\s+(.+?)\s*\((?:Cat\s*(\d))?[^)]*\)\s*:\s*\$([\d,]+)\s*\/\s*([\d,]+)\.?$/.exec(line);
    if (!m) continue;
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    if (m[2]) rec.category = Number(m[2]);
    // This wave's list view recorded the Standard Rate and the points
    // figure for every property; bookability was not verified per
    // property, so points stay list figures (pointsState not-recorded).
    rec.listRate = num(m[3]);
    rec.standardRate = num(m[3]);
    rec.listPoints = num(m[4]);
    records.push(rec);
  }
  // Deep dive for one property.
  const dd = /## Deep dive \u2014 (.+?)\s*\((?:Cat\s*(\d))?[^)]*\)/.exec(text);
  if (dd) {
    const rec = records.find((r) => normName(r.name) === normName(dd[1].trim()));
    if (rec) {
      const section = text.slice(dd.index);
      const fee = parseFee(dd[0]);
      if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
      const cashLine = /Entry room shop page \(cash\):\s*([^\n]+)/.exec(section);
      if (cashLine) {
        const plans = [];
        for (const part of cashLine[1].split(" / ")) {
          const pm = /^(.+?)\s*\$([\d,]+)\.?$/.exec(part.trim());
          if (pm) plans.push({ name: pm[1].trim(), price: num(pm[2]) });
        }
        if (plans.length) {
          rec.baseRates = planFlags(plans);
          classifyPlans(rec);
          rec.recordLevel = "rates";
        }
      }
      const pv = /Free Night Award\s*([\d,]+)\s*pts/.exec(section);
      if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
      const pc = /Points \+ Cash\s*([\d,]+)\s*pts\s*\+\s*\$([\d,]+)/.exec(section);
      if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
      const cm = /Cancellation:\s*([^\n]+)/.exec(section);
      if (cm) {
        rec.cancelNote = cm[1].trim();
        rec.cancelDays = parseCancelDays(cm[1]);
      }
    }
  }
  return { records, reported: records.length };
}

// ============================================================ MAR31-D
// Nashville / New Orleans / NYC Mar 31 wave: "- Name - Cat N - list
// 15,000 / $206. Standard $…, Member $…, …. Points …" (list order is
// points / cash in this wave).
function parseMar31DFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const m = /^-\s+(.+?)\s+\u2014\s+Cat\s*(\d)\s+\u2014\s+list\s+([\d,]+)\s*\/\s*\$([\d,]+)(?:\.\s*(.*))?$/.exec(line);
    if (!m) continue;
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    rec.category = Number(m[2]);
    rec.listPoints = num(m[3]);
    rec.listRate = num(m[4]);
    const rest = m[5] ?? "";
    if (rest) {
      const planText = rest.split(/\.\s/)[0];
      const plans = parsePlanList(planText);
      if (plans.length) {
        rec.baseRates = planFlags(plans);
        classifyPlans(rec);
        rec.recordLevel = "rates";
      }
      if (/Points:\s*none/i.test(rest) || /Points\s+none/i.test(rest)) {
        rec.pointsState = "unavailable";
        rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page showed no points availability in this crawl.";
      } else {
        const pv = /Points\s+([\d,]+)\s+bookable/.exec(rest) ?? /Points:\s*([\d,]+)\s+bookable/.exec(rest);
        if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
      }
      const pc = /Points \+ Cash\s+([\d,]+)\s*\+\s*\$([\d,]+)/.exec(rest);
      if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
      const fee = parseFee(rest);
      if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
    }
    records.push(rec);
  }
  return { records, reported: records.length };
}

// ============================================================ BULLET
// Mar 3 milestone-city wave: "• Name - Category 2. List: $X / Y pts.
// Base room R, ROOMS n: <plan list>. Points: …"
function parseBulletFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const m = /^•\s+(.+?)\s+\u2014\s+(.+)$/.exec(line);
    if (!m) continue;
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    const rest = m[2];
    const catM = /(?:Award )?Category\s*(\d)/.exec(rest);
    if (catM) rec.category = Number(catM[1]);
    const listM = /List:\s*\$([\d,]+)\s*\/\s*([\d,]+)\s*pts/.exec(rest);
    if (listM) { rec.listRate = num(listM[1]); rec.listPoints = num(listM[2]); }
    const baseM = /Base room\s+([^,]+),/.exec(rest);
    if (baseM) rec.baseRoom = baseM[1].trim();
    for (const sentence of rest.split(/\.\s+/)) {
      if (/(Standard Rate|Members Save More|Member Rate)\s*\$/.test(sentence) && !/^Points/.test(sentence)) {
        const plans = parsePlanList(sentence.replace(/:\s*/, ": ").split(": ").slice(1).join(": ") || sentence);
        const plans2 = plans.length ? plans : parsePlanList(sentence);
        if (plans2.length) {
          rec.baseRates = planFlags(plans2);
          classifyPlans(rec);
          rec.recordLevel = "rates";
        }
        break;
      }
    }
    if (/NOT bookable/i.test(rest) || /Points:\s*"No Available Rooms"/i.test(rest)) {
      rec.pointsState = "unavailable";
      rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page showed no points rooms (\"No Available Rooms\") in this crawl.";
    } else {
      const pv = /Points:\s*([\d,]+)\s*bookable/.exec(rest);
      if (pv) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
    }
    const pc = /Points \+ Cash:\s*([\d,]+)\s*\+\s*\$([\d,]+)/.exec(rest);
    if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
    const fee = parseFee(rest);
    if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
    if (/Temporarily not available/i.test(rest)) {
      rec.status = "temp-unavailable";
      const res = /resuming ([A-Z][a-z]{2} \d{1,2}, \d{4})/.exec(rest);
      rec.statusNote = res ? `Temporarily not available (resuming ${res[1]}, per this crawl)` : "Temporarily not available";
    } else if (/COMING SOON/i.test(rest)) {
      rec.status = "opening";
      rec.statusNote = "COMING SOON";
    }
    records.push(rec);
  }
  return { records, reported: records.length };
}

// ============================================================ SUMMARY
// Mar 31 summary files: prose-only companions to a Dec 7 crawl report
// that is not in this folder. Extracts exactly the facts each sentence
// states, at list level.
function splitTopLevel(s) {
  const out = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseSummaryFile(cityId, date, file, text) {
  const byName = new Map();
  const get = (name) => {
    const key = normName(name);
    if (!byName.has(key)) {
      const rec = blankRecord(cityId, date, file);
      rec.name = name.trim();
      rec.brand = deriveBrand(rec.name);
      byName.set(key, rec);
    }
    return byName.get(key);
  };
  const flat = text.replace(/\n/g, " ");

  // (Cat N): plans; list points NOT bookable  /  points bookable at N; P+C
  for (const m of flat.matchAll(/([A-Z][A-Za-z0-9 &/'’.\/-]+?)\s*\(Cat\s*(\d)\):\s*([^;.]+);\s*list points\s*([\d,]+)\s*NOT bookable/g)) {
    const rec = get(m[1]);
    rec.category = Number(m[2]);
    const plans = parsePlanList(m[3]);
    if (plans.length) { rec.baseRates = planFlags(plans); classifyPlans(rec); rec.recordLevel = "rates"; }
    rec.listPoints = num(m[4]);
    rec.pointsState = "unavailable";
    rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page showed no points availability in this crawl.";
  }
  for (const m of flat.matchAll(/([A-Z][A-Za-z0-9 &/'’.\/-]+?)\s*\(Cat\s*(\d)\):\s*([^;.]+);\s*points bookable at\s*([\d,]+);\s*Points \+ Cash\s*([\d,]+)\s*\+\s*\$([\d,]+)/g)) {
    const rec = get(m[1]);
    rec.category = Number(m[2]);
    const plans = parsePlanList(m[3]);
    if (plans.length) { rec.baseRates = planFlags(plans); classifyPlans(rec); rec.recordLevel = "rates"; }
    rec.points = num(m[4]);
    rec.pointsState = "bookable";
    rec.pointsCash = { points: num(m[5]), cash: num(m[6]) };
  }
  // "X, Y and Z all show "Hotel Not Available""
  for (const m of flat.matchAll(/([A-Z][^.;"]+?)\s+all show "Hotel Not Available"/g)) {
    for (const nm of m[1].split(/,\s*|\s+and\s+/)) {
      const clean = nm.replace(/^.*?(?=(?:Hyatt|The |Hotel |Rio ))/, "").trim();
      if (!clean || clean.length < 4) continue;
      const rec = get(clean);
      rec.status = "unavailable";
      rec.statusNote = "Hotel Not Available";
    }
  }
  const hnaList = /"Hotel Not Available"\s*\(([^)]+)\)/.exec(flat);
  if (hnaList) {
    for (const nm of hnaList[1].split(/,\s*/)) {
      if (/plus one more/i.test(nm) || !nm.trim()) continue;
      const rec = get(nm.trim());
      rec.status = "unavailable";
      rec.statusNote = "Hotel Not Available";
    }
  }
  const notPriced = /Not priced:\s*([^(]+)\(not available\)/.exec(flat);
  if (notPriced) {
    const rec = get(notPriced[1].trim());
    rec.status = "unavailable";
    rec.statusNote = "Hotel Not Available";
  }
  // Bookable segments: "Points bookable at only N of M: A (…), B (…)"
  // and "…at the list figure: A (…), B (…)" and "Flagships: A (…), …"
  // and "Includes A (…), B (…)".
  const bookableSegs = [];
  for (const m of flat.matchAll(/Points bookable at only \d+ of \d+:\s*([^.]+)\./g)) bookableSegs.push(m[1]);
  for (const m of flat.matchAll(/at the list figure[^:]*:\s*([^.]+)\./g)) bookableSegs.push(m[1]);
  for (const m of flat.matchAll(/Flagships:\s*([^.]+)\./g)) bookableSegs.push(m[1]);
  for (const m of flat.matchAll(/Includes\s+([A-Z][^.]+)\./g)) bookableSegs.push(m[1]);
  const allBookable = /points (?:were )?bookable at ALL \d+/i.test(flat) || /Points bookable at all \d+/.test(flat);
  for (const seg of bookableSegs) {
    for (const entry of splitTopLevel(seg)) {
      const em = /^(.+?)\s*\(([^)]*)\)\s*$/.exec(entry.replace(/\s+and\s+/g, " ").trim());
      if (!em) continue;
      const name = em[1].replace(/^and\s+/i, "").trim();
      if (!name || name.length < 4) continue;
      const inner = em[2];
      const rec = get(name);
      const cat = /Cat\s*(\d)/.exec(inner);
      if (cat && rec.category == null) rec.category = Number(cat[1]);
      const pv = /(?:points\s*)?([\d,]+)\s*pts/.exec(inner) ?? /^\s*([\d,]+)\s*(?:;|$)/.exec(inner);
      if (pv && rec.points == null) { rec.points = num(pv[1]); rec.pointsState = "bookable"; }
      const pc = /(?:P\+C|Points \+ Cash)\s*([\d,]+)\s*\+\s*\$([\d,]+)/.exec(inner);
      if (pc) rec.pointsCash = { points: num(pc[1]), cash: num(pc[2]) };
      const msm = /MSM\s*\$([\d,]+)/.exec(inner);
      if (msm) rec.membersSaveMoreRate = num(msm[1]);
      const fee = parseFee(inner);
      if (fee) { rec.feePerNight = fee.feePerNight; rec.feeLabel = fee.feeLabel; }
    }
  }
  if (allBookable) {
    for (const rec of byName.values()) {
      if (rec.pointsState === "not-recorded" && rec.listPoints != null) {
        rec.points = rec.listPoints;
        rec.pointsState = "bookable";
      }
    }
  }
  // NOT bookable segment: "NOT bookable despite list figures: A (…), B"
  for (const m of flat.matchAll(/NOT bookable despite list figures:\s*([^.]+)\./g)) {
    for (const entry of splitTopLevel(m[1])) {
      const em = /^(.+?)(?:\s*\(([^)]*)\))?\s*$/.exec(entry.trim());
      if (!em) continue;
      const name = em[1].replace(/^and\s+/i, "").trim();
      if (!name || name.length < 4) continue;
      const rec = get(name);
      const inner = em[2] ?? "";
      const cat = /Cat\s*(\d)/.exec(inner);
      if (cat && rec.category == null) rec.category = Number(cat[1]);
      const lp = /list\s*([\d,]+)/.exec(inner) ?? /^([\d,]+)$/.exec(inner.trim());
      if (lp && rec.listPoints == null) rec.listPoints = num(lp[1]);
      rec.pointsState = "unavailable";
      rec.points = null;
      rec.pointsNote = "The search list showed a points figure for this date, but the property's rates page showed no points availability in this crawl.";
    }
  }
  // Points + Cash offered at N of M (Short Name 7,500 + $127; ...)
  for (const m of flat.matchAll(/Points \+ Cash offered at \d+ of \d+ \(([^)]+)\)/g)) {
    for (const entry of m[1].split(/;\s*/)) {
      const em = /^(.+?)\s+([\d,]+)\s*\+\s*\$([\d,]+)/.exec(entry.trim());
      if (!em) continue;
      const rec = get(em[1].trim());
      rec.pointsCash = { points: num(em[2]), cash: num(em[3]) };
    }
  }
  // Opening soon with bookable points (Phoenix's Hotel Embarque).
  for (const m of flat.matchAll(/([A-Z][A-Za-z0-9 ]+?) is opening soon[^.]*?bookable points at\s*([\d,]+)/g)) {
    const rec = get(m[1].trim());
    rec.status = "opening";
    rec.statusNote = "Opening soon (per this crawl)";
    rec.points = num(m[2]);
    rec.pointsState = "bookable";
  }
  const records = [...byName.values()];
  return { records, reported: records.length };
}

// ==================================================== UNAVAILABLE-LIST
function parseUnavailableListFile(cityId, date, file, text) {
  const records = [];
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const m = /^\d+\.\s+(.+?)\s+-\s+Award Category\s+(\d)\s+-\s*(.*)$/.exec(line);
    if (!m) continue;
    const rec = blankRecord(cityId, date, file);
    rec.name = m[1].trim();
    rec.brand = deriveBrand(rec.name);
    rec.category = Number(m[2]);
    const phone = /\+1\s*[\d-]+/.exec(m[3]);
    if (phone) rec.phone = phone[0];
    rec.status = "unavailable";
    rec.statusNote = "Hotel Not Available";
    records.push(rec);
  }
  return { records, reported: records.length };
}

module.exports = { setCrawl, report, CITY_META, PARSERS, FULL_NAME_FAMILIES, detectFamily, parseRules,
  num, money, pts, normName, slugify, tokens, deriveBrand, isPrepaidPlan, planFlags, classifyPlans, blankRecord, parseFee, parseCancelDays };
