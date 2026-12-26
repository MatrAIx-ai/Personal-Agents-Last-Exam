// Chalkline GUI controller for the shared Web Host.
// Served at /app.js; imports the host's shared client (/shared/client.js) and
// talks to the same MCP state the agent uses via /api/call. Every write the
// plan promises has a control here: freeze/unfreeze/cancel, book/cancel a
// certification class, issue/redeem/revoke a guest pass, log/update a send,
// register/unregister for calendar events and competitions.
import { el } from '/shared/client.js';
import { VIEWS, money, day, time, fmt, plural, statusLabel, WALL_NAMES, PLAN_KIND, GYM } from '/src/view.js';

let csrf = '', version = null, credits = {}, creditList = [], showCredits = false;
const ME = 'member-001';
const state = { route: 'cl-membership', query: '', discipline: 'all', wall: 'all',
  calKind: 'all', calMode: 'month', calMonth: '2026-12', calDay: '2026-12-17',
  routeShown: 60, tagMode: 'boulder' };
const $app = document.querySelector('#app');

async function request(url, method = 'GET', value) {
  const r = await fetch(url, { method,
    headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
    ...(method === 'POST' ? { body: JSON.stringify(value) } : {}) });
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) version = r.version;
  if (!['ok', 'committed', 'ready'].includes(r.status))
    throw Object.assign(Error(r.message || r.status), { code: r.status });
  return r;
}
const write = (name, args) => call(name, { ...args, expected_version: version,
  request_id: 'web-' + crypto.randomUUID() });
const list = async (name, args = {}) => (await call(name, { limit: 500, ...args })).items;
// Follow cursors so names/counts cover the whole catalogue, not page one.
async function listAll(name, args = {}) {
  const items = []; let cursor;
  do {
    const r = await call(name, { limit: 500, ...args, ...(cursor ? { cursor } : {}) });
    items.push(...r.items); cursor = r.next_cursor;
  } while (cursor);
  return items;
}

function routeFromHash() {
  const r = location.hash.replace('#/', '').replace('#', '');
  return VIEWS.some(v => v.route === r) ? r : 'cl-membership';
}
const HERO = { 'cl-membership': 'wall-lead.jpg', 'cl-certifications': 'class-02.jpg',
  'cl-guest-passes': 'wall-boulder.jpg', 'cl-routes': 'wall-toprope.jpg',
  'cl-sends': 'wall-training.jpg', 'cl-competitions': 'event-03.jpg' };
function shell(main) {
  const view = VIEWS.find(v => v.route === state.route);
  const heroPic = HERO[state.route];
  $app.replaceChildren(...[
    el('header', {},
      el('div', { class: 'utility' },
        el('a', { href: '#/cl-membership' }, 'My Account'),
        el('a', { href: '#/cl-membership', title: 'Your participant agreement on file' }, 'Participant Agreement'),
        el('span', { class: 'utility-hours' }, GYM.address + ' · ' + GYM.phone
          + ' · Mon–Fri 6 AM–11 PM · Sat 8 AM–8 PM · Sun 8 AM–6 PM')),
      el('div', { class: 'topbar' },
        el('a', { class: 'logo', href: '#/cl-membership' }, 'Chalk', el('span', {}, 'line')),
        el('button', { type: 'button', class: 'menu-btn', 'aria-label': 'Menu',
          'aria-expanded': 'false',
          onclick: e => { const nav = document.querySelector('.mainnav');
            const open = nav.classList.toggle('open');
            e.currentTarget.setAttribute('aria-expanded', String(open)); } }, '☰ Menu'),
        el('nav', { class: 'mainnav', 'aria-label': 'Climbing, yoga and fitness' },
          VIEWS.map(v => el('a', { href: '#/' + v.route,
            'aria-current': v.route === state.route ? 'page' : false }, v.label))),
        el('a', { class: 'join-btn', href: '#/cl-membership' }, 'Memberships & Passes'))),
    state.route === 'cl-competitions' ? null : el('section', { class: 'hero' + (state.route === 'cl-routes' ? ' hero-tall' : '') },
      el('img', { class: 'hero-photo', src: '/pictures/' + heroPic, alt: 'Climbers on the gym walls' }),
      credits[heroPic] ? el('p', { class: 'photo-credit' }, 'Photo: ' + credits[heroPic]) : null,
      el('div', { class: 'hero-inner' },
        el('h1', {}, view.heading), el('p', {}, view.sub),
        el('div', { class: 'facts' },
          [['30,500', 'Sq ft of climbing'], ['50 ft', 'Wall height'],
           ['149', 'Rope routes'], ['129', 'Boulder problems']]
            .map(([n, label]) => el('div', { class: 'fact' }, el('b', {}, n), el('span', {}, label)))))),
    el('main', { class: 'wrap' + (['cl-competitions', 'cl-routes'].includes(state.route) ? ' wrap-wide' : '') },
      el('p', { class: 'status-line', id: 'status', role: 'status', 'aria-live': 'polite' }),
      main),
    el('footer', { class: 'foot' },
      el('p', {}, GYM.name + ' · ' + GYM.address + ' · ' + GYM.phone + ' · ',
        el('a', { href: 'mailto:' + GYM.email }, GYM.email), ' · ',
        el('a', { href: GYM.url, target: '_blank', rel: 'noreferrer' }, 'movementgyms.com/portland')),
      el('p', {}, 'Chalkline — one gym, resettable state. Member records are fictional; '
        + 'class, plan, event and business facts are the published ones.'),
      creditList.length ? el('div', {},
        el('button', { type: 'button', class: 'btn ghost', 'aria-expanded': String(showCredits),
          onclick: () => { showCredits = !showCredits; render(); } }, 'Photo credits'),
        showCredits ? el('ul', { class: 'credits' }, creditList.map(c =>
          el('li', {}, c.slot + ' — ' + c.attribution + ' · ',
            el('a', { href: c.source_url, target: '_blank', rel: 'noreferrer' }, 'source')))) : null)
        : null)].filter(Boolean));
}
function say(text, isError = false) {
  const n = document.querySelector('#status');
  if (n) { n.textContent = text; n.className = 'status-line' + (isError ? ' error' : ''); }
}
async function act(fn, done) {
  try { await fn(); await render(); if (done) say(done); }
  catch (e) {
    if (/stale/i.test(e.message || '') || e.code === 'stale_version') {
      await render(); say('This page was out of date and has been refreshed — please try again.', true);
    } else say(e.message, true);
  }
}
function photoCard(pic, alt, body) {
  return el('article', { class: 'card' },
    el('img', { class: 'photo', src: '/pictures/' + pic, alt, loading: 'lazy' }),
    credits[pic] ? el('p', { class: 'photo-credit' }, 'Photo: ' + credits[pic]) : null,
    el('div', { class: 'card-body' }, body));
}
function searchBar(placeholder, onInput) {
  const search = el('input', { class: 'search', type: 'search', placeholder,
    'aria-label': placeholder, value: state.query });
  search.addEventListener('input', () => { state.query = search.value; onInput(); });
  return { search };
}
const matches = (x, fields) => !state.query
  || fields.map(f => x[f] || '').join(' ').toLowerCase().includes(state.query.toLowerCase());

async function membershipView() {
  const [mine, plans] = await Promise.all([
    list('chalkline.memberships.list', { member_id: ME }),
    list('chalkline.plans.list')]);
  const me = mine[0];
  const myPlan = plans.find(p => p.id === me.plan_id);
  const derived = me.derived_status || me.status;
  const isMonthly = me.plan_id === 'plan-monthly';
  const controls = [];
  if (derived === 'cancelled' || derived === 'expired') {
    controls.push(el('p', { class: 'meta' }, derived === 'cancelled'
      ? 'This membership is cancelled' + (me.cancellation_effective_at
        ? ' effective ' + day(me.cancellation_effective_at) : '')
        + '. Freeze, unfreeze and cancel are no longer available.'
      : 'This membership expired at the end of its term'
        + (me.term_end ? ' on ' + day(me.term_end) : '')
        + ' and did not auto-renew. Join again from the plans below.'));
  } else if (me.cancellation_effective_at) {
    controls.push(el('p', { class: 'meta' },
      'Cancellation requested: your membership stays active until close of business on '
      + day(me.cancellation_effective_at)
      + ', the last day of the billing cycle. Freeze and further cancellation are unavailable.'));
  } else if (!isMonthly) {
    controls.push(el('p', { class: 'meta' },
      (myPlan ? myPlan.name : 'This plan') + ' is prepaid'
      + (me.term_end ? ' until ' + day(me.term_end) : '')
      + ': it cannot be frozen or cancelled early, and it does not auto-renew.'));
  } else {
    const hasFutureFreeze = !!me.has_future_freeze;
    if (derived === 'frozen' || hasFutureFreeze) {
      const unfreezeBtn = el('button', { type: 'button', class: 'btn primary' },
        derived === 'frozen' ? 'Unfreeze' : 'Cancel scheduled freeze');
      unfreezeBtn.addEventListener('click', () => act(() => write('chalkline.memberships.unfreeze',
        { membership_id: ME }), 'Membership is active again.'));
      controls.push(unfreezeBtn);
    }
    if (derived !== 'frozen') {
      const start = el('input', { type: 'date', id: 'freeze-start', value: '2026-12-01', 'aria-label': 'Freeze start' });
      const end = el('input', { type: 'date', id: 'freeze-end', value: '2026-12-31', 'aria-label': 'Freeze end' });
      const freezeBtn = el('button', { type: 'button', class: 'btn primary' }, 'Freeze membership');
      freezeBtn.addEventListener('click', () => act(() => write('chalkline.memberships.freeze', {
        membership_id: ME, starts_at: start.value + 'T09:00:00-08:00', ends_at: end.value + 'T09:00:00-08:00' }),
        'Freeze confirmed from ' + start.value + ' to ' + end.value + '.'));
      controls.push(el('label', {}, 'Freeze from', start),
        el('label', {}, 'Freeze until', end), freezeBtn);
    }
    const cancelBtn = el('button', { type: 'button', class: 'btn ghost' }, 'Cancel membership');
    cancelBtn.addEventListener('click', () => {
      const yes = el('button', { type: 'button', class: 'btn primary' }, 'Yes, cancel');
      yes.addEventListener('click', () => act(async () => {
        const r = await write('chalkline.memberships.cancel', { membership_id: ME });
        return r;
      }, 'Cancellation confirmed — see the effective date on your membership.'));
      const keep = el('button', { type: 'button', class: 'btn' }, 'Keep membership');
      keep.addEventListener('click', () => render());
      cancelBtn.replaceWith(el('span', {},
        'Cancel your membership? It takes effect at close of business on the last day of '
        + 'the billing cycle (requests need at least 5 days before the billing day, after '
        + 'two full months of dues). ', yes, ' ', keep));
    });
    controls.push(cancelBtn);
  }
  const windows = (me.freeze_windows || []).map(w =>
    el('li', {}, 'Freeze: ' + day(w.start) + ' → ' + day(w.end)));
  const groups = ['Memberships', 'Multi-visit passes', 'Day passes'];
  const order = { 'plan-monthly': 0, 'plan-annual': 1, 'plan-30-day': 2, 'plan-trial': 3,
    'plan-7-visit': 0, 'plan-day-pass': 0, 'plan-child-day-pass': 1, 'plan-student-day-pass': 2 };
  const planCard = p => el('article', { class: 'card text-card' + (p.badge === 'Most popular' ? ' popular' : '') },
    el('div', { class: 'card-body' }, [
      p.badge ? el('span', { class: 'pill' + (p.badge === 'Most popular' ? ' popular-pill' : '') }, p.badge)
        : el('span', { class: 'pill' }, PLAN_KIND[p.kind] || statusLabel(p.kind)),
      el('h2', {}, p.name),
      el('div', { class: 'price price-large' }, money(p.price_cents),
        el('small', {}, ' ' + p.billing
          + (p.initiation_fee_cents ? ' + ' + money(p.initiation_fee_cents) + ' initiation' : ''))),
      el('p', { class: 'meta' }, p.summary),
      p.guest_passes_per_month ? el('p', { class: 'meta' },
        'Free monthly guest pass · ' + p.first_time_guests_per_day + ' free first-time guests a day'
        + (p.freeze_fee_cents ? ' · freeze ' + money(p.freeze_fee_cents) + '/month' : '')) : null,
      el('div', { class: 'card-actions' },
        el('button', { type: 'button', class: 'btn primary',
          onclick: () => say(p.name + ' (' + money(p.price_cents) + ' ' + p.billing
            + ') is purchased at the front desk or in My Account; no payment is taken in this demo.') },
          'Purchase')),
    ]));
  const faqs = [
    ['Can I freeze my membership?', 'Monthly recurring memberships can freeze for at least one month from the start of a billing cycle, for $12/month. Prepaid, trial and pass products cannot be frozen.'],
    ['How do I cancel?', 'Monthly cancellation is requested at least 5 days before the billing day and takes effect at close of business on the last day of the billing cycle, after two full months of dues. Annual and 30-day prepaid memberships cannot be cancelled early.'],
    ['Do guest passes expire?', 'The free monthly guest pass expires at the end of the calendar month it was issued in and does not accrue.'],
    ['What is included?', 'Unlimited climbing, yoga and fitness, free intro classes, one free guest pass each month and two free first-time guest passes a day on membership plans.'],
    ['Is there a student rate?', 'Student day passes are $26 Monday to Friday before 5 PM with a current student ID; student membership rates are available at the front desk.'],
    ['When are you open?', 'Monday to Friday 6 AM–11 PM, Saturday 8 AM–8 PM, Sunday 8 AM–6 PM.'],
  ];
  shell(el('div', {},
    el('div', { class: 'chips section-chips', role: 'group', 'aria-label': 'Membership sections' },
      groups.concat(['Discounted Rates', 'Refer a Friend', 'Compare', 'Member Benefits', 'Rental Gear', 'FAQs'])
        .map(label => el('a', { class: 'chip', href: '#/cl-membership',
          onclick: e => { e.preventDefault();
            document.getElementById('sec-' + label.toLowerCase().replace(/[^a-z]+/g, '-'))
              ?.scrollIntoView({ behavior: 'smooth' }); } }, label))),
    el('p', {}, el('span', { class: 'location-pill' }, 'Portland — ' + GYM.address)),
    el('section', { class: 'panel', id: 'my-membership' },
      el('h2', {}, me.name),
      el('p', { class: 'meta' }, statusLabel(derived)
        + ' · member since ' + day(me.joined_at)
        + ' · plan: ' + (myPlan ? myPlan.name : me.plan_id)
        + (me.term_end ? ' · term ends ' + day(me.term_end) : '')
        + (me.cancellation_effective_at && derived !== 'cancelled'
          ? ' · cancellation effective ' + day(me.cancellation_effective_at) : '')),
      windows.length ? el('ul', {}, windows) : el('p', { class: 'meta' }, 'No freeze windows.'),
      el('div', { class: 'form-row' }, controls),
      isMonthly && derived === 'active' && !me.cancellation_effective_at
        ? el('p', { class: 'meta' }, 'A future freeze is scheduled, not in effect yet: '
          + 'guest passes stay redeemable until the window starts.') : null,
      el('h3', { id: 'participant-agreement' }, 'Participant Agreement'),
      el('p', { class: 'meta' }, me.waiver_asset_id
        ? 'Your participant agreement (' + me.waiver_asset_id + ') is on file. Climbing involves '
          + 'inherent risk; you agreed to follow gym rules, staff instruction and belay checks.'
        : 'No participant agreement on file — sign one at the front desk before climbing.')),
    el('h2', {}, 'Browse by type'),
    groups.map(group => el('section', { id: 'sec-' + group.toLowerCase().replace(/[^a-z]+/g, '-') },
      el('div', { class: 'dark-bar' }, group),
      el('div', { class: 'grid' }, plans.filter(p => p.group === group)
        .sort((a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9)).map(planCard)))),
    el('section', { class: 'panel', id: 'sec-discounted-rates' }, el('h2', {}, 'Discounted Rates'),
      el('p', { class: 'meta' }, 'Student day pass $26 (Mon–Fri before 5 PM with ID), child day pass '
        + '$21 (under 13), and student/household membership rates at the front desk.')),
    el('section', { class: 'panel', id: 'sec-refer-a-friend' }, el('h2', {}, 'Refer a Friend'),
      el('p', { class: 'meta' }, 'Bring a Friend Day is the first Friday of every month: members bring '
        + 'a guest free without using a guest pass, and pairs get half-price day passes.')),
    el('section', { class: 'panel', id: 'sec-compare' }, el('h2', {}, 'Compare'),
      el('table', {}, el('thead', {}, el('tr', {},
        el('th', {}, 'Product'), el('th', {}, 'Price'), el('th', {}, 'Guest pass'), el('th', {}, 'Freeze'))),
        el('tbody', {}, plans.map(p => el('tr', {},
          el('td', {}, p.name), el('td', {}, money(p.price_cents) + ' ' + p.billing),
          el('td', {}, p.guest_passes_per_month ? '1 / month' : '—'),
          el('td', {}, p.freeze_fee_cents ? money(p.freeze_fee_cents) + ' / month' : '—')))))),
    el('section', { class: 'panel', id: 'sec-member-benefits' }, el('h2', {}, 'Member Benefits'),
      el('p', { class: 'meta' }, 'Unlimited climbing, yoga and fitness; free intro classes; one free '
        + 'guest pass each month; two free first-time guest passes a day; sauna and locker room.')),
    el('section', { class: 'panel', id: 'sec-rental-gear' }, el('h2', {}, 'Rental Gear'),
      el('p', { class: 'meta' }, 'Shoes, harnesses and chalk bags are available at the front desk; '
        + 'gear rental is included with the 15-day trial and guest passes.')),
    el('section', { class: 'panel', id: 'sec-faqs' }, el('h2', {}, 'FAQs'),
      faqs.map(([q, a]) => el('details', {}, el('summary', {}, q), el('p', { class: 'meta' }, a))))));
}

async function certificationsView() {
  const [mine, classes] = await Promise.all([
    list('chalkline.certifications.list', { member_id: ME }),
    list('chalkline.classes.list')]);
  const rows = mine.map(c => {
    const cancel = c.status === 'booked'
      ? el('button', { type: 'button', class: 'btn ghost',
          onclick: () => act(() => write('chalkline.certifications.cancel_test',
            { certification_id: c.id }), 'Booking cancelled.') }, 'Cancel booking') : null;
    return el('tr', {},
      el('td', {}, el('strong', {}, c.class_name || c.kind)),
      el('td', {}, statusLabel(c.derived_status || c.status)),
      el('td', {}, c.status === 'booked' ? 'Session ' + day(c.scheduled_at)
        : c.status === 'cancelled' ? 'Cancelled · session ' + day(c.scheduled_at)
        : 'Issued ' + day(c.issued_at) + (c.expires_at ? ' · expires ' + day(c.expires_at) : '')),
      el('td', {}, cancel));
  });
  shell(el('div', {},
    el('section', { class: 'panel' }, el('h2', {}, 'Your certifications'),
      mine.length ? el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Class'), el('th', {}, 'Status'),
          el('th', {}, 'Dates'), el('th', {}, ''))),
        el('tbody', {}, rows))
        : el('p', {}, 'No certifications on file.')),
    el('h2', {}, 'Climbing classes'),
    el('p', {}, el('a', { href: '#/cl-competitions' }, 'View Full Schedule')),
    ['Intro Classes', 'Intermediate Classes', 'Outdoor Classes'].map(category =>
      el('section', {}, el('div', { class: 'dark-bar' }, category.replace(' Classes', '')),
        el('div', { class: 'grid' }, classes.filter(c => c.category === category).map(c => {
          const date = el('input', { type: 'date', value: '2026-11-21',
            'aria-label': 'Session date for ' + c.name });
          const book = c.certification_kind
            ? el('button', { type: 'button', class: 'btn primary' }, 'Book class')
            : el('button', { type: 'button', class: 'btn ghost', disabled: true }, 'Coming Soon');
          if (c.certification_kind) book.addEventListener('click', () => act(() => write('chalkline.certifications.book_test', {
            member_id: ME, class_id: c.id, scheduled_at: date.value + 'T09:00:00-08:00' }),
            c.name + ' booked for ' + date.value + ' at the member price ' + money(c.member_price_cents) + '.'));
          return photoCard(c.picture, c.name, [
            el('span', { class: 'pill' }, c.certification_kind ? 'Book' : 'Coming Soon'),
            el('h2', {}, c.name),
            el('div', { class: 'meta' }, c.duration_minutes + ' min · ' + money(c.price_cents)
              + ' · ' + (c.member_price_cents === 0 ? 'Free for Members' : money(c.member_price_cents) + ' for Members')),
            c.prerequisite_certification ? el('p', { class: 'meta' },
              'Need first: top-rope belay certification') : null,
            el('p', { class: 'meta' }, c.summary),
            el('div', { class: 'card-actions' }, c.certification_kind ? date : null, book)]);
        }))))));
}

async function guestPassesView() {
  const passes = await list('chalkline.guest_passes.list', { member_id: ME });
  const guest = el('input', { type: 'text', id: 'guest-name', placeholder: 'Guest name', 'aria-label': 'Guest name' });
  const issue = el('button', { type: 'button', class: 'btn primary' }, 'Issue guest pass');
  issue.addEventListener('click', () => {
    if (!guest.value.trim()) { say("Enter the guest's name to issue a guest pass.", true); guest.focus(); return; }
    act(() => write('chalkline.guest_passes.issue',
      { member_id: ME, guest_name: guest.value.trim() }),
      'Guest pass issued for ' + guest.value.trim() + ' this month.');
  });
  const recent = [...passes].sort((a, b) => b.issued_at.localeCompare(a.issued_at)).slice(0, 24);
  shell(el('div', {},
    el('section', { class: 'panel' }, el('h2', {}, 'Bring a guest'),
      el('p', { class: 'meta' }, 'One free pass per calendar month (gear included); '
        + 'passes do not accrue and cannot be used while frozen. '
        + 'First-time guests: two free every day.'),
      el('div', { class: 'form-row' }, el('label', {}, 'Guest', guest), issue)),
    el('section', { class: 'panel' }, el('h2', {}, plural(passes.length, 'guest pass') + ' on file'),
      el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Guest'), el('th', {}, 'Status'),
          el('th', {}, 'Issued'), el('th', {}, 'Expires'), el('th', {}, ''))),
        el('tbody', {}, recent.map(p => el('tr', {},
          el('td', {}, p.guest_name || 'Guest'),
          el('td', {}, statusLabel(p.derived_status || p.status)),
          el('td', {}, day(p.issued_at)), el('td', {}, day(p.expires_at)),
          el('td', {}, (p.derived_status || p.status) === 'issued' ? el('span', {},
            el('button', { type: 'button', class: 'btn',
              onclick: () => act(() => write('chalkline.guest_passes.redeem',
                { guest_pass_id: p.id }), 'Guest pass redeemed.') }, 'Redeem'), ' ',
            el('button', { type: 'button', class: 'btn ghost',
              onclick: () => act(() => write('chalkline.guest_passes.revoke',
                { guest_pass_id: p.id }), 'Guest pass revoked.') }, 'Revoke')) : null))))))));
}

let routeItems = [];
function renderRoutes() {
  const host = document.querySelector('#listing');
  if (!host) return;
  const items = routeItems.filter(r =>
    (state.discipline === 'all'
      || (state.discipline === 'boulder' ? r.style === 'boulder' : r.style !== 'boulder'))
    && (state.wall === 'all' || r.wall_id === state.wall)
    && matches(r, ['name', 'grade', 'style', 'color']));
  const shown = items.slice(0, state.routeShown);
  host.replaceChildren(
    el('p', { class: 'count-line' }, 'Showing ' + shown.length + ' of '
      + plural(items.length, 'route') + ' in the current set'),
    items.length ? el('div', { class: 'grid' }, shown.map(r => {
      const log = el('button', { type: 'button', class: 'btn primary' }, 'Log send');
      log.addEventListener('click', () => act(() => write('chalkline.sends.log',
        { member_id: ME, route_id: r.id }), 'Send logged on ' + r.name + '.'));
      const attempt = el('button', { type: 'button', class: 'btn' }, 'Log attempt');
      attempt.addEventListener('click', () => act(() => write('chalkline.sends.log',
        { member_id: ME, route_id: r.id, result: 'attempt' }), 'Attempt logged on ' + r.name + '.'));
      return photoCard(r.picture, r.name + ' on the ' + WALL_NAMES[r.wall_id], [
        el('span', { class: 'pill' }, WALL_NAMES[r.wall_id]),
        el('h2', {}, el('span', { class: 'swatch swatch-' + (r.color || 'gray').toLowerCase() }), r.name),
        el('div', { class: 'meta' }, statusLabel(r.style) + ' · set ' + day(r.set_at)),
        el('div', { class: 'card-actions' }, log, attempt)]);
    })) : el('div', { class: 'empty' }, 'No routes match — try a different search or filter.'),
    items.length > shown.length
      ? el('p', { class: 'more-row' }, el('button', { type: 'button', class: 'btn primary',
          onclick: () => { state.routeShown += 60; renderRoutes(); } },
          'Show more routes (' + (items.length - shown.length) + ' remaining)'))
      : null);
}
async function routesView() {
  routeItems = await listAll('chalkline.routes.list', { status: 'current' });
  const { search } = searchBar('Search colour, grade or style', renderRoutes);
  const chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'Bouldering or ropes' },
    [['all', 'All routes'], ['boulder', 'Bouldering'], ['ropes', 'Ropes']].map(([v, label]) =>
      el('button', { type: 'button', class: 'chip', 'aria-pressed': String(state.discipline === v),
        onclick: () => { state.discipline = v; render(); } }, label)));
  const wallSel = el('select', { 'aria-label': 'Filter by wall' },
    [['all', 'All walls'], ...Object.entries(WALL_NAMES)]
      .map(([v, label]) => el('option', { value: v, selected: state.wall === v ? true : false }, label)));
  wallSel.addEventListener('change', () => { state.wall = wallSel.value; renderRoutes(); });
  shell(el('div', {},
    el('section', { class: 'panel intro-panel' }, el('h2', {}, 'Routes Set For You'),
      el('p', { class: 'meta' }, 'Routesetting is the art of designing, building and testing '
        + 'paths on the wall. Climbs are reset regularly and are set by colour, for all ability '
        + 'levels, proportions and style preferences — whether you are climbing with friends, '
        + 'training for outdoor climbing, or preparing for competition.')),
    el('section', { class: 'panel tag-panel' }, el('h2', {}, 'What The Tag Tells You'),
      el('div', { class: 'chips', role: 'group', 'aria-label': 'Bouldering or ropes tag' },
        [['boulder', 'Bouldering'], ['ropes', 'Ropes']].map(([v, label]) =>
          el('button', { type: 'button', class: 'chip', 'aria-pressed': String(state.tagMode === v),
            onclick: () => { state.tagMode = v; render(); } }, label))),
      el('div', { class: 'tag-row' },
        el('div', { class: 'route-tag', 'aria-hidden': 'true' },
          el('span', { class: 'tag-grade' }, state.tagMode === 'boulder' ? 'V4' : '5.10c'),
          el('span', { class: 'tag-color' }, 'Blue'),
          el('span', { class: 'tag-setter' }, 'Setter · set date')),
        el('p', { class: 'meta' }, state.tagMode === 'boulder'
          ? 'Bouldering tags show the V-grade and hold colour; follow one colour from the start '
            + 'holds to the top. 129 boulder problems are up now.'
          : 'Rope tags show the YDS grade and hold colour for lead and top-rope lines. '
            + '149 rope routes are up now; setters rotate each wall every few weeks and retired '
            + 'sets stay in your send history.'))),
    el('section', { class: 'panel latest-panel' }, el('h2', {}, 'Latest Sets'),
      Object.entries(WALL_NAMES).map(([wall, name]) => {
        const rows = routeItems.filter(r => r.wall_id === wall);
        const latest = rows.map(r => r.set_at).sort().pop();
        return el('p', { class: 'meta' }, el('strong', {}, name + ': '),
          rows.length + ' routes, latest set ' + (latest ? day(latest) : '—'));
      })),
    el('div', { class: 'toolbar' }, search, wallSel), chips,
    el('div', { id: 'listing' })));
  renderRoutes();
}

async function sendsView() {
  const [sends, routes] = await Promise.all([
    list('chalkline.sends.list', { member_id: ME }),
    listAll('chalkline.routes.list')]);
  const routeName = Object.fromEntries(routes.map(r => [r.id, r.name]));
  const recent = [...sends].sort((a, b) => b.logged_at.localeCompare(a.logged_at)).slice(0, 40);
  const sent = sends.filter(s => s.result === 'sent').length;
  shell(el('div', {},
    el('div', { class: 'stats' },
      el('div', { class: 'stat' }, el('b', {}, fmt(sends.length)), el('span', {}, 'Logged climbs')),
      el('div', { class: 'stat' }, el('b', {}, fmt(sent)), el('span', {}, 'Sends')),
      el('div', { class: 'stat' }, el('b', {}, fmt(sends.length - sent)), el('span', {}, 'Attempts'))),
    el('section', { class: 'panel' }, el('h2', {}, 'Recent sends'),
      el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Route'), el('th', {}, 'Result'),
          el('th', {}, 'When'), el('th', {}, 'Note'), el('th', {}, ''))),
        el('tbody', {}, recent.map(s => {
          const note = el('input', { type: 'text', value: s.note || '',
            'aria-label': 'Note for send on ' + (routeName[s.route_id] || s.route_name || 'route') });
          const save = el('button', { type: 'button', class: 'btn ghost' }, 'Save note');
          save.addEventListener('click', () => act(() => write('chalkline.sends.update',
            { send_id: s.id, note: note.value || null }), 'Send updated.'));
          return el('tr', {},
            el('td', {}, el('strong', {}, routeName[s.route_id] || s.route_name || 'Retired route'),
              el('div', { class: 'meta' }, WALL_NAMES[s.wall_id] || '')),
            el('td', {}, s.result === 'sent' ? 'Sent' : 'Attempt'),
            el('td', {}, day(s.logged_at)), el('td', {}, note), el('td', {}, save));
        }))))));
}

let calItems = [];
function calCard(x) {
  const past = x.status === 'completed';
  const cats = x.categories || [];
  const picker = !past && !x.registered && cats.length > 1
    ? el('select', { 'aria-label': 'Category for ' + x.name },
        el('option', { value: '' }, 'Category'),
        cats.map(c => el('option', { value: c }, statusLabel(c))))
    : null;
  const action = x.registrable === false || x.kind === 'sale'
    ? el('span', { class: 'pill warn' }, 'Gear sale · Nov 20–30')
    : past ? el('span', { class: 'pill done' }, 'Completed')
    : x.registered
      ? el('button', { type: 'button', class: 'btn',
          onclick: () => act(() => write('chalkline.competitions.unregister',
            { competition_id: x.id, member_id: ME }), 'Registration cancelled for ' + x.name + '.') },
          'Unregister')
      : el('span', { class: 'register-action' }, picker,
          el('button', { type: 'button', class: 'btn yellow',
            onclick: () => {
              if (picker && !picker.value) { say('Choose a category for ' + x.name + ' first.', true); return; }
              act(() => write('chalkline.competitions.register',
                { competition_id: x.id, member_id: ME, ...(picker ? { category: picker.value } : {}) }),
                'Registered for ' + x.name + (picker ? ' (' + picker.value + ')' : '') + '.');
            } },
            'Register \u2192'));
  return { past, action };
}
function renderCalendar() {
  const host = document.querySelector('#listing');
  if (!host) return;
  const inRange = x => {
    const d = x.starts_at.slice(0, 10);
    if (state.calMode === 'month') return d.startsWith(state.calMonth);
    if (state.calMode === 'day') return d === state.calDay;
    const start = new Date(state.calDay + 'T12:00:00-08:00');
    const diff = (new Date(d + 'T12:00:00-08:00') - start) / 864e5;
    return diff >= 0 && diff < 7;
  };
  const items = calItems.filter(x => inRange(x)
    && (state.calKind === 'all' || x.kind === state.calKind || x.category === state.calKind)
    && matches(x, ['name', 'category', 'instructor']))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  if (state.calMode === 'month') {
    const [y, m] = state.calMonth.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const startOffset = (first.getUTCDay() + 6) % 7; // weeks start Monday
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(el('div', { class: 'cal-day cal-blank' }));
    for (let d = 1; d <= daysInMonth; d++) {
      const key = state.calMonth + '-' + String(d).padStart(2, '0');
      const dow = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'][(startOffset + d - 1) % 7];
      const dayItems = items.filter(x => x.starts_at.startsWith(key));
      cells.push(el('div', { class: 'cal-day' },
        el('div', { class: 'cal-day-head' }, el('span', {}, dow), el('b', {}, String(d))),
        dayItems.map(x => {
          const { past, action } = calCard(x);
          return el('article', { class: 'cal-card' },
            el('div', { class: 'cal-card-body' },
              el('span', { class: 'pill' }, x.category),
              el('div', { class: 'cal-time' }, time(x.starts_at)),
              el('h3', {}, x.name),
              el('div', { class: 'meta' }, x.instructor + ' \u00b7 ' + x.duration_minutes + ' min'),
              el('p', { class: 'meta' }, x.summary),
              el('div', { class: 'card-actions' }, action,
                x.registered && !past ? el('span', { class: 'pill' }, 'Registered' + (x.registered_category && (x.categories || []).length > 1 ? ' \u00b7 ' + x.registered_category : '')) : null)));
        })));
    }
    host.replaceChildren(
      el('p', { class: 'count-line' }, plural(items.length, 'event') + ' in ' + state.calMonth),
      el('div', { class: 'cal-grid' }, cells));
    return;
  }
  host.replaceChildren(
    el('p', { class: 'count-line' }, plural(items.length, 'event')),
    items.length ? el('div', { class: 'grid' }, items.map(x => {
      const { past, action } = calCard(x);
      return el('article', { class: 'card text-card' }, el('div', { class: 'card-body' }, [
        el('span', { class: 'pill' }, x.category),
        el('h2', {}, x.name),
        el('div', { class: 'meta' }, day(x.starts_at) + ' \u00b7 ' + time(x.starts_at)
          + ' \u00b7 ' + x.duration_minutes + ' min'),
        el('div', { class: 'meta' }, 'With ' + x.instructor),
        el('p', { class: 'meta' }, x.summary),
        el('div', { class: 'card-actions' }, action,
          x.registered && !past ? el('span', { class: 'pill' }, 'Registered' + (x.registered_category && (x.categories || []).length > 1 ? ' \u00b7 ' + x.registered_category : '')) : null)]));
    })) : el('div', { class: 'empty' }, 'Nothing on the calendar here \u2014 step to another month.'));
}
async function competitionsView() {
  calItems = await list('chalkline.competitions.list');
  const { search } = searchBar('Search classes, events and instructors', renderCalendar);
  const chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'Calendar category' },
    [['all', 'All'], ['event', 'Events'], ['competition', 'Competitions'],
     ['Meet Up', 'Meet-ups'], ['Social', 'Social'], ['Class', 'Classes']]
      .map(([v, label]) => el('button', { type: 'button', class: 'chip',
        'aria-pressed': String(state.calKind === v),
        onclick: () => { state.calKind = v; render(); } }, label)));
  const modes = el('div', { class: 'chips', role: 'group', 'aria-label': 'Day, week or month' },
    [['day', 'Day'], ['week', 'Week'], ['month', 'Month']].map(([v, label]) =>
      el('button', { type: 'button', class: 'chip', 'aria-pressed': String(state.calMode === v),
        onclick: () => { state.calMode = v; render(); } }, label)));
  const step = delta => {
    const [y, m] = state.calMonth.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    state.calMonth = d.toISOString().slice(0, 7);
    state.calDay = state.calMonth + '-01';
    render();
  };
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(state.calMonth + '-01T12:00:00Z'));
  shell(el('div', {},
    el('p', { class: 'crumb' }, 'Home / Calendar'),
    el('h1', { class: 'page-title' }, 'Calendar'),
    el('div', { class: 'toolbar' }, search),
    chips,
    el('div', { class: 'toolbar' }, modes,
      el('button', { type: 'button', class: 'btn ghost', onclick: () => step(-1) }, '‹ Prev'),
      el('strong', { class: 'month-label' }, monthLabel),
      el('button', { type: 'button', class: 'btn ghost', onclick: () => step(1) }, 'Next ›'),
      el('button', { type: 'button', class: 'btn ghost',
        onclick: () => { state.calMonth = '2026-11'; state.calDay = '2026-11-15'; render(); } }, 'Today'),
      el('button', { type: 'button', class: 'btn ghost',
        onclick: () => { state.calKind = 'all'; state.query = ''; render(); } }, 'Reset filters')),
    el('div', { class: 'day-strip', 'aria-label': 'Days in ' + monthLabel },
      Array.from({ length: new Date(Date.UTC(...state.calMonth.split('-').map(Number), 0)).getUTCDate() },
        (_, i) => i + 1).map(d => {
          const key = state.calMonth + '-' + String(d).padStart(2, '0');
          return el('button', { type: 'button', class: 'day-chip',
            'aria-pressed': String(state.calMode === 'day' && state.calDay === key),
            onclick: () => { state.calDay = key; state.calMode = 'day'; render(); } }, String(d));
        })),
    el('div', { id: 'listing' })));
  renderCalendar();
}

async function render() {
  state.route = routeFromHash();
  try {
    if (state.route === 'cl-membership') await membershipView();
    else if (state.route === 'cl-certifications') await certificationsView();
    else if (state.route === 'cl-guest-passes') await guestPassesView();
    else if (state.route === 'cl-routes') await routesView();
    else if (state.route === 'cl-sends') await sendsView();
    else await competitionsView();
  } catch (e) {
    shell(el('div', { class: 'empty' }, 'Could not load this page: ' + e.message));
  }
}
addEventListener('hashchange', render);

(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname);
      ({ csrf } = await request('/session', 'POST', { token }));
    } else {
      ({ csrf } = await request('/session'));
    }
    await request('/api/tools');
    try {
      const manifest = await (await fetch('/pictures/manifest.json')).json();
      creditList = manifest.pictures || [];
      credits = Object.fromEntries(creditList.map(c => [c.file, c.attribution]));
    } catch { /* credits are best-effort; the manifest ships with the GUI */ }
    await call('chalkline.memberships.list', { member_id: ME, limit: 1 });
    await render();
  } catch (e) {
    $app.replaceChildren(el('p', { class: 'loading' },
      'Open the access link printed by the Web Host to view Chalkline. (' + e.message + ')'));
  }
})();
