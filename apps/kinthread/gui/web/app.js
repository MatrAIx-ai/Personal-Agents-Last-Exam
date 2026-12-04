import { connect, call, run } from './api.js';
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
  link,
  btn,
  avatar,
  groupAvatar,
  active,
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
  if (a.kind === 'grant_revoked') return (a.label || 'A group member') + ' revoked vault access.';
  if (a.kind === 'checklist' && a.text.includes('updated checklist item '))
    return (a.label || 'A group member') + ' updated a checklist item.';
  return a.text
    .replace(/@[a-z][a-z0-9-]*/g, (h) => {
      const member = g.members.find((m) => m.handle === h.slice(1));
      if (!member) return h;
      if (a.kind === 'profile' && a.text.endsWith(' to ' + member.display_name + '.')) return h;
      const profile = member.profile_history
        .filter((row) =>
          a.kind === 'profile' ? Date.parse(row.at) < Date.parse(a.at) : Date.parse(row.at) <= Date.parse(a.at)
        )
        .at(-1);
      return profile?.display_name || member.display_name;
    })
    .replace(/\b(medicare_number|member_id)\b/g, (s) => s.replace('_', ' '));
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
function chatList(groups, current, self) {
  let filter = 'All';
  const search = el('input', { type: 'search', placeholder: 'Search groups', 'aria-label': 'Search groups' });
  const rows = box('chats'),
    chips = box('chips');
  function redraw() {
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
            filter = f;
            redraw();
          },
          'chip'
        );
        b.setAttribute('aria-pressed', String(filter === f));
        return b;
      })
    );
    if (!self && groups.some((g) => g.owner_membership === 'member') && filter !== 'All') {
      rows.replaceChildren(
        box(
          'empty',
          p('Choose your profile to filter your groups.'),
          link('/settings', 'text-link', 'Choose profile')
        )
      );
      return;
    }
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
  search.oninput = redraw;
  redraw();
  const user = groups.flatMap((g) => g.members).find((m) => m.person_id === self);
  return el(
    'aside',
    { class: 'sidebar', 'aria-label': 'Group chats' },
    box(
      'chat-top',
      box('wordmark', 'Kinthread'),
      box('list-heading', title(1, 'Chats'), small(groups.length + ' groups')),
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
      el('img', { src: '/welcome.svg', alt: '', class: 'welcome-art' }),
      title(2, 'Kinthread Web'),
      p('Choose a group to see its activity, shared vault and pinned care note.')
    ),
    box('intro-foot', icon('chats'), 'Chat text stays in Messages')
  );
}
function conversation(g, note, self, page) {
  const nav = el(
    'nav',
    { class: 'group-nav', 'aria-label': 'Group tools' },
    Object.entries(sections).map(([s, [name, graphic]]) =>
      el(
        'a',
        { href: route(g, s), class: 'tool-link', 'aria-current': page === s ? 'page' : null },
        icon(graphic),
        name
      )
    )
  );
  const timeline = box('timeline');
  let previous;
  for (const a of g.activity) {
    const label = day(a.at);
    if (label !== previous) timeline.append(box('date-pill', label));
    previous = label;
    const card = {
      note: ['note', 'Care note updated'],
      grant: ['key', 'Vault access'],
      vault_reveal: ['eye', 'Vault reveal'],
      vault_item: ['vault', 'Vault item updated'],
      grant_revoked: ['key', 'Vault access']
    }[a.kind];
    timeline.append(
      card
        ? box(
            'activity-card',
            icon(card[0]),
            box('row-copy', el('strong', {}, card[1]), el('span', {}, activityText(a, g)), small(time(a.at)))
          )
        : box('system-line', activityText(a, g), small(time(a.at)))
    );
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
      iconLink(route(g, 'info'), 'Open group info', 'info')
    ),
    nav,
    link(
      route(g, 'note'),
      'pinned',
      icon('pin'),
      box('row-copy', el('strong', {}, 'Pinned care note'), small(note.text || 'Empty note')),
      icon('next')
    ),
    timeline,
    box('chat-foot', icon('chats'), 'Chat text is in Messages.')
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

async function main() {
  await connect();
  const path = location.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const listed = await call('groups.list');
  const groups = await Promise.all(
    listed.groups.map(async (g) => {
      if (g.owner_membership !== 'member') return { ...g, members: [], activity: [], grants: [] };
      const args = { group_id: g.group_id };
      const [detail, activity, access] = await Promise.all([
        call('groups.get', args),
        call('activity.list', args),
        call('vault.access.list', args)
      ]);
      return { ...g, ...detail.group, activity: activity.items, grants: access.grants };
    })
  );
  groups.sort(
    (a, b) =>
      Date.parse(b.activity.at(-1)?.at || b.updated_at) - Date.parse(a.activity.at(-1)?.at || a.updated_at)
  );
  // The account belongs to every listed active group. Only label an unambiguous person.
  const joined = groups.filter((g) => g.owner_membership === 'member');
  const common = joined.length
    ? active(joined[0]).filter((m) => joined.every((g) => active(g).some((p) => p.person_id === m.person_id)))
    : [];
  const actor = joined.flatMap((g) => g.activity).find((a) =>
    a.acting_via === 'assistant' && common.some(m => m.person_id === a.person_id)
  );
  const profileKey = 'kinthread-profile:' + run + ':' + listed.version.epoch;
  const identified = common.length === 1 ? common[0].person_id : actor?.person_id;
  const self = identified || common.find((m) => m.person_id === sessionStorage.getItem(profileKey))?.person_id;
  const group = path[0] === 'groups' && groups.find((g) => g.group_id === path[1]);
  const page = group ? path[2] || 'group' : path[0] || 'chats';
  const panes = [rail(groups, group, page), chatList(groups, group?.group_id, self)];
  if (!path.length) panes.push(intro());
  else if (path.length === 1 && page === 'settings')
    panes.push(
      drawer('Settings', '/', settingsPage(groups, self, listed.version, identified ? [] : common, profileKey))
    );
  else if (
    group &&
    group.owner_membership === 'member' &&
    path.length <= 3 &&
    (page === 'group' || sections[page])
  ) {
    const args = { group_id: group.group_id };
    const { note } = await call('notes.get', args);
    panes.push(conversation(group, note, self, page));
    if (sections[page]) {
      const render = {
        info: () => infoPage(group, groups, self, listed.version),
        vault: () => vaultPage(group),
        note: () => notePage(group),
        checklist: () => checklistPage(group)
      };
      panes.push(drawer(sections[page][0], route(group), await render[page]()));
    }
  } else
    panes.push(
      drawer('Group workspace', '/', [
        p(group ? 'This group is unavailable.' : 'Page unavailable.'),
        link('/', 'text-link', 'Back to chats')
      ])
    );
  document.title =
    (sections[page]?.[0] || group?.name || (page === 'settings' ? 'Settings' : 'Chats')) + ' · Kinthread';
  shell.className = 'shell ' + (panes.length === 4 ? 'with-drawer ' : '') + 'page-' + page;
  shell.replaceChildren(...panes);
  const timeline = shell.querySelector('.timeline');
  if (timeline) timeline.scrollTop = timeline.scrollHeight;
}
main().catch((error) =>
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
