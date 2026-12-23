// How the body pages write weights, lengths, macros and the choices of the profile.
import {num, grouped} from './format.js';

const KG_PER_LB = 0.45359237, CM_PER_IN = 2.54;
export const massUnit = units => (units.mass === 'oz' ? 'lb' : 'kg');
export const fromKg = (kg, unit) => (unit === 'lb' ? kg / KG_PER_LB : kg);
export const toKg = (value, unit) => (unit === 'lb' ? value * KG_PER_LB : value);
export const massText = (kg, units, digits = 1) => num(fromKg(kg, massUnit(units)), digits) + ' ' + massUnit(units);
export function feetInches(cm) {
  const inches = Math.round(cm / CM_PER_IN);
  return [Math.floor(inches / 12), inches % 12];
}
export const fromFeet = (feet, inches) => Number(((feet * 12 + inches) * CM_PER_IN).toFixed(1));

export const KCAL = {protein: 4, carbs: 4, fat: 9};
export const MACROS = [['protein', 'Protein', 'dot-blue'], ['carbs', 'Carbs', 'dot-teal'], ['fat', 'Fat', 'dot-pink']];
export const carbsName = settings => (settings.carbs === 'net' ? 'Net Carbs' : 'Carbs');
export const macroLabel = (id, settings) => (id === 'carbs' ? carbsName(settings) : MACROS.find(m => m[0] === id)[1]);
export const macrosText = m => (m.mode === 'percent' ? m.protein + '% protein, ' + m.carbs + '% carbs, ' + m.fat + '% fat'
  : grouped(m.protein) + ' g protein, ' + grouped(m.carbs) + ' g carbs, ' + grouped(m.fat) + ' g fat');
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
