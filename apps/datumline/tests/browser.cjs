'use strict';
const assert = require('node:assert/strict'),
  path = require('path'),
  { chromium } = require('playwright');
const { session } = require('./run.cjs');
session(false, async ({ agent, infra, clock, registry, stateDir, run, record, event, snap, save }) => {
  const host = await require('../../../runtime/web/server.cjs').start({
    app: 'datumline',
    registry,
    stateDir,
    run,
    profile: 'sandbox',
  });
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const loc = (s) => page.locator(s);
  const ready = async () => page.waitForSelector('main[data-version]:not([inert]) a');
  const click = async (s) => {
    await loc(s).first().click();
    await ready();
  };
  const go = async (route, target) => {
    await page.goto(host.url + '/#/' + route);
    await page.waitForSelector(target);
    await ready();
  };
  const step = async (name, target) => {
    if (target) await loc(target).first().scrollIntoViewIfNeeded();
    const file = 'workflow/' + name + '.jpg';
    await page.screenshot({ path: path.join(__dirname, '../evidence', file), quality: 79 });
    const { version, snapshot } = await snap();
    const last = snapshot.audit.filter((x) => x.state_changed || x.decision === 'deny').at(-1);
    record(name, {
      file,
      route: new URL(page.url()).hash,
      version,
      last,
      feedback: await loc('#message').innerText(),
      visibleVersion: await loc('main').getAttribute('data-version'),
    });
    console.log(name, await loc('#message').innerText());
  };
  const button = (cmd, id) => 'button[data-cmd="' + cmd + '"][data-id="' + id + '"]';
  const put = (f, n, v) => loc('#' + f + ' [name="' + n + '"]').fill(v);
  const check = async (q) =>
    assert((await loc('#message').innerText()).includes(q), await loc('#message').innerText());
  const read = async (name) => agent.call('datumline.' + name);
  const latest = async () => {
    const p = (await read('plans.list')).plans.at(-1);
    record('plans.list', { p });
    return p;
  };
  try {
    await page.goto(host.accessUrl);
    await ready();
    await step('W1-01-directory');
    await loc('#filter').fill('9414290');
    await step('W1-02-filter');
    await click('#results a');
    await page.waitForSelector('.three');
    await step('W1-03-station');
    await go('station/9414290/water-levels', '.level');
    await loc('[name=datum]').selectOption('MHHW');
    await click('#plot .primary');
    await page.waitForSelector('main[data-route*="MHHW"]');
    await ready();
    await loc('svg').press('ArrowRight');
    await step('W1-04-residual', '.chart');
    await page.reload();
    await ready();
    assert.equal(await loc('[name=datum]').inputValue(), 'MHHW');
    await step('W1-05-reload');
    await loc('[name=station_id]').selectOption('9414792');
    await loc('[name=datum]').selectOption('NAVD88');
    await click('#plot .primary');
    await page.waitForSelector('#message.error');
    await check('datum_not_supported');
    await step('W1-06-unsupported');
    await go('station/9414290/predictions', '.instrument');
    await step('W1-07-extrema', '.data');
    await go('currents', '.current');
    await step('W1-08-turns', '.data:last-child');
    await go('planner', '#profile');
    await step('W2-01-profiles');
    await put('profile', 'profile_key', 'bridge');
    await put('profile', 'label', 'Bridge passage');
    await put('profile', 'min_water_mllw_ft', '7');
    await click('#profile .primary');
    await check('impossible_clearance_bounds');
    await step('W2-02-invalid');
    await put('profile', 'min_water_mllw_ft', '1.6');
    await put('profile', 'max_water_mllw_ft', '5.6');
    await loc('#profile [name=require_live_anomaly_check]').check();
    await step('W2-03-edit');
    await click('#profile .primary');
    await check('Saved');
    await page.reload();
    await ready();
    const profile = (await read('profiles.list')).profiles.at(-1);
    assert.equal(profile.profile_key, 'bridge');
    record('profiles.list', { profile });
    await step('W2-04-persisted');
    await loc('#window [name=profile_id]').selectOption(profile.profile_id);
    await step('W3-01-search', '#window');
    await click('#window .primary');
    await step('W3-02-windows', '#windows');
    await click(button('use', 1));
    await step('W3-03-preview', '#trip');
    await click('#trip .primary');
    await check('Saved');
    const plan = await latest(),
      pid = plan.plan_id;
    assert.equal(plan.profile_id, profile.profile_id);
    await page.reload();
    await ready();
    await step('W3-04-persisted', button('Edit trip', pid));
    const file = page.waitForEvent('download');
    await click(button('Export ICS', pid));
    assert.equal(
      require('fs').readFileSync(await (await file).path(), 'utf8'),
      (await agent.call('datumline.plan.export_ics', { plan_id: pid })).ics,
    );
    await step('W3-05-export', button('Export ICS', pid));
    await put('watch', 'watch_key', 'swell');
    await put('watch', 'label', 'Bay surge');
    await step('W4-01-watch', '#watch');
    await click('#watch .primary');
    await check('Saved');
    await step('W4-02-active', '#watch');
    const station_id = '9414290';
    await event('anomaly.forecast_issued', {
      station_id,
      issued_at: clock,
      valid_from: plan.planned_start,
      valid_until: plan.planned_end,
      offset_ft: 1.65,
    });
    await click('#refresh');
    assert.equal((await latest()).status, 'flagged_unsafe');
    await step('W4-03-unsafe', button('Edit trip', pid));
    const alert = (await read('watches.list')).episodes.find((x) => x.watch_id === 'watch-15');
    assert(alert);
    await step('W4-04-episode', button('Acknowledge', alert.episode_id));
    await click(button('Acknowledge', alert.episode_id));
    await step('W4-05-acknowledged', '#Alerts');
    await click(button('Edit trip', pid));
    await click('#trip .primary');
    await check('window_clearance_violated');
    await step('W4-06-blocked');
    await put('trip', 'planned_start', '2026-11-20T17:00');
    await put('trip', 'planned_end', '2026-11-20T18:00');
    await step('W6-01-reschedule', '#trip');
    await click('#trip .primary');
    await check('Saved');
    assert.equal((await latest()).ics_sequence, 1);
    await step('W6-02-moved', button('Edit trip', pid));
    await click(button('Edit trip', pid));
    await step('W5-01-start', '#trip');
    await event('station.sensor_outage', { station_id, sensor_status: 'degraded_harmonic_only' });
    await click('#trip .primary');
    await check('stale_version');
    await step('W5-02-stale');
    await click('#refresh');
    await step('W5-03-degraded', button('Edit trip', pid));
    await click(button('Edit trip', pid));
    await click('#trip .primary');
    await check('live_gauge_unavailable');
    await step('W5-04-blocked');
    await event('station.sensor_outage', { station_id, sensor_status: 'operational' });
    await click('#refresh');
    await click(button('Edit trip', pid));
    await click('#trip .primary');
    await check('Saved');
    await page.reload();
    await ready();
    assert.equal((await latest()).status, 'revalidated');
    await step('W5-05-restored', button('Edit trip', pid));
    await click(button('Archive', profile.profile_id));
    await check('Saved');
    assert.equal((await latest()).profile_snapshot.status, 'active');
    await step('W6-03-archived', '#Profiles');
    await click(button('Cancel trip', pid));
    await check('Saved');
    await page.reload();
    await ready();
    assert.equal((await latest()).status, 'cancelled');
    await step('W6-04-cancelled', button('Cancel trip', pid));
    await click(button('Cancel trip', pid));
    await check('plan_already_terminal');
    await step('W6-05-terminal');
    await click(button('Pause', 'watch-15'));
    await check('Saved');
    await page.reload();
    await ready();
    await step('W4-07-paused', button('Resume', 'watch-15'));
    const replay = require('../fixtures/events/nov_dec_2026.json');
    const batch = replay.find((x) => x.payload.station_id === station_id && x.payload.readings);
    const advisory = replay.find((x) => x.payload.advisory_id);
    await event('gauge.observation_batch', batch.payload, batch.at);
    await click('#refresh');
    await click(button('Resume', 'watch-15'));
    assert.equal((await read('watches.list')).episodes.filter((e) => e.watch_id === 'watch-15').length, 1);
    await step('W4-08-resumed', button('Pause', 'watch-15'));
    await go('station/9414290/water-levels', '.level');
    await step('W4-09-batch', '.chart');
    await event('advisory.upserted', advisory.payload, advisory.at);
    await click('#refresh');
    const a = await agent.call('datumline.advisories.list', { station_id });
    assert.equal(a.advisories[0].id, advisory.payload.id);
    await click('main details summary');
    await step('W4-10-advisory', 'main details summary');
    await go('planner', '#profile');
    await click(button('Cancel trip', 'plan-2'));
    await check('plan_already_terminal');
    await step('W6-06-completed', button('Cancel trip', 'plan-2'));
    const denied = await page.context().request.get(host.url + '/session');
    const res = await page
      .context()
      .request.post(host.url + '/api/call', {
        headers: { 'x-pale-csrf': (await denied.json()).csrf },
        data: { name: 'env.snapshot', arguments: {} },
      });
    assert.equal(res.status(), 403);
    assert.deepEqual(errors, []);
    record('boundary', { infraDenied: res.status(), errors, chrome: browser.version() });
    save('browser');
  } finally {
    await browser.close();
    await host.close();
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
