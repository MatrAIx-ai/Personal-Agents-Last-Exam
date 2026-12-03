// Quorumble's shell, modelled on the structure of the reference web portal: a full-width top bar (mark and wordmark,
// search, Schedule, the account menu), a left navigation of the top-level pages, and a main frame that each route fills
// with breadcrumbs, a title, tabs and a toolbar. Dimensions are CSS variables in /style.css. Tool calls stay in /app.js:
// the search box gets its results through the search() function it is given.
import {el, initials, zoneName} from '/src/kit.js';
import {icon, mark} from '/src/icons.js';

export const NAV = [['meetings', 'Meetings', 'meetings'], ['recordings', 'Recordings', 'recordings'], ['summary', 'Summaries', 'summaries'], ['settings', 'Settings', 'settings']];
// The navigation item a route belongs to: detail pages sit under their list page.
const SECTION = {meetings:'meetings', meeting:'meetings', schedule:'meetings', history:'meetings', recordings:'recordings', recording:'recordings', summary:'summary', settings:'settings'};

export function buildShell({account, search}) {
  // ---- search: meetings and recordings, as the controller's search() finds them. A combobox: the arrow keys move the highlight
  // through the results, Enter opens the highlighted one (the first by default, once the results are in), Escape closes the list and
  // leaves the box focused. ----
  const input = el('input', {type:'search', class:'qb-search-input', placeholder:'Search meetings and recordings', 'aria-label':'Search meetings and recordings',
    autocomplete:'off', spellcheck:'false', 'data-field':'global-search', role:'combobox', 'aria-autocomplete':'list', 'aria-controls':'qb-search-results', 'aria-expanded':'false'});
  const results = el('div', {class:'qb-search-results', id:'qb-search-results', role:'listbox', 'aria-label':'Search results', hidden:true});
  const box = el('div', {class:'qb-search', role:'search'}, icon('search', {size:18, cls:'qb-search-icon'}), input, results);
  let timer = null, ticket = 0, pending = null, active = -1, quiet = false;
  const options = () => [...results.querySelectorAll('[role=option]')];
  const highlight = i => {
    const o = options(); active = o.length && i >= 0 ? Math.min(i, o.length - 1) : -1;
    o.forEach((x, k) => x.setAttribute('aria-selected', String(k === active)));
    if (active >= 0) {input.setAttribute('aria-activedescendant', o[active].id); o[active].scrollIntoView({block:'nearest'});} else input.removeAttribute('aria-activedescendant');
  };
  const close = () => {results.hidden = true; input.setAttribute('aria-expanded', 'false'); highlight(-1);};
  const chosen = () => {ticket++; input.value = ''; close();};
  const openResults = () => {results.hidden = false; input.setAttribute('aria-expanded', 'true');};
  let n = 0;
  const option = (cls, href, kind, ...kids) => el('a', {class:cls, role:'option', id:'qb-sr-' + (n++), href, 'data-result':kind, 'aria-selected':'false', onclick:chosen}, ...kids);
  const section = (title, items) => items.length ? [el('p', {class:'qb-search-group'}, title), ...items.map(x => option('qb-search-item', x.href, x.kind,
    el('span', {class:'qb-search-ic'}, icon(x.icon, {size:18})), el('span', {class:'qb-search-text'}, el('span', {class:'qb-search-title'}, x.title), el('span', {class:'qb-search-meta'}, x.meta))))] : [];
  function run(q) {
    const t = ++ticket;
    results.replaceChildren(el('p', {class:'qb-search-note'}, 'Searching…')); openResults(); highlight(-1);
    pending = (async () => {
      let found;
      try {found = await search(q);} catch {found = null;}
      if (t !== ticket) return;
      if (!found) {results.replaceChildren(el('p', {class:'qb-search-note'}, 'Search is not available right now. Try again in a moment.')); return;}
      const items = [...section('Meetings', found.meetings), ...section('Recordings', found.recordings)];
      results.replaceChildren(...(items.length ? items : [el('p', {class:'qb-search-note'}, 'No meetings or recordings match “' + q + '”.')]),
        found.meetings.length ? option('qb-search-all', found.allMeetings, 'all', 'Show all upcoming meetings matching “' + q + '”', icon('chevronRight', {size:16})) : null,
        found.recordings.length ? option('qb-search-all', found.allRecordings, 'all-recordings', 'Show all recordings matching “' + q + '”', icon('chevronRight', {size:16})) : null);
      highlight(items.length ? 0 : -1);
    })();
    return pending;
  }
  input.addEventListener('input', () => {
    clearTimeout(timer); timer = null; const q = input.value.trim();
    if (q.length < 2) {ticket++; pending = null; close(); return;}
    timer = setTimeout(() => {timer = null; run(q);}, 200);
  });
  input.addEventListener('keydown', async e => {
    if (e.key === 'Escape') {if (!results.hidden) {e.preventDefault(); close();} return;}
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (results.hidden) {if (input.value.trim().length >= 2 && options().length) {e.preventDefault(); openResults(); highlight(0);} return;}
      e.preventDefault(); const o = options(); if (o.length) highlight(active < 0 ? 0 : (active + (e.key === 'ArrowDown' ? 1 : o.length - 1)) % o.length); return;
    }
    if (e.key !== 'Enter') return;
    const q = input.value.trim(); if (q.length < 2) return;
    e.preventDefault();
    // Enter before the results are in waits for them, then opens the first one.
    if (timer) {clearTimeout(timer); timer = null; run(q);}
    else if (!pending) run(q);
    if (pending) await pending;
    if (input.value.trim() !== q) return;
    const pick = active >= 0 ? options()[active] : null;
    if (pick) pick.click(); else openResults();
  });
  results.addEventListener('mousemove', e => {const a = e.target.closest('[role=option]'); if (a) highlight(options().indexOf(a));});
  results.addEventListener('keydown', e => {
    const links = options(), i = links.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && i < links.length - 1) {e.preventDefault(); links[i + 1].focus();}
    if (e.key === 'ArrowUp') {e.preventDefault(); if (i > 0) links[i - 1].focus(); else {quiet = true; input.focus();}}
    if (e.key === 'Escape') {e.preventDefault(); close(); quiet = true; input.focus();}
  });
  // Focusing the box again (a click or Tab) reopens its last results; focus the page moves there itself does not.
  input.addEventListener('focus', () => {if (quiet) {quiet = false; return;} if (input.value.trim().length >= 2 && options().length) openResults();});

  // ---- account menu: her initials, then Settings; refilled whenever the controller reads the account again ----
  const menuHead = el('div', {class:'qb-menu-head'});
  const menu = el('div', {class:'qb-menu', role:'menu', 'aria-label':'Account', hidden:true}, menuHead,
    el('a', {role:'menuitem', class:'qb-menu-item', href:'#page=settings', 'data-action':'menu-settings'}, icon('settings', {size:18}), 'Settings'));
  const avatar = el('button', {type:'button', class:'qb-avatar', 'aria-haspopup':'menu', 'aria-expanded':'false', 'data-action':'account-menu'});
  const fill = a => {
    const user = a.user;
    menuHead.replaceChildren(el('span', {class:'qb-avatar qb-avatar-lg', 'aria-hidden':'true'}, initials(user.name)),
      el('div', {class:'qb-menu-who'}, el('strong', {}, user.name), el('span', {}, user.email), el('span', {}, a.org.name + ' · ' + zoneName(user.time_zone))));
    avatar.textContent = initials(user.name); avatar.title = user.name; avatar.setAttribute('aria-label', 'Account menu for ' + user.name);
  };
  fill(account);
  const toggleMenu = open => {menu.hidden = !open; avatar.setAttribute('aria-expanded', String(open)); if (open) menu.querySelector('a').focus();};
  avatar.addEventListener('click', () => toggleMenu(menu.hidden));
  menu.addEventListener('click', e => {if (e.target.closest('a')) toggleMenu(false);});
  menu.addEventListener('keydown', e => {if (e.key === 'Escape') {toggleMenu(false); avatar.focus();}});
  document.addEventListener('click', e => {
    if (!box.contains(e.target)) close();
    if (!menu.hidden && !menu.contains(e.target) && !avatar.contains(e.target)) toggleMenu(false);
  });

  const top = el('header', {class:'qb-top', role:'banner'},
    el('a', {class:'qb-brand', href:'#page=meetings', 'aria-label':'Quorumble home: Meetings', 'data-action':'home'}, mark(30), el('span', {class:'qb-wordmark'}, 'Quorumble')),
    box,
    el('div', {class:'qb-top-end'},
      el('a', {class:'qb-btn qb-top-schedule', href:'#page=schedule', 'data-action':'top-schedule'}, icon('plus', {size:18}), 'Schedule'),
      el('div', {class:'qb-account'}, avatar, menu)));

  // ---- left navigation: top-level pages only; detail pages open from their lists ----
  const links = NAV.map(([id, label, ic]) => el('a', {class:'qb-nav-link', href:'#page=' + id, 'data-nav':id}, icon(ic, {size:20}), el('span', {}, label)));
  const nav = el('nav', {class:'qb-nav', 'aria-label':'Quorumble'}, el('ul', {class:'qb-nav-list'}, links.map(a => el('li', {}, a))));

  const frame = el('div', {class:'qb-frame', 'data-state':'loading'});
  const main = el('main', {class:'qb-content', id:'qb-main'}, frame);
  const toasts = el('div', {class:'qb-toasts', role:'status', 'aria-live':'polite'});
  const root = el('div', {class:'qb-app-shell'}, top, el('div', {class:'qb-body'}, nav, main), toasts);
  return {
    root, frame, main, search:input,
    setCurrent(page) {
      const current = SECTION[page] || 'meetings';
      for (const a of links) {if (a.dataset.nav === current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');}
    },
    clearSearch() {input.value = ''; ticket++; close();},
    closePopups() {close(); if (!menu.hidden) toggleMenu(false);},
    setAccount: fill,
    toast(text, {tone = 'ok', code = null} = {}) {
      const t = el('div', {class:'qb-toast ' + tone, 'data-toast':tone, 'data-code':code}, icon(tone === 'error' ? 'alert' : 'check', {size:18}), el('span', {}, text),
        el('button', {type:'button', class:'qb-toast-close', 'aria-label':'Dismiss', onclick:() => t.remove()}, icon('close', {size:16})));
      toasts.replaceChildren(t);
      setTimeout(() => t.remove(), 6000);
      return t;
    }
  };
}

// ---- the main frame's parts ----
export function crumbs(items) {
  const out = [];
  items.forEach(([label, href, attrs = {}], i) => {
    if (i) out.push(icon('chevronRight', {size:14, cls:'qb-crumb-sep'}));
    out.push(href ? el('a', {href, ...attrs}, label) : el('span', {'aria-current':'page', ...attrs}, label));
  });
  return el('nav', {class:'qb-crumbs', 'aria-label':'Breadcrumb'}, out);
}
export const pageHead = (title, ...extra) => el('div', {class:'qb-pagehead'}, el('h1', {class:'qb-title'}, title), ...extra);
export function tabs(label, items, current) {
  return el('div', {class:'qb-tabs', role:'tablist', 'aria-label':label}, items.map(([id, text, href]) =>
    el('a', {role:'tab', class:'qb-tab', href, 'aria-selected':String(id === current), 'data-tab-button':id}, text)));
}
export const toolbar = (start, end) => el('div', {class:'qb-toolbar'}, el('div', {class:'qb-toolbar-start'}, start), el('div', {class:'qb-toolbar-end'}, end));

// A modal dialog in the page (no window.confirm): a title, the body and its buttons. Escape or Cancel closes it.
export function modal({title, body, actions, name}) {
  const d = el('dialog', {class:'qb-dialog', 'aria-label':title, 'data-dialog':name},
    el('div', {class:'qb-dialog-head'}, el('h2', {}, title),
      el('button', {type:'button', class:'qb-icon-btn', 'aria-label':'Close', 'data-action':'close-dialog', onclick:() => d.close()}, icon('close', {size:18}))),
    el('div', {class:'qb-dialog-body'}, body),
    el('div', {class:'qb-dialog-actions'}, actions));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}
