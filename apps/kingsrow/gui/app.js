// Kingsrow controller: header, notification dropdown and client-side routes. Every page
// reads the App through the Agent MCP bridge; there is no browser-side business store.
import {connect, read, pageShown, onStale} from './js/bridge.js';
import {h, link, clear} from './js/dom.js';
import {setZone, ago} from './js/fmt.js';
import * as pages from './js/pages/index.js';
import {notificationHref, notificationTitle, notificationText} from './js/notify.js';

const top = document.getElementById('top'), main = document.getElementById('main');
const ctx = {me: null, now: null, notice: null, go, render, refreshHeader, error};

const routes = [
  [/^\/$/, () => pages.home(ctx)],
  [/^\/game\/([^/]+)$/, id => pages.game(ctx, id)],
  [/^\/analysis$/, () => pages.analysis(ctx)],
  [/^\/challenge\/new$/, () => pages.challengeNew(ctx)],
  [/^\/challenge\/([^/]+)$/, id => pages.challenge(ctx, id)],
  [/^\/@\/([^/]+)\/following$/, id => pages.following(ctx, id)],
  [/^\/@\/([^/]+)\/games$/, id => pages.playerGames(ctx, id)],
  [/^\/@\/([^/]+)$/, id => pages.profile(ctx, id)],
  [/^\/team$/, () => pages.teams(ctx)],
  [/^\/team\/([^/]+)$/, id => pages.team(ctx, id)],
  [/^\/team\/([^/]+)\/tournaments$/, id => pages.teamTournaments(ctx, id)],
  [/^\/swiss\/([^/]+)$/, id => pages.swiss(ctx, id)],
  [/^\/training$/, () => pages.puzzle(ctx, null)],
  [/^\/training\/daily$/, () => pages.puzzle(ctx, 'daily')],
  [/^\/training\/dashboard\/(\d+)(?:\/(dashboard|improvementAreas|strengths))?$/, (days, view) => pages.dashboard(ctx, Number(days), view || 'dashboard')],
  [/^\/study$/, () => pages.studies(ctx)],
  [/^\/study\/([^/]+)(?:\/([^/]+))?$/, (id, chapter) => pages.study(ctx, id, chapter)],
  [/^\/about$/, () => pages.about(ctx)]
];

function go(path) { history.pushState(null, '', path); return render(); }

async function render() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  for (const [re, page] of routes) {
    const m = path.match(re);
    if (!m) continue;
    try {
      const view = await page(...m.slice(1).map(x => x == null ? undefined : decodeURIComponent(x)));
      clear(main, ctx.notice ? h('p.page-notice', {role: 'alert'}, ctx.notice) : null, view);
      ctx.notice = null;
      pageShown();
      document.title = (main.querySelector('h1')?.textContent || 'Kingsrow') + ' • Kingsrow';
      window.scrollTo(0, 0);
    } catch (e) { error(e); }
    refreshHeader().catch(() => {});
    return;
  }
  clear(main, h('section.box.page-error', {}, h('h1', {}, 'Page not found'), link('/', {}, 'Back to the home page')));
}

function error(e) {
  clear(main, h('section.box.page-error', {role: 'alert'}, h('h1', {}, e.code === 'not_found' ? 'Not found' : 'Something went wrong'), h('p', {}, e.message), link('/', {}, 'Back to the home page')));
}

const menus = [
  ['Play', [['/', 'Correspondence'], ['/challenge/new', 'Challenge a friend'], ['/@/me/games', 'My games']]],
  ['Puzzles', [['/training', 'Puzzles'], ['/training/daily', 'Puzzle of the day'], ['/training/dashboard/30', 'Puzzle dashboard']]],
  ['Community', [['/@/me/following', 'Following'], ['/team', 'Teams']]],
  ['Tools', [['/analysis', 'Analysis board'], ['/study', 'Study']]]
];

async function refreshHeader() {
  const n = await read('notifications.list', {limit: 20});
  ctx.now = n.now;
  const bell = h('div.dropdown.notify', {},
    h('button.bell', {type: 'button', 'aria-haspopup': 'true', 'aria-label': 'Notifications', onclick: e => e.currentTarget.parentNode.classList.toggle('open')},
      h('span.icon-bell', {'aria-hidden': 'true'}), n.unread ? h('span.badge', {}, String(n.unread)) : null),
    h('div.menu.notifications', {role: 'menu'},
      n.notifications.length ? n.notifications.map(x => h('a.notification', {href: notificationHref(x), 'data-link': '', class: x.read ? 'read' : 'unread'},
        h('strong', {}, notificationTitle(x)), h('span', {}, notificationText(x)), h('time', {datetime: x.at}, ago(x.at, Date.parse(n.now))))) : h('p.empty', {}, 'No notifications'),
      n.unread ? h('button.mark-read', {type: 'button', onclick: async () => { const {write} = await import('./js/bridge.js'); await write('notifications.mark_read', {notification_ids: n.notifications.filter(x => !x.read).map(x => x.id)}); refreshHeader(); }}, 'Mark all as read') : null));
  // Narrow windows fold the menus behind one button, as Lichess's header does.
  const burger = h('button.hamburger', {type: 'button', 'aria-label': 'Menu', 'aria-expanded': 'false', onclick: e => {
    const open = top.firstChild.classList.toggle('nav-open'); e.currentTarget.setAttribute('aria-expanded', String(open)); }}, h('span', {'aria-hidden': 'true'}));
  clear(top, h('div.site-header', {}, burger,
    h('div.site-title', {}, link('/', {class: 'logo', 'aria-label': 'Kingsrow home'}, h('span.logo-mark', {'aria-hidden': 'true'}), 'kingsrow')),
    h('nav.site-nav', {'aria-label': 'Main'}, menus.map(([label, items]) => h('section.dropdown', {},
      h('a.nav-head', {href: items[0][0].replace('/@/me', '/@/' + (ctx.me?.id || 'me')), 'data-link': ''}, label),
      h('div.menu', {role: 'menu'}, items.map(([href, text]) => link(href.replace('/@/me', '/@/' + (ctx.me?.id || 'me')), {role: 'menuitem'}, text)))))),
    h('div.site-buttons', {}, bell,
      h('div.dropdown.user', {}, link('/@/' + ctx.me.id, {class: 'user-tag'}, ctx.me.display_name),
        h('div.menu', {role: 'menu'}, link('/@/' + ctx.me.id, {}, 'Profile'), link('/@/' + ctx.me.id + '/following', {}, 'Following'), link('/study', {}, 'My studies'), link('/about', {}, 'About Kingsrow'))))));
}

document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (a && a.origin === location.origin && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
    e.preventDefault();
    document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
    top.firstChild?.classList.remove('nav-open');
    go(a.pathname + a.search);
  } else if (!e.target.closest('.dropdown')) document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
});
window.addEventListener('popstate', render);
onStale(message => { ctx.notice = message; render(); });

(async () => {
  try {
    await connect();
    ctx.me = (await read('players.get', {player_id: 'me'})).player;
    if (!ctx.me) throw new Error('The bound player could not be read.');
    setZone(ctx.me.timezone);
    await refreshHeader();
    await render();
  } catch (e) { error(e); }
})();
