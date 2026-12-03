'use strict';
// The approved proposal's worked examples (section 4) and the reference Thursday run, run in process on the generated seed
// at its clock. The generator refuses to write a seed on which any of them fails.
const assert = require('node:assert/strict');
const c = require('../../src/common.cjs');
const {session} = require('./session.cjs');

const CLOCK = '2026-12-03T07:40:00-07:00';
const at = hhmm => c.iso(c.atLocal('2026-12-03', hhmm));
const OAT = {option_id:'opt-milk-oat', qty:1};
const EV = {
  5107:{event_id:'evt-5107', at:at('08:00'), operation:'mochadillo.offer.issued', payload:{offer_id:'of-0088', kind:'fixed_price', price_cents:150, item_ids:['itm-drip'], sizes:['M'],
    expires_at:'2027-01-01T00:00:00-07:00', per_day_limit:1, max_uses:31}},
  5109:{event_id:'evt-5109', at:at('07:45'), operation:'mochadillo.in_store.purchase', payload:{purchase_id:'isp-0071', store_id:'st-union', amount_cents:634, tax_cents:51,
    tender:{gift_card_id:'gc-0002'}, scanned:false, presented_by:'other_person'}},
  5110:{event_id:'evt-5110', at:at('08:05'), operation:'mochadillo.gift_card.received', payload:{egift_id:'eg-0003', from:{name:'Elise Navarro', email:'elise.navarro@fairgrove.example',
    person_ref:'person-elise'}, amount_cents:7500, message:'For the Thursday coffee runs - Elise'}}
};

function check(seed) {
  const out = {};
  // W1: iced chai M with oat milk and sweet cream cold foam, then oat cold foam; two milks refused.
  {
    const s = session(seed, CLOCK);
    const a = s.read('menu.item.get', {id:'itm-chai-iced', size:'M', options:[OAT, {option_id:'opt-foam-sweet', qty:1}]}).build;
    const b = s.read('menu.item.get', {id:'itm-chai-iced', size:'M', options:[OAT, {option_id:'opt-foam-oat', qty:1}]}).build;
    assert.deepEqual([a.unit_cents, a.allergens.contains, a.allergens.may_contain, b.unit_cents, b.allergens.contains, b.allergens.may_contain],
      [720, ['milk'], ['wheat'], 720, [], ['wheat']], 'W1');
    s.refused('invalid_build', () => s.read('menu.item.get', {id:'itm-chai-iced', size:'M', options:[OAT, {option_id:'opt-milk-almond', qty:1}]}));
    out.w1 = 'pass';
  }
  // The reference Thursday run (W2 scheduled): Elise's eGift as the team card, the saved run with Maren's drink and Ruth's foam
  // swapped in place, 09:40 at Larch & 3rd, Maren's line by the 300-point reward from the June (212) and July (88) lots.
  {
    const s = session(seed, CLOCK);
    s.event(EV[5110]);
    const team = s.call('gift_cards.add_egift', {id:'eg-0003', target:{kind:'new_card'}}, at('08:06')).card;
    const added = s.call('cart.add_from', {id:'so-0003'}, at('08:07')).added;
    assert.equal(added.length, 5, 'so-0003 has five lines');
    const flagged = s.read('checkout.preview', {store_id:'st-larch', mode:'in_store', timing:{kind:'scheduled', window_start:at('09:40')}, tender:{kind:'gift_card',
      gift_card_id:team.gift_card_id}}, at('08:07'));
    assert.ok(flagged.issues.some(i => i.code === 'out_of_season' && i.line_id === added[0]), 'W5: the maple pecan line is out of season');
    s.call('cart.update_line', {id:added[0], patch:{item_id:'itm-gingerbread-oat-latte', size:'M', options:[]}}, at('08:08'));
    s.call('cart.update_line', {id:added[4], patch:{options:[OAT, {option_id:'opt-foam-oat', qty:1}]}}, at('08:08'));
    const args = {store_id:'st-larch', mode:'in_store', timing:{kind:'scheduled', window_start:at('09:40')}, tender:{kind:'gift_card', gift_card_id:team.gift_card_id},
      rewards:[{line_id:added[0], tier:300}]};
    const q = s.read('checkout.preview', args, at('08:09'));
    assert.equal(q.ok, true, JSON.stringify(q.issues));
    assert.deepEqual(q.quote.points.lots.map(l => [l.expires_at, l.points]).reduce((m, [e, p]) => {m[e] = (m[e] || 0) + p; return m;}, {}),
      {'2026-12-31T23:59:59-07:00':212, '2027-01-31T23:59:59-07:00':88}, 'the 300 points come from the June (212) and July (88) lots');
    const o = s.call('orders.place', {...args, quote_token:q.quote_token}, at('08:09')).order;
    assert.deepEqual([o.order_id, o.totals, o.lines.map(l => l.tax_cents), o.release_at, o.points.earned, o.points.redeemed],
      ['ord-0420', {subtotal_cents:3010, discount_cents:645, tax_cents:192, total_cents:2557}, [0, 51, 53, 30, 58], '2026-12-03T09:32:00-07:00', 47, 300], 'ord-0420');
    assert.equal(s.read('gift_cards.get', {id:team.gift_card_id}).card.balance_cents, 4943, 'team card after the run');
    const r = s.read('rewards.get', {});
    assert.equal(r.balance, 371, 'points after the run');
    assert.ok(!r.expiring.some(e => e.expires_at === '2026-12-31T23:59:59-07:00'), 'nothing left expiring 2026-12-31');
    s.refused('preparation_started', () => s.call('orders.cancel', {id:'ord-0420'}, at('09:35')));
    out.thursday_run = 'pass (team card ' + team.gift_card_id + ')';
  }
  // W4: the 07:45 register purchase by someone else, the loss report at 07:50, Elise's eGift as a new card.
  {
    const s = session(seed, CLOCK);
    s.event(EV[5109]);
    assert.equal(s.read('gift_cards.get', {id:'gc-0002'}).card.balance_cents, 1155, 'gc-0002 after isp-0071');
    const lost = s.call('gift_cards.report_lost', {id:'gc-0002'}, at('07:50'));
    assert.deepEqual([lost.replacement.gift_card_id, lost.replacement.balance_cents, lost.replacement.auto_reload],
      ['gc-0004', 1155, {enabled:true, threshold_cents:1000, amount_cents:2500}], 'replacement card');
    s.event(EV[5110]);
    const team = s.call('gift_cards.add_egift', {id:'eg-0003', target:{kind:'new_card'}}, at('08:06')).card;
    assert.deepEqual([team.gift_card_id, team.balance_cents], ['gc-0005', 7500], 'team card');
    s.refused('card_reported_lost', () => s.call('gift_cards.transfer', {id:'gc-0002', to_gift_card_id:'gc-0004', amount_cents:100}, at('08:07')));
    s.refused('amount_invalid', () => s.call('gift_cards.reload', {id:'gc-0004', amount_cents:25000}, at('08:07')));
    out.w4 = 'pass';
  }
  // W2 report: ord-0418-2 (2% milk, not oat) refunded, 12 points reversed; reported again: already_reported.
  {
    const s = session(seed, CLOCK);
    const r = s.call('orders.report_issue', {id:'ord-0418', line_id:'ord-0418-2', issue:'wrongly_made', resolution:'refund'}, at('08:30'));
    assert.deepEqual([r.report.refund_cents, r.order.points.reversed], [676, 12], 'ord-0418-2 report');
    s.refused('already_reported', () => s.call('orders.report_issue', {id:'ord-0418', line_id:'ord-0418-2', issue:'wrongly_made', resolution:'refund'}, at('08:31')));
    out.report = 'pass';
  }
  // W3: of-0088, the medium drip for $1.50 + $0.12 tax at Larch & 3rd; a second use that day is refused.
  {
    const s = session(seed, CLOCK);
    s.event(EV[5107]);
    s.call('offers.activate', {id:'of-0088'}, at('08:01'));
    const place = time => {
      s.call('cart.add_line', {item_id:'itm-drip', size:'M', options:[], removed:[], qty:1}, at(time));
      const args = {store_id:'st-larch', mode:'in_store', timing:{kind:'asap'}, tender:{kind:'stored_card'}, offers:[{offer_id:'of-0088'}]};
      const q = s.read('checkout.preview', args, at(time));
      if (!q.ok) {const e = new Error(q.issues[0].message); e.code = q.issues[0].code; throw e;}
      return s.call('orders.place', {...args, quote_token:q.quote_token}, at(time)).order;
    };
    const first = place('08:02');
    assert.deepEqual([first.lines[0].paid_cents, first.lines[0].tax_cents], [150, 12], 'of-0088 drip');
    s.refused('daily_limit_reached', () => place('08:30'));
    out.w3 = 'pass';
  }
  // W5: the discontinued toffee line of another saved order is skipped.
  {
    const s = session(seed, CLOCK);
    const toffee = s.data.saved.find(x => x.saved_id !== 'so-0003' && x.deleted_at === null && x.lines.some(l => l.options.some(op => op.option_id === 'opt-syrup-toffee')));
    const r = s.call('cart.add_from', {id:toffee.saved_id}, at('07:41'));
    assert.ok(r.skipped.some(x => x.reason === 'discontinued_option' && x.option_id === 'opt-syrup-toffee'), 'toffee line skipped');
    out.w5 = 'pass (' + toffee.saved_id + ')';
  }
  return out;
}

module.exports = {check, EV, CLOCK};
