import { mount, el, time, metadata, tag, transfer } from '/shared/client.js';

const uiState = {
  limit: 20,
  offset: 0,
  category: '',
  verificationState: '',
  lastQuery: '',
  total: 0,
  allTotal: 0,
  categoryCounts: {},
  lastSection: 'all',
  viewMode: 'list', // 'list' | 'detail'
  detailTab: 'details' // 'details' | 'content' | 'links' | 'proposals'
};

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
    sidebar.style.padding = '18px 14px';
    sidebar.style.gap = '18px';
  }

  const brandMark = document.querySelector('.brand-mark');
  if (brandMark) brandMark.style.background = '#17541f';

  // Move global actions (Upload, Import, Check expiries) into the top toolbar like Paperless-ngx
  const toolbar = document.querySelector('.toolbar');
  const sidebarActions = document.querySelector('.sidebar > .actions');
  if (toolbar) {
    toolbar.style.height = '64px';
    toolbar.style.padding = '12px 24px';
    toolbar.style.gap = '10px';
    const searchInput = toolbar.querySelector('input[type="search"]');
    if (searchInput) {
      searchInput.style.height = '40px';
      searchInput.style.padding = '0 14px';
    }
    const refreshBtn = toolbar.querySelector('button:last-child');
    if (refreshBtn) {
      refreshBtn.style.height = '40px';
      refreshBtn.style.padding = '0 12px';
    }
    if (sidebarActions && sidebarActions.children.length > 0) {
      sidebarActions.style.display = 'none';
      let topActions = toolbar.querySelector('.pr-top-actions');
      if (!topActions) {
        topActions = el('div', { class: 'actions pr-top-actions' });
        topActions.style.display = 'flex';
        topActions.style.gap = '6px';
        topActions.style.alignItems = 'center';
        toolbar.insertBefore(topActions, refreshBtn);
      }
      topActions.replaceChildren(...[...sidebarActions.children].map(btn => {
        btn.classList.remove('primary');
        btn.style.whiteSpace = 'nowrap';
        btn.style.height = '40px';
        btn.style.padding = '0 12px';
        btn.style.border = '0';
        btn.style.background = 'transparent';
        btn.style.boxShadow = 'none';
        btn.style.color = '#637087';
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
    return {
      proposals: propRes.proposals || [],
      links: linkRes.links || []
    };
  },
  sections: ui => {
    const pendingCount = (ui.aux.proposals || []).filter(p => p.status === 'PENDING').length;
    return [
      { id: 'all', label: `Documents (${uiState.allTotal})`, symbol: '📁', count: false, filter: () => true },
      { id: 'proposals', label: `Proposals (${pendingCount})`, symbol: '📝', count: false, filter: () => true }
    ];
  },
  renderList: (shown, ui) => {
    syncSectionFilters(ui.section, ui);
    applyPaperlessChrome(ui);

    const countBadge = document.querySelector('.collection-count');
    if (countBadge) countBadge.textContent = String(uiState.total);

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

    const searchInput = document.querySelector('input[type="search"]');
    const queryVal = searchInput?.value || '';
    const hasFilters = Boolean(uiState.category || uiState.verificationState || queryVal);
    const clearBtn = hasFilters
      ? el('button', {
          type: 'button',
          onclick: () => {
            uiState.category = '';
            uiState.verificationState = '';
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

    const filterRow = el('div', { class: 'actions' }, catSelect, stateSelect, clearBtn);
    filterRow.style.padding = '0 22px 12px';
    filterRow.style.alignItems = 'center';

    const startIdx = uiState.total === 0 ? 0 : uiState.offset + 1;
    const endIdx = Math.min(uiState.offset + shown.length, uiState.total);
    const activeTags = [];
    if (uiState.category) activeTags.push(tag(`category:${uiState.category}`));
    if (uiState.verificationState) activeTags.push(tag(`state:${uiState.verificationState}`));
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
      const grid = el('div', { class: 'pr-card-grid' });
      grid.style.display = 'grid';
      grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(200px, 1fr))';
      grid.style.gap = '14px';
      grid.style.padding = '16px 22px';
      for (const d of shown) {
        const isFailed = d.processing_status === 'EXTRACTION_FAILED';
        const mimeShort = (d.mime_type || 'text/plain').split('/').pop().toUpperCase().replace('PLAIN', 'TXT');
        const repDate = d.source_reference?.represented_date || d.represented_date;
        const dateLabel = repDate?.value ? repDate.value : time(d.updated_at);

        // Actual document thumbnail rendered from synthetic preview_text, or compact file-type fallback
        let thumbBody;
        if (d.preview_text && !isFailed) {
          const excerpt = el('pre', {}, d.preview_text);
          excerpt.style.margin = '0';
          excerpt.style.fontSize = '9.5px';
          excerpt.style.lineHeight = '1.35';
          excerpt.style.color = '#3b4758';
          excerpt.style.whiteSpace = 'pre-wrap';
          excerpt.style.overflow = 'hidden';
          excerpt.style.maxHeight = '106px';
          excerpt.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, monospace';
          thumbBody = excerpt;
        } else {
          const fallback = el('div', {},
            el('strong', {}, mimeShort),
            el('small', {}, isFailed ? 'Text unavailable' : 'No preview')
          );
          fallback.style.textAlign = 'center';
          fallback.style.padding = '20px 8px';
          fallback.style.color = '#6e7c91';
          thumbBody = fallback;
        }

        const catBadge = tag(d.category);
        catBadge.style.position = 'absolute';
        catBadge.style.top = '6px';
        catBadge.style.right = '6px';

        const thumb = el('div', {}, catBadge, thumbBody);
        thumb.style.position = 'relative';
        thumb.style.background = d.preview_text && !isFailed ? '#ffffff' : '#f1f4f8';
        thumb.style.border = '1px solid #e2e7ef';
        thumb.style.borderRadius = '6px';
        thumb.style.padding = '10px';
        thumb.style.height = '132px';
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
            uiState.viewMode = 'detail';
            ui.select(d.id).catch(ui.error);
          }
        }, 'Preview');
        openAction.style.width = '100%';
        openAction.style.padding = '6px 10px';
        openAction.style.fontSize = '12px';
        openAction.style.borderRadius = '6px';

        const card = el('div', {
          class: 'record',
          'data-record-id': d.id,
          role: 'button',
          tabindex: '0',
          onclick: () => {
            uiState.viewMode = 'detail';
            ui.select(d.id).catch(ui.error);
          }
        },
          thumb,
          titleEl,
          metaRowCard,
          el('div', { class: 'tags' },
            tag(d.verification_state),
            isFailed ? tag('TEXT_UNAVAILABLE') : null
          ),
          openAction
        );
        card.style.border = '1px solid var(--line)';
        card.style.boxShadow = 'none';
        card.style.borderRadius = '8px';
        card.style.padding = '12px';
        card.style.minHeight = '320px';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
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
    const repLabel = repDate
      ? (repDate.value ? `${repDate.value} (${repDate.precision}, ${repDate.provenance})` : `Unresolved (${repDate.provenance})`)
      : '—';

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

    // Right column (Paperless-ngx Document Preview pane — prominent white sheet)
    const rightCol = el('div', { class: 'query-result pr-detail-preview' },
      el('h3', {}, 'Document Preview & Passage Anchors'),
      renderHighlightedText(ver.raw_text, claims, d.processing_status)
    );
    rightCol.style.margin = '0';
    rightCol.style.minHeight = '560px';
    rightCol.style.padding = '24px 28px';
    rightCol.style.background = '#ffffff';
    rightCol.style.border = '1px solid #d7dde6';
    rightCol.style.boxShadow = '0 2px 8px rgba(15, 23, 42, 0.04)';

    const splitGrid = el('div', { class: 'pr-detail-split' }, leftCol, rightCol);
    splitGrid.style.display = 'grid';
    splitGrid.style.gridTemplateColumns = 'minmax(300px, 380px) minmax(0, 1fr)';
    splitGrid.style.gap = '24px';
    splitGrid.style.alignItems = 'start';

    const article = el('article', { class: 'record-detail' }, header, splitGrid);
    article.style.maxWidth = '1280px';
    article.style.padding = '24px';
    return article;
  }
};

mount(config);
