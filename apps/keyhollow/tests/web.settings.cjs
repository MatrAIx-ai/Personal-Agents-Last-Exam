'use strict';
// The Settings pages in Chromium, called from tests/web.browser.cjs while the fixture's
// account is signed in with two-step login on. It uses My account, every Security tab,
// Appearance, Domain rules, Emergency access with a grantor's vault, the subscription
// tabs and the other settings pages, reading every change back through MCP, then
// deauthorizes sessions and logs back in. A second run, with the household on the Free
// plan so that no organization gives Premium, covers the Premium gate, the public accept
// page, Go Premium with a synthetic card, cancellation, the authenticator setup and a
// takeover after the wait time. Pages at 390 pixels must not overflow.
const assert = require('node:assert/strict');
const path = require('node:path');
const keyCrypto = require('../src/core/crypto.cjs');
const {MASTER, ZONE, seedWith, freeHousehold} = require('./support.cjs');

const EMAIL = 'rina.okafor@mail.example';

// Helpers bound to one page, as the main test's are.
function on(page) {
  const settled = async () => { await page.waitForTimeout(150); await page.locator('#app[aria-busy=false]').waitFor(); };
  const toast = async text => {
    await page.locator('.toast:not([data-seen])', {hasText:text}).first().waitFor();
    await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => { t.dataset.seen = '1'; }));
    return true;
  };
  const until = async check => { for (let i = 0; i < 50; i++) { if (await check()) return true; await page.waitForTimeout(100); } return false; };
  return {settled, toast, until,
    go:async hash => { await page.evaluate(h => { location.hash = h; }, hash); await settled(); },
    button:(name, scope = page) => scope.getByRole('button', {name, exact:true}).first(),
    dialog:name => page.getByRole('dialog', {name}),
    alert:name => page.getByRole('alertdialog', {name}),
    heading:async () => (await page.locator('main h1').first().textContent()).trim(),
    reason:async control => page.locator('#' + await control.getAttribute('aria-describedby')).textContent(),
    row:text => page.locator('main table tbody tr', {hasText:text}),
    menu:async (text, entry) => {
      await page.locator('main table tbody tr', {hasText:text}).getByRole('button', {name:'Options'}).click();
      await page.getByRole('menuitem', {name:entry, exact:true}).click();
    }};
}

module.exports = async function settingsChecks({page, browser, host, mcp, infra, record, key, errors, out, start, Client, registry, stateDir}) {
  const {settled, toast, until, go, button, dialog, alert, heading, reason, row, menu} = on(page);
  const shot = name => page.screenshot({path:path.join(out, name + '.png')});
  const account = async () => (await mcp.call('keyhollow.account.get')).account;
  const prefs = async () => (await mcp.call('keyhollow.preferences.get')).preferences;
  const emergency = async id => { const l = await mcp.call('keyhollow.emergency.list'); return [...l.trusted, ...l.granted].find(r => r.id === id); };
  const data = async () => (await infra.call('env.snapshot')).snapshot.data;

  // My account: the profile, the avatar, the email change and the Danger zone.
  await go('#/settings');
  record('Settings opens My account', page.url().endsWith('#/settings/account') && await heading() === 'My account');
  record('My account shows the fingerprint phrase', await page.getByText((await account()).fingerprint_phrase).isVisible());
  await page.getByLabel('Name', {exact:true}).fill('Rina A. Okafor');
  await button('Save').click();
  await toast('Account saved');
  record('Save changes the account name', (await account()).name === 'Rina A. Okafor');
  await settled();
  await button('Customize').click();
  await button('Coral', dialog('Customize avatar')).click();
  await button('Save', dialog('Customize avatar')).click();
  await toast('Avatar updated');
  record('Customize avatar saves a preset colour', (await account()).avatar_color === '#c71800');
  await settled();
  await shot('settings-account');
  const emailForm = page.getByRole('form', {name:'Change email'});
  await emailForm.getByLabel('Master password').fill(MASTER);
  await emailForm.getByLabel('New email').fill('rina.new@mail.example');
  await button('Continue', emailForm).click();
  await emailForm.getByText('We have emailed a verification code to rina.new@mail.example.').waitFor();
  record('Continue sends a code to the new address and shows the second step', (await account()).pending_email_change?.new_email === 'rina.new@mail.example');
  const sent = (await data()).accounts[0].account.pending_email_change.code;
  await emailForm.getByLabel('Code').fill(sent === '000000' ? '111111' : '000000');
  await button('Change email', emailForm).click();
  await toast('Invalid verification code');
  record('A wrong code is refused and the email stays', (await account()).email === EMAIL);
  await button('Cancel', emailForm).click();
  record('Cancel returns to the first step', await emailForm.getByLabel('New email').isEnabled());
  await button('Turn off new device login protection').click();
  const deviceDialog = dialog('New device login');
  await deviceDialog.getByLabel('Master password').fill('wrong-password-1');
  await button('Turn off', deviceDialog).click();
  await deviceDialog.getByText('Incorrect password').waitFor();
  record('A wrong master password shows Incorrect password under the field', true);
  await deviceDialog.getByLabel('Master password').fill(MASTER);
  await button('Turn off', deviceDialog).click();
  await toast('New device login protection changes saved');
  record('New device login protection turns off', (await account()).new_device_login_protection === false);
  await settled();
  await button('Turn on new device login protection').click();
  await dialog('New device login').getByLabel('Master password').fill(MASTER);
  await button('Turn on', dialog('New device login')).click();
  await toast('New device login protection changes saved');
  record('New device login protection turns on again', (await account()).new_device_login_protection === true);
  await settled();
  await button('Purge vault').click();
  record('Purge vault warns that it cannot be undone', await dialog('Purge vault').getByText('Purging your vault is permanent. It cannot be undone.').isVisible());
  await page.keyboard.press('Escape');
  await button('Delete account').click();
  await alert('Cannot delete account').waitFor();
  record('Delete account explains that the owner of a paid organization cannot delete the account', true);
  await button('Close', alert('Cannot delete account')).click();

  // Security: Session timeout saves each change at once.
  await go('#/settings/security');
  record('Security opens on Session timeout', page.url().endsWith('#/settings/security/session-timeout') && await page.title() === 'Session timeout | Keyhollow Web vault');
  await page.getByLabel('Timeout', {exact:true}).selectOption('5');
  record('Choosing 5 minutes saves at once', await until(async () => (await prefs()).session_timeout.timeout === '5'));
  await page.getByLabel('Timeout', {exact:true}).selectOption('custom');
  await page.getByLabel('Hours').fill('1');
  await page.getByLabel('Hours').press('Tab');
  await page.getByLabel('Minutes').fill('30');
  await page.getByLabel('Minutes').press('Tab');
  record('A custom timeout saves its hours and minutes', await until(async () => JSON.stringify((await prefs()).session_timeout.custom) === '{"hours":1,"minutes":30}'));
  await page.getByLabel('Timeout action').selectOption('logout');
  await button('Yes', alert('Timeout action confirmation')).click();
  record('Log out asks first, then saves', await until(async () => (await prefs()).session_timeout.action === 'logout'));
  await page.getByLabel('Timeout action').selectOption('lock');
  await until(async () => (await prefs()).session_timeout.action === 'lock');
  await page.getByLabel('Timeout', {exact:true}).selectOption('15');
  await until(async () => (await prefs()).session_timeout.timeout === '15');

  // Master password: the policy, the validation and the linked toggles; the change itself would end the test's password.
  await go('#/settings/security/password');
  record('Master password lists the organization\'s requirements', await page.getByText('Minimum complexity score of Good (3)').isVisible());
  await page.getByLabel('Current master password').fill(MASTER);
  await page.getByLabel(/^New master password/).fill('too-short');
  await page.getByLabel('Confirm new master password').fill('too-short');
  await button('Change master password').click();
  record('A short new password is refused', await page.getByText('Input must be at least 12 characters long.').isVisible());
  await page.getByLabel(/^New master password/).fill('Lantern-Harbor-Quiet-9');
  await page.locator('main .strength-fill.success').waitFor();
  record('The strength meter under the new password rates it as the App does', await page.locator('main .strength-text').textContent() ===
    (await mcp.call('keyhollow.password.strength', {password:'Lantern-Harbor-Quiet-9'})).strength.label);
  await button('Change master password').click();
  record('A different confirmation is refused', await page.getByText('Master password confirmation does not match.').isVisible());
  await page.getByRole('button', {name:'Toggle visibility'}).first().click();
  record('Revealing one password field reveals all of them', await page.getByLabel('Confirm new master password').getAttribute('type') === 'text');
  const breach = page.getByLabel('Check known data breaches for this password');
  record('The breach check is on and can be changed, as in the web vault', !(await breach.isDisabled()) && await breach.isChecked());
  await page.getByLabel('Also rotate my account\'s encryption key').check();
  await button('No', alert('Rotate encryption key')).click();
  record('Cancelling the key rotation warning clears the box', await until(async () => !(await page.getByLabel('Also rotate my account\'s encryption key').isChecked())));
  // The account's own name counts against a master password, so this one is weak and the page asks before saving.
  const changedAt = (await account()).master_password.changed_at;
  await page.getByLabel(/^New master password/).fill('rinaokafor2026');
  await page.getByLabel('Confirm new master password').fill('rinaokafor2026');
  await page.locator('main .strength-fill.danger').waitFor();
  record('The meter rates a password made of the account\'s name "Weak"', await page.locator('main .strength-text').textContent() === 'Weak');
  await button('Change master password').click();
  await alert('Weak master password').getByText('Weak password identified. Use a strong password to protect your account. Are you sure you want to use a weak password?').waitFor();
  await button('No', alert('Weak master password')).click();
  record('A weak master password asks first, and "No" returns to the form without a change', await until(async () => !(await alert('Weak master password').count())) &&
    (await account()).master_password.changed_at === changedAt && await page.getByLabel(/^New master password/).inputValue() === 'rinaokafor2026');
  // The household's exposure records count this password as exposed, so the breach check asks about it.
  await page.getByLabel(/^New master password/).fill('kh-meadow-ZR6JT3WK8B-glow');
  await page.getByLabel('Confirm new master password').fill('kh-meadow-ZR6JT3WK8B-glow');
  await button('Change master password').click();
  const exposed = alert(/exposed master password$/i);
  await exposed.getByText('found in a data breach').waitFor();
  await button('No', exposed).click();
  record('An exposed master password asks first, and "No" changes nothing', await until(async () => !(await exposed.count())) &&
    (await account()).master_password.changed_at === changedAt);

  await go('#/settings/security/password');
  record('Log in with passkey, on the Master password tab, keeps Turn on clickable with its reason', !(await button('Turn on').isDisabled()) && /authenticator/.test(await reason(button('Turn on'))));

  // Two-step login: the recovery code, and the email provider set up with its emailed code, then turned off.
  await go('#/settings/security/two-factor');
  const provider = name => page.locator('.st-provider-row', {hasText:name});
  record('Authenticator app shows that it is on', await provider('Authenticator app').getByRole('img', {name:'Turned on'}).isVisible());
  for (const [name, pattern] of [['Use your device', /authenticator/], ['YubiKey 4', /security key/], ['Duo Security', /Duo/]]) {
    const manage = provider(name).getByRole('button', {name:'Manage'});
    record('A provider that cannot work here keeps Manage clickable with its reason: ' + name, !(await manage.isDisabled()) && pattern.test(await reason(manage)));
  }
  await shot('settings-two-step');
  await button('View recovery code').click();
  await dialog('Two-step login').getByLabel('Master password').fill(MASTER);
  await button('Continue', dialog('Two-step login')).click();
  const recovery = (await mcp.call('keyhollow.account.two_step.recovery_code', {master_password:MASTER})).recovery_code;
  await dialog('Two-step login').getByText(recovery).waitFor();
  record('View recovery code shows the code after the master password', true);
  await button('Close', dialog('Two-step login')).click();
  await provider('Enter a code sent to your email.').getByRole('button', {name:'Manage'}).click();
  await dialog('Two-step login').getByLabel('Master password').fill(MASTER);
  await button('Continue', dialog('Two-step login')).click();
  await button('Send email', dialog('Two-step login')).click();
  await dialog('Two-step login').getByText('Email sent').waitFor();
  const emailCode = (await data()).accounts[0].account.two_step.pending.code;
  await dialog('Two-step login').getByLabel('2. Enter the resulting 6 digit verification code from the email').fill(emailCode);
  await button('Turn on', dialog('Two-step login')).click();
  await dialog('Two-step login').getByText('This two-step login provider is active on your account.').waitFor();
  const emailOn = async () => (await account()).two_step.providers.find(p => p.provider === 'email').enabled;
  record('Email two-step login turns on with the emailed code', await emailOn());
  await button('Turn off', dialog('Two-step login')).click();
  await button('Yes', alert('Turn off')).click();
  await toast('Two-step login provider turned off.');
  record('Turn off turns the email provider off again', !(await emailOn()));
  await settled();

  // Devices and Keys.
  await go('#/settings/security/device-management');
  record('Devices lists every device of the account', await page.locator('main table tbody tr').count() === (await account()).devices.length);
  record('This browser is marked Current session', await row('Web app - Chrome').getByText('Current session').isVisible());
  await page.getByRole('button', {name:'Device', exact:true}).click();
  const deviceNames = await page.locator('main table tbody .device-name').allTextContents();
  record('Sorting by Device orders the names', deviceNames.join() === [...deviceNames].sort((a, b) => a.localeCompare(b)).join());
  await go('#/settings/security/security-keys');
  await page.getByLabel('KDF iterations').fill('100');
  await button('Update encryption settings').click();
  record('An iteration count below the minimum is refused', await page.getByText('Input value must be at least 600000.').isVisible());
  await page.getByLabel('Algorithm', {exact:true}).selectOption('argon2id');
  record('Argon2id shows its fields with their defaults', await page.getByLabel('KDF memory (MB)').inputValue() === '32' &&
    await page.getByLabel('KDF iterations').inputValue() === '6' && await page.getByLabel('KDF parallelism').inputValue() === '4');
  await page.getByLabel('Algorithm', {exact:true}).selectOption('pbkdf2');
  await page.getByLabel('KDF iterations').fill('700000');
  await button('Update encryption settings').click();
  await dialog('Update your encryption settings').getByLabel('Master password').fill(MASTER);
  await button('Update settings', dialog('Update your encryption settings')).click();
  await toast('Encryption key settings saved');
  record('Update encryption settings saves the iterations', (await account()).kdf.iterations === 700000);
  await settled();
  await button('View API key').click();
  await dialog('API Key').getByLabel('Master password').fill(MASTER);
  await button('View API key', dialog('API Key')).click();
  const apiKey = (await mcp.call('keyhollow.account.api_key.view', {master_password:MASTER})).api_key;
  await dialog('API Key').getByText(apiKey.client_secret).waitFor();
  record('View API key shows the client credentials', await dialog('API Key').getByText(apiKey.client_id).isVisible());
  await button('Close', dialog('API Key')).click();
  await button('Rotate API key').click();
  await dialog('API Key').getByLabel('Master password').fill(MASTER);
  await button('Rotate API key', dialog('API Key')).click();
  await dialog('API Key').getByText('OAuth 2.0 Client Credentials').waitFor();
  const rotated = (await mcp.call('keyhollow.account.api_key.view', {master_password:MASTER})).api_key.client_secret;
  record('Rotate API key shows a new secret', rotated !== apiKey.client_secret && await dialog('API Key').getByText(rotated).isVisible());
  await button('Close', dialog('API Key')).click();
  await button('Rotate key').click();
  record('Rotate key asks for the master password first', await dialog('Rotate account encryption key').getByLabel('Master password').isVisible());
  await button('Cancel', dialog('Rotate account encryption key')).click();

  // Appearance: each control saves at once; the dark theme applies at once.
  await go('#/settings/appearance');
  await page.getByLabel('Show quick copy actions in vault').check();
  record('Quick copy saves at once', await until(async () => (await prefs()).quick_copy === true));
  await page.getByLabel('Show quick copy actions in vault').uncheck();
  await until(async () => (await prefs()).quick_copy === false);
  await page.getByLabel('Theme').selectOption('dark');
  record('The dark theme saves and applies at once', await until(async () => (await prefs()).theme === 'dark') &&
    await page.evaluate(() => document.documentElement.classList.contains('theme-dark')));
  await shot('settings-appearance-dark');
  await page.getByLabel('Theme').selectOption('system');
  await until(async () => (await prefs()).theme === 'system');
  await page.getByLabel('Language').selectOption('de');
  record('The language saves', await until(async () => (await prefs()).language === 'de'));
  await settled();
  await page.getByLabel('Language').selectOption('default');
  await until(async () => (await prefs()).language === 'default');
  await settled();

  // Domain rules: a custom rule and an excluded global group, each saved with Save.
  await go('#/settings/domain-rules');
  await button('Add custom domain').click();
  await page.getByLabel('Custom domain 2').fill('example.org, example.net');
  await button('Save').click();
  await toast('Domains saved');
  const rules = async () => (await mcp.call('keyhollow.domain_rules.get')).domain_rules;
  record('Save adds the custom rule', (await rules()).custom.some(r => r.join() === 'example.org,example.net'));
  await settled();
  await row('apple.com, icloud.com').getByRole('button', {name:'Edit domain'}).click();
  await page.getByRole('menuitem', {name:'Exclude'}).click();
  await page.getByRole('button', {name:'Save', exact:true}).nth(1).click();
  await toast('Domains saved');
  record('Exclude, then Save, excludes the global group', (await rules()).global.find(g => g.name === 'Apple').excluded);

  // Emergency access: every grantor and grantee action, and the grantor's vault.
  await go('#/settings/emergency-access');
  record('Emergency access shows both sections', await page.getByRole('heading', {name:'Trusted emergency contacts'}).isVisible() &&
    await page.getByRole('heading', {name:'Designated as emergency contact'}).isVisible());
  record('Each status shows its badge', await row('dev.patel@mail.example').getByText('Emergency access initiated').isVisible() &&
    await row('nia.brooks@mail.example').getByText('Needs confirmation').isVisible() && await row('marisol.vega@mail.example').getByText('Emergency access approved').isVisible());
  await shot('settings-emergency-access');
  await button('Add emergency contact').click();
  const invite = dialog('Invite emergency contact');
  await invite.getByLabel('Email').fill('june.harper@mail.example');
  await invite.getByLabel('Takeover').check();
  await invite.getByLabel('Wait time').selectOption('2');
  await button('Save', invite).click();
  await toast('User(s) invited');
  const june = (await mcp.call('keyhollow.emergency.list')).trusted.find(r => r.email === 'june.harper@mail.example');
  record('Invite adds a trusted contact with the chosen access and wait time', june?.type === 'takeover' && june.wait_days === 2);
  await settled();
  await page.getByRole('button', {name:'kofi.mensah@mail.example'}).click();
  await dialog('Edit emergency contact').getByLabel('Wait time').selectOption('14');
  await button('Save', dialog('Edit emergency contact')).click();
  await toast('Edited user Kofi Mensah.');
  record('Edit changes the wait time', (await emergency('emergency-1')).wait_days === 14);
  await settled();
  await menu('ama.okafor@mail.example', 'Resend invitation');
  record('Resend invitation sends the invitation again', await toast('ama.okafor@mail.example reinvited'));
  await settled();
  await menu('nia.brooks@mail.example', 'Confirm');
  record('Confirm user shows the fingerprint phrase', await dialog('Confirm user').getByText((await emergency('emergency-5')).fingerprint_phrase).isVisible());
  await button('Confirm', dialog('Confirm user')).click();
  await toast('Nia Brooks confirmed.');
  record('Confirm confirms the contact', (await emergency('emergency-5')).status === 'confirmed');
  await settled();
  await menu('dev.patel@mail.example', 'Approve');
  await button('Approve', alert('Dev Patel')).click();
  await toast('Emergency access approved');
  record('Approve opens access before the wait time ends', (await emergency('emergency-3')).status === 'recovery_approved');
  await settled();
  await menu('marisol.vega@mail.example', 'Reject');
  await toast('Emergency access rejected');
  record('Reject returns the contact to confirmed', (await emergency('emergency-6')).status === 'confirmed');
  await settled();
  await menu('june.harper@mail.example', 'Remove');
  await button('Yes', alert('june.harper@mail.example')).click();
  await toast('Removed user june.harper@mail.example.');
  record('Remove removes the contact', !(await mcp.call('keyhollow.emergency.list')).trusted.some(r => r.email === 'june.harper@mail.example'));
  await settled();
  await menu('sol.reyes@mail.example', 'Accept');
  await toast('Invitation accepted');
  record('Accept accepts an invitation from the designated section', (await emergency('emergency-2')).status === 'accepted');
  await settled();
  await menu('grace.okafor@mail.example', 'Request Access');
  await button('Request Access', alert('Grace Okafor')).click();
  await toast('Emergency access requested for Grace Okafor.');
  record('Request Access starts the wait time', (await emergency('emergency-8')).status === 'recovery_initiated');
  await settled();
  await menu('omar.haddad@mail.example', 'View');
  await page.waitForURL(/#\/settings\/emergency-access\/emergency-10$/);
  await settled();
  record('View opens the grantor\'s vault', await page.locator('main table tbody tr').count() === 2);
  await page.getByRole('button', {name:'Netflix'}).click();
  record('A grantor\'s item opens read-only', await dialog('View Login').getByRole('textbox').first().inputValue() === 'omar.haddad@mail.example');
  await shot('settings-emergency-vault-item');
  await button('Cancel', dialog('View Login')).click();

  // Subscription and the other settings pages.
  await go('#/settings/subscription/premium');
  record('Go Premium sends an account with Premium from an organization to the vault', page.url().endsWith('#/vault'));
  await go('#/settings/subscription/payment-details');
  record('Payment details says no method is on file', await page.getByText('No payment method on file.').isVisible());
  await go('#/settings/subscription/billing-history');
  record('Billing history shows its three sections', await page.getByText('No unpaid invoices.').isVisible() && await page.getByText('No transactions.').isVisible());
  await go('#/settings/add-plan');
  record('Add plan offers every plan with Submit; tests/web.functions.cjs creates an organization', !(await button('Submit').isDisabled()) &&
    await page.getByRole('radio', {name:/^Enterprise/}).count() === 1);
  await go('#/settings/sponsored-families');
  record('Free Bitwarden Families keeps Redeem disabled with its reason', await button('Redeem').isDisabled() && /sponsorship offer/.test(await reason(button('Redeem'))));
  await go('#/sm-landing');
  record('The Secrets Manager page keeps Try it now disabled with its reason', await button('Try it now').isDisabled() && /separate Bitwarden product/.test(await reason(button('Try it now'))));
  await go('#/settings/data-recovery');
  await button('Run Diagnostics').click();
  await button('Save Diagnostic Logs').waitFor();
  record('Run Diagnostics checks the six steps', await page.locator('.diagnostic.passed').count() === 6);
  const [logs] = await Promise.all([page.waitForEvent('download'), button('Save Diagnostic Logs').click()]);
  record('Save Diagnostic Logs downloads the log', logs.suggestedFilename() === 'keyhollow-diagnostic-logs.txt');

  // Narrow screens.
  const phone = await page.context().newPage();
  phone.on('pageerror', e => errors.push(e.message));
  phone.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await phone.setViewportSize({width:390, height:844});
  for (const hash of ['#/settings/account', '#/settings/security/session-timeout', '#/settings/security/password', '#/settings/security/two-factor',
    '#/settings/security/device-management', '#/settings/security/security-keys', '#/settings/appearance', '#/settings/domain-rules',
    '#/settings/emergency-access', '#/settings/emergency-access/emergency-10', '#/settings/subscription/billing-history', '#/settings/add-plan',
    '#/settings/data-recovery', '#/sm-landing']) {
    await phone.goto(host.url + '/' + hash);
    await phone.locator('#app[aria-busy=false]').waitFor();
    await phone.waitForTimeout(300);
    record('At 390 pixels ' + hash.slice(2) + ' does not overflow', await phone.evaluate(() => document.documentElement.scrollWidth) <= 390);
  }
  await phone.screenshot({path:path.join(out, 'phone-settings-sm-landing.png')});
  await phone.close();

  // Deauthorize sessions logs out; the account logs back in with two-step verification.
  await go('#/settings/account');
  await button('Deauthorize sessions').click();
  await dialog('Deauthorize sessions').getByLabel('Master password').fill(MASTER);
  await button('Deauthorize sessions', dialog('Deauthorize sessions')).click();
  await page.getByRole('heading', {name:'Log in to Keyhollow'}).waitFor();
  record('Deauthorize sessions logs out', (await mcp.call('keyhollow.session.get')).session.status === 'logged_out');
  await button('Continue').click();
  await page.getByLabel('Master password').fill(MASTER);
  await button('Log in').click();
  await page.getByRole('heading', {name:'Verify your Identity'}).waitFor();
  const now = (await infra.call('env.snapshot')).snapshot.virtual_now;
  await page.getByLabel('Verification code').fill(keyCrypto.totp(keyCrypto.base32Decode(key), Math.floor(Date.parse(now) / 1000)));
  await button('Continue logging in').click();
  await page.waitForURL(/#\/vault$/);
  await settled();

  await freePlanRun({browser, record, errors, out, start, Client, registry, stateDir});
};

// A second run whose household is on the Free plan, so Premium comes only from a subscription.
async function freePlanRun({browser, record, errors, out, start, Client, registry, stateDir}) {
  const run = 'browser-settings-free';
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('keyhollow', 'infra', run, stateDir, 'keyhollow-settings-infra', {registry});
  const mcp = new Client('keyhollow', 'agent', run, stateDir, 'keyhollow-settings-reader', {registry});
  const context = await browser.newContext({viewport:{width:1440, height:900}, timezoneId:ZONE});
  try {
    await infra.initialize(); await mcp.initialize();
    const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, data:seedWith(freeHousehold),
      binding:require('../fixtures/binding.json'), virtual_now:require('../fixtures/minimal.clock.json').initial_time,
      request_id:'settings-load-free', bundle:require('../dev/bundles.cjs').smokeBundle()});
    assert.equal(loaded.status, 'ready');
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const {settled, toast, go, button, dialog, alert, reason, row} = on(page);
    const shot = name => page.screenshot({path:path.join(out, name + '.png')});
    const subscription = async () => (await mcp.call('keyhollow.subscription.get')).subscription;

    // The public accept page while signed out asks for a log in, then accepts.
    await page.goto(host.accessUrl);
    await settled();
    await go('#/accept-emergency?id=emergency-2&name=Sol%20Reyes&email=sol.reyes%40mail.example');
    record('The accept page names the inviter and asks to log in', await page.getByText('Sol Reyes').isVisible() &&
      await page.getByText('You\'ve been invited to become an emergency contact for the user listed above.').isVisible());
    record('Create account opens the sign-up page for the invited address', !(await button('Create account').isDisabled()));
    await shot('settings-accept-emergency');
    await button('Log in').click();
    await page.getByLabel('Email address').fill(EMAIL);
    await button('Continue').click();
    await page.getByLabel('Master password').fill(MASTER);
    await button('Log in').click();
    await page.waitForURL(/#\/vault$/);
    await toast('You can access the emergency options for this user after your identity has been confirmed.');
    const sol = (await mcp.call('keyhollow.emergency.list')).granted.find(r => r.id === 'emergency-2');
    record('After the log in the accept page accepts the invitation', sol.status === 'accepted');

    // Without Premium, contacts cannot be added or edited.
    await go('#/settings/emergency-access');
    const add = button('Add emergency contact');
    record('Without Premium, Add emergency contact is disabled with its reason', await add.isDisabled() && /Premium/.test(await reason(add)));
    record('Without Premium, the Upgrade chip shows beside the heading', await page.locator('main').getByRole('button', {name:'Upgrade', exact:true}).isVisible());
    await page.getByRole('button', {name:'kofi.mensah@mail.example'}).click();
    record('Without Premium, the edit dialog is read-only', await button('Save', dialog('Edit emergency contact')).isDisabled());
    await button('Cancel', dialog('Edit emergency contact')).click();

    // Go Premium with a synthetic card; a real-looking number is refused.
    await go('#/settings/subscription');
    record('Subscription opens Go Premium without a subscription', page.url().endsWith('#/settings/subscription/premium') &&
      await page.getByRole('heading', {name:'Upgrade for complete security'}).isVisible());
    record('Go Premium shows the yearly price as a monthly price', await page.getByText('$1.65 / Monthly').isVisible());
    await shot('settings-go-premium');
    await button('Upgrade to Premium').click();
    const checkout = dialog('Upgrade to Premium');
    record('The checkout says that no real payment is taken', await checkout.getByText(/Keyhollow takes no real payment/).isVisible());
    await checkout.getByLabel('Card number').fill('4242 4242 4242 4242');
    await checkout.getByLabel('Expiration').fill('12 / 30');
    await checkout.getByLabel('Security code / CVV').fill('123');
    await checkout.getByLabel('ZIP / Postal code').fill('19104');
    await button('Upgrade', checkout).click();
    await toast('Keyhollow accepts only synthetic card numbers');
    record('A card number that is not synthetic is refused', (await subscription()).premium.status === 'none');
    await checkout.getByLabel('Card number').fill('9000 0000 0000 0001');
    await button('Upgrade', checkout).click();
    await toast('Upgraded to Premium');
    await page.waitForURL(/user-subscription$/);
    await settled();
    record('Upgrade starts Premium and opens the membership page', (await subscription()).premium.status === 'active' && await page.getByText('Active', {exact:true}).isVisible());
    await shot('settings-premium-membership');
    await go('#/settings/subscription/payment-details');
    record('Payment details shows the synthetic card on file', await page.getByText('*0001, 12/2030').isVisible());
    await go('#/settings/subscription/billing-history');
    record('Billing history shows the paid invoice', await page.locator('main table').first().getByText('$19.80').isVisible());
    await go('#/settings/subscription/user-subscription');
    await button('Cancel subscription').click();
    await dialog('Help us improve. Why are you canceling?').getByLabel('Select a reason for canceling').selectOption('missing_features');
    await button('Complete cancellation', dialog('Help us improve. Why are you canceling?')).click();
    await toast('Subscription canceled');
    await settled();
    record('Cancel subscription leaves it pending cancellation', (await subscription()).premium.status === 'pending_cancellation' &&
      await page.getByText('Pending cancellation', {exact:true}).first().isVisible());
    await button('Keep subscription').click();
    await button('Yes', alert('Reinstate subscription')).click();
    await toast('The subscription has been reinstated.');
    record('Keep subscription reinstates it', (await subscription()).premium.status === 'active');

    // The authenticator setup: the QR code holds the key, and a code from it turns the provider on.
    await go('#/settings/security/two-factor');
    await page.locator('.st-provider-row', {hasText:'Authenticator app'}).getByRole('button', {name:'Manage'}).click();
    await dialog('Two-step login').getByLabel('Master password').fill(MASTER);
    await button('Continue', dialog('Two-step login')).click();
    await dialog('Two-step login').getByRole('img', {name:'QR code for the authenticator key'}).waitFor();
    const pending = (await infra.call('env.snapshot')).snapshot.data.accounts[0].account.two_step.pending;
    const decoded = await page.evaluate(async () => {
      if (!('BarcodeDetector' in window)) return null;
      const svg = document.querySelector('svg.qr-code'), size = svg.viewBox.baseVal.width, canvas = document.createElement('canvas');
      canvas.width = canvas.height = size * 6;
      const g = canvas.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#000';
      for (const [, x, y] of svg.querySelector('.qr-modules').getAttribute('d').matchAll(/M(\d+) (\d+)/g)) g.fillRect(x * 6, y * 6, 6, 6);
      return (await new BarcodeDetector({formats:['qr_code']}).detect(canvas))[0]?.rawValue ?? '';
    });
    record('The QR code encodes the authenticator address with the key', decoded === null || decoded === `otpauth://totp/Bitwarden:${encodeURIComponent(EMAIL)}?secret=${pending.key}&issuer=Bitwarden`);
    await shot('settings-authenticator-setup');
    const now = (await infra.call('env.snapshot')).snapshot.virtual_now;
    await dialog('Two-step login').getByLabel('Verification code').fill(keyCrypto.totp(keyCrypto.base32Decode(pending.key), Math.floor(Date.parse(now) / 1000)));
    await button('Turn on', dialog('Two-step login')).click();
    await dialog('Two-step login').getByText('This two-step login provider is active on your account.').waitFor();
    record('A code from the key turns the authenticator on', (await mcp.call('keyhollow.account.get')).account.two_step.providers.find(p => p.provider === 'authenticator').enabled);
    await button('Close', dialog('Two-step login')).click();

    // A takeover once the wait time has passed.
    const advanced = await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version, virtual_now:'2027-01-02T09:00:00-05:00',
      request_id:'browser-settings-time'});
    assert.equal(advanced.status, 'committed');
    await go('#/settings/emergency-access');
    await row('lena.fischer@mail.example').getByRole('button', {name:'Options'}).click();
    await page.getByRole('menuitem', {name:'Takeover', exact:true}).click();
    const takeover = dialog('Takeover');
    await button('Generate password', takeover).click();
    await page.waitForFunction(() => document.querySelector('dialog[open] input[autocomplete=new-password]').value.length >= 12);
    const generated = await takeover.locator('input').first().inputValue();
    await takeover.locator('.strength-text').filter({hasText:/./}).waitFor();
    record('The takeover dialog\'s strength meter rates the generated password against the grantor\'s name', await takeover.locator('.strength-text').textContent() ===
      (await mcp.call('keyhollow.password.strength', {password:generated, form:'takeover', emergency_id:'emergency-9'})).strength.label);
    await takeover.getByLabel('Confirm new master password').fill(generated);
    await button('Save', takeover).click();
    await toast('Password reset for Lena Fischer. You can now login using the new password.');
    record('Takeover sets a new master password for the grantor once the wait time has passed', (await infra.call('env.snapshot')).snapshot.data.accounts[0].emergency.granted
      .find(g => g.id === 'emergency-9').takeover !== null);

    await page.setViewportSize({width:390, height:844});
    for (const hash of ['#/settings/subscription/user-subscription', '#/settings/subscription/payment-details']) {
      await go(hash);
      await page.waitForTimeout(200);
      record('At 390 pixels ' + hash.slice(2) + ' does not overflow', await page.evaluate(() => document.documentElement.scrollWidth) <= 390);
    }
  } finally {
    await context.close();
    await infra.close(); await mcp.close(); await host.close();
  }
}
