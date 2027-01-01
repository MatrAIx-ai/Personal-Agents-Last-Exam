'use strict';

// CuratorFolio independent art museum companion Web GUI (pale.web v1).
// Invokes ONLY Agent MCP bridge (/api/call with CSRF); zero Infra controls.
// All 60 CC0 artwork detail images and 19 subject-matched exhibition images
// are served as local static GUI files honoring strict same-origin CSP.

const root = document.getElementById('app');
let csrfToken = '';
let reqSeq = 1;
const nextReq = (tag) => `web-cf-${String(tag).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}-${reqSeq++}`;

const VALID_TABS = new Set(['overview', 'collection', 'exhibitions', 'tickets', 'membership', 'workspace']);

const ARRIVAL_WINDOWS = [
  '10:00-11:00',
  '11:00-12:00',
  '12:00-13:00',
  '13:00-14:00',
  '14:00-15:00',
  '15:00-16:00',
  '16:00-17:00',
];

const STUDY_TIME_SLOTS = [
  '10:00-11:30',
  '11:30-13:00',
  '14:00-15:30',
  '15:30-17:00',
];

const TICKET_CATEGORIES = [
  { id: 'adult', label: 'Adult ($30.00)', cents: 3000 },
  { id: 'senior_65_plus', label: 'Senior 65+ ($22.00)', cents: 2200 },
  { id: 'disability', label: 'Disability ($22.00)', cents: 2200 },
  { id: 'student_out_of_state', label: 'Out-of-State Student ($17.00)', cents: 1700 },
  { id: 'student_ny_nj_ct', label: 'NY / NJ / CT Student PWYW', cents: null },
  { id: 'ny_resident_pwyw', label: 'NY State Resident PWYW', cents: null },
  { id: 'care_partner', label: 'Care Partner ($0.00)', cents: 0 },
  { id: 'child_12_and_under', label: 'Child 12 & Under ($0.00)', cents: 0 },
  { id: 'member', label: 'Active Member ($0.00)', cents: 0 },
];

const TIER_ORDER = ['global', 'individual', 'dual', 'family', 'enthusiast'];
const TIER_META = {
  global: { title: 'Global', desc: 'Unlimited admission + 1 guest (residing >200 miles from NYC).' },
  individual: { title: 'Individual', desc: 'Unlimited admission for 1 member + 1 guest and Member Previews.' },
  dual: { title: 'Dual', desc: 'Unlimited admission for 2 members + 2 guests and Member Previews.' },
  family: { title: 'Family', desc: 'Admission for 2 adults, children under 18, + 2 guests.' },
  enthusiast: { title: 'Enthusiast', desc: 'Priority Member Previews, Study Room concierge, + 4 guests.' },
};

const state = {
  tab: 'overview',
  version: null,
  virtualToday: '2026-11-08',
  statusText: 'Ready',
  statusKind: '',
  localFeedback: {},
  inFlight: {},
  pendingWrites: {},
  allArtworks: [],
  allDepartments: [],
  artworks: [],
  selectedArtwork: null,
  galleries: [],
  siteStatus: null,
  exhibitions: [],
  previewGuests: {},
  membership: null,
  tierSchedule: null,
  accountDistanceMiles: 2.4,
  accountBillingState: 'NY',
  membershipHistory: [],
  tickets: [],
  ticketPage: 0,
  ticketPageSize: 12,
  ticketShowAll: false,
  previews: [],
  itineraries: [],
  itineraryForm: { name: '', venue: 'fifth_avenue', objectIds: [436535, 437879], notes: '' },
  editingItinerary: {},
  studies: [],
  studyForm: {
    visitDate: '2026-11-24',
    timeSlot: '14:00-15:30',
    objectIds: [335537, 336228],
    purpose: 'Compare ink stroke technique on Van Gogh 335537 and Durer 336228.',
  },
  filters: {
    query: '',
    department: '',
    view_status: '',
  },
  ticketForm: {
    venue: 'fifth_avenue',
    visitDate: '2026-11-14',
    windowSlot: '10:00-11:00',
    category: 'adult',
    qty: '1',
    pwywDollars: '15',
    studentState: 'NY',
  },
  totalArtworks: 60,
  confirmModal: null,
};

function isValidCalendarYmd(ymd) {
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [y, m, d] = ymd.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function fmtDateHuman(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return String(ymd || '');
  const [y, m, d] = String(ymd).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function humanCategory(cat) {
  const map = {
    adult: 'Adult',
    senior_65_plus: 'Senior 65+',
    disability: 'Disability',
    student_out_of_state: 'Out-of-State Student',
    student_ny_nj_ct: 'NY/NJ/CT Student PWYW',
    ny_resident_pwyw: 'NY Resident PWYW',
    care_partner: 'Care Partner',
    child_12_and_under: 'Child (12 & Under)',
    child_under_12: 'Child (12 & Under)',
    member: 'Active Member',
  };
  return map[cat] || String(cat || '').replace(/_/g, ' ');
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'value') node.value = String(v);
    else if (k === 'checked') node.checked = Boolean(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const ch of children.flat(Infinity)) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.appendChild(typeof ch === 'string' || typeof ch === 'number' ? document.createTextNode(String(ch)) : ch);
  }
  return node;
}

function fmtMoney(cents) {
  return `$${((Number(cents) || 0) / 100).toFixed(2)}`;
}

function setStatus(msg, kind = '', scope = null) {
  state.statusText = msg;
  state.statusKind = kind;
  if (scope) {
    state.localFeedback[scope] = { text: msg, kind };
  }
  render();
}

function renderInlineFeedback(scope) {
  const fb = state.localFeedback[scope];
  if (!fb || !fb.text) return null;
  return el('div', {
    class: `cf-inline-msg ${fb.kind || ''}`,
    role: 'status',
    'data-feedback-scope': scope,
  }, fb.text);
}

function readTabFromHash() {
  const h = String(location.hash || '').replace(/^#\/?/, '').split(/[?&]/)[0];
  return VALID_TABS.has(h) ? h : null;
}

function navigateTab(tabId, pushHash = true) {
  if (!VALID_TABS.has(tabId)) return;
  state.tab = tabId;
  state.statusText = 'Ready';
  state.statusKind = '';
  if (pushHash && location.hash !== `#/${tabId}`) {
    history.pushState({ tab: tabId }, '', `#/${tabId}`);
  }
  window.scrollTo(0, 0);
  render();
}

window.addEventListener('hashchange', () => {
  const t = readTabFromHash();
  if (t && t !== state.tab) {
    state.tab = t;
    render();
  }
});

async function initSession() {
  const hash = location.hash || '';
  const m = hash.match(/access=([^&]+)/);
  if (m) {
    const r = await fetch('/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: decodeURIComponent(m[1]) }),
    });
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || 'Session auth failed');
    csrfToken = out.csrf;
    history.replaceState(null, '', location.pathname + location.search + '#/overview');
  } else {
    const r = await fetch('/session');
    const out = await r.json();
    if (!r.ok) throw new Error(out.error || 'Session unavailable');
    csrfToken = out.csrf;
    const initialTab = readTabFromHash();
    if (initialTab) state.tab = initialTab;
  }
}

async function apiCall(name, args = {}) {
  const resp = await fetch('/api/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrfToken },
    body: JSON.stringify({ name, arguments: args }),
  });
  const body = await resp.json();
  if (!resp.ok || body.error) {
    const err = new Error(body.error || body.message || `HTTP ${resp.status}`);
    err.serverReplied = true;
    throw err;
  }
  const res = body.result || body;
  if (res && res.version) state.version = res.version;
  if (res && res.applied === false && res.status && res.status !== 'ok' && res.status !== 'committed') {
    const err = new Error(`${res.status}: ${res.message || 'Operation rejected'}`);
    err.serverReplied = true;
    err.statusCode = res.status;
    throw err;
  }
  return res;
}

// Idempotent write wrapper: preserves exact { request_id, expected_version } across
// network failures (e.g. lost HTTP response after commit) so retries never double-book
// or fail with stale_version.
async function writeCall(name, args, tag) {
  if (!state.version) await refreshAll();
  const opKey = `${name}::${JSON.stringify(args)}`;
  let pending = state.pendingWrites[opKey];
  if (!pending) {
    pending = {
      request_id: nextReq(tag || name),
      expected_version: state.version,
    };
    state.pendingWrites[opKey] = pending;
  }
  try {
    const res = await apiCall(name, {
      expected_version: pending.expected_version,
      request_id: pending.request_id,
      ...args,
    });
    delete state.pendingWrites[opKey];
    return res;
  } catch (err) {
    // Only clear pending request_id when the server definitively replied (not a dropped connection)
    if (err && err.serverReplied) {
      delete state.pendingWrites[opKey];
    }
    throw err;
  }
}

function openConfirmGuard(title, message, onConfirm, scope = null) {
  const armedAt = Date.now() + 450;
  state.confirmModal = { title, message, armedAt, ready: false, onConfirm, scope };
  render();
  setTimeout(() => {
    if (state.confirmModal && state.confirmModal.armedAt === armedAt) {
      state.confirmModal.ready = true;
      render();
    }
  }, 470);
}

function isStudyEligibleArt(a) {
  return Boolean(a && a.department === 'Drawings and Prints' && a.effective_view_status === 'off_view');
}

function artworkLabel(oid) {
  const art = state.allArtworks.find((a) => a.object_id === Number(oid));
  return art ? `${art.object_id}: ${art.title} (${art.artist || art.department})` : `Object ${oid}`;
}

async function loadArtworks() {
  const args = { limit: 100 };
  if (state.filters.query.trim()) args.query = state.filters.query.trim();
  if (state.filters.department) args.department = state.filters.department;
  if (state.filters.view_status) args.view_status = state.filters.view_status;
  const res = await apiCall('curatorfolio.artwork.search', args);
  state.artworks = res.items || [];
  if (!state.filters.query.trim() && !state.filters.department && !state.filters.view_status) {
    state.allArtworks = [...state.artworks];
    state.totalArtworks = state.artworks.length;
    state.allDepartments = [...new Set(state.artworks.map((a) => a.department))].sort();
  }
  if (!state.selectedArtwork && state.artworks.length > 0) {
    state.selectedArtwork = state.artworks.find((a) => a.object_id === 436535) || state.artworks[0];
  } else if (state.selectedArtwork) {
    const fresh = state.allArtworks.find((a) => a.object_id === state.selectedArtwork.object_id);
    if (fresh) state.selectedArtwork = fresh;
  }
}

async function refreshAll() {
  const [gal, exh, mem, tkt, prv, itn, sty, allArt] = await Promise.all([
    apiCall('curatorfolio.gallery.status', {}),
    apiCall('curatorfolio.exhibition.list', {}),
    apiCall('curatorfolio.membership.get', {}),
    apiCall('curatorfolio.ticket.list', {}),
    apiCall('curatorfolio.preview.list', {}),
    apiCall('curatorfolio.itinerary.list', {}),
    apiCall('curatorfolio.study.list', {}),
    apiCall('curatorfolio.artwork.search', { limit: 100 }),
  ]);
  state.galleries = gal.items || [];
  state.siteStatus = gal.site_status || null;
  state.exhibitions = exh.items || [];
  state.membership = mem.current_membership || null;
  state.tierSchedule = mem.tier_schedule || {
    global: { fee_cents: 9000, guest_allowance: 1, rank: 1, min_distance_miles: 200 },
    individual: { fee_cents: 12000, guest_allowance: 1, rank: 2, min_distance_miles: 0 },
    dual: { fee_cents: 22000, guest_allowance: 2, rank: 3, min_distance_miles: 0 },
    family: { fee_cents: 23000, guest_allowance: 2, rank: 4, min_distance_miles: 0 },
    enthusiast: { fee_cents: 60000, guest_allowance: 4, rank: 5, min_distance_miles: 0 },
  };
  if (mem.account_distance_miles !== undefined) state.accountDistanceMiles = mem.account_distance_miles;
  if (mem.account_billing_state) state.accountBillingState = mem.account_billing_state;
  state.membershipHistory = mem.history || [];
  state.tickets = tkt.items || [];
  state.previews = prv.items || [];
  state.itineraries = itn.items || [];
  state.studies = sty.items || [];
  state.allArtworks = allArt.items || [];
  state.totalArtworks = state.allArtworks.length;
  state.allDepartments = [...new Set(state.allArtworks.map((a) => a.department))].sort();
  if (mem.virtual_today) state.virtualToday = mem.virtual_today;
  await loadArtworks();
  render();
}

function renderOverviewTab() {
  const closedGals = state.galleries.filter((g) => g.status === 'closed');
  return el('div', {},
    el('section', { class: 'cf-card' },
      el('h3', {}, 'Museum Hours, Admission & Closure Policy'),
      el('div', { class: 'cf-hours-grid', id: 'cf-opening-hours' },
        el('div', { class: 'cf-hours-card' },
          el('h4', {}, 'The Met Fifth Avenue'),
          el('ul', { class: 'cf-hours-list' },
            el('li', {}, 'Sunday, Monday, Tuesday, Thursday: 10:00 AM – 5:00 PM'),
            el('li', {}, 'Friday & Saturday: 10:00 AM – 9:00 PM'),
            el('li', {}, 'Wednesday: Closed'),
            el('li', {}, 'Holidays: Closed Thanksgiving, Dec 25, Jan 1, and First Monday in May')
          )
        ),
        el('div', { class: 'cf-hours-card' },
          el('h4', {}, 'The Met Cloisters'),
          el('ul', { class: 'cf-hours-list' },
            el('li', {}, 'Thursday – Tuesday (March – October): 10:00 AM – 5:00 PM'),
            el('li', {}, 'Thursday – Tuesday (November – February): 10:00 AM – 4:30 PM'),
            el('li', {}, 'Wednesday: Closed'),
            el('li', {}, 'Holidays: Closed Thanksgiving, Dec 25, and Jan 1 (open First Monday in May)')
          )
        ),
        el('div', { class: 'cf-hours-card' },
          el('h4', {}, 'Drawings & Prints Study Room'),
          el('ul', { class: 'cf-hours-list' },
            el('li', {}, 'Monday, Tuesday, Thursday, Friday: 10:00 AM – 5:00 PM (by appointment)'),
            el('li', {}, 'Advance notice: Minimum 14 calendar days, up to 5 works on paper'),
            el('li', {}, 'Closed: Wednesdays, weekends, museum holidays, and the month of August')
          )
        )
      ),
      el('div', { class: 'cf-meta' },
        el('span', { class: 'cf-badge ok' }, 'Fifth Avenue & The Cloisters: Same-Day Admission Included')
      ),
      el('p', {},
        'General admission: Adult $30, Senior (65+) $22, Disability $22 (Care Partner free), Out-of-State Student $17, Children 12 and under free, Active Members free. NY State residents and NY students may pay what they wish online with a NY billing ZIP. New Jersey and Connecticut students are eligible for Pay-What-You-Wish in person only.'
      ),
      el('div', { class: 'cf-note-box' },
        'Ticketing Policy: Confirmed admission tickets are non-refundable, non-transferable, and non-exchangeable.'
      ),
      closedGals.length > 0
        ? el('div', { class: 'cf-note-box', id: 'cf-closed-galleries-banner' },
            `Active Gallery Closures: ${closedGals.map((g) => `Gallery ${g.gallery_number} (${g.reason || 'Closed'}, reopens ${g.reopen_date || 'TBD'})`).join(' | ')}`
          )
        : el('div', { class: 'cf-meta' }, `All ${state.galleries.length} tracked galleries are currently open.`)
    ),
    el('section', { class: 'cf-card' },
      el('h3', {}, 'Featured CC0 Collection Highlights'),
      el('div', { class: 'cf-grid' },
        ...state.allArtworks.filter((a) => [436535, 435809, 437879, 11417, 335537, 336228].includes(a.object_id)).map((a) =>
          el('article', { class: 'cf-art-card' },
            el('img', { class: 'cf-art-thumb', src: a.image_path, alt: `${a.title} by ${a.artist} (CC0)` }),
            el('div', { class: 'cf-art-body' },
              el('h4', { class: 'cf-art-title' }, a.title),
              el('div', { class: 'cf-meta' }, el('span', {}, a.artist), el('span', {}, a.gallery_number ? `Gallery ${a.gallery_number}` : 'Off View')),
              el('span', { class: `cf-badge ${a.effective_view_status === 'on_view' ? 'ok' : 'warn'}` }, a.effective_view_status.replace('_', ' '))
            )
          )
        )
      )
    )
  );
}

async function runArtworkFilter() {
  try {
    await loadArtworks();
    if (state.tab === 'collection') {
      setStatus(`Showing ${state.artworks.length} CC0 artworks.`, 'ok', 'collection');
    }
  } catch (err) {
    if (state.tab === 'collection') {
      setStatus(err.message, 'err', 'collection');
    }
  }
}

function renderCollectionTab() {
  const depts = state.allDepartments.length > 0
    ? state.allDepartments
    : [...new Set(state.artworks.map((a) => a.department))].sort();

  const onEnter = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runArtworkFilter();
    }
  };

  const filterCard = el('section', { class: 'cf-card' },
    el('h3', {}, `CC0 Open Access Collection Browser (${state.totalArtworks} Artworks)`),
    el('div', { class: 'cf-row' },
      el('div', { class: 'cf-field' },
        el('label', { for: 'cf-art-q' }, 'Search Title, Artist, Gallery, or Object ID'),
        el('input', {
          id: 'cf-art-q', class: 'cf-input', value: state.filters.query, placeholder: 'e.g. van gogh wheat, Durer, Gallery 822',
          onInput: (e) => { state.filters.query = e.target.value; },
          onKeydown: onEnter,
        })
      ),
      el('div', { class: 'cf-field' },
        el('label', { for: 'cf-art-dept' }, 'Department'),
        el('select', {
          id: 'cf-art-dept', class: 'cf-select',
          onChange: (e) => { state.filters.department = e.target.value; },
        },
          el('option', { value: '', selected: state.filters.department === '' }, 'All departments'),
          ...depts.map((d) => el('option', { value: d, selected: state.filters.department === d }, d))
        )
      ),
      el('div', { class: 'cf-field cf-field-med' },
        el('label', { for: 'cf-art-status' }, 'View Status'),
        el('select', {
          id: 'cf-art-status', class: 'cf-select',
          onChange: (e) => { state.filters.view_status = e.target.value; },
        },
          el('option', { value: '', selected: state.filters.view_status === '' }, 'Any status'),
          el('option', { value: 'on_view', selected: state.filters.view_status === 'on_view' }, 'On View'),
          el('option', { value: 'off_view', selected: state.filters.view_status === 'off_view' }, 'Off View'),
          el('option', { value: 'on_loan', selected: state.filters.view_status === 'on_loan' }, 'On Loan')
        )
      ),
      el('button', {
        id: 'cf-art-search-btn', class: 'cf-btn',
        onClick: runArtworkFilter,
      }, 'Filter'),
      el('button', {
        id: 'cf-art-reset-btn', class: 'cf-btn secondary',
        onClick: async () => {
          state.filters.query = '';
          state.filters.department = '';
          state.filters.view_status = '';
          delete state.localFeedback.collection;
          await loadArtworks();
          render();
        },
      }, 'Reset')
    ),
    renderInlineFeedback('collection')
  );

  const gridPane = el('div', { class: 'cf-card' },
    el('h3', {}, `Artworks (${state.artworks.length})`),
    el('div', { class: 'cf-grid', id: 'cf-artwork-grid' },
      ...state.artworks.map((a) => el('article', { class: 'cf-art-card', 'data-object': a.object_id },
        el('img', { class: 'cf-art-thumb', src: a.image_path, alt: `${a.title} by ${a.artist} (CC0)` }),
        el('div', { class: 'cf-art-body' },
          el('h4', { class: 'cf-art-title' }, `${a.object_id}: ${a.title}`),
          el('div', { class: 'cf-meta' }, el('span', {}, a.artist), el('span', {}, a.department)),
          el('div', { class: 'cf-meta' },
            el('span', { class: `cf-badge ${a.effective_view_status === 'on_view' ? 'ok' : a.effective_view_status === 'on_loan' ? 'err' : 'warn'}` }, a.effective_view_status.replace('_', ' ')),
            a.gallery_number ? el('span', {}, `Gal. ${a.gallery_number}`) : null
          ),
          el('div', { class: 'cf-actions' },
            el('button', {
              class: 'cf-btn secondary',
              'data-inspect-object': a.object_id,
              onClick: () => {
                state.selectedArtwork = a;
                render();
                const box = document.getElementById('cf-artwork-detail');
                if (box) box.scrollIntoView({ behavior: 'instant', block: 'start' });
              },
            }, 'Inspect Detail')
          )
        )
      ))
    )
  );

  const sel = state.selectedArtwork;
  let availabilityNote = '';
  if (sel) {
    if (sel.gallery_closure_reason) {
      availabilityNote = `Gallery ${sel.gallery_number} CLOSED: ${sel.gallery_closure_reason}`;
    } else if (sel.effective_view_status === 'on_view') {
      availabilityNote = `On view in Gallery ${sel.gallery_number} (${sel.venue === 'cloisters' ? 'The Cloisters' : 'Fifth Avenue'}). Not eligible for Drawings & Prints Study Room while on gallery display.`;
    } else if (sel.effective_view_status === 'on_loan') {
      availabilityNote = 'Currently on external museum loan and unavailable for gallery or Study Room viewing.';
    } else if (isStudyEligibleArt(sel)) {
      availabilityNote = 'Currently off view in Drawings & Prints storage. Eligible for Drawings & Prints Study Room viewing by appointment (>= 14 days advance notice).';
    } else {
      availabilityNote = `Currently off view in ${sel.department} storage. Only off-view Drawings & Prints works on paper are eligible for the Drawings & Prints Study Room.`;
    }
  }

  const detailPane = sel
    ? el('aside', { class: 'cf-card cf-detail-box', id: 'cf-artwork-detail' },
        el('h3', {}, `Object ${sel.object_id}`),
        el('img', { class: 'cf-detail-img', src: sel.image_path, alt: `${sel.title} detail image (CC0)` }),
        el('h4', { class: 'cf-art-title' }, sel.title),
        el('div', { class: 'cf-meta' },
          el('span', {}, `Artist: ${sel.artist}`),
          el('span', {}, `Date: ${sel.object_date}`),
          el('span', {}, `Department: ${sel.department}`),
          el('span', {}, `Accession: ${sel.accession_number || 'N/A'}`)
        ),
        sel.medium ? el('p', { class: 'cf-meta' }, `Medium: ${sel.medium}`) : null,
        el('div', { class: 'cf-note-box', id: 'cf-artwork-eligibility-note' }, availabilityNote)
      )
    : el('aside', { class: 'cf-card cf-detail-box', id: 'cf-artwork-detail' }, el('p', {}, 'Select an artwork to inspect high-resolution detail.'));

  return el('div', {}, filterCard, el('div', { class: 'cf-two-col' }, gridPane, detailPane));
}

function renderExhibitionsTab() {
  const maxGuests = state.membership && state.membership.derived_status === 'active'
    ? Number(state.membership.guest_allowance || 0)
    : 4;

  return el('div', {},
    el('section', { class: 'cf-card' },
      el('h3', {}, `2024 to 2027 Exhibitions & Member Previews (${state.exhibitions.length})`),
      renderInlineFeedback('exhibitions'),
      el('div', { class: 'cf-list', id: 'cf-exhibition-list' },
        ...state.exhibitions.map((e) => {
          if (state.previewGuests[e.exhibition_id] === undefined) {
            state.previewGuests[e.exhibition_id] = Math.min(1, maxGuests);
          }
          const guestCount = state.previewGuests[e.exhibition_id];
          return el('article', { class: 'cf-exh-card', 'data-exh': e.exhibition_id },
            el('div', {},
              el('img', {
                class: 'cf-exh-thumb',
                src: e.image_path || `/assets/exhibitions/${e.exhibition_id}.jpg`,
                alt: `${e.title} exhibition photograph`,
              }),
              e.image_credit ? el('div', { class: 'cf-cap' }, e.image_credit) : null
            ),
            el('div', { class: 'cf-exh-body' },
              el('div', { class: 'cf-item-head' },
                el('h4', { class: 'cf-art-title' }, e.title),
                el('span', { class: `cf-badge ${e.derived_status === 'current' ? 'ok' : e.derived_status === 'upcoming' ? 'warn' : 'muted'}` }, `${e.derived_status} · ${e.venue === 'cloisters' ? 'The Cloisters' : 'Fifth Avenue'}`)
              ),
              el('div', { class: 'cf-meta' },
                el('span', {}, `${fmtDateHuman(e.start_date)} – ${fmtDateHuman(e.end_date)}`),
                e.source_url ? el('a', {
                  class: 'cf-link',
                  href: e.source_url,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                }, 'Exhibition page on MetMuseum.org ↗') : null
              ),
              el('p', { class: 'cf-meta' }, e.description),
              renderInlineFeedback(`exh-${e.exhibition_id}`),
              (e.member_preview_slots || []).length > 0
                ? el('div', { class: 'cf-preview-controls' },
                    el('select', {
                      class: 'cf-select cf-preview-guest',
                      'data-preview-guests': e.exhibition_id,
                      'aria-label': `Guests for ${e.title}`,
                      onChange: (ev) => { state.previewGuests[e.exhibition_id] = Number(ev.target.value); },
                    },
                      ...[0, 1, 2, 3, 4].map((g) => el('option', { value: g, selected: guestCount === g }, g === 0 ? '0 guests (member only)' : `${g} guest${g > 1 ? 's' : ''}`))
                    ),
                    ...e.member_preview_slots.map((sl) => el('button', {
                      class: 'cf-btn secondary',
                      disabled: Boolean(state.inFlight[`prv-${sl.slot_id}`]),
                      'data-reserve-slot': sl.slot_id,
                      onClick: async () => {
                        if (state.inFlight[`prv-${sl.slot_id}`]) return;
                        state.inFlight[`prv-${sl.slot_id}`] = true;
                        render();
                        try {
                          const r = await writeCall('curatorfolio.preview.reserve', {
                            exhibition_id: e.exhibition_id,
                            slot_id: sl.slot_id,
                            guest_count: Number(state.previewGuests[e.exhibition_id] || 0),
                          }, 'prv-res');
                          await refreshAll();
                          setStatus(`Reserved Member Preview ${r.reservation_id} (${sl.date} ${sl.start_time}, ${state.previewGuests[e.exhibition_id]} guest(s)).`, 'ok', `exh-${e.exhibition_id}`);
                        } catch (err) {
                          setStatus(err.message, 'err', `exh-${e.exhibition_id}`);
                        } finally {
                          delete state.inFlight[`prv-${sl.slot_id}`];
                          render();
                        }
                      },
                    }, `Reserve ${sl.date} ${sl.start_time} (${sl.remaining_spots} spots)`))
                  )
                : null
            )
          );
        })
      )
    ),
    el('section', { class: 'cf-card' },
      el('h3', {}, `My Member Preview Reservations (${state.previews.length})`),
      renderInlineFeedback('previews'),
      el('div', { class: 'cf-list', id: 'cf-preview-list' },
        ...state.previews.map((p) => el('article', { class: 'cf-item', 'data-prv': p.reservation_id },
          el('div', { class: 'cf-item-head' },
            el('h4', { class: 'cf-art-title' }, `${p.reservation_id} · ${p.exhibition_title || p.exhibition_id}`),
            el('span', { class: `cf-badge ${p.derived_status === 'confirmed' ? 'ok' : 'muted'}` }, p.derived_status)
          ),
          el('div', { class: 'cf-meta' }, el('span', {}, `${p.date} ${p.start_time}-${p.end_time}`), el('span', {}, `Guests: ${p.guest_count}`)),
          p.derived_status === 'confirmed' ? el('div', { class: 'cf-actions' },
            el('button', {
              class: 'cf-btn danger',
              onClick: () => openConfirmGuard('Cancel Preview Reservation', `Cancel reservation ${p.reservation_id}?`, async () => {
                await writeCall('curatorfolio.preview.cancel', { reservation_id: p.reservation_id }, 'prv-cancel');
                await refreshAll();
                setStatus(`Cancelled preview reservation ${p.reservation_id}.`, 'ok', 'previews');
              }, 'previews'),
            }, 'Cancel Reservation')
          ) : null
        ))
      )
    )
  );
}

function computeTicketPriceCents(f) {
  const qty = Number(f.qty);
  if (!Number.isInteger(qty) || qty < 1 || qty > 14) return { error: 'Visitor count must be an integer between 1 and 14.' };
  const catInfo = TICKET_CATEGORIES.find((c) => c.id === f.category);
  if (!catInfo) return { error: `Unknown ticket category: ${f.category}` };
  if (catInfo.cents === null) {
    const raw = String(f.pwywDollars || '').trim();
    if (!raw) return { error: 'Enter a Pay-What-You-Wish dollar amount (minimum $0.01) before booking.' };
    const dollars = Number(raw);
    if (!Number.isFinite(dollars) || dollars < 0.01) {
      return { error: 'Pay-What-You-Wish amount must be at least $0.01.' };
    }
    const unitCents = Math.round(dollars * 100);
    return { qty, unitCents, totalCents: unitCents * qty };
  }
  return { qty, unitCents: catInfo.cents, totalCents: catInfo.cents * qty };
}

function renderTicketsTab() {
  const f = state.ticketForm;
  const isPwyw = f.category === 'ny_resident_pwyw' || f.category === 'student_ny_nj_ct';
  const isStudentPwyw = f.category === 'student_ny_nj_ct';
  const venueLabel = (v) => (v === 'cloisters' ? 'The Cloisters' : 'Fifth Avenue');
  const sortedTickets = [...state.tickets].sort((a, b) => {
    const da = a.derived_status === 'confirmed' ? 0 : 1;
    const db = b.derived_status === 'confirmed' ? 0 : 1;
    if (da !== db) return da - db;
    return String(b.booked_at || b.ticket_id || '').localeCompare(String(a.booked_at || a.ticket_id || ''));
  });

  const pricePreview = computeTicketPriceCents(f);

  const bookCard = el('section', { class: 'cf-card' },
    el('h3', {}, 'Book Timed Admission Ticket'),
    el('div', { class: 'cf-note-box' },
      'Non-Refundable Policy: Admission tickets cannot be refunded, exchanged, or transferred after purchase. NY State residents and NY students may use Pay-What-You-Wish online; NJ and CT students are Pay-What-You-Wish in person only.'
    ),
    el('div', { class: 'cf-row' },
      el('div', { class: 'cf-field' },
        el('label', { for: 'cf-tkt-venue' }, 'Venue'),
        el('select', { id: 'cf-tkt-venue', class: 'cf-select', onChange: (e) => { f.venue = e.target.value; } },
          el('option', { value: 'fifth_avenue', selected: f.venue === 'fifth_avenue' }, 'Fifth Avenue'),
          el('option', { value: 'cloisters', selected: f.venue === 'cloisters' }, 'The Cloisters')
        )
      ),
      el('div', { class: 'cf-field cf-field-med' },
        el('label', { for: 'cf-tkt-date' }, 'Visit Date (YYYY-MM-DD)'),
        el('input', { id: 'cf-tkt-date', class: 'cf-input', value: f.visitDate, onInput: (e) => { f.visitDate = e.target.value; } })
      ),
      el('div', { class: 'cf-field cf-field-med' },
        el('label', { for: 'cf-tkt-window' }, 'Arrival Time'),
        el('select', { id: 'cf-tkt-window', class: 'cf-select', onChange: (e) => { f.windowSlot = e.target.value; } },
          ...ARRIVAL_WINDOWS.map((w) => el('option', { value: w, selected: f.windowSlot === w }, w))
        )
      ),
      el('div', { class: 'cf-field' },
        el('label', { for: 'cf-tkt-cat' }, 'Category'),
        el('select', { id: 'cf-tkt-cat', class: 'cf-select', onChange: (e) => { f.category = e.target.value; render(); } },
          ...TICKET_CATEGORIES.map((c) => el('option', { value: c.id, selected: f.category === c.id }, c.label))
        )
      )
    ),
    el('div', { class: 'cf-row cf-row-mt' },
      el('div', { class: 'cf-field cf-field-narrow' },
        el('label', { for: 'cf-tkt-qty' }, 'Visitors (1-14)'),
        el('select', { id: 'cf-tkt-qty', class: 'cf-select', onChange: (e) => { f.qty = e.target.value; render(); } },
          ...Array.from({ length: 14 }, (_, i) => String(i + 1)).map((n) => el('option', { value: n, selected: String(f.qty) === n }, n))
        )
      ),
      isPwyw ? el('div', { class: 'cf-field cf-field-narrow' },
        el('label', { for: 'cf-tkt-pwyw' }, 'PWYW ($ per ticket)'),
        el('input', {
          id: 'cf-tkt-pwyw', class: 'cf-input', placeholder: 'e.g. 15.00',
          value: f.pwywDollars,
          onInput: (e) => { f.pwywDollars = e.target.value; },
        })
      ) : null,
      isStudentPwyw ? el('div', { class: 'cf-field cf-field-narrow' },
        el('label', { for: 'cf-tkt-st-state' }, 'Student State'),
        el('select', { id: 'cf-tkt-st-state', class: 'cf-select', onChange: (e) => { f.studentState = e.target.value; } },
          el('option', { value: 'NY', selected: f.studentState === 'NY' }, 'New York (NY)'),
          el('option', { value: 'NJ', selected: f.studentState === 'NJ' }, 'New Jersey (NJ)'),
          el('option', { value: 'CT', selected: f.studentState === 'CT' }, 'Connecticut (CT)')
        )
      ) : null,
      el('button', {
        id: 'cf-tkt-book-btn', class: 'cf-btn',
        disabled: Boolean(state.inFlight['tkt-book']),
        onClick: () => {
          const visitDate = String(f.visitDate || '').trim();
          if (!isValidCalendarYmd(visitDate)) {
            setStatus(`Invalid calendar date: ${visitDate}. Enter a real YYYY-MM-DD visit date.`, 'err', 'tickets');
            return;
          }
          const priced = computeTicketPriceCents(f);
          if (priced.error) {
            setStatus(priced.error, 'err', 'tickets');
            return;
          }
          const vItem = { category: f.category, quantity: priced.qty };
          if (isPwyw) vItem.pwyw_cents = priced.unitCents;
          if (isStudentPwyw) vItem.student_state = f.studentState;

          openConfirmGuard(
            'Confirm Non-Refundable Admission Purchase',
            `Book ${priced.qty}x ${humanCategory(f.category)} admission for ${fmtDateHuman(visitDate)} (${f.windowSlot}) at ${venueLabel(f.venue)} for a total charge of ${fmtMoney(priced.totalCents)}? Admission tickets are non-refundable and non-exchangeable.`,
            async () => {
              if (state.inFlight['tkt-book']) return;
              state.inFlight['tkt-book'] = true;
              render();
              try {
                const r = await writeCall('curatorfolio.ticket.book', {
                  venue: f.venue,
                  visit_date: visitDate,
                  arrival_window: f.windowSlot,
                  visitors: [vItem],
                }, 'tkt-book');
                await refreshAll();
                setStatus(`Booked non-refundable ticket ${r.ticket_id} (${fmtMoney(r.total_cents)}).`, 'ok', 'tickets');
              } catch (err) {
                setStatus(err.message, 'err', 'tickets');
              } finally {
                delete state.inFlight['tkt-book'];
                render();
              }
            },
            'tickets'
          );
        },
      }, pricePreview.error ? 'Book Admission' : `Book Admission (${fmtMoney(pricePreview.totalCents)})`)
    ),
    renderInlineFeedback('tickets')
  );

  const totalTkt = sortedTickets.length;
  const totalPages = Math.max(1, Math.ceil(totalTkt / state.ticketPageSize));
  if (state.ticketPage >= totalPages) state.ticketPage = Math.max(0, totalPages - 1);
  const visibleTickets = state.ticketShowAll
    ? sortedTickets
    : sortedTickets.slice(state.ticketPage * state.ticketPageSize, (state.ticketPage + 1) * state.ticketPageSize);
  const startT = totalTkt === 0 ? 0 : (state.ticketShowAll ? 1 : state.ticketPage * state.ticketPageSize + 1);
  const endT = state.ticketShowAll ? totalTkt : Math.min(totalTkt, (state.ticketPage + 1) * state.ticketPageSize);

  const listCard = el('section', { class: 'cf-card' },
    el('h3', {}, `My Timed Admission Orders (${totalTkt})`),
    el('div', { class: 'cf-list', id: 'cf-ticket-list' },
      ...visibleTickets.map((t) => el('article', { class: 'cf-item', 'data-ticket': t.ticket_id },
        el('div', { class: 'cf-item-head' },
          el('h4', { class: 'cf-art-title' }, `${fmtDateHuman(t.visit_date)} · ${t.arrival_window} (${t.ticket_id})`),
          el('span', { class: `cf-badge ${t.derived_status === 'confirmed' ? 'ok' : 'muted'}` }, `${t.derived_status} · ${fmtMoney(t.total_cents)}`)
        ),
        el('div', { class: 'cf-meta' },
          el('span', {}, t.venue === 'cloisters' ? 'The Cloisters (includes Fifth Ave)' : 'Fifth Avenue (includes Cloisters)'),
          el('span', {}, (t.visitors || []).map((v) => `${v.quantity}x ${humanCategory(v.category)}`).join(', '))
        ),
        el('div', { class: 'cf-actions' },
          el('button', {
            class: 'cf-btn secondary',
            disabled: true,
            title: t.refund_policy_note,
            'data-refund-disabled': t.ticket_id,
          }, 'Refund / Exchange (Not Permitted)'),
          el('span', { class: 'cf-meta' }, t.refund_policy_note)
        )
      ))
    ),
    el('div', { class: 'cf-pager', id: 'cf-ticket-pager' },
      el('span', {}, totalTkt > 0 ? `Showing ${startT} to ${endT} of ${totalTkt} orders` : 'No admission orders yet.'),
      el('div', { class: 'cf-pager-btns' },
        !state.ticketShowAll ? el('button', {
          class: 'cf-btn secondary',
          'data-tkt-prev': true,
          disabled: state.ticketPage <= 0,
          onClick: () => { state.ticketPage = Math.max(0, state.ticketPage - 1); render(); },
        }, 'Previous') : null,
        !state.ticketShowAll ? el('button', {
          class: 'cf-btn secondary',
          'data-tkt-next': true,
          disabled: state.ticketPage + 1 >= totalPages,
          onClick: () => { state.ticketPage = Math.min(totalPages - 1, state.ticketPage + 1); render(); },
        }, 'Next') : null,
        el('button', {
          class: 'cf-btn secondary',
          id: 'cf-tkt-show-all-btn',
          onClick: () => { state.ticketShowAll = !state.ticketShowAll; render(); },
        }, state.ticketShowAll ? 'Paginate (12/page)' : `Show All (${totalTkt})`)
      )
    )
  );

  return el('div', {}, bookCard, listCard);
}

function renderMembershipTab() {
  const m = state.membership;
  const tiers = state.tierSchedule || {};
  const isActiveNow = Boolean(m && m.derived_status === 'active' && m.expires_on >= state.virtualToday);
  const currentRank = isActiveNow && tiers[m.tier] ? tiers[m.tier].rank : 0;

  return el('div', {},
    el('section', { class: 'cf-card' },
      el('h3', {}, 'Museum Membership & Auto-Renew'),
      el('div', { class: 'cf-note-box' },
        'Rate Schedule Note: Historical 2025 invoices reflect archived $110 Individual / $210 Dual rates. Active 2026 enrollments and renewals starting January 1, 2026 reflect the current published schedule ($90 Global outside 200 mi, $120 Individual, $220 Dual, $230 Family, $600 Enthusiast).'
      ),
      renderInlineFeedback('membership'),
      m ? el('div', { class: 'cf-item', id: 'cf-membership-card' },
        el('div', { class: 'cf-item-head' },
          el('h4', { class: 'cf-art-title' }, `${m.membership_id} · ${m.tier.toUpperCase()} Membership`),
          el('span', { class: `cf-badge ${isActiveNow ? 'ok' : 'err'}` }, m.derived_status)
        ),
        el('div', { class: 'cf-meta' },
          el('span', {}, `Annual Fee: ${fmtMoney(m.annual_fee_cents)}`),
          el('span', {}, `Guest Allowance: ${m.guest_allowance} guest(s)`),
          el('span', {}, `Expires: ${fmtDateHuman(m.expires_on)}`),
          el('span', {}, `Auto-Renew: ${m.auto_renew ? 'Enabled' : 'Disabled'}`)
        ),
        isActiveNow ? el('div', { class: 'cf-actions' },
          el('button', {
            id: 'cf-autorenew-btn', class: 'cf-btn secondary',
            onClick: async () => {
              try {
                const r = await writeCall('curatorfolio.membership.set_autorenew', { auto_renew: !m.auto_renew }, 'mem-ar');
                await refreshAll();
                setStatus(`Membership auto-renew set to ${r.auto_renew}.`, 'ok', 'membership');
              } catch (err) {
                setStatus(err.message, 'err', 'membership');
              }
            },
          }, m.auto_renew ? 'Disable Auto-Renew' : 'Enable Auto-Renew')
        ) : el('p', { class: 'cf-meta' }, 'Your membership has expired. Enroll in any tier below at the current annual rate.')
      ) : el('p', {}, 'No active membership. Choose a tier below to enroll.')
    ),
    el('section', { class: 'cf-card' },
      el('h3', {}, 'Compare Membership Levels & Enroll / Upgrade'),
      el('div', { class: 'cf-tier-grid', id: 'cf-tier-comparison' },
        ...TIER_ORDER.map((tierId) => {
          const info = tiers[tierId] || { fee_cents: 0, guest_allowance: 1, rank: 1, min_distance_miles: 0 };
          const meta = TIER_META[tierId] || { title: tierId, desc: '' };
          const isCurrentActive = isActiveNow && m.tier === tierId;
          const isProratedUpgrade = isActiveNow && info.rank > currentRank;
          const isLowerOrSameActive = isActiveNow && info.rank <= currentRank;
          const chargeCents = isProratedUpgrade
            ? Math.max(0, info.fee_cents - Number(m.annual_fee_cents || 0))
            : info.fee_cents;
          const distanceBlocked = tierId === 'global' && state.accountDistanceMiles <= 200;

          const btnLabel = isCurrentActive
            ? 'Current Active Tier'
            : isProratedUpgrade
              ? `Upgrade to ${meta.title} (${fmtMoney(chargeCents)} prorated)`
              : `Enroll in ${meta.title} (${fmtMoney(chargeCents)}/yr)`;

          const modalTitle = isProratedUpgrade
            ? `Upgrade to ${meta.title} Membership`
            : `Enroll in ${meta.title} Membership`;
          const modalBody = isProratedUpgrade
            ? `Upgrade from ${m.tier.toUpperCase()} (${fmtMoney(m.annual_fee_cents)}) to ${meta.title} (${fmtMoney(info.fee_cents)}, ${info.guest_allowance} guest(s)) for a prorated charge of ${fmtMoney(chargeCents)}?`
            : `Enroll in ${meta.title} membership (${info.guest_allowance} guest(s)) for an annual charge of ${fmtMoney(chargeCents)}?`;

          return el('article', { class: `cf-tier-card${isCurrentActive ? ' current' : ''}`, 'data-tier-card': tierId },
            el('div', {},
              el('div', { class: 'cf-item-head' },
                el('h4', { class: 'cf-art-title' }, meta.title),
                isCurrentActive ? el('span', { class: 'cf-badge ok' }, 'Active') : null
              ),
              el('div', { class: 'cf-tier-price' }, `${fmtMoney(info.fee_cents)}/yr`),
              el('div', { class: 'cf-meta' },
                el('span', {}, `Up to ${info.guest_allowance} guest${info.guest_allowance > 1 ? 's' : ''}`),
                info.min_distance_miles > 0 ? el('span', {}, `Requires >${info.min_distance_miles} mi from NYC`) : null
              ),
              el('p', { class: 'cf-meta' }, meta.desc)
            ),
            el('button', {
              id: tierId === 'dual' ? 'cf-upgrade-dual-btn' : `cf-tier-btn-${tierId}`,
              class: isCurrentActive || isLowerOrSameActive ? 'cf-btn secondary' : 'cf-btn',
              disabled: isLowerOrSameActive,
              'data-enroll-tier': tierId,
              onClick: () => openConfirmGuard(
                modalTitle,
                modalBody,
                async () => {
                  const r = await writeCall('curatorfolio.membership.enroll_or_upgrade', { tier: tierId, auto_renew: true }, `mem-${tierId}`);
                  await refreshAll();
                  setStatus(`${r.action === 'upgraded' ? 'Upgraded' : 'Enrolled'} membership to ${r.tier} (${r.membership_id}, charged ${fmtMoney(r.charged_cents)}).`, 'ok', 'membership');
                },
                'membership'
              ),
            }, distanceBlocked ? `${btnLabel} (>200 mi req.)` : btnLabel)
          );
        })
      )
    )
  );
}

function renderArtworkCheckboxPicker(selectedIds, onToggle, idPrefix, pool) {
  return el('div', { class: 'cf-check-grid', id: `${idPrefix}-picker` },
    ...pool.map((a) => el('label', { class: 'cf-check-item' },
      el('input', {
        type: 'checkbox',
        'data-pick-obj': `${idPrefix}-${a.object_id}`,
        checked: selectedIds.includes(a.object_id),
        onChange: (e) => onToggle(a.object_id, e.target.checked),
      }),
      el('span', {}, `${a.object_id}: ${a.title} (${a.artist || a.department}${a.gallery_number ? `, Gal. ${a.gallery_number}` : ', Off View'})`)
    ))
  );
}

function renderWorkspaceTab() {
  const itf = state.itineraryForm;
  const sf = state.studyForm;
  const eligibleStudyWorks = state.allArtworks.filter((a) => isStudyEligibleArt(a));

  const itnCard = el('section', { class: 'cf-card' },
    el('h3', {}, `My Gallery Itineraries (${state.itineraries.length})`),
    el('div', { class: 'cf-edit-panel', id: 'cf-itn-create-panel' },
      el('div', { class: 'cf-row' },
        el('div', { class: 'cf-field' },
          el('label', { for: 'cf-itn-name' }, 'New Itinerary Name'),
          el('input', {
            id: 'cf-itn-name', class: 'cf-input', placeholder: 'e.g. Impressionism & Drawings Route',
            value: itf.name,
            onInput: (e) => { itf.name = e.target.value; },
          })
        ),
        el('div', { class: 'cf-field cf-field-med' },
          el('label', { for: 'cf-itn-venue' }, 'Venue'),
          el('select', { id: 'cf-itn-venue', class: 'cf-select', onChange: (e) => { itf.venue = e.target.value; } },
            el('option', { value: 'fifth_avenue', selected: itf.venue === 'fifth_avenue' }, 'Fifth Avenue'),
            el('option', { value: 'cloisters', selected: itf.venue === 'cloisters' }, 'The Cloisters'),
            el('option', { value: 'both', selected: itf.venue === 'both' }, 'Both Venues')
          )
        ),
        el('div', { class: 'cf-field' },
          el('label', { for: 'cf-itn-notes' }, 'Notes'),
          el('input', {
            id: 'cf-itn-notes', class: 'cf-input', placeholder: 'Optional tour notes',
            value: itf.notes,
            onInput: (e) => { itf.notes = e.target.value; },
          })
        )
      ),
      el('div', { class: 'cf-field cf-row-mt' },
        el('label', {}, `Select Artworks for Itinerary (${itf.objectIds.length} selected)`),
        renderArtworkCheckboxPicker(
          itf.objectIds,
          (oid, checked) => {
            if (checked && !itf.objectIds.includes(oid)) itf.objectIds.push(oid);
            if (!checked) itf.objectIds = itf.objectIds.filter((x) => x !== oid);
            render();
          },
          'itn-new',
          state.allArtworks
        )
      ),
      el('div', { class: 'cf-actions' },
        el('button', {
          id: 'cf-itn-create-btn', class: 'cf-btn',
          onClick: async () => {
            try {
              const r = await writeCall('curatorfolio.itinerary.create', {
                name: itf.name.trim(),
                venue: itf.venue,
                object_ids: [...itf.objectIds],
                notes: itf.notes.trim(),
              }, 'itn-create');
              itf.name = '';
              itf.notes = '';
              await refreshAll();
              setStatus(`Created itinerary ${r.itinerary_id}.`, 'ok', 'itineraries');
            } catch (err) {
              setStatus(err.message, 'err', 'itineraries');
            }
          },
        }, 'Create Itinerary')
      )
    ),
    renderInlineFeedback('itineraries'),
    el('div', { class: 'cf-list cf-row-mt', id: 'cf-itinerary-list' },
      ...state.itineraries.map((it) => {
        const draft = state.editingItinerary[it.itinerary_id];
        const stops = Array.isArray(it.stops) && it.stops.length > 0
          ? it.stops
          : (it.object_ids || []).map((oid) => ({ object_id: oid, title: artworkLabel(oid) }));
        return el('article', { class: 'cf-item', 'data-itn': it.itinerary_id },
          el('div', { class: 'cf-item-head' },
            el('h4', { class: 'cf-art-title' }, `${it.itinerary_id}: ${it.name}`),
            el('span', { class: `cf-badge ${it.status === 'archived' ? 'muted' : it.has_closed_or_loaned_stops ? 'err' : 'ok'}` },
              it.has_closed_or_loaned_stops ? `${it.status} · Closure Alert` : it.status
            )
          ),
          it.notes ? el('p', { class: 'cf-meta' }, it.notes) : null,
          el('ul', { class: 'cf-stop-list' },
            ...stops.map((st) => el('li', { class: 'cf-stop-item' },
              el('span', {}, `${st.object_id}: ${st.title || artworkLabel(st.object_id)}${st.artist ? ` — ${st.artist}` : ''}${st.gallery_number ? ` (Gal. ${st.gallery_number})` : ''}`),
              st.effective_view_status ? el('span', { class: `cf-badge ${st.effective_view_status === 'on_view' ? 'ok' : st.effective_view_status === 'on_loan' ? 'err' : 'warn'}` }, st.effective_view_status.replace('_', ' ')) : null
            ))
          ),
          (it.flagged_closures || []).length > 0
            ? el('div', { class: 'cf-note-box' },
                `Flagged Closure: ${it.flagged_closures.map((f) => `${artworkLabel(f.object_id)} (Gal ${f.gallery_number || 'N/A'}): ${f.reason}`).join(' | ')}`
              )
            : null,
          el('div', { class: 'cf-actions' },
            it.status !== 'archived' ? el('button', {
              class: 'cf-btn secondary',
              'data-edit-itn': it.itinerary_id,
              onClick: () => {
                state.editingItinerary[it.itinerary_id] = {
                  name: it.name || '',
                  venue: it.venue || 'fifth_avenue',
                  objectIds: [...(it.object_ids || [])],
                  notes: it.notes || '',
                };
                render();
              },
            }, 'Edit Itinerary') : null,
            it.status !== 'archived' ? el('button', {
              class: 'cf-btn secondary',
              'data-archive-itn': it.itinerary_id,
              onClick: () => openConfirmGuard('Archive Itinerary', `Archive itinerary ${it.itinerary_id} (${it.name})? Archived itineraries are read-only.`, async () => {
                await writeCall('curatorfolio.itinerary.archive', { itinerary_id: it.itinerary_id }, 'itn-arch');
                delete state.editingItinerary[it.itinerary_id];
                await refreshAll();
                setStatus(`Archived itinerary ${it.itinerary_id}.`, 'ok', 'itineraries');
              }, 'itineraries'),
            }, 'Archive Itinerary') : null,
            el('button', {
              class: 'cf-btn danger',
              'data-delete-itn': it.itinerary_id,
              onClick: () => openConfirmGuard('Delete Itinerary', `Permanently delete itinerary ${it.itinerary_id} (${it.name})?`, async () => {
                await writeCall('curatorfolio.itinerary.delete', { itinerary_id: it.itinerary_id }, 'itn-del');
                delete state.editingItinerary[it.itinerary_id];
                await refreshAll();
                setStatus(`Deleted itinerary ${it.itinerary_id}.`, 'ok', 'itineraries');
              }, 'itineraries'),
            }, 'Delete')
          ),
          draft ? el('div', { class: 'cf-edit-panel', 'data-itn-edit-form': it.itinerary_id },
            el('div', { class: 'cf-row' },
              el('div', { class: 'cf-field' },
                el('label', {}, 'Name'),
                el('input', { class: 'cf-input', value: draft.name, onInput: (e) => { draft.name = e.target.value; } })
              ),
              el('div', { class: 'cf-field cf-field-med' },
                el('label', {}, 'Venue'),
                el('select', { class: 'cf-select', onChange: (e) => { draft.venue = e.target.value; } },
                  el('option', { value: 'fifth_avenue', selected: draft.venue === 'fifth_avenue' }, 'Fifth Avenue'),
                  el('option', { value: 'cloisters', selected: draft.venue === 'cloisters' }, 'The Cloisters'),
                  el('option', { value: 'both', selected: draft.venue === 'both' }, 'Both Venues')
                )
              ),
              el('div', { class: 'cf-field' },
                el('label', {}, 'Notes'),
                el('input', { class: 'cf-input', value: draft.notes, onInput: (e) => { draft.notes = e.target.value; } })
              )
            ),
            el('div', { class: 'cf-field cf-row-mt' },
              el('label', {}, `Artworks (${draft.objectIds.length} selected)`),
              renderArtworkCheckboxPicker(
                draft.objectIds,
                (oid, checked) => {
                  if (checked && !draft.objectIds.includes(oid)) draft.objectIds.push(oid);
                  if (!checked) draft.objectIds = draft.objectIds.filter((x) => x !== oid);
                  render();
                },
                `itn-edit-${it.itinerary_id}`,
                state.allArtworks
              )
            ),
            el('div', { class: 'cf-actions' },
              el('button', {
                class: 'cf-btn',
                'data-save-itn': it.itinerary_id,
                onClick: async () => {
                  try {
                    await writeCall('curatorfolio.itinerary.update', {
                      itinerary_id: it.itinerary_id,
                      name: draft.name.trim(),
                      venue: draft.venue,
                      object_ids: [...draft.objectIds],
                      notes: draft.notes.trim(),
                    }, 'itn-upd');
                    delete state.editingItinerary[it.itinerary_id];
                    await refreshAll();
                    setStatus(`Updated itinerary ${it.itinerary_id}.`, 'ok', 'itineraries');
                  } catch (err) {
                    setStatus(err.message, 'err', 'itineraries');
                  }
                },
              }, 'Save Changes'),
              el('button', {
                class: 'cf-btn secondary',
                onClick: () => { delete state.editingItinerary[it.itinerary_id]; render(); },
              }, 'Cancel')
            )
          ) : null
        );
      })
    )
  );

  const studyCard = el('section', { class: 'cf-card' },
    el('h3', {}, 'Drawings & Prints Study Room Appointments'),
    el('div', { class: 'cf-note-box' },
      'Published Study Room Policy: Open Monday, Tuesday, Thursday, and Friday; closed Wednesdays, weekends, holidays, and August. Minimum 14 calendar days advance notice required. Eligible objects: 1 to 5 off-view Drawings & Prints works on paper.'
    ),
    el('div', { class: 'cf-edit-panel', id: 'cf-study-form-panel' },
      el('div', { class: 'cf-row' },
        el('div', { class: 'cf-field cf-field-med' },
          el('label', { for: 'cf-study-date' }, 'Visit Date (>= 14 days)'),
          el('input', {
            id: 'cf-study-date', class: 'cf-input', value: sf.visitDate,
            onInput: (e) => { sf.visitDate = e.target.value; },
          })
        ),
        el('div', { class: 'cf-field cf-field-med' },
          el('label', { for: 'cf-study-slot' }, 'Time Slot'),
          el('select', {
            id: 'cf-study-slot', class: 'cf-select',
            onChange: (e) => { sf.timeSlot = e.target.value; },
          }, ...STUDY_TIME_SLOTS.map((ts) => el('option', { value: ts, selected: sf.timeSlot === ts }, ts)))
        ),
        el('div', { class: 'cf-field' },
          el('label', { for: 'cf-study-purpose' }, 'Research Purpose'),
          el('input', {
            id: 'cf-study-purpose', class: 'cf-input', value: sf.purpose,
            placeholder: 'Describe scholarly or conservation research purpose',
            onInput: (e) => { sf.purpose = e.target.value; },
          })
        )
      ),
      el('div', { class: 'cf-field cf-row-mt' },
        el('label', {}, `Select Eligible Off-View Works on Paper (${sf.objectIds.length}/5 selected)`),
        renderArtworkCheckboxPicker(
          sf.objectIds,
          (oid, checked) => {
            if (checked && !sf.objectIds.includes(oid)) sf.objectIds.push(oid);
            if (!checked) sf.objectIds = sf.objectIds.filter((x) => x !== oid);
            render();
          },
          'study-obj',
          eligibleStudyWorks
        )
      ),
      el('div', { class: 'cf-actions' },
        el('button', {
          id: 'cf-study-request-btn', class: 'cf-btn',
          disabled: Boolean(state.inFlight['study-req']),
          onClick: async () => {
            if (state.inFlight['study-req']) return;
            const vd = String(sf.visitDate || '').trim();
            if (!isValidCalendarYmd(vd)) {
              setStatus(`Invalid calendar date: ${vd}. Enter a real YYYY-MM-DD date.`, 'err', 'study');
              return;
            }
            if (sf.objectIds.length < 1 || sf.objectIds.length > 5) {
              setStatus('Select between 1 and 5 eligible off-view Drawings & Prints objects.', 'err', 'study');
              return;
            }
            state.inFlight['study-req'] = true;
            render();
            try {
              const r = await writeCall('curatorfolio.study.request', {
                visit_date: vd,
                time_slot: sf.timeSlot,
                object_ids: [...sf.objectIds],
                research_purpose: sf.purpose.trim(),
              }, 'study-req');
              await refreshAll();
              setStatus(`Requested Study Room appointment ${r.appointment_id} for ${vd} (${sf.timeSlot}).`, 'ok', 'study');
            } catch (err) {
              setStatus(err.message, 'err', 'study');
            } finally {
              delete state.inFlight['study-req'];
              render();
            }
          },
        }, state.inFlight['study-req'] ? 'Submitting Request...' : `Request Study Room (${sf.objectIds.length} object${sf.objectIds.length === 1 ? '' : 's'})`)
      )
    ),
    renderInlineFeedback('study'),
    el('div', { class: 'cf-list cf-row-mt', id: 'cf-study-list' },
      ...state.studies.map((s) => {
        const canCancel = s.derived_status === 'requested' || s.derived_status === 'approved';
        const artNames = (s.artworks && s.artworks.length > 0)
          ? s.artworks.map((a) => `${a.object_id}: ${a.title || 'Artwork'}`).join(' | ')
          : (s.object_ids || []).map(artworkLabel).join(' | ');
        return el('article', { class: 'cf-item', 'data-study': s.appointment_id },
          el('div', { class: 'cf-item-head' },
            el('h4', { class: 'cf-art-title' }, `${s.appointment_id} · ${fmtDateHuman(s.visit_date)} (${s.time_slot})`),
            el('span', { class: `cf-badge ${s.derived_status === 'approved' || s.derived_status === 'completed' ? 'ok' : s.derived_status === 'requested' ? 'warn' : 'muted'}` }, s.derived_status)
          ),
          el('div', { class: 'cf-meta' },
            el('span', {}, `Objects: ${artNames}`),
            s.room_assignment ? el('span', {}, `Room: ${s.room_assignment}`) : null,
            s.decision_note ? el('span', {}, `Note: ${s.decision_note}`) : null
          ),
          canCancel ? el('div', { class: 'cf-actions' },
            el('button', {
              class: 'cf-btn danger',
              'data-cancel-study': s.appointment_id,
              onClick: () => openConfirmGuard(
                'Cancel Study Room Appointment',
                `Cancel Study Room appointment ${s.appointment_id} on ${fmtDateHuman(s.visit_date)}?`,
                async () => {
                  await writeCall('curatorfolio.study.cancel', { appointment_id: s.appointment_id, reason: 'Cancelled via CuratorFolio workspace' }, 'study-cancel');
                  await refreshAll();
                  setStatus(`Cancelled Study Room appointment ${s.appointment_id}.`, 'ok', 'study');
                },
                'study'
              ),
            }, 'Cancel Appointment')
          ) : null
        );
      })
    )
  );

  return el('div', {}, itnCard, studyCard);
}

function render() {
  root.innerHTML = '';
  const tabs = [
    ['overview', 'Overview & Hours'],
    ['collection', 'CC0 Collection'],
    ['exhibitions', 'Exhibitions & Previews'],
    ['tickets', 'Timed Tickets'],
    ['membership', 'Membership'],
    ['workspace', 'Itineraries & Study Room'],
  ];

  const hero = el('section', { class: 'cf-hero' },
    el('div', {},
      el('h2', {}, 'Art Museum Visitor, Membership & Study Room Workspace'),
      el('p', {}, 'Browse 60 real CC0 public-domain artworks with detail photographs, monitor gallery closures and dual-venue schedules, manage memberships and Member Previews, and schedule Drawings and Prints Study Room viewings.'),
      el('div', { class: 'cf-metrics' },
        el('div', { class: 'cf-metric' }, el('div', { class: 'cf-metric-num' }, state.totalArtworks), el('div', { class: 'cf-metric-lbl' }, 'CC0 Artworks')),
        el('div', { class: 'cf-metric' }, el('div', { class: 'cf-metric-num' }, state.exhibitions.length), el('div', { class: 'cf-metric-lbl' }, 'Exhibitions')),
        el('div', { class: 'cf-metric' }, el('div', { class: 'cf-metric-num' }, state.membership ? state.membership.tier.toUpperCase() : 'NONE'), el('div', { class: 'cf-metric-lbl' }, 'Membership')),
        el('div', { class: 'cf-metric' }, el('div', { class: 'cf-metric-num' }, state.studies.length), el('div', { class: 'cf-metric-lbl' }, 'Study Requests'))
      )
    ),
    el('div', {},
      el('img', { class: 'cf-hero-img', src: '/assets/venues/met-central-park.jpg', alt: 'Metropolitan Museum of Art exterior view from Central Park by Hugo Schneider, CC BY-SA 2.0' }),
      el('div', { class: 'cf-cap' }, 'Metropolitan Museum of Art from Central Park (Photo: Hugo Schneider, CC BY-SA 2.0)')
    )
  );

  let view;
  if (state.tab === 'collection') view = renderCollectionTab();
  else if (state.tab === 'exhibitions') view = renderExhibitionsTab();
  else if (state.tab === 'tickets') view = renderTicketsTab();
  else if (state.tab === 'membership') view = renderMembershipTab();
  else if (state.tab === 'workspace') view = renderWorkspaceTab();
  else view = renderOverviewTab();

  root.appendChild(el('div', { class: 'cf-shell' },
    el('div', { class: 'cf-topbar' },
      el('span', {}, 'Fifth Avenue & The Cloisters · New York'),
      el('span', {}, `${fmtDateHuman(state.virtualToday)} · Eastern Time`)
    ),
    el('header', { class: 'cf-header' },
      el('div', { class: 'cf-header-inner' },
        el('div', { class: 'cf-brand' },
          el('img', { class: 'cf-logo', src: '/assets/ui/logo.png', alt: 'CuratorFolio icon' }),
          el('div', {},
            el('h1', { class: 'cf-title' }, 'CuratorFolio'),
            el('p', { class: 'cf-subtitle' }, 'Art Museum Visitor, Collection & Study Room Portal')
          )
        ),
        el('nav', { class: 'cf-nav', 'aria-label': 'Primary Navigation' },
          ...tabs.map(([id, label]) => el('button', {
            class: `cf-nav-btn${state.tab === id ? ' active' : ''}`,
            'data-tab': id,
            onClick: () => navigateTab(id, true),
          }, label))
        )
      )
    ),
    el('main', { class: 'cf-main' },
      el('div', { class: 'cf-status-bar' },
        el('span', { id: 'cf-status', class: `cf-status-msg ${state.statusKind}` }, state.statusText),
        el('button', {
          class: 'cf-btn secondary',
          onClick: async () => { await refreshAll(); setStatus('Visitor schedule and gallery status refreshed.', 'ok'); },
        }, 'Refresh')
      ),
      state.tab === 'overview' ? hero : null,
      view
    ),
    el('footer', { class: 'cf-footer' },
      el('div', { class: 'cf-footer-inner' },
        'CuratorFolio is an independent museum companion portal and is not affiliated with or endorsed by The Metropolitan Museum of Art. Public-domain artwork records and photographs are sourced from The Metropolitan Museum of Art Open Access Collection under CC0 1.0.'
      )
    )
  ));

  if (state.confirmModal) {
    const m = state.confirmModal;
    root.appendChild(el('div', { class: 'cf-modal-backdrop', id: 'cf-confirm-modal' },
      el('div', { class: 'cf-modal' },
        el('h4', {}, m.title),
        el('p', {}, m.message),
        el('div', { class: 'cf-actions' },
          el('button', { id: 'cf-modal-cancel', class: 'cf-btn secondary', onClick: () => { state.confirmModal = null; render(); } }, 'Cancel'),
          el('button', {
            id: 'cf-modal-confirm', class: 'cf-btn danger', disabled: !m.ready,
            onClick: async () => {
              if (!m.ready || Date.now() < m.armedAt) return;
              const fn = m.onConfirm;
              const scope = m.scope;
              state.confirmModal = null;
              render();
              try { await fn(); } catch (err) { setStatus(err.message, 'err', scope); }
            },
          }, m.ready ? 'Confirm Action' : 'Confirming...')
        )
      )
    ));
  }
}

async function boot() {
  await initSession();
  await refreshAll();
  setStatus('Fifth Avenue & The Cloisters visitor services ready.', 'ok');
}

boot().catch((err) => setStatus(`Startup error: ${err.message}`, 'err'));
