'use strict';
// What the applicant and their Agent see. Letter views carry metadata only: no asset ID, file name,
// size or hash of a confidential letter ever leaves the App.
const {REMINDER_INTERVAL_DAYS, OPEN, copy, ms, addDays} = require('./util.cjs');
const tz = require('./timezone.cjs');

function nextReminderAt(request) {
  if (!OPEN.includes(request.status)) return null;
  const last = request.reminders.length ? request.reminders[request.reminders.length - 1] : request.created_at;
  return addDays(last, REMINDER_INTERVAL_DAYS);
}
function request(data, record) {
  const writer = data.writers.find(w => w.id === record.writer_id);
  return {...copy(record), writer_name: writer.name, writer_email: writer.email, next_reminder_at: nextReminderAt(record)};
}
// The one eligibility rule for letters, used by letters.list, delivery.preview and delivery.send.
// Returns null when the letter may go into a new delivery, otherwise the reason it may not.
function letterIneligibility(data, record) {
  const owner = data.requests.find(r => r.id === record.request_id);
  if (owner.status !== 'uploaded') return 'Letter ' + record.id + ' belongs to a ' + owner.status + ' request.';
  if (!record.versions[record.versions.length - 1].available) return 'The file of letter ' + record.id + ' is missing.';
  return null;
}
function letter(data, record) {
  const owner = data.requests.find(r => r.id === record.request_id);
  const writer = data.writers.find(w => w.id === owner.writer_id);
  return {
    id: record.id, request_id: owner.id, request_status: owner.status, writer_id: writer.id, writer_name: writer.name,
    waived: owner.waived, latest_version: record.versions.length,
    versions: record.versions.map(v => ({number: v.number, uploaded_at: v.uploaded_at, pages: v.pages, available: v.available})),
    eligible_for_delivery: letterIneligibility(data, record) === null
  };
}
function program(ctx, data, record) {
  return {...copy(record), deadline_local: tz.localTime(record.time_zone, record.deadline),
    deadline_passed: ms(ctx.virtual_now) > ms(record.deadline),
    deliveries_sent: data.deliveries.filter(d => d.program_id === record.id).length};
}

module.exports = {nextReminderAt, request, letter, letterIneligibility, program};
