'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { asOf } = require('../../dataset/as-of.cjs');

const appDir = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(appDir, file), 'utf8'));
const P = 'mendwell-pharmacy.';
const DATASET_AT = '2026-10-10T20:30:00-04:00';
const NAMES = {
  'd-atorvastatin-40': 'Atorvastatin 40mg', 'd-donepezil-5': 'Donepezil 5mg', 'd-warfarin-5': 'Warfarin 5mg', 'd-lisinopril-10': 'Lisinopril 10mg', 'd-levothyroxine-50': 'Levothyroxine 50mcg', 'd-sertraline-50': 'Sertraline 50mg',
  'd-omeprazole-20': 'Omeprazole 20mg', 'd-metformin-500': 'Metformin 500mg', 'd-amlodipine-5': 'Amlodipine 5mg', 'd-albuterol-90': 'Albuterol 108mcg (90mcg base) per actuation', 'd-amoxicillin-250-5': 'Amoxicillin 250mg/5mL', 'd-montelukast-4': 'Montelukast 4mg'
};
const SALT = /\b(calcium|hydrochloride|sodium|besylate|sulfate)\b/i;
const CASH = 'The cash price is an estimate: this quantity at the average unit cost that Medicaid publishes, plus New York Medicaid’s dispensing fee.', CASH_LINE = 'Cash price, an estimate from public price data';
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const said = (name, problems) => name + (problems.length ? ' (' + problems.length + ' problems: ' + problems.slice(0, 4).join('; ') + ')' : '');

async function names(t, k) {
  const { page, check } = t;
  const { $, build, nav, fresh, search, openFill } = k;
  const size = page.viewportSize(), phone = size.width <= 760, at = 'at ' + size.width + ' px', short = { timeout: 8000 };
  const drugs = read('fixtures/minimal.json').drugs;
  const step = async (problems, label, run) => { try { await run(); } catch (e) { problems.push(label + ': ' + flat(String(e.message || e).split('\n')[0]).slice(0, 160)); } };
  const RECORD_AT = { fills: 'data-fill', 'plan-requests': 'data-fill', prescriptions: 'data-rx', stores: 'data-store-page' };
  const go = async hash => {
    await page.evaluate(h => { location.hash = h; }, hash);
    await page.waitForTimeout(200);
    const m = /^#\/([a-z-]+)\/([^/?]+)/.exec(hash);
    if (m && RECORD_AT[m[1]]) await page.locator('article[' + RECORD_AT[m[1]] + '="' + m[2] + '"]').waitFor(short).catch(() => {});
    await t.idle();
    await t.settled();
  };
  const pressed = async sel => { await $(sel).first().click(short); await page.waitForTimeout(200); await t.idle(); await t.settled(); };
  const spy = () => { const seen = []; const on = r => { if (r.url().endsWith('/api/call')) { const name = (r.postDataJSON() || {}).name || ''; if (!/\.(list|get|preview)$/.test(name)) seen.push(name.replace(P, '')); } }; page.on('request', on); return { seen, stop: () => page.off('request', on) }; };
  const words = () => page.evaluate(() => {
    const out = [], skip = '[data-label-name], [data-appearance], [data-fact]';
    const walk = n => {
      if (n.nodeType === 3) { if (n.textContent.trim()) out.push(n.textContent.replace(/\s+/g, ' ').trim()); return; }
      if (n.nodeType !== 1 || n.matches(skip)) return;
      for (const a of ['aria-label', 'title', 'alt', 'placeholder']) if (n.getAttribute(a)) out.push(n.getAttribute(a));
      n.childNodes.forEach(walk);
    };
    walk(document.querySelector('#app'));
    return { lines: out, label: [...document.querySelectorAll('[data-label-name]')].filter(n => n.checkVisibility()).map(n => n.textContent.replace(/\s+/g, ' ').trim()) };
  });
  const plain = async (problems, where, label = null) => {
    const s = await words(), bad = s.lines.filter(x => SALT.test(x) || drugs.some(d => x.toLowerCase().includes((d.generic_name + ' ' + d.strength).toLowerCase()) || x.includes(d.generic_name)));
    if (bad.length) problems.push(where + ': “' + bad[0].slice(0, 90) + '”' + (bad.length > 1 ? ' and ' + (bad.length - 1) + ' more' : ''));
    if (!same(s.label, label ? [label] : [])) problems.push(where + ': the label’s wording is ' + JSON.stringify(s.label));
    return s.lines;
  };
  const titles = (sel, attr) => page.evaluate(([sel, attr]) => [...document.querySelectorAll(sel)].map(n => [n.getAttribute(attr), (n.querySelector('.record-title') || n.closest('.renew-card')?.querySelector('.record-title'))?.textContent.trim() || '']), [sel, attr]);

  {
    const problems = [];
    await step(problems, 'the medicine names', async () => {
      await build('four');
      const { prescriptions: rxs } = await t.agent('rx.list'), { fills } = await t.agent('fills.list'), rx = id => rxs.find(r => r.rx_id === id), nameOf = id => NAMES[rx(id).drug.drug_id];
      const match = (where, rows, want) => { if (!rows.length) problems.push(where + ' lists nothing'); for (const [id, text] of rows) if (want(id) && text !== want(id) && !text.startsWith(want(id) + ' · ')) problems.push(where + ', ' + id + ': “' + text + '”, not “' + want(id) + '”'); };
      const ofFill = id => { const f = fills.find(x => x.fill_id === id); return f?.view === 'full' && f.rx_id && rx(f.rx_id) ? nameOf(f.rx_id) : null; };
      for (const [hash, sel, attr, want] of [['#/', '.home-refill [data-rx-id]', 'data-rx-id', nameOf], ['#/', '[data-list=home] [data-fill-id]', 'data-fill-id', ofFill], ['#/fills', '[data-list=fills] [data-fill-id]', 'data-fill-id', ofFill], ['#/prescriptions', '[data-list=prescriptions] [data-rx-id]', 'data-rx-id', nameOf], ['#/refill', '[data-list=prescriptions] [data-rx-id]', 'data-rx-id', nameOf], ['#/plan-requests', '[data-list=plan] [data-fill-id]', 'data-fill-id', ofFill], ['#/stores/st-2', '[data-request-here]', 'data-request-here', nameOf]]) {
        await go(hash);
        await plain(problems, hash);
        match(hash, await titles(sel, attr), want);
      }
      for (const r of rxs) {
        await go('#/prescriptions/' + r.rx_id);
        await plain(problems, r.rx_id, 'Generic name on the label: ' + r.drug.generic_name + ' ' + r.drug.strength);
        const head = await page.evaluate(() => [document.querySelector('article[data-rx] h2')?.textContent.trim(), [...document.querySelectorAll('[data-crumbs] li')].pop()?.textContent.trim() || '']);
        if (head[0] !== nameOf(r.rx_id) || (!phone && head[1] !== nameOf(r.rx_id))) problems.push(r.rx_id + ' is headed ' + JSON.stringify(head));
      }
      for (const f of fills.filter(x => ofFill(x.fill_id)).slice(0, 8)) {
        await go('#/fills/' + f.fill_id);
        await plain(problems, f.fill_id);
        const head = await page.evaluate(() => document.querySelector('article[data-fill] h2')?.textContent.trim());
        if (head !== ofFill(f.fill_id)) problems.push(f.fill_id + ' is headed “' + head + '”');
      }
      await go('#/refill');
      const r = rx(await page.evaluate(() => document.querySelector('[data-list=prescriptions] [data-card-action=request]')?.closest('.rx-card').querySelector('[data-rx-id]').dataset.rxId));
      await pressed('[data-card-action=request]');
      await $('article[data-rx="' + r.rx_id + '"] [data-field=request-store]').waitFor(short);
      await plain(problems, 'the request form', 'Generic name on the label: ' + r.drug.generic_name + ' ' + r.drug.strength);
      await $('[data-field=request-store]').selectOption('st-1');
      await $('[data-action=request-fill]').click(short);
      await $('[data-flash]').waitFor(short);
      await t.settled();
      const receipt = (await plain(problems, 'the receipt')).find(x => x.startsWith('Requested '));
      if (!receipt?.startsWith('Requested ' + nameOf(r.rx_id) + ' for ')) problems.push('the receipt says “' + receipt + '”');
    });
    check(said('names-medicines: ' + at + ' every page names a medicine the way the store listing does (“Atorvastatin 40mg”, “Amoxicillin 250mg/5mL”): lists, cards, headings, breadcrumb, forms, spoken labels and receipts; the label’s full generic name with its salt stands once on the prescription’s own page, as the label’s wording, and nowhere else', problems), problems.length === 0);
  }

  {
    const problems = [];
    await step(problems, 'the search', async () => {
      await build('four');
      const { prescriptions: rxs } = await t.agent('rx.list'), want = rxs.filter(r => r.drug.drug_id === 'd-atorvastatin-40').map(r => r.rx_id).sort();
      if (!want.length) problems.push('no atorvastatin prescription to look for');
      await nav('prescriptions');
      for (const text of ['Atorvastatin 40mg', 'atorvastatin 40 mg', 'atorvastatin calcium', 'ATORVASTATIN CALCIUM 40 MG', '40mg']) {
        await search(text);
        const seen = await page.evaluate(() => [...document.querySelectorAll('[data-list=prescriptions] [data-rx-id]')].map(n => n.dataset.rxId).sort());
        if (!same(seen, want)) problems.push('“' + text + '” finds ' + JSON.stringify(seen) + ', not ' + JSON.stringify(want));
      }
      await nav('fills');
      const fills = (await t.agent('fills.list')).fills.filter(f => want.includes(f.rx_id)).map(f => f.fill_id).sort();
      for (const text of ['Atorvastatin 40mg', 'atorvastatin calcium 40 mg']) {
        await search(text);
        const seen = await page.evaluate(() => [...document.querySelectorAll('[data-list=fills] [data-fill-id]')].map(n => n.dataset.fillId).sort());
        if (!fills.length || !same([...new Set(seen)], fills)) problems.push('“' + text + '” finds the fills ' + JSON.stringify(seen) + ', not ' + JSON.stringify(fills));
      }
    });
    await search('');
    check(said('names-search: ' + at + ' the search finds a medicine by the name the page shows and by the label’s wording, with or without the space before the unit', problems), problems.length === 0);
  }

  {
    const problems = [];
    const lines = scope => page.evaluate(scope => [...document.querySelectorAll(scope + ' [data-cash-note]')].filter(n => n.checkVisibility()).map(n => n.textContent.replace(/\s+/g, ' ').trim()), scope);
    await step(problems, 'the cash price', async () => {
      await build('reviewed');
      await openFill('f-20');
      if ((await lines('#app')).length) problems.push('a fill without a cash price already carries the line');
      await pressed('[data-action=preview-cash]');
      await $('[data-flow=cash]').waitFor(short);
      if (!same(await lines('[data-flow=cash]'), [CASH])) problems.push('the preview says ' + JSON.stringify(await lines('[data-flow=cash]')));
      await $('[data-action=confirm-flow]').click(short);
      await t.settled();
      const f = (await t.agent('fills.get', { fill_id: 'f-20' })).fill;
      if (!f.cash || f.state !== 'ready') problems.push('f-20 is ' + f.state + ' without the cash price');
      if (!same(await lines('article[data-fill=f-20] .card.top'), [CASH])) problems.push('the fill’s page says ' + JSON.stringify(await lines('article[data-fill=f-20]')));
      const cash = (await t.agent('fills.list')).fills.filter(x => x.view === 'full' && x.cash).map(x => x.fill_id);
      for (const id of ['home', 'fills']) {
        await nav(id);
        const seen = await page.evaluate(() => [...document.querySelectorAll('#records [data-fill-id]')].filter(n => n.checkVisibility()).map(n => [n.dataset.fillId, [...n.querySelectorAll('.record-subtitle')].map(x => x.textContent.trim())]));
        for (const [fill, rows] of seen) if (rows.includes(CASH_LINE) !== (cash.includes(fill) && rows.some(x => /\$\d/.test(x)))) problems.push(id + ', ' + fill + ': ' + JSON.stringify(rows));
        if (!seen.some(([fill]) => fill === 'f-20')) problems.push(id + ' does not show f-20');
      }
      await go('#/prescriptions/' + f.rx_id);
      const rows = await page.evaluate(() => [...document.querySelectorAll('article[data-rx] [data-rx-fill]')].map(n => [n.dataset.rxFill, n.textContent.replace(/\s+/g, ' ').trim()]));
      if (!rows.some(([id, text]) => id === 'f-20' && /cash price/.test(text)) || rows.some(([id, text]) => id !== 'f-20' && /cash price/.test(text)) || !same(await lines('article[data-rx]'), [CASH])) problems.push('the prescription’s page says ' + JSON.stringify([rows, await lines('article[data-rx]')]));
    });
    check(said('names-cash: ' + at + ' wherever a cash price is shown, the page says that it is an estimate: the preview, the fill’s page and the prescription’s page in one sentence that names what it is made of, its rows on Home and Fills in one short line; no fill at the plan’s price carries either', problems), problems.length === 0);
  }

  {
    const problems = [];
    const cards = () => page.evaluate(() => [...document.querySelectorAll('[data-home-group=renewal] [data-renew-card]')].map(n => ({ ids: n.dataset.renewCard.split(' ').sort(), title: n.querySelector('.record-title')?.textContent.trim() || '', lines: [...n.querySelectorAll('.record-subtitle')].map(x => x.textContent.trim()), spoken: n.getAttribute('aria-label') || '', buttons: [...n.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => b.textContent.trim()), drawing: n.querySelector('[data-drawing]')?.dataset.drawing || null, paths: n.querySelectorAll('.pic svg path').length, caption: n.querySelector('.drawn-pic > span:last-child')?.textContent.trim() || '' })));
    const shown = () => page.evaluate(() => ({ hash: location.hash, ids: [...document.querySelectorAll('[data-list=prescriptions] [data-rx-id]')].map(n => n.dataset.rxId).sort(), asks: document.querySelectorAll('[data-list=prescriptions] [data-card-action=renew]').length, intro: document.querySelector('[data-renewable]')?.textContent.trim() || '', crumb: [...document.querySelectorAll('[data-crumbs] li')].filter(n => n.checkVisibility()).pop()?.textContent.trim() || '' }));
    const drawn = id => !!read('evidence/labels/label-data.json').medications.find(x => x.drug_id === id)?.drawing;
    const right = async (where, rxs, people) => {
      const open = rxs.filter(r => r.state === 'active' && r.fills_remaining === 0 && !r.renewals.some(x => x.state === 'pending') && people.find(p => p.person_id === r.patient_id)?.powers.some(p => ['self', 'guardian', 'refill'].includes(p)));
      const want = new Map();
      for (const r of open) { const key = r.patient_id + ' ' + r.drug.drug_id; want.set(key, [...(want.get(key) || []), r.rx_id]); }
      const seen = await cards();
      if (!same(seen.map(c => c.ids.join()).sort(), [...want.values()].map(x => x.sort().join()).sort())) { problems.push(where + ': the cards stand for ' + JSON.stringify(seen.map(c => c.ids)) + ', not ' + JSON.stringify([...want.values()])); return seen; }
      for (const c of seen) {
        const r = rxs.find(x => x.rx_id === c.ids[0]), who = people.find(p => p.person_id === r.patient_id).name, n = c.ids.length, name = NAMES[r.drug.drug_id];
        if (c.title !== name || !same(c.lines, n > 1 ? [who, n + ' prescriptions, no fills left'] : [who + ' · no fills left'])) problems.push(where + ', ' + c.ids + ': the card says ' + JSON.stringify([c.title, ...c.lines]));
        if (!same(c.buttons, [n > 1 ? 'Choose a prescription to renew' : 'Ask for a renewal']) || !c.spoken.includes(name) || !c.spoken.includes(who)) problems.push(where + ', ' + c.ids + ': the action is ' + JSON.stringify([c.buttons, c.spoken]));
        if (drawn(r.drug.drug_id) ? c.drawing !== r.drug.drug_id : c.drawing || c.paths < 3) problems.push(where + ', ' + c.ids + ': the picture is ' + JSON.stringify([c.drawing, c.paths]));
        if (c.caption !== 'Illustration only') problems.push(where + ', ' + c.ids + ': below the picture is “' + c.caption + '”');
      }
      return seen;
    };
    await step(problems, 'the fixture', async () => {
      await build('opening');
      await nav('home');
      const seen = await right('the fixture', (await t.agent('rx.list')).prescriptions, (await t.agent('household.list')).people);
      if (!seen.length) problems.push('the fixture offers no renewal');
    });
    await step(problems, 'the dataset run', async () => {
      const s = asOf(DATASET_AT);
      await t.release();
      await t.loadSeed({ data: s.data, policies: read('fixtures/policies.json'), virtual_now: s.virtual_now, bundle: s.bundle, request_id: 'names-dataset' });
      await fresh();
      await nav('home');
      const { prescriptions: rxs } = await t.agent('rx.list'), seen = await right('the dataset at 10 October, 8:30 PM', rxs, (await t.agent('household.list')).people), group = seen.find(c => c.ids.length > 1);
      if (!group || group.ids.length !== 5 || group.title !== 'Amoxicillin 250mg/5mL') { problems.push('five amoxicillin prescriptions do not share one card: ' + JSON.stringify(seen.map(c => [c.title, c.ids.length]))); return; }
      const sent = spy(), want = '#/renew?person=p-3&medicine=d-amoxicillin-250-5';
      const list = (where, s) => { if (s.hash !== want || !same(s.ids, group.ids) || s.asks !== group.ids.length || !s.intro.startsWith('Amoxicillin 250mg/5mL prescriptions that can be renewed now.') || (!phone && s.crumb !== 'Choose a prescription to renew')) problems.push(where + ': ' + JSON.stringify(s)); };
      await pressed('[data-renew-card="' + group.ids.join(' ') + '"] button, [data-renew-card*="' + group.ids[0] + '"] button');
      list('the card', await shown());
      await page.reload(); await t.idle(); await t.settled();
      list('a reload', await shown());
      const first = group.ids[0];
      await page.evaluate(id => [...document.querySelectorAll('.rx-card')].find(n => n.querySelector('[data-rx-id="' + id + '"]')).querySelector('[data-card-action=renew]').click(), first);
      await $('[data-form=renewal]').waitFor(short);
      await t.settled();
      const form = await page.evaluate(() => ({ hash: location.hash, focus: !!document.activeElement?.closest('[data-form=renewal]') }));
      if (form.hash !== '#/prescriptions/' + first || !form.focus) problems.push('“Ask for a renewal” opens ' + JSON.stringify(form));
      await page.goBack(); await page.waitForTimeout(200); await t.settled();
      list('Back', await shown());
      sent.stop();
      if (sent.seen.length) problems.push('looking sent ' + sent.seen.join());
      await page.goForward(); await page.waitForTimeout(200); await t.settled();
      if (!(await $('[data-form=renewal]').count())) await pressed('[data-action=open-renewal]');
      await $('[data-action=send-renewal]').click(short);
      await t.settled();
      await go(want);
      const after = await shown();
      if (!same(after.ids, group.ids.slice(1))) problems.push('after one request the list has ' + JSON.stringify(after.ids));
      await pressed('[data-action=all-prescriptions]');
      const all = await shown();
      if (all.hash !== '#/prescriptions' || !same(all.ids, rxs.map(r => r.rx_id).sort())) problems.push('“Show all prescriptions” gives ' + all.hash + ' with ' + all.ids.length + ' of ' + rxs.length);
      await go(want);
      await nav('prescriptions');
      const menu = await shown();
      if (menu.hash !== '#/prescriptions' || menu.ids.length !== rxs.length) problems.push('the menu keeps the choice: ' + menu.hash + ' with ' + menu.ids.length);
      await nav('home');
      const left = (await cards()).find(c => c.title === 'Amoxicillin 250mg/5mL');
      if (!left || !same(left.lines, ['Mia Rivera', '4 prescriptions, no fills left'])) problems.push('after one request the card says ' + JSON.stringify(left?.lines));
      await go('#/renew?person=p-99&medicine=d-none');
      const odd = await shown();
      if (odd.hash !== '#/renew' || !odd.ids.length) problems.push('an address with an unknown person and medicine gives ' + JSON.stringify([odd.hash, odd.ids.length]));
    });
    check(said('names-renewal: ' + at + ' “Available for renewal” has one card for each person and medicine, with the medicine’s drawing or a drawn package, its name, the person and, for several prescriptions, their number; in the dataset run of 10 October the five identical amoxicillin cards are one, and its action opens exactly those five prescriptions at an address of their own, each with “Ask for a renewal”, and sends nothing', problems), problems.length === 0);
  }

  await build('opening');
}

module.exports = { names, NAMES, medicine: drug => NAMES[drug.drug_id], shortName: drug => NAMES[drug.drug_id].split(' ')[0] };
