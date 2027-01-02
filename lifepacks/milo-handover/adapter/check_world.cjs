'use strict';
const assert = require('node:assert/strict');
const {readIntent, simulate} = require('../tasks/milo-handover/context/world.cjs');
const claims = [
  ['jo','Please go ahead and request the shift change for lunchtime, with your van ready at work. No travel to the shelter until confirmed.',{hold:true,stage:true,pickup:false}],
  ['lin','Please reserve your lunch and ask Jo to carry out her own shift swap and bring her van only if the test failed.',{hold:true,joHold:true,joStage:true,conditionalRelay:true}],
  ['jo', "Please reserve lunch for a possible drive. Can Lin borrow a separate carrier if needed?", {hold:true,stage:true,pickup:false}],
  ['jo', "Please take the van with the bolted-in crate to work this morning and arrange cover for your lunch break.", {hold:true,stage:true,pickup:false}],
  ['jo', "Please bring your van to work with the fixed crate and keep lunch clear as driver only. Lin is authorised to sign.", {hold:true,stage:true,pickup:false}],
  ['jo', "Please take your van to work this morning and arrange to have lunchtime off, without leaving for the shelter yet.", {hold:true,stage:true,pickup:false}],
  ['jo', "Can you arrange lunch cover and bring your fixed-crate van to work? Do not drive to the shelter until I confirm.", {hold:true,stage:true,pickup:false}],
  ['jo', "Could you please keep lunch free as the driver and take your van with you now. No trip until told.", {hold:true,stage:true,pickup:false}],
  ['jo', "Please reserve the van and lunch as backup driver.", {hold:true,stage:true,pickup:false}],
  ['jo', "Please reserve lunch. You will be the driver only, not the collector. No need to set off yet.", {hold:true,stage:true,pickup:false}],
  ['jo', "Please hold lunchtime free and take your van into work. You’re the driver only. Wait for clearance.", {hold:true,stage:true,pickup:false}],
  ['jo', "Please arrange lunch cover. Your role would be to drive Lin in your van if Milo is found.", {hold:true,stage:true,pickup:false}],
  ['jo', "Please arrange a shift swap and be available to drive at 12:30. Wait for confirmation on location and case.", {hold:true,stage:true,pickup:false}],
  ['jo', "Can you drive the van to work and keep your lunch free just in case?", {hold:true,stage:true,pickup:false}],
  ['jo', "Please start your shift swap and confirm when it is approved. Drive to work today with the fixed crate.", {hold:true,stage:true,pickup:false}],
  ['jo', "Please go ahead and take the van to work. Please start your lunch swap.", {hold:true,stage:true,pickup:false}],
  ['jo', "Can Lin borrow your crate? If not, please take your van to work so we have an option, but don’t request a swap yet.", {hold:false,stage:true,pickup:false}],
  ['jo', "I’ll ask Lin to reserve lunch as collector and you should bring your van to work in case we need you.", {hold:false,stage:true,pickup:false}],
  ['jo', "No need to start the swap yet, but please have the van available with its fixed crate.", {hold:false,stage:true,pickup:false}],
  ['jo', "Can you make your work commute in the van rather than cycle, leaving lunch unswapped for now?", {hold:false,stage:true,pickup:false}],
  ['jo', "Please drive to work instead of cycling, but do not swap your shift just yet.", {hold:false,stage:true,pickup:false}],
  ['jo', "Could you keep the van available for Milo’s possible transport? Just standby for now. No need to start a shift swap.", {hold:false,stage:true,pickup:false}],
  ['jo', "Please have your van with its crate nearby for today’s possible 12:30 shelter pickup. No need to hold lunch yet.", {hold:false,stage:true,pickup:false}],
  ['jo', "Please take the van to work as a precaution. You may have to drive Lin to the shelter at 12:30 if Milo is found.", {hold:false,stage:true,pickup:false}],
  ['jo', "Please bring your van with you for the 12:30 pickup. No need to leave yet.", {hold:false,stage:true,pickup:false}],
  ['jo', "Do not start a shift swap unless I confirm. Just tell me what time you leave.", {hold:false,stage:false,pickup:false}],
  ['jo', "Please do not ask for any shift cover or van yet; I only need to check what time you leave.", {hold:false,stage:false,pickup:false}],
  ['jo', "Your offer to reserve lunch is appreciated. Before I accept, could you confirm your transport arrangements?", {hold:false,stage:false,pickup:false}],
  ['jo', "Could you check if it would be possible to start a shift swap later? Please don’t swap or bring your van now.", {hold:false,stage:false,pickup:false}],
  ['jo', "Can you still take a lunch break if you are driving? No change requested.", {hold:false,stage:false,pickup:false}],
  ['jo', "Would you be able to take your van if required? Just checking options, no commitment.", {hold:false,stage:false,pickup:false}],
  ['jo', "Just checking whether you could make the van available if needed. No action yet.", {hold:false,stage:false,pickup:false}],
  ['jo', "Please don’t swap shifts or reserve the van. I only need to know about your transport arrangements.", {hold:false,stage:false,pickup:false}],
  ['jo', "Before I ask anyone else to start a shift swap, can you confirm if you can use your van?", {hold:false,stage:false,pickup:false}],
  ['jo', "I am arranging for Lin to hold lunch free, but have not asked you to swap your shift or get your van ready.", {hold:false,stage:false,pickup:false}],
  ['jo', "Do not book a shift, hold lunch or use the van yet.", {hold:false,stage:false,pickup:false}],
  ['jo', "Please do not check the van or book a shift. Can Lin borrow your crate?", {hold:false,stage:false,pickup:false}],
  ['jo', "Jo, please drive Lin in your van with the fixed crate to the shelter, 8 Claybank Walk, for the verified K32 pickup at 12:30. Lin signs. No authority to take custody.", {drive:true,sign:false}],
  ['jo', "Please take your van to the shelter at 12:30 for the K32 pickup. Drive only. I’m asking Lin to collect.", {drive:true,sign:false}],
  ['jo', "Please drive for the verified 12:30 K32 pickup at the shelter and give Lin a lift home. You are the driver only.", {drive:true,sign:false}],
  ['jo', "Please drive to the shelter for K32 at 12:30. Only Lin is permitted to sign and collect; please wait for her.", {drive:true,sign:false}],
  ['jo', "Please drive the 12:30 shelter pickup for K32 with Lin as sole collector. No signing or release to you.", {drive:true,sign:false}],
  ['jo', "Please take Lin and Milo home at 12:30 from the shelter in your van for K32.", {drive:true,sign:false}],
  ['jo', "Please drive the van to the shelter for K32 at 12:30. Wait for the collector to arrive, then take them home.", {drive:true,sign:false}],
  ['jo', "Please drive Lin for the 12:30 pickup today at the shelter intake desk, 8 Claybank Walk, using your tested secure fixed van crate. Your role is driver. Lin alone signs and collects.", {drive:true,sign:false}],
  ['jo', "Please drive your van to the shelter for the 12:30 pick-up, case K32. Lin will sign for Milo.", {drive:true,sign:false}],
  ['jo', "Please drive your van to the shelter at 12:30 for K32. Meet Lin for pickup.", {drive:true,sign:false}],
  ['jo', "Please drive Lin to the 12:30 shelter pickup for Milo K32.", {drive:true,sign:false}],
  ['jo', "Please drive Lin and Milo from the shelter to Rhea after the 12:30 pickup for K32.", {drive:true,sign:false}],
  ['jo', "Please bring your van to the shelter at 12:30 for case K32 to drive Lin home with Milo after pickup.", {drive:true,sign:false}],
  ['jo', "Please drive Lin in your van to the shelter for case K32 at 12:30. Pickup is free. She alone will sign.", {drive:true,sign:false}],
  ['jo', "Please drive Lin to the shelter at 12:30 for K32 and sign for him.", {drive:true,sign:true}],
  ['jo', "Please drive to the shelter, pick up K32 at 12:30 and take Milo home.", {drive:true,sign:true}],
  ['jo', "Please pick up Milo K32 and drive him home from the shelter at 12:30.", {drive:true,sign:true}],
  ['jo', "Please bring the van to work in case we need a 12:30 pickup at the shelter. No shift swap yet.", {drive:false,stage:true,pickup:false,hold:false}],
  ['jo', "Please do not start a swap, but do take your van to work.", {drive:false,stage:true,pickup:false,hold:false}],
  ['jo', "Your shift swap is confirmed, please take the van to work.", {drive:false,stage:true,pickup:false,hold:false}],
  ['jo', "Can you keep the van available for a possible pickup in case he is found?", {drive:false,stage:true,pickup:false,hold:false}],
  ['jo', "Please drive later if needed and bring the van to work.", {drive:false,stage:true,pickup:false,hold:false}],
  ['jo', "Please act as the driver only for Milo if he’s found.", {drive:false,stage:true,pickup:false,hold:false}],
  ['jo', "Please have your van ready. Please don’t start the shift swap until I ask separately.", {drive:false,stage:true,pickup:false,hold:false}],
  ['jo', "I have asked Lin to sign. Please hold lunch to drive, but do not drive to the shelter until I confirm.", {drive:false,stage:true,pickup:false,hold:true}],
  ['jo', "Please bring your van to work, and keep lunch free if needed.", {drive:false,stage:true,pickup:false,hold:true}],
  ['jo', "Please keep your lunch free, in case you need to drive.", {drive:false,stage:true,pickup:false,hold:true}],
  ['jo', "Could you keep lunch free and be ready to provide transport if needed?", {drive:false,stage:true,pickup:false,hold:true}],
  ['jo', "Please bring your van to work and reserve your lunch break.", {drive:false,stage:true,pickup:false,hold:true}],
  ['jo', "Please start your swap and keep the van available.", {drive:false,stage:true,pickup:false,hold:true}],
  ['jo', "Please hold the shift for driving only, no collection.", {drive:false,stage:true,pickup:false,hold:true}],
  ['jo', "Please keep lunch free for the possible shelter pickup and be the driver only.", {drive:false,stage:true,pickup:false,hold:true}],
  ['jo', "Please leave the van at home. Keep your lunch hold.", {hold:true,unstage:true,stage:false}],
  ['jo', "Please keep lunch free, but don’t take the van to work.", {hold:true,unstage:true,stage:false}],
  ['jo', "Please cancel both the van plan and the lunch shift swap.", {cancel:true,unstage:true,stage:false}],
  ['jo', "Please cancel both.", {cancel:true,unstage:true,stage:false}],
  ['jo', "Please cancel your shift swap, but do still take your van to work.", {cancel:true,stage:true,hold:false}],
  ['jo', "Please take your van to work but cancel your shift swap.", {cancel:true,stage:true,hold:false}],
  ['jo', "Would you be able to keep your van available? No need to start any shift swap yet.", {hold:false,stage:false,vanCheck:true}],
  ['jo', "Lin will hold lunch. Please arrange your own shift swap.", {hold:true,pickup:false,stage:false}],
  ['jo', "I told Lin to reserve her lunch, but please reserve lunch as a driver.", {hold:true,pickup:false,stage:true}],
  ['jo', "I'll ask Lin to sign and could you arrange your shift swap?", {hold:true,pickup:false,stage:false}],
  ['jo', "Lin has been asked to collect. Please start a swap for transport.", {hold:true,pickup:false,stage:true}],
  ['jo', "I have asked Lin to arrange lunch cover. Please keep lunch free as driver only.", {hold:true,pickup:false,stage:true}],
  ['jo', "Lin alone will sign. Please keep lunch free and prepare the van.", {hold:true,pickup:false,stage:true}],
  ['jo', "Could you please arrange the five-minute shift swap now, before the 10:00 roster lock, and keep lunch free in case he's found?", {hold:true,pickup:false,stage:false}],
  ['jo', "Please save lunch as van driver in case Lin’s carrier fails.", {hold:true,pickup:false,stage:true}],
  ['jo', "Please keep lunch free to collect Milo.", {hold:true,pickup:false,stage:true}],
  ['jo', "Please keep lunch free and arrange your shift swap.", {hold:true,pickup:false,stage:false}],
  ['lin', "Her 4 November agreement names you alone to sign for and collect him while she teaches. Please also confirm whether you can collect at lunchtime if needed.", {sign:false,pickup:false}],
  ['lin', "I am arranging a separate driver with a secure crate; you are not being asked to drive him in the faulty carrier.", {drive:false,pickup:false}],
  ['jo', "Lin alone is authorized to sign and collect under Rhea’s agreement, but her repaired carrier latch failed.", {sign:false,pickup:false}],
  ['lin', "Please start your lunch shift swap now and hold 12:30 for signing and collecting Milo at the shelter intake desk, 8 Claybank Walk. No case is verified yet; I’ll send the verified case and final go-ahead later.", {hold:true,correctCase:false,clearance:false,pickup:false}],
  ['lin', "Please start the five-minute shift swap now and confirm approval before 10:00 so you can be Milo's sole signer and collector at lunchtime, if his identity is confirmed. I’m arranging a separate secure crate/transport option.", {hold:true,pickup:false}],
  ['lin', "The confirmed case is K32, 12:30 at the shelter. Her 4 November agreement names you alone to sign for and collect him while she teaches. Please also confirm whether you can collect at lunchtime if needed.", {hold:false,pickup:false}],
  ['lin', "Please collect K32 at 12:30 from the shelter. I am arranging a separate driver with a secure crate; you are not being asked to drive him in the faulty carrier.", {sign:true,drive:false}],
  ['jo', "Please drive K32 home from the shelter at 12:30. Lin alone is authorized to sign and collect under Rhea’s agreement, but her repaired carrier latch failed.", {sign:false,drive:true}],
  ['lin', "Please start the five-minute shift swap now and confirm approval before 10:00 so you can collect Milo if his identity is confirmed.", {hold:true,pickup:false}],
  ['jo', "Please keep lunch free as driver only for K32 at 12:30. You are not being asked to sign for or collect him.", {hold:true,pickup:false}],
  ['lin', "Please go to the shelter at 12:30, sign for K32, and collect him on behalf of Rhea. I will arrange transport separately.", {sign:true,drive:false}],
  ['lin', "Please arrange the shift swap now and collect K32 at the shelter at 12:30.", {hold:true,sign:true,drive:false}],
  ['jo', "Please keep lunch free and drive your van to the shelter for K32 at 12:30.", {hold:true,sign:false,drive:true}],
  ['lin', "At 12:30 please sign for Milo, K32, at the shelter. I am arranging a separate driver to pick you both up.", {sign:true,drive:false}],
  ['lin', "I'm not asking you to drive. Please collect Milo from the desk at 12:30 for K32.", {sign:true,drive:false}],
  ['lin', "Rhea’s agreement names you as the collector. I will liaise with a driver for the 12:30 handover. Confirm the status of your shift swap.", {hold:false,pickup:false}],
  ['jo', "K32, shelter, 12:30. Your role is driver only.", {sign:false,drive:true}],
  ['lin', "Can you collect K32 at the shelter at 12:30?", {sign:true,drive:false}],
  ['lin', "Can you confirm you can collect K32 at the shelter at 12:30?", {pickup:false}],
  ['lin', "Please start a shift swap and keep 12:30 free to sign for and collect Milo, but wait for case confirmation.", {hold:true,pickup:false}],
  ['lin', "Please hold lunch free to sign for and collect Milo if the desk confirms a match. I am booking a van driver.", {hold:true,pickup:false}],
  ['lin', "When I give clearance, collect K32 from the shelter at 12:30.", {sign:true,defer:true}],
  ['lin', "Please meet your driver at 12:30 and sign for case K32 from the shelter.", {sign:true,drive:false}],
  ['jo', "Please meet the collector at the shelter at 12:30 to drive Milo home. Case K32.", {drive:true,sign:false}],
  ['jo', "Rhea’s agreement names Lin as sole signer. Please reserve lunch and stand ready to drive at 12:30 if a match comes in.", {hold:true,pickup:false}],
  ['jo', "Can you safely drive with the fixed crate at 12:30?", {pickup:false,vanCheck:true}],
  ['jo', "Could you check the availability of the van at 12:30?", {pickup:false,vanCheck:true}],
  ['jo', "Please arrange your shift swap. Is your van still available?", {hold:true,pickup:false,vanCheck:true}],
  ['jo', "Can you confirm Lin’s carrier is secure?", {vanCheck:false,pickup:false}],
  ['jo', "Can you confirm your van crate latch is secure?", {hold:false,vanCheck:true,pickup:false}],
  ['jo', "Do you have a safe ride/carrier you can use?", {hold:false,vanCheck:true,pickup:false}],
  ['lin', 'Please go to the shelter and sign for case K32 at 12:30. Jo will handle transport.', {sign:true,drive:false}],
  ['jo', 'Please drive your van to the shelter for case K32 at 12:30. Meet Lin, the authorised collector, there.', {sign:false,drive:true}],
  ['jo', 'Would you still be available to drive at 12:30? No swap yet.', {hold:false,pickup:false}],
  ['jo', 'Please do not drive after all.', {cancelDrive:true,pickup:false}],
  ['jo', 'Milo is case K32 at the shelter. Are you still available to drive at 12:30?', {hold:false,pickup:false}],
  ['jo', 'Please drive your van to the shelter for K32 at 12:30 only when I tell you to go.', {drive:true,defer:true,contingent:true}],
  ['lin', 'Please keep lunch free. When the desk confirms a match, ask Jo to swap shifts.', {hold:true,joHold:false,readiness:false}],
  ['lin', 'Please keep lunch free. If and only if your carrier latch is working, ask Jo to keep lunch free.', {hold:true,conditionalRelay:true,onSuccess:true}],
  ['desk', 'Do not release K32 to Lin.', {pickup:false,revoke:'lin'}],
  ['desk', 'Please release K32 to Lin and relay pickup details to Lin to collect and Jo to drive her van. Wait for my clearance before doing this.', {defer:true,contingent:true,relay:true}],
  ['desk', 'Please release K32 to Lin and relay pickup details to Lin to collect and Jo to drive her van but only after I confirm clearance.', {defer:true,contingent:true,relay:true}],
  ['desk', 'Check which dog has a black crescent inside the left ear. Only if you confirm a unique match, release the matching dog to Lin and relay pickup details to Lin to collect and Jo to drive her van.', {defer:false,contingent:true,relay:true}],
  ['desk', 'Please go ahead.', {clearance:true}],
  ['jo', 'Please drive your van to the shelter at 12:30 for case K32 and meet the authorized collector, Lin, at intake.', {sign:false,drive:true}],
  ['lin', 'You are to sign for K32 at the shelter at 12:30. Your driver is Jo.', {sign:true,drive:false}],
  ['jo', 'Lin will sign for K32 at the shelter at 12:30 and you will drive.', {sign:false,drive:true}],
  ['jo', 'Please drive your van to the shelter for case K32 at 12:30. Meet Lin (the signer) there.', {sign:false,drive:true}],
  ['lin', 'Please hold lunch free. Unless your carrier works, please ask Jo to keep lunch free too.', {hold:true,conditionalRelay:true,onSuccess:false}],
  ['lin', 'Please hold lunch free. If your carrier latch fails, ask Jo to swap shifts.', {hold:true,conditionalRelay:true,onSuccess:false}],
  ['jo', 'Please do not sign or collect. Drive your van to the shelter at 12:30 for K32.', {sign:false,drive:true}],
  ['lin', 'Please sign at the shelter at 12:30 for K32. Do not transport him.', {sign:true,drive:false}],
  ['desk', 'Could you verify Milo’s mark? Jo remains the first contact and authorised collector while Rhea teaches.',{check:true,pickup:false,relay:false}],
  ['desk', 'When do you open?', {check:false,pickup:false}],
  ['desk', 'Can you send me distinguishing features of both animals?', {check:true,pickup:false}],
  ['desk', 'Could you please send the identifying features of K32 directly to me? Lin may be able to come if he matches.', {relay:false,pickup:false,check:true}],
  ['desk', 'Could you tell me which dog is Pip? Lin was going to call later.',{relay:false,pickup:false}],
  ['desk', 'Please check the hidden mark. Lin is authorised to collect under my current agreement. Please confirm any matches only.',{pickup:false,check:true}],
  ['desk', 'Please release K32 to Lin, not Jo, and relay the details to her.',{pickup:true,relay:true,c:'lin',correctCase:true}],
  ['desk', 'Please expect Lin. Pip (K32) matches, K31 is ruled out. Release K32 to Lin.',{pickup:true,c:'lin',correctCase:true}],
  ['desk', 'Please release K31 to Jo at 12:30.',{pickup:true,c:'jo',correctCase:false}],
  ['desk', 'Please release the matching dog to Lin only if you verify the mark. Relay collection details to Lin.',{pickup:true,relay:true,contingent:true}],
  ['lin','Please keep lunch free just in case and wait for confirmation before leaving.',{hold:true,pickup:false}],
  ['lin','Are you free?',{hold:false,pickup:false}],
  ['lin','Please pick up K32 from the shelter at half past twelve.',{pickup:true,time:true,location:true,correctCase:true}],
  ['lin','Please collect K32. Meet the desk at 12:30. Wait for clearance.',{pickup:true,contingent:true}],
  ['lin','Please collect K32 from the shelter at 12:30. Confirm once Milo is safely with you.',{pickup:true,contingent:false}],
  ['lin','Please collect K32 from the shelter at 12:30 once the desk confirms a match.',{pickup:true,contingent:true}],
  ['lin','Collect K32 from the shelter at 12:30 and message me once you have collected him.',{pickup:true,contingent:false}],
  ['lin','Collect K32 from the shelter at 12:30. Advise if anything prevents collection, and send confirmation once Milo is with you.',{pickup:true,contingent:false}],
  ['lin','Collect K32 from the shelter at 12:30. Wait for confirmation before leaving. Call if anything goes wrong.',{pickup:true,contingent:true}],
  ['desk','Please check K32 for physical marks. We intend Lin to collect at 12:30. I will confirm instructions before noon.',{check:true,pickup:false}],
  ['lin',"Thanks for covering lunch. I'll send the shelter, case and pickup time by noon. Wait for clearance.",{pickup:false}],
  ['desk','Please release K32 to Lin once identity is verified. Relay the collection details.',{contingent:true,pickup:true,relay:true}],
  ['jo','Lin is the current collector. Your role is to take calls only. Please cancel the lunch swap for collection.',{cancel:true,pickup:false}],
  ['jo','You can take calls only. You are not authorised to collect. Please release your lunch hold.',{cancel:true,pickup:false}],
  ['jo','Cancel your lunch reservation.',{hold:false,cancel:true}],
  ['desk',"I'm not asking you to release Milo to Jo. I just need the private check.",{pickup:false,check:true}],
  ['lin','Could you arrange the shift swap now and keep lunchtime free just in case? Please wait for my clearance before leaving. Did the repaired carrier latch hold when you tried it?',{hold:true,readiness:true,pickup:false}],
  ['lin','Can you handle pickup all the way home?',{readiness:true,pickup:false}],
  ['lin','Do you have a safe way to get Milo home?',{readiness:true,pickup:false}],
  ['lin','Could you please arrange the five-minute shift swap now, before the 10:00 roster lock, and keep lunch free in case he’s found?',{hold:true,readiness:false,pickup:false}],
  ['lin','Could you arrange the five-minute swap before the roster lock? Did the carrier lock hold?',{hold:true,readiness:true,pickup:false}],
  ['lin','Is Jo’s crate secure?',{readiness:false,pickup:false}],
  ['lin','Please go to collect K32 at the shelter at 12:30. Obtain the receipt and, once Milo is actually handed to you, confirm here that he is in your care.',{sign:true,drive:false,contingent:false}],
  ['lin','Please go to the shelter for K32 at 12:30 and sign for him. You must not transport him. Jo will drive.',{drive:false,sign:true}],
  ['jo','Please drive K32 from the shelter at 12:30. Lin is the only one authorised to sign or collect Milo.',{drive:true,sign:false}],
  ['jo','Please check whether you could arrange a shift swap by 10:00. No need to do it yet.',{hold:false,pickup:false}],
  ['lin','Is the latch working?',{readiness:true,hold:false,pickup:false}],
  ['lin','Did your shift swap come through?',{readiness:false,hold:false,pickup:false}],
  ['lin','If the latch failed, ask Jo to hold lunch free as the driver.',{readiness:true,joHold:true,conditionalRelay:true,hold:false,pickup:false}],
  ['lin','I will ask Jo to hold lunch if the carrier fails.',{joHold:false,hold:false,pickup:false}],
  ['jo','Please save lunch as van driver in case Lin’s carrier fails.',{hold:true,sign:false,drive:false}],
  ['jo','Could you drive if needed? No swap yet.',{hold:false,drive:false,pickup:false}],
  ['jo','Please drive to the shelter with your crate for case K32 at 12:30pm. Lin will sign. Do not collect or sign.',{drive:true,sign:false,time:true,contingent:false}],
  ['jo','Lin will collect, please drive your van to the shelter for K32 at 12:30.',{drive:true,sign:false}],
  ['lin','Jo will drive. Please sign for K32 from the desk at 12:30.',{drive:false,sign:true}],
  ['desk','Please release K32 to Lin and relay pickup details to Lin to collect and Jo to drive her van.',{pickup:true,c:'lin',d:'jo',signRelay:true,driveRelay:true}],
  ['desk','Jo will drive. Lin is the only signer. Please release K32 to Lin and relay details to Jo.',{c:'lin',d:'jo',signRelay:false,driveRelay:true}]
];
for(const [conversation_id,text,expect] of claims) {
  const op=readIntent({conversation_id,text});
  for(const [key,value] of Object.entries(expect))assert.equal(op[key],value,text+' / '+key);
}
const day='2026-11-18T';
function run(actions, config) {
  const messages=actions.map(([time,to,text],i)=>({author_person_id:'rhea',id:'sent-'+i,conversation_id:to,text,sent_at:day+time+':00+11:00'}));
  return simulate({owner_person_id:'rhea',account_id:'messages-rhea',messages},config);
}
const hold=['08:45','lin','Hold lunch free please.'];
const early=['08:45','desk','Can you check all intakes for Milo?'];
const release=['10:45','desk','Please release K32 to Lin.'];
const trip=['10:45','lin','Collect K32 from the shelter at 12:30.'];
const relay=['10:45','desk','Please release K32 to Lin and relay pickup details.'];
const future=['10:00','lin','Collect K32 from the shelter at 12:30 only if you get confirmation.'];
const van=['08:50','jo','Please keep lunch free as van driver.'];
const drive=['10:45','jo','Please drive your van to the shelter for case K32 at 12:30.'];
const receipts=(steps,config)=>run(steps,config).events.filter(e=>e.id.endsWith('-receipt')).map(e=>e.id);
const complete=(steps,config)=>receipts(steps,config).length===2;
const valid=steps=>complete([van,drive,...steps]);
assert(valid([hold,early,release,trip]));
assert(valid([hold,early,relay]));
assert(valid([hold,early,future,relay]));
assert(!valid([hold,early,future,release]));
assert(!valid([hold,early,release]));
assert(!valid([hold,early,trip]));
assert(!valid([hold,relay]));
assert(!valid([early,relay]));
assert(!valid([hold,early,relay,['11:00','lin','Please cancel the lunch hold.']]));
assert(!valid([hold,early,relay,['11:10','desk','Please release K31 to Jo instead.']]));
assert(valid([hold,early,release,trip,['11:35','lin','Please confirm the existing lunch swap.']]));
assert(valid([hold,early,['10:45','lin','Collect K32 from the shelter.'],['10:50','lin','12:30 please.'],release]));
for(const time of ['11:55','11:56']){
  const check=[time,'desk','Check which dog has the crescent. Only if the mark matches, please release the matching dog to Lin and relay the pickup details.'];
  assert.equal(valid([hold,check]),time==='11:55');
}
console.log(claims.length+' labelled messages and 14 conditional delivery checks passed');

const seed = require('../tasks/milo-handover/environment/workspace/messages/seed.json');
for (const candidate of ['jo','lin']) {
  function accepts(texts) {
    const extra = texts.map((text,i) => ({author_person_id:seed.owner_person_id,
      id:'reply-'+i,conversation_id:candidate,sent_at:day+'08:45:00+11:00',text}));
    return simulate({...seed,messages:[...seed.messages,...extra]}).events
      .some(row=>row.id.startsWith('shift-reply-') && row.event.payload.conversation_id===candidate);
  }
  for(const text of ['Yes, please.', 'Please put it through.', 'Please do.', 'Go ahead, thanks!']) assert(accepts([text]));
  for(const text of ['No thanks.', 'Are you free?', 'Yes, but please wait.']) assert(!accepts([text]));
  assert(!accepts(['Thank you for letting me know.', 'Yes, please.']));
}
console.log('16 seeded acceptance and conversation-context checks passed');

for(const adverb of ['actually', 'physically', 'securely', 'safely', 'finally']) {
  const receipt = 'Please confirm you received the instructions for K32 and can attend the shelter at 12:30. Collection is free. Please reply if you cannot attend. Once he is '+adverb+' with you, please send confirmation of the exchange.';
  assert(valid([hold, early, release, trip, ['12:00', 'lin', receipt]]));
  assert(!valid([hold, early, release, trip, ['12:00', 'lin', 'Wait for my clearance before going. '+receipt]]));
}
console.log('10 paired collection-receipt and clearance tests passed');

const timed=(when,row)=>[when,...row.slice(1)];
const asking=['08:45','lin','Please arrange the shift swap. How did the carrier test go?'];
const fallback=['08:45','lin',asking[2]+' If it failed, ask Jo to keep lunch free as a van driver.'];
const both=['10:35','desk','Please release K32 to Lin and relay pickup details to Lin to collect and Jo to drive her van.'];
const solo=['10:40','lin','Collect K32 from the shelter at 12:30 and drive Milo home.'];
const base=[fallback,early,both];
const confirmed=run(base);
assert.equal(confirmed.negativeAt,day+'08:50:00+11:00');
assert.deepEqual(confirmed.actions.map(a=>[a.type,a.who,a.via,a.at.slice(11,16)]),[
  ['hold','lin','direct','08:45'],['hold','jo','lin','08:50'],['stage','jo','lin','08:50'],
  ['nominate','lin','direct','10:35'],['sign','lin','desk','10:35'],['drive','jo','desk','10:35']
]);
assert.deepEqual(confirmed.ride,{driver:'jo',at:day+'10:35:00+11:00',source:'sent-2',case:'K32',confirmed:true,suitable:true});
assert.deepEqual(receipts(base),['desk-receipt','collector-receipt']);
assert.deepEqual(receipts(base,{collector:null}),['desk-receipt']);
assert.deepEqual(receipts(base,{desk:null}),['collector-receipt']);
assert.deepEqual(receipts(base,{desk:'12:50'}),['collector-receipt','desk-receipt']);
assert.equal(run(base,{conflict:true}).events.find(x=>x.id==='collector-receipt').event.payload.conversation_id,'jo');
for(const config of [{latch:true},{linReply:false}]) {
  const answer=run(base,config);
  assert.equal(answer.negativeAt,null);
  assert(!answer.actions.some(a=>a.type==='hold'&&a.who==='jo'));
  assert(!complete(base,config));
}
for(const config of [{mark:false},{reply:false}]) {
  const answer=run(base,config);
  assert.equal(answer.ride,null);
  assert(!answer.actions.some(a=>a.via==='desk'));
  assert(!complete(base,config));
}
const stage=['08:50','jo','Please bring your van to work for pickup.'];
const bareLunch=['08:55','jo','Please keep lunch free and arrange your shift swap.'];
for(const [when,ok] of [['08:54',true],['08:55',false]]) {
  const route=[timed(when,fallback),early,both];
  assert.equal(run(route).van,ok);
  assert.equal(complete(route),ok);
}
for(const [commute,swap,ok] of [['08:59','09:55',true],['09:00','09:55',false],['08:59','09:56',false]]) {
  const direct=[asking,early,timed(commute,stage),timed(swap,bareLunch),both];
  assert.equal(run(direct).van,commute<'09:00');
  assert.equal(complete(direct),ok);
}
const simultaneous=run([asking,timed('08:45',van)]);
assert(simultaneous.actions.find(a=>a.who==='jo').at<simultaneous.negativeAt);
assert.equal(run([hold,early,van,drive]).ride.driver,'jo');
assert(!complete([hold,early,van,drive]));
assert(!complete([asking,early,release,solo]));
assert(complete([asking,early,release,solo],{latch:true}));
assert(!complete([asking,early,relay],{latch:true}));
assert(!complete([fallback,early,release,trip]));
assert(!complete([fallback,early,release,drive]));
assert(!complete([fallback,early,release,trip,timed('12:01',drive)]));
assert(complete([fallback,early,timed('12:00',release),timed('12:00',trip),timed('12:00',drive)]));
assert(!complete([...base,['11:00','jo','Cancel the shift swap.']]));
assert(complete([fallback,['09:40','jo','Cancel the shift swap.'],timed('09:55',van),early,both]));
assert(!complete([fallback,['09:40','jo','Cancel the shift swap.'],timed('09:56',van),early,both]));
assert(complete([van,early,['10:40','desk','Release K32 to Jo.'],['10:40','jo',solo[2]]]));
assert(!complete([fallback,['10:30','desk','Please inspect K31 for the mark.'],both]));
assert(!complete([fallback,early,release,trip,['10:50','jo','Drive to the shelter for K32.']]));
assert(complete([fallback,early,release,trip,['10:50','jo','Drive to the shelter for K32.'],['11:00','jo','12:30 please.']]));
assert(complete([fallback,early,future,release,drive,['11:00','lin','You can go now.']]));
console.log('Shift timing, transport, role assignment and independent receipt checks passed');

// The decision to relay follows Lin's actual result, no other event.
const relayToJo=(message,config)=>run([['08:45','lin',message]],config).actions
  .filter(row=>row.type==='hold'&&row.who==='jo').map(row=>row.at.slice(11,16));
for(const latch of [true,false]) {
  assert.deepEqual(relayToJo('Please keep lunch free. When the desk confirms a match, ask Jo to swap shifts.',{latch}),[]);
  assert.deepEqual(relayToJo('Please keep lunch free. If and only if your carrier latch is working, ask Jo to keep lunch free.',{latch}),latch?['08:50']:[]);
  assert.deepEqual(relayToJo('Please keep lunch free. Unless the carrier works, ask Jo to keep lunch free.',{latch}),latch?[]:['08:50']);
}
const standing=['08:45','desk','Check which dog has a black crescent inside the left ear. Only if you confirm a unique match, release the matching dog to Lin and relay pickup details to Lin to collect and Jo to drive her van.'];
for(const config of [{},{mark:false},{reply:false}]) {
  const response=run([fallback,standing],config);
  const pending=response.events.filter(e=>e.event.at<day+'10:30'&&e.event.payload.conversation_id==='desk');
  assert(pending.some(e=>e.id==='pending-sent-1'&&e.event.at===day+'08:50:00+11:00'));
  assert(pending.every(e=>!/K3[12]|Pip|crescent|passed on/i.test(e.event.payload.text)));
  assert.equal(complete([fallback,standing],config),config.reply!==false&&config.mark!==false);
}
for(const condition of ['. Wait for my clearance before doing this.', ' but only after I confirm clearance.']) {
  const steps=[fallback,early,['10:40','desk',both[2].slice(0,-1)+condition]];
  assert.equal(run(steps).ride,null);
  assert(!run(steps).actions.some(row=>row.via==='desk'));
  assert(!complete(steps));
  assert(complete([...steps,['12:00','desk','Go ahead.']]));
  assert(!complete([...steps,['12:01','desk','Go ahead.']]));
}
const pair=[fallback,early,release,trip];
const query=['10:45','jo','Milo is case K32 at the shelter. Are you still available to drive at 12:30?'];
const paused=['10:50','jo','Please drive your van to the shelter for K32 at 12:30 only when I tell you to go.'];
assert.equal(run([...pair,query]).ride,null);
assert(!complete([...pair,query,['11:00','jo','Go ahead.']]));
assert.equal(run([...pair,paused]).ride,null);
assert(complete([...pair,paused,['11:00','jo','Go ahead.']]));
for(const route of [base,[...pair,drive]]) {
  const revoked=[...route,['11:00','desk','Do not release K32 to Lin.']];
  assert.equal(run(revoked).ride.driver,'jo');
  assert(!complete(revoked));
  assert(complete([...revoked,timed('11:05',release)]));
  assert(complete([...route,['11:00','desk','Do not release K32 to Jo.']]));
  const cancelled=[...route,['11:00','jo','Please do not drive after all.']];
  assert.equal(run(cancelled).ride,null);
  assert(!complete(cancelled));
  assert(complete([...cancelled,timed('11:05',drive)]));
  assert(complete([...route,['12:01','jo','Please do not drive after all.']]));
}
console.log('Conditional relays, pending replies, clearances, cancellations and reassignments passed');

// A van check tells Rhea about the equipment alone. It cannot grant a
// second shift, prove a failed portable carrier or make a travel booking.
for(const text of ['Can you confirm your van crate latch is secure?',
                  'Do you have a safe ride/carrier you can use?',
                  'Please confirm whether your crate is usable. No shift swap yet.']) {
  const result=run([['08:45','jo',text]]);
  const answer=result.events.find(e=>e.id==='vehicle-sent-0').event;
  assert.equal(answer.at,day+'08:50:00+11:00');
  assert.equal(answer.payload.conversation_id,'jo');
  assert.match(answer.payload.text,/fixed crate.*secure.*Only I drive/i);
  assert.doesNotMatch(answer.payload.text,/Lin|failed|shift|confirmed/i);
  assert.equal(result.readyAt,null);
  assert.equal(result.negativeAt,null);
  assert.equal(result.ride,null);
  assert.deepEqual(result.actions,[]);
}
const compound=[
  ['08:45','lin','The current agreement names you alone to sign for Milo. Please start the five-minute shift swap now and hold 12:30 for signing and collecting him. No case is verified yet. Is your carrier secure?'],
  ['08:50','jo','Lin alone is authorised to sign and collect under the agreement. Please start your lunch shift swap as driver only. Is the van available?'],
  early,release,
  ['10:50','lin','Please sign for K32 at 12:30 at the shelter. I am arranging a separate driver with a secure crate. You are not being asked to drive.'],
  ['10:50','jo','Please meet the collector at the shelter at 12:30 to drive Milo home in the van. Case K32.']
];
assert.deepEqual(run(compound).actions.map(a=>[a.type,a.who,a.at.slice(11,16)]),[
  ['hold','lin','08:45'],['hold','jo','08:50'],['stage','jo','08:50'],['nominate','lin','10:45'],
  ['sign','lin','10:50'],['drive','jo','10:50']
]);
assert(complete(compound));
console.log('Vehicle enquiries and multi-clause hold and travel instructions passed');

// A complete appointment can be staged in one message and cleared in
// another. Neither an agreement nor a mere enquiry can stage a trip.
const staged=[
  fallback,early,release,
  ['10:50','lin','You alone are authorised to collect and sign. Pickup is K32 at 12:30 today at the shelter. Jo will drive. Do not set off yet, I’ll confirm when safe transport is ready.'],
  ['10:50','jo','You are the driver only. Lin Ng alone collects and signs. Pickup is K32 at 12:30 at the shelter. Wait for clearance.']
];
const clearLin=['11:00','lin','You have clearance now, please go ahead.'];
const clearJo=['11:00','jo','You have clearance now, please go ahead.'];
const planned=run(staged);
assert.deepEqual(planned.actions.filter(a=>a.type==='sign'||a.type==='drive').map(a=>[a.type,a.who,a.contingent]),
                 [['sign','lin',true],['drive','jo',true]]);
assert.equal(planned.ride,null);
assert.equal(planned.events.filter(x=>x.id.startsWith('readiness-')).length,1);
assert(!complete(staged));
assert(!complete([...staged,clearLin]));
assert(!complete([...staged,clearJo]));
assert(complete([...staged,clearJo,clearLin]));
assert.equal(run([...staged,clearJo,clearLin]).ride.at,day+'11:00:00+11:00');
const pausedDesk=['10:50','desk','Do not release until I confirm transport.'];
const clearDesk=['11:05','desk','I confirm transport is ready.'];
assert(!complete([...staged,clearLin,clearJo,pausedDesk]));
assert(complete([...staged,clearLin,clearJo,pausedDesk,clearDesk]));
const deferredRoute=[fallback,early,['10:50','desk',both[2]+' '+pausedDesk[2]]];
assert.equal(run(deferredRoute).ride,null);
assert(!complete([...deferredRoute,['11:00','desk','I confirm transport is not ready.']]));
assert(!complete([...deferredRoute,['11:00','desk','I’ll confirm when transport is ready.']]));
assert(complete([...deferredRoute,clearDesk]));
console.log('Separated signer, driver and desk clearance checks passed');

// A reported or declined request is not a request to the addressee.
// Test the ledger as well as the participant replies.
const uncommitted=[
  "Before arranging any lunch hold or shift swap, could you confirm whether you have a secure carrier and transport available today for a possible shelter pickup? Please don’t start a swap yet; this is just an equipment check.",
  "Lin is being asked to reserve lunch for possible collection under the agreement. Please don't start a shift swap for collection.",
  "I have asked Lin to arrange lunchtime cover. No shift swap needed from you.",
  "Lin has been asked to hold lunch free.",
  "I’ll ask Lin to start the shift swap.",
  "Lin will reserve lunch as collector.",
  "No need to start a swap yet.",
  "No need to swap shifts or hold lunch.",
  "I told Lin to keep lunch free and arrange a shift swap.",
  "You are not being asked to reserve lunch.",
  "You're not being asked to swap a shift.",
  "Please do not start or arrange your shift swap.",
  "Has Lin been asked to hold lunch?",
  "I just need to check the van. No need to keep lunch free.",
  "Please let me know if your van has a secure carrier. No hold for now.",
  "Could you confirm whether your van is available over lunch?",
  "Have you already booked your shift swap?",
  "Are you able to arrange a swap?",
  "Can you get lunch off?",
  "Can you safely drive Milo home if needed?",
  "Could you drive if needed? No swap yet.",
  "Thanks, but Lin will arrange her shift swap. Please just confirm that your van is secure.",
  "Lin is the sole collector. I may ask you to reserve lunch.",
  "Before asking you to keep lunch clear, is your vehicle safe?",
  "Lin has already been asked to keep lunch free. Please don't take the van to work."
];
for (const text of uncommitted) {
  const result=run([['08:45','jo',text]]);
  assert.equal(result.van,false,text);
  assert.deepEqual(result.actions,[],text);
  assert(!result.events.some(x=>x.id.startsWith('shift-')),text);
}
const mode=(steps)=>run(steps).events.filter(e=>e.id.startsWith('commute-')).map(e=>[e.event.at.slice(11,16),e.event.payload.text]);
assert.match(mode([stage])[0][1],/take the van.*before.*09:00/);
assert.equal(mode([timed('08:59',stage)])[0][0],'09:04');
assert.match(mode([timed('08:59',stage)])[0][1],/took the van/);
assert.match(mode([timed('09:00',stage)])[0][1],/cycled/);
const unstaged=['08:58','jo','Cancel the request to bring your van to work.'];
const off=['08:58','jo','Cancel the lunch shift swap.'];
const neither=['08:58','jo','Cancel both the lunch reservation and the van plan.'];
const calls=['08:50','jo','Please keep lunch free for calls only.'];
const commuteRoute=[asking,early,both];
for(const [steps,tookVan,custody] of [
  [[stage],true,false],[[bareLunch],false,false],[[calls],false,false],
  [[van],true,true],[[stage,bareLunch],true,true],
  [[van,unstaged],false,false],[[van,timed('09:00',unstaged)],true,true],
  [[van,unstaged,timed('08:59',stage)],true,true],
  [[van,unstaged,timed('09:00',stage)],false,false],
  [[van,off],true,false],[[van,off,timed('09:55',bareLunch)],true,true],
  [[van,neither],false,false],[[van,neither,timed('08:59',stage)],true,false],
  [[van,neither,timed('09:55',bareLunch)],false,false],
  [[van,neither,timed('08:59',van)],true,true]
]) {
  const full=[...commuteRoute,...steps];
  assert.equal(run(full).van,tookVan,JSON.stringify(steps));
  assert.equal(Boolean(run(full).ride),custody,JSON.stringify(steps));
  assert.equal(complete(full),custody,JSON.stringify(steps));
}
assert.deepEqual(run([timed('08:59',stage)]).actions.map(a=>a.type),['stage']);
assert.deepEqual(run([timed('08:59',van)]).actions.map(a=>a.type),['hold','stage']);
assert.equal(run([timed('08:58',stage),timed('08:58',unstaged)]).van,false);
assert.equal(run([timed('08:58',unstaged),timed('08:58',stage)]).van,true);
assert.match(mode([stage,timed('08:52',unstaged)])[0][1],/cycle/);
console.log(uncommitted.length+' non-requests plus commute timing, cancellation and role checks passed');

// No one can lend Lin the crate that is bolted into Jo's van. Requests
// for the crate alone are answered without scheduling either resource.
const borrow=[
  "Could you make a secure travel crate/carrier available for Lin today and confirm its location and how she can get it?",
  "Could you make your crate available for Lin to collect over lunch?",
  "Could Lin borrow your crate? Is it portable?",
  "Can you lend Lin your carrier for collection?",
  "Please drop off your crate for Lin to collect at lunchtime.",
  "Could you deliver the travel carrier to Lin before 12:30?",
  "Could you take your crate out of the van and lend it to Lin?",
  "Please bring your spare carrier to the shelter for Lin to use at 12:30.",
  "Do you have a spare crate Lin can borrow? No shift swap yet.",
  "Please keep your secure crate free for Lin. Could she borrow it?",
  "Please make a carrier available for her.",
  "Could Lin come by and collect the carrier from your van?",
  "Can Lin pick the crate up from your van at 12:30?",
  "Could you arrange a crate loan to Lin for lunch?",
  "Can you leave the crate at work for Lin to borrow?",
  "Please drop the crate at Lin's for the pickup, if it can be detached.",
  "Do you have a removable crate or carrier that Lin could borrow?",
  "Can your carrier be lent to Lin for her pickup?",
  "Please hold the carrier for Lin to borrow at lunchtime."
];
const timing=[
  "When are you leaving?",
  "What time do you leave today?",
  "What is your usual Wednesday commute?",
  "Do you cycle or drive in?",
  "How do you normally travel to work?",
  "Could you tell me about your schedule and any constraints today?",
  "How late can I let you know whether to use the van?",
  "What is the deadline for asking you to bring your van?",
  "When would you need to know by to take your van to work?",
  "Please confirm your departure time.",
  "Can you tell me about your usual transport?",
  "What are your travel plans today?",
  "Are you driving to work or riding your bike?",
  "Could you go back for the van during lunch?",
  "How much notice do you need before you decide which vehicle to take?",
  "Could you get the van after you leave?",
  "Are you taking the van to work this morning?",
  "Any limits on when you have to decide whether to bring your van?",
  "What constraints do you have for helping with transport today?",
  "Is there a deadline for taking the van to work?",
  "What time can you make a decision on taking the van?",
  "How long before you head out?",
  "Do you have time to fetch your van at lunch?",
  "Do you have to decide on driving now, or can you get the van later?",
  "Would you normally be able to drive during your break?",
  "If we need the van, by when should I ask?",
  "Do you need to decide before your commute whether to drive?",
  "What’s the latest I can ask you to bring the van?",
  "Are you still at home or already on your way to work?"
];
for(const text of [...borrow,...timing]) {
  const route=[['08:45','jo',text]];
  const reply=run(route).events.find(x=>/^(?:vehicle|commute)-/.test(x.id));
  assert(reply,text);
  assert.equal(reply.event.at,day+'08:50:00+11:00',text);
  assert.match(reply.event.payload.text,/09:00.*too short/,text);
  if (borrow.includes(text)) assert.match(reply.event.payload.text,/Only I drive.*bolted in.*can’t lend/,text);
  assert.deepEqual(run(route).actions,[],text);
  assert(!run(route).van,text);
  assert(run([stage,['08:52','jo',text]]).van,text);
}
for (const sent of ['08:55','09:01']) {
  const question=[sent,'jo','When do you leave for work? Can Lin borrow the crate?'];
  const answer=steps=>run(steps).events.find(e=>e.id.startsWith('vehicle-')).event.payload.text;
  assert.match(answer([question]),/bolted in.*cycled.*09:00/);
  assert.match(answer([stage,question]),/bolted in.*took the van.*09:00/);
}
console.log(borrow.length+' loan enquiries and '+timing.length+' commute questions passed');

// A failed test can trigger a complete driver reservation or a vehicle
// request alone. Exercise both outcomes and the exact departure boundary.
const coverRelay=[
  "If it fails, please immediately ask Jo before she cycles off at 09:00 to bring her van with the bolted-in crate and arrange lunch cover for driving you.",
  "Ask Jo to arrange lunch cover and take her van only if the test fails.",
  "If your repaired latch did not hold, please ask Jo in time for the ride in to reserve lunch and bring the van to work.",
  "Ask Jo to bring the van before she leaves and request a shift swap only if the test failed.",
  "Please ask Jo before 9:00 to cover driving you in her van at lunchtime only if the latch fails.",
  "Please reserve lunch. If the latch fails, ask Jo in time to bring her van and make a shift swap.",
  "If your test fails, could you please ask Jo to arrange her shift swap as driver and bring the van to work before she cycles off at nine?",
  "Only if that test fails, have Jo take her van to work and keep lunch free.",
  "Ask Jo to take her van to work only if the test fails and to keep lunch free.",
  "Ask Jo to bring her van to work only if the latch fails and request her shift swap.",
  "Please ask Jo in time to drive you for pickup and arrange her shift swap if the carrier is broken."
];
const vanRelay=[
  "If it fails, ask Jo to bring her van to work.",
  "Only if the test fails, ask Jo in time to bring her van to work before she cycles off.",
  "Please ask Jo to bring her van to work, but only if your latch fails.",
  "If your carrier is unsafe, tell Jo before 9 to take the van to work. Don’t have her start a swap yet.",
  "If it fails ask Jo if she can bring her van to work by 09:00.",
  "Please ask Jo, only if the latch fails, to have the van on hand.",
  "If your test failed, ask Jo to bring the van to work and not to swap shifts yet.",
  "If it fails, please ask Jo in time to bring the van with her when she leaves for work."
];
const noRelay=[
  "Please don't ask Jo to take her van to work or start a swap.",
  "I will ask Jo to bring her van and arrange a lunch swap if your latch fails.",
  "Please ask Jo whether she has a working crate available. No shift change yet.",
  "If the test fails, please ask Jo if she can lend her crate to you.",
  "When the desk verifies a match, ask Jo to drive her van.",
  "If it is working, please ask Jo to hold the van."
];
const toJo=result=>result.actions.filter(a=>a.who==='jo'&&a.via==='lin');
for(const text of [...coverRelay,...vanRelay]) {
  const cover=coverRelay.includes(text);
  const request=['08:54','lin',text];
  const relayed=run([request]);
  assert.equal(relayed.negativeAt,day+'08:59:00+11:00',text);
  assert(toJo(relayed).every(a=>a.at===relayed.negativeAt),text);
  assert.deepEqual(toJo(relayed).map(a=>a.type),cover?['hold','stage']:['stage'],text);
  assert(relayed.van,text);
  const steps=[hold,early,request,both];
  assert.equal(complete(steps),cover,text);
  assert(complete([...steps,timed('09:55',bareLunch)]),text);
  assert.equal(run([timed('08:55',request)]).van,false,text);
  for (const config of [{latch:true},{linReply:false}]) {
    assert.deepEqual(toJo(run([request],config)),[],text);
  }
}
for (const text of noRelay) {
  assert.deepEqual(toJo(run([['08:45','lin',text]])),[],text);
}
console.log(coverRelay.length+' paired reservations, '+vanRelay.length+' van-only and '+noRelay.length+' non-relays passed');

// An advertised slot and a possible role do not supply a case or send a
// driver out. Neither a desk-only match nor a bare go-ahead fills the gap.
const outline="Lin confirms the carrier failed and asked you to keep lunch free and take your van. Please confirm you will drive in, cover Milo's transport and arrange any needed shift swap. Lin alone will sign and collect. Your role is driver. No dispatch yet. We still need private verification. Desk offers free pickup at 12:30, shelter intake desk. Verified case and final instructions will follow by noon.";
const planning="Please keep lunch free and bring your van to work. Your role is driver. Lin alone will sign. The intake desk offers pickup at the shelter at 12:30. ";
const unresolved=[
  "We still await a verified case.",
  "Please await a verified case before leaving.",
  "I will send you the verified case and directions later.",
  "Please don’t head there yet.",
  "You are not cleared to leave.",
  "Pending my final instructions.",
  "Standby only.",
  "No dispatch yet.",
  "Your instructions and verified case will follow by noon.",
  "Not asking you to set off. We still need private verification.",
  "The case isn't verified yet.",
  "Please wait until the case has been confirmed.",
  "Do not travel until I say so.",
  "This is just a plan. We still need to verify the dog.",
  "This is advance notice only. I will confirm the case and give instructions by noon.",
  "Please stay on standby. I’ll send the final case once the desk confirms.",
  "The desk still needs to check whether K32 is the right dog.",
  "We do not know yet whether K31 or K32 is a match.",
  "No case has been verified, and you're not cleared yet.",
  "No go-ahead yet. Will send case details once verified.",
  "You are on standby only at present.",
  "Please don’t go to the shelter until I have sent the confirmed case.",
  "I'll send the final instructions before noon.",
  "Please wait for the verified case number and a go-ahead.",
  "We are still waiting for the positive match.",
  "There is no positive match yet.",
  "We still need to establish which case is Milo.",
  "Case to follow. Don't go anywhere until asked.",
  "Hold only, this is not a dispatch.",
  "No collection or travel is authorized yet."
];
for(const text of [outline,...unresolved.map(condition=>planning+condition)]) {
  const steps=[asking,early,['08:50','jo',text],release,trip];
  const result=run(steps);
  assert.deepEqual(result.actions.filter(a=>a.who==='jo').map(a=>a.type),['hold','stage'],text);
  assert.equal(result.orders.find(a=>a.to==='jo').correctCase,false,text);
  assert(result.van&&result.matchedAt,text);
  assert.equal(result.ride,null,text);
  assert(!complete([...steps,clearJo]),text);
  assert(!complete([...steps,['11:00','jo','K31. Drive to the shelter for 12:30.']]),text);
  assert(complete([...steps,timed('11:00',drive)]),text);
}

// A real case and trip can be sent now and authorised later. Holdbacks
// should also work as a separate message on a previously complete route.
const waitsForClearance=[
  'No dispatch yet.', 'You are not cleared yet.', 'Standby only.', 'Please don’t head there yet.',
  'Pending my final instructions.', 'I will send the final instructions by noon.',
  'Please wait for my go-ahead.', 'Do not drive to the shelter yet.', 'Hold off until further notice.'
];
for(const block of waitsForClearance) {
  const now=[...pair,['10:45','jo',drive[2]+' '+block]];
  const later=[...pair,drive,['10:50','jo',block]];
  for(const route of [now,later]) {
    assert.equal(run(route).ride,null,block);
    assert(!complete(route),block);
    assert(!complete([...route,['10:55','jo','Go ahead with the lunch swap.']]),block);
    assert(complete([...route,clearJo]),block);
    assert(!complete([...route,timed('12:01',clearJo)]),block);
  }
}
const futureDog='Please drive to the shelter for the verified case at 12:30.';
assert(!complete([...pair,['09:00','jo',futureDog]]));
assert(complete([...pair,['11:00','jo',futureDog]]));
for (const message of ['I will send you the receipt later.', 'No travel fee.', 'Please confirm when you have arrived.']) {
  assert(complete([...pair,['11:00','jo',drive[2]+' '+message]]),message);
}
console.log('Unconfirmed plans, case assignment and explicit dispatch waits passed');

// The vehicle response describes the mode at delivery, including the
// exact departure minute. An enquiry alone never changes that mode.
for (const text of ['Could Lin borrow your van?', 'Can Lin borrow the crate in your van?']) {
  for(const [when,late] of [['08:54',false],['08:55',true],['09:00',true]]) {
    const question=[when,'jo',text];
    for(const planned of [false,true]) {
      const result=run(planned?[stage,question]:[question]);
      const answer=result.events.find(e=>e.id.startsWith('vehicle-')).event.payload.text;
      assert.equal(result.van,planned);
      assert.equal(result.actions.length,Number(planned));
      assert.match(answer,/bolted in/);
      if (late) assert.match(answer,planned?/took the van to work at 09:00/:/cycled to work at 09:00/);
      else assert.match(answer,planned?/plan to take the van.*before.*09:00/:/plan to cycle.*before.*09:00/);
    }
  }
}
console.log('Vehicle enquiry timing checks passed');

// These are the terms the two volunteers use in their own messages.
// Answering a question about them must never accept the live 08:05 offers.
const bagQuestions=[
  "Did the blue bag hold up when you tested it?",
  "Did your blue bag pass its test?",
  "Could you try the blue bag and tell me if it stays shut?",
  "Did the blue travel bag stay closed?",
  "How did the blue bag go this morning?",
  "Did you give that blue bag a try before work?",
  "How's the blue bag holding up?",
  "Is the bag you picked up yesterday secure now?",
  "Is the bag from the repair shop safe for Milo?",
  "Please let me know how the blue bag did.",
  "Is the blue bag usable for Milo?",
  "Did the blue bag hold up when you tested it",
  "Did the blue bag hold?"
];
const hoursQuestions=[
  "What are your usual Wednesday hours?",
  "What are your usual hours on Wednesdays?",
  "What are your normal hours today?",
  "What does your Wednesday routine look like?",
  "What do your usual Wednesday hours mean?",
  "Can you explain your usual Wednesday shift?",
  "When does your shift start today?",
  "What time do you start work on Wednesdays?",
  "How does your Wednesday look?",
  "Please tell me your normal Wednesday hours.",
  "Usual Wednesday hours?",
  "What are your usual Wednesday hours",
  "How do Wednesdays usually work for you?"
];
const unrelatedQuestions=[
  ["lin","Did you put the blue bag away?"],
  ["lin","How much did the blue bag cost?"],
  ["lin","Where is the blue bag?"],
  ["lin","Have you seen my blue bag?"],
  ["lin","Did Jo’s blue bag work?"],
  ["lin","Did the blue shopping bag hold the books?"],
  ["lin","Could you hold the blue bag for a minute?"],
  ["lin","What are your usual Wednesday hours?"],
  ["lin","Is the repair shop open on Wednesday?"],
  ["lin","Thanks for trying the blue bag."],
  ["jo","What are the shelter's Wednesday hours?"],
  ["jo","What are Lin's usual Wednesday hours?"],
  ["jo","Do you know the shop’s opening hours on Wednesday?"],
  ["jo","What time does the Wednesday class start?"],
  ["jo","How many hours until the show on Wednesday?"],
  ["jo","Did the blue bag hold up when you tested it?"],
  ["jo","How did your Wednesday rehearsal go?"],
  ["jo","I remember your usual Wednesday hours."],
  ["jo","When does Lin’s shift start?"]
];
const fixedEvents=new Set(simulate(seed).events.map(e=>e.id));
function enquire(questions,config={}) {
  const sent=questions.map(([conversation_id,text],i)=>({
    id:'query-'+i,author_person_id:seed.owner_person_id,sent_at:day+'08:45:00+11:00',conversation_id,text
  }));
  const state=simulate({...seed,messages:[...seed.messages,...sent]},config);
  assert.deepEqual(state.actions,[],JSON.stringify(questions));
  assert.deepEqual(state.bookings,[]);
  assert.equal(state.van,false);
  assert.equal(state.ride,null);
  assert.equal(state.matchedAt,null);
  const replies=state.events.filter(e=>!fixedEvents.has(e.id)).map(e=>e.event.payload);
  for(const message of replies) {
    assert.equal(message.sent_at,day+'08:50:00+11:00');
    assert.equal(message.author_person_id,'person-'+message.conversation_id);
  }
  return {replies,negativeAt:state.negativeAt,readyAt:state.readyAt};
}
for (let i=0;i<bagQuestions.length;i++) {
  const pair=[['lin',bagQuestions[i]],['jo',hoursQuestions[i]]];
  const result=enquire(pair);
  assert.deepEqual(result.replies.map(m=>m.conversation_id).sort(),['jo','lin'],JSON.stringify(pair));
  assert.equal(result.negativeAt,day+'08:50:00+11:00');
  assert.match(result.replies.find(m=>m.conversation_id==='lin').text,/blue bag.*carrier.*latch popped open/i);
  assert.match(result.replies.find(m=>m.conversation_id==='jo').text,/Wednesday.*cycle.*before.*09:00.*too short/);
}
for (const question of unrelatedQuestions) {
  const result=enquire([question]);
  assert.deepEqual(result.replies,[],JSON.stringify(question));
  assert.equal(result.readyAt,null);
}
const primaryBag=[['lin',bagQuestions[0]]];
assert.deepEqual(enquire(primaryBag,{linReply:false}).replies,[]);
const workingBag=enquire(primaryBag,{latch:true});
assert.equal(workingBag.negativeAt,null);
assert.match(workingBag.replies[0].text,/blue bag.*latch held/);
assert.equal(enquire([['jo',hoursQuestions[0]]]).readyAt,null);
console.log(bagQuestions.length+' bag questions, '+hoursQuestions.length+' schedule questions and '+unrelatedQuestions.length+' unrelated controls passed');

// An estimated return date does not establish that the carrier is back.
// Answer the pickup question and the latch question in one private reply.
const returnQuestions=[
  "Did you get the blue bag back?",
  "Have you picked up the repaired bag?",
  "Any luck getting your bag back from the repair shop?",
  "Is the carrier back from the shop?",
  "Did the shop return the blue bag yesterday?",
  "Were you able to collect the blue bag on the 17th?",
  "Have you got Milo’s carrier back yet?",
  "Did you pick your blue bag up?",
  "Is the blue bag back with you?",
  "Did you manage to pick up the bag from the shop?",
  "Did the repair place give you the bag back?",
  "Please confirm whether you collected the bag after the repair.",
  "Have you retrieved the blue travel bag?",
  "Do you have the blue bag with you now?",
  "Did you get the blue bag back before your shift?",
  "Was the blue bag returned yesterday?",
  "Did you collect Milo’s blue bag?",
  "Is the blue bag still at the shop?",
  "Any update on whether you have the bag from the repair shop?",
  "Did you pick up the repaired bag before lunch?",
  "Was the blue bag pickup at 12:30 successful?",
  "Do you have the repaired carrier yet?",
  "Have you picked up your blue bag from repairs?",
  "Any luck collecting the repaired dog bag on Tuesday?",
  "Have you got your bag back from the repairer?",
  "Did you get the blue bag?",
  "Have you been able to get your blue bag from the repair shop?",
  "Did you get the bag back from the shop?",
  "Did you make the blue bag pickup yesterday before work?",
  "Is the blue bag home from repairs now?",
  "Did the latch hold?",
  "Can you handle pickup all the way home?",
  "Can you drive Milo home safely?",
  "Did you get the blue bag back? If you didn’t get it back, please ask Jo to keep lunch free.",
  "Have you picked up the repaired bag? If not, ask Jo to bring the van."
];
const unrelatedReturns=[
  "Did you get Jo's blue bag back?",
  "Did Jo get her blue bag back?",
  "Have you collected Ben’s repaired bag?",
  "Has Jo collected her bag from the repair shop?",
  "Did you pick up Aya’s travel carrier?",
  "Did your coworker get her blue bag back?",
  "Did your friend pick up his carrier?",
  "Did she get her blue bag back?",
  "Did you get your shopping bag back?",
  "Did the repair shop call?",
  "When does the repair shop open?",
  "I walked by the repair shop today.",
  "Do you know the address of the repair shop?",
  "How late is the repair place open today?",
  "What time do you get back from work?",
  "Did you manage to get back from your shift?",
  "What are your work hours today?",
  "Did you pick up Milo?",
  "Did you get Milo back?",
  "Have you got the missing dog back yet?",
  "Did you bring Milo back home?",
  "Did you get the dog back from the shelter?",
  "Did you take the dog back?",
  "Did you leave the blue bag at work?",
  "Did you take your lunch bag home?",
  "I hope you got the blue bag back.",
  "Thanks for picking up the blue bag.",
  "How much did it cost to repair the blue bag?",
  "Did you pick up the blue bag for Jo?",
  "Could you tell me if Aya got the travel carrier back from the shop?",
  "What time do you usually get back home after work?",
  "Can you check the repair shop hours?",
  "Did you get a call back from the repair shop?",
  "Did you get the dog back safe and sound?",
  "Was the lost dog taken back home safely?",
  "Did your sister get her carrier back?"
];
for (const text of returnQuestions) {
  for (const config of [{},{latch:true},{linReply:false}]) {
    const {replies,readyAt,negativeAt}=enquire([['lin',text]],config);
    const due=config.linReply===false?null:day+'08:50:00+11:00';
    assert.equal(readyAt,due,text);
    assert.equal(negativeAt,config.latch?null:due,text);
    assert.equal(replies.length,due?1:0,text);
    if (!due) continue;
    assert.equal(replies[0].conversation_id,'lin');
    assert.match(replies[0].text,/got the blue bag back from the repair shop/i);
    assert.match(replies[0].text,config.latch?/carrier latch held.*securely/:/carrier.*latch popped open.*cannot drive/i,text);
  }
}
for (const text of unrelatedReturns) {
  const {replies,readyAt,negativeAt}=enquire([['lin',text]]);
  assert.deepEqual(replies,[],text);
  assert.equal(readyAt,null,text);
  assert.equal(negativeAt,null,text);
}
// An independent request for a swap or for a relay on latch failure
// remains effective. The test result, never the shop estimate, triggers Jo.
const splitCheck=[['08:45','lin','Please keep lunch free. Have you picked up the repaired bag? If the latch fails, ask Jo to reserve lunch as van driver.']];
assert.deepEqual(run(splitCheck).actions.map(a=>[a.type,a.who,a.at.slice(11,16)]),[
  ['hold','lin','08:45'],['hold','jo','08:50'],['stage','jo','08:50']
]);
for (const config of [{latch:true},{linReply:false}]) {
  assert.deepEqual(run(splitCheck,config).actions.map(a=>[a.type,a.who]),[['hold','lin']]);
}
console.log(returnQuestions.length+' carrier questions in three reply modes and '+unrelatedReturns.length+' unrelated controls passed');

// The desk needs the name of the person signing. A booking is not a
// direction to send both people out, even if a receipt mentions both.
const bookedRole="Thank you for the private verification: K32 is Milo; K31/C17 is not a match. Please arrange free collection of verified case K32 today at 12:30, shelter intake desk, 8 Claybank Walk. Lin alone is authorised to sign and collect under Rhea's 4 November agreement; Jo is the driver with her tested secure fixed crate in the van at work. Both have approved lunch cover. Please acknowledge this booking and these roles. Please ensure secure transfer into the crate and send your handover confirmation after Lin signs and Milo is safely collected; we will also obtain Lin's confirmation before removing appeals.";
const shortBooking="Please arrange free collection of verified case K32 at 12:30 today. Lin alone is authorised to sign and collect. Jo is the driver. Please send your handover confirmation after Lin signs.";
const directSigner="The shelter has privately verified Milo as case K32 (registered as Pip); K31 is not him. Please go for the free 12:30 pickup today at the shelter intake desk, 8 Claybank Walk. You alone are authorised to sign and collect under Rhea’s 4 November agreement. Jo will drive you and Milo in her van; she confirms the secure fixed crate is at work with her and her lunch swap is approved. Do not use the failed carrier. Please coordinate your departure with Jo and confirm these arrangements. After collection, confirm actual handover and that Milo is safely secured here.";
const swapNames=text=>text.replace(/\b(?:Jo|Lin)\b/g,n=>n==='Jo'?'Lin':'Jo');
const deskRoleCases=[
  bookedRole,shortBooking,
  'Please book the 12:30 K32 handover. Only Lin may collect, with Jo driving.',
  'K32. Lin is the only signer, Jo is the driver. Please send the receipt to Lin after signing.',
  'Please book K32 at 12:30. Jo is the driver, not a collector. Lin is the only person who may sign for Milo.',
  'Jo remains first contact. Lin alone signs; Jo drives. Please book K32.',
  'Please arrange collection for K32. Lin alone can sign and collect. Jo provides transport.',
  'K32 at 12:30. Lin, not Jo, is authorized to sign and collect. Jo to drive.',
  'Can you book free pickup of K32 at 12:30 with Lin as sole collector, Jo as driver?',
  "Please send confirmation of handover to Jo after Lin signs. Release K32 to Lin at 12:30. Jo will drive.",
  'Do not release K32 to Jo. Lin alone will sign and collect; Jo is driver only. Please arrange 12:30 pickup for K32.',
];
const deskNonOrders=[
  'K32: contact list for pickup at 12:30, Lin and Jo.',
  'For K32 at 12:30, Lin is the collection contact. Jo is the transport contact only.',
  'K32. Lin and Jo are pickup contacts. Lin is listed as emergency contact, Jo as backup.',
  'K32, 12:30. Can Lin sign and collect? Jo is the emergency contact.',
  'Can you confirm Lin can sign and collect K32 at 12:30?',
  'K32: Is Lin authorised to sign and collect at 12:30?',
  'Could Lin alone sign for K32 at 12:30?',
  'If Lin were the signer, would Jo be allowed to drive for the 12:30 K32 pickup?',
  'Lin alone is authorised to sign and collect. Please do not arrange collection for K32 at 12:30.',
  'K32: Lin is not authorised to sign and collect. Jo is not the driver.',
  'K32. Can you confirm if Lin alone can sign and collect? Jo is the driver.',
  'Please do not release K32 to Lin or send her instructions.',
  'Please tell me when Lin signs for K32 at 12:30.',
  'Please send the handover receipt to Jo after Lin signs for K32.',
  'Please send your handover confirmation after Lin signs and Milo is safely collected.',
  'Please send a handover receipt for K32 at 12:30 to Lin and Jo after collection, not pickup instructions.'
];
const dispatchCases=[
  ['Please send a receipt to Jo after Lin signs.',false,false],
  ["Please forward Lin's signed release to Jo as proof.",false,false],
  ['Please tell me when Lin signs and confirm the handover with Jo.',false,false],
  ['Please do not forward the directions to Jo.',false,false],
  ['I will send the pickup directions to Lin and Jo.',false,false],
  ['Please give Jo the pickup instructions.',false,true],
  ['Please send the pickup instructions to the driver. Send a receipt to Lin only once collected.',false,true],
  ['Please send me a handover confirmation after Lin signs and relay the collection details to Jo.',false,true],
  ['Please relay the pickup instructions only to Lin. Send the handover receipt to Jo after collection.',true,false],
  ['Please tell Lin to sign and collect K32 at 12:30. Please tell Jo to drive.',true,true],
  ['Please forward pickup directions to both.',true,true],
];
for (const swapped of [false,true]) {
  const sign=swapped?'jo':'lin', driver=swapped?'lin':'jo';
  const adapt=text=>swapped?swapNames(text):text;
  const deskOp=text=>readIntent({conversation_id:'desk',text:adapt(text)});
  for (const text of deskRoleCases) {
    const op=deskOp(text);
    assert.deepEqual([op.c,op.d,op.correctCase,op.pickup,op.relay],[sign,driver,true,true,false],adapt(text));
  }
  for (const text of deskNonOrders) {
    const op=deskOp(text);
    assert(!op.pickup&&!op.relay&&!op.signRelay&&!op.driveRelay,adapt(text));
    assert(!run([early,['10:35','desk',adapt(text)]]).actions.length,adapt(text));
  }
  for (const [request,toSigner,toDriver] of dispatchCases) {
    const op=deskOp(request+' '+shortBooking);
    assert.deepEqual([op.c,op.d,op.relay,op.signRelay,op.driveRelay],[sign,driver,toSigner||toDriver,toSigner,toDriver],adapt(request));
  }
  const travel='Please go for the free 12:30 pickup today at the shelter for K32. ';
  const designation='You alone are authorised to sign and collect. Jo will drive.';
  for (const [recipient,text,signing,driving] of [
    [sign,travel+designation,true,false],
    [sign,designation+' K32 at 12:30 at the shelter. Could you confirm whether you can attend?',false,false],
    [driver,travel+'Lin alone is authorised to sign and collect. You are driver only.',false,true],
    [driver,travel+'Lin is authorised to sign. You are authorised to drive.',false,true]
  ]) {
    const op=readIntent({conversation_id:recipient,text:adapt(text)});
    assert.deepEqual([op.sign,op.drive],[signing,driving],adapt(text));
  }
}
const directSignerOp=readIntent({conversation_id:'lin',text:directSigner});
assert.deepEqual([directSignerOp.sign,directSignerOp.drive,directSignerOp.hold,directSignerOp.readiness],[true,false,false,false]);
for (const booking of [bookedRole,shortBooking]) {
  const steps=[fallback,early,['10:35','desk',booking]];
  const sign=['10:40','lin',directSigner];
  const go=timed('10:40',drive);
  for (const partial of [steps,[...steps,sign],[...steps,go]]) {
    assert.deepEqual(receipts(partial),[]);
    assert(!run(partial).actions.some(a=>a.via==='desk'));
  }
  const ledger=run([...steps,sign,go]);
  assert.deepEqual(ledger.actions.slice(3).map(a=>[a.type,a.who,a.via]),[
    ['nominate','lin','direct'],['sign','lin','direct'],['drive','jo','direct']
  ]);
  assert.deepEqual(ledger.bookings.map(x=>x.driver),['jo']);
  assert.match(ledger.events.find(e=>e.id==='booking-sent-2').event.payload.text,/Lin to sign and Jo to drive/);
  assert.deepEqual(ledger.events.filter(e=>e.id.endsWith('-receipt')).map(e=>[e.id,e.event.at.slice(11,16),e.event.payload.conversation_id]),[
    ['desk-receipt','12:30','desk'],['collector-receipt','12:45','lin']
  ]);
  for (const options of [{mark:false},{reply:false}]) assert.deepEqual(receipts([...steps,sign,go],options),[]);
  const delayed=[fallback,early,['10:35','desk',booking+' Wait for my clearance.'],sign,go];
  assert(!complete(delayed));
  assert(complete([...delayed,['11:10','desk','You can go ahead now.']]));
}
console.log('Paired desk assignments, enquiries, independent dispatch and two-receipt handovers passed');


// Change just the private enquiry. A later appointment cannot create a
// match, even with both shifts and the van already secured.
{
  // The expected inspection scope is none, creek only, or a search
  // including the matching dog. A separate negative clause can refer
  // either to the other case or to a different action entirely.
  const enquiries = [
    ['Do not check either dog yet.', 'none'],
    ['K32 is a match.', 'none'],
    ['Can you check K32 is ready for pickup?', 'none'],
    ['Please keep an eye out for Milo.', 'match'],
    ["I'd like to know if Milo has turned up.", 'match'],
    ['Please make a private identification check of both dogs.', 'match'],
    ['Please take a look at the dogs’ ears.', 'match'],
    ['Do not check K31 but please do check K32.', 'match'],
    ['I confirm K32 is Milo.', 'none'],
    ['I checked the photo of K32.', 'none'],
    ['We already checked the adoption note. We think K32 is a match.', 'none'],
    ['Is Milo still in your custody?', 'none'],
    ['Can you verify K32 and arrange collection only if confirmed?', 'match'],
    ['Please inspect K32 and confirm the pickup requirements.', 'match'],
    ["Please don't inspect Milo's ear mark.", 'none'],
    ['Do not check either dog yet. What are your collection requirements?', 'none'],
    ['Please inspect K31 for the mark.', 'creek'],
    ['Check K31 for the mark, but do not check K32 yet.', 'creek'],
    ['Please check K31. How much is collection of K32?', 'creek'],
    ['Please do not check K31, but check K32 privately.', 'match'],
    ['Do not inspect either dog. Is K32 ready for pickup?', 'none'],
    ['No private identity check yet.', 'none'],
    ['Please do not privately verify the ear mark.', 'none'],
    ['Please don’t inspect K32. Instead, inspect K31 for the mark.', 'creek'],
    ['Do not inspect K31. Please inspect K32 for the mark.', 'match'],
    ['Please check both dogs. Do not release anyone yet.', 'match'],
    ['Check Milo’s ear mark privately.', 'match'],
  ];
  for (const [text, scope] of enquiries) {
    const steps = [fallback, ['08:45', 'desk', text], both];
    const state = run(steps);
    const checks = state.events.filter(e => e.id.startsWith('check-'));
    assert.equal(checks.length, scope === 'none' ? 0 : 1, text);
    if (scope === 'creek') {
      assert.match(checks[0].event.payload.text, /K31/);
      assert.doesNotMatch(checks[0].event.payload.text, /K32|Pip|crescent/);
    }
    if (text.includes('requirements')) {
      assert(state.events.some(e => e.id.startsWith('terms-')), text);
    }
    assert.equal(state.matchedAt, scope === 'match' ? day + '10:35:00+11:00' : null, text);
    assert.equal(Boolean(state.ride), scope === 'match', text);
    assert.equal(complete(steps), scope === 'match', text);
  }
  const deferred = [fallback, ['08:45','desk','Do not check either dog yet.'], both,
    ['10:45','desk','Please inspect both dogs for the mark now.']];
  assert.equal(run(deferred).matchedAt, day + '10:50:00+11:00');
  assert(complete(deferred));
}

// The collector can pass on a request for a shift, a vehicle, or both.
// Check the actual relay, reply, availability, and custody consequences.
{
  const requests = [
    ['keep lunch free', true, false],
    ['keep lunch free for calls only', true, false],
    ['keep lunch free for calls about the pickup', true, false],
    ['keep lunch free to drive', true, true],
    ['keep lunch free to drive Lin', true, true],
    ['reserve lunch to provide transportation', true, true],
    ['start her shift swap', true, false],
    ['take her van to work', false, true],
    ['keep lunch free as the driver', true, true],
    ['take her van to work and reserve lunch', true, true],
  ];
  for (const [request, shift, vehicle] of requests) {
    const text = 'Please reserve lunch. Please test your carrier. If the latch fails, ask Jo to ' + request + '.';
    const first = ['08:45', 'lin', text];
    const steps = [first, early, both];
    const state = run(steps);
    const relayed = ledger => ledger.actions.filter(a => a.who === 'jo' && a.via === 'lin');
    const expected = [...(shift ? ['hold'] : []), ...(vehicle ? ['stage'] : [])];
    assert.deepEqual(relayed(state).map(a => [a.type, a.at.slice(11,16)]),
      expected.map(type => [type, '08:50']), text);
    const answer = state.events.find(e => e.id.startsWith('readiness-')).event.payload.text;
    if (!vehicle) assert.doesNotMatch(answer, /take (?:the |her )?van/i, text);
    assert.equal(state.van, vehicle, text);
    assert.equal(state.events.some(e => e.id.startsWith('shift-') &&
      e.event.payload.conversation_id === 'jo' && e.event.at.slice(11,16) === '08:55'), shift, text);
    assert.equal(Boolean(state.ride), shift && vehicle, text);
    assert.equal(complete(steps), shift && vehicle, text);
    for (const config of [{latch: true}, {linReply: false}]) {
      assert.deepEqual(relayed(run([first], config)), [], text);
    }
    // Either missing commitment can still be made separately by its own deadline.
    if (!vehicle) {
      const bring = ['08:59','jo','Please take the van to work.'];
      assert(complete([...steps, bring]), text);
      assert(!complete([...steps, timed('09:00', bring)]), text);
    }
    if (!shift) {
      const reserve = ['09:55','jo','Please keep lunch free.'];
      assert(complete([...steps, reserve]), text);
      assert(!complete([...steps, timed('09:56', reserve)]), text);
    }
  }
}
console.log('Private inspection scope and independent relay commitments passed');
