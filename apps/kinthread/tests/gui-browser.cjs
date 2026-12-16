'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright');
const packages = require('../scripts/package-paths.cjs');
const {Client} = require(path.join(packages.runtime, 'client.cjs'));
const { startDemo } = require('../gui/demo.cjs');

async function run() {
  const host = await startDemo();
  const client = (role) =>
    new Client('kinthread', role, host.run, host.stateDir, 'kinthread-browser-check', {
      registry: host.registry
    });
  const agent = client('agent'),
    infra = client('infra');
  let browser;
  try {
    await Promise.all([agent.initialize(), infra.initialize()]);
    browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, timezoneId: 'Asia/Tokyo' });
    page.setDefaultTimeout(12000);
    const errors = [];
    const covered = new Set();
    page.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/call') covered.add(r.postDataJSON().name);
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname);
    });
    // Observe write receipts from the authenticated host.
    let lastWrite;
    await page.exposeFunction('recordWrite', (request, result) => {
      lastWrite = { request, result };
    });
    await page.addInitScript(() => {
      const request = window.fetch;
      window.fetch = async (...params) => {
        const response = await request(...params);
        if (params[0] === '/api/call') {
          const payload = JSON.parse(params[1].body);
          if (payload.arguments.request_id) {
            const { status, version, message, grant_id, item_id, duplicate } = await response.clone().json();
            await window.recordWrite(payload, { status, version, message, grant_id, item_id, duplicate });
            if (window.dropNextReply) {
              window.dropNextReply = false;
              throw new TypeError('The response was interrupted.');
            }
          }
        }
        return response;
      };
    });
    const root = path.resolve(process.env.KINTHREAD_GUI_ARTIFACTS || path.join(__dirname, '../../..', '.artifacts/kinthread-gui'));
    fs.mkdirSync(root, { recursive: true });
    const shots = (name) => page.screenshot({ path: path.join(root, name + '.png') });
    const receipts = [];
    const snap = async () => (await infra.call('env.snapshot')).snapshot;
    const clock = new Date((await snap()).virtual_now);
    await page.clock.setFixedTime(new Date('2035-07-04T00:00:00Z'));
    const read = async (name, args = {}) => {
      const r = await agent.call('kinthread.' + name, args);
      assert.equal(r.status, 'ok', name);
      return r;
    };
    const family = { group_id: 'grp-osei-care' },
      school = { group_id: 'grp-harbor-pta' },
      friends = { group_id: 'grp-friday' };
    const base = '/groups/' + family.group_id;
    const dialog = page.getByRole('dialog');
    const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const see = (text, scope = page) => scope.getByText(text, { exact: true }).first().waitFor();
    const visible = (selector) => page.locator(selector).first().waitFor();
    const go = async (route) => {
      await page.goto(host.url + route);
      await visible('.shell');
    };
    const reload = async () => {
      await page.reload();
      await visible('.shell');
    };
    const drawer = page.locator('.drawer');
    const modalConfirm = async (label, submit = label) => {
      await click(label);
      await button(submit, dialog).click();
    };
    async function write(name, perform, status = 'committed') {
      lastWrite = null;
      await page.evaluate(() => { window.__kinthreadDocument = window.__kinthreadDocument || {}; });
      const oldDrawer = await drawer.elementHandle();
      await perform();
      if (status !== 'committed') await page.locator('.error:not(:empty)').waitFor();
      else if (name === 'vault.reveal') await page.locator('.clear-value').waitFor();
      else {
        await page.waitForFunction(node => !node.isConnected, oldDrawer);
        await see('Saved', page.locator('.toast'));
      }
      assert.equal(await page.evaluate(() => typeof window.__kinthreadDocument === 'object'), true, 'in-place update kept the document');
      assert.equal(lastWrite.request.name, 'kinthread.' + name);
      const request = lastWrite.request.arguments,
        r = lastWrite.result;
      assert.equal(r.status, status, name + ' ' + (r.message || ''));
      assert.ok(request.expected_version && request.request_id);
      receipts.push({ name, status, version: r.version, request_id: request.request_id });
      return r;
    }
    async function refusal(name, perform, status, text) {
      const before = await snap();
      await write(name, perform, status);
      await see(text, dialog);
      if (status === 'vault_access_denied') await shots('06b-reveal-refused');
      assert.deepEqual((await snap()).data, before.data);
      await button('Cancel', dialog).click();
      await reload();
    }
    const fit = async () =>
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Horizontal overflow at ' + page.url()
      );
    await page.goto(host.accessUrl);
    await visible('.intro');
    assert.equal(new URL(page.url()).hash, '');
    assert.equal(await page.locator('.chat-row').count(), 3);
    await shots('01-chats');
    for (const filter of ['Admin', 'Vault access']) {
      await click(filter);
      assert.equal(await page.locator('.chat-row').count(), 1);
      assert.match(await page.locator('.chat-row').innerText(), /Osei Family Care/);
    }
    await click('All');
    await page.getByRole('searchbox').fill('absent group');
    await see('No groups found');
    await page.getByRole('searchbox').fill('');
    await page.locator('.chat-row').filter({ hasText: 'Osei Family Care' }).click();
    await visible('.timeline');
    assert.ok(await page.getByPlaceholder('Type a message').isDisabled());
    assert.equal(
      await page.locator('.system-line').count(),
      (await read('activity.list', family)).items.length
    );
    await shots('02-activity');
    await page.getByRole('link', { name: 'Group info', exact: true }).click();
    await visible('.switch-row');
    await shots('03-info');
    const toggle = page.getByRole('switch', { name: 'Announce profile changes' });
    assert.ok(await button('Save changes').isDisabled());
    await toggle.uncheck();
    await toggle.check();
    assert.ok(await button('Save changes').isDisabled());
    await toggle.uncheck();
    await button('Save changes').scrollIntoViewIfNeeded();
    const scroll = () => page.evaluate(() => ['.timeline', '.drawer-body', '.chats'].map(s => document.querySelector(s).scrollTop));
    await page.locator('.timeline').evaluate(node => { node.scrollTop = 70; });
    const positions = await scroll();
    await write('groups.settings.update', () => click('Save changes'));
    assert.deepEqual(await scroll(), positions);
    assert.equal((await read('groups.get', family)).group.settings.announce_profile_changes, false);
    assert.equal(await toggle.isChecked(), false);
    await see('Today', page.locator('.timeline'));
    await drawer.getByText('Group admin', { exact: true }).last().click();
    await visible('details[open]');
    const openPositions = await scroll();
    const advanced = await infra.call('env.advance_time', {
      virtual_now: new Date(+clock + 86400000).toISOString(),
      expected_version: (await read('groups.list')).version,
      request_id: randomUUID()
    });
    assert.equal(advanced.status, 'committed');
    await see('Yesterday', page.locator('.timeline'));
    await visible('details[open]');
    assert.deepEqual(await scroll(), openPositions);
    const search = page.getByRole('searchbox', {name: 'Find members'});
    for (const term of ['OSEI', 'mercy', 'mercy-osei', '@mercy', 'MERCY OSEI', 'Ｍｅｒｃｙ']) {
      await search.fill(term);
      await drawer.locator('.person-row').filter({hasText: '@mercy-osei'}).waitFor();
    }
    await drawer.locator('.person-row').filter({ hasText: '@mercy-osei' }).click();
    await see('MO', drawer.locator('.identity'));
    assert.ok((await page.locator('.history-row .avatar').count()) > 1);
    assert.ok(await button('Change role').isDisabled());
    await page.getByLabel('Group role').selectOption('member');
    await write('roles.set', () => click('Change role'));
    assert.equal((await read('members.get', { ...family, person_id: 'person-mercy' })).member.role, 'member');
    assert.equal(await page.getByLabel('Group role').inputValue(), 'member');
    await page.getByRole('link', { name: 'All members' }).click();
    await click('Add member');
    await dialog.getByLabel('Contact').selectOption('person-ines');
    await write('members.add', () => button('Add member', dialog).click());
    assert.equal(
      (await read('members.get', { ...family, person_id: 'person-ines' })).member.membership,
      'member'
    );
    await drawer.locator('.person-row').filter({ hasText: '@ines-calder' }).click();
    await click('Remove member');
    await shots('04-membership-confirm');
    await button('Cancel', dialog).click();
    assert.equal(
      (await read('members.get', { ...family, person_id: 'person-ines' })).member.membership,
      'member'
    );
    await write('members.remove', () => modalConfirm('Remove member'));
    assert.equal(
      (await read('members.get', { ...family, person_id: 'person-ines' })).member.membership,
      'removed'
    );
    await drawer.getByText(/Removed from the group/).waitFor();
    assert.equal(await drawer.locator('.identity .badge').count(), 0);
    await go(base + '/info?member=missing');
    await see('Member not found', drawer);
    await visible('.sidebar');

    await go('/groups/' + school.group_id + '/info');
    await page.getByLabel('Month', {exact: true}).fill('2026-07');
    await see('Lotus Festival', drawer);
    await page.getByRole('searchbox', { name: 'Find members' }).fill('Priya Shah');
    assert.ok(await button('Save changes').isDisabled());
    assert.ok(await button('Add member').isDisabled());
    await page.waitForFunction(() => document.querySelectorAll('.person-row').length === 2);
    await drawer.locator('.person-row').first().click();
    await visible('.comparison');
    assert.equal(await page.locator('.comparison').count(), 3);
    await shots('05-identity');
    for (const label of ['Change role', 'Remove member', 'Transfer ownership']) assert.ok(await button(label).isDisabled());

    await page.getByRole('link', { name: 'Vault', exact: true }).click();
    await drawer.locator('.vault-row').first().click();
    await refusal(
      'vault.reveal',
      () => modalConfirm('Reveal Detail', 'Reveal'),
      'vault_access_denied',
      'You need an active reveal or manage grant for this item.'
    );
    const allItems = drawer.getByRole('link', { name: 'All vault items', exact: true });
    for (const id of ['nope', 'bad%20id', '%E0%A4']) {
      await go(base + '/vault?item=' + id);
      await see('Item not found', drawer);
      await allItems.waitFor();
      await visible('.sidebar');
      await visible('.timeline');
      assert.equal(await page.title(), 'Shared vault · Kinthread');
    }
    await allItems.click();
    await visible('.vault-row');
    await go(base + '/vault?item=');
    await visible('.vault-row');
    await go(base + '/info');
    await page.getByRole('link', { name: 'Shared vault', exact: true }).click();
    await visible('.vault-row');
    await shots('06-vault');
    await drawer.locator('.vault-row').filter({ hasText: 'Mom: insurance and access' }).click();
    const item = { ...family, vault_item_id: 'vi-mom-insurance' };
    const before = await snap();
    const clear = before.data.groups[0].vault_items.find((i) => i.vault_item_id === item.vault_item_id).fields[0]
      .value;
    assert.ok(!(await page.locator('body').innerText()).includes(clear));
    await click('Reveal Medicare number');
    await shots('06a-reveal-confirm');
    await write('vault.reveal', () => button('Reveal', dialog).click());
    await see(clear, dialog);
    await button('Done', dialog).click();
    await see('Saved', page.locator('.toast'));
    assert.ok(!(await page.locator('body').innerText()).includes(clear));
    assert.equal((await snap()).data.groups[0].reveals.length, before.data.groups[0].reveals.length + 1);
    await click('Edit Medicare number');
    await dialog.getByLabel('New value').fill('Synthetic value 73');
    await write('vault.item.update', () => button('Save value', dialog).click());
    assert.equal((await read('vault.item.get', item)).item.fields[0].masked, '73');
    await see('•••• 73');
    await page.getByLabel('Member', { exact: true }).selectOption('person-kofi');
    await page.getByLabel('Access level').selectOption('reveal');
    await page.getByLabel('Expiry in Pacific time (optional)').fill('2026-12-21T17:30');
    const grant = await write('vault.access.grant', () => click('Grant access'));
    const getGrant = async () =>
      (await read('vault.access.list', family)).grants.find((g) => g.grant_id === grant.grant_id);
    assert.equal((await getGrant()).expires_at, '2026-12-21T17:30:00-08:00');
    const kofi = page.locator('.grant-row').filter({ hasText: 'Kofi Osei' });
    await see('Reveal · Active', kofi);
    await write('vault.access.revoke', async () => {
      await button('Revoke', kofi).click();
      await button('Revoke', dialog).click();
    });
    assert.equal((await getGrant()).status, 'revoked');
    assert.match(await page.locator('.timeline').innerText(), /revoked Kofi Osei’s reveal access to Mom: insurance and access/);
    await see('Reveal · Revoked', kofi);
    await see('Revoked Today · 9:00 AM', kofi);
    assert.doesNotMatch(await kofi.innerText(), /Expires/);

    await page.getByRole('link', { name: 'Group info', exact: true }).click();
    await page.getByRole('link', { name: 'Care note', exact: true }).click();
    const draft = page.getByRole('textbox', { name: 'Care note' });
    const safeText = 'Call Mercy after lunch <b>today</b>.';
    assert.ok(await button('Save note').isDisabled());
    const initialText = await draft.inputValue();
    await draft.fill('Draft');
    assert.ok(await button('Save note').isEnabled());
    await draft.fill(initialText);
    assert.ok(await button('Save note').isDisabled());
    await draft.fill('');
    await click('Save note');
    await see('This removes the text for everyone in the group.', dialog);
    await button('Cancel', dialog).click();
    await write('notes.update', async () => {
      await click('Save note');
      await button('Clear', dialog).click();
    });
    assert.equal((await read('notes.get', family)).note.text, '');
    await draft.fill(safeText);
    await write('notes.update', () => click('Save note'));
    const { note, version } = await read('notes.get', family);
    assert.equal(note.text, safeText);
    assert.equal(await draft.inputValue(), safeText);
    await drawer.locator('summary').first().click();
    await see(safeText, drawer);
    // The evidence screenshot shows an ordinary note. Markup is checked above.
    const plainText = "Mum's physio moved to Thursday 3 pm.";
    await draft.fill(plainText);
    await write('notes.update', () => click('Save note'));
    const saved = await read('notes.get', family);
    assert.equal(saved.note.text, plainText);
    await see(plainText, page.locator('.pinned').first());
    await draft.fill("Mum's physio moved to Thursday 3 pm. Kofi can drive her.");
    const independent = 'Mercy will bring the folder.';
    const changed = await agent.call('kinthread.notes.update', {
      ...family,
      expected_version: saved.version,
      expected_object_version: saved.note.version,
      request_id: randomUUID(),
      text: independent
    });
    assert.equal(changed.status, 'committed');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(2200);
    assert.equal(await draft.inputValue(), "Mum's physio moved to Thursday 3 pm. Kofi can drive her.");
    await write('notes.update', () => click('Save note'), 'stale_version');
    await page.getByRole('alert').filter({ hasText: 'This changed' }).waitFor();
    assert.equal(await draft.inputValue(), "Mum's physio moved to Thursday 3 pm. Kofi can drive her.");
    await shots('07-note-conflict');
    await click('Reload');
    await draft.waitFor();
    assert.equal(await draft.inputValue(), independent);
    assert.equal((await read('notes.history', family)).versions.at(-1).text, independent);

    await page.getByRole('link', { name: 'Group info', exact: true }).click();
    await page.getByRole('link', { name: 'Checklist', exact: true }).click();
    const task = 'Bring the blue folder';
    const taskField = page.getByLabel('Task', { exact: true });
    await taskField.fill('   ');
    lastWrite = null;
    await click('Add task');
    await see('Enter a task.', drawer);
    assert.equal(lastWrite, null);
    await taskField.fill(task);
    assert.equal(await drawer.locator('.error').textContent(), '');
    await page.getByLabel('Assignee').selectOption('person-mercy');
    await page.getByLabel('Due in Pacific time (optional)').fill('2026-11-25T18:00');
    assert.equal(await page.locator('#due-warning').textContent(), '');
    await page.getByLabel('Due in Pacific time (optional)').fill('2026-11-01T09:15');
    await see('This due time is earlier than now.');
    const added = await write('checklist.add', () => click('Add task'));
    const check = async () =>
      (await read('checklist.list', family)).items.find((i) => i.item_id === added.item_id);
    assert.equal((await check()).assignee, 'person-mercy');
    assert.equal((await check()).due_at, '2026-11-01T09:15:00-08:00');
    const row = page.locator('.check-row').filter({ hasText: task });
    await see(task, row);
    assert.match(await row.innerText(), /Past due/);
    await shots('08-checklist');
    for (const [op, status, label] of [
      ['complete', 'done', 'Complete'],
      ['reopen', 'reopened', 'Reopen'],
      ['remove', 'removed', 'Remove']
    ]) {
      await write('checklist.' + op, async () => {
        await button(label, row).click();
        await button(label, dialog).click();
      });
      assert.equal((await check()).status, status);
      if (status === 'removed') assert.equal(await row.count(), 0);
      else assert.match(await row.innerText(), new RegExp(status, 'i'));
    }
    const future = (await read('checklist.list', family)).items.find(i => i.due_at?.startsWith('2026-11-25'));
    const futureRow = page.locator('.check-row').filter({ hasText: future.text });
    assert.doesNotMatch(await futureRow.innerText(), /Past due/);
    await button('Complete', futureRow).click();
    const completed = await agent.call('kinthread.checklist.complete', {
      ...family, item_id: future.item_id, expected_version: (await read('groups.list')).version,
      request_id: randomUUID()
    });
    assert.equal(completed.status, 'committed');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(2200);
    assert.match(await futureRow.innerText(), /Open/);
    await button('Cancel', dialog).click();
    await button('Reopen', futureRow).waitFor();
    assert.match(await futureRow.innerText(), /Done/);
    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await drawer.locator('summary').filter({hasText: 'Assistant label'}).click();
    await page.getByLabel('New assistant label').fill('   ');
    await click('Save label');
    await see('Enter a label with 1 to 80 characters.');
    await page.getByLabel('New assistant label').fill('Family desk');
    const labelsBefore = (await snap()).data.label_history.length;
    await page.evaluate(() => {
      window.dropNextReply = true;
    });
    await click('Save label');
    await page.locator('.error:not(:empty)').waitFor();
    await see('The response was interrupted. Try again with the same changes.');
    const firstId = lastWrite.request.arguments.request_id;
    const replay = await write('assistant_label.update', () => click('Save label'));
    assert.equal(lastWrite.request.arguments.request_id, firstId);
    assert.equal(replay.duplicate, true);
    assert.equal((await snap()).data.label_history.length, labelsBefore + 1);
    const account = (await snap()).data;
    assert.equal(account.assistant_label, 'Family desk');
    assert.equal(account.label_history.at(-1).label, 'Family desk');
    await see('Family desk', drawer);
    await see('Today · 9:00 AM', drawer.locator('.history-row').filter({ hasText: 'Family desk' }));
    await shots('09-settings');

    for (const route of [base + '/bogus', base + '/info/deep', base + '/group', '/settings/x', '/foo/bar/baz', '/unknown']) {
      await go(route);
      await drawer.getByRole('heading', { name: 'Page not found', exact: true }).waitFor();
      assert.equal(await drawer.getAttribute('aria-label'), 'Page not found');
      assert.doesNotMatch(await drawer.innerText(), /Group workspace/);
      assert.equal(await page.title(), 'Page not found · Kinthread');
    }
    await go('/groups/missing');
    await see('This group is unavailable.', drawer);
    await drawer.getByRole('heading', { name: 'Group workspace', exact: true }).waitFor();
    for (const [route, selector] of [
      ['/', '.intro'],
      [base, '.timeline'],
      [base + '/info', '.switch-row'],
      [base + '/vault', '.vault-row'],
      [base + '/note', 'textarea'],
      [base + '/checklist', '.check-items'],
      ['/settings', '.settings-row']
    ]) {
      await go(route);
      await visible(selector);
      await reload();
      await visible(selector);
      assert.equal(new URL(page.url()).pathname, route);
    }
    await go(base);
    await page.getByRole('link', { name: 'Group info', exact: true }).click();
    await page.getByRole('link', { name: 'Checklist', exact: true }).click();
    await visible('.check-items');
    await page.goBack();
    await visible('.switch-row');
    await page.goForward();
    await visible('.check-items');
    for (const width of [1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await fit();
      assert.equal(await page.locator('.sidebar:visible,.conversation:visible,.drawer:visible').count(), 3);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of [
      '/',
      '/settings',
      base,
      base + '/info',
      base + '/note',
      base + '/vault',
      base + '/checklist'
    ]) {
      await go(route);
      await fit();
      assert.equal(
        await page.locator('.sidebar:visible,.conversation:visible,.drawer:visible,.intro:visible').count(),
        1
      );
      if (route === base + '/info') {
        await shots('10-mobile');
        await page.getByRole('link', { name: 'Back', exact: true }).click();
        await visible('.conversation');
        await page.getByRole('link', { name: 'Back to chats', exact: true }).click();
        await visible('.sidebar');
      }
    }
    await go(base + '/info?member=person-mercy');
    await write('ownership.transfer', () => modalConfirm('Transfer ownership'));
    assert.equal((await read('members.get', { ...family, person_id: 'person-mercy' })).member.role, 'owner');
    await see('Group owner', drawer);
    // Prepare empty and restricted states through Infra, independently of the browser.
    const state = await snap(),
      data = state.data;
    const insurance = data.groups[0].grants.find(
      (g) => g.vault_item_id === item.vault_item_id && g.person_id === 'person-daniel'
    );
    insurance.expires_at = state.virtual_now;
    const group = data.groups.find((g) => g.group_id === friends.group_id);
    Object.assign(group, { vault_items: [], grants: [], reveals: [], checklist: [] });
    data.assistant_permissions = data.assistant_permissions.filter((p) => p !== 'change_roles');
    const seeded = await infra.call('env.load_seed', {
      data,
      binding: state.binding,
      policies: state.policies,
      bundle: state.bundle,
      virtual_now: state.virtual_now,
      expected_version: { epoch: state.epoch, revision: state.revision },
      request_id: randomUUID()
    });
    assert.equal(seeded.status, 'ready', seeded.message);
    await go('/groups/' + friends.group_id + '/vault');
    await see('Your vault is empty');
    await go('/groups/' + friends.group_id + '/checklist');
    await see('Your checklist is clear');
    await go(base + '/vault?item=vi-mom-insurance');
    await refusal(
      'vault.reveal',
      () => modalConfirm('Reveal Medicare number', 'Reveal'),
      'grant_expired',
      'Your access to this item has expired.'
    );
    await go(base + '/info?member=person-ama');
    await page.getByLabel('Group role').selectOption('admin');
    await write('roles.set', () => click('Change role'), 'assistant_permission_denied');
    await see('Your assistant does not have permission to make this change.');
    assert.equal((await read('members.get', { ...family, person_id: 'person-ama' })).member.role, 'member');
    assert.deepEqual(errors, []);
    assert.deepEqual(
      [...covered].sort(),
      require('../tools.json')
        .map((t) => t.name)
        .sort()
    );
    fs.writeFileSync(
      path.join(root, 'results.json'),
      JSON.stringify({ browser: browser.version(), receipts, errors }, null, 2) + '\n'
    );
    console.log(
      'Passed 7 routes, 15 write operations, refusals, conflict, reload and mobile checks. Evidence in ' + root
    );
  } finally {
    await browser?.close();
    await agent.close();
    await infra.close();
    await host.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
