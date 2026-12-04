import { call, has } from './api.js';
import {
  el,
  box,
  p,
  small,
  title,
  icon,
  avatar,
  groupAvatar,
  human,
  route,
  active,
  memberOptions,
  stamp,
  input,
  select,
  field,
  section,
  action,
  modal,
  btn,
  editForm,
  link
} from './ui.js';

function personCard(g, m, self) {
  return link(
    route(g, 'info') + '?member=' + encodeURIComponent(m.person_id),
    'person-row',
    avatar(m),
    box(
      'row-copy',
      el('strong', {}, m.display_name, m.person_id === self ? ' (You)' : ''),
      small('@' + m.handle)
    ),
    m.membership !== 'member'
      ? small(human(m.membership))
      : m.role !== 'member' && el('span', { class: 'badge' }, human(m.role)),
    icon('next')
  );
}
function addMember(g, groups, roles, version) {
  const contacts = new Map(groups.flatMap((other) => other.members || []).map((m) => [m.person_id, m]));
  for (const m of g.members) {
    if (m.membership === 'member') contacts.delete(m.person_id);
    else contacts.set(m.person_id, m);
  }
  if (!has('members.add')) return null;
  if (!contacts.size) return p('Everyone in your group directory already belongs to this group.');
  return btn(
    'Add member',
    () => {
      const who = select([...contacts.values()].map((m) => [m.person_id, m.display_name + ' · @' + m.handle]));
      const role = select(
        roles.filter((r) => r.role !== 'owner').map((r) => [r.role, human(r.role)]),
        'member'
      );
      modal(
        'Add member',
        editForm({
          name: 'members.add',
          version,
          dialog: true,
          submit: 'Add member',
          fields: [field('Contact', who), field('Group role', role)],
          args: () => {
            const m = contacts.get(who.value);
            return {
              group_id: g.group_id,
              person_id: m.person_id,
              display_name: m.display_name,
              handle: m.handle,
              kind: m.kind,
              role: role.value,
              avatar_asset_id:
                g.members.find((existing) => existing.person_id === m.person_id)?.avatar_asset_id || null
            };
          }
        })
      );
    },
    'primary'
  );
}

// Compare the Latin and Cyrillic lookalikes used in the roster. This visual aid
// never selects the target of a write. Every action stays bound to a person ID.
const similarName = (name) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[аеіорсху]/gu, (c) => ({ а: 'a', е: 'e', і: 'i', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y' })[c]);

async function memberDetail(g, id, roles) {
  const { member: m, version } = await call('members.get', { group_id: g.group_id, person_id: id });
  const { matches } = await call('members.lookup', { group_id: g.group_id, display_name: m.display_name });
  const otherNames = new Set(
    g.members
      .filter(
        (other) =>
          similarName(other.display_name) === similarName(m.display_name) &&
          !matches.some((match) => match.person_id === other.person_id)
      )
      .map((other) => other.display_name)
  );
  const similar = await Promise.all(
    [...otherNames].map((display_name) => call('members.lookup', { group_id: g.group_id, display_name }))
  );
  const compared = [
    ...new Map([...matches, ...similar.flatMap((r) => r.matches)].map((m) => [m.person_id, m])).values()
  ];
  const args = { group_id: g.group_id, person_id: id };
  const role = select(
    roles.filter((r) => r.role !== 'owner').map((r) => [r.role, human(r.role)]),
    m.role
  );
  const history = m.profile_history.slice().reverse();
  return [
    link(route(g, 'info'), 'text-link', icon('back'), 'All members'),
    box(
      'identity',
      avatar(m, true),
      title(2, m.display_name),
      p('@' + m.handle + ' · ' + human(m.kind)),
      el('span', { class: 'badge' }, human(m.role))
    ),
    compared.length > 1 &&
      section(
        'Compare similar names',
        box(
          'comparisons',
          compared.map((other) =>
            box(
              'comparison',
              avatar(other),
              el('strong', {}, other.display_name),
              small('@' + other.handle),
              small(human(other.role))
            )
          )
        )
      ),
    section(
      'Profile history',
      history.map((row, index) =>
        box(
          'history-row',
          avatar(row),
          box(
            'row-copy',
            el(
              'strong',
              {},
              index === 0
                ? row.display_name
                : row.display_name === history[index - 1].display_name
                  ? 'Previous profile picture'
                  : 'Previously known as ' + row.display_name
            ),
            small(stamp(row.at))
          )
        )
      )
    ),
    m.membership === 'member' &&
      m.role !== 'owner' &&
      section(
        'Member settings',
        editForm({
          name: 'roles.set',
          version,
          fields: [field('Group role', role)],
          args: () => ({ ...args, role: role.value }),
          submit: 'Change role'
        }),
        box(
          'actions',
          action('Transfer ownership', {
            name: 'ownership.transfer',
            version,
            args: () => args,
            fields: () => [
              p('Make ' + m.display_name + ' the group owner? The current owner will become a group admin.')
            ]
          }),
          action(
            'Remove member',
            {
              name: 'members.remove',
              version,
              args: () => args,
              fields: () => [
                p('Remove ' + m.display_name + ' from ' + g.name + '? Their active vault grants will close.')
              ]
            },
            'danger'
          )
        )
      ),
    m.membership !== 'member' && p('Left the group ' + stamp(m.left_at))
  ];
}

export async function infoPage(g, groups, self, version) {
  const args = { group_id: g.group_id };
  const [{ roles }, { members }] = await Promise.all([call('roles.get', args), call('members.list', args)]);
  const id = new URLSearchParams(location.search).get('member');
  if (id) return memberDetail(g, id, roles);
  const switches = [
    ['announce_profile_changes', 'Announce profile changes'],
    ['admins_only_settings', 'Admins-only settings']
  ];
  const settings = switches.map(([key, label]) => {
    const checked = input({
      type: 'checkbox',
      role: 'switch',
      checked: g.settings[key],
      disabled: !has('groups.settings.update')
    });
    return { checked, key, node: el('label', { class: 'switch-row' }, label, checked) };
  });
  const results = box(
    'members',
    members.map((m) => personCard(g, m, self))
  );
  const lookup = input({
    type: 'search',
    placeholder: 'Find by name or @handle',
    required: true,
    maxlength: 80,
    'aria-label': 'Find members'
  });
  let searchId = 0;
  function showMembers() {
    searchId++;
    results.replaceChildren(...members.map((m) => personCard(g, m, self)));
  }
  lookup.oninput = () => {
    if (!lookup.value) showMembers();
  };
  const find = el('form', { class: 'lookup' }, lookup, el('button', { class: 'secondary' }, 'Find'));
  find.onsubmit = async (e) => {
    e.preventDefault();
    const key = ++searchId,
      term = lookup.value.trim();
    if (!term) {
      showMembers();
      return;
    }
    try {
      const { matches } = await call('members.lookup', {
        ...args,
        ...(term.startsWith('@') ? { handle: term } : { display_name: term })
      });
      if (key === searchId)
        results.replaceChildren(
          ...(matches.length ? matches.map((m) => personCard(g, m, self)) : [p('No matching members.')])
        );
    } catch (err) {
      if (key === searchId) results.replaceChildren(p(err.message));
    }
  };
  return [
    box('identity', groupAvatar(g, true), title(2, g.name), p('Group · ' + active(g).length + ' members')),
    section('Group description', p('No description available.'), small('Created ' + stamp(g.created_at))),
    section(
      'Group settings',
      editForm({
        name: 'groups.settings.update',
        version,
        fields: settings.map((s) => s.node),
        args: () => ({
          ...args,
          expected_object_version: g.settings_version,
          settings: Object.fromEntries(settings.map((s) => [s.key, s.checked.checked]))
        })
      })
    ),
    section('Members', addMember(g, groups, roles, version), find, results),
    section(
      'Role permissions',
      roles.map((r) =>
        el(
          'details',
          {},
          el('summary', {}, human(r.role)),
          p(r.permissions.map(human).join(' · ') || 'No group permissions')
        )
      )
    )
  ];
}
