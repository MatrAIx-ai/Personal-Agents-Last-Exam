// The plans: names, prices and what each one holds. This file is the only place they are written.
// `null` is a value not known yet, and the page leaves it out without a word: a plan without prices shows none, and a feature
// without a known plan is not in the comparison. Fill the values from the reference's public pricing page, in our own words, and
// they appear by themselves. `seen` names the saved capture that shows the fact (captures/cronometer/, private).
//   prices   [{amount, currency: 'USD', period: 'month' | 'year', note?}], one per way of paying; [] when the plan is free
//   points   what a plan is for, when it is not a list of features
//   feature  basic / gold / pro: true, false or null · here: where the account finds it, {instead} what to do here, or {text} as it is
export const PLANS = [
  {id: 'basic', name: 'Basic', about: 'The food diary, your targets and your own foods.', prices: null, seen: 'diary.mhtml, account menu'},
  {id: 'gold', name: 'Gold', about: 'Everything in Basic and every extra, without adverts.', prices: null, seen: 'diary.mhtml, account menu'},
  {id: 'pro', name: 'Pro', about: 'For coaches and trainers who look after clients.', prices: null, seen: 'diary.mhtml, account menu; sharing.mhtml, Professionals',
    points: ['Follow the diaries of the people you coach', 'Clients connect with you from their Sharing page', 'Clients can stay on Basic']}
];
const f = (name, basic, gold, here, seen) => ({name, basic, gold, pro: null, here, seen});
export const FEATURES = [
  ['Diary', [
    f('Food diary with up to 94 nutrients', true, true, '/diary', 'diary.mhtml'),
    f('Exercise, water, notes and body readings', true, true, '/diary', 'diary.mhtml'),
    f('Your own foods and recipes', true, true, '/foods/recipes', 'custom-foods.mhtml, recipes.mhtml'),
    f('Recipes from a web page', false, true, {instead: 'Paste the text of the recipe instead.'}, 'recipes.mhtml, card'),
    f('The time of day on each entry', false, true, '/diary?add=food', 'add-food.mhtml, lock'),
    f('Custom meals', null, null, '/foods/meals', null),
    f('Repeat items', null, null, '/foods/repeat', null),
    f('Fasting', null, null, '/more/fasting', null)
  ]],
  ['Targets', [
    f('Energy, macro and nutrient targets', true, true, '/targets', 'targets.mhtml'),
    f('A weight goal', true, true, '/targets', 'targets.mhtml'),
    f('Other targets for one day', false, true, '/diary', 'diary.mhtml, lock on the day’s targets'),
    f('A weight plan that adjusts itself', false, true, '/dashboard?open=checkin', 'targets.mhtml, card'),
    f('Macro scheduler', null, null, '/more/macros', null)
  ]],
  ['Insight', [
    f('Score of all your targets', true, true, '/diary', 'diary.mhtml'),
    f('Scores by area, such as bone health', false, true, '/diary', 'diary.mhtml, card'),
    f('A coach that answers questions about your diary', false, true, '/dashboard?open=coach', 'diary.mhtml, Dashboard card'),
    f('Charts and nutrition report', null, null, '/trends/charts', null),
    f('Print report and snapshots', null, null, '/trends/snapshots', null),
    f('Suggest Food and Ask the Oracle', null, null, '/foods/finder', null)
  ]],
  ['You and others', [
    f('Body measures of your own', false, true, '/diary?add=biometric', 'biometrics.mhtml, card'),
    f('Sharing with a professional', true, true, '/more/sharing', 'sharing.mhtml'),
    f('Friends who see your recipes', false, true, {instead: 'Pass a recipe on as text instead.'}, 'sharing.mhtml, card'),
    f('Readings from a watch or a scale', null, null, {instead: 'Type in what the device shows.'}, null),
    f('No adverts', false, true, {text: 'None here either'}, 'diary.mhtml, Dashboard card')
  ]]
];
