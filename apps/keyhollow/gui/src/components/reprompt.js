/*
 * The "Master password confirmation" dialog, which the web vault shows before it
 * opens, edits, clones, assigns or downloads from an item with master password
 * re-prompt on.
 *
 *   askMasterPassword(verify)  resolves to the password once verify(password) succeeds,
 *     or to null when the user cancels. verify is the tool call that needs the password,
 *     for example a keyhollow.item.get with master_password; a wrong password keeps the
 *     dialog open and shows the error toast "Invalid master password".
 */
import {h} from '../core/dom.js';
import {openDialog} from './dialog.js';
import {button, busy} from './controls.js';
import {passwordField, MESSAGES} from './forms.js';
import {toast} from './toast.js';

export function askMasterPassword(verify) {
  return new Promise(resolve => {
    let answer = null;
    const field = passwordField({label:'Master password', required:true, autocomplete:'current-password'});
    const ok = button('Ok', {variant:'primary', type:'submit'});
    const form = h('form', {novalidate:true}, h('p', {class:'page-note'}, 'This action is protected. To continue, please re-enter your master password to verify your identity.'),
      h('div', {class:'reprompt-field'}, field.el));
    const dialog = openDialog({title:'Master password confirmation', size:'small', body:form,
      footer:[ok, button('Cancel', {onClick:() => dialog.close(null)})], onClose:() => resolve(answer)});
    ok.setAttribute('form', form.id = 'reprompt-' + Date.now());
    form.addEventListener('submit', event => {
      event.preventDefault();
      const password = field.input.value;
      if (!password) { field.setError(MESSAGES.required); field.input.focus(); return; }
      field.clearError();
      busy(ok, async () => {
        try {
          await verify(password);
          answer = password;
          dialog.close(password);
        } catch (error) {
          if (error.code === 'invalid_master_password') toast('Invalid master password', {variant:'error', title:'An error has occurred.'});
          else toast(error.message, {variant:'error', title:'An error has occurred.'});
        }
      });
    });
    field.input.focus();
  });
}
