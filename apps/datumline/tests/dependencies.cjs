'use strict';
const fs = require('fs'),
  path = require('path'),
  assert = require('node:assert/strict');
const { session } = require('./run.cjs');
session(
  true,
  async ({ root, registry, stateDir, run, agent, client, write, event, record, save, snap, clock }) => {
    const repo = path.resolve(__dirname, '../../..');
    async function personal(id, runId = run) {
      const infra = await client(id, 'infra', runId),
        a = await client(id, 'agent', runId),
        { snapshot, version } = await infra.call('env.snapshot');
      const data = {
        account_id: id + '-marcus',
        owner_person_id: 'person-marcus',
        ...{
          mail: { address: 'marcus@example.test', messages: [] },
          calendar: { calendar_id: 'coast', timezone: 'America/Los_Angeles', events: [] },
          notes: { notes: [] },
        }[id],
      };
      const r = await infra.call('env.load_seed', {
        expected_version: version,
        data,
        binding: require('../fixtures/binding.json'),
        virtual_now: clock,
        request_id: 'seed-' + id,
      });
      assert.equal(r.status, 'ready', JSON.stringify(r));
      record(id + ' baseline', { runId, data, version: r.version });
      return { a, infra, version: r.version };
    }
    const n = await personal('notes'),
      c = await personal('calendar'),
      m = await personal('mail');
    const note = await write(
      n.a,
      'notes.create',
      {
        title: 'Sloop clearance card',
        body: JSON.stringify({ keel_ft: 1.6, air_draft_ft: 46, bridge_mllw_ft: 51.6 }),
      },
      n.version,
    );
    const list = await n.a.call('notes.list', { query: 'Sloop' });
    assert.equal(list.items[0].id, note.id);
    const card = await n.a.call('notes.get', { id: note.id });
    record('notes.get', { card });
    const dims = JSON.parse(card.item.body),
      station_id = '9414290';
    const profile = await write(
      agent,
      'datumline.profile.upsert',
      {
        profile_key: 'notes-sloop',
        min_water_mllw_ft: dims.keel_ft,
        max_water_mllw_ft: +(dims.bridge_mllw_ft - dims.air_draft_ft).toFixed(2),
        min_duration_minutes: 30,
        require_live_anomaly_check: true,
      },
      (await snap()).version,
    );
    const profile_id = profile.profile.profile_id;
    async function safe(day) {
      const q = { station_id, profile_id, range_start: day + 'T00:00:00Z', range_end: day + 'T23:59:00Z' };
      const r = await agent.call('datumline.windows.compute', q);
      assert(r.windows.length);
      record('datumline.windows.compute', { q, result: r });
      const { planned_start, planned_end } = r.windows[0];
      return { planned_start, planned_end };
    }
    let p = await write(
      agent,
      'datumline.plan.create',
      { station_id, profile_id, label: 'Corte Madera Fixed Span Crossing', ...(await safe('2026-11-20')) },
      profile.version,
    );
    const plan_id = p.plan.plan_id;
    async function sync(seq) {
      const r = await agent.call('datumline.plan.export_ics', { plan_id });
      const imported = await write(c.a, 'calendar.import_ics', { text: r.ics }, c.version);
      c.version = imported.version;
      const actual = await c.a.call('calendar.get', { id: imported.id }),
        x = actual.event;
      assert.equal(x.uid, plan_id + '@datumline.test');
      assert.equal(x.sequence, seq);
      assert.equal(x.start, p.plan.planned_start);
      assert.equal(x.end, p.plan.planned_end);
      assert.match(x.location, /slack UTC [0-9]{8}T[0-9]{6}Z/);
      assert(x.title.includes('MLLW min/max margins') && x.location.includes(station_id + ' slack UTC'));
      record('calendar.get', { actual });
      return imported.id;
    }
    const id = await sync(0);
    await event('anomaly.forecast_issued', {
      station_id,
      issued_at: clock,
      valid_from: '2026-11-20T00:00:00Z',
      valid_until: '2026-11-20T23:59:00Z',
      offset_ft: 1.65,
    });
    const flagged = (await agent.call('datumline.plans.list')).plans.at(-1);
    assert.equal(flagged.breach_kind, 'max_water_exceeded');
    record('flagged', { flagged });
    const out = await agent.call('datumline.notices.list'),
      message = out.notices.find((x) => x.subject === plan_id);
    record('datumline.notices.list', { message });
    async function router(runId, granted = true) {
      const file = path.join(root, 'router-' + runId + '.json');
      fs.writeFileSync(
        file,
        JSON.stringify({
          schema_version: 2,
          registry: path.relative(repo, registry),
          publishers: [
            {
              app_id: 'datumline',
              account_id: 'datumline-marcus',
              owner_person_id: 'person-marcus',
              package_root: 'apps/datumline',
              contribution_ref: 'contribution/contribution.json',
              allowed_recipients: granted
                ? [{ app_id: 'mail', account_id: 'mail-marcus', channel: 'channel.email' }]
                : [],
            },
          ],
          authentication: { mode: 'trusted-stdio' },
        }),
      );
      const r = await client(null, null, runId, {
        commandArgs: [
          path.join(repo, 'runtime/messaging/service.cjs'),
          '--config',
          file,
          '--publisher',
          'datumline',
          '--run',
          runId,
          '--state-dir',
          stateDir,
        ],
      });
      return async (request_id, msg = message) => {
        const result = await r.call('router.publish', { request_id, message: msg });
        record('router.publish', { runId, request_id, result });
        return result;
      };
    }
    const send = await router(run);
    const missing = structuredClone(message);
    missing.data.recipient.id = 'person-missing';
    assert.equal((await send('missing', missing)).code, 'recipient_unavailable');
    const deniedBox = await personal('mail', 'denied'),
      deny = await router('denied', false);
    assert.equal((await deny('denied')).code, 'recipient_not_authorized');
    assert.equal((await deniedBox.infra.call('env.snapshot')).snapshot.data.messages.length, 0);
    assert.equal((await m.infra.call('env.snapshot')).snapshot.data.messages.length, 0);
    const delivered = await send('first');
    assert.equal(delivered.status, 'committed', JSON.stringify(delivered));
    const retry = await send('retry');
    assert(retry.duplicate && retry.event_id === delivered.event_id);
    const mail = await m.a.call('mail.get', { id: delivered.event_id });
    assert.equal(mail.message.subject, message.data.content.title);
    assert.equal(mail.message.thread_id, message.id);
    assert.equal(mail.message.folder, 'inbox');
    assert.equal((await m.infra.call('env.snapshot')).snapshot.data.messages.length, 1);
    record('mail.get', { mail });
    p = await write(agent, 'datumline.plan.update', { plan_id, ...(await safe('2026-11-21')) }, out.version);
    assert.equal(await sync(1), id);
    await write(
      n.a,
      'notes.update',
      { id: note.id, patch: { body: card.item.body + '\nVerified ' + plan_id + ' ' + p.plan.planned_start } },
      note.version,
    );
    const updated = await n.a.call('notes.get', { id: note.id });
    assert(updated.item.body.includes(p.plan.planned_start));
    record('notes.get', { updated });
    // Fault injection in a disposable run: force a genuine Router receipt I/O error after receiver commit.
    const fault = await personal('mail', 'fault'),
      lose = await router('fault');
    fs.mkdirSync(path.join(stateDir, 'fault', 'messaging.receipts.jsonl'));
    const unknown = await lose('lost');
    assert(unknown.status === 'unknown' && unknown.stop_run);
    const status = await fault.infra.call('env.event_status', { event_id: unknown.event_id });
    const inbox = await fault.a.call('mail.get', { id: unknown.event_id });
    assert(status.receipt.status === 'committed' && inbox.message.subject === mail.message.subject);
    record('reconcile', { status, inbox });
    assert((await lose('halt')).stop_run);
    assert.equal((await agent.call('datumline.notices.list')).notices.length, out.notices.length);
    save('dependencies');
    console.log('PASS Mail Calendar Notes, missing, denied, duplicate and unknown');
  },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
