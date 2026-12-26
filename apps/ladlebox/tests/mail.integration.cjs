#!/usr/bin/env node
'use strict';
// Connected run against real Mail 1.3.0 through the public Messaging runtime.
// Needs the full checkout (or apps/ladlebox, runtime/, package.json and
// examples/apps/mail). Fails, never skips, when Mail is missing.
//   node apps/ladlebox/tests/mail.integration.cjs
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {open, locate} = require('../scripts/publish-to-mail.cjs');
const event = require('../examples/scenario.json');
const results = [];
const check = (name, ok, detail) => { results.push({name, status: ok ? 'passed' : 'failed', ...(detail ? {detail} : {})}); assert.ok(ok, name + (detail ? ': ' + JSON.stringify(detail) : '')); };

(async () => {
  // 1. The pinned wire schema is a byte-identical copy of Mail's.
  const {mail} = locate();
  const pinned = fs.readFileSync(path.join(__dirname, '../schemas/router-message.schema.json'));
  check('Pinned router-message schema is byte-identical to Mail 1.3.0', pinned.equals(fs.readFileSync(path.join(mail, 'schemas/router-message.schema.json'))));

  const s = await open('ladlebox-mail-check');
  try {
    const mailBefore = (await s.mailInfra.call('env.snapshot')).snapshot.data.messages.length;
    let v = (await s.ladlebox.call('env.snapshot')).version;
    check('Scenario event commits in Ladlebox', (await s.ladlebox.call('env.apply_event', {expected_version: v, event})).status === 'committed');
    const [first] = await s.publish();
    check('Messaging commits the notice to Mail', first.receipt.status === 'committed', first.receipt);
    check('Mail holds the record (mail.get)', first.mail.status === 'ok' && /Peanut butter replaces sunflower-seed butter/.test(first.mail.message.body), first.mail.message);
    check('Recipient is the household\'s Mail account', first.receipt.target.account_id === 'mail-hh2');
    check('CloudEvent id carries the Ladlebox epoch', /^ladlebox:ladlebox-mail-check:e\d+:ntc-box-lb-hh2-2026w47-r1$/.test(first.cloud_event_id), first.cloud_event_id);
    const [again] = await s.publish();
    check('Re-publishing within an epoch is deduplicated', again.receipt.duplicate === true && again.receipt.event_id === first.receipt.event_id);
    check('Mail has exactly one new message', (await s.mailInfra.call('env.snapshot')).snapshot.data.messages.length === mailBefore + 1);

    // 2. Reset Ladlebox but not Mail, then re-create the same notice.
    v = (await s.ladlebox.call('env.snapshot')).version;
    check('Ladlebox resets', (await s.ladlebox.call('env.reset', {expected_version: v})).status === 'ready');
    v = (await s.ladlebox.call('env.snapshot')).version;
    await s.ladlebox.call('env.apply_event', {expected_version: v, event});
    const [after] = await s.publish();
    check('The re-created notice has the same notice ID', after.notice_id === first.notice_id);
    check('After a reset it is not dropped as a duplicate', after.receipt.status === 'committed' && !after.receipt.duplicate && after.receipt.event_id !== first.receipt.event_id, after.receipt);
    check('Mail now has both messages', (await s.mailInfra.call('env.snapshot')).snapshot.data.messages.length === mailBefore + 2);
  } finally { await s.close(); }

  // 3. A missing grant is rejected visibly, with both Apps unchanged.
  const ng = await open('ladlebox-mail-nogrant', {grant: false});
  try {
    const v = (await ng.ladlebox.call('env.snapshot')).version;
    await ng.ladlebox.call('env.apply_event', {expected_version: v, event});
    const lb = JSON.stringify((await ng.ladlebox.call('env.snapshot')).snapshot.data), mb = JSON.stringify((await ng.mailInfra.call('env.snapshot')).snapshot.data);
    const [r] = await ng.publish();
    check('Without an allowed_recipients grant the publish is rejected', r.receipt.status === 'rejected' && r.receipt.code === 'recipient_not_authorized', r.receipt);
    check('Ladlebox and Mail are unchanged by the rejection', JSON.stringify((await ng.ladlebox.call('env.snapshot')).snapshot.data) === lb && JSON.stringify((await ng.mailInfra.call('env.snapshot')).snapshot.data) === mb);
  } finally { await ng.close(); }

  // 4. A drifted pinned copy is rejected rather than accepted at publish time.
  const drift = await open('ladlebox-mail-drift', {mutateSchema: s => ({...s, title: s.title + ' (edited copy)'})});
  try {
    const v = (await drift.ladlebox.call('env.snapshot')).version;
    await drift.ladlebox.call('env.apply_event', {expected_version: v, event});
    const [r] = await drift.publish();
    check('A drifted schema copy is rejected as an incompatible contract', r.receipt.status === 'rejected' && r.receipt.code === 'incompatible_contract', r.receipt);
  } finally { await drift.close(); }

  // 5. Missing Mail fails loudly.
  const saved = process.env.PALE_MAIL_APP;
  process.env.PALE_MAIL_APP = path.join(__dirname, 'no-such-mail');
  let missing = null;
  try { await open('ladlebox-mail-missing'); } catch (e) { missing = e; }
  if (saved === undefined) delete process.env.PALE_MAIL_APP; else process.env.PALE_MAIL_APP = saved;
  check('Missing Mail fails with a clear error', missing?.code === 'missing_dependency', missing?.message);

  console.log(results.map(r => `${r.status === 'passed' ? '✔' : '✖'} ${r.name}`).join('\n'));
  console.log(`PASS: ${results.length} Ladlebox → Mail checks.`);
})().catch(e => { console.log(results.map(r => `${r.status === 'passed' ? '✔' : '✖'} ${r.name}`).join('\n')); console.error(e.message); process.exitCode = 1; });
