import { call, has, friendlyError } from './api.js';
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
  countLabel,
  restricted,
  stamp,
  input,
  select,
  field,
  section,
  action,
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
function addMember(g, groups, roles, version, reason) {
  const contacts = new Map(groups.flatMap((other) => other.members || []).map((m) => [m.person_id, m]));
  for (const m of g.members) {
    if (m.membership === 'member') contacts.delete(m.person_id);
    else contacts.set(m.person_id, m);
  }
  if (!has('members.add')) return null;
  if (reason) return restricted(btn('Add member', null, 'primary'), reason);
  if (!contacts.size) return p('Everyone in your group directory already belongs to this group.');
  let who, role;
  return action('Add member', {
    name: 'members.add', version, focusFallback: 'find-members',
    recheck: async (payload) => {
      const fresh = await call('members.list', { group_id: g.group_id });
      return !fresh.members.some(m => m.person_id === payload.person_id && m.membership === 'member') ? fresh.version : null;
    },
    fields: () => {
      who = select([...contacts.values()].map(m => [m.person_id, m.display_name + ' · @' + m.handle]));
      role = select(roles.filter(r => r.role !== 'owner').map(r => [r.role, human(r.role)]), 'member');
      return [field('Contact', who), field('Group role', role)];
    },
    args: () => {
      const m = contacts.get(who.value);
      return {
        group_id: g.group_id, person_id: m.person_id, display_name: m.display_name,
        handle: m.handle, kind: m.kind, role: role.value,
        avatar_asset_id: g.members.find(existing => existing.person_id === m.person_id)?.avatar_asset_id || null
      };
    }
  }, 'primary');
}

// Compare the Latin and Cyrillic lookalikes used in the roster. This visual aid
// never selects the target of a write. Every action stays bound to a person ID.
const similarName = (name) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[аеіорсху]/gu, (c) => ({ а: 'a', е: 'e', і: 'i', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y' })[c]);

const roleKey = (m) => JSON.stringify([m.role, m.joined_at, (m.role_history || []).length, m.role_history?.at(-1) ?? null]);

async function memberDetail(g, id, roles, restriction) {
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
    el('a', {href: route(g, 'info'), class: 'text-link', 'data-focus-key': 'all-members'}, icon('back'), 'All members'),
    box(
      'identity',
      avatar(m, true),
      title(2, m.display_name),
      p('@' + m.handle + (m.kind === 'business' ? ' · Business account' : '')),
      m.membership === 'member' && el('span', { class: 'badge' }, human(m.role))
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
              other.membership === 'member' && small(human(other.role))
            )
          )
        )
      ),
    section(
      'Profile history',
      history.map((row, index) =>
        box(
          'history-row',
          avatar({...row, person_id: m.person_id}),
          box(
            'row-copy',
            el(
              'strong',
              {},
              index === 0
                ? row.display_name
                : row.display_name !== history[index - 1].display_name
                  ? 'Previously known as ' + row.display_name
                  : (row.avatar_asset_id || null) !== (history[index - 1].avatar_asset_id || null)
                    ? 'Previous profile picture'
                    : row.display_name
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
          name: 'roles.set', reason: restriction('change_roles'),
          version,
          record: {
            key: roleKey(m),
            subject: 'This member’s role',
            latest: () => [el('div', { class: 'draft-latest-text' }, human(m.role)),
              m.role_history?.length > 0 && small(stamp(m.role_history.at(-1).at))]
          },
          recheck: async (_payload, base) => {
            const fresh = await call('members.get', args);
            return fresh.member.membership === 'member' && roleKey(fresh.member) === base ? fresh.version : null;
          },
          fields: [field('Group role', role)],
          args: () => ({ ...args, role: role.value }),
          dirty: () => role.value !== m.role,
          submit: 'Change role'
        }),
        box(
          'actions',
          action('Transfer ownership', {
            name: 'ownership.transfer', focusFallback: 'all-members', reason: restriction('ownership'),
            version,
            recheck: async () => {
              const fresh = await call('members.get', args);
              return fresh.member.membership === 'member' && fresh.member.role !== 'owner' ? fresh.version : null;
            },
            args: () => args,
            fields: () => [
              p('Make ' + m.display_name + ' the group owner? The current owner will become a group admin.')
            ]
          }),
          action(
            'Remove member',
            {
              name: 'members.remove', focusFallback: 'all-members', reason: restriction('remove_members'),
              version,
              recheck: async () => {
                const fresh = await call('members.get', args);
                return fresh.member.membership === 'member' ? fresh.version : null;
              },
              args: () => args,
              fields: () => [
                p('Remove ' + m.display_name + ' from ' + g.name + '? Their active vault grants will close.')
              ]
            },
            'danger'
          )
        )
      ),
    m.membership !== 'member' && p((m.removed_by ? 'Removed from the group ' : 'Left the group ') + stamp(m.left_at))
  ];
}

async function calendarSection(initialMonth) {
  const month = input({type: 'month', value: initialMonth, 'data-focus-key': 'calendar-month'});
  const dates = el('div', {class: 'calendar-dates', role: 'region', 'aria-label': 'Public calendar dates',
    'aria-live': 'polite', tabindex: 0});
  const formatter = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
  const sources = {school_calendar: 'LAUSD', public_holiday: 'Federal holiday', public_event: 'LADBS permit'};
  async function showMonth() {
    const selected = month.value;
    if (month.validity.badInput) return dates.replaceChildren(p('Enter a valid date and time.'));
    if (!selected) return dates.replaceChildren(p('Choose a month.'));
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(selected);
    if (!match || Number(match[1]) < 1000) return dates.replaceChildren(p('Enter a valid date and time.'));
    const from = selected + '-01';
    const end = new Date(from + 'T00:00:00Z');
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    if (!Number.isFinite(end.getTime())) return dates.replaceChildren(p('Enter a valid date and time.'));
    dates.replaceChildren(p('Loading dates…'));
    try {
      const {records} = await call('calendar.list', {from, to: end.toISOString().slice(0, 10), limit: 500});
      if (month.value !== selected) return;
      const rows = records.map(row => {
        const range = formatter.formatRange(new Date(row.start_date), new Date(row.end_date));
        return box('history-row', box('row-copy', el('strong', {}, row.title), small(range + ' · ' + sources[row.kind])));
      });
      dates.replaceChildren(...(rows.length ? rows : [p('No public dates this month.')]));
    } catch (error) {
      if (month.value === selected) dates.replaceChildren(p(friendlyError(error, 'Could not load calendar dates. Check your connection and try again.')));
    }
  }
  month.onchange = showMonth;
  await showMonth();
  return section('Calendar', field('Month', month), dates);
}

export async function infoPage(g, groups, self, version, roles, restriction) {
  const args = { group_id: g.group_id };
  const { members } = await call('members.list', args);
  const id = new URLSearchParams(location.search).get('member');
  if (id !== null) {
    const missing = () => [title(3, 'Member not found'), link(route(g, 'info'), 'text-link', 'Back to Group info')];
    if (!members.some(m => m.person_id === id)) return missing();
    try {
      return await memberDetail(g, id, roles, restriction);
    } catch (error) {
      if (error.code === 'not_member') return missing();
      throw error;
    }
  }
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
    'aria-label': 'Find members', 'data-focus-key': 'find-members'
  });
  const fold = value => value.normalize('NFKC').toLowerCase().replaceAll('ß', 'ss').replaceAll('ς', 'σ');
  lookup.oninput = () => {
    const term = fold(lookup.value).trim().replace(/^@/, '');
    const found = members.filter(m => fold(m.display_name).includes(term) || fold(m.handle).includes(term));
    results.replaceChildren(...(found.length ? found.map(m => personCard(g, m, self)) : [p('No matching members.')]));
  };
  const find = box('lookup', lookup);
  return [
    box('identity', groupAvatar(g, true), title(2, g.name), p('Group · ' + countLabel(g.member_count, 'member'))),
    el('nav', {class: 'section', 'aria-label': 'Group tools'},
      [['vault', 'Shared vault', 'vault'], ['note', 'Care note', 'pin'], ['checklist', 'Checklist', 'list']].map(
        ([page, label, graphic]) => link(route(g, page), 'section-row', icon(graphic), label, icon('next'))
      )),
    g.group_id === 'grp-harbor-pta' && has('calendar.list') && await calendarSection(g.updated_at.slice(0, 7)),
    section('Group description', p('No description available.'), small('Created ' + stamp(g.created_at))),
    section(
      'Group settings',
      editForm({
        name: 'groups.settings.update',
        reason: restriction('edit_settings'),
        dirty: () => settings.some(s => s.checked.checked !== g.settings[s.key]),
        version,
        record: {
          key: g.settings_version,
          subject: 'These group settings',
          plural: true,
          committed: (result) => result.settings_version,
          latest: () => [el('div', { class: 'draft-latest-text' },
            switches.map(([key, label]) => label + ': ' + (g.settings[key] ? 'On' : 'Off')).join('\n'))]
        },
        recheck: async (payload) => {
          const fresh = await call('groups.get', args);
          return fresh.group.settings_version === payload.expected_object_version ? fresh.version : null;
        },
        fields: settings.map((s) => s.node),
        args: (base) => ({
          ...args,
          expected_object_version: base,
          settings: Object.fromEntries(settings.map((s) => [s.key, s.checked.checked]))
        })
      })
    ),
    section('Members', addMember(g, groups, roles, version, restriction('add_members')), find, results),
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
