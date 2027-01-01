// How a person left the pages: folded groups, notes that were put away, the switches of a card, the menu. This browser keeps it, so
// a reload and the next visit look the same. Nothing of it is part of the diary.
const KEY = 'morselog.view';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const view = load();
export function keepView(changes) {
  Object.assign(view, changes);
  try { localStorage.setItem(KEY, JSON.stringify(view)); } catch { /* without storage it lasts as long as the page */ }
}
