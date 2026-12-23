'use strict';
// The feature-area records of the default seed (exercise, water, fasts, goals, saved meals, sharing) and its settings.
// Used by tools/generate-seeds.cjs. areaRecords(context) returns {records, counters}.
const SETTINGS = {
  "visible_nutrients": {},
  "highlighted": [
    "fiber",
    "iron",
    "calcium",
    "vitamin_a",
    "vitamin_c",
    "vitamin_b12",
    "folate",
    "potassium"
  ],
  "carbs": "net",
  "water": {
    "unit": "fl oz",
    "goal_ml": 1900,
    "sizes_ml": [
      237,
      355,
      473
    ],
    "count_in_totals": true
  },
  "energy": {
    "baseline": "sedentary",
    "bmr_kcal": null,
    "tef": false,
    "add_exercise": false,
    "third_ring": "remaining"
  },
  "diary": {
    "groups": {},
    "show_uncategorized": true,
    "show_macros": true,
    "start_week_on": "sun"
  },
  "body_fat_pct": null,
  "research_opt_in": false
};
const LISTS = ['exercise', 'water', 'fasts', 'weight_goals', 'custom_measures', 'macro_templates', 'macro_schedules', 'day_targets', 'saved_meals',
  'repeat_items', 'favorites', 'grants', 'proposals', 'notices'];
const COUNTERS = {exercise: 'exercise', water: 'water', fast: 'fasts', weight_goal: 'weight_goals', custom_measure: 'custom_measures',
  macro_template: 'macro_templates', schedule: 'macro_schedules', day_target: 'day_targets', saved_meal: 'saved_meals', repeat_item: 'repeat_items',
  favorite: 'favorites', grant: 'grants', proposal: 'proposals', notice: 'notices'};

function areaRecords() {
  const records = Object.fromEntries(LISTS.map(k => [k, []]));
  return {records: {...records, settings: SETTINGS}, counters: Object.fromEntries(Object.entries(COUNTERS).map(([k, list]) => [k, records[list].length]))};
}
module.exports = {areaRecords};
