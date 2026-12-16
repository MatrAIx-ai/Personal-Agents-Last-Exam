'use strict';
// Optional connections of the approved design, with the real pinned Contacts 1.0.0, Files 1.0.0 and Calendar 1.3.0
// packages on the public runtime. The workflow (examples/connections-workflow/run.cjs) asserts every step while
// it runs; this file runs it once and checks the outcome of each case again from the returned report.
// Skipped when this package stands alone. Run: npm run test:connections
const test = require('node:test');
const assert = require('node:assert/strict');
const {run, runtime} = require('../examples/connections-workflow/run.cjs');

const options = {skip: runtime ? false : 'public runtime not found next to this package'};

test('values pass between Vouchfile and Contacts, Files and Calendar on agent-role connections', options, async t => {
  const report = await run();
  const observed = id => report.cases.find(c => c.case === id).observed;
  assert.deepEqual(report.cases.map(c => c.case), ['1-contacts', '2-files', '3-calendar']);
  const v = report.versions;
  assert.deepEqual([v.vouchfile, v.contacts, v.contacts_registry_pin, v.files, v.files_registry_pin, v.calendar, v.calendar_registry_pin, v.core_api],
    ['1.0.0', '1.0.0', '1.0.0', '1.0.0', '1.0.0', '1.3.0', '1.3.0', '1.2.0']);

  await t.test('1 Contacts: the request carries the name and address read with contacts.get', () => {
    const o = observed('1-contacts');
    assert.ok(o.contacts_agent_tools.includes('contacts.get') && o.contacts_agent_tools.every(name => name.startsWith('contacts.')));
    assert.deepEqual([o.vouchfile_request.writer_name, o.vouchfile_request.writer_email, o.vouchfile_request.status], [o.contact.display_name, o.contact.emails[0], 'requested']);
    assert.deepEqual([o.vouchfile_writer.name, o.vouchfile_writer.email, o.vouchfile_writer.id], [o.contact.display_name, o.contact.emails[0], o.vouchfile_request.writer_id]);
    assert.ok(o.contact.emails[0].endsWith('.example'));
  });
  await t.test('2 Files: the document holds the bytes read with files.read, compared by SHA-256', () => {
    const o = observed('2-files');
    assert.ok(o.files_agent_tools.includes('files.read') && o.files_agent_tools.every(name => name.startsWith('files.')));
    assert.match(o.files_record.sha256, /^[a-f0-9]{64}$/);
    assert.deepEqual([o.vouchfile_document.sha256, o.sha256_read_back_from_vouchfile, o.vouchfile_document.bytes, o.bytes_identical], [o.files_record.sha256, o.files_record.sha256, o.files_record.bytes, true]);
    assert.equal(o.mismatched_hash_result.status, 'invalid_attachment');
  });
  await t.test('3 Calendar: the event created with calendar.create ends at the program deadline', () => {
    const o = observed('3-calendar');
    assert.ok(o.calendar_agent_tools.includes('calendar.create') && o.calendar_agent_tools.every(name => name.startsWith('calendar.')));
    assert.deepEqual([o.calendar_event.end, o.calendar_event.timezone, o.calendar_event.account_id], [o.vouchfile_program.deadline, o.vouchfile_program.time_zone, 'calendar-ana']);
    assert.equal(o.calendar_event.title, 'Deadline: ' + o.vouchfile_program.name);
    assert.equal(Date.parse(o.calendar_event.end) - Date.parse(o.calendar_event.start), 3600000);
  });
});
