// Logging in and out, as page state only: it practises the steps and protects nothing. The Host's access link and Core decide
// who may read and write. This browser keeps whether the account is logged out and an e-mail address that was changed; a
// password is checked for its length in its field and then forgotten: it is never sent and never stored.
import {read} from './bridge.js';

const KEY = 'morselog.session';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const keep = change => { try { localStorage.setItem(KEY, JSON.stringify({...load(), ...change})); } catch { memory = {...memory, ...change}; } };
let memory = {};      // a browser without storage forgets with the page

export const loggedOut = () => !!({...load(), ...memory}).out;
export const setLoggedOut = out => keep({out});
export const setEmail = email => keep({email});
// The account's address: the one chosen here, or one made from its name at example.com, which belongs to nobody.
export async function accountEmail() {
  const {email} = {...load(), ...memory};
  if (email) return email;
  const {display_name} = await read('account.get', {});
  return (display_name.normalize('NFKD').replace(/[^A-Za-z0-9 ]/g, '').trim().toLowerCase().replace(/\s+/g, '.') || 'me') + '@example.com';
}
export const LEAST = 8;      // characters of a password
export const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
// Where to go after logging in: a page of this App only.
export const safeNext = v => (typeof v === 'string' && /^\/(?![/\\])/.test(v) && !/^\/(login|signup|password)/.test(v) ? v : '/dashboard');
export const loginHref = () => { const at = location.pathname + location.search; return '/login' + (at === '/' || /^\/(login|signup|password)/.test(at) ? '' : '?next=' + encodeURIComponent(at)); };
// Another tab logged out or in: the pages of this one follow.
export const onSession = run => addEventListener('storage', ev => { if (ev.key === KEY) run(); });
