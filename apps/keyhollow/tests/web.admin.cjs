'use strict';
// The Admin Console in Chromium, called from tests/web.browser.cjs. It starts its own
// Host on a fresh run of the fixture, so the checks do not depend on what the other
// pages changed, signs in and uses every Admin Console area: the switchers, Shared
// folders with "Assign access", Members (confirm with the fingerprint phrase, invite with
// custom permissions and a shared folder, edit, revoke, restore, remove, the bulk dialog,
// the export and a member's events), Groups, Event logs with its range, paging and export,
// the reports and the member access export, Billing with a test card and a plan change,
// the upgrade states of the Families plan, Organization info, the policy drawers, Import,
// Export and the pages that cannot work here. Each change is read back through MCP, and
// the pages at 390 pixels must not overflow.
const fs = require('node:fs');
const path = require('node:path');
const {MASTER, ZONE} = require('./support.cjs');

module.exports = async function adminChecks({browser, record, errors, out, start, Client, registry, stateDir}) {
  const run = 'browser-admin';
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const mcp = new Client('keyhollow', 'agent', run, stateDir, 'keyhollow-browser-admin', {registry});
  const infra = new Client('keyhollow', 'infra', run, stateDir, 'keyhollow-browser-admin-loader', {registry});
  const context = await browser.newContext({viewport:{width:1440, height:900}, timezoneId:ZONE});
  try {
    await mcp.initialize(); await infra.initialize();
    // The App's default seed is the family dataset; these checks run on a fresh run of the smoke fixture.
    record('The Admin Console run loads the smoke fixture', (await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version,
      request_id:'admin-load-smoke', ...require('../dev/bundles.cjs').smokeSeed()})).status === 'ready');
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const settled = async () => { await page.waitForTimeout(150); await page.locator('#app[aria-busy=false]').waitFor(); };
    const go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await settled(); };
    const button = (name, scope = page) => scope.getByRole('button', {name, exact:true}).first();
    const dialog = name => page.getByRole('dialog', {name});
    const toast = async text => {
      await page.locator('.toast:not([data-seen])', {hasText:text}).first().waitFor();
      await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => { t.dataset.seen = '1'; }));
      return true;
    };
    const heading = async () => (await page.locator('main h1').first().textContent()).trim();
    const shot = name => page.screenshot({path:path.join(out, name + '.png')});
    await page.goto(host.accessUrl);
    await settled();
    await button('Continue').click();
    await page.getByLabel('Master password').fill(MASTER);
    await button('Log in').click();
    await page.waitForURL(/#\/vault$/);
    await settled();

    // The Admin Console: the switcher, the shared folders page, Members, Groups, Reporting,
    // Billing and Settings, each change read back through MCP.
    const OFFICE = 'organization-2', HOME = 'organization-1', office = '#/organizations/' + OFFICE, home = '#/organizations/' + HOME;
    const members = async (org = OFFICE, status = 'all') => (await mcp.call('keyhollow.members.list', {organization_id:org, status})).members;
    const statusTab = name => page.getByRole('group', {name:'Member status filter'}).getByRole('button', {name:new RegExp('^' + name)});
    const memberRow = name => page.locator('main table tbody tr', {hasText:name});
    const download = async run => { const [file] = await Promise.all([page.waitForEvent('download'), run()]); return file; };
    await page.getByRole('button', {name:'Switch products'}).click();
    await page.getByRole('menuitem', {name:'Admin Console'}).click();
    await settled();
    record('The product switcher opens the Admin Console on its first area, Shared folders', /#\/organizations\/[^/]+\/vault/.test(page.url()) && await heading() === 'Shared folders');
    const adminNav = page.getByRole('navigation', {name:'Side navigation'});
    await go(office);
    record('The organization root opens Shared folders', page.url().endsWith(office + '/vault'));
    for (const label of ['Access Intelligence', 'Privileged Controls']) {
      const entry = adminNav.getByRole('button', {name:label});
      record(label + ' keeps its entry, disabled, with its reason', await entry.isDisabled() && /flag/.test(await entry.locator('xpath=..').getAttribute('title')));
    }

    // Shared folders: the root rows, a folder, the type filters, the folder dialogs and "Assign access".
    record('The root lists the top-level shared folders and Unassigned', (await page.locator('main table tbody tr').allTextContents()).map(t => t.split(/Manage|Edit items|View/)[0].trim())
      .join('|').includes('Banking') && await page.locator('main table tbody tr', {hasText:'Unassigned'}).count() === 1);
    await page.getByRole('link', {name:'Clients', exact:true}).click();
    await settled();
    record('A shared folder opens with its breadcrumbs and its child folder', await heading() === 'Clients' && await page.getByRole('link', {name:'Payroll'}).count() === 1);
    // The household's items: a folder lists its items, a type filter lists the organization's items of that type.
    await go(home + '/vault?sharedFolderId=collection-1');
    const household = (await mcp.call('keyhollow.items.list', {scope:'shared_folder', collection_id:'collection-1'})).items;
    record('A shared folder lists its items with their permission', await page.locator('main table tbody tr').count() === household.length &&
      await page.locator('main table tbody tr', {hasText:'Xfinity'}).getByText('Manage').count() === 1);
    await page.getByRole('link', {name:'Login', exact:true}).click();
    await settled();
    const logins = (await mcp.call('keyhollow.items.list', {scope:'organization', organization_id:HOME, type:'login'})).items;
    record('The Login filter lists the organization\'s logins with their shared folders', page.url().includes('type=login') &&
      await page.locator('main table tbody tr').count() === logins.length && await page.locator('main table thead th', {hasText:'Shared folders'}).count() === 1);
    await page.getByRole('button', {name:'Netflix', exact:true}).click();
    await dialog('View login').waitFor();
    record('An item opens in the item dialog with itemId in the URL', page.url().includes('itemId=item-10'));
    // The Admin Console's item dialog: no vault line or archive button, and a form without the star, the vault choice and "My folders".
    const places = await dialog('View login').locator('.item-places').textContent();
    record('The Admin Console item dialog lists the shared folders without the vault line', places.includes('Streaming') && !places.includes('Okafor Family') &&
      await dialog('View login').getByRole('button', {name:'Archive'}).count() === 0);
    await button('Edit', dialog('View login')).click();
    await dialog('Edit login').waitFor();
    record('The Admin Console edit form has no favourite star, no vault choice and no "My folders"', await dialog('Edit login').getByRole('button', {name:'Favorite'}).count() === 0 &&
      await dialog('Edit login').getByLabel('My folders').count() === 0 && await dialog('Edit login').getByLabel('Vault', {exact:true}).count() === 0 &&
      await dialog('Edit login').getByText('Shared folders').count() >= 1);
    await page.keyboard.press('Escape');
    await settled();
    await page.getByRole('link', {name:'Trash', exact:true}).click();
    await settled();
    record('Trash lists the organization\'s deleted items', page.url().includes('type=trash') && await heading() === 'Shared folders');
    await go(office + '/vault');
    await button('Add').click();
    await page.getByRole('menuitem', {name:'Shared folder'}).click();
    await dialog('Add shared folder').getByLabel('Name').fill('Audit 2026');
    await button('Save', dialog('Add shared folder')).click();
    await toast('Shared folder added Audit 2026.');
    const audit = (await mcp.call('keyhollow.collections.list', {organization_id:OFFICE})).collections.find(c => c.name === 'Audit 2026');
    record('Add, Shared folder creates the folder through collection.create', !!audit);
    await page.locator('main table tbody tr', {hasText:'Audit 2026'}).getByRole('checkbox').check();
    await button('Edit access', page.getByRole('toolbar', {name:'Bulk actions'})).click();
    await dialog('Assign access').getByRole('button', {name:'Select groups and members'}).click();
    await page.getByRole('dialog', {name:'Select groups and members'}).getByText('Bookkeepers').click();
    await page.keyboard.press('Tab');
    await page.mouse.click(10, 10);
    await dialog('Assign access').getByRole('row', {name:/Bookkeepers/}).getByRole('combobox').selectOption('manage');
    await button('Save', dialog('Assign access')).click();
    await toast('Shared folder edited');
    const assigned = (await mcp.call('keyhollow.collections.list', {organization_id:OFFICE})).collections.find(c => c.id === audit.id);
    record('"Assign access" saves the folder\'s access through collection.update', assigned.access.some(a => a.group_id === 'group-1' && a.level === 'manage'));
    await page.locator('main table tbody tr', {hasText:'Audit 2026'}).getByRole('button', {name:'Options for Audit 2026'}).click();
    await page.getByRole('menuitem', {name:'Delete'}).click();
    await button('Yes').click();
    await toast('Deleted shared folder Audit 2026.');
    record('The row menu deletes a shared folder', !(await mcp.call('keyhollow.collections.list', {organization_id:OFFICE})).collections.some(c => c.id === audit.id));
    await shot('admin-shared-folders');

    // Members: search, the status toggle, confirm with the fingerprint phrase, invite with a shared folder, edit, revoke, restore, remove, bulk and export.
    await go(office + '/members');
    record('Members lists every member but the revoked ones', await page.locator('main table tbody tr').count() === (await members()).length);
    await page.getByRole('searchbox', {name:'Search members'}).fill('priya');
    await page.waitForTimeout(400);
    await settled();
    record('Search narrows the members through members.list', await page.locator('main table tbody tr').count() === 1);
    await page.getByRole('searchbox', {name:'Search members'}).fill('');
    await page.waitForTimeout(400);
    await settled();
    await statusTab('Needs confirmation').click();
    await settled();
    record('The status toggle shows the members who need confirmation', await page.locator('main table tbody tr').count() === 1 && await memberRow('Mei Tanaka').count() === 1);
    await memberRow('Mei Tanaka').getByRole('button', {name:'Options for Mei Tanaka'}).click();
    await page.getByRole('menuitem', {name:'Confirm'}).click();
    const phrase = (await members(OFFICE, 'needs_confirmation'))[0].fingerprint_phrase;
    record('Confirm shows the member\'s fingerprint phrase', await dialog('Confirm user').getByText(phrase).isVisible());
    await shot('admin-confirm-user');
    await button('Confirm', dialog('Confirm user')).click();
    await toast('Mei Tanaka confirmed.');
    record('Confirming makes the member confirmed', (await members()).find(m => m.email.startsWith('mei.')).status === 'confirmed');
    await statusTab('All').click();
    await settled();
    await button('Invite member').click();
    const invite = dialog('Invite members');
    await invite.getByLabel('Email').fill('not-an-email');
    await button('Invite', invite).click();
    record('An invalid email is refused in the web vault\'s words', await invite.getByText('1 or more emails are invalid').isVisible());
    await invite.getByLabel('Email').fill('auditor@okaforbooks.example');
    await invite.getByLabel('Member role', {exact:true}).selectOption('custom');
    await invite.getByLabel('Access reports').check();
    await invite.getByRole('button', {name:'More settings'}).click();
    await invite.getByRole('button', {name:'Shared folders'}).click();
    await page.getByRole('dialog', {name:'Shared folders'}).getByText('Banking').click();
    await page.mouse.click(10, 10);
    await shot('admin-invite');
    await button('Invite', invite).click();
    await toast('User(s) invited');
    const invited = (await members()).find(m => m.email === 'auditor@okaforbooks.example');
    record('Invite member invites with the Custom role, its permission and a shared folder', invited.status === 'invited' && invited.role === 'custom' &&
      invited.permissions.join() === 'access_reports' && invited.collections.map(c => c.name + ':' + c.level).join() === 'Banking:view');
    await memberRow('Priya Raman').getByRole('button', {name:'Priya Raman', exact:true}).click();
    const edit = dialog('Edit member');
    await edit.getByRole('tab', {name:'Groups'}).click();
    await edit.getByRole('button', {name:'Select groups'}).click();
    await page.getByRole('dialog', {name:'Select groups'}).getByText('Front desk').click();
    await page.mouse.click(10, 10);
    await edit.getByRole('tab', {name:'Details'}).click();
    await edit.getByLabel('Member role', {exact:true}).selectOption('admin');
    await button('Save', edit).click();
    await toast('Edited user Priya Raman.');
    const priya = (await members()).find(m => m.name === 'Priya Raman');
    record('The edit dialog saves the role and the groups through member.update', priya.role === 'admin' && priya.groups.map(g => g.name).join() === 'Bookkeepers,Front desk');
    await memberRow('Jonah Ellery').getByRole('button', {name:'Options for Jonah Ellery'}).click();
    await page.getByRole('menuitem', {name:'Revoke access'}).click();
    await button('Revoke access', page.getByRole('alertdialog')).click();
    await toast('Revoked organization access for Jonah Ellery.');
    await statusTab('Revoked').click();
    await settled();
    await memberRow('Jonah Ellery').getByRole('button', {name:'Options for Jonah Ellery'}).click();
    await page.getByRole('menuitem', {name:'Restore access'}).click();
    await toast('Restored organization access for Jonah Ellery.');
    record('Revoke access and Restore access go through member.revoke and member.restore', (await members()).find(m => m.name === 'Jonah Ellery').status === 'confirmed');
    await statusTab('All').click();
    await settled();
    await memberRow('auditor@okaforbooks.example').getByRole('button', {name:'Options for auditor@okaforbooks.example'}).click();
    await page.getByRole('menuitem', {name:'Remove'}).click();
    await button('Yes').click();
    await toast('Removed user auditor@okaforbooks.example.');
    record('Remove removes the member through member.remove', !(await members()).some(m => m.email === 'auditor@okaforbooks.example'));
    await memberRow('front.desk@okaforbooks.example').getByRole('checkbox').check();
    await page.locator('main table thead').getByRole('button', {name:'Options'}).click();
    await page.getByRole('menuitem', {name:'Revoke access'}).click();
    await button('Revoke members', dialog('Revoke members')).click();
    await dialog('Revoke members').getByText('Revoked organization access successfully').waitFor();
    record('The bulk "Revoke members" dialog reports each member\'s result', (await members(OFFICE, 'revoked')).some(m => m.email.startsWith('front.desk')));
    await button('Close', dialog('Revoke members')).click();
    await settled();
    const exported = await download(() => page.locator('main table thead').getByRole('button', {name:'Export'}).click());
    await toast('Data successfully exported');
    record('Export downloads the members CSV, revoked members included', /^bitwarden_org-members_export_\d{14}\.csv$/.test(exported.suggestedFilename()) &&
      (fs.readFileSync(await exported.path(), 'utf8').match(/"Revoked"/g) || []).length === 3);
    await memberRow('Hannah Kowalski').getByRole('button', {name:'Options for Hannah Kowalski'}).click();
    await page.getByRole('menuitem', {name:'Event logs'}).click();
    await dialog('Event logs').locator('tbody tr').first().waitFor();
    record('A member\'s "Event logs" dialog lists the events the member performed', await dialog('Event logs').getByText('Hannah Kowalski').count() >= 1);
    await button('Close', dialog('Event logs')).click();
    await shot('admin-members');

    // Groups: add with a member and a shared folder, edit the name, delete.
    await go(office + '/groups');
    record('Groups lists the organization\'s groups', await page.locator('main table tbody tr').count() === (await mcp.call('keyhollow.groups.list', {organization_id:OFFICE})).groups.length);
    await button('Add group').click();
    const addGroup = dialog('Add group');
    await addGroup.getByLabel('Name').fill('Auditors');
    await addGroup.getByRole('tab', {name:'Members'}).click();
    await addGroup.getByRole('button', {name:'Select members'}).click();
    await page.getByRole('dialog', {name:'Select members'}).getByText('Theo Brandt').click();
    await page.mouse.click(10, 10);
    await addGroup.getByRole('tab', {name:'Shared folders'}).click();
    await addGroup.getByRole('button', {name:'Select shared folders'}).click();
    await page.getByRole('dialog', {name:'Select shared folders'}).getByText('Office').click();
    await page.mouse.click(10, 10);
    await button('Save', addGroup).click();
    await toast('Group created');
    const auditors = (await mcp.call('keyhollow.groups.list', {organization_id:OFFICE})).groups.find(g => g.name === 'Auditors');
    record('Add group saves the name, members and shared folders through group.create', auditors.members.map(m => m.name).join() === 'Theo Brandt' &&
      auditors.collections.map(c => c.name + ':' + c.level).join() === 'Office:view');
    await page.getByRole('button', {name:'Options for Auditors'}).click();
    await page.getByRole('menuitem', {name:'Edit info'}).click();
    await dialog('Edit group').getByLabel('Name').fill('Auditors 2026');
    await button('Save', dialog('Edit group')).click();
    await toast('Group edited');
    await page.getByRole('button', {name:'Options for Auditors 2026'}).click();
    await page.getByRole('menuitem', {name:'Delete'}).click();
    await button('Yes').click();
    await toast('Deleted group Auditors 2026.');
    record('Edit info renames and Delete removes the group', !(await mcp.call('keyhollow.groups.list', {organization_id:OFFICE})).groups.some(g => g.id === auditors.id));

    // Event logs: the default range, an invalid range, Update, Load more and Export.
    await go(office + '/reporting/events');
    const from = page.getByLabel('From', {exact:true}), to = page.getByLabel('To', {exact:true});
    record('Event logs opens on the last 30 days, 00:00 to 23:59', /T00:00$/.test(await from.inputValue()) && /T23:59$/.test(await to.inputValue()));
    record('Event logs shows 50 events and "Load more"', await page.locator('main table tbody tr').count() === 50 && await button('Load more').isVisible());
    await button('Load more').click();
    await settled();
    record('Load more appends the next page through the continuation token', await page.locator('main table tbody tr').count() > 50);
    const exportedEvents = await download(() => button('Export').click());
    record('Export downloads the events of the range', /^bitwarden_org-events_export_\d{14}\.csv$/.test(exportedEvents.suggestedFilename()) &&
      fs.readFileSync(await exportedEvents.path(), 'utf8').startsWith('"message","appIcon","appName"'));
    await to.fill('2026-01-01T00:00');
    record('Changing a date disables Export until Update runs', await button('Export').isDisabled());
    await button('Update').click();
    await toast('Invalid date range.');
    await from.fill('2026-12-01T00:00');
    await to.fill('2026-12-02T23:59');
    await button('Update').click();
    await settled();
    const december = (await mcp.call('keyhollow.events.list', {organization_id:OFFICE, start:'2026-12-01T00:00', end:'2026-12-02T23:59'})).events;
    record('Update reads the chosen range', await page.locator('main table tbody tr').count() === Math.max(december.length, 1) && await button('Export').isEnabled());
    await shot('admin-event-logs');

    // Reports: the cards, a report, the member access report and its export.
    await go(office + '/reporting/reports');
    record('Reports shows the five vault health cards and Member access', await page.locator('.report-tile').count() === 6);
    await page.getByRole('link', {name:/Member access/}).click();
    await settled();
    const access = await mcp.call('keyhollow.member_access.report', {organization_id:OFFICE});
    record('Member access lists every member with their counts', await page.locator('main table tbody tr').count() === access.members.length);
    const accessCsv = await download(() => button('Export').click());
    record('Member access exports one row per access path', /^bitwarden_member-access_export_\d{14}\.csv$/.test(accessCsv.suggestedFilename()) &&
      fs.readFileSync(await accessCsv.path(), 'utf8').split('\r\n').length === access.export_rows.length + 1);
    await page.locator('main table tbody tr').first().locator('button.item-name').click();
    await page.locator('dialog[open]').waitFor();
    await page.goBack();
    await settled();
    record('Back from Member access closes the member dialog it opened', page.url().endsWith(office + '/reporting/reports') &&
      await page.locator('dialog[open]').count() === 0);
    await go(home + '/reporting/reports/weak-passwords-report');
    record('A household report lists the weak password found by report.get', await page.getByText('Weak passwords found').isVisible() &&
      await page.locator('main table tbody tr').count() === (await mcp.call('keyhollow.report.get', {kind:'weak_passwords', organization_id:HOME})).report.rows.length);
    await go(home + '/reporting/reports');
    await page.getByRole('link', {name:/Member access/}).click();
    await page.getByRole('alertdialog').getByText('Identify security risks by auditing member access').waitFor();
    record('Member access on Families opens the Enterprise upgrade dialog', true);
    await button('Cancel', page.getByRole('alertdialog')).click();

    // The household on Families: the organization switcher, and the upgrade states of pages its plan lacks.
    await go(office + '/members');
    await page.getByRole('navigation', {name:'Side navigation'}).getByRole('button', {name:'Okafor Bookkeeping'}).first().click();
    await page.getByRole('navigation', {name:'Side navigation'}).getByRole('link', {name:'Okafor Family'}).click();
    await settled();
    record('The organization switcher moves to the other organization', page.url().includes(home + '/vault'));
    record('A Families organization has no Groups entry', await page.getByRole('navigation', {name:'Side navigation'}).getByText('Groups', {exact:true}).count() === 0);
    // From here on this browser's clock says June 2031, while the App's clock stays at the
    // fixture's 28 December 2026, 09:00 in New York, so a date taken from the computer shows.
    await page.clock.setFixedTime(new Date('2031-06-15T12:00:00Z'));
    await go(home + '/reporting/events');
    record('Event logs on Families shows the upgrade state with example rows', await page.getByText('Upgrade to see event logs from your organization.').first().isVisible() &&
      await page.locator('main table tbody tr').count() === 11 && await button('Update').isDisabled());
    record('The upgrade state takes its range and example times from the App\'s clock', await from.inputValue() === '2026-11-28T00:00' &&
      await to.inputValue() === '2026-12-28T23:59' && /^Dec 28, 2026,/.test(await page.locator('main table tbody tr td').first().textContent()));
    await shot('admin-events-upgrade');
    record('A Families organization has no Policies entry', await page.getByRole('navigation', {name:'Side navigation'}).getByText('Policies', {exact:true}).count() === 0);
    await go(home + '/settings/policies');
    await toast('Access denied. You do not have permission to view this page.');
    record('Policies on Families is refused with the web vault\'s words', !page.url().endsWith('/settings/policies'));
    await go(home + '/groups');
    await toast('Access denied. You do not have permission to view this page.');
    record('Groups on Families is refused with the web vault\'s words', !page.url().endsWith('/groups'));

    // Billing on the household: the synthetic payment notice, a test card, history and the plan change.
    await go(home + '/billing/payment-details');
    record('Payment details says no real payment is taken', await page.getByText(/no real payment is taken/).first().isVisible());
    await button('Change payment method').click();
    const card = dialog('Change payment method');
    await card.getByLabel('Card number').fill('9000 1111 2222 3333');
    await card.getByLabel('Expiration').fill('04 / 30');
    await card.getByLabel('Security code / CVV').fill('123');
    await card.getByLabel('ZIP / Postal code').fill('19103');
    await button('Save', card).click();
    await toast('Your payment method has been updated.');
    record('A test card is saved through billing.payment_method.update', (await mcp.call('keyhollow.billing.get', {organization_id:HOME})).billing.payment_method.last4 === '3333');
    await go(home + '/billing/history');
    record('Billing history lists the paid invoices', await page.locator('table[aria-label="Paid Invoices"] tbody tr').count() === 2);
    await go(home + '/billing/subscription');
    record('The subscription card shows the plan and its next charge', await page.getByText('Families annual subscription').isVisible() && await page.getByText(/Your next charge is for/).isVisible());
    await button('Upgrade plan').click();
    const plan = dialog('Upgrade your plan');
    await plan.getByRole('radio', {name:/Teams/}).click();
    await shot('admin-change-plan');
    await button('Upgrade', plan).click();
    await toast('Organization upgraded');
    await settled();
    record('Upgrade plan changes the plan through billing.change_plan', (await mcp.call('keyhollow.billing.get', {organization_id:HOME})).billing.plan === 'teams' &&
      await page.getByText('Teams annual subscription').isVisible());
    await page.getByLabel('Subscription seats').fill('7');
    await button('Save', page.locator('.seat-form')).click();
    await toast('Subscription updated');
    record('The seat form saves through billing.update_seats', (await mcp.call('keyhollow.billing.get', {organization_id:HOME})).billing.seats === 7);
    await go(home + '/groups');
    record('After the upgrade the household reaches Groups', await heading() === 'Groups');
    await shot('admin-billing');

    // Settings: Organization info, the shared folder settings, policies, two-step login, import and export.
    await go(office + '/settings/account');
    await page.getByLabel('Organization name').fill('Okafor Bookkeeping LLC');
    await button('Save', page.locator('form.org-info')).click();
    await toast('Organization saved');
    record('Organization info saves the name through organization.update', (await mcp.call('keyhollow.organization.get', {organization_id:OFFICE})).organization.name === 'Okafor Bookkeeping LLC');
    // The save redraws the page; a box ticked before the redraw ends would be drawn unticked again.
    await settled();
    await page.getByLabel('Restrict item deletion to members with the Manage permission').check();
    await page.locator('.settings-block', {hasText:'Shared folders settings'}).getByRole('button', {name:'Save'}).click();
    await toast('Updated shared folder management setting');
    record('The shared folder settings save through organization.update', (await mcp.call('keyhollow.organization.get', {organization_id:OFFICE})).organization.info.settings.limit_item_deletion);
    // tests/web.functions.cjs deletes an organization, purges a vault and views and rotates the API key.
    for (const name of ['Delete organization', 'Purge vault']) record(name + ' is offered in the danger zone', !(await button(name).isDisabled()));
    record('View API key and Rotate API key are offered', !(await button('View API key').isDisabled()) && !(await button('Rotate API key').isDisabled()));
    await go(office + '/settings/policies');
    const policies = (await mcp.call('keyhollow.policies.list', {organization_id:OFFICE})).policies;
    record('Policies lists every shown policy in its section with its status', await page.locator('.policy-row').count() === policies.filter(p => p.shown).length);
    await page.getByRole('button', {name:/^Remove export/}).click();
    const drawer = dialog('Remove export');
    record('A policy opens in the side drawer with Save disabled until it changes', await button('Save', drawer).isDisabled());
    await drawer.getByRole('switch', {name:'Enable policy'}).check();
    await drawer.getByRole('button', {name:'Close'}).click();
    await page.getByRole('alertdialog', {name:'Discard edits'}).waitFor();
    await button('Back to editing').click();
    record('Closing a changed drawer asks to discard the edits', await drawer.isVisible());
    await button('Save', drawer).click();
    await toast('Edited policy Remove export.');
    record('Saving turns the policy on through policy.set', (await mcp.call('keyhollow.policies.list', {organization_id:OFFICE})).policies.find(p => p.type === 10).enabled &&
      await page.locator('.policy-row', {hasText:'Remove export'}).getByText('On').isVisible());
    await page.getByRole('button', {name:/^Session timeout/}).click();
    const timeout = dialog('Session timeout');
    await timeout.getByLabel('Hours').fill('2');
    await timeout.getByLabel('Minutes').fill('30');
    await button('Save', timeout).click();
    await toast('Edited policy Session timeout.');
    record('The session timeout drawer saves a custom time in minutes', (await mcp.call('keyhollow.policies.list', {organization_id:OFFICE})).policies.find(p => p.type === 9).data.minutes === 150);
    await page.getByRole('button', {name:/^Enable fill assist/}).click();
    const fill = dialog('Enable fill assist');
    await fill.getByRole('switch', {name:'Enable policy'}).check();
    await fill.getByRole('radio', {name:/^Custom/}).check();
    await fill.getByRole('textbox', {name:'Custom rule set'}).fill('rules.okaforbooks.example/');
    await button('Save', fill).click();
    await toast('Edited policy Enable fill assist.');
    record('Fill assist saves a custom rule set without its trailing slash', (await mcp.call('keyhollow.policies.list', {organization_id:OFFICE})).policies.find(p => p.type === 22).data.rules_url ===
      'https://rules.okaforbooks.example');
    await go(office + '/settings/policies?policyId=20');
    const banner = dialog('Vault banner');
    await banner.getByRole('switch', {name:'Enable banner'}).check();
    record('A policyId link opens that policy, and Vault banner needs a description', await button('Save', banner).isDisabled());
    await banner.getByLabel('Description').fill('Office closed on 31 December.');
    await button('Save', banner).click();
    await toast('Edited policy Vault banner.');
    record('Vault banner is on with its description', (await mcp.call('keyhollow.policies.list', {organization_id:OFFICE})).policies.find(p => p.type === 20).data.description ===
      'Office closed on 31 December.');
    await shot('admin-policies');
    await go(office + '/settings/two-factor');
    record('Two-step login keeps Duo\'s Manage button, clickable, with its reason', !(await button('Manage').isDisabled()) &&
      await page.getByText('Duo is an outside service').isVisible());
    await go(office + '/settings/tools/import');
    await page.getByLabel('File format').selectOption('bitwarden_csv');
    await page.getByLabel('or copy/paste the import file contents').fill('collections,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n' +
      'Office,login,Office printer,,,0,https://printer.okaforbooks.example,frontdesk,kh-test-printer-2026,\n');
    await button('Import').click();
    await button('Yes').click();
    await dialog('Data successfully imported').waitFor();
    await button('Ok', dialog('Data successfully imported')).click();
    await settled();
    record('Import adds the file\'s items to the organization and opens its vault', page.url().includes(office + '/vault') &&
      (await mcp.call('keyhollow.items.list', {scope:'organization', organization_id:OFFICE})).items.some(i => i.name === 'Office printer'));
    await go(office + '/settings/tools/export');
    await button('Export').click();
    await dialog('Confirm vault export').getByLabel('Master password').fill(MASTER);
    const orgExport = await download(() => button('Continue', dialog('Confirm vault export')).click());
    await toast('Vault data exported');
    record('Export downloads the organization vault after the master password', /^bitwarden_org_export_\d{14}\.json$/.test(orgExport.suggestedFilename()) &&
      JSON.parse(fs.readFileSync(await orgExport.path(), 'utf8')).items.some(i => i.name === 'Office printer'));
    // Single sign-on's Save and Add domain stay clickable and say why (tests/web.functions.cjs clicks them).
    for (const [route, control, disabled] of [['settings/sso', 'Save', false], ['settings/domain-verification', 'Add domain', false], ['integrations/single-sign-on', null]]) {
      await go(office + '/' + route);
      record(route + ' says why it cannot work here', await page.getByText('Not available in Keyhollow').count() + await page.locator('.callout.warning').count() > 0 &&
        (!control || await button(control).isDisabled() === disabled));
    }

    // Member access drill-in opens the edit dialog.
    await go(office + '/reporting/reports/member-access-report');
    await page.getByRole('button', {name:'Theo Brandt', exact:true}).click();
    await dialog('Edit member').waitFor();
    record('Member access opens a member\'s edit dialog', await dialog('Edit member').getByLabel('Access reports').isChecked());
    await button('Cancel', dialog('Edit member')).click().catch(() => {});
    await page.keyboard.press('Escape');
    // The household's vault: item menu, copy, delete, restore, folder dialog.
    await go(home + '/vault?type=login');
    await page.locator('main table tbody tr', {hasText:'Xfinity'}).hover();
    await page.locator('main table tbody tr', {hasText:'Xfinity'}).getByRole('button', {name:'Copy'}).click();
    await page.getByRole('menuitem', {name:'Copy username'}).click();
    await toast('Username copied');
    record('The copy menu copies the username', true);
    await page.locator('main table tbody tr', {hasText:'Netflix'}).getByRole('button', {name:'More options'}).click();
    await page.getByRole('menuitem').first().waitFor();
    const entries = await page.getByRole('menuitem').allTextContents();
    record('The item menu lists the web vault\'s entries', ['Edit', 'Attachments', 'Clone', 'Add to shared folder', 'Delete'].every(e => entries.some(x => x.includes(e))));
    await page.getByRole('menuitem', {name:'Delete'}).click();
    await button('Yes').click();
    await toast('Item sent to trash');
    await page.getByRole('link', {name:'Trash', exact:true}).click();
    await settled();
    await page.locator('main table tbody tr', {hasText:'Netflix'}).getByRole('button', {name:'More options'}).click();
    await page.getByRole('menuitem', {name:'Restore'}).click();
    await toast('Item restored');
    record('Delete and Restore move the item through the trash', !(await mcp.call('keyhollow.item.get', {id:'item-10'})).item.deleted_at);
    await go(home + '/vault');
    await page.getByRole('button', {name:'Options for Streaming'}).click();
    await page.getByRole('menuitem', {name:'Edit info'}).click();
    await dialog('Edit shared folder').waitFor();
    record('Edit info opens the shared folder dialog', true);
    await button('Cancel', dialog('Edit shared folder')).click();
    await page.getByRole('link', {name:'Unassigned'}).click();
    await settled();
    record('Unassigned opens with its breadcrumbs', await heading() === 'Unassigned' && await page.getByText('There are no items to list.').isVisible());
    // Deleting Streaming leaves Netflix in no shared folder; Unassigned then lists it for the owner, with "Manage".
    await go(home + '/vault');
    await page.getByRole('button', {name:'Options for Streaming'}).click();
    await page.getByRole('menuitem', {name:'Delete'}).click();
    await button('Yes').click();
    await toast('Deleted shared folder Streaming.');
    await page.getByRole('link', {name:'Unassigned'}).click();
    await settled();
    const unassigned = (await mcp.call('keyhollow.items.list', {scope:'organization', organization_id:HOME, include_unassigned:true})).items.filter(i => !i.collection_ids.length);
    record('Unassigned lists the organization\'s items in no shared folder', unassigned.map(i => i.id).join() === 'item-10' &&
      await page.locator('main table tbody tr').count() === 1 && await page.locator('main table tbody tr', {hasText:'Netflix'}).getByText('Manage').count() === 1);
    await page.getByRole('button', {name:'Netflix', exact:true}).click();
    await dialog('View login').waitFor();
    record('An Unassigned item opens and says it is in no shared folder', (await dialog('View login').locator('.item-places').textContent()).includes('No folder'));
    await page.keyboard.press('Escape');
    await settled();
    record('The Password Manager never lists an Unassigned item', !(await mcp.call('keyhollow.items.list', {})).items.some(i => i.id === 'item-10'));
    // Members: a Groups cell opens the Groups tab; bulk "Resend invitation" and "Remove members" on the household.
    await go(office + '/members');
    await page.getByRole('button', {name:'Groups of Jonah Ellery'}).click();
    await dialog('Edit member').getByRole('tab', {name:'Groups', selected:true}).waitFor();
    record('The Groups cell opens the Groups tab', await dialog('Edit member').getByRole('tabpanel').filter({visible:true}).getByText('Bookkeepers').isVisible());
    await page.keyboard.press('Escape');
    await go(home + '/members');
    await page.locator('main table tbody tr', {hasText:'kwame'}).getByRole('checkbox').check();
    await page.locator('main table thead').getByRole('button', {name:'Options'}).click();
    await page.getByRole('menuitem', {name:'Resend invitation'}).click();
    await toast('1 invitation sent');
    await settled();
    record('Bulk "Resend invitation" resends', true);
    await page.locator('main table tbody tr', {hasText:'kwame'}).getByRole('checkbox').check();
    await page.locator('main table thead').getByRole('button', {name:'Options'}).click();
    await page.getByRole('menuitem', {name:'Remove'}).click();
    await button('Remove members', dialog('Remove members')).click();
    await dialog('Remove members').getByText('Removed successfully').waitFor();
    await button('Close', dialog('Remove members')).click();
    record('Bulk "Remove members" removes', !(await mcp.call('keyhollow.members.list', {organization_id:HOME})).members.some(m => m.email.startsWith('kwame')));
    // Policies: the password generator, and an encrypted export.
    await go(office + '/settings/policies');
    await page.getByRole('button', {name:/^Password generator/}).click();
    const gen = dialog('Password generator');
    await gen.getByRole('switch', {name:'Enable policy'}).check();
    await gen.getByLabel('Minimum length').fill('3');
    await gen.getByLabel('Minimum numbers').click();
    record('An out-of-range minimum shows the limit and keeps Save disabled', await gen.getByText('Input value must be at least 5.').isVisible() && await button('Save', gen).isDisabled());
    await gen.getByLabel('Minimum length').fill('20');
    await button('Save', gen).click();
    await toast('Edited policy Password generator.');
    record('The password generator policy saves', (await mcp.call('keyhollow.policies.list', {organization_id:OFFICE})).policies.find(p => p.type === 2).data.min_length === 20);
    await go(office + '/settings/tools/export');
    await page.getByLabel('File format').selectOption('encrypted_json');
    await page.getByLabel(/^File password/).fill('kh-test-export-2026');
    await page.locator('main .strength-fill.success').waitFor();
    record('The organization export rates its file password with the strength meter', await page.locator('main .strength-text').textContent() === 'Strong');
    await page.getByLabel('Confirm file password').fill('kh-test-export-2026');
    await button('Export').click();
    await dialog('Confirm vault export').getByLabel('Master password').fill('wrong-password');
    await button('Continue', dialog('Confirm vault export')).click();
    await dialog('Confirm vault export').getByText('Incorrect password').waitFor();
    await dialog('Confirm vault export').getByLabel('Master password').fill(MASTER);
    const file = await download(() => button('Continue', dialog('Confirm vault export')).click());
    record('A password protected export downloads after a wrong then the right master password', /^bitwarden_encrypted_org_export_\d{14}\.json$/.test(file.suggestedFilename()) &&
      JSON.parse(fs.readFileSync(await file.path(), 'utf8')).passwordProtected === true);

    // At 390 pixels wide the Admin Console pages do not overflow.
    const phone = await context.newPage();
    await phone.setViewportSize({width:390, height:844});
    phone.on('pageerror', e => errors.push(e.message));
    for (const route of ['vault', 'members', 'groups', 'reporting/events', 'reporting/reports', 'billing/subscription', 'settings/account', 'settings/policies', 'settings/tools/import']) {
      await phone.goto(page.url().split('#')[0] + '#/organizations/' + OFFICE + '/' + route);
      await phone.locator('#app[aria-busy=false]').waitFor();
      await phone.waitForTimeout(300);
      record('At 390 pixels admin ' + route + ' does not overflow', await phone.evaluate(() => document.documentElement.scrollWidth) <= 390);
      await phone.screenshot({path:path.join(out, 'phone-admin-' + route.replace(/\//g, '-') + '.png')});
    }
    await phone.close();

    // Infra moves the App's clock past the new year. The signed-out frame's footer must give the
    // App's year, 2027, not the year the session began, 2026, nor this browser's, 2031.
    await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version, virtual_now:'2027-01-02T10:00:00-05:00',
      request_id:'admin-new-year'});
    await go('#/send/send-1/not-a-key');
    await page.getByRole('heading', {name:'View Send'}).waitFor();
    record('The public Send page\'s footer gives the year of the App\'s clock', (await page.locator('.anon-footer').textContent()).includes('© 2027 Keyhollow'));
  } finally {
    await context.close();
    await mcp.close();
    await infra.close();
    await host.close();
  }
};
