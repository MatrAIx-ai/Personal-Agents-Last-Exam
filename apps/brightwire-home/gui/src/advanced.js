import {el, box, btn, icon, badge, field, option, count, empty, modal, switcher} from './ui.js';
import {state, deviceName, roomName, room, types, stateText, command, dateText, cap} from './household.js';
import {loadPrefs, savePrefs, loadCatalog, downloadCsv, copyText} from './prefs.js';

export const ADVANCED_ROUTES = new Set(['devices', 'activity', 'hubs', 'groups', 'rules', 'catalog']);

const RAIL_ITEMS = [
  { key: 'activity', href: '/activity', label: 'Locations', sym: 'pin' },
  { key: 'hubs', href: '/hubs', label: 'Hubs', sym: 'hub' },
  { key: 'devices', href: '/devices', label: 'Devices', sym: 'light' },
  { key: 'groups', href: '/groups', label: 'Device Groups', sym: 'groups' },
  { key: 'rules', href: '/rules', label: 'Rules', sym: 'rules' },
  { key: 'confirmations', href: '/confirmations', label: 'Confirmations & Access', sym: 'confirmations' },
  { key: 'catalog', href: '/catalog', label: 'Works with SmartThings Catalog', sym: 'grid' }
];

export function advancedRail(active) {
  return el('aside', {class: 'adv-rail', 'aria-label': 'Advanced sections'},
    RAIL_ITEMS.map(item =>
      el('a', {
        href: item.href,
        class: 'adv-rail-item' + (active === item.key ? ' active' : ''),
        title: item.label,
        'aria-label': item.label,
        'aria-current': active === item.key ? 'page' : null,
        'data-rail': item.key
      }, icon(item.sym))
    )
  );
}

export async function openAddDeviceModal(onAdded) {
  const catalog = await loadCatalog();
  const categories = [...new Set(catalog.map(d => d.category))].sort();
  let selectedCat = '';
  let query = '';
  let chosen = null;

  const searchInput = el('input', {type: 'search', placeholder: 'Search 315 Works with SmartThings devices (brand, model)…', 'aria-label': 'Search catalog'});
  const catSelect = el('select', {'aria-label': 'Category filter'},
    option('', 'All categories (' + catalog.length + ')'),
    categories.map(c => option(c, cap(c.replaceAll('_', ' ')) + ' (' + catalog.filter(d => d.category === c).length + ')'))
  );
  const roomSelect = el('select', {'aria-label': 'Assign to room'},
    state.rooms.map(r => option(r.room_id, roomName(r)))
  );
  const labelInput = el('input', {type: 'text', placeholder: 'Custom device label (optional)', 'aria-label': 'Device label'});
  const listBox = box('catalog-picker-list');
  const chosenBanner = box('catalog-chosen-banner', 'Select a compatible device from the catalogue below.');
  const addBtn = el('button', {type: 'button', class: 'adv-btn primary', disabled: true}, 'Add to home');

  function renderList() {
    const term = query.trim().toLowerCase();
    const matches = catalog.filter(d =>
      (!selectedCat || d.category === selectedCat) &&
      (!term || (d.brand + ' ' + d.model + ' ' + d.smartthings_category + ' ' + (d.model_code || '')).toLowerCase().includes(term))
    ).slice(0, 60);
    if (!matches.length) {
      listBox.replaceChildren(el('p', {class: 'muted'}, 'No matching compatible devices found.'));
      return;
    }
    listBox.replaceChildren(matches.map(item =>
      el('button', {
        type: 'button',
        class: 'catalog-pick-row' + (chosen?.id === item.id ? ' selected' : ''),
        onclick: () => {
          chosen = item;
          if (!labelInput.value) labelInput.value = item.brand + ' ' + item.model;
          chosenBanner.replaceChildren(el('strong', {}, item.brand + ' ' + item.model), ' · ', item.smartthings_category, ' · Capabilities: ' + item.capabilities.join(', '));
          addBtn.disabled = false;
          renderList();
        }
      },
        el('strong', {}, item.brand + ' — ' + item.model),
        el('small', {}, item.smartthings_category + (item.model_code ? ' · ' + item.model_code : ''))
      )
    ));
  }

  searchInput.oninput = () => { query = searchInput.value; renderList(); };
  catSelect.onchange = () => { selectedCat = catSelect.value; renderList(); };
  renderList();

  const dlg = modal('Add Device (Works with SmartThings)', box('form-stack add-device-modal',
    box('toolbar', searchInput, catSelect),
    listBox,
    chosenBanner,
    box('form-grid', field('Room', roomSelect), field('Device label', labelInput)),
    box('actions', addBtn, btn('Cancel', () => dlg.close(), {class: 'adv-btn'}))
  ));

  addBtn.onclick = () => {
    if (!chosen) return;
    const prefs = loadPrefs(state.household_name);
    const devId = 'added-' + chosen.id + '-' + (prefs.extraDevices.length + 1);
    prefs.extraDevices.push({
      device_id: devId,
      room_id: roomSelect.value || state.rooms[0]?.room_id || 'living',
      name: labelInput.value.trim() || (chosen.brand + ' ' + chosen.model),
      type: chosen.device_type === 'sensor' ? 'contact' : (chosen.device_type === 'hub' ? 'switch' : chosen.device_type),
      brand: chosen.brand,
      model: chosen.model,
      catalog_device_id: chosen.id,
      online: true,
      observed: { power: 'off', brightness: 100, position: 50, lock: 'locked', garage: 'closed', sensor: 'closed', thermo_mode: 'heat', setpoint: 70, volume: 35, privacy: 'privacy_off' }
    });
    savePrefs(state.household_name, prefs);
    dlg.close();
    if (onAdded) onAdded();
  };
}

export function openCreateGroupModal(onCreated) {
  const nameInput = el('input', {type: 'text', required: true, placeholder: 'e.g. Downstairs lights', 'aria-label': 'Group name'});
  const roomSelect = el('select', {'aria-label': 'Group room'}, state.rooms.map(r => option(r.room_id, roomName(r))));
  const checks = state.devices.filter(d => ['light', 'switch', 'blind'].includes(d.type)).map(d => {
    const cb = el('input', {type: 'checkbox', value: d.device_id});
    return { cb, row: el('label', {class: 'check-row'}, cb, el('span', {}, deviceName(d) + ' (' + roomName(room(d.room_id)) + ')')) };
  });
  const feedback = el('p', {class: 'form-error', role: 'alert'});
  const form = el('form', {
    class: 'form-stack',
    onsubmit: (e) => {
      e.preventDefault();
      const ids = checks.filter(x => x.cb.checked).map(x => x.cb.value);
      if (!nameInput.value.trim()) { feedback.textContent = 'Enter a device group name.'; return; }
      if (!ids.length) { feedback.textContent = 'Select at least one device.'; return; }
      const prefs = loadPrefs(state.household_name);
      prefs.groups.push({ id: 'grp-' + Date.now(), name: nameInput.value.trim(), room_id: roomSelect.value, device_ids: ids });
      savePrefs(state.household_name, prefs);
      dlg.close();
      if (onCreated) onCreated();
    }
  },
    field('Group name', nameInput),
    field('Room', roomSelect),
    el('fieldset', {class: 'choice-field'}, el('legend', {}, 'Devices'), box('form-stack', checks.map(x => x.row))),
    feedback,
    box('actions', el('button', {class: 'adv-btn primary', type: 'submit'}, 'Create Device Group'))
  );
  const dlg = modal('Create Device Group', form);
}

export function hubsPage() {
  const hubs = [
    {
      id: 'hub-brightwire-main',
      name: (state.household_name || 'My') + ' Home Hub (Aeotec Smart Home Hub)',
      location: (state.household_name || 'My') + ' home',
      firmware: '000.054.00013',
      protocols: 'Zigbee 3.0 · Z-Wave Plus · Matter · Thread',
      devices: state.devices.length,
      status: 'ONLINE'
    }
  ];
  return [
    box('adv-head-row',
      el('h1', {}, 'Hubs'),
      box('actions', btn([icon('download')], () => downloadCsv('brightwire-hubs.csv', ['Name', 'Hub ID', 'Location', 'Firmware', 'Protocols', 'Devices', 'Status'], hubs.map(h => [h.name, h.id, h.location, h.firmware, h.protocols, h.devices, h.status])), {class: 'adv-icon-btn', title: 'Download hubs CSV', 'aria-label': 'Download hubs'}))
    ),
    box('adv-card',
      el('table', {class: 'adv-table', 'aria-label': 'Hubs'},
        el('thead', {}, el('tr', {}, ['Name', 'Hub ID', 'Location', 'Firmware', 'Protocols', 'Connected Devices', 'Status'].map(h => el('th', {scope: 'col'}, h)))),
        el('tbody', {}, hubs.map(h =>
          el('tr', {},
            el('td', {}, el('strong', {}, h.name)),
            el('td', {}, el('code', {}, h.id), ' ', btn(icon('copy'), () => copyText(h.id), {class: 'row-icon-btn', title: 'Copy Hub ID', 'aria-label': 'Copy Hub ID'})),
            el('td', {}, el('a', {href: '/activity', class: 'adv-link'}, h.location)),
            el('td', {}, h.firmware),
            el('td', {}, h.protocols),
            el('td', {}, String(h.devices)),
            el('td', {}, el('span', {class: 'status-online'}, h.status))
          )
        ))
      )
    )
  ];
}

export function groupsPage() {
  const prefs = loadPrefs(state.household_name);
  const rerender = () => state.refresh?.();
  return [
    box('adv-head-row',
      el('h1', {}, 'Device Groups'),
      box('actions', btn([icon('plus'), 'Create Device Group'], () => openCreateGroupModal(rerender), {class: 'adv-btn primary'}))
    ),
    prefs.groups.length
      ? box('adv-card',
          el('table', {class: 'adv-table', 'aria-label': 'Device Groups'},
            el('thead', {}, el('tr', {}, ['Group Name', 'Room', 'Devices', 'Actions'].map(h => el('th', {scope: 'col'}, h)))),
            el('tbody', {}, prefs.groups.map(g => {
              const members = g.device_ids.map(id => state.devices.find(d => d.device_id === id)).filter(Boolean);
              return el('tr', {},
                el('td', {}, el('strong', {}, g.name)),
                el('td', {}, roomName(room(g.room_id))),
                el('td', {}, members.map(deviceName).join(', ') || count(g.device_ids.length, 'device')),
                el('td', {},
                  box('actions',
                    btn('Turn all on', async () => { for (const d of members) if (['light', 'switch'].includes(d.type)) await command(d, 'turn_on'); }, {class: 'adv-btn'}),
                    btn('Turn all off', async () => { for (const d of members) if (['light', 'switch'].includes(d.type)) await command(d, 'turn_off'); }, {class: 'adv-btn'}),
                    btn(icon('trash'), () => {
                      const p = loadPrefs(state.household_name);
                      p.groups = p.groups.filter(x => x.id !== g.id);
                      savePrefs(state.household_name, p);
                      rerender();
                    }, {class: 'row-icon-btn danger', 'aria-label': 'Delete group ' + g.name})
                  )
                )
              );
            }))
          )
        )
      : box('adv-card', empty('groups', 'No device groups yet', 'Create a device group to control multiple lights or switches together.'))
  ];
}

export function rulesPage() {
  const routines = (state.routines || []).filter(r => !r.deleted);
  const rows = routines.map(r =>
    el('tr', {},
      el('td', {}, el('strong', {}, r.name)),
      el('td', {}, r.trigger?.kind || 'schedule'),
      el('td', {}, String((r.actions || []).length)),
      el('td', {}, r.enabled ? el('span', {class: 'status-online'}, 'ENABLED') : el('span', {class: 'status-muted'}, 'DISABLED')),
      el('td', {},
        box('actions',
          btn('Run now', () => state.write('routines.run_now', {routine_id: r.routine_id}), {class: 'adv-btn'}),
          el('a', {href: '/scenes', class: 'adv-link'}, 'Open in Automations')
        )
      )
    )
  );
  return [
    box('adv-head-row',
      el('h1', {}, 'Rules'),
      box('actions',
        el('a', {href: '/scenes', class: 'adv-btn primary'}, 'Manage in Automations'),
        btn([icon('download')], () => downloadCsv('brightwire-rules.csv', ['Name', 'Trigger', 'Actions', 'Status'], routines.map(r => [r.name, r.trigger?.kind, (r.actions || []).length, r.enabled ? 'ENABLED' : 'DISABLED'])), {class: 'adv-icon-btn', title: 'Download rules CSV', 'aria-label': 'Download rules'})
      )
    ),
    box('adv-card',
      rows.length
        ? el('table', {class: 'adv-table', 'aria-label': 'Rules'},
            el('thead', {}, el('tr', {}, ['Rule Name', 'Trigger', 'Actions', 'Status', 'Manage'].map(h => el('th', {scope: 'col'}, h)))),
            el('tbody', {}, rows)
          )
        : empty('rules', 'No rules yet', 'Create routines on the Automations page.')
    )
  ];
}

export function catalogPage() {
  const container = box('adv-card', el('p', {class: 'muted'}, 'Loading Works with SmartThings compatible device catalogue…'));
  const search = el('input', {type: 'search', placeholder: 'Search 315 real Works with SmartThings models, brands, capabilities…', 'aria-label': 'Search catalog'});
  const catSel = el('select', {'aria-label': 'Category'}, option('', 'All categories'));

  loadCatalog().then(catalog => {
    const cats = [...new Set(catalog.map(d => d.category))].sort();
    catSel.replaceChildren(
      option('', 'All categories (' + catalog.length + ')'),
      ...cats.map(c => option(c, cap(c.replaceAll('_', ' ')) + ' (' + catalog.filter(d => d.category === c).length + ')'))
    );
    function draw() {
      const term = search.value.trim().toLowerCase();
      const filtered = catalog.filter(d =>
        (!catSel.value || d.category === catSel.value) &&
        (!term || (d.brand + ' ' + d.model + ' ' + d.smartthings_category + ' ' + d.capabilities.join(' ')).toLowerCase().includes(term))
      );
      container.replaceChildren(
        el('p', {class: 'muted'}, 'Showing ' + Math.min(filtered.length, 100) + ' of ' + filtered.length + ' real Works with SmartThings compatible devices (collected from partners.smartthings.com).'),
        el('div', {class: 'table-scroll'},
          el('table', {class: 'adv-table', 'aria-label': 'Works with SmartThings catalog'},
            el('thead', {}, el('tr', {}, ['Brand', 'Model', 'Category', 'Capabilities', 'Add'].map(h => el('th', {scope: 'col'}, h)))),
            el('tbody', {}, filtered.slice(0, 100).map(d =>
              el('tr', {},
                el('td', {}, el('strong', {}, d.brand)),
                el('td', {}, d.model, d.model_code ? el('small', {class: 'muted'}, ' (' + d.model_code + ')') : null),
                el('td', {}, d.smartthings_category),
                el('td', {}, el('small', {}, d.capabilities.join(', '))),
                el('td', {}, btn('+ Add', () => openAddDeviceModal(() => state.refresh?.()), {class: 'adv-btn'}))
              )
            ))
          )
        )
      );
    }
    search.oninput = draw;
    catSel.onchange = draw;
    draw();
  });

  return [
    box('adv-head-row',
      el('h1', {}, 'Works with SmartThings Catalog'),
      box('actions', btn([icon('plus'), 'Add Device'], () => openAddDeviceModal(() => state.refresh?.()), {class: 'adv-btn primary'}))
    ),
    box('adv-filters', search, catSel),
    container
  ];
}
