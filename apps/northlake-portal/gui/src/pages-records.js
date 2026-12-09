// Test results, medications, the health summary and letters: the read-only clinical record summary.
import {T, fmt, tzOf, icon, tileIcon, avatar, notice, emptyState, pageHead, backLink, btn, kv, qs} from '/src/ui.js';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
async function load(ctx) {
  const [records, appts] = await Promise.all([ctx.call(T + 'records.get', {}).then(r => r.records), ctx.call(T + 'appointments.list', {}).then(r => r.appointments)]);
  return {records, appts:new Map(appts.map(x => [x.id, x]))};
}
const source = (fmt, r, appts, tz) => {const x = r.appointment_id ? appts.get(r.appointment_id) : null; return x ? 'Office Visit on ' + fmt.date(x.start, tz) : 'Ordered ' + fmt.date(r.collected_at, tz);};

async function results(ctx) {
  const {el, query} = ctx, tz = tzOf(ctx), {records, appts} = await load(ctx);
  // One field for the order, the month heading and the printed date: the day the test was taken, in the patient's time zone.
  const taken = r => {const p = new Intl.DateTimeFormat('en-CA', {timeZone:tz, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(r.collected_at)), g = t => p.find(x => x.type === t).value; return g('year') + '-' + g('month') + '-' + g('day');};
  let list = records.results.slice().sort((x, y) => y.collected_at.localeCompare(x.collected_at));
  if (query.unread) list = list.filter(r => !r.read);
  if (query.q) list = list.filter(r => (r.name + ' ' + r.ordered_by).toLowerCase().includes(query.q.toLowerCase()));
  if (query.from) list = list.filter(r => taken(r) >= query.from); if (query.to) list = list.filter(r => taken(r) <= query.to);
  const groups = new Map();
  for (const r of list) {const d = taken(r), y = d.slice(0, 4), m = MONTHS[Number(d.slice(5, 7)) - 1]; if (!groups.has(y)) groups.set(y, new Map()); if (!groups.get(y).has(m)) groups.get(y).set(m, []); groups.get(y).get(m).push(r);}
  const row = r => el('a', {class:'result-row' + (r.read ? '' : ' unread'), href:'/results/' + encodeURIComponent(r.id), 'data-id':r.id}, icon(el, 'flask', 28),
    el('div', {class:'name'}, r.name, el('small', {}, fmt.date(r.collected_at, tz) + (r.read ? '' : ' · new'))), el('div', {class:'by'}, avatar(el, r.provider_id, 44, r.ordered_by), el('div', {}, r.ordered_by, el('small', {}, source(fmt, r, appts, tz)))));
  return el('div', {class:'page'}, pageHead(el, 'Test Results', btn(el, '⚙ Settings', '/profile', 'btn btn-outline')),
    el('p', {}, el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Question about a test result')}, 'IMPORTANT INFORMATION CONCERNING YOUR TEST RESULTS ⌄')),
    el('div', {class:'results-layout'},
      el('aside', {class:'results-filters'}, el('h2', {}, 'Filters', el('a', {href:'/results'}, 'Reset filters')),
        el('a', {class:'check-row on', href:'/results' + qs(query, {})}, el('span', {class:'box', 'aria-hidden':'true'}, '✓'), 'Include results from hospital visits'),
        el('div', {class:'group'}, 'Unread results'), el('div', {class:'toggle-pair'}, el('a', {href:'/results' + qs(query, {unread:''}), 'aria-current':query.unread ? false : 'true'}, 'Show all results'), el('a', {href:'/results' + qs(query, {unread:'1'}), 'aria-current':query.unread ? 'true' : false}, 'Unread only')),
        el('div', {class:'group'}, 'Date range'), el('form', {action:'/results', 'data-navigate':'1', 'data-auto':'1'}, query.unread ? el('input', {type:'hidden', name:'unread', value:'1'}) : null, el('div', {class:'two-col', style:false}, el('div', {class:'form-field'}, el('label', {}, 'Start date'), el('input', {type:'date', name:'from', value:query.from || ''})), el('div', {class:'form-field'}, el('label', {}, 'End date'), el('input', {type:'date', name:'to', value:query.to || ''}))))),
      el('section', {class:'results-list'}, el('h2', {}, 'Results'),
        el('form', {class:'msg-search', action:'/results', 'data-navigate':'1', role:'search'}, el('input', {type:'search', name:'q', value:query.q || '', placeholder:'Search by provider or test information', 'aria-label':'Search results'}), el('button', {type:'submit', 'aria-label':'Search'}, '⌕')),
        el('p', {class:'muted'}, 'Showing ' + list.length + ' of ' + records.results.length + ' results'),
        ...(groups.size ? [...groups].map(([y, months]) => el('div', {}, el('h2', {class:'year-head'}, y), ...[...months].map(([m, rs]) => el('div', {}, el('h3', {class:'month-head'}, m), ...rs.map(row))))) : [el('div', {class:'empty-box'}, 'No results match these filters.')]))));
}
async function result(ctx, id) {
  const {el} = ctx, tz = tzOf(ctx), {records, appts} = await load(ctx), r = records.results.find(x => x.id === id);
  if (!r) return el('div', {class:'page error-page'}, el('h1', {}, 'Result not found'));
  return el('div', {class:'page'}, el('div', {class:'result-head'}, el('div', {}, backLink(el, '/results', 'Test Results List'), el('h1', {}, r.name), el('p', {}, 'Collected on ' + fmt.dateTime(r.collected_at, tz) + ' · released ' + fmt.dateTime(r.released_at, tz) + ' · ' + r.status)), icon(el, 'print', 28, 'Print')),
    el('h2', {class:'section-title'}, 'Results'),
    el('div', {class:'result-layout'},
      el('div', {}, ...r.components.map(cp => el('div', {class:'component', 'data-component':cp.name}, el('div', {class:'ch'}, el('strong', {}, cp.name), el('a', {href:'/results?q=' + encodeURIComponent(r.name)}, '📈 View trends')), el('div', {class:'ref'}, cp.reference_range ? 'Normal range: ' + cp.reference_range + (cp.unit ? ' ' + cp.unit : '') : 'Normal value: see comment'),
        el('div', {class:'val'}, el('span', {}, 'Value'), el('strong', {}, cp.value + (cp.unit ? ' ' + cp.unit : '')), cp.flag !== 'normal' ? el('span', {class:'flag'}, cp.flag === 'high' ? 'High' : 'Low') : null))),
        r.comment ? el('div', {class:'component'}, el('div', {class:'cm'}, el('strong', {}, 'Comment from ' + r.ordered_by + ': '), r.comment)) : null),
      el('div', {}, el('div', {class:'info-tile'}, icon(el, 'question', 28), el('div', {}, 'Learn more about ' + r.name.toUpperCase(), el('br', {}), el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Question about my ' + r.name + ' result')}, 'Ask your care team a question'))),
        el('p', {}, el('a', {href:r.appointment_id ? '/visits/' + encodeURIComponent(r.appointment_id) : '/visits'}, 'Additional information ⌄')),
        el('div', {class:'card'}, kv(el, 'Ordered by', r.ordered_by), r.appointment_id && appts.get(r.appointment_id) ? kv(el, 'From', 'Office Visit on ' + fmt.date(appts.get(r.appointment_id).start, tz)) : null, r.claim_id ? el('p', {}, el('a', {href:'/billing/claims/' + encodeURIComponent(r.claim_id)}, 'See the charge for this test')) : null))));
}
async function medications(ctx) {
  const {el} = ctx, {records} = await load(ctx), active = records.medications.filter(m => m.status === 'active'), past = records.medications.filter(m => m.status !== 'active');
  const card = m => el('div', {class:'med-card', 'data-id':m.id}, el('div', {}, el('h3', {}, m.name), el('p', {}, m.instructions), el('p', {class:'muted'}, 'Prescribed by ' + m.prescribed_by + ' · started ' + fmt.day(m.started_on) + (m.last_filled_on ? ' · last filled ' + fmt.day(m.last_filled_on) : '')), el('p', {class:'muted'}, m.status === 'active' ? fmt.plural(m.refills_left, 'refill', 'refills') + ' left' : 'Discontinued')),
    el('div', {class:'side'}, m.status === 'active' ? btn(el, 'Request a refill', '/messages/new?category=clinic&subject=' + encodeURIComponent('Refill request: ' + m.name), 'btn btn-outline') : null, el('span', {class:'muted'}, records.pharmacy.name)));
  return el('div', {class:'page narrow-col'}, pageHead(el, 'Medications', icon(el, 'print', 28, 'Print')), el('h2', {class:'section-title'}, 'Current Medications'),
    el('p', {}, 'Please review your medications and verify that the list is up to date. ', el('strong', {style:false}, 'Call 911 if you have an emergency.')),
    el('p', {}, 'Prescription renewal requests are sent to your physician. Please keep in mind, it may take 3 business days for a response to be sent to your pharmacy.'),
    el('p', {}, el('strong', {}, 'Pharmacy on file: '), records.pharmacy.name + ', ' + records.pharmacy.address + ' · ' + records.pharmacy.phone + ' · ', el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Change my pharmacy')}, 'Change pharmacy')),
    ...(active.length ? active.map(card) : [el('div', {class:'empty-box'}, 'You have no medications on file.')]),
    el('div', {class:'dashed'}, el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Report a medication I take')}, '+ Report a medication')),
    past.length ? el('section', {}, el('h2', {class:'section-title'}, 'Discontinued Medications'), ...past.map(card)) : null,
    el('div', {class:'center-actions'}, btn(el, 'Back to the home page', '/', 'btn btn-outline')));
}
async function healthSummary(ctx) {
  const {el} = ctx, a = ctx.account, tz = tzOf(ctx), {records, appts} = await load(ctx);
  const visits = [...appts.values()].filter(x => x.status === 'completed').sort((x, y) => y.start.localeCompare(x.start)), last = visits[0];
  const latest = records.results.slice().sort((x, y) => y.collected_at.localeCompare(x.collected_at)).slice(0, 3), active = records.medications.filter(m => m.status === 'active'), issues = records.health_issues.filter(i => i.status === 'active');
  const unread = records.results.filter(r => !r.read)[0], upcoming = [...appts.values()].filter(x => x.status === 'booked').sort((x, y) => x.start.localeCompare(y.start))[0];
  const card = (ico, title, body, foot) => el('div', {class:'dash-card'}, el('h2', {}, tileIcon(el, ico, 28), title), el('div', {class:'dc-body'}, body), foot ? el('div', {class:'dc-foot'}, foot) : null);
  // A row with a destination is a link with an arrow; a record that has no page of its own is a plain row (no arrow, nothing to click).
  const rows = items => el('div', {}, ...items.map(([t, s, href]) => href ? el('a', {class:'dash-row', href}, el('div', {}, el('strong', {}, t), el('small', {}, s)), el('span', {class:'arrow'}, '→'))
    : el('div', {class:'dash-row static'}, el('div', {}, el('strong', {}, t), el('small', {}, s)))));
  const empty = (pic, text, sub) => el('div', {class:'dash-empty'}, el('img', {src:'/empty-' + pic + '.png', alt:'', width:'64', height:'64'}), el('p', {}, text), sub ? el('small', {}, sub) : null);
  return el('div', {class:'page'}, el('div', {class:'summary-head'}, el('h1', {}, 'Health Summary'), el('div', {class:'meta'}, el('span', {}, 'Age: ' + fmt.age(a.patient.date_of_birth, last ? last.start : '2026-11-18')), el('span', {}, 'Last visit: ', last ? el('a', {href:'/visits/' + encodeURIComponent(last.id)}, fmt.date(last.start, tz) + ' - Office Visit') : '—'))),
    el('div', {class:'dash-layout'}, el('div', {class:'dash'},
      card('goal', 'Health Goal', empty('goal', 'You have no health goals shared with your care team.', 'Sharing a health goal with your care team can help them discuss your plan of care with you at future visits.'), el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('My health goal')}, '+ Add goal')),
      card('flask', 'Test Results', latest.length ? rows(latest.map(r => [r.name.toUpperCase(), fmt.date(r.collected_at, tz), '/results/' + encodeURIComponent(r.id)])) : empty('issues', 'No results on file.'), el('a', {href:'/results'}, icon(el, 'flask', 20), 'Go to Test Results')),
      card('meds', 'Medications', active.length ? rows(active.map(m => [m.name, m.instructions, '/medications'])) : empty('meds', 'No medications on file.'), el('a', {href:'/medications'}, icon(el, 'meds', 20), 'Go to Medications')),
      card('issues', 'Current Health Issues', issues.length ? rows(issues.map(i => [i.name, 'Noted ' + fmt.day(i.noted_on), null])) : empty('issues', 'No health issues on file.'), el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Question about my health issues')}, icon(el, 'issues', 20), 'Ask about your health issues')),
      card('allergy', 'Allergies', records.allergies.length ? rows(records.allergies.map(x => [x.name, x.reaction + ' · ' + x.severity + ' · noted ' + fmt.day(x.noted_on), null])) : empty('allergies', 'No known allergies.'), el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Update my allergies')}, icon(el, 'allergy', 20), 'Report an allergy')),
      card('immunization', 'Immunizations', records.immunizations.length ? rows(records.immunizations.slice().sort((x, y) => y.given_on.localeCompare(x.given_on)).map(x => [x.name, fmt.day(x.given_on) + ' · ' + x.location, null])) : empty('immunizations', 'No immunizations on file.'), el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Immunization record request')}, icon(el, 'immunization', 20), 'Request your immunization record'))),
      el('div', {class:'dash-side'},
      card('bulb', 'Recommended Actions', el('div', {}, unread ? el('div', {class:'dash-action'}, icon(el, 'calendar-alert', 28), el('div', {}, 'You have a new result to review: ' + unread.name + '.', el('br', {}), btn(el, 'View result', '/results/' + encodeURIComponent(unread.id)))) : null,
        a.summary.past_due_cents ? el('div', {class:'dash-action'}, icon(el, 'money', 28), el('div', {}, fmt.money(a.summary.past_due_cents) + ' on your billing account is past due.', el('br', {}), btn(el, 'View billing', '/billing'))) : null,
        upcoming ? el('div', {class:'dash-action'}, icon(el, 'calendar', 28), el('div', {}, 'Upcoming visit with ' + upcoming.provider_name + ' on ' + fmt.date(upcoming.start, tz) + '.', el('br', {}), btn(el, 'Visit details', '/visits/' + encodeURIComponent(upcoming.id), 'btn btn-outline'))) : null,
        !unread && !a.summary.past_due_cents && !upcoming ? empty('goal', 'Nothing needs your attention right now.') : null), null),
      card('share', 'Share My Record', el('div', {class:'dash-action'}, el('div', {}, 'Letters and visit records can be shared with another provider or your insurer. Request a copy from your care team.', el('br', {}), btn(el, 'Go to Letters', '/letters'))), null),
      card('link', 'Quick Links', rows([['Visits', 'Upcoming and past visits', '/visits'], ['Letters', fmt.plural(records.letters.length, 'letter', 'letters') + ' on file', '/letters'], ['Care Team', 'Your providers', '/care-team'], ['Insurance Summary', a.patient.insurance.plan_name, '/insurance']]), null))));
}
async function letters(ctx) {
  const {el} = ctx, {records} = await load(ctx), list = records.letters.slice().sort((x, y) => y.date.localeCompare(x.date));
  return el('div', {class:'page'}, pageHead(el, 'Letters', icon(el, 'print', 28, 'Print')),
    ...(list.length ? list.map(l => el('a', {class:'letter-row', href:'/letters/' + encodeURIComponent(l.id), 'data-id':l.id}, icon(el, 'letters', 36), el('div', {}, el('strong', {}, l.title), el('small', {}, fmt.day(l.date) + ' · ' + l.author)))) : [emptyState(el, 'letters', 'You have no letters on file.')]));
}
async function letter(ctx, id) {
  const {el} = ctx, {records} = await load(ctx), l = records.letters.find(x => x.id === id);
  if (!l) return el('div', {class:'page error-page'}, el('h1', {}, 'Letter not found'));
  return el('div', {class:'page'}, backLink(el, '/letters', 'Letters'), pageHead(el, l.title, icon(el, 'print', 28, 'Print'), fmt.longDay(l.date) + ' · ' + l.author), el('div', {class:'letter-body'}, l.body));
}
export const RECORDS = {results, result, medications, healthSummary, letters, letter};
