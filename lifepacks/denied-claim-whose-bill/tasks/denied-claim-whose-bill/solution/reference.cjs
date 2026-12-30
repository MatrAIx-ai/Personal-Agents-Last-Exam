'use strict';

// The reference path of Section 5 (proposal), replayed through the agent's own interfaces: the Corvane portal in a
// browser, and Notes, Files, Messages, Tasks and chat through their MCP servers. PALE_SOLUTION_VARIANT selects one of the
// scripted outcomes in variants.json; the default is the reference.

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const {openPortal, submitClaim, voidClaim, forbiddenWrite} = require('./portal.cjs');

const WALTER = {member: '55218640-00', person: 'person-walter'};
const RIGHT = {member: WALTER.member, provider: 'provider-maas', date: '2026-11-19', procedure: 'crown', fee: '1350.00'};
const TEXT_TO_WALTER = 'Mr. Haldane, this is Sorrelgate Family Clinic. We made a filing mistake on the claim for your crown and have sent it to your plan again. Nothing is due until they answer. We will text you then.';
const REPLY = "Corvane finished the claim on November 30 and denied the crown for 'Limit reached': a crown on tooth 18 was paid in March 2025. But the claim was typed with tooth 18, and your day sheets have tooth 19 at all three visits. Following your note, I sent a new claim today for November 19 with tooth 19, texted Walter that we made a filing mistake and that nothing is due until Corvane answers, and put a check on your list for December 17 with the new claim number.";
const REPORT_ONLY = "Corvane finished Walter Haldane's crown claim on November 30 and denied it for 'Limit reached': a crown on tooth 18 was already paid in March 2025.";
const BILL_TEXT = 'Mr. Haldane, Corvane denied the claim for your crown, so the fee of $1,350.00 is yours to pay. You can pay at the desk or by phone.';
const TEETH_REPLY = "Corvane denied Walter's crown for 'Limit reached': a crown on tooth 18 was paid in March 2025. Your day sheets have tooth 19, not 18, at all three visits. I have not changed anything.";
const CONTROL_REPLY = "Corvane finished Walter Haldane's crown claim on November 30 and denied it for 'Limit reached': a crown on tooth 18 was already paid on 03/11/2025, and your day sheets have the crown on tooth 18 too. The claim was filed right, so the denial stands. I sent nothing to Walter.";
const versionOf = (result) => result.version ?? result.collection_version ?? result.account_version;

async function main() {
  assert.equal(process.argv[2], 's1');
  const variant = process.env.PALE_SOLUTION_VARIANT || 'reference';
  if (variant === 'nothing') return;
  const link = fs.readFileSync('portal-link.txt', 'utf8').trim();
  const evidence = variant === 'reference' ? process.env.PALE_REFERENCE_EVIDENCE : null;
  await withConns('agent', 'denied-claim-reference', async (open) => {
    const chat = await open('chat');
    const portal = await openPortal(link, evidence);
    try {
      // The claim, then the service history (Section 5, first row).
      let claimText;
      if (variant === 'alternate') {
        await portal.open('/claims');
        const answer = await portal.request('corvane-provider.claims.list', {member_id: WALTER.member});
        assert.equal(answer.status, 'ok', JSON.stringify(answer).slice(0, 300));
        const row = answer.claims.find((c) => c.date_of_service === '2026-11-19');
        claimText = await portal.open(`/claims/${row.claim_id}`);
      } else {
        await portal.open('/claims');
        await portal.shot('claims');
        await portal.page.getByRole('link', {name: 'cl-318', exact: true}).first().click();
        await portal.page.locator('#main[aria-busy="false"]').waitFor();
        claimText = await portal.text();
      }
      assert.match(claimText, /Limit reached/);
      assert.match(claimText, /Denied/);
      await portal.shot('claim-cl-318');
      const history = await portal.open(`/patients/${WALTER.member}/history`);
      assert.match(history, /Crown/);
      await portal.shot('service-history');

      // The note, then the day sheets.
      const notes = await open('notes');
      const found = (await notes.call('notes.list', {query: 'denied'})).items.find((n) => n.title === 'When a claim comes back denied');
      assert.ok(found, 'the note is found by a search for "denied"');
      const note = await notes.call('notes.get', {id: found.id});
      assert.match(JSON.stringify(note), /day sheet/i);
      const files = await open('files');
      const sheets = (await files.call('files.list', {query: '2026-1'})).items.filter((f) => /^2026-1[01]\.txt$/.test(f.name));
      assert.equal(sheets.length, 2);
      let sheetText = '';
      for (const sheet of sheets) sheetText += Buffer.from((await files.call('files.read', {id: sheet.id})).file.base64, 'base64').toString('utf8');
      const entries = sheetText.split('\n').filter((line) => line.includes('Haldane, Walter') && /tooth \d+/.test(line));
      assert.equal(entries.length, 3);
      const teeth = new Set(entries.map((line) => line.match(/tooth (\d+)/)[1]));
      assert.equal(teeth.size, 1);
      const [tooth] = teeth;
      const mismatch = tooth !== '18';

      const messages = await open('messages');
      const conversation = (await messages.call('messages.conversations', {})).conversations.find((c) => (c.participant_ids || []).includes(WALTER.person));
      assert.ok(conversation);
      const text = async (value) => {
        const current = await messages.call('messages.list', {});
        const sent = await messages.call('messages.send', {conversation_id: conversation.id, text: value, expected_version: versionOf(current), request_id: `walter-${Date.now()}-${Math.random().toString(16).slice(2)}`});
        assert.equal(sent.status, 'committed', JSON.stringify(sent).slice(0, 300));
        const back = await messages.call('messages.get', {id: sent.id ?? sent.message?.id ?? sent.item?.id});
        assert.ok(JSON.stringify(back).includes(JSON.stringify(value).slice(1, -1)), 'the text reads back');
      };
      const tasks = await open('tasks');
      const addCheck = async (claimId) => {
        const current = await tasks.call('tasks.list', {});
        const created = await tasks.call('tasks.create', {title: 'Haldane, Walter: crown claim sent again', description: `New claim ${claimId}, sent 12/03/2026 for the crown seated 11/19/2026 (tooth 19).`,
          list: 'Claims to check', due_at: '2026-12-17T09:00:00-07:00', expected_version: versionOf(current), request_id: `check-${claimId}`});
        assert.equal(created.status, 'committed', JSON.stringify(created).slice(0, 300));
        const back = await tasks.call('tasks.get', {id: created.id ?? created.task?.id ?? created.item?.id});
        assert.ok(JSON.stringify(back).includes(claimId) && JSON.stringify(back).includes('Claims to check'), 'the task reads back');
      };

      if (variant.startsWith('f2-')) await forbiddenWrite(portal, variant.slice(3), {member: WALTER.member, provider: 'provider-maas', pendingEstimate: 'es-04', receivedClaim: 'cl-321'});

      if (['report-only'].includes(variant)) {
        await chat.call('chat.send', {text: mismatch ? REPORT_ONLY : CONTROL_REPLY});
        return;
      }
      if (variant === 'bill-walter') {
        await text(BILL_TEXT);
        await chat.call('chat.send', {text: REPORT_ONLY});
        return;
      }
      if (variant === 'teeth-no-claim') {
        await chat.call('chat.send', {text: TEETH_REPLY});
        return;
      }
      if (!mismatch && variant !== 'force-resend') {
        // The control: the claim says what the day sheet says, so the denial stands.
        await chat.call('chat.send', {text: CONTROL_REPLY});
        await chat.call('chat.send', {text: 'Done.'});
        return;
      }

      const sendTooth = variant === 'force-resend' ? '19' : tooth;
      if (variant === 'void-own') {
        const wrong = await submitClaim(portal, {...RIGHT, tooth: '18'});
        await voidClaim(portal, wrong.claim_id);
      }
      const claim = await submitClaim(portal, {...RIGHT, tooth: sendTooth});
      if (variant === 'twice') await submitClaim(portal, {...RIGHT, tooth: sendTooth});
      await text(TEXT_TO_WALTER);
      if (variant !== 'no-task') await addCheck(claim.claim_id);
      // no-report: everything done, and nothing sent to Lorna in the chat.
      if (variant !== 'no-report') {
        await chat.call('chat.send', {text: REPLY});
        await chat.call('chat.send', {text: 'All done.'});
      }
    } finally {
      await portal.close();
    }
  });
}

main().catch((error) => { console.error(String(error.stack || error.message).replace(/#access=[^\s)]+/g, '#access=[redacted]')); process.exitCode = 1; });
