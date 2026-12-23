// Your Account, Sync a Device, Referrals and Plans. The first two read morselog.account.get; an export is
// morselog.reports.export, saved as a file by the browser.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {errorText} from '../meta.js';
import {field, select, toast} from '../dialog.js';
import {addDays, dateDay, grouped, instant, isDate} from '../format.js';
import {avatar, copyText, listed} from '../dialogs/share.js';

const head = (title, ...lines) => h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, title), lines.map(l => h('p', {class: 'page-desc'}, l))));
const card = (id, title, about, ...body) => h('section', {class: 'card share-card', id}, h('h2', {class: 'card-title card-title-lg'}, title), about ? h('p', {class: 'card-desc'}, about) : null, body);
const facts = rows => h('dl', {class: 'account-facts'}, rows.map(([label, value, more]) => h('div', {}, h('dt', {}, label), h('dd', {}, value, more || null))));

// ---- your account ----
const HOLDS = [['diary_entries', 'Foods logged', '/diary'], ['days_logged', 'Days with food', '/trends/report'], ['day_notes', 'Day notes', '/diary'], ['custom_foods', 'Custom foods', '/foods/custom'],
  ['recipes', 'Recipes', '/foods/recipes'], ['saved_meals', 'Saved meals', '/foods/meals'], ['target_versions', 'Target versions', '/targets'], ['biometric_readings', 'Body readings', '/trends/charts'],
  ['exercise_entries', 'Exercise entries', '/trends/report'], ['water_entries', 'Water entries', '/diary'], ['fasts', 'Fasts', '/more/fasting'], ['shares', 'Shares', '/more/sharing']];
const KINDS = [['diary', 'Foods, one row each'], ['nutrients', 'Nutrient totals, one row a day'], ['biometrics', 'Body readings'], ['exercise', 'Exercise']];

function exportForm(a) {
  const kind = select(KINDS, 'diary', {'aria-label': 'What to export'}), from = h('input', {type: 'date', value: addDays(a.today, -29), max: a.today}), to = h('input', {type: 'date', value: a.today, max: a.today});
  const problem = h('p', {class: 'inline-error', role: 'alert', hidden: true}), go = h('button', {type: 'submit', class: 'btn btn-primary'}, icon('download', 'icon inline-icon light-icon'), 'Download CSV');
  return h('form', {class: 'export-form', oninput: () => { problem.hidden = true; }, onsubmit: async ev => {
    ev.preventDefault();
    problem.hidden = true;
    if (!isDate(from.value) || !isDate(to.value)) { problem.hidden = false; problem.textContent = 'Enter both dates.'; return; }
    go.disabled = true;
    try {
      const file = await read('reports.export', {kind: kind.value, from: from.value, to: to.value}), url = URL.createObjectURL(new Blob([file.text], {type: file.mime_type}));
      h('a', {href: url, download: file.filename}).click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast(file.filename + ' saved, ' + grouped(file.rows) + (file.rows === 1 ? ' row' : ' rows'));
    } catch (e) { problem.hidden = false; problem.dataset.code = e.code; problem.textContent = e.code === 'range_too_large' ? 'Choose a shorter period, at most a year.' : errorText(e); }
    go.disabled = false;
  }}, h('div', {class: 'export-fields'}, field('What to export', kind), field('From', from), field('To', to), go), problem);
}

export async function accountPage() {
  const a = await read('account.get', {});
  const node = h('div', {class: 'account-page'}, head('Your Account', 'Who this diary belongs to, what it holds, and how to take your records with you.'),
    h('div', {class: 'account-cols'},
      card('account-card', 'Account', null, h('div', {class: 'account-who'}, avatar(a.display_name), h('strong', {}, a.display_name)),
        facts([['Time zone', a.timezone.replace(/_/g, ' ')], ['Diary since', a.first_date ? dateDay(a.first_date) : 'No food logged yet'], ['Plan', 'Everything included', link('/plans', {class: 'link-btn'}, 'COMPARE')],
          ['Sign-in', 'By the access link that opened this page. There is no e-mail address or password to keep.'], ['App version', a.app_version]]),
        link('/targets', {class: 'btn btn-small'}, 'Edit profile')),
      card('units-card', 'Units', 'How amounts are shown. Stored readings keep the unit they were taken in.',
        facts([['Body weight', a.units.mass === 'oz' ? 'Pounds (lb)' : 'Kilograms (kg)'], ['Blood glucose and labs', a.units.glucose], ['Water', a.units.water === 'ml' ? 'Milliliters (ml)' : 'Fluid ounces (fl oz)']]),
        link('/more/display', {class: 'btn btn-small'}, 'Change units'))),
    card('data-card', 'Your Records', 'Everything saved in this account. Choose one to see it.', h('ul', {class: 'account-counts'}, HOLDS.map(([id, label, href]) =>
      h('li', {}, link(href, {dataset: {count: id}}, h('strong', {}, grouped(a.counts[id])), h('span', {}, label)))))),
    card('export-card', 'Take a Copy', 'A CSV file that opens in any spreadsheet, for up to a year at a time.', exportForm(a)),
    card('account-privacy', 'Privacy', null, h('ul', {class: 'plain-list'}, h('li', {}, link('/more/sharing', {}, 'Sharing'), ': who can read your diary, and what they see.'), h('li', {}, link('/about/privacy', {}, 'Privacy page'), ': what happens to your records.'),
      h('li', {}, 'Closing the account: this diary exists only in the session you are using. Whoever runs Morselog for you can reset it, and that removes everything added since it started.'))));
  return {title: 'Your account', node};
}

// ---- sync a device ----
const TYPES = [
  ['bio-weight', 'Bathroom scale', 'Weight, body fat, body water', 'weight'], ['bio-blood-pressure', 'Blood pressure cuff', 'Blood pressure and pulse', 'blood_pressure'], ['bio-glucose', 'Glucose meter', 'Blood glucose, with its context', 'glucose'],
  ['device', 'Watch or activity band', 'Exercise, steps, resting heart rate', null], ['people', 'Phone health app', 'Whatever the phone collects from other apps', null]
];
export async function devicesPage() {
  const a = await read('account.get', {});
  const node = h('div', {class: 'devices-page'}, head('Sync a Device', 'Which devices have sent readings to this diary, and what to do for the ones you own.'),
    card('devices-card', 'Devices in This Diary', 'Readings from a device are marked with its name wherever they appear.', a.devices.length
      ? h('ul', {class: 'share-list'}, a.devices.map(d => h('li', {class: 'share-row', dataset: {device: d.label}}, icon('device', 'food-icon-lg'), h('div', {class: 'share-main'}, h('p', {class: 'share-name'}, h('strong', {}, d.label), h('span', {class: 'badge badge-ok'}, grouped(d.readings) + (d.readings === 1 ? ' reading' : ' readings'))),
        h('p', {class: 'share-when'}, listed(d.kinds) + ' · last reading ' + instant(d.last_at))), h('div', {class: 'share-actions'}, link('/trends/charts', {class: 'btn btn-small'}, 'See charts')))))
      : h('p', {class: 'share-none'}, 'No device has sent a reading yet.')),
    card('pair-card', 'Add a Device', 'Morselog cannot pair with a real device: this copy runs offline, with no Bluetooth and no link to a maker’s service. You can enter what the device shows; a few seconds each.',
      h('ul', {class: 'device-types'}, TYPES.map(([pic, name, what, kind]) => h('li', {}, icon(pic, 'food-icon-lg'), h('strong', {}, name), h('span', {class: 'muted'}, what),
        kind ? link('/diary?add=biometric&kind=' + kind, {class: 'btn btn-small', 'aria-label': 'Enter a reading from a ' + name.toLowerCase()}, 'Enter a reading')
          : link(name.startsWith('Watch') ? '/diary?add=exercise' : '/diary?add=biometric', {class: 'btn btn-small', 'aria-label': (name.startsWith('Watch') ? 'Enter exercise from a ' : 'Enter a reading from a ') + name.toLowerCase()}, name.startsWith('Watch') ? 'Enter exercise' : 'Enter a reading')))),
      h('p', {class: 'form-note'}, 'The device readings already in this diary were sent to it by the environment Morselog runs in, the way a linked cuff or scale would send them.')));
  return {title: 'Sync a device', node};
}

// ---- referrals ----
const MESSAGE = 'I keep my food diary in Morselog. It shows vitamins and minerals as well as calories, and I can let my dietitian see just the parts I choose. Want to compare recipes?';
export async function referralsPage() {
  const text = h('textarea', {rows: '4', 'aria-label': 'Message to a friend'});
  text.value = MESSAGE;
  const reset = h('button', {type: 'button', class: 'btn', onclick: () => { text.value = MESSAGE; same(); text.focus(); }}, 'Start over');
  const same = () => { reset.disabled = text.value === MESSAGE; reset.title = reset.disabled ? 'The message is as it started' : ''; };
  text.addEventListener('input', same); same();
  const node = h('div', {class: 'referrals-page'}, head('Referrals', 'Tell someone about Morselog.'),
    card('refer-card', 'A Message for a Friend', 'Change it as you like, then paste it into a message.', text, h('div', {class: 'refer-actions'}, h('button', {type: 'button', class: 'btn btn-primary', onclick: () => copyText(text)}, 'Copy message'),
      reset)),
    card('refer-why', 'No Codes or Rewards', null, h('p', {class: 'box-text'}, 'On a public service this page would give you a personal link and thank you for each person who joins. Nobody can sign up here: Morselog runs as a private copy with one account, and it sells nothing. A link or a reward would lead nowhere, so there is none.'),
      h('p', {class: 'box-text'}, 'To let a dietitian, clinician or coach read your diary, use ', link('/more/sharing', {}, 'Sharing'), '. To give a friend a recipe, use ', link('/more/sharing', {}, 'Share a recipe'), ' on the same page.')));
  return {title: 'Referrals', node};
}

// ---- plans ----
// [feature, in Basic, in Plus, here: the page to open, or the reason it is missing]
const FEATURES = [
  ['Logging', [['Food diary with 94 nutrients', 1, 1, '/diary'], ['Common, branded and restaurant foods', 1, 1, '/foods/search'], ['Your own foods and recipes', 1, 1, '/foods/custom'], ['Exercise, water and body readings', 1, 1, '/diary'],
    ['Recipe import from pasted text', 0, 1, '/foods/recipes'], ['Saved meals and repeating items', 0, 1, '/foods/meals'], ['Fasting timer and history', 0, 1, '/more/fasting'], ['Measures of your own', 0, 1, '/diary?add=biometric'],
    ['Logging from a photo or a barcode', 0, 1, null, 'Not offered: it needs a camera and an online service']]],
  ['Targets', [['Targets for every nutrient, with a history', 1, 1, '/targets'], ['A weight goal with its energy target', 1, 1, '/targets'], ['Different macros on different weekdays', 0, 1, '/more/macros'], ['Foods that fill today’s gaps', 0, 1, '/foods/suggest'], ['Foods ranked by one nutrient', 0, 1, '/foods/finder']]],
  ['Reports', [['Dashboard and a nutrition report', 1, 1, '/dashboard'], ['Charts for any period', 0, 1, '/trends/charts'], ['Printed report and CSV files', 0, 1, '/trends/print']]],
  ['Sharing', [['A dietitian or clinician can read what you choose', 1, 1, '/more/sharing'], ['Recipes to a friend', 0, 1, '/more/sharing'], ['Readings straight from a device', 1, 1, null, 'Not possible offline; readings can be entered by hand']]],
  ['Service', [['No adverts', 0, 1, '/about/morselog'], ['Help topics', 1, 1, '/support']]]
];
export async function plansPage() {
  const yes = label => h('span', {class: 'plan-yes'}, icon('check', 'icon', label));
  const mark = on => on ? yes('Included') : h('span', {class: 'muted', 'aria-label': 'Not included'}, '–');
  const plan = (id, name, about, points, state, cls = '') => h('section', {class: 'card plan-card ' + cls, id}, h('h2', {class: 'card-title card-title-lg'}, name), h('p', {class: 'plan-about'}, about), h('ul', {class: 'plain-list'}, points.map(x => h('li', {}, x))), h('p', {class: 'plan-state'}, state));
  const rows = FEATURES.flatMap(([group, items]) => [h('tr', {class: 'group-row'}, h('th', {colspan: '4'}, group)), ...items.map(([name, basic, plus, href, why]) => h('tr', {}, h('td', {}, name), h('td', {class: 'plan-col'}, mark(basic)), h('td', {class: 'plan-col'}, mark(plus)),
    h('td', {}, href ? [yes('Included'), link(href, {class: 'link-btn', 'aria-label': 'Open: ' + name}, 'OPEN')] : h('span', {class: 'muted'}, why))))]);
  const node = h('div', {class: 'plans-page'}, head('Plans', 'Your account already has all of Morselog. Nothing here is for sale, and the App has no way to take a payment.', 'The plans below only show how a commercial diary might split the same features.'),
    h('div', {class: 'plan-cards'}, plan('plan-basic', 'Basic', 'What a free plan would cover.', ['A complete food diary', 'Targets and one weight goal', 'A dashboard and a report'], 'Included in your account'),
      plan('plan-plus', 'Plus', 'What a paid plan would add.', ['Fasting, recipe import and saved meals', 'Weekday macros and food suggestions', 'Charts, printing and files'], [h('span', {class: 'badge badge-ok'}, 'Your account'), ' at no charge'], 'is-yours'),
      plan('plan-clinic', 'Clinic', 'What a professional would use.', ['A list of clients', 'Notes and targets for each one', 'Staff accounts'], 'Not part of Morselog. A professional sees only what you share.')),
    h('section', {class: 'card share-card'}, h('h2', {class: 'card-title card-title-lg'}, 'Feature by Feature'), h('div', {class: 'table-scroll'}, h('table', {class: 'data-table plan-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Feature'), h('th', {class: 'plan-col'}, 'Basic'), h('th', {class: 'plan-col'}, 'Plus'), h('th', {}, 'Your account'))), h('tbody', {}, rows)))));
  return {title: 'Plans', node};
}
