// Cornerpost Interactive Web GUI — Plain ES Module on PALE Web Host MCP bridge.
// Zero browser storage for business state; every read/write calls the 22 Agent tools.

const CATEGORY_LABELS = {
  auto_transport_moving: 'Auto Transport & Moving',
  home_repair: 'Home Repair & Contractors',
  clinics: 'Clinics & Urgent Care',
};
const CATEGORY_CARDS = [
  {
    id: 'auto_transport_moving',
    title: 'Auto Transport & Moving',
    desc: 'Vehicle carriers, local movers, packing crews & climate-controlled storage',
    photo: '/photos/mov-01.jpg',
  },
  {
    id: 'home_repair',
    title: 'Home Repair & Contractors',
    desc: 'Plumbing, electrical panels, kitchen remodels, roofing & carpentry',
    photo: '/photos/hom-01.jpg',
  },
  {
    id: 'clinics',
    title: 'Clinics & Urgent Care',
    desc: 'Walk-in urgent care, family medicine, dental studios & outpatient imaging',
    photo: '/photos/cli-02.jpg',
  },
];
const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or promotional content' },
  { value: 'fake_or_paid', label: 'Suspected fake or paid review' },
  { value: 'conflict_of_interest', label: 'Conflict of interest' },
  { value: 'harassment', label: 'Harassment or abusive language' },
  { value: 'wrong_business', label: 'Posted on the wrong business' },
  { value: 'other', label: 'Other policy issue' },
];

// ---- DOM helper (text-only safe, zero innerHTML) ----
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'required') node[k] = Boolean(v);
    else if (k === 'value') node.value = String(v);
    else node.setAttribute(k, String(v));
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

// ---- Formatting (Yelp-style human dates from Core's clock, never raw ISO) ----
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(Date.parse(iso));
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).formatToParts(d);
  const g = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${g('month')} ${g('day')}, ${g('year')}`;
}
function formatMonthYear(iso) {
  if (!iso) return '';
  const d = new Date(Date.parse(iso));
  if (Number.isNaN(d.getTime())) return '';
  return `${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
function formatStatus(status) {
  if (status === 'open') return { text: 'Open', cls: 'open' };
  if (status === 'temporarily_closed') return { text: 'Temporarily Closed', cls: 'warn' };
  return { text: 'Closed', cls: 'closed' };
}
function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

function starWidget(rating, { large = false, countText = null, showNum = false } = {}) {
  const rounded = rating == null ? 0 : Math.round(rating);
  const cls = `cp-stars ${large ? 'lg' : ''} r${Math.max(1, Math.min(5, rounded || 1))}`;
  const boxes = [];
  for (let i = 1; i <= 5; i++) {
    boxes.push(el('span', { class: 'cp-star-box' + (i <= rounded ? ' on' : ''), 'aria-hidden': 'true' }, '★'));
  }
  return el(
    'span',
    { class: cls, 'aria-label': rating == null ? 'No rating yet' : `${rating} out of 5 stars` },
    ...boxes,
    showNum && rating != null ? el('span', { class: 'cp-rating-num' }, Number(rating).toFixed(1)) : null,
    countText != null ? el('span', { class: 'cp-rating-count' }, countText) : null
  );
}

// ---- App Session & MCP Bridge ----
const state = {
  csrf: '',
  version: null,
  asOf: null,
  listsSummary: [],
  photoCredits: null,
  banner: null, // { kind: 'ok'|'warn'|'error', text, stale?: boolean }
  activeBlobUrls: [],
  activeDialogOpen: false,
  formDirty: false,
  pendingReqIds: new Map(),
  renderSeq: 0,
};

function clearBlobs() {
  for (const u of state.activeBlobUrls) URL.revokeObjectURL(u);
  state.activeBlobUrls = [];
}

async function initSession() {
  const hash = window.location.hash || '';
  const m = hash.match(/access=([a-f0-9]+)/i);
  if (m) {
    const token = m[1];
    const r = await fetch('/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || 'Could not authenticate session.');
    state.csrf = out.csrf;
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return;
  }
  const r = await fetch('/session');
  const out = await r.json();
  if (!r.ok) throw new Error(out.error || 'Open the access link printed by the Host.');
  state.csrf = out.csrf;
}

async function callTool(name, args = {}) {
  const r = await fetch('/api/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf },
    body: JSON.stringify({ name, arguments: args }),
  });
  const out = await r.json();
  if (!r.ok) {
    throw Object.assign(new Error(out.error || 'Request failed'), { code: 'http_' + r.status });
  }
  if (out.version) state.version = out.version;
  if (out.as_of) state.asOf = out.as_of;
  if (!['ok', 'committed', 'ready'].includes(out.status)) {
    const err = new Error(out.message || out.status);
    err.code = out.status;
    err.current_version = out.current_version || null;
    throw err;
  }
  return out;
}

function stableRequestId(key) {
  if (!state.pendingReqIds.has(key)) {
    const rand = crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : String(Date.now());
    state.pendingReqIds.set(key, 'gui-' + rand);
  }
  return state.pendingReqIds.get(key);
}
function clearRequestId(key) {
  state.pendingReqIds.delete(key);
}

async function writeTool(name, args, reqKey) {
  const request_id = stableRequestId(reqKey || name + JSON.stringify(args));
  const payload = { ...args, request_id, expected_version: state.version };
  try {
    const res = await callTool(name, payload);
    clearRequestId(reqKey || name + JSON.stringify(args));
    return res;
  } catch (err) {
    if (err.code === 'stale_version') {
      state.banner = {
        kind: 'warn',
        text: 'Cornerpost state changed in another session or via an event. Refresh to load the latest version before retrying.',
        stale: true,
      };
      renderBannerOnly();
    }
    throw err;
  }
}

async function loadCreditsOnce() {
  if (state.photoCredits) return state.photoCredits;
  try {
    const r = await fetch('/photos/credits.json');
    if (r.ok) state.photoCredits = await r.json();
  } catch {
    state.photoCredits = { photos: [] };
  }
  return state.photoCredits;
}

async function refreshListsSummary() {
  const res = await callTool('cornerpost.lists.list', {});
  state.listsSummary = res.lists || [];
}

async function encodeImageFile(file) {
  if (file.size > 512 * 1024) throw new Error('Photo must be under 512 KiB.');
  const mime = file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
  if (!['image/png', 'image/jpeg'].includes(mime)) throw new Error('Only PNG and JPEG photos are supported.');
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const hashBuf = await crypto.subtle.digest('SHA-256', buf);
  const sha256 = Array.from(new Uint8Array(hashBuf), (b) => b.toString(16).padStart(2, '0')).join('');
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { filename: file.name, mime_type: mime, base64: btoa(bin), sha256 };
}

// ---- Navigation ----
function navigate(url, { replace = false } = {}) {
  state.formDirty = false;
  if (replace) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  window.scrollTo(0, 0);
  renderRoute();
}

function link(href, attrs, ...children) {
  return el(
    'a',
    {
      href,
      ...attrs,
      onclick: (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate(href);
      },
    },
    ...children
  );
}

// ---- Shell Components ----
let bannerSlot = null;
function setBanner(kind, text, extra = {}) {
  state.banner = kind ? { kind, text, ...extra } : null;
  renderBannerOnly();
}

function renderBannerOnly() {
  if (!bannerSlot) return;
  bannerSlot.replaceChildren();
  if (!state.banner) return;
  const b = state.banner;
  bannerSlot.append(
    el(
      'div',
      { class: 'cp-banner ' + b.kind, role: b.kind === 'error' || b.kind === 'warn' ? 'alert' : 'status', 'data-testid': 'cp-banner' },
      el('span', {}, b.text),
      el(
        'div',
        { class: 'cp-banner-actions' },
        b.stale
          ? el(
              'button',
              {
                type: 'button',
                class: 'cp-btn sm primary',
                'data-testid': 'banner-refresh',
                onclick: () => {
                  state.banner = null;
                  renderRoute();
                },
              },
              'Refresh now'
            )
          : null,
        el(
          'button',
          {
            type: 'button',
            class: 'cp-btn sm',
            onclick: () => {
              state.banner = null;
              renderBannerOnly();
            },
          },
          'Dismiss'
        )
      )
    )
  );
}

function renderHeader(currentPath, initialQuery = '', initialArea = '') {
  const qInput = el('input', {
    type: 'text',
    class: 'cp-search-q',
    name: 'q',
    placeholder: 'Movers, auto transport, plumbers, clinics…',
    'aria-label': 'Search businesses',
    value: initialQuery,
  });
  const areaInput = el('input', {
    type: 'text',
    class: 'cp-search-area',
    name: 'area',
    placeholder: 'Area (e.g. Harbor City, Bayview)',
    'aria-label': 'Area filter',
    value: initialArea,
  });
  const searchForm = el(
    'form',
    {
      class: 'cp-searchbar',
      role: 'search',
      onsubmit: (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (qInput.value.trim()) params.set('q', qInput.value.trim());
        if (areaInput.value.trim()) params.set('area', areaInput.value.trim());
        const qs = params.toString();
        navigate('/search' + (qs ? '?' + qs : ''));
      },
    },
    qInput,
    el('span', { class: 'cp-search-divider', 'aria-hidden': 'true' }),
    areaInput,
    el('button', { type: 'submit', class: 'cp-search-btn' }, 'Search')
  );

  const listCount = state.listsSummary.length;
  return el(
    'header',
    { class: 'cp-header' },
    el(
      'div',
      { class: 'cp-header-inner' },
      link('/', { class: 'cp-brand', 'aria-label': 'Cornerpost Home' },
        el('img', { src: '/favicon.svg', alt: '', class: 'cp-brand-icon' }),
        'Cornerpost'
      ),
      searchForm,
      el(
        'nav',
        { class: 'cp-nav', 'aria-label': 'Primary navigation' },
        link('/search', { class: currentPath === '/search' ? 'active' : '' }, 'Browse'),
        link('/lists', { class: currentPath.startsWith('/lists') ? 'active' : '' }, `Saved Lists (${listCount})`),
        link('/reviewers/u-ana', { class: 'cp-user-pill', title: 'Signed-in reviewer profile' },
          el('span', { class: 'cp-avatar-xs', 'aria-hidden': 'true' }, 'AM'),
          'Ana M.'
        )
      )
    )
  );
}

function renderFooter() {
  const creditCount = state.photoCredits?.photos?.length || 33;
  return el(
    'footer',
    { class: 'cp-footer' },
    el(
      'div',
      { class: 'cp-footer-inner' },
      el('div', {},
        el('strong', {}, 'Cornerpost'),
        ' — Independent local business reviews. ',
        state.asOf ? `As of ${formatDate(state.asOf)}.` : ''
      ),
      el('div', {},
        `Photographs: ${creditCount} openly licensed Wikimedia Commons images (PD / CC0 / CC BY / CC BY-SA). `,
        el('a', { href: '/photos/credits.json', target: '_blank', rel: 'noopener' }, 'Photo credits')
      )
    )
  );
}

// ---- Review Card & Photo Loader ----
function loadReviewPhotoInto(imgEl, reviewId, photoId) {
  callTool('cornerpost.reviews.photo.get', { review_id: reviewId, photo_id: photoId })
    .then((res) => {
      if (!imgEl.isConnected) return;
      const bin = atob(res.photo.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blobUrl = URL.createObjectURL(new Blob([bytes], { type: res.photo.mime_type }));
      state.activeBlobUrls.push(blobUrl);
      imgEl.src = blobUrl;
      imgEl.dataset.loaded = 'true';
    })
    .catch(() => {
      if (imgEl.isConnected) imgEl.alt = 'Photo unavailable';
    });
}

function openPhotoLightbox(src, caption, credit) {
  const dlg = el(
    'dialog',
    { class: 'cp-dialog', 'aria-label': 'Review photo' },
    el('div', { class: 'cp-dialog-head' },
      el('h2', {}, 'Review Photo'),
      el('button', { type: 'button', class: 'cp-btn sm', onclick: () => dlg.close() }, 'Close')
    ),
    el('img', { src, alt: caption || 'Review photo', class: 'cp-lightbox-img' }),
    caption ? el('p', {}, caption) : null,
    credit ? el('p', { class: 'cp-author-meta' }, credit) : null
  );
  dlg.addEventListener('close', () => {
    state.activeDialogOpen = false;
    dlg.remove();
  });
  document.body.append(dlg);
  state.activeDialogOpen = true;
  dlg.showModal();
}

function renderReviewCard(review, { showPlaceLink = false, onReport, onWithdrawReport, onEditMine } = {}) {
  const editDetails =
    review.edit_history && review.edit_history.length
      ? el(
          'details',
          { class: 'cp-edit-history' },
          el('summary', {}, `Updated ${formatDate(review.edited_at)} (${review.edit_history.length} earlier version${review.edit_history.length === 1 ? '' : 's'})`),
          ...review.edit_history.map((eh) =>
            el('div', {}, el('strong', {}, `${eh.rating}★ on ${formatDate(eh.edited_at)}: `), eh.text)
          )
        )
      : null;

  const photosWrap = review.photos?.length
    ? el(
        'div',
        { class: 'cp-review-photos' },
        ...review.photos.map((ph) => {
          const img = el('img', { alt: ph.caption || 'Customer review photo', 'data-photo-id': ph.photo_id });
          loadReviewPhotoInto(img, review.review_id, ph.photo_id);
          img.addEventListener('click', () => {
            if (img.src) openPhotoLightbox(img.src, ph.caption, ph.credit);
          });
          return el(
            'figure',
            { class: 'cp-review-photo-card' },
            img,
            el('figcaption', { class: 'cp-review-photo-cap' },
              ph.caption || 'Review photo',
              ph.credit ? el('div', {}, ph.credit) : null
            )
          );
        })
      )
    : null;

  const ownerReply = review.owner_reply
    ? el(
        'div',
        { class: 'cp-owner-reply', 'data-testid': 'owner-reply' },
        el('div', { class: 'cp-owner-reply-head' }, `Response from ${review.place_name} · ${formatDate(review.owner_reply.replied_at)}`),
        el('p', {}, review.owner_reply.text)
      )
    : null;

  let reportControl = null;
  if (!review.is_mine && onReport) {
    if (review.my_report && review.my_report.status === 'open') {
      reportControl = el(
        'span',
        { class: 'cp-review-foot' },
        el('span', { class: 'cp-pill warn', 'data-testid': 'report-status-pill' }, `Reported (${review.my_report.reason.replace(/_/g, ' ')}) · Open`),
        el(
          'button',
          {
            type: 'button',
            class: 'cp-btn sm',
            'data-testid': 'withdraw-report-btn',
            onclick: () => onWithdrawReport(review.my_report),
          },
          'Withdraw report'
        )
      );
    } else if (review.my_report && review.my_report.status === 'resolved') {
      reportControl = el(
        'span',
        { class: 'cp-pill', 'data-testid': 'report-status-pill' },
        `Report resolved: ${review.my_report.outcome}`
      );
    } else {
      reportControl = el(
        'button',
        {
          type: 'button',
          class: 'cp-btn sm',
          'data-testid': 'report-review-btn',
          onclick: () => onReport(review),
        },
        'Report review'
      );
    }
  }

  return el(
    'article',
    { class: 'cp-review-card', 'data-review-id': review.review_id },
    el(
      'div',
      { class: 'cp-review-author-row' },
      el(
        'div',
        { class: 'cp-review-author' },
        el('span', { class: 'cp-avatar', 'aria-hidden': 'true' }, initials(review.reviewer.display_name)),
        el(
          'div',
          {},
          link('/reviewers/' + encodeURIComponent(review.reviewer.reviewer_id), { class: 'cp-author-name' }, review.reviewer.display_name),
          el(
            'div',
            { class: 'cp-author-meta' },
            `${review.reviewer.area} · ${review.reviewer.review_count} review${review.reviewer.review_count === 1 ? '' : 's'} · Joined ${formatMonthYear(review.reviewer.joined_at)}`
          )
        )
      ),
      review.is_mine && onEditMine
        ? link('/places/' + encodeURIComponent(review.place_id) + '/review', { class: 'cp-btn sm' }, 'Edit / Delete your review')
        : null
    ),
    showPlaceLink
      ? el(
          'div',
          { class: 'cp-review-rating-line' },
          link('/places/' + encodeURIComponent(review.place_id), { class: 'cp-author-name' }, review.place_name),
          el('span', {}, `· ${CATEGORY_LABELS[review.place_category] || review.place_category} · ${review.place_area}`),
          !review.recommended ? el('span', { class: 'cp-pill warn' }, 'Not recommended') : null
        )
      : null,
    el(
      'div',
      { class: 'cp-review-rating-line' },
      starWidget(review.rating),
      el('span', {}, formatDate(review.posted_at)),
      review.edited_at ? el('span', { class: 'cp-pill' }, 'Edited') : null,
      review.status === 'removed' ? el('span', { class: 'cp-pill closed' }, 'Removed') : null
    ),
    el('p', { class: 'cp-review-text' }, review.text),
    photosWrap,
    editDetails,
    ownerReply,
    reportControl ? el('div', { class: 'cp-review-foot' }, reportControl) : null
  );
}

// ---- Dialogs on Place Detail ----
function openAskQuestionDialog(place, onDone) {
  const textarea = el('textarea', {
    rows: 4,
    required: true,
    placeholder: `Ask ${place.name} or the community a public question…`,
    'data-testid': 'question-input',
  });
  const errP = el('p', { class: 'cp-banner error', role: 'alert' });
  errP.hidden = true;
  const submitBtn = el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'question-submit' }, 'Post Question');

  const form = el(
    'form',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        errP.hidden = true;
        const text = textarea.value.trim();
        if (!text) return;
        submitBtn.disabled = true;
        try {
          await writeTool('cornerpost.questions.ask', { place_id: place.place_id, text }, 'ask:' + place.place_id + ':' + text);
          dlg.close();
          setBanner('ok', 'Your public question was posted.');
          await onDone();
        } catch (err) {
          errP.textContent = err.message;
          errP.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    el('div', { class: 'cp-field' }, el('label', {}, 'Your Question'), textarea),
    errP,
    el('div', { class: 'cp-dialog-foot' },
      el('button', { type: 'button', class: 'cp-btn', onclick: () => dlg.close() }, 'Cancel'),
      submitBtn
    )
  );

  const dlg = el(
    'dialog',
    { class: 'cp-dialog', 'aria-label': 'Ask a question', 'data-testid': 'ask-question-dialog' },
    el('div', { class: 'cp-dialog-head' }, el('h2', {}, `Ask a question about ${place.name}`)),
    form
  );
  dlg.addEventListener('close', () => {
    state.activeDialogOpen = false;
    dlg.remove();
  });
  document.body.append(dlg);
  state.activeDialogOpen = true;
  dlg.showModal();
  textarea.focus();
}

function openReportReviewDialog(review, onDone) {
  const select = el(
    'select',
    { 'data-testid': 'report-reason-select' },
    ...REPORT_REASONS.map((r) => el('option', { value: r.value }, r.label))
  );
  const detail = el('textarea', {
    rows: 3,
    placeholder: 'Optional details explaining why this review should be checked…',
    'data-testid': 'report-detail-input',
  });
  const errP = el('p', { class: 'cp-banner error', role: 'alert' });
  errP.hidden = true;
  const submitBtn = el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'report-submit' }, 'Submit Report');

  const form = el(
    'form',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        errP.hidden = true;
        submitBtn.disabled = true;
        try {
          await writeTool(
            'cornerpost.reviews.report',
            { review_id: review.review_id, reason: select.value, detail: detail.value.trim() },
            'report:' + review.review_id + ':' + select.value
          );
          dlg.close();
          setBanner('ok', 'Review report submitted.');
          await onDone();
        } catch (err) {
          errP.textContent = err.message;
          errP.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    el('div', { class: 'cp-field' }, el('label', {}, 'Reason'), select),
    el('div', { class: 'cp-field' }, el('label', {}, 'Details (optional)'), detail),
    errP,
    el('div', { class: 'cp-dialog-foot' },
      el('button', { type: 'button', class: 'cp-btn', onclick: () => dlg.close() }, 'Cancel'),
      submitBtn
    )
  );

  const dlg = el(
    'dialog',
    { class: 'cp-dialog', 'aria-label': 'Report review', 'data-testid': 'report-review-dialog' },
    el('div', { class: 'cp-dialog-head' }, el('h2', {}, 'Report review')),
    form
  );
  dlg.addEventListener('close', () => {
    state.activeDialogOpen = false;
    dlg.remove();
  });
  document.body.append(dlg);
  state.activeDialogOpen = true;
  dlg.showModal();
}

function openSaveToListDialog(place, onDone) {
  const errP = el('p', { class: 'cp-banner error', role: 'alert' });
  errP.hidden = true;
  const noteInput = el('textarea', {
    rows: 2,
    placeholder: 'Optional private note for this listing…',
    'data-testid': 'save-note-input',
  });
  const listSelect = el(
    'select',
    { 'data-testid': 'save-list-select' },
    ...state.listsSummary.map((l) =>
      el(
        'option',
        { value: l.list_id },
        `${l.name} (${l.item_count} saved)${l.place_ids.includes(place.place_id) ? ' — already saved' : ''}`
      )
    )
  );
  const newListName = el('input', { type: 'text', placeholder: 'Or type a new list name…', 'data-testid': 'save-new-list-name' });
  const submitBtn = el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'save-list-submit' }, 'Save to List');

  const form = el(
    'form',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        errP.hidden = true;
        submitBtn.disabled = true;
        try {
          let targetListId = listSelect.value;
          const freshName = newListName.value.trim();
          if (freshName) {
            const created = await writeTool('cornerpost.lists.create', { name: freshName, description: '' }, 'create-list:' + freshName);
            targetListId = created.list.list_id;
          }
          if (!targetListId) throw new Error('Choose an existing list or enter a new list name.');
          await writeTool(
            'cornerpost.lists.item.add',
            { list_id: targetListId, place_id: place.place_id, note: noteInput.value.trim() },
            'add-item:' + targetListId + ':' + place.place_id
          );
          await refreshListsSummary();
          dlg.close();
          setBanner('ok', `Saved ${place.name} to your list.`);
          await onDone();
        } catch (err) {
          errP.textContent = err.message;
          errP.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    state.listsSummary.length ? el('div', { class: 'cp-field' }, el('label', {}, 'Choose a list'), listSelect) : null,
    el('div', { class: 'cp-field' }, el('label', {}, 'Or create a new list'), newListName),
    el('div', { class: 'cp-field' }, el('label', {}, 'Private note (optional)'), noteInput),
    errP,
    el('div', { class: 'cp-dialog-foot' },
      el('button', { type: 'button', class: 'cp-btn', onclick: () => dlg.close() }, 'Cancel'),
      submitBtn
    )
  );

  const dlg = el(
    'dialog',
    { class: 'cp-dialog', 'aria-label': 'Save business to list', 'data-testid': 'save-to-list-dialog' },
    el('div', { class: 'cp-dialog-head' }, el('h2', {}, `Save ${place.name}`)),
    form
  );
  dlg.addEventListener('close', () => {
    state.activeDialogOpen = false;
    dlg.remove();
  });
  document.body.append(dlg);
  state.activeDialogOpen = true;
  dlg.showModal();
}

// ==================== PAGE RENDERERS ====================

// 1. HOME (/)
async function renderHome() {
  document.title = 'Cornerpost — Local Business Reviews';
  const [topPlaces] = await Promise.all([
    callTool('cornerpost.places.search', { limit: 9, sort: 'reviews' }),
    loadCreditsOnce(),
  ]);

  const hero = el(
    'section',
    { class: 'cp-hero' },
    el('img', { src: '/photos/hom-02.jpg', alt: 'Local service scene', class: 'cp-hero-img' }),
    el('div', { class: 'cp-hero-scrim', 'aria-hidden': 'true' }),
    el(
      'div',
      { class: 'cp-hero-content' },
      el('h1', {}, 'Read every side before you book'),
      el('p', {}, 'Independent local listings, chronological customer reviews, reviewer histories, owner replies, and not-recommended reviews across Harbor City.'),
      el(
        'div',
        { class: 'cp-hero-actions' },
        link('/search?category=auto_transport_moving', { class: 'cp-btn primary' }, 'Auto Transport & Moving'),
        link('/search?category=home_repair', { class: 'cp-btn' }, 'Home Repair'),
        link('/search?category=clinics', { class: 'cp-btn' }, 'Clinics & Urgent Care')
      )
    )
  );

  const catGrid = el(
    'section',
    {},
    el('h2', { class: 'cp-section-title' }, 'Categories'),
    el(
      'div',
      { class: 'cp-cat-grid' },
      ...CATEGORY_CARDS.map((c) =>
        link(
          '/search?category=' + encodeURIComponent(c.id),
          { class: 'cp-cat-card' },
          el('img', { src: c.photo, alt: c.title }),
          el('div', { class: 'cp-cat-card-body' }, el('h3', {}, c.title), el('p', {}, c.desc))
        )
      )
    )
  );

  const featuredGrid = el(
    'section',
    {},
    el(
      'div',
      { class: 'cp-section-head' },
      el('h2', {}, 'Most Reviewed Local Businesses'),
      link('/search', {}, 'Browse all 24 businesses →')
    ),
    el(
      'div',
      { class: 'cp-place-grid' },
      ...topPlaces.places.slice(0, 6).map((p) => {
        const st = formatStatus(p.status);
        return el(
          'article',
          { class: 'cp-place-card' },
          link('/places/' + encodeURIComponent(p.place_id), {}, el('img', { src: p.cover_photo || '/photos/mov-01.jpg', alt: p.name })),
          el(
            'div',
            { class: 'cp-place-card-body' },
            link('/places/' + encodeURIComponent(p.place_id), { class: 'cp-place-card-title' }, p.name),
            starWidget(p.rating_average, { showNum: true, countText: `(${p.review_count} reviews)` }),
            el('div', { class: 'cp-place-card-meta' }, `${p.price_tier} · ${CATEGORY_LABELS[p.category] || p.category} · ${p.area}`),
            el('div', { class: 'cp-place-card-meta' },
              el('span', { class: 'cp-pill ' + st.cls }, st.text),
              p.not_recommended_count > 0 ? ` · ${p.not_recommended_count} not recommended` : ''
            ),
            el('p', { class: 'cp-place-card-desc' }, p.description)
          )
        );
      })
    )
  );

  return el('div', {}, hero, catGrid, featuredGrid);
}

// 2. SEARCH RESULTS (/search)
async function renderSearch(params) {
  const category = params.get('category') || '';
  const query = params.get('q') || '';
  const area = params.get('area') || '';
  const price = params.get('price') || '';
  const openOnly = params.get('open') === '1';
  const sort = params.get('sort') || 'rating';
  const page = Math.max(1, Number(params.get('page') || 1));
  const limit = 8;
  const offset = (page - 1) * limit;

  document.title = `Search${query ? ': ' + query : ''} — Cornerpost`;
  const toolArgs = { limit, offset, sort };
  if (category) toolArgs.category = category;
  if (query) toolArgs.query = query;
  if (area) toolArgs.area = area;
  if (price) toolArgs.price_tier = price;
  if (openOnly) toolArgs.open_only = true;

  const res = await callTool('cornerpost.places.search', toolArgs);

  const pushFilters = (patch) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (v === '' || v === false || v == null) next.delete(k);
      else next.set(k, v === true ? '1' : String(v));
    }
    navigate('/search' + (next.toString() ? '?' + next.toString() : ''));
  };

  const catSel = el(
    'select',
    { 'aria-label': 'Filter by category', onchange: (e) => pushFilters({ category: e.target.value }) },
    el('option', { value: '', selected: category === '' }, 'All categories'),
    ...Object.entries(CATEGORY_LABELS).map(([k, lbl]) => el('option', { value: k, selected: category === k }, lbl))
  );
  const priceSel = el(
    'select',
    { 'aria-label': 'Filter by price', onchange: (e) => pushFilters({ price: e.target.value }) },
    el('option', { value: '', selected: price === '' }, 'Any price'),
    ...['$', '$$', '$$$', '$$$$'].map((p) => el('option', { value: p, selected: price === p }, p))
  );
  const sortSel = el(
    'select',
    { 'aria-label': 'Sort results', onchange: (e) => pushFilters({ sort: e.target.value }) },
    el('option', { value: 'rating', selected: sort === 'rating' }, 'Highest Rated'),
    el('option', { value: 'reviews', selected: sort === 'reviews' }, 'Most Reviewed'),
    el('option', { value: 'name', selected: sort === 'name' }, 'Name (A–Z)')
  );
  const openChk = el('input', { type: 'checkbox', checked: openOnly, onchange: (e) => pushFilters({ open: e.target.checked }) });

  const rail = el(
    'aside',
    { class: 'cp-filter-rail', 'aria-label': 'Search filters' },
    el('h2', {}, 'Filters'),
    el('div', { class: 'cp-filter-group' }, el('label', {}, 'Category'), catSel),
    el('div', { class: 'cp-filter-group' }, el('label', {}, 'Price'), priceSel),
    el('div', { class: 'cp-filter-group' }, el('label', {}, 'Sort By'), sortSel),
    el('div', { class: 'cp-filter-group' }, el('label', { class: 'cp-check-row' }, openChk, 'Open businesses only')),
    (category || query || area || price || openOnly)
      ? el('button', { type: 'button', class: 'cp-btn sm', onclick: () => navigate('/search') }, 'Clear all filters')
      : null
  );

  const headingParts = [];
  if (query) headingParts.push(`"${query}"`);
  else if (category) headingParts.push(CATEGORY_LABELS[category] || category);
  else headingParts.push('All Local Businesses');
  if (area) headingParts.push(`in ${area}`);

  const rows = res.places.length
    ? res.places.map((p) => {
        const st = formatStatus(p.status);
        return el(
          'article',
          { class: 'cp-result-row', 'data-place-id': p.place_id },
          link('/places/' + encodeURIComponent(p.place_id), {}, el('img', { src: p.cover_photo || '/photos/mov-01.jpg', alt: p.name, class: 'cp-result-thumb' })),
          el(
            'div',
            { class: 'cp-result-body' },
            el(
              'div',
              { class: 'cp-result-top' },
              link('/places/' + encodeURIComponent(p.place_id), { class: 'cp-result-name' }, p.name),
              el('span', { class: 'cp-pill ' + st.cls }, st.text)
            ),
            el(
              'div',
              {},
              starWidget(p.rating_average, { showNum: true, countText: `(${p.review_count} reviews)` }),
              p.not_recommended_count > 0 ? el('span', { class: 'cp-rating-count' }, ` · ${p.not_recommended_count} not recommended`) : null
            ),
            el(
              'div',
              { class: 'cp-result-sub' },
              el('span', {}, p.price_tier),
              el('span', {}, '·'),
              el('span', {}, p.subcategories.join(', ')),
              el('span', {}, '·'),
              el('span', {}, p.area),
              p.claimed ? el('span', { class: 'cp-pill claimed' }, 'Claimed') : null
            ),
            el('p', { class: 'cp-result-desc' }, p.description),
            el(
              'div',
              { class: 'cp-result-foot' },
              el('span', { class: 'cp-author-meta' }, `${p.address} · ${p.phone}`),
              el('div', {},
                p.saved_in_list_ids.length ? el('span', { class: 'cp-pill' }, `Saved in ${p.saved_in_list_ids.length} list${p.saved_in_list_ids.length === 1 ? '' : 's'}`) : null,
                ' ',
                link('/places/' + encodeURIComponent(p.place_id), { class: 'cp-btn sm' }, 'View Details')
              )
            )
          )
        );
      })
    : [el('div', { class: 'cp-boot' }, 'No businesses matched these filters. Try clearing a filter or searching another area.')];

  const totalPages = Math.max(1, Math.ceil(res.total / limit));
  const pager = el(
    'div',
    { class: 'cp-pager' },
    el('span', {}, `Showing ${res.places.length ? offset + 1 : 0}–${offset + res.places.length} of ${res.total} businesses`),
    el(
      'div',
      { class: 'cp-banner-actions' },
      el('button', { type: 'button', class: 'cp-btn sm', disabled: page <= 1, onclick: () => { const n = new URLSearchParams(params); n.set('page', String(page - 1)); navigate('/search?' + n.toString()); } }, 'Previous'),
      el('span', {}, `Page ${page} of ${totalPages}`),
      el('button', { type: 'button', class: 'cp-btn sm', disabled: page >= totalPages, onclick: () => { const n = new URLSearchParams(params); n.set('page', String(page + 1)); navigate('/search?' + n.toString()); } }, 'Next')
    )
  );

  return el(
    'div',
    { class: 'cp-search-layout' },
    rail,
    el(
      'section',
      { 'aria-label': 'Search results' },
      el('div', { class: 'cp-results-head' }, el('h1', {}, headingParts.join(' ')), el('span', { class: 'cp-author-meta' }, `${res.total} result${res.total === 1 ? '' : 's'}`)),
      el('div', { class: 'cp-results-list' }, ...rows),
      pager
    )
  );
}

// 3. BUSINESS DETAIL (/places/:id)
async function renderPlaceDetail(placeId, params) {
  const sort = params.get('sort') || 'relevant';
  const starsParam = params.get('stars') || '';
  const revQ = params.get('rq') || '';
  const page = Math.max(1, Number(params.get('page') || 1));
  const limit = 8;
  const offset = (page - 1) * limit;

  const revArgs = { place_id: placeId, section: 'recommended', sort, limit, offset };
  if (starsParam) revArgs.stars = Number(starsParam);
  if (revQ) revArgs.query = revQ;

  const [placeRes, revRes, qaRes] = await Promise.all([
    callTool('cornerpost.places.get', { place_id: placeId }),
    callTool('cornerpost.reviews.list', revArgs),
    callTool('cornerpost.questions.list', { place_id: placeId, limit: 30 }),
  ]);

  const place = placeRes.place;
  document.title = `${place.name} — Cornerpost`;
  const st = formatStatus(place.status);
  const gallery = place.gallery_photos.length ? place.gallery_photos.slice(0, 3) : [place.cover_photo || '/photos/mov-01.jpg'];
  const stripCls = 'cp-photo-strip' + (gallery.length === 1 ? ' one' : gallery.length === 2 ? ' two' : '');

  const hero = el(
    'section',
    { class: 'cp-detail-hero' },
    el('div', { class: stripCls }, ...gallery.map((src) => el('img', { src, alt: place.name }))),
    el('div', { class: 'cp-detail-hero-scrim', 'aria-hidden': 'true' }),
    el(
      'div',
      { class: 'cp-detail-hero-overlay' },
      el('h1', {}, place.name),
      el(
        'div',
        { class: 'cp-detail-hero-meta' },
        starWidget(place.rating_average, { large: true, showNum: true, countText: `(${place.review_count} recommended reviews)` }),
        place.claimed ? el('span', { class: 'cp-pill claimed' }, '✓ Claimed') : el('span', { class: 'cp-pill' }, 'Unclaimed'),
        el('span', { class: 'cp-pill ' + st.cls }, st.text),
        el('span', {}, `${place.price_tier} · ${place.subcategories.join(', ')} · ${place.area}`)
      )
    )
  );

  const actionBar = el(
    'div',
    { class: 'cp-action-bar' },
    link(
      '/places/' + encodeURIComponent(place.place_id) + '/review',
      { class: 'cp-btn primary', 'data-testid': 'write-review-link' },
      place.my_review_id ? '★ Edit Your Review' : '★ Write a Review'
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'cp-btn',
        'data-testid': 'save-to-list-btn',
        onclick: () => openSaveToListDialog(place, () => renderRoute()),
      },
      place.saved_in_lists.length ? `Saved (${place.saved_in_lists.length})` : 'Save to List'
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'cp-btn',
        'data-testid': 'ask-question-btn',
        onclick: () => openAskQuestionDialog(place, () => renderRoute()),
      },
      'Ask a Question'
    ),
    link('/search?category=' + encodeURIComponent(place.category), { class: 'cp-btn' }, `More in ${CATEGORY_LABELS[place.category]}`)
  );

  // Rating Distribution
  const distRows = [5, 4, 3, 2, 1].map((s) => {
    const cnt = place.rating_distribution[String(s)] || 0;
    const pct = place.review_count ? Math.round((cnt / place.review_count) * 100) : 0;
    return el(
      'div',
      { class: 'cp-dist-row' },
      el('span', {}, `${s} stars`),
      el('progress', { class: 'cp-dist-progress', max: 100, value: pct, 'aria-label': `${s} stars: ${cnt}` }),
      el('span', {}, String(cnt))
    );
  });

  const distBox = el(
    'div',
    { class: 'cp-dist-box' },
    el(
      'div',
      { class: 'cp-dist-big' },
      el('div', { class: 'cp-dist-big-num', 'data-testid': 'place-rating-avg' }, place.rating_average == null ? '—' : place.rating_average.toFixed(1)),
      starWidget(place.rating_average),
      el('div', { class: 'cp-author-meta', 'data-testid': 'place-review-count' }, `${place.review_count} recommended review${place.review_count === 1 ? '' : 's'}`)
    ),
    el('div', { class: 'cp-dist-bars' }, ...distRows)
  );

  // Review Filters & Sort
  const updateRevParams = (patch) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, String(v));
    }
    navigate('/places/' + encodeURIComponent(place.place_id) + (next.toString() ? '?' + next.toString() : ''));
  };

  const revSearchInput = el('input', {
    type: 'search',
    placeholder: 'Search within reviews…',
    'aria-label': 'Search within reviews',
    value: revQ,
    'data-testid': 'review-search-input',
  });
  const revSearchForm = el(
    'form',
    {
      class: 'cp-reviews-toolbar',
      onsubmit: (e) => {
        e.preventDefault();
        updateRevParams({ rq: revSearchInput.value.trim() });
      },
    },
    revSearchInput,
    el('button', { type: 'submit', class: 'cp-btn sm' }, 'Filter'),
    el(
      'select',
      { 'aria-label': 'Filter by star rating', 'data-testid': 'review-stars-filter', onchange: (e) => updateRevParams({ stars: e.target.value }) },
      el('option', { value: '', selected: starsParam === '' }, 'All ratings'),
      ...[5, 4, 3, 2, 1].map((s) => el('option', { value: String(s), selected: starsParam === String(s) }, `${s} star${s === 1 ? '' : 's'}`))
    ),
    el(
      'select',
      { 'aria-label': 'Sort reviews', 'data-testid': 'review-sort-select', onchange: (e) => updateRevParams({ sort: e.target.value }) },
      el('option', { value: 'relevant', selected: sort === 'relevant' }, 'Cornerpost Sort (Most Relevant)'),
      el('option', { value: 'newest', selected: sort === 'newest' }, 'Newest First'),
      el('option', { value: 'highest', selected: sort === 'highest' }, 'Highest Rated'),
      el('option', { value: 'lowest', selected: sort === 'lowest' }, 'Lowest Rated')
    )
  );

  const handleWithdraw = async (rp) => {
    try {
      await writeTool('cornerpost.reviews.report.withdraw', { report_id: rp.report_id }, 'withdraw:' + rp.report_id);
      setBanner('ok', 'Report withdrawn.');
      await renderRoute();
    } catch (err) {
      setBanner('error', err.message);
    }
  };

  const reviewCards = revRes.reviews.length
    ? revRes.reviews.map((r) =>
        renderReviewCard(r, {
          onReport: (rev) => openReportReviewDialog(rev, () => renderRoute()),
          onWithdrawReport: handleWithdraw,
          onEditMine: true,
        })
      )
    : [el('p', { class: 'cp-author-meta' }, 'No recommended reviews matched your filter.')];

  const totalRevPages = Math.max(1, Math.ceil(revRes.total / limit));
  const revPager = el(
    'div',
    { class: 'cp-pager' },
    el('span', {}, `Showing ${revRes.reviews.length ? offset + 1 : 0}–${offset + revRes.reviews.length} of ${revRes.total} recommended reviews`),
    el(
      'div',
      { class: 'cp-banner-actions' },
      el('button', { type: 'button', class: 'cp-btn sm', disabled: page <= 1, onclick: () => { const n = new URLSearchParams(params); n.set('page', String(page - 1)); navigate('/places/' + encodeURIComponent(place.place_id) + '?' + n.toString()); } }, 'Previous'),
      el('span', {}, `Page ${page} of ${totalRevPages}`),
      el('button', { type: 'button', class: 'cp-btn sm', disabled: page >= totalRevPages, onclick: () => { const n = new URLSearchParams(params); n.set('page', String(page + 1)); navigate('/places/' + encodeURIComponent(place.place_id) + '?' + n.toString()); } }, 'Next')
    )
  );

  const notRecBanner = el(
    'div',
    { class: 'cp-not-rec-link' },
    el('span', {}, `${place.not_recommended_count} other review${place.not_recommended_count === 1 ? '' : 's'} that ${place.not_recommended_count === 1 ? 'is' : 'are'} not currently recommended`),
    link(
      '/places/' + encodeURIComponent(place.place_id) + '/not-recommended',
      { class: 'cp-btn sm', 'data-testid': 'not-recommended-link' },
      `View ${place.not_recommended_count} Not Recommended →`
    )
  );

  // Q&A section
  const qaItems = qaRes.questions.length
    ? qaRes.questions.map((q) =>
        el(
          'article',
          { class: 'cp-qa-card', 'data-question-id': q.question_id },
          el('p', { class: 'cp-qa-q' }, 'Q: ' + q.text),
          el(
            'div',
            { class: 'cp-qa-meta' },
            el('span', {}, `Asked by ${q.author.display_name} · ${formatDate(q.asked_at)}`),
            q.is_mine
              ? el(
                  'button',
                  {
                    type: 'button',
                    class: 'cp-btn sm danger',
                    'data-testid': 'delete-question-btn',
                    onclick: async () => {
                      try {
                        await writeTool('cornerpost.questions.delete', { question_id: q.question_id }, 'del-q:' + q.question_id);
                        setBanner('ok', 'Question deleted.');
                        await renderRoute();
                      } catch (err) {
                        setBanner('error', err.message);
                      }
                    },
                  },
                  'Delete question'
                )
              : null
          ),
          ...(q.answers.length
            ? q.answers.map((a) =>
                el(
                  'div',
                  { class: 'cp-qa-ans' },
                  el('div', { class: 'cp-owner-reply-head' }, `${a.author.display_name} · ${formatDate(a.answered_at)}`),
                  el('div', {}, a.text)
                )
              )
            : [el('div', { class: 'cp-author-meta' }, 'No answers yet.')])
        )
      )
    : [el('p', { class: 'cp-author-meta' }, 'No community questions yet.')];

  const qaSection = el(
    'section',
    { class: 'cp-qa-section', 'aria-label': 'Ask the Community' },
    el(
      'div',
      { class: 'cp-section-head' },
      el('h2', {}, `Ask the Community (${qaRes.total})`),
      el('button', { type: 'button', class: 'cp-btn sm', onclick: () => openAskQuestionDialog(place, () => renderRoute()) }, 'Ask a Question')
    ),
    ...qaItems
  );

  // Right Business Info Rail
  const hoursTable = el(
    'table',
    { class: 'cp-hours-table' },
    ...['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) =>
      el('tr', {}, el('td', {}, d), el('td', {}, place.hours[d] || 'Closed'))
    )
  );

  const savedBox = place.saved_in_lists.length
    ? el(
        'div',
        { class: 'cp-info-row' },
        el('div', { class: 'cp-info-label' }, 'Saved in Your Lists'),
        ...place.saved_in_lists.map((s) =>
          el('div', {},
            link('/lists/' + encodeURIComponent(s.list_id), {}, s.name),
            s.note ? el('div', { class: 'cp-author-meta' }, 'Note: ' + s.note) : null
          )
        )
      )
    : null;

  const historyBox = el(
    'div',
    { class: 'cp-info-row' },
    el(
      'details',
      {},
      el('summary', { class: 'cp-info-label' }, `Listing Change History (${place.history.length})`),
      place.history.length
        ? el(
            'ul',
            { class: 'cp-history-list' },
            ...place.history.slice().reverse().map((h) =>
              el('li', {}, el('strong', {}, formatDate(h.changed_at)), el('div', {}, h.summary))
            )
          )
        : el('p', { class: 'cp-author-meta' }, 'No recorded changes.')
    )
  );

  const infoRail = el(
    'aside',
    { class: 'cp-info-rail', 'aria-label': 'Business information' },
    el('div', { class: 'cp-info-row' }, el('div', { class: 'cp-info-label' }, 'About'), el('div', {}, place.description)),
    el('div', { class: 'cp-info-row' }, el('div', { class: 'cp-info-label' }, 'Phone'), el('div', {}, place.phone)),
    place.website
      ? el('div', { class: 'cp-info-row' }, el('div', { class: 'cp-info-label' }, 'Website'), el('div', {}, place.website))
      : null,
    el('div', { class: 'cp-info-row' }, el('div', { class: 'cp-info-label' }, 'Address'), el('div', {}, place.address), el('div', { class: 'cp-author-meta' }, place.area)),
    el('div', { class: 'cp-info-row' }, el('div', { class: 'cp-info-label' }, 'Hours'), hoursTable),
    el('div', { class: 'cp-info-row' }, el('div', { class: 'cp-info-label' }, 'Listing Created'), el('div', {}, formatDate(place.created_at))),
    place.external_ref
      ? el(
          'div',
          { class: 'cp-info-row' },
          el('div', { class: 'cp-info-label' }, 'External Reference'),
          el('div', { class: 'cp-author-meta' }, `${place.external_ref.app_id} / ${place.external_ref.object_type}: ${place.external_ref.object_id}`)
        )
      : null,
    savedBox,
    historyBox
  );

  return el(
    'div',
    {},
    hero,
    actionBar,
    el(
      'div',
      { class: 'cp-detail-layout' },
      el(
        'div',
        {},
        el('h2', { class: 'cp-section-title' }, 'Recommended Reviews'),
        distBox,
        revSearchForm,
        el('div', { class: 'cp-review-list', 'data-testid': 'recommended-reviews-list', 'data-sort': sort }, ...reviewCards),
        revPager,
        notRecBanner,
        qaSection
      ),
      infoRail
    )
  );
}

// 4. NOT-RECOMMENDED REVIEWS (/places/:id/not-recommended)
async function renderNotRecommended(placeId, params) {
  const sort = params.get('sort') || 'relevant';
  const starsParam = params.get('stars') || '';
  const revQ = params.get('rq') || '';
  const page = Math.max(1, Number(params.get('page') || 1));
  const limit = 10;
  const offset = (page - 1) * limit;

  const revArgs = { place_id: placeId, section: 'not_recommended', sort, limit, offset };
  if (starsParam) revArgs.stars = Number(starsParam);
  if (revQ) revArgs.query = revQ;

  const [placeRes, revRes] = await Promise.all([
    callTool('cornerpost.places.get', { place_id: placeId }),
    callTool('cornerpost.reviews.list', revArgs),
  ]);
  const place = placeRes.place;
  document.title = `Not Recommended Reviews — ${place.name} — Cornerpost`;

  const updateParams = (patch) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, String(v));
    }
    navigate('/places/' + encodeURIComponent(placeId) + '/not-recommended' + (next.toString() ? '?' + next.toString() : ''));
  };

  const qInput = el('input', { type: 'search', placeholder: 'Search not-recommended reviews…', value: revQ });
  const toolbar = el(
    'form',
    {
      class: 'cp-reviews-toolbar',
      onsubmit: (e) => {
        e.preventDefault();
        updateParams({ rq: qInput.value.trim() });
      },
    },
    qInput,
    el('button', { type: 'submit', class: 'cp-btn sm' }, 'Filter'),
    el(
      'select',
      { 'aria-label': 'Filter by stars', onchange: (e) => updateParams({ stars: e.target.value }) },
      el('option', { value: '', selected: starsParam === '' }, 'All ratings'),
      ...[5, 4, 3, 2, 1].map((s) => el('option', { value: String(s), selected: starsParam === String(s) }, `${s} star${s === 1 ? '' : 's'}`))
    ),
    el(
      'select',
      { 'aria-label': 'Sort not-recommended reviews', 'data-testid': 'not-rec-sort', onchange: (e) => updateParams({ sort: e.target.value }) },
      el('option', { value: 'relevant', selected: sort === 'relevant' }, 'Cornerpost Sort (Most Relevant)'),
      el('option', { value: 'newest', selected: sort === 'newest' }, 'Newest First'),
      el('option', { value: 'highest', selected: sort === 'highest' }, 'Highest Rated'),
      el('option', { value: 'lowest', selected: sort === 'lowest' }, 'Lowest Rated')
    )
  );

  const cards = revRes.reviews.length
    ? revRes.reviews.map((r) =>
        renderReviewCard(r, {
          onReport: (rev) => openReportReviewDialog(rev, () => renderRoute()),
          onWithdrawReport: async (rp) => {
            await writeTool('cornerpost.reviews.report.withdraw', { report_id: rp.report_id }, 'withdraw:' + rp.report_id);
            setBanner('ok', 'Report withdrawn.');
            await renderRoute();
          },
        })
      )
    : [el('p', { class: 'cp-author-meta' }, 'No not-recommended reviews matched this filter.')];

  return el(
    'div',
    {},
    el('p', {}, link('/places/' + encodeURIComponent(place.place_id), {}, `← Back to ${place.name}`)),
    el('h1', { class: 'cp-section-title' }, `${revRes.total} Other Reviews Not Currently Recommended for ${place.name}`),
    el('div', { class: 'cp-banner warn' },
      el('span', {}, `These reviews do not factor into ${place.name}'s overall ${place.rating_average ?? '—'} star rating or its ${place.review_count} recommended review count.`)
    ),
    el('div', { class: 'cp-action-bar' }),
    toolbar,
    el('div', { class: 'cp-review-list', 'data-testid': 'not-recommended-list' }, ...cards)
  );
}

// 5. REVIEWER PROFILE (/reviewers/:id)
async function renderReviewerProfile(reviewerId) {
  const res = await callTool('cornerpost.reviewers.get', { reviewer_id: reviewerId, limit: 50 });
  const u = res.reviewer;
  document.title = `${u.display_name} — Reviewer Profile — Cornerpost`;

  const card = el(
    'aside',
    { class: 'cp-profile-card' },
    el('div', { class: 'cp-avatar-lg', 'aria-hidden': 'true' }, initials(u.display_name)),
    el('h1', {}, u.display_name),
    el('div', { class: 'cp-author-meta' }, u.area),
    el('p', {}, `Member since ${formatDate(u.joined_at)}`),
    el('div', { class: 'cp-info-row' }, el('strong', {}, String(u.review_count)), ` total visible review${u.review_count === 1 ? '' : 's'}`),
    el('div', { class: 'cp-author-meta' }, `${u.recommended_review_count} recommended · ${u.not_recommended_review_count} not recommended`)
  );

  const revList = u.reviews.length
    ? u.reviews.map((r) => renderReviewCard(r, { showPlaceLink: true, onEditMine: true }))
    : [el('p', { class: 'cp-author-meta' }, 'This reviewer has not posted any visible reviews yet.')];

  return el(
    'div',
    { class: 'cp-profile-layout' },
    card,
    el(
      'section',
      {},
      el('h2', { class: 'cp-section-title' }, `Reviews by ${u.display_name} (${u.total_reviews})`),
      el('div', { class: 'cp-review-list', 'data-testid': 'reviewer-reviews-list' }, ...revList)
    )
  );
}

// 6. WRITE / EDIT REVIEW (/places/:id/review)
async function renderWriteReview(placeId) {
  const placeRes = await callTool('cornerpost.places.get', { place_id: placeId });
  const place = placeRes.place;
  let existing = null;
  if (place.my_review_id) {
    existing = (await callTool('cornerpost.reviews.get', { review_id: place.my_review_id })).review;
  }
  document.title = `${existing ? 'Edit Review' : 'Write a Review'} — ${place.name} — Cornerpost`;

  let rating = existing ? existing.rating : 0;
  const ratingLabel = el('span', { class: 'cp-author-meta' }, rating ? `${rating} out of 5 stars` : 'Select a star rating');
  const starButtons = [1, 2, 3, 4, 5].map((n) =>
    el(
      'button',
      {
        type: 'button',
        class: 'cp-star-pick' + (n <= rating ? ' on' : ''),
        'aria-label': `${n} star${n === 1 ? '' : 's'}`,
        'data-star': String(n),
        onclick: () => {
          rating = n;
          state.formDirty = true;
          ratingLabel.textContent = `${n} out of 5 stars`;
          starButtons.forEach((b, idx) => {
            b.className = 'cp-star-pick' + (idx + 1 <= rating ? ' on' : '');
          });
        },
      },
      '★'
    )
  );

  const textarea = el('textarea', {
    rows: 6,
    required: true,
    placeholder: `Share concrete details about your experience with ${place.name} (timing, written quotes, communication, quality)…`,
    value: existing ? existing.text : '',
    'data-testid': 'review-text-input',
    oninput: () => {
      state.formDirty = true;
      charCounter.textContent = `${textarea.value.length} characters`;
    },
  });
  const charCounter = el('div', { class: 'cp-author-meta' }, `${(existing ? existing.text : '').length} characters`);

  const fileInput = el('input', { type: 'file', accept: 'image/png,image/jpeg', 'data-testid': 'review-photo-file' });
  const captionInput = el('input', { type: 'text', placeholder: 'Optional photo caption…', 'data-testid': 'review-photo-caption' });
  const errBox = el('p', { class: 'cp-banner error', role: 'alert' });
  errBox.hidden = true;

  const submitBtn = el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'review-submit-btn' }, existing ? 'Save Changes' : 'Post Review');

  const form = el(
    'form',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        errBox.hidden = true;
        if (!rating) {
          errBox.textContent = 'Please select a star rating from 1 to 5.';
          errBox.hidden = false;
          return;
        }
        const text = textarea.value.trim();
        if (!text) {
          errBox.textContent = 'Please write your review text.';
          errBox.hidden = false;
          return;
        }
        submitBtn.disabled = true;
        try {
          let photo = undefined;
          if (fileInput.files && fileInput.files.length > 0) {
            const enc = await encodeImageFile(fileInput.files[0]);
            photo = { ...enc, caption: captionInput.value.trim() };
          }
          if (existing) {
            const payload = { review_id: existing.review_id, rating, text };
            if (photo) payload.photo = photo;
            await writeTool('cornerpost.reviews.update', payload, 'rev-upd:' + existing.review_id + ':' + rating + ':' + text.length);
            setBanner('ok', 'Your review has been updated.');
          } else {
            const payload = { place_id: place.place_id, rating, text };
            if (photo) payload.photo = photo;
            await writeTool('cornerpost.reviews.create', payload, 'rev-new:' + place.place_id + ':' + rating + ':' + text.length);
            setBanner('ok', 'Your review has been posted.');
          }
          navigate('/places/' + encodeURIComponent(place.place_id));
        } catch (err) {
          errBox.textContent = err.message;
          errBox.hidden = false;
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    el('div', { class: 'cp-field' }, el('label', {}, 'Overall Rating'), el('div', { class: 'cp-star-picker' }, ...starButtons), ' ', ratingLabel),
    el('div', { class: 'cp-field' }, el('label', {}, 'Your Review'), textarea, charCounter),
    el('div', { class: 'cp-field' }, el('label', {}, 'Attach Photo (optional PNG or JPEG)'), fileInput),
    el('div', { class: 'cp-field' }, el('label', {}, 'Photo Caption (optional)'), captionInput),
    errBox,
    el(
      'div',
      { class: 'cp-action-bar' },
      submitBtn,
      link('/places/' + encodeURIComponent(place.place_id), { class: 'cp-btn' }, 'Cancel'),
      existing
        ? el(
            'button',
            {
              type: 'button',
              class: 'cp-btn danger',
              'data-testid': 'delete-review-btn',
              onclick: async () => {
                try {
                  await writeTool('cornerpost.reviews.delete', { review_id: existing.review_id }, 'rev-del:' + existing.review_id);
                  setBanner('ok', 'Your review was deleted.');
                  navigate('/places/' + encodeURIComponent(place.place_id));
                } catch (err) {
                  errBox.textContent = err.message;
                  errBox.hidden = false;
                }
              },
            },
            'Delete Review'
          )
        : null
    )
  );

  return el(
    'div',
    { class: 'cp-form-card' },
    el('p', {}, link('/places/' + encodeURIComponent(place.place_id), {}, `← Back to ${place.name}`)),
    el('h1', { class: 'cp-section-title' }, `${existing ? 'Edit Your Review of' : 'Write a Review for'} ${place.name}`),
    form
  );
}

// 7. SAVED LISTS (/lists)
async function renderListsIndex() {
  document.title = 'Saved Lists — Cornerpost';
  await refreshListsSummary();

  const nameInput = el('input', { type: 'text', required: true, placeholder: 'e.g. Moving shortlist', 'data-testid': 'new-list-name' });
  const descInput = el('input', { type: 'text', placeholder: 'Optional description…', 'data-testid': 'new-list-desc' });
  const errBox = el('p', { class: 'cp-banner error', role: 'alert' });
  errBox.hidden = true;

  const createForm = el(
    'form',
    {
      class: 'cp-form-card',
      onsubmit: async (e) => {
        e.preventDefault();
        errBox.hidden = true;
        const name = nameInput.value.trim();
        if (!name) return;
        try {
          await writeTool('cornerpost.lists.create', { name, description: descInput.value.trim() }, 'list-create:' + name);
          await refreshListsSummary();
          setBanner('ok', `Created list "${name}".`);
          await renderRoute();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.hidden = false;
        }
      },
    },
    el('h2', {}, 'Create a Saved List'),
    el('div', { class: 'cp-field' }, el('label', {}, 'List Name'), nameInput),
    el('div', { class: 'cp-field' }, el('label', {}, 'Description (optional)'), descInput),
    errBox,
    el('button', { type: 'submit', class: 'cp-btn primary', 'data-testid': 'create-list-btn' }, 'Create List')
  );

  const listCards = state.listsSummary.length
    ? state.listsSummary.map((l) =>
        el(
          'article',
          { class: 'cp-list-card', 'data-list-id': l.list_id },
          link('/lists/' + encodeURIComponent(l.list_id), { class: 'cp-result-name' }, l.name),
          l.description ? el('p', { class: 'cp-result-desc' }, l.description) : null,
          el('div', { class: 'cp-author-meta' }, `${l.item_count} saved business${l.item_count === 1 ? '' : 'es'} · Updated ${formatDate(l.updated_at)}`),
          el(
            'div',
            { class: 'cp-banner-actions' },
            link('/lists/' + encodeURIComponent(l.list_id), { class: 'cp-btn sm primary' }, 'Open List'),
            el(
              'button',
              {
                type: 'button',
                class: 'cp-btn sm danger',
                'data-testid': 'delete-list-btn',
                onclick: async () => {
                  try {
                    await writeTool('cornerpost.lists.delete', { list_id: l.list_id }, 'list-del:' + l.list_id);
                    await refreshListsSummary();
                    setBanner('ok', `Deleted list "${l.name}".`);
                    await renderRoute();
                  } catch (err) {
                    setBanner('error', err.message);
                  }
                },
              },
              'Delete'
            )
          )
        )
      )
    : [el('p', { class: 'cp-author-meta' }, 'No saved lists yet.')];

  return el(
    'div',
    {},
    el('h1', { class: 'cp-section-title' }, 'Your Saved Lists & Private Notes'),
    el('div', { class: 'cp-list-grid', 'data-testid': 'saved-lists-grid' }, ...listCards),
    el('div', { class: 'cp-action-bar' }),
    createForm
  );
}

// 8. LIST DETAIL (/lists/:id)
async function renderListDetail(listId) {
  const [listRes, allPlacesRes] = await Promise.all([
    callTool('cornerpost.lists.get', { list_id: listId }),
    callTool('cornerpost.places.search', { limit: 50, sort: 'name' }),
  ]);
  const list = listRes.list;
  document.title = `${list.name} — Saved Lists — Cornerpost`;

  const renameInput = el('input', { type: 'text', value: list.name, 'aria-label': 'List name', 'data-testid': 'rename-list-input' });
  const descInput = el('input', { type: 'text', value: list.description, 'aria-label': 'List description', 'data-testid': 'edit-list-desc-input' });
  const renameForm = el(
    'form',
    {
      class: 'cp-reviews-toolbar',
      onsubmit: async (e) => {
        e.preventDefault();
        try {
          await writeTool(
            'cornerpost.lists.update',
            { list_id: list.list_id, name: renameInput.value.trim(), description: descInput.value.trim() },
            'list-upd:' + list.list_id + ':' + renameInput.value.trim()
          );
          await refreshListsSummary();
          setBanner('ok', 'List details updated.');
          await renderRoute();
        } catch (err) {
          setBanner('error', err.message);
        }
      },
    },
    renameInput,
    descInput,
    el('button', { type: 'submit', class: 'cp-btn sm primary', 'data-testid': 'save-list-meta-btn' }, 'Save Name')
  );

  // Quick-add listing picker
  const savedIds = new Set(list.items.map((x) => x.place_id));
  const addable = allPlacesRes.places.filter((p) => !savedIds.has(p.place_id));
  const addSel = el('select', { 'aria-label': 'Choose a business to add', 'data-testid': 'add-place-select' }, ...addable.map((p) => el('option', { value: p.place_id }, `${p.name} (${p.area})`)));
  const addNote = el('input', { type: 'text', placeholder: 'Optional private note…', 'data-testid': 'add-place-note' });
  const addForm = addable.length
    ? el(
        'form',
        {
          class: 'cp-reviews-toolbar',
          onsubmit: async (e) => {
            e.preventDefault();
            try {
              await writeTool(
                'cornerpost.lists.item.add',
                { list_id: list.list_id, place_id: addSel.value, note: addNote.value.trim() },
                'add:' + list.list_id + ':' + addSel.value
              );
              await refreshListsSummary();
              setBanner('ok', 'Added business to list.');
              await renderRoute();
            } catch (err) {
              setBanner('error', err.message);
            }
          },
        },
        addSel,
        addNote,
        el('button', { type: 'submit', class: 'cp-btn sm primary', 'data-testid': 'add-place-btn' }, 'Add to List')
      )
    : null;

  const items = list.items.length
    ? list.items.map((it) => {
        const p = it.place;
        const noteArea = el('textarea', {
          rows: 2,
          value: it.note,
          placeholder: 'Write a private note about this business…',
          'data-testid': 'item-note-input-' + p.place_id,
          oninput: () => { state.formDirty = true; },
        });
        return el(
          'article',
          { class: 'cp-saved-item', 'data-saved-place-id': p.place_id },
          el(
            'div',
            { class: 'cp-result-top' },
            el('div', {},
              link('/places/' + encodeURIComponent(p.place_id), { class: 'cp-result-name' }, p.name),
              el('div', {}, starWidget(p.rating_average, { showNum: true, countText: `(${p.review_count} reviews · ${p.not_recommended_count} not recommended)` })),
              el('div', { class: 'cp-author-meta' }, `${p.price_tier} · ${p.area} · ${p.phone} · Saved ${formatDate(it.added_at)}`)
            ),
            el(
              'button',
              {
                type: 'button',
                class: 'cp-btn sm danger',
                'data-testid': 'remove-item-btn-' + p.place_id,
                onclick: async () => {
                  try {
                    await writeTool('cornerpost.lists.item.remove', { list_id: list.list_id, place_id: p.place_id }, 'rem:' + list.list_id + ':' + p.place_id);
                    await refreshListsSummary();
                    setBanner('ok', `Removed ${p.name} from list.`);
                    await renderRoute();
                  } catch (err) {
                    setBanner('error', err.message);
                  }
                },
              },
              'Remove'
            )
          ),
          el(
            'form',
            {
              class: 'cp-note-box',
              onsubmit: async (e) => {
                e.preventDefault();
                try {
                  await writeTool(
                    'cornerpost.lists.item.note',
                    { list_id: list.list_id, place_id: p.place_id, note: noteArea.value.trim() },
                    'note:' + list.list_id + ':' + p.place_id + ':' + noteArea.value.trim()
                  );
                  state.formDirty = false;
                  setBanner('ok', `Saved private note for ${p.name}.`);
                  await renderRoute();
                } catch (err) {
                  setBanner('error', err.message);
                }
              },
            },
            el('div', { class: 'cp-field' }, el('label', {}, 'Private Note'), noteArea),
            el('button', { type: 'submit', class: 'cp-btn sm', 'data-testid': 'save-note-btn-' + p.place_id }, 'Save Private Note')
          )
        );
      })
    : [el('p', { class: 'cp-author-meta' }, 'This list has no saved businesses yet.')];

  return el(
    'div',
    {},
    el('p', {}, link('/lists', {}, '← Back to all saved lists')),
    el('h1', { class: 'cp-section-title' }, list.name),
    renameForm,
    addForm,
    el('div', { 'data-testid': 'list-items' }, ...items)
  );
}

// ==================== ROUTER & LIVE SYNC ====================
async function renderRoute({ silent = false } = {}) {
  const seq = ++state.renderSeq;
  const root = document.getElementById('app');
  const pathname = window.location.pathname || '/';
  const params = new URLSearchParams(window.location.search);

  try {
    await refreshListsSummary();
    let content;
    let m;
    if (pathname === '/' || pathname === '/index.html') {
      content = await renderHome();
    } else if (pathname === '/search') {
      content = await renderSearch(params);
    } else if ((m = pathname.match(/^\/places\/([^/]+)\/not-recommended$/))) {
      content = await renderNotRecommended(decodeURIComponent(m[1]), params);
    } else if ((m = pathname.match(/^\/places\/([^/]+)\/review$/))) {
      content = await renderWriteReview(decodeURIComponent(m[1]));
    } else if ((m = pathname.match(/^\/places\/([^/]+)$/))) {
      content = await renderPlaceDetail(decodeURIComponent(m[1]), params);
    } else if ((m = pathname.match(/^\/reviewers\/([^/]+)$/))) {
      content = await renderReviewerProfile(decodeURIComponent(m[1]));
    } else if (pathname === '/lists') {
      content = await renderListsIndex();
    } else if ((m = pathname.match(/^\/lists\/([^/]+)$/))) {
      content = await renderListDetail(decodeURIComponent(m[1]));
    } else {
      document.title = 'Page not found — Cornerpost';
      content = el('div', { class: 'cp-boot' }, el('h1', {}, 'Page not found'), el('p', {}, 'The requested Cornerpost route does not exist.'), link('/', { class: 'cp-btn primary' }, 'Return Home'));
    }

    if (seq !== state.renderSeq) return;
    clearBlobs();

    const header = renderHeader(pathname, params.get('q') || '', params.get('area') || '');
    bannerSlot = el('div', { class: 'cp-banner-wrap' });
    renderBannerOnly();
    const main = el('main', { class: 'cp-main', id: 'main-content' }, content);
    const footer = renderFooter();
    root.replaceChildren(header, bannerSlot, main, footer);
    const h1 = main.querySelector('h1');
    if (h1 && h1.textContent.trim()) {
      document.title = h1.textContent.trim() + ' — Cornerpost';
    }
  } catch (err) {
    if (silent) return;
    document.title = 'Unable to load — Cornerpost';
    const header = renderHeader(pathname);
    bannerSlot = el('div', { class: 'cp-banner-wrap' });
    root.replaceChildren(
      header,
      bannerSlot,
      el('main', { class: 'cp-main' }, el('h1', { class: 'cp-section-title' }, 'Unable to load'), el('div', { class: 'cp-banner error', role: 'alert' }, el('span', {}, err.message || 'Unable to load Cornerpost.')))
    );
  }
}

async function boot() {
  try {
    await initSession();
    await loadCreditsOnce();
    await renderRoute();
    window.addEventListener('popstate', () => renderRoute());
    window.addEventListener('focus', () => {
      if (!state.activeDialogOpen && !state.formDirty) renderRoute({ silent: true });
    });
    setInterval(async () => {
      if (state.activeDialogOpen || state.formDirty || document.hidden) return;
      try {
        const before = state.version ? `${state.version.epoch}:${state.version.revision}` : '';
        const res = await callTool('cornerpost.lists.list', {});
        const after = res.version ? `${res.version.epoch}:${res.version.revision}` : '';
        if (after && before && after !== before) {
          await renderRoute({ silent: true });
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 5000);
  } catch (err) {
    document.getElementById('app').replaceChildren(
      el('div', { class: 'cp-boot' }, el('h2', {}, 'Cornerpost Access Required'), el('p', {}, err.message || 'Open the access link printed by the Host.'))
    );
  }
}

boot();
