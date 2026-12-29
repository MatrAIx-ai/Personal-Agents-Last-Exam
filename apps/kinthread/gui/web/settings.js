import { call } from './api.js';
import { el, box, title, p, small, section, field, input, editForm, stamp, avatar, icon } from './ui.js';

// History is capped, so the newest entry identifies a change even when the length stays the same.
const labelKey = ({ label, label_history }) => {
  const last = label_history.at(-1);
  return JSON.stringify([label, label_history.length, last?.at ?? null, last?.request_id ?? null]);
};

export async function settingsPage(member) {
  const { label, label_history, version } = await call('assistant_label.get');
  const nextLabel = input({ maxlength: 80, placeholder: 'Enter a label' });
  return [
    box('identity', avatar(member, true), title(2, member?.display_name || 'Your account'), p('Account settings')),
    el('details', {class: 'section settings-row'},
      el('summary', {}, icon('person'), 'Account'),
      member && p('@' + member.handle)),
    section('Current assistant label', el('strong', {}, label)),
    el('details', {class: 'section settings-row'},
      el('summary', {}, icon('chats'), 'Assistant label'),
      editForm({
        name: 'assistant_label.update', version, submit: 'Save label',
        fields: [field('New assistant label', nextLabel)],
        record: {
          key: labelKey({ label, label_history }),
          subject: 'The assistant label',
          same: () => nextLabel.value.trim() === label,
          latest: () => [el('div', { class: 'draft-latest-text' }, label),
            label_history.length > 0 && small(stamp(label_history.at(-1).at))]
        },
        recheck: async (_payload, base) => {
          const fresh = await call('assistant_label.get');
          return labelKey(fresh) === base ? fresh.version : null;
        },
        args: () => {
          const value = nextLabel.value.trim();
          if (!value || value.length > 80) throw Error('Enter a label with 1 to 80 characters.');
          return {label: value};
        }
      })),
    section(
      'Label history',
      ...label_history.slice().reverse().map(row =>
        box('history-row', icon('history'), box('row-copy', el('strong', {}, row.label), small(stamp(row.at))))
      ),
      !label_history.length && p('No label changes to show.')
    )
  ];
}
