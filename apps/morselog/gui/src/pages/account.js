// Your Account, Sync a Device and Referrals. The first two read morselog.account.get; an export is
// morselog.reports.export, saved as a file by the browser.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {errorText} from '../meta.js';
import {field, select, toast} from '../dialog.js';
import {addDays, dateDay, grouped, instant, isDate} from '../format.js';
import {avatar, copyText, listed} from '../dialogs/share.js';
import {openAnswer} from '../dialogs/answer.js';
import {accountEmail} from '../session.js';
import {changeEmail, changePassword} from './auth.js';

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

export async function accountPage(ctx) {
  const a = await read('account.get', {}), email = await accountEmail(), change = (label, name, run) => h('button', {type: 'button', class: 'link-btn', 'aria-label': 'Change your ' + name, onclick: run}, label);
  const node = h('div', {class: 'account-page'}, head('Your Account', 'Who this diary belongs to, what it holds, and how to take your records with you.'),
    h('div', {class: 'account-cols'},
      card('account-card', 'Account', null, h('div', {class: 'account-who'}, avatar(a.display_name), h('strong', {}, a.display_name)),
        facts([['Time zone', a.timezone.replace(/_/g, ' ')], ['Diary since', a.first_date ? dateDay(a.first_date) : 'No food logged yet'], ['Plan', 'Basic, with all that Morselog has from Gold', link('/plans', {class: 'link-btn'}, 'COMPARE')],
          ['E-mail address', email, change('CHANGE', 'e-mail address', () => changeEmail(() => ctx.refresh()))], ['Password', '••••••••', change('CHANGE', 'password', changePassword)], ['App version', a.app_version]]),
        link('/targets', {class: 'btn btn-small'}, 'Edit profile')),
      card('units-card', 'Units', 'How amounts are shown. Stored readings keep the unit they were taken in.',
        facts([['Body weight', {oz: 'Pounds (lb)', st: 'Stone (st)'}[a.units.mass] || 'Kilograms (kg)'], ['Blood glucose and labs', a.units.glucose], ['Water', a.units.water === 'ml' ? 'Milliliters (ml)' : 'Fluid ounces (fl oz)']]),
        link('/more/display', {class: 'btn btn-small'}, 'Change units'))),
    card('data-card', 'Your Records', 'Everything saved in this account. Choose one to see it.', h('ul', {class: 'account-counts'}, HOLDS.map(([id, label, href]) =>
      h('li', {}, link(href, {dataset: {count: id}}, h('strong', {}, grouped(a.counts[id])), h('span', {}, label)))))),
    card('export-card', 'Take a Copy', 'A CSV file that opens in any spreadsheet, for up to a year at a time.', exportForm(a)),
    card('account-privacy', 'Privacy', null, h('ul', {class: 'plain-list'}, h('li', {}, link('/more/sharing', {}, 'Sharing'), ': who can read your diary, and what they see.'), h('li', {}, link('/about/privacy', {}, 'Privacy page'), ': what happens to your records.'),),
      h('div', {class: 'dash-actions'}, h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: () => openAnswer('deleteaccount')}, 'DELETE ACCOUNT'))));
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
      h('p', {class: 'form-note'}, 'Readings a device sent to this diary keep its name, and they are listed above.')));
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
