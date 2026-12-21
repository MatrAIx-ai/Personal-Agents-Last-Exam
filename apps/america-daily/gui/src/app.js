// America Daily web pages on the shared PALE Web Host. Every value shown comes from an America Daily MCP
// read through the Host's fixed Agent connection, and every change is an America Daily MCP write: there is
// no browser-side business store. Routes live in the URL hash (#/article/ID), so reload, back/forward and
// direct visits restore the same page. Writes send the version of the last read and keep one request_id per
// intended change, so a retry after a lost response cannot apply it twice; a stale view reports the conflict.
// The publication's real name is replaced on screen by "America Daily"; MCP data keeps the captured text.

const SECTIONS = [['us', 'U.S.'], ['politics', 'Politics'], ['sports', 'Sports'], ['entertainment', 'Entertainment'], ['life', 'Life'],
  ['money', 'Money'], ['travel', 'Travel'], ['opinion', 'Opinion'], ['weather', 'Weather'], ['more', 'More']];
const SECTION_NAME = Object.fromEntries([['home', 'Home'], ...SECTIONS]);
const T = name => 'america-daily.' + name;

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
// Captured text keeps its own wording, except the real publication name, which the App never shows.
const txt = s => String(s ?? '').replace(/USA TODAY/g, 'America Daily').replace(/USA Today/g, 'America Daily').replace(/usatoday\.com/gi, 'the source site');
const money = (minor, cur = 'USD') => '$' + (minor / 100).toFixed(2) + (cur === 'USD' ? '' : ' ' + cur);
const fmt = iso => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET' : '';
const fmtDay = iso => iso ? new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '';
const STATUS_WORDS = { none: 'No subscription', trial: 'Introductory offer', active: 'Active', cancel_pending: 'Cancels at period end', renewal_pending: 'Renewal pending', expired: 'Expired' };

const state = { csrf: '', version: null, now: null, pending: new Map(), busy: false, account: null };
const app = document.querySelector('#app');
const status = el('p', { id: 'status', role: 'status', 'aria-live': 'polite' }, 'Connecting...');
const main = el('main', { class: 'ad-main' });
const dateline = el('div', { class: 'dateline' }), edition = el('div', { class: 'edition' });
const navList = el('ul');
const signin = el('a', { class: 'btn', href: '#/account', 'data-nav': 'account' }, 'Account');
const subscribeLink = el('a', { class: 'btn primary', href: '#/subscription', 'data-nav': 'subscription' }, 'Subscribe');

function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; }
function ok(message) { status.textContent = message; delete status.dataset.error; }
async function request(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {}, ...(body ? { body: JSON.stringify(body) } : {}) });
  const out = await r.json(); if (!r.ok) throw Error(out.error || 'Request failed'); return out;
}
const MESSAGES = {
  stale_version: 'This page changed since it was loaded. Refresh the page before trying again.',
  not_found: 'That item is not available at this time.', already_saved: 'This article is already saved.', already_following: 'You already follow this topic.',
  payment_declined: 'The simulated payment was declined. Nothing was changed.', intro_offer_used: 'The introductory offer is for new customers only and was already used.',
  already_subscribed: 'You already have a subscription in effect.', permission_denied: 'This action is not allowed for the current account and policy.'
};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) state.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), { code: r.status });
  return r;
}
// One request_id per intended change: reused if the same change is retried after an unknown outcome.
async function write(name, args, done) {
  if (state.busy) return;
  const key = name + JSON.stringify(args) + JSON.stringify(state.version);
  if (!state.pending.has(key)) state.pending.set(key, 'web-' + crypto.randomUUID());
  state.busy = true; app.setAttribute('aria-busy', 'true');
  try {
    const r = await call(name, { ...args, expected_version: state.version, request_id: state.pending.get(key) });
    state.pending.delete(key);
    await render();
    ok(done || 'Saved.');
    return r;
  } catch (e) {
    if (e.code) state.pending.delete(key);
    showError(e);
    if (e.code === 'stale_version') main.prepend(el('p', { class: 'note' }, 'Someone or something else changed this account. ', el('button', { class: 'btn', type: 'button', onclick: () => render().then(() => ok('Refreshed.')) }, 'Refresh')));
  } finally { state.busy = false; app.setAttribute('aria-busy', 'false'); }
}
const button = (label, name, args, done, cls = 'btn') => el('button', { type: 'button', class: cls, 'data-action': name.replace('america-daily.', ''), onclick: () => write(name, args, done) }, label);

function route() {
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  const parts = (path || '/').split('/').filter(Boolean);
  return { name: parts[0] || 'home', id: parts[1] ? decodeURIComponent(parts[1]) : null, query: new URLSearchParams(query || '') };
}
function storyRow(a, { lead = false } = {}) {
  const kicker = el('div', { class: 'kicker' + (a.sponsored ? ' signal' : '') }, a.sponsored ? 'Sponsored' : txt(a.label || SECTION_NAME[a.section] || a.section),
    a.body_status === 'available' ? el('span', { class: 'badge full' }, 'Full text') : null,
    a.kind !== 'story' ? el('span', { class: 'badge' }, a.kind === 'video' ? 'Video' : 'Gallery') : null);
  const link = el('a', { href: '#/article/' + encodeURIComponent(a.article_id) }, txt(a.headline));
  return el('div', { class: lead ? 'lead' : 'story', 'data-article-id': a.article_id }, kicker, lead ? el('h2', {}, link) : el('h3', {}, link),
    el('div', { class: 'meta' }, 'Published by ' + fmt(a.visible_from)));
}

const pages = {
  async home() { return pages.section('home'); },
  async section(id) {
    const f = (await call(T('front.get'), { section_id: id, limit: 25 })).front;
    const head = el('div', {}, el('h2', { class: 'block-title' }, id === 'home' ? 'Top stories' : SECTION_NAME[id] || id),
      f.captured_front ? el('p', { class: 'meta' }, 'Front page as captured ' + fmt(f.captured_front.captured_at) + '.') : el('p', { class: 'note' }, 'No front page of this section was captured at or before this time. Latest published stories are listed instead.'));
    const placed = f.placements;
    const left = el('section', { 'aria-label': 'Front page' }, head, placed.length ? [storyRow(placed[0], { lead: true }), placed.slice(1).map(a => storyRow(a))] : f.latest.slice(0, 12).map(a => storyRow(a)));
    const rail = el('aside', { class: 'rail', 'aria-label': 'Latest' }, el('h2', {}, 'Latest'), f.latest.slice(0, 15).map(a => storyRow(a)));
    return el('div', { class: 'layout' }, left, rail);
  },
  async article(id) {
    const r = await call(T('articles.get'), { article_id: id }), a = r.article;
    const tools = el('div', { class: 'tools' },
      r.saved ? button('Unsave', T('saved.remove'), { article_id: id }, 'Removed from saved.') : button('Save', T('saved.add'), { article_id: id }, 'Saved for later.', 'btn primary'),
      button('Mark as read', T('history.record'), { article_id: id }, 'Added to your reading history.'));
    if (a.topic_id) {
      const followed = (await call(T('topics.list'), { followed_only: true })).topics.some(t => t.topic_id === a.topic_id);
      tools.append(followed ? button('Unfollow ' + txt(a.label), T('topics.unfollow'), { topic_id: a.topic_id }, 'Topic unfollowed.') : button('Follow ' + txt(a.label), T('topics.follow'), { topic_id: a.topic_id }, 'Topic followed.'));
    }
    const facts = el('dl', { class: 'facts' },
      a.byline ? [el('dt', {}, 'By'), el('dd', {}, txt(a.byline))] : null,
      a.published_label ? [el('dt', {}, 'Published'), el('dd', {}, a.published_label)] : null,
      a.updated_label ? [el('dt', {}, 'Updated'), el('dd', {}, a.updated_label)] : null,
      [el('dt', {}, 'In this edition since'), el('dd', {}, fmt(a.visible_from))],
      [el('dt', {}, 'Source'), el('dd', {}, 'Real page, captured ' + a.provenance.captures.map(c => c.crawl_date).filter((x, i, l) => l.indexOf(x) === i).join(', '))]);
    const body = a.body_status === 'available'
      ? el('div', { class: 'body' }, a.body.map(b => b.type === 'heading' ? el('h3', {}, txt(b.text)) : el('p', {}, txt(b.text))))
      : el('div', { class: 'note', 'data-body': 'unavailable' }, 'Article text unavailable in this edition. ', txt(a.body_unavailable_reason));
    return el('article', { class: 'full', 'data-article-id': a.article_id },
      el('div', { class: 'kicker' }, txt(a.label || SECTION_NAME[a.section] || a.section)),
      el('h2', {}, txt(a.page_title || a.headline)), a.page_title && a.page_title !== a.headline ? el('p', { class: 'meta' }, 'Front-page headline: ' + txt(a.headline)) : null,
      facts, tools,
      a.correction_note ? el('div', { class: 'correction', 'data-correction': 'true' }, txt(a.correction_note)) : null,
      body,
      a.crawl_summary ? el('div', { class: 'note plain' }, el('strong', {}, 'Crawler summary. '), txt(a.crawl_summary.text), ' ', el('em', {}, a.crawl_summary.note)) : null,
      a.captions_text.length ? el('div', { class: 'note plain' }, el('strong', {}, 'Image captions as recorded (images not included): '), a.captions_text.map(c => el('p', {}, txt(c)))) : null,
      a.revisions.length > 1 || (a.revisions[0] && !a.revisions[0].captured) ? el('div', { class: 'panel' }, el('h3', {}, 'Versions'),
        el('ul', {}, a.revisions.map(v => el('li', {}, 'Version ' + v.revision + (v.valid_from ? ' from ' + fmt(v.valid_from) : '') + ': ' + (v.captured ? 'captured. ' : 'not captured. ') + v.note)))) : null);
  },
  async search(_, q) {
    const query = q.get('q') || '', section = q.get('section') || '', kind = q.get('kind') || '', offset = Number(q.get('offset') || 0);
    const input = el('input', { type: 'search', name: 'q', value: query, placeholder: 'Search headlines and full text', 'aria-label': 'Search' });
    const sec = el('select', { name: 'section', 'aria-label': 'Section' }, el('option', { value: '' }, 'All sections'), SECTIONS.map(([v, l]) => el('option', { value: v, selected: v === section }, l)));
    const kd = el('select', { name: 'kind', 'aria-label': 'Kind' }, el('option', { value: '' }, 'All kinds'), [['story', 'Stories'], ['video', 'Videos'], ['gallery', 'Galleries']].map(([v, l]) => el('option', { value: v, selected: v === kind }, l)));
    const form = el('form', { class: 'search', role: 'search', onsubmit: e => { e.preventDefault(); const p = new URLSearchParams(); if (input.value) p.set('q', input.value); if (sec.value) p.set('section', sec.value); if (kd.value) p.set('kind', kd.value); location.hash = '#/search?' + p; } },
      input, sec, kd, el('button', { class: 'btn primary', type: 'submit' }, 'Search'));
    const args = { limit: 20, offset }; if (query) args.query = query; if (section) args.section = section; if (kind) args.kind = kind;
    const r = await call(T('articles.search'), args);
    const page = n => { const p = new URLSearchParams(q); p.set('offset', String(n)); return '#/search?' + p; };
    return el('section', { 'aria-label': 'Search' }, el('h2', { class: 'block-title' }, 'Search'), form,
      el('p', { class: 'meta', id: 'result-count' }, r.total + ' result' + (r.total === 1 ? '' : 's') + (query ? ' for "' + query + '"' : '')),
      r.results.length ? r.results.map(a => storyRow(a)) : el('p', { class: 'note plain' }, 'No published stories match. Try other words.'),
      el('div', { class: 'pager' }, offset > 0 ? el('a', { class: 'btn', href: page(Math.max(0, offset - 20)) }, 'Newer') : null,
        offset + 20 < r.total ? el('a', { class: 'btn', href: page(offset + 20) }, 'Older') : null));
  },
  async saved() {
    const s = (await call(T('saved.list'))).saved;
    return el('section', { class: 'panel', 'aria-label': 'Saved' }, el('h2', {}, 'Saved stories'),
      s.length ? s.map(x => el('div', { class: 'topic', 'data-saved-id': x.article_id }, el('div', {}, storyRow(x.article)), button('Remove', T('saved.remove'), { article_id: x.article_id }, 'Removed from saved.')))
        : el('p', { class: 'note plain' }, 'Nothing saved yet. Use Save on any story.'));
  },
  async history() {
    const h = (await call(T('history.list'), { limit: 100 })).history;
    return el('section', { class: 'panel', 'aria-label': 'History' }, el('h2', {}, 'Reading history'),
      el('p', { class: 'meta' }, 'Only stories marked as read are listed; opening a story does not record it.'),
      h.length ? h.map(x => el('div', { class: 'story', 'data-history-id': x.entry_id }, el('div', { class: 'meta' }, 'Read ' + fmt(x.read_at)), el('h3', {}, el('a', { href: '#/article/' + encodeURIComponent(x.article_id) }, txt(x.article.headline)))))
        : el('p', { class: 'note plain' }, 'No reading history yet.'));
  },
  async topics(_, q) {
    const query = q.get('q') || '';
    const all = (await call(T('topics.list'), query ? { query } : {})).topics;
    const input = el('input', { type: 'search', value: query, placeholder: 'Find a topic', 'aria-label': 'Find a topic' });
    const row = t => el('div', { class: 'topic', 'data-topic-id': t.topic_id }, el('div', {}, el('strong', {}, txt(t.name)), el('small', {}, t.visible_records + ' stories')),
      t.followed ? button('Unfollow', T('topics.unfollow'), { topic_id: t.topic_id }, 'Topic unfollowed.') : button('Follow', T('topics.follow'), { topic_id: t.topic_id }, 'Topic followed.'));
    const followed = all.filter(t => t.followed);
    return el('div', {}, el('section', { class: 'panel', 'aria-label': 'Followed topics' }, el('h2', {}, 'Followed topics'), followed.length ? followed.map(row) : el('p', { class: 'note plain' }, 'You do not follow any topic yet.')),
      el('section', { class: 'panel', 'aria-label': 'All topics' }, el('h2', {}, 'All topics'),
        el('form', { class: 'search', onsubmit: e => { e.preventDefault(); location.hash = '#/topics' + (input.value ? '?q=' + encodeURIComponent(input.value) : ''); } }, input, el('button', { class: 'btn', type: 'submit' }, 'Find')),
        all.filter(t => !t.followed).slice(0, 40).map(row)));
  },
  async account() {
    const a = (await call(T('account.get'))).account, alerts = (await call(T('alerts.list'))).alerts;
    const p = a.preferences;
    const reminders = el('input', { type: 'checkbox', name: 'email_reminders', checked: p.email_reminders });
    const sectionSel = el('select', { name: 'default_section' }, ['home', ...SECTIONS.map(s => s[0])].map(v => el('option', { value: v, selected: v === p.default_section }, SECTION_NAME[v])));
    const size = el('select', { name: 'text_size' }, [['standard', 'Standard'], ['large', 'Large']].map(([v, l]) => el('option', { value: v, selected: v === p.text_size }, l)));
    const form = el('form', { 'aria-label': 'Preferences', onsubmit: e => { e.preventDefault();
      const patch = {}; if (reminders.checked !== p.email_reminders) patch.email_reminders = reminders.checked; if (sectionSel.value !== p.default_section) patch.default_section = sectionSel.value; if (size.value !== p.text_size) patch.text_size = size.value;
      if (!Object.keys(patch).length) return ok('No changes to save.');
      write(T('preferences.update'), { patch }, 'Preferences saved.'); } },
      el('label', { class: 'check' }, reminders, 'Email me renewal reminders'),
      el('label', { class: 'field' }, 'Open the App on', sectionSel), el('label', { class: 'field' }, 'Text size', size),
      el('button', { class: 'btn primary', type: 'submit' }, 'Save preferences'));
    return el('div', {},
      el('section', { class: 'panel', 'aria-label': 'Profile' }, el('h2', {}, 'Account'),
        el('dl', { class: 'facts' }, el('dt', {}, 'Name'), el('dd', {}, a.display_name), el('dt', {}, 'Email'), el('dd', {}, a.email),
          el('dt', {}, 'Subscription'), el('dd', {}, STATUS_WORDS[a.subscription.status] + (a.subscription.plan_name ? ', ' + a.subscription.plan_name : '')),
          el('dt', {}, 'Payment method'), el('dd', {}, a.payment_method.label)),
        el('p', { class: 'meta' }, 'Fictional reader account (generated). ' + a.generated.method),
        el('div', { class: 'row' }, el('a', { class: 'btn', href: '#/saved' }, 'Saved (' + a.counts.saved + ')'), el('a', { class: 'btn', href: '#/history' }, 'History (' + a.counts.history + ')'),
          el('a', { class: 'btn', href: '#/topics' }, 'Topics (' + a.counts.topics + ')'), el('a', { class: 'btn', href: '#/subscription' }, 'Subscription and billing'))),
      el('section', { class: 'panel', 'aria-label': 'Preferences' }, el('h2', {}, 'Preferences'), form),
      el('section', { class: 'panel', 'aria-label': 'Alerts' }, el('h2', {}, 'Alerts'), alerts.length ? alerts.map(x => el('div', { class: 'story', 'data-alert-id': x.alert_id },
        el('div', { class: 'meta' }, fmt(x.at)), el('strong', {}, 'Renewal reminder: next charge ' + money(x.next_charge.amount_minor) + ' on ' + fmt(x.next_charge.at)))) : el('p', { class: 'note plain' }, 'No alerts.')));
  },
  async subscription() {
    const s = (await call(T('subscription.get'))).subscription, { plans, terms } = await call(T('subscription.plans')), bills = (await call(T('billing.list'))).bills;
    const manage = el('section', { class: 'panel', 'aria-label': 'Your subscription', 'data-sub-status': s.status }, el('h2', {}, 'Your subscription'),
      el('dl', { class: 'facts' }, el('dt', {}, 'Status'), el('dd', { id: 'sub-status' }, STATUS_WORDS[s.status]),
        s.plan_name ? [el('dt', {}, 'Plan'), el('dd', {}, s.plan_name)] : null,
        s.period_end ? [el('dt', {}, 'Current period ends'), el('dd', {}, fmt(s.period_end))] : null,
        s.subscription_id ? [el('dt', {}, 'Auto-renew'), el('dd', { id: 'auto-renew' }, s.auto_renew ? 'On' : 'Off')] : null,
        s.next_charge ? [el('dt', {}, 'Next charge'), el('dd', {}, money(s.next_charge.amount_minor) + ' on ' + fmt(s.next_charge.at))] : null),
      el('p', { class: 'meta' }, 'Payments are simulated; no real charge is made.'));
    const actions = el('div', { class: 'row' });
    if (['trial', 'active'].includes(s.status)) {
      actions.append(s.auto_renew ? button('Turn auto-renew off', T('subscription.set_auto_renew'), { enabled: false }, 'Auto-renew is off.') : button('Turn auto-renew on', T('subscription.set_auto_renew'), { enabled: true }, 'Auto-renew is on.'));
      actions.append(el('button', { type: 'button', class: 'btn danger', 'data-action': 'cancel-preview', onclick: () => confirmCancel() }, 'Cancel subscription'));
    }
    if (s.status === 'cancel_pending') actions.append(button('Keep my subscription', T('subscription.resume'), {}, 'Cancellation withdrawn.', 'btn primary'));
    if (s.status === 'renewal_pending') actions.append(el('p', { class: 'note' }, 'The period has ended; the renewal charge is recorded when the billing cycle closes.'));
    manage.append(actions);
    const canStart = !s.has_access;
    const planCards = el('div', { class: 'plans' }, plans.map(p => el('div', { class: 'plan', 'data-plan-id': p.plan_id }, el('strong', {}, p.name),
      el('div', { class: 'price' }, money(p.price_minor) + ' / ' + (p.period.unit === 'year' ? 'year' : p.period.count === 1 ? 'week' : p.period.count + ' weeks')),
      p.intro ? el('div', { class: 'kicker signal' }, money(p.intro.price_minor) + ' for the first ' + p.intro.period.count + ' weeks, new customers') : null,
      el('ul', {}, p.includes.map(i => el('li', {}, i))), p.note ? el('p', { class: 'meta' }, p.note) : null,
      canStart && p.intro && !s.intro_offer_used ? button('Start ' + money(p.intro.price_minor) + ' offer', T('subscription.start_trial'), { plan_id: p.plan_id }, 'Introductory offer started.', 'btn primary') : null,
      canStart ? button('Subscribe at ' + money(p.price_minor), T('subscription.subscribe'), { plan_id: p.plan_id }, 'Subscribed.') : null)));
    return el('div', {}, manage,
      el('section', { class: 'panel', 'aria-label': 'Plans' }, el('h2', {}, 'Plans'), el('p', { class: 'meta' }, 'Plans and prices as offered on Dec 6, 2026.'), planCards,
        el('h3', {}, 'Terms'), el('ul', {}, terms.rules.map(t => el('li', {}, txt(t))))),
      el('section', { class: 'panel', 'aria-label': 'Billing history' }, el('h2', {}, 'Billing history'), bills.length ? el('table', { class: 'bills' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Date'), el('th', {}, 'Plan'), el('th', {}, 'Kind'), el('th', {}, 'Amount'), el('th', {}, 'Result'))),
        el('tbody', {}, bills.map(b => el('tr', { 'data-bill-id': b.bill_id }, el('td', {}, fmt(b.at)), el('td', {}, plans.find(p => p.plan_id === b.plan_id).name),
          el('td', {}, { intro: 'Introductory', initial: 'First period', renewal: 'Renewal' }[b.kind]), el('td', {}, money(b.amount_minor)), el('td', {}, b.status === 'paid' ? 'Paid (simulated)' : 'Declined'))))) : el('p', { class: 'note plain' }, 'No charges yet.')));
  }
};
async function confirmCancel() {
  try {
    const p = (await call(T('subscription.cancel_preview'))).preview;
    const dialog = el('dialog', { 'aria-label': 'Cancel subscription' }, el('h2', {}, 'Cancel subscription?'),
      el('p', {}, 'Your access continues until ' + fmt(p.effective_end) + '. Refund: ' + money(p.refund_minor) + '.'), el('p', { class: 'meta' }, txt(p.terms)), el('p', { class: 'meta' }, p.retention_note),
      el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn', onclick: () => { dialog.close(); dialog.remove(); } }, 'Keep subscription'),
        el('button', { type: 'button', class: 'btn danger', 'data-action': 'confirm-cancel', onclick: async () => { dialog.close(); dialog.remove(); await write(T('subscription.cancel'), {}, 'Cancellation scheduled for the end of the period.'); } }, 'Confirm cancellation')));
    document.body.append(dialog); dialog.showModal();
  } catch (e) { showError(e); }
}

let ticket = 0;
async function render() {
  const t = ++ticket, r = route();
  app.setAttribute('aria-busy', 'true');
  try {
    const acct = (await call(T('account.get'))).account;
    state.account = acct;
    document.body.classList.toggle('large', acct.preferences.text_size === 'large');
    const listed = await call(T('sections.list')), secs = listed.sections;
    state.now = listed.virtual_now;
    dateline.textContent = fmtDay(state.now);
    edition.textContent = 'Snapshot edition: Dec 6 to 14, 2026';
    subscribeLink.textContent = acct.subscription.has_access ? 'Subscription' : 'Subscribe';
    navList.replaceChildren(...[['home', 'Home'], ...SECTIONS.filter(([id]) => secs.find(s => s.section_id === id)?.visible_records)].map(([id, label]) =>
      el('li', {}, el('a', { href: id === 'home' ? '#/' : '#/section/' + id, 'aria-current': (r.name === 'home' && id === 'home') || (r.name === 'section' && r.id === id) ? 'page' : false }, label))),
      ...[['search', 'Search'], ['saved', 'Saved'], ['topics', 'Topics']].map(([id, label]) => el('li', {}, el('a', { href: '#/' + id, 'aria-current': r.name === id ? 'page' : false }, label))));
    const view = pages[r.name] ? await pages[r.name](r.id, r.query) : el('p', { class: 'note' }, 'Page not found. ', el('a', { href: '#/' }, 'Go to the front page'));
    if (t !== ticket) return;
    main.replaceChildren(view);
    document.title = (r.name === 'article' ? (view.querySelector('h2')?.textContent || 'Article') : r.name === 'section' ? SECTION_NAME[r.id] : r.name === 'home' ? 'Home' : r.name[0].toUpperCase() + r.name.slice(1)) + ' · America Daily';
    if (status.dataset.error !== 'true') ok('Up to date as of ' + fmt(state.now) + '.');
  } catch (e) { if (t === ticket) { main.replaceChildren(el('p', { class: 'note' }, e.message, ' ', el('a', { href: '#/' }, 'Go to the front page'))); showError(e); } }
  finally { if (t === ticket) app.setAttribute('aria-busy', 'false'); }
}

app.replaceChildren(
  el('header', { class: 'ad-top' }, el('div', { class: 'ad-wrap ad-mast' }, el('div', {}, dateline, el('h1', {}, el('a', { href: '#/' }, 'America Daily'))),
    el('div', { class: 'right' }, edition, el('div', { class: 'acct' }, subscribeLink, signin)))),
  el('nav', { class: 'ad-nav', 'aria-label': 'Sections' }, navList),
  main,
  el('div', { class: 'ad-wrap' }, status),
  el('footer', { class: 'ad-foot ad-wrap' }, 'America Daily is a simulated news site built from a dated snapshot of real public pages (Dec 6 to 14, 2026). Images are not included. ',
    'Not in this edition: live updates, puzzles, newsletters, sharing, plan changes and retention offers.'));
window.addEventListener('hashchange', () => { delete status.dataset.error; render(); });
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({ csrf: state.csrf } = await request('/session', 'POST', { token })); }
    else ({ csrf: state.csrf } = await request('/session'));
    if (!location.hash || location.hash === '#') {
      const a = (await call(T('account.get'))).account;
      if (a.preferences.default_section !== 'home') history.replaceState(null, '', '#/section/' + a.preferences.default_section);
    }
    await render();
  } catch (e) { showError(e); app.setAttribute('aria-busy', 'false'); }
})();
