// Who is logged in, as page state. The App says it in household.get (session.signed_in); an App without sessions is
// always logged in. No password is ever sent to a tool: the pages keep it in the field, check its form and forget it.
import {h, icon, link} from './dom.js';
import {writeForm} from './bridge.js';
import {errorText, BRAND} from './meta.js';
import {toast} from './dialog.js';
import {navigate, render} from './router.js';

export const signedIn = household => !household || !household.session || household.session.signed_in !== false;
// The page to come back to after logging in; only a path of this site is kept.
export const here = () => location.pathname + location.search;
export const loginHref = (next = here()) => '/login' + (next && next !== '/' ? '?next=' + encodeURIComponent(next) : '');
export const safeNext = v => (typeof v === 'string' && /^\/(?![/\\])/.test(v) && !/^\/(login|signup|password)/.test(v) ? v : '/');

export async function logOut() {
  try {
    await writeForm().submit('session.sign_out', {});
    toast('You are logged out.');
    await navigate('/');
  } catch (e) {
    toast(errorText(e));
    await render({keepScroll: true});
  }
}

// What a logged-out visitor sees on a page of the account.
export function loginWall(title, line) {
  return {title, frame: 'site', route: 'login-wall', nav: null, node: h('div', {class: 'page-plain'}, icon('user', 'icon big-icon'),
    h('h1', {class: 'page-title'}, title), h('p', {class: 'page-desc'}, line || 'Log in to ' + BRAND + ' to see this page.'),
    h('div', {class: 'btn-row'}, link(loginHref(), {class: 'btn btn-primary'}, 'Log in'), link('/signup?next=' + encodeURIComponent(here()), {class: 'btn btn-outline'}, 'Sign up')))};
}
