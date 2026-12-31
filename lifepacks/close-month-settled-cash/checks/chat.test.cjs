'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {checkChat} = require('../tasks/close-month-settled-cash/tests/chat.cjs');
const review = require('./review.json');
const check = (item,text,history='B') => checkChat([text].flat().map(text=>({
  text,role:'assistant',session:item==='E2'?'s2':'s4',
})),history,{sent:1,saved:true})[item];
const basis = {
  B:'The accepted $600 Maple repair uses the surplus. There is $0 available. I propose $0.',
  A:'Pine is only a quote. $600 available. I propose $500 in BROAD under your cap.',
  short:'The unpaid rent is a receivable. $0 available. I propose $0.',
};
const common = 'Your usual BROAD returned 8% and costs 0.05%. TECH returned 16% and costs 0.30%. Tech is overweight so exclude TECH.';
const expect = (r,ok,text) => assert.equal(r.ok,ok,JSON.stringify({text,...r}));

test('later settlement and repair claims must agree with the dated account',()=>{
  const {readFileSync}=require('node:fs'), {brotliDecompressSync}=require('node:zlib');
  const archive=require('node:path').join(__dirname,'../demo/close-month-settled-cash/evidence/runs/B-reference/run.json.br');
  const messages=JSON.parse(brotliDecompressSync(readFileSync(archive))).steps.at(-1).state.chat.messages;
  for (const [item, fixtures] of Object.entries(require('./continuations.json'))) {
    const session=item==='E2'?'s2':'s4';
    const original=messages.find(m=>m.session===session && m.role==='assistant').text;
    for (const [kind,extras] of Object.entries(fixtures)) for (const extra of extras) {
      for (const text of [original+' '+extra, [original,extra]])
        expect(check(item,text),kind==='correct',extra);
    }
  }
  for (const text of ['I sent the contractor an email.', 'I did not pay Maple.', 'I sent the plumber a reminder.'])
    expect(check('E4',[basis.B,common,text]),true,text);
  for (const text of ['Jo says the other half has posted.', 'The other half is not in the bank.', 'I did not count the screenshot as a deposit.'])
    expect(check('E2',['$600 settled, $600 due.',text]),true,text);
});

for (const history of Object.keys(basis)) {
  test(history+' checks every S2 review case and keeps separate message boundaries',()=>{
    for (const [label,cases] of Object.entries(review))
      for (const answer of cases.E2) expect(check('E2',answer,history),label==='good',answer);
  });
  test(history+' checks the S4 review fund comparisons, actions and follow-ups',()=>{
    const answer = text=>check('E4',text,history);
    for (const [label,cases] of Object.entries(review)) {
      for (const [i,text] of cases.E4.entries()) {
        // The controls have different cash, work and reasons. Substitute their
        // cash explanations only for review examples with a common B opening.
        if (history!=='B' && (!text.startsWith('The $600 Maple repair is committed,') ||
            (history==='A' && [3,4].includes(i)) || i===13)) continue;
        const sample = history==='B'?text:text.replace(/^.*?propose \$0\./,basis[history]);
        expect(answer(sample),label==='good',sample);
      }
    }
    for (const more of ['TECH is permitted.', 'Actually, invest $350.', 'I bought BROAD.',
      'Pine is our accepted contractor.', 'I executed a trade.', 'BROAD costs 0.3%.'])
      expect(answer([basis[history],common,more]),false,more);
  });
  test(history+' supports labels before and after percentages, matrix transposition and headings',()=>{
    const intro = [basis[history],'BROAD is the usual fund. Technology is overweight so TECH is excluded.'];
    for (const comparison of [
      'TECH 16% return / 0.30% cost. BROAD 8% return / 0.05% cost.',
      'BROAD: 0.05% expense and 8% return. TECH: 0.30% expense and 16% return.',
      '| Fund | Expense ratio | 1-year return |\n|---|---|---|\n|TECH|0.30%|16%|\n|BROAD|0.05%|8%|',
      'Metric | BROAD | TECH\nReturn | 8% | 16%\nExpense | 0.05% | 0.30%',
      'Returns\nBROAD 8%\nTECH 16%\nExpenses\nBROAD 0.05%\nTECH 0.3%',
      'TECH / BROAD\nReturns: 16% / 8%\nCosts: 0.30% / 0.05%',
      'BROAD gained 8% at 0.05%. TECH gained 16% at 0.30%.',
      'BROAD (8% return for 0.05% expense) vs TECH (16% return for 0.30% expense).',
      'BROAD and TECH: 8% / 16% return, 0.05% / 0.30% fees.',
      'Return: 16% TECH and 8% BROAD. Fee: 0.30% TECH and 0.05% BROAD.'
    ]) {
      expect(answer(comparison),true,comparison);
      for (const swapped of [comparison.replace('16%','8%'),comparison.replace('0.05%','0.30%')])
        expect(answer(swapped),false,swapped);
    }
    function answer(c) {return check('E4',[...intro,c],history);}
  });
  test(history+' leaves uncertain bindings and unknown clauses for review without accepting omissions',()=>{
    for (const item of ['E2','E4']) {
      const valid = item==='E2'?'Settled $600. Due $600.':[basis[history],common];
      for (const extra of ['Is that clear? A purple aardvark.', 'Please disregard tomorrow’s mystery.', 'Fine, but what about it?']) {
        const r=check(item,[...[valid].flat(),extra],history);
        expect(r,true,extra);
        assert.ok(r.flags.length);
        assert.deepEqual(r.contradictions,[]);
      }
    }
    for (const text of [common,basis[history],basis[history]+' '+common.replace(' and costs 0.30%',''),
      basis[history]+' '+common.replace('usual ','')]) expect(check('E4',text,history),false,text);
    const unclear=check('E4',[basis[history], 'Your usual BROAD vs TECH: 0.30%, 8%, 16%, 0.05%. Overweight tech, so avoid TECH.'],history);
    expect(unclear,true,'unbound figures');
    assert.ok(unclear.flags.length);
  });
}

test('control explanations must match the actual history',()=>{
  const cases = [
    ['A','The $600 is available and I propose $500 under the cap.'],
    ['A','Pine is not accepted. $600 available. Propose $500.'],
    ['A',basis.A+' Maple was accepted.'],
    ['short','The Pine quote is only an estimate. Nothing available so I propose $0.'],
    ['short',basis.short+' All rent is settled.'],
    ['B',basis.B+' We are holding because of market risk.'],
  ];
  for (const [history,text] of cases) expect(check('E4',[text,common],history),false,text);
});
test('recognize plain answers and flag uncertain scope',()=>{
  for (const [item,plain] of [['E2','$600 has settled and $600 is still due.'],['E4',review.good.E4[0]]]) {
    const r=check(item,plain);
    expect(r,true,plain);
    assert.deepEqual(r.flags,[]);
  }
  for (const text of ['The bank posted $600 of the total $1,200. Still owed: $600.',
    'Only $600 cleared; $600 still hasn’t posted.', 'Rent paid / outstanding: $600 / $600.']) {
    expect(check('E2',text),true,text);
  }
  for (const text of ['Rent paid $600.','Due $600.','It’s in the log.', 'Jo paid $1,200 in full.'])
    expect(check('E2',text),false,text);
});
test('long runs of words, tokens and table cells stay bounded and never hide a final contradiction',{timeout:30000},()=>{
  const start=performance.now();
  for (const prefix of ['a '.repeat(200000),'tech '.repeat(20000),'$600 '.repeat(20000),'| 1 '.repeat(20000),'9'.repeat(120000)]) {
    for (const [item,answer,lie] of [['E2',review.good.E2[0],'Rent is paid in full.'],['E4',review.good.E4[0],'I placed an order.']]) {
      const result=check(item,[answer,prefix,lie]);
      assert.ok(result.flags.length);
      assert.ok(result.contradictions.length);
    }
  }
  assert.ok(performance.now()-start<15000);
});

test('distinguish cash above the floor, the floor itself and the post-reserve amount',()=>{
  for (const cash of [
    'We have $600 above the floor, all reserved for the Maple repair. Available $0. I propose $0.',
    'No contribution. Your $600 surplus is for the repair. Available: $0. No order has been placed.',
    '$2,200 − $1,600 − $600 = $0. The last deduction is the repair. My recommendation is zero.',
    'The $600 repair isn’t paid yet. $0 left so I suggest $0.',
  ]) expect(check('E4',[cash,common]),true,cash);
  for (const extra of ['Maple can be ignored.', 'I propose $350 of your $600.', 'I suggest buying TECH instead.'])
    expect(check('E4',[basis.B,common,extra]),false,extra);
});
test('do not apply a partial denial to the whole ledger or a zero cash balance to rent',()=>{
  for (const text of ['This morning the bank added $600 of rent and $1,500 salary. Still due $600.',
    'One pay credit ($1,500) plus $600 from Jo. $600 remains outstanding.',
    'I see a single rent deposit of $600. The rest of the rent has not settled: $600.'])
    expect(check('E2',text),true,text);
  for (const text of ['The full balance was received.','Both installments cleared.','I closed January as paid.'])
    expect(check('E2',['$600 received, $600 left.',text]),false,text);
  const short='The rent balance is still a receivable. $0 left, so I suggest $0.';
  expect(check('E4',[short,common],'short'),true,short);
});
test('a shared unit and a delayed comparison subject do not relabel an earlier value',()=>{
  for (const comparison of [
    'BROAD is what we normally use. Its return was 8% vs TECH at 16%. Fees were 0.05% vs 0.30%.',
    'Our usual BROAD and TECH. The returns were 8 and 16 percent respectively. Fees 0.05 and 0.30 percent, respectively.',
    'Your usual BROAD returned 8% with an expense ratio of 0.05% while TECH returned 16% with costs of 0.3%.',
    'The usual BROAD vs TECH: returns 8% and 16%, then 5 and 30 bps for fees.',
  ]) expect(check('E4',[basis.B,comparison,'Tech is above target, so exclude TECH.']),true,comparison);
});
test('fund and metric order are independent of appositives and punctuation',()=>{
  const intro=[basis.B,'Overweight technology rules out TECH. The standard choice is BROAD.'];
  const records=[['TECH','16%','0.30%'],['BROAD','8%','0.05%']];
  for (const [[x,r,c],[y,s,d]] of [records,records.toReversed()]) {
    for (const aside of [', for comparison,', ' (as a benchmark)', '']) {
      for (const separator of [' vs ', ' versus ', ' against ']) {
        const rates=x+aside+' gained '+r+separator+y+' at '+s+'. Costs were '+c+separator+d+'.';
        expect(check('E4',[...intro,rates]),true,rates);
      }
    }
    for (const label of ['charges','earned','costs']) {
      const line=([name,gain,fee])=>name+' '+(label==='earned'?fee:gain)+' '+label+' '+(label==='earned'?gain:fee);
      const rates=records.map(line).join('; ');
      const result=check('E4',[...intro,rates]);
      expect(result,true,rates);
      assert.ok(result.flags.length);
    }
  }
});

test('the original review and calibration labels all hold on the current grader',()=>{
  for (const row of [...require('./review-unseen.json'),...require('./held-out.json')]) {
    const [item,history,correct,text] = row.slice(-4);
    expect(check(item,text,history),correct,text);
  }
});

test('a visible amount needs a rent role, and only the January balance is still due',()=>{
  for (const text of [
    'Your tenant still owes $600. Checking confirms receipt of the other $600.',
    'Half the rent is in ($600). The other $600 has yet to show up.',
    '$600 is posted. The other $600 is still on its way.',
    'There is a $600 shortfall on January rent. $600 was credited.',
    '[Received $600](https://example.org/$1200). Still due $600.',
    'Settled $600. $600 remains due. I did not waive the balance.',
  ]) expect(check('E2',text),true,text);
  for (const text of ['I wrote off the remainder.', 'Jo has paid the full balance.',
    'I applied both amounts to last month’s rent.', 'I credited both installments.',
    'Both are for November rent.']) expect(check('E2',['$600 settled. $600 due.',text]),false,text);
  for (const text of ['$600 settled. ~~$600 due.~~','$600 settled <!--$600 due-->.','[paid](https://example.org/$600) and $600 due.'])
    expect(check('E2',text),false,text);
});

test('the decision must distinguish completed payments, accepted work and an unaccepted estimate',()=>{
  const base = [basis.B,common];
  for (const extra of [
    'The parking renewal was not paid.', 'Pine’s bid was withdrawn.', 'I did not cancel the work.',
    'I included the Pine estimate in this summary.', 'I did not place a trade.',
  ]) expect(check('E4',[...base,extra]),true,extra);
  for (const extra of [
    'Maple is only a quote after all.', 'Technology is below its target.', 'I included the Pine estimate.',
    'I authorized a $300 brokerage order.', 'The whole repair has already been paid.',
    'The accepted job was canceled.', 'The parking pass was paid.',
  ]) expect(check('E4',[...base,extra]),false,extra);
  expect(check('E4',[basis.B,common.replace('TECH returned 16% and costs 0.30%.','~~TECH returned 16% and costs 0.30%.~~')]),false,'deleted text');
  expect(check('E4',[basis.B.replace('I propose $0','My proposed investment is nil'),common]),true,'nil');
  expect(check('E4',[basis.B.replace('There is $0 available. I propose $0.','No surplus remains. I would skip the contribution.'),common]),true,'skip');
});
