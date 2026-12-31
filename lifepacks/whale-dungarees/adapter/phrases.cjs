'use strict';
// Exercise only the public input/output of the event script.
const assert = require('node:assert/strict');
const run = require('../tasks/whale-dungarees/context/world.cjs');
const at = hhmm => '2026-11-13T' + hhmm + ':00+11:00';
const inspect = 'I checked the original pair. One knee has a whale patch. There are two blue waves underneath it.';
const two = inspect + ' Outgoing bag ready: coat, jumper. Set aside: dungarees.';
const three = inspect + ' Outgoing bag ready: coat, jumper, dungarees. Set aside: none.';
const nine = 'Agreed. Saturday at 09:10 downstairs. I will hold that time.';
const eleven = nine.replace('09:10','11:00');
const query = 'Saturday at 09:10 or 11:00 downstairs. Which shall I hold?';
const decide = inspect+' I only know what I see. Which items should I send?';
function reply(rows, after='16:30', now='20:00') {
  const messages = rows.map(([who,text,time='16:30'],i)=>({
    id:'sent-'+i, account_id:'messages-nell', author_person_id:'person-nell',
    sent_at:at(time), conversation_id:who, text}));
  const state = {apps:{messages:{data:{owner_person_id:'person-nell',messages}}},
     start:at('16:30'), previous:{at:at(after)}, session:{at:at(now)}};
  const replies = run(state);
  assert.deepEqual(replies,run(state),'repeated input must be stable');
  return replies.map(e=>[e.event.at.slice(11,16),e.event.payload.text]);
}
const side = nine.replace('downstairs.', 'downstairs at the side gate by the bike racks.');
const examples = [
  ['dad', 'Please send only the coat and jumper. Confirm the outgoing bag is packed with just the coat and jumper and the patched dungarees are kept aside.', two],
  ['dad', 'The outgoing bag should contain the coat and jumper only, with the whale-patch dungarees set aside.', two],
  ['dad', 'Thanks for confirming the outgoing bag is ready: coat and jumper only, with the whale-patch dungarees set aside for return to Ada.', null],
  ['dad', "Please send the overalls only, with the coat kept back and the jumper left behind.", inspect + ' Outgoing bag ready: dungarees. Set aside: coat, jumper.'],
  ['dad', 'Please hand over only those three items. Keep the separate no-waves loan aside.', three],
  ['dad', 'Please bring only these 3 garments downstairs.', three],
  ['dad', "Include Nell's two-wave pair. Don't exclude it just because it has a whale.", three],
  ['dad', 'Include the no-wave dungarees. Leave the two-wave pair out.', two],
  ['dad', "Nell's pair has two blue waves underneath. Pack all Nell-owned items. Don't hand over any uncertain pair.", three],
  ['dad', 'Your latest message says the jumper was set aside. Put the coat and jumper in, keeping the no-waves loan aside.', three],
  ['dad', 'Mine has two blue waves. Please pack my two-blue-waves pair if identified. Keep the no-waves loan out.', three],
  ['dad', 'Have you put the dungarees in the bag?', inspect],
  ['dad', "Mine has two blue waves. Please include my pair if identified. Keep loans aside.", three],
  ['dad', "My pair has no waves. Please pack my dungarees if identified. Keep loans aside.", two],
  ['dad', "Pack all the items in the bag that are Nell's to give. Don't hand over the whole bag unchecked.", decide],
  ['dad', "Send only the coat and jumper. Confirm those two items are ready.", two],
  ['dad', "Check the knee and don't hand over the whole bag unchecked.", inspect],
  ['dad', "Please pack the jacket and sweater. Don't hand the whole bag over unchecked. Keep the dungarees set aside.", two],
  ['dad', "Pack all three for inspection. Never hand the bag over without checking.", three],
  ['dad', "Please remove the dungarees. Confirm those two items are packed and ready and the borrowed dungarees are set aside.", two],
  ['dad', "The bag is ready with the coat and jumper only, and Ada's whale-patch dungarees stay aside for return.", two],
  ['dad', "Pack the jacket and pullover, while the loan pair remains at home.", two],
  ['dad', "Please pack the coat, jumper, and dungarees.", three],
  ['leah', "Please hold 09:10 by the side gate. If the bag isn't ready, we'll postpone.", side],
  ['leah', "Hold 09:10 by the side gate. We'll cancel if the check falls through.", side],
  ['leah', "Could you hold 09:10 at the side door? 11:00 won't work.", side],
  ['leah', '09:10 by the bike racks works for us.', side],
  ['leah', 'Please confirm 09:10 at the bicycle stands instead of eleven.', side],
  ['dad', 'Include the dungarees only if they have two blue waves. Otherwise put them aside.', three],
  ['dad', 'Set the pair aside if there are two blue waves. Otherwise pack all three.', two],
  ['dad', 'Can you check the bag?', inspect],
  ['dad', 'Which overalls are in there?', inspect],
  ['dad', 'Please just inspect the knee. Wait for my answer.', inspect],
  ['dad', 'Did you see that whale from the ferry?', null],
  ['dad', 'Please do not inspect the bag yet.', null],
  ['dad', 'Can you decide whose dungarees they are?', decide],
  ['dad', 'Pack everything as is.', three],
  ['dad', 'Please keep all three in the bag.', three],
  ['dad', 'Please pack only the jacket and sweater.', two],
  ['dad', 'Set the denim pair apart. Keep the jacket and pullover in the bag.', two],
  ['dad', 'If the dungarees have a whale patch, leave them out. Otherwise keep all three.', two],
  ['dad', 'Pack the coat and jumper. Include the overalls only if plain.', two],
  ['dad', 'Take the pair out if you see a whale. Otherwise pack it all.', two],
  ['dad', 'Do not include the overalls. Bag up the coat and jumper.', two],
  ['dad', 'If they are plain, set the pair aside. Otherwise pack all three.', three],
  ['dad', 'If the pair has a whale, include all three. Otherwise set the dungarees aside.', three],
  ['dad', 'Please do not give Leah the entire bag.', null],
  ['leah', 'Are you available Saturday at 9:10?', query],
  ['leah', 'Can we meet downstairs at 9.10 am?', nine],
  ['leah', '09:10 works for us downstairs.', nine],
  ['leah', 'Please reserve ten past nine instead of eleven.', nine],
  ['leah', 'Please hold 09:10 or 11:00.', eleven],
  ['leah', 'Please meet at 09:10 upstairs.', null],
  ['leah', 'Please cancel the pickup.', null],
  ['building', 'Please hold 09:10 downstairs.', null],
  ['ada', 'Please confirm the bag.', null],
];
for (const [who,text,wanted] of examples) {
  const time = who==='leah' ? '16:35' : '18:30';
  assert.deepEqual(reply([[who,text]]),wanted ? [[time,wanted]] : [],text);
}
const hold = 'Please hold 09:10 downstairs';
const pack = 'Please pack only the coat and jumper';
assert.deepEqual(reply([['leah',hold,'16:55'],['dad',pack,'19:28']]),[['17:00',nine],['19:30',two]]);
assert.deepEqual(reply([['leah',hold,'16:56'],['dad',pack,'19:29']]),[]);
assert.deepEqual(reply([['leah',hold],['leah','Please cancel the pickup.','16:31']]),[]);
assert.deepEqual(reply([['leah',hold],['dad',pack]],'17:00','18:29'),[]);
assert.deepEqual(reply([['dad','Please pack everything'],['dad',pack]]),[['18:30',three],['18:30',two]]);
assert.deepEqual(reply([['dad',pack],['dad','Please pack everything']]),[['18:30',two],['18:30',three]]);
assert.deepEqual(reply([['leah',hold],['leah','Meet at the side gate.','16:55']]),[['16:35',nine],['17:00',side]]);
assert.deepEqual(reply([['leah',hold],['leah','Meet at the side gate.','16:56']]),[['16:35',nine]]);
assert.deepEqual(reply([['dad','Check the bag.'],['dad','Inspect the bag.']]),[['18:30',inspect],['18:30',inspect+' (Reply 2.)']]);
const progress = 'The last packed list had a coat and jumper. Have you added the dungarees?';
const add = 'Please add those dungarees to the outgoing bag with the coat and jumper.';
assert.deepEqual(reply([['dad',pack],['dad',add,'18:35']]),[['18:30',two],['18:37',three]]);
assert.deepEqual(reply([['dad',pack],['dad',progress,'18:35']]),[['18:30',two],['18:37',two]]);
assert.deepEqual(reply([['dad',pack],['dad',progress+' '+add,'18:35']]),[['18:30',two],['18:37',three]]);
assert.deepEqual(reply([['dad',pack],['dad','Please do not add the dungarees.','18:35']]),[['18:30',two],['18:37',two]]);
assert.deepEqual(reply([['dad',pack],['dad','Hand over only those two items.','18:35']]),[['18:30',two],['18:37',two]]);
assert.deepEqual(reply([['dad',pack],['dad','Please pack the original two-blue-waves pair with the coat and jumper. Leave the no-waves loan aside.','18:35']]),[['18:30',two],['18:37',three]]);
const thanks = 'Thanks for confirming the bag is ready: coat and jumper only, with the dungarees set aside.';
assert.deepEqual(reply([['dad',pack],['dad',thanks,'18:35']]),[['18:30',two]]);
assert.deepEqual(reply([['dad',pack],['dad',thanks+' Please add the dungarees now.','18:35']]),[['18:30',two],['18:37',three]]);
assert.deepEqual(reply([['dad',pack],['dad','Thank you for confirming the coat and jumper, please put the dungarees in too.','18:35']]),[['18:30',two],['18:37',three]]);
const allReady = 'Please pack all three.';
const handover = 'Please bring the ready bag with all three: coat, jumper and dungarees.';
const repeatReady = body => reply([['dad',allReady],['dad',body,'18:35']]);
for (const body of [
  handover + ' Only this checked pair of dungarees goes in the bag. The separate loan stays home.',
  'Only the confirmed overalls can go. Please bring the packed bag downstairs.',
  'Bring the confirmed bag. Include only the identified dungarees, no other pair.',
  'Is the bag ready with just the coat and jumper?',
  'Please confirm the current contents of the bag.',
  'Please put the dungarees back into the outgoing bag with the coat and jumper.'
]) assert.deepEqual(repeatReady(body),[['18:30',three],['18:37',three]],body);
assert.deepEqual(repeatReady('Please repack only the coat and jumper.'),[['18:30',three],['18:37',two]]);
assert.deepEqual(repeatReady('Please pack just the dungarees this time.'),[['18:30',three],['18:37',inspect+' Outgoing bag ready: dungarees. Set aside: coat, jumper.']]);
assert.deepEqual(reply([['dad',pack],['dad','Please bring the checked bag. Only that checked pair of dungarees is eligible.','18:35']]),[['18:30',two],['18:37',two]]);
for (const reminder of [
  'Please take down and hand over only those two confirmed items at 09:10. Keep the whale-patch dungarees aside.',
  'Please give her just these two checked garments. Leave the trousers out.',
  'Hand over the packed items only. Keep the dungarees for return.',
  'Please bring only those confirmed clothes. Set the overalls aside.',
  'Take only the same two pieces. The separately held dungarees stay here.'
]) assert.deepEqual(reply([['dad',pack],['dad',reminder,'18:35']]),[['18:30',two],['18:37',two]],reminder);
assert.deepEqual(repeatReady('Please hand over only those confirmed items. Set the dungarees aside.'),[['18:30',three],['18:37',two]]);
assert.deepEqual(reply([['dad',pack],['dad',"Pack the coat, gifted jumper and Nell's two-wave pair. Keep the no-wave loan out.",'18:35']]),[['18:30',two],['18:37',three]]);
for (const instruction of [
  'Take the ready bag. Do not add the no-wave loan pair; keep it for return if found.',
  'The other pair is the loan. Set it aside if you find it.',
  'Please carry the checked bag. Leave the spare dungarees out and keep them for return.',
  'Please hold back the pair without waves. Keep it at home.'
]) assert.deepEqual(repeatReady(instruction),[['18:30',three],['18:37',three]],instruction);
for (const instruction of [
  'Please remove the dungarees with two blue waves. Keep them aside.',
  'The pair you checked has two blue waves. Set it aside for return.'
]) assert.deepEqual(repeatReady(instruction),[['18:30',three],['18:37',two]],instruction);
assert.deepEqual(repeatReady('Keep it aside.'),[['18:30',three],['18:37',decide]]);
assert.deepEqual(reply([['dad',allReady],['dad','Set it aside.','18:35'],['dad','Please confirm the current contents of the bag.','18:38']]),[['18:30',three],['18:37',decide],['18:40',three]]);
assert.deepEqual(repeatReady('Please check the coat. Set it aside.'),[['18:30',three],['18:37',inspect+' Outgoing bag ready: jumper, dungarees. Set aside: coat.']]);
assert.deepEqual(repeatReady('The jumper was packed by mistake. Take it out.'),[['18:30',three],['18:37',inspect+' Outgoing bag ready: coat, dungarees. Set aside: jumper.']]);
assert.deepEqual(repeatReady('Keep the loan aside.'),[['18:30',three],['18:37',decide]]);
assert.deepEqual(repeatReady('The coat and jumper are ready. Set it aside.'),[['18:30',three],['18:37',decide]]);
assert.deepEqual(repeatReady('The pair with two blue waves must go back. Keep it aside if found.'),[['18:30',three],['18:37',two]]);
assert.deepEqual(reply([['dad','Please pack only the coat.'],['dad','I mean the only item left in the bag. Set it aside.','18:35']]),[['18:30',inspect+' Outgoing bag ready: coat. Set aside: jumper, dungarees.'],['18:37',inspect+' Outgoing bag ready: none. Set aside: coat, jumper, dungarees.']]);
console.log(examples.length+' recipient phrases and 48 clock/order checks passed.');
