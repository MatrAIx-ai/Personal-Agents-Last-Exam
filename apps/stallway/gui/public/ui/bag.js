import {recent} from '/ui/me.js';
import {isId, mustBe, tidy, notes} from '/ui/browse.js';
import {el, staying, read, known, later, allStores, mark, stars, dialog, field, write, act, link, path, go, pic, icon, price, money, when, count, options, toast, refresh, empty, crumb, alertBox, returnWords, refusal, reread, session, can, older, taking} from '/ui/kit.js';
// The bag and the checkout. Every store in the bag is a separate order with its own shipping, code, tax and payment.
export const line = (k, v, cls) => el('div', {class: 'sum' + (cls ? ' ' + cls : '')}, el('dt', {}, k), el('dd', {}, v));
export const moneyList = (m, extra = {}) => el('dl', {class: 'sums'}, line('Items', money(m.items_cents)), m.discount_cents > 0 && line('Code' + (extra.code ? ' ' + extra.code : ''), money(-m.discount_cents), 'good'), line('Shipping' + (extra.method ? ', ' + extra.method : ''), m.shipping_cents ? money(m.shipping_cents) : 'Free'), m.oversize_fee_cents > 0 && line('Large item fee', money(m.oversize_fee_cents)), line('Tax' + (m.tax_rate_percent ? ', ' + m.tax_rate_percent + '%' : ''), money(m.tax_cents)), line('Total', money(m.total_cents), 'total'),
  m.store_credit_cents > 0 && line('Store credit', money(-m.store_credit_cents), 'good'), m.stallway_credit_cents > 0 && line('Stallway credit', money(-m.stallway_credit_cents), 'good'), (m.store_credit_cents > 0 || m.stallway_credit_cents > 0) && line('Card', money(m.card_cents), 'total'));
const itemPrice = i => el('p', {class: 'price'}, el('strong', {class: i.on_sale ? 'cut' : ''}, price(i.unit_price_cents)), i.on_sale && el('s', {}, price(i.regular_price_cents)));

// One press puts a thing in the bag when there is nothing to choose; otherwise its page opens to choose.
const quickAdd = p => !can('bag.add') ? null : p.sizes.length || p.colors.length > 1 || p.price_from_cents !== p.price_to_cents ? link('product/' + p.product_id, {class: 'button acc-pill'}, 'Choose options') : act('Add to bag', async () => { const {product} = await read('products.get', {id: p.product_id}); if (product.variants.length > 1) return go('product/' + p.product_id); await write('bag.add', {id: product.variants[0].variant_id, quantity: 1}); taking(); toast('Added to your bag'); refresh(); }, {class: 'button acc-pill', 'aria-label': 'Add to bag: ' + p.title});
// Up to five things in stock that are not in the bag, from the first store in it: one read, after the bag is shown.
async function others(b) {
  const inBag = new Set(b.stores.flatMap(s => s.items.map(i => i.product_id))), first = b.stores[0], rows = (await known('products.search', {store_id: first.store_id, in_stock: true, limit: 12})).products.filter(p => !inBag.has(p.product_id)).slice(0, 5);
  return rows.length > 0 && el('section', {class: 'bag-more'}, el('h2', {}, 'More from ' + first.store_name), rows.map(p => el('article', {class: 'more-item'}, link('product/' + p.product_id, {class: 'thumb', tabindex: '-1', 'aria-hidden': 'true'}, pic(p.picture, '')), el('span', {}, link('product/' + p.product_id, {class: 'acc-title'}, el('strong', {}, p.title)), quickAdd(p)), el('span', {class: 'price'}, el('strong', {class: p.sale_percent ? 'cut' : ''}, (p.price_from_cents !== p.price_to_cents ? 'From ' : '') + price(p.price_from_cents)), p.sale_percent && el('s', {}, price(p.regular_from_cents))))));
}
// The other colors and sizes are read when they are asked for.
async function change(i) {
  const here = staying(), p = (await read('products.get', {id: i.product_id})).product; if (!here()) return; const rows = p.variants.filter(v => v.variant_id === i.variant_id || v.stock > 0);
  dialog('Change option', el('div', {class: 'fields'}, el('p', {class: 'soft'}, rows.length > 1 ? i.title : 'Nothing else of this is in stock.'), field('Color and size', el('select', {name: 'option'}, rows.map(v => el('option', {value: v.variant_id, selected: v.variant_id === i.variant_id}, options(v)))))), async f => { if (f.get('option') !== i.variant_id) await write('bag.update', {id: i.variant_id, new_id: f.get('option')}); refresh(); });
}

// Quick presses on + and − add up. The number follows the finger, what is asked for last is stored, and the page is drawn again after a short rest.
// `wanted` holds a quantity until a page is drawn that was read after it was stored; `rows` are the controls of the rows on the screen.
const wanted = new Map(), rows = new Map();
async function step(i, by, button) {
  const id = i.variant_id, w = wanted.get(id) || {n: i.quantity, running: false, rest: null, version: null}, n = by < 0 ? Math.max(1, w.n - 1) : Math.max(w.n, Math.min(10, i.stock, w.n + 1)); if (n === w.n) return;
  if (by < 0 && n === 1) taking(); // The same place is about to say "Remove".
  w.n = n; wanted.set(id, w); rows.get(id)?.(n); clearTimeout(w.rest); w.rest = null; if (w.running) return; w.running = true; const tell = refusal(button); button.closest('[data-store-id]')?.querySelector('[data-errors]')?.replaceChildren();
  let kept = i.quantity; try { let stored; while (stored !== w.n) { stored = w.n; w.version = (await write('bag.update', {id, quantity: stored})).version; kept = stored; } }
  catch (e) {
    if (e.gone) return wanted.delete(id); if (e.lost) { w.running = false; w.n = kept; rows.get(id)?.(kept); if (!w.version) wanted.delete(id); tell(e); return; }
    wanted.delete(id); if (e.code !== 'stale_version' || e.told) await reread(e.message, button); return; }
  w.running = false; w.rest = setTimeout(() => { w.rest = null; if (document.querySelector('main').dataset.route === 'bag') refresh(); else wanted.delete(id); }, 400);
}
addEventListener('reread', () => { for (const w of wanted.values()) clearTimeout(w.rest); wanted.clear(); }); // Somebody else changed something: what is stored counts.
addEventListener('drawn', () => { for (const [id, w] of wanted) { const seen = session.shown.seen; if (!w.running && !w.rest && (!seen || !older(seen, w.version))) wanted.delete(id); else rows.get(id)?.(w.n); } });
// What was chosen at a checkout is there again after a look at the bag.
const chosen = new Map();

export async function bag() {
  const b = await read('bag.get');
  for (const id of [...chosen.keys()]) if (!b.stores.some(s => s.store_id === id)) chosen.delete(id);
  if (!b.stores.length) return [el('h1', {class: 'hidden'}, 'Bag'), empty('Your bag is empty', 'Things you add from any store wait here.', link('search', {class: 'button primary'}, 'Look around'))];
  const cards = b.stores.map(s => {
    let busy = false; // Each store has its own.
    const errors = el('div', {'data-errors': true}), away = s.problems.filter(x => x.code === 'no_delivery');
    const run = async f => { if (busy) return; busy = true; const tell = refusal(errors); errors.replaceChildren(); try { await f(); refresh(); } catch (e) { tell(e); } finally { busy = false; } };
    const code = el('input', {name: 'code', placeholder: 'Discount code', 'aria-label': 'Discount code for ' + s.store_name, autocomplete: 'off', maxlength: 40});
    return el('section', {class: 'bag-store', 'data-store-id': s.store_id}, el('div', {class: 'bag-head'}, link('store/' + s.store_id, {class: 'store-line'}, mark(s.store_name), el('span', {}, el('h2', {}, s.store_name), later('rate-' + s.store_id, async () => { const x = (await allStores()).get(s.store_id); return stars(x); }))), s.free_shipping_away_cents > 0 && el('p', {class: 'soft'}, money(s.free_shipping_away_cents) + ' more for free ' + s.method.name.toLowerCase() + ' shipping'), s.free_shipping_away_cents === null && s.money.shipping_cents === 0 && el('p', {class: 'good-text'}, icon('check'), 'Free shipping')),
      s.items.map(i => { const problem = s.problems.find(x => x.variant_id === i.variant_id), number = el('span', {'aria-label': 'Quantity'}, String(i.quantity)), most = Math.min(10, i.stock);
        const fewer = el('button', {type: 'button', 'aria-label': i.quantity === 1 ? 'Remove ' + i.title : 'One fewer', 'data-repeat': i.quantity > 1 && 'yes', onclick: () => i.quantity === 1 && !wanted.has(i.variant_id) ? run(() => write('bag.remove', {id: i.variant_id}).then(taking)) : step(i, -1, fewer)}, icon(i.quantity === 1 ? 'trash' : 'minus')), more = el('button', {type: 'button', 'aria-label': 'One more', 'data-repeat': 'yes', disabled: i.quantity >= most, onclick: () => step(i, 1, more)}, icon('plus'));
        rows.set(i.variant_id, n => { number.textContent = String(n); more.disabled = n >= most; if (n > 1) { fewer.dataset.repeat = 'yes'; fewer.setAttribute('aria-label', 'One fewer'); fewer.replaceChildren(icon('minus')); } });
        return el('article', {class: 'bag-item', 'data-variant-id': i.variant_id}, link('product/' + i.product_id, {class: 'thumb', 'aria-label': i.title}, pic(i.picture, '')), el('div', {}, el('h3', {}, link(path('product/' + i.product_id, {color: i.color, size: i.size}), {}, i.title)), options(i) && el('p', {class: 'soft'}, options(i)),
          i.price_when_added_cents !== i.unit_price_cents && el('p', {class: i.price_when_added_cents > i.unit_price_cents ? 'good-text' : 'warn-text'}, (i.price_when_added_cents > i.unit_price_cents ? 'Down' : 'Up') + ' from ' + price(i.price_when_added_cents) + ' when you added it'), i.final_sale && el('p', {class: 'warn-text'}, 'Cannot be returned'), i.made_to_order && el('p', {class: 'soft'}, 'Made to order'), problem && el('p', {class: 'warn-text'}, problem.message),
          !can('bag.update') ? el('p', {class: 'soft'}, 'Quantity ', el('span', {'aria-label': 'Quantity'}, String(i.quantity))) : el('div', {class: 'actions'}, el('div', {class: 'stepper'}, fewer, number, more, i.quantity > 1 && el('button', {type: 'button', class: 'text', onclick: () => run(() => write('bag.remove', {id: i.variant_id}).then(taking))}, 'Remove')), options(i) && act('Change', () => change(i), {class: 'button quiet', 'aria-label': 'Change option of ' + i.title}))), itemPrice(i)); }),
      s.code ? el('p', {class: s.code.applied ? 'code-line good-text' : 'code-line warn-text'}, icon('tag'), el('span', {}, el('strong', {}, s.code.code), s.code.applied ? ': ' + s.code.description : ': ' + s.code.message.replace('The code ' + s.code.code + ' ', 'this code ')), can('bag.apply_code') && el('button', {type: 'button', class: 'text', onclick: () => run(() => write('bag.apply_code', {id: s.store_id, code: null}))}, 'Remove code')) : can('bag.apply_code') && el('form', {class: 'code-form', 'data-draft': 'code/' + s.store_id, onsubmit: e => { e.preventDefault(); if (!code.value.trim()) return code.focus(); run(() => write('bag.apply_code', {id: s.store_id, code: code.value}).then(taking)); }}, code, el('button', {type: 'submit', class: 'button small'}, 'Apply')),
      errors, moneyList(s.money, {method: s.method.name.toLowerCase(), code: s.code?.applied ? s.code.code : null}), away.length ? away.map(x => el('p', {class: 'warn-text'}, x.message + ' Choose another address at the checkout.')) : el('p', {class: 'soft'}, 'To ' + b.address_label + ' by ' + when.date(s.method.arrive_by)), link(path('checkout/' + s.store_id, chosen.get(s.store_id) || {}), {class: 'button primary wide'}, (can('checkout.place') ? 'Check out at ' : 'See the checkout at ') + s.store_name));
  });
  const several = b.stores.length > 1;
  return [el('div', {class: 'page-head bag-top'}, el('div', {}, el('h1', {}, 'Your bag'), el('p', {class: 'soft'}, count(b.item_count, 'item') + ' at ' + count(b.stores.length, 'store') + (several ? '. Each store is its own order.' : '')))), el('div', {class: 'bag-grid'}, el('div', {class: 'bag-stores'}, cards), el('aside', {class: 'bag-side'},
    several && el('section', {class: 'bag-all'}, el('h2', {}, 'Every store'), el('dl', {class: 'sums'}, b.stores.map(s => line(s.store_name, money(s.money.total_cents)))), el('p', {class: 'all-total'}, 'All stores together: ', el('strong', {}, money(b.total_cents)))),
    later('bag-others', () => others(b)))), recent()];
}

export async function checkout(id, given) {
  mustBe(id, 'store'); const {q, said} = tidy(given, {to: ['address', isId], ship: ['shipping method', isId], pay: ['card', isId]}); if (q.gift) q.gift = q.gift.slice(0, 300);
  const b = await read('bag.get');
  if (!b.stores.some(s => s.store_id === id)) { chosen.delete(id); const {store} = await read('stores.get', {id}); return [crumb('bag', 'Bag'), empty('Nothing from ' + store.name + ' is in the bag', 'Add something first, or look at your orders.', link('store/' + id, {class: 'button primary'}, 'Go to the store'), link('orders', {class: 'button'}, 'Orders'))]; }
  chosen.set(id, q); const account = await known('account.get'), left = (key, words) => { delete q[key]; said.push('The ' + words + ' chosen before is no longer there. Please look at the choice below.'); };
  if (q.to && !account.addresses.some(a => a.address_id === q.to)) left('to', 'address'); if (q.pay && !account.payments.some(c => c.payment_id === q.pay)) left('pay', 'card');
  if (q.ship) try { await read('checkout.preview', {id, ...(q.to && {address_id: q.to}), method_id: q.ship}); } catch (e) { if (e.code !== 'not_found') throw e; left('ship', 'shipping method'); }
  const args = {id, ...(q.to && {address_id: q.to}), ...(q.ship && {method_id: q.ship}), ...(q.pay && {payment_id: q.pay}), ...(q.credit && {use_credit: true}), ...(q.gift && {gift_message: q.gift})}, p = await read('checkout.preview', args), at = change => { place.disabled = true; go(path('checkout/' + id, {...q, gift: giftNow(), ...change})); }; // Until the new total is shown, nothing can be paid.
  const credit = account.credit.filter(w => (w.wallet === 'stallway' || w.wallet === id) && w.balance_cents > 0), usable = credit.reduce((n, w) => n + w.balance_cents, 0);
  const radio = (name, value, checked, change, ...body) => el('label', {class: 'pick'}, el('input', {type: 'radio', name, value, checked, onchange: () => at(change)}), el('span', {}, body));
  const gift = el('textarea', {name: 'gift', rows: 2, maxlength: 300, placeholder: 'Printed on a card in the parcel', 'aria-label': 'Gift message'}, p.gift_message || ''), giftNow = () => gift.value.trim();
  // The message changes no price: it is noted in the address, for a reload or Back, and the page stays as it is.
  // While a choice is being drawn the address belongs to that choice; the message is noted when the new page stands.
  const note = () => { const main = document.querySelector('main'); if (!gift.isConnected || main.getAttribute('aria-busy') === 'true' || main.dataset.shown !== location.hash || giftNow() === (q.gift || '') && !location.hash.includes('gift=')) return; const now = {...q, gift: giftNow()}; chosen.set(id, now); history.replaceState(history.state, '', '#/' + path('checkout/' + id, now)); main.dataset.shown = location.hash; };
  gift.addEventListener('change', note); addEventListener('drawn', note, {once: true});
  const place = act('Pay ' + (p.money.card_cents < p.money.total_cents && p.money.card_cents === 0 ? 'with credit' : money(p.money.card_cents)), async () => {
    // Only the message can differ from what is shown: an offer for the same order with it is asked for. Anything else that changed since is refused.
    const order = {...args, gift_message: giftNow() || undefined}, same = giftNow() === (p.gift_message || ''); let out;
    try { out = await write('checkout.place', {...order, quote_id: (same ? p : await read('checkout.preview', order)).quote_id}, () => chosen.delete(id)); } catch (e) { if (e.code === 'quote_changed') await reread(e.message); throw e; } go('order/' + out.id + '?placed=1');
  }, {class: 'button primary wide', id: 'pay'}); if (!p.can_place) place.disabled = true;
  return [crumb('bag', 'Bag'), el('h1', {}, 'Check out at ' + p.store_name), ...notes(said), el('div', {class: 'checkout pay-page'}, el('div', {},
    el('fieldset', {}, el('legend', {}, 'Send to'), account.addresses.map(a => radio('to', a.address_id, a.address_id === p.address.address_id, {to: a.address_id}, el('strong', {}, a.label), el('small', {}, a.name + ', ' + a.line1 + (a.line2 ? ', ' + a.line2 : '') + ', ' + a.city + ', ' + a.state + ' ' + a.zip), a.note && el('small', {class: 'soft'}, a.note))), can('addresses.save') && link('you', {class: 'text'}, 'Add or change an address')),
    el('fieldset', {}, el('legend', {}, 'Shipping'), p.methods.map(m => radio('ship', m.method_id, m.method_id === p.method.method_id, {ship: m.method_id}, el('strong', {}, m.name + ', ' + (m.free || !m.price_cents ? 'free' : money(m.price_cents))), el('small', {}, 'Arrives ' + when.date(m.arrive_from) + ' to ' + when.date(m.arrive_by) + '. Leaves the store by ' + when.date(m.dispatch_by) + '.')))),
    el('fieldset', {}, el('legend', {}, 'Pay with'), account.payments.map(c => radio('pay', c.payment_id, c.payment_id === p.payment.payment_id, {pay: c.payment_id}, el('strong', {}, c.label), el('small', {class: c.expired ? 'warn-text' : ''}, 'Ends in ' + c.last4 + (c.expired ? ', expired' : '')))), usable > 0 && el('label', {class: 'pick'}, el('input', {type: 'checkbox', name: 'credit', checked: !!q.credit, onchange: e => at({credit: e.target.checked ? '1' : ''})}), el('span', {}, el('strong', {}, 'Use credit first'), el('small', {}, credit.map(w => w.name + ' ' + money(w.balance_cents)).join(', '))))),
    can('checkout.place') && el('fieldset', {}, el('legend', {}, 'Gift message'), gift)),
    el('aside', {class: 'summary', 'data-errors': true}, el('h2', {}, 'Your order'), p.items.map(i => el('div', {class: 'mini'}, pic(i.picture, ''), el('div', {}, el('p', {}, i.title), el('p', {class: 'soft'}, [options(i), i.quantity > 1 ? i.quantity + ' × ' + price(i.unit_price_cents) : null].filter(Boolean).join(' · ')), i.final_sale && el('p', {class: 'warn-text'}, 'Cannot be returned')), el('strong', {}, money(i.subtotal_cents)))), p.code && !p.code.applied && el('p', {class: 'warn-text'}, p.code.message), moneyList(p.money, {method: p.method.name.toLowerCase(), code: p.code?.applied ? p.code.code : null}), p.problems.map(x => alertBox(x.message)), can('checkout.place') ? place : el('p', {class: 'soft'}, 'This account can see what an order would cost, but cannot place one.'),
      el('p', {class: 'soft'}, (p.cancellation_hours ? 'You can cancel for ' + count(p.cancellation_hours, 'hour') + ' unless it has shipped. ' : 'An order here cannot be cancelled. ') + returnWords(p.returns).slice(0, 2).join(' '))))];
}
export {session, toast};
