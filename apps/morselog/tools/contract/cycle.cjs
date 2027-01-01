'use strict';
// Tool contract of the menstrual cycle. See tools/contract/README.md.
module.exports = ({P, tool}) => {
  const {id, date, bool, int, nullable, oneOfValues, obj, arr} = P;
  const phase = nullable(oneOfValues('period', 'follicular', 'luteal'));
  const period = obj({id, start: date, end: nullable(date), days: nullable(int(1))}), settings = {tracking: bool, length_days: int(1), period_days: int(1)};
  tool('cycle.get', true,
    'Read the menstrual cycle on a date (default: today): the day of the cycle, its phase (period, follicular, or luteal: the last 14 days before the next period) and when the next period may start, worked out from the periods recorded, with those periods, the latest first. The lengths are the average of the last six cycles once three periods are known, and the entered ones until then. day and phase are null before the first period, more than a week after a period was due, and in a pregnancy. It is an estimate, not contraception or medical advice. The diary shows it only while `tracking` is on.',
    {date}, {date, ...settings, usual: obj({length_days: int(1), period_days: int(1), cycles: int(0)}), day: nullable(int(1)), phase, next_period: nullable(date), periods: arr(period, 500), total: int(0)}, []);
  tool('cycle.log', false, 'Record a period by its first day and, once it is over, its last day. Neither can be later than today, a period lasts at most 15 days, and two periods begin at least 10 days apart (invalid_state).',
    {start: date, end: date}, {period}, ['start']);
  tool('cycle.update', false, 'Correct the first or the last day of a period; `end` null means that it is not over yet. The rules of cycle.log apply.', {period_id: id, start: date, end: nullable(date)}, {period}, ['period_id']);
  tool('cycle.delete', false, 'Delete a recorded period. The removed period is returned.', {period_id: id}, {period}, ['period_id']);
  tool('cycle.set', false, 'Turn cycle tracking on or off, and enter the usual length of a cycle (15 to 60 days) and of a period (1 to 15 days). Turning it off keeps the recorded periods.', settings, {cycle: obj(settings)}, []);
  return {events: [], views: {cycleView: nullable(obj({day: nullable(int(1)), phase})), cyclePhase: phase}};
};
