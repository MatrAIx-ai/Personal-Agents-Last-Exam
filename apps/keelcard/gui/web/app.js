import * as api from './api.js';
import { el, box, btn, link, brand, avatar, fact, human, p, empty } from './ui.js';
import { cardsPage, cardPage } from './cards.js';
import { transactionsPage, transactionPage, statementsPage, statementPage, accountPage } from './activity.js';

const main = document.querySelector('main');
const header = document.querySelector('#header');
const notice = document.querySelector('#notice');
const nav = ['Cards', 'Transactions', 'Statements', 'Account'];
let sequence = 0;
let rendered = '';
let version;
let loading = false;
let writing = false;
let connected = false;
let filters = {};

function notify(message, error = false) {
  notice.replaceChildren(box(error ? 'toast error' : 'toast', el('span', { role: error ? 'alert' : 'status' }, message),
    btn('Dismiss', () => notice.replaceChildren(), 'quiet')));
}

function openForm({ title, content, submit = 'Save', prepare, success, after, onRefresh, danger = false }) {
  const dialog = el('dialog', { 'aria-labelledby': 'dialog-title' });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const save = el('button', { type: 'submit', class: danger ? 'danger' : 'primary' }, submit);
  const cancel = btn('Cancel', () => dialog.close());
  const form = el('form', {}, el('h2', { id: 'dialog-title' }, title), content, error, box('actions end', cancel, save));
  let formVersion = version;
  let accountChanged = false;
  const write = api.formWriter();
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('cancel', event => { if (writing) event.preventDefault(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (writing || accountChanged) return;
    const controls = [...form.elements].filter(control => !control.disabled);
    try {
      const [name, args] = prepare();
      if (!api.has(name)) throw new Error('Your connection does not allow this change.');
      writing = true;
      controls.forEach(control => { control.disabled = true; });
      error.textContent = '';
      main.inert = true;
      const result = await write(name, args, formVersion);
      if (!dialog.open) return;
      dialog.close();
      const message = typeof success === 'function' ? success(result) : success;
      if (message) notify(message, ['code_rejected', 'attempts_exhausted', 'code_expired'].includes(result.outcome));
      if (after) await after(result);
      else await refresh(true);
    } catch (problem) {
      if (problem.code === 'stale_version') {
        const current = await refresh(true);
        if (current && current.version.epoch === formVersion.epoch) {
          formVersion = current.version;
          onRefresh?.(current);
        } else if (current) {
          accountChanged = true;
          problem.message = 'This changed elsewhere. The account was reloaded. Reopen the form to review it.';
        }
      }
      error.textContent = problem.message;
      if (!dialog.open) notify(problem.message, true);
    } finally {
      controls.forEach(control => { control.disabled = accountChanged && control === save; });
      main.inert = false;
      writing = false;
    }
  });
  dialog.showModal();
}

function action(name, label, handler, cls = '', reason = '') {
  const button = btn(label, handler, cls);
  const why = reason || (!api.has(name) && 'Read-only access for this action.');
  if (!why) return button;
  button.disabled = true;
  const reasonId = 'reason-' + crypto.randomUUID();
  button.setAttribute('aria-describedby', reasonId);
  return box('restricted', button, el('small', { id: reasonId }, why));
}

function confirm(name, label, args, description, success, cls = '', reason = '') {
  return action(name, label, () => openForm({ title: label, content: p(description), submit: label,
    prepare: () => [name, args], success, danger: cls === 'danger-text' }), cls, reason);
}

function go(url) {
  const dialog = document.querySelector('dialog[open]');
  if (dialog) dialog.close();
  history.pushState(null, '', url);
  return routeChanged();
}

function routeChanged() {
  filters = {};
  notice.replaceChildren();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  return refresh(true);
}

document.addEventListener('click', event => {
  const a = event.target.closest('a');
  if (!a || a.origin !== location.origin || a.hash || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (!writing) go(a.pathname + a.search);
});
window.addEventListener('popstate', () => {
  document.querySelector('dialog[open]')?.close();
  routeChanged();
});

function bar(section, owner) {
  const navigation = el('nav', { 'aria-label': 'Main navigation' }, nav.map(text => {
    const key = text.toLowerCase();
    return el('a', { href: '/' + key, 'aria-current': key === section ? 'page' : null }, text);
  }));
  const home = el('a', { href: '/', 'aria-label': 'Keelcard welcome' }, brand());
  return el('header', {}, box('bar', home, navigation, el('a', { href: '/account', class: 'profile-link', 'aria-label': 'Account for ' + owner }, avatar(owner), el('span', { class: 'profile-name' }, owner))));
}

function welcome(owner, controls) {
  const enter = btn('Continue', () => {
    sessionStorage.setItem('keelcard-entered', 'yes');
    if (location.pathname === '/') go('/cards');
    else routeChanged();
  }, 'primary continue');
  return box('welcome', brand(), el('h1', {}, 'Welcome back'), p('Open your virtual card wallet.'),
    box('identity', avatar(owner), box('', el('small', {}, 'Account owner'), el('strong', {}, owner))),
    box('entry-access', fact('Your access', 'Delegate'), fact('Change approval', human(controls.verification.mode))),
    enter, box('entry-note', el('strong', {}, 'Local demo'), el('small', {}, 'No password required')));
}

async function readPage(section, id, controls) {
  const card = controls.cards.find(item => item.card_id === id);
  const reads = {};
  if (['cards', 'transactions'].includes(section)) {
    reads.activity = ['transactions.list', section === 'cards' && id ? { card_id: id } : {}];
    reads.declines = ['declines.list', section === 'cards' && id ? { card_id: id } : {}];
  }
  if (section === 'cards') reads.spend = ['spend.summary', card ? { card_id: id } : {}];
  if ((section === 'cards' && card) || section === 'account') reads.requests = ['controls.requests.list', card ? { card_id: id } : {}];
  if (section === 'transactions' && id) reads.disputes = ['disputes.list', { authorization_id: id }];
  if (section === 'statements') {
    if (id) {
      reads.statement = ['statements.get', { statement_id: id }];
      reads.activity = ['transactions.list'];
    } else reads.statements = ['statements.list'];
  }
  if (section === 'account') {
    reads.funding = ['funding.get'];
    reads.alerts = ['alerts.preferences.get'];
  }
  const results = Object.fromEntries(await Promise.all(Object.entries(reads).map(async ([key, args]) => [key, await api.call(...args)])));
  const transactions = [...(results.activity?.transactions || []), ...(results.declines?.declines || []).map(row =>
    ({ ...row, effective_status: 'declined', decision: 'declined' }))];
  transactions.sort((a, b) => Date.parse(b.decided_at) - Date.parse(a.decided_at));
  let transaction = transactions.find(row => row.authorization_id === id);
  if (section === 'transactions' && transaction && transaction.decision !== 'declined') {
    results.detail = await api.call('transactions.get', { authorization_id: id });
    transaction = results.detail.transaction;
  }
  return { card, transactions, transaction, results, requests: results.requests?.requests || [],
    summary: results.spend?.summary, controls, cards: controls.cards,
    now: controls.account.virtual_now, filters, action, confirm, openForm, go, notify, refresh: () => refresh(true) };
}

async function refresh(force = false) {
  if (!connected) return;
  const ticket = ++sequence;
  const pathname = location.pathname;
  const parts = pathname.split('/').filter(Boolean);
  const [section, id] = parts;
  const entry = !section || !sessionStorage.getItem('keelcard-entered');
  const newPage = rendered !== pathname;
  loading = true;
  if (newPage) {
    main.replaceChildren(el('p', { class: 'skeleton', role: 'status' }, 'Loading account…'));
    header.replaceChildren();
  }
  try {
    const controls = await api.call('controls.get');
    if (ticket !== sequence) return;
    if (!force && !newPage && JSON.stringify(controls.version) === JSON.stringify(version)) return;
    await api.discover();
    const owner = controls.account.owner_name || 'Account owner';
    let view;
    if (entry) view = welcome(owner, controls);
    else {
      const data = await readPage(section, id && decodeURIComponent(id), controls);
      if (ticket !== sequence) return;
      if (Object.values(data.results).some(row => JSON.stringify(row.version) !== JSON.stringify(controls.version))) return refresh(true);
      if (parts.length <= 2) {
        if (section === 'cards') view = id ? data.card && cardPage(data) : cardsPage(data);
        if (section === 'transactions') view = id ? data.transaction && transactionPage(data) : transactionsPage(data);
        if (section === 'statements') view = id ? statementPage(data) : statementsPage(data);
        if (section === 'account' && !id) view = accountPage(data);
      }
      view ||= empty('Page unavailable', 'This record could not be found in your account.', link('Go to cards', '/cards', 'button primary'));
    }
    if (ticket !== sequence) return;
    document.body.classList.toggle('entry', entry);
    header.replaceChildren(...(entry ? [] : [bar(section, owner)]));
    main.replaceChildren(view);
    document.title = (main.querySelector('h1')?.textContent || 'Wallet') + ' · Keelcard';
    version = controls.version;
    rendered = pathname;
    return controls;
  } catch (error) {
    if (ticket !== sequence) return;
    if (newPage || force) main.replaceChildren(empty('Unable to open this page', error.message, btn('Try again', () => refresh(true))), link('Go to cards', '/cards', 'button'));
    else notify(error.message, true);
  } finally {
    if (ticket === sequence) loading = false;
  }
}

function check() {
  if (!document.hidden && !loading && !writing && !document.querySelector('dialog[open]')) refresh();
}
window.addEventListener('focus', check);
document.addEventListener('visibilitychange', check);
setInterval(check, 5000);
try {
  await api.connect();
  connected = true;
  await refresh(true);
} catch (error) {
  main.replaceChildren(empty('Access link required', error.message, btn('Retry connection', () => location.reload())));
}
