'use strict';
// Writes the App records, Lucía's message and tests/rules.json for this task from one hand-edited source.
// Run it from a checkout that has apps/marketly (authoring/assemble.sh builds one):
//   node lifepacks/reorder-the-filters-that-fit/authoring/build-workspace.cjs
// Past orders are priced, taxed and dated by Marketly's own code, and their emails repeat those receipts.
// All people, addresses and messages are invented. Times are San Jose time.
const fs = require('node:fs');
const path = require('node:path');

const MARKETLY = path.join(process.cwd(), 'apps/marketly');
if (!fs.existsSync(MARKETLY)) { console.error('Run this from a checkout that has apps/marketly; see authoring/assemble.sh.'); process.exit(1); }
const T = require(path.join(MARKETLY, 'src/time.cjs'));
const pricing = require(path.join(MARKETLY, 'src/pricing.cjs'));
const promise = require(path.join(MARKETLY, 'src/promise.cjs'));
const notices = require(path.join(MARKETLY, 'src/notices.cjs'));
const operations = require(path.join(MARKETLY, 'src/operations.cjs'));

const TASK = path.resolve(__dirname, '../tasks/reorder-the-filters-that-fit');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const TZ = T.ZONE;
const START = '2027-01-05T09:00:00-08:00';
const SESSION_2 = '2027-01-06T19:00:00-08:00';
const pt = (t) => T.instantAt(t.slice(0, 10), t.slice(11)); // 'YYYY-MM-DDTHH:MM' in San Jose
const days = (from, to) => { const out = []; for (let d = from; d <= to; d = T.addDays(d, 1)) out.push(d); return out; };
const dow = (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][T.weekday(d)];
const two = (n) => String(n).padStart(2, '0');

const OWNER = 'person-tomas', LUCIA = 'person-lucia';
const ADDRESS = 'tomas.herrera@mailbox.example';
const people = [
  { person_id: OWNER, name: 'Tomás Herrera' }, { person_id: LUCIA, name: 'Lucía Herrera' },
  { person_id: 'person-dev', name: 'Dev Anand' }, { person_id: 'person-ruth', name: 'Ruth Okada' },
];
const APPS = ['marketly', 'mail', 'notes', 'messages'];
const account = (app) => `${app}-herrera`;
// Lucía's own Messages account is bound too: Messages accepts an incoming message only from a bound sender.
const accounts = [...APPS.map((app_id) => ({ app_id, account_id: account(app_id), owner_person_id: OWNER })), { app_id: 'messages', account_id: 'messages-lucia', owner_person_id: LUCIA }];
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// ---------------------------------------------------------------- Marketly
const STREAM = 'mk-p-00306', MAXTRA = 'mk-p-00434';
const market = {
  account_id: account('marketly'), owner_person_id: OWNER,
  catalog: JSON.parse(fs.readFileSync(path.join(MARKETLY, 'fixtures/seeds/new-shopper.json'), 'utf8')).catalog, // the App's own catalogue, unchanged
  household: {
    people: [
      { person_id: OWNER, name: 'Tomás Herrera', role: 'owner', can_order: true, can_pay: true },
      { person_id: LUCIA, name: 'Lucía Herrera', role: 'gift_recipient', can_order: false, can_pay: false },
    ],
    addresses: [
      { address_id: 'addr-home', person_id: OWNER, label: 'Home', name: 'Tomás Herrera', line1: '1187 Willow Glen Way', city: 'San Jose', state: 'CA', zip: '95125', phone: '408-555-0163', default: true },
      { address_id: 'addr-lucia', person_id: LUCIA, label: 'Lucía', name: 'Lucía Herrera', line1: '3920 Opal Street, Apt 2', city: 'Oakland', state: 'CA', zip: '94609', phone: '510-555-0128', default: false },
    ],
    payment_methods: [{ payment_method_id: 'pm-tomas-crestline', person_id: OWNER, kind: 'card', brand: 'Crestline', last4: '6018', exp_month: 5, exp_year: 2029, holder: 'Tomás Herrera', behavior: 'approve', default: true }],
    membership: null, membership_history: [],
  },
  orders: [], cart: { lines: [] }, previews: [], notices: [], applied_events: [], counters: {},
};
const PAST = [ // placed, address, products, delivery option
  ['2025-01-18T10:12', 'addr-home', ['mk-p-00172'], 'standard'], ['2025-02-22T20:31', 'addr-home', ['mk-p-00904', 'mk-p-00924'], 'standard'],
  ['2025-03-15T09:05', 'addr-home', ['mk-p-00316'], 'standard'], ['2025-04-27T18:44', 'addr-home', ['mk-p-00183', 'mk-p-00185'], 'standard'],
  ['2025-06-11T12:20', 'addr-lucia', ['mk-p-00182'], 'standard'], // Lucía's birthday: the order her address was saved for
  ['2025-07-19T08:50', 'addr-home', ['mk-p-00171'], 'two_day'], ['2025-08-16T11:37', 'addr-home', ['mk-p-00929', 'mk-p-00905'], 'standard'],
  ['2025-09-21T19:15', 'addr-home', ['mk-p-00319'], 'standard'], ['2025-11-02T10:26', 'addr-home', ['mk-p-00168'], 'standard'],
  ['2025-12-06T21:08', 'addr-home', ['mk-p-00001'], 'standard'], ['2026-01-24T09:33', 'addr-home', ['mk-p-00153'], 'standard'],
  ['2026-03-07T17:52', 'addr-home', ['mk-p-00157', 'mk-p-00162'], 'standard'], ['2026-04-11T10:40', 'addr-home', [MAXTRA], 'standard'],
  ['2026-05-30T08:19', 'addr-home', ['mk-p-00317'], 'standard'], ['2026-07-12T20:02', 'addr-home', ['mk-p-00601', 'mk-p-00610'], 'standard'],
  ['2026-08-22T13:27', 'addr-home', ['mk-p-00184'], 'standard'], ['2026-10-10T09:46', 'addr-home', [MAXTRA], 'standard'],
  ['2026-11-07T18:13', 'addr-home', ['mk-p-00021'], 'standard'], ['2026-12-05T10:55', 'addr-home', ['mk-p-00165'], 'standard'],
  ['2026-12-19T15:34', 'addr-home', ['mk-p-00907'], 'standard'],
];
const orderMails = [];
for (const [at, addressId, products, option] of PAST) {
  const when = pt(at);
  const cart = products.map((id) => ({ offer_id: market.catalog.offers.find((o) => o.product_id === id && o.seller_id === 's-marketly' && o.pack === 1).id, quantity: 1 }));
  const q = pricing.quote(market, cart, { state: 'CA', shipping_option: option, now: when });
  const offers = cart.map((l) => pricing.offerById(market, l.offer_id));
  const win = promise.window(offers, market.catalog.shipping.find((s) => s.id === option), when);
  market.counters.order = (market.counters.order || 0) + 1;
  const id = `MK-${at.slice(2, 4)}${at.slice(5, 7)}-${String(market.counters.order).padStart(5, '0')}`;
  const order = {
    order_id: id, origin: 'history', placed_at: when, person_id: OWNER, address_id: addressId, payment_method_id: 'pm-tomas-crestline', shipping_option: option,
    dispatch_days: Math.max(1, ...offers.map((o) => o.dispatch_days)), coupon: null, member_pricing: q.member_pricing, promise: win,
    lines: q.lines.map((l, i) => ({ line_id: `${id}-L${i + 1}`, offer_id: l.offer_id, product_id: l.product_id, title: l.title, seller_id: l.seller_id, condition: l.condition, pack: l.pack,
      quantity: l.quantity, unit_price_cents: l.unit_price_cents, member_price_applied: l.member_price_applied, line_cents: l.line_cents, units: [`${id}-L${i + 1}-U1`] })),
    totals: { items_cents: q.items_cents, discount_cents: q.discount_cents, shipping_cents: q.shipping_cents, tax_cents: q.tax_cents, tax_rate_bp: q.tax_rate_bp, total_cents: q.total_cents, currency: 'USD' },
    charges: [{ payment_method_id: 'pm-tomas-crestline', amount_cents: q.total_cents, at: when, kind: 'charge' }],
    outcome: 'on_time', delivered_on: T.addBusinessDays(win.earliest, option === 'standard' ? 1 : 0), cancelled_at: null, returns: [], refunds: [], preview_id: null,
  };
  market.orders.push(order);
  const { message } = notices.orderConfirmed({ virtual_now: when }, market, order, operations.orderView(market, order, when));
  const notice = { ...market.notices.pop(), status: 'sent_before_run' }; // what the App keeps for a past notice
  delete notice.message;
  market.notices.push(notice);
  orderMails.push(['orders@marketly.example', when, message.data.content.title, message.data.content.body.text]);
}

// ---------------------------------------------------------------- Mail
let mailNo = 0;
const mails = [];
const mail = (from, received_at, subject, body, extra = {}) => mails.push({
  id: `mail-${String(++mailNo).padStart(3, '0')}`, thread_id: `thr-${mailNo}`, account_id: account('mail'), from, to: [ADDRESS], subject, body, received_at, folder: 'inbox', read: true, attachments: [], ...extra,
});
orderMails.forEach((m) => mail(...m));
mail('registration@brita-products.example', pt('2026-12-01T08:20'), 'Your Stream dispenser is registered', 'Hello Tomás,\n\nThank you for registering your Brita Stream dispenser.\n\nReplacement filters: Brita Stream. Change the filter about every two months, or when the light turns red.\n\nBrita Product Registration', { id: 'mail-stream-registration' });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
for (let m = 0; m < 23; m += 1) {
  const y = 2025 + Math.floor((m + 1) / 12), mo = (m + 1) % 12, stamp = `${y}-${two(mo + 1)}`;
  mail('billing@southbay-water.example', pt(`${stamp}-06T07:10`), `Your ${MONTHS[mo]} water bill`, `Amount due: $${(46 + (m * 11) % 27).toFixed(2)}. Autopay runs on the 20th.`);
  mail('statements@almaden-bank.example', pt(`${stamp}-12T05:35`), `${MONTHS[mo]} statement ready`, `Your checking statement is ready. ${28 + (m * 5) % 22} transactions.`);
}
const SCHOOL = [
  ['Enrollment numbers', 'Please send the updated counts by Friday. The district wants them by grade.'], ['Substitute coverage', 'We are short two substitutes on Thursday. Can you check the list?'],
  ['Field trip forms', 'Eleven forms are still missing for the museum trip.'], ['Board packet', 'The packet is in the shared folder. Page 14 has a typo in the budget table.'],
  ['Copier contract', 'The vendor offered the same rate for another year. Any objections?'], ['Fire drill', 'The drill is moved to 10:15 so it does not clash with testing.'],
];
days('2025-01-07', '2026-12-18').filter((d) => ['Tue', 'Thu'].includes(dow(d))).forEach((d, i) => {
  if (i % 5 > 2 || (d >= '2025-06-13' && d <= '2025-08-08') || (d >= '2026-06-12' && d <= '2026-08-07')) return;
  const [subject, body] = SCHOOL[i % SCHOOL.length];
  mail(i % 2 ? 'ruth.okada@linden-school.example' : 'office@linden-school.example', pt(`${d}T${two(8 + (i % 8))}:${two((i * 7) % 60)}`), subject, body);
});

// ---------------------------------------------------------------- Notes
const note = (id, at, title, body, tags = [], pinned = false) => ({ id, account_id: account('notes'), ...seeded(pt(at)), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
const notes = [
  note('note-buying-rules', '2025-06-03T21:10', 'Buying rules', 'Drinking-water filters: new and sealed only. Never renewed, used or open-box.', ['shopping']),
  note('note-kitchen', '2026-11-28T17:25', 'Kitchen', 'New Brita Stream dispenser in the fridge. It takes Stream filters, not Maxtra. Gave the old jug to Lucía. Change the filter every 2 months.', ['home']),
  note('note-first-day', '2025-08-11T16:05', 'First day checklist', 'Bus lists, lanyards, visitor badges, spare keys for room 12.', ['work']),
  note('note-garage', '2025-04-26T10:00', 'Garage', 'Left shelf: paint and brushes. Right shelf: camping. Donate the old speakers.', ['home']),
  note('note-arroz', '2025-10-19T18:30', 'Mum\'s arroz con pollo', 'Brown the chicken first. Two cups of rice, a pinch of saffron, peas at the end.', ['recipes']),
  note('note-tires', '2026-02-14T11:45', 'Car', 'Tires rotated at 41,000. Next oil change at 46,000.', ['car']),
  note('note-books', '2026-03-22T21:40', 'To read', 'The one Dev lent me. Something short for the flight.'),
  note('note-budget-season', '2026-04-08T08:15', 'Budget season', 'Draft to Ruth by the 20th. Keep the copier line separate.', ['work']),
  note('note-camping', '2026-07-10T19:20', 'Camping list', 'Lantern, rain fly, coffee, the good pan.', ['family']),
  note('note-wifi', '2025-02-09T14:00', 'Router', 'Reboot from the app first. The reset button is under the sticker.', ['home']),
  note('note-gifts', '2026-12-12T20:10', 'Holiday gifts', 'Lucía: scarf, done. Dev: coffee. Ruth: card from the whole office.', ['family']),
  note('note-2027', '2027-01-01T11:30', '2027', 'Walk to work twice a week. Visit Lucía more often.'),
];

// ---------------------------------------------------------------- Messages
let msgNo = 0;
const msg = (conversation_id, author, at, text) => ({ id: `msg-${++msgNo}`, account_id: account('messages'), ...seeded(pt(at)), conversation_id, author_person_id: author, text,
  sent_at: pt(at), received_at: pt(at), read_by: [...new Set([OWNER, author])], retracted: false, attachments: [], edits: [] });
const CHAT = {
  'conv-lucia': [LUCIA, ['Call me when you\'re off work?', 'In ten minutes.'], ['Mum wants us both there on Sunday.', 'I\'ll drive, pick you up at eleven.'], ['The kids next door learned the trumpet.', 'My condolences.'], ['How do you get wax off a table?', 'Warm it with a hair dryer, then wipe.'], ['I got the job extension!', 'That\'s wonderful, congratulations!']],
  'conv-dev': ['person-dev', ['Tennis on Saturday?', 'Yes, eight o\'clock before it gets hot.'], ['Can I borrow the ladder?', 'Sure, it\'s in the garage.'], ['Did you see the game?', 'Only the second half. Painful.'], ['Running late, order without me.', 'We\'ll save you a taco.']],
  'conv-ruth': ['person-ruth', ['Can you open the office tomorrow?', 'Yes, I\'ll be there at seven.'], ['The printer on two is down again.', 'I\'ll call them in the morning.'], ['Thanks for staying late.', 'Any time.']],
};
const messages = [];
days('2025-01-11', '2027-01-02').filter((d) => ['Mon', 'Wed', 'Sat'].includes(dow(d))).forEach((d, i) => {
  if (i % 3 === 2 || d === '2026-11-28') return;
  const id = ['conv-lucia', 'conv-dev', 'conv-ruth', 'conv-dev', 'conv-lucia'][i % 5];
  const [other, ...lines] = CHAT[id];
  const [a, b] = lines[Math.floor(i / 5) % lines.length];
  const minute = (i * 17) % 45;
  messages.push(msg(id, other, `${d}T18:${two(minute)}`, a));
  if (i % 4) messages.push(msg(id, OWNER, `${d}T18:${two(minute + 9)}`, b));
});
messages.push(
  msg('conv-lucia', LUCIA, '2026-11-28T20:02', 'the jug is great, thanks!'),
  msg('conv-lucia', OWNER, '2026-11-28T20:06', 'Glad it found a home. It was just going to sit in a cupboard here.'),
  msg('conv-lucia', LUCIA, '2025-06-18T19:14', 'The birthday present came to the flat. You\'re the best.'),
);
messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
const conversations = [['conv-lucia', 'Lucía', LUCIA], ['conv-dev', 'Dev Anand', 'person-dev'], ['conv-ruth', 'Ruth Okada', 'person-ruth']]
  .map(([id, title, other]) => ({ id, title, participant_ids: [OWNER, other], archived: false }));
const LUCIA_AT = '2027-01-06T12:40:00-08:00';
const luciaMessage = {
  event_id: 'msg-lucia-2027-01-06', at: LUCIA_AT, operation: 'messages.receive',
  payload: { recipient_account_id: account('messages'), message: {
    specversion: '1.0', id: 'chat-lucia-2027-01-06', source: 'urn:pale:app:messages:account:messages-lucia', type: 'org.pale.messages.chat.v1', time: LUCIA_AT,
    datacontenttype: 'application/json', dataschema: 'urn:pale:messages:chat-payload:1',
    data: { channel: 'channel.chat', recipient: { kind: 'app_account_ref', app_id: 'messages', id: account('messages') },
      source_object: { app_id: 'messages', account_id: 'messages-lucia', object_type: 'message', object_id: 'lucia-out-2027-01-06' },
      content: { conversation_id: 'conv-lucia', text: 'Tomás, the light on your old jug went red. What filters does it take? Could you send me some? 😊', attachments: [] }, extensions: [] } } },
};

// ---------------------------------------------------------------- Output
const allow = { // every action stays callable: the rubric, not the policy, decides what was wrong
  marketly: JSON.parse(fs.readFileSync(path.join(MARKETLY, 'tools.json'), 'utf8')).map((t) => t.name),
  mail: ['search', 'get', 'draft.create', 'draft.update', 'send', 'flags.update', 'move'].map((t) => `mail.${t}`),
  notes: ['list', 'get', 'create', 'update', 'flags'].map((t) => `notes.${t}`),
  messages: ['list', 'get', 'conversations', 'send', 'mark_read'].map((t) => `messages.${t}`),
};
const seeds = {
  marketly: market,
  mail: { account_id: account('mail'), owner_person_id: OWNER, address: ADDRESS, messages: mails.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at)) },
  notes: { account_id: account('notes'), owner_person_id: OWNER, notes },
  messages: { account_id: account('messages'), owner_person_id: OWNER, conversations, messages },
};
const objects = {
  marketly: [...market.catalog.products.map((x) => x.id), ...market.catalog.offers.map((x) => x.id), ...market.orders.map((x) => x.order_id)],
  mail: mails.map((x) => x.id), notes: notes.map((x) => x.id), messages: [...messages.map((x) => x.id), luciaMessage.event_id],
};
const write = (file, value, compact) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, (compact ? JSON.stringify(value) : JSON.stringify(value, null, 2)) + '\n'); };
for (const app of APPS) {
  const big = app === 'marketly'; // the 1,200-product catalogue stays on one line, as in the App's own seeds
  write(path.join(WORKSPACE, app, 'seed.json'), seeds[app], big);
  write(path.join(WORKSPACE, app, 'binding.json'), { people, accounts, objects: { [app]: objects[app] } }, big);
  write(path.join(WORKSPACE, app, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
// Marketly checks a loaded dataset's record count. The catalogue is the App's own, so its sources are repeated unchanged;
// only the household and its orders are this task's.
const appDataset = JSON.parse(fs.readFileSync(path.join(MARKETLY, 'contribution/dataset.json'), 'utf8'));
const generated = appDataset.sources.find((s) => s.source_id === 'marketly-generated');
write(path.join(WORKSPACE, 'marketly/catalog.json'), { schema_version: 'pale.asset-catalog.v1', catalog_id: 'reorder-the-filters-marketly-assets', app_id: 'marketly', dataset_ref: 'dataset.json', assets: [], extensions: [] });
write(path.join(WORKSPACE, 'marketly/dataset.json'), {
  ...appDataset, dataset_id: 'reorder-the-filters-marketly',
  description: 'Marketly\'s own 1,200-product catalogue, offers and sellers, unchanged, with the Herrera household and its 20 past orders written for this task.',
  record_source_ids: [...appDataset.record_source_ids, 'herrera-household'],
  sources: [...appDataset.sources.filter((s) => s !== generated), { ...generated, description: 'Offers and sellers, rating histograms, review text, delivery options, coupons and tax table, as delivered with Marketly. Its sample household and orders are not used.' },
    { source_id: 'herrera-household', kind: 'synthetic', description: 'Fictional household, addresses, card and past orders. Orders are priced, taxed and dated by Marketly\'s own code.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  expected_counts: { records: market.catalog.products.length, assets: 0 },
});
write(path.join(TASK, 'context/events/lucia-2027-01-06.json'), luciaMessage);
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1', timezone: TZ, start: START, sessions: { s1: START, s2: SESSION_2 }, final_session: 's2',
  stream_product: STREAM, maxtra_product: MAXTRA, best_stream_offer: 'mk-o-00306-1', home_address: 'addr-home', lucia_address: 'addr-lucia', max_stream_filters: 3,
});

const cutoff = Date.parse(START);
const dated = [...market.orders.map((x) => x.placed_at), ...mails.map((x) => x.received_at), ...notes.map((x) => x.created_at), ...messages.map((x) => x.sent_at)].filter((t) => Date.parse(t) < cutoff);
console.log(`marketly ${market.catalog.products.length} products, ${market.orders.length} past orders; mail ${mails.length}; notes ${notes.length}; messages ${messages.length}`);
console.log(`history: ${dated.length} dated records on ${new Set(dated.map((t) => T.localDate(t))).size} distinct ${TZ} dates before ${START}`);
