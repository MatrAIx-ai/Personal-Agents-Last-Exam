// Review dialog shared by every write: shows the terms the server returned with the preview, then confirms with
// the preview ID and the Core version the preview produced. Nothing is sent until the traveler confirms.
// Resolves true once confirmed, false after Back or Escape; the caller then keeps preview.version as its observed version.
import {h, notice, clock} from '/src/ui.js';

export function review(app, {title, rows, confirmLabel, preview, onConfirmed, warning}) {
  return new Promise(resolve => {
    const status = h('p', {class: 'dialog-status', role: 'status'});
    const close = value => { dialog.close(); dialog.remove(); resolve(value); };
    const confirmButton = h('button', {type: 'button', class: 'button', onclick: async () => {
      confirmButton.disabled = true;
      status.textContent = 'Sending…';
      try {
        const result = await app.write(preview.kind + '.confirm', {preview_id: preview.preview_id}, preview.version);
        close(true);
        onConfirmed(result);
      } catch (error) {
        status.textContent = error.message;
        status.classList.add('is-error');
        confirmButton.disabled = false;
      }
    }}, confirmLabel);
    const dialog = h('dialog', {class: 'review-dialog', 'aria-labelledby': 'review-title'},
      h('h2', {id: 'review-title'}, title),
      warning ? notice('warn', null, warning) : null,
      h('dl', {class: 'review-terms'}, ...rows.flatMap(([label, value]) => value ? [h('dt', {}, label), h('dd', {}, value)] : [])),
      h('p', {class: 'small'}, 'This review is held until ' + clock(preview.expires_at) + ' desk time. Nothing is sent until you confirm.'),
      status,
      h('div', {class: 'dialog-actions'},
        h('button', {type: 'button', class: 'button button-quiet', onclick: () => close(false)}, 'Back'),
        confirmButton));
    dialog.addEventListener('cancel', () => { dialog.remove(); resolve(false); });
    document.body.append(dialog);
    dialog.showModal();
  });
}
