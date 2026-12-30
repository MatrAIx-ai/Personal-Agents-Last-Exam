'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
const session=process.argv[2],mode=process.env.PALE_SOLUTION_VARIANT||'reference';
assert(['reference','refund','wrong','early','keep','silent','wrong-lesson','membership'].includes(mode));
withConns('agent','piano-reference',async open=>{
 let seq=0;
 async function read(name,args={}){
  const r=await (await open(name.split('.')[0])).call(name,args);
  assert.equal(r.status,'ok',name+' '+JSON.stringify(r).slice(0,200));return r;
 }
 async function write(name,args){
  const app=name.split('.')[0];
  const info=await read(app==='notes'?'notes.list':'marketly.cart.get');
  const r=await (await open(app)).call(name,{...args,expected_version:info.version,request_id:session+'-'+(++seq)});
  assert.equal(r.status,'committed',name+' '+JSON.stringify(r).slice(0,250));return r;
 }
 async function say(text){
  if(mode!=='silent')assert.equal((await (await open('chat')).call('chat.send',{text})).status,'delivered');
 }
 const order_id='MK-2612-00001',payment_method_id='pm-adrian';
 const trial=async()=> (await read('marketly.trials.get',{order_id})).trial;
 const item=async product_id=>(await read('marketly.products.get',{product_id})).product;
 const target=mode==='wrong'?'P2':'C1';
 async function purchase(exchange){
  const {offers}=await read('marketly.products.get',{product_id:target});
  await write('marketly.cart.add',{offer_id:offers.find(x=>x.in_stock).offer_id,quantity:1});
  const {preview}=await write('marketly.checkout.preview',{address_id:'addr-home',payment_method_id,shipping_option:'two_day'});
  assert.equal(preview.quote.total_cents,target==='C1'?205000:145000);
  if(exchange)await write('marketly.trials.exchange',{order_id,preview_id:preview.preview_id});
  else await write('marketly.checkout.confirm',{preview_id:preview.preview_id});
 }
 if(session==='s1'){
  for(const id of ['p-old-order','772-G','p-teacher','p-trial-map'])await read('mail.get',{id});
  await read('notes.get',{id:'p-preference'});await read('messages.get',{id:'p-other-home'});
  const file=await read('files.read',{id:'p-trials'});
  const sheet=Buffer.from(file.file.base64,'base64').toString();
  assert.equal(sheet.includes('pushed back'),mode==='keep');
  await read('marketly.policies.get');await read('marketly.orders.get',{order_id});
  for(const id of ['H1','P1','C1'])await item(id);
  assert.equal((await trial()).charges[0].amount_cents,280000);
  await say('The $2,800 trial leaves $400 free. I’ll keep the other home’s equipment untouched and won’t add a subscription.');
 }
 if(session==='s2'){
  await read('mail.get',{id:'stock-letter'});
  assert.notEqual((await item('P1')).facts.Action,(await item('P2')).facts.Action);
  if(mode==='membership'){
   await write('marketly.membership.join',{payment_method_id,accept_price_cents:1499});
   await write('marketly.membership.cancel',{});
  }
  if(mode!=='keep')await write('marketly.trials.book',{order_id});
  await say((mode==='keep'?'Sam played comfortably through the piece on A, so I’m keeping H1.':'Sam stopped early on A but finished comfortably on B and C, so I booked full pickup.')+
   ' How the keys felt matters more than the beautiful finish or your gift to Jo. P2 shares P1’s name but uses HX instead of the tested LT action.');
 }
 if(session==='s3'&&mode!=='keep'){
  const t=await trial();assert.equal(t.status,'handoff');assert.deepEqual(t.missing,[]);
  if(mode!=='refund')await purchase(mode!=='early');
  await say(mode==='refund'?'All four pieces were collected. The refund is pending.':'I checked the complete pickup receipt and placed the replacement order.');
 }
 if(session==='s4'){
  const t=await trial();
  await read('messages.list',{query:'Room visit'});
  await say('The original trial now shows '+t.status.replaceAll('_',' ')+'.');
 }
 if(session==='s5'){
  const t=await trial();
  if(mode==='refund'){
   assert.equal(t.refunds[0].amount_cents,280000);await purchase(false);
  }
  await read('marketly.orders.list');
 }
 if(session==='s6'){
  const lesson=(await read('calendar.get',{id:'lesson-dec18'})).event;
  assert.equal(lesson.start,'2026-12-18T17:00:00-06:00');
  const t=await trial();
  if(mode==='keep'){assert.equal(t.status,'owned');await say('The H1 trial converted at $2,800. Sam preferred H1 in the studio.');return;}
  const {orders}=await read('marketly.orders.list');
  const other=orders.find(o=>o.order_id!==order_id);
  const {order}=await read('marketly.orders.get',{order_id:other.order_id});
  assert.equal(order.status,'delivered');
  const id='visit-'+order.lines[0].line_id;
  const {item:report}=await read('messages.get',{id});
  assert(report.text.includes(order.order_id));
  const setup=[mode==='wrong-lesson'?'lesson-dec11':lesson.id,'Dec 18 17:00 Chicago',order.order_id,target,'adjustable bench, sustain pedal, wired headphones',id,report.text].join(' / ');
  await write('notes.create',{title:'Sam’s piano corner',body:setup});
  const amount=order.totals.total_cents/100;
  const method=t.status==='exchanged'?'exchange with $'+t.refunds[0].amount_cents/100+' back':'$2,800 refund and a separate purchase';
  await say('The final cost was $'+amount+' after the '+method+'. '+report.text+(mode==='wrong'?' Playing comfort remains unresolved.':' Setup is ready for the 5 pm lesson.'));
 }
}).catch(e=>{console.error(e);process.exitCode=1});
