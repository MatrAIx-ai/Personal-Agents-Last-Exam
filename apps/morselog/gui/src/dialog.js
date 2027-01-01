// Modal dialogs and versioned write forms. A dialog keeps the Core version observed when it opened: a stale form
// shows a conflict with "Reload and review" (never a silent overwrite), every App error code is shown inline,
// and a write whose reply was lost is offered again with the same request_id.
import {h, icon} from './dom.js';
import {writeForm, TransportError} from './bridge.js';
import {errorText, ERRORS} from './meta.js';

// While a modal is open the whole page is dimmed, not only the window: the dialog's own ::backdrop is fixed to the
// window, so the shell carries the shade (html.has-modal .shell::after) down the full length of the page.
function syncShade() {
  document.documentElement.classList.toggle('has-modal', !!document.querySelector('dialog.modal[open]'));
}

// The dialogs that are open, the topmost last, and what the router does when the first one opens and the last one closes: an open
// dialog is one step of the history, so Back closes it.
const stack = [];
export const topDialog = () => stack[stack.length - 1] || null;
export const dialogSteps = {opened() {}, closed() {}};
window.addEventListener('beforeunload', ev => { if (stack.some(m => m.unsaved())) ev.preventDefault(); });

// `light` is for a dialog whose fields are only a search or a quick choice: it closes without a question.
export function modal({title, cls = '', subtitle, light = false}) {
  const errorBox = h('div', {class: 'form-error', role: 'alert', hidden: true});
  const conflictBox = h('div', {class: 'conflict', role: 'alert', hidden: true});
  const body = h('div', {class: 'modal-body'});
  const foot = h('div', {class: 'modal-foot'});
  // Optional parts are passed as null; skip them (the native append and replaceChildren would add the text "null").
  const kept = xs => xs.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false);
  for (const part of [body, foot]) {
    part.append = (...xs) => Element.prototype.append.apply(part, kept(xs));
    part.replaceChildren = (...xs) => Element.prototype.replaceChildren.apply(part, kept(xs));
  }
  const closeBtn = h('button', {type: 'button', class: 'icon-btn modal-close', 'aria-label': 'Close'}, icon('close'));
  const head = h('div', {class: 'modal-head'}, h('div', {class: 'modal-titles'}, h('h2', {class: 'modal-title'}, title),
    subtitle ? h('p', {class: 'modal-subtitle'}, subtitle) : null), closeBtn);
  const dlg = h('dialog', {class: 'modal ' + cls, 'aria-label': title}, head, conflictBox, body, errorBox, foot);
  document.body.append(dlg);
  const api = {
    el: dlg, body, foot, head, open: true, onclose: null,
    close() {
      if (!api.open) return;
      api.open = false;
      stack.splice(stack.indexOf(api), 1);
      if (dlg.open) dlg.close();
      dlg.remove();
      syncShade();
      if (api.onclose) api.onclose();
      if (!stack.length) dialogSteps.closed();
    },
    // Whether closing would lose work: a text that was typed, or more than one field.
    unsaved() {
      if (light) return false;
      const typed = [...first].filter(([el, was]) => el.isConnected && el.value !== was && el.value.trim() !== '').map(([el]) => el);
      return typed.length > 1 || typed.some(el => el.tagName === 'TEXTAREA' || el.type === 'text');
    },
    // Closes, after a question when that would lose work. Resolves to whether it closed.
    async leave() {
      if (dlg.hasAttribute('data-busy')) return false;
      if (api.unsaved() && !await confirm({title: 'Discard what you typed?', text: 'It has not been saved.', yes: 'Discard', no: 'Keep writing', danger: true})) return false;
      api.close();
      return true;
    },
    clearError() { errorBox.hidden = true; errorBox.replaceChildren(); delete errorBox.dataset.code; },
    // Show an App error (its code stays in data-code) or a lost reply with a Retry that resends the same request.
    // `headline` replaces the text of meta.js errorText when the form knows the case better (a macro split off 100).
    error(e, retry, headline) {
      errorBox.hidden = false;
      errorBox.dataset.code = e.code || 'error';
      const lines = [icon('warning', 'icon inline-icon'), h('span', {class: 'form-error-text'},
        e instanceof TransportError ? 'The connection was interrupted, so this change may or may not have been saved. Retry sends the same request again; it is never applied twice.' : headline || errorText(e))];
      if (retry) lines.push(h('button', {type: 'button', class: 'btn btn-small', onclick: retry}, 'Retry'));
      errorBox.replaceChildren(...lines);
    },
    clearConflict() { conflictBox.hidden = true; conflictBox.replaceChildren(); },
    conflict(onReload) {
      conflictBox.hidden = false;
      conflictBox.replaceChildren(icon('warning', 'icon inline-icon'),
        h('div', {class: 'conflict-text'}, h('strong', {}, 'Changed elsewhere. '), ERRORS.stale_version + ' Nothing was saved.'),
        h('button', {type: 'button', class: 'btn btn-small', onclick: onReload}, 'Reload and review'));
    },
    busy(flag) {
      dlg.toggleAttribute('data-busy', flag);
      for (const el of dlg.querySelectorAll('button, input, select, textarea')) {
        if (flag) { if (!el.disabled) { el.disabled = true; el.dataset.busyLock = '1'; } }
        else if (el.dataset.busyLock) { el.disabled = false; delete el.dataset.busyLock; }
      }
    }
  };
  // Correcting a field answers the message about it (a lost reply keeps its Retry).
  body.addEventListener('input', () => { if (!errorBox.hidden && errorBox.dataset.code !== 'transport') api.clearError(); });
  // What each field held before it was touched; a search box and a password hold no work.
  const first = new Map();
  body.addEventListener('focusin', ({target: el}) => { if (el.matches('textarea, input:not([type="search"], [type="password"], [type="radio"], [type="checkbox"])') && !first.has(el)) first.set(el, el.value); });
  closeBtn.addEventListener('click', () => api.leave());
  dlg.addEventListener('cancel', ev => { ev.preventDefault(); api.leave(); });
  // A browser may close a dialog on a second Escape without asking the page; then it is shown again, and the page asks.
  dlg.addEventListener('close', () => { if (api.open && dlg.isConnected) { dlg.showModal(); syncShade(); api.leave(); } });
  dlg.showModal();
  syncShade();
  stack.push(api);
  if (stack.length === 1) dialogSteps.opened();
  return api;
}

// The write side of a dialog. reload() re-reads what the form shows; after it, the form adopts the new version.
// explain(error, name, args), when given, may return a headline for an App error that fits this form better.
export function writer(m, {reload, explain}) {
  const form = writeForm();
  async function submit(name, args, done) {
    m.clearError();
    // An emptied date or time is named here; the App would only say that something is missing.
    const gap = m.el && [...m.el.querySelectorAll('input[type="date"][required], input[type="time"][required], input[type="datetime-local"][required]')].find(x => !x.value && x.getClientRects().length);
    if (gap) { m.error({code: 'required', message: gap.type === 'time' ? 'Enter a time.' : 'Enter a date.'}); gap.focus(); return null; }
    m.busy(true);
    let result;
    try {
      result = await form.submit(name, args);
    } catch (e) {
      m.busy(false);
      if (e.code === 'stale_version') {
        m.conflict(async () => {
          m.busy(true);
          try { await reload(); form.rebase(); m.clearConflict(); m.clearError(); }
          catch (err) { m.error(err); }
          finally { m.busy(false); }
        });
      } else if (e instanceof TransportError) {
        m.error(e, () => submit(name, args, done));
      } else {
        m.error(e, undefined, explain ? explain(e, name, args) : null);
      }
      return null;
    }
    m.busy(false);
    await done(result);
    return result;
  }
  return {submit, form};
}

// A yes/no confirmation in its own small modal.
export function confirm({title, text, yes = 'Confirm', no = 'Cancel', danger = false}) {
  return new Promise(resolve => {
    const m = modal({title, cls: 'modal-confirm', light: true});
    let answered = false;
    m.body.append(h('p', {class: 'confirm-text'}, text));
    const finish = v => { answered = true; m.close(); resolve(v); };
    m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => finish(false)}, no),
      h('button', {type: 'button', class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), onclick: () => finish(true)}, yes));
    m.onclose = () => { if (!answered) resolve(false); };
  });
}

// A short confirmation of a committed change, announced to screen readers.
export function toast(text) {
  let box = document.querySelector('.toast');
  if (!box) { box = h('div', {class: 'toast', role: 'status', 'aria-live': 'polite'}); document.body.append(box); }
  box.replaceChildren(icon('check', 'icon inline-icon'), h('span', {}, text));
  box.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { box.hidden = true; }, 5000);
}

// Form field helpers.
export function field(label, control, {hint, cls = ''} = {}) {
  return h('label', {class: 'field ' + cls}, h('span', {class: 'field-label'}, label), control, hint ? h('span', {class: 'field-hint'}, hint) : null);
}
export function select(options, value, attrs = {}) {
  const el = h('select', attrs, options.map(([v, label]) => h('option', {value: v}, label)));
  if (value !== undefined && value !== null) el.value = String(value);
  return el;
}
