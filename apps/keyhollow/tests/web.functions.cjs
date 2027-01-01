'use strict';
// The functions that used to stay disabled, in Chromium, called from tests/web.browser.cjs.
// It starts its own Host on a fresh run of the smoke fixture and uses, through the pages:
// Create account from the log in page with the emailed link, the weak and exposed password
// questions and Expired link, each page with its picture; Log out and log in as the
// fixture's other account; the invitation email's Join organization page with Create
// account and the admin's Confirm;
// pinning shared folders; Add plan; the Families trial and the account's payment method;
// adding and removing storage, the cancellation survey and Keep subscription; Purge vault and
// Delete organization; the organization's API key and billing address; and the entry points
// that cannot work here, which say so when clicked.
// Each change is read back through Infra's snapshot, Back closes the dialogs these flows
// open, and the new pages at 390 pixels must not overflow.
const path = require('node:path');
const keyCrypto = require('../src/core/crypto.cjs');
const {MASTER, DEV_MASTER} = require('./support.cjs');

const EMAIL = 'rina.okafor@mail.example', DEV = 'dev.patel@mail.example', DEV_KEY = 'JBSWY3DPEHPK3PXPKH4ZTEGBDEJWQYHA';
const NEW = 'nia.brooks@mail.example', NEW_PASSWORD = 'kh-test-Harbor-Lamp-2027';
const CARD = {number:'9000 0000 0000 0001', expiry:'04 / 29', code:'123', postal:'19146'};

module.exports = async function functionChecks({browser, record, errors, out, start, Client, registry, stateDir}) {
  const run = 'browser-functions';
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('keyhollow', 'infra', run, stateDir, 'keyhollow-browser-functions', {registry});
  const context = await browser.newContext({viewport:{width:1280, height:900}, timezoneId:'America/New_York'});
  try {
    await infra.initialize();
    record('The functions run loads the smoke fixture', (await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version,
      request_id:'functions-load-smoke', ...require('../dev/bundles.cjs').smokeSeed()})).status === 'ready');
    const state = async () => (await infra.call('env.snapshot')).snapshot.data;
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
    const shot = name => page.screenshot({path:path.join(out, 'functions-' + name + '.png')});
    const logOut = async () => {
      await page.getByRole('button', {name:/^Account menu/}).click();
      await page.getByRole('menuitem', {name:'Log out'}).click();
      await page.getByRole('heading', {name:'Log in to Keyhollow'}).waitFor();
    };
    const logIn = async (email, password, totp) => {
      await go('#/login');
      await page.getByLabel('Email address').fill(email);
      await button('Continue').click();
      await page.getByLabel('Master password').fill(password);
      await button('Log in').click();
      if (totp) {
        await page.getByRole('heading', {name:'Verify your Identity'}).waitFor();
        const now = (await infra.call('env.snapshot')).snapshot.virtual_now;
        await page.getByLabel('Verification code').fill(keyCrypto.totpCode(totp, now).code);
        await button('Continue logging in').click();
      }
      await page.waitForURL(/#\/vault/);
      await settled();
    };
    const fillCard = async scope => {
      await scope.getByLabel('Card number').fill(CARD.number);
      await scope.getByLabel('Expiration').fill(CARD.expiry);
      await scope.getByLabel('Security code / CVV').fill(CARD.code);
      await scope.getByLabel('ZIP / Postal code').fill(CARD.postal);
    };
    // A control that cannot work here opens a dialog that says so and closes with OK.
    const saysNotHere = async (control, feature) => {
      await control.click();
      const box = page.getByRole('alertdialog', {name:feature + ' is not available in Keyhollow'});
      await box.waitFor();
      const ok = await box.isVisible();
      await button('OK', box).click();
      return ok;
    };
    // Back closes whatever is open over the page, as on every other page (gui/src/core/router.js);
    // Forward then returns to the page the check started on.
    const closedByBack = async () => {
      await page.goBack();
      await settled();
      const closed = await page.locator('dialog[open]').count() === 0;
      await page.goForward();
      await settled();
      return closed;
    };
    // The picture above a signed-out page's title, once it has loaded, as tests/web.browser.cjs checks it.
    const drawn = async file => {
      await page.waitForFunction(() => document.querySelector('.anon-hero img.anon-picture')?.complete);
      return String(await page.locator('.anon-hero img.anon-picture').evaluate(i => [new URL(i.src).pathname, i.naturalWidth > 0])) === '/public/drawings/' + file + ',true';
    };

    // The log in page: passkey and single sign-on say why, and Create account opens the sign-up page.
    await page.goto(host.accessUrl);
    await settled();
    record('Log in with passkey can be clicked and says it is not available here', await saysNotHere(button('Log in with passkey'), 'Log in with passkey'));
    record('Use single sign-on can be clicked and says it is not available here', await saysNotHere(button('Use single sign-on'), 'Single sign-on'));
    const rowReason = text => page.locator('.not-here-reason', {hasText:text}).first().isVisible();
    record('Their reasons are written in their rows', await rowReason('needs a hardware or platform authenticator') && await rowReason('needs an outside identity provider'));
    await page.getByRole('link', {name:'Create account'}).click();
    await page.getByRole('heading', {name:'Create account'}).waitFor();
    record('Create account shows a person above its title', await drawn('user.svg'));
    await page.getByLabel('Email address').fill('not-an-email');
    await button('Continue').click();
    record('Create account refuses an invalid address in words', await page.getByText('Input is not an email address.').isVisible());
    await page.getByLabel('Email address').fill(NEW);
    await page.getByLabel('Name').fill('Nia Brooks');
    await button('Continue').click();
    await page.getByRole('heading', {name:'Check your email'}).waitFor();
    record('Check your email shows an envelope', await drawn('email-code.svg'));
    await shot('check-email');
    const sent = (await state()).notices.at(-1);
    record('Continue emails a verification link to the person at the browser', sent.type === 'signup_verification' && sent.to === NEW && sent.person_id === 'person-rina');
    const link = /#(\/finish-signup\?\S+?)(?=\.?\s|\.?$)/.exec(sent.text)[1];
    await go('#/finish-signup?email=' + encodeURIComponent(NEW) + '&token=' + '0'.repeat(32));
    await page.getByLabel(/^Master password\*?$/).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm master password').fill(NEW_PASSWORD);
    await button('Create account').click();
    await page.getByRole('heading', {name:'Expired link'}).waitFor();
    record('A link with a wrong token opens Expired link', await button('Restart registration').isVisible());
    record('Expired link shows the envelope the link came in', await drawn('email-code.svg'));
    await go('#' + link);
    await page.getByRole('heading', {name:'Set a strong password'}).waitFor();
    record('Set a strong password shows a padlock', await drawn('padlock.svg'));
    await page.getByLabel(/^Master password\*?$/).fill('short-one');
    await button('Create account').click();
    record('The master password needs 12 characters', await page.getByText('Master password must be at least 12 characters long.').isVisible());
    // The household's exposure records count this password as exposed three times.
    await page.getByLabel(/^Master password\*?$/).fill('kh-meadow-ZR6JT3WK8B-glow');
    await page.getByLabel('Confirm master password').fill('kh-meadow-ZR6JT3WK8B-glow');
    await button('Create account').click();
    // One question, worded as the web vault words it: exposed only, then weak only.
    const exposed = page.getByRole('alertdialog', {name:'Exposed Master Password', exact:true});
    await exposed.waitFor();
    record('An exposed password asks once, in the web vault\'s words', await exposed.getByText(
      'Password found in a data breach. Use a unique password to protect your account. Are you sure you want to use an exposed password?').isVisible());
    await button('No', exposed).click();
    await page.getByLabel(/^Master password\*?$/).fill('niabrooks2027');
    await page.getByLabel('Confirm master password').fill('niabrooks2027');
    await button('Create account').click();
    const weak = page.getByRole('alertdialog', {name:'Weak master password', exact:true});
    await weak.waitFor();
    record('A weak password that is not exposed asks only about its strength', await weak.getByText(
      'Weak password identified. Use a strong password to protect your account. Are you sure you want to use a weak password?').isVisible() &&
      await page.getByRole('alertdialog').count() === 1);
    await button('No', weak).click();
    await page.getByLabel(/^Master password\*?$/).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm master password').fill('kh-test-Harbor-Lamp-2028');
    await button('Create account').click();
    record('The confirmation must match', await page.getByText('Master password confirmation does not match.').isVisible());
    await page.getByLabel('Confirm master password').fill(NEW_PASSWORD);
    await page.getByLabel('Master password hint (optional)').fill('Harbor lamp');
    await shot('set-password');
    await button('Create account').click();
    await page.waitForURL(/#\/vault$/);
    await settled();
    await toast('Your new account has been created!');
    let data = await state();
    const nia = data.accounts.at(-1);
    record('The new account is created, signed in and lands in its empty vault', nia.account.email === NEW && nia.account.name === 'Nia Brooks' &&
      data.session.account_id === nia.account_id && data.session.status === 'unlocked' && await page.getByText('No items in My vault').isVisible());

    // The new account starts a Families trial from Go Premium and gives its own payment method.
    await go('#/settings/subscription/premium');
    await button('Start free Families trial').click();
    await dialog('Start free Families trial').waitFor();
    record('Back closes Start free Families trial', await closedByBack());
    await button('Start free Families trial').click();
    const trial = dialog('Start free Families trial');
    await trial.waitFor();
    await trial.getByLabel('Vault name').fill('Brooks Family');
    await fillCard(trial);
    await shot('families-trial');
    await button('Upgrade', trial).click();
    await toast('Your new organization is ready to go!');
    data = await state();
    const families = data.organizations.find(o => o.name === 'Brooks Family');
    record('Start free Families trial creates a Families organization in its trial, with no charge yet', families?.plan === 'families' &&
      families.subscription.status === 'trialing' && families.billing.invoices.length === 0 && families.members[0].account_id === nia.account_id);
    await go('#/settings/subscription/payment-details');
    await button('Add payment method').click();
    const method = dialog('Change payment method');
    await method.waitFor();
    await fillCard(method);
    await button('Save', method).click();
    await toast('Your payment method has been updated.');
    // The page draws itself again after the save; the account menu is opened only after that.
    await settled();
    data = await state();
    record('Payment details saves the account\'s own test card, last four digits only',
      data.accounts.at(-1).account.billing.payment_method.last4 === '0001' && !JSON.stringify(data).includes('9000000000000001'));

    // Log out and log in as the fixture's other account, then as Rina.
    await logOut();
    await logIn(DEV, DEV_MASTER, DEV_KEY);
    record('Log in as another account of the seed shows its own vault', await page.getByRole('button', {name:/^Account menu for Dev Patel/}).isVisible() &&
      (await state()).session.account_id === 'keyhollow-dev');
    await go('#/folders');
    record('The other account sees its own folders', await page.getByRole('link', {name:'Commute'}).isVisible());
    await logOut();
    await logIn(EMAIL, MASTER);

    // Pin a shared folder: the menu, the side navigation's Pinned section and the Pinned chip.
    await go('#/vault/organization-1/shared-folders');
    await button('Options for Streaming').click();
    await page.getByRole('menuitem', {name:'Pin to sidebar'}).click();
    await toast('Pinned to sidebar');
    await settled();
    const nav = page.getByRole('navigation', {name:'Side navigation'});
    record('A pinned shared folder shows under Pinned in the side navigation', await nav.getByRole('group', {name:'Pinned'}).getByRole('link', {name:'Streaming'}).isVisible());
    record('The pin is kept in the account\'s own state', JSON.stringify((await state()).accounts[0].pinned_shared_folders) === '["collection-2"]');
    await button('Pinned').click();
    await settled();
    record('The Pinned chip lists only pinned shared folders', await page.locator('main table tbody tr').count() === 1);
    await shot('pinned');
    await nav.getByRole('button', {name:'Options for Streaming'}).click();
    await page.getByRole('menuitem', {name:'Unpin from sidebar'}).click();
    await toast('Unpinned from sidebar');
    await settled();
    record('Unpin from sidebar removes it', (await state()).accounts[0].pinned_shared_folders.length === 0);

    // Add plan: a Teams organization with two seats and one more GB, in its free trial.
    await go('#/settings/add-plan');
    await page.getByRole('radio', {name:/^Teams/}).check();
    await page.getByLabel('Vault name').fill('Okafor Clinic');
    await page.getByLabel('User seats').fill('2');
    await page.getByLabel('Additional storage (GB)').fill('1');
    record('The summary shows the plan\'s yearly price', await page.getByText('$100.00 /year').isVisible());
    await fillCard(page);
    await shot('add-plan');
    await button('Submit').click();
    await toast('Your new organization is ready to go!');
    data = await state();
    const clinic = data.organizations.find(o => o.name === 'Okafor Clinic');
    record('Add plan creates the organization with its owner, seats, storage and trial', clinic.plan === 'teams' && clinic.seats === 2 &&
      clinic.subscription.storage_gb === 6 && clinic.subscription.status === 'trialing' && clinic.collections[0].name === 'Default collection');

    // Invite a new address to Okafor Family; the email's Join organization page creates the account.
    await go('#/organizations/organization-1/members');
    await button('Invite member').click();
    const invite = dialog('Invite members');
    await invite.waitFor();
    await invite.getByLabel('Email').fill('kwesi.mensah@mail.example');
    await button('Invite', invite).click();
    await toast('User(s) invited');
    const invitation = (await state()).notices.filter(n => n.type === 'organization_invitation').at(-1);
    record('The invitation email reaches nobody in the run, since no account holds the address', invitation.person_id === null);
    const join = /#(\/accept-organization\?\S+?)(?=\.?\s|\.?$)/.exec(invitation.text)[1];
    await logOut();
    await go('#' + join);
    await page.getByRole('heading', {name:'Join organization'}).waitFor();
    record('Join organization names the organization and offers Log in and Create account', await page.getByText('Okafor Family').isVisible() &&
      await button('Log in').isVisible());
    record('Join organization shows a person, as the emergency access invitation does', await drawn('user.svg'));
    await shot('join');
    await button('Create account').click();
    await page.getByRole('heading', {name:'Set a strong password'}).waitFor();
    await page.getByLabel(/^Master password\*?$/).fill('kh-test-Ferry-Lantern-2027');
    await page.getByLabel('Confirm master password').fill('kh-test-Ferry-Lantern-2027');
    await button('Create account').click();
    await page.waitForURL(/#\/vault$/);
    await toast('Your new account has been created!');
    data = await state();
    const kwesi = data.organizations[0].members.find(m => m.email === 'kwesi.mensah@mail.example');
    record('Creating the account from the invitation accepts it, with no verification email', kwesi.status === 'accepted' && kwesi.account_id === data.accounts.at(-1).account_id &&
      !data.notices.some(n => n.type === 'signup_verification' && n.to === 'kwesi.mensah@mail.example'));
    await logOut();
    await logIn(EMAIL, MASTER);
    await go('#/organizations/organization-1/members');
    const row = page.locator('main table tbody tr', {hasText:'kwesi.mensah@mail.example'});
    await row.getByRole('button', {name:/^Options for/}).click();
    await page.getByRole('menuitem', {name:'Confirm'}).click();
    await button('Confirm', dialog('Confirm user')).click();
    await toast('confirmed.');
    record('The admin confirms the new member', (await state()).organizations[0].members.find(m => m.email === 'kwesi.mensah@mail.example').status === 'confirmed');

    // Billing of the office: add and remove storage with a simulated payment, cancel with the survey, keep the subscription.
    await go('#/organizations/organization-2/billing/subscription');
    await button('Add storage').click();
    await dialog('Add storage').waitFor();
    record('Back closes Add storage in the Admin Console', await closedByBack());
    await button('Add storage').click();
    const add = dialog('Add storage');
    await add.waitFor();
    await add.getByLabel('GB of storage to add').fill('2');
    record('Add storage shows the yearly cost', await add.getByText('2 GB × $4.00 per GB = $8.00 / year').isVisible());
    await button('Submit', add).click();
    await toast('Adjusted 2 GB of storage.');
    await settled();
    data = await state();
    const office = () => data.organizations.find(o => o.id === 'organization-2');
    record('Added storage is charged for the rest of the billing year', office().subscription.storage_gb === 7 &&
      office().billing.invoices.at(-1).description === 'Additional storage, prorated charge' && office().billing.transactions.at(-1).method === 'Visa, *9264');
    await button('Remove storage').click();
    const remove = dialog('Remove storage');
    await remove.waitFor();
    await remove.getByLabel('GB of storage to remove').fill('1');
    await button('Submit', remove).click();
    await toast('Adjusted -1 GB of storage.');
    await settled();
    data = await state();
    record('Removed storage is credited', office().subscription.storage_gb === 6 && office().billing.credit_cents > 0);
    await button('Cancel subscription').click();
    const survey = dialog('Help us improve. Why are you canceling?');
    await survey.waitFor();
    record('Complete cancellation waits for a reason', await button('Complete cancellation', survey).isDisabled());
    await survey.getByRole('radio', {name:'Not enough usage by our team'}).check();
    await survey.getByLabel('Additional details').fill('We moved the office to another tool.');
    await shot('cancel-survey');
    await button('Complete cancellation', survey).click();
    await toast('Subscription canceled');
    await settled();
    record('The subscription is pending cancellation', await page.getByText('Pending cancellation').first().isVisible() &&
      (await state()).organizations.find(o => o.id === 'organization-2').subscription.cancel_reason === 'unused');
    await button('Keep subscription').click();
    await button('Keep and reactivate', page.getByRole('alertdialog', {name:'Keep subscription'})).click();
    await toast('Subscription is now active');
    await settled();
    record('Keep subscription undoes the cancellation', (await state()).organizations.find(o => o.id === 'organization-2').subscription.canceled_at === null);

    // The danger zone of Okafor Clinic: Purge vault, then Delete organization after the master password.
    const clinicBase = '#/organizations/' + clinic.id;
    await go(clinicBase + '/settings/account');
    await button('Delete organization').click();
    await dialog('Delete organization').waitFor();
    record('Back closes Delete organization', await closedByBack());
    await button('Purge vault').click();
    const purge = dialog('Purge vault');
    await purge.waitFor();
    await purge.getByLabel('Master password').fill(MASTER);
    await button('Purge vault', purge).click();
    await toast('Vault purged.');
    record('Purge vault records "Purged" in the event log', (await state()).organizations.find(o => o.id === clinic.id).events.at(-1).type === 1601);
    await go(clinicBase + '/settings/account');
    await button('Delete organization').click();
    const remover = dialog('Delete organization');
    await remover.waitFor();
    await remover.getByLabel('Master password').fill('not-the-password');
    await button('Delete organization', remover).click();
    record('A wrong master password is refused', await toast('Invalid master password'));
    await remover.getByLabel('Master password').fill(MASTER);
    await shot('delete-organization');
    await button('Delete organization', remover).click();
    await toast('The organization and all associated data has been deleted.');
    await page.waitForURL(/#\/vault$/);
    record('Delete organization removes it and returns to the vault', !(await state()).organizations.some(o => o.id === clinic.id));

    // Entry points that cannot work here: Duo, YubiKey and passkeys in Security, Duo, SSO and SCIM in the Admin Console.
    await go('#/settings/security/two-factor');
    record('Two-step login\'s Passkey, YubiKey and Duo rows show their reasons', await rowReason('A YubiKey needs a physical security key'));
    const providers = page.locator('.st-provider-row', {hasText:'Duo'});
    record('Duo\'s Manage can be clicked and says it is not available here', await saysNotHere(button('Manage', providers), 'Duo'));
    await button('Manage', providers).click();
    await page.getByRole('alertdialog', {name:'Duo is not available in Keyhollow'}).waitFor();
    record('Back closes the message that a function is not available', await closedByBack());
    await go('#/settings/security/password');
    record('Log in with passkey\'s Turn on says it is not available here', await saysNotHere(button('Turn on'), 'Log in with passkey'));
    await go('#/organizations/organization-2/settings/sso');
    record('Single sign-on\'s Save says it is not available here', await saysNotHere(button('Save'), 'Single sign-on'));
    await go('#/organizations/organization-2/settings/scim');
    const scim = page.getByRole('switch', {name:'SCIM provisioning'});
    record('The SCIM switch says it is not available here and stays off', await saysNotHere(scim, 'SCIM provisioning') && !(await scim.isChecked()));
    await go('#/organizations/organization-2/settings/two-factor');
    record('The organization\'s Duo says it is not available here', await saysNotHere(button('Manage'), 'Duo (Organization)'));
    await go('#/organizations/organization-2/settings/domain-verification');
    record('Add domain says it is not available here', await saysNotHere(button('Add domain'), 'Claiming a domain'));
    // Outside help pages, payment processors and the account menu's outside links say so when clicked.
    await go('#/organizations/organization-2/settings/account');
    record('A help link says the page it opens is not available here', await saysNotHere(button('Learn more about shared folders'), 'The page this link opens'));
    await page.getByRole('button', {name:/^Account menu/}).click();
    await page.getByRole('menuitem', {name:'Get help'}).click();
    const help = page.getByRole('alertdialog', {name:'Bitwarden\'s help centre is not available in Keyhollow'});
    await help.waitFor();
    await button('OK', help).click();
    record('Get help in the account menu says the help centre is not available here', await help.count() === 0);
    await page.getByRole('button', {name:/^Account menu/}).click();
    record('Get the apps in the account menu says the download page is not available here',
      await saysNotHere(page.getByRole('menuitem', {name:'Get the apps'}), 'The download page for the Bitwarden apps'));

    // Functions that need nothing outside the App: the organization's API key and its billing address.
    const apiKey = async action => {
      await button(action).click();
      const box = dialog('API Key');
      await box.getByLabel('Master password').fill(MASTER);
      await button(action, box).click();
      await box.getByText('OAuth 2.0 Client Credentials').waitFor();
      const secret = (await box.locator('.api-line', {hasText:'client_secret:'}).locator('code').textContent()).trim();
      const shown = await box.getByText('organization.organization-2').isVisible() && await box.getByText('api.organization').isVisible();
      await button('Close', box).click();
      return {secret, shown};
    };
    const viewed = await apiKey('View API key');
    record('View API key shows the organization\'s client credentials after the master password', viewed.shown && /^[A-Za-z0-9]{30}$/.test(viewed.secret));
    const rotated = await apiKey('Rotate API key');
    const studio = async () => (await state()).organizations.find(o => o.id === 'organization-2');
    record('Rotate API key replaces the secret, and the App keeps the new one', rotated.secret !== viewed.secret && (await studio()).api_key.client_secret === rotated.secret);
    await go('#/organizations/organization-2/billing/payment-details');
    await button('Add billing address').click();
    const address = dialog('Add billing address');
    await button('Save', address).click();
    record('The billing address needs its postal code', await address.getByText(/required/i).first().isVisible());
    await address.getByLabel('Zip / Postal code').fill('19146');
    await address.getByLabel('Address 1').fill('1500 Example Street');
    await address.getByLabel('City / Town').fill('Philadelphia');
    await button('Save', address).click();
    await toast('Your billing address has been updated.');
    await settled();
    record('Add billing address saves the address and the page shows it', (await studio()).billing.address.postal_code === '19146' &&
      await page.getByText('1500 Example Street').isVisible() && await button('Edit billing address').isVisible());
    record('Add credit says it is not available here', await saysNotHere(button('Add credit'), 'Adding credit'));

    // At 768 pixels, beside the navigation, each two-step login provider keeps room for its text,
    // with the reason of a provider that cannot work here under the text rather than beside it.
    await page.setViewportSize({width:768, height:900});
    await go('#/settings/security/two-factor');
    const textWidths = await page.locator('main .st-provider-text').evaluateAll(list => list.map(t => t.getBoundingClientRect().width));
    record('At 768 pixels every two-step login provider keeps room for its text', textWidths.length === 5 && Math.min(...textWidths) >= 150);
    // At 768 pixels Bitwarden keeps the navigation open and scrolls the item table sideways inside its card,
    // so the page itself never scrolls sideways; Keyhollow does the same on every vault page.
    for (const [name, hash] of [['All items', '#/vault'], ['My vault', '#/vault/my-vault'], ['an organization vault', '#/vault/organization-2'],
      ['Archive', '#/vault/archive'], ['Trash', '#/vault/trash'], ['the Admin Console\'s shared folders', '#/organizations/organization-2/vault']]) {
      await go(hash);
      const layout = await page.evaluate(() => {
        const scroll = document.querySelector('main .table-scroll'), nav = document.querySelector('.sidenav').getBoundingClientRect();
        return {page:document.documentElement.scrollWidth - document.documentElement.clientWidth, nav:Math.round(nav.width), navLeft:Math.round(nav.left),
          inside:!!scroll && scroll.getBoundingClientRect().right <= window.innerWidth};
      });
      record('At 768 pixels ' + name + ' keeps the navigation open and does not scroll sideways', layout.page === 0 && layout.nav === 296 && layout.navLeft === 0 && layout.inside);
    }
    // Bitwarden keeps its navigation open while the main column keeps its 24rem minimum beside the
    // 18.5rem navigation, that is from 680 pixels, so Keyhollow's phone layout starts below 680.
    // Between 680 and 767 the navigation stays open, and neither the page nor the main column
    // scrolls sideways: tab bars and the item table scroll inside themselves.
    const sideways = () => page.evaluate(() => {
      const main = document.querySelector('main'), nav = document.querySelector('.sidenav').getBoundingClientRect();
      return {page:document.documentElement.scrollWidth - document.documentElement.clientWidth, main:main.scrollWidth - main.clientWidth,
        nav:Math.round(nav.width), navLeft:Math.round(nav.left), bar:getComputedStyle(document.querySelector('.mobile-bar')).display};
    });
    for (const width of [680, 700, 720, 740, 767]) {
      await page.setViewportSize({width, height:900});
      for (const [name, hash] of [['All items', '#/vault'], ['Security, Two-step login', '#/settings/security/two-factor'],
        ['Integrations', '#/organizations/organization-2/integrations/single-sign-on']]) {
        await go(hash);
        const l = await sideways();
        record('At ' + width + ' pixels ' + name + ' keeps the navigation open and nothing scrolls sideways',
          l.page === 0 && l.main === 0 && l.nav === 296 && l.navLeft === 0 && l.bar === 'none');
      }
    }
    await page.setViewportSize({width:680, height:900});
    await go('#/settings/security/two-factor');
    const narrowText = await page.locator('main .st-provider-text').evaluateAll(list => list.map(t => t.getBoundingClientRect().width));
    record('At 680 pixels every two-step login provider keeps room for its text', narrowText.length === 5 && Math.min(...narrowText) >= 150);
    await page.setViewportSize({width:679, height:900});
    await go('#/vault');
    const phone = await sideways();
    record('At 679 pixels the phone layout takes over: the top bar shows and the navigation leaves the page', phone.bar === 'flex' && phone.page === 0 &&
      await page.locator('.sidenav').evaluate(n => n.getBoundingClientRect().right <= 0 || getComputedStyle(n).visibility === 'hidden'));
    // The new pages at 390 pixels.
    for (const [name, hash] of [['add-plan', '#/settings/add-plan'], ['billing', '#/organizations/organization-2/billing/subscription'],
      ['organization-info', '#/organizations/organization-2/settings/account'], ['two-step', '#/settings/security/two-factor']]) {
      await page.setViewportSize({width:390, height:844});
      await go(hash);
      record('At 390 pixels ' + name + ' does not overflow', await page.evaluate(() => document.documentElement.scrollWidth) <= 390);
    }
    await page.setViewportSize({width:1280, height:900});
    await logOut();
    await page.setViewportSize({width:390, height:844});
    for (const [name, hash] of [['signup', '#/signup'], ['expired', '#/signup-link-expired'], ['join', '#' + join]]) {
      await go(hash);
      record('At 390 pixels the ' + name + ' page does not overflow', await page.evaluate(() => document.documentElement.scrollWidth) <= 390);
    }
  } catch (error) {
    // The context closes below, so its page is kept here for the report.
    for (const [i, p] of context.pages().entries()) await p.screenshot({path:path.join(out, 'functions-failure-' + i + '.png')}).catch(() => {});
    throw error;
  } finally {
    await context.close();
    await infra.close(); await host.close();
  }
};
