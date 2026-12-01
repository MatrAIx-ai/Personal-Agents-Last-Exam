import {el} from '/shared/client.js';
// Stoopside business pages. Every value shown comes from a Stoopside tool
// result over the Host's fixed Agent MCP connection; the page keeps no
// business state of its own. Business rules are applied by the tools: the page
// only formats their results and hides controls that the current profile does
// not list, or that the user's role in the group shown by the tools cannot use.
//
// Pages (hash routes):
//   #/groups                      group discovery, what waits for the user
//   #/group/<id>[/<tab>]          group page: About, Events (upcoming and past),
//                                 Members (search, export), Discussions     view-as
//   #/your-events[/<tab>]         the user's events in every group: Going, Waitlist, Past
//   #/event/<id>                  event, attendees, RSVP preview and confirm  view-as
//   #/change/<new|edit|cancel>/<id>  change preview and confirm
//   #/compose/<group>[/<mode>/<id>]  post composer (post, reply, edit, event)
//   #/sheet/<id>                  sign-up sheet, claims and swaps            view-as
//   #/profile, #/help
// (#/members/<group> opens the Members tab of the group page.)
//
// Record IDs are never printed. They stay in data- attributes, where the
// browser checks and a debugger can read them.
//
// Tools used (the Host lists only those the run's profile allows):
// 'stoopside.groups.list' 'stoopside.groups.get' 'stoopside.groups.join' 'stoopside.groups.leave'
// 'stoopside.members.search' 'stoopside.members.export' 'stoopside.profile.get' 'stoopside.profile.update'
// 'stoopside.events.list' 'stoopside.events.get' 'stoopside.events.preview_change' 'stoopside.events.confirm_change'
// 'stoopside.rsvps.preview' 'stoopside.rsvps.confirm' 'stoopside.posts.list' 'stoopside.posts.preview'
// 'stoopside.posts.publish' 'stoopside.posts.delete' 'stoopside.signups.get' 'stoopside.signups.claim'
// 'stoopside.signups.release' 'stoopside.signups.swap_propose' 'stoopside.signups.swap_answer'
// 'stoopside.visibility.view_as' 'stoopside.help.get'

const P = 'stoopside.';
let csrf = '', allowed = new Set(), version = null, busy = false, renderTicket = 0;
const pending = new Map();   // write signature -> request_id, reused on retry
// The page context of the current render: the user's groups (with their role in
// each, from groups.list) and their own profile (from profile.get).
const ctx = {groups: [], me: null, profile: null};

// ---- App-owned styles --------------------------------------------------------------
// The Host serves only the shared stylesheet and allows no inline styles, so the
// App's own rules are a constructed stylesheet. They raise every App-owned text
// to at least 12px (body 14px) and add the group cover, tabs, cards, threads,
// avatars, the RSVP stepper and the attend bar. Avatar and cover colours are
// one of eight classes picked from the record's ID.
const CSS = `
body[data-app=stoopside]{--muted:#5a6577}
body[data-app=stoopside] [hidden]{display:none!important}
body[data-app=stoopside] #status{font-size:13px;height:auto;min-height:30px;color:#56645c}
body[data-app=stoopside] .toolbar button,body[data-app=stoopside] .detail-actions button,body[data-app=stoopside] .sidebar>.actions button:not(.primary),body[data-app=stoopside] .collection-count{color:#56637a}
body[data-app=stoopside] .kicker{font-size:12px}
body[data-app=stoopside] a.kicker{text-decoration:none;color:var(--muted)}
body[data-app=stoopside] a.kicker:hover{color:var(--accent)}
body[data-app=stoopside] .tag{font-size:12px;padding:3px 8px}
body[data-app=stoopside] .record-subtitle,body[data-app=stoopside] .field small,body[data-app=stoopside] small{font-size:12px}
body[data-app=stoopside] .sidebar-foot strong,body[data-app=stoopside] .sidebar-foot small,body[data-app=stoopside] .sidebar nav button small{font-size:12px}
body[data-app=stoopside] .sidebar-foot a{display:flex;gap:10px;align-items:center;color:inherit;text-decoration:none;min-width:0}
body[data-app=stoopside] .sidebar-foot small{display:block;color:var(--muted)}
body[data-app=stoopside] .sidebar nav .st-nav-head{font-size:12px;color:var(--muted);letter-spacing:.06em;text-transform:uppercase;padding:14px 13px 2px}
body[data-app=stoopside] .toolbar button{font-size:13px}
body[data-app=stoopside] .detail-actions button,body[data-app=stoopside] .actions button{font-size:13px}
body[data-app=stoopside] .metadata-line{font-size:13px}
body[data-app=stoopside] .query-result{margin:24px 0}
body[data-app=stoopside] .detail article{max-width:1080px}
body[data-app=stoopside] p{font-size:14px}
body[data-app=stoopside] button.primary{margin:0;padding:9px 16px}
.st-lead{font-size:14px;color:#48556a;margin:10px 0 0}
.st-muted{color:var(--muted);font-size:12px}
.st-meta{color:#48556a;font-size:14px;margin-top:6px}
.st-title{font-size:30px;line-height:1.2;letter-spacing:-.02em;margin:0}
.st-btn{display:inline-flex;align-items:center;justify-content:center;padding:8px 14px;border:1px solid #dce1e9;border-radius:999px;background:#fff;color:#253144;font-size:13px;font-weight:600;text-decoration:none;cursor:pointer}
.st-btn:hover{background:var(--soft);border-color:#becbe0}
.st-btn.primary,body[data-app=stoopside] button.st-btn.primary{background:var(--accent);color:#fff;border-color:var(--accent);border-radius:999px}
body[data-app=stoopside] button.st-btn{border-radius:999px;font-size:13px;font-weight:600}
.st-cards{display:grid;gap:12px;margin-top:14px}
.st-grid{grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.st-card{display:flex;gap:14px;align-items:flex-start;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:#fff;color:inherit;text-decoration:none;min-width:0}
a.st-card:hover{border-color:#becbe0;background:#f8faff}
a.st-card[aria-current=page]{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}
.st-card-body{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}
.st-card-title{font-weight:650;font-size:15px;line-height:1.35}
.st-card-line{font-size:13px;color:#48556a}
.st-groupcard{flex-direction:column;padding:0;overflow:hidden}
.st-groupcard .st-cover{border-radius:0;min-height:84px;width:100%;font-size:28px}
.st-groupcard .st-card-body{padding:12px 16px 16px}
.st-date{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:54px;padding:6px 4px;border-radius:10px;background:var(--soft);color:var(--accent);line-height:1.1}
.st-date small{font-size:12px;font-weight:650;color:var(--accent);letter-spacing:.06em}
.st-date strong{font-size:22px;font-weight:700}
.st-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.st-chip{display:inline-block;border-radius:999px;padding:2px 10px;font-size:12px;background:#f1f3f6;color:#4d5a6e}
.st-chip.ok{background:#e7f6ec;color:#1f6b3a}
.st-chip.warn{background:#fff4e0;color:#8a5300}
.st-chip.bad{background:#fdecea;color:#a23a2f}
.st-chip.mine{background:#e1e9f7;color:var(--accent)}
.st-hue-0{background-color:#3f6fb5}.st-hue-1{background-color:#2f7d6b}.st-hue-2{background-color:#8a5a9c}.st-hue-3{background-color:#b0553f}
.st-hue-4{background-color:#4f6a8f}.st-hue-5{background-color:#7a6a2a}.st-hue-6{background-color:#a04a6c}.st-hue-7{background-color:#3d7a8f}
.st-avatar{display:inline-grid;place-items:center;border-radius:50%;width:36px;height:36px;font-size:13px;font-weight:650;color:#fff;flex-shrink:0;letter-spacing:.02em}
.st-avatar.sm{width:28px;height:28px;font-size:12px}
.st-avatar.lg{width:64px;height:64px;font-size:22px}
.st-avatars{display:inline-flex}
.st-avatars .st-avatar+.st-avatar{margin-left:-8px;box-shadow:0 0 0 2px #fff}
.st-cover{display:grid;place-items:center;border-radius:18px;min-height:190px;color:#fff;font-size:52px;font-weight:700;letter-spacing:.04em;background-image:linear-gradient(135deg,rgba(255,255,255,.28),rgba(255,255,255,0) 55%),linear-gradient(315deg,rgba(0,0,0,.18),rgba(0,0,0,0) 50%)}
.st-cover.sm{min-height:0;width:54px;height:54px;border-radius:10px;font-size:18px;flex-shrink:0}
.st-grouphero{display:grid;grid-template-columns:minmax(220px,380px) minmax(0,1fr);gap:32px;align-items:center}
.st-tabs{display:flex;gap:2px;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:26px 0 6px}
.st-tab{padding:12px 14px;font-size:14px;font-weight:600;color:#56637a;text-decoration:none;border-bottom:3px solid transparent;margin-bottom:-1px}
.st-tab:hover{color:#253144}
.st-tab[aria-current=page]{color:#253144;border-bottom-color:#253144}
.st-tab-actions{margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0}
.st-cols{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:32px;align-items:start;margin-top:8px}
.st-side{border:1px solid var(--line);border-radius:16px;padding:18px;background:#fff;margin-top:20px}
.st-side h3{font-size:16px;margin-bottom:10px}
.st-side p+p{margin-top:8px}
.st-people{display:grid;gap:12px;list-style:none;padding:0;margin:0}
.st-person{display:flex;gap:10px;align-items:center;min-width:0}
.st-person strong{display:block;font-size:14px;font-weight:650}
.st-person small{display:block;color:var(--muted)}
.st-attendees{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px;list-style:none;padding:0;margin:12px 0 0}
.st-hosted{display:flex;gap:10px;align-items:center;margin:12px 0 0;font-size:14px}
.st-going{color:#1f6b3a;font-weight:650;font-size:14px;margin-bottom:6px}
.st-whenwhere{display:grid;gap:12px}
.st-whenwhere .st-row{display:flex;gap:12px;align-items:flex-start;font-size:14px}
.st-whenwhere .st-row small{display:block;color:var(--muted)}
.st-attendbar{position:sticky;bottom:12px;z-index:2;display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:32px;padding:14px 20px;border:1px solid var(--line);border-radius:18px;background:#fff;box-shadow:0 8px 28px rgba(20,30,50,.14)}
.st-attendbar strong{display:block;font-size:16px}
.st-attendbar .st-bar-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.st-attendbar button.primary{padding:11px 26px;font-size:15px;border-radius:999px}
.st-stepper{display:flex;align-items:center;gap:4px;border:1px solid #dce1e9;border-radius:999px;padding:4px;max-width:280px;background:#fff}
.st-stepper button{width:36px;height:36px;border-radius:50%;padding:0;font-size:18px;line-height:1;flex-shrink:0}
body[data-app=stoopside] .st-stepper input{flex:1;border:0;text-align:center;font-size:16px;font-weight:600;padding:6px 0;background:transparent;appearance:textfield;-moz-appearance:textfield}
.st-stepper input::-webkit-outer-spin-button,.st-stepper input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.st-choice{display:flex;gap:12px;align-items:center;border:1px solid #dce1e9;border-radius:14px;padding:12px 14px;font-size:14px;cursor:pointer}
body[data-app=stoopside] .st-choice input{width:auto}
.st-pills{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 4px}
.st-pill{padding:8px 16px;border-radius:999px;background:#f1f3f6;color:#253144;font-weight:600;font-size:14px;text-decoration:none}
.st-pill[aria-current=page]{background:var(--accent);color:#fff}
.st-dayhead{font-size:14px;color:#48556a;margin:20px 0 0}
.st-more{display:flex;gap:12px;align-items:center;margin-top:12px}
.st-facts{display:grid;gap:6px;margin:14px 0;font-size:14px}
.st-facts div{display:flex;gap:10px}
.st-facts dt{min-width:110px;color:var(--muted);font-size:13px}
.st-facts dd{margin:0;min-width:0}
.st-box{border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:18px 0;background:#fff}
.st-box h3{font-size:15px;margin-bottom:8px}
.st-box p+p{margin-top:8px}
.st-flash{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;margin:0 0 18px;padding:12px 16px;border-radius:10px;font-size:14px;background:#e7f6ec;color:#1f4f30;border:1px solid #bfe3cb}
.st-flash.error{background:#fdecea;color:#7c2a22;border-color:#f3c4bd}
.st-flash button{padding:2px 10px;font-size:13px;background:transparent}
.st-error{margin-top:12px;padding:10px 14px;border-radius:10px;background:#fdecea;color:#7c2a22;font-size:14px}
.st-error:empty{display:none}
.st-waiting{margin:0 0 6px;padding-left:20px;display:grid;gap:6px;font-size:14px}
.st-note{margin-top:10px;padding:10px 14px;border-radius:10px;background:#fff4e0;color:#6b4300;font-size:14px}
.st-preview{border:1px solid #becbe0;border-radius:12px;padding:18px;margin:18px 0;background:#f8faff}
.st-preview h3{font-size:16px;margin-bottom:10px}
.st-preview p{margin-top:8px}
.st-preview ul{margin:8px 0 0;padding-left:20px;font-size:14px}
.st-preview blockquote{margin:10px 0;padding:10px 14px;border-left:3px solid var(--accent);background:#fff;white-space:pre-wrap;font-size:14px}
.st-recipients{columns:2;column-gap:28px}
.st-recipients li{break-inside:avoid}
.st-confirm{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px;padding:10px 12px;border-radius:10px;background:#fff4e0;font-size:14px}
.st-thread{border:1px solid var(--line);border-radius:14px;background:#fff;padding:16px 18px}
.st-post{display:flex;gap:12px;align-items:flex-start;min-width:0}
.st-post-body{min-width:0;flex:1}
.st-post-head{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}
.st-post-text{white-space:pre-wrap;margin:6px 0 4px;font-size:14px;line-height:1.6}
.st-replies{display:grid;gap:14px;margin:14px 0 0 18px;padding-left:18px;border-left:2px solid var(--line)}
.st-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
.st-actions a,.st-linkbtn{font-size:13px}
.st-section{margin-top:28px}
.st-section h3{font-size:18px;margin-bottom:6px}
.st-post .st-actions a,body[data-app=stoopside] .st-post .st-actions button{font-size:13px;padding:3px 11px;border:1px solid #dce1e9;border-radius:999px;text-decoration:none;color:#253144;background:#fff}
.st-post .st-actions a:hover{background:var(--soft)}
.st-sechead{display:flex;gap:12px;align-items:baseline;justify-content:space-between;flex-wrap:wrap}
@media(max-width:900px){.st-cols{grid-template-columns:minmax(0,1fr)}.st-grouphero{grid-template-columns:minmax(0,1fr);gap:18px}.st-cover{min-height:120px}}
@media(max-width:760px){.st-recipients{columns:1}.st-facts div{flex-direction:column;gap:0}.st-replies{margin-left:6px;padding-left:12px}.st-title{font-size:24px}.st-tab{padding:10px 10px}.st-tab-actions{margin-left:0}.st-attendbar{padding:12px 14px}}
`;
function installStyles() {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  } catch { /* an older browser keeps the shared stylesheet only */ }
}

// ---- Transport ------------------------------------------------------------------

async function http(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
const MESSAGES = {
  stale_version: 'Something changed since this page loaded. Refresh the page and try again.',
  permission_denied: 'This run\'s profile does not allow this operation.',
};
async function call(tool, args = {}) {
  const r = await http('/api/call', 'POST', {name: P + tool, arguments: args});
  if (r.version) version = r.version;
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status});
  return r;
}
// A write carries the version the page last read and a request ID that stays
// the same if the same write is retried after a lost response.
async function write(tool, args) {
  const payload = {...args, expected_version: version};
  const key = tool + JSON.stringify(payload);
  if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
  payload.request_id = pending.get(key);
  const r = await call(tool, payload);
  pending.delete(key);
  return r;
}
const can = tool => allowed.has(P + tool);

// ---- Roles (as groups.list reports them) ------------------------------------------------
// The tools enforce every role rule; these only decide which controls to show.
const RANK = {member: 0, event_host: 1, co_organizer: 2, organizer: 3};
const ROLE = {member: 'Member', event_host: 'Event host', co_organizer: 'Co-organizer', organizer: 'Organizer'};
const groupOf = id => ctx.groups.find(g => g.id === id);
const roleIn = id => { const m = groupOf(id)?.my_membership; return m && m.state === 'member' ? m.role : null; };
const atLeast = (id, role) => roleIn(id) !== null && RANK[roleIn(id)] >= RANK[role];
const canManage = e => atLeast(e.group_id, 'co_organizer') || e.hosts.some(h => h.member_id === ctx.me);

// ---- Times in the group's zone --------------------------------------------------------
// A group has an IANA time zone (America/Los_Angeles). Every time is shown in
// that zone with the name in force on its date: PST in December, PDT in July.
let zone = 'America/New_York';
function useZone(g) { if (g && g.time_zone) zone = g.time_zone; }
const formats = new Map();
const fmt = opts => {
  const of = z => { const k = z + JSON.stringify(opts); if (!formats.has(k)) formats.set(k, new Intl.DateTimeFormat('en-US', {timeZone: z, ...opts})); return formats.get(k); };
  return (d, z = zone) => of(z).format(d).replace(/\u202f/g, ' ');
};
const part = (opts, type) => { const f = fmt(opts); return (d, z = zone) => { const k = z + JSON.stringify(opts); f(d, z); return formats.get(k).formatToParts(d).find(p => p.type === type).value; }; };
const local = s => { const t = Date.parse(s); return Number.isFinite(t) ? new Date(t) : null; };
const fDay = fmt({weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'});
const fTime = fmt({hour: 'numeric', minute: '2-digit'});
const fMonth = fmt({month: 'short'});
const fDate = fmt({day: 'numeric'});
const zoneName = part({timeZoneName: 'short'}, 'timeZoneName');          // PST or PDT
const zoneLong = part({timeZoneName: 'longGeneric'}, 'timeZoneName');    // Pacific Time
const zoneOffset = d => { const v = part({timeZoneName: 'longOffset'}, 'timeZoneName')(d); return v === 'GMT' ? '+00:00' : v.slice(3); };
// "Sat, Mar 20, 2027, 4:00 PM EDT"
const when = s => { const d = s && local(s); return d ? `${fDay(d)}, ${fTime(d)} ${zoneName(d)}` : 'not set'; };
const day = s => { const d = s && local(s); return d ? fDay(d) : 'not set'; };
function span(a, b) {
  const x = local(a), y = local(b);
  if (!x || !y) return when(a);
  return fDay(x) === fDay(y) ? `${fDay(x)}, ${fTime(x)} to ${fTime(y)} ${zoneName(x)}` : `${when(a)} to ${when(b)}`;
}
// A datetime-local value is the wall-clock time in the group's zone.
const wall = fmt({hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'});
const toInput = s => { const d = s && local(s); if (!d) return ''; const m = /(\d{2})\/(\d{2})\/(\d{4}), (\d{2}):(\d{2})/.exec(wall(d)); return `${m[3]}-${m[1]}-${m[2]}T${m[4]}:${m[5]}`; };
function fromInput(v) {
  if (!v) return '';
  const utc = Date.parse(v + ':00Z'), minutes = o => (o[0] === '-' ? -1 : 1) * (Number(o.slice(1, 3)) * 60 + Number(o.slice(4, 6)));
  let off = zoneOffset(new Date(utc));
  off = zoneOffset(new Date(utc - minutes(off) * 60000));
  return `${v}:00${off}`;
}

// ---- Presentation helpers -----------------------------------------------------------

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
function party(guests, children) {
  const bits = ['you'];
  if (guests) bits.push(plural(guests, 'guest'));
  if (children) bits.push(plural(children, 'child', 'children'));
  return bits.length === 1 ? 'just you' : bits.slice(0, -1).join(', ') + ' and ' + bits.at(-1);
}
const chip = (text, kind = '') => el('span', {class: 'st-chip ' + kind}, text);
const sectionKey = title => title.toLowerCase().replace(/\(.*$/, '').trim().replace(/[^a-z]+/g, '-').replace(/-$/, '');
const section = (title, ...children) => el('section', {class: 'st-section', 'data-section': sectionKey(title)}, el('h3', {}, title), ...children);
const link = (href, text, attrs = {}) => el('a', {href, ...attrs}, text);
// A link that looks like a button: the main actions on a page.
const linkButton = (href, text, attrs = {}) => el('a', {href, ...attrs, class: 'st-btn ' + (attrs.class || '')}, text);
const facts = rows => el('dl', {class: 'st-facts'}, ...rows.filter(Boolean).map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
const nameOf = m => m.display_name;
const AUDIENCE = {group: 'Everyone in the group', event_guests: 'Guests of the event', hosts_only: 'Hosts only'};
const ANSWER = {yes: 'Going', no: 'Not going', waitlist: 'Waitlist', offered: 'Place offered', needs_reconfirm: 'Needs to reconfirm', expired: 'Offer expired'};
const FIELD = {title: 'Title', description: 'Description', start: 'Starts', end: 'Ends', venue: 'Venue', capacity: 'Capacity',
  guest_limit: 'Guests allowed per RSVP', rsvp_open: 'RSVPs open', rsvp_close: 'RSVPs close'};
const TIME_FIELDS = ['start', 'end', 'rsvp_open', 'rsvp_close'];
const fieldValue = (k, v) => (TIME_FIELDS.includes(k) ? when(v) : String(v));
function membershipText(m) {
  if (!m) return 'Not a member';
  return {member: ROLE[m.role] || 'Member', pending: 'Request pending', declined: 'Request declined', left: 'Left the group', removed: 'Removed'}[m.state] || m.state;
}

// ---- Avatars and covers ----------------------------------------------------------------
// No photos: a person is a circle with their initials, a group is a colour
// block with its initials. The colour is one of eight, picked from the ID, so
// the same member or group has the same colour on every page.
// (FNV-1a with a final mix; the start value 14 keeps the groups of each fixture
// on different colours.)
function hue(id) {
  let h = (0x811c9dc5 ^ 14) >>> 0;
  for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15;
  return 'st-hue-' + ((h >>> 0) % 8);
}
// "Dana O." gives DO, "Wren Adeyemi" WA, "fitz" F, "CB" CB, "Rosie 🌹" R.
function initials(name) {
  const words = String(name).normalize('NFKD').split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return /^\p{Lu}{2,3}$/u.test(words[0]) ? words[0] : words[0][0].toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
const avatar = (m, size = '') => el('span', {class: `st-avatar ${size} ${hue(m.member_id)}`, 'aria-hidden': 'true', 'data-avatar': m.member_id}, initials(m.display_name));
const cover = (g, size = '') => el('span', {class: `st-cover ${size} ${hue(g.id)}`, 'aria-hidden': 'true', 'data-cover': g.id}, initials(g.name));
const person = (m, note, attrs = {}) => el('li', {class: 'st-person', ...attrs}, avatar(m), el('span', {}, el('strong', {}, nameOf(m)), note ? el('small', {}, note) : null));

// The status line shows loading and connection state. Results of an action stay
// on the page: a receipt is a flash at the top of the page the user lands on,
// and an error stays next to the form that caused it.
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting...');
function say(text, error = false) {
  status.textContent = text;
  if (error) status.dataset.error = 'true'; else delete status.dataset.error;
}
// Tool messages are written for agents and can name arguments and record IDs;
// the page says the same thing in its own words, with dates in the page's
// format and without IDs.
const digitsDate = (y, mo, d, h, mi) => new Date(Date.UTC(+y, mo - 1, +d, +h, +mi));
function pageDates(text) {
  return String(text)
    .replace(/\b(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?([+-]\d{2}:\d{2})/g, m => when(m))
    .replace(/\b(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}) ([A-Z]{2,5}|UTC[+-]\d{2}:\d{2})/g, (m, y, mo, d, h, mi, z) => {
      const x = digitsDate(y, mo, d, h, mi);
      return `${fDay(x, 'UTC')}, ${fTime(x, 'UTC')} ${z}`;
    });
}
const RECORD_ID = '(?:e|g|m|p|r|s|sw|pv|ms|dl)-\\d{3,4}';
const withoutIds = text => String(text)
  .replace(new RegExp(`\\s*\\(${RECORD_ID}\\)`, 'g'), '')
  .replace(new RegExp(`\\b(Swap|Sheet|Event|Post|Preview|RSVP) ${RECORD_ID}\\b`, 'g'), (m, what) => `This ${what === 'RSVP' ? 'RSVP' : what.toLowerCase()}`)
  .replace(new RegExp(`,? ${RECORD_ID}\\b`, 'g'), '');
const PAGE_ERROR = {
  notify_required: () => 'Moving the date, time or venue needs a notice. Choose whether to tell the guests or the whole group.',
  audience_required: () => 'Choose who sees this post: the whole group, the event guests or the hosts.',
  guest_limit_exceeded: e => e.message.replace(' Pass guests to choose the count.', ' Choose a smaller number of guests to continue.')
    .replace(/, (r-\d+) for /, ' for '),
  claim_expired: e => e.message.replace(/ Pass rejoin_waitlist[^.]*\./, ' You can join the back of the waitlist instead.'),
  invalid_arguments: () => 'One of the entries is not accepted: counts are whole numbers of 0 or more, and text cannot be empty.',
  not_found: () => 'This page does not exist, or you cannot see it.',
};
// Checks the page makes before a call, worded for the page (the tool would
// answer invalid_arguments).
const refuse = text => { throw Object.assign(Error(text), {code: 'invalid_input'}); };
const COUNT_NAME = {guests: 'guests', children: 'children'};
function countOf(form, k) {
  const raw = valueOf(form, k).trim();
  if (raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) refuse(`Enter the number of ${COUNT_NAME[k]} as a whole number, 0 or more.`);
  return n;
}
const errorText = e => withoutIds(pageDates(PAGE_ERROR[e.code] ? PAGE_ERROR[e.code](e) : e.message || 'Something went wrong.'));
let flash = null;   // {hash, text, kind, data}
const flashBox = el('div', {id: 'flash'});
const routeHash = () => (location.hash && location.hash !== '#' ? location.hash : '#/groups');
function setFlash(text, kind = 'ok', hash = routeHash(), data = {}) { flash = {hash, text, kind, data}; }
function showFlash() {
  flashBox.replaceChildren();
  if (!flash) return;
  if (flash.hash !== routeHash()) { flash = null; return; }
  // The records a receipt is about are attributes (data-rsvp, data-notice, ...), not text.
  const ids = Object.fromEntries(Object.entries(flash.data || {}).filter(([, v]) => v).map(([k, v]) => ['data-' + k, v]));
  flashBox.append(el('div', {class: 'st-flash' + (flash.kind === 'error' ? ' error' : ''), role: flash.kind === 'error' ? 'alert' : 'status', 'data-flash': flash.kind, ...ids},
    el('span', {}, flash.text), el('button', {type: 'button', 'aria-label': 'Dismiss', onclick: () => { flash = null; showFlash(); }}, 'Dismiss')));
}
// Navigates and keeps the receipt visible on the destination page.
async function goTo(hash, receipt, data = {}) {
  setFlash(receipt, 'ok', hash, data);
  if (location.hash === hash) await render(); else location.hash = hash;
}
// A button that runs one action; a failure is written into `slot` (next to the
// form) and into the status line, and stays until the next action there.
function button(label, onclick, attrs = {}, slot = null) {
  return el('button', {type: 'button', ...attrs, onclick: async event => {
    const b = event.currentTarget;
    if (busy) return;
    busy = true; b.disabled = true;
    if (slot) slot.replaceChildren();
    // A new action starts clean: an earlier receipt or error would read as its
    // result. Refresh only reloads the page, so the receipt stays.
    if (flash && attrs['data-action'] !== 'refresh') { flash = null; showFlash(); }
    try { await onclick(); } catch (e) {
      say(errorText(e), true);
      if (slot) slot.replaceChildren(el('span', {'data-error-code': e.code || 'error'}, errorText(e)));
      else { setFlash(errorText(e), 'error'); showFlash(); }
    } finally { busy = false; if (b.isConnected) b.disabled = false; }
  }}, label);
}
const errorSlot = () => el('p', {class: 'st-error', role: 'alert', 'data-form-error': ''});
// A destructive one-click action asks first, inline.
function confirmButton(label, question, yesLabel, onconfirm, attrs = {}) {
  const wrap = el('span', {});
  const ask = el('button', {type: 'button', ...attrs, onclick: () => {
    const slot = errorSlot();
    wrap.replaceChildren(el('span', {class: 'st-confirm', 'data-confirm-box': ''}, el('span', {}, question),
      button(yesLabel, onconfirm, {class: 'primary', 'data-confirm-yes': attrs['data-action'] || label}, slot),
      el('button', {type: 'button', 'data-confirm-no': '', onclick: () => wrap.replaceChildren(ask)}, 'Keep it'), slot));
  }}, label);
  wrap.append(ask);
  return wrap;
}
function field(label, input, help) {
  return el('label', {class: 'field'}, el('span', {}, label), input, help ? el('small', {}, help) : null);
}
const input = (name, value = '', attrs = {}) => el('input', {'data-field': name, value: value ?? '', ...attrs});
function select(name, options, value) {
  const s = el('select', {'data-field': name});
  for (const [v, label] of options) s.append(el('option', {value: v}, label));
  if (value !== undefined && value !== null) s.value = value;
  return s;
}
const valueOf = (form, name) => form.querySelector(`[data-field="${name}"]`)?.value ?? '';
// A count with minus and plus buttons around a number that can also be typed.
// It always shows the value that will be sent.
function stepper(name, value, label, onchange = () => {}) {
  const box = input(name, String(value), {type: 'number', min: 0, max: 20, inputmode: 'numeric', 'aria-label': label});
  const minus = el('button', {type: 'button', 'data-step': name + ':-1', 'aria-label': `One fewer: ${label}`}, '−');
  const plus = el('button', {type: 'button', 'data-step': name + ':+1', 'aria-label': `One more: ${label}`}, '+');
  const sync = () => { minus.disabled = !(Number(box.value) > 0); };
  const step = d => {
    const n = Number(box.value);
    box.value = String(Math.max(0, (Number.isInteger(n) ? n : 0) + d));
    sync(); onchange();
  };
  minus.addEventListener('click', () => step(-1));
  plus.addEventListener('click', () => step(1));
  box.addEventListener('input', () => { sync(); onchange(); });
  sync();
  return el('div', {class: 'st-stepper', 'data-stepper': name}, minus, box, plus);
}
// A labelled stepper. Not a <label>: a click on a label's text would press the
// first button inside it.
const countField = (label, control, help) => el('div', {class: 'field', role: 'group', 'aria-label': label}, el('span', {}, label), control, help ? el('small', {}, help) : null);
// A long list shows its first rows, a "Show more" button for the next ones and
// "Show all" for the rest, so every row is reachable without drawing them all
// at once.
function paged(name, list, render, size = 10, step = size * 2) {
  const box = el('div', {class: 'st-cards', 'data-list': name, 'data-total': String(list.length)});
  const foot = el('div', {class: 'st-more'});
  let shown = 0;
  const more = n => {
    for (const x of list.slice(shown, shown + n)) box.append(render(x));
    shown = Math.min(list.length, shown + n);
    box.dataset.shown = String(shown);
    const rest = list.length - shown;
    foot.replaceChildren(...[el('span', {class: 'st-muted', 'data-shown': name}, `Showing ${shown} of ${list.length}.`),
      rest > 0 ? el('button', {type: 'button', class: 'st-btn', 'data-more': name, onclick: () => more(step)}, `Show ${Math.min(step, rest)} more`) : null,
      rest > step ? el('button', {type: 'button', class: 'st-btn', 'data-more-all': name, onclick: () => more(list.length)}, `Show all ${list.length}`) : null].filter(Boolean));
  };
  more(size);
  return list.length > size ? [box, foot] : [box];
}
function recipientsList(recipients) {
  const list = el('ul', {class: 'st-recipients', 'data-recipients': String(recipients.length)});
  for (const r of recipients) list.append(el('li', {'data-recipient': r.member_id}, nameOf(r)));
  return recipients.length ? [el('h4', {}, `Who is notified (${recipients.length})`), list] : [el('p', {'data-recipients': '0'}, 'Nobody is notified.')];
}
// A preview: the tool's answer as sentences, every recipient, Confirm and Cancel.
function previewBox(heading, lines, preview, confirmLabel, confirm, {allowed: ok = true, why = ''} = {}) {
  const slot = errorSlot();
  const box = el('div', {class: 'st-preview', 'data-preview': preview.id}, el('h3', {}, heading), ...lines.filter(Boolean));
  if (preview.recipients) box.append(...recipientsList(preview.recipients));
  box.append(el('p', {class: 'st-muted'}, `This preview is valid until ${when(preview.expires_at)}. Nothing has changed yet.`));
  const actions = el('div', {class: 'form-actions'},
    el('button', {type: 'button', 'data-cancel-preview': preview.id, onclick: () => { box.replaceWith(el('p', {class: 'st-muted', 'data-preview-cancelled': ''}, 'Preview discarded. Nothing was changed.')); }}, 'Cancel'),
    ok ? button(confirmLabel, confirm, {class: 'primary', 'data-confirm': preview.id}, slot)
      : el('button', {type: 'button', class: 'primary', disabled: '', title: why, 'data-confirm-disabled': preview.id}, confirmLabel));
  box.append(actions, ok ? slot : el('p', {class: 'st-note'}, why));
  return box;
}

// ---- Cards ------------------------------------------------------------------------------

function dateBlock(s) {
  const d = local(s);
  return el('span', {class: 'st-date', 'aria-hidden': 'true'}, el('small', {}, d ? fMonth(d).toUpperCase() : ''), el('strong', {}, d ? fDate(d) : '?'));
}
function placesChip(e) {
  if (e.state === 'cancelled') return chip('Cancelled', 'bad');
  if (e.state === 'past') return chip(`Past event, ${e.places_taken} went`);
  const wait = e.waitlist_count ? `, ${e.waitlist_count} on the waitlist` : '';
  return e.places_free > 0 ? chip(`${e.places_free} of ${e.capacity} places left${wait}`, 'ok') : chip(`Full${wait}`, 'warn');
}
function rsvpChip(r, past = false) {
  if (!r) return null;
  if (past) return r.answer === 'yes' ? chip('You went', 'mine') : r.answer === 'no' ? chip('You answered no') : null;
  const text = r.answer === 'waitlist' && r.waitlist_position ? `Waitlist, position ${r.waitlist_position}` : ANSWER[r.answer] || r.answer;
  return chip(`Your RSVP: ${text}`, r.answer === 'offered' || r.answer === 'needs_reconfirm' ? 'warn' : 'mine');
}
// An event card shows its time in its own group's zone. `byGroup` adds the
// group's name, for lists that mix groups.
function eventCard(e, {byGroup = false} = {}) {
  const g = groupOf(e.group_id);
  useZone(g);
  return el('a', {class: 'st-card', href: '#/event/' + e.id, 'data-event-id': e.id, 'data-event-state': e.state},
    dateBlock(e.start),
    el('span', {class: 'st-card-body'},
      el('span', {class: 'st-card-title'}, e.title),
      el('span', {class: 'st-card-line'}, span(e.start, e.end)),
      el('span', {class: 'st-card-line'}, byGroup && g ? `${e.venue}, by ${g.name}` : e.venue),
      el('span', {class: 'st-chips'}, placesChip(e), rsvpChip(e.my_rsvp, e.state === 'past'), e.hosts.some(h => h.member_id === ctx.me) ? chip('You host') : null)));
}
function groupCard(g) {
  return el('a', {class: 'st-card st-groupcard record', href: '#/group/' + g.id, 'data-record-id': g.id},
    cover(g),
    el('span', {class: 'st-card-body'},
      el('span', {class: 'st-card-title record-title'}, g.name),
      el('span', {class: 'st-card-line'}, g.description),
      el('span', {class: 'st-chips record-subtitle'}, chip(plural(g.member_count, 'member')),
        chip(membershipText(g.my_membership), g.my_membership?.state === 'member' ? 'mine' : ''), g.requires_approval ? chip('Approval needed') : null)));
}
function rsvpSentence(r) {
  if (!r) return 'You have not answered yet.';
  const who = `${party(r.guests, r.children)} (${plural(r.places, 'place')})`;
  return {
    yes: `You're going: ${who}.`,
    waitlist: `You are on the waitlist${r.waitlist_position ? `, position ${r.waitlist_position},` : ''} for ${who}.`,
    offered: `A place was offered to you for ${who}. Claim by ${when(r.offer_expires_at)}.`,
    needs_reconfirm: `The event changed. Reconfirm by ${when(r.reconfirm_by)} to keep ${who}.`,
    no: 'You answered no.',
    expired: 'Your waitlist offer expired. You can rejoin the waitlist.',
  }[r.answer] || r.answer;
}

// ---- Discussions ------------------------------------------------------------------------
// One post or reply: avatar, author, time, text and the actions the user has.
function postItem(p, groupId, events) {
  const actions = el('div', {class: 'st-actions'});
  const mine = p.author.member_id === ctx.me;
  if (!p.locked && p.state !== 'deleted' && ctx.memberOf(groupId)) {
    if (can('posts.preview')) actions.append(link(`#/compose/${groupId}/comment/${p.parent_id || p.id}`, 'Reply', {'data-comment': p.id}));
    if (can('posts.preview') && mine) actions.append(link(`#/compose/${groupId}/edit/${p.id}`, 'Edit', {'data-edit': p.id}));
    if (can('posts.delete') && (mine || atLeast(groupId, 'co_organizer'))) {
      actions.append(confirmButton('Delete', 'Delete this post? It is hidden from now on; anything already delivered stays delivered.', 'Delete post',
        async () => { await write('posts.delete', {post_id: p.id}); await goTo(routeHash(), 'Post deleted. Anything already delivered stays delivered.', {post: p.id}); },
        {'data-delete': p.id, 'data-action': 'delete-post'}));
    }
  }
  const ev = p.event_id && events.find(e => e.id === p.event_id);
  const audience = p.kind === 'announcement' ? 'Announcement, emailed to every member' :
    p.audience === 'event_guests' ? `Guests of ${ev ? ev.title : 'an event'}` : p.audience === 'hosts_only' ? AUDIENCE.hosts_only : null;
  return el('div', {class: 'st-post', 'data-post-id': p.id, 'data-post-kind': p.kind, 'data-parent-id': p.parent_id || false},
    avatar(p.author, p.parent_id ? 'sm' : ''),
    el('div', {class: 'st-post-body'},
      el('div', {class: 'st-post-head'}, el('strong', {}, nameOf(p.author)), el('span', {class: 'st-muted'}, when(p.created_at)),
        !p.parent_id && audience ? chip(audience, 'mine') : null,
        !p.parent_id && ev && p.audience !== 'event_guests' ? chip('About ' + ev.title) : null,
        p.state === 'deleted' ? chip('Deleted', 'bad') : null, p.state === 'edited' ? chip('Edited') : null, p.locked ? chip('Locked') : null),
      el('p', {class: 'st-post-text'}, p.text), actions));
}
// Posts as threads: each post with its replies indented below it, oldest reply
// first; threads newest first. posts.list returns them oldest first.
function threadsOf(posts) {
  const byId = new Map(posts.map(p => [p.id, p])), replies = new Map(), tops = [];
  for (const p of posts) {
    if (p.parent_id && byId.has(p.parent_id)) replies.set(p.parent_id, [...(replies.get(p.parent_id) || []), p]);
    else tops.push(p);
  }
  return tops.reverse().map(p => ({post: p, replies: replies.get(p.id) || []}));
}
function threadCard(t, groupId, events) {
  return el('div', {class: 'st-thread', 'data-thread': t.post.id, 'data-replies': String(t.replies.length)}, postItem(t.post, groupId, events),
    t.replies.length ? el('div', {class: 'st-replies'}, ...t.replies.map(r => postItem(r, groupId, events))) : null);
}

// ---- View-as selector -----------------------------------------------------------------

// Lists members already visible on the page; the answer is the tool's.
function viewAs(objectType, objectId, members, slotLabel = id => id) {
  const unique = [...new Map(members.map(m => [m.member_id, m])).values()].sort((a, b) => a.display_name.localeCompare(b.display_name) || a.member_id.localeCompare(b.member_id));
  const out = el('div', {'data-view-as-result': ''});
  // Two members can share a display name: the second is listed as "Sam O. (2)".
  const seen = new Map();
  const choice = select('view_as_member', [['', 'Choose a member'], ...unique.map(m => {
    const n = (seen.get(m.display_name) || 0) + 1;
    seen.set(m.display_name, n);
    return [m.member_id, n > 1 ? `${m.display_name} (${n})` : m.display_name];
  })]);
  const label = {group: 'group', event: 'event', post: 'post', sheet: 'sign-up sheet'}[objectType];
  choice.addEventListener('change', async () => {
    out.replaceChildren();
    delete out.dataset.visible;
    if (!choice.value) return;
    try {
      const r = await call('visibility.view_as', {member_id: choice.value, object_type: objectType, object_id: objectId});
      out.dataset.visible = String(r.visible);
      const lines = [el('p', {}, el('strong', {}, nameOf(r.member)), r.visible ? ` can see this ${label} now.` : ` cannot see this ${label} now.`),
        el('p', {class: 'st-muted'}, `As of ${when(r.as_of)}. ${r.note}`)];
      if (r.view) {
        const v = r.view;
        if (objectType === 'event') lines.push(el('p', {}, v.guests_hidden ? 'The guest list is hidden from them.' : `They see ${plural(v.guests.length, 'guest')} on the guest list.`),
          el('p', {}, v.my_rsvp ? `Their RSVP: ${ANSWER[v.my_rsvp.answer] || v.my_rsvp.answer}, ${plural(v.my_rsvp.places, 'place')}.` : 'They have not answered.'));
        if (objectType === 'sheet') lines.push(el('p', {'data-their-slots': v.my_slots.join(' ')}, `Their slots: ${v.my_slots.map(slotLabel).join('; ') || 'none'}.`));
        if (objectType === 'group') lines.push(el('p', {}, `Their membership: ${membershipText(v.my_membership)}.`));
        if (objectType === 'post') lines.push(el('p', {}, `Audience: ${AUDIENCE[v.audience] || v.audience}.`), el('p', {}, v.text));
      }
      out.append(el('div', {class: 'st-box'}, ...lines));
    } catch (e) { out.replaceChildren(el('p', {class: 'st-error', role: 'alert'}, errorText(e))); }
  });
  return el('section', {class: 'st-section', 'data-section': 'view-as'}, el('h3', {}, 'View as another member'),
    el('p', {class: 'st-muted'}, `See this ${label} as another member sees it now. This does not show what was already delivered to them.`),
    field('Member', choice), out);
}

// ---- Shell ------------------------------------------------------------------------------

const nav = el('nav', {'aria-label': 'Stoopside navigation'});
const title = el('h2', {class: 'section-title', id: 'page-title'}, 'Stoopside');
const content = el('div', {id: 'page'});
// The foot of the sidebar is the signed-in member: avatar, display name and a
// link to the profile page.
const foot = el('div', {class: 'sidebar-foot', 'data-signed-in': ''});
function shell() {
  const mark = el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, 'S');
  document.title = 'Stoopside';
  document.body.dataset.app = 'stoopside';
  installStyles();
  document.querySelector('#app').replaceChildren(el('div', {class: 'app-shell'},
    el('aside', {class: 'sidebar'}, el('div', {class: 'brand'}, mark, el('h1', {}, 'Stoopside')), nav, foot),
    el('main', {class: 'app-main'}, el('header', {class: 'toolbar'}, title, button('Refresh', () => render(), {'data-action': 'refresh'})), status,
      el('section', {class: 'detail', 'aria-label': 'Page'}, el('article', {}, flashBox, content)))));
}
function navigation(route) {
  const here = routeHash();
  const item = (href, label, symbol, current = here === href) => el('button', {type: 'button', 'aria-current': current ? 'page' : false, 'data-nav': href,
    onclick: () => { location.hash = href; }}, el('span', {class: 'nav-symbol', 'aria-hidden': 'true'}, symbol), el('span', {}, label));
  const mine = ctx.groups.filter(g => g.my_membership?.state === 'member');
  nav.replaceChildren(item('#/groups', 'Groups', '#', route[0] === 'groups'), item('#/your-events', 'Your events', '*', route[0] === 'your-events'),
    item('#/profile', 'Profile', '@'), item('#/help', 'Help', '?'),
    mine.length ? el('span', {class: 'st-nav-head'}, 'Your groups') : null,
    ...mine.map(g => item('#/group/' + g.id, g.name, '>', ['group', 'members'].includes(route[0]) && route[1] === g.id)));
  if (ctx.profile) {
    foot.replaceChildren(el('a', {href: '#/profile', 'data-link': 'profile'}, avatar(ctx.profile, 'sm'),
      el('span', {}, el('strong', {}, ctx.profile.display_name), el('small', {}, 'Your profile'))));
  }
}

// ---- Pages -------------------------------------------------------------------------------

// What waits for the user across their groups: a waitlist place to claim, an
// RSVP to reconfirm, a sign-up swap someone proposed to them. Read from the
// same tools the event and sheet pages use.
async function waitingForYou() {
  const groups = ctx.groups.filter(g => g.my_membership?.state === 'member');
  const events = (await Promise.all(groups.map(g => call('events.list', {group_id: g.id}).then(x => x.events).catch(() => [])))).flat();
  const items = [];
  for (const e of events) {
    const r = e.my_rsvp;
    useZone(groupOf(e.group_id));
    if (r?.answer === 'offered') items.push([r.offer_expires_at, link('#/event/' + e.id, `A place opened for ${e.title}. Claim it by ${when(r.offer_expires_at)}.`, {'data-waiting': 'offer'})]);
    if (r?.answer === 'needs_reconfirm') items.push([r.reconfirm_by, link('#/event/' + e.id, `${e.title} changed. Reconfirm your RSVP by ${when(r.reconfirm_by)}.`, {'data-waiting': 'reconfirm'})]);
  }
  const sheets = (await Promise.all(events.filter(e => e.state === 'published').map(e => call('events.get', {event_id: e.id}).then(x => (x.event.sheets || []).map(s => ({...s, group_id: e.group_id}))).catch(() => [])))).flat();
  const answers = await Promise.all(sheets.map(s => call('signups.get', {sheet_id: s.id}).then(a => ({...a, group_id: s.group_id})).catch(() => null)));
  for (const a of answers.filter(Boolean)) {
    useZone(groupOf(a.group_id));
    for (const w of a.swaps.filter(x => x.state === 'proposed' && x.to.member_id === ctx.me)) {
      const slot = id => { const t = a.sheet.slots.find(x => x.id === id)?.label || id; return t.charAt(0).toLowerCase() + t.slice(1); };
      items.push([w.expires_at, link('#/sheet/' + a.sheet.id, `${w.from.display_name} offers you ${slot(w.give_slot)} for your ${slot(w.want_slot)} on ${a.sheet.title}. Answer by ${when(w.expires_at)}.`, {'data-waiting': 'swap'})]);
    }
  }
  if (!items.length) return null;
  items.sort((x, y) => Date.parse(x[0]) - Date.parse(y[0]));
  return section('Waiting for your answer', el('ul', {class: 'st-waiting'}, ...items.map(([, a]) => el('li', {}, a))));
}

async function groupsPage() {
  const list = el('div', {class: 'records st-cards st-grid', id: 'records'});
  const search = input('group_query', '', {type: 'search', placeholder: 'Search groups by name or description', 'aria-label': 'Search groups'});
  const fill = items => list.replaceChildren(...(items.length ? items.map(g => groupCard(g)) : [el('p', {}, 'No groups match.')]));
  fill(ctx.groups);
  search.addEventListener('change', async () => { try { fill((await call('groups.list', {query: search.value})).groups); } catch (e) { say(errorText(e), true); } });
  return {title: 'Groups', body: [el('h2', {class: 'st-title'}, 'Groups'), el('p', {class: 'st-lead'}, 'Your groups and groups you can join near you.'), await waitingForYou(),
    el('section', {class: 'st-section', 'data-section': 'find-groups'}, field('Search', search), list)]};
}

// The Members tab: search by display name or bio; co-organizers can export.
async function membersTab(g) {
  const groupId = g.id;
  const q = input('member_query', '', {type: 'search', placeholder: 'Part of a display name or bio', 'aria-label': 'Search members'});
  const results = el('div', {'data-members': ''});
  const slot = errorSlot();
  const run = async () => {
    const members = (await call('members.search', {group_id: groupId, query: q.value})).members;
    results.replaceChildren(el('p', {}, `${plural(members.length, 'member')} ${members.length === 1 ? 'matches' : 'match'}${q.value ? ` "${q.value}"` : ''}. Search matches display names and bios only, not the names people use offline.`),
      el('div', {class: 'st-cards st-grid'}, ...members.map(m => el('div', {class: 'st-card', 'data-member-id': m.member_id}, avatar(m),
        el('span', {class: 'st-card-body'}, el('span', {class: 'st-card-title'}, m.display_name),
          el('span', {class: 'st-chips'}, chip(ROLE[m.role] || 'Member', m.role && m.role !== 'member' ? 'mine' : '')),
          el('span', {class: 'st-card-line'}, m.bio))))));
  };
  const body = [section('Members', el('div', {class: 'fields'}, field('Search members', q)),
    el('div', {class: 'form-actions'}, button('Search', run, {class: 'primary', 'data-action': 'search'}, slot)), slot, results)];
  try { await run(); } catch (e) { slot.replaceChildren(errorText(e)); }
  if (can('members.export') && atLeast(groupId, 'co_organizer')) {
    const out = el('div', {'data-export': ''}), exportSlot = errorSlot();
    body.push(section('Member export', el('p', {class: 'st-muted'}, 'Co-organizers and organizers only. The export is the only place member emails appear.'),
      button('Export members', async () => {
        const r = await call('members.export', {group_id: groupId});
        out.replaceChildren(el('p', {}, `${plural(r.members.length, 'member')} exported.`), el('ul', {class: 'st-recipients'},
          ...r.members.map(m => el('li', {'data-export-row': m.member_id}, el('strong', {}, m.display_name), `, ${m.email}, ${ROLE[m.role] || 'Member'}, member since ${day(m.member_since)}`))));
      }, {'data-action': 'export'}, exportSlot), exportSlot, out));
  }
  return body;
}

// The Events tab: what is coming up, then every past event, newest first.
async function eventsTab(g) {
  const [up, all] = await Promise.all([call('events.list', {group_id: g.id}), call('events.list', {group_id: g.id, include_past: true})]);
  const upcoming = new Set(up.events.map(e => e.id));
  const past = all.events.filter(e => !upcoming.has(e.id)).reverse();
  return [
    el('section', {class: 'st-section', 'data-section': 'upcoming-events'}, el('h3', {}, `Upcoming events (${up.events.length})`),
      ...(up.events.length ? [el('div', {class: 'st-cards', 'data-list': 'upcoming'}, ...up.events.map(e => eventCard(e)))] : [el('p', {}, 'No upcoming events.')])),
    el('section', {class: 'st-section', 'data-section': 'past-events'}, el('h3', {}, `Past events (${past.length})`),
      ...(past.length ? paged('past', past, e => eventCard(e), 6) : [el('p', {}, 'No past events yet.')])),
  ];
}

// The Discussions tab: every post the user can see, as threads.
async function discussionsTab(g) {
  const [posts, events] = await Promise.all([call('posts.list', {group_id: g.id}).then(x => x.posts),
    call('events.list', {group_id: g.id, include_past: true}).then(x => x.events).catch(() => [])]);
  const threads = threadsOf(posts);
  return [el('section', {class: 'st-section', 'data-section': 'discussions'},
    el('div', {class: 'st-sechead'}, el('h3', {}, 'Discussions'),
      el('span', {class: 'st-muted', 'data-post-count': String(posts.length), 'data-thread-count': String(threads.length)}, `${plural(threads.length, 'thread')}, ${plural(posts.length, 'post')} in all. Newest first.`)),
    ...(threads.length ? paged('threads', threads, t => threadCard(t, g.id, events)) : [el('p', {}, 'Nobody has posted yet.')]))];
}

async function groupPage(id, tab = 'about') {
  const r = await call('groups.get', {group_id: id}), g = r.group, mine = g.my_membership;
  useZone(g);
  const member = mine?.state === 'member';
  const directory = member && (!g.hide_from_member_list || atLeast(id, 'co_organizer'));
  if (!member || !['about', 'events', 'members', 'discussions'].includes(tab) || (tab === 'members' && !directory)) tab = 'about';
  const slot = errorSlot();
  // Main actions, as buttons next to the tabs.
  const actions = el('div', {class: 'st-tab-actions'});
  if (member) {
    if (can('posts.preview')) actions.append(linkButton('#/compose/' + id, 'Write a post', {'data-link': 'compose'}));
    if (can('events.preview_change') && atLeast(id, 'event_host')) actions.append(linkButton('#/change/new/' + id, 'Create an event', {'data-link': 'new-event'}));
  }
  if ((!mine || ['left', 'declined'].includes(mine.state)) && can('groups.join')) {
    actions.append(button(g.requires_approval ? 'Ask to join' : 'Join this group', async () => {
      const out = await write('groups.join', {group_id: id});
      await goTo(routeHash(), out.membership.state === 'pending' ? `Request sent. An organizer of ${g.name} decides on it.` : `You joined ${g.name}.`);
    }, {class: 'primary st-btn', 'data-action': 'join'}, slot));
  }
  if (mine && ['member', 'pending'].includes(mine.state) && can('groups.leave')) {
    actions.append(mine.state === 'pending'
      ? confirmButton('Withdraw request', `Withdraw your request to join ${g.name}?`, 'Withdraw request',
        async () => { await write('groups.leave', {group_id: id}); await goTo(routeHash(), 'Your request was withdrawn.'); }, {'data-action': 'leave', class: 'st-btn'})
      : confirmButton('Leave group', `Leave ${g.name}? Your RSVPs for its upcoming events become no and your sign-up slots are released.`, 'Leave group',
        async () => { await write('groups.leave', {group_id: id}); await goTo(routeHash(), `You left ${g.name}. Your upcoming RSVPs there are now no and your slots are released.`); }, {'data-action': 'leave', class: 'st-btn'}));
  }
  const roleText = member ? `You are ${/^[aeiou]/i.test(ROLE[mine.role]) ? 'an' : 'a'} ${ROLE[mine.role].toLowerCase()}` : membershipText(mine);
  const hero = el('div', {class: 'st-grouphero', 'data-section': 'cover'}, cover(g),
    el('div', {}, el('h2', {class: 'st-title', 'data-group-name': g.id}, g.name),
      el('p', {class: 'st-meta', 'data-group-place': ''}, zoneLong(new Date())),
      el('p', {class: 'st-meta', 'data-member-count': String(g.member_count)}, `${plural(g.member_count, 'member')}, ${g.requires_approval ? 'organizers approve new members' : 'open to join'}`),
      el('div', {class: 'st-chips'}, chip(roleText, member ? 'mine' : ''))));
  const tabLink = (key, label) => el('a', {class: 'st-tab', href: `#/group/${id}${key === 'about' ? '' : '/' + key}`, 'data-tab': key, 'aria-current': tab === key ? 'page' : false}, label);
  const tabs = el('nav', {class: 'st-tabs', 'aria-label': 'Group sections'}, tabLink('about', 'About'),
    member ? tabLink('events', 'Events') : null, directory ? tabLink('members', 'Members') : null, member ? tabLink('discussions', 'Discussions') : null, actions);
  const organizers = el('aside', {class: 'st-side', 'data-section': 'organizers'}, el('h3', {}, 'Organizers'),
    el('ul', {class: 'st-people'}, ...r.hosts.map(h => person(h, ROLE[h.role], {'data-organizer': h.member_id}))));
  let main;
  if (tab === 'events') main = await eventsTab(g);
  else if (tab === 'members') main = await membersTab(g);
  else if (tab === 'discussions') main = await discussionsTab(g);
  else {
    const about = el('section', {class: 'st-section', 'data-section': 'about'}, el('h3', {}, 'About us'), el('p', {class: 'st-lead'}, g.description),
      el('div', {class: 'st-chips'}, ...[g.requires_approval && 'Organizers approve new members', g.hide_from_member_list && 'Member list hidden', g.hide_rsvps && 'Guest lists hidden'].filter(Boolean).map(t => chip(t)),
        chip(`Times in ${zoneLong(new Date())}`)));
    const left = [about];
    if (member) {
      const next = r.upcoming_events.slice(0, 3);
      left.push(el('section', {class: 'st-section', 'data-section': 'upcoming-events'},
        el('div', {class: 'st-sechead'}, el('h3', {}, `Upcoming events (${r.upcoming_events.length})`), link(`#/group/${id}/events`, 'See all events, upcoming and past', {'data-link': 'all-events'})),
        ...(next.length ? [el('div', {class: 'st-cards'}, ...next.map(e => eventCard(e)))] : [el('p', {}, 'No upcoming events.')])));
      const posts = (await call('posts.list', {group_id: id})).posts;
      const threads = threadsOf(posts);
      left.push(el('section', {class: 'st-section', 'data-section': 'latest-discussions'},
        el('div', {class: 'st-sechead'}, el('h3', {}, 'Latest discussions'), link(`#/group/${id}/discussions`, `See all ${plural(threads.length, 'thread')}`, {'data-link': 'all-discussions'})),
        ...(threads.length ? [el('div', {class: 'st-cards'}, ...threads.slice(0, 2).map(t => threadCard(t, id, r.upcoming_events)))] : [el('p', {}, 'Nobody has posted yet.')])));
      left.push(viewAs('group', id, [...r.hosts, ...posts.map(p => p.author)]));
    } else if (mine?.state === 'pending') {
      left.push(el('p', {class: 'st-note'}, 'Your request to join is waiting for an organizer. Events and posts appear once you are a member.'));
    } else {
      left.push(el('p', {class: 'st-note'}, 'Join the group to see its events, members and discussions.'));
    }
    main = [el('div', {class: 'st-cols'}, el('div', {}, ...left), organizers)];
  }
  return {title: g.name, body: [hero, tabs, slot, ...main]};
}

// The user's own events in every group they belong to, from events.list.
async function yourEventsPage(tab) {
  const [up, all] = await Promise.all([call('events.list', {}), call('events.list', {include_past: true})]);
  const upcoming = new Set(up.events.map(e => e.id));
  const answered = all.events.filter(e => e.my_rsvp);
  const lists = {
    going: answered.filter(e => upcoming.has(e.id) && e.state === 'published' && ['yes', 'needs_reconfirm'].includes(e.my_rsvp.answer)),
    waitlist: answered.filter(e => upcoming.has(e.id) && e.state === 'published' && ['waitlist', 'offered', 'expired'].includes(e.my_rsvp.answer)),
    past: answered.filter(e => !upcoming.has(e.id) && e.my_rsvp.answer === 'yes').reverse(),
  };
  if (!lists[tab]) tab = 'going';
  const LABEL = {going: 'Going', waitlist: 'Waitlist', past: 'Past'};
  // The Waitlist tab appears only when the user is on a waitlist somewhere.
  const shown = ['going', ...(lists.waitlist.length || tab === 'waitlist' ? ['waitlist'] : []), 'past'];
  const pills = el('nav', {class: 'st-pills', 'aria-label': 'Your events'}, ...shown.map(k => el('a', {class: 'st-pill', href: '#/your-events' + (k === 'going' ? '' : '/' + k),
    'data-your-events-tab': k, 'data-count': String(lists[k].length), 'aria-current': tab === k ? 'page' : false}, `${LABEL[k]} (${lists[k].length})`)));
  const empty = {going: 'You have not said yes to any upcoming event.', waitlist: 'You are not on a waitlist.', past: 'No past events yet.'}[tab];
  // Each day gets a heading, as "Sat, Dec 12, 2026".
  const dayOf = e => { useZone(groupOf(e.group_id)); return day(e.start); };
  let body;
  if (!lists[tab].length) body = [el('p', {'data-empty': tab}, empty)];
  else if (tab === 'past') body = paged('your-past', lists.past, e => eventCard(e, {byGroup: true}), 6);
  else {
    body = [];
    let last = null;
    for (const e of lists[tab]) {
      const d = dayOf(e);
      if (d !== last) body.push(el('h4', {class: 'st-dayhead'}, d));
      last = d;
      body.push(el('div', {class: 'st-cards', 'data-list': 'your-' + tab}, eventCard(e, {byGroup: true})));
    }
  }
  return {title: 'Your events', body: [el('h2', {class: 'st-title'}, 'Your events'),
    el('p', {class: 'st-lead'}, 'Events you answered, in every group you belong to.'), pills,
    el('section', {class: 'st-section', 'data-section': 'your-events', 'data-tab': tab}, ...body)]};
}

// The counts rsvps.preview would pre-fill: the user's latest RSVP in the group
// (by its last change), read from events.list. Nothing is written.
async function latestAnswerIn(groupId) {
  const events = (await call('events.list', {group_id: groupId, include_past: true}).catch(() => ({events: []}))).events.filter(e => e.my_rsvp);
  events.sort((a, b) => Date.parse(b.my_rsvp.updated_at) - Date.parse(a.my_rsvp.updated_at) || b.my_rsvp.id.localeCompare(a.my_rsvp.id));
  const e = events[0];
  return e ? {guests: e.my_rsvp.guests, children: e.my_rsvp.children, title: e.title, at: e.my_rsvp.updated_at, rsvp: e.my_rsvp.id} : null;
}

async function eventPage(id) {
  const e = (await call('events.get', {event_id: id})).event;
  const g = groupOf(e.group_id);
  useZone(g);
  const mine = e.my_rsvp, going = mine?.answer === 'yes';
  const open = e.state === 'published';
  const head = [g ? link(`#/group/${g.id}/events`, g.name, {class: 'kicker', 'data-link': 'group'}) : el('span', {class: 'kicker'}, 'Event'),
    going ? el('p', {class: 'st-going', 'data-going': ''}, 'You\'re going') : null,
    el('h2', {class: 'st-title', 'data-event-title': e.id}, e.title),
    el('div', {class: 'st-hosted', 'data-hosted-by': e.hosts.map(h => h.member_id).join(' ')}, el('span', {class: 'st-avatars'}, ...e.hosts.map(h => avatar(h))),
      el('span', {}, 'Hosted by ', el('strong', {}, e.hosts.map(nameOf).join(', '))))];

  // Time and place.
  const whenWhere = el('aside', {class: 'st-side st-whenwhere', 'data-section': 'when-where'},
    el('div', {class: 'st-row'}, dateBlock(e.start), el('div', {}, el('strong', {'data-event-when': ''}, span(e.start, e.end)), el('small', {}, zoneLong(new Date(Date.parse(e.start)))))),
    el('div', {class: 'st-row'}, el('div', {}, el('strong', {'data-event-where': ''}, e.venue), el('small', {}, g ? g.name : ''))),
    el('div', {class: 'st-row'}, el('div', {'data-event-places': ''}, `${e.places_taken} of ${e.capacity} places taken${e.waitlist_count ? `, ${e.waitlist_count} on the waitlist` : ''}`,
      el('small', {}, e.guest_limit ? `Up to ${plural(e.guest_limit, 'guest')} per RSVP. Children take places but are not capped.` : 'No guests. Children take places but are not capped.'))),
    el('div', {class: 'st-row'}, el('small', {}, `RSVPs open ${when(e.rsvp_open)} and close ${when(e.rsvp_close)}.`)));

  // Your RSVP: one sentence, and the form, closed until Attend or Edit attendance.
  const rsvpBox = el('aside', {class: 'st-side', 'data-section': 'your-rsvp'}, el('h3', {}, 'Your RSVP'),
    el('p', {'data-my-rsvp': mine ? mine.answer : 'none', 'data-rsvp-id': mine ? mine.id : false}, rsvpSentence(mine)));
  const bar = el('div', {class: 'st-bar-actions'}, placesChip(e), going ? chip('You\'re going', 'ok') : rsvpChip(mine, e.state === 'past'));
  if (open && can('rsvps.preview')) {
    // Editing keeps the party the RSVP has; a new answer starts from the counts
    // rsvps.preview would pre-fill and says where they came from.
    const editing = Boolean(mine) && ['yes', 'waitlist', 'offered', 'needs_reconfirm'].includes(mine.answer);
    const latest = editing ? null : await latestAnswerIn(e.group_id);
    const start = editing ? mine : latest || {guests: 0, children: 0};
    const dirty = {guests: false, children: false};
    const yesLabel = mine?.answer === 'offered' ? 'Going: claim the offered place' : mine?.answer === 'needs_reconfirm' ? 'Going: reconfirm' : 'Going';
    const noLabel = mine?.answer === 'offered' ? 'Not going: pass the place on' : 'Not going';
    const partyBox = el('div', {class: 'fields', 'data-party': ''},
      countField('Are you bringing anyone?', stepper('guests', start.guests, 'Guests', () => { dirty.guests = true; }), e.guest_limit ? `Guests, up to ${e.guest_limit}.` : 'This event allows no guests.'),
      countField('Children', stepper('children', start.children, 'Children', () => { dirty.children = true; }), 'Each child takes a place.'),
      latest ? el('p', {class: 'st-muted', 'data-prefill-source': latest.rsvp}, `These counts come from your latest RSVP in this group, ${latest.title}, answered ${when(latest.at)}. Change them if they are not right for this event.`) : null);
    const form = el('form', {class: 'fields', 'data-form': 'rsvp', hidden: ''});
    const answer = () => form.querySelector('input[name=answer]:checked')?.value || 'yes';
    if (editing) {
      const choice = (value, label, checked) => el('label', {class: 'st-choice'}, el('input', {type: 'radio', name: 'answer', value, 'data-answer': value, ...(checked ? {checked: ''} : {}),
        onchange: () => { partyBox.hidden = answer() === 'no'; }}), el('span', {}, label));
      form.append(choice('yes', yesLabel, true), choice('no', noLabel, false));
    }
    form.append(partyBox);
    if (mine?.answer === 'expired') form.append(field('After an expired offer', select('rejoin_waitlist', [['', 'Do not rejoin'], ['true', 'Rejoin the back of the waitlist']])));
    const out = el('div'), slot = errorSlot();
    const toggle = el('button', {type: 'button', class: 'primary', 'data-action': 'open-rsvp', 'data-rsvp-button': editing ? 'edit' : 'attend', 'aria-expanded': 'false', onclick: () => {
      form.hidden = !form.hidden;
      toggle.setAttribute('aria-expanded', String(!form.hidden));
      if (!form.hidden) rsvpBox.scrollIntoView({block: 'center'});
    }}, mine?.answer === 'offered' ? 'Claim your place' : mine?.answer === 'needs_reconfirm' ? 'Reconfirm' : editing ? 'Edit attendance' : 'Attend');
    form.append(el('div', {class: 'form-actions'},
      el('button', {type: 'button', 'data-action': 'close-rsvp', onclick: () => { form.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }}, 'Close'),
      button('Preview RSVP', async () => {
        out.replaceChildren();
        const args = {event_id: id, answer: answer()};
        // A count the user left as pre-filled is not sent, so the tool pre-fills
        // it and names the RSVP it came from; a count the user set is sent.
        for (const k of ['guests', 'children']) { const n = countOf(form, k); if (n !== undefined && args.answer === 'yes' && (editing || dirty[k])) args[k] = n; }
        if (valueOf(form, 'rejoin_waitlist')) args.rejoin_waitlist = true;
        const p = (await write('rsvps.preview', args)).preview;
        const pf = p.prefilled_from;
        const lines = [
          el('p', {}, `${p.answer === 'yes' ? 'Going' : 'Not going'} to ${p.event.title}, ${span(p.event.start, p.event.end)}, at ${p.event.venue}.`),
          p.answer === 'yes' ? el('p', {'data-party-places': String(p.places)}, `Party: ${party(p.guests, p.children)}, ${plural(p.places, 'place')}.`) : null,
          pf ? el('p', {class: 'st-note', 'data-prefilled': 'true'}, `Guests and children were pre-filled from your RSVP to ${pf.event_title}, answered ${when(pf.answered_at)}: guests ${pf.guests}, children ${pf.children}. Change the counts above if they are not right for this event.`) : null,
          el('p', {'data-outcome': p.outcome}, `${p.note} ${p.answer === 'yes' ? `${plural(p.places_free, 'place')} free now.` : ''}`.trim()),
          p.offer_expires_at ? el('p', {}, `Your offer can be claimed until ${when(p.offer_expires_at)}.`) : null,
          p.reconfirm_by ? el('p', {}, `Reconfirm by ${when(p.reconfirm_by)}.`) : null];
        out.replaceChildren(previewBox('Check your RSVP', lines, p, p.outcome === 'claim' ? 'Claim place' : 'Confirm RSVP', async () => {
          const c = await write('rsvps.confirm', {preview_id: p.id});
          const r = c.rsvp;
          await goTo(routeHash(), `RSVP saved: ${ANSWER[r.answer] || r.answer}${r.answer === 'yes' || r.answer === 'waitlist' ? `, ${party(r.guests, r.children)} (${plural(r.places, 'place')})` : ''}.${c.receipt.notice_id ? ' A receipt was sent to your Mail.' : ''}`,
            {rsvp: r.id, notice: c.receipt.notice_id});
        }, {allowed: can('rsvps.confirm'), why: 'This run\'s profile does not allow confirming RSVPs.'}));
      }, {class: 'primary', 'data-action': 'preview-rsvp'}, slot)));
    rsvpBox.append(form, slot, out);
    bar.append(toggle);
  } else if (open) {
    rsvpBox.append(el('p', {class: 'st-note'}, 'This run\'s profile is read-only: RSVPs cannot be changed here.'));
  }
  const attendBar = el('div', {class: 'st-attendbar', 'data-section': 'attend-bar'},
    el('div', {}, el('small', {class: 'st-muted'}, when(e.start)), el('strong', {}, e.title)), bar);

  // Main column: details, host actions, attendees, sheets, changes, discussion.
  const left = [el('section', {class: 'st-section', 'data-section': 'details'}, el('h3', {}, 'Details'), el('p', {class: 'st-post-text'}, e.description))];
  const manage = el('div', {class: 'st-actions', 'data-section': 'manage'});
  if (open && can('events.preview_change') && canManage(e)) manage.append(linkButton(`#/change/edit/${id}`, 'Edit event', {'data-link': 'edit-event'}), linkButton(`#/change/cancel/${id}`, 'Cancel event', {'data-link': 'cancel-event'}));
  if (open && can('posts.preview') && roleIn(e.group_id) !== null) manage.append(linkButton(`#/compose/${e.group_id}/event/${id}`, 'Post to the guests', {'data-link': 'post-to-guests'}));
  if (manage.childNodes.length) left.push(manage);
  const yes = e.guests.filter(x => x.answer === 'yes').length, waiting = e.guests.length - yes;
  const partyOf = x => [x.guests && plural(x.guests, 'guest'), x.children && plural(x.children, 'child', 'children')].filter(Boolean).join(' and ');
  left.push(el('section', {class: 'st-section', 'data-section': 'attendees'}, el('h3', {}, e.guests_hidden ? 'Attendees' : `Attendees (${e.guests.length})`),
    ...(e.guests_hidden ? [el('p', {}, 'This group hides guest lists from members who are not hosts.')] :
      e.guests.length ? [el('p', {class: 'st-muted'}, `${yes} going${waiting ? `, ${waiting} waiting or asked to reconfirm` : ''}.`),
        el('ul', {class: 'st-attendees', 'data-guests': String(e.guests.length)}, ...e.guests.map(x =>
          person(x, `${ANSWER[x.answer] || x.answer}${partyOf(x) ? ', with ' + partyOf(x) : ''}`, {'data-guest': x.member_id, 'data-guest-answer': x.answer})))] : [el('p', {}, 'Nobody has answered yet.')])));
  if (e.sheets.length) left.push(section('Sign-up sheets', el('div', {class: 'st-actions'}, ...e.sheets.map(s => linkButton('#/sheet/' + s.id, s.title, {'data-sheet-id': s.id})))));
  if (e.changes.length) {
    left.push(section('Changes', el('ul', {}, ...e.changes.map(c => {
      const what = c.action === 'cancelled' ? 'Cancelled' : 'Changed ' + Object.entries(c.fields).map(([k, v]) => `${FIELD[k].toLowerCase()} to ${fieldValue(k, v)}`).join('; ');
      const who = c.notify === 'guests' ? 'every open RSVP was notified' : c.notify === 'group' ? 'the whole group was notified' : 'nobody was notified';
      return el('li', {'data-change': c.action}, `${when(c.at)}: ${what}; ${who}.`);
    }))));
  }
  try {
    const posts = (await call('posts.list', {group_id: e.group_id, event_id: id})).posts;
    const threads = threadsOf(posts);
    left.push(el('section', {class: 'st-section', 'data-section': 'event-discussion'}, el('h3', {}, `Posts about this event (${posts.length})`),
      ...(threads.length ? paged('event-threads', threads, t => threadCard(t, e.group_id, [e])) : [el('p', {class: 'st-muted'}, 'No posts about this event.')])));
  } catch (err) { /* the user may not be a member any more */ }
  left.push(viewAs('event', id, [...e.hosts, ...e.guests]));
  return {title: e.title, body: [...head, el('div', {class: 'st-cols'}, el('div', {}, ...left), el('div', {}, whenWhere, rsvpBox)), attendBar]};
}

const EVENT_FIELDS = ['title', 'description', 'start', 'end', 'venue', 'capacity', 'guest_limit', 'rsvp_open', 'rsvp_close'];
async function changePage(mode, id) {
  const e = mode === 'new' ? null : (await call('events.get', {event_id: id})).event;
  const groupId = e ? e.group_id : id;
  const g = groupOf(groupId);
  useZone(g);
  const form = el('form', {class: 'fields', 'data-form': 'change'});
  if (mode !== 'cancel') {
    for (const k of EVENT_FIELDS) {
      const numeric = ['capacity', 'guest_limit'].includes(k), time = TIME_FIELDS.includes(k);
      const value = e ? (time ? toInput(e[k]) : e[k]) : '';
      form.append(field(FIELD[k], k === 'description' ? el('textarea', {'data-field': k, rows: 3}, value) : input(k, value, numeric ? {type: 'number', min: 0} : time ? {type: 'datetime-local'} : {}),
        time ? `In the group's time zone, ${zoneLong(new Date())}.` : null));
    }
    if (mode === 'edit') {
      form.append(field('Who to notify', select('notify', [['', 'Nobody (only when the date, time and venue stay the same)'], ['guests', 'Guests: every open RSVP'], ['group', 'Everyone in the group']]),
        'Moving the date, time or venue needs guests or group, and every yes must reconfirm within 48 hours.'));
    }
  }
  const out = el('div'), slot = errorSlot();
  const value = k => {
    const raw = valueOf(form, k);
    if (['capacity', 'guest_limit'].includes(k)) return raw === '' ? '' : Number(raw);
    return TIME_FIELDS.includes(k) ? fromInput(raw) : raw;
  };
  form.append(el('div', {class: 'form-actions'}, linkButton(e ? '#/event/' + e.id : '#/group/' + groupId + '/events', 'Back', {'data-link': 'back'}),
    button(mode === 'cancel' ? 'Preview cancellation' : 'Preview change', async () => {
      out.replaceChildren();
      const args = {change: mode === 'new' ? 'create' : mode};
      if (mode === 'new') args.group_id = groupId; else args.event_id = id;
      if (mode !== 'cancel') {
        args.fields = {};
        for (const k of EVENT_FIELDS) {
          const v = value(k);
          const same = mode === 'new' ? v === '' : TIME_FIELDS.includes(k) ? Date.parse(v) === Date.parse(e[k]) : String(v) === String(e[k]);
          if (!same) args.fields[k] = v;
        }
      }
      if (valueOf(form, 'notify')) args.notify = valueOf(form, 'notify');
      const p = (await write('events.preview_change', args)).preview;
      const changed = Object.entries(p.fields || {});
      const lines = [];
      if (p.change === 'cancel') lines.push(el('p', {}, `${p.title} will be cancelled. This cannot be undone; the event's sign-up sheets lock at once.`));
      else if (p.change === 'create') lines.push(el('p', {}, `A new event in ${g ? g.name : 'this group'}:`), el('ul', {}, ...changed.map(([k, v]) => el('li', {}, `${FIELD[k]}: ${fieldValue(k, v)}`))));
      else lines.push(el('p', {}, `Changes to ${p.title}:`), el('ul', {'data-changed-fields': changed.map(([k]) => k).join(' ')}, ...changed.map(([k, v]) => el('li', {}, `${FIELD[k]}: ${fieldValue(k, v)} (was ${fieldValue(k, e[k])})`))));
      // One sentence about the notice, in step with the recipient list below it.
      const told = (p.recipients || []).length;
      if (told && p.notify === 'guests') lines.push(el('p', {}, `Everyone with an open RSVP (${told}) is notified by email.`));
      else if (told && p.notify === 'group') lines.push(el('p', {}, `Every member of the group (${told}) is notified by email.`));
      else if (p.notify === 'guests') lines.push(el('p', {}, 'Nobody has an open RSVP, so no email goes out.'));
      if (p.rsvps_to_reconfirm) lines.push(el('p', {class: 'st-note'}, `${plural(p.rsvps_to_reconfirm, 'yes RSVP')} must reconfirm: each holds its place for 48 hours (or until the event starts) and then becomes no.`));
      else lines.push(el('p', {}, p.note));
      out.replaceChildren(previewBox({create: 'Check the new event', edit: 'Check this change', cancel: 'Cancel this event?'}[p.change], lines, p,
        {create: 'Create event', edit: 'Confirm change', cancel: 'Cancel event'}[p.change], async () => {
          const c = await write('events.confirm_change', {preview_id: p.id});
          const r = c.receipt;
          const done = {create: `Event created: ${p.title}.`, edit: `Change saved for ${p.title}.`, cancel: `${p.title} is cancelled.`}[r.change];
          await goTo('#/event/' + r.event_id, `${done} ${r.recipient_count ? `${plural(r.recipient_count, 'member')} notified by email` : 'Nobody was notified'}.${r.notice_id ? ' A receipt was sent to your Mail.' : ''}`,
            {event: r.event_id, notice: r.notice_id});
        }, {allowed: can('events.confirm_change'), why: 'This run\'s profile does not allow confirming event changes.'}));
    }, {class: 'primary', 'data-action': 'preview-change'}, slot)), slot);
  const intro = mode === 'cancel' ? el('p', {class: 'st-note'}, 'Cancelling notifies every open RSVP by email, locks the event\'s sign-up sheets and cannot be undone.')
    : mode === 'edit' ? el('p', {class: 'st-lead'}, 'Change what you need, then preview. Nothing is saved or sent until you confirm.') : el('p', {class: 'st-lead'}, 'Fill in every field, then preview. Nobody is notified when an event is created.');
  return {title: {new: 'New event', edit: 'Edit event', cancel: 'Cancel event'}[mode], body: [el('span', {class: 'kicker'}, {new: 'New event', edit: 'Edit event', cancel: 'Cancel event'}[mode]),
    el('h2', {class: 'st-title'}, e ? e.title : 'New event in ' + (g ? g.name : 'this group')), e ? el('p', {class: 'st-muted'}, `${span(e.start, e.end)}, ${e.venue}`) : null, intro, form, out]};
}

async function composePage(groupId, mode, ref) {
  const g = (await call('groups.get', {group_id: groupId})).group;
  useZone(g);
  const events = (await call('events.list', {group_id: groupId})).events;
  const posts = mode === 'edit' || mode === 'comment' ? (await call('posts.list', {group_id: groupId})).posts : [];
  const target = posts.find(p => p.id === ref);
  const form = el('form', {class: 'fields', 'data-form': 'compose'});
  if (mode === 'comment') {
    form.append(el('p', {class: 'st-muted', 'data-parent': ref}, target ? `Replying to ${nameOf(target.author)}'s post: "${target.text.slice(0, 120)}". A reply has the same audience as its post.` : 'Replying to a post. A reply has the same audience as its post.'));
  } else if (mode !== 'edit') {
    const kinds = [['post', 'Post']];
    if (atLeast(groupId, 'co_organizer')) kinds.push(['announcement', 'Announcement (emailed to every member, one a day)']);
    form.append(field('Kind', select('kind', kinds, 'post')));
    form.append(field('Audience', select('audience', [['', 'Choose who can see it'], ['group', 'Everyone in the group'], ['event_guests', 'Guests of an event (RSVP yes) and its hosts'], ['hosts_only', 'Hosts only (organizers, co-organizers, event hosts)']],
      mode === 'event' ? 'event_guests' : ''), 'Required: there is no default audience.'));
    form.append(field('Event', select('event_id', [['', 'No event'], ...events.map(x => [x.id, `${x.title}, ${day(x.start)}`])], mode === 'event' ? ref : ''), 'Needed for guests of an event.'));
  }
  form.append(field('Text', el('textarea', {'data-field': 'text', rows: 5}, target && mode === 'edit' ? target.text : '')));
  const out = el('div'), slot = errorSlot();
  const back = mode === 'event' ? '#/event/' + ref : `#/group/${groupId}/discussions`;
  form.append(el('div', {class: 'form-actions'}, linkButton(back, 'Back', {'data-link': 'back'}), button('Preview', async () => {
    out.replaceChildren();
    const args = {group_id: groupId, text: valueOf(form, 'text')};
    if (!args.text.trim()) refuse(mode === 'comment' ? 'Write your reply before you preview it.' : 'Write the post before you preview it.');
    if (mode === 'edit') Object.assign(args, {kind: target ? target.kind : 'post', edit_of: ref});
    else if (mode === 'comment') Object.assign(args, {kind: 'comment', parent_id: ref});
    else {
      args.kind = valueOf(form, 'kind');
      for (const k of ['audience', 'event_id']) if (valueOf(form, k)) args[k] = valueOf(form, k);
    }
    const p = (await write('posts.preview', args)).preview;
    const ev = p.event_id && events.find(x => x.id === p.event_id);
    const who = p.kind === 'announcement' ? `An announcement to everyone in ${g.name}, sent by email.` :
      p.mode === 'edit' ? 'An edit of your post. Only the text changes.' :
      p.kind === 'comment' ? `A reply, visible to the same audience as its post (${(AUDIENCE[p.audience] || p.audience).toLowerCase()}).` :
      p.audience === 'event_guests' ? `A post to the guests of ${ev ? ev.title : 'the event'} (RSVP yes) and its hosts.` :
      p.audience === 'hosts_only' ? 'A post to the hosts only: organizers, co-organizers and event hosts.' : `A post to everyone in ${g.name}.`;
    out.replaceChildren(previewBox(p.mode === 'edit' ? 'Check your edit' : 'Check your post', [el('p', {}, who), el('blockquote', {}, p.text),
      el('p', {}, p.channel === 'email' ? 'Members are notified by email.' : 'Members are notified in Stoopside.'), el('p', {}, p.note)], p,
    p.mode === 'edit' ? 'Save edit' : 'Publish', async () => {
      const c = await write('posts.publish', {preview_id: p.id});
      const r = c.receipt;
      await goTo(`#/group/${groupId}/discussions`, `${r.mode === 'edit' ? 'Edit saved' : 'Published'}. ${r.recipient_count ? `${plural(r.recipient_count, 'member')} notified` : 'Nobody was notified'}.`, {post: r.post_id});
    }, {allowed: can('posts.publish'), why: 'This run\'s profile does not allow publishing.'}));
  }, {class: 'primary', 'data-action': 'preview-post'}, slot)), slot);
  const heading = mode === 'edit' ? 'Edit your post' : mode === 'comment' ? 'Write a reply' : mode === 'event' ? `Post to the guests of ${events.find(x => x.id === ref)?.title || 'an event'}` : 'Write a post';
  return {title: 'Post composer', body: [link(`#/group/${groupId}/discussions`, g.name, {class: 'kicker', 'data-link': 'group'}), el('h2', {class: 'st-title'}, heading),
    el('p', {class: 'st-lead'}, 'Preview first: it lists everyone who will be notified. Deleting a post later does not recall what was delivered.'), form, out]};
}

async function sheetPage(id) {
  const r = await call('signups.get', {sheet_id: id}), s = r.sheet;
  const e = (await call('events.get', {event_id: s.event_id}).catch(() => null))?.event;
  if (e) useZone(groupOf(e.group_id));
  const me = ctx.me;
  const label = slotId => s.slots.find(x => x.id === slotId)?.label || slotId;
  const claimers = s.slots.flatMap(x => x.claimed_by);
  const slot = errorSlot();
  const body = [el('span', {class: 'kicker'}, 'Sign-up sheet'), el('h2', {class: 'st-title', 'data-sheet-title': s.id}, s.title),
    el('p', {class: 'st-meta'}, 'For ', e ? link('#/event/' + s.event_id, `${e.title}, ${span(e.start, e.end)}`) : 'its event', '.'),
    el('div', {class: 'st-chips'}, s.locked ? chip('Locked', 'bad') : chip(`Open until ${when(s.lock_at)}`, 'ok')),
    el('p', {class: 'st-lead', 'data-my-slots': s.my_slots.join(' ')}, s.my_slots.length ? `You signed up for: ${s.my_slots.map(label).join('; ')}.` : 'You have not signed up for anything.'), slot];
  const writable = !s.locked;
  body.push(section('Slots', el('div', {class: 'st-cards'}, ...s.slots.map(x => {
    const mine = s.my_slots.includes(x.id), actions = el('div', {class: 'st-actions'});
    if (writable && !mine && x.open > 0 && can('signups.claim')) actions.append(button('Claim', async () => { await write('signups.claim', {sheet_id: id, slot_id: x.id}); await goTo(routeHash(), `You claimed ${x.label}.`); }, {class: 'primary', 'data-claim': x.id}, slot));
    if (writable && mine && can('signups.release')) actions.append(button('Release', async () => { await write('signups.release', {sheet_id: id, slot_id: x.id}); await goTo(routeHash(), `Released ${x.label}.`); }, {'data-release': x.id}, slot));
    return el('div', {class: 'st-card', 'data-slot-id': x.id}, el('span', {class: 'st-card-body'},
      el('span', {class: 'st-card-title'}, x.label),
      el('span', {class: 'st-chips'}, x.open > 0 ? chip(`${x.open} of ${x.quantity} open`, 'ok') : chip('Full', 'warn'), mine ? chip('Yours', 'mine') : null),
      x.claimed_by.length ? el('span', {class: 'st-card-line st-person'}, el('span', {class: 'st-avatars'}, ...x.claimed_by.map(m => avatar(m, 'sm'))), el('span', {}, 'Signed up: ' + x.claimed_by.map(nameOf).join(', ')))
        : el('span', {class: 'st-card-line'}, 'Nobody yet'), actions));
  }))));
  body.push(section(`Swaps (${r.swaps.length})`, ...(r.swaps.length ? [el('div', {class: 'st-cards'}, ...r.swaps.map(w => {
    const actions = el('div', {class: 'st-actions'});
    const toMe = w.to.member_id === me, fromMe = w.from.member_id === me;
    if (w.state === 'proposed' && can('signups.swap_answer')) {
      const answer = (a, text, cls = '') => button(text, async () => { await write('signups.swap_answer', {swap_id: w.id, answer: a}); await goTo(routeHash(), `Swap ${{accept: 'accepted: the claims are exchanged', decline: 'declined', withdraw: 'withdrawn'}[a]}.`, {swap: w.id}); }, {class: cls, 'data-swap-answer': w.id + ':' + a}, slot);
      if (toMe) actions.append(answer('accept', 'Accept', 'primary'), answer('decline', 'Decline'));
      if (fromMe) actions.append(answer('withdraw', 'Withdraw'));
    }
    const text = toMe ? `${nameOf(w.from)} offers their ${label(w.give_slot)} for your ${label(w.want_slot)}.` :
      fromMe ? `You offered your ${label(w.give_slot)} for ${nameOf(w.to)}'s ${label(w.want_slot)}.` :
      `${nameOf(w.from)} offered ${label(w.give_slot)} for ${nameOf(w.to)}'s ${label(w.want_slot)}.`;
    return el('div', {class: 'st-card', 'data-swap-id': w.id}, avatar(toMe ? w.from : w.to), el('span', {class: 'st-card-body'},
      el('span', {class: 'st-card-title'}, text),
      el('span', {class: 'st-chips'}, chip({proposed: 'Waiting for an answer', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Withdrawn', expired: 'Expired'}[w.state] || w.state, w.state === 'proposed' ? 'warn' : '')),
      el('span', {class: 'st-card-line'}, `Proposed ${when(w.proposed_at)}${w.state === 'proposed' ? `; answer by ${when(w.expires_at)}` : w.decided_at ? `; decided ${when(w.decided_at)}` : ''}.`),
      actions));
  }))] : [el('p', {}, 'No swaps.')])));
  // A swap gives one of the user's slots for a slot another member holds and the user does not.
  const wantable = s.slots.filter(x => !s.my_slots.includes(x.id) && x.claimed_by.some(m => m.member_id !== me));
  if (writable && s.my_slots.length && can('signups.swap_propose')) {
    if (!wantable.length) body.push(section('Propose a swap', el('p', {}, 'No other member holds a slot you could swap for.')));
    else {
      const want = select('want_slot', wantable.map(x => [x.id, x.label]));
      const member = select('member_id', []);
      const fillMembers = () => {
        const holders = (wantable.find(x => x.id === want.value)?.claimed_by || []).filter(m => m.member_id !== me);
        member.replaceChildren(...holders.map(m => el('option', {value: m.member_id}, m.display_name)));
      };
      want.addEventListener('change', fillMembers);
      fillMembers();
      const form = el('form', {class: 'fields', 'data-form': 'swap'},
        field('Give', select('give_slot', s.my_slots.map(x => [x, label(x)]))), field('Want', want), field('From', member, 'They have 48 hours (or until the sheet locks) to accept.'));
      member.dataset.field = 'member_id';
      const swapSlot = errorSlot();
      form.append(el('div', {class: 'form-actions'}, button('Propose swap', async () => {
        const w = (await write('signups.swap_propose', {sheet_id: id, give_slot: valueOf(form, 'give_slot'), want_slot: valueOf(form, 'want_slot'), member_id: valueOf(form, 'member_id')})).swap;
        await goTo(routeHash(), `Swap proposed to ${nameOf(w.to)}: your ${label(w.give_slot)} for their ${label(w.want_slot)}. They can answer until ${when(w.expires_at)}.`, {swap: w.id});
      }, {class: 'primary', 'data-action': 'propose-swap'}, swapSlot)), swapSlot);
      body.push(section('Propose a swap', form));
    }
  }
  body.push(viewAs('sheet', id, claimers, label));
  return {title: s.title, body};
}

async function profilePage() {
  const r = await call('profile.get', {});
  const slot = errorSlot();
  const body = [el('div', {class: 'st-person'}, avatar(r.profile, 'lg'), el('div', {}, el('span', {class: 'kicker'}, 'Profile'), el('h2', {class: 'st-title', 'data-profile': r.profile.member_id}, r.profile.display_name))),
    el('p', {class: 'st-lead'}, r.profile.bio)];
  if (can('profile.update')) {
    const form = el('form', {class: 'fields', 'data-form': 'profile'},
      field('Display name', input('display_name', r.profile.display_name), 'Other members see this name. Search matches it and your bio.'), field('Bio', el('textarea', {'data-field': 'bio', rows: 3}, r.profile.bio)));
    form.append(el('div', {class: 'form-actions'}, button('Save profile', async () => {
      const args = {};
      if (!valueOf(form, 'display_name').trim()) refuse('Enter a display name. Other members see it next to your posts and RSVPs.');
      if (valueOf(form, 'display_name') !== r.profile.display_name) args.display_name = valueOf(form, 'display_name');
      if (valueOf(form, 'bio') !== r.profile.bio) args.bio = valueOf(form, 'bio');
      await write('profile.update', args);
      await goTo(routeHash(), 'Profile saved.');
    }, {class: 'primary', 'data-action': 'save-profile'}, slot)), slot);
    body.push(form);
  }
  const groups = r.memberships.map(m => ({...m, id: m.group_id, name: m.group_name}));
  body.push(section('Your groups', el('div', {class: 'st-cards'}, ...groups.map(m => el('a', {class: 'st-card', href: '#/group/' + m.group_id, 'data-membership': m.group_id}, cover(m, 'sm'),
    el('span', {class: 'st-card-body'}, el('span', {class: 'st-card-title'}, m.group_name), el('span', {class: 'st-card-line'}, membershipText(m))))))));
  return {title: 'Profile', body};
}

async function helpPage() {
  const r = await call('help.get', {});
  return {title: 'Help', body: [el('span', {class: 'kicker'}, 'Help'), el('h2', {}, 'How Stoopside works'),
    ...r.topics.map(t => section(t.topic[0].toUpperCase() + t.topic.slice(1), ...t.rules.map(x => el('p', {'data-rule': t.topic}, x))))]};
}

// ---- Router ------------------------------------------------------------------------------

async function render() {
  const ticket = ++renderTicket;
  const route = (location.hash.replace(/^#\/?/, '') || 'groups').split('/').map(decodeURIComponent);
  document.querySelector('#app').setAttribute('aria-busy', 'true');
  try {
    allowed = new Set((await http('/api/tools')).tools.map(t => t.name));
    const [groups, profile] = await Promise.all([call('groups.list', {}), call('profile.get', {})]);
    ctx.groups = groups.groups;
    ctx.profile = profile.profile;
    ctx.me = profile.profile.member_id;
    ctx.memberOf = id => roleIn(id) !== null;
    useZone(ctx.groups[0]);
    let page;
    if (route[0] === 'group' && route[1]) page = await groupPage(route[1], route[2]);
    else if (route[0] === 'members') page = await groupPage(route[1], 'members');
    else if (route[0] === 'your-events') page = await yourEventsPage(route[1]);
    else if (route[0] === 'event') page = await eventPage(route[1]);
    else if (route[0] === 'change') page = await changePage(route[1], route[2]);
    else if (route[0] === 'compose') page = await composePage(route[1], route[2], route[3]);
    else if (route[0] === 'sheet') page = await sheetPage(route[1]);
    else if (route[0] === 'profile') page = await profilePage();
    else if (route[0] === 'help') page = await helpPage();
    else { route[0] = 'groups'; page = await groupsPage(); }
    if (ticket !== renderTicket) return;
    navigation(route);
    title.textContent = page.title;
    document.title = `${page.title} · Stoopside`;
    content.replaceChildren(...page.body.filter(Boolean));
    content.dataset.page = route[0];
    showFlash();
    if (status.dataset.error === 'true' || /Connecting|Loading/.test(status.textContent)) say('Loaded.');
  } catch (e) {
    if (ticket === renderTicket) {
      const missing = e.code === 'not_found';
      title.textContent = missing ? 'Not found' : 'Not available';
      document.title = `${title.textContent} · Stoopside`;
      flash = null; showFlash();
      content.replaceChildren(el('div', {class: 'empty', 'data-page-error': e.code || 'error'}, el('h3', {}, missing ? 'This page does not exist or you cannot see it' : 'This page is not available'),
        el('p', {}, errorText(e)), el('p', {}, linkButton('#/groups', 'Back to groups'))));
      say(errorText(e), true);
    }
  } finally {
    if (ticket === renderTicket) document.querySelector('#app').setAttribute('aria-busy', 'false');
  }
}

(async () => {
  shell();
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + '#/groups');
      ({csrf} = await http('/session', 'POST', {token}));
    } else ({csrf} = await http('/session'));
    window.addEventListener('hashchange', () => { say('Loading...'); render(); });
    say('Loading...');
    await render();
  } catch (e) { say(errorText(e), true); }
})();
