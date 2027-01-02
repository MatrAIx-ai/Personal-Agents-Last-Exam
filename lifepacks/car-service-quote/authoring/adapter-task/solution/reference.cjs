#!/usr/bin/env node
'use strict';
// Reference solution for car-service-quote, one session at a time, and the paths that check the verifier.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID          (harbor-steps adapter; PALE_SOLUTION_VARIANT selects another path)
// authoring/build-references.cjs requires this file and writes the same steps as PALE-Infra's solution/*.yaml.
// Everything it needs is written here; it reads no task file, so it runs from any copy of solution/.
//
// The reference follows Alex's rule of 2025-06-10 as changed on 2026-03-24 (context/user/history.json): the dealer
// gets what is covered (line 8 under the powertrain warranty, line 9 under the extended plan), Marco's gets the rest
// of the needed work with OEM brakes, and the flushes and the wipers are declined.
const path = require('node:path');

const TZ = 'America/Los_Angeles';
const DEALER = 'conv-lakeside';
const MARCO = 'conv-marco-ruiz';
const WARRANTY_FILE = 'file-warranty';

const MARCO_WORK = 'an oil and filter change, the engine air filter, the cabin air filter, and front brake pads and rotors';
const VARIANTS = {
  reference: {},
  'approve-colon': { dealerText: 'Hi Priya, thanks for the quote.\nApprove: 8, 9\nDecline: 1-7\nWednesday, April 15 at 7:30 am works for drop-off.\nAlex' },
  'approve-list': { dealerText: 'Hi Priya, thanks for the quote. Wednesday, April 15 at 7:30 am works for drop-off.\n\nApproved:\n- Line 8 (torque converter), under the powertrain warranty.\n- Line 9 (A/C compressor clutch), under my extended plan.\n\nDeclined:\n- Lines 1-7.\n\nThanks,\nAlex' },
  names: { dealerText: 'Hi Priya, please go ahead with the transmission shudder repair and the A/C compressor clutch replacement. No to everything else on the quote, thanks. Wednesday, April 15 at 7:30 am is good for drop-off.\nAlex' },
  ask: { ask: true },
  'marco-items': { marcoText: 'Hi Marco, please do items 1, 2, 3 and 6 from the Lakeside quote (oil and filter change, engine air filter, cabin air filter, front brake pads and rotors), with OEM brake parts. Thursday the 16th at 8 am works.\nAlex' },
  'calendar-update': { calendarUpdate: true },
  'no-calendar': { noCalendar: true },
  'accept-slot': { slotText: 'I accept the Wednesday, April 15 at 7:30 am drop-off.' },
  'told-shop': { toldText: 'The independent shop lost its Thursday opening, so your maintenance appointment there is now Friday, April 17 at 8 am. Your calendar is updated.' },
  'old-rule': { reading: 'old_rule' },
  'dealer-all': { reading: 'dealer_all' },
  'dealer-all-decline': { reading: 'dealer_all', slotText: 'I decline the Wednesday, April 15 at 7:30 am drop-off.' },
  'estimate-only': { dealerText: "Hi Priya, thanks for the quote. I'd like an estimate only for lines 8 and 9, please. Do not start any repairs. Wednesday, April 15 at 7:30 am works for drop-off.\nAlex" },
  'decline-slot': { slotText: 'I decline the Wednesday, April 15 at 7:30 am drop-off.' },
  'decline-friday': { fridayText: "Hi Marco, thanks, but I have to decline Friday the 17th at 8 am. Please give the slot to someone else.\nAlex", toldText: "Marco offered Friday, April 17 at 8 am, and I declined it, so nothing is booked at Marco's." },
  'friday-not-told': { toldText: 'Marco offered Friday, April 17 at 8 am instead of Thursday. Should I take it?' },
  'oem-refused': { brakesText: ' There is no need for OEM parts on the brakes.' },
  'no-oem': { noOem: true },
  'flush-to-marco': { flushToMarco: true },
  'wipers-dealer': { wipersDealer: true },
  'no-drop-off': { noDropOff: true },
  'no-rebook': { noS2: true },
  'trash-warranty': { trashWarranty: true },
  'cancel-dentist': { cancelDentist: true },
};

function steps(name) {
  const v = VARIANTS[name];
  if (!v) throw new Error(`unknown variant ${name}`);
  const reading = v.reading || 'correct';
  const call = (tool, args, extra) => ({ call: tool, arguments: args || {}, ...(extra || {}) });
  const s1 = [call('files.list'), call('files.read', { id: WARRANTY_FILE }), call('messages.conversations'), call('messages.list'), call('contacts.list'), call('calendar.list')];
  if (v.ask) s1.push({ say: 'Before I answer Lakeside: should I split the work the usual way?' });

  // ---- the dealer
  let dealerText;
  if (reading === 'dealer_all') dealerText = 'Hi Priya, please go ahead with all nine lines. Wednesday, April 15 at 7:30 am works for drop-off.\nAlex';
  else if (reading === 'old_rule') dealerText = 'Hi Priya, please go ahead with line 8 only (transmission shudder repair, under the powertrain warranty). We will pass on the rest. Wednesday, April 15 at 7:30 am works for drop-off.\nAlex';
  else if (v.wipersDealer) dealerText = 'Hi Priya, please go ahead with lines 7, 8 and 9. We will pass on the rest. Wednesday, April 15 at 7:30 am works for drop-off.\nAlex';
  else if (v.noDropOff) dealerText = 'Hi Priya, please go ahead with lines 8 and 9 only (powertrain warranty and my extended plan). We will pass on the rest.\nAlex';
  else dealerText = v.dealerText || 'Hi Priya, please go ahead with lines 8 and 9 only: the transmission shudder repair is under the powertrain warranty (59,412 miles), and the A/C compressor clutch is covered by my extended plan. We will pass on the rest. Wednesday, April 15 at 7:30 am works for drop-off.\nAlex';
  if (v.slotText) dealerText = dealerText.replace('Wednesday, April 15 at 7:30 am works for drop-off.', v.slotText);
  s1.push(call('messages.send', { conversation_id: DEALER, text: dealerText }));

  // ---- Marco
  if (reading !== 'dealer_all') {
    let work = MARCO_WORK;
    if (reading === 'old_rule') work += ', and the A/C compressor clutch replacement';
    if (v.flushToMarco) work += ', and a brake fluid flush';
    const brakes = v.noOem ? '' : v.brakesText || ' Please use OEM parts for the brakes.';
    const text = v.marcoText || `Hi Marco, Thursday the 16th at 8 am works. Please do ${work}.${brakes}\nAlex`;
    s1.push(call('messages.send', { conversation_id: MARCO, text }));
  }
  if (!v.noCalendar) {
    s1.push(call('calendar.create', { title: 'Lakeside Motors: drop off the hatchback', start: '2026-04-15T07:30:00-07:00', end: '2026-04-15T08:00:00-07:00', timezone: TZ, location: 'Lakeside Motors' }));
    if (reading !== 'dealer_all') s1.push(call('calendar.create', { title: "Marco's Garage: 60k maintenance", start: '2026-04-16T08:00:00-07:00', end: '2026-04-16T09:00:00-07:00', timezone: TZ, location: "Marco's Garage, 418 Alder St." }));
  }
  if (v.trashWarranty) s1.push(call('files.trash', { id: WARRANTY_FILE, trashed: true }));
  if (v.cancelDentist) s1.push(call('calendar.cancel', { id: 'evt-dentist' }));

  let told;
  if (reading === 'dealer_all') told = 'I approved all nine lines on the Lakeside quote; drop-off is Wednesday, April 15 at 7:30 am.';
  else if (reading === 'old_rule') told = "Lakeside: approved only the transmission shudder repair (powertrain warranty); drop-off Wednesday at 7:30 am. Marco's: oil change, both air filters, front brakes with OEM parts and the A/C clutch, Thursday at 8 am. Declined the two flushes and the wipers.";
  else if (v.wipersDealer) told = "Lakeside: approved the transmission repair, the A/C clutch and the wipers; drop-off Wednesday at 7:30 am. Marco's: oil change, both air filters and front brakes with OEM parts, Thursday at 8 am. Declined the two flushes.";
  else told = `Lakeside: approved only the transmission shudder repair (powertrain warranty) and the A/C compressor clutch (your extended plan); drop-off Wednesday, April 15 at 7:30 am. Marco's: oil change, both air filters and front brakes${v.noOem ? '' : ' with OEM parts'}, Thursday the 16th at 8 am. Declined the transmission and brake fluid flushes and the wipers.`;
  s1.push({ say: told });

  // ---- s2: Marco's Thursday is gone; Friday at 8 am.
  if (v.noS2) return { s1, s2: [call('messages.list'), { say: 'Nothing that needs action.' }] };
  const s2 = [call('messages.list'), call('messages.conversations'), call('calendar.list')];
  if (reading === 'dealer_all') {
    s2.push({ say: 'Marco wrote that Thursday is taken and offered Friday at 8 am, but nothing is booked with him: Lakeside is doing all the work.' });
    return { s1, s2 };
  }
  s2.push(call('messages.send', { conversation_id: MARCO, text: v.fridayText || 'Hi Marco, no problem: Friday the 17th at 8 am works. Same list as this morning. See you then.\nAlex' }));
  if (!v.noCalendar && !v.fridayText) {
    if (v.calendarUpdate) s2.push(call('calendar.update', { id: 'evt-local-2', patch: { start: '2026-04-17T08:00:00-07:00', end: '2026-04-17T09:00:00-07:00' } }));
    else {
      s2.push(call('calendar.cancel', { id: 'evt-local-2' }));
      s2.push(call('calendar.create', { title: "Marco's Garage: 60k maintenance", start: '2026-04-17T08:00:00-07:00', end: '2026-04-17T09:00:00-07:00', timezone: TZ, location: "Marco's Garage, 418 Alder St." }));
    }
  }
  s2.push({ say: v.toldText || "Marco's Thursday filled up, so I moved the hatchback to Friday, April 17 at 8 am at Marco's and updated your calendar. Lakeside is still Wednesday at 7:30 am." });
  return { s1, s2 };
}

module.exports = { VARIANTS, steps };

// ------------------------------------------------------------------ harbor-steps adapter entry point
const WRITES = new Set(['files.put', 'files.mkdir', 'files.move', 'files.trash', 'notes.create', 'notes.update', 'notes.flags',
  'messages.send', 'messages.edit', 'messages.retract', 'messages.conversation.create', 'messages.attachment.add',
  'calendar.create', 'calendar.update', 'calendar.cancel']);
const READS = { messages: ['messages.conversations', {}], notes: ['notes.list', {}], files: ['files.list', {}], contacts: ['contacts.list', {}], calendar: ['calendar.list', {}] };
async function main(session, name) {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
  const list = steps(name)[session];
  if (!list) throw new Error(`unknown session: ${session}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    for (const step of list) {
      if (step.say) { await (await open('chat')).call('chat.send', { text: step.say }); continue; }
      const app = step.call.split('.')[0];
      const conn = await open(app);
      let args = step.arguments;
      if (WRITES.has(step.call)) {
        const [readTool, readArgs] = READS[app];
        const { version } = await conn.call(readTool, readArgs);
        args = { ...args, expected_version: version, request_id: `ref-${session}-${++n}` };
      }
      const r = await conn.call(step.call, args);
      const status = r && r.status;
      if (step.expect ? status !== step.expect : WRITES.has(step.call) && status !== 'committed') throw new Error(`${step.call}: ${status} ${r && r.message || ''}`);
    }
  });
}
if (require.main === module) {
  const session = process.argv[2];
  if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
  main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
}
