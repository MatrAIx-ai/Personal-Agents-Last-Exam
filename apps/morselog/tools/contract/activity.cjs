'use strict';
// Tool and event contract of the activity area. See tools/contract/README.md.
module.exports = ({P, tool}) => {
  const {id, date, instant, num, nonneg, bool, int, str, nullable, oneOfValues, obj, arr} = P;
  const category = oneOfValues(...require('../../data/met.json').categories.map(c => c.id));
  const PRESETS = require('../../data/fasting.json').presets.map(p => p.id);
  const code = str(5, 5);

  // ---- views (also the `exercise`, `fasts` and `water` of diary.get) ----
  // name is the activity's description or the custom exercise's name; category, met and code are null for a custom one.
  // kcal is null only when it cannot be computed: no weight reading on or before the date, and none was entered.
  const exerciseView = obj({id, date, code: nullable(code), name: str(1, 300), category: nullable(category), met: nullable(num), minutes: num,
    kcal: nullable(num), entered_kcal: bool, logged_at: instant, rev: int(1)});
  const fastView = obj({id, preset: str(1, 40), goal_hours: num, start_at: instant, end_at: nullable(instant), hours: nonneg, note: str(0, 500), rev: int(1)});
  const waterView = obj({ml: nonneg, goal_ml: num, unit: oneOfValues('fl oz', 'ml'), sizes_ml: arr(num, 6, 1), entries: arr(obj({id, ml: num, at: instant}), 1000)});
  const activity = obj({code, name: str(1, 300), category, met: num});
  const stats = obj({completed: int(0), goals_met: int(0), longest_hours: num, total_hours: num, average_hours: nullable(num)});
  const preset = oneOfValues(...PRESETS);

  // ---- exercise ----
  tool('exercise.search', true,
    'Find activities of the 2024 Adult Compendium of Physical Activities (1,111 activities with a five-digit code and a MET value). `query` matches the description, the heading and the code: every word must appear, regardless of case and word ending ("bike", "swimming laps"). `category` limits the search to one of the 22 headings; both may be left out to list everything. The best matches come first. Also returns the headings with their number of activities, and `weight_kg`, the body weight in effect on `date` (default: today; null when there is no reading): an activity burns met x weight_kg x hours, in kcal. `weight_unit` is the unit the person reads weights in.',
    {query: str(0, 200), category, date, limit: {type: 'integer', minimum: 1, maximum: 200}},
    {activities: arr(activity, 200), total: int(0), categories: arr(obj({id: category, name: str(1, 60), activities: int(1)}), 22), date, weight_kg: nullable(num),
      weight_unit: oneOfValues('kg', 'lb', 'st')}, []);
  tool('exercise.list', true,
    'List the exercise logged from `from` to `to` (inclusive, at most 92 days), oldest first, with minutes, MET value and the energy burned in kcal. `total_kcal` sums the entries whose burn is known. entered_kcal tells a burn the person entered from one computed as MET x body weight in effect that day (kg) x hours.',
    {from: date, to: date}, {from: date, to: date, exercise: arr(exerciseView, 5000), total_kcal: num}, ['from', 'to']);
  tool('exercise.add', false,
    'Log an exercise to a date: either `code` (an activity from exercise.search) or `name` (a custom exercise, which also needs `kcal`). `minutes` is 1 to 600 (otherwise implausible_value). With a code the burn is computed from the weight in effect that day unless `kcal` (0 to 10,000) is given; without any weight reading on or before that date and without `kcal` the call is refused (invalid_state). A completed day refuses it (day_completed).',
    {date, code, name: str(1, 200), minutes: num, kcal: num}, {exercise: exerciseView}, ['date', 'minutes']);
  tool('exercise.update', false,
    'Change the date, minutes or burned energy of a logged exercise, or the name of a custom one. `kcal` null returns an activity to its computed burn; a custom exercise always keeps an entered one. The activity itself cannot change: delete the entry and add another. Both the old and the new day must not be completed.',
    {exercise_id: id, date, name: str(1, 200), minutes: num, kcal: nullable(num)}, {exercise: exerciseView}, ['exercise_id']);
  tool('exercise.delete', false, 'Delete a logged exercise. The removed entry is returned. A completed day refuses it.', {exercise_id: id}, {exercise: exerciseView}, ['exercise_id']);

  // ---- water ----
  tool('water.get', true,
    'Read the water logged on a date (default: today), in ml: the day\'s sum, each entry, and the settings the water card uses (daily goal, display unit, glass and bottle sizes; change them with settings.update). Water in foods is not part of it: that is the nutrient `water` of diary.get.',
    {date}, {date, water: waterView}, []);
  tool('water.add', false, 'Log water drunk on a date, in ml (more than 0, at most 5,000 at a time; 1 US fl oz = 29.57 ml). A completed day refuses it.',
    {date, ml: num}, {date, added: waterView.properties.entries.items, water: waterView}, ['date', 'ml']);
  tool('water.remove', false,
    'Take water off a date: one entry by `water_id`, or an amount by `ml` (give exactly one). An amount removes the latest entry of exactly that size, or else is taken from the latest entries backwards. More than was logged is refused (invalid_amount), and so is a completed day.',
    {date, water_id: id, ml: num}, {date, removed_ml: num, water: waterView}, ['date']);

  // ---- fasting ----
  tool('fasting.get', true,
    'Read the current fast, the fasting statistics and the patterns a fast can use. `current` is the one fast that has not ended: running, or scheduled when its start_at is later than `now` (then hours is 0); null when there is none. hours is the time fasted so far. Statistics cover ended fasts: how many, how many reached their goal, the longest, the total and the average of the last seven (null without one).',
    {}, {now: instant, current: nullable(fastView), stats,
      presets: arr(obj({id: preset, name: str(1, 40), goal_hours: num, eating_hours: nullable(num), about: str(1, 200)}), 20)}, []);
  tool('fasting.list', true, 'List ended fasts, the latest first. `limit` is 1 to 500 (default 20); `total` counts them all.',
    {limit: {type: 'integer', minimum: 1, maximum: 500}}, {fasts: arr(fastView, 500), total: int(0)}, []);
  tool('fasting.start', false,
    'Start a fast now, record one that began earlier, or schedule one up to 30 days ahead (`start_at`, default: now). Give a `preset` from fasting.get, or `goal_hours` (1 to 72) for a length of your own. Only one fast can be open at a time and fasts cannot overlap (invalid_state).',
    {preset, goal_hours: num, start_at: instant, note: str(0, 500)}, {fast: fastView}, []);
  tool('fasting.end', false,
    'End the running fast at `end_at` (default: now). The end must be after the start and not in the future, and a fast lasts at most 168 hours. A scheduled fast that has not begun cannot be ended: delete it.',
    {end_at: instant, note: str(0, 500)}, {fast: fastView}, []);
  tool('fasting.update', false,
    'Correct a fast: its preset or goal_hours, start_at, note, and for an ended fast end_at. The rules of fasting.start and fasting.end apply. A fast that is still running ends with fasting.end.',
    {fast_id: id, preset, goal_hours: num, start_at: instant, end_at: instant, note: str(0, 500)}, {fast: fastView}, ['fast_id']);
  tool('fasting.delete', false, 'Delete a fast: an ended one, the running one, or a scheduled one. The removed fast is returned.', {fast_id: id}, {fast: fastView}, ['fast_id']);

  return {events: [], views: {exerciseView, fastView, waterView}};
};
