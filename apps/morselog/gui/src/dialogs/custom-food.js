// Create or edit a custom food from a nutrition label. Values are entered per serving (as printed on a label);
// the App stores them per 100 g. Editing makes a new version; diary entries keep the version they were logged with.
import {openAnswer} from './answer.js';
import {h} from '../dom.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {CATEGORIES, NUTRIENTS, REQUIRED_NUTRIENTS} from '../meta.js';
import {num, tagsOf, TAG_RULE} from '../format.js';

export function openCustomFood({food, refresh, navigate}) {
  const editing = !!food;
  const m = modal({title: editing ? 'Edit Custom Food' : 'Create Custom Food', cls: 'modal-custom',
    subtitle: editing ? 'Saving creates version ' + (food.version + 1) + '; past diary days keep version ' + food.version + '.' : 'Enter the values for one serving, as printed on the label.'});
  const initial = {name: editing ? food.name : '', category: editing ? food.category : 'meals-sides',
    label: editing ? food.serving.label : '', grams: editing ? String(food.serving.grams) : ''};
  const name = h('input', {type: 'text', class: 'text-input', 'aria-label': 'Name', maxlength: '200', value: initial.name, placeholder: 'e.g. Trail mix with dark chocolate'});
  const category = select(CATEGORIES.map(c => [c.id, c.name]), initial.category, {'aria-label': 'Category'});
  const label = h('input', {type: 'text', class: 'text-input', 'aria-label': 'Serving label', maxlength: '120', value: initial.label, placeholder: 'e.g. 1/4 cup, 1 bar'});
  const grams = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Serving weight in grams', value: initial.grams});
  const tags = h('input', {type: 'text', class: 'text-input', maxlength: '320', 'aria-label': 'Tags', value: editing ? food.tags.join(', ') : '', placeholder: 'e.g. snack, high protein'}), had = tags.value;
  const inputs = {}, start = {};
  const box = n => {
    const v = editing && food.nutrients[n.id] !== undefined ? num(food.nutrients[n.id] * food.serving.grams / 100, 3) : '';
    start[n.id] = v;
    inputs[n.id] = h('input', {type: 'number', step: 'any', min: '0', class: 'num-input', 'aria-label': n.name + ' per serving', value: v});
    return field(n.name + ' (' + n.unit + ')' + (REQUIRED_NUTRIENTS.includes(n.id) ? ' *' : ''), inputs[n.id], {cls: 'nutrient-field'});
  };
  const required = NUTRIENTS.filter(n => REQUIRED_NUTRIENTS.includes(n.id));
  const others = NUTRIENTS.filter(n => !REQUIRED_NUTRIENTS.includes(n.id));
  const w = writer(m, {reload: () => refresh()});
  m.body.append(
    h('div', {class: 'fd-form'}, field('Name', name, {cls: 'grow'}), field('Category', category)),
    h('div', {class: 'fd-form'}, field('Serving label', label), field('Serving weight (g)', grams)),
    h('h4', {class: 'mini-title'}, 'NUTRITION PER SERVING'),
    h('div', {class: 'nutrient-grid'}, required.map(box)),
    h('details', {class: 'more-nutrients', open: editing && others.some(n => start[n.id]) ? true : null},
      h('summary', {}, 'More nutrients (optional; leave a value empty when the label does not give it)'),
      h('div', {class: 'nutrient-grid'}, others.map(box))),
    h('div', {class: 'fd-form'}, field('Tags', tags, {cls: 'grow', hint: 'Words to file it under, with commas between them'})),
    h('div', {class: 'fd-form'}, h('button', {type: 'button', class: 'link-btn', onclick: () => openAnswer('barcode')}, 'ADD A BARCODE'), h('button', {type: 'button', class: 'link-btn', onclick: () => openAnswer('translation')}, 'ADD A TRANSLATION')),
    h('p', {class: 'form-note'}, '* Required, with the name and the serving. Any other value left empty means “not reported” and never counts as zero.'));

  // A field that cannot be sent is marked where it is (what is wrong under it, aria-invalid) and nothing is sent;
  // correcting it clears its mark. The App checks the same rules.
  const requiredInputs = [name, label, grams, ...REQUIRED_NUTRIENTS.map(id => inputs[id])], fields = [...new Set([...requiredInputs, ...Object.values(inputs)])];
  function flaw(el) {
    if (el.validity.badInput) return 'Enter a number';
    if (el.value.trim() === '') return requiredInputs.includes(el) ? 'Required' : null;
    if (el === grams) return Number(el.value) > 0 && Number(el.value) <= 10000 ? null : 'More than 0 g and at most 10,000 g';
    return el.type === 'number' && Number(el.value) < 0 ? 'Cannot be below 0' : null;
  }
  function mark(el, wrong) {
    const box = el.closest('.field');
    let note = box.querySelector('.field-error');
    if (wrong && !note) box.append(note = h('span', {class: 'field-error', id: 'cf-missing-' + fields.indexOf(el)}));
    box.classList.toggle('is-missing', !!wrong);
    if (wrong) { note.textContent = wrong; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', note.id); }
    else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
    if (note) note.hidden = !wrong;
  }
  for (const el of fields) el.addEventListener('input', () => { if (el.hasAttribute('aria-invalid')) mark(el, flaw(el)); });
  const wrongFields = () => fields.filter(el => { const wrong = flaw(el); mark(el, wrong); return wrong; });

  function nutrients() {
    const out = {};
    for (const [id, el] of Object.entries(inputs)) if (el.value !== '') out[id] = Number(el.value);
    return out;
  }
  // The App weighs the values against the serving: go to the serving weight, the values stand below it.
  const send = async (tool, args, done) => { if (!await w.submit(tool, args, done) && m.el.querySelector('.form-error')?.dataset.code === 'implausible_value') grams.focus(); };
  async function save() {
    const wrong = wrongFields(), n = wrong.length, only = n === 1 ? wrong[0].getAttribute('aria-label') : '';
    if (n) {
      const empty = wrong.every(el => flaw(el) === 'Required');
      m.error({code: empty ? 'required' : 'invalid_amount', message: (empty ? 'Fill in the ' + (n === 1 ? 'field' : n + ' fields') + ' marked “Required”.'
        : n > 1 ? 'Correct the ' + n + ' fields marked in red.' : flaw(wrong[0]) === 'Cannot be below 0' ? only + ' cannot be below 0.' : 'Correct “' + only + '”: ' + flaw(wrong[0]).toLowerCase() + '.') + ' Nothing was sent.'});
      wrong[0].closest('details')?.setAttribute('open', '');
      wrong[0].focus();
      return;
    }
    const words = tagsOf(tags.value);
    if (!words) { m.error({code: 'required', message: TAG_RULE}); tags.focus(); return; }
    const serving = {label: label.value.trim(), grams: grams.value === '' ? null : Number(grams.value)};
    if (!editing) {
      return send('foods.create_custom', {name: name.value, category: category.value, serving, nutrients: nutrients(), ...(words.length ? {tags: words} : {})}, async r => {
        m.close(); toast('Created ' + r.food.name); navigate('/foods/custom/' + r.food.id);
      });
    }
    const args = {food_id: food.id};
    if (name.value !== initial.name) args.name = name.value;
    if (category.value !== initial.category) args.category = category.value;
    if (label.value !== initial.label || grams.value !== initial.grams) args.serving = serving;
    if (Object.entries(inputs).some(([id, el]) => el.value !== start[id])) args.nutrients = nutrients();
    if (tags.value !== had) args.tags = words;
    if (Object.keys(args).length === 1) { m.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}); return; }
    return send('foods.update_custom', args, async r => {
      m.close(); toast('Saved ' + r.food.name + ' as version ' + r.food.version); await refresh();
    });
  }
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, editing ? 'SAVE NEW VERSION' : 'CREATE FOOD'));
  name.focus();
  return m;
}
