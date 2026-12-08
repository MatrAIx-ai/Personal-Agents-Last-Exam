// Routes are real paths. The Host serves index.html for any path without a file
// extension, so reload, back/forward and a pasted link all come back here, and
// everything a page needs to show the same answer again lives in the path and the
// query (?date=..., ?network=..., ?member=...).

// id: the route_id in contribution/gui.json; module: the file in gui/pages/; view: the
// function that module exports for the route; nav: the main navigation item to mark;
// title: the heading shown while the page loads.
export const ROUTES = [
  { id: 'patients', path: '/patients', module: 'patients', view: 'render', nav: 'patients', title: 'Patient search' },
  { id: 'eligibility', path: '/patients/:id/eligibility', module: 'eligibility', view: 'render', nav: 'patients', title: 'Eligibility' },
  { id: 'benefits', path: '/patients/:id/benefits', module: 'benefits', view: 'render', nav: 'patients', title: 'Benefits summary' },
  { id: 'limitations', path: '/patients/:id/limitations', module: 'limitations', view: 'render', nav: 'patients', title: 'Limitations and exclusions' },
  { id: 'lookup', path: '/patients/:id/lookup', module: 'lookup', view: 'render', nav: 'patients', title: 'Procedure lookup' },
  { id: 'totals', path: '/patients/:id/totals', module: 'totals', view: 'render', nav: 'patients', title: 'Totals' },
  { id: 'history', path: '/patients/:id/history', module: 'history', view: 'render', nav: 'patients', title: 'Service history' },
  { id: 'estimates', path: '/estimates', module: 'estimates', view: 'list', nav: 'estimates', title: 'Estimates' },
  { id: 'estimate-new', path: '/estimates/new', module: 'estimates', view: 'create', nav: 'estimates', title: 'New estimate request' },
  { id: 'estimate', path: '/estimates/:id', module: 'estimates', view: 'detail', nav: 'estimates', title: 'Estimate' },
  { id: 'claims', path: '/claims', module: 'claims', view: 'list', nav: 'claims', title: 'Claims' },
  { id: 'claim-new', path: '/claims/new', module: 'claims', view: 'create', nav: 'claims', title: 'New claim' },
  { id: 'claim', path: '/claims/:id', module: 'claims', view: 'detail', nav: 'claims', title: 'Claim' },
  { id: 'messages', path: '/messages', module: 'messages', view: 'list', nav: 'messages', title: 'Provider Services messages' },
  { id: 'message-new', path: '/messages/new', module: 'messages', view: 'create', nav: 'messages', title: 'New message' },
  { id: 'message', path: '/messages/:id', module: 'messages', view: 'detail', nav: 'messages', title: 'Message' },
  { id: 'documents', path: '/documents', module: 'documents', view: 'list', nav: 'documents', title: 'Documents and notices' },
  { id: 'document', path: '/documents/:id', module: 'documents', view: 'detail', nav: 'documents', title: 'Document' },
  { id: 'practice', path: '/practice', module: 'practice', view: 'render', nav: 'practice', title: 'Practice account' },
];

// Addresses that only forward to a page. The query string is kept.
export const REDIRECTS = [
  { path: '/', to: () => '/patients' },
  { path: '/patients/:id', to: ({ id }) => `/patients/${encodeURIComponent(id)}/eligibility` },
];

function compile(pattern) {
  const names = [];
  const source = pattern.split('/').map((segment) => {
    if (segment.startsWith(':')) {
      names.push(segment.slice(1));
      return '([^/]+)';
    }
    return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('/');
  return { expression: new RegExp(`^${source}$`), names };
}

// A fixed segment beats a parameter: /claims/new is never claim "new".
const compiledRoutes = ROUTES.map((route, order) => ({ route, order, ...compile(route.path) }))
  .sort((a, b) => a.names.length - b.names.length || a.order - b.order);
const compiledRedirects = REDIRECTS.map((redirect) => ({ redirect, ...compile(redirect.path) }));

export function normalize(pathname) {
  const path = pathname || '/';
  return path.length > 1 ? path.replace(/\/+$/, '') || '/' : path;
}

function parameters(found, names) {
  return Object.fromEntries(names.map((name, index) => [name, decodeURIComponent(found[index + 1])]));
}

// {route, params}, {redirect: '/path'} or null for an unknown address.
export function match(pathname) {
  const path = normalize(pathname);
  try {
    for (const item of compiledRedirects) {
      const found = item.expression.exec(path);
      if (found) return { redirect: item.redirect.to(parameters(found, item.names)) };
    }
    for (const item of compiledRoutes) {
      const found = item.expression.exec(path);
      if (found) return { route: item.route, params: parameters(found, item.names) };
    }
  } catch {
    return null; // A malformed %-escape is an unknown address.
  }
  return null;
}

// Query from {key: value}; null, undefined and '' are left out, arrays repeat the key.
export function queryString(query) {
  if (!query) return '';
  const params = new URLSearchParams();
  const entries = query instanceof URLSearchParams ? Array.from(query.entries()) : Object.entries(query);
  for (const [key, value] of entries) {
    for (const item of [value].flat()) if (item !== null && item !== undefined && item !== '') params.append(key, String(item));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

// href('claim', {id: 'CL-205'}) -> '/claims/CL-205'; href('benefits', {id}, {date}).
export function href(id, params = {}, query) {
  const route = ROUTES.find((item) => item.id === id);
  if (!route) throw new Error(`Unknown route: ${id}`);
  const path = route.path.replace(/:([A-Za-z_]+)/g, (_, name) => {
    const value = params[name];
    if (value === null || value === undefined || value === '') throw new Error(`Route ${id} needs ${name}`);
    return encodeURIComponent(String(value));
  });
  return path + queryString(query);
}

// render(location, options) draws the page for a location:
//   location = {route, params, pathname, search, query} or {pathname, search, query} when unknown
//   options  = {initial, push, pop, flash, keepFocus}
// navigate(to, {replace, flash, keepFocus, render}) and setQuery(changes, options) change the
// address; render: false only rewrites the address (e.g. to remember an opened panel).
export function createRouter({ render }) {
  let shown = null;

  function current() {
    return { pathname: normalize(window.location.pathname), search: window.location.search };
  }

  function draw(options = {}) {
    const here = current();
    if (window.location.pathname !== here.pathname) history.replaceState(history.state, '', here.pathname + here.search);
    const found = match(here.pathname);
    if (found && found.redirect) {
      history.replaceState(history.state, '', found.redirect + here.search);
      return draw(options);
    }
    shown = here.pathname + here.search;
    // A receipt shown after a write is shown once; reload or back does not repeat it.
    const state = history.state;
    const flash = options.flash || (state && state.flash) || null;
    if (state && state.flash) history.replaceState({ ...state, flash: null }, '');
    return render({ ...(found || {}), ...here, query: new URLSearchParams(here.search) }, { ...options, flash });
  }

  function navigate(to, { replace = false, flash = null, keepFocus = false, render: redraw = true } = {}) {
    const url = new URL(to, window.location.href);
    if (url.origin !== window.location.origin) {
      window.location.assign(url.href);
      return Promise.resolve();
    }
    const target = normalize(url.pathname) + url.search;
    const same = target === shown;
    // The flash rides in history.state, which holds no DOM nodes: keep its text parts.
    const state = flash ? { flash: { kind: flash.kind, title: flash.title, text: flash.text, code: flash.code } } : null;
    if (replace || same) history.replaceState(state, '', target);
    else history.pushState(state, '', target);
    if (!redraw) {
      shown = target;
      return Promise.resolve();
    }
    return draw({ push: !replace && !same, keepFocus });
  }

  function setQuery(changes, options = {}) {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      params.delete(key);
      for (const item of [value].flat()) if (item !== null && item !== undefined && item !== '') params.append(key, String(item));
    }
    const search = params.toString();
    return navigate(normalize(window.location.pathname) + (search ? `?${search}` : ''), options);
  }

  function onClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!anchor || (anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return;
    if (anchor.getAttribute('href').startsWith('#')) return; // In-page links, such as "Skip to main content".
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin || /\.[A-Za-z0-9]+$/.test(url.pathname)) return;
    event.preventDefault();
    navigate(url.pathname + url.search);
  }

  function start() {
    window.addEventListener('popstate', () => {
      const here = current();
      if (here.pathname + here.search === shown) return; // Only the #fragment changed.
      draw({ pop: true });
    });
    document.addEventListener('click', onClick);
    return draw({ initial: true });
  }

  return { start, navigate, setQuery, refresh: (options) => draw(options), location: current };
}
