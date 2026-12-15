import { run } from './api.js';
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
  runNow,
  stamp,
  refreshSaved,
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
    maxlength: 80,
    placeholder: 'Enter a label',
    value: receipts[0]?.revision === version.revision ? receipts[0].label : ''
  });
  const observed = groups
    .flatMap((g) => g.activity.filter((a) => a.acting_via === 'assistant' && a.label))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .filter((a, i, all) => i === 0 || a.label !== all[i - 1].label);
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
    el('details', {class: 'section settings-row'},
      el('summary', {}, icon('person'), 'Account'),
      member && p('@' + member.handle),
      candidates.length > 1 && box('editor', field('Your name', profile),
        btn('Apply profile', () => {
          sessionStorage.setItem(profileKey, profile.value);
          refreshSaved();
        }, 'secondary'))),
    el('details', {class: 'section settings-row'},
      el('summary', {}, icon('chats'), 'Assistant label'),
      editForm({
        name: 'assistant_label.update', version, submit: 'Save label',
        fields: [field('New assistant label', label)],
        args: () => {
          const value = label.value.trim();
          if (!value || value.length > 80) throw Error('Enter a label with 1 to 80 characters.');
          return {label: value};
        },
        after: async r => {
          receipts.unshift({label: r.label, at: r.at || r.virtual_now || runNow, revision: r.version.revision});
          sessionStorage.setItem(key, JSON.stringify(receipts));
          await refreshSaved();
        }
      })),
    section(
      'Label history',
      ...receipts.map(r => box('history-row', icon('check'),
        box('row-copy', el('strong', {}, r.label), r.at && small(stamp(r.at))))),
      ...observed.map((a) =>
        box('history-row', icon('history'), box('row-copy', el('strong', {}, a.label), small(stamp(a.at))))
      ),
      !receipts.length && !observed.length && p('No label changes to show.')
    )
  ];
}
