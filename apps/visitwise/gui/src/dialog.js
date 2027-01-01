// Modal dialogs, inline message areas and versioned writes. A write keeps the Core version observed when its form
// opened: a stale form shows a conflict with "Reload and review" (never a silent overwrite), every App error code
// is shown inline in plain words (the code stays in data-code), and a write whose reply was lost is offered again
// with the same request_id, so it is never applied twice.
import {h, icon} from './dom.js';
import {writeForm, TransportError} from './bridge.js';
import {errorText, ERRORS} from './meta.js';

function syncShade() {
  document.documentElement.classList.toggle('has-modal', !!document.querySelector('dialog.modal[open]'));
}

// A form that is refused shows its first error: in view, clear of a button row that stays at the bottom, and with the focus.
function reveal(el) {
  el.tabIndex = -1;
  el.focus({preventScroll: true});
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, clear = y => { const at = document.elementFromPoint(x, y); return at && el.contains(at); };
  if (r.top < 0 || r.bottom > window.innerHeight || !clear(r.top + 2) || !clear(r.bottom - 2)) el.scrollIntoView({block: 'center'});
}
// What is missing or wrong, said under the form.
export function remark(hint, text) { hint.textContent = text; hint.hidden = false; reveal(hint); }

// The error, conflict and busy behaviour of one form, drawn into the given boxes.
function messages(errorBox, conflictBox, scope) {
  let about = null;
  const api = {
    errorBox, conflictBox,
    clearError() { about = null; errorBox.hidden = true; errorBox.replaceChildren(); delete errorBox.dataset.code; },
    // An App error about what one field holds goes as soon as that field holds something else.
    concerns(control) { about = {control, was: control.value}; },
    settle() { if (about && about.control.value !== about.was) api.clearError(); },
    // Show an App error or a lost reply with a Retry that resends the same request. `extra` adds controls
    // (alternatives, a self-pay switch) below the text; `text` replaces the code's general wording with a specific one.
    error(e, retry, extra, text) {
      errorBox.hidden = false;
      errorBox.dataset.code = e.code || 'error';
      text = e instanceof TransportError
        ? 'The connection was interrupted, so this change may or may not have been saved. Retry sends the same request again; it is never applied twice.'
        : text || errorText(e);
      errorBox.replaceChildren(icon('warning', 'icon inline-icon'), h('div', {class: 'msg-body'},
        h('span', {class: 'msg-text'}, text),
        retry ? h('button', {type: 'button', class: 'btn btn-small btn-outline', onclick: retry}, 'Retry') : null,
        extra || null));
      reveal(errorBox);
    },
    clearConflict() { conflictBox.hidden = true; conflictBox.replaceChildren(); },
    conflict(onReload) {
      conflictBox.hidden = false;
      conflictBox.replaceChildren(icon('warning', 'icon inline-icon'),
        h('div', {class: 'msg-body'}, h('span', {class: 'msg-text'}, h('strong', {}, 'Changed elsewhere. '), ERRORS.stale_version + ' Nothing was saved.'),
          h('button', {type: 'button', class: 'btn btn-small btn-outline', onclick: onReload}, 'Reload and review')));
      reveal(conflictBox);
    },
    busy(flag) {
      scope.toggleAttribute('data-busy', flag);
      document.documentElement.classList.toggle('is-saving', flag);
      for (const el of scope.querySelectorAll('button, input, select, textarea')) {
        if (flag) { if (!el.disabled) { el.disabled = true; el.dataset.busyLock = '1'; } }
        else if (el.dataset.busyLock) { el.disabled = false; delete el.dataset.busyLock; }
      }
    }
  };
  return api;
}

// An inline message area inside a page section (the booking card, the booking steps).
export function inline(scope) {
  const errorBox = h('div', {class: 'form-error', role: 'alert', hidden: true});
  const conflictBox = h('div', {class: 'conflict', role: 'alert', hidden: true});
  return messages(errorBox, conflictBox, scope);
}

export function modal({title, cls = '', subtitle}) {
  const errorBox = h('div', {class: 'form-error', role: 'alert', hidden: true});
  const conflictBox = h('div', {class: 'conflict', role: 'alert', hidden: true});
  const body = h('div', {class: 'modal-body'});
  const foot = h('div', {class: 'modal-foot'});
  for (const part of [body, foot]) part.append = (...xs) => Element.prototype.append.apply(part, xs.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  const closeBtn = h('button', {type: 'button', class: 'icon-btn modal-close', 'aria-label': 'Close'}, icon('close'));
  const head = h('div', {class: 'modal-head'}, h('div', {class: 'modal-titles'}, h('h2', {class: 'modal-title'}, title),
    subtitle ? h('p', {class: 'modal-subtitle'}, subtitle) : null), closeBtn);
  const dlg = h('dialog', {class: 'modal ' + cls, 'aria-label': title}, head, conflictBox, body, errorBox, foot);
  document.body.append(dlg);
  const api = {
    el: dlg, body, foot, head, open: true, onclose: null,
    ...messages(errorBox, conflictBox, dlg),
    close() {
      if (!api.open) return;
      api.open = false;
      if (dlg.open) dlg.close();
      dlg.remove();
      syncShade();
      if (api.onclose) api.onclose();
    }
  };
  closeBtn.addEventListener('click', () => api.close());
  dlg.addEventListener('cancel', ev => { ev.preventDefault(); if (!dlg.hasAttribute('data-busy')) api.close(); });
  dlg.addEventListener('click', ev => { if (ev.target === dlg && !dlg.hasAttribute('data-busy')) api.close(); });
  dlg.showModal();
  syncShade();
  return api;
}

// The write side of a form. reload() re-reads what the form shows; after it, the form adopts the new version.
// onError(e, ui) may handle an App error itself (return true), for example to offer alternatives.
export function writer(ui, {reload, onError} = {}) {
  const form = writeForm();
  async function submit(name, args, done) {
    ui.clearError();
    ui.clearConflict();
    ui.busy(true);
    let result;
    try {
      result = await form.submit(name, args);
    } catch (e) {
      ui.busy(false);
      if (e.code === 'stale_version') {
        ui.conflict(async () => {
          ui.busy(true);
          try { if (reload) await reload(); form.rebase(); ui.clearConflict(); ui.clearError(); }
          catch (err) { ui.error(err); }
          finally { ui.busy(false); }
        });
      } else if (e instanceof TransportError) {
        ui.error(e, () => submit(name, args, done));
      } else if (!(onError && onError(e, ui))) {
        ui.error(e);
      }
      return null;
    }
    ui.busy(false);
    if (done) await done(result);
    return result;
  }
  return {submit, form};
}

// A short confirmation of a committed change, announced to screen readers.
export function toast(text) {
  let box = document.querySelector('.toast');
  if (!box) { box = h('div', {class: 'toast', role: 'status', 'aria-live': 'polite'}); document.body.append(box); }
  box.replaceChildren(icon('check-white', 'icon inline-icon'), h('span', {}, text));
  box.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { box.hidden = true; }, 5000);
}

// A remark under a form stays while it is true, and goes once its field is right.
export const settle = (hint, send) => { if (!hint.hidden && send() !== hint.textContent) hint.hidden = true; };

// Form field helpers.
export function field(label, control, {hint, cls = '', id} = {}) {
  return h('label', {class: 'field ' + cls, for: id || null}, h('span', {class: 'field-label'}, label), control, hint ? h('span', {class: 'field-hint'}, hint) : null);
}
export function select(options, value, attrs = {}) {
  const el = h('select', attrs, options.map(([v, label, extra]) => h('option', {value: v, disabled: extra && extra.disabled}, label)));
  if (value !== undefined && value !== null) el.value = String(value);
  return el;
}
