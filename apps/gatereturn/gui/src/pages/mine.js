// The traveler's own reports: list (W4), report status and history (W1-W4), possible matches and proof (W2),
// return choices (W3) and notices (W4). Reads and writes go through the Agent tools.
import {h, link, img, notice, badge, statusOf, nextStep, itemTitle, reportPhoto, placeText, when, day, clock, span, money, relativeDay, sameYear, titleCase, CATEGORY, hours, sentence, openText, flightText, addressText, cutoff} from '/src/ui.js';
import {proofLabel} from '/src/pages/site.js';
import {draftFor, changed, dropDrafts} from '/src/pages/forms.js';
import {review, confirmAction, conflictBanner} from '/src/pages/review.js';

const PAGE = 5;
const NOTICE_PAGE = 10;

async function find(app, reference) {
  const {reports} = await app.readAll('reports.list', {}, 'reports');
  const summary = reports.find(row => row.reference === reference.toUpperCase());
  if (!summary) throw Object.assign(new Error('Report not found'), {code: 'not_found'});
  return (await app.read('reports.get', {report_id: summary.report_id})).report;
}
const crumbs = (...parts) => h('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'},
  h('ol', {}, ...parts.map(([label, href]) => h('li', {}, href ? link(href, {}, label) : h('span', {'aria-current': 'page'}, label)))));
const deskOf = (ctx, id) => ctx.desks.find(row => row.id === id);

async function previewConfirm(app, kind, args, observed) {
  const preview = await app.write(kind + '.preview', args, observed);
  return app.write(kind + '.confirm', {preview_id: preview.preview_id}, preview.version);
}

// The address with one query value changed (null removes it).
function withQuery(ctx, changes) {
  const query = new URLSearchParams(ctx.query);
  for (const [key, value] of Object.entries(changes)) if (value === null) query.delete(key); else query.set(key, value);
  const search = query.toString();
  return location.pathname + (search ? '?' + search : '');
}
// The page number in the address, kept to the pages that exist. A malformed, zero or out-of-range number (or "1",
// which the pager never writes) opens the nearest real page and the address is corrected in place, so the list, the
// "Page n of m" line and the address agree, and back/forward never return to the wrong address.
function pageOf(ctx, app, total, size) {
  const pages = Math.max(1, Math.ceil(total / size));
  const raw = ctx.query.get('page');
  if (raw === null) return {page: 1, pages};
  const page = Math.min(Math.max(/^\d+$/.test(raw) ? Number(raw) : 1, 1), pages);
  if (page === 1 || String(page) !== raw) app.redirect(withQuery(ctx, {page: page === 1 ? null : String(page)}));
  return {page, pages};
}
const pager = (page, pages, href) => pages > 1 ? h('nav', {class: 'pager', 'aria-label': 'Pages'},
  page > 1 ? link(href(page - 1), {rel: 'prev'}, '← Newer') : h('span', {class: 'pager-off'}, '← Newer'),
  h('span', {}, 'Page ' + page + ' of ' + pages),
  page < pages ? link(href(page + 1), {rel: 'next'}, 'Older →') : h('span', {class: 'pager-off'}, 'Older →')) : null;

// --- My reports -----------------------------------------------------------------------------------------

const TABS = [['active', 'Active', ['open', 'verified', 'in_transit']], ['closed', 'Closed', ['closed', 'withdrawn', 'expired']], ['all', 'All', null]];

export async function reports(ctx, app) {
  document.title = 'My reports · GateReturn';
  const asked = ctx.query.get('show');
  if (asked !== null && !TABS.some(([id]) => id === asked)) app.redirect(withQuery(ctx, {show: null, page: null}));
  const show = asked || 'active';
  const counts = {};
  for (const [id, , status] of TABS) counts[id] = (await app.read('reports.list', {...(status ? {status} : {}), limit: 1})).total;
  const status = TABS.find(([id]) => id === show)[2];
  const {page} = pageOf(ctx, app, counts[show], PAGE);
  const href = (tab, number = 1) => '/reports?show=' + tab + (number > 1 ? '&page=' + number : '');
  const listed = await app.read('reports.list', {...(status ? {status} : {}), order: 'newest', limit: PAGE, ...(page > 1 ? {cursor: String((page - 1) * PAGE)} : {})})
    .catch(error => { if (error.code === 'invalid_cursor') app.redirect(href(show)); throw error; });
  const pages = Math.max(1, Math.ceil(listed.total / PAGE));
  const first = (page - 1) * PAGE + 1;
  const last = first + listed.reports.length - 1;
  return h('div', {class: 'wrap page'},
    crumbs(['Lost and Found', '/'], ['My reports']),
    h('div', {class: 'title-row'}, h('h1', {class: 'page-title'}, 'My reports'), link('/report', {class: 'button'}, 'Report a lost item')),
    h('p', {}, 'Check the status of your items, update a report, send proof of ownership and choose how to get your item back.'),
    h('div', {class: 'tabs', role: 'tablist', 'aria-label': 'Report status'}, ...TABS.map(([id, label]) =>
      link(href(id), {role: 'tab', 'aria-selected': String(id === show), class: 'tab'}, label, h('span', {class: 'count'}, String(counts[id]))))),
    listed.reports.length
      ? h('ul', {class: 'report-list'}, ...listed.reports.map(report => reportRow(ctx, report)))
      : h('div', {class: 'empty'}, img('/media/icons/search.svg', '', {width: 48, height: 48}), h('p', {}, show === 'active' ? 'You have no active reports.' : 'Nothing here yet.'),
        link('/report', {class: 'button button-quiet'}, 'Report a lost item')),
    pager(page, pages, number => href(show, number)),
    h('p', {class: 'small'}, listed.reports.length ? 'Showing ' + first + '–' + last + ' of ' + listed.total + '.' : ''));
}

function reportRow(ctx, report) {
  const desk = deskOf(ctx, report.desk_id);
  const step = nextStep(report);
  return h('li', {class: 'report-row'},
    img(reportPhoto(report), '', {width: 96, height: 96, class: 'thumb'}),
    h('div', {class: 'report-main'},
      h('h2', {}, link('/reports/' + report.reference, {}, itemTitle(report))),
      h('p', {class: 'meta'}, report.reference + ' · ' + desk.name),
      h('p', {class: 'meta'}, placeText(report.location) + ' · lost ' + day(report.loss_window.start, {year: true}))),
    h('div', {class: 'report-side'}, badge(report), h('p', {class: 'meta'}, 'Updated ' + relativeDay(report.updated_at, ctx.now)),
      step ? link('/reports/' + report.reference + step[1], {class: 'button button-small'}, step[0]) : link('/reports/' + report.reference, {class: 'button button-small button-quiet'}, 'View report')));
}

// --- Report detail ----------------------------------------------------------------------------------------

const STEPS = ['Reported', 'Desk reply', 'Proof review', 'Ownership confirmed', 'Return arranged', 'Returned'];
function stage(report) {
  if (report.status === 'closed') return 6;
  if (report.status === 'in_transit') return 5;
  if (report.status === 'verified' || report.status === 'expired') return report.arrangements.some(row => ['active', 'needs_action'].includes(row.status)) ? 5 : 4;
  if (report.claims.some(row => row.status === 'pending')) return 3;
  if (report.latest_response) return 2;
  return 1;
}

// Confirmations of the traveler's own last step. They are shown once, on the page the step led to (see app.flash):
// never from the address, so a reload, back/forward or a later visit does not bring them back, and they go as soon as
// the report changes again (a desk reply, a review, a shipment).
const BANNERS = {
  filed: report => ['ok', 'Report ' + report.reference + ' received.', 'We posted a confirmation to Notices. You will get an update in three days, then weekly for a month while the desk is searching.'],
  updated: report => ['ok', 'Report ' + report.reference + ' updated.', report.desk_reply === 'referral'
    ? 'The referral still stands: transfer the report to send it on with the updated details.'
    : 'The desk now works from your updated details.' + (report.desk_reply === 'candidates' ? ' What it found for you still stands.' : '')],
  transferred: report => ['ok', 'Report moved.', 'Report ' + report.reference + ' is now with ' + ({terminal: 'Airport Lost and Found', airline: 'Airline Cabin Property'})[report.desk_id] + '.'],
  proof: () => ['ok', 'Proof sent.', 'The desk reviews it against the items it is holding and replies here.'],
  returned: () => ['ok', 'Return booked.', 'You can change or cancel it until the item is collected or ships.'],
  cancelled: () => ['info', 'Return cancelled.', 'Choose a new way to get your item before the hold ends.'],
  withdrawn: () => ['info', 'Report withdrawn.', 'The desk will not contact you about it again.']
};
// What a confirmation was given for: any later change to the report ends it.
const reportState = report => JSON.stringify([report.status, report.revision, report.desk_id, report.needs_action || null, report.updated_at,
  report.latest_response?.at || null, report.desk_reply || null, report.latest_response?.candidates_held ?? null, report.claims.map(row => row.status), report.arrangements.map(row => row.status), report.receipts.length]);

export async function detail(ctx, app, reference) {
  const report = await find(app, reference);
  reference = report.reference;
  // Older links carried the confirmation in the address (?filed=1); it is not shown from there.
  if (Object.keys(BANNERS).some(key => ctx.query.has(key))) app.redirect(location.pathname);
  document.title = reference + ' · ' + itemTitle(report) + ' · GateReturn';
  const {notices} = await app.readAll('notices.list', {report_id: report.report_id, order: 'newest'}, 'notices');
  const desk = deskOf(ctx, report.desk_id);
  const current = stage(report);
  const bannerKey = app.flash(reportState(report));
  const [tone, title, text] = bannerKey ? BANNERS[bannerKey](report) : [];
  const observed = app.currentVersion();
  const withdraw = event => confirmAction({title: 'Withdraw report ' + reference + '?', confirmLabel: 'Withdraw report', opener: event.currentTarget,
    body: [h('p', {}, desk.name + ' will stop looking for your ' + itemTitle(report) + '. You can file a new report later if you need to.')],
    run: async () => { await previewConfirm(app, 'reports', {action: 'withdraw', report_id: report.report_id}, observed); app.navigate('/reports/' + reference, {replace: true, flash: 'withdrawn'}); }});
  const rows = [
    ['Item', itemTitle(report)], ['Brand and model', [report.item?.brand, report.item?.model].filter(Boolean).join(' ')], ['Color', titleCase(report.item?.color || '')],
    ['Category', CATEGORY[report.category]], ['Description', report.description], ['Where', placeText(report.location)],
    ['When', day(report.loss_window.start, {year: true}) + ', ' + clock(report.loss_window.start) + '–' + clock(report.loss_window.end)],
    ['Flight', report.flight_details ? flightText(report.flight_details) : report.flight], ['If found', report.preferred_return ? (report.preferred_return === 'shipping' ? 'Ship it to me' : 'Pick it up in person') : ''],
    ['Handled by', desk.name + ' · ' + desk.phone], ['Filed', when(report.filed_at, {year: true})], ['Details last changed', report.revision > 1 ? when(report.revisions.at(-1).at, {year: true}) : '']
  ].filter(([, value]) => value);
  return h('div', {class: 'wrap page'},
    crumbs(['My reports', '/reports'], [reference]),
    bannerKey ? notice(tone, title, text) : null,
    h('div', {class: 'report-head'},
      img(reportPhoto(report), itemTitle(report), {width: 160, height: 160, class: 'report-photo'}),
      h('div', {}, h('p', {class: 'eyebrow'}, 'Report ' + reference), h('h1', {class: 'page-title'}, itemTitle(report)),
        h('p', {class: 'meta'}, badge(report), ' ', desk.name + ' · lost ' + day(report.loss_window.start, {year: true}) + ' · ' + placeText(report.location)))),
    h('ol', {class: 'progress', 'aria-label': 'Progress'}, ...STEPS.map((label, index) =>
      h('li', {class: index + 1 < current ? 'done' : index + 1 === current ? 'current' : '', 'aria-current': index + 1 === current ? 'step' : null}, label))),
    h('div', {class: 'two-col detail-cols'},
      h('div', {class: 'main-col'},
        nextPanel(ctx, report),
        h('section', {class: 'card'}, h('h2', {}, 'Report details'),
          h('dl', {class: 'facts facts-wide'}, ...rows.flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)])),
          report.status === 'open' ? h('div', {class: 'form-actions'}, link('/reports/' + reference + '/edit', {class: 'button button-quiet'}, 'Update report'),
            h('button', {type: 'button', class: 'button button-danger-quiet', onclick: withdraw}, 'Withdraw report')) : null),
        returnsCard(ctx, report),
        h('section', {class: 'card'}, h('h2', {}, 'History'),
          h('ol', {class: 'timeline'}, ...notices.map(row => h('li', {class: row.derived ? 'derived' : ''},
            h('time', {datetime: row.at}, when(row.at, {year: true})), h('div', {}, h('strong', {}, row.title), h('p', {}, row.text))))))),
      h('aside', {class: 'side-col'},
        h('div', {class: 'side-card'}, h('h2', {}, desk.name), h('p', {}, desk.office), h('p', {}, openText(desk)), h('p', {}, desk.phone),
          img('/media/map-sea-terminals.png', 'Map of the Seattle-Tacoma International Airport terminals and concourses', {class: 'map', width: 329, height: 224})),
        h('div', {class: 'side-card'}, h('h2', {}, 'Need help?'), h('p', {}, 'Quote reference ' + reference + ' when you call the desk.'), link('/help#contact', {class: 'more'}, 'Contact GateReturn')))));
}

// The desk's last decision on proof for the possible matches it sent last (an earlier reply's decisions are history).
const lastDecision = report => report.claims.filter(row => row.response_revision === report.latest_response?.revision && ['more_evidence', 'declined'].includes(row.status)).at(-1) || null;
// The possible matches of a reply none of which the desk can still confirm: every hold has ended (holds_ended_at), or
// an item is gone for another reason.
const endedTitle = reply => (reply.candidates.length === 1 ? 'The possible match is' : 'The possible matches are') + ' no longer ' + (reply.holds_ended_at ? 'held' : 'available');
const endedText = (desk, reply) => reply.holds_ended_at
  ? desk.name + ' held ' + (reply.candidates.length === 1 ? 'an item' : reply.candidates.length + ' items') + ' that could be yours until ' + when(reply.holds_ended_at, {year: true}) + '.'
  : (reply.candidates.length === 1 ? 'The item that could be yours is' : 'The ' + reply.candidates.length + ' items that could be yours are') + ' no longer available at ' + desk.name + '.';

function nextPanel(ctx, report) {
  const desk = deskOf(ctx, report.desk_id);
  const base = '/reports/' + report.reference;
  const reply = report.latest_response;
  const lastClaim = report.claims.at(-1);
  const panel = (tone, title, body, action) => h('section', {class: 'next next-' + tone}, h('h2', {}, title), ...[].concat(body).map(text => h('p', {}, text)), action || null);
  const active = report.arrangements.find(row => ['active', 'needs_action'].includes(row.status));
  if (report.status === 'withdrawn') return panel('muted', 'Report withdrawn', 'You withdrew this report on ' + when(report.withdrawn_at, {year: true}) + '.');
  if (report.status === 'expired') return panel('warn', 'The hold has ended', desk.name + ' held your item until ' + when(report.hold_until, {year: true}) + '. It was not collected or shipped in time.');
  if (report.status === 'closed') {
    const receipt = report.receipts.at(-1);
    return panel('done', report.resolution === 'delivered' ? 'Delivered' : 'Collected',
      report.resolution === 'delivered' ? 'Delivered on ' + when(receipt.at, {year: true}) + ' · tracking ' + receipt.shipment_ref + '.'
        : (receipt.collector_name || 'The collector') + ' collected it on ' + when(receipt.at, {year: true}) + '.');
  }
  if (report.status === 'in_transit') {
    const shipment = report.shipments.at(-1);
    return panel('ok', 'On its way', 'Shipped ' + when(shipment.dispatched_at) + ' to ' + shipment.address.line1 + ', ' + shipment.address.city + '. Tracking ' + shipment.shipment_ref + '. Estimated arrival ' + when(shipment.arrival_at) + '.');
  }
  if (report.status === 'verified') {
    if (report.needs_action) return panel('warn', 'Action needed', reasonText(report.needs_action), link(base + '/return', {class: 'button'}, 'Fix your return'));
    if (active) return panel('ok', 'Return booked', returnSummary(ctx, active), link(base + '/return', {class: 'button button-quiet'}, 'Change or cancel'));
    return panel('ok', 'Ownership confirmed', desk.name + ' is holding your item until ' + when(report.hold_until) + '. Choose pickup or shipping before then.', link(base + '/return', {class: 'button'}, 'Choose how to get it back'));
  }
  if (report.referral_needed) return panel('warn', 'Waiting for a referral', 'The place in your latest update is handled by ' + deskOf(ctx, report.referral_needed).name + '. ' + desk.name + ' will refer the report; you then confirm the transfer here.');
  if (reply?.outcome === 'referral') {
    const to = deskOf(ctx, reply.destination_desk_id);
    return panel('warn', desk.name + ' referred your report', 'Items lost there are handled by ' + to.name + '. Transfer the report to keep the same reference.', link(base + '/transfer', {class: 'button'}, 'Transfer to ' + to.name));
  }
  if (lastClaim?.status === 'pending') {
    const received = desk.name + ' received your proof on ' + when(lastClaim.at);
    return reply?.candidates_held ? panel('info', 'Proof under review', received + ' and is comparing it with the items it holds.')
      : panel('warn', 'Proof under review', [received + '. ' + endedText(desk, reply) + ' The desk can no longer confirm ' + (reply.candidates.length === 1 ? 'it' : 'one of them') + ' as yours; its answer to your proof will appear here.']);
  }
  if (reply?.outcome === 'candidates') {
    const count = reply.candidates_held;
    const gone = reply.candidates.length - count;
    const decided = lastDecision(report);
    const lead = decided?.status === 'more_evidence' ? 'More proof needed. ' : decided?.status === 'declined' ? 'Your last proof was not accepted. ' : '';
    if (!count) {
      return panel('warn', endedTitle(reply), [endedText(desk, reply) + ' Proof can no longer be sent for ' + (gone === 1 ? 'it' : 'them') + '.', 'Your report stays open: ' + desk.name + ' replies here if another item turns up.'],
        link(base + '/matches', {class: 'button button-quiet'}, gone === 1 ? 'See the possible match' : 'See the possible matches'));
    }
    return panel(decided ? 'warn' : 'ok', lead + (count === 1 ? 'A possible match' : count + ' possible matches'),
      [desk.name + ' is holding ' + (count === 1 ? 'an item that could be yours until ' : count + ' items that could be yours, at least until ') + when(reply.held_until) + '. Send proof of ownership before then so the desk can confirm.',
        ...(gone ? [gone === 1 ? 'One other possible match is no longer held.' : gone + ' other possible matches are no longer held.'] : [])],
      link(base + '/matches', {class: 'button'}, decided ? 'Send proof again' : 'Review matches and send proof'));
  }
  if (reply?.outcome === 'no_match') return panel('info', 'No match yet', desk.name + ' replied on ' + when(reply.at) + ': nothing matches yet. It keeps checking new items every day.');
  return panel('info', 'Searching', desk.name + ' compares your report with every item turned in and replies here. Most replies arrive within a day.');
}

const REASONS = {
  pickup_window_ended: 'The pickup time you booked has passed. Book a new time or choose shipping.',
  shipping_quote_changed: 'The item could not leave on the quoted day, so the delivery estimate changed. Review shipping again.',
  address_inactive: 'The saved address is no longer valid. Choose another address or pickup.',
  address_expires_before_arrival: 'The address expires before the item would arrive. Choose another address or pickup.',
  domestic_shipping_only: 'Desks ship within the United States only.',
  dispatch_after_hold: 'The next dispatch would be after the hold ends. Choose pickup instead.',
  hold_expired: 'The hold has ended.',
  no_window_before_hold: 'No pickup time is left before the hold ends.'
};
const reasonText = reason => REASONS[reason] || 'Unavailable.';

function returnSummary(ctx, row) {
  if (row.method === 'shipping') return 'Ship to ' + row.terms.address.line1 + ', ' + row.terms.address.city + ' · leaves ' + when(row.terms.dispatch_by) + ' · arrives about ' + when(row.terms.arrival_at) + ' · ' + money(row.terms.fee_cents) + '.';
  return (row.method === 'delegate' ? 'Collection by ' + (collectorName(ctx, row.terms.collector_id)) : 'Pickup in person') + ' · ' + span(row.terms.pickup_window) + '.';
}
const collectorName = (ctx, id) => ctx.account.collectors.find(row => row.id === id)?.name || 'your authorized collector';

function returnsCard(ctx, report) {
  if (!report.arrangements.length && !report.receipts.length) return null;
  const label = {active: 'Active', needs_action: 'Needs action', replaced: 'Replaced', cancelled: 'Cancelled', collected: 'Collected', dispatched: 'Shipped', delivered: 'Delivered', expired: 'Hold ended'};
  const receiptText = row => row.type === 'collected' ? 'Collected by ' + row.collector_name
    : row.type === 'dispatched' ? 'Tracking ' + row.shipment_ref + ' · charged ' + money(row.charge_cents) : 'Tracking ' + row.shipment_ref;
  const arrangements = h('ul', {class: 'plain returns'}, ...report.arrangements.map(row => h('li', {},
    h('span', {class: 'tag'}, label[row.status] || row.status), ' ', returnSummary(ctx, row), h('small', {}, ' Booked ' + when(row.at, {year: true})))));
  const receipts = report.receipts.length ? h('table', {class: 'table'},
    h('thead', {}, h('tr', {}, h('th', {}, 'Receipt'), h('th', {}, 'Date'), h('th', {}, 'Details'))),
    h('tbody', {}, ...report.receipts.map(row => h('tr', {}, h('td', {}, titleCase(row.type)), h('td', {}, when(row.at, {year: true})), h('td', {}, receiptText(row)))))) : null;
  return h('section', {class: 'card'}, h('h2', {}, 'Returns and receipts'), arrangements, receipts);
}

// --- Possible matches and proof (W2) ---------------------------------------------------------------------

const PROOF_HINTS = {
  serial_number: 'Printed inside the headband, under an ear cushion or on the box.',
  purchase_reference: 'Order or receipt number from your purchase confirmation.',
  distinctive_marking: 'Something only the owner would know: a sticker, tag, repair or initials.',
  contents_reference: 'Something that was inside, described the way you would recognize it.'
};

export async function matches(ctx, app, reference) {
  const report = await find(app, reference);
  reference = report.reference;
  document.title = 'Possible matches · ' + reference + ' · GateReturn';
  const desk = deskOf(ctx, report.desk_id);
  const reply = report.latest_response;
  const base = '/reports/' + reference;
  const head = [crumbs(['My reports', '/reports'], [reference, base], ['Possible matches']), h('h1', {class: 'page-title'}, 'Possible matches for ' + reference)];
  if (report.status !== 'open' || reply?.outcome !== 'candidates') {
    dropDrafts(base + '/matches');
    return h('div', {class: 'wrap page narrow'}, ...head, notice('info', 'There are no possible matches to review.',
      report.status === 'open' ? desk.name + ' has not found a possible match yet.' : 'This report is no longer waiting for proof.'), link(base, {class: 'button'}, 'Back to the report'));
  }
  const pending = report.claims.find(row => row.status === 'pending');
  const last = lastDecision(report);
  const category = ctx.categories.find(row => row.id === report.category);
  const held = reply.candidates_held;
  // What was typed belongs to these possible matches: an update of the report that leaves them in force keeps it.
  const key = base + '/matches@' + reply.revision + ':' + report.claims.length;
  if (!held) dropDrafts(base + '/matches');
  const draft = draftFor(key, Object.fromEntries(category.proof_fields.map(name => [name, ''])), app.currentVersion());
  app.setGuard(() => held > 0 && changed(draft));
  const send = h('button', {type: 'submit', class: 'button'}, 'Review proof');
  const banner = h('div', {class: 'form-banner', tabindex: '-1'}, draft.banner ? conflictBanner(draft, draft.banner, () => app.refresh()) : null);
  const form = h('form', {class: 'card proof-form', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    const opener = event.submitter || send;
    draft.banner = null;
    banner.replaceChildren();
    const proof = Object.fromEntries(Object.entries(draft.values).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
    if (!Object.keys(proof).length) { banner.replaceChildren(notice('error', null, 'Enter at least one detail.')); banner.focus(); return; }
    send.disabled = true;
    let preview;
    try {
      preview = await app.write('claims.preview', {report_id: report.report_id, proof}, draft.observed);
    } catch (error) {
      draft.banner = error;
      await app.refresh();
      document.querySelector('.form-banner')?.focus();
      return;
    } finally {
      send.disabled = false;
    }
    // After Back, keep the version the preview committed (see forms.js).
    if (!await review(app, {title: 'Send proof to ' + desk.name + '?', preview: {...preview, kind: 'claims'}, confirmLabel: 'Send proof', opener,
      rows: [['Report', reference], ['Desk', desk.name], ['You are sending', Object.keys(proof).map(proofLabel).join(', ')],
        ['Missing', category.proof_fields.filter(f => !proof[f]).map(proofLabel).join(', ') || 'Nothing'],
        ['Possible matches', preview.terms.possible_matches + ', held ' + (preview.terms.possible_matches === 1 ? '' : 'at least ') + 'until ' + when(preview.terms.held_until)]],
      warning: category.proof_fields.some(f => !proof[f]) ? 'With a detail missing, the desk may ask for more proof.' : null,
      onConfirmed: () => { dropDrafts(base + '/matches'); app.setGuard(null); app.navigate(base, {flash: 'proof'}); }})) draft.observed = preview.version;
  }},
  h('h2', {}, 'Send proof of ownership'),
  h('p', {}, 'Only ' + desk.name + ' sees these details. It compares them with the items it is holding. Send everything you have: a missing detail can delay the decision.'),
  banner,
  h('div', {class: 'grid2'}, ...category.proof_fields.map(name => {
    const control = h('input', {id: 'p-' + name, name, value: draft.values[name] || '', autocomplete: 'off', maxlength: 250,
      oninput: event => { draft.values[name] = event.target.value; }});
    return h('div', {class: 'field'}, h('label', {for: 'p-' + name}, proofLabel(name)[0].toUpperCase() + proofLabel(name).slice(1)), control, h('p', {class: 'hint'}, PROOF_HINTS[name]));
  })),
  h('div', {class: 'form-actions'}, link(base, {class: 'button button-quiet'}, 'Back to the report'), send));
  return h('div', {class: 'wrap page'}, ...head,
    h('p', {}, desk.name + ' replied on ' + when(reply.at) + ': ' + (reply.candidates.length === 1 ? 'one item' : reply.candidates.length + ' items') +
      ' could be your ' + itemTitle(report) + '. To protect owners, the desk shows only the kind of item, its color and where and when it was found.' +
      (held ? ' It holds ' + (held === 1 ? (reply.candidates.length === 1 ? 'it' : 'one of them') + ' until ' : (held === reply.candidates.length ? 'them' : held + ' of them') + ' at least until ') + when(reply.held_until) + '.' : '')),
    h('ul', {class: 'candidates'}, ...reply.candidates.map((row, index) => h('li', {class: 'candidate' + (row.held ? '' : ' is-ended')},
      img('/media/icons/' + row.category + '.svg', '', {width: 64, height: 64}),
      h('div', {}, h('h2', {}, 'Possible match ' + (index + 1), row.held ? null : h('span', {class: 'tag'}, 'No longer held')),
        h('p', {}, h('span', {class: 'swatch', style: null, dataset: {color: row.color}}), titleCase(row.color) + ' ' + CATEGORY[row.category].toLowerCase()),
        h('p', {class: 'meta'}, 'Found ' + day(row.found_date + 'T12:00:00-08:00', {year: true}) + ' · ' + row.area),
        h('p', {class: 'meta'}, deskOf(ctx, row.desk_id).name))))),
    pending ? notice(held ? 'info' : 'warn', 'Proof under review', 'You sent proof on ' + when(pending.at) + '. ' + (held ? desk.name + ' will reply here. You can send new proof after it decides.'
      : endedText(desk, reply) + ' The desk can no longer confirm ' + (reply.candidates.length === 1 ? 'it' : 'one of them') + ' as yours; its answer to your proof will appear here.'))
      : !held ? [notice('warn', endedTitle(reply), endedText(desk, reply) + ' Proof can no longer be sent for ' + (reply.candidates.length === 1 ? 'it' : 'them') + '. Your report stays open: ' + desk.name + ' replies here if another item turns up.'),
        h('p', {}, link(base, {class: 'button'}, 'Back to the report'))]
      : [last?.status === 'more_evidence' ? notice('warn', 'More proof needed', 'More than one item fits, or a detail was missing. Send every detail you have.') : null,
        last?.status === 'declined' ? notice('error', 'Proof not accepted', last.reason === 'item_unavailable' ? 'The matching item is no longer available.' : 'The details did not match the items the desk is holding. Check them and try again.') : null,
        form]);
}

// --- Return choices (W3) --------------------------------------------------------------------------------

export async function returns(ctx, app, reference) {
  const report = await find(app, reference);
  reference = report.reference;
  document.title = 'Get your item back · ' + reference + ' · GateReturn';
  const desk = deskOf(ctx, report.desk_id);
  const base = '/reports/' + reference;
  const head = [crumbs(['My reports', '/reports'], [reference, base], ['Get your item back']), h('h1', {class: 'page-title'}, 'Get your item back')];
  const options = report.return_options;
  if (report.status !== 'verified' || !options) {
    dropDrafts(base + '/return');
    return h('div', {class: 'wrap page narrow'}, ...head, notice('info', 'There is nothing to arrange.',
      report.status === 'expired' ? 'The hold ended on ' + when(report.hold_until) + '.' : report.status === 'open' ? 'The desk has to confirm ownership first.' : 'This item has already left the desk.'),
    link(base, {class: 'button'}, 'Back to the report'));
  }
  const active = report.arrangements.find(row => ['active', 'needs_action'].includes(row.status));
  const key = base + '/return@' + report.arrangements.length;
  const editing = ctx.query.get('change') === '1' || !active;
  const owner = options.collectors.find(row => row.method === 'personal');
  const delegates = options.collectors.filter(row => row.method === 'delegate');
  const slots = options.pickup_windows.flatMap(window => hourSlots(window));
  const draft = draftFor(key, {method: report.preferred_return === 'shipping' ? 'shipping' : 'personal', slot: '', collector: '', address: ''}, app.currentVersion());
  const v = draft.values;
  // Keep only the choices GateReturn still offers (after "Refresh now" or a desk change); the others are cleared.
  if (v.slot && !slots.some(slot => slot.start + '|' + slot.end === v.slot)) v.slot = '';
  if (v.collector && !delegates.some(row => row.id === v.collector)) v.collector = '';
  if (v.address && !options.addresses.some(row => row.available && row.address.id === v.address)) v.address = '';
  app.setGuard(() => editing && changed(draft));
  const choose = method => () => { v.method = method; app.refresh(); };
  const submit = h('button', {type: 'submit', class: 'button'}, active ? 'Review change' : 'Review return');
  const banner = h('div', {class: 'form-banner', tabindex: '-1'}, draft.banner ? conflictBanner(draft, draft.banner, () => app.refresh(), 'Your choices stay selected where GateReturn still offers them.') : null);
  const methodCard = (method, title, text, disabled) => h('label', {class: 'method' + (v.method === method ? ' is-chosen' : '') + (disabled ? ' is-disabled' : '')},
    h('input', {type: 'radio', name: 'method', value: method, checked: v.method === method, disabled: Boolean(disabled), onchange: choose(method)}),
    h('span', {}, h('strong', {}, title), h('small', {}, disabled || text)));
  const pickupFields = () => [
    v.method === 'delegate' ? h('div', {class: 'field'}, h('label', {for: 'r-collector'}, 'Who will collect it'),
      h('select', {id: 'r-collector', onchange: event => { v.collector = event.target.value; }}, h('option', {value: ''}, 'Choose a person'),
        ...delegates.map(row => h('option', {value: row.id, selected: v.collector === row.id}, row.name))),
      h('p', {class: 'hint'}, 'Only people you authorized on your account can collect for you. They need photo ID.')) : null,
    h('div', {class: 'field'}, h('label', {for: 'r-slot'}, 'Pickup time'),
      slots.length ? h('select', {id: 'r-slot', onchange: event => { v.slot = event.target.value; }}, h('option', {value: ''}, 'Choose a time'),
        ...slots.map(slot => h('option', {value: slot.start + '|' + slot.end, selected: v.slot === slot.start + '|' + slot.end}, span(slot))))
        : h('p', {}, reasonText(options.pickup_unavailable_reason)),
      h('p', {class: 'hint'}, sentence(desk.name + ', ' + desk.office) + ' ' + sentence(openText(desk))))];
  const shippingFields = () => h('fieldset', {class: 'addresses'}, h('legend', {}, 'Ship to'),
    ...options.addresses.map(row => h('label', {class: 'address' + (row.available ? '' : ' is-disabled')},
      h('input', {type: 'radio', name: 'address', value: row.address.id, disabled: !row.available, checked: v.address === row.address.id, onchange: () => { v.address = row.address.id; }}),
      h('span', {}, h('strong', {}, row.address.label), h('small', {}, addressText(row.address)),
        row.available ? h('small', {}, money(row.quote.fee_cents) + ' · leaves ' + when(row.quote.dispatch_by) + ' · arrives about ' + when(row.quote.arrival_at))
          : h('small', {class: 'why'}, 'Unavailable: ' + reasonText(row.reason))))));
  const form = h('form', {class: 'card return-form', novalidate: true, onsubmit: async event => {
    event.preventDefault();
    const opener = event.submitter || submit;
    draft.banner = null;
    banner.replaceChildren();
    const problem = text => { banner.replaceChildren(notice('error', null, text)); banner.focus(); };
    const args = {action: active ? 'replace' : 'arrange', report_id: report.report_id, method: v.method};
    if (v.method === 'shipping') {
      if (!v.address) return problem('Choose an address.');
      args.address_id = v.address;
    } else {
      const collector = v.method === 'personal' ? owner.id : v.collector;
      if (!collector) return problem('Choose who will collect it.');
      if (!v.slot) return problem('Choose a pickup time.');
      const [start, end] = v.slot.split('|');
      Object.assign(args, {collector_id: collector, pickup_window: {start, end}});
    }
    submit.disabled = true;
    let preview;
    try {
      preview = await app.write('returns.preview', args, draft.observed);
    } catch (error) {
      draft.banner = error;
      await app.refresh();
      document.querySelector('.form-banner')?.focus();
      return;
    } finally {
      submit.disabled = false;
    }
    const terms = preview.terms;
    if (!await review(app, {title: active ? 'Change your return?' : 'Confirm your return', preview: {...preview, kind: 'returns'}, confirmLabel: active ? 'Replace return' : 'Book return', opener,
      rows: v.method === 'shipping'
        ? [['Method', 'Ship it to me'], ['Address', addressText(terms.address)],
          ['Leaves the desk', when(terms.dispatch_by)], ['Arrives about', when(terms.arrival_at)], ['Fee', money(terms.fee_cents) + ', charged when it ships'], ['Hold ends', when(terms.hold_until)]]
        : [['Method', v.method === 'personal' ? 'Pick it up in person' : 'Send someone to collect'], ['Collector', collectorName(ctx, terms.collector_id)],
          ['Where', desk.name + ', ' + desk.office], ['When', span(terms.pickup_window)], ['Bring', 'Photo ID'], ['Hold ends', when(terms.hold_until)]],
      warning: active ? 'Your current arrangement stops applying when you confirm.' : null,
      onConfirmed: () => { dropDrafts(base + '/return'); app.setGuard(null); app.navigate(base, {flash: 'returned'}); }})) draft.observed = preview.version;
  }},
  h('h2', {}, active ? 'Choose a different return' : 'How would you like to get it back?'),
  banner,
  h('div', {class: 'methods'},
    methodCard('personal', 'Pick it up in person', 'Free · ' + desk.office, options.pickup_windows.length ? null : reasonText(options.pickup_unavailable_reason)),
    methodCard('delegate', 'Send someone to collect', delegates.length ? 'Free · ' + delegates.map(row => row.name).join(', ') : null,
      !delegates.length ? 'No one is authorized on your account yet.' : options.pickup_windows.length ? null : reasonText(options.pickup_unavailable_reason)),
    methodCard('shipping', 'Ship it to me', 'Within the United States · ' + money(desk.fee_cents), options.addresses.some(row => row.available) ? null : 'No saved address can receive it before the hold ends.')),
  v.method === 'shipping' ? shippingFields() : pickupFields(),
  h('div', {class: 'form-actions'}, link(base, {class: 'button button-quiet'}, 'Back to the report'), submit));
  const cancel = event => confirmAction({title: 'Cancel this return?', confirmLabel: 'Cancel return', opener: event.currentTarget,
    body: [h('p', {}, returnSummary(ctx, active)), h('p', {}, 'You can book a new return until the hold ends on ' + when(report.hold_until) + '.')],
    run: async () => { await previewConfirm(app, 'returns', {action: 'cancel', report_id: report.report_id}, draft.observed); dropDrafts(base + '/return'); app.navigate(base, {flash: 'cancelled'}); }});
  // The side card follows the return being chosen in the form, or else the one booked: where to collect for a pickup,
  // where it ships from and to for a shipment.
  const method = editing ? v.method : active.method;
  return h('div', {class: 'wrap page'}, ...head,
    h('div', {class: 'two-col'},
      h('div', {class: 'main-col'},
        h('section', {class: 'card summary-card'}, img(reportPhoto(report), '', {width: 96, height: 96, class: 'thumb'}),
          h('div', {}, h('h2', {}, itemTitle(report)), h('p', {class: 'meta'}, reference + ' · ownership confirmed'),
            h('p', {}, desk.name + ' is holding it until ' + when(report.hold_until) + '.'))),
        active ? h('section', {class: 'card current' + (report.needs_action ? ' is-warn' : '')}, h('h2', {}, report.needs_action ? 'Your return needs attention' : 'Your current return'),
          h('p', {}, returnSummary(ctx, active)), report.needs_action ? notice('warn', null, reasonText(report.needs_action)) : null,
          h('div', {class: 'form-actions'}, editing ? null : link(base + '/return?change=1', {class: 'button button-quiet'}, 'Change'),
            h('button', {type: 'button', class: 'button button-danger-quiet', onclick: cancel}, 'Cancel return'))) : null,
        editing ? form : null),
      h('aside', {class: 'side-col'}, method === 'shipping' ? shippingCard(desk, editing ? null : active) : h('div', {class: 'side-card'}, h('h2', {}, 'Where to collect'),
        img('/media/map-sea-terminals.png', 'Map of the Seattle-Tacoma International Airport terminals and concourses', {class: 'map', width: 329, height: 224}),
        h('p', {}, desk.name), h('p', {}, desk.office), h('p', {}, openText(desk) + ' · ' + desk.phone)))));
}

function shippingCard(desk, booked) {
  const terms = booked?.terms;
  return h('div', {class: 'side-card'}, h('h2', {}, booked ? 'Your shipment' : 'Shipping'),
    terms ? [h('p', {}, 'To ' + addressText(terms.address) + '.'), h('p', {}, 'Leaves ' + desk.name + ' ' + when(terms.dispatch_by) + '; arrives about ' + when(terms.arrival_at) + '.'),
      h('p', {}, money(terms.fee_cents) + ', charged when it ships.')]
      : [h('p', {}, 'Ships from ' + desk.name + ' to a saved address in the United States.'),
        h('p', {}, sentence(money(desk.fee_cents) + ', charged when it ships; returns booked before ' + cutoff(desk) + ' leave the same day'))],
    h('p', {}, 'Questions: ' + desk.phone + ', ' + sentence(openText(desk).replace(/^Open/, 'open'))));
}

function hourSlots(window) {
  const out = [];
  let start = Date.parse(window.start);
  const end = Date.parse(window.end);
  // Start on the next half hour, one-hour slots.
  start = Math.ceil(start / 1800000) * 1800000;
  for (let t = start; t + 3600000 <= end; t += 3600000) out.push({start: new Date(t).toISOString(), end: new Date(t + 3600000).toISOString()});
  if (!out.length && end > Date.parse(window.start)) out.push(window);
  return out;
}

// --- Notices (W4) ---------------------------------------------------------------------------------------

export async function notices(ctx, app) {
  document.title = 'Notices · GateReturn';
  const {reports} = await app.readAll('reports.list', {order: 'newest'}, 'reports');
  const asked = ctx.query.get('report');
  const chosen = asked === null ? null : reports.find(row => row.reference === asked.toUpperCase().trim());
  // The filter in the address names a report on this account, written as its reference; otherwise it is dropped.
  if (asked !== null && chosen?.reference !== asked) app.redirect(withQuery(ctx, {report: chosen ? chosen.reference : null, ...(chosen ? {} : {page: null})}));
  const filter = chosen ? {report_id: chosen.report_id} : {};
  const {total} = await app.read('notices.list', {...filter, limit: 1});
  const {page, pages} = pageOf(ctx, app, total, NOTICE_PAGE);
  const href = number => '/notices' + (chosen || number > 1 ? '?' + new URLSearchParams({...(chosen ? {report: chosen.reference} : {}), ...(number > 1 ? {page: String(number)} : {})}) : '');
  const listed = await app.read('notices.list', {...filter, order: 'newest', limit: NOTICE_PAGE, ...(page > 1 ? {cursor: String((page - 1) * NOTICE_PAGE)} : {})})
    .catch(error => { if (error.code === 'invalid_cursor') app.redirect(href(1)); throw error; });
  const byId = new Map(reports.map(row => [row.report_id, row]));
  const select = h('select', {id: 'n-report', onchange: event => app.navigate('/notices' + (event.target.value ? '?report=' + event.target.value : ''))},
    h('option', {value: ''}, 'All reports'), ...reports.map(row => h('option', {value: row.reference, selected: row === chosen}, row.reference + ' · ' + itemTitle(row))));
  return h('div', {class: 'wrap page'},
    crumbs(['Lost and Found', '/'], ['Notices']),
    h('h1', {class: 'page-title'}, 'Notices'),
    h('div', {class: 'toolbar'}, h('label', {for: 'n-report'}, 'Show'), select, h('span', {class: 'small'}, listed.total + ' notice' + (listed.total === 1 ? '' : 's'))),
    listed.notices.length ? h('ul', {class: 'notice-list'}, ...listed.notices.map(row => {
      const report = byId.get(row.report_id);
      return h('li', {class: 'notice-row' + (row.derived ? ' derived' : '')},
        img(reportPhoto(report), '', {width: 56, height: 56, class: 'thumb'}),
        h('div', {}, h('p', {class: 'meta'}, h('time', {datetime: row.at}, when(row.at, {year: !sameYear(row.at, ctx.now)})), row.type === 'status_update' ? h('span', {class: 'tag'}, 'Scheduled update') : null),
          h('h2', {}, row.title), h('p', {}, row.text), link('/reports/' + report.reference, {class: 'more'}, 'Open ' + report.reference)));
    })) : h('div', {class: 'empty'}, h('p', {}, 'No notices.')),
    pager(page, pages, href));
}
