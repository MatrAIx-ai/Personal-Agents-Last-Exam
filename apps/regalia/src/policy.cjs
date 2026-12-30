'use strict';
// The portal's rules page, returned by regalia.policy.get so that every business rule is discoverable.
const rules = require('./rules.cjs');
const time = require('./time.cjs');

function zoneName(zone) {
  const part = new Intl.DateTimeFormat('en-US', {timeZone: zone, timeZoneName: 'longGeneric'}).formatToParts(new Date(0)).find(x => x.type === 'timeZoneName');
  return part && !/^GMT/.test(part.value) ? part.value : zone;
}

function page(data) {
  const u = data.university, t = data.term, zone = u.time_zone;
  return {
    university: u.name, graduate_office: u.graduate_office, time_zone: zone,
    schedule_days: rules.SCHEDULE_DAYS, copy_days: rules.COPY_DAYS, delay_business_days: rules.DELAY_BUSINESS_DAYS,
    embargo_months: rules.EMBARGO_MONTHS, defense_modes: rules.MODES,
    term: {name: t.name, deposit_deadline: t.deposit_deadline, closure_days: [...t.closure_days]},
    rules: [
      {heading: 'Time', text: 'All dates and times are the university\'s local time, ' + zoneName(zone) + '. Day counts compare local calendar dates. A deadline at 23:59 includes that whole minute.'},
      {heading: 'Committee', text: 'A committee is a chair plus at least three other members, exactly one of whom is from outside the university. Propose it here; members respond and the Graduate Office approves or rejects it. Only one proposal can wait for a decision at a time, and you can withdraw it until the office decides. You can propose a changed committee while one is approved; the approved committee stays in force until the office approves the new one. From the 21st day before a requested defense, the committee is locked: a new proposal cannot be made and the office cannot approve one.'},
      {heading: 'Defense', text: 'Request a defense date, time, room and mode (in person, remote or hybrid) once your committee is approved, at least 21 days ahead: a defense on Apr 6 can be requested through Mar 16, not on Mar 17. You can reschedule or cancel a requested defense until it starts. A new date must again be at least 21 days ahead and moves the committee-copy deadline; a new time, room or mode on the same date moves nothing. After a failed result you may request a new defense; after a pass you may not.'},
      {heading: 'Committee copy', text: 'The committee copy is due at 23:59 on the 14th day before the defense: Mar 23 for a defense on Apr 6. Submitting a version records that exact version as a snapshot; adding a newer version later does not change it. A correction is a new submission, accepted only before the deadline. The latest submission for the current defense request is the committee copy, and it stays current after a reschedule. After a cancellation or a result, earlier copies stay readable and a new request starts with none. The portal takes no action when a copy is missing.'},
      {heading: 'Delays', text: 'You can ask your chair for a short delay of the committee copy before the deadline that follows from the current defense date. The delay runs at most to 23:59 on the third business day after the deadline date; business days are Monday to Friday except the term\'s closure days. For a deadline on Tuesday, Mar 23, the latest is Friday, Mar 26. One delay request can wait at a time. When the chair approves, the copy is due at the approved time; if a later request is also approved, the latest approval sets the deadline. Rescheduling or cancelling the defense, or a recorded result, voids an open or approved delay. An approved delay keeps its time when the closure days change.'},
      {heading: 'Format review', text: 'Submit a version for format review. One submission can be in review at a time, and a version can be reviewed only once: a version that needed changes cannot be submitted again; make the changes in a new version. An approval covers only the version that was reviewed.'},
      {heading: 'Application', text: 'The submission application holds your personal information, two licenses, the description of the dissertation with the embargo you plan, and any supplemental, source or administrative files. The committee, the defense date and your account email come from your degree record. Submitting it sends the latest manuscript to format review and closes the form; every required field must be filled in first. When the reviewer asks for corrections, add a new manuscript version and submit again. Each file is a PDF or plain text of at most 16 KB. The embargo in the application is your plan; the deposit records the final choice.'},
      {heading: 'Deposit', text: 'The deposit opens when a defense result of passed or passed with revisions is recorded and closes at the term\'s deposit deadline (' + time.localTime(zone, t.deposit_deadline) + ' for ' + t.name + '). Deposit a version that has its own format approval, and choose an embargo of none, 6, 12 or 24 months. The portal accepts any approved version, including one approved before the defense; revisions required at the defense are carried by a newer version, which needs its own format approval. A deposit is final: its version and embargo cannot be changed, and there is only one.'},
      {heading: 'Notices', text: 'The portal keeps a notice for you when a defense request is received, the committee is decided, a delay is decided and a format review is returned. A notice may also be sent to your email; the portal does not show whether an email arrived.'},
      {heading: 'Scope', text: 'These rules are the portal\'s own and are illustrative; they do not describe any real university. Coursework, exams, fees and signature pages are not handled here.'}
    ]
  };
}

module.exports = {page};
