import {el, box, span, p, btn, icon, iconBtn, link, fill, field, input, select, check, radios, segmented, dayPicker, slider, toggle, dialog, actions, formDialog, confirmDialog, primary, secondary, empty, menuBtn, unavailable, toast, DAYS, hasIcon} from './ui.js';
import {state, device, room, roomName, people, member, scenes, routines, modeLabel, SECURITY, byName, controls, states, SENSORS, readAction, buildAction, actionText, actionTitle, triggerText, conditionText, TRIGGER_ICONS, summaryLine, unitText, daysText, clockText, errorText, here} from './household.js';
import {glyph} from './pictures.js';

const ICONS = {sun: '#f5a623', moon: '#6c63d9', home: '#2f9e6e', away: '#e0714a', light: '#e8b100', lock: '#4a6fa5', shield: '#3b7dd8', thermo: '#e2574c', blind: '#8a6fb0', garage: '#6d7b8d', camera: '#4f8fa8', bell: '#e58a2b', coffee: '#9a6a4a', drop: '#2a9fd6', leaf: '#5aa845', movie: '#c2507f'};
const iconOf = a => (ICONS[a.icon] ? a.icon : a.scene_id ? 'sun' : {clock: 'sun', sunset: 'moon', sunrise: 'sun', member_arrives: 'home', member_leaves: 'away', security_changed: 'shield'}[a.trigger?.kind] || 'home');
export function badge(a) {
  const k = iconOf(a);
  const b = span('auto-icon', icon(k));
  b.style.background = ICONS[k];
  return b;
}
const brief = a => a.actions.slice(0, 2).map(x => (x.kind === 'device' ? actionTitle(x) + ': ' + actionText(x) : actionText(x))).join(', ') + (a.actions.length > 2 ? ' +' + (a.actions.length - 2) : '');
export const whenText = r => [summaryLine(triggerText(r.trigger)), ...r.conditions.map(c => (c.kind === 'days' ? daysText(c.days) : summaryLine(conditionText(c))))].join(' · ');
export const runScene = s => state.write('scenes.run', {scene_id: s.scene_id}, s.name + ' ran');
export const runRoutine = r => state.write('routines.run_now', {routine_id: r.routine_id}, r.name + ' ran');
export const flip = r => state.write(r.enabled ? 'routines.disable' : 'routines.enable', {routine_id: r.routine_id});
export const removeAuto = (a, after) => confirmDialog('Delete ' + a.name + '?', 'This ' + (a.scene_id ? 'scene' : 'routine') + ' will be deleted for everyone in ' + here().name + '.', 'Delete', async () => {
  await state.save(a.scene_id ? 'scenes.delete' : 'routines.delete', a.scene_id ? {scene_id: a.scene_id} : {routine_id: a.routine_id}, 'Deleted');
  after && after();
});

let filter = 'all';
export function automationsPage() {
  const S = scenes(), R = routines();
  const create = box('row center', link('/automations/new', [icon('plus'), 'Create routine'], {class: 'btn primary'}), link('/automations/new-scene', [icon('plus'), 'Create scene'], {class: 'btn glass'}));
  if (!S.length && !R.length) return empty('No automations yet', 'Set up your home automation to control devices together or on a schedule.', create);
  const cats = [...new Set(R.map(r => r.category).filter(Boolean))].sort();
  const tabs = [['all', 'All'], ['manual', 'Scenes'], ['auto', 'Routines'], ...cats.map(c => ['c:' + c, c])];
  if (!tabs.some(t => t[0] === filter)) filter = 'all';
  const showS = filter === 'all' || filter === 'manual' ? S : [];
  const showR = filter === 'manual' ? [] : filter === 'all' || filter === 'auto' ? R : R.filter(r => 'c:' + r.category === filter);
  const manual = [...showS, ...showR.filter(r => r.trigger.kind === 'manual')];
  const auto = showR.filter(r => r.trigger.kind !== 'manual');
  const editUrl = a => (a.scene_id ? '/automations/scene/' : '/automations/routine/') + encodeURIComponent(a.scene_id || a.routine_id);
  const tools = a => menuBtn('dots', a.name + ' options', () => [
    {label: 'Edit', href: editUrl(a)},
    a.routine_id && a.enabled && {label: 'Run now', run: () => runRoutine(a)},
    {label: 'Duplicate', href: editUrl(a) + '?copy=1'},
    {label: 'Delete', danger: true, run: () => removeAuto(a)}]);
  const attrs = a => (a.scene_id ? {'data-scene-id': a.scene_id} : {'data-routine-id': a.routine_id});
  return box('autos',
    box('autos-bar', el('div', {class: 'chips', role: 'tablist', 'aria-label': 'Filter automations'}, tabs.map(([k, l]) => btn(l, () => { filter = k; state.render(); }, {class: 'chip' + (filter === k ? ' on' : ''), role: 'tab', 'aria-selected': String(filter === k)}))), create),
    manual.length ? el('section', {class: 'auto-section'}, el('h2', {}, 'Scenes'), box('scene-grid', manual.map(a => el('article', {class: 'scene-card', ...attrs(a)},
      btn([badge(a), span('play-dot', icon('play'))], () => (a.scene_id ? runScene(a) : runRoutine(a)), {class: 'scene-run', 'aria-label': 'Run ' + a.name, 'data-key': 'run-' + (a.scene_id || a.routine_id)}),
      link(editUrl(a), [el('strong', {}, a.name), el('small', {}, brief(a))], {class: 'auto-text'}), tools(a))))) : null,
    auto.length ? el('section', {class: 'auto-section'}, el('h2', {}, 'Automatic routines'), box('routine-grid', auto.map(r => el('article', {class: 'routine-card' + (r.enabled ? '' : ' off'), ...attrs(r)},
      badge(r), link(editUrl(r), [el('strong', {}, r.name), el('small', {}, whenText(r)), el('small', {class: 'then'}, '→ ' + brief(r))], {class: 'auto-text'}),
      toggle(r.name, r.enabled, () => flip(r), {'data-key': 'flip-' + r.routine_id}), tools(r))))) : null,
    !manual.length && !auto.length ? p('autos-none', 'Nothing here yet.') : null);
}

// ---------- editor
const clone = o => JSON.parse(JSON.stringify(o));
const ALL = DAYS.map(d => d[0]);
const isTime = t => t && ['clock', 'sunrise', 'sunset'].includes(t.kind);

export function editorPage(kind, id) {
  const copy = new URLSearchParams(location.search).has('copy');
  let source = null;
  if (kind === 'scene') source = scenes().find(s => s.scene_id === id);
  else if (kind === 'routine') source = routines().find(r => r.routine_id === id);
  else if (!['new', 'new-scene'].includes(kind) || id) return null;
  if ((kind === 'scene' || kind === 'routine') && !source) return null;
  const back = new URLSearchParams(location.search).get('from') === 'advanced' ? (kind.includes('scene') ? '/advanced/scenes' : '/advanced/rules') : '/scenes';
  const editing = source && !copy;
  const fixed = kind === 'new-scene' || (editing && kind === 'scene') ? 'scene' : editing ? 'routine' : null;
  const draft = {
    name: source ? source.name + (copy ? ' copy' : '') : '',
    icon: source ? iconOf(source) : 'sun',
    category: source?.category || '',
    trigger: source ? clone(source.trigger || {kind: 'manual'}) : kind === 'new-scene' ? {kind: 'manual'} : null,
    conditions: clone(source?.conditions || []),
    actions: clone(source?.actions || [])
  };
  const asScene = () => fixed === 'scene' || (!fixed && draft.trigger?.kind === 'manual' && !draft.conditions.length && !draft.actions.some(a => a.kind === 'run_scene'));
  const noun = fixed === 'scene' ? 'scene' : 'routine';
  const title = (editing ? 'Edit ' : 'Create ') + noun;
  const screen = el('div', {class: 'editor'});
  let dirty = false;
  const changed = () => { dirty = true; main(); };
  const leave = () => state.go(back);
  const cancel = () => (dirty ? confirmDialog('Discard changes?', 'Your changes to this ' + noun + " won't be saved.", 'Discard', leave) : leave());

  function frame(head, body, {left, right, sub} = {}) {
    fill(screen, box('ed-head', left || iconBtn('back', 'Back', main), box('ed-title', el('h1', {}, head), sub ? p('', sub) : null), right || span('')), box('ed-body', body));
    screen.querySelector('.ed-body button, .ed-body input, .ed-body select')?.focus({preventScroll: true});
    scrollTo(0, 0);
  }
  const doneBtn = (fn, label = 'Done') => btn(label, fn, {class: 'ed-btn strong'});
  const option = (ic, color, label, note, fn) => {
    const dot = span('opt-icon', typeof ic === 'string' ? icon(ic) : ic);
    if (color) dot.style.background = color; else dot.classList.add('bare');
    return btn([dot, span('opt-text', span('', label), note ? el('small', {}, note) : null)], fn, {class: 'opt'});
  };
  const group = (...rows) => box('ed-group', ...rows);
  const addRow = (label, fn) => btn([span('add-dot', icon('plus')), label], fn, {class: 'opt add'});
  const item = (ic, [a, b], edit, remove, extra) => box('ed-item',
    btn([typeof ic === 'string' ? span('opt-icon plain', icon(ic)) : span('opt-icon bare', ic), span('opt-text', span('', a), extra ? el('small', {}, extra) : null, b ? el('small', {class: 'val'}, b) : null)], edit, {class: 'opt'}),
    remove ? iconBtn('minus', 'Remove ' + a, remove, {class: 'remove-dot'}) : null);
  const fail = msg => { const e = screen.querySelector('.form-error'); if (e) e.textContent = msg; else toast(msg, {kind: 'error'}); };
  const err = () => el('p', {class: 'form-error', role: 'alert'});

  function main() {
    const t = draft.trigger;
    const daysIdx = isTime(t) ? draft.conditions.findIndex(c => c.kind === 'days') : -1;
    const ifRows = [];
    if (t) {
      const [a, b] = triggerText(t);
      const d = device(t.device_id);
      ifRows.push(item(d ? glyph(d) : TRIGGER_ICONS[t.kind], [a, isTime(t) ? daysText(daysIdx >= 0 ? draft.conditions[daysIdx].days : []) : b], fixed === 'scene' ? () => {} : () => editTrigger(), fixed === 'scene' ? null : () => { draft.trigger = null; if (daysIdx >= 0) draft.conditions.splice(daysIdx, 1); changed(); }, d ? roomName(d.room_id) : null));
    }
    draft.conditions.forEach((c, i) => {
      if (i === daysIdx) return;
      const d = device(c.device_id);
      ifRows.push(item(d ? glyph(d) : TRIGGER_ICONS[c.kind], conditionText(c), () => editCondition(i), () => { draft.conditions.splice(i, 1); changed(); }, d ? roomName(d.room_id) : null));
    });
    if (!t) ifRows.push(addRow('Add what will trigger this routine.', pickTrigger));
    else if (fixed !== 'scene') ifRows.push(addRow('Add condition', pickCondition));
    const thenRows = draft.actions.map((a, i) => {
      const d = device(a.device_id);
      return item(d ? glyph(d) : TRIGGER_ICONS[a.kind], [actionTitle(a), actionText(a)], () => editAction(i), () => { draft.actions.splice(i, 1); changed(); }, d ? roomName(d.room_id) : null);
    });
    thenRows.push(addRow(draft.actions.length ? 'Add action' : 'Add what this ' + noun + ' will do.', pickAction));
    const ready = draft.trigger && draft.actions.length;
    frame(editing ? draft.name : title, [
      el('h2', {}, 'If'), group(ifRows),
      draft.conditions.length > (daysIdx >= 0 ? 1 : 0) ? p('ed-note', 'Runs when all conditions are met.') : null,
      el('h2', {}, 'Then'), group(thenRows),
      draft.actions.length ? btn([icon('play'), 'Test ' + noun + ' actions'], () => state.write('routines.test', {actions: draft.actions}, 'All actions ran'), {class: 'ed-test'}) : null,
      editing ? btn('Delete ' + noun, () => removeAuto(source, leave), {class: 'ed-test danger-text'}) : null
    ], {left: btn('Cancel', cancel, {class: 'ed-btn'}), right: btn('Save', finish, {class: 'ed-btn strong', disabled: !ready})});
  }

  function finish() {
    const name = input({value: draft.name || suggest(), maxlength: 80});
    let chosen = draft.icon;
    const icons = el('div', {class: 'icon-grid', role: 'radiogroup', 'aria-label': 'Icon'});
    const drawIcons = () => fill(icons, Object.keys(ICONS).map(k => btn(badge({icon: k}), () => { chosen = k; drawIcons(); }, {role: 'radio', 'aria-checked': String(k === chosen), 'aria-label': k, class: k === chosen ? 'on' : ''})));
    drawIcons();
    const scene = asScene();
    const cats = [...new Set(['Morning', 'Evening', 'Security', 'Energy saving', ...routines().map(r => r.category).filter(Boolean)])];
    const cat = input({value: draft.category, maxlength: 40, list: 'cat-options', placeholder: 'None'});
    formDialog(scene ? 'Save scene' : 'Save routine', [field(scene ? 'Scene name' : 'Routine name', name), box('field', span('label', 'Icon'), icons),
      scene ? null : [field('Category', cat), el('datalist', {id: 'cat-options'}, cats.map(c => el('option', {value: c})))]], async () => {
      const n = name.value.trim();
      if (!n) throw new Error('Enter a name.');
      Object.assign(draft, {name: n, icon: chosen, category: cat.value.trim()});
      if (scene) {
        const args = {name: n, actions: draft.actions, icon: chosen};
        await state.save(editing ? 'scenes.update' : 'scenes.create', editing ? {scene_id: id, ...args} : args, 'Scene saved');
      } else {
        const args = {name: n, trigger: draft.trigger, conditions: draft.conditions, actions: draft.actions, icon: chosen};
        if (draft.category || source?.category) args.category = draft.category;
        await state.save(editing ? 'routines.update' : 'routines.create', editing ? {routine_id: id, ...args} : args, 'Routine saved');
      }
      setTimeout(leave);
    });
  }
  function suggest() {
    const a = draft.actions[0], t = draft.trigger;
    const what = a.kind === 'device' ? actionTitle(a) : actionText(a);
    return (t.kind === 'manual' ? what : what + ' · ' + triggerText(t)[0]).slice(0, 60);
  }

  // ----- If
  function pickTrigger() {
    frame('If', group(
      !fixed && option('play', '#8e8e93', 'Manually run', 'Example: Tap the button to run the routine.', () => { draft.trigger = {kind: 'manual'}; changed(); }),
      option('clock', '#3d9bf5', 'Time', 'Example: every day at 8:00 AM', () => timeScreen()),
      option('device', '#6b6b73', 'Device status', 'Example: when a door opens', () => statusDevice(d => statusScreen(d))),
      option('users', '#f0a030', 'Member location', 'Example: every time anyone arrives', () => memberScreen()),
      option('pin', '#4a90e2', 'Location mode', 'Example: when the mode is set to Away', () => modeScreen()),
      option('cloud', '#7fb3e0', 'Weather', "Example: when it's raining", () => unavailable('Weather')),
      option('shield', '#6c63d9', 'Security mode', 'Example: when Home Monitor is set to Armed (away)', () => securityScreen())));
  }
  function pickCondition() {
    frame('Add condition', group(
      option('clock', '#3d9bf5', 'Time', 'Example: between 6:00 PM and 11:00 PM', () => windowScreen()),
      option('device', '#6b6b73', 'Device status', 'Example: while a door is closed', () => statusDevice(d => statusScreen(d, -1))),
      option('users', '#f0a030', 'Member location', "Example: while I'm at home", () => memberScreen(-1)),
      option('pin', '#4a90e2', 'Location mode', 'Example: while the mode is Away', () => modeScreen(-1)),
      option('cloud', '#7fb3e0', 'Weather', "Example: while it's raining", () => unavailable('Weather')),
      option('shield', '#6c63d9', 'Security mode', 'Example: while Home Monitor is armed', () => securityScreen(-1))));
  }
  function editTrigger() {
    const t = draft.trigger;
    if (isTime(t)) return timeScreen();
    if (t.device_id) return device(t.device_id) ? statusScreen(device(t.device_id)) : pickTrigger();
    if (t.kind.startsWith('member')) return memberScreen();
    if (t.kind === 'mode_changed') return modeScreen();
    if (t.kind === 'security_changed') return securityScreen();
    pickTrigger();
  }
  function editCondition(i) {
    const c = draft.conditions[i];
    ({time_window: windowScreen, days: windowScreen, home_mode: modeScreen, security_mode: securityScreen, member_presence: memberScreen, device_state: () => statusScreen(device(c.device_id), i)})[c.kind](i);
  }
  // i is undefined for the trigger, -1 for a new condition, or the index of one being edited.
  const currentOf = i => (i === undefined ? draft.trigger || {} : draft.conditions[i] || {});
  const put = (i, v) => { if (i === undefined) draft.trigger = v; else if (i < 0) draft.conditions.push(v); else draft.conditions[i] = v; changed(); };

  function repeat(days) {
    const label = span('val', daysText(days));
    const picker = dayPicker(days.length ? days : ALL, v => { label.textContent = v.length ? daysText(v) : 'Choose days'; });
    const node = group(box('ed-pad', p('', 'Repeat ', label), picker));
    Object.defineProperty(node, 'value', {get: () => picker.value});
    return node;
  }
  function timeScreen() {
    const t = isTime(draft.trigger) ? draft.trigger : {kind: 'clock', time: '08:00'};
    const at = input({type: 'time', value: t.time || '08:00', class: 'big-time', 'aria-label': 'Time'});
    const off = t.offset_minutes || 0;
    const mins = select([0, 5, 10, 15, 20, 30, 45, 60, 90, 120].concat([Math.abs(off)]).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b).map(m => [String(m), m ? m + ' minutes' : '0 minutes']), String(Math.abs(off)));
    const side = select([['-1', 'Before'], ['1', 'After']], off > 0 ? '1' : '-1');
    const area = box('');
    const draw = k => fill(area, k === 'clock' ? group(box('ed-pad center', at)) : group(box('ed-pad', box('pair', field('Offset', mins), field('Before or after', side)),
      state.sun?.[k] ? p('muted', (k === 'sunrise' ? 'Sunrise' : 'Sunset') + ' today is at ' + clockText(state.sun[k]) + '.') : null)));
    const tabs = segmented('Time type', [['clock', 'Time'], ['sunrise', 'Sunrise'], ['sunset', 'Sunset']], t.kind, draw);
    draw(t.kind);
    const idx = draft.conditions.findIndex(c => c.kind === 'days');
    const rep = repeat(idx >= 0 ? draft.conditions[idx].days : []);
    frame('Time', [tabs, area, rep, err()], {right: doneBtn(() => {
      const k = tabs.value;
      if (!rep.value.length) return fail('Choose at least one day.');
      if (k === 'clock' && !at.value) return fail('Choose a time.');
      const o = Number(mins.value) * Number(side.value);
      draft.trigger = k === 'clock' ? {kind: 'clock', time: at.value} : o ? {kind: k, offset_minutes: o} : {kind: k};
      draft.conditions = draft.conditions.filter(c => c.kind !== 'days');
      if (rep.value.length < 7) draft.conditions.unshift({kind: 'days', days: rep.value});
      changed();
    })});
  }
  function windowScreen(i = -1) {
    const c = currentOf(i);
    const from = input({type: 'time', value: c.start || '18:00'}), to = input({type: 'time', value: c.end || '23:00'});
    const area = box('');
    const rep = repeat(c.days || []);
    const draw = k => fill(area, k === 'days' ? rep : group(box('ed-pad', box('pair', field('Start', from), field('End', to)), p('muted', 'Run the routine when another condition is met during this time period.'))));
    const tabs = segmented('Time type', [['time_window', 'Time period'], ['days', 'Days of the week']], c.kind || 'time_window', draw);
    draw(tabs.value);
    frame('Time', [tabs, area, err()], {right: doneBtn(() => {
      if (tabs.value === 'days') { if (!rep.value.length) return fail('Choose at least one day.'); return put(i, {kind: 'days', days: rep.value}); }
      if (!from.value || !to.value || from.value === to.value) return fail('Choose different start and end times.');
      put(i, {kind: 'time_window', start: from.value, end: to.value});
    })});
  }
  function deviceList(list, row) {
    const out = box('');
    const q = input({type: 'search', placeholder: 'Search', 'aria-label': 'Search devices', oninput: () => draw()});
    const draw = () => {
      const term = q.value.trim().toLowerCase();
      const hits = list.filter(d => (d.name + ' ' + roomName(d.room_id)).toLowerCase().includes(term));
      fill(out, state.rooms.map(r => { const ds = hits.filter(d => d.room_id === r.room_id).sort(byName); return ds.length ? [el('h2', {class: 'ed-sub'}, r.name), group(ds.map(row))] : null; }), hits.length ? null : p('ed-note', 'No devices found.'));
    };
    draw();
    return [box('search-box', icon('search'), q), out];
  }
  const statusDevice = next => frame('Device status', [deviceList(state.devices.filter(d => states(d).length), d => option(glyph(d), null, d.name, null, () => next(d))), p('ed-note', 'Only devices with available conditions are shown.')]);
  function statusScreen(d, i) {
    const c = currentOf(i), opts = states(d);
    const now = c.device_id === d.device_id ? (c.state ?? Object.values(c.equals || {})[0]) : undefined;
    const pick = radios('Status', opts.map(([, v, l]) => [String(v), l]), String(now ?? opts[0][1]));
    frame(d.name, group(pick), {sub: roomName(d.room_id), right: doneBtn(() => {
      const [k, v] = opts.find(o => String(o[1]) === pick.value);
      if (i === undefined) put(i, SENSORS.includes(d.type) ? {kind: 'sensor', device_id: d.device_id, state: v} : {kind: 'device_state', device_id: d.device_id, equals: {[k]: v}});
      else put(i, {kind: 'device_state', device_id: d.device_id, equals: {[k]: v}});
    })});
  }
  function memberScreen(i) {
    const c = currentOf(i), list = people().map(m => [m.person_id, m.name]);
    if (i === undefined) {
      const who = select([['', 'Anyone'], ...list], c.person_id || '');
      const how = radios('When', [['member_arrives', 'Arrives'], ['member_leaves', 'Leaves']], c.kind?.startsWith('member') ? c.kind : 'member_arrives');
      frame('Member location', [group(box('ed-pad', field('Member', who))), group(how)], {right: doneBtn(() => put(i, who.value ? {kind: how.value, person_id: who.value} : {kind: how.value}))});
    } else {
      const who = select(list, c.person_id || list[0][0]);
      const how = radios('While', [['home', 'At ' + here().name], ['away', 'Away from ' + here().name]], c.presence || 'home');
      frame('Member location', [group(box('ed-pad', field('Member', who))), group(how)], {right: doneBtn(() => put(i, {kind: 'member_presence', person_id: who.value, presence: how.value}))});
    }
  }
  const modeChoices = () => state.modes.map(m => [m.mode_id, m.label]);
  const secChoices = Object.entries(SECURITY);
  function modeScreen(i) {
    const pick = radios('Location mode', modeChoices(), currentOf(i).mode || state.home_mode);
    frame('Location mode', group(pick), {right: doneBtn(() => put(i, {kind: i === undefined ? 'mode_changed' : 'home_mode', mode: pick.value}))});
  }
  function securityScreen(i) {
    const pick = radios('Security mode', secChoices, currentOf(i).security || 'away');
    frame('Security mode', group(pick), {right: doneBtn(() => put(i, {kind: i === undefined ? 'security_changed' : 'security_mode', security: pick.value}))});
  }

  // ----- Then
  const putAction = (i, ...a) => { if (i < 0) draft.actions.push(...a); else draft.actions.splice(i, 1, ...a); changed(); };
  const usable = () => state.devices.filter(d => controls(d).length);
  function pickAction() {
    const noScenes = fixed === 'scene' || !scenes().length;
    frame('Then', group(
      option('sliders', '#3d9bf5', 'Control devices', 'Example: Turn on the light', pickDevices),
      option('bell', '#f0a030', 'Notify someone', 'Get a notification whenever this ' + noun + ' starts.', () => notifyScreen(-1)),
      option('pin', '#4a90e2', "Change this location's mode", 'Example: Change to Away', () => setModeScreen(-1)),
      !noScenes && option('playc', '#6b6b73', 'Run routines', 'Example: Run ' + scenes()[0].name, () => sceneScreen(-1)),
      option('shield', '#6c63d9', 'Change security mode', 'Example: Change Home Monitor to Armed (away)', () => setSecurityScreen(-1)),
      option('hourglass', '#9a9aa0', 'Delay', 'Example: Wait 3 minutes', () => unavailable('Delay'))));
  }
  function editAction(i) {
    const a = draft.actions[i];
    if (a.kind === 'device') return device(a.device_id) ? controlScreen([device(a.device_id)], i) : null;
    ({notify: notifyScreen, set_mode: setModeScreen, run_scene: sceneScreen, set_security: setSecurityScreen})[a.kind](i);
  }
  function pickDevices() {
    const chosen = new Set();
    const next = doneBtn(() => controlScreen([...chosen].map(device), -1), 'Next');
    next.disabled = true;
    frame('Select devices', [deviceList(usable(), d => {
      const row = check(d.name, chosen.has(d.device_id), {onchange: e => { e.target.checked ? chosen.add(d.device_id) : chosen.delete(d.device_id); next.disabled = !chosen.size; }});
      row.insertBefore(glyph(d), row.lastChild);
      return row;
    }), p('ed-note', 'Only devices with available actions are shown.')], {right: next});
  }
  function controlScreen(list, i, collected = []) {
    const d = list[0];
    const all = controls(d);
    const prev = i >= 0 ? readAction(d, draft.actions[i]) : null;
    const rows = all.map((c, n) => {
      let value = prev && prev.control.key === c.key ? prev.value : c.current;
      let on = prev ? prev.control.key === c.key : n === 0;
      let editor;
      if (c.kind === 'choice') editor = radios(c.label, c.options.map(o => [o.value, o.text]), value, v => { value = v; });
      else if (c.kind === 'range') editor = box('ed-pad', slider({label: c.label, min: c.min, max: c.max, step: c.step, value, format: v => unitText(v, c.unit), oninput: v => { value = v; }, onchange: v => { value = v; }}));
      else if (c.kind === 'color') editor = box('ed-pad', el('input', {type: 'color', value, 'aria-label': c.label, oninput: e => { value = e.target.value; }}));
      else editor = box('ed-pad', input({value, maxlength: 240, placeholder: 'Enter a message', 'aria-label': c.label, oninput: e => { value = e.target.value; }}));
      editor.hidden = !on;
      const row = {c, get on() { return on; }, get value() { return value; }};
      const sw = toggle(c.label, on, () => {
        on = !on;
        if (on && i >= 0) rows.forEach(r => r !== row && r.off());
        row.sync();
      });
      row.sync = () => { sw.setAttribute('aria-checked', String(on)); editor.hidden = !on; };
      row.off = () => { on = false; row.sync(); };
      row.node = group(box('ed-switch', span('', c.label), sw), editor);
      return row;
    });
    frame(d.name, [rows.map(r => r.node), err()], {sub: roomName(d.room_id), right: doneBtn(() => {
      const picked = rows.filter(r => r.on);
      if (!picked.length && list.length === 1 && !collected.length) return fail('Turn on at least one action.');
      if (picked.some(r => r.c.kind === 'text' && !String(r.value).trim())) return fail('Enter a message.');
      const made = [...collected, ...picked.map(r => buildAction(d, r.c, r.c.kind === 'text' ? r.value.trim() : r.value))];
      if (list.length > 1) return controlScreen(list.slice(1), -1, made);
      if (!made.length) return fail('Turn on at least one action.');
      putAction(i, ...made);
    }, list.length > 1 ? 'Next' : 'Done')});
  }
  function notifyScreen(i) {
    const t = el('textarea', {rows: 3, maxlength: 240, value: draft.actions[i]?.text || '', placeholder: 'Enter a message'});
    frame('Notify someone', [group(box('ed-pad', field('Send notification to members', t))), err()], {right: doneBtn(() => (t.value.trim() ? putAction(i, {kind: 'notify', text: t.value.trim()}) : fail('Enter a message.')))});
  }
  function setModeScreen(i) {
    const pick = radios('Location mode', modeChoices(), draft.actions[i]?.mode || state.home_mode);
    frame("Change this location's mode", group(pick), {right: doneBtn(() => putAction(i, {kind: 'set_mode', mode: pick.value}))});
  }
  function setSecurityScreen(i) {
    const pick = radios('Security mode', secChoices, draft.actions[i]?.security || 'away');
    frame('Change security mode', group(pick), {right: doneBtn(() => putAction(i, {kind: 'set_security', security: pick.value}))});
  }
  function sceneScreen(i) {
    const pick = radios('Routine', scenes().map(s => [s.scene_id, s.name, brief(s)]), draft.actions[i]?.scene_id || scenes()[0]?.scene_id);
    frame('Run routines', group(pick), {right: doneBtn(() => putAction(i, {kind: 'run_scene', scene_id: pick.value}))});
  }
  main();
  return {title, node: screen};
}
