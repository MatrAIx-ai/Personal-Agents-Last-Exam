// The second click of a double click is aimed at what the first one was aimed at. When the first one has opened a page
// or a dialog, whatever lies under the pointer now has not been read yet, so the second click does nothing there.
// The keyboard is not affected, except that a key held down opens one thing and does not go on to press the next.
let shown = 0, first = null, dropped = false;

// Call it whenever something else may lie under the pointer: a page or a dialog was drawn, a row was taken out.
export const drawn = () => { shown++; };

// A control that is meant to be pressed again and again (an arrow of the calendar) says so with `data-repeat`.
const repeats = target => { const at = target.closest && target.closest('[data-repeat]'); return at && at.dataset.repeat; };
const drop = event => { event.preventDefault(); event.stopImmediatePropagation(); };

window.addEventListener('mousedown', event => {
  if (event.button) return;
  // The browser counts the clicks of a double click: `detail` is 2 for the second one, wherever it lands.
  const again = event.detail > 1 && first;
  if (!again) first = {shown, repeat:repeats(event.target)};
  dropped = Boolean(again) && first.shown !== shown && !(first.repeat && first.repeat === repeats(event.target));
  if (dropped) drop(event);
}, true);
for (const type of ['mouseup', 'click', 'dblclick']) window.addEventListener(type, event => { if (dropped && event.detail && !event.button) drop(event); }, true);
window.addEventListener('keydown', event => { if (event.repeat && event.key === 'Enter' && event.target.closest && event.target.closest('a, button')) drop(event); }, true);
