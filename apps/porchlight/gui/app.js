// Porchlight family portal: session, Agent-tool transport, routing, page shell and dialogs.
// Every value on screen comes from the App's Agent read tools at the moment the page is drawn; every change goes
// through an Agent write tool with the version the page observed and a request ID that a retry reuses.
import {el, cardHead, setZone, setToday, dateLong, dateMonthDay, clock, hours, zoneAbbr, zoneName, phone, avatar, ROLE, readable, stamp, setFileReader, releasePhotos, ownPhoto, portraits, unreadBadge, unreadWords, age, moreMenu, closeMenus, NOTICE_TYPE} from './lib.js';
import schedule from './pages/schedule.js';
import visit from './pages/visit.js';
import timeline from './pages/timeline.js';
import {staffPage, staffProfile} from './pages/staff.js';
import recipient from './pages/recipient.js';
import {requestsPage, requestPage} from './pages/requests.js';
import {requestChangePage, requestVisitPage, updateServicePage} from './pages/request.js';
import profile from './pages/profile.js';
import {messagingDock, openMessage, openMessaging} from './pages/messaging.js';

// The family portal's pages, in the order of the reference family portal's menu (ShiftCare's Timeline, Care
// Recipient Profile, Schedule, Staff, Shift Requests). Each family member sees the pages their access settings
// allow: a member with the calendar only sees the Schedule, and the home page is their first page.
const ACCESS_NOTE = {view_timeline: 'the Timeline', view_staff_profile: 'staff profiles', view_client_profile: 'the care recipient profile',
  requests: 'shift requests'};
const canRequest = a => a.allow_shift_requests || a.allow_editing_shifts;
const NAV = [
  {id: 'timeline', label: 'Timeline', href: '/timeline', icon: 'timeline', allowed: a => a.view_timeline},
  {id: 'recipient', label: 'Care Recipient Profile', href: '/recipient', icon: 'person', allowed: a => a.view_client_profile},
  {id: 'schedule', label: 'Schedule', href: '/schedule', icon: 'calendar', allowed: () => true},
  {id: 'staff', label: 'Staff', href: '/staff', icon: 'team', allowed: a => a.view_staff_profile},
  {id: 'requests', label: 'Shift Requests', href: '/requests', icon: 'requests', allowed: canRequest}
];
const home = ctx => NAV.find(n => n.allowed(ctx.account.account.access));
const ROUTES = [
  // Home is the Timeline when shared, otherwise the Schedule; the side menu marks the page that is drawn.
  {match: /^\/$/, page: ctx => home(ctx).id === 'timeline' ? timeline(ctx) : schedule(ctx), nav: ctx => home(ctx).id === 'timeline' ? 'timeline' : 'schedule', id: 'home'},
  {match: /^\/timeline$/, page: timeline, nav: 'timeline', needs: 'view_timeline'},
  {match: /^\/recipient$/, page: recipient, nav: 'recipient'},
  {match: /^\/profile$/, page: profile, id: 'profile'},
  {match: /^\/schedule$/, page: schedule, nav: 'schedule'},
  {match: /^\/schedule\/new$/, page: requestVisitPage, nav: 'schedule', id: 'schedule-new'},
  {match: /^\/visits\/([A-Za-z0-9_-]+)$/, page: visit, nav: 'schedule', id: 'schedule-visit'},
  {match: /^\/visits\/([A-Za-z0-9_-]+)\/change$/, page: requestChangePage, nav: 'schedule', id: 'schedule-change'},
  {match: /^\/staff$/, page: staffPage, nav: 'staff', needs: 'view_staff_profile'},
  {match: /^\/staff\/([A-Za-z0-9_-]+)$/, page: staffProfile, nav: 'staff', id: 'staff-profile', needs: 'view_staff_profile'},
  {match: /^\/requests$/, page: requestsPage, nav: 'requests', needs: 'requests'},
  {match: /^\/requests\/([A-Za-z0-9_-]+)$/, page: requestPage, nav: 'requests', id: 'requests-detail', needs: 'requests'},
  {match: /^\/requests\/([A-Za-z0-9_-]+)\/edit$/, page: updateServicePage, nav: 'requests', id: 'requests-edit', needs: 'requests'}
];
const allowed = (access, needs) => !needs || (needs === 'requests' ? canRequest(access) : access[needs]);

// ---- Transport -----------------------------------------------------------------------------------
let csrf = '', tools = new Set(), renderTicket = 0, signedInRole = null;
const pendingWrites = new Map();
class AppError extends Error { constructor(code, message, result) { super(message); this.code = code; this.result = result; } }

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  let out; try { out = await r.json(); } catch { out = {}; }
  if (!r.ok) throw new AppError(r.status === 401 ? 'session' : 'host', out.error || 'The portal could not be reached.');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (r.status !== 'ok' && r.status !== 'committed') throw new AppError(r.status, r.message || r.status, r);
  return r;
}
setFileReader(call);

// ---- Page context --------------------------------------------------------------------------------
function makeContext(params, query) {
  const ctx = {
    params, query, version: null, account: null,
    can: name => tools.has(name),
    // Reads that draw one page. All of them must report the same state version, or they are read again.
    async read(list) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const results = await Promise.all(list.map(([name, args]) => call(name, args || {})));
        const v = results.map(r => JSON.stringify(r.version));
        if (v.every(x => x === v[0])) { ctx.version = results[0].version; return results; }
      }
      throw new AppError('busy', 'The portal is changing quickly. Please reload the page.');
    },
    // A write at the observed version. An unchanged retry after a lost answer reuses its request ID.
    async write(name, args) {
      if (!tools.has(name)) throw new AppError('permission_denied', 'This session cannot make that change.');
      const payload = {...args, expected_version: ctx.version};
      const key = name + JSON.stringify(payload);
      if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
      const result = await call(name, {...payload, request_id: pendingWrites.get(key)});
      pendingWrites.delete(key);
      ctx.version = result.version || ctx.version;
      return result;
    },
    navigate, toast, confirmDialog, formDialog, formPage, pageButton, refresh: opts => render(opts),
    // The number on the top bar's message button, after the messaging panel marked a conversation read.
    setUnread(n) {
      ctx.account.account.unread_messages = n;
      const button = document.querySelector('[data-testid=open-messaging]');
      button?.querySelector('.bell-badge')?.remove();
      button?.append(...[unreadBadge(n)].filter(Boolean));
      button?.setAttribute('aria-label', 'Open messaging' + unreadWords(n));
    },
    denied: () => !tools.has('porchlight.visit.cancel') ? 'Your access in this session is view-only: you can read the portal but not make changes.' : null
  };
  return ctx;
}

// ---- Errors in words -----------------------------------------------------------------------------
function explain(error) {
  const c = error?.code;
  if (c === 'stale_version') return 'Something changed in the portal after you opened this page, so nothing was saved. Reload to see the latest and try again.';
  if (c === 'invalid_bundle') return 'This account has no room for these files (it holds at most 64 files and 1 MB in all), so nothing was sent. Send the message without them, or a smaller file.';
  if (c === 'permission_denied') return 'Your access in this session does not allow this change.';
  if (c === 'session') return 'Your sign-in link has expired. Open the access link printed by the portal host.';
  if (c === 'host') return error.message;
  // The tool's refusal above the authorization is worded for an agent ("Set accept_private_pay …"); say it for the form.
  const over = c === 'over_authorization' && /week of (\d{4}-\d{2}-\d{2}) (\d+) minutes above its authorized (\d+) minutes.*?the other (\d+) minutes \(([^)]+)\)/.exec(error.message || '');
  if (over) return 'This would put the week of ' + dateMonthDay(over[1]) + ' above its authorized ' + hours(Number(over[3])) + ' by ' + hours(Number(over[2])) +
    ', counting requests still waiting. ' + (signedInRole === 'representative'
      ? 'To send it, tick the agreement below; you would pay privately for ' + hours(Number(over[4])) + ' (' + over[5] + ').'
      : 'Only the representative can agree to pay privately for the extra ' + hours(Number(over[4])) + ' (' + over[5] + ').');
  return readable(error?.message || 'Something went wrong.');
}

// ---- Dialogs -------------------------------------------------------------------------------------
function baseDialog({title, intro, body, confirmLabel, danger, cancelLabel = 'Keep as is'}) {
  const dialog = el('dialog', {class: 'dialog', 'aria-label': title});
  const err = el('p', {class: 'dialog-error', role: 'alert', hidden: true});
  const confirm = el('button', {type: 'submit', class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), 'data-action': 'confirm'}, confirmLabel);
  const cancel = el('button', {type: 'button', class: 'btn btn-ghost', 'data-action': 'dismiss', onclick: () => dialog.close('cancel')}, cancelLabel);
  const form = el('form', {method: 'dialog', novalidate: true},
    el('header', {class: 'dialog-head'}, el('h2', {}, title), el('button', {type: 'button', class: 'dialog-x', 'aria-label': 'Close', onclick: () => dialog.close('cancel')}, '×')),
    intro ? el('p', {class: 'dialog-intro'}, intro) : null,
    el('div', {class: 'dialog-body'}, body), err,
    el('footer', {class: 'dialog-foot'}, cancel, confirm));
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener('close', () => setTimeout(() => dialog.remove(), 0));
  return {dialog, form, err, confirm};
}
// A button of a page's title row. One that cannot be used now stays in place, as in the reference portal: pressing it says why.
function pageButton(label, {testid, act, blocked = null, primary = false}) {
  return el('button', {type: 'button', class: 'btn ' + (primary ? 'btn-primary' : 'btn-outline') + (blocked ? ' is-blocked' : ''), 'data-testid': testid, 'aria-disabled': blocked ? 'true' : null, title: blocked,
    onclick: () => (blocked ? toast(blocked, {failed: true}) : act())}, label);
}
// Asks before a request goes to the agency, with what it says: Back returns to the form as it was, the other button sends.
// Resolves to whether it was confirmed.
function askFirst({title, intro, facts, confirmLabel}) {
  const d = baseDialog({title, intro, confirmLabel, cancelLabel: 'Back',
    body: el('dl', {class: 'ask-facts', 'data-testid': 'ask-first'}, facts.filter(([, value]) => value).map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value))))});
  d.form.addEventListener('submit', e => { e.preventDefault(); d.dialog.close('confirmed'); });
  d.dialog.showModal();
  d.confirm.focus();
  return new Promise(resolve => d.dialog.addEventListener('close', () => resolve(d.dialog.returnValue === 'confirmed')));
}
// Opens a dialog; onConfirm(form) runs the write; ask(form), if given, checks the form and says what askFirst shows before it. Errors stay in the dialog; a stale version offers a reload. The page is
// read again afterwards, unless the dialog changed nothing in the App (redraw: false).
function confirmDialog(opts) { return formDialog(opts); }
function formDialog({title, intro, body = [], confirmLabel = 'Confirm', danger = false, cancelLabel, ask, onConfirm, done, redraw = true}) {
  const d = baseDialog({title, intro, body, confirmLabel, danger, cancelLabel});
  d.form.addEventListener('input', () => { if (d.err.dataset.code !== 'stale_version') d.err.hidden = true; });
  d.form.addEventListener('submit', async e => {
    e.preventDefault();
    if (e.submitter?.dataset.action === 'reload') { d.dialog.close(); return render(); }
    d.err.hidden = true; d.confirm.disabled = true; d.confirm.classList.add('is-busy');
    try {
      if (ask && !await askFirst(ask(d.form))) { d.confirm.disabled = false; d.confirm.classList.remove('is-busy'); return; }
      const result = await onConfirm(d.form);
      d.dialog.close('done');
      const said = typeof done === 'function' ? done(result) : done;
      if (said) toast(said);
      if (redraw) await render();
    } catch (error) {
      d.err.textContent = explain(error); d.err.hidden = false; d.err.dataset.code = error.code || 'error';
      d.confirm.disabled = false; d.confirm.classList.remove('is-busy');
      if (error.code === 'stale_version' && !d.form.querySelector('[data-action=reload]')) {
        d.confirm.after(el('button', {type: 'submit', class: 'btn btn-primary', 'data-action': 'reload'}, 'Reload page'));
        d.confirm.hidden = true;
      }
    }
  });
  d.dialog.showModal();
  return d.dialog;
}
// A request form as a page of its own (the reference portal's "Request New Service" and "Update Service Details"):
// a title row with Cancel and Send, then the form's card. Errors stay on the page; a stale version offers a reload.
// onConfirm(form) checks the form and gives what to ask first (askFirst) and how to send it. On success the page goes to
// `after` and says `done`.
const rows = list => list.filter(Boolean).map(x => el('div', {class: 'form-row'}, x));
function formPage({title, crumb, intro, cardTitle, status, left = [], right = [], below = [], confirmLabel = 'Submit', cancelHref, onConfirm, done, after, testid}) {
  const err = el('p', {class: 'form-error', role: 'alert', hidden: true, 'data-testid': 'form-error'});
  const confirm = el('button', {type: 'submit', class: 'btn btn-primary', 'data-action': 'confirm'}, confirmLabel);
  const form = el('form', {class: 'page page-form', novalidate: true, 'data-testid': testid || 'request-form'},
    el('div', {class: 'page-head'},
      el('div', {class: 'head-title'}, crumb || null, el('h1', {}, title), intro ? el('p', {class: 'head-note'}, intro) : null),
      el('div', {class: 'head-actions'}, el('a', {href: cancelHref, 'data-link': true, class: 'btn btn-ghost', 'data-action': 'dismiss'}, 'Cancel'), confirm)),
    err,
    el('section', {class: 'card form-card'},
      cardHead('details', cardTitle, status || null),
      el('div', {class: 'field-box'}, el('div', {class: 'field-col'}, rows(left)), el('div', {class: 'field-col'}, rows(right)))),
    below);
  form.addEventListener('input', () => { if (err.dataset.code !== 'stale_version') err.hidden = true; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (e.submitter?.dataset.action === 'reload') return render();
    err.hidden = true; confirm.disabled = true; confirm.classList.add('is-busy');
    try {
      const {ask, send} = onConfirm(form);
      if (!await askFirst(ask)) { confirm.disabled = false; confirm.classList.remove('is-busy'); return; }
      const result = await send();
      if (done) toast(typeof done === 'function' ? done(result) : done);
      await navigate(typeof after === 'function' ? after(result) : after, {replace: true});
    } catch (error) {
      err.textContent = explain(error); err.hidden = false; err.dataset.code = error.code || 'error';
      confirm.disabled = false; confirm.classList.remove('is-busy');
      if (error.code === 'stale_version' && !form.querySelector('[data-action=reload]')) {
        confirm.after(el('button', {type: 'submit', class: 'btn btn-primary', 'data-action': 'reload'}, 'Reload page'));
        confirm.hidden = true;
      }
      err.scrollIntoView({block: 'center'});
    }
  });
  return form;
}
function toast(text, {failed = false} = {}) {
  const region = document.querySelector('#toasts');
  region.replaceChildren();
  const t = el('div', {class: 'toast', role: failed ? 'alert' : 'status'}, el('span', {class: 'toast-icon', 'aria-hidden': 'true'}, failed ? '!' : '✓'), text);
  region.append(t);
  setTimeout(() => t.classList.add('leaving'), 3800);
  setTimeout(() => t.remove(), 4300);
}

// ---- Shell ---------------------------------------------------------------------------------------
// The layout of the reference family portal: a side rail with the product name and the pages, a top bar with the
// agency, the notifications bell and the signed-in family member, and the page below it.
// Icons are PNG files drawn for this App (gui/img/icons); the portal shows no SVG.
const icon = (name, size = 22) => el('img', {src: '/img/icons/' + name + '.png', alt: '', width: size, height: size, class: 'icon'});
function rail(ctx, navId) {
  const ag = ctx.account.agency, access = ctx.account.account.access;
  return el('aside', {class: 'rail', 'aria-label': 'Family Portal'}, el('div', {class: 'rail-inner'},
    el('a', {href: '/', class: 'brand', 'data-link': true},
      el('img', {src: '/img/mark.png', alt: '', class: 'brand-mark', width: 40, height: 40}),
      el('span', {class: 'brand-text'}, el('strong', {}, 'Porchlight'), el('small', {}, 'Family Portal'))),
    el('nav', {class: 'mainnav', 'aria-label': 'Portal'}, NAV.filter(n => n.allowed(access)).map(n => el('a', {href: n.href, 'data-link': true, 'data-nav': n.id, class: 'navlink' + (n.id === navId ? ' active' : ''), 'aria-current': n.id === navId ? 'page' : false},
      icon(n.icon + (n.id === navId ? '-on' : '')), el('span', {class: 'navlabel'}, n.label)))),
    el('div', {class: 'rail-foot'},
      el('p', {}, 'Care team ', el('a', {href: 'tel:' + ag.phone, class: 'quiet-link'}, phone(ag.phone))),
      el('p', {class: 'rail-mail'}, ag.email),
      el('p', {class: 'rail-fine'}, 'Family Portal by Porchlight'))));
}
// Notifications: the portal's bell lists the agency's notices to this family, newest first (porchlight.notifications.list);
// each is also sent by email to the signed-in member. A reminder of a coming service the family asked for is on the bell
// only. Each entry has a "…" menu that deletes it or turns its type off. The badge counts the entries of the last seven
// days of the run's clock and is not drawn at zero. Needs the view_notifications access.
const NOTICE_LINK = {
  change_request: id => ['/requests/' + encodeURIComponent(id), 'View Request'], plan_change: id => ['/requests/' + encodeURIComponent(id), 'View Request'],
  visit: id => ['/visits/' + encodeURIComponent(id), 'View Service'], offer: (id, offers) => { const o = offers.find(x => x.id === id); return o ? ['/visits/' + encodeURIComponent(o.visit_id), 'View Service'] : []; }, note: () => ['/timeline', 'View Timeline'], document: () => ['/timeline', 'View Timeline']
};
const NOTICE_TONE = {upcoming_service: 'blue', change_decided: 'blue', plan_change_decided: 'blue', visit_changed: 'amber', substitute_offered: 'amber', care_note_shared: 'green',
  document_shared: 'green', message_received: 'blue', dispute_decided: 'grey', authorization_changed: 'grey'};
let noticesOpen = false;                                    // kept across page draws, so the panel stays open after a deletion
function notifications(ctx, list) {
  const a = ctx.account, now = Date.parse(a.now), week = 7 * 86400000;
  const recent = list ? list.items.filter(n => now - Date.parse(n.at) <= week).length : 0;
  const access = a.account.access, items = list ? list.items : [];
  const panel = el('div', {class: 'notif-panel', id: 'notif-panel', role: 'region', 'aria-label': 'Notifications', hidden: !noticesOpen, 'data-testid': 'notifications'},
    el('div', {class: 'notif-head'}, el('strong', {}, 'Notifications'), el('small', {class: 'muted', 'data-testid': 'notif-email'}, 'Notices from the agency are also sent by email to ' + a.account.email)),
    items.length ? el('ul', {class: 'notif-list'}, items.map(n => {
      const [href, label] = (NOTICE_LINK[n.object_type] || (() => []))(n.object_id, list.offers);
      const usable = href && (n.object_type === 'note' || n.object_type === 'document' ? access.view_timeline
        : ['change_request', 'plan_change'].includes(n.object_type) ? canRequest(access) : true);
      return el('li', {class: 'notif tone-' + (NOTICE_TONE[n.type] || 'grey'), 'data-notification': n.id, 'data-type': n.type},
        el('div', {class: 'notif-top'}, el('strong', {}, n.title), el('small', {class: 'muted', title: stamp(n.at)}, age(n.at, a.now)),
          ctx.can('porchlight.notification.delete') ? moreMenu('Choices for the notification: ' + n.title, [['Delete Notification', () => change('porchlight.notification.delete', {id: n.id}, 'Notification deleted'), 'delete-notification'],
            list.turned_off_types.includes(n.type) ? null : ['Turn off this notification type', () => change('porchlight.notification.set_type', {type: n.type, on: false}, 'Notifications turned off: ' + NOTICE_TYPE[n.type] + '. Turn them on again in View My Profile.'), 'turn-off-type']].filter(Boolean), 'notification-menu') : null),
        el('span', {}, readable(n.text)),
        n.type === 'message_received' ? el('button', {type: 'button', class: 'btn btn-small btn-ghost', onclick: () => { closeNotices(); openMessage(n.object_id); }}, 'Open messages')
          : usable ? el('a', {href, 'data-link': true, class: 'btn btn-small btn-ghost'}, label) : null);
    })) : el('p', {class: 'notif-empty'}, 'No notifications at the moment'));
  async function change(name, args, said) {
    try { await ctx.write(name, args); toast(said); } catch (error) { toast(explain(error), {failed: true}); }
    await render({keepScroll: true});
    document.querySelector('.bell-wrap .bell')?.focus();
  }
  const bell = el('button', {type: 'button', class: 'bell', 'aria-label': recent ? 'Notifications, ' + recent + ' in the last 7 days' : 'Notifications', 'aria-expanded': String(noticesOpen), 'aria-controls': 'notif-panel', 'data-testid': 'bell',
    onclick: () => { noticesOpen = panel.hidden; panel.hidden = !noticesOpen; bell.setAttribute('aria-expanded', String(noticesOpen)); }},
    icon('bell', 24), recent ? el('span', {class: 'bell-badge', 'data-testid': 'bell-count'}, String(recent)) : null);
  return el('div', {class: 'bell-wrap'}, bell, panel);
}
function closeNotices() {
  noticesOpen = false;
  const panel = document.getElementById('notif-panel');
  if (panel && !panel.hidden) { panel.hidden = true; document.querySelector('.bell-wrap .bell')?.setAttribute('aria-expanded', 'false'); }
}
// A press anywhere else closes what is open. (An entry's own choices leave the panel open.)
document.addEventListener('click', e => { if (!e.target.closest('.bell-wrap, a')) closeNotices(); if (!e.target.closest('.account-wrap')) closeAccount(); closeMenus(e.target); });

// The account menu under the member's name, as in the reference portal: who manages the care, with Switch; the care
// recipient, with View; View My Profile; and Logout.
function closeAccount() {
  const menu = document.getElementById('account-menu');
  if (menu && !menu.hidden) { menu.hidden = true; document.querySelector('.who')?.setAttribute('aria-expanded', 'false'); }
}
function accountMenu(ctx) {
  const a = ctx.account, me = a.account;
  const menu = el('div', {class: 'account-menu', id: 'account-menu', role: 'region', 'aria-label': 'Account', hidden: true, 'data-testid': 'account-menu'},
    el('div', {class: 'account-row'}, el('div', {}, el('small', {class: 'muted'}, 'Managed by'), el('strong', {}, a.agency.name)),
      el('button', {type: 'button', class: 'btn btn-outline btn-small', 'data-testid': 'switch-agency', onclick: () => { closeAccount(); switchAgency(a.agency); }}, 'Switch')),
    el('div', {class: 'account-row'}, avatar({id: a.client.person_id, name: a.client.name}, 'sm'), el('div', {}, el('small', {class: 'muted'}, 'Care Recipient'), el('strong', {}, a.client.name)),
      me.access.view_client_profile ? el('a', {href: '/recipient', 'data-link': true, class: 'btn btn-outline btn-small', 'data-testid': 'view-recipient'}, 'View') : null),
    el('a', {href: '/profile', 'data-link': true, class: 'account-link', 'data-testid': 'view-profile'}, 'View My Profile'),
    el('button', {type: 'button', class: 'account-link', 'data-testid': 'logout', onclick: () => { sessionStorage.setItem(SIGN_IN, 'out'); render(); }}, 'Logout'));
  const button = el('button', {type: 'button', class: 'who', 'aria-expanded': 'false', 'aria-controls': 'account-menu', 'data-testid': 'signed-in',
    onclick: () => { const open = menu.hidden; menu.hidden = !open; button.setAttribute('aria-expanded', String(open)); }}, avatar({id: me.account_id, member: me.member_id, name: me.name}, 'sm'),
    el('span', {class: 'who-text'}, el('strong', {}, me.name),
      el('small', {}, me.relationship + ' · ' + (ROLE[me.role] || me.role) + ' for ', el('span', {'data-testid': 'client'}, a.client.name))), el('span', {class: 'caret', 'aria-hidden': 'true'}));
  const wrap = el('div', {class: 'account-wrap'}, button, menu);
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); closeAccount(); button.focus(); } });
  return wrap;
}
// Each account belongs to one agency, so the list has one entry and there is none to switch to.
function switchAgency(agency) {
  const d = baseDialog({title: 'Switch Agency', confirmLabel: 'Proceed to Switch', cancelLabel: 'Cancel',
    body: [el('label', {class: 'choice'}, el('input', {type: 'radio', name: 'agency', checked: true}), el('span', {}, el('strong', {}, agency.name), el('span', {class: 'choice-text'}, 'Current agency'))),
      el('p', {class: 'muted'}, 'Your sign-in has no other agency.')]});
  d.confirm.disabled = true;
  d.dialog.showModal();
}
// The portal opens on its log-in page. The sign-in is simulated: the access link of the portal host carries the session, and
// the log-in page names the member it belongs to and has one button and no password. Which page shows is a mark of this
// browser tab: 'in' after Log in, 'out' after Logout, none before the first log-in; a new access link removes it. The
// address stays, so a link to one service opens that service after Log in.
const SIGN_IN = 'porchlight-sign-in';
async function loginPage() {
  const {account, agency} = await call('porchlight.account.get'), left = sessionStorage.getItem(SIGN_IN) === 'out';
  const enter = e => { e.preventDefault(); sessionStorage.setItem(SIGN_IN, 'in'); render(); };
  return el('div', {class: 'state-page login'}, el('form', {class: 'state-card login-card', 'data-testid': 'login-form', onsubmit: enter},
    el('img', {src: '/img/mark.png', alt: '', width: 56, height: 56}),
    el('h1', {}, 'Log in to Family Portal'),
    left ? el('p', {role: 'status', 'data-testid': 'logged-out'}, 'You have logged out.') : el('p', {}, agency.name),
    el('label', {class: 'field'}, el('span', {class: 'field-label'}, 'Email'), el('input', {type: 'email', name: 'email', value: account.email, readonly: true, autocomplete: 'off'})),
    el('button', {type: 'submit', class: 'btn btn-primary', 'data-testid': 'login'}, 'Log in')));
}
function topbar(ctx, notices) {
  const a = ctx.account;
  return el('div', {class: 'topbar'},
    el('div', {class: 'top-agency'}, el('strong', {'data-testid': 'agency'}, a.agency.name),
      el('small', {'data-testid': 'today'}, 'Today is ' + dateLong(a.today) + ' · ' + clock(a.now) + ' ' + zoneAbbr(a.now))),
    el('div', {class: 'top-right'}, el('button', {type: 'button', class: 'bell', 'aria-label': 'Open messaging' + unreadWords(a.account.unread_messages), 'data-testid': 'open-messaging', onclick: () => openMessaging()}, icon('chat', 24), unreadBadge(a.account.unread_messages)),
      a.account.access.view_notifications ? notifications(ctx, notices) : null, accountMenu(ctx)));
}
function footer(ctx) {
  return el('footer', {class: 'site-foot'},
    el('p', {}, 'Times are shown in the agency\'s time zone' + (ctx.account ? ', ' + zoneName() : '') + '.'));
}

// ---- Router --------------------------------------------------------------------------------------
function navigate(href, {replace = false} = {}) {
  noticesOpen = false;
  const u = new URL(href, location.origin);
  if (u.pathname + u.search === location.pathname + location.search && !replace) {
    if (u.hash && u.hash !== location.hash) { history.pushState(null, '', u.pathname + u.search + u.hash); document.getElementById(u.hash.slice(1))?.scrollIntoView(); return; }
    return render();
  }
  history[replace ? 'replaceState' : 'pushState'](null, '', u.pathname + u.search + u.hash);
  return render();
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); navigate(a.getAttribute('href'));
});
// A change of the #fragment only (a table of contents link) scrolls; it does not read the page again.
let rendered = null;
window.addEventListener('popstate', () => {
  if (rendered === location.pathname + location.search) { if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView(); return; }
  render();
});

const root = () => document.querySelector('#app');
// The message panel writes outside a page's reads, at the version its own read observed. When the page on screen was read at
// that version too, it moves on with the write: nothing else changed in between, and no page shows the messages. So a form
// half filled in on the page stays, and can still be sent.
async function dockWrite(ctx, name, args, version) {
  if (!tools.has(name)) throw new AppError('permission_denied', 'This session cannot send messages.');
  try {
    const result = await call(name, {...args, expected_version: version, request_id: 'web-' + crypto.randomUUID()});
    if (JSON.stringify(ctx.version) === JSON.stringify(version)) ctx.version = result.version;
    return result;
  }
  catch (error) { throw new AppError(error.code, explain(error)); }
}
function statePage(title, text, kind) {
  return el('div', {class: 'state-page ' + (kind || '')}, el('div', {class: 'state-card'},
    el('img', {src: '/img/mark.png', alt: '', width: 56, height: 56}), el('h1', {}, title), el('p', {}, text)));
}
async function render({keepScroll = false} = {}) {
  const ticket = ++renderTicket;
  const path = location.pathname, query = new URLSearchParams(location.search);
  rendered = path + location.search;
  const route = ROUTES.find(r => r.match.test(path));
  root().setAttribute('aria-busy', 'true');
  const release = releasePhotos();
  try {
    const params = route ? route.match.exec(path).slice(1).map(decodeURIComponent) : [];
    const ctx = makeContext(params, query);
    const discovered = await request('/api/tools');
    tools = new Set(discovered.tools.map(t => t.name));
    if (sessionStorage.getItem(SIGN_IN) !== 'in') {
      const page = await loginPage();
      if (ticket !== renderTicket) return;
      document.title = 'Log in · Family Portal'; root().replaceChildren(page); return;
    }
    const [acc] = await ctx.read([['porchlight.account.get']]);
    ctx.account = acc; signedInRole = acc.account.role; setZone(acc.agency.time_zone); setToday(acc.today);
    // Without them the picture for everyone without a photo is shown.
    await Promise.all([ownPhoto(acc.account), portraits(acc.account.account_id)].map(p => p.catch(() => {})));
    const access = acc.account.access;
    const notices = access.view_notifications ? await call('porchlight.notifications.list', {limit: 30}) : null;
    // A notice of a substitute names the offer; its button opens the service the offer is for.
    if (notices) notices.offers = notices.items.some(n => n.object_type === 'offer') ? (await call('porchlight.offers.list')).items : [];
    const nav = typeof route?.nav === 'function' ? route.nav(ctx) : route?.nav;
    const view = !route ? {title: 'Page not found', node: el('section', {class: 'page'}, el('div', {class: 'empty big'},
      el('h1', {}, 'We could not find that page'), el('p', {}, 'The link may be out of date.'), el('a', {href: '/', 'data-link': true, class: 'btn btn-primary'}, 'Go to the home page')))}
      : !allowed(access, route.needs) ? {title: 'Not shared with you', node: el('section', {class: 'page'}, el('div', {class: 'empty big', 'data-testid': 'not-shared'},
        el('h1', {}, 'Not shared with you'), el('p', {}, 'Your family portal access does not include ' + ACCESS_NOTE[route.needs] + '. The account owner can ask the agency to change it.'),
        el('a', {href: '/', 'data-link': true, class: 'btn btn-primary'}, 'Go to the home page')))}
        : await route.page(ctx);
    if (ticket !== renderTicket) return;
    document.title = view.title + ' · ' + acc.agency.name;
    const banner = ctx.denied();
    root().replaceChildren(rail(ctx, nav), el('div', {class: 'frame'}, ...[topbar(ctx, notices),
      banner ? el('div', {class: 'viewonly', role: 'note', 'data-testid': 'view-only'}, el('strong', {}, 'View only. '), banner) : null,
      el('main', {id: 'main', class: 'main', 'data-page': route ? route.id || nav : 'missing'}, view.node),
      footer(ctx)].filter(Boolean)), messagingDock(ctx, {call, write: (name, args, version) => dockWrite(ctx, name, args, version)}));
    if (keepScroll) return;
    if (location.hash.length > 1 && !location.hash.startsWith('#access=')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    else if (!history.state?.keepScroll) window.scrollTo(0, 0);
  } catch (error) {
    if (ticket !== renderTicket) return;
    if (error.code === 'session') root().replaceChildren(statePage('Sign-in link required', 'This family portal opens from the access link the portal host prints when it starts. Open that link to continue.', 'denied'));
    else if (error.code === 'not_found') root().replaceChildren(statePage('Not found', 'That service or request does not exist in this account.', 'missing'), footer({}));
    else root().replaceChildren(statePage('The portal could not load this page', explain(error), 'error'));
  } finally { release(); if (ticket === renderTicket) root().setAttribute('aria-busy', 'false'); }
}

async function boot() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  try {
    if (token) { sessionStorage.removeItem(SIGN_IN); history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
  } catch (error) {
    root().replaceChildren(statePage('Sign-in link required', 'This family portal opens from the access link the portal host prints when it starts. Open that link to continue.', 'denied'));
    root().setAttribute('aria-busy', 'false');
    return;
  }
  await render();
}
boot();
