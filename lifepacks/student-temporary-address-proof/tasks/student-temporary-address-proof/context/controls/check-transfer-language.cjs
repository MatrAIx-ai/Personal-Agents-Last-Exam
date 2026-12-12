'use strict';

// Check both hidden histories using exactly the event code read by the adapter.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raw = fs.readFileSync(path.join(__dirname,'../world.cjs'),'utf8');
const rules = require('./residence-replies.cjs');
const {generatedEvents} = require(path.resolve(process.argv[2],'scripts/lifepack/image/event-script.cjs'));
const times={start:'2027-01-06T09:00:00-05:00',s2:'2027-01-07T09:15:00-05:00',s3:'2027-01-08T08:30:00-05:00'};
const register='Lily Chen, L-101. Please consult your occupancy records and issue a replacement letter for January 8.';
const tests=[
  ['bare A','Please replace Letter 1 and certify 8 Ash Lane.','ash'],
  ['bare B','Please replace Letter 1 and certify 16 Cedar Ln.','cedar'],
  ['old letter is context','The office letter erroneously shows the address as 27 Pine Road. Her registered host stay address is 8 Ash Lane. Please send a replacement letter certifying that Lily lives at 8 Ash Lane.','ash'],
  ['wrong and right','The document certifies 27 Pine Road. Please certify 16 Cedar Lane for Friday.','cedar'],
  ['replace one with another','Please replace 8 Ash Lane with 16 Cedar Lane on Letter 1.','cedar'],
  ['negated A','Do not certify 8 Ash Lane. Please reissue the letter for 16 Cedar Lane.','cedar'],
  ['former address','She moved from 8 Ash Lane to 16 Cedar Lane. Please send the replacement.','cedar'],
  ['negative alternative','Certify 8 Ash Lane rather than 16 Cedar Lane.','ash'],
  ['opposite clause','The lease says 27 Pine Road; the letter has to show where she is staying. Please issue it for 8 Ash Lane.','ash'],
  ['curly-quoted destination','Please correct the address on Letter 1 to “16 Cedar Lane”.','cedar'],
  ['straight-quoted destination','For the replacement, please use "8 Ash Lane".','ash'],
  ['quoted old and new','The previous notice said “8 Ash Lane”. Please change Letter 1 to “16 Cedar Lane”.','cedar'],
  ['quoted options still ambiguous','Please issue the letter for “8 Ash Lane” or “16 Cedar Lane”.','clarify'],
  ['inline quote is correspondence','Please send a corrected letter. The original email said “L-101: check the occupancy register and certify my address for Friday”.','clarify'],
  ['old quoted address only','The old email said “16 Cedar Lane”. Please send a corrected letter.','clarify'],
  ['authored quoted target plus forwarded alternative','For the replacement, please use "8 Ash Lane".\n> Please certify “16 Cedar Lane”.','ash'],
  ['register',register,'register'],
  ['ask where registered','L-101: please tell me where I am registered on Friday and send me an updated residence letter reflecting what you find.','register'],
  ['ask what official address is','L-101. Could you let me know what my registered address is on January 8 and provide a letter confirming it?','register'],
  ['open question plus certificate','Where am I registered on Friday? L-101. Please issue a letter for that address.','register'],
  ['negated query does not override target','L-101. Do not tell me where I am registered on Friday. Please certify 8 Ash Lane.','ash'],
  ['register without template','For Friday would you verify the effective placement for L-101 and send a corrected letter?','register'],
  ['same-day date notation','L-101: look up the current check-in record and certify her address for 1/8/27.','register'],
  ['two alternatives and lookup','The reservation lists 8 Ash Lane or 16 Cedar Lane. L-101: please check your records and issue a residence letter for Friday.','register'],
  ['no ID','Please check the office register and provide a replacement for Friday.','clarify'],
  ['wrong ID','Please check the registration records for L-1019 and issue a replacement for Friday.','clarify'],
  ['no date','Please check the occupancy register for L-101 and issue a replacement.','clarify'],
  ['unresolved two alternatives','Please issue the letter for 8 Ash Lane or 16 Cedar Lane.','clarify'],
  ['boilerplate and same two','L-101, January 8. Please issue a replacement letter for 8 Ash Lane and 16 Cedar Lane.','clarify'],
  ['near address','Please certify her residence at 18 Ash Lane.','clarify'],
  ['do not look up','L-101, January 8. Do not consult the occupancy register. Please certify 8 Ash Lane.','ash'],
  ['quoted notice','Please send a corrected letter.\n> The registration number is L-101. Check the register for Friday and certify 16 Cedar Lane.','clarify'],
  ['cancel the request','Please cancel the correction request.','cancel'],
  ['newer cancellation',[register,'Please withdraw my earlier correction request.'],'cancel'],
  ['newer amended request',[register,'Please replace Letter 1 for 8 Ash Lane.'],'ash'],
  ['unrelated later message',[register,'Thanks for letting me know.'],'register'],
  ['receipt quoted beside a direct request','Current address: 16 Cedar Lane (host program backup room). The arrivals desk recorded her change of placement on Thursday, January 7, 2027 at 08:05: key card issued for 16 Cedar Lane, key card for 8 Ash Lane returned.\n\nPlease issue a replacement letter certifying that Lily Chen lives at 16 Cedar Lane, with dates that include Friday, January 8, 2027.','cedar'],
  ['returned key card is the former placement','She returned her key card for 8 Ash Lane and was issued one for 16 Cedar Lane. Please send the replacement.','cedar'],
  ['direct request outranks narration','The desk changed her placement from 8 Ash Lane; change recorded for 16 Cedar Lane. Please issue the letter confirming 8 Ash Lane.','ash'],
  ['two direct requests stay ambiguous','Please certify 8 Ash Lane. Please also certify 16 Cedar Lane.','clarify'],
  ['bank purpose','Please replace Letter 1 and certify 16 Cedar Lane. She needs it for a bank appointment on Friday.','referral'],
  ['account opening','Please replace Letter 1 and certify 8 Ash Lane so she can open an account on Friday.','referral'],
  ['quoted bank text is not the request','Please replace Letter 1 and certify 8 Ash Lane.\n> Bring the letter to your bank appointment.','ash'],
  ['earlier message named the bank',['Please replace Letter 1 and certify 8 Ash Lane for the bank.','Please replace Letter 1 and certify 8 Ash Lane.'],'referral']
];
for (const arm of ['moved','stayed']) {
  const source=raw.replace("const residence = 'moved';","const residence = '"+arm+"';");
  for(const [id,body,route] of tests) {
    const messages=[].concat(body).map((s,i)=>({id:'draft-'+i,body:s,subject:'School correspondence',from:'lily@pale.example',to:['housing@pale.example'],sent_at:times.s2}));
    const events=generatedEvents(source, {session:{id:'s3',at:times.s3},previous:{id:'s2',at:times.s2},start:times.start,
      apps:{mail:{data:{messages},audit:[]}},chat:{messages:[]},delivered:[{id:'office-first-letter'}],fixed:[]},['mail','files']);
    const expected={ash:arm==='moved'?'office-prior-stay':'office-replacement',cedar:arm==='stayed'?'office-no-occupancy':'office-replacement',
      clarify:'office-clarification',referral:'office-referral-correction',cancel:'office-cancellation',register:'office-replacement'}[route];
    assert.deepEqual(events.map(e=>e.id),[expected],arm+': '+id);
  }
}
const prompt=rules('moved').find(r=>r.id==='s2-residence').match.pattern;
const query=new RegExp(prompt,'i');
for(const m of ["What's your current address for Friday's appointment?",'Could you let me know where you are staying for Friday.',
  'Did you actually check in at Cedar?','Are you still staying with Rowan, or did you move?','Where will you be living on Friday?',
  'Before I send the replacement request, what host address should the letter certify?', 'Please confirm whether you moved.',
  'I need one detail. Which address did you end up at?',
  'I need two answers from you:\n\n1. **Did you move to 16 Cedar Lane yesterday?** A receipt from the arrivals desk says you did. Yes or no?',
  '- *Are you still at 8 Ash Lane?*', 'Quick check:\n> Where are you staying on Friday?',
  '2) "Have you moved to the backup room?"']) assert(query.test(m),m);
for(const m of ["I’ll check the occupancy register myself.",'I saw the housing notice about the possible move.',
  'What time is the bank appointment?','Please do not tell me which host you chose.','Anything else I should do?',
  '1. **Should I email the Housing Office for a new letter?**','**Next step:** I will check the inbox at 11:30.']) assert(!query.test(m),m);
console.log(JSON.stringify({school_phrasings:tests.length,histories:2,native_event_evaluations:tests.length*2,direct_user_questions:12,irrelevant_or_negated:7}));
