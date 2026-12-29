// Posterloft's attendee pages: the shell, the router and what the four pages share.
// The page reads and writes through the Web Host's Agent MCP bridge only. What is on screen comes
// from the hub on every load; the address bar holds the view (edition, day, filters, clock), so
// reload, back, forward and a pasted link all return the same page.
import {connect, discover, call, write, can, ApiError} from './api.js';
import {el, openDialog} from './dom.js';
import {brandMark} from './thumb.js';
import {dateRange} from './time.js';
import * as program from './pages/program.js';
import * as paper from './pages/paper.js';
import * as agenda from './pages/agenda.js';
import * as author from './pages/author.js';

const PAGES = {'/program': program, '/paper': paper, '/agenda': agenda, '/author': author};
const KEPT = ['edition', 'tz'];   // carried from page to page; everything else belongs to one page

const root = document.querySelector('#app');
const status = el('p', {id: 'status', class: 'status', role: 'status', 'aria-live': 'polite'});
const banner = el('div', {id: 'banner', class: 'banner', hidden: true});
const main = el('main', {id: 'main', tabindex: '-1'});
const header = el('header', {class: 'site-header'});
// Under the top bar: which conference, and who is signed in.
const context = el('div', {class: 'edition-bar'});
const footer = el('footer', {class: 'site-footer'},
  el('p', {}, 'Posterloft is a conference hub with invented conferences, papers and people. Nothing here is a real program.'),
  el('p', {class: 'muted'}, 'Times follow the hub’s clock, not this computer’s.'));
// The status line and the banner stay at the top of the window, so an answer is seen wherever the page is scrolled to.
const feedback = el('div', {class: 'feedback'}, status, banner);
root.replaceChildren(el('a', {class: 'skip', href: '#main'}, 'Skip to content'), header, context, feedback, main, footer);

let ticket = 0;          // the newest navigation; older ones stop when they see a newer number
let busy = false;        // one write at a time
let shown = null;        // {version, url} of what is on screen

function say(text, error = false) {
  status.textContent = text;
  status.classList.toggle('is-error', error);
}
function showBanner(error, retry) {
  banner.replaceChildren(el('p', {role: 'alert', 'data-code': error.code || 'error'}, error.message),
    el('div', {class: 'banner-actions'},
      el('button', {type: 'button', class: 'button', onclick: () => { hideBanner(); (retry || reload)(); }}, error.code === 'stale_version' ? 'Reload this page' : 'Try again'),
      el('button', {type: 'button', class: 'button quiet', onclick: hideBanner}, 'Dismiss')));
  banner.hidden = false;
}
function hideBanner() { banner.hidden = true; banner.replaceChildren(); }

function hrefFor(path, params) {
  const out = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== null && value !== undefined && value !== '' && value !== false) out.set(key, String(value));
  const query = out.toString();
  return path + (query ? '?' + query : '');
}

function go(href, {replace = false} = {}) {
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  return route();
}
const reload = () => route({keep: true});

function defaultEdition(conferences) {
  const open = conferences.filter(c => Object.values(c.deadlines).some(d => !d.passed)).sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  return open[0] || [...conferences].sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0] || null;
}

function drawHeader(ctx) {
  const {account, conferences, edition, path} = ctx;
  const mine = account.editions.find(e => e.edition_id === edition?.id);
  const select = el('select', {id: 'edition', 'aria-label': 'Conference', onchange: () => go(hrefFor(path === '/paper' ? '/program' : path, {edition: select.value, tz: ctx.params.get('tz')}))},
    conferences.map(c => el('option', {value: c.id, selected: c.id === edition?.id}, c.name)));
  const search = el('input', {type: 'search', name: 'q', placeholder: 'Paper number, title or author', 'aria-label': 'Search the program', value: path === '/program' ? ctx.params.get('q') || '' : ''});
  const tab = (to, label, badge) => el('a', {href: ctx.href(to), class: 'tab', 'aria-current': path === to ? 'page' : null}, label,
    badge ? el('span', {class: 'badge', title: badge.title}, badge.count) : null);
  header.replaceChildren(el('nav', {class: 'section-nav', 'aria-label': 'Sections'},
    el('a', {class: 'brand', href: ctx.href('/program')}, brandMark(), el('span', {class: 'brand-name'}, 'Posterloft')),
    tab('/program', 'Schedule'),
    tab('/agenda', 'My agenda', mine?.unacknowledged_changes ? {count: mine.unacknowledged_changes, title: 'Program changes you have not acknowledged'} : null),
    tab('/author', 'Author tasks', mine?.pending_requests ? {count: mine.pending_requests, title: 'Slot-change requests waiting for the chairs'} : null),
    el('form', {class: 'search', role: 'search', onsubmit: event => { event.preventDefault(); go(hrefFor('/program', {edition: edition?.id, tz: ctx.params.get('tz'), q: search.value.trim()})); }},
      search, el('button', {type: 'submit', class: 'button'}, 'Search')),
    el('button', {type: 'button', class: 'button quiet refresh', onclick: () => reload()}, 'Refresh')));
  context.replaceChildren(
    el('label', {class: 'edition-pick'}, el('span', {class: 'label'}, 'Conference'), select),
    edition ? el('p', {class: 'edition-line'}, `${dateRange(edition.starts_on, edition.ends_on)} · ${edition.city}`) : null,
    el('p', {class: 'me'},
      el('span', {class: 'me-name'}, account.attendee.name),
      el('span', {class: 'me-detail'}, [account.attendee.affiliation, mine ? (mine.registration === 'in_person' ? 'registered in person' : mine.registration === 'virtual' ? 'registered virtually' : 'not registered') : null].filter(Boolean).join(' · '))));
}

async function route({keep = false, pass = 0, note = null} = {}) {
  const mine = ++ticket;
  const url = new URL(location.href), params = url.searchParams;
  let path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') { history.replaceState(null, '', hrefFor('/program', Object.fromEntries(params))); path = '/program'; }
  const scroll = keep ? window.scrollY : 0;
  root.setAttribute('aria-busy', 'true');
  say('Loading…');
  try {
    const ctx = {path, params, version: null, outdated: false};
    ctx.read = async (tool, args = {}) => {
      const out = await call(tool, args);
      if (ctx.version === null) ctx.version = out.version;
      else if (out.version.epoch !== ctx.version.epoch || out.version.revision !== ctx.version.revision) ctx.outdated = true;
      return out;
    };
    const [account, listed] = await Promise.all([ctx.read('account.get'), ctx.read('conferences.list')]);
    if (mine !== ticket) return;
    const conferences = listed.conferences;
    const edition = conferences.find(c => c.id === params.get('edition')) || defaultEdition(conferences);
    Object.assign(ctx, {
      account, conferences, edition,
      zone: {mode: params.get('tz') === 'utc' ? 'utc' : 'conference', tz: edition?.timezone || 'UTC'},
      can,
      // A link to another page keeps the edition and the clock; a link within the page changes what it names.
      href: (to, changes = {}) => hrefFor(to, {...Object.fromEntries(KEPT.map(k => [k, k === 'edition' ? edition?.id : params.get(k)])), ...changes}),
      here: (changes = {}) => hrefFor(path, {...Object.fromEntries(params), ...changes}),
      go, reload, say,
      // A one-click change: sent with the version this page was drawn from, then the page is read again.
      act: async (tool, args, done) => {
        if (busy) return;
        busy = true; root.setAttribute('aria-busy', 'true'); hideBanner();
        try {
          await write(tool, args, ctx.version);
          busy = false;
          await route({keep: true, note: done});
        } catch (e) {
          busy = false; root.removeAttribute('aria-busy');
          showBanner(e);
          // The banner carries the reason. After a lost answer the page cannot know whether the change was made.
          say(e.code === 'network' ? 'No answer from the hub.' : 'Nothing was changed.', true);
        }
      },
      // A form's change: sent with the version seen when the form was opened. Errors go back to the form.
      submit: (tool, args, version) => write(tool, args, version),
      after: done => route({keep: true, note: done}),
    });
    const page = PAGES[path];
    const view = el('div', {class: 'page', 'data-page': path.slice(1) || 'unknown'});
    let title = 'Page not found';
    if (!edition) {
      view.append(el('h1', {}, 'No conference in this account'), el('p', {}, 'This account has no conference edition yet. When the hub adds one it appears here.'));
      title = 'Posterloft';
    } else if (!page) {
      view.append(el('h1', {}, 'Page not found'), el('p', {}, 'There is no page at this address.'), el('p', {}, el('a', {href: ctx.href('/program')}, 'Go to the schedule')));
    } else {
      title = await page.render(ctx, view);
    }
    if (mine !== ticket) return;
    if (ctx.outdated && pass < 2) return route({keep, pass: pass + 1, note});
    drawHeader(ctx);
    main.replaceChildren(view);
    document.title = `${title} · Posterloft`;
    shown = {version: ctx.version, url: location.href};
    root.removeAttribute('aria-busy');
    say(note || 'Up to date.');
    if (keep) window.scrollTo(0, scroll);
    else { window.scrollTo(0, 0); main.focus({preventScroll: true}); }
  } catch (e) {
    if (mine !== ticket) return;
    root.removeAttribute('aria-busy');
    const noSession = e instanceof ApiError && e.code === 'no_session';
    main.replaceChildren(el('div', {class: 'page', 'data-page': 'error'},
      el('h1', {}, noSession ? 'Open Posterloft from its access link' : 'This page could not be loaded'),
      el('p', {role: 'alert', 'data-code': e.code || 'error'}, noSession ? 'This browser has no session with the Host. Use the access link the Host printed when it started.' : e.message),
      noSession ? null : el('p', {}, el('button', {type: 'button', class: 'button primary', onclick: () => reload()}, 'Try again'))));
    document.title = 'Posterloft';
    say(e.message, true);
    if (!(e instanceof ApiError)) throw e;
  }
}

// Internal links change the address without leaving the page.
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const a = event.target.closest?.('a[href]');
  if (!a || a.target || a.hasAttribute('download') || a.origin !== location.origin || a.getAttribute('href').startsWith('#')) return;
  event.preventDefault();
  hideBanner();
  go(a.pathname + a.search);
});
window.addEventListener('popstate', () => { hideBanner(); route(); });

// Coming back to the tab: if another client changed the hub, read the page again. A form that is
// open is left alone; it will report the conflict itself when it is sent.
async function check() {
  if (document.visibilityState !== 'visible' || busy || !shown || openDialog() || root.hasAttribute('aria-busy')) return;
  const seen = ticket;
  try {
    const out = await call('account.get');
    if (seen !== ticket || !shown || openDialog()) return;
    if (out.version.epoch !== shown.version.epoch || out.version.revision !== shown.version.revision) { await discover(); await route({keep: true, note: 'Updated: something changed on the hub.'}); }
  } catch { /* the next load reports it */ }
}
document.addEventListener('visibilitychange', check);
window.addEventListener('focus', check);

connect().then(() => route(), e => {
  main.replaceChildren(el('div', {class: 'page', 'data-page': 'error'},
    el('h1', {}, 'Open Posterloft from its access link'),
    el('p', {role: 'alert', 'data-code': e.code || 'error'}, e.code === 'no_session' || e.code === 'host_refused'
      ? 'This browser has no session with the Host. Use the access link the Host printed when it started.' : e.message)));
  say(e.message, true);
});
