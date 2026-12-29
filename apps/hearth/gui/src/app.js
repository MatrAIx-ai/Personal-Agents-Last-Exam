import { el, human, tag } from '/shared/client.js';

/**
 * Hearth Household Dashboard Controller
 * Styled after Home Assistant (56px top app bar, collapsible left icon rail,
 * centered summary chips, Overview section/tile cards, full-width Devices-style
 * Inventory table, Energy-style Budget & Purchases dashboard, and People-style
 * Residents card) with hash routing (#/overview, #/rooms, #/inventory,
 * #/maintenance, #/budget, #/residents) and CSP-safe CSSOM styling.
 */
(async function main() {
  document.title = 'Hearth · PALE';
  document.body.dataset.app = 'hearth';

  const css = (node, styles) => {
    Object.assign(node.style, styles);
    return node;
  };

  // Uniform 24x24 monochrome lineart SVG icons (Home Assistant / MDI style)
  const ICON_PATHS = {
    menu: ['M3 6h18', 'M3 12h18', 'M3 18h18'],
    overview: ['M3 10.5L12 3l9 7.5', 'M5 9.5V20h5v-6h4v6h5V9.5'],
    rooms: ['M3 3h18v18H3z', 'M3 12h10', 'M13 3v18'],
    inventory: ['M4 7h16v13H4z', 'M8 7V4h8v3', 'M9 12h6'],
    maintenance: ['M14.7 6.3a4.5 4.5 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4.5 4.5 0 0 0 5.4-5.4l-2.6 2.6-2.2-2.2 2.6-2.6z'],
    budget: ['M12 2v20', 'M17 6.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2.2 3 5 3 5 1.1 5 3-2.2 3-5 3-5-1.1-5-3'],
    residents: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 20a8 8 0 0 1 16 0'],
    add: ['M12 5v14', 'M5 12h14'],
    search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20 20l-4.2-4.2'],
    alert: ['M12 4L3 19h18L12 4z', 'M12 10v4', 'M12 17h.01'],
    refresh: ['M20 11a8 8 0 1 0 2 5.3', 'M20 4v7h-7']
  };

  function svgIcon(name, size = 20) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of ICON_PATHS[name] || ICON_PATHS.inventory) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  css(document.body, {
    margin: '0',
    background: '#fafafa',
    color: '#212121',
    fontFamily: 'Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
  });

  const HA_BLUE_DARK = '#0288d1';
  const HA_BORDER = '#e0e0e0';
  const HA_BG = '#fafafa';
  const HA_CARD = '#ffffff';
  const HA_MUTED = '#616161';

  const VALID_TABS = new Set(['overview', 'rooms', 'inventory', 'maintenance', 'budget', 'residents']);

  function readTabFromHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
    return VALID_TABS.has(raw) ? raw : 'overview';
  }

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
  let historyLog = [];

  let activeTab = readTabFromHash();
  let navExpanded = false;
  let searchOpen = false;
  let selectedRoomId = null;
  let selectedRoomDetail = null;
  let selectedItemId = null;
  let selectedIssueId = null;
  let searchQuery = '';
  let statusFilter = '';
  let categoryFilter = '';
  let inventorySort = 'name';
  let budgetSubTab = 'summary';
  let residentsSubTab = 'people';
  let busy = false;

  const statusBar = css(
    el('p', { role: 'status', 'aria-live': 'polite', id: 'status' }, ''),
    {
      display: 'none',
      margin: '0',
      padding: '6px 20px',
      fontSize: '12px',
      color: '#1b5e20',
      background: '#e8f5e9',
      borderBottom: `1px solid ${HA_BORDER}`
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
    el(
      'button',
      {
        type: 'button',
        title: 'Toggle navigation labels',
        'aria-label': 'Toggle navigation labels',
        onclick: () => {
          navExpanded = !navExpanded;
          rail.style.width = navExpanded ? '210px' : '56px';
          renderNav();
          renderRailFoot();
        }
      },
      svgIcon('menu', 20)
    ),
    {
      border: '0',
      background: 'transparent',
      height: '40px',
      borderRadius: '8px',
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

  const topTitle = css(el('h1', {}, 'Overview'), {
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
      placeholder: 'Search items, rooms, issues, residents…',
      'aria-label': 'Search',
      oninput: () => {
        searchQuery = searchInput.value.trim().toLowerCase();
        renderWorkspace();
      }
    }),
    {
      width: '240px',
      maxWidth: '30vw',
      border: `1px solid ${HA_BORDER}`,
      borderRadius: '20px',
      background: '#f5f5f5',
      padding: '5px 14px',
      fontSize: '13px',
      color: '#212121'
    }
  );

  const topActions = css(el('div', {}), {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    marginLeft: 'auto'
  });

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
      padding: '0 16px 0 20px',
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
    minWidth: '0',
    minHeight: '0',
    overflowY: 'auto'
  });

  const shell = css(
    el(
      'div',
      {},
      rail,
      css(
        el('main', {}, topHeader, statusBar, chipsBar, mainContent),
        { flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', background: HA_BG, height: '100vh', overflow: 'hidden' }
      )
    ),
    {
      display: 'flex',
      height: '100vh',
      overflow: 'hidden',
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
    statusBar.style.display = 'block';
    statusBar.style.color = '#b71c1c';
    statusBar.style.background = '#ffebee';
  }

  function showStatus(msg) {
    if (!msg) {
      statusBar.style.display = 'none';
      return;
    }
    statusBar.textContent = msg;
    delete statusBar.dataset.error;
    statusBar.style.display = 'block';
    statusBar.style.color = '#1b5e20';
    statusBar.style.background = '#e8f5e9';
  }

  function navigateTo(tabId) {
    if (!VALID_TABS.has(tabId)) tabId = 'overview';
    activeTab = tabId;
    const targetHash = `#/${tabId}`;
    if (location.hash !== targetHash) {
      location.hash = targetHash;
    }
    renderNav();
    renderWorkspace();
  }

  window.addEventListener('hashchange', () => {
    const next = readTabFromHash();
    if (next !== activeTab) {
      activeTab = next;
      renderNav();
      renderWorkspace();
    }
  });

  function roomName(roomId) {
    return rooms.find((r) => r.id === roomId)?.name || human(roomId);
  }

  function personName(personId) {
    if (!personId) return 'Household';
    const found = residents.find((r) => r.person_id === personId);
    if (found?.name) return found.name;
    return human(personId.replace(/^person_/, ''));
  }

  function itemName(itemId) {
    return inventory.find((i) => i.id === itemId)?.name || human(itemId);
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function plural(n, singular, pluralWord) {
    return `${n} ${n === 1 ? singular : pluralWord || singular + 's'}`;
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
      const roomItems = [...(res.active_items || []), ...(res.stored_items || [])];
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
      residents = propRes.residents || [];
      historyLog = propRes.history || [];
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

      topSubtitle.textContent = propertyData?.address || 'Household';

      renderTopActions();
      renderNav();
      renderRailFoot();
      renderChips();
      renderWorkspace();
    } finally {
      appRoot.setAttribute('aria-busy', 'false');
    }
  }

  function iconBtn(iconName, label, onclick) {
    return css(
      el('button', { type: 'button', title: label, 'aria-label': label, onclick }, svgIcon(iconName, 20)),
      {
        width: '36px',
        height: '36px',
        borderRadius: '50%',
        border: '0',
        background: 'transparent',
        color: '#424242',
        display: 'inline-grid',
        placeItems: 'center',
        padding: '0'
      }
    );
  }

  function renderTopActions() {
    const nodes = [];
    if (searchOpen) nodes.push(searchInput);
    if (hasTool('hearth.request_purchase')) {
      nodes.push(
        iconBtn('add', 'Request purchase', () =>
          openToolModal('Request purchase', 'hearth.request_purchase', { target_room_id: selectedRoomId || rooms[0]?.id || '' })
        )
      );
    }
    nodes.push(
      iconBtn('search', 'Toggle search', () => {
        searchOpen = !searchOpen;
        renderTopActions();
        if (searchOpen) searchInput.focus();
        else if (searchQuery) {
          searchQuery = '';
          searchInput.value = '';
          renderWorkspace();
        }
      })
    );
    if (hasTool('hearth.report_maintenance_issue')) {
      nodes.push(
        iconBtn('alert', 'Report maintenance issue', () =>
          openToolModal('Report maintenance issue', 'hearth.report_maintenance_issue', { severity: 'minor' })
        )
      );
    }
    nodes.push(iconBtn('refresh', 'Refresh', () => refreshAll().catch(showError)));
    topActions.replaceChildren(...nodes);
  }

  function renderNav() {
    const pendingCount = purchases.filter((p) => p.status === 'pending_approval').length;
    const tabs = [
      { id: 'overview', label: 'Overview', icon: 'overview', count: '' },
      { id: 'rooms', label: 'Rooms & Floor Plan', icon: 'rooms', count: rooms.length },
      { id: 'inventory', label: 'Inventory', icon: 'inventory', count: inventory.length },
      { id: 'maintenance', label: 'Maintenance', icon: 'maintenance', count: issues.length },
      { id: 'budget', label: 'Budget & Purchases', icon: 'budget', count: pendingCount || purchases.length },
      { id: 'residents', label: 'Residents', icon: 'residents', count: residents.length }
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
              onclick: () => navigateTo(t.id)
            },
            css(el('span', { 'aria-hidden': 'true' }, svgIcon(t.icon, 20)), {
              width: '22px',
              height: '22px',
              display: 'inline-grid',
              placeItems: 'center',
              flexShrink: '0'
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
    const badge = css(el('div', { title: propertyData?.address || 'Household' }, 'H'), {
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
            el('div', {}, css(el('strong', {}, propertyData?.address || 'Household'), { fontSize: '11px', display: 'block' }), css(el('small', {}, `${residents.length ? personName(residents[0].person_id) : 'Household'}`), { fontSize: '10px', color: HA_MUTED }))
          ),
          { display: 'flex', alignItems: 'center', gap: '8px', padding: '4px' }
        )
      );
    } else {
      railFoot.replaceChildren(css(el('div', {}, badge), { display: 'flex', justifyContent: 'center', padding: '4px 0' }));
    }
  }

  function haChip(iconName, text, onclick) {
    return css(
      el('button', { type: 'button', onclick }, css(el('span', { 'aria-hidden': 'true' }, svgIcon(iconName, 15)), { display: 'inline-grid', placeItems: 'center', color: HA_MUTED }), el('span', {}, text)),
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
    if (activeTab !== 'overview') {
      chipsBar.style.display = 'none';
      return;
    }
    chipsBar.style.display = 'flex';
    const activeCount = inventory.filter((i) => i.status === 'active').length;
    const openIssues = issues.filter((i) => !['resolved', 'cancelled'].includes(i.status)).length;
    const available = budget.total_cap - (budget.spent + budget.reserved);

    chipsBar.replaceChildren(
      ...[
        haChip('rooms', `${plural(rooms.length, 'room')} · ${propertyData?.total_area_sqm || 0} m²`, () => navigateTo('rooms')),
        haChip('inventory', `${activeCount} active items`, () => navigateTo('inventory')),
        haChip('budget', `$${available.toFixed(0)} available`, () => navigateTo('budget')),
        openIssues > 0 ? haChip('alert', plural(openIssues, 'open issue'), () => navigateTo('maintenance')) : null
      ].filter(Boolean)
    );
  }

  function renderWorkspace() {
    const tabLabels = {
      overview: 'Overview',
      rooms: 'Rooms & Floor Plan',
      inventory: 'Inventory',
      maintenance: 'Maintenance',
      budget: 'Budget & Purchases',
      residents: 'People'
    };
    topTitle.textContent = tabLabels[activeTab] || 'Hearth';
    renderChips();

    if (activeTab === 'overview') return renderOverviewWorkspace();
    if (activeTab === 'rooms') return renderRoomsWorkspace();
    if (activeTab === 'inventory') return renderInventoryWorkspace();
    if (activeTab === 'maintenance') return renderMaintenanceWorkspace();
    if (activeTab === 'budget') return renderBudgetWorkspace();
    if (activeTab === 'residents') return renderResidentsWorkspace();
  }

  function itemVisual(item) {
    const n = (item.name || '').toLowerCase();
    if (item.condition === 'broken') return { icon: '!', bg: '#ffebee', fg: '#c62828' };
    if (item.condition === 'degraded') return { icon: '⚠\uFE0E', bg: '#fff8e1', fg: '#f57f17' };
    if (n.includes('lamp') || n.includes('light')) return { icon: '💡', bg: '#fff8e1', fg: '#f9a825' };
    if (n.includes('bed') || n.includes('futon')) return { icon: '🛏', bg: '#e8eaf6', fg: '#3949ab' };
    if (n.includes('sofa') || n.includes('armchair') || n.includes('chair')) return { icon: '🛋', bg: '#fff3e0', fg: '#ef6c00' };
    if (n.includes('table') || n.includes('desk') || n.includes('console') || n.includes('dresser') || n.includes('nightstand') || n.includes('cabinet')) return { icon: '🪑', bg: '#efebe9', fg: '#5d4037' };
    if (n.includes('tv') || n.includes('television')) return { icon: '📺', bg: '#e1f5fe', fg: HA_BLUE_DARK };
    if (n.includes('monitor')) return { icon: '🖥', bg: '#e1f5fe', fg: HA_BLUE_DARK };
    if (n.includes('refrigerator') || n.includes('fridge') || n.includes('freezer')) return { icon: '🧊', bg: '#e0f7fa', fg: '#00838f' };
    if (n.includes('dishwasher')) return { icon: '🍽', bg: '#e0f2f1', fg: '#00695c' };
    if (n.includes('printer')) return { icon: '🖨', bg: '#eceff1', fg: '#455a64' };
    if (n.includes('bookshelf') || n.includes('bookcase')) return { icon: '📚', bg: '#fbe9e7', fg: '#d84315' };
    if (n.includes('plant') || n.includes('fig') || n.includes('monstera')) return { icon: '🪴', bg: '#e8f5e9', fg: '#2e7d32' };
    if (n.includes('rug')) return { icon: '▤', bg: '#f3e5f5', fg: '#6a1b9a' };
    if (n.includes('fan') || n.includes('purifier') || n.includes('humidifier')) return { icon: '🌀', bg: '#e1f5fe', fg: HA_BLUE_DARK };
    if (n.includes('luggage') || n.includes('suitcase')) return { icon: '🧳', bg: '#ede7f6', fg: '#4527a0' };
    if (n.includes('mirror')) return { icon: '🪞', bg: '#e0f7fa', fg: '#006064' };
    if (item.category === 'appliance') return { icon: '⚙\uFE0E', bg: '#e1f5fe', fg: HA_BLUE_DARK };
    if (item.category === 'decor') return { icon: '❖', bg: '#e8f5e9', fg: '#2e7d32' };
    return { icon: '◫', bg: '#fff3e0', fg: '#ef6c00' };
  }

  function itemStateLabel(item) {
    if (item.status === 'stored') return 'Stored';
    if (item.status === 'disposed') return 'Disposed';
    if (item.category === 'appliance' && item.condition) {
      const cond = human(item.condition);
      return item.warranty_status === 'expired' ? `${cond} · Warranty expired` : cond;
    }
    if (item.is_heirloom) return 'Active · Heirloom';
    return 'Active';
  }

  function haSection(icon, title, meta, bodyNode, onHeaderClick) {
    const headBtn = css(
      el(
        'button',
        { type: 'button', onclick: onHeaderClick },
        css(el('span', { 'aria-hidden': 'true' }, icon), { fontSize: '15px', color: '#424242', fontVariantEmoji: 'text' }),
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
          fontSize: '16px',
          flexShrink: '0',
          fontVariantEmoji: 'text'
        }),
        css(
          el(
            'span',
            {},
            css(el('strong', {}, title), {
              display: 'block',
              fontSize: '12.5px',
              fontWeight: '500',
              color: '#212121',
              lineHeight: '1.3'
            }),
            css(el('small', {}, subtitle), {
              display: 'block',
              fontSize: '11px',
              color: HA_MUTED,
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

    const welcomeCard = css(
      el(
        'div',
        {},
        css(
          el(
            'div',
            {},
            el('div', {}, css(el('strong', {}, propertyData?.address || 'Hearth Household'), { fontSize: '14px', display: 'block' }), css(el('small', {}, `${propertyData?.total_area_sqm || 0} m² · ${plural(rooms.length, 'room')} · ${plural(residents.length, 'resident')}`), { fontSize: '12px', color: HA_MUTED })),
            css(
              el('button', { type: 'button', onclick: () => navigateTo('rooms') }, 'Floor plan'),
              {
                background: HA_BLUE_DARK,
                borderColor: HA_BLUE_DARK,
                color: '#ffffff',
                borderRadius: '20px',
                padding: '7px 16px',
                fontSize: '12px',
                fontWeight: '500',
                whiteSpace: 'nowrap'
              }
            )
          ),
          { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }
        ),
        css(
          el('p', {}, `Manage 2D room layouts, household inventory, appliance maintenance, and resident-approved purchases. Available budget: $${available.toFixed(2)} of $${budget.total_cap.toFixed(2)}.`),
          { fontSize: '13px', color: '#424242', lineHeight: '1.5', margin: '0 0 10px' }
        ),
        css(
          el('button', { type: 'button', onclick: () => navigateTo('budget') }, 'View budget & purchases'),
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

    for (const r of rooms) {
      const allRoomItems = inventory.filter((i) => i.room_id === r.id && i.status !== 'disposed');
      const shownItems = allRoomItems.filter((i) => !searchQuery || `${i.name} ${r.name} ${i.category}`.toLowerCase().includes(searchQuery));
      if (searchQuery && shownItems.length === 0 && !r.name.toLowerCase().includes(searchQuery)) continue;

      const tileGrid = css(el('div', {}), {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: '8px'
      });

      for (const item of shownItems) {
        const vis = itemVisual(item);
        tileGrid.append(
          haTile(vis.icon, vis.bg, vis.fg, item.name, itemStateLabel(item), () => {
            selectedRoomId = r.id;
            selectedItemId = item.id;
            navigateTo('rooms');
            selectRoom(r.id).catch(showError);
          })
        );
      }

      if (shownItems.length === 0) {
        tileGrid.append(css(el('p', {}, 'No active items in this room.'), { fontSize: '12px', color: HA_MUTED, gridColumn: '1 / -1', margin: '4px 0' }));
      }

      sections.push(
        haSection(r.is_storage ? '📦' : '🛋', r.name, `${r.dimensions_cm[0]} × ${r.dimensions_cm[1]} cm`, tileGrid, () => {
          selectedRoomId = r.id;
          navigateTo('rooms');
          selectRoom(r.id).catch(showError);
        })
      );
    }

    grid.replaceChildren(...sections);
    mainContent.replaceChildren(grid);
  }

  function subTabBar(items, current, onPick) {
    return css(
      el(
        'div',
        {},
        ...items.map((it) => {
          const active = it.id === current;
          return css(
            el('button', { type: 'button', onclick: () => onPick(it.id) }, it.label),
            {
              border: '0',
              borderBottom: active ? `2px solid ${HA_BLUE_DARK}` : '2px solid transparent',
              borderRadius: '0',
              background: 'transparent',
              padding: '10px 16px',
              fontSize: '13px',
              fontWeight: active ? '600' : '500',
              color: active ? HA_BLUE_DARK : HA_MUTED
            }
          );
        })
      ),
      {
        display: 'flex',
        gap: '4px',
        padding: '0 24px',
        background: HA_CARD,
        borderBottom: `1px solid ${HA_BORDER}`
      }
    );
  }

  function haTable(headers, rows) {
    const ths = headers.map((h) =>
      css(el('th', {}, h), {
        textAlign: 'left',
        padding: '11px 14px',
        fontSize: '12px',
        fontWeight: '600',
        color: HA_MUTED,
        borderBottom: `1px solid ${HA_BORDER}`,
        background: '#fafafa',
        whiteSpace: 'nowrap'
      })
    );
    const trs = rows.map((cells) =>
      css(
        el('tr', {}, ...cells.map((c) => css(el('td', {}, c), { padding: '11px 14px', fontSize: '13px', borderBottom: '1px solid #f0f0f0', verticalAlign: 'middle' }))),
        { background: HA_CARD }
      )
    );
    return css(
      el(
        'div',
        {},
        css(el('table', {}, el('thead', {}, el('tr', {}, ...ths)), el('tbody', {}, ...trs)), {
          width: '100%',
          borderCollapse: 'collapse'
        })
      ),
      {
        background: HA_CARD,
        border: `1px solid ${HA_BORDER}`,
        borderRadius: '12px',
        overflow: 'auto',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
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
        css(
          el(
            'button',
            {
              type: 'button',
              class: 'record',
              'aria-pressed': String(isRoomSelected),
              onclick: () => selectRoom(r.id).catch(showError)
            },
            css(el('span', { class: 'record-title' }, r.name), { fontWeight: '500', fontSize: '13px', color: '#212121' }),
            css(el('span', { class: 'record-subtitle' }, `${r.dimensions_cm[0]} × ${r.dimensions_cm[1]} cm · ${r.is_storage ? 'Storage' : 'Living'} · ${plural(roomItems.length, 'item')}`), { fontSize: '11px', color: HA_MUTED, marginTop: '3px' })
          ),
          {
            padding: '12px 16px',
            borderBottom: '1px solid #f0f0f0',
            background: isRoomSelected ? '#e1f5fe' : HA_CARD,
            boxShadow: isRoomSelected ? `inset 3px 0 ${HA_BLUE_DARK}` : 'none'
          }
        )
      );

      if (isRoomSelected && roomItems.length) {
        for (const item of roomItems) {
          const isItemSelected = item.id === selectedItemId;
          const locText = Array.isArray(item.coordinates) ? `[${item.coordinates.join(', ')}] cm` : 'Stored';
          const dimText = Array.isArray(item.dimensions_cm) ? `${item.dimensions_cm.join(' × ')} cm` : null;
          const subtitle = [human(item.category), locText, dimText].filter(Boolean).join(' · ');
          const nestedBtn = css(
            el(
              'button',
              {
                type: 'button',
                class: 'record',
                title: `${item.name} · ${subtitle}`,
                'aria-pressed': String(isItemSelected),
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
                },
                onclick: () => {
                  selectedItemId = item.id;
                  renderRoomsWorkspace();
                }
              },
              css(el('span', { class: 'record-title' }, `↳ ${item.name}`), { fontWeight: '500', fontSize: '12.5px', color: '#212121' }),
              css(el('span', { class: 'record-subtitle' }, subtitle), { fontSize: '11px', color: HA_MUTED, marginTop: '2px' })
            ),
            {
              padding: '9px 16px 9px 30px',
              borderBottom: '1px solid #f0f0f0',
              background: isItemSelected ? '#e1f5fe' : '#fafafa',
              boxShadow: isItemSelected ? `inset 3px 0 ${HA_BLUE_DARK}` : 'none'
            }
          );
          listNodes.push(nestedBtn);
        }
      }
    }

    const room = selectedRoomDetail?.room || rooms.find((r) => r.id === selectedRoomId);
    let rightCard;
    if (!room) {
      rightCard = el('div', { class: 'empty' }, el('h3', {}, 'No room selected'), el('p', {}, 'Select a room to inspect its 2D floor plan.'));
    } else {
      const roomItems = inventory.filter((i) => i.room_id === room.id && i.status !== 'disposed');
      const [rw, rh] = room.dimensions_cm;
      const scale = Math.min(640 / rw, 430 / rh);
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
        margin: '16px 0'
      });
      floorBoxRef = floorBox;

      const sortedForPaint = [...roomItems].sort((a, b) => (layerOrderRef[a.category] || 2) - (layerOrderRef[b.category] || 2));
      for (const item of sortedForPaint) {
        const [cx, cy] = Array.isArray(item.coordinates) ? item.coordinates : [10, 10];
        const [iw, id] = Array.isArray(item.dimensions_cm) ? item.dimensions_cm : [40, 40];
        const w = Math.max(12, Math.min(canvasW, Math.round(iw * scale)));
        const h = Math.max(10, Math.min(canvasH, Math.round(id * scale)));
        const left = Math.max(0, Math.min(canvasW - w, Math.round(cx * scale)));
        const top = Math.max(0, Math.min(canvasH - h, Math.round(cy * scale)));
        const isSelected = item.id === selectedItemId;
        const isDecor = item.category === 'decor';

        floorBox.append(
          css(
            el(
              'button',
              {
                type: 'button',
                'data-item-id': item.id,
                title: `${item.name} · [${cx}, ${cy}] cm · ${iw}×${id} cm`,
                onclick: () => {
                  selectedItemId = item.id;
                  renderRoomsWorkspace();
                }
              },
              w >= 42 && h >= 18 ? item.name : ''
            ),
            {
              position: 'absolute',
              left: `${left}px`,
              top: `${top}px`,
              width: `${w}px`,
              height: `${h}px`,
              zIndex: isSelected ? '10' : String(layerOrderRef[item.category] || 2),
              padding: w >= 42 ? '2px 4px' : '0',
              fontSize: '10px',
              lineHeight: '1.1',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              borderRadius: '4px',
              border: isSelected ? `2px solid ${HA_BLUE_DARK}` : isDecor ? '1px dashed #94a3b8' : '1px solid #64748b',
              background: isSelected ? '#e1f5fe' : item.is_heirloom ? '#fef3c7' : isDecor ? '#f1f5f9' : item.category === 'appliance' ? '#e0f2fe' : '#e2e8f0',
              color: '#1e293b',
              opacity: isDecor ? '0.78' : '0.96'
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

      const boundaries = [
        ...(room.doors || []).map((d) => tag(`Door: ${human(d.wall)} wall (${d.width_cm} cm, ${d.swing_direction})`)),
        ...(room.windows || []).map((w) => tag(`Window: ${human(w.wall)} wall (${w.width_cm} cm)`))
      ];

      rightCard = css(
        el(
          'section',
          { 'aria-label': 'Room floor plan' },
          picked ? el('div', { class: 'detail-actions' }, actionBar) : null,
          css(
            el(
              'article',
              {},
              el('span', { class: 'kicker' }, room.is_storage ? 'Storage Space' : 'Living Space'),
              el('h2', {}, room.name),
              el('div', { class: 'tags' }, tag(`${rw} × ${rh} cm`), tag(plural(roomItems.length, 'item')), ...boundaries),
              floorBox,
              (room.clearances || []).length ? css(el('p', {}, `Clearance: ${room.clearances.join(' ')}`), { fontSize: '12px', color: HA_MUTED, margin: '6px 0 0' }) : null
            ),
            { padding: '24px' }
          )
        ),
        {
          background: HA_CARD,
          border: `1px solid ${HA_BORDER}`,
          borderRadius: '12px',
          overflow: 'hidden',
          boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
        }
      );
    }

    const leftCard = css(
      el(
        'section',
        { 'aria-label': 'Rooms' },
        css(
          el('div', {}, css(el('h2', {}, 'Rooms'), { margin: '0', fontSize: '16px', fontWeight: '500' }), css(el('span', {}, String(shownRooms.length)), { fontSize: '11px', background: '#f5f5f5', padding: '2px 8px', borderRadius: '10px', color: HA_MUTED })),
          { display: 'flex', alignItems: 'center', gap: '8px', padding: '14px 16px', borderBottom: `1px solid ${HA_BORDER}` }
        ),
        css(el('div', {}, ...listNodes), { maxHeight: '74vh', overflowY: 'auto' })
      ),
      {
        background: HA_CARD,
        border: `1px solid ${HA_BORDER}`,
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
      }
    );

    const grid = css(el('div', {}), {
      display: 'grid',
      gridTemplateColumns: 'minmax(300px, 34%) minmax(0, 1fr)',
      gap: '16px',
      padding: '16px 24px 32px',
      maxWidth: '1440px',
      width: '100%',
      margin: '0 auto',
      alignItems: 'start'
    });
    grid.replaceChildren(leftCard, rightCard);
    mainContent.replaceChildren(grid);
  }

  function renderInventoryWorkspace() {
    const tabs = subTabBar(
      [
        { id: '', label: 'All Items' },
        { id: 'furniture', label: 'Furniture' },
        { id: 'appliance', label: 'Appliances' },
        { id: 'decor', label: 'Decor' }
      ],
      categoryFilter,
      (cat) => {
        categoryFilter = cat;
        renderInventoryWorkspace();
      }
    );

    const shown = inventory
      .filter((i) => {
        if (statusFilter && i.status !== statusFilter) return false;
        if (categoryFilter && i.category !== categoryFilter) return false;
        if (searchQuery && !`${i.name} ${roomName(i.room_id)} ${i.category} ${i.status}`.toLowerCase().includes(searchQuery)) return false;
        return true;
      })
      .sort((a, b) => {
        if (inventorySort === 'room') return roomName(a.room_id).localeCompare(roomName(b.room_id));
        if (inventorySort === 'status') return a.status.localeCompare(b.status);
        return a.name.localeCompare(b.name);
      });

    const statusSel = css(
      el(
        'select',
        { 'aria-label': 'Status filter', onchange: () => { statusFilter = statusSel.value; renderInventoryWorkspace(); } },
        el('option', { value: '', selected: statusFilter === '' }, 'All statuses'),
        el('option', { value: 'active', selected: statusFilter === 'active' }, 'Active'),
        el('option', { value: 'stored', selected: statusFilter === 'stored' }, 'Stored'),
        el('option', { value: 'disposed', selected: statusFilter === 'disposed' }, 'Disposed')
      ),
      { width: 'auto', minWidth: '130px', padding: '6px 10px', fontSize: '12px' }
    );

    const sortSel = css(
      el(
        'select',
        { 'aria-label': 'Sort by', onchange: () => { inventorySort = sortSel.value; renderInventoryWorkspace(); } },
        el('option', { value: 'name', selected: inventorySort === 'name' }, 'Sort: Name'),
        el('option', { value: 'room', selected: inventorySort === 'room' }, 'Sort: Room'),
        el('option', { value: 'status', selected: inventorySort === 'status' }, 'Sort: Status')
      ),
      { width: 'auto', minWidth: '130px', padding: '6px 10px', fontSize: '12px' }
    );

    const inlineSearch = css(
      el('input', {
        type: 'search',
        value: searchQuery,
        placeholder: `Search ${plural(shown.length, 'item')}…`,
        'aria-label': 'Filter inventory',
        oninput: () => {
          searchQuery = inlineSearch.value.trim().toLowerCase();
          searchInput.value = inlineSearch.value;
          renderInventoryWorkspace();
        }
      }),
      { flex: '1', minWidth: '180px', maxWidth: '420px', padding: '6px 14px', borderRadius: '18px', fontSize: '13px' }
    );

    const toolbar = css(el('div', {}, statusSel, inlineSearch, sortSel), {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: '10px',
      marginBottom: '14px'
    });

    const rows = shown.map((item) => {
      const vis = itemVisual(item);
      const act = css(el('div', {}), { display: 'flex', gap: '6px', flexWrap: 'wrap' });
      if (hasTool('hearth.update_item_placement') && item.status !== 'disposed') {
        act.append(css(el('button', { type: 'button', onclick: () => openToolModal('Move item', 'hearth.update_item_placement', { item_id: item.id, room_id: item.room_id, coordinates: item.coordinates || [50, 50] }) }, 'Move'), { padding: '4px 8px', fontSize: '11px' }));
      }
      if (hasTool('hearth.store_item') && item.status === 'active') {
        act.append(css(el('button', { type: 'button', onclick: () => openToolModal('Store item', 'hearth.store_item', { item_id: item.id, storage_room_id: rooms.find((r) => r.is_storage)?.id || '' }) }, 'Store'), { padding: '4px 8px', fontSize: '11px' }));
      }
      if (hasTool('hearth.dispose_item') && item.status !== 'disposed') {
        act.append(css(el('button', { type: 'button', onclick: () => openToolModal('Dispose item', 'hearth.dispose_item', { item_id: item.id }) }, 'Dispose'), { padding: '4px 8px', fontSize: '11px' }));
      }
      if (hasTool('hearth.report_maintenance_issue') && item.category === 'appliance' && item.status !== 'disposed') {
        act.append(css(el('button', { type: 'button', onclick: () => openToolModal('Report issue', 'hearth.report_maintenance_issue', { appliance_id: item.id, severity: 'minor' }) }, 'Report'), { padding: '4px 8px', fontSize: '11px' }));
      }
      return [
        css(el('span', { 'aria-hidden': 'true' }, vis.icon), { fontSize: '16px', fontVariantEmoji: 'text' }),
        el('div', {}, el('strong', {}, item.name), item.is_heirloom ? css(el('span', {}, ' · Heirloom'), { fontSize: '11px', color: '#b45309' }) : null),
        roomName(item.room_id),
        css(el('span', {}, human(item.category)), { whiteSpace: 'nowrap' }),
        itemStateLabel(item),
        css(el('span', {}, Array.isArray(item.dimensions_cm) ? `${item.dimensions_cm.join(' × ')} cm` : '—'), { whiteSpace: 'nowrap' }),
        act
      ];
    });

    const wrap = css(el('div', {}, toolbar, haTable(['', 'Item', 'Room', 'Category', 'Status', 'Dimensions', 'Actions'], rows)), {
      padding: '16px 24px 32px',
      maxWidth: '1440px',
      margin: '0 auto',
      width: '100%'
    });
    mainContent.replaceChildren(tabs, wrap);
  }

  function renderMaintenanceWorkspace() {
    const shown = issues.filter((iss) => !searchQuery || `${iss.description} ${itemName(iss.appliance_id)} ${iss.status} ${iss.severity}`.toLowerCase().includes(searchQuery));
    const rows = shown.map((iss) => {
      const act = css(el('div', {}), { display: 'flex', gap: '6px' });
      if (hasTool('hearth.schedule_maintenance') && iss.status === 'reported') {
        act.append(css(el('button', { type: 'button', onclick: () => openToolModal('Schedule maintenance', 'hearth.schedule_maintenance', { issue_id: iss.id }) }, 'Schedule'), { padding: '4px 8px', fontSize: '11px' }));
      }
      if (hasTool('hearth.resolve_maintenance_issue') && !['resolved', 'cancelled'].includes(iss.status)) {
        act.append(css(el('button', { type: 'button', onclick: () => openToolModal('Resolve issue', 'hearth.resolve_maintenance_issue', { issue_id: iss.id, cost_usd: 0 }) }, 'Resolve'), { padding: '4px 8px', fontSize: '11px' }));
      }
      return [
        el('strong', {}, iss.description),
        itemName(iss.appliance_id),
        human(iss.severity),
        human(iss.status),
        iss.reported_by_person_id ? personName(iss.reported_by_person_id) : 'Household',
        formatDate(iss.created_at),
        iss.repair_cost_usd != null ? `$${iss.repair_cost_usd.toFixed(2)}` : '—',
        act.children.length ? act : css(el('span', {}, 'Closed'), { fontSize: '11px', color: HA_MUTED })
      ];
    });

    const wrap = css(
      el(
        'div',
        {},
        shown.length
          ? haTable(['Issue', 'Appliance', 'Severity', 'Status', 'Reported By', 'Date', 'Cost', 'Actions'], rows)
          : el('div', { class: 'empty' }, el('h3', {}, 'No maintenance issues'), el('p', {}, 'Use the warning icon in the header to report an appliance issue.'))
      ),
      { padding: '16px 24px 32px', maxWidth: '1440px', margin: '0 auto', width: '100%' }
    );
    mainContent.replaceChildren(wrap);
  }

  function renderBudgetWorkspace() {
    const tabs = subTabBar(
      [
        { id: 'summary', label: 'Summary' },
        { id: 'purchases', label: 'Purchases' },
        { id: 'activity', label: 'Activity Ledger' }
      ],
      budgetSubTab,
      (id) => {
        budgetSubTab = id;
        renderBudgetWorkspace();
      }
    );

    const available = budget.total_cap - (budget.spent + budget.reserved);
    const cap = Math.max(1, budget.total_cap);
    const spentPct = Math.round((budget.spent / cap) * 100);
    const resPct = Math.round((budget.reserved / cap) * 100);
    const availPct = Math.max(0, 100 - spentPct - resPct);

    const shownPurchases = purchases.filter((p) => !searchQuery || `${p.item_name} ${p.status} ${p.category} ${roomName(p.target_room_id)}`.toLowerCase().includes(searchQuery));

    const wrap = css(el('div', {}), {
      padding: '16px 24px 32px',
      maxWidth: '1440px',
      margin: '0 auto',
      width: '100%',
      display: 'grid',
      gap: '16px'
    });

    if (budgetSubTab === 'summary') {
      const distCard = css(
        el(
          'section',
          {},
          css(el('h2', {}, 'Budget Distribution'), { margin: '0 0 12px', fontSize: '16px', fontWeight: '500' }),
          css(
            el(
              'div',
              {},
              css(el('div', { title: `Spent $${budget.spent.toFixed(2)}` }), { width: `${spentPct}%`, background: '#0288d1', height: '14px' }),
              css(el('div', { title: `Reserved $${budget.reserved.toFixed(2)}` }), { width: `${resPct}%`, background: '#ffb300', height: '14px' }),
              css(el('div', { title: `Available $${available.toFixed(2)}` }), { width: `${availPct}%`, background: '#e0e0e0', height: '14px' })
            ),
            { display: 'flex', borderRadius: '7px', overflow: 'hidden', marginBottom: '12px' }
          ),
          css(
            el(
              'div',
              {},
              el('span', {}, `Spent: $${budget.spent.toFixed(2)} (${spentPct}%)`),
              el('span', {}, `Reserved: $${budget.reserved.toFixed(2)} (${resPct}%)`),
              el('span', {}, `Available: $${available.toFixed(2)} (${availPct}%)`)
            ),
            { display: 'flex', flexWrap: 'wrap', gap: '16px', fontSize: '12px', color: HA_MUTED }
          )
        ),
        { background: HA_CARD, border: `1px solid ${HA_BORDER}`, borderRadius: '12px', padding: '18px' }
      );

      const totalsTable = haTable(
        ['Category', 'Requests', 'Amount'],
        [
          ['Approved Purchases', String(purchases.filter((p) => p.status === 'approved').length), `$${budget.spent.toFixed(2)}`],
          ['Pending Reservations', String(purchases.filter((p) => p.status === 'pending_approval').length), `$${budget.reserved.toFixed(2)}`],
          ['Remaining Cap', '—', `$${available.toFixed(2)}`],
          [el('strong', {}, 'Total Household Cap'), el('strong', {}, String(purchases.length)), el('strong', {}, `$${budget.total_cap.toFixed(2)}`)]
        ]
      );

      wrap.append(distCard, totalsTable);
    }

    if (budgetSubTab === 'summary' || budgetSubTab === 'purchases') {
      const pRows = shownPurchases.map((p) => [
        el('strong', {}, p.item_name),
        roomName(p.target_room_id),
        `$${p.cost_usd.toFixed(2)}`,
        human(p.status),
        p.decided_by ? personName(p.decided_by) : 'Pending',
        formatDate(p.created_at),
        p.status === 'pending_approval' && hasTool('hearth.cancel_purchase')
          ? css(el('button', { type: 'button', onclick: () => openToolModal('Cancel purchase', 'hearth.cancel_purchase', { purchase_id: p.id }) }, 'Cancel'), { padding: '4px 8px', fontSize: '11px' })
          : css(el('span', {}, '—'), { color: HA_MUTED })
      ]);
      wrap.append(
        css(el('h2', {}, `Purchase Requests (${shownPurchases.length})`), { margin: '4px 0 0', fontSize: '16px', fontWeight: '500' }),
        haTable(['Item', 'Target Room', 'Cost', 'Status', 'Decided By', 'Date', 'Action'], pRows)
      );
    }

    if (budgetSubTab === 'activity') {
      const shownHist = [...historyLog]
        .reverse()
        .filter((h) => !searchQuery || `${h.details} ${h.action} ${personName(h.actor)}`.toLowerCase().includes(searchQuery));
      const hRows = shownHist.map((h) => [
        formatDate(h.at),
        personName(h.actor),
        human(h.action),
        h.details || h.target_id || '—'
      ]);
      wrap.append(haTable(['Date', 'Actor', 'Action', 'Details'], hRows));
    }

    mainContent.replaceChildren(tabs, wrap);
  }

  function renderResidentsWorkspace() {
    const tabs = subTabBar(
      [
        { id: 'people', label: 'Residents' },
        { id: 'rules', label: 'Household Rules' }
      ],
      residentsSubTab,
      (id) => {
        residentsSubTab = id;
        renderResidentsWorkspace();
      }
    );

    const shown = residents.filter(
      (r) => !searchQuery || `${r.name || ''} ${r.person_id} ${r.role} ${(r.rules || []).join(' ')}`.toLowerCase().includes(searchQuery)
    );

    const introCard = css(
      el(
        'div',
        {},
        css(el('h2', {}, 'Household Residents'), { margin: '0 0 8px', fontSize: '18px', fontWeight: '500' }),
        css(el('p', {}, 'Residents bound to this household account, their roles, and spatial or heirloom constraints enforced during planning.'), { fontSize: '13px', color: HA_MUTED, lineHeight: '1.5', margin: '0' })
      ),
      { background: HA_CARD, border: `1px solid ${HA_BORDER}`, borderRadius: '12px', padding: '18px' }
    );

    const peopleCard = css(
      el(
        'div',
        {},
        ...shown.map((r) => {
          const display = r.name || personName(r.person_id);
          const initials = display
            .split(/\s+/)
            .map((w) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
          return css(
            el(
              'div',
              {},
              css(el('span', { 'aria-hidden': 'true' }, initials), {
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                background: '#e1f5fe',
                color: HA_BLUE_DARK,
                display: 'grid',
                placeItems: 'center',
                fontSize: '13px',
                fontWeight: '600',
                flexShrink: '0'
              }),
              css(
                el(
                  'div',
                  {},
                  css(el('strong', {}, display), { display: 'block', fontSize: '14px', fontWeight: '500' }),
                  css(el('small', {}, `${human(r.role)} · ${plural((r.rules || []).length, 'rule')}`), { fontSize: '12px', color: HA_MUTED }),
                  residentsSubTab === 'rules'
                    ? css(el('ul', {}, ...(r.rules || []).map((rule) => el('li', {}, rule))), { margin: '8px 0 0', paddingLeft: '18px', fontSize: '12.5px', color: '#424242' })
                    : null
                ),
                { flex: '1', minWidth: '0' }
              )
            ),
            {
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              padding: '14px 18px',
              borderBottom: '1px solid #f0f0f0'
            }
          );
        })
      ),
      { background: HA_CARD, border: `1px solid ${HA_BORDER}`, borderRadius: '12px', overflow: 'hidden' }
    );

    const grid = css(el('div', {}, introCard, shown.length ? peopleCard : el('div', { class: 'empty' }, el('h3', {}, 'No matching residents'))), {
      display: 'grid',
      gridTemplateColumns: 'minmax(240px, 320px) minmax(0, 1fr)',
      gap: '20px',
      padding: '18px 24px 32px',
      maxWidth: '1200px',
      margin: '0 auto',
      width: '100%',
      alignItems: 'start'
    });
    mainContent.replaceChildren(tabs, grid);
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
        input = el('select', { 'data-field': key, required: isReq }, ...rooms.map((r) => el('option', { value: r.id, selected: val === r.id }, r.name)));
      } else if (key === 'storage_room_id') {
        const storageRooms = rooms.filter((r) => r.is_storage);
        input = el('select', { 'data-field': key, required: isReq }, ...(storageRooms.length ? storageRooms : rooms).map((r) => el('option', { value: r.id, selected: val === r.id }, r.name)));
      } else if (key === 'item_id') {
        const activeOrStored = inventory.filter((i) => i.status !== 'disposed');
        input = el('select', { 'data-field': key, required: isReq }, ...activeOrStored.map((i) => el('option', { value: i.id, selected: val === i.id }, i.name)));
      } else if (key === 'appliance_id') {
        const appliances = inventory.filter((i) => i.category === 'appliance' && i.status !== 'disposed');
        input = el('select', { 'data-field': key, required: isReq }, ...appliances.map((i) => el('option', { value: i.id, selected: val === i.id }, i.name)));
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
        await callTool(toolName, args);
        dialog.close();
        if (toolName === 'hearth.request_purchase') {
          navigateTo('budget');
        }
        await refreshAll();
        showStatus(
          toolName === 'hearth.request_purchase'
            ? 'Purchase requested (pending resident approval).'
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
      history.replaceState(null, '', `${location.pathname}#/${activeTab}`);
      ({ csrf } = await request('/session', 'POST', { token }));
    } else {
      ({ csrf } = await request('/session'));
    }
    await refreshAll();
  } catch (err) {
    showError(err);
  }
})();
