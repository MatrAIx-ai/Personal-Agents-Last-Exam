'use strict';

function fail(code, message) {
  return Object.assign(new Error(message), { code });
}

function nextId(list, key, prefix) {
  let n = (list ? list.length : 0) + 1;
  const existing = new Set((list || []).map((item) => item[key]));
  while (existing.has(`${prefix}_${n}`)) n++;
  return `${prefix}_${n}`;
}

function copyDefined(target, source, fields) {
  for (const field of fields) {
    if (source[field] !== undefined) target[field] = source[field];
  }
}

function checkBlockOverlaps(blocks) {
  const sorted = [...blocks].sort((a, b) => a.start_offset_minutes - b.start_offset_minutes);
  for (let i = 0; i < sorted.length - 1; i++) {
    const currentEnd = sorted[i].start_offset_minutes + sorted[i].duration_minutes;
    if (currentEnd > sorted[i + 1].start_offset_minutes) {
      throw fail('routine_conflict', 'Template blocks overlap internally.');
    }
  }
}

function getDailySummary(data, params) {
  const { date } = params;
  const summary = data.daily_summaries.find((s) => s.date === date);
  if (!summary) {
    const maxDate = data.daily_summaries.reduce((m, s) => (s.date > m ? s.date : m), '2025-01-01');
    if (date < '2025-01-01' || date > maxDate) {
      throw fail('date_out_of_range', `Date ${date} is outside seeded range (2025-01-01..${maxDate}).`);
    }
    throw fail('not_found', `No summary found for date ${date}.`);
  }
  return { summary };
}

function listMetrics(data, params) {
  const { metric_type, start_date, end_date } = params;
  if (start_date > end_date) {
    throw fail('invalid_input', 'Start date must not be after end date.');
  }
  const filtered = data.daily_summaries.filter(
    (s) => s.date >= start_date && s.date <= end_date
  );

  const series = filtered.map((item) => {
    if (item.status === 'no_data') {
      return { date: item.date, status: 'no_data', reason: item.reason || 'device_not_worn' };
    }
    let value = null;
    if (metric_type === 'sleep') value = item.metrics?.sleep ?? null;
    else if (metric_type === 'recovery') value = item.metrics?.recovery ?? null;
    else if (metric_type === 'strain') value = item.metrics?.day_strain ?? null;
    else if (metric_type === 'body_weight') value = item.metrics?.body_weight_kg ?? null;
    else if (metric_type === 'step_count') value = item.metrics?.step_count ?? null;

    const outputKey = metric_type === 'body_weight' ? 'body_weight' : metric_type === 'step_count' ? 'step_count' : metric_type;
    return { date: item.date, status: 'valid', [outputKey]: value };
  });

  return { metric_type, series };
}

function listWorkouts(data, params = {}) {
  let list = data.workouts || [];
  if (params.status) {
    list = list.filter((w) => w.status === params.status);
  }
  if (params.start_date) {
    list = list.filter((w) => {
      const d = (w.scheduled_at || w.logged_at || '').slice(0, 10);
      return d && d >= params.start_date;
    });
  }
  if (params.end_date) {
    list = list.filter((w) => {
      const d = (w.scheduled_at || w.logged_at || '').slice(0, 10);
      return d && d <= params.end_date;
    });
  }
  return { workouts: list };
}

function planWorkout(data, params, ctx) {
  const workout_id = nextId(data.workouts, 'workout_id', 'wkt');
  const record = {
    workout_id,
    activity_type: params.activity_type,
    scheduled_at: params.scheduled_at,
    duration_minutes: params.duration_minutes,
    status: 'planned',
    created_at: ctx.virtual_now
  };
  copyDefined(record, params, ['title', 'notes', 'distance_km', 'energy_kcal', 'cadence', 'avg_hr', 'max_hr', 'pace', 'power_w', 'ascent_m', 'descent_m', 'workout_type', 'is_public', 'weather', 'temperature_c', 'wind_speed_kmh', 'wind_direction_deg', 'humidity_pct', 'pressure_hpa', 'cloud_cover_pct', 'partner', 'route', 'tags', 'subjective_feeling']);
  data.workouts.push(record);
  return { workout: record };
}

function logWorkout(data, params, ctx) {
  const workout_id = nextId(data.workouts, 'workout_id', 'wkt');
  const record = {
    workout_id,
    activity_type: params.activity_type,
    duration_minutes: params.duration_minutes,
    perceived_exertion: params.perceived_exertion,
    status: 'completed',
    logged_at: params.logged_at || ctx.virtual_now
  };
  copyDefined(record, params, ['title', 'notes', 'distance_km', 'energy_kcal', 'cadence', 'avg_hr', 'max_hr', 'pace', 'power_w', 'ascent_m', 'descent_m', 'workout_type', 'is_public', 'weather', 'temperature_c', 'wind_speed_kmh', 'wind_direction_deg', 'humidity_pct', 'pressure_hpa', 'cloud_cover_pct', 'partner', 'route', 'tags', 'subjective_feeling']);
  data.workouts.push(record);
  return { workout: record };
}

function updateWorkout(data, params) {
  const workout = data.workouts.find((w) => w.workout_id === params.workout_id);
  if (!workout) {
    throw fail('not_found', `Workout ${params.workout_id} not found.`);
  }
  if (params.status) {
    if (workout.status !== 'planned' && params.status !== workout.status) {
      throw fail('invalid_transition', `Cannot transition workout from ${workout.status} to ${params.status}.`);
    }
    workout.status = params.status;
  }
  if (params.activity_type !== undefined) workout.activity_type = params.activity_type;
  if (params.scheduled_at !== undefined) workout.scheduled_at = params.scheduled_at;
  if (params.logged_at !== undefined) workout.logged_at = params.logged_at;
  if (params.duration_minutes !== undefined) workout.duration_minutes = params.duration_minutes;
  if (params.perceived_exertion !== undefined) workout.perceived_exertion = params.perceived_exertion;
  if (params.avg_hr !== undefined) workout.avg_hr = params.avg_hr;
  copyDefined(workout, params, ['title', 'notes', 'distance_km', 'energy_kcal', 'cadence', 'max_hr', 'pace', 'power_w', 'ascent_m', 'descent_m', 'workout_type', 'is_public', 'weather', 'temperature_c', 'wind_speed_kmh', 'wind_direction_deg', 'humidity_pct', 'pressure_hpa', 'cloud_cover_pct', 'partner', 'route', 'tags', 'subjective_feeling']);

  return { workout };
}

function deleteWorkout(data, params) {
  const index = (data.workouts || []).findIndex((w) => w.workout_id === params.workout_id);
  if (index < 0) throw fail('not_found', `Workout ${params.workout_id} not found.`);
  const [workout] = data.workouts.splice(index, 1);
  return { workout };
}

function getGoalProgress(data, goal, ctx) {
  const nowDate = (ctx?.virtual_now || new Date().toISOString()).slice(0, 10);
  const date = new Date(`${nowDate}T00:00:00Z`);
  let start = goal.active_from || goal.created_at?.slice(0, 10) || '2025-01-01';
  let end = goal.due_date?.slice(0, 10) || nowDate;
  if (!goal.period_type && !goal.active_from && !goal.created_at) {
    date.setUTCDate(date.getUTCDate() - (['running_distance_km', 'rehab_sessions'].includes(goal.metric_type) ? 6 : 29));
    start = date.toISOString().slice(0, 10); end = nowDate;
  }
  if (goal.period_type === 'Last X days') {
    date.setUTCDate(date.getUTCDate() - Math.max(1, goal.period_days || 30) + 1);
    start = date.toISOString().slice(0, 10); end = nowDate;
  } else if (goal.period_type === 'Recurring') {
    if (goal.period === 'Weekly') date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    else if (goal.period === 'Monthly') date.setUTCDate(1);
    else if (goal.period === 'Quarterly') { date.setUTCMonth(Math.floor(date.getUTCMonth() / 3) * 3, 1); }
    else if (goal.period === 'Half-yearly') { date.setUTCMonth(Math.floor(date.getUTCMonth() / 6) * 6, 1); }
    else if (goal.period === 'Yearly') date.setUTCMonth(0, 1);
    else if (goal.period === 'Per season') date.setUTCMonth(Math.floor(date.getUTCMonth() / 3) * 3, 1);
    start = date.toISOString().slice(0, 10); end = nowDate;
  }
  const summaryValues = (data.daily_summaries || []).filter((s) => s.status === 'valid' && s.date >= start && s.date <= end).map((s) => {
    if (goal.metric_type === 'sleep_duration_minutes') return s.metrics?.sleep?.duration_minutes;
    if (goal.metric_type === 'recovery_score') return s.metrics?.recovery?.recovery_score;
    if (goal.metric_type === 'day_strain') return s.metrics?.day_strain;
    if (goal.metric_type === 'body_weight_kg') return s.metrics?.body_weight_kg;
    if (goal.metric_type === 'step_count') return s.metrics?.step_count;
    return undefined;
  }).filter(Number.isFinite);
  let values = summaryValues;
  if (goal.metric_type === 'running_distance_km' || goal.metric_type === 'rehab_sessions') {
    const sportFilter = (goal.sport_filter || '').toLowerCase();
    values = (data.workouts || []).filter((w) => {
      const d = (w.scheduled_at || w.logged_at || '').slice(0, 10);
      if (w.status !== 'completed' || d < start || d > end) return false;
      const label = `${w.activity_type} ${w.workout_type || ''}`.toLowerCase();
      if (sportFilter && sportFilter !== 'all sports') {
        if (sportFilter === 'running' && !/run/.test(label)) return false;
        if (sportFilter === 'strength training' && !/strength|powerlifting|kettlebell|sled/.test(label)) return false;
        if (!['running', 'strength training'].includes(sportFilter) && !label.includes(sportFilter.replace(/ training$/, '').replace(/ /g, '_')) && !label.includes(sportFilter.replace(/ training$/, ''))) return false;
      }
      if (goal.race_filter === 'Only races' && !(w.workout_type || '').toLowerCase().includes('race')) return false;
      if (goal.race_filter === 'No races' && (w.workout_type || '').toLowerCase().includes('race')) return false;
      if (goal.minimum_distance_km != null && (w.distance_km || 0) < goal.minimum_distance_km) return false;
      if (goal.maximum_distance_km != null && (w.distance_km || 0) > goal.maximum_distance_km) return false;
      return goal.metric_type !== 'running_distance_km' || /run|running|running/.test(label);
    }).map((w) => goal.metric_type === 'rehab_sessions' ? (/rehab|pt/.test(`${w.activity_type} ${w.workout_type || ''}`) ? 1 : 0) : w.distance_km || 0).filter((v) => v > 0);
  }
  const valuesForAggregation = values;
  let current = 0;
  if (values.length) {
    const dailyMetric = ['sleep_duration_minutes', 'recovery_score', 'day_strain', 'body_weight_kg', 'step_count'].includes(goal.metric_type);
    const aggregation = (goal.aggregation || (dailyMetric ? 'Average' : 'Total')).toLowerCase();
    if (aggregation === 'average') current = values.reduce((a, b) => a + b, 0) / values.length;
    else if (aggregation === 'minimum') current = Math.min(...values);
    else if (aggregation === 'maximum') current = Math.max(...values);
    else current = values.reduce((a, b) => a + b, 0);
  }
  const met = current >= goal.target_value && (goal.maximum_value == null || current <= goal.maximum_value);
  return { current: Number(current.toFixed(2)), sample_count: valuesForAggregation.length, start_date: start, end_date: end, target_met: values.length > 0 && met, percent: goal.target_value > 0 ? Math.min(100, Math.round(current / goal.target_value * 100)) : 0 };
}

function listGoals(data, params = {}, ctx) {
  const goals = (data.goals || []).map((g) => {
    const result = { ...g, progress: getGoalProgress(data, g, ctx) };
    if (result.status === 'active' && result.due_date && result.due_date < (ctx?.virtual_now || '') && !result.progress.target_met) {
      return { ...result, status: 'missed', derived: true };
    }
    if (result.status === 'active' && result.due_date && result.due_date < (ctx?.virtual_now || '') && result.progress.target_met) return { ...result, status: 'achieved', derived: true };
    return result;
  });

  if (params.status) {
    return { goals: goals.filter((g) => g.status === params.status) };
  }
  return { goals };
}

function createGoal(data, params, ctx) {
  if (params.target_value <= 0) {
    throw fail('invalid_target_value', 'target_value must be greater than zero.');
  }
  const goal_id = nextId(data.goals, 'goal_id', 'goal');
  const goal = {
    goal_id,
    title: params.title,
    metric_type: params.metric_type,
    target_value: params.target_value,
    status: 'active',
    created_at: ctx.virtual_now
  };
  if (params.due_date) goal.due_date = params.due_date;
  copyDefined(goal, params, ['description', 'period_type', 'period_days', 'period', 'active_from', 'aggregation', 'maximum_value', 'sport_filter', 'race_filter', 'minimum_distance_km', 'maximum_distance_km']);
  data.goals.push(goal);
  return { goal };
}

function updateGoal(data, params) {
  const goal = data.goals.find((g) => g.goal_id === params.goal_id);
  if (!goal) {
    throw fail('not_found', `Goal ${params.goal_id} not found.`);
  }
  if (params.status) {
    if (goal.status !== 'active' && params.status !== goal.status) {
      throw fail('invalid_transition', `Cannot transition goal from ${goal.status} to ${params.status}.`);
    }
    goal.status = params.status;
  }
  if (params.target_value !== undefined) {
    if (params.target_value <= 0) {
      throw fail('invalid_target_value', 'target_value must be greater than zero.');
    }
    goal.target_value = params.target_value;
  }
  copyDefined(goal, params, ['title', 'metric_type', 'due_date', 'description', 'period_type', 'period_days', 'period', 'active_from', 'aggregation', 'maximum_value', 'sport_filter', 'race_filter', 'minimum_distance_km', 'maximum_distance_km']);
  return { goal };
}

function listRoutineTemplates(data, params = {}) {
  let list = data.routine_templates || [];
  if (params.status) {
    list = list.filter((r) => r.status === params.status);
  }
  return { routine_templates: list };
}

function createRoutineTemplate(data, params, ctx) {
  const blocks = params.blocks || [];
  checkBlockOverlaps(blocks);
  const routine_id = nextId(data.routine_templates, 'routine_id', 'rtn');
  const template = {
    routine_id,
    title: params.title,
    status: 'draft',
    blocks,
    created_at: ctx.virtual_now
  };
  data.routine_templates.push(template);
  return { routine_template: template };
}

function updateRoutineTemplate(data, params) {
  const template = data.routine_templates.find((r) => r.routine_id === params.routine_id);
  if (!template) {
    throw fail('not_found', `Routine ${params.routine_id} not found.`);
  }
  if (template.status === 'archived' && (params.blocks || params.title)) {
    throw fail('invalid_transition', 'Archived routine templates are read-only.');
  }
  if (params.blocks) {
    checkBlockOverlaps(params.blocks);
    template.blocks = params.blocks;
  }
  if (params.title) template.title = params.title;
  if (params.status) {
    const allowed = {
      draft: ['draft', 'active', 'archived'],
      active: ['active', 'archived'],
      archived: ['archived']
    };
    if (!allowed[template.status]?.includes(params.status)) {
      throw fail('invalid_transition', `Cannot transition routine template from ${template.status} to ${params.status}.`);
    }
    template.status = params.status;
  }
  return { routine_template: template };
}

function listNotifications(data) {
  return { notifications: data.notifications || [] };
}

module.exports = {
  getDailySummary,
  listMetrics,
  listWorkouts,
  planWorkout,
  logWorkout,
  updateWorkout,
  deleteWorkout,
  listGoals,
  createGoal,
  updateGoal,
  listRoutineTemplates,
  createRoutineTemplate,
  updateRoutineTemplate,
  listNotifications
};
