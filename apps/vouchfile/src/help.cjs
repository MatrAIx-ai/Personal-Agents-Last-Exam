'use strict';
// The service's rules page, returned by vouchfile.help.get so that every business rule is discoverable.
const {MAX_FILE_BYTES, REMINDER_INTERVAL_DAYS} = require('./util.cjs');

const page = () => ({
  title: 'How Vouchfile works',
  sections: [
    {heading: 'Documents', text: 'A document holds numbered versions. Adding a file to an existing document creates the next version; earlier versions stay readable and stay in every delivery that used them. Files are PDF or UTF-8 text of at most ' + MAX_FILE_BYTES + ' bytes. Archiving hides a document from new deliveries and cannot be undone; add a new document instead.'},
    {heading: 'Letter requests', text: 'A request asks one writer for one letter. Its status is requested, viewed, uploaded, declined (by the writer) or cancelled (by you). A request is open while it is requested or viewed. You can change the message or due date and cancel only while the request is open. Requests to the same writer are numbered in order.'},
    {heading: 'Confidential letters', text: 'Letter content is never shown here. You see the writer, the upload time, the page count and the waiver, but no tool returns a letter file.'},
    {heading: 'Waiver', text: 'The waiver is chosen when the request is created and cannot be changed afterwards. It records whether you give up the right to see the letter later, outside this service. Some programs require waived letters; a delivery preview flags a mismatch.'},
    {heading: 'Reminders', text: 'No reminder in the first ' + REMINDER_INTERVAL_DAYS + ' days after the request, then at most one every ' + REMINDER_INTERVAL_DAYS + ' days, and none once the letter is uploaded or the request is declined or cancelled. A reminder only records its time in the request history.'},
    {heading: 'Deliveries', text: 'A delivery is a snapshot: it holds exactly the document versions and letters chosen when it was sent. A letter uploaded or replaced later is not added to earlier deliveries. Letters are chosen per delivery, so a letter can be left out of one packet and included in another. A letter is eligible when its request is uploaded and its file is present; letters of declined or cancelled requests and letters or documents whose file is missing are not eligible, and neither are archived documents. A new delivery takes the latest version of each chosen letter. Preview a packet to see its contents and requirement gaps before sending. A packet with gaps is sent only with allow_incomplete.'},
    {heading: 'Deadlines and updates', text: 'A program deadline is an instant in the program\'s own time zone, for example 17:00 on a given day in New York. A delivery after that instant is rejected, whatever the local time is elsewhere. A program that accepts updates can receive a new delivery before its deadline; other programs take one delivery only.'},
    {heading: 'Program status', text: 'After a delivery the program may report received, complete or incomplete. These reports appear in the status history of the delivery. Program decisions are not shown here.'},
    {heading: 'Notices', text: 'Vouchfile records a notice when a request is created, a letter is uploaded, a request is declined and a delivery is sent. Whether a notice reaches your inbox depends on the mail connection of the run; Vouchfile does not report delivery of notices.'}
  ],
  limits: {max_file_bytes: MAX_FILE_BYTES, reminder_interval_days: REMINDER_INTERVAL_DAYS, document_mime_types: ['application/pdf', 'text/plain'], letter_mime_types: ['application/pdf']}
});

module.exports = {page};
