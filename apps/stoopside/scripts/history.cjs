'use strict';
// History helpers shared by both fixture generators (generate-fixture.cjs for
// Maple St, fixture-builder.cjs for Riverside and Hillcrest):
//   postSchedule   how many background posts a group gets in a month (0 to 3)
//                  and on which days, over the whole month
//   replyCount     how many replies a post gets (most none, some threads of 2-3)
//   answerPlan     who answers a past event and with how many guests and
//                  children, by the kind of event (a big family event draws
//                  most of the group and whole households, a weekly rehearsal
//                  a handful of regulars)
//   emailOf        a member's email address: one of several local-part styles
//                  at one of several fictional domains, fixed by a hash of the
//                  name (no random draw)
//   fixJoins       moves a join earlier when a hand-written row shows the member
//                  acting in the group before the generated join date
//   changeHistory  later revisions on past records: changed RSVPs, edited and
//                  deleted posts, and the moved and cancelled events the specs
//                  name
// Every row these helpers add gets a placeholder commit sequence; the
// generators renumber all rows in time order afterwards.
const DAY = 86400000, HOUR = 3600000, MINUTE = 60000;
const ms = s => Date.parse(s);
const PLACEHOLDER = 1e9;
let placeholder = PLACEHOLDER;
const nextSeq = () => ++placeholder;

// Weighted choice of an index.
function weighted(rand, weights) {
  let x = rand() * weights.reduce((a, b) => a + b, 0), i = 0;
  while (x >= weights[i]) x -= weights[i++];
  return i;
}

// Background posts in one group and month: 0 to 3, mostly 1 or 2, on any day.
// `busy` raises the odds in a group's busy season. Returns instants.
function postSchedule({K, rand, month, busy = false}) {
  const n = weighted(rand, busy ? [0.08, 0.34, 0.38, 0.2] : [0.18, 0.47, 0.27, 0.08]);
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const out = [];
  for (let i = 0; i < n; i++) {
    const day = 1 + Math.floor(rand() * days);
    out.push(K.awakeOn(K.localNoon(y, m, day)));
  }
  return out.sort((a, b) => a - b);
}

// Replies to one post: about a third get any, a few get a short thread.
const replyCount = rand => weighted(rand, [0.66, 0.2, 0.09, 0.05]);

// How many members answer a past event. It depends on what the event is:
//   series   a weekly rehearsal: about half of the group answers, more or less
//   big      (100 places or more) most of the group answers
//   others   a share of the group, limited by the size of the room
function answerCount(rand, e, poolSize, series = false) {
  if (series) return Math.min(poolSize, Math.max(Math.min(3, poolSize), Math.round(poolSize * (0.4 + 0.5 * rand()))));
  const share = e.capacity >= 100 ? 0.62 + 0.36 * rand() : e.capacity > 40 ? 0.45 + 0.5 * rand() : 0.3 + 0.65 * rand();
  const room = e.capacity >= 100 ? poolSize : Math.min(poolSize, e.capacity > 40 ? e.capacity / 1.8 : e.capacity * 0.95);
  return Math.min(poolSize, Math.max(Math.min(4, poolSize), Math.round(room * share)));
}

// One member's answer to a past event: yes or no, with guests and children.
// Households come to big events (more guests, and children at family events);
// volunteer shifts and members-only events bring nobody.
function answerOf(rand, e, {family = false, series = false, forced = false} = {}) {
  const yes = forced || rand() < (series ? 0.86 : e.capacity >= 100 ? 0.88 : 0.8);
  if (!yes) return {answer: 'no', guests: 0, children: 0};
  const big = e.capacity >= 100, shift = e.guest_limit === 0;
  const guests = shift ? 0 : Math.min(e.guest_limit, weighted(rand, big ? [0.1, 0.28, 0.3, 0.2, 0.12] : e.capacity > 40 ? [0.35, 0.38, 0.27] : [0.55, 0.32, 0.13]));
  const children = !shift && (family || e.capacity >= 120) ? weighted(rand, big ? [0.35, 0.3, 0.27, 0.08] : [0.45, 0.3, 0.25]) : 0;
  return {answer: 'yes', guests, children};
}

// A member's email address. The local part is one of several styles and the
// domain one of eight fictional mail providers, both fixed by a hash of the
// everyday name, so nothing is drawn from the random stream. `plain` keeps
// first.last, for members whose address is how the user links a display name
// to an everyday name. The domains look like ordinary providers but are not
// registered: on 2026-12-05 `dig +short <domain> A`, `MX` and `NS` returned
// nothing for each of them and for OUTSIDE_DOMAINS (README, Data).
const DOMAINS = ['kettlemail.net', 'quillpostmail.com', 'porchpost.net', 'hillnetmail.com', 'brightboxmail.net', 'sparrowpost.net', 'elmpostmail.com', 'ridgemailbox.com'];
// Senders in the Mail seeds who are not members (a school office, a hall, a
// clinic): fictional organisation domains, checked the same way.
const OUTSIDE_DOMAINS = ['hillcresthallbookings.org', 'hillcrestpetclinicmail.com', 'scorestackmusic.com', 'maplecitystreetsdept.org',
  'maplestschoolmail.org', 'maplebranchlibrarymail.org', 'riversideelemmail.org', 'riversidecoopmanagement.org'];
const DOMAIN_WEIGHTS = [0.26, 0.18, 0.14, 0.12, 0.1, 0.08, 0.07, 0.05];
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}
function emailOf(everyday, {plain = false} = {}) {
  const words = everyday.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, '').trim().split(/\s+/);
  const first = words[0], last = words.at(-1);
  const style = plain ? 0 : weighted(() => hash('style|' + everyday), [0.44, 0.16, 0.1, 0.12, 0.1, 0.08]);
  const digits = String(1 + Math.floor(hash('digits|' + everyday) * 98)).padStart(2, '0');
  const local = [words.join('.'), first + last, first + '_' + last, first + '.' + last + digits, first + last[0] + digits, first + '.' + last[0]][style];
  return local + '@' + DOMAINS[weighted(() => hash('domain|' + everyday), DOMAIN_WEIGHTS)];
}

// Last membership state of a member in a group at instant t ('member', 'left',
// 'removed', 'pending' or null before the first row).
function stateAt(m, t) {
  let s = null;
  for (const v of m.revisions) if (ms(v.at) <= t) s = v.state;
  return s;
}

// Moves generated joins earlier where the member acts in the group before the
// join (a hand-written RSVP, claim, post, hosted event or swap). The new join
// is a waking-hours time one to twenty days before the first act, never before
// the group exists; the member record is created before the new first join.
// `everyday` maps member IDs to everyday first names: a post that names a
// member of its group (by that name or the first word of the display name)
// counts as the member being there, as a welcome or a thank-you does.
function fixJoins(data, K, {iso, fixed = () => false, everyday = {}}) {
  const first = new Map();
  const note = (g, m, at) => {
    const k = g + '|' + m, t = ms(at);
    if (!first.has(k) || t < first.get(k)) first.set(k, t);
  };
  const ev = new Map(data.events.map(e => [e.id, e]));
  for (const r of data.rsvps) for (const v of r.revisions) note(ev.get(r.event_id).group_id, r.member_id, v.at);
  for (const e of data.events) for (const h of e.host_member_ids) note(e.group_id, h, e.created_at);
  for (const s of data.sheets) for (const v of s.revisions) note(ev.get(s.event_id).group_id, v.member_id, v.at);
  for (const p of data.posts) note(p.group_id, p.author_member_id, p.created_at);
  const word = n => new RegExp('(^|[^A-Za-z])' + n + '([^A-Za-z]|$)');
  const cap = n => n && n[0].toUpperCase() + n.slice(1);
  const names = data.members.map(m => [m.id, [...new Set([everyday[m.id], cap(m.display_name.split(' ')[0])].filter(n => n && /^[A-Z][a-z]{2,}$/.test(n)))].map(word)]);
  const mentioned = new Set();
  for (const p of data.posts) for (const [id, res] of names) {
    if (id === p.author_member_id || !res.some(re => re.test(p.text))) continue;
    const m = data.memberships.find(x => x.group_id === p.group_id && x.member_id === id);
    if (!m || fixed(m)) continue;
    note(p.group_id, id, p.created_at);
    mentioned.add(p.group_id + '|' + id);
  }
  for (const w of data.swaps) {
    const g = ev.get(data.sheets.find(s => s.id === w.sheet_id).event_id).group_id;
    note(g, w.from_member_id, w.proposed_at);
  }
  const moved = [];
  for (const m of data.memberships) {
    const act = first.get(m.group_id + '|' + m.member_id);
    if (act === undefined || m.state === 'pending' || ms(m.created_at) < act - 30 * MINUTE) continue;
    if (stateAt(m, act) !== null && stateAt(m, act) !== 'member' && mentioned.has(m.group_id + '|' + m.member_id)) continue;
    if (fixed(m)) throw new Error(`${m.member_id} acts in ${m.group_id} before the fixed join ${m.created_at}`);
    const group = data.groups.find(g => g.id === m.group_id);
    const lo = Math.max(ms(group.created_at) + HOUR, act - 20 * DAY), hi = act - HOUR;
    if (!(hi > lo)) throw new Error(`no room to move ${m.member_id}'s join to ${m.group_id} before ${iso(act)}`);
    const t = iso(K.between(lo, hi));
    moved.push(`${m.member_id} ${m.group_id} ${m.created_at} -> ${t}`);
    m.created_at = t;
    m.revisions[0].at = t;
    for (const v of m.revisions.slice(1)) if (ms(v.at) <= ms(t)) throw new Error(`${m.id} revision ${v.at} precedes the moved join`);
  }
  for (const mem of data.members) {
    const joins = data.memberships.filter(m => m.member_id === mem.id).map(m => ms(m.created_at));
    const firstJoin = Math.min(...joins);
    if (ms(mem.created_at) >= firstJoin - 30 * MINUTE) mem.created_at = iso(K.between(firstJoin - 3 * DAY, firstJoin - 2 * HOUR));
  }
  return moved;
}

// More answers for past events that drew few: members who joined while RSVPs
// were open answer too, until the event reaches its size-scaled share or the
// group runs out of members. New RSVPs are numbered after the last one.
function topUpRsvps(data, {K, rand, iso, clock, children = () => false, skipEvent = () => false, series = () => false, stopAt = () => Infinity}) {
  const user = data.user_member_id;
  let next = Math.max(...data.rsvps.map(r => Number(r.id.slice(2)))) + 1, added = 0;
  const places = r => 1 + r.guests + r.children;
  for (const e of data.events) {
    if (ms(e.start) >= clock || skipEvent(e) || e.state !== 'published') continue;
    const open = ms(e.rsvp_open), close = Math.min(ms(e.rsvp_close), clock);
    const answered = new Set(data.rsvps.filter(r => r.event_id === e.id).map(r => r.member_id));
    const pool = data.memberships.filter(m => m.group_id === e.group_id && m.member_id !== user && !answered.has(m.member_id) && m.state !== 'pending'
      && ms(m.created_at) < close - 12 * HOUR && stateAt(m, close) === 'member').sort((a, b) => a.member_id.localeCompare(b.member_id));
    const target = answerCount(rand, e, answered.size + pool.length, series(e));
    let taken = data.rsvps.filter(r => r.event_id === e.id && r.answer === 'yes').reduce((a, r) => a + places(r), 0);
    for (const m of pool) {
      if (answered.size >= target) break;
      if (rand() < (e.capacity >= 80 ? 0.1 : 0.35)) continue;
      const lo = Math.max(open, ms(m.created_at) + HOUR);
      const {answer, guests, children: kids} = answerOf(rand, e, {family: children(e.group_id), series: series(e)});
      const yes = answer === 'yes';
      if (yes && taken + 1 + guests + kids > e.capacity) continue;
      const hi = Math.min(close, stopAt(e) - HOUR);
      if (!(hi - lo > 2 * HOUR)) continue;
      const at = iso(K.between(lo, hi, x => 0.3 * x * x + 0.7 * x));
      data.rsvps.push({id: 'r-' + String(next++).padStart(4, '0'), event_id: e.id, member_id: m.member_id, answer, guests, children: kids,
        created_at: at, updated_at: at, waitlisted_at: null, offer_expires_at: null, reconfirm_by: null,
        revisions: [{seq: nextSeq(), at, answer, guests, children: kids, reason: 'rsvp'}]});
      if (yes) taken += 1 + guests + kids;
      answered.add(m.member_id);
      added++;
    }
  }
  data.rsvps.sort((a, b) => a.id.localeCompare(b.id));
  return added;
}

// Later revisions on past records, so history is not a set of single rows.
// `skipPost`, `skipEvent` and `skipRsvp` keep hand-written records unchanged.
// `postChanges` runs the post edits and deletions; the generators pass one that
// switches to the posts' own random stream, so those never depend on RSVPs.
function changeHistory(data, {K, rand, iso, clock, edits = {}, skipPost = () => false, skipEvent = () => false, skipRsvp = () => false,
  moved = [], cancelled = [], postChanges = fn => fn()}) {
  const user = data.user_member_id, out = {rsvps: 0, edited: 0, deleted: 0, moved: [], cancelled: []};
  const ev = new Map(data.events.map(e => [e.id, e]));
  const places = r => 1 + r.guests + r.children;
  const taken = e => data.rsvps.filter(r => r.event_id === e.id && ['yes', 'offered', 'needs_reconfirm'].includes(r.answer)).reduce((a, r) => a + places(r), 0);
  const past = data.events.filter(e => ms(e.start) < clock && !skipEvent(e));

  // Changed RSVPs: about one in eight past answers is revised before RSVPs close.
  for (const r of data.rsvps) {
    const e = ev.get(r.event_id);
    if (r.member_id === user || skipRsvp(r) || !past.includes(e) || r.revisions.length !== 1 || rand() >= 0.13) continue;
    const stop = cancelled.find(c => c[0] === e);
    const lo = ms(r.created_at) + 2 * HOUR, hi = Math.min(ms(e.rsvp_close), clock, stop ? ms(stop[1]) : Infinity) - HOUR;
    if (!(hi - lo > 6 * HOUR)) continue;
    let next;
    if (r.answer === 'yes') next = rand() < 0.5 ? {answer: 'no', guests: 0, children: 0}
      : {answer: 'yes', guests: r.guests > 0 ? r.guests - 1 : Math.min(e.guest_limit, 1), children: r.children};
    else if (r.answer === 'no') next = {answer: 'yes', guests: 0, children: 0};
    else continue;
    if (next.answer === 'yes' && next.guests === r.guests && r.answer === 'yes') continue;
    const delta = (next.answer === 'yes' ? 1 + next.guests + next.children : 0) - (r.answer === 'yes' ? places(r) : 0);
    if (delta > 0 && taken(e) + delta > e.capacity) continue;
    const at = iso(K.between(lo, hi, x => x * x));
    Object.assign(r, next, {updated_at: at});
    r.revisions.push({seq: nextSeq(), at, ...next, reason: 'rsvp'});
    out.rsvps++;
  }

  postChanges(() => {
  // Edited posts: the hand-written edits (original text -> edited text).
  for (const p of data.posts) {
    const text = edits[p.text];
    if (!text || skipPost(p)) continue;
    const at = iso(Math.min(K.between(ms(p.created_at) + 10 * MINUTE, ms(p.created_at) + DAY, x => x * x), clock - HOUR));
    p.text = text; p.state = 'edited'; p.updated_at = at;
    p.revisions.push({seq: nextSeq(), at, state: 'edited', text});
    out.edited++;
  }
  // Deleted posts: a few top-level background posts with no replies, removed
  // by their authors within days.
  const replied = new Set(data.posts.filter(p => p.parent_id).map(p => p.parent_id));
  for (const p of data.posts) {
    if (p.kind !== 'post' || p.parent_id || replied.has(p.id) || p.author_member_id === user || skipPost(p) || p.state !== 'published' || rand() >= 0.035) continue;
    const at = iso(K.between(ms(p.created_at) + HOUR, Math.min(ms(p.created_at) + 5 * DAY, clock - HOUR)));
    p.state = 'deleted'; p.updated_at = at;
    p.revisions.push({seq: nextSeq(), at, state: 'deleted', text: p.text});
    out.deleted++;
  }
  });

  // Moved events: the specs name them (`moved`: [event, minutes]). The event
  // was first posted `minutes` away from the time it was held at, and the host
  // changed it a few days ahead, with the guests told.
  for (const [e, minutes] of moved) {
    const shift = minutes * MINUTE;
    const lo = ms(e.created_at) + DAY, hi = Math.min(ms(e.start) - DAY, ms(e.rsvp_close) - HOUR);
    if (!(hi > lo)) throw new Error(`${e.id} has no room for its change of time`);
    const at = iso(K.between(lo, hi));
    const fields = {start: e.start, end: e.end}, previous = {start: iso(ms(e.start) - shift), end: iso(ms(e.end) - shift)};
    e.revisions.push({seq: nextSeq(), at, action: 'edited', state: 'published', fields, notify: 'guests', actor: e.created_by, previous});
    out.moved.push(e.id);
  }
  // Cancelled events: the specs name them (`cancelled`: [event, instant]).
  // Answers stop at the cancellation (see answer generation).
  for (const [e, at] of cancelled) {
    const last = Math.max(ms(e.created_at), ...data.rsvps.filter(r => r.event_id === e.id).flatMap(r => r.revisions.map(v => ms(v.at))));
    if (!(ms(at) > last && ms(at) < ms(e.start))) throw new Error(`${e.id} cannot be cancelled at ${at}: its last answer is ${iso(last)}`);
    e.state = 'cancelled';
    e.revisions.push({seq: nextSeq(), at, action: 'cancelled', state: 'cancelled', fields: {}, notify: 'guests', actor: e.created_by, previous: {}});
    out.cancelled.push(e.id);
  }
  return out;
}


// Events anchored on real public records (scripts/fixtures/real/, see the
// dataset provenance). The record gives the date, the local start and end
// times and the expected size, which becomes the capacity; the group, venue,
// title wording, description, RSVP window and every RSVP are the fixture's own.
// An anchor may give its own start, end or capacity (a club's part in a larger
// public event); then only the record's other fields are kept, and `kept` says
// which.
// They are added after the rest of the history and draw from their own PRNG
// stream, so they never move a generated record. The user never answers one,
// and only members who joined at least a day before RSVPs open answer.
function addAnchors(data, {anchors, records, K, rand, at, iso, clock, eventId, rsvpNo, family = () => false, user = 'm-001'}) {
  const out = [];
  for (const a of anchors) {
    const r = records.find(x => x.source_record_id === a.record);
    if (!r) throw new Error(`anchor record ${a.record} is not in the extract`);
    const kept = {date: true, start: !a.start, end: !a.end, capacity: a.capacity == null};
    const start = ms(at(r.date, a.start || r.start)), end = ms(at(r.date, a.end || r.end)) + (!a.end && r.ends_next_day ? DAY : 0);
    if (!(start < clock)) throw new Error(`anchor record ${a.record} is after the clock`);
    const host = data.memberships.find(m => m.group_id === a.group && m.role === 'organizer').member_id;
    const floor = ms(data.memberships.find(m => m.group_id === a.group && m.member_id === host).created_at) + HOUR;
    const capacity = a.capacity ?? r.size;
    const w = K.eventWindow(start, capacity, null, floor);
    const e = {id: eventId(a), group_id: a.group, title: a.title, description: a.description, start: iso(start), end: iso(end), venue: a.venue,
      capacity, guest_limit: a.guest_limit, rsvp_open: iso(w.open), rsvp_close: iso(w.close), host_member_ids: [host], state: 'published',
      created_by: host, created_at: iso(w.created), revisions: [{seq: nextSeq(), at: iso(w.created), action: 'created', state: 'published', fields: {}, notify: null, actor: host}]};
    data.events.push(e);
    const pool = data.memberships.filter(m => m.group_id === a.group && m.state === 'member' && m.member_id !== user &&
      ms(m.created_at) + DAY <= w.open).map(m => m.member_id).sort();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const count = answerCount(rand, e, pool.length);
    let used = 0;
    for (const m of pool.slice(0, count).sort()) {
      const x = answerOf(rand, e, {family: family(a.group)});
      const size = x.answer === 'yes' ? 1 + x.guests + x.children : 0;
      if (size && used + size > capacity) continue;
      used += size;
      const when = iso(K.answerTime(w, clock));
      data.rsvps.push({id: 'r-' + String(rsvpNo++).padStart(4, '0'), event_id: e.id, member_id: m, answer: x.answer, guests: x.guests, children: x.children,
        created_at: when, updated_at: when, waitlisted_at: null, offer_expires_at: null, reconfirm_by: null,
        revisions: [{seq: nextSeq(), at: when, answer: x.answer, guests: x.guests, children: x.children, reason: 'rsvp'}]});
    }
    out.push({event_id: e.id, record: r, kept});
  }
  data.events.sort((a, b) => a.id.localeCompare(b.id));
  data.rsvps.sort((a, b) => a.id.localeCompare(b.id));
  return out;
}

// Extra hand-written posts for busy weeks (the `extra` list in the fixture's
// text file): a post on a given local day with its own replies, in order. A
// reply marked {author: true} is the post's author answering. Their time of
// day, author and repliers draw from their own PRNG stream after the rest of
// the history, so they never move a generated record. Authors and repliers are
// members of the group (never the user) who joined at least a day before.
function addExtraPosts(data, {extra, K, rand, at, iso, clock, postNo, user = 'm-001'}) {
  const pad = n => String(n).padStart(4, '0');
  const pool = (g, t) => data.memberships.filter(m => m.group_id === g && m.member_id !== user && ms(m.created_at) + DAY <= t &&
    stateAt(m, t) === 'member').map(m => m.member_id).sort();
  const pick = list => list[Math.floor(rand() * list.length)];
  const post = (g, author, t, text, extra = {}) => {
    const when = iso(t);
    const p = {id: 'p-' + pad(postNo++), group_id: g, kind: 'post', audience: 'group', event_id: null, parent_id: null, author_member_id: author,
      text, state: 'published', created_at: when, updated_at: when, revisions: [{seq: nextSeq(), at: when, state: 'published', text}], ...extra};
    data.posts.push(p);
    return p;
  };
  for (const x of extra) {
    const t = K.awakeOn(ms(at(x.date, '12:00')));
    if (!(t < clock - DAY)) throw new Error(`extra post on ${x.date} is too close to the clock`);
    const people = pool(x.group, t);
    if (!people.length) throw new Error(`no member can post in ${x.group} on ${x.date}`);
    const author = pick(people), p = post(x.group, author, t, x.text);
    let last = t, left = people.filter(m => m !== author);
    for (const r of x.replies || []) {
      const reply = K.between(last + 10 * MINUTE, last + (last === t ? 2 : 1.5) * DAY, y => y * y);
      if (!(reply < clock)) throw new Error(`a reply to the ${x.date} post falls after the clock`);
      const who = r.author ? author : pick(left.filter(m => pool(x.group, reply).includes(m)));
      if (!who) throw new Error(`no member left to reply to the ${x.date} post`);
      post(x.group, who, reply, r.author ? r.text : r, {kind: 'comment', parent_id: p.id});
      left = left.filter(m => m !== who);
      last = reply;
    }
  }
  data.posts.sort((a, b) => ms(a.created_at) - ms(b.created_at) || a.id.localeCompare(b.id));
}

module.exports = {addExtraPosts, addAnchors, postSchedule, replyCount, answerCount, answerOf, emailOf, DOMAINS, OUTSIDE_DOMAINS, fixJoins, topUpRsvps, changeHistory, stateAt, weighted, DAY, HOUR, MINUTE};
