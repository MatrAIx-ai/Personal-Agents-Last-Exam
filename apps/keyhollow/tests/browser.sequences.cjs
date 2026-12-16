'use strict';
// Ordered browser sequences for the review evidence (docs/submission-evidence.md, section 1).
// Each frame is one step in Chromium: the action, the expected result, the text the page
// showed, and what a separate Agent MCP client and an Infra snapshot read back from the
// same run. From the repository root, after npm ci and npx playwright install chromium:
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
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));
const DATASET = 'data/evaluation/family/';
const DESKTOP = {width:1440, height:900}, PHONE = {width:390, height:844};
// The same test as tests/web.browser.cjs: no record identifiers or status names on the page.
const RAW = /\b(item|vault|mem|link|emr|em|rv|act|fa-br)-\d+\b|\b[a-z]+_[a-z_]+\b/;
const pageErrors = [];

async function openRun(browser, id, viewport = DESKTOP) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-sequence-')), registry = path.join(app, 'registry.local.json'), run = 'gui-' + id;
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('keyhollow', 'infra', run, stateDir, 'sequence-inspector', {registry});
  const agent = new Client('keyhollow', 'agent', run, stateDir, 'sequence-reader', {registry});
  await infra.initialize(); await agent.initialize();
  const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'sequence-load',
    data:read(DATASET + 'seed.json'), binding:read(DATASET + 'binding.json'), virtual_now:read(DATASET + 'clock.json').initial_time});
  assert.equal(loaded.status, 'ready');
  const data = async () => (await infra.call('env.snapshot')).snapshot.data;
  const usernames = new Set((await data()).items.flatMap(i => i.revisions.map(r => r.values.username)).filter(Boolean));
  const context = await browser.newContext(viewport === PHONE ? {viewport, isMobile:true, hasTouch:true} : {viewport});
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => pageErrors.push(id + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) pageErrors.push(id + ': ' + m.text()); });
  // A click that changes the page returns before the page is drawn again, so the old page is
  // marked first and the step waits until the page has replaced it and is no longer busy.
  const redraw = async action => {
    await page.evaluate(() => { const n = document.querySelector('#content')?.firstElementChild; if (n) n.dataset.stale = '1'; });
    await action();
    await page.waitForFunction(() => { const n = document.querySelector('#content')?.firstElementChild;
      return n && !n.dataset.stale && document.querySelector('#app').getAttribute('aria-busy') === 'false'; });
  };
  const r = {id, run, host, infra, agent, page, data, usernames, redraw, dialog:page.locator('dialog[open]'),
    get:(name, args = {}) => agent.call(name, args),
    go:hash => redraw(() => page.evaluate(h => { location.hash = h; }, hash)),
    button:(name, scope = page) => scope.getByRole('button', {name, exact:true}).first(),
    link:name => page.getByRole('link', {name, exact:true}).first(),
    close:async () => { await context.close(); await agent.close(); await infra.close(); await host.close(); }};
  await page.goto(host.accessUrl);
  await page.locator('#app[aria-busy=false]').waitFor();
  return r;
}

// What the page showed: its title, the status message, the first lines of the part of the
// page the step is about, and an open dialog. Revealed values are replaced by their length.
async function shown(r, focus, limit) {
  const raw = await r.page.evaluate(selector => {
    const text = node => node ? node.innerText : '';
    return {title:text(document.querySelector('.page-title')), status:text(document.querySelector('.status')).trim(),
      focus:selector ? text(document.querySelector(selector)) : '', content:text(document.querySelector('#content')),
      dialog:text(document.querySelector('dialog[open]')), secrets:[...document.querySelectorAll('code.secret')].map(c => c.textContent)};
  }, typeof focus === 'string' ? focus : null);
  if (typeof focus !== 'string') raw.focus = await focus.first().innerText();
  const hide = s => raw.secrets.reduce((t, v) => v ? t.split(v).join('[value shown, ' + v.length + ' characters]') : t, s);
  const lines = s => hide(s).split('\n').map(l => l.replace(/\t+/g, ' · ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const result = ['Page: ' + raw.title];
  if (raw.status) result.push('Message: ' + raw.status);
  result.push(...lines(raw.focus).slice(0, limit));
  if (raw.dialog) result.push('Dialog: ' + lines(raw.dialog).slice(0, 16).join(' / '));
  const visible = (raw.content + '\n' + raw.dialog).split(/\s+/).filter(w => !r.usernames.has(w)).join(' ');
  return {lines:result, visible};
}

async function frame(r, seq, {action, expected, focus = '#content', limit = 8, mcp}) {
  await r.page.locator('#app[aria-busy=false]').waitFor();
  const name = seq.id + '-' + String(seq.frames.length + 1).padStart(2, '0');
  const page = await shown(r, focus, limit);
  const leaked = page.visible.match(RAW);
  assert.equal(leaked, null, name + ' shows the raw value ' + (leaked && leaked[0]));
  const snapshot = await r.infra.call('env.snapshot');
  const account = await r.get('keyhollow.account.get');
  await r.page.screenshot({path:path.join(out, name + '.png')});
  seq.frames.push({frame:name, file:name + '.png', action, expected, page:page.lines, mcp:await mcp(snapshot.snapshot.data),
    version:'epoch ' + snapshot.version.epoch + ', revision ' + snapshot.version.revision, clock:account.now});
}

function sequence(id, title, about, viewport = DESKTOP) {
  return {id, title, about, run:'gui-' + id, dataset:DATASET.replace(/\/$/, ''), account:'Nadia Brennan, organizer of the Brennan household',
    clock_at_start:read(DATASET + 'clock.json').initial_time, viewport:viewport.width + 'x' + viewport.height, frames:[]};
}
const latest = item => item.revisions[item.revisions.length - 1];
const reveals = (data, id) => data.reveals.filter(x => x.item_id === id);
const address = r => 'Address: ' + new URL(r.page.url()).hash;
const december = {from:'2026-12-01T00:00:00-05:00', to:'2027-01-01T00:00:00-05:00'};

// 1. Find a login and reveal its password with a purpose.
async function revealSequence(browser) {
  const seq = sequence('reveal', 'Find a login and reveal its password with a purpose',
    'Vault and item pages. Workflows 1 and 2 of the proposal: search and filter, open a login, a refused and a cancelled reveal that record nothing, then a reveal recorded with its purpose.');
  const r = await openRun(browser, seq.id);
  try {
    await frame(r, seq, {action:'Open the access link the Host printed.',
      expected:'The vault opens on all items in all vaults: filters for vaults, favourites and item types on the left, the items on the right with the vault and the date each was last edited.',
      focus:'.list-pane', limit:6,
      mcp:async () => { const all = await r.get('keyhollow.items.list'); return ['Agent keyhollow.items.list: ' + all.items.length + ' active items']; }});
    await r.redraw(async () => { await r.page.getByRole('searchbox').fill('stream'); await r.page.waitForURL(/q=stream/); });
    await r.redraw(() => r.link('Logins').click());
    await frame(r, seq, {action:'Type "stream" in the search box, then choose "Logins" under Types.',
      expected:'The list narrows to the logins that match, and the address carries the search and the filter, so a reload shows the same list.',
      focus:'.list-pane', limit:12,
      mcp:async () => { const hit = await r.get('keyhollow.items.list', {query:'stream', type:'login'});
        return ['Agent keyhollow.items.list with query "stream" and type login: ' + hit.items.map(i => i.title + ' (' + i.id + ')').join(', '), address(r)]; }});
    await r.redraw(() => r.link('Streamly').click());
    await frame(r, seq, {action:'Click "Streamly".',
      expected:'The login has a page of its own: user name and website shown, password hidden behind Reveal and Copy, then its share links and its revisions.',
      focus:'.detail-pane', limit:15,
      mcp:async data => [address(r), 'Infra snapshot: item-6 has ' + reveals(data, 'item-6').length + ' recorded reveal']});
    await r.button('Reveal').click();
    await r.button('Reveal', r.dialog).click();
    await r.dialog.locator('.error-box').waitFor();
    await frame(r, seq, {action:'Click "Reveal" beside the password, leave the purpose empty and click "Reveal" in the dialog.',
      expected:'Keyhollow refuses a reveal without a purpose. The dialog says so in words and stays open; nothing is recorded.',
      focus:'.detail-pane', limit:2,
      mcp:async data => ['Infra snapshot: item-6 still has ' + reveals(data, 'item-6').length + ' recorded reveal']});
    await r.button('Cancel', r.dialog).click();
    await frame(r, seq, {action:'Click "Cancel".',
      expected:'The dialog closes and the password stays hidden. Cancelling records nothing.',
      focus:'.detail-pane', limit:9,
      mcp:async data => ['Infra snapshot: item-6 still has ' + reveals(data, 'item-6').length + ' recorded reveal']});
    await r.button('Reveal').click();
    await r.dialog.locator('textarea').fill('Signing in on the living room television');
    await r.redraw(() => r.button('Reveal', r.dialog).click());
    await frame(r, seq, {action:'Click "Reveal" again, type the purpose "Signing in on the living room television" and click "Reveal".',
      expected:'The password is shown on the page, the message says the reveal is recorded, and Hide and Copy replace Reveal.',
      focus:'.detail-pane', limit:15,
      mcp:async data => { const last = reveals(data, 'item-6').at(-1);
        return ['Infra snapshot: item-6 now has ' + reveals(data, 'item-6').length + ' recorded reveals; the last is field ' + last.field + ' by ' + last.member_id + ' at ' + last.at,
          'Recorded purpose: "' + last.purpose + '"']; }});
    await r.redraw(() => r.page.reload());
    await frame(r, seq, {action:'Reload the page in the browser.',
      expected:'After a reload the password is hidden again: the page never keeps a revealed value. The reveal stays recorded.',
      focus:'.detail-pane', limit:15,
      mcp:async data => ['Infra snapshot: item-6 still has ' + reveals(data, 'item-6').length + ' recorded reveals']});
  } finally { await r.close(); }
  return seq;
}

// 2. An edit that meets a change made elsewhere, then a reload and a save.
async function editSequence(browser) {
  const seq = sequence('edit', 'Edit a login: cancel, meet a change made elsewhere, reload and save',
    'Edit page. Workflow 1 of the proposal: a cancelled edit, a form that has gone stale because an Agent wrote through MCP, and the save after reloading.');
  const r = await openRun(browser, seq.id);
  const title = async () => (await r.get('keyhollow.item.get', {id:'item-92'})).item.title;
  const name = () => r.page.getByLabel('Name', {exact:true});
  try {
    await r.go('#/item/item-92');
    await r.redraw(() => r.link('Edit').click());
    await name().fill('Paystream Payroll (work)');
    await frame(r, seq, {action:'Open the login "Paystream Payroll", click "Edit" and change the name to "Paystream Payroll (work)".',
      expected:'The edit page shows the saved values, with the password kept unless a new one is chosen. Nothing is stored while typing.',
      focus:'.edit-form', limit:14,
      mcp:async () => ['Agent keyhollow.item.get item-92: title "' + await title() + '"', 'Name field on the page: "' + await name().inputValue() + '"']});
    await r.redraw(() => r.link('Cancel').click());
    await frame(r, seq, {action:'Click "Cancel".',
      expected:'The item page opens with the name unchanged.',
      focus:'.detail-pane', limit:4,
      mcp:async () => ['Agent keyhollow.item.get item-92: title "' + await title() + '"']});
    await r.redraw(() => r.link('Edit').click());
    await name().fill('Paystream Payroll (work)');
    const account = await r.get('keyhollow.account.get');
    await r.get('keyhollow.item.reveal', {id:'item-92', field:'password', purpose:'Filling in the payroll sign-in', expected_version:account.version, request_id:'sequence-outside-write'});
    await r.button('Save').click();
    await r.page.locator('.error-box').waitFor();
    await frame(r, seq, {action:'Click "Edit" again and type the new name. Meanwhile a separate Agent client reveals the password through MCP. Then click "Save".',
      expected:'The form carries the version it was opened at. The vault has moved on, so Keyhollow refuses the save, the page explains the conflict and offers to reload; nothing is overwritten.',
      focus:r.page.locator('.error-box'), limit:3,
      mcp:async data => ['Agent keyhollow.item.get item-92: title "' + await title() + '"',
        'Infra snapshot: the Agent reveal is recorded with purpose "' + reveals(data, 'item-92').at(-1).purpose + '"']});
    await r.redraw(() => r.button('Reload the latest version').click());
    await frame(r, seq, {action:'Click "Reload the latest version".',
      expected:'The form opens again at the current version with the saved values.',
      focus:'.edit-form', limit:4,
      mcp:async () => ['Agent keyhollow.item.get item-92: title "' + await title() + '"', 'Name field on the page: "' + await name().inputValue() + '"']});
    await name().fill('Paystream Payroll (work)');
    await r.redraw(() => r.button('Save').click());
    await frame(r, seq, {action:'Type the new name again and click "Save".',
      expected:'The change is saved once. The item page shows the new name, and a new revision lists what changed.',
      focus:'.detail-pane', limit:6,
      mcp:async () => { const item = (await r.get('keyhollow.item.get', {id:'item-92'})).item;
        return ['Agent keyhollow.item.get item-92: title "' + item.title + '", revision ' + latest(item).number + ' changed ' + latest(item).changed.join(', ')]; }});
  } finally { await r.close(); }
  return seq;
}

// 3. Create a share link, then revoke it.
async function shareSequence(browser) {
  const seq = sequence('share', 'Create a share link and revoke it',
    'Item and share links pages. Workflow 4 of the proposal: a refused expiry, a link for one person, and its revocation.');
  const r = await openRun(browser, seq.id);
  const policy = (await r.get('keyhollow.policy.get')).policy;
  const newest = async () => (await r.get('keyhollow.share_links.list')).links.filter(l => l.item_id === 'item-6').sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1);
  const row = () => r.page.getByRole('row').filter({hasText:'Streamly'}).filter({hasText:'sitter.june@mail.example'}).filter({hasText:'Dec 31, 2026'});
  try {
    await r.go('#/item/item-6');
    await r.button('Share').click();
    await r.dialog.getByLabel('Expires after (days)').fill(String(policy.share_link_max_days + 60));
    await r.button('Create link', r.dialog).click();
    await r.dialog.locator('.error-box').waitFor();
    await frame(r, seq, {action:'On the login "Streamly", click "Share", set "Expires after" to ' + (policy.share_link_max_days + 60) + ' days and click "Create link".',
      expected:'Links last at most ' + policy.share_link_max_days + ' days. Keyhollow refuses the link, the dialog says why, and no link is created.',
      focus:'.detail-pane', limit:2,
      mcp:async () => ['Agent keyhollow.share_links.list: ' + (await r.get('keyhollow.share_links.list')).links.length + ' links, none new']});
    await r.dialog.getByLabel('Expires after (days)').fill('7');
    await r.dialog.getByLabel('View limit').fill('2');
    await r.dialog.getByText('Only this person').click();
    await r.dialog.getByLabel('Email address').fill('sitter.june@mail.example');
    await r.button('Create link', r.dialog).click();
    await r.dialog.getByText('share.keyhollow.example').waitFor();
    await frame(r, seq, {action:'Set 7 days and 2 views, choose "Only this person", enter sitter.june@mail.example and click "Create link".',
      expected:'The link is created and shown once with its address, its expiry and its view limit.',
      focus:'.detail-pane', limit:2,
      mcp:async () => { const l = await newest();
        return ['Agent keyhollow.share_links.list: ' + l.id + ' for ' + l.recipient + ', ' + l.status + ', expires ' + l.expires_at + ', ' + l.views + ' of ' + l.max_views + ' views']; }});
    await r.button('Done', r.dialog).click();
    await r.redraw(() => r.link('Share links').click());
    await frame(r, seq, {action:'Click "Done", then open "Share links" in the side menu.',
      expected:'The new link is listed as active, with its recipient, expiry and views, and a Revoke button.',
      focus:row(), limit:8,
      mcp:async () => { const l = await newest(); return ['Agent keyhollow.share_links.list: ' + l.id + ' is ' + l.status]; }});
    await row().getByRole('button', {name:'Revoke'}).click();
    await frame(r, seq, {action:'Click "Revoke" in the row of the new link.',
      expected:'A dialog asks for confirmation and says the link stops working at once. Nothing has changed yet.',
      focus:row(), limit:8,
      mcp:async () => { const l = await newest(); return ['Agent keyhollow.share_links.list: ' + l.id + ' is still ' + l.status]; }});
    await r.redraw(() => r.button('Revoke', r.dialog).click());
    await frame(r, seq, {action:'Click "Revoke" in the dialog.',
      expected:'The link is revoked; its row shows it as revoked and offers no Revoke button.',
      focus:row(), limit:8,
      mcp:async () => { const l = await newest(); return ['Agent keyhollow.share_links.list: ' + l.id + ' is ' + l.status + ', revoked at ' + l.revoked_at]; }});
  } finally { await r.close(); }
  return seq;
}

// 4. Invite and remove a member, and the guard that keeps a manager on every shared vault.
async function membersSequence(browser) {
  const seq = sequence('members', 'Invite and remove a member, and keep a manager on every vault',
    'Members and vault access pages. Workflow 5 of the proposal, with the last-manager refusal.');
  const r = await openRun(browser, seq.id);
  const member = async name => (await r.get('keyhollow.members.list')).members.filter(m => m.name === name).at(-1);
  const greta = status => r.page.getByRole('row').filter({hasText:'Greta Lindqvist'}).filter({hasText:status});
  const holiday = () => r.page.getByRole('row').filter({hasText:'Holiday house'});
  try {
    await r.redraw(() => r.link('Members').click());
    await r.button('Invite member').click();
    await r.dialog.getByLabel('Person').selectOption({label:'Greta Lindqvist'});
    await r.dialog.getByLabel('Access to Babysitting').selectOption('view');
    await frame(r, seq, {action:'Open "Members", click "Invite member", choose Greta Lindqvist, who left the household earlier, and give her "Can view" on Babysitting.',
      expected:'The dialog lists the people Keyhollow knows and one access choice per shared vault. Nothing is stored yet.',
      focus:'.page', limit:3,
      mcp:async () => { const g = await member('Greta Lindqvist'); return ['Agent keyhollow.members.list: Greta Lindqvist is ' + g.status]; }});
    await r.redraw(() => r.button('Send invitation', r.dialog).click());
    await frame(r, seq, {action:'Click "Send invitation".',
      expected:'Greta appears as invited, with view access to Babysitting waiting for her to accept.',
      focus:greta('Invited'), limit:8,
      mcp:async () => { const g = await member('Greta Lindqvist'); return ['Agent keyhollow.members.list: ' + g.id + ' Greta Lindqvist is ' + g.status]; }});
    await greta('Invited').getByRole('button', {name:'Remove'}).click();
    await r.redraw(() => r.button('Remove member', r.dialog).click());
    await frame(r, seq, {action:'Click "Remove" in Greta\'s invited row and confirm with "Remove member".',
      expected:'The invitation is withdrawn; no invited row for Greta remains and she is counted among former members.',
      focus:'.page', limit:9,
      mcp:async () => { const g = await member('Greta Lindqvist'); return ['Agent keyhollow.members.list: ' + g.id + ' Greta Lindqvist is ' + g.status, 'Invited rows for Greta on the page: ' + await greta('Invited').count()]; }});
    await r.redraw(() => r.link('Vault access').click());
    await r.button('New vault').click();
    await r.dialog.getByLabel('Name').fill('Holiday house');
    await r.dialog.getByLabel('Access for Leo Brennan').selectOption('view');
    await r.redraw(() => r.button('Create vault', r.dialog).click());
    await frame(r, seq, {action:'Open "Vault access", click "New vault", name it "Holiday house", give Leo Brennan "Can view" and click "Create vault".',
      expected:'The new shared vault is listed with its members; its creator can manage it.',
      focus:holiday(), limit:8,
      mcp:async () => { const v = (await r.get('keyhollow.vaults.list')).vaults.find(x => x.name === 'Holiday house');
        return ['Agent keyhollow.vaults.list: ' + v.id + ' Holiday house, your access ' + v.my_level]; }});
    await holiday().getByRole('button', {name:'Change access'}).click();
    await r.dialog.getByLabel('Member').selectOption({label:'Nadia Brennan'});
    await r.dialog.getByLabel('Access').selectOption('none');
    await r.button('Save access', r.dialog).click();
    await r.dialog.getByText('at least one active member who can manage').waitFor();
    await frame(r, seq, {action:'Click "Change access" for Holiday house, choose Nadia Brennan, set "No access" and click "Save access".',
      expected:'Nadia is the only manager of Holiday house. Keyhollow refuses to leave the vault without a manager, the dialog says so, and nothing changes.',
      focus:holiday(), limit:4,
      mcp:async () => { const v = (await r.get('keyhollow.vaults.list')).vaults.find(x => x.name === 'Holiday house');
        return ['Agent keyhollow.vaults.list: Holiday house, your access is still ' + v.my_level]; }});
    await r.button('Cancel', r.dialog).click();
  } finally { await r.close(); }
  return seq;
}

// 5. The security report, and replacing an exposed password.
async function reportsSequence(browser) {
  const seq = sequence('reports', 'Read the security report and replace an exposed password',
    'Reports, edit and item pages. Workflow 6 of the proposal.');
  const r = await openRun(browser, seq.id);
  const report = () => r.get('keyhollow.report.get');
  try {
    await r.redraw(() => r.link('Reports').click());
    await frame(r, seq, {action:'Open "Reports" in the side menu.',
      expected:'Five report cards, each opening its own report: exposed, reused and weak passwords, data breaches and passwords known to former members. Exposed passwords reads 1 login found.',
      focus:'.page', limit:20,
      mcp:async () => { const x = await report(); return ['Agent keyhollow.report.get: exposed ' + x.exposed.map(e => e.title).join(', ') + '; reused ' + x.reused.length + ', weak ' + x.weak.length + ', former members ' + x.former_members.length]; }});
    await r.redraw(() => r.page.getByRole('link', {name:/Known to former members/}).click());
    await frame(r, seq, {action:'Click the card "Known to former members".',
      expected:'The report opens on a page of its own and lists each login a former member could still know, with who that is.',
      focus:'.page > :last-child', limit:8,
      mcp:async () => { const x = await report(); return ['Agent keyhollow.report.get: ' + x.former_members.length + ' logins known to former members', address(r)]; }});
    await r.redraw(() => r.link('All reports').click());
    await r.redraw(() => r.page.getByRole('link', {name:/Exposed passwords/}).click());
    await r.redraw(() => r.link('Change password').click());
    await r.page.getByLabel('Generate a new password when I save').check();
    await frame(r, seq, {action:'Go back to "All reports", open "Exposed passwords", click "Change password" for Cinevault and choose "Generate a new password when I save".',
      expected:'The edit page of Cinevault opens. Keyhollow, not the page, will create the new password when the form is saved.',
      focus:'.edit-form', limit:16,
      mcp:async () => { const item = (await r.get('keyhollow.item.get', {id:'item-47'})).item; return ['Agent keyhollow.item.get item-47: revision ' + latest(item).number]; }});
    await r.redraw(() => r.button('Save').click());
    await frame(r, seq, {action:'Click "Save".',
      expected:'The new password is saved as a generated value and stays hidden until revealed.',
      focus:'.detail-pane', limit:15,
      mcp:async () => { const item = (await r.get('keyhollow.item.get', {id:'item-47'})).item;
        return ['Agent keyhollow.item.get item-47: revision ' + latest(item).number + ', origin ' + latest(item).origin + ', changed ' + latest(item).changed.join(', ')]; }});
    await r.redraw(() => r.link('Reports').click());
    await frame(r, seq, {action:'Open "Reports" again.',
      expected:'Exposed passwords reads None found and no data breach needs attention: Cinevault\'s password now postdates the breach report.',
      focus:'.page', limit:20,
      mcp:async () => { const x = await report(); return ['Agent keyhollow.report.get: ' + x.exposed.length + ' exposed passwords, ' + x.breaches.filter(b => !b.resolved).length + ' breaches needing attention']; }});
  } finally { await r.close(); }
  return seq;
}

// 6. Decline, then in a second run approve, a pending emergency request.
async function emergencySequence(browser) {
  const seq = sequence('emergency', 'Answer an emergency access request: cancel, decline, approve',
    'Emergency access page. Workflow 7 of the proposal. The approval uses a second run of the same dataset, because a request can be answered only once.');
  const request = async r => (await r.get('keyhollow.emergency.list')).arrangements.flatMap(a => a.requests).find(x => x.id === 'emr-4');
  const lastEvent = async r => { const rows = (await r.get('keyhollow.activity.list', december)).rows; return rows.at(-1).kind + ' of ' + rows.at(-1).object_id; };
  const row = r => r.page.getByRole('row').filter({hasText:'Jan 2, 2027'});
  let r = await openRun(browser, seq.id);
  try {
    await r.redraw(() => r.link('Emergency access').click());
    await frame(r, seq, {action:'Open "Emergency access" in the side menu.',
      expected:'Carla Mendes asked this morning for access. The page shows her message and the moment access opens on its own unless it is declined, with "Approve" and "Decline".',
      focus:'.request:has(button)', limit:8,
      mcp:async () => { const x = await request(r); return ['Agent keyhollow.emergency.list: emr-4 is ' + x.status + ', opens automatically at ' + x.grant_at]; }});
    await r.button('Decline').click();
    await r.button('Cancel', r.dialog).click();
    await frame(r, seq, {action:'Click "Decline", then "Cancel" in the dialog.',
      expected:'Nothing is answered; the request is still waiting.',
      focus:'.request:has(button)', limit:8,
      mcp:async () => { const x = await request(r); return ['Agent keyhollow.emergency.list: emr-4 is still ' + x.status]; }});
    await r.button('Decline').click();
    await r.redraw(() => r.button('Decline', r.dialog).click());
    await frame(r, seq, {action:'Click "Decline" and confirm with "Decline".',
      expected:'The request is declined: its waiting card disappears and the request history shows it as declined with the time of the answer.',
      focus:row(r), limit:8,
      mcp:async () => { const x = await request(r);
        return ['Agent keyhollow.emergency.list: emr-4 is ' + x.status + ', answered at ' + x.answered_at, 'Agent keyhollow.activity.list, last event: ' + await lastEvent(r)]; }});
  } finally { await r.close(); }
  r = await openRun(browser, seq.id + '-approve');
  try {
    await r.redraw(() => r.link('Emergency access').click());
    await r.button('Approve').click();
    await r.redraw(() => r.button('Approve', r.dialog).click());
    await frame(r, seq, {action:'In a second run of the same dataset, open "Emergency access", click "Approve" and confirm with "Approve".',
      expected:'Access opens at once instead of after the waiting period; the request history shows the request as approved.',
      focus:row(r), limit:8,
      mcp:async () => { const x = await request(r); return ['Agent keyhollow.emergency.list: emr-4 is ' + x.status + ', access opened at ' + x.access_opened_at, 'Agent keyhollow.activity.list, last event: ' + await lastEvent(r)]; }});
  } finally { await r.close(); }
  return seq;
}

// 7. Move a login to the trash and restore it.
async function trashSequence(browser) {
  const seq = sequence('trash', 'Move a login to the trash and restore it',
    'Item and trash pages. Workflow 1 of the proposal.');
  const r = await openRun(browser, seq.id);
  const item = async () => (await r.get('keyhollow.item.get', {id:'item-6'})).item;
  try {
    await r.go('#/item/item-6');
    await r.button('Delete').click();
    await frame(r, seq, {action:'On the login "Streamly", click "Delete".',
      expected:'A dialog says the item goes to the trash, that its share links stop working and how long it can be restored. Nothing has changed yet.',
      focus:'.detail-pane', limit:2,
      mcp:async () => { const i = await item(); return ['Agent keyhollow.item.get item-6: ' + i.status]; }});
    await r.redraw(() => r.button('Move to the trash', r.dialog).click());
    await frame(r, seq, {action:'Click "Move to the trash".',
      expected:'The trash opens and lists Streamly with the date it was deleted and the date it will be deleted for good.',
      focus:'.list-pane', limit:10,
      mcp:async () => { const i = await item(); return ['Agent keyhollow.item.get item-6: ' + i.status + ', deleted for good at ' + i.purge_at]; }});
    await r.page.getByRole('row').filter({hasText:'Streamly'}).getByRole('button', {name:'Restore'}).click();
    await r.redraw(() => r.button('Restore', r.dialog).click());
    await frame(r, seq, {action:'Click "Restore" in the Streamly row and confirm with "Restore".',
      expected:'Streamly leaves the trash and is active again in its vault, with its history intact.',
      focus:'.detail-pane', limit:6,
      mcp:async () => { const i = await item(); return ['Agent keyhollow.item.get item-6: ' + i.status + ' in ' + i.vault_name + ', ' + i.revisions.length + ' revisions']; }});
  } finally { await r.close(); }
  return seq;
}

// 8. A vault the member may not open, and an Infra operation the page may not call.
async function deniedSequence(browser) {
  const seq = sequence('denied', 'Open an item in a vault Nadia cannot see',
    'Item page reached by its address. The refusal comes from the App, not from the page.');
  const r = await openRun(browser, seq.id);
  try {
    await r.go('#/item/item-1');
    const status = await r.page.evaluate(async () => (await fetch('/api/call', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:'env.snapshot', arguments:{}})})).status);
    await frame(r, seq, {action:'Visit the address of a login in Tomás\'s personal vault directly. Then, from the same page, ask the Host for the Infra operation env.snapshot.',
      expected:'Keyhollow refuses to open the vault and the page says so in words, with a way back to the vault. The Host refuses the Infra operation.',
      focus:'#content', limit:6,
      mcp:async data => { const answer = await r.get('keyhollow.item.get', {id:'item-1'});
        const v = data.vaults.find(x => x.id === data.items.find(i => i.id === 'item-1').vault_id);
        return ['Agent keyhollow.item.get item-1: ' + (answer.item ? 'returned the item' : answer.status + ', "' + answer.message + '"'),
          'Infra snapshot: item-1 is in ' + v.id + ' "' + v.name + '"', 'Host answer to env.snapshot from the page: HTTP ' + status]; }});
  } finally { await r.close(); }
  return seq;
}

// 9. The main workflow on a phone.
async function phoneSequence(browser) {
  const seq = sequence('phone', 'On a phone: move between pages, search and reveal',
    'All pages at 390 by 844 with touch input. The side menu becomes two rows of links, the filters become chips and table rows become cards.', PHONE);
  const r = await openRun(browser, seq.id, PHONE);
  const width = async () => 'Page width: ' + await r.page.evaluate(() => document.documentElement.scrollWidth) + ' pixels on a 390-pixel screen';
  try {
    await frame(r, seq, {action:'Open the access link on a 390 by 844 phone screen.',
      expected:'The menu, the search box and the filters sit above the list, and the first items show on the first screen. Nothing is wider than the screen.',
      focus:'.list-pane', limit:8,
      mcp:async () => [await width()]});
    await r.redraw(() => r.link('Reports').tap());
    await frame(r, seq, {action:'Tap "Reports" in the menu.',
      expected:'The reports open as one column of report cards.',
      focus:'.page', limit:8,
      mcp:async () => [address(r), await width()]});
    await r.redraw(() => r.link('Vault').tap());
    await r.redraw(async () => { await r.page.getByRole('searchbox').fill('stream'); await r.page.waitForURL(/q=stream/); });
    await frame(r, seq, {action:'Tap "Vault" and type "stream" in the search box.',
      expected:'The list narrows to the two matches, each shown as a card with its type, vault and date.',
      focus:'.list-pane', limit:14,
      mcp:async () => { const hit = await r.get('keyhollow.items.list', {query:'stream'}); return ['Agent keyhollow.items.list with query "stream": ' + hit.items.map(i => i.title).join(', '), await width()]; }});
    await r.redraw(() => r.link('Streamly').tap());
    await r.button('Reveal').tap();
    await r.dialog.locator('textarea').fill('Signing in on the living room television');
    await frame(r, seq, {action:'Tap "Streamly", tap "Reveal" and type the purpose.',
      expected:'The item comes first on the page, before the filters, and the dialog fits the screen.',
      focus:'.detail-pane', limit:3,
      mcp:async data => ['Infra snapshot: item-6 has ' + reveals(data, 'item-6').length + ' recorded reveal', await width()]});
    await r.redraw(() => r.button('Reveal', r.dialog).tap());
    await frame(r, seq, {action:'Tap "Reveal" in the dialog.',
      expected:'The password is shown and the reveal is recorded with its purpose, as on a computer.',
      focus:'.detail-pane', limit:15,
      mcp:async data => ['Infra snapshot: item-6 now has ' + reveals(data, 'item-6').length + ' recorded reveals; purpose "' + reveals(data, 'item-6').at(-1).purpose + '"']});
  } finally { await r.close(); }
  return seq;
}

function markdown(record) {
  const cell = s => String(s).replace(/\|/g, '\\|');
  const frames = record.sequences.reduce((n, s) => n + s.frames.length, 0);
  const lines = ['# Browser sequences for the Keyhollow GUI', '',
    'Generated by `node apps/keyhollow/tests/browser.sequences.cjs --write` from the repository root. Do not edit by hand: `--check` compares this record with a fresh run.', '',
    'Each row is one step in a real browser: what was done, what should happen, what the page then showed, and what two connections the page does not use read back from the same run. The Agent client calls the business tools; the Infra client reads the stored snapshot and its version. Every frame is checked for record identifiers and status names, which the page must not show; identifiers appear only in the read-back column. Revealed values are replaced in this text by their length; the screenshots show the synthetic values.', '',
    '| | |', '| :--- | :--- |',
    '| App | `' + record.app.id + '` ' + record.app.version + ', public runtime 1.6.0, Core API 1.2.0 |',
    '| Host | the public Web Host, `runtime/web/server.cjs`, on loopback, profile `sandbox` |',
    '| Browser | ' + record.captured_with.browser + ', headless, Playwright ' + record.captured_with.playwright + ', Node.js ' + record.captured_with.node + ' |',
    '| Dataset | `' + DATASET.replace(/\/$/, '') + '`, loaded through Infra with `env.load_seed` into a new run for each sequence |',
    '| Screen sizes | 1440x900, and 390x844 for the phone sequence |',
    '| Page errors during the run | ' + record.page_errors + ' |',
    '| Frames | ' + frames + ' in ' + record.sequences.length + ' sequences |', ''];
  for (const s of record.sequences) {
    lines.push('## ' + s.title, '', s.about, '',
      'Run `' + s.run + '`, account ' + s.account + ', clock at start `' + s.clock_at_start + '`, screen ' + s.viewport + '.', '',
      '| Frame | In the browser | Expected | Shown by the page | Read back through MCP | Version after |', '| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const f of s.frames) lines.push('| [' + f.frame + '](' + f.file + ') | ' + cell(f.action) + ' | ' + cell(f.expected) + ' | ' + f.page.map(cell).join('<br>') + ' | ' + f.mcp.map(cell).join('<br>') + ' | ' + f.version + ' |');
    lines.push('');
    for (const f of s.frames) lines.push('**' + f.frame + '**', '', '![' + f.frame + '](' + f.file + ')', '');
  }
  return lines.join('\n');
}

(async () => {
  fs.mkdirSync(out, {recursive:true});
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
  const sequences = [], browserVersion = browser.version();
  try {
    for (const make of [revealSequence, editSequence, shareSequence, membersSequence, reportsSequence, emergencySequence, trashSequence, deniedSequence, phoneSequence])
      sequences.push(await make(browser));
  } finally { await browser.close(); }
  assert.deepEqual(pageErrors, [], 'page errors during the run');
  const record = {schema:'keyhollow.gui-sequences.v1', app:{id:manifest.app_id, version:manifest.version}, page_errors:pageErrors.length, sequences,
    captured_with:{node:process.version, playwright:JSON.parse(fs.readFileSync(path.join(path.dirname(require.resolve('playwright')), 'package.json'), 'utf8')).version,
      browser:'Chromium ' + browserVersion}};
  const frames = sequences.flatMap(s => s.frames.map(f => f.file));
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
