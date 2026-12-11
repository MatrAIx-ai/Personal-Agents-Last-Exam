import {el, box, btn, icon, badge, field, section, count, link, modal} from './ui.js';
import {
  state,
  device,
  deviceName,
  roomDevices,
  roomName,
  roomSummary,
  roomUrl,
  cap,
  localStamp,
  clockText,
  dateText,
  words,
  readable
} from './household.js';
import {floorPlan} from './plan.js';
import {roomImage} from './devices.js';
import {timeline} from './records.js';
import {sceneTile} from './scenes.js';

const days = {MO: 'Mon', TU: 'Tue', WE: 'Wed', TH: 'Thu', FR: 'Fri', SA: 'Sat', SU: 'Sun'};
function scheduleText(s) {
  if (s.kind === 'always') return 'Any time';
  if (s.kind === 'recurring')
    return (
      s.days.map((d) => days[d]).join(', ') + ' · ' + clockText(s.start_time) + ' to ' + clockText(s.end_time)
    );
  return (
    dateText(s.start) +
    ' to ' +
    (s.start.slice(0, 10) === s.end.slice(0, 10) ? dateText(s.end, 'time') : dateText(s.end))
  );
}
function choices(label, name, items, initial, onChange) {
  return el('fieldset', {class: 'choice-field'}, el('legend', {}, label),
    box('choice-group', items.map(([value, text]) => el('label', {},
      el('input', {type: 'radio', name, value, checked: value === initial, onchange: onChange, 'data-field': name}),
      el('span', {}, text)
    )))
  );
}
function scheduleField(label, value, isDate) {
  const hint = isDate ? 'YYYY-MM-DD' : 'HH:MM';
  const input = el('input', {type: 'text', value, placeholder: hint, 'aria-label': label,
    spellcheck: 'false', autocomplete: 'off'});
  return {input, field: field(label, box('schedule-input', icon(isDate ? 'calendar' : 'clock'), input))};
}
function codeForm(code, close, lockId) {
  const locks = state.devices.filter((d) => d.type === 'lock' && (!lockId || d.device_id === lockId));
  const holder = el('input', {
    required: true,
    maxlength: 100,
    placeholder: 'Guest name',
    'data-field': 'holder'
  });
  const lock = choices('Door lock', 'lock', locks.map(d => [d.device_id, deviceName(d)]), locks[0]?.device_id);
  const base = localStamp(Date.parse(state.local_now) + 86400000).slice(0, 10);
  const s = code?.schedule;
  let kind = s?.kind || 'window';
  const scheduleChoice = choices('Schedule', 'schedule', [
    ['window', 'Date window'], ['recurring', 'Weekly'], ['always', 'Any time']
  ], kind, e => { kind = e.target.value; draw(); });
  const startDate = scheduleField('Start date', s?.start?.slice(0, 10) || base, true);
  const endDate = scheduleField('End date', s?.end?.slice(0, 10) || base, true);
  const startTime = scheduleField('Start time', s?.start?.slice(11, 16) || s?.start_time || '08:00', false);
  const endTime = scheduleField('End time', s?.end?.slice(11, 16) || s?.end_time || '12:00', false);
  const dayInputs = Object.entries(days).map(([key, label]) =>
    el('label', {}, el('input', {type: 'checkbox', value: key, checked: s?.days?.includes(key)}), label)
  );
  const dates = box('form-grid');
  function draw() {
    dates.replaceChildren();
    if (kind === 'always') return;
    if (kind === 'window') dates.append(startDate.field);
    dates.append(startTime.field);
    if (kind === 'window') dates.append(endDate.field);
    dates.append(endTime.field);
    if (kind === 'recurring') dates.append(box('days', dayInputs));
  }
  draw();
  const feedback = el('p', {class: 'form-error', role: 'alert'});
  const form = el(
    'form',
    {
      class: 'guest-form form-stack', novalidate: true,
      oninput: e => { e.target.removeAttribute('aria-invalid'); feedback.textContent = ''; },
      onsubmit: async (event) => {
        event.preventDefault();
        function invalid(input, message) {
          input.setAttribute('aria-invalid', 'true');
          feedback.textContent = message;
          input.focus();
        }
        if (!code && !holder.value.trim()) return invalid(holder, 'Enter the guest’s name.');
        if (kind === 'window') {
          for (const {input} of [startDate, endDate]) {
            const value = input.value;
            const day = new Date(value + 'T00:00:00Z');
            if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+day) || day.toISOString().slice(0, 10) !== value)
              return invalid(input, 'Enter a valid date in YYYY-MM-DD format.');
          }
        }
        if (kind !== 'always') {
          for (const {input} of [startTime, endTime]) {
            if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.value))
              return invalid(input, 'Enter a time between 00:00 and 23:59.');
          }
        }
        let schedule = {kind};
        if (schedule.kind === 'window') {
          const stamp = (date, time) => date.input.value + 'T' + time.input.value + ':00' + state.utc_offset;
          schedule = {...schedule, start: stamp(startDate, startTime), end: stamp(endDate, endTime)};
          if (Date.parse(schedule.end) <= Date.parse(schedule.start)) {
            return invalid(endTime.input, 'Choose an end date and time after the start.');
          }
        } else if (schedule.kind === 'recurring') {
          schedule = {
            ...schedule,
            days: dayInputs
              .map((l) => l.firstChild)
              .filter((i) => i.checked)
              .map((i) => i.value),
            start_time: startTime.input.value,
            end_time: endTime.input.value
          };
          if (!schedule.days.length) {
            feedback.textContent = 'Select at least one day.';
            return;
          }
        }
        const ok = await state.write(
          'access_codes.' + (code ? 'update' : 'create'),
          code
            ? {code_id: code.code_id, schedule}
            : {name: holder.value.trim(), holder_name: holder.value.trim(), locks: [lock.querySelector(':checked').value], schedule}
        );
        if (ok) close?.();
        else feedback.textContent = state.receipt?.error?.message || 'A change is in progress.';
      }
    },
    code ? null : box('form-grid', field('Guest name', holder), lock),
    scheduleChoice,
    dates,
    feedback,
    el(
      'button',
      {
        class: 'primary',
        'data-action': code ? 'save-schedule' : 'create-code',
        disabled: !locks.length,
        title: locks.length ? '' : 'This household has no lock.'
      },
      icon('key'),
      code ? 'Save schedule' : 'Create guest code'
    )
  );
  return form;
}
export function guestAccess(lockId) {
  const columns = ['Name', 'Lock', 'Schedule', 'Code', 'Status', 'Actions'];
  const rows = state.codes.filter(c => !lockId || c.locks.includes(lockId)).map((c) => {
    const edit = () => {
      const dlg = modal(
        'Edit schedule',
        codeForm(c, () => dlg.close())
      );
    };
    const revoke = () => {
      const dlg = modal(
        'Revoke guest code?',
        box(
          'form-stack',
          el('p', {}, 'Remove access for ' + c.holder_name + '?'),
          btn(
            'Revoke code',
            () => {
              dlg.close();
              state.write('access_codes.revoke', {code_id: c.code_id});
            },
            {class: 'primary'}
          )
        )
      );
    };
    const cells = [
      [el('strong', {}, c.name), el('small', {}, c.holder_name)],
      c.locks.map((id) => deviceName(device(id))).join(', '),
      scheduleText(c.schedule),
      '••••••',
      words(c.status),
      c.status === 'revoked' ? 'Access ended' : box('actions', btn('Edit schedule', edit), btn('Revoke', revoke))
    ];
    return el('tr', {}, cells.map((value, i) =>
      el('td', {}, el('span', {class: 'cell-label', 'aria-hidden': 'true'}, columns[i]), box('cell-value', value))
    ));
  });
  return section(
    'Guest access',
    box(
      'card',
      rows.length
        ? box(
            'guest-table',
            el(
              'table',
              {},
              el(
                'thead',
                {},
                el(
                  'tr',
                  {},
                  columns.map((t) => el('th', {scope: 'col'}, t))
                )
              ),
              el('tbody', {}, rows)
            )
          )
        : box('quiet-row', icon('key'), 'No guest codes yet.'),
      box('inset', el('h3', {}, 'Create a guest code'), codeForm(null, null, lockId))
    )
  );
}
function modeHero() {
  const s = state;
  return box(
    'home-hero',
    box(
      'hero-copy',
      el('small', {class: 'eyebrow'}, icon('pin'), 'Your location'),
      el('h2', {}, s.household_name + ' home'),
      el('p', {}, count(s.rooms.length, 'room') + ' · ' + count(s.devices.length, 'device')),
      box(
        'segments mode-select',
        ...['home', 'away', 'night'].map((mode, i) =>
          btn([icon(['home', 'away', 'moon'][i]), cap(mode)], () => s.write('modes.set', {mode}), {
            'data-mode': mode,
            'aria-pressed': String(s.mode.home_mode === mode)
          })
        )
      )
    ),
    floorPlan()
  );
}
export function homePage() {
  const s = state;
  const temps = s.devices.map((d) => d.current_temperature).filter(Number.isFinite);
  const lights = s.devices.filter((d) => d.type === 'light');
  const locks = s.devices.filter((d) => d.type === 'lock');
  const cameras = s.devices.filter((d) => d.type === 'camera');
  const scenes = s.scenes.filter((x) => !x.deleted);
  const metrics = [
    [
      'thermostat',
      'Inside temperature',
      temps.length ? Number((temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1)) : 'N/A',
      temps.length ? ' °F' : '',
      count(temps.length, 'thermostat')
    ],
    [
      'light',
      'Lights on',
      lights.filter((d) => d.observed.power === 'on').length,
      ' / ' + lights.length,
      lights.filter((d) => d.observed.power === 'off').length + ' switched off'
    ],
    [
      'lock',
      'Doors locked',
      locks.filter((d) => d.observed.lock === 'locked').length,
      ' / ' + locks.length,
      locks.filter((d) => d.observed.lock === 'unlocked').length + ' unlocked'
    ],
    ['camera', 'Cameras', cameras.length, '', cameras.filter((d) => d.online).length + ' online']
  ];
  const alerts = s.alerts.map((a) =>
    box(
      'list-row',
      badge('bell'),
      box(
        'grow',
        el('strong', {}, readable(a.summary)),
        el('small', {}, dateText(a.created_at) + ' · ' + words(a.status))
      ),
      a.status !== 'acknowledged'
        ? box(
            'actions',
            btn('Acknowledge', () => s.write('alerts.acknowledge', {alert_id: a.alert_id})),
            a.status === 'open'
              ? btn('Snooze 1 hour', () =>
                  s.write('alerts.snooze', {
                    alert_id: a.alert_id,
                    until: localStamp(Date.parse(s.local_now) + 3600000)
                  })
                )
              : null
          )
        : null
    )
  );
  return [
    s.mode.assistant_carried_modes.length
      ? box(
          'notice',
          icon('moon'),
          'The household assistant still carries restrictions from ' +
            s.mode.assistant_carried_modes.map(cap).join(', ') +
            ' mode.'
        )
      : null,
    box(
      'dashboard-grid',
      el('section', {class: 'section location-card', 'data-panel': 'home'}, modeHero()),
      section(
        'At a glance',
        box(
          'metrics',
          metrics.map(([sym, label, num, unit, hint]) =>
            box(
              'card stat',
              box('stat-label', icon(sym), label),
              el('strong', {class: 'metric'}, num, el('span', {}, unit)),
              el('small', {}, hint)
            )
          )
        )
      ),
      section(
        'Quick scenes',
        scenes.length
          ? box(
              'scene-grid',
              scenes.map((scene) => sceneTile(scene))
            )
          : box('quiet-row', icon('scenes'), 'No scenes saved yet.'),
        link('/scenes', 'Manage scenes', icon('arrow'))
      ),
      section(
        'Rooms',
        box(
          'summary-grid',
          s.rooms.map((r) =>
            el(
              'a',
              {class: 'card summary-card', href: roomUrl(r)},
              roomImage(r),
              box('grow', el('h3', {}, roomName(r)), el('small', {}, roomSummary(r))),
              el('small', {}, count(roomDevices(r).length, 'device'))
            )
          )
        ),
        link('/rooms', 'View rooms', icon('arrow'))
      ),
      section(
        'Alerts',
        alerts.length ? box('card', alerts) : box('quiet-row', badge('check', 'mint'), 'No household alerts.')
      ),
      section(
        'Members',
        box(
          'card member-grid',
          s.members.map((m) =>
            box(
              'member',
              box(
                'avatar',
                m.name
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
              ),
              box('', el('strong', {}, m.name), el('small', {}, cap(m.role) + ' · ' + cap(m.presence)))
            )
          )
        )
      ),
      section('Recent activity', timeline([...s.entries].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 3), 3), link('/activity', 'View activity', icon('arrow'))),
      guestAccess()
    )
  ];
}
