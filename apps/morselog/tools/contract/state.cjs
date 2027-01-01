'use strict';
// Stored records of the feature areas, shared by the seed schema, the state schema and the area contracts.
// Each array is an account-owned list; ids come from the counter named beside it (src/common.cjs ID_FORMATS).
module.exports = P => {
  const {id, date, instant, num, nonneg, bool, int, str, nullable, oneOfValues, obj, arr, unit, meal, nutrientId, foodRef, macros, ingredient, category} = P;
  const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const status = oneOfValues('active', 'archived');
  const items = arr(ingredient, 100, 1);            // {food: {id, version}, amount, unit}

  // ---- activity ----
  // `code` is a Compendium activity (data/met.json); a custom exercise has code null and its own name and kcal.
  // The burn is computed when read: MET x body weight in effect that day (kg) x hours, unless kcal was entered.
  const exercise = obj({id, date, code: nullable(str(1, 10)), name: nullable(str(1, 200)), minutes: num, kcal: nullable(nonneg),
    logged_at: instant, rev: int(1)});
  const water = obj({id, date, ml: num, at: instant});
  const fast = obj({id, preset: str(1, 40), goal_hours: num, start_at: instant, end_at: nullable(instant), note: str(0, 500), rev: int(1)});

  // ---- body ----
  // A weight goal sets the energy target through a target version (target_version_id), so targets keep one history.
  const weightGoal = obj({id, created_at: instant, effective_from: date, start_kg: num, goal_kg: num, kg_per_week: num,
    target_version_id: nullable(id), status: oneOfValues('active', 'ended'), checked_on: date},
    ['id', 'created_at', 'effective_from', 'start_kg', 'goal_kg', 'kg_per_week', 'target_version_id', 'status']);   // checked_on: the last weekly check-in, once there was one
  const customMeasure = obj({id, name: str(1, 80), unit: str(1, 20), category: oneOfValues('body', 'cardio', 'labs', 'mental'),
    minimum: nullable(num), maximum: nullable(num), status});
  // Energy and macros for some weekdays (macro scheduler) or for one date (daily target editor).
  const macroTemplate = obj({id, name: str(1, 80), kcal: nullable(nonneg), macros: nullable(macros), status, created_at: instant});
  const scheduleVersion = obj({id, effective_from: date, created_at: instant, days: obj(Object.fromEntries(WEEKDAYS.map(d => [d, nullable(id)])))});
  const dayTarget = obj({id, date, template_id: nullable(id), created_at: instant});      // null: the usual targets, without a template

  // ---- meals ----
  const savedMeal = obj({id, name: str(1, 200), status, items, created_at: instant, updated_at: instant, rev: int(1)});
  const repeatItem = obj({id, food: foodRef, amount: num, unit, meal, weekdays: arr(oneOfValues(...WEEKDAYS), 7, 1), from: date,
    to: nullable(date), status: oneOfValues('active', 'stopped'), created_at: instant, rev: int(1)});
  const favorite = obj({id, food_id: id, added_at: instant});

  // ---- sharing ----
  const SCOPES = ['diary', 'targets', 'biometrics', 'exercise', 'notes'];
  // biometric_kinds limits the biometrics scope ("just my blood pressure"); null means every kind.
  const grantVersion = obj({version: int(1), scopes: arr(oneOfValues(...SCOPES), 5, 1), biometric_kinds: nullable(arr(id, 40, 1)),
    from: date, to: nullable(date), expires_on: date, created_at: instant});
  const grant = obj({id, person_id: id, role: oneOfValues('dietitian', 'coach', 'clinician'), status: oneOfValues('invited', 'active', 'declined', 'revoked'),
    invited_at: instant, responded_at: nullable(instant), revoked_at: nullable(instant), versions: arr(grantVersion, 100, 1)});
  const proposal = obj({id, grant_id: id, nutrient: nutrientId, minimum: nullable(num), maximum: nullable(num), effective_from: date,
    note: str(0, 500), received_at: instant, status: oneOfValues('pending', 'accepted', 'declined'), decided_at: nullable(instant),
    decision_note: nullable(str(1, 500)), target_version_id: nullable(id)});
  // One outgoing Mail per transition; the host publishes them (tool notices.outbound), Morselog never sends itself.
  const notice = obj({id, kind: oneOfValues('share.invited', 'share.scope_changed', 'share.revoked', 'proposal.received'), recipient_person_id: id,
    object_type: oneOfValues('share_grant', 'proposal'), object_id: id, object_version: int(1), title: str(1, 200), text: str(1, 2000), at: instant});

  // ---- settings (one object) ----
  const settingsFields = {
    visible_nutrients: {type: 'object', additionalProperties: bool, description: 'Nutrient id -> shown or hidden, for those changed from the default.'},
    highlighted: arr(nutrientId, 8, 1),
    carbs: oneOfValues('net', 'total'),
    net_carbs_without: arr(oneOfValues('fiber', 'sugar_alcohol', 'allulose', 'fructose'), 4),      // absent: fiber and sugar alcohol
    water: obj({unit: oneOfValues('fl oz', 'ml'), goal_ml: num, sizes_ml: arr(num, 6, 1), count_in_totals: bool}),
    // Expenditure: BMR (Mifflin-St Jeor, or entered), a baseline activity share of it, logged exercise, and optionally
    // the thermic effect of food. add_exercise raises the energy target by the exercise burned.
    energy: obj({baseline: oneOfValues('none', 'sedentary', 'light', 'moderate', 'very'), bmr_kcal: nullable(num), tef: bool, add_exercise: bool,
      third_ring: oneOfValues('remaining', 'balance')}),
    diary: obj({groups: {type: 'object', additionalProperties: str(1, 40), description: 'Meal id -> the name shown, for renamed groups.'},
      show_uncategorized: bool, show_macros: bool, start_week_on: oneOfValues('mon', 'sun')}),
    body_fat_pct: nullable(num),
    research_opt_in: bool
  }, settings = obj(settingsFields, Object.keys(settingsFields).filter(k => k !== 'net_carbs_without'));

  return {
    WEEKDAYS, SCOPES,
    counters: ['exercise', 'water', 'fast', 'weight_goal', 'custom_measure', 'macro_template', 'schedule', 'day_target', 'saved_meal',
      'repeat_item', 'favorite', 'grant', 'proposal', 'notice'],
    arrays: {
      exercise: arr(exercise, 5000), water: arr(water, 10000), fasts: arr(fast, 2000), weight_goals: arr(weightGoal, 100),
      custom_measures: arr(customMeasure, 100), macro_templates: arr(macroTemplate, 100), macro_schedules: arr(scheduleVersion, 200),
      day_targets: arr(dayTarget, 1000), saved_meals: arr(savedMeal, 500), repeat_items: arr(repeatItem, 200), favorites: arr(favorite, 500),
      grants: arr(grant, 500), proposals: arr(proposal, 500), notices: arr(notice, 2000)
    },
    settings,
    records: {exercise, water, fast, weightGoal, customMeasure, macroTemplate, scheduleVersion, dayTarget, savedMeal, repeatItem, favorite,
      grantVersion, grant, proposal, notice}
  };
};
