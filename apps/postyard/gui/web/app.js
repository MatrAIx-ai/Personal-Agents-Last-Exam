import { connect } from './api.js';
import { state } from './state.js';
import { route } from './router.js';
import { avatar } from './pictures.js';
import { h, box, link, icon, nav, toast, btn, dialog } from './ui.js';
const main = document.querySelector('main'),
  header = document.querySelector('#header');
let ticket = 0,
  busy = false,
  lastVersion = '',
  currentPage = '',
  connected = false;
const pageKey = () => location.pathname + location.search;
function shell(c) {
  const unread = c.notifications.filter((n) => !n.read).length;
  const q = new URLSearchParams(location.search).get('q') || '';
  const search = h(
    'form',
    { class: 'global-search', action: '/search', role: 'search' },
    h('button', { 'aria-label': 'Search' }, icon('search')),
    h('input', {
      type: 'search',
      name: 'q',
      'aria-label': 'Search Postyard',
      placeholder: 'Search Postyard',
      value: q,
    }),
  );
  const menu = (cls, label, trigger, content) =>
    h(
      'details',
      { class: 'menu ' + cls },
      h('summary', { 'aria-label': label }, trigger),
      box('dropdown', content),
    );
  header.replaceChildren(
    box(
      'topbar',
      menu('mobile-menu', 'Open navigation', icon('menu'), nav(c)),
      link('/', [h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'P'), 'Postyard'], 'brand'),
      search,
      box(
        'top-actions',
        link('/search', icon('search'), 'mobile-search icon-button', { 'aria-label': 'Open search' }),
        c.has('blog.drafts.create') &&
          link('/new', [icon('pen'), h('span', {}, 'Create post')], 'button primary create', {
            'aria-label': 'Create post',
          }),
        link('/notifications', [icon('bell'), unread > 0 && h('b', {}, unread)], 'bell icon-button', {
          'aria-label': 'Notifications, ' + unread + ' unread',
        }),
        menu('account-menu', 'Account menu', avatar(c, c.me, 'small'), [
          h('strong', {}, c.me.display_name),
          h('small', {}, '@' + c.me.handle),
          nav(c),
          c.has('profile.update_self') && link('/settings/profile', 'Edit profile'),
        ]),
      ),
    ),
  );
}
function changes(excludeForm = null) {
  const values = [];
  for (const form of main.querySelectorAll('[data-form]')) {
    if (excludeForm && form.dataset.form === excludeForm) continue;
    for (const el of form.querySelectorAll('input,textarea')) {
      if (
        el.name &&
        (el.value !== el.defaultValue ||
          (!el.closest('[hidden]') && el.type === 'datetime-local' && el.value))
      )
        values.push([form.dataset.form, el.name, el.value]);
    }
  }
  return values;
}
function restore(values) {
  for (const [key, name, value] of values) {
    const form = Array.from(main.querySelectorAll('[data-form]')).find((x) => x.dataset.form === key);
    const el = form?.elements.namedItem(name);
    if (el) {
      el.value = value;
      el.closest('label')?.removeAttribute('hidden');
      el.dispatchEvent(new Event('input'));
    }
  }
}
async function render({ focus = false, preserve = false, excludeForm = null, message = '' } = {}) {
  const generation = ++ticket,
    key = pageKey();
  main.setAttribute('aria-busy', 'true');
  const navigating = key !== currentPage && !focus && !preserve;
  const loading = navigating
    ? setTimeout(() => {
        if (generation === ticket) {
          main.replaceChildren(box('skeleton'));
          main.setAttribute('aria-label', 'Loading page');
        }
      }, 180)
    : null;
  try {
    const c = await state(),
      stamp = JSON.stringify(c.version);
    if (generation !== ticket) return;
    if (focus && key === currentPage && stamp === lastVersion) return;
    c.act = act;
    const page = await route(c);
    if (generation !== ticket) return;
    const retained = focus || preserve ? changes(excludeForm) : [];
    shell(c);
    main.replaceChildren(page);
    inputError = null;
    restore(retained);
    currentPage = key;
    lastVersion = stamp;
    document.title = c.title + ' · Postyard';
    const editing = retained.length > 0 && focus;
    toast(
      editing ? 'This changed elsewhere. Your input is still here.' : message,
      editing || message.startsWith('This changed elsewhere'),
    );
    if (location.hash === '#discussion') document.getElementById('discussion')?.scrollIntoView();
    if (new URLSearchParams(location.search).has('compose'))
      main.querySelector('.timeline textarea')?.focus();
  } catch (error) {
    if (generation !== ticket) return;
    if ((preserve || focus) && changes().length) {
      const reason =
        preserve || error.code === 'not_found' ? 'This changed elsewhere. ' : 'Refresh unavailable. ';
      toast(reason + error.message + ' Your input is still here.', true);
      return;
    }
    const missing = ['not_found', 'not_published'].includes(error.code) || error instanceof URIError;
    const title = missing ? 'Page not found' : 'Page unavailable';
    document.title = title + ' · Postyard';
    main.replaceChildren(
      box(
        'panel inset',
        h('h1', {}, title),
        !(error instanceof URIError) && h('p', {}, error.message),
        !missing && btn('Try again', () => render()),
        link('/', 'Return home', 'button'),
      ),
    );
  } finally {
    clearTimeout(loading);
    if (generation === ticket) {
      main.setAttribute('aria-busy', 'false');
      main.removeAttribute('aria-label');
    }
  }
}
async function go(url, message = '', { preserve = false, excludeForm = null, force = false } = {}) {
  const target = url || pageKey() + location.hash;
  const leaving = target !== pageKey() + location.hash;
  if (!force && leaving && changes().length > 0) {
    dialog(
      'Leave without saving?',
      'You have unsaved changes on this page. Leaving now will discard them.',
      'Leave page',
      (d) => {
        d.close();
        go(target, message, { force: true });
      },
    );
    return;
  }
  if (url && leaving) {
    history.pushState(null, '', url);
    window.scrollTo(0, 0);
  }
  await render({ message, preserve, excludeForm });
}
let inputError;
document.addEventListener('input', ({ target }) => {
  if (inputError?.scope.contains(target)) {
    inputError.inline.textContent = '';
    if (document.querySelector('#toast').textContent === inputError.message) toast('');
    inputError = null;
  }
});
async function act(err, operation, form = err?.closest('form')) {
  if (busy) return;
  busy = true;
  inputError = null;
  ticket++;
  toast('');
  const controls = [...document.querySelectorAll('button:not(:disabled)')];
  controls.forEach((el) => (el.disabled = true));
  try {
    if (err) err.textContent = '';
    const submittedForm = form?.dataset?.form || null;
    const { url, message } = await operation();
    document.querySelector('dialog[open]')?.close();
    const dest = url || pageKey() + location.hash;
    const sameRoute = dest.split('#')[0].split('?')[0] === location.pathname;
    await go(url, message, { force: true, preserve: sameRoute, excludeForm: submittedForm });
  } catch (error) {
    if (['stale_version', 'revision_mismatch'].includes(error.code)) {
      document.querySelector('dialog[open]')?.close();
      await render({
        preserve: true,
        message: 'This changed elsewhere. Review your input and try again.',
      });
    } else {
      if (err) {
        err.textContent = error.message;
        err.setAttribute('role', 'alert');
        const scope = error.field || form;
        if (scope) inputError = { scope, inline: err, message: error.message };
      }
      toast(error.message, true);
    }
  } finally {
    busy = false;
    controls.forEach((el) => (el.disabled = false));
  }
}
document.addEventListener('click', (e) => {
  const anchor = e.target.closest('a[href]');
  if (
    !anchor ||
    anchor.target ||
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  )
    return;
  const url = new URL(anchor.href);
  if (url.origin !== location.origin || anchor.getAttribute('href').startsWith('#')) return;
  e.preventDefault();
  if (!busy) go(url.pathname + url.search + url.hash);
});
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (!form.matches('form[action="/search"]')) return;
  e.preventDefault();
  if (!busy) go('/search?' + new URLSearchParams(new FormData(form)));
});
window.addEventListener('popstate', () => {
  const next = pageKey() + location.hash;
  if (currentPage && next !== currentPage && changes().length > 0) {
    history.pushState(null, '', currentPage);
    go(next);
    return;
  }
  render();
});
window.addEventListener('beforeunload', (e) => {
  if (changes().length > 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('focus', () => {
  if (connected && !busy && !document.querySelector('dialog[open]')) render({ focus: true });
});
try {
  await connect();
  connected = true;
  await render();
} catch (error) {
  main.replaceChildren(h('h1', {}, 'Open your Postyard session'), h('p', {}, error.message));
  main.setAttribute('aria-busy', 'false');
}
