// The recipe editor, for a new recipe (/foods/recipes/new) and the next version of one (/foods/recipes/<id>/edit): the
// name, the ingredients, the servings, a note, and the nutrition of a serving while it is edited. IMPORT RECIPE reads a
// pasted recipe (morselog.recipes.import) and fills this page; nothing is saved before SAVE.
import {h, icon, link, clear} from '../dom.js';
import {read} from '../bridge.js';
import {field, select, confirm, toast} from '../dialog.js';
import {pageForms} from '../forms.js';
import {fieldProblem, changed} from '../form-problem.js';
import {num, plain, grouped, tagsOf, TAG_RULE} from '../format.js';
import {recipePage, missingRecipe} from './foods.js';
import {foodList, toRow, fromPick, toItem, rowOk} from '../food-list.js';
import {factsLabel, labelHtml, LABEL_STYLES, nutrientTables, energySplit, ofSums} from '../nutrition.js';
import {openPickFood} from '../dialogs/add-food.js';
import {openImport} from '../dialogs/import-recipe.js';
import {draftOf, keepDraft, dropDraft, showEditor} from '../drafts.js';
import {goldCard, openAnswer} from '../dialogs/answer.js';

const FEWEST = 0.1, MOST = 1000, HEAVIEST = 10000, MOST_COOKED = 100000;      // servings of a recipe, grams of a serving size (src/recipes.cjs)
const blank = () => ({name: '', servings: '1', basis: 'count', weight: '', serving_name: '', sizes: [], note: '', cooked: '', tags: '', rows: [], based: null});
const fromRecipe = r => ({name: r.name, servings: plain(r.servings, 4), basis: 'count', weight: plain(r.serving.grams, 2), serving_name: r.serving.label === 'serving' ? '' : r.serving.label, sizes: r.sizes.map(x => ({label: x.label, grams: plain(x.grams, 2)})), note: r.note, cooked: r.cooked_grams === null ? '' : plain(r.cooked_grams, 2), tags: r.tags.join(', '),
  rows: r.ingredients.map(toRow), based: r.version});

export async function recipeEditorPage(ctx) {
  const id = ctx.params.id, address = location.pathname;
  let recipe = null;
  try { if (id) recipe = (await read('recipes.get', {recipe_id: id})).recipe; }
  catch (e) { if (e.code === 'not_found') return missingRecipe(ctx); throw e; }
  if (recipe && recipe.status === 'archived') return recipePage(ctx);
  showEditor(address);
  const kept = draftOf(address), draft = kept || (recipe ? fromRecipe(recipe) : blank());
  for (const [k, v] of [['sizes', []], ['cooked', ''], ['tags', '']]) draft[k] ??= v;   // a draft from an import has none
  const touch = () => { keepDraft(address, draft); state.hidden = false; changed(node); };
  const leave = to => { dropDraft(address); return ctx.navigate(to); };
  const back = id ? '/foods/recipes/' + id : '/foods/recipes';

  const form = pageForms(async () => {
    // Reload and review: what was typed stays; the note says whether the recipe itself has changed.
    if (id) recipe = (await read('recipes.get', {recipe_id: id})).recipe; else await read('recipes.list', {});
    say(recipe && draft.based !== recipe.version ? 'This recipe is now at version ' + recipe.version + ', changed elsewhere. This page still shows your edits; saving makes version ' + (recipe.version + 1) + ' from them.'
      : 'Reloaded. Your edits are still here; save again when they look right.', !!recipe && draft.based !== recipe.version);
  })(() => node);

  // ---- fields ----
  const text = (label, value, set, attrs = {}) => {
    const el = h('input', {type: 'text', class: 'text-input', 'aria-label': label, value, ...attrs});
    el.addEventListener('input', () => { set(el.value); touch(); el.removeAttribute('aria-invalid'); });
    return el;
  };
  const name = text('Recipe name', draft.name, v => { draft.name = v; title.textContent = v.trim() || 'New recipe'; }, {maxlength: '200', placeholder: 'e.g. Sunday lentil stew'});
  const count = text('Servings in the recipe', draft.servings, v => { draft.servings = v; sync(); list.refresh(300); }, {type: 'number', step: 'any', min: '0', class: 'num-input'});
  const weight = text('Weight of one serving in grams', draft.weight, v => { draft.weight = v; sync(); list.refresh(300); }, {type: 'number', step: 'any', min: '0', class: 'num-input'});
  const label = text('Serving name', draft.serving_name, v => { draft.serving_name = v; sync(); }, {maxlength: '60', placeholder: 'serving'});
  const cooked = text('Weight of the cooked dish in grams', draft.cooked, v => { draft.cooked = v; refused = null; sync(); list.refresh(800); }, {type: 'number', step: 'any', min: '0', class: 'num-input', placeholder: 'optional'}), cookedNote = h('p', {class: 'form-note'});
  const tags = text('Tags', draft.tags, v => { draft.tags = v; }, {maxlength: '320', placeholder: 'e.g. dinner, quick'});
  const note = h('textarea', {class: 'note-input', rows: '4', maxlength: '2000', 'aria-label': 'Notes', value: draft.note, placeholder: 'Steps, swaps, where the recipe is from…'});
  note.addEventListener('input', () => { draft.note = note.value; touch(); });
  // A cooked weight that cannot be is refused once the typing has stopped, or when the field is left: "18" may become "1800".
  cooked.addEventListener('change', () => list.refresh());
  const basis = [['count', 'By number of servings'], ['weight', 'By weight']].map(([v, t]) => {
    const el = h('input', {type: 'radio', name: 'basis', value: v, checked: draft.basis === v});
    el.addEventListener('change', () => { draft.basis = v; touch(); sync(); list.refresh(); });
    return h('label', {class: 'choice'}, el, t);
  });
  const countField = field('Servings in the recipe', count), weightField = field('Weight of one serving (g)', weight), sizeNote = h('p', {class: 'form-note'});

  // ---- other serving sizes ----
  const sizeList = h('div', {class: 'size-list'});
  const moreSizes = h('input', {type: 'checkbox', role: 'switch', class: 'switch', 'aria-label': 'More serving sizes', checked: draft.sizes.length > 0});
  function drawSizes(focus) {
    clear(sizeList, draft.sizes.map((x, i) => h('div', {class: 'size-row'},
      h('input', {type: 'text', class: 'text-input', maxlength: '60', placeholder: 'e.g. cup', 'aria-label': 'Name of serving size ' + (i + 1), value: x.label, dataset: {size: i + '-label'}, oninput: e => { x.label = e.target.value; touch(); }}),
      h('input', {type: 'number', step: 'any', min: '0', class: 'num-input', 'aria-label': 'Weight of serving size ' + (i + 1) + ' in grams', value: x.grams, dataset: {size: i + '-grams'}, oninput: e => { x.grams = e.target.value; touch(); }}), h('span', {}, 'g'),
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Remove serving size ' + (i + 1), onclick: () => { draft.sizes.splice(i, 1); touch(); drawSizes(); }}, icon('close', 'icon')))),
    draft.sizes.length && draft.sizes.length < 10 ? h('button', {type: 'button', class: 'btn btn-text size-add', onclick: () => { draft.sizes.push({label: '', grams: ''}); touch(); drawSizes(true); }}, icon('plus', 'icon inline-icon'), 'ADD A SIZE') : null);
    moreSizes.checked = draft.sizes.length > 0;
    if (focus) sizeList.querySelector('.size-row:last-of-type .text-input').focus();
  }
  moreSizes.addEventListener('change', () => { draft.sizes = moreSizes.checked ? [{label: '', grams: ''}] : []; touch(); drawSizes(moreSizes.checked); });
  drawSizes();

  // ---- ingredients and live nutrition ----
  let totals = null, refused = null, whole = false, style = 'current';      // `refused`: why the cooked weight cannot be
  const styleSel = select(LABEL_STYLES, style, {'aria-label': 'Label style'});
  styleSel.addEventListener('change', () => { style = styleSel.value; sync(); });
  const labelBox = h('div', {class: 'editor-facts-label', 'aria-live': 'off'}), panel = h('div', {class: 'editor-nutrition', 'aria-live': 'off'});
  const list = foodList({rows: draft.rows, empty: 'No ingredients yet. Press ADD INGREDIENTS to search for the first one.', onChange: () => { touch(); sync(); },
    // What a recipe comes to is one sum, for this page and for the saved recipe. An unusable number of servings shows the whole recipe.
    sums: async items => {
      const n = servings(dish(list.grams())), makes = n >= FEWEST && n <= MOST ? Number(n.toPrecision(8)) : 1;
      return {...await read('recipes.preview', {ingredients: items, servings: makes, cooked_grams: cookedGrams()}), makes};
    },
    onTotals: t => { totals = t; refused = null; sync(); },
    onRefused: e => { if (e.code !== 'implausible_value') return false; refused = e.message; sync(); return true; }});
  // What the dish weighs: once cooked, when that is given, or its ingredients together.
  const cookedGrams = () => (Number(draft.cooked) > 0 && Number(draft.cooked) <= MOST_COOKED ? Number(draft.cooked) : null);
  const dish = raw => cookedGrams() ?? raw, total = () => (totals && totals.raw_grams ? dish(totals.raw_grams) : 0), weightText = grams => grouped(grams, 1) + ' g';
  // By weight, a serving of the whole recipe as the page writes it (430 g for 429.96 g) is one serving.
  const servings = (all = total()) => { const w = Number(draft.weight); return draft.basis === 'count' ? Number(draft.servings) : !(w > 0) ? 0 : Math.abs(w - all) < 0.06 ? 1 : all / w; };
  // What is wrong with the serving, or null.
  function servingProblem(all = total()) {
    const n = servings(all);
    if (draft.basis === 'count') return n >= FEWEST && n <= MOST ? null : 'Give the number of servings: at least 0.1 and at most 1,000.';
    if (!(Number(draft.weight) > 0)) return 'Enter what one serving weighs, in grams.';
    return n < 1 ? 'One serving cannot weigh more than the whole recipe, which is ' + weightText(all) + '.' : n > MOST ? 'With so small a serving the recipe would make more than 1,000. Enter a larger weight.' : null;
  }
  const unitName = () => draft.serving_name.trim() || 'serving';
  function sync() {
    countField.hidden = draft.basis !== 'count'; weightField.hidden = draft.basis !== 'weight';
    const n = servings(), wrong = total() > 0 && servingProblem(), ok = total() > 0 && !wrong;
    cookedNote.textContent = refused || (totals && totals.raw_grams ? 'The ingredients weigh ' + weightText(totals.raw_grams) + ' together.' : 'Without it, the dish weighs what its ingredients weigh.');
    cookedNote.className = refused ? 'inline-error' : 'form-note';
    cooked.setAttribute('aria-invalid', String(!!refused));
    sizeNote.textContent = !total() ? 'The weight of a serving follows from the ingredients.' : wrong ? wrong
      : draft.basis === 'count' ? 'One ' + unitName() + ' weighs ' + weightText(total() / n) + '.' : 'The recipe makes ' + num(n, 2) + ' × ' + weightText(Number(draft.weight)) + '.';
    if (refused) { for (const box of [labelBox, panel]) clear(box, h('p', {class: 'detail-empty'}, 'The nutrition appears here once the cooked weight fits the ingredients.')); return; }
    if (!totals) { for (const box of [labelBox, panel]) clear(box, h('p', {class: 'detail-empty'}, draft.rows.length ? 'Working out the nutrition…' : 'The nutrition appears here once there is an ingredient.')); return; }
    // The sums are for one of `makes` servings; until those for a new number of servings come, they are shared out here.
    const share = whole || !ok ? totals.makes : totals.makes / n;
    const amounts = ofSums(Object.fromEntries(Object.entries(totals.per_serving).map(([id, v]) => [id, v === null ? null : v * share])), totals, totals.items.length, 'ingredients');
    const pick = (v, t) => h('button', {type: 'button', class: 'seg', 'aria-pressed': String(whole === v), disabled: !v && !ok, onclick: () => { whole = v; sync(); }}, t);
    const serving = whole || !ok ? 'whole recipe (' + weightText(total()) + ')' : '1 ' + unitName() + ' (' + weightText(total() / n) + ')';
    clear(labelBox, factsLabel({title: 'Nutrition Facts', serving, amounts, style, grams: whole || !ok ? total() : total() / n}));
    clear(panel, h('div', {class: 'editor-row'}, h('div', {class: 'editor-label'}, h('strong', {}, 'Amounts for')),
      h('div', {class: 'segments', role: 'group', 'aria-label': 'Nutrition of'}, pick(false, 'One serving'), pick(true, 'Whole recipe'))),
      h('h3', {class: 'sub-title'}, 'Energy by source'), energySplit(amounts), nutrientTables(amounts, {stacked: true}));
  }

  async function copyLabel() {
    const label = labelBox.querySelector('.facts-card');
    if (!label) return toast('Add an ingredient first: there is no label yet');
    try { await navigator.clipboard.writeText(labelHtml(label)); return toast('The label is copied as HTML'); } catch { return toast('This browser does not let the page copy'); }
  }

  // ---- saving ----
  const star = args => form.submit('favorites.set', args, async () => {});
  const problem = fieldProblem(form, () => node);
  async function save() {
    const all = dish(list.grams()), n = servings(all);      // the weight as it is now; the App's sums come a moment after a change
    if (!draft.name.trim()) return problem('Give the recipe a name.', name);
    if (!draft.rows.length) return problem('Add at least one ingredient.', addBtn);
    if (!draft.rows.every(rowOk)) return problem('Every ingredient needs an amount above 0 and no more than 10,000.', list.el.querySelector('[aria-invalid="true"]'));
    if (draft.cooked !== '' && !(Number(draft.cooked) > 0 && Number(draft.cooked) <= MOST_COOKED)) return problem('The cooked dish must weigh more than 0 g and at most 100,000 g. Leave it empty if you did not weigh it.', cooked, 'invalid_amount');
    if (refused) { cookedNote.textContent = ''; return problem(refused, cooked, 'implausible_value'); }
    const words = tagsOf(draft.tags);
    if (!words) return problem(TAG_RULE, tags);
    const wrong = servingProblem(all);
    if (wrong) { sizeNote.textContent = ''; return problem(wrong, draft.basis === 'count' ? count : weight, 'invalid_amount'); }
    const sizes = draft.sizes.map(x => ({label: x.label.trim(), grams: Number(x.grams)}));
    const bad = sizes.findIndex(x => !x.label || !(x.grams > 0 && x.grams <= HEAVIEST)), box = part => sizeList.querySelector('[data-size="' + bad + '-' + part + '"]');
    if (bad >= 0) return sizes[bad].label ? problem('Enter what “' + sizes[bad].label + '” weighs: more than 0 g and at most 10,000 g.', box('grams')) : problem('Give the serving size a name and a weight, or remove it.', box('label'));
    const args = {name: draft.name, servings: Number(n.toPrecision(8)), serving_name: unitName(), sizes, note: draft.note, cooked_grams: draft.cooked === '' ? null : Number(draft.cooked), tags: words, ingredients: draft.rows.map(toItem)};
    await form.submit(id ? 'recipes.update' : 'recipes.create', id ? {recipe_id: id, ...args} : args, async r => {
      toast(id ? 'Saved ' + r.recipe.name + ' as version ' + r.recipe.version : 'Created ' + r.recipe.name);
      await leave('/foods/recipes/' + r.recipe.id);
    });
  }
  async function cancel() {
    if (draftOf(address) && !await confirm({title: 'Discard your changes?', text: id ? 'The recipe stays as it was last saved.' : 'This recipe has not been saved yet.', yes: 'Discard', no: 'Keep editing', danger: true})) return;
    await leave(back);
  }

  const title = h('h2', {class: 'card-title card-title-lg'}, draft.name.trim() || 'New recipe');
  const state = h('p', {class: 'banner banner-info editor-state', role: 'status', hidden: !kept}, 'Not saved yet.');
  const say = (message, warnIt) => { state.hidden = false; state.className = 'banner editor-state ' + (warnIt ? 'banner-warn' : 'banner-info'); state.textContent = message; };
  if (kept) say(recipe && draft.based !== recipe.version ? 'Your unsaved edits are still here, but the recipe has moved on to version ' + recipe.version + ' since you started. Saving makes version ' + (recipe.version + 1) + ' from your edits.'
    : draft.said || 'Your unsaved edits are still here.', !!recipe && draft.based !== recipe.version);
  const addBtn = h('button', {type: 'button', class: 'btn btn-text', onclick: () => openPickFood({title: 'Add Ingredients', button: 'ADD INGREDIENT', many: true, exclude: id, weighed: true,
    onPick: p => list.add(fromPick(p)), star})}, icon('plus', 'icon inline-icon'), 'ADD INGREDIENTS');
  const row = (head, hint, ...controls) => h('div', {class: 'editor-row'}, h('div', {class: 'editor-label'}, h('strong', {}, head), hint ? h('p', {}, hint) : null), h('div', {class: 'editor-control'}, controls));
  const buttons = () => h('div', {class: 'detail-actions'}, h('button', {type: 'button', class: 'btn btn-ghost', onclick: cancel}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, id ? 'SAVE CHANGES' : 'SAVE RECIPE'));
  const node = h('div', {class: 'editor-page'},
    h('h1', {class: 'page-title'}, id ? 'Edit recipe' : 'Create a recipe'),
    h('p', {class: 'page-desc'}, id ? 'Saving makes version ' + (recipe.version + 1) + '. Days logged earlier keep the version they were logged with.' : 'List what goes in and how many servings it makes; Morselog works out the rest.'),
    goldCard({picture: 'gold-recipe', title: 'Bring in recipes with Gold', text: 'Gold reads a recipe straight from its web page. Here you can paste the text of any recipe instead.'}),
    link(back, {class: 'back-link'}, icon('chevron-left', 'icon inline-icon'), id ? recipe.name : 'Custom Recipes'),
    h('section', {class: 'card editor-card'},
      h('div', {class: 'card-head'}, title, buttons()), form.el, state,
      id ? null : h('p', {class: 'editor-import'}, 'Have it written down already? ', h('button', {type: 'button', class: 'link-btn', onclick: () => openImport({navigate: ctx.navigate})}, 'IMPORT RECIPE')),
      h('hr', {class: 'divider'}),
      row('Recipe name', null, name),
      h('div', {class: 'editor-row editor-ingredients'}, h('div', {class: 'editor-label'}, h('strong', {}, 'Ingredients')), h('div', {class: 'editor-control'}, addBtn)), list.el,
      row('Serving size', 'Say how the recipe is divided: into a number of servings, or by the weight of each one.', h('div', {class: 'choices', role: 'radiogroup', 'aria-label': 'Serving size'}, basis),
        h('div', {class: 'fd-form'}, field('Serving name', label), countField, weightField), sizeNote),
      row('More serving sizes', 'Other ways to measure it, such as a cup, each with its weight.', moreSizes, sizeList),
      row('Cooked weight', 'What the finished dish weighs, if you put it on the scale. Water that boils away makes every serving lighter and 100 g of it richer.', h('span', {class: 'unit-row'}, cooked, 'g'), cookedNote),
      row('Tags', 'Words to file it under, with commas between them. Your list of recipes can be narrowed to one.', tags),
      row('Notes', null, note),
      row('Barcode and languages', null, h('button', {type: 'button', class: 'btn btn-text', onclick: () => openAnswer('barcode')}, 'ADD A BARCODE'), h('button', {type: 'button', class: 'btn btn-text', onclick: () => openAnswer('translation')}, 'ADD A TRANSLATION')), h('hr', {class: 'divider'}),
      row('Nutrition label', 'It follows the ingredients and the serving size as you change them.', h('div', {class: 'label-row'}, labelBox, h('div', {class: 'label-side'}, styleSel, h('button', {type: 'button', class: 'btn btn-text', onclick: copyLabel}, icon('copy', 'icon inline-icon'), 'COPY AS HTML')))),
      h('div', {class: 'editor-foot'}, buttons())),
    h('section', {class: 'card editor-overview'}, h('h2', {class: 'card-title card-title-lg'}, 'Every nutrient'),
      h('p', {class: 'card-desc'}, '% DV compares the amount with the U.S. label reference for a day of 2,000 kcal, not with your own targets.'), panel));
  if (draft.rows.length) list.refresh();
  sync();
  return {title: (id ? 'Edit ' + recipe.name : 'New recipe') + ' · Custom Recipes', nav: 'recipes', node, after: () => { if (!id && !kept) name.focus(); }};
}
