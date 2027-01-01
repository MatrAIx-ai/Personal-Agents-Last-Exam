// An account can have stopped logging months ago. Where a day or a period holds no food, this line names the last day that
// does and leads there. It stays hidden when that is no help: nothing was ever logged, or only yesterday.
import {h} from './dom.js';
import {read} from './bridge.js';
import {addDays} from './format.js';

export function lastFood(before, words, cls = 'form-note') {
  const line = h('p', {class: cls + ' last-food', hidden: true});
  read('account.get', {}).then(({last_date: day}) => {
    if (!day || day >= addDays(before, -1)) return;
    line.append(...words(day));
    line.hidden = false;
  }, () => {});
  return line;
}
// The four weeks that end on a day, as the reports name a period in their address.
export const fourWeeksTo = day => ({from: addDays(day, -27), to: day});
