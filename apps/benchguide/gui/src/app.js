import { el, date, time, tag, textBlock, metadata, download } from '/shared/client.js';

// BenchGuide interactive web controller.
// All state is sourced strictly through the fixed Agent MCP session (/api/tools, /api/call).
const TOOLS = {
  search: 'benchguide.catalog.search',
  reviewGet: 'benchguide.review.get',
  assetRead: 'benchguide.asset.read',
  compareMatrix: 'benchguide.compare.matrix',
  profileGet: 'benchguide.profile.get_weights',
  profileSet: 'benchguide.profile.set_weights',
  shortlistList: 'benchguide.shortlist.list',
  shortlistSave: 'benchguide.shortlist.save',
  shortlistRemove: 'benchguide.shortlist.remove',
  shortlistDismiss: 'benchguide.shortlist.dismiss',
};

const CATEGORIES = [
  ['all', 'All products', '▤'],
  ['air_purifier', 'Air purifiers', '◌'],
  ['cordless_vacuum', 'Cordless vacuums', '⌖'],
  ['anc_headphones', 'ANC headphones', '◎'],
  ['coffee_grinder', 'Coffee grinders', '◈'],
  ['shortlist', 'Shortlist', '★'],
  ['dismissed', 'Dismissed', '⌫'],
];

const CATEGORY_LABELS = {
  air_purifier: 'Air purifier',
  cordless_vacuum: 'Cordless vacuum',
  anc_headphones: 'ANC headphones',
  coffee_grinder: 'Coffee grinder',
};

const PICK_LABELS = {
  top_pick: 'Top Pick',
  recommended: 'Recommended',
  budget_pick: 'Budget Pick',
  downgraded: 'Downgraded',
  none: 'Tested',
};

const featureLabel = f => String(f || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const revLabel = id => String(id || '').replace(/^rev_?/i, 'Rev ').replace(/_/g, ' ');
const pct = v => Math.round(Number(v || 0) * 100) + '%';
const fmtPrice = p => '$' + Number(p || 0).toFixed(0);
const fmtNoise = db => (db === null || db === undefined || Number(db) <= 0 ? 'Passive / N/A' : Number(db) + ' dB');
const fmtNoiseShort = db => (db === null || db === undefined || Number(db) <= 0 ? '' : ' · ' + Number(db) + ' dB');

async function startBenchGuide() {
  document.title = 'BenchGuide · Lab Testing & Buying Guide';
  document.body.dataset.app = 'benchguide';

  let csrf = '';
  let tools = [];
  let version = null;
  let allProducts = [];
  let visibleProducts = [];
  let profile = null;
  let shortlist = [];
  let dismissed = [];
  let selectedId = sessionStorage.getItem('benchguide-selected') || null;
  let selectedDetail = null;
  let compareIds = [];
  let compareResult = null;
  let section = sessionStorage.getItem('benchguide-section') || 'all';
  let filters = {
    sort_by: 'weighted',
    pick_status: '',
    max_price_usd: '',
    max_noise_db_high: '',
    require_feature: '',
    exclude_dismissed: false,
  };
  let refreshTicket = 0;
  let selectionTicket = 0;
  let busy = false;
  const activeObjectUrls = [];

  const hasTool = name => tools.some(t => t.name === name);

  function revokeChartUrls() {
    while (activeObjectUrls.length) URL.revokeObjectURL(activeObjectUrls.pop());
  }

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
        stale_version: 'Data changed in another session. Close this dialog and click Refresh before retrying.',
        permission_denied: 'This action is restricted by the active workspace policy.',
        invalid_arguments: r.message || 'Check your inputs and try again.',
        not_found: r.message || 'Requested record was not found.',
      }[r.status] || r.message || r.status;
      throw Object.assign(Error(friendly), { code: r.status });
    }
    return r;
  }

  const statusEl = el('p', { role: 'status', 'aria-live': 'polite', id: 'status' }, 'Connecting to BenchGuide…');
  const searchInput = el('input', {
    type: 'search',
    placeholder: 'Search tested products, features, or specs…',
    'aria-label': 'Search products',
  });
  const filterBtn = el('button', { type: 'button', onclick: () => openFilterDialog() }, 'Filters & Sort');
  const refreshBtn = el('button', { type: 'button', onclick: () => refresh().catch(showError) }, 'Refresh');
  const globalActions = el('div', { class: 'actions' });
  const navEl = el('nav', { 'aria-label': 'BenchGuide categories' });
  const profileSummaryEl = el('small', {}, 'Loading household weights…');
  const sectionTitleEl = el('h2', { class: 'section-title' }, 'All products');
  const sectionCountEl = el('span', { class: 'collection-count' }, '0');
  const activeFilterBar = el('div', { class: 'tags', id: 'active-filters' });
  const recordsEl = el('div', { class: 'records', id: 'records' });
  const detailEl = el('section', { class: 'detail', 'aria-label': 'Product review and comparison' });

  const dialog = el('dialog', { 'aria-label': 'BenchGuide dialog' });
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
      el('div', { class: 'brand' }, el('span', { class: 'brand-mark', 'aria-hidden': 'true' }, '⚖'), el('h1', {}, 'Bench Guide')),
      globalActions,
      navEl,
      el(
        'div',
        { class: 'sidebar-foot' },
        el('span', { class: 'avatar small', 'aria-hidden': 'true' }, 'BG'),
        el('div', {}, el('strong', {}, 'Household profile'), profileSummaryEl)
      )
    ),
    el(
      'main',
      { class: 'app-main' },
      el('header', { class: 'toolbar' }, searchInput, filterBtn, refreshBtn),
      statusEl,
      el(
        'div',
        { class: 'workspace' },
        el(
          'section',
          { class: 'collection', 'aria-label': 'Tested products list' },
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

  function buildSearchArgs() {
    const args = { sort_by: filters.sort_by || 'weighted' };
    if (['air_purifier', 'cordless_vacuum', 'anc_headphones', 'coffee_grinder'].includes(section)) {
      args.category = section;
    }
    if (searchInput.value.trim()) args.query = searchInput.value.trim();
    if (filters.pick_status) args.pick_status = filters.pick_status;
    if (filters.max_price_usd !== '' && Number.isFinite(Number(filters.max_price_usd))) {
      args.max_price_usd = Number(filters.max_price_usd);
    }
    if (filters.max_noise_db_high !== '' && Number.isFinite(Number(filters.max_noise_db_high))) {
      args.max_noise_db_high = Number(filters.max_noise_db_high);
    }
    if (filters.require_feature.trim()) args.require_feature = filters.require_feature.trim();
    if (filters.exclude_dismissed && section !== 'dismissed') args.exclude_dismissed = true;
    return args;
  }

  function renderSidebar() {
    globalActions.replaceChildren();
    if (hasTool(TOOLS.profileSet)) {
      globalActions.append(
        el('button', { type: 'button', class: 'primary', onclick: () => openWeightsDialog() }, 'Priority weights')
      );
    }
    if (hasTool(TOOLS.compareMatrix)) {
      const label = compareIds.length >= 2 ? 'Compare selected (' + compareIds.length + ')' : 'Compare products (select 2–4)';
      const btn = el('button', { type: 'button', onclick: () => runComparison().catch(showError) }, label);
      if (compareIds.length < 2) btn.disabled = true;
      globalActions.append(btn);
    }
    if (compareIds.length > 0) {
      globalActions.append(
        el('button', {
          type: 'button',
          onclick: () => {
            compareIds = [];
            compareResult = null;
            renderSidebar();
            renderList();
            if (selectedId) selectProduct(selectedId).catch(showError);
          },
        }, 'Clear comparison (' + compareIds.length + ')')
      );
    }

    const shortlistIds = new Set(shortlist.map(s => s.product_id));
    const dismissedIds = new Set(dismissed.map(d => d.product_id));
    navEl.replaceChildren();
    for (const [id, label, sym] of CATEGORIES) {
      let count = allProducts.length;
      if (id === 'shortlist') count = shortlistIds.size;
      else if (id === 'dismissed') count = dismissedIds.size;
      else if (id !== 'all') count = allProducts.filter(p => p.category === id).length;
      navEl.append(
        el(
          'button',
          {
            type: 'button',
            'aria-current': section === id ? 'page' : false,
            onclick: () => {
              section = id;
              compareResult = null;
              sessionStorage.setItem('benchguide-section', id);
              refresh().catch(showError);
            },
          },
          el('span', { class: 'nav-symbol', 'aria-hidden': 'true' }, sym),
          el('span', {}, label),
          el('small', {}, String(count))
        )
      );
    }

    if (profile?.weights) {
      const w = profile.weights;
      profileSummaryEl.textContent =
        'Noise ' + pct(w.noise_score) + ' · Perf ' + pct(w.performance_score) +
        ' · Rel ' + pct(w.reliability_score) + ' · Val ' + pct(w.value_score);
    }
  }

  function renderActiveFilterTags() {
    activeFilterBar.replaceChildren();
    const sortLabels = { weighted: 'Sort: Weighted', overall: 'Sort: Overall', price_asc: 'Sort: Price ↑' };
    activeFilterBar.append(tag(sortLabels[filters.sort_by] || 'Sort: Weighted'));
    if (filters.max_price_usd !== '') activeFilterBar.append(tag('Max $' + filters.max_price_usd));
    if (filters.max_noise_db_high !== '') activeFilterBar.append(tag('Max ' + filters.max_noise_db_high + ' dB'));
    if (filters.pick_status) activeFilterBar.append(tag(PICK_LABELS[filters.pick_status] || filters.pick_status));
    if (filters.require_feature) activeFilterBar.append(tag('Feature: ' + featureLabel(filters.require_feature)));
    if (filters.exclude_dismissed) activeFilterBar.append(tag('Hiding dismissed'));
  }

  function renderList() {
    const currentCat = CATEGORIES.find(c => c[0] === section) || CATEGORIES[0];
    sectionTitleEl.textContent = currentCat[1];
    const shortlistIds = new Set(shortlist.map(s => s.product_id));
    const dismissedIds = new Set(dismissed.map(d => d.product_id));

    let shown = visibleProducts.slice();
    if (section === 'shortlist') shown = shown.filter(p => shortlistIds.has(p.id));
    else if (section === 'dismissed') shown = shown.filter(p => dismissedIds.has(p.id));

    sectionCountEl.textContent = String(shown.length);
    renderActiveFilterTags();
    recordsEl.replaceChildren();

    if (!shown.length) {
      recordsEl.append(
        el(
          'div',
          { class: 'empty' },
          el('h3', {}, 'No tested products match'),
          el('p', {}, 'Clear search terms or relax price, noise, or category filters to see recommendations.')
        )
      );
      return shown;
    }

    for (const p of shown) {
      const isShortlisted = shortlistIds.has(p.id);
      const isDismissed = dismissedIds.has(p.id);
      const isCompared = compareIds.includes(p.id);

      const checkbox = el('input', {
        type: 'checkbox',
        'aria-label': 'Compare ' + p.name,
        checked: isCompared ? 'checked' : false,
        onchange: () => {
          if (checkbox.checked) {
            if (compareIds.length >= 4) {
              checkbox.checked = false;
              showError(Error('Select up to 4 products for side-by-side comparison.'));
              return;
            }
            if (!compareIds.includes(p.id)) compareIds.push(p.id);
          } else {
            compareIds = compareIds.filter(id => id !== p.id);
          }
          renderSidebar();
        },
      });

      const badges = [];
      if (p.pick_status && p.pick_status !== 'none') badges.push(tag(PICK_LABELS[p.pick_status] || p.pick_status));
      if (isShortlisted) badges.push(tag('Shortlisted'));
      if (isDismissed) badges.push(tag('Dismissed'));

      const recordBtn = el(
        'button',
        {
          type: 'button',
          class: 'record',
          'data-record-id': p.id,
          'aria-pressed': String(p.id === selectedId && !compareResult),
          onclick: () => {
            compareResult = null;
            selectProduct(p.id).catch(showError);
          },
        },
        el(
          'div',
          { class: 'row-top' },
          el('strong', {}, CATEGORY_LABELS[p.category] || p.category),
          el('time', {}, fmtPrice(p.price_usd) + fmtNoiseShort(p.metrics?.measured_noise_db_high))
        ),
        el('span', { class: 'record-title' }, p.name),
        el(
          'span',
          { class: 'record-subtitle' },
          'Weighted ' + Number(p.weighted_score).toFixed(2) + ' / 10 · Overall ' + Number(p.metrics.overall_score).toFixed(1) + ' · Noise ' + Number(p.metrics.noise_score).toFixed(1)
        ),
        badges.length ? el('div', { class: 'row-bottom' }, badges) : null
      );

      recordsEl.append(el('div', { class: 'task-row' + (isDismissed ? ' completed' : '') }, checkbox, recordBtn));
    }
    return shown;
  }

  function openPreviewModal(title, bytes, mime) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const previewDlg = el(
      'dialog',
      { class: 'media-preview', 'aria-label': title },
      el('h2', {}, title),
      el('img', { src: url, alt: title }),
      el('button', { type: 'button', onclick: () => previewDlg.close() }, 'Close preview')
    );
    previewDlg.addEventListener('close', () => {
      URL.revokeObjectURL(url);
      previewDlg.remove();
    });
    document.body.append(previewDlg);
    previewDlg.showModal();
  }

  async function renderProductCharts(product, container) {
    if (!product.asset_ids?.length || !hasTool(TOOLS.assetRead)) return;
    const sectionEl = el('section', { class: 'attachments', 'aria-label': 'Lab measurement charts' });
    sectionEl.append(el('h3', {}, 'Lab measurement charts (' + product.asset_ids.length + ')'));
    const grid = el('div', { class: 'attachment-grid' });
    sectionEl.append(grid);
    container.append(sectionEl);

    for (const assetId of product.asset_ids) {
      const statusSmall = el('small', {}, 'Loading verified lab chart…');
      const card = el('div', { class: 'media-preview' }, statusSmall);
      grid.append(card);
      try {
        const res = await call(TOOLS.assetRead, { product_id: product.id, asset_id: assetId });
        if (!sectionEl.isConnected) return;
        const file = res.file;
        const bytes = decodeBase64(file.base64);
        const url = URL.createObjectURL(new Blob([bytes], { type: file.mime_type || 'image/png' }));
        activeObjectUrls.push(url);
        const img = el('img', { src: url, alt: product.name + ' lab test chart (' + (file.filename || assetId) + ')' });
        const actions = el(
          'div',
          { class: 'actions' },
          el('button', { type: 'button', onclick: () => openPreviewModal(product.name + ' — ' + (file.filename || assetId), bytes, file.mime_type || 'image/png') }, 'Enlarge chart'),
          el('button', { type: 'button', onclick: () => download(file.filename || assetId + '.png', file.mime_type || 'image/png', bytes) }, 'Download PNG')
        );
        card.replaceChildren(img, el('small', {}, (file.filename || assetId) + ' · ' + file.mime_type), actions);
      } catch (err) {
        statusSmall.textContent = 'Chart unavailable: ' + err.message;
        card.classList.add('unavailable');
      }
    }
  }

  async function selectProduct(productId) {
    const ticket = ++selectionTicket;
    setLoading(true);
    try {
      const res = await call(TOOLS.reviewGet, { product_id: productId });
      if (ticket !== selectionTicket) return;
      version = res.version;
      selectedId = productId;
      selectedDetail = res;
      sessionStorage.setItem('benchguide-selected', productId);
      detailEl.dataset.selectedId = productId;
      for (const b of recordsEl.querySelectorAll('[data-record-id]')) {
        b.setAttribute('aria-pressed', String(b.dataset.recordId === productId));
      }

      revokeChartUrls();
      const p = res.product;
      const savedEntry = shortlist.find(s => s.product_id === p.id);
      const dismissedEntry = dismissed.find(d => d.product_id === p.id);

      const actionBar = el('div', { class: 'actions' });
      if (hasTool(TOOLS.shortlistSave)) {
        actionBar.append(
          el('button', { type: 'button', onclick: () => openSaveShortlistDialog(p, savedEntry) }, savedEntry ? 'Edit shortlist note' : 'Save to shortlist')
        );
      }
      if (savedEntry && hasTool(TOOLS.shortlistRemove)) {
        actionBar.append(
          el('button', { type: 'button', onclick: () => openRemoveShortlistDialog(p) }, 'Remove from shortlist')
        );
      }
      if (hasTool(TOOLS.shortlistDismiss)) {
        actionBar.append(
          el('button', { type: 'button', onclick: () => openDismissDialog(p, dismissedEntry) }, dismissedEntry ? 'Update dismissal' : 'Dismiss product')
        );
      }
      if (hasTool(TOOLS.compareMatrix)) {
        const peer = allProducts.find(x => x.category === p.category && x.id !== p.id);
        if (peer) {
          actionBar.append(
            el('button', {
              type: 'button',
              onclick: () => {
                compareIds = [p.id, peer.id];
                renderSidebar();
                renderList();
                runComparison().catch(showError);
              },
            }, 'Quick compare in category')
          );
        }
      }

      const tagsEl = el(
        'div',
        { class: 'tags' },
        tag(PICK_LABELS[p.pick_status] || p.pick_status),
        savedEntry ? tag('Shortlisted') : null,
        dismissedEntry ? tag('Dismissed') : null,
        ...(p.features || []).map(f => tag(featureLabel(f)))
      );

      const revList = el('section', { 'aria-label': 'Test revision history' }, el('h3', {}, 'Test revision history (' + p.revisions.length + ')'));
      for (const rev of p.revisions) {
        revList.append(
          el(
            'div',
            { class: 'version-entry' },
            el('span', { class: 'version-number' }, revLabel(rev.revision_id)),
            el('div', {}, el('strong', {}, (PICK_LABELS[rev.pick_status] || rev.pick_status) + ' — ' + rev.summary), el('small', {}, time(rev.published_at)))
          )
        );
      }

      const chartSlot = el('div', { class: 'chart-slot' });

      const article = el(
        'article',
        { class: 'task-reader' },
        el('span', { class: 'kicker' }, (CATEGORY_LABELS[p.category] || p.category) + ' · Updated ' + date(p.updated_at)),
        el('h2', {}, p.name),
        tagsEl,
        textBlock(p.summary),
        chartSlot,
        el('h3', {}, 'Lab test scores & specifications'),
        metadata('Weighted score', Number(res.weighted_score).toFixed(2) + ' / 10 (your profile)'),
        metadata('Overall lab score', Number(p.metrics.overall_score).toFixed(1) + ' / 10'),
        metadata('Performance', Number(p.metrics.performance_score).toFixed(1) + ' / 10'),
        metadata('Acoustic / Noise', Number(p.metrics.noise_score).toFixed(1) + ' / 10 (' + fmtNoise(p.metrics.measured_noise_db_high) + ')'),
        metadata('Reliability', Number(p.metrics.reliability_score).toFixed(1) + ' / 10'),
        metadata('Value', Number(p.metrics.value_score).toFixed(1) + ' / 10'),
        metadata('List price', fmtPrice(p.price_usd)),
        savedEntry ? metadata('Shortlist note', savedEntry.note || '(Saved without note)') : null,
        dismissedEntry ? metadata('Dismissal reason', dismissedEntry.reason) : null,
        revList
      );

      detailEl.replaceChildren(el('div', { class: 'detail-actions' }, actionBar), article);
      await renderProductCharts(p, chartSlot);
    } finally {
      if (ticket === selectionTicket) setLoading(false);
    }
  }

  async function runComparison() {
    if (compareIds.length < 2 || compareIds.length > 4) {
      throw Error('Select between 2 and 4 products to compare side by side.');
    }
    setLoading(true);
    try {
      const res = await call(TOOLS.compareMatrix, { product_ids: compareIds });
      version = res.version;
      compareResult = res;
      detailEl.dataset.selectedId = 'compare-matrix';
      for (const b of recordsEl.querySelectorAll('[data-record-id]')) b.setAttribute('aria-pressed', 'false');

      const winner = res.rows.find(r => r.product_id === res.winner_id);
      const backBtn = el(
        'button',
        {
          type: 'button',
          onclick: () => {
            compareResult = null;
            if (selectedId) selectProduct(selectedId).catch(showError);
          },
        },
        'Back to product review'
      );

      const cards = res.rows.map(row => {
        const isWinner = row.product_id === res.winner_id;
        return el(
          'section',
          { class: 'query-result', 'data-compare-id': row.product_id },
          el('span', { class: 'kicker' }, isWinner ? 'Weighted Profile Winner' : (CATEGORY_LABELS[row.category] || row.category)),
          el('h3', {}, row.name + (isWinner ? ' ★' : '')),
          el('div', { class: 'tags' }, tag(PICK_LABELS[row.pick_status] || row.pick_status), tag(fmtPrice(row.price_usd))),
          metadata('Weighted score', Number(row.weighted_score).toFixed(2) + ' / 10'),
          metadata('Overall score', Number(row.metrics.overall_score).toFixed(1) + ' / 10'),
          metadata('Noise score / dB', Number(row.metrics.noise_score).toFixed(1) + ' / 10 (' + fmtNoise(row.metrics.measured_noise_db_high) + ')'),
          metadata('Performance', Number(row.metrics.performance_score).toFixed(1) + ' / 10'),
          metadata('Reliability', Number(row.metrics.reliability_score).toFixed(1) + ' / 10'),
          metadata('Value', Number(row.metrics.value_score).toFixed(1) + ' / 10'),
          metadata('Features', (row.features || []).map(featureLabel).join(', ') || '—'),
          el('div', { class: 'reader-footer' }, el('button', {
            type: 'button',
            onclick: () => {
              compareResult = null;
              selectProduct(row.product_id).catch(showError);
            },
          }, 'Open full lab review'))
        );
      });

      const article = el(
        'article',
        {},
        el('span', { class: 'kicker' }, 'Side-by-side Lab Comparison'),
        el('h2', {}, 'Comparing ' + res.rows.length + ' products'),
        textBlock('Ranked by your household priority weights. Winner: ' + (winner ? winner.name + ' (' + Number(winner.weighted_score).toFixed(2) + ' / 10)' : res.winner_id) + '.'),
        ...cards
      );

      detailEl.replaceChildren(el('div', { class: 'detail-actions' }, el('div', { class: 'actions' }, backBtn)), article);
      showStatus('Compared ' + res.rows.length + ' products.');
    } finally {
      setLoading(false);
    }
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

  function openFilterDialog() {
    openModal({
      operation: 'benchguide.filters',
      title: 'Filter & Sort Catalog',
      submitLabel: 'Apply filters',
      buildFields: root => {
        const sortSel = el(
          'select',
          { 'data-field': 'sort_by' },
          el('option', { value: 'weighted' }, 'Weighted score (your profile)'),
          el('option', { value: 'overall' }, 'Overall lab score'),
          el('option', { value: 'price_asc' }, 'Price: low to high')
        );
        sortSel.value = filters.sort_by;

        const pickSel = el(
          'select',
          { 'data-field': 'pick_status' },
          el('option', { value: '' }, 'Any editorial status'),
          ...Object.entries(PICK_LABELS).map(([k, v]) => el('option', { value: k }, v))
        );
        pickSel.value = filters.pick_status;

        const maxPrice = el('input', { type: 'number', min: '0', step: '1', 'data-field': 'max_price_usd', value: filters.max_price_usd });
        const maxNoise = el('input', { type: 'number', min: '0', max: '120', step: '1', 'data-field': 'max_noise_db_high', value: filters.max_noise_db_high });
        const reqFeat = el('input', { type: 'text', placeholder: 'e.g. hepa_h13 or multipoint_bluetooth', 'data-field': 'require_feature', value: filters.require_feature });
        const exclSel = el(
          'select',
          { 'data-field': 'exclude_dismissed' },
          el('option', { value: 'false' }, 'Show dismissed products'),
          el('option', { value: 'true' }, 'Hide dismissed products')
        );
        exclSel.value = String(filters.exclude_dismissed);

        const resetBtn = el('button', {
          type: 'button',
          onclick: () => {
            sortSel.value = 'weighted';
            pickSel.value = '';
            maxPrice.value = '';
            maxNoise.value = '';
            reqFeat.value = '';
            exclSel.value = 'false';
          },
        }, 'Reset all filters');

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Sort order'), sortSel),
          el('label', { class: 'field' }, el('span', {}, 'Editorial pick status'), pickSel),
          el('label', { class: 'field' }, el('span', {}, 'Maximum price (USD)'), maxPrice),
          el('label', { class: 'field' }, el('span', {}, 'Maximum High-mode noise (dB)'), maxNoise),
          el('label', { class: 'field' }, el('span', {}, 'Required feature tag'), reqFeat),
          el('label', { class: 'field' }, el('span', {}, 'Dismissed products'), exclSel),
          resetBtn
        );
        return () => ({
          sort_by: sortSel.value,
          pick_status: pickSel.value,
          max_price_usd: maxPrice.value.trim(),
          max_noise_db_high: maxNoise.value.trim(),
          require_feature: reqFeat.value.trim(),
          exclude_dismissed: exclSel.value === 'true',
        });
      },
      onSubmit: async vals => {
        filters = vals;
        compareResult = null;
        await refresh();
        showStatus('Catalog filters updated.');
      },
    });
  }

  function openWeightsDialog() {
    const w = profile?.weights || { noise_score: 0.25, performance_score: 0.25, reliability_score: 0.25, value_score: 0.25 };
    const c = profile?.constraints || { max_noise_db_high: null, max_price_usd: null, required_features: [] };
    openModal({
      operation: TOOLS.profileSet,
      title: 'Household Priority Weights',
      submitLabel: 'Save profile',
      buildFields: root => {
        const noiseIn = el('input', { type: 'number', min: '0', max: '1', step: '0.05', required: true, 'data-field': 'weights.noise_score', value: String(w.noise_score) });
        const perfIn = el('input', { type: 'number', min: '0', max: '1', step: '0.05', required: true, 'data-field': 'weights.performance_score', value: String(w.performance_score) });
        const relIn = el('input', { type: 'number', min: '0', max: '1', step: '0.05', required: true, 'data-field': 'weights.reliability_score', value: String(w.reliability_score) });
        const valIn = el('input', { type: 'number', min: '0', max: '1', step: '0.05', required: true, 'data-field': 'weights.value_score', value: String(w.value_score) });
        const maxNoiseIn = el('input', { type: 'number', min: '0', max: '120', step: '1', 'data-field': 'constraints.max_noise_db_high', value: c.max_noise_db_high ?? '' });
        const maxPriceIn = el('input', { type: 'number', min: '0', step: '1', 'data-field': 'constraints.max_price_usd', value: c.max_price_usd ?? '' });
        const featIn = el('input', { type: 'text', placeholder: 'Comma-separated tags (optional)', 'data-field': 'constraints.required_features', value: (c.required_features || []).join(', ') });

        root.append(
          el('p', {}, 'Weights are automatically normalized to sum to 100%. At least one weight must be greater than 0.'),
          el('label', { class: 'field' }, el('span', {}, 'Noise / Quietness weight (0–1)'), noiseIn),
          el('label', { class: 'field' }, el('span', {}, 'Performance weight (0–1)'), perfIn),
          el('label', { class: 'field' }, el('span', {}, 'Reliability weight (0–1)'), relIn),
          el('label', { class: 'field' }, el('span', {}, 'Value weight (0–1)'), valIn),
          el('label', { class: 'field' }, el('span', {}, 'Hard noise ceiling (dB, optional)'), maxNoiseIn),
          el('label', { class: 'field' }, el('span', {}, 'Hard price cap (USD, optional)'), maxPriceIn),
          el('label', { class: 'field' }, el('span', {}, 'Required features (optional)'), featIn)
        );
        return () => ({
          weights: {
            noise_score: Number(noiseIn.value),
            performance_score: Number(perfIn.value),
            reliability_score: Number(relIn.value),
            value_score: Number(valIn.value),
          },
          constraints: {
            max_noise_db_high: maxNoiseIn.value.trim() === '' ? null : Number(maxNoiseIn.value),
            max_price_usd: maxPriceIn.value.trim() === '' ? null : Number(maxPriceIn.value),
            required_features: featIn.value.split(',').map(s => s.trim()).filter(Boolean),
          },
        });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.profileSet, {
          weights: vals.weights,
          constraints: vals.constraints,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refresh(selectedId);
        showStatus('Household priority weights saved and catalog re-ranked.');
      },
    });
  }

  function openSaveShortlistDialog(product, existing) {
    openModal({
      operation: TOOLS.shortlistSave,
      title: existing ? 'Edit Shortlist Note' : 'Save to Shortlist',
      submitLabel: 'Save to shortlist',
      buildFields: root => {
        const noteIn = el('textarea', {
          rows: '4',
          maxlength: '300',
          placeholder: 'Optional note (e.g. Fits bedroom noise ceiling and $300 budget)',
          'data-field': 'note',
        });
        noteIn.value = existing?.note || '';
        root.append(
          el('p', {}, 'Product: ' + product.name + ' (' + fmtPrice(product.price_usd) + ')'),
          el('label', { class: 'field' }, el('span', {}, 'Shortlist note'), noteIn)
        );
        return () => ({ product_id: product.id, note: noteIn.value });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shortlistSave, {
          product_id: vals.product_id,
          note: vals.note,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refresh(product.id);
        showStatus('Saved ' + product.name + ' to shortlist.');
      },
    });
  }

  function openRemoveShortlistDialog(product) {
    openModal({
      operation: TOOLS.shortlistRemove,
      title: 'Remove from Shortlist',
      submitLabel: 'Remove',
      buildFields: root => {
        root.append(el('p', {}, 'Remove “' + product.name + '” from your saved shortlist?'));
        return () => ({ product_id: product.id });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shortlistRemove, {
          product_id: vals.product_id,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refresh(product.id);
        showStatus('Removed ' + product.name + ' from shortlist.');
      },
    });
  }

  function openDismissDialog(product, existing) {
    openModal({
      operation: TOOLS.shortlistDismiss,
      title: 'Dismiss Product',
      submitLabel: 'Dismiss product',
      buildFields: root => {
        const reasonIn = el('textarea', {
          rows: '3',
          required: true,
          maxlength: '240',
          placeholder: 'Why is this model unsuitable? (e.g. Exceeds 58 dB bedroom noise ceiling)',
          'data-field': 'reason',
        });
        reasonIn.value = existing?.reason || '';
        root.append(
          el('p', {}, 'Dismissing “' + product.name + '” also removes it from your shortlist if saved.'),
          el('label', { class: 'field' }, el('span', {}, 'Dismissal reason *'), reasonIn)
        );
        return () => ({ product_id: product.id, reason: reasonIn.value.trim() });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shortlistDismiss, {
          product_id: vals.product_id,
          reason: vals.reason,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refresh(product.id);
        showStatus('Dismissed ' + product.name + '.');
      },
    });
  }

  async function refresh(preferredId = selectedId) {
    const ticket = ++refreshTicket;
    setLoading(true);
    try {
      const discovered = await request('/api/tools');
      tools = discovered.tools || [];

      const [allRes, filteredRes, profRes, listRes] = await Promise.all([
        call(TOOLS.search, { sort_by: filters.sort_by || 'weighted' }),
        call(TOOLS.search, buildSearchArgs()),
        call(TOOLS.profileGet, {}),
        call(TOOLS.shortlistList, {}),
      ]);
      if (ticket !== refreshTicket) return;

      allProducts = allRes.items || [];
      visibleProducts = filteredRes.items || [];
      profile = profRes.profile;
      shortlist = listRes.shortlist || [];
      dismissed = listRes.dismissed || [];
      version = listRes.version;

      renderSidebar();
      const shown = renderList();
      if (compareResult && compareIds.length >= 2) {
        await runComparison();
      } else {
        const pick = shown.find(p => p.id === preferredId) || shown[0];
        if (pick) {
          await selectProduct(pick.id);
        } else {
          selectedId = null;
          selectedDetail = null;
          detailEl.removeAttribute('data-selected-id');
          detailEl.replaceChildren(
            el('div', { class: 'empty' }, el('h3', {}, 'No product selected'), el('p', {}, 'Choose a product from the catalog or clear your active filters.'))
          );
        }
      }
      showStatus('Connected · ' + allProducts.length + ' lab-tested products synced');
    } finally {
      if (ticket === refreshTicket) setLoading(false);
    }
  }

  searchInput.addEventListener('input', () => {
    compareResult = null;
    refresh().catch(showError);
  });

  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname);
      ({ csrf } = await request('/session', 'POST', { token }));
    } else {
      ({ csrf } = await request('/session'));
    }
    await refresh(selectedId);
  } catch (err) {
    showError(err);
  }
}

startBenchGuide();
