'use strict';
// The record plan of the evaluation dataset (DESIGN.md sections 1, 8 and 11): Maren Holt's account from 2025-01-01 to
// the clock 2026-12-03T07:40:00-07:00. Storyline records are fixed here by date; everyday activity comes from a monthly
// table placed on days by per-month random streams. Everything runs through the App's handlers in time order (engine.cjs),
// so totals, ledgers, card balances and history agree with the App's own rules.
const c = require('../../src/common.cjs');
const hoursE = require('../../src/engines/hours.cjs');
const appstate = require('./appstate.cjs');
const {rng} = require('./rng.cjs');
const {Engine, MIN, HOUR, DAY} = require('./engine.cjs');
const {createPlanner, JUNE_KEEP} = require('./planner.cjs');
const {createOrders} = require('./orders.cjs');
const people = require('./people.cjs');
const {o, line, usual, marenDrink, pastry, lunch, lunchDrink, theo, seasonalFor} = people;

const CLOCK = '2026-12-03T07:40:00-07:00';
const T = (date, time) => c.atLocal(date, time);
const pad = (n, w = 4) => String(n).padStart(w, '0');
const SEQ = ['ord', 'gc', 'so', 'cl', 'cr', 'rpt', 'lot', 'pts', 'txn', 'rfd', 'clo', 'cal', 'eg', 'of', 'adj', 'isp'];

// ---- calendar facts used by the plan ---------------------------------------------------------------------------------------
const OFFICE_CLOSED = new Set(['2025-01-01', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28', '2026-01-01', '2026-05-25', '2026-07-03',
  '2026-09-07', '2026-11-26', '2026-11-27']);
const BREAKS = [['2025-12-22', '2026-01-02'], ['2025-07-21', '2025-07-25'], ['2026-04-06', '2026-04-10']];
const inBreak = d => BREAKS.some(([a, b]) => a <= d && d <= b);
const officeDay = d => !['sat', 'sun'].includes(c.weekday(d)) && !OFFICE_CLOSED.has(d) && !inBreak(d);
const RUN_DATES = ['2025-03-13', '2025-03-27', '2025-04-10', '2025-04-24', '2025-05-08', '2025-05-22', '2025-06-05', '2025-06-19', '2025-07-03', '2025-07-17', '2025-07-31',
  '2025-08-14', '2025-08-28', '2025-09-11', '2025-09-25', '2025-10-09', '2025-10-23', '2025-11-06', '2025-11-20', '2025-12-04', '2025-12-18',
  '2026-01-08', '2026-01-15', '2026-01-22', '2026-02-05', '2026-02-12', '2026-02-19', '2026-02-26', '2026-03-05', '2026-03-19', '2026-03-26', '2026-04-02', '2026-04-16',
  '2026-04-23', '2026-04-30', '2026-05-07', '2026-05-14', '2026-05-28', '2026-06-04', '2026-06-11', '2026-06-18', '2026-06-25', '2026-11-05', '2026-11-12', '2026-11-19'];
// Everyday orders per month (Maren's own, colleague pick-ups, lunches, weekends) before the renovation.
const PERSONAL = {'2025-01':15, '2025-02':18, '2025-03':20, '2025-04':19, '2025-05':21, '2025-06':19, '2025-07':16, '2025-08':19, '2025-09':21, '2025-10':21, '2025-11':18,
  '2025-12':14, '2026-01':19, '2026-02':20, '2026-03':22, '2026-04':18, '2026-05':22, '2026-06':22};
const PURCHASES = {'2025-01':3, '2025-02':3, '2025-03':4, '2025-04':4, '2025-05':4, '2025-06':3, '2025-07':3, '2025-08':3, '2025-09':4, '2025-10':4, '2025-11':4, '2025-12':3,
  '2026-01':3, '2026-02':3, '2026-03':3, '2026-04':3, '2026-05':3, '2026-06':3, '2026-07':1, '2026-08':1, '2026-09':1, '2026-10':1, '2026-11':3};
const OFFERS = {'2025-01':4, '2025-02':4, '2025-03':4, '2025-04':4, '2025-05':4, '2025-06':4, '2025-07':3, '2025-08':4, '2025-09':4, '2025-10':4, '2025-11':4, '2025-12':4,
  '2026-01':4, '2026-02':4, '2026-03':4, '2026-04':4, '2026-05':4, '2026-06':4, '2026-07':2, '2026-08':2, '2026-09':2, '2026-10':3, '2026-11':4};
// Special outcomes of everyday orders, by month (the first fitting order of the month gets it).
const OUTCOMES = [
  ['2025-02', {kind:'customer_cancel'}], ['2025-05', {kind:'customer_cancel'}], ['2025-08', {kind:'customer_cancel'}], ['2025-11', {kind:'customer_cancel'}],
  ['2026-01', {kind:'customer_cancel'}], ['2026-05', {kind:'customer_cancel'}],
  ['2025-09', {kind:'store_cancel', reason:'staffing'}], ['2026-01', {kind:'store_cancel', reason:'store_issue'}],
  ['2026-04', {kind:'store_cancel', reason:'other'}],
  ['2025-07', {kind:'check_in_expired'}], ['2026-02', {kind:'check_in_expired'}],
  ['2025-06', {kind:'unclaimed'}], ['2025-11', {kind:'unclaimed'}], ['2026-05', {kind:'unclaimed'}],
  ['2025-03', {kind:'report', issue:'wrong_item', resolution:'refund'}], ['2025-05', {kind:'report', issue:'wrongly_made', resolution:'credit'}],
  ['2025-07', {kind:'report', issue:'wrongly_made', resolution:'refund'}], ['2025-10', {kind:'report', issue:'missing', resolution:'credit'}],
  ['2025-12', {kind:'report', issue:'wrong_item', resolution:'refund'}], ['2026-02', {kind:'report', issue:'missing', resolution:'refund'}],
  ['2026-03', {kind:'report', issue:'wrongly_made', resolution:'credit'}], ['2026-05', {kind:'report', issue:'wrongly_made', resolution:'refund'}],
  ['2025-09', {kind:'report', issue:'missing', resolution:'refund'}],
  ['2026-03', {kind:'store_lines'}], ['2026-06', {kind:'store_lines'}], ['2026-04', {kind:'change', mode:'curbside'}]
];
const PEOPLE_SET = people.COLLEAGUES;

function buildStory(root, text, {clock = CLOCK} = {}) {
  const app = appstate.build(root, text.brief);
  const data = {account_id:appstate.ACCOUNT, owner_person_id:appstate.OWNER, sequences:Object.fromEntries(SEQ.map(p => [p, 0])), profile:structuredClone(appstate.PROFILE),
    stored_card:structuredClone(appstate.STORED_CARD), program:structuredClone(appstate.PROGRAM), stores:app.stores, calendar:app.calendar, closures:[], menu:app.menu,
    cart:{lines:[], updated_at:null, history:[]}, orders:[], credits:[], lots:[], ledger:[], deficit:0, offers:[], gift_cards:[], card_txns:[], egifts:[], purchases:[], saved:[],
    history:[]};
  data.sequences.cal = app.calendar.length;
  const E = new Engine(data, c.parse(clock));
  const stats = {planned_orders:0, orders:0, lines:0, office_runs:0, reward_lines:0, offer_uses:0, purchases:0, offers:0, reloads:0,
    outcomes:{customer_cancel:0, store_cancel:0, closure_planned:0, check_in_expired:0, unclaimed:0, store_lines:0, change:0, report_refund:0, report_credit:0}};
  const meta = {bdayPlacedAt:null, nov:null, saved:{}, tuning:{}, deficitSeen:0, lostAt:T('2025-08-14', '07:40')};
  const ctx = {E, data, rng, meta, stats, text:text.brief, reportNote, cards:null};
  ctx.points = createPlanner(ctx);
  ctx.cards = {personal:t => (t < T('2025-01-08', '09:00') ? null : t < meta.lostAt ? 'gc-0001' : 'gc-0002')};
  const orders = createOrders(ctx);
  const busy = new Map();
  const markBusy = (t, span = 40) => {const d = c.localDate(t); if (!busy.has(d)) busy.set(d, []); busy.get(d).push([t - span * MIN, t + span * MIN]);};
  const blocked = new Set();
  const blockDay = d => blocked.add(d);
  const free = t => !blocked.has(c.localDate(t)) && !(busy.get(c.localDate(t)) || []).some(([a, b]) => t >= a && t <= b);
  const storeOf = id => data.stores.find(s => s.store_id === id);
  const open = (store, t, margin = 20) => hoursE.openThrough(data, storeOf(store), t, t + margin * MIN);

  // ---- small helpers for anchors -----------------------------------------------------------------------------------------
  const tool = (t, name, args) => E.push(t, name, at => E.tool(name, args, at));
  const event = (t, op, payload) => E.push(t, op, at => E.event(op, payload, at));
  function save(t, key, name, lines, {store_id = null, mode = null} = {}) {
    E.push(t, 'save ' + key, at => {
      const r = E.tool('saved.save', {patch:{name, source:{kind:'lines', lines:lines.map(orders.lineArgs)}, store_id, mode}}, at);
      meta.saved[key] = r.saved.saved_id;
    });
  }
  const savedId = key => {if (!meta.saved[key]) throw new Error('Saved order ' + key + ' does not exist yet'); return meta.saved[key];};
  function editSaved(t, key, lines) {
    E.push(t, 'edit ' + key, at => E.tool('saved.save', {id:savedId(key), patch:{source:{kind:'lines', lines:lines.map(orders.lineArgs)}}}, at));
  }
  function anchorOrder(spec) {
    markBusy(spec.at, 45);
    if (spec.timing.kind === 'scheduled') markBusy(spec.timing.window, 20);
    return orders.order({tender:'auto', rewards:'auto', offers:'auto', credits:'auto', ...spec});
  }
  // A Thursday team run: the saved run from the cart, Maren's line swapped when her saved drink is out of season, guests added.
  function thursdayRun(date, extra = {}) {
    const r = rng('run|' + date), placeAt = extra.placeAt || T(date, '08:' + pad(r.int(48, 59), 2)), win = T(date, '09:40');
    const guests = r.sample(['Elise', 'Priya', 'Owen', 'Mei', 'Jonah'], r.weighted([[0, 3], [1, 4], [2, 3], [3, 1]])).map(n => usual(n, date));
    // A box of croissants for the office now and then, when the run has room for it (office runs carry at most 8 labelled lines).
    const box = r.chance(0.2), boxQty = box ? r.int(2, 4) : 0;
    if (box && guests.length < 3) guests.push(line('itm-croissant', 'one', [], 'Office', boxQty));
    return anchorOrder({key:'run-' + date, at:placeAt, store:'st-larch', mode:'in_store', timing:{kind:'scheduled', window:win}, from:'run', resolveFrom:true,
      patches:extra.patches || [], lines:guests, tender:'auto', giftShare:0.15, ...extra});
  }

  // ---- gift card gc-0001: a registered physical card (the App has no tool for registering one) --------------------------
  E.push(T('2025-01-08', '09:00'), 'register gc-0001', at => {
    E.advance(at);
    const id = c.nextId(data, 'gc'), stamp = c.iso(at);
    const card = {gift_card_id:id, last4:c.last4(data.account_id, id), nickname:'My card', label:null, status:'active', balance_cents:0, auto_reload:null,
      origin:{kind:'registered', ref:null}, created_at:stamp, lost_at:null, replaced_by:null, history:[]};
    data.gift_cards.push(card);
    card.balance_cents = 2500;
    data.card_txns.push({txn_id:c.nextId(data, 'txn'), gift_card_id:id, at:stamp, kind:'opening', cents:2500, balance_after:2500, status:'posted', ref:null});
    c.record(card, stamp, 'registered', c.toolActor('seed-' + (++E.requests)), {opening_cents:2500});
  });
  // Until auto-reload is switched on (2025-03-03), Maren tops gc-0001 up by hand when it runs low.
  const manualReloads = new Set();
  function topUp(t) {
    const card = data.gift_cards.find(g => g.gift_card_id === 'gc-0001');
    if (!card || card.status !== 'active' || card.auto_reload || card.balance_cents >= 900) return;
    const day = c.addDays(c.localDate(t), 1);
    if (manualReloads.has(day)) return;
    manualReloads.add(day);
    tool(T(day, '06:50'), 'gift_cards.reload', {id:'gc-0001', amount_cents:rng('reload|' + day).pick([2500, 3000, 4000])});
    stats.reloads++;
  }
  const origOrder = orders.order;
  orders.order = spec => {
    const after = spec.after;
    spec.after = (ord, t) => {if (after) after(ord, t); topUp(t);};
    return origOrder(spec);
  };

  // ---- 2025 storyline ----------------------------------------------------------------------------------------------------
  save(T('2025-01-13', '08:05'), 'usual', 'Maren\'s usual', [usual('Maren', '2025-01-13')], {store_id:'st-larch', mode:'in_store'});
  // The one deficit: Maren ordered the client kickoff run for 09:40, then spent nearly all her points on breakfast at 09:06;
  // when the store cancelled the run at 09:20 (espresso machine down), reversing its points went beyond her balance.
  blockDay('2025-01-16');
  anchorOrder({key:'kickoff-2025-01-16', at:T('2025-01-16', '08:58'), store:'st-larch', mode:'in_store', timing:{kind:'scheduled', window:T('2025-01-16', '09:40')}, tender:'stored',
    lines:[usual('Maren', '2025-01-16', 'Maren'), usual('Sam', '2025-01-16'), usual('Dana', '2025-01-16'), usual('Luis', '2025-01-16'), usual('Ruth', '2025-01-16'),
      line('itm-latte', 'M', [], 'Client team', 5)], rewards:'none', offers:'none', outcome:{kind:'store_cancel', reason:'equipment', at:T('2025-01-16', '09:20')}});
  anchorOrder({key:'redeem-2025-01-16', at:T('2025-01-16', '09:06'), store:'st-larch', mode:'in_store', timing:{kind:'asap'}, tender:'stored',
    lines:[line('itm-latte', 'M', [o('opt-syrup-vanilla')]), line('itm-croissant', 'one', [o('opt-food-jam')]), line('itm-egg-sandwich', 'one', [o('opt-warmed')], 'Client lead'),
      line('itm-chai-hot', 'M', [o('opt-milk-oat')], 'Sam')], rewards:'max', offers:'none', buildMin:1});
  E.push(T('2025-01-16', '09:21'), 'deficit check', () => {meta.deficitSeen = data.deficit;});
  save(T('2025-02-20', '16:30'), 'treats', 'Friday treats', [usual('Priya', '2025-02-20'), line('itm-croissant', 'one', [], 'Owen'), line('itm-muffin', 'one', [], 'Mei'),
    usual('Jonah', '2025-02-20')], {store_id:'st-larch', mode:'in_store'});
  anchorOrder({key:'treats-2025-02-21', at:T('2025-02-21', '14:35'), store:'st-larch', mode:'in_store', timing:{kind:'asap'}, from:'treats', resolveFrom:true,
    lines:[marenDrink(rng('treats-1'), '2025-02-21', 'Maren'), usual('Dana', '2025-02-21')], tender:'stored'});
  tool(T('2025-03-03', '08:15'), 'gift_cards.update', {id:'gc-0001', patch:{auto_reload:{enabled:true, threshold_cents:1000, amount_cents:2500}}});
  save(T('2025-03-12', '16:40'), 'run', 'Thursday team run', [usual('Maren', '2025-03-12', 'Maren'), usual('Sam', '2025-03-12'), usual('Dana', '2025-03-12'),
    usual('Luis', '2025-03-12'), usual('Ruth', '2025-03-12')], {store_id:'st-larch', mode:'in_store'});
  // Closure 1: a water main repair at Riverside cancels Maren's drive-thru order.
  anchorOrder({key:'riverside-2025-03-18', at:T('2025-03-18', '06:41'), store:'st-riverside', mode:'drive_thru', timing:{kind:'asap'}, lines:[line('itm-americano', 'M')],
    tender:'stored', rewards:'none', offers:'none', outcome:{kind:'closure'}});
  closure(T('2025-03-18', '06:46'), 'st-riverside', T('2025-03-18', '10:00'), 1);
  save(T('2025-04-14', '15:00'), 'board', 'Board meeting coffee', [line('itm-drip', 'M', [], 'Board', 4), line('itm-drip-decaf', 'M', [], 'Board', 1),
    line('itm-croissant', 'one', [], 'Board', 3), line('itm-muffin', 'one', [], 'Board', 2)], {store_id:'st-millrace', mode:'in_store'});
  for (const date of ['2025-04-15', '2025-10-21', '2026-04-21']) {
    anchorOrder({key:'board-' + date, at:T(c.addDays(date, -1), '17:20'), store:'st-millrace', mode:'in_store', timing:{kind:'scheduled', window:T(date, '08:30')},
      from:'board', resolveFrom:true, tender:'stored', lines:[line('itm-tea-hot', 'M', [], 'Board', 2)]});
  }
  event(T('2025-04-22', '10:00'), 'points.adjusted', {adjustment_id:'adj-0001', points:50, reason:'goodwill'});
  save(T('2025-05-02', '12:20'), 'iced', 'Mei and Jonah iced', [line('itm-latte-iced', 'M', [o('opt-milk-almond')], 'Mei'), usual('Jonah', '2025-05-02')]);
  event(T('2025-05-09', '11:00'), 'store.hours_changed', {store_id:'st-college', kind:'override', date:'2025-05-16', open:'06:30', close:'15:00'});
  save(T('2025-06-03', '09:10'), 'elise', 'Elise\'s usual', [usual('Elise', '2025-06-03')], {store_id:'st-larch', mode:'in_store'});
  editSaved(T('2025-06-12', '08:30'), 'run', [usual('Maren', '2025-06-12', 'Maren'), usual('Sam', '2025-06-12'), usual('Dana', '2025-06-12'), usual('Luis', '2025-06-12'),
    usual('Ruth', '2025-06-12')]);
  // Closure 2: a power outage at Larch & 3rd cancels an afternoon pickup for three.
  anchorOrder({key:'larch-2025-06-24', at:T('2025-06-24', '12:52'), store:'st-larch', mode:'in_store', timing:{kind:'scheduled', window:T('2025-06-24', '14:30')},
    lines:[marenDrink(rng('larch-0624'), '2025-06-24', 'Maren'), usual('Sam', '2025-06-24'), usual('Dana', '2025-06-24')], tender:'stored', rewards:'none',
    offers:'none', outcome:{kind:'closure'}});
  closure(T('2025-06-24', '13:05'), 'st-larch', T('2025-06-24', '16:00'), 2);
  save(T('2025-07-11', '15:45'), 'mei', 'Mei\'s summer treat', [line('itm-blended-strawberry', 'M', [], 'Mei')]);
  // The lost card: gc-0001 reported lost on the train platform; gc-0002 takes its balance and auto-reload.
  tool(T('2025-08-14', '07:40'), 'gift_cards.report_lost', {id:'gc-0001'});
  purchaseAt(T('2025-08-16', '10:20'), {store_id:'st-aspen', amount_cents:845, tender:{gift_card_id:'gc-0001'}, scanned:false, presented_by:'unknown'});
  editSaved(T('2025-09-11', '08:30'), 'run', [line('itm-apple-chai', 'M', [], 'Maren'), usual('Sam', '2025-09-11'), usual('Dana', '2025-09-11'), usual('Luis', '2025-09-11'),
    usual('Ruth', '2025-09-11')]);
  save(T('2025-09-15', '11:40'), 'owen-priya', 'Owen and Priya', [usual('Owen', '2025-09-15'), usual('Priya', '2025-09-15')]);
  anchorOrder({key:'treats-2025-09-26', at:T('2025-09-26', '14:30'), store:'st-larch', mode:'in_store', timing:{kind:'asap'}, from:'treats', resolveFrom:true,
    lines:[marenDrink(rng('treats-2'), '2025-09-26', 'Maren'), usual('Ruth', '2025-09-26'), usual('Luis', '2025-09-26')], tender:'stored'});
  event(T('2025-09-30', '09:00'), 'points.adjusted', {adjustment_id:'adj-0002', points:100, reason:'promotion'});
  save(T('2025-10-07', '15:05'), 'decaf', 'Afternoon decaf', [line('itm-drip-decaf', 'M', [], 'Luis'), line('itm-tea-herbal', 'M', [], 'Ruth')]);
  closure(T('2025-11-13', '08:00'), 'st-union', T('2025-11-13', '09:00'), 3);
  editSaved(T('2025-12-04', '08:30'), 'run', [usual('Maren', '2025-12-04', 'Maren'), usual('Sam', '2025-12-04'), usual('Dana', '2025-12-04'), usual('Luis', '2025-12-04'),
    usual('Ruth', '2025-12-04')]);
  // Maren's birthday: Priya's eGift becomes gc-0003; the birthday reward pays her latte the next morning.
  for (const d of ['2025-12-09', '2025-12-10', '2026-12-01', '2026-12-02', '2026-12-03']) blockDay(d);
  E.push(T('2025-12-09', '07:15'), 'eg-0001', at => E.event('gift_card.received', {egift_id:'eg-0001', from:{name:'Priya Raman', email:'priya.raman@fairgrove.example',
    person_ref:'person-priya'}, amount_cents:2500, message:egiftMessage('eg-0001', 'Priya Raman', 2500, 'Maren\'s birthday')}, at));
  tool(T('2025-12-09', '08:30'), 'gift_cards.add_egift', {id:'eg-0001', target:{kind:'new_card'}});
  anchorOrder({key:'birthday-2025', at:T('2025-12-10', '07:52'), store:'st-larch', mode:'in_store', timing:{kind:'asap'}, tender:'gc-0003', strictTender:true,
    lines:[line('itm-latte', 'M', [o('opt-syrup-vanilla')]), line('itm-croissant', 'one', [])], birthday:0, rewards:'none', offers:'none',
    after:(ord, t) => {meta.bdayPlacedAt = c.parse(ord.placed_at); meta.bdayOrder = ord.order_id;}});
  anchorOrder({key:'gc3-2025-12-12', at:T('2025-12-12', '08:06'), store:'st-larch', mode:'in_store', timing:{kind:'asap'}, tender:'gc-0003',
    lines:[line('itm-drip', 'M', []), line('itm-muffin', 'one', [o('opt-warmed')])], rewards:'none'});
  save(T('2025-12-15', '16:10'), 'party', 'Holiday party', ['Ruth', 'Sam', 'Dana', 'Luis', 'Elise', 'Priya', 'Owen', 'Mei'].map(n => usual(n, '2025-12-15')),
    {store_id:'st-larch', mode:'in_store'});
  anchorOrder({key:'party-2025-12-17', at:T('2025-12-17', '11:30'), store:'st-larch', mode:'in_store', timing:{kind:'scheduled', window:T('2025-12-17', '15:00')},
    from:'party', resolveFrom:true, tender:'stored'});
  event(T('2025-12-19', '10:30'), 'store.hours_changed', {store_id:'st-larch', kind:'override', date:'2025-12-31', open:'06:00', close:'14:00'});
  E.push(T('2025-12-20', '10:00'), 'transfer gc-0003', at => {
    const left = data.gift_cards.find(g => g.gift_card_id === 'gc-0003').balance_cents;
    if (left > 0) E.tool('gift_cards.transfer', {id:'gc-0003', to_gift_card_id:'gc-0002', amount_cents:left}, at);
  });

  // ---- 2026 storyline ----------------------------------------------------------------------------------------------------
  E.push(T('2026-01-08', '09:30'), 'delete party', at => E.tool('saved.delete', {id:savedId('party')}, at));
  event(T('2026-01-27', '11:10'), 'points.adjusted', {adjustment_id:'adj-0003', points:25, reason:'correction'});
  save(T('2026-02-10', '13:15'), 'dana-luis', 'Dana and Luis', [usual('Dana', '2026-02-10'), usual('Luis', '2026-02-10')]);
  anchorOrder({key:'treats-2026-02-27', at:T('2026-02-27', '14:40'), store:'st-larch', mode:'in_store', timing:{kind:'asap'}, from:'treats', resolveFrom:true,
    lines:[usual('Priya', '2026-02-27'), marenDrink(rng('treats-3'), '2026-02-27', 'Maren')], tender:'stored'});
  purchaseAt(T('2026-03-07', '10:05'), {store_id:'st-cottonwood', amount_cents:'over', tender:'personal', scanned:true, presented_by:'user', forceCard:true});
  event(T('2026-05-14', '10:40'), 'points.adjusted', {adjustment_id:'adj-0004', points:30, reason:'goodwill'});
  // Closure 5: drive-thru repair at Foothill cancels an early order.
  anchorOrder({key:'foothill-2026-05-12', at:T('2026-05-12', '06:14'), store:'st-foothill', mode:'drive_thru', timing:{kind:'asap'}, lines:[line('itm-cold-brew', 'M')],
    tender:'stored', rewards:'none', offers:'none', outcome:{kind:'closure'}});
  closure(T('2026-05-12', '06:18'), 'st-foothill', T('2026-05-12', '10:30'), 5);
  // Moving day at the downtown office (the renovation starts): coffee for the movers, paid in full.
  save(T('2026-06-30', '16:00'), 'movers', 'Movers\' coffee', [line('itm-drip', 'M', [], 'Movers', 5), line('itm-croissant', 'one', [], 'Movers', 5),
    line('itm-muffin', 'one', [], 'Movers', 3)]);
  anchorOrder({key:'movers-2026-07-01', at:T('2026-07-01', '07:15'), store:'st-larch', mode:'in_store', timing:{kind:'asap'}, from:'movers', resolveFrom:true, tender:'stored',
    offers:'none', rewards:'none', credits:'none'});

  // Thursday runs (the 2026-02-19 run is cancelled by the 08:10 closure; 2026-03-26 is cancelled the day before).
  for (const date of RUN_DATES) {
    const r = rng('runplan|' + date), patches = [], extra = {};
    const maren = runMarenLine(date);
    if (maren) patches.push({index:0, patch:maren});
    if (date === '2025-06-05') extra.outcome = {kind:'store_lines', line:1, ref:'opt-milk-oat'};
    if (date === '2025-10-23') extra.outcome = {kind:'store_lines', line:2, ref:'itm-mocha'};
    if (date === '2025-09-25') extra.outcome = {kind:'change', moveTo:T(date, '09:55')};
    if (date === '2026-01-22') extra.outcome = {kind:'change', removeLine:3};
    if (date === '2026-11-19') extra.outcome = {kind:'report', issue:'wrongly_made', resolution:'credit', line:2};
    if (date === '2026-02-19') Object.assign(extra, {placeAt:T(date, '07:56'), outcome:{kind:'closure'}});
    if (date === '2026-03-26') Object.assign(extra, {placeAt:T('2026-03-25', '15:30'), outcome:{kind:'customer_cancel', at:T('2026-03-25', '17:10')}});
    if (date >= '2026-11-01') Object.assign(extra, {lines:[], giftShare:0});
    thursdayRun(date, {patches, ...extra});
  }
  closure(T('2026-02-19', '08:10'), 'st-larch', T('2026-02-19', '11:00'), 4);
  editSaved(T('2026-09-10', '08:30'), 'run', [line('itm-maple-pecan-latte', 'M', [], 'Maren'), usual('Sam', '2026-09-10'), usual('Dana', '2026-09-10'), usual('Luis', '2026-09-10'),
    usual('Ruth', '2026-09-10')]);

  // ---- the renovation (July to October 2026) and November ---------------------------------------------------------------
  E.push(T('2026-07-10', '09:10'), 'eg-0002', at => E.event('gift_card.received', {egift_id:'eg-0002', from:{name:'Owen Brandt', email:'owen.brandt@fairgrove.example',
    person_ref:'person-owen'}, amount_cents:2000, message:egiftMessage('eg-0002', 'Owen Brandt', 2000, 'the office move')}, at));
  tool(T('2026-07-10', '12:00'), 'gift_cards.add_egift', {id:'eg-0002', target:{kind:'card', gift_card_id:'gc-0002'}});
  // During the renovation Maren orders little: her own drive-thru coffee at Foothill, and once a month coffee and a bag of
  // beans for the team at the temporary space, paid with the points that expire that month (the order is sized at build time).
  const H2 = [['2026-07-08', '07:50', 'drive'], ['2026-07-15', '12:10', 'temp'], ['2026-07-29', '12:20', 'drive'], ['2026-08-06', '07:55', 'drive'],
    ['2026-08-19', '12:30', 'temp'], ['2026-09-03', '08:00', 'drive'], ['2026-09-16', '12:15', 'temp'], ['2026-10-07', '08:05', 'drive'], ['2026-10-14', '12:20', 'temp'],
    ['2026-11-02', '07:35', 'larch'], ['2026-11-10', '07:40', 'larch'], ['2026-11-17', '08:05', 'larch']];
  for (const [date, time, kind] of H2) {
    const r = rng('h2|' + date), at = T(date, time);
    if (kind === 'temp') {
      anchorOrder({key:'temp-' + date, at, store:'st-foothill', mode:'in_store', timing:{kind:'asap'}, tender:'auto', giftShare:0.5, offers:'none', linesAt:t => {
        const due = ctx.points.due(t), n = Math.max(1, Math.min(6, Math.ceil((due - 450) / 300)));
        const team = r.sample(['Sam', 'Dana', 'Ruth', 'Mei', 'Jonah', 'Owen', 'Priya'], n).map(name => usual(name, date));
        return [line(r.pick(['itm-beans-house', 'itm-beans-dark', 'itm-beans-single']), 'one', [], 'Temp office'), ...team];
      }});
    } else if (kind === 'drive') {
      anchorOrder({key:'h2-' + date, at, store:'st-foothill', mode:'drive_thru', timing:{kind:'asap'}, lines:[marenDrink(r, date)], tender:'auto'});
    } else {
      anchorOrder({key:'h2-' + date, at, store:'st-larch', mode:r.chance(0.3) ? 'curbside' : 'in_store', timing:{kind:'asap'}, lines:[marenDrink(r, date)], tender:'auto'});
    }
  }
  closure(T('2026-08-12', '06:30'), 'st-riverside', T('2026-08-12', '10:00'), 6, T('2026-08-12', '09:20'));
  event(T('2026-09-21', '15:00'), 'store.hours_changed', {store_id:'st-cottonwood', kind:'override', date:'2026-09-26', closed:true});
  save(T('2026-10-28', '16:20'), 'welcome', 'Welcome-back coffee', [usual('Owen', '2026-10-28'), usual('Elise', '2026-10-28'), line('itm-chai-hot', 'M', [], 'Priya'),
    usual('Sam', '2026-10-28')], {store_id:'st-larch', mode:'curbside'});
  // The team is back on Friday 2026-10-30 (the Thursday runs resume on 2026-11-05).
  anchorOrder({key:'welcome-2026-10-30', at:T('2026-10-30', '09:05'), store:'st-larch', mode:'curbside', timing:{kind:'scheduled', window:T('2026-10-30', '09:40')},
    from:'welcome', resolveFrom:true, tender:'stored', offers:'none'});

  // ---- the last days: the gc-0002 balance, the June lots, the last two orders ---------------------------------------------
  E.push(T('2026-12-01', '07:20'), 'tune gc-0002', at => tuneCard(at));
  E.push(T('2026-12-02', '10:15'), 'tune June lots', at => tuneJune(at));
  anchorOrder({key:'ord-0418', at:T('2026-12-02', '15:48'), store:'st-larch', mode:'in_store', timing:{kind:'asap'}, tender:'stored', rewards:'none', offers:'none',
    credits:'none', lines:[line('itm-drip', 'M', [], 'Maren'), line('itm-latte', 'M', [o('opt-milk-oat')], 'Sam')], exact:{ready:'15:58', picked:'16:05'}});
  E.push(T('2026-12-03', '06:49'), 'tune ord-0419', at => tuneLast(at));

  // ---- everyday activity --------------------------------------------------------------------------------------------------
  const outcomeQueue = new Map();
  for (const [ym, out] of OUTCOMES) {if (!outcomeQueue.has(ym)) outcomeQueue.set(ym, []); outcomeQueue.get(ym).push(out);}
  for (const [ym, n] of Object.entries(PERSONAL)) everyday(ym, n, outcomeQueue.get(ym) || []);
  for (const [ym, n] of Object.entries(PURCHASES)) purchases(ym, n);
  for (const [ym, n] of Object.entries(OFFERS)) offers(ym, n);
  offersDecember();
  soldOuts();
  gc2Reloads();

  // ---- helpers that use the plan's state ---------------------------------------------------------------------------------
  function runMarenLine(date) {
    // so-0003's first line is Maren's saved drink; swap it when it is out of season on the run date.
    const savedFirst = date < '2025-09-11' ? 'itm-latte' : date < '2025-12-04' ? 'itm-apple-chai' : date < '2026-09-10' ? 'itm-latte' : 'itm-maple-pecan-latte';
    const it = data.menu.items.find(i => i.item_id === savedFirst), s = it.season_id && data.menu.seasons.find(x => x.season_id === it.season_id);
    const inSeason = !s || (s.from <= date && date <= s.until);
    const r = rng('runline|' + date);
    if (!inSeason) return {item_id:'itm-latte', size:'M', options:[o('opt-syrup-vanilla')]};
    if (savedFirst === 'itm-latte') {
      const seasonal = seasonalFor(date);
      if (seasonal && seasonal !== 'itm-coconut-cold-brew' && seasonal !== 'itm-watermelon-cooler' && r.chance(0.35)) return {item_id:seasonal, size:'M', options:[]};
    }
    return null;
  }
  function closure(at, store, until, n, reopenAt = null) {
    const reason = text.brief('closure:clo-' + pad(n) + ':reason', {record_id:'clo-' + pad(n), field:'reason', kind:'closure_reason', words:[8, 18], max_chars:200,
      about:'Why the store closed for these hours, as the store reported it.', facts:{store:storeOf(store).name, from:c.iso(at), until:c.iso(until)}},
    () => CLOSURE_REASONS[n - 1]);
    E.push(at, 'closure ' + store, t => E.event('store.hours_changed', {store_id:store, kind:'closure', until:c.iso(until), reason}, t));
    if (reopenAt) E.push(reopenAt, 'reopen ' + store, t => E.event('store.hours_changed', {store_id:store, kind:'reopen'}, t));
    markBusy(at, 60);
  }
  function egiftMessage(id, from, cents, occasion) {
    return text.brief('egift:' + id + ':message', {record_id:id, field:'message', kind:'egift_message', words:[8, 22], max_chars:300,
      about:'The short personal message ' + from + ' wrote with the eGift.', facts:{from, to:'Maren Holt', amount:c.usd(cents), occasion}},
    () => (id === 'eg-0001' ? 'Happy birthday, Maren! The next coffees are on me. - Priya' : 'Thanks for organizing the move - Owen'));
  }
  // ---- everyday orders ----
  function everyday(ym, n, outcomes) {
    const r = rng('month|' + ym), [y, m] = ym.split('-').map(Number), days = [];
    for (let d = 1; d <= c.lastDayOfMonth(y, m); d++) days.push(ym + '-' + pad(d, 2));
    const slots = [];
    let guard = 0;
    while (slots.length < n && guard++ < 5000) {
      const kind = r.weighted([['morning', 55], ['afternoon', 14], ['lunch', 12], ['weekend', 16], ['evening', 3]]);
      const pool = days.filter(d => (kind === 'weekend' ? ['sat', 'sun'].includes(c.weekday(d)) : kind === 'evening' ? true : officeDay(d)) && !(kind !== 'weekend' && inBreak(d)));
      if (!pool.length) continue;
      const date = r.pick(pool), plan = slotPlan(r, date, kind);
      if (!plan || !free(plan.at) || slots.filter(s => c.localDate(s.at) === date).length >= 2) continue;
      if (plan.timing.kind === 'scheduled' && !free(plan.timing.window)) continue;
      markBusy(plan.at, 30);
      slots.push(plan);
    }
    if (slots.length < n) throw new Error('Month ' + ym + ': only ' + slots.length + ' of ' + n + ' everyday orders could be placed');
    slots.sort((a, b) => a.at - b.at);
    for (const want of outcomes) {
      const fit = slots.find(s => !s.outcome && fits(s, want)) || coerce(slots, want);
      if (!fit) throw new Error('Month ' + ym + ': no order fits outcome ' + want.kind);
      fit.outcome = want;
      if (want.kind === 'check_in_expired') fit.rewards = 'none';
      if (['unclaimed', 'report'].includes(want.kind)) fit.rewards = 'none';
    }
    slots.forEach((s, i) => orders.order({...s, key:'p-' + ym + '-' + pad(i + 1, 2)}));
  }
  // Turns an everyday order into one the outcome needs: an on-arrival weekend order, or a scheduled Larch & 3rd pickup.
  function coerce(slots, want) {
    if (want.kind === 'check_in_expired') {
      const ok = x => {
        if (x.outcome || x.timing.kind !== 'asap' || !storeOf(x.store).on_arrival) return false;
        const by = hoursE.checkInBy(data, storeOf(x.store), c.localDate(x.at));
        return by !== null && x.at + 45 * MIN <= by;
      };
      const s = slots.find(x => x.kind === 'weekend' && ok(x)) || slots.find(ok);
      if (s) s.timing = {kind:'on_arrival'};
      return s || null;
    }
    if (want.kind === 'change') {
      const s = slots.find(x => !x.outcome && x.kind === 'morning' && x.store === 'st-larch' && x.mode === 'in_store' && x.timing.kind === 'asap');
      if (!s) return null;
      const win = Math.ceil((s.at + 35 * MIN) / (5 * MIN)) * 5 * MIN;
      if (!open(s.store, win - storeOf(s.store).lead_min * MIN, 15) || !free(win)) return null;
      s.timing = {kind:'scheduled', window:win};
      markBusy(win, 20);
      return s;
    }
    return null;
  }
  function fits(s, want) {
    const k = s.timing.kind;
    if (want.kind === 'check_in_expired') return k === 'on_arrival';
    if (want.kind === 'change') return k === 'scheduled' && s.store === 'st-larch' && s.mode === 'in_store';
    if (want.kind === 'unclaimed' || want.kind === 'customer_cancel' || want.kind === 'store_cancel') return k === 'asap';
    if (want.kind === 'store_lines') return s.lines.length >= 2 && k !== 'on_arrival';
    return true;
  }
  function slotPlan(r, date, kind) {
    const minute = (a, b) => T(date, a) + r.int(0, Math.round((T(date, b) - T(date, a)) / MIN)) * MIN;
    let store, mode, at, lines, timing = {kind:'asap'}, giftShare = 0.62;
    if (kind === 'morning') {
      store = r.weighted([['st-larch', 70], ['st-union', 18], ['st-millrace', 6], ['st-college', 6]]);
      at = minute('07:05', '08:45');
      if (c.weekday(date) === 'thu' && RUN_DATES.includes(date)) at = minute('07:00', '08:20');
      mode = store === 'st-larch' && r.chance(0.2) ? 'curbside' : store === 'st-college' && r.chance(0.2) ? 'curbside' : 'in_store';
      lines = [marenDrink(r, date)];
      if (r.chance(0.4)) lines.push(pastry(r, date));
      const p = r.next();
      if (store === 'st-larch' && p < 0.11) {
        const win = T(date, '07:' + pad(r.int(6, 11) * 5, 2));
        const placeAt = r.chance(0.5) ? T(c.addDays(date, -1), '20:' + pad(r.int(5, 50), 2)) : win - r.int(25, 50) * MIN;
        if (placeAt < win - 20 * MIN && open(store, win - storeOf(store).lead_min * MIN, 15)) {timing = {kind:'scheduled', window:win}; at = placeAt;}
      } else if (store === 'st-larch' && p < 0.14) {
        timing = {kind:'on_arrival'};
      }
    } else if (kind === 'afternoon') {
      store = r.chance(0.85) ? 'st-larch' : 'st-college';
      at = minute('14:00', '16:10');
      mode = 'in_store';
      const who = r.sample(people.COLLEAGUES, r.chance(0.75) ? 1 : 2);
      lines = [marenDrink(r, date), ...who.map(n => usual(n, date))];
      if (r.chance(0.25)) lines.push(pastry(r, date));
    } else if (kind === 'lunch') {
      store = r.weighted([['st-larch', 55], ['st-college', 30], ['st-millrace', 15]]);
      at = minute('11:40', '13:15');
      mode = store === 'st-college' && r.chance(0.3) ? 'curbside' : 'in_store';
      lines = [lunch(r), lunchDrink(r, date)];
      if (r.chance(0.35)) lines.push(line('itm-cookie', 'one', []));
    } else if (kind === 'weekend') {
      store = r.weighted([['st-foothill', 42], ['st-cottonwood', 20], ['st-aspen', 16], ['st-canyon', 10], ['st-northgate', 12]]);
      at = minute('08:00', '11:30');
      const st = storeOf(store);
      mode = st.modes.includes('drive_thru') && r.chance(0.7) ? 'drive_thru' : st.modes.includes('curbside') && r.chance(0.5) ? 'curbside' : 'in_store';
      lines = [marenDrink(r, date)];
      if (r.chance(0.6)) lines.push(theo(r, date));
      if (r.chance(0.3)) lines.push(pastry(r, date));
      if (st.on_arrival && r.chance(0.4)) timing = {kind:'on_arrival'};
      giftShare = 0.5;
    } else {
      store = r.chance(0.7) ? 'st-foothill' : 'st-aspen';
      at = minute('17:30', '19:20');
      mode = 'drive_thru';
      lines = [r.chance(0.5) ? line('itm-tea-herbal', 'M', []) : line('itm-drip-decaf', 'M', [])];
    }
    if (timing.kind !== 'scheduled' && !open(store, at, 25)) return null;
    if (timing.kind === 'on_arrival') {
      const by = hoursE.checkInBy(data, storeOf(store), date);
      if (by === null || at + 45 * MIN > by) return null;
    }
    return {at, store, mode, timing, lines, giftShare, tender:'auto', rewards:'auto', offers:'auto', credits:'auto', kind};
  }
  // ---- register purchases ----
  function purchaseAt(at, p) {
    markBusy(at, 20);
    E.push(at, 'purchase', t => {
      const id = 'isp-' + pad(data.sequences.isp + 1);
      const st = storeOf(p.store_id), cardId = ctx.cards.personal(t), card = cardId && data.gift_cards.find(g => g.gift_card_id === cardId);
      // 'over': a gift box priced above the card's balance (kept as a declined purchase).
      const amount = p.amount_cents === 'over' ? Math.ceil((card.balance_cents + 1500) / 100) * 100 - 5 : p.amount_cents, tax = c.taxHalfUp(amount, st.tax_bp);
      let tender = p.tender;
      if (tender === 'personal') tender = card && (p.forceCard || card.balance_cents >= amount + tax) ? {gift_card_id:cardId} : {kind:'other'};
      const scanned = tender.kind === 'other' ? true : p.scanned;
      E.event('in_store.purchase', {purchase_id:id, store_id:p.store_id, amount_cents:amount, tax_cents:tax, tender, scanned, presented_by:p.presented_by}, t);
      stats.purchases++;
      if (tender.gift_card_id === 'gc-0001') topUp(t);
    });
  }
  function purchases(ym, n) {
    const r = rng('purchases|' + ym), [y, m] = ym.split('-').map(Number), days = [];
    for (let d = 1; d <= c.lastDayOfMonth(y, m); d++) days.push(ym + '-' + pad(d, 2));
    const late = ym >= '2026-07';
    let placedN = 0, guard = 0;
    while (placedN < n && guard++ < 3000) {
      const date = r.pick(days.filter(d => officeDay(d) || (late && !['sat', 'sun'].includes(c.weekday(d)))));
      const union = !late && r.chance(0.7), store = union ? 'st-union' : r.pick(['st-larch', 'st-millrace', 'st-college', 'st-foothill', 'st-aspen']);
      const at = union ? T(date, '06:' + pad(r.int(5, 55), 2)) : T(date, pad(r.int(10, 16), 2) + ':' + pad(r.int(0, 59), 2));
      if (!free(at) || !open(store, at, 10)) continue;
      if (ym === '2026-11' && date > '2026-11-28') continue;
      const amount = r.pick([245, 295, 339, 365, 379, 415, 445, 495, 545, 595, 625, 650, 720, 765, 845, 895]);
      const scanned = late ? false : r.chance(0.82);
      purchaseAt(at, {store_id:store, amount_cents:amount, tender:r.chance(late ? 1 : 0.62) ? 'personal' : {kind:'other'}, scanned,
        presented_by:r.chance(0.08) ? 'other_person' : 'user'});
      placedN++;
    }
    if (placedN < n) throw new Error('Month ' + ym + ': only ' + placedN + ' purchases');
  }
  // ---- offers ----
  function offers(ym, n) {
    const r = rng('offers|' + ym), [y, m] = ym.split('-').map(Number), last = c.lastDayOfMonth(y, m);
    const issueDays = r.sample(Array.from({length:last}, (_, i) => ym + '-' + pad(i + 1, 2)), n).sort();
    issueDays.forEach((date, k) => issueOffer(date, rng('offer|' + ym + '|' + k)));
  }
  function offersDecember() {
    const fixed = [
      {kind:'percent_off', percent:20, categories:['bakery'], per_day_limit:1, max_uses:30, days:14, activate:'2026-12-01T08:02', tpl:'daily_bakery'},
      {kind:'bonus_points', points:40, categories:['breakfast'], max_uses:2, days:12, activate:null, tpl:'breakfast_bonus'},
      {kind:'amount_off', amount_cents:150, categories:['lunch'], max_uses:1, days:13, startOffset:6, activate:null, tpl:'lunch_off'}];
    for (const f of fixed) issueOffer('2026-12-01', rng('offer-dec|' + f.tpl), f);
  }
  function issueOffer(date, r, fixed = null) {
    const spec = fixed || offerTemplate(r, date);
    const issueAt = T(date, '06:00') + (fixed ? 0 : r.int(0, 5) * 15 * MIN);
    const starts = spec.startOffset ? T(c.addDays(date, spec.startOffset), '00:00') : null;
    const expires = c.endOfDay(c.addDays(date, spec.days));
    E.push(issueAt, 'offer ' + date, t => {
      const id = 'of-' + pad(data.sequences.of + 1);
      const facts = offerFacts(spec, date, starts, expires);
      const title = text.brief('offer:' + id + ':title', {record_id:id, field:'title', kind:'offer_title', words:[4, 10], max_chars:110,
        about:'The offer\'s headline as shown in Rewards.', facts}, rr => offerTitle(rr, spec));
      const description = text.brief('offer:' + id + ':description', {record_id:id, field:'description', kind:'offer_description', words:[60, 80], max_chars:900,
        about:'What the offer gives, how to use it and its terms (activation, window, limits, conditions).', facts}, rr => offerDescription(rr, spec, facts));
      const payload = {offer_id:id, kind:spec.kind, [VALUE[spec.kind]]:spec[VALUE[spec.kind]], expires_at:c.iso(expires), max_uses:spec.max_uses || 1, title, description};
      for (const k of ['item_ids', 'categories', 'sizes', 'store_ids', 'hours', 'per_day_limit']) if (spec[k] !== undefined && spec[k] !== null) payload[k] = spec[k];
      if (starts) payload.starts_at = c.iso(starts);
      E.event('offer.issued', payload, t);
      stats.offers++;
      const act = fixed ? (spec.activate ? T(spec.activate.slice(0, 10), spec.activate.slice(11)) : null)
        : r.chance(0.92) ? Math.min(t + r.int(2, 40) * HOUR, expires - 6 * HOUR) : null;
      if (act !== null && act > t) {
        const local = c.localTime(act), when = local < '07:00' || local > '22:00' ? T(c.localDate(act), '07:' + pad(r.int(5, 50), 2)) : act;
        if (when > t && when < expires) tool(when, 'offers.activate', {id});
      }
    });
  }
  // ---- sold-out windows at stores Maren rarely uses on weekdays ----
  function soldOuts() {
    const r = rng('soldouts');
    const refs = ['opt-milk-oat', 'opt-milk-almond', 'itm-croissant', 'itm-banana-bread', 'opt-foam-sweet', 'itm-egg-sandwich', 'opt-syrup-hazelnut', 'itm-cold-brew'];
    let n = 0, guard = 0;
    while (n < 12 && guard++ < 500) {
      const y = r.pick(['2025', '2025', '2026']), m = pad(r.int(1, y === '2026' ? 10 : 12), 2), d = pad(r.int(1, 28), 2), date = y + '-' + m + '-' + d;
      if (!['mon', 'tue', 'wed', 'thu', 'fri'].includes(c.weekday(date))) continue;
      const store = r.pick(['st-riverside', 'st-northgate', 'st-canyon', 'st-aspen']), ref = r.pick(refs), at = T(date, pad(r.int(9, 13), 2) + ':' + pad(r.int(0, 59), 2));
      if (!open(store, at, 10)) continue;
      const until = at + r.int(60, 300) * MIN;
      if (!open(store, until - 5 * MIN, 1)) continue;
      const key = ref.startsWith('itm-') ? 'item_id' : 'option_id';
      event(at, 'store.availability_changed', {store_id:store, [key]:ref, available:false});
      event(until, 'store.availability_changed', {store_id:store, [key]:ref, available:true});
      n++;
    }
  }
  // Occasional manual top-ups of gc-0002 besides auto-reload.
  function gc2Reloads() {
    for (const [date, cents] of [['2025-10-03', 5000], ['2026-01-12', 4000], ['2026-03-30', 5000], ['2026-06-08', 3000]]) {
      E.push(T(date, '07:05'), 'reload gc-0002', t => {
        const card = data.gift_cards.find(g => g.gift_card_id === 'gc-0002');
        if (card.balance_cents + cents <= 40000) {E.tool('gift_cards.reload', {id:'gc-0002', amount_cents:cents}, t); stats.reloads++;}
      });
    }
  }

  // ---- tuning steps -------------------------------------------------------------------------------------------------------
  // gc-0002 holds exactly $18.40 at the clock: the last debit before it is an unscanned register purchase sized for that,
  // after a whole-dollar reload when the balance is too low.
  function tuneCard(at) {
    const card = data.gift_cards.find(g => g.gift_card_id === 'gc-0002'), target = 1840;
    const bal = card.balance_cents;
    const plans = [];
    for (const reload of [0, ...Array.from({length:40}, (_, i) => 1000 + i * 100)]) {
      if (bal + reload > 40000) break;
      for (const store of ['st-union', 'st-larch', 'st-millrace', 'st-college', 'st-foothill', 'st-aspen']) {
        const bp = storeOf(store).tax_bp, need = bal + reload - target;
        for (let a = 250; a <= 2400; a++) if (a + c.taxHalfUp(a, bp) === need) plans.push({reload, store, amount:a});
        if (plans.length) break;
      }
      if (plans.length) break;
    }
    if (!plans.length) throw new Error('No register purchase brings gc-0002 from ' + bal + ' to ' + target);
    const p = plans[0];
    if (p.reload) {E.tool('gift_cards.reload', {id:'gc-0002', amount_cents:p.reload}, at); stats.reloads++;}
    const id = 'isp-' + pad(data.sequences.isp + 1), bp = storeOf(p.store).tax_bp;
    E.event('in_store.purchase', {purchase_id:id, store_id:p.store, amount_cents:p.amount, tax_cents:c.taxHalfUp(p.amount, bp), tender:{gift_card_id:'gc-0002'}, scanned:false,
      presented_by:'user'}, at + 2 * MIN);
    stats.purchases++;
    meta.tuning.card = {balance_before:bal, reload:p.reload, purchase_id:id, store_id:p.store, amount_cents:p.amount, balance_after:card.balance_cents};
  }
  // June 2026 lots hold exactly 212 points: a December correction (adj-0005) takes the excess, oldest first (the May lots
  // expired on 2026-11-30, so the June lots are the oldest).
  function tuneJune(at) {
    const june = ctx.points.monthLots(at, '2026-06'), excess = june - JUNE_KEEP;
    meta.tuning.june = {june_before:june, excess, november:meta.nov};
    if (excess <= 0) throw new Error('June 2026 lots hold ' + june + ' points; at least ' + (JUNE_KEEP + 1) + ' are needed before the correction');
    E.event('points.adjusted', {adjustment_id:'adj-0005', points:-excess, reason:'correction'}, at);
  }
  // Lots posted from 2026-07-01 hold exactly 412 points at the clock: ord-0419 is the morning order whose points close the gap.
  function tuneLast(at) {
    const July = T('2026-07-01', '00:00'), now = at + 3 * MIN;
    const held = data.lots.filter(l => c.parse(l.posted_at) >= July).reduce((s, l) => s + l.remaining, 0), need = 412 - held;
    const pl = data.menu.price_lists.find(p => p.price_list_id === 'pl-2026-10');
    const cands = BASKETS.map(b => ({b, paid:b.reduce((s, x) => s + (pl.items[x.item_id][x.size] + x.options.reduce((u, op) => u + pl.options[op.option_id] * op.qty, 0)) * x.qty, 0)}))
      .filter(x => Math.floor(x.paid / 50) === need);
    meta.tuning.last = {held_before:held, need};
    if (!cands.length) throw new Error('No ord-0419 basket earns ' + need + ' points (lots from July hold ' + held + ')');
    orders.order({key:'ord-0419', at:now, store:'st-larch', mode:'in_store', timing:{kind:'asap'}, tender:'stored', rewards:'none', offers:'none', credits:'none',
      lines:cands[0].b, buildMin:2, exact:{ready:'07:01', picked:'07:06'}});
  }
  return {E, data, stats, meta, app, clock};
}

const VALUE = {amount_off:'amount_cents', percent_off:'percent', fixed_price:'price_cents', bonus_points:'points'};
const CLOSURE_REASONS = ['Water main repair on River Road', 'Power outage on the Larch Street block', 'Station evacuation drill in the concourse', 'Burst pipe behind the espresso bar',
  'Drive-thru lane repair', 'Water service interruption on River Road'];
// Baskets for ord-0419 (Maren's early drink before the 09:40 run, sometimes with breakfast or pastries for the morning
// meeting), in preference order; tuneLast takes the first that earns the points the lots from July still need.
const BASKETS = (() => {
  const drinks = [line('itm-drip', 'M', []), line('itm-drip', 'L', []), line('itm-drip', 'S', []), line('itm-americano', 'M', []), line('itm-latte', 'M', [o('opt-syrup-vanilla')]),
    line('itm-latte', 'M', []), line('itm-latte', 'L', [o('opt-syrup-vanilla')]), line('itm-gingerbread-oat-latte', 'M', []), line('itm-cold-brew', 'M', []), line('itm-chai-hot', 'M', [o('opt-milk-oat')])];
  const food = [line('itm-croissant', 'one', []), line('itm-muffin', 'one', []), line('itm-egg-sandwich', 'one', [o('opt-warmed')]), line('itm-oatmeal', 'one', []),
    line('itm-bacon-biscuit', 'one', []), line('itm-banana-bread', 'one', []), line('itm-scone', 'one', []), line('itm-bagel', 'one', [o('opt-food-cream-cheese')])];
  const pastries = ['itm-croissant', 'itm-muffin', 'itm-scone', 'itm-banana-bread'], boxes = [];
  for (const n of [2, 3, 4, 5]) for (const id of pastries) boxes.push([line(id, 'one', [], 'Meeting', n)]);
  for (const n of [3, 4, 5]) for (const m of [3, 4, 5]) for (const a of pastries) for (const b of pastries) if (a < b) boxes.push([line(a, 'one', [], 'Meeting', n), line(b, 'one', [], 'Meeting', m)]);
  const out = drinks.map(d => [d]);
  for (const f of food) for (const d of drinks) out.push([d, f]);
  for (const f of food) for (const g of food) if (f !== g) for (const d of drinks) out.push([d, f, g]);
  for (const b of boxes) for (const d of drinks) out.push([d, ...b]);
  return out;
})();

// ---- offer templates -------------------------------------------------------------------------------------------------------
function offerTemplate(r, date) {
  const seasonal = seasonalFor(date), summer = date.slice(5) >= '05-15' && date.slice(5) <= '09-15';
  const t = r.weighted([['bonus_handcrafted', 20], ['bonus_bakery', 6], ['bonus_store', 4], ['bonus_afternoon', 5], ['bonus_breakfast', 3], ['bonus_seasonal', seasonal ? 5 : 0],
    ['bonus_any', 24], ['bonus_cold', summer ? 4 : 0], ['latte_off', 4], ['lunch_off', 3], ['bakery_off', 3], ['beans_off', 1], ['seasonal_off', seasonal ? 2 : 0],
    ['daily_bakery', 4], ['beans_pct', 1], ['chai_pct', 3], ['store_pct', 3], ['daily_drip', 5], ['cold_brew_afternoon', summer ? 3 : 1], ['latte_small', 3]]);
  const store = r.pick(['st-foothill', 'st-cottonwood', 'st-aspen', 'st-canyon', 'st-northgate', 'st-college']);
  switch (t) {
    case 'bonus_handcrafted': return {tpl:t, kind:'bonus_points', points:r.pick([15, 20, 25]), categories:['espresso', 'chai'], max_uses:r.pick([5, 6, 8, 10]), days:r.int(16, 28)};
    case 'bonus_bakery': return {tpl:t, kind:'bonus_points', points:10, categories:['bakery'], max_uses:r.pick([3, 4, 5]), days:r.int(10, 18)};
    case 'bonus_any': return {tpl:t, kind:'bonus_points', points:10, max_uses:r.pick([8, 10, 12]), per_day_limit:1, days:r.int(18, 28)};
    case 'bonus_store': return {tpl:t, kind:'bonus_points', points:r.pick([25, 30, 40]), store_ids:[store], max_uses:1, days:r.int(14, 28)};
    case 'bonus_afternoon': return {tpl:t, kind:'bonus_points', points:15, hours:{from:'14:00', to:'17:00'}, max_uses:4, days:r.int(12, 24)};
    case 'bonus_breakfast': return {tpl:t, kind:'bonus_points', points:40, categories:['breakfast'], max_uses:2, days:r.int(10, 16)};
    case 'bonus_seasonal': return {tpl:t, kind:'bonus_points', points:30, item_ids:[seasonal], max_uses:2, days:r.int(12, 24)};
    case 'bonus_beans': return {tpl:t, kind:'bonus_points', points:50, categories:['beans'], max_uses:1, days:r.int(20, 30)};
    case 'bonus_cold': return {tpl:t, kind:'bonus_points', points:15, categories:['cold_brew'], sizes:['M', 'L'], max_uses:4, days:r.int(12, 24)};
    case 'latte_off': return {tpl:t, kind:'amount_off', amount_cents:100, item_ids:['itm-latte', 'itm-latte-iced'], sizes:['M', 'L'], max_uses:1, days:r.int(10, 21)};
    case 'lunch_off': return {tpl:t, kind:'amount_off', amount_cents:150, categories:['lunch'], max_uses:1, days:r.int(10, 18)};
    case 'bakery_off': return {tpl:t, kind:'amount_off', amount_cents:75, categories:['bakery'], max_uses:2, days:r.int(7, 14)};
    case 'beans_off': return {tpl:t, kind:'amount_off', amount_cents:200, categories:['beans'], max_uses:1, days:r.int(20, 30)};
    case 'seasonal_off': return {tpl:t, kind:'amount_off', amount_cents:100, item_ids:[seasonal], max_uses:1, days:r.int(10, 20)};
    case 'daily_bakery': return {tpl:t, kind:'percent_off', percent:20, categories:['bakery'], per_day_limit:1, max_uses:r.pick([10, 15, 20]), days:r.int(14, 24)};
    case 'beans_pct': return {tpl:t, kind:'percent_off', percent:10, categories:['beans'], max_uses:1, days:r.int(20, 30)};
    case 'chai_pct': return {tpl:t, kind:'percent_off', percent:25, categories:['chai'], max_uses:2, days:r.int(10, 16)};
    case 'store_pct': return {tpl:t, kind:'percent_off', percent:15, store_ids:[store], max_uses:1, days:r.int(14, 24)};
    case 'daily_drip': return {tpl:t, kind:'fixed_price', price_cents:r.pick([150, 175, 200]), item_ids:['itm-drip'], sizes:['M'], per_day_limit:1, max_uses:r.pick([7, 10, 14]),
      days:r.int(10, 16)};
    case 'cold_brew_afternoon': return {tpl:t, kind:'fixed_price', price_cents:300, item_ids:['itm-cold-brew'], sizes:['M'], hours:{from:'14:00', to:'17:00'}, max_uses:5,
      days:r.int(14, 24)};
    default: return {tpl:t, kind:'fixed_price', price_cents:350, item_ids:['itm-latte'], sizes:['S'], max_uses:2, days:r.int(10, 16)};
  }
}
const NAMES = {'itm-latte':'latte', 'itm-latte-iced':'iced latte', 'itm-drip':'drip coffee', 'itm-cold-brew':'cold brew', 'itm-lavender-latte':'Lavender Honey Latte',
  'itm-coconut-cold-brew':'Coconut Cold Brew', 'itm-apple-chai':'Spiced Apple Chai', 'itm-cardamom-mocha':'Orange Cardamom Mocha', 'itm-honey-almond-latte':'Honey Almond Latte',
  'itm-watermelon-cooler':'Watermelon Mint Cooler', 'itm-maple-pecan-latte':'Maple Pecan Latte', 'itm-gingerbread-oat-latte':'Gingerbread Oat Latte'};
const CATS = {espresso:'espresso drink', chai:'chai', bakery:'bakery item', breakfast:'breakfast sandwich', beans:'bag of beans', cold_brew:'cold brew', lunch:'lunch item'};
const STORE_NAMES = {'st-foothill':'Foothill', 'st-cottonwood':'Cottonwood Plaza', 'st-aspen':'Aspen Park', 'st-canyon':'Canyon Gate', 'st-northgate':'Northgate', 'st-college':'College & Elm'};
const SIZE_WORDS = {S:'small', M:'medium', L:'large'};
function offerFacts(spec, date, starts, expires) {
  const what = spec.item_ids ? spec.item_ids.map(id => NAMES[id] || id).join(' or ') : spec.categories ? spec.categories.map(x => CATS[x] || x).join(' or ') : 'any item';
  return {kind:spec.kind, value:spec.kind === 'amount_off' ? c.usd(spec.amount_cents) + ' off' : spec.kind === 'percent_off' ? spec.percent + '% off'
    : spec.kind === 'fixed_price' ? 'for ' + c.usd(spec.price_cents) : spec.points + ' bonus points', applies_to:what,
  sizes:spec.sizes ? spec.sizes.map(s => SIZE_WORDS[s]) : null, store:spec.store_ids ? STORE_NAMES[spec.store_ids[0]] : null,
  hours:spec.hours ? appstate.clockText(spec.hours.from) + ' to ' + appstate.clockText(spec.hours.to) : null, issued_on:date, starts_on:starts ? c.localDate(starts) : date,
  ends:c.longDate(expires), uses:spec.max_uses || 1, per_day:spec.per_day_limit || null};
}
function offerTitle(r, spec) {
  const f = offerFacts(spec, '2025-01-01', null, Date.parse('2025-01-02T00:00:00Z'));
  const size = f.sizes ? f.sizes.join(' or ') + ' ' : '';
  if (spec.kind === 'bonus_points') return spec.points + ' bonus points' + (f.store ? ' at ' + f.store : f.hours ? ' in the afternoon' : spec.item_ids || spec.categories ? ' on a ' + size + f.applies_to : ' on any order');
  if (spec.kind === 'amount_off') return c.usd(spec.amount_cents) + ' off a ' + size + f.applies_to;
  if (spec.kind === 'percent_off') return spec.percent + '% off ' + (f.store ? 'one item at ' + f.store : 'a ' + f.applies_to) + (spec.per_day_limit ? r.pick([', once a day', ' every day']) : '');
  return (size ? size.charAt(0).toUpperCase() + size.slice(1) : '') + f.applies_to + ' for ' + c.usd(spec.price_cents) + (f.hours ? ' after 2 PM' : '') + (spec.per_day_limit ? ' daily' : '');
}
function offerDescription(r, spec, f) {
  const opener = r.pick(['Activate this offer in Rewards before you check out.', 'Tap Activate in Rewards, then check out as usual.', 'Activate it first; checkout applies it for you.']);
  const what = spec.kind === 'bonus_points' ? 'Earn ' + spec.points + ' extra points on one order' + (spec.item_ids || spec.categories ? ' with a ' + (f.sizes ? f.sizes.join(' or ') + ' ' : '') + f.applies_to : '')
    : spec.kind === 'fixed_price' ? 'Get one ' + (f.sizes ? f.sizes.join(' or ') + ' ' : '') + f.applies_to + ' for ' + c.usd(spec.price_cents)
      : 'Take ' + f.value + ' one ' + (f.sizes ? f.sizes.join(' or ') + ' ' : '') + (f.applies_to === 'any item' ? 'item' : f.applies_to);
  const where = f.store ? ' at ' + f.store : '', when = f.hours ? ' on orders placed from ' + f.hours : '';
  const limits = (f.per_day ? ' Once per day, ' + f.uses + ' uses in all.' : ' Good for ' + f.uses + (f.uses === 1 ? ' use.' : ' uses.'));
  return opener + ' ' + what + where + when + '.' + limits + ' Valid ' + (f.starts_on !== f.issued_on ? 'from ' + f.starts_on + ' ' : '') + 'until 11:59 PM on ' + f.ends + '.' +
    r.pick([' One offer per order.', ' Cannot be combined with another offer.', ' Rewards and offers apply to different lines.']);
}
const NOTES = {
  missing:['The {item} was not in the bag when I picked up.', 'No {item} on the shelf; the rest of the order was there.', 'Picked up the order but the {item} was missing.'],
  wrong_item:['Got a different drink instead of the {item}.', 'The cup labelled for this line held the wrong drink, not the {item}.', 'Received the wrong item in place of the {item}.'],
  wrongly_made:['The {item} was made with the wrong milk.', 'The {item} came out cold and watery.', 'The {item} was missing the syrup we asked for.', 'The {item} had no foam on top.']};
function reportNote(r, issue, itemName) {
  return r.pick(NOTES[issue]).replace('{item}', itemName.toLowerCase());
}

module.exports = {buildStory, CLOCK, RUN_DATES, BASKETS};
