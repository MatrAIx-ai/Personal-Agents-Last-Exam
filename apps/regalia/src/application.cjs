'use strict';
// The submission application: the form a student fills in, the files that go with it and the messages to the office,
// after the student side of the open-source Vireo ETD system. One per account.
//
// Its status is derived, not stored. A submission of the application is a format submission of the manuscript, so the
// latest format submission after the first submit says where the application stands, and the web page, the format tools
// and the reviewer's events cannot disagree.
const {fail, copy, ms, find, findVersion, touch} = require('./util.cjs');

const ID = 'app-1';
const STATUS = {in_progress: 'In Progress', submitted: 'Submitted', needs_correction: 'Needs Correction', corrections_received: 'Corrections Received', approved: 'Approved', deposited: 'Deposited'};
const FILE_TYPES = ['supplemental', 'source', 'administrative'];
const LANGUAGES = ['English', 'French', 'German', 'Portuguese', 'Spanish'];
const WORK_TYPES = ['Dissertation', 'Thesis'];
const MAX_FILES = 20;

// Field -> [label, required]. The order is the order on the page and in `missing`.
const PERSONAL = {first_name: ['First Name', true], middle_name: ['Middle Name', false], last_name: ['Last Name', true], orcid: ['ORCID', false], school: ['School', false],
  college: ['College', true], program: ['Program', false], department: ['Department', true], degree: ['Degree', true], major: ['Major', true],
  permanent_phone: ['Permanent Phone', true], permanent_address: ['Permanent Address', true], permanent_email: ['Permanent Email', true],
  current_phone: ['Current Phone', false], current_address: ['Current Address', false]};
const LICENSES = {repository: ['License Agreement', true], database: ['Database Publication', true]};
const INFORMATION = {title: ['Title', true], semester: ['Graduation Semester', true], type: ['Submission Type', true], abstract: ['Abstract', true],
  keywords: ['Keywords', true], subjects: ['Subjects', true], language: ['Language', false], previously_published: ['Previously Published Material', false],
  embargo_months: ['Embargo', true]};
const SECTIONS = {personal: PERSONAL, licenses: LICENSES, information: INFORMATION};

const dissertation = data => data.documents.filter(d => d.kind === 'dissertation' && d.versions.length).at(-1) || null;
const latestManuscript = data => { const d = dissertation(data); return d ? {document: d, version: d.versions.at(-1)} : null; };
// Format submissions that belong to the application: the first one it made and every later one, whichever tool sent it.
const rounds = (data, a) => a && a.submitted_at ? data.submissions.filter(s => s.kind === 'format' && ms(s.created_at) >= ms(a.submitted_at)) : [];

function stateOf(submission, first) {
  return submission.status === 'in_review' ? (first ? 'submitted' : 'corrections_received') : submission.status === 'approved' ? 'approved' : 'needs_correction';
}
function status(data) {
  const a = data.application;
  if (!a) return null;
  if (data.deposits.length) return 'deposited';
  const list = rounds(data, a);
  return list.length ? stateOf(list.at(-1), list.length === 1) : 'in_progress';
}
const empty = value => value === null || value === undefined || (typeof value === 'string' ? !value.trim() : Array.isArray(value) && !value.length);
function missing(data) {
  const a = data.application, out = [];
  if (!a) return out;
  for (const [section, fields] of Object.entries(SECTIONS)) for (const [field, [label, required]] of Object.entries(fields)) if (required && empty(a[section][field])) out.push({section, field, label});
  if (!latestManuscript(data)) out.push({section: 'files', field: 'manuscript', label: 'Manuscript in PDF'});
  return out;
}
// Why the latest manuscript cannot be submitted now, or null when it can.
function blocked(data) {
  const a = data.application;
  if (!a) return {code: 'no_application', message: 'Start the application first.'};
  if (data.deposits.length) return {code: 'already_deposited', message: 'The dissertation has been deposited; a deposit is final.'};
  const open = data.submissions.find(s => s.kind === 'format' && s.status === 'in_review');
  if (open) return {code: 'review_in_progress', message: 'Version ' + open.version_number + ' is still in format review.'};
  const gaps = missing(data);
  if (gaps.length) return {code: 'application_incomplete', message: 'Still missing: ' + gaps.map(g => g.label).join(', ') + '.'};
  const m = latestManuscript(data);
  const reviewed = data.submissions.find(s => s.kind === 'format' && s.version_id === m.version.id);
  if (reviewed) return {code: 'version_already_reviewed', message: 'Version ' + m.version.number + ' was already reviewed. Replace the manuscript with a new version first.'};
  return null;
}
// What the student may change now. The form closes at the first submission. Extra files can change until then and while
// corrections are asked for. A new manuscript version can be added whenever nothing is in review, because revisions
// required at the defense come after an approval.
function can(data) {
  const s = status(data), reviewing = data.submissions.some(x => x.kind === 'format' && x.status === 'in_review');
  return {edit: s === 'in_progress', files: s === 'in_progress' || s === 'needs_correction', manuscript: s !== null && s !== 'deposited' && !reviewing, submit: !blocked(data)};
}

function requireOpen(data, key, what) {
  if (!data.application) fail('no_application', 'There is no application yet; regalia.application.update starts one.');
  if (!can(data)[key]) fail('application_locked', what + ' cannot be changed while the application is ' + STATUS[status(data)] + '.');
}
function start(ctx, data) {
  const words = data.student.name.trim().split(/\s+/), d = dissertation(data), now = ctx.virtual_now, term = data.term.name;
  data.application = {id: ID, created_at: now, updated_at: now, submitted_at: null, history: [],
    personal: {...Object.fromEntries(Object.keys(PERSONAL).map(k => [k, ''])), first_name: words[0], last_name: words.slice(1).join(' '), program: data.student.program, department: data.student.department, degree: 'Doctor of Philosophy'},
    licenses: {repository: null, database: null},
    information: {title: d ? d.title : '', semester: term, type: 'Dissertation', abstract: '', keywords: [], subjects: [], language: 'English', previously_published: '', embargo_months: null},
    attachments: [], messages: []};
  touch(ctx, data.application, 'created');
}

const handlers = {
  'regalia.application.get'(ctx, data) {
    return view(data);
  },
  'regalia.application.update'(ctx, data, args) {
    const fresh = !data.application;
    if (fresh) start(ctx, data);
    requireOpen(data, 'edit', 'The form');
    const a = data.application, changed = [];
    for (const section of ['personal', 'information']) {
      for (const [field, value] of Object.entries(args[section] || {})) {
        const next = Array.isArray(value) ? [...new Set(value.map(v => v.trim()).filter(Boolean))] : typeof value === 'string' ? value.trim() : value;
        if (JSON.stringify(a[section][field]) === JSON.stringify(next)) continue;
        a[section][field] = next; changed.push(section + '.' + field);
      }
    }
    for (const [name, agreed] of Object.entries(args.licenses || {})) {
      if (agreed === (a.licenses[name] !== null)) continue;
      a.licenses[name] = agreed ? ctx.virtual_now : null; changed.push('licenses.' + name);
    }
    if (!fresh && !changed.length) fail('invalid_input', 'Give at least one field with a new value.');
    // One entry per change would fill the record's history while a student types, so only the time is kept.
    a.updated_at = ctx.virtual_now;
    return {started: fresh, changed, ...view(data)};
  },
  'regalia.application.add_file'(ctx, data, args) {
    requireOpen(data, 'files', 'Files');
    const a = data.application;
    if (a.attachments.filter(x => x.type !== 'feedback' && !x.removed_at).length >= MAX_FILES) fail('too_many_files', 'An application holds at most ' + MAX_FILES + ' extra files.');
    const added = require('./operations.cjs').addDocument(ctx, data, {title: args.file.filename, kind: args.type, file: args.file});
    a.attachments.push({document_id: added.id, type: args.type, at: ctx.virtual_now, removed_at: null, submission_id: null});
    a.updated_at = ctx.virtual_now;
    return {document_id: added.id, ...view(data)};
  },
  'regalia.application.remove_file'(ctx, data, args) {
    requireOpen(data, 'files', 'Files');
    const a = data.application, file = a.attachments.find(x => x.document_id === args.document_id && !x.removed_at);
    if (!file) fail('not_found', args.document_id + ' is not a file of this application.');
    if (file.type === 'feedback') fail('invalid_input', 'A feedback file belongs to the reviewer and cannot be removed.');
    file.removed_at = ctx.virtual_now;
    a.updated_at = ctx.virtual_now;
    return view(data);
  },
  'regalia.application.submit'(ctx, data, args) {
    const why = blocked(data), a = data.application;
    if (why) fail(why.code, why.message);
    const latest = latestManuscript(data).version;
    findVersion(data, args.version_id);
    if (args.version_id !== latest.id) fail('not_latest_version', 'The application submits the latest manuscript, version ' + latest.number + ' (' + latest.id + ').');
    const submission = require('./operations.cjs').snapshot(ctx, data, 'format', latest.id);
    if (!a.submitted_at) a.submitted_at = ctx.virtual_now;
    touch(ctx, a, 'submitted', 'Version ' + latest.number);
    return {submission: copy(submission), ...view(data)};
  },
  'regalia.application.message'(ctx, data, args) {
    const a = data.application;
    if (!a) fail('no_application', 'There is no application to write about.');
    if (!args.text.trim()) fail('invalid_input', 'Write a message.');
    if (a.messages.length >= 200) fail('history_full', 'This application already holds 200 messages.');
    a.messages.push({at: ctx.virtual_now, text: args.text.trim()});
    a.updated_at = ctx.virtual_now;
    return view(data);
  }
};

// The activity list, newest first, read from the records themselves.
function activity(data) {
  const a = data.application;
  if (!a) return [];
  const student = data.student.name, office = data.university.graduate_office, log = [], add = (at, by, text) => log.push({at, by, text});
  const since = ms(a.created_at), change = (at, by, from, to) => add(at, by, 'Submission status was changed from ' + STATUS[from] + ' to ' + STATUS[to]);
  add(a.created_at, student, 'Submission created.');
  for (const d of data.documents.filter(x => x.kind === 'dissertation')) for (const v of d.versions) if (ms(v.at) >= since) add(v.at, student, 'Manuscript ' + v.filename + ' (version ' + v.number + ') uploaded');
  for (const f of a.attachments) {
    const name = find(data, 'documents', f.document_id, 'Document').versions[0].filename, kind = f.type[0].toUpperCase() + f.type.slice(1);
    add(f.at, f.type === 'feedback' ? office : student, kind + ' file ' + name + ' uploaded');
    if (f.removed_at) add(f.removed_at, student, kind + ' file ' + name + ' removed');
  }
  let state = 'in_progress';
  rounds(data, a).forEach((s, i) => {
    const sent = i === 0 ? 'submitted' : 'corrections_received';
    change(s.created_at, student, state, sent); state = sent;
    if (!s.review) return;
    if (s.review.changes.length) add(s.review.at, office, 'Format review of version ' + s.version_number + ': ' + s.review.changes.join(' '));
    const next = stateOf(s, i === 0);
    change(s.review.at, office, state, next); state = next;
  });
  for (const d of data.deposits) add(d.created_at, student, 'Version ' + d.version_number + ' deposited (' + d.id + ')');
  for (const m of a.messages) add(m.at, student, m.text);
  return log.map((e, i) => ({e, i})).sort((x, y) => ms(y.e.at) - ms(x.e.at) || y.i - x.i).map(x => x.e);
}
function view(data) {
  const a = data.application;
  if (!a) return {application: null, activity: []};
  const {history, ...rest} = copy(a), m = latestManuscript(data), list = rounds(data, a), last = list.at(-1) || null, why = blocked(data);
  const people = new Map(data.people.map(p => [p.person_id, p]));
  // The committee and the defense come from the degree record, as the school-provided fields do in Vireo.
  const committee = data.proposals.find(p => p.status === 'approved') || null, defense = data.defenses.filter(d => d.status !== 'cancelled').at(-1) || null;
  const brief = id => { const p = people.get(id); return {person_id: id, name: p.name, email: p.email}; };
  const versionBrief = (d, v) => ({document_id: d.id, version_id: v.id, number: v.number, filename: v.filename, bytes: v.bytes, added_at: v.at});
  return {
    application: {...rest,
      attachments: rest.attachments.map(f => { const v = find(data, 'documents', f.document_id, 'Document').versions[0]; return {...f, filename: v.filename, mime_type: v.mime_type, bytes: v.bytes}; }),
      status: status(data), status_label: STATUS[status(data)], account_email: data.student.email,
      chair: committee ? brief(committee.chair_id) : null, members: committee ? committee.member_ids.map(brief) : [],
      defense_date: defense ? defense.date : null,
      manuscript: m ? versionBrief(m.document, m.version) : null,
      submitted_version: last ? {version_id: last.version_id, number: last.version_number, submission_id: last.id, submitted_at: last.created_at} : null,
      review: last && last.review ? copy(last.review) : null,
      missing: missing(data), can: can(data), submit_blocked: why},
    activity: activity(data)
  };
}

// Standing invariants of the stored application (called by validateSeed).
function validate(data, bad) {
  const a = data.application;
  if (!a) return;
  let previous = ms(a.created_at);
  for (const e of a.history) { if (ms(e.at) < previous) bad('History of the application is not in chronological order.'); previous = ms(e.at); }
  if (ms(a.updated_at) < previous) bad('The application was updated before its last history entry.');
  if (a.submitted_at !== null) {
    if (ms(a.submitted_at) < ms(a.created_at)) bad('The application was submitted before it was created.');
    if (!data.submissions.some(s => s.kind === 'format' && ms(s.created_at) === ms(a.submitted_at))) bad('A submitted application needs the format submission it made.');
    if (missing(data).length) bad('A submitted application is complete; missing ' + missing(data).map(g => g.label).join(', ') + '.');
  }
  const seen = new Set();
  for (const f of a.attachments) {
    const d = data.documents.find(x => x.id === f.document_id);
    if (!d || d.kind !== f.type || d.versions.length !== 1) bad('Application file ' + f.document_id + ' is not a one-version ' + f.type + ' document.');
    if (seen.has(f.document_id)) bad('Application file ' + f.document_id + ' is listed twice.');
    seen.add(f.document_id);
    if ((f.type === 'feedback') !== (f.submission_id !== null)) bad('Only a feedback file names the format submission it answers (' + f.document_id + ').');
    if (f.submission_id !== null && !data.submissions.some(s => s.id === f.submission_id && s.review)) bad('Feedback file ' + f.document_id + ' answers an unknown review.');
    if (f.removed_at !== null && ms(f.removed_at) < ms(f.at)) bad('Application file ' + f.document_id + ' was removed before it was added.');
  }
  for (const d of data.documents) if ([...FILE_TYPES, 'feedback'].includes(d.kind) && !seen.has(d.id)) bad('Document ' + d.id + ' is a ' + d.kind + ' file of no application.');
  for (const m of a.messages) if (ms(m.at) < ms(a.created_at)) bad('A message is older than the application.');
}

module.exports = {ID, STATUS, FILE_TYPES, LANGUAGES, WORK_TYPES, SECTIONS, PERSONAL, INFORMATION, LICENSES, handlers, status, view, validate};
