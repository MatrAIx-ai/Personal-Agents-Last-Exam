// Client-side UI preferences & SmartThings parity extensions (favourites, °F/°C, Home Monitor, device groups, catalog)
let catalogCache = null;

function storageKey(household) {
  return 'bw-st-prefs:' + (household || 'default');
}

function defaults() {
  return {
    tempUnit: 'F',
    monitor: 'disarmed', // 'disarmed' | 'stay' | 'away'
    // Dashboard and room favourites as set in the captured SmartThings test account
    // (Living room: Living blind, Living lamp, Main thermostat; Hallway: Front door).
    favorites: { living: ['blind-living', 'light-living', 'thermo-main'], hallway: ['lock-front'] },
    groups: [],          // [{ id, name, room_id, device_ids: [] }]
    extraDevices: [],    // [{ device_id, room_id, name, type, brand, model, catalog_device_id, online: true, observed: {} }]
    extraLocations: [],  // [{ id, name, country, locale, timezone, radius }]
    locationMeta: { name: '', radius: '150 m', latlng: '41.8781, -87.6298', country: 'USA', locale: 'en' },
    customModes: [],     // [{ id, label, name }]
    extraRooms: [],      // [{ room_id, name, floor }]
    deviceAliases: {},   // { [device_id]: { name?, room_id? } }
    roomAliases: {}      // { [room_id]: name }
  };
}

export function loadPrefs(household) {
  try {
    const raw = localStorage.getItem(storageKey(household));
    if (!raw) return defaults();
    return { ...defaults(), ...JSON.parse(raw) };
  } catch {
    return defaults();
  }
}

export function savePrefs(household, prefs) {
  try {
    localStorage.setItem(storageKey(household), JSON.stringify(prefs));
  } catch {}
}

export function formatTemp(fahrenheit, unit = 'F') {
  if (fahrenheit == null || Number.isNaN(Number(fahrenheit))) return '—';
  if (unit === 'C') {
    const c = Math.round(((Number(fahrenheit) - 32) * 5 / 9) * 10) / 10;
    return c + ' °C';
  }
  return Math.round(Number(fahrenheit)) + ' °F';
}

export async function loadCatalog() {
  if (catalogCache) return catalogCache;
  try {
    const res = await fetch('/catalog.json');
    if (res.ok) {
      const data = await res.json();
      catalogCache = Array.isArray(data.devices) ? data.devices : [];
      return catalogCache;
    }
  } catch {}
  catalogCache = [];
  return catalogCache;
}

export function downloadCsv(filename, headers, rows) {
  const esc = (v) => '"' + String(v ?? '').replaceAll('"', '""') + '"';
  const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function copyText(text) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(String(text)).catch(() => {});
  }
}
