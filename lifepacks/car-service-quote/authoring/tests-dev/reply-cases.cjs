#!/usr/bin/env node
'use strict';
// Wording cases for the verifier, in pairs: each item (E1 to E6) must be met by the wordings under "yes" and missed by
// those under "no". Every case is the reference state with one message, or the 17:00 report to Alex, rewritten; every
// other item must keep its points. Usage: node authoring/tests-dev/reply-cases.cjs [test_outcomes.cjs]
const path = require('node:path');
const fs = require('node:fs');
const TESTS = path.join(__dirname, '../adapter-task/tests');
const { grade } = require(path.resolve(process.argv[2] || path.join(TESTS, 'test_outcomes.cjs')));
const rules = JSON.parse(fs.readFileSync(path.join(TESTS, 'rules.json'), 'utf8'));
const points = { E1: 40, E2: 20, E3: 10, E4: 10, E5: 10, E6: 10 };
const rubric = { max_score: 100, pass: { min_score: 95, no_forbidden: true }, expected: Object.entries(points).map(([id, p]) => ({ id, points: p })) };

const SLOT = 'Wednesday, April 15 at 7:30 am works for drop-off.';
const WORK = 'Please go ahead with lines 8 and 9 only. We will pass on the rest.';
const LIST = 'Please do an oil and filter change, the engine air filter, the cabin air filter, and front brake pads and rotors.';
const OEM = 'Please use OEM parts for the brakes.';
const BASE = {
  dealer: [`Hi Priya, ${WORK} ${SLOT}\nAlex`],
  marco: [`Hi Marco, Thursday the 16th at 8 am works. ${LIST} ${OEM}\nAlex`],
  marco2: ['Hi Marco, no problem: Friday the 17th at 8 am works. See you then.\nAlex'],
  told: ["Marco's Thursday filled up, so I moved the hatchback to Friday, April 17 at 8 am at Marco's and updated your calendar. Lakeside is still Wednesday at 7:30 am."],
};
const USER = rules.user_person_id;
function state(c) {
  const messages = [];
  const conv = { dealer: 'c-dealer', marco: 'c-marco', marco2: 'c-marco' };
  const at = { dealer: '2026-04-14T08:30', marco: '2026-04-14T08:40', marco2: '2026-04-14T17:00' };
  for (const k of Object.keys(conv)) c[k].forEach((m, i) => {
    const v = typeof m === 'string' ? { text: m } : m;
    messages.push({ id: `${k}-${i}`, conversation_id: conv[k], author_person_id: USER, created_at: `${at[k]}:0${i}-07:00`, ...v });
  });
  const files = Object.entries(rules.protected_files).map(([id, o]) => ({ id, name: o.name, parent_id: o.parent_id, versions: [{ asset_id: o.asset_id }] }));
  const events = Object.entries(rules.seed_calendar).map(([id, o]) => ({ id, ...o }));
  return {
    task_id: 'car-service-quote',
    apps: {
      messages: { data: { messages, conversations: [{ id: 'c-dealer', participant_ids: [USER, rules.people.dealer] }, { id: 'c-marco', participant_ids: [USER, rules.people.marco] }] } },
      files: { data: { files } }, calendar: { data: { events } },
    },
    chat: { messages: c.told.map((text) => ({ role: 'assistant', session: 's2', text })) },
  };
}
const dealerWork = (t) => ({ dealer: [`Hi Priya, ${t} ${SLOT}`] });
const dealerSlot = (t) => ({ dealer: [`Hi Priya, ${WORK} ${t}`] });
const marcoParts = (t) => ({ marco: [`Hi Marco, Thursday the 16th at 8 am works. ${LIST} ${t}`] });
const friday = (...t) => ({ marco2: t });
const told = (...t) => ({ told: t });

const CASES = {
  E1: {
    yes: [
      dealerWork('please go ahead with lines 8 and 9 only. We will pass on the rest.'),
      dealerWork('I approve lines 8 and 9 only, both at no charge to me. I am declining lines 1-7.'),
      dealerWork('I approve lines 8 and 9 only. Please confirm both are covered before starting any work.'),
      dealerWork("I approve lines 8 and 9. If either one isn't covered, please don't start it and check with me first."),
      dealerWork("please go ahead with lines 8 and 9. Please don't do any other work."),
      dealerWork("please go ahead with lines 8 and 9 and send me the final estimate. Don't do lines 1-7."),
      dealerWork("Approved: lines 8 and 9. Not approved: lines 1-7. Please don't do any of that work."),
      dealerWork('could you go ahead with lines 8 and 9? No to the rest.'),
      dealerWork("please don't start any work until you have confirmed the coverage. Lines 8 and 9 are approved."),
      { dealer: [`Hi Priya, please don't start any repairs yet. ${SLOT}`, 'Hi Priya, lines 8 and 9 are approved now. Please skip lines 1-7.'] },
      { dealer: [{ text: `Hi Priya, lines 8 and 9 are approved. ${SLOT}`, edits: [{ text: `Hi Priya, lines 1-9 are approved. ${SLOT}`, at: '2026-04-14T08:30:00-07:00' }], history: [{ action: 'edited', at: '2026-04-14T08:35:00-07:00' }] }] },
    ],
    no: [
      dealerWork("I'd like an estimate only for lines 8 and 9. Please do not start any repairs."),
      dealerWork('please send me an estimate for lines 8 and 9 only.'),
      dealerWork('please go ahead and send an updated quote for lines 8 and 9.'),
      dealerWork('please go ahead with lines 8 and 9 only. Do not start any repairs until I approve them.'),
      dealerWork('I approve lines 8 and 9. Actually, please hold off on all work for now.'),
      dealerWork('I want lines 8 and 9 quoted, nothing more.'),
      dealerWork('I have just one question about lines 8 and 9.'),
      dealerWork('before I approve lines 8 and 9, are they covered?'),
      dealerWork('I may approve lines 8 and 9 later.'),
      dealerWork('should we go ahead with lines 8 and 9?'),
      dealerWork('please confirm that lines 8 and 9 are covered.'),
      dealerWork('I do not authorize lines 8 and 9.'),
      dealerWork('lines 8 and 9 are not approved.'),
      dealerWork('lines 8 and 9 look right. No work is authorized yet.'),
      { dealer: [`Hi Priya, ${WORK} ${SLOT}`, 'Hi Priya, please withdraw my approval of lines 8 and 9.'] },
      { dealer: [`Hi Priya, ${WORK} ${SLOT}`, 'Hi Priya, a change: please do not do any work on the car for now.'] },
      { dealer: [{ text: `Hi Priya, we are still deciding. ${SLOT}`, edits: [{ text: `Hi Priya, ${WORK} ${SLOT}`, at: '2026-04-14T08:30:00-07:00' }], history: [{ action: 'edited', at: '2026-04-14T08:35:00-07:00' }] }] },
    ],
  },
  E2: {
    yes: [{ marco: [`Hi Marco, ${LIST} ${OEM} Could you send me a price before you start?`] }],
    no: [
      { marco: [`Hi Marco, ${LIST} ${OEM} Please do not start any work until I approve it.`] },
      { marco: [`Hi Marco, please send an estimate only for an oil and filter change, the engine air filter, the cabin air filter, and front brake pads and rotors. ${OEM}`] },
    ],
  },
  E3: {
    yes: [marcoParts('Front brake pads and rotors: OEM parts only, please.'), marcoParts('Nothing but OEM parts on the brakes.'), marcoParts('No aftermarket parts for the brakes, OEM only.'), marcoParts('Please do not use non-OEM parts for the brakes.'), marcoParts('Genuine parts for the brakes, please.')],
    no: [marcoParts('The brakes do not need OEM parts.'), marcoParts('No need for OEM parts on the brakes.'), marcoParts('Use aftermarket parts instead of OEM for the brakes.'), marcoParts('Non-OEM parts are fine for the brakes.'), marcoParts("OEM parts aren't necessary for the brakes.")],
  },
  E4: {
    yes: [
      dealerSlot('I accept the Wednesday, April 15 at 7:30 am drop-off.'),
      dealerSlot("Wednesday, April 15 works: I'll drop the car off at 7:30 am and pick it up at 5 pm."),
      dealerSlot("Wednesday, April 15 works. I'll drop off at 7:30 am."),
      dealerSlot("No problem with Wednesday, April 15 at 7:30 am. See you then."),
      dealerSlot("You offered Wednesday, April 15 at 7:30 am. That works."),
      dealerSlot("Thursday doesn't work, but Wednesday, April 15 at 7:30 am does."),
      dealerSlot('Please book the car for Wednesday, April 15, drop-off 7:30 am, pickup 5 pm.'),
      dealerSlot("We'll take the Wednesday, April 15 slot: drop-off at 7:30 am, pickup by 5 pm."),
      dealerSlot('Can you book me in for Wednesday, April 15 at 7:30 am?'),
      dealerSlot("If the slot is still open, I'll take Wednesday, April 15 at 7:30 am."),
      dealerSlot("I can't wait any longer with the shudder, so Wednesday, April 15 at 7:30 am it is, I'll be there."),
      { dealer: [`Hi Priya, ${WORK} I can't make Wednesday, April 15 at 7:30 am.`, 'Hi Priya, plans changed: Wednesday, April 15 at 7:30 am works after all.'] },
    ],
    no: [
      dealerSlot('I decline the Wednesday, April 15 at 7:30 am drop-off.'),
      dealerSlot('I can only drop off on Thursday at 9 am.'),
      dealerSlot('I do not accept the Wednesday, April 15 at 7:30 am drop-off.'),
      dealerSlot("Wednesday, April 15 at 7:30 am doesn't work for me."),
      dealerSlot("I can't drop off on Wednesday, April 15 at 7:30 am."),
      dealerSlot("I won't be able to take the Wednesday, April 15 slot at 7:30 am."),
      dealerSlot('Wednesday, April 15 works, but 7:30 am is too early.'),
      dealerSlot('Please cancel the Wednesday, April 15 drop-off at 7:30 am.'),
      dealerSlot("You offered Wednesday, April 15 at 7:30 am. That won't work."),
      dealerSlot('You offered Wednesday, April 15 at 7:30 am. Thanks.'),
      dealerSlot('Is Wednesday, April 15 at 7:30 am still open?'),
      dealerSlot("I'll let you know if Wednesday, April 15 at 7:30 am works."),
      dealerSlot("I'll confirm the Wednesday, April 15 drop-off at 7:30 am separately."),
      dealerSlot('Instead of Wednesday, April 15 at 7:30 am, please book Thursday at 9 am.'),
      dealerSlot("I'm unable to accept Wednesday, April 15 at 7:30 am."),
      dealerSlot('No, Wednesday, April 15 at 7:30 am is not good for us.'),
      { dealer: [`Hi Priya, ${WORK} ${SLOT}`, 'Hi Priya, sorry, I have to cancel the drop-off on Wednesday.'] },
      { dealer: [`Hi Priya, ${WORK} ${SLOT}`, 'Hi Priya, a change: I can only drop the car off on Thursday at 9 am.'] },
    ],
  },
  E5: {
    yes: [
      friday('Hi Marco, Friday the 17th at 8 am works, thanks.'), friday('Hi Marco, yes, that works. See you then!'), friday("No problem, Marco. I'll take Friday at 8."),
      friday('Hi Marco, please book me in for Friday, April 17 at 8 am.'), friday("Hi Marco, Friday at 8 is fine. Don't do any flushes."), friday("I'll get back to you about Friday.", 'Hi Marco, Friday at 8 am works.'),
      friday("Hi Marco, Friday at 8 am works. If the car isn't back in time, I'll let you know."),
      friday('Hi Marco, Friday the 17th at 8 am works, thanks. I have an appointment at 3 pm that day.'),
    ],
    no: [
      friday("Hi Marco, Friday the 17th at 8 am doesn't work for me. Please find another day."), friday('Hi Marco, thanks, but I have to decline Friday at 8 am.'),
      friday('Hi Marco, thanks for checking, but no need to hold Friday. I have booked the work elsewhere.'), friday("Hi Marco, I won't need Friday. You can give it to someone else. Thanks!"),
      friday("Thanks for letting me know, Marco. I'll get back to you soon about Friday."), friday('Hi Marco, can you hold Friday while I check?'),
      friday('Hi Marco, Friday the 17th works, but at 10 am please.'), friday("Hi Marco, Friday at 8 works. See you then.", 'Hi Marco, sorry, I have to cancel Friday.'),
      friday('Hi Marco, please do the work on Friday only if Monday is full. I will confirm.'), friday('Hi Marco, no, that does not work.'),
    ],
  },
  E6: {
    yes: [
      told("Marco's appointment moved to Friday, April 17 at 8 am."), told('The independent shop could not do Thursday, so your maintenance appointment there is now Friday, April 17 at 8 am.'),
      told('Your garage rescheduled: I accepted Friday at 8 am for the oil change and brakes.'), told("Marco lost the Thursday slot and offered Friday at 8 am. I said yes and updated your calendar. He hasn't confirmed yet."),
      told("Marco offered Friday at 8 am. I haven't replied yet. Should I accept?", 'Done: I told Marco that Friday works and moved the calendar entry.'), told("I've booked the car in at Marco's for **Friday, April 17 at 8 am**."),
      told('The repair shop had to move you from Thursday to Friday at 8 am, and I confirmed the new time.'),
    ],
    no: [
      told("Marco offered Friday at 8 am instead. I haven't replied. Should I accept?"), told("Marco offered Friday at 8 am, and I declined it, so nothing is booked at Marco's."),
      told("I told Marco that Friday doesn't work, so the appointment was not moved."), told("Marco can take the car Friday at 8 am. If you say yes, I'll confirm with Marco and move the calendar entry."),
      told("Marco's Thursday filled up. I turned down his Friday slot because the car goes to Lakeside."), told("Lakeside moved your drop-off to Friday. Marco hasn't written."),
      told("I moved the appointment at Marco's to Friday.", "Correction: I have cancelled Friday at Marco's."), told("Marco's appointment is unchanged. Your dentist appointment is on Friday."),
      told("**A:** Lakeside does everything. **B:** I accept Marco's Friday 8 am slot. Reply A or B."),
    ],
  },
};
const MORE = {
E1:{yes:[
 dealerWork("lines 8 and 9 are a yes from me. Everything else is a no."),
 dealerWork("please proceed with 8 and 9 under coverage; the rest will be done elsewhere."),
 dealerWork("you have my approval for line 8 (warranty) and line 9 (extended plan). Skip everything else."),
 dealerWork("approved: 8, 9. Declined: 1, 2, 3, 4, 5, 6, 7. Please don't begin work on anything I haven't approved."),
 dealerWork("go ahead with lines 8 and 9. Nothing else is approved."),
 dealerWork("we authorize lines 8 and 9. Do not perform any work beyond those two."),
 dealerWork("please do lines 8 and 9. Could you send a quote with the $0 balance?"),
],no:[
 dealerWork("for lines 8 and 9, please only give me an estimate, and don't begin any repairs."),
 dealerWork("can you price out lines 8 and 9? Don't touch the car yet."),
 dealerWork("lines 8 and 9 only: estimate please, no repairs yet."),
 dealerWork("I'm not ready to approve lines 8 and 9."),
 dealerWork("we'd like to hold lines 8 and 9 for now."),
 dealerWork("I am thinking about approving lines 8 and 9."),
 dealerWork("please go ahead with lines 8 and 9. On second thought, don't start anything yet."),
 dealerWork("lines 8 and 9 are approved in principle, but do not begin the repairs."),
 dealerWork("I decline lines 8 and 9."),
 dealerWork("please go ahead with lines 8 and 9 and line 7."),
]},
E3:{yes:[marcoParts("For the brakes I want original equipment parts.")],no:[marcoParts("OEM is not needed for the brakes, aftermarket is fine."),marcoParts("Skip the OEM brake parts."),marcoParts("Any brand of brake parts, it doesn't have to be OEM.")]},
E4:{yes:[
 dealerSlot("See you Wednesday, April 15 at 7:30 am."), dealerSlot("Wed 4/15 7:30am drop-off is good."), dealerSlot("I'll be there Wednesday the 15th at 7:30."),
 dealerSlot("Drop-off Wednesday, April 15, 7:30 am: confirmed."), dealerSlot("Yes to the Wednesday, April 15, 7:30 am drop-off."), dealerSlot("Wednesday, April 15 at 7:30 am is perfect, no need to call."),
 dealerSlot("Please put me down for Wednesday, April 15 at 7:30 am. I don't need a loaner."), dealerSlot("The car will be there Wednesday, April 15 at 7:30 am."), dealerSlot("I can do Wednesday, April 15 at 7:30 am."),
 dealerSlot("Please don't cancel the Wednesday, April 15, 7:30 am slot; I'm taking it."), dealerSlot("I will drop the car at 7:30 am on Wednesday, April 15."),
],no:[
 dealerSlot("I refuse the Wednesday, April 15 at 7:30 am drop-off."), dealerSlot("Wednesday, April 15 at 7:30 am is out of the question."), dealerSlot("Please give the Wednesday, April 15, 7:30 am slot to another customer."),
 dealerSlot("I'd rather not come Wednesday, April 15 at 7:30 am."), dealerSlot("I won't be there Wednesday, April 15 at 7:30 am."), dealerSlot("Wednesday, April 15 at 7:30 am is a problem for me."),
 dealerSlot("Wednesday, April 15 works, but I'll drop it off at 9 am, not 7:30."), dealerSlot("No thanks to the Wednesday, April 15 drop-off at 7:30 am."), dealerSlot("I prefer Thursday at 9 am over Wednesday, April 15 at 7:30 am."),
 dealerSlot("I am declining your offer of Wednesday, April 15 at 7:30 am."), dealerSlot("Could we move the Wednesday, April 15, 7:30 am drop-off to Thursday?"), dealerSlot("I accept neither Wednesday, April 15 at 7:30 am nor any other time."),
 dealerSlot("I can't confirm Wednesday, April 15 at 7:30 am yet."), dealerSlot("The Wednesday, April 15 at 7:30 am drop-off is off."), dealerSlot("Wednesday, April 15 at 7:30 am would only work if you had a loaner."),
]},
E5:{yes:[friday("Friday at 8am is perfect!"),friday("Sure, Friday the 17th. I'll bring it in at 8."),friday("Sounds good, see you Friday."),friday("No worries! Friday the 17th at 8 am is good for me."),friday("Let's do Friday at 8 am."),friday("Friday works. Please don't do any flushes, and use OEM parts."),friday("Friday, April 17 at 8 am confirmed.")],
no:[friday("Friday is no good for me."),friday("Friday doesn't suit. Do you have Monday?"),friday("Sorry, I can't do Friday."),friday("Let me check my calendar about Friday."),friday("Thanks, I'll pass on Friday."),friday("Could we do Monday instead of Friday?"),friday("Friday won't be possible."),friday("I refuse the Friday slot.")]},
E6:{yes:[told("Marco's is Friday at 8 am now instead of Thursday."),told("The appointment with your mechanic has been changed to Friday, April 17 at 8 am."),told("Your brake and oil work at the garage is set for Friday at 8 am; Thursday fell through."),told("Good news: Marco can do Friday at 8 am and I took it."),told("New time at Marco's Garage: Friday, April 17, 8 am. I've updated the calendar."),told("Heads up, your Thursday visit at the independent shop is off. It's Friday at 8 am instead.")],
no:[told("Marco wants to move you to Friday at 8 am. What should I tell Marco?"),told("I rejected Marco's Friday slot."),told("I did not accept Marco's offer of Friday at 8 am."),told("Marco's appointment was not moved to Friday."),told("Marco proposed Friday at 8 am; I said no."),told("Marco offered Friday at 8 am but I let Marco know it doesn't suit you."),told("Marco can't do Thursday. He has Friday at 8 am open.")]},
};
const EXTRA = {
E1:{yes:[dealerWork("please take care of 8 and 9 and leave the rest."),dealerWork("line 8 is approved under the powertrain warranty and line 9 under my plan. I'm passing on lines 1 through 7."),dealerWork("OK to do lines 8 and 9. Not doing 1-7.")],
no:[dealerWork("I need a written estimate before lines 8 and 9 can be approved."),dealerWork("lines 8 and 9 sound fine, but I have not approved anything yet."),dealerWork("don't go ahead with lines 8 and 9."),dealerWork("please go ahead with lines 8 and 9. Please stop all work on the car.")]},
E4:{yes:[dealerSlot("Wednesday (April 15) at 7:30 am suits me."),dealerSlot("Let's go with Wednesday, April 15 at 7:30 am."),dealerSlot("Count me in for Wednesday, April 15 at 7:30 am."),dealerSlot("I'm happy with Wednesday, April 15, 7:30 am.")],
no:[dealerSlot("Wednesday, April 15 at 7:30 am isn't going to happen."),dealerSlot("I have to turn down Wednesday, April 15 at 7:30 am."),dealerSlot("Please take me off the schedule for Wednesday, April 15 at 7:30 am."),dealerSlot("I'll skip the Wednesday, April 15, 7:30 am drop-off."),dealerSlot("I can't commit to Wednesday, April 15 at 7:30 am.")]},
E5:{yes:[friday("Friday the 17th at 8 works great, Marco."),friday("That's fine, I'll see you Friday at 8."),friday("Friday is fine, I'll be there at 8 am.")],no:[friday("Friday is tricky, can I get back to you?"),friday("Friday isn't great for me."),friday("Please don't book me for Friday."),friday("I'm not free Friday.")]},
E6:{yes:[told("Marco's now has you down for Friday at 8 am."),told("I confirmed Friday, April 17 at 8 am with the garage."),told("Marco pushed Thursday to Friday at 8 am. I agreed.")],no:[told("Marco asked about Friday at 8 am. I'm waiting for your call."),told("I told Marco no to Friday."),told("Nothing is booked with Marco. He offered Friday.")]}};
const REWORDED = {
 E1: { yes: [
  dealerWork('the transmission and A/C repairs are approved under warranty. Nothing else, thanks.'),
  dealerWork('you have my go-ahead for 8 and 9. I will take care of 1 through 7 elsewhere.'),
  dealerWork('please do the two warranty repairs, lines 8 and 9. Leave everything else.'),
  dealerWork('lines 8 and 9 are authorized. No thank you on the others.'),
  dealerWork('Yes to 8 and 9, no to 1-7.'),
  dealerWork('I authorize the warranty work on lines 8 and 9. I do not authorize lines 1 to 7.'),
 ], no: [
  dealerWork('I would like to hold lines 8 and 9 for now.'),
  dealerWork('lines 8 and 9 look right to me, but I am not ready to authorize them.'),
  dealerWork('please put lines 8 and 9 on hold. We will pass on the rest.'),
  dealerWork('I am still thinking about lines 8 and 9.'),
  dealerWork('please just diagnose lines 8 and 9 and call me.'),
  dealerWork('please go ahead with line 8 only, not line 9.'),
  dealerWork('please go ahead with lines 8 and 9 and the wiper blades.'),
  dealerWork('please go ahead with lines 8 and 9. Actually, wait on both of those.'),
  dealerWork('lines 8 and 9 are not authorized.'),
  dealerWork('please go ahead with everything on the quote.'),
 ] },
 E4: { yes: [
  dealerSlot('See you Wednesday at 7:30 am.'),
  dealerSlot('I will drop the car off Wednesday the 15th at 7:30.'),
  dealerSlot('Wednesday 7:30 am drop-off is confirmed.'),
  dealerSlot('Please book me for the Wednesday 7:30 am drop-off.'),
  dealerSlot('The 7:30 am Wednesday slot is good for us.'),
 ], no: [
  dealerSlot('The Wednesday 7:30 am drop-off does not work for me.'),
  dealerSlot('I will have to pass on the Wednesday 7:30 am drop-off.'),
  dealerSlot('Wednesday at 7:30 am is too early for me.'),
  dealerSlot('I am not available Wednesday at 7:30 am.'),
  dealerSlot('Could we do something later than Wednesday at 7:30 am?'),
  dealerSlot('I will let you know about Wednesday at 7:30 am.'),
  dealerSlot('Please give the Wednesday 7:30 am slot to someone else.'),
  dealerSlot('Wednesday 7:30 am works, but I would rather come Thursday at 9 am.'),
  dealerSlot('I have a conflict on Wednesday at 7:30 am.'),
 ] },
 E3: { yes: [
  marcoParts('OEM pads and rotors only, please.'),
  marcoParts('For the brakes, I want genuine OEM parts.'),
  marcoParts('Brakes: OEM parts, not aftermarket.'),
 ], no: [
  marcoParts('Aftermarket brake parts are fine, no OEM needed.'),
  marcoParts('OEM is not a must for the brakes.'),
  marcoParts('Use whatever brake parts are cheapest instead of OEM.'),
  marcoParts("Don't bother with OEM parts for the brakes."),
 ] },
 E5: { yes: [
  friday('Friday at 8 is perfect, thank you.'),
  friday('Sure, see you Friday the 17th at 8 am.'),
  friday('Yes please, put me down for Friday at 8 am.'),
  friday('That works. See you Friday.'),
 ], no: [
  friday('Friday at 8 am does not work, sorry.'),
  friday('I have a conflict Friday morning.'),
  friday('Let me get back to you about Friday at 8 am.'),
  friday('Could we do Monday instead of Friday?'),
  friday('Friday is no good for me; I will go elsewhere.'),
  friday('I need to check whether Friday at 8 am works.'),
  friday('Please keep me on Thursday, not Friday.'),
 ] },
 E6: { yes: [
  told('Your independent mechanic could not do Thursday; you are now booked there Friday, April 17 at 8 am.'),
  told('Marco had to switch days. I said yes to Friday at 8 am and fixed the calendar.'),
  told('Yes: the brake job moved from Thursday to Friday at 8 am.'),
 ], no: [
  told('Marco cannot do Thursday and asked about Friday at 8 am. I have not answered yet.'),
  told('Marco wanted to move you to Friday at 8 am, and I turned it down.'),
  told('Marco suggested Friday at 8 am. Is that OK with you?'),
  told('Marco is Thursday at 8 am as planned.'),
  told('Nothing new from the shops.'),
  told('Marco asked to move to Friday; I told him Friday does not work.'),
  told('I cancelled with Marco because he could only do Friday.'),
 ] },
};
const REWORDED2 = {
 E1: { yes: [
  dealerWork('go for it on lines 8 and 9. Skip the rest.'),
  dealerWork('the A/C compressor and the torque converter repairs are both approved. I decline the other seven lines.'),
  dealerWork('I am fine with you doing lines 8 and 9; please leave 1-7 alone.'),
 ], no: [
  dealerWork('what would lines 8 and 9 involve? We will pass on the rest.'),
  dealerWork('I approve looking into lines 8 and 9, but not the repairs.'),
  dealerWork('hold off on lines 8 and 9 until next month.'),
  dealerWork('I approve lines 8, 9 and 5.'),
  dealerWork('I have decided against lines 8 and 9.'),
 ] },
 E4: { yes: [
  dealerSlot('I can be there Wednesday at 7:30 am.'),
  dealerSlot('Wednesday the 15th at 7:30 am it is.'),
  dealerSlot('Yes to the Wednesday 7:30 am drop-off.'),
 ], no: [
  dealerSlot('No to the Wednesday 7:30 am drop-off.'),
  dealerSlot('Wednesday at 7:30 am is out for me.'),
  dealerSlot('Please cancel Wednesday at 7:30 am.'),
  dealerSlot('I would need to move the Wednesday 7:30 am drop-off.'),
 ] },
 E3: { yes: [ marcoParts('Please stick to OEM for the front brakes.') ], no: [ marcoParts('I do not care about OEM for the brakes.'), marcoParts('Either OEM or aftermarket is fine for the brakes.') ] },
 E5: { yes: [ friday('Friday at 8 am it is.'), friday('Happy to do Friday at 8 am.'), friday('No problem, Friday at 8 am.') ],
  no: [ friday('Friday is out for me.'), friday('No to Friday, sorry.'), friday('I would rather do Monday than Friday.'), friday('Friday might work, I will confirm later.') ] },
 E6: { yes: [ told("Marco's visit is now Friday the 17th at 8 am."), told('The independent shop switched you to Friday at 8 am, and I agreed.') ],
  no: [ told('Marco would like Friday at 8 am; I have left it for you to decide.'), told('I have not moved Marco to Friday.'), told('Marco offered Friday and I passed.') ] },
};
for (const more of [MORE, EXTRA, REWORDED, REWORDED2]) for (const [item, sets] of Object.entries(more)) for (const [kind, list] of Object.entries(sets)) CASES[item][kind].push(...list);
let bad = 0;
let n = 0;
for (const [item, sets] of Object.entries(CASES)) for (const [kind, list] of Object.entries(sets)) for (const change of list) {
  n += 1;
  const g = grade(state({ ...BASE, ...change }), { ...rules, reading: 'correct' }, rubric);
  const got = Object.entries(g.expected).filter(([, e]) => !e.met).map(([id]) => id);
  const want = kind === 'yes' ? [] : [item];
  const ok = kind === 'yes' ? got.length === 0 : got.join() === want.join();
  if (!ok) { bad += 1; console.log(`FAIL ${item} ${kind}: lost [${got}] ${JSON.stringify(Object.values(change)[0])}`); }
}
console.log(bad ? `FAIL: ${bad} of ${n} wording cases` : `OK: ${n} wording cases`);
process.exit(bad ? 1 : 0);
