'use strict';
// The account: contact details, home, notification preferences, and a simulated sign-in.
//
// Signing in or out is page state, not security. No tool looks at it, it grants and hides nothing, and Core alone decides
// who may call what. No password is ever taken, checked or stored: the pages keep what is typed in them to themselves.
// A run has one account; signing up works only while its person has none (account.registered false).
const catalog = require('./catalog.cjs');
const places = require('./places.cjs');
const notices = require('./notices.cjs');
const {fail, nextId, nowIso, nowMs, today, localIso, isDate, ageOn, log} = require('./common.cjs');
const {ADULT} = require('./eligibility.cjs');

const RESET_MINUTES = 60;
const holder = data => data.household.patients.find(p => p.relationship === 'self') || null;
const session = data => {
  const s = data.session || {signed_in: data.account.registered, since: null};
  return {signed_in: s.signed_in, email: s.signed_in ? data.account.email : null, since: s.since ?? null};
};
const sameEmail = (a, b) => a !== null && b !== null && a.trim().toLowerCase() === b.trim().toLowerCase();
function requireEmail(value) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) fail('invalid_arguments', 'The email address is not complete.');
  return value.trim();
}
function birthDate(value, onDate) {
  if (!isDate(value) || value > onDate || Number(onDate.slice(0, 4)) - Number(value.slice(0, 4)) > 120) fail('invalid_arguments', 'The date of birth is not a possible one.');
  return value;
}
// An account is an adult's: whoever is younger is on a parent's or guardian's.
function adult(born, onDate) {
  if (ageOn(born, onDate) < ADULT) fail('under_age', 'An account holder is 18 or older. A parent or guardian signs up, and adds the child under Family.');
}
const accountView = data => ({account_id: data.account_id, registered: data.account.registered, email: data.account.email, phone: data.account.phone,
  address: data.account.address ? {...data.account.address} : null, preferred_language: data.account.preferred_language, created_at: data.account.created_at,
  password_updated_at: data.account.password_updated_at});
function homeView(data) {
  const ix = catalog.index(data);
  return {metro: catalog.metroRef(ix.home), zip: data.home_zip, city: ix.pkg.zcta.get(data.home_zip)?.city ?? null};
}
const holderView = data => { const h = holder(data); return h ? {patient_id: h.id, first_name: h.first_name, last_name: h.last_name, birth_date: h.birth_date, sex: h.sex} : null; };
const openReset = (ctx, data) => (data.password_resets || []).filter(r => !r.used_at && Date.parse(r.expires_at) > nowMs(ctx)).pop() || null;
const resetView = r => ({reset_id: r.id, requested_at: r.requested_at, expires_at: r.expires_at});

function get(ctx, data) {
  const reset = openReset(ctx, data);
  return {account: accountView(data), holder: holderView(data), home: homeView(data), session: session(data), preferences: notices.preferences(data),
    password_reset: reset ? resetView(reset) : null};
}

function setHome(data, zip) {
  data.home_metro = places.zipRow(catalog.index(data), zip).metro.id;
  data.home_zip = zip;
  catalog.invalidate(data);
}
const registered = data => { if (!data.account.registered) fail('not_registered', 'This person has no Visitwise account yet; sign up first.'); };
function update(ctx, data, args) {
  registered(data);
  const fields = ['email', 'phone', 'address', 'home_zip', 'preferred_language'].filter(k => args[k] !== undefined);
  if (!fields.length) fail('invalid_arguments', 'Give at least one account field to change.');
  if (args.home_zip !== undefined) setHome(data, args.home_zip);
  if (args.email !== undefined) data.account.email = requireEmail(args.email);
  for (const k of ['phone', 'address', 'preferred_language']) if (args[k] !== undefined) data.account[k] = args[k];
  log(ctx, 'visitwise.account.updated', {fields: fields.length});
  return {account: accountView(data), home: homeView(data)};
}
function preferencesUpdate(ctx, data, args) {
  registered(data);
  const fields = Object.keys(notices.DEFAULT_PREFERENCES).filter(k => args[k] !== undefined);
  if (!fields.length) fail('invalid_arguments', 'Give at least one preference to change.');
  data.preferences = {...notices.preferences(data), ...Object.fromEntries(fields.map(k => [k, args[k]]))};
  log(ctx, 'visitwise.preferences.updated', {fields: fields.length});
  return {preferences: notices.preferences(data)};
}

// ---- simulated sign-in ---------------------------------------------------------------------------------------
function setSession(ctx, data, signedIn) {
  data.session = {signed_in: signedIn, since: nowIso(ctx, catalog.index(data).tz)};
  return session(data);
}
function known(data, email) {
  if (!data.account.registered || !sameEmail(email, data.account.email)) fail('unknown_email', 'No Visitwise account uses this email address.');
}
function signUp(ctx, data, args) {
  // Neither answer shows an address: whoever asks may be a stranger.
  if (data.account.registered && sameEmail(args.email, data.account.email)) fail('account_exists', 'This email address already has a Visitwise account. Log in instead.');
  if (data.account.registered) fail('one_account', 'This household already has a Visitwise account, and a household has one. Log in to it instead.');
  const email = requireEmail(args.email), ix = catalog.index(data), born = birthDate(args.birth_date, today(ctx, ix.tz));
  adult(born, today(ctx, ix.tz));
  setHome(data, args.home_zip);
  const at = nowIso(ctx, catalog.index(data).tz);
  Object.assign(data.account, {registered: true, email, phone: args.phone ?? null, created_at: at, password_updated_at: at});
  data.household.patients.push({id: nextId(data, 'patient'), person_id: data.household.account_holder_person_id, first_name: args.first_name.trim(), last_name: args.last_name.trim(),
    birth_date: born, sex: args.sex, relationship: 'self', guardian_person_id: null, coverages: []});
  catalog.invalidate(data);
  const s = setSession(ctx, data, true);
  log(ctx, 'visitwise.session.signed_up', {account_id: data.account_id});
  return {account: accountView(data), holder: holderView(data), home: homeView(data), session: s};
}
function signIn(ctx, data, args) {
  known(data, args.email);
  const s = setSession(ctx, data, true);
  log(ctx, 'visitwise.session.signed_in', {account_id: data.account_id});
  return {session: s};
}
function signOut(ctx, data) {
  const s = setSession(ctx, data, false);
  log(ctx, 'visitwise.session.signed_out', {account_id: data.account_id});
  return {session: s};
}
function requestReset(ctx, data, args) {
  known(data, args.email);
  const ix = catalog.index(data), now = nowMs(ctx);
  data.password_resets = data.password_resets || [];
  const reset = {id: nextId(data, 'reset'), requested_at: localIso(now, ix.tz), expires_at: localIso(now + RESET_MINUTES * 60000, ix.tz), used_at: null};
  data.password_resets.push(reset);
  const notice = notices.passwordReset(ix, ctx, data);
  catalog.invalidate(data);
  log(ctx, 'visitwise.session.reset_requested', {reset_id: reset.id, notice_id: notice.id});
  return {reset: resetView(reset), notice_ids: [notice.id]};
}
function resetPassword(ctx, data, args) {
  const reset = (data.password_resets || []).find(r => r.id === args.reset_id);
  if (!reset) fail('not_found', 'No password reset has the id ' + args.reset_id + '.');
  if (reset.used_at || Date.parse(reset.expires_at) <= nowMs(ctx)) fail('reset_expired', 'This password reset was used or has expired. Ask for a new one.');
  const at = nowIso(ctx, catalog.index(data).tz);
  reset.used_at = at;
  data.account.password_updated_at = at;
  const s = setSession(ctx, data, true);
  log(ctx, 'visitwise.session.password_reset', {reset_id: reset.id});
  return {session: s, password_updated_at: at};
}

module.exports = {get, update, preferencesUpdate, signUp, signIn, signOut, requestReset, resetPassword, holder, session, birthDate, adult, RESET_MINUTES};
