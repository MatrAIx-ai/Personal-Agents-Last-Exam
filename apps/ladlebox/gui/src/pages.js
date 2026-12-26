// Ladlebox pages. Each page reads the App, renders, and performs business
// tool calls; it never keeps business state of its own.
import {read, write} from '/src/api.js';
import {h, day, longDay, time, dayTime, shortDate, calDay, money, zoneName, routeWeek, dataWeek, weekRange, countdown, picture,
  ALLERGEN_LABEL, DIET_LABEL, STATUS_LABEL, ISSUE_LABEL, REASON_LABEL, getZone} from '/src/ui.js';

const PT = 'America/Los_Angeles';
const page = (title, ...children) => h('div', {class: 'page-body', dataset: {title}}, ...children);
const statusPill = s => h('span', {class: 'pill pill-' + s}, STATUS_LABEL[s] || s);
const cutoffText = b => `${dayTime(b.cutoff_pacific, PT)} PT`;
const cutoffLocal = b => `${dayTime(b.cutoff_at)} ${zoneName(b.cutoff_at)}`;
function errorBox() { return h('p', {class: 'form-error', role: 'alert', hidden: true}); }
function showError(box, e) { box.textContent = e.message; box.hidden = false; box.scrollIntoView({block: 'nearest'}); }
// Runs an action with its button disabled; shows the business error next to the form.
async function act(button, errors, fn) {
  errors.hidden = true;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try { await fn(); } catch (e) { showError(errors, e); } finally { button.disabled = false; button.removeAttribute('aria-busy'); }
}
function allergenBadges(r) {
  const out = [];
  if (r.contains.length) out.push(h('span', {class: 'allergens'}, 'Contains: ' + r.contains.map(a => ALLERGEN_LABEL[a]).join(', ')));
  if (r.may_contain.length) out.push(h('span', {class: 'allergens may'}, 'May contain: ' + r.may_contain.map(a => ALLERGEN_LABEL[a]).join(', ')));
  return out;
}
function warningList(warnings) {
  if (!warnings.length) return null;
  return h('div', {class: 'alert warn', role: 'note'}, h('strong', {}, 'Check your box'),
    h('ul', {}, warnings.map(w => h('li', {}, w.level === 'substitution'
      ? `A substitution added ${ALLERGEN_LABEL[w.value].toLowerCase()} to a recipe in this box.`
      : w.kind === 'allergen' ? `One recipe ${w.level === 'may_contain' ? 'may contain' : 'contains'} ${ALLERGEN_LABEL[w.value].toLowerCase()}, which you exclude.`
        : 'One recipe uses an ingredient you exclude.'))));
}
function weekStrip(boxes, selected, hrefFor) {
  return h('nav', {class: 'week-strip', 'aria-label': 'Delivery weeks'},
    h('ol', {}, boxes.map(b => h('li', {}, h('a', {href: hrefFor(b), class: 'week-chip' + (b.week_id === selected ? ' selected' : ''),
      'aria-current': b.week_id === selected ? 'page' : false},
    h('span', {class: 'chip-day'}, calDay(b.delivery.date, {weekday: 'short'})),
    h('span', {class: 'chip-date'}, calDay(b.delivery.date, {month: 'short', day: 'numeric'})),
    h('span', {class: 'chip-status status-' + b.status}, STATUS_LABEL[b.status]))))));
}
function priceRows(p, {estimate = false} = {}) {
  if (!p) return null;
  const rows = [['Recipes', p.subtotal_cents], p.premium_cents ? ['Premium recipes', p.premium_cents] : null, ['Shipping', p.shipping_cents],
    p.discount_cents ? [`Discount (${p.discount_percent}%)`, -p.discount_cents] : null, p.credits_cents ? ['Credits applied', -p.credits_cents] : null].filter(Boolean);
  return h('dl', {class: 'price'}, rows.map(([k, v]) => [h('dt', {}, k), h('dd', {}, money(v))]),
    h('dt', {class: 'total'}, estimate ? 'Estimated total' : 'Total charged'), h('dd', {class: 'total'}, money(p.card_cents)));
}

// ---------------- Deliveries (W2) ----------------
export async function deliveries(ctx) {
  const boxes = (await read('boxes.list')).boxes;
  const wanted = dataWeek(ctx.query.get('week'));
  const upcoming = boxes.find(b => ['open', 'locked', 'in_transit', 'delayed'].includes(b.status)) || boxes[0];
  const sel = boxes.find(b => b.week_id === wanted) || upcoming;
  const b = (await read('box.get', {box_id: sel.box_id})).box;
  const clock = ctx.account.clock;
  const open = b.status === 'open', skipped = b.status === 'skipped';
  const errors = errorBox();
  const toggle = h('button', {type: 'button', class: skipped ? 'btn' : 'btn btn-outline'}, skipped ? 'Unskip this week' : 'Skip this week');
  toggle.addEventListener('click', () => act(toggle, errors, async () => {
    await write(skipped ? 'box.unskip' : 'box.skip', {box_id: b.box_id});
    ctx.receipt(skipped ? `Your ${calDay(b.delivery.date)} delivery is back on.` : `Skipped. You won't receive or be charged for the ${calDay(b.delivery.date)} box.`);
    ctx.rerender();
  }));
  const canSkip = open || skipped;
  const recipes = b.recipes.length ? h('ul', {class: 'mini-cards'}, b.recipes.map(r => h('li', {class: 'mini-card'}, picture(r, 'mini-dish'),
    h('div', {}, h('span', {class: 'mini-title'}, r.title), r.source === 'chefs_choice' ? h('span', {class: 'tag tag-chef'}, 'Chef\'s choice') : null))))
    : h('p', {class: 'muted'}, open ? (b.menu_published ? `No recipes chosen yet. If you don't choose, our chefs pick ${b.plan.recipes_per_week} for you at the cutoff.`
      : `The menu for this week comes out ${shortDate(b.menu_published_at)}. You can still skip or move this delivery.`) : 'No recipes for this week.');
  return page('Deliveries',
    h('div', {class: 'page-head'}, h('h1', {}, 'Upcoming deliveries'), h('p', {class: 'muted'}, `${ctx.account.plan.recipes_per_week} recipes for ${ctx.account.plan.servings} people · ${statusWord(ctx.account.status)}`)),
    weekStrip(boxes, b.week_id, x => '/deliveries?week=' + routeWeek(x.week_id)),
    h('section', {class: 'delivery-panel', 'aria-labelledby': 'delivery-title'},
      h('div', {class: 'panel-main'},
        h('div', {class: 'panel-head'}, h('h2', {id: 'delivery-title'}, longDay(b.delivery.date + 'T12:00:00Z', 'UTC')), statusPill(b.status)),
        h('p', {class: 'delivery-line'}, `${b.delivery.window_label} · ${addressLabel(ctx.account, b.delivery.address_id)}`),
        open ? h('p', {class: 'cutoff'}, h('strong', {}, `Make changes until ${cutoffText(b)}`), ` (${cutoffLocal(b)}) · ${countdown(clock, b.cutoff_at)} left`)
          : skipped ? h('p', {class: 'cutoff'}, `Skipped. You can unskip until ${cutoffText(b)}.`) : b.status === 'paused' ? h('p', {class: 'cutoff'}, 'Inside your pause.') : null,
        warningList(b.warnings),
        b.substitutions.length ? h('div', {class: 'alert info'}, b.substitutions.map(s => h('p', {}, `${s.to_name} replaces ${s.from_name.toLowerCase()} in ${s.recipe_title}`
          + (s.allergens_added.length ? ` (contains ${s.allergens_added.map(a => ALLERGEN_LABEL[a].toLowerCase()).join(', ')})` : '') + '.'))) : null,
        h('h3', {}, 'In this box'), recipes,
        errors,
        h('div', {class: 'actions'},
          open && b.menu_published ? h('a', {class: 'btn', href: '/menu/' + routeWeek(b.week_id)}, b.selection.length ? 'Edit recipes' : 'Choose recipes') : null,
          canSkip ? toggle : null,
          open ? h('a', {class: 'btn btn-outline', href: `/deliveries/${routeWeek(b.week_id)}/change`}, 'Change delivery') : null,
          h('a', {class: 'link', href: `/deliveries/${routeWeek(b.week_id)}`}, 'Delivery details'))),
      h('aside', {class: 'panel-side'}, h('h3', {}, 'Order summary'), priceRows(b.price, {estimate: !b.price?.charged}) || h('p', {class: 'muted'}, 'Nothing to pay for this week.'),
        b.price && !b.price.charged ? h('p', {class: 'fine'}, `Charged to ${ctx.account.card.brand} •••• ${ctx.account.card.last4} at the cutoff.`) : null)));
}
const statusWord = s => ({active: 'Active', paused: 'Paused', cancelled: 'Cancelled'}[s] || s);
const addressLabel = (account, id) => { const a = account.addresses.find(x => x.address_id === id); return a ? `${a.label}, ${a.line1}` : ''; };

// ---------------- Box detail ----------------
export async function box(ctx) {
  const week = dataWeek(ctx.param);
  const b = (await read('box.get', {box_id: `box-${ctx.account.account_id}-${week}`})).box;
  const steps = [['Cutoff', b.locked_at, ['locked', 'in_transit', 'delayed', 'delivered', 'lost', 'not_shipped']], ['Shipped', b.ship_at, ['in_transit', 'delayed', 'delivered', 'lost']],
    [b.status === 'lost' ? 'Lost in transit' : 'Delivered', b.status === 'lost' ? b.lost_at : b.eta, ['delivered', 'lost']]];
  const reportable = ['delivered', 'lost'].includes(b.status);
  return page(`Delivery ${calDay(b.delivery.date)}`,
    h('p', {class: 'crumbs'}, h('a', {href: '/deliveries?week=' + routeWeek(week)}, 'Deliveries'), ' / ', calDay(b.delivery.date)),
    h('div', {class: 'page-head'}, h('h1', {}, longDay(b.delivery.date + 'T12:00:00Z', 'UTC')), statusPill(b.status)),
    ['skipped', 'paused', 'not_scheduled', 'open'].includes(b.status) ? null : h('ol', {class: 'timeline'}, steps.map(([label, at, done]) =>
      h('li', {class: done.includes(b.status) ? 'done' : ''}, h('span', {class: 'dot', 'aria-hidden': 'true'}), h('strong', {}, label), h('span', {}, dayTime(at))))),
    b.late ? h('div', {class: 'alert info'}, `Arrived late, after the ${b.delivery.window_label} window.`) : null,
    warningList(b.warnings),
    b.substitutions.length ? h('section', {class: 'card'}, h('h2', {}, 'Ingredient changes'), b.substitutions.map(s => h('p', {}, `${s.recipe_title}: ${s.to_name} replaces ${s.from_name.toLowerCase()} (${s.reason})`
      + (s.allergens_added.length ? `, adding ${s.allergens_added.map(a => ALLERGEN_LABEL[a].toLowerCase()).join(', ')}` : '') + '.'))) : null,
    h('div', {class: 'two-col'},
      h('section', {class: 'card'}, h('h2', {}, 'Recipes'), b.recipes.length ? h('ul', {class: 'mini-cards'}, b.recipes.map(r => h('li', {class: 'mini-card'}, picture(r, 'mini-dish'),
        h('div', {}, h('span', {class: 'mini-title'}, r.title), h('span', {class: 'muted small'}, `${r.prep_minutes} min · ${r.calories} kcal`),
          r.source === 'chefs_choice' ? h('span', {class: 'tag tag-chef'}, 'Chef\'s choice') : null)))) : h('p', {class: 'muted'}, 'No recipes.'),
      b.short ? h('p', {class: 'fine'}, 'Not enough recipes matched your preferences this week, so the box shipped with fewer recipes and was charged for what it contained.') : null),
      h('section', {class: 'card'}, h('h2', {}, 'Delivery'), h('p', {}, `${calDay(b.delivery.date)}, ${b.delivery.window_label}`), h('p', {class: 'muted'}, addressLabel(ctx.account, b.delivery.address_id)),
        b.status === 'open' ? h('p', {}, h('a', {class: 'link', href: `/deliveries/${ctx.param}/change`}, 'Change delivery')) : null,
        h('h2', {}, 'Payment'), priceRows(b.price, {estimate: !b.price?.charged}) || h('p', {class: 'muted'}, 'Not charged.'),
        b.price?.charged ? h('p', {class: 'fine'}, `Charged ${shortDate(b.price.charged_at)} to ${ctx.account.card.brand} •••• ${ctx.account.card.last4}.`) : null)),
    b.issues.length ? h('section', {class: 'card'}, h('h2', {}, 'Reported problems'), h('ul', {class: 'plain'}, b.issues.map(i => h('li', {},
      `${ISSUE_LABEL[i.kind]}${i.recipe_title ? ' · ' + i.recipe_title : ''} · reported ${shortDate(i.reported_at)} · ${money(i.credit_cents)} credit`)))) : null,
    reportable ? h('div', {class: 'actions'}, h('a', {class: 'btn btn-outline', href: `/deliveries/${ctx.param}/report`}, 'Report a problem')) : null);
}

// ---------------- Change delivery (W2) ----------------
export async function change(ctx) {
  const week = dataWeek(ctx.param);
  const b = (await read('box.get', {box_id: `box-${ctx.account.account_id}-${week}`})).box;
  const back = '/deliveries?week=' + ctx.param;
  if (!['open', 'skipped'].includes(b.status)) {
    return page('Change delivery', h('div', {class: 'empty'}, h('h1', {}, 'This delivery can no longer be changed'),
      h('p', {}, `The cutoff was ${cutoffText(b)}.`), h('a', {class: 'btn', href: back}, 'Back to deliveries')));
  }
  const errors = errorBox();
  const form = h('form', {class: 'card form', novalidate: true});
  const options = b.delivery_options.filter(o => o.available);
  const days = [...new Set(options.map(o => o.weekday))];
  const choice = {weekday: b.delivery.weekday, window_id: b.delivery.window_id, address_id: b.delivery.address_id};
  const summary = h('div', {class: 'change-summary', 'aria-live': 'polite'});
  function update() {
    const o = b.delivery_options.find(x => x.weekday === choice.weekday && x.window_id === choice.window_id);
    summary.replaceChildren(h('p', {}, `New delivery: ${calDay(o.date)}, ${o.window_label}.`),
      o.closes_box_now ? h('p', {class: 'alert warn'}, `This day's cutoff (${dayTime(o.cutoff_pacific, PT)} PT) has passed. Choosing it locks your box now with its current recipes.`)
        : h('p', {}, `You can make changes until ${dayTime(o.cutoff_pacific, PT)} PT (${dayTime(o.cutoff_at)} ${zoneName(o.cutoff_at)}).`));
  }
  const dayGroup = h('fieldset', {class: 'choice-grid'}, h('legend', {}, 'Delivery day'), days.map(d => {
    const o = options.find(x => x.weekday === d);
    const input = h('input', {type: 'radio', name: 'weekday', value: d, checked: d === choice.weekday, onchange: () => { choice.weekday = d; update(); }});
    return h('label', {class: 'choice'}, input, h('span', {}, calDay(o.date)), o.closes_box_now ? h('small', {}, 'Locks box now') : null);
  }));
  const windows = [...new Map(options.map(o => [o.window_id, o])).values()];
  const windowGroup = h('fieldset', {class: 'choice-grid'}, h('legend', {}, 'Delivery window'), windows.map(o => h('label', {class: 'choice'},
    h('input', {type: 'radio', name: 'window', value: o.window_id, checked: o.window_id === choice.window_id, onchange: () => { choice.window_id = o.window_id; update(); }}),
    h('span', {}, o.window_label))));
  const addressSelect = h('select', {id: 'address', onchange: e => { choice.address_id = e.target.value; update(); }},
    ctx.account.addresses.map(a => h('option', {value: a.address_id, selected: a.address_id === choice.address_id}, `${a.label} · ${a.line1}, ${a.city}`)));
  const save = h('button', {type: 'submit', class: 'btn'}, 'Save delivery');
  form.append(dayGroup, windowGroup, h('div', {class: 'field'}, h('label', {for: 'address'}, 'Address'), addressSelect), summary, errors,
    h('div', {class: 'actions'}, save, h('a', {class: 'btn btn-ghost', href: back}, 'Cancel')));
  form.addEventListener('submit', e => {
    e.preventDefault();
    act(save, errors, async () => {
      const args = {box_id: b.box_id};
      if (choice.weekday !== b.delivery.weekday) args.weekday = choice.weekday;
      if (choice.window_id !== b.delivery.window_id) args.window_id = choice.window_id;
      if (choice.address_id !== b.delivery.address_id) args.address_id = choice.address_id;
      const r = await write('box.delivery.set', args);
      ctx.receipt(r.closed_now ? `Delivery moved to ${calDay(r.box.delivery.date)}. Its cutoff had passed, so the box is now locked.`
        : `Delivery moved to ${calDay(r.box.delivery.date)}, ${r.box.delivery.window_label}. Changes are open until ${cutoffText(r.box)}.`);
      ctx.go(back);
    });
  });
  update();
  return page('Change delivery', h('p', {class: 'crumbs'}, h('a', {href: back}, 'Deliveries'), ' / Change delivery'),
    h('div', {class: 'page-head'}, h('h1', {}, `Change delivery for the week of ${weekRange(week)}`), h('p', {class: 'muted'}, `Currently ${calDay(b.delivery.date)}, ${b.delivery.window_label}.`)), form);
}

// ---------------- Week menu (W1) ----------------
export async function menuIndex(ctx) {
  ctx.go('/menu/' + routeWeek(ctx.account.next_open_week), {replace: true});
  return page('Menu', h('p', {class: 'muted'}, 'Opening the menu…'));
}
const SORTS = {recommended: 'Recommended', quickest: 'Quickest', calories: 'Fewest calories'};
const FILTERS = ['all', 'family_friendly', 'vegetarian', 'quick', 'calorie_smart', 'high_protein', 'carb_smart'];
export async function menu(ctx) {
  const week = dataWeek(ctx.param);
  const boxes = (await read('boxes.list')).boxes.filter(b => ['open', 'skipped', 'locked', 'in_transit', 'delayed', 'delivered', 'paused'].includes(b.status));
  const strip = weekStrip(boxes.filter(x => Date.parse(x.delivery.date) >= Date.parse(ctx.account.clock.slice(0, 10)) - 7 * 864e5), week, x => '/menu/' + routeWeek(x.week_id));
  const boxId = `box-${ctx.account.account_id}-${week}`;
  const b = (await read('box.get', {box_id: boxId})).box;
  let menuData;
  try { menuData = await read('menu.list', {week_id: week}); } catch (e) {
    if (e.code !== 'menu_not_published') throw e;
    return page('Menu', h('div', {class: 'page-head'}, h('h1', {}, `Menu for the week of ${weekRange(week)}`)), strip,
      h('div', {class: 'empty'}, h('h2', {}, 'This menu is not out yet'), h('p', {}, `It comes out ${shortDate(b.menu_published_at)}. You can still skip or move this delivery.`),
        h('a', {class: 'btn btn-outline', href: '/deliveries?week=' + ctx.param}, 'Manage this delivery')));
  }
  const editable = b.status === 'open';
  const chosen = editable ? [...b.selection] : b.recipes.map(r => r.recipe_id);
  const saved = JSON.stringify(b.selection);
  const filter = FILTERS.includes(ctx.query.get('diet')) ? ctx.query.get('diet') : 'all';
  const sort = SORTS[ctx.query.get('sort')] ? ctx.query.get('sort') : 'recommended';
  const limit = b.plan.recipes_per_week, servings = b.plan.servings;
  const recipes = menuData.recipes.slice();
  if (sort === 'quickest') recipes.sort((a, c) => a.prep_minutes - c.prep_minutes);
  if (sort === 'calories') recipes.sort((a, c) => a.calories - c.calories);
  const shown = recipes.filter(r => filter === 'all' || r.diet_tags.includes(filter));
  const errors = errorBox();
  const grid = h('ul', {class: 'recipe-grid'});
  const rail = h('aside', {class: 'summary-rail', 'aria-label': 'Your box'});
  const byId = new Map(menuData.recipes.map(r => [r.recipe_id, r]));
  function expected() {
    const p = b.price || {subtotal_cents: 0, shipping_cents: 0, discount_percent: 0};
    const base = p.subtotal_cents;
    const premium = chosen.reduce((s, id) => s + byId.get(id).premium_surcharge_cents * servings, 0);
    const discount = Math.floor((base + premium) * (p.discount_percent || 0) / 100 + 0.5);
    return {base, premium, discount, shipping: p.shipping_cents, total: base + premium + p.shipping_cents - discount};
  }
  function drawRail() {
    const t = expected(), dirty = JSON.stringify(chosen) !== saved;
    const save = h('button', {type: 'button', class: 'btn btn-block', disabled: !editable || !dirty}, dirty ? 'Save my recipes' : 'Saved');
    save.addEventListener('click', () => act(save, errors, async () => {
      await write('box.selection.set', {box_id: boxId, recipe_ids: chosen, expected_total_cents: t.total});
      ctx.receipt(`Saved ${chosen.length} of ${limit} recipes for your ${calDay(b.delivery.date)} box.` + (chosen.length < limit ? ` Our chefs will pick the other ${limit - chosen.length} at the cutoff.` : ''));
      ctx.rerender();
    }));
    // replaceChildren would print null as text, so absent parts are filtered out.
    rail.replaceChildren(...[
      h('h2', {}, editable ? 'Your box' : 'In your box'), h('p', {class: 'muted'}, `${calDay(b.delivery.date)} · ${b.delivery.window_label}`),
      h('p', {class: 'count'}, h('strong', {}, `${chosen.length} of ${limit}`), ' recipes selected'),
      h('ol', {class: 'rail-list'}, chosen.map(id => h('li', {}, byId.get(id)?.title || ''))),
      editable && chosen.length < limit ? h('p', {class: 'fine'}, `Leave a place empty and our chefs pick for you at the cutoff, using your preferences.`) : null,
      h('dl', {class: 'price'}, h('dt', {}, `${limit} recipes × ${servings} servings`), h('dd', {}, money(t.base)),
        t.premium ? [h('dt', {}, 'Premium recipes'), h('dd', {}, money(t.premium))] : null, h('dt', {}, 'Shipping'), h('dd', {}, money(t.shipping)),
        t.discount ? [h('dt', {}, `Discount (${b.price.discount_percent}%)`), h('dd', {}, money(-t.discount))] : null,
        h('dt', {class: 'total'}, editable ? 'Box total' : 'Total'), h('dd', {class: 'total'}, money(editable ? t.total : b.price?.total_cents ?? 0))),
      editable ? h('p', {class: 'fine'}, `Edit until ${cutoffText(b)} · ${countdown(ctx.account.clock, b.cutoff_at)} left`) : h('p', {class: 'fine'}, `This box is ${STATUS_LABEL[b.status].toLowerCase()} and can no longer be changed.`),
      errors, editable ? save : null].filter(Boolean));
  }
  function card(r) {
    const on = chosen.includes(r.recipe_id), full = chosen.length >= limit;
    const btn = h('button', {type: 'button', class: on ? 'add added' : 'add', disabled: !editable || !r.available || (!on && full), 'aria-pressed': on,
      'aria-label': (on ? 'Remove ' : 'Add ') + r.title}, on ? 'Added' : !r.available ? 'Sold out' : full ? 'Box full' : 'Add');
    btn.addEventListener('click', () => {
      const i = chosen.indexOf(r.recipe_id);
      if (i >= 0) chosen.splice(i, 1); else if (chosen.length < limit) chosen.push(r.recipe_id);
      drawGrid(); drawRail();
    });
    const notFor = r.excluded_by_preferences.length ? h('p', {class: 'not-for-you'}, 'Not for you: ' + r.excluded_by_preferences.map(x => x.kind === 'allergen' ? (x.level === 'may_contain' ? 'may contain ' : 'contains ') + ALLERGEN_LABEL[x.value].toLowerCase() : 'an excluded ingredient').join(', ')) : null;
    return h('li', {class: 'recipe-card' + (on ? ' is-on' : '') + (r.available ? '' : ' is-soldout')},
      h('a', {href: `/menu/${ctx.param}?recipe=${encodeURIComponent(r.recipe_id)}${filter !== 'all' ? '&diet=' + filter : ''}${sort !== 'recommended' ? '&sort=' + sort : ''}`, class: 'card-link', 'aria-label': 'Details for ' + r.title},
        picture(r), r.premium_surcharge_cents ? h('span', {class: 'premium'}, `+${money(r.premium_surcharge_cents)} per serving`) : null),
      h('div', {class: 'card-body'}, h('h3', {}, r.title), r.subtitle ? h('p', {class: 'subtitle'}, r.subtitle) : null,
        h('p', {class: 'meta'}, `${r.prep_minutes} min · ${r.calories} kcal`),
        h('p', {class: 'tags'}, r.diet_tags.map(t => h('span', {class: 'tag'}, DIET_LABEL[t]))), allergenBadges(r), notFor),
      h('div', {class: 'card-foot'}, btn));
  }
  function drawGrid() { grid.replaceChildren(...shown.map(card)); if (!shown.length) grid.append(h('li', {class: 'muted'}, 'No recipes match this filter.')); }
  const q = (diet, s) => `/menu/${ctx.param}?` + new URLSearchParams({...(diet !== 'all' ? {diet} : {}), ...(s !== 'recommended' ? {sort: s} : {})});
  const toolbar = h('div', {class: 'menu-toolbar'},
    h('div', {class: 'filters', role: 'group', 'aria-label': 'Filter recipes'}, FILTERS.map(f => h('a', {href: q(f, sort), class: 'filter' + (f === filter ? ' on' : ''), 'aria-current': f === filter ? 'true' : false}, f === 'all' ? 'All recipes' : DIET_LABEL[f]))),
    h('label', {class: 'sort'}, 'Sort ', h('select', {onchange: e => ctx.go(q(filter, e.target.value))}, Object.entries(SORTS).map(([k, v]) => h('option', {value: k, selected: k === sort}, v)))));
  drawGrid(); drawRail();
  const detailId = ctx.query.get('recipe');
  const detail = detailId && byId.has(detailId) ? await recipeDialog(ctx, detailId, q(filter, sort)) : null;
  return page(`Menu ${calDay(b.delivery.date)}`,
    h('div', {class: 'page-head'}, h('h1', {}, `Menu for ${calDay(b.delivery.date, {weekday: 'long', month: 'long', day: 'numeric'})}`),
      h('p', {class: 'muted'}, `${menuData.recipes.length} recipes this week · choose ${limit}`)),
    strip, toolbar, warningList(b.warnings),
    h('div', {class: 'menu-layout'}, grid, rail), detail);
}
async function recipeDialog(ctx, id, closeHref) {
  const r = (await read('recipe.get', {recipe_id: id})).recipe;
  const dialog = h('dialog', {class: 'recipe-dialog', 'aria-labelledby': 'recipe-title'},
    h('div', {class: 'dialog-grid'}, picture(r, 'dish dish-large'),
      h('div', {}, h('h2', {id: 'recipe-title'}, r.title), r.subtitle ? h('p', {class: 'subtitle'}, r.subtitle) : null,
        h('p', {class: 'meta'}, `${r.prep_minutes} min · ${r.nutrition_per_serving.kcal || r.calories} kcal · ${r.nutrition_per_serving.protein_g} g protein`),
        r.description ? h('p', {}, r.description) : null,
        h('p', {class: 'tags'}, r.diet_tags.map(t => h('span', {class: 'tag'}, DIET_LABEL[t]))), allergenBadges(r),
        h('h3', {}, 'Ingredients'), h('ul', {class: 'ingredients'}, r.ingredients.map(i => h('li', {}, `${i.name}`, h('span', {class: 'muted'}, ` ${Math.round(i.grams_per_serving)} g per serving`)))),
        h('a', {class: 'btn btn-outline', href: closeHref}, 'Close'))),
    r.steps.length ? h('section', {class: 'method'}, h('h3', {}, 'How to make it'), h('ol', {}, r.steps.map(s => h('li', {}, s)))) : null);
  dialog.addEventListener('cancel', e => { e.preventDefault(); ctx.go(closeHref); });
  queueMicrotask(() => { if (dialog.isConnected) dialog.showModal(); else requestAnimationFrame(() => dialog.isConnected && dialog.showModal()); });
  return dialog;
}

// ---------------- Report a problem (W5) ----------------
export async function report(ctx) {
  const week = dataWeek(ctx.param), back = `/deliveries/${ctx.param}`;
  const b = (await read('box.get', {box_id: `box-${ctx.account.account_id}-${week}`})).box;
  if (!['delivered', 'lost'].includes(b.status)) {
    return page('Report a problem', h('div', {class: 'empty'}, h('h1', {}, 'Nothing to report yet'), h('p', {}, 'You can report a problem once your box has been delivered or marked lost.'), h('a', {class: 'btn', href: back}, 'Back to delivery')));
  }
  const errors = errorBox();
  const kinds = b.status === 'lost' ? ['lost_box'] : ['missing_ingredient', 'damaged_ingredient', 'late_delivery'];
  const kind = kinds.includes(ctx.query.get('kind')) ? ctx.query.get('kind') : kinds[0];
  const recipeId = b.recipes.some(r => r.recipe_id === ctx.query.get('recipe')) ? ctx.query.get('recipe') : b.recipes[0]?.recipe_id;
  const needsRecipe = kind.endsWith('_ingredient');
  const href = (k, rid) => `/deliveries/${ctx.param}/report?` + new URLSearchParams({kind: k, ...(k.endsWith('_ingredient') && rid ? {recipe: rid} : {})});
  const result = h('div', {class: 'card', 'aria-live': 'polite'});
  const desc = h('textarea', {id: 'desc', rows: 3, maxlength: 500, placeholder: 'What happened? (optional)'});
  const review = h('button', {type: 'button', class: 'btn'}, 'Review my credit');
  review.addEventListener('click', () => act(review, errors, async () => {
    const args = {box_id: b.box_id, kind, ...(needsRecipe ? {recipe_id: recipeId} : {})};
    const p = (await read('issue.preview', args)).preview;
    const submit = h('button', {type: 'button', class: 'btn'}, `Submit and add ${money(p.credit_cents)} credit`);
    submit.addEventListener('click', () => act(submit, errors, async () => {
      const r = await write('issue.confirm', {...args, preview_token: p.preview_token, ...(desc.value.trim() ? {description: desc.value.trim()} : {})});
      ctx.receipt(`Thanks for letting us know. ${money(r.credit_cents)} was added to your account and comes off your next charge.`);
      ctx.go(back);
    }));
    result.replaceChildren(h('h2', {}, 'Your credit'), h('p', {class: 'big'}, money(p.credit_cents)),
      h('p', {class: 'muted'}, `${ISSUE_LABEL[kind]}${p.recipe_title ? ' · ' + p.recipe_title : ''}. Report by ${dayTime(p.report_by)}.`), submit);
  }));
  return page('Report a problem', h('p', {class: 'crumbs'}, h('a', {href: back}, `Delivery ${calDay(b.delivery.date)}`), ' / Report a problem'),
    h('div', {class: 'page-head'}, h('h1', {}, 'Report a problem'), h('p', {class: 'muted'}, `${calDay(b.delivery.date)} delivery · reports are accepted for 7 days`)),
    h('div', {class: 'two-col'},
      h('section', {class: 'card form'},
        h('fieldset', {class: 'choice-list'}, h('legend', {}, 'What went wrong?'), kinds.map(k => h('a', {href: href(k, recipeId), class: 'choice-row' + (k === kind ? ' on' : ''), 'aria-current': k === kind ? 'true' : false}, ISSUE_LABEL[k]))),
        needsRecipe ? h('div', {class: 'field'}, h('label', {for: 'recipe'}, 'Which recipe?'),
          h('select', {id: 'recipe', onchange: e => ctx.go(href(kind, e.target.value))}, b.recipes.map(r => h('option', {value: r.recipe_id, selected: r.recipe_id === recipeId}, r.title)))) : null,
        h('div', {class: 'field'}, h('label', {for: 'desc'}, 'Details'), desc), errors, h('div', {class: 'actions'}, review, h('a', {class: 'btn btn-ghost', href: back}, 'Cancel'))),
      result));
}

// ---------------- Account ----------------
function accountTabs(current) {
  const tabs = [['plan', 'Plan', '/account/plan'], ['preferences', 'Food preferences', '/account/preferences'], ['billing', 'Billing & credits', '/account/billing'], ['subscription', 'Subscription', '/account/subscription']];
  return h('nav', {class: 'tabs', 'aria-label': 'Account'}, tabs.map(([id, label, href]) => h('a', {href, class: 'tab' + (id === current ? ' on' : ''), 'aria-current': id === current ? 'page' : false}, label)));
}
function accountPage(title, current, ...children) {
  return page(title, h('div', {class: 'page-head'}, h('h1', {}, 'Account')), accountTabs(current), ...children);
}

export async function plan(ctx) {
  const a = ctx.account, errors = errorBox();
  const want = {recipes_per_week: Number(ctx.query.get('recipes')) || a.plan.recipes_per_week, servings: Number(ctx.query.get('servings')) || a.plan.servings};
  const href = w => '/account/plan?' + new URLSearchParams({recipes: w.recipes_per_week, servings: w.servings});
  const changed = want.recipes_per_week !== a.plan.recipes_per_week || want.servings !== a.plan.servings;
  let preview = null, previewError = null;
  if (changed && a.status !== 'cancelled') {
    try { preview = (await read('plan.change.preview', want)).preview; } catch (e) { previewError = e.message; }
  }
  const confirm = h('button', {type: 'button', class: 'btn'}, 'Confirm plan change');
  confirm.addEventListener('click', () => act(confirm, errors, async () => {
    await write('plan.change.confirm', {...want, preview_token: preview.preview_token});
    ctx.receipt(`Your plan is now ${want.recipes_per_week} recipes for ${want.servings} people, from the ${calDay(dataWeekDate(preview))} box.`);
    ctx.go('/account/plan');
  }));
  return accountPage('Plan', 'plan',
    h('div', {class: 'two-col'},
      h('section', {class: 'card'}, h('h2', {}, 'Your plan'),
        h('p', {class: 'big'}, `${a.plan.recipes_per_week} recipes for ${a.plan.servings} people`),
        h('p', {}, `${money(a.plan.per_serving_cents)} per serving · ${money(a.plan.price_per_box_cents)} per box with ${money(a.plan.shipping_cents)} shipping`),
        h('p', {class: 'muted'}, `Deliveries on ${a.delivery_default.weekday[0].toUpperCase() + a.delivery_default.weekday.slice(1)}s, ${a.delivery_default.window_label}.`)),
      h('section', {class: 'card form'}, h('h2', {}, 'Change plan'),
        a.status === 'cancelled' ? h('p', {class: 'muted'}, 'Reactivate your subscription to change your plan.') : [
          h('fieldset', {class: 'segmented'}, h('legend', {}, 'Recipes per week'), [2, 3, 4, 5].map(n => h('a', {href: href({...want, recipes_per_week: n}), class: 'seg' + (n === want.recipes_per_week ? ' on' : ''), 'aria-current': n === want.recipes_per_week ? 'true' : false}, String(n)))),
          h('fieldset', {class: 'segmented'}, h('legend', {}, 'People'), [2, 4].map(n => h('a', {href: href({...want, servings: n}), class: 'seg' + (n === want.servings ? ' on' : ''), 'aria-current': n === want.servings ? 'true' : false}, String(n)))),
          previewError ? h('p', {class: 'form-error'}, previewError) : null,
          preview ? h('div', {class: 'preview'},
            h('dl', {class: 'price'}, h('dt', {}, 'Now'), h('dd', {}, `${money(preview.current.price_per_box_cents)} per box`), h('dt', {}, 'New'), h('dd', {}, `${money(preview.proposed.price_per_box_cents)} per box`),
              h('dt', {}, 'Starts with'), h('dd', {}, calDay(dataWeekDate(preview)))),
            preview.dropped_recipes.length ? h('div', {class: 'alert warn'}, h('strong', {}, 'These recipes will be removed:'),
              h('ul', {}, preview.dropped_recipes.flatMap(d => d.titles.map(t => h('li', {}, t))))) : null,
            errors, h('div', {class: 'actions'}, confirm, h('a', {class: 'btn btn-ghost', href: '/account/plan'}, 'Cancel'))) : h('p', {class: 'muted'}, 'Choose a different size to see the new price.')])));
}
function dataWeekDate(preview) {
  return preview.first_affected_date || (preview.first_affected_week ? mondayPlus(preview.first_affected_week) : '');
}
function mondayPlus(week) {
  const [y, n] = week.split('w').map(Number), jan4 = Date.UTC(y, 0, 4), dow = (new Date(jan4).getUTCDay() + 6) % 7;
  return new Date(jan4 - dow * 864e5 + (n - 1) * 7 * 864e5 + 3 * 864e5).toISOString().slice(0, 10);
}

export async function preferences(ctx) {
  const p = ctx.account.preferences, errors = errorBox();
  const diet = new Set(p.diet_tags), allergens = new Set(p.excluded_allergens), excluded = new Set(p.excluded_ingredients);
  const names = new Map();
  try {
    const m = await read('menu.list', {week_id: ctx.account.next_open_week});
    const details = await Promise.all(m.recipes.map(r => read('recipe.get', {recipe_id: r.recipe_id})));
    for (const d of details) for (const i of d.recipe.ingredients) names.set(i.ingredient_id, i.name);
  } catch {}
  const chips = h('div', {class: 'chip-row'}, Object.entries(DIET_LABEL).map(([k, v]) => h('label', {class: 'chip'},
    h('input', {type: 'checkbox', checked: diet.has(k), onchange: e => { e.target.checked ? diet.add(k) : diet.delete(k); }}), h('span', {}, v))));
  const boxes = h('div', {class: 'check-grid'}, Object.entries(ALLERGEN_LABEL).map(([k, v]) => h('label', {class: 'check'},
    h('input', {type: 'checkbox', checked: allergens.has(k), onchange: e => { e.target.checked ? allergens.add(k) : allergens.delete(k); }}), h('span', {}, v))));
  const list = h('ul', {class: 'token-list'});
  const drawList = () => list.replaceChildren(...[...excluded].map(id => h('li', {class: 'token'}, names.get(id) || 'Excluded ingredient',
    h('button', {type: 'button', class: 'token-x', 'aria-label': 'Remove ' + (names.get(id) || 'ingredient'), onclick: () => { excluded.delete(id); drawList(); }}, '×'))));
  drawList();
  const picker = h('select', {id: 'ingredient'}, h('option', {value: ''}, 'Add an ingredient to avoid…'),
    [...names.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => h('option', {value: id}, n)));
  picker.addEventListener('change', () => { if (picker.value) { excluded.add(picker.value); picker.value = ''; drawList(); } });
  const save = h('button', {type: 'submit', class: 'btn'}, 'Save preferences');
  const form = h('form', {class: 'card form'}, h('h2', {}, 'Diet'), h('p', {class: 'muted'}, 'Used to rank recipes when our chefs choose for you.'), chips,
    h('h2', {}, 'Allergens to avoid'), h('p', {class: 'muted'}, 'Recipes that contain or may contain these are never chosen for you.'), boxes,
    h('h2', {}, 'Ingredients to avoid'), list, h('div', {class: 'field'}, h('label', {for: 'ingredient', class: 'sr-only'}, 'Add an ingredient to avoid'), picker),
    errors, h('div', {class: 'actions'}, save));
  form.addEventListener('submit', e => {
    e.preventDefault();
    act(save, errors, async () => {
      const r = await write('preferences.update', {diet_tags: [...diet], excluded_allergens: [...allergens], excluded_ingredients: [...excluded]});
      const n = r.open_boxes_with_warnings.length;
      ctx.receipt('Preferences saved.' + (n ? ` ${n} upcoming box${n === 1 ? ' has' : 'es have'} recipes that no longer fit; check them before the cutoff.` : ''), n ? 'warn' : 'success');
      ctx.rerender();
    });
  });
  return accountPage('Food preferences', 'preferences', h('p', {class: 'muted'}, `Last updated ${shortDate(p.updated_at)}.`), form);
}

export async function billing(ctx) {
  const bill = await read('billing.list', {limit: 26});
  const errors = errorBox();
  const code = h('input', {id: 'code', name: 'code', autocomplete: 'off', placeholder: 'Enter code', maxlength: 40, required: true});
  const apply = h('button', {type: 'submit', class: 'btn'}, 'Apply');
  const form = h('form', {class: 'inline-form'}, h('label', {for: 'code', class: 'sr-only'}, 'Promo code'), code, apply);
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!code.value.trim()) return showError(errors, new Error('Enter a code.'));
    act(apply, errors, async () => {
      const r = (await write('promo.redeem', {code: code.value.trim()})).redeemed;
      ctx.receipt(r.kind === 'fixed_credit' ? `Code applied: ${money(r.amount_cents)} credit added.` : `Code applied: ${r.percent}% off your next ${r.boxes} boxes.`);
      ctx.rerender();
    });
  });
  const source = c => c.source.kind === 'issue' ? ISSUE_LABEL[c.reason] || 'Problem report' : c.source.kind === 'promo' ? 'Promo code' : 'Courtesy credit';
  return accountPage('Billing & credits', 'billing',
    h('div', {class: 'two-col'},
      h('section', {class: 'card'}, h('h2', {}, 'Credit balance'), h('p', {class: 'big'}, money(bill.credit_balance_cents)),
        h('p', {class: 'muted'}, 'Credits come off your next charges automatically, oldest first.')),
      h('section', {class: 'card'}, h('h2', {}, 'Promo code'), form, errors,
        bill.discounts.length ? h('ul', {class: 'plain'}, bill.discounts.map(d => h('li', {}, `${d.label} · added ${shortDate(d.created_at)}`))) : null)),
    h('section', {class: 'card'}, h('h2', {}, 'Payment method'), h('p', {}, `${ctx.account.card.brand} ending in ${ctx.account.card.last4}`)),
    h('section', {class: 'card'}, h('h2', {}, 'Order history'),
      bill.charges.length ? h('table', {class: 'table'}, h('thead', {}, h('tr', {}, ['Charged', 'Delivery week', 'Box total', 'Credits', 'Paid'].map(x => h('th', {scope: 'col'}, x)))),
        h('tbody', {}, bill.charges.map(c => h('tr', {}, h('td', {}, shortDate(c.charged_at)), h('td', {}, h('a', {href: '/deliveries/' + routeWeek(c.week_id)}, weekRange(c.week_id))),
          h('td', {}, money(c.total_cents)), h('td', {}, c.credits_cents ? money(-c.credits_cents) : '—'), h('td', {}, money(c.card_cents)))))) : h('p', {class: 'muted'}, 'No charges yet.'),
      bill.charges_total > bill.charges.length ? h('p', {class: 'fine'}, `Showing the latest ${bill.charges.length} of ${bill.charges_total} charges.`) : null),
    bill.credits.length ? h('section', {class: 'card'}, h('h2', {}, 'Credits'), h('table', {class: 'table'},
      h('thead', {}, h('tr', {}, ['Added', 'Reason', 'Amount', 'Remaining'].map(x => h('th', {scope: 'col'}, x)))),
      h('tbody', {}, bill.credits.map(c => h('tr', {}, h('td', {}, shortDate(c.created_at)), h('td', {}, source(c)), h('td', {}, money(c.amount_cents)), h('td', {}, money(c.remaining_cents))))))) : null);
}

export async function subscription(ctx) {
  const a = ctx.account, errors = errorBox();
  const weeks = Math.min(Math.max(Number(ctx.query.get('weeks')) || 2, 1), a.policies.pause_max_weeks);
  let body;
  if (a.status === 'cancelled') {
    const go = h('button', {type: 'button', class: 'btn'}, `Reactivate at ${money(a.plan.price_per_box_cents)} per box`);
    go.addEventListener('click', () => act(go, errors, async () => {
      const r = await write('subscription.reactivate', {expected_price_per_box_cents: a.plan.price_per_box_cents});
      ctx.receipt(`Welcome back! Your first box is the week of ${weekRange(r.first_box_id.split('-').pop())}.`);
      ctx.go('/deliveries');
    }));
    body = h('section', {class: 'card'}, h('h2', {}, 'Your subscription is cancelled'), h('p', {}, `Restart your ${a.plan.recipes_per_week}-recipe plan for ${a.plan.servings} people. Price includes shipping.`), errors, go);
  } else if (a.status === 'paused') {
    const resume = h('button', {type: 'button', class: 'btn'}, 'Resume deliveries now');
    resume.addEventListener('click', () => act(resume, errors, async () => {
      await write('subscription.resume', {});
      ctx.receipt('Your deliveries are back on.');
      ctx.rerender();
    }));
    body = h('section', {class: 'card'}, h('h2', {}, 'Deliveries are paused'), h('p', {}, `Paused through the week of ${weekRange(a.pause.until_week)}.`), errors, resume);
  } else {
    const pause = h('button', {type: 'button', class: 'btn btn-outline'}, `Pause for ${weeks} week${weeks === 1 ? '' : 's'}`);
    pause.addEventListener('click', () => act(pause, errors, async () => {
      const r = await write('subscription.pause', {weeks});
      ctx.receipt(`Paused. No boxes from the week of ${weekRange(r.pause.from_week)} through the week of ${weekRange(r.pause.until_week)}.`);
      ctx.rerender();
    }));
    body = h('section', {class: 'card'}, h('h2', {}, 'Take a break'), h('p', {}, 'Pause your deliveries for up to ' + a.policies.pause_max_weeks + ' weeks. Boxes past their cutoff still ship.'),
      h('div', {class: 'field'}, h('label', {for: 'weeks'}, 'Pause for'), h('select', {id: 'weeks', onchange: e => ctx.go('/account/subscription?weeks=' + e.target.value, {replace: true})},
        Array.from({length: a.policies.pause_max_weeks}, (_, i) => h('option', {value: i + 1, selected: i + 1 === weeks}, `${i + 1} week${i ? 's' : ''}`)))), errors, pause);
  }
  return accountPage('Subscription', 'subscription',
    h('section', {class: 'card'}, h('h2', {}, 'Status'), h('p', {class: 'big'}, statusWord(a.status)), h('p', {class: 'muted'}, `Member since ${shortDate(a.member_since)}`)),
    body,
    a.status !== 'cancelled' ? h('p', {}, h('a', {class: 'link danger', href: '/account/subscription/cancel'}, 'Cancel subscription')) : null);
}

// ---------------- Cancel (W4) ----------------
export async function cancel(ctx) {
  const step = ['reason', 'offers', 'confirm'].includes(ctx.query.get('step')) ? ctx.query.get('step') : 'reason';
  const reason = REASON_LABEL[ctx.query.get('reason')] ? ctx.query.get('reason') : null;
  if (ctx.account.status === 'cancelled') {
    return accountPage('Cancel', 'subscription', h('div', {class: 'empty'}, h('h2', {}, 'Your subscription is already cancelled'), h('a', {class: 'btn', href: '/account/subscription'}, 'Back to subscription')));
  }
  const p = (await read('subscription.cancel.preview')).preview;
  const errors = errorBox();
  const href = (s, r = reason) => '/account/subscription/cancel?' + new URLSearchParams({step: s, ...(r ? {reason: r} : {})});
  const steps = h('ol', {class: 'steps'}, [['reason', 'Reason'], ['offers', 'Before you go'], ['confirm', 'Confirm']].map(([id, label]) => h('li', {class: id === step ? 'on' : ''}, label)));
  let body;
  if (step === 'reason' || !reason) {
    body = h('section', {class: 'card form'}, h('h2', {}, 'Why are you cancelling?'),
      h('div', {class: 'choice-list'}, p.reasons.map(r => h('a', {href: href('offers', r), class: 'choice-row' + (r === reason ? ' on' : '')}, REASON_LABEL[r]))),
      h('a', {class: 'btn btn-ghost', href: '/account/subscription'}, 'Keep my subscription'));
  } else if (step === 'offers') {
    body = h('section', {class: 'card'}, h('h2', {}, 'Before you go'),
      p.offers.length ? h('ul', {class: 'offers'}, p.offers.map(o => {
        const take = h('button', {type: 'button', class: 'btn'}, 'Take this offer');
        take.addEventListener('click', () => act(take, errors, async () => {
          await write('subscription.cancel.confirm', {preview_token: p.preview_token, reason, choice: {kind: 'offer', offer_id: o.offer_id}});
          ctx.receipt(`${o.title} applied. Your subscription stays active.`);
          ctx.go('/account/subscription');
        }));
        return h('li', {class: 'offer'}, h('strong', {}, o.title), h('span', {class: 'muted'}, `Valid until ${shortDate(o.valid_until)}`), take);
      })) : h('p', {class: 'muted'}, 'There are no offers available for your account right now.'),
      errors,
      h('div', {class: 'actions'}, h('a', {class: 'btn btn-outline', href: href('confirm')}, 'No thanks, continue'), h('a', {class: 'btn btn-ghost', href: '/account/subscription'}, 'Keep my subscription')));
  } else {
    const confirm = h('button', {type: 'button', class: 'btn btn-danger'}, 'Cancel subscription');
    confirm.addEventListener('click', () => act(confirm, errors, async () => {
      await write('subscription.cancel.confirm', {preview_token: p.preview_token, reason, choice: {kind: 'cancel'}});
      ctx.receipt(p.boxes_still_shipping.length ? `Your subscription is cancelled. Your last box arrives ${calDay(p.boxes_still_shipping.at(-1).delivery_date)}.` : 'Your subscription is cancelled.');
      ctx.go('/account/subscription');
    }));
    body = h('section', {class: 'card'}, h('h2', {}, 'Confirm cancellation'),
      p.boxes_still_shipping.length ? [h('p', {}, 'These boxes are already past their cutoff, so they will still arrive and be charged:'),
        h('ul', {class: 'plain'}, p.boxes_still_shipping.map(x => h('li', {}, `${calDay(x.delivery_date)} · ${money(x.total_cents)}`)))] : h('p', {}, 'No more boxes will arrive or be charged.'),
      h('p', {class: 'muted'}, `Reason: ${REASON_LABEL[reason]}`), errors,
      h('div', {class: 'actions'}, confirm, h('a', {class: 'btn btn-ghost', href: '/account/subscription'}, 'Keep my subscription')));
  }
  return accountPage('Cancel subscription', 'subscription', steps, body);
}

export async function notFound() {
  return page('Page not found', h('div', {class: 'empty'}, h('h1', {}, 'We couldn\'t find that page'), h('a', {class: 'btn', href: '/deliveries'}, 'Go to deliveries')));
}
export function footer(account) {
  return h('footer', {class: 'footer'}, h('p', {}, `Ladlebox · times shown in ${account.timezone.replace('_', ' ').split('/').pop()} time unless marked PT · cutoffs are 11:59 PM Pacific, ${account.policies.cutoff_rule.split(', ')[1]}`));
}
