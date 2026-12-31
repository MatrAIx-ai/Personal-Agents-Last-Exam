'use strict';
// Ordered browser sequences for the review evidence (docs/submission-evidence.md, section 1).
// Each frame is one step in Chromium on the family dataset, the App's default seed: the
// action, the expected result, the text the page showed, and what a separate Agent MCP
// client and an Infra snapshot read back from the same run. From the repository root,
// after npm ci and npx playwright install chromium:
//   node apps/keyhollow/tests/browser.sequences.cjs --write   rewrites apps/keyhollow/evidence/gui/
//   node apps/keyhollow/tests/browser.sequences.cjs --check   compares a fresh run with that record
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const manifest = require(path.join(app, 'app.json'));
const evidence = path.join(app, 'evidence/gui');
const mode = process.argv.includes('--write') ? 'write' : process.argv.includes('--check') ? 'check' : null;
if (!mode) { console.error('Use --write or --check.'); process.exit(2); }
const out = mode === 'write' ? evidence : fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-sequences-'));
const DESKTOP = {width:1440, height:900}, PHONE = {width:390, height:844};
// The family dataset's test account, as data/evaluation/README.md records it.
const EMAIL = 'lauren.castillo@inbox.example', MASTER = 'kh-test-Larkspur-Ferry-2025';
const ORG = 'organization-1';
// The public pages, such as the Send a recipient opens, show dates in the browser's own zone,
// as the web vault does. Every context uses the zone of the seed's bound account, the one these
// sequences sign in as, so the record does not depend on the zone of the computer that runs the check.
const SEED = require(path.join(app, manifest.fixtures.seed));
const ZONE = SEED.accounts.find(a => a.account_id === SEED.account_id).account.time_zone;
// No record identifier or status name may show on a page; links and addresses are left out of the check.
const RAW = /\b(item|send|member|emergency|organization|folder|collection|group|device|breach|event)-\d+\b|\b[a-z]+_[a-z_]+\b/;
const pageErrors = [];

async function openRun(browser, id, viewport = DESKTOP) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-sequence-')), registry = path.join(app, 'registry.local.json'), run = 'gui-' + id;
  // The Host creates the run with the App's own seed, the family dataset, at its clock.
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('keyhollow', 'infra', run, stateDir, 'sequence-inspector', {registry});
  const agent = new Client('keyhollow', 'agent', run, stateDir, 'sequence-reader', {registry});
  await infra.initialize(); await agent.initialize();
  const snapshot = () => infra.call('env.snapshot');
  const items = (await agent.call('keyhollow.items.list', {scope:'all'})).items;
  const usernames = new Set(items.map(i => i.subtitle).filter(Boolean));
  const context = await browser.newContext({...(viewport === PHONE ? {viewport, isMobile:true, hasTouch:true} : {viewport}), timezoneId:ZONE});
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {origin:host.url});
  const watch = page => {
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => pageErrors.push(id + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push(id + ': ' + m.text()); });
    return page;
  };
  const page = watch(await context.newPage());
  const settled = async (p = page) => { await p.waitForTimeout(200); await p.locator('#app[aria-busy=false]').waitFor(); };
  // A refusal the page reports to the console as an error is expected in the steps that provoke one.
  const r = {id, run, host, infra, agent, page, context, usernames, settled, snapshot, watch,
    get:(name, args = {}) => agent.call('keyhollow.' + name, args),
    // A tool's refusal comes back as a status and message; a thrown error carries a code.
    attempt:async (name, args = {}) => {
      try { const res = await agent.call('keyhollow.' + name, args); return res.status && res.status !== 'ok' ? res.status + ': ' + res.message : 'ok'; }
      catch (e) { return (e.code || 'error') + ': ' + e.message; }
    },
    version:async () => (await snapshot()).version,
    go:async hash => { await page.evaluate(h => { location.hash = h; }, hash); await settled(); },
    button:(name, scope = page) => scope.getByRole('button', {name, exact:true}).first(),
    dialog:name => page.getByRole('dialog', {name}),
    alert:name => page.getByRole('alertdialog', {name}),
    row:(text, p = page) => p.locator('main table tbody tr', {hasText:text}).first(),
    toast:async (text, p = page) => { await p.locator('.toast:not([data-seen])', {hasText:text}).first().waitFor(); },
    close:async () => { await context.close(); await agent.close(); await infra.close(); await host.close(); }};
  await page.goto(host.accessUrl);
  await settled();
  return r;
}

async function logIn(r, page = r.page) {
  await page.getByLabel('Email address').fill(EMAIL);
  await page.getByRole('button', {name:'Continue', exact:true}).click();
  await page.getByRole('heading', {name:'Welcome back'}).waitFor();
  await page.getByLabel('Master password').fill(MASTER);
  await page.getByRole('button', {name:'Log in', exact:true}).click();
  await page.waitForURL(/#\/vault$/);
  await r.settled(page);
}

// What the page showed: its heading, any new message, the first lines of the part of the
// page the step is about, and each open dialog. Values in inputs are not text on the page,
// so a step that shows a secret says how long the shown value is.
async function shown(r, page, focus, limit) {
  const raw = await page.evaluate(selector => {
    const text = node => node ? node.innerText : '';
    const visible = n => n.getClientRects().length > 0;
    const dialogs = [...document.querySelectorAll('dialog[open], [role=dialog], [role=alertdialog]')].filter(visible).map(text);
    const toasts = [...document.querySelectorAll('.toast:not([data-seen])')].filter(visible).map(t => t.innerText.trim());
    document.querySelectorAll('.toast').forEach(t => { t.dataset.seen = '1'; });
    const heading = document.querySelector('main h1') || document.querySelector('h1');
    return {heading:text(heading).trim(), toasts, dialogs, focus:selector ? text(document.querySelector(selector) || document.querySelector('main') || document.body) : '',
      all:text(document.querySelector('main') || document.body) + '\n' + dialogs.join('\n') + '\n' + toasts.join('\n')};
  }, typeof focus === 'string' ? focus : null);
  if (typeof focus !== 'string') raw.focus = await focus.first().innerText();
  const lines = s => s.split('\n').map(l => l.replace(/\t+/g, ' · ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const result = [];
  if (raw.heading) result.push('Heading: ' + raw.heading);
  for (const t of raw.toasts) result.push('Message: ' + lines(t).join(' '));
  result.push(...lines(raw.focus).slice(0, limit));
  for (const d of raw.dialogs) result.push('Dialog: ' + lines(d).slice(0, 14).join(' / '));
  const checked = raw.all.split(/\s+/).filter(w => !r.usernames.has(w) && !w.includes('@') && !/^https?:|^#\//.test(w)).join(' ');
  return {lines:result, checked};
}

async function frame(r, seq, {action, expected, page = r.page, focus = 'main', limit = 8, extra, mcp}) {
  await r.settled(page);
  const name = seq.id + '-' + String(seq.frames.length + 1).padStart(2, '0');
  const seen = await shown(r, page, focus, limit);
  const leaked = seen.checked.match(RAW);
  assert.equal(leaked, null, name + ' shows the raw value ' + (leaked && leaked[0]));
  if (extra) seen.lines.push(...await extra());
  const snap = await r.snapshot();
  await page.screenshot({path:path.join(out, name + '.png')});
  seq.frames.push({frame:name, file:name + '.png', action, expected, page:seen.lines, mcp:await mcp(snap.snapshot.data),
    version:'epoch ' + snap.version.epoch + ', revision ' + snap.version.revision, clock:snap.snapshot.virtual_now});
}

function sequence(id, title, about, workflow, viewport = DESKTOP) {
  return {id, title, about, workflow, run:'gui-' + id, dataset:'data/evaluation/family', account:'Lauren Castillo, owner of the Castillo Family organization (Families plan)',
    viewport:viewport.width + 'x' + viewport.height, frames:[]};
}
const address = page => 'Address: ' + new URL(page.url()).hash;

// 1. Log in, lock and unlock.
async function signInSequence(browser) {
  const seq = sequence('signin', 'Log in, lock and unlock', 'The signed-out pages and the account menu.', 'Session');
  const r = await openRun(browser, seq.id);
  const status = async () => 'Agent keyhollow.session.get: ' + (await r.get('session.get')).session.status;
  try {
    await frame(r, seq, {action:'Open the access link the Host printed.',
      expected:'The log in page asks for the email address. Log in with passkey, single sign-on and Create account stay visible but disabled, each with its reason.',
      focus:'body', limit:10, mcp:async () => [await status()]});
    await r.page.getByLabel('Email address').fill(EMAIL);
    await r.button('Continue').click();
    await r.page.getByRole('heading', {name:'Welcome back'}).waitFor();
    await r.page.getByLabel('Master password').fill('wrong-password-1');
    await r.button('Log in').click();
    await r.page.getByText(/Invalid master password/).waitFor();
    await frame(r, seq, {action:'Enter ' + EMAIL + ', click Continue, type a wrong master password and click Log in.',
      expected:'The master password step refuses the wrong password under the field. The account stays logged out.',
      focus:'body', limit:10, mcp:async () => [await status()]});
    await r.page.getByLabel('Master password').fill(MASTER);
    await r.button('Log in').click();
    await r.page.waitForURL(/#\/vault$/);
    await frame(r, seq, {action:'Type the master password and click Log in.',
      expected:'All items opens: the navy side navigation with its menu groups, the filter menus above one full-width table, and the account at the foot of the navigation.',
      focus:'nav', limit:24, extra:async () => ['Rows in the table: ' + await r.page.locator('main table tbody tr').count()],
      mcp:async () => [await status(), 'Agent keyhollow.items.list: ' + (await r.get('items.list', {scope:'all'})).items.length + ' items in all vaults']});
    await r.page.getByRole('button', {name:/^Account menu/}).click();
    await r.page.getByRole('menuitem', {name:'Lock now'}).click();
    await r.page.getByRole('heading', {name:'Your vault is locked'}).waitFor();
    await frame(r, seq, {action:'Open the account menu at the foot of the navigation and choose Lock now.',
      expected:'The lock page asks for the master password again; signed-in pages stay behind it.',
      focus:'body', limit:8, mcp:async () => [await status()]});
    await r.page.getByLabel('Master password').fill(MASTER);
    await r.button('Unlock').click();
    await r.page.waitForURL(/#\/vault$/);
    await frame(r, seq, {action:'Type the master password and click Unlock.',
      expected:'The vault opens again where it was.',
      limit:4, mcp:async () => [await status()]});
  } finally { await r.close(); }
  return seq;
}

// 2. Find a login, then show and copy its password.
async function vaultSequence(browser) {
  const seq = sequence('vault', 'Find a login, then show and copy its password', 'All items and the item dialog.', 'Vault items');
  const r = await openRun(browser, seq.id);
  try {
    await logIn(r);
    await r.button('Vault').click();
    await r.page.getByRole('dialog', {name:'Vault'}).getByText('Castillo Family').click();
    await r.page.keyboard.press('Escape');
    await r.button('Type: All').click();
    await r.page.getByRole('menuitem', {name:/^Login/}).click();
    await r.settled();
    await frame(r, seq, {action:'Log in. In the filter row above the table, choose Vault: Castillo Family, then Type: Login.',
      expected:'The table lists only the organization\'s logins, each with its site\'s icon, and the address carries both filters.',
      focus:'main table tbody', limit:8,
      mcp:async () => { const all = (await r.get('items.list', {scope:'all'})).items;
        return ['Agent keyhollow.items.list: ' + all.filter(i => i.organization_id === ORG && i.type === 'login').length + ' logins in Castillo Family', address(r.page)]; }});
    await r.page.getByRole('searchbox', {name:'Search'}).fill('airbnb');
    await r.page.waitForURL(/search=airbnb/);
    await r.settled();
    await frame(r, seq, {action:'Type "airbnb" in Search.',
      expected:'One row is left: Airbnb, in the Travel shared folder.',
      focus:'main table tbody', limit:6,
      mcp:async () => ['Agent keyhollow.items.list with search "airbnb": ' + (await r.get('items.list', {scope:'all', search:'airbnb'})).items.map(i => i.name + ' (' + i.id + ', ' + i.collection_names.join(', ') + ')').join(', ')]});
    await r.button('Airbnb').click();
    const view = r.dialog('View login');
    await view.waitFor();
    await frame(r, seq, {action:'Click Airbnb.',
      expected:'The item opens as a dialog over the vault, with the site icon, the username, the hidden password, the website and the item history. The address carries the item and the action.',
      focus:'main table', limit:2,
      mcp:async () => { const item = (await r.get('item.get', {id:'item-143'})).item; return ['Agent keyhollow.item.get item-143: ' + item.name + ', ' + item.login.uris.map(u => u.uri).join(', '), address(r.page)]; }});
    const versionBefore = await r.version();
    const hidden = () => r.page.evaluate(() => document.querySelectorAll('dialog input[type=password]').length);
    const before = await hidden();
    await view.getByRole('button', {name:'Toggle visibility'}).first().click();
    await r.page.waitForFunction(n => document.querySelectorAll('dialog input[type=password]').length < n, before);
    await view.getByRole('button', {name:'Copy password'}).click();
    await r.toast('Password copied');
    await frame(r, seq, {action:'Click the eye beside the password, then Copy password.',
      expected:'The password shows in the field and is copied; the page says so. Each show and copy is one write the App records.',
      focus:'main table', limit:2,
      extra:async () => { const copied = await r.page.evaluate(() => navigator.clipboard.readText());
        const shownValue = await r.page.evaluate(v => [...document.querySelectorAll('dialog input')].some(i => i.value === v), copied);
        return ['The password field shows a value of ' + copied.length + ' characters' + (shownValue ? ', the same value the clipboard holds' : '')]; },
      mcp:async data => ['Infra snapshot: the show and the copy moved the version from revision ' + versionBefore.revision + ' to ' + (await r.version()).revision +
        '; the organization\'s event log holds ' + data.organizations[0].events.length + ' events, because the Families plan has no event logs']});
  } finally { await r.close(); }
  return seq;
}

// 3. Edit a login: cancel, a change made elsewhere, then save.
async function editSequence(browser) {
  const seq = sequence('edit', 'Edit a login: cancel, meet a change made elsewhere, then save', 'The item dialog in edit mode.', 'Vault items');
  const r = await openRun(browser, seq.id);
  const item = async () => (await r.get('item.get', {id:'item-124'})).item;
  try {
    await logIn(r);
    await r.page.getByRole('searchbox', {name:'Search'}).fill('acme');
    await r.page.waitForURL(/search=acme/);
    await r.settled();
    await r.button('ACME Markets').click();
    await r.dialog('View login').waitFor();
    await r.button('Edit', r.dialog('View login')).click();
    const edit = r.dialog('Edit login');
    await edit.waitFor();
    await edit.getByLabel('Item name').fill('ACME Markets rewards');
    await frame(r, seq, {action:'Open ACME Markets, click Edit and change the item name to "ACME Markets rewards".',
      expected:'The dialog switches to edit mode with the saved values; nothing is stored while typing.',
      focus:'main table', limit:2,
      mcp:async () => ['Agent keyhollow.item.get item-124: name "' + (await item()).name + '"']});
    await r.button('Cancel', edit).click();
    const discard = r.page.getByRole('alertdialog').first();
    if (await discard.isVisible().catch(() => false)) await r.button('Yes', discard).click().catch(() => r.page.getByRole('button', {name:/^(Discard|Yes)/}).first().click());
    await r.settled();
    await frame(r, seq, {action:'Click Cancel, and confirm discarding the edit.',
      expected:'The edit is discarded and the dialog shows the saved name.',
      focus:'main table', limit:2,
      mcp:async () => ['Agent keyhollow.item.get item-124: name "' + (await item()).name + '"']});
    await r.button('Edit', r.dialog('View login')).click();
    await edit.waitFor();
    await edit.getByLabel('Item name').fill('ACME Markets rewards');
    await r.get('item.update', {id:'item-124', notes:'Rewards card number is on the back of the fob.', expected_version:await r.version(), request_id:'sequence-outside-write'});
    await r.button('Save', edit).click();
    await r.page.locator('.toast:not([data-seen])').first().waitFor();
    await frame(r, seq, {action:'Click Edit again and type the new name. Meanwhile a separate Agent client adds a note to the same item through MCP. Click Save.',
      expected:'The form carries the version it was opened at. The vault has changed since, so Keyhollow refuses the save, the page says so and reads the item again; nothing is overwritten.',
      focus:'main table', limit:2,
      mcp:async () => { const i = await item(); return ['Agent keyhollow.item.get item-124: name "' + i.name + '", notes "' + i.notes + '"']; }});
    const editAgain = await r.dialog('Edit login').isVisible().catch(() => false);
    if (!editAgain) {
      if (await r.dialog('View login').isVisible().catch(() => false)) await r.button('Edit', r.dialog('View login')).click();
      else { await r.button('ACME Markets').click(); await r.button('Edit', r.dialog('View login')).click(); }
    }
    await edit.getByLabel('Item name').fill('ACME Markets rewards');
    await r.button('Save', edit).click();
    await r.toast('Item saved');
    await frame(r, seq, {action:'Edit the name again on the current version and click Save.',
      expected:'The change is saved once, beside the note the Agent added.',
      focus:'main table', limit:2,
      mcp:async () => { const i = await item(); return ['Agent keyhollow.item.get item-124: name "' + i.name + '", notes "' + i.notes + '", revision date ' + i.revision_date]; }});
  } finally { await r.close(); }
  return seq;
}

// 4. Send a text, open it as the recipient, and open a Send past its deletion date.
async function sendSequence(browser) {
  const seq = sequence('send', 'Send a text, open it as the recipient, and open a Send past its deletion date', 'Send, its drawers and the public page a recipient opens.', 'Send');
  const r = await openRun(browser, seq.id);
  const sends = async () => (await r.get('sends.list')).sends;
  try {
    await logIn(r);
    await r.go('#/sends');
    await frame(r, seq, {action:'Log in and open Send in the side navigation.',
      expected:'Send lists the household\'s three current Sends with their type and deletion date. Sends past their deletion date are already gone, as on Bitwarden.',
      focus:'main table', limit:10,
      mcp:async () => ['Agent keyhollow.sends.list: ' + (await sends()).map(s => s.name + (s.expired ? ' (expired)' : '')).join(', ')]});
    await r.button('Create').click();
    await r.page.getByRole('menuitem', {name:'Text'}).click();
    const draft = r.dialog('New text');
    await draft.waitFor();
    await draft.getByLabel('Send name').fill('Guest Wi-Fi');
    await draft.getByLabel('Text to share').fill('Network CastilloHome-Guest. The password is on the card by the router.');
    await draft.getByLabel('Maximum access count').fill('2');
    await r.button('Save', draft).click();
    await r.dialog('Send created').waitFor();
    const made = (await sends()).find(s => s.name === 'Guest Wi-Fi');
    const link = (await r.get('send.get', {id:made.id})).send.link;
    await frame(r, seq, {action:'Click Create, choose Text, name it "Guest Wi-Fi", type the text, set Maximum access count to 2 and click Save.',
      expected:'The Send is saved and the "Send created" drawer gives its link to copy.',
      focus:'main table', limit:2,
      mcp:async () => { const s = (await r.get('send.get', {id:made.id})).send; return ['Agent keyhollow.send.get ' + made.id + ': ' + s.access_count + ' of ' + s.max_access_count + ' accesses, deleted on ' + s.deletion_date]; }});
    await r.button('Close', r.dialog('Send created')).click();
    const recipient = r.watch(await r.context.newPage());
    await recipient.goto(r.host.url + '/#' + link.split('#')[1]);
    await recipient.getByRole('heading', {name:'View Send'}).waitFor();
    await frame(r, seq, {page:recipient, action:'As the recipient, open the link in a new browser tab.',
      expected:'The public page shows the text with a copy button. Opening it counts one access.',
      focus:'body', limit:8, extra:async () => ['Text box: "' + await recipient.getByRole('textbox', {name:'Guest Wi-Fi'}).inputValue() + '"'],
      mcp:async () => { const s = (await r.get('send.get', {id:made.id})).send; return ['Agent keyhollow.send.get ' + made.id + ': ' + s.access_count + ' of ' + s.max_access_count + ' accesses']; }});
    const dinner = (await sends()).find(s => s.name === 'Holiday dinner address');
    const dinnerLink = (await r.get('send.get', {id:dinner.id})).send.link;
    await r.infra.call('env.advance_time', {expected_version:await r.version(), virtual_now:'2027-01-03T15:10:00-05:00', request_id:'sequence-send-deleted'});
    await recipient.goto(r.host.url + '/#' + dinnerLink.split('#')[1]);
    await r.settled(recipient);
    await frame(r, seq, {page:recipient, action:'Infra moves the App\'s clock to 15:10 on 3 January 2027, ten minutes after "Holiday dinner address" reached its deletion date. As the recipient, open its link.',
      expected:'Bitwarden\'s cleanup runs every five minutes and has deleted the Send, so the page says it does not exist or is no longer available, and offers nothing to open.',
      focus:'body', limit:8,
      mcp:async () => ['Agent keyhollow.send.get ' + dinner.id + ': ' + await r.attempt('send.get', {id:dinner.id}),
        'Agent keyhollow.send.access with its link: ' + await r.attempt('send.access', {url:dinnerLink, expected_version:await r.version(), request_id:'sequence-deleted-send'})]});
    await recipient.close();
    await r.page.reload();
    await r.settled();
    await r.row('Guest Wi-Fi').getByRole('button', {name:'Options'}).click();
    await r.page.getByRole('menuitem', {name:'Delete'}).click();
    await r.page.getByRole('alertdialog', {name:'Delete Send'}).waitFor();
    await r.button('Yes').click();
    await r.toast('Send deleted');
    await frame(r, seq, {action:'Back as the sender, open the row menu of Guest Wi-Fi, choose Delete and confirm.',
      expected:'The Send is deleted and its link stops working. Holiday dinner address is no longer listed either, because the cleanup deleted it.',
      focus:'main table', limit:8,
      mcp:async () => ['Agent keyhollow.sends.list: ' + (await sends()).map(s => s.name).join(', ')]});
  } finally { await r.close(); }
  return seq;
}

// 5. Confirm, invite and remove members in the Admin Console.
async function membersSequence(browser) {
  const seq = sequence('members', 'Confirm, invite and remove household members', 'The Admin Console\'s Members page.', 'Organization');
  const r = await openRun(browser, seq.id);
  const members = async () => (await r.get('members.list', {organization_id:ORG, status:'all'})).members;
  const who = m => (m.name || m.email) + ' ' + m.status;
  try {
    await logIn(r);
    await r.page.getByRole('button', {name:'Switch products'}).click();
    await r.page.getByRole('menuitem', {name:'Admin Console'}).click();
    await r.settled();
    await r.page.getByRole('navigation', {name:'Side navigation'}).getByText('Members', {exact:true}).click();
    await r.settled();
    await frame(r, seq, {action:'Log in, choose Admin Console in the product switcher, then Members.',
      expected:'Members lists the household with each role and status: Rosa Delgado has accepted and needs confirmation, and Diego Castillo is invited.',
      focus:'main table tbody', limit:40,
      mcp:async () => ['Agent keyhollow.members.list: ' + (await members()).map(who).join(', ')]});
    await r.row('Rosa Delgado').getByRole('button', {name:'Options for Rosa Delgado'}).click();
    await r.page.getByRole('menuitem', {name:'Confirm'}).click();
    await r.dialog('Confirm user').waitFor();
    await frame(r, seq, {action:'Open Rosa Delgado\'s row menu and choose Confirm.',
      expected:'The dialog shows her fingerprint phrase to compare before confirming.',
      focus:'main table', limit:2,
      mcp:async () => { const m = (await members()).find(x => x.name === 'Rosa Delgado'); return ['Agent keyhollow.members.list: Rosa Delgado ' + m.status + ', phrase "' + m.fingerprint_phrase + '"']; }});
    await r.button('Confirm', r.dialog('Confirm user')).click();
    await r.toast('Rosa Delgado confirmed.');
    await frame(r, seq, {action:'Click Confirm.',
      expected:'Rosa is confirmed and can now see the shared folders she was given.',
      focus:r.row('Rosa Delgado'), limit:6,
      mcp:async () => ['Agent keyhollow.members.list: ' + who((await members()).find(x => x.name === 'Rosa Delgado'))]});
    await r.button('Invite member').click();
    const invite = r.dialog('Invite members');
    await invite.getByLabel('Email').fill('not-an-email');
    await r.button('Invite', invite).click();
    await invite.getByText('1 or more emails are invalid').waitFor();
    await frame(r, seq, {action:'Click Invite member, type "not-an-email" and click Invite.',
      expected:'The dialog refuses the address in the web vault\'s words; nothing is sent.',
      focus:'main table', limit:2,
      mcp:async () => ['Agent keyhollow.members.list: ' + (await members()).length + ' members, none new']});
    await invite.getByLabel('Email').fill('teresa.castillo@inbox.example');
    await r.button('Invite', invite).click();
    await r.page.locator('.toast:not([data-seen])').first().waitFor();
    await frame(r, seq, {action:'Replace it with teresa.castillo@inbox.example and click Invite.',
      expected:'The dialog said one invitation remains on the Families plan\'s six seats. Teresa is invited and listed as Invited.',
      focus:r.row('teresa.castillo@inbox.example'), limit:10,
      mcp:async data => { const org = data.organizations[0]; const t = (await members()).find(x => x.email === 'teresa.castillo@inbox.example');
        return ['Agent keyhollow.members.list: Teresa ' + (t ? t.status : 'not listed') + '; plan ' + org.plan + ' with ' + org.seats + ' seats']; }});
    if (await invite.isVisible().catch(() => false)) await r.button('Cancel', invite).click();
    await r.row('diego.castillo@inbox.example').getByRole('button', {name:'Options for diego.castillo@inbox.example'}).click();
    await r.page.getByRole('menuitem', {name:'Remove'}).click();
    await r.button('Yes').click();
    await r.toast('Removed user diego.castillo@inbox.example.');
    await frame(r, seq, {action:'Open Diego\'s row menu, choose Remove and confirm.',
      expected:'The invitation is withdrawn and his row is gone.',
      focus:'main table tbody', limit:40,
      mcp:async () => ['Agent keyhollow.members.list: ' + (await members()).map(who).join(', ')]});
  } finally { await r.close(); }
  return seq;
}

// 6. The reports, a replaced password and Data breach.
async function reportsSequence(browser) {
  const seq = sequence('reports', 'Find exposed passwords, replace one, and check breaches', 'Reports, a vault report, the item dialog and Data breach.', 'Reports');
  const r = await openRun(browser, seq.id);
  const exposed = async () => (await r.get('report.get', {kind:'exposed_passwords'})).report.rows;
  try {
    await logIn(r);
    await r.go('#/reports');
    await frame(r, seq, {action:'Log in and open Reports.',
      expected:'Six report cards, each with the web vault\'s own picture.',
      limit:14, mcp:async () => ['Agent keyhollow.report.get exposed_passwords: ' + (await exposed()).length + ' items']});
    await r.page.getByRole('link', {name:/^Exposed passwords/}).click();
    await r.page.getByText('Exposed passwords found').waitFor();
    await r.settled();
    await frame(r, seq, {action:'Click Exposed passwords.',
      expected:'The banner counts the items whose passwords appear in known breaches, most exposed first, with an owner filter.',
      limit:14, mcp:async () => ['Agent keyhollow.report.get exposed_passwords: ' + (await exposed()).map(x => x.name).join(', ')]});
    await r.page.locator('main table tbody .item-name').first().click();
    const view = r.page.getByRole('dialog', {name:'View login'});
    await view.waitFor();
    await r.button('Edit', view).click();
    const edit = r.dialog('Edit login');
    await edit.getByRole('button', {name:'Generate password'}).click();
    await r.button('Use this password', r.dialog('Password generator')).click();
    await r.button('Save', edit).click();
    await r.toast('Item saved');
    await frame(r, seq, {action:'Click the first row, Facebook, then Edit; generate a new password, use it and click Save.',
      expected:'The new password is saved and the old one moves to the password history.',
      focus:'main table', limit:2,
      mcp:async () => { const item = (await r.get('item.get', {id:'item-23'})).item; return ['Agent keyhollow.item.get item-23: ' + item.password_history.length + (item.password_history.length === 1 ? ' entry' : ' entries') + ' in password history, password changed ' + item.login.password_revision_date]; }});
    await r.page.keyboard.press('Escape');
    await r.go('#/reports');
    await r.page.getByRole('link', {name:/^Exposed passwords/}).click();
    await r.page.getByText(/Exposed passwords found|Good news/).first().waitFor();
    await r.settled();
    await frame(r, seq, {action:'Close the dialog and open Exposed passwords again.',
      expected:'Facebook is no longer listed: its password is new.',
      limit:14, mcp:async () => ['Agent keyhollow.report.get exposed_passwords: ' + (await exposed()).map(x => x.name).join(', ')]});
    await r.go('#/reports/breach-report');
    await r.button('Check breaches').click();
    await r.page.getByText('Breached accounts found').waitFor();
    await r.settled();
    await frame(r, seq, {action:'Open Data breach and click Check breaches for the account\'s email address.',
      expected:'Each breach that included the address is listed with its published logo, date, description and the kinds of data exposed.',
      limit:16, mcp:async () => { const b = (await r.get('report.get', {kind:'data_breach'})).report.breaches;
        return ['Agent keyhollow.report.get data_breach: ' + b.map(x => x.title + ' (' + x.breach_date + ')').join(', ')]; }});
  } finally { await r.close(); }
  return seq;
}

// 7. A takeover request before and after its wait time.
async function emergencySequence(browser) {
  const seq = sequence('emergency', 'Answer an emergency takeover request before and after its wait time', 'Settings, Emergency access.', 'Emergency access');
  const r = await openRun(browser, seq.id);
  const carmen = async () => (await r.get('emergency.list')).trusted.find(e => e.id === 'emergency-2');
  const state = async () => { const e = await carmen(); return 'Agent keyhollow.emergency.list: Carmen Ruiz ' + e.status + (e.access_opens_at ? ', access opens ' + e.access_opens_at : ''); };
  const menu = async entry => { await r.row('carmen.ruiz@inbox.example').getByRole('button', {name:/^Options/}).click(); await r.page.getByRole('menuitem', {name:entry, exact:true}).click(); };
  try {
    await logIn(r);
    await r.go('#/settings/emergency-access');
    await frame(r, seq, {action:'Log in and open Settings, Emergency access.',
      expected:'Carmen Ruiz, a takeover contact with a seven-day wait, started a request on 29 December; her row shows "Emergency access initiated".',
      focus:'main', limit:16, mcp:async () => [await state()]});
    await menu('Approve');
    const confirm = r.page.getByRole('alertdialog').first();
    await confirm.waitFor();
    await r.button('Cancel', confirm).click();
    await frame(r, seq, {action:'Open Carmen\'s row menu, choose Approve, then Cancel in the dialog.',
      expected:'Nothing is answered; the request keeps waiting.',
      focus:r.row('carmen.ruiz@inbox.example'), limit:6, mcp:async () => [await state()]});
    const later = '2027-01-05T08:00:00-05:00';
    await r.infra.call('env.advance_time', {expected_version:await r.version(), virtual_now:later, request_id:'sequence-wait-time'});
    await menu('Approve');
    await r.button('Approve', r.page.getByRole('alertdialog').first()).click();
    await r.page.locator('.toast:not([data-seen])').first().waitFor();
    await r.settled();
    await frame(r, seq, {action:'With the page still open, Infra moves the App\'s clock to 8:00 on 5 January 2027, after the wait time ends at 7:45. Choose Approve again and confirm.',
      expected:'Access already opened on its own at 7:45, so there is nothing left to approve. The page was read before the clock moved, so Keyhollow refuses the answer, the page says so and reads the list again: Carmen\'s row now shows "Emergency access approved".',
      focus:r.row('carmen.ruiz@inbox.example'), limit:6,
      mcp:async () => [await state(), 'Agent keyhollow.emergency.approve now: ' + await r.attempt('emergency.approve', {id:'emergency-2', expected_version:await r.version(), request_id:'sequence-late-approve'})]});
    await menu('Reject');
    await r.toast('Emergency access rejected');
    await frame(r, seq, {action:'Open Carmen\'s row menu and choose Reject.',
      expected:'As in the web vault, rejecting after the wait time ends the access she gained; her row returns to confirmed.',
      focus:r.row('carmen.ruiz@inbox.example'), limit:6, mcp:async () => [await state()]});
  } finally { await r.close(); }
  return seq;
}

// 8. Delete a login and restore it from the trash.
async function trashSequence(browser) {
  const seq = sequence('trash', 'Delete a login and restore it from the trash', 'All items, the row menu and Trash.', 'Vault items');
  const r = await openRun(browser, seq.id);
  const item = async () => (await r.get('item.get', {id:'item-124'})).item;
  try {
    await logIn(r);
    await r.row('ACME Markets').getByRole('button', {name:'Options for ACME Markets'}).click();
    await r.page.getByRole('menuitem', {name:'Delete'}).click();
    await r.page.getByRole('alertdialog').first().waitFor();
    await frame(r, seq, {action:'Log in, open the row menu of ACME Markets and choose Delete.',
      expected:'A dialog asks to send the item to the trash. Nothing has changed yet.',
      focus:'main table', limit:2, mcp:async () => ['Agent keyhollow.item.get item-124: deleted ' + ((await item()).deleted_at || 'no')]});
    await r.button('Yes').click();
    await r.toast('Item sent to trash');
    await r.page.getByRole('navigation', {name:'Side navigation'}).getByText('Trash', {exact:true}).click();
    await r.settled();
    await frame(r, seq, {action:'Click Yes, then open Trash in the side navigation.',
      expected:'Trash lists ACME Markets beside the items deleted earlier, with no count of days left.',
      focus:'main table', limit:12, mcp:async () => ['Agent keyhollow.item.get item-124: deleted ' + (await item()).deleted_at]});
    await r.row('ACME Markets').getByRole('button', {name:'Options for ACME Markets'}).click();
    await r.page.getByRole('menuitem', {name:'Restore'}).click();
    await r.toast('Item restored');
    await frame(r, seq, {action:'Open its row menu in Trash and choose Restore.',
      expected:'The item leaves the trash and is back in My vault.',
      focus:'main table', limit:12, mcp:async () => ['Agent keyhollow.item.get item-124: deleted ' + ((await item()).deleted_at || 'no')]});
  } finally { await r.close(); }
  return seq;
}

// 9. Pages the account may not open, and an Infra operation the page may not call.
async function deniedSequence(browser) {
  const seq = sequence('denied', 'Pages the plan or the page may not reach', 'The Admin Console on the Families plan, and the Host\'s Infra guard.', 'Organization');
  const r = await openRun(browser, seq.id);
  try {
    await logIn(r);
    await r.go('#/organizations/' + ORG + '/settings/policies');
    await r.toast('Access denied. You do not have permission to view this page.');
    const status = await r.page.evaluate(async () => (await fetch('/api/call', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:'env.snapshot', arguments:{}})})).status);
    await frame(r, seq, {action:'Log in and visit the address of the organization\'s Policies page directly. Then, from the same page, ask the Host for the Infra operation env.snapshot.',
      expected:'Policies need the Enterprise plan, so the web vault\'s "Access denied" message shows and the page opens the organization\'s shared folders instead. The Host refuses the Infra operation.',
      limit:4,
      mcp:async () => ['Agent keyhollow.policies.list: ' + await r.attempt('policies.list', {organization_id:ORG}), 'Host answer to env.snapshot from the page: HTTP ' + status, address(r.page)]});
  } finally { await r.close(); }
  return seq;
}

// 10. The same account on a phone.
async function phoneSequence(browser) {
  const seq = sequence('phone', 'On a phone: log in, the navigation, an item', 'All pages at 390 by 844 with touch input.', 'Session and vault items', PHONE);
  const r = await openRun(browser, seq.id, PHONE);
  const width = async () => 'Page width: ' + await r.page.evaluate(() => document.documentElement.scrollWidth) + ' pixels on a 390-pixel screen';
  try {
    await frame(r, seq, {action:'Open the access link on a 390 by 844 phone screen.',
      expected:'The log in page fits the screen.', focus:'body', limit:6, mcp:async () => [await width()]});
    await logIn(r);
    await frame(r, seq, {action:'Log in.',
      expected:'All items fits the screen with the navigation folded away behind its button.', limit:8, mcp:async () => [await width()]});
    await r.page.getByRole('button', {name:'Toggle side navigation'}).first().tap();
    await frame(r, seq, {action:'Tap the navigation button.',
      expected:'The side navigation opens over the page.', focus:'nav', limit:12, mcp:async () => [await width()]});
    await r.page.getByRole('navigation', {name:'Side navigation'}).getByText('All items', {exact:true}).tap();
    await r.settled();
    await r.page.getByRole('searchbox', {name:'Search'}).fill('airbnb');
    await r.page.waitForURL(/search=airbnb/);
    await r.settled();
    await r.button('Airbnb').tap();
    await r.dialog('View login').waitFor();
    await frame(r, seq, {action:'Tap All items, search for "airbnb" and tap Airbnb.',
      expected:'The item dialog fills the screen and nothing is wider than it.', focus:'main table', limit:2, mcp:async () => [await width()]});
  } finally { await r.close(); }
  return seq;
}

function markdown(record) {
  const cell = s => String(s).replace(/\|/g, '\\|');
  const frames = record.sequences.reduce((n, s) => n + s.frames.length, 0);
  const lines = ['# Browser sequences for the Keyhollow GUI', '',
    'Generated by `node apps/keyhollow/tests/browser.sequences.cjs --write` from the repository root. Do not edit by hand: `--check` compares this record with a fresh run.', '',
    'Each row is one step in a real browser on the family dataset: what was done, what should happen, what the page then showed, and what two connections the page does not use read back from the same run. The Agent client calls the business tools; the Infra client reads the stored snapshot, its version and the App\'s clock. Every frame is checked for record identifiers and status names, which the page must not show; identifiers appear only in the read-back column. Values inside input fields are not page text, so a frame that shows a secret states its length instead.', '',
    '| | |', '| :--- | :--- |',
    '| App | `' + record.app.id + '` ' + record.app.version + ', public runtime 1.6.0, Core API 1.2.0 |',
    '| Host | the public Web Host, `runtime/web/server.cjs`, on loopback, profile `sandbox` |',
    '| Browser | ' + record.captured_with.browser + ', headless, Playwright ' + record.captured_with.playwright + ', Node.js ' + record.captured_with.node + ' |',
    '| Dataset | `data/evaluation/family`, the App\'s default seed, in a new run for each sequence; test account ' + EMAIL + ' (master password in `data/evaluation/README.md`) |',
    '| Screen sizes | 1440x900, and 390x844 for the phone sequence |',
    '| Page errors during the run | ' + record.page_errors + ' |',
    '| Frames | ' + frames + ' in ' + record.sequences.length + ' sequences |', ''];
  for (const s of record.sequences) {
    lines.push('## ' + s.title, '', s.about + ' Workflow: ' + s.workflow + '.', '',
      'Run `' + s.run + '`, account ' + s.account + ', screen ' + s.viewport + '.', '',
      '| Frame | In the browser | Expected | Shown by the page | Read back through MCP | Version after | App clock |', '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const f of s.frames) lines.push('| [' + f.frame + '](' + f.file + ') | ' + cell(f.action) + ' | ' + cell(f.expected) + ' | ' + f.page.map(cell).join('<br>') + ' | ' + f.mcp.map(cell).join('<br>') + ' | ' + f.version + ' | ' + f.clock + ' |');
    lines.push('');
    for (const f of s.frames) lines.push('**' + f.frame + '**', '', '![' + f.frame + '](' + f.file + ')', '');
  }
  return lines.join('\n');
}

(async () => {
  fs.mkdirSync(out, {recursive:true});
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
  const sequences = [], browserVersion = browser.version();
  const only = process.env.KEYHOLLOW_SEQUENCE;
  try {
    for (const make of [signInSequence, vaultSequence, editSequence, sendSequence, membersSequence, reportsSequence, emergencySequence, trashSequence, deniedSequence, phoneSequence]) {
      if (only && !make.name.toLowerCase().startsWith(only)) continue;
      sequences.push(await make(browser));
    }
  } finally { await browser.close(); }
  const record = {schema:'keyhollow.gui-sequences.v2', app:{id:manifest.app_id, version:manifest.version}, page_errors:pageErrors.length, sequences,
    captured_with:{node:process.version, playwright:JSON.parse(fs.readFileSync(path.join(path.dirname(require.resolve('playwright')), 'package.json'), 'utf8')).version,
      browser:'Chromium ' + browserVersion}};
  if (pageErrors.length) console.error('Page errors:\n' + pageErrors.join('\n'));
  const frames = sequences.flatMap(s => s.frames.map(f => f.file));
  if (only) { console.log(JSON.stringify(sequences, null, 1)); return; }
  assert.deepEqual(pageErrors, [], 'page errors during the run');
  if (mode === 'write') {
    for (const file of fs.readdirSync(evidence)) if (/^[a-z]+-\d\d\.png$/.test(file) && !frames.includes(file)) fs.unlinkSync(path.join(evidence, file));
    fs.writeFileSync(path.join(evidence, 'sequences.json'), JSON.stringify(record, null, 1) + '\n');
    fs.writeFileSync(path.join(evidence, 'README.md'), markdown(record));
    const bytes = frames.reduce((n, f) => n + fs.statSync(path.join(evidence, f)).size, 0);
    console.log('Wrote ' + frames.length + ' frames in ' + sequences.length + ' sequences (' + (bytes / 1048576).toFixed(1) + ' MB) to ' + evidence);
  } else {
    const recorded = JSON.parse(fs.readFileSync(path.join(evidence, 'sequences.json'), 'utf8'));
    const strip = x => JSON.stringify({...x, captured_with:undefined});
    for (const file of recorded.sequences.flatMap(s => s.frames.map(f => f.file))) assert.ok(fs.existsSync(path.join(evidence, file)), 'missing frame ' + file);
    if (strip(recorded) !== strip(record)) {
      const a = recorded.sequences.flatMap(s => s.frames), b = record.sequences.flatMap(s => s.frames);
      const i = a.findIndex((f, n) => JSON.stringify(f) !== JSON.stringify(b[n]));
      console.error('The fresh run differs from evidence/gui/sequences.json' + (i >= 0 ? ' at frame ' + a[i].frame + ':\nrecorded ' + JSON.stringify(a[i]) + '\nfresh    ' + JSON.stringify(b[i]) : '.'));
      process.exitCode = 1;
    } else console.log('The fresh run matches evidence/gui/sequences.json: ' + frames.length + ' frames in ' + sequences.length + ' sequences.');
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
