import { mount, el, time, metadata, tag, transfer, download } from '/shared/client.js';

const uiState = {
  limit: 20,
  offset: 0,
  category: '',
  verificationState: '',
  tag: '',
  knownTags: new Set(),
  sortBy: 'default', // 'default' | 'title' | 'date_desc'
  listLayout: 'grid', // 'grid' | 'list'
  lastQuery: '',
  total: 0,
  allTotal: 0,
  categoryCounts: {},
  lastSection: 'all',
  viewMode: 'list', // 'list' | 'detail'
  detailTab: 'details', // 'details' | 'content' | 'links' | 'proposals'
  previewTab: 'file' // 'file' | 'text'
};

function base64ToBytes(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function base64ToBlobUrl(base64, mimeType) {
  return URL.createObjectURL(new Blob([base64ToBytes(base64)], { type: mimeType }));
}

const CATEGORY_ACCENTS = {
  tax: '#17541f',
  employment: '#1e40af',
  insurance: '#6d28d9',
  property: '#b45309',
  utilities: '#0f766e',
  healthcare: '#be123c',
  banking: '#0369a1',
  legal: '#4338ca',
  other: '#475569'
};

function renderTextPageToBlobImg(title, text, mimeShort, { width = 380, height = 480, fontSize = 13, lineHeight = 19, maxLines = 18, accent = '#17541f' } = {}) {
  const img = el('img', { alt: `${title} (${mimeShort} preview)` });
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.display = 'block';
  img.style.objectFit = 'cover';
  img.style.objectPosition = 'top center';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return img;

  // White paper sheet
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Subtle top accent & header
  const pad = Math.round(width * 0.08);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, Math.max(4, Math.round(height * 0.012)));

  ctx.fillStyle = '#1e293b';
  ctx.font = `600 ${Math.round(fontSize * 1.15)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillText(String(title || 'Document').slice(0, 32), pad, pad + fontSize);

  ctx.fillStyle = '#64748b';
  ctx.font = `600 ${Math.max(10, Math.round(fontSize * 0.8))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(mimeShort, width - pad - ctx.measureText(mimeShort).width, pad + fontSize);

  // Divider rule
  const ruleY = pad + Math.round(fontSize * 1.8);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, ruleY);
  ctx.lineTo(width - pad, ruleY);
  ctx.stroke();

  // Wrapped body text
  ctx.fillStyle = '#334155';
  ctx.font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const maxWidth = width - pad * 2;
  const wrapped = [];
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    let current = '';
    for (const word of rawLine.split(/(\s+)/)) {
      const candidate = current + word;
      if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
        wrapped.push(current.trimEnd());
        current = word.trimStart();
      } else {
        current = candidate;
      }
    }
    wrapped.push(current);
    if (wrapped.length >= maxLines) break;
  }

  let y = ruleY + Math.round(lineHeight * 1.3);
  for (const line of wrapped.slice(0, maxLines)) {
    ctx.fillText(line, pad, y);
    y += lineHeight;
  }

  // Footer
  ctx.fillStyle = '#94a3b8';
  ctx.font = `${Math.max(10, Math.round(fontSize * 0.78))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillText('Page 1 of 1', pad, height - Math.round(pad * 0.55));

  canvas.toBlob(blob => {
    if (blob) img.src = URL.createObjectURL(blob);
  }, 'image/png');

  return img;
}

function renderHighlightedText(rawText, claims, processingStatus) {
  if (!rawText) {
    const msg = processingStatus === 'EXTRACTION_FAILED'
      ? 'Text extraction unavailable for this document (original bytes preserved).'
      : 'No extracted text available.';
    return el('p', { class: 'muted' }, msg);
  }
  if (!claims || claims.length === 0) {
    const pre = el('pre', { class: 'body-text' }, rawText);
    pre.style.margin = '0';
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
    pre.style.fontSize = '13px';
    pre.style.lineHeight = '1.7';
    return pre;
  }

  const sorted = [...claims].sort((a, b) => a.start_offset - b.start_offset);
  const parts = [];
  let cursor = 0;
  for (const c of sorted) {
    if (c.start_offset > cursor) {
      parts.push(rawText.slice(cursor, c.start_offset));
    }
    const cited = rawText.slice(c.start_offset, c.end_offset);
    parts.push(el('mark', { title: `${c.claim_text} [${c.verification_state}]` }, cited));
    cursor = c.end_offset;
  }
  if (cursor < rawText.length) parts.push(rawText.slice(cursor));
  const pre = el('pre', { class: 'body-text' }, ...parts);
  pre.style.margin = '0';
  pre.style.whiteSpace = 'pre-wrap';
  pre.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
  pre.style.fontSize = '13px';
  pre.style.lineHeight = '1.7';
  return pre;
}

function attachFileDropzone() {
  const dialog = document.querySelector('dialog');
  if (!dialog || dialog.dataset.dropzoneBound) return;
  dialog.dataset.dropzoneBound = '1';

  const enhance = () => {
    const op = dialog.dataset.operation;
    if (!dialog.open || !['personal-records.upload_document', 'personal-records.create_version'].includes(op)) return;
    const fields = dialog.querySelector('.fields');
    if (!fields || fields.querySelector('.pr-dropzone')) return;

    const contentInput = fields.querySelector('[data-field="content_bytes"]');
    const mimeSelect = fields.querySelector('[data-field="mime_type"]');
    const titleInput = fields.querySelector('[data-field="title"]');
    if (!contentInput) return;

    const statusLine = el('small', {}, 'Supports PDF, PNG, JPEG, TXT (max 1 MiB). Or paste base64 below.');
    const fileInput = el('input', { type: 'file', accept: '.pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain' });
    const dropzone = el(
      'div',
      { class: 'attachment-card pr-dropzone', tabindex: '0' },
      el('span', { class: 'file-symbol', 'aria-hidden': 'true' }, '↥'),
      el('div', {}, el('strong', {}, 'Drop a file here or choose from disk'), statusLine),
      fileInput
    );

    const handleFile = async file => {
      if (!file) return;
      try {
        statusLine.textContent = `Reading ${file.name}…`;
        const out = await transfer(file);
        contentInput.value = out.base64;
        if (mimeSelect && [...mimeSelect.options].some(o => o.value === out.mime_type)) {
          mimeSelect.value = out.mime_type;
        }
        if (titleInput && !titleInput.value.trim()) {
          titleInput.value = file.name.replace(/\.[^.]+$/, '');
        }
        statusLine.textContent = `Loaded ${out.filename} (${out.mime_type}, SHA-256 ${out.sha256.slice(0, 12)}…)`;
      } catch (err) {
        statusLine.textContent = err.message;
      }
    };

    fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));
    dropzone.addEventListener('dragover', e => {
      e.preventDefault();
      dropzone.classList.add('active');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('active'));
    dropzone.addEventListener('drop', e => {
      e.preventDefault();
      dropzone.classList.remove('active');
      handleFile(e.dataTransfer?.files?.[0]);
    });

    const contentField = contentInput.closest('.field');
    if (contentField) fields.insertBefore(dropzone, contentField);
  };

  new MutationObserver(enhance).observe(dialog, { attributes: true, attributeFilter: ['open', 'data-operation'] });
}

function applyPaperlessChrome(ui) {
  const shell = document.querySelector('.app-shell');
  if (shell) shell.style.gridTemplateColumns = '240px minmax(0, 1fr)';

  const sidebar = document.querySelector('.sidebar');
  if (sidebar) {
    sidebar.style.background = '#f6f7f9';
    sidebar.style.padding = '0 0 18px 0';
    sidebar.style.gap = '14px';
  }

  const brand = document.querySelector('.brand');
  if (brand) {
    brand.style.height = '64px';
    brand.style.background = '#17541f';
    brand.style.color = '#ffffff';
    brand.style.padding = '0 18px';
    brand.style.margin = '0';
    brand.style.display = 'flex';
    brand.style.alignItems = 'center';
    brand.style.gap = '10px';
    const h1 = brand.querySelector('h1');
    if (h1) {
      h1.style.color = '#ffffff';
      h1.style.fontSize = '18px';
      h1.style.margin = '0';
    }
  }
  const brandMark = document.querySelector('.brand-mark');
  if (brandMark) {
    brandMark.style.background = 'rgba(255,255,255,0.18)';
    brandMark.style.color = '#ffffff';
  }

  const nav = document.querySelector('.sidebar nav');
  if (nav) nav.style.padding = '0 12px';

  const sidebarFoot = document.querySelector('.sidebar-foot');
  if (sidebarFoot) sidebarFoot.style.margin = 'auto 14px 0';

  // Full-width dark-green Paperless-ngx top bar (#17541f)
  const toolbar = document.querySelector('.toolbar');
  const sidebarActions = document.querySelector('.sidebar > .actions');
  if (toolbar) {
    toolbar.style.height = '64px';
    toolbar.style.padding = '12px 24px';
    toolbar.style.gap = '10px';
    toolbar.style.background = '#17541f';
    toolbar.style.borderBottom = '1px solid #124218';
    toolbar.style.color = '#ffffff';
    const searchInput = toolbar.querySelector('input[type="search"]');
    if (searchInput) {
      searchInput.style.height = '38px';
      searchInput.style.padding = '0 14px';
      searchInput.style.background = 'rgba(255, 255, 255, 0.14)';
      searchInput.style.color = '#ffffff';
      searchInput.style.border = '1px solid rgba(255, 255, 255, 0.25)';
    }
    const refreshBtn = toolbar.querySelector('button:last-child');
    if (refreshBtn) {
      refreshBtn.style.height = '38px';
      refreshBtn.style.padding = '0 12px';
      refreshBtn.style.background = 'transparent';
      refreshBtn.style.border = '1px solid rgba(255,255,255,0.28)';
      refreshBtn.style.color = '#ffffff';
    }
    if (sidebarActions && sidebarActions.children.length > 0) {
      sidebarActions.style.display = 'none';
      let topActions = toolbar.querySelector('.pr-top-actions');
      if (!topActions) {
        topActions = el('div', { class: 'actions pr-top-actions' });
        topActions.style.display = 'flex';
        topActions.style.gap = '8px';
        topActions.style.alignItems = 'center';
        toolbar.insertBefore(topActions, refreshBtn);
      }
      topActions.replaceChildren(...[...sidebarActions.children].map(btn => {
        btn.classList.remove('primary');
        btn.style.whiteSpace = 'nowrap';
        btn.style.height = '38px';
        btn.style.padding = '0 12px';
        btn.style.border = '1px solid rgba(255,255,255,0.28)';
        btn.style.background = 'rgba(255,255,255,0.08)';
        btn.style.boxShadow = 'none';
        btn.style.color = '#ffffff';
        btn.style.fontSize = '12px';
        btn.style.fontWeight = '500';
        return btn;
      }));
    }
  }

  const status = document.querySelector('#status');
  if (status) {
    status.style.height = '0';
    status.style.padding = '0 24px';
    status.style.overflow = 'hidden';
  }
  const collectionCount = document.querySelector('.collection-count');
  if (collectionCount) collectionCount.style.display = 'none';

  const workspace = document.querySelector('.workspace');
  const collection = document.querySelector('.collection');
  const detail = document.querySelector('.detail');
  if (workspace) workspace.style.gridTemplateColumns = '1fr';

  const isDetail = uiState.viewMode === 'detail' && Boolean(ui?.selected);
  if (collection) {
    collection.style.borderRight = '0';
    collection.style.display = isDetail ? 'none' : 'block';
  }
  if (detail) {
    detail.style.display = isDetail ? 'block' : 'none';
  }
}

function syncSectionFilters(sectionId, ui) {
  if (sectionId === uiState.lastSection) return false;
  uiState.lastSection = sectionId;
  uiState.offset = 0;
  uiState.viewMode = 'list';
  uiState.tag = '';
  if (sectionId === 'all' || sectionId === 'proposals') {
    uiState.category = '';
    uiState.verificationState = '';
  } else if (sectionId === 'confirmed') {
    uiState.category = '';
    uiState.verificationState = 'USER_CONFIRMED';
  } else if (sectionId === 'inferred') {
    uiState.category = '';
    uiState.verificationState = 'INFERRED';
  } else if (sectionId.startsWith('cat:')) {
    uiState.category = sectionId.slice(4);
    uiState.verificationState = '';
  }
  ui.refresh().catch(ui.error);
  return true;
}

export const config = {
  id: 'personal-records',
  title: 'Personal Records',
  searchLabel: 'Search documents, tags, or extracted text',
  initialSection: 'all',
  list: 'personal-records.search',
  collection: 'items',
  queryField: 'query',
  get listArgs() {
    const q = document.querySelector('input[type="search"]')?.value || '';
    if (q !== uiState.lastQuery) {
      uiState.lastQuery = q;
      uiState.offset = 0;
    }
    return {
      limit: uiState.limit,
      offset: uiState.offset,
      ...(uiState.tag ? { query: [q, uiState.tag].filter(Boolean).join(' ') } : {}),
      ...(uiState.category ? { category: uiState.category } : {}),
      ...(uiState.verificationState ? { verification_state: uiState.verificationState } : {})
    };
  },
  get: 'personal-records.get_document',
  item: 'item',
  heading: d => d.title,
  subtitle: d => `${d.category} · v${d.current_version_number} · ${d.verification_state}`,
  labels: {
    title: 'Title',
    content_bytes: 'Content (base64, auto-filled by file picker)',
    mime_type: 'MIME type',
    category: 'Category',
    valid_until: 'Valid until (ISO 8601)',
    document_id: 'Document ID',
    source_id: 'Source document ID',
    target_id: 'Target document ID',
    relationship_type: 'Relationship type',
    version_number: 'Version number',
    extraction_revision: 'Extraction revision',
    start_offset: 'Start offset',
    end_offset: 'End offset',
    cited_text: 'Cited text',
    claim_text: 'Claim text',
    target_type: 'Target type',
    rationale: 'Rationale',
    proposal_id: 'Proposal ID',
    decision: 'Decision',
    newer_document_id: 'Newer document ID',
    older_document_id: 'Older document ID'
  },
  load: async ui => {
    attachFileDropzone();
    const searchInput = document.querySelector('input[type="search"]');
    const q = searchInput?.value || '';
    const [filteredMeta, allMeta, propRes, linkRes] = await Promise.all([
      ui.call('personal-records.search', { ...config.listArgs, limit: 1, offset: 0, ...(q ? { query: q } : {}) }),
      ui.call('personal-records.search', { limit: 1, offset: 0 }),
      ui.has('personal-records.list_proposals') ? ui.call('personal-records.list_proposals', {}) : Promise.resolve({ proposals: [] }),
      ui.has('personal-records.list_links') ? ui.call('personal-records.list_links', {}) : Promise.resolve({ links: [] })
    ]);
    uiState.total = filteredMeta.total ?? ui.records.length;
    uiState.allTotal = allMeta.total ?? uiState.total;
    uiState.categoryCounts = allMeta.category_counts || {};
    for (const rec of ui.records || []) {
      for (const t of rec.tags || []) uiState.knownTags.add(t);
    }
    return {
      proposals: propRes.proposals || [],
      links: linkRes.links || []
    };
  },
  sections: ui => {
    const pendingCount = (ui.aux.proposals || []).filter(p => p.status === 'PENDING').length;
    const taxCount = uiState.categoryCounts.tax || 0;
    const empCount = uiState.categoryCounts.employment || 0;
    return [
      { id: 'all', label: `Documents (${uiState.allTotal})`, symbol: '📁', count: false, filter: () => true },
      { id: 'cat:tax', label: `Tax Documents (${taxCount})`, symbol: '▣', count: false, filter: () => true },
      { id: 'cat:employment', label: `Payslips & Work (${empCount})`, symbol: '▤', count: false, filter: () => true },
      { id: 'confirmed', label: 'User Confirmed', symbol: '✓', count: false, filter: () => true },
      { id: 'proposals', label: `Proposals (${pendingCount})`, symbol: '📝', count: false, filter: () => true }
    ];
  },
  renderList: (shown, ui) => {
    syncSectionFilters(ui.section, ui);
    applyPaperlessChrome(ui);

    const countBadge = document.querySelector('.collection-count');
    if (countBadge) countBadge.textContent = String(uiState.total);

    const sectionTitle = document.querySelector('.section-title');
    if (sectionTitle && uiState.section !== 'proposals') {
      if (uiState.category) {
        const catTitle = uiState.category.charAt(0).toUpperCase() + uiState.category.slice(1);
        sectionTitle.textContent = `${catTitle} Documents (${uiState.total})`;
      } else if (uiState.verificationState || uiState.tag || (document.querySelector('input[type="search"]')?.value || '')) {
        sectionTitle.textContent = `Filtered Documents (${uiState.total})`;
      } else {
        sectionTitle.textContent = `Documents (${uiState.allTotal})`;
      }
    }

    const container = el('div', { class: 'pr-list-wrap' });

    // Compact Paperless-ngx-style horizontal filter bar
    const catSelect = el('select', {
      'aria-label': 'Filter by category',
      onchange: e => {
        uiState.category = e.target.value;
        uiState.offset = 0;
        ui.refresh().catch(ui.error);
      }
    },
      el('option', { value: '' }, `Category: All (${uiState.allTotal})`),
      ...Object.keys(uiState.categoryCounts).sort().map(c =>
        el('option', { value: c, selected: uiState.category === c }, `${c} (${uiState.categoryCounts[c]})`)
      )
    );
    catSelect.style.width = 'auto';
    catSelect.style.padding = '6px 10px';
    catSelect.style.fontSize = '12px';

    const stateSelect = el('select', {
      'aria-label': 'Filter by state',
      onchange: e => {
        uiState.verificationState = e.target.value;
        uiState.offset = 0;
        ui.refresh().catch(ui.error);
      }
    },
      el('option', { value: '' }, 'State: All'),
      ...['USER_CONFIRMED', 'INFERRED', 'SUPERSEDED'].map(st =>
        el('option', { value: st, selected: uiState.verificationState === st }, st)
      )
    );
    stateSelect.style.width = 'auto';
    stateSelect.style.padding = '6px 10px';
    stateSelect.style.fontSize = '12px';

    const tagOptions = Array.from(uiState.knownTags).sort();
    const tagSelect = el('select', {
      'aria-label': 'Filter by tag',
      onchange: e => {
        uiState.tag = e.target.value;
        uiState.offset = 0;
        ui.refresh().catch(ui.error);
      }
    },
      el('option', { value: '' }, 'Tags: All'),
      ...tagOptions.map(t =>
        el('option', { value: t, selected: uiState.tag === t }, t)
      )
    );
    tagSelect.style.width = 'auto';
    tagSelect.style.padding = '6px 10px';
    tagSelect.style.fontSize = '12px';

    const searchInput = document.querySelector('input[type="search"]');
    const queryVal = searchInput?.value || '';
    const hasFilters = Boolean(uiState.category || uiState.verificationState || uiState.tag || queryVal);
    const clearBtn = hasFilters
      ? el('button', {
          type: 'button',
          onclick: () => {
            uiState.category = '';
            uiState.verificationState = '';
            uiState.tag = '';
            uiState.offset = 0;
            if (searchInput) searchInput.value = '';
            ui.refresh().catch(ui.error);
          }
        }, 'Reset filters')
      : null;
    if (clearBtn) {
      clearBtn.style.padding = '6px 10px';
      clearBtn.style.fontSize = '12px';
    }

    const sortSelect = el('select', {
      'aria-label': 'Sort documents',
      onchange: e => {
        uiState.sortBy = e.target.value;
        ui.render?.() || ui.refresh().catch(ui.error);
      }
    },
      el('option', { value: 'default', selected: uiState.sortBy === 'default' }, 'Sort: Default'),
      el('option', { value: 'title', selected: uiState.sortBy === 'title' }, 'Sort: Title A–Z'),
      el('option', { value: 'date_desc', selected: uiState.sortBy === 'date_desc' }, 'Sort: Newest')
    );
    sortSelect.style.width = 'auto';
    sortSelect.style.padding = '6px 10px';
    sortSelect.style.fontSize = '12px';

    const layoutBtn = el('button', {
      type: 'button',
      onclick: () => {
        uiState.listLayout = uiState.listLayout === 'grid' ? 'list' : 'grid';
        ui.refresh().catch(ui.error);
      }
    }, uiState.listLayout === 'grid' ? 'View: Grid' : 'View: List');
    layoutBtn.style.padding = '6px 10px';
    layoutBtn.style.fontSize = '12px';

    const filterRow = el('div', { class: 'row-top' },
      el('div', { class: 'actions' }, catSelect, stateSelect, tagSelect, clearBtn),
      el('div', { class: 'actions' }, sortSelect, layoutBtn)
    );
    filterRow.style.padding = '0 22px 12px';
    filterRow.style.alignItems = 'center';

    const startIdx = uiState.total === 0 ? 0 : uiState.offset + 1;
    const endIdx = Math.min(uiState.offset + shown.length, uiState.total);
    const activeTags = [];
    if (uiState.category) activeTags.push(tag(`category:${uiState.category}`));
    if (uiState.verificationState) activeTags.push(tag(`state:${uiState.verificationState}`));
    if (uiState.tag) activeTags.push(tag(`tag:${uiState.tag}`));
    if (queryVal) activeTags.push(tag(`query:${queryVal}`));

    const totalPages = Math.max(1, Math.ceil(uiState.total / uiState.limit));
    const currentPage = Math.floor(uiState.offset / uiState.limit) + 1;
    const topPager = el('div', { class: 'actions' },
      el('button', {
        type: 'button',
        disabled: uiState.offset === 0,
        onclick: () => { uiState.offset = Math.max(0, uiState.offset - uiState.limit); ui.refresh().catch(ui.error); }
      }, 'Previous'),
      el('small', {}, `Page ${currentPage} of ${totalPages}`),
      el('button', {
        type: 'button',
        disabled: uiState.offset + uiState.limit >= uiState.total,
        onclick: () => { uiState.offset += uiState.limit; ui.refresh().catch(ui.error); }
      }, 'Next')
    );
    topPager.style.alignItems = 'center';

    const metaRow = el('div', { class: 'row-top' },
      el('div', { class: 'actions' },
        el('small', {}, `Showing ${startIdx}–${endIdx} of ${uiState.total} documents`),
        ...activeTags
      ),
      uiState.total > uiState.limit ? topPager : null
    );
    metaRow.style.padding = '6px 22px 10px';
    metaRow.style.borderBottom = '1px solid var(--line)';

    container.append(filterRow, metaRow);

    if (!shown.length) {
      container.append(el('div', { class: 'empty' }, el('h3', {}, 'No matching records'), el('p', {}, 'Try resetting filters or uploading a document.')));
    } else {
      const sortedShown = [...shown];
      if (uiState.sortBy === 'title') sortedShown.sort((a, b) => a.title.localeCompare(b.title));
      else if (uiState.sortBy === 'date_desc') sortedShown.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));

      const grid = el('div', { class: 'pr-card-grid' });
      grid.style.display = 'grid';
      grid.style.gridTemplateColumns = uiState.listLayout === 'list' ? '1fr' : 'repeat(auto-fill, minmax(185px, 1fr))';
      grid.style.gap = uiState.listLayout === 'list' ? '8px' : '12px';
      grid.style.padding = '16px 22px';
      for (const d of sortedShown) {
        const isFailed = d.processing_status === 'EXTRACTION_FAILED';
        const mimeShort = (d.mime_type || 'text/plain').split('/').pop().toUpperCase().replace('PLAIN', 'TXT');
        const repDate = d.source_reference?.represented_date || d.represented_date;
        const dateLabel = repDate?.value ? repDate.value : 'Undated';
        const stateLabel = d.verification_state === 'USER_CONFIRMED' ? 'Confirmed' : d.verification_state === 'SUPERSEDED' ? 'Superseded' : 'Inferred';
        const accent = CATEGORY_ACCENTS[d.category] || '#475569';

        // Rendered thumbnail for supported files (images, PDFs, TXT), or compact fallback
        let thumbBody;
        if (d.thumbnail_base64) {
          const img = el('img', { src: base64ToBlobUrl(d.thumbnail_base64, d.mime_type), alt: d.title });
          img.style.width = '100%';
          img.style.height = '100%';
          img.style.objectFit = 'cover';
          img.style.display = 'block';
          thumbBody = img;
        } else if (d.preview_text && !isFailed) {
          thumbBody = renderTextPageToBlobImg(d.title, d.preview_text, mimeShort, {
            width: 380,
            height: 480,
            fontSize: 13,
            lineHeight: 19,
            maxLines: 18,
            accent
          });
        } else {
          const fallback = el('div', {},
            el('strong', {}, mimeShort),
            el('small', {}, isFailed ? 'Text unavailable' : 'No preview')
          );
          fallback.style.textAlign = 'center';
          fallback.style.padding = '36px 8px';
          fallback.style.color = '#6e7c91';
          thumbBody = fallback;
        }

        const thumb = el('div', {}, thumbBody);
        thumb.style.position = 'relative';
        thumb.style.background = '#f1f4f8';
        thumb.style.border = '1px solid #e2e7ef';
        thumb.style.borderRadius = '6px';
        thumb.style.height = uiState.listLayout === 'list' ? '64px' : '165px';
        thumb.style.width = uiState.listLayout === 'list' ? '56px' : '100%';
        thumb.style.flexShrink = '0';
        thumb.style.overflow = 'hidden';

        const titleEl = el('span', { class: 'record-title' }, d.title);
        titleEl.style.fontSize = '13px';
        titleEl.style.fontWeight = '600';
        titleEl.style.lineHeight = '1.35';

        const metaRowCard = el('div', { class: 'row-top' },
          el('small', {}, `${mimeShort} · v${d.current_version_number}`),
          el('small', {}, dateLabel)
        );

        const openAction = el('button', {
          type: 'button',
          class: 'pr-card-preview-btn',
          onclick: e => {
            e.stopPropagation();
            uiState.previewTab = 'file';
            uiState.viewMode = 'detail';
            ui.select(d.id).catch(ui.error);
          }
        }, 'Preview');
        openAction.style.flex = '1';
        openAction.style.padding = '5px 8px';
        openAction.style.fontSize = '11px';

        const textAction = el('button', {
          type: 'button',
          onclick: e => {
            e.stopPropagation();
            uiState.previewTab = 'text';
            uiState.viewMode = 'detail';
            ui.select(d.id).catch(ui.error);
          }
        }, 'Text');
        textAction.style.padding = '5px 8px';
        textAction.style.fontSize = '11px';

        const downloadAction = el('button', {
          type: 'button',
          title: 'Download file',
          onclick: async e => {
            e.stopPropagation();
            try {
              const res = await ui.call('personal-records.get_document', { document_id: d.id });
              const ver = res?.item?.selected_version;
              if (!ver?.content_base64) {
                ui.error(new Error('No downloadable file bytes for this document.'));
                return;
              }
              const ext = (ver.mime_type || '').includes('pdf') ? 'pdf' : ((ver.mime_type || '').split('/')[1] || 'txt');
              download(`${d.id}_v${res.item.current_version_number}.${ext}`, ver.mime_type || 'application/octet-stream', base64ToBytes(ver.content_base64));
            } catch (err) {
              ui.error(err);
            }
          }
        }, 'Download');
        downloadAction.style.padding = '5px 8px';
        downloadAction.style.fontSize = '11px';

        const cardActions = el('div', { class: 'actions' }, openAction, textAction, downloadAction);
        cardActions.style.gap = '4px';

        const card = el('div', {
          class: 'record',
          'data-record-id': d.id,
          role: 'button',
          tabindex: '0',
          onclick: () => {
            uiState.previewTab = 'file';
            uiState.viewMode = 'detail';
            ui.select(d.id).catch(ui.error);
          }
        },
          thumb,
          titleEl,
          metaRowCard,
          el('div', { class: 'tags' },
            tag(d.category),
            tag(stateLabel),
            isFailed ? tag('Text unavailable') : null
          ),
          cardActions
        );
        card.style.border = '1px solid var(--line)';
        card.style.boxShadow = 'none';
        card.style.borderRadius = '8px';
        card.style.padding = '10px';
        card.style.minHeight = uiState.listLayout === 'list' ? 'auto' : '305px';
        card.style.display = 'flex';
        card.style.flexDirection = uiState.listLayout === 'list' ? 'row' : 'column';
        card.style.alignItems = uiState.listLayout === 'list' ? 'center' : 'stretch';
        card.style.justifyContent = 'space-between';
        card.style.gap = '8px';
        card.style.background = '#fff';
        card.style.cursor = 'pointer';
        grid.append(card);
      }
      container.append(grid);
    }

    return container;
  },
  actions: [
    { label: 'Upload document', tool: 'personal-records.upload_document', primary: true },
    { label: 'Import from source', tool: 'personal-records.import_from_source' },
    { label: 'Check expiries', tool: 'personal-records.check_expiries' },
    { label: 'New version', tool: 'personal-records.create_version', selected: true, prefill: d => ({ document_id: d.id, expected_parent_version: d.current_version_number }) },
    { label: 'Link document', tool: 'personal-records.link_documents', selected: true, prefill: d => ({ source_id: d.id }) },
    { label: 'Add claim', tool: 'personal-records.create_evidence_claim', selected: true, prefill: d => ({ document_id: d.id, version_number: d.current_version_number, extraction_revision: d.selected_version?.extraction_revision || 'ext_rev_01' }) },
    { label: 'Propose update', tool: 'personal-records.propose_update', selected: true, prefill: d => ({ target_type: 'document_metadata', target_id: d.id, expected_target_version: d.current_version_number }) },
    { label: 'Confirm proposal', tool: 'personal-records.confirm_update', hidden: true },
    { label: 'Compare', tool: 'personal-records.check_discrepancies', selected: true, prefill: d => ({ newer_document_id: d.id }) }
  ],
  view: (d, ui) => {
    applyPaperlessChrome(ui);

    const ver = d.selected_version || {};
    const claims = d.claims || [];
    const links = d.links || [];
    const allPending = (ui.aux.proposals || []).filter(p => p.status === 'PENDING');
    const visibleProposals = ui.section === 'proposals'
      ? allPending
      : allPending.filter(p => p.target_id === d.id);
    const repDate = d.source_reference?.represented_date;
    const repLabel = repDate?.value ? repDate.value : 'Not stated in document';

    // Put "← Back to Documents" at the far right of .detail-actions with matching borderless styling
    const detailActions = document.querySelector('.detail-actions .actions');
    if (detailActions) {
      detailActions.style.alignItems = 'center';
      const existingBack = detailActions.querySelector('.pr-back-btn');
      if (existingBack) existingBack.remove();
      const backBtn = el('button', {
        type: 'button',
        class: 'pr-back-btn',
        onclick: () => {
          uiState.viewMode = 'list';
          applyPaperlessChrome(ui);
        }
      }, '← Back to Documents');
      backBtn.style.marginLeft = 'auto';
      detailActions.append(backBtn);
    }

    const header = el('div', { class: 'row-top' },
      el('h2', {}, d.title),
      el('div', { class: 'tags' }, tag(`ID: ${d.id}`), tag(d.category), tag(d.verification_state), tag(d.processing_status))
    );
    header.style.marginBottom = '18px';
    header.style.paddingBottom = '14px';
    header.style.borderBottom = '1px solid var(--line)';

    // Left column (Paperless-ngx Details / Claims / Links / Proposals tabs)
    const leftCol = el('div', { class: 'pr-detail-left' });
    const tabBar = el('div', { class: 'actions' });
    tabBar.style.borderBottom = '1px solid var(--line)';
    tabBar.style.paddingBottom = '10px';
    tabBar.style.marginBottom = '14px';

    const tabs = [
      { id: 'details', label: 'Details' },
      { id: 'content', label: `Claims (${claims.length})` },
      { id: 'links', label: `Links (${links.length})` },
      { id: 'proposals', label: `Proposals (${visibleProposals.length})` }
    ];
    for (const t of tabs) {
      const b = el('button', {
        type: 'button',
        class: uiState.detailTab === t.id ? 'primary' : '',
        onclick: () => {
          uiState.detailTab = t.id;
          ui.select(d.id).catch(ui.error);
        }
      }, t.label);
      b.style.padding = '5px 10px';
      b.style.fontSize = '12px';
      tabBar.append(b);
    }

    const tabBody = el('div', {});
    if (uiState.detailTab === 'details') {
      tabBody.append(
        metadata('Title', d.title),
        metadata('Category', d.category),
        metadata('Verification', d.verification_state),
        metadata('Processing', d.processing_status),
        metadata('Version', `v${d.current_version_number} (${ver.extraction_revision || 'ext_rev_01'})`),
        metadata('SHA-256', ver.sha256 ? ver.sha256.slice(0, 16) + '…' : '—'),
        metadata('Represented Date', repLabel),
        metadata('Valid Until', d.valid_until ? time(d.valid_until) : 'None'),
        metadata('Available / Updated', time(d.updated_at)),
        el('div', { class: 'tags' }, ...(d.tags || []).map(t => tag(t)))
      );
    } else if (uiState.detailTab === 'content') {
      tabBody.append(
        claims.length
          ? el('div', { class: 'fields' },
              ...claims.map(c => el('div', { class: 'attachment-card' },
                el('span', { class: 'file-symbol', 'aria-hidden': 'true' }, '¶'),
                el('div', {},
                  el('strong', {}, c.claim_text),
                  el('small', {}, `"${c.cited_text}" · [${c.start_offset}:${c.end_offset}] · ${c.verification_state}`)
                )
              ))
            )
          : el('p', { class: 'muted' }, 'No evidence claims recorded for this version.')
      );
    } else if (uiState.detailTab === 'links') {
      tabBody.append(
        links.length
          ? el('div', { class: 'fields' },
              ...links.map(l => el('div', { class: 'attachment-card' },
                el('span', { class: 'file-symbol', 'aria-hidden': 'true' }, '⇄'),
                el('div', {},
                  el('strong', {}, `${l.relationship_type}: ${l.source_id} → ${l.target_id}`),
                  el('small', {}, l.id)
                )
              ))
            )
          : el('p', { class: 'muted' }, 'No directed document links.')
      );
    } else {
      tabBody.append(
        visibleProposals.length
          ? el('div', { class: 'fields' },
              ...visibleProposals.map(p => el('div', { class: 'attachment-card' },
                el('span', { class: 'file-symbol', 'aria-hidden': 'true' }, '⚑'),
                el('div', {},
                  el('strong', {}, `${p.target_type}: ${p.target_id}`),
                  el('small', {}, p.rationale)
                ),
                ui.has('personal-records.confirm_update')
                  ? el('div', { class: 'actions' },
                      el('button', { type: 'button', class: 'primary', onclick: () => ui.action('personal-records.confirm_update', { proposal_id: p.id, decision: 'APPROVE' }) }, 'Approve'),
                      el('button', { type: 'button', onclick: () => ui.action('personal-records.confirm_update', { proposal_id: p.id, decision: 'REJECT' }) }, 'Reject')
                    )
                  : el('small', { class: 'muted' }, 'User confirmation required (blocked in agent policy)')
              ))
            )
          : el('p', { class: 'muted' }, 'No pending proposals for this record.')
      );
    }
    leftCol.append(tabBar, tabBody);

    // Right column (File-first Paperless-ngx Document Preview pane — ~75% width, fits cleanly above the fold)
    const mimeShort = (ver.mime_type || 'text/plain').split('/').pop().toUpperCase().replace('PLAIN', 'TXT');
    const accent = CATEGORY_ACCENTS[d.category] || '#475569';
    const previewTabs = el('div', { class: 'row-top' },
      el('div', { class: 'actions' },
        el('button', {
          type: 'button',
          class: uiState.previewTab === 'file' ? 'primary' : '',
          onclick: () => { uiState.previewTab = 'file'; ui.select(d.id).catch(ui.error); }
        }, 'File Preview'),
        el('button', {
          type: 'button',
          class: uiState.previewTab === 'text' ? 'primary' : '',
          onclick: () => { uiState.previewTab = 'text'; ui.select(d.id).catch(ui.error); }
        }, 'Extracted Text & Passages'),
        ver.content_base64
          ? el('button', {
              type: 'button',
              onclick: () => {
                const ext = mimeShort.toLowerCase();
                download(`${d.id}_v${d.current_version_number}.${ext}`, ver.mime_type || 'application/octet-stream', base64ToBytes(ver.content_base64));
              }
            }, 'Download file')
          : null
      ),
      tag(mimeShort)
    );
    previewTabs.style.marginBottom = '12px';
    previewTabs.style.alignItems = 'center';

    let fileBody;
    if (uiState.previewTab === 'file') {
      if (ver.mime_type?.startsWith('image/') && ver.content_base64) {
        const img = el('img', { src: base64ToBlobUrl(ver.content_base64, ver.mime_type), alt: d.title });
        img.style.width = '100%';
        img.style.maxHeight = '620px';
        img.style.objectFit = 'contain';
        img.style.borderRadius = '4px';
        fileBody = img;
      } else if (ver.raw_text && d.processing_status !== 'EXTRACTION_FAILED') {
        const pageImg = renderTextPageToBlobImg(d.title, ver.raw_text, mimeShort, {
          width: 820,
          height: 1040,
          fontSize: 16,
          lineHeight: 25,
          maxLines: 34,
          accent
        });
        pageImg.style.objectFit = 'contain';
        pageImg.style.maxHeight = '610px';
        pageImg.style.borderRadius = '3px';
        pageImg.style.boxShadow = '0 6px 20px rgba(0, 0, 0, 0.25)';
        const frame = el('div', {}, pageImg);
        frame.style.background = '#525659';
        frame.style.padding = '16px';
        frame.style.borderRadius = '8px';
        fileBody = frame;
      } else {
        fileBody = el('p', { class: 'muted' }, 'Text extraction unavailable for this file (original bytes preserved). Use Download file to inspect.');
      }
    } else {
      fileBody = renderHighlightedText(ver.raw_text, claims, d.processing_status);
    }

    const rightCol = el('div', { class: 'pr-detail-preview' },
      previewTabs,
      fileBody
    );
    rightCol.style.margin = '0';
    rightCol.style.padding = '0';

    const splitGrid = el('div', { class: 'pr-detail-split' }, leftCol, rightCol);
    splitGrid.style.display = 'grid';
    splitGrid.style.gridTemplateColumns = 'minmax(260px, 320px) minmax(0, 1fr)';
    splitGrid.style.gap = '24px';
    splitGrid.style.alignItems = 'start';

    const article = el('article', { class: 'record-detail' }, header, splitGrid);
    article.style.maxWidth = '1280px';
    article.style.padding = '24px';
    return article;
  }
};

mount(config);
