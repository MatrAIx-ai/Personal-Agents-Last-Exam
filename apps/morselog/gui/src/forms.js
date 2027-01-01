// Forms that live in a page instead of a dialog. They use the dialogs' writer(), so a stale form shows "Changed
// elsewhere", every App error is shown where the form is, and a lost reply can be sent again.
import {h, icon} from './dom.js';
import {TransportError} from './bridge.js';
import {errorText, ERRORS} from './meta.js';
import {writer, field} from './dialog.js';
import {settleForms} from './typed.js';

// These codes have a general text in meta.js; for the forms of the body pages the App's own message says more.
const SPECIFIC = new Set(['invalid_range', 'invalid_date_range', 'duplicate_name', 'invalid_state', 'implausible_value']);
export const appWords = e => (SPECIFIC.has(e.code) ? e.message : null);

// The error and conflict line of a page form, with the same functions a dialog gives writer().
function notices(root) {
  const el = h('div', {class: 'page-notices', role: 'alert', hidden: true});
  const show = (kind, code, text, action) => {
    el.className = 'page-notices ' + (kind === 'conflict' ? 'conflict' : 'form-error');
    el.dataset.code = code;
    el.hidden = false;
    if (heard !== root()) { heard = root(); heard.addEventListener('input', corrected); }
    el.replaceChildren(icon('warning', 'icon inline-icon'), h('div', {class: 'form-error-text'}, text), ...(action ? [action] : []));
    // The button that was pressed may be far from here: bring the message to the person.
    const at = el.getBoundingClientRect();
    if (at.top < 64 || at.bottom > innerHeight) el.scrollIntoView({block: 'center'});
  };
  const clear = () => { el.hidden = true; delete el.dataset.code; el.replaceChildren(); };
  // Correcting a field answers the message about it (a conflict and a lost reply keep their buttons).
  const corrected = () => { if (!el.hidden && el.classList.contains('form-error') && el.dataset.code !== 'transport') clear(); };
  let heard = null;
  return {
    el, clearError: clear, clearConflict: clear,
    error(e, retry, headline) {
      show('error', e.code || 'error', e instanceof TransportError ? 'The connection was interrupted, so this change may or may not have been saved. Retry sends the same request again; it is never applied twice.'
        : headline || errorText(e), retry ? h('button', {type: 'button', class: 'btn btn-small', onclick: retry}, 'Retry') : null);
    },
    conflict(onReload) {
      show('conflict', 'stale_version', h('span', {}, h('strong', {}, 'Changed elsewhere. '), ERRORS.stale_version + ' Nothing was saved.'),
        h('button', {type: 'button', class: 'btn btn-small', onclick: onReload}, 'Reload and review'));
    },
    busy(flag) {
      for (const x of root().querySelectorAll('button, input, select')) {
        if (flag && !x.disabled) { x.disabled = true; x.dataset.busyLock = '1'; } else if (!flag && x.dataset.busyLock) { x.disabled = false; delete x.dataset.busyLock; }
      }
    }
  };
}

// The forms of one page. Each keeps the version the page was read at; when one of them saves, the others move to the
// new version with it, because the change was the page's own.
export function pageForms(refresh) {
  const writers = [];
  // form(() => rootNode) -> {el: where errors show, submit(name, args, done, headline), error(e)}
  return (root, {explain = appWords} = {}) => {
    const box = notices(root), w = writer(box, {reload: refresh, explain: (e, name, args) => explain(e, name, args) || appWords(e)});
    writers.push(w);
    return {
      el: box.el, code: () => box.el.dataset.code || null, error: e => box.error(e),
      submit: (name, args, done) => w.submit(name, args, async r => { for (const x of writers) x.form.rebase(); settleForms(root()); await done(r); })
    };
  };
}

// A switch or a set of radio buttons that saves as soon as it changes, and goes back when the App refuses.
export function toggle({label, checked, save, id}) {
  const input = h('input', {type: 'checkbox', role: 'switch', class: 'switch', 'aria-label': label, checked, dataset: {focus: id}});
  input.addEventListener('change', async () => { if (!await save(input.checked)) input.checked = !input.checked; input.focus({preventScroll: true}); });
  return input;
}
export function choice({name, label, options, value, save}) {
  let current = value;
  const inputs = options.map(([v]) => h('input', {type: 'radio', name, value: v, checked: v === value, dataset: {focus: name + '-' + v}}));
  inputs.forEach((input, i) => input.addEventListener('change', async () => {
    const next = options[i][0];
    if (save && !await save(next)) { for (const [k, x] of inputs.entries()) x.checked = options[k][0] === current; } else current = next;
    input.focus({preventScroll: true});
  }));
  const el = h('div', {class: 'choices', role: 'radiogroup', 'aria-label': label}, options.map(([, text], i) => h('label', {class: 'choice'}, inputs[i], text)));
  el.value = () => options[inputs.findIndex(x => x.checked)]?.[0];
  return el;
}

// The one reason of a change to targets. With `optional` its field is there from the start and may stay empty. Loosening what a
// professional set needs it: when the App asks, the field appears if it was not there, and says why.
export function reasonBox({optional = null} = {}) {
  const text = h('textarea', {class: 'note-input', rows: '2', maxlength: '500', 'aria-label': 'Reason', placeholder: optional || ''});
  const why = h('p', {class: 'banner banner-warn', hidden: true}, icon('professional', 'icon inline-icon'),
    'With a reason you can save it. The change is then marked as an override, and your professional can see it.');
  const el = h('div', {class: 'reason-box', hidden: optional === null}, why, field('Reason', text, {cls: 'wide'}));
  return {el, args: () => (text.value.trim() ? {reason: text.value.trim()} : {}),
    ask(code) { if (code === 'override_reason_required') { el.hidden = false; why.hidden = false; el.classList.add('override-box'); text.placeholder = 'Why are you changing what your professional set?'; text.focus(); } }};
}

// A labelled row of settings: name and explanation on the left, controls on the right.
export const setRow = (id, title, text, ...controls) => h('div', {class: 'set-row', dataset: {field: id}},
  h('div', {class: 'set-label'}, h('strong', {}, title), text ? h('p', {}, text) : null), h('div', {class: 'set-control'}, controls));
export const linkButton = (text, onclick, label) => h('button', {type: 'button', class: 'link-btn', 'aria-label': label, onclick}, text);
