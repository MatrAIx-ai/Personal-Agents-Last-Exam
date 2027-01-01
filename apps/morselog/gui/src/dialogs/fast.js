// Fasting dialogs. openFast() starts or schedules a fast, or corrects one; with no fast given it opens the one that is running or
// scheduled, because there is only ever one. openEndFast() ends the running fast. Times are the account's, and "now" is the
// App's own clock (morselog.fasting.get), never the browser's.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, confirm} from '../dialog.js';
import {errorText} from '../meta.js';
import {instant, localParts, localInstant} from '../format.js';

const HOUR = 3600000;
export function hoursText(hours) {
  const minutes = Math.round(hours * 60), part = minutes % 60, whole = Math.floor(minutes / 60);
  return (whole || !part ? whole.toLocaleString('en-US') + ' h' : '') + (whole && part ? ' ' : '') + (part ? part + ' min' : '');
}
// "16:8", "24 hours", or the goal of a length the person chose.
export const planName = fast => (fast.preset === 'custom' ? hoursText(fast.goal_hours) : /^\d+-\d+$/.test(fast.preset) ? fast.preset.replace('-', ':') : fast.goal_hours + ' hours');
export const goalAt = (startAt, goalHours) => new Date(Date.parse(startAt) + goalHours * HOUR).toISOString();
export const hoursUntil = (from, to) => (Date.parse(to) - Date.parse(from)) / HOUR;
// The App's message names the exact rule a time broke.
const explain = e => (e.code !== 'stale_version' && e.message && !/inputSchema/.test(e.message) ? e.message : null);

// A date and a time field. value() is null while they show what they were set to, so an unchanged time is not sent.
function moment(label, iso) {
  const at = localParts(iso);
  const day = h('input', {type: 'date', class: 'date-input', 'aria-label': label + ' date', value: at.date});
  const clock = h('input', {type: 'time', class: 'time-input', 'aria-label': label + ' time', value: at.time});
  return {
    node: h('div', {class: 'moment'}, field(label + ' date', day), field('Time', clock)),
    get filled() { return !!(day.value && clock.value); },
    get iso() { return localInstant(day.value, clock.value); },
    get changed() { return day.value !== at.date || clock.value !== at.time; },
    listen(fn) { day.addEventListener('input', fn); clock.addEventListener('input', fn); }
  };
}
const noteField = value => h('textarea', {class: 'text-input fast-note', rows: '2', maxlength: '500', 'aria-label': 'Note', value});

async function removeFast(w, fast, done) {
  const open = fast.end_at === null;
  if (!await confirm({title: open ? 'Delete this fast without ending it?' : 'Delete this fast?', text: planName(fast) + ', from ' + instant(fast.start_at) + ', will be removed from your history and statistics.', yes: 'Delete', danger: true})) return;
  await w.submit('fasting.delete', {fast_id: fast.id}, async () => { toast('Fast deleted'); await done(); });
}

export function openFast({fast = null, preset, refresh}) {
  if (document.querySelector('dialog.modal-fast')) return null;
  const m = modal({title: fast ? 'Edit fast' : 'Start a fast', cls: 'modal-fast'});
  const body = h('div', {class: 'fast-form'}, h('p', {class: 'detail-empty'}, 'Loading…'));
  const foot = h('div', {class: 'fast-foot'}, h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'));
  m.body.append(body);
  m.foot.append(foot);

  function draw(view) {
    // After a conflict the form shows the fast as it is now; a fast still being planned keeps what was typed.
    const w = writer(m, {explain, reload: async () => {
      await refresh();
      const latest = await read('fasting.get', {}), known = fast && [latest.current, ...(await read('fasting.list', {limit: 500})).fasts].find(f => f && f.id === fast.id);
      if (fast && !known) throw Object.assign(new Error('This fast was deleted.'), {code: 'gone'});
      if (known) fast = known;
      if (fast || latest.current) draw(latest);
    }});
    if (!fast && view.current) { fast = view.current; m.head.querySelector('.modal-title').textContent = 'Your current fast'; }
    const now = view.now, running = fast && fast.end_at === null, waiting = running && Date.parse(fast.start_at) > Date.parse(now);
    const chosen = {preset: fast ? fast.preset : preset || '16-8'};
    const custom = h('input', {type: 'number', class: 'num-input', min: '1', max: '72', step: '0.5', 'aria-label': 'Hours', value: fast && fast.preset === 'custom' ? String(fast.goal_hours) : '',
      onfocus: () => pick('custom'), oninput: () => preview()});
    const plans = [...view.presets, {id: 'custom', name: 'Own length', about: 'From 1 to 72 hours'}].map(p => h('label', {class: 'plan', dataset: {preset: p.id}},
      h('input', {type: 'radio', name: 'fast-plan', value: p.id, checked: p.id === chosen.preset, onchange: () => pick(p.id)}),
      h('span', {class: 'plan-text'}, h('strong', {}, p.name), h('span', {}, p.about))));
    const customRow = h('div', {class: 'plan-custom'}, field('Hours', custom));
    const start = moment('Start', fast ? fast.start_at : now), end = fast && !running ? moment('End', fast.end_at) : null;
    const note = noteField(fast ? fast.note : '');
    const summary = h('p', {class: 'fast-summary', role: 'status'});
    const goal = () => (chosen.preset === 'custom' ? Number(custom.value) : view.presets.find(p => p.id === chosen.preset).goal_hours);
    const save = h('button', {type: 'button', class: 'btn btn-primary', onclick: () => submit()}, 'SAVE');

    function pick(id) {
      chosen.preset = id;
      for (const r of body.querySelectorAll('input[name="fast-plan"]')) r.checked = r.value === id;
      customRow.hidden = id !== 'custom';
      if (id === 'custom' && document.activeElement !== custom) custom.focus();
      preview();
    }
    function preview() {
      const hours = goal();
      if (!(hours > 0) || !start.filled || (end && !end.filled)) { summary.textContent = 'Fill in the length and the times.'; return; }
      const from = start.changed || fast ? start.iso : now, ahead = hoursUntil(now, from);
      if (end) summary.textContent = 'Fasted ' + hoursText(Math.max(0, hoursUntil(from, end.iso))) + ' of ' + hoursText(hours) + '.';
      else summary.textContent = (ahead > 0 ? 'Starts in ' + hoursText(ahead) + '. ' : ahead < 0 ? hoursText(-ahead) + ' in already. ' : '') + 'Goal: ' + instant(goalAt(from, hours)) + '.';
      if (!fast) save.textContent = ahead > 0 ? 'SCHEDULE' : 'START';
    }
    async function submit() {
      const hours = goal();
      if (!(hours > 0)) { m.error({message: 'Enter how many hours the fast should last.'}); custom.focus(); return; }
      if (!start.filled || (end && !end.filled)) { m.error({message: 'Enter both a date and a time.'}); return; }
      const plan = chosen.preset === 'custom' ? {goal_hours: hours} : {preset: chosen.preset};
      if (!fast) {
        await w.submit('fasting.start', {...plan, ...(start.changed ? {start_at: start.iso} : {}), ...(note.value.trim() ? {note: note.value.trim()} : {})}, async r => {
          m.close(); toast(r.fast.hours || r.fast.start_at === now ? 'Fast started' : 'Fast scheduled for ' + instant(r.fast.start_at)); await refresh();
        });
        return;
      }
      const args = {...(chosen.preset !== fast.preset || hours !== fast.goal_hours ? plan : {}), ...(start.changed ? {start_at: start.iso} : {}),
        ...(end && end.changed ? {end_at: end.iso} : {}), ...(note.value !== fast.note ? {note: note.value.trim()} : {})};
      if (!Object.keys(args).length) { m.error({message: 'Nothing changed, so there is nothing to save.'}); return; }
      await w.submit('fasting.update', {fast_id: fast.id, ...args}, async () => { m.close(); toast('Fast saved'); await refresh(); });
    }

    start.listen(preview);
    if (end) end.listen(preview);
    clear(body, h('fieldset', {class: 'plans'}, h('legend', {class: 'field-label'}, 'How long'), plans), customRow, start.node, end ? end.node : null, summary, field('Note (optional)', note));
    clear(foot, fast ? h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: () => removeFast(w, fast, async () => { m.close(); await refresh(); })}, icon('trash', 'icon inline-icon'), 'DELETE') : null,
      h('span', {class: 'spacer'}), h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'),
      running && !waiting ? h('button', {type: 'button', class: 'btn', onclick: async () => { if (await m.leave()) openEndFast({fast, now, refresh}); }}, 'END FAST') : null, save);
    customRow.hidden = chosen.preset !== 'custom';
    preview();
    body.querySelector('input:checked').focus();
  }
  read('fasting.get', {}).then(view => { if (m.open) draw(view); },
    e => { clear(body, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e))); });
  return m;
}

export function openEndFast({fast, now, refresh}) {
  if (document.querySelector('dialog.modal-fast')) return null;
  const m = modal({title: 'End fast', cls: 'modal-small modal-fast', subtitle: planName(fast) + ', since ' + instant(fast.start_at)});
  const w = writer(m, {explain, reload: async () => { await refresh(); }});
  const end = moment('End', now), note = noteField(fast.note), summary = h('p', {class: 'fast-summary', role: 'status'});
  function preview() {
    const hours = end.filled ? hoursUntil(fast.start_at, end.changed ? end.iso : now) : 0;
    summary.textContent = hours > 0 ? hoursText(hours) + ' of ' + hoursText(fast.goal_hours) + (hours >= fast.goal_hours ? ', goal reached.' : ', ' + hoursText(fast.goal_hours - hours) + ' short of the goal.') : 'The end must be after the start.';
  }
  end.listen(preview);
  preview();
  m.body.append(h('div', {class: 'fast-form'}, end.node, summary, field('Note (optional)', note)));
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: async () => {
      if (!end.filled) { m.error({message: 'Enter both a date and a time.'}); return; }
      await w.submit('fasting.end', {...(end.changed ? {end_at: end.iso} : {}), ...(note.value !== fast.note ? {note: note.value.trim()} : {})}, async r => {
        m.close(); toast('Fast ended after ' + hoursText(r.fast.hours)); await refresh();
      });
    }}, 'END FAST'));
  return m;
}
