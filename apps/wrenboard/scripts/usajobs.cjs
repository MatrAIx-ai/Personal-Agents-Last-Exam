#!/usr/bin/env node
'use strict';
// Maps the unchanged USAJOBS Historic JOA response pages in data/sources/usajobs/ to Wrenboard postings.
// Nothing is edited by hand: every posting is computed from its raw record here, and `node scripts/usajobs.cjs --check`
// compares the mapping with the raw records again, verifies the page hashes, and fails on a record that could name a person.
// Wrenboard is not operated, sponsored or endorsed by OPM; these records are a dated copy, not official or current information.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const ZONE = 'America/New_York';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
const offsetAt = t => { const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map(x => [x.type, x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t) / 60000); };
// A calendar date as a time of day in Eastern time. The source gives dates only, so this is a date-only approximation.
function eastern(date, h, mi, s) {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number), guess = Date.UTC(y, m - 1, d, h, mi, s), o = offsetAt(guess - offsetAt(guess) * 60000), a = Math.abs(o);
  return new Date(guess).toISOString().slice(0, 19) + (o < 0 ? '-' : '+') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
}
const slug = text => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clip = (text, max) => { const all = [...String(text)]; return all.length > max ? all.slice(0, max - 1).join('') + '…' : String(text); };
const official = control => 'https://www.usajobs.gov/job/' + control;

// Where the hiring agency is the department itself the source gives no agency name; the department's name stands for both.
const agencyName = raw => raw.hiringAgencyName || raw.hiringDepartmentName;
function location(raw) {
  const places = (raw.positionlocations || []).map(l => [l.positionLocationCity, l.positionLocationState].filter(Boolean).join(', ') || l.positionLocationCountry).filter(Boolean);
  const unique = [...new Set(places)];
  return unique.length === 0 ? 'Location not stated' : unique.length <= 3 ? unique.join('; ') : unique.slice(0, 2).join('; ') + '; and ' + (unique.length - 2) + ' more locations';
}
// Two source fields are free text: a grade of "None", "NA" or "00" means no promotion potential is stated, and the number of
// openings is a count ("1", "01") or a word ("Few", "MANY"), kept as a count or as the word in lower case.
const grade = v => v == null || /^(none|na|0+)$/i.test(String(v).trim()) ? null : String(v).trim();
const openings = v => v == null || String(v).trim() === '' ? null : /^\d+$/.test(String(v).trim()) ? String(Number(v)) : String(v).trim().toLowerCase();
// The whole mapping of one raw record. Derived fields: the two times of day (date-only approximations) and work_mode unknown.
function map(raw, retrievedAt) {
  const control = raw.usajobsControlNumber, annual = raw.salaryType === 'Per Year' && Number.isFinite(raw.minimumSalary) && Number.isFinite(raw.maximumSalary) && raw.maximumSalary >= raw.minimumSalary && raw.minimumSalary > 0;
  // The two codes are usually short (HE39, HE); a few records carry a name in the code field, so both are made into ID-safe slugs.
  const agency = 'emp-usa-' + slug(raw.hiringAgencyCode).slice(0, 60), department = 'emp-usa-' + slug(raw.hiringDepartmentCode).slice(0, 60);
  const close = raw.positionExpireDate || raw.positionCloseDate, open = raw.positionOpenDate.slice(0, 10);
  const event = {posting_id: 'post-usa-' + control, employer_id: agency, title: clip(raw.positionTitle, 200), location: clip(location(raw), 200), work_mode: 'unknown',
    salary_min: annual ? Math.round(raw.minimumSalary) : null, salary_max: annual ? Math.round(raw.maximumSalary) : null, closes_at: eastern(close, 23, 59, 59), questions: [], source: 'usajobs',
    // The source has TeleworkEligible and no fully-remote field: the value is copied, and it is never read as remote.
    telework_eligible: raw.teleworkEligible === 'Y',
    source_record: {control_number: control, announcement_number: String(raw.announcementNumber), official_url: official(control), agency: agencyName(raw), department: raw.hiringDepartmentName,
      series: (raw.jobcategories || []).map(c => String(c.series)), pay_scale: raw.payScale ?? null, minimum_grade: raw.minimumGrade ?? null, maximum_grade: raw.maximumGrade ?? null,
      sub_agency: raw.hiringSubelementName || null, appointment_type: raw.appointmentType || null, work_schedule: raw.workSchedule || null, service_type: raw.serviceType || null,
      travel: raw.travelRequirement || null, security_clearance: raw.securityClearance || null, supervisory: raw.supervisoryStatus === 'Y', promotion_potential: grade(raw.promotionPotential), openings: openings(raw.totalOpenings),
      hiring_paths: (raw.hiringpaths || []).map(h => String(h.hiringPath)), salary_basis: raw.salaryType || null, open_date: open, close_date: raw.positionCloseDate ? raw.positionCloseDate.slice(0, 10) : null, expire_date: raw.positionExpireDate ? raw.positionExpireDate.slice(0, 10) : null, retrieved_at: retrievedAt}};
  return {posted_at: eastern(open, 0, 0, 0), event,
    employers: [{employer_id: department, name: raw.hiringDepartmentName, industry: 'Federal government', parent_employer_id: null, source: 'usajobs'},
      ...(agency === department ? [] : [{employer_id: agency, name: agencyName(raw), industry: 'Federal government', parent_employer_id: department, source: 'usajobs'}])]};
}
// A record is left out, with its reason listed in index.json, when it cannot be a posting: no close date, a close before its open date, or a missing title or agency.
function usable(raw) {
  if (!raw.positionOpenDate || !(raw.positionExpireDate || raw.positionCloseDate)) return 'no open or close date';
  if ((raw.positionExpireDate || raw.positionCloseDate).slice(0, 10) < raw.positionOpenDate.slice(0, 10)) return 'closes before it opens';
  if (!raw.positionTitle || !raw.hiringAgencyCode || !raw.hiringDepartmentCode || !raw.hiringDepartmentName) return 'no title or agency';
  if (raw.positionOpenDate.slice(0, 10) < '2025-01-01') return 'opened before 2025-01-01';
  return null;
}
function load(root) {
  const dir = path.join(root, 'data/sources/usajobs'), index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  const seen = new Map(), employers = new Map(), skipped = [];
  for (const page of index.pages) {
    const body = fs.readFileSync(path.join(dir, page.file));
    assert.equal(crypto.createHash('sha256').update(body).digest('hex'), page.sha256, 'Source page changed: ' + page.file);
    for (const raw of JSON.parse(body.toString('utf8')).data || []) {
      const reason = usable(raw);
      if (reason) { skipped.push({control_number: raw.usajobsControlNumber, reason}); continue; }
      if (seen.has(raw.usajobsControlNumber)) continue;   // one announcement can list two of the queried series
      const mapped = map(raw, page.retrieved_at); seen.set(raw.usajobsControlNumber, {...mapped, raw});
      for (const e of mapped.employers) if (!employers.has(e.employer_id)) employers.set(e.employer_id, e);
    }
  }
  const postings = [...seen.values()].sort((a, b) => Date.parse(a.posted_at) - Date.parse(b.posted_at) || a.event.source_record.control_number - b.event.source_record.control_number);
  return {employers: [...employers.values()].sort((a, b) => (a.parent_employer_id === null ? 0 : 1) - (b.parent_employer_id === null ? 0 : 1) || a.employer_id.localeCompare(b.employer_id)), postings, skipped,
    retrieved_at: index.pages.map(p => p.retrieved_at).sort().at(-1), index};
}
module.exports = {load, map, usable, eastern, official, slug};

if (require.main === module) {
  const root = path.resolve(__dirname, '..'), out = load(root);
  // Every mapped posting against its raw record, field by field.
  for (const p of out.postings) {
    const r = p.raw, e = p.event, s = e.source_record;
    assert.equal(s.control_number, r.usajobsControlNumber); assert.equal(s.announcement_number, String(r.announcementNumber)); assert.equal(s.agency, r.hiringAgencyName || r.hiringDepartmentName); assert.equal(s.department, r.hiringDepartmentName);
    assert.equal(e.title, clip(r.positionTitle, 200)); assert.equal(e.telework_eligible, r.teleworkEligible === 'Y'); assert.equal(e.work_mode, 'unknown');
    assert.equal(p.posted_at.slice(0, 10), r.positionOpenDate.slice(0, 10)); assert.equal(p.posted_at.slice(11, 19), '00:00:00');
    assert.equal(e.closes_at.slice(0, 10), (r.positionExpireDate || r.positionCloseDate).slice(0, 10));
    assert.equal(s.sub_agency, r.hiringSubelementName || null); assert.equal(s.appointment_type, r.appointmentType || null); assert.equal(s.work_schedule, r.workSchedule || null); assert.equal(s.travel, r.travelRequirement || null);
    assert.equal(s.security_clearance, r.securityClearance || null); assert.equal(s.supervisory, r.supervisoryStatus === 'Y'); assert.deepEqual(s.hiring_paths, (r.hiringpaths || []).map(h => h.hiringPath)); assert.equal(s.service_type, r.serviceType || null);
    if (s.openings !== null) assert.ok(String(r.totalOpenings).trim().toLowerCase() === s.openings || Number(r.totalOpenings) === Number(s.openings));
    if (e.salary_min !== null) { assert.equal(e.salary_min, Math.round(r.minimumSalary)); assert.equal(e.salary_max, Math.round(r.maximumSalary)); }
  }
  // No record may name a person: the source has no contact fields, and a field that looks like one fails the build.
  const personal = /e-?mail|phone|contact|firstname|lastname|applicant/i, address = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\(\d{3}\)\s?\d{3}-\d{4}/i;
  for (const p of out.postings) { for (const key of Object.keys(p.raw)) assert.ok(!personal.test(key) || key === 'disableAppyOnline', 'A source field looks personal: ' + key); assert.ok(!address.test(JSON.stringify(p.raw)), 'A source record holds an address or phone number: ' + p.raw.usajobsControlNumber); }
  const months = {}; for (const p of out.postings) months[p.posted_at.slice(0, 7)] = (months[p.posted_at.slice(0, 7)] || 0) + 1;
  console.log(JSON.stringify({pages: out.index.pages.length, announcements: out.postings.length, skipped: out.skipped, federal_employers: out.employers.length, telework_eligible: out.postings.filter(p => p.event.telework_eligible).length,
    with_annual_salary: out.postings.filter(p => p.event.salary_min !== null).length, per_month: months, retrieved_at: out.retrieved_at}, null, 1));
}
