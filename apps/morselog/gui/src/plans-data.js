// The plans: names, prices and what each one holds. This file is the only place they are written; the page, the upgrade window and
// Support read it. The facts are those of the reference's plans in the United States, in our own words: from the saved pages
// (captures/cronometer/, private), its entries in the US App Store and US Google Play, and two reviews, all read on 2027-01-01. Its own
// price page was not read. `seen` names where a fact comes from.
// `null` is a value that no source gives, and the page leaves it out without a word: a plan without prices shows none, and a feature
// without a known plan is not in the comparison. No value is guessed.
//   prices   [{amount, currency: 'USD', period: 'month' | 'year'}], one per way of paying; [] when the plan is free
//   points   what a plan is for, when it is not a list of features
//   feature  basic / gold / pro: true, false or null · here: where the account finds it, {instead} what to do here, or {text} as it is
const read = (...sources) => sources.join(', ') + ', 2027-01-01';
const APPLE = 'US App Store', PLAY = 'US Google Play', FORTUNE = 'Fortune review', FEAST = 'FeastGood review';
export const PLANS = [
  {id: 'basic', name: 'Basic', about: 'The food diary, your targets and your own foods.', prices: [], seen: 'diary.mhtml, account menu; ' + read(APPLE, PLAY, FORTUNE, FEAST)},
  {id: 'gold', name: 'Gold', about: 'Everything in Basic and every extra, without adverts.', prices: [{amount: 10.99, currency: 'USD', period: 'month'}, {amount: 59.99, currency: 'USD', period: 'year'}],
    seen: 'diary.mhtml, account menu; ' + read(APPLE, FORTUNE)},
  {id: 'pro', name: 'Pro', about: 'For coaches and trainers who look after clients.', prices: null, seen: 'diary.mhtml, account menu; sharing.mhtml, Professionals',
    points: ['Follow the diaries of the people you coach', 'Clients connect with you from their Sharing page', 'Clients can stay on Basic']}
];
const f = (name, basic, gold, here, seen) => ({name, basic, gold, pro: null, here, seen});
export const FEATURES = [
  ['Diary', [
    f('Food diary with up to 94 nutrients', true, true, '/diary', 'diary.mhtml'),
    f('Barcode scanning', true, true, {instead: 'Find the product by its brand and name instead.'}, read(APPLE, PLAY, FORTUNE, FEAST)),
    f('Logging by photo or voice', false, true, {instead: 'Type the name of the food instead.'}, read(APPLE, PLAY, FORTUNE, FEAST)),
    f('Exercise, water, notes and body readings', true, true, '/diary', 'diary.mhtml; ' + read(APPLE, PLAY, FORTUNE, FEAST)),
    f('Your own foods and recipes', true, true, '/foods/recipes', 'custom-foods.mhtml, recipes.mhtml'),
    f('Recipes from a web page', false, true, {instead: 'Paste the text of the recipe instead.'}, 'recipes.mhtml, card; ' + read(APPLE, PLAY, FEAST)),
    f('Custom meals', true, true, '/foods/meals', read(APPLE, FEAST)),
    f('Repeat items', false, true, '/foods/repeat', read(APPLE, FEAST)),
    f('The time of day on each entry', false, true, '/diary?add=food', 'add-food.mhtml, lock; ' + read(FEAST)),
    f('Fasting', false, true, '/more/fasting', read(APPLE, PLAY, FEAST))
  ]],
  ['Targets', [
    f('Energy, macro and nutrient targets', true, true, '/targets', 'targets.mhtml; ' + read(APPLE, PLAY, FORTUNE, FEAST)),
    f('A weight goal', true, true, '/targets', 'targets.mhtml'),
    f('Other targets for one day', false, true, '/diary', 'diary.mhtml, lock on the day’s targets'),
    f('Macro scheduler', false, true, '/more/macros', read(APPLE, PLAY, FEAST)),
    f('A weight plan that adjusts itself', false, true, '/dashboard?open=checkin', 'targets.mhtml, card')
  ]],
  ['Insight', [
    f('Score of all your targets', true, true, '/diary', 'diary.mhtml'),
    f('Scores by area, such as bone health', false, true, '/diary', 'diary.mhtml, card; ' + read(PLAY, FEAST)),
    f('A coach that answers questions about your diary', false, true, '/dashboard?open=coach', 'diary.mhtml, Dashboard card; ' + read(APPLE, PLAY)),
    f('Charts and reports of your own', false, true, '/trends/charts', read(PLAY, FEAST)),
    f('Print report', false, true, '/trends/print', read(PLAY, FEAST)),
    f('Snapshots', null, null, '/trends/snapshots', null),
    f('Suggest Food and Ask the Oracle', false, true, '/foods/finder', read(FORTUNE))
  ]],
  ['You and others', [
    f('Body measures of your own', false, true, '/diary?add=biometric', 'biometrics.mhtml, card; ' + read(FEAST)),
    f('Sharing with a professional', true, true, '/more/sharing', 'sharing.mhtml'),
    f('Friends who see your recipes', false, true, {instead: 'Pass a recipe on as text instead.'}, 'sharing.mhtml, card'),
    f('Readings from a watch or a scale', null, null, {instead: 'Type in what the device shows.'}, null),
    f('No adverts', false, true, {text: 'None here either'}, 'diary.mhtml, Dashboard card; ' + read(APPLE, PLAY, FORTUNE, FEAST))
  ]]
];

// "$10.99 a month", one for each way of paying a plan.
const PERIOD = {month: 'a month', year: 'a year'};
const money = p => new Intl.NumberFormat('en-US', {style: 'currency', currency: p.currency, minimumFractionDigits: Number.isInteger(p.amount) ? 0 : 2}).format(p.amount);
export const pricesOf = plan => (plan.prices || []).map(p => ({amount: money(p), period: PERIOD[p.period]}));
// "Gold costs $10.99 a month or $59.99 a year."
export const costText = id => { const plan = PLANS.find(p => p.id === id), ways = pricesOf(plan); return ways.length ? plan.name + ' costs ' + ways.map(w => w.amount + ' ' + w.period).join(' or ') + '.' : null; };
