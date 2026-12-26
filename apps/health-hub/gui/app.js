'use strict';

let csrfToken = '';
let currentVersion = null;
let availableTools = new Set();
let pendingReqCounter = 0;
let lastState = null;
let metricsPage = 0;
let workoutsPage = 0;
let overviewPage = 0;
let workoutsPageSize = 10;
let selectedWeekKey = '';
let selectedHealthMetric = 'all';
let goalSearch = '';
let goalStatus = '';
let goalMetric = '';
let routineSearch = '';
let routineStatus = '';
let sidebarCollapsed = true;
let dashboardStatsTab = 'statistics';
let editingWorkoutId = null;
let editingGoalId = null;
let closeActiveActionMenu = null;
const PAGE_SIZE = 10;

// Consistent stroke-based SVG icon paths (24x24 viewBox)
const SVG_NS = 'http://www.w3.org/2000/svg';
const ICON_PATHS = {
  menu: ['M3 6h18', 'M3 12h18', 'M3 18h18'],
  brand: ['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z'],
  bell: ['M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9', 'M13.73 21a2 2 0 0 1-3.46 0'],
  dashboard: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
  heart: ['M22 12h-4l-3 9L9 3l-3 9H2'],
  trend: ['M3 3v18h18', 'M18 9l-5 5-4-4-3 3'],
  activity: ['M13 2L3 14h9l-1 8 10-12h-9l1-8z'],
  goal: ['M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z', 'M12 6a6 6 0 1 0 6 6', 'M12 10a2 2 0 1 0 2 2'],
  routine: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
  run: ['M13 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 'M7 21l3-6 3 2 2 4', 'M6 12l4-3 4 2 4-3'],
  bike: ['M5.5 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M18.5 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M12 17l-2-5h5l2 5'],
  swim: ['M2 16c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0', 'M6 12l4-4 4 3 4-3'],
  strength: ['M6 7v10', 'M18 7v10', 'M3 9v6', 'M21 9v6', 'M6 12h12'],
  walk: ['M13 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 'M9 21l2-6 3 2 1 4', 'M8 12l3-3 3 2 3-1'],
  rehab: ['M12 5v14', 'M5 12h14'],
  more: ['M12 5h.01', 'M12 12h.01', 'M12 19h.01']
};

function makeIcon(name, size = 15) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.style.flexShrink = '0';
  svg.style.display = 'inline-block';
  svg.style.verticalAlign = 'middle';
  for (const d of ICON_PATHS[name] || ICON_PATHS.activity) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}

function createActionMenu(items, label) {
  const trigger = el('button', {
    type: 'button',
    class: 'row-action-trigger',
    title: 'Actions',
    'aria-label': `Actions for ${label}`,
    'aria-haspopup': 'true',
    'aria-expanded': 'false',
    style: { display: 'inline-grid', placeItems: 'center', width: '30px', height: '30px', padding: '0', background: 'transparent', border: '0', borderRadius: '0', color: '#94a3b8', cursor: 'pointer' },
    onmouseenter: (e) => { e.currentTarget.style.color = '#f1f5f9'; },
    onmouseleave: (e) => { e.currentTarget.style.color = '#94a3b8'; }
  }, makeIcon('more', 18));

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    if (closeActiveActionMenu) {
      const wasThisMenu = trigger.getAttribute('aria-expanded') === 'true';
      closeActiveActionMenu();
      if (wasThisMenu) return;
    }

    const menu = el('div', {
      class: 'row-action-popover',
      style: { position: 'fixed', width: '188px', maxHeight: 'min(320px, calc(100vh - 24px))', overflowY: 'auto', padding: '5px', display: 'flex', flexDirection: 'column', gap: '2px', background: '#222830', border: '1px solid #3b4652', borderRadius: '8px', boxShadow: '0 12px 28px rgba(0,0,0,.45)', zIndex: '100' }
    });
    const close = () => {
      menu.remove();
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKeydown);
      if (closeActiveActionMenu === close) closeActiveActionMenu = null;
    };
    const onOutside = (e) => { if (!menu.contains(e.target) && e.target !== trigger && !trigger.contains(e.target)) close(); };
    const onKeydown = (e) => { if (e.key === 'Escape') { close(); trigger.focus(); } };

    for (const item of items) {
      menu.append(el('button', {
        type: 'button',
        style: { width: '100%', padding: '8px 10px', border: '0', borderRadius: '5px', background: 'transparent', color: item.danger ? '#fca5a5' : '#e2e8f0', fontSize: '12px', textAlign: 'left', cursor: 'pointer' },
        onmouseenter: (e) => { e.currentTarget.style.background = '#303943'; },
        onmouseleave: (e) => { e.currentTarget.style.background = 'transparent'; },
        onclick: (e) => { e.stopPropagation(); close(); item.action(); }
      }, item.label));
    }

    document.body.append(menu);
    const rect = trigger.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - menuRect.width - 8, rect.right - menuRect.width));
    const top = rect.bottom + menuRect.height + 8 <= window.innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - menuRect.height - 4);
    Object.assign(menu.style, { left: `${left}px`, top: `${top}px` });
    trigger.setAttribute('aria-expanded', 'true');
    closeActiveActionMenu = close;
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKeydown);
  });
  return trigger;
}

const METRIC_LABELS = {
  sleep_duration_minutes: 'Sleep Duration (min)',
  running_distance_km: 'Running Distance (km)',
  step_count: 'Daily Steps',
  body_weight_kg: 'Body Weight (kg)',
  recovery_score: 'Recovery Score (%)',
  day_strain: 'Day Strain (0–21)',
  rehab_sessions: 'Rehab Sessions / week'
};

const ACTIVITY_META = {
  easy_run: { label: 'Easy Run', icon: 'run' },
  tempo_run: { label: 'Tempo Run', icon: 'run' },
  long_run: { label: 'Long Run', icon: 'run' },
  running: { label: 'Running', icon: 'run' },
  cycling: { label: 'Cycling', icon: 'bike' },
  stationary_bike: { label: 'Stationary Bike', icon: 'bike' },
  swimming: { label: 'Swimming', icon: 'swim' },
  strength_mobility: { label: 'Strength & Mobility', icon: 'strength' },
  powerlifting_upper: { label: 'Upper Body Strength', icon: 'strength' },
  powerlifting_lower: { label: 'Lower Body Strength', icon: 'strength' },
  kettlebell_circuit: { label: 'Kettlebell Circuit', icon: 'strength' },
  sled_conditioning: { label: 'Sled Conditioning', icon: 'strength' },
  walking: { label: 'Walking', icon: 'walk' },
  outdoor_walk: { label: 'Outdoor Walk', icon: 'walk' },
  brisk_walk: { label: 'Brisk Walk', icon: 'walk' },
  pilates: { label: 'Pilates', icon: 'rehab' },
  rehab_pt: { label: 'Rehab / PT', icon: 'rehab' },
  zone2_rowing: { label: 'Zone 2 Rowing', icon: 'swim' }
};

function activityInfo(type) {
  return ACTIVITY_META[type] || {
    label: String(type || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    icon: 'activity'
  };
}

function formatMetric(metric) {
  return METRIC_LABELS[metric] || String(metric || '').replace(/_/g, ' ');
}

function renderGlobalSearchResults() {
  const input = document.getElementById('global-search');
  const box = document.getElementById('global-search-results');
  if (!input || !box) return;
  const q = input.value.trim().toLowerCase();
  box.replaceChildren();
  if (!q) { box.hidden = true; return; }
  const pages = [
    ['Dashboard', 'Overview dashboard', '#/overview'], ['Health', 'Metrics, health table, analysis and trends', '#/health'],
    ['Activities', 'Search, filter and manage activities', '#/workouts'], ['Goals', 'Wellness goals', '#/goals'], ['Routines', 'Routine templates', '#/routines']
  ].filter((item) => item.join(' ').toLowerCase().includes(q)).map((item) => ({ title: item[0], detail: item[1], route: item[2] }));
  const records = (lastState?.workouts || []).filter((w) => [w.title, w.activity_type, w.route, w.tags, w.notes].join(' ').toLowerCase().includes(q)).slice(0, 6).map((w) => ({ title: w.title || activityInfo(w.activity_type).label, detail: `${formatDate(w.scheduled_at || w.logged_at)} · ${w.status}`, route: `#/activity/${encodeURIComponent(w.workout_id)}` }));
  const goals = (lastState?.goals || []).filter((g) => g.title.toLowerCase().includes(q)).slice(0, 4).map((g) => ({ title: g.title, detail: `Goal · ${g.status}`, route: `#/goal/${encodeURIComponent(g.goal_id)}` }));
  const matches = [...pages, ...records, ...goals].slice(0, 10);
  if (!matches.length) box.append(el('div', { style: { padding: '12px', color: '#94a3b8' } }, 'No matching pages or activities'));
  for (const item of matches) box.append(el('a', {
    href: item.route, style: { display: 'block', padding: '9px 12px', color: '#e2e8f0', textDecoration: 'none', borderBottom: '1px solid #2b333c' },
    onclick: () => { box.hidden = true; input.value = ''; }
  }, el('strong', { style: { display: 'block' } }, item.title), el('small', { style: { color: '#94a3b8' } }, item.detail)));
  box.hidden = false;
}

function formatDate(isoDate) {
  if (!isoDate) return '--';
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function formatDateTime(iso) {
  if (!iso) return '--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC'
  }) + ' UTC';
}

function openDetail(title, sections, route, backRoute, backLabel) {
  const heading = document.getElementById('detail-title');
  const content = document.getElementById('detail-content');
  const back = document.getElementById('detail-back-link');
  heading.textContent = title;
  heading.dataset.renderedId = route;
  back.href = backRoute;
  back.textContent = `← ${backLabel}`;
  content.replaceChildren();
  for (const section of sections) {
    content.append(el('section', { style: { padding: '14px 0', borderTop: '1px solid #343e49' } },
      el('h3', { style: { margin: '0 0 10px', fontSize: '14px' } }, section.title),
      el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: '10px' } },
        ...section.rows.map(([label, value]) => el('div', { style: { padding: '9px 11px', background: '#1a2026', borderRadius: '6px' } },
          el('small', { style: { display: 'block', color: '#94a3b8', marginBottom: '4px' } }, label),
          el('strong', {}, value == null || value === '' ? '—' : String(value))
        ))
      )
    ));
  }
  if (location.hash !== route) location.hash = route;
  activateTabFromHash();
}

function formatStatusLabel(status) {
  if (!status) return '—';
  return status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
}

function showActivityDetail(workout) {
  const activity = activityInfo(workout.activity_type);
  const dateStr = (workout.scheduled_at || workout.logged_at || '').slice(0, 10);
  const titleText = workout.title || activity.label;
  const miscEntries = [
    ['Cadence', workout.cadence ? `${workout.cadence} rpm` : null],
    ['Power', workout.power_w ? `${workout.power_w} W` : null],
    ['Ascent', workout.ascent_m != null ? `${workout.ascent_m} m` : null],
    ['Descent', workout.descent_m != null ? `${workout.descent_m} m` : null],
    ['Workout type', workout.workout_type || null],
    ['Visibility', workout.is_public ? 'Public' : 'Private'],
    ['Weather', workout.weather || null],
    ['Temperature', workout.temperature_c != null ? `${workout.temperature_c}°C` : null],
    ['Wind', workout.wind_speed_kmh != null ? `${workout.wind_speed_kmh} km/h` : null],
    ['Wind direction', workout.wind_direction_deg != null ? `${workout.wind_direction_deg}°` : null],
    ['Humidity', workout.humidity_pct != null ? `${workout.humidity_pct}%` : null],
    ['Pressure', workout.pressure_hpa != null ? `${workout.pressure_hpa} hPa` : null],
    ['Cloud cover', workout.cloud_cover_pct != null ? `${workout.cloud_cover_pct}%` : null],
    ['Partner', workout.partner || null],
    ['Route', workout.route || null],
    ['Tags', workout.tags || null],
    ['Feeling', workout.subjective_feeling || null]
  ].filter(([, v]) => v != null && v !== '');

  openDetail(`${titleText} · ${formatDate(dateStr)}`, [], `#/activity/${encodeURIComponent(workout.workout_id)}`, '#/workouts', 'Activities');
  const detail = document.getElementById('detail-content');
  const kpiTiles = [
    [workout.distance_km != null ? `${Number(workout.distance_km).toFixed(2)} km` : '—', 'Distance'],
    [workout.duration_minutes != null ? `${workout.duration_minutes}:00` : '—', 'Duration'],
    [workout.pace ? `${workout.pace} /km` : '—', 'Pace'],
    [workout.energy_kcal ? `${workout.energy_kcal} kcal` : '—', 'Energy'],
    [workout.avg_hr ? `${workout.avg_hr} bpm` : '—', 'Avg. HR'],
    [workout.perceived_exertion ? `${workout.perceived_exertion}/10` : '—', 'Exertion']
  ];

  const leftCard = el('aside', { style: { background: '#1e242b', border: '1px solid #2b333c', borderRadius: '6px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' } },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, makeIcon(activity.icon, 18), el('strong', {}, activity.label)),
    el('div', { style: { fontSize: '12px', color: '#94a3b8' } }, `${formatDate(dateStr)} · ${formatStatusLabel(workout.status)}`),
    el('button', { type: 'button', onclick: () => showToast('Photo upload is not attached in offline sandbox mode', false) }, 'Add photo'),
    el('div', { style: { fontSize: '11px', fontWeight: '700', color: '#7fa1ab', textTransform: 'uppercase', marginTop: '6px' } }, 'Activity tools'),
    el('button', { type: 'button', class: 'primary', onclick: () => beginEditActivity(workout) }, 'Edit activity'),
    ...(workout.status === 'planned' && availableTools.has('health-hub.update_workout')
      ? [['Complete', 'completed'], ['Skip', 'skipped'], ['Cancel', 'cancelled']].map(([label, status]) =>
          el('button', { type: 'button', onclick: () => runAction(() => callTool('health-hub.update_workout', { workout_id: workout.workout_id, status })) }, label)
        )
      : []),
    ...(availableTools.has('health-hub.delete_workout')
      ? [el('button', {
          type: 'button',
          style: { color: '#fecaca', borderColor: '#7f1d1d' },
          onclick: () => { if (window.confirm(`Delete “${titleText}” permanently?`)) runAction(async () => { await callTool('health-hub.delete_workout', { workout_id: workout.workout_id }); location.hash = '#/workouts'; }); }
        }, 'Delete activity')]
      : [])
  );

  const rightBody = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
    el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px' } },
      ...kpiTiles.map(([val, lbl]) => el('div', { style: { background: '#1a2026', border: '1px solid #2b333c', borderRadius: '6px', padding: '12px' } },
        el('div', { style: { fontSize: '20px', fontWeight: '700', color: '#f8fafc' } }, val),
        el('div', { style: { fontSize: '12px', color: '#94a3b8', marginTop: '2px' } }, lbl)
      ))
    ),
    el('section', { style: { paddingTop: '10px', borderTop: '1px solid #2b333c' } },
      el('h3', { style: { margin: '0 0 10px', fontSize: '15px' } }, 'Details & Weather'),
      el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' } },
        ...miscEntries.map(([label, value]) => el('div', { style: { padding: '9px 11px', background: '#1a2026', borderRadius: '6px' } },
          el('div', { style: { fontSize: '14px', fontWeight: '600', color: '#f1f5f9' } }, String(value)),
          el('small', { style: { display: 'block', color: '#94a3b8', marginTop: '2px' } }, label)
        ))
      )
    ),
    ...(workout.notes ? [el('section', { style: { paddingTop: '10px', borderTop: '1px solid #2b333c' } },
      el('h3', { style: { margin: '0 0 8px', fontSize: '15px' } }, 'Notes'),
      el('p', { style: { margin: '0', color: '#cbd5e1', lineHeight: '1.5' } }, workout.notes)
    )] : [])
  );

  detail.append(el('div', { style: { display: 'grid', gridTemplateColumns: window.innerWidth < 860 ? '1fr' : '240px minmax(0, 1fr)', gap: '18px', alignItems: 'start' } }, leftCard, rightBody));
}

function beginEditActivity(workout) {
  editingWorkoutId = workout.workout_id;
  const dialog = document.getElementById('add-workout-dialog');
  const form = document.getElementById('log-workout-form');
  const activitySelect = document.getElementById('log-activity');
  if (![...activitySelect.options].some((option) => option.value === workout.activity_type)) activitySelect.append(el('option', { value: workout.activity_type }, activityInfo(workout.activity_type).label));
  document.getElementById('add-workout-title').textContent = 'Edit activity';
  document.getElementById('mode-plan-btn').hidden = true;
  document.getElementById('mode-log-btn').hidden = true;
  document.getElementById('plan-workout-form').hidden = true;
  form.hidden = false;
  const put = (id, value) => { const node = document.getElementById(id); if (node) node.value = value == null ? '' : String(value); };
  const putDate = (id, value) => put(id, value ? value.slice(0, 16) : '');
  put('log-activity', workout.activity_type); put('log-duration', workout.duration_minutes); put('log-rpe', workout.perceived_exertion);
  put('log-hr', workout.avg_hr); put('log-max-hr', workout.max_hr); put('log-distance', workout.distance_km); put('log-cadence', workout.cadence);
  put('log-power', workout.power_w); put('log-workout-type', workout.workout_type); put('log-title', workout.title); put('log-feeling', workout.subjective_feeling);
  put('log-public', workout.is_public); put('log-weather', workout.weather); put('log-temperature', workout.temperature_c); put('log-energy', workout.energy_kcal);
  put('log-pace', workout.pace); put('log-ascent', workout.ascent_m); put('log-descent', workout.descent_m); put('log-wind-speed', workout.wind_speed_kmh);
  put('log-wind-direction', workout.wind_direction_deg); put('log-humidity', workout.humidity_pct); put('log-pressure', workout.pressure_hpa); put('log-cloud-cover', workout.cloud_cover_pct);
  put('log-partner', workout.partner); put('log-route', workout.route); put('log-tags', workout.tags); put('log-notes', workout.notes);
  putDate('log-date', workout.scheduled_at || workout.logged_at);
  document.getElementById('log-rpe').required = false;
  dialog.showModal(); applyLayoutStyles();
}

function showGoalDetail(goal) {
  openDetail(goal.title, [], `#/goal/${encodeURIComponent(goal.goal_id)}`, '#/goals', 'Goals');
  const content = document.getElementById('detail-content');
  const actions = el('div', { style: { display: 'flex', gap: '8px', padding: '6px 0 12px' } });
  if (goal.status === 'active' && availableTools.has('health-hub.update_goal')) {
    actions.append(el('button', { type: 'button', class: 'primary', onclick: () => beginEditGoal(goal) }, 'Edit goal'));
    for (const [status, label] of [['achieved', 'Mark achieved'], ['missed', 'Mark missed'], ['abandoned', 'Abandon']]) actions.append(el('button', { type: 'button', onclick: () => runAction(() => callTool('health-hub.update_goal', { goal_id: goal.goal_id, status })) }, label));
  }

  // Build 24-period history (last 24 weeks from daily_summaries / workouts)
  const periods = [];
  const baseDate = new Date('2025-12-28T00:00:00Z');
  for (let i = 23; i >= 0; i--) {
    const endD = new Date(baseDate.getTime() - i * 7 * 86400000);
    const startD = new Date(endD.getTime() - 6 * 86400000);
    const sIso = startD.toISOString().slice(0, 10);
    const eIso = endD.toISOString().slice(0, 10);
    let val = 0;
    const sums = (lastState?.daily_summaries || []).filter((d) => d.date >= sIso && d.date <= eIso && d.status === 'valid' && d.metrics);
    const wkts = (lastState?.workouts || []).filter((w) => w.status === 'completed' && (w.scheduled_at || w.logged_at || '').slice(0, 10) >= sIso && (w.scheduled_at || w.logged_at || '').slice(0, 10) <= eIso);
    if (goal.metric_type === 'running_distance_km') {
      val = Number(wkts.filter((w) => /run/.test(w.activity_type)).reduce((s, w) => s + (w.distance_km || 0), 0).toFixed(1));
    } else if (goal.metric_type === 'sleep_duration_minutes' && sums.length) {
      val = Math.round(sums.reduce((s, d) => s + (d.metrics.sleep?.duration_minutes || 0), 0) / sums.length);
    } else if (goal.metric_type === 'step_count' && sums.length) {
      val = Math.round(sums.reduce((s, d) => s + (d.metrics.step_count || 0), 0) / sums.length);
    } else if (goal.metric_type === 'recovery_score' && sums.length) {
      val = Math.round(sums.reduce((s, d) => s + (d.metrics.recovery?.recovery_score || 0), 0) / sums.length);
    } else if (goal.metric_type === 'body_weight_kg' && sums.length) {
      val = Number((sums.reduce((s, d) => s + (d.metrics.body_weight_kg || 0), 0) / sums.length).toFixed(1));
    } else {
      val = wkts.length;
    }
    periods.push({ label: `${sIso.slice(5)}`, range: `${formatDate(sIso)} – ${formatDate(eIso)}`, value: val, met: val >= goal.target_value });
  }

  const periodCard = el('div', { style: { background: '#1a2026', border: '1px solid #2b333c', borderRadius: '6px', padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px' } },
    el('div', {}, el('div', { style: { fontSize: '22px', fontWeight: '700', color: '#f8fafc' } }, String(goal.progress?.current ?? 0)), el('small', { style: { color: '#94a3b8' } }, `Current (${formatMetric(goal.metric_type)})`)),
    el('div', {}, el('div', { style: { fontSize: '22px', fontWeight: '700', color: '#14b8a6' } }, String(goal.target_value)), el('small', { style: { color: '#94a3b8' } }, `Target (${goal.aggregation || 'Total'})`)),
    el('div', {}, el('div', { style: { fontSize: '22px', fontWeight: '700', color: '#f8fafc' } }, String(goal.progress?.sample_count ?? 0)), el('small', { style: { color: '#94a3b8' } }, 'Activities / days')),
    el('div', {}, el('div', { style: { fontSize: '18px', fontWeight: '700', color: '#f8fafc' } }, formatStatusLabel(goal.status)), el('small', { style: { color: '#94a3b8' } }, goal.due_date ? `Due ${formatDate(goal.due_date.slice(0, 10))}` : 'Recurring'))
  );

  const canvas = el('canvas', { width: 820, height: 180, style: { width: '100%', height: '180px', display: 'block' } });
  const chartSection = el('section', { style: { marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #2b333c' } },
    el('h3', { style: { margin: '0 0 10px', fontSize: '15px' } }, 'History (24 periods)'),
    canvas
  );

  const periodsTable = el('section', { style: { marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #2b333c' } },
    el('h3', { style: { margin: '0 0 10px', fontSize: '15px' } }, 'All periods'),
    el('div', { class: 'table-wrap' },
      el('table', { class: 'data-table' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Period'), el('th', {}, 'Achieved'), el('th', {}, 'Target'), el('th', {}, 'Status'))),
        el('tbody', {}, ...periods.slice().reverse().slice(0, 12).map((p) =>
          el('tr', {},
            el('td', {}, p.range),
            el('td', {}, String(p.value)),
            el('td', {}, String(goal.target_value)),
            el('td', {}, badge(p.met ? 'Target met' : 'Below target', p.met ? 'achieved' : 'missed'))
          )
        ))
      )
    )
  );

  content.append(actions, periodCard, chartSection, periodsTable);
  styleTableCells(periodsTable);

  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#14191e';
    ctx.fillRect(0, 0, w, h);
    const maxV = Math.max(goal.target_value * 1.2, ...periods.map((p) => p.value), 1);
    const padL = 36, padB = 22, plotW = w - padL - 12, plotH = h - padB - 12;
    const barW = Math.max(8, plotW / periods.length - 6);
    const targetY = 12 + plotH * (1 - goal.target_value / maxV);
    ctx.strokeStyle = '#64748b';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(padL, targetY); ctx.lineTo(w - 12, targetY); ctx.stroke();
    ctx.setLineDash([]);
    periods.forEach((p, idx) => {
      const bh = Math.max(2, (p.value / maxV) * plotH);
      const x = padL + idx * (plotW / periods.length) + 3;
      const y = 12 + plotH - bh;
      ctx.fillStyle = p.met ? '#22c55e' : '#14b8a6';
      ctx.fillRect(x, y, barW, bh);
    });
  }
}

function beginEditGoal(goal) {
  editingGoalId = goal.goal_id;
  const set = (id, value) => { const node = document.getElementById(id); if (node) node.value = value == null ? '' : String(value); };
  document.getElementById('add-goal-title').textContent = 'Edit goal';
  document.querySelector('#create-goal-form button[type="submit"]').textContent = 'Save goal';
  set('goal-title', goal.title); set('goal-time-period', goal.period_type || 'Fixed date range'); set('goal-days', goal.period_days || 30);
  set('goal-description', goal.description); set('goal-period', goal.period || 'Weekly'); set('goal-active-from', goal.active_from);
  set('goal-metric', goal.metric_type); set('goal-target', goal.target_value); set('goal-due', goal.due_date?.slice(0, 10));
  set('goal-aggregation', goal.aggregation || 'Total'); set('goal-maximum', goal.maximum_value);
  set('goal-sport', goal.sport_filter || 'All sports'); set('goal-races', goal.race_filter || 'All activities');
  set('goal-min-distance', goal.minimum_distance_km); set('goal-max-distance', goal.maximum_distance_km);
  document.getElementById('goal-filters').hidden = !['running_distance_km', 'rehab_sessions'].includes(goal.metric_type);
  document.getElementById('goal-days-label').hidden = goal.period_type !== 'Last X days';
  document.getElementById('add-goal-dialog').showModal(); applyLayoutStyles();
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const child of children.flat()) {
    if (child != null) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const BADGE_STYLES = {
  valid: { background: '#134e4a', color: '#5eead4' },
  completed: { background: '#14532d', color: '#86efac' },
  achieved: { background: '#14532d', color: '#86efac' },
  active: { background: '#0c4a6e', color: '#7dd3fc' },
  planned: { background: '#0c4a6e', color: '#7dd3fc' },
  draft: { background: '#334155', color: '#cbd5e1' },
  no_data: { background: '#451a03', color: '#fcd34d' },
  warning: { background: '#451a03', color: '#fcd34d' },
  skipped: { background: '#451a03', color: '#fcd34d' },
  missed: { background: '#450a0a', color: '#fca5a5' },
  cancelled: { background: '#334155', color: '#94a3b8' },
  abandoned: { background: '#334155', color: '#94a3b8' },
  archived: { background: '#334155', color: '#94a3b8' }
};

function badge(text, variant) {
  const palette = BADGE_STYLES[variant] || { background: '#134e4a', color: '#5eead4' };
  return el('span', {
    class: `badge badge-${variant}`,
    style: {
      display: 'inline-block',
      whiteSpace: 'nowrap',
      padding: '2px 8px',
      borderRadius: '999px',
      fontSize: '11px',
      fontWeight: '600',
      textTransform: 'capitalize',
      ...palette
    }
  }, text);
}

function hydrateStaticIcons() {
  const toggleBtn = document.getElementById('sidebar-toggle-btn');
  if (toggleBtn && !toggleBtn.hasChildNodes()) toggleBtn.appendChild(makeIcon('menu', 18));
  const brandLogo = document.getElementById('brand-logo');
  if (brandLogo && !brandLogo.hasChildNodes()) brandLogo.appendChild(makeIcon('brand', 16));
  const bellBtn = document.getElementById('notif-bell-btn');
  if (bellBtn && !bellBtn.hasChildNodes()) bellBtn.appendChild(makeIcon('bell', 16));
  const profBtn = document.getElementById('profile-btn');
  if (profBtn && !profBtn.querySelector('svg')) {
    profBtn.textContent = '';
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    for (const d of ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z']) {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    profBtn.appendChild(svg);
  }

  for (const span of document.querySelectorAll('.nav-ico[data-icon]')) {
    if (!span.hasChildNodes()) span.appendChild(makeIcon(span.getAttribute('data-icon'), 15));
  }
}

function applyLayoutStyles() {
  const isMobile = window.innerWidth <= 960;
  const sidebarW = isMobile ? '0px' : (sidebarCollapsed ? '56px' : '210px');
  document.documentElement.style.background = '#1a1f24';
  Object.assign(document.body.style, {
    background: '#1a1f24',
    color: '#e2e8f0',
    fontSize: '15px',
    lineHeight: '1.5',
    margin: '0',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    minHeight: '100vh',
    height: 'auto',
    overflowX: 'hidden',
    overflowY: 'auto'
  });

  const topbar = document.getElementById('topbar');
  if (topbar) {
    Object.assign(topbar.style, {
      position: 'sticky',
      top: '0',
      zIndex: '20',
      height: '56px',
      background: '#012e38',
      borderBottom: '1px solid #0b414d',
      display: 'flex',
      alignItems: 'center'
    });
  }
  const topbarInner = document.getElementById('topbar-inner');
  if (topbarInner) {
    Object.assign(topbarInner.style, {
      width: '100%',
      padding: '0 16px',
      display: 'flex',
      alignItems: 'center',
      gap: '16px'
    });
  }
  const topbarLeft = document.getElementById('topbar-left');
  if (topbarLeft) {
    Object.assign(topbarLeft.style, { display: 'flex', alignItems: 'center', gap: '12px', flexShrink: '0' });
  }
  const toggleBtn = document.getElementById('sidebar-toggle-btn');
  if (toggleBtn) {
    Object.assign(toggleBtn.style, {
      background: 'transparent',
      border: '1px solid #164e5a',
      color: '#cbd5e1',
      borderRadius: '6px',
      width: '34px',
      height: '34px',
      display: 'grid',
      placeItems: 'center',
      padding: '0'
    });
  }
  const brand = document.getElementById('topbar-brand');
  if (brand) {
    Object.assign(brand.style, { padding: '0', display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', color: '#ffffff' });
    const mark = brand.querySelector('.brand-mark');
    if (mark) Object.assign(mark.style, { width: '28px', height: '28px', borderRadius: '6px', background: '#14b8a6', color: '#012e38', display: 'grid', placeItems: 'center' });
    const h1 = brand.querySelector('h1');
    if (h1) Object.assign(h1.style, { fontSize: '16px', fontWeight: '700', margin: '0', whiteSpace: 'nowrap', color: '#ffffff', letterSpacing: '0.01em' });
  }
  const searchWrap = document.getElementById('topbar-search-wrap');
  if (searchWrap) {
    Object.assign(searchWrap.style, {
      display: isMobile ? 'none' : 'block',
      flex: '1 1 260px',
      maxWidth: '460px',
      margin: '0 auto'
    });
    const gs = document.getElementById('global-search');
    if (gs) Object.assign(gs.style, { width: '100%', background: '#072229', color: '#e2e8f0', border: '1px solid #164e5a', borderRadius: '6px', padding: '7px 12px', fontSize: '12px' });
    const searchResults = document.getElementById('global-search-results');
    if (searchResults) Object.assign(searchResults.style, { position: 'absolute', top: '38px', left: '0', right: '0', maxHeight: '360px', overflowY: 'auto', background: '#1e252c', border: '1px solid #334155', borderRadius: '7px', boxShadow: '0 12px 30px rgba(0,0,0,.45)', zIndex: '45' });
    searchWrap.style.position = 'relative';
  }
  const topbarRight = document.getElementById('topbar-right');
  if (topbarRight) {
    Object.assign(topbarRight.style, { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '10px', flexShrink: '0' });
  }
  for (const wrap of document.querySelectorAll('.dropdown-wrap')) {
    Object.assign(wrap.style, { position: 'relative' });
  }
  const bellBtn = document.getElementById('notif-bell-btn');
  if (bellBtn) {
    Object.assign(bellBtn.style, {
      position: 'relative',
      width: '34px',
      height: '34px',
      borderRadius: '6px',
      border: '1px solid #164e5a',
      background: '#072229',
      color: '#cbd5e1',
      display: 'grid',
      placeItems: 'center',
      padding: '0'
    });
  }
  const profBtn = document.getElementById('profile-btn');
  if (profBtn) {
    Object.assign(profBtn.style, {
      width: '34px',
      height: '34px',
      borderRadius: '50%',
      border: '1px solid #2dd4bf',
      background: '#0f766e',
      color: '#ffffff',
      fontSize: '12px',
      fontWeight: '700',
      display: 'grid',
      placeItems: 'center',
      padding: '0'
    });
  }
  for (const menu of document.querySelectorAll('.dropdown-menu')) {
    Object.assign(menu.style, {
      position: 'absolute',
      right: '0',
      top: '42px',
      width: '300px',
      background: '#1e252c',
      border: '1px solid #334155',
      borderRadius: '8px',
      padding: '12px',
      boxShadow: '0 12px 30px rgba(0, 0, 0, 0.5)',
      zIndex: '40'
    });
  }

  const shellGrid = document.getElementById('shell-grid');
  if (shellGrid) {
    Object.assign(shellGrid.style, {
      display: 'grid',
      gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : `${sidebarW} minmax(0, 1fr) 360px`,
      gridTemplateRows: isMobile ? 'auto minmax(0, 1fr) auto' : 'auto',
      alignItems: 'stretch',
      minHeight: 'calc(100vh - 56px)',
      height: 'auto',
      overflowX: 'hidden',
      overflowY: 'visible'
    });
  }

  const leftSidebar = document.getElementById('left-sidebar');
  if (leftSidebar) {
    Object.assign(leftSidebar.style, {
      display: isMobile && sidebarCollapsed ? 'none' : 'flex',
      flexDirection: isMobile ? 'row' : 'column',
      flexWrap: isMobile ? 'wrap' : 'nowrap',
      gap: isMobile ? '6px' : '14px',
      padding: isMobile ? '10px 12px' : (sidebarCollapsed ? '14px 8px' : '16px 12px'),
      background: '#1b3138',
      borderRight: isMobile ? '0' : '1px solid #244049',
      borderBottom: isMobile ? '1px solid #244049' : '0',
      height: isMobile ? 'auto' : '100%',
      minHeight: '0',
      overflowY: isMobile ? 'hidden' : 'auto',
      boxSizing: 'border-box'
    });
    for (const grp of leftSidebar.querySelectorAll('.sidebar-group')) {
      Object.assign(grp.style, { display: 'flex', flexDirection: isMobile ? 'row' : 'column', gap: '3px' });
    }
    for (const lbl of leftSidebar.querySelectorAll('.sidebar-label')) {
      Object.assign(lbl.style, {
        display: (sidebarCollapsed || isMobile) ? 'none' : 'block',
        fontSize: '11px',
        fontWeight: '600',
        color: '#7fa1ab',
        padding: '4px 10px 2px',
        textTransform: 'uppercase',
        letterSpacing: '0.04em'
      });
    }
    for (const link of leftSidebar.querySelectorAll('.nav-btn')) {
      const active = link.getAttribute('aria-current') === 'page';
      Object.assign(link.style, {
        display: 'flex',
        alignItems: 'center',
        justifyContent: (sidebarCollapsed && !isMobile) ? 'center' : 'flex-start',
        gap: '10px',
        textDecoration: 'none',
        padding: '8px 10px',
        borderRadius: '6px',
        fontSize: '13px',
        fontWeight: active ? '600' : '500',
        background: active ? '#0f3f48' : 'transparent',
        color: active ? '#ffffff' : '#cbd5e1',
        whiteSpace: 'nowrap'
      });
      const txt = link.querySelector('.nav-text');
      if (txt) txt.style.display = (sidebarCollapsed && !isMobile) ? 'none' : 'inline';
    }
  }

  const main = document.getElementById('hub-main');
  if (main) {
    Object.assign(main.style, {
      minWidth: '0',
      padding: isMobile ? '16px' : '22px 28px',
      height: 'auto',
      overflowY: 'visible',
      boxSizing: 'border-box'
    });
  }

  const healthRail = document.getElementById('health-rail');
  if (healthRail) {
    Object.assign(healthRail.style, {
      display: 'flex',
      flexDirection: 'column',
      gap: '18px',
      padding: isMobile ? '0 16px 24px' : '22px 18px',
      borderLeft: isMobile ? '0' : '1px solid #2b333c',
      background: '#1a1f24',
      height: 'auto',
      minHeight: '0',
      overflowY: 'visible',
      boxSizing: 'border-box'
    });
  }

  for (const h2 of document.querySelectorAll('#hub-main h2')) {
    Object.assign(h2.style, { fontSize: '22px', fontWeight: '700', margin: '0', color: '#f8fafc' });
  }
  for (const h3 of document.querySelectorAll('#hub-main h3, #health-rail h3')) {
    Object.assign(h3.style, { fontSize: '16px', fontWeight: '600', margin: '0', color: '#f1f5f9' });
  }
  for (const cls of ['.head-actions', '.health-head-title', '.week-browser-controls', '.calendar-controls', '.weather-action-row', '.goal-condition-actions', '.activities-bottom-controls']) {
    for (const elNode of document.querySelectorAll(cls)) {
      Object.assign(elNode.style, { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' });
    }
  }
  for (const formNode of document.querySelectorAll('.inline-form')) {
    Object.assign(formNode.style, { marginBottom: '14px' });
  }
  const railNote = document.querySelector('.rail-note');
  if (railNote) Object.assign(railNote.style, { color: '#7c8b96', lineHeight: '1.45' });
  const helperNote = document.querySelector('.goal-helper-note');
  if (helperNote) Object.assign(helperNote.style, { color: '#94a3b8', fontSize: '12px' });

  const miniGrid = document.getElementById('health-trends-mini-grid');
  if (miniGrid) {
    Object.assign(miniGrid.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: '12px',
      marginTop: '14px'
    });
  }

  const footer = document.getElementById('hub-footer');
  if (footer) {
    Object.assign(footer.style, {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: isMobile ? '10px 18px' : '12px 28px',
      padding: isMobile ? '18px 16px' : '18px 32px',
      background: '#13171b',
      borderTop: '1px solid #2b333c',
      color: '#94a3b8',
      fontSize: '13px'
    });
    for (const a of footer.querySelectorAll('a')) {
      Object.assign(a.style, { color: '#94a3b8', textDecoration: 'none', whiteSpace: 'nowrap' });
    }
  }

  for (const sec of document.querySelectorAll('.rail-section')) {
    Object.assign(sec.style, {
      paddingBottom: '16px',
      borderBottom: '1px solid #2b333c'
    });
  }
  for (const rh of document.querySelectorAll('.rail-head')) {
    Object.assign(rh.style, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' });
  }
  for (const row of document.querySelectorAll('.rail-row')) {
    Object.assign(row.style, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '6px 0',
      borderBottom: '1px solid #242b33',
      fontSize: '12px',
      color: '#cbd5e1'
    });
  }
  for (const row of document.querySelectorAll('.calc-row')) {
    Object.assign(row.style, { marginTop: '8px' });
  }
  for (const head of document.querySelectorAll('.calc-head')) {
    Object.assign(head.style, { display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px', color: '#cbd5e1' });
  }
  for (const track of document.querySelectorAll('.calc-track')) {
    Object.assign(track.style, { height: '6px', background: '#11161a', borderRadius: '999px', overflow: 'hidden' });
  }

  for (const panel of document.querySelectorAll('.view-panel')) {
    Object.assign(panel.style, { display: panel.hidden ? 'none' : 'flex', flexDirection: 'column', gap: '22px' });
  }

  // Flat sections in main body (matching Runalyze's borderless body layout)
  for (const fs of document.querySelectorAll('.flat-section')) {
    Object.assign(fs.style, {
      paddingBottom: '18px',
      borderBottom: '1px solid #2b333c'
    });
  }
  for (const sh of document.querySelectorAll('.section-head')) {
    Object.assign(sh.style, { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' });
  }

  const kpiGrid = document.getElementById('recovery-kpi-grid');
  if (kpiGrid) {
    Object.assign(kpiGrid.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
      gap: '12px',
      marginTop: '10px'
    });
  }
  const trendsStats = document.getElementById('trends-stats-grid');
  if (trendsStats) {
    Object.assign(trendsStats.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
      gap: '12px',
      marginTop: '14px'
    });
  }
  const plotGrid = document.querySelector('.plot-grid');
  if (plotGrid) Object.assign(plotGrid.style, { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '18px' });
  for (const panel of document.querySelectorAll('.plot-panel')) Object.assign(panel.style, { display: 'flex', flexDirection: 'column', gap: '8px' });
  const chips = document.getElementById('health-metric-chips');
  if (chips) {
    Object.assign(chips.style, { display: 'flex', flexWrap: 'wrap', gap: '8px' });
  }
  const presets = document.getElementById('goal-presets-bar');
  if (presets) {
    Object.assign(presets.style, { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginBottom: '12px' });
  }
  const goalSection = document.querySelector('.goal-page-section');
  if (goalSection) Object.assign(goalSection.style, { width: '100%' });
  const goalList = document.getElementById('goals-list');
  if (goalList) Object.assign(goalList.style, { display: 'flex', flexDirection: 'column', width: '100%' });
  for (const row of document.querySelectorAll('.routine-row-head')) {
    Object.assign(row.style, { gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'minmax(190px, 1.1fr) minmax(180px, 1fr) 100px 220px' });
  }
  for (const row of document.querySelectorAll('.goal-row-main')) {
    Object.assign(row.style, { gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'minmax(220px, 1.1fr) minmax(200px, 1fr) minmax(260px, 1.2fr)', alignItems: isMobile ? 'stretch' : 'center' });
  }
  for (const actions of document.querySelectorAll('.goal-row-actions')) {
    Object.assign(actions.style, { display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '90px minmax(0, 1fr)', alignItems: 'center', justifyContent: 'stretch', justifyItems: isMobile ? 'stretch' : 'stretch', gap: '8px' });
    const menuButton = actions.querySelector('.row-action-trigger');
    if (menuButton) Object.assign(menuButton.style, { justifySelf: 'end' });
  }
  const sportsGrid = document.getElementById('sports-summary-grid');
  if (sportsGrid) {
    Object.assign(sportsGrid.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' });
  }

  for (const h of document.querySelectorAll('h2, h3, h4')) {
    Object.assign(h.style, { color: '#f1f5f9', margin: '0' });
  }
  for (const link of document.querySelectorAll('.link-btn')) {
    Object.assign(link.style, { color: '#2dd4bf', textDecoration: 'none', fontSize: '12px', fontWeight: '600' });
  }
  for (const inp of document.querySelectorAll('input, select')) {
    if (inp.id === 'global-search') continue;
    Object.assign(inp.style, {
      background: '#14191e',
      color: '#e2e8f0',
      border: '1px solid #334155',
      borderRadius: '6px',
      padding: '6px 10px',
      fontSize: '12px'
    });
  }
  for (const select of document.querySelectorAll('#health-rail select')) Object.assign(select.style, { width: 'auto', maxWidth: '118px', minWidth: '82px', padding: '4px 22px 4px 7px', fontSize: '10px', flex: '0 1 auto' });
  for (const ta of document.querySelectorAll('textarea')) Object.assign(ta.style, { background: '#14191e', color: '#e2e8f0', border: '1px solid #334155', borderRadius: '6px', padding: '8px 10px', font: 'inherit', resize: 'vertical' });
  for (const btn of document.querySelectorAll('button')) {
    if (['sidebar-toggle-btn', 'notif-bell-btn', 'profile-btn'].includes(btn.id) || btn.classList.contains('calendar-day-tile') || btn.classList.contains('row-action-trigger')) continue;
    if (btn.classList.contains('primary')) {
      Object.assign(btn.style, {
        background: '#0f766e',
        borderColor: '#14b8a6',
        color: '#ffffff',
        borderRadius: '6px',
        padding: '7px 12px',
        fontSize: '12px',
        fontWeight: '600'
      });
    } else {
      Object.assign(btn.style, {
        background: '#252d35',
        borderColor: '#36414d',
        color: '#e2e8f0',
        borderRadius: '6px',
        padding: '7px 12px',
        fontSize: '12px'
      });
    }
  }
  for (const dlg of document.querySelectorAll('dialog')) {
    Object.assign(dlg.style, {
      background: '#222830',
      color: '#e2e8f0',
      border: '1px solid #3b4652',
      borderRadius: '10px',
      maxWidth: '580px',
      width: 'calc(100% - 32px)',
      padding: '22px',
      maxHeight: 'min(88vh, 900px)',
      overflowY: 'auto'
    });
    for (const mh of dlg.querySelectorAll('.modal-head')) {
      Object.assign(mh.style, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' });
    }
    for (const mt of dlg.querySelectorAll('.modal-tabs')) {
      Object.assign(mt.style, { display: 'flex', gap: '8px', marginBottom: '16px' });
    }
    for (const mg of dlg.querySelectorAll('.modal-grid')) {
      Object.assign(mg.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' });
      for (const lbl of mg.querySelectorAll('label')) {
        Object.assign(lbl.style, { display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: '600', color: '#94a3b8' });
      }
    }
    for (const wide of dlg.querySelectorAll('.modal-wide')) Object.assign(wide.style, { gridColumn: '1 / -1' });
    for (const fieldset of dlg.querySelectorAll('.goal-filters')) Object.assign(fieldset.style, { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', border: '1px solid #3b4652', borderRadius: '8px', padding: '14px' });
    for (const ma of dlg.querySelectorAll('.modal-actions')) {
      Object.assign(ma.style, { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' });
    }
  }
  for (const form of document.querySelectorAll('.inline-form')) {
    const isFilter = form.id === 'metrics-filter-form';
    Object.assign(form.style, {
      display: 'flex',
      flexWrap: (isFilter && !isMobile) ? 'nowrap' : 'wrap',
      gap: '12px',
      alignItems: 'flex-end',
      marginTop: isFilter ? '0' : '6px'
    });
    for (const lbl of form.querySelectorAll('label')) {
      Object.assign(lbl.style, {
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        fontSize: '12px',
        fontWeight: '600',
        color: '#94a3b8',
        flex: isFilter ? '0 0 auto' : '1 1 150px'
      });
    }
    for (const btn of form.querySelectorAll('button')) {
      Object.assign(btn.style, { whiteSpace: 'nowrap', flexShrink: '0' });
    }
  }
  for (const chartWrap of document.querySelectorAll('.chart-wrap')) {
    Object.assign(chartWrap.style, { padding: '12px', background: '#161b20', borderRadius: '8px', border: '1px solid #2b333c', overflowX: 'auto' });
  }
  for (const wrap of document.querySelectorAll('.table-wrap')) {
    Object.assign(wrap.style, { overflowX: 'auto' });
  }
  for (const tbl of document.querySelectorAll('.data-table')) {
    Object.assign(tbl.style, { width: '100%', borderCollapse: 'collapse', fontSize: '13px' });
    for (const th of tbl.querySelectorAll('th')) {
      Object.assign(th.style, {
        textAlign: 'left',
        padding: '9px 12px',
        borderBottom: '1px solid #2e3740',
        background: '#161b20',
        fontSize: '11px',
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        color: '#94a3b8',
        whiteSpace: 'nowrap'
      });
    }
    for (const td of tbl.querySelectorAll('td')) td.style.whiteSpace = 'nowrap';
  }
  const overviewTable = document.getElementById('overview-activities-table');
  if (overviewTable) overviewTable.style.minWidth = '1120px';
  const workoutsTable = document.getElementById('workouts-table');
  if (workoutsTable) workoutsTable.style.minWidth = '920px';
  for (const pager of document.querySelectorAll('.pager-bar')) {
    Object.assign(pager.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginTop: '14px', fontSize: '12px', color: '#94a3b8' });
  }
  for (const list of document.querySelectorAll('.styled-list')) {
    Object.assign(list.style, { listStyle: 'none', padding: '0', margin: '8px 0 0', display: 'flex', flexDirection: 'column', gap: '8px' });
  }
  const routines = document.getElementById('routines-container');
  if (routines) {
    Object.assign(routines.style, { display: 'flex', flexDirection: 'column', gap: '0', width: '100%' });
  }
}

function styleTableCells(tbody) {
  for (const tr of tbody.querySelectorAll('tr')) {
    for (const td of tr.querySelectorAll('td')) {
      Object.assign(td.style, { padding: '8px 12px', borderBottom: '1px solid #252c34', verticalAlign: 'middle', color: '#e2e8f0', whiteSpace: 'nowrap' });
    }
  }
}

let toastTimer = null;

function showToast(message, isError = false) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  if (toastTimer) clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  Object.assign(toast.style, {
    position: 'fixed',
    right: '24px',
    bottom: '24px',
    zIndex: '50',
    maxWidth: '380px',
    padding: '12px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '500',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
    background: isError ? '#7f1d1d' : '#0f766e',
    border: isError ? '1px solid #ef4444' : '1px solid #14b8a6',
    color: '#ffffff'
  });
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 4500);
}

function hideToast() {
  const toast = document.getElementById('toast');
  if (toast) toast.hidden = true;
  if (toastTimer) clearTimeout(toastTimer);
}

function setStatus(message, isError = false) {
  if (isError) showToast(message, true);
}

async function authenticate() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const token = hash.get('access');
  if (token) {
    history.replaceState(null, '', '#/overview');
    const res = await fetch('/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || 'Session authentication failed');
    csrfToken = out.csrf;
    return;
  }
  const res = await fetch('/session');
  if (!res.ok) {
    const out = await res.json().catch(() => ({}));
    throw new Error(out.error || 'Session expired. Open the current Health Hub access link again.');
  }
  const out = await res.json();
  csrfToken = out.csrf;
}

function isReadTool(name) {
  return [
    'health-hub.get_daily_summary',
    'health-hub.list_metrics',
    'health-hub.list_workouts',
    'health-hub.list_goals',
    'health-hub.list_routine_templates',
    'health-hub.list_notifications'
  ].includes(name);
}

async function callTool(name, args = {}) {
  const payload = { ...args };
  if (payload.expected_version === undefined && currentVersion && !isReadTool(name)) {
    payload.expected_version = currentVersion;
    payload.request_id = `web-${Date.now()}-${++pendingReqCounter}`;
  }
  const res = await fetch('/api/call', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Pale-CSRF': csrfToken
    },
    body: JSON.stringify({ name, arguments: payload })
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error || 'Request failed');
  if (!['ok', 'committed', 'ready'].includes(out.status)) {
    if (out.status === 'stale_version' && out.current_version) {
      currentVersion = out.current_version;
    }
    throw new Error(out.message || out.status);
  }
  if (out.version) currentVersion = out.version;
  return out;
}

async function loadStateFromHost() {
  const toolsRes = await fetch('/api/tools');
  const discovered = await toolsRes.json().catch(() => ({}));
  if (!toolsRes.ok) throw new Error(discovered.error || `Failed to discover health tools (HTTP ${toolsRes.status})`);
  if (!Array.isArray(discovered.tools)) throw new Error('Health tool discovery returned an invalid response.');
  availableTools = new Set((discovered.tools || []).map((t) => t.name));

  const startDate = document.getElementById('metrics-start').value || '2025-10-01';
  const endDate = document.getElementById('metrics-end').value || '2026-12-31';

  const [sleepRes, recRes, strainRes, weightRes, stepsRes, wkRes, goalRes, rtnRes, notifRes] = await Promise.all([
    callTool('health-hub.list_metrics', { metric_type: 'sleep', start_date: startDate, end_date: endDate }),
    callTool('health-hub.list_metrics', { metric_type: 'recovery', start_date: startDate, end_date: endDate }),
    callTool('health-hub.list_metrics', { metric_type: 'strain', start_date: startDate, end_date: endDate }),
    callTool('health-hub.list_metrics', { metric_type: 'body_weight', start_date: startDate, end_date: endDate }),
    callTool('health-hub.list_metrics', { metric_type: 'step_count', start_date: startDate, end_date: endDate }),
    callTool('health-hub.list_workouts', {}),
    callTool('health-hub.list_goals', {}),
    callTool('health-hub.list_routine_templates', {}),
    callTool('health-hub.list_notifications', {})
  ]);

  const byDate = new Map();
  const ensure = (d) => {
    if (!byDate.has(d.date)) {
      byDate.set(d.date, { date: d.date, status: d.status, reason: d.reason, metrics: {} });
    }
    return byDate.get(d.date);
  };
  for (const s of sleepRes.series) {
    const row = ensure(s);
    if (s.status === 'valid') row.metrics.sleep = s.sleep;
  }
  for (const r of recRes.series) {
    const row = ensure(r);
    if (r.status === 'valid') row.metrics.recovery = r.recovery;
  }
  for (const st of strainRes.series) {
    const row = ensure(st);
    if (st.status === 'valid') row.metrics.day_strain = st.strain;
  }
  for (const w of weightRes.series) {
    const row = ensure(w);
    if (w.status === 'valid') row.metrics.body_weight_kg = w.body_weight;
  }
  for (const steps of stepsRes.series) {
    const row = ensure(steps);
    if (steps.status === 'valid') row.metrics.step_count = steps.step_count;
  }

  return {
    daily_summaries: Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date)),
    workouts: wkRes.workouts || [],
    goals: goalRes.goals || [],
    routine_templates: rtnRes.routine_templates || [],
    notifications: notifRes.notifications || []
  };
}

function renderCalendarHeatmap(summaries, workouts = []) {
  const container = document.getElementById('calendar-heatmap');
  if (!container) return;
  container.replaceChildren();
  const recent = (summaries || []).slice(-28);
  const metric = document.getElementById('calendar-metric-filter')?.value || 'recovery';
  const scope = document.getElementById('calendar-scope-filter')?.value || 'all';
  const trainingDates = new Set((workouts || []).filter((w) => w.status === 'completed').map((w) => (w.scheduled_at || w.logged_at || '').slice(0, 10)));
  const grid = el('div', {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(7, 1fr)',
      gap: '6px'
    }
  });
  const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  for (const label of weekdays) grid.append(el('span', { style: { height: '16px', textAlign: 'center', color: '#82909c', fontSize: '10px', fontWeight: '700' } }, label));
  if (recent.length) {
    const firstDay = new Date(`${recent[0].date}T00:00:00Z`).getUTCDay();
    const mondayOffset = (firstDay + 6) % 7;
    for (let i = 0; i < mondayOffset; i++) grid.append(el('span', { 'aria-hidden': 'true' }));
  }
  for (const day of recent) {
    let value;
    if (metric === 'strain') value = day.metrics?.day_strain;
    else if (metric === 'sleep') value = day.metrics?.sleep?.sleep_score;
    else value = day.metrics?.recovery?.recovery_score;
    const hasTraining = trainingDates.has(day.date);
    let bg = '#2b333c';
    if (scope === 'training') {
      bg = hasTraining ? '#38bdf8' : '#20262c';
    } else if (scope === 'health') {
      if (day.status === 'no_data') bg = '#78350f';
      else if (value >= (metric === 'strain' ? 14 : 70)) bg = '#22c55e';
      else if (value >= (metric === 'strain' ? 8 : 45)) bg = '#14b8a6';
      else if (value != null) bg = '#ef4444';
    } else {
      if (hasTraining) bg = '#38bdf8';
      else if (day.status === 'no_data') bg = '#78350f';
      else if (value >= (metric === 'strain' ? 14 : 70)) bg = '#22c55e';
      else if (value >= (metric === 'strain' ? 8 : 45)) bg = '#14b8a6';
      else if (value != null) bg = '#ef4444';
    }
    const valueLabel = metric === 'strain' ? `Day strain ${value ?? '--'}` : `${metric === 'sleep' ? 'Sleep score' : 'Recovery'} ${value ?? '--'}%`;
    grid.append(el('button', {
      type: 'button',
      class: 'calendar-day-tile',
      title: `${day.date}: ${hasTraining ? 'Activity recorded · ' : ''}${day.status === 'no_data' ? 'Device Not Worn' : valueLabel}`,
      'aria-label': `${day.date}, ${day.status === 'no_data' ? 'Device not worn' : valueLabel}`,
      style: { height: '24px', minWidth: '0', padding: '0', border: (scope !== 'health' && hasTraining) ? '1px solid #bae6fd' : '0', borderRadius: '4px', background: bg, cursor: 'pointer', color: '#082f49', fontSize: '10px', fontWeight: '700' },
      onclick: () => {
        const from = document.getElementById('workout-from-filter');
        const to = document.getElementById('workout-to-filter');
        if (from && to) { from.value = day.date; to.value = day.date; }
        document.getElementById('workout-status-filter').value = '';
        document.getElementById('workout-sport-filter').value = '';
        workoutsPage = 0;
        location.hash = '#/workouts';
        if (lastState) renderApp(lastState);
      }
    }, String(Number(day.date.slice(-2)))));
  }
  container.append(grid);
}

function renderSportsSummary(workouts, summaries) {
  const grid = document.getElementById('sports-summary-grid');
  if (!grid) return;
  grid.replaceChildren();
  const periodVal = document.getElementById('sports-period-select')?.value || '30';
  const latestDate = (summaries || []).length ? summaries[summaries.length - 1].date : '2025-12-31';
  const cutoffMs = periodVal === 'all' ? 0 : Date.parse(`${latestDate}T23:59:59Z`) - Number(periodVal) * 86400000;

  const counts = new Map();
  for (const w of workouts || []) {
    if (w.status !== 'completed') continue;
    const tMs = Date.parse(w.scheduled_at || w.logged_at || '');
    if (cutoffMs && (!Number.isFinite(tMs) || tMs < cutoffMs)) continue;
    const prev = counts.get(w.activity_type) || { count: 0, minutes: 0 };
    prev.count += 1;
    prev.minutes += w.duration_minutes || 0;
    counts.set(w.activity_type, prev);
  }
  const top = Array.from(counts.entries()).sort((a, b) => b[1].count - a[1].count).slice(0, 4);
  if (!top.length) {
    grid.append(el('small', { style: { color: '#94a3b8' } }, 'No completed sessions in range'));
    return;
  }
  for (const [type, stat] of top) {
    const info = activityInfo(type);
    grid.append(
      el('div', { style: { border: '1px solid #2b333c', borderRadius: '6px', padding: '8px 10px', fontSize: '12px' } },
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', color: '#94a3b8', fontSize: '11px' } }, makeIcon(info.icon, 13), info.label),
        el('strong', { style: { display: 'block', marginTop: '3px' } }, `${stat.count}× · ${Math.round(stat.minutes / 60)}h`)
      )
    );
  }
}

function drawTrendsChart(summaries, canvasId = 'analysis-chart', fixedMode = 'recovery_sleep') {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const days = Number(document.getElementById('trends-window')?.value || 30);
  const mode = fixedMode;
  const series = summaries.slice(-days);

  if (!series.length) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px sans-serif';
    ctx.fillText('No biometric records in selected window.', 20, 40);
    return;
  }

  const padL = 44;
  const padR = 16;
  const padT = 28;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const valid = series.filter((r) => r.status === 'valid' && r.metrics);
  const minVal = mode === 'weight'
    ? Math.floor(Math.min(...valid.map((r) => r.metrics.body_weight_kg || 60)) - 2)
    : (mode === 'hrv_rhr' ? 30 : 0);
  const maxVal = mode === 'weight'
    ? Math.ceil(Math.max(...valid.map((r) => r.metrics.body_weight_kg || 60)) + 2)
    : (mode === 'hrv_rhr' ? 110 : 100);

  ctx.font = '11px sans-serif';
  if (mode === 'recovery_sleep') {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(padL, 8, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Recovery %', padL + 14, 17);
    ctx.fillStyle = '#14b8a6';
    ctx.fillRect(padL + 100, 8, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Sleep Score', padL + 114, 17);
  } else if (mode === 'hrv_rhr') {
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(padL, 8, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('HRV (ms)', padL + 14, 17);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(padL + 90, 8, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Resting HR (bpm)', padL + 104, 17);
  } else {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(padL, 8, 10, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Body Weight (kg)', padL + 14, 17);
  }

  ctx.strokeStyle = '#2b333c';
  ctx.lineWidth = 1;
  for (const frac of [0, 0.5, 1]) {
    const val = Math.round(minVal + frac * (maxVal - minVal));
    const y = padT + plotH - frac * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w - padR, y);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(String(val), 6, y + 4);
  }

  const step = plotW / Math.max(1, series.length);
  const barW = Math.max(2, Math.min(10, step * 0.35));
  const yFor = (v) => padT + plotH - ((Math.max(minVal, Math.min(maxVal, v)) - minVal) / Math.max(1, maxVal - minVal)) * plotH;

  series.forEach((row, idx) => {
    const x = padL + idx * step;
    if (row.status === 'no_data') {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.fillRect(x, padT, Math.max(4, step * 0.7), plotH);
    } else if (mode === 'recovery_sleep') {
      const recH = padT + plotH - yFor(row.metrics?.recovery?.recovery_score ?? 0);
      const slpH = padT + plotH - yFor(row.metrics?.sleep?.sleep_score ?? 0);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x, padT + plotH - recH, barW, recH);
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(x + barW + 1, padT + plotH - slpH, barW, slpH);
    } else if (mode === 'hrv_rhr') {
      const hrvY = yFor(row.metrics?.recovery?.hrv_rmssd ?? minVal);
      const rhrY = yFor(row.metrics?.recovery?.resting_hr ?? minVal);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(x, hrvY - 2, 4, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(x, rhrY - 2, 4, 4);
    } else {
      const wtY = yFor(row.metrics?.body_weight_kg ?? minVal);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x, wtY - 2, 4, 4);
    }

    if (idx === 0 || idx === series.length - 1 || idx % Math.max(1, Math.floor(series.length / 6)) === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.fillText(row.date.slice(5), x, h - 8);
    }
  });

  const statsGrid = canvasId === 'analysis-chart' ? document.getElementById('trends-stats-grid') : null;
  if (statsGrid) {
    statsGrid.replaceChildren();
    const avg = (arr) => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : '--';
    const items = [
      { label: 'Avg Recovery', val: `${avg(valid.map((r) => r.metrics.recovery.recovery_score))}%` },
      { label: 'Avg HRV', val: `${avg(valid.map((r) => r.metrics.recovery.hrv_rmssd))} ms` },
      { label: 'Avg Resting HR', val: `${avg(valid.map((r) => r.metrics.recovery.resting_hr))} bpm` },
      { label: 'No-Data Days', val: String(series.filter((r) => r.status === 'no_data').length) }
    ];
    for (const it of items) {
      statsGrid.append(
        el('div', { style: { border: '1px solid #2b333c', borderRadius: '6px', padding: '10px 12px' } },
          el('div', { style: { fontSize: '11px', color: '#94a3b8' } }, it.label),
          el('strong', { style: { fontSize: '18px', color: '#f1f5f9' } }, it.val)
        )
      );
    }
  }
}

function renderPager(containerId, page, totalItems, onPageChange, pageSize = PAGE_SIZE) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.replaceChildren();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const start = totalItems === 0 ? 0 : safePage * pageSize + 1;
  const end = Math.min(totalItems, (safePage + 1) * pageSize);

  container.append(
    el('span', {}, `Showing ${start}–${end} of ${totalItems}`),
    el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
      el('button', {
        type: 'button',
        disabled: safePage <= 0,
        onclick: () => onPageChange(safePage - 1)
      }, 'Previous'),
      el('span', {}, `Page ${safePage + 1} of ${totalPages}`),
      el('button', {
        type: 'button',
        disabled: safePage >= totalPages - 1,
        onclick: () => onPageChange(safePage + 1)
      }, 'Next')
    )
  );
  Object.assign(container.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginTop: '14px', fontSize: '12px', color: '#94a3b8' });
  for (const button of container.querySelectorAll('button')) Object.assign(button.style, { padding: '6px 10px', background: '#252d35', border: '1px solid #36414d', borderRadius: '6px', color: '#e2e8f0', whiteSpace: 'nowrap' });
}

function renderApp(state) {
  if (closeActiveActionMenu) closeActiveActionMenu();
  const previousState = lastState;
  lastState = state;

  if (previousState !== state) renderCalendarHeatmap(state.daily_summaries || [], state.workouts || []);
  renderSportsSummary(state.workouts || [], state.daily_summaries || []);
  drawTrendsChart(state.daily_summaries || [], 'analysis-chart', 'recovery_sleep');
  drawTrendsChart(state.daily_summaries || [], 'trends-chart', 'hrv_rhr');

  const validSummaries = (state.daily_summaries || []).filter((s) => s.status === 'valid');
  const latest = validSummaries[validSummaries.length - 1];

  // Right rail Health period aggregation (Latest 24h / 7-day avg / 30-day avg)
  const healthPeriod = document.getElementById('rail-health-period')?.value || 'latest';
  const windowDays = healthPeriod === 'latest' ? validSummaries.slice(-1) : validSummaries.slice(-Number(healthPeriod));
  const avgNum = (fn) => windowDays.length ? Math.round(windowDays.reduce((s, d) => s + fn(d), 0) / windowDays.length) : null;

  const periodDays = Number(document.getElementById('rail-calculation-period')?.value || 30);
  const completed = (state.workouts || []).filter((w) => w.status === 'completed');
  const lastSummaryDate = validSummaries.at(-1)?.date || '2025-12-31';
  const lastWorkoutDate = completed.reduce((latestDate, w) => {
    const date = (w.scheduled_at || w.logged_at || '').slice(0, 10);
    return date > latestDate ? date : latestDate;
  }, lastSummaryDate);
  const anchorDate = lastWorkoutDate > lastSummaryDate ? lastWorkoutDate : lastSummaryDate;
  const activityLoad = new Map();
  for (const workout of completed) {
    const date = (workout.scheduled_at || workout.logged_at || '').slice(0, 10);
    if (!date || workout.perceived_exertion == null) continue;
    activityLoad.set(date, (activityLoad.get(date) || 0) + (workout.duration_minutes || 0) * workout.perceived_exertion);
  }
  const dailyLoad = (back) => {
    const date = new Date(`${anchorDate}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - back);
    return activityLoad.get(date.toISOString().slice(0, 10)) || 0;
  };
  const ewma = (days) => {
    const alpha = 2 / (days + 1);
    let value = 0;
    for (let i = days * 4 - 1; i >= 0; i--) value += alpha * (dailyLoad(i) - value);
    return value;
  };
  const ctl = ewma(42);
  const atl = ewma(7);
  const tsb = ctl - atl;
  const loads = Array.from({ length: periodDays }, (_, i) => dailyLoad(i));
  const recentWorkouts = completed.filter((w) => {
    const date = (w.scheduled_at || w.logged_at || '').slice(0, 10);
    const diff = Math.floor((Date.parse(`${anchorDate}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86400000);
    return Number.isFinite(diff) && diff >= 0 && diff < periodDays;
  });
  const activeDays = new Set(recentWorkouts.map((w) => (w.scheduled_at || w.logged_at || '').slice(0, 10)));
  const restDays = Math.max(0, periodDays - activeDays.size);
  const totalLoad = loads.reduce((a, b) => a + b, 0);
  const meanDaily = totalLoad / periodDays;
  const variance = loads.reduce((sum, value) => sum + (value - meanDaily) ** 2, 0) / periodDays;
  const monotony = variance > 0 ? (meanDaily / Math.sqrt(variance)).toFixed(1) : '--';
  const strain = monotony === '--' ? 0 : totalLoad * Number(monotony);
  const calcVals = [
    ['val-vo2', 'bar-vo2', '--', 0, '#64748b'],
    ['val-ctl', 'bar-ctl', `${Math.round(ctl)}`, Math.min(100, ctl / 10), '#14b8a6'],
    ['val-atl', 'bar-atl', `${Math.round(atl)}`, Math.min(100, atl / 10), '#0ea5e9'],
    ['val-tsb', 'bar-tsb', `${Math.round(tsb)}`, Math.min(100, Math.abs(tsb) / 10), tsb < 0 ? '#f87171' : '#22c55e'],
    ['val-workload', 'bar-workload', ctl ? `${(atl / ctl).toFixed(2)}` : '--', Math.min(100, ctl ? (atl / ctl) * 50 : 0), '#f59e0b'],
    ['val-rest-days', 'bar-rest-days', `${restDays}`, Math.min(100, restDays / periodDays * 100), '#22c55e'],
    ['val-monotony', 'bar-monotony', monotony, Math.min(100, Number(monotony) * 20 || 0), '#a3e635'],
    ['val-training-strain', 'bar-training-strain', `${Math.round(strain)}`, Math.min(100, strain / 20), '#38bdf8']
  ];
  const pacedRuns = completed.filter((w) => /run/.test(w.activity_type) && w.distance_km > 0 && w.duration_minutes > 0);
  let effectiveVo2 = null;
  if (pacedRuns.length) {
    const sample = pacedRuns.slice(-12);
    const estList = sample.map((w) => {
      const vMpm = (w.distance_km * 1000) / w.duration_minutes;
      const vo2 = -4.60 + 0.182258 * vMpm + 0.000104 * vMpm * vMpm;
      const hrFactor = w.avg_hr ? Math.max(0.62, Math.min(0.95, (w.avg_hr - 45) / 145)) : 0.78;
      return vo2 / hrFactor;
    });
    effectiveVo2 = Number((estList.reduce((a, b) => a + b, 0) / estList.length).toFixed(1));
    calcVals[0] = ['val-vo2', 'bar-vo2', `${effectiveVo2}`, Math.min(100, (effectiveVo2 / 80) * 100), '#38bdf8'];
  }
  for (const [valueId, barId, value, width, color] of calcVals) {
    const valueNode = document.getElementById(valueId);
    const barNode = document.getElementById(barId);
    if (valueNode) valueNode.textContent = value;
    if (barNode) Object.assign(barNode.style, { width: `${width}%`, height: '100%', background: color });
  }
  const progSport = document.getElementById('prognosis-sport')?.value || 'Running';
  const sportRegex = progSport === 'Cycling' ? /cycling|bike/ : progSport === 'Swimming' ? /swim/ : /run/;
  const progSessions = recentWorkouts.filter((w) => sportRegex.test(w.activity_type));
  const allSportSessions = completed.filter((w) => sportRegex.test(w.activity_type));
  const avgPaceSec = (() => {
    const withDist = allSportSessions.filter((w) => w.distance_km > 0 && w.duration_minutes > 0);
    if (!withDist.length) return null;
    const totalSec = withDist.reduce((s, w) => s + w.duration_minutes * 60, 0);
    const totalKm = withDist.reduce((s, w) => s + w.distance_km, 0);
    return totalKm > 0 ? totalSec / totalKm : null;
  })();
  const fmtSecPace = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')} /km`;
  const fmtRaceTime = (km, factor) => {
    if (!avgPaceSec) return '--';
    const tot = Math.round(avgPaceSec * km * factor);
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    const s = tot % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  };
  const prognosis = document.getElementById('prognosis-summary');
  if (prognosis) prognosis.replaceChildren(
    el('div', { class: 'rail-row' }, el('span', {}, `${progSport} sessions (${periodDays}d)`), el('strong', {}, String(progSessions.length))),
    el('div', { class: 'rail-row' }, el('span', {}, progSport === 'Running' ? '5 km est.' : '20 km est.'), el('strong', {}, progSport === 'Running' ? fmtRaceTime(5, 0.88) : fmtRaceTime(20, 0.95))),
    el('div', { class: 'rail-row' }, el('span', {}, progSport === 'Running' ? '10 km est.' : '40 km est.'), el('strong', {}, progSport === 'Running' ? fmtRaceTime(10, 0.93) : fmtRaceTime(40, 1.0))),
    el('div', { class: 'rail-row' }, el('span', {}, progSport === 'Running' ? 'Half marathon' : 'Weekly time'), el('strong', {}, progSport === 'Running' ? fmtRaceTime(21.1, 1.02) : `${Math.round(progSessions.reduce((s, w) => s + (w.duration_minutes || 0), 0) / Math.max(1, periodDays / 7))} min`))
  );

  const pacesBox = document.getElementById('training-paces-summary');
  if (pacesBox) {
    const calcModel = document.getElementById('pace-calculator')?.value || 'Custom';
    if (!avgPaceSec) {
      pacesBox.replaceChildren(el('small', { class: 'rail-note' }, 'Pace data is not available for these activities.'));
    } else {
      const mult = calcModel === 'Daniels' ? [1.14, 1.0, 0.91, 0.84] : calcModel === 'Pfitzinger' ? [1.16, 1.02, 0.93, 0.86] : [1.12, 0.98, 0.9, 0.82];
      pacesBox.replaceChildren(
        el('div', { class: 'rail-row' }, el('span', {}, `Easy (${calcModel})`), el('strong', {}, fmtSecPace(avgPaceSec * mult[0]))),
        el('div', { class: 'rail-row' }, el('span', {}, 'Marathon / Steady'), el('strong', {}, fmtSecPace(avgPaceSec * mult[1]))),
        el('div', { class: 'rail-row' }, el('span', {}, 'Threshold'), el('strong', {}, fmtSecPace(avgPaceSec * mult[2]))),
        el('div', { class: 'rail-row' }, el('span', {}, 'Interval'), el('strong', {}, fmtSecPace(avgPaceSec * mult[3])))
      );
    }
  }

  if (latest && latest.metrics) {
    const { sleep, recovery, day_strain, body_weight_kg } = latest.metrics;
    const dispRhr = healthPeriod === 'latest' ? recovery?.resting_hr : avgNum((d) => d.metrics.recovery.resting_hr);
    const dispHrv = healthPeriod === 'latest' ? recovery?.hrv_rmssd : avgNum((d) => d.metrics.recovery.hrv_rmssd);
    const dispSleep = healthPeriod === 'latest' ? sleep?.duration_minutes : avgNum((d) => d.metrics.sleep.duration_minutes);

    if (recovery) {
      document.getElementById('val-recovery').textContent = `${recovery.recovery_score}%`;
      document.getElementById('val-rhr').textContent = `${dispRhr} bpm`;
      document.getElementById('val-hrv').textContent = `${dispHrv} ms`;
      const barRec = document.getElementById('bar-recovery');
      if (barRec) Object.assign(barRec.style, { width: `${Math.min(100, recovery.recovery_score)}%`, height: '100%', background: '#22c55e' });
    }
    if (dispSleep != null) {
      const hrs = Math.floor(dispSleep / 60);
      const mins = dispSleep % 60;
      document.getElementById('val-sleep').textContent = `${hrs}h ${mins}m`;
      document.getElementById('val-sleep-score').textContent = `${sleep.sleep_score}%`;
      const barSlp = document.getElementById('bar-sleep');
      if (barSlp) Object.assign(barSlp.style, { width: `${Math.min(100, sleep.sleep_score)}%`, height: '100%', background: '#14b8a6' });
    }
    document.getElementById('val-strain').textContent = day_strain != null ? `${day_strain} / 21` : '--';
    const barStr = document.getElementById('bar-strain');
    if (barStr && day_strain != null) Object.assign(barStr.style, { width: `${Math.min(100, (day_strain / 21) * 100)}%`, height: '100%', background: '#f59e0b' });

    document.getElementById('val-weight').textContent = body_weight_kg != null ? `${body_weight_kg} kg` : '-- kg';
    document.getElementById('val-latest-date').textContent = formatDate(latest.date);
    document.getElementById('profile-sync-date').textContent = formatDate(latest.date);
    document.getElementById('profile-weight').textContent = body_weight_kg != null ? `${body_weight_kg} kg` : '-- kg';

    const ovTbody = document.getElementById('overview-summary-tbody');
    if (ovTbody) {
      ovTbody.replaceChildren(
        el('tr', {}, el('td', {}, 'Recovery Score'), el('td', {}, el('strong', {}, `${recovery?.recovery_score ?? '--'}%`))),
        el('tr', {}, el('td', {}, 'Resting HR / HRV'), el('td', {}, el('strong', {}, `${recovery?.resting_hr ?? '--'} bpm · ${recovery?.hrv_rmssd ?? '--'} ms`))),
        el('tr', {}, el('td', {}, 'Sleep Duration & Score'), el('td', {}, el('strong', {}, `${sleep ? `${Math.floor(sleep.duration_minutes / 60)}h ${sleep.duration_minutes % 60}m` : '--'} (${sleep?.sleep_score ?? '--'}/100)`))),
        el('tr', {}, el('td', {}, 'Day Strain'), el('td', {}, el('strong', {}, `${day_strain ?? '--'} / 21.0`))),
        el('tr', {}, el('td', {}, 'Steps'), el('td', {}, el('strong', {}, latest.metrics.step_count != null ? Number(latest.metrics.step_count).toLocaleString() : '--'))),
        el('tr', {}, el('td', {}, 'Body Weight'), el('td', {}, el('strong', {}, `${body_weight_kg ?? '--'} kg`)))
      );
      styleTableCells(ovTbody);
    }
  }

  const kpiGrid = document.getElementById('recovery-kpi-grid');
  if (kpiGrid) {
    kpiGrid.replaceChildren();
    const rec = latest?.metrics?.recovery;
    const slp = latest?.metrics?.sleep;
    const strain = latest?.metrics?.day_strain;
    const wt = latest?.metrics?.body_weight_kg;
    const kpis = [
      { title: 'HRV (RMSSD)', val: rec?.hrv_rmssd != null ? `${rec.hrv_rmssd} ms` : '--', sub: latest ? formatDate(latest.date) : 'No data' },
      { title: 'RESTING HR', val: rec?.resting_hr != null ? `${rec.resting_hr} bpm` : '--', sub: 'Overnight baseline' },
      { title: 'SLEEP DURATION', val: slp ? `${Math.floor(slp.duration_minutes / 60)}h ${slp.duration_minutes % 60}m` : '--', sub: slp ? `Score ${slp.sleep_score}%` : 'No data' },
      { title: 'DEEP / REM', val: slp ? `${slp.deep_sleep_minutes}m / ${slp.rem_sleep_minutes}m` : '--', sub: 'Sleep architecture' },
      { title: 'DAY STRAIN', val: strain != null ? `${strain}` : '--', sub: 'Scale 0.0 – 21.0' },
      { title: 'BODY WEIGHT', val: wt != null ? `${wt} kg` : '--', sub: 'Latest measurement' }
    ];
    for (const k of kpis) {
      kpiGrid.append(
        el('div', { style: { border: '1px solid #2b333c', borderRadius: '6px', padding: '8px 10px' } },
          el('div', { style: { fontSize: '10px', fontWeight: '700', color: '#94a3b8', letterSpacing: '0.05em' } }, k.title),
          el('div', { style: { fontSize: '18px', fontWeight: '700', color: '#f1f5f9', margin: '2px 0' } }, k.val),
          el('div', { style: { fontSize: '10px', color: '#64748b' } }, k.sub)
        )
      );
    }
  }

  // 6 small Recovery & Health trend sparkline charts (matching Runalyze Recovery status)
  const miniGrid = document.getElementById('health-trends-mini-grid');
  if (miniGrid) {
    miniGrid.replaceChildren();
    const recentValid = validSummaries.slice(-30);
    const seriesSpecs = [
      ['Recovery (%)', '#22c55e', (d) => d.metrics.recovery?.recovery_score],
      ['HRV (ms)', '#14b8a6', (d) => d.metrics.recovery?.hrv_rmssd],
      ['Resting HR (bpm)', '#f87171', (d) => d.metrics.recovery?.resting_hr],
      ['Sleep (min)', '#38bdf8', (d) => d.metrics.sleep?.duration_minutes],
      ['Day Strain', '#f59e0b', (d) => d.metrics.day_strain],
      ['Body Weight (kg)', '#a78bfa', (d) => d.metrics.body_weight_kg]
    ];
    for (const [title, color, getter] of seriesSpecs) {
      const pts = recentValid.map(getter).filter((v) => typeof v === 'number');
      const canvas = el('canvas', { width: 240, height: 68, style: { width: '100%', height: '68px', display: 'block' } });
      miniGrid.append(el('div', { style: { border: '1px solid #2b333c', borderRadius: '6px', padding: '8px 10px' } },
        el('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '4px' } },
          el('span', { style: { color: '#94a3b8', fontWeight: '600' } }, title),
          el('strong', { style: { color: '#f1f5f9' } }, pts.length ? String(pts[pts.length - 1]) : '--')
        ),
        canvas
      ));
      const c2d = canvas.getContext('2d');
      if (c2d && pts.length > 1) {
        const min = Math.min(...pts), max = Math.max(...pts), span = Math.max(1, max - min);
        c2d.strokeStyle = color;
        c2d.lineWidth = 2;
        c2d.beginPath();
        pts.forEach((v, idx) => {
          const x = (idx / (pts.length - 1)) * (canvas.width - 8) + 4;
          const y = canvas.height - 6 - ((v - min) / span) * (canvas.height - 12);
          if (idx === 0) c2d.moveTo(x, y); else c2d.lineTo(x, y);
        });
        c2d.stroke();
      }
    }
  }

  // Week Browser (Dashboard center top)
  const wbSelect = document.getElementById('week-browser-select');
  const wbBody = document.getElementById('week-browser-tbody');
  const wbFoot = document.getElementById('week-browser-tfoot');
  if (wbSelect && wbBody && wbFoot) {
    const weekMap = new Map();
    for (const w of state.workouts || []) {
      const ds = (w.scheduled_at || w.logged_at || '').slice(0, 10);
      if (!ds) continue;
      const d = new Date(`${ds}T00:00:00Z`);
      const mon = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
      if (!weekMap.has(mon)) weekMap.set(mon, []);
      weekMap.get(mon).push(w);
    }
    const weekKeys = [...weekMap.keys()].sort().reverse();
    if (!selectedWeekKey || !weekMap.has(selectedWeekKey)) selectedWeekKey = weekKeys[0] || '2025-12-29';
    wbSelect.replaceChildren(...weekKeys.slice(0, 26).map((wk) => el('option', { value: wk }, `Week of ${formatDate(wk)}`)));
    wbSelect.value = selectedWeekKey;
    const wkStart = new Date(`${selectedWeekKey}T00:00:00Z`);
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    wbBody.replaceChildren();
    let wDist = 0, wMin = 0, wCount = 0;
    for (let i = 0; i < 7; i++) {
      const dayIso = new Date(wkStart.getTime() + i * 86400000).toISOString().slice(0, 10);
      const dayWkts = (weekMap.get(selectedWeekKey) || []).filter((w) => (w.scheduled_at || w.logged_at || '').slice(0, 10) === dayIso);
      if (!dayWkts.length) {
        wbBody.append(el('tr', {}, el('td', {}, `${dayNames[i]} ${dayIso.slice(5)}`), el('td', { colSpan: 6, style: { color: '#64748b' } }, 'Rest day')));
      } else {
        for (const w of dayWkts) {
          const info = activityInfo(w.activity_type);
          wDist += w.distance_km || 0;
          wMin += w.duration_minutes || 0;
          wCount++;
          wbBody.append(el('tr', { style: { cursor: 'pointer' }, onclick: () => showActivityDetail(w) },
            el('td', {}, `${dayNames[i]} ${dayIso.slice(5)}`),
            el('td', {}, el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: '600' } }, makeIcon(info.icon, 14), w.title || info.label)),
            el('td', {}, w.distance_km != null ? `${w.distance_km} km` : '—'),
            el('td', {}, `${w.duration_minutes || 0} min`),
            el('td', {}, w.pace || '—'),
            el('td', {}, w.avg_hr ? `${w.avg_hr} bpm` : '—'),
            el('td', {}, w.perceived_exertion ? `${w.perceived_exertion}/10` : '—')
          ));
        }
      }
    }
    styleTableCells(wbBody);
    wbFoot.replaceChildren(el('tr', { style: { background: '#161b20', fontWeight: '600' } },
      el('td', { colSpan: 2, style: { padding: '8px 12px', color: '#94a3b8' } }, `Week totals · ${wCount} activities`),
      el('td', {}, `${wDist.toFixed(1)} km`),
      el('td', {}, `${wMin} min`),
      el('td', { colSpan: 3 }, '')
    ));
  }

  const chips = document.getElementById('health-metric-chips');
  if (chips) {
    chips.replaceChildren();
    for (const [id, label] of [['all', 'All Rows'], ['valid', 'Recorded Only'], ['no_data', 'Gaps Only']]) {
      chips.append(el('button', {
        type: 'button',
        class: selectedHealthMetric === id ? 'primary' : '',
        style: { padding: '5px 12px', fontSize: '12px' },
        onclick: () => {
          selectedHealthMetric = id;
          metricsPage = 0;
          renderApp(lastState);
        }
      }, label));
    }
  }

  // Overview Recent & Planned Activities table
  const ovActTbody = document.getElementById('overview-activities-tbody');
  const ovActTfoot = document.getElementById('overview-activities-tfoot');
  if (ovActTbody && ovActTfoot) {
    ovActTbody.replaceChildren();
    ovActTfoot.replaceChildren();
    const overviewSport = document.getElementById('overview-sport-filter')?.value || '';
    const overviewStatus = document.getElementById('overview-status-filter')?.value || '';
    const overviewFrom = document.getElementById('overview-from-filter')?.value || '';
    const overviewTo = document.getElementById('overview-to-filter')?.value || '';
    const sorted = (state.workouts || []).filter((w) => {
      const d = (w.scheduled_at || w.logged_at || '').slice(0, 10);
      return (!overviewSport || w.activity_type === overviewSport) && (!overviewStatus || w.status === overviewStatus) && (!overviewFrom || d >= overviewFrom) && (!overviewTo || d <= overviewTo);
    }).sort((a, b) =>
      (b.scheduled_at || b.logged_at || '').localeCompare(a.scheduled_at || a.logged_at || '')
    );
    const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
    overviewPage = Math.min(overviewPage, totalPages - 1);
    const slice = sorted.slice(overviewPage * PAGE_SIZE, (overviewPage + 1) * PAGE_SIZE);
    const totalMin = sorted.reduce((sum, w) => sum + (w.duration_minutes || 0), 0);
    const totalDistance = sorted.reduce((sum, w) => sum + (w.distance_km || 0), 0);
    for (const w of slice) {
      const info = activityInfo(w.activity_type);
      const cells = [
        formatDate((w.scheduled_at || w.logged_at || '').slice(0, 10)), info.label, badge(w.status, w.status),
        `${w.duration_minutes || 0} min`, w.distance_km != null ? `${w.distance_km} km` : '—', w.pace || '—',
        w.perceived_exertion ? `${w.perceived_exertion}/10` : '—', w.avg_hr ? `${w.avg_hr} bpm` : '—',
        w.max_hr ? `${w.max_hr} bpm` : '—', w.cadence ? `${w.cadence} rpm` : '—', w.power_w ? `${w.power_w} W` : '—',
        w.ascent_m != null || w.descent_m != null ? `↑${w.ascent_m || 0} / ↓${w.descent_m || 0} m` : '—'
      ];
      ovActTbody.append(
        el('tr', { style: { cursor: 'pointer' }, onclick: () => showActivityDetail(w) },
          ...cells.map((v, i) => el('td', {}, i === 1 ? el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: '600' } }, makeIcon(info.icon, 14), v) : v))
        )
      );
    }
    styleTableCells(ovActTbody);
    ovActTfoot.append(
      el('tr', { style: { background: '#161b20', fontWeight: '600' } },
        el('td', { colSpan: 3, style: { padding: '9px 12px', color: '#94a3b8' } }, `${sorted.length} activities · ${totalDistance.toFixed(1)} km`),
        el('td', {}, `${totalMin} min`), ...Array.from({ length: 8 }, () => el('td', {}, ''))
      )
    );
    renderPager('overview-activities-pager', overviewPage, sorted.length, (next) => {
      overviewPage = next;
      renderApp(lastState);
    });
  }

  const overviewSportSelect = document.getElementById('overview-sport-filter');
  for (const select of [overviewSportSelect]) if (select) {
    const selected = select.value;
    const sports = [...new Set((state.workouts || []).map((w) => w.activity_type))].sort();
    select.replaceChildren(el('option', { value: '' }, 'All sports'));
    for (const sport of sports) select.append(el('option', { value: sport }, activityInfo(sport).label));
    select.value = sports.includes(selected) ? selected : '';
  }

  const statHead = document.getElementById('dashboard-stats-head');
  const statBody = document.getElementById('dashboard-stats-body');
  if (statHead && statBody) {
    const rows = (state.workouts || []).filter((w) => w.status === 'completed');
    const totalDistance = rows.reduce((sum, w) => sum + (w.distance_km || 0), 0);
    const totalDuration = rows.reduce((sum, w) => sum + (w.duration_minutes || 0), 0);
    const avg = (key) => { const vals = rows.map((w) => w[key]).filter(Number.isFinite); return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length) : null; };
    let headers, statRows;
    if (dashboardStatsTab === 'monthly') {
      headers = ['Month', 'Activities', 'Distance', 'Duration', 'Avg. HR'];
      const months = new Map();
      for (const w of rows) {
        const m = (w.scheduled_at || w.logged_at || '').slice(0, 7);
        if (!m) continue;
        const g = months.get(m) || { n: 0, km: 0, min: 0, hrSum: 0, hrN: 0 };
        g.n++; g.km += w.distance_km || 0; g.min += w.duration_minutes || 0;
        if (w.avg_hr) { g.hrSum += w.avg_hr; g.hrN++; }
        months.set(m, g);
      }
      statRows = [...months.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([m, g]) => [m, g.n, `${g.km.toFixed(1)} km`, `${g.min} min`, g.hrN ? `${Math.round(g.hrSum / g.hrN)} bpm` : '—']);
    } else if (dashboardStatsTab === 'streaks') {
      headers = ['Streak metric', 'Value', 'Notes'];
      const activeDates = [...new Set(rows.map((w) => (w.scheduled_at || w.logged_at || '').slice(0, 10)).filter(Boolean))].sort();
      let maxStreak = 0, cur = 0, prevMs = null;
      for (const d of activeDates) {
        const ms = Date.parse(`${d}T00:00:00Z`);
        cur = (prevMs != null && ms - prevMs === 86400000) ? cur + 1 : 1;
        if (cur > maxStreak) maxStreak = cur;
        prevMs = ms;
      }
      statRows = [['Longest active streak', `${maxStreak} days`, 'Consecutive days with a completed activity'], ['Total active days', `${activeDates.length}`, 'Distinct dates in recorded window'], ['Total completed', `${rows.length}`, 'All completed sessions']];
    } else if (dashboardStatsTab === 'weeks') {
      headers = ['Period', 'Activities', 'Distance', 'Duration'];
      statRows = [['Last 10 weeks', rows.filter((w) => (w.scheduled_at || w.logged_at || '') >= '2025-10-20').length, `${rows.filter((w) => (w.scheduled_at || w.logged_at || '') >= '2025-10-20').reduce((s, w) => s + (w.distance_km || 0), 0).toFixed(1)} km`, `${rows.filter((w) => (w.scheduled_at || w.logged_at || '') >= '2025-10-20').reduce((s, w) => s + (w.duration_minutes || 0), 0)} min`]];
    } else if (dashboardStatsTab === 'summary') {
      headers = ['Readiness metric', 'Latest value', 'Date'];
      statRows = latest && latest.metrics ? [
        ['Recovery Score', `${latest.metrics.recovery?.recovery_score ?? '--'}%`, formatDate(latest.date)],
        ['HRV (RMSSD)', `${latest.metrics.recovery?.hrv_rmssd ?? '--'} ms`, formatDate(latest.date)],
        ['Sleep Duration', latest.metrics.sleep ? `${Math.floor(latest.metrics.sleep.duration_minutes / 60)}h ${latest.metrics.sleep.duration_minutes % 60}m` : '--', formatDate(latest.date)],
        ['Day Strain', `${latest.metrics.day_strain ?? '--'} / 21`, formatDate(latest.date)]
      ] : [['No summary', '—', '—']];
    } else if (dashboardStatsTab === 'analysis') {
      headers = ['Measure', 'Value', 'Interpretation'];
      statRows = [['Average session duration', `${Math.round(avg('duration_minutes') || 0)} min`, 'Completed sessions only'], ['Average perceived exertion', avg('perceived_exertion')?.toFixed(1) ?? '—', 'Scale 1–10'], ['Training load', rows.reduce((n, w) => n + (w.duration_minutes || 0) * (w.perceived_exertion || 0), 0), 'Duration × perceived exertion'], ['Activities with distance', `${rows.filter((w) => w.distance_km != null).length} / ${rows.length}`, 'Records with a distance value']];
    } else if (dashboardStatsTab === 'distribution') {
      headers = ['Sport', 'Sessions', 'Distance', 'Duration'];
      const groups = new Map(); for (const w of rows) { const g = groups.get(w.activity_type) || { n: 0, km: 0, min: 0 }; g.n++; g.km += w.distance_km || 0; g.min += w.duration_minutes || 0; groups.set(w.activity_type, g); }
      statRows = [...groups].map(([sport, g]) => [activityInfo(sport).label, g.n, `${g.km.toFixed(1)} km`, `${g.min} min`]);
    } else {
      headers = ['Period', 'Completed sessions', 'Distance', 'Duration', 'Avg. HR', 'Avg. power'];
      statRows = [['All recorded', rows.length, `${totalDistance.toFixed(1)} km`, `${totalDuration} min`, avg('avg_hr') ? `${Math.round(avg('avg_hr'))} bpm` : '—', avg('power_w') ? `${Math.round(avg('power_w'))} W` : '—']];
    }
    statHead.replaceChildren(el('tr', {}, ...headers.map((h) => el('th', {}, h))));
    statBody.replaceChildren(...(statRows.length ? statRows : [['No completed activities', '—', '—']]).map((row) => el('tr', {}, ...row.map((v) => el('td', {}, String(v))))));
    styleTableCells(statBody);
  }

  const weeklyBody = document.getElementById('weekly-activities-tbody');
  if (weeklyBody) {
    weeklyBody.replaceChildren();
    const completed = (state.workouts || []).filter((w) => w.status === 'completed');
    const weeks = [];
    const lastActivityDate = completed.map((w) => (w.scheduled_at || w.logged_at || '').slice(0, 10)).sort().at(-1);
    const lastHealthDate = (state.daily_summaries || []).map((d) => d.date).sort().at(-1);
    const anchor = new Date(`${lastActivityDate || lastHealthDate || '2025-12-31'}T00:00:00Z`); anchor.setUTCHours(0, 0, 0, 0); anchor.setUTCDate(anchor.getUTCDate() - ((anchor.getUTCDay() + 6) % 7));
    for (let back = 9; back >= 0; back--) {
      const start = new Date(anchor); start.setUTCDate(start.getUTCDate() - back * 7);
      const end = new Date(start); end.setUTCDate(end.getUTCDate() + 7);
      const a = start.toISOString().slice(0, 10), b = end.toISOString().slice(0, 10);
      const items = completed.filter((w) => { const d = (w.scheduled_at || w.logged_at || '').slice(0, 10); return d >= a && d < b; });
      const active = new Set(items.map((w) => (w.scheduled_at || w.logged_at || '').slice(0, 10)));
      const numberAvg = (key) => { const values = items.map((w) => w[key]).filter(Number.isFinite); return values.length ? values.reduce((x, y) => x + y, 0) / values.length : null; };
      weeks.push([`${formatDate(a)} – ${formatDate(new Date(end.getTime() - 86400000).toISOString().slice(0, 10))}`, items.length, active.size, `${items.reduce((n, w) => n + (w.distance_km || 0), 0).toFixed(1)} km`, `${items.reduce((n, w) => n + (w.duration_minutes || 0), 0)} min`, numberAvg('perceived_exertion')?.toFixed(1) ?? '—', numberAvg('avg_hr') ? `${Math.round(numberAvg('avg_hr'))} bpm` : '—']);
    }
    for (const row of weeks) weeklyBody.append(el('tr', {}, ...row.map((v) => el('td', {}, String(v)))));
    styleTableCells(weeklyBody);
  }

  // Biometrics Paged Table
  const allDaysDesc = (state.daily_summaries || []).slice().reverse().filter((row) =>
    selectedHealthMetric === 'all' ? true : row.status === selectedHealthMetric
  );
  const bioTotalPages = Math.max(1, Math.ceil(allDaysDesc.length / PAGE_SIZE));
  if (metricsPage >= bioTotalPages) metricsPage = bioTotalPages - 1;
  const bioSlice = allDaysDesc.slice(metricsPage * PAGE_SIZE, (metricsPage + 1) * PAGE_SIZE);

  const tbody = document.getElementById('biometrics-tbody');
  tbody.replaceChildren();
  for (const row of bioSlice) {
    if (row.status === 'no_data') {
      const reasonLabel = row.reason === 'device_not_worn' ? 'Device Not Worn' : (row.reason || 'No Data');
      tbody.append(
        el('tr', { style: { background: '#2d2312' } },
          el('td', {}, el('strong', {}, formatDate(row.date))),
          el('td', {}, badge(`No Data · ${reasonLabel}`, 'no_data')),
          el('td', {}, '--'),
          el('td', {}, '--'),
          el('td', {}, '--'),
          el('td', {}, '--'),
          el('td', {}, '--'),
          el('td', {}, '--'),
          el('td', {}, '--'),
          el('td', {}, '--')
        )
      );
    } else {
      const m = row.metrics || {};
      const rec = m.recovery || {};
      const slp = m.sleep || {};
      tbody.append(
        el('tr', {},
          el('td', {}, el('strong', {}, formatDate(row.date))),
          el('td', {}, badge('Recorded', 'valid')),
          el('td', {}, rec.recovery_score != null ? `${rec.recovery_score}%` : '--'),
          el('td', {}, slp.duration_minutes != null ? `${Math.floor(slp.duration_minutes / 60)}h ${slp.duration_minutes % 60}m` : '--'),
          el('td', {}, slp.deep_sleep_minutes != null ? `${slp.deep_sleep_minutes}m / ${slp.rem_sleep_minutes}m` : '--'),
          el('td', {}, rec.resting_hr != null ? `${rec.resting_hr} bpm` : '--'),
          el('td', {}, rec.hrv_rmssd != null ? `${rec.hrv_rmssd} ms` : '--'),
          el('td', {}, m.day_strain != null ? `${m.day_strain}` : '--'),
          el('td', {}, m.step_count != null ? Number(m.step_count).toLocaleString() : '--'),
          el('td', {}, m.body_weight_kg != null ? `${m.body_weight_kg} kg` : '--')
        )
      );
    }
  }
  styleTableCells(tbody);
  renderPager('biometrics-pager', metricsPage, allDaysDesc.length, (next) => {
    metricsPage = next;
    renderApp(lastState);
  });

  // Populate Sport Filter
  const sportSelect = document.getElementById('workout-sport-filter');
  if (sportSelect) {
    const currentSport = sportSelect.value;
    const types = Array.from(new Set((state.workouts || []).map((w) => w.activity_type))).sort();
    sportSelect.replaceChildren(el('option', { value: '' }, 'All Sports'));
    for (const t of types) {
      sportSelect.append(el('option', { value: t }, activityInfo(t).label));
    }
    sportSelect.value = types.includes(currentSport) ? currentSport : '';
  }

  // Workouts Table
  const wkStatusFilter = document.getElementById('workout-status-filter')?.value || '';
  const wkSportFilter = document.getElementById('workout-sport-filter')?.value || '';
  const wkFrom = document.getElementById('workout-from-filter')?.value || '';
  const wkTo = document.getElementById('workout-to-filter')?.value || '';
  const activityQuery = (document.getElementById('activity-search-query')?.value || '').trim().toLowerCase();
  const minKm = Number(document.getElementById('activity-search-min-distance')?.value || 0);
  const maxKm = Number(document.getElementById('activity-search-max-distance')?.value || 0);
  const typeQuery = (document.getElementById('activity-search-type')?.value || '').trim().toLowerCase();
  const weather = document.getElementById('activity-search-weather')?.value || '';
  const tagQuery = (document.getElementById('activity-search-tag')?.value || '').trim().toLowerCase();
  const publicFilter = document.getElementById('activity-search-public')?.value || '';
  const minHr = Number(document.getElementById('activity-search-min-hr')?.value || 0);

  const wkTbody = document.getElementById('workouts-tbody');
  const wkTfoot = document.getElementById('workouts-tfoot');
  wkTbody.replaceChildren();
  wkTfoot.replaceChildren();

  const allWorkoutsDesc = (state.workouts || []).slice().sort((a, b) =>
    (b.scheduled_at || b.logged_at || '').localeCompare(a.scheduled_at || a.logged_at || '')
  );
  const filteredWorkouts = allWorkoutsDesc.filter((w) => {
    if (wkStatusFilter && w.status !== wkStatusFilter) return false;
    if (wkSportFilter && w.activity_type !== wkSportFilter) return false;
    const d = (w.scheduled_at || w.logged_at || '').slice(0, 10);
    if (wkFrom && d < wkFrom) return false;
    if (wkTo && d > wkTo) return false;
    const text = [w.title, w.notes, w.route, w.tags, w.partner, w.workout_type, w.activity_type, w.status].join(' ').toLowerCase();
    if (activityQuery && !text.includes(activityQuery)) return false;
    if ((minKm || maxKm) && w.distance_km == null) return false;
    if (minKm && w.distance_km < minKm) return false;
    if (maxKm && w.distance_km > maxKm) return false;
    if (typeQuery && !(w.workout_type || '').toLowerCase().includes(typeQuery)) return false;
    if (weather && w.weather !== weather) return false;
    if (tagQuery && !(w.tags || '').toLowerCase().includes(tagQuery)) return false;
    if (publicFilter && String(Boolean(w.is_public)) !== publicFilter) return false;
    if (minHr && (w.avg_hr == null || w.avg_hr < minHr)) return false;
    return true;
  });

  const wkTotalPages = Math.max(1, Math.ceil(filteredWorkouts.length / workoutsPageSize));
  if (workoutsPage >= wkTotalPages) workoutsPage = wkTotalPages - 1;
  const visibleWorkouts = filteredWorkouts.slice(workoutsPage * workoutsPageSize, (workoutsPage + 1) * workoutsPageSize);
  const gotoInput = document.getElementById('workouts-goto-page');
  if (gotoInput) { gotoInput.max = String(wkTotalPages); gotoInput.value = String(workoutsPage + 1); }

  for (const w of visibleWorkouts) {
    const info = activityInfo(w.activity_type);
    const titleOnly = w.title || info.label;
    wkTbody.append(
      el('tr', { 'data-workout-id': w.workout_id, style: { cursor: 'pointer' }, onclick: (event) => { if (!event.target.closest('input, button')) showActivityDetail(w); } },
        el('td', {}, formatDate((w.scheduled_at || w.logged_at || '').slice(0, 10))),
        el('td', {}, el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: '600' } }, makeIcon(info.icon, 14), titleOnly)),
        el('td', {}, badge(formatStatusLabel(w.status), w.status)),
        el('td', {}, `${w.duration_minutes} min`),
        el('td', {}, w.distance_km != null ? `${w.distance_km} km` : '—'),
        el('td', {}, w.pace || '—'),
        el('td', {}, w.perceived_exertion ? `${w.perceived_exertion}/10` : '--'),
        el('td', {}, w.avg_hr ? `${w.avg_hr} bpm` : '--')
      )
    );
  }
  styleTableCells(wkTbody);

  const filteredTotalMin = filteredWorkouts.reduce((acc, w) => acc + (w.duration_minutes || 0), 0);
  wkTfoot.append(
    el('tr', { style: { background: '#161b20', fontWeight: '600' } },
      el('td', { style: { padding: '9px 12px', color: '#94a3b8' } }, 'Summary'),
      el('td', { style: { padding: '9px 12px' } }, `${filteredWorkouts.length} activities`),
      el('td', { style: { padding: '9px 12px' } }, ''),
      el('td', { style: { padding: '9px 12px' } }, `${Math.round(filteredTotalMin / 60)}h ${filteredTotalMin % 60}m`),
      el('td', { style: { padding: '9px 12px' } }, ''),
      el('td', { style: { padding: '9px 12px' } }, ''),
      el('td', { style: { padding: '9px 12px' } }, ''),
      el('td', { style: { padding: '9px 12px' } }, '')
    )
  );
  renderPager('workouts-pager', workoutsPage, filteredWorkouts.length, (next) => {
    workoutsPage = next;
    renderApp(lastState);
  }, workoutsPageSize);

  // Goals Presets + List
  const presetsBar = document.getElementById('goal-presets-bar');
  if (presetsBar) {
    presetsBar.replaceChildren(el('span', { style: { fontSize: '12px', color: '#94a3b8' } }, 'Typical goals:'));
    const presets = [
      { label: 'Sleep >= 8h', title: 'Sleep >= 8h', metric: 'sleep_duration_minutes', target: 480 },
      { label: 'Weekly mileage >= 45km', title: 'Weekly mileage >= 45km', metric: 'running_distance_km', target: 45 },
      { label: 'Daily steps >= 8,000', title: 'Daily steps >= 8,000', metric: 'step_count', target: 8000 }
    ];
    for (const p of presets) {
      presetsBar.append(el('button', {
        type: 'button',
        style: { padding: '4px 10px', fontSize: '11px' },
        onclick: () => {
          document.getElementById('goal-title').value = p.title;
          document.getElementById('goal-metric').value = p.metric;
          document.getElementById('goal-target').value = String(p.target);
          document.getElementById('goal-aggregation').value = ['running_distance_km', 'rehab_sessions'].includes(p.metric) ? 'Total' : 'Average';
          document.getElementById('goal-filters').hidden = !['running_distance_km', 'rehab_sessions'].includes(p.metric);
          document.getElementById('add-goal-dialog').showModal();
          applyLayoutStyles();
        }
      }, p.label));
    }
  }

  const overviewGoals = document.getElementById('overview-goals-list');
  if (overviewGoals) {
    overviewGoals.replaceChildren();
    for (const g of state.goals || []) {
      overviewGoals.append(
        el('li', { style: { padding: '9px 12px', border: '1px solid #2b333c', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }, onclick: () => showGoalDetail(g) },
          el('strong', {}, g.title),
          badge(g.status, g.status)
        )
      );
    }
  }

  const goalsList = document.getElementById('goals-list');
  goalsList.replaceChildren();
  const normalizedGoalSearch = goalSearch.trim().toLowerCase();
  const visibleGoals = (state.goals || []).filter((g) => {
    const haystack = `${g.title} ${formatMetric(g.metric_type)} ${g.description || ''}`.toLowerCase();
    return (!normalizedGoalSearch || haystack.includes(normalizedGoalSearch))
      && (!goalStatus || g.status === goalStatus)
      && (!goalMetric || g.metric_type === goalMetric);
  });
  for (const g of visibleGoals) {
    const goalActions = [];
    if (g.status === 'active' && availableTools.has('health-hub.update_goal')) {
      goalActions.push(
        { label: 'Mark achieved', action: () => runAction(() => callTool('health-hub.update_goal', { goal_id: g.goal_id, status: 'achieved' })) },
        { label: 'Abandon goal', action: () => runAction(() => callTool('health-hub.update_goal', { goal_id: g.goal_id, status: 'abandoned' })) }
      );
    }
    const current = g.progress?.current ?? 0;
    const percent = g.progress?.percent ?? 0;
    const period = g.period_type === 'Last X days'
      ? `Last ${g.period_days || 30} days`
      : `${g.period || 'Weekly'} · ${g.period_type || 'Fixed date range'}`;
    const progressTrack = el('div', { style: { height: '6px', marginTop: '7px', background: '#11161a', borderRadius: '999px', overflow: 'hidden' } },
      el('div', { style: { width: `${Math.min(100, Math.max(0, percent))}%`, height: '100%', background: percent >= 100 ? '#22c55e' : '#14b8a6', borderRadius: '999px' } })
    );
    goalsList.append(el('article', {
      class: 'goal-row',
      style: { padding: '14px 8px', borderBottom: '1px solid #2b333c', cursor: 'pointer' },
      onclick: (event) => { if (!event.target.closest('button')) showGoalDetail(g); }
    },
      el('div', { class: 'goal-row-main', style: { display: 'grid', gridTemplateColumns: 'minmax(220px, 1.1fr) minmax(200px, 1fr) minmax(260px, 1.2fr)', alignItems: 'center', gap: '14px' } },
        el('div', {},
          el('strong', { style: { display: 'block', color: '#e2e8f0' } }, g.title),
          el('small', { style: { marginTop: '4px', color: '#94a3b8' } }, formatMetric(g.metric_type))
        ),
        el('div', {},
          el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '12px' } },
            el('strong', {}, `${current} / ${g.target_value}`),
            el('span', { style: { color: '#94a3b8' } }, `${percent}%`)
          ),
          progressTrack,
          el('small', { style: { marginTop: '4px', color: '#94a3b8' } }, `${g.progress?.sample_count ?? 0} records`)
        ),
        el('div', { class: 'goal-row-actions' }, badge(g.status, g.status), goalActions.length ? createActionMenu(goalActions, g.title) : null)
      )
      ,el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '10px', color: '#94a3b8', fontSize: '12px' } },
        el('span', {}, period),
        el('span', {}, `Due ${g.due_date ? formatDate(g.due_date) : 'Open'}`)
      )
    ));
  }
  if (!visibleGoals.length) goalsList.append(el('p', { class: 'empty-state', style: { padding: '14px 8px', color: '#94a3b8' } }, 'No goals match these filters.'));
  const goalsSummary = document.getElementById('goals-summary');
  if (goalsSummary) goalsSummary.textContent = `Showing ${visibleGoals.length} of ${(state.goals || []).length} goals`;

  // Routines
  const overviewRoutines = document.getElementById('overview-routines-list');
  if (overviewRoutines) {
    overviewRoutines.replaceChildren();
    for (const rtn of state.routine_templates || []) {
      overviewRoutines.append(
        el('li', { style: { padding: '9px 12px', border: '1px solid #2b333c', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
          el('strong', {}, rtn.title),
          badge(rtn.status, rtn.status)
        )
      );
    }
  }

  const routinesContainer = document.getElementById('routines-container');
  routinesContainer.replaceChildren();
  const normalizedRoutineSearch = routineSearch.trim().toLowerCase();
  const visibleRoutines = (state.routine_templates || []).filter((r) => {
    const haystack = `${r.title} ${(r.blocks || []).map((b) => b.name).join(' ')}`.toLowerCase();
    return (!normalizedRoutineSearch || haystack.includes(normalizedRoutineSearch))
      && (!routineStatus || r.status === routineStatus);
  });
  const routineCount = document.getElementById('routines-count');
  if (routineCount) routineCount.textContent = `${visibleRoutines.length} of ${(state.routine_templates || []).length}`;
  for (const rtn of visibleRoutines) {
    const blocksList = el('ol', { class: 'blocks-list', style: { paddingLeft: '18px', margin: '10px 0 14px', color: '#cbd5e1', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '4px' } });
    for (const b of rtn.blocks || []) {
      if (rtn.status === 'archived' || !availableTools.has('health-hub.update_routine_template')) {
        blocksList.append(el('li', {}, `${b.name} (${b.duration_minutes}m @ +${b.start_offset_minutes}m)`));
        continue;
      }
      const blockIndex = rtn.blocks.findIndex((x) => x.block_id === b.block_id);
      const blockName = el('input', { type: 'text', value: b.name, 'aria-label': 'Routine block name', style: { minWidth: '100px', flex: '1' } });
      const blockDuration = el('input', { type: 'number', min: '1', value: b.duration_minutes, 'aria-label': 'Routine block duration in minutes', style: { width: '72px' } });
      const blockForm = el('form', { style: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }, onsubmit: (e) => {
        e.preventDefault(); const updated = rtn.blocks.map((item, i) => i === blockIndex ? { ...item, name: blockName.value.trim(), duration_minutes: Number(blockDuration.value) } : item);
        runAction(() => callTool('health-hub.update_routine_template', { routine_id: rtn.routine_id, blocks: updated }));
      } }, el('span', { style: { color: '#94a3b8' } }, `+${b.start_offset_minutes}m`), blockName, blockDuration,
      el('button', { type: 'submit', style: { padding: '5px 8px', fontSize: '11px' } }, 'Save'),
      el('button', { type: 'button', style: { padding: '5px 8px', fontSize: '11px' }, onclick: () => {
        const updated = rtn.blocks.filter((item) => item.block_id !== b.block_id);
        runAction(() => callTool('health-hub.update_routine_template', { routine_id: rtn.routine_id, blocks: updated }));
      } }, 'Remove'));
      blocksList.append(el('li', {}, blockForm));
    }
    const totalMinutes = (rtn.blocks || []).reduce((total, block) => total + (Number(block.duration_minutes) || 0), 0);
    const card = el('article', {
      class: 'routine-card',
      style: { padding: '16px 8px', borderBottom: '1px solid #2b333c', width: '100%' }
    },
      el('div', { class: 'routine-row-head', style: { display: 'grid', gridTemplateColumns: 'minmax(190px, 1.1fr) minmax(180px, 1fr) 100px 220px', alignItems: 'center', gap: '12px' } },
        el('div', {},
          el('h4', { style: { margin: '0', fontSize: '15px', color: '#f1f5f9' } }, rtn.title),
          el('small', { style: { marginTop: '4px', color: '#94a3b8' } }, `${(rtn.blocks || []).length} blocks · ${totalMinutes} min`)
        ),
        el('span', { style: { color: '#cbd5e1', fontSize: '12px' } }, (rtn.blocks || []).map((block) => block.name).join(' · ') || 'No blocks'),
        el('span', { style: { display: 'flex', alignItems: 'center' } }, badge(rtn.status, rtn.status)),
        el('div', { class: 'routine-actions', style: { display: 'flex', gap: '8px', justifyContent: 'flex-end' } })
      ),
      el('details', { class: 'routine-details', style: { marginTop: '10px' } },
        el('summary', { style: { color: '#94a3b8', cursor: 'pointer', fontSize: '12px', padding: '4px 0' } }, 'Edit routine blocks'),
        blocksList
      )
    );

    if (availableTools.has('health-hub.update_routine_template')) {
      const routineActions = [];
      if (rtn.status === 'draft') {
        routineActions.push({ label: 'Activate routine', action: () => runAction(() => callTool('health-hub.update_routine_template', { routine_id: rtn.routine_id, status: 'active' })) });
      } else if (rtn.status === 'active') {
        routineActions.push({ label: 'Archive routine', action: () => runAction(() => callTool('health-hub.update_routine_template', { routine_id: rtn.routine_id, status: 'archived' })) });
      }
      if (routineActions.length) card.querySelector('.routine-actions').append(createActionMenu(routineActions, rtn.title));

      if (rtn.status !== 'archived') {
        const titleInput = el('input', { type: 'text', value: rtn.title, 'aria-label': 'Rename routine', style: { flex: '1 1 140px', padding: '6px 8px', fontSize: '12px' } });
        const renameForm = el('form', {
          style: { display: 'flex', gap: '6px', marginBottom: '8px' },
          onsubmit: (e) => {
            e.preventDefault();
            runAction(() => callTool('health-hub.update_routine_template', { routine_id: rtn.routine_id, title: titleInput.value.trim() }));
          }
        }, titleInput, el('button', { type: 'submit', style: { padding: '6px 10px', fontSize: '12px', whiteSpace: 'nowrap' } }, 'Rename'));

        const blkNameInput = el('input', { type: 'text', placeholder: 'New block name', required: true, style: { flex: '1 1 120px', padding: '6px 8px', fontSize: '12px' } });
        const blkDurInput = el('input', { type: 'number', min: '1', value: '15', required: true, style: { width: '64px', padding: '6px 8px', fontSize: '12px' } });
        const addBlockForm = el('form', {
          style: { display: 'flex', gap: '6px' },
          onsubmit: (e) => {
            e.preventDefault();
            const existing = rtn.blocks || [];
            const nextOffset = existing.reduce((max, b) => Math.max(max, b.start_offset_minutes + b.duration_minutes), 0);
            const updatedBlocks = [
              ...existing,
              {
                block_id: `blk_${existing.length + 1}`,
                name: blkNameInput.value.trim(),
                start_offset_minutes: nextOffset,
                duration_minutes: Number(blkDurInput.value)
              }
            ];
            runAction(() => callTool('health-hub.update_routine_template', { routine_id: rtn.routine_id, blocks: updatedBlocks }));
          }
        }, blkNameInput, blkDurInput, el('button', { type: 'submit', style: { padding: '6px 10px', fontSize: '12px', whiteSpace: 'nowrap' } }, 'Add Block'));

        const editForms = el('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) minmax(220px, 1fr)', gap: '10px', marginTop: '8px' } }, renameForm, addBlockForm);
        card.querySelector('.routine-details').append(editForms);
      }
    }
    routinesContainer.append(card);
  }
  if (!visibleRoutines.length) routinesContainer.append(el('p', { class: 'empty-state', style: { padding: '14px 8px', color: '#94a3b8' } }, 'No routines match these filters.'));

  // Notifications dropdown
  const notifList = document.getElementById('notification-list');
  notifList.replaceChildren();
  if ((state.notifications || []).length > 0) {
    for (const n of state.notifications) {
      notifList.append(
        el('li', { style: { padding: '8px 10px', background: '#2c1618', border: '1px solid #7f1d1d', borderRadius: '6px', fontSize: '12px' } },
          badge(n.type.replace(/_/g, ' '), 'missed'),
          ` ${n.message} `,
          el('small', { style: { marginTop: '4px', color: '#94a3b8' } }, formatDateTime(n.created_at))
        )
      );
    }
  } else {
    notifList.append(el('li', { class: 'empty-state', style: { color: '#94a3b8' } }, 'No active notifications'));
  }

  const detailRoute = /^#\/(activity|goal)\/(.+)$/.exec(location.hash);
  if (detailRoute) {
    let detailId = detailRoute[2];
    try { detailId = decodeURIComponent(detailId); } catch (_) { /* Keep the raw route id if malformed. */ }
    if (detailRoute[1] === 'activity') {
      const activity = (state.workouts || []).find((w) => w.workout_id === detailId);
      if (activity) showActivityDetail(activity);
    } else {
      const goal = (state.goals || []).find((g) => g.goal_id === detailId);
      if (goal) showGoalDetail(goal);
    }
  }
  // Rendered table, goal, and routine actions are created after the initial style pass.
  // Reapply the shared GUI styles so dynamically-created buttons match the dark theme.
  applyLayoutStyles();
}

function activateTabFromHash() {
  const hash = location.hash;
  const detailRoute = /^#\/(activity|goal)\//.exec(hash);
  const routeMap = {
    '#/overview': 'tab-overview',
    '#/health': 'tab-health',
    '#/recovery': 'tab-health',
    '#/trends': 'tab-health',
    '#/workouts': 'tab-workouts',
    '#/activity-search': 'tab-workouts',
    '#/goals': 'tab-goals',
    '#/routines': 'tab-routines'
  };
  const tabId = detailRoute ? (detailRoute[1] === 'activity' ? 'tab-workouts' : 'tab-goals') : (routeMap[hash] || 'tab-overview');
  const navBtns = document.querySelectorAll('#left-sidebar .nav-btn');
  const panels = document.querySelectorAll('.view-panel');

  navBtns.forEach((b) => {
    if (b.getAttribute('data-tab') === tabId) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  panels.forEach((p) => {
    const show = detailRoute ? p.id === 'detail-view' : p.id === tabId;
    p.hidden = !show;
    p.style.display = show ? 'flex' : 'none';
  });
  if (detailRoute && lastState) {
    const detailId = decodeURIComponent(detailRoute[2] || hash.split('/').slice(2).join('/'));
    if (document.getElementById('detail-title').dataset.renderedId !== hash) {
      if (detailRoute[1] === 'activity') {
        const activity = (lastState.workouts || []).find((w) => w.workout_id === detailId);
        if (activity) showActivityDetail(activity);
      } else {
        const goal = (lastState.goals || []).find((g) => g.goal_id === detailId);
        if (goal) showGoalDetail(goal);
      }
    }
  }
  const main = document.getElementById('hub-main');
  if (main) main.scrollTop = 0;
  applyLayoutStyles();
  hideToast();
  if (lastState) setStatus('Synced');
}

async function refresh(statusText = 'Synced') {
  setStatus('Loading…');
  try {
    const state = await loadStateFromHost();
    renderApp(state);
    setStatus(statusText);
    if (statusText === 'All changes saved') showToast('All changes saved', false);
  } catch (err) {
    setStatus(err.message, true);
  }
}

async function runAction(fn) {
  try {
    setStatus('Saving…');
    await fn();
    await refresh('All changes saved');
    return true;
  } catch (err) {
    setStatus(err.message, true);
    return false;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  hydrateStaticIcons();
  applyLayoutStyles();
  window.addEventListener('resize', applyLayoutStyles);
  window.addEventListener('hashchange', activateTabFromHash);

  const toggleBtn = document.getElementById('sidebar-toggle-btn');
  toggleBtn.addEventListener('click', () => {
    sidebarCollapsed = !sidebarCollapsed;
    toggleBtn.setAttribute('aria-expanded', String(!sidebarCollapsed));
    applyLayoutStyles();
  });

  const notifBtn = document.getElementById('notif-bell-btn');
  const notifMenu = document.getElementById('notif-dropdown');
  const profBtn = document.getElementById('profile-btn');
  const profMenu = document.getElementById('profile-dropdown');

  notifBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = notifMenu.hidden;
    notifMenu.hidden = !open;
    profMenu.hidden = true;
    notifBtn.setAttribute('aria-expanded', String(open));
  });
  profBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = profMenu.hidden;
    profMenu.hidden = !open;
    notifMenu.hidden = true;
    profBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', () => {
    notifMenu.hidden = true;
    profMenu.hidden = true;
  });

  const wktDialog = document.getElementById('add-workout-dialog');
  const goalDialog = document.getElementById('add-goal-dialog');
  const routineDialog = document.getElementById('add-routine-dialog');
  const routineForm = document.getElementById('create-routine-form');
  const planForm = document.getElementById('plan-workout-form');
  const logForm = document.getElementById('log-workout-form');
  const modePlanBtn = document.getElementById('mode-plan-btn');
  const modeLogBtn = document.getElementById('mode-log-btn');

  const openWorkoutModal = () => {
    editingWorkoutId = null;
    planForm.reset(); logForm.reset();
    planForm.hidden = false; logForm.hidden = true;
    modePlanBtn.classList.add('primary'); modeLogBtn.classList.remove('primary');
    document.getElementById('add-workout-title').textContent = 'Add activity';
    document.getElementById('mode-plan-btn').hidden = false;
    document.getElementById('mode-log-btn').hidden = false;
    document.getElementById('log-rpe').required = true;
    wktDialog.showModal();
    applyLayoutStyles();
  };
  document.getElementById('overview-add-workout-btn').addEventListener('click', openWorkoutModal);
  document.getElementById('activities-add-btn').addEventListener('click', openWorkoutModal);
  const closeWorkoutDialog = () => { editingWorkoutId = null; document.getElementById('mode-plan-btn').hidden = false; document.getElementById('mode-log-btn').hidden = false; document.getElementById('add-workout-title').textContent = 'Add activity'; document.getElementById('log-rpe').required = true; wktDialog.close(); };
  document.getElementById('close-workout-dialog').addEventListener('click', closeWorkoutDialog);
  document.getElementById('cancel-plan-btn').addEventListener('click', closeWorkoutDialog);
  document.getElementById('cancel-log-btn').addEventListener('click', closeWorkoutDialog);

  modePlanBtn.addEventListener('click', () => {
    planForm.hidden = false;
    logForm.hidden = true;
    modePlanBtn.classList.add('primary');
    modeLogBtn.classList.remove('primary');
    applyLayoutStyles();
  });
  modeLogBtn.addEventListener('click', () => {
    planForm.hidden = true;
    logForm.hidden = false;
    modeLogBtn.classList.add('primary');
    modePlanBtn.classList.remove('primary');
    applyLayoutStyles();
  });

  const openAddGoalModal = () => {
    editingGoalId = null;
    document.getElementById('create-goal-form').reset();
    document.getElementById('goal-days-label').hidden = true;
    document.getElementById('goal-aggregation').value = ['running_distance_km', 'rehab_sessions'].includes(document.getElementById('goal-metric').value) ? 'Total' : 'Average';
    document.getElementById('goal-filters').hidden = !['running_distance_km', 'rehab_sessions'].includes(document.getElementById('goal-metric').value);
    document.getElementById('add-goal-title').textContent = 'Add goal';
    document.querySelector('#create-goal-form button[type="submit"]').textContent = 'Create Goal';
    goalDialog.showModal();
    applyLayoutStyles();
  };
  document.getElementById('open-add-goal-btn').addEventListener('click', openAddGoalModal);
  const openAddRoutineModal = () => {
    routineForm.reset();
    routineDialog.showModal();
    applyLayoutStyles();
  };
  document.getElementById('open-add-routine-btn').addEventListener('click', openAddRoutineModal);
  document.getElementById('close-routine-dialog').addEventListener('click', () => routineDialog.close());
  document.getElementById('cancel-routine-btn').addEventListener('click', () => routineDialog.close());
  document.getElementById('goal-time-period').addEventListener('change', (event) => {
    document.getElementById('goal-days-label').hidden = event.target.value !== 'Last X days';
    applyLayoutStyles();
  });
  document.getElementById('goal-metric').addEventListener('change', (event) => {
    const cumulative = ['running_distance_km', 'rehab_sessions'].includes(event.target.value);
    document.getElementById('goal-aggregation').value = cumulative ? 'Total' : 'Average';
    document.getElementById('goal-filters').hidden = !cumulative;
  });
  const closeGoalDialog = () => { editingGoalId = null; document.getElementById('add-goal-title').textContent = 'Add goal'; document.querySelector('#create-goal-form button[type="submit"]').textContent = 'Create Goal'; goalDialog.close(); };
  document.getElementById('close-goal-dialog').addEventListener('click', closeGoalDialog);
  document.getElementById('cancel-goal-btn').addEventListener('click', closeGoalDialog);

  document.getElementById('global-search').addEventListener('input', renderGlobalSearchResults);
  document.getElementById('global-search').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { const first = document.querySelector('#global-search-results a'); if (first) { event.preventDefault(); location.hash = first.getAttribute('href'); document.getElementById('global-search-results').hidden = true; document.getElementById('global-search').value = ''; } }
    if (event.key === 'Escape') document.getElementById('global-search-results').hidden = true;
  });
  document.addEventListener('click', (event) => { if (!event.target.closest('#topbar-search-wrap')) document.getElementById('global-search-results').hidden = true; });
  document.getElementById('sports-period-select').addEventListener('change', () => {
    if (lastState) renderSportsSummary(lastState.workouts || [], lastState.daily_summaries || []);
  });
  document.getElementById('prognosis-sport').addEventListener('change', () => { if (lastState) renderApp(lastState); });
  document.getElementById('pace-calculator').addEventListener('change', () => { if (lastState) renderApp(lastState); });
  document.getElementById('week-browser-select').addEventListener('change', (e) => { selectedWeekKey = e.target.value; if (lastState) renderApp(lastState); });
  document.getElementById('sync-devices-btn').addEventListener('click', () => refresh('Synced'));
  document.getElementById('toggle-activities-filter-btn').addEventListener('click', () => {
    const form = document.getElementById('activities-filter-form');
    form.hidden = !form.hidden;
    applyLayoutStyles();
  });
  document.getElementById('workouts-page-size').addEventListener('change', (e) => {
    workoutsPageSize = Number(e.target.value) || 10;
    workoutsPage = 0;
    if (lastState) renderApp(lastState);
  });
  document.getElementById('workouts-goto-page').addEventListener('change', (e) => {
    const maxP = Number(e.target.max || 1);
    const p = Math.max(1, Math.min(maxP, Number(e.target.value) || 1));
    workoutsPage = p - 1;
    if (lastState) renderApp(lastState);
  });
  document.getElementById('export-activities-csv-btn').addEventListener('click', () => {
    const rows = (lastState?.workouts || []).map((w) => [w.workout_id, (w.scheduled_at || w.logged_at || '').slice(0, 10), w.title || w.activity_type, w.status, w.duration_minutes, w.distance_km ?? '', w.pace ?? '', w.avg_hr ?? ''].join(','));
    const csv = ['workout_id,date,title,status,duration_minutes,distance_km,pace,avg_hr', ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'health-hub-activities.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });
  for (const prefix of ['wkt', 'log']) {
    document.getElementById(`${prefix}-weather-load-btn`).addEventListener('click', () => {
      showToast('Weather auto-load requires a weather App connection; enter fields manually or leave blank.', false);
    });
    document.getElementById(`${prefix}-weather-remove-btn`).addEventListener('click', () => {
      for (const suffix of ['weather', 'temperature', 'wind-speed', 'wind-direction', 'humidity', 'pressure', 'cloud-cover']) {
        const node = document.getElementById(`${prefix}-${suffix}`);
        if (node) node.value = '';
      }
    });
  }
  document.getElementById('goal-add-condition-btn').addEventListener('click', () => {
    document.getElementById('goal-filters').hidden = false;
    document.getElementById('goal-min-distance').focus();
  });
  for (const id of ['calendar-metric-filter', 'calendar-scope-filter']) {
    document.getElementById(id).addEventListener('change', () => { if (lastState) renderCalendarHeatmap(lastState.daily_summaries || [], lastState.workouts || []); });
  }
  document.getElementById('rail-health-period').addEventListener('change', () => {
    if (lastState) renderApp(lastState);
  });
  for (const id of ['trends-window']) {
    document.getElementById(id).addEventListener('change', () => {
      if (lastState) {
        drawTrendsChart(lastState.daily_summaries || [], 'analysis-chart', 'recovery_sleep');
        drawTrendsChart(lastState.daily_summaries || [], 'trends-chart', 'hrv_rhr');
      }
    });
  }
  document.getElementById('rail-calculation-period').addEventListener('change', () => { if (lastState) renderApp(lastState); });

  document.getElementById('metrics-filter-form').addEventListener('submit', (e) => {
    e.preventDefault();
    metricsPage = 0;
    refresh('Synced');
  });

  for (const id of ['workout-status-filter', 'workout-sport-filter', 'workout-from-filter', 'workout-to-filter']) {
    document.getElementById(id).addEventListener('change', () => {
      workoutsPage = 0;
      if (lastState) renderApp(lastState);
    });
  }
  for (const id of ['overview-sport-filter', 'overview-status-filter', 'overview-from-filter', 'overview-to-filter', 'activity-search-query', 'activity-search-min-distance', 'activity-search-max-distance', 'activity-search-type', 'activity-search-weather', 'activity-search-tag', 'activity-search-public', 'activity-search-min-hr']) {
    const node = document.getElementById(id);
    node.addEventListener(node.type === 'search' ? 'input' : 'change', () => {
      if (id.startsWith('overview-')) overviewPage = 0;
      if (id.startsWith('activity-search-')) workoutsPage = 0;
      if (lastState) renderApp(lastState);
    });
  }
  document.getElementById('goal-search-filter').addEventListener('input', (event) => { goalSearch = event.target.value; if (lastState) renderApp(lastState); });
  document.getElementById('goal-status-filter').addEventListener('change', (event) => { goalStatus = event.target.value; if (lastState) renderApp(lastState); });
  document.getElementById('goal-metric-filter').addEventListener('change', (event) => { goalMetric = event.target.value; if (lastState) renderApp(lastState); });
  document.getElementById('goal-filter-reset').addEventListener('click', () => {
    goalSearch = ''; goalStatus = ''; goalMetric = '';
    document.getElementById('goals-filter-form').reset();
    if (lastState) renderApp(lastState);
  });
  document.getElementById('routine-search-filter').addEventListener('input', (event) => { routineSearch = event.target.value; if (lastState) renderApp(lastState); });
  document.getElementById('routine-status-filter').addEventListener('change', (event) => { routineStatus = event.target.value; if (lastState) renderApp(lastState); });
  document.getElementById('routine-filter-reset').addEventListener('click', () => {
    routineSearch = ''; routineStatus = '';
    document.getElementById('routines-filter-form').reset();
    if (lastState) renderApp(lastState);
  });
  document.getElementById('overview-filter-reset').addEventListener('click', () => { for (const id of ['overview-sport-filter', 'overview-status-filter', 'overview-from-filter', 'overview-to-filter']) document.getElementById(id).value = ''; overviewPage = 0; if (lastState) renderApp(lastState); });
  document.getElementById('activities-filter-reset').addEventListener('click', () => {
    for (const id of ['workout-status-filter', 'workout-sport-filter', 'workout-from-filter', 'workout-to-filter', 'activity-search-query', 'activity-search-min-distance', 'activity-search-max-distance', 'activity-search-type', 'activity-search-weather', 'activity-search-tag', 'activity-search-public', 'activity-search-min-hr']) document.getElementById(id).value = '';
    workoutsPage = 0;
    if (lastState) renderApp(lastState);
  });
  for (const tab of document.querySelectorAll('[data-dashboard-stat]')) tab.addEventListener('click', () => { dashboardStatsTab = tab.dataset.dashboardStat; document.querySelectorAll('[data-dashboard-stat]').forEach((b) => b.classList.toggle('primary', b === tab)); if (lastState) renderApp(lastState); });

  planForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawDt = document.getElementById('wkt-scheduled').value;
    const scheduledAt = rawDt.endsWith('Z') ? rawDt : (rawDt.length === 16 ? `${rawDt}:00Z` : rawDt);
    const args = {
      activity_type: document.getElementById('wkt-activity').value,
      scheduled_at: scheduledAt,
      duration_minutes: Number(document.getElementById('wkt-duration').value),
      workout_type: document.getElementById('wkt-workout-type').value,
      is_public: document.getElementById('wkt-public').value === 'true',
      weather: document.getElementById('wkt-weather').value
    };
    const optionalNumbers = [['wkt-distance', 'distance_km'], ['wkt-energy', 'energy_kcal'], ['wkt-cadence', 'cadence'], ['wkt-plan-hr', 'avg_hr'], ['wkt-max-hr', 'max_hr'], ['wkt-power', 'power_w'], ['wkt-ascent', 'ascent_m'], ['wkt-descent', 'descent_m'], ['wkt-temperature', 'temperature_c'], ['wkt-wind-speed', 'wind_speed_kmh'], ['wkt-wind-direction', 'wind_direction_deg'], ['wkt-humidity', 'humidity_pct'], ['wkt-pressure', 'pressure_hpa'], ['wkt-cloud-cover', 'cloud_cover_pct']];
    for (const [id, key] of optionalNumbers) {
      const value = document.getElementById(id).value.trim();
      if (value) args[key] = Number(value);
    }
    const title = document.getElementById('wkt-title').value.trim();
    const notes = document.getElementById('wkt-notes').value.trim();
    const pace = document.getElementById('wkt-pace').value.trim();
    const partner = document.getElementById('wkt-partner').value.trim();
    const route = document.getElementById('wkt-route').value.trim();
    const tags = document.getElementById('wkt-tags').value.trim();
    if (title) args.title = title;
    if (notes) args.notes = notes;
    if (pace) args.pace = pace;
    if (partner) args.partner = partner;
    if (route) args.route = route;
    if (tags) args.tags = tags;
    await runAction(() => callTool('health-hub.plan_workout', args));
    wktDialog.close();
  });

  logForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const hrVal = document.getElementById('log-hr').value.trim();
    const args = {
      activity_type: document.getElementById('log-activity').value,
      duration_minutes: Number(document.getElementById('log-duration').value),
      workout_type: document.getElementById('log-workout-type').value,
      is_public: document.getElementById('log-public').value === 'true',
      weather: document.getElementById('log-weather').value
    };
    const rpeVal = document.getElementById('log-rpe').value.trim();
    if (rpeVal) args.perceived_exertion = Number(rpeVal);
    if (hrVal) args.avg_hr = Number(hrVal);
    const dateVal = document.getElementById('log-date').value;
    if (dateVal) args[editingWorkoutId && lastState?.workouts.find((w) => w.workout_id === editingWorkoutId)?.status === 'planned' ? 'scheduled_at' : 'logged_at'] = dateVal.length === 16 ? `${dateVal}:00Z` : dateVal;
    const optionalNumbers = [['log-distance', 'distance_km'], ['log-max-hr', 'max_hr'], ['log-cadence', 'cadence'], ['log-power', 'power_w'], ['log-temperature', 'temperature_c'], ['log-energy', 'energy_kcal'], ['log-ascent', 'ascent_m'], ['log-descent', 'descent_m'], ['log-wind-speed', 'wind_speed_kmh'], ['log-wind-direction', 'wind_direction_deg'], ['log-humidity', 'humidity_pct'], ['log-pressure', 'pressure_hpa'], ['log-cloud-cover', 'cloud_cover_pct']];
    for (const [id, key] of optionalNumbers) {
      const value = document.getElementById(id).value.trim();
      if (value) args[key] = Number(value);
    }
    const notes = document.getElementById('log-notes').value.trim();
    if (notes) args.notes = notes;
    const title = document.getElementById('log-title').value.trim();
    if (title) args.title = title;
    const feeling = document.getElementById('log-feeling').value;
    if (feeling) args.subjective_feeling = feeling;
    const pace = document.getElementById('log-pace').value.trim();
    if (pace) args.pace = pace;
    for (const [id, key] of [['log-partner', 'partner'], ['log-route', 'route'], ['log-tags', 'tags']]) {
      const value = document.getElementById(id).value.trim();
      if (value) args[key] = value;
    }
    if (editingWorkoutId) {
      const workoutId = editingWorkoutId;
      await runAction(() => callTool('health-hub.update_workout', { workout_id: workoutId, ...args }));
      closeWorkoutDialog();
    } else {
      await runAction(() => callTool('health-hub.log_workout', args));
      wktDialog.close();
    }
  });

  document.getElementById('create-goal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const due = document.getElementById('goal-due').value.trim();
    const maximum = document.getElementById('goal-maximum').value.trim();
    const target = Number(document.getElementById('goal-target').value);
    const minDistance = document.getElementById('goal-min-distance').value.trim();
    const maxDistance = document.getElementById('goal-max-distance').value.trim();
    if ((maximum && Number(maximum) < target) || (minDistance && maxDistance && Number(maxDistance) < Number(minDistance))) {
      showToast('Check the minimum and maximum goal values.', true);
      return;
    }
    const args = {
      title: document.getElementById('goal-title').value,
      metric_type: document.getElementById('goal-metric').value,
      target_value: target,
      period_type: document.getElementById('goal-time-period').value,
      period: document.getElementById('goal-period').value,
      aggregation: document.getElementById('goal-aggregation').value,
      sport_filter: document.getElementById('goal-sport').value,
      race_filter: document.getElementById('goal-races').value,
      description: document.getElementById('goal-description').value.trim()
    };
    if (args.period_type === 'Last X days') args.period_days = Number(document.getElementById('goal-days').value);
    if (due) args.due_date = due.includes('T') ? due : `${due}T23:59:59Z`;
    const activeFrom = document.getElementById('goal-active-from').value.trim();
    if (activeFrom) args.active_from = activeFrom;
    if (maximum) args.maximum_value = Number(maximum);
    if (minDistance) args.minimum_distance_km = Number(minDistance);
    if (maxDistance) args.maximum_distance_km = Number(maxDistance);
    if (editingGoalId) {
      const goalId = editingGoalId;
      await runAction(() => callTool('health-hub.update_goal', { goal_id: goalId, ...args }));
      closeGoalDialog();
    } else {
      await runAction(() => callTool('health-hub.create_goal', args));
      goalDialog.close();
    }
  });

  routineForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saved = await runAction(() => callTool('health-hub.create_routine_template', {
      title: document.getElementById('rtn-title').value,
      blocks: [{
        block_id: 'blk_1',
        name: document.getElementById('rtn-block-name').value,
        start_offset_minutes: 0,
        duration_minutes: Number(document.getElementById('rtn-block-duration').value)
      }]
    }));
    if (saved) routineDialog.close();
  });

  try {
    await authenticate();
    activateTabFromHash();
    await refresh('Synced');
  } catch (err) {
    setStatus(err.message, true);
  }
});
