// Import a recipe from pasted text (morselog.recipes.import). The first step takes the text; the second shows each
// ingredient line with the food it was matched to, an amount to complete, other foods to choose from, and what found no
// match. USE THIS RECIPE opens the recipe editor filled in; nothing is saved until the recipe is saved there.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, field} from '../dialog.js';
import {num, plain, grouped, foodName} from '../format.js';
import {toRow} from '../food-list.js';
import {unitOptions, measureOf} from '../food-search.js';
import {keepDraft} from '../drafts.js';
import {openPickFood} from './add-food.js';

const EXAMPLE = 'Tomato lentil stew\nServes 4\n\n1 tbsp olive oil\n1 large onion, diced\n2 medium carrots, sliced\n1 1/2 cups cooked lentils\n1 (15 oz) can diced tomatoes\n2 cups vegetable broth\n1/2 tsp salt';

export function openImport({navigate}) {
  const m = modal({title: 'Import a recipe', cls: 'modal-import', subtitle: 'Paste the text of a recipe. Morselog reads its name, servings and ingredient lines.'});
  const text = h('textarea', {class: 'import-text', rows: '14', maxlength: '20000', 'aria-label': 'Recipe text', placeholder: EXAMPLE});
  let lines = [], found = null;

  // Reading a web page needs the internet: the field is there, and says so.
  const address = h('input', {type: 'text', class: 'text-input', inputmode: 'url', 'aria-label': 'Address of the recipe’s page', placeholder: 'https://…'}), answer = h('p', {class: 'banner banner-info import-answer', role: 'status', hidden: true});
  const fromWeb = h('form', {class: 'import-web', onsubmit: ev => { ev.preventDefault(); answer.hidden = false; answer.textContent = address.value.trim() ? 'Reading a web page is not available here. Open it in another tab, copy the recipe’s text and paste it below.' : 'Reading a web page is not available here. Paste the recipe’s text below instead.'; text.focus(); }},
    field('From a web page', address), h('button', {type: 'submit', class: 'btn'}, 'GET RECIPE'));

  function askText() {
    clear(m.body, fromWeb, answer, field('Recipe text', text), h('p', {class: 'form-note'}, 'One ingredient to a line, with its amount first: “2 cups cooked rice”.'));
    m.foot.replaceChildren(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: run}, 'FIND THE FOODS'));
    text.focus();
  }
  m.holds = () => (text.value + address.value).trim() !== '';      // while its lines are looked at, too
  async function run() {
    if (!text.value.trim()) { m.error({code: 'required', message: 'Paste a recipe first.'}); text.focus(); return; }
    m.clearError(); m.busy(true); m.el.setAttribute('aria-busy', 'true');
    try { found = await read('recipes.import', {text: text.value}); }
    catch (e) { m.error(e, undefined, e.code === 'invalid_arguments' ? 'No ingredients were found in this text.' : null); return; }
    finally { m.busy(false); m.el.setAttribute('aria-busy', 'false'); }
    lines = found.items.map(i => take({line: i.line, note: i.note, keep: true, choices: i.food ? [i, ...i.alternatives] : [], at: 0}));
    review();
  }
  // The chosen food of a line, with its amount: the one the text states, or its own serving unit to complete.
  function take(l) {
    const c = l.choices[l.at];
    return Object.assign(l, c ? {food: c.food, portions: c.portions, stored: c.energy_per_100g, unit: c.unit || (c.portions[0] ? c.portions[0].label : 'g'), amount: c.amount === null ? '' : String(c.amount)} : {food: null});
  }
  const held = l => (l.food ? measureOf(l, Number(l.amount), l.unit) : null);
  const ready = l => held(l) !== null && Number(l.amount) <= 10000;
  function review() {
    const count = h('p', {class: 'import-count', role: 'status'}), use = h('button', {type: 'button', class: 'btn btn-primary', onclick: finish}, 'USE THIS RECIPE');
    const sync = () => {
      const kept = lines.filter(l => l.keep), open = kept.filter(l => !ready(l)).length;
      count.textContent = kept.length + ' of ' + lines.length + (lines.length === 1 ? ' line' : ' lines') + ' in use' + (open ? '. ' + open + (open === 1 ? ' still needs' : ' still need') + ' a food or an amount.' : '.');
      use.disabled = !kept.length || open > 0;
      use.title = use.disabled ? 'Complete the marked lines, or leave them out' : '';
    };
    const item = l => {
      const box = h('li', {class: 'import-line'});
      const draw = () => {
        const now = ready(l) ? held(l) : null;
        box.className = 'import-line' + (!l.keep ? ' is-out' : now === null ? ' is-open' : '');
        sum.textContent = now === null ? (l.food ? 'Enter an amount' : 'No match') : num(now.grams, 1) + ' g · ' + (l.stored === null ? 'n/a' : grouped(l.stored * now.factor) + ' kcal');
        sync();
      };
      const sum = h('span', {class: 'import-sum'}), keep = h('input', {type: 'checkbox', checked: l.keep, 'aria-label': 'Use the line ' + l.line});
      keep.addEventListener('change', () => { l.keep = keep.checked; draw(); });
      const body = h('div', {class: 'import-food'});
      if (l.food) {
        const amount = h('input', {type: 'number', step: 'any', class: 'amount-input', value: l.amount, 'aria-label': 'Amount for ' + l.line});
        const unit = h('select', {class: 'unit-select', 'aria-label': 'Unit for ' + l.line, value: l.unit}, unitOptions(l).map(([v, t]) => h('option', {value: v}, t)));
        const food = h('select', {class: 'import-choice', 'aria-label': 'Food for ' + l.line, value: String(l.at)}, l.choices.map((c, i) => h('option', {value: String(i)}, foodName(c.food.name))), h('option', {value: 'other'}, 'Another food…'));
        amount.addEventListener('input', () => { l.amount = amount.value; draw(); });
        unit.addEventListener('change', () => { l.unit = unit.value; draw(); });
        food.addEventListener('change', () => {
          if (food.value === 'other') { food.value = String(l.at); pick(l, box); return; }
          l.at = Number(food.value);
          replace(take(l), box);
        });
        body.append(food, amount, unit);
      } else body.append(h('button', {type: 'button', class: 'btn btn-small', onclick: () => pick(l, box)}, icon('search', 'icon inline-icon'), 'Find the food'));
      box.append(h('label', {class: 'import-text-line'}, keep, h('span', {}, l.line)), body, sum, ...(l.note ? [h('p', {class: 'form-note'}, l.note)] : []));
      draw();
      return box;
    };
    function replace(l, box) {
      const next = item(l);
      box.replaceWith(next);
      next.querySelector('.import-choice').focus();
    }
    function pick(l, box) {
      openPickFood({title: 'Find a food', button: 'USE THIS FOOD', weighed: true, onPick: ({food, amount, unit}) => {
        l.at = l.choices.push({food, amount, unit, portions: food.portions, energy_per_100g: food.nutrients.energy ?? null}) - 1;
        replace(Object.assign(take(l), {keep: true}), box);
      }});
    }
    clear(m.body, h('div', {class: 'import-head'}, h('strong', {}, found.name || 'No name found'), h('span', {class: 'muted'}, found.servings ? num(found.servings, 2) + (found.servings === 1 ? ' serving' : ' servings') : 'No number of servings found; you can enter it next.')),
      count, h('ol', {class: 'import-lines'}, lines.map(item)),
      found.left_out.length ? h('details', {class: 'import-left'}, h('summary', {}, found.left_out.length + (found.left_out.length === 1 ? ' line' : ' lines') + ' left out as cooking steps or notes'), h('ul', {}, found.left_out.map(l => h('li', {}, l)))) : null);
    m.foot.replaceChildren(h('button', {type: 'button', class: 'btn btn-ghost', onclick: askText}, 'BACK'), h('span', {class: 'spacer'}), h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), use);
    sync();
  }
  function finish() {
    const rows = lines.filter(l => l.keep && ready(l)).map(l => toRow({food: l.food, portions: l.portions, amount: l.amount, unit: l.unit, stored: l.stored}));
    keepDraft('/foods/recipes/new', {name: found.name || '', servings: found.servings ? plain(found.servings, 4) : '1', basis: 'count', weight: '', serving_name: '', note: '', rows, based: null,
      said: 'Imported. Check the amounts and the servings, then save the recipe.'});
    m.close();
    navigate('/foods/recipes/new');
  }
  askText();
  return m;
}
