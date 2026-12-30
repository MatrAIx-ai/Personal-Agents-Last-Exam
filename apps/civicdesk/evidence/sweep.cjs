#!/usr/bin/env node
'use strict';
// A systematic pass over the whole product, in the shape of the implementation re-review of 2026-12-28, on a fresh sandbox run
// of the delivered fixture in a real Chrome: every page the links reach at 1280 and 390 px (no error, no failed request, no raw
// value, no sideways scroll); every control of the list pages (each filter box against the count it shows, sort, pager, chips,
// the date filter with good, partial and impossible dates); every exit from the comment form with text typed; Back from a list
// to the place it was left; the connection cut and an answer lost on Save, Submit, Download and a page open; the keyboard alone;
// long words at phone width; links to page sections; a second click right after the page changed; drafts and comments of one
// clock time; searches of several words. Writes evidence/sweep-report.json and evidence/sweep-report.md. Reproduce with:
//   node apps/civicdesk/evidence/sweep.cjs            (CHROME_PATH=/path/to/chrome to override detection)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const root = path.resolve(__dirname, '../../..'), appDir = path.resolve(__dirname, '..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {Browser, sleep} = require('./browser.cjs');
const APP = 'civicdesk', T = APP + '.';
const TEXT = 'I am writing as a physical therapist who treats people with asthma and COPD. Please keep the third-party detection program: the largest leaks are the ones that reach the people I treat, and a verification step before enforcement answers the concern about false positives better than removing the program.';
const LONG_URL = 'https://www.example-agency.example/dockets/rulemaking/2025/oil-and-gas/super-emitter-program/analysis-of-third-party-notifications-and-verification-steps-final.html';
const checks = [], sections = new Map();
function check(section, label, passed, detail) {
  checks.push({section, label, passed:!!passed, ...(detail === undefined ? {} : {detail})});
  sections.set(section, (sections.get(section) || 0) + 1);
  console.log((passed ? 'ok   ' : 'FAIL ') + section + ': ' + label + (passed ? '' : '   ' + JSON.stringify(detail ?? null).slice(0, 400)));
}
const num = s => Number(String(s || '').replace(/[^\d]/g, '')) || 0;
const RAW = /\b(undefined|NaN|\[object Object\]|stale_version|invalid_[a-z_]+|period_closed|acknowledgment_required|possible_duplicate|too_short|too_long|name_required|organization_required)\b|\d(Your|Comments|Docket)\b|email[\s\u00a0]*protected/i;

async function run() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-sweep-state-')), downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-sweep-dl-'));
  let browser, host, infra;
  try {
    browser = await Browser.launch({downloads});
    host = await start({app:APP, registry:path.join(appDir, 'registry.json'), run:'sweep-sandbox', stateDir, profile:'sandbox'});
    infra = new Client(APP, 'infra', host.run, stateDir, 'sweep-inspector', {registry:path.join(appDir, 'registry.json')}); await infra.initialize();
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot.data;
    const agent = host.client;   // the same account and policy the pages use
    const agentCall = async (name, args) => agent.call(T + name, {...args, expected_version:(await agent.call(T + 'comments.list_mine', {})).version, request_id:'sweep-' + Math.random().toString(36).slice(2)});
    const page = await browser.page(); await page.goto(host.accessUrl);
    const open = (await agent.call(T + 'dockets.search', {status:'all'})).dockets.filter(d => d.status !== 'closed' && !d.my_comment_ids.length && !d.my_draft_id).map(d => d.id);   // open (or extended) dockets the member has nothing on yet
    if (open.length < 7) throw new Error('the sweep needs seven open dockets the member has nothing on; found ' + open.length);
    const mine = (await agent.call(T + 'comments.list_mine', {})).comments;
    const [D1, D2, D3, D4, D5] = open;
    const errorsSince = (() => {let e = 0, f = 0; return () => {const out = {errors:page.log.errors.slice(e), failed:page.log.failed.slice(f).filter(x => !/\/session$/.test(x.url || ''))}; e = page.log.errors.length; f = page.log.failed.length; return out;};})();
    errorsSince();

    // 1. Every page the links reach, at both widths.
    const crawl = async width => {
      await page.viewport(width, width === 390 ? 844 : 900);
      const seen = new Set(['/']), queue = ['/'], visited = [], raw = [], notFound = [], wide = [], problems = [];
      while (queue.length && visited.length < 400) {
        const p = queue.shift(); await page.goto(host.url + p);
        const info = await page.eval("({page:document.body.dataset.page, width:document.documentElement.scrollWidth, text:document.querySelector('main')?.innerText||'', links:[...document.querySelectorAll('a[href^=\"/\"]')].map(a=>a.getAttribute('href').replace(/#.*$/,''))})");
        visited.push(p);
        if (info.page === 'not-found' && !/NOPE|zzz/.test(p)) notFound.push(p);
        if (info.width > width) wide.push({p, width:info.width});
        const m = info.text.match(RAW); if (m) raw.push({p, match:m[0]});
        const e = errorsSince(); if (e.errors.length || e.failed.length) problems.push({p, ...e});
        for (const h of info.links) if (h && !seen.has(h) && !/[?&]page=([4-9]|\d\d)/.test(h)) {seen.add(h); queue.push(h);}
      }
      check('pages@' + width, visited.length + ' pages reached from the home page by links, none "not found"', notFound.length === 0, notFound);
      check('pages@' + width, 'no console error and no failed request on any page', problems.length === 0, problems.slice(0, 5));
      check('pages@' + width, 'every page fits ' + width + ' px with no sideways scroll', wide.length === 0, wide.slice(0, 8));
      check('pages@' + width, 'no raw code, placeholder, hidden e-mail address or run-together number on any page', raw.length === 0, raw.slice(0, 8));
      return visited;
    };
    const visited = await crawl(1280);
    await crawl(390);
    await page.viewport(1280, 900);

    // 2. The list pages: every filter box against the count it shows, sort, pager, chips, the date filter.
    // "Showing 1–10 of 23 dockets", "4 documents in docket …" or "No … match"; any other shape is NaN, so a check fails instead of passing on a misread.
    const summaryTotal = async () => {const t = (await page.text('p.results-summary span')).trim(); if (/^No /.test(t)) return 0; const of = t.match(/\bof ([\d,]+)/); if (of) return num(of[1]); const lead = t.match(/^([\d,]+) /); return lead ? num(lead[1]) : NaN;};
    // A box's number is the .n span of a filter item, or the "(n)" that ends the label of the open-only box; any other shape is NaN, so a misread fails a check.
    const facets = async () => page.eval("[...document.querySelectorAll('.facet input[type=checkbox]')].map(i=>{const n=i.parentNode.querySelector('.n');const m=n?n.textContent:((i.parentNode.querySelector('label')||{}).textContent||'').match(/\\((\\d[\\d,]*)\\)\\s*$/)?.[1];return {id:i.id,count:m==null?NaN:Number(String(m).replace(/[^\\d]/g,''))};})");
    for (const [route, what] of [['/search', 'docket'], ['/search/document', 'document'], ['/comments', 'item']]) {
      await page.goto(host.url + route); const boxes = (await facets()).filter(b => b.id);
      const wrong = [];
      for (const b of boxes.slice(0, 12)) {
        await page.goto(host.url + route); await page.click('#' + b.id); await page.ready();
        const total = await summaryTotal(), url = await page.url();
        if (total !== b.count || !/[?&](status|agency|type|format)=/.test(url)) wrong.push({box:b.id, shown:b.count, results:total, url});
      }
      check('lists', route + ': each of ' + Math.min(boxes.length, 12) + ' filter boxes shows the number of ' + what + 's it lists', wrong.length === 0, wrong);
    }
    await page.goto(host.url + '/comments?docket=' + mine[0].docket_id); const scoped = await facets();
    const scopedTotal = scoped.reduce((s, b) => s + b.count, 0), scopedShown = await summaryTotal();
    check('lists', 'My Comments with a docket filter: the status counts add up to the entries listed', scopedTotal === scopedShown, {counts:scoped, listed:scopedShown});
    await page.goto(host.url + '/search'); const sorts = await page.eval("[...document.querySelectorAll('#sort option')].map(o=>o.value)");
    const sortBad = []; for (const v of sorts) {await page.select('#sort', v); if (!(await page.url()).includes('sort=' + v) && v !== sorts[0]) sortBad.push(v);}
    check('lists', 'the sort control changes the address for each of its ' + sorts.length + ' options', sortBad.length === 0, sortBad);
    await page.goto(host.url + '/search'); await page.click('Next ›'); await page.ready();
    check('lists', 'the pager opens page 2 with results on it', (await page.url()).includes('page=2') && (await page.count('.result')) > 0, await page.url());
    await page.goto(host.url + '/search?status=open,closed'); await page.click('.chip a[aria-label="Remove Open for comment"]'); await page.ready();
    check('lists', 'removing one filter chip keeps the other filter', (await page.url()) === '/search?status=closed', await page.url());
    // The date filter: a complete date applies; a part of a date or an impossible year is said at the field and changes nothing.
    await page.goto(host.url + '/search'); await page.eval("document.querySelector('#closes-after').focus()"); await page.keys(['1', '2', '1', '5', '2', '0', '2', '6']); await page.click('#apply-dates'); await page.ready();
    check('lists', 'a complete date in "closes on or after" is applied', (await page.url()).includes('after=2026-12-15'), await page.url());
    await page.goto(host.url + '/search?status=open'); await page.eval("document.querySelector('#closes-before').focus()"); await page.keys(['1', '2']); await page.click('#apply-dates'); await sleep(200);
    const partial = {msg:await page.text('[data-date-error]'), hidden:await page.eval("document.querySelector('[data-date-error]').hidden"), url:await page.url(), results:await page.count('.result')};
    check('lists', 'a date typed only in part is refused at the field; the filter and the results stay', !partial.hidden && /not a complete date/.test(partial.msg) && partial.url === '/search?status=open' && partial.results > 0, partial);
    await page.goto(host.url + '/search?status=open'); await page.eval("document.querySelector('#closes-before').focus()"); await page.keys(['1', '2', '3', '1', '1', '2', '3', '4', '5']); await page.click('#apply-dates'); await sleep(200);
    const fiveDigits = {msg:await page.text('[data-date-error]'), hidden:await page.eval("document.querySelector('[data-date-error]').hidden"), value:await page.eval("document.querySelector('#closes-before').value"), url:await page.url()};
    check('lists', 'a year of five digits is refused at the field; the filter stays', !fiveDigits.hidden && fiveDigits.url === '/search?status=open', fiveDigits);
    await page.goto(host.url + '/search'); await page.eval("document.querySelector('#closes-after').focus()"); await page.keys(['1', '2', '1', '5', '2', '0', '2', '6']); await page.click('#facet-status-open'); await page.ready();
    check('lists', 'a date typed before a filter box is ticked travels along with the filter', /after=2026-12-15/.test(await page.url()) && /status=open/.test(await page.url()), await page.url());

    // 3. The comment form keeps the typed text on every way out and back.
    const typeOn = async docket => {await page.goto(host.url + '/commenton/' + docket); await page.type('[data-field="text"]', TEXT); await page.click('[data-kind="anonymous"]');};
    const kept = async () => ({text:await page.eval("document.querySelector('[data-field=\"text\"]')?.value"), notice:await page.has('[data-kept]'), anonymous:await page.eval("document.querySelector('[data-kind=\"anonymous\"]')?.getAttribute('aria-pressed')")});
    const exits = [['the logo', '.brand'], ['"My Comments" in the header', '.header-nav a'], ['the docket title in the band', '.commenting-band .title-link'], ['a footer link', '.footer-links a[href="/guidance"]'], ['"Help" in the footer strip', '.footer-strip > .container > a']];
    for (const [what, sel] of exits) {
      await typeOn(D1); await page.click(sel); await page.ready(); await page.back();
      const k = await kept(); check('form', 'text typed into the form is there again after leaving by ' + what + ' and coming Back', k.text === TEXT && k.notice && k.anonymous === 'true', k);
    }
    await typeOn(D1); await page.reload(); let k = await kept(); check('form', 'text typed into the form is there again after Reload', k.text === TEXT && k.notice, k);
    await typeOn(D1); await page.goto(host.url + '/'); await page.goto(host.url + '/commenton/' + D1); k = await kept(); check('form', 'text typed into the form is there again when the form is opened anew', k.text === TEXT && k.notice, k);
    await page.click('[data-discard]'); await page.ready(); k = await kept(); check('form', '"discard it" clears the kept text', k.text === '' && !k.notice, k);
    let data = await snapshot(); check('form', 'none of this saved a draft', !data.drafts.some(r => r.docket_id === D1), data.drafts.map(r => r.docket_id));

    // 4. The keyboard: focus stays where the work is.
    await page.goto(host.url + '/search'); await page.click('#facet-status-open'); await page.ready();
    check('keyboard', 'after a filter box is ticked the focus is on that box again', (await page.eval('document.activeElement.id')) === 'facet-status-open', await page.eval('document.activeElement.id + " " + document.activeElement.className'));
    await page.keys(['Tab']); check('keyboard', 'Tab then moves on inside the refine column, not to the top of the page', await page.eval("!!document.activeElement.closest('.refine')"), await page.eval('document.activeElement.outerHTML.slice(0,120)'));
    await typeOn(D1); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice')");
    check('keyboard', 'after Save Draft the focus is on the answer under the form', await page.eval("!!document.activeElement.closest('[data-feedback]')"), await page.eval('document.activeElement.outerHTML.slice(0,120)'));
    await page.click('[data-action="review"]'); await page.ready(); await page.waitFor("document.querySelector('[data-review]')");
    check('keyboard', 'after Review Comment the focus is on the heading of the review page', (await page.eval('document.activeElement.textContent.trim()')) === 'Review Your Comment', await page.eval('document.activeElement.outerHTML.slice(0,120)'));
    await page.goto(host.url + '/search?status=open'); await page.click('.result .result-title a'); await page.ready();
    check('keyboard', 'after following a link the focus is on the new page\'s heading', await page.eval("document.activeElement === document.querySelector('main h1')"), await page.eval('document.activeElement.outerHTML.slice(0,120)'));

    // 5. Back returns to the place a list was left; "Back to …" links keep the filters and the page.
    await page.goto(host.url + '/search?status=closed&page=2'); const hasPage2 = (await page.count('.result')) > 0;
    const listUrl = hasPage2 ? '/search?status=closed&page=2' : '/search?status=closed'; if (!hasPage2) await page.goto(host.url + listUrl);
    const lastAt = await page.locate('.result:last-of-type .result-title a'); await sleep(100); const y0 = await page.eval('window.scrollY');   // the last card, scrolled into view: the list is left far down
    const last = await page.eval("[...document.querySelectorAll('.result .result-title a')].pop()?.getAttribute('href')"); await page.clickAt(lastAt.x, lastAt.y); await page.ready();
    const backHref = await page.eval("document.querySelector('.back-link')?.getAttribute('href')");
    check('back', '"Back to Search" on the docket page keeps the filter and the page', backHref === listUrl, {backHref, listUrl, docket:last});
    await page.back(); const y1 = await page.eval('window.scrollY');
    check('back', 'the browser\'s Back returns to the place the list was scrolled to (far down, where the last card was)', y0 > 400 && Math.abs(y1 - y0) <= 40 && (await page.url()) === listUrl, {left:y0, returned:y1, url:await page.url()});
    await page.goto(host.url + '/comments?status=posted'); await page.click('.result .result-title a'); await page.ready();
    check('back', '"Back to My Comments" keeps the status filter', (await page.eval("document.querySelector('.back-link')?.getAttribute('href')")) === '/comments?status=posted', await page.eval("document.querySelector('.back-link')?.getAttribute('href')"));

    // 6. Links to a section of the guidance page land on the section, at phone width too.
    await page.viewport(390, 844);
    const tops = {}; for (const id of ['rules', 'checklist', 'privacy']) {await page.goto(host.url + '/guidance#' + id); tops[id] = {top:Math.round((await page.rect('#' + id)).top), atEnd:await page.eval('window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2')};}
    check('anchors', 'a direct link to each section of the guidance page lands with its heading in view near the top (390 px); the last section as high as the page allows', Object.values(tops).every(t => t.top >= 0 && (t.top <= 120 || t.atEnd)), tops);
    await page.goto(host.url + '/'); await page.click('.footer-strip a[href="/guidance#rules"]'); await page.ready(); const t2 = Math.round((await page.rect('#rules')).top);
    check('anchors', 'a footer link to "Portal rules" followed in the page lands on the heading', t2 >= 0 && t2 <= 120, t2);
    // 7. Long words at phone width.
    const longDraft = await agentCall('comments.draft', {docket_id:D2, text:TEXT + ' See ' + LONG_URL, submitter:{kind:'anonymous', name:null, organization:null}});
    await page.goto(host.url + '/commenton/' + D2 + '/review?draft=' + longDraft.id); await page.waitFor("document.querySelector('[data-review]')");
    check('phone', 'the review page with a web address of ' + LONG_URL.length + ' characters fits 390 px', (await page.eval('document.documentElement.scrollWidth')) <= 390, await page.eval('document.documentElement.scrollWidth'));
    await page.goto(host.url + '/search?q=' + 'a'.repeat(130)); check('phone', 'a search chip with a word of 130 characters fits 390 px', (await page.eval('document.documentElement.scrollWidth')) <= 390, await page.eval('document.documentElement.scrollWidth'));
    await page.goto(host.url + '/comments?q=' + 'b'.repeat(130)); check('phone', 'the same on My Comments', (await page.eval('document.documentElement.scrollWidth')) <= 390, await page.eval('document.documentElement.scrollWidth'));
    await page.viewport(1280, 900);

    // 8. A second click right after the page changed does nothing; a later click does.
    await typeOn(D3); const at = await page.locate('[data-action="review"]'); await page.clickAt(at.x, at.y); await page.ready(); await page.waitFor("document.querySelector('[data-review]')");
    await sleep(350); await page.clickAt(at.x, at.y); await sleep(150);
    const under = await page.eval("document.elementFromPoint(" + at.x + "," + at.y + ")?.outerHTML.slice(0,80)");
    check('clicks', 'a second click 350 ms after the review page opened does not tick the acknowledgment or press a button', (await page.eval("document.querySelector('#acknowledged').checked")) === false && (await page.url()).includes('/review'), {under, url:await page.url()});
    await page.goto(host.url + '/search?status=open,closed&agency=EPA'); const x1 = await page.locate('.chip a[aria-label="Remove Open for comment"]'); await page.clickAt(x1.x, x1.y); await page.ready(); await sleep(300); await page.clickAt(x1.x, x1.y); await sleep(200);
    check('clicks', 'a second click 300 ms after a filter chip was removed does not remove the next chip', (await page.url()) === '/search?status=closed&agency=EPA', await page.url());
    await sleep(900); const x2 = await page.locate('.chip a'); if (x2) {await page.clickAt(x2.x, x2.y); await page.ready();}
    check('clicks', 'a click 900 ms later removes the next chip as asked', !/closed/.test(await page.url()) || !/agency=EPA/.test(await page.url()), await page.url());

    // 9. The connection cut, and an answer lost on the way.
    await page.goto(host.url + '/docket/' + D1 + '/document'); await page.offline(true); await page.click('.result .btn-outline'); await sleep(400);
    const dl = await page.text('.inline-alert'); check('connection', 'Download with the connection cut says so next to the button', /could not be reached/.test(dl), dl);
    await page.click('Docket Details'); await page.ready();
    const unreachable = {error:await page.eval("document.querySelector('[data-error]')?.dataset.error"), h1:await page.text('main h1')};
    check('connection', 'opening a page with the connection cut says the portal could not be reached, not "not found"', unreachable.error === 'network' && /could not be reached/.test(unreachable.h1), unreachable);
    await page.offline(false); await page.click('try again'); await sleep(300); await page.waitFor("document.readyState==='complete'"); await page.ready();
    check('connection', '"try again" after the connection is back opens the docket page', (await page.eval('document.body.dataset.page')) === 'docket', await page.eval('document.body.dataset.page'));
    // D1 already carries the draft of the keyboard section; a save with the connection cut must leave the drafts exactly as they were.
    const draftsOn = (data, id) => data.drafts.filter(r => r.docket_id === id);
    await typeOn(D1); await page.type('[data-field="text"]', TEXT + ' Offline.'); const beforeOff = JSON.stringify(draftsOn(await snapshot(), D1));
    await page.offline(true); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] [role=alert]')");
    const saveOff = {title:await page.text('[data-feedback] h3'), text:await page.text('[data-feedback] p'), kept:await page.eval("document.querySelector('[data-field=\"text\"]').value")};
    data = await snapshot();
    check('connection', 'Save Draft with the connection cut: "Connection lost", the text stays, the drafts are as they were', saveOff.title === 'Connection lost' && /still here/.test(saveOff.text) && saveOff.kept === TEXT + ' Offline.' && JSON.stringify(draftsOn(data, D1)) === beforeOff, saveOff);
    await page.offline(false); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice.ok')"); data = await snapshot();
    check('connection', 'Save Draft again with the connection back saves the text once, into the one draft', draftsOn(data, D1).length === 1 && draftsOn(data, D1)[0].text === TEXT + ' Offline.', draftsOn(data, D1).map(r => r.draft_id + ' ' + r.text.slice(-12)));
    // The answer lost on the way: the server saves; the page never hears back, reads the portal and reports the truth.
    const dropsBefore = page.dropped();
    const clearFeedback = () => page.eval("document.querySelector('[data-feedback]').replaceChildren()");   // so the wait below sees this save's answer, not the last one's
    await page.type('[data-field="text"]', TEXT + ' Second thought.'); await clearFeedback(); await page.dropNextAnswer(); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice')"); await page.stopDropping();
    const lostSave = {title:await page.text('[data-feedback] h3'), text:await page.text('[data-feedback] p'), dropped:page.dropped() - dropsBefore}; data = await snapshot();
    check('connection', 'Save Draft whose answer was lost reports "Draft saved" with the loss named, and the draft holds the new text once', lostSave.dropped === 1 && lostSave.title === 'Draft saved' && /lost on the way/.test(lostSave.text) && draftsOn(data, D1).length === 1 && draftsOn(data, D1)[0].text === TEXT + ' Second thought.', lostSave);
    await page.type('[data-field="text"]', TEXT + ' Third thought.'); await clearFeedback(); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice')");
    const afterLost = {title:await page.text('[data-feedback] h3'), text:await page.text('[data-feedback] p')}; data = await snapshot();
    check('connection', 'the next save after a lost answer is a plain save, not "changed elsewhere"', afterLost.title === 'Draft saved' && data.drafts.find(r => r.docket_id === D1).text === TEXT + ' Third thought.', afterLost);
    await page.click('[data-action="review"]'); await page.ready(); await page.waitFor("document.querySelector('[data-review]')"); await page.click('#acknowledged');
    const dropsBeforeSubmit = page.dropped();
    await page.dropNextAnswer(); await page.click('[data-action="submit"]'); await page.ready(); await page.stopDropping(); await sleep(200);
    data = await snapshot(); const sent = data.comments.filter(c => c.docket_id === D1);
    check('connection', 'Submit Comment whose answer was lost shows the receipt of the comment that went in; exactly one comment', page.dropped() - dropsBeforeSubmit === 1 && /^\/comment\//.test(await page.url()) && (await page.has('[data-submitted]')) && sent.length === 1, {dropped:page.dropped() - dropsBeforeSubmit, url:await page.url(), comments:sent.map(c => c.comment_id)});
    await typeOn(D4); await page.click('[data-action="review"]'); await page.ready(); await page.waitFor("document.querySelector('[data-review]')"); await page.click('#acknowledged');
    await page.offline(true); await page.click('[data-action="submit"]'); await page.waitFor("document.querySelector('[data-feedback] [role=alert]')");
    const subOff = {title:await page.text('[data-feedback] h3'), text:await page.text('[data-feedback] p')}; data = await snapshot();
    check('connection', 'Submit Comment with the connection cut: "Connection lost", says a repeat never submits twice, nothing submitted', subOff.title === 'Connection lost' && /never submits twice/.test(subOff.text) && !data.comments.some(c => c.docket_id === D4), subOff);
    await page.offline(false); await page.click('[data-action="submit"]'); await page.ready(); await sleep(200); data = await snapshot();
    check('connection', 'Submit Comment again with the connection back submits once', data.comments.filter(c => c.docket_id === D4).length === 1 && /^\/comment\//.test(await page.url()), await page.url());

    // 10. Drafts and comments of one clock time; searches of several words; the home page's links and numbers.
    const a = await agentCall('comments.draft', {docket_id:D5, text:TEXT, submitter:{kind:'anonymous', name:null, organization:null}});
    const b = await agentCall('comments.draft', {docket_id:D3, text:TEXT + ' B.', submitter:{kind:'anonymous', name:null, organization:null}});
    await page.goto(host.url + '/comments?status=draft'); let order = await page.eval("[...document.querySelectorAll('.result[data-kind=draft]')].map(x=>x.dataset.id)");
    check('order', 'drafts saved at one clock time are listed last saved first', order[0] === b.id && order.indexOf(a.id) > 0, order);
    await agentCall('comments.draft', {docket_id:D5, id:a.id, text:TEXT + ' A again.', submitter:{kind:'anonymous', name:null, organization:null}});
    await page.reload(); order = await page.eval("[...document.querySelectorAll('.result[data-kind=draft]')].map(x=>x.dataset.id)");
    check('order', 'a draft saved again at the same clock time moves to the top', order[0] === a.id, order);
    const ids = async q => {await page.goto(host.url + '/search?q=' + encodeURIComponent(q)); return page.eval("[...document.querySelectorAll('.result[data-kind=docket]')].map(x=>x.dataset.id)");};
    const one = await ids('cadmium'), two = await ids('cadmium food'), three = await ids('food cadmium'), spaced = await ids('  ' + D1 + '  ');
    check('search', '"cadmium food" and "food cadmium" find what "cadmium" finds', one.length > 0 && JSON.stringify(two) === JSON.stringify(one) && JSON.stringify(three) === JSON.stringify(one), {one, two, three});
    check('search', 'a docket ID with spaces around it finds the docket', JSON.stringify(spaced) === JSON.stringify([D1]), spaced);
    await page.goto(host.url + '/'); const badge = num(await page.eval("[...document.querySelectorAll('.explore-list li')].find(li=>li.textContent.includes('Submitted comments'))?.querySelector('.count-badge')?.textContent"));
    await page.click("[href='/comments?status=received,posted,returned']"); await page.ready(); const listed = await summaryTotal();
    check('home', '"Submitted comments" opens a list of as many entries as its number says', badge > 0 && listed === badge, {badge, listed});
    await page.goto(host.url + '/'); check('home', 'the "Dockets" pill opens the dockets newest first', (await page.eval("document.querySelector('.hero-links a.pill')?.getAttribute('href')")) === '/search?sort=opened', await page.eval("document.querySelector('.hero-links a.pill')?.getAttribute('href')"));
    await page.goto(host.url + '/docket/' + mine[0].docket_id); const box = await page.text('.info-box.n');
    check('home', 'the submissions box on a docket with the member\'s comment keeps a space before "Your comments"', /\d \S*Your comments/.test(box.replace(/\s+/g, ' ')), box.trim());

    // 11. Re-review of 2026-12-30. (a) Kept text and a draft saved from outside; (b) the filter counts under another group's
    // filter; (c) the filters folded on narrow screens; (d) no hidden address anywhere (the crawl above).
    const D6 = open[5], D7 = open[6];
    // (a1) Text typed on the draft, the form left without saving, a newer text saved from outside: the form warns, and Save Draft
    // asks once before it replaces the newer draft.
    const outside = async (docket, id, text) => agentCall('comments.draft', {docket_id:docket, text, submitter:{kind:'anonymous', name:null, organization:null}, ...(id ? {id} : {})});
    const base = await outside(D6, null, TEXT + ' Saved first.');
    await page.goto(host.url + '/commenton/' + D6 + '?draft=' + base.id); await page.type('[data-field="text"]', TEXT + ' My addition.'); await page.click('.header-nav a'); await page.ready();
    await outside(D6, base.id, TEXT + ' Newer text from outside.');
    await page.goto(host.url + '/comments?status=draft'); await page.click('.result[data-id="' + base.id + '"] [data-action="continue-draft"]'); await page.ready();
    const a1 = {kept:await page.eval("document.querySelector('[data-kept]')?.dataset.kept"), text:await page.eval("document.querySelector('[data-field=\"text\"]').value")};
    check('kept', 'a draft saved from outside after the text was typed: the form keeps the text and warns that the saved draft is newer', a1.kept === 'behind' && a1.text === TEXT + ' My addition.', a1);
    await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] [role=alert]')");
    const a1r = {code:await page.eval("document.querySelector('[data-feedback] [role=alert]')?.dataset.code"), text:await page.eval("document.querySelector('[data-field=\"text\"]').value")}; data = await snapshot();
    check('kept', 'Save Draft is refused once, as in an open form, and the newer draft is untouched', a1r.code === 'draft_changed' && a1r.text === TEXT + ' My addition.' && data.drafts.find(r => r.draft_id === base.id).text === TEXT + ' Newer text from outside.', a1r);
    await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice.ok')"); data = await snapshot();
    check('kept', 'Save Draft pressed again saves the text over the newer draft, as the warning said', data.drafts.find(r => r.draft_id === base.id).text === TEXT + ' My addition.', data.drafts.find(r => r.draft_id === base.id).text.slice(-20));
    // (a2) "Show the latest saved draft" shows it: the kept text is dropped first.
    await page.type('[data-field="text"]', TEXT + ' Typed again.'); await outside(D6, base.id, TEXT + ' Outside once more.');
    await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] [role=alert]')"); await page.click('Show the latest saved draft (replaces the text here)'); await page.ready();
    const a2 = {text:await page.eval("document.querySelector('[data-field=\"text\"]').value"), kept:await page.has('[data-kept]')};
    check('kept', '"Show the latest saved draft" shows the latest saved draft, and no kept text comes back over it', a2.text === TEXT + ' Outside once more.' && !a2.kept, a2);
    // (a3) Review, Edit, type, Back: the review page says the form holds unsaved text, and Submit sends nothing until it is saved or dropped.
    await typeOn(D7); await page.click('[data-action="review"]'); await page.ready(); await page.waitFor("document.querySelector('[data-review]')");
    await page.click('Edit Comment'); await page.ready(); await page.type('[data-field="text"]', TEXT + ' An addition after review.'); await page.back();
    const a3 = {warned:await page.has('[data-unsaved]'), review:await page.has('[data-review]')};
    await page.click('#acknowledged'); await page.click('[data-action="submit"]'); await sleep(300); data = await snapshot();
    const a3s = {refused:await page.eval("!!document.querySelector('[data-feedback] [data-unsaved]') || !!document.querySelector('[data-unsaved]')"), submitted:data.comments.some(c => c.docket_id === D7), url:await page.url()};
    check('kept', 'Back to the review page after typing more: the page warns about the unsaved text', a3.warned && a3.review, a3);
    check('kept', 'Submit with unsaved text in the form sends nothing and repeats the warning', a3s.refused && !a3s.submitted && /\/review/.test(a3s.url), a3s);
    await page.click('Back to the form to save it'); await page.ready(); const a3f = await page.eval("document.querySelector('[data-field=\"text\"]').value");
    await page.click('[data-action="review"]'); await page.ready(); await page.waitFor("document.querySelector('[data-review]')"); const a3r = {warned:await page.has('[data-unsaved]'), text:(await page.text('[data-review]')).trim()};
    check('kept', 'back to the form, the addition is there; saved and reviewed again, the review page shows it and warns no more', a3f === TEXT + ' An addition after review.' && !a3r.warned && a3r.text === TEXT + ' An addition after review.', {a3f:a3f.slice(-30), ...a3r, text:a3r.text.slice(-30)});
    // (b) Each filter box counts what it lists while a filter of another group is on.
    // Boxes of the group whose filter is in force are left out: within a group a second box widens the list (open OR closed), so
    // each box's own count is the right number there. The boxes of the other groups must show what ticking them lists.
    const countsUnder = async (route) => {
      const inForce = [...new URLSearchParams(route.split('?')[1] || '')].map(([k]) => k).filter(k => ['status', 'agency', 'type', 'format'].includes(k));
      await page.goto(host.url + route); const boxes = (await facets()).filter(b => b.id && !inForce.some(g => b.id.startsWith('facet-' + g + '-')));
      const wrong = [];
      for (const b of boxes.slice(0, 14)) {
        await page.goto(host.url + route); const was = await page.eval("document.querySelector('#" + b.id + "').checked"); if (was) continue;
        await page.click('#' + b.id); await page.ready(); const total = await summaryTotal();
        if (total !== b.count) wrong.push({box:b.id, shown:b.count, results:total, url:await page.url()});
      }
      return {boxes:Math.min(boxes.length, 14), wrong};
    };
    for (const route of ['/search?status=closed', '/search?agency=FDA', '/search/document?status=open', '/search/document?type=notice', '/comments?docket=' + mine[0].docket_id]) {
      const r = await countsUnder(route);
      check('counts', route + ': each of ' + r.boxes + ' boxes of the other groups shows the number it lists under the filter in force', r.wrong.length === 0, r.wrong.slice(0, 6));
    }
    // (c) Narrow screens: the filters fold behind a button, a search lands on results, and a filter applied from the open panel too.
    for (const [w, h] of [[390, 844], [1024, 768]]) {
      await page.viewport(w, h); await page.goto(host.url + '/'); await page.type('.hero-search input', 'food'); await page.click('.hero-search .btn-search'); await page.ready();
      const c1 = {folded:await page.eval("getComputedStyle(document.querySelector('.refine')).display === 'none'"), button:await page.eval("getComputedStyle(document.querySelector('.refine-toggle')).display !== 'none'"), firstTop:Math.round((await page.rect('.result')).top), results:await page.count('.result')};
      check('narrow', w + ' px: after a search from Home the filters are folded behind a Filters button and the first result is in view', c1.folded && c1.button && c1.results > 0 && c1.firstTop < h, c1);
      await page.click('.refine-toggle'); await sleep(100); const c2 = {open:await page.eval("getComputedStyle(document.querySelector('.refine')).display !== 'none'"), expanded:await page.eval("document.querySelector('.refine-toggle').getAttribute('aria-expanded')")};
      await page.click('#facet-status-open'); await page.ready(); const c3 = {stillOpen:await page.eval("getComputedStyle(document.querySelector('.refine')).display !== 'none'"), resultsTop:Math.round((await page.rect('[data-results]')).top), firstTop:Math.round((await page.rect('.result')).top), atEnd:await page.eval('window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2')};
      // A short list (one result) cannot be scrolled to the top of the window: then the page stands at its end, with the results in view.
      check('narrow', w + ' px: the Filters button opens the panel; a filter ticked there keeps it open and brings the results into view', c2.open && c2.expanded === 'true' && c3.stillOpen && c3.resultsTop >= -40 && (c3.resultsTop <= 120 || c3.atEnd) && c3.firstTop < h, {...c2, ...c3});
      await page.click('.facet-toggle'); await sleep(100); const c4 = {folded:await page.eval("document.querySelector('.facet ul').hidden"), sign:await page.text('.facet-toggle .facet-sign')};
      check('narrow', w + ' px: the sign beside a filter heading folds the group', c4.folded === true && c4.sign === '+', c4);
      await page.click('.refine-toggle'); await sleep(100);
    }
    await page.viewport(1280, 900); await page.goto(host.url + '/search');
    check('narrow', 'at 1280 px the Filters button is not shown and the refine column stands beside the results', await page.eval("getComputedStyle(document.querySelector('.refine-toggle')).display === 'none' && getComputedStyle(document.querySelector('.refine')).display !== 'none'"));

    // 13. Rules checked for every place they apply (the audit of 2026-12-30), not for the cases a review named.
    // R1: a number beside a control is what the control produces. Every badge on Home, the docket tabs, and every box of the other
    // groups under one filter of each group on each list page.
    await page.goto(host.url + '/'); const badges = await page.eval("[...document.querySelectorAll('.explore-list li')].map(li=>({label:li.querySelector('a').textContent.trim(), href:li.querySelector('a').getAttribute('href'), n:Number(li.querySelector('.count-badge').textContent.replace(/[^\\d]/g,''))}))");
    const badgeWrong = []; for (const b of badges) {await page.goto(host.url + b.href); const t = await summaryTotal(); if (t !== b.n) badgeWrong.push({...b, listed:t});}
    check('rule-counts', 'every badge on Home (' + badges.length + ') opens a list of as many entries as it says', badgeWrong.length === 0, badgeWrong);
    await page.goto(host.url + '/docket/' + mine[0].docket_id); const tab = await page.eval("(function(){const a=[...document.querySelectorAll('.page-tabs a')].find(x=>x.textContent.includes('Your Comments'));return a?{href:a.getAttribute('href'),n:Number(a.querySelector('.n').textContent)}:null})()");
    const agentDraftHere = await agentCall('comments.draft', {docket_id:mine[0].docket_id, text:TEXT + ' Supplemental draft.', submitter:{kind:'anonymous', name:null, organization:null}, supplemental:true});
    await page.goto(host.url + tab.href); const tabListed = await summaryTotal();
    check('rule-counts', '"Your Comments (' + tab.n + ')" on a docket with a draft on it too lists ' + tabListed + ' comments, not the draft', tabListed === tab.n, {tab, tabListed, draft:agentDraftHere.id});
    const matrix = [['/search', ['status=closed', 'agency=FDA', 'due=7']], ['/search/document', ['status=open', 'type=notice', 'agency=EPA']], ['/docket/' + mine[0].docket_id + '/document', ['type=notice', 'format=text']], ['/comments', ['docket=' + mine[0].docket_id]]];
    for (const [route, filters] of matrix) for (const f of filters) {
      const r = await countsUnder(route + '?' + f);
      check('rule-counts', route + '?' + f + ': each of ' + r.boxes + ' boxes of the other groups lists the number it shows', r.wrong.length === 0, r.wrong.slice(0, 5));
    }
    // R5: every control does something. On each page kind, every button outside the forms that write is pressed, and the page must
    // change (its address, its content or a control's state); the sort control and the date filter are exercised with a value.
    const kinds = [['/', 'home'], ['/search?status=open', 'search'], ['/search/document', 'documents'], ['/docket/' + D1, 'docket'], ['/docket/' + D1 + '/document', 'docket documents'], ['/document/' + D1 + '/' + D1 + '-0001', 'document'], ['/comment/' + mine[0].comment_id, 'comment'], ['/comments', 'my comments'], ['/guidance', 'guidance']];
    // Buttons that write (data-action), the Download and Apply dates buttons (exercised elsewhere) and a tab that is already the selected one are left out.
    const BTN = "[...document.querySelectorAll('main button')].filter(b=>!b.closest('form') && !b.dataset.action && b.getAttribute('aria-selected')!=='true' && !/Download|Apply dates/.test(b.textContent))";
    const dead = [];
    for (const [route, kind] of kinds) {
      await page.goto(host.url + route);
      const buttons = await page.eval(BTN + ".map((b,i)=>({i, text:b.textContent.trim().slice(0,40), cls:b.className}))");
      for (const b of buttons) {
        await page.goto(host.url + route);
        const before = await page.eval("JSON.stringify({url:location.href, html:document.querySelector('main').innerHTML.length, state:[...document.querySelectorAll('main [aria-expanded],main [aria-pressed],main [aria-selected],main [hidden]')].map(x=>x.getAttribute('aria-expanded')+x.getAttribute('aria-pressed')+x.getAttribute('aria-selected')+x.hidden).join()})");
        const at = await page.eval("(function(){const b=" + BTN + "[" + b.i + "];if(!b)return null;b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,visible:r.width>0&&r.height>0};})()");
        if (!at || !at.visible) continue;
        await page.clickAt(at.x, at.y); await sleep(200); await page.ready().catch(() => {});
        const after = await page.eval("JSON.stringify({url:location.href, html:document.querySelector('main').innerHTML.length, state:[...document.querySelectorAll('main [aria-expanded],main [aria-pressed],main [aria-selected],main [hidden]')].map(x=>x.getAttribute('aria-expanded')+x.getAttribute('aria-pressed')+x.getAttribute('aria-selected')+x.hidden).join()})");
        if (before === after) dead.push({kind, button:b.text || b.cls});
      }
    }
    check('rule-controls', 'every button outside a writing form, on ' + kinds.length + ' kinds of page, changes the page when pressed', dead.length === 0, dead);
    // R6: every kind of page fits 768 and 1024 px too, and the list pages show the Filters button there.
    const wide = [];
    for (const [w, h] of [[768, 1024], [1024, 768]]) {
      await page.viewport(w, h);
      for (const [route, kind] of [...kinds, ['/search?status=open&agency=EPA', 'filtered search'], ['/commenton/' + D1, 'form'], ['/docket/EPA-NOPE', 'error']]) {
        await page.goto(host.url + route); const sw = await page.eval('document.documentElement.scrollWidth'); if (sw > w) wide.push({w, kind, scrollWidth:sw});
        if (await page.has('.refine-toggle')) {const shown = await page.eval("getComputedStyle(document.querySelector('.refine-toggle')).display !== 'none'"); if (!shown) wide.push({w, kind, filtersButton:'hidden'});}
      }
    }
    await page.viewport(1280, 900);
    check('rule-widths', 'every kind of page fits 768 and 1024 px, and the list pages show the Filters button there', wide.length === 0, wide);
    // R9: an answer from the portal that is not a result is said as what it is. A server error and a session that ended, on a page
    // open and on a save, are never "not found", and a save loses no text.
    await page.goto(host.url + '/docket/' + D1 + '/document'); await page.answerNextWith(500, {error:'boom'}); await page.click('Docket Details'); await page.ready(); await page.stopDropping();
    const e500 = {code:await page.eval("document.querySelector('[data-error]')?.dataset.error"), h1:await page.text('main h1')};
    check('rule-errors', 'a page whose request the portal answers with a server error says so, with "try again", not "not found"', e500.code === 'http' && /answered with an error/.test(e500.h1), e500);
    await page.goto(host.url + '/docket/' + D1 + '/document'); await page.answerNextWith(401, {error:'Open the access link printed by the Host'}); await page.click('Docket Details'); await page.ready(); await page.stopDropping();
    const e401 = {code:await page.eval("document.querySelector('[data-error]')?.dataset.error"), h1:await page.text('main h1')};
    check('rule-errors', 'a page whose session has ended says so and points to the access link', e401.code === 'session' && /session has ended/.test(e401.h1), e401);
    // (a) The Host fails after the portal saved (the answer is replaced on its way back): the form reads the portal, finds the text saved, and says so with the error named.
    await typeOn(D1); await page.type('[data-field="text"]', TEXT + ' Through a server error.'); await clearFeedback(); await page.answerNextWith(500, {error:'boom'}); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice')"); await page.stopDropping(); data = await snapshot();
    const after500 = {title:await page.text('[data-feedback] h3'), text:await page.text('[data-feedback]'), saved:(data.drafts.find(r => r.docket_id === D1) || {}).text, drafts:data.drafts.filter(r => r.docket_id === D1).length};
    check('rule-errors', 'Save Draft whose answer the Host turned into a server error after the portal saved: reported as saved with the error named, and the draft holds the text once', /saved/i.test(after500.title) && /answered with an error/.test(after500.text) && after500.saved === TEXT + ' Through a server error.' && after500.drafts === 1, after500);
    // (b) The Host fails before the portal (the request never arrives): "Not saved", the outcome called unknown, the text kept, nothing saved; the next save is a plain save.
    await page.type('[data-field="text"]', TEXT + ' Before the portal.'); await clearFeedback(); await page.answerNextWith(500, {error:'boom'}, {tool:T + 'comments.draft'}); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] [role=alert]')"); await page.stopDropping(); data = await snapshot();
    const before500 = {title:await page.text('[data-feedback] h3'), text:await page.text('[data-feedback] p'), kept:await page.eval("document.querySelector('[data-field=\"text\"]').value"), saved:(data.drafts.find(r => r.docket_id === D1) || {}).text};
    check('rule-errors', 'Save Draft the Host failed before the portal saw it: "Not saved", the outcome called unknown, the text kept, the draft unchanged', /^Not saved/.test(before500.title) && /answered with an error/.test(before500.text) && /not known whether/.test(before500.text) && before500.kept === TEXT + ' Before the portal.' && before500.saved === TEXT + ' Through a server error.', before500);
    await clearFeedback(); await page.click('[data-action="save"]'); await page.waitFor("document.querySelector('[data-feedback] .notice')"); data = await snapshot();
    const plain = {title:await page.text('[data-feedback] h3'), saved:(data.drafts.find(r => r.docket_id === D1) || {}).text};
    check('rule-errors', 'the next save after a server error is a plain save that holds the new text', /saved/i.test(plain.title) && plain.saved === TEXT + ' Before the portal.', plain);

    // 12. Last, because it closes every docket: the clock past every closing date.
    // The clock past every closing date: the home page says that no period is open instead of showing an empty heading.
    await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version, virtual_now:'2027-07-01T12:00:00-08:00', request_id:'sweep-clock-1'});
    await page.goto(host.url + '/'); const soon = {cards:await page.count('.due-card'), empty:await page.text('[data-empty="closing-soon"]')};
    check('home', 'with no open docket the closing-soon section says so', soon.cards === 0 && /No comment period is open/.test(soon.empty), soon);

    const failed = checks.filter(c => !c.passed);
    const report = {schema:'pale.gui-sweep.v1', app_id:APP, swept_at:new Date().toISOString(), node:process.version, browser:await browser.version(), pages_visited:visited.length, checks:checks.length, failed:failed.length, passed:failed.length === 0, results:checks};
    fs.writeFileSync(path.join(__dirname, 'sweep-report.json'), JSON.stringify(report, null, 2) + '\n');
    const md = ['# GUI sweep: CivicDesk', '', 'A systematic pass over the whole product on a fresh sandbox run of the delivered fixture, in a real Chrome (' + report.browser + '), Node ' + process.version + ', ' + report.swept_at + '. Reproduce with `node apps/civicdesk/evidence/sweep.cjs`; the checks are described in that file.', '',
      '**' + (report.passed ? 'PASS' : 'FAIL') + ': ' + checks.length + ' checks, ' + failed.length + ' failed; ' + visited.length + ' pages reached by links at 1280 px and again at 390 px.**', '', '| Section | Check | Result |', '| :--- | :--- | :--- |',
      ...checks.map(c => '| ' + c.section + ' | ' + c.label.replace(/\|/g, '\\|') + ' | ' + (c.passed ? 'pass' : 'FAIL: ' + JSON.stringify(c.detail ?? null).replace(/\|/g, '\\|').slice(0, 200)) + ' |'), ''];
    fs.writeFileSync(path.join(__dirname, 'sweep-report.md'), md.join('\n'));
    console.log((report.passed ? 'PASS: ' : 'FAIL: ') + checks.length + ' checks, ' + failed.length + ' failed, ' + visited.length + ' pages');
    if (!report.passed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    if (infra) await infra.close().catch(() => {});
    if (host) await host.close().catch(() => {});
    try {fs.rmSync(stateDir, {recursive:true, force:true}); fs.rmSync(downloads, {recursive:true, force:true});} catch {}
  }
}
run().catch(e => {console.error(e); process.exitCode = 1;});
