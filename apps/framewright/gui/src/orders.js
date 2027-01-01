import {say, picture, plural} from '/src/pages.js';
// Pages for insurance (workflow 2) and for checkout, orders and returns (workflow 5).
// The insurance page and its eligibility panel follow the reference store's public insurance page: three groups of
// plans, then a side panel that asks for the carrier first and the member's details second. The reference store's
// checkout, order and return pages sit behind a real purchase, so those pages here are this store's own layout.
// Every control calls the same framewright.* tools an agent would. Each state has its own address (the panel, the
// change form, the return form), so a reload or a direct visit shows the same thing. No personal detail goes into an address.
const T = 'framewright.';
const enc = encodeURIComponent;
const num = id => id.replace(/^[a-z]+-/, '');
const facts = (el, rows) => el('dl', {class:'review-rows'}, rows.flatMap(r => [el('dt', {}, r.label + ':'), el('dd', {}, r.value)]));
// Run a write, then go on. A refusal is shown at the top of the page it happened on, and the page is drawn again.
const run = (ctx, fn) => async e => {if (e) e.preventDefault(); try {await fn();} catch (x) {say('warn', x.message); ctx.render();}};
function moneyTable(el, lines, total) {
  const row = (x, head, cls = '') => el('tr', {class:cls}, el('th', {scope:'row'}, head, x.detail ? el('span', {class:'money-detail'}, x.detail) : null), el('td', {}, x.retail_label), el('td', {}, x.promotion_cents ? '-' + x.promotion_label : '—'),
    el('td', {}, x.plan_paid_cents ? '-' + x.plan_paid_label : '—'), el('td', {}, el('strong', {}, x.customer_paid_label)));
  return el('div', {class:'money-wrap'}, el('table', {class:'money'},
    el('thead', {}, el('tr', {}, el('th', {scope:'col'}, 'Pair'), el('th', {scope:'col'}, 'Full price'), el('th', {scope:'col'}, 'Discounts'), el('th', {scope:'col'}, 'Plan pays'), el('th', {scope:'col'}, 'You pay'))),
    el('tbody', {}, lines.map(l => row(l, l.title))), total ? el('tfoot', {}, row(total, 'Total', 'money-total')) : null));
}
const field = (el, label, input) => el('label', {class:'field'}, el('span', {}, label), input);
const option = (el, value, text, chosen) => el('option', {value, selected:value === chosen ? 'selected' : false}, text);

// ---- insurance -----------------------------------------------------------------------------------------------------------
async function insurance(ctx) {
  const {el, query} = ctx, [{plans}, {insurance:held}] = await Promise.all([ctx.call(T + 'insurance.plans', {}), ctx.call(T + 'insurance.get', {})]);
  const back = query.back && query.back.startsWith('/') && !query.back.startsWith('//') ? query.back : null, backQ = back ? '&back=' + enc(back) : '';
  const open = '/insurance?check=1' + backQ;
  const groups = {online:[], in_store_only:[], out_of_network:[]};
  for (const p of plans) for (const n of p.networks) groups[n.access].push(p.name + (p.networks.length > 1 ? ' (' + n.name + ')' : ''));
  const column = (title, text, names) => el('section', {class:'ins-col'}, el('h3', {}, title), el('p', {}, text), el('ul', {}, names.map(n => el('li', {}, n))));
  const remove = run(ctx, async () => {await ctx.write(T + 'insurance.clear', {}); say('ok', 'Your insurance benefits were removed. The bag shows the store\'s own prices again.'); ctx.navigate('/insurance');});
  const mine = held ? el('section', {class:'container ins-held'}, el('div', {class:'panel'},
    el('h2', {}, 'Your insurance in this session'), el('p', {class:'notice ' + (held.result === 'in_network' ? 'ok' : 'info')}, held.message), facts(el, held.summary),
    el('p', {class:'bag-links'}, el('a', {class:'pill dark', href:back || '/bag'}, back ? 'Continue' : 'Go to your bag'), el('a', {class:'under', href:open}, 'Check another plan'), el('button', {type:'button', class:'link', onclick:remove}, 'Remove insurance benefits')),
    el('p', {class:'fine'}, 'For your security, your benefits information is only kept during your session. A later session checks again.'))) : null;
  return el('div', {class:'ins'},
    el('section', {class:'ins-hero'}, el('div', {class:'container ins-hero-row'},
      el('div', {class:'ins-hero-text'}, el('h1', {}, 'Use your vision benefits'), el('p', {}, 'Make the most of your benefits: see what your plan pays before you order.')),
      el('div', {class:'ins-card'}, el('h2', {}, 'Discover how to redeem your benefits'), el('p', {}, 'We accept most insurance plans, including the in-network and out-of-network carriers displayed.'),
        el('p', {class:'ins-pick'}, 'Select your carrier'),
        el('div', {class:'ins-carriers'}, plans.map(p => el('a', {class:'ins-carrier', href:open + '&plan=' + enc(p.id)}, p.name))),
        el('a', {class:'pill dark', href:open}, 'Apply your benefits')))),
    mine,
    el('section', {class:'container ins-covered'}, el('h2', {class:'ins-title'}, 'Your insurance, covered!'),
      el('div', {class:'ins-cols'},
        column('Insurance plans accepted online and in-store', 'Make any purchase, online or in-store, without having to submit a claim form!', groups.online),
        column('Insurance plans accepted in-store only', 'You only pay your out-of-pocket expense for any in-store purchases.', groups.in_store_only),
        column('Out-of-network insurance plans available', 'Order at the store\'s prices and send the itemized receipt of your order to your plan for reimbursement.', groups.out_of_network))),
    el('section', {class:'ins-note'}, el('div', {class:'container'},
      el('p', {}, 'Insurance benefits cannot be combined with a promotion or a promotion code.'),
      el('p', {class:'fine'}, 'With an in-network plan, one pair with a prescription gets the plan\'s frame allowance and lens copays. Items the plan does not cover get the plan\'s discount, and so does a further pair in the same order. A valid prescription is required.'))),
    el('section', {class:'container'}, el('div', {class:'ins-banner'}, el('h2', {}, 'Save with your vision insurance'), el('p', {}, 'Add your vision insurance at any point before checkout to apply your benefits and see your discount.'),
      el('p', {}, el('a', {class:'pill dark', href:open}, 'Apply your benefits'), ' ', el('a', {class:'pill', href:'/eyeglasses'}, 'Shop eyeglasses')))),
    query.check ? panel(ctx, plans, back, backQ) : null);
}
// The eligibility panel: step 1 the carrier, step 2 what follows from it.
function panel(ctx, plans, back, backQ) {
  const {el, query} = ctx, plan = plans.find(p => p.id === query.plan) || null, close = '/insurance' + (back ? '?back=' + enc(back) : '');
  const carrier = el('select', {name:'plan', 'aria-label':'Select your insurance carrier'}, el('option', {value:''}, 'Select your insurance carrier*'), plans.map(p => option(el, p.id, p.name, plan ? plan.id : '')));
  carrier.addEventListener('change', () => ctx.navigate('/insurance?check=1' + (carrier.value ? '&plan=' + enc(carrier.value) : '') + backQ, {replace:true}));
  const error = el('p', {class:'form-error', role:'alert'});
  const hold = async args => {
    const r = await ctx.write(T + 'insurance.check', args);
    say(r.outcome === 'in_network' ? 'ok' : 'info', r.insurance.message);
    ctx.navigate(r.outcome === 'in_network' && back ? back : close);
  };
  let step;
  if (!plan) step = el('div', {class:'drawer-oon'}, el('h3', {}, 'We also accept out-of-network plans'),
    el('p', {}, 'If your plan is not in-network, you can order at the store\'s prices and send the itemized receipt of your order to your insurance carrier for reimbursement.'));
  else if (plan.access === 'out_of_network') step = el('div', {},
    el('p', {}, el('strong', {}, 'Your plan is out-of-network.'), ' Here is how you can use your vision insurance benefits.'),
    el('ol', {class:'drawer-steps'}, el('li', {}, 'Browse our frames and lenses.'), el('li', {}, 'Order at the store\'s prices. Promotions still apply.'), el('li', {}, 'Open the order and download its itemized receipt. Send it to ' + plan.name + ' for reimbursement.')),
    error, el('p', {class:'form-end'}, el('button', {type:'button', class:'pill dark', onclick:async () => {try {await hold({plan_id:plan.id});} catch (x) {error.textContent = x.message;}}}, 'Shop now')));
  else {
    const form = el('form', {class:'drawer-form', novalidate:'novalidate'},
      el('p', {}, 'Your insurance is ', el('strong', {}, 'in-network'), '! Fill in your details to add your benefits and start shopping.'),
      el('div', {class:'fields'},
        field(el, 'First Name*', el('input', {type:'text', name:'first_name', maxlength:'80', autocomplete:'off'})), field(el, 'Last Name*', el('input', {type:'text', name:'last_name', maxlength:'80', autocomplete:'off'})),
        field(el, 'Date of birth*', el('input', {type:'date', name:'date_of_birth'})), field(el, 'Zip Code*', el('input', {type:'text', name:'zip_code', maxlength:'10', inputmode:'numeric', autocomplete:'off'})),
        field(el, 'Member ID (optional)', el('input', {type:'text', name:'member_id', maxlength:'60', autocomplete:'off'}))),
      error, el('p', {class:'form-end'}, el('button', {type:'submit', class:'pill dark'}, 'Apply insurance')));
    form.addEventListener('submit', async e => {
      e.preventDefault(); error.textContent = '';
      const f = form.elements, v = k => f[k].value.trim();
      if (!v('first_name') || !v('last_name') || !v('date_of_birth') || !v('zip_code')) {error.textContent = 'Fill in the first name, last name, date of birth and zip code as your plan has them.'; return;}
      try {await hold({plan_id:plan.id, first_name:v('first_name'), last_name:v('last_name'), date_of_birth:v('date_of_birth'), zip_code:v('zip_code'), ...(v('member_id') ? {member_id:v('member_id')} : {})});} catch (x) {error.textContent = x.message;}
    });
    step = form;
  }
  return el('div', {class:'drawer-wrap'}, el('a', {class:'drawer-shade', href:close, 'aria-label':'Close the panel', 'data-keep':'place'}),
    el('aside', {class:'drawer', role:'dialog', 'aria-label':'Check your insurance eligibility'},
      el('a', {class:'drawer-close', href:close, 'aria-label':'Close', 'data-keep':'place'}, '×'),
      el('h2', {}, 'Check your insurance eligibility', plan && plan.access !== 'out_of_network' ? el('span', {class:'drawer-sub'}, 'Your plan is in-network') : null),
      el('p', {}, el('strong', {}, 'We accept most major insurance plans.'), ' Simply search for yours from the panel below.'),
      el('p', {class:'drawer-step'}, el('span', {}, plan ? 'Step 2/2' : 'Step 1/2'), plan ? 'Follow the next steps' : 'Select your carrier'),
      carrier, step,
      el('p', {class:'fine drawer-foot'}, 'For your security, your personal benefits information is only available during your session and is not saved to your account.')));
}

// ---- checkout ------------------------------------------------------------------------------------------------------------
async function checkout(ctx) {
  const {el, query} = ctx, [{cart, preview:stored}, {payment_methods:methods}] = await Promise.all([ctx.call(T + 'cart.get', {}), ctx.call(T + 'payment_methods.list', {})]);
  if (!cart.count) return el('div', {class:'container list-page'}, el('h1', {class:'page-title'}, 'Checkout'), el('div', {class:'empty'}, el('h2', {}, 'Your bag is empty'), el('p', {}, el('a', {href:'/eyeglasses'}, 'Browse eyeglasses'), ' or see ', el('a', {href:'/orders'}, 'your orders'), '.')));
  const pay = methods.find(m => m.id === query.pay) || methods.find(m => m.status === 'ok') || methods[0] || null;
  // The review shown is the one made for the payment method chosen now. After another method is chosen, the order is reviewed again.
  const preview = stored && pay && stored.payment_label === pay.label ? stored : null;
  // The review opens further down the page than the button that asks for it, so the page is told to bring it into view (review=1).
  const review = run(ctx, async () => {await ctx.write(T + 'checkout.preview', {payment_method_id:pay.id}); ctx.navigate('/checkout?pay=' + enc(pay.id) + '&review=1', {replace:true});});
  const place = run(ctx, async () => {const r = await ctx.write(T + 'checkout.confirm', {id:preview.id}); say('ok', 'Thank you. Order ' + num(r.id) + ' is placed. You paid ' + r.order.customer_paid_label + '.'); ctx.navigate('/orders/' + enc(r.id));});
  const pairs = cart.lines.map(l => el('li', {class:'co-line'}, el('strong', {}, l.frame.brand + ' ' + l.frame.name), ' ', el('span', {class:'muted'}, l.frame.color_name), el('span', {class:'co-price'}, l.price.total_label),
    l.summary.length ? el('span', {class:'money-detail'}, l.summary.map(s => s.value).join(' · ')) : null, l.problems.map(n => el('span', {class:'notice warn'}, n.message))));
  const methodsBox = methods.length ? el('div', {class:'co-pay'}, methods.map(m => el('a', {class:'card' + (pay && m.id === pay.id ? ' selected' : ''), href:'/checkout?pay=' + enc(m.id), 'data-keep':'place', 'aria-current':pay && m.id === pay.id ? 'true' : false},
    el('span', {class:'card-title'}, m.label), m.status === 'declined' ? el('span', {class:'card-reason'}, 'Declined at the last attempt') : el('span', {class:'card-detail'}, 'On file')))) : el('p', {class:'notice warn'}, 'No payment method is on file.');
  const shown = preview ? el('section', {class:'panel co-review', id:'review', 'data-reveal':query.review ? '1' : null}, el('h2', {}, 'Review your order'),
    moneyTable(el, preview.lines, preview),
    facts(el, [{label:'Payment', value:preview.payment_label}, {label:'Delivery', value:preview.estimated_delivery_label}, ...(preview.insurance_label ? [{label:'Insurance', value:preview.insurance_label}] : []), {label:'This price is held', value:preview.expires_label}]),
    preview.notes.map(n => el('p', {class:'notice info'}, n.message)),
    preview.approval_required ? el('p', {class:'notice warn'}, 'This order waits for your confirmation before it can be placed.') : null,
    el('p', {class:'form-end'}, el('button', {type:'button', class:'pill dark wide', onclick:place}, 'Place order · ' + preview.customer_paid_label)),
    el('p', {class:'fine'}, 'Placing the order charges ' + preview.payment_label + '. Nothing is charged before that.')) : null;
  return el('div', {class:'container list-page'},
    el('h1', {class:'page-title'}, 'Checkout'),
    el('div', {class:'bag'},
      el('div', {class:'co-main'},
        el('section', {class:'panel'}, el('h2', {}, '1. Your ' + (cart.count === 1 ? 'pair' : 'pairs')), el('ul', {class:'plain co-lines'}, pairs), el('p', {}, el('a', {class:'under', href:'/bag'}, 'Edit the bag'))),
        el('section', {class:'panel'}, el('h2', {}, '2. Vision insurance'), cart.insurance
          ? el('p', {}, el('strong', {}, cart.insurance.plan_name), cart.insurance.applied ? ': your benefits are applied. The plan pays ' + (cart.plan_paid_label || '$0.00') + '.' : ': no benefit applies online. The order is at the store\'s prices.', ' ', el('a', {class:'under', href:'/insurance?back=' + enc('/checkout')}, 'Details'))
          : el('p', {}, 'No insurance benefits are applied. ', el('a', {class:'under', href:'/insurance?check=1&back=' + enc('/checkout')}, 'Add insurance benefits'))),
        el('section', {class:'panel'}, el('h2', {}, '3. Payment'), methodsBox),
        shown),
      el('aside', {class:'bag-sum'}, el('h2', {}, 'Order summary'),
        el('p', {class:'bag-amount'}, el('span', {}, 'Full price'), el('span', {}, cart.list_total_label)),
        cart.savings_cents ? el('p', {class:'bag-amount save'}, el('span', {}, 'Discounts'), el('span', {}, '-' + cart.savings_label)) : null,
        cart.plan_paid_cents ? el('p', {class:'bag-amount save'}, el('span', {}, 'Your plan pays'), el('span', {}, '-' + cart.plan_paid_label)) : null,
        el('p', {class:'bag-amount total'}, el('span', {}, 'You pay'), el('strong', {}, cart.total_label)),
        // Once the order is reviewed, the button that places it is here too, beside the amounts, and not only under the review.
        preview ? el('button', {type:'button', class:'pill dark wide', onclick:place}, 'Place order · ' + preview.customer_paid_label) : null,
        el('button', {type:'button', class:'pill' + (preview ? '' : ' dark') + ' wide', disabled:cart.ready && pay ? false : 'disabled', onclick:review}, preview ? 'Review again' : 'Review order'),
        el('p', {class:'fine'}, !cart.ready ? 'A pair in your bag needs attention before checkout. See the note on it.'
          : preview ? 'The review below shows every amount. Placing the order charges ' + preview.payment_label + '.' : 'Review shows every amount and holds the price for a short time. Nothing is charged until you place the order.'),
        cart.draft_count ? el('p', {class:'fine'}, plural(cart.draft_count, 'unfinished pair') + ' in your account ' + (cart.draft_count === 1 ? 'is' : 'are') + ' not in the bag and not part of this order.') : null)));
}

// ---- orders --------------------------------------------------------------------------------------------------------------
async function orders(ctx) {
  const {el} = ctx, list = (await ctx.call(T + 'orders.list', {})).orders;
  return el('div', {class:'container list-page'}, el('h1', {class:'page-title'}, 'Your orders'), el('p', {class:'result-count'}, plural(list.length, 'order')),
    list.length ? el('ul', {class:'order-list'}, list.map(o => el('li', {}, el('a', {class:'order-card', href:'/orders/' + enc(o.id)},
      el('span', {class:'order-no'}, 'Order ' + num(o.id), o.remake_of ? el('span', {class:'tag'}, 'Remake') : null), el('span', {class:'order-status st-' + o.status}, o.status_label),
      el('span', {class:'order-items'}, o.items), el('span', {class:'muted'}, 'Placed ' + o.placed_label + ' · ' + o.customer_paid_label),
      o.deadline_passed ? el('span', {class:'notice warn'}, 'A deadline on this order has passed.') : o.respond_by ? el('span', {class:'notice info'}, 'The store is waiting for you on this order.') : null))))
      : el('div', {class:'empty'}, el('h2', {}, 'You have no orders yet'), el('p', {}, el('a', {href:'/eyeglasses'}, 'Browse eyeglasses'), '.')));
}
async function download(ctx, id) {
  const r = (await ctx.call(T + 'orders.receipt', {id})).receipt, bytes = Uint8Array.from(atob(r.base64), ch => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], {type:r.mime_type})), a = ctx.el('a', {href:url, download:r.filename});
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  return r;
}
async function order(ctx, id) {
  const {el, query} = ctx, {order:o, previews} = await ctx.call(T + 'orders.get', {id}), here = '/orders/' + enc(o.id), n = num(o.id);
  const line = o.lines.find(l => l.id === query.line) || o.lines[0];
  const track = el('ol', {class:'track' + (o.status === 'cancelled' ? ' stopped' : '')}, o.steps.map(s => el('li', {class:'track-' + s.state}, el('span', {class:'track-dot', 'aria-hidden':'true'}), el('span', {class:'track-label'}, s.label))));
  // The store's question, with one button per answer.
  const h = o.hold;
  const pdBox = el('input', {type:'number', name:'pd', min:'51', max:'77', step:'0.5', placeholder:'63', 'aria-label':'Pupillary distance in millimetres'});
  const answer = a => run(ctx, async () => {
    const args = {id:h.id, answer:a.answer};
    if (a.answer === 'send_pd') {if (!pdBox.value) throw Error('Enter the pupillary distance from your prescription, in millimetres.'); args.pd = {single:Number(pdBox.value)};}
    const r = await ctx.write(T + 'orders.hold.respond', args);
    say('ok', r.outcome === 'cancelled' ? 'Order ' + n + ' was cancelled and refunded.' : 'Thank you. Your answer was sent: ' + a.label + '.'); ctx.navigate(here);
  });
  const question = h ? el('section', {class:'panel hold'}, el('h2', {}, h.reason_label), el('p', {}, h.question),
    h.overdue ? el('p', {class:'notice warn'}, 'The answer was due by ' + h.respond_by_label + '. The store will cancel and refund this order.') : null,
    el('div', {class:'hold-answers'}, h.answers.map(a => el('div', {class:'hold-answer'}, a.answer === 'send_pd' ? el('label', {class:'field'}, el('span', {}, 'Pupillary distance (mm)'), pdBox) : null,
      el('button', {type:'button', class:'pill' + (a.answer === 'cancel' ? '' : ' dark'), disabled:h.overdue ? 'disabled' : false, onclick:answer(a)}, a.label),
      el('span', {class:'muted'}, a.price_change_cents > 0 ? '+' + money(a.price_change_cents) : a.price_change_cents < 0 ? money(-a.price_change_cents) + ' back' : 'No change in price'))))) : null;
  const waiting = o.holds.filter(x => x.state === 'waiting').length;
  // A preview that can still be confirmed: a change to this order, or a return.
  const confirmChange = p => run(ctx, async () => {const r = await ctx.write(T + 'orders.change', {id:p.id}); say('ok', 'Order ' + n + ' was changed. ' + p.amount_label + '.'); ctx.navigate('/orders/' + enc(r.id));});
  const confirmReturn = p => run(ctx, async () => {const r = await ctx.write(T + 'returns.create', {id:p.id}); say('ok', 'Your return was requested. The store will issue a return label.'); ctx.navigate('/returns/' + enc(r.id));});
  const pending = previews.map(p => el('section', {class:'panel co-review'}, el('h2', {}, p.title), moneyTable(el, p.lines, null), el('p', {class:'bag-amount total'}, el('span', {}, p.kind === 'return' ? 'Result' : 'Difference'), el('strong', {}, p.amount_label)),
    p.notes.map(x => el('p', {class:'fine'}, x.message)), p.approval_required ? el('p', {class:'notice warn'}, 'This step waits for your confirmation.') : null,
    el('p', {class:'form-end'}, el('span', {class:'muted'}, p.expires_label + ' '), el('button', {type:'button', class:'pill dark', onclick:p.kind === 'return' ? confirmReturn(p) : confirmChange(p)}, p.kind === 'return' ? 'Request this return' : 'Confirm this change'))));
  const lines = o.lines.map(l => el('li', {class:'bag-line'},
    el('a', {class:'bag-photo', href:'/frame/' + enc(l.frame_id) + '?color=' + enc(l.color_id), 'aria-label':l.title}, picture(el, {frame_id:l.frame_id, brand:l.brand, name:l.name, shape:'rectangle'}, {color_id:l.color_id, name:l.color_name, family:'black', picture:l.picture})),
    el('div', {class:'bag-what'}, el('h2', {}, l.brand, ' ', el('span', {class:'tile-model'}, l.name)), el('p', {class:'muted'}, l.color_name + ' · ' + l.measurements_label), el('p', {}, l.lens_summary),
      l.prescription_label ? el('p', {class:'muted'}, l.prescription_label) : null, l.coverage === 'benefit' ? el('p', {}, el('span', {class:'tag'}, 'Plan benefit')) : null,
      l.return_id ? el('p', {}, el('a', {class:'under', href:'/returns/' + enc(l.return_id)}, 'See the return of this pair')) : null),
    el('div', {class:'bag-price'}, el('p', {class:'bag-amount'}, el('span', {}, 'Full price'), el('span', {}, l.retail_label)), l.promotion_cents ? el('p', {class:'bag-amount save'}, el('span', {}, 'Discounts'), el('span', {}, '-' + l.promotion_label)) : null,
      l.plan_paid_cents ? el('p', {class:'bag-amount save'}, el('span', {}, 'Plan paid'), el('span', {}, '-' + l.plan_paid_label)) : null, el('p', {class:'bag-amount total'}, el('span', {}, 'You paid'), el('strong', {}, l.customer_paid_label)))));
  let tool = null;
  if (query.do === 'cancel' && o.can_cancel) tool = el('section', {class:'panel'}, el('h2', {}, 'Cancel order ' + n + '?'), el('p', {}, 'The order is cancelled and you are refunded in full. This cannot be undone.'),
    el('p', {class:'form-end'}, el('a', {class:'pill', href:here}, 'Keep the order'), ' ', el('button', {type:'button', class:'pill dark', onclick:run(ctx, async () => {const r = await ctx.write(T + 'orders.cancel', {id:o.id}); say('ok', 'Order ' + n + ' was cancelled. ' + money(r.refund_cents) + ' was refunded.'); ctx.navigate(here);})}, 'Yes, cancel the order')));
  if (query.do === 'change' && o.can_change) tool = await changeForm(ctx, o, line, here);
  if (query.do === 'return' && o.can_return) tool = await returnForm(ctx, o, line, here);
  if (tool) tool.setAttribute('data-reveal', '1');   // the form opens above the button that asks for it
  const actions = el('p', {class:'bag-links order-actions'},
    o.can_change ? el('a', {class:'pill', href:here + '?do=change', 'data-keep':'place'}, 'Change this order') : null, o.can_cancel ? el('a', {class:'pill', href:here + '?do=cancel', 'data-keep':'place'}, 'Cancel this order') : null,
    o.can_return ? el('a', {class:'pill', href:here + '?do=return', 'data-keep':'place'}, 'Return or remake') : null,
    el('button', {type:'button', class:'pill', onclick:run(ctx, async () => {const r = await download(ctx, o.id); say('ok', 'The receipt ' + r.filename + ' was downloaded.'); ctx.render();})}, 'Download receipt (PDF)'));
  return el('div', {class:'container list-page'},
    el('p', {class:'crumbs'}, el('a', {href:'/orders'}, 'Your orders'), ' / Order ' + n),
    el('h1', {class:'page-title'}, 'Order ' + n), el('p', {class:'result-count'}, el('span', {class:'order-status st-' + o.status}, o.status_label), ' · Placed ' + o.placed_label, o.remake_of ? [' · Remake of ', el('a', {class:'under', href:'/orders/' + enc(o.remake_of)}, 'order ' + num(o.remake_of))] : null),
    track,
    o.cancelled ? el('p', {class:'notice warn'}, 'Cancelled: ' + o.cancelled.reason + '. ' + (o.cancelled.refund_cents ? money(o.cancelled.refund_cents) + ' was refunded.' : 'Nothing was charged.')) : null,
    !h && o.deadline ? el('p', {class:'notice ' + (o.deadline_passed ? 'warn' : 'info')}, o.deadline.label + '.' + (o.deadline_passed ? ' This deadline has passed: the store will cancel and refund the order.' : ' Use "Change this order" to add the prescription.')) : null,
    question, waiting ? el('p', {class:'fine'}, 'The store has ' + plural(waiting, 'more question') + ' for this order. It opens when this one is answered.') : null,
    pending, tool,
    el('div', {class:'bag'},
      el('ul', {class:'bag-lines'}, lines),
      el('aside', {class:'bag-sum'}, el('h2', {}, 'Order summary'),
        el('p', {class:'bag-amount'}, el('span', {}, 'Full price'), el('span', {}, o.retail_label)), o.promotion_cents ? el('p', {class:'bag-amount save'}, el('span', {}, 'Discounts'), el('span', {}, '-' + o.promotion_label)) : null,
        o.plan_paid_cents ? el('p', {class:'bag-amount save'}, el('span', {}, 'Your plan paid'), el('span', {}, '-' + o.plan_paid_label)) : null,
        el('p', {class:'bag-amount total'}, el('span', {}, o.remake_of ? 'Paid for the original pair' : 'You paid'), el('strong', {}, o.customer_paid_label)),
        facts(el, [{label:'Payment', value:o.payment_label}, ...(o.insurance ? [{label:'Insurance', value:o.insurance.plan_name + (o.claim ? ' · claim ' + o.claim.status : ' · no benefit applied')}] : []), ...(o.balance_cents ? [{label:'Balance', value:o.balance_label}] : []), ...(o.benefit_use_label ? [{label:'Plan benefit', value:o.benefit_use_label}] : []),
          ...(o.estimated_delivery && !['delivered', 'cancelled'].includes(o.status) ? [{label:'Estimated delivery', value:day(o.estimated_delivery)}] : []), ...(o.shipping ? [{label:'Carrier', value:o.shipping.carrier}] : []), ...(o.return_by ? [{label:'Returns until', value:day(o.return_by)}] : [])]))),
    actions,
    el('div', {class:'order-more'},
      el('section', {class:'panel'}, el('h2', {}, 'Payments'), o.payments.length ? el('ul', {class:'plain'}, o.payments.map(p => el('li', {}, when(ctx, p.at) + ' · ' + {charge:'Charge', refund:'Refund', balance_due:'Balance due'}[p.kind] + ' ' + money(p.amount_cents), el('span', {class:'muted'}, ' · ' + p.note)))) : el('p', {class:'muted'}, 'No charge: this order is a remake.')),
      el('section', {class:'panel'}, el('h2', {}, 'Notices we sent you'), o.notices.length ? el('ul', {class:'plain'}, o.notices.map(x => el('li', {}, when(ctx, x.at) + ' · ' + x.title))) : el('p', {class:'muted'}, 'None yet.')),
      o.holds.some(x => x.state === 'answered') ? el('section', {class:'panel'}, el('h2', {}, 'Questions answered'), el('ul', {class:'plain'}, o.holds.filter(x => x.state === 'answered').map(x => el('li', {}, x.reason_label + ': ', el('strong', {}, x.answer_label || x.answer))))) : null,
      o.returns.length ? el('section', {class:'panel'}, el('h2', {}, 'Returns'), el('ul', {class:'plain'}, o.returns.map(r => el('li', {}, el('a', {class:'under', href:'/returns/' + enc(r.id)}, r.kind_label + ' of ' + r.item), ' · ' + r.status_label)))) : null));
}
const money = cents => '$' + (cents / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const day = d => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', month:'short', day:'numeric', year:'numeric'}).format(Date.parse(d + 'T00:00:00Z'));
const when = (ctx, at) => new Intl.DateTimeFormat('en-US', {timeZone:ctx.account.timezone, month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'}).format(Date.parse(at)).replace(/[\u202f\u00a0]/g, ' ');
const pairPicker = (el, o, line, here, what) => o.lines.length > 1 ? el('p', {class:'bag-links'}, 'Pair: ', o.lines.map(l => el('a', {class:'chip' + (l.id === line.id ? ' chosen' : ''), href:here + '?do=' + what + '&line=' + enc(l.id), 'data-keep':'place'}, l.title))) : null;
const LENS = {vision_need:[['single_vision', 'Single vision lenses'], ['progressive', 'Progressive lenses'], ['non_prescription', 'Non-prescription lenses'], ['frame_only', 'Frame only']],
  lens_type:[['clear', 'Classic clear lenses'], ['blue_light', 'Blue-violet light filtering lenses'], ['light_responsive', 'Light-responsive lenses']],
  light_treatment:[['gen_s', 'Transitions GEN S'], ['xtractive', 'Transitions XTRActive'], ['xtractive_polarized', 'Transitions XTRActive Polarized']],
  thickness:[['1.50', 'Standard lenses (1.50)'], ['1.59', 'Thin lenses (1.59)'], ['1.67', 'Extra-thin lenses (1.67)'], ['1.74', 'Ultimate thinnest lenses (1.74)']],
  addon:[['none', 'No added coating'], ['ar_standard', 'Standard anti-reflective coating'], ['ar_premium', 'Premium anti-reflective coating']]};
const LENS_LABEL = {vision_need:'Vision need', lens_type:'Lens type', light_treatment:'Light treatment', thickness:'Lens thickness', addon:'Coating'};
// The change form: the pair as it is. Only what the customer changes is sent.
async function changeForm(ctx, o, line, here) {
  const {el} = ctx, [{frame}, {prescriptions:saved}] = await Promise.all([ctx.call(T + 'frames.get', {id:line.frame_id}), ctx.call(T + 'prescriptions.list', {})]);
  const L = line.lenses || {}, error = el('p', {class:'form-error', role:'alert'});
  const pick = (name, rows, chosen, none) => el('select', {name}, none ? option(el, '', none, chosen ?? '') : null, rows.map(([v, t]) => option(el, v, t, chosen ?? '')));
  const form = el('form', {class:'panel order-form', novalidate:'novalidate'}, el('h2', {}, 'Change order ' + num(o.id)), pairPicker(el, o, line, here, 'change'),
    el('p', {class:'fine'}, 'Change what you need and leave the rest. You see the new price before anything is changed.'),
    el('div', {class:'fields'},
      field(el, 'Frame color', pick('color_id', frame.colors.map(x => [x.color_id, x.name + ' · ' + x.stock_label]), line.color_id)),
      Object.keys(LENS).map(k => field(el, LENS_LABEL[k], pick(k, LENS[k], L[k], 'Not chosen'))),
      field(el, 'Protection plan', pick('protection_plan', [['yes', 'Eyewear Protection Plan'], ['no', 'No protection plan']], L.protection_plan === true ? 'yes' : L.protection_plan === false ? 'no' : '', 'Not chosen')),
      field(el, 'Prescription', pick('prescription_id', saved.map(r => [r.id, r.wearer_name + ' · ' + r.summary + (r.expired ? ' · expired' : '')]), line.prescription ? line.prescription.prescription_id ?? '' : '', line.prescription && !line.prescription.prescription_id ? 'Still to be sent' : 'None'))),
    error, el('p', {class:'form-end'}, el('a', {class:'pill', href:here, 'data-keep':'place'}, 'Close'), ' ', el('button', {type:'submit', class:'pill dark'}, 'See the new price')));
  form.addEventListener('submit', async e => {
    e.preventDefault(); error.textContent = '';
    const f = form.elements, args = {id:o.id, line_id:line.id}, was = {color_id:line.color_id, ...Object.fromEntries(Object.keys(LENS).map(k => [k, L[k] ?? ''])), prescription_id:line.prescription ? line.prescription.prescription_id ?? '' : ''};
    for (const k of Object.keys(was)) if (f[k].value !== '' && f[k].value !== was[k]) args[k] = f[k].value;
    const plan = f.protection_plan.value === '' ? null : f.protection_plan.value === 'yes';
    if (plan !== null && plan !== (L.protection_plan ?? null)) args.protection_plan = plan;
    // A new vision need starts the lenses over, so every choice of the form goes with it.
    if (args.vision_need) {for (const k of ['lens_type', 'light_treatment', 'thickness', 'addon']) if (f[k].value !== '') args[k] = f[k].value; if (plan !== null) args.protection_plan = plan;}
    try {await ctx.write(T + 'orders.change_preview', args); ctx.navigate(here);} catch (x) {error.textContent = x.message;}
  });
  return form;
}
async function returnForm(ctx, o, line, here) {
  const {el} = ctx, saved = (await ctx.call(T + 'prescriptions.list', {})).prescriptions.filter(r => !r.expired), error = el('p', {class:'form-error', role:'alert'});
  const form = el('form', {class:'panel order-form', novalidate:'novalidate'}, el('h2', {}, 'Return or remake'), pairPicker(el, o, line, here, 'return'),
    el('p', {class:'fine'}, 'Returns for this order are possible until ' + day(o.return_by) + '. A pair can be remade once with a corrected prescription, at no charge.'),
    el('div', {class:'fields'},
      field(el, 'What would you like?', el('select', {name:'kind'}, option(el, 'refund', 'Return it for a refund of ' + line.customer_paid_label, 'refund'), option(el, 'remake', 'Remake it with a corrected prescription', 'refund'))),
      field(el, 'Corrected prescription (for a remake)', el('select', {name:'prescription_id'}, option(el, '', 'None', ''), saved.map(r => option(el, r.id, r.wearer_name + ' · ' + r.summary, ''))))),
    field(el, 'What is wrong?', el('textarea', {name:'reason', rows:'3', maxlength:'400', placeholder:'For example: distance vision is blurred in the left eye.'})),
    el('p', {class:'fine'}, 'Need to add the corrected prescription first? ', el('a', {class:'under', href:'/prescriptions?add=1'}, 'Add a prescription'), '.'),
    error, el('p', {class:'form-end'}, el('a', {class:'pill', href:here, 'data-keep':'place'}, 'Close'), ' ', el('button', {type:'submit', class:'pill dark'}, 'See what happens')));
  form.addEventListener('submit', async e => {
    e.preventDefault(); error.textContent = '';
    const f = form.elements;
    if (!f.reason.value.trim()) {error.textContent = 'Tell us in a few words what is wrong with the pair.'; return;}
    try {await ctx.write(T + 'returns.preview', {order_id:o.id, line_id:line.id, kind:f.kind.value, reason:f.reason.value.trim(), ...(f.prescription_id.value ? {prescription_id:f.prescription_id.value} : {})}); ctx.navigate(here);} catch (x) {error.textContent = x.message;}
  });
  return form;
}

// ---- one return ----------------------------------------------------------------------------------------------------------
async function returned(ctx, id) {
  const {el} = ctx, r = (await ctx.call(T + 'returns.get', {id})).return;
  const last = r.kind === 'refund' ? ['refunded', 'Refunded'] : ['remade', 'Remake ordered'], steps = [['requested', 'Requested'], ['label_issued', 'Label issued'], ['received', 'Received'], last], at = steps.findIndex(s => s[0] === r.status);
  return el('div', {class:'container narrow list-page'},
    el('p', {class:'crumbs'}, el('a', {href:'/orders'}, 'Your orders'), ' / ', el('a', {href:'/orders/' + enc(r.order_id)}, 'Order ' + num(r.order_id)), ' / Return'),
    el('h1', {class:'page-title'}, r.kind_label + ': ' + r.item), el('p', {class:'result-count'}, r.status_label + ' · Return ' + num(r.id)),
    el('ol', {class:'track'}, steps.map(([, label], i) => el('li', {class:'track-' + (i < at || at === 3 ? 'done' : i === at ? 'current' : 'todo')}, el('span', {class:'track-dot', 'aria-hidden':'true'}), el('span', {class:'track-label'}, label)))),
    el('section', {class:'panel'}, el('h2', {}, 'What happens next'), el('p', {}, r.next)),
    el('section', {class:'panel'}, el('h2', {}, 'Details'), facts(el, [{label:'Reason', value:r.reason}, ...(r.refund_label ? [{label:'Refund', value:r.refund_label}] : []), ...(r.prescription_id ? [{label:'Corrected prescription', value:r.prescription_id}] : []),
      ...(r.label ? [{label:'Return label', value:r.label.number + ' with ' + r.label.carrier + ', send by ' + day(r.label.send_by)}] : [])]),
      r.remake_order_id ? el('p', {}, el('a', {class:'pill dark', href:'/orders/' + enc(r.remake_order_id)}, 'See the remake order')) : null),
    el('section', {class:'panel'}, el('h2', {}, 'History'), el('ul', {class:'plain'}, r.history.map(h => el('li', {}, when(ctx, h.at) + ' · ' + h.action.replace(/_/g, ' '), h.detail ? el('span', {class:'muted'}, ' · ' + h.detail) : null)))));
}
export const PAGES = {insurance, checkout, orders, order, returned};
