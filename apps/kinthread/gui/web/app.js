import { connect, call, has } from './api.js';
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
const chatState = {filter: 'All', term: ''};
function chatList(groups, current, self, user) {
  const search = el('input', { type: 'search', placeholder: 'Search groups', 'aria-label': 'Search groups' });
  const rows = box('chats'),
    chips = box('chips');
  function redraw() {
    const filter = chatState.filter;
    chatState.term = search.value;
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
let editorValues = [];
const fieldValue = (field) => field.type === 'checkbox' ? field.checked : field.value;
function refreshBlocked() {
  const focused = document.activeElement;
  return pendingWrites > 0 || document.querySelector('dialog[open]') ||
    Boolean(focused?.closest?.('.editor') && focused.matches('input, select, textarea')) ||
    editorValues.some(([field, value]) => field.validity.badInput || fieldValue(field) !== value);
}

const controls = root => Array.from(root.querySelectorAll('input, select, textarea'));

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
      if (value !== baseline)
        changed.push({index, tag: control.tagName, type: control.type, value});
    });
    if (changed.length) forms.push({name: state.name, occurrence, state, changed});
  }
  const filters = [];
  for (const selector of ['.drawer .lookup input', '.drawer input[type="month"]']) {
    const control = shell.querySelector(selector);
    if (control) filters.push({selector, value: control.value});
  }
  return {route: shell.dataset.ready, epoch: renderedVersion?.epoch, forms, filters};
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
      if (control.tagName === 'SELECT' &&
          !Array.from(control.options).some(option => option.value === saved.value && !option.disabled)) {
        missing = true;
        continue;
      }
      if (control.type === 'checkbox') control.checked = saved.value;
      else control.value = saved.value;
      control.dispatchEvent(new Event('input', {bubbles: true}));
    }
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
}

async function main(listed, canRender = () => true, preserveDrafts = false) {
  const path = location.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  listed ??= await call('groups.list');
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
  const panes = [rail(groups, group, page), chatList(groups, group?.group_id, self, user)];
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
  const positions = ['.timeline', '.drawer-body', '.chats'].map(selector =>
    [selector, shell.querySelector(selector)?.scrollTop]);
  const openSections = new Set(Array.from(shell.querySelectorAll('details[open] > summary'), node => node.textContent));
  const drafts = preserveDrafts ? captureDrafts() : null;
  shell.replaceChildren(...panes);
  shell.dataset.ready = location.pathname + location.search;
  editorValues = Array.from(shell.querySelectorAll('.editor input, .editor select, .editor textarea'),
    field => [field, fieldValue(field)]);
  renderedVersion = listed.version;
  restoreDrafts(drafts);
  for (const summary of shell.querySelectorAll('details > summary')) {
    if (openSections.has(summary.textContent)) summary.parentElement.open = true;
  }
  for (const [selector, top] of positions) {
    const pane = shell.querySelector(selector);
    if (pane) pane.scrollTop = top ?? (selector === '.timeline' ? pane.scrollHeight : 0);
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
      await main(listed, canRender);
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
      el('p', { role: 'alert' }, error.message),
      btn('Try again', () => location.reload(), 'primary'),
      link('/', 'text-link', 'Back to chats')
    )
  )
);
