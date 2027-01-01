'use strict';
// Tool and event contract of the body area. See tools/contract/README.md.
module.exports = ({P, area, views, tool, event}) => {
  const {id, date, num, nonneg, bool, int, str, nullable, oneOfValues, obj, arr, macros, measureKind, nutrientId} = P;
  const {WEEKDAYS, settings, records} = area;
  const {profileView, readingView, targetVersionOut, targetRow, energyTarget, macroTarget} = views;
  const sex = oneOfValues('female', 'male'), activity = oneOfValues('none', 'sedentary', 'light', 'moderate', 'very');
  const category = oneOfValues('body', 'cardio', 'labs', 'mental'), massUnit = oneOfValues('kg', 'lb', 'st');
  const partial = o => obj(o.properties, []);

  // ---- shared views ----
  // A day's energy use. Every number is null when no weight is known and no BMR was entered.
  const expenditureView = obj({bmr: nullable(num), baseline: nullable(num), baseline_level: activity,
    exercise: nullable(num), tef: nullable(num), total: nullable(num), formula: oneOfValues('Mifflin-St Jeor', 'entered')});
  // The macro template behind a day's energy or macro targets: chosen for that day, or by the weekly schedule. template_id is
  // null for a day that was given its usual targets, without any template.
  const planView = nullable(obj({source: oneOfValues('day', 'schedule'), template_id: nullable(id), name: str(1, 80)}));

  // ---- profile ----
  const lifeStage = obj({kind: oneOfValues('pregnancy', 'lactation'), from: date, to: nullable(date)});
  const units = obj({mass: oneOfValues('g', 'oz', 'st'), glucose: oneOfValues('mg/dL', 'mmol/L')});
  const bodyProfile = obj({display_name: str(1, 200), sex, birth_date: date, age: int(0), height_cm: num, activity_level: activity, timezone: str(1, 64), units,
    life_stages: arr(lifeStage, 20), life_stage: profileView.properties.life_stage,
    weight: nullable(obj({kg: num, date, reading_id: id})), bmi: nullable(num),
    body_fat: obj({pct: nullable(num), source: nullable(oneOfValues('entered', 'reading', 'estimated'))}), lean_mass_kg: nullable(num)});
  const profileOut = {date, profile: bodyProfile, expenditure: expenditureView};
  tool('profile.get', true,
    'Read the profile and the body facts worked out from it on a date (default: today): age, latest weight, BMI, body fat (entered, else the latest reading, else estimated from BMI, age and sex), and the energy used that day in kcal: BMR, baseline activity, logged exercise and food digestion.',
    {date}, profileOut);
  tool('profile.update', false,
    'Change any part of the profile. The default nutrient targets follow it. activity_level is how much the person moves apart from logged exercise; it adds a share of the BMR to the energy used (none 0, sedentary 0.2, light 0.375, moderate 0.55, very 0.725) and picks the row of the default energy target. height_cm is 50 to 272; the age must be 19 to 120. life_stages replaces the whole list of pregnancy periods (from = its first day) and breastfeeding periods (from = the birth), which need sex female and may not overlap. units.mass oz shows pounds, inches and °F. body_fat_pct null goes back to the estimate. Weight is a reading: use biometrics.add.',
    {display_name: str(1, 200), sex, birth_date: date, height_cm: {type: 'number', minimum: 50, maximum: 272}, activity_level: activity,
      life_stages: arr(lifeStage, 20), timezone: str(1, 64), units: partial(units), body_fat_pct: nullable(num)}, profileOut);

  // ---- weight goals ----
  const goalView = obj({...records.weightGoal.properties, checked_on: nullable(date), direction: oneOfValues('lose', 'gain', 'maintain'), energy_kcal: nullable(num)});
  const goalsOut = {date, goal: nullable(goalView), progress: nullable(obj({current_kg: num, remaining_kg: num, percent: num, reached: bool, expected_on: nullable(date)})),
    past: arr(goalView, 100), weights: arr(obj({date, kg: num}), 2000),
    maintenance_kcal: nullable(num), minimum_kcal: nullable(num), suggested_kcal: nullable(num), kcal_per_kg: num,
    check_in: nullable(obj({last_on: date, next_on: date, due: bool, from: date, readings: int(0), pace_kg_per_week: nullable(num), planned_kg_per_week: num, logged_days: int(0),
      average_kcal: nullable(num), measured_kcal: nullable(num)}))};
  tool('goals.get', true,
    'Read the weight goal on a date (default: today): the active goal with its progress and the date it is reached at its weekly rate, past goals, the weight readings since it began (at least the last 90 days), and the energy figures behind it. maintenance_kcal is BMR plus baseline activity, minimum_kcal (the BMR) is the lowest energy a goal may set, suggested_kcal is what the active goal would set at the present weight. check_in holds what the weekly check-in of the active goal rests on: the weight trend of the last four weeks (pace, kg a week, negative when losing) beside the planned one, the average energy eaten on the logged days, and measured_kcal, the energy that by these two would have kept the planned rate (null with fewer than 5 weights over 14 days or 20 logged days); it is due every 7 days.',
    {date}, goalsOut);
  tool('goals.set', false,
    'Set a weight goal: goal_weight and rate_per_week in `unit` (kg or lb). The rate is a positive number whether losing or gaining, at most 1 kg (2.2 lb) a week; leave it out to keep the present weight. The energy target becomes maintenance minus or plus the rate (7,700 kcal per kg) from effective_from (default: today), as a new target version. An active goal is ended. Refused: a target below the BMR or a faster rate (invalid_range), no weight reading yet (invalid_state), replacing a professional\'s energy target without a reason (override_reason_required). Without one the version says that it comes from the weight goal.',
    {goal_weight: num, unit: massUnit, rate_per_week: num, effective_from: date, reason: str(1, 500)},
    {goal: goalView, target_version: targetVersionOut}, ['goal_weight', 'unit']);
  tool('goals.check_in', false,
    'Do the weekly check-in of the active weight goal today. energy `keep` only records it; `formula` sets the energy target again from the present weight (suggested_kcal of goals.get); `measured` sets it to what the last four weeks of weights and food show (check_in.measured_kcal). The goal, its start and its rate stay. Refused: no active goal, no weight, or too little logged for `measured` (invalid_state), an energy below the BMR (invalid_range), replacing a professional\'s energy target without a reason (override_reason_required). Without one the version says that it comes from the weight goal.',
    {energy: oneOfValues('keep', 'formula', 'measured'), reason: str(1, 500)}, {goal: goalView, target_version: nullable(targetVersionOut)}, ['energy']);
  tool('goals.end', false,
    'End the active weight goal. energy `keep` (default) leaves the energy target as it is; `maintenance` sets it to BMR plus baseline activity from today.',
    {energy: oneOfValues('keep', 'maintenance'), reason: str(1, 500)}, {goal: goalView, target_version: nullable(targetVersionOut)});

  // ---- measures ----
  const measureView = obj({kind: measureKind, name: str(1, 80), category, custom: bool, status: oneOfValues('active', 'archived'), about: str(0, 200), words: str(0, 200),
    values: arr(oneOfValues('weight', 'systolic', 'diastolic', 'pulse', 'glucose', 'value'), 3, 1),
    units: arr(obj({unit: str(1, 20), ranges: arr(obj({value: str(1, 20), minimum: nullable(num), maximum: nullable(num)}), 3, 1)}), 3, 1),
    preferred_unit: str(1, 20), readings: int(0), latest: nullable(readingView)});
  tool('measures.list', true,
    'List every measure a reading can record (body, cardio, labs, mental, and the account\'s custom measures) with its value names, units, plausible range per unit, how many readings it has and the latest one up to a date (default: today). Archived custom measures are listed only when requested.',
    {date, include_archived: bool}, {date, now: P.instant, measures: arr(measureView, 150)});
  tool('measures.create', false,
    'Create a custom measure with one unit and an optional plausible range. Its id is then the `kind` for biometrics.add, with the number in `value`. A name already used by a measure is refused (duplicate_name).',
    {name: str(1, 80), unit: str(1, 20), category, minimum: num, maximum: num}, {measure: measureView}, ['name', 'unit', 'category']);
  tool('measures.archive', false, 'Archive a custom measure. It takes no new readings; the readings it has stay.', {measure_id: id}, {measure: measureView}, ['measure_id']);

  // ---- macro scheduler ----
  const held = {...arr(oneOfValues('energy', 'macros', 'protein', 'carbs', 'fat'), 5), description: 'Parts of the day\'s macro template, or of the macro split, that a professional target holds back.'};
  const presets = arr(obj({id, name: str(1, 60), protein: num, carbs: num, fat: num, about: str(1, 300)}), 20);
  const dayPlan = obj({date, weekday: oneOfValues(...WEEKDAYS), plan: planView, energy: energyTarget, macros: macroTarget, held});
  const templateView = obj({...records.macroTemplate.properties, weekdays: {...arr(oneOfValues(...WEEKDAYS), 7), description: 'Weekdays that use it in the schedule in effect.'}});
  tool('macros.list', true,
    'Read the macro scheduler as of a date (default: today): the templates (energy and macros for a kind of day), the weekly schedule in effect and every schedule version, days with their own target from that date on, common macro splits to start a template from, and the targets of the 14 days from that date with what sets them. A day target goes before the schedule, the schedule before the dated targets; a professional limit always holds.',
    {date, include_archived: bool}, {date, templates: arr(templateView, 100), schedule: nullable(records.scheduleVersion), schedules: arr(records.scheduleVersion, 200),
      day_targets: arr(obj({date, template_id: nullable(id), name: str(1, 80)}), 1000), days: arr(dayPlan, 14),
      presets});
  tool('macros.save_template', false,
    'Create a macro template, or change one (template_id). It sets kcal, macros (percent of energy adding up to 100, or grams), or both; null leaves that part to the dated targets. Changed numbers apply from today: past days keep the old ones, so the template gets a new id and the schedule and day targets from today on follow it.',
    {template_id: id, name: str(1, 80), kcal: nullable(nonneg), macros: nullable(macros)}, {template: templateView});
  tool('macros.archive_template', false, 'Archive a macro template. Refused while the schedule or a day target uses it today or later (invalid_state).', {template_id: id}, {template: templateView}, ['template_id']);
  tool('macros.set_schedule', false,
    'Set which template each weekday uses, from effective_from (default: today). A weekday left out keeps its template; null gives it the dated targets. Earlier days keep the schedule they had.',
    {effective_from: date, days: partial(records.scheduleVersion.properties.days)}, {schedule: records.scheduleVersion}, ['days']);
  tool('macros.set_day', false, 'Choose the targets of one date, before the weekly schedule: a template (template_id), or the usual targets without any template (usual true). template_id null goes back to the schedule. Refused on a completed day.',
    {date, template_id: nullable(id), usual: {const: true}}, {day: dayPlan}, ['date']);

  // ---- settings ----
  const s = settings.properties;
  tool('settings.get', true,
    'Read the settings: nutrients shown or hidden (only those changed from the default) and highlighted, net or total carbs, water goal and glass sizes, energy expenditure choices, diary groups and layout, body fat.', {}, {settings});
  tool('settings.update', false,
    'Change any part of the settings; parts left out stay as they are. visible_nutrients and diary.groups change only the ids given, and null puts an id back to its default. carbs `net` counts carbs minus what net_carbs_without names: fiber and sugar alcohol unless changed. energy.bmr_kcal null uses the Mifflin-St Jeor formula (500 to 5,000 when entered); energy.tef adds 10% of the energy eaten; energy.add_exercise raises the day\'s energy target by logged exercise.',
    {visible_nutrients: {type: 'object', additionalProperties: nullable(bool)}, highlighted: arr(nutrientId, 8, 1), carbs: s.carbs, net_carbs_without: s.net_carbs_without, water: partial(s.water), energy: partial(s.energy),
      diary: obj({...s.diary.properties, groups: {type: 'object', additionalProperties: nullable(str(1, 40))}}, []), body_fat_pct: nullable(num), research_opt_in: bool},
    {settings});

  // ---- everything the Targets page shows ----
  tool('targets.overview', true,
    'Read in one call what the targets of a date (default: today) are and rest on: the targets themselves (as targets.get, with the macro template behind them, if any), the profile and the energy used that day (as profile.get), the weight goal (as goals.get), the settings, the devices that have sent readings, common macro splits, and every target version, the latest first.',
    {date}, {date, targets: obj({version_id: nullable(id), effective_from: nullable(date), rows: arr(targetRow, P.COMPARED), energy: energyTarget, macros: macroTarget,
      defaults_source: obj({group: nullable(id), sources: arr(obj({id, title: str(1, 300), url: str(1, 500)}), 60)}), default_kcal: nullable(num), plan: planView, held}),
      profile: bodyProfile, expenditure: expenditureView, goals: obj(goalsOut), settings, devices: views.deviceList, presets, versions: arr(targetVersionOut, 500)});

  return {events: [], views: {expenditureView, planView}};
};
