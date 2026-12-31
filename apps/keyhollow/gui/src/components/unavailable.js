/*
 * Entry points for features that need something outside Keyhollow, such as passkeys, single
 * sign-on, SCIM, Duo, YubiKey, outside help pages and payment processors. The control stays
 * where the web vault has it and can be clicked, and it says plainly that the feature is not
 * available here; the reason is written in the control's own row.
 *
 *   explainNotHere({feature, reason})  the same message, for a menu entry
 *   notHere(control, {feature, reason, block, quiet})
 *     control  a button, link or switch
 *     feature  what the control stands for, as the dialog's title names it
 *     block    lays the reason under a full-width control
 *     quiet    leaves the reason out of the row, where the page already shows it next to the control
 *              or where the control is a link inside running text; the dialog still gives it
 */
import {h, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {simpleDialog} from './dialog.js';

// A menu entry cannot carry the reason in its row, so it opens the same message on its own.
export const explainNotHere = ({feature, reason}) =>
  simpleDialog({title:feature + ' is not available in Keyhollow', type:'info', text:reason, buttons:[{label:'OK', value:true, variant:'primary'}]});

export function notHere(control, {feature, reason, block = false, quiet = false}) {
  const id = uniqueId('not-here');
  control.disabled = false;
  control.setAttribute('aria-describedby', id);
  control.classList.add('not-here-control');
  // A switch or checkbox must not change, so the click is stopped before it does.
  control.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    explainNotHere({feature, reason});
  });
  return h('span', {class:['not-here', block && 'block']}, control,
    h('span', {id, class:['not-here-reason', quiet && 'sr-only']}, icon('info'), h('span', {}, reason)));
}
