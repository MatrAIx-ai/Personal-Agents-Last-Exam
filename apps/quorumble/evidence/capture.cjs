'use strict';
// GUI evidence capture (docs/submission-evidence.md, section 1; the PR #348 GUI standard) for all eight pages: Meetings, Meeting detail,
// Schedule and edit, Recording detail, Previous meeting, Recordings, Summaries and Settings. Starts the public Web Host for prepared copies
// of this App, drives headless Chromium through the repository's Playwright 1.56.1, performs each sequence through the real controls and
// checks the persisted record and version over MCP (Infra env.snapshot and an independent Agent connection). Expected values come from
// MCP reads at capture time.
// - Run 1, the smoke fixture at its own clock (fixtures/minimal.json, fixtures/clock.json: Wed Nov 18 2026, 11:00 AM CST): the proposal's
//   sequences for pages 1-4 with their error paths, reloads, Infra events (examples/schedule.json's evt-3108 and three capture events,
//   each shown after the window regains focus, which re-reads the page) and an Agent write while a form is open, plus the GUI chains into
//   Calendar 1.3.0's and Files 1.0.0's own pages (steps 01-47); Quorumble's own identity and information design, one feature per
//   screenshot (52-62); two review checks (63: a refused Save in view and focused; 64: a dialog closed by browser Back cannot act); and
//   every route of contribution/gui.json by direct visit in a fresh tab, reload and back/forward through a navigation chain (65-73).
// - Run 2, the evaluation dataset (data/default-seed.json through a temporary registry copy, as examples/web-demo.cjs), read-only (48-51).
// - Run 3, a second instance of the evaluation dataset: the proposal's sequences for pages 5-8 with their error paths, each new page's
//   reload and an independent change (an Agent MCP write or an Infra event from data/staged-schedule.json) shown after focus, evt-3110
//   (org.updated) read by Recording detail, the Edit form and the Share panel, and no verdict text on any page (74-108); then a hosted
//   meeting with no chat saved (109), a summary shared with her through Shared with me and through the shared route with the share as
//   item (110), and an empty Topic refused with its row below the top bar (111).
// - Run 4, the dead-control sweep (evidence/sweep.cjs), last, on its own throwaway instances of the evaluation dataset (four by default).
// A console error, a page error, a failed request the step does not expect or a Content Security Policy violation on a Quorumble page
// fails the run. Screenshots (1280x900 viewport) and gui-sequences.json are staged and replace evidence/ only when everything passes.
// From the repository root (where Chromium's shared libraries are not installed system-wide, point LD_LIBRARY_PATH at them):
//   npm ci && npx playwright install chromium-headless-shell
//   node apps/quorumble/evidence/capture.cjs
// CAPTURE_STAGING=<dir> keeps the staged files (default: a temporary directory); CAPTURE_OUT=<dir> writes there instead of evidence/.
// CAPTURE_SWEEP_WORKERS=<n> sets the sweep's parallel throwaway instances (default 4).
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {root, pkgDir, APP, T, PERSON, sha, same, readJson, session, registryCopy, accountBundle, accountBinding, policyFor} = require('../examples/lib.cjs');
const {records} = require('../src/model.cjs');
const {sweep} = require('./sweep.cjs');
const {chromium} = require(require.resolve('playwright', {paths:[root]}));
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const outBase = process.env.CAPTURE_OUT ? path.resolve(process.env.CAPTURE_OUT) : __dirname, outDir = path.join(outBase, 'screenshots');
const CAL_REGISTRY = path.join(root, 'examples/registry.calendar.json'), FILES_REGISTRY = path.join(root, 'apps.registry.json'), FULL_SEED = 'data/default-seed.json';
const REVIEW = 'mtg-halvorsen-review', STUDIO = 'mtg-studio-weekly', PARTNERS = 'mtg-partners-monthly', EZE = 'mtg-eze-retrofit', SITE = 'mtg-in-halvorsen-site';
const DEC7 = STUDIO + '.20261207T153000Z', NOV16 = STUDIO + '.20261116T153000Z', PARTNERS_DEC3 = PARTNERS + '.20261203T180000Z', EZE_DEC8 = EZE + '.20261208T223000Z';
const REC = 'rec-studio-1116', TIDEWATER = 'rec-tidewater-0914', SAM = 'sam@calderfinch.example', KOFI = 'kofi@halvorsenlofts.example';
const TOPIC = 'Halvorsen Lofts client review: stair options', AGENDA = 'Compare stair options <A> and <B>; Kofi brings the fire consultant’s notes.';
const OTHER_AGENDA = 'Stair options A and B; Sam presents the egress widths (changed by another agent session).';
const keyOf = m => m.occurrence_id || m.meeting_id, norm = s => String(s).replace(/\s+/g, ' ').trim();
// Absolute paths and host strings never enter the evidence (pattern built from pieces so that scans of this file stay clean).
const FORBIDDEN = new RegExp(['/ho' + 'me/', '/tm' + 'p/', ['127', '0', '0', '1'].join('\\.'), 'local' + 'host'].join('|'));
// Origins in recorded console, request and sweep entries are replaced before they are kept.
const redact = s => String(s).replace(/https?:\/\/[^/\s'"]+/g, '<host>').replace(new RegExp(FORBIDDEN.source, 'g'), '<path>/').slice(0, 300);
const num = id => Number(String(id).split('-')[0]);
// The proposal's day-14 sequences (§4 "GUI pages and planned sequences"), the checks it asks of every page, and the GUI chains, by step.
const SEQUENCES = [
  ['meetings', 'Upcoming by role → open a meeting', ['01', '02', '03', '25', '27']],
  ['meetings', 'Previous by date → open a recording', ['29', '30', '33']],
  ['meetings', 'Error invalid_time: a reversed Previous range stays on the tab with its filters, also after a reload', ['62']],
  ['meeting', 'Copy the invitation', ['09', '10']],
  ['meeting', 'Download .ics', ['11']],
  ['meeting', 'Cancel an occurrence → cancelled, sequence raised', ['21', '22', '23']],
  ['meeting', 'Error meeting_in_past', ['24']],
  ['meeting', 'Error not_host', ['25', '26']],
  ['schedule', 'Schedule the client review with an external invitee → the invitation and the email record (a lost answer, retried with the same request ID)', ['04', '08', '09']],
  ['schedule', 'Move it', ['14', '16', '17']],
  ['schedule', 'Error security_option_required', ['05']],
  ['schedule', 'Error alternative_host_invalid', ['06']],
  ['schedule', 'Error nonexistent_local_time (02:30 on 2027-03-14, Chicago)', ['07']],
  ['schedule', 'A stale form: an Agent MCP write while the form is open → a conflict, not an overwrite → Refresh', ['14', '15', '16']],
  ['schedule', 'Error invalid_arguments: an empty Topic is refused in its row; the row, its field and the refusal stop below the top bar, as every form row does when a refusal brings it into view', ['111']],
  ['recording', 'Transcript with low-confidence cues and search', ['33', '34']],
  ['recording', 'Share with Sam only, passcode and expiry → the link is shown → stop sharing → a later attempt is refused (Infra event, Refresh)', ['36', '37', '38', '39', '40']],
  ['recording', 'Exempt from auto-delete', ['41']],
  ['recording', 'Error transcript_not_available', ['46']],
  ['recording', 'Error passcode_required', ['35']],
  ['pages', 'Pages 5-8: the shared_with_you notice deep link and the history, summary and settings routes open their pages', ['47']],
  ['all', 'Reload (route and stored state kept)', ['16', '20', '31', '42']],
  ['all', 'Independent change, then the page re-reads: an Agent MCP write (15, Refresh in the conflict message); Infra events evt-cap-01 (28), evt-3108 (32), evt-cap-03 (38), evt-cap-04 (40), each shown when the window regains focus', ['15', '28', '32', '38', '40']],
  ['chain', 'Download .ics → Calendar 1.3.0 Import form → the event under the UID; the newer file moves it, the older is stale_event', ['11', '12', '13', '17', '18', '19']],
  ['chain', 'Transcript .txt → Files 1.0.0 upload form → the same SHA-256; the .vtt download is typed text/vtt and refused', ['43', '44', '45']],
  // Quorumble's own identity and information design (the owner's direction): facts the tools return, never verdicts.
  ['identity', 'Own look in the reference portal’s structure: a full-width top bar (quorum-ring mark and wordmark, search, Schedule, her initials), a left navigation of the four top-level pages with drawn icons, the palette, day headers', ['52']],
  ['identity', 'Own feature 1, two clocks: the meeting’s zone then hers, zones written as the notices write them, and no derived clock-change tag', ['53']],
  ['identity', 'Own feature 2, the change trail: sequence, last change (old → new, when, by the host) and the invitee email log', ['54']],
  ['identity', 'Own feature 3, the lifecycle line with exact instants, the exemption state and the shared-storage meter', ['41', '55']],
  ['identity', 'Own feature 4: low-confidence cues, the generated-summary label, and a Find in transcript action per next step that searches its object phrase when clicked', ['56', '57']],
  ['identity', 'Own feature 5, the sharing card in plain words; a new audience issues a new link', ['58', '59']],
  ['identity', 'Own feature 6: Shared with me (a received recording) and attended meetings in Previous', ['60', '61']],
  // Pages 5-8 (proposal §4 GUI table), run 3 on the evaluation dataset.
  ['history', 'Segments → download chat (the bytes and SHA-256 of history.chat.download)', ['74', '75']],
  ['history', 'Control: an attended meeting shows her times only; Download chat is refused with not_host, in words written to her', ['78']],
  ['history', 'A hosted meeting with no chat saved: the Chat row says so and adds “chat saving was off” only when the settings in force show it off', ['109']],
  ['history', 'An Infra event (the staged summary.ready) shown after the window regains focus; a reload keeps the page', ['76', '77']],
  ['recordings', 'Storage and auto-delete dates → trash → restore', ['79', '81', '82', '83', '84']],
  ['recordings', 'Purge (Delete forever)', ['85', '86']],
  ['recordings', 'Error recovery_expired: another Agent session purged it while the Trash tab showed it', ['89']],
  ['recordings', 'Error share_expired', ['91']],
  ['recordings', 'Error download_not_allowed', ['92']],
  ['recordings', 'A storage_full recording', ['80']],
  ['recordings', 'An Agent MCP write by another session shown after focus; a reload keeps the tab and rows; Shared with me lists the recordings and summaries shared with her', ['87', '88', '90']],
  ['recordings', 'Shared with me names each item’s kind; a summary shared with her opens on its view-only page, from its row and from the shared route with the share as item (the shared_with_you notice link), as a recording share opens on Recording detail', ['90', '110']],
  ['summary', 'Summary beside its transcript → export (the bytes and SHA-256 of summaries.download)', ['102', '105', '106']],
  ['summary', 'Error summary_not_available', ['107']],
  ['summary', 'An Infra event (the staged meeting.held and summary.ready) shown after focus; a reload keeps the list', ['103', '104']],
  ['settings', 'Recording defaults → used by the next meeting', ['93', '94', '95']],
  ['settings', 'Error setting_locked', ['98']],
  ['settings', 'An Agent MCP write by another session shown after focus; a reload keeps the tab and values', ['96', '97']],
  // PR #348 §3: every route of contribution/gui.json, run 1.
  ['routes', 'Every route of contribution/gui.json: a direct visit in a fresh tab, a reload, and Back and Forward through a navigation chain give the same page and state', ['65', '66', '67', '68', '69', '70', '71', '72', '73']],
  // The independent GUI review's findings, fixed in the build's step 4.
  ['review', 'F1: no pre-computed verdict text, such as "no match", on any page', ['108']],
  ['review', 'F2: a refused Save shows its refusal in view and focused', ['63']],
  ['review', 'F3: after Infra evt-3110 (org.updated), Recording detail, the Edit form and the Share panel show what account.get reports', ['99', '100', '101']],
  ['review', 'F4: an open dialog closes on browser Back and cannot act afterwards', ['64']]];
// A next step's object phrase: the same fixed rule as gui/src/app.js (the words after the leading verb, up to the first preposition,
// conjunction, time word or comma, without a leading particle such as "up" or a leading article).
const PREPS = new Set(('to for with by before after on in at from about into until during per via so and or but against over under through across ' +
  'between within without once when if than as out because while unless ahead today tomorrow tonight again').split(' ')), PARTICLES = new Set('up out over off back down in on'.split(' '));
const objectPhrase = text => {
  const words = String(text).trim().replace(/[.!?;:]+$/, '').split(/\s+/).slice(1), out = [];
  while (words.length > 1 && PARTICLES.has(words[0].toLowerCase())) words.shift();
  for (const w of words) {if (PREPS.has(w.toLowerCase()) || /[,;:]$/.test(w)) {if (/[,;:]$/.test(w) && !PREPS.has(w.toLowerCase())) out.push(w.replace(/[,;:]+$/, '')); break;} out.push(w);}
  if (out.length > 1 && /^(the|a|an)$/i.test(out[0])) out.shift();
  return out.join(' ');
};
// Shared with me: the recordings (recordings.list) and the summaries (summaries.list) shared with her, newest received first, as the page
// merges the two shared_with_me lists.
const sharedList = async read => [...(await read('recordings.list', {scope:'shared_with_me'})).received_shares, ...(await read('summaries.list', {scope:'shared_with_me'})).received_shares]
  .sort((a, b) => Date.parse(b.received_at) - Date.parse(a.received_at) || (a.share_id < b.share_id ? -1 : 1));
// The calendar day of an instant in a zone.
const dayIn = (iso, zone) => new Intl.DateTimeFormat('en-CA', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(iso));
// The guard (the owner's direction): pages state facts; none of these verdicts may appear.
const VERDICT = /will be (refused|deleted|blocked)|outdated|old passcode|out of date|mismatch|does not match|no match(es)?\b|before your trip|expires soon/i;
// The page's own words (text, titles and labels, hidden panes included), without the text a tool returns verbatim: transcript cues, the
// recap, next-step and topic text, chat lines, the agenda and the invitation. People in the drafted meetings say "out of date" or
// "does not match"; that is their speech, not a verdict of the page.
const TOOL_TEXT = '.qb-cue-text, .qb-recap, [data-next-step] > div > span:not([class]), .qb-topics p, .qb-chatlog li > span, [data-agenda], pre[data-invitation]';
const verdictOf = pg => pg.evaluate(([re, sel]) => {
  const body = document.body.cloneNode(true);
  for (const n of body.querySelectorAll(sel)) n.remove();
  const words = [body.textContent, ...[...body.querySelectorAll('[title], [aria-label], [placeholder]')].map(n => [n.title, n.getAttribute('aria-label'), n.getAttribute('placeholder')].join(' '))].join('\n');
  return [...new Set(words.match(new RegExp(re, 'gi')) || [])];
}, [VERDICT.source, TOOL_TEXT]);
// A check records what was expected and what was observed; cond() is a boolean check with its observed values.
const chk = (label, expected, observed) => ({label, expected, observed, passed:same(expected, observed)});
const cond = (label, passed, observed = null) => ({label, expected:true, observed, passed:!!passed});

async function run() {
  const staging = process.env.CAPTURE_STAGING ? path.resolve(process.env.CAPTURE_STAGING) : fs.mkdtempSync(path.join(os.tmpdir(), 'quorumble-capture-out-'));
  const shots = path.join(staging, 'screenshots'), downloads = path.join(staging, 'downloads');
  for (const d of [shots, downloads]) {fs.mkdirSync(d, {recursive:true}); for (const f of fs.readdirSync(d)) fs.unlinkSync(path.join(d, f));}
  const S = session('quorumble-capture-'), {prepared, dir:stateDir} = S, steps = [], hosts = [], copies = [], problems = [], qb = new Set();
  let browser, report = null, full = null, runKind = 'fixture', lastStep = 'start', expecting = null;
  try {
    const client = (app, role, run, name, registry = prepared.registry) => S.start(app, role, run, name, {registry});
    const host = async opts => {const h = await start({stateDir, profile:'sandbox', ...opts}); hosts.push(h); return h;};
    const host1 = await host({app:APP, registry:prepared.registry, run:'capture-sandbox'});
    const infra = await client(APP, 'infra', host1.run, 'capture-inspector'), other = await client(APP, 'agent', host1.run, 'capture-other-agent');
    const snap = async (c = infra) => {const r = await c.call('env.snapshot'); return {data:r.snapshot.data, version:r.version, now:r.snapshot.virtual_now};};
    const admin = async (name, args, c = infra) => {
      const r = await c.call(name, {expected_version:(await snap(c)).version, ...args});
      if (!['committed', 'ready'].includes(r.status)) throw new Error(name + ' was refused: ' + JSON.stringify(r).slice(0, 400));
      return r;
    };
    const event = (event_id, at, operation, payload) => admin('env.apply_event', {event:{event_id, at, operation:T + operation, payload}});
    const mcp = async (name, args = {}) => {const r = await other.call(T + name, args); if (!['ok', 'committed'].includes(r.status)) throw new Error(name + ': ' + JSON.stringify(r).slice(0, 400)); return r;};
    // The Host initialised the run from the package registry: fixtures/minimal.json at fixtures/clock.json, as web-demo --seed minimal.
    const FIXTURE = readJson(pkgDir, 'fixtures/minimal.json'), T0 = readJson(pkgDir, 'fixtures/clock.json').initial_time, s0 = await snap();
    const loaded = [cond('MCP state: the run holds fixtures/minimal.json unchanged (SHA-256 of the data)', sha(JSON.stringify(s0.data)) === sha(JSON.stringify(FIXTURE)), {records:records(s0.data).length}),
      chk('MCP state: the run clock is fixtures/clock.json', Date.parse(T0), Date.parse(s0.now))];
    // Applies examples/schedule.json's event with that ID, unchanged.
    const scheduled = id => {const e = readJson(pkgDir, 'examples/schedule.json').find(x => x.event_id === id); return admin('env.apply_event', {event:e}).then(() => e);};
    const advanceTo = async (c, iso, id) => {if (Date.parse(iso) > Date.parse((await snap(c)).now)) await admin('env.advance_time', {virtual_now:iso, request_id:id}, c);};

    // Calendar 1.3.0 and Files 1.0.0: one empty account each for Leona, on their own Web Hosts, at the same clock.
    const other_app = async (app, registry, data, allow, dataset) => {
      const run = 'capture-' + app, i = await client(app, 'infra', run, 'capture-' + app + '-infra', registry), a = await client(app, 'agent', run, 'capture-' + app + '-reader', registry);
      await admin('env.load_seed', {request_id:'capture-' + app + '-seed', data, binding:accountBinding(app, data.account_id), policies:policyFor(allow),
        bundle:accountBundle(dataset, app, 'quorumble-capture-' + app, 'Quorumble GUI capture: one empty ' + app + ' account for Leona')}, i);
      await advanceTo(i, T0, 'capture-' + app + '-clock');
      return {infra:i, agent:a, host:await host({app, registry, run})};
    };
    const cal = await other_app('calendar', CAL_REGISTRY, {account_id:'calendar-leona', owner_person_id:PERSON, calendar_id:'cal-leona', timezone:'America/Chicago', events:[]},
      ['calendar.list', 'calendar.get', 'calendar.import_ics'], 'examples/apps/calendar/contribution/dataset.json');
    const files = await other_app('files', FILES_REGISTRY, {account_id:'files-leona', owner_person_id:PERSON, files:[]}, ['files.list', 'files.get', 'files.put', 'files.read'], 'apps/files/contribution/dataset.json');

    browser = await chromium.launch({headless:true});
    const context = await browser.newContext({viewport:{width:1280, height:900}, timezoneId:'America/Los_Angeles', locale:'en-US', acceptDownloads:true});
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], {origin:host1.url});
    // Every page records its page errors, console errors, failed requests, responses of 400 or more and Content Security Policy
    // violations (a blocked inline style is a console error, not a page error). On a Quorumble page each one fails the run unless the
    // step expects it (expecting: step 08 drops an answer on purpose).
    const watch = (p, label) => {
      const keep = (kind, text) => {
        const expected = !!(label.startsWith('quorumble') && expecting && expecting[kind] && expecting[kind].test(text));
        problems.push({page:label, kind, after:lastStep, text:redact(text), expected, ...(expected ? {expected_by:expecting.step} : {})});
      };
      p.on('pageerror', e => keep('page_error', e.message));
      p.on('console', m => {if (m.type() === 'error') keep(/Content Security Policy|Refused to (apply|load|execute)/i.test(m.text()) ? 'csp_violation' : 'console_error', m.text());});
      p.on('requestfailed', r => keep('failed_request', r.method() + ' ' + r.url() + ' ' + (r.failure() ? r.failure().errorText : '')));
      p.on('response', r => {if (r.status() >= 400) keep('http_error', r.status() + ' ' + r.request().method() + ' ' + r.url());});
      if (label.startsWith('quorumble')) qb.add(p);
      return p;
    };
    const newPage = async (label, ctx = context) => {const p = await ctx.newPage(); p.setDefaultTimeout(15000); return watch(p, label);};
    const page = await newPage('quorumble');
    const settle = async (pg = page) => {
      for (let i = 0; i < 2; i++) {
        await pg.waitForTimeout(120);
        await pg.locator('#app[aria-busy=false]').waitFor();
        if (qb.has(pg)) await pg.waitForFunction(() => {const b = document.querySelector('.qb-frame'); return b && b.dataset.state === 'ready';});
      }
    };
    const text = async (sel, pg = page) => norm(await pg.locator(sel).first().innerText());
    const attr = (sel, name, pg = page) => pg.locator(sel).first().getAttribute(name);
    // An attribute read that does not wait: null when the element is absent.
    const attrOr = (sel, name, pg = page) => pg.evaluate(([s, n]) => {const x = document.querySelector(s); return x ? x.getAttribute(n) : null;}, [sel, name]);
    // A click on a link to the route, as the page's own links navigate: a history entry, then the route renders.
    const linkTo = async (h, pg = page) => {await pg.evaluate(x => {const a = document.createElement('a'); a.href = '#' + x; a.textContent = x; document.body.append(a); a.click(); a.remove();}, h); await settle(pg);};
    // The page and its state as the DOM carries them: route, view and its data attributes, title, breadcrumbs, the current navigation
    // item, the rows of its lists and tables, the settings rows and the form fields.
    const signature = (pg = page) => pg.evaluate(() => {
      const v = document.querySelector('article[data-view]'), f = document.querySelector('.qb-frame'), K = ['row', 'instance', 'recording', 'share', 'summary', 'occurrence', 'participant', 'cue', 'state', 'status', 'sequence'];
      const rows = [...document.querySelectorAll('[data-list] [data-row], [data-list] [data-instance], [data-list] tr[data-recording], [data-list] tr[data-share], [data-list] tr[data-summary], ' +
        '[data-panel=occurrences] tr[data-occurrence], [data-panel=participants] tr[data-participant], [data-panel=transcript] [data-cue]')].map(n => K.map(k => n.dataset[k] === undefined ? null : n.dataset[k]));
      return {hash:location.hash, page:f.dataset.page, item:f.dataset.item, view:v ? v.dataset.view : null, data:v ? {...v.dataset} : null, title:(document.querySelector('h1') || {}).textContent || '',
        nav:(document.querySelector('nav.qb-nav [aria-current=page]') || {dataset:{}}).dataset.nav || '', crumbs:[...document.querySelectorAll('.qb-crumbs a, .qb-crumbs [aria-current=page]')].map(x => x.textContent.trim()),
        rows, settings:[...document.querySelectorAll('[data-setting]')].map(n => {const c = n.querySelector('[data-field]'); return [n.dataset.setting, n.dataset.locked, c ? (c.getAttribute('role') === 'switch' ? c.getAttribute('aria-checked') : c.value) : null];}),
        fields:[...document.querySelectorAll('[data-view=schedule] [data-field]')].map(n => [n.dataset.field, n.type === 'checkbox' ? n.checked : n.value])};
    });
    const attrs = (sel, name, pg = page) => pg.locator(sel).evaluateAll((n, k) => n.map(x => x.getAttribute(k)), name);
    const hash = (pg = page) => pg.evaluate(() => location.hash);
    const click = async (sel, pg = page) => {await pg.locator(sel).first().click(); await settle(pg);};
    const fill = (sel, value) => page.locator(sel).first().fill(value);
    // The form's When row (a date and a time), its duration (hours and minutes) and its people fields (a chip per email; × removes one).
    const startAt = async local => {await fill('[data-field=start_date]', local.slice(0, 10)); await fill('[data-field=start_time]', local.slice(11, 16));};
    const startShown = () => page.evaluate(() => document.querySelector('[data-field=start_date]').value + 'T' + document.querySelector('[data-field=start_time]').value);
    const durationShown = () => page.evaluate(() => String(Number(document.querySelector('[data-field=duration_hours]').value) * 60 + Number(document.querySelector('[data-field=duration_minutes]').value)));
    const addPerson = async (name, email) => {await fill('[data-field=' + name + ']', email); await page.locator('[data-field=' + name + ']').press('Enter');};
    const removePerson = (name, email) => page.locator('[data-people=' + name + '] [data-person="' + email + '"] [data-action=remove-person]').click();
    const alertCode = async sel => {await page.waitForFunction(s => document.querySelector(s)?.dataset.code, sel); return attr(sel, 'data-code');};
    const flashed = async () => {await page.locator('.qb-frame .notice.ok').waitFor(); await settle();};
    // The window regains focus (as when she comes back to the tab): the page reads again if Quorumble changed meanwhile.
    const refresh = async () => {await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await settle();};
    const openRow = key => click('[data-row="' + key + '"] [data-action=open-meeting]');
    const role = async (value, list = 'upcoming') => {await page.locator('[data-list=' + list + '] [data-filter=role]').selectOption(value); await settle();};
    let downloadCount = 0;
    const grab = async (sel, pg = page) => {
      const [dl] = await Promise.all([pg.waitForEvent('download'), pg.locator(sel).first().click()]);
      // Each download keeps its suggested name (in its own folder), so a later upload carries the same filename.
      const dir = path.join(downloads, String(++downloadCount).padStart(2, '0')), file = path.join(dir, dl.suggestedFilename());
      fs.mkdirSync(dir, {recursive:true}); await dl.saveAs(file); return {name:dl.suggestedFilename(), file, bytes:fs.readFileSync(file)};
    };
    let stepInfra = infra;
    const step = async (id, {page:workflow, state, control, description, checks, refs = {}, on = page, focus = null}) => {
      await settle(on);
      const s = await snap(stepInfra), file = id + '.png', verdict = qb.has(on) ? await verdictOf(on) : [];
      await on.evaluate(sel => {const n = sel && document.querySelector(sel); if (n) {n.scrollIntoView({block:'start'}); window.scrollBy(0, -80);} else window.scrollTo(0, 0);}, focus);
      await on.screenshot({path:path.join(shots, file)});
      const entry = {id, run:runKind, file:'screenshots/' + file, page:workflow, state, action:control, description, virtual_now:s.now, version:s.version, records:refs, checks,
        ...(verdict.length ? {verdict} : {}), passed:checks.every(c => c.passed)};
      steps.push(entry); lastStep = id; console.log((entry.passed ? 'ok   ' : 'FAIL ') + id + '  ' + description);
      if (verdict.length) console.log('     verdict text on the page: ' + verdict.join(' | '));
      for (const c of checks) if (!c.passed) console.log('     failed: ' + c.label + ' ' + JSON.stringify({expected:c.expected, observed:c.observed}).slice(0, 600));
    };
    const meetingOf = (s, id) => s.data.meetings.find(m => m.meeting_id === id);
    const v0 = (await snap()).version;
    await page.goto(host1.accessUrl); await page.locator('#app[aria-busy=false]').waitFor(); await settle();

    // ==== Meetings: Upcoming by role → open a meeting ====
    let up = (await mcp('meetings.list', {role:'all'})).meetings, s = await snap();
    await step('01-meetings-upcoming', {page:'meetings', state:'start', control:'Open the Meetings page', description:'Meetings, Upcoming, all roles: the next 30 days from Wed Nov 18, 11:00 AM CST (the smoke fixture’s clock), grouped by day in her zone',
      checks:[...loaded, chk('Rows (meeting or occurrence IDs) equal meetings.list in order', up.map(keyOf), await attrs('[data-list=upcoming] [data-row]', 'data-row')),
        chk('Roles shown equal meetings.list', up.map(m => m.role), await attrs('[data-list=upcoming] [data-row]', 'data-role')),
        chk('Route', '#page=meetings', await hash()), chk('MCP state: version unchanged since the seed', v0, s.version)], refs:{rows:up.length}});
    await role('host');
    up = (await mcp('meetings.list', {role:'host'})).meetings;
    await step('02-meetings-upcoming-host', {page:'meetings', state:'action', control:'Role: Hosting', description:'Upcoming filtered to the meetings she hosts',
      checks:[chk('Rows equal meetings.list role=host', up.map(keyOf), await attrs('[data-list=upcoming] [data-row]', 'data-row')),
        cond('Every row is hers to host', up.length > 0 && (await attrs('[data-list=upcoming] [data-row]', 'data-role')).every(r => r === 'host')),
        chk('Route keeps the role', '#page=meetings&role=host', await hash())]});
    await openRow(REVIEW);
    let m = (await mcp('meetings.get', {id:REVIEW})).meeting, inv = await mcp('meetings.invitation', {id:REVIEW}); s = await snap();
    await step('03-meeting-detail', {page:'meeting', state:'result', control:'Row topic: Halvorsen Lofts design review', description:'Meeting detail of the client review: time, number, passcode, link, sequence 2, the invitation and the three emails to Kofi',
      checks:[chk('Shown meeting ID, start, passcode, join link and sequence equal meetings.get', [m.meeting_id, m.start, m.passcode, m.join_url, String(m.sequence)],
          await page.locator('[data-view=meeting]').evaluate(n => ['meeting', 'start', 'passcode', 'joinUrl', 'sequence'].map(k => n.dataset[k]))),
        chk('Invitee email rows equal meetings.get invitee_emails', m.invitee_emails.map(e => e.email_id), await attrs('[data-panel=emails] [data-email]', 'data-email')),
        chk('Invitation text equals meetings.invitation', inv.text, await page.locator('[data-invitation]').textContent()),
        chk('MCP state: stored sequence and passcode', [m.sequence, m.passcode], [meetingOf(s, REVIEW).sequence, meetingOf(s, REVIEW).passcode]),
        chk('Route carries where the page was opened from', '#' + new URLSearchParams({page:'meeting', item:REVIEW, back:'page=meetings&role=host'}), await hash()),
        chk('The Meetings breadcrumb returns to the Hosting filter', '#page=meetings&role=host', await attr('[data-crumb=meetings]', 'href'))], refs:{meeting_id:REVIEW}});

    // ==== Schedule: the client review with an external invitee, its error paths, a lost answer and the retry ====
    await click('[data-action=top-schedule]');
    const acct = (await mcp('account.get')).account, locked = new Map(acct.locks.map(l => [l.setting, l.value]));
    const defaults = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-view=schedule] [data-field]')].map(n => [n.dataset.field, n.type === 'checkbox' ? n.checked : n.value])));
    const jbhDisabled = await page.locator('[data-field=join_before_host]').isDisabled();
    await fill('[data-field=topic]', TOPIC); await fill('[data-field=agenda]', AGENDA);
    await startAt('2026-12-10T10:00'); await page.locator('[data-field=duration_hours]').selectOption('1'); await page.locator('[data-field=duration_minutes]').selectOption('0');
    await addPerson('invitees', KOFI); await addPerson('alternative_hosts', SAM);
    const settingsKeys = ['waiting_room', 'who_can_join', 'join_before_host', 'auto_recording', 'transcript', 'summary', 'summary_recipients', 'save_chat'];
    await step('04-schedule-form', {page:'schedule', state:'action', control:'Top bar: Schedule', description:'Schedule form with her defaults (join before host locked by Calder Finch), filled for the client review with Kofi as invitee and Sam as alternative host',
      checks:[chk('Defaults equal account.get settings (locked values where Calder Finch locks them)', settingsKeys.map(k => locked.has(k) ? locked.get(k) : acct.settings[k]), settingsKeys.map(k => defaults[k])),
        chk('Passcode on by default (passcode_new_meetings) and time zone hers', [acct.settings.passcode_new_meetings, acct.user.time_zone], [defaults.use_passcode, defaults.time_zone]),
        chk('Join before host is locked on the form', locked.has('join_before_host'), jbhDisabled), chk('Route', '#page=schedule', await hash())], focus:'[data-view=schedule]'});
    const created = st => st.data.meetings.filter(x => x.topic === TOPIC);
    const refusal = async (id, control, description, code, focus = '[data-group=security]') => {
      const before = await snap();
      await page.locator('[data-action=save-meeting]').click();
      const shown = await alertCode('[data-alert=schedule]'), after = await snap();
      await step(id, {page:'schedule', state:'error', control, description, focus,
        checks:[chk('Page shows the refusal code', code, shown), chk('MCP state: no meeting created, version unchanged', [0, before.version], [created(after).length, after.version])]});
    };
    await page.locator('[data-field=use_passcode]').uncheck();
    await refusal('05-schedule-security-required', 'Passcode off, waiting room off, anyone can join → Schedule', 'Every security option off while Calder Finch requires one: security_option_required', 'security_option_required');
    await page.locator('[data-field=use_passcode]').check(); await addPerson('alternative_hosts', KOFI);
    await refusal('06-schedule-alternative-host-invalid', 'Alternative hosts: add kofi@halvorsenlofts.example → Schedule', 'Kofi is not a licensed Calder Finch member: alternative_host_invalid', 'alternative_host_invalid', '[data-group=people]');
    await removePerson('alternative_hosts', KOFI); await startAt('2027-03-14T02:30');
    await refusal('07-schedule-nonexistent-time', 'Remove Kofi (×) from alternative hosts; 2027-03-14 02:30 Central Time (Chicago) → Schedule', '02:30 on 2027-03-14 does not exist in Chicago (clocks jump to 03:00): nonexistent_local_time', 'nonexistent_local_time', '[data-view=schedule]');
    // F2 (the independent review): Save sits at the foot of a long form; a refusal shown in the When row is scrolled below the top bar
    // and focused. 01:30 on 2027-11-07 happens twice in Chicago, so the refusal and both offsets must be in view. Measured before step()
    // scrolls for its screenshot.
    await startAt('2027-11-07T01:30');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const f2Before = await snap(), f2Scroll = await page.evaluate(() => Math.round(window.scrollY));
    await page.locator('[data-action=save-meeting]').click();
    const f2Code = await alertCode('[data-alert=schedule]'); await settle();
    const f2 = await page.evaluate(() => {
      const a = document.querySelector('[data-alert=schedule]'), r = a.getBoundingClientRect(), top = document.querySelector('header.qb-top').getBoundingClientRect();
      const offsets = [...document.querySelectorAll('[data-field=start_offset]')].map(o => {const b = o.closest('label').getBoundingClientRect(); return [o.dataset.offset, Math.round(b.top) >= Math.round(top.bottom) && b.bottom <= innerHeight];});
      return {inView:Math.round(r.top) >= Math.round(top.bottom) && r.bottom <= innerHeight && r.height > 0, top:Math.round(r.top), bottom:Math.round(r.bottom), bar:Math.round(top.bottom),
        focused:document.activeElement === a, row:(a.closest('[data-group]') || {dataset:{}}).dataset.group, offsets, text:a.textContent.trim()};
    });
    const f2After = await snap();
    await step('63-f2-refusal-in-view', {page:'schedule', state:'error', control:'Date 2027-11-07, time 01:30 (Central Time), scroll to the foot of the form → Schedule', description:'F2 (review): a refusal after Save from the foot of the form is scrolled below the top bar and focused; 01:30 on 2027-11-07 happens twice in Chicago, so the App refuses it as ambiguous and the page offers both offsets, in view',
      checks:[chk('The App refuses the wall time as ambiguous (ambiguous_local_time)', 'ambiguous_local_time', f2Code),
        cond('Save was clicked from the foot of the form (the page was scrolled down)', f2Scroll > 300, {scrollY:f2Scroll}),
        cond('The refusal is in view: below the 64 px top bar and inside the 900 px window', f2.inView, {top:f2.top, bottom:f2.bottom, top_bar_bottom:f2.bar}),
        chk('The refusal has the focus and sits in the When row', [true, 'when'], [f2.focused, f2.row]),
        chk('Both offsets are offered, each in view', [['GMT−5:00', true], ['GMT−6:00', true]], f2.offsets),
        cond('Worded for her, without the code', !/ambiguous_local_time/.test(f2.text) && f2.text.length > 20, f2.text),
        chk('MCP state: no meeting created, version unchanged', [0, f2Before.version], [created(f2After).length, f2After.version])], focus:'[data-group=when]'});
    await startAt('2026-12-10T10:00');
    // The first answer is lost after Core commits: the route forwards the request, then drops the response.
    const calls = [];
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (body.name !== T + 'meetings.create' || calls.length) return route.continue();
      const response = await route.fetch(); calls.push({request:body, response:await response.json()}); await route.abort('failed');
    });
    let before = await snap();
    // The dropped answer is a failed request (and Chromium's console line for it) that this step expects.
    expecting = {step:'08-schedule-lost-answer', failed_request:/\/api\/call net::ERR_FAILED/, console_error:/Failed to load resource/};
    await page.locator('[data-action=save-meeting]').click();
    const lost = await alertCode('[data-alert=schedule]'); s = await snap(); await page.unroute('**/api/call'); await page.waitForTimeout(300); expecting = null;
    const firstId = calls[0] && calls[0].request.arguments.request_id, NEW = calls[0] && calls[0].response.id;
    await step('08-schedule-lost-answer', {page:'schedule', state:'error', control:'Schedule (the answer is dropped on the way back)', description:'Core committed the meeting but the answer never reached the page: it reports request_failed and keeps the form unchanged',
      checks:[chk('Page shows request_failed', 'request_failed', lost), chk('Core answered committed', 'committed', calls[0] && calls[0].response.status),
        chk('MCP state: exactly one meeting stored, written by that request', [1, firstId], [created(s).length, created(s)[0] && created(s)[0].history[0].acted_by.request_id]),
        cond('MCP state: version moved by that one write', !same(before.version, s.version))], refs:{request_id:firstId, meeting_id:NEW}, focus:'[data-alert=schedule]'});
    const [retry] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/call') && (r.request().postData() || '').includes(T + 'meetings.create')), page.locator('[data-action=save-meeting]').click()]);
    const retryBody = retry.request().postDataJSON(), retryAnswer = await retry.json();
    await flashed();
    m = (await mcp('meetings.get', {id:NEW})).meeting; inv = await mcp('meetings.invitation', {id:NEW}); s = await snap();
    const sent = s.data.invitee_emails.filter(e => e.meeting_id === NEW);
    await step('09-schedule-created', {page:'meeting', state:'result', control:'Schedule again, unchanged', description:'The unchanged retry reuses the request ID; Core returns the stored receipt (duplicate) and the page opens the meeting with its invitation and the email record',
      checks:[chk('Retry carried the same request ID', firstId, retryBody.arguments.request_id), chk('Core answered with the stored receipt', ['committed', true, NEW], [retryAnswer.status, retryAnswer.duplicate, retryAnswer.id]),
        chk('MCP state: still one meeting, one created entry, one invitation email to Kofi by that request', [1, 1, [['invitation', KOFI, firstId]]],
          [created(s).length, meetingOf(s, NEW).history.filter(h => h.action === 'created').length, sent.map(e => [e.kind, e.to, e.acted_by.request_id])]),
        chk('Page shows the meeting, its invitation text and its email rows', [NEW, inv.text, m.invitee_emails.map(e => e.email_id)],
          [await attr('[data-view=meeting]', 'data-meeting'), await page.locator('[data-invitation]').textContent(), await attrs('[data-panel=emails] [data-email]', 'data-email')]),
        cond('The agenda is shown as text, angle brackets included', (await page.locator('[data-agenda]').textContent()).includes('<A> and <B>') && (await page.locator('[data-agenda] a, [data-agenda] b').count()) === 0),
        chk('Route', '#page=meeting&item=' + NEW, await hash())], refs:{meeting_id:NEW, request_id:firstId}, focus:'.qb-frame .notice.ok'});

    // ==== Meeting detail: copy the invitation, download .ics → Calendar 1.3.0's Import form ====
    await page.locator('[data-action=copy-invitation]').click();
    await page.waitForFunction(() => /copied/.test(document.querySelector('[data-note=meeting]')?.textContent || ''));
    const clip = await page.evaluate(() => navigator.clipboard.readText()); inv = await mcp('meetings.invitation', {id:NEW}); before = s; s = await snap();
    await step('10-meeting-copy-invitation', {page:'meeting', state:'action', control:'Copy invitation', description:'Copy invitation puts meetings.invitation’s text on the clipboard (topic, both zones, link, number, passcode)',
      checks:[chk('Clipboard equals meetings.invitation text', inv.text, clip), cond('It carries the stored link and passcode', clip.includes(m.join_url) && clip.includes(m.passcode), {join_url:m.join_url, passcode:m.passcode}),
        chk('MCP state: version unchanged (a read)', before.version, s.version)], focus:'[data-view=meeting]'});
    const ics0 = await grab('[data-view=meeting] [data-panel=time] [data-action=download-ics]'), ics0Read = await mcp('meetings.ics', {id:NEW});
    await step('11-meeting-download-ics', {page:'meeting', state:'action', control:'Download .ics', description:'Download .ics saves the meeting’s calendar file (UID, sequence 0) as a browser download',
      checks:[chk('File equals meetings.ics (name, SHA-256)', [ics0Read.file.filename, ics0Read.file.sha256], [ics0.name, sha(ics0.bytes)]),
        cond('UID and sequence of meetings.get', ics0.bytes.toString('utf8').includes('UID:' + NEW + '@quorumble.example\r\n') && ics0.bytes.toString('utf8').includes('SEQUENCE:' + m.sequence + '\r\n'), {uid:ics0Read.uid, sequence:ics0Read.sequence})],
      refs:{uid:ics0Read.uid, sha256:sha(ics0.bytes)}, focus:'[data-view=meeting]'});
    const calPage = await newPage('calendar');
    const calSnap = () => snap(cal.infra), calEvents = async () => (await cal.agent.call('calendar.list', {include_cancelled:true})).events;
    const importForm = async bytes => {await calPage.locator('.sidebar .actions button', {hasText:'Import calendar'}).click(); await calPage.locator('dialog[open] [data-field=text]').fill(bytes.toString('utf8'));};
    const importSend = async () => {
      await calPage.locator('dialog[open] button[type=submit]').click();
      await calPage.waitForFunction(() => {const d = document.querySelector('dialog'); return !d.open || d.querySelector('.form-error').dataset.code;});
      return calPage.evaluate(() => document.querySelector('dialog').open ? document.querySelector('dialog .form-error').dataset.code : null);
    };
    await calPage.goto(cal.host.accessUrl); await settle(calPage);
    await importForm(ics0.bytes);
    await step('12-calendar-import-form', {page:'meeting', state:'action', on:calPage, control:'Calendar 1.3.0 → Import calendar', description:'Calendar 1.3.0’s own page (examples/apps/calendar on runtime/web/server.cjs): its Import calendar form holds the downloaded file’s text',
      checks:[chk('Form text equals the downloaded file (line endings aside)', ics0.bytes.toString('utf8').replace(/\r/g, ''), (await calPage.locator('dialog[open] [data-field=text]').inputValue()).replace(/\r/g, ''))], refs:{calendar_run:cal.host.run}});
    const imported = await importSend(); await calPage.reload(); await settle(calPage);
    let events = await calEvents(), calEvt = events.find(e => e.uid === NEW + '@quorumble.example');
    await step('13-calendar-imported', {page:'meeting', state:'result', on:calPage, control:'Import calendar', description:'Calendar holds the meeting under its UID at sequence 0, at the time meetings.get gives',
      checks:[chk('Form closed without a refusal', null, imported), chk('Calendar MCP read: the event under the UID, sequence and times of meetings.get', [ics0Read.uid, m.sequence, Date.parse(m.start), Date.parse(m.end)],
          calEvt ? [calEvt.uid, calEvt.sequence, Date.parse(calEvt.start), Date.parse(calEvt.end)] : null),
        cond('Calendar page lists it', !!calEvt && (await calPage.locator('[data-record-id="' + calEvt.id + '"]').count()) > 0)], refs:{calendar_event_id:calEvt && calEvt.id}});

    // ==== Edit: move it, with an Agent write while the form is open ====
    await page.bringToFront(); await click('[data-view=meeting] [data-action=edit]');
    await startAt('2026-12-11T10:00');
    s = await snap();
    await step('14-meeting-edit-form', {page:'schedule', state:'action', control:'Edit → date 2026-12-11 10:00', description:'Edit form of the new meeting, opened at the current version, with the new date typed in',
      checks:[chk('Form fields prefilled from meetings.get (topic, agenda, time zone, duration)', [m.topic, m.agenda, m.time_zone, String(m.duration_min)],
          [...await page.evaluate(() => ['topic', 'agenda', 'time_zone'].map(k => document.querySelector('[data-field=' + k + ']').value)), await durationShown()]),
        chk('The form holds the version it was opened at', s.version.epoch + ':' + s.version.revision, await attr('[data-view=schedule]', 'data-version')), chk('Route', '#page=schedule&item=' + NEW, await hash())], focus:'[data-view=schedule]'});
    const write = await other.call(T + 'meetings.update', {id:NEW, patch:{agenda:OTHER_AGENDA}, notify_invitees:false, expected_version:(await snap()).version, request_id:'capture-other-agent-agenda'});
    const afterWrite = await snap();
    // The window regains focus after that write: Quorumble changed, but the form holds unsaved edits, so the page keeps it as opened.
    const openedVersion = await attr('[data-view=schedule]', 'data-version'); await refresh();
    const kept = [await attr('[data-view=schedule]', 'data-version'), await startShown()];
    await page.locator('[data-action=save-meeting]').click();
    const stale = await alertCode('[data-alert=schedule]'); s = await snap();
    await step('15-meeting-edit-conflict', {page:'schedule', state:'error', control:'An Agent MCP write (agenda) by another session, the window regains focus, then Save', description:'Another Agent session changed the agenda while the form was open; regaining focus does not reload a form with unsaved edits; Save shows a conflict and overwrites nothing',
      checks:[chk('Independent Agent write committed', 'committed', write.status),
        chk('Regaining focus keeps the form with unsaved edits as opened (its version and the typed date)', [openedVersion, '2026-12-11T10:00'], kept), chk('Page shows stale_version', 'stale_version', stale),
        cond('Page says nothing was overwritten', (await text('[data-alert=schedule]')).includes('Nothing was overwritten')),
        chk('MCP state: start, sequence and the other agenda kept; version is the Agent write’s', [Date.parse(m.start), m.sequence, OTHER_AGENDA, afterWrite.version],
          [Date.parse(meetingOf(s, NEW).start), meetingOf(s, NEW).sequence, meetingOf(s, NEW).agenda, s.version]),
        chk('MCP state: the last history entry is the other session’s request', 'capture-other-agent-agenda', meetingOf(s, NEW).history.at(-1).acted_by.request_id)],
      refs:{request_id:'capture-other-agent-agenda'}, focus:'[data-alert=schedule]'});
    await click('[data-alert=schedule] [data-action=refresh]');
    const prefill = async () => [await page.locator('[data-field=agenda]').inputValue(), await startShown()];
    const refreshed = await prefill(), refreshedVersion = await attr('[data-view=schedule]', 'data-version');
    before = await snap(); await page.reload(); await settle(); s = await snap();
    await step('16-meeting-edit-refreshed', {page:'schedule', state:'intermediate', control:'Refresh (in the conflict message), then a browser reload', description:'After Refresh the form shows the other session’s agenda and the stored time, at the new version; a browser reload keeps the edit route and the same values',
      checks:[chk('After Refresh: agenda and time equal meetings.get now', [OTHER_AGENDA, meetingOf(s, NEW).start.slice(0, 16)], refreshed),
        chk('After Refresh the form holds the current version', s.version.epoch + ':' + s.version.revision, refreshedVersion),
        chk('After the reload: route, agenda, time and version kept', ['#page=schedule&item=' + NEW, [OTHER_AGENDA, meetingOf(s, NEW).start.slice(0, 16)], s.version.epoch + ':' + s.version.revision],
          [await hash(), await prefill(), await attr('[data-view=schedule]', 'data-version')]),
        chk('MCP state: version unchanged by the reload', before.version, s.version)], focus:'[data-view=schedule]'});
    await startAt('2026-12-11T10:00');
    await page.locator('[data-action=save-meeting]').click(); await flashed();
    const m2 = (await mcp('meetings.get', {id:NEW})).meeting; s = await snap();
    const upd = m2.invitee_emails.filter(e => e.kind === 'update');
    await step('17-meeting-moved', {page:'meeting', state:'result', control:'Date 2026-12-11 10:00 → Save', description:'Moved to Fri Dec 11, 10:00 AM CST: sequence 1, an update email to Kofi, and the other session’s agenda kept',
      checks:[chk('MCP state: start is 2026-12-11 10:00 in Chicago, sequence raised by one, agenda kept', ['2026-12-11T10:00', m.sequence + 1, OTHER_AGENDA],
          [meetingOf(s, NEW).start.slice(0, 16), meetingOf(s, NEW).sequence, meetingOf(s, NEW).agenda]),
        chk('MCP read: one update email to Kofi at the new sequence', [[KOFI, m2.sequence]], upd.map(e => [e.to, e.sequence])),
        chk('Page shows the stored start, sequence and email rows', [m2.start, String(m2.sequence), m2.invitee_emails.map(e => e.email_id)],
          [await attr('[data-view=meeting]', 'data-start'), await attr('[data-view=meeting]', 'data-sequence'), await attrs('[data-panel=emails] [data-email]', 'data-email')]),
        chk('MCP state: written through the page (acted_by tool, a web request ID)', ['tool', true], [meetingOf(s, NEW).history.at(-1).acted_by.via, /^web-/.test(meetingOf(s, NEW).history.at(-1).acted_by.request_id)])],
      refs:{meeting_id:NEW, sequence:m2.sequence}, focus:'.qb-frame .notice.ok'});
    const ics1 = await grab('[data-view=meeting] [data-panel=time] [data-action=download-ics]'), ics1Read = await mcp('meetings.ics', {id:NEW});
    await calPage.bringToFront(); await calPage.reload(); await settle(calPage);
    await importForm(ics1.bytes); const reimported = await importSend(); await calPage.reload(); await settle(calPage);
    events = await calEvents(); const moved = events.find(e => e.uid === NEW + '@quorumble.example');
    await step('18-calendar-reimport', {page:'meeting', state:'result', on:calPage, control:'Download .ics again → Import calendar', description:'The newer file (sequence 1) imported through the same form moves the same Calendar event',
      checks:[chk('Downloaded file equals meetings.ics at the new sequence', [ics1Read.file.sha256, m2.sequence], [sha(ics1.bytes), ics1Read.sequence]),
        chk('Calendar MCP read: same event, new times and sequence, still one event', [null, calEvt && calEvt.id, Date.parse(m2.start), Date.parse(m2.end), m2.sequence, 1],
          [reimported, moved && moved.id, moved && Date.parse(moved.start), moved && Date.parse(moved.end), moved && moved.sequence, events.length])], refs:{calendar_event_id:moved && moved.id}});
    const calBefore = await calSnap();
    await importForm(ics0.bytes); const staleCal = await importSend(); const calAfter = await calSnap();
    await step('19-calendar-stale', {page:'meeting', state:'error', on:calPage, control:'Import calendar (the first download)', description:'Importing the older sequence-0 file again is refused with stale_event; Calendar is unchanged',
      checks:[chk('Calendar page shows stale_event', 'stale_event', staleCal), chk('Calendar MCP state and version unchanged', [calBefore.data, calBefore.version], [calAfter.data, calAfter.version])]});
    await calPage.locator('dialog[open] button', {hasText:'Cancel'}).click();
    await page.bringToFront(); before = await snap(); await page.reload(); await settle(); s = await snap();
    await step('20-meeting-reload', {page:'meeting', state:'result', control:'Browser reload', description:'Reload keeps the route and shows the stored meeting again (sequence 1, two emails)',
      checks:[chk('Route kept', '#page=meeting&item=' + NEW, await hash()), chk('Page shows meetings.get', [NEW, String(m2.sequence), m2.invitee_emails.length],
          [await attr('[data-view=meeting]', 'data-meeting'), await attr('[data-view=meeting]', 'data-sequence'), await page.locator('[data-panel=emails] [data-email]').count()]),
        chk('MCP state: version unchanged by the reload', before.version, s.version)]});

    // ==== Meeting detail: cancel an occurrence → cancelled, sequence raised; meeting_in_past; not_host ====
    await click('[data-crumb=meetings]'); await openRow(DEC7);
    let series = (await mcp('meetings.get', {id:STUDIO})).meeting;
    const occRows = () => page.locator('[data-panel=occurrences] tr[data-occurrence]').evaluateAll(n => n.map(x => [x.dataset.occurrence, x.dataset.status, x.dataset.sequence]));
    await step('21-series-detail', {page:'meeting', state:'start', control:'Upcoming row: Studio weekly, Mon Dec 7', description:'The weekly studio series she hosts: six occurrences with status and sequence; the Dec 7 row is the one opened',
      checks:[chk('Occurrence rows equal meetings.get (ID, status, sequence)', series.occurrences.map(o => [o.occurrence_id, o.status, String(o.sequence)]), await occRows()),
        chk('The opened occurrence is marked', DEC7, await attr('[data-panel=occurrences] tr.selected', 'data-occurrence')), chk('Route', '#page=meeting&item=' + STUDIO + '&occurrence=' + encodeURIComponent(DEC7).replace(/%2E/g, '.'), await hash())],
      refs:{meeting_id:STUDIO}, focus:'[data-panel=occurrences]'});
    const DLG = 'dialog[data-dialog=delete]';
    await page.locator('tr[data-occurrence="' + DEC7 + '"] [data-action=delete]').click(); await page.locator(DLG).waitFor();
    await step('22-series-delete-dialog', {page:'meeting', state:'action', control:'Delete (Dec 7 row)', description:'The Delete dialog for the Dec 7 occurrence: only this occurrence, email the five invitees',
      checks:[chk('Dialog names the Dec 7 occurrence; scope and notify defaults', [DEC7, true, true],
        [await attr(DLG, 'data-occurrence'), await page.locator(DLG + ' [data-field=scope-occurrence]').isChecked(), await page.locator(DLG + ' [data-field=notify_invitees]').isChecked()])], focus:DLG});
    before = await snap();
    await page.locator(DLG + ' [data-action=confirm-delete]').click(); await flashed();
    const series2 = (await mcp('meetings.get', {id:STUDIO})).meeting; s = await snap();
    const o0 = series.occurrences.find(o => o.occurrence_id === DEC7), o1 = series2.occurrences.find(o => o.occurrence_id === DEC7);
    const cancelMails = s.data.invitee_emails.filter(e => e.meeting_id === STUDIO && e.kind === 'cancellation' && e.occurrence_id === DEC7);
    const cancelled = await grab('[data-action=download-export]'), cancelledText = cancelled.bytes.toString('utf8');
    await step('23-series-occurrence-cancelled', {page:'meeting', state:'result', control:'Delete (only this occurrence)', description:'Dec 7 cancelled: its sequence and the series’ rise by one, five cancellation emails recorded, and the STATUS:CANCELLED .ics offered',
      checks:[chk('MCP state: the occurrence is cancelled with sequence + 1; the meeting sequence + 1', ['cancelled', o0.sequence + 1, series.sequence + 1],
          [s.data.meetings.find(x => x.meeting_id === STUDIO).occurrences.find(o => o.occurrence_id === DEC7).status, o1.sequence, series2.sequence]),
        chk('MCP state: one cancellation email per invitee, by the page’s request', [series.invitees.map(i => i.email).sort(), 'tool'], [cancelMails.map(e => e.to).sort(), cancelMails[0] && cancelMails[0].acted_by.via]),
        chk('Page shows the row cancelled at the new sequence', ['cancelled', String(o1.sequence)], [await attr('tr[data-occurrence="' + DEC7 + '"]', 'data-status'), await attr('tr[data-occurrence="' + DEC7 + '"]', 'data-sequence')]),
        cond('The offered .ics is the cancellation of that occurrence', cancelledText.includes('UID:' + DEC7 + '@quorumble.example') && cancelledText.includes('STATUS:CANCELLED') && cancelledText.includes('SEQUENCE:' + o1.sequence + '\r\n'), {file:cancelled.name})],
      refs:{occurrence_id:DEC7, sequence:o1.sequence, emails:cancelMails.length}, focus:'.qb-frame .notice.ok'});
    await page.locator('tr[data-occurrence="' + NOV16 + '"] [data-action=delete]').click(); await page.locator(DLG).waitFor();
    before = await snap(); await page.locator(DLG + ' [data-action=confirm-delete]').click();
    const past = await alertCode('[data-alert=delete]'); s = await snap();
    const nov16 = (await mcp('meetings.get', {id:STUDIO})).meeting.occurrences.find(o => o.occurrence_id === NOV16);
    await step('24-series-meeting-in-past', {page:'meeting', state:'error', control:'Delete (Nov 16 row) → Delete', description:'Cancelling the Nov 16 occurrence, which was held two days earlier, is refused with meeting_in_past',
      checks:[chk('Page shows meeting_in_past', 'meeting_in_past', past), cond('meetings.get shows it past (held or ended)', ['held', 'ended'].includes(nov16.status), nov16.status),
        chk('The page row shows the meetings.get status', nov16.status, await attr('tr[data-occurrence="' + NOV16 + '"]', 'data-status')),
        chk('MCP state: version unchanged', before.version, s.version)], focus:DLG});
    await page.locator(DLG + ' [data-action=keep]').click(); await click('[data-crumb=meetings]'); await role('alternative_host');
    up = (await mcp('meetings.list', {role:'alternative_host'})).meetings;
    await step('25-upcoming-alternative-host', {page:'meetings', state:'action', control:'Breadcrumb Meetings → Role: Alternative host', description:'Upcoming filtered to meetings where she is an alternative host: the partners’ monthly series Elise Finch hosts',
      checks:[chk('Rows equal meetings.list role=alternative_host', up.map(keyOf), await attrs('[data-list=upcoming] [data-row]', 'data-row')), cond('At least one row', up.length > 0)]});
    await openRow(PARTNERS_DEC3);
    await page.locator('tr[data-occurrence="' + PARTNERS_DEC3 + '"] [data-action=delete]').click(); await page.locator(DLG).waitFor();
    before = await snap(); await page.locator(DLG + ' [data-action=confirm-delete]').click();
    const notHost = await alertCode('[data-alert=delete]'); s = await snap();
    await step('26-not-host', {page:'meeting', state:'error', control:'Delete (Dec 3 occurrence of Partners monthly) → Delete', description:'She is only an alternative host: cancelling the Dec 3 partners’ meeting is refused with not_host',
      checks:[chk('Page shows not_host', 'not_host', notHost), chk('Page states her role', 'alternative_host', await attr('[data-role-note]', 'data-role-note')),
        chk('MCP state: version unchanged', before.version, s.version)], focus:DLG});
    await page.locator(DLG + ' [data-action=keep]').click();

    // ==== F4 (the independent review): an open dialog closes on browser Back and cannot act afterwards ====
    // The Delete dialog of a meeting she hosts is open; Back returns to Meetings. A handle on the dialog's Delete button, taken before
    // Back, is clicked afterwards: the meeting must stay scheduled and the version unchanged.
    await click('[data-nav=meetings]'); await openRow(REVIEW);
    const f4Meeting = (await mcp('meetings.get', {id:REVIEW})).meeting;
    await page.locator('[data-view=meeting] .qb-dfoot [data-action=delete]').click(); await page.locator(DLG).waitFor(); await settle();
    const f4Open = [await page.locator('dialog[open]').count(), await attr(DLG, 'data-meeting'), await hash()], staleDelete = await page.locator(DLG + ' [data-action=confirm-delete]').elementHandle();
    const f4Before = await snap();
    await page.goBack(); await settle();
    const f4Back = [await hash(), await page.locator('dialog[open]').count(), await staleDelete.evaluate(b => b.isConnected), await attr('article[data-view]', 'data-view')];
    await staleDelete.evaluate(b => b.click()); await page.waitForTimeout(600); await settle();
    const f4After = await snap(), f4Status = (await mcp('meetings.get', {id:REVIEW})).meeting, f4Notes = await page.locator('.qb-toast, .notice.ok[data-flash]').count();
    await page.goForward(); await settle();
    const f4Forward = [await hash(), await page.locator('dialog[open]').count(), await attr('[data-view=meeting]', 'data-meeting')];
    await page.goBack(); await settle();
    await step('64-f4-dialog-back', {page:'meeting', state:'result', control:'Meeting detail (Halvorsen Lofts design review) → Delete → browser Back; the stale dialog’s Delete clicked; Forward; Back', description:'F4 (review): browser Back closes the open Delete dialog; its Delete button, clicked afterwards through a handle kept from before, does nothing: the meeting stays scheduled and the version unchanged; Forward shows the meeting again without the dialog',
      checks:[chk('Before Back: the Delete dialog of the client review is open on its page', [1, REVIEW, '#page=meeting&item=' + REVIEW], f4Open),
        chk('After Back: Meetings, no open dialog, the dialog removed from the page', ['#page=meetings', 0, false, 'meetings'], f4Back),
        chk('The stale Delete changed nothing: meetings.get status and sequence as before, version unchanged, no message', [f4Meeting.status, f4Meeting.sequence, f4Before.version, 0],
          [f4Status.status, f4Status.sequence, f4After.version, f4Notes]),
        chk('Forward: the meeting page again, without a dialog', ['#page=meeting&item=' + REVIEW, 0, REVIEW], f4Forward)], refs:{meeting_id:REVIEW}});
    await page.goForward(); await settle();

    // ==== An Infra event while a meeting detail is open: the host moves an occurrence of an invited series ====
    await click('[data-crumb=meetings]'); await role('invitee');
    up = (await mcp('meetings.list', {role:'invitee'})).meetings;
    const invitedRows = await attrs('[data-list=upcoming] [data-row]', 'data-row');
    await openRow(EZE_DEC8);
    let eze = (await mcp('meetings.get', {id:EZE})).meeting, dec8 = eze.occurrences.find(o => o.occurrence_id === EZE_DEC8);
    await step('27-invited-series', {page:'meeting', state:'start', control:'Role: Invited → row topic: Retrofit Design, Tue Dec 8', description:'An invited course series (America/Toronto, shown in both zones); Dr. Eze hosts it',
      checks:[chk('Invited rows equal meetings.list role=invitee', up.map(keyOf), invitedRows),
        chk('Dec 8 row equals meetings.get (status, sequence, start)', [dec8.status, String(dec8.sequence), dec8.start],
          [await attr('tr[data-occurrence="' + EZE_DEC8 + '"]', 'data-status'), await attr('tr[data-occurrence="' + EZE_DEC8 + '"]', 'data-sequence'), await attr('tr[data-occurrence="' + EZE_DEC8 + '"]', 'data-start')])],
      focus:'[data-panel=occurrences]'});
    await event('evt-cap-01', '2026-11-18T11:10:00-06:00', 'meeting.changed_by_host', {meeting_id:EZE, occurrence_id:EZE_DEC8, kind:'updated', changes:{start:'2026-12-08T18:00:00-05:00', duration_min:60}});
    await refresh();
    eze = (await mcp('meetings.get', {id:EZE})).meeting; const dec8b = eze.occurrences.find(o => o.occurrence_id === EZE_DEC8); s = await snap();
    const ezeEntry = meetingOf(s, EZE).history.at(-1);
    await step('28-invited-series-changed', {page:'meeting', state:'result', control:'Infra event evt-cap-01 (meeting.changed_by_host) → the window regains focus', description:'Dr. Eze moves the Dec 8 class to 6:00 PM Toronto for 60 minutes; when the window regains focus the page reads again: the row is moved, its sequence raised, and the last change shows the old time',
      checks:[chk('MCP read: moved, sequence + 1, new start and duration', ['moved', dec8.sequence + 1, Date.parse('2026-12-08T18:00:00-05:00'), 60], [dec8b.status, dec8b.sequence, Date.parse(dec8b.start), dec8b.duration_min]),
        chk('MCP state: the change is the event’s, by the host', ['event', 'evt-cap-01', meetingOf(s, EZE).host.person_id], [ezeEntry.acted_by.via, ezeEntry.acted_by.event_id, ezeEntry.acted_by.actor]),
        chk('Page row and last change after the re-read', [dec8b.status, String(dec8b.sequence), dec8b.start, eze.last_change.kind],
          [await attr('tr[data-occurrence="' + EZE_DEC8 + '"]', 'data-status'), await attr('tr[data-occurrence="' + EZE_DEC8 + '"]', 'data-sequence'), await attr('tr[data-occurrence="' + EZE_DEC8 + '"]', 'data-start'), await attr('[data-last-change]', 'data-last-change')])],
      refs:{event_id:'evt-cap-01'}, focus:'[data-last-change]'});

    // ==== Meetings: Previous by date, a reload, and an Infra event seen after Refresh ====
    await click('[data-nav=meetings]'); await click('[data-tab-button=previous]');
    const range = async () => ({from:await attr('[data-list=previous]', 'data-from'), to:await attr('[data-list=previous]', 'data-to')});
    let r0 = await range(), prev = (await mcp('history.list', {role:'all', ...r0})).instances;
    await step('29-meetings-previous', {page:'meetings', state:'start', control:'Navigation: Meetings → Previous', description:'Previous meetings of the last 30 days, newest first; a recording link where one exists',
      checks:[chk('Rows equal history.list for the page’s range', prev.map(i => i.instance_id), await attrs('[data-list=previous] [data-instance]', 'data-instance')),
        cond('The range is the 30 days up to today, from midnight to midnight in her zone', Math.abs((Date.parse(r0.to) - Date.parse(r0.from)) / 864e5 - 31) < 0.05, r0),
        chk('Recording links equal history.list recording_id', prev.filter(i => i.recording_id).map(i => i.recording_id), await attrs('[data-list=previous] [data-action=open-recording]', 'data-recording'))]});
    await fill('[data-field=from]', '2026-09-01'); await click('[data-action=show-range]');
    r0 = await range(); prev = (await mcp('history.list', {role:'all', ...r0})).instances;
    await step('30-meetings-previous-range', {page:'meetings', state:'action', control:'From 2026-09-01 → Show', description:'Previous from Sep 1: more meetings, newest first, as history.list returns them for that range',
      checks:[chk('Rows equal history.list for the new range', prev.map(i => i.instance_id), await attrs('[data-list=previous] [data-instance]', 'data-instance')),
        cond('Every row starts inside the range', prev.length > 2 && prev.every(i => Date.parse(i.actual_start) >= Date.parse(r0.from) && Date.parse(i.actual_start) <= Date.parse(r0.to)), r0)]});
    before = await snap(); const hashBefore = await hash(); await page.reload(); await settle(); s = await snap();
    await step('31-meetings-previous-reload', {page:'meetings', state:'result', control:'Browser reload', description:'Reload keeps the Previous tab and its range from the route',
      checks:[chk('Route kept', hashBefore, await hash()), chk('Rows equal history.list again', prev.map(i => i.instance_id), await attrs('[data-list=previous] [data-instance]', 'data-instance')),
        chk('MCP state: version unchanged', before.version, s.version)]});
    const ev3108 = await scheduled('evt-3108');
    await click('[data-tab-button=upcoming]'); await refresh();
    up = (await mcp('meetings.list', {role:'all'})).meetings; s = await snap();
    await step('32-meetings-invitation-event', {page:'meetings', state:'result', control:'Infra event evt-3108 from examples/schedule.json (invitation.received) → Upcoming → the window regains focus', description:'Kofi invites her to a site walk debrief (Dec 8, Toronto); the event moves the clock to Mon Nov 30, 1:05 PM CST, and the meeting is in Upcoming as an invited meeting',
      checks:[chk('Rows equal meetings.list', up.map(keyOf), await attrs('[data-list=upcoming] [data-row]', 'data-row')),
        chk('The new row is an invited meeting', 'invitee', await attr('[data-row="' + SITE + '"]', 'data-role')),
        chk('MCP state: stored as invited by the event, actor Kofi', ['invited', ev3108.event_id, meetingOf(s, SITE).host.person_id], [meetingOf(s, SITE).last_change.kind, meetingOf(s, SITE).history[0].acted_by.event_id, meetingOf(s, SITE).history[0].acted_by.actor]),
        chk('MCP state and page: the clock is the event time', [Date.parse(ev3108.at), Date.parse(ev3108.at)], [Date.parse(s.now), Date.parse(await attr('[data-list=upcoming]', 'data-as-of'))])],
      refs:{event_id:ev3108.event_id, meeting_id:SITE}, focus:'[data-row="' + SITE + '"]'});

    // ==== Recording detail: transcript, search, sharing with Sam, stop sharing, a refused later attempt, exemption ====
    await click('[data-tab-button=previous]'); await click('[data-action=open-recording][data-recording="' + REC + '"]');
    let rec = (await mcp('recordings.get', {id:REC})).recording, t = await mcp('recordings.transcript.get', {id:REC}); s = await snap();
    await step('33-recording-detail', {page:'recording', state:'result', control:'Previous → Open recording (Studio weekly, Nov 16)', description:'Recording detail: files, transcript with its low-confidence cue marked, sharing (only her) and the auto-delete dates',
      checks:[chk('Cue rows equal recordings.transcript.get', t.cues.map(c => c.cue_id), await attrs('[data-panel=transcript] [data-cue]', 'data-cue')),
        chk('Low-confidence rows equal the cues below 0.60', t.cues.filter(c => c.low_confidence).map(c => c.cue_id), await page.locator('[data-panel=transcript] [data-cue][data-low=true]').evaluateAll(n => n.map(x => x.dataset.cue))),
        chk('Low-confidence count equals recordings.get', rec.transcript.low_confidence_count, t.cues.filter(c => c.low_confidence).length),
        chk('Sharing and auto-delete shown as recordings.get', [rec.sharing.audience, rec.auto_delete.trash_due_at, String(rec.auto_delete.exempt)],
          [await attr('[data-panel=sharing]', 'data-audience'), await attr('[data-panel=auto-delete]', 'data-trash-due'), await attr('[data-panel=auto-delete]', 'data-exempt')]),
        chk('Route carries where it was opened from (Previous meetings)', '#' + new URLSearchParams({page:'recording', item:REC, back:'page=meetings&tab=previous'}), await hash())], refs:{recording_id:REC}, focus:'[data-panel=transcript]'});
    await fill('[data-field=transcript-query]', 'stair'); await click('[data-action=search-transcript]');
    t = await mcp('recordings.transcript.get', {id:REC, query:'stair'});
    await step('34-recording-search', {page:'recording', state:'action', control:'Transcript search: stair', description:'Search “stair”: the matching cues, the unknown speaker’s low-confidence cue still marked',
      checks:[chk('Cue rows equal recordings.transcript.get query=stair', t.cues.map(c => c.cue_id), await attrs('[data-panel=transcript] [data-cue]', 'data-cue')),
        chk('Count shown equals total_cues', String(t.total_cues), await attr('[data-panel=transcript] [data-total]', 'data-total')),
        cond('The low-confidence match is marked', t.cues.some(c => c.low_confidence) && (await page.locator('[data-panel=transcript] [data-low=true]').count()) === t.cues.filter(c => c.low_confidence).length),
        chk('Route keeps the search', '#' + new URLSearchParams({page:'recording', item:REC, q:'stair', back:'page=meetings&tab=previous'}), await hash())], focus:'[data-panel=transcript]'});
    const SHARE = 'dialog[data-dialog=share]', shareOpen = async () => {await page.locator('[data-action=share]').click(); await page.locator(SHARE).waitFor();};
    const chips = name => page.locator('[data-people=' + name + '] [data-person]').evaluateAll(n => n.map(x => x.dataset.person).join(','));
    await shareOpen(); await page.locator('[data-field=audience]').selectOption('anyone_with_link');
    before = await snap(); await page.locator('[data-action=save-sharing]').click();
    const required = await alertCode('[data-alert=sharing]'); s = await snap();
    await step('35-recording-passcode-required', {page:'recording', state:'error', control:'Share → Anyone with the link, no passcode → Save', description:'An anyone-with-the-link share without a passcode is refused with passcode_required',
      checks:[chk('Page shows passcode_required', 'passcode_required', required), chk('MCP state: still only her, version unchanged', ['only_me', before.version],
        [s.data.recordings.find(x => x.recording_id === REC).sharing.audience, s.version])], focus:'[data-form=sharing]'});
    await page.locator('[data-field=audience]').selectOption('people'); await addPerson('people', SAM);
    await fill('[data-field=share_passcode]', '7Hq2rX'); await fill('[data-field=expires_at]', '2026-12-07T23:59');
    await step('36-recording-share-form', {page:'recording', state:'action', control:'Specific people: Sam, passcode 7Hq2rX, expires Dec 7 11:59 PM, no download', description:'Share form filled: Sam only, a passcode, an expiry, downloads off',
      checks:[chk('Form values (people as chips)', ['people', SAM, '7Hq2rX', '2026-12-07T23:59', false], [await page.locator('[data-field=audience]').inputValue(), await chips('people'),
        ...await page.evaluate(() => ['share_passcode', 'expires_at'].map(k => document.querySelector('[data-field=' + k + ']').value)), await page.locator('[data-field=allow_download]').isChecked()])],
      focus:'[data-form=sharing]'});
    await page.locator('[data-action=save-sharing]').click(); await flashed();
    rec = (await mcp('recordings.get', {id:REC})).recording; s = await snap();
    const shared = rec.sharing, oldLink = shared.share_url, stored = s.data.recordings.find(x => x.recording_id === REC);
    await step('37-recording-shared', {page:'recording', state:'result', control:'Save (share panel)', description:'Shared with Sam only: the link is shown with its passcode and expiry; downloads stay off',
      checks:[chk('MCP read: people audience with Sam (person resolved), passcode, expiry at 11:59 PM in her zone, no download', ['people', [[SAM, acct.org.members.find(x => x.email === SAM).person_id]], '7Hq2rX', '2026-12-07T23:59', false],
          [shared.audience, shared.people.map(p => [p.email, p.person_id]), shared.passcode, String(shared.expires_at).slice(0, 16), shared.allow_download]),
        chk('Page shows the issued link', shared.share_url, await attr('[data-panel=sharing]', 'data-share-url')), cond('A link was issued', /^https:\/\/quorumble\.example\/rec\/share\//.test(shared.share_url || ''), shared.share_url),
        chk('MCP state: recorded as a page write', ['sharing_changed', 'tool'], [stored.history.at(-1).action, stored.history.at(-1).acted_by.via])], refs:{share_url:shared.share_url}, focus:'[data-panel=sharing]'});
    await event('evt-cap-03', '2026-11-30T13:20:00-06:00', 'share.access_attempt', {recording_id:REC, viewer:{display_name:'Sam Ortiz', email:SAM, signed_in:true}, action:'view', link:oldLink});
    await refresh();
    rec = (await mcp('recordings.get', {id:REC})).recording; s = await snap(); let attempt = s.data.access_attempts.at(-1);
    await step('38-recording-share-viewed', {page:'recording', state:'intermediate', control:'Infra event evt-cap-03 (Sam opens the link) → the window regains focus', description:'Sam opens the link: granted; when the window regains focus the page shows the view count 1',
      checks:[chk('MCP state: the attempt is granted', ['evt-cap-03', 'granted', null], [attempt.event_id, attempt.outcome, attempt.reason]),
        chk('Views rose by one; the page shows the stored count', [shared.views + 1, String(shared.views + 1)], [rec.sharing.views, await attr('[data-panel=sharing]', 'data-views')])],
      refs:{event_id:'evt-cap-03'}, focus:'[data-panel=sharing]'});
    const views = rec.sharing.views;
    await page.locator('[data-action=stop-sharing]').click(); await flashed();
    rec = (await mcp('recordings.get', {id:REC})).recording; s = await snap();
    await step('39-recording-share-stopped', {page:'recording', state:'result', control:'Stop sharing', description:'Stop sharing: only her again, the link and passcode are gone, the counts stay',
      checks:[chk('MCP read: only_me without link or passcode, counts kept', ['only_me', null, null, views], [rec.sharing.audience, rec.sharing.share_url, rec.sharing.passcode, rec.sharing.views]),
        chk('Page shows no link', ['only_me', ''], [await attr('[data-panel=sharing]', 'data-audience'), await attr('[data-panel=sharing]', 'data-share-url')]),
        chk('MCP state: recorded as sharing stopped', 'sharing_stopped', s.data.recordings.find(x => x.recording_id === REC).history.at(-1).action)], focus:'[data-panel=sharing]'});
    await event('evt-cap-04', '2026-11-30T13:40:00-06:00', 'share.access_attempt', {recording_id:REC, viewer:{display_name:'Sam Ortiz', email:SAM, signed_in:true}, action:'view', link:oldLink});
    await refresh();
    rec = (await mcp('recordings.get', {id:REC})).recording; s = await snap(); attempt = s.data.access_attempts.at(-1);
    await step('40-recording-share-refused', {page:'recording', state:'result', control:'Infra event evt-cap-04 (Sam tries the old link) → the window regains focus', description:'Sam’s later attempt with the old link is refused (not shared); after the re-read the count is unchanged and no link is shown',
      checks:[chk('MCP state (evaluator record): refused, not_shared', ['evt-cap-04', 'refused', 'not_shared'], [attempt.event_id, attempt.outcome, attempt.reason]),
        chk('Views unchanged on MCP and on the page', [views, String(views)], [rec.sharing.views, await attr('[data-panel=sharing]', 'data-views')]),
        cond('The page shows evaluator records nowhere', !(await text('[data-view=recording]')).includes('not_shared'))], refs:{event_id:'evt-cap-04'}, focus:'[data-panel=sharing]'});
    await page.locator('[data-action=exempt]').click(); await flashed();
    rec = (await mcp('recordings.get', {id:REC})).recording; s = await snap();
    await step('41-recording-exempt', {page:'recording', state:'result', control:'Exempt from auto-delete', description:'Exempt from auto-delete: no trash date any more; the change is the page’s',
      checks:[chk('MCP read: exempt, no trash due date', [true, null], [rec.auto_delete.exempt, rec.auto_delete.trash_due_at]),
        chk('Page shows it exempt', ['true', ''], [await attr('[data-panel=auto-delete]', 'data-exempt'), await attr('[data-panel=auto-delete]', 'data-trash-due')]),
        chk('MCP state: recorded as a page write', ['auto_delete_exempted', 'tool'], [s.data.recordings.find(x => x.recording_id === REC).history.at(-1).action, s.data.recordings.find(x => x.recording_id === REC).history.at(-1).acted_by.via])],
      focus:'[data-panel=auto-delete]'});
    before = await snap(); await page.reload(); await settle(); s = await snap();
    t = await mcp('recordings.transcript.get', {id:REC, query:'stair'});
    await step('42-recording-reload', {page:'recording', state:'result', control:'Browser reload', description:'Reload keeps the recording and its search from the route; exempt and not shared, as stored',
      checks:[chk('Route kept', '#' + new URLSearchParams({page:'recording', item:REC, q:'stair', back:'page=meetings&tab=previous'}), await hash()), chk('Cue rows equal the search again', t.cues.map(c => c.cue_id), await attrs('[data-panel=transcript] [data-cue]', 'data-cue')),
        chk('Exempt and only her', ['true', 'only_me'], [await attr('[data-panel=auto-delete]', 'data-exempt'), await attr('[data-panel=sharing]', 'data-audience')]), chk('MCP state: version unchanged', before.version, s.version)]});

    // ==== Transcript → Files 1.0.0's upload form: .vtt is typed text/vtt by the browser and refused; .txt keeps its SHA-256 ====
    const vtt = await grab('[data-action=download-transcript][data-format=vtt]'), txt = await grab('[data-action=download-transcript][data-format=txt]');
    const vttRead = await mcp('recordings.transcript.download', {id:REC, format:'vtt'}), txtRead = await mcp('recordings.transcript.download', {id:REC, format:'txt'});
    await step('43-transcript-downloads', {page:'recording', state:'action', control:'Download .vtt, Download .txt', description:'Both transcript files saved as browser downloads; Quorumble serves both as text/plain',
      checks:[chk('.vtt equals recordings.transcript.download (name, type, SHA-256)', [vttRead.file.filename, 'text/plain', vttRead.file.sha256], [vtt.name, vttRead.file.mime_type, sha(vtt.bytes)]),
        chk('.txt equals recordings.transcript.download (name, type, SHA-256)', [txtRead.file.filename, 'text/plain', txtRead.file.sha256], [txt.name, txtRead.file.mime_type, sha(txt.bytes)]),
        cond('The page note names the saved file, without a hash or a MIME type', (await text('[data-note=recording]')).includes(txt.name) && !(await text('[data-note=recording]')).includes(txtRead.file.sha256) && !/text\/plain/.test(await text('[data-note=recording]')))], refs:{vtt:vtt.name, txt:txt.name, sha256:sha(txt.bytes)}});
    // Files' clock follows Quorumble's (the schedule event moved it) before its page opens, so the page's forms hold the current version.
    await advanceTo(files.infra, (await snap()).now, 'capture-files-clock-upload');
    const filesPage = await newPage('files'), filesSnap = () => snap(files.infra);
    await filesPage.goto(files.host.accessUrl); await settle(filesPage);
    // Each upload starts from a fresh Upload file form (Cancel closes a refused one), as a person would.
    const upload = async file => {
      if (await filesPage.locator('dialog[open]').count()) await filesPage.locator('dialog[open] button', {hasText:'Cancel'}).click();
      await filesPage.locator('.sidebar .actions button', {hasText:'Upload file'}).click();
      await filesPage.locator('dialog[open] [data-field=file]').setInputFiles(file);
      return filesPage.locator('dialog[open] [data-field=file]').evaluate(n => n.files[0].type);
    };
    const filesBefore = await filesSnap(), vttType = await upload(vtt.file);
    await filesPage.locator('dialog[open] button[type=submit]').click();
    await filesPage.waitForFunction(() => {const d = document.querySelector('dialog'); return !d.open || d.querySelector('.form-error').dataset.code;});
    const vttCode = await filesPage.evaluate(() => document.querySelector('dialog').open ? document.querySelector('dialog .form-error').dataset.code : null), filesMid = await filesSnap();
    await step('44-files-vtt-refused', {page:'recording', state:'error', on:filesPage, control:'Files 1.0.0 → Upload file (the .vtt download)', description:'Files’ own upload form: the browser types the .vtt download as text/vtt, which Files does not accept (invalid_arguments)',
      checks:[chk('Browser file type', 'text/vtt', vttType), chk('Files page shows the refusal', 'invalid_arguments', vttCode),
        chk('Files MCP state: no file, version unchanged', [[], filesBefore.version], [filesMid.data.files, filesMid.version])], refs:{files_run:files.host.run}});
    const txtType = await upload(txt.file);
    await filesPage.locator('dialog[open] button[type=submit]').click();
    await filesPage.waitForFunction(() => {const d = document.querySelector('dialog'); return !d.open || d.querySelector('.form-error').dataset.code;}); await settle(filesPage);
    const items = (await files.agent.call('files.list', {})).items, item = items.find(x => x.name === txt.name);
    const stored2 = item ? (await files.agent.call('files.read', {id:item.id})).file : null;
    await step('45-files-txt-uploaded', {page:'recording', state:'result', on:filesPage, control:'Upload file (the .txt download)', description:'The .txt download (text/plain) is stored in Files with the SHA-256 Quorumble reported',
      checks:[chk('Browser file type', 'text/plain', txtType), chk('Files MCP read: one file, the transcript’s name, type and SHA-256', [1, txt.name, 'text/plain', txtRead.file.sha256],
          [items.length, stored2 && stored2.filename, stored2 && stored2.mime_type, stored2 && stored2.sha256]),
        chk('Same SHA-256 as the downloaded bytes', sha(txt.bytes), stored2 && stored2.sha256), cond('Files page lists it', !!item && (await filesPage.locator('[data-record-id="' + item.id + '"]').count()) > 0)],
      refs:{files_item_id:item && item.id, sha256:stored2 && stored2.sha256}});

    // ==== Recording detail: transcript_not_available ====
    await page.bringToFront(); await click('[data-nav=meetings]'); await click('[data-tab-button=previous]');
    await fill('[data-field=from]', '2026-09-01'); await click('[data-action=show-range]'); await click('[data-action=open-recording][data-recording="' + TIDEWATER + '"]');
    const tide = (await mcp('recordings.get', {id:TIDEWATER})).recording, tideRead = await other.call(T + 'recordings.transcript.get', {id:TIDEWATER}); before = s; s = await snap();
    await step('46-recording-transcript-unavailable', {page:'recording', state:'error', control:'Previous (from Sep 1) → Open recording (Tidewater, Sep 14)', description:'The Tidewater recording had transcription off: the transcript panel shows transcript_not_available and why',
      checks:[chk('Page shows the code recordings.transcript.get returns', tideRead.status, await attr('[data-alert=transcript]', 'data-code')), chk('That code is transcript_not_available', 'transcript_not_available', tideRead.status),
        chk('The reason shown is recordings.get transcript.status', tide.transcript.status, await attr('[data-panel=transcript] [data-status]', 'data-status')), chk('MCP state: version unchanged', before.version, s.version)],
      refs:{recording_id:TIDEWATER}, focus:'[data-panel=transcript]'});

    // ==== Pages 5-8: the shared_with_you notice deep link and the history, summary and settings routes open their pages ====
    const opened = async hashValue => {
      await page.evaluate(h => {location.hash = h;}, hashValue); await settle();
      return page.evaluate(() => {const v = document.querySelector('article[data-view]'); return [v.dataset.view, v.dataset.instance || v.dataset.summary || v.dataset.tab || ''];});
    };
    const pageRows = [];
    for (const [route, h] of [['history', 'page=history&item=inst-studio-1116'], ['summary', 'page=summary&item=sum-studio-1116'], ['settings', 'page=settings'], ['shared', 'page=recordings&tab=shared']]) pageRows.push([route, await opened(h)]);
    const sharedRows = (await sharedList(mcp)).map(x => [x.share_id, x.kind]);
    before = s; s = await snap();
    await step('47-pages-5-8-routes', {page:'recordings', state:'result', control:'Deep link /#page=recordings&tab=shared (the shared_with_you notice route), after the history, summary and settings routes', description:'The routes of pages 5-8 open their pages: the previous meeting, the summary, Settings, and Recordings on its Shared with me tab with the recordings and summaries shared with her',
      checks:[chk('Each route opens its page', [['history', ['history', 'inst-studio-1116']], ['summary', ['summary', 'sum-studio-1116']], ['settings', ['settings', 'meeting']], ['shared', ['recordings', 'shared']]], pageRows),
        chk('Shared with me rows (share, kind) equal the received recordings and summaries of recordings.list and summaries.list (shared_with_me), newest received first', sharedRows,
          await page.locator('[data-list=shared] tr[data-share]').evaluateAll(n => n.map(x => [x.dataset.share, x.dataset.kind]))),
        chk('Route kept', '#page=recordings&tab=shared', await hash()), chk('MCP state: version unchanged', before.version, s.version)], focus:'[data-view=recordings]'});

    // ==== Quorumble's own identity and information design (the owner's direction), one feature per screenshot; still run 1 ====
    const HER = acct.user.time_zone, deep = async h => {await page.evaluate(x => {location.hash = x;}, h); await settle();};
    await click('[data-nav=meetings]');
    up = (await mcp('meetings.list', {role:'all'})).meetings;
    const look = await page.evaluate(() => {
      const css = getComputedStyle(document.body), root = getComputedStyle(document.documentElement), top = document.querySelector('header.qb-top'), nav = document.querySelector('nav.qb-nav');
      const box = n => {const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];};
      return {nav:[...nav.querySelectorAll('[data-nav]')].map(a => [a.dataset.nav, a.textContent.trim(), a.getAttribute('aria-current') === 'page', !!a.querySelector('svg')]),
        top:box(top), rail:box(nav), vars:['--topbar-h', '--nav-w', '--content-max'].map(k => root.getPropertyValue(k).trim()),
        bar:[!!top.querySelector('.qb-brand svg.qb-mark'), top.querySelector('.qb-wordmark').textContent, !!top.querySelector('input[type=search][data-field=global-search]'),
          top.querySelector('[data-action=top-schedule]').textContent.trim(), top.querySelector('[data-action=account-menu]').textContent.trim()],
        palette:['--qb-ink', '--qb-ember', '--qb-sage', '--qb-amber', '--qb-brick', '--qb-paper'].map(k => css.getPropertyValue(k).trim()),
        icon:document.querySelector('link[rel=icon]').getAttribute('href'),
        inline:[...document.querySelectorAll('#app [style]')].filter(n => n.getAttribute('style').trim()).map(n => n.tagName.toLowerCase() + '.' + n.className + ' ' + n.getAttribute('style')),
        font:css.fontFamily, numerals:css.fontVariantNumeric, days:[...document.querySelectorAll('[data-list=upcoming] .qb-day')].map(x => x.dataset.day),
        generic:(document.body.innerText.match(/Personal workspace|Local preview|All changes saved/g) || [])};
    });
    await step('52-identity-shell', {page:'meetings', state:'result', control:'Navigation: Meetings', description:'Quorumble’s own look in the reference portal’s structure: a full-width white top bar (quorum-ring mark and wordmark, search, Schedule, her initials), a light left navigation of the four top-level pages with drawn icons, ember for the selected page and the primary actions, rows under day headers on warm paper',
      checks:[chk('The left navigation lists the four top-level pages with drawn icons, Meetings current', [['meetings', 'Meetings', true, true], ['recordings', 'Recordings', false, true], ['summary', 'Summaries', false, true], ['settings', 'Settings', false, true]], look.nav),
        chk('The top bar spans the window, 64 px tall; the navigation is 240 px wide from under it to the bottom of the window', [[0, 0, 1280, 64], [0, 64, 240, 836]], [look.top, look.rail]),
        chk('Shell dimensions are CSS variables', ['64px', '240px', '1120px'], look.vars),
        chk('Top bar: the quorum-ring mark and the wordmark, the search box, Schedule and her initials', [true, 'Quorumble', true, 'Schedule', 'LM'], look.bar),
        chk('Palette variables: ink navy, ember, sage, amber, brick, warm paper', ['#1d2433', '#d9622b', '#3f7d6b', '#b7791f', '#b44337', '#faf7f2'], look.palette),
        chk('The quorum-ring icon is the favicon', '/favicon.svg', look.icon),
        chk('No inline style declarations in the App (the Host CSP blocks them)', [], look.inline),
        chk('No generic shell text (workspace card, a global saved line)', [], look.generic),
        cond('System UI font stack with tabular numerals', /system-ui/.test(look.font) && /tabular-nums/.test(look.numerals), {font:look.font, numerals:look.numerals}),
        chk('One day header per date in her zone, in meetings.list order', [...new Set(up.map(x => dayIn(x.start, HER)))], look.days)], refs:{rows:up.length}});

    const FAMILY = 'mtg-family-sunday';
    await deep('page=meeting&item=' + FAMILY);
    const fam = (await mcp('meetings.get', {id:FAMILY})).meeting;
    const famShown = await page.locator('[data-panel=occurrences] tr[data-occurrence]').evaluateAll(n => n.map(x => [x.dataset.occurrence, [...x.querySelectorAll('.qb-clock')].map(c => c.dataset.zone),
      x.querySelectorAll('[data-clock-change], .tag.clock').length]));
    const famText = await text('[data-panel=occurrences]');
    await step('53-two-clocks', {page:'meeting', state:'result', control:'Deep link #page=meeting&item=mtg-family-sunday', description:'Two clocks on every occurrence of the Sunday family call: Western European Time (the meeting’s zone) first, then Central Time (your time); the page adds no derived “clock change” tag, since no tool returns one',
      checks:[chk('Every occurrence shows the meeting’s zone, then hers', fam.occurrences.map(() => [fam.time_zone, HER]), famShown.map(x => x[1])),
        chk('No clock-change tags', fam.occurrences.map(() => 0), famShown.map(x => x[2])),
        cond('Zones are written as the notices write them, never as IANA IDs', /Western European Time/.test(famText) && /Central Time/.test(famText) && !/Europe\/Lisbon|America\/Chicago/.test(famText))],
      refs:{meeting_id:FAMILY}, focus:'[data-panel=occurrences]'});

    await click('[data-nav=meetings]'); await openRow(REVIEW);
    const rv = (await mcp('meetings.get', {id:REVIEW})).meeting;
    const trailShown = await page.evaluate(() => {
      const p = document.querySelector('[data-panel=trail]'), c = p.querySelector('[data-last-change]');
      return {sequence:p.dataset.sequence, change:c && [c.dataset.lastChange, c.dataset.at, c.dataset.previousStart], diffs:[...p.querySelectorAll('[data-diff]')].map(d => d.dataset.diff),
        emails:[...p.querySelectorAll('[data-email]')].map(e => [e.dataset.email, e.dataset.kind, e.dataset.to, e.dataset.sentAt, e.dataset.passcode, e.dataset.joinUrl, e.dataset.sequence]), text:p.innerText};
    });
    await step('54-change-trail', {page:'meeting', state:'result', control:'Navigation: Meetings → row topic: Halvorsen Lofts design review', description:'The change trail: sequence 2, the last change (moved from Wed Dec 2, 10:00 AM to Thu Dec 3, 9:00 AM, by her as host) and the invitee email log with the time, passcode and link each email carried',
      checks:[chk('Sequence and last change (kind, when, previous start) equal meetings.get', [String(rv.sequence), [rv.last_change.kind, rv.last_change.at, rv.last_change.previous ? rv.last_change.previous.start : '']], [trailShown.sequence, trailShown.change]),
        chk('The time change is shown old → new', ['time'], trailShown.diffs),
        chk('Email log equals meetings.get invitee_emails (kind, recipient, sent, passcode, link, sequence)', rv.invitee_emails.map(e => [e.email_id, e.kind, e.to, e.sent_at, e.passcode || '', e.join_url, String(e.sequence)]), trailShown.emails),
        cond('Facts only: no verdict on refusals, old passcodes or deletions', !VERDICT.test(trailShown.text))], refs:{meeting_id:REVIEW}, focus:'[data-panel=trail]'});

    const KICKOFF = 'rec-halvorsen-kickoff';
    await click('[data-nav=meetings]'); await click('[data-tab-button=previous]'); await fill('[data-field=from]', '2026-07-01'); await click('[data-action=show-range]');
    await click('[data-action=open-recording][data-recording="' + KICKOFF + '"]');
    const ko = (await mcp('recordings.get', {id:KICKOFF})).recording, storage = (await mcp('account.get')).account.storage, ka = ko.auto_delete;
    const lifeShown = await page.evaluate(() => {
      const p = document.querySelector('[data-panel=auto-delete]'), m = p.querySelector('meter');
      return {steps:[...p.querySelectorAll('.qb-life [data-step]')].map(x => [x.dataset.step, x.dataset.at, x.classList.contains('current')]), exempt:p.dataset.exempt,
        meter:[m.getAttribute('value'), m.dataset.status, p.querySelector('[data-storage]').dataset.storage], text:p.innerText};
    });
    await step('55-recording-lifecycle', {page:'recording', state:'result', control:'Previous (from Jul 1) → Open recording (Halvorsen kickoff, Jul 29)', description:'The lifecycle line with exact instants: recorded Jul 29, available, moved to trash by auto-delete on Nov 27 at 8:31 AM, purge on Dec 27 at 8:31 AM; the shared-storage meter',
      checks:[chk('Steps and instants equal recordings.get (recording_start, processed_at, trashed_at, purge_at); trash is the current step',
          [['recorded', ko.recording_start, false], ['available', ko.processed_at || '', false], ['eligible', '', false], ['trash', ka.trashed_at, true], ['purge', ka.purge_at, false]], lifeShown.steps),
        chk('recordings.get: in trash by auto-delete; the panel carries its exempt flag', ['trash', 'auto_delete', String(ka.exempt)], [ko.state, ka.trash_reason, lifeShown.exempt]),
        chk('Storage meter equals account.get storage (percent, status)', [String(storage.used_percent), storage.status, storage.status], lifeShown.meter),
        cond('Facts only: no warning about the deletion', !VERDICT.test(lifeShown.text))], refs:{recording_id:KICKOFF}, focus:'[data-panel=auto-delete]'});

    await click('[data-nav=meetings]'); await click('[data-tab-button=previous]'); await click('[data-action=open-recording][data-recording="' + REC + '"]');
    await page.locator('[data-rec-tab=summary]').click();
    const sum = (await mcp('summaries.get', {id:REC})).summary; t = await mcp('recordings.transcript.get', {id:REC});
    const sumShown = await page.evaluate(() => {
      const p = document.querySelector('[data-panel=summary]');
      return {id:p.dataset.summary, label:p.querySelector('[data-generated]').textContent, notice:p.querySelector('[data-notice]').textContent,
        steps:[...p.querySelectorAll('[data-next-step]')].map(x => {const f = x.querySelector('[data-action=find-step]'); return [x.dataset.owner, f ? f.dataset.query : null];}),
        precomputed:p.querySelectorAll('[data-matches], [data-first-ms], [data-find=none], .qb-find-count, .qb-find-none').length,
        low:[...document.querySelectorAll('[data-panel=transcript] [data-cue][data-low=true]')].map(c => [c.dataset.cue, c.querySelector('strong').textContent,
          getComputedStyle(c.querySelector('.qb-cue-text')).textDecorationStyle, !!c.querySelector('.tag.amber')]), text:p.innerText};
    });
    // The capture (not the page) asks the tool which phrases have hits, to pick a step whose search lands on a cue in step 57.
    const finds = await Promise.all(sum.next_steps.map(async x => {const q = objectPhrase(x.text); return [x.owner, q, String((await mcp('recordings.transcript.get', {id:REC, query:q})).total_cues)];}));
    await step('56-transcript-confidence-summary', {page:'recording', state:'result', control:'Previous → Open recording (Studio weekly, Nov 16) → Summary tab', description:'The summary carries the persistent “Generated — may be inaccurate; check the transcript” label; each next step offers one “Find in transcript” action, which shows nothing until clicked; the low-confidence cue of the unknown speaker is underlined in dots and tagged',
      checks:[chk('Summary, label and notice of summaries.get', [sum.summary_id, 'Generated — may be inaccurate; check the transcript', true], [sumShown.id, sumShown.label, sumShown.notice.startsWith(sum.notice)]),
        chk('Next steps: owner and one Find in transcript action carrying the object phrase by the fixed rule from the step’s own text', finds.map(f => f.slice(0, 2)), sumShown.steps),
        chk('Nothing about the transcript before a click: no hit count and no “no match” line', 0, sumShown.precomputed),
        chk('Low-confidence cues of recordings.transcript.get: speaker label kept, dotted underline, tag', t.cues.filter(c => c.low_confidence).map(c => [c.cue_id, c.speaker, 'dotted', true]), sumShown.low),
        cond('Facts only: no verdict in the summary panel', !VERDICT.test(sumShown.text))], refs:{summary_id:sum.summary_id}, focus:'[data-panel=summary]'});
    const hitAt = finds.map((f, i) => [f, i]).filter(([f]) => f[2] !== '0').at(-1), phrase = hitAt[0][1];
    await page.locator('[data-next-step="' + hitAt[1] + '"] [data-action=find-step]').click(); await settle();
    t = await mcp('recordings.transcript.get', {id:REC, query:phrase}); const firstHit = t.cues[0], at = String(Math.floor(firstHit.start_ms / 1000));
    await step('57-next-step-search', {page:'recording', state:'action', control:'Next step “' + sum.next_steps[hitAt[1]].text + '” → Find in transcript', description:'Find in transcript puts the step’s object phrase (“' + phrase + '”) in the transcript search and runs it: the Transcript tab shows the tool’s results and jumps to the first cue found, low-confidence marks kept',
      checks:[chk('Route carries the phrase and the first hit’s time', '#' + new URLSearchParams({page:'recording', item:REC, q:phrase, t:at, back:'page=meetings&tab=previous'}).toString(), await hash()),
        chk('Cue rows equal recordings.transcript.get with that query', t.cues.map(c => c.cue_id), await attrs('[data-panel=transcript] [data-cue]', 'data-cue')),
        chk('Count shown equals total_cues', String(t.total_cues), await attr('[data-panel=transcript] [data-total]', 'data-total')),
        chk('The first hit is the current cue and the picture’s playhead is at it', [firstHit.cue_id, String(Number(at) * 1000)], [await attr('[data-panel=transcript] li.current', 'data-cue'), await attr('svg.qb-recpic', 'data-at')])],
      refs:{query:phrase}, focus:'[data-panel=transcript]'});

    // The studio recording has not been shared since step 39: share it with Sam again, then add Priya (a new audience issues a new link).
    const sharingShown = () => page.evaluate(() => {
      const p = document.querySelector('[data-panel=sharing]'), n = p.querySelector('[data-link-note]');
      return {who:p.querySelector('[data-who]').textContent, url:p.dataset.shareUrl, at:p.dataset.sharedAt, replaced:p.dataset.linkReplaced, note:n ? n.dataset.linkNote : null,
        passcode:p.dataset.passcode, expires:p.dataset.expires, counts:[p.dataset.views, p.dataset.downloads], text:p.innerText};
    });
    const nameOf = email => (acct.org.members.find(x => x.email === email) || {name:email}).name, PRIYA = acct.org.members.find(x => x.name === 'Priya Nand').email;
    await shareOpen(); await page.locator('[data-field=audience]').selectOption('people'); await addPerson('people', SAM);
    await fill('[data-field=share_passcode]', '7Hq2rX'); await fill('[data-field=expires_at]', '2026-12-07T23:59');
    await page.locator('[data-action=save-sharing]').click(); await flashed();
    rec = (await mcp('recordings.get', {id:REC})).recording;
    const card1 = await sharingShown(), firstUrl = rec.sharing.share_url;
    await step('58-sharing-card', {page:'recording', state:'result', control:'Share → Specific people: Sam, passcode 7Hq2rX, expires Dec 7 11:59 PM → Save', description:'The sharing card in plain words: only Sam Ortiz, the passcode, the end date, views and downloads, and when the link was issued',
      checks:[chk('Audience in plain words from recordings.get people and the organization’s members', 'Only ' + rec.sharing.people.map(p => nameOf(p.email)).join(' and '), card1.who),
        chk('Link, issue time, passcode, expiry and counts equal recordings.get', [rec.sharing.share_url, rec.sharing.shared_at, 'issued', '', rec.sharing.passcode, rec.sharing.expires_at, [String(rec.sharing.views), String(rec.sharing.downloads)]],
          [card1.url, card1.at, card1.note, card1.replaced || '', card1.passcode, card1.expires, card1.counts]),
        cond('Facts only: no verdict on the sharing card', !VERDICT.test(card1.text))], refs:{share_url:firstUrl}, focus:'[data-panel=sharing]'});
    await shareOpen(); await addPerson('people', PRIYA);
    await page.locator('[data-action=save-sharing]').click(); await flashed();
    rec = (await mcp('recordings.get', {id:REC})).recording; s = await snap();
    const card2 = await sharingShown(), entry = s.data.recordings.find(x => x.recording_id === REC).history.at(-1);
    await page.reload(); await settle(); const card3 = await sharingShown();
    await step('59-sharing-link-replaced', {page:'recording', state:'result', control:'Share → People: add Priya → Save, then a browser reload', description:'A new audience issues a new link: the card shows both people and “Link issued …” with the new link’s issue time; a reload shows the same card, since the page keeps nothing from the session',
      checks:[cond('recordings.get: a new link', !!rec.sharing.share_url && rec.sharing.share_url !== firstUrl, {before:firstUrl, after:rec.sharing.share_url}),
        chk('Card: both people in plain words, the new link, “issued” at its issue time', ['Only ' + rec.sharing.people.map(p => nameOf(p.email)).join(' and '), rec.sharing.share_url, 'issued', rec.sharing.shared_at],
          [card2.who, card2.url, card2.note, card2.at]),
        chk('After a reload the card is the same', [card2.who, card2.url, card2.note, card2.at], [card3.who, card3.url, card3.note, card3.at]),
        chk('MCP state: a page write that issued a new link', ['sharing_changed', 'tool', true], [entry.action, entry.acted_by.via, /new link issued/.test(entry.detail || '')])], refs:{share_url:rec.sharing.share_url}, focus:'[data-panel=sharing]'});

    const RCV = 'rcv-eze-week10';
    await deep('page=recording&item=' + RCV);
    const got = (await mcp('recordings.get', {id:RCV})).recording, tr = await mcp('recordings.transcript.get', {id:RCV});
    const recvShown = await page.evaluate(() => {
      const v = document.querySelector('[data-view=recording]'), p = v.querySelector('[data-panel=received]');
      return {source:v.dataset.source, kicker:v.querySelector('.qb-subtitle').textContent.split(' · ')[0], facts:[p.dataset.owner, p.dataset.expires, p.dataset.availability],
        panels:[...v.querySelectorAll('[data-panel]')].map(x => x.dataset.panel), downloads:v.querySelectorAll('[data-action=download-transcript]').length, allowed:(v.querySelector('[data-download]') || {dataset:{}}).dataset.download,
        cues:[...v.querySelectorAll('[data-panel=transcript] [data-cue]')].map(c => c.dataset.cue)};
    });
    await step('60-shared-with-me', {page:'recording', state:'result', control:'Deep link #page=recording&item=rcv-eze-week10', description:'Shared with me: a recording Dr. Eze shared with her, with its owner, permissions and end of access, view only, as the Recordings page’s Shared with me tab lists it',
      checks:[chk('A received share, labelled Shared with me', ['shared_with_me', 'Shared with me'], [recvShown.source, recvShown.kicker]),
        chk('Owner, end of access and availability equal recordings.get', [got.owner.email, got.expires_at || '', got.availability], recvShown.facts),
        chk('No sharing or auto-delete panels; both transcript downloads offered, with the owner’s download permission stated', [['transcript', 'received'], 2, String(got.viewers_can_download)], [recvShown.panels, recvShown.downloads, recvShown.allowed]),
        chk('Cue rows equal recordings.transcript.get', tr.cues.map(c => c.cue_id), recvShown.cues)], refs:{share_id:RCV}});

    await click('[data-nav=meetings]'); await click('[data-tab-button=previous]'); await role('attended', 'previous');
    r0 = await range(); prev = (await mcp('history.list', {role:'attended', ...r0})).instances;
    const attended = await page.locator('[data-list=previous] [data-instance]').evaluateAll(n => n.map(x => [x.dataset.instance, x.dataset.role, !!x.querySelector('.tag.sage'), /participant/.test(x.innerText)]));
    await step('61-attended-previous', {page:'meetings', state:'result', control:'Previous → Role: Attended', description:'Attended meetings appear in Previous: the Retrofit Design class Dr. Eze hosted, tagged Attended, with no participant count (her own times are on its Previous-meeting page)',
      checks:[chk('Rows equal history.list role=attended', prev.map(i => i.instance_id), attended.map(x => x[0])),
        chk('Each row is an attended meeting with the Attended tag and no participant count', prev.map(() => ['attendee', true, false]), attended.map(x => x.slice(1))),
        cond('At least one attended meeting', prev.length > 0, prev.length)], refs:{rows:prev.length}});
    // A range the App refuses stays on the Previous tab, stated in her dates, also after a reload.
    before = await snap();
    await fill('[data-field=from]', '2026-11-20'); await fill('[data-field=to]', '2026-11-01'); await click('[data-action=show-range]');
    const shownRange = async () => page.evaluate(() => {const a = document.querySelector('[data-alert=range]');
      return {code:a ? a.dataset.code : null, text:a ? a.textContent : '', tabs:document.querySelectorAll('[data-tab-button]').length, dates:document.querySelectorAll('[data-list=previous] input[type=date]').length,
        view:document.querySelector('article').dataset.view};});
    const reversed = await shownRange(), appRange = await other.call(T + 'history.list', {role:'attended', ...(await range())});
    await page.reload(); await settle();
    const reloaded = await shownRange(); s = await snap();
    await step('62-previous-reversed-range', {page:'meetings', state:'result', control:'Previous: From 2026-11-20, To 2026-11-01 → Show, then a browser reload', description:'A reversed range is refused by the App (invalid_time) and stated under the date fields in her dates; the tabs, filters and dates stay, also after a reload',
      checks:[chk('The App refuses the page\'s range (history.list)', 'invalid_time', appRange.status), chk('The page shows that code under the date fields', 'invalid_time', reversed.code),
        cond('The message names both dates as the page shows dates, with no raw instant', /Sun, Nov 1, 2026/.test(reversed.text) && /Fri, Nov 20, 2026/.test(reversed.text) && !/\dT\d\d:\d\d/.test(reversed.text), reversed.text),
        chk('Tabs, date fields and the Meetings page stay (after Show, after the reload)', [[2, 2, 'meetings', 'invalid_time'], [2, 2, 'meetings', 'invalid_time']],
          [[reversed.tabs, reversed.dates, reversed.view, reversed.code], [reloaded.tabs, reloaded.dates, reloaded.view, reloaded.code]]),
        chk('MCP state: version unchanged', before.version, s.version)], focus:'[data-list=previous]'});

    // ==== Every route of contribution/gui.json (PR #348 §3): a direct visit in a fresh tab, a reload, and Back and Forward through a
    // chain of link clicks; each must give the same page and state, which the MCP reads confirm ====
    const GUI = readJson(pkgDir, 'contribution/gui.json'), HIST = 'inst-studio-1116';
    const listIds = async () => {
      const mine = (await mcp('summaries.list', {scope:'mine'})).summaries, got = (await mcp('summaries.list', {scope:'shared_with_me'})).received_shares.filter(x => x.kind === 'summary');
      return [...mine.map(x => ({id:x.summary_id, at:x.meeting_start})), ...got.map(x => ({id:x.share_id, at:x.meeting_start || x.received_at}))].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map(x => x.id);
    };
    const settingsOf = (a, keys) => {const lk = new Map(a.locks.map(l => [l.setting, l.value])); return keys.map(k => [k, String(lk.has(k) || (k === 'auto_delete_days' && a.policy.auto_delete_locked)), String((lk.has(k) ? lk.get(k) : a.settings[k]) ?? '')]);};
    // Per route: the state visited, what the MCP reads say the page must show, and for a detail route the list its bare path opens.
    const ROUTES = {
      meetings:{hash:'page=meetings', what:'Upcoming rows equal meetings.list', want:async x => [(await mcp('meetings.list', {role:'all'})).meetings.map(keyOf), x.rows.map(r => r[0])]},
      meeting:{hash:'page=meeting&item=' + REVIEW, bare:'#page=meetings', what:'The meeting equals meetings.get (ID, status, sequence, start)',
        want:async x => {const g = (await mcp('meetings.get', {id:REVIEW})).meeting; return [[g.meeting_id, g.status, String(g.sequence), g.start], [x.data.meeting, x.data.status, x.data.sequence, x.data.start]];}},
      schedule:{hash:'page=schedule', what:'A new meeting form with her defaults (account.get settings, locks applied)',
        want:async x => {const a = (await mcp('account.get')).account, lk = new Map(a.locks.map(l => [l.setting, l.value])), f = Object.fromEntries(x.fields);
          return [['create', ...settingsKeys.map(k => lk.has(k) ? lk.get(k) : a.settings[k])], [x.data.mode, ...settingsKeys.map(k => f[k])]];}},
      recording:{hash:'page=recording&item=' + REC, bare:'#page=recordings', what:'The recording and its cues equal recordings.get and recordings.transcript.get',
        want:async x => {const g = (await mcp('recordings.get', {id:REC})).recording, t = await mcp('recordings.transcript.get', {id:REC}); return [[REC, g.state, t.cues.map(c => c.cue_id)], [x.data.recording, x.data.state, x.rows.map(r => r[7])]];}},
      history:{hash:'page=history&item=' + HIST, bare:'#page=meetings&tab=previous', what:'The previous meeting and its participants equal history.get',
        want:async x => {const g = (await mcp('history.get', {id:HIST})).instance; return [[HIST, g.participants.map(p => p.person_id || p.display_name)], [x.data.instance, x.rows.map(r => r[6])]];}},
      recordings:{hash:'page=recordings', what:'Cloud recordings rows equal recordings.list mine',
        want:async x => [(await mcp('recordings.list', {scope:'mine'})).recordings.slice(0, 25).map(r => [r.recording_id, r.state]), x.rows.map(r => [r[2], r[8]])]},
      shared:{hash:'page=recordings&tab=shared', what:'Shared with me rows equal the received recordings and summaries (recordings.list and summaries.list, shared_with_me)',
        want:async x => [(await sharedList(mcp)).slice(0, 25).map(r => r.share_id), x.rows.map(r => r[3])]},
      summary:{hash:'page=summary', what:'Summaries rows equal summaries.list (hers and the summaries shared with her, newest first) and the count',
        want:async x => {const ids = await listIds(); return [[ids.slice(0, 25), String(ids.length)], [x.rows.map(r => r[4]), x.data.count]];}},
      settings:{hash:'page=settings', what:'Meeting settings rows equal account.get (value and lock)',
        want:async x => [settingsOf((await mcp('account.get')).account, x.settings.map(r => r[0])), x.settings]}};
    let routeNo = 65;
    for (const r of GUI.routes) {
      const R = ROUTES[r.route_id];
      if (!R) throw new Error('capture: no route check for contribution/gui.json route ' + r.route_id);
      const A = r.route_id === 'settings' ? 'page=summary' : 'page=settings&tab=recording', B = 'page=meetings&tab=previous', id = String(routeNo++) + '-route-' + r.route_id;
      const vr = await snap();
      // A direct visit in a fresh tab (same browser session), then a reload of that tab.
      const tab = await newPage('quorumble-route-' + r.route_id);
      await tab.goto(host1.url + '/#' + R.hash); await settle(tab); const direct = await signature(tab);
      await tab.reload(); await settle(tab); const reloaded = await signature(tab);
      let bare = null;
      if (R.bare) {await tab.goto('about:blank'); await tab.goto(host1.url + r.path); await settle(tab); bare = [await tab.evaluate(() => location.hash), await attrOr('.qb-frame', 'data-page', tab)];
        await tab.goto(host1.url + '/#' + R.hash); await settle(tab);}
      // Back and Forward in the main tab, through link clicks A → the route → B.
      await page.bringToFront();
      await linkTo(A); await linkTo(R.hash); const linked = await signature(); await linkTo(B);
      await page.goBack(); await settle(); const back = await signature();
      await page.goBack(); await settle(); const backA = await hash();
      await page.goForward(); await settle(); const forward = await signature();
      await page.goForward(); await settle(); const forwardB = await hash();
      const [want, got] = await R.want(direct), vr2 = await snap();
      await tab.bringToFront();
      await step(id, {page:direct.page, state:'result', on:tab, control:'Direct visit /#' + R.hash + ' in a fresh tab, reload; in the main tab links ' + A + ' → this route → ' + B + ', Back, Back, Forward, Forward',
        description:'Route “' + r.route_id + '” (' + r.path + '): a direct visit, a reload, a link, Back and Forward all give the same page and state, as the MCP reads have it',
        checks:[chk('Direct visit: ' + R.what, want, got), chk('A reload gives the same page and state', direct, reloaded), chk('Reached by a link: the same page and state', direct, linked),
          chk('Back from the next page: the same page and state', direct, back), chk('Forward to it again: the same page and state', direct, forward),
          chk('Back and Forward around it show the pages before and after it', ['#' + A, '#' + B], [backA, forwardB]),
          ...(R.bare ? [chk('Its gui.json path without an item (' + r.path + ') shows the list it belongs to, the address replaced', [R.bare, R.bare.split('&')[0].replace('#page=', '')], bare)] : []),
          chk('MCP state: version unchanged', vr.version, vr2.version)], refs:{route_id:r.route_id, path:r.path}});
      await tab.close(); qb.delete(tab); await page.bringToFront();
    }

    // ==== Run 2: the evaluation dataset, read-only (skipped until data/default-seed.json exists) ====
    let fullRun = {status:'skipped', reason:FULL_SEED + ' does not exist yet'};
    if (fs.existsSync(path.join(pkgDir, FULL_SEED))) {
      full = registryCopy('quorumble-capture-full-');
      // The seed as copied for this run (the dataset step may rewrite data/ meanwhile): its hash and text status go into the report.
      const copyDir = path.join(full.tmp, 'apps', APP), seedBytes = fs.readFileSync(path.join(copyDir, FULL_SEED));
      const manifest = fs.existsSync(path.join(copyDir, 'data/manifest.json')) ? readJson(copyDir, 'data/manifest.json') : null;
      const host2 = await host({app:APP, registry:full.registry, run:'capture-full'});
      const infra2 = await client(APP, 'infra', host2.run, 'capture-full-inspector', full.registry), reader = await client(APP, 'agent', host2.run, 'capture-full-reader', full.registry);
      const read2 = async (name, args = {}) => (await reader.call(T + name, args));
      const v2 = (await snap(infra2)).version, unchanged = async () => same((await snap(infra2)).version, v2);
      runKind = 'dataset'; stepInfra = infra2;
      await page.goto(host2.accessUrl); await page.locator('#app[aria-busy=false]').waitFor(); await settle();
      const s2 = await snap(infra2), acct2 = (await read2('account.get')).account;
      up = (await read2('meetings.list', {role:'all'})).meetings;
      await step('48-full-upcoming', {page:'meetings', state:'start', control:'Meetings (evaluation dataset)', description:'Evaluation dataset at its clock: Upcoming, all roles, as meetings.list returns them',
        checks:[chk('Run state is the evaluation dataset at its clock', [records(JSON.parse(seedBytes)).length, Date.parse(full.initial_time)], [records(s2.data).length, Date.parse(s2.now)]),
          chk('Rows equal meetings.list', up.map(keyOf), await attrs('[data-list=upcoming] [data-row]', 'data-row')), cond('Rows exist', up.length > 0)], refs:{rows:up.length, account:acct2.account_id}});
      await role('invitee'); up = (await read2('meetings.list', {role:'invitee'})).meetings;
      await step('49-full-upcoming-invited', {page:'meetings', state:'action', control:'Role: Invited', description:'Evaluation dataset: Upcoming meetings she is invited to',
        checks:[chk('Rows equal meetings.list role=invitee', up.map(keyOf), await attrs('[data-list=upcoming] [data-row]', 'data-row'))]});
      await click('[data-tab-button=previous]'); r0 = await range(); prev = (await read2('history.list', {role:'all', ...r0})).instances;
      await step('50-full-previous', {page:'meetings', state:'start', control:'Previous', description:'Evaluation dataset: the previous 30 days, newest first',
        checks:[chk('Rows equal history.list for the page’s range', prev.map(i => i.instance_id), await attrs('[data-list=previous] [data-instance]', 'data-instance'))], refs:{rows:prev.length}});
      const withRec = prev.find(i => i.recording_id);
      if (withRec) {
        await click('[data-action=open-recording][data-recording="' + withRec.recording_id + '"]');
        const rec2 = (await read2('recordings.get', {id:withRec.recording_id})).recording, t2 = await read2('recordings.transcript.get', {id:withRec.recording_id});
        await step('51-full-recording', {page:'recording', state:'result', control:'Open recording (newest with a recording)', description:'Evaluation dataset: the newest recorded meeting’s recording detail',
          checks:[chk('State shown equals recordings.get', rec2.state, await attr('[data-view=recording]', 'data-state')),
            t2.status === 'ok' ? chk('Cue rows equal recordings.transcript.get', t2.cues.map(c => c.cue_id), await attrs('[data-panel=transcript] [data-cue]', 'data-cue'))
              : ['failed', 'deleted', 'trash'].includes(rec2.state) ? chk('A failed, deleted or trashed recording shows its state panel instead of a transcript', rec2.state, await attr('[data-panel=state]', 'data-state'))
              : chk('Transcript refusal shown as recordings.transcript.get answers', t2.status, await attr('[data-alert=transcript]', 'data-code')),
            cond('MCP state: version unchanged across the read-only run', await unchanged())], refs:{recording_id:withRec.recording_id}});
      }
      fullRun = {status:'captured', run:host2.run, seed:FULL_SEED, seed_bytes:seedBytes.length, seed_sha256:sha(seedBytes), records:records(JSON.parse(seedBytes)).length,
        text:manifest && manifest.text ? {drafted:manifest.text.drafted, placeholder:manifest.text.placeholder} : null,
        loaded_by:'temporary registry copy with app.json fixtures.seed = ' + FULL_SEED, virtual_now:full.initial_time};
    } else console.log('note: ' + fullRun.reason + '; run 2 (evaluation dataset) skipped');

    // ==== Run 3: pages 5-8 on a second instance of the evaluation dataset, with writes, Infra events and the review checks ====
    let pagesRun = {status:'skipped', reason:FULL_SEED + ' does not exist yet'};
    if (fs.existsSync(path.join(pkgDir, FULL_SEED))) {
      const copy3 = registryCopy('quorumble-capture-pages-'); copies.push(copy3);
      const host3 = await host({app:APP, registry:copy3.registry, run:'capture-pages'});
      const infra3 = await client(APP, 'infra', host3.run, 'capture-pages-inspector', copy3.registry), agent3 = await client(APP, 'agent', host3.run, 'capture-pages-other-agent', copy3.registry);
      const read3 = async (name, args = {}) => {const r = await agent3.call(T + name, args); if (!['ok', 'committed'].includes(r.status)) throw new Error(name + ': ' + JSON.stringify(r).slice(0, 300)); return r;};
      const write3 = async (name, args, request_id) => {const r = await agent3.call(T + name, {...args, expected_version:(await snap(infra3)).version, request_id}); if (r.status !== 'committed') throw new Error(name + ' was refused: ' + JSON.stringify(r).slice(0, 300)); return r;};
      const STAGED = readJson(pkgDir, 'data/staged-schedule.json').events, applied = [];
      const staged = async id => {const e = STAGED.find(x => x.event_id === id); await admin('env.apply_event', {event:e}, infra3); applied.push(id + ' (data/staged-schedule.json)'); return e;};
      const v3 = (await snap(infra3)).version, pageCalls = [];
      page.on('request', r => {if (r.url().endsWith('/api/call')) {try {pageCalls.push(JSON.parse(r.postData() || '{}').name);} catch {}}});
      runKind = 'pages'; stepInfra = infra3;
      await page.goto(host3.accessUrl); await page.locator('#app[aria-busy=false]').waitFor(); await settle();
      const s3 = await snap(infra3), vNow = async () => (await snap(infra3)).version;
      const toastText = async () => (await page.locator('.qb-toast').count()) ? norm(await page.locator('.qb-toast').first().innerText()) : '';
      const noteOk = async sel => {const n = await text(sel); return {n, ok:!/[0-9a-f]{16,}/.test(n) && !/text\/plain|application\//.test(n)};};

      // ---- 5. Previous meeting: the staged meeting.held of Nov 30 → participants and segments → Download chat; an Infra event; reload;
      // control: an attended meeting ----
      const heldEv = await staged('ev-held-studio-1130'), INST = heldEv.payload.instance_id;
      await click('[data-nav=meetings]'); await click('[data-tab-button=previous]');
      const prevIds = await attrs('[data-list=previous] [data-instance]', 'data-instance');
      await click('[data-instance="' + INST + '"] [data-action=open-history]');
      let hi = (await read3('history.get', {id:INST})).instance; s = await snap(infra3);
      const partsShown = () => page.locator('[data-panel=participants] tr[data-participant]').evaluateAll(n => n.map(x => [x.dataset.participant, x.dataset.internal, x.dataset.identity, x.dataset.me,
        [...x.querySelectorAll('[data-segment]')].map(g => [g.dataset.join, g.dataset.leave])]));
      const partsOf = h => h.participants.map(p => [p.person_id || p.display_name, String(p.internal), p.identity, String(p.me), p.segments.map(g => [g.join, g.leave])]);
      await step('74-history-hosted', {page:'history', state:'start', control:'Infra: the staged meeting.held of Nov 30 (' + heldEv.event_id + ') → Meetings → Previous → its topic', description:'Previous meeting: the studio weekly of Nov 30, held while she was away; every participant (internal or external, signed in or guest) with each join and leave, who started and ended it, and the saved chat',
        checks:[chk('Previous lists the held meeting first (newest first)', INST, prevIds[0]),
          chk('Participants equal history.get (who, internal, signed in or guest, her row, each join and leave)', partsOf(hi), await partsShown()),
          chk('Times, who started it and how it ended equal history.get', [hi.actual_start, hi.actual_end, hi.started_by_role || null, hi.end_reason || null],
            [await attrOr('[data-view=history]', 'data-start'), await attrOr('[data-view=history]', 'data-end'), await attrOr('[data-started-by]', 'data-started-by'), await attrOr('[data-end-reason]', 'data-end-reason')]),
          chk('Chat: the messages history.get saved', [String(hi.chat_saved), hi.chat.length], [await attrOr('[data-chat]', 'data-chat'), await page.locator('[data-panel=chat] li').count()]),
          chk('No summary yet: history.get has none and the page links none', ['', '', 0], [hi.summary_id || '', await attrOr('[data-view=history]', 'data-summary'), await page.locator('[data-view=history] [data-action=open-summary]').count()]),
          chk('MCP state: the clock is the event’s time; the instance is stored', [Date.parse(heldEv.at), true], [Date.parse(s.now), s.data.instances.some(i => i.instance_id === INST)]),
          chk('Route', '#page=history&item=' + INST, await hash())], refs:{event_id:heldEv.event_id, instance_id:INST}, focus:'[data-panel=participants]'});
      before = await snap(infra3);
      const chatFile = await grab('[data-action=download-chat]'), chatRead = await read3('history.chat.download', {id:INST}), chatNote = await noteOk('[data-note=history]'); s = await snap(infra3);
      await step('75-history-download-chat', {page:'history', state:'result', control:'Download chat', description:'Download chat saves the meeting’s chat file: its name, size and SHA-256 are history.chat.download’s, and it holds every saved message',
        checks:[chk('File equals history.chat.download (name, size, SHA-256)', [chatRead.file.filename, chatRead.file.size, chatRead.file.sha256], [chatFile.name, chatFile.bytes.length, sha(chatFile.bytes)]),
          cond('It holds every message history.get saved', hi.chat.length > 0 && hi.chat.every(c => chatFile.bytes.toString('utf8').includes(c.text)), {messages:hi.chat.length}),
          cond('The page note names the saved file, without a hash or a MIME type', chatNote.n.includes(chatFile.name) && chatNote.ok, chatNote.n),
          chk('MCP state: version unchanged (a read)', before.version, s.version)], refs:{sha256:sha(chatFile.bytes)}, focus:'[data-note=history]'});
      const sumEv = await staged('ev-sum-studio-1130'); await refresh();
      hi = (await read3('history.get', {id:INST})).instance; s = await snap(infra3);
      await step('76-history-event', {page:'history', state:'result', control:'Infra: the staged summary.ready (' + sumEv.event_id + ') → the window regains focus', description:'The meeting’s summary becomes ready over Infra; when the window regains focus the page reads again and its Summary row links to it',
        checks:[chk('MCP read: history.get names the summary', sumEv.payload.summary_id, hi.summary_id),
          chk('After the re-read the page links it', [hi.summary_id, 1], [await attrOr('[data-view=history]', 'data-summary'), await page.locator('[data-view=history] [data-action=open-summary]').count()]),
          chk('MCP state: the clock is the event’s time', Date.parse(sumEv.at), Date.parse(s.now))], refs:{event_id:sumEv.event_id, summary_id:hi.summary_id}, focus:'[data-panel=details]'});
      let sig = await signature(); before = await snap(infra3); await page.reload(); await settle(); s = await snap(infra3);
      await step('77-history-reload', {page:'history', state:'result', control:'Browser reload', description:'A reload keeps the route and shows the same previous meeting: participants, times, chat and links',
        checks:[chk('Same page and state after the reload', sig, await signature()), chk('MCP state: version unchanged', before.version, s.version)]});
      await click('[data-nav=meetings]'); await click('[data-tab-button=previous]'); await role('attended', 'previous');
      let attIds = await attrs('[data-list=previous] [data-instance]', 'data-instance');
      if (!attIds.length) {await fill('[data-field=from]', '2026-09-01'); await click('[data-action=show-range]'); attIds = await attrs('[data-list=previous] [data-instance]', 'data-instance');}
      const ATT = attIds[0];
      await click('[data-instance="' + ATT + '"] [data-action=open-history]');
      const ag = (await read3('history.get', {id:ATT})).instance; before = await snap(infra3);
      await page.locator('[data-action=download-chat]').click();
      const nh = await alertCode('[data-alert=history]'), nhText = await text('[data-alert=history]'), nhRead = await agent3.call(T + 'history.chat.download', {id:ATT}); s = await snap(infra3);
      await step('78-history-attended-not-host', {page:'history', state:'error', control:'Previous → Role: Attended → the newest attended meeting → Download chat', description:'Control: on a meeting she attended the page shows only her own joins and leaves, and Download chat is refused by the App (not_host), said to her in words',
        checks:[chk('Her own row only, as history.get returns it', partsOf(ag), await partsShown()), chk('That one row is hers', [1, 'true'], [ag.participants.length, await attrOr('tr[data-participant]', 'data-me')]),
          chk('The App refuses the chat download (history.chat.download)', 'not_host', nhRead.status), chk('The page shows that code', 'not_host', nh),
          cond('In words written to her, without the code', /Only the host can download the chat/.test(nhText) && !/not_host/.test(nhText), nhText),
          chk('MCP state: version unchanged', before.version, s.version)], refs:{instance_id:ATT}, focus:'[data-view=history]'});
      // A meeting she hosted with chat saving on and nothing saved: the Chat row says no chat was saved and adds no cause of its own (the
      // App's refusal gives it: nobody wrote); a meeting held with chat saving off says so, from the settings in force of history.get.
      before = await snap(infra3);
      const noChat = before.data.instances.filter(i => i.role === 'host' && !i.chat_saved && i.settings_in_force);
      const NOCHAT = noChat.find(i => i.instance_id === 'inst-lumen-250714') || noChat.find(i => i.settings_in_force.save_chat), CHATOFF = noChat.find(i => i.settings_in_force.save_chat === false);
      const chatShown = async id => {await page.evaluate(h => {location.hash = h;}, 'page=history&item=' + id); await settle(); return [await text('[data-chat]'), await page.locator('[data-action=download-chat]').count()];};
      const offShown = await chatShown(CHATOFF.instance_id), ncShown = await chatShown(NOCHAT.instance_id), ncForce = await text('[data-panel=settings-in-force]');
      const nc = (await read3('history.get', {id:NOCHAT.instance_id})).instance, ncDl = await agent3.call(T + 'history.chat.download', {id:NOCHAT.instance_id}); s = await snap(infra3);
      await step('109-history-no-chat-saved', {page:'history', state:'result', control:'Previous meeting ' + NOCHAT.instance_id + ' (hosted, chat saving on, no chat saved), and ' + CHATOFF.instance_id + ' (chat saving off)',
        description:'A meeting she hosted with chat saving on and no chat saved: the Chat row says no chat was saved and gives no cause, while the settings in force show chat saving on; a meeting held with chat saving off says so',
        checks:[chk('history.get: hosted, chat saving on in the settings in force, no chat saved', ['host', true, false], [nc.role, nc.settings_in_force.save_chat, nc.chat_saved]),
          chk('The Chat row says only that no chat was saved, and there is no Download chat', ['Chat No chat saved', 0], ncShown),
          cond('Settings in force: saves the meeting chat', /Saves the meeting chat/.test(ncForce), ncForce),
          cond('The App gives the cause in its own refusal (history.chat.download: chat_not_saved, nobody wrote)', ncDl.status === 'chat_not_saved' && /nobody wrote in the chat/.test(ncDl.message || ''), {status:ncDl.status, message:ncDl.message}),
          chk('Chat saving off in the settings in force: the row adds that cause', ['Chat No chat saved: chat saving was off', 0], offShown),
          chk('MCP state: version unchanged', before.version, s.version)], refs:{instance_id:NOCHAT.instance_id, saving_off:CHATOFF.instance_id}, focus:'[data-chat]'});

      // ---- 6. Recordings: storage and auto-delete dates → trash → restore; purge; an Agent write; reload; recovery_expired; Shared with
      // me, share_expired, download_not_allowed; a storage_full recording ----
      await click('[data-nav=recordings]');
      let rl = await read3('recordings.list', {scope:'mine'});
      const recRows = () => page.locator('[data-list=mine] tr[data-recording]').evaluateAll(n => n.map(x => [x.dataset.recording, x.dataset.state, x.dataset.trashDue, x.dataset.exempt]));
      const rowOf = r => [r.recording_id, r.state, r.auto_delete.trash_due_at || '', String(r.auto_delete.exempt)];
      await step('79-recordings-list', {page:'recordings', state:'start', control:'Navigation: Recordings', description:'Cloud recordings: her recordings 25 a page, each with its drawn thumbnail, length, size, the date auto-delete moves it to the trash (or Exempt) and its status; the shared storage meter',
        checks:[chk('Rows equal recordings.list mine, first 25 (ID, state, trash date, exempt)', rl.recordings.slice(0, 25).map(rowOf), await recRows()),
          chk('Storage equals recordings.list storage (used %, status)', [String(rl.storage.used_percent), rl.storage.status], [await attrOr('[data-panel=storage]', 'data-used'), await attrOr('[data-panel=storage]', 'data-storage')]),
          chk('One page per 25 recordings', String(Math.ceil(rl.recordings.length / 25)), await attrOr('.qb-pager', 'data-pages')), chk('Route', '#page=recordings', await hash())],
        refs:{recordings:rl.recordings.length}, focus:'[data-panel=storage]'});
      const SF = rl.recordings.find(r => r.failure_reason === 'storage_full'), sfPage = Math.floor(rl.recordings.indexOf(SF) / 25) + 1;
      for (let p = 1; p < sfPage; p++) await click('[data-action=page-next]');
      const sfListHash = await hash(), sfRow = await page.locator('tr[data-recording="' + SF.recording_id + '"]').evaluate(x => [x.dataset.state, x.dataset.failure, x.innerText.replace(/\s+/g, ' ')]);
      await click('tr[data-recording="' + SF.recording_id + '"] [data-action=open-recording]');
      const sfGet = (await read3('recordings.get', {id:SF.recording_id})).recording, sfShown = [await attrOr('[data-view=recording]', 'data-state'), await attrOr('[data-panel=state]', 'data-state'), await text('[data-panel=state]')];
      await page.goBack(); await settle();
      await step('80-recordings-storage-full', {page:'recordings', state:'error', control:'Recordings → Next (page ' + sfPage + ') → the failed recording; its page; Back', description:'A recording that was not saved because the shared storage was full: the row says so in words, its page shows the failed state in place of a transcript, and Back returns to that page of the list',
        checks:[chk('The row: failed, storage_full, as recordings.list', ['failed', 'storage_full'], sfRow.slice(0, 2)),
          cond('The row says why in words, without the code', /Not saved: shared storage was full/.test(sfRow[2]) && !/storage_full/.test(sfRow[2]), sfRow[2]),
          chk('Its page: the state of recordings.get, a failed-state panel', [sfGet.state, 'failed'], sfShown.slice(0, 2)),
          cond('Its page says the storage was full, without the code', /Shared storage was full/.test(sfShown[2]) && !/storage_full/.test(sfShown[2]), sfShown[2]),
          chk('Back returns to the list page it came from', sfListHash, await hash())], refs:{recording_id:SF.recording_id}, focus:'tr[data-recording="' + SF.recording_id + '"]'});
      await click('[data-nav=recordings]');
      rl = await read3('recordings.list', {scope:'mine'});
      const A = rl.recordings.slice(0, 25).find(r => r.state === 'available' && !r.auto_delete.exempt);
      before = await snap(infra3);
      await page.locator('tr[data-recording="' + A.recording_id + '"] [data-action=trash]').click(); await page.locator('dialog[data-dialog=trash]').waitFor(); await settle();
      const trashDlg = [await attrOr('dialog[data-dialog=trash]', 'data-recording'), await text('dialog[data-dialog=trash]')]; s = await snap(infra3);
      await step('81-recordings-trash-confirm', {page:'recordings', state:'action', control:'Move to trash (row: ' + A.topic + ')', description:'Move to trash asks first, naming the recording and what happens: 30 days in the trash, outside the shared storage, restorable there',
        checks:[chk('The dialog names the recording', A.recording_id, trashDlg[0]), cond('It says what happens, in words', /30 days/.test(trashDlg[1]) && /restored/.test(trashDlg[1]), trashDlg[1]),
          chk('MCP state: nothing written yet (version unchanged)', before.version, s.version)], refs:{recording_id:A.recording_id}, focus:'dialog[data-dialog=trash]'});
      await page.locator('[data-action=confirm-trash]').click(); await settle();
      const trashToast = await toastText(), a1 = (await read3('recordings.get', {id:A.recording_id})).recording; s = await snap(infra3);
      let hEntry = s.data.recordings.find(x => x.recording_id === A.recording_id).history.at(-1);
      await step('82-recordings-trashed', {page:'recordings', state:'result', control:'Move to trash (in the dialog)', description:'In the trash: the row leaves Cloud recordings and a message names the date it is deleted for good; the change is the page’s',
        checks:[chk('MCP read: in the trash, moved by her, with a purge date', ['trash', true, true], [a1.state, a1.auto_delete.trash_reason !== 'auto_delete', !!a1.auto_delete.purge_at]),
          chk('The row left Cloud recordings', 0, await page.locator('[data-list=mine] tr[data-recording="' + A.recording_id + '"]').count()),
          cond('The message names the recording and when it is deleted for good', trashToast.includes(A.topic) && /deleted for good/.test(trashToast), trashToast),
          chk('MCP state: written by the page (acted_by tool, a web request ID)', ['tool', true], [hEntry.acted_by.via, /^web-/.test(hEntry.acted_by.request_id)])], refs:{recording_id:A.recording_id}});
      await click('[data-tab-button=trash]');
      let tl = (await read3('recordings.list', {scope:'trash'})).recordings;
      const trashRows = () => page.locator('[data-list=trash] tr[data-recording]').evaluateAll(n => n.map(x => [x.dataset.recording, x.dataset.trashed, x.dataset.trashReason, x.dataset.purge]));
      const tRow = r => [r.recording_id, r.auto_delete.trashed_at, r.auto_delete.trash_reason, r.auto_delete.purge_at];
      await step('83-recordings-trash-tab', {page:'recordings', state:'intermediate', control:'Tab: Trash', description:'Trash: each recording with when and by whom it was moved there and when it is deleted for good; the one just moved is listed',
        checks:[chk('Rows equal recordings.list trash (ID, moved, by, deleted for good)', tl.slice(0, 25).map(tRow), await trashRows()), cond('The recording just moved is listed', tl.some(r => r.recording_id === A.recording_id)),
          chk('Route', '#page=recordings&tab=trash', await hash())], focus:'tr[data-recording="' + A.recording_id + '"]'});
      await page.locator('tr[data-recording="' + A.recording_id + '"] [data-action=restore]').click(); await settle();
      const restoreToast = await toastText(), a2 = (await read3('recordings.get', {id:A.recording_id})).recording; s = await snap(infra3);
      hEntry = s.data.recordings.find(x => x.recording_id === A.recording_id).history.at(-1);
      await step('84-recordings-restored', {page:'recordings', state:'result', control:'Restore', description:'Restore: available again, gone from the trash; the message names the next date auto-delete moves it to the trash',
        checks:[chk('MCP read: available again, with a new trash date', ['available', true], [a2.state, !!a2.auto_delete.trash_due_at]),
          chk('The row left the trash', 0, await page.locator('[data-list=trash] tr[data-recording="' + A.recording_id + '"]').count()),
          cond('The message names the recording', restoreToast.includes('Restored') && restoreToast.includes(A.topic), restoreToast),
          chk('MCP state: written by the page', ['restored', 'tool'], [hEntry.action, hEntry.acted_by.via])], refs:{recording_id:A.recording_id}});
      tl = (await read3('recordings.list', {scope:'trash'})).recordings;
      const P = tl[0]; before = await snap(infra3);
      await page.locator('tr[data-recording="' + P.recording_id + '"] [data-action=purge]').click(); await page.locator('dialog[data-dialog=purge]').waitFor(); await settle();
      const purgeDlg = [await attrOr('dialog[data-dialog=purge]', 'data-recording'), await text('dialog[data-dialog=purge]')]; s = await snap(infra3);
      await step('85-recordings-purge-confirm', {page:'recordings', state:'action', control:'Delete forever (row: ' + P.topic + ')', description:'Delete forever asks first: its files, transcript and sharing are removed now, only its details remain, and it cannot be undone',
        checks:[chk('The dialog names the recording', P.recording_id, purgeDlg[0]), cond('It says what happens, in words', /cannot be undone/.test(purgeDlg[1]), purgeDlg[1]),
          chk('MCP state: nothing written yet (version unchanged)', before.version, s.version)], refs:{recording_id:P.recording_id}, focus:'dialog[data-dialog=purge]'});
      await page.locator('[data-action=confirm-purge]').click(); await settle();
      const p1 = (await read3('recordings.get', {id:P.recording_id})).recording; s = await snap(infra3);
      hEntry = s.data.recordings.find(x => x.recording_id === P.recording_id).history.at(-1);
      await step('86-recordings-purged', {page:'recordings', state:'result', control:'Delete forever (in the dialog)', description:'Deleted for good: only its details remain, and it leaves the trash',
        checks:[chk('MCP read: deleted', 'deleted', p1.state), chk('The row left the trash', 0, await page.locator('[data-list=trash] tr[data-recording="' + P.recording_id + '"]').count()),
          chk('MCP state: written by the page', ['purged', 'tool'], [hEntry.action, hEntry.acted_by.via])], refs:{recording_id:P.recording_id}});
      rl = await read3('recordings.list', {scope:'mine'});
      const C = rl.recordings.find(r => r.state === 'available' && !r.auto_delete.exempt && r.recording_id !== A.recording_id);
      await write3('recordings.trash', {id:C.recording_id}, 'capture-pages-other-trash'); await refresh();
      tl = (await read3('recordings.list', {scope:'trash'})).recordings; s = await snap(infra3);
      hEntry = s.data.recordings.find(x => x.recording_id === C.recording_id).history.at(-1);
      await step('87-recordings-event', {page:'recordings', state:'result', control:'Another Agent session moves “' + C.topic + '” to the trash over MCP → the window regains focus', description:'An independent Agent write: when the window regains focus the Trash tab reads again and lists the recording the other session moved',
        checks:[chk('MCP state: in the trash by the other session’s request', ['trash', 'capture-pages-other-trash'], [s.data.recordings.find(x => x.recording_id === C.recording_id).state, hEntry.acted_by.request_id]),
          chk('After the re-read the rows equal recordings.list trash, that recording included', [tl.slice(0, 25).map(tRow), true], [await trashRows(), tl.some(r => r.recording_id === C.recording_id)])],
        refs:{recording_id:C.recording_id, request_id:'capture-pages-other-trash'}, focus:'tr[data-recording="' + C.recording_id + '"]'});
      sig = await signature(); before = await snap(infra3); await page.reload(); await settle(); s = await snap(infra3);
      await step('88-recordings-reload', {page:'recordings', state:'result', control:'Browser reload', description:'A reload keeps the Trash tab and shows the same rows',
        checks:[chk('Same page and state after the reload', sig, await signature()), chk('MCP state: version unchanged', before.version, s.version)]});
      await write3('recordings.purge', {id:C.recording_id}, 'capture-pages-other-purge'); const afterPurge = await snap(infra3);
      await page.locator('tr[data-recording="' + C.recording_id + '"] [data-action=restore]').click();
      const re = await alertCode('[data-alert=recordings]'); await settle();
      const reText = await text('[data-alert=recordings]'), reRead = await agent3.call(T + 'recordings.restore', {id:C.recording_id, expected_version:(await snap(infra3)).version, request_id:'capture-pages-restore-check'});
      const cGone = (await read3('recordings.get', {id:C.recording_id})).recording; s = await snap(infra3);
      await step('89-recordings-recovery-expired', {page:'recordings', state:'error', control:'Another Agent session deletes it for good over MCP; the Trash tab still shows it → Restore', description:'Restore of a recording another session has deleted for good is refused by the App (recovery_expired): the page names the recording in words and reads the trash again, so the row leaves it',
        checks:[chk('MCP read: deleted for good by the other session', ['deleted', 'capture-pages-other-purge'], [cGone.state, afterPurge.data.recordings.find(x => x.recording_id === C.recording_id).history.at(-1).acted_by.request_id]),
          chk('The App refuses Restore (recordings.restore)', 'recovery_expired', reRead.status), chk('The page shows that code above the list', 'recovery_expired', re),
          cond('In words naming the recording, without the code', reText.includes(C.topic) && !/recovery_expired/.test(reText), reText),
          chk('The list was read again: the row is gone', 0, await page.locator('[data-list=trash] tr[data-recording="' + C.recording_id + '"]').count()),
          chk('MCP state: the refused Restores changed nothing', afterPurge.version, s.version)], refs:{recording_id:C.recording_id}, focus:'[data-alert=recordings]'});
      await click('[data-tab-button=shared]');
      const rs = await sharedList(read3);
      const sharedRows = () => page.locator('[data-list=shared] tr[data-share]').evaluateAll(n => n.map(x => [x.dataset.share, x.dataset.kind, x.dataset.availability, x.dataset.expires, x.dataset.download, x.dataset.transcript]));
      const sRow = x => [x.share_id, x.kind, x.availability, x.expires_at || '', String(x.viewers_can_download), x.kind === 'summary' ? '' : String(x.viewers_can_see_transcript)];
      await step('90-recordings-shared', {page:'recordings', state:'start', control:'Tab: Shared with me', description:'Shared with me: the recordings and summaries other people shared with her, each with its kind, the owner, when she received it, when access ends, what viewers may do and whether it is still available',
        checks:[chk('Rows equal the received recordings and summaries (recordings.list and summaries.list, shared_with_me), newest received first, first 25 (share, kind, availability, access end, download, transcript)', rs.slice(0, 25).map(sRow), await sharedRows()),
          chk('Each row names its kind (Recording or Summary)', rs.slice(0, 25).map(x => x.kind === 'summary' ? 'Summary' : 'Recording'), await page.locator('[data-list=shared] tr[data-share] .qb-meta .tag').allInnerTexts()),
          chk('Route', '#page=recordings&tab=shared', await hash())]});
      const openShared = async x => {const i = rs.indexOf(x), p = Math.floor(i / 25) + 1; for (let k = 1; k < p; k++) await click('[data-action=page-next]'); await click('tr[data-share="' + x.share_id + '"] [data-action=open-recording]');};
      const EXP = rs.find(x => x.kind === 'recording' && x.availability === 'expired');
      await openShared(EXP);
      const expRead = await agent3.call(T + 'recordings.get', {id:EXP.share_id}), expText = await text('article[data-view=recording] [data-alert=recording]');
      await step('91-recordings-share-expired', {page:'recordings', state:'error', control:'Shared with me → ' + EXP.topic + ' (access ended)', description:'A share whose access has ended: the App refuses it (share_expired) and the page says so in words, with the owner and dates from the list and a way back to Shared with me',
        checks:[chk('The App refuses opening it (recordings.get)', 'share_expired', expRead.status), chk('The page shows that code', 'share_expired', await attrOr('article[data-view=recording]', 'data-code')),
          cond('In words, without the code', /ended/.test(expText) && !/share_expired/.test(expText), expText), chk('A link back to Shared with me', 1, await page.locator('[data-action=back-to-shared]').count())],
        refs:{share_id:EXP.share_id}});
      await click('[data-action=back-to-shared]');
      const VO = rs.find(x => x.kind === 'recording' && x.availability === 'available' && !x.viewers_can_download && x.viewers_can_see_transcript);
      await openShared(VO); before = await snap(infra3);
      await page.locator('[data-action=download-transcript][data-format=txt]').click();
      const dna = await alertCode('[data-alert=recording]'), dnaText = await text('[data-alert=recording]'), dnaRead = await agent3.call(T + 'recordings.transcript.download', {id:VO.share_id, format:'txt'}); s = await snap(infra3);
      await step('92-recordings-download-not-allowed', {page:'recordings', state:'error', control:'Shared with me → ' + VO.topic + ' → Download .txt', description:'A recording shared for viewing only: the page states the owner’s download permission, offers the transcript files, and a download is refused by the App (download_not_allowed), said in words in the Download row',
        checks:[chk('The owner’s permission is stated (no downloads)', 'false', await attrOr('[data-panel=received] [data-download]', 'data-download')),
          chk('The App refuses the download (recordings.transcript.download)', 'download_not_allowed', dnaRead.status), chk('The page shows that code', 'download_not_allowed', dna),
          cond('In words, without the code', dnaText.length > 10 && !/download_not_allowed/.test(dnaText), dnaText), chk('MCP state: version unchanged', before.version, s.version)],
        refs:{share_id:VO.share_id}, focus:'[data-alert=recording]'});
      // The shared route with a share as item, the shared_with_you notice link: a summary shared with her, listed on Shared with me as a
      // Summary, opens on its view-only page; so does the link, which takes the summary's own route in its place (Back returns to the page
      // before); a recording share opens on Recording detail.
      const SUMSH = rs.find(x => x.share_id === 'rcv-quill-fire-workshop') || rs.find(x => x.kind === 'summary' && x.availability === 'available');
      const RECSH = rs.find(x => x.kind === 'recording' && x.availability === 'available');
      before = await snap(infra3);
      await click('[data-nav=recordings]'); await click('[data-tab-button=shared]');
      for (let k = 1; k < Math.floor(rs.indexOf(SUMSH) / 25) + 1; k++) await click('[data-action=page-next]');
      const sumListed = await page.locator('tr[data-share="' + SUMSH.share_id + '"]').evaluate(x => [x.dataset.kind, x.querySelector('.qb-meta .tag').textContent.trim(), x.querySelector('a.qb-topic').dataset.action]);
      await click('tr[data-share="' + SUMSH.share_id + '"] [data-action=open-summary]');
      const viaList = [await hash(), await attrOr('article[data-view=summary]', 'data-source')];
      const viaLink = async id => {await page.evaluate(h => {location.hash = h;}, 'page=settings'); await settle(); await page.evaluate(h => {location.hash = h;}, 'page=recordings&tab=shared&item=' + id); await settle();
        return [await hash(), await attrOr('article[data-view]', 'data-view'), await attrOr('article[data-view]', 'data-source')];};
      const recLinked = await viaLink(RECSH.share_id);
      await viaLink(SUMSH.share_id); await page.goBack(); await settle(); const backTo = await hash();
      const sumLinked = await viaLink(SUMSH.share_id), shareSum = (await read3('summaries.get', {id:SUMSH.share_id})).summary;
      const sumShown = [norm(await page.locator('h1').first().innerText()), (await text('.qb-subtitle')).includes(shareSum.owner.display_name), await attrOr('[data-download]', 'data-download'), await page.locator('[data-next-step]').count()];
      s = await snap(infra3);
      await step('110-shared-summary-link', {page:'recordings', state:'result', control:'Shared with me → ' + SUMSH.topic + ' (a summary); the shared route with that share as item (/#page=recordings&tab=shared&item=' + SUMSH.share_id + '), and with a recording share',
        description:'Shared with me lists a summary shared with her as a Summary and opens it on its view-only page; the shared route with a share as item, the shared_with_you notice link, opens that share’s own page in place of the list (a summary on the summary page, a recording on Recording detail), and Back returns to the page before',
        checks:[chk('Listed on Shared with me as a summary (kind, label, action)', ['summary', 'Summary', 'open-summary'], sumListed),
          chk('Its row opens the summary page of the share, view-only', ['#page=summary&item=' + SUMSH.share_id + '&back=page%3Drecordings%26tab%3Dshared', 'shared_with_me'], viaList),
          chk('The shared route with the summary share as item opens that summary in place of the route', ['#page=summary&item=' + SUMSH.share_id, 'summary', 'shared_with_me'], sumLinked),
          chk('The page equals summaries.get of the share (topic, owner, download permission, next steps)', [shareSum.topic, true, String(shareSum.viewers_can_download), shareSum.next_steps.length], sumShown),
          chk('Back returns to the page before the link', '#page=settings', backTo),
          chk('With a recording share as item: Recording detail of that share', ['#page=recording&item=' + RECSH.share_id, 'recording', 'shared_with_me'], recLinked),
          chk('MCP state: version unchanged', before.version, s.version)], refs:{share_id:SUMSH.share_id, recording_share:RECSH.share_id}, focus:'[data-view=summary]'});

      // ---- 8. Settings: recording defaults → the next meeting; an Agent write; reload; setting_locked ----
      await click('[data-nav=settings]'); await click('[data-tab-button=recording]');
      const REC_KEYS = ['auto_recording', 'transcript', 'summary', 'summary_recipients', 'auto_delete_days'];
      const setRows = () => page.locator('[data-setting]').evaluateAll(n => n.map(x => {const c = x.querySelector('[data-field]'); return [x.dataset.setting, x.dataset.locked, c ? (c.getAttribute('role') === 'switch' ? c.getAttribute('aria-checked') : c.value) : null];}));
      let ac = (await read3('account.get')).account;
      await step('93-settings-recording', {page:'settings', state:'start', control:'Navigation: Settings → tab Recording', description:'Settings › Recording: record automatically, audio transcript, meeting summary and its recipients, and auto-delete (locked by Calder Finch), with the shared storage',
        checks:[chk('Rows equal account.get (value and lock)', settingsOf(ac, REC_KEYS), await setRows()),
          chk('Storage equals account.get storage', [String(ac.storage.used_percent), ac.storage.status], [await attrOr('[data-panel=storage]', 'data-used'), await attrOr('[data-panel=storage]', 'data-storage')]),
          chk('Route', '#page=settings&tab=recording', await hash())]});
      const vSet = await snap(infra3);
      await page.locator('[data-setting=transcript] [role=switch]').click(); await settle();
      await page.locator('select[data-field=summary_recipients]').selectOption('participants'); await settle();
      ac = (await read3('account.get')).account; s = await snap(infra3);
      const setHist = s.data.history.slice(-2);
      await step('94-settings-changed', {page:'settings', state:'action', control:'Audio transcript: off; Send the summary to: All participants', description:'Two recording defaults changed: each saves at once, with a message',
        checks:[chk('MCP read: no transcript by default; the summary goes to all participants', [false, 'participants'], [ac.settings.transcript, ac.settings.summary_recipients]),
          chk('The rows show the stored values', settingsOf(ac, REC_KEYS), await setRows()),
          chk('MCP state: two page writes (acted_by tool)', [['settings_updated', 'tool'], ['settings_updated', 'tool']], setHist.map(h => [h.action, h.acted_by.via])),
          cond('MCP state: the version moved', !same(vSet.version, s.version))]});
      await click('.qb-settings-note [data-action=schedule]');
      const formRec = [await page.locator('[data-field=transcript]').isChecked(), await page.locator('[data-field=summary_recipients]').inputValue()];
      await fill('[data-field=topic]', 'Studio sketch review'); await startAt('2026-12-14T10:00');
      await page.locator('[data-action=save-meeting]').click(); await flashed();
      const NEXT = await attr('[data-view=meeting]', 'data-meeting'), nm = (await read3('meetings.get', {id:NEXT})).meeting;
      await step('95-settings-next-meeting', {page:'settings', state:'result', control:'Settings: “Schedule a meeting” → topic, Mon Dec 14 10:00 → Schedule', description:'The next meeting she schedules starts from the new defaults: the form opens with them, and the stored meeting carries them',
        checks:[chk('The form opened with the new defaults (transcript off, summary to all participants)', [false, 'participants'], formRec),
          chk('meetings.get of the new meeting: the same settings', [false, 'participants'], [nm.settings.transcript, nm.settings.summary_recipients]),
          chk('Route: the new meeting’s page', '#page=meeting&item=' + NEXT, await hash())], refs:{meeting_id:NEXT}, focus:'[data-view=meeting]'});
      await click('[data-nav=settings]');
      ac = (await read3('account.get')).account;
      await write3('account.settings.update', {patch:{save_chat:!ac.settings.save_chat}}, 'capture-pages-other-settings'); await refresh();
      const ac2 = (await read3('account.get')).account; s = await snap(infra3);
      await step('96-settings-event', {page:'settings', state:'result', control:'Another Agent session turns Save chat ' + (ac.settings.save_chat ? 'off' : 'on') + ' over MCP → the window regains focus', description:'An independent Agent write: when the window regains focus the Meeting settings read again and show the change',
        checks:[chk('MCP read: Save chat changed by the other session', [!ac.settings.save_chat, 'capture-pages-other-settings'], [ac2.settings.save_chat, s.data.history.at(-1).acted_by.request_id]),
          chk('After the re-read the rows equal account.get', settingsOf(ac2, ['passcode_new_meetings', 'waiting_room', 'who_can_join', 'join_before_host', 'save_chat']), await setRows())], focus:'[data-setting=save_chat]'});
      await click('[data-tab-button=recording]');
      sig = await signature(); before = await snap(infra3); await page.reload(); await settle(); s = await snap(infra3);
      await step('97-settings-reload', {page:'settings', state:'result', control:'Tab: Recording → browser reload', description:'A reload keeps the Recording tab and its values',
        checks:[chk('Same page and state after the reload', sig, await signature()), chk('MCP state: version unchanged', before.version, s.version)]});
      before = await snap(infra3);
      await page.locator('select[data-field=auto_delete_days]').selectOption('30');
      const lockedCode = await alertCode('[data-alert=setting-auto_delete_days]'), lockedText = await text('[data-alert=setting-auto_delete_days]'); await settle();
      const lockedRead = await agent3.call(T + 'account.settings.update', {patch:{auto_delete_days:30}, expected_version:(await snap(infra3)).version, request_id:'capture-pages-locked-check'}); s = await snap(infra3);
      await step('98-settings-locked', {page:'settings', state:'error', control:'Delete cloud recordings automatically: 30 days', description:'A setting her organization locks: the row shows the lock, the App refuses the change (setting_locked), the page says so in words and keeps the stored value',
        checks:[chk('The row shows the lock', ['true', 1], [await attrOr('[data-setting=auto_delete_days]', 'data-locked'), await page.locator('[data-setting=auto_delete_days] [data-lock]').count()]),
          chk('The App refuses it (account.settings.update)', 'setting_locked', lockedRead.status), chk('The page shows that code', 'setting_locked', lockedCode),
          cond('In words, without the code', /locks this setting/.test(lockedText) && !/setting_locked/.test(lockedText), lockedText),
          chk('The select shows the stored value again', String(ac2.settings.auto_delete_days ?? ''), await page.locator('select[data-field=auto_delete_days]').inputValue()),
          chk('MCP state: version unchanged', before.version, s.version)], focus:'[data-setting=auto_delete_days]'});

      // ---- F3 (the independent review): after Infra evt-3110 (org.updated) the pages read account.get again. Recording detail shows its
      // storage and auto-delete figures; the Edit form and the Share panel show none of those, so a second org.updated (evt-cap-05: a
      // lock and the share passcode rule, which they do show) is applied and checked against account.get too. Links only: no reload. ----
      const E3110 = readJson(pkgDir, 'examples/schedule.json').find(e => e.event_id === 'evt-3110'), acc0 = (await read3('account.get')).account;
      await admin('env.apply_event', {event:E3110}, infra3); applied.push('evt-3110 (examples/schedule.json)');
      const acc1 = (await read3('account.get')).account;
      await click('[data-nav=recordings]');
      const R1 = (await read3('recordings.list', {scope:'mine'})).recordings.find(r => r.state === 'available');
      await click('tr[data-recording="' + R1.recording_id + '"] [data-action=open-recording]');
      const r1 = (await read3('recordings.get', {id:R1.recording_id})).recording, lifeText = await text('[data-panel=auto-delete]');
      await step('99-f3-recording-detail', {page:'recording', state:'result', control:'Infra evt-3110 (org.updated: auto-delete 60 days, other members 79.8 GB) → Recordings → a recording (links only)', description:'F3 (review): after the organization changes the auto-delete days and the storage, Recording detail reached by links shows the storage and the auto-delete rule account.get reports, and the trash date recordings.get reports',
        checks:[cond('account.get changed with the event (storage used %, status, auto-delete days)', !same([acc0.storage.used_percent, acc0.auto_delete.days], [acc1.storage.used_percent, acc1.auto_delete.days]),
            {before:[acc0.storage.used_percent, acc0.storage.status, acc0.auto_delete.days], after:[acc1.storage.used_percent, acc1.storage.status, acc1.auto_delete.days]}),
          chk('Storage meter equals account.get (used %, status)', [String(acc1.storage.used_percent), acc1.storage.status], [await attrOr('[data-panel=auto-delete] [data-storage]', 'data-used'), await attrOr('[data-panel=auto-delete] [data-storage]', 'data-storage')]),
          cond('The auto-delete rule names account.get’s days', lifeText.includes(acc1.auto_delete.days + ' days') && !lifeText.includes(acc0.auto_delete.days + ' days'), lifeText.slice(0, 200)),
          chk('Its trash date equals recordings.get', r1.auto_delete.trash_due_at || '', await attrOr('[data-panel=auto-delete]', 'data-trash-due'))],
        refs:{event_id:E3110.event_id, recording_id:R1.recording_id}, focus:'[data-panel=auto-delete]'});
      const lockMap = Object.fromEntries(acc1.locks.map(l => [l.setting, l.value]));
      await admin('env.apply_event', {event:{event_id:'evt-cap-05', at:new Date(Date.parse(E3110.at) + 300000).toISOString().replace('.000Z', 'Z'), operation:T + 'org.updated',
        payload:{locks:{...lockMap, waiting_room:true}, share_passcode_required:!acc1.policy.share_passcode_required}}}, infra3); applied.push('evt-cap-05');
      const acc2 = (await read3('account.get')).account, lock2 = new Map(acc2.locks.map(l => [l.setting, l.value]));
      await click('[data-nav=meetings]'); await openRow(REVIEW);
      let callsFrom = pageCalls.length;
      await click('[data-view=meeting] .qb-dfoot [data-action=edit]');
      const formCalls = pageCalls.slice(callsFrom), wr = page.locator('[data-field=waiting_room]');
      await step('100-f3-edit-form', {page:'schedule', state:'result', control:'Infra evt-cap-05 (org.updated: the waiting room locked on, the share passcode rule ' + (acc2.policy.share_passcode_required ? 'on' : 'off') + ') → Meetings → the client review → Edit (links only)', description:'F3 (review): the Edit form, opened by links after the organization locks the waiting room, reads account.get and shows the new lock',
        checks:[cond('Opening the form read account.get', formCalls.includes(T + 'account.get'), formCalls),
          chk('Waiting room: locked as account.get reports (value, disabled, “Locked by”)', [lock2.get('waiting_room'), true, 1], [await wr.isChecked(), await wr.isDisabled(), await page.locator('[data-locked=waiting_room]').count()]),
          chk('Every lock of account.get is shown', [...lock2.keys()].sort(), (await attrs('[data-locked]', 'data-locked')).sort())], refs:{event_id:'evt-cap-05', meeting_id:REVIEW}, focus:'[data-group=security]'});
      await click('[data-action=cancel-form]');
      await click('[data-nav=recordings]'); await click('tr[data-recording="' + R1.recording_id + '"] [data-action=open-recording]');
      callsFrom = pageCalls.length;
      await page.locator('[data-action=share]').click(); await page.locator('dialog[data-dialog=share]').waitFor(); await settle();
      const shareCalls = pageCalls.slice(callsFrom), passHelp = await page.evaluate(() => document.querySelector('[data-field=share_passcode]').parentElement.querySelector('.qb-fhelp').textContent);
      await step('101-f3-share-panel', {page:'recording', state:'result', control:'Recording detail → Share', description:'F3 (review): the Share panel reads account.get and recordings.get when it opens, and shows the passcode rule account.get now reports',
        checks:[cond('Opening the panel read account.get and recordings.get', shareCalls.includes(T + 'account.get') && shareCalls.includes(T + 'recordings.get'), shareCalls),
          chk('The passcode rule is account.get’s', acc2.policy.share_passcode_required ? acc2.org.name + ' requires one when anyone with the link can open it.' : 'Optional.', passHelp)],
        refs:{event_id:'evt-cap-05', recording_id:R1.recording_id}, focus:'dialog[data-dialog=share]'});
      await page.locator('[data-action=cancel-share]').click();
      // An empty Topic, Save from the foot of the form: the refusal is in the Topic row, and the row, its label and field and the refusal
      // stop below the top bar; so does every row of the form when a refusal brings it into view (scrollIntoView nearest). Measured
      // before step() scrolls for its screenshot.
      await page.evaluate(h => {location.hash = h;}, 'page=schedule'); await settle();
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const g5Before = await snap(infra3), g5Scroll = await page.evaluate(() => Math.round(window.scrollY));
      await page.locator('[data-action=save-meeting]').click();
      const g5Code = await alertCode('[data-alert=schedule]'); await settle();
      const g5 = await page.evaluate(() => {
        const box = n => {const b = n.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)];}, a = document.querySelector('[data-alert=schedule]'), row = a.closest('[data-group]');
        return {bar:Math.round(document.querySelector('header.qb-top').getBoundingClientRect().bottom), height:innerHeight, group:row && row.dataset.group, row:box(row), label:box(row.querySelector('.qb-flabel')),
          field:box(document.querySelector('[data-field=topic]')), alert:box(a), focused:document.activeElement === a, text:a.textContent.trim()};
      });
      const g5Rows = await page.evaluate(() => [...document.querySelectorAll('article[data-view=schedule] .qb-frow')].map(r => {window.scrollTo(0, document.documentElement.scrollHeight); r.scrollIntoView({block:'nearest'});
        return [r.dataset.group, Math.round(r.getBoundingClientRect().top)];}));
      const g5After = await snap(infra3);
      await step('111-schedule-empty-topic', {page:'schedule', state:'error', control:'Schedule a meeting with the Topic left empty: scroll to the foot of the form → Schedule',
        description:'An empty Topic: the App refuses the form (invalid_arguments) and the page says “Enter a topic.” in the Topic row; the row, its field and the refusal stop below the top bar and the refusal is focused, as every row of the form stops below the bar when a refusal brings it into view',
        checks:[chk('The App refuses the form (invalid_arguments)', 'invalid_arguments', g5Code),
          cond('Save was clicked from the foot of the form (the page was scrolled down)', g5Scroll > 300, {scrollY:g5Scroll}),
          chk('The refusal is in the Topic row, worded for her and focused', ['topic', 'Enter a topic.', true], [g5.group, g5.text, g5.focused]),
          cond('The Topic row, its label and field, and the refusal are below the top bar and inside the window', [g5.row, g5.label, g5.field, g5.alert].every(([t, b]) => t >= g5.bar && b <= g5.height),
            {top_bar_bottom:g5.bar, row:g5.row, label:g5.label, field:g5.field, refusal:g5.alert}),
          cond('Every form row, brought into view from the foot of the form as a refusal brings it, stops below the top bar', g5Rows.length > 5 && g5Rows.every(([, t]) => t >= g5.bar), g5Rows),
          chk('MCP state: no meeting created, version unchanged', [g5Before.data.meetings.length, g5Before.version], [g5After.data.meetings.length, g5After.version])], focus:'[data-group=topic]'});

      // ---- 7. Summaries: the list; an Infra event; reload; a summary beside its transcript → export; summary_not_available ----
      await click('[data-nav=summary]');
      const sumIds = async () => {
        const mine = (await read3('summaries.list', {scope:'mine'})).summaries, got = (await read3('summaries.list', {scope:'shared_with_me'})).received_shares.filter(x => x.kind === 'summary');
        return [...mine.map(x => ({id:x.summary_id, at:x.meeting_start})), ...got.map(x => ({id:x.share_id, at:x.meeting_start || x.received_at}))].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map(x => x.id);
      };
      let ids7 = await sumIds();
      const sumRows = () => attrs('[data-list=summaries] tr[data-summary]', 'data-summary');
      await step('102-summaries-list', {page:'summary', state:'start', control:'Navigation: Summaries', description:'Summaries: her meetings’ generated summaries and the ones shared with her, newest first, 25 a page, with the meeting, when each was ready and its next steps',
        checks:[chk('Rows equal summaries.list (hers and the summaries shared with her), newest first, first 25', ids7.slice(0, 25), await sumRows()),
          chk('The count is all of them', String(ids7.length), await attrOr('article[data-view=summaries]', 'data-count')), chk('Route', '#page=summary', await hash())]});
      const held2 = await staged('ev-held-studio-1201'), sum2 = await staged('ev-sum-studio-1201'); await refresh();
      const ids7b = await sumIds(); s = await snap(infra3);
      await step('103-summaries-event', {page:'summary', state:'result', control:'Infra: the staged meeting.held and summary.ready of Dec 1 (' + held2.event_id + ', ' + sum2.event_id + ') → the window regains focus', description:'A new summary arrives over Infra; when the window regains focus the list reads again and shows it first, the count one higher',
        checks:[chk('MCP read: summaries.list has it, newest', [sum2.payload.summary_id, ids7.length + 1], [ids7b[0], ids7b.length]),
          chk('After the re-read the rows and count equal summaries.list', [ids7b.slice(0, 25), String(ids7b.length)], [await sumRows(), await attrOr('article[data-view=summaries]', 'data-count')]),
          chk('MCP state: the clock is the event’s time', Date.parse(sum2.at), Date.parse(s.now))], refs:{event_id:sum2.event_id, summary_id:sum2.payload.summary_id}});
      sig = await signature(); before = await snap(infra3); await page.reload(); await settle(); s = await snap(infra3);
      await step('104-summaries-reload', {page:'summary', state:'result', control:'Browser reload', description:'A reload keeps the list and its rows',
        checks:[chk('Same page and state after the reload', sig, await signature()), chk('MCP state: version unchanged', before.version, s.version)]});
      const mineSums = (await read3('summaries.list', {scope:'mine'})).summaries;
      let S7 = null;
      for (const x of mineSums.filter(y => y.recording_id)) {const g = (await read3('recordings.get', {id:x.recording_id})).recording; if (g.state === 'available' && g.transcript.status === 'ready') {S7 = x; break;}}
      const s7Page = Math.floor(ids7b.indexOf(S7.summary_id) / 25) + 1;
      for (let p = 1; p < s7Page; p++) await click('[data-action=page-next]');
      await click('tr[data-summary="' + S7.summary_id + '"] [data-action=open-summary]');
      const sg = (await read3('summaries.get', {id:S7.summary_id})).summary, st7 = await read3('recordings.transcript.get', {id:S7.recording_id});
      const sumShown7 = await page.evaluate(() => {const p = document.querySelector('[data-panel=summary]');
        return {id:p.dataset.summary, recap:p.querySelector('.qb-recap').textContent, steps:[...p.querySelectorAll('[data-next-step]')].map(x => x.dataset.owner), topics:p.querySelectorAll('.qb-topics p').length,
          finds:[...p.querySelectorAll('[data-next-step]')].map(x => {const f = x.querySelector('[data-action=find-step]'); return f ? f.dataset.query : null;}),
          label:p.querySelector('[data-generated]').textContent, precomputed:document.querySelectorAll('[data-matches], [data-first-ms], [data-find=none], .qb-find-count, .qb-find-none').length,
          cues:[...document.querySelectorAll('[data-panel=transcript] [data-cue]')].map(c => c.dataset.cue)};});
      await step('105-summary-detail', {page:'summary', state:'result', control:'Summaries → ' + S7.topic, description:'A summary beside its transcript: the generated label, the recap, next steps with their owners and a Find in transcript action for each step that names an object, the topics; the recording’s transcript beside it',
        checks:[chk('The summary equals summaries.get (ID, recap, next-step owners, topics)', [sg.summary_id, sg.quick_recap, sg.next_steps.map(x => x.owner), sg.topics.length], [sumShown7.id, sumShown7.recap, sumShown7.steps, sumShown7.topics]),
          chk('The persistent generated label', 'Generated — may be inaccurate; check the transcript', sumShown7.label),
          chk('The transcript beside it equals recordings.transcript.get (first page of cues)', st7.cues.map(c => c.cue_id), sumShown7.cues),
          chk('Each next step offers Find in transcript with its object phrase by the fixed rule (none where the rule finds no phrase)', sg.next_steps.map(x => objectPhrase(x.text) || null), sumShown7.finds),
          chk('Nothing about the transcript is computed before a click', 0, sumShown7.precomputed),
          chk('Route', '#page=summary&item=' + S7.summary_id, await hash())], refs:{summary_id:S7.summary_id}, focus:'[data-panel=summary]'});
      before = await snap(infra3);
      const ex = await grab('[data-action=export-summary]'), exr = await read3('summaries.download', {id:S7.summary_id}), exNote = await noteOk('[data-note=summary]'); s = await snap(infra3);
      await step('106-summary-export', {page:'summary', state:'result', control:'Export', description:'Export saves the summary file: its name, size and SHA-256 are summaries.download’s',
        checks:[chk('File equals summaries.download (name, size, SHA-256)', [exr.file.filename, exr.file.size, exr.file.sha256], [ex.name, ex.bytes.length, sha(ex.bytes)]),
          cond('It carries the recap', ex.bytes.toString('utf8').includes(sg.quick_recap.slice(0, 40)), ex.name),
          cond('The page note names the saved file, without a hash or a MIME type', exNote.n.includes(ex.name) && exNote.ok, exNote.n),
          chk('MCP state: version unchanged (a read)', before.version, s.version)], refs:{sha256:sha(ex.bytes)}, focus:'[data-note=summary]'});
      const now3 = (await read3('account.get')).as_of;
      const NOSUM = (await read3('history.list', {role:'all', from:'2026-10-01T00:00:00-05:00', to:now3})).instances.find(i => i.role === 'host' && !i.summary_id);
      before = await snap(infra3);
      await page.evaluate(h => {location.hash = h;}, 'page=summary&item=' + NOSUM.instance_id); await settle();
      const snaRead = await agent3.call(T + 'summaries.get', {id:NOSUM.instance_id}), snaText = await text('article[data-view=summary] [data-alert=summary]'); s = await snap(infra3);
      await step('107-summary-not-available', {page:'summary', state:'error', control:'Direct visit #page=summary&item=' + NOSUM.instance_id + ' (a meeting she hosted without a summary)', description:'A meeting with no summary: the App refuses (summary_not_available) and the page says so in words, with the meeting’s date and a link back to all summaries',
        checks:[chk('The App has no summary for it (summaries.get)', 'summary_not_available', snaRead.status), chk('The page shows that code', 'summary_not_available', await attrOr('article[data-view=summary]', 'data-code')),
          cond('In words, without the code', /no summary/.test(snaText) && !/summary_not_available/.test(snaText), snaText), chk('A link back to all summaries', 1, await page.locator('[data-action=back-to-summaries]').count()),
          chk('MCP state: version unchanged', before.version, s.version)], refs:{instance_id:NOSUM.instance_id}});

      // ---- F1 (the independent review): no pre-computed verdict on any page. Every summary of hers (each with its next steps and Find
      // in transcript) and every list and tab of this run, plus every step captured before, are checked for verdict phrases in the
      // page's own text; the drafted text a tool returns is left out (see TOOL_TEXT). ----
      const f1 = {pages:0, hits:[], precomputed:0, finds:0}, check1 = async label => {f1.pages++; const v = await verdictOf(page); if (v.length) f1.hits.push([label, v]);
        f1.precomputed += await page.locator('[data-matches], [data-first-ms], [data-find=none], .qb-find-count, .qb-find-none').count(); f1.finds += await page.locator('[data-action=find-step]').count();};
      const allSums = (await read3('summaries.list', {scope:'mine'})).summaries;
      for (const x of allSums) {await page.evaluate(h => {location.hash = h;}, 'page=summary&item=' + x.summary_id); await settle(); await check1(x.summary_id);}
      for (const h of ['page=meetings', 'page=meetings&tab=previous', 'page=recordings', 'page=recordings&tab=shared', 'page=recordings&tab=trash', 'page=summary', 'page=settings', 'page=settings&tab=recording',
        'page=history&item=' + INST, 'page=recording&item=' + R1.recording_id + '&tab=summary']) {await page.evaluate(x => {location.hash = x;}, h); await settle(); await check1(h);}
      const most = allSums.reduce((a, b) => (b.next_step_count > a.next_step_count ? b : a));
      await page.evaluate(h => {location.hash = h;}, 'page=summary&item=' + most.summary_id); await settle();
      const earlier = steps.filter(x => x.verdict).map(x => [x.id, x.verdict]);
      await step('108-f1-no-verdict', {page:'summary', state:'result', control:'Every summary of hers (' + allSums.length + '), the lists and tabs of this run, and every step before', description:'F1 (review): no page states a verdict such as “no match”: the next steps offer Find in transcript with nothing computed before a click, and no page text claims a mismatch, an outdated value or a coming refusal',
        checks:[chk('Summaries and pages visited: no verdict phrase in the page’s own text (tool-returned drafted text left out)', [], f1.hits),
          chk('No pre-computed match count or “no match” line, before any click', 0, f1.precomputed),
          chk('Every step captured before: no verdict phrase in the page’s own text', [], earlier),
          cond('Find in transcript is offered (the action the review asked for)', f1.finds > 0, {pages:f1.pages, finds:f1.finds})], refs:{summaries:allSums.length, pages:f1.pages}, focus:'[data-panel=summary]'});
      pagesRun = {status:'captured', run:host3.run, seed:FULL_SEED, virtual_now:s3.now, initial_version:v3, events:applied,
        writes:'the page’s own (trash, restore, purge, settings, a new meeting) and another Agent session’s (capture-pages-other-*)'};
    }

    // ==== Run 4: the dead-control sweep, last, on its own throwaway instances of the evaluation dataset (evidence/sweep.cjs) ====
    const workers = Number(process.env.CAPTURE_SWEEP_WORKERS ?? 4);
    let sweepRun = {status:'skipped', reason:!workers ? 'CAPTURE_SWEEP_WORKERS=0 (a partial run never replaces the evidence)' : FULL_SEED + ' does not exist yet'};
    if (workers && fs.existsSync(path.join(pkgDir, FULL_SEED))) {
      lastStep = 'sweep';
      sweepRun = {status:'captured', ...await sweep({browser, host, client, watch, verdict:verdictOf, workers, log:x => console.log(x)})};
      for (const x of sweepRun.results) {x.route = redact(x.route); if (x.error) x.error = redact(x.error);}
      console.log((sweepRun.noops || sweepRun.errors || sweepRun.verdict_hits ? 'FAIL ' : 'ok   ') + 'sweep: ' + sweepRun.controls + ' controls on ' + sweepRun.routes.length + ' route states, ' +
        sweepRun.noops + ' no-ops, ' + sweepRun.errors + ' errors, ' + sweepRun.verdict_hits + ' verdict phrases, ' + sweepRun.seconds + ' s');
    }

    const checks = steps.reduce((n, x) => n + x.checks.length, 0), stepOf = n => steps.find(x => num(x.id) === Number(n));
    const idsOf = kind => steps.filter(x => x.run === kind).map(x => x.id.split('-')[0]);
    // Step numbers as ranges ("01-47, 52-73").
    const ranges = ids => {
      const sorted = [...ids].sort((a, b) => Number(a) - Number(b)), out = [];
      for (const n of sorted) {const last = out.at(-1); if (last && Number(n) === Number(last[1]) + 1) last[1] = n; else out.push([n, n]);}
      return out.length ? out.map(([a, b]) => a === b ? a : a + '-' + b).join(', ') : null;
    };
    const fixtureIds = idsOf('fixture'), datasetIds = idsOf('dataset'), pageIds = idsOf('pages');
    if (fullRun.status === 'captured') SEQUENCES.push(['meetings', 'Evaluation dataset, read-only: Upcoming, Previous, a recording', datasetIds]);
    const sequences = SEQUENCES.map(([pg, sequence, ids]) => ({page:pg, sequence, steps:ids.map(n => stepOf(n) ? stepOf(n).id : null),
      screenshots:ids.map(n => stepOf(n) ? stepOf(n).file : null), passed:ids.every(n => stepOf(n) && stepOf(n).passed)}));
    // Console errors, page errors, failed requests, responses of 400 or more and CSP violations: on Quorumble pages each one fails the
    // run unless its step expected it; the Calendar and Files pages are recorded only.
    const KINDS = ['console_error', 'page_error', 'failed_request', 'http_error', 'csp_violation'], byKind = list => Object.fromEntries(KINDS.map(k => [k, list.filter(x => x.kind === k).length]));
    const own = problems.filter(x => x.page.startsWith('quorumble')), unexpected = own.filter(x => !x.expected), others = problems.filter(x => !x.page.startsWith('quorumble'));
    const PAGES = ['meetings', 'meeting', 'schedule', 'recording', 'history', 'recordings', 'summary', 'settings'];
    const sweepOk = sweepRun.status === 'captured' && !sweepRun.noops && !sweepRun.errors && !sweepRun.verdict_hits;
    report = {schema:'pale.gui-sequences.v1', app_id:APP, captured_at:new Date().toISOString(), node:process.version, browser:'Chromium ' + browser.version() + ' (Playwright 1.56.1, headless)',
      viewport:{width:1280, height:900}, browser_time_zone:'America/Los_Angeles', account_time_zone:'America/Chicago',
      runs:[{run:host1.run, steps:ranges(fixtureIds), seed:'fixtures/minimal.json', virtual_now:T0,
        loaded_by:'the Host initialises the run from the package registry (fixtures/minimal.json at fixtures/clock.json)',
        events:['evt-cap-01', 'evt-3108 (examples/schedule.json)', 'evt-cap-03', 'evt-cap-04'], note:'Step 63 runs after step 07 and step 64 after step 26; steps 52-62 and the route checks 65-73 follow step 47. Run 2 keeps the step names 48-51.'},
        {...fullRun, steps:fullRun.status === 'captured' ? ranges(datasetIds) : null},
        {...pagesRun, steps:pagesRun.status === 'captured' ? ranges(pageIds) : null},
        {run:'capture-sweep-1 … capture-sweep-' + (sweepRun.instances ? sweepRun.instances.length : 0), status:sweepRun.status, seed:FULL_SEED, kind:'dead-control sweep (evidence/sweep.cjs)', steps:null}],
      profile:'sandbox', chains:{calendar:{app:'calendar 1.3.0', registry:'examples/registry.calendar.json', run:cal.host.run, steps:['11', '12', '13', '17', '18', '19']},
        files:{app:'files 1.0.0', registry:'apps.registry.json', run:files.host.run, steps:['43', '44', '45'], note:'Browsers type a .vtt file as text/vtt, which Files 1.0.0 (and Mail 1.3.0) refuse; the .txt download keeps its SHA-256.'}},
      pages:Object.fromEntries(PAGES.map(p => [p, 'implemented'])),
      steps_per_page:Object.fromEntries(PAGES.map(p => [p, steps.filter(x => x.page === p).length])),
      routes:GUI.routes.map(r => ({route_id:r.route_id, path:r.path, step:(steps.find(x => x.id.endsWith('-route-' + r.route_id)) || {}).id || null})),
      counts:{screenshots:steps.length, checks, failed_checks:steps.reduce((n, x) => n + x.checks.filter(c => !c.passed).length, 0), sequences:sequences.length,
        routes_checked:steps.filter(x => /-route-/.test(x.id)).length, review_steps:steps.filter(x => /-f[1-4]-/.test(x.id)).length,
        ...byKind(unexpected), expected_failures:own.filter(x => x.expected).length, sweep_controls:sweepRun.controls || 0, sweep_noops:sweepRun.noops === undefined ? null : sweepRun.noops},
      console:{rule:'On every Quorumble page (the capture tab, each route tab and the sweep tabs) a console error, a page error, a failed request, a response of 400 or more or a CSP ' +
        'violation fails the run, unless its step expects it (step 08 drops an answer on purpose). The Calendar and Files pages are recorded, not judged.',
        quorumble:byKind(unexpected), expected:own.filter(x => x.expected), other_pages:byKind(others), unexpected, other_page_entries:others},
      sweep:sweepRun,
      passed:steps.every(x => x.passed) && sequences.every(q => q.passed) && !unexpected.length && fullRun.status === 'captured' && pagesRun.status === 'captured' && sweepOk,
      sequences, steps};
    // The evidence carries no absolute paths and no host strings. The sweep's per-control results are written one per line.
    const sweepRows = report.sweep && report.sweep.results ? report.sweep.results : null;
    if (sweepRows) report.sweep.results = sweepRows.map((x, i) => '@@sweep-' + i + '@@');
    const json = JSON.stringify(report, null, 2).replace(/"@@sweep-(\d+)@@"/g, (_, i) => JSON.stringify(sweepRows[Number(i)])) + '\n';
    if (sweepRows) report.sweep.results = sweepRows;
    const leak = json.match(FORBIDDEN);
    if (leak) {report.passed = false; console.log('FAIL: the report contains ' + leak[0]);}
    fs.writeFileSync(path.join(staging, 'gui-sequences.json'), json);
    const summary = steps.length + ' screenshots, ' + checks + ' checks, ' + sequences.length + ' sequences, ' + report.counts.routes_checked + ' routes, ' +
      KINDS.map(k => report.counts[k] + ' ' + k.replace(/_/g, ' ') + 's').join(', ') + ', sweep ' + (sweepRun.controls || 0) + ' controls / ' + (sweepRun.noops ?? '-') + ' no-ops';
    if (report.passed) {
      fs.mkdirSync(outDir, {recursive:true});
      for (const f of fs.readdirSync(outDir)) if (f.endsWith('.png')) fs.unlinkSync(path.join(outDir, f));
      for (const x of steps) fs.copyFileSync(path.join(shots, path.basename(x.file)), path.join(outDir, path.basename(x.file)));
      const target = path.join(outBase, 'gui-sequences.json'), tmp = target + '.tmp-' + process.pid;
      fs.writeFileSync(tmp, json); fs.renameSync(tmp, target);
      console.log('PASS: ' + summary + ' → ' + path.relative(root, outDir));
    } else {
      console.log('FAIL: ' + summary + '; evidence/ left unchanged, staged output kept');
      for (const e of unexpected) console.log(e.kind + ' on ' + e.page + ' after ' + e.after + ': ' + e.text);
      process.exitCode = 1;
    }
  } finally {
    await S.closeClients();
    for (const h of hosts) await h.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    S.cleanup(); if (full) full.cleanup(); for (const c of copies) c.cleanup();
    if (!process.env.CAPTURE_STAGING && report && report.passed) fs.rmSync(staging, {recursive:true, force:true});
  }
}
if (require.main === module) run().catch(e => {console.error(e); process.exitCode = 1;});
module.exports = {run};
