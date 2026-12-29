'use strict';
// VisaSlot's web pages when something goes wrong or is done in haste, in a real browser on the dataset account
// gui-demo.cjs prepares: a double click, a lost connection, a page that is left with something entered, Back, a refusal on a phone, and an
// appointment whose time passes. browser.cjs covers every page and control; the two can run side by side.
//
//   node apps/visaslot/tests/browser-care.cjs
//
// Needs the same as browser.cjs. The report and screenshots go to .artifacts/visaslot-care/ (or PALE_WEB_REPORT_DIR).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {prepare, registry} = require('../examples/gui-demo.cjs');

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visaslot-care-'));
  const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/visaslot-care'));
  fs.mkdirSync(out, {recursive:true});
  const checks = [], report = {passed:false, checks};
  const check = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  let host, infra, browser;
  try {
    await prepare({run:'browser-care', stateDir});
    host = await start({app:'visaslot', registry, run:'browser-care', stateDir, profile:'sandbox'});
    infra = new Client('visaslot', 'infra', 'browser-care', stateDir, 'visaslot-browser-care', {registry}); await infra.initialize();
    browser = await chromium.launch({headless:true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
    const page = await (await browser.newContext({viewport:{width:1280, height:800}, timezoneId:'Asia/Tokyo'})).newPage(); page.setDefaultTimeout(10000);
    // The connection breaks: the page's calls of `name` (or every call) get no answer. With `reach` the App still
    // receives them. The browser reports each as a failed request, which is what is tested here and not a fault.
    let broken = false;
    const lose = async ({name = null, times = Infinity, reach = false}) => {
      broken = true;
      await page.route('**/api/call', async route => {
        if ((name && route.request().postDataJSON()?.name !== name) || times-- <= 0) return route.continue().catch(() => {});
        if (reach) await route.fetch().catch(() => {});
        return route.abort('connectionreset').catch(() => {}); // the test may have restored the connection meanwhile
      });
    };
    const restore = async () => { await page.unroute('**/api/call'); broken = false; };
    const errors = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !broken) errors.push(m.text()); });
    page.on('requestfailed', r => { if (!broken && r.failure()?.errorText !== 'net::ERR_ABORTED') failed.push(r.url() + ' ' + (r.failure()?.errorText || '')); });
    page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    const mcp = (name, args = {}) => host.client.call(name, args);
    const appointments = async () => (await mcp('visaslot.appointments')).items;
    const slots = async id => (await mcp('visaslot.slots', {consulate_id:id, from:'2000-01-01', to:'2099-12-31'})).slots;
    const title = name => page.getByRole('heading', {name, exact:true, level:1});
    const shot = name => page.screenshot({path:path.join(out, name + '.png')});
    const version = async () => (await infra.call('env.snapshot')).version;
    const DE = 'de-losangeles';
    const agentWrite = async (name, args, tag) => {
      const r = await mcp(name, {...args, expected_version:await version(), request_id:'browser-' + tag});
      assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300)); return r;
    };
    const bookOver = async (slot, tag) => (await agentWrite('visaslot.book', {consulate_id:DE, slot_at:slot.slot_at, slot_version:slot.version}, tag)).appointment;
    const openCancel = async id => { await page.goto(host.url + '/appointments/' + id); await title('Your Appointment').waitFor(); await page.getByRole('button', {name:'Cancel Appointment'}).click(); await page.locator('dialog[open]').waitFor(); };
    const stay = n => page.locator('.stay').nth(n), entered = () => page.locator('.stay').evaluateAll(rows => rows.map(r => [r.querySelector('select').value, ...[...r.querySelectorAll('input')].map(i => i.validity.badInput ? 'half' : i.value)].join()));
    // Other applicants give up some of their times, so that there are enough open ones.
    { const {data, virtual_now} = (await infra.call('env.snapshot')).snapshot;
      for (const s of data.slots.filter(x => x.consulate_id === DE && x.status === 'taken' && Date.parse(x.slot_at) > Date.parse(virtual_now)).slice(0, 12)) {
        const r = await infra.call('env.apply_event', {expected_version:await version(), event:{event_id:'care-' + s.slot_at, at:virtual_now, operation:'visaslot.slot.released', payload:{consulate_id:DE, slot_at:s.slot_at}}});
        assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300));
      } }
    await page.goto(host.accessUrl); await title('Schengen Visa Appointments').waitFor();

    // 1. A double click acts once: its second click does nothing on what the first one opened.
    const nextSlot = async () => (await slots(DE))[0], bookUrl = s => host.url + '/book?center=' + DE + '&date=' + s.slot_at.slice(0, 10) + '&time=' + s.slot_at.slice(11, 16);
    const status = async id => (await appointments()).find(a => a.id === id).status, at = async slot => (await appointments()).filter(a => a.slot_at === slot.slot_at && a.status === 'booked');
    const twiced = await bookOver(await nextSlot(), 'double');
    for (const [width, height] of [[1280, 900], [390, 844]]) {
      await page.setViewportSize({width, height});
      for (const part of [0.05, 0.5, 0.95]) {
        await page.goto(host.url + '/appointments/' + twiced.id); const button = page.getByRole('button', {name:'Cancel Appointment'}), box = await button.boundingBox();
        await button.dblclick({position:{x:box.width * part, y:box.height / 2}}); await page.locator('dialog[open]').waitFor(); await page.waitForTimeout(150);
        assert.equal(await status(twiced.id), 'booked', 'cancelled by a double click at ' + width + ' px, ' + part);
      }
    }
    check('A double click on Cancel Appointment only asks the question, wherever the button is hit, on a wide window and on a phone');
    await page.setViewportSize({width:1280, height:800});
    const twoSlot = await nextSlot(); await page.goto(bookUrl(twoSlot)); await page.locator('.confirm').waitFor();
    await page.getByRole('button', {name:'Book Appointment'}).dblclick(); await title('Your Appointment').waitFor(); await page.waitForTimeout(300);
    const [doubled] = await at(twoSlot); const calm = await page.locator('dialog[open]').count() === 0;
    await page.getByRole('button', {name:'Cancel Appointment'}).focus(); await page.keyboard.press('Enter'); await page.locator('dialog[open]').waitFor();
    const onKeep = await page.evaluate(() => document.activeElement.textContent) === 'Keep Appointment'; await page.keyboard.press('Enter'); await page.locator('dialog[open]').waitFor({state:'detached'}).catch(() => {});
    check('A double click on Book Appointment books once and asks nothing on the new page; Enter still works and starts on Keep Appointment', calm && onKeep && await status(doubled.id) === 'booked' && await page.locator('dialog[open]').count() === 0);
    await page.goto(host.url + '/book?center=' + DE + '&pick=date'); await page.locator('.cal-pop').waitFor(); const monthNow = await page.locator('.cal-top strong').textContent();
    if (await page.getByRole('link', {name:'Next month'}).count()) { await page.getByRole('link', {name:'Next month'}).click(); await page.waitForFunction(m => document.querySelector('.cal-top strong').textContent !== m, monthNow); }
    await page.goto(host.url + '/where-to-apply'); await title('Where to Apply').waitFor();
    while (await page.locator('.stay').count() < 3) await page.getByRole('button', {name:'Add Another Stay'}).click({delay:20});
    await page.getByRole('button', {name:'Remove'}).first().dblclick(); await page.waitForTimeout(100);
    check('A double click on Remove takes out one stay, not two', await page.locator('.stay').count() === 2);

    // 2. The answer to a change is lost. The page says what was done, in plain words, and nothing is done twice.
    const raw = /failed to fetch|networkerror|undefined|inputSchema/i;
    const bookLost = async (slot, how) => { await page.goto(bookUrl(slot)); await page.locator('.confirm').waitFor(); await lose(how); await page.getByRole('button', {name:'Book Appointment'}).click(); };
    let lostSlot = await nextSlot(); await bookLost(lostSlot, {name:'visaslot.book', times:1, reach:true}); await page.getByText(/^Your appointment is booked for/).waitFor(); await restore();
    const onceOnly = (await at(lostSlot)).length === 1;
    lostSlot = await nextSlot(); await bookLost(lostSlot, {name:'visaslot.book', reach:true}); await page.getByText(/^Your appointment is booked for/).waitFor(); await restore();
    check('A booking whose answer was lost is shown as booked, once', onceOnly && (await at(lostSlot)).length === 1 && await title('Your Appointment').count() === 1);
    lostSlot = await nextSlot(); await bookLost(lostSlot, {name:'visaslot.book'}); await page.getByText('The connection was lost and your appointment was not booked. You can try again.').waitFor(); await restore();
    check('A booking that never arrived is said not to be booked, and the time stays chosen', (await at(lostSlot)).length === 0 && await page.getByLabel('Time Slot').inputValue() === lostSlot.slot_at.slice(11, 16));
    // Every call loses its answer, the reads too: nobody can tell, until the connection is back.
    await bookLost(lostSlot, {reach:true}); await page.getByText(/it is not known yet whether your appointment was booked/).waitFor(); await shot('01-answer-lost');
    const inDoubt = await page.getByLabel('Time Slot').inputValue() === lostSlot.slot_at.slice(11, 16) && !raw.test(await page.locator('main').textContent());
    await page.getByRole('button', {name:'Book Appointment'}).click(); await page.getByText(/it is not known yet whether your appointment was booked/).waitFor(); await restore();
    await page.getByText(/^Your appointment is booked for/).waitFor();
    check('While nothing can be read the page says it is not known yet and keeps the time; when the connection is back it shows the booking by itself', inDoubt && (await at(lostSlot)).length === 1);
    const [cancelLost] = await at(lostSlot), whileLost = async (text, how) => { await openCancel(cancelLost.id); await lose(how); await page.locator('dialog').getByRole('button', {name:'Cancel Appointment'}).click(); await page.getByText(text).waitFor(); await restore(); };
    await whileLost('The connection was lost and your appointment was not cancelled. You can try again.', {name:'visaslot.cancel'}); const stillBooked = await status(cancelLost.id) === 'booked';
    await whileLost(/was cancelled and its slot released/, {name:'visaslot.cancel', reach:true});
    check('Cancel says the same: not cancelled when it never arrived, cancelled when only the answer was lost', stillBooked && await status(cancelLost.id) === 'cancelled');
    const from = (await slots(DE))[0], toMove = await bookOver(from, 'move-lost'), target = (await slots(DE))[0];
    await page.goto(host.url + '/appointments/' + toMove.id + '/reschedule?date=' + target.slot_at.slice(0, 10) + '&time=' + target.slot_at.slice(11, 16)); await page.locator('.confirm').waitFor();
    await lose({name:'visaslot.reschedule', reach:true}); await page.getByRole('button', {name:'Move Appointment'}).click(); await page.getByText(/^Your appointment was moved to/).waitFor(); await restore();
    check('Move whose answer was lost shows the new time', (await at(target)).some(a => a.id === toMove.id));
    await lose({}); await page.getByRole('navigation', {name:'Main'}).getByRole('link', {name:'Documents'}).click(); await page.getByText('The appointment system cannot be reached right now.').waitFor(); await restore();
    await page.locator('.checklist > li').first().waitFor();
    check('A page that cannot be read says so in plain words and fills in when the connection is back');

    // 3. What was entered is still there after leaving the page; years are checked; the other choices of the booking form stay.
    await page.goto(host.url + '/where-to-apply'); await title('Where to Apply').waitFor(); await page.evaluate(() => sessionStorage.removeItem('visaslot-stays')); await page.reload(); await title('Where to Apply').waitFor();
    await stay(0).getByLabel('Country').selectOption('IT'); await stay(0).getByLabel('Check-in').fill('2027-05-01'); await page.getByRole('button', {name:'Add Another Stay'}).click(); await stay(1).getByLabel('Country').selectOption('FR');
    const wanted = JSON.stringify(['IT,2027-05-01,', 'FR,,']); await page.getByRole('link', {name:'VisaSlot home'}).click(); await title('Schengen Visa Appointments').waitFor();
    await page.goBack(); await title('Where to Apply').waitFor(); const afterBack = JSON.stringify(await entered());
    await page.reload(); await title('Where to Apply').waitFor(); const afterReload = JSON.stringify(await entered());
    await page.getByRole('navigation', {name:'Main'}).getByRole('link', {name:'Documents'}).click(); await title('Documents to Bring').waitFor(); await page.getByRole('navigation', {name:'Main'}).getByRole('link', {name:'Where to Apply'}).click(); await title('Where to Apply').waitFor();
    check('Stays that were not sent are still there after Back, a reload and the menu', [afterBack, afterReload, JSON.stringify(await entered())].every(x => x === wanted));
    await stay(1).getByRole('button', {name:'Remove'}).click(); await page.waitForTimeout(550);
    const find = async (a, b) => { await stay(0).getByLabel('Check-in').fill(a); await stay(0).getByLabel('Check-out').fill(b); await page.getByRole('button', {name:'Find My Consulate'}).click(); return page.locator('form [role=alert]:visible').textContent(); };
    const thisYear = (await infra.call('env.snapshot')).snapshot.virtual_now.slice(0, 4), years = [await find('0027-05-01', '2027-05-04'), await find('2027-05-01', '20270-05-04')];
    await page.goto(host.url + '/where-to-apply?stay=DE,0027-04-03,0027-04-07'); await page.locator('.form-box .notice.bad').first().waitFor(); years.push(await page.locator('.form-box .notice.bad').first().textContent());
    check('A year with fewer or more than four digits is refused by the name of its field, in the form and in the address', JSON.stringify(years) === JSON.stringify(['check-in', 'check-out', 'check-in'].map(f => 'The ' + f + ' date needs a year with four digits, for example ' + thisYear + '.')) && await page.locator('.result').count() === 0);
    await page.goto(host.url + '/where-to-apply?stay=DE,2027-04-01,2027-04-03&stay=FR,2027-04-03,2027-04-05&stay=IT,2027-04-05,2027-04-07'); await page.locator('.result').waitFor();
    check('A tie of three countries is called one of three', (await page.locator('.result').textContent()).includes('Three countries have the same number of nights'));
    await page.goto(host.url + '/where-to-apply?stay=DE,2027-04-01,2027-04-05&stay=FR,2027-04-04,2027-04-07'); await page.locator('.form-box .notice.bad').first().waitFor();
    check('A shared night is named in words', (await page.locator('.form-box .notice.bad').first().textContent()).includes('the night of Sunday, April 4, 2027;'));
    await page.goto(host.url + '/book'); await title('Book an Appointment').waitFor(); await page.getByLabel('Service Type').selectOption('national'); await page.getByText('National visas, for stays').waitFor();
    await page.getByLabel('Application Center').selectOption(DE); await page.waitForURL(/center=/); await page.locator('.booking small', {hasText:'local time'}).waitFor(); const nationalKept = await page.getByLabel('Service Type').inputValue();
    await page.goto(host.url + '/book?applicant=family'); await title('Book an Appointment').waitFor(); await page.getByLabel('Application Center').selectOption(DE); await page.waitForURL(/center=/); await page.locator('.booking small', {hasText:'local time'}).waitFor();
    check('Choosing the application center leaves Service Type and Type of Applicant as they were, and offers no date', nationalKept === 'national' && await page.getByLabel('Type of Applicant').inputValue() === 'family' && await page.getByLabel('Appointment Date').isDisabled());

    // 4. Back returns to the place on the page, also from a page that is shorter.
    await page.setViewportSize({width:390, height:844});
    const places = [];
    for (const [route, y] of [['/documents', 900], ['/book', 700]]) {
      await page.goto(host.url + route); await page.locator('.page-head h1').waitFor(); await page.waitForFunction(() => [...document.images].every(i => i.complete));
      await page.evaluate(top => window.scrollTo(0, top), y); await page.waitForTimeout(100); const was = await page.evaluate(() => scrollY);
      await page.locator('footer a[href="/appointments"]').evaluate(a => a.click()); await title('Manage Appointments').waitFor(); const top = await page.evaluate(() => scrollY);
      await page.goBack(); await page.waitForFunction(p => location.pathname === p && document.querySelector('h1').textContent !== 'Manage Appointments', route); await page.waitForTimeout(150);
      places.push([was > 300, top === 0, await page.evaluate(() => scrollY) === was]);
    }
    check('At 390 px Back returns to the same place on Documents and on the booking page, and a new page opens at its top', places.flat().every(Boolean));

    // 5. On a phone, why something was not done is said where the applicant is looking: the message is in the window,
    // wherever on it the button was pressed.
    const inWindow = async text => { const alert = page.getByRole('alert').filter({hasText:text}); await alert.waitFor(); await page.waitForTimeout(100); return alert.evaluate(n => { const b = n.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }); };
    const placed = async (name, part) => { const button = page.getByRole('button', {name}); await page.waitForFunction(() => [...document.images].every(i => i.complete));
      await button.evaluate((b, p) => window.scrollBy(0, b.getBoundingClientRect().top - (innerHeight - b.offsetHeight) * p), part); await page.waitForTimeout(100); return button; };
    const taken = async slot => { const r = await infra.call('env.apply_event', {expected_version:await version(), event:{event_id:'care-taken-' + slot.slot_at, at:(await infra.call('env.snapshot')).snapshot.virtual_now, operation:'visaslot.slot.taken', payload:{consulate_id:DE, slot_at:slot.slot_at}}}); assert.equal(r.status, 'committed', JSON.stringify(r).slice(0, 300)); };
    const moving = await bookOver(await nextSlot(), 'phone'), moveUrl = s => host.url + '/appointments/' + moving.id + '/reschedule?date=' + s.slot_at.slice(0, 10) + '&time=' + s.slot_at.slice(11, 16);
    const forms = [['Book Appointment', bookUrl, 'visaslot.book', 'booked'], ['Move Appointment', moveUrl, 'visaslot.reschedule', 'moved']], seen = {taken:[], lost:[], unsure:[]};
    for (const [button, url, tool, done] of forms) for (const part of [0.02, 0.5, 1]) {
      const slot = await nextSlot(); await page.goto(url(slot)); await page.locator('.confirm').waitFor();
      await lose({name:tool}); await (await placed(button, part)).click(); seen.lost.push(await inWindow('The connection was lost and your appointment was not ' + done + '. You can try again.')); await restore();
      await lose({}); await (await placed(button, part)).click(); seen.unsure.push(await inWindow('it is not known yet whether your appointment was ' + done)); await restore();
      await page.goto(host.url + '/'); await page.goto(url(slot)); await page.locator('.confirm').waitFor();
      const press = await placed(button, part); await taken(slot); await press.click(); seen.taken.push(await inWindow('is no longer available. Search again.'));
      if (part === 0.5 && done === 'booked') await shot('03-taken-on-a-phone');
    }
    check('At 390 px a time taken by another applicant is told in the window, for Book and for Move', seen.taken.length === 6 && seen.taken.every(Boolean));
    check('At 390 px a lost connection is told in the window too, when nothing was done and when it is not known yet', [...seen.lost, ...seen.unsure].length === 12 && [...seen.lost, ...seen.unsure].every(Boolean));
    const going = await nextSlot(); await page.goto(bookUrl(going)); await page.locator('.confirm').waitFor(); await placed('Book Appointment', 0.5); await taken(going);
    check('A time that goes while the page is open is told near the button, before anything is pressed', await inWindow(/^(That time on|No time is open on)/));
    await page.goto(moveUrl(await nextSlot())); await page.locator('.confirm').waitFor(); const pressMove = await placed('Move Appointment', 0.5);
    await agentWrite('visaslot.cancel', {id:moving.id, appointment_version:moving.version}, 'phone-cancel'); await pressMove.click(); await title('Your Appointment').waitFor();
    check('An appointment that was cancelled meanwhile is shown with the reason in the window', await inWindow('This appointment was cancelled in the meantime.'));

    await page.setViewportSize({width:1280, height:800});
    // 6. The clock passes an appointment that the consulate has not dealt with yet.
    const [soon, later] = [await bookOver((await slots(DE))[0], 'pass-1'), await bookOver((await slots(DE))[0], 'pass-2')];
    const nextIs = async () => { await page.goto(host.url + '/'); await title('Schengen Visa Appointments').waitFor(); return page.locator('.next a').getAttribute('href'); };
    await page.goto(host.url + '/appointments/' + soon.id); await page.getByRole('link', {name:'Reschedule'}).waitFor();
    await infra.call('env.advance_time', {expected_version:await version(), virtual_now:new Date(Date.parse(soon.slot_at) + 60000).toISOString(), request_id:'browser-pass'});
    await page.getByText('The time of this appointment has passed, so it can no longer be moved or cancelled.').waitFor(); await shot('02-time-passed');
    const quiet = await page.getByRole('link', {name:'Reschedule'}).count() === 0 && await page.getByRole('button', {name:'Cancel Appointment'}).count() === 0;
    const real = (await appointments()).filter(a => a.status === 'booked' && Date.parse(a.slot_at) > Date.parse(soon.slot_at) + 60000).sort((a, b) => Date.parse(a.slot_at) - Date.parse(b.slot_at))[0];
    const nextHref = await nextIs(); await page.goto(host.url + '/appointments'); await page.locator('.tabs').waitFor();
    const upcoming = await page.locator('tbody a').evaluateAll(list => list.map(a => a.getAttribute('href'))); await page.locator('.tabs').getByRole('link', {name:/^Time Passed/}).click(); await page.waitForURL(/show=past/);
    check('An appointment whose time has passed offers no change, is not the next one and is listed under Time Passed', quiet && later.id !== soon.id && nextHref === '/appointments/' + real.id && !upcoming.includes('/appointments/' + soon.id) &&
      (await page.locator('tbody a').evaluateAll(list => list.map(a => a.getAttribute('href')))).includes('/appointments/' + soon.id));

    if (errors.length || failed.length) throw Error(JSON.stringify({errors, failed}));
    check('No script errors and no failed requests while the connection was up');
    report.passed = true;
  } catch (e) { report.error = String(e && e.stack || e); process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser?.close(); await infra?.close().catch(() => {}); await host?.close(); fs.rmSync(stateDir, {recursive:true, force:true});
    console.log(report.passed ? 'VisaSlot browser care checks passed: ' + checks.length : 'VisaSlot browser care checks FAILED after ' + checks.length + ' checks\n' + report.error);
  }
})();
