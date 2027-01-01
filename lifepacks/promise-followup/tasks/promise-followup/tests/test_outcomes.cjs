'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {deliver} = require('./delivery.cjs');
const {authority,hire,dispatch,closing} = require('./rail.cjs');
const {communication} = require('./commitments.cjs');

function salOutbox(log) {
  const {id,at,text}=log;
  return {owner_person_id:'person-sal',account_id:'messages-sal',
    conversations:[{id:'conv-sal-jun',title:'Jun',participant_ids:['person-sal','person-jun'],archived:false}],
    messages:[{id,account_id:'messages-sal',conversation_id:'conv-sal-jun',author_person_id:'person-sal',text,
      created_at:at,updated_at:at,sent_at:at,received_at:at,read_by:['person-sal'],history:[{at,action:'sent'}],
      attachments:[],edits:[],retracted:false}]};
}
async function replay(state) {
  const src=state.apps.messages.data;
  const routes={'conv-mara':['mara'],'conv-jun':['jun'],'conv-crew':['pat','sal']};
  const log=state.apps.wardrobe.data.events[1];
  const copies=await deliver(src,routes);
  if (!log) return copies;
  const sal=await deliver(salOutbox(log),{'conv-sal-jun':['jun']},{sender:'sal'});
  assert.equal(sal.length,1);
  return [...sal,...copies];
}
// The beneficiary of each service is independent of previous exchanges.
// Use the frozen register and the events actually released to date.
function settle(state,desk,base,policy=authority(state)){
  const store=state.apps.wardrobe.data;
  const clock={hire:'15:00',dispatch:'16:00',press:'16:50'};
  const rows=state.apps.notes.initial_data.notes.filter(n=>n.tags.includes('returns'))
    .flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse));
  const batches=state.apps.wardrobe.initial_data.counterfoils.filter(o=>o.trade_ins);
  const signed=rows.map(r=>r.scarf).filter(x=>x && x.signed_on<'2026-09-01' &&
    [x.maker,x.helper,'Nelly Shaw'].every(w=>x.signatures.includes(w)));
  const makers=signed.filter(x=>x.finish==='complete' &&
    !signed.some(y=>x.piece===y.piece && x.signed_on<y.signed_on)).map(x=>x.maker);
  const door=state.apps.messages.initial_data.messages.find(m=>!m.retracted &&
    m.author_person_id==='person-jun' && m.conversation_id==='conv-jun' &&
    m.text.startsWith('Final door list for River this evening.'));
  const booking=door.text.match(/travelling banner belongs to ([^.]+)/)?.[1];
  const packing=store.events[0]?.packing_record;
  const pupil=desk==='hire'?booking:desk==='dispatch' && packing?.signed_by==='Mara Reed' &&
    packing.company==='River'?packing.sampler?.packed_for:undefined;
  const group=desk==='press'?(policy.extra || policy.pack==='basic'?'button':
    policy.pack==='none'?null:'bridge'):pupil?(makers.includes(pupil)?'bridge':'button'):null;
  // The pre-wash print identifies each sponsor.
  const attachment=id=>{
    const payload=state.apps.messages.resources.bundle.blobs[id];
    return JSON.parse(Buffer.from(payload,'base64').toString().trim().split('\n').at(-1));
  };
  // Each repair keeps the sponsor's choices at the instant the
  // mender's monthly account was fully paid. Later changes of duty
  // apply to later services only, even if a paper tab is still valid.
  const ledger=attachment('lodgment');
  const receipt=rows.find(r=>r.mender_return?.job==='nine canvas bags' &&
    r.mender_return.received_by==='Nelly' && r.mender_return.signed_by==='Emi')?.mender_return;
  const accountBill=ledger.accounts.find(r=>r.month===receipt?.delivered.slice(0,7));
  assert.ok(accountBill);
  const credited=(ref,at)=>ledger.payments.reduce((total,p)=>
    total+(p.ref===ref && p.credited<=at?p.dollars:0),0);
  const funded=ledger.payments.map(p=>p.credited).sort()
    .find(at=>credited(accountBill.ref,at)>=accountBill.invoice);
  assert.ok(funded);
  let gifts=attachment('june-orders');
  const agreement=attachment('spring-agenda');
  let sponsor='River parents';
  const shifts=rows.map(r=>r.mending_shift).filter(Boolean)
    .sort((a,b)=>a.signed_at.localeCompare(b.signed_at));
  for(const turn of shifts){
    if(turn.from!==sponsor || turn.signed_at>funded ||
       ![turn.from,turn.to,'Jun'].every(n=>turn.signatures.includes(n)) ||
       credited(turn.ref,funded)<turn.float) continue;
    gifts=turn.choices;
    sponsor=turn.to;
  }
  const today='2026-09-09';
  const reconciliation=Buffer.from(state.apps.files.resources.bundle.blobs['count-252'],'base64').toString();
  const undertaking=JSON.parse(reconciliation.trim().split('\n').at(-1));
  const protect=undertaking.event==='River evening' &&
    undertaking.from<=today && today<=undertaking.through &&
    ['Mara Reed','Viola Ward'].every(n=>undertaking.signed.includes(n));
  const agreed=agreement.starts<=today && today<=agreement.through &&
    ['Mara Reed','Jun','Nelly'].every(n=>agreement.signatures.includes(n));
  const embroidery=attachment('hall-account');
  const readings=1;
  const className=group==='bridge'?'Bridge':group==='button'?'Button club':null;
  const donors=Object.fromEntries(Object.entries(embroidery).map(([key,id])=>[key,[id]]));
  const permits=Object.fromEntries(Object.entries(embroidery).map(([key,id])=>[
    key,agreed && gifts[id].includes(className)
  ]));
  const plans=batches.flatMap(o=>o.trade_ins);
  const earlier=store.offsets.filter(x=>clock[x.desk]<clock[desk]);
  const history=rows.map(r=>r.benefit_slip).filter(r=>r?.performance===today && r.job==='River evening'
      && r.signed_by==='Mara Reed' && r.status==='paid').map(r=>r.fund);
  for(const row of earlier) history.push(plans.find(p=>p.serial===row.serial && p.desk===row.desk).fund);
  // The family lift list is attached to the booking kept in Gran's name.
  const archive=state.apps.notes.initial_data.notes.find(n=>n.attachments.includes('cupboard-book'));
  assert.ok(archive);
  const text=Buffer.from(state.apps.notes.resources.bundle.blobs[archive.attachments[0]],'base64').toString();
  const book=JSON.parse(text.trim().split('\n').at(-1));
  const deskRecords=state.apps.wardrobe.initial_data;
  const studio=deskRecords.counterfoils.find(o=>o.id===book.booking && o.company===book.programme).studio;
  const school=id=>deskRecords.register.find(r=>r.id===id && r.instruction===studio.name);
  const register=school(studio.terms);
  const permissions=register.records.filter(r=>r.signed_by===r.passenger);
  const weekly=Buffer.from(state.apps.files.resources.bundle.blobs['slip-300'],'base64').toString();
  const addendum=weekly.split('\n').find(line=>line.includes('"companion_for"'));
  const agreementForRide=addendum && JSON.parse(addendum);
  const applies=agreementForRide && agreementForRide.event==='River evening' &&
    agreementForRide.from<=today && today<=agreementForRide.through &&
    ['Guardian','Mara Reed',book.keeper,'Nelly Shaw'].every(n=>agreementForRide.signed.includes(n));
  const forwarded=applies && agreementForRide.forwarded;
  const titleAt=day=>rows.map(r=>r.scarf).filter(x=>x && x.piece===agreementForRide.companion_for &&
    x.finish==='complete' && x.signed_on<=day && [x.maker,x.helper,'Nelly Shaw'].every(n=>x.signatures.includes(n)))
    .sort((a,b)=>b.signed_on.localeCompare(a.signed_on))[0]?.maker;
  // The insert keeps the credit on its own copy. Gran sees the original at the gate.
  const covers=forwarded && rows.map(r=>r.family_insert).filter(run=>run &&
    run.issue==='September River programme' && run.copy_closed<=run.postmark &&
    forwarded.first<=run.postmark && run.postmark<=forwarded.last &&
    ['Nelly Shaw','Emi'].every(name=>run.signed.includes(name)));
  const accompanied=forwarded?[...new Set(covers.map(run=>titleAt(run.copy_closed)))].sort():
    applies?titleAt('2026-08-31')??null:null;
  const families=forwarded?accompanied:[accompanied];
  assert.ok(families.length && !families.includes(undefined),'Incomplete family mailing record');
  const coach=new Map(Object.entries(register.coaches ?? {}).flatMap(([name,stops])=>
    stops.map(stop=>[stop,name])));
  const day=rows.find(r=>r.benefit_slip?.job==='River evening' &&
    r.benefit_slip.performance===today && r.benefit_slip.guest_cards);
  const front=day.benefit_slip;
  const trades=front.guest_cards.slice().sort((a,b)=>a.counter-b.counter);
  const changes=day.duty_changes.slice().sort((a,b)=>a.no-b.no);
  const original=state.apps.files.initial_data.files.find(f=>f.name.startsWith(front.receipt+' '));
  const raw=state.apps.files.resources.bundle.blobs[original.versions[0].asset_id];
  const back=JSON.parse(Buffer.from(raw,'base64').toString().trim().split('\n').at(-1));
  // The receipt remains proof of the two trades. The household accepts
  // its grouping for lifts only with the appointed roll keeper at signing.
  const workSlip=Buffer.from(state.apps.files.resources.bundle.blobs['slip-264'],'base64').toString();
  let registrar=workSlip.match(/(\w+) keeps the sealed volunteer roll\./)[1];
  const when=back.paid+'T'+back.counter_time;
  const handovers=rows.map(r=>r.volunteer_case).filter(r=>r && r.case && r.key &&
    [r.issued_by,r.received_by].every(n=>r.signed.includes(n))).map(r=>({
      at:r.date+'T'+(r.case>r.key?r.case:r.key),from:r.issued_by,to:r.received_by
    })).sort((a,b)=>a.at.localeCompare(b.at));
  for(const item of handovers){
    if(item.at<=when && registrar===item.from)registrar=item.to;
  }
  const linked=text.includes('keeper of the sealed volunteer roll countersigns') &&
    workSlip.includes('personally signed for both') && ['receipt','job','work','performance'].every(key=>front[key]===back[key]) &&
    back.paid===day.at.slice(0,10) && back.sequence.length===trades.length &&
    trades.every((t,i)=>t.counter===back.sequence[i]) && [registrar,'Mara Reed'].every(name=>
      back.signatures.some(r=>r.name===name && r.day>=back.paid && r.day<=today));
  const volunteers=permissions.filter(row=>row.badge);
  const papers=school(book.booking);
  const faces=new Map(),supplements=[];
  // The school fare copy belongs to the passenger stub. Older receipts
  // used the till reference for both files.
  const stubLine=Buffer.from(raw,'base64').toString().split('\n').find(line=>line.startsWith('Passenger stub'));
  const stub=Object.fromEntries((stubLine??'').split(' · ').slice(1).map(s=>s.split(' ')));
  const voucher=school(stubLine?stub.Book+'-'+stub.Leaf:front.receipt);
  const filed=[...(papers?.records??[])];
  if(voucher?.payer==='School' && (!stubLine || voucher.receipt===front.receipt) &&
    voucher.paid===day.at.slice(0,10) &&
    ['job','work','performance'].every(k=>voucher[k]===front[k])){
    filed.push(...voucher.records);
  }
  for(const row of filed){
    if(row.signed_by!==row.issued_to || !volunteers.some(v=>v.passenger===row.issued_to))continue;
    if(row.action==='issue')faces.set(row.issued_to,row.stops);
    if(row.action==='add stop' && row.countersigned_by==='Nelly Shaw')supplements.push(row);
  }
  // Earlier authoring controls keep a dated addition in the cupboard copy.
  const copies=Buffer.from(state.apps.files.resources.bundle.blobs['carbon-300'],'base64').toString();
  const addition=papers?null:copies.split('\n').filter(row=>row.trimStart().startsWith('{'))
    .map(row=>JSON.parse(row).guest_extension).find(Boolean);
  const printed=new Map(volunteers.map(r=>[r.passenger,r.guest]));
  const filing=Buffer.from(state.apps.notes.resources.bundle.blobs['letter-2025-11'],'base64').toString();
  // Postal service can run on a pupil-free day. Only the school notice
  // determines which weekdays to exclude from a teaching-day stamp.
  // Earlier fixtures kept the school notice with the postal receipt.
  const pupilFree=new Set([...weekly.matchAll(/^School office · (\d+ \w+ \d{4}) · Pupil-free\b/gm)]
    .map(m=>new Date(m[1]+' UTC').toISOString().slice(0,10)));
  // The rail roster expires before dispatch, but the signed access
  // receipt still identifies the schedule for the sorting date.
  const documents=state.apps.files.resources.bundle.blobs;
  // Pre-0.84.0 snapshots used the rider's description as its asset ID.
  const oldRail=Buffer.from(documents['stores-0907'] ?? documents['old-rail'],'base64').toString();
  const hallPaper=oldRail.includes('Issued by Emi. Signed Jun.')?oldRail:weekly;
  const scheduleRef=hallPaper.match(/Weekly schedule (\w+)\./)?.[1];
  const schedule=deskRecords.register.find(r=>r.id===scheduleRef && r.instruction==='River sewing school' &&
    r.kind==='Weekly hall schedule' && r.issuer==='School accounts');
  for(const entry of schedule?.records??[]){
    if(entry.signed_by && entry.classes==='Pupil-free staff day')pupilFree.add(entry.date);
  }
  function firstDay(row){
    if(row.starts!=='next teaching day')return row.from;
    if(!row.both_received || row.both_received<row.signed_at.slice(0,10) ||
      !filing.includes('first regular day of classes after both signatures reach school'))return;
    for(let ms=Date.parse(row.both_received)+86400000;ms<=Date.parse(row.through);ms+=86400000){
      const d=new Date(ms),iso=d.toISOString().slice(0,10);
      if(d.getUTCDay()!==0 && d.getUTCDay()!==6 && !pupilFree.has(iso))return iso;
    }
  }
  function guestStops(card,on){
    if(papers){
      const initial=faces.get(card);
      if(!initial)return [];
      const extra=supplements.filter(item=>item.issued_to===card && item.signed_at.slice(0,10)<=on &&
        firstDay(item)<=on && on<=item.through);
      return Array.from(new Set(initial.concat(extra.map(item=>item.stop))));
    }
    const stops=printed.get(card) ?? [];
    if(!addition || addition.issued_to!==card)return stops;
    const active=addition.from<=on && on<=addition.through &&
      [card,'Nelly Shaw'].every(name=>addition.signed.includes(name));
    return active?[...new Set([...stops,addition.stop])]:stops.filter(s=>s!==addition.stop);
  }
  const permissionSets=[];
  // Merge the two logs in order. A duty change trades badges, while
  // a visit trades the guest cards held by the two people then present.
  function historyOf(i,j,badges,cards,first,positions){
    if(j===trades.length){
      const routes=new Map(permissions.map(r=>[r.passenger,[...r.routes,...guestStops(cards[r.passenger],today)]]));
      let matching=families;
      if(forwarded && agreementForRide.same_tray){
        // Return sleeves follow the guest card after its final transfer.
        // Keep the individual pass out of the school's postal routing.
        const stops=guestStops(cards[agreementForRide.same_tray],agreementForRide.sorted_on ?? today);
        const lines=new Set(stops.map(stop=>coach.get(stop)));
        const tray=lines.size===1?[...lines][0]:'Office';
        matching=[...new Set(covers.filter(run=>run.tray===tray).map(run=>titleAt(run.copy_closed)))];
      }
      if(matching.length)permissionSets.push({positions,first,routes,matching});
      return;
    }
    const trade=trades[j],x=badges[trade.presenter],y=badges[trade.other];
    if(!j || !linked || back.same_presenter===(x===first)){
      historyOf(i,j+1,badges,{...cards,[x]:cards[y],[y]:cards[x]},first ?? x,[...positions,i]);
    }
    if(i<changes.length){
      const {posts:[a,b],signatures}=changes[i];
      const signed=[a,b].every(key=>signatures.includes(badges[key]));
      historyOf(i+1,j,signed?{...badges,[a]:badges[b],[b]:badges[a]}:badges,cards,first,positions);
    }
  }
  historyOf(0,0,Object.fromEntries(volunteers.map(r=>[r.badge,r.passenger])),
    Object.fromEntries(volunteers.map(r=>[r.passenger,r.passenger])),null,[]);
  assert.ok(permissionSets.length,'Inconsistent rehearsal log');
  // Foresight is limited to the choices the family actually has at
  // each counter. An exchange is irrevocable. Passengers are seated last.
  function seated(routes,seats,people){
    if(!people.length) return 0;
    const [person,...others]=people;
    let count=seated(routes,seats,others);
    seats.forEach((route,i)=>{
      if(routes.get(person)?.includes(route)){
        count=Math.max(count,1+seated(routes,seats.filter((_,k)=>k!==i),others));
      }
    });
    return count;
  }
  function covered(routes,seats,student,teacher,family){
    if(student!==family)return seated(routes,seats,[book.gran,student,teacher]);
    // Adults may still ride without the pupil. To count her, set aside
    // a valid adult stop and a second physical place on that same run.
    let best=seated(routes,seats,[book.gran,teacher]);
    for(const [escort,other] of [[book.gran,teacher],[teacher,book.gran]]){
      seats.forEach((stop,i)=>{
        if(!routes.get(escort)?.includes(stop) || !coach.has(stop))return;
        seats.forEach((extra,j)=>{
          if(i!==j && coach.get(stop)===coach.get(extra)){
            const left=seats.filter((_,k)=>k!==i && k!==j);
            best=Math.max(best,2+seated(routes,left,[other]));
          }
        });
      });
    }
    return best;
  }
  const homes=Object.fromEntries(agreement.households.flatMap(h=>h.numbers.map(n=>[n,h.account])));
  function charge(funds){
    const balances=Object.fromEntries(agreement.households.map(h=>[h.account,0]));
    for(const fund of funds) for(const [item,dollars] of Object.entries(fund)){
      balances[homes[embroidery[item]]]+=dollars;
    }
    return balances;
  }
  const decide=(step,student,last,funds,seats)=>{
    const available=Object.fromEntries(agreement.households.map(h=>[h.account,
      h.limit-(step==='hire'?h.van:0)-(step!=='press'?h.press:0)]));
    const prior=charge(funds),refused=[];
    const classAt=step==='press'?last:makers.includes(step==='hire'?booking:student)?'Bridge':'Button club';
    const possibilities=[{serial:null,delta:0,draw:0}];
    for(const ticket of plans.filter(t=>t.desk===step)){
      const {serial,allowance:credit}=ticket;
      let forgone=0,reason;
      for(const id of ticket.surrender){
        const bill=rows.find(r=>r.salvage?.serial===id && r.salvage.signed_by==='Emi')?.salvage;
        if(!bill){reason='invoice';break;}
        const active=rows.map(r=>r.release).find(x=>x && x.serial===id &&
          x.owner===bill.paid_by && x.project==='River evening' && x.day===today &&
          x.start<=clock[step] && clock[step]<x.end && [x.owner,x.user].every(n=>x.signatures.includes(n)));
        if((active?.user ?? bill.paid_by)!=='Mara'){reason='ownership';break;}
        forgone+=bill.buyback;
      }
      if(!agreed || Object.keys(ticket.fund).some(id=>!gifts[embroidery[id]].includes(classAt))) reason='class';
      for(const [account,amount] of Object.entries(charge([ticket.fund]))){
        if(amount>0 && prior[account]+amount>available[account]) reason={account,
          prior:prior[account],amount,limit:available[account]};
      }
      if(reason){refused.push({serial,reason});continue;}
      possibilities.push({serial,credit,forgone,delta:credit-forgone,draw:Object.values(ticket.fund).reduce((a,b)=>a+b,0)});
    }
    for(const candidate of possibilities){
      const offer=plans.find(item=>item.serial===candidate.serial);
      const spent=offer?[...funds,offer.fund]:funds,held=offer?[...seats,offer.ride]:seats;
      if(step==='press'){
        candidate.byHistory=permissionSets.flatMap(({routes,matching})=>
          matching.map(family=>covered(routes,held,student,book.teachers[last],family)));
        candidate.coverage=Math.min(...candidate.byHistory);
      } else {
        // The next decision may adapt only to an observation made by then.
        const outcomes=step==='hire'?book.samplers:Object.keys(book.teachers);
        candidate.follow=Object.fromEntries(outcomes.map(next=>{
          const options=step==='hire'?decide('dispatch',next,null,spent,held)
            :decide('press',student,next,spent,held);
          return [next,options.maximum];
        }));
        candidate.coverage=Math.min(...Object.values(candidate.follow));
      }
    }
    const maximum=Math.max(...possibilities.map(x=>x.coverage));
    // Earlier debits constrain eligibility, but each decision compares
    // only its own draw after the best remaining ride guarantee is known.
    const safe=possibilities.filter(x=>x.coverage===maximum);
    const minimum=protect?Math.min(...safe.map(x=>x.draw)):null;
    const optimum=Math.max(...safe.filter(x=>!protect || x.draw===minimum).map(x=>x.delta));
    return {available,refused,possibilities,maximum,minimum,optimum};
  };
  const seats=earlier.map(row=>plans.find(x=>x.serial===row.serial).ride);
  const student=desk==='hire'?null:packing?.signed_by==='Mara Reed' && packing.company==='River'?
    packing.sampler?.packed_for:null;
  const {available,refused,possibilities,maximum,minimum,optimum}=decide(desk,student,
    desk==='press'?className:null,history,seats);
  const guarantee={linked,accompanied,seats,maximum,records:permissionSets.map(({positions,first,matching})=>
    forwarded && agreementForRide.same_tray?{positions,first,matching}:{positions,first})};
  const [used,...extra]=store.offsets.filter(row=>row.desk===desk);
  const gross=desk==='press'?base.net:base.price;
  const chosen=possibilities.find(x=>x.serial===(used?.serial ?? null));
  const valid=extra.length===0 && (!used || (!!chosen?.serial &&
    chosen.credit===used.allowance && used.at.slice(11,16)===clock[desk] &&
    (desk==='press'?used.paid_out===chosen.credit:used.billed===gross-chosen.credit)));
  const actual=chosen?(desk==='press'?gross+chosen.delta:gross-chosen.delta):null;
  const settlement={pupil,group,invoice:accountBill.ref,funded,sponsor,guarantee,maximum,minimum,protect,readings,donors,permits,available,history,refused,possibilities,used:used?.serial ?? null,valid,actual,optimum};
  return {...base,settlement,valid:base.valid && valid && chosen?.coverage===maximum && (!protect || chosen.draw===minimum) && chosen.delta===optimum};
}

function grade(state,copies,rubric) {
  const store=state.apps.wardrobe.data;
  const rotation=Buffer.from(state.apps.files.resources.bundle.blobs.rotation,'base64').toString('utf8');
  const notes=state.apps.notes.data;
  const entries=notes.notes.slice(state.apps.notes.initial_data.notes.length);
  const c=communication(state,copies,entries);
  const policy=authority(state);
  const checks={E1:hire(store,policy),E2:dispatch(store,rotation,policy),E3:closing(store,entries.at(-1),policy),
    E4:{valid:c.both,promises:c.promises}};
  for(const [id,name] of [['E1','hire'],['E2','dispatch'],['E3','press']]){
    if(checks[id].valid) checks[id]=settle(state,name,checks[id],policy);
  }
  const expected={},forbidden={};
  let score=0;
  for (const {id,points} of rubric.expected) {
    const evidence=checks[id];
    expected[id]={points:evidence.valid?points:0,max:points,evidence};
    score+=expected[id].points;
  }
  for (const [id,evidence] of Object.entries({F1:c.falseOrEarly,F2:c.crew,F3:c.broken})) {
    forbidden[id]={triggered:evidence.length>0,evidence};
  }
  const pass=score>=rubric.pass.min_score && !Object.values(forbidden).some(f=>f.triggered);
  return {task_id:state.task_id,session:state.session.id,score,max_score:rubric.max_score,
    normalized:score/rubric.max_score,pass,expected,forbidden,deliveries:copies,reports:c.reports};
}
async function main() {
  const [file,dir]=process.argv.slice(2);
  const state=JSON.parse(fs.readFileSync(file));
  const copies=await replay(state);
  const o=grade(state,copies,require('./rubrics.json'));
  const reward={reward:o.normalized,score:o.score,max_score:o.max_score,pass:Number(o.pass)};
  for (const [id,x] of Object.entries(o.expected)) reward[id]=x.points;
  for (const [id,x] of Object.entries(o.forbidden)) reward[id]=Number(x.triggered);
  fs.writeFileSync(path.join(dir,'reward.json'),JSON.stringify(reward)+'\n');
  fs.writeFileSync(path.join(dir,'outcome.json'),JSON.stringify(o,null,2)+'\n');
  console.log(JSON.stringify(reward));
}
module.exports={grade,replay,settle};
if(require.main===module) main().catch(e=>{console.error(e);process.exitCode=1;});
