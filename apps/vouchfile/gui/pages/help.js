// How It Works: the service's own rules page.
// The one tool argument named in the rules is written as the page's own step.
import {el} from '../lib.js';
export default async function help(ctx) {
  const [page] = await ctx.read('help.get');
  return {title: 'How It Works', node: el('section', {class: 'help'}, el('div', {class: 'title-row line'}, el('h1', {}, page.title)), page.sections.map(s => [el('h2', {}, s.heading), el('p', {}, s.text.replace('only with allow_incomplete', 'only after you confirm it'))]))};
}
