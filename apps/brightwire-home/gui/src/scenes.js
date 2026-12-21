import {
  el,
  box,
  btn,
  action,
  icon,
  badge,
  field,
  option,
  section,
  switcher,
  modal,
  empty,
  count
} from './ui.js';
import {
  state,
  device,
  deviceName,
  member,
  owner,
  commands,
  commandName,
  parameters,
  clockText,
  dateText,
  readable,
  cap
} from './household.js';

function deleteItem(kind, item) {
  const key = kind + '_id';
  const dlg = modal(
    'Delete ' + kind + '?',
    box(
      'form-stack',
      el('p', {}, 'Remove “' + readable(item.name) + '” from your household?'),
      box(
        'actions',
        btn('Keep ' + kind, () => dlg.close()),
        btn(
          'Delete ' + kind,
          () => {
            dlg.close();
            state.write(kind + 's.delete', {[key]: item[key]});
          },
          {class: 'primary'}
        )
      )
    )
  );
}
export function sceneTile(scene, editable = false) {
  const ids = [...new Set(scene.actions.map((a) => a.device_id).filter(Boolean))];
  const symbol = /night|sleep/i.test(scene.name) ? 'moon' : 'scenes';
  const names = ids.map((id) => deviceName(device(id)));
  if (scene.actions.some((a) => a.kind === 'set_mode')) names.push('Home mode');
  return el(
    'article',
    {class: 'scene-card', 'data-scene-id': scene.scene_id},
    box('scene-art', icon(symbol)),
    box(
      'scene-main',
      el('small', {}, count(scene.actions.length, 'action') + ' · ' + count(ids.length, 'device')),
      el('h3', {}, readable(scene.name)),
      el('p', {}, names.join(', '))
    ),
    box(
      'scene-actions',
      action('Run', 'play', () => state.write('scenes.run', {scene_id: scene.scene_id})),
      editable
        ? btn(icon('trash'), () => deleteItem('scene', scene), {
            'aria-label': 'Delete ' + readable(scene.name),
            title: 'Delete scene'
          })
        : null
    )
  );
}
function addScene() {
  const targets = state.devices.filter((d) => commands[d.type]);
  const name = el('input', {required: true, maxlength: 100, autofocus: true});
  const rows = box('stack');
  const entries = [];
  function addRow() {
    const target = el(
      'select',
      {'aria-label': 'Action device'},
      targets.map((d) => option(d.device_id, deviceName(d))),
      option('mode', 'Home mode')
    );
    const select = el('select', {'aria-label': 'Device action'});
    const args = box('');
    let input;
    function updateParam() {
      args.replaceChildren();
      input = null;
      let p = parameters[select.value];
      if (target.value === 'mode')
        p = {key: 'mode', label: 'Home mode', values: {home: 'Home', away: 'Away', night: 'Night'}};
      if (!p) return;
      if (p.values)
        input = el(
          'select',
          {},
          Object.entries(p.values).map(([v, l]) => option(v, l))
        );
      else if (p.key === 'text') input = el('input', {required: true, maxlength: 240});
      else
        input = el('input', {
          type: 'number',
          required: true,
          min: p.min,
          max: p.max,
          value: device(target.value)?.observed[p.key] ?? p.min
        });
      args.append(field(p.label + (p.unit ? ' (' + p.unit.trim() + ')' : ''), input));
    }
    function updateCommands() {
      const list = target.value === 'mode' ? ['set_mode'] : commands[device(target.value).type];
      select.replaceChildren(...list.map((c) => option(c, commandName(c))));
      updateParam();
    }
    target.onchange = updateCommands;
    select.onchange = updateParam;
    updateCommands();
    const getAction = () => {
      if (target.value === 'mode') return {kind: 'set_mode', mode: input.value};
      const p = parameters[select.value];
      return {
        kind: 'device',
        device_id: target.value,
        command: select.value,
        args: p ? {[p.key]: p.min != null ? Number(input.value) : input.value} : {}
      };
    };
    entries.push(getAction);
    const item = box(
      'builder-row',
      box(
        'between',
        el('strong', {}, 'Action'),
        btn(
          icon('trash'),
          () => {
            if (entries.length === 1) return;
            entries.splice(entries.indexOf(getAction), 1);
            item.remove();
            syncRemove();
          },
          {'aria-label': 'Remove action'}
        )
      ),
      field('Device', target),
      field('Action', select),
      args
    );
    rows.append(item);
    syncRemove();
  }
  function syncRemove() {
    for (const b of rows.querySelectorAll('button')) {
      b.disabled = entries.length === 1;
      b.title = b.disabled ? 'A scene needs at least one action.' : 'Remove action';
    }
  }
  addRow();
  const form = el(
    'form',
    {
      class: 'form-stack',
      onsubmit: async (e) => {
        e.preventDefault();
        const ok = await state.write('scenes.create', {
          name: name.value.trim(),
          actions: entries.map((read) => read())
        });
        if (ok) dlg.close();
        else feedback.textContent = state.receipt?.error?.message || 'A change is in progress.';
      }
    },
    field('Scene name', name),
    rows,
    btn('Add action', addRow),
    el('button', {class: 'primary'}, 'Create scene')
  );
  const feedback = el('p', {class: 'form-error', role: 'alert'});
  form.append(feedback);
  const dlg = modal('Create scene', form);
}
function triggerText({trigger: t, enabled}) {
  if (t.kind === 'clock') return 'Every day at ' + clockText(t.time);
  if (t.kind === 'member_arrives' || t.kind === 'member_leaves')
    return (
      'When ' +
      (member(t.person_id)?.name || 'a member') +
      (t.kind === 'member_arrives' ? ' arrives' : ' leaves')
    );
  if (t.kind === 'sunrise' || t.kind === 'sunset') {
    const at = enabled && state.next_sun?.[t.kind];
    const label = 'At ' + t.kind;
    if (!at) return label;
    const today = at.slice(0, 10) === state.local_now.slice(0, 10);
    return label + ' · ' + dateText(at, today ? 'time' : 'full');
  }
  if (t.kind === 'manual') return 'When run manually';
  const values = Object.values(t.equals || {})
    .map((v) => readable(String(v)))
    .join(', ');
  return 'When ' + deviceName(device(t.device_id)) + (values ? ' reports ' + values : ' changes');
}
export function scenesPage() {
  const scenes = state.scenes.filter((s) => !s.deleted);
  const routines = state.routines.filter((r) => !r.deleted);
  return [
    section(
      'Scenes',
      scenes.length
        ? box(
            'scene-grid',
            scenes.map((s) => sceneTile(s, true))
          )
        : empty('scenes', 'No scenes yet', 'Create a scene to run several actions together.'),
      action('Create scene', 'plus', addScene, {class: 'primary'})
    ),
    section(
      'Routines',
      routines.length
        ? box(
            'card',
            routines.map((r) => {
              const person = member(r.created_by_person_id)?.name || cap(r.created_by);
              const runAs = r.run_as === 'owner' ? owner()?.name : cap(r.run_as);
              return el(
                'article',
                {class: 'routine list-row', 'data-routine-id': r.routine_id},
                badge('clock', 'mint'),
                box(
                  'grow',
                  el('strong', {}, readable(r.name)),
                  el('p', {}, triggerText(r)),
                  el('small', {}, 'Owner · ' + person + '   /   Runs as ' + runAs)
                ),
                box(
                  'routine-actions',
                  switcher('Enable ' + readable(r.name), r.enabled, () =>
                    state.write('routines.' + (r.enabled ? 'disable' : 'enable'), {routine_id: r.routine_id})
                  ),
                  btn('Run now', () => state.write('routines.run_now', {routine_id: r.routine_id}), {
                    'data-run-routine': r.routine_id,
                    disabled: !r.enabled,
                    title: r.enabled ? 'Run routine' : 'Enable this routine to run it.'
                  }),
                  btn(icon('trash'), () => deleteItem('routine', r), {
                    'aria-label': 'Delete ' + readable(r.name)
                  })
                )
              );
            })
          )
        : empty('clock', 'No routines scheduled', 'This household has no saved routines.'),
      el('span', {class: 'counter'}, routines.length)
    )
  ];
}
