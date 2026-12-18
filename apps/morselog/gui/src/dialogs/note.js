// The day note: morselog.days.set_note (an empty note clears it). Text is shown with textContent only.
import {h} from '../dom.js';
import {modal, writer, toast, field, confirm} from '../dialog.js';
import {dateMedium} from '../format.js';

export function openNote({view, refresh}) {
  const m = modal({title: view.day.note ? 'Edit Day Note' : 'Add Day Note', cls: 'modal-small', subtitle: dateMedium(view.date)});
  const text = h('textarea', {class: 'note-input', rows: '7', maxlength: '2000', 'aria-label': 'Note', placeholder: 'How did the day go? Anything to remember about these meals?'});
  text.value = view.day.note || '';
  const count = h('span', {class: 'counter'});
  const sync = () => { count.textContent = text.value.length + ' / 2000'; };
  text.addEventListener('input', sync); sync();
  const w = writer(m, {reload: async () => {
    const res = await refresh();
    if (res && res.view) { const saved = res.view.day.note || ''; m.body.querySelector('.form-note').hidden = false;
      m.body.querySelector('.form-note').textContent = saved ? 'The saved note is now: “' + saved.slice(0, 200) + (saved.length > 200 ? '…' : '') + '”. Your text is kept below.' : 'There is no saved note now. Your text is kept below.'; }
  }});
  m.body.append(field('Note', text), count, h('p', {class: 'form-note', hidden: true}));
  const save = note => w.submit('days.set_note', {date: view.date, note}, async () => {
    m.close(); toast(note ? 'Note saved' : 'Note deleted'); await refresh();
  });
  m.foot.append(view.day.note ? h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: async () => {
    if (await confirm({title: 'Delete the note?', text: 'The note for ' + dateMedium(view.date) + ' will be cleared.', yes: 'Delete', danger: true})) save('');
  }}, 'DELETE NOTE') : null, h('span', {class: 'spacer'}),
  h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
  h('button', {type: 'button', class: 'btn btn-primary', onclick: () => save(text.value)}, 'SAVE NOTE'));
  text.focus();
  return m;
}
