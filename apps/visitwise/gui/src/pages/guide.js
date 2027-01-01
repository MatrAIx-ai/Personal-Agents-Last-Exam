// vw-well-guide /well-guide: routine visits as a checklist, one card for each person of the family, from their own visits
// (guide.js). My Visitwise shows the account holder's list in short. The page gives no advice: it says what is on record here.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {guideOf} from '../guide.js';
import {searchHref} from '../searchbar.js';
import {dateMedium, localDate, ageText} from '../format.js';
import {accountPage} from './account.js';

// The family's guide, the account holder first.
export async function readGuide(household) {
  const list = when => read('appointments.list', when).then(r => r.appointments || []);
  const [finished, booked] = await Promise.all([list({when: 'past', status: 'completed'}), list({when: 'upcoming'})]);
  const people = (household.patients || []).slice().sort((a, b) => (b.relationship === 'self') - (a.relationship === 'self'));
  return {guide: guideOf(people, [...finished, ...booked]), booked};
}

const visitLink = (a, text) => link('/appointments/' + encodeURIComponent(a.id), {class: 'ulink'}, text);
const progressText = g => g.done + ' of ' + g.lines.length + ' with a visit here';
const bar = g => h('div', {class: 'guide-bar', role: 'progressbar', 'aria-label': 'Routine visits of ' + g.person.first_name, 'aria-valuemin': '0', 'aria-valuemax': String(g.lines.length), 'aria-valuenow': String(g.done), 'aria-valuetext': progressText(g)},
  g.lines.map((l, i) => h('span', {class: i < g.done ? 'is-on' : ''})));
const mark = l => h('span', {class: 'guide-mark' + (l.last ? ' is-done' : ''), 'aria-hidden': 'true'}, l.last ? icon('check', 'icon-sm') : null);
const lineOf = (g, l) => h('li', {class: 'guide-line', dataset: {care: l.key}}, mark(l),
  h('div', {class: 'guide-what'}, h('h3', {}, l.label), h('p', {}, l.last ? ['Last visit ', visitLink(l.last, dateMedium(localDate(l.last.start))), ' with ' + l.last.provider.display_name] : 'No visit here yet'),
    l.next ? h('p', {}, 'Booked for ', visitLink(l.next, dateMedium(localDate(l.next.start)))) : null),
  link(searchHref(l.search), {class: 'btn btn-outline btn-small', 'aria-label': 'Look for ' + l.a + ' for ' + g.person.first_name}, 'Find a doctor'));
const listOf = g => h('ul', {class: 'guide-list'}, g.lines.map(l => lineOf(g, l)));

export async function wellGuidePage(ctx) {
  const household = await ctx.household(), today = await ctx.today(), {guide} = await readGuide(household);
  return accountPage(household, 'well-guide', {title: 'Well Guide', line: 'Routine visits at a glance: which of them each of you has had here, and when.', route: 'well-guide'},
    h('div', {class: 'cards'}, guide.map(g => h('section', {class: 'card guide-card', dataset: {id: g.person.id}, 'aria-label': g.person.first_name},
      h('div', {class: 'guide-head'}, h('div', {}, h('h2', {}, g.person.first_name + ' ' + g.person.last_name), h('p', {class: 'muted small'}, ageText(g.person.birth_date, today))), h('p', {class: 'guide-count'}, progressText(g))), bar(g), listOf(g)))),
    h('p', {class: 'muted small guide-note'}, 'This list knows only the visits booked here, not those you had elsewhere. It does not say who needs which visit, or how often: that is a question for your own clinician.'));
}

// On My Visitwise: the account holder's list, and how far the others are.
export function guideInShort(guide) {
  const [me, ...others] = guide;
  if (!me) return null;
  return h('section', {class: 'home-guide', 'aria-label': 'Well Guide'}, h('div', {class: 'section-head'}, h('h2', {class: 'section-title'}, 'Well Guide'), link('/well-guide', {class: 'ulink'}, 'Open the guide')),
    h('div', {class: 'guide-short'}, h('p', {class: 'guide-count'}, me.person.first_name + ': ' + progressText(me)), bar(me),
      h('ul', {class: 'guide-ticks'}, me.lines.map(l => h('li', {}, mark(l), h('span', {}, l.label), h('span', {class: 'muted small'}, l.last ? dateMedium(localDate(l.last.start)) : 'No visit here yet')))),
      others.length ? h('p', {class: 'muted small'}, others.map(g => g.person.first_name + ': ' + progressText(g)).join(' · ')) : null));
}
