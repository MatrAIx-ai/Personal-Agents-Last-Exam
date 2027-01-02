'use strict';
// Sign-in for the household accounts held in one seed, and switching between homes.
// The active home sits at the top level of the state. Every other home waits in
// workspace.homes with the same fields.
const crypto = require('node:crypto');
const {fail, copy} = require('./domain-utils.cjs');

const ROOT_KEYS = ['account_id', 'workspace', 'available_snapshots', 'catalog_devices', 'product_functions', 'product_pictures', 'sun_table'];
const RESET_MS = 15 * 60 * 1000;
const OPEN_TOOLS = ['catalog.search', 'catalog.get', 'catalog.pictures'];

function hashPassword(salt, password) {
  return crypto.createHash('sha256').update(salt + ':' + password).digest('hex');
}
const fold = email => String(email || '').trim().toLowerCase();
const validEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;

function workspace(data) {
  if (!data.workspace) {
    data.workspace = {root_owner_person_id: data.owner_person_id, primary_home_id: data.account_id, active_home_id: data.account_id, session: null, users: [], homes: [], counter: 1};
  }
  if (!data.workspace.primary_home_id) data.workspace.primary_home_id = data.workspace.active_home_id;
  if (!data.workspace.counter) data.workspace.counter = 1;
  return data.workspace;
}

function rootOwner(data) {
  return (data.workspace && data.workspace.root_owner_person_id) || data.owner_person_id;
}

function serial(data, prefix) {
  const w = workspace(data);
  const n = w.counter;
  w.counter = n + 1;
  return prefix + '-' + n;
}

function currentUser(data) {
  const w = data.workspace;
  if (!w || !w.session) return null;
  return w.users.find(u => u.user_id === w.session.user_id) || null;
}

function ownerAccess(data) {
  const user = currentUser(data);
  return Boolean(user && user.access === 'owner');
}

function gate(data, local) {
  if (data.workspace && data.workspace.require_sign_in && !currentUser(data) && !OPEN_TOOLS.includes(local)) {
    fail('sign_in_required', 'Sign in to continue.');
  }
}

function homeFields(data) {
  const home = {};
  for (const key of Object.keys(data)) if (!ROOT_KEYS.includes(key) && key !== 'runtime_seen') home[key] = data[key];
  return home;
}

function activate(data, homeId) {
  const w = workspace(data);
  if (w.active_home_id === homeId) return;
  const index = w.homes.findIndex(h => h.home_id === homeId);
  if (index < 0) fail('location_not_found', 'That location does not exist.');
  if (!w.root_owner_person_id) w.root_owner_person_id = data.owner_person_id;
  const next = w.homes[index];
  const parked = {home_id: w.active_home_id, ...homeFields(data)};
  for (const key of Object.keys(parked)) if (key !== 'home_id') delete data[key];
  for (const key of Object.keys(next)) if (key !== 'home_id') data[key] = next[key];
  w.homes[index] = parked;
  w.active_home_id = homeId;
}

function inHome(data, homeId, fn) {
  const w = data.workspace;
  if (!w || w.active_home_id === homeId) {
    if (!w && homeId !== data.account_id) fail('invalid_event', 'That home does not exist.');
    fn();
    return data;
  }
  if (!w.homes.some(h => h.home_id === homeId)) fail('invalid_event', 'That home does not exist.');
  const back = w.active_home_id;
  activate(data, homeId);
  fn();
  delete data.runtime_seen;
  activate(data, back);
  return data;
}

function homeById(data, homeId) {
  const w = data.workspace;
  if (!w) return homeId === data.account_id ? data : null;
  if (w.active_home_id === homeId) return data;
  return w.homes.find(h => h.home_id === homeId) || null;
}

function activeId(data) {
  return data.workspace ? data.workspace.active_home_id : data.account_id;
}

// Homes the caller may reach: the signed-in user's, or those of whoever owns the active home.
function reachable(data) {
  const w = data.workspace;
  if (!w) return [data.account_id];
  const user = currentUser(data) || w.users.find(u => u.home_ids.includes(w.active_home_id));
  return user ? user.home_ids.slice() : [w.active_home_id];
}

function attach(data, homeId) {
  const w = workspace(data);
  const user = currentUser(data) || w.users.find(u => u.home_ids.includes(w.active_home_id));
  if (user) user.home_ids.push(homeId);
  else {
    // Without an account the new home still has to be reachable from the active one.
    w.links = (w.links || [w.active_home_id]).concat(homeId);
  }
}

function locations(data) {
  const ids = reachable(data);
  const links = (data.workspace && data.workspace.links) || [];
  return links.includes(activeId(data)) ? [...new Set(ids.concat(links))] : ids;
}

function emptyHome(ctx, base, {name, ownerId, ownerName, scopes, timezone}) {
  const all = {};
  for (const key of Object.keys(base.scopes)) all[key] = 'operate';
  return {
    household_name: name,
    owner_person_id: ownerId,
    timezone: timezone || base.timezone,
    utc_offset: base.utc_offset,
    home_mode: 'home',
    assistant_carried_modes: [],
    approver_person_ids: [],
    committed_through: ctx.virtual_now,
    door_open_alert_minutes: 30,
    quiet_hours: {start: '22:00', end: '07:00'},
    max_active_codes: 10,
    max_code_window_hours: 168,
    allow_overlapping_codes: false,
    scopes: scopes ? copy(scopes) : all,
    mode_rules: [],
    members: [
      {person_id: ownerId, name: ownerName, role: 'owner', presence: 'home', quiet_hours: null},
      {person_id: 'assistant', name: 'Household assistant', role: 'assistant', presence: 'home', quiet_hours: null}
    ],
    rooms: [], devices: [], scenes: [], routines: [], access_codes: [], confirmations: [], alerts: [], notices: [],
    sessions: [], announcements: [], activity: [], firings: [], code_uses: [],
    counters: {activity: 1, confirmation: 1, code: 1, session: 1, alert: 1, notice: 1, scene: 1, routine: 1, firing: 1, code_use: 1},
    created_in_app: true,
    location: {country: 'USA', locale: 'en', latitude: null, longitude: null, radius_m: 250, temperature_scale: 'F', created_at: ctx.virtual_now, modified_at: ctx.virtual_now},
    modes: [{mode_id: 'away', label: 'Away'}, {mode_id: 'home', label: 'Home'}, {mode_id: 'night', label: 'Night'}],
    favorites: [], groups: [], hubs: [], invitations: [],
    monitor: {state: 'disarmed', changed_at: null, history: [], settings: {away_sensors: null, stay_sensors: null, leak: true, smoke: true}}
  };
}

function view(data) {
  const user = currentUser(data);
  if (!user) return {signed_in: false, user: null};
  return {signed_in: true, user: {user_id: user.user_id, email: user.email, name: user.name, signed_in_at: data.workspace.session.signed_in_at}, location_id: data.workspace.active_home_id};
}

function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 100 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    fail('weak_password', 'Use at least 8 characters, including a letter and a number.');
  }
}

function findUser(data, email) {
  return ((data.workspace && data.workspace.users) || []).find(u => fold(u.email) === fold(email)) || null;
}

function open(ctx, data, user) {
  const w = workspace(data);
  w.session = {user_id: user.user_id, signed_in_at: ctx.virtual_now};
  const target = user.home_ids.includes(user.last_home_id) ? user.last_home_id : user.home_ids[0];
  activate(data, target);
}

function handle(ctx, data, name, args) {
  if (name === 'account.session') return view(data);
  if (name === 'account.lookup') {
    const email = fold(args.email);
    if (!validEmail(email)) fail('invalid_arguments', 'Enter a valid email address.');
    if (!findUser(data, email)) fail('account_not_found', "Couldn't find your account. Check the email address and try again.");
    return {found: true};
  }
  if (name === 'account.find_id') {
    const wanted = fold(args.name);
    const users = ((data.workspace && data.workspace.users) || []).filter(u => fold(u.name) === wanted);
    return {accounts: users.map(u => { const [local, domain] = u.email.split('@'); return local.slice(0, 2) + '*'.repeat(Math.max(3, local.length - 2)) + '@' + domain; })};
  }
  if (name === 'account.sign_in') {
    const user = findUser(data, args.email);
    if (!user) fail('account_not_found', "Couldn't find your account. Check the email address and try again.");
    if (hashPassword(user.salt, args.password) !== user.password_hash) fail('wrong_password', 'Incorrect password. Try again.');
    open(ctx, data, user);
    return {outcome: 'applied', ...view(data)};
  }
  if (name === 'account.sign_out') {
    const user = currentUser(data);
    if (!user) fail('not_signed_in', 'You are not signed in.');
    const w = data.workspace;
    user.last_home_id = w.active_home_id;
    w.session = null;
    activate(data, homeById(data, w.primary_home_id) ? w.primary_home_id : w.active_home_id);
    return {outcome: 'applied', signed_in: false, user: null};
  }
  if (name === 'account.sign_up') {
    const email = fold(args.email);
    if (!validEmail(email)) fail('invalid_arguments', 'Enter a valid email address.');
    if (findUser(data, email)) fail('account_exists', 'An account with this email address already exists.');
    checkPassword(args.password);
    const fullName = String(args.name || '').trim();
    if (!fullName) fail('invalid_arguments', 'Enter your name.');
    const w = workspace(data);
    if (w.users.length >= 200) fail('limit_reached', 'No more accounts can be created right now.');
    const userId = serial(data, 'user');
    const homeId = serial(data, 'home');
    const salt = crypto.createHash('sha256').update(userId + email + ctx.virtual_now).digest('hex').slice(0, 12);
    const user = {user_id: userId, email, name: fullName.slice(0, 120), salt, password_hash: hashPassword(salt, args.password), access: 'owner', home_ids: [homeId], created_at: ctx.virtual_now};
    w.users.push(user);
    w.homes.push({home_id: homeId, ...emptyHome(ctx, data, {name: 'My home', ownerId: 'person-' + userId, ownerName: user.name})});
    open(ctx, data, user);
    return {outcome: 'applied', ...view(data)};
  }
  if (name === 'account.request_reset') {
    const user = findUser(data, args.email);
    if (!user) fail('account_not_found', "Couldn't find your account. Check the email address and try again.");
    const n = serial(data, 'reset');
    const code = String(100000 + (parseInt(crypto.createHash('sha256').update(n + user.salt + ctx.virtual_now).digest('hex').slice(0, 8), 16) % 900000));
    user.reset = {code, expires_at: new Date(Date.parse(ctx.virtual_now) + RESET_MS).toISOString()};
    // No mail leaves the App, so the verification message is handed back to the caller.
    return {outcome: 'applied', message: {to: user.email, subject: 'Reset your Brightwire account password', code, expires_at: user.reset.expires_at}};
  }
  if (name === 'account.check_reset') {
    const user = findUser(data, args.email);
    if (!user || !user.reset) fail('invalid_code', 'Request a verification code first.');
    if (Date.parse(ctx.virtual_now) >= Date.parse(user.reset.expires_at)) fail('invalid_code', 'That code has expired. Request a new one.');
    if (user.reset.code !== String(args.code).trim()) fail('invalid_code', 'Incorrect verification code.');
    return {valid: true};
  }
  if (name === 'account.reset_password') {
    const user = findUser(data, args.email);
    if (!user || !user.reset) fail('invalid_code', 'Request a verification code first.');
    if (Date.parse(ctx.virtual_now) >= Date.parse(user.reset.expires_at)) fail('invalid_code', 'That code has expired. Request a new one.');
    if (user.reset.code !== String(args.code).trim()) fail('invalid_code', 'Incorrect verification code.');
    checkPassword(args.password);
    user.password_hash = hashPassword(user.salt, args.password);
    delete user.reset;
    return {outcome: 'applied'};
  }
  if (name === 'account.change_password') {
    const user = currentUser(data);
    if (!user) fail('not_signed_in', 'You are not signed in.');
    if (hashPassword(user.salt, args.current_password) !== user.password_hash) fail('wrong_password', 'Incorrect password. Try again.');
    checkPassword(args.password);
    user.password_hash = hashPassword(user.salt, args.password);
    return {outcome: 'applied'};
  }
  fail('unknown_tool', 'Unknown Brightwire operation.');
}

module.exports = {ROOT_KEYS, hashPassword, workspace, rootOwner, serial, currentUser, ownerAccess, gate, activate, inHome, homeById, activeId, locations, attach, emptyHome, handle, validEmail, fold};
