import { connect, takeSettled, holdSettled, releaseHeld, forgetIntents } from './api.js';
import { state } from './state.js';
import { route } from './router.js';
import { avatar } from './pictures.js';
import { h, box, link, icon, nav, toast, btn, dialog } from './ui.js';
const main = document.querySelector('main'),
  header = document.querySelector('#header');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let ticket = 0,
  busy = false,
  rendering = false,
  lastVersion = '',
  currentPage = '',
  connected = false,
  navSeq = 1,
  currentNavId = history.state?.navId || navSeq++;
const scrollMap = new Map();
history.replaceState({ navId: currentNavId }, '', location.pathname + location.search + location.hash);
const pageKey = () => location.pathname + location.search;
window.addEventListener(
  'scroll',
  () => {
    if (!rendering) scrollMap.set(currentNavId, window.scrollY);
  },
  { passive: true },
);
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
function captureFocus() {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  if (main.contains(el)) {
    const form = el.closest('[data-form]');
    if (form && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.name) {
      return {
        kind: 'field',
        form: form.dataset.form,
        name: el.name,
        start: typeof el.selectionStart === 'number' ? el.selectionStart : null,
        end: typeof el.selectionEnd === 'number' ? el.selectionEnd : null,
      };
    }
    const focusNode = el.dataset?.focusId ? el : el.closest('[data-focus-id]');
    if (focusNode) {
      return { kind: 'id', id: focusNode.dataset.focusId };
    }
  }
  return null;
}
function restoreFocus(saved) {
  if (!saved) return;
  if (saved.kind === 'field') {
    const form = Array.from(main.querySelectorAll('[data-form]')).find((x) => x.dataset.form === saved.form);
    const el = form?.elements.namedItem(saved.name);
    if (el && !el.disabled) {
      el.focus({ preventScroll: true });
      if (saved.start !== null && typeof el.setSelectionRange === 'function') {
        try {
          el.setSelectionRange(saved.start, saved.end ?? saved.start);
        } catch {}
      }
    }
    return;
  }
  if (saved.kind === 'id') {
    const exact = main.querySelector('[data-focus-id="' + CSS.escape(saved.id) + '"]');
    if (exact && !exact.disabled) {
      exact.focus({ preventScroll: true });
      return;
    }
    if (exact && exact.disabled) {
      const wrap = exact.closest('[tabindex="-1"]');
      if (wrap) {
        wrap.focus({ preventScroll: true });
        return;
      }
    }
    if (saved.id.startsWith('mark-read-')) {
      const nextBtn = main.querySelector('[data-focus-id^="mark-read-"]:not(:disabled)');
      if (nextBtn) {
        nextBtn.focus({ preventScroll: true });
        return;
      }
      const nextCard = main.querySelector('.notification[tabindex="-1"]');
      if (nextCard) {
        nextCard.focus({ preventScroll: true });
        return;
      }
      const h1 = main.querySelector('h1');
      if (h1) {
        h1.setAttribute('tabindex', '-1');
        h1.focus({ preventScroll: true });
      }
    }
  }
}
async function render({
  focus = false,
  preserve = false,
  excludeForm = null,
  message = '',
  afterWrite = '',
  restoreScroll = null,
  isPop = false,
  focusHint = null,
} = {}) {
  const generation = ++ticket,
    key = pageKey();
  const savedScroll = restoreScroll !== null ? restoreScroll : (focus || preserve ? window.scrollY : null);
  const savedFocus = focusHint || (focus || preserve ? captureFocus() : null);
  main.setAttribute('aria-busy', 'true');
  rendering = true;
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
    const activeBeforeSwap = savedFocus || (focus || preserve ? captureFocus() : null);
    shell(c);
    if (currentPage && key !== currentPage && !retained.length) forgetIntents();
    releaseHeld();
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
    if (savedScroll !== null) {
      window.scrollTo(0, savedScroll);
      requestAnimationFrame(() => {
        if (generation === ticket) window.scrollTo(0, savedScroll);
      });
    } else if (!isPop && location.hash === '#discussion') {
      document.getElementById('discussion')?.scrollIntoView();
    } else if (!isPop && navigating) {
      window.scrollTo(0, 0);
    }
    restoreFocus(activeBeforeSwap);
    if (!activeBeforeSwap && new URLSearchParams(location.search).has('compose')) {
      main.querySelector('.timeline textarea')?.focus();
    }
  } catch (error) {
    if (generation !== ticket) return;
    if (afterWrite && currentPage) {
      toast(afterWrite + ' Could not refresh the page. ' + error.message, true);
      if (key === currentPage) holdSettled(takeSettled());
      else {
        document.title = afterWrite + ' · Postyard';
        main.replaceChildren(
          box(
            'panel inset',
            h('h1', {}, afterWrite),
            h('p', {}, 'Your change was saved, but Postyard could not refresh the page. ' + error.message),
            btn('Try again', () => render({ message: afterWrite })),
            link('/', 'Return home', 'button'),
          ),
        );
      }
      return;
    }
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
      rendering = false;
      main.setAttribute('aria-busy', 'false');
      main.removeAttribute('aria-label');
    }
  }
}
async function go(
  url,
  message = '',
  { preserve = false, excludeForm = null, force = false, afterWrite = '', focusHint = null } = {},
) {
  const target = url || pageKey() + location.hash;
  const targetPage = target.split('#')[0];
  const leavingPage = targetPage !== pageKey();
  const leavingUrl = target !== pageKey() + location.hash;
  if (!leavingPage && leavingUrl) {
    // In-page hash jump: never prompt or clear unsaved form input.
    history.pushState({ navId: currentNavId }, '', target);
    const hash = target.split('#')[1];
    if (hash) document.getElementById(hash)?.scrollIntoView();
    return;
  }
  if (!force && leavingPage && changes().length > 0) {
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
  if (url && leavingPage) {
    scrollMap.set(currentNavId, window.scrollY);
    currentNavId = navSeq++;
    history.pushState({ navId: currentNavId }, '', url);
  }
  await render({ message, preserve, excludeForm, afterWrite, focusHint });
}
let inputError;
document.addEventListener('input', ({ target }) => {
  if (inputError?.scope.contains(target)) {
    inputError.inline.textContent = '';
    if (document.querySelector('#toast').textContent === inputError.message) toast('');
    inputError = null;
  }
});
function canTransferChanges(otherChanges, destPath) {
  if (!otherChanges.length) return true;
  const notesRoute = destPath === '/notes' || destPath.startsWith('/notes/');
  return otherChanges.every(([formName]) => formName === 'compose-feed' && notesRoute);
}
async function act(err, operation, form = err?.closest('form')) {
  if (busy) return;
  busy = true;
  inputError = null;
  const focusHint = captureFocus();
  ticket++;
  toast('');
  const controls = [...document.querySelectorAll('button:not(:disabled)')];
  controls.forEach((el) => (el.disabled = true));
  try {
    if (err) err.textContent = '';
    const submittedForm = form?.dataset?.form || null;
    takeSettled();
    const { url, message } = await operation();
    document.querySelector('dialog[open]')?.close();
    const dest = url || pageKey() + location.hash;
    const destPath = dest.split('#')[0].split('?')[0];
    const sameRoute = destPath === location.pathname;
    const otherChanges = changes(submittedForm);
    if (!sameRoute && otherChanges.length > 0 && !canTransferChanges(otherChanges, destPath)) {
      await render({
        preserve: true,
        excludeForm: submittedForm,
        message,
        afterWrite: message,
        focusHint,
      });
      dialog(
        'Leave without saving?',
        'You have unsaved changes in another form on this page. Leaving now will discard them.',
        'Leave page',
        (d) => {
          d.close();
          go(dest, message, { force: true });
        },
      );
      return;
    }
    const preserve = sameRoute || otherChanges.length > 0;
    await go(url, message, {
      force: true,
      preserve,
      excludeForm: submittedForm,
      afterWrite: message,
      focusHint,
    });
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
  const nextPage = pageKey();
  // In-page hash navigation (#discussion, heading anchors): never prompt or re-render.
  if (currentPage && nextPage === currentPage) return;
  const nextUrl = nextPage + location.hash;
  if (currentPage && nextPage !== currentPage && changes().length > 0) {
    history.pushState({ navId: currentNavId }, '', currentPage);
    go(nextUrl);
    return;
  }
  const targetNavId = history.state?.navId;
  const savedY = targetNavId != null && scrollMap.has(targetNavId) ? scrollMap.get(targetNavId) : 0;
  currentNavId = targetNavId || navSeq++;
  render({ restoreScroll: savedY, isPop: true });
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
