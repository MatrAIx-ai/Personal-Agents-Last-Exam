#!/usr/bin/env node
'use strict';
// Writes the evaluation dataset: eight student accounts of the fictional Calderwood University, one seed each, whose
// degree records fall in 2025-01-01 .. 2026-12-31 with defenses in each of the six terms Spring 2025 .. Fall 2026.
// Each history is planned from a few dates per student, laid out in time order and replayed through the App handlers
// (tests/harness.cjs), so every record, ID, deadline and notice comes from the code the App runs. Minute offsets come
// from a PRNG seeded with the student's slug, so the same command writes the same files.
// Run from anywhere: node scripts/generate-dataset.cjs [--check]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const time = require('../src/time.cjs');
const rules = require('../src/rules.cjs');
const plugin = require('../plugin.cjs');
const {pdf} = require('./pdf.cjs');
const lib = require('./dataset-lib.cjs');
const APPLICATIONS = require('./applications.cjs');

const ZONE = 'America/Chicago';
const CLOCK = '2027-01-04T09:00:00-06:00';
const DEFAULT = 'hannah';   // the account the package starts with (app.json fixtures)
const at = (date, hhmm) => time.format(ZONE, time.atLocal(ZONE, date, hhmm));
const add = time.addDays;
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const UNIVERSITY = {name: 'Calderwood University', graduate_office: 'Calderwood Graduate College', office_email: 'gradcollege@calderwood.example', time_zone: ZONE};
const CLOSURES = ['2025-01-01', '2025-01-20', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28', '2025-12-24', '2025-12-25',
  '2026-01-01', '2026-01-19', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-24', '2026-12-25', '2027-01-01', '2027-01-18', '2027-05-31'];
const TERMS = {
  'Spring 2025': '2025-05-09', 'Summer 2025': '2025-08-08', 'Fall 2025': '2025-12-12', 'Spring 2026': '2026-05-08',
  'Summer 2026': '2026-08-07', 'Fall 2026': '2026-12-11', 'Spring 2027': '2027-05-07'
};
const EXTERNAL_INSTITUTIONS = ['Brightwater Institute of Technology', 'Fernhill University', 'Northgate College of Engineering', 'Saltmarsh University', 'Westerlake Institute'];

// Every person and place below is invented. Faculty: [name, title, department]; the last two of each list are external.
// reviews: the reviewer's notes for each returned version of that student, in order.
const STUDENTS = [
  {slug: 'amara', name: 'Amara Nwosu', program: 'PhD in Civil Engineering', department: 'Civil and Environmental Engineering',
    title: 'Scour Prediction at Bridge Piers under Changing Flood Regimes', start: '2025-01-06', versions: 12,
    faculty: [['Helen Brask', 'Professor'], ['Marcus Ojukwu', 'Associate Professor'], ['Ingrid Solberg', 'Assistant Professor'], ['Dmitri Volkov', 'Professor'], ['Celeste Arnaud', 'Professor'], ['Paulo Mendes', 'Research Engineer']],
    committee: [{after: 6, outcome: 'approved'}],
    defenses: [{date: '2025-04-15', clock: '13:00', room: 'Fulton Hall 302', mode: 'in_person', result: 'passed'}],
    format: [3, 6, 9, 'copy'], deposit: {version: 'copy', embargo: 0}, term: 'Spring 2025',
    reviews: [['The title page needs the full degree name, "Doctor of Philosophy in Civil Engineering".', 'Preliminary pages take lowercase roman numerals; Arabic numbering starts at Chapter 1.'],
      ['The fold-out flood maps in Chapter 3 are wider than the page. Rotate them or split them over two pages.'],
      ['Appendix B is missing from the table of contents.', 'Two entries in the list of tables point to the wrong page.']]},
  {slug: 'lukas', name: 'Lukas Brenner', program: 'PhD in Physics', department: 'Physics',
    title: 'Edge States in Driven Photonic Lattices', start: '2025-01-13', versions: 12,
    faculty: [['Ruth Ellingsen', 'Professor'], ['Samuel Achebe', 'Professor'], ['Wen-Li Chao', 'Associate Professor'], ['Gareth Pryce', 'Assistant Professor'], ['Nadia Farouk', 'Professor'], ['Olaf Lindqvist', 'Senior Scientist']],
    committee: [{after: 12, outcome: 'rejected', external: 1, reason: 'The external member must hold a faculty appointment; please propose another external member.'}, {after: 30, outcome: 'approved'}],
    defenses: [{date: '2025-07-22', clock: '10:00', room: 'Kessler Science Center 118', mode: 'hybrid', result: 'passed_with_revisions'}],
    format: [4, 8, 10], revisions: 1, deposit: {version: 'revision', embargo: 12}, term: 'Summer 2025',
    reviews: [['Equation numbers run into the right margin in Sections 2.3 and 2.4.'],
      ['Figure 4.6 uses color alone to tell the two bands apart. Add line styles or labels.', 'The abstract is 412 words; the limit is 350.'],
      ['The published article reused in Chapter 3 needs a statement of permission in the front matter.']]},
  {slug: 'sofia', name: 'Sofia Marquez-Lind', program: 'PhD in History', department: 'History',
    title: 'Ferry Towns: River Commerce and Local Power in the Upper Midwest, 1840-1890', start: '2025-02-03', versions: 14,
    faculty: [['Thomas Weatherby', 'Professor'], ['Adaeze Okonkwo', 'Associate Professor'], ['Lena Hartmann', 'Associate Professor'], ['Rafael Duarte', 'Assistant Professor'], ['Margaret Lowell', 'Professor'], ['Yusuf Demir', 'Professor']],
    committee: [{after: 20, outcome: 'withdrawn', decline: 'external'}, {after: 34, outcome: 'approved'}],
    defenses: [{date: '2025-11-18', clock: '14:00', room: 'Ames Hall 210', mode: 'in_person', result: 'passed', delay: true}],
    format: [5, 9, 12, 'copy'], deposit: {version: 'copy', embargo: 6}, term: 'Fall 2025',
    reviews: [['Footnotes restart on every page; number them continuously within each chapter.', 'Block quotations are double-spaced in Chapter 1 and single-spaced in Chapter 2. Use one style.'],
      ['The archival photographs need a source line under each caption.'],
      ['The bibliography separates primary and secondary sources, but the table of contents lists only one section.', 'Page 187 is blank.']]},
  {slug: 'kenji', name: 'Kenji Arakawa', program: 'PhD in Chemistry', department: 'Chemistry',
    title: 'Ligand Design for Selective Carbon Dioxide Reduction', start: '2025-03-03', versions: 14,
    faculty: [['Beatrice Nolan', 'Professor'], ['Victor Haugen', 'Professor'], ['Ama Boateng', 'Associate Professor'], ['Linus Carver', 'Assistant Professor'], ['Elif Sahin', 'Professor'], ['Gregory Tamm', 'Principal Scientist']],
    committee: [{after: 14, outcome: 'approved'}],
    defenses: [{date: '2025-10-21', clock: '09:30', room: 'Larkin Chemistry 401', mode: 'in_person', result: 'failed', delay: 'declined'},
      {date: '2026-03-24', clock: '13:30', room: 'Larkin Chemistry 401', mode: 'hybrid', result: 'passed', correction: true}],
    format: [6, 10, 12, 'copy'], deposit: {version: 'copy', embargo: 24}, term: 'Spring 2026',
    reviews: [['Scheme numbers are used twice in Chapter 2 (Scheme 2.4).', 'Compound names in headings should not be in bold italics.'],
      ['The spectra in Appendix A are scanned at an angle, and the axis labels cannot be read.'],
      ['The list of abbreviations goes after the list of schemes, not at the end of the document.']]},
  {slug: 'priyanka', name: 'Priyanka Deshmukh', program: 'PhD in Economics', department: 'Economics',
    title: 'Credit Access and Small-Farm Investment: Evidence from Three Monsoon Seasons', start: '2025-05-05', versions: 14,
    faculty: [['Jonathan Reyes-Hart', 'Professor'], ['Mei-Ling Sato', 'Associate Professor'], ['Oskar Brandvold', 'Associate Professor'], ['Kwame Asante', 'Assistant Professor'], ['Fiona Gallagher', 'Professor'], ['Arjun Mehta', 'Senior Economist']],
    committee: [{after: 21, outcome: 'withdrawn', decline: 'external'}, {after: 40, outcome: 'approved'}],
    defenses: [{date: '2026-10-20', clock: '10:00', room: 'Hollis Hall 115', mode: 'remote', result: 'passed_with_revisions', delay: true}],
    format: [5, 9, 12, 13, 'copy'], revisions: 1, deposit: {version: 'copy', embargo: 12}, term: 'Fall 2026',
    reviews: [['The regression tables in Chapter 4 are set in 7-point type. The smallest size allowed is 9 points.'],
      ['Table notes are missing under Tables 4.2 to 4.5.', 'The left margin is 1 inch on landscape pages; it must be 1.5 inches on the binding edge.'],
      ['Chapter 5 starts in the middle of a page. Every chapter starts on a new page.'],
      ['The committee page lists a member who is no longer on the committee.']]},
  {slug: 'tomasz', name: 'Tomasz Wieczorek', program: 'PhD in Computer Science', department: 'Computer Science',
    title: 'Verified Compilation of Probabilistic Programs', start: '2025-08-04', versions: 14,
    faculty: [['Clara Whitfield', 'Professor'], ['Ibrahim Haddou', 'Associate Professor'], ['Sunniva Dahl', 'Associate Professor'], ['Peter Okonjo', 'Assistant Professor'], ['Laura Benedetti', 'Professor'], ['Hugo Marchetti', 'Research Scientist']],
    committee: [{after: 18, outcome: 'approved'}, {after: 150, outcome: 'approved', replace: true}],
    defenses: [{date: '2026-07-21', clock: '15:00', room: 'Gates Annex 220', mode: 'hybrid', result: 'passed'}],
    format: [4, 8, 11, 13, 'copy'], deposit: {version: 'copy', embargo: 0}, term: 'Summer 2026',
    reviews: [['Fonts are not embedded in the PDF.', 'The code listings in Chapter 3 cross the right margin.'],
      ['Theorem and lemma numbers do not match the references to them in Chapter 4.'],
      ['The bookmarks in the PDF stop at Chapter 5.', 'The dedication page should carry no page number.'],
      ['The copyright page gives 2025; use the year of the degree.']]},
  {slug: 'hannah', name: 'Hannah Okoye-Strand', program: 'PhD in Linguistics', department: 'Linguistics',
    title: 'Evidential Marking in Contact Varieties of the Upper Guinea Coast', start: '2025-11-03', versions: 14,
    faculty: [['Margit Aaland', 'Professor'], ['Daniel Ferreira', 'Associate Professor'], ['Yaw Mensah', 'Associate Professor'], ['Iris Blom', 'Assistant Professor'], ['Corinne Baptiste', 'Professor'], ['Tobias Kranz', 'Professor']],
    committee: [{after: 25, outcome: 'approved'}, {after: 250, outcome: 'approved', replace: true}],
    defenses: [{date: '2026-10-06', clock: '11:00', room: 'Merritt Hall 304', mode: 'in_person', requested: '2026-08-25', cancelled: '2026-09-15', reason: 'Two committee members cannot attend on this date.'},
      {date: '2026-11-17', clock: '11:00', room: 'Merritt Hall 304', mode: 'in_person', result: 'passed_with_revisions', requested: '2026-10-13'}],
    format: [4, 8, 11, 12, 'copy'], revisions: 1, deposit: null, term: 'Spring 2027',
    // The package's default account. The committee copy was approved before the defense; the revision made after the
    // defense was returned. So the deposit is open, one version can be deposited and the newest one cannot.
    reviews: [['Phonetic symbols in Chapter 2 print as empty boxes. Use a Unicode font and embed it.'],
      ['Interlinear examples break across pages; keep each example with its translation.', 'The map on page 23 has no scale.'],
      ['The list of glossing abbreviations is missing.'],
      ['Example numbers restart in Chapter 6 but not in the other chapters.', 'The acknowledgments come before the abstract; swap them.']],
    revision_review: ['The new Section 5.4 is not in the table of contents.', 'Pages 141 to 148 use a different line spacing from the rest of Chapter 5.']},
  {slug: 'rafael', name: 'Rafael Quintana', program: 'PhD in Mechanical Engineering', department: 'Mechanical Engineering',
    title: 'Fatigue Life of Additively Manufactured Lattice Structures', start: '2026-01-12', versions: 13,
    faculty: [['Susan Kirkland', 'Professor'], ['Emeka Obi', 'Associate Professor'], ['Agnes Lindgren', 'Associate Professor'], ['Mateo Ruiz', 'Assistant Professor'], ['Hiroko Tanabe', 'Professor'], ['Bernard Fiske', 'Chief Engineer']],
    committee: [{after: 120, outcome: 'rejected', external: 1, reason: 'Two members are in the same research group as the chair. Please broaden the committee.'}, {after: 145, outcome: 'approved'}],
    defenses: [{date: '2027-01-26', clock: '10:00', room: 'Fulton Hall 115', mode: 'hybrid', result: null, requested: '2026-12-15'}],
    format: [4, 7, 10, 11, 'pending'], deposit: null, term: 'Spring 2027', last_version: '2026-12-11',
    reviews: [['Micrographs in Chapter 3 have no scale bars.', 'Units are written both as "N/mm2" and as "MPa". Use one.'],
      ['Captions for Figures 3.8 and 3.9 are swapped.'],
      ['Headings below the third level should not appear in the table of contents.'],
      ['The S-N curves in Chapter 5 are low-resolution images. Replace them with vector graphics.', 'Reference 88 has no year.']],
    pending: {proposal: '2026-12-08', delay: '2026-12-18'}}
];

function prng(seed) {
  let a = parseInt(sha(seed).slice(0, 8), 16);
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pad = n => String(n).padStart(2, '0');
// Move a date off a weekend (to the next Monday); people act on working days in this dataset.
const weekday = date => { const w = time.weekday(date); return w === 6 ? add(date, 2) : w === 7 ? add(date, 1) : date; };

function plan(spec) {
  // Waiting times of other people come from their own generator, so a change to them leaves every other draw as it was.
  const wait = prng(spec.slug + ':waits'), days = (from, to) => from + Math.floor(wait() * (to - from + 1));
  const officeDay = (date, n) => rules.businessDaysAfter(date, n, CLOSURES);
  const rand = prng(spec.slug), clock = (from, to) => { const m = from * 60 + Math.floor(rand() * (to - from) * 60); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  const person = 'person-' + spec.slug, account = 'regalia-' + spec.slug;
  const faculty = spec.faculty.map(([name, title], i) => {
    const external = i >= 4, slug = name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '');
    return {person_id: 'person-' + slug, name, email: slug.replace(/-/g, '.') + '@' + (external ? EXTERNAL_INSTITUTIONS[(name.length + i) % EXTERNAL_INSTITUTIONS.length].split(' ')[0].toLowerCase() : 'calderwood') + '.example',
      title, department: external ? 'Department of ' + spec.department.split(' and ')[0] : spec.department, institution: external ? EXTERNAL_INSTITUTIONS[(name.length + i) % EXTERNAL_INSTITUTIONS.length] : UNIVERSITY.name, external};
  });
  const ids = faculty.map(f => f.person_id);
  const held = spec.defenses.filter(d => !d.cancelled), last = held[held.length - 1];

  // Versions: evenly from the start to 17 days before the last defense (the committee copy version), then revisions.
  const end = spec.last_version || add(last.date, -17), span = time.daysBetween(spec.start, end);
  const versionDates = [];
  for (let i = 0; i < spec.versions; i++) versionDates.push(weekday(add(spec.start, Math.round(span * i / (spec.versions - 1)))));
  if (last.correction) versionDates.push(add(last.date, -14));
  for (let i = 0; i < (spec.revisions || 0); i++) versionDates.push(weekday(add(last.date, 8 + 3 * i)));
  for (let i = 1; i < versionDates.length; i++) if (versionDates[i] <= versionDates[i - 1]) versionDates[i] = add(versionDates[i - 1], 1);
  const versions = versionDates.map((date, i) => ({number: i + 1, at: at(date, clock(8, 22))}));
  const copyNumber = spec.versions;   // the version sent to the committee (before any correction or revision)
  const versionAt = n => versions[n - 1].at;

  const steps = [];
  const call = (when, op, args, label) => steps.push({at: when, kind: 'call', op, args, label});
  const event = (when, op, payload) => steps.push({at: when, kind: 'event', op, payload});

  // Committee proposals.
  let proposalDate = add(spec.start, 0);
  spec.committee.forEach((c, index) => {
    const date = weekday(add(spec.start, c.after)), label = 'cp' + index;
    proposalDate = date;
    const members = c.replace ? [ids[1], ids[3], ids[4]] : c.external !== undefined ? [ids[1], ids[2], ids[5]] : [ids[1], ids[2], ids[4]];
    if (index === 0 && c.outcome === 'withdrawn') members[2] = ids[5];
    call(at(date, clock(9, 17)), 'committee.propose', {chair_id: ids[0], member_ids: members, note: index ? 'Revised committee.' : ''}, label);
    const responders = [ids[0], ...members];
    let lastAnswer = date;
    responders.forEach(member => {
      const declined = c.decline === 'external' && member === members[2];
      const answered = officeDay(date, days(1, 6));
      if (answered > lastAnswer) lastAnswer = answered;
      event(at(answered, clock(8, 18)), 'member.responded', {proposal_id: ref(label), member_id: member, response: declined ? 'declined' : 'accepted'});
    });
    const decided = officeDay(lastAnswer, c.outcome === 'withdrawn' ? 1 : days(1, 4));
    if (c.outcome === 'withdrawn') call(at(decided, clock(9, 17)), 'committee.withdraw', {id: ref(label)});
    else event(at(decided, clock(9, 16)), 'office.committee_decided', {proposal_id: ref(label), decision: c.outcome, ...(c.reason ? {reason: c.reason} : {})});
  });

  // Format reviews: each listed version is submitted a few days after it was added and reviewed three to nine business
  // days later (the committee copy three to six, so that it is decided before the defense);
  // 'copy' is the committee-copy version (approved), 'pending' is still in review at the end.
  // The application is started and filled in on the business days before its first submission. A round goes through the
  // application when the version is the latest manuscript then, and through the format tool otherwise.
  const formats = [], form = APPLICATIONS[spec.slug], words = spec.name.split(' ');
  const send = (when, n, label) => call(when, versions.filter(v => v.at <= when).at(-1).number === n ? 'application.submit' : 'format.submit', {version_id: 'doc-1.v' + n}, label);
  spec.format.forEach((entry, i) => {
    const n = entry === 'copy' || entry === 'pending' ? copyNumber : entry, label = 'fmt' + i;
    const submitted = add(versionAt(n).slice(0, 10), entry === 'copy' || entry === 'pending' ? 4 : 2);
    const day = weekday(submitted);
    if (i === 0) {
      const opened = add(versionAt(n).slice(0, 10), 0);
      call(at(opened, '22:10'), 'application.update', {personal: {first_name: words[0], last_name: words.slice(1).join(' '), college: form.college, school: form.school, major: spec.program.replace('PhD in ', ''),
        permanent_phone: form.phone, permanent_address: form.address, permanent_email: form.mail}});
      call(at(opened, '22:31'), 'application.update', {licenses: {repository: true, database: true}, information: {abstract: form.abstract, keywords: form.keywords, subjects: form.subjects,
        previously_published: form.published || '', embargo_months: form.embargo}});
      if (form.extra) call(at(day, '08:12'), 'application.add_file', {type: form.extra[0], file: attachment(form.extra[1], form.extra[2])});
    }
    if (form.message[0] === i - 1) call(at(day, '08:' + pad(20 + spec.slug.length)), 'application.message', {text: form.message[1]});
    send(at(day, clock(9, 17)), n, label);
    if (entry !== 'pending') {
      const approved = entry === 'copy' || i === spec.format.length - 1 && !spec.revisions;
      event(at(officeDay(weekday(submitted), entry === 'copy' ? days(3, 6) : days(3, 9)), clock(9, 17)), 'format.reviewed', {submission_id: ref(label), result: approved ? 'approved' : 'changes_required',
        changes: approved ? [] : spec.reviews[i], ...(!approved && !spec.revision_review && i === spec.reviews.length - 1 ? {feedback: feedback(spec, n, spec.reviews[i])} : {})});
    }
    formats.push({n, label});
  });

  // Defenses.
  spec.defenses.forEach((d, index) => {
    const label = 'df' + index, requested = d.requested || weekday(add(d.date, -32 - Math.floor(rand() * 6)));
    call(at(requested, clock(9, 16)), 'defense.request', {date: d.date, time: d.clock, room: d.room, mode: d.mode}, label);
    if (d.cancelled) { call(at(d.cancelled, clock(9, 16)), 'defense.cancel', {id: ref(label), reason: d.reason}); return; }
    const due = rules.copyDeadlineDate(d.date);
    if (d.result === null) {   // still ahead at the end of the window: a changed committee and a delay wait for decisions
      if (spec.pending) {
        const members = [ids[1], ids[3], ids[4]];
        call(at(spec.pending.proposal, clock(9, 16)), 'committee.propose', {chair_id: ids[0], member_ids: members, note: 'Replaces a member who starts a sabbatical in January.'}, 'cp-pending');
        [ids[0], members[1], members[2]].forEach(member => event(at(officeDay(spec.pending.proposal, days(1, 6)), clock(8, 18)), 'member.responded', {proposal_id: ref('cp-pending'), member_id: member, response: 'accepted'}));
        const until = at(rules.businessDaysAfter(due, 2, CLOSURES), '12:00');
        call(at(spec.pending.delay, clock(9, 16)), 'delay.request', {until, reason: 'The lab is closed over the winter break; the last fatigue tests finish in January.'});
      }
      return;
    }
    if (d.delay === true) {
      const until = at(rules.businessDaysAfter(due, 2, CLOSURES), '12:00');
      call(at(add(due, -1), clock(8, 11)), 'delay.request', {until, reason: 'Final results need two more days of checking.'}, 'dl' + index);
      event(at(add(due, -1), clock(14, 18)), 'chair.delay_decided', {delay_id: ref('dl' + index), decision: 'approved', until});
      call(at(rules.businessDaysAfter(due, 2, CLOSURES), clock(8, 11)), 'copy.submit', {version_id: 'doc-1.v' + copyNumber});
    } else {
      if (d.delay === 'declined') {
        call(at(add(due, -1), clock(8, 10)), 'delay.request', {until: at(rules.businessDaysAfter(due, 1, CLOSURES), '17:00'), reason: 'One chapter needs another pass.'}, 'dl' + index);
        event(at(add(due, -1), clock(11, 13)), 'chair.delay_decided', {delay_id: ref('dl' + index), decision: 'declined'});
      }
      // For an earlier defense, the latest version added before its committee copy was sent.
      const sent = at(add(due, -1), '17:00');
      const n = d !== last ? versions.filter(v => v.at < sent).length : copyNumber;
      call(at(add(due, -1), clock(17, 22)), 'copy.submit', {version_id: 'doc-1.v' + n});
      if (d.correction) call(at(due, '23:30'), 'copy.submit', {version_id: 'doc-1.v' + (copyNumber + 1)});
    }
    const [h, m] = d.clock.split(':').map(Number);
    event(at(d.date, pad(h + 2) + ':' + pad(m + 15)), 'defense.result_recorded', {defense_id: ref(label), result: d.result});
  });

  // Revisions after a pass with revisions: the new version is reviewed, and approved unless the student has a
  // revision_review with the notes it was returned with.
  let revisionDecided = null;
  if (spec.revisions) {
    const n = versions.length, submitted = officeDay(versionAt(n).slice(0, 10), 1);
    revisionDecided = officeDay(submitted, days(2, 4));
    send(at(submitted, clock(9, 17)), n, 'fmt-rev');
    event(at(revisionDecided, clock(9, 17)), 'format.reviewed', {submission_id: ref('fmt-rev'), result: spec.revision_review ? 'changes_required' : 'approved', changes: spec.revision_review || [],
      ...(spec.revision_review ? {feedback: feedback(spec, n, spec.revision_review)} : {})});
  }
  if (spec.deposit) {
    const n = spec.deposit.version === 'copy' ? copyNumber : versions.length;
    const when = spec.revisions ? officeDay(revisionDecided, 1) : weekday(add(last.date, 12));
    call(at(when, clock(9, 17)), 'deposit.submit', {version_id: 'doc-1.v' + n, embargo_months: spec.deposit.embargo});
  }

  steps.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return {person, account, faculty, versions, steps};
}
// Files that enter during the replay, by SHA-256, so that their bytes can be written beside the dissertation versions.
const FILES = new Map();
function keep(filename, mime_type, bytes) { const hash = sha(bytes); FILES.set(hash, {filename, mime_type, bytes}); return hash; }
function attachment(filename, text) {
  const bytes = Buffer.from(text, 'utf8');
  return {filename, mime_type: 'text/plain', base64: bytes.toString('base64'), sha256: keep(filename, 'text/plain', bytes)};
}
// The reviewer's file: the notes of one review on a page, as the office would send them back.
function feedback(spec, n, notes) {
  const filename = 'Format_review_' + spec.name.replace(/[^A-Za-z]+/g, '_') + '_v' + n + '.pdf';
  for (let build = 1; ; build++) {
    const bytes = Buffer.from(pdf('Format review notes', ['Student: ' + spec.name, 'Version reviewed: ' + n, '', ...notes.map((x, i) => (i + 1) + '. ' + x), '',
      'Calderwood Graduate College. This file is synthetic.' + (build > 1 ? ' Build ' + build + '.' : '')]));
    if (!/(?<!\d)1?\d{10}(?!\d)/.test(sha(bytes))) return {asset_id: 'feedback-v' + n, filename, mime_type: 'application/pdf', bytes: bytes.length, sha256: keep(filename, 'application/pdf', bytes)};
  }
}
// A reference to the ID a labelled call created, resolved at replay.
function ref(label) { return {$ref: label}; }
function resolve(value, refs) {
  if (Array.isArray(value)) return value.map(v => resolve(v, refs));
  if (value && typeof value === 'object') {
    if (value.$ref) { if (!refs[value.$ref]) throw new Error('Unresolved ' + value.$ref); return refs[value.$ref]; }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, refs)]));
  }
  return value;
}

function build() {
  const {fixture, versionsAsOf} = require('../tests/harness.cjs');
  const files = {}, json = value => JSON.stringify(value, null, 2) + '\n', seeds = [];
  for (const spec of STUDENTS) {
    const p = plan(spec), datasetId = 'regalia-evaluation-' + spec.slug;
    const email = spec.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@calderwood.example';
    // Each version lists the revisions made so far, so files grow from version to version like real drafts.
    const REVISIONS = ['Introduction and research questions', 'Literature review', 'Methods chapter', 'First results chapter', 'Second results chapter',
      'Discussion', 'Conclusion', 'Figures redrawn', 'Bibliography checked', 'Committee comments addressed', 'Abstract shortened', 'Appendix added',
      'Front matter and margins fixed', 'Final proofreading'];
    const draft = (v, build) => Buffer.from(pdf(spec.title, ['Dissertation draft, version ' + v.number, spec.name + ', ' + spec.program + ', ' + UNIVERSITY.name, '',
      ...REVISIONS.slice(0, v.number).map((r, i) => 'Version ' + (i + 1) + ': ' + r + '.'), '',
      'This file is synthetic and was generated for the Regalia evaluation dataset.' + (build > 1 ? ' Build ' + build + '.' : '')]));
    // The leak scan of the env-real-data skill reads a run of exactly ten digits (eleven after a 1) as a phone number, also inside a SHA-256. A file
    // whose hash holds such a run gets a build number on its last line, the first one whose hash has none.
    const fileOf = v => { for (let build = 1; ; build++) { const bytes = draft(v, build); if (!/(?<!\d)1?\d{10}(?!\d)/.test(sha(bytes))) return bytes; } };
    const stem = spec.name.replace(/[^A-Za-z]+/g, '_');
    const assets = p.versions.map(v => ({v, bytes: fileOf(v), filename: stem + '_dissertation_v' + v.number + '.pdf'}));
    const doc = {id: 'doc-1', title: spec.title, kind: 'dissertation', created_at: p.versions[0].at, updated_at: p.versions.at(-1).at,
      history: p.versions.map(v => ({at: v.at, action: v.number === 1 ? 'created' : 'version_added', note: 'Version ' + v.number})),
      versions: assets.map(a => ({id: 'doc-1.v' + a.v.number, number: a.v.number, asset_id: 'diss-v' + a.v.number, filename: a.filename, mime_type: 'application/pdf',
        bytes: a.bytes.length, sha256: sha(a.bytes), at: a.v.at, available: true}))};
    const termName = spec.term, seed = {account_id: p.account, owner_person_id: p.person,
      student: {name: spec.name, email, program: spec.program, department: spec.department, degree: 'PhD'}, university: UNIVERSITY,
      term: {name: termName, deposit_deadline: at(TERMS[termName], '17:00'), closure_days: CLOSURES, updated_at: null},
      people: p.faculty, documents: [doc], proposals: [], defenses: [], submissions: [], delays: [], deposits: [], application: null, notices: [],
      counters: {document: 1, proposal: 0, defense: 0, submission: 0, delay: 0, deposit: 0}};
    const binding = {people: [{person_id: p.person, name: spec.name}, ...p.faculty.map(f => ({person_id: f.person_id, name: f.name}))],
      accounts: [{app_id: 'regalia', account_id: p.account, owner_person_id: p.person}], objects: {regalia: []}};
    const catalog = {schema_version: 'pale.asset-catalog.v1', catalog_id: datasetId + '-assets', app_id: 'regalia', dataset_ref: 'dataset.json',
      assets: assets.map(a => ({schema_version: 'pale.asset-descriptor.v1', asset_id: 'diss-v' + a.v.number, scope: {level: 'package', app_id: 'regalia'}, roles: ['content.attachment'],
        subjects: [{app_id: 'regalia', account_id: p.account, object_type: 'document', object_id: 'doc-1'}], mime_type: 'application/pdf', availability: {status: 'ready'},
        storage: {adapter: 'storage.file', path: 'assets/' + a.filename, packaging: 'bundled'}, integrity: {bytes: a.bytes.length, sha256: sha(a.bytes)},
        provenance: {dataset_id: datasetId, source_ids: ['authored']}, publication: 'private', access: {audience: ['agent'], rule: 'parent_object'}, media: {}, extensions: []})),
      extensions: []};
    const blobs = Object.fromEntries(assets.map(a => ['diss-v' + a.v.number, a.bytes.toString('base64')]));
    const f = fixture({seed, binding, now: '2025-01-01T00:00:00-06:00', assets: {catalog, blobs}});
    const refs = {}, everything = structuredClone(seed.documents);
    let n = 0;
    for (const step of p.steps) {
      try {
        versionsAsOf(f, everything, step.at);
        if (step.kind === 'call') {
          f.advance(step.at);
          const result = f.call('regalia.' + step.op, resolve(step.args, refs));
          if (step.label) refs[step.label] = result[Object.keys(result)[0]].id;
        } else f.event({event_id: spec.slug + '-evt-' + (++n), at: step.at, operation: 'regalia.' + step.op, payload: resolve(step.payload, refs)});
      } catch (error) {
        throw new Error(spec.slug + ': ' + step.kind + ' ' + step.op + ' at ' + step.at + ' failed: ' + error.code + ' ' + error.message);
      }
    }
    f.advance(CLOCK);
    versionsAsOf(f, everything, CLOCK);
    const data = f.data, extraFiles = [];
    // Files added on the way: short asset IDs in place of the platform's hashes, and a catalog entry each.
    for (const d of data.documents.slice(1)) for (const v of d.versions) {
      const kept = FILES.get(v.sha256), asset_id = d.kind === 'feedback' ? v.asset_id : d.kind + '-' + d.id;
      v.asset_id = asset_id; extraFiles.push(kept);
      catalog.assets.push({...structuredClone(catalog.assets[0]), asset_id, subjects: [{app_id: 'regalia', account_id: p.account, object_type: 'document', object_id: d.id}], mime_type: kept.mime_type,
        storage: {adapter: 'storage.file', path: 'assets/' + kept.filename, packaging: 'bundled'}, integrity: {bytes: kept.bytes.length, sha256: v.sha256}});
    }
    const dir = 'datasets/evaluation/' + spec.slug;
    files[dir + '/seed.json'] = json(data);
    files[dir + '/binding.json'] = json(binding);
    files[dir + '/clock.json'] = json({initial_time: CLOCK});
    files[dir + '/catalog.json'] = json(catalog);
    files[dir + '/dataset.json'] = json({schema_version: 'pale.dataset.v1', dataset_id: datasetId, version: '1.0.0',
      description: 'Synthetic degree history of one doctoral student (' + spec.name + ', ' + spec.program + ') at the fictional Calderwood University, part of the Regalia evaluation dataset (eight students, 2025-01-01 through 2026-12-31).',
      record_source_ids: ['authored'],
      sources: [{source_id: 'authored', kind: 'synthetic',
        description: 'Invented students, faculty, institutions and dissertation titles, with .example addresses; the document files are generated one-page PDFs. No scraping and no copied text; public graduate-college and thesis-deposit guides were read for plausibility only. The rules are illustrative and describe no real university.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'planned history replayed through the App handlers', tool: 'apps/regalia/scripts/generate-dataset.cjs', tool_version: '1.0.0', seed: spec.slug,
          parameters: {clock: CLOCK, time_zone: ZONE, start: spec.start, defenses: spec.defenses.map(d => d.date), term: termName}}}],
      transformations: ['Records produced by the App handlers at planned virtual times; IDs from the App counters.'],
      expected_counts: {records: plugin.records(data).length, assets: catalog.assets.length},
      quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
      review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}});
    for (const a of [...assets, ...extraFiles]) files[dir + '/assets/' + a.filename] = a.bytes;
    if (spec.slug === DEFAULT) {   // the same history as the package's own seed: app.json names its seed and binding above
      // The example event the public verifier applies to that seed: the graduate office extends the deposit deadline.
      files['examples/scenario.json'] = json({event_id: 'evt-term-spring', at: at('2027-01-05', '10:00'), operation: 'regalia.term.updated', payload: {deposit_deadline: at('2027-05-14', '17:00')}});
      files['fixtures/clock.json'] = files[dir + '/clock.json'];
      files['contribution/dataset.json'] = files[dir + '/dataset.json'];
      files['contribution/assets.catalog.json'] = files[dir + '/catalog.json'];
      for (const a of [...assets, ...extraFiles]) files['assets/' + a.filename] = a.bytes;
    }
    seeds.push({slug: spec.slug, student: spec.name, program: spec.program, term: termName, defenses: spec.defenses.map(d => ({date: d.date, result: d.result})), path: dir});
  }
  files['datasets/evaluation/manifest.json'] = json({schema_version: 1, dataset: 'regalia-evaluation', default_seed: DEFAULT, window: lib.WINDOW, counting_zone: lib.COUNTING_ZONE, clock: CLOCK,
    generator: 'apps/regalia/scripts/generate-dataset.cjs', report: 'apps/regalia/scripts/dataset-report.cjs', seeds});
  return files;
}

if (require.main === module) {
  const files = build(), check = process.argv.includes('--check');
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(lib.ROOT, file), bytes = Buffer.isBuffer(content) ? content : Buffer.from(content);
    if (check) {
      if (!fs.existsSync(target) || !fs.readFileSync(target).equals(bytes)) { console.error('Dataset drift: ' + file); process.exitCode = 1; }
    } else {
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, bytes);
    }
  }
  if (!process.exitCode) console.log(check ? 'Dataset check passed: ' + Object.keys(files).length + ' files match the generator.' : 'Wrote ' + Object.keys(files).length + ' files.');
}
module.exports = {build, STUDENTS, CLOCK};
