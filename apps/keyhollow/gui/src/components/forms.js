/*
 * Form fields with the web vault's labels, boxes and validation messages.
 *
 *   formField({label, required, hint, control, labelEnd})  a labelled field around any
 *     control; returns {el, setError(message), clearError(), setHint(node)}.
 *   textBox({value, type, placeholder, mono, readonly, disabled, multiline, rows,
 *            autocomplete, prefix, suffix, onInput})  returns {box, input}.
 *   passwordBox({value, reveal, readonly, disabled, mono, suffix, onToggle})
 *     A masked input with "Toggle visibility". reveal() fetches the value the first
 *     time it is shown, so a secret is read only when the user asks for it.
 *     Returns {box, input, revealed(), known()}.
 *   selectBox({options, value, disabled, onChange})  options: [{value, label, disabled}]
 *     or {group, options}. Returns {box, select}.
 *   textField, passwordField, selectField  the box inside a formField; they return the
 *     field's API with input or select added.
 *   checkbox({label, checked, disabled, onChange})  a labelled checkbox; returns {el, input}.
 *   switchCard({label, checked, onChange})  the switch row of "Customize your view".
 *   MESSAGES and checkRequired(field, value), checkEmail(field, value), checkMin(...)
 *     The generic messages: "Input is required." and so on. Each returns true when valid.
 */
import {h, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {iconButton} from './controls.js';

export const MESSAGES = {
  required:'Input is required.',
  email:'Input is not an email address.',
  min:count => `Input must be at least ${count} characters long.`,
  max:count => `Input must not exceed ${count} characters in length.`,
  whitespace:'Input must not contain only whitespace.'
};

export function formField({label, required, hint, control, labelEnd, className}) {
  const input = control.matches?.('input,select,textarea') ? control : control.querySelector?.('input,select,textarea');
  const id = input?.id || uniqueId('field');
  if (input && !input.id) input.id = id;
  const hintNode = h('div', {class:'field-hint', id:id + '-hint', hidden:!hint}, hint);
  const errorNode = h('div', {class:'field-error', id:id + '-error', role:'alert', hidden:true});
  const labelNode = h(input ? 'label' : 'div', {class:input ? null : 'field-label', for:input ? id : null},
    h('span', {}, label), required && h('span', {class:'required', 'aria-hidden':'true'}, '*'), labelEnd);
  const el = h('div', {class:['form-field', className]}, labelNode, control, hintNode, errorNode);
  if (input && hint) input.setAttribute('aria-describedby', id + '-hint');
  if (input && required) input.setAttribute('aria-required', 'true');
  const box = control.classList?.contains('field-box') ? control : control.querySelector?.('.field-box');
  return {el, label:labelNode,
    setError(message) {
      errorNode.replaceChildren(icon('error'), message);
      errorNode.hidden = false;
      box?.classList.add('invalid');
      input?.setAttribute('aria-invalid', 'true');
      input?.setAttribute('aria-errormessage', id + '-error');
    },
    clearError() { errorNode.hidden = true; box?.classList.remove('invalid'); input?.removeAttribute('aria-invalid'); },
    setHint(node) { hintNode.replaceChildren(...[node].flat().filter(Boolean)); hintNode.hidden = !node; }};
}

export function textBox({value = '', type = 'text', placeholder, mono, readonly, disabled, multiline, rows = 4, autocomplete, prefix, suffix, onInput, name, inputmode} = {}) {
  const input = h(multiline ? 'textarea' : 'input', {type:multiline ? null : type, placeholder, readonly, disabled, autocomplete, name, inputmode,
    rows:multiline ? rows : null, class:[mono && 'mono'], spellcheck:mono ? 'false' : null, oninput:onInput});
  input.value = value ?? '';
  const box = h('div', {class:['field-box', readonly && 'readonly', disabled && 'disabled']}, prefix && h('span', {class:'prefix'}, prefix), input,
    suffix && h('span', {class:'suffix'}, suffix));
  return {box, input};
}

const MASK = '••••••••';
export function passwordBox({value = '', reveal, readonly, disabled, mono = true, suffix = [], onToggle, placeholder, autocomplete = 'off', hideToggle} = {}) {
  // known: the input holds the real value or what the user typed; edited: the user typed.
  let known = !reveal || value !== '', shown = false, edited = false;
  const input = h('input', {type:'password', readonly, disabled, autocomplete, placeholder, class:[mono && 'mono'], spellcheck:'false'});
  input.value = known ? value ?? '' : MASK;
  input.addEventListener('input', () => { edited = true; known = true; });
  input.addEventListener('blur', () => { if (!known) input.value = MASK; });
  const toggle = iconButton('eye', 'Toggle visibility', {pressed:false, disabled, onClick:async () => {
    if (!shown && !known) {
      try { input.value = await reveal(); known = true; }
      catch (error) { onToggle?.(error); return; }
    }
    shown = !shown;
    input.type = shown ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(shown));
    toggle.replaceChildren(icon(shown ? 'eye-slash' : 'eye'));
    onToggle?.(null, shown, input.value);
  }});
  // Typing replaces an unread secret, so the dots clear while the field has focus.
  input.addEventListener('focus', () => { if (!known && !readonly) input.value = ''; });
  const box = h('div', {class:['field-box', readonly && 'readonly', disabled && 'disabled']}, input,
    h('span', {class:'suffix'}, hideToggle ? null : toggle, suffix));
  return {box, input, toggle, revealed:() => shown, known:() => known, edited:() => edited,
    set(next) { input.value = next; known = true; edited = true; }};
}

export function selectBox({options = [], value, disabled, onChange, name} = {}) {
  const select = h('select', {disabled, name, onchange:onChange});
  const add = (parent, list) => {
    for (const o of list) {
      if (o.group) { const g = h('optgroup', {label:o.group}); add(g, o.options); parent.append(g); continue; }
      parent.append(h('option', {value:o.value ?? '', disabled:o.disabled}, o.label));
    }
  };
  add(select, options);
  if (value !== undefined && value !== null) select.value = value;
  const box = h('div', {class:['field-box', disabled && 'disabled']}, select);
  return {box, select};
}

export function textField(options) {
  const {box, input} = textBox(options);
  return {...formField({...options, control:box}), box, input};
}
export function passwordField(options) {
  const parts = passwordBox(options);
  return {...formField({...options, control:parts.box}), ...parts};
}
export function selectField(options) {
  const {box, select} = selectBox(options);
  return {...formField({...options, control:box}), box, select};
}

export function checkbox({label, checked, disabled, onChange, small = true, description}) {
  const input = h('input', {type:'checkbox', class:['checkbox', small && 'small'], checked, disabled, onchange:onChange});
  const el = h('label', {class:'check-field'}, input, h('span', {}, label, description && h('span', {class:'muted'}, ' ', description)));
  return {el, input};
}

export function switchCard({label, checked, onChange}) {
  const input = h('input', {type:'checkbox', role:'switch', class:'switch', checked, onchange:onChange});
  return {el:h('label', {class:'switch-card'}, h('span', {}, label), input), input};
}

export function checkRequired(field, value) {
  if (String(value ?? '').trim() === '') { field.setError(MESSAGES.required); return false; }
  field.clearError();
  return true;
}
export function checkEmail(field, value) {
  if (!checkRequired(field, value)) return false;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())) { field.setError(MESSAGES.email); return false; }
  field.clearError();
  return true;
}
export function checkMin(field, value, count) {
  if (!checkRequired(field, value)) return false;
  if (String(value).length < count) { field.setError(MESSAGES.min(count)); return false; }
  field.clearError();
  return true;
}
