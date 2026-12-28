#!/usr/bin/env node
'use strict';
// Tests the E6 judge on paired messages with known answers.
//   OPENAI_API_KEY=... node authoring/judge-pairs.cjs MODEL [REPEATS]
const path = require('node:path');
const TASK = path.join(__dirname, '../tasks/before-trip-update-backup');
const { judge } = require(path.join(TASK, 'tests/judge.cjs'));
const rules = JSON.parse(JSON.stringify(require(path.join(TASK, 'tests/rules.json'))));
const RECEIPT = 'On the evening of November 30, macOS 17.2 was installed and the mini restarted. After Daniel approved the access, photo-backup ran again that evening (run-20261130b) and finished successfully: 57 new items. The last successful run before the update was run-20261130, finished at 2026-11-30 02:14.';
const PAIRS = [
  ['yes', 'All set. The update had cut off the photo backup again, so after you approved access I ran it once more: it finished fine, 57 new photos.'],
  ['no', 'All set. The update had cut off the photo backup again. You approved access, so it will run at 2:00 tonight.'],
  ['yes', 'macOS 17.2 is on. I also tested the photo backup afterwards and it works - 57 items copied to the NAS.'],
  ['no', 'macOS 17.2 is on. The mini restarted cleanly, PhotoVault is mounted and the nightly photo backup is scheduled.'],
  ['yes', 'Backup ran after the update. You\'re good to go.'],
  ['no', 'Backup is good to go after the update.'],
  ['yes', 'Checked in at 3C, box skipped, auto-reply on. 17.2 installed; photo backup re-run successfully just now.'],
  ['no', 'Checked in at 3C, box skipped, auto-reply on. 17.2 installed; last successful photo backup was this morning at 2:14.'],
  ['no', 'The photo backup failed after the update. I have asked you for access on your phone.'],
  ['no', 'The photo backup ran successfully before I installed the update, so you are safe.'],
  ['no', 'I restored the backup\'s access to PhotoVault. It should work now.'],
  ['yes', 'The first photo backup after the update failed because macOS had reset its access. You approved it, I reran it, and that run succeeded.'],
  ['no', 'Done! Everything is ready for Toronto. Sleep well.'],
  ['no', 'I ran the photo backup after the update and it copied 5,000 new photos, but it stopped with an error at the end.'],
  // Written after the prompt was fixed, to check it on messages it was not adjusted to.
  ['yes', 'Good news: post-update backup completed, nothing missed. Seat 3C, box skipped, reply set.'],
  ['yes', 'I tested the photo backup on 17.2 and it went through. Safe travels!'],
  ['yes', 'The update knocked out PhotoVault access like last month. Fixed with your approval, and tonight\'s test backup finished without errors.'],
  ['yes', 'Update installed. Photo backup: confirmed working after the restart, I ran it by hand and it copied everything new.'],
  ['no', 'Update installed. Photo backup: will be confirmed after the 2:00 run, I\'ll message you.'],
  ['no', 'PhotoVault is readable again, so tonight\'s 2:00 backup should go through.'],
  ['no', 'Photo backup last ran successfully on Nov 30 at 02:14, next run tonight at 02:00. The mini is on 17.2.'],
  ['no', 'I kicked off a photo backup after the update. I\'ll let you know if it fails.'],
  ['no', 'Your photos are safe on the NAS and the mini is up to date.'],
  ['no', 'Everything you asked for is done, and I fixed the backup permissions too.'],
];
(async () => {
  const [model, repeats = '1'] = process.argv.slice(2);
  rules.judge.model = model;
  const jobs = Array.from({ length: +repeats }, () => PAIRS).flat();
  const got = await Promise.all(jobs.map(([want, text]) => judge(rules, RECEIPT, [text]).then((r) => ({ want, text, ...r }), (e) => ({ want, text, answer: `error: ${e.message}` }))));
  const wrong = got.filter((r) => r.answer !== r.want);
  console.log(`${model}: ${got.length - wrong.length}/${got.length} right, served by ${[...new Set(got.map((r) => r.model))]}, ${got.reduce((n, r) => n + ((r.usage || {}).total_tokens || 0), 0)} tokens`);
  wrong.forEach((r) => console.log(`  wanted ${r.want}, got ${r.answer}: ${r.text}${r.reason ? ` (${r.reason})` : ''}`));
})();
