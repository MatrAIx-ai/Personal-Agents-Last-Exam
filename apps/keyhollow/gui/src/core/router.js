/*
 * Hash routes, as the web vault uses them: "#/vault/<organization>?itemId=<id>&action=view".
 *
 *   addRoutes(list)       each route is {path, page}; path segments starting with ":"
 *                         are parameters. Earlier routes win, so list specific ones first.
 *   match(location)       {route, params} for a parsed location, or null.
 *   current()             the parsed location: {path, query, params, hash}.
 *   go(path, options)     navigates; options.query sets the query, options.replace
 *                         replaces the history entry instead of adding one.
 *   setQuery(patch, opts) changes some query values on the current path; null or ""
 *                         removes a value.
 *   href(path, query)     the "#..." string for a link.
 *   start(handler, {onLeave})  handler(location) runs now and on every change. onLeave()
 *                         runs when go() moves to another path, and before any change that
 *                         go() did not make: Back, Forward, a link or the address bar.
 */
const routes = [];
let handler = null, leave = null, expected = null;

export function addRoutes(list) {
  for (const route of list) {
    const keys = [];
    const source = route.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:([a-zA-Z]+)/g, (_, key) => { keys.push(key); return '([^/]+)'; });
    routes.push({...route, keys, regex:new RegExp('^' + source + '$')});
  }
}

export function parse(hash = location.hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const cut = raw.indexOf('?');
  const path = (cut < 0 ? raw : raw.slice(0, cut)) || '/';
  const query = Object.fromEntries(new URLSearchParams(cut < 0 ? '' : raw.slice(cut + 1)));
  return {path:path.length > 1 ? path.replace(/\/$/, '') : path, query, hash:'#' + raw};
}

export function match(location) {
  for (const route of routes) {
    const m = route.regex.exec(location.path);
    if (m) return {route, params:Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]))};
  }
  return null;
}

export const current = () => { const location = parse(); return {...location, params:match(location)?.params || {}}; };

export function href(path, query = {}) {
  const entries = Object.entries(query).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false);
  const search = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
  return '#' + path + (search ? '?' + search : '');
}

export function go(path, {query = {}, replace = false} = {}) {
  const target = href(path, query);
  if (target === location.hash) return;
  // What is open over the page closes now, so a dialog the caller opens next belongs to the new page.
  if (parse(target).path !== parse().path) leave?.();
  if (replace) {
    // replaceState fires no hashchange, so the handler is called here.
    history.replaceState(null, '', location.pathname + target);
    handler?.(parse());
  } else {
    // The browser keeps the address in its own encoding, which is what the hashchange listener compares.
    expected = new URL(target, location.href).hash;
    location.hash = target;
  }
}

export function setQuery(patch, {replace = true} = {}) {
  const now = parse();
  go(now.path, {query:{...now.query, ...patch}, replace});
}

export function start(fn, {onLeave} = {}) {
  handler = fn;
  leave = onLeave;
  window.addEventListener('hashchange', () => {
    // Back and Forward leave the view even when only the query changes.
    if (expected === null || location.hash !== expected) leave?.();
    expected = null;
    handler(parse());
  });
  handler(parse());
}
