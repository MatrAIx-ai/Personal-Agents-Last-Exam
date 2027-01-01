'use strict';
// Tool and event contract of the reports area. See tools/contract/README.md.
module.exports = ({P, views, tool}) => {
  const {NUTRIENTS, id, date, instant, num, nonneg, bool, int, str, nullable, oneOfValues, obj, arr, openMap, nutrientId, comparedId, COMPARED, meal, unit} = P;
  const MAX_DAYS = 366, share = {type: 'number', minimum: 0, maximum: 1};

  // A day's target scores and nutrient balances (src/reports.cjs scoresFor), also shown in diary.get as `analysis`.
  const score = obj({id, name: str(1, 60), score: {...nullable(num), description: '0 to 100, or null when fewer than half of its nutrients can be judged.'},
    nutrients: arr(nutrientId, 40, 1)});
  const balance = obj({id, name: str(1, 60), value: nullable(num), foods: {...int(0), description: 'Foods eaten.'}, missing: {...int(0), description: 'Foods that do not report, or only in part, every nutrient of the balance.'},
    lacking: {...share, description: 'Share of the energy, 0 to 1, from foods or ingredients that do not report every nutrient of the balance.'}, lower_bound: {...bool, description: 'The true value may be higher: a share of the energy to which some foods may add.'}, unit: nullable(str(1, 20)), scale_min: num, scale_max: num,
    low: nullable(num), high: nullable(num), note: str(1, 400)});
  const analysisView = obj({scores: arr(score, 7), balances: arr(balance, 10)});

  // ---- dashboard ----
  const account = obj({display_name: str(1, 200), timezone: str(1, 64)});
  const nullableDate = nullable(date), dated = obj({date, value: num});
  const pointer = obj({nutrient: comparedId, name: str(1, 100), unit: str(1, 20), average: num, limit: num, percent: {...nullable(num), description: 'The average as a percent of the limit; null for a limit of 0.'}, partial: {...bool, description: 'On some of the days a food did not report it, so the average is a lower bound.'}, lacking: share});
  const fast = obj({id, preset: str(1, 40), goal_hours: num, start_at: instant, end_at: nullable(instant), hours: nonneg});
  tool('dashboard.get', true,
    'Read the dashboard: the food-logging streak, all-time counts, today\'s energy, the last 56 days of energy (consumed, burned, exercise and target, in kcal), every day\'s weight with the active weight goal, the 28-day trend and a forecast, fasting statistics, hours slept in the last 28 days (the biometric `sleep`), the nutrients whose average over the seven days before today is above the maximum (all of them) or below the target (the three furthest), by the same rule as the report, and the devices that have sent readings. ' +
    'The streak counts days in a row with at least one food, up to today or, when nothing is logged yet today, yesterday. `burned` is null without a weight reading. Weights are in `weight.unit` (the profile\'s unit).',
    {}, {
      date, account,
      streak: obj({current: int(0), longest: int(0), longest_from: nullableDate, longest_to: nullableDate, logged_today: bool}),
      totals: obj({foods: int(0), days_logged: int(0), days_completed: int(0), exercises: int(0), readings: int(0), fasts: int(0), first_day: nullableDate}),
      today: obj({entries: int(0), consumed: num, target: nullable(num), remaining: nullable(num), exercise: num, burned: nullable(num)}),
      energy_history: arr(obj({date, entries: int(0), consumed: num, burned: nullable(num), exercise: num, target: nullable(num)}), 56),
      weight: obj({unit: str(1, 20), latest: nullable(dated), points: arr(dated, 10000),
        goal: nullable(obj({id, from: date, start: num, goal: num, per_week: nonneg, reached: bool, progress_percent: num, planned_date: nullableDate, check_in_due: bool})),
        trend: nullable(obj({per_week: num, readings: int(2), from: date})), forecast_date: nullableDate}),
      fasting: obj({current: nullable(fast), completed: int(0), longest_hours: num, total_hours: num, average_hours: nullable(num)}),
      sleep: obj({latest: nullable(dated), average: nullable(num), points: arr(dated, 28)}),
      week: obj({from: date, to: date, days: int(0), short: arr(pointer, 3), over: arr(pointer, COMPARED)}),
      devices: views.deviceList
    }, []);

  // ---- summary ----
  const limits = {minimum: nullable(num), maximum: nullable(num)};
  const nutrientSummary = obj({nutrient: comparedId, name: str(1, 100), unit: str(1, 20), group: str(1, 40), average: nullable(num),
    lowest: nullable(dated), highest: nullable(dated), ...limits,
    percent: {...nullable(num), description: 'The average as a percent of the target over the same days: of the minimum if there is one, else of the maximum.'}, lacking: {...share, description: 'Share of the energy of the days averaged, 0 to 1, from foods or ingredients that do not report it; always 0 for net_carbs.'}, days_averaged: int(0), days_partial: int(0), days_low_coverage: int(0),
    days_under: int(0), days_within: int(0), days_over: int(0), days_not_judged: int(0), shown: {...bool, description: 'Whether the diary shows this nutrient (settings).'},
    targets: arr(obj({from: date, to: date, ...limits, set_by: nullable(oneOfValues('default', 'self', 'professional'))}), MAX_DAYS)});
  const measureSummary = obj({id, kind: id, field: str(1, 40), name: str(1, 80), unit: str(1, 20), category: str(1, 40), readings: int(0),
    average: nullable(num), lowest: nullable(num), highest: nullable(num), first: nullable(dated), last: nullable(dated), change: nullable(num),
    latest: dated, points: arr(dated, MAX_DAYS)});
  const loggedFood = obj({meal, name: str(1, 300), amount: num, unit, kcal: nullable(num)});
  const summaryDay = {date, status: oneOfValues('open', 'completed', 'reopened'), counted: bool, entries: int(0),
    values: openMap(nullable(num), 'Nutrient id -> amount that day; null = no food reports it. Empty on a day with no food.'),
    partial: {...arr(comparedId, COMPARED), description: 'Nutrients that some food or ingredient of the day does not report: the amount is a lower bound (for net_carbs an upper one, when a fiber value is missing).'},
    lacking: views.lackingShares, under: arr(comparedId, COMPARED), over: arr(comparedId, COMPARED), exercise_minutes: nonneg, exercise_kcal: nonneg, water_ml: nonneg,
    foods: arr(loggedFood, 2000), note: str(0, 2000)};
  tool('reports.summary', true,
    'Summarize a date range (inclusive, at most 366 days): `from` to `to`, or the `last_days` days up to `to` (default: the last 28 days up to today). For each chosen nutrient: the average, lowest and highest day, and how many days were under, within or over the target in effect on that day (`minimum` and `maximum` are the averages of those limits, `targets` lists them by period). ' +
    'Energy, and the grams of a macro split, are one number, given as both, and a day is within it when it is no more than 10% away. A person who counts net carbs gets net_carbs beside carbs, and the split\'s carbs are its target; anyone can ask for net_carbs, which has no target without a split. Averages use the counted days: days with food (`days`: "logged", the default) or only completed days ("completed"), and skip a day on which no food reports the nutrient; `days_partial` counts days on which some food, or part of a recipe, does not report it, so the amount is a lower bound (`partial` names them in each daily row), and `days_low_coverage` the days on which more than half do not. ' +
    '`nutrients` defaults to energy, protein, carbs, fat and the highlighted nutrients of the settings. Also returned: average target scores, nutrient balances over all counted foods (PRAL per day), exercise, water, each body measure with readings up to `to` (`latest` may be older than the range), and one row per day (`daily`: false leaves out the daily rows and measure points). ' +
    '`foods`: true adds each day\'s foods and note, for at most 31 days.',
    {from: date, to: date, last_days: {type: 'integer', minimum: 1, maximum: MAX_DAYS}, nutrients: arr(comparedId, COMPARED, 1), days: oneOfValues('logged', 'completed'), daily: bool, foods: bool},
    {from: date, to: date, today: date, account, basis: oneOfValues('logged', 'completed'),
      counts: obj({days: int(1), logged: int(0), completed: int(0), counted: int(0)}),
      nutrients: arr(nutrientSummary, COMPARED), analysis: analysisView,
      exercise: obj({days: int(0), entries: int(0), minutes: nonneg, kcal: nonneg}), water: obj({days: int(0), ml: nonneg, average_ml: nullable(num), goal_ml: num, unit: oneOfValues('fl oz', 'ml')}),
      measures: arr(measureSummary, 200), days: arr(obj(summaryDay, Object.keys(summaryDay).filter(k => k !== 'foods' && k !== 'note')), MAX_DAYS)}, []);

  // ---- scores ----
  tool('reports.scores', true,
    'Read the target scores and nutrient balances of one day (default: today) with the figures behind them. A score is the average share of target its nutrients reached, 0 to 100: below a minimum, the part reached; above a maximum, the maximum\'s part of the amount; otherwise 100. ' +
    'A balance is a ratio, or for PRAL a sum in mEq, over the foods that report all of its nutrients; omega_6_share is what the omega-6 reported gives of all the energy eaten, at 9 kcal a gram. It is null when fewer than half of the day\'s foods report them. low and high mark the usual range, for orientation only. `sources` cites where the groups, ranges and the PRAL formula come from.',
    {date}, {date, entries: int(0), ...analysisView.properties,
      nutrients: arr(obj({nutrient: nutrientId, name: str(1, 100), unit: str(1, 20), value: nullable(num), target: nullable(num), ...limits, percent: nullable(num), missing: int(0)}), NUTRIENTS.length),
      sources: arr(obj({title: str(1, 300), url: str(1, 500)}), 10)}, []);

  // ---- export ----
  tool('reports.export', true,
    'Export a date range (inclusive, at most 366 days) as CSV text (UTF-8, comma separated, first row = column names). `kind`: "diary" has one row per logged food, "nutrients" one row per day with totals, day status and note, "biometrics" one row per reading value, "exercise" one row per exercise. ' +
    '`nutrients` chooses the nutrient columns of the first two (default: the main label nutrients for diary, every nutrient for nutrients). An empty cell means not reported, and the last column, Partly reported, names the nutrients whose amount in that row is a lower bound. Text that a spreadsheet would run as a formula starts with an apostrophe. An export above 1.5 MB is refused with range_too_large.',
    {kind: oneOfValues('diary', 'nutrients', 'biometrics', 'exercise'), from: date, to: date, nutrients: arr(nutrientId, NUTRIENTS.length, 1)},
    {kind: oneOfValues('diary', 'nutrients', 'biometrics', 'exercise'), from: date, to: date, filename: str(1, 120), mime_type: {const: 'text/csv'},
      columns: arr(str(1, 120), 110), rows: int(0), text: {type: 'string'}}, ['kind', 'from', 'to']);

  return {events: [], views: {analysisView}};
};
