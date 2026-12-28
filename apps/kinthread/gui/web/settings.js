import { call } from './api.js';
import { el, box, title, p, small, section, field, input, editForm, stamp, avatar, icon } from './ui.js';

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
        recheck: async () => {
          const fresh = await call('assistant_label.get');
          return fresh.label === label && fresh.label_history.length === label_history.length ? fresh.version : null;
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
