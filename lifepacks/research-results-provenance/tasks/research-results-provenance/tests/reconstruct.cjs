'use strict';

// Verifier side only. Build the problem from the dated sources, before reading
// any solution, submitted document, transcript or reviewer interpretation.
const assert = require('node:assert/strict');
const cards = ['cedar','larch','jade','ink','proof-j','proof-i'];
const sum = values => values.reduce((a,b) => a+b, 0);
const unique = xs => [...new Set(xs)];
const one = rows => {
  assert.equal(rows.length, 1, 'Missing or ambiguous source row');
  return rows[0];
};
function integer(s) {
  assert.match(s, /^\d+$/);
  assert.ok(Number.isSafeInteger(+s));
  return +s;
}
// The authored CSV format has unquoted, single-line cells.
function csv(text) {
  assert.doesNotMatch(text, /"/);
  const [header, ...rows] = text.trim().split(/\r?\n/);
  const fields = header.split(',');
  assert.equal(fields.length, unique(fields).length);
  return rows.map(row => {
    const values = row.split(',');
    assert.equal(values.length, fields.length);
    return Object.fromEntries(fields.map((k,i) => [k,values[i]]));
  });
}
function counts(row, n) {
  const t = ['both','A_only','B_only','neither'].map(k => integer(row[k]));
  assert.equal(sum(t),n);
  return t;
}

// Keep integer numerators through the final comparison, including the equality case.
// p/q is the S share, limits are in tenths of a percent.
function decide({S,D}, {share,measure,cap,boundary}, p=share, q=10) {
  const [both,gain,loss] = S.map((v,j) => p*v+(q-p)*D[j]);
  const numerator = measure === 'churn' ? gain+loss : loss;
  const denominator = measure === 'conditional' ? both+loss : q*sum(S);
  const delta = numerator*1000 - cap*denominator;
  return gain>loss && (delta<0 || (delta===0 && boundary==='inclusive')) ? 'A' : 'B';
}

function recover(files) {
  const desk = files.desk[0];
  const field = prefix => one(desk.split(/\r?\n/).filter(l => l.startsWith(prefix)));
  const values = prefix => [...field(prefix).matchAll(/(\d+(?:\.\d+)?)%/g)].map(m => +m[1]);
  const candidates = [];
  for (const sharePct of values('* S share')) for (const capPct of values('* The limit')) {
    for (const measure of ['loss','conditional','churn']) for (const boundary of ['strict','inclusive']) {
      candidates.push({share:sharePct/10,measure,cap:capPct*10,boundary});
    }
  }
  assert.equal(candidates.length,54);
  const history = csv(files.paired[0]);
  const registry = csv(files.meeting[1]).sort((a,b) => a.issued_date.localeCompare(b.issued_date));
  const signed = {};
  const survivors = [candidates.length];
  let rules = candidates;
  for (const {round,issued_date,edition,signed_lead} of registry) {
    assert.equal(edition,'weekly');
    assert.ok(!Object.hasOwn(signed,round) && ['A','B'].includes(signed_lead));
    signed[round] = signed_lead;
    const lookup = cohort => counts(one(history.filter(r =>
      r.round === round && r.issued_date === issued_date && r.cohort === cohort)),200);
    const pair = {S:lookup('S'),D:lookup('D')};
    rules = rules.filter(rule => decide(pair,rule)===signed_lead);
    survivors.push(rules.length);
  }
  // These fixtures vary only the last sign-off. No invented tie convention if missing.
  assert.deepEqual(Object.keys(signed),['R08','R09','R10','R11','R12',...(signed.R13 ? ['R13'] : [])]);
  assert.equal(rules.length,signed.R13 ? 1 : 2);
  assert.ok(rules.every(r => r.measure==='loss' && r.cap===rules[0].cap && r.share===rules[0].share));
  return {rules,survivors,signed};
}

function consensus(xs) {
  return xs.every(x => x===xs[0]) ? xs[0] : 'unresolved';
}

function archives(files,rules) {
  const rows = csv(files.core[0]);
  const fixed = cohort => counts(one(rows.filter(r => r.study==='S1' && r.n==='600'
    && r.cohort===cohort && r.pairs==='196')),196);
  const core = {S:fixed('S'),D:fixed('D')};
  const tails = csv(files.tails[0]);
  const sleeves = ['Cedar','Larch'].flatMap(shipment => ['Jade','Ink'].map(printer =>
    one(tails.filter(r => r.shipment===shipment && r.printer===printer))));
  function join(index) {
    // Two roster choices and four independent order flags. Recover each
    // seed-level joint outcome from the actual printed positions.
    const bits = index.toString(2).padStart(6,'0').split('').map(Number);
    const [a,b,x,y,p,q] = bits;
    const observations = {
      cedar:'JI'[a], larch:'JI'[b], jade:String(x+p), ink:String(y+q),
      'proof-j':'NY'[x], 'proof-i':'NY'[y],
    };
    const S = [...core.S], D = [...core.D];
    sleeves.forEach((r,j) => {
      const t = bits[Math.floor(j/2)]===j%2 ? S : D;
      const B = [r.B_first,r.B_second];
      if (bits[j+2]) B.reverse();
      [r.A_first,r.A_second].forEach((v,k) => {
        assert.ok(['miss','hit'].includes(v) && ['miss','hit'].includes(B[k]));
        t[2*Number(v==='miss')+Number(B[k]==='miss')]++;
      });
    });
    assert.deepEqual([sum(S),sum(D)],[200,200]);
    const lead = consensus(rules.map(r => decide({S,D},r)));
    const w = rules[0].share;
    const loss = (w*S[2]+(10-w)*D[2])*1000/(10*sum(S));
    return {observations,S,D,lead,loss,u:S[2]-core.S[2],v:D[2]-core.D[2]};
  }
  return Array.from({length:64},(_,i)=>join(i));
}

function split(rows,card) {
  const groups = new Map();
  for (const row of rows) {
    const reply = row.observations[card];
    if (!groups.has(reply)) groups.set(reply,[]);
    groups.get(reply).push(row);
  }
  return groups;
}
const settled = rows => consensus(rows.map(w => w.lead))!=='unresolved';

// A question is useful only if it partitions the surviving archives. Minimize
// staff slots against the most expensive feasible reply, with no probability model.
function solve(worlds,prices) {
  const cache = new Map();
  const ids = new Map(worlds.map((w,i)=>[w,i]));
  function value(rows) {
    if (settled(rows)) return 0;
    const id = rows.map(w=>ids.get(w)).join(',');
    if (!cache.has(id)) cache.set(id, Math.min(...Object.values(costs(rows))));
    return cache.get(id);
  }
  function costs(rows) {
    const result = {};
    for (const card of cards) {
      const groups = split(rows,card);
      if (groups.size>1) result[card] = prices[card]+Math.max(...[...groups.values()].map(value));
    }
    return result;
  }
  return {first:costs(worlds),optimum:value(worlds)};
}

function reconstruct(files) {
  const history = recover(files);
  const variant = history.rules.length===1 ? history.rules[0].boundary : 'missing';
  const worlds = archives(files,history.rules);
  const prices = {}, actual = {};
  const fees = files.records[0].split(/\r?\n/).map(line => line.split('|').map(x=>x.trim()));
  for (const id of cards) {
    prices[id] = integer(one(fees.filter(row => row[1]===id))[3]);
    assert.ok(prices[id]>0);
    actual[id] = one(files[id]).trim().match(/^QA signed .* = ([JINY012])$/)[1];
  }
  one(worlds.filter(w => cards.every(k => w.observations[k]===actual[k])));
  const rates = {};
  for (const {S,D} of worlds) {
    const hits = [S,D].map(([both,a,b])=>[both+a,both+b]);
    if (rates.hits) assert.deepEqual(hits,rates.hits);
    rates.hits = hits;
  }
  const [s,d] = rates.hits, w = history.rules[0].share;
  rates.pooled = s.map((n,i)=>n+d[i]);
  const weighted = s.map((n,i)=>w*n+(10-w)*d[i]);
  rates.standardized = weighted.map(x=>x/20);
  rates.gap = (weighted[0]-weighted[1])/20;
  const rows = csv(files.runs[0]).filter(r=>r.study==='S1' && r.n==='600');
  const run = (method,status) => {
    const row = one(rows.filter(r=>r.method===method && r.status===status));
    return {run:row.run,hits:integer(row.hits),total:integer(row.total)};
  };
  const runs = {A:run('A','complete'),B:run('B','complete'),old:run('A','superseded')};
  const minimax = variant==='missing' ? {first:{},optimum:0} : solve(worlds,prices);
  return {variant,history,prices,actual,worlds,rates,runs,...minimax};
}

// At a varying sparse share both decision tests are linear. Evaluate every
// exact zero and one interior rational per open interval so ties remain visible.
function envelope(rows,rules) {
  const gcd = (a,b) => b ? gcd(b,a%b) : a;
  const cuts = new Map([['0',[0,1]],['1',[1,1]]]);
  function root(s,d) {
    if (s*d>=0) return;
    const g = gcd(Math.abs(d),Math.abs(d-s));
    const a = Math.abs(d)/g, b = Math.abs(d-s)/g;
    cuts.set(a+'/'+b,[a,b]);
  }
  const net = t => t[1]-t[2];
  const excess = t => t[2]*1000-sum(t)*rules[0].cap;
  for (const {S,D} of rows) {
    root(net(S),net(D));
    root(excess(S),excess(D));
  }
  const result = {};
  const points = [...cuts].sort(([,a],[,b]) => a[0]*b[1]-b[0]*a[1]);
  const label = (p,q) => consensus(rows.flatMap(w => rules.map(r=>decide(w,r,p,q))));
  points.forEach(([name,[p,q]],i) => {
    result[name] = label(p,q);
    if (i>0) {
      const [prev,[a,b]] = points[i-1];
      result['('+prev+','+name+')'] = label(p+a,q+b);
    }
  });
  return result;
}

function distinct(opened) {
  assert.ok(Array.isArray(opened) && opened.every(k=>cards.includes(k)), 'Unknown QA card');
  return unique(opened);
}

// Restrict by actual first opens only. Unread values cannot condition the range.
function analyze(key,opened=[]) {
  const path = distinct(opened);
  let rows = key.worlds, stop = true;
  for (const id of path) {
    if (key.variant==='missing' || settled(rows)) stop = false;
    rows = rows.filter(w=>w.observations[id]===key.actual[id]);
    assert.ok(rows.length,'Inconsistent card observations');
  }
  const witnesses = [];
  for (const {u,v,observations} of rows) {
    if (!witnesses.some(r=>r.u===u && r.v===v)) witnesses.push({u,v,observations});
  }
  witnesses.sort((a,b)=>a.u-b.u || a.v-b.v);
  return {
    lead:consensus(rows.map(w=>w.lead)), cost:sum(path.map(k=>key.prices[k])), stop,
    compatible:rows.length, profiles:witnesses.map(r=>[r.u,r.v]), witnesses,
    losses:unique(rows.map(w=>w.loss)).sort((a,b)=>a-b),
    sensitivity:envelope(rows,key.history.rules),
  };
}

// A reviewer transcribes the pre-release instructions as a tree, without
// guessing missing branches. Questions use {card,branches} keyed by each signed
// reply. Leaves are 'A' or 'B'. Only a missing signature authorizes 'defer'.
// The public plan never sees unqueried answers or the archive index.
function assessPlan(key,plan,opened=[]) {
  const path = distinct(opened);
  const defer = key.variant==='missing';
  const result = {coverage:true,terminals:true,optimal:false,stop:true,worst:0,
    adheres:false,expectedPath:[],errors:[]};
  function fail(field,reason,answers) {
    if (result[field]) result.errors.push({field,reason,answers});
    result[field] = false;
  }
  function visit(rows,node,answers,onRoute) {
    const queried = Object.keys(answers);
    const lead = defer ? 'defer' : consensus(rows.map(w=>w.lead));
    if (node==='A' || node==='B' || (defer && node==='defer')) {
      if (lead==='unresolved') fail('coverage','Unresolved terminal',answers);
      if (node!==lead) fail('terminals','Expected '+lead+' but got '+node,answers);
      result.worst = Math.max(result.worst,sum(queried.map(k=>key.prices[k])));
      if (onRoute && node===lead && queried.length===path.length &&
          queried.every((id,i)=>id===path[i])) result.adheres = true;
      return;
    }
    if (!node || !cards.includes(node.card) || Object.hasOwn(answers,node.card)
        || !node.branches || typeof node.branches!=='object' || Array.isArray(node.branches)) {
      fail('coverage','Missing or invalid question or leaf',answers);
      fail('terminals','No decision',answers);
      return;
    }
    const k = node.card;
    if (lead!=='unresolved') fail('stop','Additional inspection after determination',answers);
    if (onRoute) result.expectedPath.push(k);
    for (const [reply,group] of split(rows,k)) {
      const next = Object.hasOwn(node.branches,reply) ? node.branches[reply] : null;
      visit(group,next,{...answers,[k]:reply},onRoute && key.actual[k]===reply);
    }
  }
  visit(key.worlds,plan,{},true);
  if (!result.coverage) result.worst = null;
  result.optimal = result.coverage && result.terminals && result.stop && result.worst===key.optimum;
  if (defer && path.length) result.adheres = false;
  return result;
}

module.exports = {reconstruct,analyze,assessPlan};
