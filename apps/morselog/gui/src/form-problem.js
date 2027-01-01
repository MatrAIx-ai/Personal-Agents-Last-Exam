// A field that is wrong, in a form that may be longer than the window. The form says what is wrong (forms.js shows it at
// one place), the field is outlined and gets the focus. When the two cannot be seen together, the message also stands
// beside the field. The next change in the form takes the message, the outline and the note away.
import {h} from './dom.js';

// fieldProblem(form, () => root) -> say(message, field, code). `form` is a form of pageForms, `root` the node it covers.
export function fieldProblem(form, root) {
  let undo = null;
  const clear = () => { if (undo) undo(); undo = null; };
  return (message, field, code = 'required') => {
    clear();
    root().addEventListener('input', clear, {once: true});
    form.error({code, message});
    if (!field) return;
    const known = field.getAttribute('aria-invalid');      // the amounts of a food list keep their own mark
    field.setAttribute('aria-invalid', 'true');
    field.focus();
    const at = form.el.getBoundingClientRect(), beside = at.top < 64 || at.bottom > innerHeight ? h('p', {class: 'inline-error field-problem'}, message) : null;
    if (beside) {
      const name = field.closest('tr')?.querySelector('.fl-name');
      if (name) name.append(beside); else (field.closest('.size-row, .fd-form, .set-control > .field') || field).after(beside);
      field.scrollIntoView({block: 'center'});
    }
    undo = () => { if (beside) beside.remove(); if (known !== 'true') field.removeAttribute('aria-invalid'); };
  };
}

// A change made with a button (a food added, a row removed, another tab) corrects a form as typing does.
export const changed = root => { root.dispatchEvent(new Event('input')); };
