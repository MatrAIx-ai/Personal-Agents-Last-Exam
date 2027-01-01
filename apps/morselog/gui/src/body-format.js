// How the body pages write weights, lengths, macros and the choices of the profile.
import {num, grouped, listed} from './format.js';

const KG_PER = {kg: 1, lb: 0.45359237, st: 6.35029318}, CM_PER_IN = 2.54;
export const MASS_CHOICES = [['g', 'kg, cm, °C'], ['oz', 'lb, in, °F'], ['st', 'stone, cm, °C']];
export const massUnit = units => ({oz: 'lb', st: 'st'}[units.mass] || 'kg');
// A tenth of a stone is more than half a kilogram, so stone takes one more decimal.
export const massDigits = (unit, digits = 1) => (unit === 'st' ? digits + 1 : digits);
export const fromKg = (kg, unit) => kg / KG_PER[unit];
export const toKg = (value, unit) => value * KG_PER[unit];
export const massText = (kg, units, digits = 1) => num(fromKg(kg, massUnit(units)), massDigits(massUnit(units), digits)) + ' ' + massUnit(units);
export function feetInches(cm) {
  const inches = Math.round(cm / CM_PER_IN);
  return [Math.floor(inches / 12), inches % 12];
}
export const fromFeet = (feet, inches) => Number(((feet * 12 + inches) * CM_PER_IN).toFixed(1));

export const KCAL = {protein: 4, carbs: 4, fat: 9};
export const MACROS = [['protein', 'Protein', 'dot-protein'], ['carbs', 'Carbs', 'dot-carbs'], ['fat', 'Fat', 'dot-fat']];
export const carbsName = settings => (settings.carbs === 'net' ? 'Net Carbs' : 'Carbs');
export const macroLabel = (id, settings) => (id === 'carbs' ? carbsName(settings) : MACROS.find(m => m[0] === id)[1]);
export const macrosText = m => (m.mode === 'percent' ? m.protein + '% protein, ' + m.carbs + '% carbs, ' + m.fat + '% fat'
  : grouped(m.protein) + ' g protein, ' + grouped(m.carbs) + ' g carbs, ' + grouped(m.fat) + ' g fat');
// Keeps the meaning of a macro split when its measure changes in a form: shares of the energy become the grams they stand for,
// and grams their shares. `mode` is the select ('percent', 'grams'; anything else leaves the numbers alone), energy() the
// energy target in kcal, or 0 when it is not known. Going back without a change gives the first numbers again.
export function keepSplit(mode, inputs, energy) {
  const ids = MACROS.map(([id]) => id), read = () => ids.map(id => inputs[id].value), write = list => ids.forEach((id, i) => { inputs[id].value = list[i]; });
  const text = x => String(Number(x.toFixed(1)));
  let from = mode.value, before = null;
  mode.addEventListener('input', () => {
    const to = mode.value, kcal = energy(), now = read(), full = now.every(v => v !== ''), sum = kinds => ids.reduce((a, id, i) => a + Number(now[i]) * (kinds ? KCAL[id] : 1), 0);
    if (to === from || !['percent', 'grams'].includes(to)) return;
    let next;
    if (before && before.mode === to && before.kcal === kcal && before.shown.join() === now.join()) next = before.given;
    else if (from === 'percent') next = full && Math.abs(sum() - 100) > 0.5 ? now : now.map((v, i) => (v === '' || !kcal ? '' : text(kcal * v / 100 / KCAL[ids[i]])));   // three numbers that are no split were meant as grams
    else if (from === 'grams') { const all = kcal || (full ? sum(true) : 0); next = now.map((v, i) => (v === '' || !all ? '' : text(v * KCAL[ids[i]] / all * 100))); }
    else next = now;
    before = {mode: from, kcal, given: now, shown: next};
    from = to;
    write(next);
  });
}
export const signed = kcal => (kcal > 0 ? '+' : kcal < 0 ? '−' : '') + grouped(Math.abs(kcal)) + ' kcal';

// [setting, name, what it means, share of the BMR]; the shares are the App's (src/profile.cjs BASELINE).
export const BASELINES = [
  ['none', 'None', 'Count only the energy of a body at rest and what you log.', 0],
  ['sedentary', 'Sedentary', 'A desk job, driving, and little walking.', 0.2],
  ['light', 'Lightly active', 'Standing or walking for part of the day.', 0.375],
  ['moderate', 'Moderately active', 'On the move for much of the day.', 0.55],
  ['very', 'Very active', 'Physical work, or hard training on most days.', 0.725]
];
export const baselineName = id => BASELINES.find(b => b[0] === id)[1];
export const WEEKDAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
export const weekdayName = id => WEEKDAYS.find(d => d[0] === id)[1];
export const planText = plan => (plan.source === 'day' ? 'the template “' + plan.name + '”, chosen for this day' : 'the template “' + plan.name + '” in your weekly schedule');
// The devices whose readings are in the diary (`devices` of dashboard.get, targets.overview and account.get), in one sentence.
export const devicesText = devices => (!devices.length ? 'No device has sent a reading to this diary yet.'
  : (devices.length === 1 ? 'One device has' : devices.length + ' devices have') + ' sent readings to this diary: ' + listed(devices.map(d => d.label)) + '.');
