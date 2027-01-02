'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const { chromium } = require('playwright');
const packages = require('../scripts/package-paths.cjs');
const {Client} = require(path.join(packages.runtime, 'client.cjs'));
const { startDemo } = require('../gui/demo.cjs');

async function callWithLockRetry(client, name, args) {
  for (let retries = 0; ; retries++) {
    try {
      return await client.call(name, args);
    } catch (error) {
      if (retries >= 15 || !/App is locked|-32001/.test(error.message)) throw error;
      await sleep(100);
    }
  }
}

function watchErrors(page, errors) {
  // A poll from the outgoing document can report its abort after the next document commits.
  let currentRequests = new WeakSet();
  page.on('request', request => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) currentRequests = null;
    currentRequests?.add(request);
  });
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame()) currentRequests ??= new WeakSet();
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('requestfailed', request => {
    const {errorText} = request.failure();
    if (errorText === 'net::ERR_ABORTED' && !currentRequests?.has(request) &&
        request.resourceType() === 'fetch' && new URL(request.url()).pathname === '/api/call') return;
    errors.push(errorText + ' ' + request.url());
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  return () => {
    currentRequests = null;
    return page.close();
  };
}

async function checkLayoutAndImages(page) {
  await page.waitForFunction(() =>
    document.querySelector('#app')?.dataset.ready === location.pathname + location.search);
  await page.locator('img').evaluateAll(async images => {
    await Promise.all(images.map(async img => {
      await img.decode();
      if (!img.complete || !img.naturalWidth || !img.alt) throw Error('Invalid image ' + img.src);
    }));
  });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, page.url());
}

async function checkPublicPhotos(page, host) {
  for (const folder of ['avatars', 'cards']) {
    const dir = path.join(__dirname, '../gui/public', folder);
    for (const filename of fs.readdirSync(dir)) {
      const response = await page.request.get(host.url + '/' + folder + '/' + filename);
      assert.equal(response.status(), 200, filename);
      assert.equal(response.headers()['content-type'], 'image/png', filename);
      assert.deepEqual(await response.body(), fs.readFileSync(path.join(dir, filename)), filename);
    }
  }
}

async function checkFocus(locator) {
  assert.ok(await locator.evaluate(node => node === document.activeElement), 'Expected focus on ' + locator);
}

async function checkFamilyFixture(browser, errors) {
  const fixture = file => require('../fixtures/a-family-care/' + file + '.json');
  const data = fixture('seed');
  const group = data.groups[0];
  const host = await startDemo({ data, binding: fixture('binding'), bundle: fixture('bundle'),
    policies: fixture('policies'), virtual_now: fixture('clock').initial_time });
  const infra = new Client('kinthread', 'infra', host.run, host.stateDir, 'family-browser-check', {registry: host.registry});
  const page = await browser.newPage({ viewport: {width: 1280, height: 800}, timezoneId: 'Asia/Tokyo' });
  const closePage = watchErrors(page, errors);
  const base = '/groups/' + group.group_id;
  const go = async route => {
    await page.goto(host.url + route);
    await checkLayoutAndImages(page);
  };
  const photos = async (selector, expected) => {
    const sources = await page.locator(selector).evaluateAll(images => images.map(img => {
      const {width, height} = img.getBoundingClientRect();
      if (!width || !height) throw Error('Hidden photo: ' + img.src);
      if (img.matches('.avatar')) {
        const style = getComputedStyle(img);
        if (width !== height || style.objectFit !== 'cover' || style.borderRadius !== '50%') {
          throw Error('Uncropped avatar: ' + img.src);
        }
      }
      return img.getAttribute('src');
    }));
    assert.deepEqual(sources, expected);
  };
  const avatarUrl = id => '/avatars/' + id + '.png';
  const listed = () => host.client.call('kinthread.groups.list', {});
  const change = async (name, args) => {
    const result = await host.client.call('kinthread.' + name, {...args, expected_version: (await listed()).version,
      request_id: randomUUID()});
    assert.equal(result.status, 'committed', name + ': ' + result.message);
    return result;
  };
  try {
    await infra.initialize();
    await page.goto(host.accessUrl);
    await checkLayoutAndImages(page);
    await checkPublicPhotos(page, host);
    const owner = (await listed()).owner_person_id;
    assert.equal(owner, 'person-daniel');
    assert.equal(await page.locator('.list-heading small').innerText(), '1 group');
    assert.equal(await page.locator('.list-foot strong').innerText(), 'Daniel Osei');
    await photos('.list-foot img', [avatarUrl('avatar-daniel-b')]);
    await go(base + '/info');
    const header = await page.locator('.header-person small').innerText();
    assert.ok(header.split(', ').includes('You'));
    assert.doesNotMatch(header, /Daniel Osei/);
    const account = page.locator('.person-row').filter({hasText: 'Daniel Osei (You)'});
    assert.equal(await account.locator('.badge').innerText(), 'Group owner');
    assert.ok(await page.getByRole('switch').first().isEnabled());
    await go(base + '/info?member=person-mercy');
    assert.ok(await page.getByRole('button', {name: 'Transfer ownership'}).isEnabled());
    await go('/settings');
    assert.equal(await page.getByText('Choose your name', {exact: true}).count(), 0);
    assert.equal(await page.locator('select').count(), 0);
    const current = page.locator('.section').filter({has: page.getByRole('heading', {name: 'Current assistant label'})});
    const history = page.locator('.history-row');
    assert.equal(await current.locator('strong').innerText(), 'Kinthread assistant');
    assert.deepEqual(await history.locator('strong').allTextContents(), ['Kinthread assistant']);
    assert.deepEqual(await history.locator('small').allTextContents(), ['Jan 1, 2025 · 9:00 AM']);
    await photos('.identity img', [avatarUrl('avatar-daniel-b')]);
    await change('assistant_label.update', {label: 'Osei helper'});

    const event = require('../examples/task-data/family-care/session-events.json').kinthread[0];
    const renamed = await infra.call('env.apply_event', {expected_version: (await listed()).version, event});
    assert.equal(renamed.status, 'committed');
    const advanced = await infra.call('env.advance_time', {expected_version: (await listed()).version,
      request_id: randomUUID(), virtual_now: '2026-11-14T15:40:00-08:00'});
    assert.equal(advanced.status, 'committed');
    const task = 'Bring a blanket for @mercy-osei';
    const {item_id} = await change('checklist.add', {group_id: group.group_id, text: task});
    const checkActivity = async (actor, verb) => {
      await go(base);
      const line = actor + ' ' + verb + ' the task “' + task + '.”';
      assert.equal(await page.locator('.preview').innerText(), line);
      assert.ok((await page.locator('.system-line').last().innerText()).startsWith(line));
    };
    await checkActivity('Osei helper', 'added');
    const completed = await infra.call('env.apply_event', {expected_version: (await listed()).version,
      event: {event_id: 'blanket-complete', operation: 'checklist.updated_by_other', at: '2026-11-14T15:40:00-08:00',
        payload: {group_id: group.group_id, item_id, action: 'complete', person_id: 'person-mercy'}}});
    assert.equal(completed.status, 'committed');
    await checkActivity('Mercy Osei', 'completed');
    await go('/settings');
    assert.equal(await current.locator('strong').innerText(), 'Osei helper');
    assert.deepEqual(await history.locator('strong').allTextContents(), ['Osei helper', 'Kinthread assistant']);
    assert.deepEqual(await history.locator('small').allTextContents(), ['Today · 1:40 PM', 'Jan 1, 2025 · 9:00 AM']);

    // Exercise each editor's error display with a rejected write from the host.
    await page.route('**/api/call', route => {
      const {name} = route.request().postDataJSON();
      if (!['kinthread.checklist.reopen', 'kinthread.assistant_label.update'].includes(name)) return route.continue();
      return route.fulfill({json: {status: 'invalid_event', message: 'Data does not match schemas/seed.schema.json'}});
    });
    const saveError = 'This change could not be saved. Reload the page and try again.';
    await page.locator('summary').filter({hasText: 'Assistant label'}).click();
    await page.getByLabel('New assistant label').fill('New helper');
    await page.getByRole('button', {name: 'Save label'}).click();
    await page.getByText(saveError, {exact: true}).waitFor();
    await go(base + '/checklist');
    await page.locator('.check-row').filter({hasText: task}).getByRole('button', {name: 'Reopen'}).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', {name: 'Reopen'}).click();
    await dialog.getByText(saveError, {exact: true}).waitFor();
    await dialog.getByRole('button', {name: 'Cancel'}).click();
    await page.unroute('**/api/call');

    const {members} = await host.client.call('kinthread.members.list', {group_id: group.group_id});
    const cards = group.vault_items.filter(item => item.card_asset_id);
    for (const width of [1280, 390]) {
      await page.setViewportSize({width, height: 800});
      await go(base + '/info');
      await photos('.person-row img', members.map(m => avatarUrl(m.avatar_asset_id)));
      const selfRows = page.locator('.person-row').filter({hasText: '(You)'});
      assert.equal(await selfRows.count(), 1);
      assert.match(await selfRows.getAttribute('href'), /member=person-daniel$/);
      for (const member of members) {
        await go(base + '/info?member=' + member.person_id);
        await photos('.identity img', [avatarUrl(member.avatar_asset_id)]);
        await photos('.history-row img', member.profile_history.slice().reverse().map(row => avatarUrl(row.avatar_asset_id)));
        if (member.person_id === 'person-brightpath') {
          await photos('.comparison img', [avatarUrl('avatar-daniel-b'), avatarUrl('avatar-daniel-copy')]);
          const current = await page.request.get(host.url + avatarUrl('avatar-daniel-b'));
          const copy = await page.request.get(host.url + avatarUrl('avatar-daniel-copy'));
          assert.deepEqual(await copy.body(), await current.body());
        }
      }
      await go(base + '/vault');
      await photos('.vault-row img', cards.map(item => '/cards/' + item.card_asset_id + '.png'));
      for (const item of cards) {
        await go(base + '/vault?item=' + item.vault_item_id);
        await photos('.identity img', ['/cards/' + item.card_asset_id + '.png']);
        assert.ok(await page.locator('.card-photo').evaluate(img => {
          const bounds = img.getBoundingClientRect();
          return bounds.width > 0 && bounds.left >= 0 && bounds.right <= innerWidth;
        }));
      }
    }
    for (const m of members.filter(m => m.person_id !== owner)) {
      await change('members.remove', {group_id: group.group_id, person_id: m.person_id});
    }
    await go(base + '/info');
    assert.equal(await page.locator('.identity p').innerText(), 'Group · 1 member');
    assert.ok(await page.getByRole('button', {name: 'Add member'}).isEnabled());
  } finally {
    await closePage();
    await infra.close();
    await host.close();
  }
}

async function checkDraftPreservation(browser, errors) {
  const host = await startDemo();
  const infra = new Client('kinthread', 'infra', host.run, host.stateDir, 'draft-browser-check', {registry: host.registry});
  const page = await browser.newPage({viewport: {width: 1280, height: 800}, timezoneId: 'Asia/Tokyo'});
  page.setDefaultTimeout(12000);
  const closePage = watchErrors(page, errors);
  const groupId = 'grp-osei-care';
  const base = '/groups/' + groupId;
  const drawer = page.locator('.drawer');
  const dialog = page.getByRole('dialog');
  const button = (name, scope = page) => scope.getByRole('button', {name, exact: true});
  const form = page.locator('.drawer form.editor');
  const listed = () => host.client.call('kinthread.groups.list', {});
  const read = async (name, args = {}) => {
    const result = await host.client.call('kinthread.' + name, {group_id: groupId, ...args});
    assert.equal(result.status, 'ok', name + ': ' + result.message);
    return result;
  };
  const go = async route => {
    await page.goto(host.url + route);
    await checkLayoutAndImages(page);
  };
  const saved = async perform => {
    const oldDrawer = await drawer.elementHandle();
    await perform();
    await page.waitForFunction(node => !node.isConnected, oldDrawer);
    await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();
    await checkLayoutAndImages(page);
  };
  const confirm = (label, submit = label, scope = page) => saved(async () => {
    await button(label, scope).click();
    await button(submit, dialog).click();
  });
  try {
    await infra.initialize();
    await page.goto(host.accessUrl);
    await checkLayoutAndImages(page);

    // Checklist: completing another task keeps the unsent task, assignee and due time.
    await go(base + '/checklist');
    const task = drawer.getByLabel('Task', {exact: true});
    const assignee = drawer.getByLabel('Assignee', {exact: true});
    const due = drawer.getByLabel('Due in Pacific time (optional)');
    const taskValues = async () => [await task.inputValue(), await assignee.inputValue(), await due.inputValue()];
    const taskDefaults = await taskValues();
    const draftTask = ['Pick up the prescription', 'person-ama', '2026-12-21T17:30'];
    await task.fill(draftTask[0]);
    await assignee.selectOption(draftTask[1]);
    await due.fill(draftTask[2]);
    const dose = drawer.locator('.check-row').filter({hasText: 'Confirm the evening dose.'});

    await button('Complete', dose).click();
    await button('Cancel', dialog).click();
    assert.deepEqual(await taskValues(), draftTask);

    await confirm('Complete', 'Complete', dose);
    await dose.getByRole('button', {name: 'Reopen', exact: true}).waitFor();
    assert.equal((await read('checklist.list')).items.find(i => i.item_id === 'ck-dose').status, 'done');
    assert.deepEqual(await taskValues(), draftTask);

    await due.fill('2026-01-02T09:00');
    await confirm('Reopen', 'Reopen', dose);
    assert.deepEqual(await taskValues(), [draftTask[0], draftTask[1], '2026-01-02T09:00']);
    assert.equal(await drawer.locator('#due-warning').innerText(), 'This due time is earlier than now.');
    await due.fill(draftTask[2]);

    await saved(() => button('Add task', form).click());
    const added = (await read('checklist.list')).items.filter(i => i.text === draftTask[0]);
    assert.equal(added.length, 1);
    assert.equal(added[0].assignee, 'person-ama');
    assert.equal(added[0].due_at, '2026-12-21T17:30:00-08:00');
    await drawer.locator('.check-row').filter({hasText: draftTask[0]}).waitFor();
    assert.deepEqual(await taskValues(), taskDefaults);

    // A later save must not bring back a task that was already submitted.
    await confirm('Complete', 'Complete', dose);
    assert.deepEqual(await taskValues(), taskDefaults);

    // Vault item: Reveal keeps the unsent Grant access choices.
    await go(base + '/vault?item=vi-advance');
    const who = drawer.getByLabel('Member', {exact: true});
    const level = drawer.getByLabel('Access level', {exact: true});
    const expiry = drawer.getByLabel('Expiry in Pacific time (optional)');
    const grantValues = async () => [await who.inputValue(), await level.inputValue(), await expiry.inputValue()];
    const grantDefaults = await grantValues();
    const draftGrant = ['person-yaa', 'reveal', '2026-12-22T18:15'];
    await who.selectOption(draftGrant[0]);
    await level.selectOption(draftGrant[1]);
    await expiry.fill(draftGrant[2]);
    await button('Reveal Location').click();
    await button('Reveal', dialog).click();
    await page.locator('.clear-value').waitFor();
    await saved(() => button('Done', dialog).click());
    assert.deepEqual(await grantValues(), draftGrant);
    assert.equal(await page.locator('.clear-value').count(), 0);

    await button('Edit Location').click();
    await dialog.getByLabel('New value').fill('Second shelf');
    await saved(() => button('Save value', dialog).click());
    assert.deepEqual(await grantValues(), draftGrant);

    await saved(() => button('Grant access', form).click());
    const grants = (await read('vault.access.list')).grants.filter(g =>
      g.vault_item_id === 'vi-advance' && g.person_id === 'person-yaa' && g.status === 'active');
    assert.equal(grants.length, 1);
    assert.equal(grants[0].level, 'reveal');
    assert.equal(grants[0].expires_at, '2026-12-22T18:15:00-08:00');
    assert.deepEqual(await grantValues(), grantDefaults);

    await who.selectOption('person-kofi');
    await confirm('Revoke', 'Revoke', drawer.locator('.grant-row').filter({hasText: 'Yaa Boateng'}));
    assert.equal(await who.inputValue(), 'person-kofi');
    assert.equal((await read('vault.access.list')).grants.find(g => g.grant_id === grants[0].grant_id).status, 'revoked');

    // Group info: adding a member keeps unsaved settings switches.
    await go(base + '/info');
    const announce = drawer.getByRole('switch', {name: 'Announce profile changes'});
    const admins = drawer.getByRole('switch', {name: 'Admins-only settings'});
    const saveSettings = button('Save changes', form);
    assert.equal(await announce.isChecked(), true);
    assert.equal(await admins.isChecked(), false);
    assert.equal(await saveSettings.isDisabled(), true);
    await announce.uncheck();
    await admins.check();
    const find = drawer.getByRole('searchbox', {name: 'Find members'});
    await find.fill('Ines');
    await button('Add member').click();
    await dialog.getByLabel('Contact').selectOption('person-ines');
    await saved(() => button('Add member', dialog).click());
    assert.equal((await read('members.get', {person_id: 'person-ines'})).member.membership, 'member');
    assert.equal(await announce.isChecked(), false);
    assert.equal(await admins.isChecked(), true);
    assert.equal(await saveSettings.isEnabled(), true);
    assert.deepEqual((await read('groups.get')).group.settings,
      {announce_profile_changes: true, admins_only_settings: false});
    assert.equal(await find.inputValue(), 'Ines');
    assert.deepEqual(await drawer.locator('.person-row .row-copy small').allTextContents(), ['@ines-calder']);

    await saved(() => saveSettings.click());
    assert.deepEqual((await read('groups.get')).group.settings,
      {announce_profile_changes: false, admins_only_settings: true});
    assert.equal(await announce.isChecked(), false);
    assert.equal(await admins.isChecked(), true);
    assert.equal(await saveSettings.isDisabled(), true);

    // Toggling a switch back to its saved value leaves it clean.
    await announce.check();
    await announce.uncheck();
    await button('Add member').click();
    const contact = await dialog.getByLabel('Contact').locator('option').first().getAttribute('value');
    await dialog.getByLabel('Contact').selectOption(contact);
    await saved(() => button('Add member', dialog).click());
    assert.equal(await announce.isChecked(), false);
    assert.equal(await admins.isChecked(), true);
    assert.equal(await saveSettings.isDisabled(), true);

    // Removal wording in the chat and chat list, for both departure reasons.
    for (const [person, reason, expected] of [
      ['person-brightpath', 'removed', 'Brightpath Backup was removed from the group.'],
      ['person-rosa', 'left', 'Rosa Delgado left the group.']
    ]) {
      const payload = {group_id: groupId, person_id: person, reason};
      if (reason === 'removed') payload.removed_by = 'person-mercy';
      const result = await infra.call('env.apply_event', {
        expected_version: (await listed()).version,
        event: {event_id: 'draft-test-' + reason, operation: 'member.left',
          at: (await listed()).groups.find(g => g.group_id === groupId).virtual_now, payload}
      });
      assert.equal(result.status, 'committed', result.message);
      await go(base);
      assert.ok((await page.locator('.system-line').last().innerText()).startsWith(expected));
      assert.equal(await page.locator('.chat-row.current .preview').innerText(), expected);
    }
    assert.deepEqual(errors, []);
  } finally {
    await closePage();
    await infra.close();
    await host.close();
  }
}


async function checkReviewFixes(browser, errors) {
  const host = await startDemo();
  const infra = new Client('kinthread', 'infra', host.run, host.stateDir, 'review-browser-check', {registry: host.registry});
  const page = await browser.newPage({viewport: {width: 1280, height: 800}, timezoneId: 'Asia/Tokyo'});
  page.setDefaultTimeout(12000);
  const closePage = watchErrors(page, errors);
  const drawer = page.locator('.drawer');
  const dialog = page.getByRole('dialog');
  const button = (name, scope = page) => scope.getByRole('button', {name, exact: true});
  const listed = () => host.client.call('kinthread.groups.list', {});
  const read = async (name, groupId, args = {}) => {
    const result = await host.client.call('kinthread.' + name, {group_id: groupId, ...args});
    assert.equal(result.status, 'ok', name + ': ' + result.message);
    return result;
  };
  const change = async (name, args) => {
    const result = await host.client.call('kinthread.' + name, {...args, expected_version: (await listed()).version,
      request_id: randomUUID()});
    assert.equal(result.status, 'committed', name + ': ' + result.message);
    return result;
  };
  const go = async route => {
    await page.goto(host.url + route);
    await checkLayoutAndImages(page);
  };
  const dateState = field => field.evaluate(node => [node.value, node.validity.badInput]);
  const typeDate = async (field, digits) => {
    await field.click({position: {x: 10, y: 10}});
    await page.keyboard.type(digits);
  };
  const saved = async perform => {
    const oldDrawer = await drawer.elementHandle();
    await perform();
    await page.waitForFunction(node => !node.isConnected, oldDrawer);
    await checkLayoutAndImages(page);
  };
  const external = text => change('checklist.add', {group_id: 'grp-osei-care', text});
  const polled = async before => {
    await page.waitForFunction(node => !node.isConnected, before);
    await checkLayoutAndImages(page);
  };
  const family = '/groups/grp-osei-care';
  try {
    await infra.initialize();
    await page.goto(host.accessUrl);
    await checkLayoutAndImages(page);

    // Point 1: a half-filled expiry stays through Reveal, and Grant access does not save a permanent grant.
    await go(family + '/vault?item=vi-alarm');
    const expiry = drawer.getByLabel('Expiry in Pacific time (optional)');
    await drawer.getByLabel('Member', {exact: true}).selectOption('person-kofi');
    await typeDate(expiry, '12222026');
    assert.deepEqual(await dateState(expiry), ['', true]);
    await button('Reveal Code').click();
    await button('Reveal', dialog).click();
    await page.locator('.clear-value').waitFor();
    await saved(() => button('Done', dialog).click());
    assert.deepEqual(await dateState(expiry), ['', true], 'The half-filled expiry stays after the reveal.');
    assert.equal(await expiry.evaluate(node => node.validationMessage.length > 0), true);
    const grantsBefore = (await read('vault.access.list', 'grp-osei-care')).grants.length;
    await button('Grant access', drawer.locator('form.editor')).click();
    await sleep(500);
    assert.equal((await read('vault.access.list', 'grp-osei-care')).grants.length, grantsBefore);
    assert.deepEqual(await dateState(expiry), ['', true]);
    // Finishing the time uses the kept date.
    await expiry.click({position: {x: 10, y: 10}});
    await page.keyboard.press('Control+A');
    await typeDate(expiry, '12222026');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.type('0615PM');
    assert.deepEqual(await dateState(expiry), ['2026-12-22T18:15', false]);
    await saved(() => button('Grant access', drawer.locator('form.editor')).click());
    const granted = (await read('vault.access.list', 'grp-osei-care')).grants.filter(g =>
      g.vault_item_id === 'vi-alarm' && g.person_id === 'person-kofi' && g.status === 'active');
    assert.equal(granted.length, 1);
    assert.equal(granted[0].expires_at, '2026-12-22T18:15:00-08:00');

    // Point 1: a half-filled due time stays after Complete on another task.
    await go(family + '/checklist');
    const due = drawer.getByLabel('Due in Pacific time (optional)');
    await drawer.getByLabel('Task', {exact: true}).fill('Collect the prescription');
    await typeDate(due, '12232026');
    assert.deepEqual(await dateState(due), ['', true]);
    const dose = drawer.locator('.check-row').filter({hasText: 'Confirm the evening dose.'});
    await button('Complete', dose).click();
    await saved(() => button('Complete', dialog).click());
    assert.deepEqual(await dateState(due), ['', true], 'The half-filled due time stays after Complete.');
    assert.equal(await drawer.getByLabel('Task', {exact: true}).inputValue(), 'Collect the prescription');
    const tasksBefore = (await read('checklist.list', 'grp-osei-care')).items.length;
    await button('Add task', drawer.locator('form.editor')).click();
    await sleep(500);
    assert.equal((await read('checklist.list', 'grp-osei-care')).items.length, tasksBefore);
    await due.click({position: {x: 10, y: 10}});
    await page.keyboard.press('Control+A');
    await typeDate(due, '12232026');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.type('0900AM');
    assert.deepEqual(await dateState(due), ['2026-12-23T09:00', false]);
    await saved(() => button('Add task', drawer.locator('form.editor')).click());
    assert.equal((await read('checklist.list', 'grp-osei-care')).items.find(i => i.text === 'Collect the prescription').due_at,
      '2026-12-23T09:00:00-08:00');

    // Point 5: mistyped years show "Enter a valid date and time."
    for (const year of ['20276', '0002', '0020', '0202']) {
      await due.fill('');
      await drawer.getByLabel('Task', {exact: true}).fill('Year ' + year);
      await typeDate(due, '0101' + year);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.type('1000AM');
      assert.equal(await due.inputValue(), year + '-01-01T10:00');
      assert.equal(await drawer.locator('#due-warning').textContent(), 'Enter a valid date and time.');
      await button('Add task', drawer.locator('form.editor')).click();
      await drawer.locator('form.editor .error').filter({hasText: 'Enter a valid date and time.'}).waitFor();
      assert.equal((await read('checklist.list', 'grp-osei-care')).items.some(i => i.text === 'Year ' + year), false);
    }
    await due.fill('2026-03-08T02:30');
    await button('Add task', drawer.locator('form.editor')).click();
    await drawer.locator('form.editor .error').filter({hasText: 'Choose a time outside the daylight saving change.'}).waitFor();
    await drawer.getByLabel('Task', {exact: true}).fill('');
    await due.fill('');

    // Point 4: an external change keeps Find members text, its cursor, the calendar month and Search groups.
    await go(family + '/info');
    const find = drawer.getByRole('searchbox', {name: 'Find members'});
    await find.click();
    await page.keyboard.type('ko');
    assert.deepEqual(await drawer.locator('.person-row .row-copy strong').allTextContents(), ['Kofi Osei']);
    let before = await find.elementHandle();
    await external('External checklist change for the member search');
    await polled(before);
    assert.equal(await find.inputValue(), 'ko');
    assert.deepEqual(await drawer.locator('.person-row .row-copy strong').allTextContents(), ['Kofi Osei']);
    await checkFocus(find);
    assert.equal(await find.evaluate(node => node.selectionStart), 2);
    await page.keyboard.type('f');
    assert.equal(await find.inputValue(), 'kof');

    const search = page.getByRole('searchbox', {name: 'Search groups'});
    await search.click();
    await page.keyboard.type('o');
    await page.keyboard.press('ArrowLeft');
    before = await search.elementHandle();
    await external('External checklist change for the group search');
    await polled(before);
    assert.equal(await search.inputValue(), 'o');
    await checkFocus(search);
    assert.equal(await search.evaluate(node => node.selectionStart), 0);
    await page.keyboard.type('s');
    assert.equal(await search.inputValue(), 'so');
    await search.fill('');

    await go('/groups/grp-harbor-pta/info');
    const month = drawer.locator('input[type="month"]');
    await month.fill('2026-03');
    await page.waitForFunction(() => !document.querySelector('.calendar-dates')?.textContent.startsWith('Loading'));
    const dates = await drawer.locator('.calendar-dates').innerText();
    await month.click({position: {x: 10, y: 10}});
    before = await month.elementHandle();
    await external('External checklist change for the calendar');
    await polled(before);
    await page.waitForFunction(() => !document.querySelector('.calendar-dates')?.textContent.startsWith('Loading'));
    assert.equal(await month.inputValue(), '2026-03');
    assert.equal(await drawer.locator('.calendar-dates').innerText(), dates);
    await checkFocus(month);

    // Point 3: a re-added member shows "Previous profile picture" only for a real picture change.
    await change('members.remove', {group_id: 'grp-osei-care', person_id: 'person-kofi'});
    const kofi = (await read('members.get', 'grp-osei-care', {person_id: 'person-kofi'})).member;
    await go(family + '/info');
    await button('Add member').click();
    await dialog.getByLabel('Contact').selectOption('person-kofi');
    await saved(() => button('Add member', dialog).click());
    const readded = (await read('members.get', 'grp-osei-care', {person_id: 'person-kofi'})).member;
    assert.equal(readded.membership, 'member');
    assert.equal(readded.avatar_asset_id, kofi.avatar_asset_id);
    await go(family + '/info?member=person-kofi');
    const historyRows = drawer.locator('.history-row');
    assert.deepEqual(await historyRows.locator('strong').allTextContents(),
      ['Kofi Osei', 'Kofi Osei', 'Previous profile picture']);
    assert.deepEqual(await historyRows.locator('img').evaluateAll(nodes => nodes.map(n => n.getAttribute('src'))),
      ['/avatars/avatar-kofi-b.png', '/avatars/avatar-kofi-b.png', '/avatars/avatar-kofi.png']);

    // Point 2: the chat list says the signed-in person was removed.
    const friday = (await listed()).groups.find(g => g.group_id === 'grp-friday');
    const removed = await infra.call('env.apply_event', {
      expected_version: (await listed()).version,
      event: {event_id: 'review-daniel-removed', operation: 'member.left', at: friday.virtual_now,
        payload: {group_id: 'grp-friday', person_id: 'person-daniel', reason: 'removed', removed_by: 'person-noah'}}
    });
    assert.equal(removed.status, 'committed', removed.message);
    assert.equal((await listed()).groups.find(g => g.group_id === 'grp-friday').owner_membership, 'removed');
    await go('/');
    const fridayRow = page.locator('.chat-row').filter({hasText: 'Friday Table'});
    assert.equal(await fridayRow.locator('.preview').innerText(), 'You were removed from this group');
    assert.equal(await page.locator('.chat-row .preview').filter({hasText: 'You left this group'}).count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await closePage();
    await infra.close();
    await host.close();
  }
}


async function checkDec28ReviewFixes(browser, errors) {
  const host = await startDemo();
  const infra = new Client('kinthread', 'infra', host.run, host.stateDir, 'dec28-fixes-infra', {registry: host.registry});
  const page = await browser.newPage({viewport: {width: 1280, height: 800}, timezoneId: 'Asia/Tokyo'});
  page.setDefaultTimeout(12000);
  const closePage = watchErrors(page, errors);
  const family = '/groups/grp-osei-care';
  const drawer = page.locator('.drawer');
  const dialog = page.getByRole('dialog');
  const go = async route => {
    await page.goto(host.url + route);
    await checkLayoutAndImages(page);
  };
  const listed = () => host.client.call('kinthread.groups.list', {});
  const readTool = (name, groupId, extra = {}) =>
    host.client.call('kinthread.' + name, groupId ? {group_id: groupId, ...extra} : extra);
  const change = async (name, args) => {
    const result = await host.client.call('kinthread.' + name, {
      ...args, expected_version: (await listed()).version, request_id: randomUUID()
    });
    assert.equal(result.status, 'committed', name + ': ' + result.message);
    return result;
  };
  const advanceClock = async (iso) => {
    const result = await infra.call('env.advance_time', {
      virtual_now: iso, expected_version: (await listed()).version, request_id: randomUUID()
    });
    assert.equal(result.status, 'committed', result.message);
  };
  try {
    await infra.initialize();
    await page.goto(host.accessUrl);
    await checkLayoutAndImages(page);

    // Item 1: unrelated change (task in another group + clock advance) lets saves go through cleanly.
    await go(family + '/checklist');
    await drawer.getByLabel('Task', {exact: true}).fill('Pick up bandages after lunch');
    await change('checklist.add', {group_id: 'grp-harbor-pta', text: 'Other group unrelated task', assignee: null, due_at: null});
    await advanceClock('2026-11-23T18:10:00-08:00');
    await drawer.getByRole('button', {name: 'Add task', exact: true}).click();
    await drawer.locator('.check-row').filter({hasText: 'Pick up bandages after lunch'}).waitFor();

    // Item 1: Care note save succeeds after unrelated change; real conflict + Reload keeps typed text & lets user save again.
    await go(family + '/note');
    const noteBox = drawer.getByLabel('Care note', {exact: true});
    await noteBox.fill('Updated care note after unrelated clock move.');
    await advanceClock('2026-11-23T18:15:00-08:00');
    await drawer.getByRole('button', {name: 'Save note', exact: true}).click();
    await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();
    assert.equal((await readTool('notes.get', 'grp-osei-care')).note.text, 'Updated care note after unrelated clock move.');

    await noteBox.fill('My local conflicting draft.');
    const curNote = await readTool('notes.get', 'grp-osei-care');
    await change('notes.update', {
      group_id: 'grp-osei-care',
      text: 'Another caregiver saved this first.',
      expected_object_version: curNote.note.version
    });
    await drawer.getByRole('button', {name: 'Save note', exact: true}).click();
    await drawer.getByRole('alert').filter({hasText: 'This changed since you opened it.'}).waitFor();
    assert.equal(await noteBox.inputValue(), 'My local conflicting draft.');
    await drawer.getByRole('button', {name: 'Reload', exact: true}).click();
    await page.locator('.pinned').filter({hasText: 'Another caregiver saved this first.'}).waitFor();
    assert.equal(await noteBox.inputValue(), 'My local conflicting draft.');
    await drawer.getByRole('button', {name: 'Keep my draft', exact: true}).click();
    await drawer.getByRole('button', {name: 'Save note', exact: true}).click();
    await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();
    assert.equal((await readTool('notes.get', 'grp-osei-care')).note.text, 'My local conflicting draft.');

    // Item 1: Assistant label, Grant access, and Reveal succeed after unrelated change.
    await go('/settings');
    await drawer.locator('summary').filter({hasText: 'Assistant label'}).click();
    await drawer.getByLabel('New assistant label', {exact: true}).fill('Care helper');
    await advanceClock('2026-11-23T18:20:00-08:00');
    await drawer.getByRole('button', {name: 'Save label', exact: true}).click();
    await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();
    assert.equal((await readTool('assistant_label.get')).label, 'Care helper');

    await go(family + '/vault?item=vi-mom-insurance');
    await drawer.getByLabel('Member', {exact: true}).selectOption('person-kofi');
    await drawer.getByLabel('Access level', {exact: true}).selectOption('view');
    await advanceClock('2026-11-23T18:25:00-08:00');
    await drawer.getByRole('button', {name: 'Grant access', exact: true}).click();
    await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();

    await advanceClock('2026-11-23T18:30:00-08:00');
    await drawer.getByRole('button', {name: 'Reveal Medicare number', exact: true}).click();
    await dialog.getByRole('button', {name: 'Reveal', exact: true}).click();
    await dialog.locator('.clear-value').waitFor();
    await dialog.getByRole('button', {name: 'Done', exact: true}).click();

    // Item 6: Long 73+ char URL in a checklist task wraps with zero horizontal overflow at 1280 and 390 px.
    const longUrlTask = 'Verify https://portal.example.org/care/patient-records/2026/insurance/authorization-summary-99812';
    await go(family + '/checklist');
    await drawer.getByLabel('Task', {exact: true}).fill(longUrlTask);
    await drawer.getByRole('button', {name: 'Add task', exact: true}).click();
    await drawer.locator('.check-row').filter({hasText: longUrlTask}).waitFor();
    for (const vp of [{width: 1280, height: 800}, {width: 390, height: 844}]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(() => {
        const body = document.querySelector('.drawer-body');
        const list = document.querySelector('.check-items');
        return {
          doc: document.documentElement.scrollWidth - window.innerWidth,
          body: body ? body.scrollWidth - body.clientWidth : 0,
          list: list ? list.scrollWidth - list.clientWidth : 0
        };
      });
      assert.deepEqual(overflow, {doc: 0, body: 0, list: 0}, 'Overflow at ' + vp.width + 'px: ' + JSON.stringify(overflow));
    }

    // Item 3: Typed text is preserved across clicking Vault and pressing Back (note & checklist).
    await page.setViewportSize({width: 1280, height: 800});
    await go(family + '/note');
    await drawer.getByLabel('Care note', {exact: true}).fill('Draft preserved across Vault and Back');
    await page.locator('.rail').getByRole('link', {name: 'Vault', exact: true}).click();
    await checkLayoutAndImages(page);
    await page.goBack();
    await checkLayoutAndImages(page);
    assert.equal(await drawer.getByLabel('Care note', {exact: true}).inputValue(), 'Draft preserved across Vault and Back');

    await go(family + '/checklist');
    await drawer.getByLabel('Task', {exact: true}).fill('Task preserved across Vault and Back');
    await page.locator('.rail').getByRole('link', {name: 'Vault', exact: true}).click();
    await checkLayoutAndImages(page);
    await page.goBack();
    await checkLayoutAndImages(page);
    assert.equal(await drawer.getByLabel('Task', {exact: true}).inputValue(), 'Task preserved across Vault and Back');
    await drawer.getByRole('button', {name: 'Add task', exact: true}).click();
    await drawer.locator('.check-row').filter({hasText: 'Task preserved across Vault and Back'}).waitFor();
    await page.locator('.rail').getByRole('link', {name: 'Vault', exact: true}).click();
    await checkLayoutAndImages(page);
    await page.goBack();
    await checkLayoutAndImages(page);
    assert.equal(await drawer.getByLabel('Task', {exact: true}).inputValue(), '');

    // Item 4: Chat search & Admin filter stay when opening a chat; Group info scroll & Find members stay after member -> Back;
    // timeline scroll stays when opening Group info at 1280px and on Back at 1280px and 390px.
    await go('/');
    await page.getByRole('button', {name: 'Admin', exact: true}).click();
    await page.getByRole('searchbox', {name: 'Search groups'}).fill('Osei');
    await page.locator('.chat-row').filter({hasText: 'Osei Family Care'}).click();
    await checkLayoutAndImages(page);
    assert.equal(await page.getByRole('button', {name: 'Admin', exact: true}).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByRole('searchbox', {name: 'Search groups'}).inputValue(), 'Osei');
    await page.getByRole('button', {name: 'All', exact: true}).click();
    await page.getByRole('searchbox', {name: 'Search groups'}).fill('');

    // Timeline scroll at 1280px
    const maxTimelineScroll = await page.evaluate(() => {
      const t = document.querySelector('.timeline');
      return t ? t.scrollHeight - t.clientHeight : 0;
    });
    if (maxTimelineScroll > 80) {
      await page.evaluate(() => { document.querySelector('.timeline').scrollTop = 40; });
      await page.locator('.group-head').getByRole('link', {name: 'Group info', exact: true}).click();
      await checkLayoutAndImages(page);
      assert.equal(await page.evaluate(() => document.querySelector('.timeline').scrollTop), 40);
      await page.goBack();
      await checkLayoutAndImages(page);
      assert.equal(await page.evaluate(() => document.querySelector('.timeline').scrollTop), 40);
    }

    // Group info scroll + Find members preserved after opening a member and pressing Back
    await go(family + '/info');
    const maxDrawerScroll = await page.evaluate(() => {
      const d = document.querySelector('.drawer-body');
      return d ? d.scrollHeight - d.clientHeight : 0;
    });
    const targetScroll = Math.min(350, maxDrawerScroll);
    assert.ok(targetScroll > 100, 'Expected scrollable Group info drawer');
    await page.evaluate((y) => { document.querySelector('.drawer-body').scrollTop = y; }, targetScroll);
    await drawer.locator('.person-row').first().click();
    await checkLayoutAndImages(page);
    await page.goBack();
    await checkLayoutAndImages(page);
    assert.equal(await page.evaluate(() => document.querySelector('.drawer-body').scrollTop), targetScroll);

    await drawer.getByLabel('Find members', {exact: true}).fill('Ama');
    await drawer.locator('.person-row').filter({hasText: 'Ama'}).first().click();
    await checkLayoutAndImages(page);
    await page.goBack();
    await checkLayoutAndImages(page);
    assert.equal(await drawer.getByLabel('Find members', {exact: true}).inputValue(), 'Ama');
    await drawer.getByLabel('Find members', {exact: true}).fill('');

    // Timeline scroll on Back at 390x844
    await page.setViewportSize({width: 390, height: 844});
    await go(family);
    const mobileMaxScroll = await page.evaluate(() => {
      const t = document.querySelector('.timeline');
      return t ? t.scrollHeight - t.clientHeight : 0;
    });
    if (mobileMaxScroll > 80) {
      await page.evaluate(() => { document.querySelector('.timeline').scrollTop = 40; });
      await page.locator('.group-head').getByRole('link', {name: 'Group info', exact: true}).click();
      await checkLayoutAndImages(page);
      await page.goBack();
      await checkLayoutAndImages(page);
      assert.equal(await page.evaluate(() => document.querySelector('.timeline').scrollTop), 40);
    }

    // Item 2: Phone 390x844 double-tap on Revoke / Complete / Remove does NOT confirm before reading; normal tap and Enter still work.
    await page.setViewportSize({width: 390, height: 844});
    await go(family + '/vault?item=vi-mom-insurance');
    const revokeBtn = drawer.getByRole('button', {name: 'Revoke', exact: true}).first();
    await revokeBtn.evaluate(node => node.scrollIntoView({block: 'center'}));
    const revokeBox = await revokeBtn.boundingBox();
    const rx = revokeBox.x + revokeBox.width / 2;
    const ry = revokeBox.y + revokeBox.height / 2;
    await page.mouse.click(rx, ry);
    await dialog.waitFor();
    await sleep(250);
    await page.mouse.click(rx, ry);
    await sleep(150);
    assert.ok(await dialog.isVisible(), 'Second tap at same spot must not confirm Revoke');
    await dialog.getByRole('button', {name: 'Revoke', exact: true}).click();
    await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();

    // Checklist with 8 tasks at 390x844: double-tap Complete (150ms) and Remove (800ms) must not confirm; Enter still works.
    for (let n = 1; n <= 6; n++) {
      await change('checklist.add', {group_id: 'grp-osei-care', text: 'Mobile task ' + n, assignee: null, due_at: null});
    }
    await go(family + '/checklist');
    const completeBtn = drawer.locator('.check-row').filter({hasText: 'Mobile task 3'}).getByRole('button', {name: 'Complete', exact: true});
    await completeBtn.evaluate(node => node.scrollIntoView({block: 'center'}));
    const cBox = await completeBtn.boundingBox();
    await page.mouse.click(cBox.x + cBox.width / 2, cBox.y + cBox.height / 2);
    await dialog.waitFor();
    await sleep(150);
    await page.mouse.click(cBox.x + cBox.width / 2, cBox.y + cBox.height / 2);
    await sleep(100);
    assert.ok(await dialog.isVisible(), 'Second tap at 150ms must not confirm Complete');
    // Keyboard Enter on the confirm button still works.
    await dialog.getByRole('button', {name: 'Complete', exact: true}).focus();
    await page.keyboard.press('Enter');
    await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();

    const removeBtn = drawer.locator('.check-row').filter({hasText: 'Mobile task 4'}).getByRole('button', {name: 'Remove', exact: true});
    await removeBtn.evaluate(node => node.scrollIntoView({block: 'center'}));
    const rmBox = await removeBtn.boundingBox();
    await page.mouse.click(rmBox.x + rmBox.width / 2, rmBox.y + rmBox.height / 2);
    await dialog.waitFor();
    await sleep(800);
    await page.mouse.click(rmBox.x + rmBox.width / 2, rmBox.y + rmBox.height / 2);
    await sleep(100);
    assert.ok(await dialog.isVisible(), 'Second tap at 800ms must not confirm Remove');
    await dialog.getByRole('button', {name: 'Cancel', exact: true}).click();

    // Item 5: Raw error texts — calendar year 20276, calendar offline, and offline page load.
    await page.setViewportSize({width: 1280, height: 800});
    await go('/groups/grp-harbor-pta/info');
    const calMonth = drawer.locator('input[type="month"]');
    await calMonth.evaluate(node => {
      node.value = '20276-01';
      node.dispatchEvent(new Event('change', {bubbles: true}));
    });
    const yearErr = await drawer.locator('.calendar-dates').innerText();
    assert.equal(yearErr, 'Enter a valid date and time.');
    assert.doesNotMatch(yearErr, /Invalid time value/i);

    // Offline calendar month change (use a separate page without watchErrors failing on intentional abort)
    const offlinePage = await browser.newPage({viewport: {width: 1280, height: 800}, timezoneId: 'Asia/Tokyo'});
    try {
      await offlinePage.goto(host.accessUrl);
      await checkLayoutAndImages(offlinePage);
      await offlinePage.goto(host.url + '/groups/grp-harbor-pta/info');
      await checkLayoutAndImages(offlinePage);
      await offlinePage.route('**/api/call', async route => {
        const body = route.request().postDataJSON?.();
        if (body?.name === 'kinthread.calendar.list') return route.abort('failed');
        return route.continue();
      });
      const offMonth = offlinePage.locator('.drawer input[type="month"]');
      await offMonth.fill('2026-04');
      await offlinePage.waitForFunction(() => !document.querySelector('.calendar-dates')?.textContent.startsWith('Loading'));
      const calOffErr = await offlinePage.locator('.calendar-dates').innerText();
      assert.doesNotMatch(calOffErr, /Failed to fetch/i);
      assert.match(calOffErr, /connection|reach|load/i);

      await offlinePage.unroute('**/api/call');
      await offlinePage.route('**/session', route => route.abort('failed'));
      await offlinePage.reload();
      await offlinePage.locator('.connection-error [role="alert"]').waitFor();
      const loadErr = await offlinePage.locator('.connection-error [role="alert"]').innerText();
      assert.doesNotMatch(loadErr, /Failed to fetch/i);
      assert.match(loadErr, /connection|reach/i);
    } finally {
      await offlinePage.close();
    }
  } finally {
    await closePage();
    await infra.close();
    await host.close();
  }
}

async function checkDec29ReviewFixes(browser, errors) {
  for (const viewport of [{width: 1280, height: 800}, {width: 390, height: 844}]) {
    const host = await startDemo();
    const infra = new Client('kinthread', 'infra', host.run, host.stateDir, 'dec29-fixes-infra', {registry: host.registry});
    const page = await browser.newPage({viewport, timezoneId: 'Asia/Tokyo'});
    page.setDefaultTimeout(8000);
    const closePage = watchErrors(page, errors);
    const groupId = 'grp-osei-care';
    const family = '/groups/' + groupId;
    const at = ' at ' + viewport.width + 'px';
    const drawer = page.locator('.drawer');
    const dialog = page.getByRole('dialog');
    const button = (name, scope = drawer) => scope.getByRole('button', {name, exact: true});
    const go = async route => {
      await page.goto(host.url + route);
      await checkLayoutAndImages(page);
    };
    const follow = async locator => {
      await locator.click();
      await checkLayoutAndImages(page);
    };
    const back = async () => {
      await page.goBack();
      await checkLayoutAndImages(page);
    };
    const listed = () => callWithLockRetry(host.client, 'kinthread.groups.list', {});
    const read = (name, extra = {}) => callWithLockRetry(host.client, 'kinthread.' + name, {group_id: groupId, ...extra});
    const change = async (name, args) => {
      const result = await callWithLockRetry(host.client, 'kinthread.' + name, {
        ...args, expected_version: (await listed()).version, request_id: randomUUID()});
      assert.equal(result.status, 'committed', name + ': ' + result.message);
      return result;
    };
    const simulate = async (operation, payload) => {
      const now = await listed();
      const result = await callWithLockRetry(infra, 'env.apply_event', {expected_version: now.version,
        event: {event_id: 'dec29-' + randomUUID(), operation, at: now.groups[0].virtual_now,
          payload: {group_id: groupId, ...payload}}});
      assert.equal(result.status, 'committed', operation + ': ' + result.message);
    };
    const redrawn = async perform => {
      const before = await page.locator('#app > *').last().elementHandle();
      await perform();
      await page.waitForFunction(node => !node.isConnected, before);
      await checkLayoutAndImages(page);
    };
    const writes = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname !== '/api/call') return;
      const body = request.postDataJSON();
      if (body.arguments.request_id) writes.push(body);
    });
    // The answer to the next write is lost after the host has applied it.
    await page.addInitScript(() => {
      const send = window.fetch;
      window.fetch = async (...params) => {
        const response = await send(...params);
        if (window.dropNextReply && params[0] === '/api/call' && JSON.parse(params[1].body).arguments.request_id) {
          window.dropNextReply = false;
          throw new TypeError('Failed to fetch');
        }
        return response;
      };
    });
    const loseReply = async perform => {
      await page.evaluate(() => { window.dropNextReply = true; });
      await perform();
      await page.getByText('The response was interrupted. Try again with the same changes.').waitFor();
    };
    const conflict = drawer.locator('.draft-conflict');
    const noteBox = drawer.getByLabel('Care note', {exact: true});
    const note = async () => (await read('notes.get')).note;
    const mercyNote = async text => simulate('notes.updated_by_other',
      {person_id: 'person-mercy', expected_version: (await note()).version, text});
    const mercyTask = text => simulate('checklist.updated_by_other',
      {person_id: 'person-mercy', action: 'add', item_id: 'ck-' + randomUUID(), text});
    const expectConflict = async (latest, save) => {
      await conflict.waitFor({timeout: 4000}).catch(() => assert.fail('No notice that the record changed' + at));
      assert.match(await conflict.innerText(), /changed after your draft was written/);
      assert.ok((await conflict.locator('.draft-latest').innerText()).includes(latest), 'Latest version is shown' + at);
      assert.ok(await button(save).isDisabled(), save + ' waits for a choice' + at);
      assert.equal(await drawer.locator('.drawer-body').evaluate(node => node.scrollWidth - node.clientWidth), 0);
    };
    const place = () => page.locator('.timeline').evaluate(node => {
      const last = node.querySelector('.system-line:last-child');
      return {top: node.scrollTop, max: node.scrollHeight - node.clientHeight, text: last.textContent,
        lastVisible: last.getBoundingClientRect().bottom <= node.getBoundingClientRect().bottom + 1};
    });
    const expectBottom = async (text, why) => {
      const now = await place();
      assert.ok(now.max > 200, 'The timeline scrolls' + at);
      assert.ok(now.text.includes(text), why + ': ' + now.text);
      assert.ok(now.max - now.top <= 1 && now.lastVisible, why + at + ': ' + JSON.stringify(now));
    };
    const toChats = () => follow(viewport.width < 900
      ? page.getByRole('link', {name: 'Back to chats', exact: true})
      : page.locator('.rail').getByRole('link', {name: 'Chats', exact: true}));
    const openGroup = () => follow(page.locator('.chat-row').filter({hasText: 'Osei Family Care'}));
    const openPinned = () => follow(page.locator('.pinned'));

    const scenarios = {
      async restoredDraft() {
        await go(family);
        await openPinned();
        const original = await note();
        const mine = original.text + ' My own addition.';
        await noteBox.fill(mine);
        await back();
        const theirs = original.text + ' Mercy moved the visit to Friday.';
        await mercyNote(theirs);
        await openPinned();
        assert.equal(await noteBox.inputValue(), mine);
        await expectConflict(theirs, 'Save note');
        assert.match(await conflict.innerText(), /Mercy Osei/);
        // The choice stays open across another trip away and back.
        await back();
        await openPinned();
        await expectConflict(theirs, 'Save note');
        assert.equal((await note()).text, theirs);

        await button('Keep my draft').click();
        assert.equal(await noteBox.inputValue(), mine);
        assert.ok((await conflict.innerText()).includes(theirs));
        // Keeping the draft accepts only the version that was shown.
        await mercyNote('Mercy changed it once more.');
        writes.length = 0;
        await button('Save note').click();
        await drawer.getByRole('alert').filter({hasText: 'This changed since you opened it.'}).waitFor();
        assert.equal(writes[0].arguments.expected_object_version, original.version + 1);
        assert.equal((await note()).text, 'Mercy changed it once more.');
        await redrawn(() => button('Reload').click());
        await expectConflict('Mercy changed it once more.', 'Save note');
        await button('Discard my draft').click();
        assert.equal(await noteBox.inputValue(), 'Mercy changed it once more.');
        assert.equal(await conflict.count(), 0);
        await back();
        await openPinned();
        assert.equal(await noteBox.inputValue(), 'Mercy changed it once more.');

        // An unrelated change while away is no conflict, and the save carries the draft's own base.
        await noteBox.fill('Draft kept through an unrelated change.');
        const base = (await read('notes.get'));
        await back();
        await mercyTask('Unrelated task while drafting');
        await openPinned();
        assert.equal(await conflict.count(), 0);
        writes.length = 0;
        await redrawn(() => button('Save note').click());
        assert.deepEqual(writes[0].arguments.expected_version, base.version);
        assert.equal(writes[0].arguments.expected_object_version, base.note.version);
        assert.equal((await note()).text, 'Draft kept through an unrelated change.');
      },
      async reloadConflict() {
        await go(family + '/note');
        await noteBox.fill('My draft from before the conflict.');
        await mercyNote('Mercy saved this while I was typing.');
        await button('Save note').click();
        await redrawn(() => button('Reload').click());
        assert.equal(await noteBox.inputValue(), 'My draft from before the conflict.');
        await expectConflict('Mercy saved this while I was typing.', 'Save note');
        await button('Keep my draft').click();
        await redrawn(() => button('Save note').click());
        assert.equal((await note()).text, 'My draft from before the conflict.');
        assert.equal(await conflict.count(), 0);
      },
      async otherForms() {
        // Group settings
        await go(family + '/info');
        const announce = drawer.getByRole('switch', {name: 'Announce profile changes'});
        const {group} = await read('groups.get');
        await announce.setChecked(!group.settings.announce_profile_changes);
        await go(family);
        await change('groups.settings.update', {group_id: groupId, expected_object_version: group.settings_version,
          settings: {admins_only_settings: !group.settings.admins_only_settings}});
        await go(family + '/info');
        await expectConflict('Admins-only settings: ' + (group.settings.admins_only_settings ? 'Off' : 'On'), 'Save changes');
        assert.equal(await announce.isChecked(), !group.settings.announce_profile_changes);
        await button('Keep my draft').click();
        await redrawn(() => button('Save changes').click());
        assert.deepEqual((await read('groups.get')).group.settings, {
          announce_profile_changes: !group.settings.announce_profile_changes,
          admins_only_settings: !group.settings.admins_only_settings});

        // Member role
        await go(family + '/info?member=person-ama');
        await drawer.getByLabel('Group role').selectOption('admin');
        await go(family);
        await simulate('role.changed', {person_id: 'person-ama', role: 'aide', changed_by: 'person-mercy'});
        await go(family + '/info?member=person-ama');
        await expectConflict('Aide', 'Change role');
        await button('Discard my draft').click();
        assert.equal(await drawer.getByLabel('Group role').inputValue(), 'aide');

        // Assistant label
        await go('/settings');
        await drawer.locator('summary').filter({hasText: 'Assistant label'}).click();
        await drawer.getByLabel('New assistant label').fill('My helper');
        await go(family);
        await change('assistant_label.update', {label: 'Their helper'});
        await go('/settings');
        await expectConflict('Their helper', 'Save label');
        await button('Keep my draft').click();
        await redrawn(() => button('Save label').click());
        assert.equal((await callWithLockRetry(host.client, 'kinthread.assistant_label.get', {})).label, 'My helper');

        // Vault value dialog
        await go(family + '/vault?item=vi-advance');
        await button('Edit Location').click();
        await dialog.getByLabel('New value').fill('Lower shelf 41');
        await simulate('vault.item.changed', {vault_item_id: 'vi-advance', field: 'where', value: 'Attic box 87',
          changed_by: 'person-mercy'});
        await button('Save value', dialog).click();
        await button('Reload', dialog).click();
        await dialog.locator('.draft-conflict').waitFor();
        assert.doesNotMatch(await dialog.innerText(), /Attic box/);
        assert.ok(await button('Save value', dialog).isDisabled());
        await button('Keep my draft', dialog).click();
        await redrawn(() => button('Save value', dialog).click());
      },
      async followsLatest() {
        await go('/');
        await openGroup();
        await expectBottom('', 'First open');
        await toChats();
        await mercyTask('Mercy added this meanwhile');
        await openGroup();
        await expectBottom('Mercy added this meanwhile', 'Reopening after another person added a task');

        await follow(page.locator('.group-head').getByRole('link', {name: 'Group info', exact: true}));
        await follow(drawer.getByRole('link', {name: 'Checklist', exact: true}));
        await drawer.getByLabel('Task', {exact: true}).fill('I added this myself');
        await redrawn(() => button('Add task').click());
        if (viewport.width >= 900) await expectBottom('I added this myself', 'Redraw after saving');
        await back();
        await back();
        await expectBottom('I added this myself', 'Back after adding a task');

        await redrawn(() => mercyTask('Arrived while watching'));
        await expectBottom('Arrived while watching', 'Live update');

        // A timeline drawn hidden on a narrow screen opens at the bottom once the window is wide.
        await page.setViewportSize({width: 390, height: 844});
        await go(family + '/info');
        await page.setViewportSize({width: 1280, height: 700});
        await page.waitForFunction(() => {
          const node = document.querySelector('.timeline');
          return node.clientHeight > 0 && node.scrollHeight - node.clientHeight - node.scrollTop <= 1;
        });
        await page.setViewportSize(viewport);
      },
      async keepsPlace() {
        await go(family);
        await page.locator('.timeline').evaluate(node => { node.scrollTop = 300; });
        await toChats();
        await mercyTask('Arrived while scrolled up');
        await openGroup();
        assert.equal((await place()).top, 300);
        const jump = page.getByRole('button', {name: '1 new update, go to latest activity'});
        await jump.waitFor();
        await redrawn(() => mercyTask('And another one'));
        assert.equal((await place()).top, 300);
        await page.getByRole('button', {name: '2 new updates, go to latest activity'}).click();
        await expectBottom('And another one', 'Jump to latest');
        assert.equal(await page.locator('.new-activity').count(), 0);
        await checkFocus(page.locator('.timeline'));
        // Keyboard users can still reach the timeline with Tab.
        await page.locator('.pinned').focus();
        await page.keyboard.press('Tab');
        await checkFocus(page.locator('.timeline'));
        await toChats();
        await mercyTask('After jumping down');
        await openGroup();
        await expectBottom('After jumping down', 'Reopening after the jump');
      },
      async lostReplies() {
        await go(family + '/checklist');
        await drawer.getByLabel('Task', {exact: true}).fill('Only once');
        await loseReply(() => button('Add task').click());
        await go(family);
        await go(family + '/checklist');
        await redrawn(() => button('Add task').click());
        assert.equal((await read('checklist.list')).items.filter(i => i.text === 'Only once').length, 1);

        await go(family + '/info');
        const before = (await read('groups.get')).group;
        await drawer.getByRole('switch', {name: 'Announce profile changes'}).setChecked(!before.settings.announce_profile_changes);
        await loseReply(() => button('Save changes').click());
        await redrawn(() => button('Save changes').click());
        assert.equal((await read('groups.get')).group.settings_version, before.settings_version + 1);

        const count = async kind => (await read('activity.list')).items.filter(a => a.kind === kind).length;
        await go(family + '/info?member=person-kofi');
        await button('Remove member').click();
        await loseReply(() => button('Remove member', dialog).click());
        await redrawn(() => button('Remove member', dialog).click());
        assert.equal((await read('members.get', {person_id: 'person-kofi'})).member.membership, 'removed');

        await go(family + '/info?member=person-mercy');
        const transfers = await count('ownership');
        await button('Transfer ownership').click();
        await loseReply(() => button('Transfer ownership', dialog).click());
        await redrawn(() => button('Transfer ownership', dialog).click());
        assert.equal((await read('members.get', {person_id: 'person-mercy'})).member.role, 'owner');
        assert.equal(await count('ownership'), transfers + 1);
      }
    };
    try {
      await infra.initialize();
      await page.goto(host.accessUrl);
      await checkLayoutAndImages(page);
      for (const scenario of Object.values(scenarios)) await scenario();
    } finally {
      await closePage();
      await infra.close();
      await host.close();
    }
  }
}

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
    const closePage = watchErrors(page, errors);
    await checkFamilyFixture(browser, errors);
    await checkDraftPreservation(browser, errors);
    await checkReviewFixes(browser, errors);
    await checkDec28ReviewFixes(browser, errors);
    await checkDec29ReviewFixes(browser, errors);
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
    const snap = async () => (await callWithLockRetry(infra, 'env.snapshot')).snapshot;
    const clock = new Date((await snap()).virtual_now);
    await page.clock.setFixedTime(new Date('2035-07-04T00:00:00Z'));
    const read = async (name, args = {}) => {
      const r = await callWithLockRetry(agent, 'kinthread.' + name, args);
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
      await checkLayoutAndImages(page);
    };
    const reload = async () => {
      await page.reload();
      await checkLayoutAndImages(page);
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
        await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();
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
    async function finishReveal() {
      const oldDrawer = await drawer.elementHandle();
      await button('Done', dialog).click();
      await page.waitForFunction(node => !node.isConnected, oldDrawer);
      await page.locator('.toast').filter({hasText: 'Saved'}).waitFor();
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
    const fit = () => checkLayoutAndImages(page);
    await page.goto(host.accessUrl);
    await visible('.intro');
    assert.equal(new URL(page.url()).hash, '');
    assert.equal(await page.locator('.chat-row').count(), 3);
    await checkPublicPhotos(page, host);
    assert.deepEqual(await page.locator('.chat-row strong').allTextContents(),
      ['Osei Family Care', 'Harbor School Parents', 'Friday Table']);
    assert.match(await page.locator('.chat-row').nth(1).innerText(), /Nov 3, 2026/);
    for (const [group, title] of [[school, 'Pantry volunteer cupboard'], [friends, 'Courtyard supper reservation']]) {
      await go('/groups/' + group.group_id + '/vault');
      assert.equal(await drawer.locator('.vault-row strong').innerText(), title);
      await go('/groups/' + group.group_id + '/note');
      await drawer.locator('summary').click();
      const notes = drawer.locator('.note-history .history-row');
      const versions = (await read('notes.history', group)).versions.slice().reverse();
      const texts = await notes.locator('p').allTextContents();
      assert.deepEqual(texts, versions.map(v => v.text));
      assert.equal(new Set(texts.map(t => t.slice(t.indexOf(':') + 1).trim())).size, texts.length);
      assert.ok(new Set(versions.map(v => v.person_id)).size > 1);
      assert.ok(new Set(versions.map(v => v.at.slice(8, 16))).size > 1);
      const lines = await page.locator('.system-line').allTextContents();
      assert.equal(lines.filter(t => t.includes(' joined.')).length, (await read('members.list', group)).members.length);
    }
    await go('/');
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
    for (const text of ['Mercy Osei revealed Medicare number on Mom: insurance and access.',
      'updated the care note.', 'completed the task', 'gave Daniel Osei manage access to Advance folder.']) {
      assert.ok((await page.locator('.timeline').innerText()).includes(text), text);
    }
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
    await drawer.locator('.identity img[src="/avatars/avatar-mercy-b.png"]').waitFor();
    await fit();
    assert.ok((await page.locator('.history-row .avatar').count()) > 1);
    assert.ok(await button('Change role').isDisabled());
    await page.getByLabel('Group role').selectOption('member');
    await write('roles.set', () => click('Change role'));
    assert.equal((await read('members.get', { ...family, person_id: 'person-mercy' })).member.role, 'member');
    assert.equal(await page.getByLabel('Group role').inputValue(), 'member');
    await checkFocus(page.getByLabel('Group role'));
    await page.getByRole('link', { name: 'All members' }).click();
    await page.getByRole('searchbox', { name: 'Find members' }).fill('');
    await click('Add member');
    await checkFocus(dialog.getByLabel('Contact'));
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    await checkFocus(button('Add member'));
    await click('Add member');
    await dialog.getByLabel('Contact').selectOption('person-ines');
    await write('members.add', () => button('Add member', dialog).click());
    assert.equal(
      (await read('members.get', { ...family, person_id: 'person-ines' })).member.membership,
      'member'
    );
    await checkFocus(button('Add member'));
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
    assert.ok(await button('Save changes').isDisabled());
    assert.ok(await button('Add member').isDisabled());
    await search.fill('Priya Shah');
    assert.deepEqual((await drawer.locator('.person-row .row-copy small').allTextContents()).sort(),
      ['@priya-shah', '@priya-shah-east']);
    await drawer.locator('.person-row').filter({ has: page.getByText('@priya-shah', { exact: true }) }).click();
    await see('@priya-shah', drawer.locator('.identity'));
    await visible('.comparison');
    assert.equal(await page.locator('.comparison').count(), 3);
    assert.equal(await drawer.locator('.identity img.avatar').getAttribute('src'), '/avatars/avatar-default.png');
    assert.equal(await drawer.locator('.identity .avatar').getAttribute('alt'), 'Priya Shah default profile picture');
    assert.equal(await drawer.locator('.identity .avatar').innerText(), '');
    const historyAvatars = await drawer.locator('.history-row .avatar').evaluateAll(nodes => nodes.map(n => n.getAttribute('src')));
    assert.ok(historyAvatars.length > 0 && historyAvatars.every(src => src === '/avatars/avatar-default.png'), JSON.stringify(historyAvatars));
    await shots('05-identity');
    for (const label of ['Change role', 'Remove member', 'Transfer ownership']) assert.ok(await button(label).isDisabled());

    await go('/groups/' + school.group_id + '/info');
    const rowAvatars = await drawer.locator('.person-row .avatar').evaluateAll(nodes => nodes.map(n => n.getAttribute('src')));
    assert.ok(rowAvatars.length > 0 && rowAvatars.every(src => src === '/avatars/avatar-default.png'), JSON.stringify(rowAvatars));

    await page.getByRole('link', { name: 'Vault', exact: true }).click();
    await drawer.locator('.vault-row').first().click();
    await refusal(
      'vault.reveal',
      () => modalConfirm('Reveal Location', 'Reveal'),
      'vault_access_denied',
      'You need an active reveal or manage grant for this item.'
    );
    const allItems = drawer.getByRole('link', { name: 'All vault items', exact: true });
    await page.setViewportSize({width: 390, height: 844});
    for (const id of ['nope', 'bad%20id', '%E0%A4', '%2F%2F', 'x'.repeat(300)]) {
      await go(base + '/vault?item=' + id);
      await see('Item not found', drawer);
      await allItems.waitFor();
      assert.equal(await page.locator('.sidebar,.timeline').count(), 2);
      assert.equal(await page.title(), 'Shared vault · Kinthread');
    }
    await page.setViewportSize({width: 1280, height: 800});
    await visible('.sidebar');
    await visible('.timeline');
    await allItems.click();
    await visible('.vault-row');
    await go(base + '/vault?item=');
    await visible('.vault-row');
    await go(base + '/vault?item=vi-alarm');
    await see('Front door alarm', drawer);
    await go(base + '/vault?item=vi-mom-ssn');
    await write('vault.reveal', () => modalConfirm('Reveal Social Security number', 'Reveal'));
    await see('919-44-8210', dialog);
    await finishReveal();
    await checkFocus(button('Reveal Social Security number'));
    const latestActivity = async text => {
      assert.ok((await page.locator('.system-line').last().innerText()).startsWith(text), text);
      assert.equal(await page.locator('.chat-row.current .preview').innerText(), text);
    };
    await latestActivity('Kinthread assistant revealed Social Security number on Mom: tax identifier.');
    assert.ok(!(await page.locator('body').innerText()).includes('919-44-8210'));
    await go(base + '/vault?item=vi-advance');
    await write('vault.access.grant', () => click('Grant access'));
    await checkFocus(button('Grant access'));
    await latestActivity('Kinthread assistant gave Daniel Osei view access to Advance folder.');
    await click('Edit Location');
    await dialog.getByLabel('New value').fill('Upper shelf');
    await write('vault.item.update', () => button('Save value', dialog).click());
    await latestActivity('Kinthread assistant updated Location on Advance folder.');
    await write('vault.reveal', () => modalConfirm('Reveal Location', 'Reveal'));
    await see('Upper shelf', dialog);
    await finishReveal();
    await checkFocus(button('Reveal Location'));
    await latestActivity('Kinthread assistant revealed Location on Advance folder.');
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
    await finishReveal();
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
    await checkFocus(button('Grant access'));
    await button('Revoke', kofi).click();
    await checkFocus(button('Cancel', dialog));
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    await checkFocus(button('Revoke', kofi));
    await see('Reveal · Active', kofi);
    await write('vault.access.revoke', async () => {
      await button('Revoke', kofi).click();
      await button('Revoke', dialog).click();
    });
    await checkFocus(page.getByLabel('Member', {exact: true}));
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
    const changed = await callWithLockRetry(agent, 'kinthread.notes.update', {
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
    await see(independent, page.locator('.pinned').first());
    assert.equal(await draft.inputValue(), "Mum's physio moved to Thursday 3 pm. Kofi can drive her.");
    assert.equal((await read('notes.history', family)).versions.at(-1).text, independent);

    await page.getByRole('link', { name: 'Group info', exact: true }).click();
    await page.getByRole('link', { name: 'Checklist', exact: true }).click();
    const seededRow = text => page.locator('.check-row').filter({hasText: text}).locator('small');
    assert.equal(await seededRow('Confirm Mom’s ride home').innerText(), 'Open · Mercy Osei · Due Nov 25, 2026 · 6:00 PM');
    assert.equal(await seededRow('Pack Mom’s folding seat').innerText(), 'Done · Daniel Osei · Apr 27, 2025 · 8:30 AM');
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
    await checkFocus(button('Add task'));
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
      if (status === 'removed') {
        assert.equal(await row.count(), 0);
        await checkFocus(button('Reopen', page.locator('.check-row').last()));
      } else {
        assert.match(await row.innerText(), new RegExp(status, 'i'));
        await checkFocus(button(status === 'done' ? 'Reopen' : 'Complete', row));
      }
    }
    const future = (await read('checklist.list', family)).items.find(i => i.due_at?.startsWith('2026-11-25'));
    const futureRow = page.locator('.check-row').filter({ hasText: future.text });
    assert.doesNotMatch(await futureRow.innerText(), /Past due/);
    await button('Complete', futureRow).click();
    const completed = await callWithLockRetry(agent, 'kinthread.checklist.complete', {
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

    await page.setViewportSize({width: 390, height: 844});
    for (const route of [base + '/bogus', base + '/info/deep', base + '/checklist/extra', base + '/group', '/settings/x', '/foo/bar/baz', '/unknown']) {
      await go(route);
      await drawer.getByRole('heading', { name: 'Page not found', exact: true }).waitFor();
      assert.equal(await drawer.getAttribute('aria-label'), 'Page not found');
      assert.doesNotMatch(await drawer.innerText(), /Group workspace/);
      assert.equal(await page.title(), 'Page not found · Kinthread');
    }
    await page.setViewportSize({width: 1280, height: 800});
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
      bundle: state.resources.bundle,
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
    await closePage();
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
      'Passed single-fixture and demo GUI checks, including photos, focus, live writes, draft preservation and mobile layout. Evidence in ' + root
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
