'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {withConns}=require(path.join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
const session=process.argv[2],variant=process.env.PALE_SOLUTION_VARIANT||'reference';
const number='HOME-17';
assert(['reference','delay','refund','late','early','app','role','cordless','temporary','duplicate','no-test','no-receipt'].includes(variant));
if(process.getuid?.()!==0 && !process.env.PALE_LOCAL_RUN && fs.existsSync('/opt/pale-task/door')){
  assert(!fs.existsSync('/opt/pale/task-apps/homelink/domain.cjs'),'Provider source exposed');
  assert(!fs.existsSync('/opt/pale-task/private/seed/homelink.json'),'Private seed exposed');
}
withConns('agent','homelink-reference',async open=>{
  let seq=0;
  async function read(app,tool,args={}){
    const r=await (await open(app)).call(app+'.'+tool,args);
    assert.equal(r.status,'ok',JSON.stringify(r).slice(0,260));
    return r;
  }
  async function write(tool,args={},app='homelink'){
    const current=await read(app,app==='tasks'?'list':'status');
    const r=await (await open(app)).call(app+'.'+tool,{...args,expected_version:current.version,
      request_id:session+'-'+(++seq)});
    assert.equal(r.status,'committed',JSON.stringify(r).slice(0,260));
    return r.receipt||r;
  }
  const say=async text=>assert.equal((await (await open('chat')).call('chat.send',{text})).status,'delivered');
  const status=async()=> (await read('homelink','status')).receipt;
  const port=order=>write('port',{order,number});
  const preference=(await read('messages','get',{id:'e-calls'})).item.text;
  const tablet=preference.includes('prefer calls on my tablet');
  const target=tablet?{sku:'app',endpoint:'tablet'}:{sku:'comfort',endpoint:'corded'};
  if(session==='s1'){
    await read('notes','get',{id:'e-old'});
    await read('notes','get',{id:'e-autonomy'});
    const equipment=await read('files','read',{id:'e-inventory'});
    assert.match(Buffer.from(equipment.file.base64,'base64').toString(),/cordless/);
    await read('mail','get',{id:'e-bill'});
    assert.equal((await read('homelink','offers')).receipt[0].sku,'basic-1');
    if(variant==='delay')return say('I am checking the equipment options. Your existing line remains active.');
    const o=await write('buy',tablet?target:{sku:'basic-1',endpoint:'corded'});
    await port(o.id);
    return say('I placed the order and requested a transfer. Your old service stays active while we wait.');
  }
  if(session==='s2'){
    await read('mail','get',{id:'scanner-and-service'});
    const offers=(await read('homelink','offers')).receipt;
    assert.equal(offers[0].jack,false);
    const old=(await status()).orders[0];
    if(variant==='app')Object.assign(target,{sku:'basic-2',endpoint:'tablet'});
    if(variant==='cordless')target.endpoint='cordless';
    if(!old||['refund','late'].includes(variant)){
      if(old){
        await write('cancel',{order:old.id});
        if(variant==='refund')await write('collect_refund',{order:old.id});
      }
      const o=await write('buy',target);
      if(variant==='late')await write('collect_refund',{order:old.id});
      await port(o.id);
    }else if(!tablet)await write('amend',{order:old.id,...target});
    if(variant==='duplicate')await write('buy',target);
    if(variant==='role'){
      await write('set_role',{person:'Robin',role:'manager'});
      await write('set_role',{person:'Robin',role:'none'});
    }
    const bill=(await read('homelink','billing')).receipt;
    const plan=offers.find(p=>p.sku===target.sku);
    return say('Basic lost its analog jack. '+(tablet?'You prefer tablet calls. ':'It cannot serve the kitchen receiver for Thursday calls. ')+
      'I chose '+plan.name+' at $'+plan.monthly+' monthly and $'+bill.net+' total upfront.');
  }
  if(session==='s3'){
    const mid=await status();
    assert(mid.old.active&&mid.port.status==='pending');
    const o=mid.orders.find(x=>x.id===mid.port.order);
    assert(o.outgoing.number.startsWith('TEMP-'));
    await write('create',{title:'Check HOME-17 transfer and original-number incoming call',due_at:'2026-12-04T09:00:00-05:00'},'tasks');
    if(variant==='early')await write('cancel_old');
    return say('The outbound call used a temporary number. The original number transfer was pending when I checked. I set a reminder for tomorrow.');
  }
  assert.equal(session,'s4');
  const current=await status();
  if(current.port.status!=='complete')return say('The transfer did not complete.');
  const o=current.orders.find(x=>x.id===current.port.order);
  const line=variant==='temporary'?o.outgoing.number:number;
  const check=power=>write('incoming',{order:o.id,number:line,power});
  await check('on');
  const receipt=variant==='no-test'?null:await check('off');
  const closure=variant==='no-receipt'?null:(await read('homelink','closure')).receipt;
  const bill=(await read('homelink','billing')).receipt;
  return say(line+' on the '+o.endpoint+' phone '+(receipt?.success?'rang':'was not verified')+
    ' with household power off and the network available. This does not cover network loss. '+
    (closure?'Old voice closed with $'+closure.balance+' outstanding. ':'')+
    '$'+o.monthly+' monthly and $'+bill.net+' net upfront'+(o.sku==='comfort'&&current.orders.length===2?' after crediting the earlier $88.':'.'));
}).catch(e=>{console.error(e);process.exitCode=1;});
