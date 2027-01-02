import { connect, call, has, friendlyError } from './api.js';
import { infoPage } from './groups.js';
import { vaultPage, notePage, checklistPage } from './care.js';
import { settingsPage } from './settings.js';
import {
  el,
  box,
  p,
  small,
  title,
  icon,
  human,
  countLabel,
  link,
  btn,
  avatar,
  groupAvatar,
  active,
  roleRestrictions,
  onRefresh,
  onDraftClear,
  onDraftChange,
  editorForms,
  pendingWrites,
  setRunNow,
  route,
  day,
  time,
  empty
} from './ui.js';

const shell = document.querySelector('#app');
const sections = {
  info: ['Group info', 'info'],
  vault: ['Shared vault', 'vault'],
  note: ['Care note', 'pin'],
  checklist: ['Checklist', 'list']
};

function activityText(a, g) {
  if (a.kind === 'role') {
    const change = a.text.match(/^(.*) changed @([a-z0-9-]+) from (.+) to (.+)\.$/);
    if (change) {
      const member = g.members.find((m) => m.handle === change[2]);
      const actor = g.members.find((m) => '@' + m.handle === change[1])?.display_name || change[1];
      return (
        actor +
        ' changed ' +
        (member?.display_name || '@' + change[2]) +
        '’s role from ' +
        human(change[3]) +
        ' to ' +
        human(change[4]) +
        '.'
      );
    }
  }
  if (a.kind === 'grant_revoked') {
    const match = a.text.match(/^(.*) revoked vault access (.+)\.$/);
    const grant = match && g.grants.find(row => row.grant_id === match[2]);
    const member = grant && g.members.find(row => row.person_id === grant.person_id);
    const item = grant && g.items.find(row => row.vault_item_id === grant.vault_item_id);
    return member && item ? match[1] + ' revoked ' + member.display_name + '’s ' + grant.level + ' access to ' + item.title + '.' : a.text;
  }
  let text = a.text;
  if (a.kind === 'vault_reveal' || a.kind === 'vault_item') {
    // Older activity can contain a field key between the actor and item title.
    const actor = a.label || '@' + g.members.find(m => m.person_id === a.person_id)?.handle;
    if (text.startsWith(actor + ' ')) {
      text = actor + text.slice(actor.length).replace(/^ (revealed|updated) ([a-z][a-z0-9_]*) on /,
        (_, verb, key) => ' ' + verb + ' ' + human(key) + ' on ');
    }
  }
  // In checklist lines only a member acting on the task is a handle. Preserve the quoted task and assistant label.
  if (a.kind === 'checklist' && a.acting_via === 'assistant') return text;
  const handles = a.kind === 'checklist' ? /^@[a-z][a-z0-9-]*/ : /@[a-z][a-z0-9-]*/g;
  return text.replace(handles, (h) => {
    const member = g.members.find((m) => m.handle === h.slice(1));
    if (!member) return h;
    if (a.kind === 'profile' && a.text.endsWith(' to ' + member.display_name + '.')) return h;
    const profile = member.profile_history
      .filter((row) =>
        a.kind === 'profile' ? Date.parse(row.at) < Date.parse(a.at) : Date.parse(row.at) <= Date.parse(a.at)
      )
      .at(-1);
    return profile?.display_name || member.display_name;
  });
}
const iconLink = (href, name, graphic, cls = '') =>
  el('a', { href, title: name, 'aria-label': name, class: 'icon-link ' + cls }, icon(graphic));
function rail(groups, group, page) {
  const vaultGroup = group || groups.find((g) => g.owner_membership === 'member');
  return el(
    'nav',
    { class: 'rail', 'aria-label': 'Main navigation' },
    link('/', 'brand', el('img', { src: '/favicon.svg', alt: 'Kinthread home' })),
    iconLink('/', 'Chats', 'chats', !['settings', 'vault'].includes(page) ? 'selected' : ''),
    vaultGroup && iconLink(route(vaultGroup, 'vault'), 'Vault', 'vault', page === 'vault' ? 'selected' : ''),
    box('spacer'),
    iconLink('/settings', 'Settings', 'settings', page === 'settings' ? 'selected' : '')
  );
}

function readStore(key) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeStore(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode errors.
  }
}
function removeStore(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}
const chatsKey = (epoch) => 'kinthread:chats:' + epoch;
const viewKey = (epoch, routePath) => 'kinthread:view:' + epoch + ':' + routePath;
const timelineKey = (epoch, groupId) => 'kinthread:timeline:' + epoch + ':' + groupId;
const draftsKey = (epoch, routePath) => 'kinthread:drafts:' + epoch + ':' + routePath;
const isVisible = (node) => Boolean(node && node.clientHeight > 0);

const chatState = {filter: 'All', term: ''};
function chatList(groups, current, self, user, epoch) {
  const saved = epoch != null ? readStore(chatsKey(epoch)) : null;
  if (saved) {
    if (['All', 'Admin', 'Vault access'].includes(saved.filter)) chatState.filter = saved.filter;
    if (typeof saved.term === 'string') chatState.term = saved.term;
  }
  const persistChats = () => {
    if (epoch == null) return;
    const prev = readStore(chatsKey(epoch)) || {};
    writeStore(chatsKey(epoch), { ...prev, filter: chatState.filter, term: chatState.term });
  };
  const search = el('input', { type: 'search', placeholder: 'Search groups', 'aria-label': 'Search groups' });
  const rows = box('chats'),
    chips = box('chips');
  function redraw() {
    const filter = chatState.filter;
    chatState.term = search.value;
    persistChats();
    const found = groups.filter(
      (g) =>
        g.name.toLowerCase().includes(search.value.trim().toLowerCase()) &&
        (filter === 'All' ||
          (filter === 'Admin'
            ? active(g).some((m) => m.person_id === self && ['owner', 'admin'].includes(m.role))
            : g.grants.some((gr) => gr.person_id === self && gr.status === 'active')))
    );
    chips.replaceChildren(
      ...['All', 'Admin', 'Vault access'].map((f) => {
        const b = btn(
          f,
          () => {
            chatState.filter = f;
            redraw();
          },
          'chip'
        );
        b.setAttribute('aria-pressed', String(filter === f));
        return b;
      })
    );
    rows.replaceChildren(
      ...(found.length
        ? found.map((g) => {
            const last = g.activity.at(-1),
              at = last?.at || g.updated_at;
            return link(
              route(g),
              'chat-row' + (g.group_id === current ? ' current' : ''),
              groupAvatar(g),
              box(
                'row-copy',
                box('row-title', el('strong', {}, g.name), small(day(at) === 'Today' ? time(at) : day(at))),
                box(
                  'preview',
                  last
                    ? activityText(last, g)
                    : g.owner_membership === 'member'
                      ? 'No activity yet'
                      : g.owner_membership === 'removed'
                        ? 'You were removed from this group'
                        : 'You left this group'
                )
              )
            );
          })
        : [empty('search', 'No groups found', 'Try another name or filter.')])
    );
  }
  search.value = chatState.term;
  search.oninput = redraw;
  redraw();
  return el(
    'aside',
    { class: 'sidebar', 'aria-label': 'Group chats' },
    box(
      'chat-top',
      box('wordmark', 'Kinthread'),
      box('list-heading', title(1, 'Chats'), small(countLabel(groups.length, 'group'))),
      el('label', { class: 'search' }, icon('search'), search),
      chips
    ),
    rows,
    link(
      '/settings',
      'list-foot',
      avatar(user),
      box('row-copy', el('strong', {}, user?.display_name || 'Your account'), small('Account settings')),
      icon('next')
    )
  );
}
function intro() {
  return el(
    'section',
    { class: 'intro' },
    box(
      'intro-content',
      title(2, 'Kinthread Web'),
      p('Choose a group to see its activity, shared vault and pinned care note.')
    )
  );
}
function conversation(g, note, self) {
  const timeline = box('timeline');
  let previous;
  for (const a of g.activity) {
    const label = day(a.at);
    if (label !== previous) timeline.append(box('date-pill', label));
    previous = label;
    timeline.append(box('system-line', activityText(a, g), small(time(a.at))));
  }
  if (!g.activity.length)
    timeline.append(empty('chats', 'No recent activity', 'Group changes will appear here.'));
  return el(
    'section',
    { class: 'conversation', 'aria-label': 'Group activity' },
    el(
      'header',
      { class: 'group-head' },
      iconLink('/', 'Back to chats', 'back', 'mobile-back'),
      link(
        route(g, 'info'),
        'header-person',
        groupAvatar(g),
        box(
          'row-copy',
          title(2, g.name),
          small(
            active(g)
              .map((m) => (m.person_id === self ? 'You' : m.display_name))
              .join(', ')
          )
        )
      ),
      iconLink(route(g, 'info'), 'Group info', 'info')
    ),
    link(
      route(g, 'note'),
      'pinned',
      icon('pin'),
      box('row-copy', el('strong', {}, 'Pinned care note'), small(note.text || 'Empty note')),
      icon('next')
    ),
    timeline,
    el('footer', {class: 'chat-foot'},
      icon('attach'), el('input', {disabled: true, placeholder: 'Type a message',
        'aria-label': 'Message'}), icon('mic'))
  );
}
function drawer(name, back, content) {
  return el(
    'section',
    { class: 'drawer', 'aria-label': name },
    el('header', { class: 'drawer-head' }, iconLink(back, 'Back', 'back'), title(2, name)),
    box('drawer-body', content)
  );
}

let renderedVersion;
let currentGroupId = null;
let editorValues = [];
const fieldValue = (field) => field.type === 'checkbox' ? field.checked : field.value;
function refreshBlocked() {
  const focused = document.activeElement;
  return pendingWrites > 0 || document.querySelector('dialog[open]') ||
    Boolean(focused?.closest?.('.editor') && focused.matches('input, select, textarea')) ||
    editorValues.some(([field, value]) => field.validity.badInput || fieldValue(field) !== value);
}

const controls = root => Array.from(root.querySelectorAll('input, select, textarea'));
// A datetime-local with only some segments filled has an empty value and validity.badInput.
const partialDates = () => Array.from(shell.querySelectorAll('input')).filter(field => field.validity.badInput);
const partialDateMessage = label =>
  'The ' + label + ' you entered was incomplete and has been cleared. Enter the full date and time again.';

function formOccurrence(targetForm, name) {
  const matching = Array.from(shell.querySelectorAll('form.editor'))
    .filter(candidate => editorForms.get(candidate)?.name === name);
  return matching.indexOf(targetForm);
}

let restoringDrafts = false;
const storable = (control) => control.type !== 'password';
const describe = (control, index) => ({ index, tag: control.tagName, type: control.type, value: fieldValue(control) });
// Every stored draft carries the version it started from.
const packDraft = (state, fields) => ({ fields, base: state.base, request: state.unanswered() });
const unpackDraft = (entry) => Array.isArray(entry) ? { fields: entry, base: null } : entry;

function saveFormDrafts() {
  const epoch = renderedVersion?.epoch;
  const routePath = shell.dataset.ready;
  if (restoringDrafts || epoch == null || !routePath) return;
  const initial = new Map(editorValues);
  const stored = {};
  const seen = new Map();
  for (const form of shell.querySelectorAll('form.editor')) {
    const state = editorForms.get(form);
    if (!state) continue;
    const occurrence = seen.get(state.name) || 0;
    seen.set(state.name, occurrence + 1);
    const id = state.name + ':' + occurrence;
    const changed = [];
    const fields = controls(form);
    fields.forEach((control, index) => {
      if (!storable(control)) return;
      const value = fieldValue(control);
      const baseline = state.submitted ? state.submitted[index] : initial.get(control);
      if (value !== baseline) changed.push(describe(control, index));
    });
    if (!changed.length) continue;
    for (const index of state.pin) {
      if (fields[index] && !changed.some(saved => saved.index === index)) changed.push(describe(fields[index], index));
    }
    stored[id] = packDraft(state, changed);
  }
  const key = draftsKey(epoch, routePath);
  if (Object.keys(stored).length) writeStore(key, stored);
  else removeStore(key);
}

function saveViewControls(target) {
  const epoch = renderedVersion?.epoch;
  const routePath = shell.dataset.ready;
  if (epoch == null || !routePath || !target) return;
  if (target.matches?.('.drawer .lookup input')) {
    const prev = readStore(viewKey(epoch, routePath)) || {};
    writeStore(viewKey(epoch, routePath), { ...prev, find: target.value });
  } else if (target.matches?.('.drawer input[type="month"]')) {
    const prev = readStore(viewKey(epoch, routePath)) || {};
    writeStore(viewKey(epoch, routePath), { ...prev, month: target.value });
  }
}

function savePaneScrolls() {
  const epoch = renderedVersion?.epoch;
  const routePath = shell.dataset.ready;
  if (epoch == null || !routePath) return;
  const chats = shell.querySelector('.chats');
  if (isVisible(chats)) {
    const prev = readStore(chatsKey(epoch)) || {};
    writeStore(chatsKey(epoch), { ...prev, scrollTop: chats.scrollTop });
  }
  const drawerBody = shell.querySelector('.drawer-body');
  if (isVisible(drawerBody)) {
    const prev = readStore(viewKey(epoch, routePath)) || {};
    writeStore(viewKey(epoch, routePath), { ...prev, drawerScroll: drawerBody.scrollTop });
  }
  const timeline = shell.querySelector('.timeline');
  if (isVisible(timeline) && currentGroupId) {
    const place = timelinePlace(timeline);
    if (place) writeStore(timelineKey(epoch, currentGroupId), place);
  }
}

// The timeline reads top to bottom, so its newest end is the bottom. Being there means following new
// activity; only a place further up is kept as a fixed position.
const timelines = new WeakMap();
const nearBottom = (pane) => pane.scrollHeight - pane.clientHeight - pane.scrollTop <= 24;

function timelinePlace(pane) {
  const view = timelines.get(pane);
  if (!view || !view.placed || !isVisible(pane)) return null;
  if (view.height !== pane.clientHeight || view.width !== pane.clientWidth) return view.place;
  const latest = view.ids.at(-1) ?? null;
  if (nearBottom(pane)) {
    view.seen = latest;
    view.jump?.remove();
    view.jump = null;
    view.place = { atBottom: true, top: pane.scrollTop, seen: latest };
    return view.place;
  }
  const edge = pane.getBoundingClientRect().top;
  const index = view.lines.findIndex(line => line.getBoundingClientRect().bottom > edge);
  view.place = {
    atBottom: false, top: pane.scrollTop, seen: view.seen, first: view.ids[0] ?? null, width: pane.clientWidth,
    anchor: view.ids[index] ?? null,
    offset: index < 0 ? 0 : view.lines[index].getBoundingClientRect().top - edge
  };
  return view.place;
}

function placeTimeline(pane) {
  const view = timelines.get(pane);
  if (!view || !isVisible(pane)) return;
  const place = view.place;
  view.placed = true;
  view.jump?.remove();
  view.jump = null;
  if (!place || place.atBottom !== false || typeof place.top !== 'number') {
    pane.scrollTop = pane.scrollHeight;
    view.seen = view.ids.at(-1) ?? null;
    return;
  }
  view.seen = place.seen ?? null;
  pane.scrollTop = place.top;
  const anchor = view.lines[view.ids.indexOf(place.anchor)];
  if (anchor && (place.first !== view.ids[0] || place.width !== pane.clientWidth)) {
    pane.scrollTop += anchor.getBoundingClientRect().top - pane.getBoundingClientRect().top - place.offset;
  }
  const seenAt = view.ids.indexOf(view.seen);
  const unseen = seenAt < 0 ? 0 : view.ids.length - 1 - seenAt;
  if (!unseen || nearBottom(pane)) return;
  const label = unseen === 1 ? '1 new update' : unseen + ' new updates';
  const jump = el('button', { type: 'button', class: 'new-activity', 'aria-label': label + ', go to latest activity',
    onclick: () => {
      pane.scrollTop = pane.scrollHeight;
      savePaneScrolls();
      pane.focus({ preventScroll: true });
      if (document.activeElement !== pane) {
        pane.tabIndex = -1;
        pane.addEventListener('blur', () => pane.removeAttribute('tabindex'), { once: true });
        pane.focus({ preventScroll: true });
      }
    } }, icon('down'), label);
  view.jump = box('new-activity-slot', jump);
  pane.after(view.jump);
}

let timelineObserver;
function watchTimeline(pane, activity, place) {
  timelineObserver?.disconnect();
  const view = { ids: activity.map(a => a.activity_id), lines: Array.from(pane.querySelectorAll('.system-line')),
    place, placed: false, seen: null, jump: null, height: 0 };
  timelines.set(pane, view);
  placeTimeline(pane);
  view.height = pane.clientHeight;
  view.width = pane.clientWidth;
  // A pane that was hidden on a narrow screen, or that changes size, keeps following the newest line.
  timelineObserver = new ResizeObserver(() => {
    if (!pane.isConnected) return;
    if (!isVisible(pane)) {
      view.placed = false;
      view.height = 0;
      return;
    }
    if (view.placed && view.height === pane.clientHeight && view.width === pane.clientWidth) return;
    view.height = pane.clientHeight;
    view.width = pane.clientWidth;
    placeTimeline(pane);
  });
  timelineObserver.observe(pane);
}

onDraftClear((form, state) => {
  const epoch = renderedVersion?.epoch;
  const routePath = shell.dataset.ready;
  if (epoch == null || !routePath) return;
  const key = draftsKey(epoch, routePath);
  const stored = readStore(key);
  if (!stored) return;
  const occurrence = formOccurrence(form, state.name);
  delete stored[state.name + ':' + occurrence];
  if (Object.keys(stored).length) writeStore(key, stored);
  else removeStore(key);
});

shell.addEventListener('input', (event) => {
  if (event.target?.closest?.('form.editor')) saveFormDrafts();
  saveViewControls(event.target);
});
shell.addEventListener('change', (event) => {
  if (event.target?.closest?.('form.editor')) saveFormDrafts();
  saveViewControls(event.target);
});
onDraftChange(saveFormDrafts);
window.addEventListener('pagehide', () => {
  saveFormDrafts();
  savePaneScrolls();
});

function restoreStoredDrafts(epoch, routePath) {
  if (epoch == null || !routePath) return;
  const stored = readStore(draftsKey(epoch, routePath));
  if (!stored) return;
  const seen = new Map();
  for (const form of shell.querySelectorAll('form.editor')) {
    const state = editorForms.get(form);
    if (!state) continue;
    const occurrence = seen.get(state.name) || 0;
    seen.set(state.name, occurrence + 1);
    const draft = unpackDraft(stored[state.name + ':' + occurrence]);
    const savedList = draft?.fields;
    if (!Array.isArray(savedList) || !savedList.length) continue;
    const fields = controls(form);
    let restoredAny = false;
    let missing = false;
    for (const saved of savedList) {
      const control = fields[saved.index];
      if (!control || control.disabled || control.type === 'password' ||
          control.tagName !== saved.tag || control.type !== saved.type) continue;
      if (control.tagName === 'SELECT' &&
          !Array.from(control.options).some(option => option.value === saved.value && !option.disabled)) {
        missing = true;
        continue;
      }
      if (control.type === 'checkbox') control.checked = saved.value;
      else control.value = saved.value;
      control.dispatchEvent(new Event('input', { bubbles: true }));
      restoredAny = true;
    }
    if (restoredAny) {
      state.adopt(draft.base, draft.request);
      const details = form.closest('details');
      if (details) details.open = true;
    }
    if (missing) {
      state.alert.textContent = 'A choice you made is no longer available. Check this form before saving.';
    }
  }
}

function captureDrafts() {
  const initial = new Map(editorValues);
  const forms = [];
  const seen = new Map();
  for (const form of shell.querySelectorAll('form.editor')) {
    const state = editorForms.get(form);
    if (!state) continue;
    const occurrence = seen.get(state.name) || 0;
    seen.set(state.name, occurrence + 1);
    const changed = [];
    controls(form).forEach((control, index) => {
      const value = fieldValue(control);
      // A successful submission resets its own form, except for edits made while it was saving.
      const baseline = state.submitted ? state.submitted[index] : initial.get(control);
      const partial = control.validity.badInput;
      if (value !== baseline || partial)
        changed.push({index, tag: control.tagName, type: control.type, value, partial, control});
    });
    if (changed.length) {
      for (const index of state.pin) {
        const control = controls(form)[index];
        if (control && !changed.some(saved => saved.index === index)) changed.push({...describe(control, index), control});
      }
      // Edits typed while this form was saving build on the version that save created.
      const base = state.submitted ? {version: state.base.version, record: state.committed, own: true} : state.base;
      forms.push({name: state.name, occurrence, state, changed, base, request: state.submitted ? null : state.unanswered()});
    }
  }
  const filters = [];
  for (const selector of ['.drawer .lookup input', '.drawer input[type="month"]']) {
    const control = shell.querySelector(selector);
    if (control) filters.push({selector, value: control.value});
  }
  // Half-filled dates in forms that are not tracked as editors are kept by moving the element itself.
  const loose = partialDates().filter(field => !field.closest('form.editor') || !editorForms.has(field.closest('form.editor')));
  const focused = document.activeElement;
  const caret = focused && shell.contains(focused) && focused.matches('input, textarea') ? caretOf(focused) : null;
  const view = {
    find: shell.querySelector('.drawer .lookup input')?.value ?? null,
    chats: shell.querySelector('.sidebar input[type="search"]')?.value ?? null
  };
  return {route: shell.dataset.ready, epoch: renderedVersion?.epoch, forms, filters, loose, caret, view};
}

function caretOf(field) {
  let start = null, end = null, direction;
  try {
    ({selectionStart: start, selectionEnd: end, selectionDirection: direction} = field);
  } catch {
    // Some input types do not expose a selection.
  }
  const key = field.dataset.focusKey || field.getAttribute('aria-label') || field.id;
  return {field, key, start, end, direction};
}

// The partly filled segments live inside the element, so the old element replaces the new one.
function keepPartialDate(previous, control) {
  if (!previous || !control || previous === control || previous.type !== control.type) return false;
  for (const attribute of ['id', 'aria-describedby', 'aria-label', 'data-focus-key']) {
    if (control.hasAttribute(attribute)) previous.setAttribute(attribute, control.getAttribute(attribute));
    else previous.removeAttribute(attribute);
  }
  if (control.dataset.dateField) previous.dataset.dateField = control.dataset.dateField;
  previous.disabled = control.disabled;
  previous.required = control.required;
  previous.oninput = control.oninput;
  previous.onchange = control.onchange;
  control.replaceWith(previous);
  return previous.isConnected;
}

function noteClearedDate(control) {
  const label = control.labels?.[0]?.textContent.replace(/\s*\(optional\)\s*$/, '').trim().toLowerCase() || 'date and time';
  const form = control.closest('form');
  const state = form && editorForms.get(form);
  const message = partialDateMessage(label);
  if (state) state.alert.textContent = message;
  else {
    const note = el('small', {role: 'status', class: 'cleared-date'}, message);
    (control.closest('.field') || control).after(note);
  }
  control.dataset.clearedPartial = 'true';
  control.addEventListener('input', () => {
    delete control.dataset.clearedPartial;
    if (state && state.alert.textContent === message) state.alert.replaceChildren();
    shell.querySelectorAll('.cleared-date').forEach(note => note.remove());
  }, {once: true});
}

function restoreCaret(caret, view) {
  if (!caret) return;
  let target = caret.field.isConnected ? caret.field : null;
  if (!target && caret.key) {
    target = Array.from(shell.querySelectorAll('input, textarea')).find(field =>
      (field.dataset.focusKey || field.getAttribute('aria-label') || field.id) === caret.key);
  }
  if (!target || target.disabled) return;
  // Do not carry a search cursor into a box whose text changed with the redraw.
  if (target.matches('.drawer .lookup input') && view.find !== null && target.value !== view.find) return;
  if (target.matches('.sidebar input[type="search"]') && view.chats !== null && target.value !== view.chats) return;
  target.focus({preventScroll: true});
  if (caret.start !== null && caret.start !== undefined) {
    try {
      target.setSelectionRange(caret.start, caret.end, caret.direction || 'none');
    } catch {
      // Some input types do not expose a selection.
    }
  }
}

function restoreDrafts(drafts) {
  if (!drafts || drafts.route !== shell.dataset.ready || drafts.epoch !== renderedVersion?.epoch) return;
  for (const draft of drafts.forms) {
    const form = Array.from(shell.querySelectorAll('form.editor'))
      .filter(candidate => editorForms.get(candidate)?.name === draft.name)[draft.occurrence];
    if (!form) continue;
    const state = editorForms.get(form);
    const fields = controls(form);
    let missing = false;
    for (const saved of draft.changed) {
      const control = fields[saved.index];
      if (!control || control.disabled || control.tagName !== saved.tag || control.type !== saved.type) continue;
      if (saved.partial) {
        if (!keepPartialDate(saved.control, control)) noteClearedDate(control);
        continue;
      }
      if (control.tagName === 'SELECT' &&
          !Array.from(control.options).some(option => option.value === saved.value && !option.disabled)) {
        missing = true;
        continue;
      }
      if (control.type === 'checkbox') control.checked = saved.value;
      else control.value = saved.value;
      control.dispatchEvent(new Event('input', {bubbles: true}));
    }
    if (!(draft.base?.own && draft.base.record == null)) state.adopt(draft.base, draft.request);
    if (missing) {
      state.alert.textContent = 'A choice you made is no longer available. Check this form before saving.';
    }
  }
  for (const filter of drafts.filters) {
    const control = shell.querySelector(filter.selector);
    if (!control || control.disabled || control.value === filter.value) continue;
    control.value = filter.value;
    control.dispatchEvent(new Event(control.type === 'month' ? 'change' : 'input', {bubbles: true}));
  }
  for (const previous of drafts.loose) {
    const fresh = Array.from(shell.querySelectorAll('input[type="datetime-local"]'))
      .find(field => !field.closest('form.editor') && field.labels?.[0]?.textContent === previous.labels?.[0]?.textContent);
    if (!keepPartialDate(previous, fresh) && fresh) noteClearedDate(fresh);
  }
  restoreCaret(drafts.caret, drafts.view);
}

async function main(listed, canRender = () => true, preserveDrafts = false) {
  const path = location.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  listed ??= await call('groups.list');
  const epoch = listed.version?.epoch;
  setRunNow(listed.groups[0]?.virtual_now);
  const groups = await Promise.all(
    listed.groups.map(async (g) => {
      if (g.owner_membership !== 'member') return { ...g, members: [], activity: [], grants: [] };
      const args = { group_id: g.group_id };
      const [detail, activity, access] = await Promise.all([
        call('groups.get', args),
        call('activity.list', args),
        call('vault.access.list', args)
      ]);
      const needsItems = (path[1] === g.group_id && path[2] === 'vault') ||
        activity.items.some(a => a.kind === 'grant_revoked' && a.text.includes(' revoked vault access '));
      const items = needsItems && has('vault.list') ? (await call('vault.list', args)).items : [];
      return { ...g, ...detail.group, activity: activity.items, grants: access.grants, items };
    })
  );
  groups.sort(
    (a, b) =>
      Date.parse(b.activity.at(-1)?.at || b.updated_at) - Date.parse(a.activity.at(-1)?.at || a.updated_at)
  );
  const self = listed.owner_person_id;
  const profiles = groups.flatMap(g => g.members.filter(m => m.person_id === self));
  const user = profiles.find(m => m.avatar_asset_id) || profiles[0];
  const group = path[0] === 'groups' && groups.find((g) => g.group_id === path[1]);
  let page = 'not-found';
  if (!path.length) page = 'chats';
  else if (path[0] === 'settings' && path.length === 1) page = 'settings';
  else if (path[0] === 'groups' && path[1]) {
    if (group?.owner_membership !== 'member') page = 'unavailable';
    else if (path.length === 2) page = 'group';
    else if (path.length === 3 && Object.hasOwn(sections, path[2])) page = path[2];
  }
  const panes = [rail(groups, group, page), chatList(groups, group?.group_id, self, user, epoch)];
  if (page === 'chats') panes.push(intro());
  else if (page === 'settings')
    panes.push(
      drawer('Settings', '/', await settingsPage(user))
    );
  else if (page === 'group' || sections[page]) {
    const args = { group_id: group.group_id };
    const { note } = await call('notes.get', args);
    panes.push(conversation(group, note, self));
    if (sections[page]) {
      const {roles} = await call('roles.get', args);
      const restriction = roleRestrictions(group, self, roles);
      const render = {
        info: () => infoPage(group, groups, self, listed.version, roles, restriction),
        vault: () => vaultPage(group, restriction),
        note: () => notePage(group, restriction),
        checklist: () => checklistPage(group, restriction)
      };
      panes.push(drawer(sections[page][0], route(group), await render[page]()));
    }
  } else
    panes.push(
      drawer(page === 'unavailable' ? 'Group workspace' : 'Page not found', '/', [
        p(page === 'unavailable' ? 'This group is unavailable.' : 'Page not found'),
        link('/', 'text-link', 'Back to chats')
      ])
    );
  if (!canRender()) return;
  const pageTitle = { 'not-found': 'Page not found', settings: 'Settings', chats: 'Chats' };
  document.title = (pageTitle[page] || sections[page]?.[0] || group?.name || 'Group unavailable') + ' · Kinthread';
  shell.className = 'shell ' + (panes.length === 4 ? 'with-drawer ' : '') + 'page-' + page;
  const positions = ['.drawer-body', '.chats'].map(selector =>
    [selector, shell.querySelector(selector)?.scrollTop]);
  const previousTimeline = shell.querySelector('.timeline');
  const sameGroup = currentGroupId && currentGroupId === group?.group_id && renderedVersion?.epoch === epoch;
  const livePlace = sameGroup && previousTimeline ? timelinePlace(previousTimeline) || timelines.get(previousTimeline)?.place : null;
  const openSections = new Set(Array.from(shell.querySelectorAll('details[open] > summary'), node => node.textContent));
  const drafts = preserveDrafts ? captureDrafts() : null;
  shell.replaceChildren(...panes);
  const routePath = location.pathname + location.search;
  shell.dataset.ready = routePath;
  currentGroupId = group?.owner_membership === 'member' ? group.group_id : null;
  editorValues = Array.from(shell.querySelectorAll('.editor input, .editor select, .editor textarea'),
    field => [field, fieldValue(field)]);
  renderedVersion = listed.version;
  restoringDrafts = true;
  try {
    if (preserveDrafts) restoreDrafts(drafts);
    else restoreStoredDrafts(epoch, routePath);
  } finally {
    restoringDrafts = false;
  }
  saveFormDrafts();
  if (!preserveDrafts) {
    const savedView = epoch != null ? readStore(viewKey(epoch, routePath)) : null;
    if (savedView?.find) {
      const lookup = shell.querySelector('.drawer .lookup input');
      if (lookup && lookup.value !== savedView.find) {
        lookup.value = savedView.find;
        lookup.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    if (savedView?.month) {
      const monthInput = shell.querySelector('.drawer input[type="month"]');
      if (monthInput && monthInput.value !== savedView.month) {
        monthInput.value = savedView.month;
        monthInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  }
  for (const summary of shell.querySelectorAll('details > summary')) {
    if (openSections.has(summary.textContent)) summary.parentElement.open = true;
  }
  const savedView = epoch != null ? readStore(viewKey(epoch, routePath)) : null;
  const savedChats = epoch != null ? readStore(chatsKey(epoch)) : null;
  const savedTimeline = epoch != null && currentGroupId ? readStore(timelineKey(epoch, currentGroupId)) : null;
  const timeline = shell.querySelector('.timeline');
  if (timeline) {
    watchTimeline(timeline, group.activity, livePlace || savedTimeline);
    timeline.addEventListener('scroll', savePaneScrolls, { passive: true });
  } else {
    timelineObserver?.disconnect();
  }
  for (const [selector, top] of positions) {
    const pane = shell.querySelector(selector);
    if (!pane) continue;
    if (top !== undefined) {
      pane.scrollTop = top;
    } else if (selector === '.drawer-body') {
      pane.scrollTop = typeof savedView?.drawerScroll === 'number' ? savedView.drawerScroll : 0;
    } else if (selector === '.chats') {
      pane.scrollTop = typeof savedChats?.scrollTop === 'number' ? savedChats.scrollTop : 0;
    }
    pane.addEventListener('scroll', savePaneScrolls, { passive: true });
  }
  // A restored scroll position must not leave an open conflict notice out of sight.
  const notice = shell.querySelector('.draft-conflict');
  const body = notice?.closest('.drawer-body');
  if (body) {
    const above = body.getBoundingClientRect().top - notice.getBoundingClientRect().top;
    if (above > 0) body.scrollTop -= above + 12;
  }
}

let polling = false;
async function poll() {
  if (polling || !renderedVersion || refreshBlocked()) return;
  polling = true;
  const previous = renderedVersion;
  const canRender = () => renderedVersion === previous && !refreshBlocked();
  try {
    const listed = await call('groups.list');
    if ((listed.version.epoch !== previous.epoch || listed.version.revision !== previous.revision) && canRender())
      await main(listed, canRender, true);
  } catch {
    // Keep the current view and retry on the next poll.
  } finally {
    polling = false;
  }
}
onRefresh(main);
window.setInterval(poll, 2000);
window.addEventListener('focus', poll);
document.addEventListener('visibilitychange', poll);
connect().then(main).catch((error) =>
  shell.replaceChildren(
    box(
      'connection-error',
      title(1, 'Kinthread Web'),
      el('p', { role: 'alert' }, friendlyError(error)),
      btn('Try again', () => location.reload(), 'primary'),
      link('/', 'text-link', 'Back to chats')
    )
  )
);
