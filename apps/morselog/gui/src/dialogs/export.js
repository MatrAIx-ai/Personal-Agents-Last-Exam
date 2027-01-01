// Export to CSV: morselog.reports.export returns the text; the page saves it as a file or copies it.
import {h, icon} from '../dom.js';
import {read} from '../bridge.js';
import {modal, field, select, toast} from '../dialog.js';
import {NUTRIENTS} from '../meta.js';
import {isDate} from '../format.js';

// The nutrients of a printed food label.
const LABEL = ['energy', 'protein', 'carbs', 'fiber', 'sugars', 'added_sugars', 'fat', 'saturated', 'trans', 'cholesterol', 'sodium', 'potassium', 'calcium', 'iron', 'vitamin_d'];

const KINDS = [['diary', 'Foods in the diary', 'One row for each food, with its amount and nutrients.'], ['nutrients', 'Daily nutrition', 'One row for each day with a record: totals, day status, exercise, water and the day note.'],
  ['biometrics', 'Biometrics', 'One row for each value of a reading, in the unit it was entered in.'], ['exercise', 'Exercise', 'One row for each exercise, with minutes and energy burned.']];
export const EXPORT_KINDS = KINDS.map(([id]) => id);

export function openExport({from, to, kind = 'diary'}) {
  const m = modal({title: 'Export Your Records', cls: 'modal-small modal-export', light: true, subtitle: 'A CSV file that spreadsheets open'});
  const about = h('p', {class: 'form-note'});
  const what = select(KINDS.map(([id, name]) => [id, name]), kind);
  const first = h('input', {type: 'date', value: from}), last = h('input', {type: 'date', value: to});
  const columns = select([['main', 'The main label nutrients'], ['all', 'Every nutrient']], kind === 'nutrients' ? 'all' : 'main');
  const columnField = field('Nutrient columns', columns);
  const sync = () => { about.textContent = KINDS.find(([id]) => id === what.value)[2]; columnField.hidden = what.value !== 'diary' && what.value !== 'nutrients'; };
  what.addEventListener('change', () => { columns.value = what.value === 'nutrients' ? 'all' : 'main'; sync(); });
  sync();
  m.body.append(field('What to export', what), about, h('div', {class: 'export-dates'}, field('From', first), field('To', last)), columnField);
  async function run(done) {
    m.clearError();
    if (!isDate(first.value) || !isDate(last.value)) { m.error({code: 'invalid_arguments', message: ''}, undefined, 'Choose a start and an end date.'); return; }
    const withNutrients = !columnField.hidden;
    m.busy(true);
    try {
      const out = await read('reports.export', {kind: what.value, from: first.value, to: last.value, ...(withNutrients ? {nutrients: columns.value === 'all' ? NUTRIENTS.map(n => n.id) : LABEL} : {})});
      m.busy(false);
      if (!out.rows) { m.error({code: 'nothing', message: 'There is nothing to export in that period.'}); return; }
      await done(out);
    } catch (e) { m.busy(false); m.error(e); }
  }
  const rows = out => out.rows + (out.rows === 1 ? ' row' : ' rows');
  m.foot.append(h('button', {type: 'button', class: 'btn', onclick: () => run(async out => {
    try { await navigator.clipboard.writeText(out.text); m.close(); toast('Copied ' + rows(out)); }
    catch { m.error({code: 'copy', message: 'The browser did not allow copying. Use Download instead.'}); }
  })}, 'COPY'), h('button', {type: 'button', class: 'btn btn-primary', onclick: () => run(out => {
    const url = URL.createObjectURL(new Blob(['\ufeff', out.text], {type: 'text/csv;charset=utf-8'})), a = h('a', {href: url, download: out.filename});
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    m.close();
    toast('Saved ' + out.filename + ' with ' + rows(out));
  })}, icon('download', 'icon inline-icon'), 'DOWNLOAD'));
  what.focus();
  return m;
}
