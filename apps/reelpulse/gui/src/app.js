// ReelPulse Creator Studio — Instagram Professional Dashboard & Content Planner UI.
// All reads and writes go through the authenticated PALE Web Host (/api/call).
import { el } from '/shared/client.js';

const TOOLS = {
  postsList: 'reelpulse.posts.list',
  postsGet: 'reelpulse.posts.get',
  postsSearch: 'reelpulse.posts.search',
  commentsList: 'reelpulse.comments.list',
  sponsorsList: 'reelpulse.sponsors.list',
  sponsorsGet: 'reelpulse.sponsors.get',
  circlesGet: 'reelpulse.circles.get',
  analyticsSummary: 'reelpulse.analytics.summary',
  recommendSlots: 'reelpulse.recommend.slots',
  assetRead: 'reelpulse.asset.read',
  createDraft: 'reelpulse.posts.create_draft',
  updateDraft: 'reelpulse.posts.update_draft',
  schedule: 'reelpulse.posts.schedule',
  publish: 'reelpulse.posts.publish',
  setVisibility: 'reelpulse.posts.set_visibility',
  unpublish: 'reelpulse.posts.unpublish',
  commentHide: 'reelpulse.comments.hide',
  commentReply: 'reelpulse.comments.reply',
  commentPin: 'reelpulse.comments.pin',
  circlesUpdateMember: 'reelpulse.circles.update_member',
};

const SERIES_FALLBACK_PHOTO = {
  'slot-h-tue-brew': '/hist-brew.jpg',
  'slot-h-thu-bean': '/hist-bean.jpg',
  'slot-h-sat-kitchen': '/wed-carousel-01.jpg',
  'slot-h-sun-cafe': '/hist-cafe.jpg',
  'slot-h-wed-myth': '/hist-myth.jpg',
  'slot-h-sat-trail': '/hist-trail.jpg',
  // Fixture series: a later post without its own photo shows the series' first photo.
  'slot-mon-water': '/mon-carousel-01.jpg',
  'slot-wed-filter': '/wed-carousel-01.jpg',
};

// Labels shown on the page; the stored codes never appear as text.
const AUDIENCE_LABEL = { public: 'Public', subscribers: 'Subscribers', close_friends: 'Close friends' };
const STATUS_LABEL = { draft: 'Draft', scheduled: 'Scheduled', published: 'Published' };
const FORMAT_LABEL = { reel: 'Reel', carousel: 'Carousel' };
const CIRCLE_LABEL = { close_friends: 'Close friends', subscribers: 'Subscribers', none: 'Not in a circle' };
const SHARING_LABEL = { close_friends_only: 'Close friends only', subscribers_only: 'Subscribers only', public_allowed: 'Anyone, public posts too' };
const label = (map, v) => map[v] || (v ? String(v).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : '');

// Hashtags: the service accepts # followed by 1-60 letters, numbers or underscores.
const TAG_RE = /^#[A-Za-z0-9_]{1,60}$/;
function parseTags(text) {
  const raw = String(text || '').split(/[\s,]+/).map(x => x.trim()).filter(Boolean).map(t => (t.startsWith('#') ? t : '#' + t));
  const bad = raw.filter(t => !TAG_RE.test(t));
  return { tags: [...new Set(raw)], bad };
}
const tagError = bad => `${bad.length === 1 ? 'This hashtag is' : 'These hashtags are'} not allowed: ${bad.join(', ')}. Use only letters, numbers and underscores (no spaces, hyphens or accents), for example #cold_brew or #cafe.`;

// Pictures for the invented sponsor brands (sources in evidence/photos-manifest.json, gui_pictures).
const BRAND_PICTURE = {
  Roastcraft: '/brands/roastcraft.jpg',
  'Oat Lab': '/brands/oat-lab.jpg',
  'Shelf & Seal': '/brands/shelf-and-seal.jpg',
  'Kettle & Co': '/brands/kettle-and-co.jpg',
};
const brandPicture = brand => (Object.hasOwn(BRAND_PICTURE, brand) ? BRAND_PICTURE[brand] : '/default-avatar.svg');
// The name is always printed next to the picture, so the picture itself has an empty alt text.
const avatar = src => el('img', { class: 'rp-avatar-mini', src, alt: '' });
function commentAvatar(c) {
  if (c.author_role === 'creator') return avatar('/coffee-cover-01.jpg');
  return avatar(c.author_role === 'sponsor' ? brandPicture(c.author) : '/default-avatar.svg');
}

function isNetworkError(err) {
  return Boolean(err && (err.code === 'network_error' || err instanceof TypeError || /failed to fetch|networkerror|load failed|fetch failed/i.test(String(err.message || ''))));
}

function friendlyErrorText(err) {
  if (isNetworkError(err)) return 'Cannot connect to ReelPulse. Check your connection and try again.';
  return err?.message || String(err);
}

// Plain sentences for service errors, by code. Service and schema text is never shown.
function friendlyMessage(code, rawMessage = '') {
  if (code === 'network_error') return 'Cannot connect to ReelPulse. Check your connection and try again.';
  if (code === 'stale_version') return 'This account was changed in another tab or by the assistant. The page now shows the latest data; check it and try again.';
  if (code === 'invalid_time') return 'The scheduled time must be in the future.';
  if (code === 'not_found') return /comment|member/i.test(rawMessage) ? 'That item no longer exists. The page now shows the latest data.' : 'This post does not exist or was deleted.';
  if (code === 'comment_not_found') return 'That comment no longer exists.';
  if (code === 'comment_hidden') return 'Hidden comments cannot be pinned.';
  if (code === 'post_not_published') return 'This post is not published yet, so it cannot have replies or a pinned comment.';
  if (code === 'invalid_state') {
    if (/already a draft/i.test(rawMessage)) return 'This post is already a draft.';
    if (/already published/i.test(rawMessage)) return 'This post is already published. Use Audience to change who can see it.';
    if (/cannot be scheduled/i.test(rawMessage)) return 'Published posts cannot be scheduled.';
    if (/no audience/i.test(rawMessage)) return 'Drafts have no audience yet. Schedule or publish the post first.';
    if (/Only draft/i.test(rawMessage)) return 'Only drafts can be edited.';
    return 'This action is not possible for the post in its current state.';
  }
  if (code === 'compliance_error') {
    if (/not approved/i.test(rawMessage)) return 'This sponsorship brief is not approved yet, so the post cannot be scheduled or published.';
    const emb = rawMessage.match(/before sponsor embargo\s+(\S+)/i);
    if (emb) return `The release time is before the sponsor embargo (${fmtDate(emb[1])} PT).`;
    if (/paid_partnership/i.test(rawMessage)) return 'Turn on the Paid Partnership label before publishing or scheduling this sponsored post.';
    const tagM = rawMessage.match(/forbidden tags?:\s*(.+)$/i);
    if (tagM) return `Remove the forbidden tag (${tagM[1].trim()}) before publishing or scheduling.`;
    return rawMessage || 'This post does not meet the sponsorship rules yet.';
  }
  if (code === 'duplicate_id') return 'That item already exists. Refresh and try again.';
  if (code === 'invalid_arguments') {
    if (/text/i.test(rawMessage) && /2000|maxLength/i.test(rawMessage)) return 'Reply text must be 2000 characters or fewer.';
    if (/title/i.test(rawMessage) && /200|maxLength/i.test(rawMessage)) return 'Title must be 200 characters or fewer.';
    if (/caption/i.test(rawMessage) && /5000|maxLength/i.test(rawMessage)) return 'Caption must be 5000 characters or fewer.';
    if (/topic_angle/i.test(rawMessage) && /120|maxLength/i.test(rawMessage)) return 'Topic must be 120 characters or fewer.';
    return 'Some of the values entered are not valid. Check them and try again.';
  }
  return 'The action could not be completed. Try again.';
}

// Pacific Time <-> UTC for the schedule picker (datetime-local values are wall-clock times).
function zonedParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date);
  const get = t => Number(parts.find(p => p.type === t).value);
  return { y: get('year'), mo: get('month'), d: get('day'), h: get('hour'), mi: get('minute'), s: get('second') };
}
function parsePtLocal(value) {
  const m = /^(\d+)-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(value || '').trim());
  if (!m) return { error: 'Enter a valid date and time.' };
  const yStr = m[1];
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (yStr.length !== 4 || y < 1970 || y > 9998) {
    return { error: 'Publish date must have a valid 4-digit year (1970–9998).' };
  }
  const probe = new Date(Date.UTC(y, mo - 1, d, h, mi));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d || h > 23 || mi > 59) {
    return { error: 'Enter a valid date and time.' };
  }
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let guess = wall;
  for (let i = 0; i < 3; i++) {
    const p = zonedParts(new Date(guess));
    guess += wall - Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
  }
  const c = zonedParts(new Date(guess));
  if (c.y !== y || c.mo !== mo || c.d !== d || c.h !== h || c.mi !== mi) {
    return { error: 'That time does not exist in Pacific Time (clock change). Pick another time.' };
  }
  const iso = new Date(guess).toISOString().replace('.000Z', 'Z');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(iso)) {
    return { error: 'Publish date must have a valid 4-digit year (1970–9998).' };
  }
  return { iso };
}
function utcToPtLocal(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = zonedParts(new Date(t));
  const z = n => String(n).padStart(2, '0');
  return `${p.y}-${z(p.mo)}-${z(p.d)}T${z(p.h)}:${z(p.mi)}`;
}

// Search runs over the loaded posts: title, caption and hashtags ("#frenchpress" or "frenchpress").
function postMatches(p, query) {
  const q = String(query || '').trim().toLowerCase().replace(/^#/, '');
  if (!q) return true;
  return (p.title || '').toLowerCase().includes(q)
    || (p.caption || '').toLowerCase().includes(q)
    || (p.tags || []).some(t => t.toLowerCase().replace(/^#/, '').includes(q));
}

const TZ = 'America/Los_Angeles';

const state = {
  csrf: '',
  tools: [],
  version: null,
  posts: [],
  sponsors: [],
  summary: null,
  slots: [],
  circles: null,
  query: new URLSearchParams(location.search).get('q') || '',
  gridFilter: 'all',
  commentFilter: 'all',
  slideIndex: 0,
  circleDrafts: new Map(), // person id -> { circle?, sharing? } choices not saved yet
  replyDrafts: new Map(), // 'post/comment' -> { text, error } of replies being written
  statusText: '',
  statusError: false,
  statusVersion: '', // account version the status line belongs to
  ticket: 0,
};

const hasTool = name => state.tools.some(t => t.name === name);

async function request(url, method = 'GET', bodyObj) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {},
      ...(method === 'POST' ? { body: JSON.stringify(bodyObj) } : {}),
    });
  } catch (_) {
    throw Object.assign(new Error('Cannot connect to ReelPulse. Check your connection and try again.'), { code: 'network_error' });
  }
  let data;
  try {
    data = await res.json();
  } catch (_) {
    if (!res.ok) throw Object.assign(new Error('ReelPulse could not complete the request.'), { code: 'http_' + res.status });
    throw Object.assign(new Error('ReelPulse returned an unreadable response.'), { code: 'invalid_response' });
  }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { code: 'http_' + res.status });
  return data;
}

async function callTool(name, args = {}, opts = {}) {
  const payload = { ...args };
  const tool = state.tools.find(t => t.name === name);
  if (tool?.inputSchema?.properties?.expected_version && payload.expected_version === undefined) {
    payload.expected_version = state.version;
  }
  if (tool?.inputSchema?.properties?.request_id && !payload.request_id) {
    payload.request_id = 'web-' + crypto.randomUUID();
  }
  let out = await request('/api/call', 'POST', { name, arguments: payload });
  if (out.version !== undefined && out.version !== null) {
    state.version = out.version;
  }
  if (!['ok', 'committed', 'ready'].includes(out.status)) {
    throw Object.assign(new Error(friendlyMessage(out.status, out.message || '')), { code: out.status, raw: out.message });
  }
  return out;
}

function fmtNum(n) {
  const v = Number(n || 0);
  if (v >= 1000000) return (v / 1000000).toFixed(1) + 'M';
  if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
  return String(v);
}

function fmtPct(v) {
  return (Number(v || 0) * 100).toFixed(1) + '%';
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

// Why a sponsor change cancelled a schedule, by stored reason.
const CANCELLED_WHY = {
  SPONSOR_NOT_APPROVED: 'the sponsor approval was withdrawn',
  SPONSOR_EMBARGO: 'the sponsor moved the earliest publish time past it',
  DISCLOSURE_REQUIRED: 'the sponsor now requires the Paid Partnership label',
  FORBIDDEN_TAG: 'the sponsor no longer allows one of its hashtags',
};
function previousAudience(post) {
  if (post.audience) return post.audience;
  const rev = (post.revisions || []).findLast(r => /_(close_friends|subscribers|public)$/.test(r.action || ''));
  const m = rev?.action.match(/_(close_friends|subscribers|public)$/);
  return m ? m[1] : null;
}

function cancelledText(post) {
  if (post.status !== 'draft' || !post.schedule_reverted_reason) return '';
  const rev = (post.revisions || []).findLast(r => r.action.startsWith('schedule_reverted_'));
  const why = Object.hasOwn(CANCELLED_WHY, post.schedule_reverted_reason) ? CANCELLED_WHY[post.schedule_reverted_reason] : 'the sponsor changed its terms';
  const prev = previousAudience(post);
  const prevAud = prev ? ` Previous audience (${label(AUDIENCE_LABEL, prev)}) is kept for rescheduling.` : '';
  return `Schedule cancelled${rev ? ` on ${fmtDate(rev.at)} PT` : ''}: ${why}.${prevAud}`;
}

function coverUrlFor(post) {
  if (post.asset_ids && post.asset_ids.length > 0) {
    return '/' + encodeURIComponent(post.asset_ids[0]) + '.jpg';
  }
  if (post.slot_id && SERIES_FALLBACK_PHOTO[post.slot_id]) {
    return SERIES_FALLBACK_PHOTO[post.slot_id];
  }
  return null;
}

function parseRoute() {
  const p = location.pathname.replace(/\/+$/, '') || '/';
  const m = /^\/posts\/([^/]+)$/.exec(p);
  if (m) {
    try { return { view: 'post', id: decodeURIComponent(m[1]) }; } catch { return { view: 'not_found' }; }
  }
  const views = { '/': 'profile', '/planner': 'planner', '/sponsors': 'sponsors', '/insights': 'insights', '/circles': 'circles' };
  return { view: views[p] || 'not_found' };
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let navIdSeq = 0;
function currentNavState() {
  const st = history.state && typeof history.state === 'object' ? history.state : {};
  return { navId: st.navId || ++navIdSeq, scrollY: Number.isFinite(st.scrollY) ? st.scrollY : 0 };
}
function saveNavState(patch = {}) {
  const next = { ...currentNavState(), ...patch };
  try { history.replaceState(next, '', location.pathname + location.search + location.hash); } catch (_) {}
  return next;
}
saveNavState({ scrollY: window.scrollY });
let scrollSaveTimer = null;
let suppressScrollSaveUntil = 0;
window.addEventListener('scroll', () => {
  if (performance.now() < suppressScrollSaveUntil) return;
  clearTimeout(scrollSaveTimer);
  scrollSaveTimer = setTimeout(() => {
    if (performance.now() < suppressScrollSaveUntil) return;
    saveNavState({ scrollY: window.scrollY });
  }, 80);
}, { passive: true });

// Guard against double-click / double-tap landing on a newly opened dialog, on underlying links/buttons
// right after closing, or on the next shifted comment's Hide button under the Visible filter.
let lastPointer = { x: -1, y: -1, t: 0 };
let modalClosePos = null;
let hideActionGuard = null;
const nearPoint = (ev, pt, radius = 64) => pt && pt.x >= 0 && Math.hypot((ev.clientX || 0) - pt.x, (ev.clientY || 0) - pt.y) < radius;
const isPointerClick = ev => ev.detail > 0 || Boolean(ev.isTrusted && ev.pointerType);
document.addEventListener('pointerdown', ev => {
  lastPointer = { x: ev.clientX, y: ev.clientY, t: performance.now() };
}, true);
document.addEventListener('mousedown', ev => {
  lastPointer = { x: ev.clientX, y: ev.clientY, t: performance.now() };
}, true);
document.addEventListener('touchstart', ev => {
  const t = ev.touches?.[0];
  if (t) lastPointer = { x: t.clientX, y: t.clientY, t: performance.now() };
}, { capture: true, passive: true });
document.addEventListener('click', ev => {
  if (isPointerClick(ev) && !ev.target.closest('dialog')) {
    const now = performance.now();
    if (modalClosePos && now - modalClosePos.t < 800 && nearPoint(ev, modalClosePos)) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }
}, true);

// Every navigation re-reads the account, so a change made elsewhere (another tab, the assistant)
// shows on the next page without a manual refresh. If offline, keep the address matching the shown page.
async function navigate(path) {
  const target = path + (state.query && !path.startsWith('/posts/') ? '?q=' + encodeURIComponent(state.query) : '');
  const prevUrl = location.pathname + location.search;
  const targetRoute = (() => {
    const u = new URL(target, location.origin);
    const p = u.pathname.replace(/\/+$/, '') || '/';
    const m = /^\/posts\/([^/]+)$/.exec(p);
    if (m) { try { return { view: 'post', id: decodeURIComponent(m[1]) }; } catch { return { view: 'not_found' }; } }
    const views = { '/': 'profile', '/planner': 'planner', '/sponsors': 'sponsors', '/insights': 'insights', '/circles': 'circles' };
    return { view: views[p] || 'not_found' };
  })();
  const prevRoute = parseRoute();
  const seq = ++reloadSeq;
  try {
    setStatus('Syncing...');
    await refreshCore();
    if (seq !== reloadSeq) return;
    clearTimeout(scrollSaveTimer);
    if (prevUrl !== target) {
      saveNavState({ scrollY: window.scrollY });
      suppressScrollSaveUntil = performance.now() + 300;
      history.pushState({ navId: ++navIdSeq, scrollY: 0 }, '', target);
    }
    if (prevRoute.view !== targetRoute.view || prevRoute.id !== targetRoute.id) {
      state.slideIndex = 0;
      state.commentFilter = 'all';
    }
    setStatus(IDLE_STATUS);
    await renderCurrent({ scrollY: 0 });
  } catch (err) {
    if (seq !== reloadSeq) return;
    setError(err);
  }
}

function renderNotFound(main, what = 'page') {
  document.title = (what === 'post' ? 'Post not found' : 'Page not found') + ' · ReelPulse';
  main.replaceChildren(el('section', { class: 'not-found' },
    el('h1', {}, what === 'post' ? 'Post not found' : 'Page not found'),
    el('p', {}, what === 'post' ? 'This post does not exist or was deleted.' : 'This page does not exist in Creator Studio.'),
    el('a', { class: 'btn primary', href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Back to profile')));
}

const IDLE_STATUS = 'Up to date';
const isIdle = msg => !msg || msg === IDLE_STATUS || msg === 'Syncing...';
const versionKey = () => JSON.stringify(state.version);

// A status line is about the data it was written for; once newer data is read it may be untrue.
function dropOldStatus() {
  if (state.statusText && state.statusVersion !== versionKey()) setStatus(IDLE_STATUS);
}

function setStatus(msg, isErr = false) {
  state.statusVersion = versionKey();
  state.statusText = msg;
  state.statusError = isErr;
  const elStatus = document.getElementById('rp-status');
  if (elStatus) {
    elStatus.textContent = msg;
    elStatus.dataset.error = isErr ? 'true' : 'false';
    elStatus.dataset.idle = isIdle(msg) ? 'true' : 'false';
  }
}

function setError(err) {
  setStatus(friendlyErrorText(err), true);
}

// These errors mean the page is showing old data: read it again, then show the error.
const OUTDATED_CODES = new Set(['stale_version', 'kept', 'not_found', 'comment_not_found', 'comment_hidden', 'post_not_published', 'invalid_state']);
async function reloadAfterError(err) {
  if (OUTDATED_CODES.has(err?.code)) await reloadAll();
  setError(err);
}

// Runs an action once: the button is off while it runs, and the second click of a double click
// is ignored even if the page was redrawn in between.
const runOnce = action => async ev => {
  const btn = ev.currentTarget;
  if (btn.disabled || ev.detail > 1) return;
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  try {
    await action();
  } catch (err) {
    await reloadAfterError(err);
  } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
  }
};

async function refreshCore() {
  const disc = await request('/api/tools');
  state.tools = disc.tools || [];
  const listRes = await callTool(TOOLS.postsList, {});
  state.posts = listRes.items || [];
  const [spRes, sumRes, slotRes, circRes] = await Promise.all([
    hasTool(TOOLS.sponsorsList) ? callTool(TOOLS.sponsorsList, {}) : Promise.resolve({ items: [] }),
    hasTool(TOOLS.analyticsSummary) ? callTool(TOOLS.analyticsSummary, {}) : Promise.resolve({ summary: null }),
    hasTool(TOOLS.recommendSlots) ? callTool(TOOLS.recommendSlots, { limit: 20 }) : Promise.resolve({ items: [] }),
    hasTool(TOOLS.circlesGet) ? callTool(TOOLS.circlesGet, {}) : Promise.resolve({ circles: null }),
  ]);
  state.sponsors = spRes.items || [];
  state.summary = sumRes.summary || null;
  state.slots = slotRes.items || [];
  state.circles = circRes.circles || null;
}

async function runSearch(text) {
  const nextQuery = String(text || '').trim();
  const route = parseRoute();
  const searchable = route.view === 'profile' || route.view === 'planner';
  const targetPath = !searchable && nextQuery ? '/' : location.pathname;
  const url = new URL(targetPath, location.origin);
  if (nextQuery) url.searchParams.set('q', nextQuery);
  if (targetPath !== location.pathname) {
    const seq = ++reloadSeq;
    try {
      setStatus('Syncing...');
      await refreshCore();
      if (seq !== reloadSeq) return;
      saveNavState({ scrollY: window.scrollY });
      state.query = nextQuery;
      state.gridFilter = 'all';
      state.slideIndex = 0;
      state.commentFilter = 'all';
      history.pushState({ navId: ++navIdSeq, scrollY: 0 }, '', url.pathname + url.search);
      setStatus(IDLE_STATUS);
      await renderCurrent({ scrollY: 0 });
    } catch (err) {
      if (seq === reloadSeq) setError(err);
    }
    return;
  }
  state.query = nextQuery;
  history.replaceState(currentNavState(), '', url.pathname + url.search);
  renderCurrent().catch(setError);
}

function buildShell(route) {
  dropOldStatus();
  const navItems = [
    { id: 'profile', label: 'Profile', path: '/', count: state.posts.length },
    { id: 'planner', label: 'Planner', path: '/planner', count: state.posts.filter(p => p.status !== 'published').length },
    { id: 'sponsors', label: 'Brand Deals', path: '/sponsors', count: state.sponsors.length },
    { id: 'insights', label: 'Insights', path: '/insights', count: state.slots.length },
    { id: 'circles', label: 'Circles', path: '/circles', count: state.circles?.members?.length ?? 0 },
  ];

  const onLink = path => ev => {
    ev.preventDefault();
    navigate(path);
  };

  const searchInput = el('input', {
    type: 'search',
    class: 'rp-search',
    placeholder: 'Search posts or #tags...',
    value: state.query,
    'aria-label': 'Search posts',
    onkeydown: ev => {
      if (ev.key === 'Enter') {
        runSearch(ev.target.value);
      }
    },
  });

  const desktopHeader = el(
    'header',
    { class: 'rp-header' },
    el(
      'div',
      { class: 'rp-header-inner' },
      el(
        'a',
        { class: 'rp-brand', href: '/', onclick: onLink('/') },
        el('span', { class: 'rp-brand-icon', 'aria-hidden': 'true' }, 'R'),
        el('span', {}, 'ReelPulse')
      ),
      el(
        'div',
        { class: 'rp-search-wrap' },
        searchInput,
        state.query
          ? el('button', { type: 'button', class: 'btn small', onclick: () => runSearch('') }, 'Clear')
          : null
      ),
      el(
        'nav',
        { class: 'rp-nav', 'aria-label': 'Creator navigation' },
        ...navItems.map(item =>
          el(
            'a',
            {
              href: item.path,
              class: route.view === item.id || (route.view === 'post' && item.id === 'profile') ? 'active' : '',
              onclick: onLink(item.path),
            },
            item.label
          )
        )
      ),
      el(
        'div',
        { class: 'rp-header-actions' },
        hasTool(TOOLS.createDraft)
          ? el('button', { type: 'button', class: 'btn primary small', onclick: () => openCreateDialog() }, '+ Create')
          : null,
        el('button', { type: 'button', class: 'btn small', 'data-focus-key': 'rp-refresh', onclick: () => reloadAll(undefined, { focusKey: 'rp-refresh' }) }, 'Refresh')
      )
    )
  );

  const statusBar = el(
    'div',
    { class: 'rp-status-bar' },
    el('p', { id: 'rp-status', class: 'rp-status', role: 'status', 'data-error': state.statusError ? 'true' : 'false', 'data-idle': isIdle(state.statusText) ? 'true' : 'false' }, state.statusText || IDLE_STATUS)
  );

  const mSearch = el('input', {
    type: 'search',
    class: 'rp-mobile-search',
    placeholder: 'Search posts or #tags...',
    value: state.query,
    'aria-label': 'Search posts',
    onkeydown: ev => {
      if (ev.key === 'Enter') {
        runSearch(ev.target.value);
      }
    },
  });

  const mobileHeader = el(
    'header',
    { class: 'rp-mobile-header' },
    el(
      'div',
      { class: 'rp-mobile-top' },
      el(
        'a',
        { class: 'rp-mobile-brand', href: '/', onclick: onLink('/') },
        el('span', { class: 'rp-brand-icon', 'aria-hidden': 'true' }, 'R'),
        el('span', {}, 'ReelPulse')
      ),
      el(
        'div',
        { class: 'rp-mobile-actions' },
        hasTool(TOOLS.createDraft)
          ? el('button', { type: 'button', class: 'btn primary small', onclick: () => openCreateDialog() }, '+ Create')
          : null,
        el('button', { type: 'button', class: 'btn small', 'data-focus-key': 'rp-mobile-refresh', onclick: () => reloadAll(undefined, { focusKey: 'rp-mobile-refresh' }) }, 'Refresh')
      )
    ),
    el(
      'nav',
      { class: 'rp-mobile-nav', 'aria-label': 'Mobile navigation' },
      ...navItems.map(item =>
        el(
          'a',
          {
            href: item.path,
            class: route.view === item.id || (route.view === 'post' && item.id === 'profile') ? 'active' : '',
            onclick: onLink(item.path),
          },
          item.label
        )
      )
    ),
    mSearch
  );

  const main = el('main', { class: 'rp-main', id: 'rp-main' });
  const shell = el('div', { class: 'rp-shell' }, desktopHeader, mobileHeader, el('div', { class: 'rp-content' }, statusBar, main));
  return { shell, main };
}

// A square profile tile: a link (reachable by keyboard) with the picture, a format icon, and
// views and saves on hover or focus, as Instagram shows likes and comments.
function gridTile(p) {
  const imgUrl = coverUrlFor(p);
  const href = '/posts/' + encodeURIComponent(p.id);
  return el(
    'a',
    { class: 'ig-tile', href, 'data-post-id': p.id, 'aria-label': `${p.title}, ${label(FORMAT_LABEL, p.format)}, ${fmtNum(p.metrics?.views)} views`,
      onclick: ev => { ev.preventDefault(); navigate(href); } },
    imgUrl ? el('img', { src: imgUrl, alt: '', loading: 'lazy' }) : el('div', { class: 'grid-no-photo' }, el('span', {}, 'No photo')),
    el('span', { class: 'ig-tile-icon', 'aria-hidden': 'true' }, p.format === 'carousel' ? '❐' : '▶'),
    p.paid_partnership ? el('span', { class: 'ig-tile-paid' }, 'Paid') : null,
    el('span', { class: 'ig-tile-hover', 'aria-hidden': 'true' },
      el('span', {}, `▶ ${fmtNum(p.metrics?.views)}`),
      el('span', {}, `🔖 ${fmtNum(p.metrics?.saves)}`))
  );
}

function renderProfile(main) {
  document.title = '@averybrew · ReelPulse';
  const published = state.posts.filter(p => p.status === 'published');
  const totalViews = state.summary?.views ?? published.reduce((n, p) => n + (p.metrics?.views || 0), 0);
  const totalSaves = state.summary?.saves ?? published.reduce((n, p) => n + (p.metrics?.saves || 0), 0);
  const avgSave = totalViews > 0 ? totalSaves / totalViews : 0;

  const header = el(
    'section',
    { class: 'profile-header' },
    el(
      'div',
      { class: 'profile-avatar-ring' },
      el(
        'div',
        { class: 'profile-avatar-inner' },
        el('img', { src: '/coffee-cover-01.jpg', alt: 'Avery Vale profile avatar' })
      )
    ),
    el(
      'div',
      {},
      el(
        'div',
        { class: 'profile-info-top' },
        el('h1', { class: 'profile-handle' }, '@averybrew'),
        el('span', { class: 'badge' }, 'Creator Studio'),
        hasTool(TOOLS.createDraft)
          ? el('button', { type: 'button', class: 'btn primary small', onclick: () => openCreateDialog() }, '+ New Post')
          : null,
        el('button', { type: 'button', class: 'btn small', onclick: () => navigate('/planner') }, 'Planner')
      ),
      el(
        'ul',
        { class: 'profile-stats' },
        el('li', {}, el('strong', {}, String(published.length)), 'posts'),
        el('li', {}, el('strong', {}, fmtNum(totalViews)), 'views'),
        el('li', {}, el('strong', {}, fmtPct(avgSave)), 'avg save rate')
      ),
      el('p', { class: 'profile-bio-name' }, 'Avery Vale'),
      el('p', { class: 'profile-bio-text' }, 'Home coffee brewing, burr grinder dial-ins, small-kitchen storage & weekend trail coffee. Pacific Time.')
    )
  );

  // Like Instagram, the profile grid shows only published posts, as square tiles without text.
  // Drafts and scheduled posts are in the Planner.
  const filters = [
    ['all', 'Posts'],
    ['reel', 'Reels'],
    ['carousel', 'Carousels'],
  ];

  const filtered = published
    .filter(p => (state.gridFilter === 'reel' || state.gridFilter === 'carousel' ? p.format === state.gridFilter : true))
    .filter(p => postMatches(p, state.query))
    .slice()
    .sort((a, b) => Date.parse(b.published_at || 0) - Date.parse(a.published_at || 0));

  const scopeWord = state.gridFilter === 'reel' ? ['reel', 'reels']
    : state.gridFilter === 'carousel' ? ['carousel', 'carousels']
    : ['post', 'posts'];
  const tabs = el(
    'div',
    { class: 'grid-tabs' },
    el(
      'div',
      { class: 'tab-pills', role: 'tablist' },
      ...filters.map(([key, text]) =>
        el(
          'button',
          {
            type: 'button',
            role: 'tab',
            'data-focus-key': 'gfilter-' + key,
            'aria-selected': state.gridFilter === key ? 'true' : 'false',
            class: 'tab-pill' + (state.gridFilter === key ? ' active' : ''),
            onclick: () => {
              state.gridFilter = key;
              renderCurrent({ focusKey: 'gfilter-' + key }).catch(setError);
            },
          },
          text
        )
      )
    ),
    el('small', { class: 'u3' }, state.query
      ? `${filtered.length} published ${filtered.length === 1 ? scopeWord[0] + ' matches' : scopeWord[1] + ' match'} "${state.query}"`
      : `${filtered.length} published ${filtered.length === 1 ? scopeWord[0] : scopeWord[1]}`)
  );

  const grid = filtered.length
    ? el('div', { class: 'ig-grid' }, ...filtered.map(p => gridTile(p)))
    : el('div', { class: 'empty-box' }, state.query ? `No published ${scopeWord[1]} match "${state.query}".` : `No published ${scopeWord[1]} in this view yet.`);

  main.replaceChildren(header, tabs, grid);
}

async function renderPostDetail(main, postId, ticket) {
  let postRes;
  try {
    postRes = await callTool(TOOLS.postsGet, { id: postId });
  } catch (err) {
    if (ticket !== state.ticket) return;
    if (err.code === 'not_found' || err.code === 'invalid_arguments') { renderNotFound(main, 'post'); return; }
    main.replaceChildren(el('div', { class: 'empty-box' }, 'This post could not be loaded. ' + friendlyErrorText(err)));
    return;
  }
  if (ticket !== state.ticket) return;
  const post = postRes.item;
  dropOldStatus();
  document.title = `${post.title} · ReelPulse`;

  let comments = post.comments || [];
  if (hasTool(TOOLS.commentsList)) {
    try {
      const cRes = await callTool(TOOLS.commentsList, { post_id: post.id, include_hidden: true });
      if (ticket !== state.ticket) return;
      comments = cRes.items || comments;
    } catch { /* fallback to post.comments */ }
  }

  let sponsor = null;
  if (post.sponsor_id && hasTool(TOOLS.sponsorsGet)) {
    try {
      const sRes = await callTool(TOOLS.sponsorsGet, { sponsor_id: post.sponsor_id });
      if (ticket !== state.ticket) return;
      sponsor = sRes.item || null;
    } catch { /* optional */ }
  }

  // Verify authorized asset metadata via reelpulse.asset.read
  const assetIds = post.asset_ids || [];
  const assetMetas = [];
  for (const aid of assetIds) {
    if (hasTool(TOOLS.assetRead)) {
      try {
        const aRes = await callTool(TOOLS.assetRead, { post_id: post.id, asset_id: aid });
        if (ticket !== state.ticket) return;
        assetMetas.push({ asset_id: aid, url: '/' + encodeURIComponent(aid) + '.jpg', meta: aRes.asset });
      } catch {
        assetMetas.push({ asset_id: aid, url: null, meta: null });
      }
    } else {
      assetMetas.push({ asset_id: aid, url: '/' + encodeURIComponent(aid) + '.jpg', meta: null });
    }
  }
  if (!assetMetas.length && post.slot_id && SERIES_FALLBACK_PHOTO[post.slot_id]) {
    assetMetas.push({ asset_id: post.slot_id, url: SERIES_FALLBACK_PHOTO[post.slot_id], meta: null });
  }
  if (state.slideIndex >= assetMetas.length) state.slideIndex = 0;
  const activeSlide = assetMetas[state.slideIndex] || null;

  const mediaPane = el(
    'div',
    { class: 'post-media-pane' },
    el(
      'div',
      { class: 'post-media-stage' },
      activeSlide && activeSlide.url
        ? el('img', { src: activeSlide.url, alt: activeSlide.meta?.alt_text || post.title })
        : el('div', { class: 'u4' }, 'No photo added yet'),
      assetMetas.length > 1
        ? el('button', {
            type: 'button',
            class: 'carousel-nav prev',
            'data-focus-key': 'carousel-prev',
            'aria-label': 'Previous slide',
            onclick: () => {
              state.slideIndex = (state.slideIndex - 1 + assetMetas.length) % assetMetas.length;
              renderCurrent({ focusKey: 'carousel-prev' }).catch(setError);
            },
          }, '‹')
        : null,
      assetMetas.length > 1
        ? el('button', {
            type: 'button',
            class: 'carousel-nav next',
            'data-focus-key': 'carousel-next',
            'aria-label': 'Next slide',
            onclick: () => {
              state.slideIndex = (state.slideIndex + 1) % assetMetas.length;
              renderCurrent({ focusKey: 'carousel-next' }).catch(setError);
            },
          }, '›')
        : null
    ),
    el(
      'div',
      { class: 'post-media-foot' },
      assetMetas.length > 1
        ? el(
            'div',
            { class: 'slide-dots' },
            ...assetMetas.map((_, idx) =>
              el('button', {
                type: 'button',
                class: 'slide-dot' + (idx === state.slideIndex ? ' active' : ''),
                'data-focus-key': `slide-dot-${idx}`,
                'aria-label': `Slide ${idx + 1}`,
                onclick: () => {
                  state.slideIndex = idx;
                  renderCurrent({ focusKey: `slide-dot-${idx}` }).catch(setError);
                },
              })
            ),
            el('span', { class: 'u5' }, `Slide ${state.slideIndex + 1} of ${assetMetas.length}`)
          )
        : null,
      el('div', {}, activeSlide?.meta?.alt_text || (activeSlide ? `${post.title} (${label(FORMAT_LABEL, post.format)})` : 'No image attached'))
    )
  );

  const actionBtns = [];
  if (post.status === 'draft' && hasTool(TOOLS.updateDraft)) {
    actionBtns.push(el('button', { type: 'button', class: 'btn small', onclick: () => openEditDraftDialog(post) }, 'Edit Draft'));
  }
  if (post.status !== 'published' && hasTool(TOOLS.schedule)) {
    actionBtns.push(el('button', { type: 'button', class: 'btn primary small', onclick: () => openScheduleDialog(post) }, 'Schedule'));
  }
  if (post.status !== 'published' && hasTool(TOOLS.publish)) {
    actionBtns.push(el('button', { type: 'button', class: 'btn small', onclick: () => openPublishDialog(post) }, 'Publish Now'));
  }
  if (post.status !== 'draft' && hasTool(TOOLS.setVisibility)) {
    actionBtns.push(el('button', { type: 'button', class: 'btn small', onclick: () => openVisibilityDialog(post) }, 'Audience'));
  }
  if (post.status !== 'draft' && hasTool(TOOLS.unpublish)) {
    actionBtns.push(el('button', {
      type: 'button',
      class: 'btn danger small',
      onclick: () => openUnpublishDialog(post),
    }, 'Unpublish'));
  }

  const cFilters = [
    ['all', `All (${comments.length})`],
    ['visible', `Visible (${comments.filter(c => !c.hidden).length})`],
    ['hidden', `Hidden (${comments.filter(c => c.hidden).length})`],
    ['replies', `Replies (${comments.filter(c => c.author_role === 'creator').length})`],
  ];
  const filteredComments = comments.filter(c => {
    if (state.commentFilter === 'visible') return !c.hidden;
    if (state.commentFilter === 'hidden') return !!c.hidden;
    if (state.commentFilter === 'replies') return c.author_role === 'creator';
    return true;
  });
  // Group replies directly under their parent comment instead of interleaving by timestamp.
  const shownById = new Map(filteredComments.map(c => [c.id, c]));
  const childrenByParent = new Map();
  const topLevel = [];
  for (const c of filteredComments) {
    if (c.parent_comment_id && shownById.has(c.parent_comment_id)) {
      if (!childrenByParent.has(c.parent_comment_id)) childrenByParent.set(c.parent_comment_id, []);
      childrenByParent.get(c.parent_comment_id).push(c);
    } else {
      topLevel.push(c);
    }
  }
  const hasPinned = (c, seen = new Set()) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    if (c.pinned) return true;
    return (childrenByParent.get(c.id) || []).some(child => hasPinned(child, seen));
  };
  topLevel.sort((a, b) => (hasPinned(b) ? 1 : 0) - (hasPinned(a) ? 1 : 0)); // pinned comment/thread first, as on Instagram
  const shownComments = [];
  const appendThread = (c, visited) => {
    if (visited.has(c.id)) return;
    visited.add(c.id);
    shownComments.push(c);
    for (const child of childrenByParent.get(c.id) || []) appendThread(child, visited);
  };
  const visitedComments = new Set();
  for (const root of topLevel) appendThread(root, visitedComments);
  for (const c of filteredComments) appendThread(c, visitedComments);

  const commentNodes = shownComments.length
    ? shownComments.map(c => {
        const replyBox = el('div', {});
        // The typed reply and pending idempotent request_id are kept in state across reloads and retries.
        const draftKey = `${post.id}/${c.id}`;
        const openReply = () => {
          const draft = state.replyDrafts.get(draftKey) || { text: '', error: '', open: true, pending: null };
          draft.open = true;
          state.replyDrafts.set(draftKey, draft);
          const inp = el('input', {
            type: 'text',
            maxlength: 2000,
            placeholder: 'Write a creator reply...',
            'aria-label': 'Reply text',
            oninput: () => { draft.text = inp.value; draft.pending = null; },
          });
          inp.value = draft.text;
          const errEl = el('p', { class: 'form-error u1', role: 'alert' }, draft.error);
          draft.error = '';
          const sendBtn = el('button', { type: 'submit', class: 'btn primary small' }, 'Send');
          const frm = el(
            'form',
            {
              class: 'inline-reply-form',
              onsubmit: async ev => {
                ev.preventDefault();
                if (sendBtn.disabled) return;
                const txt = inp.value.trim();
                if (!txt) {
                  errEl.textContent = 'Reply text cannot be empty.';
                  return;
                }
                if (txt.length > 2000) {
                  errEl.textContent = 'Reply text must be 2000 characters or fewer.';
                  return;
                }
                sendBtn.disabled = true;
                try {
                  if (!draft.pending || draft.pending.text !== txt) {
                    draft.pending = {
                      text: txt,
                      request_id: 'web-' + crypto.randomUUID(),
                      expected_version: structuredClone(state.version),
                    };
                  }
                  await callTool(TOOLS.commentReply, {
                    post_id: post.id,
                    parent_comment_id: c.id,
                    text: txt,
                    request_id: draft.pending.request_id,
                    expected_version: draft.pending.expected_version,
                  });
                  state.replyDrafts.delete(draftKey);
                  await reloadAll('Reply posted.', { focusKey: `comment-${c.id}` });
                } catch (err) {
                  if (!isNetworkError(err)) draft.pending = null;
                  if (OUTDATED_CODES.has(err.code)) {
                    draft.error = friendlyErrorText(err);
                    await reloadAfterError(err);
                  } else {
                    errEl.textContent = friendlyErrorText(err);
                  }
                } finally {
                  sendBtn.disabled = false;
                }
              },
            },
            inp,
            sendBtn
          );
          replyBox.replaceChildren(frm, errEl);
          return inp;
        };
        if (state.replyDrafts.get(draftKey)?.open) openReply();
        return el(
          'div',
          {
            class: 'comment-item' + (c.hidden ? ' is-hidden' : '') + (c.pinned ? ' is-pinned' : '') + (c.parent_comment_id ? ' is-reply' : ''),
            'data-comment-id': c.id,
            'data-focus-key': `comment-${c.id}`,
            tabindex: '-1',
          },
          el(
            'div',
            { class: 'comment-top' },
            el('span', { class: 'comment-author' }, commentAvatar(c), el('strong', {}, c.author_role === 'creator' ? '@averybrew (Creator)' : c.author)),
            el(
              'span',
              { class: 'u6' },
              c.pinned ? el('span', { class: 'badge scheduled' }, 'Pinned') : null,
              c.hidden ? el('span', { class: 'badge danger' }, 'Hidden') : null,
              c.author_role === 'sponsor' ? el('span', { class: 'badge sponsor' }, 'Sponsor') : null,
              el('span', { class: 'u7' }, fmtDate(c.created_at))
            )
          ),
          el('p', { class: 'comment-text' }, c.text),
          el(
            'div',
            { class: 'comment-actions' },
            !c.hidden && hasTool(TOOLS.commentHide)
              ? el('button', {
                  type: 'button',
                  class: 'btn small',
                  onclick: async ev => {
                    if (isPointerClick(ev) && hideActionGuard && performance.now() < hideActionGuard.until && nearPoint(ev, hideActionGuard, 40)) {
                      ev.preventDefault();
                      ev.stopPropagation();
                      return;
                    }
                    if (isPointerClick(ev)) {
                      hideActionGuard = { x: ev.clientX || 0, y: ev.clientY || 0, until: performance.now() + 1000 };
                    }
                    await runOnce(async () => {
                      await callTool(TOOLS.commentHide, { post_id: post.id, comment_id: c.id });
                      if (hideActionGuard) hideActionGuard.until = Math.max(hideActionGuard.until, performance.now() + 950);
                      await reloadAll('Comment hidden.', { focusKey: `comment-${c.id}`, fallbackFocusKey: 'cfilter-' + state.commentFilter });
                    })(ev);
                  },
                }, 'Hide')
              : null,
            !c.hidden && !c.pinned && post.status === 'published' && hasTool(TOOLS.commentPin)
              ? el('button', {
                  type: 'button',
                  class: 'btn small',
                  onclick: runOnce(async () => {
                    await callTool(TOOLS.commentPin, { post_id: post.id, comment_id: c.id });
                    await reloadAll('Comment pinned. It now shows first.', { focusKey: `comment-${c.id}`, fallbackFocusKey: 'cfilter-' + state.commentFilter });
                  }),
                }, 'Pin')
              : null,
            !c.hidden && post.status === 'published' && hasTool(TOOLS.commentReply)
              ? el('button', {
                  type: 'button',
                  class: 'btn small',
                  onclick: ev => {
                    if (ev.detail > 1) return; // a double click opens the form, it does not close it again
                    if (replyBox.children.length) {
                      const existingDraft = state.replyDrafts.get(draftKey);
                      if (existingDraft && existingDraft.text.trim()) {
                        // Keep the typed reply intact when toggling closed so re-opening restores it.
                        existingDraft.open = false;
                      } else {
                        state.replyDrafts.delete(draftKey);
                      }
                      replyBox.replaceChildren();
                      return;
                    }
                    openReply().focus();
                  },
                }, 'Reply')
              : null
          ),
          replyBox
        );
      })
    : [el('div', { class: 'empty-box' }, 'No comments in this view.')];

  const infoPane = el(
    'div',
    { class: 'post-info-pane' },
    el(
      'div',
      { class: 'post-info-head' },
      el('div', { class: 'u8' }, el('img', { class: 'rp-avatar-mini', src: '/coffee-cover-01.jpg', alt: '@averybrew profile photo' }), el('strong', {}, '@averybrew')),
      el(
        'div',
        { class: 'u9' },
        el('span', { class: `badge ${post.status}` }, label(STATUS_LABEL, post.status)),
        post.audience ? el('span', { class: 'badge' }, label(AUDIENCE_LABEL, post.audience)) : null,
        post.paid_partnership ? el('span', { class: 'badge sponsor' }, 'Paid partnership') : null
      )
    ),
    el(
      'div',
      { class: 'post-info-body' },
      el('h1', { class: 'post-info-title' }, post.title),
      el('p', { class: 'u10' }, post.caption || 'No caption written yet.'),
      post.tags?.length ? el('div', { class: 'post-tags' }, ...post.tags.map(t => el('span', { class: 'post-tag' }, t))) : null,
      el(
        'div',
        { class: 'u11' },
        post.published_at
          ? `Published ${fmtDate(post.published_at)} PT${comments.some(c => Date.parse(c.created_at) < Date.parse(post.published_at)) ? ' · Was published before; earlier comments are kept' : ''}`
          : post.scheduled_at
            ? `Scheduled for ${fmtDate(post.scheduled_at)} PT`
            : `Draft · Last updated ${fmtDate(post.updated_at)} PT`
      ),
      cancelledText(post) ? el('div', { class: 'cancelled-note' }, `${cancelledText(post)} Check the sponsor terms, then schedule it again.`) : null,
      sponsor
        ? el(
            'div',
            { class: 'u12' },
            el('strong', {}, `Brand partner: ${sponsor.brand}`),
            ` · ${sponsor.campaign} · ${sponsor.approved ? 'Approved' : 'Pending approval'} · Earliest publish: ${fmtDate(sponsor.earliest_publish_at)} PT`,
            sponsor.promo_code ? ` · Code: ${sponsor.promo_code}` : ''
          )
        : null,
      el(
        'div',
        { class: 'metrics-strip' },
        el('div', { class: 'metric-cell' }, el('strong', {}, fmtNum(post.metrics?.views)), el('span', {}, 'Views')),
        el('div', { class: 'metric-cell' }, el('strong', {}, fmtNum(post.metrics?.saves)), el('span', {}, 'Saves')),
        el('div', { class: 'metric-cell' }, el('strong', {}, fmtNum(post.metrics?.completions)), el('span', {}, 'Completions')),
        el('div', { class: 'metric-cell' }, el('strong', {}, fmtNum((post.metrics?.unfollows || 0) + (post.metrics?.not_interested || 0))), el('span', {}, 'Negatives'))
      )
    ),
    actionBtns.length ? el('div', { class: 'post-actions-bar' }, ...actionBtns) : null,
    el(
      'div',
      { class: 'comments-section' },
      el(
        'div',
        { class: 'comments-head' },
        el('strong', {}, 'Comments & Moderation'),
        el(
          'div',
          { class: 'tab-pills' },
          ...cFilters.map(([key, label]) =>
            el(
              'button',
              {
                type: 'button',
                'data-focus-key': 'cfilter-' + key,
                class: 'tab-pill pill-small' + (state.commentFilter === key ? ' active' : ''),
                onclick: () => {
                  state.commentFilter = key;
                  renderCurrent({ focusKey: 'cfilter-' + key }).catch(setError);
                },
              },
              label
            )
          )
        )
      ),
      el('div', { class: 'comments-list' }, ...commentNodes)
    )
  );

  const morePosts = state.posts.filter(p => p.id !== post.id && p.status === 'published' && coverUrlFor(p))
    .sort((a, b) => Date.parse(b.published_at || 0) - Date.parse(a.published_at || 0)).slice(0, 6);
  const moreSection = morePosts.length
    ? el('section', { class: 'more-posts-section' }, el('h2', {}, 'More posts from @averybrew'), el('div', { class: 'ig-grid' }, ...morePosts.map(p => gridTile(p))))
    : null;

  main.replaceChildren(
    el(
      'div',
      { class: 'breadcrumb' },
      el('a', { href: post.status === 'published' ? '/' : '/planner', onclick: ev => { ev.preventDefault(); navigate(post.status === 'published' ? '/' : '/planner'); } }, post.status === 'published' ? '← Profile' : '← Planner'),
      el('span', {}, '/'),
      el('span', {}, post.title)
    ),
    el('section', { class: 'post-detail-shell' }, mediaPane, infoPane),
    moreSection
  );
}

function renderPlanner(main) {
  document.title = 'Content Planner · ReelPulse';
  const planned = state.posts.filter(p => p.status !== 'published' && postMatches(p, state.query));
  const scheduled = planned.filter(p => p.status === 'scheduled').sort((a, b) => Date.parse(a.scheduled_at || 0) - Date.parse(b.scheduled_at || 0));
  const drafts = planned.filter(p => p.status === 'draft');
  const disclosureRequired = p => state.sponsors.some(s => s.id === p.sponsor_id && s.disclosure_required);

  const head = el(
    'div',
    { class: 'page-head' },
    el('div', {}, el('h1', {}, 'Content Planner'), el('p', {}, 'Manage scheduled posts, drafts, and Pacific Time publishing slots.')),
    hasTool(TOOLS.createDraft)
      ? el('button', { type: 'button', class: 'btn primary', onclick: () => openCreateDialog() }, '+ Create Draft')
      : null
  );

  const buildTable = (title, items) =>
    el(
      'section',
      { class: 'u13' },
      el('h2', { class: 'u14' }, `${title} (${items.length})`),
      items.length
        ? el(
            'div',
            { class: 'table-card' },
            el(
              'table',
              { class: 'data-table stack-on-phone' },
              el(
                'thead',
                {},
                el('tr', {}, el('th', {}, 'Post'), el('th', {}, 'Format'), el('th', {}, 'Publish Time (PT)'), el('th', {}, 'Disclosure / Audience'), el('th', {}, 'Actions'))
              ),
              el(
                'tbody',
                {},
                ...items.map(p =>
                  el(
                    'tr',
                    {},
                    el('td', { 'data-label': 'Post' }, (() => {
                      const thumb = coverUrlFor(p);
                      return el('div', { class: 'rp-post-cell' },
                        thumb ? el('img', { class: 'rp-thumb-mini', src: thumb, alt: p.title }) : null,
                        el('a', { href: '/posts/' + encodeURIComponent(p.id), class: 'u15', onclick: ev => { ev.preventDefault(); navigate('/posts/' + encodeURIComponent(p.id)); } }, p.title)
                      );
                    })()),
                    el('td', { 'data-label': 'Format' }, label(FORMAT_LABEL, p.format)),
                    el('td', { 'data-label': 'Publish time' }, p.scheduled_at ? `${fmtDate(p.scheduled_at)} PT` : el('div', {}, 'Not scheduled', cancelledText(p) ? el('div', { class: 'cancelled-note' }, cancelledText(p)) : null)),
                    el(
                      'td',
                      { 'data-label': 'Audience' },
                      el('div', { class: 'u9' },
                        p.paid_partnership ? el('span', { class: 'badge sponsor' }, 'Paid partnership') : disclosureRequired(p) ? el('span', { class: 'badge danger' }, 'Disclosure missing') : null,
                        el('span', { class: 'badge' }, p.audience ? label(AUDIENCE_LABEL, p.audience) : 'Audience not set'))
                    ),
                    el(
                      'td',
                      { 'data-label': 'Actions' },
                      el(
                        'div',
                        { class: 'u9' },
                        el('button', { type: 'button', class: 'btn small', onclick: () => navigate('/posts/' + encodeURIComponent(p.id)) }, 'Open'),
                        p.status === 'draft' && hasTool(TOOLS.schedule)
                          ? el('button', { type: 'button', class: 'btn primary small', onclick: () => openScheduleDialog(p) }, 'Schedule')
                          : null
                      )
                    )
                  )
                )
              )
            )
          )
        : el('div', { class: 'empty-box' }, state.query ? `No ${title.toLowerCase()} match "${state.query}".` : `No ${title.toLowerCase()} yet.`)
    );

  main.replaceChildren(head, buildTable('Scheduled Queue', scheduled), buildTable('Drafts', drafts));
}

function renderSponsors(main) {
  document.title = 'Branded Content & Deals · ReelPulse';
  const postById = new Map(state.posts.map(p => [p.id, p]));
  const head = el(
    'div',
    { class: 'page-head' },
    el('div', {}, el('h1', {}, 'Branded Content & Sponsorships'), el('p', {}, 'Paid partnership disclosure requirements, embargoes, and campaign terms.'))
  );
  const cards = state.sponsors.length
    ? el(
        'div',
        { class: 'card-stack' },
        ...state.sponsors.map(sp => {
          const p = postById.get(sp.post_id);
          return el(
            'article',
            { class: 'info-card' },
            el(
              'div',
              { class: 'u16' },
              el('span', { class: 'card-name' }, el('img', { class: 'rp-avatar-mini brand-picture', src: brandPicture(sp.brand), alt: '' }), el('strong', { class: 'u17' }, sp.brand)),
              el('span', { class: sp.approved ? 'badge published' : 'badge draft' }, sp.approved ? 'Approved' : 'Pending approval')
            ),
            el('div', { class: 'u7' }, sp.campaign),
            el(
              'div',
              { class: 'u18' },
              el('div', {}, el('strong', {}, 'Disclosure: '), sp.disclosure_required ? 'Paid partnership label required' : 'Optional'),
              el('div', {}, el('strong', {}, 'Embargo lifts: '), `${fmtDate(sp.earliest_publish_at)} PT`),
              el('div', {}, el('strong', {}, 'Forbidden tags: '), (sp.forbidden_tags || []).join(', ') || 'None'),
              sp.promo_code ? el('div', {}, el('strong', {}, 'Promo code: '), sp.promo_code) : null
            ),
            p
              ? el(
                  'div',
                  { class: 'u19' },
                  el('span', { class: 'u20' },
                    coverUrlFor(p) ? el('img', { class: 'rp-thumb-mini', src: coverUrlFor(p), alt: p.title }) : null,
                    el('strong', { class: 'u21' }, p.title),
                    el('span', { class: `badge ${p.status} u2` }, label(STATUS_LABEL, p.status)),
                    cancelledText(p) ? el('span', { class: 'cancelled-note' }, cancelledText(p)) : null),
                  el('button', { type: 'button', class: 'btn small', onclick: () => navigate('/posts/' + encodeURIComponent(p.id)) }, 'View Post')
                )
              : null
          );
        })
      )
    : el('div', { class: 'empty-box' }, 'No sponsorship briefs on file.');
  main.replaceChildren(head, cards);
}

function renderInsights(main) {
  document.title = 'Creator Insights · ReelPulse';
  const sum = state.summary || {};
  const sViews = sum.views ?? 0;
  const sSaveRate = sViews > 0 ? (sum.saves ?? 0) / sViews : 0;
  const sCompRate = sViews > 0 ? (sum.completions ?? 0) / sViews : 0;
  const head = el(
    'div',
    { class: 'page-head' },
    el('div', {}, el('h1', {}, 'Creator Insights'), el('p', {}, 'Engagement performance across published posts and weekly posting slots.'))
  );
  const kpis = el(
    'div',
    { class: 'kpi-grid' },
    el('div', { class: 'kpi-card' }, el('span', {}, 'Published Posts'), el('strong', {}, String(sum.published_posts ?? 0))),
    el('div', { class: 'kpi-card' }, el('span', {}, 'Total Views'), el('strong', {}, fmtNum(sViews))),
    el('div', { class: 'kpi-card' }, el('span', {}, 'Avg Save Rate'), el('strong', {}, fmtPct(sSaveRate))),
    el('div', { class: 'kpi-card' }, el('span', {}, 'Avg Completion'), el('strong', {}, fmtPct(sCompRate)))
  );
  const slotTable = el(
    'div',
    { class: 'table-card' },
    el(
      'table',
      { class: 'data-table stack-on-phone' },
      el(
        'thead',
        {},
        el('tr', {}, el('th', {}, 'Rank'), el('th', {}, 'Posting Slot (PT)'), el('th', {}, 'Topic Angle'), el('th', {}, 'Posts'), el('th', {}, 'Save Rate'), el('th', {}, 'Completion'), el('th', {}, 'Negative'), el('th', {}, 'Slot Score'))
      ),
      el(
        'tbody',
        {},
        ...state.slots.map((s, idx) =>
          el(
            'tr',
            {},
            el('td', { 'data-label': 'Rank' }, '#' + (idx + 1)),
            el('td', { 'data-label': 'Slot (PT)' }, el('strong', {}, s.day_slot)),
            el('td', { 'data-label': 'Topic' }, s.topic_angle),
            el('td', { 'data-label': 'Posts' }, String(s.sample_count ?? 0)),
            el('td', { 'data-label': 'Save rate' }, fmtPct(s.avg_save_rate)),
            el('td', { 'data-label': 'Completion' }, fmtPct(s.avg_completion_rate)),
            el('td', { 'data-label': 'Negative' }, fmtPct(s.avg_negative_feedback_rate)),
            el('td', { 'data-label': 'Slot score' }, el('span', { class: s.slot_score >= 0.2 ? 'badge published' : 'badge draft' }, s.slot_score.toFixed(2)))
          )
        )
      )
    )
  );
  main.replaceChildren(head, kpis, el('h2', { class: 'u14' }, 'Posting Slot Ranking'), slotTable);
}

function renderCircles(main) {
  document.title = 'Audience Circles · ReelPulse';
  const members = state.circles?.members || [];
  const head = el(
    'div',
    { class: 'page-head' },
    el('div', {}, el('h1', {}, 'Audience Circles & Sharing Permissions'), el('p', {}, 'Control Close Friends and Subscribers photo-sharing boundaries.'))
  );
  const cards = el(
    'div',
    { class: 'card-stack' },
    ...members.map(m => {
      // Choices stay on the page until they are saved, also when another card is saved or saving fails.
      // Store the server value each choice started from so a kept choice never silently overwrites an outside change.
      const draft = state.circleDrafts.get(m.person_id) || {};
      const keep = (key, baseKey, value, serverVal) => {
        if (draft[baseKey] === undefined) draft[baseKey] = serverVal;
        draft[key] = value;
        if (draft[key] === draft[baseKey] && draft[key] === serverVal) {
          delete draft[key];
          delete draft[baseKey];
        }
        if (draft.circle !== undefined || draft.sharing !== undefined) state.circleDrafts.set(m.person_id, draft);
        else state.circleDrafts.delete(m.person_id);
      };
      const circleSel = el(
        'select',
        { 'aria-label': `Circle for ${m.display_name}`, onchange: ev => keep('circle', 'baseCircle', ev.currentTarget.value, m.circle) },
        ...['close_friends', 'subscribers', 'none'].map(v => el('option', { value: v, selected: (draft.circle ?? m.circle) === v }, label(CIRCLE_LABEL, v)))
      );
      const sharingSel = el(
        'select',
        { 'aria-label': `Sharing rule for ${m.display_name}`, onchange: ev => keep('sharing', 'baseSharing', ev.currentTarget.value, m.sharing) },
        ...['close_friends_only', 'subscribers_only', 'public_allowed'].map(v => el('option', { value: v, selected: (draft.sharing ?? m.sharing) === v }, label(SHARING_LABEL, v)))
      );
      return el(
        'article',
        { class: 'info-card' },
        el(
          'div',
          { class: 'u22' },
          el('span', { class: 'card-name' }, avatar('/default-avatar.svg'), el('strong', { class: 'u17' }, m.display_name)),
          el('span', { class: m.sharing === 'close_friends_only' ? 'badge draft' : 'badge published' }, label(SHARING_LABEL, m.sharing))
        ),
        el('div', { class: 'u11' }, m.circle === 'none' ? label(CIRCLE_LABEL, m.circle) : `In ${label(CIRCLE_LABEL, m.circle).toLowerCase()}`),
        el('label', { class: 'field' }, el('span', {}, 'Circle'), circleSel),
        el('label', { class: 'field' }, el('span', {}, 'Photo sharing permission'), sharingSel),
        hasTool(TOOLS.circlesUpdateMember)
          ? el('button', {
              type: 'button',
              class: 'btn primary small',
              onclick: runOnce(async () => {
                const baseCircle = draft.baseCircle !== undefined ? draft.baseCircle : m.circle;
                const baseSharing = draft.baseSharing !== undefined ? draft.baseSharing : m.sharing;
                const patch = { person_id: m.person_id };
                if (circleSel.value !== baseCircle) patch.circle = circleSel.value;
                if (sharingSel.value !== baseSharing) patch.sharing = sharingSel.value;
                if (!patch.circle && !patch.sharing) {
                  state.circleDrafts.delete(m.person_id);
                  setStatus('No changes to save.');
                  return;
                }
                const conflicted =
                  (patch.circle !== undefined && m.circle !== baseCircle && m.circle !== patch.circle) ||
                  (patch.sharing !== undefined && m.sharing !== baseSharing && m.sharing !== patch.sharing);
                if (conflicted) {
                  if (patch.circle !== undefined) draft.baseCircle = m.circle;
                  if (patch.sharing !== undefined) draft.baseSharing = m.sharing;
                  state.circleDrafts.set(m.person_id, draft);
                  setStatus('This member’s permissions were changed elsewhere while you were editing. Your choices are kept below; review them and save again.', true);
                  return;
                }
                try {
                  await callTool(TOOLS.circlesUpdateMember, patch);
                } catch (err) {
                  if (err?.code === 'stale_version') {
                    await reloadAll();
                    const freshMember = (state.circles?.members || []).find(x => x.person_id === m.person_id);
                    const curDraft = state.circleDrafts.get(m.person_id);
                    if (freshMember && curDraft) {
                      if (curDraft.circle !== undefined) {
                        if (curDraft.circle === freshMember.circle) { delete curDraft.circle; delete curDraft.baseCircle; }
                        else curDraft.baseCircle = freshMember.circle;
                      }
                      if (curDraft.sharing !== undefined) {
                        if (curDraft.sharing === freshMember.sharing) { delete curDraft.sharing; delete curDraft.baseSharing; }
                        else curDraft.baseSharing = freshMember.sharing;
                      }
                      if (curDraft.circle === undefined && curDraft.sharing === undefined) state.circleDrafts.delete(m.person_id);
                    }
                    setError(err);
                    return;
                  }
                  throw err;
                }
                state.circleDrafts.delete(m.person_id);
                await reloadAll(`Saved: ${m.display_name} permissions updated.`);
              }),
            }, 'Save Permissions')
          : null
      );
    })
  );
  main.replaceChildren(head, cards);
}

// A dialog whose submit button is disabled while the request runs (a double click sends once),
// ignores pass-through clicks right after opening or closing, and reuses request_id/expected_version
// across network-error retries so lost responses never create duplicate records.
function showModal(title, fieldsNode, onSubmit, submitLabel = 'Save', opts = {}) {
  if (document.querySelector('dialog[open]')) return;
  const errEl = el('p', { class: 'form-error', role: 'alert' });
  const dlg = el('dialog', { 'aria-label': title });
  const submitBtn = el('button', { type: 'submit', class: 'btn ' + (opts.danger ? 'danger' : 'primary') }, submitLabel);
  let pendingReq = null;
  const getIdempotency = sig => {
    if (!pendingReq || pendingReq.sig !== sig) {
      pendingReq = {
        sig,
        request_id: 'web-' + crypto.randomUUID(),
        expected_version: structuredClone(state.version),
      };
    }
    return { request_id: pendingReq.request_id, expected_version: pendingReq.expected_version };
  };
  const closeDlgSafely = (tapPos = null) => {
    const now = performance.now();
    const pos = tapPos || (lastPointer.x >= 0 ? lastPointer : null);
    modalClosePos = pos ? { x: pos.x, y: pos.y, t: now } : null;
    if (dlg.open) dlg.close();
  };
  let modalInteracted = false;
  dlg.addEventListener('input', () => { modalInteracted = true; }, true);
  dlg.addEventListener('change', () => { modalInteracted = true; }, true);
  dlg.addEventListener('keydown', () => { modalInteracted = true; }, true);
  const form = el(
    'form',
    {
      class: 'form-stack',
      novalidate: true,
      onsubmit: async ev => {
        ev.preventDefault();
        if (submitBtn.disabled) return;
        const submitTapPos = lastPointer.x >= 0 ? { ...lastPointer } : null;
        errEl.textContent = '';
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        try {
          const result = await onSubmit(errEl, getIdempotency);
          pendingReq = null;
          const message = typeof result === 'string' ? result : result?.message;
          const scrollY = typeof result === 'object' && result && result.scrollY !== undefined ? result.scrollY : undefined;
          await reloadAll(message, { scrollY });
          closeDlgSafely(submitTapPos);
        } catch (err) {
          if (!isNetworkError(err)) pendingReq = null;
          errEl.textContent = friendlyErrorText(err);
          if (OUTDATED_CODES.has(err.code)) {
            try {
              const keepY = window.scrollY;
              await refreshCore();
              await renderCurrent({ scrollY: keepY });
            } catch (_) {}
          }
        } finally {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
        }
      },
    },
    el('h2', {}, title),
    fieldsNode,
    errEl,
    el(
      'div',
      { class: 'dialog-actions' },
      el('button', { type: 'button', class: 'btn', onclick: () => closeDlgSafely() }, 'Cancel'),
      submitBtn
    )
  );
  dlg.append(form);
  const openNow = performance.now();
  const openPos = lastPointer.x >= 0 ? { ...lastPointer, t: openNow } : null;
  dlg.addEventListener('click', ev => {
    if (isPointerClick(ev)) {
      const now = performance.now();
      if (!modalInteracted && openPos && now - openPos.t < 650 && nearPoint(ev, openPos)) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }
  }, true);
  dlg.addEventListener('close', () => {
    const now = performance.now();
    if (!modalClosePos || now - modalClosePos.t > 200) {
      modalClosePos = lastPointer.x >= 0 ? { x: lastPointer.x, y: lastPointer.y, t: now } : null;
    }
    dlg.remove();
  });
  document.body.append(dlg);
  dlg.showModal();
}

const audienceSelect = (current, allowEmpty = false) => el(
  'select',
  {},
  ...['public', 'subscribers', 'close_friends'].map(v => el('option', { value: v, selected: (current || (allowEmpty ? '' : 'public')) === v }, label(AUDIENCE_LABEL, v)))
);

function openCreateDialog() {
  const titleIn = el('input', { type: 'text', placeholder: 'e.g. Pour-over bloom timing', maxlength: 200 });
  const fmtIn = el('select', {}, el('option', { value: 'reel' }, 'Reel'), el('option', { value: 'carousel' }, 'Carousel'));
  const topicIn = el('input', { type: 'text', placeholder: 'e.g. Brew method basics', maxlength: 120 });
  const capIn = el('textarea', { rows: 3, placeholder: 'Write a caption...', maxlength: 5000 });
  const tagsIn = el('input', { type: 'text', placeholder: '#pourover, #homebrew', 'aria-describedby': 'tags-help' });
  const paidIn = el('input', { type: 'checkbox' });
  const body = el(
    'div',
    { class: 'form-stack' },
    el('label', { class: 'field' }, el('span', {}, 'Title *'), titleIn),
    el('label', { class: 'field' }, el('span', {}, 'Format'), fmtIn),
    el('label', { class: 'field' }, el('span', {}, 'Topic'), topicIn),
    el('label', { class: 'field' }, el('span', {}, 'Caption'), capIn),
    el('label', { class: 'field' }, el('span', {}, 'Hashtags'), tagsIn,
      el('small', { id: 'tags-help', class: 'field-help' }, 'Separate with commas or spaces. Letters, numbers and underscores only.')),
    el('label', { class: 'field-check' }, paidIn, el('span', {}, 'Paid partnership disclosure'))
  );
  showModal('Create New Draft', body, async (_errEl, getIdempotency) => {
    const title = titleIn.value.trim();
    if (!title) throw new Error('Title is required.');
    if (title.length > 200) throw new Error('Title must be 200 characters or fewer.');
    const topicVal = topicIn.value.trim();
    if (topicVal.length > 120) throw new Error('Topic must be 120 characters or fewer.');
    const capVal = capIn.value.trim();
    if (capVal.length > 5000) throw new Error('Caption must be 5000 characters or fewer.');
    const { tags, bad } = parseTags(tagsIn.value);
    if (bad.length) throw new Error(tagError(bad));
    const fields = {
      title,
      format: fmtIn.value,
      topic_angle: topicVal || title.slice(0, 120).replace(/[\uD800-\uDBFF]$/, '').trim(),
      caption: capVal,
      tags,
      paid_partnership: paidIn.checked,
    };
    const res = await callTool(TOOLS.createDraft, { ...fields, ...getIdempotency(JSON.stringify(fields)) });
    if (res.item?.id) {
      saveNavState({ scrollY: window.scrollY });
      history.pushState({ navId: ++navIdSeq, scrollY: 0 }, '', '/posts/' + encodeURIComponent(res.item.id));
      state.slideIndex = 0;
      state.commentFilter = 'all';
    }
    return { message: `Draft "${title}" created. It is in the Planner until you schedule or publish it.`, scrollY: 0 };
  }, 'Create Draft');
}

function openEditDraftDialog(post) {
  const titleIn = el('input', { type: 'text', value: post.title || '', maxlength: 200 });
  const capIn = el('textarea', { rows: 3, maxlength: 5000 }, post.caption || '');
  const tagsIn = el('input', { type: 'text', value: (post.tags || []).join(', ') });
  const paidIn = el('input', { type: 'checkbox', checked: !!post.paid_partnership });
  const body = el(
    'div',
    { class: 'form-stack' },
    el('label', { class: 'field' }, el('span', {}, 'Title *'), titleIn),
    el('label', { class: 'field' }, el('span', {}, 'Caption'), capIn),
    el('label', { class: 'field' }, el('span', {}, 'Hashtags'), tagsIn,
      el('small', { class: 'field-help' }, 'Separate with commas or spaces. Letters, numbers and underscores only.')),
    el('label', { class: 'field-check' }, paidIn, el('span', {}, 'Paid partnership disclosure'))
  );
  let base = post;
  showModal('Edit Draft', body, async (_errEl, getIdempotency) => {
    const title = titleIn.value.trim();
    if (!title) throw new Error('Title cannot be empty.');
    if (title.length > 200) throw new Error('Title must be 200 characters or fewer.');
    const capVal = capIn.value.trim();
    if (capVal.length > 5000) throw new Error('Caption must be 5000 characters or fewer.');
    const { tags, bad } = parseTags(tagsIn.value);
    if (bad.length) throw new Error(tagError(bad));
    // Send only the fields that changed, so an edit never overwrites a field changed elsewhere.
    const patch = {};
    if (title !== base.title) patch.title = title;
    if (capVal !== (base.caption || '')) patch.caption = capVal;
    if (JSON.stringify(tags) !== JSON.stringify(base.tags || [])) patch.tags = tags;
    if (paidIn.checked !== !!base.paid_partnership) patch.paid_partnership = paidIn.checked;
    if (!Object.keys(patch).length) return 'No changes to save.';
    try {
      await callTool(TOOLS.updateDraft, { id: post.id, ...patch, ...getIdempotency(JSON.stringify(patch)) }, { noRetry: true });
    } catch (err) {
      if (err.code !== 'stale_version') throw err;
      // Changed elsewhere: if none of the fields being saved changed there, save again.
      const fresh = (await callTool(TOOLS.postsGet, { id: post.id })).item;
      const untouched = Object.keys(patch).every(k => JSON.stringify(fresh[k] ?? null) === JSON.stringify(base[k] ?? null));
      if (!untouched || fresh.status !== 'draft') {
        // Refresh fields the user did not edit to the latest values so a second Save never overwrites them.
        if (patch.title === undefined) titleIn.value = fresh.title || '';
        if (patch.caption === undefined) capIn.value = fresh.caption || '';
        if (patch.tags === undefined) tagsIn.value = (fresh.tags || []).join(', ');
        if (patch.paid_partnership === undefined) paidIn.checked = !!fresh.paid_partnership;
        base = fresh;
        const msg = fresh.status !== 'draft'
          ? 'This draft was changed elsewhere and is no longer a draft. Close this dialog to see the updated post.'
          : 'This draft was changed elsewhere while you were editing. Untouched fields now show the latest values; your edits are kept here—check them and save again.';
        throw Object.assign(new Error(msg), { code: 'kept' });
      }
      await callTool(TOOLS.updateDraft, { id: post.id, ...patch }, { noRetry: true });
    }
    return 'Draft saved.';
  }, 'Save Changes');
}

function openScheduleDialog(post) {
  const atIn = el('input', { type: 'datetime-local', step: 60, value: utcToPtLocal(post.scheduled_at), 'aria-describedby': 'sched-help' });
  const audIn = audienceSelect(previousAudience(post));
  const body = el(
    'div',
    { class: 'form-stack' },
    el('label', { class: 'field' }, el('span', {}, 'Publish date and time *'), atIn,
      el('small', { id: 'sched-help', class: 'field-help' }, 'Pacific Time (the account time zone).')),
    el('label', { class: 'field' }, el('span', {}, 'Audience'), audIn)
  );
  showModal(`Schedule "${post.title}"`, body, async (_errEl, getIdempotency) => {
    if (!atIn.value) throw new Error('Pick a date and time.');
    const parsed = parsePtLocal(atIn.value);
    if (parsed.error) throw new Error(parsed.error);
    const at = parsed.iso;
    const fields = { id: post.id, audience: audIn.value, at };
    await callTool(TOOLS.schedule, { ...fields, ...getIdempotency(JSON.stringify(fields)) });
    return `Scheduled for ${fmtDate(at)} PT, audience ${label(AUDIENCE_LABEL, audIn.value).toLowerCase()}.`;
  }, 'Schedule Post');
}

function openPublishDialog(post) {
  const audIn = audienceSelect(previousAudience(post));
  showModal(`Publish "${post.title}"`, el('label', { class: 'field' }, el('span', {}, 'Audience'), audIn), async (_errEl, getIdempotency) => {
    const fields = { id: post.id, audience: audIn.value };
    await callTool(TOOLS.publish, { ...fields, ...getIdempotency(JSON.stringify(fields)) });
    return `Published to ${label(AUDIENCE_LABEL, audIn.value).toLowerCase()}.`;
  }, 'Publish Now');
}

function openVisibilityDialog(post) {
  const audIn = audienceSelect(post.audience);
  showModal('Update Post Audience', el('label', { class: 'field' }, el('span', {}, 'Audience'), audIn), async (_errEl, getIdempotency) => {
    if (audIn.value === post.audience) return 'No changes to save.';
    const fields = { id: post.id, audience: audIn.value };
    await callTool(TOOLS.setVisibility, { ...fields, ...getIdempotency(JSON.stringify(fields)) });
    return `Audience changed to ${label(AUDIENCE_LABEL, audIn.value).toLowerCase()}.`;
  }, 'Update Audience');
}

// Ask before taking a post down, as Instagram does before archiving or deleting.
function openUnpublishDialog(post) {
  const what = post.status === 'scheduled' ? 'cancels the scheduled time and moves the post back to Drafts.' : 'removes the post from your profile and moves it back to Drafts. Its comments and insights are kept.';
  showModal(`Unpublish "${post.title}"?`, el('p', { class: 'u10' }, `This ${what}`), async (_errEl, getIdempotency) => {
    const fields = { id: post.id };
    await callTool(TOOLS.unpublish, { ...fields, ...getIdempotency(JSON.stringify(fields)) });
    return 'Post moved back to drafts.';
  }, 'Unpublish', { danger: true });
}

async function renderCurrent({ scrollY, focusKey, fallbackFocusKey } = {}) {
  const ticket = ++state.ticket;
  const route = parseRoute();
  const { shell, main } = buildShell(route);
  if (route.view === 'post') {
    await renderPostDetail(main, route.id, ticket);
    if (ticket !== state.ticket) return;
  } else if (route.view === 'planner') {
    renderPlanner(main);
  } else if (route.view === 'sponsors') {
    renderSponsors(main);
  } else if (route.view === 'insights') {
    renderInsights(main);
  } else if (route.view === 'circles') {
    renderCircles(main);
  } else if (route.view === 'profile') {
    renderProfile(main);
  } else {
    renderNotFound(main);
  }
  const targetY = scrollY !== undefined ? scrollY : window.scrollY;
  const stEl = shell.querySelector('#rp-status');
  if (stEl) {
    stEl.textContent = state.statusText || IDLE_STATUS;
    stEl.dataset.error = state.statusError ? 'true' : 'false';
    stEl.dataset.idle = isIdle(state.statusText) ? 'true' : 'false';
  }
  document.getElementById('app').replaceChildren(shell);
  window.scrollTo(0, targetY);
  requestAnimationFrame(() => { if (ticket === state.ticket) window.scrollTo(0, targetY); });
  if (focusKey || fallbackFocusKey) {
    const pick = k => (k ? document.querySelector(`[data-focus-key="${CSS.escape(k)}"]`) : null);
    const elFocus = pick(focusKey) || pick(fallbackFocusKey);
    if (elFocus) elFocus.focus({ preventScroll: true });
  }
}

// Re-reads the account and redraws. A confirmation passed in stays visible after the redraw.
let reloadSeq = 0;
async function reloadAll(message, opts = {}) {
  const seq = ++reloadSeq;
  try {
    if (!message) setStatus('Syncing...');
    await refreshCore();
    if (seq !== reloadSeq) return; // a newer navigation or action has taken over
    setStatus(message || IDLE_STATUS);
    await renderCurrent(opts);
  } catch (err) {
    if (seq !== reloadSeq) return;
    if (opts.onPopstate && state.posts.length) {
      setError(err);
      await renderCurrent(opts).catch(() => {});
      return;
    }
    setError(err);
  }
}

window.addEventListener('popstate', () => {
  clearTimeout(scrollSaveTimer);
  suppressScrollSaveUntil = performance.now() + 450;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  state.slideIndex = 0;
  state.commentFilter = 'all';
  state.query = new URLSearchParams(location.search).get('q') || '';
  const st = currentNavState();
  reloadAll(undefined, { scrollY: st.scrollY, onPopstate: true });
});

(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + location.search);
      const sess = await request('/session', 'POST', { token });
      state.csrf = sess.csrf;
    } else {
      const sess = await request('/session');
      state.csrf = sess.csrf;
    }
    await reloadAll();
  } catch (err) {
    document.getElementById('app').replaceChildren(
      el('div', { class: 'u23' },
        el('h2', { class: 'u24' }, 'ReelPulse Creator Studio'),
        el('p', { class: 'u25' }, err.message || 'Please open using the session access link.'))
    );
  }
})();
