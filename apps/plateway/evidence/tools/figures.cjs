'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { runtimeDigest } = require('./digest.cjs');

const appDir = path.resolve(__dirname, '..', '..');
const root = path.resolve(appDir, '..', '..');
const DOCS = ['apps/plateway/evidence/README.md', 'docs/validation/plateway-v1.0.0.md'];
const QUOTED = /`([A-Za-z0-9_./-]+\.(?:json|md))`[^`\n]{0,12}\(?`([0-9a-f]{12,64})(…?)`/g;
const NAMES = {
  'base.json': 'apps/plateway/dataset/base.json',
  'replay.json': 'apps/plateway/dataset/replay.json',
  'full.json': 'apps/plateway/dataset/full.json',
  'menus.json': 'apps/plateway/dataset/menus.json',
  'COVERAGE.json': 'apps/plateway/dataset/COVERAGE.json',
  'COVERAGE.md': 'apps/plateway/dataset/COVERAGE.md',
  'FIXTURE_COVERAGE.json': 'apps/plateway/dataset/FIXTURE_COVERAGE.json',
  'FIXTURE_COVERAGE.md': 'apps/plateway/dataset/FIXTURE_COVERAGE.md',
  'minimal.json': 'apps/plateway/fixtures/minimal.json',
  'dataset/base.json': 'apps/plateway/dataset/base.json',
  'dataset/replay.json': 'apps/plateway/dataset/replay.json',
  'dataset/full.json': 'apps/plateway/dataset/full.json',
  'dataset/menus.json': 'apps/plateway/dataset/menus.json',
  'contribution/dataset.json': 'apps/plateway/contribution/dataset.json',
  'fixtures/minimal.json': 'apps/plateway/fixtures/minimal.json',
};
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');

function hashProblems() {
  const out = [];
  for (const doc of DOCS) {
    const text = fs.readFileSync(path.join(root, doc), 'utf8');
    for (const m of text.matchAll(QUOTED)) {
      const file = NAMES[m[1]];
      if (!file) continue;
      const want = sha256(file), says = m[2];
      const line = text.slice(0, m.index).split('\n').length;
      if (!want.startsWith(says)) out.push(doc + ' line ' + line + ': ' + m[1] + ' is `' + want.slice(0, says.length) + (m[3] ? '…' : '') + '`, not `' + says + (m[3] ? '…' : '') + '`');
      else if (!m[3] && says.length !== 64) out.push(doc + ' line ' + line + ': ' + m[1] + ' quotes a part of the hash without an ellipsis');
    }
  }
  return out;
}

const selected = new Map();
const ordersAt = at => selected.get(at) ?? selected.set(at, require(path.join(appDir, 'dataset/as-of.cjs')).asOf(at).data.orders.length).get(at);

function figures() {
  const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
  const run = read('evidence/gui/run.json'), coverage = read('dataset/COVERAGE.json');
  const replay = read('dataset/replay.json'), sequences = read('evidence/gui/sequences.json').sequences;
  const fixture = read('dataset/FIXTURE_COVERAGE.json');
  const steps = sequences.reduce((n, s) => n + s.steps.length, 0);
  const kinds = Object.fromEntries(coverage.record_kinds.map(k => [k.kind, k.records]));
  const ops = {};
  for (const step of replay.steps) if (step.operation) ops[step.operation] = (ops[step.operation] || 0) + 1;
  const menus = read('dataset/menus.json');
  const comments = read('dataset/full.json').orders.flatMap(o => o.rating && o.rating.text ? [o.rating.text] : []);
  const withdrawn = require(path.join(appDir, 'dataset/observed.cjs')).withdrawn(menus).list;
  const photos = read('gui/photos/PHOTOS.json'), minimal = read('fixtures/minimal.json'), collection = read('dataset/collection.json');
  const wide = photos.photos.filter(p => p.kind === 'restaurant'), onCards = photos.photos.filter(p => 'cell' in p), unpictured = photos.gaps.filter(g => /without a picture\.$/.test(g.reason));
  const cards = minimal.restaurants.filter(r => r.popular), groups = minimal.dishes.flatMap(d => d.option_groups || []), options = groups.flatMap(g => g.options), noted = minimal.dishes.filter(d => d.allergens && (d.allergens.contains.length || d.allergens.may_contain.length));
  const off = new Set(minimal.dishes.filter(d => d.listed === false).map(d => d.id)), orders = minimal.orders.filter(o => o.id.startsWith('o-h'));
  const { prices_not_shown: unpriced, prices_derived: derived, earlier_prices: prices, fees } = coverage.catalog;
  const fee = fees.delivery_fee_record, now = new Set(derived.dishes.filter(d => d.shown_on === coverage.catalog.represented_date).map(d => d.item_id));
  const perMonth = coverage.monthly.map(m => m.orders);
  const shown = key => coverage.real_share.shown.by_kind.find(k => k.key === key).collection_month;
  return {
    replay_steps: replay.steps.length,
    replay_tool_calls: replay.steps.filter(s => s.by !== 'infra').length,
    replay_infra_events: replay.steps.filter(s => s.by === 'infra').length,
    records: coverage.totals.records,
    distinct_dates: coverage.distinct_dates.coverage,
    dates_with_log: coverage.distinct_dates.global,
    images: run.screenshots,
    image_files: run.image_files,
    gui_sequences: sequences.length,
    gui_steps: steps,
    gui_checks: run.checks_passed,
    fixture_orders: fixture.orders,
    fixture_dates: fixture.distinct_dates,
    fixture_generated: fixture.by_source.generated,
    fixture_authored: fixture.by_source.authored,
    order_lines: kinds.order_line,
    refunds: kinds.refund,
    ratings: kinds.rating,
    line_reports: kinds.line_report,
    notices: kinds.notice,
    price_changes: ops['menu_item.price_changed'],
    listing_changes: ops['menu_item.listing_changed'],
    description_changes: ops['menu_item.description_changed'],
    section_changes: ops['menu_item.section_changed'],
    renames: ops['menu_item.renamed'],
    hours_changes: ops['restaurant.hours_changed'],
    rating_changes: ops['restaurant.rating_changed'],
    availability_changes: ops['menu_item.availability_changed'],
    dishes: menus.dishes.length + withdrawn.length,
    listed_dishes: menus.dishes.length,
    start_dishes: read('dataset/base.json').dishes.filter(d => d.listed !== false).length,
    comments: comments.length,
    wordings: new Set(comments).size,
    withdrawn_dishes: withdrawn.length,
    copies: menus.earlier.length,
    copies_not_used: coverage.catalog.earlier_observations.not_used.length,
    copies_fetched: menus.earlier.length + coverage.catalog.earlier_observations.not_used.length,
    copies_with_rate: menus.earlier.filter(copy => copy.service_fee_shown).length,
    orders_now: ordersAt('2026-11-24T12:30:00-05:00'),
    paused: replay.steps.filter(s => s.operation === 'restaurant.status_changed' && s.payload.status === 'paused').length,
    reopened: replay.steps.filter(s => s.operation === 'restaurant.status_changed' && s.payload.status === 'open').length,
    month_low: Math.min(...perMonth), month_high: Math.max(...perMonth),
    shown_prices: shown('prices').real, shown_descriptions: shown('descriptions').real, shown_dishes: shown('dishes').total,
    orders: kinds.order,
    price_observed: prices.observed_changes,
    price_derived: prices.derived_changes,
    history_delivered: orders.filter(o => o.status === 'delivered').length,
    history_rejected: orders.filter(o => o.cancellation && o.cancellation.reason === 'rejected').length,
    history_cancelled: orders.filter(o => o.cancellation && o.cancellation.reason === 'account_holder').length,
    photos: photos.photos.length,
    wide_photos: wide.length,
    menu_photos: photos.photos.length - wide.length - onCards.length,
    card_photos: onCards.length,
    photo_gaps: photos.gaps.filter(g => g.kind !== 'card_dishes').length,
    card_gaps: photos.gaps.find(g => g.kind === 'card_dishes').count,
    dishes_on_sale: menus.dishes.length + cards.reduce((sum, r) => sum + r.popular.length, 0),
    dishes_with_photo: photos.photos.length - wide.length,
    gaps_off_menu: photos.gaps.filter(g => off.has(g.id)).length,
    gaps_no_picture: unpictured.length,
    gaps_dishes: photos.gaps.filter(g => g.kind === 'dish' && !off.has(g.id) && !unpictured.includes(g)).length,
    fixture_records: read('contribution/dataset.json').expected_counts.records,
    restaurants: minimal.restaurants.length,
    cities: new Set(minimal.restaurants.map(r => r.city)).size,
    card_restaurants: cards.length,
    card_dishes: cards.reduce((sum, r) => sum + r.popular.length, 0),
    list_pages: collection.sources.find(s => s.source_id === 'src-dd-lists-2026').pages_with_cards,
    list_cards: collection.selection.cards,
    list_stores: collection.selection.stores,
    choosing_dishes: minimal.dishes.filter(d => (d.option_groups || []).length).length,
    choice_groups: groups.length,
    choices: options.length,
    paid_choices: options.filter(o => o.price_delta_cents).length,
    noted_dishes: noted.length,
    may_contain_dishes: noted.filter(d => d.allergens.may_contain.length).length,
    unpriced: unpriced.count,
    unpriced_free: unpriced.dishes.filter(d => d.available).length,
    unpriced_refused: unpriced.dishes.filter(d => !d.available).length,
    derived_dishes: derived.distinct_dishes,
    derived_now: now.size,
    derived_earlier: derived.distinct_dishes - now.size,
    derived_months: coverage.real_share.window.catalog_values.derived - coverage.real_share.derived_pickup_only,
    pickup_months: coverage.real_share.derived_pickup_only,
    pickup_prices: coverage.catalog.prices_pickup_only.count,
    plus_prices: coverage.catalog.prices_with_a_plus.count,
    plus_on_cards: coverage.catalog.prices_with_a_plus.on_the_cards,
    fee_stores: fee.stores_with_a_fee_on_a_card,
    fee_first_order: fee.first_order_offer.stores,
    fee_zero: fee.zero_fee.stores,
    fee_both: fee.both_texts,
  };
}

const COUNTS = [
  ['replay_steps', /([\d,]*\d) dated steps/g],
  ['replay_steps', /replay log's ([\d,]*\d) steps/g],
  ['replay_infra_events', /and ([\d,]*\d) Infra events/g],
  ['replay_tool_calls', /([\d,]*\d) tool calls by the account holder/g],
  ['records', /([\d,]*\d) dated records/g],
  ['distinct_dates', /loaded into the App on \*{0,2}([\d,]*\d)\*{0,2} distinct dates/g],
  ['fixture_orders', /([\d,]*\d) orders \([\d,]*\d generated, [\d,]*\d authored\)/g],
  ['fixture_generated', /[\d,]*\d orders \(([\d,]*\d) generated, [\d,]*\d authored\)/g],
  ['fixture_authored', /[\d,]*\d orders \([\d,]*\d generated, ([\d,]*\d) authored\)/g],
  ['images', /([\d,]*\d) images in [\d,]*\d files/g],
  ['image_files', /[\d,]*\d images in ([\d,]*\d) files/g],
  ['gui_sequences', /lists ([\d,]*\d) sequences/g],
  ['gui_sequences', /^\| GUI workflow sequences \| ([\d,]*\d) sequences/gm],
  ['gui_steps', /sequences \([^)]*\), ([\d,]*\d) steps/gm],
  ['gui_checks', /steps, ([\d,]*\d) checks passed/g],
  ['gui_checks', /([\d,]*\d) checks passed in the capture run/g],
  ['replay_infra_events', /and ([\d,]*\d) Infra events \(accept/g],
  ['price_changes', /([\d,]*\d) menu price changes/g],
  ['listing_changes', /([\d,]*\d) listing changes/g],
  ['listing_changes', /The ([\d,]*\d) listing changes are observed/g],
  ['description_changes', /([\d,]*\d) description changes/g],
  ['section_changes', /([\d,]*\d) section changes/g],
  ['hours_changes', /([\d,]*\d) hours changes/g],
  ['rating_changes', /([\d,]*\d) rating changes/g],
  ['availability_changes', /([\d,]*\d) synthetic availability changes/g],
  ['start_dishes', /([\d,]*\d) of the ([\d,]*\d) dishes are on the menu at that instant/g],
  ['fixture_dates', /authored\) on ([\d,]*\d) distinct dates/g],
  ['comments', /([\d,]*\d) comments use [\d,]*\d wordings/g],
  ['wordings', /[\d,]*\d comments use ([\d,]*\d) wordings/g],
  ['dishes', /[\d,]*\d of the ([\d,]*\d) dishes are on the menu at that instant/g],
  ['withdrawn_dishes', /([\d,]*\d) further dishes that archived copies/g],
  ['copies', /from the ([\d,]*\d) copies/g],
  ['copies', /the ([\d,]*\d) archived copies of/g],
];
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const N = '([\\d,]*\\d|' + WORDS.map(word => '[' + word[0].toUpperCase() + word[0] + ']' + word.slice(1)).join('|') + ')';
const phrase = (keys, text) => keys.map((key, at) => [key, new RegExp('(?<![\\w,.-])' + text.split('#').map((part, i, all) => part + (i === all.length - 1 ? '' : i === at ? N : N.replace('(', '(?:'))).join('') + '(?!\\w)', 'g')]);
COUNTS.push(
  ...phrase(['price_observed', 'price_derived'], '# observed(?:, where both observations of the dish print its price,)? and # derived'),
  ...phrase(['price_observed', 'price_derived'], '# are observed, because both observations print the price; # are derived'),
  ...phrase(['renames'], '# renames'),
  ...phrase(['orders', 'order_lines', 'refunds', 'ratings', 'line_reports', 'notices'], '# orders with # lines, # refunds, # ratings, # reported lines and # notices'),
  ...phrase(['fixture_generated', 'history_delivered', 'history_rejected', 'history_cancelled'], '# orders \\(# delivered, # rejected(?: by restaurants)?(?: and|,) # cancelled'),
  ...phrase(['photos'], 'The # photos are (?:illustrative|files in)'),
  ...phrase(['wide_photos', 'menu_photos', 'listed_dishes', 'card_restaurants'], 'All # restaurants with a whole menu have a wide photo, # of the # dishes on their menus have one, and each of the # other restaurants has one'),
  ...phrase(['wide_photos', 'menu_photos'], 'The # restaurants with a whole menu have a wide photo of \\d+ x \\d+, and # of their dishes a file'),
  ...phrase(['photos', 'wide_photos', 'menu_photos', 'card_photos'], '# photos: # wide ones for the restaurants with a whole menu, # of dishes on these menus, and # for the restaurants without a whole menu'),
  ...phrase(['dishes_on_sale', 'dishes_with_photo'], 'Of the # dishes on sale, # have a photo'),
  ...phrase(['photo_gaps', 'gaps_off_menu', 'gaps_no_picture', 'gaps_dishes'], 'each of the # dishes of the whole menus without one \\(# are off the menu, # DoorDash shows without a picture, and for # no free photo'),
  ...phrase(['card_gaps'], 'the # other dishes of the listed restaurants'),
  ...phrase(['fixture_records', 'restaurants', 'dishes', 'card_dishes', 'fixture_orders'], 'representative seed: # records, which are # restaurants, # dishes of whole menus, # dishes of the other restaurants and # orders'),
  ...phrase(['restaurants', 'cities'], '# restaurants in # cities'),
  ...phrase(['list_pages', 'list_cards', 'list_stores'], '# pages show # cards of # stores'),
  ...phrase(['choosing_dishes', 'choices', 'choice_groups'], '# dishes have choices, # options in # groups'),
  ...phrase(['paid_choices'], 'page prints the price \\(# options\\)'),
  ...phrase(['noted_dishes', 'may_contain_dishes'], 'allergen notes on # dishes of the whole menus, from the nine major US food allergens, # of them'),
  ...phrase(['dishes'], '[Tt]he catalog(?:ue)? now has # dishes'),
  ...phrase(['unpriced'], '# dishes (?:(?:carry|had|have|show) no (?:printed )?price|a page shows without a price)'),
  ...phrase(['unpriced_free', 'unpriced_refused'], '# (?:are listed as|stay) free,? and # cannot be ordered'),
  ...phrase(['derived_dishes'], '# dishes (?:had|have|show|a page prices|were priced at some point) only (?:a|in a) two-for offer'),
  ...phrase(['derived_now', 'derived_earlier'], '# on the pages of December 8, 2026, # in earlier copies'),
  ...phrase(['derived_months', 'pickup_months'], '# dish-months from a two-for offer and # from a page with Pickup chosen'),
  ...phrase(['pickup_prices'], '# (?:dishes )?only with Pickup chosen'),
  ...phrase(['pickup_prices'], '# prices (?:stand|that stand) only on a page with Pickup chosen'),
  ...phrase(['plus_prices', 'plus_on_cards'], '# prices are printed with a plus, # of them for dishes of a listed restaurant'),
  ...phrase(['copies'], '# (?:Internet Archive|archived) copies'),
  ...phrase(['copies'], '# raw Internet Archive copies'),
  ...phrase(['copies_with_rate'], '(?<!every )# of the [a-z]+ archived copies'),
  ...phrase(['copies_fetched'], '# copies were fetched in all'),
  ...phrase(['copies_not_used'], '# were read and not used'),
  ...phrase(['withdrawn_dishes'], '# (?:dishes (?:more )?)?that (?:only )?an archived copy'),
  ...phrase(['withdrawn_dishes'], '# (?:more|further) dishes (?:stand on|that) archived copies of'),
  ...phrase(['withdrawn_dishes'], '(?:[Tt]hose|each of the) # dishes (?:are catalogue rows|that only a copy lists|an archived copy lists)'),
  ...phrase(['dates_with_log'], '# (?:when|with) the replay log'),
  ...phrase(['notices'], '[Nn]o Mail history for (?:the|its) # notices'),
  ...phrase(['fixture_orders'], 'all # orders, including'),
  ...phrase(['fixture_generated'], '# synthetic orders to July'),
  ...phrase(['orders_now'], 'At 12:30 on 24 November 2026 the account has # orders'),
  ...phrase(['paused', 'reopened'], '# restaurant pauses and # reopenings'),
  ...phrase(['month_low', 'month_high'], '# to # orders in (?:every|each) month'),
  ...phrase(['shown_prices', 'shown_dishes'], '# of # prices are real'),
  ...phrase(['shown_descriptions', 'shown_dishes'], '# of # descriptions are real'),
  ...phrase(['fee_stores'], 'cards of # stores carry a fee text'),
  ...phrase(['fee_first_order', 'fee_zero', 'fee_both'], '# show(?:ing)? the first-order offer, # “?"?\\$0 delivery fee”?"? and # of them both'),
);
const PROSE = [...DOCS, 'docs/validation/plateway-v1.0.0.json', 'apps/plateway/README.md', 'apps/plateway/app.json', 'apps/plateway/contribution/dataset.json', 'apps/plateway/gui/README.md', 'apps/plateway/gui/src/app.js', 'apps/plateway/evidence/layout/README.md'];
const number = text => WORDS.includes(text.toLowerCase()) ? WORDS.indexOf(text.toLowerCase()) : Number(text.replace(/,/g, ''));

function countProblems(held = new Set()) {
  const want = figures(), out = [];
  for (const doc of PROSE) {
    const text = fs.readFileSync(path.join(root, doc), 'utf8');
    for (const [key, re] of COUNTS) for (const m of text.matchAll(re)) {
      held.add(key);
      if (number(m[1]) === want[key]) continue;
      out.push(doc + ' line ' + text.slice(0, m.index).split('\n').length + ': ' + key + ' is ' + want[key].toLocaleString('en-US') + ', not ' + m[1]);
    }
  }
  return out;
}

const SHARE = /(\d+\.\d)% observed or inferred \((\d+\.\d)% observed\) and (\d+\.\d)% assumed from (\d{4}-\d{2})/g;
const HEADLINE = /Over the whole window ([\d,]*\d) of ([\d,]*\d) counted catalog values \((\d+\.\d)%\) are observed and ([\d,]*\d) \((\d+\.\d)%\) inferred, (\d+\.\d)% together/g;
const BOTH = /\((\d+\.\d)% observed, (\d+\.\d)% observed or inferred\)/g;

function shareProblems() {
  const coverage = JSON.parse(fs.readFileSync(path.join(appDir, 'dataset/COVERAGE.json'), 'utf8'));
  const pct = (n, total) => total ? (100 * n / total).toFixed(1) : '0.0';
  const months = new Map(coverage.real_share.monthly.map(m => [m.month, m.catalog_values]));
  const points = [];
  let last = null;
  for (const m of coverage.real_share.monthly) {
    const v = m.catalog_values, now = [pct(v.observed_or_inferred, v.total), pct(v.observed, v.total), pct(v.assumed, v.total)].join('/');
    if (now !== last) points.push(m.month);
    last = now;
  }
  const out = [];
  for (const doc of DOCS) {
    const text = fs.readFileSync(path.join(root, doc), 'utf8');
    const said = [];
    for (const m of text.matchAll(SHARE)) {
      const line = doc + ' line ' + text.slice(0, m.index).split('\n').length;
      said.push(m[4]);
      const v = months.get(m[4]);
      if (!v) { out.push(line + ': ' + m[4] + ' is not a month of the share table'); continue; }
      const want = [pct(v.observed_or_inferred, v.total), pct(v.observed, v.total), pct(v.assumed, v.total)];
      if (m[1] !== want[0] || m[2] !== want[1] || m[3] !== want[2]) out.push(line + ': ' + m[4] + ' is ' + want[0] + '% observed or inferred (' + want[1] + '% observed) and ' + want[2] + '% assumed, not ' + m[1] + '% / ' + m[2] + '% / ' + m[3] + '%');
    }
    if (said.length && said.join(',') !== points.join(',')) out.push(doc + ': the months where the share changes are ' + points.join(', ') + ', the report lists ' + said.join(', '));
    const w = coverage.real_share.window.catalog_values;
    for (const m of text.matchAll(HEADLINE)) {
      const line = doc + ' line ' + text.slice(0, m.index).split('\n').length;
      const want = [String(w.observed), String(w.total), pct(w.observed, w.total), String(w.inferred), pct(w.inferred, w.total), pct(w.observed_or_inferred, w.total)];
      const says = [m[1], m[2], m[3], m[4], m[5], m[6]].map(x => x.replace(/,/g, ''));
      if (want.join('|') !== says.join('|')) out.push(line + ': the window figures are ' + want.join(', ') + ', the report says ' + says.join(', '));
    }
    for (const m of text.matchAll(BOTH)) {
      const want = [pct(w.observed, w.total), pct(w.observed_or_inferred, w.total)];
      if (m[1] !== want[0] || m[2] !== want[1]) out.push(doc + ' line ' + text.slice(0, m.index).split('\n').length + ': the window shares are ' + want.join('% and ') + '%, the report says ' + m[1] + '% and ' + m[2] + '%');
    }
  }
  return out;
}

const FEE_CLAIMS = [/standard (?:delivery )?fee (?:is shown|appears) only/g, /fee[^.|]{0,80}signed-in checkout/g, /other stores['’] cards/g, /no card[^.|]{0,60} standard amount/g, /five of them appear as store cards/g, /\$(?:0\.99|1\.99|2\.99)[^|\n]{0,40}delivery fee/g];
const FEE_DOCS = [...PROSE, 'apps/plateway/dataset/COVERAGE.md', 'apps/plateway/dataset/COVERAGE.json', 'apps/plateway/dataset/FIXTURE_COVERAGE.md'];

const FEE_SENTENCE = { 'apps/plateway/dataset/COVERAGE.md': 1, 'apps/plateway/app.json': 1, 'apps/plateway/README.md': 1, 'apps/plateway/contribution/dataset.json': 1, 'apps/plateway/evidence/README.md': 4, 'docs/validation/plateway-v1.0.0.md': 1, 'docs/validation/plateway-v1.0.0.json': 1 };

function feeProblems() {
  const out = [];
  const sentence = JSON.parse(fs.readFileSync(path.join(appDir, 'dataset/COVERAGE.json'), 'utf8')).catalog.fees.delivery_fee_sentence;
  for (const [doc, want] of Object.entries(FEE_SENTENCE)) {
    const times = fs.readFileSync(path.join(root, doc), 'utf8').split(sentence).length - 1;
    if (times !== want) out.push(doc + ': gives the delivery-fee sentence of dataset/COVERAGE.json ' + times + ' times, not ' + want);
  }
  for (const doc of FEE_DOCS) {
    const text = fs.readFileSync(path.join(root, doc), 'utf8');
    for (const re of FEE_CLAIMS) for (const m of text.matchAll(re)) out.push(doc + ' line ' + text.slice(0, m.index).split('\n').length + ': “' + m[0] + '” is not what the saved sessions show (dataset/COVERAGE.json, catalog.fees.delivery_fee_record)');
  }
  return out;
}

const RECORD = 'docs/validation/plateway-v1.0.0.json';
const COPY_FIELDS = ['restaurant_id', 'source_id', 'name', 'represented_date', 'retrieved_on', 'sha256', 'dishes', 'december_dishes_listed', 'december_dishes_same_price', 'december_dishes_other_price', 'december_dishes_not_listed', 'dishes_not_on_the_december_menu', 'next_observation', 'change_date', 'dishes_withdrawn_at_the_change_date', 'dishes_added_at_the_change_date', 'december_dishes_other_description'];

const history = seed => (days => [days[0], days[days.length - 1]])(seed.orders.filter(o => o.id.startsWith('o-h')).map(o => o.placed_at.slice(0, 10)).sort());

function recordFigures() {
  const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
  const c = read('dataset/COVERAGE.json'), fixture = read('dataset/FIXTURE_COVERAGE.json'), minimal = read('fixtures/minimal.json');
  const now = figures(), catalog = c.catalog, share = c.real_share, whole = share.window.catalog_values;
  const percent = (n, total) => total ? Number((100 * n / total).toFixed(1)) : 0;
  const months = key => Object.fromEntries(share.monthly.map(m => [m.month, percent(m.catalog_values[key], m.catalog_values.total)]));
  const late = c.partitions.find(p => p.partition.includes('at or after'));
  const D = 'delivery_dataset.', K = D + 'catalog.', S = D + 'real_share.';
  return {
    'fixture.orders': minimal.orders.length, 'fixture.history_orders': now.fixture_generated, 'fixture.history_range': history(minimal), 'fixture.dishes': minimal.dishes.length, 'fixture.notices': minimal.notices.length,
    'fixture.december_dishes': now.listed_dishes, 'fixture.withdrawn_dishes': now.withdrawn_dishes,
    'fixture_coverage.orders': fixture.orders, 'fixture_coverage.distinct_dates': fixture.distinct_dates, 'fixture_coverage.by_source': fixture.by_source, 'fixture_coverage.months_with_orders': fixture.months_with_orders,
    'runs.0.coverage_check.records': now.records, 'runs.0.coverage_check.distinct_dates': { coverage: c.distinct_dates.coverage, basis: c.distinct_dates.coverage_basis, with_replay_log: c.distinct_dates.global },
    'runs.0.coverage_check.earliest': c.earliest, 'runs.0.coverage_check.latest': c.latest,
    [D + 'records']: now.records, [D + 'by_kind']: { orders: now.orders, order_lines: now.order_lines, refunds: now.refunds, ratings: now.ratings, line_reports: now.line_reports, notices: now.notices },
    [D + 'replay_steps']: now.replay_steps, [D + 'earliest']: c.earliest, [D + 'latest']: c.latest, [D + 'gaps']: c.gaps,
    [D + 'provenance.synthetic']: c.provenance.synthetic, [D + 'provenance.records_at_or_after_reference_clock']: late.records,
    [D + 'loading.seed_ids']: c.loading.instants.map(i => i.seed_id), [D + 'loading.orders_read_back']: c.loading.instants.map(i => i.orders_listed), [D + 'loading.timers_committed']: c.loading.instants.map(i => i.timers_committed),
    [D + 'distinct_dates']: { coverage: c.distinct_dates.coverage, basis: c.distinct_dates.coverage_basis, with_replay_log: c.distinct_dates.global, note: c.distinct_dates.coverage_note },
    [D + 'sha256']: Object.fromEntries(['dataset/base.json', 'dataset/replay.json', 'dataset/full.json', 'dataset/menus.json', 'dataset/COVERAGE.json', 'dataset/COVERAGE.md', 'contribution/dataset.json'].map(file => [file, sha256('apps/plateway/' + file)])),
    [K + 'dishes']: now.dishes, [K + 'december_dishes']: now.listed_dishes, [K + 'withdrawn_dishes']: now.withdrawn_dishes,
    [K + 'earlier_observations']: catalog.earlier_observations.copies.map(copy => Object.fromEntries(COPY_FIELDS.map(key => [key, copy[key]]))),
    [K + 'change_date_rule']: catalog.earlier_observations.rule, [K + 'match']: catalog.earlier_observations.match,
    [K + 'price_changes']: { total: catalog.earlier_prices.changes, observed: now.price_observed, derived: now.price_derived, between_distant_observations: catalog.earlier_observations.between_distant_observations },
    [K + 'menu_over_time.steps']: now.listing_changes, [K + 'menu_over_time.synthetic_sold_out_steps']: catalog.menu_over_time.synthetic_sold_out_steps,
    [K + 'other_changes']: { descriptions: now.description_changes, sections: now.section_changes, names: now.renames, hours: now.hours_changes, store_ratings: now.rating_changes },
    [K + 'prices_not_shown']: { dishes: now.unpriced, free: now.unpriced_free, refused: now.unpriced_refused },
    [K + 'prices_derived']: { dishes: now.derived_dishes, on_the_december_pages: now.derived_now, in_earlier_copies_only: now.derived_earlier, dish_months: now.derived_months },
    [K + 'prices_seen_only_with_pickup_chosen']: { prices: now.pickup_prices, dish_months: now.pickup_months }, [K + 'prices_with_a_plus']: { dishes: now.plus_prices, of_listed_restaurants: now.plus_on_cards },
    [K + 'delivery_fee_record']: catalog.fees.delivery_fee_record,
    [S + 'rule']: share.rule, [S + 'catalog_values_observed_or_inferred_percent']: months('observed_or_inferred'), [S + 'catalog_values_observed_percent']: months('observed'), [S + 'catalog_values_assumed_percent']: months('assumed'),
    [S + 'window']: { observed: whole.observed, inferred: whole.inferred, assumed: whole.assumed, derived: whole.derived, observed_or_inferred: whole.observed_or_inferred, counted: whole.total, observed_percent: percent(whole.observed, whole.total), inferred_percent: percent(whole.inferred, whole.total), observed_or_inferred_percent: percent(whole.observed_or_inferred, whole.total) },
  };
}

function recordProblems() {
  const record = JSON.parse(fs.readFileSync(path.join(root, RECORD), 'utf8')), out = [];
  for (const [at, want] of Object.entries(recordFigures())) {
    const says = at.split('.').reduce((value, key) => value === undefined || value === null ? undefined : value[key], record);
    if (JSON.stringify(says) === JSON.stringify(want)) continue;
    const short = value => { const text = JSON.stringify(value); return text === undefined ? 'nothing' : text.length > 120 ? text.slice(0, 117) + '…' : text; };
    out.push(RECORD + ': ' + at + ' is ' + short(want) + ', not ' + short(says));
  }
  return out;
}

const CHANGE_LIST = /([A-Z][A-Za-z' &]+?) ((?:\d{4}-\d{2}-\d{2}, )*\d{4}-\d{2}-\d{2})(?=[;.] )/g;

function changeDateProblems() {
  const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
  const replay = read('dataset/replay.json'), fixture = read('fixtures/minimal.json');
  const shop = new Map(fixture.dishes.map(d => [d.id, d.restaurant_id]));
  const name = new Map(fixture.restaurants.map(r => [r.id, r.name]));
  const dates = new Map();
  const add = (id, at) => { if (!dates.has(id)) dates.set(id, new Set()); dates.get(id).add(at.slice(0, 10)); };
  for (const step of replay.steps) {
    if (!step.operation || step.operation === 'menu_item.availability_changed') continue;
    if (step.operation.startsWith('menu_item.')) { const id = shop.get(step.payload.item_id); if (id) add(id, step.at); }
    else if (/^restaurant\.(hours|rating)_changed$/.test(step.operation)) add(step.payload.restaurant_id, step.at);
  }
  const measured = new Map();
  for (const [id, set] of dates) measured.set(name.get(id), [...set].sort());
  const out = [];
  for (const doc of DOCS) {
    const text = fs.readFileSync(path.join(root, doc), 'utf8');
    for (const m of text.matchAll(CHANGE_LIST)) {
      const want = measured.get(m[1].trim());
      if (!want) continue;
      const said = m[2].split(', ');
      const extra = said.filter(d => !want.includes(d));
      if (extra.length) out.push(doc + ' line ' + text.slice(0, m.index).split('\n').length + ': ' + m[1].trim() + ' has no observed change on ' + extra.join(', '));
    }
  }
  return out;
}

const CAPTURES = ['evidence/reference/doordash/captures.json', 'evidence/reference/doordash/captures-signed-in.json'];
const CITED = /\[([0-9a-z][0-9a-z-]*)\]\(reference\/doordash\/([0-9a-z-]+\.jpg)\)((?:, \[[0-9a-z-]+\]\(reference\/doordash\/[0-9a-z-]+\.jpg\))*)[^<\n]{0,8}<sub>\((.*?)\)<\/sub>/g;
const WHAT = /covered: (.*)$|nothing covered/;

function captionProblems() {
  const records = new Map();
  for (const file of CAPTURES) for (const one of JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8')).captures) records.set(one.file, one);
  const index = fs.readFileSync(path.join(appDir, 'evidence/README.md'), 'utf8');
  const out = [], seen = new Set();
  for (const m of index.matchAll(CITED)) {
    const files = [m[2], ...[...m[3].matchAll(/reference\/doordash\/([0-9a-z-]+\.jpg)/g)].map(one => one[1])];
    const line = 'evidence/README.md line ' + index.slice(0, m.index).split('\n').length;
    const said = WHAT.exec(m[4]);
    if (!said) { out.push(line + ': ' + files.join(', ') + ' has no "covered:" or "nothing covered" in its caption'); continue; }
    const covered = said[1] ? said[1].split('; ').map(one => one.trim()) : [];
    for (const file of files) {
      seen.add(file);
      const record = records.get(file);
      if (!record) { out.push(line + ': ' + file + ' is in no record'); continue; }
      const masked = record.masked.map(one => one.replace(/, covered with solid grey$/, '').replace(/, covered.*$/, ''));
      const missing = masked.filter(one => !covered.some(said => one.startsWith(said) || said.startsWith(one.slice(0, 20))));
      const extra = covered.filter(said => !masked.some(one => one.startsWith(said) || said.startsWith(one.slice(0, 20))));
      if (missing.length || extra.length) out.push(line + ': ' + file + ' is recorded as covering [' + masked.join('; ') + '], the caption says [' + covered.join('; ') + ']');
      const pixels = record.pixels[0] + ' × ' + record.pixels[1] + ' px';
      if (!m[4].includes(pixels)) out.push(line + ': ' + file + ' is ' + pixels + ', the caption says otherwise');
    }
  }
  for (const file of records.keys()) if (!seen.has(file) && fs.existsSync(path.join(appDir, 'evidence/reference/doordash', file)) === false) out.push(file + ': recorded but not in the package');
  return out;
}

const IMAGES = 'evidence/reference/doordash';

function jpegPixels(bytes) {
  for (let i = 2; i + 9 < bytes.length;) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1], length = bytes.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)];
    if (marker === 0xda) return null;
    i += 2 + length;
  }
  return null;
}

function captureProblems() {
  const out = [];
  for (const file of CAPTURES) {
    for (const one of JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8')).captures) {
      const image = path.join(appDir, IMAGES, one.file);
      if (!fs.existsSync(image)) { out.push(file + ': ' + one.file + ' is recorded but not in the package'); continue; }
      const bytes = fs.readFileSync(image);
      const digest = crypto.createHash('sha256').update(bytes).digest('hex');
      if (digest !== one.sha256) out.push(file + ': ' + one.file + ' is `' + digest.slice(0, 12) + '…`, the record says `' + String(one.sha256).slice(0, 12) + '…`');
      const pixels = jpegPixels(bytes);
      if (!pixels) out.push(file + ': ' + one.file + ' carries no size of its own');
      else if (pixels[0] !== one.pixels[0] || pixels[1] !== one.pixels[1]) out.push(file + ': ' + one.file + ' is ' + pixels[0] + ' × ' + pixels[1] + ' px, the record says ' + one.pixels[0] + ' × ' + one.pixels[1] + ' px');
    }
  }
  return out;
}

const SEED = /plateway-delivery-asof-[0-9A-Za-z.-]+/g;
const SEED_DOCS = [...DOCS, 'docs/validation/plateway-v1.0.0.json'];

function seedProblems() {
  const held = new Set();
  const pages = JSON.parse(fs.readFileSync(path.join(appDir, 'evidence/dataset-pages/pages.json'), 'utf8'));
  for (const one of JSON.stringify(pages).matchAll(SEED)) held.add(one[0]);
  const coverage = JSON.parse(fs.readFileSync(path.join(appDir, 'dataset/COVERAGE.json'), 'utf8'));
  for (const one of JSON.stringify(coverage).matchAll(SEED)) held.add(one[0]);
  const out = [];
  for (const doc of SEED_DOCS) {
    const text = fs.readFileSync(path.join(root, doc), 'utf8');
    for (const m of text.matchAll(SEED)) {
      if (held.has(m[0])) continue;
      out.push(doc + ' line ' + text.slice(0, m.index).split('\n').length + ': ' + m[0] + ' is in no generated record');
    }
  }
  return out;
}

const DIGEST_DOCS = ['README.md', 'gui/README.md', 'gui/run.json', 'mail/README.md', 'mail/demo.json', 'dataset-pages/README.md', 'dataset-pages/pages.json', 'layout/README.md'].map(file => 'apps/plateway/evidence/' + file).concat(['docs/validation/plateway-v1.0.0.md', RECORD]);
const LOAD_DIGEST = /load[ _]digest\W{0,20}(?:sha256\W{0,6})?([0-9a-f]{64})(?:\W{0,12}files\W{0,4}(\d+)|`? over ([\d,]*\d) files|[^|\n]{0,300}? the ([\d,]*\d) files Core and the Host load)?/gi;

function digestProblems() {
  const now = runtimeDigest(appDir), out = [];
  for (const file of DIGEST_DOCS) {
    const quoted = [...fs.readFileSync(path.join(root, file), 'utf8').matchAll(LOAD_DIGEST)];
    if (!quoted.length) out.push(file + ': gives no App load digest');
    for (const [, digest, ...counts] of quoted) {
      if (digest !== now.sha256) out.push(file + ': the App load digest is `' + now.sha256.slice(0, 12) + '…`, not `' + digest.slice(0, 12) + '…`');
      const files = counts.find(Boolean);
      if (files && Number(files.replace(/,/g, '')) !== now.files) out.push(file + ': the App load digest covers ' + now.files + ' files, not ' + files);
    }
  }
  return out;
}

if (require.main === module) {
  const out = [...hashProblems(), ...countProblems(), ...shareProblems(), ...changeDateProblems(), ...captionProblems(), ...captureProblems(), ...seedProblems(), ...feeProblems(), ...recordProblems(), ...digestProblems()];
  for (const problem of out) console.error(problem);
  if (out.length) { console.error(out.length + ' figures do not match the generated files'); process.exitCode = 1; }
  else console.log('ok: the quoted hashes and figures match the generated files');
}

module.exports = { hashProblems, countProblems, shareProblems, changeDateProblems, captionProblems, captureProblems, seedProblems, feeProblems, recordProblems, recordFigures, digestProblems, figures, COUNTS, DOCS, NAMES, RECORD };
