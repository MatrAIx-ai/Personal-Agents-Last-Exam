'use strict';
// Every page and dialog of one person as text, in the order a reader meets them: node read-pages.cjs USER OUT [pages-only]
// For each page: its text, its fields with their values and choices, its titles and labels, and the words of its charts; then each control that opens
// a dialog or changes the page, with the dialog's tabs and first row; then the coach's five answers; at the end the console errors and every request
// that left the App. Controls that save, delete or leave are not pressed, but for
// the glass on the water card: its label is a plus sign, so a full reading logs one glass. Run by read-pages.sh; read by a reader and by rendered-wording.py.
const fs = require('node:fs'), path = require('node:path');
const A = '/repo/apps/morselog';
const {startMorselog} = require(A + '/tests/browser/support/host.cjs'), {launch, openPage, idle, visit} = require(A + '/tests/browser/support/browser.cjs');
const ix = require(A + '/seeds/index.json').users, [user, out, only] = process.argv.slice(2);
const u = ix.find(x => x.id === user), seed = JSON.parse(fs.readFileSync(A + '/seeds/' + u.file, 'utf8'));
const live = (seed.entries || []).filter(e => !e.history || e.history.at(-1).change !== 'deleted');
const on = (list, f) => [...new Set((list || []).map(f).filter(Boolean))].sort();
const last = u.last_day, days = new Set(['2026-11-18', last]);
const withEx = on(seed.exercise, x => x.date).at(-2), withFast = on(seed.fasts, x => (x.start_at || '').slice(0, 10)).at(-2), withNote = on(seed.days.filter(d => d.note), d => d.date).at(-2), withWater = on(seed.water, w => w.date).at(-2), empty = '2025-02-16';
const per = (seed.periods || []).at(-2);
for (const d of [withEx, withFast, withNote, withWater, empty, per && per.start, user.includes('maya') && '2026-11-16']) if (d) days.add(d);
const act = k => (seed[k] || []).filter(x => x.status === undefined || x.status === 'active').map(x => x.id);
const rc = act('recipes').slice(0, 2), cf = act('custom_foods').slice(0, 2), sm = act('saved_meals').slice(0, 1), gr = (seed.grants || []).map(g => g.id), oldDay = live.map(e => e.date).sort()[Math.floor(live.length / 3)];
const P = ['/dashboard', ...[...days].map(d => '/diary/' + d), '/trends/charts', '/trends/charts?days=365', '/trends/report', '/trends/report?from=' + (oldDay || last) + '&to=' + last, '/trends/print', '/trends/snapshots', '/foods/meals', ...sm.map(x => '/foods/meals?meal=' + x), '/foods/recipes', '/foods/recipes/new',
  ...rc.flatMap(x => ['/foods/recipes/' + x, '/foods/recipes/' + x + '/edit']), '/foods/custom', ...cf.map(x => '/foods/custom/' + x), '/foods/repeat', '/foods/suggest', '/foods/suggest?date=' + last, '/foods/finder', '/foods/search', '/foods/search?q=soup', '/foods/search?q=zzzz',
  '/targets', '/targets?date=' + oldDay, '/more/macros', '/more/fasting', '/more/display', '/more/devices', '/more/sharing', ...gr.map(g => '/more/sharing/preview/' + g), '/more/referrals', '/more/account', '/plans', '/support',
  ...['privacy', 'terms', 'blog', 'forums', 'support', 'sources', 'morselog'].map(x => '/about/' + x), '/login', '/signup', '/password', '/foods/custom/cf-9999', '/no-such-page'];
const READ = () => {
  const d = [...document.querySelectorAll('dialog[open]')].at(-1), m = d || document.querySelector('#page') || document.body;
  const f = [...m.querySelectorAll('input,textarea,select')].filter(x => x.getClientRects().length).map(x => '[' + ((x.labels && x.labels[0] ? x.labels[0].innerText : x.getAttribute('aria-label') || x.placeholder || x.name) || '').replace(/\s+/g, ' ') + ': ' + (x.type === 'checkbox' || x.type === 'radio' ? x.checked : x.tagName === 'SELECT' ? [...x.options].map(o => (o.selected ? '*' : '') + o.text).join(' | ') : x.value + (x.placeholder ? ' (' + x.placeholder + ')' : '')) + ']');
  const t = [...m.querySelectorAll('[title],[aria-label]')].filter(x => x.getClientRects().length).map(x => x.title || x.getAttribute('aria-label')).filter(Boolean);
  const svg = [...m.querySelectorAll('svg text')].map(x => x.textContent);
  return m.innerText + '\nFIELDS ' + [...new Set(f)].join(' ') + '\nTITLES ' + [...new Set(t)].join(' ; ') + (svg.length ? '\nCHART ' + svg.join(' ') : '');
};
(async () => {
  const host = await startMorselog({user}), browser = await launch(), ctx = await browser.newContext({viewport: {width: 1400, height: 1000}}), page = await openPage(ctx);
  const fh = fs.createWriteStream(out), rd = async t => fh.write('\n===== ' + t + '\n' + (await page.evaluate(READ)).split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n') + '\n');
  await page.goto(host.accessUrl); await idle(page);
  const unfold = async () => { for (let k = 0; k < 4; k++) { const n = await page.evaluate(() => { const q = [...document.querySelectorAll('#page details:not([open]), dialog[open] details:not([open])')]; q.forEach(e => { e.open = true; }); return q.length; }); if (!n) break; await idle(page); } };
  const seen = new Set(), SKIP = /^(save|log out|remove|delete|log items|log it|undo|print|copy|download|dismiss|×|close|restore|archive|accept|decline|end |stop|add to diary|retry|sign|continue|\+ ?\d|add [\d,.]+ (fl oz|ml))/i;
  const inDialog = async name => {                     // tabs, then the first choice of a picker
    await unfold(); await rd(name);
    for (let i = 0; i < 14; i++) {
      const tabs = page.locator('dialog[open]').last().locator('[role=tab]:visible'); if (i >= await tabs.count()) break;
      const t = (await tabs.nth(i).innerText().catch(() => '')).trim(); if (!t) continue;
      await tabs.nth(i).click({timeout: 2500}).catch(() => {}); await idle(page); await unfold(); await rd(name + ' > ' + t);
    }
    const pick = page.locator('dialog[open]').last().locator('tbody tr:visible, .pick:visible, .measure:visible').first();
    if (await pick.count()) { await pick.click({timeout: 2500}).catch(() => {}); await idle(page); await unfold(); await rd(name + ' > first row'); }
  };
  for (const at of P) {
    try {
      await visit(page, host.url, at); await unfold(); await rd(at);
      if (only) continue;
      const btn = () => page.locator('#page button:visible, #page a[href*="add="]:visible, #page a[href*="open="]:visible');
      for (let i = 0, n = await btn().count(); i < n && i < 90; i++) {
        const b = btn().nth(i), t = ((await b.innerText({timeout: 1000}).catch(() => '')) || (await b.getAttribute('aria-label', {timeout: 1000}).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
        const key = (at.startsWith('/diary') ? '/diary' : at.split('?')[0].replace(/(cf|rcp|share|meal)-\d+/, '$1')) + '|' + t.replace(/\d+/g, '#').slice(0, 40);
        if (!t || SKIP.test(t) || seen.has(key) || !await b.isEnabled().catch(() => false)) continue;
        seen.add(key); const url = page.url();
        await b.click({timeout: 2500}).catch(() => {}); await idle(page);
        if (await page.locator('dialog[open]').count()) {
          await inDialog(at + ' > ' + t);
          for (let k = 0; k < 4 && await page.locator('dialog[open]').count(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); const d = page.locator('dialog[open] button', {hasText: /^(Discard|Leave)/i}).first(); if (await d.count()) await d.click().catch(() => {}); }
        } else if (page.url() === url) { await unfold(); await rd(at + ' > ' + t + ' (in place)'); }
        if (page.url() !== url || await page.locator('dialog[open]').count()) { await page.goto('about:blank'); await visit(page, host.url, at); await unfold(); }
      }
    } catch (e) { fh.write('\n(problem: ' + at + ' ' + String(e).split('\n')[0] + ')\n'); await page.goto('about:blank').catch(() => {}); }
  }
  try {
    await page.goto('about:blank'); await visit(page, host.url, '/dashboard?open=coach');
    for (let i = 0; i < 5; i++) { await page.locator('.coach-ask').nth(i).click(); await idle(page); await page.waitForFunction(() => !/Reading your diary/.test(document.querySelector('.coach-log').innerText)); }
    await rd('/dashboard?open=coach > the five answers');
  } catch (e) { fh.write('\n(problem: coach ' + String(e).split('\n')[0] + ')\n'); }
  fh.write('\n===== console errors\n' + page.morselog.errors.join('\n') + '\n===== strays\n' + page.morselog.strays.join('\n') + '\n');
  await new Promise(r => fh.end(r)); await browser.close(); await host.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
