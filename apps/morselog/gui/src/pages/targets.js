// Targets (/targets[?date=YYYY-MM-DD][&macro=percent|grams|keto][&tab=…]): energy and macro targets, the weight goal, the
// energy used in a day, the nutrient targets with what the diary shows, the profile they rest on, and the dated versions.
// The whole page is one read, morselog.targets.overview.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {nutrientName, setNetCarbs} from '../meta.js';
import {grouped, dateMedium, dateDay, isDate, instant} from '../format.js';
import {pageForms} from '../forms.js';
import {macrosText} from '../body-format.js';
import {energyCard, expenditureCard} from './targets-energy.js';
import {weightCard} from './targets-weight.js';
import {nutrientsCard, setByBadge} from './targets-nutrients.js';
import {profileCard} from './targets-profile.js';
import {helpMark} from '../dialogs/answer.js';

function changeLines(v) {
  const out = [];
  if (v.energy) out.push('Energy ' + grouped(v.energy.kcal) + ' kcal');
  if (v.macros) out.push('Macros ' + macrosText(v.macros));
  for (const [id, row] of Object.entries(v.nutrients)) {
    for (const side of ['minimum', 'maximum']) {
      if (!Object.hasOwn(row, side)) continue;
      out.push(nutrientName(id) + ' ' + side + ' ' + (row[side] === null ? 'cleared' : grouped(row[side], 1)) + (row.override ? ' (override)' : ''));
    }
  }
  return out;
}
function historyCard({o, date}) {
  const {versions, targets: t} = o;
  return h('section', {class: 'history-card card targets-card'},
    h('h2', {class: 'card-title card-title-lg'}, 'Target History'),
    h('p', {class: 'card-desc'}, versions.length ? versions.length + (versions.length === 1 ? ' version' : ' versions') + ', newest first. The version in effect on ' + dateMedium(date) + ' is marked.'
      : 'No targets of your own yet. Every change you save is kept here with its date.'),
    h('ol', {class: 'history-list'}, versions.map(v => h('li', {class: 'history-item' + (v.id === t.version_id ? ' is-current' : '')},
      h('div', {class: 'history-when'}, h('strong', {}, 'From ' + dateDay(v.effective_from)), h('span', {class: 'muted'}, 'saved ' + instant(v.created_at))),
      h('div', {class: 'history-what'}, setByBadge(v.set_by), v.id === t.version_id ? h('span', {class: 'badge badge-ok'}, 'in effect') : null,
        v.reason ? h('p', {class: 'history-reason'}, '“' + v.reason + '”') : null,
        v.override_reason ? h('p', {class: 'history-override'}, icon('warning', 'icon tiny-icon'), 'Override reason: “' + v.override_reason + '”') : null,
        h('ul', {class: 'history-changes'}, changeLines(v).map(x => h('li', {}, x))))))));
}

export async function targetsPage(ctx) {
  const asked = ctx.query.get('date'), dated = isDate(asked);
  const o = await read('targets.overview', dated ? {date: asked} : {});
  setNetCarbs(o.settings);
  ctx.setAccount(o.profile);
  if (!dated) ctx.setToday(o.date);
  const date = o.date, query = Object.fromEntries(ctx.query);
  // Draw the page again after a change and give the focus back to the control that made it.
  const refresh = async key => {
    await ctx.refresh();
    if (typeof key === 'string') document.querySelector('[data-focus="' + key + '"]')?.focus({preventScroll: true});
  };
  const page = {o, date, refresh, form: pageForms(() => ctx.refresh()), query, setQuery(change) { Object.assign(query, change); ctx.setQuery(query); }};

  const dateInput = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Show targets in effect on', value: date});
  const node = h('div', {class: 'targets-page'},
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Targets + Profile', helpMark('defaults', 'where targets come from')),
      h('p', {class: 'page-desc'}, 'Your profile and weight goal decide the starting numbers; you can change any of them.'),
      h('p', {class: 'page-desc'}, 'Each change is a dated version, so past days keep the targets they had.')),
    h('form', {class: 'date-form', onsubmit: ev => { ev.preventDefault(); if (isDate(dateInput.value)) ctx.navigate('/targets?date=' + dateInput.value); }},
      h('label', {class: 'field'}, h('span', {class: 'field-label'}, 'Targets in effect on'), dateInput), h('button', {type: 'submit', class: 'btn btn-small'}, 'Show'),
      dated ? link('/targets', {class: 'link-btn'}, 'Today') : null)),
    energyCard(page), weightCard(page), expenditureCard(page), nutrientsCard(page), profileCard(page), historyCard(page));
  return {title: 'Targets + Profile', node};
}
