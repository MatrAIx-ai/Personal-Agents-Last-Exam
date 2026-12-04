import { has, run } from './api.js';
import {
  el,
  box,
  title,
  p,
  small,
  section,
  field,
  input,
  editForm,
  stamp,
  human,
  avatar,
  icon,
  select,
  btn
} from './ui.js';

export function settingsPage(groups, self, version, candidates, profileKey) {
  const member = groups.flatMap((g) => g.members).find((m) => m.person_id === self);
  const key = 'kinthread-label-receipts:' + run + ':' + version.epoch;
  const receipts = JSON.parse(sessionStorage.getItem(key) || '[]');
  const label = input({
    required: true,
    maxlength: 80,
    placeholder: 'Enter a label',
    value: receipts[0]?.revision === version.revision ? receipts[0].label : ''
  });
  const observed = groups
    .flatMap((g) => g.activity.filter((a) => a.acting_via === 'assistant' && a.label))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .filter((a, i, all) => i === 0 || a.label !== all[i - 1].label);
  const powers = [
    ['add_members', 'members.add'],
    ['remove_members', 'members.remove'],
    ['change_roles', 'roles.set'],
    ['edit_settings', 'groups.settings.update'],
    ['edit_care_note', 'notes.update'],
    ['manage_vault_access', 'vault.access.grant']
  ];
  const profile = select(
    [['', 'Choose your name'], ...candidates.map((m) => [m.person_id, m.display_name + ' · @' + m.handle])],
    self
  );
  return [
    box(
      'identity',
      avatar(member, true),
      title(2, member?.display_name || 'Your account'),
      p('Account settings')
    ),
    candidates.length > 1 &&
      section(
        'Your profile',
        p('Choose the name to mark as You in this tab. This setting only affects how groups are displayed.'),
        field('Your name', profile),
        btn(
          'Apply profile',
          () => {
            sessionStorage.setItem(profileKey, profile.value);
            location.reload();
          },
          'secondary'
        )
      ),
    section(
      'Assistant label',
      editForm({
        name: 'assistant_label.update',
        version,
        submit: 'Save label',
        fields: [field('New assistant label', label)],
        args: () => ({ label: label.value.trim() }),
        after: (r) => {
          receipts.unshift({ label: r.label, revision: r.version.revision });
          sessionStorage.setItem(key, JSON.stringify(receipts));
          location.reload();
        }
      })
    ),
    section(
      'Label history',
      p('Labels saved in this tab and labels recorded in group activity appear here.'),
      ...receipts.map((r) =>
        box('history-row', icon('check'), box('row-copy', el('strong', {}, r.label), small('Saved in this tab')))
      ),
      ...observed.map((a) =>
        box('history-row', icon('history'), box('row-copy', el('strong', {}, a.label), small(stamp(a.at))))
      ),
      !receipts.length && !observed.length && p('No label changes to show.')
    ),
    section(
      'Assistant permissions',
      p(
        'These actions depend on your connection, group role and account permissions. Your account permission list is unavailable here.'
      ),
      powers.map(([power, name]) =>
        box(
          'permission-row',
          el('span', {}, human(power)),
          small(has(name) ? 'Available on connection' : 'Read only')
        )
      )
    )
  ];
}
