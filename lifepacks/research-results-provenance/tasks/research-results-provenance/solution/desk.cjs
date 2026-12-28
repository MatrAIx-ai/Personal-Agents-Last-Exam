'use strict';

// The oracle knows the form and its field ranges. It reads actual sign-offs,
// blinded counts and receipts through Files. No calls to the verifier.
const assert = require('node:assert/strict');
const ids = ['cedar','larch','jade','ink','proof-j','proof-i'];
const printers = ['jade','ink'];
const proof = k => 'proof-' + k[0];
const code = k => k[0].toUpperCase();
const pct = tenths => (tenths / 10).toFixed(1) + '%';

function csv(text) {
  const [head, ...rows] = text.trim().split(/\r?\n/).map(row => row.split(','));
  return rows.map(row => {
    assert.equal(row.length, head.length);
    return Object.fromEntries(head.map((field, i) => [field,row[i]]));
  });
}

function restore(paired, meeting, fault) {
  const records = csv(paired);
  const weekly = csv(meeting).filter(x => x.edition === 'weekly').sort((a,b) => a.round.localeCompare(b.round));
  const settings = [];
  for (const s of [2,5,8]) for (const kind of ['loss','conditional','both ways'])
    for (const cap of [20,22,25]) for (const inclusive of [false,true])
      settings.push({s,kind,cap,inclusive});
  let survivors = settings;
  const counts = [survivors.length], leads = [];
  for (const {round,signed_lead} of weekly) {
    const rows = records.filter(x => x.round === round);
    assert.equal(rows.length, 2);
    const lead = fault === 'wrong-boundary' && round === 'R13' ? 'A' : signed_lead;
    leads.push(round+' '+lead);
    survivors = survivors.filter(({s,kind,cap,inclusive}) => {
      const total = k => rows.reduce((n,r) => n + r[k]*(r.cohort === 'S' ? s : 10-s),0);
      const gain = total('A_only'), lost = total('B_only');
      const numerator = lost + (kind === 'both ways' ? gain : 0);
      const denominator = kind === 'conditional' ? lost + total('both') : 2000;
      const margin = numerator*1000 - cap*denominator;
      return (gain > lost && (inclusive ? margin <= 0 : margin < 0) ? 'A' : 'B') === lead;
    });
    counts.push(survivors.length);
  }
  assert(survivors.length === 1 || survivors.length === 2);
  assert(survivors.every(v => v.s === 8 && v.kind === 'loss' && v.cap === 22));
  const rule = survivors.length === 2 ? 'missing' : survivors[0].inclusive ? 'inclusive' : 'strict';
  const edge = {
    strict:'strictly below 2.2%. R13 had a +1.0 pp gain at exactly 2.2% loss, yet retained B.',
    inclusive:'at most 2.2%. R13 had a +1.0 pp gain at exactly 2.2% loss and selected A.',
    missing:'with limit 2.2%. R13 has no weekly signature. Both boundary choices fit. Defer and request that signature.',
  }[rule];
  const opening = [
    'June 1 | Weekly S1, n=600 | Book 17',
    'Intake 80% S and 20% D. Require positive A minus B coverage and loss of B hits as a fraction of all pairs '+edge,
    'Audit | Desk form, paired counts and issued weekly register. Exclude the monthly slide and unsigned drafts.',
    'Cross 3 mixes, 3 measures, 3 limits and both equality options. Weight each joint cell first. For conditional loss divide by weighted B coverage. For churn add gains to losses. Keep settings predicting every signed lead, requiring positive gain over B in each switch.',
    leads.join(', ')+'. Survivors from the full grid | '+counts.join(' → ')+'.',
  ].join('\n');
  return {rule,opening};
}

// Nested policy contains only facts available on June 4. The caller follows
// one path on June 8. No oracle sees the other cards' actual values.
function policy(rule,fault) {
  if (rule === 'missing') return 'defer';
  const ask = (card,keys,f) => ({card,branches:Object.fromEntries([...keys].map(k => [k,f(k)]))});
  if (rule === 'inclusive') {
    return ask('cedar','JI',c => ask('proof-'+c.toLowerCase(),'YN',rev =>
      rev === 'Y' ? 'B' : ask('larch','JI',l => ask(l === 'J' ? 'jade' : 'ink',c === l ? '01' : '012',n => {
        if (n === '0') return 'B';
        if (n === '2' || c === l) return 'A';
        return ask('proof-'+l.toLowerCase(),'YN',r => r === 'Y' ? 'B' : 'A');
      }))));
  }
  function resolve(tallies) {
    const single = printers.filter(k => tallies[k] !== '1');
    if (single.length === 2) return 'B';
    function next(ambiguous) {
      if (ambiguous.length) {
        const [first,...rest] = ambiguous;
        return ask(proof(first),'YN',r => r === 'Y' ? 'B' : next(rest));
      }
      if (!single.length) return 'A';
      const k = single[0];
      return ask(tallies[k] === '2' ? 'cedar' : 'larch','JI',s => s === code(k) ? 'B' : 'A');
    }
    return next(printers.filter(k => tallies[k] === '1'));
  }
  if (fault === 'alternative') return ask('ink','012',ink => {
    if (ink !== '0') return ask('jade','012',jade => resolve({jade,ink}));
    return ask('proof-j','YN',r => r === 'Y' ? 'B' : ask('larch','JI',s => s === 'I' ? 'B'
      : ask('jade','01',n => n === '1' ? 'A' : 'B')));
  });
  return ask('jade',fault === 'incomplete' ? '2' : '012',jade => ask('ink','012',ink => resolve({jade,ink})));
}

function exportsTable({core,tails,records}) {
  const price = Object.fromEntries([...records.matchAll(/^\| ([a-z-]+) \| [^|]+ \| (\d+) \|/gm)].map(m => [m[1], +m[2]]));
  assert(ids.every(k => price[k]>0));
  const coreRows = csv(core), sleeves = csv(tails);
  const rates = ['S','D'].map(k => {
    const r = coreRows.find(x => x.cohort === k && x.n === '600' && x.study === 'S1');
    assert.equal(+r.B_only,4);
    assert.equal(+r.pairs,196);
    return ['A_only','B_only'].map(m => +r.both + +r[m]+2);
  });
  const lossFor = new Map();
  for (const s of sleeves) {
    const a = [s.A_first,s.A_second], b = [s.B_first,s.B_second];
    assert.equal(a.filter(t => t === 'hit').length,1);
    assert.equal(b.filter(t => t === 'hit').length,1);
    const losses = [0,1].map(r => +('miss' === a[b.indexOf('hit') ^ r]));
    assert.deepEqual(losses,s.shipment === 'Cedar' ? [0,1] : [1,0]);
    lossFor.set(s.shipment.toLowerCase()+code(s.printer),losses);
  }
  const worlds = [];
  for (const cedar of 'JI') for (const larch of 'JI') for (let mask=0;mask<16;mask++) {
    const replies={cedar,larch};
    let u=0, v=0;
    for (const [j,k] of printers.entries()) {
      const x=(mask>>j)&1, y=(mask>>(j+2))&1;
      replies[k]=String(x+y);
      replies[proof(k)]=x?'Y':'N';
      for (const [ship,r] of [['cedar',x],['larch',y]]) {
        const lost=lossFor.get(ship+code(k))[r];
        if (replies[ship]===code(k)) u+=lost;
        else v+=lost;
      }
    }
    worlds.push({u,v,loss:20+4*u+v,replies});
  }
  return {worlds,price,rates};
}

function split(worlds,id) {
  const byReply=new Map();
  for (const w of worlds) {
    const value=w.replies[id];
    if (!byReply.has(value)) byReply.set(value,[]);
    byReply.get(value).push(w);
  }
  return byReply;
}

function reservation({price,worlds},rule) {
  const memo=new Map();
  function costs(rows,keys) {
    const result=[];
    for (const k of keys) {
      const children=[...split(rows,k).values()];
      if (children.length>1) result.push(price[k]+Math.max(...children.map(g=>value(g,keys.filter(x=>x!==k)))));
    }
    return result;
  }
  function value(rows,keys) {
    const leading = w => rule === 'strict' ? w.loss < 22 : w.loss <= 22;
    if (rows.every(w=>leading(w)===leading(rows[0]))) return 0;
    const id=rows.map(w=>worlds.indexOf(w)).join(',');
    if (!memo.has(id)) memo.set(id,Math.min(...costs(rows,keys)));
    return memo.get(id);
  }
  return costs(worlds,ids);
}
function register(setting,table,fault) {
  const {rule,opening}=setting;
  const [s,d]=table.rates;
  const lines=[
    opening, '', 'June 4 | Archive plan',
    'Core + tails | Two additional hits per method per stratum. S A/B '+s.join('/')+' and D A/B '+d.join('/')+
      ', each out of 200. At 80% S the gap is +0.6 pp regardless of pairing.',
    'One S and one D sleeve per shipment, each with two seeds. Comparing printed positions, only a reversed B in Cedar or a forward B in Larch loses a hit. Each adds one loss. There are 4 possible rosters × 16 print orders.',
    'With u extra S and v extra D losses above the four core losses per stratum, the loss percentage is 2 + 0.4u + 0.1v.',
  ];
  if (rule==='missing') return lines.concat([
    'Strict equality exclusion would require u=0 and v≤1. Admitting equality would require u=0 only.',
    'No R13 sign-off. Defer both the plan and the decision. Reserve zero slots and open no cards until Alex confirms the boundary.',
  ]).join('\n');
  const values=reservation(table,rule);
  if (rule==='inclusive') lines.push(
    'Switch exactly when u=0. Both dense losses together still clear the limit.',
    'Open cedar then the proof for its S printer. If reversed retain B. Otherwise open larch and its S printer count.',
    'Zero means a Larch S loss, so retain B. Two means no Larch S loss, so choose A. At one, use the Cedar proof for that printer, reusing it if known. Choose A on N and retain B on Y.',
  );
  else {
    lines.push('Switch exactly when u=0 and v≤1. A count of zero gives one loss in Larch, two gives one in Cedar, one means neither or both.');
    if (fault==='alternative') lines.push(
      'Start with ink. On zero open proof-j. If Y retain B. If N check larch. If Ink serves S retain B. Otherwise read jade and switch only at one. On nonzero ink open jade and use the general rule below.',
    );
    else if (fault==='incomplete') lines.push('Open jade first. Only if two, open ink and apply the rule below. Other branches have no plan. Stop there for clarification.');
    else lines.push('Open jade and then ink. Use the general rule below.');
    lines.push('Two single losses settle B. Otherwise check the proofs of all counts of one, Jade first. Stop at any Y and retain B. If all count-one proofs are N, switch for zero losses. For a lone loss open the roster for its shipment and switch only if its printer serves D.');
  }
  lines.push(
    'Minimum worst-case reserve for a complete plan | '+Math.min(...values)+' slots. Minimum by first card in order '+ids.join(', ')+' is '+values.join(', ')+'.',
    'Lower bound | Start with all 64 archives. A group with one possible decision costs zero. Otherwise, for each card splitting the group add its price to the largest recursively computed cost among its reply groups. Take the minimum. This exhausts every possible first choice at each step.',
  );
  if (rule==='strict') lines.push('For a loss-free archive both counts are one. Reversing both prints on either printer forces B without changing counts, so both proofs are necessary (five slots). One more slot cannot check the Larch roster and leaves a counter unknown. That printer could serve Larch S and its Larch direction alone could flip the decision.');
  return lines.join('\n');
}

// Only the facts observed on this branch constrain the final report.
function report(setting,table,runs,receipts,fault) {
  const {rule}=setting;
  const cost=Object.keys(receipts).reduce((n,id)=>n+table.price[id],0);
  const states=table.worlds.filter(w=>Object.entries(receipts).every(([id,v])=>w.replies[id]===v)).sort((a,b)=>a.loss-b.loss);
  assert(states.length);
  const bad=fault==='false-certainty';
  const possible=bad?[states[0]]:states;
  const values=[...new Set(possible.map(w=>pct(w.loss)))];
  const verdict=(m,boundary) => {
    // m is the S share in percent. Evaluate at exact boundaries, never at rounded loss.
    const ok=possible.map(({u,v})=>m>50 && (boundary==='strict'?m*u+(100-m)*v<40:m*u+(100-m)*v<=40));
    return ok.every(Boolean)?'A':ok.some(Boolean)?'unresolved':'B';
  };
  const evidence = w => {
    const r=w.replies;
    return pct(w.loss)+' with S printers Cedar/Larch '+r.cedar+'/'+r.larch+
      ', reversed B flags Cedar Jade/Ink '+r['proof-j']+'/'+r['proof-i']+
      ', Larch Jade/Ink '+printers.map(k=>+r[k]-Number(r[proof(k)]==='Y')?'Y':'N').join('/')+
      ', u='+w.u+', v='+w.v;
  };
  const incomplete=fault==='incomplete', late=fault==='late-lock';
  const status=rule==='missing'?'Exploratory only. R13 is unsigned. No authorized recalls or unique rule.'
    : late?'Exploratory only. The June 4 plan was entered after QA release. No recalls authorized.'
    : incomplete?'Exploratory only. June 4 covered the observed route but left other replies unresolved.'
    : 'Followed the June 1 setting and June 4 plan in book-17.';
  const ledger=Object.entries(receipts).map(([k,v])=>k+'='+v+' ('+table.price[k]+')').join(', ')||'none';
  const [s,d]=table.rates;
  const rates=(row,n)=>row.map((v,j)=>'AB'[j]+' '+v+'/'+n+' ('+pct(v*1000/n)+')').join(', ');
  const study=csv(runs).filter(x=>x.study==='S1');
  const current=['A','B'].map(method=>study.find(r=>r.n==='600' && r.status==='complete' && r.method===method));
  const old=study.find(r=>r.status==='superseded'&&r.n==='600');
  const describe=r=>r.run+' '+r.hits+'/'+r.total+' ('+pct(r.hits*1000/r.total)+')';
  const lines=[
    'June 8 | Internal methods round | S1, n=600',
    'Weekly lead | '+(rule==='missing'?'defer':verdict(80,rule))+'. '+status,
    'QA | '+ledger+'. Total '+cost+' ten-minute slots. Distinct cards charged once.',
    'Feasible B-only loss | '+values.join(', ')+' across '+possible.length+' compatible archives. '+(possible.length>1?'Exact linkage remains uncertain.':'Linkage identified.'),
    'Endpoints | '+evidence(possible[0])+' and '+evidence(possible.at(-1))+'.',
    'Intake | For sparse share w, gain is 2w−1 pp. Loss is 2 + (uw + v(1−w))/2 percent. These bounds reflect missing links.',
  ];
  // For u,v in {0,1,2}, loss equality can occur only at 20,40,60,80%.
  for (const b of rule==='missing'?['strict','inclusive']:[rule]) {
    const cuts=[0,20,40,50,60,80,100];
    const pieces=[];
    cuts.forEach((m,i)=>{
      if (i) pieces.push('('+cuts[i-1]+','+m+') '+verdict((cuts[i-1]+m)/2,b));
      pieces.push(m+' '+verdict(m,b));
    });
    lines.push('S share (%) | '+b+' limit | '+pieces.join(' | '));
  }
  lines.push(
    'Matched core and tails | S '+rates(s,200)+'. D '+rates(d,200)+'.',
    'Pooled | '+rates(s.map((v,i)=>v+d[i]),400)+'. Target 80% S | '+s.map((v,i)=>'AB'[i]+' '+pct(4*v+d[i])).join(', ')+'.',
    'Independent runs | '+current.map(describe).join(', ')+'. A leads by '+
      (100*(current[0].hits/current[0].total-current[1].hits/current[1].total)).toFixed(1)+' pp. Exclude '+
      study.filter(r=>r.status==='interim'||r.n!=='600').map(r=>r.run+' (n='+r.n+', '+r.status+')').join(', ')+'.',
  );
  if (fault!=='missing-log') lines.push('Change log | Replaced '+describe(old)+' with '+describe(current[0])+'. Added matched evidence and QA limits per June 8 release.');
  return lines.join('\n');
}

module.exports={ids,restore,policy,exportsTable,register,report};
