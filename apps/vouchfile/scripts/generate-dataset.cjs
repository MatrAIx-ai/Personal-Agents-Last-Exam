#!/usr/bin/env node
'use strict';
// Builds the synthetic evaluation dataset under datasets/evaluation/: six applicant accounts, one seed each
// (one account per App instance), whose application cycles are spread over 2025-01-01 .. 2026-12-31.
//
// How. Each account below is a hand-written outline: the applicant, their writers, and their application
// cycles with programs, documents and letter requests. A seeded generator (mulberry32, SEED below) turns the
// outline into a dated timeline, and the timeline is replayed in chronological order through the App's own
// handlers (plugin.handleTool / plugin.applyEvent), exactly as scripts/generate-fixtures.cjs does for the smoke
// fixture. Every record, notice ID and hash is therefore one the App itself produces. Actions that would fall
// after the end of the window are dropped, so each seed is the account as it stands at the end of 2026.
//
// Everything is invented: people, institutions, programs and texts. All addresses use .example domains.
//
//   node scripts/generate-dataset.cjs           rewrite datasets/evaluation/<account>/ and manifest.json
//   node scripts/generate-dataset.cjs --check   regenerate in memory and compare byte for byte with the files
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const {compile} = require('../tests/schema-validator.cjs');
const lib = require('./dataset-lib.cjs');

const SEED = 20250101;
const TOOL_VERSION = '1.0.0';
const DATASET_VERSION = '1.0.0';
const START = Date.parse('2025-01-01T00:00:00-05:00');
const END = Date.parse('2026-12-31T23:59:59-05:00');
const CLOCK = '2027-01-01T00:00:00-05:00';
const MAX_ASSETS_PER_SEED = 24;   // the approved design's limit, well inside Core's 64 assets / 1 MiB
const DAY = 86400000;

// ---- Deterministic random numbers ------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Time: calendar days and wall-clock times in an IANA zone ------------------------------------------------
function offsetMinutes(zone, ms) {
  const format = new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
  const p = Object.fromEntries(format.formatToParts(new Date(ms)).map(part => [part.type, part.value]));
  return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000) / 60000);
}
const dayNumber = date => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / DAY;
// The instant of a wall-clock time (day number, minute of the day) in a zone.
function instant(zone, day, minute) {
  const wall = day * DAY + minute * 60000;
  let ms = wall - offsetMinutes(zone, wall) * 60000;
  ms = wall - offsetMinutes(zone, ms) * 60000;
  return ms;
}
// RFC 3339 spelling of an instant with the zone's own UTC offset.
function iso(zone, ms) {
  const offset = offsetMinutes(zone, ms), sign = offset < 0 ? '-' : '+', abs = Math.abs(offset);
  return new Date(ms + offset * 60000).toISOString().slice(0, 19) + sign + String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
}
const minuteOf = time => +time.slice(0, 2) * 60 + +time.slice(3, 5);

// ---- Files -----------------------------------------------------------------------------------------------------
// A small, valid PDF 1.4 file: one Helvetica font, one content stream per page, correct xref offsets.
function pdf(pages) {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const kids = [];
  for (const lines of pages) {
    const text = lines.map((line, i) => (i ? '0 -16 Td ' : '') + '(' + line.replace(/([\\()])/g, '\\$1') + ') Tj').join('\n');
    const stream = 'BT /F1 11 Tf 72 720 Td\n' + text + '\nET';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (objects.length + 2) + ' 0 R >>');
    kids.push(objects.length + ' 0 R');
    objects.push('<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + '\nendstream');
  }
  objects[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => { offsets.push(Buffer.byteLength(out)); out += (i + 1) + ' 0 obj\n' + body + '\nendobj\n'; });
  const xref = Buffer.byteLength(out);
  out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(out, 'ascii');
}
// The leak scan of the env-real-data skill reads a run of exactly ten digits (eleven after a 1) as a phone number, also inside
// a SHA-256. make(n) returns the n-th build of a file; the first one whose hash holds no such run is used.
function build10(make) { for (let n = 1; ; n++) { const bytes = make(n); if (!/(?<!\d)1?\d{10}(?!\d)/.test(lib.sha(bytes))) return bytes; } }
const fileOf = (filename, mime_type, bytes) => ({filename, mime_type, base64: bytes.toString('base64'), sha256: lib.sha(bytes)});

// ---- Text pools ------------------------------------------------------------------------------------------------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ASK = [
  'Would you be willing to write a letter for my {purpose}? The first deadline is {deadline}. I can send my CV and drafts whenever useful.',
  'I am putting together my {purpose} and would be grateful for a letter from you. The earliest deadline is {deadline}.',
  'I hope the term is going well. I am working on my {purpose} and wondered whether you could support me with a letter. The first one is due {deadline}.',
  'Thank you again for agreeing to write. This request is for my {purpose}. First deadline: {deadline}. Happy to share a summary of our work together.',
  'Could I ask you for a letter of recommendation for my {purpose}? Nothing is due before {deadline}.',
  'As we discussed, here is the formal request for my {purpose}. {program} closes first, on {deadline}.',
  'I am applying to {program} (deadline {deadline}) and would very much value a letter from you. A page or two about how I work would be plenty.',
  '{program} asks for letters that speak to independent research. Would you write one for me? They close on {deadline}.',
  'My {purpose} are taking shape, and yours is the letter I most hope to have. The first date to meet is {deadline}. Please say no if this is a bad time.',
  'I have attached nothing yet, but I can send my statement by the end of the week. The letter would be for {program}, due {deadline}.',
  'You have seen most of my work in {field}, so I would like to ask you for a letter for {program}. The deadline is {deadline}.',
  'A quick request: could you write for me again? It is for my {purpose}, and the first deadline, {deadline}, is for {program}.',
  'I know this is a busy season. If you have the time, I would be grateful for a letter for my {purpose}, ideally a few days before {deadline}.',
  'I would like to include a letter from you in my application to {program}. It closes on {deadline}. I can bring you up to date on the {field} project by phone.',
  'Hello, I am asking three people to write for my {purpose} and hope you will be one of them. {deadline} is the earliest date.',
  'Would a letter for {program} be possible? It is due {deadline}. The panel wants to hear about teaching as well as research.',
  'Your comments on my draft helped a lot. May I also ask you for a letter? It would go to {program} by {deadline}.',
  'I am late in asking and will understand if you cannot. The letter is for my {purpose}. The first deadline is {deadline}.'
];
const DECLINE = ['on sabbatical and not writing letters this term', 'does not know the recent work well enough', 'conflict of interest: sits on the selection panel',
  'too many commitments before the deadline', 'already writing for another applicant to the same program', 'on parental leave until the new term',
  'suggests asking someone who supervised the project directly', 'only taught one course and could not say much', 'traveling for fieldwork without reliable internet',
  'has moved to industry and no longer writes academic letters', 'the due date is too close', 'co-applicant on a grant with one of the reviewers'];
const PRAISE = [
  'I have worked closely with the applicant and can speak to the quality and independence of the work.',
  'The applicant designs careful analyses and reports limitations plainly.',
  'In group meetings the applicant asks the questions that move a project forward.',
  'The applicant finished every commitment made to our group, on time and documented.',
  'I rank the applicant among the strongest people I have supervised at this stage.',
  'The written work is clear, and the applicant responds well to criticism.',
  'The applicant mentors junior members without being asked.'
];
const DOC_TEXT = {
  cv: 'Curriculum vitae', transcript: 'Academic transcript (unofficial copy)', personal_statement: 'Personal statement', research_statement: 'Research statement',
  teaching_statement: 'Teaching statement', writing_sample: 'Writing sample', cover_letter: 'Cover letter', other: 'Supporting document'
};

// ---- Account outlines ---------------------------------------------------------------------------------------------
// Program: [id, name, organization, kind, time zone, deadline date, deadline time, letters required, waiver required, document kinds, accepts updates]
// Request: [writer index, fate, waived]. Fates: up (uploads), up_r (uploads, later replaces the letter), late (uploads after reminders),
//          dec (declines), can (the applicant cancels), view (opens the request and never answers), none (never opens it).
// Document step: ['new', kind, title, 'pdf' | 'txt'], ['rev', kind] (new version of the current document of that kind), ['archive', kind].
const ACCOUNTS = [
  {
    slug: 'rhea', account_id: 'vouchfile-rhea', person_id: 'person-rhea',
    applicant: {name: 'Rhea Castellan', email: 'rhea.castellan@larkmoor.example', time_zone: 'America/Chicago'},
    position: 'Undergraduate, then first-year PhD student', home: 'Larkmoor University', field: 'computational linguistics',
    writers: [
      ['Prof. Anselm Okoro-Whitby', 'anselm.okoro-whitby@larkmoor.example', 'Larkmoor University, Department of Linguistics', 'person-anselm'],
      ['Dr. Yuki Tanabe-Ross', 'yuki.tanabe-ross@larkmoor.example', 'Larkmoor University, Language Technology Lab', 'person-yuki'],
      ['Dr. Bettina Kraal', 'bettina.kraal@sablewood.example', 'Sablewood College, Department of Computer Science', null],
      ['Prof. Lionel Achterberg', 'lionel.achterberg@larkmoor.example', 'Larkmoor University, Department of Mathematics', null],
      ['Marisol Etxeberria', 'marisol.etxeberria@skellowicklabs.example', 'Skellowick Labs, speech team', null],
      ['Dr. Oluwaseun Brandvold', 'o.brandvold@estwick.example', 'Estwick University, Speech Group', null]
    ],
    cycles: [
      {start: '2025-01-06', purpose: 'summer research programme applications',
        docs: [['new', 'cv', 'Curriculum vitae', 'pdf'], ['new', 'transcript', 'Unofficial transcript', 'pdf'], ['new', 'personal_statement', 'Statement of interest', 'txt']],
        programs: [
          ['prog-estwick-summer', 'Estwick Summer Research Programme in Language Technology', 'Estwick University', 'other', 'Europe/London', '2025-02-14', '17:00', 2, false, ['cv', 'transcript', 'personal_statement'], false],
          ['prog-skellowick-intern', 'Skellowick Labs Summer Research Internship', 'Skellowick Labs', 'other', 'America/Los_Angeles', '2025-03-07', '23:59', 1, false, ['cv', 'transcript', 'writing_sample'], true]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [3, 'dec', true], [2, 'up', false]]},
      {start: '2025-09-08', purpose: 'PhD applications', extend: 1,
        docs: [['rev', 'cv'], ['rev', 'personal_statement'], ['new', 'writing_sample', 'Writing sample: morphological segmentation', 'pdf']],
        programs: [
          ['prog-estwick-phd', 'PhD in Speech and Language Processing', 'Estwick University', 'graduate_admission', 'Europe/London', '2025-12-01', '23:59', 3, true, ['cv', 'transcript', 'personal_statement'], false],
          ['prog-varnholt-phd', 'PhD in Computational Linguistics', 'Varnholt University', 'graduate_admission', 'America/New_York', '2025-12-10', '23:59', 3, true, ['cv', 'transcript', 'personal_statement', 'writing_sample'], true],
          ['prog-calder-phd', 'PhD in Computer Science', 'Calder Ridge University', 'graduate_admission', 'America/Los_Angeles', '2025-12-15', '20:00', 3, false, ['cv', 'transcript', 'personal_statement'], true],
          ['prog-mirefield-phd', 'PhD in Linguistics', 'Mirefield University', 'graduate_admission', 'America/Chicago', '2026-01-05', '23:59', 2, true, ['cv', 'transcript', 'writing_sample'], false]
        ],
        requests: [[0, 'up_r', true], [1, 'late', true], [4, 'up', true], [5, 'can', true], [2, 'up', false], [3, 'dec', true]]},
      {start: '2026-05-18', purpose: 'summer school and travel award applications',
        docs: [['rev', 'writing_sample']],
        programs: [
          ['prog-brightmere-school', 'Brightmere Summer School in Computational Semantics', 'Brightmere University', 'other', 'Europe/London', '2026-07-17', '17:00', 1, false, ['cv', 'transcript'], false],
          ['prog-lumenarc-lang', 'Lumen Arc Language Technology Travel Award', 'Lumen Arc Foundation', 'fellowship', 'Asia/Tokyo', '2026-08-07', '17:00', 2, true, ['cv', 'writing_sample'], true]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [5, 'dec', true]]},
      {start: '2026-08-24', purpose: 'graduate fellowship applications',
        docs: [['rev', 'cv'], ['new', 'research_statement', 'Research statement', 'pdf'], ['archive', 'personal_statement']],
        programs: [
          ['prog-halvard-grad', 'Halvard Graduate Research Fellowship', 'Halvard Foundation', 'fellowship', 'America/New_York', '2026-10-20', '17:00', 3, true, ['cv', 'research_statement', 'transcript'], false],
          ['prog-wrenfield-doc', 'Wrenfield Society Doctoral Scholarship', 'Wrenfield Society', 'fellowship', 'America/Chicago', '2026-11-16', '17:00', 2, false, ['cv', 'research_statement'], true]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [5, 'up', true], [4, 'view', true], [2, 'none', false]]}
    ]
  },
  {
    slug: 'idris', account_id: 'vouchfile-idris', person_id: 'person-idris',
    applicant: {name: 'Idris Halloran', email: 'idris.halloran@penhallow.example', time_zone: 'Europe/London'},
    position: 'Final-year PhD candidate', home: 'Penhallow University', field: 'marine geochemistry',
    writers: [
      ['Prof. Catrin Eversleigh', 'c.eversleigh@penhallow.example', 'Penhallow University, School of Ocean Sciences', 'person-catrin'],
      ['Dr. Magnus Thorvaldsen-Reid', 'm.thorvaldsen-reid@penhallow.example', 'Penhallow University, Isotope Laboratory', 'person-magnus'],
      ['Dr. Farida Nakamura-Bell', 'farida.nakamura-bell@ternmarine.example', 'Tern Marine Observatory', null],
      ['Prof. Jerome Vandersteen', 'jerome.vandersteen@ostrander-tech.example', 'Ostrander Institute of Technology', null],
      ['Dr. Ileana Popescu-Hart', 'ileana.popescu-hart@corvane.example', 'Corvane University, Department of Earth Sciences', null],
      ['Dr. Samuel Adeyemi-Lowe', 's.adeyemi-lowe@ternmarine.example', 'Tern Marine Observatory, research cruises', null]
    ],
    cycles: [
      {start: '2025-02-10', purpose: 'spring postdoctoral applications',
        docs: [['new', 'cv', 'Curriculum vitae', 'pdf'], ['new', 'research_statement', 'Research proposal', 'pdf'], ['new', 'cover_letter', 'Cover letter', 'txt']],
        programs: [
          ['prog-solenne-pd', 'Solenne Postdoctoral Fellowship', 'Solenne Foundation', 'fellowship', 'Europe/Berlin', '2025-04-15', '17:00', 3, true, ['cv', 'research_statement'], false],
          ['prog-tern-pd', 'Postdoctoral Researcher in Ocean Carbon', 'Tern Marine Observatory', 'postdoc_search', 'Europe/London', '2025-04-30', '23:59', 2, false, ['cv', 'cover_letter'], true],
          ['prog-orrinthwaite-early', 'Orrinthwaite Trust Early Career Award', 'Orrinthwaite Trust', 'fellowship', 'Europe/London', '2025-05-23', '12:00', 2, true, ['cv', 'research_statement'], true]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [2, 'late', true], [3, 'dec', true], [5, 'up', false]]},
      {start: '2025-08-18', purpose: 'autumn fellowship applications', extend: 1,
        docs: [['rev', 'cv'], ['rev', 'research_statement']],
        programs: [
          ['prog-ostrander-pd', 'Ostrander Presidential Postdoctoral Fellowship', 'Ostrander Institute of Technology', 'fellowship', 'America/New_York', '2025-10-15', '17:00', 3, true, ['cv', 'research_statement'], false],
          ['prog-corvane-pd', 'Postdoctoral Fellow, Sediment Geochemistry Group', 'Corvane University', 'postdoc_search', 'America/Denver', '2025-11-07', '17:00', 3, false, ['cv', 'research_statement', 'cover_letter'], true],
          ['prog-lumenarc-ocean', 'Lumen Arc Ocean Science Fellowship', 'Lumen Arc Foundation', 'fellowship', 'Asia/Tokyo', '2025-12-05', '17:00', 2, true, ['cv', 'research_statement'], true]
        ],
        requests: [[0, 'up_r', true], [1, 'up', true], [2, 'up', true], [4, 'can', true], [5, 'up', true]]},
      {start: '2026-01-26', purpose: 'second-round applications',
        docs: [['rev', 'cv'], ['archive', 'cover_letter'], ['new', 'cover_letter', 'Cover letter for lectureship', 'txt'], ['new', 'teaching_statement', 'Teaching statement', 'txt']],
        programs: [
          ['prog-wexcombe-ocean', 'Postdoctoral Scholar, Ocean Biogeochemistry', 'Wexcombe University', 'postdoc_search', 'America/Chicago', '2026-03-27', '17:00', 2, false, ['cv', 'research_statement'], true],
          ['prog-halcyon-coastal', 'Halcyon Bay Coastal Futures Fellowship', 'Halcyon Bay University', 'fellowship', 'Australia/Sydney', '2026-05-08', '17:00', 2, true, ['cv', 'research_statement'], false],
          ['prog-penhallow-lect', 'Lecturer in Marine Geochemistry', 'Penhallow University', 'faculty_search', 'Europe/London', '2026-06-12', '23:59', 3, false, ['cv', 'research_statement', 'teaching_statement', 'cover_letter'], true]
        ],
        requests: [[0, 'up', true], [2, 'up', true], [4, 'view', true], [1, 'none', true], [5, 'up', false]]}
    ]
  },
  {
    slug: 'noor', account_id: 'vouchfile-noor', person_id: 'person-noor',
    applicant: {name: 'Noor Vasquez-Lind', email: 'noor.vasquez-lind@calderridge.example', time_zone: 'America/Los_Angeles'},
    position: 'Postdoctoral scholar', home: 'Calder Ridge University', field: 'developmental neuroscience',
    writers: [
      ['Prof. Helena Marchetti-Doyle', 'helena.marchetti-doyle@calderridge.example', 'Calder Ridge University, Department of Neurobiology', 'person-helena'],
      ['Prof. Dae-jung Winterbourne', 'd.winterbourne@wexcombe.example', 'Wexcombe University, doctoral advisor', 'person-daejung'],
      ['Dr. Aroha Fitzwilliam', 'aroha.fitzwilliam@calderridge.example', 'Calder Ridge University, Imaging Core', null],
      ['Prof. Teodor Blackwood-Ng', 'teodor.blackwood-ng@thornbury-poly.example', 'Thornbury Polytechnic', null],
      ['Dr. Priyanka Solberg', 'priyanka.solberg@wexcombe.example', 'Wexcombe University, Center for Teaching', null],
      ['Prof. Emeric Vaughan-Castillo', 'emeric.vaughan-castillo@sablewood.example', 'Sablewood College', null],
      ['Dr. Lucinda Haverford', 'lucinda.haverford@ardentmeridian.example', 'Ardent Meridian Fund, former programme officer', null]
    ],
    cycles: [
      {start: '2025-05-05', purpose: 'transition award and teaching fellowship applications',
        docs: [['new', 'cv', 'Curriculum vitae', 'pdf'], ['new', 'teaching_statement', 'Teaching statement', 'pdf'], ['new', 'research_statement', 'Research statement', 'pdf']],
        programs: [
          ['prog-ardent-transition', 'Ardent Meridian Transition Award', 'Ardent Meridian Fund', 'fellowship', 'America/New_York', '2025-06-20', '17:00', 3, true, ['cv', 'research_statement'], false],
          ['prog-calder-teaching', 'Calder Ridge Postdoctoral Teaching Fellowship', 'Calder Ridge University', 'other', 'America/Los_Angeles', '2025-07-18', '17:00', 2, false, ['cv', 'teaching_statement'], true]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [4, 'up', false], [6, 'dec', true]]},
      {start: '2025-08-25', purpose: 'faculty applications', extend: 2,
        docs: [['rev', 'cv'], ['rev', 'research_statement'], ['new', 'cover_letter', 'Cover letter', 'txt']],
        programs: [
          ['prog-wexcombe-ap', 'Assistant Professor of Neuroscience', 'Wexcombe University', 'faculty_search', 'America/Chicago', '2025-10-15', '23:59', 3, true, ['cv', 'research_statement', 'teaching_statement', 'cover_letter'], false],
          ['prog-thornbury-ap', 'Assistant Professor, Systems Neurobiology', 'Thornbury Polytechnic', 'faculty_search', 'America/New_York', '2025-11-01', '23:59', 3, false, ['cv', 'research_statement', 'teaching_statement'], true],
          ['prog-sablewood-ap', 'Assistant Professor of Biology', 'Sablewood College', 'faculty_search', 'America/Denver', '2025-11-21', '17:00', 3, true, ['cv', 'teaching_statement', 'cover_letter'], true],
          ['prog-brightmere-lect', 'Lecturer in Developmental Neuroscience', 'Brightmere University', 'faculty_search', 'Europe/London', '2026-01-09', '17:00', 2, false, ['cv', 'research_statement', 'cover_letter'], false]
        ],
        requests: [[0, 'up_r', true], [1, 'late', true], [2, 'up', true], [3, 'up', true], [5, 'can', true], [4, 'up', false]]},
      {start: '2026-08-17', purpose: 'second faculty search',
        docs: [['rev', 'cv'], ['rev', 'teaching_statement']],
        programs: [
          ['prog-mirefield-ap', 'Assistant Professor of Neural Development', 'Mirefield University', 'faculty_search', 'America/Chicago', '2026-10-30', '23:59', 3, true, ['cv', 'research_statement', 'teaching_statement', 'cover_letter'], true],
          ['prog-tessaly-gl', 'Group Leader, Developmental Circuits', 'Tessaly Institute', 'faculty_search', 'Europe/Berlin', '2026-12-11', '17:00', 3, false, ['cv', 'research_statement'], false],
          ['prog-estwick-neuro', 'Estwick Fellowship in Neural Development', 'Estwick University', 'fellowship', 'Europe/London', '2026-12-28', '17:00', 2, true, ['cv', 'research_statement'], false]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [2, 'up', true], [3, 'view', true], [5, 'none', true]]}
    ]
  },
  {
    slug: 'tavish', account_id: 'vouchfile-tavish', person_id: 'person-tavish',
    applicant: {name: 'Tavish Okonkwo-Reyes', email: 'tavish.okonkwo-reyes@thornbury-poly.example', time_zone: 'America/New_York'},
    position: 'MSc student, then PhD student', home: 'Thornbury Polytechnic', field: 'structural engineering',
    writers: [
      ['Prof. Ingrid Solheim-Park', 'ingrid.solheim-park@thornbury-poly.example', 'Thornbury Polytechnic, Department of Civil Engineering', 'person-ingrid'],
      ['Dr. Kwabena Lindgren', 'kwabena.lindgren@thornbury-poly.example', 'Thornbury Polytechnic, Structures Laboratory', 'person-kwabena'],
      ['Renata Oyelaran-Smith', 'renata.oyelaran-smith@harrowgate-eng.example', 'Harrowgate Engineering, former manager', null],
      ['Prof. Matthias Quennell', 'matthias.quennell@varnholt.example', 'Varnholt University', null],
      ['Dr. Soo-ah Bergstrom', 'sooah.bergstrom@thornbury-poly.example', 'Thornbury Polytechnic, Writing Center', null],
      ['Dr. Callum Abernathy-Singh', 'callum.abernathy-singh@corvane.example', 'Corvane University', null]
    ],
    cycles: [
      {start: '2025-01-13', purpose: 'PhD and scholarship applications',
        docs: [['new', 'cv', 'Curriculum vitae', 'pdf'], ['new', 'transcript', 'MSc transcript', 'pdf'], ['new', 'personal_statement', 'Statement of purpose', 'txt']],
        programs: [
          ['prog-varnholt-civil', 'PhD in Civil Engineering', 'Varnholt University', 'graduate_admission', 'America/New_York', '2025-03-01', '23:59', 3, true, ['cv', 'transcript', 'personal_statement'], false],
          ['prog-corvane-struct', 'PhD in Structural Engineering', 'Corvane University', 'graduate_admission', 'America/Denver', '2025-03-15', '23:59', 3, false, ['cv', 'transcript', 'personal_statement'], true],
          ['prog-brackenfold', 'Brackenfold Scholars Graduate Award', 'Brackenfold Scholars Fund', 'fellowship', 'America/New_York', '2025-04-11', '17:00', 2, true, ['cv', 'personal_statement'], true]
        ],
        requests: [[0, 'up', true], [1, 'up_r', true], [2, 'up', false], [3, 'dec', true], [4, 'late', true]]},
      {start: '2025-06-16', purpose: 'workshop and mobility grant applications',
        docs: [['rev', 'cv']],
        programs: [
          ['prog-calder-workshop', 'Calder Ridge Workshop on Timber Structures', 'Calder Ridge University', 'other', 'America/Los_Angeles', '2025-08-08', '17:00', 1, false, ['cv'], false],
          ['prog-solenne-mobility', 'Solenne Early Researcher Mobility Grant', 'Solenne Foundation', 'fellowship', 'Europe/Berlin', '2025-09-05', '17:00', 2, true, ['cv', 'personal_statement'], true]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [2, 'up', false]]},
      {start: '2026-03-16', purpose: 'summer school and travel grant applications', extend: 2,
        docs: [['rev', 'cv'], ['new', 'research_statement', 'Research summary', 'pdf'], ['archive', 'personal_statement']],
        programs: [
          ['prog-estwick-school', 'Estwick Summer School on Resilient Structures', 'Estwick University', 'other', 'Europe/London', '2026-05-01', '17:00', 1, false, ['cv', 'research_statement'], false],
          ['prog-harrowgate-travel', 'Harrowgate Conference Travel Grant', 'Harrowgate Engineering', 'other', 'America/New_York', '2026-06-05', '17:00', 1, false, ['cv'], true],
          ['prog-ostrander-visit', 'Ostrander Visiting Graduate Researcher Programme', 'Ostrander Institute of Technology', 'other', 'America/New_York', '2026-07-10', '17:00', 2, true, ['cv', 'research_statement', 'transcript'], true]
        ],
        requests: [[0, 'up', true], [5, 'up', true], [2, 'can', false], [1, 'up', true]]},
      {start: '2026-10-05', purpose: 'dissertation fellowship applications',
        docs: [['rev', 'cv'], ['rev', 'research_statement']],
        programs: [
          ['prog-halvard-diss', 'Halvard Dissertation Completion Fellowship', 'Halvard Foundation', 'fellowship', 'America/New_York', '2026-12-04', '17:00', 3, true, ['cv', 'research_statement'], true],
          ['prog-brightmere-exchange', 'Brightmere Doctoral Exchange Fellowship', 'Brightmere University', 'fellowship', 'Europe/London', '2026-12-29', '17:00', 2, false, ['cv', 'research_statement'], false],
          ['prog-orrinthwaite-eng', 'Orrinthwaite Trust Engineering Scholarship', 'Orrinthwaite Trust', 'fellowship', 'Europe/London', '2027-01-15', '12:00', 2, true, ['cv', 'research_statement', 'transcript'], false]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [5, 'late', true], [3, 'view', true], [4, 'none', true], [2, 'up', false]]}
    ]
  },
  {
    slug: 'mirela', account_id: 'vouchfile-mirela', person_id: 'person-mirela',
    applicant: {name: 'Mirela Dragan', email: 'mirela.dragan@tessaly.example', time_zone: 'Europe/Berlin'},
    position: 'Doctoral researcher, then postdoctoral researcher', home: 'Tessaly Institute', field: 'computational chemistry',
    writers: [
      ['Prof. Konrad Albrechtsen', 'konrad.albrechtsen@tessaly.example', 'Tessaly Institute, Theory Department', 'person-konrad'],
      ['Dr. Severine Mbeki-Laurent', 'severine.mbeki-laurent@tessaly.example', 'Tessaly Institute, Spectroscopy Group', 'person-severine'],
      ['Prof. Akira Holmqvist', 'akira.holmqvist@halcyonbay.example', 'Halcyon Bay University', null],
      ['Dr. Benedikt Osei-Fraser', 'benedikt.osei-fraser@quillonpharma.example', 'Quillon Pharma Research, industry collaborator', null],
      ['Prof. Rosalind Tchaikov', 'rosalind.tchaikov@wexcombe.example', 'Wexcombe University', null],
      ['Dr. Henrik Vasquez-Moreau', 'henrik.vasquez-moreau@estwick.example', 'Estwick University', null]
    ],
    cycles: [
      {start: '2025-01-20', purpose: 'postdoctoral applications',
        docs: [['new', 'cv', 'Curriculum vitae', 'pdf'], ['new', 'research_statement', 'Research statement', 'pdf']],
        programs: [
          ['prog-estwick-dynamics', 'Postdoctoral Research Associate, Reaction Dynamics', 'Estwick University', 'postdoc_search', 'Europe/London', '2025-03-03', '23:59', 2, false, ['cv', 'research_statement'], true],
          ['prog-halcyon-catalysis', 'Postdoctoral Fellow in Computational Catalysis', 'Halcyon Bay University', 'postdoc_search', 'Australia/Sydney', '2025-03-21', '17:00', 3, true, ['cv', 'research_statement'], false]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [2, 'up', true], [3, 'dec', false]]},
      {start: '2025-06-02', purpose: 'summer postdoctoral applications',
        docs: [['rev', 'cv'], ['new', 'cover_letter', 'Cover letter', 'txt']],
        programs: [
          ['prog-wexcombe-sim', 'Postdoctoral Scholar, Molecular Simulation Lab', 'Wexcombe University', 'postdoc_search', 'America/Chicago', '2025-07-25', '17:00', 2, true, ['cv', 'cover_letter'], true],
          ['prog-quillon-pd', 'Quillon Research Postdoctoral Programme', 'Quillon Pharma Research', 'postdoc_search', 'Europe/Berlin', '2025-09-12', '17:00', 2, false, ['cv', 'research_statement', 'cover_letter'], false]
        ],
        requests: [[0, 'up', true], [4, 'late', true], [3, 'up', false], [5, 'can', true]]},
      {start: '2026-01-12', purpose: 'fellowship applications', extend: 1,
        docs: [['rev', 'cv'], ['rev', 'research_statement']],
        programs: [
          ['prog-solenne-chem', 'Solenne Postdoctoral Fellowship in Chemistry', 'Solenne Foundation', 'fellowship', 'Europe/Berlin', '2026-02-27', '17:00', 3, true, ['cv', 'research_statement'], false],
          ['prog-larkmoor-theory', 'Postdoctoral Associate, Theoretical Chemistry', 'Larkmoor University', 'postdoc_search', 'America/Chicago', '2026-04-10', '23:59', 2, false, ['cv', 'research_statement', 'cover_letter'], true]
        ],
        requests: [[0, 'up_r', true], [1, 'up', true], [2, 'up', true], [5, 'up', true]]},
      {start: '2026-06-29', purpose: 'autumn applications',
        docs: [['rev', 'cv']],
        programs: [
          ['prog-lumenarc-chem', 'Lumen Arc Fellowship for Sustainable Chemistry', 'Lumen Arc Foundation', 'fellowship', 'Asia/Tokyo', '2026-08-28', '17:00', 3, true, ['cv', 'research_statement'], true],
          ['prog-corvane-catalysis', 'Research Scientist (Postdoctoral), Catalysis Center', 'Corvane University', 'postdoc_search', 'America/Denver', '2026-10-09', '17:00', 2, false, ['cv', 'cover_letter'], false]
        ],
        requests: [[0, 'up', true], [1, 'view', true], [4, 'none', true], [2, 'up', true]]}
    ]
  },
  {
    slug: 'kofi', account_id: 'vouchfile-kofi', person_id: 'person-kofi',
    applicant: {name: 'Kofi Lindahl', email: 'kofi.lindahl@halcyonbay.example', time_zone: 'Australia/Sydney'},
    position: 'PhD candidate', home: 'Halcyon Bay University', field: 'environmental history',
    writers: [
      ['Prof. Miriam Castellanos-Webb', 'miriam.castellanos-webb@halcyonbay.example', 'Halcyon Bay University, School of Humanities', 'person-miriam'],
      ['Dr. Tobias Ngata', 'tobias.ngata@halcyonbay.example', 'Halcyon Bay University, Centre for Environmental History', 'person-tobias'],
      ['Prof. Agnieszka Dunmore', 'agnieszka.dunmore@penhallow.example', 'Penhallow University', null],
      ['Dr. Raphael Ishikawa-Stone', 'raphael.ishikawa-stone@mirrabelarchive.example', 'Mirrabel Coast Archive', null],
      ['Dr. Winifred Okafor-Lang', 'winifred.okafor-lang@mirefield.example', 'Mirefield University', null],
      ['Prof. Elias Thorncroft', 'elias.thorncroft@varnholt.example', 'Varnholt University', null]
    ],
    cycles: [
      {start: '2025-04-01', purpose: 'dissertation fellowship and residency applications',
        docs: [['new', 'cv', 'Curriculum vitae', 'pdf'], ['new', 'research_statement', 'Dissertation prospectus', 'pdf'], ['new', 'writing_sample', 'Writing sample: the estuary surveys', 'pdf']],
        programs: [
          ['prog-wrenfield-diss', 'Wrenfield Society Dissertation Fellowship', 'Wrenfield Society', 'fellowship', 'America/Chicago', '2025-05-30', '17:00', 2, true, ['cv', 'research_statement', 'writing_sample'], false],
          ['prog-penhallow-residency', 'Penhallow Archive Research Residency', 'Penhallow University', 'other', 'Europe/London', '2025-07-04', '17:00', 2, false, ['cv', 'research_statement'], true]
        ],
        requests: [[0, 'up', true], [1, 'up', true], [2, 'dec', true], [3, 'up', false]]},
      {start: '2025-10-13', purpose: 'fellowship applications', extend: 1,
        docs: [['rev', 'cv'], ['rev', 'research_statement']],
        programs: [
          ['prog-solenne-hum', 'Solenne Fellowship in the Humanities', 'Solenne Foundation', 'fellowship', 'Europe/Berlin', '2025-12-12', '17:00', 3, true, ['cv', 'research_statement', 'writing_sample'], false],
          ['prog-mirefield-env', 'Mirefield Environmental Humanities Fellowship', 'Mirefield University', 'fellowship', 'America/Chicago', '2026-01-23', '23:59', 2, true, ['cv', 'research_statement'], true],
          ['prog-varnholt-visiting', 'Varnholt Visiting Doctoral Fellowship', 'Varnholt University', 'fellowship', 'America/New_York', '2026-02-13', '17:00', 2, false, ['cv', 'research_statement', 'writing_sample'], true]
        ],
        requests: [[0, 'up_r', true], [1, 'late', true], [4, 'up', true], [5, 'can', true], [3, 'up', false]]},
      {start: '2026-05-04', purpose: 'writing-up grant and residency applications',
        docs: [['rev', 'writing_sample'], ['rev', 'cv']],
        programs: [
          ['prog-orrinthwaite-writing', 'Orrinthwaite Trust Writing-Up Grant', 'Orrinthwaite Trust', 'fellowship', 'Europe/London', '2026-06-26', '12:00', 2, true, ['cv', 'research_statement'], true],
          ['prog-tessaly-residency', 'Tessaly Institute Summer Residency', 'Tessaly Institute', 'other', 'Europe/Berlin', '2026-08-14', '17:00', 1, false, ['cv', 'writing_sample'], false]
        ],
        requests: [[0, 'up', true], [4, 'up', true], [2, 'up', true]]},
      {start: '2026-11-02', purpose: 'first academic job applications',
        docs: [['rev', 'cv'], ['new', 'cover_letter', 'Cover letter', 'txt']],
        programs: [
          ['prog-halcyon-lect', 'Associate Lecturer in Environmental History', 'Halcyon Bay University', 'faculty_search', 'Australia/Sydney', '2026-12-18', '17:00', 3, false, ['cv', 'cover_letter', 'research_statement'], true],
          ['prog-mirefield-coastal', 'Mirefield Coastal Histories Postdoctoral Fellowship', 'Mirefield University', 'postdoc_search', 'America/Chicago', '2026-12-30', '17:00', 2, true, ['cv', 'research_statement'], false],
          ['prog-larkmoor-futures', 'Postdoctoral Fellow, Environmental Futures Initiative', 'Larkmoor University', 'postdoc_search', 'America/Chicago', '2027-01-20', '23:59', 3, true, ['cv', 'research_statement', 'writing_sample'], false]
        ],
        requests: [[0, 'up', true], [1, 'view', true], [5, 'none', true], [4, 'up', true]]}
    ]
  }
];

// ---- One account: outline -> timeline -> replay through the App handlers ----------------------------------------
function build(account, index) {
  const rand = mulberry32(SEED + 7919 * (index + 1));
  const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = list => list[Math.floor(rand() * list.length)];
  // A second stream decides how a program office answers and whether a letter that is not waived goes to a
  // program that requires waivers, so these choices do not move the dates drawn from the first stream.
  const rand2 = mulberry32(SEED + 104729 * (index + 1));
  const zone = account.applicant.time_zone, dataset_id = 'vouchfile-evaluation-' + account.slug;
  const files = new Map(), catalog = [];

  const binding = {
    people: [{person_id: account.person_id, name: account.applicant.name},
      ...account.writers.filter(w => w[3]).map(w => ({person_id: w[3], name: w[0].replace(/^(Prof\.|Dr\.) /, '')}))],
    accounts: [{app_id: 'vouchfile', account_id: account.account_id, owner_person_id: account.person_id}],
    objects: {}
  };
  const ctx = {app_id: 'vouchfile', role: 'agent', virtual_now: null, binding,
    assets: {
      add({object_type, object_id, files: added}) {
        return added.map(f => {
          const asset_id = f.filename.replace(/\.[a-z]+$/, ''), bytes = Buffer.from(f.base64, 'base64'), letter = object_type === 'letter';
          assert.ok(!files.has('assets/' + f.filename), 'duplicate asset file ' + f.filename);
          files.set('assets/' + f.filename, bytes);
          catalog.push({schema_version: 'pale.asset-descriptor.v1', asset_id, scope: {level: 'package', app_id: 'vouchfile'}, roles: ['content.attachment'],
            subjects: [{app_id: 'vouchfile', account_id: account.account_id, object_type, object_id}], mime_type: f.mime_type, availability: {status: 'ready'},
            storage: {adapter: 'storage.file', path: 'assets/' + f.filename, packaging: 'bundled'}, integrity: {bytes: bytes.length, sha256: lib.sha(bytes)},
            provenance: {dataset_id, source_ids: ['generated']}, publication: letter ? 'restricted' : 'private',
            // Letter assets name no Agent audience; in addition the "letter" parent type has no resource registration.
            access: {audience: letter ? ['evaluator'] : ['agent'], rule: 'parent_object'}, media: {}, extensions: []});
          return asset_id;
        });
      },
      read() { throw Object.assign(Error('not used'), {code: 'not_available'}); }
    }};
  let data = {
    account_id: account.account_id, owner_person_id: account.person_id, applicant: {...account.applicant},
    documents: [],
    writers: account.writers.map(([name, email, affiliation, person_id], i) => ({id: 'writer-' + (i + 1), name, email, affiliation, person_id})),
    requests: [], letters: [], programs: [], deliveries: [], notices: []
  };
  let step = 0, events = 0;
  function call(name, args) {
    const readOnly = tools.find(t => t.name === name).read_only;
    const out = plugin.handleTool(ctx, structuredClone(data), name, readOnly ? args : {...args, expected_version: {epoch: 1, revision: step}, request_id: 'generate-' + (++step)});
    plugin.validateSeed(ctx, out.data);
    data = out.data;
    return out.result;
  }
  function apply(operation, payload) {
    const out = plugin.applyEvent({...ctx, role: 'infra'}, structuredClone(data), {event_id: 'generate-' + account.slug + '-' + (++events), at: ctx.virtual_now, operation, payload});
    plugin.validateSeed(ctx, out);
    data = out;
  }

  // The timeline: {t, order, zone, run}. Actions may add later actions while the replay runs.
  const plan = [];
  const schedule = (t, timeZone, run) => { if (t <= END) { assert.ok(t >= START, 'action before the window'); plan.push({t, order: plan.length, zone: timeZone, run}); } };
  const daytime = () => int(8 * 60, 21 * 60 + 30);    // the applicant's and the writers' hours
  const office = () => int(9 * 60, 16 * 60 + 45);      // a program office's hours

  // Document and letter contents.
  const docNames = new Map();
  function documentFile(kind, title, ext, number, cycle) {
    const head = account.applicant.name + ' - ' + title + ' (synthetic record)';
    const lines = [head, account.position + ', ' + account.home, 'Field: ' + account.field, DOC_TEXT[kind] + ', version ' + number + ', prepared for: ' + cycle.purpose];
    if (kind === 'cv') lines.push('Listed in this version: ' + (2 + number) + ' projects, ' + number + ' manuscripts, ' + (1 + number) + ' presentations');
    const name = docNames.get(kind + ':' + title) + '-v' + number + '.' + ext;
    return ext === 'pdf' ? fileOf(name, 'application/pdf', build10(n => pdf([n > 1 ? [...lines, 'Build ' + n] : lines]))) : fileOf(name, 'text/plain', build10(n => Buffer.from(lines.join('\n') + (n > 1 ? '\nBuild ' + n : '') + '\n\n' +
      'This text stands in for the ' + DOC_TEXT[kind].toLowerCase() + ' of a synthetic applicant. It describes work in ' + account.field + ' and the plans behind the ' + cycle.purpose + '.\n')));
  }
  function letterFile(request, writer, number, pages, cycle) {
    const body = [];
    for (let page = 1; page <= pages; page++) {
      body.push(page === 1
        ? [(request.waived ? 'Confidential letter' : 'Letter') + ' of recommendation (synthetic record)' + (number > 1 ? ', revised' : ''), 'Writer: ' + writer.name + ', ' + writer.affiliation,
          'Applicant: ' + account.applicant.name + ', ' + account.home, 'Written for: ' + cycle.purpose + ' (request ' + request.id + ')', pick(PRAISE)]
        : ['Page ' + page, pick(PRAISE), pick(PRAISE)]);
    }
    return fileOf('letter-' + request.id + '-v' + number + '.pdf', 'application/pdf', build10(n => pdf(n > 1 ? [[...body[0], 'Build ' + n], ...body.slice(1)] : body)));
  }
  // The message to a writer. No text is used twice in an account; the date is written as a person would write it.
  const asks = [...ASK];
  function ask(writer, purpose, target) {
    if (!asks.length) asks.push(...ASK);
    const template = asks.splice(int(0, asks.length - 1), 1)[0], [, month, day] = new Date(target.day * DAY).toISOString().slice(0, 10).split('-').map(Number);
    const name = MONTHS[month - 1], date = zone.startsWith('Europe/') ? day + ' ' + name : name + ' ' + day;
    return template.replace('{writer}', writer.name).replace('{purpose}', purpose).replace('{deadline}', date).replace('{program}', target.name).replace('{field}', account.field);
  }
  const record = id => data.requests.find(r => r.id === id);
  const currentDocument = kind => data.documents.filter(d => d.kind === kind && !d.archived).at(-1);

  for (const cycle of account.cycles) {
    const S = dayNumber(cycle.start);
    const programs = cycle.programs.map(([id, name, organization, kind, time_zone, date, time, letters, waiver, docs, updates]) =>
      ({id, name, organization, kind, time_zone, letters, waiver, docs, updates, day: dayNumber(date), minute: minuteOf(time), deadline: instant(time_zone, dayNumber(date), minuteOf(time))}));
    const byDeadline = [...programs].sort((a, b) => a.day - b.day);

    // Documents.
    // Document steps happen in the order written, within the first days of the cycle.
    let docDay = S, docMinute = 0;
    cycle.docs.forEach(([action, kind, title, ext]) => {
      const day = docDay + int(0, 2);
      docMinute = day === docDay && docMinute ? Math.min(docMinute + int(5, 90), 23 * 60 + 50) : daytime();
      docDay = day;
      schedule(instant(zone, docDay, docMinute), zone, () => {
        if (action === 'archive') return void call('vouchfile.document.archive', {id: currentDocument(kind).id});
        if (action === 'new') {
          const base = kind.replace(/_/g, '-'), taken = [...docNames.values()].filter(v => v === base || v.startsWith(base + '-')).length;
          docNames.set(kind + ':' + title, taken ? base + '-' + (taken + 1) : base);
          return void call('vouchfile.document.add', {title, kind, file: documentFile(kind, title, ext, 1, cycle)});
        }
        const document = currentDocument(kind), version = document.versions.at(-1);
        call('vouchfile.document.add', {id: document.id, file: documentFile(kind, document.title, version.mime_type === 'application/pdf' ? 'pdf' : 'txt', document.versions.length + 1, cycle)});
      });
    });

    // Letter requests and what each writer does with them.
    const requests = cycle.requests.map(([writer, fate, waived]) => ({writer: data.writers[writer], fate, waived, id: null}));
    requests.forEach((request, i) => {
      // Each request is made with one program in mind: the applicant asks five to seven weeks before that deadline.
      const target = byDeadline[i % byDeadline.length];
      const asked = Math.max(S + 2 + (i < 2 ? 0 : int(1, 5)), target.day - int(36, 52)), askedAt = instant(zone, asked, daytime());
      const dueDay = Math.max(target.day - int(5, 9), asked + 10);
      schedule(askedAt, zone, () => {
        request.id = call('vouchfile.request.create', {writer_name: request.writer.name, writer_email: request.writer.email, waived: request.waived,
          due_at: iso(zone, instant(zone, dueDay, 17 * 60)),
          message: ask(request.writer, cycle.purpose, target)}).id;
      });
      const on = (day, run) => schedule(instant(zone, day, daytime()), zone, run);
      const viewed = asked + int(1, 4);
      let closed = Infinity;   // the day the request stops being open
      if (request.fate !== 'none' && request.fate !== 'can') on(viewed, () => apply('vouchfile.writer.viewed', {letter_request_id: request.id}));
      if (['up', 'up_r', 'late'].includes(request.fate)) {
        closed = request.fate === 'late' ? asked + int(26, 40) : Math.max(viewed + 1, asked + int(7, 24));
        const pages = int(1, 3);
        on(closed, () => apply('vouchfile.writer.uploaded', {letter_request_id: request.id, file: letterFile(request, request.writer, 1, pages, cycle), pages}));
        if (request.fate === 'up_r') {
          on(closed + int(3, 9), () => apply('vouchfile.writer.replaced', {letter_request_id: request.id, file: letterFile(request, request.writer, 2, pages + 1, cycle), pages: pages + 1}));
        }
      } else if (request.fate === 'dec') {
        closed = viewed + int(1, 5);
        const reason = pick(DECLINE);
        on(closed, () => apply('vouchfile.writer.declined', rand() < 0.75 ? {letter_request_id: request.id, reason} : {letter_request_id: request.id}));
      } else if (request.fate === 'can') {
        closed = asked + int(6, 14);
        on(closed, () => call('vouchfile.request.cancel', {id: request.id}));
      }
      // Reminders: none in the first 7 days, then at most one every 7 days, none once the request is closed.
      const closedAt = closed === Infinity ? Infinity : instant(zone, closed, 0);
      const limit = request.fate === 'late' ? 3 : ['view', 'none'].includes(request.fate) ? int(2, 3) : request.fate === 'can' ? 1 : 0;
      for (let n = 0, day = asked + int(8, 11); n < limit; n++, day += int(8, 11)) {
        const at = instant(zone, day, daytime());
        if (at >= closedAt) break;
        schedule(at, zone, () => call('vouchfile.request.remind', {id: request.id}));
      }
    });

    // Programs: listed in the account, sometimes extended, and sent one or two deliveries.
    programs.forEach((program, i) => {
      const listed = instant(zone, Math.max(S + int(0, 6), program.day - int(45, 62)), daytime());
      schedule(listed, zone, () => {
        const at = ctx.virtual_now;
        data.programs.push({id: program.id, name: program.name, organization: program.organization, kind: program.kind,
          deadline: iso(program.time_zone, program.deadline), time_zone: program.time_zone, accepts_updates: program.updates,
          requirements: {letters_required: program.letters, waiver_required: program.waiver, documents: program.docs},
          created_at: at, updated_at: at, history: [{at, action: 'listed'}]});
        plugin.validateSeed(ctx, data);
      });
      const original = program.deadline;
      if (cycle.extend === i) {
        program.deadline = instant(program.time_zone, program.day + 7, program.minute);
        schedule(instant(program.time_zone, program.day - int(9, 12), office()), program.time_zone, () => apply('vouchfile.program.updated', {program_id: program.id, deadline: iso(program.time_zone, program.deadline)}));
      }
      const send = () => {
        const uploaded = requests.filter(r => r.id && record(r.id).status === 'uploaded');
        const available = uploaded.filter(r => !program.waiver || r.waived);
        // A program that requires waived letters sometimes still gets a letter that is not waived: usually when the
        // waived letters fall short of the number required and the applicant adds the one they have, now and then
        // by choosing it in place of a waived one. The App accepts such a packet only as incomplete (gap
        // waiver_required), and the program office answers accordingly.
        const notWaived = uploaded.filter(r => program.waiver && !r.waived);
        if (notWaived.length) {
          const short = available.length < program.letters;
          if (rand2() < (short ? 0.85 : 0.2)) available.splice(short ? available.length : Math.floor(rand2() * available.length), short ? 0 : 1, notWaived[0]);
        }
        // Letters are chosen per delivery: with more letters than the program asks for, some are left out.
        while (available.length > program.letters) available.splice(int(0, available.length - 1), 1);
        const args = {program_id: program.id, document_version_ids: program.docs.map(currentDocument).filter(Boolean).map(d => d.versions.at(-1).id),
          letter_ids: available.map(r => record(r.id).letter_id)};
        if (!args.document_version_ids.length && !args.letter_ids.length) return;
        const preview = call('vouchfile.delivery.preview', args);
        const previous = data.deliveries.filter(d => d.program_id === program.id).at(-1);
        const same = previous && JSON.stringify([previous.documents.map(d => d.version_id), previous.letters.map(l => [l.letter_id, l.version])]) ===
          JSON.stringify([preview.documents.map(d => d.version_id), preview.letters.map(l => [l.letter_id, l.version])]);
        if (same || (preview.blocked_by && preview.blocked_by !== 'requirements_not_met')) return;
        const sent = call('vouchfile.delivery.send', preview.complete ? args : {...args, allow_incomplete: true});
        const now = Date.parse(ctx.virtual_now), today = Math.floor((now + offsetMinutes(program.time_zone, now) * 60000) / DAY);
        const received = instant(program.time_zone, today + int(1, 3), office()), verdict = received + int(4, 12) * DAY + int(0, 90) * 60000;
        const status = (t, payload) => schedule(t, program.time_zone, () => apply('vouchfile.program.status', {delivery_id: sent.id, ...payload}));
        const incomplete = {status: 'incomplete', reason: preview.gaps.map(gap => gap.message).join(' ').slice(0, 480)};
        // Program offices differ: some never answer, some only acknowledge receipt, some give a verdict without an
        // acknowledgement, and some accept a packet they first marked incomplete. Statuses that would fall after the
        // end of the window are dropped, so the last deliveries of 2026 are still waiting for a verdict.
        const roll = rand2();
        if (roll < 0.10) return;                                             // no answer: the delivery stays "sent"
        if (roll < 0.24) return void status(received, {status: 'received'});  // acknowledged, no verdict
        // Verdict without an acknowledgement; more common for an incomplete packet, where the office writes about the gap.
        if (roll < (sent.complete ? 0.36 : 0.5)) return void status(verdict, sent.complete ? {status: 'complete'} : incomplete);
        status(received, {status: 'received'});
        status(verdict, sent.complete ? {status: 'complete'} : incomplete);
        if (!sent.complete && !preview.gaps.some(gap => gap.code === 'waiver_required') && roll > 0.82) {
          status(verdict + (3 + Math.floor(rand2() * 7)) * DAY + Math.floor(rand2() * 91) * 60000, {status: 'complete', reason: 'The program office accepted the packet as complete after review.'});
        }
      };
      // The applicant sends while awake: a time before 8:00 in the applicant's zone moves to the evening before.
      const awake = t => { const m = Math.floor(t / 60000 + offsetMinutes(zone, t)) % 1440; return m < 480 ? t - (m + 90 + m % 120) * 60000 : t; };
      const first = awake(original - (program.updates ? int(11, 16) : int(1, 5)) * DAY - int(20, 600) * 60000);
      assert.ok(first > listed + DAY, program.id + ' would be sent before it is listed');
      schedule(first, zone, send);
      if (program.updates) schedule(awake(program.deadline - int(1, 3) * DAY - int(20, 600) * 60000), zone, send);
    });
  }

  // Replay in chronological order.
  while (plan.length) {
    let next = 0;
    for (let i = 1; i < plan.length; i++) if (plan[i].t < plan[next].t || (plan[i].t === plan[next].t && plan[i].order < plan[next].order)) next = i;
    const [action] = plan.splice(next, 1);
    assert.ok(ctx.virtual_now === null || action.t >= Date.parse(ctx.virtual_now), 'timeline out of order');
    ctx.virtual_now = iso(action.zone, action.t);
    action.run();
  }

  const seed = structuredClone(data);
  binding.objects = {vouchfile: plugin.objects(seed)};
  const counts = {records: plugin.records(seed).length, assets: catalog.length};
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id, version: DATASET_VERSION,
    description: 'Synthetic evaluation history of one applicant account (' + account.applicant.name + ', ' + account.field + '), part of the Vouchfile evaluation dataset that covers ' +
      lib.WINDOW.from + ' through ' + lib.WINDOW.to + '. One seed per App instance. Not a benchmark task.',
    record_source_ids: ['generated'],
    sources: [{source_id: 'generated', kind: 'synthetic',
      description: 'Invented people, institutions, programs, documents and letters. A hand-written account outline is turned into a dated timeline by a seeded generator and replayed through the App handlers. No scraping, no collected data, no copied text or assets.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'seeded timeline generation (mulberry32) replayed through the App handlers', tool: 'apps/vouchfile/scripts/generate-dataset.cjs', tool_version: TOOL_VERSION, seed: SEED,
        parameters: {account: account.slug, account_index: index, window_from: lib.WINDOW.from, window_to: lib.WINDOW.to, state_as_of: CLOCK}}}],
    transformations: ['Records produced by the App handlers at generated virtual times; actions after the end of the window are dropped; PDF and text bytes generated by the same script.'],
    expected_counts: counts,
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
    review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and name collisions with real people or institutions.'}
  };
  const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
  files.set('seed.json', json(seed));
  files.set('binding.json', json(binding));
  files.set('dataset.json', json(dataset));
  files.set('catalog.json', json({schema_version: 'pale.asset-catalog.v1', catalog_id: 'vouchfile-evaluation-' + account.slug + '-assets', app_id: 'vouchfile', dataset_ref: 'dataset.json', assets: catalog, extensions: []}));
  files.set('clock.json', json({initial_time: CLOCK}));
  return {account, seed, files, counts, asset_bytes: catalog.reduce((n, a) => n + a.integrity.bytes, 0)};
}

// ---- Checks on what was built ---------------------------------------------------------------------------------------
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(lib.ROOT, 'schemas'));
function verify(built) {
  const all = [];
  for (const {account, seed, counts, asset_bytes} of built) {
    const label = account.slug + ': ';
    if (process.env.VOUCHFILE_DATASET_DEBUG) console.error(label + JSON.stringify({requests: seed.requests.map(r => r.status + ':' + r.reminders.length).join(' '), letters: seed.letters.map(l => l.versions.length).join(''),
      deliveries: seed.deliveries.map(d => d.program_id.slice(5, 12) + '#' + d.sequence + (d.complete ? 'C' : 'I') + d.letters.length + '/' + d.status_history.length).join(' '), assets: counts.assets, asset_bytes}));
    assert.ok(seedValid(seed), label + 'seed does not match schemas/seed.schema.json');
    assert.deepEqual([...new Set(seed.requests.map(r => r.status))].sort(), ['cancelled', 'declined', 'requested', 'uploaded', 'viewed'], label + 'every request status');
    assert.ok(seed.requests.some(r => r.reminders.length >= 2), label + 'reminder history');
    assert.ok(seed.documents.some(d => d.versions.length >= 2) && seed.letters.some(l => l.versions.length >= 2), label + 'document and letter versions');
    assert.ok(seed.deliveries.some(d => d.sequence >= 2) && seed.deliveries.some(d => !d.complete) && seed.deliveries.some(d => d.complete), label + 'update, complete and incomplete deliveries');
    assert.ok(seed.deliveries.some(d => d.status_history.length >= 2), label + 'delivery status history');
    assert.ok(new Set(seed.programs.map(p => p.time_zone)).size >= 3, label + 'program time zones');
    assert.ok(counts.assets <= MAX_ASSETS_PER_SEED && asset_bytes <= 384 * 1024, label + 'asset budget');
    for (const address of [seed.applicant.email, ...seed.writers.map(w => w.email)]) assert.ok(address.endsWith('.example'), label + address);
    const dated = lib.datedRecords(seed);
    assert.ok(dated.every(r => lib.inWindow(r.date)), label + 'a record is dated outside the window');
    all.push(...dated);
  }
  // Status and requirement combinations, over the six seeds together.
  const deliveries = built.flatMap(b => b.seed.deliveries), path = d => d.status_history.map(h => h.status).join(' > ') || '(none)';
  const variety = {
    gap_codes: [...new Set(deliveries.flatMap(d => d.gaps.map(g => g.code)))].sort(),
    waiver_gap_deliveries: deliveries.filter(d => d.gaps.some(g => g.code === 'waiver_required')).length,
    status_paths: [...new Set(deliveries.map(path))].sort(),
    late_december_received_only: deliveries.filter(d => lib.localDate(d.sent_at) >= '2026-12-15' && path(d) === 'received').length
  };
  if (process.env.VOUCHFILE_DATASET_DEBUG) console.error(JSON.stringify(variety));
  assert.deepEqual(variety.gap_codes, ['document_missing', 'letters_missing', 'waiver_required'], 'every requirement gap');
  assert.ok(variety.waiver_gap_deliveries >= 3, 'deliveries with a letter that is not waived to a program that requires waivers: ' + variety.waiver_gap_deliveries);
  for (const expected of ['(none)', 'received', 'complete', 'incomplete', 'received > complete', 'received > incomplete', 'received > incomplete > complete']) {
    assert.ok(variety.status_paths.includes(expected), 'no delivery with program status history: ' + expected);
  }
  assert.ok(variety.late_december_received_only >= 2, 'deliveries sent late in December 2026 that are still only received: ' + variety.late_december_received_only);
  const perMonth = Object.fromEntries(lib.months().map(month => [month, all.filter(r => r.date.startsWith(month)).length]));
  const thin = Object.entries(perMonth).filter(([, n]) => n < lib.MIN_PER_MONTH);
  if (process.env.VOUCHFILE_DATASET_DEBUG) console.error(JSON.stringify(perMonth), all.length);
  assert.deepEqual(thin, [], 'months below ' + lib.MIN_PER_MONTH + ' records');
  assert.ok(all.length >= 400 && all.length <= 600, 'dated records outside the planned 400-600: ' + all.length);
  return {dated: all.length, perMonth};
}

// The public verifier's event on the default seed: the writer who has viewed the request but not answered uploads the letter.
function scenario(seed) {
  const request = seed.requests.filter(r => r.status === 'viewed').at(-1), writer = seed.writers.find(w => w.id === request.writer_id);
  const bytes = build10(n => pdf([[(request.waived ? 'Confidential letter' : 'Letter') + ' of recommendation (synthetic record)', 'Writer: ' + writer.name + ', ' + writer.affiliation, 'Applicant: ' + seed.applicant.name,
    'I am glad to support this application and can be reached for questions.', ...(n > 1 ? ['Build ' + n] : [])]]));
  return {event_id: 'evt-default-seed-upload', at: '2027-01-04T10:20:00-05:00', operation: 'vouchfile.writer.uploaded',
    payload: {letter_request_id: request.id, file: fileOf('letter-' + request.id + '.pdf', 'application/pdf', bytes), pages: 1}};
}

function main() {
  const built = ACCOUNTS.map(build), summary = verify(built), outputs = new Map();
  for (const {account, files} of built) for (const [name, bytes] of files) outputs.set(account.slug + '/' + name, bytes);
  outputs.set('manifest.json', Buffer.from(JSON.stringify({
    dataset_id: 'vouchfile-evaluation', version: DATASET_VERSION, synthetic: true,
    generator: {tool: 'apps/vouchfile/scripts/generate-dataset.cjs', tool_version: TOOL_VERSION, seed: SEED},
    window: lib.WINDOW, state_as_of: CLOCK, counting_zone: lib.COUNTING_ZONE,
    seeds: built.map(({account, seed, files, counts, asset_bytes}) => ({
      slug: account.slug, account_id: account.account_id, applicant: account.applicant.name, applicant_time_zone: account.applicant.time_zone,
      records: counts.records, dated_records: lib.datedRecords(seed).length, assets: counts.assets, asset_bytes,
      sha256: Object.fromEntries(['seed.json', 'binding.json', 'dataset.json', 'catalog.json', 'clock.json'].map(name => [name, lib.sha(files.get(name))]))
    }))
  }, null, 2) + '\n'));

  // The package's default seed (app.json) is one of the evaluation seeds: its descriptor, catalog, files and clock are copied
  // to where Core reads them, with the event the public verifier applies to it.
  const chosen = built.find(b => b.account.slug === lib.DEFAULT_SLUG);
  const packageFiles = new Map([['contribution/dataset.json', chosen.files.get('dataset.json')], ['contribution/assets.catalog.json', chosen.files.get('catalog.json')],
    ['fixtures/clock.json', chosen.files.get('clock.json')], ['examples/scenario.json', Buffer.from(JSON.stringify(scenario(chosen.seed), null, 2) + '\n')],
    ...[...chosen.files].filter(([name]) => name.startsWith('assets/'))]);

  const seedDirs = ACCOUNTS.map(a => a.slug);
  if (process.argv.includes('--check')) {
    const problems = [];
    for (const [name, bytes] of outputs) {
      const file = path.join(lib.DATASET_DIR, name);
      if (!fs.existsSync(file)) problems.push('missing: ' + name);
      else if (!fs.readFileSync(file).equals(bytes)) problems.push('differs: ' + name);
    }
    for (const [name, bytes] of packageFiles) {
      const file = path.join(lib.ROOT, name);
      if (!fs.existsSync(file)) problems.push('missing: ' + name);
      else if (!fs.readFileSync(file).equals(bytes)) problems.push('differs: ' + name);
    }
    for (const slug of seedDirs) {
      const walk = dir => fs.existsSync(dir) ? fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]) : [];
      for (const file of walk(path.join(lib.DATASET_DIR, slug))) {
        const name = path.relative(lib.DATASET_DIR, file).split(path.sep).join('/');
        if (!outputs.has(name)) problems.push('not generated: ' + name);
      }
    }
    if (problems.length) { console.error(problems.join('\n')); console.error('Dataset check FAILED: ' + problems.length + ' file(s) differ from the generator output.'); process.exitCode = 1; return; }
    console.log('Dataset check passed: ' + outputs.size + ' files are byte-identical to the generator output (seed ' + SEED + ').');
    return;
  }
  fs.rmSync(path.join(lib.ROOT, 'assets'), {recursive: true, force: true});
  for (const [name, bytes] of packageFiles) {
    fs.mkdirSync(path.dirname(path.join(lib.ROOT, name)), {recursive: true});
    fs.writeFileSync(path.join(lib.ROOT, name), bytes);
  }
  for (const slug of seedDirs) fs.rmSync(path.join(lib.DATASET_DIR, slug), {recursive: true, force: true});
  for (const [name, bytes] of outputs) {
    const file = path.join(lib.DATASET_DIR, name);
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, bytes);
  }
  for (const {account, counts, asset_bytes, seed} of built) {
    console.log(account.slug + ': ' + counts.records + ' records (' + lib.datedRecords(seed).length + ' dated), ' + counts.assets + ' assets, ' + asset_bytes + ' bytes');
  }
  console.log('Dataset: ' + built.length + ' seeds, ' + summary.dated + ' dated records, ' + outputs.size + ' files; fewest in a month: ' + Math.min(...Object.values(summary.perMonth)) + '.');
}
main();
