// What a person typed or chose in a form and has not saved. A dialog asks before it drops such work (dialog.js); so do the forms of a
// page that have a button of their own to save (`pageForm`, asked by router.js). A search and a password are no work.
const TYPED = 'textarea, input:not([type="search"], [type="password"], [type="radio"], [type="checkbox"])', CHOSEN = 'select, input[type="radio"], input[type="checkbox"]';
const held = el => (el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value);

// Compares each field with what it held before it was first touched, or from the start with `now`. With `choices` the menus, boxes and
// radio buttons count too.
export function track(root, {choices = false, now = false} = {}) {
  const first = new Map(), kinds = choices ? TYPED + ', ' + CHOSEN : TYPED, note = el => { if (el && el.matches(kinds) && !first.has(el)) first.set(el, held(el)); };
  const touch = ({target}) => note(target.closest('label')?.control || target);
  root.addEventListener('pointerdown', touch, true);
  root.addEventListener('focusin', touch);
  const all = () => { for (const el of root.querySelectorAll(kinds)) note(el); };
  if (now) all();
  return {
    changed: () => [...first].filter(([el, was]) => root.contains(el) && held(el) !== was).map(([el]) => el),
    // What the fields hold now is saved, or is the start of another form in the same place.
    settle() { first.clear(); all(); }
  };
}

let forms = [];      // {name, root, work, own}; those of a page that is being drawn stand beside those of the page on the screen
// `name` finds the form again when its page is drawn anew. A form whose work is not in fields has its `own` {dirty(), take(), give(x)}.
export function pageForm(name, root, own = null) {
  const work = track(root, {choices: true, now: true});
  forms.push({name, root, work, own});
  return work;
}
const open = () => forms.filter(f => f.root.isConnected);
export const unsavedForms = () => open().some(f => (f.own ? f.own.dirty() : f.work.changed().length > 0));
export const settleForms = near => { for (const f of open()) if (f.root.contains(near) || near.contains(f.root)) f.work.settle(); };
// A page that is read again while something is typed in it keeps what was typed (`keep`): take() before the new one replaces it, and the
// function it returns after.
const nameOf = el => [el.getAttribute('aria-label'), el.labels?.[0]?.textContent, el.name, el.type === 'radio' ? el.value : ''].join('|');
export function takeWork(keep) {
  const kept = (keep ? open() : []).map(f => [f.name, f.own ? (f.own.dirty() ? [f.own.take()] : []) : f.work.changed().map(el => ({name: nameOf(el), value: held(el)}))]).filter(([, list]) => list.length);
  return () => {
    forms = open();
    for (const [name, list] of kept) {
      const f = forms.find(x => x.name === name);
      if (!f) continue;
      if (f.own) { f.own.give(list[0]); continue; }
      for (const x of list) {
        const el = [...f.root.querySelectorAll(TYPED + ', ' + CHOSEN)].find(e => nameOf(e) === x.name);
        if (!el || held(el) === x.value) continue;
        if (typeof x.value === 'boolean') el.checked = x.value; else el.value = x.value;
        for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, {bubbles: true}));
      }
    }
  };
}
window.addEventListener('beforeunload', ev => { if (unsavedForms()) ev.preventDefault(); });
