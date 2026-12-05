// Notices inbox, profile and alert preferences, and site search.
import {el, data, write, call, money, when, date, localDay, monthName, cap, label, plural, methodName, street, address, chip, arrow, button, field, input, select, img, draft} from './core.js';
import {params, flash, run, say, rerender, crumbs} from './shell.js';

const wrap = (...c) => el('div', {class: 'hg-wrap hg-page'}, ...c.flat());
const FILTERS = [['unread', 'Unread'], ['all', 'All'], ['billing', 'Billing'], ['outage', 'Outages'], ['advisory', 'Water advisories'], ['order', 'Orders'], ['appointment', 'Appointments']];
const ICON = {billing: 'bill', outage: 'outage', advisory: 'water', order: 'move', appointment: 'calendar'};

export function notices(m) {
  const all = [...data.notifications].sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at)), unread = all.filter(x => !x.acknowledged_at).length;
  const q = params(), filter = FILTERS.some(f => f[0] === q.get('filter')) ? q.get('filter') : unread ? 'unread' : 'all';
  const shown = all.filter(x => filter === 'all' || (filter === 'unread' ? !x.acknowledged_at : x.type === filter));
  const chosenId = m[1] || shown[0]?.notification_id, n = data.notifications.find(x => x.notification_id === chosenId);
  const qs = f => (f === (unread ? 'unread' : 'all') ? '' : '?filter=' + f);
  const list = el('div', {class: 'hg-inbox-list', role: 'list'}, ...(shown.length ? shown.map(x => el('a', {role: 'listitem', href: `/notices/${x.notification_id}${qs(filter)}`, class: 'hg-msg' + (x.acknowledged_at ? '' : ' unread'), 'aria-current': x.notification_id === chosenId ? 'true' : false, 'data-notice': x.notification_id},
    img(`/img/${ICON[x.type] || 'bell'}.svg`, '', {class: 'hg-msgicon'}), el('span', {class: 'hg-msgtext'}, el('strong', {}, x.title), el('small', {}, `${cap(x.type)}${x.health ? ' · health' : ''} · ${when(x.created_at)}`)), x.acknowledged_at ? null : el('span', {class: 'hg-dot', 'aria-label': 'unread'})))
    : [el('div', {class: 'hg-empty'}, el('h2', {}, filter === 'unread' ? 'You are all caught up' : 'No notices'), el('p', {}, 'Notices about bills, orders, outages and advisories appear here.'))]));
  const detail = n ? el('article', {class: 'hg-inbox-detail', 'data-notice-detail': n.notification_id},
    el('div', {class: 'hg-row'}, chip(cap(n.type), 'info'), n.health ? chip('Health advisory', 'bad') : null, chip(n.acknowledged_at ? 'Read' : 'Unread', n.acknowledged_at ? '' : 'warn')),
    el('h2', {}, n.title), el('p', {class: 'hg-sub'}, `${when(n.time || n.created_at)}${n.premise_id ? ' · ' + address(n.premise_id) : ''}`),
    el('div', {class: 'hg-bodytext'}, n.body || ''),
    el('p', {class: 'hg-sub'}, `Delivery: ${n.delivery === 'mail' ? 'email' : 'in this account'} · ${label(n.status)}${n.release_at ? ' · held for quiet hours until ' + when(n.release_at) : ''}${n.outcome?.code ? ' (' + label(n.outcome.code) + ')' : ''}`),
    !n.acknowledged_at ? button('Mark as read', () => run(() => write('homegrid.notifications.acknowledge', {notification_id: n.notification_id}), 'Marked as read.'), 'primary', {'data-action': 'acknowledge'}) : null)
    : el('div', {class: 'hg-inbox-detail hg-empty'}, el('h2', {}, 'Select a notice'), el('p', {}, 'Unread notices are marked with a dot.'));
  return [crumbs(['/', 'Account'], ['/notices', 'Notices']), wrap(
    el('div', {class: 'hg-row between'}, el('div', {}, el('h1', {}, 'Notices'), el('p', {class: 'hg-sub'}, `${plural(all.length, 'notice')} · ${unread} unread`)), arrow('/account#alerts', 'Alert preferences')),
    flash(),
    el('div', {class: 'hg-tabs', role: 'group', 'aria-label': 'Filter notices'}, ...FILTERS.map(([f, t]) => el('a', {href: '/notices' + (f === (unread ? 'unread' : 'all') ? '' : '?filter=' + f), 'aria-current': filter === f ? 'true' : false, 'data-filter': f}, f === 'unread' ? `${t} (${unread})` : t))),
    el('div', {class: 'hg-inbox'}, list, detail))];
}

export function account() {
  const a = data, acc = a.account, p = a.preferences || {types: {}}, methods = acc.payment_methods || [], auto = a.autopay?.payment_method_id || null;
  const autoMethod = select(methods.map(m => [m.payment_method_id, `${m.label} ••${m.last4}`]), auto || methods[0]?.payment_method_id, {'data-autopay': 'method', 'aria-label': 'Autopay payment method'});
  const d = draft.get('prefs') || {};
  const keep = () => draft.set('prefs', read());
  const rows = Object.entries(p.types || {}).map(([t, v]) => {
    const on = input({type: 'checkbox', 'data-pref': t + '.enabled'}); on.checked = d.types?.[t]?.enabled ?? v.enabled;
    const how = select([['mail', 'Email'], ['in_app', 'In this account only']], d.types?.[t]?.delivery ?? v.delivery, {'data-pref': t + '.delivery', 'aria-label': `${cap(t)} delivery`});
    on.addEventListener('change', keep); how.addEventListener('change', keep);
    return {t, on, how};
  });
  const quiet = input({type: 'checkbox', 'data-pref': 'quiet'}); quiet.checked = d.quiet ?? !!p.quiet_hours;
  const qs = input({type: 'time', 'data-pref': 'quiet.start'}, d.start ?? (p.quiet_hours?.start || '22:00')), qe = input({type: 'time', 'data-pref': 'quiet.end'}, d.end ?? (p.quiet_hours?.end || '07:00'));
  const hDelivery = select([['mail', 'Email'], ['in_app', 'In this account only']], d.hDelivery ?? p.health?.delivery, {'data-pref': 'health.delivery'});
  const hBypass = input({type: 'checkbox', 'data-pref': 'health.bypass'}); hBypass.checked = d.hBypass ?? !!p.health?.bypass_quiet_hours;
  for (const n of [quiet, qs, qe, hDelivery, hBypass]) n.addEventListener('change', keep);
  function read() { return {types: Object.fromEntries(rows.map(r => [r.t, {enabled: r.on.checked, delivery: r.how.value}])), quiet: quiet.checked, start: qs.value, end: qe.value, hDelivery: hDelivery.value, hBypass: hBypass.checked}; }
  const save = () => {
    // Only what changed is sent: preferences.update merges each setting into the current one.
    const patch = {}, types = {};
    for (const r of rows) { const v = p.types[r.t], x = {}; if (r.on.checked !== v.enabled) x.enabled = r.on.checked; if (r.how.value !== v.delivery) x.delivery = r.how.value; if (Object.keys(x).length) types[r.t] = x; }
    if (Object.keys(types).length) patch.types = types;
    const qh = quiet.checked ? {start: qs.value, end: qe.value} : null;
    if (JSON.stringify(qh) !== JSON.stringify(p.quiet_hours || null)) patch.quiet_hours = qh;
    const h = {}; if (hDelivery.value !== p.health?.delivery) h.delivery = hDelivery.value; if (hBypass.checked !== !!p.health?.bypass_quiet_hours) h.bypass_quiet_hours = hBypass.checked;
    if (Object.keys(h).length) patch.health = h;
    if (!Object.keys(patch).length) { say('error', 'No changes to save.'); rerender(); return; }
    run(() => write('homegrid.preferences.update', patch), () => { draft.clear('prefs'); return 'Alert preferences saved.'; });
  };
  const look = input({type: 'search', placeholder: 'Street name, e.g. Orchard', 'data-lookup': 'query', 'aria-label': 'Street name'}, params().get('lookup') || '');
  const lookups = draft.get('lookup-results');
  return [crumbs(['/', 'Account'], ['/account', 'Profile & alerts']), wrap(
    el('h1', {}, 'Profile & alerts'), flash(),
    el('div', {class: 'hg-two'},
      el('section', {class: 'hg-card', 'aria-label': 'Profile'}, el('div', {class: 'hg-row'}, el('span', {class: 'hg-avatar', 'aria-hidden': 'true'}, String(acc.name || '?').split(' ').map(x => x[0]).join('')), el('div', {}, el('h2', {}, acc.name), el('p', {class: 'hg-sub'}, 'Account holder'))),
        el('h3', {}, 'Service addresses'), el('ul', {class: 'hg-plain'}, ...acc.premises.map(x => el('li', {}, el('strong', {}, x.address), el('br'), el('span', {class: 'hg-sub'}, `${x.internet_tech === 'none' ? 'No internet available' : cap(x.internet_tech) + ' internet'}${x.self_install ? ', self-install' : ''}`))))),
      el('section', {class: 'hg-card', id: 'autopay', 'aria-label': 'Payment methods and autopay'}, el('h2', {}, 'Payment methods'),
        ...methods.map(m => el('div', {class: 'hg-line'}, el('span', {class: 'hg-svc'}, img(m.label === 'Visa' ? '/img/card.svg' : '/img/bank.svg', ''), `${m.label} ••${m.last4}`), m.payment_method_id === auto ? chip('Autopay', 'ok') : el('span'))),
        el('h3', {}, 'Autopay'), el('p', {}, auto ? `On: each bill is paid on its due date from ${methodName(auto)}.` : 'Off: you pay each bill yourself.'),
        field('Pay from', autoMethod),
        el('div', {class: 'hg-row'}, button(auto ? 'Change autopay' : 'Turn on autopay', () => run(() => write('homegrid.autopay.set', {payment_method_id: autoMethod.value}), `Autopay is on with ${methodName(autoMethod.value)}.`), 'primary', {'data-autopay': 'on'}),
          auto ? button('Turn off autopay', () => run(() => write('homegrid.autopay.set', {payment_method_id: null}), 'Autopay is off. Scheduled autopay payments are cancelled.'), 'secondary', {'data-autopay': 'off'}) : null))),
    el('section', {class: 'hg-card', id: 'alerts', 'aria-label': 'Alert preferences'}, el('h2', {}, 'Alert preferences'), el('p', {class: 'hg-sub'}, `Times are ${p.time_zone}. Notices always appear in this account; these settings choose which are also emailed.`),
      el('div', {class: 'hg-scroll'}, el('table', {class: 'hg-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Notices about'), el('th', {}, 'Send'), el('th', {}, 'How'))),
        el('tbody', {}, ...rows.map(r => el('tr', {}, el('td', {}, cap(r.t)), el('td', {}, el('label', {class: 'hg-check'}, r.on, 'On')), el('td', {}, r.how)))))),
      el('div', {class: 'hg-formrow'}, el('label', {class: 'hg-check'}, quiet, 'Quiet hours (hold notices overnight)'), field('From', qs), field('Until', qe)),
      el('div', {class: 'hg-formrow'}, field('Boil-water and do-not-drink advisories', hDelivery), el('label', {class: 'hg-check'}, hBypass, 'Send these even during quiet hours')),
      el('div', {class: 'hg-row'}, button('Save alert preferences', save, 'primary', {'data-pref': 'save'}), button('Undo changes', () => { draft.clear('prefs'); rerender(); }, 'secondary', {'data-pref': 'reset'}))),
    el('section', {class: 'hg-card', 'aria-label': 'Look up an address'}, el('h2', {}, 'Is an address in our service area?'),
      el('form', {class: 'hg-row nowrap', onsubmit: e => { e.preventDefault(); run(async () => { const r = (await call('homegrid.premises.search', {query: look.value})).premises || []; draft.set('lookup-results', {query: look.value, r}); return r; }, r => `${plural(r.length, 'address', 'addresses')} found.`, {reload: false}); }},
        look, el('button', {type: 'submit', class: 'hg-btn secondary', 'data-lookup': 'go'}, 'Search')),
      lookups ? el('ul', {class: 'hg-plain', 'data-lookup': 'results'}, ...lookups.r.map(x => el('li', {}, el('strong', {}, x.address), ` · ${x.internet_tech === 'none' ? 'no internet' : x.internet_tech + ' internet'}${x.self_install ? ', self-install' : ''}`)),
        lookups.r.length ? null : el('li', {}, `No address matches “${lookups.query}”.`)) : null))];
}

const PAGES = [['/', 'Account overview'], ['/billing', 'Billing & payment history'], ['/billing/pay', 'Pay bill'], ['/usage', 'Energy & water usage'], ['/services', 'Start, stop or move service'],
  ['/services/move', 'Move my services'], ['/services/start', 'Start service'], ['/services/stop', 'Stop service'], ['/services/hotspot', 'Borrow a hotspot'], ['/outages', 'Outage center'], ['/outages/report', 'Report an outage'], ['/notices', 'Notices'], ['/account', 'Profile & alerts']];
export function search() {
  const q = (params().get('q') || '').trim(), t = q.toLowerCase();
  const pages = t ? PAGES.filter(([, n]) => n.toLowerCase().includes(t)) : [];
  const bills = t ? data.bills.filter(b => [monthName(b.period.from.slice(0, 7), {month: 'long', year: 'numeric'}), money(b.total_cents), street(b.premise_id)].join(' ').toLowerCase().includes(t)) : [];
  const notes = t ? data.notifications.filter(n => (n.title + ' ' + (n.body || '')).toLowerCase().includes(t)) : [];
  const total = pages.length + bills.length + notes.length;
  return [crumbs(['/', 'Account'], ['', 'Search']), wrap(el('h1', {}, q ? `Search results for “${q}”` : 'Search'),
    el('p', {class: 'hg-sub', 'data-results': String(total)}, q ? `${plural(total, 'result')}` : 'Type in the search box at the top of the page.'),
    pages.length ? el('section', {class: 'hg-card'}, el('h2', {}, 'Pages'), el('ul', {class: 'hg-plain'}, ...pages.map(([h, n]) => el('li', {}, el('a', {href: h}, n))))) : null,
    bills.length ? el('section', {class: 'hg-card'}, el('h2', {}, 'Bills'), el('ul', {class: 'hg-plain'}, ...bills.slice(0, 24).map(b => el('li', {}, el('a', {href: '/billing/bills/' + b.bill_id}, `Bill for ${monthName(b.period.from.slice(0, 7), {month: 'long', year: 'numeric'})}`), ` · ${money(b.total_cents)} · ${street(b.premise_id)}`)))) : null,
    notes.length ? el('section', {class: 'hg-card'}, el('h2', {}, 'Notices'), el('ul', {class: 'hg-plain'}, ...notes.slice(0, 30).map(n => el('li', {}, el('a', {href: '/notices/' + n.notification_id + '?filter=all'}, n.title), el('span', {class: 'hg-sub'}, ' · ' + date(localDay(n.created_at))))))) : null)];
}

// Photo credits, read from the same file the package records them in (gui/assets/credits.json).
export async function credits() {
  const r = await fetch('/assets/credits.json');
  if (!r.ok) throw new Error('Photo credits are not available.');
  const list = (await r.json()).photos || [];
  return [crumbs(['/', 'Account'], ['', 'Photo credits']), wrap(el('h1', {}, 'Photo credits'),
    el('p', {class: 'hg-sub'}, 'Photographs on this site are used under the licences below. Icons, the logo and the area map are Homegrid’s own graphics.'),
    ...list.map(x => el('section', {class: 'hg-card hg-credit', 'data-credit': x.file},
      el('div', {class: 'hg-row'}, img('/assets/' + x.file, x.title, {class: 'hg-credit-thumb'}),
        el('div', {class: 'hg-stack left'}, el('h2', {}, x.title), el('p', {}, `${x.author}. `, el('a', {href: x.source_url, rel: 'noopener', target: '_blank'}, 'Source'), ' · ',
          el('a', {href: x.license_url, rel: 'noopener', target: '_blank'}, x.license)), el('p', {class: 'hg-sub'}, 'Changes: ' + x.changes), el('p', {class: 'hg-sub'}, 'Used on: ' + x.used_on))))))];
}
