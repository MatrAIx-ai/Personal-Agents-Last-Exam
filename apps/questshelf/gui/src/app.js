import { el, download } from '/shared/client.js';

// QuestShelf interactive multi-page web controller (Backloggd-inspired library & playtime tracker).
// All business state comes strictly through the fixed Agent MCP bridge (/api/tools, /api/call).
const TOOLS = {
  catalogSearch: 'questshelf.catalog.search',
  gameGet: 'questshelf.game.get',
  assetRead: 'questshelf.asset.read',
  shelfList: 'questshelf.shelf.list',
  prefsGet: 'questshelf.preferences.get',
  recommendRank: 'questshelf.recommend.rank',
  friendsList: 'questshelf.friends.list',
  pollList: 'questshelf.poll.list',
  shelfUpsert: 'questshelf.shelf.upsert',
  prefsUpdate: 'questshelf.preferences.update',
  pollCreate: 'questshelf.poll.create',
  pollUpdate: 'questshelf.poll.update',
  pollVote: 'questshelf.poll.vote',
  pollClose: 'questshelf.poll.close',
};

const PLATFORM_LABELS = { pc: 'PC', handheld: 'Handheld', switch: 'Switch', ps5: 'PS5', xbox: 'Xbox' };
const UPDATE_KIND_LABELS = { patch: 'Patch', major_update: 'Major Update', dlc: 'DLC', store_event: 'Store Event', news: 'News' };
const GENRE_LABELS = {
  adventure: 'Adventure', puzzle: 'Puzzle', coop_action: 'Co-op Action', action_rpg: 'Action RPG',
  racing: 'Racing', party: 'Party', rpg: 'RPG', horror: 'Horror', strategy: 'Strategy',
  shooter: 'Shooter', sports: 'Sports', mystery: 'Mystery', roguelite: 'Roguelite',
};
const STATUS_LABELS = { backlog: 'Backlog', playing: 'Playing', completed: 'Completed', dropped: 'Dropped' };
const REASON_LABELS = {
  first_person_motion_sickness: 'first-person motion sickness',
  horror: 'horror theme',
  tiny_ui_text: 'tiny UI text',
  excessive_grind: 'excessive grind',
  too_long: 'too long',
  no_offline_mode: 'no offline mode',
  other: 'other reason',
};

function humanReason(raw) {
  if (!raw) return '';
  let text = String(raw);
  for (const [k, v] of Object.entries(REASON_LABELS)) text = text.replaceAll(k, v);
  return text.replace(/_/g, ' ');
}

function humanTag(raw) {
  return String(raw || '').replace(/_/g, ' ');
}

function plural(n, singular, pluralForm = singular + 's') {
  return n + ' ' + (n === 1 ? singular : pluralForm);
}

function normalizeTagSlug(label) {
  return String(label || '').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
}

function normalizeSearchText(str) {
  return String(str || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[®™©]/g, '')
    .replace(/['’‘`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase();
}

function isNetworkError(err) {
  return Boolean(err && (err.code === 'network_error' || err instanceof TypeError || /failed to fetch|networkerror|load failed|fetch failed/i.test(String(err.message || ''))));
}

function friendlyErrorText(err) {
  if (isNetworkError(err)) return 'Cannot connect to QuestShelf. Check your connection and try again.';
  return err?.message || String(err);
}

function humanDate(iso) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return 'No date';
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Los_Angeles',
  }).format(new Date(iso));
}

function humanDateTime(iso) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return 'No date';
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles',
  }).format(new Date(iso));
}

function fmtHours(h) {
  if (h === null || h === undefined) return '—';
  const n = Number(h);
  return (Number.isInteger(n) ? String(n) : n.toFixed(1)) + ' h';
}
function fmtPlats(list) {
  return (list || []).map(p => PLATFORM_LABELS[p] || p).join(', ') || '—';
}
function statusPill(st) {
  if (!st) return el('span', { class: 'pill' }, 'Catalog');
  return el('span', { class: 'pill pill-' + st }, STATUS_LABELS[st] || st);
}
function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function safeDecode(seg) {
  try { return decodeURIComponent(seg); } catch { return null; }
}

// What a play-log entry says when it was saved without a note.
function emptyNoteText(status, platforms) {
  const plats = fmtPlats(platforms);
  if (status === 'completed') return 'Finished on ' + plats + '.';
  if (status === 'dropped') return 'Stopped playing on ' + plats + '.';
  if (status === 'backlog') return 'Queued on ' + plats + ' backlog.';
  return 'Session played on ' + plats + '.';
}

function parseRoute() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(location.search);
  const gameMatch = path.match(/^\/games\/([^/]+)$/);
  if (gameMatch) {
    const gameId = safeDecode(gameMatch[1]);
    return gameId === null ? { view: 'not_found', path, params } : { view: 'game', gameId, params };
  }
  const pollMatch = path.match(/^\/polls\/([^/]+)$/);
  if (pollMatch) {
    const pollId = safeDecode(pollMatch[1]);
    return pollId === null ? { view: 'not_found', path, params } : { view: 'polls', pollId, params };
  }
  if (path === '/polls') return { view: 'polls', pollId: params.get('poll') || null, params };
  if (path === '/journal') return { view: 'journal', status: params.get('status') || 'all', params };
  if (path === '/recommended') {
    return {
      view: 'recommended',
      pool: params.get('pool') || 'backlog',
      platform: params.get('platform') || '',
      max_hours: params.get('max_hours') || '',
      offline_ok: params.get('offline_ok') || '',
      with_friend_id: params.get('friend') || '',
      params,
    };
  }
  if (path === '/library') {
    return {
      view: 'library',
      status: params.get('status') || 'all',
      platform: params.get('platform') || '',
      sort: params.get('sort') || 'rating',
      q: params.get('q') || '',
      params,
    };
  }
  if (path === '/') return { view: 'home', params };
  return { view: 'not_found', path, params };
}

function libraryUrl(st) {
  const p = new URLSearchParams();
  if (st.status && st.status !== 'all') p.set('status', st.status);
  if (st.platform) p.set('platform', st.platform);
  if (st.sort && st.sort !== 'rating') p.set('sort', st.sort);
  if (st.q) p.set('q', st.q);
  const qs = p.toString();
  return qs ? '/library?' + qs : '/library';
}

function recommendedUrl(st) {
  const p = new URLSearchParams();
  if (st.pool && st.pool !== 'backlog') p.set('pool', st.pool);
  if (st.platform) p.set('platform', st.platform);
  if (st.max_hours !== '') p.set('max_hours', String(st.max_hours));
  if (st.offline_ok) p.set('offline_ok', st.offline_ok);
  if (st.with_friend_id) p.set('friend', st.with_friend_id);
  const qs = p.toString();
  return qs ? '/recommended?' + qs : '/recommended';
}

async function startQuestShelf() {
  document.body.dataset.app = 'questshelf';

  let csrf = '';
  let tools = [];
  let version = null;
  let games = [];
  let shelves = [];
  let friends = [];
  let polls = [];
  let prefs = null;
  let route = parseRoute();
  let renderTicket = 0;
  let pendingReload = null;
  const COVER_READ_CONCURRENCY = 4;
  let busy = false;
  const coverCache = new Map(); // `${gameId}:${assetId}` -> { url, bytes, mime, filename }
  const headerCache = new Map(); // `${gameId}` -> url | null

  async function loadHeaderAsset(game) {
    if (!game?.id) return null;
    if (headerCache.has(game.id)) return headerCache.get(game.id);
    const headerPath = '/headers/header-' + encodeURIComponent(game.id) + '.jpg';
    try {
      const r = await fetch(headerPath);
      if (!r.ok) {
        if (r.status === 404) headerCache.set(game.id, null);
        return null;
      }
      const mime = (r.headers.get('content-type') || '').toLowerCase();
      if (!mime.startsWith('image/')) {
        headerCache.set(game.id, null);
        return null;
      }
      const bytes = new Uint8Array(await r.arrayBuffer());
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      headerCache.set(game.id, url);
      return url;
    } catch (_) {
      // Do not cache transient network/offline failures so reconnecting & Refresh recovers the hero banner.
      return null;
    }
  }

  const hasTool = name => tools.some(t => t.name === name);
  const gameById = id => games.find(g => g.id === id);
  const shelfByGameId = id => shelves.find(s => s.game_id === id);
  const renderAvatar = name => el('img', {
    class: 'user-avatar',
    src: '/default-avatar.svg',
    alt: (name || 'User') + ' avatar',
    width: '24',
    height: '24',
  });
  const personName = id => {
    if (id === 'person-maya' || id === 'questshelf-maya' || id === 'owner') return 'Maya Chen';
    const f = friends.find(x => x.friend_id === id);
    return f ? f.name : String(id || '').replace(/^friend-/, '').replace(/\b\w/g, c => c.toUpperCase());
  };

  async function request(url, method = 'GET', payload) {
    let r;
    try {
      r = await fetch(url, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
        ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}),
      });
    } catch (_) {
      throw Object.assign(Error('Cannot connect to QuestShelf. Check your connection and try again.'), { code: 'network_error' });
    }
    let out;
    try {
      out = await r.json();
    } catch (_) {
      if (!r.ok) throw Object.assign(Error('QuestShelf could not complete the request (HTTP ' + r.status + ').'), { code: 'http_' + r.status });
      throw Object.assign(Error('QuestShelf returned an unreadable response.'), { code: 'invalid_response' });
    }
    if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), { code: 'http_' + r.status });
    return out;
  }

  async function call(name, args = {}) {
    const r = await request('/api/call', 'POST', { name, arguments: args });
    if (!['ok', 'committed', 'ready'].includes(r.status)) {
      let msg = r.message || '';
      if (/inputSchema|additionalProperties|does not match/i.test(msg)) {
        if (/hours_logged/i.test(msg)) msg = 'Total hours logged must be between 0 and 5000.';
        else if (/max_hours/i.test(msg)) msg = 'Max completion hours must be between 1 and 500.';
        else if (/muted_tags/i.test(msg)) msg = 'Muted tags must have at most 40 tags, each 60 characters or fewer.';
        else if (/min_hud_font_pt/i.test(msg)) msg = 'Minimum HUD font size must be between 6 and 36 pt.';
        else if (/max_session_minutes/i.test(msg)) msg = 'Max session length must be between 10 and 480 minutes.';
        else if (/rating/i.test(msg)) msg = 'Rating must be between 0 and 10.';
        else if (/note/i.test(msg)) msg = 'Note is too long; please shorten it and try again.';
        else msg = 'Please check the entered values and try again.';
      }
      const friendly = {
        stale_version: 'Library changed in another session. Untouched fields now show the latest values; your edits are kept below—review them and save again.',
        permission_denied: 'This action is currently read-only.',
        invalid_arguments: msg || 'Please check your inputs and try again.',
        conflict: msg || 'An open poll already exists or this ID is already in use.',
        invalid_state: msg || 'This action is not allowed in the current state.',
        not_found: msg || 'The requested game or poll could not be found.',
      }[r.status] || msg || 'Request could not be completed.';
      throw Object.assign(Error(friendly), { code: r.status });
    }
    return r;
  }

  const hasCover = g => Boolean(g?.asset_ids?.length || g?.provenance?.local_cover);
  const isEstField = (g, field) => Boolean((g?.provenance?.estimated_fields || []).includes(field));
  const ratingType = g => {
    const t = g?.provenance?.rating_source_type;
    if (t) return t;
    const cs = g?.provenance?.critic_source || '';
    if (/Metacritic/i.test(cs)) return 'metacritic';
    if (/Steam Store User Reviews/i.test(cs)) return 'steam_user_reviews';
    return 'estimated';
  };
  const ratingLabel = g => ({
    metacritic: 'Metacritic: ',
    steam_user_reviews: 'Steam user reviews: ',
    estimated: 'Estimated rating: ',
  }[ratingType(g)]);
  const ratingValueText = g => {
    const v = Number(g?.critic_rating || 0);
    const t = ratingType(g);
    if (t === 'metacritic') return Math.round(v * 10) + ' / 100';
    if (t === 'steam_user_reviews') return Math.round(v * 10) + '% positive';
    return v.toFixed(1) + ' / 10 (est.)';
  };
  const ratingShortText = g => {
    const v = Number(g?.critic_rating || 0);
    const t = ratingType(g);
    if (t === 'metacritic') return 'MC ' + Math.round(v * 10);
    if (t === 'steam_user_reviews') return 'Steam ' + Math.round(v * 10) + '%';
    return 'Est. ' + v.toFixed(1);
  };

  async function loadCoverAsset(game) {
    if (!game) return null;
    if (game.asset_ids?.length && hasTool(TOOLS.assetRead)) {
      const assetId = game.asset_ids[0];
      const key = game.id + ':' + assetId;
      if (coverCache.has(key)) return coverCache.get(key);
      try {
        const res = await call(TOOLS.assetRead, { game_id: game.id, asset_id: assetId });
        const file = res.file;
        const bytes = decodeBase64(file.base64);
        const mime = file.mime_type || 'image/jpeg';
        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
        const entry = { url, bytes, mime, filename: file.filename || assetId + '.jpg' };
        coverCache.set(key, entry);
        return entry;
      } catch (_) {
        return null;
      }
    }
    const localPath = game.provenance?.local_cover;
    if (typeof localPath === 'string' && localPath.startsWith('/covers/')) {
      const key = game.id + ':' + localPath;
      if (coverCache.has(key)) return coverCache.get(key);
      try {
        const r = await fetch(localPath);
        if (!r.ok) return null;
        const bytes = new Uint8Array(await r.arrayBuffer());
        const mime = r.headers.get('content-type') || 'image/jpeg';
        const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
        const entry = { url, bytes, mime, filename: 'cover-' + game.id + '.jpg' };
        coverCache.set(key, entry);
        return entry;
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  // Persistent chrome
  const statusEl = el('p', { role: 'status', 'aria-live': 'polite', id: 'status', tabindex: '-1' }, 'Connecting to QuestShelf…');
  const toastEl = el('div', { class: 'qs-toast', role: 'status', 'aria-live': 'polite', hidden: true });
  let toastTimer = null;
  function showToast(msg, isError = false) {
    clearTimeout(toastTimer);
    if (!msg) {
      toastEl.hidden = true;
      toastEl.textContent = '';
      delete toastEl.dataset.error;
      return;
    }
    toastEl.textContent = msg;
    if (isError) toastEl.dataset.error = 'true';
    else delete toastEl.dataset.error;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4500);
  }
  const searchInput = el('input', {
    type: 'search',
    class: 'top-search',
    placeholder: 'Search games, genres, or tags…',
    'aria-label': 'Search games',
  });
  const prefsBtn = el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPreferencesDialog() }, 'Preferences');
  const refreshBtn = el('button', { type: 'button', class: 'btn btn-sm', onclick: () => refreshAll({ flash: 'Refreshed QuestShelf.' }).catch(err => showError(err, { toast: true })) }, 'Refresh');
  const topNavEl = el('nav', { class: 'top-nav', 'aria-label': 'Primary navigation' });
  const headerControlsEl = el('div', { class: 'header-controls' });
  const mainEl = el('main', { class: 'page-main', id: 'page-main' });

  // Guard against double-tap / double-click landing inside a newly opened modal or on underlying page links right after closing.
  let lastPointer = { x: -1, y: -1, t: 0 };
  let modalOpenPos = null;
  let modalInteracted = false;
  let modalClosePos = null;
  const nearPoint = (ev, pt) => pt && pt.x >= 0 && Math.hypot((ev.clientX || 0) - pt.x, (ev.clientY || 0) - pt.y) < 64;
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

  const dialog = el('dialog', { 'aria-label': 'QuestShelf dialog' });
  const form = el('form', { novalidate: true });
  const formTitle = el('h2', {});
  const fieldsEl = el('div', { class: 'fields' });
  const formErrorEl = el('p', { role: 'alert', class: 'form-error' });
  const cancelBtn = el('button', { type: 'button', class: 'btn', onclick: () => closeModalSafely() }, 'Cancel');
  const submitBtn = el('button', { type: 'submit', class: 'btn btn-pink' }, 'Save');
  form.append(formTitle, fieldsEl, formErrorEl, el('div', { class: 'form-actions' }, cancelBtn, submitBtn));
  dialog.append(form);
  dialog.addEventListener('input', () => { modalInteracted = true; }, true);
  dialog.addEventListener('change', () => { modalInteracted = true; }, true);
  dialog.addEventListener('keydown', () => { modalInteracted = true; }, true);

  function closeModalSafely(tapPos = null) {
    const now = performance.now();
    const pos = tapPos || (lastPointer.x >= 0 ? lastPointer : null);
    modalClosePos = pos ? { x: pos.x, y: pos.y, t: now } : null;
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener('close', () => {
    const now = performance.now();
    if (!modalClosePos || now - modalClosePos.t > 200) {
      modalClosePos = lastPointer.x >= 0 ? { x: lastPointer.x, y: lastPointer.y, t: now } : null;
    }
  });
  dialog.addEventListener('click', ev => {
    if (isPointerClick(ev)) {
      const now = performance.now();
      if (!modalInteracted && modalOpenPos && now - modalOpenPos.t < 650 && nearPoint(ev, modalOpenPos)) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }
  }, true);
  document.addEventListener('click', ev => {
    if (isPointerClick(ev) && !dialog.contains(ev.target)) {
      const now = performance.now();
      if (modalClosePos && now - modalClosePos.t < 800 && nearPoint(ev, modalClosePos)) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }
  }, true);

  const headerEl = el(
    'header',
    { class: 'site-header' },
    el(
      'div',
      { class: 'header-inner' },
      el('a', { href: '/', class: 'brand-link', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'QuestShelf'),
      topNavEl,
      headerControlsEl
    )
  );

  const footerEl = el(
    'footer',
    { class: 'site-footer' },
    el(
      'div',
      { class: 'footer-inner' },
      el('div', {}, el('strong', {}, 'QuestShelf'), ' · Personal game library, playtime estimates, play journal & co-op polls'),
      el('div', {}, 'Game covers & metadata via Steam Store & SteamSpy · Extended completion tiers, HUD size & session lengths are estimates')
    )
  );

  document.querySelector('#app').replaceChildren(headerEl, mainEl, footerEl, dialog, toastEl);

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  let navIdSeq = 0;
  function currentNavState() {
    const st = history.state && typeof history.state === 'object' ? history.state : {};
    return {
      navId: st.navId || ++navIdSeq,
      scrollY: Number.isFinite(st.scrollY) ? st.scrollY : 0,
      journalShown: Number.isFinite(st.journalShown) ? st.journalShown : 60,
      libraryShown: Number.isFinite(st.libraryShown) ? st.libraryShown : 60,
      excludedExpanded: Boolean(st.excludedExpanded),
    };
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

  function showStatus(msg, { toast = false } = {}) {
    statusEl.textContent = msg;
    delete statusEl.dataset.error;
    if (toast && msg) showToast(msg, false);
  }
  function showError(err, { toast = false } = {}) {
    const msg = friendlyErrorText(err);
    statusEl.textContent = msg;
    statusEl.dataset.error = 'true';
    if (toast) showToast(msg, true);
    // Each view places the status line itself: when a view fails before it is drawn, show it here.
    if (!statusEl.isConnected) {
      const heading = isNetworkError(err) ? 'Cannot connect to QuestShelf' : 'This page could not be shown';
      mainEl.replaceChildren(
        el(
          'div',
          { class: 'empty-box' },
          el('h2', {}, heading),
          statusEl,
          el(
            'div',
            { class: 'hero-actions' },
            isNetworkError(err)
              ? el('button', { type: 'button', class: 'btn btn-pink', onclick: () => showRoute().catch(showError) }, 'Try again')
              : null,
            el('button', { type: 'button', class: isNetworkError(err) ? 'btn' : 'btn btn-pink', onclick: () => navigate('/') }, 'Back to Home')
          )
        )
      );
    }
  }

  function navigate(url, { replace = false, flash = null, fromSearch = false, focusKey = null, scrollToPoll = false } = {}) {
    clearTimeout(scrollSaveTimer);
    if (!fromSearch) clearTimeout(searchTmr);
    if (!replace) saveNavState({ scrollY: window.scrollY });
    suppressScrollSaveUntil = performance.now() + 250;
    if (replace) {
      const cur = currentNavState();
      history.replaceState({ ...cur, scrollY: window.scrollY }, '', url);
    } else if (location.pathname + location.search !== url) {
      history.pushState({ navId: ++navIdSeq, scrollY: 0, journalShown: 60, libraryShown: 60, excludedExpanded: false }, '', url);
    }
    route = parseRoute();
    const shouldFocusPoll = Boolean(scrollToPoll && route.view === 'polls' && route.pollId && window.innerWidth <= 900);
    const targetScrollY = (replace || shouldFocusPoll) ? null : 0;
    if (!replace && !shouldFocusPoll) window.scrollTo(0, 0);
    showRoute({ flash, fromSearch, restoreScrollY: targetScrollY, focusKey, scrollToPoll: shouldFocusPoll }).catch(showError);
  }

  function openPreviewModal(title, entry) {
    const dlg = el(
      'dialog',
      { class: 'media-preview', 'aria-label': title },
      el('h2', {}, title),
      el('img', { src: entry.url, alt: title }),
      el(
        'div',
        { class: 'form-actions' },
        el('button', { type: 'button', class: 'btn', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, 'Download Cover'),
        el('button', { type: 'button', class: 'btn btn-pink', onclick: () => dlg.close() }, 'Close preview')
      )
    );
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  // A poll is open for voting only while its status is open and its closing time has not passed.
  function pollPhase(p) {
    if (p.status !== 'open') return 'closed';
    return p.voting_expired ? 'ended' : 'open';
  }
  function pollPill(p, openText = 'Open') {
    const phase = pollPhase(p);
    const text = phase === 'open' ? openText : phase === 'ended' ? 'Voting ended' : 'Closed';
    return el('span', { class: phase === 'open' ? 'pill pill-playing' : 'pill' }, text);
  }

  // After a successful save the page is re-drawn, so the button that opened the dialog is gone.
  // Focus its re-drawn twin (same label), or the status line, instead of leaving focus on <body>.
  function restoreFocus(openerLabel) {
    const twin = openerLabel ? [...mainEl.querySelectorAll('button, a'), ...headerControlsEl.querySelectorAll('button')].find(b => b.textContent.trim() === openerLabel) : null;
    (twin || statusEl).focus({ preventScroll: true });
  }

  function openModal({ operation, title, submitLabel, buildFields, onSubmit }) {
    if (dialog.open) return;
    const opener = document.activeElement;
    const openerLabel = opener && opener !== document.body ? opener.textContent.trim() : '';
    dialog.dataset.operation = operation;
    formTitle.textContent = title;
    submitBtn.textContent = submitLabel;
    formErrorEl.textContent = '';
    delete formErrorEl.dataset.code;
    fieldsEl.replaceChildren();
    const built = buildFields(fieldsEl);
    const readValues = typeof built === 'function' ? built : built.readValues;
    const refreshFromState = typeof built === 'function' ? null : built.refreshFromState;
    let currentExpectedVersion = structuredClone(version);
    let pendingWrite = null;

    form.onsubmit = async ev => {
      ev.preventDefault();
      if (busy) return;
      const submitTapPos = lastPointer.x >= 0 ? { ...lastPointer } : null;
      busy = true;
      submitBtn.disabled = true;
      formErrorEl.textContent = '';
      delete formErrorEl.dataset.code;
      try {
        const values = readValues();
        const sig = JSON.stringify(values);
        if (!pendingWrite || pendingWrite.sig !== sig) {
          pendingWrite = { sig, request_id: 'web-' + crypto.randomUUID() };
        }
        await onSubmit(values, currentExpectedVersion, pendingWrite.request_id);
        closeModalSafely(submitTapPos);
        restoreFocus(openerLabel);
      } catch (err) {
        if (err.code === 'stale_version') {
          try {
            const keepY = window.scrollY;
            await loadWorkspaceState();
            if (typeof refreshFromState === 'function') refreshFromState();
            await renderCurrentRoute({ restoreScrollY: keepY });
            currentExpectedVersion = structuredClone(version);
            pendingWrite = null;
          } catch (_) {
            // Keep existing error if refresh itself fails offline
          }
        }
        formErrorEl.textContent = friendlyErrorText(err);
        formErrorEl.dataset.code = err.code || (isNetworkError(err) ? 'network_error' : 'request_failed');
      } finally {
        busy = false;
        submitBtn.disabled = false;
      }
    };
    const openNow = performance.now();
    modalInteracted = false;
    modalOpenPos = lastPointer.x >= 0 ? { ...lastPointer, t: openNow } : null;
    dialog.showModal();
    fieldsEl.querySelector('input,textarea,select')?.focus();
  }

  function renderHeader() {
    const navLink = (label, href, active) => el('a', {
      href,
      'aria-current': active ? 'page' : false,
      onclick: ev => { ev.preventDefault(); navigate(href); },
    }, label);

    topNavEl.replaceChildren(
      navLink('Home', '/', route.view === 'home'),
      navLink('Games', '/library', route.view === 'library' || route.view === 'game'),
      navLink('Play Log', '/journal', route.view === 'journal'),
      navLink('Friends & Polls', '/polls', route.view === 'polls'),
      navLink('Recommended', '/recommended', route.view === 'recommended')
    );

    // Keep searchInput, Preferences, and Refresh attached in place so slow typing and keyboard Refresh never lose focus.
    if (searchInput.parentNode !== headerControlsEl) headerControlsEl.prepend(searchInput);
    if (hasTool(TOOLS.prefsUpdate)) {
      if (prefsBtn.parentNode !== headerControlsEl) headerControlsEl.append(prefsBtn);
    } else if (prefsBtn.parentNode === headerControlsEl) {
      prefsBtn.remove();
    }
    if (refreshBtn.parentNode !== headerControlsEl) headerControlsEl.append(refreshBtn);
  }

  function buildCoverCard(g, coverJobs) {
    const sh = shelfByGameId(g.id);
    const href = '/games/' + encodeURIComponent(g.id);
    const imgWrap = el('div', { class: 'cover-img-wrap' }, el('small', {}, g.title.slice(0, 14)));
    if (hasCover(g)) coverJobs.push({ game: g, slot: imgWrap });

    return el(
      'a',
      {
        href,
        class: 'cover-card',
        'data-game-id': g.id,
        onclick: ev => { ev.preventDefault(); navigate(href); },
      },
      imgWrap,
      el(
        'div',
        { class: 'cover-card-body' },
        el('div', { class: 'cover-card-title' }, g.title),
        el('div', { class: 'pill-row' }, statusPill(sh?.status)),
        el(
          'div',
          { class: 'cover-card-meta' },
          el('span', {}, 'Main ' + fmtHours(g.playtime_hours?.main)),
          el('span', {}, sh?.rating != null ? '★ ' + Number(sh.rating).toFixed(1) : ratingShortText(g))
        )
      )
    );
  }

  async function hydrateCovers(jobs, ticket) {
    // Let a pending workspace re-read go first: the Web Host serves tool calls in order, and many
    // cover reads queued ahead of it would delay outside changes from showing up.
    if (pendingReload) await pendingReload.catch(() => {});
    // A few reads at a time, and none for a page that is no longer shown, so leaving a page with
    // many covers does not leave a long queue of reads in front of the next page's tool calls.
    const queue = jobs.slice();
    const worker = async () => {
      while (queue.length && ticket === renderTicket) {
        const { game, slot } = queue.shift();
        if (!slot.isConnected) continue;
        const entry = await loadCoverAsset(game);
        if (ticket !== renderTicket || !slot.isConnected) continue;
        if (entry) slot.replaceChildren(el('img', { src: entry.url, alt: game.title + ' cover art' }));
      }
    };
    await Promise.all(Array.from({ length: Math.min(COVER_READ_CONCURRENCY, queue.length) }, worker));
  }

  // ─── VIEW 1: Backloggd-style Home Page (/) ──────────────────────────────
  async function renderHomeView(ticket, onDomReady = null) {
    document.title = 'QuestShelf · Video Game Collection & Play Tracker';
    const totalLogs = shelves.reduce((n, s) => n + (s.play_history ? s.play_history.length : 1), 0);
    const ratedCount = shelves.filter(s => s.rating != null).length;
    const playedCount = shelves.filter(s => s.status === 'playing' || s.status === 'completed' || s.status === 'dropped').length;

    const heroActions = el(
      'div',
      { class: 'hero-actions' },
      el('a', { href: '/library', class: 'btn btn-pink', onclick: ev => { ev.preventDefault(); navigate('/library'); } }, 'Browse full library (' + games.length + ')'),
      el('a', { href: '/recommended', class: 'btn', onclick: ev => { ev.preventDefault(); navigate('/recommended'); } }, 'Personal recommendations')
    );
    if (hasTool(TOOLS.pollCreate)) {
      heroActions.append(el('button', { type: 'button', class: 'btn', onclick: () => openPollDialog(null) }, 'New game-night poll'));
    }

    const hero = el(
      'section',
      { class: 'home-hero' },
      el('h1', {}, 'QuestShelf'),
      el('p', { class: 'home-hero-sub' }, 'Discover, collect, log completion times, and coordinate co-op game nights.'),
      el(
        'div',
        { class: 'hero-stats' },
        el('div', { class: 'hero-stat' }, el('small', {}, 'Played'), el('strong', {}, String(playedCount))),
        el('div', { class: 'hero-stat' }, el('small', {}, 'Games'), el('strong', {}, String(games.length))),
        el('div', { class: 'hero-stat' }, el('small', {}, 'Ratings'), el('strong', {}, String(ratedCount))),
        el('div', { class: 'hero-stat' }, el('small', {}, 'Play Logs'), el('strong', {}, String(totalLogs))),
        el('div', { class: 'hero-stat' }, el('small', {}, 'Polls'), el('strong', {}, String(polls.length)))
      ),
      heroActions
    );

    // 6-column cover poster grid (showcasing top-rated & recently played real titles)
    const coverJobs = [];
    const withCovers = games.filter(hasCover);
    const featured = (withCovers.length >= 12 ? withCovers : games)
      .slice()
      .sort((a, b) => {
        const sa = shelfByGameId(a.id);
        const sb = shelfByGameId(b.id);
        const rank = s => (s?.status === 'playing' ? 3 : s?.status === 'completed' ? 2 : s?.status === 'backlog' ? 1 : 0);
        return (b.critic_rating - a.critic_rating) || (rank(sb) - rank(sa)) || a.title.localeCompare(b.title);
      })
      .slice(0, 12);
    const coverGrid = el('div', { class: 'cover-grid', id: 'cover-grid' });
    for (const g of featured) coverGrid.append(buildCoverCard(g, coverJobs));

    const openPolls = polls.filter(p => pollPhase(p) === 'open');
    const openPoll = openPolls[0] || null;
    const endedPoll = openPoll ? null : polls.find(p => pollPhase(p) === 'ended');
    let pollSummaryText = endedPoll
      ? 'Voting on “' + endedPoll.title + '” has ended. Close the poll to see the winner.'
      : 'Compare friend libraries and vote on co-op candidates.';
    if (openPoll) {
      const voterNames = [...new Set(openPoll.votes.map(v => personName(v.voter_id)))];
      const candText = plural(openPoll.candidate_game_ids.length, 'candidate game');
      if (voterNames.length > 0) {
        pollSummaryText = plural(openPoll.votes.length, 'vote') + ' from ' + voterNames.join(', ') + ' across ' + candText + '.';
      } else {
        pollSummaryText = 'No votes yet across ' + candText + (openPoll.invited_friend_ids.length ? ' (invited: ' + openPoll.invited_friend_ids.map(personName).join(', ') + ').' : '.');
      }
    }
    const highlights = el(
      'div',
      { class: 'home-highlight-list' },
      el(
        'div',
        { class: 'home-highlight-row' },
        el('h3', {}, 'Track your personal game collection & playtime estimates'),
        el('p', {}, 'Maya Chen currently tracks ' + plural(shelves.length, 'shelf entry', 'shelf entries') + ' across PC, Handheld, Switch, PS5, and Xbox — with SteamSpy player medians and completion estimates on every game detail page.'),
        el('div', { class: 'hero-actions' }, el('a', { href: '/library?status=backlog', class: 'btn btn-sm btn-pink', onclick: ev => { ev.preventDefault(); navigate('/library?status=backlog'); } }, 'Open Backlog shelf'))
      ),
      el(
        'div',
        { class: 'home-highlight-row' },
        el('h3', {}, 'Express your thoughts with dated play logs'),
        el('p', {}, plural(totalLogs, 'recorded play session') + ' with human-readable dates, hours played, ratings, and drop-reason guardrails that feed your recommendation engine.'),
        el('div', { class: 'hero-actions' }, el('a', { href: '/journal', class: 'btn btn-sm', onclick: ev => { ev.preventDefault(); navigate('/journal'); } }, 'Open Play Log journal'))
      ),
      el(
        'div',
        { class: 'home-highlight-row' },
        el('h3', {}, openPoll ? 'Active Co-Op Poll: ' + openPoll.title : 'Coordinate game nights with friends'),
        el('p', {}, pollSummaryText),
        el('div', { class: 'hero-actions' }, el('a', { href: '/polls', class: 'btn btn-sm', onclick: ev => { ev.preventDefault(); navigate('/polls'); } }, 'Open Friends & Polls'))
      )
    );

    mainEl.replaceChildren(
      el('div', { class: 'status-row' }, statusEl, el('span', {}, 'Signed in as Maya Chen')),
      hero,
      el('div', { class: 'section-bar' }, el('h2', {}, 'Featured Library & Recent Covers'), el('a', { href: '/library', onclick: ev => { ev.preventDefault(); navigate('/library'); } }, 'See all ' + plural(games.length, 'game') + ' →')),
      coverGrid,
      highlights
    );
    onDomReady?.();
    await hydrateCovers(coverJobs, ticket);
    return plural(games.length, 'game') + ' · ' + shelves.length + ' in library · ' + plural(openPolls.length, 'active poll');
  }

  // ─── VIEW 2: Full Library & Shelf Browser (/library) ─────────────────────
  async function renderLibraryView(ticket, { fromSearch = false, onDomReady = null } = {}) {
    document.title = 'Game Library · QuestShelf';
    if (!fromSearch) searchInput.value = route.q || '';
    const q = normalizeSearchText(route.q || '');
    const shelfById = new Map(shelves.map(s => [s.game_id, s]));

    const shown = games.filter(g => {
      const sh = shelfById.get(g.id);
      const onShelf = Boolean(route.status) && route.status !== 'all';
      if (onShelf && sh?.status !== route.status) return false;
      // On a shelf tab the platform is the one the game is owned on, as in questshelf.catalog.search.
      if (route.platform && !((onShelf ? sh.owned_platforms : g.platforms) || []).includes(route.platform)) return false;
      if (q) {
        // Tags and genres are found both as stored and as the page shows them ("first person");
        // punctuation, accents, apostrophes and trademark symbols are ignored.
        const words = [g.genre || '', ...(g.tags || [])];
        const hay = normalizeSearchText([g.id, g.title, ...words, GENRE_LABELS[g.genre] || '', ...words.map(humanTag), g.summary || ''].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sortMode = ['rating', 'title', 'release', 'hours'].includes(route.sort) ? route.sort : 'rating';
    const relTs = g => {
      const iso = g.provenance?.release_date_iso || g.provenance?.release_date || g.updated_at || '';
      const t = Date.parse(iso);
      return Number.isFinite(t) ? t : 0;
    };
    shown.sort((a, b) => {
      if (sortMode === 'title') return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
      if (sortMode === 'release') return relTs(b) - relTs(a) || a.title.localeCompare(b.title);
      if (sortMode === 'hours') return (a.playtime_hours?.main ?? 999) - (b.playtime_hours?.main ?? 999) || a.title.localeCompare(b.title);
      return (b.critic_rating || 0) - (a.critic_rating || 0) || a.id.localeCompare(b.id);
    });

    const statusTabs = el('div', { class: 'pill-row' });
    for (const [sid, slabel] of [['all', 'All Games'], ['backlog', 'Backlog'], ['playing', 'Playing'], ['completed', 'Completed'], ['dropped', 'Dropped']]) {
      const cnt = sid === 'all' ? games.length : shelves.filter(s => s.status === sid).length;
      const focusKey = 'lib-status-' + sid;
      statusTabs.append(
        el('button', {
          type: 'button',
          class: 'filter-tab',
          'data-focus-key': focusKey,
          'aria-pressed': String((route.status || 'all') === sid),
          onclick: () => navigate(libraryUrl({ ...route, status: sid }), { focusKey }),
        }, slabel + ' (' + cnt + ')')
      );
    }

    const platTabs = el('div', { class: 'pill-row' });
    platTabs.append(
      el('button', {
        type: 'button',
        class: 'btn btn-sm',
        'data-focus-key': 'lib-plat-all',
        'aria-pressed': String(!route.platform),
        onclick: () => navigate(libraryUrl({ ...route, platform: '' }), { focusKey: 'lib-plat-all' }),
      }, 'All Platforms')
    );
    for (const [pid, plabel] of Object.entries(PLATFORM_LABELS)) {
      const focusKey = 'lib-plat-' + pid;
      platTabs.append(
        el('button', {
          type: 'button',
          class: 'btn btn-sm' + (route.platform === pid ? ' btn-pink' : ''),
          'data-focus-key': focusKey,
          onclick: () => navigate(libraryUrl({ ...route, platform: pid }), { focusKey }),
        }, plabel)
      );
    }

    const sortSel = el(
      'select',
      {
        'aria-label': 'Sort games',
        'data-focus-key': 'lib-sort',
        onchange: () => navigate(libraryUrl({ ...route, sort: sortSel.value }), { focusKey: 'lib-sort' }),
      },
      el('option', { value: 'rating' }, 'Highest rated'),
      el('option', { value: 'title' }, 'Title (A–Z)'),
      el('option', { value: 'release' }, 'Newest release'),
      el('option', { value: 'hours' }, 'Shortest playtime')
    );
    sortSel.value = sortMode;

    const PAGE_SIZE = 60;
    const initialCount = Math.min(shown.length, Math.max(PAGE_SIZE, currentNavState().libraryShown || PAGE_SIZE));
    const coverJobs = [];
    const grid = el('div', { class: 'cover-grid', id: 'library-grid' });
    for (const g of shown.slice(0, initialCount)) grid.append(buildCoverCard(g, coverJobs));

    const summarySmall = el('small', {});
    const moreBtn = el('button', { type: 'button', class: 'btn btn-sm' }, 'Show more games');
    const allBtn = el('button', { type: 'button', class: 'btn btn-sm btn-pink' }, 'Show all ' + shown.length + ' games');
    const pagerBar = el('div', { class: 'section-bar' }, summarySmall, el('div', { class: 'hero-actions' }, moreBtn, allBtn));
    const updatePager = () => {
      const curLen = grid.children.length;
      const rem = shown.length - curLen;
      summarySmall.textContent = curLen < shown.length
        ? 'Showing ' + curLen + ' of ' + shown.length + ' matching games'
        : plural(shown.length, 'game');
      moreBtn.hidden = rem <= 0;
      moreBtn.textContent = 'Show ' + Math.min(PAGE_SIZE, rem) + ' more';
      allBtn.hidden = rem <= 0;
      allBtn.textContent = 'Show all ' + shown.length + ' games';
    };
    const appendGames = nextEnd => {
      const from = grid.children.length;
      const batchJobs = [];
      for (const g of shown.slice(from, nextEnd)) grid.append(buildCoverCard(g, batchJobs));
      saveNavState({ libraryShown: grid.children.length, scrollY: window.scrollY });
      updatePager();
      grid.children[from]?.focus({ preventScroll: false });
      hydrateCovers(batchJobs, ticket).catch(showError);
    };
    moreBtn.addEventListener('click', () => appendGames(Math.min(shown.length, grid.children.length + PAGE_SIZE)));
    allBtn.addEventListener('click', () => appendGames(shown.length));
    updatePager();

    mainEl.replaceChildren(
      el('div', { class: 'status-row' }, statusEl, el('span', {}, 'Showing ' + plural(shown.length, 'matching game'))),
      el('div', { class: 'section-bar' }, el('h2', {}, 'Library & Shelves'), platTabs),
      el('div', { class: 'section-bar' }, statusTabs, el('label', { class: 'library-sort-wrap' }, el('span', {}, 'Sort:'), sortSel)),
      shown.length ? grid : el('div', { class: 'panel-card' }, el('h3', {}, 'No matching games'), el('p', {}, 'Clear search or platform filters to view your library.'), el('button', { type: 'button', class: 'btn btn-pink', onclick: () => navigate('/library') }, 'Reset filters')),
      shown.length ? pagerBar : null
    );
    onDomReady?.();
    await hydrateCovers(coverJobs, ticket);
    return 'Showing ' + plural(shown.length, 'game') + '.';
  }

  // ─── VIEW 3: Game Detail + Playtime Estimates (/games/:id) ──────────────
  async function renderGameDetailView(ticket, onDomReady = null) {
    let res;
    try {
      res = await call(TOOLS.gameGet, { game_id: route.gameId });
    } catch (err) {
      if (ticket !== renderTicket) return;
      if (err.code === 'not_found') {
        document.title = 'Game Not Found · QuestShelf';
        mainEl.replaceChildren(
          el('div', { class: 'status-row' }, statusEl, el('span', {}, 'Not found')),
          el(
            'section',
            { class: 'panel-card' },
            el('h1', {}, 'Game not found'),
            el('p', {}, 'We could not find a game matching “' + route.gameId + '” in your library or catalog.'),
            el('div', { class: 'hero-actions' }, el('a', { href: '/library', class: 'btn btn-pink', onclick: ev => { ev.preventDefault(); navigate('/library'); } }, '← Back to library'))
          )
        );
      } else {
        document.title = (isNetworkError(err) ? 'Connection Unavailable' : 'Unable to Load Game') + ' · QuestShelf';
        mainEl.replaceChildren(
          el('div', { class: 'status-row' }, statusEl, el('span', {}, isNetworkError(err) ? 'Offline' : 'Error')),
          el(
            'section',
            { class: 'panel-card' },
            el('h1', {}, isNetworkError(err) ? 'Cannot connect to QuestShelf' : 'This game could not be loaded'),
            el('p', {}, friendlyErrorText(err)),
            el(
              'div',
              { class: 'hero-actions' },
              el('button', { type: 'button', class: 'btn btn-pink', onclick: () => showRoute().catch(showError) }, 'Try again'),
              el('a', { href: '/library', class: 'btn', onclick: ev => { ev.preventDefault(); navigate('/library'); } }, '← Back to library')
            )
          )
        );
      }
      showError(err);
      return null;
    }
    if (ticket !== renderTicket) return;
    version = res.version;
    const g = res.game;
    const sh = res.shelf_entry || shelfByGameId(g.id);
    const updates = res.updates || [];
    document.title = g.title + ' · QuestShelf';

    const backdropSlot = el('div', { class: 'game-backdrop' });
    const posterImgSlot = el('div', { class: 'cover-img-wrap' }, el('small', {}, 'Loading cover…'));
    const posterActions = el('div', { class: 'game-poster-actions' });
    if (hasTool(TOOLS.shelfUpsert)) {
      posterActions.append(el('button', { type: 'button', class: 'btn btn-pink', onclick: () => openShelfDialog(g, sh) }, 'Log hours / update shelf'));
    }
    posterActions.append(el('a', { href: '/library', class: 'btn', onclick: ev => { ev.preventDefault(); navigate('/library'); } }, '← Back to library'));

    const shelfBox = el(
      'div',
      { class: 'shelf-box' },
      el('h3', {}, 'Your Shelf Status'),
      el('div', { class: 'pill-row' }, statusPill(sh?.status)),
      el('div', {}, el('strong', {}, 'Hours logged: '), sh ? fmtHours(sh.hours_logged) : 'Not logged'),
      el('div', {}, el('strong', {}, 'Your rating: '), sh?.rating != null ? Number(sh.rating).toFixed(1) + ' / 10' : 'Unrated'),
      el('div', {}, el('strong', {}, 'Owned on: '), sh?.owned_platforms?.length ? fmtPlats(sh.owned_platforms) : '—'),
      sh?.drop_reasons?.length ? el('div', {}, el('strong', {}, 'Drop reasons: '), sh.drop_reasons.map(r => REASON_LABELS[r] || humanReason(r)).join(', ')) : null,
      el('div', {}, el('strong', {}, ratingLabel(g)), ratingValueText(g)),
      g.provenance?.release_date ? el('div', {}, el('strong', {}, 'Release date: '), g.provenance.release_date) : null,
      el('div', {}, el('strong', {}, 'HUD text size: '), (g.hud_font_pt || 14) + ' pt (est.)'),
      el('div', {}, el('strong', {}, 'Offline play: '), (g.offline_ok ? 'Supported' : 'Online required') + (isEstField(g, 'offline_ok') ? ' (est.)' : '')),
      el('div', {}, el('strong', {}, 'Platforms: '), fmtPlats(g.platforms) + (isEstField(g, 'platforms') ? ' (est.)' : '')),
      el('div', {}, el('strong', {}, 'Co-op: '), g.coop_max_players >= 2 ? 'Up to ' + g.coop_max_players + ' players' + (isEstField(g, 'coop_max_players') ? ' (estimated)' : '') + (g.cross_play_platforms?.length ? ' (Cross-play: ' + fmtPlats(g.cross_play_platforms) + ')' : '') : 'Single-player'),
      g.provenance?.source_url ? el('div', {}, el('strong', {}, 'Store page: '), el('a', { href: g.provenance.source_url, target: '_blank', rel: 'noopener noreferrer' }, 'Steam Store ↗')) : null
    );

    const leftCol = el(
      'div',
      { class: 'game-left-col' },
      el('div', { class: 'game-poster-box' }, posterImgSlot, posterActions),
      shelfBox
    );

    // Playtime & completion estimates 4-metric bar
    const pt = g.playtime_hours || {};
    const mainEst = isEstField(g, 'playtime_hours.main');
    const extraEst = isEstField(g, 'playtime_hours.main_extra');
    const compEst = isEstField(g, 'playtime_hours.completionist');
    const rawPtSource = g.provenance?.playtime_source || '';
    const mainIsAvgOnly = !mainEst && !/median/i.test(rawPtSource) && /average playtime/i.test(rawPtSource);
    const mainCardLabel = mainEst ? 'Main / Median (est.)' : (mainIsAvgOnly ? 'SteamSpy Average' : 'SteamSpy Median');
    const ptSourceNote = rawPtSource
      ? rawPtSource
          .replace(/,\s*https?:\/\/[^\s)]+/g, '')
          .replace(/;\s*https?:\/\/[^\s)]+/g, '')
          .replace(/\s*https?:\/\/[^\s)]+/g, '')
          .replace(/\bmain_extra\b/gi, 'Main + Extra')
          .replace(/\bcompletionist\b/gi, 'Completionist')
          .replace(/\(\s*\)/g, '')
          .trim()
      : 'Playtime estimates';
    const hltbSection = el(
      'section',
      { 'aria-label': 'Playtime and completion estimates' },
      el('div', { class: 'section-bar' }, el('h2', {}, 'Playtime & Completion Estimates'), el('small', {}, ptSourceNote)),
      el(
        'div',
        { class: 'hltb-grid' },
        el('div', { class: 'hltb-card' }, el('small', {}, mainCardLabel), el('strong', {}, fmtHours(pt.main))),
        el('div', { class: 'hltb-card' }, el('small', {}, extraEst ? 'Main + Extra (est.)' : 'SteamSpy Average'), el('strong', {}, fmtHours(pt.main_extra))),
        el('div', { class: 'hltb-card' }, el('small', {}, compEst ? 'Completionist (est.)' : 'Completionist'), el('strong', {}, fmtHours(pt.completionist))),
        el('div', { class: 'hltb-card' }, el('small', {}, 'Typical Session (est.)'), el('strong', {}, (g.typical_session_minutes || 45) + ' min'))
      )
    );

    // Play log, reviews & friend/poll activity for this game (Backloggd stacked activity cards)
    const logs = (sh?.play_history || [])
      .map((entry, idx) => ({ ...entry, _idx: idx }))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || (b.seq || 0) - (a.seq || 0) || b._idx - a._idx);
    if (!logs.length && sh) {
      logs.push({ at: sh.updated_at, status: sh.status, hours_logged: sh.hours_logged, rating: sh.rating, note: sh.note, owned_platforms: sh.owned_platforms });
    }
    const feedRows = [];
    for (const entry of logs) {
      const entryPlats = entry.owned_platforms || sh?.owned_platforms || g.platforms;
      feedRows.push({
        author: 'Maya Chen',
        isPerson: true,
        badge: statusPill(entry.status),
        dateText: humanDate(entry.at),
        body: (entry.note || emptyNoteText(entry.status, entryPlats)) + ' (' + fmtHours(entry.hours_logged) + (entry.rating != null ? ' · Rated ' + Number(entry.rating).toFixed(1) + '/10' : '') + ')',
        meta: 'Owned on ' + fmtPlats(entryPlats),
      });
    }
    for (const f of friends) {
      const own = (f.owned_games || []).filter(og => og.game_id === g.id);
      if (own.length) {
        feedRows.push({
          author: f.name,
          isPerson: true,
          badge: el('span', { class: 'pill pill-pink' }, 'Friend owns'),
          dateText: own[0].added_at ? humanDate(own[0].added_at) : 'In friend library',
          body: f.name + ' owns ' + g.title + ' on ' + fmtPlats(own.map(og => og.platform)) + ' and plays across ' + fmtPlats(f.platforms) + '.',
          meta: (g.coop_max_players || 1) < 2 ? 'Single-player' : g.cross_play_platforms?.length ? 'Cross-play (' + fmtPlats(g.cross_play_platforms) + ')' : 'Same-platform multiplayer',
        });
      }
    }
    for (const u of updates.slice(0, 6)) {
      feedRows.push({
        author: u.title,
        badge: el('span', { class: 'pill' }, UPDATE_KIND_LABELS[u.kind] || 'Steam News'),
        dateText: humanDate(u.published_at),
        body: u.summary || 'Official Steam announcement.',
        meta: u.source_url ? 'Steam News announcement' : 'Catalog update',
      });
    }
    for (const p of polls) {
      if ((p.candidate_game_ids || []).includes(g.id)) {
        const vc = p.votes.filter(v => v.selected_game_ids.includes(g.id)).length;
        feedRows.push({
          author: 'Game-Night Poll · ' + p.title,
          badge: pollPill(p, 'Open poll'),
          dateText: humanDate(p.created_at),
          body: 'Nominated in this poll · ' + plural(vc, 'vote') + (p.invited_friend_ids.length ? ' · Invited: ' + p.invited_friend_ids.map(personName).join(', ') : ''),
          meta: p.max_session_minutes ? 'Session cap: ' + p.max_session_minutes + ' min' : 'Co-op nomination',
        });
      }
    }
    // Ensure at least 3 rich contextual activity cards on games with sparse history
    if (feedRows.length < 3) {
      const offlineEst = isEstField(g, 'offline_ok');
      const platEst = isEstField(g, 'platforms');
      feedRows.push({
        author: 'Accessibility & Technical Notes',
        badge: el('span', { class: 'pill' }, 'Estimates'),
        dateText: humanDate(g.updated_at),
        body: 'Estimated HUD text size: ' + (g.hud_font_pt || 14) + ' pt · Offline play ' + (g.offline_ok ? (offlineEst ? 'supported (est.)' : 'supported') : 'not supported') + ' · Typical session (est.) ' + (g.typical_session_minutes || 45) + ' min.',
        meta: 'Platforms: ' + fmtPlats(g.platforms) + (platEst ? ' (est.)' : ''),
      });
    }
    if (feedRows.length < 3) {
      feedRows.push({
        author: 'Playtime & Rating Summary',
        badge: el('span', { class: 'pill pill-completed' }, mainEst ? 'Estimates' : 'SteamSpy'),
        dateText: ratingShortText(g),
        body: (mainEst ? 'Estimated main playtime ' : (mainIsAvgOnly ? 'SteamSpy average playtime ' : 'SteamSpy median playtime ')) + fmtHours(pt.main) + ', ' + (extraEst ? 'Main + Extra (est.) ' : 'SteamSpy avg ') + fmtHours(pt.main_extra) + ', and Completionist (est.) ' + fmtHours(pt.completionist) + '.',
        meta: 'Genre: ' + (GENRE_LABELS[g.genre] || humanReason(g.genre || 'adventure')),
      });
    }

    const logList = el('div', { class: 'game-feed-list' });
    for (const item of feedRows) {
      logList.append(
        el(
          'div',
          { class: 'game-feed-row' },
          el('div', { class: 'journal-row-head' }, item.isPerson ? renderAvatar(item.author) : null, el('span', { class: 'journal-row-title' }, item.author), item.badge, el('span', { class: 'journal-row-date' }, item.dateText)),
          el('p', { class: 'journal-row-note' }, item.body),
          el('small', { class: 'journal-row-date' }, item.meta)
        )
      );
    }

    const rightCol = el(
      'div',
      { class: 'game-right-col' },
      el(
        'div',
        { class: 'game-header-block' },
        el('h1', { class: 'game-title' }, g.title),
        el(
          'div',
          { class: 'pill-row' },
          g.genre ? el('span', { class: 'pill pill-pink' }, GENRE_LABELS[g.genre] || humanReason(g.genre)) : null,
          ...(g.platforms || []).map(pl => el('span', { class: 'pill' }, PLATFORM_LABELS[pl] || pl)),
          ...(g.tags || []).slice(0, 6).map(t => el('span', { class: 'pill' }, humanReason(t)))
        )
      ),
      el('p', { class: 'game-desc' }, g.summary || 'Tracked in your personal QuestShelf catalog.'),
      hltbSection,
      el('section', { 'aria-label': 'Play log and activity' }, el('div', { class: 'section-bar' }, el('h2', {}, 'Play Log, Reviews & Activity (' + feedRows.length + ')'), el('a', { href: '/journal', onclick: ev => { ev.preventDefault(); navigate('/journal'); } }, 'View full journal →')), logList)
    );

    mainEl.replaceChildren(
      el('div', { class: 'status-row' }, statusEl, el('span', {}, 'Updated ' + humanDate(g.updated_at))),
      backdropSlot,
      el('div', { class: 'game-layout' }, leftCol, rightCol)
    );
    onDomReady?.();

    // Load sharp wide landscape hero art + portrait cover in parallel (never stretch portrait cover into wide header)
    const [headerUrl, entry] = await Promise.all([loadHeaderAsset(g), loadCoverAsset(g)]);
    if (ticket !== renderTicket || !posterImgSlot.isConnected) return;
    if (headerUrl) {
      backdropSlot.replaceChildren(el('img', { src: headerUrl, alt: g.title + ' header artwork' }));
    }
    if (entry) {
      posterImgSlot.replaceChildren(
        el('img', { src: entry.url, alt: g.title + ' cover art', onclick: () => openPreviewModal(g.title + ' Cover', entry) })
      );
      posterActions.append(
        el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPreviewModal(g.title + ' Cover', entry) }, 'Enlarge cover'),
        el('button', { type: 'button', class: 'btn btn-sm', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, 'Download Cover')
      );
    } else {
      posterImgSlot.replaceChildren(el('small', {}, 'No cover image attached'));
    }
    return 'Loaded ' + g.title + '.';
  }

  // ─── VIEW 4: Play Log Journal (/journal — matches Backloggd Reviews) ────
  async function renderJournalView(ticket, onDomReady = null) {
    document.title = 'Play Log & Reviews · QuestShelf';
    const entries = [];
    for (const s of shelves) {
      const g = gameById(s.game_id);
      const hist = s.play_history?.length ? s.play_history : [{ at: s.updated_at, status: s.status, hours_logged: s.hours_logged, rating: s.rating, note: s.note, owned_platforms: s.owned_platforms }];
      for (let i = 0; i < hist.length; i++) {
        const h = hist[i];
        if (route.status && route.status !== 'all' && h.status !== route.status) continue;
        entries.push({ ...h, _idx: i, game: g, game_id: s.game_id, title: g?.title || s.game_id, platforms: h.owned_platforms || s.owned_platforms || g?.platforms || [] });
      }
    }
    entries.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || (b.seq || 0) - (a.seq || 0) || b._idx - a._idx);

    const tabs = el('div', { class: 'pill-row' });
    for (const [sid, slabel] of [['all', 'All Entries'], ['playing', 'Playing'], ['completed', 'Completed'], ['dropped', 'Dropped'], ['backlog', 'Backlog']]) {
      const focusKey = 'journal-status-' + sid;
      tabs.append(
        el('button', {
          type: 'button',
          class: 'filter-tab',
          'data-focus-key': focusKey,
          'aria-pressed': String((route.status || 'all') === sid),
          onclick: () => navigate(sid === 'all' ? '/journal' : '/journal?status=' + sid, { focusKey }),
        }, slabel)
      );
    }

    const coverJobs = [];
    const listEl = el('div', { class: 'journal-list', id: 'journal-list' });
    const addRow = e => {
      const href = '/games/' + encodeURIComponent(e.game_id);
      const thumbSlot = el('a', { href, class: 'journal-thumb', onclick: ev => { ev.preventDefault(); navigate(href); } }, el('small', {}, e.title.slice(0, 6)));
      if (hasCover(e.game)) coverJobs.push({ game: e.game, slot: thumbSlot });
      listEl.append(
        el(
          'div',
          { class: 'journal-row' },
          thumbSlot,
          el('div', { class: 'journal-row-meta' }, statusPill(e.status), el('strong', {}, e.hours_logged > 0 ? fmtHours(e.hours_logged) : (e.status === 'backlog' ? 'Not started' : '0 h')), e.rating != null ? el('span', {}, '★ ' + Number(e.rating).toFixed(1) + ' / 10') : el('span', {}, '—')),
          el(
            'div',
            { class: 'journal-row-body' },
            el('div', { class: 'journal-row-head' }, el('a', { href, class: 'journal-row-title', onclick: ev => { ev.preventDefault(); navigate(href); } }, e.title), el('span', { class: 'journal-row-date' }, humanDate(e.at))),
            el('p', { class: 'journal-row-note' }, e.note || emptyNoteText(e.status, e.platforms))
          ),
          el('div', { class: 'journal-row-meta' }, el('span', {}, fmtPlats(e.platforms)), el('a', { href, class: 'btn btn-sm', onclick: ev => { ev.preventDefault(); navigate(href); } }, 'Open game ›'))
        )
      );
    };
    const PAGE_SIZE = 60;
    const initialShown = Math.max(PAGE_SIZE, currentNavState().journalShown || PAGE_SIZE);
    entries.slice(0, initialShown).forEach(addRow);
    const moreText = el('small', {});
    const moreBar = el('div', { class: 'section-bar' }, moreText, el('button', {
      type: 'button',
      class: 'btn btn-sm',
      onclick: () => {
        const from = listEl.children.length;
        coverJobs.length = 0;
        entries.slice(from, from + PAGE_SIZE).forEach(addRow);
        saveNavState({ journalShown: listEl.children.length, scrollY: window.scrollY });
        updateMore();
        listEl.children[from]?.querySelector('a')?.focus();
        hydrateCovers(coverJobs, ticket).catch(showError);
      },
    }, 'Show older entries'));
    const updateMore = () => {
      moreText.textContent = 'Showing the latest ' + listEl.children.length + ' of ' + entries.length + ' entries.';
      moreBar.hidden = listEl.children.length >= entries.length;
    };
    updateMore();

    mainEl.replaceChildren(
      el('div', { class: 'status-row' }, statusEl, el('span', {}, plural(entries.length, 'journal entry', 'journal entries'))),
      el('div', { class: 'section-bar' }, el('h2', {}, 'Play Log & Reviews'), tabs),
      entries.length ? listEl : el('div', { class: 'panel-card' }, el('p', {}, 'No play log entries match this filter.')),
      moreBar
    );
    onDomReady?.();
    await hydrateCovers(coverJobs, ticket);
    return 'Showing ' + plural(entries.length, 'journal entry', 'journal entries') + '.';
  }

  // ─── VIEW 5: Friends & Game-Night Polls (/polls & /polls/:id) ────────────
  async function renderPollsView(ticket, { onDomReady = null, scrollToPoll = false } = {}) {
    document.title = 'Friends & Game-Night Polls · QuestShelf';
    const sortedPolls = polls
      .map((p, idx) => ({ p, idx }))
      .sort((a, b) => Date.parse(b.p.created_at) - Date.parse(a.p.created_at) || b.idx - a.idx)
      .map(x => x.p);
    const missingRequestedPoll = Boolean(route.pollId) && !sortedPolls.some(p => p.poll_id === route.pollId);
    const activePoll = route.pollId ? sortedPolls.find(p => p.poll_id === route.pollId) || null : sortedPolls[0] || null;

    const topBarRight = el('div', { class: 'hero-actions' });
    if (hasTool(TOOLS.pollCreate)) {
      topBarRight.append(el('button', { type: 'button', class: 'btn btn-pink', onclick: () => openPollDialog(null) }, 'New game-night poll'));
    }

    const listCol = el('div', { class: 'poll-list' });
    for (const p of sortedPolls) {
      const pUrl = '/polls/' + encodeURIComponent(p.poll_id);
      const voters = [...new Set(p.votes.map(v => personName(v.voter_id)))];
      const invited = p.invited_friend_ids.map(personName);
      const pollMeta = plural(p.votes.length, 'vote') +
        (voters.length ? ' (' + voters.join(', ') + ')' : '') +
        ' · Invited: ' + (invited.join(', ') || 'None');
      listCol.append(
        el(
          'button',
          {
            type: 'button',
            class: 'poll-list-item',
            'data-poll-id': p.poll_id,
            'aria-pressed': String(activePoll?.poll_id === p.poll_id),
            onclick: () => navigate(pUrl, { scrollToPoll: true }),
          },
          el('div', { class: 'pill-row' }, pollPill(p), el('small', {}, humanDate(p.created_at))),
          el('strong', {}, p.title),
          el('small', {}, pollMeta)
        )
      );
    }

    const detailCol = el('div', { class: 'game-right-col' });
    const coverJobs = [];
    if (missingRequestedPoll) {
      detailCol.append(
        el(
          'section',
          { class: 'panel-card' },
          el('h2', {}, 'Poll not found'),
          el('p', {}, 'We could not find a game-night poll matching “' + route.pollId + '”.'),
          el('div', { class: 'hero-actions' }, el('a', { href: '/polls', class: 'btn btn-pink btn-sm', onclick: ev => { ev.preventDefault(); navigate('/polls'); } }, 'View all polls'))
        )
      );
    } else if (activePoll) {
      const pollActions = el('div', { class: 'hero-actions' });
      pollActions.append(el('button', {
        type: 'button',
        class: 'btn btn-sm mobile-back-polls',
        onclick: () => {
          const headerH = document.querySelector('.site-header, header')?.getBoundingClientRect().height || 0;
          const y = Math.max(0, Math.round(window.scrollY + listCol.getBoundingClientRect().top - headerH - 12));
          window.scrollTo({ top: y, behavior: 'smooth' });
        },
      }, '↑ All polls'));
      if (pollPhase(activePoll) === 'ended') {
        pollActions.append(el('span', { class: 'pill' }, 'Voting ended'));
        if (hasTool(TOOLS.pollClose)) pollActions.append(el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openClosePollDialog(activePoll) }, 'Close poll'));
      } else if (activePoll.status === 'open') {
        if (hasTool(TOOLS.pollVote)) pollActions.append(el('button', { type: 'button', class: 'btn btn-pink btn-sm', onclick: () => openVoteDialog(activePoll) }, 'Cast vote'));
        if (hasTool(TOOLS.pollUpdate)) pollActions.append(el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPollDialog(activePoll) }, 'Edit poll'));
        if (hasTool(TOOLS.pollClose)) pollActions.append(el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openClosePollDialog(activePoll) }, 'Close poll'));
      } else {
        pollActions.append(el('span', { class: 'pill' }, 'Voting closed'));
      }

      const winnerNames = (activePoll.winner_game_ids || []).map(id => gameById(id)?.title || id);
      const candGrid = el('div', { class: 'cand-grid' });
      for (const gid of activePoll.candidate_game_ids) {
        const g = gameById(gid);
        const voteCount = activePoll.votes.filter(v => v.selected_game_ids.includes(gid)).length;
        const imgSlot = el('div', { class: 'cover-img-wrap' }, el('small', {}, g?.title || gid));
        if (hasCover(g)) coverJobs.push({ game: g, slot: imgSlot });
        candGrid.append(
          el(
            'div',
            { class: 'cand-card' },
            imgSlot,
            el('div', { class: 'cand-card-body' }, el('strong', {}, g?.title || gid), el('small', {}, voteCount + ' vote' + (voteCount === 1 ? '' : 's') + (g ? ' · ' + g.typical_session_minutes + ' min' : '')))
          )
        );
      }

      const votesBlock = el('div', { class: 'journal-list' });
      if (!activePoll.votes.length) {
        votesBlock.append(el('small', {}, activePoll.status === 'closed' ? 'Nobody voted on this poll, so it has no winner.' : pollPhase(activePoll) === 'ended' ? 'Nobody voted before voting ended.' : 'No votes cast on this poll yet.'));
      } else {
        for (const v of activePoll.votes) {
          const picked = v.selected_game_ids.map(id => gameById(id)?.title || id).join(', ');
          votesBlock.append(
            el(
              'div',
              { class: 'panel-card' },
              el('div', { class: 'user-avatar-wrap' }, renderAvatar(personName(v.voter_id)), el('strong', {}, personName(v.voter_id) + ' voted for ' + picked)),
              el('div', { class: 'journal-row-date' }, humanDateTime(v.voted_at) + (v.note ? ' · “' + v.note + '”' : ''))
            )
          );
        }
      }

      detailCol.append(
        el(
          'section',
          { class: 'panel-card', 'data-active-poll-id': activePoll.poll_id },
          el('div', { class: 'section-bar' }, el('h2', {}, activePoll.title), pollActions),
          el('div', { class: 'pill-row' }, pollPill(activePoll), activePoll.max_session_minutes ? el('span', { class: 'pill' }, 'Max ' + activePoll.max_session_minutes + ' min') : null, winnerNames.length ? el('span', { class: 'pill pill-completed' }, 'Winner: ' + winnerNames.join(' & ')) : null),
          el('p', {}, el('strong', {}, 'Invited: '), activePoll.invited_friend_ids.map(personName).join(', ') || 'None'),
          el('p', {}, el('strong', {}, 'Deadline: '), activePoll.closes_at ? humanDateTime(activePoll.closes_at) : 'No deadline'),
          el('h3', {}, 'Candidate Co-Op Games'),
          candGrid,
          el('h3', {}, 'Submitted Votes (' + activePoll.votes.length + ')'),
          votesBlock
        )
      );
    }

    const friendsCard = el('section', { class: 'panel-card' }, el('h3', {}, 'Friends Directory (' + friends.length + ')'));
    for (const f of friends) {
      // A game owned on two platforms is still one game.
      const ownedIds = [...new Set(f.owned_games.map(og => og.game_id))];
      const sample = ownedIds.map(id => gameById(id)?.title || id).join(', ');
      friendsCard.append(el('div', { class: 'friend-row' }, renderAvatar(f.name), el('div', {}, el('strong', {}, f.name), ' · ' + fmtPlats(f.platforms) + ' · ' + plural(ownedIds.length, 'owned game') + (sample ? ' (' + sample + ')' : ''))));
    }
    detailCol.append(friendsCard);

    mainEl.replaceChildren(
      el('div', { class: 'status-row' }, statusEl, el('span', {}, plural(polls.length, 'poll') + ' · ' + plural(friends.length, 'friend'))),
      el('div', { class: 'section-bar' }, el('h2', {}, 'Friends & Game-Night Polls'), topBarRight),
      el('div', { class: 'poll-grid' }, listCol, detailCol)
    );
    onDomReady?.();
    if (scrollToPoll && route.pollId && window.innerWidth <= 900) {
      const targetPanel = detailCol.querySelector('[data-active-poll-id]') || detailCol.firstElementChild;
      if (targetPanel) {
        const alignSelectedPoll = () => {
          if (ticket === renderTicket && targetPanel.isConnected) {
            const headerH = document.querySelector('.site-header, header')?.getBoundingClientRect().height || 0;
            const y = Math.max(0, Math.round(window.scrollY + targetPanel.getBoundingClientRect().top - headerH - 12));
            window.scrollTo({ top: y, behavior: 'instant' });
          }
        };
        alignSelectedPoll();
        requestAnimationFrame(alignSelectedPoll);
      }
    }
    await hydrateCovers(coverJobs, ticket);
    if (missingRequestedPoll) {
      showError(Error('Poll “' + route.pollId + '” was not found.'));
      return null;
    }
    return 'Loaded ' + plural(polls.length, 'game-night poll') + '.';
  }

  // ─── VIEW 6: Personalized Recommendations (/recommended) ────────────────
  async function renderRecommendedView(ticket, onDomReady = null) {
    document.title = 'Recommended Games · QuestShelf';
    const args = { pool: route.pool || 'backlog', limit: 12, include_excluded: true };
    if (route.platform) args.platform = route.platform;
    if (route.max_hours !== '' && Number.isFinite(Number(route.max_hours))) args.max_hours = Number(route.max_hours);
    if (route.offline_ok === 'true') args.offline_ok = true;
    if (route.with_friend_id) args.with_friend_id = route.with_friend_id;

    const recRes = await call(TOOLS.recommendRank, args);
    if (ticket !== renderTicket) return;
    version = recRes.version;
    const recs = recRes.recommendations || [];

    const formatRecReason = r => {
      if (r.startsWith('matches_liked_tags:')) return 'Matches liked tags: ' + r.slice('matches_liked_tags:'.length).split(',').map(humanReason).join(', ');
      if (r.startsWith('cross_play_with:')) return 'Cross-play ready with ' + personName(r.slice('cross_play_with:'.length));
      if (r === 'readable_hud') return 'Readable handheld HUD';
      if (r === 'below_hud_pref') return 'Smaller HUD font than preferred';
      if (r === 'already_owned_backlog') return 'Already in your backlog';
      return humanReason(r);
    };

    // Which games are kept out, and why, is decided by questshelf.recommend.rank; the page only words it.
    const excluded = recRes.excluded || [];
    const reasonText = r => REASON_LABELS[r] || humanReason(r);
    const formatExclusion = r => {
      if (r.kind === 'not_interested') return 'marked not interested';
      if (r.kind === 'dropped') return r.drop_reasons.length ? 'dropped due to ' + r.drop_reasons.map(reasonText).join(', ') : 'previously dropped';
      if (r.kind === 'muted_tags') return 'muted tag: ' + r.tags.map(humanTag).join(', ');
      const text = r.reason === 'too_long' ? 'too long (over 20 h main)' : reasonText(r.reason);
      return r.in_preferences ? text : text + ' — you dropped ' + r.dropped_game_ids.map(id => gameById(id)?.title || id).join(', ') + ' for this';
    };

    const coverJobs = [];
    const recGrid = el('div', { class: 'rec-grid' });
    recs.forEach((r, idx) => {
      const g = gameById(r.game_id);
      const href = '/games/' + encodeURIComponent(r.game_id);
      const imgSlot = el('div', { class: 'cover-img-wrap' }, el('small', {}, r.title || g?.title || r.game_id));
      if (hasCover(g)) coverJobs.push({ game: g, slot: imgSlot });
      recGrid.append(
        el(
          'a',
          { href, class: 'rec-card', onclick: ev => { ev.preventDefault(); navigate(href); } },
          imgSlot,
          el(
            'div',
            { class: 'rec-card-body' },
            el('div', { class: 'pill-row' }, el('span', { class: 'pill pill-pink' }, 'Rank #' + (idx + 1)), g ? el('span', { class: 'pill' }, 'Main ' + fmtHours(g.playtime_hours?.main)) : null),
            el('strong', {}, r.title || g?.title || r.game_id),
            el('small', {}, (r.reasons || []).map(formatRecReason).join(' · ') || 'Fits your active preferences')
          )
        )
      );
    });

    const exclList = el('div', { class: 'journal-list' });
    const addExcluded = list => {
      for (const ex of list) {
        exclList.append(
          el('div', { class: 'panel-card' }, el('strong', {}, ex.title), el('div', { class: 'journal-row-date' }, 'Excluded: ' + ex.reasons.map(formatExclusion).join('; ')))
        );
      }
    };
    const EXCLUDED_FIRST = 20;
    const expandExcluded = currentNavState().excludedExpanded;
    addExcluded(expandExcluded ? excluded : excluded.slice(0, EXCLUDED_FIRST));
    if (!expandExcluded && excluded.length > EXCLUDED_FIRST) {
      const allBtn = el('button', {
        type: 'button',
        class: 'btn btn-sm',
        onclick: () => {
          allBtn.remove();
          addExcluded(excluded.slice(EXCLUDED_FIRST));
          saveNavState({ excludedExpanded: true, scrollY: window.scrollY });
        },
      }, 'Show all ' + excluded.length + ' excluded games');
      exclList.append(allBtn);
    }

    mainEl.replaceChildren(
      el('div', { class: 'status-row' }, statusEl, el('span', {}, recs.length + ' recommended · ' + excluded.length + ' excluded')),
      el(
        'div',
        { class: 'section-bar' },
        el('h2', {}, 'Personalized Recommendations (' + (args.pool === 'catalog' ? 'Full Catalog' : 'My Backlog') + ')'),
        el('button', { type: 'button', class: 'btn btn-pink btn-sm', onclick: () => openRecommendFilterDialog() }, 'Tune recommendations')
      ),
      recs.length ? recGrid : el('div', { class: 'panel-card' }, el('p', {}, 'No games match your current recommendation filters.')),
      el('div', { class: 'section-bar' }, el('h2', {}, 'Excluded by your preferences & drop reasons (' + excluded.length + ')')),
      excluded.length ? exclList : el('div', { class: 'panel-card' }, el('p', {}, 'No games were excluded under your active preferences.'))
    );
    onDomReady?.();
    await hydrateCovers(coverJobs, ticket);
    return 'Ranked ' + plural(recs.length, 'recommendation') + '.';
  }

  // ─── Reusable Checkbox Group Helper (replaces native <select multiple>) ──
  function buildCheckGroup({ field, label, options, selected = [], onChange = null }) {
    const group = el('div', { class: 'check-list', role: 'group', 'aria-label': label, 'data-field': field });
    const renderOptions = (opts, selSet) => {
      group.replaceChildren();
      for (const opt of opts) {
        const box = el('input', { type: 'checkbox', value: opt.value });
        box.checked = selSet.has(opt.value);
        box.addEventListener('change', () => onChange?.());
        group.append(el('label', { class: 'check-row' }, box, el('span', {}, opt.label)));
      }
    };
    renderOptions(options, new Set(selected));
    return {
      el: group,
      getValues: () => [...group.querySelectorAll('input[type=checkbox]:checked')].map(b => b.value),
      setValues: vals => {
        const set = new Set(vals || []);
        for (const b of group.querySelectorAll('input[type=checkbox]')) b.checked = set.has(b.value);
      },
      setOptions: (opts, selVals) => renderOptions(opts, new Set(selVals || [])),
    };
  }

  // ─── Dialogs ─────────────────────────────────────────────────────────────
  function openShelfDialog(game, existing) {
    let cur = shelfByGameId(game.id) || existing || null;
    openModal({
      operation: TOOLS.shelfUpsert,
      title: 'Update Shelf · ' + game.title,
      submitLabel: 'Save shelf entry',
      buildFields: root => {
        const dirty = new Set();
        const statusSel = el('select', { 'data-field': 'status', required: true }, ...Object.entries(STATUS_LABELS).map(([k, v]) => el('option', { value: k }, v)));
        statusSel.value = cur?.status || 'playing';
        const platGroup = buildCheckGroup({
          field: 'owned_platforms',
          label: 'Owned platforms',
          options: game.platforms.map(p => ({ value: p, label: PLATFORM_LABELS[p] || p })),
          selected: cur?.owned_platforms?.length ? cur.owned_platforms : [game.platforms[0]],
          onChange: () => dirty.add('owned_platforms'),
        });
        const hrsIn = el('input', { type: 'number', min: '0', max: '5000', step: 'any', required: true, 'data-field': 'hours_logged', value: String(cur?.hours_logged ?? 0) });
        const ratingIn = el('input', { type: 'number', min: '0', max: '10', step: 'any', placeholder: 'Optional (0–10)', 'data-field': 'rating', value: cur?.rating ?? '' });
        let rememberedDropReasons = new Set(cur?.drop_reasons || []);
        const dropGroup = buildCheckGroup({
          field: 'drop_reasons',
          label: 'Drop reasons',
          options: Object.entries(REASON_LABELS).map(([k, v]) => ({ value: k, label: v })),
          selected: cur?.drop_reasons || [],
          onChange: () => {
            dirty.add('drop_reasons');
            rememberedDropReasons = new Set(dropGroup.getValues());
          },
        });
        // Keep reasons the user picks before switching status to Dropped; clear them when leaving Dropped.
        hrsIn.addEventListener('input', () => dirty.add('hours_logged'));
        hrsIn.addEventListener('change', () => dirty.add('hours_logged'));
        ratingIn.addEventListener('input', () => dirty.add('rating'));
        ratingIn.addEventListener('change', () => dirty.add('rating'));
        statusSel.addEventListener('change', () => {
          dirty.add('status');
          if (statusSel.value === 'dropped') {
            dropGroup.setValues([...rememberedDropReasons]);
          } else {
            const current = dropGroup.getValues();
            if (current.length) rememberedDropReasons = new Set(current);
            dropGroup.setValues([]);
          }
        });
        const noteIn = el('textarea', { rows: '3', maxlength: '400', placeholder: 'Session note or thoughts…', 'data-field': 'note' });
        // A save adds a new play-log entry, so the note starts empty; the last note is shown for reference only.
        const lastNote = el('p', { class: 'last-note', hidden: !cur?.note });
        const syncLastNote = noteText => {
          lastNote.hidden = !noteText;
          if (noteText) lastNote.replaceChildren(el('strong', {}, 'Last note: '), noteText);
          else lastNote.replaceChildren();
        };
        syncLastNote(cur?.note || '');

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Shelf status *'), statusSel),
          el('div', { class: 'field' }, el('span', {}, 'Owned platforms *'), platGroup.el),
          el('label', { class: 'field' }, el('span', {}, 'Total hours logged *'), hrsIn),
          el('label', { class: 'field' }, el('span', {}, 'Rating (0–10, optional)'), ratingIn),
          el('div', { class: 'field' }, el('span', {}, 'Drop reasons (when dropped)'), dropGroup.el),
          lastNote,
          el('label', { class: 'field' }, el('span', {}, 'Play log note for this session'), noteIn)
        );
        return {
          refreshFromState: () => {
            cur = shelfByGameId(game.id) || null;
            if (!dirty.has('status')) statusSel.value = cur?.status || 'playing';
            if (!dirty.has('owned_platforms')) {
              platGroup.setValues(cur?.owned_platforms?.length ? cur.owned_platforms : [game.platforms[0]]);
            }
            if (!dirty.has('hours_logged')) hrsIn.value = String(cur?.hours_logged ?? 0);
            if (!dirty.has('rating')) ratingIn.value = cur?.rating ?? '';
            if (!dirty.has('drop_reasons')) {
              rememberedDropReasons = new Set(cur?.drop_reasons || []);
              dropGroup.setValues(statusSel.value === 'dropped' ? [...rememberedDropReasons] : []);
            }
            syncLastNote(cur?.note || '');
          },
          readValues: () => {
            const plats = platGroup.getValues();
            if (!plats.length) {
              throw Object.assign(Error('Please select at least one owned platform.'), { code: 'invalid_arguments' });
            }
            const parsedHours = Number(hrsIn.value);
            if (hrsIn.value.trim() === '' || !Number.isFinite(parsedHours) || parsedHours < 0 || parsedHours > 5000) {
              throw Object.assign(Error('Total hours logged must be between 0 and 5000.'), { code: 'invalid_arguments' });
            }
            const ratingRaw = ratingIn.value.trim();
            const parsedRating = ratingRaw === '' ? null : Number(ratingRaw);
            if (parsedRating !== null && (!Number.isFinite(parsedRating) || parsedRating < 0 || parsedRating > 10)) {
              throw Object.assign(Error('Rating must be between 0 and 10.'), { code: 'invalid_arguments' });
            }
            if (noteIn.value.length > 400) {
              throw Object.assign(Error('Play log note must be 400 characters or fewer.'), { code: 'invalid_arguments' });
            }
            return {
              game_id: game.id,
              status: statusSel.value,
              owned_platforms: plats,
              hours_logged: parsedHours,
              rating: parsedRating,
              drop_reasons: dropGroup.getValues(),
              note: noteIn.value,
            };
          },
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shelfUpsert, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refreshAll({ flash: 'Updated shelf entry for ' + game.title + '.' });
      },
    });
  }

  function openPreferencesDialog() {
    openModal({
      operation: TOOLS.prefsUpdate,
      title: 'Personal Preferences & Accessibility',
      submitLabel: 'Save preferences',
      buildFields: root => {
        const dirty = new Set();
        const platGroup = buildCheckGroup({
          field: 'preferred_platforms',
          label: 'Preferred platforms',
          options: Object.entries(PLATFORM_LABELS).map(([k, v]) => ({ value: k, label: v })),
          selected: prefs?.preferred_platforms || [],
          onChange: () => dirty.add('preferred_platforms'),
        });
        const avoidGroup = buildCheckGroup({
          field: 'avoid_reasons',
          label: 'Reasons to avoid in recommendations',
          options: Object.entries(REASON_LABELS).map(([k, v]) => ({ value: k, label: v })),
          selected: prefs?.avoid_reasons || [],
          onChange: () => dirty.add('avoid_reasons'),
        });
        const mutedIn = el('input', {
          type: 'text',
          placeholder: 'Comma-separated tags (e.g. horror, first person, arcade racer)',
          'data-field': 'muted_tags',
          value: (prefs?.muted_tags || []).map(humanTag).join(', '),
        });
        const fontIn = el('input', { type: 'number', min: '6', max: '36', placeholder: 'e.g. 14', 'data-field': 'min_hud_font_pt', value: prefs?.min_hud_font_pt ?? '' });

        mutedIn.addEventListener('input', () => dirty.add('muted_tags'));
        mutedIn.addEventListener('change', () => dirty.add('muted_tags'));
        fontIn.addEventListener('input', () => dirty.add('min_hud_font_pt'));
        fontIn.addEventListener('change', () => dirty.add('min_hud_font_pt'));

        root.append(
          el('div', { class: 'field' }, el('span', {}, 'Preferred platforms'), platGroup.el),
          el('div', { class: 'field' }, el('span', {}, 'Reasons to avoid in recommendations'), avoidGroup.el),
          el('label', { class: 'field' }, el('span', {}, 'Muted tags'), mutedIn),
          el('label', { class: 'field' }, el('span', {}, 'Minimum readable handheld HUD font (pt)'), fontIn)
        );
        return {
          refreshFromState: () => {
            if (!dirty.has('preferred_platforms')) platGroup.setValues(prefs?.preferred_platforms || []);
            if (!dirty.has('avoid_reasons')) avoidGroup.setValues(prefs?.avoid_reasons || []);
            if (!dirty.has('muted_tags')) {
              mutedIn.value = (prefs?.muted_tags || []).map(humanTag).join(', ');
            }
            if (!dirty.has('min_hud_font_pt')) {
              fontIn.value = prefs?.min_hud_font_pt ?? '';
            }
          },
          readValues: () => {
            const rawSegments = mutedIn.value.split(',');
            const tags = [];
            const seen = new Set();
            for (const seg of rawSegments) {
              const trimmed = seg.trim();
              if (!trimmed) continue;
              const slug = normalizeTagSlug(trimmed);
              if (!slug) {
                throw Object.assign(Error('Muted tag “' + trimmed + '” must include letters or numbers.'), { code: 'invalid_arguments' });
              }
              if (slug.length > 60) {
                throw Object.assign(Error('Each muted tag must be 60 characters or fewer.'), { code: 'invalid_arguments' });
              }
              if (!seen.has(slug)) {
                seen.add(slug);
                tags.push(slug);
              }
            }
            if (tags.length > 40) {
              throw Object.assign(Error('You can enter at most 40 muted tags.'), { code: 'invalid_arguments' });
            }
            const fontRaw = fontIn.value.trim();
            const minHud = fontRaw === '' ? null : Number(fontRaw);
            if (minHud !== null && (!Number.isFinite(minHud) || minHud < 6 || minHud > 36)) {
              throw Object.assign(Error('Minimum HUD font size must be between 6 and 36 pt.'), { code: 'invalid_arguments' });
            }
            return {
              preferred_platforms: platGroup.getValues(),
              avoid_reasons: avoidGroup.getValues(),
              muted_tags: tags,
              not_interested: prefs?.not_interested || [],
              min_hud_font_pt: minHud,
            };
          },
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.prefsUpdate, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refreshAll({ flash: 'Saved personal preferences.' });
      },
    });
  }

  function openPollDialog(existing) {
    const isEdit = Boolean(existing);
    let cur = isEdit ? (polls.find(p => p.poll_id === existing.poll_id) || existing) : null;
    openModal({
      operation: isEdit ? TOOLS.pollUpdate : TOOLS.pollCreate,
      title: isEdit ? 'Edit Poll · ' + cur.title : 'Create Game-Night Poll',
      submitLabel: isEdit ? 'Save poll changes' : 'Create poll',
      buildFields: root => {
        const dirty = new Set();
        const titleIn = el('input', { type: 'text', required: true, maxlength: '160', placeholder: 'e.g. Friday Co-Op Night', 'data-field': 'title', value: cur?.title || '' });
        // Every co-op game in the catalogue, with the poll's current candidates first,
        // then games the user or a friend owns, then the rest by title.
        const chosen = new Set(cur ? cur.candidate_game_ids : []);
        const ownersOf = gid => {
          const names = [];
          if (shelfByGameId(gid)) names.push('You');
          for (const f of friends) if ((f.owned_games || []).some(og => og.game_id === gid)) names.push(f.name.split(' ')[0]);
          return names;
        };
        const rank = g => (chosen.has(g.id) ? 0 : ownersOf(g.id).length ? 1 : 2);
        const coopGames = games
          .filter(x => x.coop_max_players >= 2 || chosen.has(x.id))
          .sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
        const candSearch = el('input', {
          type: 'search',
          placeholder: 'Search ' + coopGames.length + ' co-op games',
          'aria-label': 'Search candidate co-op games',
          onkeydown: ev => { if (ev.key === 'Enter') ev.preventDefault(); },
        });
        const candList = el('div', { class: 'check-list', role: 'group', 'aria-label': 'Candidate co-op games' });
        const candCount = el('small', { class: 'check-count', 'aria-live': 'polite' });
        // poll.create and poll.update accept at most MAX_CANDIDATES games, so the
        // picker stops there instead of letting the save fail.
        const MAX_CANDIDATES = 10;
        const updateCount = () => {
          const n = candList.querySelectorAll('input:checked').length;
          const full = n >= MAX_CANDIDATES;
          for (const b of candList.querySelectorAll('input[type=checkbox]')) b.disabled = full && !b.checked;
          candCount.textContent = n + ' of ' + MAX_CANDIDATES + ' selected' + (full ? ' · Up to 10 games per poll' : '');
        };
        for (const g of coopGames) {
          const owners = ownersOf(g.id);
          const box = el('input', { type: 'checkbox', value: g.id });
          box.checked = chosen.has(g.id);
          box.addEventListener('change', () => {
            dirty.add('candidate_game_ids');
            updateCount();
          });
          candList.append(
            el('label', { class: 'check-row', 'data-title': normalizeSearchText(g.title) },
              box,
              el('span', {}, g.title),
              el('small', {}, 'Up to ' + g.coop_max_players + ' players · ' + g.typical_session_minutes + ' min' + (owners.length ? ' · ' + owners.join(', ') : '')))
          );
        }
        candSearch.addEventListener('input', () => {
          const q = normalizeSearchText(candSearch.value);
          for (const row of candList.children) row.hidden = Boolean(q) && !row.dataset.title.includes(q);
        });
        updateCount();
        // Nobody is invited by default: each invite takes a player slot in every candidate game.
        const friendGroup = buildCheckGroup({
          field: 'invited_friend_ids',
          label: 'Invited friends',
          options: friends.map(f => ({ value: f.friend_id, label: f.name + ' (' + fmtPlats(f.platforms) + ')' })),
          selected: cur ? cur.invited_friend_ids : [],
          onChange: () => dirty.add('invited_friend_ids'),
        });
        const maxMinIn = el('input', { type: 'number', min: '10', max: '480', placeholder: 'Optional (e.g. 90)', 'data-field': 'max_session_minutes', value: cur?.max_session_minutes ?? '' });

        titleIn.addEventListener('input', () => dirty.add('title'));
        titleIn.addEventListener('change', () => dirty.add('title'));
        maxMinIn.addEventListener('input', () => dirty.add('max_session_minutes'));
        maxMinIn.addEventListener('change', () => dirty.add('max_session_minutes'));

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Poll title *'), titleIn),
          el('div', { class: 'field' }, el('span', {}, 'Candidate co-op games *'), candSearch, candList, candCount),
          el('div', { class: 'field' }, el('span', {}, 'Invited friends'), friendGroup.el),
          el('label', { class: 'field' }, el('span', {}, 'Max session length (minutes, optional)'), maxMinIn)
        );
        return {
          refreshFromState: () => {
            if (!isEdit) return;
            const latest = polls.find(p => p.poll_id === cur.poll_id);
            if (!latest) return;
            cur = latest;
            formTitle.textContent = 'Edit Poll · ' + latest.title;
            if (!dirty.has('title')) titleIn.value = latest.title || '';
            if (!dirty.has('candidate_game_ids')) {
              const latestCands = new Set(latest.candidate_game_ids || []);
              for (const b of candList.querySelectorAll('input[type=checkbox]')) {
                b.checked = latestCands.has(b.value);
              }
              updateCount();
            }
            if (!dirty.has('invited_friend_ids')) {
              friendGroup.setValues(latest.invited_friend_ids || []);
            }
            if (!dirty.has('max_session_minutes')) maxMinIn.value = latest.max_session_minutes ?? '';
          },
          readValues: () => {
            const title = titleIn.value.trim();
            if (!title) throw Object.assign(Error('Please enter a poll title.'), { code: 'invalid_arguments' });
            const checked = [...candList.querySelectorAll('input:checked')].map(b => b.value);
            // Games already in the poll keep their order; the picker lists them by title.
            const kept = (cur?.candidate_game_ids || []).filter(id => checked.includes(id));
            const cands = [...kept, ...checked.filter(id => !kept.includes(id))];
            if (!cands.length) throw Object.assign(Error('Please choose at least one candidate game.'), { code: 'invalid_arguments' });
            if (cands.length > MAX_CANDIDATES) throw Object.assign(Error('Choose up to 10 games.'), { code: 'invalid_arguments' });
            const maxMinRaw = maxMinIn.value.trim();
            const maxMin = maxMinRaw === '' ? null : Number(maxMinRaw);
            if (maxMin !== null && (!Number.isFinite(maxMin) || maxMin < 10 || maxMin > 480)) {
              throw Object.assign(Error('Max session length must be between 10 and 480 minutes.'), { code: 'invalid_arguments' });
            }
            const out = {
              title,
              candidate_game_ids: cands,
              invited_friend_ids: friendGroup.getValues(),
              max_session_minutes: maxMin,
            };
            if (isEdit) out.poll_id = cur.poll_id;
            return out;
          },
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        const res = await call(isEdit ? TOOLS.pollUpdate : TOOLS.pollCreate, { ...vals, expected_version: expectedVersion, request_id: requestId });
        const pid = res.poll?.poll_id || vals.poll_id;
        await loadWorkspaceState();
        navigate(pid ? '/polls/' + encodeURIComponent(pid) : '/polls', { flash: isEdit ? 'Poll saved.' : 'Created new game-night poll.' });
      },
    });
  }

  function openVoteDialog(poll) {
    let cur = polls.find(p => p.poll_id === poll.poll_id) || poll;
    openModal({
      operation: TOOLS.pollVote,
      title: 'Cast Vote · ' + cur.title,
      submitLabel: 'Submit vote',
      buildFields: root => {
        const dirty = new Set();
        const mineOf = p => p.votes.find(v => !friends.some(f => f.friend_id === v.voter_id));
        const mine = mineOf(cur);
        const optionsFor = p => p.candidate_game_ids.map(gid => ({ value: gid, label: gameById(gid)?.title || gid }));
        const initialSel = mine ? mine.selected_game_ids : (cur.candidate_game_ids[0] ? [cur.candidate_game_ids[0]] : []);
        const candGroup = buildCheckGroup({
          field: 'selected_game_ids',
          label: 'Select candidate games',
          options: optionsFor(cur),
          selected: initialSel,
          onChange: () => dirty.add('selected_game_ids'),
        });
        const noteIn = el('input', { type: 'text', maxlength: '300', placeholder: 'Optional note for friends…', 'data-field': 'note', value: mine?.note || '' });
        noteIn.addEventListener('input', () => dirty.add('note'));
        noteIn.addEventListener('change', () => dirty.add('note'));
        root.append(
          el('div', { class: 'field' }, el('span', {}, 'Select candidate games *'), candGroup.el),
          el('label', { class: 'field' }, el('span', {}, 'Note (optional)'), noteIn)
        );
        return {
          refreshFromState: () => {
            const latest = polls.find(p => p.poll_id === cur.poll_id);
            if (!latest) return;
            cur = latest;
            formTitle.textContent = 'Cast Vote · ' + latest.title;
            const prevSelected = dirty.has('selected_game_ids') ? candGroup.getValues() : (mineOf(latest)?.selected_game_ids || (latest.candidate_game_ids[0] ? [latest.candidate_game_ids[0]] : []));
            candGroup.setOptions(optionsFor(latest), prevSelected);
            if (!dirty.has('note')) noteIn.value = mineOf(latest)?.note || '';
          },
          readValues: () => {
            const selected = candGroup.getValues();
            if (!selected.length) throw Object.assign(Error('Please select at least one game to vote for.'), { code: 'invalid_arguments' });
            return {
              poll_id: cur.poll_id,
              selected_game_ids: selected,
              note: noteIn.value.trim(),
            };
          },
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.pollVote, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refreshAll({ flash: 'Recorded your vote on ' + cur.title + '.' });
      },
    });
  }

  function openClosePollDialog(poll) {
    let cur = polls.find(p => p.poll_id === poll.poll_id) || poll;
    openModal({
      operation: TOOLS.pollClose,
      title: 'Close Poll · ' + cur.title,
      submitLabel: 'Close poll & tally winner',
      buildFields: root => {
        const msgEl = el('p', {}, 'Close “' + cur.title + '” and compute the final winner from ' + plural(cur.votes.length, 'submitted vote') + '?');
        root.append(msgEl);
        return {
          refreshFromState: () => {
            const latest = polls.find(p => p.poll_id === cur.poll_id);
            if (!latest) return;
            cur = latest;
            formTitle.textContent = 'Close Poll · ' + latest.title;
            msgEl.textContent = 'Close “' + latest.title + '” and compute the final winner from ' + plural(latest.votes.length, 'submitted vote') + '?';
          },
          readValues: () => ({ poll_id: cur.poll_id }),
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.pollClose, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refreshAll({ flash: 'Closed poll ' + cur.title + '.' });
      },
    });
  }

  function openRecommendFilterDialog() {
    openModal({
      operation: 'questshelf.recommend.filters',
      title: 'Tune Recommendations',
      submitLabel: 'Apply filters',
      buildFields: root => {
        const poolSel = el('select', { 'data-field': 'pool' }, el('option', { value: 'backlog' }, 'My backlog'), el('option', { value: 'catalog' }, 'Full catalog'));
        poolSel.value = route.pool || 'backlog';
        const platSel = el('select', { 'data-field': 'platform' }, el('option', { value: '' }, 'Any platform'), ...Object.entries(PLATFORM_LABELS).map(([k, v]) => el('option', { value: k }, v)));
        platSel.value = route.platform || '';
        const maxHrsIn = el('input', { type: 'number', min: '1', max: '500', step: '1', placeholder: 'Optional (1–500, e.g. 15)', 'data-field': 'max_hours', value: route.max_hours || '' });
        const offSel = el('select', { 'data-field': 'offline_ok' }, el('option', { value: '' }, 'Either online or offline'), el('option', { value: 'true' }, 'Offline playable only'));
        offSel.value = route.offline_ok || '';
        const frSel = el('select', { 'data-field': 'with_friend_id' }, el('option', { value: '' }, 'Solo or any friend'), ...friends.map(f => el('option', { value: f.friend_id }, f.name)));
        frSel.value = route.with_friend_id || '';
        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Candidate pool'), poolSel),
          el('label', { class: 'field' }, el('span', {}, 'Platform'), platSel),
          el('label', { class: 'field' }, el('span', {}, 'Max completion hours (1–500)'), maxHrsIn),
          el('label', { class: 'field' }, el('span', {}, 'Offline requirement'), offSel),
          el('label', { class: 'field' }, el('span', {}, 'Co-op friend'), frSel)
        );
        return () => {
          const maxRaw = maxHrsIn.value.trim();
          if (maxRaw !== '') {
            const maxNum = Number(maxRaw);
            if (!Number.isFinite(maxNum) || maxNum < 1 || maxNum > 500) {
              throw Object.assign(Error('Max completion hours must be between 1 and 500.'), { code: 'invalid_arguments' });
            }
          }
          return {
            pool: poolSel.value,
            platform: platSel.value,
            max_hours: maxRaw,
            offline_ok: offSel.value,
            with_friend_id: frSel.value,
          };
        };
      },
      onSubmit: async vals => {
        navigate(recommendedUrl(vals));
      },
    });
  }

  async function loadWorkspaceState() {
    const discovered = await request('/api/tools');
    tools = discovered.tools || [];
    const [catRes, shRes, prefRes, frRes, pollRes] = await Promise.all([
      call(TOOLS.catalogSearch, {}),
      call(TOOLS.shelfList, {}),
      call(TOOLS.prefsGet, {}),
      call(TOOLS.friendsList, {}),
      call(TOOLS.pollList, {}),
    ]);
    games = catRes.items || [];
    shelves = shRes.shelves || [];
    prefs = prefRes.preferences;
    friends = frRes.friends || [];
    polls = pollRes.polls || [];
    version = pollRes.version;
  }

  async function renderCurrentRoute({ flash = null, fromSearch = false, restoreScrollY = null, focusKey = null, scrollToPoll = false } = {}) {
    const ticket = ++renderTicket;
    if (!fromSearch) searchInput.value = route.view === 'library' ? (route.q || '') : '';
    showStatus(flash || '');
    renderHeader();
    const shouldScrollPoll = Boolean(scrollToPoll && route.view === 'polls' && route.pollId && window.innerWidth <= 900);
    const applyDomReady = () => {
      if (ticket !== renderTicket) return;
      if (restoreScrollY != null && !shouldScrollPoll) {
        window.scrollTo(0, restoreScrollY);
        requestAnimationFrame(() => { if (ticket === renderTicket) window.scrollTo(0, restoreScrollY); });
      }
      if (focusKey) {
        const target = mainEl.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`);
        if (target) target.focus({ preventScroll: true });
      }
    };
    let defaultStatus = null;
    if (route.view === 'not_found') {
      document.title = 'Page Not Found · QuestShelf';
      mainEl.replaceChildren(
        el(
          'div',
          { class: 'empty-box' },
          el('h2', {}, 'Page not found'),
          el('p', {}, 'The page you requested does not exist on QuestShelf.'),
          el('button', { type: 'button', class: 'btn btn-pink', onclick: () => navigate('/') }, 'Back to Home')
        )
      );
      applyDomReady();
      defaultStatus = 'Page not found.';
    } else if (route.view === 'game') defaultStatus = await renderGameDetailView(ticket, applyDomReady);
    else if (route.view === 'library') defaultStatus = await renderLibraryView(ticket, { fromSearch, onDomReady: applyDomReady });
    else if (route.view === 'journal') defaultStatus = await renderJournalView(ticket, applyDomReady);
    else if (route.view === 'polls') defaultStatus = await renderPollsView(ticket, { onDomReady: applyDomReady, scrollToPoll: shouldScrollPoll });
    else if (route.view === 'recommended') defaultStatus = await renderRecommendedView(ticket, applyDomReady);
    else defaultStatus = await renderHomeView(ticket, applyDomReady);
    if (ticket !== renderTicket) return;
    if (flash) showStatus(flash, { toast: true });
    else if (defaultStatus) showStatus(defaultStatus);
  }

  let refreshSeq = 0;
  async function refreshAll({ flash = null, scrollToPoll = false } = {}) {
    const seq = ++refreshSeq;
    const savedY = window.scrollY;
    await loadWorkspaceState();
    if (seq !== refreshSeq) return;
    await renderCurrentRoute({ flash, restoreScrollY: scrollToPoll ? null : savedY, scrollToPoll });
  }

  function workspaceSignature() {
    return JSON.stringify([version, games, shelves, prefs, friends, polls]);
  }

  // In-app navigation (link clicks, Back/Forward): never leave the old page on screen under the new
  // address. Draw the new route at once from the data already loaded (views that must call a tool
  // first show a short loading state), then re-read the workspace and redraw only if it changed.
  async function showRoute({ flash = null, fromSearch = false, restoreScrollY = null, focusKey = null, scrollToPoll = false } = {}) {
    const seq = ++refreshSeq;
    mainEl.setAttribute('aria-busy', 'true');
    if (route.view === 'game' || route.view === 'recommended' || !games.length) {
      mainEl.replaceChildren(el('div', { class: 'empty-box', role: 'status' }, el('p', {}, 'Loading…')));
    }
    const reload = loadWorkspaceState();
    pendingReload = reload;
    try {
      const before = workspaceSignature();
      // The first draw uses the data already loaded; the re-read runs at the same time.
      const firstDraw = renderCurrentRoute({ flash, fromSearch, restoreScrollY, focusKey, scrollToPoll }).catch(showError);
      try {
        await reload;
      } catch (err) {
        await firstDraw;
        if (seq === refreshSeq && isNetworkError(err)) {
          if (route.view !== 'game' && route.view !== 'recommended') showError(err, { toast: true });
        }
        return;
      }
      await firstDraw;
      if (seq !== refreshSeq) return;
      if (workspaceSignature() !== before) {
        const keepY = restoreScrollY != null ? restoreScrollY : window.scrollY;
        await renderCurrentRoute({ flash, fromSearch, restoreScrollY: keepY, focusKey, scrollToPoll: false }).catch(showError);
      }
    } finally {
      if (pendingReload === reload) pendingReload = null;
      if (seq === refreshSeq) mainEl.removeAttribute('aria-busy');
    }
  }

  let searchTmr = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTmr);
    searchTmr = setTimeout(() => {
      const q = searchInput.value.trim();
      const base = route.view === 'library' ? route : { status: 'all', platform: '' };
      navigate(libraryUrl({ ...base, q }), { replace: route.view === 'library', fromSearch: true });
    }, 180);
  });

  window.addEventListener('popstate', () => {
    clearTimeout(scrollSaveTimer);
    clearTimeout(searchTmr);
    suppressScrollSaveUntil = performance.now() + 400;
    if (dialog.open) dialog.close();
    for (const preview of document.querySelectorAll('dialog.media-preview[open]')) preview.close();
    route = parseRoute();
    const st = currentNavState();
    showRoute({ restoreScrollY: st.scrollY }).catch(showError);
  });

  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + location.search);
      csrf = (await request('/session', 'POST', { token })).csrf;
    } else {
      csrf = (await request('/session')).csrf;
    }
    await refreshAll({ scrollToPoll: Boolean(route.view === 'polls' && route.pollId && window.innerWidth <= 900) });
  } catch (err) {
    showError(err);
  }
}

startQuestShelf();
