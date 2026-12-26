// Dialogs shared by every write. review(): the terms the server returned with a preview, confirmed with the preview ID
// and the Core version the preview produced. confirmAction(): a yes/no step (withdraw a report, cancel a return).
// Nothing is sent until the traveler confirms. Both resolve true once confirmed and false after Back, Keep it or
// Escape (the caller then keeps preview.version as its observed version). A dialog is removed only after it has
// closed, and when it closes without confirming, focus goes back to the control that opened it.
import {h, notice, clock} from '/src/ui.js';

function openDialog(labelledBy, opener, build) {
  const trigger = opener || document.activeElement;
  let busy = false;
  let settle;
  const result = new Promise(resolve => { settle = resolve; });
  // The answer is settled the moment the traveler gives it (Back, Keep it, Escape or a confirmed write), before any
  // further input: the caller adopts the preview's version at once, so an immediate second Submit is not refused as
  // stale. The close event, which the browser fires later, only removes the dialog.
  let answered = false;
  const answer = confirmed => { if (!answered) { answered = true; settle(confirmed); } };
  const dialog = h('dialog', {class: 'review-dialog', 'aria-labelledby': labelledBy});
  // Escape does nothing while a confirmation is being sent: its answer decides what the page shows next.
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); else answer(false); });
  dialog.addEventListener('close', () => {
    dialog.remove();
    const confirmed = dialog.returnValue === 'confirmed';
    if (!confirmed && trigger?.isConnected && !trigger.disabled && trigger !== document.body && trigger !== document.activeElement) trigger.focus();
    answer(confirmed);
  }, {once: true});
  const controls = {
    close: () => { if (busy) return; answer(false); dialog.close(); },
    confirmed: () => { answer(true); dialog.close('confirmed'); },
    busy: value => { busy = value; }
  };
  dialog.append(...build(controls).filter(Boolean));
  document.body.append(dialog);
  // The browser returns focus to whatever had it when the dialog opened, as part of closing (Back, Keep it, Escape),
  // so that must be the opener: a button that was briefly disabled while the preview was sent has lost focus.
  if (trigger?.isConnected && !trigger.disabled && trigger !== document.activeElement && trigger !== document.body) trigger.focus({preventScroll: true});
  dialog.showModal();
  // Opening focuses the first button, below the terms: on a small screen that would scroll a warning out of sight.
  dialog.scrollTop = 0;
  return result;
}

// Runs a confirmation: "Sending…", then either closes the dialog as confirmed or shows the error in it.
function sender(label, className, status, controls, send) {
  const button = h('button', {type: 'button', class: className, onclick: async () => {
    button.disabled = true;
    controls.busy(true);
    status.classList.remove('is-error');
    status.textContent = 'Sending…';
    try {
      await send(controls);
    } catch (error) {
      status.textContent = error.message;
      status.classList.add('is-error');
      button.disabled = false;
    } finally {
      controls.busy(false);
    }
  }}, label);
  return button;
}

export function review(app, {title, rows, confirmLabel, preview, onConfirmed, warning, opener}) {
  return openDialog('review-title', opener, controls => {
    const status = h('p', {class: 'dialog-status', role: 'status'});
    return [
      h('h2', {id: 'review-title'}, title),
      warning ? notice('warn', null, warning) : null,
      h('dl', {class: 'review-terms'}, ...rows.flatMap(([label, value]) => value ? [h('dt', {}, label), h('dd', {}, value)] : [])),
      h('p', {class: 'small'}, 'This review is held until ' + clock(preview.expires_at) + ' desk time. Nothing is sent until you confirm.'),
      status,
      h('div', {class: 'dialog-actions'},
        h('button', {type: 'button', class: 'button button-quiet', onclick: controls.close}, 'Back'),
        sender(confirmLabel, 'button', status, controls, async () => {
          const result = await app.write(preview.kind + '.confirm', {preview_id: preview.preview_id}, preview.version);
          controls.confirmed();
          onConfirmed(result);
        }))];
  });
}

export function confirmAction({title, body, confirmLabel, tone = 'danger', run, opener}) {
  return openDialog('confirm-title', opener, controls => {
    const status = h('p', {class: 'dialog-status', role: 'status'});
    return [
      h('h2', {id: 'confirm-title'}, title), ...body, status,
      h('div', {class: 'dialog-actions'},
        h('button', {type: 'button', class: 'button button-quiet', onclick: controls.close}, 'Keep it'),
        sender(confirmLabel, 'button' + (tone === 'danger' ? ' button-danger' : ''), status, controls, async () => {
          await run();
          controls.confirmed();
        }))];
  });
}

// A write refused because GateReturn changed (or failed for another reason): what happened, and "Refresh now", which
// reads the current state and keeps what the traveler entered where it still applies.
export function conflictBanner(draft, error, onRefresh, kept = 'Your answers stay in the form.') {
  return notice('error', error.code === 'stale_version' ? 'GateReturn changed while you were filling this in.' : 'This could not be sent.', error.message,
    h('p', {}, h('button', {type: 'button', class: 'button button-quiet', onclick: () => { draft.banner = null; draft.observed = null; onRefresh(); }}, 'Refresh now'),
      ' ' + kept));
}
