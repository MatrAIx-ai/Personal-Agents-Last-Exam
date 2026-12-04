import { el, human, tag, metadata } from '/shared/client.js';

/**
 * Hearth Household Dashboard Controller
 * Styled after Home Assistant (Lovelace sections, 56px top app bar, collapsible
 * left icon rail, centered summary chips, and 2-column tile cards per room)
 * using CSSOM styles (CSP-safe) and backed live by Hearth MCP tools.
 */
(async function main() {
  document.title = 'Hearth · PALE';
  document.body.dataset.app = 'hearth';

  const css = (node, styles) => {
    Object.assign(node.style, styles);
    return node;
  };

  css(document.body, {
    margin: '0',
    background: '#fafafa',
    color: '#212121',
    fontFamily: 'Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  });

  const HA_BLUE = '#03a9f4';
  const HA_BLUE_DARK = '#0288d1';
  const HA_BORDER = '#e0e0e0';
  const HA_BG = '#fafafa';
  const HA_CARD = '#ffffff';
  const HA_MUTED = '#616161';

  let csrf = '';
  let tools = [];
  let version = { epoch: 1, revision: 0 };
  let propertyData = null;
  let rooms = [];
  let budget = { total_cap: 0, spent: 0, reserved: 0 };
  let purchases = [];
  let inventory = [];
  let issues = [];
  let residents = [];

  let activeTab = 'overview';
  let navExpanded = false;
  let selectedRoomId = null;
  let selectedRoomDetail = null;
  let selectedItemId = null;
  let selectedIssueId = null;
  let selectedPurchaseId = null;
  let selectedResidentId = null;
  let searchQuery = '';
  let statusFilter = '';
  let categoryFilter = '';
  let busy = false;

  const statusBar = css(
    el('p', { role: 'status', 'aria-live': 'polite', id: 'status' }, 'Connecting…'),
    {
      margin: '0',
      padding: '4px 24px',
      fontSize: '11px',
      color: HA_MUTED,
      background: HA_BG,
      height: 'auto',
      minHeight: '24px'
    }
  );

  const rail = css(el('aside', { 'aria-label': 'Hearth navigation' }), {
    background: HA_CARD,
    borderRight: `1px solid ${HA_BORDER}`,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    padding: '8px',
    gap: '6px',
    position: 'sticky',
    top: '0',
    height: '100vh',
    zIndex: '40',
    flexShrink: '0',
    width: '56px',
    transition: 'width .15s ease'
  });

  const nav = css(el('nav', { 'aria-label': 'Hearth sections' }), {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    flex: '1'
  });

  const railToggle = css(
    el('button', {
      type: 'button',
      title: 'Toggle navigation labels',
      'aria-label': 'Toggle navigation labels',
      onclick: () => {
        navExpanded = !navExpanded;
        rail.style.width = navExpanded ? '210px' : '56px';
        renderNav();
        renderRailFoot();
      }
    }, '☰'),
    {
      border: '0',
      background: 'transparent',
      height: '40px',
      borderRadius: '8px',
      fontSize: '18px',
      color: '#424242',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '0 8px'
    }
  );

  const railFoot = css(el('div', {}), {
    marginTop: 'auto',
    paddingTop: '8px',
    borderTop: `1px solid ${HA_BORDER}`,
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  });

  const topTitle = css(el('h1', {}, 'Hearth'), {
    margin: '0',
    fontSize: '18px',
    fontWeight: '500',
    color: '#212121',
    letterSpacing: '0'
  });
  const topSubtitle = css(el('span', {}, ''), {
    fontSize: '12px',
    color: HA_MUTED,
    marginLeft: '10px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis'
  });

  const searchInput = css(
    el('input', {
      type: 'search',
      placeholder: 'Search rooms, items, maintenance, purchases…',
      'aria-label': 'Search',
      oninput: () => {
        searchQuery = searchInput.value.trim().toLowerCase();
        renderWorkspace();
      }
    }),
    {
      width: '260px',
      maxWidth: '34vw',
      border: `1px solid ${HA_BORDER}`,
      borderRadius: '20px',
      background: '#f5f5f5',
      padding: '6px 14px',
      fontSize: '13px',
      color: '#212121'
    }
  );

  const topActions = css(el('div', {}), {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginLeft: 'auto'
  });

  const refreshBtn = css(
    el('button', {
      type: 'button',
      title: 'Refresh state',
      'aria-label': 'Refresh state',
      onclick: () => refreshAll().catch(showError)
    }, '↻ Refresh'),
    {
      border: `1px solid ${HA_BORDER}`,
      background: HA_CARD,
      borderRadius: '18px',
      padding: '6px 12px',
      fontSize: '12px',
      color: '#424242',
      whiteSpace: 'nowrap'
    }
  );

  const topHeader = css(
    el(
      'header',
      {},
      css(el('div', {}, topTitle, topSubtitle), { display: 'flex', alignItems: 'baseline', minWidth: '0' }),
      topActions
    ),
    {
      height: '56px',
      background: HA_CARD,
      borderBottom: `1px solid ${HA_BORDER}`,
      padding: '0 20px',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      position: 'sticky',
      top: '0',
      zIndex: '30'
    }
  );

  const chipsBar = css(el('div', { 'aria-label': 'Household summary' }), {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: '8px',
    padding: '14px 20px 6px'
  });

  const mainContent = css(el('div', {}), {
    flex: '1',
    minWidth: '0'
  });

  const shell = css(
    el(
      'div',
      {},
      rail,
      css(
        el('main', {}, topHeader, statusBar, chipsBar, mainContent),
        { flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', background: HA_BG, minHeight: '100vh' }
      )
    ),
    {
      display: 'flex',
      minHeight: '100vh',
      background: HA_BG
    }
  );

  rail.append(railToggle, nav, railFoot);

  const dialog = el('dialog', { 'aria-label': 'Hearth action' });
  const form = el('form', {});
  const formTitle = el('h2', {});
  const formFields = el('div', { class: 'fields' });
  const formError = el('p', { role: 'alert', class: 'form-error' });
  const formSubmit = el('button', { type: 'submit', class: 'primary' }, 'Submit');
  const formCancel = el('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel');
  form.append(formTitle, formFields, formError, el('div', { class: 'form-actions' }, formCancel, formSubmit));
  dialog.append(form);

  const appRoot = document.querySelector('#app');
  appRoot.setAttribute('aria-busy', 'true');
  appRoot.replaceChildren(shell, dialog);

  function showError(err) {
    statusBar.textContent = err?.message || String(err);
    statusBar.dataset.error = 'true';
    statusBar.style.color = '#b71c1c';
    statusBar.style.background = '#ffebee';
  }

  function showStatus(msg) {
    statusBar.textContent = msg;
    delete statusBar.dataset.error;
    statusBar.style.color = HA_MUTED;
    statusBar.style.background = HA_BG;
  }

  async function request(url, method = 'GET', body) {
    const res = await fetch(url, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
      ...(method === 'POST' ? { body: JSON.stringify(body) } : {})
    });
    const out = await res.json();
    if (!res.ok) throw Error(out.error || 'Request failed');
    return out;
  }

  async function callTool(name, args = {}) {
    const res = await request('/api/call', 'POST', { name, arguments: args });
    if (!['ok', 'committed', 'ready'].includes(res.status)) {
      throw Object.assign(Error(res.message || res.status), { code: res.status });
    }
    if (res.version) version = res.version;
    return res;
  }

  const hasTool = (name) => tools.some((t) => t.name === name);

  async function selectRoom(roomId) {
    selectedRoomId = roomId;
    if (hasTool('hearth.get_room')) {
      const res = await callTool('hearth.get_room', { room_id: roomId });
      selectedRoomDetail = res;
      const roomItems = res.active_items || [];
      if (!roomItems.some((i) => i.id === selectedItemId)) {
        selectedItemId = roomItems[0]?.id || null;
      }
    }
    renderWorkspace();
  }

  async function refreshAll() {
    appRoot.setAttribute('aria-busy', 'true');
    try {
      const discovered = await request('/api/tools');
      tools = discovered.tools || [];

      const [propRes, invRes, issRes] = await Promise.all([
        callTool('hearth.get_property', {}),
        callTool('hearth.list_inventory', {}),
        callTool('hearth.list_maintenance_issues', {})
      ]);

      propertyData = propRes.property;
      rooms = propRes.rooms || [];
      budget = propRes.budget || { total_cap: 0, spent: 0, reserved: 0 };
      purchases = propRes.purchases || [];
      inventory = invRes.items || [];
      issues = issRes.issues || [];

      if (!selectedRoomId || !rooms.some((r) => r.id === selectedRoomId)) {
        selectedRoomId = rooms[0]?.id || null;
      }
      if (selectedRoomId && hasTool('hearth.get_room')) {
        selectedRoomDetail = await callTool('hearth.get_room', { room_id: selectedRoomId });
      }
      if (!selectedItemId || !inventory.some((i) => i.id === selectedItemId)) {
        selectedItemId = inventory[0]?.id || null;
      }
      if (!selectedIssueId || !issues.some((i) => i.id === selectedIssueId)) {
        selectedIssueId = issues[0]?.id || null;
      }
      if (!selectedPurchaseId || !purchases.some((p) => p.id === selectedPurchaseId)) {
        selectedPurchaseId = purchases[0]?.id || null;
      }

      if (hasTool('hearth.get_resident_profile')) {
        const knownIds = ['person_nassim_01', 'person_partner_02', 'person_elena_01', 'person_samira_01'];
        const settled = await Promise.allSettled(knownIds.map((id) => callTool('hearth.get_resident_profile', { person_id: id })));
        residents = settled.filter((r) => r.status === 'fulfilled' && r.value.resident).map((r) => r.value.resident);
        if (!selectedResidentId || !residents.some((r) => r.person_id === selectedResidentId)) {
          selectedResidentId = residents[0]?.person_id || null;
        }
      }

      const available = budget.total_cap - (budget.spent + budget.reserved);
      topSubtitle.textContent = propertyData?.address || 'Household';

      renderTopActions();
      renderNav();
      renderRailFoot();
      renderChips();
      renderWorkspace();
      showStatus(`Synced · ${propertyData?.address || 'Hearth'} · Available budget $${available.toFixed(2)}`);
    } finally {
      appRoot.setAttribute('aria-busy', 'false');
    }
  }

  function renderTopActions() {
    const nodes = [searchInput];
    if (hasTool('hearth.request_purchase')) {
      nodes.push(
        css(
          el('button', {
            type: 'button',
            onclick: () => openToolModal('Request purchase', 'hearth.request_purchase', { target_room_id: selectedRoomId || rooms[0]?.id || '' })
          }, '+ Request purchase'),
          {
            background: HA_BLUE_DARK,
            borderColor: HA_BLUE_DARK,
            color: '#ffffff',
            borderRadius: '18px',
            padding: '6px 14px',
            fontSize: '12px',
            fontWeight: '500',
            whiteSpace: 'nowrap'
          }
        )
      );
    }
    if (hasTool('hearth.report_maintenance_issue')) {
      nodes.push(
        css(
          el('button', {
            type: 'button',
            onclick: () => openToolModal('Report maintenance issue', 'hearth.report_maintenance_issue', { severity: 'minor' })
          }, 'Report issue'),
          {
            background: HA_CARD,
            border: `1px solid ${HA_BORDER}`,
            color: '#424242',
            borderRadius: '18px',
            padding: '6px 12px',
            fontSize: '12px',
            whiteSpace: 'nowrap'
          }
        )
      );
    }
    nodes.push(refreshBtn);
    topActions.replaceChildren(...nodes);
  }

  function renderNav() {
    const pendingCount = purchases.filter((p) => p.status === 'pending_approval').length;
    const tabs = [
      { id: 'overview', label: 'Overview', symbol: '⌂\uFE0E', size: '18px', count: '' },
      { id: 'rooms', label: 'Rooms & Floor Plan', symbol: '⊞', size: '17px', count: rooms.length },
      { id: 'inventory', label: 'Inventory', symbol: '◫', size: '17px', count: inventory.length },
      { id: 'maintenance', label: 'Maintenance', symbol: '⚙\uFE0E', size: '17px', count: issues.length },
      { id: 'budget', label: 'Budget & Purchases', symbol: '$', size: '16px', count: pendingCount || purchases.length },
      { id: 'residents', label: 'Residents', symbol: '☺\uFE0E', size: '18px', count: residents.length }
    ];
    nav.replaceChildren(
      ...tabs.map((t) => {
        const active = activeTab === t.id;
        return css(
          el(
            'button',
            {
              type: 'button',
              title: t.label,
              'aria-label': t.label,
              'aria-current': active ? 'page' : false,
              onclick: () => {
                activeTab = t.id;
                renderNav();
                renderWorkspace();
              }
            },
            css(el('span', { 'aria-hidden': 'true' }, t.symbol), {
              fontSize: t.size,
              lineHeight: '1',
              width: '22px',
              height: '22px',
              display: 'inline-grid',
              placeItems: 'center',
              flexShrink: '0',
              fontVariantEmoji: 'text',
              fontWeight: t.id === 'budget' ? '600' : '400'
            }),
            navExpanded ? css(el('span', {}, t.label), { fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }) : null,
            navExpanded && t.count !== '' ? css(el('small', {}, String(t.count)), { marginLeft: 'auto', fontSize: '11px', color: active ? HA_BLUE_DARK : HA_MUTED }) : null
          ),
          {
            display: 'flex',
            alignItems: 'center',
            justifyContent: navExpanded ? 'flex-start' : 'center',
            gap: '10px',
            border: '0',
            borderRadius: '8px',
            height: '40px',
            padding: navExpanded ? '0 10px' : '0',
            background: active ? '#e1f5fe' : 'transparent',
            color: active ? HA_BLUE_DARK : '#616161',
            fontWeight: active ? '600' : '400'
          }
        );
      })
    );
  }

  function renderRailFoot() {
    const badge = css(el('div', { title: `${propertyData?.address || 'Household'} · v${version.epoch}.${version.revision}` }, 'H'), {
      width: '32px',
      height: '32px',
      borderRadius: '50%',
      background: '#e1f5fe',
      color: HA_BLUE_DARK,
      display: 'grid',
      placeItems: 'center',
      fontSize: '13px',
      fontWeight: '600',
      flexShrink: '0'
    });
    if (navExpanded) {
      railFoot.replaceChildren(
        css(
          el(
            'div',
            {},
            badge,
            el('div', {}, css(el('strong', {}, propertyData?.address || 'Household'), { fontSize: '11px', display: 'block' }), css(el('small', {}, `v${version.epoch}.${version.revision}`), { fontSize: '10px', color: HA_MUTED }))
          ),
          { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px' }
        )
      );
    } else {
      railFoot.replaceChildren(css(el('div', {}, badge), { display: 'flex', justifyContent: 'center', padding: '4px 0' }));
    }
  }

  function haChip(icon, text, onclick) {
    return css(
      el('button', { type: 'button', onclick }, css(el('span', { 'aria-hidden': 'true' }, icon), { fontSize: '13px' }), el('span', {}, text)),
      {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 14px',
        borderRadius: '18px',
        border: `1px solid ${HA_BORDER}`,
        background: HA_CARD,
        fontSize: '12px',
        fontWeight: '500',
        color: '#212121',
        boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
      }
    );
  }

  function renderChips() {
    const activeCount = inventory.filter((i) => i.status === 'active').length;
    const storedCount = inventory.filter((i) => i.status === 'stored').length;
    const openIssues = issues.filter((i) => !['resolved', 'cancelled'].includes(i.status)).length;
    const available = budget.total_cap - (budget.spent + budget.reserved);

    chipsBar.replaceChildren(
      haChip('⌂', `${rooms.length} rooms · ${propertyData?.total_area_sqm || 0} m²`, () => { activeTab = 'rooms'; renderNav(); renderWorkspace(); }),
      haChip('◫', `${activeCount} active · ${storedCount} stored`, () => { activeTab = 'inventory'; renderNav(); renderWorkspace(); }),
      haChip('⚙', `${openIssues} open issues`, () => { activeTab = 'maintenance'; renderNav(); renderWorkspace(); }),
      haChip('$', `$${available.toFixed(0)} available`, () => { activeTab = 'budget'; renderNav(); renderWorkspace(); }),
      haChip('☺', `${residents.length} residents`, () => { activeTab = 'residents'; renderNav(); renderWorkspace(); })
    );
  }

  function renderWorkspace() {
    const tabLabels = {
      overview: 'Overview',
      rooms: 'Rooms & Floor Plan',
      inventory: 'Inventory',
      maintenance: 'Maintenance',
      budget: 'Budget & Purchases',
      residents: 'Residents'
    };
    topTitle.textContent = tabLabels[activeTab] || 'Hearth';

    if (activeTab === 'overview') return renderOverviewWorkspace();
    if (activeTab === 'rooms') return renderRoomsWorkspace();
    if (activeTab === 'inventory') return renderInventoryWorkspace();
    if (activeTab === 'maintenance') return renderMaintenanceWorkspace();
    if (activeTab === 'budget') return renderBudgetWorkspace();
    if (activeTab === 'residents') return renderResidentsWorkspace();
  }

  function haSection(icon, title, meta, bodyNode, onHeaderClick) {
    const headBtn = css(
      el(
        'button',
        { type: 'button', onclick: onHeaderClick },
        css(el('span', { 'aria-hidden': 'true' }, icon), { fontSize: '15px', color: '#424242' }),
        css(el('span', {}, title), { fontSize: '15px', fontWeight: '500', color: '#212121' }),
        meta ? css(el('span', {}, meta), { marginLeft: 'auto', fontSize: '12px', color: HA_MUTED }) : null
      ),
      {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        width: '100%',
        border: '0',
        background: 'transparent',
        padding: '4px 2px 10px',
        textAlign: 'left',
        cursor: onHeaderClick ? 'pointer' : 'default'
      }
    );
    return css(el('section', {}, headBtn, bodyNode), { display: 'flex', flexDirection: 'column', minWidth: '0' });
  }

  function haTile(icon, bg, fg, title, subtitle, onclick) {
    return css(
      el(
        'button',
        { type: 'button', onclick },
        css(el('span', { 'aria-hidden': 'true' }, icon), {
          width: '36px',
          height: '36px',
          borderRadius: '50%',
          background: bg,
          color: fg,
          display: 'grid',
          placeItems: 'center',
          fontSize: '15px',
          flexShrink: '0'
        }),
        css(
          el(
            'span',
            {},
            css(el('strong', {}, title), {
              display: 'block',
              fontSize: '13px',
              fontWeight: '500',
              color: '#212121',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }),
            css(el('small', {}, subtitle), {
              display: 'block',
              fontSize: '11px',
              color: HA_MUTED,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              marginTop: '2px'
            })
          ),
          { minWidth: '0', flex: '1', textAlign: 'left' }
        )
      ),
      {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '10px 12px',
        background: HA_CARD,
        border: `1px solid ${HA_BORDER}`,
        borderRadius: '12px',
        minWidth: '0',
        width: '100%',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
      }
    );
  }

  function itemVisual(item) {
    if (item.condition === 'broken') return { icon: '!', bg: '#ffebee', fg: '#c62828' };
    if (item.condition === 'degraded') return { icon: '⚠', bg: '#fff8e1', fg: '#f57f17' };
    if (item.is_heirloom) return { icon: '★', bg: '#fef3c7', fg: '#b45309' };
    if (item.category === 'appliance') return { icon: '⚙', bg: '#e1f5fe', fg: HA_BLUE_DARK };
    if (item.category === 'decor') return { icon: '❖', bg: '#e8f5e9', fg: '#2e7d32' };
    return { icon: '◫', bg: '#fff3e0', fg: '#ef6c00' };
  }

  function renderOverviewWorkspace() {
    const available = budget.total_cap - (budget.spent + budget.reserved);
    const grid = css(el('div', {}), {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
      gap: '20px',
      padding: '10px 24px 32px',
      maxWidth: '1440px',
      width: '100%',
      margin: '0 auto'
    });

    // Welcome / Household summary section (mirrors Home Assistant Welcome card)
    const welcomeCard = css(
      el(
        'div',
        {},
        css(
          el(
            'div',
            {},
            el('div', {}, css(el('strong', {}, propertyData?.address || 'Hearth Household'), { fontSize: '14px', display: 'block' }), css(el('small', {}, `${propertyData?.total_area_sqm || 0} m² · ${rooms.length} rooms · v${version.epoch}.${version.revision}`), { fontSize: '12px', color: HA_MUTED })),
            css(
              el('button', {
                type: 'button',
                onclick: () => {
                  activeTab = 'rooms';
                  renderNav();
                  renderWorkspace();
                }
              }, 'Open floor plan'),
              {
                background: HA_BLUE_DARK,
                borderColor: HA_BLUE_DARK,
                color: '#ffffff',
                borderRadius: '20px',
                padding: '8px 16px',
                fontSize: '12px',
                fontWeight: '500',
                whiteSpace: 'nowrap'
              }
            )
          ),
          { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }
        ),
        css(
          el('p', {}, `Manage 2D room layouts, household inventory, appliance maintenance, and resident-approved purchases. Available budget: $${available.toFixed(2)} of $${budget.total_cap.toFixed(2)}.`),
          { fontSize: '13px', color: '#424242', lineHeight: '1.5', margin: '0 0 12px' }
        ),
        css(
          el('button', {
            type: 'button',
            onclick: () => {
              activeTab = 'budget';
              renderNav();
              renderWorkspace();
            }
          }, 'View budget & purchases'),
          { border: '0', background: 'transparent', padding: '0', color: HA_BLUE_DARK, fontSize: '13px', fontWeight: '500' }
        )
      ),
      {
        background: HA_CARD,
        border: `1px solid ${HA_BORDER}`,
        borderRadius: '12px',
        padding: '16px',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
      }
    );

    const sections = [];
    if (!searchQuery) {
      sections.push(haSection('👋', 'Welcome', null, welcomeCard, null));
    }

    // Room sections with 2-column tile cards
    for (const r of rooms) {
      const allRoomItems = inventory.filter((i) => i.room_id === r.id && i.status !== 'disposed');
      const shownItems = allRoomItems.filter((i) => !searchQuery || `${i.name} ${r.name} ${i.category}`.toLowerCase().includes(searchQuery));
      if (searchQuery && shownItems.length === 0 && !r.name.toLowerCase().includes(searchQuery)) continue;

      const tileGrid = css(el('div', {}), {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: '8px'
      });

      const visible = shownItems.slice(0, 6);
      for (const item of visible) {
        const vis = itemVisual(item);
        const sub = Array.isArray(item.coordinates)
          ? `[${item.coordinates.join(', ')}] cm`
          : human(item.status);
        tileGrid.append(
          haTile(vis.icon, vis.bg, vis.fg, item.name, sub, () => {
            selectedRoomId = r.id;
            selectedItemId = item.id;
            activeTab = 'rooms';
            renderNav();
            selectRoom(r.id).catch(showError);
          })
        );
      }

      if (shownItems.length > 6) {
        tileGrid.append(
          haTile('→', '#f5f5f5', '#424242', `+${shownItems.length - 6} more items`, 'Open 2D floor plan', () => {
            selectedRoomId = r.id;
            activeTab = 'rooms';
            renderNav();
            selectRoom(r.id).catch(showError);
          })
        );
      }

      if (shownItems.length === 0) {
        tileGrid.append(css(el('p', {}, 'No active items in this room.'), { fontSize: '12px', color: HA_MUTED, gridColumn: '1 / -1', margin: '4px 0' }));
      }

      sections.push(
        haSection(r.is_storage ? '📦' : '🛋', r.name, `${r.dimensions_cm[0]}×${r.dimensions_cm[1]} cm · ${allRoomItems.length}`, tileGrid, () => {
          selectedRoomId = r.id;
          activeTab = 'rooms';
          renderNav();
          selectRoom(r.id).catch(showError);
        })
      );
    }

    // Maintenance section
    const shownIssues = issues.filter((iss) => !searchQuery || `${iss.description} ${iss.status} ${iss.severity}`.toLowerCase().includes(searchQuery));
    if (!searchQuery || shownIssues.length > 0) {
      const issGrid = css(el('div', {}), { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' });
      for (const iss of shownIssues.slice(0, 4)) {
        const isCrit = iss.severity === 'critical';
        const isDone = ['resolved', 'cancelled'].includes(iss.status);
        issGrid.append(
          haTile(
            isDone ? '✓' : '⚙',
            isDone ? '#e8f5e9' : isCrit ? '#ffebee' : '#fff8e1',
            isDone ? '#2e7d32' : isCrit ? '#c62828' : '#ef6c00',
            iss.description,
            `${human(iss.status)} · ${human(iss.severity)}`,
            () => {
              selectedIssueId = iss.id;
              activeTab = 'maintenance';
              renderNav();
              renderWorkspace();
            }
          )
        );
      }
      sections.push(
        haSection('⚙', 'Maintenance', `${issues.length} total`, issGrid, () => {
          activeTab = 'maintenance';
          renderNav();
          renderWorkspace();
        })
      );
    }

    // Budget & Purchases section
    const shownPurchases = purchases.filter((p) => !searchQuery || `${p.item_name} ${p.status}`.toLowerCase().includes(searchQuery));
    if (!searchQuery || shownPurchases.length > 0) {
      const budgetGrid = css(el('div', {}), { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' });
      budgetGrid.append(
        haTile('$', '#e1f5fe', HA_BLUE_DARK, `$${available.toFixed(2)}`, `Available of $${budget.total_cap.toFixed(0)}`, () => {
          activeTab = 'budget';
          renderNav();
          renderWorkspace();
        }),
        haTile('⏳', '#fff3e0', '#ef6c00', `$${budget.reserved.toFixed(2)}`, `Reserved · Spent $${budget.spent.toFixed(0)}`, () => {
          activeTab = 'budget';
          renderNav();
          renderWorkspace();
        })
      );
      for (const p of shownPurchases.slice(0, 4)) {
        budgetGrid.append(
          haTile(
            p.status === 'approved' ? '✓' : p.status === 'pending_approval' ? '⏳' : '×',
            p.status === 'approved' ? '#e8f5e9' : p.status === 'pending_approval' ? '#fff8e1' : '#f5f5f5',
            p.status === 'approved' ? '#2e7d32' : p.status === 'pending_approval' ? '#f57f17' : '#616161',
            p.item_name,
            `$${p.cost_usd.toFixed(2)} · ${human(p.status)}`,
            () => {
              selectedPurchaseId = p.id;
              activeTab = 'budget';
              renderNav();
              renderWorkspace();
            }
          )
        );
      }
      sections.push(
        haSection('$', 'Budget & Purchases', `${purchases.length} requests`, budgetGrid, () => {
          activeTab = 'budget';
          renderNav();
          renderWorkspace();
        })
      );
    }

    grid.replaceChildren(...sections);
    mainContent.replaceChildren(grid);
  }

  function twoPaneLayout(listTitle, listCount, filterNode, listNodes, detailNode) {
    const pane = css(el('div', {}), {
      display: 'grid',
      gridTemplateColumns: 'minmax(290px, 34%) minmax(0, 1fr)',
      gap: '16px',
      padding: '12px 24px 28px',
      maxWidth: '1440px',
      width: '100%',
      margin: '0 auto',
      alignItems: 'start'
    });

    const leftCard = css(
      el(
        'section',
        { 'aria-label': listTitle },
        css(
          el(
            'div',
            {},
            css(el('h2', {}, listTitle), { margin: '0', fontSize: '16px', fontWeight: '500' }),
            css(el('span', {}, String(listCount)), { fontSize: '11px', background: '#f5f5f5', padding: '2px 8px', borderRadius: '10px', color: HA_MUTED })
          ),
          { display: 'flex', alignItems: 'center', gap: '8px', padding: '14px 16px', borderBottom: `1px solid ${HA_BORDER}` }
        ),
        filterNode || null,
        css(el('div', {}, ...listNodes), { maxHeight: '72vh', overflowY: 'auto' })
      ),
      {
        background: HA_CARD,
        border: `1px solid ${HA_BORDER}`,
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
      }
    );

    const rightCard = css(el('section', { 'aria-label': 'Details' }, detailNode), {
      background: HA_CARD,
      border: `1px solid ${HA_BORDER}`,
      borderRadius: '12px',
      overflow: 'hidden',
      boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
    });

    pane.replaceChildren(leftCard, rightCard);
    mainContent.replaceChildren(pane);
  }

  function listRow(title, subtitle, selected, onclick, extra = {}) {
    return css(
      el(
        'button',
        {
          type: 'button',
          class: 'record',
          'aria-pressed': String(selected),
          onclick,
          ...extra
        },
        css(el('span', { class: 'record-title' }, title), { fontWeight: '500', fontSize: '13px', color: '#212121' }),
        css(el('span', { class: 'record-subtitle' }, subtitle), { fontSize: '11px', color: HA_MUTED, marginTop: '4px' })
      ),
      {
        padding: '12px 16px',
        borderBottom: `1px solid #f0f0f0`,
        background: selected ? '#e1f5fe' : HA_CARD,
        boxShadow: selected ? `inset 3px 0 ${HA_BLUE_DARK}` : 'none'
      }
    );
  }

  function renderRoomsWorkspace() {
    const shownRooms = rooms.filter((r) => !searchQuery || `${r.name} ${r.id}`.toLowerCase().includes(searchQuery));
    const layerOrderRef = { decor: 1, furniture: 2, appliance: 3 };
    let floorBoxRef = null;

    const listNodes = [];
    for (const r of shownRooms) {
      const roomItems = inventory.filter((i) => i.room_id === r.id && i.status !== 'disposed');
      const isRoomSelected = r.id === selectedRoomId;
      listNodes.push(
        listRow(
          r.name,
          `${r.dimensions_cm[0]} × ${r.dimensions_cm[1]} cm · ${r.is_storage ? 'Storage' : 'Living'} · ${roomItems.length} items`,
          isRoomSelected,
          () => selectRoom(r.id).catch(showError)
        )
      );

      // Nested item list under the currently selected room
      if (isRoomSelected && roomItems.length) {
        for (const item of roomItems) {
          const isItemSelected = item.id === selectedItemId;
          const locText = Array.isArray(item.coordinates) ? `[${item.coordinates.join(', ')}] cm` : 'stored';
          const dimText = Array.isArray(item.dimensions_cm) ? `${item.dimensions_cm.join(' × ')} cm` : null;
          const subtitle = [human(item.category), locText, dimText].filter(Boolean).join(' · ');
          const nestedBtn = listRow(
            `↳ ${item.name}`,
            subtitle,
            isItemSelected,
            () => {
              selectedItemId = item.id;
              renderRoomsWorkspace();
            },
            {
              title: `${item.name} · ${subtitle}`,
              onmouseenter: () => {
                const box = floorBoxRef?.querySelector(`[data-item-id="${item.id}"]`);
                if (box) {
                  box.style.boxShadow = `0 0 0 2px ${HA_BLUE_DARK}`;
                  box.style.zIndex = '20';
                }
              },
              onmouseleave: () => {
                const box = floorBoxRef?.querySelector(`[data-item-id="${item.id}"]`);
                if (box) {
                  box.style.boxShadow = '';
                  box.style.zIndex = isItemSelected ? '10' : String(layerOrderRef[item.category] || 2);
                }
              }
            }
          );
          css(nestedBtn, {
            paddingLeft: '32px',
            paddingTop: '9px',
            paddingBottom: '9px',
            background: isItemSelected ? '#e1f5fe' : '#fafafa'
          });
          listNodes.push(nestedBtn);
        }
      }
    }

    const room = selectedRoomDetail?.room || rooms.find((r) => r.id === selectedRoomId);
    if (!room) {
      twoPaneLayout('Rooms', shownRooms.length, null, listNodes, el('div', { class: 'empty' }, el('h3', {}, 'No room selected'), el('p', {}, 'Select a room to inspect its 2D floor plan.')));
      return;
    }

    const roomItems = inventory.filter((i) => i.room_id === room.id && i.status !== 'disposed');
    const [rw, rh] = room.dimensions_cm;
    const scale = Math.min(620 / rw, 420 / rh);
    const canvasW = Math.round(rw * scale);
    const canvasH = Math.round(rh * scale);

    const floorBox = css(el('div', { 'aria-label': `2D floor plan for ${room.name}` }), {
      position: 'relative',
      width: `${canvasW}px`,
      height: `${canvasH}px`,
      border: '2px solid #334155',
      background: '#f8fafc',
      borderRadius: '8px',
      overflow: 'hidden',
      margin: '16px 0 4px'
    });
    floorBoxRef = floorBox;

    const sortedForPaint = [...roomItems].sort((a, b) => (layerOrderRef[a.category] || 2) - (layerOrderRef[b.category] || 2));
    for (const item of sortedForPaint) {
      const [cx, cy] = Array.isArray(item.coordinates) ? item.coordinates : [20, 20];
      const [iw, id] = Array.isArray(item.dimensions_cm) ? item.dimensions_cm : [50, 50];
      const left = Math.max(2, Math.min(canvasW - 34, Math.round(cx * scale)));
      const top = Math.max(2, Math.min(canvasH - 22, Math.round(cy * scale)));
      const w = Math.max(32, Math.min(canvasW - left - 2, Math.round(iw * scale)));
      const h = Math.max(20, Math.min(canvasH - top - 2, Math.round(id * scale)));
      const isSelected = item.id === selectedItemId;

      floorBox.append(
        css(
          el('button', {
            type: 'button',
            'data-item-id': item.id,
            title: `${item.name} (${cx}, ${cy})`,
            onclick: () => {
              selectedItemId = item.id;
              renderRoomsWorkspace();
            }
          }, item.name),
          {
            position: 'absolute',
            left: `${left}px`,
            top: `${top}px`,
            width: `${w}px`,
            height: `${h}px`,
            zIndex: isSelected ? '10' : String(layerOrderRef[item.category] || 2),
            padding: '2px 4px',
            fontSize: '10px',
            lineHeight: '1.2',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            borderRadius: '4px',
            border: isSelected ? `2px solid ${HA_BLUE_DARK}` : '1px solid #64748b',
            background: isSelected ? '#e1f5fe' : item.is_heirloom ? '#fef3c7' : item.category === 'decor' ? '#f1f5f9' : item.category === 'appliance' ? '#e0f2fe' : '#e2e8f0',
            color: '#1e293b',
            opacity: item.category === 'decor' ? '0.85' : '0.96'
          }
        )
      );
    }

    const picked = roomItems.find((i) => i.id === selectedItemId) || roomItems[0] || null;
    const actionBar = el('div', { class: 'actions' });
    if (picked) {
      if (hasTool('hearth.update_item_placement')) {
        actionBar.append(el('button', { type: 'button', onclick: () => openToolModal('Move item', 'hearth.update_item_placement', { item_id: picked.id, room_id: picked.room_id, coordinates: picked.coordinates || [50, 50] }) }, 'Move item'));
      }
      if (hasTool('hearth.store_item') && !room.is_storage) {
        actionBar.append(el('button', { type: 'button', onclick: () => openToolModal('Store item', 'hearth.store_item', { item_id: picked.id, storage_room_id: rooms.find((x) => x.is_storage)?.id || '' }) }, 'Move to storage'));
      }
      if (hasTool('hearth.dispose_item')) {
        actionBar.append(el('button', { type: 'button', onclick: () => openToolModal('Dispose item', 'hearth.dispose_item', { item_id: picked.id }) }, 'Dispose item'));
      }
    }

    const detailNode = el(
      'div',
      {},
      el('div', { class: 'detail-actions' }, actionBar),
      css(
        el(
          'article',
          {},
          el('span', { class: 'kicker' }, room.is_storage ? 'Storage Space' : 'Living Space'),
          el('h2', {}, room.name),
          el('div', { class: 'tags' }, tag(`${rw} × ${rh} cm`), tag(`${roomItems.length} items`)),
          floorBox,
          roomItems.length === 0 ? el('p', { class: 'muted' }, 'No items in this room.') : null
        ),
        { padding: '24px' }
      )
    );

    twoPaneLayout('Rooms', shownRooms.length, null, listNodes, detailNode);
  }

  function renderInventoryWorkspace() {
    const statusSel = css(
      el('select', { 'aria-label': 'Status filter', onchange: () => { statusFilter = statusSel.value; renderInventoryWorkspace(); } },
        el('option', { value: '', selected: statusFilter === '' }, 'All statuses'),
        el('option', { value: 'active', selected: statusFilter === 'active' }, 'Active'),
        el('option', { value: 'stored', selected: statusFilter === 'stored' }, 'Stored'),
        el('option', { value: 'disposed', selected: statusFilter === 'disposed' }, 'Disposed')
      ),
      { flex: '1', padding: '6px 8px', fontSize: '12px' }
    );
    const catSel = css(
      el('select', { 'aria-label': 'Category filter', onchange: () => { categoryFilter = catSel.value; renderInventoryWorkspace(); } },
        el('option', { value: '', selected: categoryFilter === '' }, 'All categories'),
        el('option', { value: 'furniture', selected: categoryFilter === 'furniture' }, 'Furniture'),
        el('option', { value: 'appliance', selected: categoryFilter === 'appliance' }, 'Appliance'),
        el('option', { value: 'decor', selected: categoryFilter === 'decor' }, 'Decor')
      ),
      { flex: '1', padding: '6px 8px', fontSize: '12px' }
    );
    const filterNode = css(el('div', {}, statusSel, catSel), {
      display: 'flex',
      gap: '8px',
      padding: '10px 14px',
      borderBottom: `1px solid ${HA_BORDER}`
    });

    const shown = inventory.filter((i) => {
      if (statusFilter && i.status !== statusFilter) return false;
      if (categoryFilter && i.category !== categoryFilter) return false;
      if (searchQuery && !`${i.name} ${i.room_id} ${i.category}`.toLowerCase().includes(searchQuery)) return false;
      return true;
    });

    const listNodes = shown.map((item) =>
      listRow(
        item.name,
        `${item.room_id} · ${human(item.category)} · ${human(item.status)}${item.is_heirloom ? ' · Heirloom' : ''}`,
        item.id === selectedItemId,
        () => {
          selectedItemId = item.id;
          renderInventoryWorkspace();
        },
        { 'data-record-id': item.id }
      )
    );

    const item = shown.find((i) => i.id === selectedItemId) || shown[0] || null;
    if (!item) {
      twoPaneLayout('Inventory', shown.length, filterNode, listNodes, el('div', { class: 'empty' }, el('h3', {}, 'No matching items'), el('p', {}, 'Adjust your filters or search query.')));
      return;
    }
    selectedItemId = item.id;

    const actions = el('div', { class: 'actions' });
    if (hasTool('hearth.update_item_placement') && item.status !== 'disposed') {
      actions.append(el('button', { type: 'button', onclick: () => openToolModal('Move item', 'hearth.update_item_placement', { item_id: item.id, room_id: item.room_id, coordinates: item.coordinates || [50, 50] }) }, 'Move item'));
    }
    if (hasTool('hearth.store_item') && item.status === 'active') {
      actions.append(el('button', { type: 'button', onclick: () => openToolModal('Store item', 'hearth.store_item', { item_id: item.id, storage_room_id: rooms.find((r) => r.is_storage)?.id || '' }) }, 'Store item'));
    }
    if (hasTool('hearth.dispose_item') && item.status !== 'disposed') {
      actions.append(el('button', { type: 'button', onclick: () => openToolModal('Dispose item', 'hearth.dispose_item', { item_id: item.id }) }, 'Dispose item'));
    }
    if (hasTool('hearth.report_maintenance_issue') && item.category === 'appliance') {
      actions.append(el('button', { type: 'button', onclick: () => openToolModal('Report issue', 'hearth.report_maintenance_issue', { appliance_id: item.id, severity: 'minor' }) }, 'Report issue'));
    }

    const detailNode = el(
      'div',
      {},
      el('div', { class: 'detail-actions' }, actions),
      css(
        el(
          'article',
          {},
          el('span', { class: 'kicker' }, human(item.category)),
          el('h2', {}, item.name),
          el(
            'div',
            { class: 'tags' },
            tag(human(item.status)),
            item.is_heirloom ? tag('Heirloom') : null,
            item.condition ? tag(human(item.condition)) : null,
            item.warranty_status ? tag(`Warranty: ${human(item.warranty_status)}`) : null
          ),
          metadata('Item ID', item.id),
          metadata('Room', rooms.find((r) => r.id === item.room_id)?.name || item.room_id),
          metadata('Coordinates', Array.isArray(item.coordinates) ? `[${item.coordinates.join(', ')}] cm` : 'Not placed'),
          metadata('Dimensions', Array.isArray(item.dimensions_cm) ? `${item.dimensions_cm.join(' × ')} cm` : '—'),
          item.warranty_expires_at ? metadata('Warranty expires', item.warranty_expires_at) : null,
          item.disposal_reason ? metadata('Disposal reason', item.disposal_reason) : null,
          metadata('Created at', item.created_at || '—')
        ),
        { padding: '24px' }
      )
    );

    twoPaneLayout('Inventory', shown.length, filterNode, listNodes, detailNode);
  }

  function renderMaintenanceWorkspace() {
    const shown = issues.filter((iss) => !searchQuery || `${iss.description} ${iss.appliance_id} ${iss.status}`.toLowerCase().includes(searchQuery));
    const listNodes = shown.map((iss) =>
      listRow(iss.description, `${iss.appliance_id} · ${human(iss.status)} · ${human(iss.severity)}`, iss.id === selectedIssueId, () => {
        selectedIssueId = iss.id;
        renderMaintenanceWorkspace();
      })
    );

    const iss = shown.find((i) => i.id === selectedIssueId) || shown[0] || null;
    if (!iss) {
      twoPaneLayout('Maintenance', shown.length, null, listNodes, el('div', { class: 'empty' }, el('h3', {}, 'No maintenance issues'), el('p', {}, 'Use "Report issue" in the header to log a fault.')));
      return;
    }
    selectedIssueId = iss.id;

    const actions = el('div', { class: 'actions' });
    if (hasTool('hearth.schedule_maintenance') && iss.status === 'reported') {
      actions.append(el('button', { type: 'button', onclick: () => openToolModal('Schedule maintenance', 'hearth.schedule_maintenance', { issue_id: iss.id }) }, 'Schedule repair'));
    }
    if (hasTool('hearth.resolve_maintenance_issue') && !['resolved', 'cancelled'].includes(iss.status)) {
      actions.append(el('button', { type: 'button', onclick: () => openToolModal('Resolve issue', 'hearth.resolve_maintenance_issue', { issue_id: iss.id, cost_usd: 0 }) }, 'Resolve issue'));
    }

    const detailNode = el(
      'div',
      {},
      el('div', { class: 'detail-actions' }, actions),
      css(
        el(
          'article',
          {},
          el('span', { class: 'kicker' }, `Issue ${iss.id}`),
          el('h2', {}, iss.description),
          el('div', { class: 'tags' }, tag(human(iss.status)), tag(human(iss.severity))),
          metadata('Appliance', inventory.find((x) => x.id === iss.appliance_id)?.name || iss.appliance_id),
          metadata('Created at', iss.created_at || '—'),
          iss.scheduled_date ? metadata('Scheduled date', iss.scheduled_date) : null,
          iss.service_contact_id ? metadata('Service contact', iss.service_contact_id) : null,
          iss.resolution_notes ? metadata('Resolution notes', iss.resolution_notes) : null,
          iss.repair_cost_usd != null ? metadata('Repair cost', `$${iss.repair_cost_usd.toFixed(2)}`) : null
        ),
        { padding: '24px' }
      )
    );

    twoPaneLayout('Maintenance', shown.length, null, listNodes, detailNode);
  }

  function renderBudgetWorkspace() {
    const shownPurchases = purchases.filter((p) => !searchQuery || `${p.item_name} ${p.status} ${p.category} ${p.target_room_id}`.toLowerCase().includes(searchQuery));
    const available = budget.total_cap - (budget.spent + budget.reserved);

    const listNodes = shownPurchases.map((p) =>
      listRow(p.item_name, `$${p.cost_usd.toFixed(2)} · ${human(p.status)} · ${p.target_room_id}`, p.id === selectedPurchaseId, () => {
        selectedPurchaseId = p.id;
        renderBudgetWorkspace();
      })
    );

    const picked = shownPurchases.find((p) => p.id === selectedPurchaseId) || shownPurchases[0] || null;
    if (picked) selectedPurchaseId = picked.id;

    const actions = el('div', { class: 'actions' });
    if (hasTool('hearth.request_purchase')) {
      actions.append(el('button', { type: 'button', onclick: () => openToolModal('Request purchase', 'hearth.request_purchase', { target_room_id: rooms[0]?.id || '' }) }, 'New purchase request'));
    }
    if (hasTool('hearth.cancel_purchase') && picked && picked.status === 'pending_approval') {
      actions.append(el('button', { type: 'button', onclick: () => openToolModal('Cancel purchase', 'hearth.cancel_purchase', { purchase_id: picked.id }) }, 'Cancel selected purchase'));
    }

    const detailNode = el(
      'div',
      {},
      el('div', { class: 'detail-actions' }, actions),
      css(
        el(
          'article',
          {},
          el('span', { class: 'kicker' }, 'Household Ledger'),
          el('h2', {}, propertyData?.address || 'Household Budget'),
          el('div', { class: 'tags' }, tag(`${propertyData?.total_area_sqm || 0} m²`), tag(`v${version.epoch}.${version.revision}`)),
          metadata('Total Cap', `$${budget.total_cap.toFixed(2)}`),
          metadata('Spent', `$${budget.spent.toFixed(2)}`),
          metadata('Reserved (Pending)', `$${budget.reserved.toFixed(2)}`),
          metadata('Available', `$${available.toFixed(2)}`),
          picked
            ? el(
                'div',
                {},
                css(el('h3', {}, 'Selected Purchase Request'), { marginTop: '24px' }),
                metadata('Item', picked.item_name),
                metadata('Status', human(picked.status)),
                metadata('Cost', `$${picked.cost_usd.toFixed(2)}`),
                metadata('Target Room', rooms.find((r) => r.id === picked.target_room_id)?.name || picked.target_room_id),
                picked.expires_at ? metadata('Expires at', picked.expires_at) : null,
                picked.decided_by ? metadata('Decided by', picked.decided_by) : null
              )
            : el('p', { class: 'muted' }, 'No purchase requests yet.')
        ),
        { padding: '24px' }
      )
    );

    twoPaneLayout('Purchases', shownPurchases.length, null, listNodes, detailNode);
  }

  function renderResidentsWorkspace() {
    const listNodes = residents.map((r) =>
      listRow(human(r.person_id), `${human(r.role)} · ${(r.rules || []).length} rules`, r.person_id === selectedResidentId, () => {
        selectedResidentId = r.person_id;
        renderResidentsWorkspace();
      })
    );

    const res = residents.find((r) => r.person_id === selectedResidentId) || residents[0] || null;
    if (!res) {
      twoPaneLayout('Residents', residents.length, null, listNodes, el('div', { class: 'empty' }, el('h3', {}, 'No residents loaded'), el('p', {}, 'Resident profiles require hearth.get_resident_profile.')));
      return;
    }
    selectedResidentId = res.person_id;

    const detailNode = el(
      'div',
      {},
      el('div', { class: 'detail-actions' }, el('div', { class: 'actions' })),
      css(
        el(
          'article',
          {},
          el('span', { class: 'kicker' }, human(res.role)),
          el('h2', {}, human(res.person_id)),
          metadata('Person ID', res.person_id),
          metadata('Role', human(res.role)),
          css(el('h3', {}, 'Household & Heirloom Rules'), { marginTop: '20px' }),
          el('ul', {}, ...(res.rules || []).map((rule) => el('li', {}, rule)))
        ),
        { padding: '24px' }
      )
    );

    twoPaneLayout('Residents', residents.length, null, listNodes, detailNode);
  }

  function openToolModal(titleText, toolName, defaults = {}) {
    const tool = tools.find((t) => t.name === toolName);
    if (!tool) return showError(Error(`Tool ${toolName} is not permitted under the current policy.`));

    formTitle.textContent = titleText;
    formError.textContent = '';
    formFields.replaceChildren();
    const readers = [];
    const props = tool.inputSchema?.properties || {};
    const required = tool.inputSchema?.required || [];

    for (const [key, schema] of Object.entries(props)) {
      if (key === 'expected_version' || key === 'request_id') continue;
      const isReq = required.includes(key);
      const val = defaults[key];
      let input;

      if (key === 'room_id' || key === 'target_room_id') {
        input = el('select', { 'data-field': key, required: isReq }, ...rooms.map((r) => el('option', { value: r.id, selected: val === r.id }, `${r.name} (${r.id})`)));
      } else if (key === 'storage_room_id') {
        const storageRooms = rooms.filter((r) => r.is_storage);
        input = el('select', { 'data-field': key, required: isReq }, ...(storageRooms.length ? storageRooms : rooms).map((r) => el('option', { value: r.id, selected: val === r.id }, `${r.name} (${r.id})`)));
      } else if (key === 'item_id') {
        const activeOrStored = inventory.filter((i) => i.status !== 'disposed');
        input = el('select', { 'data-field': key, required: isReq }, ...activeOrStored.map((i) => el('option', { value: i.id, selected: val === i.id }, `${i.name} (${i.id})`)));
      } else if (key === 'appliance_id') {
        const appliances = inventory.filter((i) => i.category === 'appliance');
        input = el('select', { 'data-field': key, required: isReq }, ...appliances.map((i) => el('option', { value: i.id, selected: val === i.id }, `${i.name} (${i.id})`)));
      } else if (key === 'purchase_id') {
        const pending = purchases.filter((p) => p.status === 'pending_approval');
        input = el('select', { 'data-field': key, required: isReq }, ...(pending.length ? pending : purchases).map((p) => el('option', { value: p.id, selected: val === p.id }, `${p.item_name} ($${p.cost_usd})`)));
      } else if (schema.enum) {
        input = el('select', { 'data-field': key, required: isReq }, ...schema.enum.map((opt) => el('option', { value: opt, selected: val === opt }, human(opt))));
      } else if (schema.type === 'array') {
        input = el('input', { type: 'text', 'data-field': key, required: isReq, value: Array.isArray(val) ? val.join(', ') : '', placeholder: 'e.g. 100, 120' });
      } else {
        input = el('input', {
          type: schema.type === 'number' || schema.type === 'integer' ? 'number' : 'text',
          'data-field': key,
          required: isReq,
          value: val != null ? String(val) : ''
        });
      }

      formFields.append(el('label', { class: 'field' }, el('span', {}, human(key) + (isReq ? ' *' : '')), input));
      readers.push((out) => {
        const raw = input.value.trim();
        if (!raw && !isReq) return;
        if (schema.type === 'array') out[key] = raw.split(',').map((n) => Number(n.trim()));
        else if (schema.type === 'number' || schema.type === 'integer') out[key] = Number(raw);
        else out[key] = raw;
      });
    }

    form.onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      formSubmit.disabled = true;
      formError.textContent = '';
      try {
        const args = {};
        for (const r of readers) r(args);
        if (props.expected_version) args.expected_version = { ...version };
        if (props.request_id) args.request_id = `web-${crypto.randomUUID()}`;
        const res = await callTool(toolName, args);
        dialog.close();
        if (toolName === 'hearth.request_purchase' && res.purchase) {
          selectedPurchaseId = res.purchase.id;
          activeTab = 'budget';
        }
        await refreshAll();
        showStatus(
          toolName === 'hearth.request_purchase'
            ? 'Purchase requested (pending resident approval) — visible in Budget & Purchases.'
            : `${titleText} committed.`
        );
      } catch (err) {
        formError.textContent = err.message || String(err);
      } finally {
        busy = false;
        formSubmit.disabled = false;
      }
    };

    dialog.showModal();
  }

  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname);
      ({ csrf } = await request('/session', 'POST', { token }));
    } else {
      ({ csrf } = await request('/session'));
    }
    await refreshAll();
  } catch (err) {
    showError(err);
  }
})();
