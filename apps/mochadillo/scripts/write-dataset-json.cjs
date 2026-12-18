'use strict';
// Builds contribution/dataset.json from repository files only (data/sources/*.json, data/default-seed.json, evidence/coverage-report.json),
// validates it and writes it atomically. Usage: node scripts/write-dataset-json.cjs [--dry] (--dry validates and prints, writes nothing).
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..'), dry = process.argv.includes('--dry');
const src = f => JSON.parse(fs.readFileSync(path.join(pkg, 'data/sources', f), 'utf8'));
const current = JSON.parse(fs.readFileSync(path.join(pkg, 'contribution/dataset.json'), 'utf8'));
const toast = src('toast-prices.json'), usda = src('usda-kcal.json'), fda = src('fda-allergens.json'), opm = src('opm-holidays.json'), osm = src('osm-hours.json');
const art = (j, id) => j.artifacts.find(a => a.artifact_id === id);
const OUTPUT_TERMS = 'The owner dedicates the drafted text, with the rest of the synthetic data, under CC0 1.0.';
const seedExists = fs.existsSync(path.join(pkg, 'data/default-seed.json'));
// Measured counts come from evidence/coverage-report.json, used only when it describes the current data/default-seed.json (same SHA-256).
const crypto = require('node:crypto');
const seedSha = seedExists ? crypto.createHash('sha256').update(fs.readFileSync(path.join(pkg, 'data/default-seed.json'))).digest('hex') : null;
const covPath = path.join(pkg, 'evidence/coverage-report.json');
const cov = fs.existsSync(covPath) ? JSON.parse(fs.readFileSync(covPath, 'utf8')) : null;
const delivered = cov && seedSha ? cov.seeds.find(x => x.seed.path === 'apps/mochadillo/data/default-seed.json' && x.seed.sha256 === seedSha) || null : null;
const hc = delivered ? delivered.history_checks : null;
const cites = k => hc ? hc.mixed_fields_checked[k] : null;
const citedText = (k, noun) => hc ? ' In the delivered seed ' + (cites(k) === 0 ? 'none of the ' + hc.mixed_fields_of[k] + ' ' + noun + ' cites it yet.' : cites(k) + ' of ' + hc.mixed_fields_of[k] + ' ' + noun + ' cite it.') : '';
const osmFact = osm.facts[0], ov = art(osm, 'overpass-response'), oc = art(osm, 'osm-copyright-page');
const fdcFiles = usda.artifacts.filter(a => a.release);
const sets = {foundation_food:0, sr_legacy_food:0, survey_fndds_food:0};
for (const f of usda.facts) sets[f.data_type]++;

const d = {
  schema_version:'pale.dataset.v1', dataset_id:'mochadillo-maren', version:'1.0.0',
  description:'Order-ahead, loyalty and gift-card history of one customer (Maren Holt, office manager at the fictional Fairgrove, fairgrove.example) at Mochadillo, a fictional 10-store coffee chain in the ' +
    'Alder Springs metro (America/Denver, US cents), 2025-01-01 to 2026-12-31 with activity up to the clock 2026-12-03T07:40:00-07:00. The records the package loads (app.json fixtures.seed) are the ' +
    'hand-written smoke fixture fixtures/minimal.json (source authored). The evaluation dataset is data/default-seed.json (source evaluation-dataset), loaded with env.load_seed and a copy of this file ' +
    'whose expected_counts.records is records(seed).length; scripts/coverage-report.cjs counts only that delivered seed and the slices scripts/slice-seed.cjs generates (evidence/coverage-report.json). ' +
    'A record with a sourced field is mixed (source ID on the field: stores[].weekly_source_id, menu.price_lists[].sources, menu.ingredients[].source_id with fdc_id, calendar[].source_id); ' +
    'scripts/fetch-anchors.cjs keeps each source fact in data/sources/*.json with URL, terms, retrieval date and SHA-256, and scripts/check-dataset.cjs checks every mixed field against it. ' +
    'Licence split: code (scripts, src, gui, tests, examples) MIT (LICENSE); all synthetic records and all text, hand-written or LLM-drafted, CC0 1.0; the weekly hours of stores that cite ' +
    'osm-opening-hours (stores[].weekly with weekly_source_id set) and the aggregate data/sources/osm-hours.json, a derived database kept as its own file, ODbL 1.0 with the attribution ' +
    '"© OpenStreetMap contributors"; source facts keep their sources\' terms: Toast median prices (facts only), USDA FoodData Central energy values (CC0 1.0), FDA allergen names and OPM holiday ' +
    'dates (U.S. Government works). No real person\'s data; every address and link uses .example; no third-party menus, logos or media, and no third-party text except the two ' +
    'search-tool summaries kept verbatim in data/sources/toast-prices.json as the hashed artifacts of two pages that refuse scripts (outside the MIT and CC0 grants).',
  record_source_ids:['authored', 'evaluation-dataset', 'bulk-text', 'toast-menu-price-monitor', 'toast-restaurant-trends-report', 'usda-fdc', 'fda-major-allergens', 'opm-federal-holidays', 'osm-opening-hours'],
  sources:[
    current.sources.find(s => s.source_id === 'authored'),
    {source_id:'evaluation-dataset', kind:'synthetic',
      description:'Evaluation dataset data/default-seed.json: two years of Maren Holt\'s account (orders and office runs, register purchases, points lots and ledger, offers, credits, gift cards, ' +
        'card transactions, eGifts, saved orders, App history) built by a day-by-day simulation that calls the App\'s own handlers and engines, so totals, taxes, ledgers and balances agree, with ' +
        'hand-written storyline records for the decisive facts (Ruth\'s usual, the Thursday team run, the expiring June lots, the lost card, the birthday reward). Fixed RNG streams seeded per day, ' +
        'so a run stopped at an earlier clock is an exact prefix (scripts/slice-seed.cjs --clock). Its sourced fields cite the collected sources below. ' +
        (seedExists ? 'Coverage, partitions and history checks: evidence/coverage-report.json.' : 'Generated in round R3; its coverage report (evidence/coverage-report.json) is produced from the delivered seed.'),
      uri:null, license:'CC0-1.0 (ODbL 1.0 for stores[].weekly where weekly_source_id is osm-opening-hours)', usage:'permitted', collection:null,
      generation:{method:'scripted day-by-day simulation through the App\'s handlers and engines with fixed seeds, plus a hand-written storyline', tool:'apps/mochadillo/scripts/generate-dataset.cjs',
        tool_version:'1.0.0', seed:'mochadillo-dataset-v1',
        parameters:{clock:'2026-12-03T07:40:00-07:00', time_zone:'America/Denver', coverage_window:'2025-01-01/2026-12-31', default_seed:'apps/mochadillo/data/default-seed.json',
          slices:'apps/mochadillo/scripts/slice-seed.cjs --clock <instant> (2025-06-30, 2026-01-15, 2026-07-01; not committed)',
          coverage_report:'apps/mochadillo/scripts/coverage-report.cjs -> evidence/coverage-report.json, evidence/coverage-report.md',
          history_checks:'apps/mochadillo/scripts/check-dataset.cjs <seed> [--clock ISO]',
          storyline:'Fairgrove\'s office renovation (July to October 2026) lowers order volume in those months; the Thursday runs at Larch & 3rd resume on 2026-11-05.'}}},
    {source_id:'bulk-text', kind:'synthetic',
      description:'Bulk text: item and store descriptions, offer titles, descriptions and terms, calendar notes, closure reasons, report notes and eGift messages, keyed by stable record IDs in ' +
        'data/text/bank.json with one brief per text field in data/text/briefs.json. The planned text (10,000-15,000 words, once) is drafted by deepseek-v4.1-flash ' +
        'from the per-record briefs, with model ID, date, prompts and hashes stored (data/prompts/drafting/); the drafted bank (2026-12-02; 315 texts, 11,999 words) replaced ' +
        'the provisional generator text, changing only the 315 text values of data/default-seed.json. Decisive storyline text is hand-written. Output terms: ' + OUTPUT_TERMS,
      uri:null, license:'CC0-1.0', usage:'permitted', collection:null,
      generation:{method:'LLM drafting from per-record briefs in batches of 8-16, each text checked against its brief and the drafted bank (re-check: apps/mochadillo/scripts/check-text.cjs --check)', tool:'deepseek-v4.1-flash',
        tool_version:'deepseek-v4.1-flash', seed:null,
        parameters:{model:'deepseek-v4.1-flash', briefs:'apps/mochadillo/data/text/briefs.json', bank:'apps/mochadillo/data/text/bank.json', status:'drafted 2026-12-02: 315 of 315 texts, 11,999 words', prompts:'apps/mochadillo/data/prompts/drafting/', log:'apps/mochadillo/data/prompts/drafting/draft-log.json',
          output_terms:OUTPUT_TERMS}}},
    {source_id:'toast-menu-price-monitor', kind:'collected',
      description:'Toast Menu Price Monitor data pages (coffee prices; cold brew prices: ' + toast.facts.find(f => f.fact_id === 'toast-cold-brew-m-2026-10').url + '): US median prices of a regular hot ' +
        'coffee ($3.79, +6.2% on a year) and a cold brew ($5.75, +4.0%) in October 2026 give itm-drip M and itm-cold-brew M in pl-2026-10, and round(median / (1 + yearly change)) gives 357 and 553 cents ' +
        'in pl-2025-10, matching the October 2025 medians a news report of Toast data gave on 2025-11-13 (' + art(toast, 'oct-2025-report-page').url + ', HTTP 200, SHA-256 ' + art(toast, 'oct-2025-report-page').sha256 + '). ' +
        'Both pages answered HTTP 403 to scripts on 2026-12-02 (as on 2026-11-29), so the figures come from search-tool text stored verbatim in data/sources/toast-prices.json; the hashed artifacts are ' +
        'those search summaries (coffee SHA-256 ' + art(toast, 'toast-coffee-search-summary').sha256 + ', cold brew SHA-256 ' + art(toast, 'toast-cold-brew-search-summary').sha256 + '). ' +
        'Confirmation against the pages is pending until the reference capture. Facts only; no text, table or page is redistributed. Mixed fields: menu.price_lists[].sources.',
      uri:toast.facts[0].url, license:'Copyrighted (Toast, Inc.); published median prices used as facts only', usage:'permitted',
      collection:{method:'apps/mochadillo/scripts/fetch-anchors.cjs: page request recorded with its HTTP status (403); facts read from a web-search answer kept verbatim and hashed', collected_at:art(toast, 'toast-coffee-search-summary').page_checked_at},
      generation:null},
    {source_id:'toast-restaurant-trends-report', kind:'collected',
      description:'Toast Restaurant Trends Report as reported by Daily Coffee News on 2026-03-11: median price of a regular drip coffee $3.65 (+4.3% on February 2025) and of a cold brew $5.58 (+4.1%), ' +
        'giving itm-drip M and itm-cold-brew M in pl-2026-02 (365, 558 cents) and, by round(median / (1 + change)), in pl-2025-01 (350, 536 cents). Page fetched with HTTP 200, SHA-256 ' +
        art(toast, 'toast-report-page').sha256 + ' (' + art(toast, 'toast-report-page').bytes + ' bytes), not redistributed. Facts only. Mixed fields: menu.price_lists[].sources.',
      uri:art(toast, 'toast-report-page').url, license:'Copyrighted (news report of Toast data); two medians and their changes used as facts only', usage:'permitted',
      collection:{method:'apps/mochadillo/scripts/fetch-anchors.cjs: HTTPS page, figures matched in the page text', collected_at:art(toast, 'toast-report-page').fetched_at}, generation:null},
    {source_id:'usda-fdc', kind:'collected',
      description:'USDA FoodData Central: energy (kcal per 100 g, and per 100 ml for liquids from each food\'s own FDC portion weight) of ' + usda.facts.length + ' generic base foods of a coffee menu with ' +
        'their FDC IDs (' + sets.foundation_food + ' Foundation Foods of the October 2026 release, ' + sets.sr_legacy_food + ' SR Legacy, ' + sets.survey_fndds_food + ' FNDDS 2021-2023 where Foundation Foods has no ' +
        'such food or no volume portion), stored in data/sources/usda-kcal.json. Files: ' + fdcFiles.map(a => a.url.split('/').pop() + ' (SHA-256 ' + a.sha256 + ')').join(', ') + '; licence statement on ' +
        art(usda, 'fdc-licence-page').url + ' (SHA-256 ' + art(usda, 'fdc-licence-page').sha256 + '). Archives not redistributed. Credit: U.S. Department of Agriculture, Agricultural Research ' +
        'Service, FoodData Central. Mixed fields: menu.ingredients[].kcal_per_100 with fdc_id and source_id.' + citedText('ingredients', 'ingredients'),
      uri:'https://fdc.nal.usda.gov/download-datasets/', license:'CC0-1.0', usage:'permitted',
      collection:{method:'apps/mochadillo/scripts/fetch-anchors.cjs: three FDC CSV archives read in memory (nutrient 1008/2048/2047, or 208 for FNDDS; portion weights for ml)', collected_at:fdcFiles[0].fetched_at},
      generation:null},
    {source_id:'fda-major-allergens', kind:'collected',
      description:'FDA, "The FASTER Act: Sesame Is the Ninth Major Food Allergen": the nine major food allergens (milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soybeans, sesame; ' +
        'sesame labelling from 2023-01-01), the App\'s allergen codes (data/sources/fda-allergens.json). Page HTTP 200, SHA-256 ' + fda.facts[0].sha256 + '. Real reference data; which ingredient ' +
        'contains or may contain them is synthetic.',
      uri:fda.facts[0].url, license:'U.S. Government work (public domain in the United States)', usage:'permitted',
      collection:{method:'apps/mochadillo/scripts/fetch-anchors.cjs: HTTPS page, the nine names matched in its list', collected_at:fda.artifacts[0].fetched_at}, generation:null},
    {source_id:'opm-federal-holidays', kind:'collected',
      description:'U.S. Office of Personnel Management federal holiday schedules 2025 and 2026 (' + opm.facts.filter(f => f.scope === 'federal').length + ' holidays, plus Inauguration Day 2025 for the ' +
        'Washington, DC, area), each checked against 5 U.S.C. 6103 and the Saturday-to-Friday, Sunday-to-Monday rule (Independence Day 2026 listed on Friday 2026-07-03), stored in ' +
        'data/sources/opm-holidays.json. Page HTTP 200 to the fetch script (HTTP 403 to curl\'s default client the same day), SHA-256 ' + opm.facts[0].sha256 + '. Mixed fields: calendar[].source_id ' +
        '(the date is the sourced fact; names and store hours on those days are synthetic).' + citedText('calendar', 'calendar entries'),
      uri:opm.facts[0].url, license:'U.S. Government work (public domain in the United States)', usage:'permitted',
      collection:{method:'apps/mochadillo/scripts/fetch-anchors.cjs: HTTPS page, the 2025 and 2026 holiday tables parsed', collected_at:opm.artifacts[0].fetched_at}, generation:null},
    {source_id:'osm-opening-hours', kind:'collected',
      description:'OpenStreetMap, live Overpass API query (public instance ' + ov.url + '; the main overpass-api.de endpoint refused the connection, no regional extract needed) for cafés and fast-food ' +
        'places with opening_hours in two boxes around Denver and Boulder, Colorado, at OSM base ' + osmFact.osm_base + ': ' + osmFact.places.matched + ' places, ' + osmFact.places.parsed + ' with ' +
        'parseable hours. Response SHA-256 ' + ov.sha256 + ' (' + ov.bytes + ' bytes, not redistributed; the query returns no names or coordinates). Aggregate by weekday (opening and closing ' +
        'quantiles, closed share, share open by 06:00) in data/sources/osm-hours.json, its own file under the ODbL; no names, locations or element IDs are kept. Terms page ' + oc.url + ' (SHA-256 ' +
        oc.sha256 + '). A store cites it (stores[].weekly_source_id) only when its weekly hours lie within the stored per-weekday ranges; those weekly hours are ODbL 1.0, © OpenStreetMap contributors.' +
        citedText('store_weekly', 'stores'),
      uri:ov.url, license:'ODbL-1.0 (© OpenStreetMap contributors)', usage:'permitted',
      collection:{method:'apps/mochadillo/scripts/fetch-anchors.cjs: Overpass QL POST (query in data/sources/osm-hours.json), opening_hours parsed and aggregated', collected_at:ov.fetched_at}, generation:null}
  ],
  transformations:[
    'Invented rule (DESIGN 2, errors): order_closed also answers orders.change, orders.cancel and orders.check_in on a cancelled, unclaimed or picked-up order; orders.report_issue answers not_picked_up for every order not picked up; invalid_state answers a check-in on an order that is neither on-arrival nor curbside, a timeout kind that does not apply to the order, and a report on a line the store fully cancelled; limit_reached also answers a 13th cart line.',
    'Invented rule (DESIGN 2, who acted): acted_by also takes {via: rule, rule, request_id | event_id} for a time transition (kitchen_release, points_expiry, offer_expiry, credit_expiry) stored by a later write or event, dated at the instant it fell due.',
    'Invented rule (DESIGN 4.2, proposal intentional difference): scheduled pickups use a five-minute window from 15 minutes to 72 hours ahead, released to the kitchen at window start minus the store\'s lead time; asap needs the store open for 15 more minutes; on-arrival check-in closes 15 minutes before closing.',
    'Invented rule (DESIGN 4.4): a line carries at most one discount (tier reward, credit, birthday reward or the order\'s offer); a second one on the same line is reward_not_eligible.',
    'Invented rule (DESIGN 4.5): an offer\'s time-of-day condition is checked at the placement time; a fixed-price offer prices one unit of its line.',
    'Invented rule (DESIGN 5): a curbside check-in on an asap or scheduled order records the arrival and the spot only.',
    'Invented rule (DESIGN 5): orders.change can move a scheduled window, change the mode (not of on-arrival orders), relabel and remove lines or units; it cannot add lines or change options.',
    'Invented rule (DESIGN 6): offer.issued refuses an unknown item or store with not_found.',
    'Invented rule (proposal W3, DESIGN 3 program): 2 points per $1 of paid pre-tax amount (floor of paid cents / 50 per order) plus offer bonuses, none on gift-card loads, transfers or eGifts; lots expire at 23:59:59 local on the last day of the sixth calendar month after posting; redemption takes the oldest lots first; returned points rejoin their lots; a reversal beyond the balance leaves a deficit repaid only by later earnings.',
    'Invented rule (proposal W3): reward tiers 50 points (one add-on up to $1.50), 150 (brewed coffee, tea or bakery up to $4.50), 300 (a handcrafted drink or breakfast up to $7.50), 450 (lunch or beans up to $13.00); one reward per line, the excess paid.',
    'Invented rule (proposal W3, intentional difference): a birthday reward of one item up to $12.00 from 00:00 on the birthday to 23:59:59 two days later, for members of at least 7 days with a points-earning purchase in the previous 365 days.',
    'Invented rule (proposal W2, intentional difference): carts of up to 12 lines, quantities 1-5, labels up to 24 characters; one tender pays the whole order; a ready order not collected by hold_until becomes unclaimed, unrefunded, when the store\'s timeout event arrives; one report per line within 24 hours of pickup, refunded or credited with the same item valid 30 days, credit only when a reward, credit or birthday reward paid the line.',
    'Invented rule (proposal W4, intentional difference): gift-card balances up to $400 except by refunds; reloads of $10-$200 in whole dollars; auto-reload threshold $10-$50 and amount $10-$100, run in the same commit after a debit leaves the balance below the threshold and switched off when it fails; partial transfers between two active cards; a lost card is frozen and its balance and settings move to a new digital card; eGifts of $5-$200.',
    'Invented rule (proposal W5): at most 30 saved orders; adding a saved or past order to the cart skips and lists lines whose item or option was discontinued.',
    'Invented rule (proposal 2, who acted): event actors are store (store and order events), program (offers, points), other_person (eGift senders), user (user.acted) and, for register purchases, the scenario\'s presented_by.',
    'Reading (DESIGN gap): store.hours_changed counts an asap or checked-in on-arrival order as outside the new hours only when its local date is among the affected dates (a not-checked-in on-arrival order only when placed on an affected date; scheduled orders by the plain hours rule); order.progress accepted defaults to the later of at plus the kitchen lead and the current estimate.',
    'Reading (DESIGN gap): checkout.preview returns a quote_token whenever a quote exists, even with issues, and the token is quote_changed once the quoted facts changed; the birthday status is upcoming for a future window of a member; birthday eligibility counts orders that are not cancelled and earned points, and scanned purchases with points, in the 365 days before the window, and a birthday reward is used by a line with the birthday discount that is not cancelled on an order that is not cancelled.',
    'Reading (DESIGN gap): a ledger expired entry uses the lot\'s own ref and every other entry the causing order, purchase or adjustment; card transaction refs are the card\'s own ID for a reload, the counterpart card for transfers and lost-card moves, the triggering debit for auto-reload and its failure, the eGift ID for an eGift and the caller\'s value for a refund.',
    'Data: the medium drip and cold brew prices of the four price lists are Toast medians (pl-2026-10: October 2026, 379 and 575 cents; pl-2026-02: the report of 2026-03-11, 365 and 558) or derived as round(median / (1 + yearly change)) (pl-2025-10: 357 and 553, equal to the October 2025 medians reported on 2025-11-13; pl-2025-01: 350 and 536); every other price is synthetic, set relative to them.',
    'Data: OpenStreetMap opening_hours of ' + osmFact.places.parsed + ' cafés and fast-food places around Denver and Boulder are aggregated by weekday; a store cites the aggregate (weekly_source_id) only when, on every weekday, it opens and closes within the 5th to 95th percentile of opening and closing times (and before midnight) or is closed on a weekday on which at least 5% of the places are closed' +
      (hc ? ' (' + cites('store_weekly') + ' of ' + hc.mixed_fields_of.store_weekly + ' stores in the delivered seed); a store that does not cite it has synthetic weekly hours.' : '; a store that does not cite it has synthetic weekly hours.'),
    'Data: an ingredient that cites usda-fdc' + (hc ? ' (' + cites('ingredients') + ' of ' + hc.mixed_fields_of.ingredients + ' in the delivered seed)' : '') + ' takes its energy from USDA FoodData Central kcal per 100 g; an ml ingredient uses kcal per 100 ml = kcal per 100 g x grams per ml from the food\'s own FDC portion weight (cup, else fl oz, tbsp, tsp), rounded to 0.1; an ingredient that cites no source has a synthetic energy value (fixtures/minimal.json) or none (null, as in the evaluation dataset).',
    'Data: federal holidays on the chain calendar use the dates OPM lists for 2025 and 2026 (a Saturday holiday on the preceding Friday: Independence Day 2026 on 2026-07-03); store hours and notes on those days are synthetic.',
    'Data: allergen codes are the FDA\'s nine major food allergens (sesame labelling from 2023-01-01); which ingredient contains or may contain them is synthetic, and an undeclared ingredient makes a line incomplete.',
    'Data: the Fairgrove storyline (office renovation July to October 2026, Thursday runs at Larch & 3rd back from 2026-11-05) is designed to lower order volume from July to October 2026 (at least 85% of orders and office runs before 2026-07-01); where the seed shows it, the dip is a storyline fact, not a coverage gap' +
      (delivered ? ' (delivered seed: dip ' + (delivered.storyline.dip_observed ? 'observed' : 'not observed; see evidence/coverage-report.json') + ').' : '.'),
    'Data: activity exists only up to the clock 2026-12-03T07:40:00-07:00; later activity arrives as events (examples/schedule.json); December 4-31, 2026 holds only calendar entries and menu changes.',
    'Data: timestamps are stored with their America/Denver offset; the coverage report counts each dated field as a Denver calendar date; slices are re-runs of the simulation stopped at a clock, never filters of the final seed.',
    'Data: the generator (scripts/generate-dataset.cjs) closes three pinned figures with ordinary dated records sized at build time from the state at that instant: isp-0070, an unscanned $4.26 register purchase paid with gc-0002 on 2026-12-01, leaves gc-0002 at $18.40; adj-0005, a -22 point correction on 2026-12-02, leaves the June 2026 lots at 212 points; ord-0419, Maren\'s 06:52 order on 2026-12-03, is the first basket in a fixed preference list that brings the lots posted from 2026-07-01 to 412 points. gc-0001 is registered by direct insertion on 2025-01-08 with a $25.00 opening balance, because the App has no tool for registering a physical card.'
  ],
  expected_counts:current.expected_counts,
  quality_policy:current.quality_policy,
  review:{status:'pending', reviewer:null,
    notes:'Automated: the seed schema and validateSeed pass on the minimal fixture (and, through scripts/check-dataset.cjs, on the default seed and each slice at its clock); scripts/fetch-anchors.cjs ' +
      'checks that every source fact carries URL, terms, retrieval date and SHA-256, re-hashes the stored search summaries and recomputes derived values (exit 1 otherwise); scripts/check-dataset.cjs checks ' +
      'pickups against store hours, sold-out and seasonal lines, every mixed field against its source fact, and recomputes amounts, taxes, points, lots and card balances. Pending: confirmation of ' +
      'the two October 2026 Toast medians against the pages at the reference capture; the human read-through of 30 orders, all saved orders and the storyline; design-review confirmation of the ' +
      'invented rules; reviewer decision on the licence split (ODbL-derived weekly hours inside an otherwise CC0 dataset; the owner\'s CC0 1.0 dedication of the drafted text).' +
      (hc ? ' Delivered seed (SHA-256 ' + seedSha + '): history checks ' + (hc.passed ? 'passed' : 'FAILED') + ' (' + (hc.checks.length - hc.failed_checks) + '/' + hc.checks.length + ')' +
        (hc.source_gaps.length ? '; source gaps: ' + hc.source_gaps.join('; ') : '') + '.' : seedExists ? ' The coverage report does not yet describe the current default seed.' : '')}
};

// Validation: runtime contract, asset-gate source rules, size, counts.
const {validate} = require(require('./paths.cjs').runtime('contracts/validate.cjs'));
validate('dataset', d);
const ids = new Set(d.sources.map(s => s.source_id));
if (ids.size !== d.sources.length) throw new Error('duplicate source IDs');
if (!d.record_source_ids.every(id => ids.has(id))) throw new Error('record source not declared');
for (const s of d.sources) {
  const ok = s.kind === 'synthetic' ? !!s.generation : s.kind === 'collected' ? !!s.uri && !!s.collection : s.kind === 'reused' ? !!s.uri : true;
  if (!ok) throw new Error('source rule fails for ' + s.source_id);
  if (s.collection && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s.collection.collected_at)) throw new Error('collected_at of ' + s.source_id);
}
const text = JSON.stringify(d, null, 2) + '\n';
if (Buffer.byteLength(text) > 80 * 1024) throw new Error('dataset.json is ' + Buffer.byteLength(text) + ' bytes');
if (/\/home\/|\/tmp\/|\/Users\//.test(text)) throw new Error('internal information in dataset.json');
console.log('valid dataset.json: ' + Buffer.byteLength(text) + ' bytes, ' + d.sources.length + ' sources, ' + d.transformations.length + ' transformations, expected_counts ' + JSON.stringify(d.expected_counts) + (seedExists ? '' : ' (default seed not present yet)') +
  (hc ? '; measured on seed ' + seedSha.slice(0, 12) + ': ' + JSON.stringify(hc.mixed_fields_checked) : seedExists ? '; coverage report stale or missing for the current seed' : ''));
if (dry) {console.log('dry run: nothing written'); process.exit(0);}
const target = path.join(pkg, 'contribution/dataset.json'), tmp = target + '.tmp-r';
fs.writeFileSync(tmp, text); fs.renameSync(tmp, target);
console.log('wrote contribution/dataset.json');
