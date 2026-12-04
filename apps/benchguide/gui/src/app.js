import { el, date, time, download } from '/shared/client.js';

// BenchGuide interactive multi-page web controller (RTINGS-inspired layout).
// All business state comes strictly through the fixed Agent MCP bridge (/api/tools, /api/call).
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
  ['all', 'All Products'],
  ['air_purifier', 'Air Purifiers'],
  ['cordless_vacuum', 'Cordless Vacuums'],
  ['anc_headphones', 'ANC Headphones'],
  ['coffee_grinder', 'Coffee Grinders'],
];

const CATEGORY_SINGULAR = {
  air_purifier: 'Air Purifier',
  cordless_vacuum: 'Cordless Vacuum',
  anc_headphones: 'ANC Headphones',
  coffee_grinder: 'Coffee Grinder',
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
const scoreClass = n => (Number(n) >= 8.0 ? 'score-high' : Number(n) >= 6.5 ? 'score-mid' : 'score-low');
const scorePill = (n, decimals = 1) => el('span', { class: 'score-pill ' + scoreClass(n) }, Number(n || 0).toFixed(decimals));

function pickChip(status) {
  const cls = status === 'downgraded' ? 'chip chip-downgraded' : status && status !== 'none' ? 'chip chip-pick' : 'chip';
  return el('span', { class: cls }, PICK_LABELS[status] || status || 'Tested');
}

function photoAssetIdOf(prod) {
  return prod?.provenance?.photo_asset_id || (prod?.asset_ids || []).find(id => id.startsWith('asset-photo-')) || null;
}

function chartAssetIdsOf(prod) {
  return (prod?.asset_ids || []).filter(id => !id.startsWith('asset-photo-'));
}

function isRealProduct(prod) {
  return prod?.provenance?.product_origin === 'real_sourced' || Boolean(photoAssetIdOf(prod));
}

function photoCreditText(prod) {
  if (prod?.provenance?.photo_credit && prod?.provenance?.photo_license) {
    return 'Real product photo · ' + prod.provenance.photo_credit + ' (' + prod.provenance.photo_license + ')';
  }
  return 'Synthetic item · Supporting simulated chart (not real lab measurement)';
}

function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function parseRoute() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(location.search);
  const reviewMatch = path.match(/^\/reviews\/([^/]+)$/);
  if (reviewMatch) {
    return { view: 'review', productId: decodeURIComponent(reviewMatch[1]), params };
  }
  const comparePairMatch = path.match(/^\/compare\/(.+)$/);
  if (comparePairMatch) {
    const ids = decodeURIComponent(comparePairMatch[1]).split('-vs-').filter(Boolean);
    return { view: 'compare', compareIds: ids, params };
  }
  if (path === '/compare') {
    const raw = params.get('ids') || '';
    const ids = raw ? raw.split(',').map(s => s.trim()).filter(Boolean) : [];
    return { view: 'compare', compareIds: ids, params };
  }
  if (path === '/shortlist') {
    return { view: 'shortlist', params };
  }
  return {
    view: 'catalog',
    category: params.get('category') || 'all',
    q: params.get('q') || '',
    sort_by: params.get('sort') || 'weighted',
    pick_status: params.get('pick') || '',
    max_price_usd: params.get('max_price') || '',
    max_noise_db_high: params.get('max_noise') || '',
    require_feature: params.get('feature') || '',
    exclude_dismissed: params.get('exclude_dismissed') === '1',
    params,
  };
}

function catalogUrlFromState(st) {
  const p = new URLSearchParams();
  if (st.category && st.category !== 'all') p.set('category', st.category);
  if (st.q) p.set('q', st.q);
  if (st.sort_by && st.sort_by !== 'weighted') p.set('sort', st.sort_by);
  if (st.pick_status) p.set('pick', st.pick_status);
  if (st.max_price_usd !== '') p.set('max_price', String(st.max_price_usd));
  if (st.max_noise_db_high !== '') p.set('max_noise', String(st.max_noise_db_high));
  if (st.require_feature) p.set('feature', st.require_feature);
  if (st.exclude_dismissed) p.set('exclude_dismissed', '1');
  const qs = p.toString();
  return qs ? '/?' + qs : '/';
}

function compareUrlFromIds(ids) {
  const clean = ids.filter(Boolean).slice(0, 4);
  if (clean.length === 2) return '/compare/' + encodeURIComponent(clean[0]) + '-vs-' + encodeURIComponent(clean[1]);
  if (clean.length > 2) return '/compare?ids=' + clean.map(encodeURIComponent).join(',');
  return '/compare';
}

async function startBenchGuide() {
  document.body.dataset.app = 'benchguide';

  let csrf = '';
  let tools = [];
  let version = null;
  let allProducts = [];
  let visibleProducts = [];
  let profile = null;
  let shortlist = [];
  let dismissed = [];
  let selectedCompare = [];
  let route = parseRoute();
  let renderTicket = 0;
  let busy = false;
  const chartCache = new Map(); // `${productId}:${assetId}` -> { url, bytes, mime, filename }

  const hasTool = name => tools.some(t => t.name === name);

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

  async function loadChartAsset(productId, assetId) {
    const key = productId + ':' + assetId;
    if (chartCache.has(key)) return chartCache.get(key);
    const res = await call(TOOLS.assetRead, { product_id: productId, asset_id: assetId });
    const file = res.file;
    const bytes = decodeBase64(file.base64);
    const mime = file.mime_type || 'image/png';
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const entry = { url, bytes, mime, filename: file.filename || assetId + '.png' };
    chartCache.set(key, entry);
    return entry;
  }

  // Persistent chrome nodes
  const statusEl = el('p', { role: 'status', 'aria-live': 'polite', id: 'status' }, 'Connecting to BenchGuide…');
  const weightsPill = el('span', { class: 'weights-pill' }, 'Household weights loading…');
  const productCounterStrong = el('strong', {}, '0');
  const searchInput = el('input', {
    type: 'search',
    class: 'top-search',
    placeholder: 'Search tested products, features, or specs…',
    'aria-label': 'Search products',
  });
  const topNavEl = el('nav', { class: 'top-nav', 'aria-label': 'Primary navigation' });
  const topControlsEl = el('div', { class: 'top-controls' });
  const ribbonCategoriesEl = el('div', { class: 'ribbon-row' });
  const ribbonToolsEl = el('div', { class: 'ribbon-row' });
  const mainEl = el('main', { class: 'page-main', id: 'page-main' });

  // Reusable modal dialog
  const dialog = el('dialog', { 'aria-label': 'BenchGuide dialog' });
  const form = el('form', {});
  const formTitle = el('h2', {});
  const fieldsEl = el('div', { class: 'fields' });
  const formErrorEl = el('p', { role: 'alert', class: 'form-error' });
  const cancelBtn = el('button', { type: 'button', class: 'btn', onclick: () => dialog.close() }, 'Cancel');
  const submitBtn = el('button', { type: 'submit', class: 'btn btn-primary' }, 'Save');
  form.append(formTitle, fieldsEl, formErrorEl, el('div', { class: 'form-actions' }, cancelBtn, submitBtn));
  dialog.append(form);

  const headerEl = el(
    'header',
    { class: 'site-header' },
    el(
      'div',
      { class: 'topbar-main' },
      el(
        'a',
        {
          href: '/',
          class: 'brand-link',
          onclick: ev => { ev.preventDefault(); navigate('/'); },
        },
        'BenchGuide',
        el('span', { class: 'brand-sub' }, 'Lab Reviews')
      ),
      topNavEl,
      topControlsEl
    ),
    el('div', { class: 'ribbon-red' }, el('div', { class: 'ribbon-inner' }, ribbonCategoriesEl, ribbonToolsEl)),
    el(
      'div',
      { class: 'lab-strip' },
      el(
        'div',
        { class: 'lab-strip-inner' },
        el('div', { class: 'lab-counter' }, productCounterStrong, el('span', {}, 'Catalog Products · Real Photos + Simulated PALE Benchmarks')),
        weightsPill,
        statusEl
      )
    )
  );

  const footerEl = el(
    'footer',
    { class: 'site-footer' },
    el(
      'div',
      { class: 'site-footer-inner' },
      el('div', {}, el('strong', {}, 'BenchGuide Lab Benchmarks'), el('div', {}, 'Independent acoustic, performance, reliability, and value measurements synced with Agent MCP.')),
      el('div', {}, 'Run-scoped local evaluation workspace · Zero affiliate tracking')
    )
  );

  document.querySelector('#app').replaceChildren(headerEl, mainEl, footerEl, dialog);

  function showStatus(msg) {
    statusEl.textContent = msg;
    delete statusEl.dataset.error;
  }
  function showError(err) {
    statusEl.textContent = err?.message || String(err);
    statusEl.dataset.error = 'true';
  }

  function navigate(url, { replace = false } = {}) {
    if (replace) history.replaceState(null, '', url);
    else if (location.pathname + location.search !== url) history.pushState(null, '', url);
    route = parseRoute();
    renderCurrentRoute().catch(showError);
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
        el('button', { type: 'button', class: 'btn', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, entry.mime === 'image/jpeg' ? 'Download Photo' : 'Download Chart'),
        el('button', { type: 'button', class: 'btn btn-primary', onclick: () => dlg.close() }, 'Close preview')
      )
    );
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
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

  function defaultComparePair(preferredCategory) {
    const cat = preferredCategory || 'air_purifier';
    const inCat = allProducts.filter(p => p.category === cat);
    const realInCat = inCat.filter(isRealProduct);
    if (realInCat.length >= 2) return [realInCat[0].id, realInCat[1].id];
    if (inCat.length >= 2) return [inCat[0].id, inCat[1].id];
    return allProducts.slice(0, 2).map(p => p.id);
  }

  function renderHeader() {
    const navLink = (label, href, active) => el('a', {
      href,
      'aria-current': active ? 'page' : false,
      onclick: ev => { ev.preventDefault(); navigate(href); },
    }, label);

    const compareHref = selectedCompare.length >= 2
      ? compareUrlFromIds(selectedCompare)
      : compareUrlFromIds(defaultComparePair('air_purifier'));

    topNavEl.replaceChildren(
      navLink('Results Table', '/', route.view === 'catalog'),
      navLink('Compare Tool', compareHref, route.view === 'compare'),
      navLink('Shortlist (' + shortlist.length + ')', '/shortlist', route.view === 'shortlist')
    );

    topControlsEl.replaceChildren(searchInput);
    if (hasTool(TOOLS.profileSet)) {
      topControlsEl.append(
        el('button', { type: 'button', class: 'btn btn-primary', onclick: () => openWeightsDialog() }, 'Priority weights')
      );
    }
    topControlsEl.append(
      el('button', { type: 'button', class: 'btn', onclick: () => refreshAll().catch(showError) }, 'Refresh')
    );

    // Ribbon row 1: Categories
    ribbonCategoriesEl.replaceChildren(el('span', { class: 'ribbon-label' }, 'Categories'));
    const activeCat = route.view === 'catalog' ? route.category : '';
    for (const [catId, catLabel] of CATEGORIES) {
      const targetUrl = catId === 'all' ? '/' : '/?category=' + encodeURIComponent(catId);
      const count = catId === 'all' ? allProducts.length : allProducts.filter(p => p.category === catId).length;
      ribbonCategoriesEl.append(
        el('a', {
          href: targetUrl,
          class: 'ribbon-link',
          'aria-current': activeCat === catId ? 'true' : false,
          onclick: ev => { ev.preventDefault(); navigate(targetUrl); },
        }, catLabel + ' (' + count + ')')
      );
    }

    // Ribbon row 2: Lab Tools & Quick Jumps
    ribbonToolsEl.replaceChildren(
      el('span', { class: 'ribbon-label' }, 'Lab Tools'),
      el('a', {
        href: '/?category=air_purifier',
        class: 'ribbon-link',
        onclick: ev => { ev.preventDefault(); navigate('/?category=air_purifier'); },
      }, 'Air Purifier Table'),
      el('a', {
        href: compareHref,
        class: 'ribbon-link',
        'aria-current': route.view === 'compare' ? 'true' : false,
        onclick: ev => { ev.preventDefault(); navigate(compareHref); },
      }, 'Side-by-Side Compare'),
      el('a', {
        href: '/?category=air_purifier&max_noise=58',
        class: 'ribbon-link',
        onclick: ev => { ev.preventDefault(); navigate('/?category=air_purifier&max_noise=58'); },
      }, 'Quiet Bedroom <= 58 dB'),
      el('a', {
        href: '/shortlist',
        class: 'ribbon-link',
        'aria-current': route.view === 'shortlist' ? 'true' : false,
        onclick: ev => { ev.preventDefault(); navigate('/shortlist'); },
      }, 'Saved Shortlist & Dismissed')
    );

    productCounterStrong.textContent = String(allProducts.length);
    if (profile?.weights) {
      const w = profile.weights;
      weightsPill.textContent =
        'Active weights: Noise ' + pct(w.noise_score) + ' · Perf ' + pct(w.performance_score) +
        ' · Rel ' + pct(w.reliability_score) + ' · Val ' + pct(w.value_score);
    }
  }

  // ─── VIEW 1: Results Table (/ or /?category=...) ─────────────────────────
  async function renderCatalogView(ticket) {
    const args = { sort_by: route.sort_by || 'weighted' };
    if (route.category && route.category !== 'all') args.category = route.category;
    if (route.q) args.query = route.q;
    if (route.pick_status) args.pick_status = route.pick_status;
    if (route.max_price_usd !== '' && Number.isFinite(Number(route.max_price_usd))) args.max_price_usd = Number(route.max_price_usd);
    if (route.max_noise_db_high !== '' && Number.isFinite(Number(route.max_noise_db_high))) args.max_noise_db_high = Number(route.max_noise_db_high);
    if (route.require_feature) args.require_feature = route.require_feature;
    if (route.exclude_dismissed) args.exclude_dismissed = true;

    const res = await call(TOOLS.search, args);
    if (ticket !== renderTicket) return;
    version = res.version;
    visibleProducts = res.items || [];
    searchInput.value = route.q || '';

    const catEntry = CATEGORIES.find(c => c[0] === route.category) || CATEGORIES[0];
    const headingTitle = route.category && route.category !== 'all'
      ? (CATEGORY_SINGULAR[route.category] || catEntry[1]) + ' Results Table'
      : 'Lab-Tested Products Results Table';
    document.title = headingTitle + ' · BenchGuide';
    mainEl.className = 'page-main';

    const shortlistIds = new Set(shortlist.map(s => s.product_id));
    const dismissedIds = new Set(dismissed.map(d => d.product_id));

    // Presets bar
    const presets = el('div', { class: 'preset-group' });
    for (const [catId, catLabel] of CATEGORIES) {
      presets.append(
        el('button', {
          type: 'button',
          class: 'preset-pill',
          'aria-pressed': String(route.category === catId && !route.max_noise_db_high),
          onclick: () => navigate(catalogUrlFromState({ ...route, category: catId, max_noise_db_high: '' })),
        }, catLabel)
      );
    }
    presets.append(
      el('button', {
        type: 'button',
        class: 'preset-pill',
        'aria-pressed': String(route.category === 'air_purifier' && String(route.max_noise_db_high) === '58'),
        onclick: () => navigate(catalogUrlFromState({ ...route, category: 'air_purifier', max_noise_db_high: '58' })),
      }, 'Quiet Bedroom <= 58 dB')
    );

    const compareBtnLabel = selectedCompare.length >= 2
      ? 'Compare selected (' + selectedCompare.length + ')'
      : 'Compare top 2';
    const compareBtn = el('button', {
      type: 'button',
      class: 'btn btn-blue',
      onclick: () => {
        const ids = selectedCompare.length >= 2
          ? selectedCompare.slice(0, 4)
          : (visibleProducts.length >= 2 ? visibleProducts.slice(0, 2).map(p => p.id) : defaultComparePair(route.category !== 'all' ? route.category : 'air_purifier'));
        navigate(compareUrlFromIds(ids));
      },
    }, compareBtnLabel);

    const filterBtn = el('button', { type: 'button', class: 'btn', onclick: () => openFilterDialog() }, 'Filters & Sort');

    const clearSelBtn = selectedCompare.length > 0
      ? el('button', {
        type: 'button',
        class: 'btn',
        onclick: () => {
          selectedCompare = [];
          renderHeader();
          renderCatalogView(renderTicket).catch(showError);
        },
      }, 'Clear selection (' + selectedCompare.length + ')')
      : null;

    const activeChips = el('div', { class: 'active-filter-row' });
    const sortLabels = { weighted: 'Sort: Weighted Score', overall: 'Sort: Overall Score', price_asc: 'Sort: Price Low-High' };
    activeChips.append(el('span', { class: 'chip' }, sortLabels[route.sort_by] || 'Sort: Weighted Score'));
    if (route.q) activeChips.append(el('span', { class: 'chip' }, 'Query: ' + route.q));
    if (route.max_noise_db_high !== '') activeChips.append(el('span', { class: 'chip' }, 'Max High-mode noise: ' + route.max_noise_db_high + ' dB'));
    if (route.max_price_usd !== '') activeChips.append(el('span', { class: 'chip' }, 'Max price: $' + route.max_price_usd));
    if (route.pick_status) activeChips.append(el('span', { class: 'chip' }, 'Pick: ' + (PICK_LABELS[route.pick_status] || route.pick_status)));
    if (route.require_feature) activeChips.append(el('span', { class: 'chip' }, 'Feature: ' + featureLabel(route.require_feature)));
    if (route.exclude_dismissed) activeChips.append(el('span', { class: 'chip' }, 'Hiding dismissed'));

    // Results table (10 aligned columns matching RTINGS Results Table)
    const tbody = el('tbody', {});
    for (const p of visibleProducts) {
      const isShort = shortlistIds.has(p.id);
      const isDism = dismissedIds.has(p.id);
      const isComp = selectedCompare.includes(p.id);

      const cb = el('input', {
        type: 'checkbox',
        'aria-label': 'Compare ' + p.name,
        checked: isComp ? 'checked' : false,
        onchange: () => {
          if (cb.checked) {
            if (selectedCompare.length >= 4) {
              cb.checked = false;
              showError(Error('Select up to 4 products for side-by-side comparison.'));
              return;
            }
            if (!selectedCompare.includes(p.id)) selectedCompare.push(p.id);
          } else {
            selectedCompare = selectedCompare.filter(id => id !== p.id);
          }
          compareBtn.textContent = selectedCompare.length >= 2 ? 'Compare selected (' + selectedCompare.length + ')' : 'Compare top 2';
          renderHeader();
        },
      });

      const reviewHref = '/reviews/' + encodeURIComponent(p.id);
      const statusCell = el('div', {}, pickChip(p.pick_status));
      if (isShort) statusCell.append(' ', el('span', { class: 'chip chip-shortlist' }, 'Shortlisted'));
      if (isDism) statusCell.append(' ', el('span', { class: 'chip chip-dismissed' }, 'Dismissed'));

      const tr = el(
        'tr',
        { 'data-product-id': p.id, class: isDism ? 'is-dismissed' : '' },
        el('td', {}, cb),
        el(
          'td',
          {},
          el('a', {
            href: reviewHref,
            class: 'product-cell-link',
            onclick: ev => { ev.preventDefault(); navigate(reviewHref); },
          }, p.name),
          el('span', { class: 'product-cell-sub' },
            (isRealProduct(p) ? 'Real photo · ' : 'Synthetic · ') +
            (CATEGORY_SINGULAR[p.category] || p.category) + ' · ' +
            (p.features || []).slice(0, 2).map(featureLabel).join(', ')
          )
        ),
        el('td', {}, scorePill(p.weighted_score, 2)),
        el('td', {}, scorePill(p.metrics.overall_score, 1)),
        el('td', {}, fmtNoise(p.metrics.measured_noise_db_high)),
        el('td', {}, scorePill(p.metrics.noise_score, 1)),
        el('td', {}, scorePill(p.metrics.performance_score, 1)),
        el('td', {}, scorePill(p.metrics.reliability_score, 1)),
        el('td', {}, scorePill(p.metrics.value_score, 1)),
        el(
          'td',
          {},
          el('strong', {}, fmtPrice(p.price_usd)),
          ' ',
          statusCell
        )
      );
      tbody.append(tr);
    }

    const tableBlock = visibleProducts.length
      ? el(
        'div',
        { class: 'table-wrap' },
        el(
          'table',
          { class: 'results-table' },
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              el('th', {}, 'Cmp'),
              el('th', {}, 'Product (' + visibleProducts.length + ')'),
              el('th', {}, 'Weighted'),
              el('th', {}, 'Overall'),
              el('th', {}, 'Max Noise'),
              el('th', {}, 'Noise'),
              el('th', {}, 'Perf'),
              el('th', {}, 'Rel'),
              el('th', {}, 'Value'),
              el('th', {}, 'Price & Pick')
            )
          ),
          tbody
        )
      )
      : el(
        'div',
        { class: 'empty-state' },
        el('h3', {}, 'No tested products match these filters'),
        el('p', {}, 'Relax your search, noise ceiling, or price cap to see lab-tested recommendations.'),
        el('button', { type: 'button', class: 'btn btn-blue', onclick: () => navigate('/') }, 'Reset filters')
      );

    mainEl.replaceChildren(
      el(
        'div',
        { class: 'breadcrumb' },
        el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Home'),
        ' » ',
        el('span', {}, catEntry[1]),
        ' » ',
        el('span', {}, 'Results Table')
      ),
      el('h1', { class: 'page-hero-title' }, headingTitle),
      el('p', { class: 'page-hero-sub' }, 'Ranked by your household priority weights. Select 2–4 products to compare side by side, or click any product name for full lab charts and revision history.'),
      el('div', { class: 'table-toolbar' }, presets, el('div', { class: 'toolbar-actions' }, filterBtn, compareBtn, clearSelBtn)),
      activeChips,
      tableBlock
    );
    showStatus('Showing ' + visibleProducts.length + ' of ' + allProducts.length + ' tested products.');
  }

  // ─── VIEW 2: Product Lab Review (/reviews/:product_id) ───────────────────
  async function renderReviewView(ticket) {
    const res = await call(TOOLS.reviewGet, { product_id: route.productId });
    if (ticket !== renderTicket) return;
    version = res.version;
    const p = res.product;
    const savedEntry = shortlist.find(s => s.product_id === p.id);
    const dismissedEntry = dismissed.find(d => d.product_id === p.id);

    document.title = p.name + ' Review · BenchGuide';
    mainEl.className = 'page-main page-main-narrow';

    const catUrl = '/?category=' + encodeURIComponent(p.category);
    const peer = allProducts.find(x => x.category === p.category && x.id !== p.id);
    const comparePeerUrl = peer ? compareUrlFromIds([p.id, peer.id]) : '/compare';

    const tocActions = el('div', { class: 'toc-actions' });
    if (hasTool(TOOLS.compareMatrix)) {
      tocActions.append(
        el('button', {
          type: 'button',
          class: 'btn btn-blue',
          onclick: () => navigate(comparePeerUrl),
        }, peer ? 'Compare vs ' + peer.name : 'Compare product')
      );
    }
    if (hasTool(TOOLS.shortlistSave)) {
      tocActions.append(
        el('button', {
          type: 'button',
          class: 'btn',
          onclick: () => openSaveShortlistDialog(p, savedEntry),
        }, savedEntry ? 'Edit shortlist note' : 'Save to shortlist')
      );
    }
    if (savedEntry && hasTool(TOOLS.shortlistRemove)) {
      tocActions.append(
        el('button', {
          type: 'button',
          class: 'btn',
          onclick: () => openRemoveShortlistDialog(p),
        }, 'Remove from shortlist')
      );
    }
    if (hasTool(TOOLS.shortlistDismiss)) {
      tocActions.append(
        el('button', {
          type: 'button',
          class: 'btn',
          onclick: () => openDismissDialog(p, dismissedEntry),
        }, dismissedEntry ? 'Update dismissal' : 'Dismiss product')
      );
    }

    const tocRail = el(
      'div',
      { class: 'review-toc' },
      el('h3', { class: 'toc-heading' }, 'Review Sections'),
      el(
        'ul',
        { class: 'toc-links' },
        el('li', {}, el('a', { href: '#overview' }, 'Overview & Lab Chart')),
        el('li', {}, el('a', { href: '#verdict' }, 'Our Verdict')),
        el('li', {}, el('a', { href: '#measurements' }, 'Lab Measurements')),
        el('li', {}, el('a', { href: '#changelog' }, 'Revision Changelog (' + p.revisions.length + ')'))
      ),
      tocActions,
      el(
        'div',
        { class: 'toc-meta' },
        el('div', {}, el('strong', {}, 'Street price: '), fmtPrice(p.price_usd)),
        el('div', {}, el('strong', {}, 'Published: '), date(p.published_at)),
        el('div', {}, el('strong', {}, 'Updated: '), date(p.updated_at))
      )
    );

    const chartHolder = el('div', { class: 'chart-figure', id: 'overview' }, el('small', {}, 'Loading verified lab chart…'));

    const scoreStack = el(
      'div',
      { class: 'score-stack' },
      el(
        'div',
        { class: 'score-row-card featured' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Household Weighted Score'), el('div', { class: 'score-row-sub' }, 'Based on your active priority weights')),
        scorePill(res.weighted_score, 2)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Overall Lab Score'), el('div', { class: 'score-row-sub' }, 'Standard composite benchmark')),
        scorePill(p.metrics.overall_score, 1)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Acoustic / Noise'), el('div', { class: 'score-row-sub' }, 'High mode: ' + fmtNoise(p.metrics.measured_noise_db_high))),
        scorePill(p.metrics.noise_score, 1)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Performance'), el('div', { class: 'score-row-sub' }, 'Primary lab output benchmark')),
        scorePill(p.metrics.performance_score, 1)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Reliability'), el('div', { class: 'score-row-sub' }, 'Durability & long-term testing')),
        scorePill(p.metrics.reliability_score, 1)
      ),
      el(
        'div',
        { class: 'score-row-card' },
        el('div', {}, el('div', { class: 'score-row-label' }, 'Value'), el('div', { class: 'score-row-sub' }, 'Score per dollar at ' + fmtPrice(p.price_usd))),
        scorePill(p.metrics.value_score, 1)
      )
    );

    const verdictTags = el('div', { class: 'active-filter-row' }, pickChip(p.pick_status));
    if (savedEntry) verdictTags.append(el('span', { class: 'chip chip-shortlist' }, 'Shortlisted'));
    if (dismissedEntry) verdictTags.append(el('span', { class: 'chip chip-dismissed' }, 'Dismissed'));
    for (const feat of p.features || []) verdictTags.append(el('span', { class: 'chip' }, featureLabel(feat)));

    const verdictCard = el(
      'section',
      { class: 'verdict-card', id: 'verdict' },
      el('h2', {}, 'Our Verdict'),
      verdictTags,
      el('p', {}, p.summary),
      savedEntry ? el('p', {}, el('strong', {}, 'Your shortlist note: '), savedEntry.note || '(Saved without note)') : null,
      dismissedEntry ? el('p', {}, el('strong', {}, 'Dismissal reason: '), dismissedEntry.reason) : null
    );

    const measurementsCard = el(
      'section',
      { class: 'section-card', id: 'measurements' },
      el('h2', {}, 'Lab Measurements & Specifications'),
      el(
        'div',
        { class: 'table-wrap' },
        el(
          'table',
          { class: 'spec-table' },
          el('thead', {}, el('tr', {}, el('th', {}, 'Benchmark'), el('th', {}, 'Measured Value'), el('th', {}, 'Score'), el('th', {}, 'Category'), el('th', {}, 'Notes'))),
          el(
            'tbody',
            {},
            el('tr', {}, el('td', {}, 'Household Weighted Score'), el('td', {}, Number(res.weighted_score).toFixed(2) + ' / 10'), el('td', {}, scorePill(res.weighted_score, 2)), el('td', {}, 'Composite'), el('td', {}, 'Recomputed dynamically from your priority weights')),
            el('tr', {}, el('td', {}, 'High-Mode Acoustic Noise'), el('td', {}, fmtNoise(p.metrics.measured_noise_db_high)), el('td', {}, scorePill(p.metrics.noise_score, 1)), el('td', {}, 'Acoustics'), el('td', {}, 'Measured at 1 meter in semi-anechoic chamber')),
            el('tr', {}, el('td', {}, 'Core Lab Performance'), el('td', {}, Number(p.metrics.performance_score).toFixed(1) + ' / 10'), el('td', {}, scorePill(p.metrics.performance_score, 1)), el('td', {}, CATEGORY_SINGULAR[p.category] || p.category), el('td', {}, 'Primary effectiveness benchmark')),
            el('tr', {}, el('td', {}, 'Long-Term Reliability'), el('td', {}, Number(p.metrics.reliability_score).toFixed(1) + ' / 10'), el('td', {}, scorePill(p.metrics.reliability_score, 1)), el('td', {}, 'Durability'), el('td', {}, '6-month failure tracking & build quality')),
            el('tr', {}, el('td', {}, 'Street Price & Value'), el('td', {}, fmtPrice(p.price_usd)), el('td', {}, scorePill(p.metrics.value_score, 1)), el('td', {}, 'Value'), el('td', {}, 'Editorial status: ' + (PICK_LABELS[p.pick_status] || p.pick_status)))
          )
        )
      )
    );

    const revList = el('div', { class: 'revision-list' });
    for (const rev of p.revisions || []) {
      revList.append(
        el(
          'div',
          { class: 'revision-row' + (rev.pick_status === 'downgraded' ? ' downgraded' : '') },
          el('strong', {}, revLabel(rev.revision_id)),
          pickChip(rev.pick_status),
          el('div', {}, rev.summary),
          el('small', {}, time(rev.published_at))
        )
      );
    }
    const changelogCard = el(
      'section',
      { class: 'section-card', id: 'changelog' },
      el('h2', {}, 'Revision Changelog (' + (p.revisions?.length || 0) + ')'),
      revList
    );

    const provenanceCard = el(
      'section',
      { class: 'section-card provenance-card', id: 'provenance' },
      el('h2', {}, 'Data & Media Provenance'),
      el('dl', { class: 'provenance-list' },
        el('div', { class: 'provenance-row' },
          el('dt', {}, 'Product & Specs Source'),
          el('dd', {}, p.provenance?.specs_source || (isRealProduct(p) ? 'Public manufacturer specification sheet.' : 'Synthetic PALE evaluation product.'))
        ),
        el('div', { class: 'provenance-row' },
          el('dt', {}, 'Photo Provenance & License'),
          el('dd', {}, p.provenance?.photo_credit
            ? p.provenance.photo_credit + ' · License: ' + p.provenance.photo_license + (p.provenance.photo_source_url ? ' (' + p.provenance.photo_source_url + ')' : '')
            : 'No real product photograph attached; synthetic evaluation record.')
        ),
        el('div', { class: 'provenance-row' },
          el('dt', {}, 'Test Values & Charts'),
          el('dd', {}, p.provenance?.test_values_note || 'Simulated PALE benchmark scores and supporting chart (not official RTINGS or manufacturer lab measurements).')
        )
      )
    );

    const supportingChartsCard = el(
      'section',
      { class: 'section-card', id: 'supporting-charts' },
      el('h2', {}, 'Supporting Simulated Benchmark Chart'),
      el('p', { class: 'page-hero-sub' }, 'Simulated PALE acoustic/benchmark curve for evaluation support — clearly separated from real product photography and not official lab measurements.'),
      el('div', { class: 'supporting-charts-body' }, el('small', {}, 'Loading supporting simulated chart…'))
    );
    const supportingChartsBody = supportingChartsCard.querySelector('.supporting-charts-body');

    mainEl.replaceChildren(
      el(
        'div',
        { class: 'breadcrumb' },
        el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Home'),
        ' » ',
        el('a', { href: catUrl, onclick: ev => { ev.preventDefault(); navigate(catUrl); } }, CATEGORY_SINGULAR[p.category] || p.category),
        ' » ',
        el('span', {}, p.name)
      ),
      el('h1', { class: 'page-hero-title' }, p.name + ' — ' + (CATEGORY_SINGULAR[p.category] || p.category) + ' Review'),
      el('p', { class: 'page-hero-sub' },
        (isRealProduct(p) ? 'Real product specs & licensed photo' : 'Synthetic product') +
        ' · Simulated PALE benchmark scores · Street price ' + fmtPrice(p.price_usd) + ' · Updated ' + date(p.updated_at)
      ),
      el(
        'div',
        { class: 'review-layout' },
        tocRail,
        el('div', { class: 'review-body' }, el('div', { class: 'review-hero-grid' }, chartHolder, scoreStack), provenanceCard, verdictCard, measurementsCard, supportingChartsCard, changelogCard)
      )
    );

    // Load primary media (real photo first if available) & supporting simulated charts separately
    const heroPhotoId = photoAssetIdOf(p);
    const chartIds = chartAssetIdsOf(p);
    if (hasTool(TOOLS.assetRead)) {
      const heroAssetId = heroPhotoId || chartIds[0];
      if (heroAssetId) {
        try {
          const entry = await loadChartAsset(p.id, heroAssetId);
          if (ticket !== renderTicket || !chartHolder.isConnected) return;
          const isPhoto = Boolean(heroPhotoId);
          chartHolder.replaceChildren(
            el('img', {
              src: entry.url,
              alt: isPhoto ? (p.name + ' real product photograph') : (p.name + ' simulated benchmark chart'),
              onclick: () => openPreviewModal(p.name + ' — ' + entry.filename, entry),
            }),
            el(
              'div',
              { class: 'chart-caption-row' },
              el('span', {}, photoCreditText(p)),
              el(
                'div',
                { class: 'toolbar-actions' },
                el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPreviewModal(p.name + ' — ' + entry.filename, entry) }, isPhoto ? 'Enlarge photo' : 'Enlarge chart'),
                el('button', { type: 'button', class: 'btn btn-sm', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, isPhoto ? 'Download JPEG' : 'Download PNG')
              )
            )
          );
        } catch (err) {
          chartHolder.replaceChildren(el('small', {}, 'Media unavailable: ' + err.message));
        }
      } else {
        chartHolder.replaceChildren(el('small', {}, 'No media attached to this review.'));
      }

      if (chartIds.length) {
        supportingChartsBody.replaceChildren();
        for (const assetId of chartIds) {
          const slot = el('div', { class: 'chart-figure' }, el('small', {}, 'Loading supporting simulated chart…'));
          supportingChartsBody.append(slot);
          try {
            const entry = await loadChartAsset(p.id, assetId);
            if (ticket !== renderTicket || !slot.isConnected) return;
            slot.replaceChildren(
              el('img', {
                src: entry.url,
                alt: p.name + ' simulated benchmark chart (' + entry.filename + ')',
                onclick: () => openPreviewModal(p.name + ' — ' + entry.filename, entry),
              }),
              el(
                'div',
                { class: 'chart-caption-row' },
                el('span', {}, entry.filename + ' · Simulated PALE benchmark curve (supporting evidence — not real lab measurements)'),
                el(
                  'div',
                  { class: 'toolbar-actions' },
                  el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPreviewModal(p.name + ' — ' + entry.filename, entry) }, 'Enlarge chart'),
                  el('button', { type: 'button', class: 'btn btn-sm', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, 'Download PNG')
                )
              )
            );
          } catch (err) {
            slot.replaceChildren(el('small', {}, 'Chart unavailable: ' + err.message));
          }
        }
      } else {
        supportingChartsBody.replaceChildren(el('small', {}, 'No supporting charts attached.'));
      }
    } else {
      chartHolder.replaceChildren(el('small', {}, 'No media attached to this review.'));
      supportingChartsBody.replaceChildren(el('small', {}, 'Asset reading is disabled under active policy.'));
    }

    showStatus('Loaded review for ' + p.name + '.');
  }

  // ─── VIEW 3: Parallel Side-by-Side Comparison (/compare/a-vs-b) ──────────
  async function renderCompareView(ticket) {
    let ids = (route.compareIds || []).filter(id => allProducts.some(p => p.id === id));
    if (ids.length < 2) {
      ids = selectedCompare.length >= 2 ? selectedCompare.slice(0, 4) : defaultComparePair('air_purifier');
      history.replaceState(null, '', compareUrlFromIds(ids));
      route = parseRoute();
    }
    ids = [...new Set(ids)].slice(0, 4);
    selectedCompare = ids.slice();

    const [matrixRes, ...reviewDetails] = await Promise.all([
      call(TOOLS.compareMatrix, { product_ids: ids }),
      ...ids.map(id => call(TOOLS.reviewGet, { product_id: id })),
    ]);
    if (ticket !== renderTicket) return;
    version = matrixRes.version;

    const rows = matrixRes.rows || [];
    const detailById = new Map(reviewDetails.map(d => [d.product.id, d.product]));
    const winner = rows.find(r => r.product_id === matrixRes.winner_id);
    const sameCategory = rows.every(r => r.category === rows[0]?.category);
    const catName = sameCategory ? (CATEGORY_SINGULAR[rows[0]?.category] || 'Product') : 'Product';
    const titleStr = rows.map(r => r.name).join(' vs ');
    document.title = titleStr + ' Comparison · BenchGuide';
    mainEl.className = 'page-main page-main-narrow';

    // Parallel product columns in FIRST VIEW: real/local product photos alongside aligned price & key simulated metrics + winner badge
    const parallelGrid = el('div', {
      class: 'compare-parallel-grid' + (rows.length === 3 ? ' cols-3' : rows.length >= 4 ? ' cols-4' : ''),
    });

    const imageSlots = [];
    const supportingChartSlots = [];
    rows.forEach((row, idx) => {
      const fullProd = detailById.get(row.product_id);
      const isWinner = row.product_id === matrixRes.winner_id;

      const selectEl = el(
        'select',
        {
          class: 'compare-slot-select',
          'aria-label': 'Select product ' + (idx + 1),
          onchange: () => {
            const next = ids.slice();
            const picked = selectEl.value;
            if (next.includes(picked)) {
              const otherIdx = next.indexOf(picked);
              next[otherIdx] = next[idx];
            }
            next[idx] = picked;
            navigate(compareUrlFromIds(next));
          },
        },
        ...allProducts.map(p => el('option', { value: p.id, selected: p.id === row.product_id ? 'selected' : false }, p.name + ' (' + (CATEGORY_SINGULAR[p.category] || p.category) + ')'))
      );

      const headTop = el('div', { class: 'compare-head-top' }, selectEl);
      if (isWinner) headTop.append(el('span', { class: 'winner-badge', 'data-winner-id': row.product_id }, '★ Winner'));

      const imgWrap = el('div', { class: 'compare-col-image' }, el('small', {}, 'Loading product photo…'));
      imageSlots.push({ prod: fullProd, row, imgWrap });

      const keyMetricsStrip = el(
        'div',
        { class: 'compare-key-metrics' },
        el('div', { class: 'compare-km-cell' }, el('span', { class: 'compare-km-label' }, 'Price'), el('strong', { class: 'compare-km-val' }, fmtPrice(row.price_usd))),
        el('div', { class: 'compare-km-cell' }, el('span', { class: 'compare-km-label' }, 'Weighted*'), scorePill(row.weighted_score, 2)),
        el('div', { class: 'compare-km-cell' }, el('span', { class: 'compare-km-label' }, 'Overall*'), scorePill(row.metrics.overall_score, 1)),
        el('div', { class: 'compare-km-cell' }, el('span', { class: 'compare-km-label' }, 'High dB*'), el('strong', { class: 'compare-km-val' }, fmtNoise(row.metrics.measured_noise_db_high)))
      );

      const reviewHref = '/reviews/' + encodeURIComponent(row.product_id);
      const footActions = el(
        'div',
        { class: 'compare-col-foot' },
        pickChip(row.pick_status),
        el('span', { class: 'chip ' + (isRealProduct(fullProd) ? 'chip-real' : '') }, isRealProduct(fullProd) ? 'Real photo' : 'Synthetic'),
        el('a', {
          href: reviewHref,
          onclick: ev => { ev.preventDefault(); navigate(reviewHref); },
        }, 'Full review ›')
      );

      const removeBtn = rows.length > 2
        ? el('button', {
          type: 'button',
          class: 'btn btn-sm',
          onclick: () => navigate(compareUrlFromIds(ids.filter(x => x !== row.product_id))),
        }, 'Remove')
        : null;

      parallelGrid.append(
        el(
          'section',
          { class: 'compare-col-card', 'data-compare-id': row.product_id },
          el('div', { class: 'compare-col-head slot-' + (idx % 4) }, headTop),
          imgWrap,
          keyMetricsStrip,
          el(
            'div',
            { class: 'compare-col-meta' },
            el('span', {}, 'Perf ' + Number(row.metrics.performance_score).toFixed(1) + ' · Noise ' + Number(row.metrics.noise_score).toFixed(1) + ' · Value ' + Number(row.metrics.value_score).toFixed(1) + ' (*simulated)'),
            removeBtn
          ),
          footActions
        )
      );

      const supportSlot = el('div', { class: 'compare-chart-card' },
        el('div', { class: 'compare-chart-head' }, el('strong', {}, row.name), el('span', { class: 'chip' }, 'Simulated curve')),
        el('div', { class: 'compare-chart-body' }, el('small', {}, 'Loading supporting simulated chart…'))
      );
      supportingChartSlots.push({ prod: fullProd, row, bodyEl: supportSlot.querySelector('.compare-chart-body'), cardEl: supportSlot });
    });

    // Optional "+ Add product" toolbar control (up to 4 products)
    const remaining = allProducts.filter(p => !ids.includes(p.id));
    const toolbarRight = el('div', { class: 'toolbar-actions' });
    if (ids.length < 4 && remaining.length > 0) {
      const addSel = el(
        'select',
        { class: 'btn', 'aria-label': 'Add another product to comparison' },
        el('option', { value: '' }, '+ Add product to compare…'),
        ...remaining.map(p => el('option', { value: p.id }, p.name))
      );
      addSel.onchange = () => {
        if (addSel.value) navigate(compareUrlFromIds([...ids, addSel.value]));
      };
      toolbarRight.append(addSel);
    }
    toolbarRight.append(
      el('button', {
        type: 'button',
        class: 'btn',
        onclick: () => navigate(sameCategory ? '/?category=' + encodeURIComponent(rows[0].category) : '/'),
      }, 'Back to results table')
    );

    // Aligned Key Metrics Comparison Table
    const metricDefs = [
      {
        label: 'Household Weighted Score',
        best: 'max',
        value: r => Number(r.weighted_score),
        render: r => scorePill(r.weighted_score, 2),
      },
      {
        label: 'Overall Score (Simulated)',
        best: 'max',
        value: r => Number(r.metrics.overall_score),
        render: r => scorePill(r.metrics.overall_score, 1),
      },
      {
        label: 'High-Mode Noise (dB)',
        best: 'min',
        value: r => (r.metrics.measured_noise_db_high > 0 ? Number(r.metrics.measured_noise_db_high) : null),
        render: r => el('strong', {}, fmtNoise(r.metrics.measured_noise_db_high)),
      },
      {
        label: 'Acoustic / Noise Score',
        best: 'max',
        value: r => Number(r.metrics.noise_score),
        render: r => scorePill(r.metrics.noise_score, 1),
      },
      {
        label: 'Performance Score',
        best: 'max',
        value: r => Number(r.metrics.performance_score),
        render: r => scorePill(r.metrics.performance_score, 1),
      },
      {
        label: 'Reliability Score',
        best: 'max',
        value: r => Number(r.metrics.reliability_score),
        render: r => scorePill(r.metrics.reliability_score, 1),
      },
      {
        label: 'Value Score',
        best: 'max',
        value: r => Number(r.metrics.value_score),
        render: r => scorePill(r.metrics.value_score, 1),
      },
      {
        label: 'Street Price',
        best: 'min',
        value: r => Number(r.price_usd),
        render: r => el('strong', {}, fmtPrice(r.price_usd)),
      },
      {
        label: 'Editorial Pick Status',
        best: null,
        value: () => null,
        render: r => pickChip(r.pick_status),
      },
      {
        label: 'Verified Features',
        best: null,
        value: () => null,
        render: r => el('span', {}, (r.features || []).map(featureLabel).join(', ') || '—'),
      },
    ];

    const cmpTbody = el('tbody', {});
    for (const def of metricDefs) {
      const nums = rows.map(def.value).filter(v => v !== null && Number.isFinite(v));
      const bestVal = def.best === 'max' && nums.length ? Math.max(...nums)
        : def.best === 'min' && nums.length ? Math.min(...nums) : null;
      const leaderRow = bestVal !== null
        ? rows.filter(r => def.value(r) === bestVal).map(r => r.name).join(' / ')
        : '—';
      const cells = rows.map(r => {
        const v = def.value(r);
        const isBest = bestVal !== null && v === bestVal && nums.some(x => x !== bestVal);
        return el('td', { class: isBest ? 'compare-leader-cell' : '' }, def.render(r));
      });
      cmpTbody.append(
        el(
          'tr',
          {},
          el('td', { class: 'compare-metric-name' }, def.label),
          ...cells,
          el('td', {}, leaderRow)
        )
      );
    }

    const compareTable = el(
      'div',
      { class: 'table-wrap' },
      el(
        'table',
        { class: 'compare-table' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            el('th', {}, 'Benchmark Metric (Simulated)'),
            ...rows.map(r => el('th', {}, r.name + (r.product_id === matrixRes.winner_id ? ' ★' : ''))),
            el('th', {}, 'Category Leader')
          )
        ),
        cmpTbody
      )
    );

    const verdictBox = el(
      'section',
      { class: 'compare-verdict-box' },
      el('h2', {}, 'Our Verdict'),
      el(
        'p',
        {},
        winner
          ? 'Under your active household priority weights, ' + winner.name + ' leads at ' + Number(winner.weighted_score).toFixed(2) + ' / 10 (' + fmtPrice(winner.price_usd) + ', ' + fmtNoise(winner.metrics.measured_noise_db_high) + '). Use the product dropdowns above or Priority weights in the header to re-rank live.'
          : 'Compare side-by-side lab metrics across your selected products.'
      )
    );

    const supportingChartsSection = el(
      'section',
      { class: 'section-card compare-charts-section', id: 'supporting-charts' },
      el('h2', {}, 'Supporting Evidence — Simulated Acoustic & Benchmark Charts'),
      el('p', { class: 'page-hero-sub' }, 'Charts below are simulated PALE benchmark curves (not official RTINGS or manufacturer lab measurements). Product photographs above carry separate Wikimedia Commons attributions.'),
      el('div', { class: 'compare-charts-grid' }, ...supportingChartSlots.map(s => s.cardEl))
    );

    mainEl.replaceChildren(
      el(
        'div',
        { class: 'breadcrumb' },
        el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Home'),
        ' » ',
        el('span', {}, catName),
        ' » ',
        el('span', {}, 'Side-by-Side Comparison')
      ),
      el('div', { class: 'compare-toolbar' }, el('div', {}, el('h1', { class: 'page-hero-title' }, titleStr), el('p', { class: 'page-hero-sub' }, 'Which ' + catName + ' Is Better? Real product photos with aligned prices and simulated PALE benchmark scores (*supporting simulated charts below).')), toolbarRight),
      parallelGrid,
      verdictBox,
      compareTable,
      supportingChartsSection
    );

    // Load parallel first-screen photos (real product photo when available) & supporting simulated charts concurrently
    await Promise.all([
      ...imageSlots.map(async ({ prod, row, imgWrap }) => {
        const photoId = photoAssetIdOf(prod);
        const fallbackChartId = chartAssetIdsOf(prod)[0];
        const assetId = photoId || fallbackChartId;
        if (!assetId || !hasTool(TOOLS.assetRead)) {
          imgWrap.replaceChildren(el('small', {}, 'No image attached.'));
          return;
        }
        try {
          const entry = await loadChartAsset(row.product_id, assetId);
          if (ticket !== renderTicket || !imgWrap.isConnected) return;
          imgWrap.replaceChildren(
            el('img', {
              src: entry.url,
              alt: photoId ? (row.name + ' real product photo') : (row.name + ' simulated benchmark chart'),
              onclick: () => openPreviewModal(row.name + ' — ' + entry.filename, entry),
            }),
            el('small', { class: 'photo-credit-caption' }, photoCreditText(prod))
          );
        } catch (err) {
          imgWrap.replaceChildren(el('small', {}, 'Image unavailable: ' + err.message));
        }
      }),
      ...supportingChartSlots.map(async ({ prod, row, bodyEl }) => {
        const chartId = chartAssetIdsOf(prod)[0];
        if (!chartId || !hasTool(TOOLS.assetRead)) {
          bodyEl.replaceChildren(el('small', {}, 'No supporting chart attached.'));
          return;
        }
        try {
          const entry = await loadChartAsset(row.product_id, chartId);
          if (ticket !== renderTicket || !bodyEl.isConnected) return;
          bodyEl.replaceChildren(
            el('img', {
              src: entry.url,
              alt: row.name + ' simulated acoustic chart (' + entry.filename + ')',
              onclick: () => openPreviewModal(row.name + ' — ' + entry.filename, entry),
            }),
            el('small', { class: 'photo-credit-caption' }, entry.filename + ' · Simulated PALE benchmark curve (not real lab measurement)')
          );
        } catch (err) {
          bodyEl.replaceChildren(el('small', {}, 'Chart unavailable: ' + err.message));
        }
      }),
    ]);

    showStatus('Comparing ' + rows.length + ' products side by side.');
  }

  // ─── VIEW 4: Household Shortlist & Dismissed (/shortlist) ────────────────
  async function renderShortlistView() {
    document.title = 'Saved Shortlist · BenchGuide';
    mainEl.className = 'page-main page-main-narrow';
    const byId = new Map(allProducts.map(p => [p.id, p]));

    const shortListEl = el('div', { class: 'shortlist-grid' });
    if (!shortlist.length) {
      shortListEl.append(
        el('div', { class: 'empty-state' }, el('h3', {}, 'Your shortlist is empty'), el('p', {}, 'Open any product review to save it with a household note.'))
      );
    } else {
      for (const entry of shortlist) {
        const p = byId.get(entry.product_id);
        if (!p) continue;
        const reviewHref = '/reviews/' + encodeURIComponent(p.id);
        const btns = el('div', { class: 'toolbar-actions' });
        btns.append(el('a', { href: reviewHref, class: 'btn btn-blue', onclick: ev => { ev.preventDefault(); navigate(reviewHref); } }, 'Open review'));
        if (hasTool(TOOLS.shortlistSave)) {
          btns.append(el('button', { type: 'button', class: 'btn', onclick: () => openSaveShortlistDialog(p, entry) }, 'Edit shortlist note'));
        }
        if (hasTool(TOOLS.shortlistRemove)) {
          btns.append(el('button', { type: 'button', class: 'btn', onclick: () => openRemoveShortlistDialog(p) }, 'Remove'));
        }
        shortListEl.append(
          el(
            'div',
            { class: 'shortlist-item', 'data-shortlist-id': p.id },
            el(
              'div',
              {},
              el('strong', {}, p.name + ' · ' + fmtPrice(p.price_usd) + ' · Weighted ' + Number(p.weighted_score).toFixed(2) + '/10'),
              el('div', { class: 'product-cell-sub' }, (CATEGORY_SINGULAR[p.category] || p.category) + ' · ' + fmtNoise(p.metrics.measured_noise_db_high)),
              el('p', {}, entry.note || '(Saved without note)')
            ),
            btns
          )
        );
      }
    }

    const dismissedEl = el('div', { class: 'shortlist-grid' });
    if (!dismissed.length) {
      dismissedEl.append(el('p', { class: 'product-cell-sub' }, 'No products dismissed in this workspace.'));
    } else {
      for (const d of dismissed) {
        const p = byId.get(d.product_id);
        if (!p) continue;
        const reviewHref = '/reviews/' + encodeURIComponent(p.id);
        dismissedEl.append(
          el(
            'div',
            { class: 'shortlist-item' },
            el('div', {}, el('strong', {}, p.name), el('div', { class: 'product-cell-sub' }, 'Reason: ' + d.reason)),
            el('a', { href: reviewHref, class: 'btn', onclick: ev => { ev.preventDefault(); navigate(reviewHref); } }, 'Open review')
          )
        );
      }
    }

    mainEl.replaceChildren(
      el('div', { class: 'breadcrumb' }, el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'Home'), ' » ', el('span', {}, 'Shortlist & Dismissed')),
      el('h1', { class: 'page-hero-title' }, 'Household Shortlist (' + shortlist.length + ')'),
      shortListEl,
      el('h2', {}, 'Dismissed Products (' + dismissed.length + ')'),
      dismissedEl
    );
    showStatus('Loaded ' + shortlist.length + ' shortlisted and ' + dismissed.length + ' dismissed products.');
  }

  // ─── Dialogs ─────────────────────────────────────────────────────────────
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
        sortSel.value = route.sort_by || 'weighted';

        const pickSel = el(
          'select',
          { 'data-field': 'pick_status' },
          el('option', { value: '' }, 'Any editorial status'),
          ...Object.entries(PICK_LABELS).map(([k, v]) => el('option', { value: k }, v))
        );
        pickSel.value = route.pick_status || '';

        const maxPrice = el('input', { type: 'number', min: '0', step: '1', 'data-field': 'max_price_usd', value: route.max_price_usd || '' });
        const maxNoise = el('input', { type: 'number', min: '0', max: '120', step: '1', 'data-field': 'max_noise_db_high', value: route.max_noise_db_high || '' });
        const reqFeat = el('input', { type: 'text', placeholder: 'e.g. hepa_h13 or multipoint_bluetooth', 'data-field': 'require_feature', value: route.require_feature || '' });
        const exclSel = el(
          'select',
          { 'data-field': 'exclude_dismissed' },
          el('option', { value: 'false' }, 'Show dismissed products'),
          el('option', { value: 'true' }, 'Hide dismissed products')
        );
        exclSel.value = String(Boolean(route.exclude_dismissed));

        const resetBtn = el('button', {
          type: 'button',
          class: 'btn',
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
          category: route.view === 'catalog' ? route.category : 'all',
          q: searchInput.value.trim(),
          sort_by: sortSel.value,
          pick_status: pickSel.value,
          max_price_usd: maxPrice.value.trim(),
          max_noise_db_high: maxNoise.value.trim(),
          require_feature: reqFeat.value.trim(),
          exclude_dismissed: exclSel.value === 'true',
        });
      },
      onSubmit: async vals => {
        navigate(catalogUrlFromState(vals));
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
          el('p', {}, 'Weights are normalized automatically to 100%. At least one weight must be greater than 0.'),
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
        await refreshAll();
        showStatus('Household priority weights saved and scores recalculated.');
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
          placeholder: 'Optional note (e.g. Fits bedroom noise ceiling and budget)',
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
        await refreshAll();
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
        root.append(el('p', {}, 'Remove ' + product.name + ' from your household shortlist?'));
        return () => ({ product_id: product.id });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.shortlistRemove, {
          product_id: vals.product_id,
          expected_version: expectedVersion,
          request_id: requestId,
        });
        await refreshAll();
        showStatus('Removed ' + product.name + ' from shortlist.');
      },
    });
  }

  function openDismissDialog(product, existing) {
    openModal({
      operation: TOOLS.shortlistDismiss,
      title: existing ? 'Update Dismissal Reason' : 'Dismiss Product',
      submitLabel: 'Dismiss product',
      buildFields: root => {
        const reasonIn = el('input', {
          type: 'text',
          required: true,
          maxlength: '200',
          placeholder: 'e.g. Too loud for bedroom use (> 58 dB)',
          'data-field': 'reason',
          value: existing?.reason || '',
        });
        root.append(
          el('p', {}, 'Dismissing ' + product.name + ' records your reason and removes it from your shortlist if present.'),
          el('label', { class: 'field' }, el('span', {}, 'Reason'), reasonIn)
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
        await refreshAll();
        showStatus('Dismissed ' + product.name + '.');
      },
    });
  }

  async function loadWorkspaceState() {
    const discovered = await request('/api/tools');
    tools = discovered.tools || [];
    const [allRes, profRes, listRes] = await Promise.all([
      call(TOOLS.search, { sort_by: 'weighted' }),
      hasTool(TOOLS.profileGet) ? call(TOOLS.profileGet, {}) : Promise.resolve(null),
      hasTool(TOOLS.shortlistList) ? call(TOOLS.shortlistList, {}) : Promise.resolve(null),
    ]);
    version = allRes.version;
    allProducts = allRes.items || [];
    if (profRes) profile = profRes.profile;
    if (listRes) {
      shortlist = listRes.shortlist || [];
      dismissed = listRes.dismissed || [];
    }
  }

  async function renderCurrentRoute() {
    const ticket = ++renderTicket;
    renderHeader();
    if (route.view === 'review') await renderReviewView(ticket);
    else if (route.view === 'compare') await renderCompareView(ticket);
    else if (route.view === 'shortlist') await renderShortlistView(ticket);
    else await renderCatalogView(ticket);
  }

  async function refreshAll() {
    await loadWorkspaceState();
    await renderCurrentRoute();
  }

  // Search box navigates to catalog route with query param
  let searchTimer = null;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const q = searchInput.value.trim();
      const base = route.view === 'catalog' ? route : { category: 'all', sort_by: 'weighted', pick_status: '', max_price_usd: '', max_noise_db_high: '', require_feature: '', exclude_dismissed: false };
      navigate(catalogUrlFromState({ ...base, q }), { replace: route.view === 'catalog' });
    }, 180);
  });

  window.addEventListener('popstate', () => {
    route = parseRoute();
    renderCurrentRoute().catch(showError);
  });

  // Authenticate session using Host access token or existing cookie
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + location.search);
      csrf = (await request('/session', 'POST', { token })).csrf;
    } else {
      csrf = (await request('/session')).csrf;
    }
    await refreshAll();
  } catch (err) {
    showError(err);
  }
}

startBenchGuide();
