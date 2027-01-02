import {el, box, span, p, btn, icon, iconBtn, fill, field, input, select, dialog, actions, primary, secondary, debounce, toast} from './ui.js';
import {state, roomOptions, errorText, here} from './household.js';
import {picture} from './pictures.js';

const PAGE = 24;
const CONNECTION = {VIPER: 'Cloud', OCF: 'Wi-Fi', LAN: 'Local network', ZIGBEE: 'Zigbee', ZWAVE: 'Z-Wave', MATTER: 'Matter'};

export function addDevice({room = '', category = ''} = {}) {
  const q = {query: '', category, brand: '', sort: ''};
  let shown = 0, total = 0, ticket = 0, categories = null;
  const search = input({type: 'search', placeholder: 'Search by brand, model or type', 'aria-label': 'Search devices', maxlength: 120});
  const cats = el('nav', {class: 'cat-list', 'aria-label': 'Categories'});
  const brand = select([['', 'All brands']], '', {'aria-label': 'Brand', onchange: () => { q.brand = brand.value; run(); }});
  const sort = select([['', 'Recommended'], ['name', 'Name A–Z'], ['brand', 'Brand A–Z']], '', {'aria-label': 'Sort by', onchange: () => { q.sort = sort.value; run(); }});
  const found = p('muted found', '');
  const grid = el('ul', {class: 'products'});
  const more = secondary('Show more', () => run(true), {class: 'btn more-products', hidden: true});
  const results = box('results', box('results-bar', found, brand, sort), grid, more);
  const browse = box('browse', box('search-box', icon('search'), search), box('browse-cols', cats, results));
  const detail = box('product-detail');
  detail.hidden = true;
  const dlg = dialog('Add device', [browse, detail], {cls: 'catalog', subtitle: 'to ' + here().name, head: iconBtn('close', 'Close', () => dlg.close())});

  search.addEventListener('input', debounce(() => { q.query = search.value.trim(); q.brand = ''; run(); }, 220));
  function drawCats() {
    const item = (key, name, n) => btn([span('', name), span('n', n.toLocaleString('en-US'))], () => { q.category = key; q.brand = ''; drawCats(); run(); }, {class: 'cat' + (q.category === key ? ' on' : ''), 'aria-pressed': String(q.category === key)});
    fill(cats, item('', 'All devices', categories.reduce((a, c) => a + c.count, 0)), categories.map(c => item(c.category, c.name, c.count)));
  }
  async function run(append = false) {
    const mine = ++ticket;
    const args = {limit: PAGE, offset: append ? shown : 0};
    for (const k of Object.keys(q)) if (q[k]) args[k] = q[k];
    grid.setAttribute('aria-busy', 'true');
    let out;
    try { out = await state.call('catalog.search', args); }
    catch (err) { if (mine === ticket) { grid.removeAttribute('aria-busy'); found.textContent = errorText(err); } return; }
    if (mine !== ticket) return;
    grid.removeAttribute('aria-busy');
    state.picture_source = out.picture_source;
    if (!categories) { categories = out.categories; drawCats(); }
    if (!q.brand) { fill(brand, el('option', {value: ''}, 'All brands'), out.brands.map(b => el('option', {value: b.brand}, b.brand + ' (' + b.count + ')'))); brand.value = ''; }
    if (!append) { fill(grid); shown = 0; results.scrollTop = 0; }
    total = out.total;
    shown += out.products.length;
    grid.append(...out.products.map(prod => el('li', {}, btn([picture(prod), span('p-brand', prod.brand), span('p-title', prod.model), span('p-kind', prod.smartthings_category)], () => choose(prod), {class: 'product', 'data-product': prod.id, 'aria-label': prod.title}))));
    if (!total) grid.append(el('li', {class: 'none'}, p('', 'No devices match your search.'), btn('Clear filters', () => { Object.assign(q, {query: '', category: '', brand: ''}); search.value = ''; drawCats(); run(); }, {class: 'btn'})));
    found.textContent = total.toLocaleString('en-US') + (total === 1 ? ' device' : ' devices');
    more.hidden = shown >= total;
  }
  async function choose(prod) {
    let fns = [];
    try { fns = (await state.call('catalog.get', {product_id: prod.id})).functions; } catch (err) { toast(errorText(err), {kind: 'error'}); return; }
    const name = input({value: prod.title.slice(0, 60), maxlength: 60});
    const where = select(roomOptions(), room);
    const error = el('p', {class: 'form-error', role: 'alert'});
    const go = el('button', {type: 'submit', class: 'btn primary'}, 'Add device');
    const back = () => { detail.hidden = true; browse.hidden = false; search.focus(); };
    const labels = [...new Set(fns.filter(f => f.capability !== 'refresh').map(f => f.label))];
    const needsHub = ['ZIGBEE', 'ZWAVE'].includes(prod.protocol) && !state.hubs.length && prod.device_type !== 'hub';
    fill(detail, btn([icon('back'), 'Back to devices'], back, {class: 'btn text'}),
      el('form', {class: 'form detail-cols', novalidate: true, onsubmit: async e => {
        e.preventDefault();
        error.textContent = '';
        if (!name.value.trim()) { error.textContent = 'Enter a device name.'; return; }
        go.disabled = true;
        try {
          const out = await state.save('devices.add', {product_id: prod.id, name: name.value.trim(), ...(where.value ? {room_id: where.value} : {})});
          dlg.close();
          if (out.outcome === 'applied') toast(name.value.trim() + ' was added', {code: 'applied', action: {label: 'View', href: out.hub_id ? '/advanced/hubs/' + out.hub_id : (location.pathname.startsWith('/devices') && location.pathname === '/devices') || location.pathname.startsWith('/advanced') ? '/advanced/devices/' + out.device_id : '/devices/' + out.device_id}});
        } catch (err) { error.textContent = err.message; go.disabled = false; }
      }},
      box('', picture(prod, 'pic large', true)),
      box('stack',
        box('', p('muted', prod.brand), el('h3', {}, prod.model), p('muted small', [prod.smartthings_category, prod.model_code !== prod.model ? prod.model_code : '', CONNECTION[prod.protocol]].filter(Boolean).join(' · '))),
        box('', span('label', 'What it can do'), el('ul', {class: 'tags'}, labels.map(l => el('li', {}, l)))),
        needsHub ? p('note', 'This device connects over ' + CONNECTION[prod.protocol] + '. Add a hub to control it locally.') : null,
        field('Device name', name), field('Room', where), error,
        actions(secondary('Cancel', () => dlg.close()), go))));
    browse.hidden = true;
    detail.hidden = false;
    name.focus();
    name.select();
  }
  search.focus();
  run();
}
