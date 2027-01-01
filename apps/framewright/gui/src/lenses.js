// Framewright pages for prescriptions, the lens steps and the bag. Like every page here, they show what the App's own
// tools return and keep no business state in the browser: a pair starts as a draft, each step of the lens steps writes
// its choice to it (cart.set_lenses, cart.set_prescription), so a reload or a visit by address shows the same step, and
// the "Add to bag" at the end puts it in the bag (add_to_bag). Before that press nothing is in the bag.
//
// The lens steps follow the reference store's: a page of its own with the frame on a grey left half, and on the right a
// progress bar, one question with its choices as cards, and the price so far at the bottom.
import {say, takeFlash, picture, usd2, plural} from '/src/pages.js';
const T = 'framewright.';
const enc = encodeURIComponent;
const stepHref = (line, step, extra = '') => '/lenses/' + enc(line.id) + '?step=' + step + extra;
const SUB = {vision_need:'Based on your prescription, choose your lenses, or choose non-prescription for visual comfort without vision correction.', prescription:'Choose how you want to add your prescription.',
  lens_type:'Think about your everyday lifestyle and choose your lens type.', light_treatment:'These lenses darken outdoors. Choose how strongly.', thickness:'A thinner lens looks better and weighs less, most of all with a strong prescription.',
  addon:'Give your lenses a boost with a coating.', protection_plan:'Cover this pair against damage.'};
const power = n => (n > 0 ? '+' : n < 0 ? '-' : '') + Math.abs(n).toFixed(2);
const range = (from, to, by) => {const out = []; for (let i = 0; from + i * by <= to + 1e-9; i++) out.push(Math.round((from + i * by) * 100) / 100); return out;};

// ---- a card for one choice -----------------------------------------------------------------------------------------
function priceRow(el, o) {
  if (o.list_price_label) return el('span', {class:'card-price'}, el('span', {class:'cut'}, Math.round((1 - o.price_cents / o.list_price_cents) * 100) + '% OFF'), el('s', {}, o.list_price_label), el('strong', {}, o.price_label));
  return el('span', {class:'card-price'}, el('strong', {}, o.price_label));
}
function card(el, o, priced, onclick) {
  return el('button', {type:'button', class:'card' + (o.selected ? ' selected' : ''), disabled:o.available ? false : 'disabled', 'aria-pressed':o.selected ? 'true' : 'false', onclick},
    el('span', {class:'card-title'}, o.label), o.detail ? el('span', {class:'card-detail'}, o.detail) : null, o.available ? null : el('span', {class:'card-reason'}, o.reason), priced ? priceRow(el, o) : null);
}
const linkCard = (el, href, title, detail) => el('a', {class:'card', href}, el('span', {class:'card-title'}, title), el('span', {class:'card-detail'}, detail));

// ---- the prescription form (the lens steps and the prescriptions page share it) ----------------------------------------
// showAdd: the ADD column, which the store asks for with progressive lenses only. done(prescription, outcome) runs once it
// is saved. initial: a saved prescription to correct; the form then opens with its values and saves with prescriptions.update.
function rxForm(ctx, {showAdd, wearers, today, done, submitLabel, initial = null}) {
  const {el} = ctx;
  const powers = [0, ...range(0.25, 20, 0.25).map(v => -v), ...range(0.25, 20, 0.25)];
  const select = (name, values, label, chosen = null, text = power) => el('select', {name, 'aria-label':label}, values.map(v => el('option', {value:v === null ? '' : String(v), selected:v === chosen ? 'selected' : false}, v === null ? 'None' : text(v))));
  // The values a form opens with: those of the prescription being corrected, or the empty form of a new one.
  const I = initial, was = (side, k) => I ? I[side][k] : null, text = v => v === null || v === undefined ? null : String(v);
  const eyeRow = (side, word) => el('tr', {class:'eye-' + side}, el('th', {scope:'row'}, word), el('td', {}, select(side + '_sphere', [null, ...powers], word + ' sphere', was(side, 'sphere'))), el('td', {}, select(side + '_cylinder', [null, ...powers.slice(1)], word + ' cylinder', was(side, 'cylinder'))),
    el('td', {}, el('input', {type:'number', name:side + '_axis', min:'1', max:'180', step:'1', placeholder:'None', 'aria-label':word + ' axis', value:text(was(side, 'axis'))})),
    showAdd ? el('td', {}, select(side + '_add', [null, ...range(0.75, 4, 0.25)], word + ' add', was(side, 'add'))) : null);
  const error = el('p', {class:'form-error', role:'alert'});
  const plusYear = (day, n) => (Number(day.slice(0, 4)) + n) + day.slice(4);
  const form = el('form', {class:'rx-form', novalidate:'novalidate'},
    wearers.length > 1 ? el('label', {class:'field'}, el('span', {}, 'Who is this prescription for?'), el('select', {name:'wearer_id'}, wearers.map(w => el('option', {value:w.wearer_id, selected:I && I.wearer_id === w.wearer_id ? 'selected' : false}, w.name)))) : el('input', {type:'hidden', name:'wearer_id', value:wearers[0].wearer_id}),
    el('label', {class:'check'}, el('input', {type:'checkbox', name:'same'}), ' Same prescription for both eyes'),
    el('div', {class:'rx-scroll'}, el('table', {class:'rx-table'}, el('thead', {}, el('tr', {}, el('td', {}), el('th', {scope:'col'}, 'SPH (Sphere)'), el('th', {scope:'col'}, 'CYL (Cylinder)'), el('th', {scope:'col'}, 'Axis'), showAdd ? el('th', {scope:'col'}, 'Add') : null)),
      el('tbody', {}, eyeRow('right', 'OD (Right)'), eyeRow('left', 'OS (Left)')))),
    el('label', {class:'check'}, el('input', {type:'checkbox', name:'prism', checked:I && I.prism ? 'checked' : false}), ' My prescription includes prism values'),
    el('div', {class:'pd'},
      el('label', {class:'field pd-one'}, el('span', {}, 'Pupillary Distance'), select('pd_single', [null, ...range(51, 77, 0.5)], 'Pupillary distance', I ? I.pd.single : 63, String)),
      el('label', {class:'field pd-two'}, el('span', {}, 'Right'), select('pd_right', range(25.5, 38.5, 0.5), 'Pupillary distance, right', I && I.pd.right !== null ? I.pd.right : 31, String)),
      el('label', {class:'field pd-two'}, el('span', {}, 'Left'), select('pd_left', range(25.5, 38.5, 0.5), 'Pupillary distance, left', I && I.pd.left !== null ? I.pd.left : 31, String))),
    el('label', {class:'check'}, el('input', {type:'checkbox', name:'pd2', checked:I && I.pd.right !== null ? 'checked' : false}), ' I have 2 Pupillary Distance numbers'),
    el('div', {class:'fields'},
      el('label', {class:'field'}, el('span', {}, 'Prescriber'), el('input', {type:'text', name:'prescriber', maxlength:'120', placeholder:'Dr. name', autocomplete:'off', value:I ? I.prescriber.name : null})),
      el('label', {class:'field'}, el('span', {}, 'Clinic (optional)'), el('input', {type:'text', name:'clinic', maxlength:'160', autocomplete:'off', value:I ? text(I.prescriber.clinic) : null})),
      el('label', {class:'field'}, el('span', {}, 'Date of the exam'), el('input', {type:'date', name:'issued_on', max:today, value:I ? I.issued_on : null})),
      el('label', {class:'field'}, el('span', {}, 'Expires on'), el('input', {type:'date', name:'expires_on', value:I ? I.expires_on : null}))),
    initial && initial.documents.length >= 2 ? el('p', {class:'muted'}, 'Two documents are on file, the most a prescription keeps. Remove one above to add another.')
      : el('label', {class:'field'}, el('span', {}, (initial ? 'Add a document' : 'Upload your prescription') + ' (optional): a PDF, PNG or JPEG, up to 512 KB'), el('input', {type:'file', name:'document', accept:'application/pdf,image/png,image/jpeg'})),
    el('label', {class:'check confirm'}, el('input', {type:'checkbox', name:'confirm'}), ' I confirm that these values are taken from a valid prescription that has not expired, issued to the wearer and signed by a licensed optometrist or ophthalmologist.'),
    error,
    el('div', {class:'form-end'}, el('button', {type:'submit', class:'pill dark'}, submitLabel)));
  const f = form.elements, sync = () => {form.classList.toggle('one-eye', f.same.checked); form.classList.toggle('two-pd', f.pd2.checked);};

  form.addEventListener('change', e => {
    sync();
    // The store fills in the usual expiry, one year on, once the exam date is known; it can be changed.
    if (e.target === f.issued_on && f.issued_on.value && !f.expires_on.value) f.expires_on.value = plusYear(f.issued_on.value, 1);
  });
  sync();
  const num = v => v === '' ? null : Number(v);
  const eye = side => {const s = f.same.checked ? 'right' : side; return {sphere:num(f[s + '_sphere'].value), cylinder:num(f[s + '_cylinder'].value), axis:num(f[s + '_axis'].value), add:showAdd ? num(f[s + '_add'].value) : null};};
  form.addEventListener('submit', async e => {
    e.preventDefault(); error.textContent = '';
    const right = eye('right'), left = eye('left'), stop = m => {error.textContent = m;};
    if (right.sphere === null || left.sphere === null) return stop('Choose the sphere (SPH) for ' + (f.same.checked ? 'the eyes' : 'each eye') + '. Choose 0.00 if the paper says Plano or PL.');
    if (!f.prescriber.value.trim()) return stop('Enter the name of the prescriber, as written on the prescription.');
    if (!f.issued_on.value || !f.expires_on.value) return stop('Enter the date of the exam and the date the prescription expires.');
    if (!f.confirm.checked) return stop('Tick the box to confirm that these values come from a valid prescription.');
    const args = {wearer_id:f.wearer_id.value, right, left, prism:f.prism.checked, pd:f.pd2.checked ? {right:num(f.pd_right.value), left:num(f.pd_left.value)} : {single:num(f.pd_single.value)},
      prescriber:{name:f.prescriber.value.trim(), clinic:f.clinic.value.trim() || null, ...(initial ? {phone:initial.prescriber.phone ?? null} : {})}, issued_on:f.issued_on.value, expires_on:f.expires_on.value};
    // The file goes with the prescription as its own bytes: the page reads them, hashes them and sends both.
    const file = f.document ? f.document.files[0] : null;
    if (file) {
      if (file.size > 512 * 1024) return stop('The file is ' + Math.ceil(file.size / 1024) + ' KB. The limit is 512 KB.');
      const buf = await file.arrayBuffer(), bytes = new Uint8Array(buf), hash = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
      let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      args.document = {filename:file.name.slice(0, 160), mime_type:file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'), base64:btoa(bin), sha256:[...hash].map(b => b.toString(16).padStart(2, '0')).join('')};
      if (!['application/pdf', 'image/png', 'image/jpeg'].includes(args.document.mime_type)) return stop('The file has to be a PDF, a PNG or a JPEG.');
    }
    try {const out = initial ? await ctx.write(T + 'prescriptions.update', {id:initial.id, ...args}) : await ctx.write(T + 'prescriptions.add', args); await done(out.prescription, out.outcome);} catch (x) {stop(x.message);}
  });
  return form;
}
const todayIn = zone => {const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date()).map(x => [x.type, x.value])); return p.year + '-' + p.month + '-' + p.day;};

// ---- the lens steps -----------------------------------------------------------------------------------------------------
async function lenses(ctx, lineId) {
  const {el, query} = ctx, cart = (await ctx.call(T + 'cart.get', {})).cart, line = [...cart.lines, ...cart.drafts].find(l => l.id === lineId);
  if (!line) return el('div', {class:'container error-page'}, el('h1', {}, 'This pair no longer exists'), el('p', {}, 'It was ordered or removed. ', el('a', {href:'/bag'}, 'Go to your bag'), ' or ', el('a', {href:'/eyeglasses'}, 'browse eyeglasses'), '.'));
  // "Add to bag": the one write that puts the finished pair in the bag. Closing the steps before it discards the draft.
  const addToBag = async e => {
    e.currentTarget.disabled = true;
    try {await ctx.write(T + 'cart.set_lenses', {line_id:line.id, add_to_bag:true}); say('ok', line.frame.brand + ' ' + line.frame.name + ' in ' + line.frame.color_name + ' was added to your bag.'); ctx.navigate('/bag');}
    catch (x) {say('warn', x.message); ctx.render();}
  };
  const discard = async () => {try {await ctx.write(T + 'cart.clear', {line_id:line.id});} catch (x) {say('warn', x.message);} ctx.navigate(frameHref);};
  const names = line.steps.map(s => s.step), firstOpen = names.find(n => !line.steps.find(s => s.step === n).done) || null;
  // The step shown: the one asked for, but never one past a step that is still open.
  let current = names.includes(query.step) || query.step === 'review' ? query.step : firstOpen || 'review';
  if (firstOpen && (current === 'review' || names.indexOf(current) > names.indexOf(firstOpen))) current = firstOpen;
  const at = current === 'review' ? names.length : names.indexOf(current), frameHref = '/frame/' + enc(line.frame_id) + '?color=' + enc(line.color_id);
  const backHref = query.mode ? stepHref(line, current) : at === 0 ? frameHref : stepHref(line, names[at - 1]);
  // After a choice at one step, go to the step after it in the pair as it now stands.
  const after = (updated, step) => {const list = updated.steps.map(s => s.step), i = list.indexOf(step); ctx.navigate(stepHref(updated, i === -1 || i === list.length - 1 ? 'review' : list[i + 1]));};
  const choose = (step, args, tool = 'cart.set_lenses') => async () => {try {after((await ctx.write(T + tool, {line_id:line.id, ...args})).line, step);} catch (e) {say('warn', e.message); ctx.render();}};
  // "Frame price" until a lens is chosen, then "Frame + lenses price", as the reference store words it.
  const p = line.price, lensed = !!line.lenses && line.lenses.lens_type !== null;
  // Before the vision need is known the bar counts the longest path, so it does not start half full.
  const total = line.lenses ? names.length + 1 : 8;
  let title, sub, body;
  if (current === 'review') {
    title = 'Review your selections'; sub = 'Free shipping and 30 day returns on all orders.';
    const amount = a => el('span', {class:'card-price'}, a.on_sale ? el('span', {class:'cut'}, Math.round((1 - a.price_cents / a.list_cents) * 100) + '% OFF') : null, a.on_sale ? el('s', {}, a.list_label) : null, el('strong', {}, a.price_label));
    body = el('div', {class:'review'},
      el('div', {class:'review-head'}, el('h2', {}, 'Frame:'), amount(p.frame)), el('p', {class:'muted'}, line.frame.brand + ' ' + line.frame.name + ', ' + line.frame.color_name),
      p.lenses ? el('div', {class:'review-head'}, el('h2', {}, 'Lenses:'), amount(p.lenses)) : null,
      el('dl', {class:'review-rows'}, line.summary.filter(r => r.label !== 'Protection plan').flatMap(r => [el('dt', {}, r.label + ':'), el('dd', {}, r.value)])),
      line.summary.some(r => r.label === 'Protection plan') ? el('div', {class:'review-head'}, el('h2', {}, 'Other:'), p.protection_plan_label ? el('span', {class:'card-price'}, el('strong', {}, p.protection_plan_label)) : null) : null,
      el('dl', {class:'review-rows'}, line.summary.filter(r => r.label === 'Protection plan').flatMap(r => [el('dt', {}, r.label + ':'), el('dd', {}, r.value)])),
      line.notices.map(n => el('p', {class:'notice info'}, n.message)), line.problems.map(n => el('p', {class:'notice warn'}, n.message)),
      el('div', {class:'review-total'}, el('span', {}, 'TOTAL:'), el('span', {class:'card-price'}, p.on_sale ? el('s', {}, p.list_total_label) : null, el('strong', {}, p.total_label))),
      line.in_bag ? el('div', {class:'form-end'}, el('a', {class:'pill dark', href:'/bag'}, 'Back to your bag'))
        : el('div', {class:'form-end'}, el('button', {type:'button', class:'pill dark', onclick:addToBag}, 'Add to bag')),
      line.in_bag ? null : el('p', {class:'fine'}, 'This pair is not in your bag yet.'));
  } else {
    const step = line.steps.find(s => s.step === current);
    title = step.title; sub = SUB[current];
    if (current === 'prescription' && query.mode === 'manual') {
      sub = 'Insert the values you find on your prescription in the table below.';
      body = rxForm(ctx, {showAdd:line.lenses.vision_need === 'progressive', wearers:ctx.account.wearers, today:todayIn(ctx.account.timezone), submitLabel:'Continue',
        done:async rx => {try {after((await ctx.write(T + 'cart.set_prescription', {line_id:line.id, prescription_id:rx.id})).line, 'prescription');} catch (e) {throw Error(e.message + ' The prescription itself was saved to your account.');}}});
    } else if (current === 'prescription' && query.mode === 'saved') {
      sub = 'Select the saved prescription you would like to use.';
      const saved = step.options.filter(o => o.value !== 'send_later');
      body = el('div', {class:'cards'}, saved.length ? saved.map(o => card(el, o, false, choose('prescription', {prescription_id:o.value}, 'cart.set_prescription'))) : el('p', {class:'muted'}, 'No prescription is saved on your account yet.'));
    } else if (current === 'prescription') {
      const later = step.options.find(o => o.value === 'send_later'), saved = step.options.filter(o => o.value !== 'send_later'), picked = saved.find(o => o.selected);
      body = el('div', {class:'cards'},
        linkCard(el, stepHref(line, 'prescription', '&mode=manual'), 'Fill it in manually', 'Enter the values from your prescription. Your order is made sooner.'),
        el('a', {class:'card' + (picked ? ' selected' : ''), href:stepHref(line, 'prescription', '&mode=saved')}, el('span', {class:'card-title'}, 'Use a saved prescription'),
          el('span', {class:'card-detail'}, picked ? 'Chosen: ' + picked.label + '.' : plural(saved.length, 'prescription') + ' saved on your account.')),
        card(el, later, false, choose('prescription', {send_later:true}, 'cart.set_prescription')));
    } else {
      const arg = v => current === 'protection_plan' ? {protection_plan:v === 'yes'} : {[current]:v};
      body = el('div', {class:'cards'}, step.options.map(o => card(el, o, step.priced, choose(current, arg(o.value)))));
    }
  }
  return el('div', {class:'rx'},
    el('aside', {class:'rx-preview'},
      el('a', {class:'logo', href:'/'}, 'Framewright'),
      line.summary.length ? el('details', {class:'rx-sel'}, el('summary', {}, 'Your selections'), el('dl', {}, line.summary.flatMap(r => [el('dt', {}, r.label), el('dd', {}, r.value)]))) : null,
      el('div', {class:'rx-photo'}, picture(el, {frame_id:line.frame_id, brand:line.frame.brand, name:line.frame.name, shape:line.frame.shape}, {color_id:line.color_id, name:line.frame.color_name, family:line.frame.color_family, picture:line.frame.picture}, 'large front')),
      el('p', {class:'rx-name'}, el('strong', {}, line.frame.brand), el('span', {}, line.frame.brand + ' ' + line.frame.name))),
    el('section', {class:'rx-panel'},
      el('div', {class:'rx-bar'}, el('a', {class:'rx-back', href:backHref, 'aria-label':'Back'}, el('span', {'aria-hidden':'true'}, '‹')),
        el('progress', {max:String(total), value:String(at + 1), 'aria-label':'Step ' + (at + 1) + ' of ' + total}),
        line.in_bag ? el('a', {class:'rx-exit', href:'/bag', 'aria-label':'Close and go back to your bag'}, el('span', {'aria-hidden':'true'}, '×'))
          : el('button', {type:'button', class:'rx-exit', 'aria-label':'Close without adding this pair to your bag', onclick:discard}, el('span', {'aria-hidden':'true'}, '×'))),
      takeFlash(el),
      el('h1', {}, title), el('p', {class:'rx-sub'}, sub),
      body,
      el('footer', {class:'rx-foot'}, el('span', {class:'rx-foot-links'}, el('a', {class:'under', href:'/insurance?check=1&back=' + enc(location.pathname + location.search)}, 'Add insurance benefits'), el('a', {class:'under', href:'/bag'}, 'Go to bag')),
        el('p', {}, el('span', {class:'rx-foot-word'}, lensed ? 'Frame + lenses price: ' : 'Frame price: '), p.on_sale ? el('s', {}, p.list_total_label) : null, el('strong', {}, p.total_label)))));
}

// ---- the bag ------------------------------------------------------------------------------------------------------------
async function bag(ctx) {
  const {el} = ctx, cart = (await ctx.call(T + 'cart.get', {})).cart;
  const act = (tool, args, done) => async () => {try {const r = await ctx.write(T + tool, args); if (done) say('ok', done(r));} catch (e) {say('warn', e.message);} ctx.render();};
  const amount = (word, a) => [el('p', {class:'bag-amount'}, el('span', {}, word), el('span', {class:'card-price'}, a.on_sale ? el('s', {}, a.list_label) : null, el('strong', {}, a.price_label))), a.benefit_label ? el('p', {class:'fine benefit'}, a.benefit_label) : null];
  const lineCard = l => {
    const f = {frame_id:l.frame_id, brand:l.frame.brand, name:l.frame.name, shape:l.frame.shape}, c = {color_id:l.color_id, name:l.frame.color_name, family:l.frame.color_family, picture:l.frame.picture};
    return el('li', {class:'bag-line'},
      el('a', {class:'bag-photo', href:'/frame/' + enc(l.frame_id) + '?color=' + enc(l.color_id), 'aria-label':l.frame.brand + ' ' + l.frame.name}, picture(el, f, c)),
      el('div', {class:'bag-what'},
        el('h2', {}, l.frame.brand, ' ', el('span', {class:'tile-model'}, l.frame.name)), el('p', {class:'muted'}, l.frame.color_name + ' · ' + l.frame.measurements_label + ' · ' + l.frame.stock_label),
        l.summary.length ? el('dl', {class:'review-rows'}, l.summary.flatMap(r => [el('dt', {}, r.label + ':'), el('dd', {}, r.value)])) : null,
        l.notices.map(n => el('p', {class:'notice info'}, n.message)), l.problems.map(n => el('p', {class:'notice warn'}, n.message)),
        el('p', {class:'bag-links'}, el('a', {class:'under', href:stepHref(l, 'vision_need')}, 'Edit lenses'),
          el('button', {type:'button', class:'link', onclick:act('cart.clear', {line_id:l.id}, () => l.frame.brand + ' ' + l.frame.name + ' was removed from your bag.')}, 'Remove'))),
      el('div', {class:'bag-price'}, amount('Frame', l.price.frame), l.price.lenses ? amount('Lenses', l.price.lenses) : null,
        l.price.protection_plan_label ? el('p', {class:'bag-amount'}, el('span', {}, 'Protection plan'), el('strong', {}, l.price.protection_plan_label)) : null,
        el('p', {class:'bag-amount total'}, el('span', {}, 'Pair total'), el('strong', {}, l.price.total_label))));
  };
  const code = el('input', {type:'text', name:'code', maxlength:'40', placeholder:'Promotion code', 'aria-label':'Promotion code', autocomplete:'off'});
  const promo = cart.promo
    ? el('p', {class:'bag-promo'}, el('span', {}, 'Code ', el('strong', {}, cart.promo.code), ': ' + cart.promo.name), el('button', {type:'button', class:'link', onclick:act('cart.apply_promo', {code:null}, () => 'The promotion code was taken off.')}, 'Remove'))
    : el('form', {class:'bag-promo', onsubmit:e => {e.preventDefault(); if (code.value.trim()) act('cart.apply_promo', {code:code.value.trim()}, r => 'The code ' + r.cart.promo.code + ' was applied.')();}}, code, el('button', {type:'submit', class:'pill'}, 'Apply'));
  // A pair whose lens steps were left before "Add to bag": kept beside the bag, never part of it.
  const draftCard = l => el('li', {class:'draft'},
    el('span', {class:'draft-photo'}, picture(el, {frame_id:l.frame_id, brand:l.frame.brand, name:l.frame.name, shape:l.frame.shape}, {color_id:l.color_id, name:l.frame.color_name, family:l.frame.color_family, picture:l.frame.picture})),
    el('span', {class:'draft-what'}, el('strong', {}, l.frame.brand + ' ' + l.frame.name), ' ', el('span', {class:'muted'}, l.frame.color_name),
      el('span', {class:'muted draft-state'}, l.complete ? 'Lenses chosen. Not added to the bag yet.' : l.lenses ? 'The lens steps are not finished.' : 'No lenses chosen yet.')),
    el('a', {class:'under', href:'/lenses/' + enc(l.id)}, l.complete ? 'Review and add to bag' : 'Continue'),
    el('button', {type:'button', class:'link', onclick:act('cart.clear', {line_id:l.id}, () => 'The unfinished pair ' + l.frame.brand + ' ' + l.frame.name + ' was removed.')}, 'Remove'));
  const drafts = cart.draft_count ? el('section', {class:'drafts'}, el('h2', {}, plural(cart.draft_count, 'unfinished pair')), el('p', {class:'muted'}, 'Not in your bag. Finish the lens steps and press "Add to bag", or remove it.'), el('ul', {class:'plain draft-list'}, cart.drafts.map(draftCard))) : null;
  if (!cart.count) return el('div', {class:'container list-page'}, el('h1', {class:'page-title'}, 'Your bag'), el('div', {class:'empty'}, el('h2', {}, 'Your bag is empty'), el('p', {}, 'Choose a frame and select its lenses. ', el('a', {href:'/eyeglasses'}, 'Browse eyeglasses'), '.')), drafts);
  return el('div', {class:'container list-page'},
    el('h1', {class:'page-title'}, 'Your bag'), el('p', {class:'result-count'}, plural(cart.count, 'pair')),
    el('div', {class:'bag'},
      el('div', {class:'bag-main'}, el('ul', {class:'bag-lines'}, cart.lines.map(lineCard)), drafts),
      el('aside', {class:'bag-sum'}, el('h2', {}, 'Order summary'),
        el('p', {class:'bag-amount'}, el('span', {}, 'Full price'), el('span', {}, cart.list_total_label)),
        cart.savings_cents ? el('p', {class:'bag-amount save'}, el('span', {}, 'You save'), el('span', {}, '-' + cart.savings_label)) : null,
        cart.plan_paid_cents ? el('p', {class:'bag-amount save'}, el('span', {}, 'Your plan pays'), el('span', {}, '-' + cart.plan_paid_label)) : null,
        el('p', {class:'bag-amount total'}, el('span', {}, 'Total'), el('strong', {}, cart.total_label)),
        cart.insurance
          ? el('p', {class:'bag-promo'}, el('span', {}, el('strong', {}, cart.insurance.plan_name), cart.insurance.applied ? ': benefits applied' : ': no benefit online'), el('a', {class:'under', href:'/insurance?back=' + enc('/bag')}, 'Details'))
          : el('p', {class:'bag-promo'}, el('a', {class:'under', href:'/insurance?check=1&back=' + enc('/bag')}, 'Add insurance benefits')),
        cart.insurance && cart.insurance.applied ? el('p', {class:'fine'}, 'Insurance benefits cannot be combined with a promotion code.') : promo,
        cart.ready ? el('a', {class:'pill dark wide', href:'/checkout'}, 'Checkout') : el('button', {type:'button', class:'pill dark wide', disabled:'disabled'}, 'Checkout'),
        el('p', {class:'fine'}, cart.ready ? 'You see every amount again before anything is charged.' : 'A pair in your bag needs attention before checkout. See the note on it.'),
        el('button', {type:'button', class:'link', onclick:act('cart.clear', {}, () => 'Your bag was emptied.')}, 'Empty the bag'))));
}

// ---- saved prescriptions ----------------------------------------------------------------------------------------------------
async function prescriptions(ctx) {
  const {el, query} = ctx, r = await ctx.call(T + 'prescriptions.list', {});
  const remove = p => async () => {try {await ctx.write(T + 'prescriptions.remove', {id:p.id}); say('ok', 'The prescription for ' + p.wearer_name + ' was removed.');} catch (e) {say('warn', e.message);} ctx.render();};
  // A document on file is downloaded as the bytes the store keeps.
  const fetchDoc = (p, d) => async () => {
    try {
      const file = (await ctx.call(T + 'prescriptions.get', {id:p.id, include_documents:true})).files.find(x => x.document_id === d.document_id), bytes = Uint8Array.from(atob(file.base64), ch => ch.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], {type:file.mime_type})), a = el('a', {href:url, download:file.filename});
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) {say('warn', e.message); ctx.render();}
  };
  if (query.edit) {
    // Correct a saved prescription: the same form with its values, and the documents on file with a way to take one off.
    const p = r.prescriptions.find(x => x.id === query.edit);
    if (!p) return el('div', {class:'container narrow'}, el('h1', {class:'page-title'}, 'This prescription is no longer saved'), el('p', {}, el('a', {class:'under', href:'/prescriptions'}, 'Back to your prescriptions')));
    const dropDoc = d => async () => {try {await ctx.write(T + 'prescriptions.update', {id:p.id, remove_document_id:d.document_id}); say('ok', d.filename + ' was taken off the prescription.');} catch (e) {say('warn', e.message);} ctx.render();};
    return el('div', {class:'container narrow'}, el('h1', {class:'page-title'}, 'Edit the prescription for ' + p.wearer_name),
      el('p', {class:'muted'}, 'Correct the values so that they match the paper. A change of values or dates is checked with the prescriber again before an order is made.'
        + (p.in_bag ? ' A pair you chose this prescription for keeps it; a correction that pair does not allow is refused and says why.' : '')),
      p.documents.length ? el('section', {class:'panel'}, el('h2', {}, 'Documents on file'), el('ul', {class:'plain rx-doc-list'}, p.documents.map(d => el('li', {},
        el('button', {type:'button', class:'link', onclick:fetchDoc(p, d)}, d.filename + ' (' + Math.ceil(d.size_bytes / 1024) + ' KB)'), ' ', el('button', {type:'button', class:'link', 'aria-label':'Remove ' + d.filename, onclick:dropDoc(d)}, 'Remove'))))) : null,
      rxForm(ctx, {showAdd:true, wearers:r.wearers, today:todayIn(ctx.account.timezone), submitLabel:'Save changes', initial:p,
        done:async (q, outcome) => {say('ok', outcome === 'unchanged' ? 'Nothing was changed: the values are as they were.' : 'The prescription for ' + q.wearer_name + ' was saved.' + (q.status === 'unverified' ? ' We check it with the prescriber before an order is made.' : '')); ctx.navigate('/prescriptions');}}),
      el('p', {}, el('a', {class:'under', href:'/prescriptions'}, 'Back to your prescriptions')));
  }
  if (query.add) return el('div', {class:'container narrow'}, el('h1', {class:'page-title'}, 'Add a prescription'), el('p', {class:'muted'}, 'Insert the values you find on the prescription in the table below. Leave Add at None unless the paper has one.'),
    rxForm(ctx, {showAdd:true, wearers:r.wearers, today:todayIn(ctx.account.timezone), submitLabel:'Save prescription', done:async p => {say('ok', 'The prescription for ' + p.wearer_name + ' was saved. We check it with the prescriber before an order is made.'); ctx.navigate('/prescriptions');}}),
    el('p', {}, el('a', {class:'under', href:'/prescriptions'}, 'Back to your prescriptions')));
  return el('div', {class:'container narrow'},
    el('h1', {class:'page-title'}, 'Your prescriptions'),
    el('p', {}, el('a', {class:'pill dark', href:'/prescriptions?add=1'}, 'Add a prescription')),
    r.prescriptions.length ? el('ul', {class:'plain rx-list'}, r.prescriptions.map(p => el('li', {class:'panel'},
      el('h2', {}, p.wearer_name, el('span', {class:'tag ' + (p.expired ? 'out' : p.status)}, p.expired ? 'Expired' : p.status_label)),
      el('p', {}, p.summary), el('p', {class:'muted'}, p.prescriber.name + (p.prescriber.clinic ? ', ' + p.prescriber.clinic : '') + ' · ' + p.expires_label + (p.in_bag ? ' · Chosen for a pair' : '')),
      p.documents.length ? el('p', {class:'rx-docs'}, 'On file: ', p.documents.map(d => el('button', {type:'button', class:'link', onclick:fetchDoc(p, d)}, d.filename + ' (' + Math.ceil(d.size_bytes / 1024) + ' KB)'))) : null,
      el('p', {class:'bag-links'}, el('a', {class:'under', href:'/prescriptions?edit=' + enc(p.id)}, 'Edit'), el('button', {type:'button', class:'link', onclick:remove(p)}, 'Remove'))))) : el('div', {class:'empty'}, el('h2', {}, 'No prescription saved yet'), el('p', {}, 'Add one here, or while you select lenses for a frame.')));
}

export const PAGES = {lenses, bag, prescriptions};
// Pages drawn without the store's header and footer: the lens steps take the whole window, as on the reference store.
export const BARE = new Set(['lenses']);
