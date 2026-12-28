// Visits, scheduling, the provider finder, the wait list and the care team.
import {T, fmt, tzOf, icon, avatar, notice, emptyState, pageHead, backLink, btn, tile, kv, qs, STATUS, plain, actionLabel} from '/src/ui.js';
const VISIT = {follow_up:'Office Visit', new_patient:'New Patient Visit'};
// The two kinds of visit a patient can schedule, as the scheduling pages name them, and the article each takes in a sentence.
const VISIT_KIND = [['follow_up', 'Follow-up visit'], ['new_patient', 'New patient visit']];
const withArticle = phrase => (/^[aeiou]/i.test(phrase) ? 'an ' : 'a ') + phrase;
// The orders the provider results can be put in. Best match is the order the search itself returns: in network first, then by rating.
const lastName = n => String(n).replace(/^Dr\.\s+/, '').split(' ').pop();
const SORTS = [['best', 'Best match', null], ['name', 'Name (A to Z)', (a, b) => lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name)],
  ['rating', 'Highest rated', (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.review_count - a.review_count || a.name.localeCompare(b.name)],
  ['soonest', 'Soonest available', (a, b) => (a.next_available ? Date.parse(a.next_available.start) : Infinity) - (b.next_available ? Date.parse(b.next_available.start) : Infinity) || a.name.localeCompare(b.name)]];
const monthsBetween = (a, b) => (new Date(b).getTime() - new Date(a).getTime()) / (30.44 * 86400000);
const dayOf = (v, tz) => {const p = new Intl.DateTimeFormat('en-CA', {timeZone:tz, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(v)); const g = t => p.find(x => x.type === t).value; return g('year') + '-' + g('month') + '-' + g('day');};
const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const chunk = (arr, n) => arr.reduce((out, x, i) => (i % n ? out[out.length - 1].push(x) : out.push([x]), out), []);
const network = s => s === 'in_network' ? 'In network with your plan' : s === 'out_of_network' ? 'Out of network for your plan' : 'Network status unknown';

function visitCard(ctx, x, tz) {
  const {el} = ctx, href = '/visits/' + encodeURIComponent(x.id);
  return el('article', {class:'visit-card', 'data-id':x.id},
    el('div', {class:'vc-top'}, el('div', {class:'date-block'}, ...Object.entries(fmt.parts(x.start, tz)).map(([k, v]) => el('span', {class:'db-' + k}, v))),
      el('div', {class:'vc-main'}, el('strong', {}, VISIT[x.visit_type] || x.visit_type), el('span', {}, x.provider_name), el('span', {}, x.clinic_name), x.status !== 'completed' && x.status !== 'booked' ? el('span', {class:'pill soft', style:false}, STATUS[x.status] || plain(x.status)) : null)),
    el('div', {class:'vc-actions'}, el('a', {href}, icon(el, 'visit-details', 22), 'View visit details'),
      x.status === 'booked' ? el('a', {href:href + '#manage'}, icon(el, 'calendar', 22), 'Cancel or reschedule') : null,
      x.status === 'completed' && x.visit_type ? el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Question about my ' + fmt.date(x.start, tz) + ' visit')}, icon(el, 'inbox', 22), 'Ask about this visit') : null));
}
async function visits(ctx) {
  const {el, query} = ctx, tz = tzOf(ctx), show = query.show || 'all';
  const all = (await ctx.call(T + 'appointments.list', {})).appointments;
  const now = all.map(x => x.updated_at).sort().pop();
  const upcoming = all.filter(x => x.status === 'booked').sort((x, y) => x.start.localeCompare(y.start));
  let past = all.filter(x => x.status !== 'booked').sort((x, y) => y.start.localeCompare(x.start));
  if (show === 'cancelled') past = past.filter(x => x.status.startsWith('cancelled') || x.status === 'rescheduled' || x.status === 'no_show');
  if (show === 'completed') past = past.filter(x => x.status === 'completed');
  const groups = new Map();
  for (const x of past) {const m = monthsBetween(x.start, now); const g = m <= 3 ? 'Last 3 months' : m <= 6 ? '3 to 6 months ago' : m <= 12 ? '6 months to a year ago' : new Date(x.start).getUTCFullYear() + ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x);}
  return el('div', {class:'page'},
    pageHead(el, 'Appointments and Visits', icon(el, 'print', 28, 'Print')),
    btn(el, 'Schedule an appointment', '/schedule', 'btn btn-green', {'data-action':'schedule'}),
    el('form', {class:'visit-filter', action:'/visits', 'data-navigate':'1', 'data-auto':'1'},
      el('label', {}, 'Show:', el('select', {name:'show'}, ...[['all', 'All'], ['upcoming', 'Upcoming only'], ['completed', 'Completed visits'], ['cancelled', 'Cancelled and moved']].map(([v, l]) => el('option', {value:v, selected:show === v ? 'selected' : false}, l)))),
      el('a', {href:'/visits?show=cancelled'}, 'More filter options')),
    el('h2', {class:'section-title blue'}, 'Upcoming visits'),
    upcoming.length && show !== 'completed' && show !== 'cancelled' ? el('div', {class:'visit-cards', style:false}, ...upcoming.map(x => visitCard(ctx, x, tz))) : el('div', {class:'empty-box'}, 'There are no upcoming visits to display.'),
    show === 'upcoming' ? null : el('h2', {class:'section-title blue'}, 'Past visits'),
    show === 'upcoming' ? null : el('div', {class:'visit-groups'}, ...[...groups].map(([g, xs]) => el('section', {class:'visit-group'}, el('h3', {}, g), el('div', {class:'visit-cards'}, ...xs.map(x => visitCard(ctx, x, tz))))),
      groups.size ? null : el('div', {class:'empty-box'}, 'No past visits match this filter.')),
    el('div', {class:'center-actions'}, btn(el, 'Back to the home page', '/', 'btn btn-outline')),
    el('div', {class:'related-band'}, el('h2', {}, 'Related Links'), el('a', {href:'/letters'}, icon(el, 'letters', 36), 'Letters'), el('span', {}, '   '), el('a', {href:'/care-team'}, icon(el, 'careteam', 36), 'Care Team')));
}
async function visit(ctx, id) {
  const {el, query} = ctx, tz = tzOf(ctx), a = ctx.account;
  const r = await ctx.call(T + 'appointments.get', {id}), x = r.appointment, p = r.provider, clinic = p.clinic;
  const alert = el('p', {role:'alert', class:'form-error'}), panel = el('div', {});
  const banner = query.booked ? notice(el, 'ok', 'Your visit is scheduled.', 'A confirmation notice has been sent. Cancel or reschedule at least ' + a.health_system.cancellation_notice_hours + ' hours ahead to avoid the late cancellation fee.')
    : query.rescheduled ? notice(el, 'ok', 'Your visit was moved.', 'The earlier time was released.') : query.cancelled ? notice(el, 'ok', 'Your visit was cancelled.', query.fee ? 'A late cancellation fee of ' + fmt.money(a.health_system.late_cancellation_fee_cents) + ' was posted to your billing account.' : 'No fee was charged.') : null;
  const manage = el('div', {class:'claim-actions visit-manage', id:'manage'});
  if (x.status === 'booked') {
    if (ctx.has(T + 'appointments.reschedule')) manage.append(btn(el, 'Reschedule', '/providers/' + encodeURIComponent(x.provider_id) + '?reschedule=' + encodeURIComponent(id), 'btn btn-outline', {'data-action':'reschedule'}));
    if (ctx.has(T + 'appointments.cancel')) {
      const cancel = el('button', {type:'button', class:'btn btn-outline', 'data-action':'cancel'}, 'Cancel appointment');
      cancel.onclick = () => {
        const reason = el('input', {type:'text', 'data-field':'reason', placeholder:'Reason (optional)', 'aria-label':'Reason'});
        const confirm = el('button', {type:'button', class:'btn btn-primary', 'data-action':'confirm-cancel'}, 'Yes, cancel this visit');
        confirm.onclick = async () => {alert.textContent = ''; confirm.disabled = true; try {const out = await ctx.write(T + 'appointments.cancel', reason.value.trim() ? {id, reason:reason.value.trim()} : {id}); await ctx.navigate('/visits/' + encodeURIComponent(id) + '?cancelled=1' + (out.late_cancellation ? '&fee=1' : ''));} catch (e) {alert.textContent = e.message; confirm.disabled = false;}};
        panel.replaceChildren(el('div', {class:'book-panel', 'data-panel':'cancel'}, el('h2', {}, 'Cancel this visit?'), el('p', {}, a.health_system.cancellation_policy), el('div', {class:'form-field'}, reason), el('div', {class:'form-actions'}, confirm, el('button', {type:'button', class:'btn btn-outline', onclick:() => panel.replaceChildren()}, 'Keep the visit'))));
      };
      manage.append(cancel);
    }
    if (ctx.has(T + 'waitlist.join')) {
      const join = el('button', {type:'button', class:'btn btn-outline', 'data-action':'waitlist'}, 'Get on the wait list for an earlier time');
      join.onclick = () => {
        const earliest = el('input', {type:'date', 'data-field':'earliest', value:addDays(dayOf(x.updated_at, tz), 1), 'aria-label':'Earliest day'}), latest = el('input', {type:'date', 'data-field':'latest', value:addDays(dayOf(x.start, tz), -1), 'aria-label':'Latest day'});
        const confirm = el('button', {type:'button', class:'btn btn-primary', 'data-action':'confirm-waitlist'}, 'Join the wait list');
        confirm.onclick = async () => {alert.textContent = ''; confirm.disabled = true; try {await ctx.write(T + 'waitlist.join', {provider_id:x.provider_id, appointment_id:id, earliest:earliest.value + 'T08:00:00' + offsetOf(tz, earliest.value), latest:latest.value + 'T18:00:00' + offsetOf(tz, latest.value)}); await ctx.navigate('/waitlist?joined=1');} catch (e) {alert.textContent = e.message; confirm.disabled = false;}};
        panel.replaceChildren(el('div', {class:'book-panel', 'data-panel':'waitlist'}, el('h2', {}, 'Wait list for ' + x.provider_name), el('p', {}, 'If an earlier time opens between these days, you get an offer by notice and can accept or decline it.'),
          el('div', {class:'two-col'}, el('div', {class:'form-field'}, el('label', {}, 'Earliest day'), earliest), el('div', {class:'form-field'}, el('label', {}, 'Latest day'), latest)), el('div', {class:'form-actions'}, confirm, el('button', {type:'button', class:'btn btn-outline', onclick:() => panel.replaceChildren()}, 'Not now'))));
      };
      manage.append(join);
    }
  }
  // What changed after the visit was scheduled (a move, a cancellation, a reminder), one plain line each. The card holds no History list.
  const changes = x.history.filter(h => h.action !== 'booked' && h.action !== 'completed');
  // The card is the product's: the visit's facts on the left, directions and how to get ready on the right, one centred button
  // under it. A scheduled visit adds its controls under the facts; the form a control opens appears under the card.
  return el('div', {class:'page'}, backLink(el, '/visits', 'Appointments and Visits'), banner,
    pageHead(el, 'Visit Details', icon(el, 'print', 28, 'Print')),
    el('div', {class:'detail-card'},
      el('div', {class:'dc-left'}, el('h2', {}, VISIT[x.visit_type] || 'Appointment'),
        el('div', {class:'fact'}, icon(el, 'clock', 24), el('div', {}, fmt.longDate(x.start, tz), el('small', {}, fmt.time(x.start, tz) + ' – ' + fmt.time(x.end, tz) + ' · ' + (STATUS[x.status] || plain(x.status))))),
        el('div', {class:'fact'}, avatar(el, x.provider_id, 24, x.provider_name), el('div', {}, x.provider_name, el('small', {}, x.specialty + ' · ' + network(p.network_status)))),
        el('div', {class:'fact'}, icon(el, 'pin', 24), el('div', {}, clinic.name, el('small', {}, clinic.address.line1 + (clinic.address.line2 ? ', ' + clinic.address.line2 : '')), el('small', {}, clinic.address.city + ' ' + clinic.address.state + ' ' + clinic.address.postal_code), el('a', {href:'/messages/new?category=clinic'}, clinic.phone))),
        x.reason ? el('div', {class:'fact'}, icon(el, 'note', 24), el('div', {}, 'Reason for visit', el('small', {}, x.reason))) : null,
        changes.length ? el('div', {class:'fact visit-changes'}, icon(el, 'calendar', 24), el('div', {}, 'Changes to this visit', ...changes.map(h => el('small', {}, fmt.date(h.at, tz) + ' · ' + actionLabel(h.action) + (h.detail ? ': ' + plain(h.detail) : ''))))) : null,
        manage.childElementCount ? manage : null),
      el('div', {class:'dc-right'}, el('h2', {}, 'Directions for ' + clinic.name), el('p', {}, clinic.parking_note || 'Check in at the front desk on arrival.'), el('p', {}, 'Hours: ' + clinic.hours),
        el('h2', {}, 'Get ready'), el('p', {}, 'Bring your insurance card (' + a.patient.insurance.plan_name + ') and a photo ID. ' + a.health_system.cancellation_policy),
        x.replaced_by ? el('p', {}, el('a', {href:'/visits/' + encodeURIComponent(x.replaced_by)}, 'This visit was moved; see the new time →')) : null,
        x.replaces ? el('p', {}, el('a', {href:'/visits/' + encodeURIComponent(x.replaces)}, 'Replaces an earlier time')) : null)),
    panel, alert,
    el('div', {class:'center-actions'}, btn(el, 'Back to Appointments and Visits', '/visits', 'btn btn-outline')));
}
// UTC offset of the clinic's time zone on a given day, for the wait-list window the tool expects as date-times.
function offsetOf(tz, day) {
  const d = new Date(day + 'T12:00:00Z'), parts = new Intl.DateTimeFormat('en-US', {timeZone:tz, timeZoneName:'longOffset'}).formatToParts(d), v = (parts.find(p => p.type === 'timeZoneName') || {}).value || 'GMT';
  const m = v.match(/GMT([+-]\d{1,2})(?::(\d{2}))?/); if (!m) return 'Z'; return (m[1].startsWith('-') ? '-' : '+') + String(Math.abs(Number(m[1]))).padStart(2, '0') + ':' + (m[2] || '00');
}
function schedule(ctx) {
  const {el} = ctx;
  return el('div', {class:'page'}, pageHead(el, 'Schedule an Appointment'), el('h2', {class:'center-title'}, 'Tell us why you’re coming in'),
    el('div', {class:'tiles-2'},
      tile(el, '/providers?seen=1', 'Follow up with a provider you have seen', 'Choose from your recent providers', 'careteam'),
      tile(el, '/providers', 'Find a provider', 'Search by specialty, clinic or provider name', 'search'),
      tile(el, '/providers?specialty=Physical%20Therapy', 'Physical therapy visit', 'Continue your plan of care', 'pt'),
      tile(el, '/providers?specialty=Internal%20Medicine', 'Primary care visit', 'Annual physical, follow-ups and new concerns', 'clinic')),
    el('div', {class:'center-actions', style:false}, btn(el, 'Back to the home page', '/', 'btn btn-outline')));
}
async function providers(ctx) {
  const {el, query} = ctx, tz = tzOf(ctx);
  const args = {}; if (query.q) args.query = query.q; if (query.specialty) args.specialty = query.specialty; if (query.network) args.in_network_only = true; if (query.accepting) args.accepting_new_patients = true; if (query.type) args.visit_type = query.type;
  const [all, found, appts] = await Promise.all([ctx.call(T + 'providers.search', {}).then(r => r.providers), ctx.call(T + 'providers.search', args).then(r => r.providers), query.seen ? ctx.call(T + 'appointments.list', {}).then(r => r.appointments) : Promise.resolve([])]);
  let list = found;
  if (query.seen) {const ids = new Set(appts.filter(x => x.status === 'completed').map(x => x.provider_id)); list = list.filter(p => ids.has(p.id));}
  if (!query.q && !query.specialty && !query.network && !query.accepting && !query.seen && !query.type) return el('div', {class:'page'},
    el('div', {class:'finder-hero'}, el('h1', {}, 'Find a Provider'), el('p', {}, 'Discover the right person for your care.')),
    el('div', {class:'finder-box'}, el('h2', {}, 'What are you looking for?'),
      el('form', {class:'finder-form', action:'/providers', 'data-navigate':'1', role:'search'},
        el('div', {class:'form-field'}, el('label', {}, 'Specialty, condition, or provider'), el('input', {type:'search', name:'q', placeholder:'Knee pain, Okafor, dermatology…'})),
        el('div', {class:'form-field'}, el('label', {}, 'Clinic (optional)'), el('select', {name:'clinic'}, el('option', {value:''}, 'Any clinic'), ...[...new Set(all.map(p => p.clinic.name))].map(n => el('option', {value:n}, n)))),
        el('button', {type:'submit', class:'btn btn-grey'}, 'Search'))),
    // Eight common searches, as the product's page holds: one per specialty the directory covers, then saved searches until there are
    // eight. Every tile opens a search that returns providers.
    el('div', {class:'common'}, el('h2', {}, 'Common searches'), ...chunk([...[...new Set(all.map(p => p.specialty))].map(s => ['/providers?specialty=' + encodeURIComponent(s), s, 'spec-' + s.toLowerCase().replace(/[^a-z]+/g, '-')]),
      ['/providers?accepting=1', 'Accepting new patients', 'clinic'], ['/providers?network=1', 'In network with your plan', 'idcard'], ['/providers?seen=1', 'Providers you have seen', 'careteam']].slice(0, 8), 2)
      .map(pair => el('div', {class:'tile-row'}, ...pair.map(([href, label, ico]) => tile(el, href, label, null, ico))))));
  if (query.clinic) list = list.filter(p => p.clinic.name === query.clinic);
  const count = (f) => all.filter(f).length;
  const check = (label, key, n) => el('a', {class:'check-row' + (query[key] ? ' on' : ''), href:'/providers' + qs(query, {[key]:query[key] ? '' : '1'})}, el('span', {class:'box', 'aria-hidden':'true'}, query[key] ? '✓' : ''), label, el('span', {class:'count'}, String(n)));
  const specRow = s => el('a', {class:'check-row' + (query.specialty === s ? ' on' : ''), href:'/providers' + qs(query, {specialty:query.specialty === s ? '' : s})}, el('span', {class:'box', 'aria-hidden':'true'}, query.specialty === s ? '✓' : ''), s, el('span', {class:'count'}, String(count(p => p.specialty === s))));
  const card = p => el('article', {class:'provider-card', 'data-id':p.id},
    avatar(el, p.id, 110, p.name),
    el('div', {}, el('h3', {}, el('a', {href:'/providers/' + encodeURIComponent(p.id)}, p.name + ', ' + p.credentials)), el('div', {class:'spec'}, p.specialty),
      el('div', {class:'rating'}, p.rating == null ? el('span', {}, 'No ratings yet') : [fmt.stars(p.rating), el('span', {}, p.rating.toFixed(1) + ' (' + fmt.num(p.review_count) + ' ratings)')]),
      p.accepting_new_patients ? el('span', {class:'badge'}, 'Accepting new patients') : el('span', {class:'badge neutral'}, 'Established patients only'),
      el('div', {class:'practice'}, p.clinic.name), el('div', {class:'line'}, icon(el, 'pin', 18), fmt.address(p.clinic.address)), el('div', {class:'line'}, icon(el, 'phone', 18), el('a', {href:'/messages/new?category=clinic'}, p.clinic.phone)),
      el('div', {class:'line'}, el('span', {class:'badge' + (p.network_status === 'in_network' ? '' : ' neutral')}, network(p.network_status)))),
    el('div', {class:'side'}, p.next_available ? [el('em', {}, 'Next available: ' + fmt.dateTime(p.next_available.start, tz)), btn(el, 'Schedule with this provider →', '/providers/' + encodeURIComponent(p.id) + '?day=' + dayOf(p.next_available.start, tz), 'btn btn-outline')] : [el('em', {}, 'No open times in the next four weeks'), btn(el, 'Join the wait list', '/providers/' + encodeURIComponent(p.id), 'btn btn-outline')],
      el('a', {href:'/providers/' + encodeURIComponent(p.id)}, 'Languages: ' + p.languages.join(', '))));
  const sort = SORTS.find(([id]) => id === query.sort) || SORTS[0];
  if (sort[2]) list = list.slice().sort(sort[2]);
  const title = query.specialty ? [el('strong', {}, query.specialty), ' providers'] : query.seen ? ['Providers you have seen'] : query.q ? ['Results for ', el('strong', {}, '“' + query.q + '”')] : ['All providers'];
  return el('div', {class:'page'},
    el('div', {class:'results-head'}, backLink(el, '/providers', 'More options'), el('h1', {}, ...title),
      el('form', {class:'results-search', action:'/providers', 'data-navigate':'1', role:'search'}, el('input', {type:'search', name:'q', value:query.q || '', placeholder:'Specialty, condition, or provider', 'aria-label':'Search providers'}), el('button', {type:'submit', 'aria-label':'Search'}, '⌕'))),
    el('div', {class:'finder-layout'},
      el('aside', {class:'filters'}, el('h2', {}, 'Filters', el('a', {href:'/providers?q=' + encodeURIComponent(query.q || '') + (query.q ? '' : '&specialty=')}, 'Clear')),
        el('div', {class:'group'}, 'Appointment scheduling:'), check('Accepting new patients', 'accepting', count(p => p.accepting_new_patients)), check('In network with your plan', 'network', count(p => p.network_status === 'in_network')),
        el('div', {class:'group'}, 'Visit type:'), ...VISIT_KIND.map(([v, l]) => el('a', {class:'check-row' + (query.type === v ? ' on' : ''), href:'/providers' + qs(query, {type:query.type === v ? '' : v})}, el('span', {class:'box', 'aria-hidden':'true'}, query.type === v ? '✓' : ''), l)),
        el('div', {class:'group'}, 'Specialty:'), ...[...new Set(all.map(p => p.specialty))].sort().map(specRow)),
      el('section', {}, el('div', {class:'results-top'}, el('h2', {}, 'Showing ' + list.length + ' of ' + all.length + ' results'), el('form', {class:'sort-form', action:'/providers', 'data-navigate':'1', 'data-auto':'1'}, ...Object.entries(query).filter(([k, v]) => k !== 'sort' && v).map(([k, v]) => el('input', {type:'hidden', name:k, value:v})),
          el('label', {}, 'Sort by', el('select', {name:'sort', 'data-field':'sort'}, ...SORTS.map(([id, label]) => el('option', {value:id === 'best' ? '' : id, selected:sort[0] === id ? 'selected' : false}, label)))))),
        ...(list.length ? list.map(card) : [el('div', {class:'empty-box'}, 'No provider matches these filters.')]))));
}
async function provider(ctx, id) {
  const {el, query} = ctx, tz = tzOf(ctx), a = ctx.account;
  const [r, appts] = await Promise.all([ctx.call(T + 'providers.get', {id}), ctx.call(T + 'appointments.list', {}).then(x => x.appointments)]);
  const p = r.provider, seenBefore = appts.some(x => x.provider_id === id && x.status === 'completed');
  const visitType = query.type || (seenBefore ? 'follow_up' : 'new_patient');
  const rescheduling = query.reschedule ? appts.find(x => x.id === query.reschedule) : null;
  const slots = (await ctx.call(T + 'appointments.slots', rescheduling ? {provider_id:id} : {provider_id:id, visit_type:visitType})).slots.filter(s => s.status === 'open');
  const days = [...new Set(slots.map(s => dayOf(s.start, tz)))];
  const day = query.day && days.includes(query.day) ? query.day : days[0];
  const alert = el('p', {role:'alert', class:'form-error'}), panel = el('div', {});
  const base = '/providers/' + encodeURIComponent(id) + qs(query, {day:''});
  let chosen = null;
  const reason = el('input', {type:'text', 'data-field':'reason', maxlength:'200', placeholder:'Reason for visit (optional)', 'aria-label':'Reason for visit'});
  const slotButtons = slots.filter(s => dayOf(s.start, tz) === day).map(s => {
    const b = el('button', {type:'button', class:'slot-btn', 'data-slot':s.slot_id, 'aria-pressed':'false'}, fmt.time(s.start, tz));
    b.onclick = () => {chosen = s; for (const o of b.parentElement.querySelectorAll('.slot-btn')) o.setAttribute('aria-pressed', String(o === b)); review();};
    return b;
  });
  const review = () => {
    if (!chosen) return;
    const when = fmt.longDate(chosen.start, tz) + ' at ' + fmt.time(chosen.start, tz);
    if (rescheduling) {
      const confirm = el('button', {type:'button', class:'btn btn-primary', 'data-action':'confirm-reschedule'}, 'Move my visit');
      confirm.onclick = async () => {alert.textContent = ''; confirm.disabled = true; try {const out = await ctx.write(T + 'appointments.reschedule', {id:rescheduling.id, slot_id:chosen.slot_id}); await ctx.navigate('/visits/' + encodeURIComponent(out.id) + '?rescheduled=1');} catch (e) {alert.textContent = e.message; confirm.disabled = false;}};
      panel.replaceChildren(el('div', {class:'book-panel', 'data-panel':'reschedule'}, el('h2', {}, 'Move your visit to ' + when + '?'), el('ul', {}, el('li', {}, 'Current time: ' + fmt.dateTime(rescheduling.start, tz)), el('li', {}, 'The earlier time is released when the move is confirmed.')), el('div', {class:'form-actions'}, confirm)));
      return;
    }
    const next = el('button', {type:'button', class:'btn btn-primary', 'data-action':'review'}, 'Continue');
    next.onclick = async () => {
      alert.textContent = ''; next.disabled = true;
      try {
        const pv = await ctx.write(T + 'appointments.preview', {provider_id:id, slot_id:chosen.slot_id, visit_type:visitType, ...(reason.value.trim() ? {reason:reason.value.trim()} : {})});
        const confirm = el('button', {type:'button', class:'btn btn-primary', 'data-action':'confirm-booking'}, 'Schedule it');
        confirm.onclick = async () => {alert.textContent = ''; confirm.disabled = true; try {const out = await ctx.write(T + 'appointments.confirm', {id:pv.id}); await ctx.navigate('/visits/' + encodeURIComponent(out.id) + '?booked=1');} catch (e) {alert.textContent = e.message; confirm.disabled = false;}};
        panel.replaceChildren(el('div', {class:'book-panel', 'data-panel':'review', 'data-preview':pv.id}, el('h2', {}, 'Review and schedule'),
          el('ul', {}, el('li', {}, when + ' with ' + p.name + ', ' + p.credentials), el('li', {}, p.clinic.name + ', ' + fmt.address(p.clinic.address)), el('li', {}, (VISIT[pv.visit_type] || pv.visit_type) + (pv.reason ? ' · ' + pv.reason : '')), el('li', {}, network(pv.network_status)), el('li', {}, 'This time is not held for you until you schedule it; the review expires at ' + fmt.time(pv.expires_at, tz) + '.')),
          pv.identity_required ? notice(el, 'warn', 'Identity check before a new visit.', 'The portal asks you to confirm your date of birth before a new visit is booked. Only you can do this step in the portal; an assistant cannot. Until then, scheduling reports identity_required.') : null,
          pv.approval_required ? notice(el, '', 'Your confirmation is required.', 'This account needs your approval in the portal before a visit is booked.') : null,
          ctx.has(T + 'appointments.confirm') ? confirm : notice(el, 'warn', 'Scheduling is withheld for this account and policy.'), el('button', {type:'button', class:'btn btn-outline', onclick:() => {panel.replaceChildren(); chosen = null;}}, 'Pick another time')));
      } catch (e) {alert.textContent = e.message; next.disabled = false;}
    };
    panel.replaceChildren(el('div', {class:'book-panel', 'data-panel':'details'}, el('h2', {}, when), el('p', {}, 'First, we need some information.'), el('div', {class:'form-field'}, el('label', {}, 'Reason for visit'), reason),
      el('p', {class:'muted'}, 'Online scheduling is not intended for emergent needs. If you have a life- or limb-threatening illness or injury, call 911.'), el('div', {class:'form-actions'}, next)));
  };
  return el('div', {class:'page'}, backLink(el, rescheduling ? '/visits/' + encodeURIComponent(rescheduling.id) : '/providers', rescheduling ? 'Visit details' : 'Provider search'),
    rescheduling ? notice(el, '', 'Rescheduling your ' + fmt.dateTime(rescheduling.start, tz) + ' visit.', 'Pick a new time with ' + p.name + '.') : null,
    el('div', {class:'provider-head'}, avatar(el, p.id, 120, p.name), el('div', {}, el('h1', {}, p.name + ', ' + p.credentials), el('p', {}, p.specialty + ' · ' + p.clinic.name), el('p', {}, p.rating == null ? 'No ratings yet' : fmt.stars(p.rating) + ' ' + p.rating.toFixed(1) + ' (' + fmt.num(p.review_count) + ' ratings)'),
      el('p', {}, el('span', {class:'badge' + (p.network_status === 'in_network' ? '' : ' neutral')}, network(p.network_status)), ' ', p.accepting_new_patients ? el('span', {class:'badge'}, 'Accepting new patients') : null), el('p', {}, p.bio), el('p', {class:'muted'}, 'Languages: ' + p.languages.join(', ') + ' · ' + p.clinic.hours))),
    el('h2', {class:'section-title'}, rescheduling ? 'Open times' : 'Schedule ' + withArticle(((VISIT_KIND.find(([v]) => v === visitType) || [])[1] || plain(visitType) + ' visit').toLowerCase())),
    rescheduling ? null : el('div', {class:'toggle-pair small'}, ...VISIT_KIND.map(([v, l]) => el('a', {href:'/providers/' + encodeURIComponent(id) + qs(query, {type:v, day:''}), 'aria-current':visitType === v ? 'true' : false}, l))),
    days.length ? el('div', {class:'slots-days'}, ...days.slice(0, 14).map(d => el('a', {href:base + (base.includes('?') ? '&' : '?') + 'day=' + d, 'aria-current':d === day ? 'date' : false}, el('span', {}, fmt.dayParts(d).month), el('strong', {}, fmt.dayParts(d).day)))) : el('div', {class:'empty-box'}, 'No open times in the next four weeks. Join the wait list from a scheduled visit, or message the clinic.'),
    el('div', {class:'slot-grid', 'data-day':day || ''}, ...slotButtons), panel, alert,
    el('p', {class:'muted'}, a.health_system.cancellation_policy));
}
async function waitlist(ctx) {
  const {el, query} = ctx, tz = tzOf(ctx);
  const entries = (await ctx.call(T + 'waitlist.list', {})).entries;
  const alert = el('p', {role:'alert', class:'form-error'});
  const banner = query.joined ? notice(el, 'ok', 'You are on the wait list.', 'An offer arrives as a notice when an earlier time opens.') : query.left ? notice(el, 'ok', 'You left the wait list.') : query.accepted ? notice(el, 'ok', 'Offer accepted.', 'Your visit was moved to the earlier time.') : query.declined ? notice(el, 'ok', 'Offer declined.') : null;
  const act = (label, tool, args, q, cls = 'btn btn-outline') => {const b = el('button', {type:'button', class:cls, 'data-action':label.toLowerCase()}, label); b.onclick = async () => {alert.textContent = ''; b.disabled = true; try {await ctx.write(T + tool, args); await ctx.navigate('/waitlist?' + q);} catch (e) {alert.textContent = e.message; b.disabled = false;}}; return b;};
  const row = e => el('div', {class:'card', 'data-id':e.id},
    el('div', {class:'two-col'}, el('div', {}, el('h3', {}, e.provider_name), el('p', {}, 'Looking for a time between ' + fmt.date(e.earliest, tz) + ' and ' + fmt.date(e.latest, tz) + (e.appointment_id ? ', earlier than your ' : '')), e.appointment_id ? el('a', {href:'/visits/' + encodeURIComponent(e.appointment_id)}, 'current visit') : null,
      e.offer ? notice(el, '', 'Offer: ' + fmt.longDate(e.offer_slot.start, tz) + ' at ' + fmt.time(e.offer_slot.start, tz), 'Answer by ' + fmt.dateTime(e.offer.expires_at, tz) + '.') : null,
      e.booked_appointment_id ? el('a', {href:'/visits/' + encodeURIComponent(e.booked_appointment_id)}, 'See the visit this offer booked →') : null),
      el('div', {class:'side', style:false}, el('span', {class:'pill ' + (e.status === 'offered' ? 'ok' : 'soft')}, STATUS[e.status] || e.status),
        el('div', {class:'claim-actions'}, e.status === 'offered' && ctx.has(T + 'waitlist.accept') ? act('Accept', 'waitlist.accept', {id:e.id}, 'accepted=1', 'btn btn-primary') : null, e.status === 'offered' && ctx.has(T + 'waitlist.decline') ? act('Decline', 'waitlist.decline', {id:e.id}, 'declined=1') : null,
          ['waiting', 'offered'].includes(e.status) && ctx.has(T + 'waitlist.leave') ? act('Leave', 'waitlist.leave', {id:e.id}, 'left=1') : null))));
  return el('div', {class:'page'}, backLink(el, '/visits', 'Appointments and Visits'), banner, pageHead(el, 'Wait List', null, 'Earlier times with your providers, offered as they open.'),
    entries.length ? el('div', {class:'card-list'}, ...entries.map(row)) : emptyState(el, 'goal', 'You are not on a wait list. Join one from a scheduled visit.'), alert,
    el('div', {class:'center-actions'}, btn(el, 'Back to the home page', '/', 'btn btn-outline')));
}
async function careTeam(ctx) {
  const {el} = ctx;
  const appts = (await ctx.call(T + 'appointments.list', {})).appointments.sort((x, y) => y.start.localeCompare(x.start));
  const seen = new Map();
  for (const x of appts) if (['completed', 'booked'].includes(x.status) && !seen.has(x.provider_id)) seen.set(x.provider_id, x);
  return el('div', {class:'page'}, pageHead(el, 'Care Team and Recent Providers'),
    el('p', {}, el('a', {href:'/providers'}, '☐ Show all providers')),
    // One plain card per provider, as the product shows them: picture, name, role and clinic; the card opens the provider page.
    ...[...seen.values()].map(x => el('a', {class:'care-card', 'data-id':x.provider_id, href:'/providers/' + encodeURIComponent(x.provider_id)}, avatar(el, x.provider_id, 44, x.provider_name), el('div', {class:'who'}, x.provider_name, el('small', {}, (x.status === 'booked' ? 'Upcoming visit' : 'Last visit ' + fmt.date(x.start, tzOf(ctx))) + ' · ' + x.specialty), el('small', {}, x.clinic_name)))),
    el('div', {class:'center-actions'}, btn(el, 'Back to the home page', '/', 'btn btn-outline')));
}
export const CARE = {visits, visit, schedule, providers, provider, waitlist, careTeam};
