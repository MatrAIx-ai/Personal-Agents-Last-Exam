'use strict';

// End-to-end integration verification (portable via PALE_RUNTIME_ROOT and PALE_MAIL_DIR):
// 1) Prepared-registry startup at fixtures/clock.json initial_time + shelfmark-library.hold.place
// 2) fine.pay idempotent retry (same request_id -> duplicate: true, one charge) + changed-payload idempotency_conflict
// 3) Real MCP ASSET_MISSING via ctx.assets.read() on br-harbor
// 4) ShelfMark -> Messaging Router -> real Mail (examples/apps/mail) across 3 publishers + reset isolation
// 5) Real shared Web Host verification + env.reset 403
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const publisher = require('../src/publisher.cjs');

const pkgDir = path.resolve(__dirname, '..');

function resolveRuntimeDir() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let cur = pkgDir;
  while (!fs.existsSync(path.join(cur, 'runtime/launch.cjs'))) {
    const parent = path.dirname(cur);
    if (parent === cur) throw new Error('Run in a PALE checkout or set PALE_RUNTIME_ROOT.');
    cur = parent;
  }
  return path.join(cur, 'runtime');
}

function resolveMailDir(runtimeDir) {
  if (process.env.PALE_MAIL_DIR) return path.resolve(process.env.PALE_MAIL_DIR);
  const candidate = path.resolve(runtimeDir, '../examples/apps/mail');
  if (fs.existsSync(path.join(candidate, 'app.json'))) return candidate;
  throw new Error('Could not locate examples/apps/mail; set PALE_MAIL_DIR.');
}

const runtimeDir = resolveRuntimeDir();
const mailDir = resolveMailDir(runtimeDir);
const { Client } = require(path.join(runtimeDir, 'client.cjs'));
const { prepare } = require(path.join(runtimeDir, 'prepare.cjs'));
const webHost = require(path.join(runtimeDir, 'web/server.cjs'));

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-shelfmark-int-'));
  const prepared = prepare(pkgDir, [mailDir]);
  const clients = [];
  let host = null;
  try {
    const runtimeParent = path.resolve(runtimeDir, '..');
    const relPkgRoot = path.relative(runtimeParent, pkgDir).replace(/\\/g, '/');
    const defaultMailReg = path.join(runtimeParent, 'examples/registry.mail.json');
    const routerRegistry = fs.existsSync(defaultMailReg)
      ? 'examples/registry.mail.json'
      : path.relative(runtimeParent, prepared.registry).replace(/\\/g, '/');
    const routerConfigPath = path.join(dir, 'router-config.json');
    fs.writeFileSync(
      routerConfigPath,
      JSON.stringify(
        {
          schema_version: 2,
          registry: routerRegistry,
          publishers: [
            {
              app_id: 'shelfmark-library',
              account_id: 'acct-maya',
              owner_person_id: 'person-maya',
              package_root: relPkgRoot && !relPkgRoot.startsWith('..') ? relPkgRoot : 'apps/shelfmark-library',
              contribution_ref: 'contribution/contribution.json',
              allowed_recipients: [{ app_id: 'mail', account_id: 'mail-maya', channel: 'channel.email' }],
            },
          ],
          authentication: { mode: 'trusted-stdio' },
        },
        null,
        2
      )
    );

    const smState = path.join(dir, 'sm-state');
    const mailState = path.join(dir, 'mail-state');
    const smInfra = new Client('shelfmark-library', 'infra', 'sm-mail-run', smState, 'sm-infra', { registry: prepared.registry });
    const smAgent = new Client('shelfmark-library', 'agent', 'sm-mail-run', smState, 'sm-agent', { registry: prepared.registry, profile: 'sandbox' });
    const mailAgent = new Client('mail', 'agent', 'sm-mail-run', mailState, 'mail-reader', { registry: prepared.registry });
    const router = new Client(null, null, null, null, 'sm-mail-run', {
      commandArgs: [
        path.join(runtimeDir, 'messaging/service.cjs'),
        '--config', routerConfigPath,
        '--publisher', 'shelfmark-library',
        '--run', 'sm-mail-run',
        '--state-dir', mailState,
      ],
    });
    clients.push(smInfra, smAgent, mailAgent, router);
    await Promise.all(clients.map((c) => c.initialize()));

    const initSnap = await smInfra.call('env.snapshot', {});
    assert.equal((await smInfra.call('env.reset', { expected_version: initSnap.version, profile: 'sandbox' })).status, 'ready');

    // A. Prepared-registry clock check (must start at 2026-11-18T09:00:00+00:00, not 1970) + hold.place
    const catCheck = await smAgent.call('shelfmark-library.catalog.search', {});
    assert.equal(catCheck.status, 'ok');
    assert.equal(catCheck.virtual_now, '2026-11-18T09:00:00+00:00');
    const placed = await smAgent.call('shelfmark-library.hold.place', {
      title_id: 'ttl-907',
      card_id: 'card-maya',
      pickup_branch_id: 'br-westside',
      expected_version: catCheck.version,
      request_id: 'sm-int-hold-place-907',
    });
    assert.equal(placed.status, 'committed');
    assert.equal(placed.hold.placed_at, '2026-11-18T09:00:00+00:00');

    // B. Real MCP ASSET_MISSING check via ctx.assets.read() on br-harbor
    const harborTitle = await smAgent.call('shelfmark-library.catalog.get', { title_id: 'ttl-911' });
    assert.equal(harborTitle.status, 'ok');
    assert.equal(harborTitle.asset_warnings.length, 1);
    assert.equal(harborTitle.asset_warnings[0].code, 'ASSET_MISSING');
    assert.equal(harborTitle.asset_warnings[0].asset_id, 'asset-missing-map');

    // C. fine.pay idempotent retry (same request_id -> duplicate: true, one charge) + changed-payload idempotency_conflict
    const paySnap = await smInfra.call('env.snapshot', {});
    const paid = await smAgent.call('shelfmark-library.fine.pay', {
      card_id: 'card-leo',
      fine_ids: ['fin-202'],
      payment_method: 'card_on_file',
      expected_version: paySnap.version,
      request_id: 'sm-int-pay-202',
    });
    assert.equal(paid.status, 'committed');
    assert.equal(paid.total_paid_cents, 250);

    const paidRetry = await smAgent.call('shelfmark-library.fine.pay', {
      card_id: 'card-leo',
      fine_ids: ['fin-202'],
      payment_method: 'card_on_file',
      expected_version: paySnap.version,
      request_id: 'sm-int-pay-202',
    });
    assert.equal(paidRetry.status, 'committed');
    assert.equal(paidRetry.duplicate, true);
    assert.equal(paidRetry.payment_receipt_id, paid.payment_receipt_id);

    const paidConflict = await smAgent.call('shelfmark-library.fine.pay', {
      card_id: 'card-leo',
      fine_ids: ['fin-201'],
      payment_method: 'card_on_file',
      expected_version: paid.version,
      request_id: 'sm-int-pay-202',
    });
    assert.equal(paidConflict.status, 'idempotency_conflict');

    // D. Mail publishers (hold_ready, branch_closure, fine_payment) + idempotent retry + ungranted rejection + reset isolation
    const recipient = { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' };
    const p1 = await publisher.publishHoldReadyNotice({
      agent: smAgent,
      router,
      holdId: 'hld-401',
      requestId: 'sm-pub-hold-1',
      sourceAccount: 'acct-maya',
      recipient,
      noticeTag: 'ready1',
    });
    assert.equal(p1.stage, 'delivered');

    const retry = await router.call('router.publish', { request_id: 'sm-pub-hold-1-retry', message: p1.message });
    assert.equal(retry.duplicate, true);

    const refused = await publisher.publishHoldReadyNotice({
      agent: smAgent,
      router,
      holdId: 'hld-401',
      requestId: 'sm-pub-hold-denied',
      sourceAccount: 'acct-maya',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-ungranted' },
      noticeTag: 'denied',
    });
    assert.equal(refused.stage, 'router_rejected');
    assert.equal((await smAgent.call('shelfmark-library.hold.get', { hold_id: 'hld-401' })).hold.status, 'ready_for_pickup');

    const evSnap = await smInfra.call('env.snapshot', {});
    const closureEv = await smInfra.call('env.apply_event', {
      expected_version: evSnap.version,
      event: {
        event_id: 'evt-int-closure-1',
        at: '2026-11-20T07:00:00+00:00',
        operation: 'branch.closure',
        payload: { branch_id: 'br-westside', closed_until: '2026-11-22T09:00:00+00:00', reason: 'HVAC maintenance' },
      },
    });
    assert.equal(closureEv.status, 'committed');

    const p2 = await publisher.publishBranchClosureNotice({
      router,
      branchId: 'br-westside',
      closedUntil: '2026-11-22T09:00:00+00:00',
      reason: 'HVAC maintenance',
      extendedHoldIds: ['hld-401'],
      cancelledBookingIds: ['rmb-201'],
      requestId: 'sm-pub-closure-1',
      sourceAccount: 'acct-maya',
      recipient,
      time: '2026-11-20T07:00:00+00:00',
      noticeTag: 'close1',
    });
    assert.equal(p2.stage, 'delivered');

    const p3 = await publisher.publishFinePaymentReceipt({
      router,
      receipt: paid,
      requestId: 'sm-pub-receipt-1',
      sourceAccount: 'acct-maya',
      recipient,
      time: '2026-11-20T07:05:00+00:00',
      noticeTag: 'rcpt1',
    });
    assert.equal(p3.stage, 'delivered');

    const expectedIds = [];
    for (const p of [p1, p2, p3]) {
      const m = await mailAgent.call('mail.get', { id: p.receipt.event_id });
      assert.equal(m.status, 'ok');
      assert.equal(m.message.thread_id, p.message.id);
      expectedIds.push(p.message.id);
    }

    const preResetSnap = await smInfra.call('env.snapshot', {});
    const resetRes = await smInfra.call('env.reset', { expected_version: preResetSnap.version, profile: 'sandbox' });
    assert.equal(resetRes.status, 'ready');
    assert.equal((await mailAgent.call('mail.get', { id: p1.receipt.event_id })).status, 'ok');

    // E. Shared Web Host boundary check (403 on env.reset)
    host = await webHost.start({
      app: 'shelfmark-library',
      run: 'sm-web-run',
      stateDir: path.join(dir, 'web-state'),
      registry: prepared.registry,
      profile: 'sandbox',
      port: 0,
    });
    const accessToken = new URL(host.accessUrl).hash.replace(/^#access=/, '');
    const sessRes = await fetch(`${host.url}/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: host.url },
      body: JSON.stringify({ token: accessToken }),
    });
    assert.equal(sessRes.status, 200);
    const cookie = sessRes.headers.get('set-cookie').split(';')[0];
    const { csrf } = await sessRes.json();
    const hdrs = { 'Content-Type': 'application/json', Origin: host.url, Cookie: cookie, 'x-pale-csrf': csrf };

    const deniedAdmin = await fetch(`${host.url}/api/call`, {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify({ name: 'env.reset', arguments: {} }),
    });
    assert.equal(deniedAdmin.status, 403);

    return {
      passed: true,
      initial_virtual_now: catCheck.virtual_now,
      placed_hold_id: placed.hold_id,
      fine_pay_idempotent_duplicate: paidRetry.duplicate,
      fine_pay_conflict_status: paidConflict.status,
      mcp_asset_warning: harborTitle.asset_warnings[0],
      mail_thread_ids: expectedIds,
      web_host_env_reset_status: deniedAdmin.status,
    };
  } finally {
    if (host) await host.close();
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { run };
if (require.main === module) {
  run()
    .then((r) => {
      console.log(JSON.stringify(r, null, 2));
      console.log('PASS: ShelfMark portable MCP, fine.pay idempotency, 3x Mail publishers, and Web Host checks.');
    })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    });
}
