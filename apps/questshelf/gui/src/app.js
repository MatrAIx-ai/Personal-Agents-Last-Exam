import { el, tag, textBlock, metadata, download, avatar } from '/shared/client.js';

// QuestShelf interactive web controller.
// All state is sourced strictly through the fixed Agent MCP session (/api/tools, /api/call).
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

const NAV_SECTIONS = [
  ['all', 'All games', '▤'],
  ['backlog', 'Backlog', '◫'],
  ['playing', 'Playing', '▶'],
  ['completed', 'Completed', '✓'],
  ['dropped', 'Dropped', '✕'],
  ['journal', 'Play log', '☰'],
  ['social', 'Friends & polls', '⚑'],
  ['recommend', 'Recommended', '★'],
];

const PLATFORM_LABELS = {
  pc: 'PC',
  handheld: 'Handheld',
  switch: 'Switch',
  ps5: 'PS5',
  xbox: 'Xbox',
};

const GENRE_LABELS = {
  adventure: 'Adventure',
  puzzle: 'Puzzle',
  coop_action: 'Co-op Action',
  action_rpg: 'Action RPG',
  racing: 'Racing',
  party: 'Party',
  rpg: 'RPG',
  horror: 'Horror',
  strategy: 'Strategy',
  shooter: 'Shooter',
  sports: 'Sports',
  mystery: 'Mystery',
  roguelite: 'Roguelite',
};

const STATUS_LABELS = {
  backlog: 'Backlog',
  playing: 'Playing',
  completed: 'Completed',
  dropped: 'Dropped',
};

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
  for (const [k, v] of Object.entries(REASON_LABELS)) {
    text = text.replaceAll(k, v);
  }
  return text.replace(/_/g, ' ');
}

function humanDate(iso) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return 'No date';
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Los_Angeles',
  }).format(new Date(iso));
}

function humanDateTime(iso) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return 'No date';
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Los_Angeles',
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

async function startQuestShelf() {
  document.title = 'QuestShelf · Game Library, Play Log & Game-Night Polls';
  document.body.dataset.app = 'questshelf';

  let csrf = '';
  let tools = [];
  let version = null;
  let games = [];
  let shelves = [];
  let friends = [];
  let polls = [];
  let prefs = null;
  let recResult = null;
  let section = sessionStorage.getItem('questshelf-section') || 'all';
  let platformFilter = '';
  let selectedGameId = sessionStorage.getItem('questshelf-selected') || null;
  let selectedPollId = null;
  let recParams = { pool: 'backlog', platform: '', max_hours: '', offline_ok: '', with_friend_id: '' };
  let refreshTicket = 0;
  let selectionTicket = 0;
  let busy = false;
  const coverUrlCache = new Map();
  const coverBytesCache = new Map();

  const hasTool = name => tools.some(t => t.name === name);
  const gameById = id => games.find(g => g.id === id);
  const shelfByGameId = id => shelves.find(s => s.game_id === id);
  const personName = id => {
    if (id === 'person-maya' || id === 'questshelf-maya' || id === 'owner') return 'Maya Chen';
    const f = friends.find(x => x.friend_id === id);
    return f ? f.name : String(id || '').replace(/^friend-/, '').replace(/\b\w/g, c => c.toUpperCase());
  };

  function decodeBase64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function request(url, method = 'GET', payload) {
    const r = await fetch(url, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
      ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}),
    });
    const out = await r.json();
    if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), { code: 'http_' + r.status });
    return out;
  }

  async function call(name, args = {}) {
    const r = await request('/api/call', 'POST', { name, arguments: args });
    if (!['ok', 'committed', 'ready'].includes(r.status)) {
      const friendly = {
        stale_version: 'Library changed in another session. Close this dialog and click Refresh before retrying.',
        permission_denied: 'This action is restricted by the active workspace policy.',
        invalid_arguments: r.message || 'Check your inputs and try again.',
        conflict: r.message || 'An open poll already exists or this ID is already in use.',
        invalid_state: r.message || 'This poll is already closed.',
        not_found: r.message || 'Requested game or poll was not found.',
      }[r.status] || r.message || r.status;
      throw Object.assign(Error(friendly), { code: r.status });
    }
    return r;
  }

  async function loadCoverUrl(game) {
    if (!game?.asset_ids?.length || !hasTool(TOOLS.assetRead)) return null;
    const assetId = game.asset_ids[0];
    const key = game.id + ':' + assetId;
    if (coverUrlCache.has(key)) return coverUrlCache.get(key);
    try {
      const res = await call(TOOLS.assetRead, { game_id: game.id, asset_id: assetId });
      const file = res.file;
      const bytes = decodeBase64(file.base64);
      const url = URL.createObjectURL(new Blob([bytes], { type: file.mime_type || 'image/png' }));
      coverUrlCache.set(key, url);
      coverBytesCache.set(key, { bytes, filename: file.filename || assetId + '.png', mime: file.mime_type || 'image/png' });
      return url;
    } catch (_) {
      return null;
    }
  }

  const statusEl = el('p', { role: 'status', 'aria-live': 'polite', id: 'status' }, 'Connecting to QuestShelf…');
  const searchInput = el('input', {
    type: 'search',
    placeholder: 'Search games, genres, or tags…',
    'aria-label': 'Search games',
  });
  const platformBtn = el('button', { type: 'button', onclick: () => openPlatformFilterDialog() }, 'Platform: All');
  const refreshBtn = el('button', { type: 'button', onclick: () => refresh().catch(showError) }, 'Refresh');
  const globalActions = el('div', { class: 'actions' });
  const navEl = el('nav', { 'aria-label': 'QuestShelf sections' });
  const prefSummaryEl = el('small', {}, 'Loading preferences…');
  const sectionTitleEl = el('h2', { class: 'section-title' }, 'All games');
  const sectionCountEl = el('span', { class: 'collection-count' }, '0');
  const recordsEl = el('div', { class: 'records', id: 'records' });
  const detailEl = el('section', { class: 'detail', 'aria-label': 'Selected item detail' });

  const dialog = el('dialog', { 'aria-label': 'QuestShelf dialog' });
  const form = el('form', {});
  const formTitle = el('h2', {});
  const fieldsEl = el('div', { class: 'fields' });
  const formErrorEl = el('p', { role: 'alert', class: 'form-error' });
  const cancelBtn = el('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel');
  const submitBtn = el('button', { type: 'submit', class: 'primary' }, 'Save');
  form.append(formTitle, fieldsEl, formErrorEl, el('div', { class: 'form-actions' }, cancelBtn, submitBtn));
  dialog.append(form);

  const shell = el(
    'div',
    { class: 'app-shell' },
    el(
      'aside',
      { class: 'sidebar' },
      el('div', { class: 'brand' }, el('span', { class: 'brand-mark', 'aria-hidden': 'true' }, '◈'), el('h1', {}, 'Quest Shelf')),
      globalActions,
      navEl,
      el(
        'div',
        { class: 'sidebar-foot' },
        el('span', { class: 'avatar small', 'aria-hidden': 'true' }, 'MC'),
        el('div', {}, el('strong', {}, 'Maya Chen'), prefSummaryEl)
      )
    ),
    el(
      'main',
      { class: 'app-main' },
      el('header', { class: 'toolbar' }, searchInput, platformBtn, refreshBtn),
      statusEl,
      el(
        'div',
        { class: 'workspace' },
        el(
          'section',
          { class: 'collection', 'aria-label': 'Library list' },
          el('div', { class: 'collection-head' }, sectionTitleEl, sectionCountEl),
          recordsEl
        ),
        detailEl
      )
    )
  );
  document.querySelector('#app').replaceChildren(shell, dialog);

  function showError(err) {
    statusEl.textContent = err.message || String(err);
    statusEl.dataset.error = 'true';
  }

  function showStatus(msg) {
    statusEl.textContent = msg;
    delete statusEl.dataset.error;
  }

  function setLoading(value) {
    document.querySelector('#app').setAttribute('aria-busy', String(value));
    for (const b of document.querySelectorAll('.toolbar button, .sidebar button, .detail-actions button')) {
      b.disabled = value;
    }
  }

  function openPreviewModal(title, bytes, mime) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const dlg = el(
      'dialog',
      { class: 'media-preview', 'aria-label': title },
      el('h2', {}, title),
      el('img', { src: url, alt: title }),
      el('button', { type: 'button', onclick: () => dlg.close() }, 'Close preview')
    );
    dlg.addEventListener('close', () => {
      URL.revokeObjectURL(url);
      dlg.remove();
    });
    document.body.append(dlg);
    dlg.showModal();
  }

  function renderSidebar() {
    globalActions.replaceChildren();
    if (hasTool(TOOLS.pollCreate)) {
      globalActions.append(
        el('button', { type: 'button', class: 'primary', onclick: () => openPollDialog(null) }, 'New game-night poll')
      );
    }
    if (hasTool(TOOLS.prefsUpdate)) {
      globalActions.append(
        el('button', { type: 'button', onclick: () => openPreferencesDialog() }, 'Preferences')
      );
    }

    const totalLogs = shelves.reduce((n, s) => n + (s.play_history ? s.play_history.length : 1), 0);
    navEl.replaceChildren();
    for (const [id, label, sym] of NAV_SECTIONS) {
      let count = '';
      if (id === 'all') count = String(games.length);
      else if (['backlog', 'playing', 'completed', 'dropped'].includes(id)) {
        count = String(shelves.filter(s => s.status === id).length);
      } else if (id === 'journal') count = String(totalLogs);
      else if (id === 'social') count = String(polls.length);
      else if (id === 'recommend') count = recResult ? String(recResult.recommendations?.length || 0) : '';

      navEl.append(
        el(
          'button',
          {
            type: 'button',
            'aria-current': section === id ? 'page' : false,
            onclick: () => {
              section = id;
              sessionStorage.setItem('questshelf-section', id);
              renderCurrentView().catch(showError);
            },
          },
          el('span', { class: 'nav-symbol', 'aria-hidden': 'true' }, sym),
          el('span', {}, label),
          el('small', {}, count)
        )
      );
    }

    if (prefs) {
      const avoid = (prefs.avoid_reasons || []).map(r => REASON_LABELS[r] || r).join(', ');
      prefSummaryEl.textContent = fmtPlats(prefs.preferred_platforms) + (avoid ? ' · Avoid: ' + avoid : '');
    }
  }

  function filteredGames() {
    const q = searchInput.value.trim().toLowerCase();
    return games.filter(g => {
      const sh = shelfByGameId(g.id);
      if (['backlog', 'playing', 'completed', 'dropped'].includes(section)) {
        if (!sh || sh.status !== section) return false;
      }
      if (platformFilter && !g.platforms.includes(platformFilter)) return false;
      if (q) {
        const hay = (g.title + ' ' + g.genre + ' ' + (g.tags || []).join(' ') + ' ' + g.summary).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  async function renderLibraryView() {
    const secInfo = NAV_SECTIONS.find(x => x[0] === section) || NAV_SECTIONS[0];
    sectionTitleEl.textContent = secInfo[1];
    const shown = filteredGames();
    sectionCountEl.textContent = String(shown.length);
    recordsEl.replaceChildren();

    if (!shown.length) {
      recordsEl.append(
        el('div', { class: 'empty' }, el('h3', {}, 'No games in this view'), el('p', {}, 'Try switching shelf tab, clearing your search, or choosing All platforms.'))
      );
      detailEl.removeAttribute('data-selected-id');
      detailEl.replaceChildren(
        el('div', { class: 'empty' }, el('h3', {}, 'No game selected'), el('p', {}, 'Pick a game from your library to view completion times and play history.'))
      );
      return;
    }

    for (const g of shown.slice(0, 60)) {
      const sh = shelfByGameId(g.id);
      const coverWrap = el('div', { class: 'media-preview' });
      const badges = [];
      if (sh) badges.push(tag(STATUS_LABELS[sh.status] || sh.status));
      if (sh && sh.hours_logged > 0) badges.push(tag(fmtHours(sh.hours_logged) + ' played'));
      if (sh && sh.rating !== null && sh.rating !== undefined) badges.push(tag('Rated ' + Number(sh.rating).toFixed(1) + '/10'));
      else badges.push(tag('Critic ' + Number(g.critic_rating).toFixed(1)));

      const card = el(
        'button',
        {
          type: 'button',
          class: 'record',
          'data-record-id': g.id,
          'aria-pressed': String(g.id === selectedGameId),
          onclick: () => selectGame(g.id).catch(showError),
        },
        coverWrap,
        el('div', { class: 'row-top' }, el('strong', {}, GENRE_LABELS[g.genre] || g.genre), el('time', {}, 'Main ' + fmtHours(g.playtime_hours.main))),
        el('span', { class: 'record-title' }, g.title),
        el('span', { class: 'record-subtitle' }, fmtPlats(g.platforms)),
        el('div', { class: 'row-bottom' }, badges)
      );
      recordsEl.append(card);
      if (g.asset_ids?.length) {
        loadCoverUrl(g).then(url => {
          if (url && coverWrap.isConnected) {
            coverWrap.replaceChildren(el('img', { src: url, alt: g.title + ' cover artwork' }));
          }
        });
      }
    }

    const pick = shown.find(g => g.id === selectedGameId) || shown[0];
    await selectGame(pick.id);
  }

  async function selectGame(gameId) {
    const ticket = ++selectionTicket;
    setLoading(true);
    try {
      const res = await call(TOOLS.gameGet, { game_id: gameId });
      if (ticket !== selectionTicket) return;
      version = res.version;
      selectedGameId = gameId;
      sessionStorage.setItem('questshelf-selected', gameId);
      detailEl.dataset.selectedId = gameId;
      for (const b of recordsEl.querySelectorAll('[data-record-id]')) {
        b.setAttribute('aria-pressed', String(b.dataset.recordId === gameId));
      }

      const g = res.game;
      const sh = res.shelf_entry || shelfByGameId(gameId);
      const actionBar = el('div', { class: 'actions' });
      if (hasTool(TOOLS.shelfUpsert)) {
        actionBar.append(
          el('button', { type: 'button', onclick: () => openShelfDialog(g, sh) }, sh ? 'Log hours / update shelf' : 'Add to shelf')
        );
      }

      // Prominent HowLongToBeat-style 3 completion times block
      const hltbCard = el(
        'section',
        { class: 'query-result', 'aria-label': 'Completion times' },
        el('span', { class: 'kicker' }, 'How Long to Beat · Completion Times'),
        metadata('Main Story', fmtHours(g.playtime_hours.main)),
        metadata('Main + Extra', fmtHours(g.playtime_hours.main_extra)),
        metadata('Completionist', fmtHours(g.playtime_hours.completionist)),
        metadata('Typical session', g.typical_session_minutes + ' minutes')
      );

      const coverSlot = el('div', { class: 'media-preview' });
      const tagsEl = el(
        'div',
        { class: 'tags' },
        sh ? tag(STATUS_LABELS[sh.status] || sh.status) : tag('Not on shelf'),
        tag(GENRE_LABELS[g.genre] || g.genre),
        g.offline_ok ? tag('Offline ready') : tag('Online required'),
        g.coop_max_players > 1 ? tag('Up to ' + g.coop_max_players + ' players') : tag('Single-player'),
        ...(g.tags || []).map(t => tag(humanReason(t)))
      );

      const historySec = el('section', { 'aria-label': 'Play log for game' }, el('h3', {}, 'Your play log (' + (sh?.play_history?.length || 0) + ')'));
      if (sh?.play_history?.length) {
        for (const h of sh.play_history.slice().reverse()) {
          historySec.append(
            el(
              'div',
              { class: 'version-entry' },
              el('span', { class: 'version-number' }, STATUS_LABELS[h.status] || h.status),
              el(
                'div',
                {},
                el('strong', {}, humanDate(h.at) + ' · ' + fmtHours(h.hours_logged) + (h.rating !== null ? ' · Rated ' + Number(h.rating).toFixed(1) + '/10' : '')),
                el('small', {}, h.note || 'Status updated'),
                h.drop_reasons?.length ? el('small', {}, 'Drop reasons: ' + h.drop_reasons.map(r => REASON_LABELS[r] || r).join(', ')) : null
              )
            )
          );
        }
      } else {
        historySec.append(el('small', {}, 'No play sessions logged for this game yet.'));
      }

      const article = el(
        'article',
        { class: 'task-reader' },
        el('span', { class: 'kicker' }, (GENRE_LABELS[g.genre] || g.genre) + ' · ' + fmtPlats(g.platforms)),
        el('h2', {}, g.title),
        tagsEl,
        hltbCard,
        coverSlot,
        textBlock(g.summary),
        el('h3', {}, 'Game specifications & shelf state'),
        metadata('Platforms', fmtPlats(g.platforms)),
        metadata('Cross-play', g.cross_play_platforms?.length ? fmtPlats(g.cross_play_platforms) : 'None'),
        metadata('Critic rating', Number(g.critic_rating).toFixed(1) + ' / 10'),
        metadata('Your shelf status', sh ? STATUS_LABELS[sh.status] : 'Not on shelf'),
        metadata('Hours played', sh ? fmtHours(sh.hours_logged) : '0 h'),
        metadata('Your rating', sh && sh.rating !== null ? Number(sh.rating).toFixed(1) + ' / 10' : 'Unrated'),
        sh?.drop_reasons?.length ? metadata('Drop reasons', sh.drop_reasons.map(r => REASON_LABELS[r] || r).join(', ')) : null,
        sh?.note ? metadata('Latest note', sh.note) : null,
        historySec
      );

      detailEl.replaceChildren(el('div', { class: 'detail-actions' }, actionBar), article);

      if (g.asset_ids?.length) {
        const url = await loadCoverUrl(g);
        const cached = coverBytesCache.get(g.id + ':' + g.asset_ids[0]);
        if (url && coverSlot.isConnected) {
          const btns = cached
            ? el(
                'div',
                { class: 'actions' },
                el('button', { type: 'button', onclick: () => openPreviewModal(g.title, cached.bytes, cached.mime) }, 'Enlarge preview'),
                el('button', { type: 'button', onclick: () => download(cached.filename, cached.mime, cached.bytes) }, 'Download PNG')
              )
            : null;
          coverSlot.replaceChildren(el('img', { src: url, alt: g.title + ' gameplay preview' }), btns);
        }
      }
    } finally {
      if (ticket === selectionTicket) setLoading(false);
    }
  }

  async function renderJournalView() {
    sectionTitleEl.textContent = 'Play log';
    const entries = [];
    for (const s of shelves) {
      const g = gameById(s.game_id);
      const hist = s.play_history?.length ? s.play_history : [{ at: s.updated_at, status: s.status, hours_logged: s.hours_logged, rating: s.rating, drop_reasons: s.drop_reasons, note: s.note }];
      for (const h of hist) {
        entries.push({ game_id: s.game_id, title: g?.title || s.game_id, ...h });
      }
    }
    const q = searchInput.value.trim().toLowerCase();
    const filtered = entries
      .filter(e => !q || (e.title + ' ' + (e.note || '') + ' ' + e.status).toLowerCase().includes(q))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

    sectionCountEl.textContent = String(filtered.length);
    recordsEl.replaceChildren();

    if (!filtered.length) {
      recordsEl.append(el('div', { class: 'empty' }, el('h3', {}, 'No play log entries'), el('p', {}, 'Log a play session from any game page to build your journal.')));
      return;
    }

    for (const e of filtered.slice(0, 80)) {
      recordsEl.append(
        el(
          'button',
          {
            type: 'button',
            class: 'record',
            'data-record-id': e.game_id,
            onclick: () => selectGame(e.game_id).catch(showError),
          },
          el('div', { class: 'row-top' }, el('strong', {}, humanDate(e.at)), el('time', {}, fmtHours(e.hours_logged))),
          el('span', { class: 'record-title' }, e.title),
          el('span', { class: 'snippet' }, e.note || 'Updated shelf entry'),
          el('div', { class: 'row-bottom' }, tag(STATUS_LABELS[e.status] || e.status), e.rating !== null ? tag('Rated ' + Number(e.rating).toFixed(1) + '/10') : null)
        )
      );
    }

    const article = el(
      'article',
      { class: 'note-paper' },
      el('span', { class: 'kicker' }, 'Backloggd-Style Play Journal'),
      el('h2', {}, 'Recent Play Activity'),
      textBlock('Showing ' + filtered.length + ' logged play sessions ordered chronologically with readable dates. Click any entry on the left to open the game detail page and log new hours.'),
      ...filtered.slice(0, 12).map(e =>
        el(
          'div',
          { class: 'version-entry' },
          el('span', { class: 'version-number' }, STATUS_LABELS[e.status] || e.status),
          el(
            'div',
            {},
            el('strong', {}, e.title + ' — ' + humanDate(e.at)),
            el('small', {}, fmtHours(e.hours_logged) + (e.rating !== null ? ' · Rated ' + Number(e.rating).toFixed(1) + '/10' : '') + (e.note ? ' · ' + e.note : ''))
          )
        )
      )
    );
    detailEl.dataset.selectedId = 'journal';
    detailEl.replaceChildren(article);
  }

  async function renderSocialView() {
    sectionTitleEl.textContent = 'Friends & polls';
    sectionCountEl.textContent = String(polls.length);
    recordsEl.replaceChildren();

    const sortedPolls = polls.slice().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    if (!sortedPolls.length) {
      recordsEl.append(el('div', { class: 'empty' }, el('h3', {}, 'No game-night polls yet'), el('p', {}, 'Create a poll to invite friends and vote on co-op candidates.')));
    } else {
      for (const p of sortedPolls) {
        const isSelected = p.poll_id === selectedPollId;
        recordsEl.append(
          el(
            'button',
            {
              type: 'button',
              class: 'record',
              'data-record-id': p.poll_id,
              'aria-pressed': String(isSelected),
              onclick: () => renderPollDetail(p.poll_id).catch(showError),
            },
            el('div', { class: 'row-top' }, el('strong', {}, p.status === 'open' ? 'Open poll' : 'Closed poll'), el('time', {}, humanDate(p.created_at))),
            el('span', { class: 'record-title' }, p.title),
            el('span', { class: 'record-subtitle' }, p.votes.length + ' vote' + (p.votes.length === 1 ? '' : 's') + ' · Invited: ' + p.invited_friend_ids.map(personName).join(', ')),
            el('div', { class: 'row-bottom' }, tag(p.status === 'open' ? 'Open' : 'Closed'), p.max_session_minutes ? tag('Max ' + p.max_session_minutes + ' min') : null)
          )
        );
      }
    }

    const pick = sortedPolls.find(p => p.poll_id === selectedPollId) || sortedPolls[0];
    if (pick) await renderPollDetail(pick.poll_id);
    else {
      detailEl.replaceChildren(
        el('div', { class: 'empty' }, el('h3', {}, 'Start a game-night poll'), el('p', {}, 'Use New game-night poll in the sidebar to coordinate cross-play co-op sessions with friends.'))
      );
    }
  }

  async function renderPollDetail(pollId) {
    selectedPollId = pollId;
    const p = polls.find(x => x.poll_id === pollId);
    if (!p) return;
    detailEl.dataset.selectedId = pollId;
    for (const b of recordsEl.querySelectorAll('[data-record-id]')) {
      b.setAttribute('aria-pressed', String(b.dataset.recordId === pollId));
    }

    const actionBar = el('div', { class: 'actions' });
    if (hasTool(TOOLS.pollVote)) {
      actionBar.append(el('button', { type: 'button', onclick: () => openVoteDialog(p) }, 'Cast vote'));
    }
    if (hasTool(TOOLS.pollUpdate)) {
      actionBar.append(el('button', { type: 'button', onclick: () => openPollDialog(p) }, 'Edit poll'));
    }
    if (hasTool(TOOLS.pollClose)) {
      actionBar.append(el('button', { type: 'button', onclick: () => openClosePollDialog(p) }, 'Close poll'));
    }

    const winnerNames = (p.winner_game_ids || []).map(id => gameById(id)?.title || id);
    const candGrid = el('div', { class: 'attachment-grid' });
    for (const gid of p.candidate_game_ids) {
      const g = gameById(gid);
      const voteCount = p.votes.filter(v => v.selected_game_ids.includes(gid)).length;
      const coverEl = el('div', { class: 'media-preview' });
      const card = el(
        'div',
        { class: 'query-result' },
        coverEl,
        el('strong', {}, g?.title || gid),
        el('small', {}, voteCount + ' vote' + (voteCount === 1 ? '' : 's') + (g ? ' · ' + g.typical_session_minutes + ' min session' : ''))
      );
      candGrid.append(card);
      if (g?.asset_ids?.length) {
        loadCoverUrl(g).then(url => {
          if (url && coverEl.isConnected) coverEl.replaceChildren(el('img', { src: url, alt: g.title + ' cover' }));
        });
      }
    }

    const votesSec = el('section', { 'aria-label': 'Submitted votes' }, el('h3', {}, 'Votes (' + p.votes.length + ')'));
    if (!p.votes.length) {
      votesSec.append(el('small', {}, 'No votes cast on this poll yet.'));
    } else {
      for (const v of p.votes) {
        const picked = v.selected_game_ids.map(id => gameById(id)?.title || id).join(', ');
        votesSec.append(
          el(
            'div',
            { class: 'version-entry' },
            avatar(personName(v.voter_id)),
            el(
              'div',
              {},
              el('strong', {}, personName(v.voter_id) + ' voted for ' + picked),
              el('small', {}, humanDateTime(v.voted_at) + (v.note ? ' · “' + v.note + '”' : ''))
            )
          )
        );
      }
    }

    const friendsSec = el('section', { 'aria-label': 'Friends directory' }, el('h3', {}, 'Friends (' + friends.length + ')'));
    for (const f of friends) {
      const sampleGames = f.owned_games.slice(0, 4).map(og => gameById(og.game_id)?.title || og.game_id).join(', ');
      friendsSec.append(
        el(
          'div',
          { class: 'version-entry' },
          avatar(f.name),
          el(
            'div',
            {},
            el('strong', {}, f.name + ' · ' + fmtPlats(f.platforms)),
            el('small', {}, f.owned_games.length + ' owned games' + (sampleGames ? ' (e.g. ' + sampleGames + ')' : ''))
          )
        )
      );
    }

    const article = el(
      'article',
      { class: 'task-reader' },
      el('span', { class: 'kicker' }, (p.status === 'open' ? 'Open Game-Night Poll' : 'Closed Game-Night Poll') + ' · Created ' + humanDate(p.created_at)),
      el('h2', {}, p.title),
      el('div', { class: 'tags' }, tag(p.status === 'open' ? 'Open' : 'Closed'), p.max_session_minutes ? tag('Max ' + p.max_session_minutes + ' min') : null, winnerNames.length ? tag('Winner: ' + winnerNames.join(' & ')) : null),
      metadata('Invited friends', p.invited_friend_ids.map(personName).join(', ') || 'None'),
      metadata('Deadline', p.closes_at ? humanDateTime(p.closes_at) : 'No deadline'),
      metadata('Result', p.status === 'open' ? 'Voting in progress' : winnerNames.length ? winnerNames.join(' (Tie), ') : 'Closed with no votes'),
      el('h3', {}, 'Candidate games'),
      candGrid,
      votesSec,
      friendsSec
    );

    detailEl.replaceChildren(el('div', { class: 'detail-actions' }, actionBar), article);
  }

  async function renderRecommendView() {
    sectionTitleEl.textContent = 'Recommendations';
    const args = { pool: recParams.pool || 'backlog', limit: 12 };
    if (recParams.platform) args.platform = recParams.platform;
    if (recParams.max_hours !== '' && Number.isFinite(Number(recParams.max_hours))) args.max_hours = Number(recParams.max_hours);
    if (recParams.offline_ok === 'true') args.offline_ok = true;
    if (recParams.with_friend_id) args.with_friend_id = recParams.with_friend_id;

    recResult = await call(TOOLS.recommendRank, args);
    version = recResult.version;
    const recs = recResult.recommendations || [];
    const formatRecReason = r => {
      if (r.startsWith('matches_liked_tags:')) return 'Matches liked tags: ' + r.slice('matches_liked_tags:'.length).split(',').map(humanReason).join(', ');
      if (r.startsWith('cross_play_with:')) return 'Cross-play ready with ' + personName(r.slice('cross_play_with:'.length));
      if (r === 'readable_hud') return 'Readable handheld HUD';
      if (r === 'below_hud_pref') return 'Smaller HUD font than preferred';
      if (r === 'already_owned_backlog') return 'Already in your backlog';
      return humanReason(r);
    };
    // Derive human-readable exclusion explanations directly from authorized preferences & shelf state
    const excluded = [];
    const mutedSet = new Set(prefs?.muted_tags || []);
    const notIntSet = new Set(prefs?.not_interested || []);
    const avoidSet = new Set(prefs?.avoid_reasons || []);
    for (const g of games) {
      const sh = shelfByGameId(g.id);
      if (recParams.pool === 'backlog' && (!sh || sh.status !== 'backlog') && !(sh && sh.status === 'dropped')) continue;
      const why = [];
      if (notIntSet.has(g.id)) why.push('marked not interested');
      if (sh && sh.status === 'dropped') {
        const dr = (sh.drop_reasons || []).map(r => REASON_LABELS[r] || humanReason(r));
        why.push(dr.length ? 'dropped due to ' + dr.join(', ') : 'previously dropped');
      }
      const matchedMuted = (g.tags || []).filter(t => mutedSet.has(t));
      if (matchedMuted.length) why.push('muted tag: ' + matchedMuted.map(humanReason).join(', '));
      if (avoidSet.has('first_person_motion_sickness') && (g.tags || []).includes('first_person')) why.push('first-person motion sickness');
      if (avoidSet.has('horror') && (g.tags || []).includes('horror')) why.push('horror theme');
      if (avoidSet.has('tiny_ui_text') && ((g.tags || []).includes('tiny_ui_text') || g.hud_font_pt < 12)) why.push('tiny UI text');
      if (avoidSet.has('excessive_grind') && (g.tags || []).includes('excessive_grind')) why.push('excessive grind');
      if (avoidSet.has('too_long') && g.playtime_hours.main > 20) why.push('too long (> 20 h main)');
      if (avoidSet.has('no_offline_mode') && !g.offline_ok) why.push('no offline mode');
      if (why.length) excluded.push({ game_id: g.id, title: g.title, reasons: [...new Set(why)] });
    }
    sectionCountEl.textContent = String(recs.length);
    recordsEl.replaceChildren();

    if (!recs.length) {
      recordsEl.append(el('div', { class: 'empty' }, el('h3', {}, 'No matching recommendations'), el('p', {}, 'Relax platform, max hours, or co-op friend filters to see suggestions.')));
    } else {
      for (const r of recs) {
        const g = gameById(r.game_id);
        recordsEl.append(
          el(
            'button',
            {
              type: 'button',
              class: 'record',
              'data-record-id': r.game_id,
              onclick: () => selectGame(r.game_id).catch(showError),
            },
            el('div', { class: 'row-top' }, el('strong', {}, 'Score ' + Number(r.score).toFixed(2)), el('time', {}, g ? 'Main ' + fmtHours(g.playtime_hours.main) : '')),
            el('span', { class: 'record-title' }, r.title || g?.title || r.game_id),
            el('span', { class: 'snippet' }, (r.reasons || []).map(formatRecReason).join(' · ') || 'Fits your active preferences')
          )
        );
      }
    }

    const filterBtn = el('button', { type: 'button', onclick: () => openRecommendFilterDialog() }, 'Tune recommendations');
    const exclSec = el('section', { 'aria-label': 'Excluded games and reasons' }, el('h3', {}, 'Excluded by your preferences & drop reasons (' + excluded.length + ')'));
    if (!excluded.length) {
      exclSec.append(el('small', {}, 'No games were excluded under your active preferences.'));
    } else {
      for (const ex of excluded.slice(0, 20)) {
        exclSec.append(
          el(
            'div',
            { class: 'version-entry' },
            el('span', { class: 'version-number' }, 'Excluded'),
            el('div', {}, el('strong', {}, ex.title), el('small', {}, ex.reasons.join('; ')))
          )
        );
      }
    }

    const article = el(
      'article',
      { class: 'task-reader' },
      el('span', { class: 'kicker' }, 'Personalized Game Recommendations'),
      el('h2', {}, recs.length + ' recommended ' + (recParams.pool === 'catalog' ? 'catalog' : 'backlog') + ' picks'),
      textBlock('Ranked by your favorite genres, preferred platforms, completion length, and drop-reason guardrails. Click any game on the left for full HowLongToBeat times and cover art.'),
      ...recs.slice(0, 6).map((r, i) =>
        el(
          'div',
          { class: 'query-result' },
          el('span', { class: 'kicker' }, 'Rank #' + (i + 1) + ' · Score ' + Number(r.score).toFixed(2)),
          el('strong', {}, r.title || gameById(r.game_id)?.title || r.game_id),
          el('small', {}, (r.reasons || []).map(formatRecReason).join(' · '))
        )
      ),
      exclSec
    );
    detailEl.dataset.selectedId = 'recommendations';
    detailEl.replaceChildren(el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, filterBtn)), article);
  }

  async function renderCurrentView() {
    renderSidebar();
    if (section === 'journal') await renderJournalView();
    else if (section === 'social') await renderSocialView();
    else if (section === 'recommend') await renderRecommendView();
    else await renderLibraryView();
  }

  function openModal({ operation, title, submitLabel, buildFields, onSubmit }) {
    dialog.dataset.operation = operation;
    formTitle.textContent = title;
    submitBtn.textContent = submitLabel;
    formErrorEl.textContent = '';
    delete formErrorEl.dataset.code;
    fieldsEl.replaceChildren();
    const readValues = buildFields(fieldsEl);
    const openedVersion = structuredClone(version);
    let pendingWrite = null;

    form.onsubmit = async ev => {
      ev.preventDefault();
      if (busy) return;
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
        await onSubmit(values, openedVersion, pendingWrite.request_id);
        dialog.close();
      } catch (err) {
        formErrorEl.textContent = err.message || String(err);
        formErrorEl.dataset.code = err.code || 'request_failed';
      } finally {
        busy = false;
        submitBtn.disabled = false;
      }
    };
    dialog.showModal();
    fieldsEl.querySelector('input,textarea,select')?.focus();
  }

  function openShelfDialog(game, existing) {
    openModal({
      operation: TOOLS.shelfUpsert,
      title: 'Update Shelf · ' + game.title,
      submitLabel: 'Save shelf entry',
      buildFields: root => {
        const statusSel = el(
          'select',
          { 'data-field': 'status', required: true },
          ...Object.entries(STATUS_LABELS).map(([k, v]) => el('option', { value: k }, v))
        );
        statusSel.value = existing?.status || 'playing';

        const platSel = el('select', { 'data-field': 'owned_platforms', multiple: true, required: true });
        for (const p of game.platforms) {
          const opt = el('option', { value: p }, PLATFORM_LABELS[p] || p);
          opt.selected = existing?.owned_platforms ? existing.owned_platforms.includes(p) : p === game.platforms[0];
          platSel.append(opt);
        }

        const hrsIn = el('input', { type: 'number', min: '0', step: '0.1', required: true, 'data-field': 'hours_logged', value: String(existing?.hours_logged ?? 0) });
        const ratingIn = el('input', { type: 'number', min: '0', max: '10', step: '0.1', placeholder: 'Optional (0–10)', 'data-field': 'rating', value: existing?.rating ?? '' });
        const dropSel = el('select', { 'data-field': 'drop_reasons', multiple: true });
        for (const [k, v] of Object.entries(REASON_LABELS)) {
          const opt = el('option', { value: k }, v);
          opt.selected = (existing?.drop_reasons || []).includes(k);
          dropSel.append(opt);
        }
        const noteIn = el('textarea', { rows: '3', maxlength: '400', placeholder: 'Session note or thoughts…', 'data-field': 'note' });
        noteIn.value = existing?.note || '';

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Shelf status *'), statusSel),
          el('label', { class: 'field' }, el('span', {}, 'Owned platforms *'), platSel),
          el('label', { class: 'field' }, el('span', {}, 'Total hours logged *'), hrsIn),
          el('label', { class: 'field' }, el('span', {}, 'Rating (0–10, optional)'), ratingIn),
          el('label', { class: 'field' }, el('span', {}, 'Drop reasons (when dropped)'), dropSel),
          el('label', { class: 'field' }, el('span', {}, 'Play log note'), noteIn)
        );
        return () => {
          const plats = [...platSel.selectedOptions].map(o => o.value);
          return {
            game_id: game.id,
            status: statusSel.value,
            owned_platforms: plats.length ? plats : [game.platforms[0]],
            hours_logged: Number(hrsIn.value),
            rating: ratingIn.value.trim() === '' ? null : Number(ratingIn.value),
            drop_reasons: [...dropSel.selectedOptions].map(o => o.value),
            note: noteIn.value,
          };
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shelfUpsert, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refresh();
        showStatus('Updated shelf entry for ' + game.title + '.');
      },
    });
  }

  function openPreferencesDialog() {
    openModal({
      operation: TOOLS.prefsUpdate,
      title: 'Personal Preferences & Accessibility',
      submitLabel: 'Save preferences',
      buildFields: root => {
        const platSel = el('select', { 'data-field': 'preferred_platforms', multiple: true });
        for (const [k, v] of Object.entries(PLATFORM_LABELS)) {
          const opt = el('option', { value: k }, v);
          opt.selected = (prefs?.preferred_platforms || []).includes(k);
          platSel.append(opt);
        }
        const avoidSel = el('select', { 'data-field': 'avoid_reasons', multiple: true });
        for (const [k, v] of Object.entries(REASON_LABELS)) {
          const opt = el('option', { value: k }, v);
          opt.selected = (prefs?.avoid_reasons || []).includes(k);
          avoidSel.append(opt);
        }
        const mutedIn = el('input', { type: 'text', placeholder: 'Comma-separated tags (e.g. horror, first_person)', 'data-field': 'muted_tags', value: (prefs?.muted_tags || []).join(', ') });
        const fontIn = el('input', { type: 'number', min: '6', max: '36', placeholder: 'e.g. 14', 'data-field': 'min_hud_font_pt', value: prefs?.min_hud_font_pt ?? '' });

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Preferred platforms'), platSel),
          el('label', { class: 'field' }, el('span', {}, 'Reasons to avoid in recommendations'), avoidSel),
          el('label', { class: 'field' }, el('span', {}, 'Muted tags'), mutedIn),
          el('label', { class: 'field' }, el('span', {}, 'Minimum readable handheld HUD font (pt)'), fontIn)
        );
        return () => ({
          preferred_platforms: [...platSel.selectedOptions].map(o => o.value),
          avoid_reasons: [...avoidSel.selectedOptions].map(o => o.value),
          muted_tags: mutedIn.value.split(',').map(s => s.trim()).filter(Boolean),
          not_interested: prefs?.not_interested || [],
          min_hud_font_pt: fontIn.value.trim() === '' ? null : Number(fontIn.value),
        });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.prefsUpdate, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refresh();
        showStatus('Saved personal preferences.');
      },
    });
  }

  function openPollDialog(existing) {
    const isEdit = Boolean(existing);
    openModal({
      operation: isEdit ? TOOLS.pollUpdate : TOOLS.pollCreate,
      title: isEdit ? 'Edit Poll · ' + existing.title : 'Create Game-Night Poll',
      submitLabel: isEdit ? 'Save poll changes' : 'Create poll',
      buildFields: root => {
        const titleIn = el('input', { type: 'text', required: true, maxlength: '160', placeholder: 'e.g. Friday Co-Op Night', 'data-field': 'title', value: existing?.title || '' });
        const candSel = el('select', { 'data-field': 'candidate_game_ids', multiple: true, required: true });
        for (const g of games.filter(x => x.coop_max_players >= 2).slice(0, 30)) {
          const opt = el('option', { value: g.id }, g.title + ' (' + g.typical_session_minutes + ' min)');
          opt.selected = existing ? existing.candidate_game_ids.includes(g.id) : false;
          candSel.append(opt);
        }
        const friendSel = el('select', { 'data-field': 'invited_friend_ids', multiple: true });
        for (const f of friends) {
          const opt = el('option', { value: f.friend_id }, f.name + ' (' + fmtPlats(f.platforms) + ')');
          opt.selected = existing ? existing.invited_friend_ids.includes(f.friend_id) : true;
          friendSel.append(opt);
        }
        const maxMinIn = el('input', { type: 'number', min: '10', max: '480', placeholder: 'Optional (e.g. 90)', 'data-field': 'max_session_minutes', value: existing?.max_session_minutes ?? '' });

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Poll title *'), titleIn),
          el('label', { class: 'field' }, el('span', {}, 'Candidate co-op games (hold Ctrl/Cmd for multiple) *'), candSel),
          el('label', { class: 'field' }, el('span', {}, 'Invited friends'), friendSel),
          el('label', { class: 'field' }, el('span', {}, 'Max session length (minutes, optional)'), maxMinIn)
        );
        return () => {
          const out = {
            title: titleIn.value.trim(),
            candidate_game_ids: [...candSel.selectedOptions].map(o => o.value),
            invited_friend_ids: [...friendSel.selectedOptions].map(o => o.value),
            max_session_minutes: maxMinIn.value.trim() === '' ? null : Number(maxMinIn.value),
          };
          if (isEdit) out.poll_id = existing.poll_id;
          return out;
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        const res = await call(isEdit ? TOOLS.pollUpdate : TOOLS.pollCreate, { ...vals, expected_version: expectedVersion, request_id: requestId });
        selectedPollId = res.poll?.poll_id || vals.poll_id || selectedPollId;
        section = 'social';
        sessionStorage.setItem('questshelf-section', 'social');
        await refresh();
        showStatus(isEdit ? 'Updated poll.' : 'Created new game-night poll.');
      },
    });
  }

  function openVoteDialog(poll) {
    openModal({
      operation: TOOLS.pollVote,
      title: 'Cast Vote · ' + poll.title,
      submitLabel: 'Submit vote',
      buildFields: root => {
        const candSel = el('select', { 'data-field': 'selected_game_ids', multiple: true, required: true });
        for (const gid of poll.candidate_game_ids) {
          const opt = el('option', { value: gid }, gameById(gid)?.title || gid);
          candSel.append(opt);
        }
        if (candSel.options.length) candSel.options[0].selected = true;
        const noteIn = el('input', { type: 'text', maxlength: '300', placeholder: 'Optional note for friends…', 'data-field': 'note' });
        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Select candidate game(s) *'), candSel),
          el('label', { class: 'field' }, el('span', {}, 'Note (optional)'), noteIn)
        );
        return () => ({
          poll_id: poll.poll_id,
          selected_game_ids: [...candSel.selectedOptions].map(o => o.value),
          note: noteIn.value.trim(),
        });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.pollVote, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refresh();
        showStatus('Recorded your vote on ' + poll.title + '.');
      },
    });
  }

  function openClosePollDialog(poll) {
    openModal({
      operation: TOOLS.pollClose,
      title: 'Close Poll · ' + poll.title,
      submitLabel: 'Close poll & tally winner',
      buildFields: root => {
        root.append(el('p', {}, 'Close “' + poll.title + '” and compute the final winner from ' + poll.votes.length + ' submitted vote(s)?'));
        return () => ({ poll_id: poll.poll_id });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.pollClose, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refresh();
        showStatus('Closed poll ' + poll.title + '.');
      },
    });
  }

  function openPlatformFilterDialog() {
    openModal({
      operation: 'questshelf.platform.filter',
      title: 'Filter Library by Platform',
      submitLabel: 'Apply platform filter',
      buildFields: root => {
        const sel = el(
          'select',
          { 'data-field': 'platform' },
          el('option', { value: '' }, 'All platforms'),
          ...Object.entries(PLATFORM_LABELS).map(([k, v]) => el('option', { value: k }, v))
        );
        sel.value = platformFilter;
        root.append(el('label', { class: 'field' }, el('span', {}, 'Platform'), sel));
        return () => ({ platform: sel.value });
      },
      onSubmit: async vals => {
        platformFilter = vals.platform;
        platformBtn.textContent = platformFilter ? 'Platform: ' + (PLATFORM_LABELS[platformFilter] || platformFilter) : 'Platform: All';
        await renderCurrentView();
        showStatus(platformFilter ? 'Filtered library to ' + (PLATFORM_LABELS[platformFilter] || platformFilter) + '.' : 'Showing all platforms.');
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
        poolSel.value = recParams.pool;
        const platSel = el('select', { 'data-field': 'platform' }, el('option', { value: '' }, 'Any platform'), ...Object.entries(PLATFORM_LABELS).map(([k, v]) => el('option', { value: k }, v)));
        platSel.value = recParams.platform;
        const maxHrsIn = el('input', { type: 'number', min: '1', step: '1', placeholder: 'Optional (e.g. 15)', 'data-field': 'max_hours', value: recParams.max_hours });
        const offSel = el('select', { 'data-field': 'offline_ok' }, el('option', { value: '' }, 'Either online or offline'), el('option', { value: 'true' }, 'Offline playable only'));
        offSel.value = recParams.offline_ok;
        const frSel = el('select', { 'data-field': 'with_friend_id' }, el('option', { value: '' }, 'Solo or any friend'), ...friends.map(f => el('option', { value: f.friend_id }, f.name)));
        frSel.value = recParams.with_friend_id;
        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Candidate pool'), poolSel),
          el('label', { class: 'field' }, el('span', {}, 'Platform'), platSel),
          el('label', { class: 'field' }, el('span', {}, 'Max completion hours'), maxHrsIn),
          el('label', { class: 'field' }, el('span', {}, 'Offline requirement'), offSel),
          el('label', { class: 'field' }, el('span', {}, 'Co-op friend'), frSel)
        );
        return () => ({
          pool: poolSel.value,
          platform: platSel.value,
          max_hours: maxHrsIn.value.trim(),
          offline_ok: offSel.value,
          with_friend_id: frSel.value,
        });
      },
      onSubmit: async vals => {
        recParams = vals;
        await renderRecommendView();
        showStatus('Recommendations updated.');
      },
    });
  }

  async function refresh() {
    const ticket = ++refreshTicket;
    setLoading(true);
    try {
      const discovered = await request('/api/tools');
      tools = discovered.tools || [];
      const [catRes, shRes, prefRes, frRes, pollRes] = await Promise.all([
        call(TOOLS.catalogSearch, {}),
        call(TOOLS.shelfList, {}),
        call(TOOLS.prefsGet, {}),
        call(TOOLS.friendsList, {}),
        call(TOOLS.pollList, {}),
      ]);
      if (ticket !== refreshTicket) return;
      games = catRes.items || [];
      shelves = shRes.shelves || [];
      prefs = prefRes.preferences;
      friends = frRes.friends || [];
      polls = pollRes.polls || [];
      version = pollRes.version;
      await renderCurrentView();
      showStatus('Connected · ' + games.length + ' games · ' + shelves.length + ' on shelf · ' + polls.length + ' poll(s)');
    } finally {
      if (ticket === refreshTicket) setLoading(false);
    }
  }

  searchInput.addEventListener('input', () => renderCurrentView().catch(showError));

  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname);
      ({ csrf } = await request('/session', 'POST', { token }));
    } else {
      ({ csrf } = await request('/session'));
    }
    await refresh();
  } catch (err) {
    showError(err);
  }
}

startQuestShelf();
