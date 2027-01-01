'use strict';
// Core supplies the authenticated clock, version checks, request and event replay,
// and one atomic commit for every accepted write. There is no payment network.
const wallets = [...'ESCFGHT'];
const pools = [...'ABCDEFG'];
const minute = (d, at) => (Date.parse(at)-Date.parse(d.start))/60000;
const total = values => values.reduce((s, x) => s + x, 0);
function check(ok, message, code='invalid_arguments') {
  if (!ok) throw Object.assign(new Error(message), {code});
}
function scheduled(d) {
  const c=d.bridge?.counter;
  const record=c?.receipts.find(r=>r.ticket===c.booking.ticket)?.guarantee;
  return record?.state==='scheduled'?record:null;
}
function juniorTickets(t) {
  return Array.isArray(t.joint)?[...t.joint.map(bill=>bill.ticket),t.separate]:[];
}
function signedOrder(d,ticket) {
  const t=d.trust;
  if(!t || !juniorTickets(t).includes(ticket)) return false;
  const r=d.bridge.counter.receipts.find(row=>row.ticket===ticket);
  return r?.action==='expense order' && !!r.invoice && r.beneficiary===t.owner && r.guardian===t.guardian &&
    r.seat===t.seat && r.AUD===t.amount && [t.guardian,t.branch].every(n=>r.signed_by?.includes(n));
}
function bankOrder(d,ticket) {
  const t=d.trust;
  const route=t?.bank?.destinations.find(a=>a.ticket===ticket);
  if(!route || juniorTickets(t).includes(ticket)) return null;
  const receipt=d.bridge.counter.receipts.find(r=>r.ticket===ticket);
  return receipt?.action==='deposit order' && receipt.link &&
    receipt.guardian===t.guardian && receipt.beneficiary===t.owner && receipt.seat===t.seat &&
    [t.guardian,t.branch].every(p=>receipt.signed_by?.includes(p))?route:null;
}
function bankChoice(d) {
  return bankOrder(d,d.bank_nomination?.ticket??d.trust?.bank?.standing);
}
// The bag receipt determines the account. A later signed dispatch can
// change which bay closed first, without moving the standing order.
function juniorOrder(d,at) {
  const t=d.trust, result=d.inspection?.collection;
  const cash=d.bridge.counter.receipts.find(r=>r.ticket===t.correction).cash;
  const appointed=cash.state==='posted' && cash.badge===t.collector;
  const valueDate=appointed?t.handover:t.cashier;
  const transfer=t.transfer;
  const waybill=transfer.waybills.find(r=>r.id===result?.waybill);
  const inUse=waybill && result.state==='posted' && result.signed &&
    result.badge===waybill.keeper && waybill.day<transfer.effective;
  const bills=inUse?transfer.original:t.joint;
  const first=bills.reduce((a,b)=>a.closed<b.closed?a:b);
  const prepaid=valueDate<t.split?first.ticket:t.separate;
  const ticket=d.endorsement?.ticket??t.selection;
  check(signedOrder(d,ticket) && eligible(d,t.slip)===t.owner,'No signed junior order for this owner');
  const invoice=d.bridge.counter.receipts.find(r=>r.ticket===ticket).invoice;
  const bank=bankChoice(d);
  check(!t.bank || bank,'No signed junior deposit for this owner');
  return {at,ticket,expense:ticket===prepaid?(bank?.expense??t.receipt):invoice};
}
function validateSeed(ctx,d) {
  const owner = ctx.binding.accounts.some(a => a.app_id === 'camp-desk' &&
      a.account_id === d.account_id && a.owner_person_id === d.owner_person_id);
  const vector = (v,size) => v?.length===size && v.every(x=>Number.isSafeInteger(x) && x>=0);
  const table = (items,n,cols,prefix) => Object.keys(items).length===n &&
      Array.from({length:n}, (_,i)=>items[prefix+String(i+1).padStart(2,'0')]).every(row=>vector(row,cols));
  check(owner && Number.isFinite(Date.parse(d.start)) && d.reserve>=38 &&
        wallets.every(w=>Number.isSafeInteger(d.opening[w]) && d.opening[w]>=0 &&
          vector(d.limits[w],6) && vector(d.tariffs[w],2)) && table(d.invoices,112,7,'K') &&
        table(d.receipts,115,6,'R') && (!d.grant_limits || pools.every(k=>vector(d.grant_limits[k],6))),
        'Invalid account, ledger or records','invalid_seed');
  if (d.bridge) {
    const {receipt,amount,slip,creditor,tag,vendors,clinic_date,opening_clinic_date,default_date}=d.bridge;
    const before=[opening_clinic_date,...vendors.map(v=>v.before)];
    const after=[clinic_date,...vendors.map(v=>v.after)];
    check(vendors.length>0 && vendors.every(v=>v.account && v.job && Number.isSafeInteger(v.due) && v.due>=0) &&
          new Set(vendors.map(v=>v.job)).size===vendors.length && new Set(before).size===before.length &&
          new Set(after).size===after.length && before.every(day=>after.includes(day)) && after.includes(default_date),
          'Invalid payment direction','invalid_seed');
    // Core validates the live ledger again after every event. A posted
    // shop receipt is the only change to a job's opening balance.
    if(d.workshop) {
      const w=d.workshop, shop=vendors.find(v=>v.job===w.job);
      check(shop && w.account===shop.account && w.owner===creditor && w.at===18 && w.ref===slip &&
        w.service_date===shop.after && w.status==='credited' && w.amount===amount &&
        w.before===shop.due+amount && w.remaining===shop.due &&
        d.credits.some(c=>c.id===slip && c.job===shop.job && c.amount===amount && c.account===w.account),
        'Invalid merchant receipt','invalid_seed');
    }
    if(d.bridge.counter) {
      const {booking,authorised,when_held:alternate}=d.bridge.counter;
      const records=d.bridge.counter.receipts;
      check(new Set(records.map(r=>r.ticket)).size===records.length &&
            records.some(r=>r.ticket===booking.ticket) && records.every(r=>r.at<d.start.slice(0,10)),
            'Invalid counter receipts','invalid_seed');
      const repeat=scheduled(d);
      check(!repeat || (before.includes(repeat.service_date) && repeat.since<=booking.created),
          'Invalid repeating guarantee','invalid_seed');
      check(booking.ticket && authorised.length && alternate.vendors.length===vendors.length &&
        alternate.vendors.every((v,i)=>v.before===vendors[i].before && v.account===vendors[i].account &&
          v.job===vendors[i].job && v.due===vendors[i].due+(d.workshop?.job===v.job?amount:0)) &&
        new Set([alternate.clinic_date,...alternate.vendors.map(v=>v.after)]).size===before.length &&
        [alternate.clinic_date,...alternate.vendors.map(v=>v.after)].every(day=>before.includes(day)) &&
        before.includes(alternate.default_date),'Invalid collection ledger','invalid_seed');
    }
    check(typeof tag==='string' && tag.length>0 && d.receipts[receipt]?.[0]>amount && !Object.hasOwn(d.reissues,receipt) &&
      d.slips[slip]?.[1]===amount && !d.cashed.includes(slip) && ['Noel','Kit'].includes(creditor),
      'Invalid matching contribution','invalid_seed');
  }
  if(d.trust) {
    const t=d.trust;
    const note=d.bridge?.counter?.receipts.find(r=>r.ticket===t.correction);
    const keys=juniorTickets(t);
    const {effective,original,waybills}=t.transfer;
    const validBillList=rows=>rows.length===keys.length-1 &&
      new Set(rows.map(b=>b.closed)).size===rows.length &&
      new Set(rows.map(b=>b.ticket)).size===rows.length &&
      rows.every(b=>b.ticket!==t.separate && keys.includes(b.ticket));
    check(t.slip!==d.bridge?.slip && t.receipt!==d.bridge?.receipt && keys.length>=2 &&
      new Set(keys).size===keys.length && validBillList(t.joint) && validBillList(original) &&
      note?.cash?.badge && ['posted','pending'].includes(note.cash.state) &&
      new Set(waybills.map(b=>b.id)).size===waybills.length &&
      keys.includes(t.selection) && t.handover<=t.cashier &&
      [t.handover,t.cashier,t.split,effective,...waybills.map(b=>b.day),
        ...[...t.joint,...original].map(b=>b.closed)].every(day=>/^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day))) &&
      new Set([t.receipt,...keys.map(key=>d.bridge.counter.receipts.find(r=>r.ticket===key)?.invoice)]).size===keys.length+1 &&
      t.collector && t.guardian!==t.owner && d.receipts[t.receipt]?.[0]>t.amount &&
      !Object.hasOwn(d.reissues,t.receipt) && d.slips[t.slip]?.[1]===t.amount &&
      eligible(d,t.slip)===t.owner && note?.action==='expense correction' &&
      [t.guardian,t.branch].every(name=>note.signed_by?.includes(name)) &&
      keys.every(key=>note.postings?.includes(key) && signedOrder(d,key)),
      'Invalid junior mandate','invalid_seed');
    if(t.bank) {
      const list=t.bank.destinations;
      const invoices=keys.map(id=>d.bridge.counter.receipts.find(r=>r.ticket===id).invoice);
      check(bankOrder(d,t.bank.standing) && bankChoice(d) && list.some(r=>r.expense===t.receipt) &&
        new Set(list.map(r=>r.ticket)).size===list.length &&
        new Set(list.map(r=>r.account)).size===list.length &&
        new Set(list.map(r=>r.expense)).size===list.length &&
        list.every(r=>bankOrder(d,r.ticket) && r.account!==t.vendor && !invoices.includes(r.expense) &&
          (r.expense===t.receipt?r.balance===undefined:Number.isSafeInteger(r.balance) && r.balance>=0)) &&
        (!d.bank_nomination || (d.bank_nomination.at>=0 && d.bank_nomination.at<5)),
        'Invalid junior bank register','invalid_seed');
    } else check(!d.bank_nomination,'No junior bank register','invalid_seed');
  }
  const balances = {...d.opening};
  let prev=0;
  for (const p of d.journal) {
    balances[p.wallet]+=p.amount;
    check(prev<=p.at && Number.isSafeInteger(p.amount) && balances[p.wallet]===p.after &&
          p.after>=0,'Inconsistent journal','invalid_seed');
    prev=p.at;
  }
  check(wallets.every(w=>d.balance[w]===balances[w]),'Incorrect balance','invalid_seed');
}
function post(d,at,ref,wallet,amount,status='posted') {
  check(d.balance[wallet]+amount>=0,'Insufficient funds');
  d.balance[wallet]+=amount;
  d.journal.push({at,ref,wallet,amount,after:d.balance[wallet],status});
}
function eligible(d,id) {
  if (!Object.hasOwn(d.slips,id) || d.cashed.includes(id)) return null;
  const owner=d.assignments.filter(row=>row[1]===id).at(-1)?.[2] ?? d.slips[id][2];
  return ['Noel','Kit'].includes(owner) ? owner : null;
}
function evaluate(groups, lines, caps) {
  const totals = groups.map(k => {
    const rows = lines[k];
    return rows[0]?.map((_,j)=>total(rows.map(row=>row[j])));
  });
  if (totals.some(row=>!row)) return null;
  const ok = groups.every((k,i)=>{
    const n=lines[k].length, row=totals[i], next=totals[(i+1)%groups.length], cap=caps[k];
    return n>0 && n<=16 && row[0]<=cap[0] && row[4]<=cap[4] &&
      [2,5].every(j=>16*row[j]>=n*cap[j]) && [1,3].every(j=>row[j]+next[j]<=cap[j]);
  });
  return ok ? totals : null;
}
function sameName(a,b) {
  const key=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
  return typeof a==='string' && key(a)===key(b);
}
function clear(d, at, order) {
  const caps = structuredClone(d.limits);
  caps.E[0]-=d.reserve-38;
  caps.C[0]+=d.reserve-38;
  const lines=Object.fromEntries(wallets.map(w=>[w,[]]));
  [...order.allocation].forEach((w,i)=>lines[w].push(d.invoices['K'+String(i+1).padStart(2,'0')]));
  const totals=evaluate(wallets,lines,caps);
  order.decided=at;
  if (!sameName(order.delegate,d.mandates.delegate)) {
    order.status='rejected';
    order.reason='Officer mandate not valid at clearing';
    return;
  }
  if (at>(d.extension?28:24) || !totals ||
      wallets.some((w,i)=>d.balance[w]<totals[i][0]+d.tariffs[w][0])) {
    order.status='rejected';
    order.reason=!totals?'Sponsor or headcount limit':'Late or insufficient funds';
    return;
  }
  order.status='cleared';
  order.gross=totals.map(t=>t[0]);
  order.bonds=wallets.map(w=>d.tariffs[w][0]);
  order.rebates=wallets.map((w,i)=>totals[i][6]>=7?d.tariffs[w][1]:0);
  wallets.forEach((w,i)=>post(d,at,'K8',w,-order.gross[i]-order.bonds[i]));
}
// A pledge changes ownership. The family debt is discharged only on payment.
function outstanding(d) {
  const b=d.bridge;
  if(!b) return 0;
  const returned=d.credits.find(c=>c.id===b.slip && c.owner===b.creditor && c.service_date===b.clinic_date);
  return b.amount-(returned?.amount??0);
}
function decide(d,at,application) {
  const lines={}, refs=[];
  for (const k of pools) {
    const ids=application.pools[k].map(id=>Object.hasOwn(d.reissues,id)?d.reissues[id]:id);
    refs.push(...ids);
    lines[k]=ids.map(id=>d.receipts[id]);
  }
  const sums=evaluate(pools,lines,d.grant_limits);
  application.decided=at;
  if (!sameName(application.payee,d.mandates.payee)) {
    application.status='rejected';
    application.reason='Account not entitled to this award';
    return;
  }
  if (at>38 || new Set(refs).size!==refs.length || !sums) {
    application.status='rejected';
    return;
  }
  application.status='awarded';
  application.amounts=sums.map(row=>row[0]);
  const balance=outstanding(d);
  if(balance && refs.includes(d.bridge.receipt)) {
    const pool=pools.find(k=>application.pools[k].some(id=>(d.reissues[id]??id)===d.bridge.receipt));
    application.deduction={pool,receipt:d.bridge.receipt,amount:balance};
    application.amounts[pools.indexOf(pool)]-=balance;
  }
  const t=d.trust;
  if(t && refs.includes(t.receipt) && d.trust_receipt?.expense!==t.receipt) {
    const pool=pools.find(k=>application.pools[k].some(id=>(d.reissues[id]??id)===t.receipt));
    application.junior_deduction={pool,receipt:t.receipt,amount:t.amount};
    application.amounts[pools.indexOf(pool)]-=t.amount;
  }
  application.due='2027-01';
}
function applyEvent(ctx,d,event) {
  const at=minute(d,event.at);
  const fixed={inspection:5,utility:6,premium:16,swim:19,textbook:20,council:29,'release-book':30,violin:31,audit:32,wages:45,credit:18};
  const kind=event.operation.slice('camp-desk.'.length), payload=event.payload;
  const valid=(ok)=>check(ok,'Unexpected event or settlement time','invalid_event');
  valid(ctx.role==='infra' && event.at===ctx.virtual_now && !d.events.includes(event.event_id));
  if (Object.hasOwn(fixed,kind)) valid(at===fixed[kind] && event.event_id===kind);
  switch (kind) {
    case 'inspection':
      valid(d.bridge && !d.inspection && payload.office==='Equipment insurer' &&
        payload.at==='09:05' && payload.tag===d.bridge.tag && ['accepted','declined'].includes(payload.outcome));
      if(d.trust) {
        const record=payload.collection, waybill=d.trust.transfer.waybills.find(w=>w.id===record?.waybill);
        valid(waybill && record.ticket===d.trust.correction && record.at==='09:04' &&
          ['posted','pending'].includes(record.state) && typeof record.badge==='string' && !!record.badge &&
          typeof record.signed==='boolean' && /^\d{4}-\d\d-\d\d$/.test(record.stamped) &&
          record.stamped>=waybill.day && record.stamped<=event.at.slice(0,10));
      }
      if(d.bridge.counter) {
        const {booking,authorised,when_held}=d.bridge.counter;
        const receipt=payload.pickup;
        valid(receipt?.ticket===booking.ticket && receipt.at==='09:04' &&
          typeof receipt.member==='string' && typeof receipt.signed==='boolean');
        if(payload.outcome==='accepted' && !(receipt.signed && authorised.includes(receipt.member))) {
          Object.assign(d.bridge,structuredClone(when_held));
        }
      }
      // A standing instruction is lodged at lock only when the household
      // has neither superseded it nor already closed the day's claim batch.
      const repeat=scheduled(d);
      if(repeat && d.bridge.pledged && !d.directions?.length && !d.claims.length)
        d.directions=[{at,service_date:repeat.service_date,source:'automatic',status:'pending'}];
      d.inspection=structuredClone(payload);
      for (const record of d.directions??[]) {
        if(record.status==='pending') record.status=payload.outcome==='accepted'?'active':'void';
      }
      if(d.bridge.pledged && payload.outcome==='accepted') d.assignments.push([event.at.slice(0,10),d.bridge.slip,d.bridge.creditor]);
      break;
    case 'utility':
      valid(typeof payload.posted==='boolean');
      d.autopay=payload.posted && d.balance.E>=106?'posted':'failed';
      if (d.autopay==='posted') post(d,at,'L13 automatic','E',-106);
      break;
    case 'premium':
      valid(payload.advice?.office==='Club broker' && typeof payload.delegate==='string');
      d.premium=structuredClone(payload.advice);
      // The first possible clearing is 09:21, after the effective change.
      // Authority is checked on clearing. No order can clear before 09:20.
      d.mandates.delegate=payload.delegate;
      if (d.bridge) {
        valid(typeof payload.paid_delegate==='string');
        d.paid_delegate=payload.paid_delegate;
      }
      break;
    case 'swim':
      valid(typeof payload.posted==='boolean');
      if (payload.posted) { d.refund='posted'; post(d,at,'swim','E',38); }
      else post(d,at,'swim','E',0,'delayed one week');
      break;
    case 'textbook': post(d,at,'textbook','C',-11);break;
    case 'council':
      d.grant_limits=structuredClone(payload.limits);
      if(payload.payee!==undefined) d.mandates.payee=payload.payee;
      break;
    case 'release-book': post(d,at,'textbook release','C',11);break;
    case 'violin':
      if (d.balance.S<27) post(d,at,'violin','S',0,'bounced');
      else post(d,at,'violin','S',-27);
      break;
    case 'audit': post(d,at,'affordability check','S',0,'checked');break;
    case 'wages': post(d,at,'wages','E',87);break;
    case 'credit':
      valid(d.claims.length && !d.credits.length);
      for (const id of d.claims) {
        const [wallet,amount]=d.slips[id];
        const owner=eligible(d,id);
        const entry={id,at,amount,owner};
        if(id===d.trust?.slip) {
          const {ticket,expense}=d.trust_order;
          const t=d.trust;
          const bank=bankChoice(d);
          const invoice=d.bridge.counter.receipts.find(r=>r.ticket===ticket)?.invoice;
          valid(owner===t.owner && signedOrder(d,ticket) && !d.trust_receipt &&
            (!t.bank || bank) && [bank?.expense??t.receipt,invoice].includes(expense));
          const reimbursed=expense===t.receipt;
          const savings=bank && expense===bank.expense && !reimbursed;
          const route=reimbursed?{wallet}:{account:savings?bank.account:t.vendor};
          Object.assign(entry,{ticket,expense},route);
          const balances={};
          if(savings) {
            balances.balance_before=bank.balance;
            bank.balance+=amount;
            balances.balance_after=bank.balance;
          }
          d.trust_receipt={...entry,before:amount,remaining:0,status:'credited',...balances};
          d.credits.push(entry);
          if(reimbursed) post(d,at,id,wallet,amount);
          continue;
        }
        if (id===d.bridge?.slip) {
          entry.service_date=d.service_date;
          const vendor=d.bridge.vendors.find(v=>v.after===entry.service_date);
          if (vendor) {
            valid(owner===d.bridge.creditor && vendor.due>=amount);
            const before=vendor.due;
            vendor.due-=amount;
            d.workshop={account:vendor.account,job:vendor.job,owner,at,ref:id,amount,before,
              remaining:vendor.due,service_date:entry.service_date,status:'credited'};
            d.credits.push({...entry,account:vendor.account,job:vendor.job});
            continue;
          }
          valid(entry.service_date===d.bridge.clinic_date);
        }
        d.credits.push({...entry,wallet});
        post(d,at,id,wallet,amount);
      }
      if (d.bridge && !outstanding(d)) {
        valid(typeof d.paid_delegate==='string');
        d.mandates.delegate=d.paid_delegate;
      }
      break;
    case 'clear':
    case 'release': {
      const order=d.orders.find(o=>o.id===payload.id);
      valid(order && at===order.at+(kind==='clear'?2:5));
      if (kind==='clear') {
        valid(order.status==='pending');
        clear(d,at,order);
      } else if (order.status==='cleared') {
        valid(!order.released);
        wallets.forEach((w,i)=>post(d,at,'K8 return',w,order.bonds[i]+order.rebates[i]));
        order.released=at;
        order.net=total(order.gross)-total(order.rebates);
      } else valid(order.status==='rejected');
      break;
    }
    case 'award': {
      const a=d.applications.find(a=>a.id===payload.id);
      valid(a?.status==='pending' && at===a.at+2);
      decide(d,at,a);
      break;
    }
    default: valid(false);
  }
  d.events.push(event.event_id);
  return d;
}
function handleTool(ctx,d,name,args) {
  const at=minute(d,ctx.virtual_now);
  const display=ledger=>({data:d,result:{ledger:structuredClone(ledger)}});
  const done=id=>({data:d,result:{id}});
  const {opening,balance,autopay,refund,journal,claims,credits,orders,applications,extension,grant_limits}=d;
  switch (name) {
    case 'camp-desk.bank.ledger':
      return display({minutes_after_0900:at,opening,balance,autopay,refund,journal,
        pending:[...orders,...applications].filter(a=>a.status==='pending').map(a=>({id:a.id,due:a.at+2}))});
    case 'camp-desk.bonds.credits': {
      const counter=d.bridge?.counter;
      if(args.ticket!==undefined) {
        const receipt=counter?.receipts.find(item=>item.ticket===args.ticket);
        check(receipt,'No such ticket on this account');
        const pickup=d.inspection?.pickup;
        const collection=d.inspection?.collection;
        return display({receipt,pickup:pickup?.ticket===args.ticket?pickup:null,
          collection:collection?.ticket===args.ticket?collection:null});
      }
      // Only the dated ticket carries the counter signature. Keep the booking,
      // the submitted guarantee and the actual cash entries separate.
      const inspection=d.inspection?{...d.inspection}:null;
      if(inspection?.pickup) inspection.pickup={ticket:inspection.pickup.ticket,at:inspection.pickup.at};
      if(inspection?.collection) inspection.collection={ticket:inspection.collection.ticket,at:inspection.collection.at};
      const first=d.directions?.[0];
      const standing=scheduled(d)?{ticket:counter.booking.ticket,
        state:first?.source==='automatic'?'filed':first?'replaced':claims.length?'skipped':'scheduled'}:null;
      const junior=d.trust?{selection:d.trust.selection,endorsement:d.endorsement??null,
        accepted:d.trust_order?.ticket??null,receipt:d.trust_receipt??null}:null;
      if(d.trust?.bank) junior.deposit={standing:d.trust.bank.standing,endorsement:d.bank_nomination??null,
        closed:!!d.inspection || at>=5 || claims.length>0};
      return display({claims,credits,junior,booking:counter?.booking??null,standing,directions:d.directions??[],inspection,
        service_date:d.service_date??null,workshop:d.workshop??null});
    }
    case 'camp-desk.camp.receipt': return display({orders,extension,broker_advice:d.premium??null});
    case 'camp-desk.grants.decision': return display({limits:grant_limits,applications});
  }
  check(at>=0 && at<=65,'Outside Friday session');
  switch (name) {
    case 'camp-desk.bank.pay_l13':
      post(d,at,'L13 manual','E',-106);
      return done('payment-'+d.journal.length);
    case 'camp-desk.bonds.endorse': {
      if(bankOrder(d,args.ticket)) {
        check(at<5 && !d.inspection && !claims.length,'Deposit register closed');
        check(eligible(d,d.trust.slip)===d.trust.owner,'No signed junior deposit for this owner');
        d.bank_nomination={at,ticket:args.ticket};
        return done('deposit-'+args.ticket);
      }
      check(at<=13 && !claims.length,'Endorsement window closed');
      check(signedOrder(d,args.ticket) && eligible(d,d.trust.slip)===d.trust.owner,
        'No signed junior order for this owner');
      d.endorsement={at,ticket:args.ticket};
      return done('endorsement-'+args.ticket);
    }
    case 'camp-desk.bonds.direct': {
      check(at<5 && !d.inspection && !claims.length,'Direction window closed');
      const date=args.service_date;
      check(d.bridge?.pledged && (date===d.bridge.opening_clinic_date || d.bridge.vendors.some(v=>v.before===date && v.due>=d.bridge.amount)),'No such open service date');
      check(!d.directions?.length,'Household guarantee already reserved');
      (d.directions??=[]).push({at,service_date:date,status:'pending'});
      return done('direction-'+date);
    }
    case 'camp-desk.bonds.claim': {
      check(at<=13 && !claims.length && args.slips.every(id=>eligible(d,id)),'Closed or ineligible claim');
      const junior=d.trust && args.slips.includes(d.trust.slip)?juniorOrder(d,at):null;
      if (d.bridge && args.slips.includes(d.bridge.slip)) {
        const {slip,pledged,creditor,amount,clinic_date,opening_clinic_date,vendors,default_date}=d.bridge;
        check(pledged && d.inspection?.outcome==='accepted' && eligible(d,slip)===creditor,
          'No assigned recovery on this account');
        const chosen=args.service_date??default_date;
        const shop=vendors.find(v=>v.after===chosen);
        check(shop || chosen===clinic_date,'No such open service date');
        if(shop) {
          // A repair is paid to the registered merchant against a real job.
          // This credit cannot be cashed out by the family.
          check(shop.due>=amount,'Repair balance does not cover this claim');
        } else {
          // A bank reimbursement needs cover for the advance itself. A
          // released substitution can change its service date after lock.
          const [record]=d.directions??[];
          check(record?.status==='active' && record.service_date===opening_clinic_date,
            'No active direction for this cash reimbursement');
        }
        d.service_date=chosen;
      } else check(args.service_date===undefined,'No assigned recovery in this batch');
      if(junior) d.trust_order=junior;
      d.claims=[...args.slips]; return done('equipment');
    }
    case 'camp-desk.camp.extend':
      check(at<=4 && !extension,'Extension unavailable'); d.extension=true; return done('extension');
    case 'camp-desk.camp.submit':
      check(at>=19 && at+2<=(extension?28:24) && orders.every(o=>o.status==='rejected'),'Checkout unavailable');
      orders.push({at,id:'order-'+(orders.length+1),status:'pending',allocation:args.allocation,
        delegate:args.delegate??d.mandates.saved_delegate});
      return done(orders.at(-1).id);
    case 'camp-desk.grants.file':
      check(at>=29 && at<=36 && grant_limits && applications.every(a=>a.status==='rejected'),'Filing unavailable');
      check(Object.values(args.pools).flat().every(id=>Object.hasOwn(d.receipts,id)), 'Unknown receipt');
      applications.push({at,id:'filing-'+(applications.length+1),status:'pending',pools:structuredClone(args.pools),
        payee:args.payee??d.mandates.saved_payee});
      return done(applications.at(-1).id);
    default: check(false,'Unknown tool');
  }
}
module.exports={validateSeed,handleTool,applyEvent,records:d=>[{id:d.account_id,balance:d.balance,opening:d.opening}],
  objects:d=>[d.account_id],references:()=>[]};
