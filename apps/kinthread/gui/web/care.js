import { call } from './api.js';
import {
  el,
  box,
  p,
  small,
  title,
  icon,
  human,
  link,
  route,
  memberName,
  memberOptions,
  stamp,
  isPast,
  input,
  select,
  field,
  section,
  editForm,
  action,
  empty,
  localInstant,
  refreshSaved,
  confirmClear,
  modal,
  btn
} from './ui.js';

const kindIcon = { id_document: 'card', card_image: 'image', login: 'key', code: 'vault', note: 'note' };
const mask = (f) => '•••• ' + f.masked;
export async function vaultPage(g, restriction) {
  const args = { group_id: g.group_id };
  const items = g.items;
  const path = route(g, 'vault'),
    id = new URLSearchParams(location.search).get('item');
  if (!id)
    return [
      p(items.length + ' shared ' + (items.length === 1 ? 'item' : 'items')),
      items.length
        ? box(
            'vault-list',
            items.map((item) =>
              link(
                path + '?item=' + encodeURIComponent(item.vault_item_id),
                'vault-row',
                box('file-icon ' + item.kind, icon(kindIcon[item.kind])),
                box(
                  'row-copy',
                  el('strong', {}, item.title),
                  small(human(item.kind) + ' · ' + item.fields.map(mask).join(', '))
                ),
                icon('next')
              )
            )
          )
        : empty('vault', 'Your vault is empty', 'Shared care items will appear here.')
    ];
  const itemNotFound = () => [title(3, 'Item not found'), link(path, 'text-link', 'All vault items')];
  if (!items.some((item) => item.vault_item_id === id)) return itemNotFound();
  const itemArgs = { ...args, vault_item_id: id };
  let detail;
  try {
    detail = await call('vault.item.get', itemArgs);
  } catch (error) {
    if (error.code === 'item_not_found' || error.code === 'invalid_arguments') return itemNotFound();
    throw error;
  }
  const { item, version } = detail;
  const access = g.grants.filter((grant) => grant.vault_item_id === id);
  const who = select(memberOptions(g)),
    level = select(['view', 'reveal', 'manage'].map((x) => [x, human(x)]));
  const expiry = input({ type: 'datetime-local' });
  return [
    link(path, 'text-link', icon('back'), 'All vault items'),
    box(
      'identity',
      box('file-icon large ' + item.kind, icon(kindIcon[item.kind])),
      title(2, item.title),
      p(human(item.kind))
    ),
    section(
      'Protected fields',
      item.fields.map((f) => {
        let value;
        const target = { ...itemArgs, field: f.name };
        return box(
          'vault-field',
          small(human(f.name)),
          el('strong', { class: 'masked' }, mask(f)),
          box(
            'actions',
            action('Reveal ' + human(f.name), {
              name: 'vault.reveal',
              version,
              args: () => target,
              submit: 'Reveal',
              fields: () => [p('Show this value once? Kinthread records the reveal in group activity.')],
              after: (result) => {
                const d = modal(human(f.name), box('clear-value', result.value));
                d.append(btn('Done', () => d.close(), 'primary'));
                // A browser history entry must never restore a revealed value.
                const forget = () => d.remove();
                window.addEventListener('pagehide', forget, { once: true });
                d.addEventListener(
                  'close',
                  () => {
                    window.removeEventListener('pagehide', forget);
                    refreshSaved();
                  },
                  { once: true }
                );
              }
            }),
            action('Edit ' + human(f.name), {
              name: 'vault.item.update', reason: restriction('manage_vault_access'),
              version,
              submit: 'Save value',
              fields: () => [
                field(
                  'New value',
                  (value = input({ type: 'password', required: true, maxlength: 400, autocomplete: 'off' }))
                )
              ],
              args: () => ({ ...target, value: value.value, expected_object_version: item.version })
            })
          )
        );
      })
    ),
    section(
      'Access',
      access.length
        ? access.map((gr) =>
            box(
              'grant-row',
              box(
                'row-copy',
                el('strong', {}, memberName(g, gr.person_id)),
                small(human(gr.level) + ' · ' + human(gr.status)),
                gr.status === 'revoked'
                  ? gr.revoked_at && small('Revoked ' + stamp(gr.revoked_at))
                  : small(gr.expires_at ? 'Expires ' + stamp(gr.expires_at) : 'No expiry')
              ),
              gr.status === 'active' &&
                action('Revoke', {
                  name: 'vault.access.revoke', reason: restriction('manage_vault_access'),
                  version,
                  args: () => ({ ...args, grant_id: gr.grant_id }),
                  fields: () => [p('Revoke ' + memberName(g, gr.person_id) + '’s ' + gr.level + ' access?')]
                })
            )
          )
        : p('No grants for this item.')
    ),
    section(
      'Grant access',
      editForm({
        name: 'vault.access.grant', reason: restriction('manage_vault_access'),
        version,
        submit: 'Grant access',
        fields: [
          field('Member', who),
          field('Access level', level),
          field('Expiry in Pacific time (optional)', expiry)
        ],
        args: () => ({
          ...itemArgs,
          person_id: who.value,
          level: level.value,
          expires_at: localInstant(expiry.value)
        })
      })
    )
  ];
}

export async function notePage(g, restriction) {
  const args = { group_id: g.group_id };
  const [{ note, version }, { versions }] = await Promise.all([
    call('notes.get', args),
    call('notes.history', args)
  ]);
  const text = el('textarea', { rows: 5, maxlength: 8000 }, note.text);
  const initialText = text.value;
  const draft = () => text.value.trim() ? text.value : '';
  const count = small('');
  const updateCount = () => { count.textContent = text.value.length + ' / 8000 characters'; };
  text.oninput = updateCount;
  updateCount();
  return [
    box('note-meta', icon('pin'), small('Pinned')),
    editForm({
      name: 'notes.update',
      version,
      dirty: () => text.value !== initialText && draft() !== note.text,
      submit: 'Save note', submitIcon: 'check', reason: restriction('edit_care_note'),
      confirm: payload => payload.text.trim().length > 0 || confirmClear(),
      fields: [field('Care note', text), count, small(memberName(g, note.updated_by) + ' · ' + stamp(note.updated_at))],
      args: () => ({ ...args, text: draft(), expected_object_version: note.version })
    }),
    el('details', {class: 'section note-history'}, el('summary', {}, 'Version history'),
      versions
        .slice()
        .reverse()
        .map((v) =>
          box('history-row', box('row-copy', el('strong', {}, 'Version ' + v.version),
            small(memberName(g, v.person_id) + ' · ' + stamp(v.at)), p(v.text)))
        )
    )
  ];
}

export async function checklistPage(g, restriction) {
  const args = { group_id: g.group_id },
    { items, version } = await call('checklist.list', args);
  const visible = items.filter((i) => i.status !== 'removed');
  const text = input({ required: true, maxlength: 400 }),
    assignee = select([['', 'Unassigned'], ...memberOptions(g)]),
    due = input({ type: 'datetime-local' });
  const dueField = field('Due in Pacific time (optional)', due);
  const warning = el('small', {id: 'due-warning', role: 'status'});
  due.setAttribute('aria-describedby', warning.id);
  dueField.append(warning);
  due.oninput = () => {
    try {
      warning.textContent = isPast(localInstant(due.value)) ? 'This due time is earlier than now.' : '';
    } catch (error) {
      warning.textContent = error.message;
    }
  };
  return [
    visible.length
      ? box(
          'check-items',
          visible.map((i) =>
            box(
              'check-row',
              box(
                'row-copy',
                el('strong', { class: i.status === 'done' ? 'completed' : '' }, i.text),
                small(
                  [
                    human(i.status),
                    i.status !== 'done' && isPast(i.due_at) && 'Past due',
                    i.assignee ? memberName(g, i.assignee) : 'Unassigned',
                    i.due_at && stamp(i.due_at)
                  ]
                    .filter(Boolean)
                    .join(' · ')
                )
              ),
              box(
                'actions',
                ...[i.status === 'done' ? 'reopen' : 'complete', 'remove'].map((op) =>
                  action(
                    human(op),
                    {
                      name: 'checklist.' + op, reason: restriction('edit_care_note'),
                      version,
                      args: () => ({ ...args, item_id: i.item_id }),
                      fields: () => [p(i.text)]
                    },
                    op === 'remove' ? 'text-button' : 'secondary'
                  )
                )
              )
            )
          )
        )
      : empty('list', 'Your checklist is clear', 'Add a task for someone in the group.'),
    section(
      'Add a task',
      editForm({
        name: 'checklist.add', reason: restriction('edit_care_note'),
        version,
        submit: 'Add task',
        fields: [field('Task', text), field('Assignee', assignee), dueField],
        args: () => {
          const task = text.value.trim();
          if (!task) throw Error('Enter a task.');
          return { ...args, text: task, assignee: assignee.value || null, due_at: localInstant(due.value) };
        }
      })
    )
  ];
}
