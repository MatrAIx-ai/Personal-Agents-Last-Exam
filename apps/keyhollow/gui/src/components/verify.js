/*
 * The web vault's user verification control, which many security actions embed, and
 * the dialog built on it.
 *
 *   verificationField({label})  "Master password" with a show or hide toggle and the
 *     hint "Confirm your identity to continue." Returns the passwordField API.
 *   verificationError(field, error)  a wrong master password shows "Incorrect password"
 *     under the field, as the control does; any other refusal is an error toast.
 *   verifyDialog({title, subtitle, size, body, label, variant, run, after, closeLabel})
 *     body goes above the field; label and variant name the submit button; run(password)
 *     makes the tool call. Without after, the dialog closes with run's result. With
 *     after(result, dialog), the dialog stays open so the caller can show the result.
 *     Resolves to run's result, or null when the dialog closes first.
 */
import {h, uniqueId} from '../core/dom.js';
import {openDialog} from './dialog.js';
import {button, busy} from './controls.js';
import {passwordField, checkRequired} from './forms.js';
import {errorToast} from './toast.js';

export const verificationField = ({label = 'Master password'} = {}) =>
  passwordField({label, required:true, hint:'Confirm your identity to continue.', autocomplete:'current-password'});

export function verificationError(field, error) {
  if (error?.code === 'invalid_master_password') {
    field.setError('Incorrect password');
    field.input.focus();
  } else errorToast(error);
}

export function verifyDialog({title, subtitle, size = 'default', body = [], label, variant = 'primary', run, after, closeLabel = 'Close'}) {
  return new Promise(resolve => {
    const field = verificationField();
    const id = uniqueId('verify-form');
    const submit = button(label, {variant, type:'submit'});
    submit.setAttribute('form', id);
    let result = null;
    const form = h('form', {id, novalidate:true, class:'verify-form'}, body, field.el);
    const dialog = openDialog({title, subtitle, size, body:form, footer:[submit, button(closeLabel, {onClick:() => dialog.close(null)})],
      onClose:() => resolve(result)});
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!checkRequired(field, field.input.value)) { field.input.focus(); return; }
      busy(submit, async () => {
        try {
          result = await run(field.input.value);
          if (after) after(result, dialog); else dialog.close(result);
        } catch (error) { verificationError(field, error); }
      });
    });
  });
}
