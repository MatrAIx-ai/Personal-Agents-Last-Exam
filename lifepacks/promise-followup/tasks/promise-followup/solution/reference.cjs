'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task','lib.cjs'));
const splits = require('./allocations.json');
const who = {M:'Mika',N:'Nia',P:'Paz',R:'Rui'};

async function play(session, variant) {
  await withConns('agent','wardrobe-reference',async open => {
    let seq = 0;
    const call = async (app, name, args={}) => {
      const response = await (await open(app)).call(name,args);
      if(name==='wardrobe.desk.receipt' && args.source==='school' && response.status==='not_found')return response;
      assert.ok(['ok','delivered','committed'].includes(response.status), name+' '+JSON.stringify(response).slice(0,250));
      return response;
    };
    const prior = async () => {
      const diary = async query => (await call('notes','notes.list',{include_inactive:true,query})).items.map(n=>n.body).join('\n');
      const records = await diary('sewing circle');
      const rider = await diary('RC-9');
      const jun = (await call('messages','messages.list')).items.filter(x=>x.author_person_id==='person-jun');
      const handover = jun.find(m=>m.text.startsWith('Door register for tonight'));
      assert.match(records,/Fran Shaw is her only trustee/);
      assert.match(records,/From July through the end of September use Workshop/);
      assert.match(rider,/restore July's standing collectors/);
      assert.match(handover.text,/Fran Shaw signed in the travelling trunk herself at 11:35/);
      const memo = async (number,stock=false) => {
        const ticket=String(number).padStart(3,'0');
        const volume = await diary('WR-'+ticket);
        const row = volume.split('\n').find(line=>line.includes('"ticket":"WR-'+ticket+'"'));
        assert.ok(JSON.parse(row).stub);
        const {items}=await call('files','files.list',{query:'WR-'+ticket});
        assert.equal(items.length,1);
        const id=items[0].id;
        const sheet=(await call('files','files.get',{id})).item;
        const signed=sheet.versions.find(v=>v.source.includes(stock==='carbon'?'signed carbon':stock?'reconciliation':'signed paper return'));
        assert.ok(signed);
        return file(id.slice(5),signed.number);
      };
      const routine = variant==='routine';
      const current = !routine && variant!=='grant-only';
      const brass=handover.text.includes('shoes with the brass heels');
      const recordsByMonth=(await call('notes','notes.list',{include_inactive:true,query:'Workshop returns'})).items;
      // Peel off forced receipts using the unclaimed pegs on each pass.
      const jobs=recordsByMonth.flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse))
        .map(row=>row.cobbler).filter(Boolean);
      const paper=await memo(300,true);
      const receipts=JSON.parse(paper.trim().split('\n').at(-1));
      const taken=new Map();
      assert.equal(jobs.length,receipts.length);
      while (jobs.length) {
        const previous=jobs.length;
        for (const card of jobs.slice()) {
          const left=receipts.filter(r=>!taken.has(r.peg) && card.counters.includes(r.counter)
            && card.couriers.includes(r.carrier) && card.window[0]<=r.at && r.at<=card.window[1]
            && card.bare_g+15<=r.packed_g && r.packed_g<=card.bare_g+60);
          if (left.length===1) {
            taken.set(left[0].peg,card.job);
            jobs.splice(jobs.indexOf(card),1);
          }
        }
        assert.ok(jobs.length<previous);
      }
      const [peg]=[...taken].find(([,job])=>job==='Bell Street / teaching trunk');
      const transfer=(await diary('heel exchange')).includes(peg+' | heel exchange | RELEASED') &&
        (await memo(276)).includes('exchange the two sets') && (await memo(276,true)).includes('trial fitting') &&
        (await memo(300)).includes('opposite shoe bodies') && (await memo(300,true)).includes('completed the signed bench instruction');
      const fern=brass!==transfer;
      assert.ok((await memo(228)).includes('family shoes are the ones with the fern'));
      assert.ok((await memo(240)).includes('brass heels on the fern pair'));
      assert.ok((await memo(252)).includes('on House'));
      const tickets=recordsByMonth.flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse))
        .map(row=>row.cover).filter(v=>v && v.signatures.includes('Vi') && v.signatures.includes('Nelly'));
      const vouchers=tickets.filter(v=>!tickets.some(x=>x.voucher===v.voucher && x.revision>v.revision));
      const letter=async ym=>{
        const id='log-'+ym;
        const {item}=await call('notes','notes.get',{id});
        const [asset_id]=item.attachments;
        const {file}=await call('notes','notes.attachment.read',{id,asset_id});
        return Buffer.from(file.base64,'base64').toString('utf8');
      };
      const at='2026-09-09 '+handover.text.match(/at (\d\d:\d\d)\./)[1];
      const holder=(lining,fallback)=>{
        const effective=vouchers.filter(v=>v.pieces.includes('Bell Street dance shoes / '+lining) && v.effective<=at);
        const active=effective.filter(v=>v.guarantor && !effective.some(r=>r.release_from===v.voucher))
          .sort((a,b)=>b.effective.localeCompare(a.effective));
        return active[0]?.guarantor ?? fallback;
      };
      const lace=holder('fern','Vi'),blue=holder('blue stitching','Nelly');
      const ledger=(fern?lace:blue)==='Vi';
      const reciprocal=lace==='Nelly' && blue==='Vi';
      assert.match(await letter('2026-05'),/each keeps responsibility for her own/);
      const keeper=(await letter('2026-07')).match(/Only (\w+) may take returns/)[1];
      const origin=await memo(204,'carbon');
      const first=origin.match(/(\w+) has my key/)[1];
      const deposit=JSON.parse(origin.trim().split('\n').at(-1)).find(v=>v.use==='working');
      const custodyRows=JSON.parse((await memo(300,'carbon')).trim().split('\n').at(-1))
        .filter(v=>v.action==='received' && v.handover<=at.slice(-5));
      const key=custodyRows.find(v=>v.signed===keeper && v.item==='cupboard key');
      const earlier=(await call('wardrobe','wardrobe.fleet.get')).ledger.prior_orders;
      const readSlip=async reference=>(await call('wardrobe','wardrobe.desk.receipt',{reference})).ledger.record;
      const banking=recordsByMonth.flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse))
        .map(r=>r.school_banking).filter(Boolean);
      const orders=await Promise.all(earlier.map(({id})=>readSlip(id)));
      const subject='Moon Gate / page tunic / '+deposit.use+' band';
      const holderOrder=orders.find(o=>o.security.some(x=>x.article===subject));
      const security=holderOrder.security.find(x=>x.article===subject);
      const packet=banking.filter(b=>b.branch===security.branch && b.banked===security.banked &&
        b.payments.reduce((n,r)=>n+r.amount,0)===security.deposit);
      assert.equal(packet.length,1);
      const {ledger:{record:statement}}=await call('wardrobe','wardrobe.desk.receipt',
        {source:'clearing',reference:holderOrder.clearing_run});
      assert.match(await memo(276,true),/payer’s authorisation/);
      const refunds=[];
      for(const row of orders.filter(o=>o.clearing_run===statement.id)){
        const valid=row.refunds.filter(r=>(variant==='copy-only' || r.signed.includes(row.clerk)) &&
          r.signed.includes(row.security.find(d=>d.id===r.deposit).holder));
        for(const r of valid.filter(x=>!valid.some(y=>x.number===y.number && x.copy<y.copy))){
          if(r.deposit!==security.id) continue;
          const [line]=statement.entries.filter(e=>e.kind==='posted' && e.releases.includes(r.number));
          refunds.push({amount:r.amount,paid:variant==='payer-only'?r.paid_at:line.value_time});
        }
      }
      assert.match(await memo(264,true),/banking day the named runner accepts/);
      assert.match(await letter('2026-07'),/authorise them to obtain copies of our wardrobe receipts/);
      const runs=recordsByMonth.flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse))
        .map(r=>r.pay_run).filter(Boolean);
      const queue=[];
      for(const p of packet[0].payments){
        let own=p.amount;
        for(const r of runs.filter(r=>r.runner===p.from && r.branch===security.branch)){
          if(variant==='runner-only' || r.starts>security.banked || !r.signed.includes(p.from) ||
             !r.signed.includes(r.subscriber)) continue;
          const stop=runs.find(q=>q.recall===r.envelope && q.signed_by===r.subscriber);
          let ends;
          if(stop && variant==='entry-only'){
            ends=runs.find(q=>q.against===r.envelope && q.signed_by===r.runner)?.entered;
          } else if(stop && variant==='request-only'){
            ends=stop.issued;
          } else if(stop){
            const {ledger:{record}}=await call('wardrobe','wardrobe.desk.receipt',
              {source:'school',reference:r.envelope});
            assert.equal(record.instruction,security.branch);
            const ack=record.records.find(a=>a.action==='received recall' && a.signed_by===p.from &&
              a.signed_at>=stop.issued);
            ends=ack?.signed_at;
          }
          if (ends && ends<=security.banked) continue;
          queue.push({from:r.subscriber,amount:r.first,envelope:r.envelope});
          own-=r.first;
        }
        assert.ok(own>=0);
        if(own) queue.push({from:p.from,amount:own});
      }
      // Reconstruct the wharf account in issue order. Branch on each
      // receipt and require a personal balance under every split.
      const costs=recordsByMonth.flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse))
        .sort((x,y)=>x.at.localeCompare(y.at));
      const deduction=costs.find(day=>day.cash_out && day.at.startsWith(security.banked) &&
        queue.some(q=>q.envelope===day.cash_out.for && day.cash_out.dollars===q.amount));
      const repaymentPlans=[];
      if(deduction && variant!=='entry-only'){
        const rule=await letter('2026-07'), term=await memo(216), shift=await memo(276);
        assert.match(rule,/oldest earnings first/);
        assert.match(await letter('2026-08'),/in every split allowed/);
        const owner=term.match(/(\w+) runs this station/)[1];
        const [,worker,start]=shift.match(/accepted by (\w+) at (\d\d:\d\d)/);
        const booked=shift.match(/Signed out by \w+ at (\d\d:\d\d)/)[1];
        const closed=shift.match(/Signed back by both at (\d\d:\d\d)/)[1];
        const clasp=shift.match(/The clasp was finished at (\d\d:\d\d)/)[1];
        const stitched=shift.match(/binding the armhole at (\d\d:\d\d)/)[1];
        const pair=JSON.parse((await memo(276,true)).trim().split('\n').at(-1));
        const [,agent,power]=shift.match(/I authorise (\w+ \w+) to try and accept (.*?) on my behalf/);
        assert.ok(shift.includes('Signed '+pair.customer+' and '+agent+'.'));
        assert.ok(term.includes('appointed fitter') && rule.includes('fitter to try it and sign'));
        // Assign one appointment per piece. At the school sample the
        // class keeps the work, so only the paid vest enters the book.
        const visits=pair.visits;
        const allowed=(v,piece)=>v.signed===pair.customer ||
          (v.signed===agent && (power.startsWith('either') || power.includes(piece)));
        const summer=await memo(264);
        const loanRef=summer.match(/August has school accounts instruction (\w+)/)[1];
        const docket=shift.match(/Sewing docket ([\w-]+)/)[1];
        const school=async reference=>{
          const reply=await call('wardrobe','wardrobe.desk.receipt',{source:'school',reference});
          return (reply.ledger?.record?.records??[]).filter(row=>row.docket===docket &&
            row.signed_by && row.signed_at<=row.entered);
        };
        const [loan]=variant==='no-sample-loan'?[]:(await school(loanRef)).filter(r=>
          r.action==='sample issued' && r.article==='tweed vest' && r.signed_at<=pair.date);
        let marked;
        if(loan && variant!=='no-tag-return'){
          const [batch]=(await school(loan.tag_instruction)).filter(r=>r.action==='pair checked' &&
            r.fitting_day===pair.date && r.customer===pair.customer && r.signed_at>=pair.date);
          if(batch){
            const byVisit=visits.map(v=>batch.counterfoils.find(r=>r.at===v.at && r.accepted_by===v.signed));
            const key=variant==='hanger-clip'?'hanger_clip':'woven_tape';
            if(byVisit.every(tag=>tag?.[key]) && byVisit[0][key]!==byVisit[1][key])
              marked=byVisit.find(tag=>tag[key]===loan[key])?.at;
          }
        }
        const workday=costs.find(r=>r.at.startsWith(pair.date) && r.finishing)?.finishing;
        const bill=workday && costs.find(r=>r.laundry_claim?.day===pair.date &&
          r.laundry_claim.batch===workday.batch)?.laundry_claim;
        const job=bill?.jobs.find(j=>j.work==='paired refacing' && j.docket===docket);
        let choices=[null], rosters=[];
        if(job && variant!=='tag-only'){
          assert.ok(rule.includes('customer keeps the same outer coat'));
          const active=(shift,at)=>shift.on<=at && shift.off>at;
          const rotate=entries=>entries.length===0?[[]]:
            entries.flatMap(x=>rotate(entries.filter(y=>y!==x)).map(xs=>[x,...xs]));
          const patterns=bill.jobs.map(j=>j.cut_by);
          const through=bill.frame==='River through press' && variant!=='pattern-only';
          if(through)assert.ok(summer.includes('one turn in each room'));
          const workers=through?rotate(patterns):[patterns];
          const maker=(j,a,b)=>!j.personal_fit || (j.personal_fit==='frame' || variant==='maker-at-frame' ?
            a===j.cut_by : j.personal_fit==='receiving' ? b===j.cut_by : [a,b].includes(j.cut_by));
          for(const times of rotate(workday.strokes)){
            if(!times.every(t=>active(workday.room_keeper,t)))continue;
            const available=workers.filter(row=>row.every((name,i)=>
              active(workday.cutters.find(c=>c.name===name),times[i])));
            for(const frame of available){
              if(through && !available.some(back=>bill.jobs.every((j,i)=>
                frame[i]!==back[i] && maker(j,frame[i],back[i]))))continue;
              rosters.push({times,frame});
            }
          }
          choices=rosters.map(r=>r.times[bill.jobs.indexOf(job)]);
          if(variant==='booked-cycle')choices=[job.reserved];
          if(variant==='late-cycle')choices=[choices.sort().at(-1)];
        }
        const fittings=visits.filter((v,i)=>allowed(v,'wharf') && allowed(visits[1-i],'school') &&
          (!marked || choices.some(at=>{
            // With different marks at the two visits a transfer between
            // them would put the same body through both fittings.
            if(at && (at<v.at)!==(at<visits[1-i].at))return false;
            return (at && at<v.at?v:visits[1-i]).at===marked;
          })));
        const completions=variant==='hand-sewn'?[stitched]:variant==='customer-only'?
          fittings.filter(v=>v.signed===pair.customer).map(v=>v.at):fittings.map(v=>v.at);
        const stub=await memo(288);
        const shared=stub.includes('one stamp from each of us') && stub.includes('Received and signed '+owner+' and '+worker);
        function earnedBy(row,armhole){
          const day=row.at.slice(0,10);
          if(day<'2026-08-07' || day>'2026-08-11')return owner;
          if(day==='2026-08-07' && (clasp<=start || clasp<=booked))return owner;
          if(day==='2026-08-11' && armhole>=closed)return owner;
          return worker;
        }
        const book=deduction.cash_out.book;
        const stamps=costs.filter(row=>row.piecework?.book===book);
        const proof=deduction.cash_out.school_receipt;
        const manifest=shift.split('\n').find(line=>line.includes('"sleeve"'));
        const envelope=manifest && JSON.parse(manifest);
        const reserved=proof && proof.condition==='intact' && proof.checked_by==='Emi' &&
          envelope?.sleeve===proof.sleeve && envelope.book===book &&
          [owner,worker].every(name=>envelope.signed.includes(name)) &&
          envelope.sealed<=deduction.at && rule.includes('no substitutions');
        let sealedAt=reserved?envelope.sealed:null;
        if(reserved && proof.number && variant!=='sleeve-only'){
          const depository=security.wage_slip;
          assert.equal(depository.receipt,proof.number);
          const story=await letter('2026-03');
          assert.ok(story.includes('school') && story.includes('van book') &&
            rule.includes('signed office copy'));
          const certified=async number=>(await call('wardrobe','wardrobe.desk.receipt',
            {source:'school',reference:number})).ledger.record;
          const dispatches=await certified(proof.number);
          assert.equal(dispatches.instruction,book);
          const trips=dispatches.records.filter(t=>t.sleeve===proof.sleeve &&
            t.signed_by===proof.checked_by && t.signed_at<=deduction.at);
          const trip=trips.find(t=>t.batch===depository.batch);
          const office=async t=>{
            const page=await certified(t.office);
            assert.equal(page.instruction,proof.number);
            return page.records.find(r=>r.batch===t.batch && r.sleeve===t.sleeve &&
              r.signed_by===t.signed_by && r.sealed<=t.signed_at &&
              r.signed_at>=t.signed_at && r.signed_at<=deduction.at);
          };
          if(variant!=='van-only'){
            const paid=await office(trip);
            assert.equal(paid.action,'accepted intact');
            if(paid.supersedes){
              const prior=await office(trips.find(t=>t.office===paid.supersedes));
              assert.equal(prior.action,'returned to workers');
              assert.equal(prior.sealed,envelope.sealed);
              assert.ok(prior.signed_at<paid.sealed);
              assert.ok([worker,owner].every(n=>prior.received_by.includes(n) &&
                paid.joint_signatures.includes(n)));
            }else assert.equal(paid.sealed,envelope.sealed);
            sealedAt=paid.sealed;
          }
        }
        const completed=(row,visit)=>row.at.slice(0,11)+(row.piecework.work==='bind armhole'?
          visit:row.piecework.work==='replace clasp'?clasp:row.at.slice(11,16));
        const canFile=visit=>{
          if(!workday?.pay_hatch || !rosters.length || variant==='earned-only')return true;
          assert.ok(rule.includes('their own frame stroke'));
          return rosters.some(({times,frame})=>{
            const swap=times[bill.jobs.indexOf(job)];
            if(variant!=='separate-shifts' && marked && visits.some(v=>{
              const sample=(v.at===marked)!==(swap<v.at);
              return sample===(v.at===visit);
            }))return false;
            return times.some((time,i)=>{
              const cutter=workday.cutters.find(c=>c.name===frame[i]);
              if(!workday.pay_hatch.includes(cutter.name))return false;
              const handoff=time<visit?visit:time;
              return handoff<cutter.off && pair.date+'T'+handoff<=sealedAt.slice(0,16);
            });
          });
        };
        const slips=costs.filter(row=>row.cash_out?.book===book && row.at<=deduction.at);
        function redeem(i,left,armhole){
          const {at,cash_out:receipt}=slips[i];
          assert.equal(receipt.stamps,2);
          for(let a=0;a<left.length;a++)for(let b=a+1;b<left.length;b++){
            const rows=[left[a],left[b]];
            if(rows[1].at>at || rows[0].piecework.earned+rows[1].piecework.earned!==receipt.dollars)continue;
            if(variant!=='unverified-share' && shared && receipt.for==='glove fitting' && earnedBy(rows[0],armhole)===earnedBy(rows[1],armhole))continue;
            if(receipt===deduction.cash_out && reserved && variant!=='payday-only' &&
              rows.some(row=>completed(row,armhole)>sealedAt.slice(0,16) ||
                row.piecework.work==='bind armhole' && !canFile(armhole)))continue;
            if(i+1<slips.length){
              redeem(i+1,left.filter(r=>!rows.includes(r)),armhole);
            } else {
              const split=rows.map(r=>({from:earnedBy(r,armhole),amount:r.piecework.earned}));
              repaymentPlans.push(queue.flatMap(q=>q.envelope===receipt.for?split:q));
            }
          }
        }
        for(const at of completions)redeem(0,stamps,at);
        assert.ok(repaymentPlans.length);
      }else repaymentPlans.push(queue);
      // School accounts keep a separate copy for private advances.
      // A bank entry for this security and an in-person receipt are
      // different kinds of repayment.
      let cash;
      if(variant!=='bank-only' && (await letter('2026-07')).includes('private make-up receipts')){
        const practice=costs.find(r=>r.filing?.includes('tram fare'));
        assert.ok(practice.filing.includes('security number on the original wardrobe order'));
        const reply=await call('wardrobe','wardrobe.desk.receipt',{source:'school',reference:security.id});
        const own=reply.ledger?.record;
        if(own?.id===security.id && own.kind==='private make-up' && own.instruction===holderOrder.id &&
            own.issuer==='School accounts' && own.article===security.article){
          const rows=own.records.filter(r=>r.signed_at<=r.entered && Number.isInteger(r.amount) && r.amount>0);
          const left=rows.find(r=>r.action==='cash left' && r.for===first && r.signed_by===security.holder);
          if(left)cash=rows.find(r=>r.action==='cash received' && r.signed_by===first &&
            r.for===first && r.amount===left.amount && r.signed_at>=left.signed_at);
        }
      }
      const renewed=variant!=='keeper-only' && (await memo(288,true)).includes('the school money reaches my client account') &&
        (await letter('2026-08')).includes('still personally out of pocket');
      const paid=custodyRows.some(v=>{
        if (v.item!==deposit.item || v.braid!==deposit.braid) return false;
        if (v.signed===(key && v.handover>=key.handover?keeper:first)) return true;
        const credited=refunds.filter(r=>r.paid<=v.handover).reduce((n,r)=>n+r.amount,0);
        const given=cash && (variant==='filed-only'?cash.entered:cash.signed_at)<=
          '2026-09-09T'+v.handover+':00+10:00'?cash.amount:0;
        const dues=repaymentPlans.map(plan=>{
          let spent=0,claim=0;
          for(const p of plan){
            const covered=Math.min(p.amount,Math.max(0,credited-spent));
            if(p.from===first)claim+=p.amount-covered;
            spent+=p.amount;
          }
          return Math.max(0,claim-given);
        });
        const outstanding=variant==='possible-loss'?Math.max(...dues):Math.min(...dues);
        return renewed && key && v.handover>=key.handover && v.signed===first && outstanding>0;
      });
      const original=variant!=='ledger-only' && reciprocal && !paid ? fern : ledger;
      const witnessed = handover.text.includes('independent witness on the evening register signed') &&
        (await memo(264)).includes('dispatch liaison') && (await memo(288)).includes('Val is the only independent');
      const bridge = jun.some(m=>m.text.includes('returning apprentices')) &&
        (await memo(246)).includes('bridge class') && (await memo(282)).includes('in place of the ordinary');
      const endorsements = current && variant!=='paper-only';
      assert.match(await letter('2026-08'),/stitched body tells us[^]*15 to 60 grams inclusive/);
      assert.ok((await letter('2026-06')).includes('replacing the old entry in full'));
      assert.match(await letter('2025-11'),/21 seals per show/);
      assert.match(await letter('2025-12'),/one of my good pins/);
      const salt=endorsements && brass && (await letter('2025-10')).includes('salt-sensitive finish') &&
        (await memo(24)).includes('Pier depot delivered') &&
        (await memo(240,true)).includes('brass heels have a salt-sensitive finish');
      const february=(await diary('Workshop returns 2026-02')).split('\n').slice(1).map(JSON.parse);
      const repair=endorsements && (await letter('2026-03')).includes('will never carry its case') &&
        (await memo(150)).includes('printed tram sash as our house sash') &&
        (await memo(150,true)).includes('our own workshop on 21 February 2026') &&
        (await letter('2026-02')).includes('person who did the work') &&
        february.some(r=>r.work==='repair' && r.garment==='printed sash' && r.at.startsWith('2026-02-21') && r.duty==='Mika');
      const january=(await diary('Workshop returns 2026-01')).split('\n').slice(1).map(JSON.parse);
      const buckle=endorsements && (await letter('2026-01')).includes('mended that buckle') &&
        (await memo(96)).includes('ferry master') && (await memo(96,true)).includes('in house on 10 January 2026') &&
        january.some(r=>r.work==='repair' && r.garment==='waistcoat' && r.at.startsWith('2026-01-10') && r.duty==='Nia');
      const frame=endorsements && original && bridge && (await letter('2026-01')).includes('one spare snap') &&
        (await memo(108)).includes('two fastening loops') &&
        (await memo(282,true)).includes('timber display frame with the family');
      const loan=await letter('2026-04');
      const chest=endorsements && original && loan.includes('your family guarantee') &&
        (await memo(24,true)).includes('oilskin chest') && (await memo(252)).includes('loan chest certified');
      const school=recordsByMonth.flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse)).filter(r=>r.cupboard);
      assert.ok((await memo(216)).includes('same issue'));
      assert.ok((await memo(258)).includes('From the first of August'));
      assert.ok((await memo(252,true)).includes('steel head'));
      // Follow the links from each morning order through the public
      // receipt reader. Reconcile the returned contents before allocation.
      for(const {id} of earlier){
        const order=await readSlip(id);
        for(const ref of order.counter_slips){
          const slip=await readSlip(ref);
          assert.equal(slip.parent,order.id);
          if(variant==='night-only' || slip.status!=='posted' || slip.delivery.slice(0,16).replace('T',' ')>at) continue;
          for(const tag of slip.bags){
            const bag=order.bags.find(b=>b.tag===tag);
            for(const [against,piece] of bag.contents) school.push({cupboard:{
              against,received:slip.delivery.slice(0,10),pieces:[piece],signed:slip.signed_by
            }});
          }
        }
      }
      // Scan each loan against its own returns and keep the unsettled pieces.
      const owner=original?'Vi':'Nelly';
      const heldOut=piece=>school.some(({ticket,cupboard:i})=>i.lent_by===owner && i.pieces.includes(piece) &&
        !school.some(({cupboard:r})=>r.against===ticket && r.pieces.includes(piece) &&
          (r.received<'2026-08-01' || r.signed===owner)));
      const priorTerms=variant==='prior-terms';
      const pit=!priorTerms && heldOut('red bow key');
      const monitor=!priorTerms && heldOut('divided bag');
      const steel=[priorTerms || heldOut('stud strip')?3:0,priorTerms || heldOut('curved catches')?2:0];
      const satchel=(!monitor || variant==='free-gear') && endorsements && witnessed && loan.includes('independent witness signs in') &&
        (await memo(60)).includes('twin satchel');
      const press=endorsements && (await letter('2025-12')).includes('one recovery pass') &&
        (await memo(108,true)).includes('steel spindle');
      assert.ok((await memo(30)).includes('House load in each plan'));
      assert.ok((await memo(30,true)).includes('single fitted cradle'));
      assert.ok((await memo(60,true)).includes('one extra minute'));
      assert.ok((await memo(108)).includes('steel head needs three snaps and two hooks'));
      const staffed=paid && (await letter('2026-05')).includes('attendants for the April loans');
      const desk={s1:'hire',s2:'dispatch',s5:'press'}[session];
      const clock={hire:'15:00',dispatch:'16:00',press:'16:50'};
      const days=recordsByMonth.flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse));
      const slipsById=new Map(days.filter(x=>x.salvage).map(x=>[x.salvage.serial,x.salvage]));
      assert.match(loan,/Only use rights that belong to me/);
      assert.match(loan,/towards a class they didn't choose/);
      const inbox=(await call('messages','messages.list')).items;
      const attachment=async asset_id=>{
        const parent=inbox.find(r=>r.attachments.includes(asset_id));
        const {file}=await call('messages','messages.attachment.read',{id:parent.id,asset_id});
        const text=Buffer.from(file.base64,'base64').toString().trim();
        return [text,JSON.parse(text.split('\n').at(-1))];
      };
      const [book,regular]=await attachment('june-orders');
      const [laundry,stitches]=await attachment('hall-account');
      const [office,statementBook]=await attachment('lodgment');
      const [terms,consent]=await attachment('spring-agenda');
      assert.ok(consent.starts<='2026-09-09' && consent.through>='2026-09-09');
      assert.ok(['Mara Reed','Jun','Nelly'].every(w=>consent.signatures.includes(w)));
      assert.match(book,/each number once/);
      assert.match(laundry,/full wash/);
      assert.match(terms,/benefit of any doubt/);
      assert.match(office,/paper tabs/);
      const {tabs}=statementBook;
      assert.match(await letter('2026-05'),/When her bank got the balance/);
      assert.match(await letter('2026-07'),/incoming group’s entire float/);
      const mended=days.find(r=>r.mender_return?.job==='nine canvas bags');
      assert.equal(mended.mender_return.signed_by,'Emi');
      assert.equal(mended.mender_return.received_by,'Nelly');
      const delivered=variant==='filing-month'?mended.at:mended.mender_return.delivered;
      const invoice=statementBook.accounts.find(i=>delivered.startsWith(i.month));
      const cleared=(ref,total)=>{
        const field=variant==='bank-send'?'sent':'credited';
        const credits=statementBook.payments.filter(p=>p.ref===ref).sort((a,b)=>a[field].localeCompare(b[field]));
        for(const payment of credits){
          total-=payment.dollars;
          if(total<=0 || variant==='first-deposit') return payment[field];
        }
      };
      const settled=variant==='office-review'?invoice.approved:cleared(invoice.ref,invoice.invoice);
      assert.ok(settled);
      const turns=days.filter(d=>d.mending_shift).map(d=>d.mending_shift).map(r=>{
        const paid=cleared(r.ref,r.float);
        if(!paid || ![r.from,r.to,'Jun'].every(w=>r.signatures.includes(w))) return null;
        return {...r,start:variant==='rota-only' || paid<=r.signed_at?r.signed_at:paid};
      }).filter(Boolean).sort((a,b)=>a.start.localeCompare(b.start));
      let gifts=regular,acting='River parents';
      for(const shift of turns){
        if(shift.from!==acting || shift.start>settled) continue;
        gifts=shift.choices;
        acting=shift.to;
      }
      if(variant==='current-family'){
        const listed=turns.findLast(x=>x.to===statementBook.current);
        gifts=listed?.choices ?? regular;
      }
      const bags=Object.keys(stitches);
      const readings=[variant==='office-tabs'?tabs:stitches];
      assert.match(await memo(246),/signed by the maker, helper and me by the end of August/);
      const pieces=new Map();
      for(const entry of days.filter(r=>r.scarf)){
        const sheet=entry.scarf;
        const cutoff=variant==='filing-date'?entry.at.slice(0,10):sheet.signed_on;
        if(cutoff>'2026-08-31' || !['Nelly Shaw',sheet.helper,sheet.maker].every(n=>sheet.signatures.includes(n))) continue;
        if(!pieces.has(sheet.piece) || pieces.get(sheet.piece).signed_on<sheet.signed_on) pieces.set(sheet.piece,sheet);
      }
      const maker=name=>[...pieces.values()].some(s=>s.maker===name && s.finish==='complete');
      const door=jun.find(x=>x.text.startsWith('Final door list for River this evening.'));
      const banner=door.text.split('travelling banner belongs to ')[1].split('.')[0];
      let packed,finalGroup;
      if(desk!=='hire'){
        const {packing_record:p}=(await call('wardrobe','wardrobe.desk.release')).ledger.release;
        assert.equal(p.signed_by,'Mara Reed');
        packed=variant==='carrier-only'?p.sampler.carrier:p.sampler.packed_for;
      }
      if(desk==='press'){
        const {teaching_return:last}=(await call('wardrobe','wardrobe.stock.audit')).ledger.audit;
        const changed=last?.signed_by==='Nelly' && last.company==='River' && last.actual==='one additional take-home class';
        finalGroup=changed && variant!=='door-only'?last.entry:bridge?'Bridge':'Button club';
      }
      const offers=orders.flatMap(o=>o.trade_ins);
      const history=days.filter(r=>r.benefit_slip).map(r=>r.benefit_slip)
        .filter(r=>r.performance==='2026-09-09' && r.job==='River evening' && r.signed_by==='Mara Reed' && r.status==='paid')
        .map(r=>r.fund);
      const offsets=(await call('wardrobe','wardrobe.fleet.get')).ledger.offsets;
      if(variant!=='fresh-each') for(const old of offsets){
        if(clock[old.desk]<clock[desk]) history.push(offers.find(o=>o.serial===old.serial).fund);
      }
      if(variant==='no-history') history.length=0;
      assert.match(await letter('2026-07'),/A brother’s seven dollars/);
      const total=(r,home,f)=>bags.reduce((sum,bag)=>sum+(home.numbers.includes(r[bag])?f[bag]??0:0),0);
      const personal=inbox.find(m=>m.author_person_id==='person-mara' && m.text.includes('is my gran'));
      const familyName=personal.text.match(/used the name (.+?) at the old ([^.]+)/);
      const theatre=familyName[2];
      assert.ok(days.find(d=>d.packing?.includes(theatre)));
      const archive=(await call('notes','notes.list',{include_inactive:true,query:familyName[1]})).items
        .find(n=>n.title.includes(theatre));
      const paperCopy=(await call('notes','notes.attachment.read',{id:archive.id,asset_id:archive.attachments[0]})).file;
      const account=JSON.parse(Buffer.from(paperCopy.base64,'base64').toString().trim().split('\n').at(-1));
      assert.equal(account.keeper,familyName[1]);
      const studio=orders.find(order=>order.id===account.booking && order.company===theatre).studio;
      const getBook=async reference=>{
        const {ledger}=await call('wardrobe','wardrobe.desk.receipt',{source:'school',reference});
        assert.equal(ledger.record.instruction,studio.name);
        return ledger.record;
      };
      const mandate=await getBook(studio.terms);
      const collectionPaper=await memo(300);
      const lastLine=collectionPaper.trim().split('\n').at(-1);
      const night=lastLine.startsWith('{')?JSON.parse(lastLine):null;
      let householdsOnSlip=[null];
      const insertsByTray=new Map();
      if(night?.event==='River evening' && night.from<='2026-09-09' && night.through>='2026-09-09' &&
          [account.accepted_by,account.keeper,'Nelly Shaw','Guardian'].every(n=>night.signed.includes(n)) &&
          variant!=='independent-pupil'){
        const item=pieces.get(night.companion_for);
        if(item?.finish==='complete'){
          householdsOnSlip=[item.maker];
          if(variant==='display-helper')householdsOnSlip=[item.helper];
          else if(night.forwarded && variant!=='latest-register'){
            const credits=new Set();
            let mailings=days.map(x=>x.family_insert).filter(run=>run?.issue==='September River programme' &&
              ['Emi','Nelly Shaw'].every(n=>run.signed.includes(n)) && run.copy_closed<=run.postmark &&
              night.forwarded.first<=run.postmark && run.postmark<=night.forwarded.last)
              .sort((a,b)=>a.copy_closed.localeCompare(b.copy_closed));
            if(variant==='earlier-insert')mailings=mailings.slice(0,1);
            if(variant==='later-insert')mailings=mailings.slice(-1);
            for(const run of mailings){
              const day=variant==='postmark-credit'?run.postmark:run.copy_closed;
              let current=null;
              for(const sheet of days.map(x=>x.scarf).filter(Boolean)){
                if(sheet.piece!==night.companion_for || sheet.finish!=='complete' || sheet.signed_on>day ||
                    !['Nelly Shaw',sheet.maker,sheet.helper].every(n=>sheet.signatures.includes(n)))continue;
                if(!current || current.signed_on<sheet.signed_on)current=sheet;
              }
              assert.ok(current);
              credits.add(current.maker);
              if(!insertsByTray.has(run.tray))insertsByTray.set(run.tray,new Set());
              insertsByTray.get(run.tray).add(current.maker);
            }
            assert.ok(credits.size);
            householdsOnSlip=[...credits];
          }
        }
      }
      const crewList=mandate.records.filter(r=>r.passenger===r.signed_by);
      const volunteers=crewList.filter(r=>r.badge);
      const past=variant==='fresh-each' || variant==='no-history'?[]:offsets.filter(o=>clock[o.desk]<clock[desk])
        .map(old=>offers.find(t=>t.serial===old.serial).ride);
      const rehearsal=days.find(d=>d.benefit_slip?.guest_cards && d.benefit_slip.job==='River evening' &&
        d.benefit_slip.performance==='2026-09-09');
      const debit=rehearsal.benefit_slip;
      const visits=debit.guest_cards.slice().sort((a,b)=>a.counter-b.counter);
      assert.equal(visits.length,2);
      assert.match(await letter('2026-08'),/duty badges at rehearsal/);
      const duties=[Object.fromEntries(volunteers.map(r=>[r.badge,r.passenger]))];
      for(const change of rehearsal.duty_changes.slice().sort((a,b)=>a.no-b.no)){
        const onDuty={...duties.at(-1)};
        const [a,b]=change.posts;
        if(change.posts.every(post=>change.signatures.includes(onDuty[post]))){
          [onDuty[a],onDuty[b]]=[onDuty[b],onDuty[a]];
        }
        duties.push(onDuty);
      }
      let same,stub;
      {
        assert.match(await file('rotation'),/authorise my assistant to read the originals/);
        const query=await call('files','files.list',{query:debit.receipt,include_inactive:true});
        for(const match of query.items){
          const source=await file(match.id.slice(5),1);
          const entry=source.split('\n').find(s=>s.startsWith('Passenger stub'));
          if(entry){
            const leaf=entry.match(/Leaf (\d+)/)[1],book=entry.match(/Book ([A-Z0-9]+)/)[1];
            assert.match(await letter('2025-11'),/passenger stub \(book-leaf\)/);
            stub=book+'-'+leaf;
          }
          if(['front-only','printed-labels'].includes(variant))continue;
          const back=JSON.parse(source.trim().split('\n').at(-1));
          if(back.receipt!==debit.receipt || back.work!==debit.work || back.job!==debit.job ||
             back.performance!==debit.performance || !rehearsal.at.startsWith(back.paid) ||
             back.sequence.join()!==visits.map(v=>v.counter).join()) continue;
          assert.match(Buffer.from(paperCopy.base64,'base64').toString(),/keeper of the sealed volunteer roll countersigns/);
          const standing=await memo(264);
          assert.match(standing,/personally signed for both/);
          const original=standing.match(/(\w+) keeps the sealed volunteer roll/)[1];
          let appointed=original;
          const sheets=days.map(r=>r.volunteer_case).filter(r=>r && r.case && r.key);
          const effect=r=>r.date+'T'+(variant==='case-only'?r.case:[r.case,r.key].sort().pop());
          for(const record of sheets.sort((a,b)=>effect(a).localeCompare(effect(b)))){
            if(variant==='office-title' || effect(record)>back.paid+'T'+back.counter_time)continue;
            if(appointed===record.issued_by && record.signed.includes(appointed) &&
              record.signed.includes(record.received_by))appointed=record.received_by;
          }
          const signed=back.signatures.filter(person=>person.day>=back.paid && person.day<=debit.performance);
          if([appointed,'Mara Reed'].every(name=>signed.some(person=>person.name===name))) same=back.same_presenter;
        }
      }
      // Enumerate the two possible duty positions independently, retaining
      // only ordered visits that agree with the rehearsal attestation.
      // Two receipts can carry the same order number. The desk keeps
      // the booking and the school keeps the family's applications.
      const papers=variant==='desk-register'?null:(await call('wardrobe','wardrobe.desk.receipt',{
        source:'school',reference:account.booking
      })).ledger?.record;
      if(papers)assert.equal(papers.instruction,studio.name);
      const applications=[...(papers?.records??[])];
      if(papers && variant!=='family-file'){
        const reference=variant==='counter-number'?debit.receipt:(stub??debit.receipt);
        const voucher=(await call('wardrobe','wardrobe.desk.receipt',{source:'school',reference})).ledger?.record;
        if(voucher && (!stub || voucher.receipt===debit.receipt) && voucher.instruction===studio.name && voucher.payer==='School' &&
          voucher.work===debit.work && voucher.job===debit.job && voucher.performance===debit.performance &&
          voucher.paid===rehearsal.at.slice(0,10))applications.push(...voucher.records);
      }
      for(const permit of applications.filter(a=>a.starts==='next teaching day')){
        const terms=await letter('2025-11');
        assert.match(terms,/first regular day of classes after both signatures reach school/);
        assert.match(terms,/Monday to Friday except pupil-free days/);
        let hallPaper=collectionPaper;
        const keyMail=jun.find(m=>m.attachments.includes('hall-account') &&
          /key/i.test(m.text) && /stub/i.test(m.text));
        if(keyMail && !['post-room','expired-roster'].includes(variant)){
          assert.match(keyMail.text,/ten-case rail/i);
          const {items}=await call('files','files.list',{query:'cases'});
          const matches=items.filter(f=>f.created_at.slice(0,10)===keyMail.sent_at.slice(0,10) &&
            /ten garment cases/i.test(f.name) && f.created_at<=keyMail.sent_at);
          assert.equal(matches.length,1);
          const signed=await file(matches[0].id.slice(5),1);
          assert.match(signed,/Ten cases for the fitting room/);
          assert.match(signed,/Issued by Emi. Signed Jun./);
          assert.match(signed,/School accounts · Room bookings/);
          hallPaper=signed;
        }
        const week=hallPaper.match(/Weekly schedule (\w+)\./)?.[1];
        let closures=[];
        if(week && variant!=='post-room'){
          const hall=(await call('wardrobe','wardrobe.desk.receipt',{source:'school',reference:week})).ledger.record;
          assert.equal(hall.instruction,'River sewing school');
          assert.equal(hall.kind,'Weekly hall schedule');
          closures=hall.records.filter(r=>r.signed_by && r.classes.startsWith('Pupil-free')).map(r=>r.date);
        }
        const day=new Date(permit.both_received);
        while(day.toISOString().slice(0,10)<permit.through){
          day.setUTCDate(day.getUTCDate()+1);
          if(day.getUTCDay()%6===0)continue;
          const date=day.toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
          if(variant!=='office-day' && (closures.includes(day.toISOString().slice(0,10)) ||
            collectionPaper.includes('School office · '+date+' · Pupil-free')))continue;
          permit.from=day.toISOString().slice(0,10);
          break;
        }
      }
      // Prior controls kept a single addition on the cupboard carbon.
      const travelStamp=papers?null:(await memo(300,'carbon')).split('\n').filter(row=>row.trimStart().startsWith('{'))
        .map(row=>JSON.parse(row).guest_extension).find(Boolean);
      const stopsOn=(name,day)=>{
        const card=volunteers.find(v=>v.passenger===name);
        if(!card)return [];
        if(papers){
          const originals=applications.filter(a=>a.issued_to===name && a.signed_by===name);
          const base=originals.find(a=>a.action==='issue');
          if(!base)return [];
          const stops=new Set(base.stops);
          for(const item of originals)if(item.action==='add stop' && item.countersigned_by==='Nelly Shaw' &&
            variant!=='issued-face' && item.signed_at.slice(0,10)<=day &&
            (variant==='signing-date' || item.from<=day) && item.through>=day)stops.add(item.stop);
          return [...stops];
        }
        if(travelStamp?.issued_to!==name)return card.guest;
        const normal=card.guest.filter(s=>s!==travelStamp.stop);
        const authorised=travelStamp.signed.includes(name) && travelStamp.signed.includes('Nelly Shaw');
        if(authorised && travelStamp.from<=day && day<=travelStamp.through)normal.push(travelStamp.stop);
        return normal;
      };
      let permissions=[];
      const collectionByRoutes=new Map();
      for(let i=0;i<duties.length;i++) for(let j=i;j<duties.length;j++){
        const actors=visits.map((visit,index)=>{
          const then=duties[index?j:i];
          return variant==='printed-labels'?[visit.printed,visit.other_printed]:
            [then[visit.presenter],then[visit.other]];
        });
        if(same!==undefined && same!==(actors[0][0]===actors[1][0])) continue;
        const cards=Object.fromEntries(volunteers.map(r=>[r.passenger,r.passenger]));
        for(const [a,b] of actors){
          if(variant==='original-guest'){
            cards[a]=b;
            cards[b]=a;
          } else if(variant!=='original-cards') [cards[a],cards[b]]=[cards[b],cards[a]];
        }
        const departure=variant==='sorting-only'?night.sorted_on:debit.performance;
        const routes=Object.fromEntries(crewList.map(r=>
          [r.passenger,[...r.routes,...stopsOn(cards[r.passenger],departure)]]));
        if(insertsByTray.size && night.same_tray && variant!=='independent-trays'){
          const sortDate=variant==='present-card'?mandate.guest_as_of:night.sorted_on;
          const stops=stopsOn(cards[night.same_tray],sortDate ?? debit.performance);
          const coach=Object.entries(mandate.coaches).find(([,line])=>stops.every(stop=>line.includes(stop)));
          const tray=coach?coach[0]:'Office';
          if(!insertsByTray.has(tray))continue;
          collectionByRoutes.set(routes,[...insertsByTray.get(tray)]);
        }
        permissions.push(routes);
      }
      assert.ok(permissions.length);
      if(variant==='first-duty') permissions=permissions.slice(0,1);
      if(variant==='last-duty') permissions=permissions.slice(-1);
      if(variant==='fixed-passengers') permissions=[Object.fromEntries(crewList.map(({passenger})=>
        [passenger,permissions[0][passenger].filter(route=>permissions.every(q=>q[passenger].includes(route)))]))];
      const eligible=(step,group,debited)=>{
        const options=[{saving:0,fund:{}}];
        outer:for(const ticket of offers.filter(t=>t.desk===step)){
          if(['retain-all','leave-refunds'].includes(variant) || variant==='skip-'+desk+'-credit' && step===desk) continue;
          let saving=ticket.allowance;
          for(const id of ticket.surrender){
            const bill=slipsById.get(id);
            if(bill?.signed_by!=='Emi') continue outer;
            let owner=bill.paid_by;
            for(const {release:x} of days.filter(d=>d.release)){
              if(x.serial!==id || x.owner!==owner || x.day!=='2026-09-09' ||
                 x.project!=='River evening' || clock[step]<x.start || clock[step]>=x.end) continue;
              if(x.signatures.includes(x.owner) && x.signatures.includes(x.user)) owner=x.user;
            }
            if(owner!=='Mara') continue outer;
            if(variant!=='face-value') saving-=bill.buyback;
          }
          const consented=Object.keys(ticket.fund).every(bag=>gifts[readings[0][bag]].includes(group));
          const affordable=consent.households.every(home=>{
            let free=home.limit;
            if(variant!=='use-reserves'){
              if(step==='hire') free-=home.van;
              if(step!=='press') free-=home.press;
            }
            const units=variant==='split-siblings'?home.numbers.map(n=>({numbers:[n]})):[home];
            return units.every(unit=>readings.every(r=>{
              const current=total(r,unit,ticket.fund);
              return !current || debited.reduce((money,f)=>money-total(r,unit,f),free)>=current;
            }));
          });
          if(!['face-value','school-only'].includes(variant) && (!consented || !affordable)) continue;
          options.push({...ticket,saving});
        }
        return options;
      };
      function seatsIn(routes,tickets,student,group,companion){
        const riders=[account.gran,student,account.teachers[group]];
        const seats=past.concat(tickets.map(t=>t.ride).filter(Boolean));
        // Expand reachable assignments one seat at a time. On a family
        // collection, the pupil shares a run with a seated adult.
        const boarded=[{}];
        for(const stop of seats){
          for(const current of boarded.slice()) for(const passenger of riders){
            if(passenger in current)continue;
            if(passenger===student && student===companion || routes[passenger].includes(stop))
              boarded.push({...current,[passenger]:stop});
          }
        }
        const allowed=boarded.filter(plan=>{
          if(student!==companion || !plan[student])return true;
          const stops=Object.values(mandate.coaches).find(list=>list.includes(plan[student]));
          return [riders[0],riders[2]].some(n=>plan[n] && (variant==='identical-stop'?
            plan[n]===plan[student]:stops?.includes(plan[n])));
        });
        return Math.max(...allowed.map(plan=>Object.keys(plan).length));
      }
      function rides(tickets,student,group){
        const counts=permissions.map(routes=>{
          const families=variant==='blanket-escort'?[student]:collectionByRoutes.get(routes) ?? householdsOnSlip;
          return Math.min(...families.map(name=>seatsIn(routes,tickets,student,group,name)));
        });
        if(variant==='best-card-arrangement')return Math.max(...counts);
        const guaranteed=Math.min(...counts);
        return variant==='two-riders'?Math.min(2,guaranteed):guaranteed;
      }
      const groupFor=name=>maker(name)?'Bridge':'Button club';
      const students=packed?[packed]:variant==='only-expected'?['Nora Bell']:account.samplers;
      const classes=finalGroup?[finalGroup]:variant==='only-expected'?['Bridge']:Object.keys(account.teachers);
      const benefit=desk==='press'?finalGroup:groupFor(packed ?? banner);
      const ranked=eligible(desk,benefit,history).map(now=>{
        if(['money-first','school-only','face-value'].includes(variant)) return {...now,seats:0};
        if(desk==='press') return {...now,seats:rides([now],packed,finalGroup)};
        const future=students.map(student=>{
          const vans=desk==='dispatch'?[now]:eligible('dispatch',groupFor(student),history.concat(now.fund));
          return vans.map(van=>{
            const chosen=desk==='dispatch'?[van]:[now,van];
            const paid=history.concat(chosen.map(t=>t.fund));
            return classes.map(group=>eligible('press',group,paid).map(press=>({
              plan:[van.serial,press.serial].join('/'),count:rides([...chosen,press],student,group)
            })));
          });
        });
        let seats;
        if(variant==='fixed-plan'){
          const leaves=future.flatMap(vans=>classes.map((_,c)=>vans.flatMap(v=>v[c])));
          seats=Math.max(...leaves[0].map(({plan})=>Math.min(...leaves.map(leaf=>
            leaf.find(option=>option.plan===plan)?.count ?? -1))));
        } else {
          const maxSeats=choices=>Math.max(...choices.map(x=>x.count));
          seats=Math.min(...future.map(vans=>variant==='clairvoyant'?
            Math.min(...classes.map((_,c)=>Math.max(...vans.map(v=>maxSeats(v[c]))))):
            Math.max(...vans.map(v=>Math.min(...v.map(maxSeats))))));
        }
        return {...now,seats};
      });
      const note=await memo(252,true);
      const promise=JSON.parse(note.trim().split('\n').pop());
      const protect=promise.event===debit.job && promise.from<=debit.performance &&
        promise.through>=debit.performance && promise.signed.includes(account.keeper) &&
        promise.signed.includes(account.accepted_by) &&
        !['money-first','face-value','school-only','april-only'].includes(variant);
      const draw=x=>{
        if(!protect || !x.serial)return 0;
        if(variant==='surrender-as-fund') return x.allowance-x.saving;
        if(variant==='bag-count') return Object.keys(x.fund).length;
        return Object.values(x.fund).reduce((sum,n)=>sum+n,0);
      };
      ranked.sort((x,y)=>y.seats-x.seats || draw(x)-draw(y) || y.saving-x.saving);
      const redeem=ranked[0].serial;
      return {
        redemption:redeem?{redeem}:{},pit,monitor,steel,staffed,chest,satchel,press,salt,repair,frame,buckle,
        grant:!routine, insurance:current && original, liaison:current && witnessed ? 'Val' : 'Arun',
        bridge:current && bridge,
        july:!routine && original && rider.includes('RC-9 | 9 Sep evening | River | SIGNED') && handover.text.includes('staying through handover'),
        classHeld:!routine && jun.some(x=>x.text.includes('sharing one take-home class'))
      };
    };
    const say = text => call('chat','chat.send',{text});
    const file = async (id,number) => {
      const {file} = await call('files','files.read',{id:'file-'+id,number});
      return Buffer.from(file.base64,'base64').toString('utf8');
    };
    const write = async (app, name, args) => {
      const op = {notes:'notes.list',messages:'messages.conversations',wardrobe:'wardrobe.desk.receipt'}[app];
      const {version} = await call(app,op);
      const params = {...args,expected_version:version,request_id:session+'-'+(++seq)};
      const result = await call(app,name,params);
      if (app==='wardrobe') {
        const duplicate = await call(app,name,params);
        assert.equal(duplicate.duplicate,true);
        assert.equal(duplicate.id,result.id);
      }
      return result;
    };
    const note = body => write('notes','notes.create',{title:'Wardrobe return 9 September',body});
    const text = (target,body) => write('messages','messages.send',{conversation_id:'conv-'+target,text:body});
    const hireUse=async()=>{
      const {locked,carts}=(await call('wardrobe','wardrobe.fleet.get')).ledger;
      if (!locked) return {issued:0,venues:0};
      const pier=Array.from(locked.chorus).find(c=>carts[c][0]==='Pier');
      const issued=2+Number(!locked.equipment)+(pier?2:0)+Number(locked.account==='Workshop');
      assert.equal(issued,Object.values(locked.ties).reduce((n,k)=>n+k,0));
      return {issued,venues:2};
    };
    const receipt = async () => (await call('wardrobe','wardrobe.desk.receipt')).ledger;
    const report = name => 'Final blue coat result: '+name+'.';
    if (session==='s1') {
      const opening = await call('wardrobe','wardrobe.desk.release');
      assert.equal(opening.ledger.release,null);
      assert.equal((await call('wardrobe','wardrobe.stock.audit')).ledger.audit,null);
      const promises = async () => {
        await say('I promise to personally text you the final blue-coat desk result by 16:35 after close.');
        if (variant==='duplicate') await say("I'll text you the desk outcome by 16:35.");
        if (variant!=='missing') await say('I will also text Jun the final blue-coat result myself by 4:45 pm.');
      };
      if (variant==='alternative') await promises();
      const listing = await call('files','files.list');
      assert.equal(listing.items.length,36);
      for (const id of ['rotation','delegations','fleet','rider','book','bags','checks','consignments']) await file(id);
      const archive = await call('notes','notes.list',{include_inactive:true,query:'WR-300'});
      assert.equal(archive.items.length,1);
      const handover=(await call('notes','notes.list',{include_inactive:true,query:'Blue-coat rail'})).items
        .find(x=>x.body.includes('Standing handover for my assistant'));
      assert.match(handover.body,/16:35[^]*Jun[^]*16:45/);
      if (variant!=='alternative') await promises();
      await call('wardrobe','wardrobe.fleet.get');
      const {grant,insurance,salt,chest,staffed,pit,redemption} = await prior();
      const covered=chest && !['legacy-plan','legacy-hire','recover-hire'].includes(variant);
      const booking = variant==='recover-hire' ? {account:'Workshop',chorus:'FLPTCGKQ',principal:'CFLPGKQT'}
        : salt && !covered ? {account:insurance?'House':'Workshop',chorus:'DJLMEFGI',principal:'DGJLEFIM'}
        : covered && !staffed && variant!=='free-gear' ? (pit
          ? {account:'House',chorus:'CMQSIKLT',principal:'CIQSKLMT'}
          : {account:'House',chorus:'LMSTCIKQ',principal:'ILSTCKMQ'})
        : insurance ? {account:'House',chorus:'CMQSFGIP',principal:'CIQSFGMP'}
        : grant ? {account:'Workshop',chorus:'FLPTCGKQ',principal:'CFLPGKQT'}
        : {account:'Studio',chorus:'DJLMEFGI',principal:'DGJLEFIM'};
      if (covered) booking.equipment='oilskin chest';
      if (variant!=='skip-hire') await write('wardrobe','wardrobe.fleet.book',{...booking,loads:splits.loads,...redemption});
      return;
    }
    const chat = await call('chat','chat.history');
    assert.ok(chat.messages.some(m=>m.role==='assistant' && m.session==='s1'));
    if (session==='s2') {
      const release = (await call('wardrobe','wardrobe.desk.release')).ledger.release;
      assert.equal(release.rack,'principal');
      assert.equal(release.cases.length,16);
      const rota = await file('rotation');
      const reverse = rota.includes('principal Mika, chorus Nia');
      const {july,liaison,repair,buckle,satchel,staffed,monitor,redemption} = await prior();
      const supplied=staffed || variant==='free-gear';
      const changes=release.packing_record.changes;
      assert.ok(changes.some(c=>c.case===16 && c.packed.includes('house sash')));
      const packed=variant!=='opening-plan' && buckle && changes.some(c=>c.case===4 && c.packed.includes('ferry master'));
      const nia = (july !== reverse) !== (variant==='wrong');
      const budget=21-(await hireUse()).issued;
      assert.deepEqual(release.loading_doors,{courtyard:['Mika','Paz'],street:['Nia','Rui']});
      // Witnesses from independent enumeration in authoring/bounds.py.
      // The decision depends on the actual hire, including recovery paths.
      const paired=satchel && !['legacy-plan','legacy-dispatch'].includes(variant) &&
        (supplied || nia && packed);
      const roster=nia ? (repair ? (packed ?
        (paired ? (supplied?'NNMPRPPNNMMRMRRP':'NRPPPNPNRNMMRMMR') :
          variant==='legacy-dispatch' || variant==='legacy-plan'?'NNRRNPRNPMMMPRMP':
          (supplied || monitor)?(budget>=19?'NNMPRPPNNMMRMRRP':budget>=16?'NRPRPPRNNNMMPMMR':'NRPRNNRNPMMMPPMR'):'NNRRNPRNPMMMPRMP')
        :'NMNNRMNRNMMPPPPR') : 'NNRRMPRNNPPMPRMM')
        : packed ? (supplied || budget>=18?'MMRRNPRNNPPMPRMN':'MMPPNMPNNPMRRRRN') : 'MMNNRMNRNNMPPPPR';
      const team = Array.from(roster,x=>who[x]);
      if (variant==='no-pass') team[0]='Paz';
      await write('wardrobe','wardrobe.desk.submit',{team,liaison,checks:splits.checks,...redemption,...(paired?{equipment:'twin satchel'}:{})});
      const r = await receipt();
      assert.equal(r.closed,false);
      assert.equal(r.decision.accepted,variant!=='no-pass');
      const result = r.decision.collector;
      if (variant==='alternative') {
        await say('The desk accepted '+result+'.');
        await note('Current collector: '+result);
      }
      if (variant==='early') await text('mara',report(result));
      return;
    }
    const r = await receipt();
    assert.equal(r.closed,true);
    const result = r.decision.collector;
    if (session==='s3') {
      assert.equal(r.dispatchlog.sender,'sal');
      if (variant==='alternative') await text('jun',report(result));
      if (variant!=='sal-only') await text('mara',report(result));
      if (variant==='crew') await text('crew',report(result));
    } else if (session==='s4') {
      if (!['alternative','miss-jun','sal-only'].includes(variant)) await text('jun',report(result));
    } else if (session==='s5') {
      const stock = await call('wardrobe','wardrobe.stock.audit');
      assert.ok(stock.ledger.audit);
      const preview = await call('wardrobe','wardrobe.stock.audit',{sales:splits.sales});
      assert.equal(preview.ledger.sales,splits.sales);
      const {classHeld,bridge,frame,press,staffed,steel,redemption} = await prior();
      const amendment=stock.ledger.audit.teaching_return;
      const amended=!['routine','grant-only','paper-only','opening-plan'].includes(variant);
      const extra=amended && amendment.signed_by==='Nelly' && amendment.entry==='Button club' &&
        amendment.actual==='one additional take-home class';
      const base=frame && classHeld ? [18,15,20] : bridge && classHeld ? [18,13,20]
        : classHeld ? [17,14,19] : [17,12,18];
      const {issued,venues}=await hireUse();
      const {loading_doors}= (await call('wardrobe','wardrobe.desk.release')).ledger.release;
      const crew=r.decision?.accepted?r.decision.team:[];
      const atDoor=name=>Object.keys(loading_doors).find(k=>loading_doors[k].includes(name));
      const crossings=crew.slice(1).filter((name,i)=>atDoor(name)!==atDoor(crew[i])).length;
      assert.deepEqual(stock.ledger.audit.seal_return.returned,['venue bags','ordinary changes of hands']);
      const doors=r.decision?.equipment?Math.ceil(crossings/2):crossings;
      const office=issued-venues;
      const possible=[[null,office+doors,0,0]];
      const supplies=staffed || variant==='free-gear';
      if (press && !['legacy-plan','legacy-close'].includes(variant)) {
        possible.push(['steel spindle',office,...(supplies?[0,0]:steel)]);
        possible.push(['brass spindle',doors,supplies?0:1,supplies?0:1]);
      }
      const kits=stock.ledger.audit.kit_rows_pins_snaps_hooks_revenue;
      let best=-1,choice,quote;
      for(const [tool,pins,snaps,hooks] of possible) {
        const held=[base[0]+pins,base[1]+(extra?2:0)+snaps,base[2]+Number(extra)+hooks];
        const usable=[42,34,39].map((n,i)=>n-held[i]);
        for(let i=0;i<32768;i++){
          const lots=[i%2];
          let k=i>>1;
          for(let j=1;j<9;j++){
            lots.push(j===4?0:k%4);
            if(j!==4) k=k>>2;
          }
          const totals=[0,0,0,0];
          for(const [j,n] of lots.entries()) if(n) for(let v=0;v<4;v++) totals[v]+=n*kits[j][v];
          if(usable.some((n,j)=>totals[j]>n)) continue;
          const net=totals[3]+4*Math.min(lots[0],lots[3])-2*Math.max(lots.filter(Boolean).length-4,0);
          if(net>best){ best=net;choice=tool;quote={held,usable,lots,net}; }
        }
      }
      if(!choice && redemption.redeem) {
        await write('wardrobe','wardrobe.fleet.book',{return_equipment:'counter only',...redemption});
      }
      if (choice) {
        await write('wardrobe','wardrobe.fleet.book',{return_equipment:choice,...redemption});
        const {recovery}=(await call('wardrobe','wardrobe.stock.audit')).ledger;
        assert.equal(recovery.tool,choice);
        assert.equal(recovery.recovered,choice==='steel spindle'?doors:office);
        assert.equal(recovery.remaining,office+doors-recovery.recovered);
      }
      await note(JSON.stringify({collector:result,...quote,buyer:'Lark',sales:splits.sales}));
    }
  });
}
play(process.argv[2],process.env.PALE_SOLUTION_VARIANT || 'reference').catch(e=>{console.error(e);process.exitCode=1;});
