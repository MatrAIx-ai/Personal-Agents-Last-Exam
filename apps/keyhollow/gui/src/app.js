/*
 * Keyhollow web vault controller, served by the Web Host at /app.js.
 *
 * Every route reads keyhollow.session.get first. Signed-in pages open only when the
 * session is unlocked; otherwise the page goes to the lock page, the two-step page or
 * the log in page, and returns to where it was after unlocking. Every page reads the
 * tools when it opens and every action is one tool call, so the page and an MCP
 * client always see the same state. Nothing is kept in browser storage.
 *
 * File layout (all under gui/):
 *   index.html, style.css, icon.svg   the document, the styles and the logo
 *   src/app.js                        this controller and the route gate
 *   src/shell.js                      side navigation, account menu, page header
 *   src/core/                         api (tool bridge), router, dom, icons, format
 *   src/components/                   controls, dialog, menu, toast, forms, table,
 *                                     filters, empty, upgrade, reprompt
 *   src/pages/                        auth (sign-in and lock), vault, item (dialog),
 *                                     later (the pages later stages build)
 *   public/site-icons/                the site icons and their manifest
 *
 * A route is {path, layout, page, title}. layout is "anon" for the signed-out pages,
 * "app" for Password Manager pages, "admin" for Admin Console pages (the URL's
 * :organizationId is read with keyhollow.organization.get) and "public" for pages
 * that ignore the session. page(ctx) draws the page and may return
 * {update(ctx)} to take query changes (filters, the open item) without redrawing.
 * ctx holds {location, params, query, session, data, shell, organization, root, refresh}.
 */
import {connect, read, onStale, onActivity} from '/src/core/api.js';
import {addRoutes, start, match, go, parse} from '/src/core/router.js';
import {h, clear} from '/src/core/dom.js';
import {setClock} from '/src/core/format.js';
import {loadShellData, renderShell} from '/src/shell.js';
import {errorToast} from '/src/components/toast.js';
import {closeOverlays} from '/src/components/dialog.js';
import {emptyState} from '/src/components/empty.js';
import {AUTH_ROUTES, returnAfterUnlock} from '/src/pages/auth.js';
import {VAULT_ROUTES} from '/src/pages/vault.js';
import {SEND_ROUTES} from '/src/pages/send.js';
import {TOOLS_ROUTES} from '/src/pages/tools.js';
import {REPORTS_ROUTES} from '/src/pages/reports.js';
import {ADMIN_ROUTES} from '/src/pages/admin.js';
import {SETTINGS_ROUTES} from '/src/pages/settings.js';
import {LATER_ROUTES} from '/src/pages/later.js';

const root = document.getElementById('app');
let rendering = 0, inflight = 0, ticket = 0, active = null;
const setBusy = () => root.setAttribute('aria-busy', String(rendering > 0 || inflight > 0));
onActivity(count => { inflight = count; setBusy(); });

addRoutes([...AUTH_ROUTES, ...VAULT_ROUTES, ...SEND_ROUTES, ...TOOLS_ROUTES, ...REPORTS_ROUTES, ...ADMIN_ROUTES, ...SETTINGS_ROUTES, ...LATER_ROUTES]);

function gate(layout, session, location) {
  if (layout === 'public') return null;
  if (layout === 'anon') {
    if (session.status === 'unlocked') return '/vault';
    if (session.status === 'locked' && location.path !== '/lock') return '/lock';
    if (session.status === 'logged_out' && location.path === '/lock') return '/login';
    if (location.path === '/2fa' && !session.two_step) return '/login';
    return null;
  }
  if (session.status === 'unlocked') return null;
  returnAfterUnlock(location.hash.slice(1));
  if (session.status === 'locked') return '/lock';
  return session.two_step ? '/2fa' : '/login';
}

async function handle(location) {
  const mine = ++ticket;
  rendering++; setBusy();
  try {
    if (location.path === '/') return go('/vault', {replace:true});
    const found = match(location);
    const {session, now} = await read('keyhollow.session.get');
    if (mine !== ticket) return;
    setClock(now);
    const layout = found?.route.layout || 'app';
    const redirect = gate(layout, session, location);
    if (redirect) return go(redirect, {replace:true});
    // refresh() draws the current page again from fresh reads, with a new shell.
    const ctx = {location, params:found?.params || {}, query:location.query, session, root,
      refresh:() => { active?.instance?.destroy?.(); active = null; return handle(parse()); }};
    // The same page with another query (a filter, the open item) updates in place.
    if (found && active && active.route === found.route && active.path === location.path && active.instance?.update) {
      ctx.data = active.ctx.data; ctx.shell = active.ctx.shell; ctx.organization = active.ctx.organization;
      active.ctx = ctx;
      await active.instance.update(ctx);
      return;
    }
    active?.instance?.destroy?.();
    active = null;
    if (layout === 'anon' || layout === 'public') {
      document.body.classList.remove('admin-console');
      const instance = await found.route.page(ctx);
      if (mine === ticket) active = {route:found.route, path:location.path, instance, ctx};
      return;
    }
    ctx.data = await loadShellData();
    if (layout === 'admin') {
      try { ctx.organization = (await read('keyhollow.organization.get', {organization_id:ctx.params.organizationId})).organization; }
      catch (error) { errorToast(error); return go('/vault', {replace:true}); }
    }
    if (mine !== ticket) return;
    ctx.shell = renderShell(root, {data:ctx.data, location, product:layout === 'admin' ? 'admin' : 'pm', organization:ctx.organization, refresh:ctx.refresh});
    if (!found) {
      ctx.shell.title('Page not found');
      ctx.shell.header({title:'Page not found'});
      ctx.shell.body.append(emptyState({illustration:'search', title:'This page does not exist',
        text:'Keyhollow has no page at this address. Use the side navigation to open a page.'}));
      return;
    }
    if (found.route.title) ctx.shell.title(found.route.title);
    const instance = await found.route.page(ctx);
    if (mine === ticket) active = {route:found.route, path:location.path, instance, ctx};
  } catch (error) {
    if (mine !== ticket) return;
    errorToast(error);
    if (!root.querySelector('.layout, .anon')) clear(root, h('div', {class:'boot', role:'alert'}, error.message));
  } finally {
    rendering--; setBusy();
  }
}

// A write that met a newer state re-reads the page, so the user sees what changed.
onStale(() => { if (active) active.ctx.refresh(); });

(async () => {
  try {
    await connect();
  } catch (error) {
    clear(root, h('div', {class:'boot', role:'alert'}, error.message));
    root.setAttribute('aria-busy', 'false');
    return;
  }
  // Leaving a page closes its dialogs and menus; a query change the page makes itself, such as
  // opening an item, keeps them.
  start(handle, {onLeave:closeOverlays});
})();
