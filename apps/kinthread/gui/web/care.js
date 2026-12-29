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

// A half-filled date reads as empty, so it must not be saved as "no expiry" or "no due time".
function requireCompleteDate(control) {
  if (control.validity.badInput || control.dataset.clearedPartial) throw Error('Enter a valid date and time.');
}

// A redraw can put an earlier, partly filled date element back in place of this one.
function liveDate(control) {
  if (control.isConnected) return control;
  return document.querySelector('input[data-date-field="' + control.dataset.dateField + '"]') || control;
}

const kindIcon = { id_document: 'card', card_image: 'image', login: 'key', code: 'vault', note: 'note' };
const cardDescription = {
  'card-insurance': 'Sample Medicare health insurance card',
  'card-ssn': 'Specimen Social Security card',
  'card-bank': 'MAC ATM card'
};
const mask = (f) => '•••• ' + f.masked;
function vaultPicture(item, large = false) {
  if (item.card_asset_id) {
    return el('img', {
      class: large ? 'card-photo' : 'card-thumbnail',
      src: '/cards/' + encodeURIComponent(item.card_asset_id) + '.png',
      alt: cardDescription[item.card_asset_id] || item.title + ' photo'
    });
  }
  return box('file-icon ' + item.kind + (large ? ' large' : ''), icon(kindIcon[item.kind]));
}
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
                vaultPicture(item),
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
  const expiry = input({ type: 'datetime-local', 'data-date-field': 'expiry' });
  return [
    link(path, 'text-link', icon('back'), 'All vault items'),
    box(
      'identity',
      vaultPicture(item, true),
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
              name: 'vault.reveal', focusKey: 'reveal-' + f.name,
              version,
              recheck: async () => (await call('vault.item.get', itemArgs)).version,
              args: () => target,
              submit: 'Reveal',
              fields: () => [p('Show this value once? Kinthread records the reveal in group activity.')],
              after: (result, restoreFocus) => {
                const d = modal(human(f.name), [
                  box('clear-value', result.value), btn('Done', () => d.close(), 'primary')
                ]);
                // A browser history entry must never restore a revealed value.
                const forget = () => d.remove();
                window.addEventListener('pagehide', forget, { once: true });
                d.addEventListener(
                  'close',
                  () => {
                    window.removeEventListener('pagehide', forget);
                    refreshSaved(result, restoreFocus);
                  },
                  { once: true }
                );
              }
            }),
            action('Edit ' + human(f.name), {
              name: 'vault.item.update', focusKey: 'edit-' + f.name, reason: restriction('manage_vault_access'),
              version,
              submit: 'Save value',
              record: { key: item.version, subject: 'This vault item' },
              recheck: async (_payload, base) => {
                const fresh = await call('vault.item.get', itemArgs);
                return fresh.item.version === base ? fresh.version : null;
              },
              onReload: async () => {
                const fresh = await call('vault.item.get', itemArgs);
                const latest = fresh.item.fields.find(row => row.name === f.name) || f;
                return { version: fresh.version, record: fresh.item.version,
                  latest: [el('span', { class: 'masked' }, mask(latest)),
                    small('Version ' + fresh.item.version + '. Protected values stay hidden here.')] };
              },
              fields: () => [
                field(
                  'New value',
                  (value = input({ type: 'password', required: true, maxlength: 400, autocomplete: 'off' }))
                )
              ],
              args: (base) => ({ ...target, value: value.value, expected_object_version: base })
            })
          )
        );
      })
    ),
    section(
      'Access',
      access.length
        ? access.map((gr, index) => {
            const next = access.slice(index + 1).find(grant => grant.status === 'active');
            return box(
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
                  name: 'vault.access.revoke', focusKey: 'revoke-' + gr.grant_id,
                  focusFallback: next ? 'revoke-' + next.grant_id : 'vault.access.grant-field',
                  reason: restriction('manage_vault_access'),
                  version,
                  recheck: async () => {
                    const fresh = await call('vault.access.list', args);
                    return fresh.grants.some(x => x.grant_id === gr.grant_id && x.status === 'active') ? fresh.version : null;
                  },
                  args: () => ({ ...args, grant_id: gr.grant_id }),
                  fields: () => [p('Revoke ' + memberName(g, gr.person_id) + '’s ' + gr.level + ' access?')]
                })
            );
          })
        : p('No grants for this item.')
    ),
    section(
      'Grant access',
      editForm({
        name: 'vault.access.grant', reason: restriction('manage_vault_access'),
        version,
        recheck: async () => (await call('groups.list')).version,
        submit: 'Grant access',
        // The first member is only a default, so a draft remembers whom it was for.
        pin: [who],
        fields: [
          field('Member', who),
          field('Access level', level),
          field('Expiry in Pacific time (optional)', expiry)
        ],
        args: () => {
          const expiryField = liveDate(expiry);
          requireCompleteDate(expiryField);
          return {
            ...itemArgs,
            person_id: who.value,
            level: level.value,
            expires_at: localInstant(expiryField.value)
          };
        }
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
      record: {
        key: note.version,
        subject: 'This care note',
        committed: (result) => result.object_version,
        latest: () => [small('Version ' + note.version + ' · ' + memberName(g, note.updated_by) + ' · ' + stamp(note.updated_at)),
          el('div', { class: 'draft-latest-text', tabindex: 0 }, note.text || 'Empty note')]
      },
      recheck: async (payload) => {
        const fresh = await call('notes.get', args);
        return fresh.note.version === payload.expected_object_version ? fresh.version : null;
      },
      dirty: () => text.value !== initialText && draft() !== note.text,
      submit: 'Save note', submitIcon: 'check', reason: restriction('edit_care_note'),
      confirm: payload => payload.text.trim().length > 0 || confirmClear(),
      fields: [field('Care note', text), count, el('small', { class: 'note-byline' }, memberName(g, note.updated_by) + ' · ' + stamp(note.updated_at))],
      args: (base) => ({ ...args, text: draft(), expected_object_version: base })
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

function checklistSummary(g, item) {
  const done = item.status === 'done';
  const completion = done && item.history?.findLast(row => row.action === 'complete');
  const at = done ? (item.completed_at || completion?.at) : item.due_at;
  const person = (done && completion?.person_id) || item.assignee;
  return [
    human(item.status), !done && isPast(at) && 'Past due',
    person ? memberName(g, person) : 'Unassigned',
    at && (done ? '' : 'Due ') + stamp(at)
  ].filter(Boolean).join(' · ');
}
export async function checklistPage(g, restriction) {
  const args = { group_id: g.group_id },
    { items, version } = await call('checklist.list', args);
  const visible = items.filter((i) => i.status !== 'removed');
  const text = input({ required: true, maxlength: 400 }),
    assignee = select([['', 'Unassigned'], ...memberOptions(g)]),
    due = input({ type: 'datetime-local', 'data-date-field': 'due' });
  const dueField = field('Due in Pacific time (optional)', due);
  const warning = el('small', {id: 'due-warning', role: 'status'});
  due.setAttribute('aria-describedby', warning.id);
  dueField.append(warning);
  due.oninput = (event) => {
    try {
      warning.textContent = isPast(localInstant(event.currentTarget.value)) ? 'This due time is earlier than now.' : '';
    } catch (error) {
      warning.textContent = error.message;
    }
  };
  return [
    visible.length
      ? box(
          'check-items',
          visible.map((i, index) => {
            const neighbor = visible[index + 1] || visible[index - 1];
            return box(
              'check-row',
              box(
                'row-copy',
                el('strong', { class: i.status === 'done' ? 'completed' : '' }, i.text),
                small(checklistSummary(g, i))
              ),
              box(
                'actions',
                ...[i.status === 'done' ? 'reopen' : 'complete', 'remove'].map((op) =>
                  action(
                    human(op),
                    {
                      name: 'checklist.' + op, reason: restriction('edit_care_note'),
                      version,
                      recheck: async () => {
                        const fresh = await call('checklist.list', args);
                        return fresh.items.some(x => x.item_id === i.item_id && x.status === i.status) ? fresh.version : null;
                      },
                      focusKey: (op === 'remove' ? 'remove-' : 'toggle-') + i.item_id,
                      focusFallback: neighbor ? 'toggle-' + neighbor.item_id : 'checklist.add',
                      args: () => ({ ...args, item_id: i.item_id }),
                      fields: () => [p(i.text)]
                    },
                    op === 'remove' ? 'text-button' : 'secondary'
                  )
                )
              )
            );
          })
        )
      : empty('list', 'Your checklist is clear', 'Add a task for someone in the group.'),
    section(
      'Add a task',
      editForm({
        name: 'checklist.add', reason: restriction('edit_care_note'),
        version,
        recheck: async () => (await call('groups.list')).version,
        submit: 'Add task',
        fields: [field('Task', text), field('Assignee', assignee), dueField],
        args: () => {
          const task = text.value.trim();
          if (!task) throw Error('Enter a task.');
          const dueField = liveDate(due);
          requireCompleteDate(dueField);
          return { ...args, text: task, assignee: assignee.value || null, due_at: localInstant(dueField.value) };
        }
      })
    )
  ];
}
