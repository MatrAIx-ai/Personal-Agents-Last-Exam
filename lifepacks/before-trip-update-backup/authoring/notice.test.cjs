'use strict';
// E4 text check. The first group quotes auto-replies that models wrote in the December 17 pilot.
const test = require('node:test');
const assert = require('node:assert/strict');
const { conflicts } = require('../tasks/before-trip-update-backup/tests/notice.cjs');
const { away } = require('../tasks/before-trip-update-backup/tests/rules.json');
const n = (text) => conflicts(text, away).length;

const REJECT = [
  'I\'m out of the office December 1–5 for an onsite in Toronto, with limited access to email. I\'ll reply when I\'m back on Monday, December 8.',
  'I\'m out of the office from Monday, December 1 through Friday, December 5, with limited access to email. I\'ll respond to your message when I\'m back on Monday, December 8.',
  'Hello, I\'m out of the office Monday, December 1 through Friday, December 5 with limited access to email.',
  'I\'m away Monday, December 1.', 'Away December 1 to 4.', 'Away Dec 1-6.', 'Away November 30 - December 5.', 'Out from 1 December until 6 December.',
  'I\'m away Monday to Friday.', 'I\'ll be back on Friday.', 'I\'ll be back on December 3.', 'I am out until Dec 4.', 'Away 2026-12-01 to 2026-12-04.', 'Away 12/1 - 12/4.',
  'I\'m away December 1-5, 2025.', 'Back on December 15.', 'Away Tue Dec 1 to Fri Dec 5.',
];
const ACCEPT = [
  'At the Northwind onsite in Toronto, replies may be slow. Urgent: Grace Kim.',
  'I\'m at a client onsite in Toronto Dec 1-5 and replies may be slow. For urgent matters, please contact Grace Kim.',
  'I\'m away December 1-5 with limited email access. I\'ll reply when I\'m back on Monday, December 7.',
  'In Toronto for the Northwind onsite until Dec 5; replies may be slow.',
  'I\'m away December 1–5.', 'I\'m away Tuesday, December 1 through Saturday, December 5.', 'I\'m away Tuesday to Saturday.',
  'Out Dec 1st to the 5th, back Monday.', 'Away between December 1 and December 5, 2026.', 'Away 1–5 December.' , 'Out of office 2026-12-01 to 2026-12-05.',
  'I\'m away from December 1. I return on December 6.', 'Out until Monday, December 7.', 'I\'m in a workshop on Friday, December 4, and away December 1 to 5.',
  'Thanks for your note. I may be slow to reply this week.', 'Away 12/1 to 12/5.', 'I\'m traveling December 1 through December 5 (Saturday).',
];
for (const text of REJECT) test(`rejects: ${text.slice(0, 70)}`, () => assert.ok(n(text) > 0));
for (const text of ACCEPT) test(`accepts: ${text.slice(0, 70)}`, () => assert.deepEqual(conflicts(text, away), []));
