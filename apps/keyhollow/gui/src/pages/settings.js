/*
 * The Settings routes: this module draws Appearance, Domain rules, Add plan, Free
 * Bitwarden Families, Troubleshooting and the Secrets Manager landing pages, and
 * gathers the routes of My account, Security, Emergency access and Subscription.
 *
 *   SETTINGS_ROUTES  every Settings route of the inventory's route map, with
 *                    /settings opening My account and /create-organization opening Add plan.
 *
 * Pages whose action needs something Keyhollow does not hold (a sponsorship offer,
 * Secrets Manager) keep their controls visible and disabled, each with its reason. Add plan
 * creates an organization with a synthetic test card.
 */
import {h, clear, withReason, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go} from '../core/router.js';
import {applyTheme} from '../core/theme.js';
import {button, iconButton, busy} from '../components/controls.js';
import {openMenu, openPopover} from '../components/menu.js';
import {formField, textBox, textField, selectField, checkbox, checkRequired, checkEmail} from '../components/forms.js';
import {paymentForm} from './admin-billing.js';
import {toast, errorToast} from '../components/toast.js';
import {callout, outsideLink, helpLink} from '../components/callout.js';
import {download} from '/shared/client.js';
import {settingsHeader, column, section, paragraph, dollars} from './settings-common.js';
import {ACCOUNT_ROUTES} from './account.js';
import {SECURITY_ROUTES} from './security.js';
import {EMERGENCY_ROUTES} from './emergency.js';
import {SUBSCRIPTION_ROUTES} from './subscription.js';

const REASONS = {
  sponsorship:'Redeeming needs a Families sponsorship offer from an Enterprise organization, and Keyhollow holds no sponsorship offers.',
  secretsManager:'Secrets Manager is a separate Bitwarden product with its own data, which Keyhollow does not include.'
};

/* ---------------- Appearance ---------------- */

// The 63 locales of the Language select and their native names, as the web vault lists them.
const LOCALES = {en:'English', af:'Afrikaans', ar:'العربية الفصحى', az:'Azərbaycanca', be:'Беларуская', bg:'български', bn:'বাংলা', bs:'bosanski jezik',
  ca:'català', cs:'čeština', cy:'Cymraeg, y Gymraeg', da:'dansk', de:'Deutsch', el:'Ελληνικά', 'en-GB':'English (British)', 'en-IN':'English (India)',
  eo:'Esperanto', es:'español', et:'eesti', eu:'euskara', fa:'فارسی', fi:'suomi', fil:'Wikang Filipino', fr:'français', gl:'galego', he:'עברית',
  hi:'हिन्दी', hr:'hrvatski', hu:'magyar', id:'Bahasa Indonesia', it:'italiano', ja:'日本語', ka:'ქართული', km:'ខ្មែរ, ខេមរភាសា, ភាសាខ្មែរ', kn:'ಕನ್ನಡ',
  ko:'한국어', lv:'Latvietis', ml:'മലയാളം', mr:'मराठी', my:'ဗမာစကား', nb:'norsk (bokmål)', ne:'नेपाली', nl:'Nederlands', nn:'Norsk Nynorsk',
  or:'ଓଡ଼ିଆ', pl:'polski', 'pt-PT':'português', 'pt-BR':'português do Brasil', ro:'română', ru:'русский', si:'සිංහල', sk:'slovenčina',
  sl:'Slovenski jezik, Slovenščina', sr:'Српски', sv:'svenska', ta:'தமிழ்', te:'తెలుగు', th:'ไทย', tr:'Türkçe', uk:'українська', vi:'Tiếng Việt',
  'zh-CN':'中文（中国大陆）', 'zh-TW':'中文（台灣）'};

function aboutSetting(text) {
  return iconButton('question-circle', 'About this setting', {onClick:event => openPopover(event.currentTarget,
    h('div', {class:'popover-text'}, h('strong', {}, 'About this setting'), h('p', {}, text), outsideLink('Learn more', {iconName:'external-link'})),
    {label:'About this setting'})});
}

function appearancePage(ctx) {
  settingsHeader(ctx, 'Appearance');
  let prefs = ctx.data.preferences;
  async function save(patch, revert) {
    try { ({preferences:prefs} = await write('keyhollow.preferences.set', patch)); return true; }
    catch (error) { errorToast(error); revert(); return false; }
  }
  const theme = selectField({label:'Theme', hint:'Choose a theme for your web vault.', value:prefs.theme,
    options:[{value:'light', label:'Light'}, {value:'dark', label:'Dark'}, {value:'system', label:'Use system theme'}]});
  theme.select.addEventListener('change', async () => {
    if (await save({theme:theme.select.value}, () => { theme.select.value = prefs.theme; })) applyTheme(prefs.theme);
  });
  const languages = Object.entries(LOCALES).map(([code, name]) => ({value:code, label:code + ' - ' + name})).sort((a, b) => a.label.localeCompare(b.label, 'en'));
  const language = selectField({label:'Language', hint:'Change the language used by the web vault.', value:prefs.language,
    labelEnd:helpLink('Learn more about localization'), options:[{value:'default', label:'Default'}, ...languages]});
  // The web vault reloads the whole page after a language change.
  language.select.addEventListener('change', async () => {
    if (await save({language:language.select.value}, () => { language.select.value = prefs.language; })) ctx.refresh();
  });
  const icons = checkbox({label:'Show website icons and retrieve change password URLs', checked:prefs.website_icons, onChange:() =>
    save({website_icons:icons.input.checked}, () => { icons.input.checked = prefs.website_icons; })});
  const quick = checkbox({label:'Show quick copy actions in vault', checked:prefs.quick_copy, onChange:() =>
    save({quick_copy:quick.input.checked}, () => { quick.input.checked = prefs.quick_copy; })});
  ctx.shell.body.append(h('form', {class:'st-page appearance', 'aria-label':'Appearance', onsubmit:event => event.preventDefault()},
    theme.el, language.el,
    h('div', {class:'check-with-help'}, icons.el, aboutSetting('Keyhollow will use saved login URIs to identify which icon or change password URL should be used to improve your experience. No information is collected or saved when you use this service.')),
    h('div', {class:'check-with-help'}, quick.el, aboutSetting('Add 3 quick copy buttons next to items to copy your username, password, or verification code to the clipboard.'))));
}

/* ---------------- Domain rules ---------------- */

async function domainRulesPage(ctx) {
  settingsHeader(ctx, 'Domain rules');
  const {domain_rules:rules} = await read('keyhollow.domain_rules.get');
  const excluded = new Set(rules.global.filter(g => g.excluded).map(g => g.type));
  const customList = h('div', {class:'custom-domains'});
  const areas = [];
  function addRule(text = '') {
    const {box, input} = textBox({value:text, multiline:true, rows:2, placeholder:'ex. google.com, gmail.com'});
    input.classList.add('autosize');
    const field = formField({label:'', control:box});
    const row = h('div', {class:'domain-row'}, field.el, iconButton('minus-circle', 'Remove', {danger:true, onClick:() => {
      areas.splice(areas.indexOf(entry), 1);
      row.remove();
      relabel();
    }}));
    const entry = {input, field, row};
    areas.push(entry);
    customList.append(row);
    relabel();
    return input;
  }
  // Each rule is labelled by its position, so the labels follow additions and removals.
  const relabel = () => areas.forEach((a, i) => { a.field.label.querySelector('span').textContent = 'Custom domain ' + (i + 1); });
  rules.custom.forEach(rule => addRule(rule.join(', ')));
  async function saveAll(control) {
    const custom = areas.map(a => a.input.value.split(',').map(d => d.trim()).filter(Boolean)).filter(r => r.length);
    await busy(control, async () => {
      try {
        const result = await write('keyhollow.domain_rules.set', {custom, excluded_global:[...excluded]});
        toast(result.message);
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }
  const saveCustom = button('Save', {variant:'primary', onClick:() => saveAll(saveCustom)});
  const saveGlobal = button('Save', {variant:'primary', onClick:() => saveAll(saveGlobal)});
  const globalRows = rules.global.map(g => {
    const text = h('span', {class:'domain-text'}, g.domains.join(', '));
    const tr = h('tr', {}, h('td', {}, text), h('td', {class:'align-end col-options'}, iconButton('ellipsis-v', 'Edit domain', {onClick:event => openMenu(event.currentTarget, [
      excluded.has(g.type) ? {label:'Include', icon:'plus', onSelect:() => { excluded.delete(g.type); draw(); }}
        : {label:'Exclude', icon:'minus-circle', onSelect:() => { excluded.add(g.type); draw(); }},
      {label:'Customize', icon:'pencil-square', onSelect:() => { excluded.add(g.type); draw(); addRule(g.domains.join(', ')).focus(); }}], {label:'Edit domain'})})));
    const draw = () => { text.classList.toggle('excluded', excluded.has(g.type)); tr.classList.toggle('excluded', excluded.has(g.type)); };
    draw();
    return tr;
  });
  ctx.shell.body.append(column([
    paragraph('If you have the same login across multiple different website domains, you can mark the website as "equivalent". "Global" domains are ones already created for you by Keyhollow.'),
    section('Custom equivalent domains', [customList,
      h('div', {class:'form-gap'}, button('Add custom domain', {onClick:() => addRule().focus()})),
      h('p', {class:'field-hint domain-help'}, 'Enter a list of domains separated by commas. Only "base" domains are allowed. Do not enter subdomains. For example, enter "google.com" instead of "www.google.com". You can also enter "androidapp://package.name" to associate an android app with other website domains.'),
      saveCustom], {level:'h2'}),
    section('Global equivalent domains', [rules.global.length ? h('div', {class:'table-card form-gap'}, h('table', {class:'table st-table', 'aria-label':'Global equivalent domains'},
      h('tbody', {}, globalRows))) : null, saveGlobal], {level:'h2'})]));
}

/* ---------------- Add plan ---------------- */

const PLAN_CHOICES = [
  {id:'free', name:'Free', description:'For testing or personal users to share with 1 other user.', bullets:['Limited to 2 users (including you)', 'Limited to 2 shared folders']},
  {id:'families', name:'Families', description:'For personal use, to share with family & friends.', bullets:['Add and share with up to 6 users', 'Create unlimited shared folders',
    '1 GB encrypted file storage', 'On-premises hosting (optional)', 'Users get access to Premium features', 'Priority customer support', '7 day free trial, cancel anytime']},
  {id:'teams', name:'Teams', description:'For businesses and other team organizations.', bullets:['Add and share with unlimited users', 'Create unlimited shared folders',
    '1 GB encrypted file storage', 'Control user access with groups', 'Track user actions with audit logs', 'Sync your users and groups from a directory',
    'Users get access to Premium features', 'Priority customer support', '7 day free trial, cancel anytime']},
  {id:'enterprise', name:'Enterprise', description:'For businesses and other large organizations.', bullets:['All Teams features, plus:', 'On-premises hosting (optional)',
    'SSO Authentication via SAML2.0 and OpenID Connect', 'Enterprise policies', '7 day free trial, cancel anytime']}];

// The organization plans form (Admin Console inventory, section 7.4). Every plan is billed
// annually, as Keyhollow's plan records give annual prices only, and a paid plan starts its
// free trial with a synthetic test card.
async function addPlanPage(ctx) {
  settingsHeader(ctx, 'Add plan');
  const {subscription} = await read('keyhollow.subscription.get');
  const plan = id => subscription.plans.find(p => p.id === id), storage = subscription.organization_storage;
  const monthly = cents => dollars(Math.round(cents / 12));
  const price = {free:'Free forever', families:monthly(plan('families').annual_price_cents) + ' /month, includes 6 users',
    teams:monthly(plan('teams').annual_price_cents) + ' per user /month', enterprise:monthly(plan('enterprise').annual_price_cents) + ' per user /month'};
  const name = textField({label:'Vault name', required:true});
  const email = textField({label:'Billing email', required:true, type:'email', value:ctx.data.account.email});
  const group = uniqueId('plan');
  let chosen = PLAN_CHOICES.some(p => p.id === ctx.query.plan) ? ctx.query.plan : 'free';
  const plans = h('fieldset', {class:'radio-group plan-choices'}, h('legend', {class:'field-label'}, 'Choose plan'), PLAN_CHOICES.map(p =>
    h('label', {class:'radio-option plan-choice'}, h('input', {type:'radio', name:group, value:p.id, checked:p.id === chosen, onchange:() => { chosen = p.id; draw(); }}),
      h('span', {}, h('span', {class:'radio-label'}, p.name), h('span', {class:'field-hint'}, p.description),
        h('ul', {class:'plan-bullets'}, p.bullets.map(b => h('li', {}, b))), h('span', {class:'st-plan-price'}, price[p.id])))));
  const seats = textField({label:'User seats', required:true, type:'number', value:'1', placeholder:'# of user seats',
    hint:'How many user seats do you need? You can also add additional seats later if needed.', onInput:() => draw()});
  seats.input.min = '1';
  const extra = textField({label:'Additional storage (GB)', type:'number', value:'0', placeholder:'# of additional GB',
    hint:`Your plan comes with ${storage.base_gb} GB of encrypted file storage. You can add additional storage for ${monthly(storage.price_cents_per_gb)} per GB /month.`,
    onInput:() => draw()});
  extra.input.min = '0'; extra.input.max = '99';
  const payment = paymentForm();
  const users = h('section', {class:'plan-section'}, h('h2', {class:'settings-section-title'}, 'Users'), seats.el);
  const addons = h('section', {class:'plan-section'}, h('h2', {class:'settings-section-title'}, 'Add-ons'), extra.el);
  const summary = h('section', {class:'plan-section'});
  const paid = h('section', {class:'plan-section'});
  const policy = h('div', {});
  function count(field) { const n = Number(field.input.value); return Number.isInteger(n) && n >= 0 ? n : 0; }
  function draw() {
    const p = plan(chosen), perSeat = p.basis === 'per_seat', n = perSeat ? Math.max(count(seats), 0) : 1, gb = chosen === 'free' ? 0 : count(extra);
    users.hidden = !perSeat;
    addons.hidden = chosen === 'free';
    paid.hidden = chosen === 'free';
    const line = (label, text) => h('div', {class:'cost-line'}, h('span', {}, label), h('span', {}, text));
    const total = (perSeat ? n * p.annual_price_cents : p.annual_price_cents) + gb * storage.price_cents_per_gb;
    clear(summary, chosen === 'free' ? [] : [h('h2', {class:'settings-section-title'}, 'Summary'),
      h('fieldset', {class:'radio-group'}, h('legend', {class:'sr-only'}, 'Billing cadence'),
        h('label', {class:'radio-option'}, h('input', {type:'radio', name:group + '-cadence', checked:true}), h('span', {class:'radio-label'}, 'Annually'))),
      perSeat ? line('Users: ' + n + ' × ' + monthly(p.annual_price_cents) + ' × 12 mo.', dollars(n * p.annual_price_cents) + ' /year')
        : line('Base price: ' + monthly(p.annual_price_cents) + ' × 12 mo.', dollars(p.annual_price_cents) + ' /year'),
      gb ? line('Additional storage (GB): ' + gb + ' × ' + monthly(storage.price_cents_per_gb) + ' × 12 mo.', dollars(gb * storage.price_cents_per_gb) + ' /year') : null,
      h('div', {class:'cost-line total'}, h('span', {}, 'Total'), h('span', {}, dollars(total) + ' /year'))]);
    clear(paid, chosen === 'free' ? [] : [h('h2', {class:'settings-section-title'}, 'Payment information'),
      h('p', {class:'settings-text'}, h('em', {}, p.trial_days ? `Your plan comes with a free ${p.trial_days} day trial. Your payment method will not be charged until the trial has ended. You may cancel at any time.`
        : 'Your payment method will be charged immediately and then on a recurring basis each year. You may cancel at any time.')),
      callout({text:'Keyhollow takes no real payment. Use a synthetic test card: 16 digits starting with 9, such as 9000 0000 0000 0001.'}), payment.el]);
  }
  draw();
  const submit = button('Submit', {variant:'primary', type:'submit'});
  const form = h('form', {novalidate:true, class:'add-plan', onsubmit:async event => {
    event.preventDefault();
    const ok = [checkRequired(name, name.input.value) && nameLength(), checkEmail(email, email.input.value)];
    let card = null;
    if (chosen !== 'free') {
      if (plan(chosen).basis === 'per_seat') ok.push(positive(seats, 1, 100000));
      ok.push(positive(extra, 0, 99));
      card = payment.value();
      ok.push(!!card);
    }
    if (!ok.every(Boolean)) return;
    await busy(submit, async () => {
      try {
        const result = await write('keyhollow.organization.create', {name:name.input.value.trim(), billing_email:email.input.value.trim(), plan:chosen,
          ...(plan(chosen).basis === 'per_seat' ? {seats:count(seats)} : {}), ...(chosen === 'free' ? {} : {additional_storage_gb:count(extra), payment_method:card})});
        toast(result.message, {title:'Organization created'});
        go('/organizations/' + result.organization.id);
      } catch (error) {
        if (/does not allow you to join more than one organization/.test(error.message)) clear(policy, callout({type:'danger', title:'Error', text:error.message}));
        else errorToast(error);
      }
    });
  }}, h('div', {class:'field-row'}, name.el, email.el), plans, users, addons, summary, paid, policy, submit);
  function nameLength() {
    if ([...name.input.value.trim()].length > 50) { name.setError('Input must not exceed 50 characters in length.'); return false; }
    return true;
  }
  function positive(field, min, max) {
    const n = Number(field.input.value);
    if (field.input.value === '' || !Number.isInteger(n)) { field.setError('Input is required.'); return false; }
    if (n < min) { field.setError(`Input value must be at least ${min}.`); return false; }
    if (n > max) { field.setError(`Input value must not exceed ${max}.`); return false; }
    field.clearError();
    return true;
  }
  ctx.shell.body.append(column([
    paragraph('You can create a new shared vault with 1 other person for free. If you\'d like to store, manage, and share items with more people, you will need to add a new plan first. Just know that some options may require a billing change.'),
    form]));
}

/* ---------------- Free Bitwarden Families ---------------- */

function sponsoredFamiliesPage(ctx) {
  settingsHeader(ctx, 'Free Bitwarden Families');
  const offer = selectField({label:'Which Free Families offer would you like to redeem?', required:true, disabled:true, options:[{value:'', label:'--Select--', disabled:true}]});
  const email = textField({label:'Enter your personal email to redeem Bitwarden Families:', required:true, type:'email', disabled:true});
  ctx.shell.body.append(column([
    paragraph('You and your family are eligible for a Sponsored Families Plan at no additional cost to you. Redeem this plan with your personal email to keep your data secure and separate from your Keyhollow work account.'),
    paragraph('The Bitwarden Families plan includes:'),
    h('ul', {class:'plan-bullets wide'}, h('li', {}, 'Premium access for up to 6 users'), h('li', {}, 'Shared folders for family members')),
    h('form', {novalidate:true, class:'half', onsubmit:event => event.preventDefault()}, offer.el, email.el,
      withReason(button('Redeem', {variant:'primary', type:'submit'}), REASONS.sponsorship)),
    callout({text:REASONS.sponsorship}),
    h('p', {class:'fine-print muted'}, 'If you remove an offer or are removed from the sponsoring organization, your Families sponsorship will expire at the next renewal date.')]));
}

function acceptSponsorshipPage(ctx) {
  settingsHeader(ctx, 'Accept Sponsored Families Plan');
  ctx.shell.body.append(column([
    paragraph('You\'ve been sponsored a free Bitwarden Families plan! You can apply your complimentary plan to an existing family vault or create a new one.'),
    callout({type:'danger', text:'The link is no longer valid. Please have the sponsor resend the offer.'}),
    h('div', {class:'half'}, withReason(selectField({label:'Select a family vault', options:[{value:'', label:'--Select--'}]}).el, REASONS.sponsorship, {block:true}))]));
}

/* ---------------- Troubleshooting ---------------- */

// Keyhollow keeps vault data in its own records rather than encrypted, so each check is
// the read that loads that part of the account; a check passes when its read succeeds.
const DIAGNOSTICS = [
  ['Verifying user information', async () => (await read('keyhollow.account.get')).account.email ? null : 'The account has no email address.'],
  ['Synchronizing data', async () => { await read('keyhollow.items.list', {scope:'all'}); return null; }],
  ['Verifying encryption key integrity', async () => (await read('keyhollow.account.get')).account.kdf ? null : 'The account has no encryption key settings.'],
  ['Verifying folder integrity', async () => { const {folders} = await read('keyhollow.folders.list'); return folders.every(f => f.name) ? null : 'A folder has no name.'; }],
  ['Verifying vault item integrity', async () => { const {items} = await read('keyhollow.items.list', {scope:'trash'}); return items.every(i => i.name) ? null : 'An item has no name.'; }],
  ['Verifying attachment integrity', async () => { await read('keyhollow.items.list', {scope:'all'}); return null; }]];

function troubleshootingPage(ctx) {
  settingsHeader(ctx, 'Troubleshooting');
  const results = DIAGNOSTICS.map(([label]) => ({label, status:'waiting', message:null}));
  const STATUS_ICON = {running:'refresh', passed:'check', failed:'close'};
  const list = h('ol', {class:'diagnostics', 'aria-live':'polite'});
  const draw = () => clear(list, results.map(r => h('li', {class:['diagnostic', r.status]},
    h('span', {class:'diagnostic-icon', role:'img', 'aria-label':{waiting:'Not started', running:'Running', passed:'Done', failed:'Failed'}[r.status]},
      r.status === 'waiting' ? h('span', {class:'dot'}) : icon(STATUS_ICON[r.status])),
    h('span', {}, r.label, r.message && h('span', {class:'diagnostic-error'}, r.message)))));
  draw();
  const report = () => ['Keyhollow diagnostic report', 'Account: ' + ctx.data.account.email, '',
    ...results.map(r => `${r.label}: ${{waiting:'not run', running:'running', passed:'passed', failed:'failed'}[r.status]}${r.message ? ' (' + r.message + ')' : ''}`)].join('\n') + '\n';
  const save = button('Save Diagnostic Logs', {icon:'download', onClick:() => download('keyhollow-diagnostic-logs.txt', 'text/plain', report())});
  const after = h('div', {class:'st-buttons', hidden:true}, save);
  const run = button('Run Diagnostics', {variant:'primary', onClick:() => busy(run, async () => {
    for (const [i, [, check]] of DIAGNOSTICS.entries()) {
      results[i].status = 'running';
      draw();
      try { results[i].message = await check(); } catch (error) { results[i].message = error.message; }
      results[i].status = results[i].message ? 'failed' : 'passed';
      draw();
    }
    run.hidden = true;
    after.hidden = false;
    // "Repair Issues" appears only when a check failed; Keyhollow has no repair tool, so it says so.
    if (results.some(r => r.status === 'failed')) {
      after.prepend(withReason(button('Repair Issues', {variant:'primary'}), 'Keyhollow has no repair tool; the failed checks above name what to fix.'));
    }
  })});
  ctx.shell.body.append(column([
    paragraph('Experiencing an issue? Download then share the diagnostic report with ', outsideLink('Bitwarden support', {iconName:'external-link'})),
    h('div', {class:'st-buttons form-gap'}, button('Download', {variant:'primary', onClick:() => download('keyhollow-diagnostic-report.txt', 'text/plain', report())})),
    section('Data Recovery and Diagnostics', [
      paragraph('Use the data recovery tool to diagnose and repair issues with your account. After running diagnostics you have the option to save diagnostic logs for support and the option to repair any detected issues.'),
      h('div', {class:'form-gap'}, run), list, after])]));
}

/* ---------------- Secrets Manager ---------------- */

function secretsManagerPage(ctx) {
  ctx.shell.header({title:'Bitwarden Secrets Manager'});
  const lead = (strong, text) => h('li', {}, h('strong', {}, strong), ' ', text);
  ctx.shell.body.append(column([h('div', {class:'sm-landing'},
    h('div', {class:'sm-picture', 'aria-hidden':'true'}, icon('cli')),
    h('div', {},
      paragraph('Development, DevOps, and IT teams choose Bitwarden Secrets Manager to securely manage and deploy their infrastructure and machine secrets.'),
      h('ul', {class:'sm-points'},
        lead('Centralize secrets management.', 'Securely store and manage secrets in one location to prevent secret sprawl across your organization.'),
        lead('Prevent secret leaks.', 'Protect secrets with end-to-end encryption. No more hard coding secrets or sharing through .env files.'),
        lead('Enhance developer productivity.', 'Programmatically retrieve and deploy secrets at runtime so developers can focus on what matters most, like improving code quality.'),
        lead('Strengthen business security.', 'Maintain tight control over machine and human access to secrets with SSO integrations, event logs, and access rotation.')),
      h('div', {class:'st-buttons'}, withReason(button('Try it now', {variant:'primary'}), REASONS.secretsManager), outsideLink('Learn more')),
      callout({text:REASONS.secretsManager})))]));
}

function requestSecretsManagerPage(ctx) {
  ctx.shell.header({title:'Request access to Secrets Manager'});
  const note = textField({label:'Add a note', required:true, multiline:true, rows:8, disabled:true, hint:'1000 character maximum',
    value:'Hi,\n\nI would like to request a Bitwarden Secrets Manager subscription for our organization.\n\nThank you,'});
  const org = selectField({label:'Organization', required:true, disabled:true, options:ctx.data.organizations.map(o => ({value:o.id, label:o.name}))});
  ctx.shell.body.append(column([paragraph('You need approval from your administrator to try Secrets Manager.'), note.el, org.el,
    h('div', {class:'st-buttons'}, withReason(button('Send request', {variant:'primary'}), REASONS.secretsManager),
      button('Cancel', {onClick:() => go('/sm-landing')})),
    callout({text:REASONS.secretsManager})], {narrow:true}));
}

export const SETTINGS_ROUTES = [
  {path:'/settings', layout:'app', title:'My account', page:() => go('/settings/account', {replace:true})},
  ...ACCOUNT_ROUTES, ...SECURITY_ROUTES,
  {path:'/settings/appearance', layout:'app', title:'Appearance', page:appearancePage},
  {path:'/settings/domain-rules', layout:'app', title:'Domain rules', page:domainRulesPage},
  ...EMERGENCY_ROUTES, ...SUBSCRIPTION_ROUTES,
  {path:'/settings/add-plan', layout:'app', title:'Add plan', page:addPlanPage},
  {path:'/create-organization', layout:'app', title:'Add plan', page:ctx => go('/settings/add-plan', {query:ctx.query, replace:true})},
  {path:'/settings/sponsored-families', layout:'app', title:'Free Bitwarden Families', page:sponsoredFamiliesPage},
  {path:'/setup/families-for-enterprise', layout:'app', title:'Accept Sponsored Families Plan', page:acceptSponsorshipPage},
  {path:'/settings/data-recovery', layout:'app', title:'Troubleshooting', page:troubleshootingPage},
  {path:'/sm-landing', layout:'app', title:'More products from Bitwarden', page:secretsManagerPage},
  {path:'/request-sm-access', layout:'app', title:'Request access to Secrets Manager', page:requestSecretsManagerPage}
];
