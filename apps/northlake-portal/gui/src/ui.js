// Shared frame and helpers for the Northlake pages: the top bar with its menu panel, the footer, formatting, and the
// small building blocks (cards, date blocks, notices, empty states) the pages are made of. Everything shown comes
// from the App's own tools; the browser keeps no business state of its own.
export const T = 'northlake-portal.';
const MENU = [
  ['Find Care', [['Schedule an Appointment', '/schedule', 'schedule'], ['Visits', '/visits', 'visits'], ['Provider Finder', '/providers', 'provider'], ['View Care Team', '/care-team', 'careteam'], ['Wait list', '/waitlist', 'waitlist']]],
  ['Communication', [['Inbox', '/messages', 'inbox'], ['Send a Message', '/messages/new', 'send'], ['Letters', '/letters', 'letters']]],
  ['My Record', [['Test Results', '/results', 'results'], ['Medications', '/medications', 'meds'], ['Health Summary', '/health-summary', 'summary']]],
  ['Billing', [['Billing Summary', '/billing', 'billing'], ['Statements and itemized bills', '/billing/account?tab=documents', 'documents'], ['Payments', '/billing/account?tab=payments', 'payments']]],
  ['Insurance', [['Insurance Summary', '/insurance', 'insurance']]],
  ['Settings', [['Personal Information', '/profile', 'profile'], ['Back to the Home Page', '/', 'home']]]
];
export const SHORTCUTS = [['Schedule an Appointment', '/schedule', 'schedule'], ['Inbox', '/messages', 'inbox'], ['Visits', '/visits', 'visits'], ['Test Results', '/results', 'results'], ['Medications', '/medications', 'meds'], ['Billing', '/billing', 'billing']];

export const fmt = {
  money:c => (c < 0 ? '-' : '') + '$' + Math.floor(Math.abs(c || 0) / 100).toLocaleString('en-US') + '.' + String(Math.abs(c || 0) % 100).padStart(2, '0'),
  date:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, month:'short', day:'numeric', year:'numeric'}).format(new Date(v)) : '—',
  shortDate:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, month:'short', day:'numeric'}).format(new Date(v)) : '—',
  longDate:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, weekday:'long', month:'long', day:'numeric', year:'numeric'}).format(new Date(v)) : '—',
  time:(v, tz) => v ? new Intl.DateTimeFormat('en-US', {timeZone:tz, hour:'numeric', minute:'2-digit'}).format(new Date(v)) : '—',
  dateTime:(v, tz) => v ? fmt.shortDate(v, tz) + ', ' + fmt.time(v, tz) : '—',
  day:v => v ? new Intl.DateTimeFormat('en-US', {timeZone:'UTC', month:'short', day:'numeric', year:'numeric'}).format(new Date(v + 'T12:00:00Z')) : '—',
  longDay:v => v ? new Intl.DateTimeFormat('en-US', {timeZone:'UTC', weekday:'long', month:'long', day:'numeric', year:'numeric'}).format(new Date(v + 'T12:00:00Z')) : '—',
  parts:(v, tz) => {const p = new Intl.DateTimeFormat('en-US', {timeZone:tz, month:'short', day:'numeric', year:'numeric'}).formatToParts(new Date(v)); const g = t => p.find(x => x.type === t).value; return {month:g('month'), day:g('day'), year:g('year')};},
  dayParts:v => {const [y, m, d] = v.split('-').map(Number); return {month:['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1], day:String(d), year:String(y)};},
  num:n => Number(n || 0).toLocaleString('en-US'),
  plural:(n, one, many) => fmt.num(n) + ' ' + (n === 1 ? one : many),
  stars:r => r == null ? '' : '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r)),
  age:(dob, now) => {const b = new Date(dob + 'T00:00:00Z'), n = new Date(now); let a = n.getUTCFullYear() - b.getUTCFullYear(); if (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate())) a--; return a;},
  first:name => String(name || '').split(' ')[0],
  initial:name => String(name || '?').trim()[0].toUpperCase(),
  phone:v => v || '—',
  address:a => a ? [a.line1, a.line2].filter(Boolean).join(', ') + ', ' + a.city + ' ' + a.state + ' ' + a.postal_code : '—'
};
export const tzOf = ctx => ctx.account ? ctx.account.settings.timezone : 'America/Los_Angeles';
export const nowOf = ctx => ctx.account ? ctx.account.summary.as_of || ctx.account.now || null : null;

// ---- building blocks ----
export const icon = (el, name, size = 24, alt = '') => el('img', {src:'/icon-' + name + '.png', alt, width:String(size), height:String(size), class:'ico'});
// A coloured square with a white glyph (tile-<name>.png): the option tiles, the billing tabs, the Explore More cards and the Health Summary card heads.
export const tileIcon = (el, name, size = 36) => el('img', {src:'/tile-' + name + '.png', alt:'', width:String(size), height:String(size), class:'tile-ico'});
export const avatar = (el, providerId, size = 48, name = '') => el('img', {src:'/avatar-' + (providerId || 'staff') + '.png', alt:name ? 'Photo of ' + name : '', width:String(size), height:String(size), class:'avatar-img'});
export const initialAvatar = (el, name, cls = 'avatar-initial') => el('span', {class:cls, 'aria-hidden':'true'}, fmt.initial(name));
export const dateBlock = (el, parts) => el('div', {class:'date-block'}, el('span', {class:'db-month'}, parts.month), el('span', {class:'db-day'}, parts.day), el('span', {class:'db-year'}, parts.year));
export const notice = (el, kind, title, text) => el('div', {class:'notice ' + kind, role:kind === 'warn' ? 'alert' : 'status'}, title ? el('strong', {}, title) : null, text ? el('p', {}, text) : null);
export const emptyState = (el, picture, text, cls = '') => el('div', {class:'empty-state ' + cls}, el('img', {src:'/empty-' + picture + '.png', alt:'', width:'120', height:'120'}), el('p', {}, text));
export const pageHead = (el, title, right = null, sub = null) => el('div', {class:'page-head'}, el('div', {}, el('h1', {}, title), sub ? el('p', {class:'page-sub'}, sub) : null), right ? el('div', {class:'page-head-right'}, right) : null);
export const backLink = (el, href, text) => el('a', {class:'back-link', href}, '← ' + text);
export const btn = (el, text, href, cls = 'btn btn-primary', attrs = {}) => el('a', {class:cls, href, ...attrs}, text);
export const tile = (el, href, title, text, ico) => el('a', {class:'option-tile', href}, ico ? tileIcon(el, ico, 36) : null, el('span', {class:'tile-text'}, el('strong', {}, title), text ? el('small', {}, text) : null), el('span', {class:'arrow', 'aria-hidden':'true'}, '→'));
export const kv = (el, label, value) => el('div', {class:'kv'}, el('span', {class:'kv-label'}, label), el('span', {class:'kv-value'}, value));
export const qs = (query, patch) => {const q = new URLSearchParams(query); for (const [k, v] of Object.entries(patch)) {if (v === '' || v == null) q.delete(k); else q.set(k, v);} const s = q.toString(); return s ? '?' + s : '';};
export const segmented = (el, base, query, key, options) => el('div', {class:'segmented', role:'group'}, ...options.map(([v, label]) => el('a', {href:base + qs(query, {[key]:v}), class:'seg' + ((query[key] || options[0][0]) === v ? ' on' : ''), 'aria-current':(query[key] || options[0][0]) === v ? 'true' : false}, label)));
export const filterPanel = (el, label, segs) => el('div', {class:'filter-panel'}, el('div', {class:'filter-head'}, 'Currently viewing: ' + label), segs);
export const STATUS = {booked:'Scheduled', completed:'Completed', cancelled_by_patient:'Cancelled by you', cancelled_by_clinic:'Cancelled by the clinic', rescheduled:'Rescheduled', no_show:'No show',
  in_adjudication:'With your insurer', paid:'Processed', denied:'Denied', reprocessing:'Being reprocessed', waiting:'Waiting', offered:'Offer open', expired:'Expired', declined:'Declined', left:'Left', submitted:'Submitted', granted:'Granted'};
export const REASON = {no_referral_on_file:'No referral on file', duplicate_claim:'Duplicate claim', duplicate_service:'Duplicate service', not_covered:'Not covered', not_medically_necessary:'Not medically necessary',
  out_of_network_provider:'Out-of-network provider', timely_filing:'Filed late', provider_schedule_change:'The provider\u2019s schedule changed', clinic_closure:'The clinic is closed that day', resolved:'Resolved', no_reply:'No reply'};
// What happened to a charge or a visit, in the words a patient reads. A record keeps the event as a code (`claim_posted`); a page never prints the code.
export const ACTION = {claim_posted:'Billed to your insurance', adjudicated:'Insurance decision', resubmitted:'Sent back to your insurance', reprocessed:'Insurance decision after review', fee_posted:'Fee posted', fee_waived:'Fee waived',
  payment_applied:'Payment applied', refund_posted:'Refund posted', booked:'Scheduled', booked_from_waitlist:'Scheduled from the wait list', moved_by_clinic:'Moved by the clinic', moved_from_waitlist:'Moved to an earlier time from the wait list', rescheduled_by_patient:'Moved by you', rescheduled:'Moved', cancelled_by_patient:'Cancelled by you', cancelled_by_clinic:'Cancelled by the clinic',
  completed:'Completed', no_show:'Missed', reminder_sent:'Reminder sent'};
const words = code => {const t = String(code).replace(/_/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1);};
export const actionLabel = code => ACTION[code] || words(code);
export const reasonLabel = code => REASON[code] || words(code);
// Free text that a record or an event supplied (a reason, a note, a history line) may carry a code such as `provider_schedule_change`.
// The page prints the words: the known label, or the code with its underscores read as spaces.
export const plain = text => {const t = String(text || '').replace(/\b[a-z]+(?:_[a-z0-9]+)+\b/g, m => (REASON[m] || m.replace(/_/g, ' ')).replace(/^./, c => c.toLowerCase())); return t.charAt(0).toUpperCase() + t.slice(1);};

// The frame: top bar (logo, home, menu), page body, footer. The menu is a panel over the page, opened from the bar.
export function shell(ctx, body) {
  const {el} = ctx, a = ctx.account, frag = document.createDocumentFragment();
  const panel = el('div', {class:'menu-panel', hidden:true, id:'menu'},
    el('div', {class:'menu-top'}, el('label', {class:'menu-search'}, el('span', {class:'visually-hidden'}, 'Search the menu'), el('input', {type:'search', placeholder:'Search the menu', oninput:e => {const q = e.target.value.trim().toLowerCase(); for (const row of panel.querySelectorAll('.menu-row')) row.hidden = !!q && !row.textContent.toLowerCase().includes(q); for (const s of panel.querySelectorAll('.menu-section')) s.hidden = [...s.querySelectorAll('.menu-row')].every(r => r.hidden);}})),
      el('button', {type:'button', class:'link-btn', onclick:() => toggleMenu(false)}, 'Close')),
    el('h2', {}, 'Menu'),
    ...MENU.map(([section, rows]) => el('section', {class:'menu-section'}, el('h3', {}, section), ...rows.map(([label, href, ico]) => el('a', {class:'menu-row', href, onclick:() => toggleMenu(false)}, icon(el, ico, 22), label)))));
  const scrim = el('div', {class:'menu-scrim', hidden:true, onclick:() => toggleMenu(false)});
  const toggleMenu = open => {const show = open ?? panel.hidden; panel.hidden = !show; scrim.hidden = !show; document.body.classList.toggle('menu-open', show);};
  frag.append(
    el('header', {class:'top-bar'},
      el('a', {class:'brand', href:'/', 'aria-label':'Northlake Patient Portal home'}, el('img', {src:'/logo.png', alt:'Northlake Health', width:'132', height:'32'})),
      el('a', {class:'bar-btn home-btn', href:'/', 'aria-label':'Home'}, icon(el, 'home', 22)),
      el('button', {type:'button', class:'bar-btn menu-btn', 'aria-label':'Menu', 'aria-controls':'menu', onclick:() => toggleMenu()}, icon(el, 'menu', 22)),
      el('div', {class:'bar-right'},
        a ? el('a', {class:'account-chip', href:'/profile', 'aria-label':'Account, ' + a.patient.name}, initialAvatar(el, a.patient.name, 'chip-initial'), el('span', {class:'chev', 'aria-hidden':'true'}, '⌄')) : null,
        el('span', {class:'portal-mark'}, 'Northlake', el('small', {}, 'Patient Portal')))),
    scrim, panel,
    el('main', {id:'main', class:'main'}, body),
    el('footer', {class:'site-footer'},
      el('a', {href:'/health-summary'}, 'Health Summary'), el('a', {href:'/profile'}, 'Personal Information'), el('a', {href:'/messages/new'}, 'Contact Us'),
      el('span', {}, 'Northlake Patient Portal is a synthetic portal built for agent evaluation. Patients, clinics, charges and messages are fictional.')));
  return frag;
}
export function visitWhen(fmt, appt, tz) {return fmt.longDate(appt.start, tz) + ' · ' + fmt.time(appt.start, tz);}
