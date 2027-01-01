// Fasting (/more/fasting[?show=N]): the fast that is running or scheduled, measured against the App's clock, a quick start from the
// patterns when there is none, the statistics, and the history with N ended fasts shown. Reads morselog.fasting.get and
// fasting.list; the dialogs of dialogs/fast.js do the writing, except "start now", a small dialog of its own.
import {h, icon} from '../dom.js';
import {read} from '../bridge.js';
import {ring, bar} from '../charts.js';
import {modal, writer, toast} from '../dialog.js';
import {instant, localParts, dateMedium, time, grouped} from '../format.js';
import {openFast, openEndFast, hoursText, planName, goalAt, hoursUntil} from '../dialogs/fast.js';
import {helpMark} from '../dialogs/answer.js';

const PAGE = 20;
const longWhen = iso => dateMedium(localParts(iso).date) + ', ' + time(iso);
const fact = (label, value) => h('div', {class: 'fast-fact'}, h('dt', {}, label), h('dd', {}, value));

function startNow({fast, refresh}) {
  const m = modal({title: 'Start now?', cls: 'modal-small modal-fast'});
  const w = writer(m, {reload: refresh});
  m.body.append(h('p', {class: 'confirm-text'}, 'The fast planned for ' + instant(fast.start_at) + ' will start at the present time instead.'));
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: async () => {
      const {now} = await read('fasting.get', {});
      await w.submit('fasting.update', {fast_id: fast.id, start_at: now}, async () => { m.close(); toast('Fast started'); await refresh(); });
    }}, 'START NOW'));
}
function currentCard({view, refresh}) {
  const {now, current: fast} = view;
  const clock = h('p', {class: 'fast-clock muted'}, 'Measured at ' + longWhen(now) + ', the time in this account.',
    h('button', {type: 'button', class: 'link-btn', onclick: refresh}, 'UPDATE'));
  if (!fast) {
    return h('section', {class: 'card fast-card', 'aria-label': 'Current fast'}, h('h2', {class: 'card-title card-title-lg'}, 'No fast is running'),
      h('p', {class: 'card-desc'}, 'Choose a pattern. You can start it now, set an earlier start, or plan it for later.'),
      h('div', {class: 'quick-plans'}, [...view.presets, {id: 'custom', name: 'Own length', about: 'From 1 to 72 hours'}].map(p =>
        h('button', {type: 'button', class: 'quick-plan', dataset: {preset: p.id}, onclick: () => openFast({preset: p.id, refresh})}, h('strong', {}, p.name), h('span', {}, p.about)))));
  }
  const waiting = Date.parse(fast.start_at) > Date.parse(now), goal = goalAt(fast.start_at, fast.goal_hours), left = hoursUntil(now, goal), met = !waiting && left <= 0;
  const edit = h('button', {type: 'button', class: 'btn', onclick: () => openFast({fast, refresh})}, icon('edit', 'icon inline-icon'), 'EDIT');
  return h('section', {class: 'card fast-card', 'aria-label': 'Current fast'},
    h('div', {class: 'fast-now'},
      ring({size: 200, stroke: 15, fraction: waiting ? 0 : fast.hours / fast.goal_hours, color: met ? 'ring-green' : 'ring-fast', value: hoursText(waiting ? hoursUntil(now, fast.start_at) : fast.hours),
        unit: waiting ? 'until it starts' : 'of ' + hoursText(fast.goal_hours), title: waiting ? 'Starts in ' + hoursText(hoursUntil(now, fast.start_at)) : hoursText(fast.hours) + ' of ' + hoursText(fast.goal_hours)}),
      h('div', {class: 'fast-info'},
        h('h2', {class: 'card-title card-title-lg'}, waiting ? 'Your next fast' : met ? 'Goal reached' : 'You are fasting'),
        h('dl', {class: 'fast-facts'}, fact('Pattern', planName(fast)), fact(waiting ? 'Starts' : 'Started', longWhen(fast.start_at)), fact('Goal', longWhen(goal)),
          waiting ? null : fact(met ? 'Past the goal' : 'Still to go', hoursText(Math.abs(left)))),
        fast.note ? h('p', {class: 'fast-quote'}, fast.note) : null,
        h('div', {class: 'fast-actions'}, waiting ? h('button', {type: 'button', class: 'btn btn-primary', onclick: () => startNow({fast, refresh})}, 'START NOW')
          : h('button', {type: 'button', class: 'btn btn-primary', onclick: () => openEndFast({fast, now, refresh})}, 'END FAST'), edit))),
    clock);
}

function statsCard(stats) {
  const tile = (id, label, value, detail) => h('div', {class: 'stat', dataset: {stat: id}}, h('span', {class: 'stat-label'}, label), h('strong', {class: 'stat-value'}, value), h('span', {class: 'stat-detail'}, detail));
  const none = !stats.completed, share = none ? 0 : Math.round(stats.goals_met / stats.completed * 100);
  return h('section', {class: 'card', 'aria-label': 'Statistics'}, h('h2', {class: 'card-title card-title-lg'}, 'Statistics'), h('div', {class: 'stats'},
    tile('completed', 'Fasts ended', String(stats.completed), none ? 'None yet' : stats.goals_met + ' reached the goal (' + share + '%)'),
    tile('longest', 'Longest', hoursText(stats.longest_hours), none ? 'None yet' : 'Your record so far'),
    tile('total', 'Hours fasted', hoursText(stats.total_hours), none ? 'None yet' : 'About ' + Math.round(stats.total_hours / 24 * 10) / 10 + ' days in all'),
    tile('average', 'Average', stats.average_hours === null ? '–' : hoursText(stats.average_hours), none ? 'None yet' : stats.completed < 7 ? 'Over all your fasts' : 'Over the last seven fasts')));
}

function historyCard({list, refresh, more}) {
  const row = f => {
    const share = f.hours / f.goal_hours, met = share >= 1;
    return h('li', {class: 'fast-row', dataset: {fastId: f.id}},
      h('div', {class: 'fast-when'}, h('strong', {}, longWhen(f.start_at)), h('span', {}, 'to ' + longWhen(f.end_at)), f.note ? h('span', {class: 'fast-row-note'}, f.note) : null),
      h('span', {class: 'fast-plan'}, planName(f)), h('strong', {class: 'fast-hours'}, hoursText(f.hours)),
      h('div', {class: 'fast-goal'}, bar(share, met ? 'fill-green' : 'fill-short'), h('span', {}, Math.round(share * 100) + '% of the goal')),
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Edit the fast of ' + longWhen(f.start_at), title: 'Edit or delete', onclick: () => openFast({fast: f, refresh})}, icon('edit')));
  };
  return h('section', {class: 'card fast-history', 'aria-label': 'History'}, h('h2', {class: 'card-title card-title-lg'}, 'History'),
    list.fasts.length ? [h('div', {class: 'fast-row fast-cols', 'aria-hidden': 'true'}, ['Start and end', 'Pattern', 'Fasted', 'Goal', ''].map(x => h('span', {}, x))),
      h('ol', {class: 'fast-list'}, list.fasts.map(row)),
      h('p', {class: 'list-foot'}, 'Showing ' + list.fasts.length + ' of ' + grouped(list.total) + '. ', list.fasts.length < list.total ? h('button', {type: 'button', class: 'link-btn', onclick: more}, 'SHOW OLDER FASTS') : null)]
      : h('p', {class: 'list-empty'}, 'Fasts you end are listed here with their length and goal.'));
}

export async function fastingPage(ctx) {
  const asked = Number(ctx.query.get('show')), show = Number.isInteger(asked) && asked > 0 ? Math.min(500, asked) : PAGE;
  const view = await read('fasting.get', {}), list = await read('fasting.list', {limit: show});
  const refresh = () => ctx.refresh();
  const more = () => { ctx.setQuery({show: String(show + PAGE)}); return refresh(); };
  const node = h('div', {class: 'fasting-page'},
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Fasting', helpMark('fasting', 'the fasting timer')), h('p', {class: 'page-desc'}, 'Time a fast, plan the next one, and look back at the ones you finished.')),
      view.current ? null : h('button', {type: 'button', class: 'btn btn-primary', onclick: () => openFast({refresh})}, 'START A FAST')),
    h('div', {class: 'fasting-grid'}, h('div', {class: 'fasting-col'}, currentCard({view, refresh}), statsCard(view.stats)), historyCard({list, refresh, more})),
    h('p', {class: 'footnote'}, 'A pattern such as 16:8 means 16 hours without food and 8 hours in which you eat. Morselog only keeps the time: it does not advise for or against fasting. If you have a health condition, are pregnant or take medicine, ask a health professional first.'));
  return {title: 'Fasting', node};
}
