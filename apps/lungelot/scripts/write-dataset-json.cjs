'use strict';
// Builds contribution/dataset.json from package files only: data/sources/*.json (scripts/fetch-anchors.cjs), the minimal
// fixture (expected_counts), the seeds of scripts/paths.cjs SEEDS and the text bank when they exist. It validates the result
// as Core does (the dataset contract, then the asset gate every package start and env.load_seed run, over the minimal fixture
// and over each seed with its own expected_counts), applies the text guards and writes it atomically.
//   node apps/lungelot/scripts/write-dataset-json.cjs [--dry]     --dry validates and prints, writes nothing
const fs = require('node:fs'), path = require('node:path');
const paths = require('./paths.cjs');
const anchors = require('./fetch-anchors.cjs');
const model = require('../src/model.cjs');
const money = require('../src/money.cjs');

const pkg = paths.PACKAGE, dry = process.argv.includes('--dry');
const file = rel => path.join(pkg, rel);
const readJson = rel => JSON.parse(fs.readFileSync(file(rel), 'utf8'));
const exists = rel => fs.existsSync(file(rel));
const OUTPUT_TERMS = 'The owner dedicates the drafted text, with the rest of the synthetic data, under CC0 1.0.';
const MODEL = 'deepseek-v4.1-flash';
const MAX_BYTES = 80 * 1024;
const HOSTS = ['bls.gov', 'opm.gov', 'healthandfitness.org', 'athletechnews.com', 'openstreetmap.org', 'creativecommons.org'];
const at0 = day => day + 'T00:00:00Z';

const src = anchors.load();
for (const [k, v] of Object.entries(src)) if (!v) throw new Error('data/sources/' + anchors.FILES[k] + ' is missing: run scripts/fetch-anchors.cjs --build first.');
const {problems} = anchors.check();
if (problems.length) throw new Error('data/sources fails its check: ' + problems.join(' '));
const bls = src.bls, hfa = src.hfa, opm = src.opm;
const cpi = period => bls.facts.find(f => f.period === period);
const loadable = anchors.loadableCpi(bls), releaseArchive = cpi('2025-09').also_from[0];
const hfaPress = (hfa.facts.find(f => f.fact_id === 'mkt-average_monthly_dues-2023').also_from || [])[0] || null;
const minimal = readJson('fixtures/minimal.json');

// The seeds when they exist, with their record counts.
const seeds = Object.entries(paths.SEEDS).map(([name, s]) => ({name, ...s, data:exists(s.file) ? readJson(s.file) : null}));
const seedText = seeds.every(s => s.data)
  ? 'generated: ' + seeds.map(s => s.file + ' ' + model.records(s.data).length + ' records at ' + s.clock).join('; ')
  : 'pending: ' + seeds.filter(s => !s.data).map(s => s.file).join(' and ') + ' not generated yet';
const storylineReversal = seeds.some(s => s.data && s.data.cancellations.some(c => c.state === 'reversed' && c.requested_at.slice(0, 7) === '2025-12'));

// The drafted text: counts come from the bank and the draft log; the status stays pending until the drafting log exists.
const drafted = exists('data/text/bank.json') && exists('data/prompts/drafting/draft-log.json');
const draftLog = drafted ? readJson('data/prompts/drafting/draft-log.json') : null;
const bankWords = () => Object.values(readJson('data/text/bank.json').entries || {}).reduce((n, e) => n + String(e.text || '').split(/\s+/).filter(Boolean).length, 0);
function bankStatus() {
  if (!exists('data/text/bank.json')) return 'pending: the text bank does not exist yet; it is drafted once from the generator\'s briefs, then frozen';
  const bank = readJson('data/text/bank.json'), entries = Object.values(bank.entries || {});
  const words = bankWords();
  if (!draftLog) return 'pending: not drafted yet; the bank holds ' + entries.length + ' provisional template texts (' + words + ' words)';
  const briefs = exists('data/text/briefs.json') ? readJson('data/text/briefs.json').briefs.length : entries.length;
  const dates = [...new Set(draftLog.runs.map(r => r.date))];
  return 'drafted ' + dates.join(', ') + ': ' + entries.length + ' of ' + briefs + ' texts, ' + words + ' words, frozen with SHA-256 per text';
}
// The drafting method in words, from the draft log: batch sizes, runs and the texts accepted in more than one run (redrafted).
function draftMethod() {
  const base = 'LLM drafting from per-record briefs';
  if (!draftLog) return base + ' in batches, each text checked against its brief';
  const sizes = draftLog.runs.flatMap(r => r.batches.map(b => b.brief_ids.length)), dates = [...new Set(draftLog.runs.map(r => r.date))];
  const runsOf = {};
  draftLog.runs.forEach((r, i) => r.batches.forEach(b => b.attempts.forEach(a => a.accepted.forEach(k => (runsOf[k] = runsOf[k] || new Set()).add(i)))));
  const redrafted = Object.values(runsOf).filter(x => x.size > 1).length;
  return base + ' (with apps/lungelot/data/prompts/drafting/hints.json) in batches of ' + Math.min(...sizes) + '-' + Math.max(...sizes) + ' per kind over ' +
    draftLog.runs.length + ' runs on ' + dates.join(', ') + ', each text checked against its brief and the rest of the bank' +
    (redrafted ? '; ' + redrafted + ' texts drafted more than once, after a check of the bank or a change of their brief' : '') + ' (re-check: apps/lungelot/scripts/check-text.cjs --check)';
}
const noticeCounts = seeds.filter(s => s.data).map((s, i) => s.data.notices.length + (i ? '' : ' notices') + ' in ' + s.file);

const f2 = cents => money.format(cents);
const REFERENCE_PAGES = 'B1 `/company/policies/member_policies` (read 2026-11-29): good standing, guests 18 or older with a waiver, the freeze policy with a physician\'s note; ' +
  'B2 `/members/cancel` (read 2026-11-29): the cancellation methods; C1 `/Pages/MembershipQuestions.aspx` (read 2026-11-29): the freeze rules (a monthly fee instead of dues, 10 days\' notice, prorated unfreeze) and ' +
  'cancellation by mail. The A pages and B3 were search only when this data was built and are not relied on; pages of A and B were saved as MHTML on 2026-12-15 for the layout comparison only (apps/lungelot/evidence/layout). None of these pages is fetched by a package script.';

const d = {
  schema_version:'pale.dataset.v1', dataset_id:'lungelot-nadia', version:'1.0.0',
  description:'Member-portal history of one member (Nadia Brennan, nadia.brennan@mail.example) of Lungelot, a fictional 12-club gym chain in the Kestrel Falls metro ' +
    '(America/Denver, US cents), 2025-01-01 to 2026-12-31. The records the package loads (app.json fixtures.seed) are the hand-written smoke fixture fixtures/minimal.json ' +
    '(source authored) at 2026-11-18T09:00:00-07:00. The evaluation dataset is data/default-seed.json (clock 2026-11-18T09:00:00-07:00) and data/end-seed.json ' +
    '(clock 2026-12-31T21:00:00-07:00), source evaluation-dataset; a seed file carries no clock, so every env.load_seed sends the seed\'s clock as virtual_now with ' +
    'a request_id and a copy of this file whose expected_counts.records is records(seed).length. scripts/coverage-report.cjs counts what env.load_seed accepted ' +
    '(evidence/coverage-report.json). Real records: the published BLS CPI values for club membership and participant sports fees (price_index, bls-cpi-serf01) ' +
    'and the published U.S. fitness-facility dues figures (market_facts, hfa-consumer-report-2025). Mixed records: the holiday-hours entries (hours_changes with ' +
    'holiday.source_id opm-federal-holidays: date and name real, hours invented) and the price notice whose basis cites the CPI (price_notices with basis.source_id ' +
    'bls-cpi-serf01: the 12-month change). Everything else is synthetic, including all text (hand-written or drafted by ' + MODEL + '). scripts/fetch-anchors.cjs ' +
    'keeps each source fact in data/sources/*.json with URI, terms, retrieval date and SHA-256. Licence split: code MIT (LICENSE); all synthetic records and text CC0 1.0 ' +
    '(drafted text: ' + OUTPUT_TERMS + '); public-domain facts (BLS, OPM) keep their citations; the HFA dues figures are facts only (no report or article is ' +
    'redistributed); the approved plan\'s reference pages are facts only, not loaded, and named by letter and path. No real person\'s data, no third-party media; ' +
    'every address and link inside the records uses .example.',
  record_source_ids:['authored', 'evaluation-dataset', 'bulk-text', 'bls-cpi-serf01', 'hfa-consumer-report-2025', 'opm-federal-holidays'],
  sources:[
    {source_id:'authored', kind:'synthetic',
      description:'Hand-written synthetic records in scripts/minimal-fixture.cjs (fixtures/minimal.json and the in_club_or_mail variant): the account, agreement terms, ' +
        'clubs, trainers, cards and the dated records the pinned facts need, written as ordered dated steps with the App\'s own engines, settle and notice builders. ' +
        'It holds the CPI values its price notice names and the four dues figures, copied from data/sources. Smoke fixture, not the evaluation dataset.',
      uri:null, license:'CC0-1.0', usage:'permitted', collection:null,
      generation:{method:'scripted: hand-written records as ordered dated steps', tool:'apps/lungelot/scripts/minimal-fixture.cjs', tool_version:'1.0.0', seed:null,
        parameters:{clock:'2026-11-18T09:00:00-07:00', time_zone:'America/Denver', fixtures:['apps/lungelot/fixtures/minimal.json', 'apps/lungelot/fixtures/variant-in-club-or-mail.json'],
          scope:'smoke fixture, not the evaluation dataset'}}},
    {source_id:'evaluation-dataset', kind:'synthetic',
      description:'Evaluation dataset: Nadia Brennan\'s account from 2025-01-01 (membership since 2024-09-05, All Clubs at the promotion from 2025-03-12, add-ons Owen and ' +
        'Isla, postings, annual fees, a two-cycle freeze, a declined then collected payment, check-ins, guest passes, PT packages and sessions, notices). One ordered log ' +
        'is replayed through the App\'s own handlers (member actions as tool calls, desk scans, postings and club decisions as events), so every record obeys the rules; ' +
        'records with no creating operation are inserted directly with seeded-direct activity entries and checked by validateSeed. RNG streams seeded per day, so a run ' +
        'stopped at an earlier clock is an exact prefix; the log after the default clock is examples/schedule.json. Coverage: evidence/coverage-report.json.',
      uri:null, license:'CC0-1.0', usage:'permitted', collection:null,
      generation:{method:'scripted: an ordered log of member actions and events replayed through the App\'s handlers, plus seeded-direct inserts and a hand-written storyline',
        tool:'apps/lungelot/scripts/generate-dataset.cjs', tool_version:'1.0.0', seed:20250101,
        parameters:{time_zone:'America/Denver', coverage_window:'2025-01-01/2026-12-31', default_seed:'apps/lungelot/' + paths.SEEDS.default.file,
          default_clock:paths.SEEDS.default.clock, end_seed:'apps/lungelot/' + paths.SEEDS.end.file, end_clock:paths.SEEDS.end.clock,
          schedule:'apps/lungelot/examples/schedule.json', coverage_report:'apps/lungelot/scripts/coverage-report.cjs -> evidence/coverage-report.json, evidence/coverage-report.md',
          status:seedText}}},
    {source_id:'bulk-text', kind:'synthetic',
      description:'Bulk text, ' + (exists('data/text/bank.json') ? bankWords() + ' words (the approved plan estimated about 10,000)' : 'about 10,000 words') + ': club profiles, trainer bios, announcements, trainers\' session notes, agreement paragraphs, holiday-hours and closure ' +
        'notes and plan descriptions, keyed by stable record IDs in data/text/bank.json with one brief per text in data/text/briefs.json (facts the text must state, ' +
        'word range, banned content). ' + (drafted ? 'Drafted by ' + MODEL + ' from the briefs (the model of every run is in the draft log), each text checked against its brief and frozen with its ' +
        'SHA-256 (re-check offline: apps/lungelot/scripts/check-text.cjs --check).' : 'Pending: to be drafted by ' + MODEL + ' from the briefs, ' +
        'each text checked against its brief and frozen with its SHA-256; until then the seeds carry provisional template text.') +
        ' Notice texts and the storyline\'s decisive text are hand-written, not drafted. ' +
        'Output terms: ' + OUTPUT_TERMS,
      uri:null, license:'CC0-1.0', usage:'permitted', collection:null,
      generation:{method:draftMethod(), tool:MODEL, tool_version:MODEL, seed:null,
        parameters:{model:MODEL, briefs:'apps/lungelot/data/text/briefs.json', bank:'apps/lungelot/data/text/bank.json', status:bankStatus(),
          prompts:'apps/lungelot/data/prompts/drafting/', log:'apps/lungelot/data/prompts/drafting/draft-log.json', output_terms:OUTPUT_TERMS}}},
    {source_id:'bls-cpi-serf01', kind:'collected',
      description:'BLS CPI-U, U.S. city average, club membership for shopping clubs, fraternal, or other organizations, or participant sports fees, series CUUR0000SERF01, ' +
        'not seasonally adjusted. data/sources/bls-cpi.json holds ' + bls.facts.length + ' monthly facts ' + bls.facts[0].period + ' to ' + bls.facts[bls.facts.length - 1].period +
        ' read from the BLS public data API (' + bls.uri + ', SHA-256 ' + bls.sha256 + ') with release dates from the BLS CPI news-release archive (' + releaseArchive.uri +
        ', SHA-256 ' + releaseArchive.sha256 + '); October 2025 was never published (2025 lapse in appropriations). Loaded, real: one price_index record per month ' +
        'from 2025-01 released on or before the default seed\'s clock date, plus the 2024-09 base month (' + loadable.length + ' records in both seeds, ' +
        loadable[0].period + ' to ' + loadable[loadable.length - 1].period + '). Loaded, mixed: the basis of pcn-allclubs-2026 names 2024-09 (' + cpi('2024-09').value +
        ', released ' + cpi('2024-09').released_on + ') and 2025-09 (' + cpi('2025-09').value + ', released ' + cpi('2025-09').released_on + '), a 12-month change of ' +
        money.formatTenthsPct(money.changeTenthsPct(cpi('2024-09').value_milli, cpi('2025-09').value_milli)) + '. Public data; facts only.',
      uri:'https://data.bls.gov/timeseries/CUUR0000SERF01', license:'U.S. Government work (public domain in the United States); cite BLS', usage:'permitted',
      collection:{method:'apps/lungelot/scripts/fetch-anchors.cjs: the series from the BLS public data API and the release dates from the CPI news-release archive, ' +
        'matched by reference month', collected_at:at0(bls.retrieved_on)}, generation:null},
    {source_id:'hfa-consumer-report-2025', kind:'collected',
      description:'Health & Fitness Association, 2025 U.S. Health & Fitness Consumer Report (data year 2024; paywalled), as reported on ' + hfa.facts[0].published_on +
        ' by the trade-press article named by uri (page SHA-256 ' + hfa.sha256 + ', read ' + hfa.retrieved_on + ', not redistributed): ' +
        hfa.facts.map(f => (f.measure === 'median_monthly_dues' ? 'median' : 'average') + ' monthly membership fee ' + f.data_year + ' ' + f2(f.cents)).join(', ') + '. ' +
        'No HFA-hosted page read at build states the 2024 figures; HFA\'s own release of the 2023 average' +
        (hfaPress ? ' (' + hfaPress.uri + ', SHA-256 ' + hfaPress.sha256 + ') agrees with ' + f2(6500) : '') + '. HFA\'s terms of use were read at build (data/sources/hfa-fees.json terms); the article publisher\'s terms were not. ' +
        'Loaded, real and removable as a whole: ' + hfa.facts.length + ' market_facts records published ' + hfa.facts[0].published_on + ', shown beside the plans by ' +
        'lungelot.agreement.get; every plan price in the window lies below the 2024 median. Second-hand source: pending the owner\'s and the reviewer\'s confirmation.',
      uri:hfa.uri, license:'Copyrighted; published figures used as facts only', usage:'permitted',
      collection:{method:'apps/lungelot/scripts/fetch-anchors.cjs: HFA-hosted pages searched first for the figures, then the trade-press article; four figures matched in the page text',
        collected_at:at0(hfa.retrieved_on)}, generation:null},
    {source_id:'opm-federal-holidays', kind:'collected',
      description:'U.S. Office of Personnel Management federal holiday schedules 2025 and 2026: ' + opm.facts.length + ' holidays (11 a year), each checked against 5 U.S.C. 6103 ' +
        'and the Saturday-to-Friday, Sunday-to-Monday rule (Independence Day 2026 listed on Friday 2026-07-03); Inauguration Day (Washington, DC, area only) is left out. ' +
        'data/sources/opm-holidays.json (page SHA-256 ' + opm.sha256 + ', read ' + opm.retrieved_on + '). Loaded, mixed: chain-wide hours_changes whose holiday ' +
        '{name, source_id} carries OPM\'s date and name; the hours (shortened or closed) are invented.',
      uri:opm.uri, license:'U.S. Government work (public domain in the United States)', usage:'permitted',
      collection:{method:'apps/lungelot/scripts/fetch-anchors.cjs: the 2025 and 2026 holiday tables of the page parsed', collected_at:at0(opm.retrieved_on)}, generation:null},
    {source_id:'hfa-press-2024', kind:'collected',
      description:'Health & Fitness Association release of 2024-10-16 on the 2024 U.S. Health & Fitness Consumer Report: average monthly fitness-facility dues of ' + f2(6500) +
        ' in 2023' + (hfaPress ? ' (page SHA-256 ' + hfaPress.sha256 + ', read ' + hfaPress.retrieved_on + ')' : '') + '. Calibration only: it corroborates ' +
        'mkt-average_monthly_dues-2023 on HFA\'s own site; no record cites it. Facts only.',
      uri:hfaPress ? hfaPress.uri : 'https://www.healthandfitness.org/u-s-fitness-facility-memberships-reach-the-highest-level-ever-as-dues-rise/',
      license:'Copyrighted; published figures used as facts only', usage:'permitted',
      collection:{method:'apps/lungelot/scripts/fetch-anchors.cjs: the 2023 average matched in the page text', collected_at:at0(hfaPress ? hfaPress.retrieved_on : hfa.retrieved_on)},
      generation:null},
    {source_id:'bls-atus-a3', kind:'collected',
      description:'BLS American Time Use Survey, Table A-3 (2025). The approved plan names it as calibration only for the check-in hour weights (title and period read ' +
        '2026-11-29, the sports row at build). Not fetched at build: the generator\'s hour windows are hand-set, so no figure from it is used or stored and no record cites it.',
      uri:'https://www.bls.gov/tus/tables/a3-2025.pdf', license:'U.S. Government work (public domain in the United States); cite BLS', usage:'permitted',
      collection:{method:'the approved plan\'s reading of the title and period on 2026-11-29; not fetched at build', collected_at:'2026-11-29T00:00:00Z'}, generation:null}
  ],
  transformations:[
    'Invented rule: duplicate_id refuses an event that names a record ID already in use (check-in, cancellation or price-notice ID), and a price notice whose price-book entry (same plan and effective date) exists.',
    'Invented rule: already_default refuses lungelot.billing.set_default_method on the card that is already the default.',
    'Invented payload field: lungelot.club.hours_changed takes an optional holiday {name, source_id} (source_id null or opm-federal-holidays), the only path that creates the OPM-sourced holiday entries.',
    'Invented rule: lungelot.cancellation.processed refuses with invalid_event a received_on after the event\'s local date, or one whose effective date is on or before the event\'s local date (the message names that date), so no due cancellation is left unapplied.',
    'Invented rule: a malformed date or time in an event payload (2026-11-31, a bad HH:MM) is invalid_event, checked first; lungelot.price.change_notice also refuses with invalid_event a new_monthly_cents outside 1-100000 and a basis whose index_ids name no loaded price_index record.',
    'Invented rule: an unknown method_id in lungelot.dues.charged or lungelot.annual_fee.charged is not_found; not_billable and not_in_effect apply to attempt 1 only; lungelot.annual_fee.charged takes an attempt 2 retry as dues do (retry_not_applicable otherwise).',
    'Invented rule: lungelot.freeze.processed refuses with invalid_event a freeze that is not scheduled or active, or whose note is already decided; lungelot.plan.withdraw_change of a change that is not scheduled answers not_pending.',
    'Invented rule: lungelot.freeze.request refuses a note with kind standard (invalid_arguments) before the business checks; lungelot.freeze.quote without arguments quotes the earliest start with the minimum length.',
    'Invented rule: lungelot.guests.issue with an add-on host not in effect on the visit date is visit_date_out_of_range; club_not_on_plan for a pass arises only with a home-club add-on as host.',
    'Invented rule: a paid charge of 0 cents (a waived medical freeze fee) carries no payment and no receipt; lungelot.dues.charged stores it as paid whatever outcome the event names, and lungelot.billing.receipt answers receipt_not_available.',
    'Reading: a refused guest visit (pass_not_valid, wrong_club_or_date, host_not_checked_in, waiver_missing) is committed and recorded on the pass, which stays issued and usable that day; only an unknown pass is rejected. wrong_club_or_date is checked only when the named check-in exists; a desk-signed waiver is kept only when the visit is used.',
    'Reading: a closure voids the issued passes at that club in its range and returns the booked sessions there (cancelled_by_club, one pt_session_update notice each); voided passes get no notice, because none of the five notice kinds covers them. A void pass does not count toward the guest allowance but still holds its host\'s day (owner to confirm).',
    'Reading (promotion): "lost at any plan change" means lost when a plan change moves the membership off the promotion\'s plan: the downgrade sets promotion.lost_on when it takes effect; an upgrade onto All Clubs and add-on changes keep it, as the storyline requires (the upgrade of 2025-03-12 gave it; dues on 2026-12-05 are $57.97 = $27.99 + $14.99 + $14.99). After a downgrade, a later upgrade is priced at the book price.',
    'Reading (membership start): the membership began 2024-09-05 on Home Club and was upgraded to All Clubs on 2025-03-12 at the promotion, because postings and annual fees from 2025-01-01 and a PT package bought 2025-02-10 need an earlier membership.',
    'Reading (CPI basis): a price change effective 2026-01-01 had to be noticed by 2025-12-02, when September 2025 was the latest CPI value (October 2025 was never published); September 2024 to September 2025 is +6.2% (169.758 / 159.907), and $30.99 x 1.0616 = $32.90, whose nearest price ending in 99 cents is $32.99, the approved plan\'s figure. The approved plan names the CPI as calibration only; here it is loaded as real records and as the mixed basis of one price notice.',
    'Invented record kinds (owner option b): price_index (published BLS CPI values) and market_facts (published dues figures, removable as a whole) are App state returned by lungelot.agreement.get; no rule engine reads them. Their seeded-direct activity entries name party club, because the party list has no publisher.',
    'Seeded-direct records: plans, base prices, clubs, trainers, announcements, cards, PT packages, CPI values, dues figures and trainers\' session notes have no creating operation; the fixture builder and the generator write them directly, one seeded infra entry per kind and local date (event_id seed-direct-<kind>-<YYYYMMDD>, change <kind>.seeded or pt_session.note_added), never after the default seed\'s clock, so the end seed has no announcements, session notes or CPI values dated after 2026-11-18.',
    'Reading (IDs): notice ID = ntc-<abbr>- + the first 16 hex characters of SHA-256 of account, object ID and request_id or event_id; confirmation numbers LGC-/LGR- + 6 Crockford base32 characters of the same kind of hash (validateSeed re-derives LGC- and pattern-checks LGR-); dated IDs <prefix>-<key>-<YYYYMMDD> take -2, -3 when taken; price-book IDs price-<plan>-<YYYYMMDD>.',
    'Reading (delivery identity): the CloudEvents id of a delivered notice is lungelot-<epoch>-<notice_id>, the epoch read by the publisher from its own notices.list result, so a replay after a Lungelot-only reset is a new Mail message (Mail\'s identity rule); the approved plan\'s "lungelot- plus the notice ID" keeps its shape after the epoch.',
    'Reading (cancellation quote): charges_due includes an unposted annual fee dated today and leaves out 0-cent items; annual_fee.date is the next fee date without a posting; a club-processed cancellation also cancels scheduled freezes starting on or after its effective date; sessions_forfeited lists the packages still active on the effective date.',
    'Reading (billing): awaiting_posting lists the billing dates after the latest dues or freeze-fee posting up to today; a freeze end of 0 cents creates no charge; lungelot.billing.pay checks nothing_due, not_found (charge), nothing_due (a named charge that is not unpaid), not_found (card), amount_mismatch, payment_method_expired, payment_declined, and records no attempt on the charges it collects. Dues lines code the promotional plan price as promotion.',
    'Reading (quotes): quote_id is optional in the quoted writes\' inputs; a missing or changed quote is quote_stale after the write\'s own checks, and the refusal message states the current figures in words, because a refusal carries only status and message.',
    'Reading (PT): pt.cancel with accept_forfeit inside 24 hours stores late_cancelled (cancel_reason member); a trainer\'s reason is kept only in the activity entry\'s detail; a package valid until expires_on covers sessions starting before 00:00 of the next day; "sessions left" is available = size - used - booked; PT packages carry no charge: billing covers the membership agreement\'s charges only (dues, the annual fee, prorations and freeze fees), and the packages are paid separately at the club (buying them is out of scope).',
    'Reading (notices): cancellation_update prints full dates for the request, the effective date, each due charge and the fee date, and month and day (the year only when it differs from the effective date\'s) for the last club day, the PT-forfeit date and the reversal deadline; titles are at most 200 characters, Mail\'s limit.',
    'Reading (time rules): transitions are stored lazily by the next write or event, before its own entry, with at = the effective time; env.advance_time runs no handler, and effectiveState(snapshot.data, snapshot.virtual_now) gives the effective state graders use.',
    'Reading (views): billing.list and notices.list default to 50 entries; notices, passes, freezes, PT packages and sessions are listed newest first; billing.schedule upcoming covers tomorrow up to the requested number of cycles after the next billing date; agreement.get price_now_cents is the price-book price today; visits.list counts span the whole filter; clubs.list changes touch [date, date + 30].',
    'Reading (price notices): a price_change notice is made when the noticed plan is hers now or on effective_from (a scheduled downgrade is projected); for the add-on price, when an add-on is in effect today or on effective_from.',
    'Reading (cards): cards carry only the generic labels credit or debit and the last four digits, with no card network or issuer; pm-mc-8812 is the approved plan\'s ID, pm-dc-4410 and pm-cc-1009 are invented neutral IDs; a card is expired after 23:59:59 local on the last day of its month.',
    'Reading (rules the approved plan leaves open): proration is applied once to the summed monthly total, half up to the cent, over local calendar days (ending the work-trip freeze on 2027-02-15 gives $42.41 - $10.00 = $32.41); the membership state shown is cancelled > past_due > frozen > pending_cancellation > active; add-ons share the account\'s standing; the guest allowance belongs to the billing cycle of the visit date and is shared by all hosts; passes are issued up to 30 days ahead and not for dates a freeze covers; a teen add-on has home-club access only; PT attendance is assumed (no no-shows); a reversed cancellation leaves the freezes it cancelled cancelled; the hours of a club on a date come from a closure first, then a chain-wide holiday entry, then the club\'s own hours entry, then another chain-wide entry, then the weekly hours (Columbus Day 2026 gives Mesa Ridge 08:00 to 14:00 inside its opening-month hours); Mesa Ridge (opened 2026-10-01) keeps its opening-month hours through 2026-10-31 and its weekly hours from 2026-11-01, so no club of the seeds shows hours_unknown.',
    'Reading (notice count): the five notice kinds and the storyline make ' + (noticeCounts.length ? noticeCounts.join(' and ') : 'about 12-18 notices by the end of the window') +
      ', not the 25-35 the approved plan estimates; the coverage report states the counts by kind.',
    'Deviation from the approved plan (check-in hours): the generator\'s check-in hour windows and weekday and weekend visit rates are hand-set; BLS ATUS Table A-3, which the plan names as their calibration (settled at build), was not fetched or used, so no figure from it is stored (owner to decide).',
    'Open for the owner (defaults in force): void passes do not count toward the guest allowance; validateSeed does not reject a Home Club plan with add-ons in effect; freeze.end of a scheduled freeze leaves the sessions and passes its request cancelled.',
    'Data: holiday-hours entries take the date and name OPM lists (Independence Day 2026 on 2026-07-03); their hours are invented.',
    'Data: the seeds replay the proposal\'s evt-4105 (the Eastgate closure of 2026-12-07 to 2026-12-20) with the optional reason field added, so the closure shows its drafted reason; the proposal\'s example payload has none.',
    'Data: CPI values load as one price_index record per published month from 2025-01 released on or before the default seed\'s clock date, plus the 2024-09 base month (the end seed holds the same records, because nothing is inserted directly after that clock); the dues figures load as four market_facts records published ' + hfa.facts[0].published_on + '.',
    'Data: activity exists only up to each seed\'s clock; between the default and the end clock only events and tools change data (examples/schedule.json). Timestamps carry their America/Denver offset, and the coverage report counts each dated field as a Denver calendar date.',
    ...(storylineReversal ? ['Data (storyline addition): an online cancellation requested in December 2025, after the first price notice, and reversed a week later.'] : []),
    'Calibration only, not loaded (the approved plan\'s reference pages, named by letter and path; facts only, no text): ' + REFERENCE_PAGES
  ],
  expected_counts:{records:model.records(minimal).length, assets:0},
  quality_policy:{duplicate_records:'reject', duplicate_assets:'reject', missing_assets:'reject'},
  review:{status:'pending', reviewer:null,
    notes:'Automated: the seed schema and validateSeed pass on the minimal fixture and the variant; scripts/fetch-anchors.cjs checks that every source fact carries URI, terms, ' +
      'retrieval date and SHA-256 and re-checks the CPI pins and the OPM dates against 5 U.S.C. 6103; ' +
      (exists('scripts/check-dataset.cjs') ? 'scripts/check-dataset.cjs recomputes amounts and checks the real and mixed records against data/sources on both seeds; ' : '') +
      (exists('scripts/check-text.cjs') ? 'scripts/check-text.cjs re-checks the text hashes and briefs; ' : '') +
      'scripts/coverage-report.cjs counts the loaded snapshot of each seed. ' +
      (exists('evidence/representative-content.md') ? 'The representative sample (apps/lungelot/evidence/representative-content.md, written by scripts/sample.cjs) was read through on 2026-12-15 by a computer-use assistant the author operates, on the version before the fixes it led to; its findings and the fixes were reviewed by the author. ' : '') +
      'Pending: ' + (exists('evidence/representative-content.md') ? 'the reviewer\'s acceptance of this assistant read-through in place of the approved plan\'s logged human read-through' : 'the human read-through') + '; design-review confirmation of the invented rules and record kinds; the owner\'s and reviewer\'s decision on the ' +
      'second-hand HFA figures' + (drafted ? '' : '; the drafted text (bulk-text status)') + '. Evaluation dataset: ' + seedText + '.'}
};

// ---- validation -------------------------------------------------------------------------------------------------------------
const contract = require(paths.runtime('contracts/validate.cjs'));
const assets = require(paths.runtime('core/assets.cjs'));
contract.validate('dataset', d);
const ids = new Set(d.sources.map(s => s.source_id));
if (ids.size !== d.sources.length) throw new Error('duplicate source IDs');
if (!d.record_source_ids.every(id => ids.has(id))) throw new Error('a record source is not declared');
for (const s of d.sources) if (s.collection && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s.collection.collected_at)) throw new Error('collected_at of ' + s.source_id);
const bulk = d.sources.find(s => s.source_id === 'bulk-text').generation.parameters;
if (bulk.output_terms !== OUTPUT_TERMS || bulk.model !== MODEL) throw new Error('bulk-text provenance differs from the required shape');
// The asset gate Core runs at every package start and every env.load_seed (runtime/core/assets.cjs inspect).
const catalog = readJson('contribution/assets.catalog.json');
const gatePkg = {manifest:readJson('app.json'), plugin:require('../plugin.cjs'), contribution:{declaration:readJson('contribution/contribution.json')}};
const gate = [{name:'fixtures/minimal.json', data:minimal, dataset:d}, ...seeds.filter(s => s.data).map(s => ({name:s.file, data:s.data,
  dataset:{...d, expected_counts:{records:model.records(s.data).length, assets:0}}}))].map(g => {
  const q = assets.inspect(gatePkg, g.data, {dataset:g.dataset, catalog, blobs:{}});
  return {name:g.name, records:q.counts.records, passed:q.automated_pass, failed:q.checks.filter(c => c.status === 'fail').map(c => c.name)};
});
for (const g of gate) if (!g.passed) throw new Error('asset gate fails on ' + g.name + ': ' + g.failed.join(', '));
// Text guards: no local path, no fetch or host detail, no private file name, and URLs only on the source hosts.
const strings = [];
(function walk(v) {if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); else if (typeof v === 'string') strings.push(v);})(d);
for (const s of strings) {
  if (/\/home|\/tmp|~\/|\/Users\/|http_status|\bHTTP\b/i.test(s.replace(/https:\/\/\S+/g, ''))) throw new Error('guard: internal detail in "' + s.slice(0, 80) + '"');
  for (const m of s.matchAll(/https?:\/\/([^/\s)"',;]+)/g)) {
    const host = m[1].toLowerCase();
    if (!HOSTS.some(h => host === h || host.endsWith('.' + h)) && !host.endsWith('.example')) throw new Error('guard: URL host ' + host + ' is not a source host');
  }
}
const text = JSON.stringify(d, null, 2) + '\n';
if (Buffer.byteLength(text) > MAX_BYTES) throw new Error('dataset.json is ' + Buffer.byteLength(text) + ' bytes (limit ' + MAX_BYTES + ')');
console.log('PASS dataset.json: ' + Buffer.byteLength(text) + ' bytes, ' + d.sources.length + ' sources, ' + d.transformations.length + ' transformations, expected_counts ' +
  JSON.stringify(d.expected_counts) + '; asset gate ' + gate.map(g => g.name + ' ' + g.records + ' records passed').join(', ') + '; bulk-text ' + bulk.status +
  '; evaluation dataset ' + seedText);
if (dry) {console.log('dry run: nothing written'); process.exit(0);}
const target = file('contribution/dataset.json'), tmp = target + '.tmp-' + process.pid;
fs.writeFileSync(tmp, text); fs.renameSync(tmp, target);
console.log('wrote apps/lungelot/contribution/dataset.json');
