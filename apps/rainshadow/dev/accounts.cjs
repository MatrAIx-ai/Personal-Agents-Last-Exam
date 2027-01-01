'use strict';
// Authoring-time data, never read by the App or the host: ten invented people, one in each of the ten standard cities, and
// what each of them did in Rainshadow in 2025 and 2026. The people, their plans and their labels are made up; the places
// are forecast points of the city's forecast office. dev/dataset.cjs replays these steps with the real forecasts and
// alerts at their own times, through the App's own functions, so every notice, watch status and activity row follows from
// them. Maya, the eleventh account, has her own script (dev/history.cjs, dev/dataset.cjs).
const { localToInstant, addDays, isoAt } = require('../src/util.cjs');

// ---- dates of plans ------------------------------------------------------------------------------------------------------
// A list of dates is written short: "2025-03/2" is the second of the plan's weekday in March 2025, "2025-07-04" a date.
// After it, "x" cancels the plan the evening before, "+1" moves it a day later, "@09-12" to other hours of the day.
const nth = (month, weekday, n) => {
  const [y, m] = month.split('-').map(Number), first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return new Date(Date.UTC(y, m - 1, 1 + ((weekday - first + 7) % 7) + 7 * (n - 1))).toISOString().slice(0, 10);
};
function datesOf(plan) {
  return plan.dates.trim().split(/\s+/).map(token => {
    const m = /^(\d{4}-\d{2})(?:\/(\d)|-(\d{2}))(x|\+1|@\d{2}-\d{2})?$/.exec(token);
    if (!m) throw Error('Cannot read the date ' + token + ' of ' + plan.label);
    const date = m[3] ? m[1] + '-' + m[3] : nth(m[1], plan.weekday, +m[2]);
    return { date, change: m[4] ?? null };
  });
}
const SUN = 0, MON = 1, TUE = 2, THU = 4, FRI = 5, SAT = 6;
const pop = value => ({ variable: 'pop', value }), gust = value => ({ variable: 'wind_gust', value, unit: 'mph' }), hot = value => ({ variable: 'temp', value, unit: 'F' }), cold = value => ({ variable: 'temp', op: 'lte', value, unit: 'F' });
const alert = (category, min_severity = 'moderate') => ({ variable: 'alert', category, min_severity });

const PEOPLE = {
  'new-york': {
    city: 'New York', state: 'NY', office: 'OKX', main: 'pl-central-park', id: 'nadia', name: 'Nadia Rahman', opened: '2025-01-03 08:41',
    saved: [['pl-central-park', 'Home', '2025-01-03 08:44'], ['pl-jfk-airport', 'JFK pickups', '2025-01-03 08:47', { categories: ['winter', 'wind', 'storm'], min_severity: 'severe' }],
      ['pl-new-haven', 'Mom and Dad', '2025-02-02 19:12', { categories: ['winter', 'flood', 'wind'], min_severity: 'severe' }], ['pl-laguardia-airport', 'Randall\'s Island games', '2025-03-25 21:05', { categories: ['storm', 'wind'], min_severity: 'severe' }]],
    settings: [['2025-01-03 08:50', { quiet_hours: { enabled: true, start: '22:30', end: '06:30' } }], ['2025-01-03 08:51', { email_notices: true }], ['2026-03-02 21:40', { quiet_hours: { start: '22:00' } }]],
    rules: [['2025-11-08 09:15', 'pl-laguardia-airport', { alert_rule: { paused: true } }], ['2026-03-28 10:02', 'pl-laguardia-airport', { alert_rule: { paused: false } }], ['2026-01-24 20:31', 'pl-new-haven', { alert_rule: { min_severity: 'moderate' } }]],
    acknowledges: { categories: ['winter', 'flood', 'temperature', 'wind'], share: 0.6 },
    plans: [
      { label: 'Long run in the park', place: 'pl-central-park', weekday: SAT, hours: '07-10', lead: 3, at: '20:15', conditions: [pop(50), cold(18), gust(35)], dates: '2025-01/3 2025-02/1 2025-03/2 2025-04/3 2025-05/2x 2025-06/1 2025-09/2 2025-10/3 2025-11/3+1 2026-01/2 2026-02/3 2026-03/1 2026-04/2 2026-05/3 2026-09/1 2026-10/2@08-11 2026-11/2 2026-12/2' },
      { label: 'Soccer on Randall\'s Island', place: 'pl-laguardia-airport', weekday: SUN, hours: '09-13', lead: 4, at: '21:10', conditions: [pop(60), alert('storm')], dates: '2025-04/1 2025-04/4 2025-05/1 2025-05/3 2025-06/2 2025-09/3 2025-10/1 2025-10/4x 2026-04/2 2026-05/1 2026-05/2 2026-06/1 2026-09/2 2026-10/1 2026-11/1' },
      { label: 'JFK pickup', place: 'pl-jfk-airport', hours: '16-21', lead: 5, at: '12:35', conditions: [gust(40), alert('winter', 'severe'), alert('storm', 'severe')], dates: '2025-01-19 2025-03-28 2025-06-27 2025-08-30 2025-11-26 2025-12-23@14-19 2026-02-14 2026-05-22 2026-07-03 2026-11-25 2026-12-22' },
      { label: 'Drive to New Haven', place: 'pl-new-haven', hours: '09-13', lead: 3, at: '19:40', conditions: [alert('winter'), pop(70)], dates: '2025-02-08 2025-04-20 2025-05-11 2025-11-27 2025-12-24 2026-02-21+1 2026-04-05 2026-05-10 2026-11-26 2026-12-24' },
      { label: 'Fireworks on the river', place: 'pl-laguardia-airport', hours: '19-23', lead: 5, at: '18:20', conditions: [pop(40), alert('storm')], dates: '2025-07-04 2026-07-04' },
      { label: 'New Year\'s Day walk', place: 'pl-central-park', hours: '10-14', lead: 3, at: '20:05', conditions: [pop(50), cold(20)], dates: '2026-01-01 2027-01-01' },
    ],
  },
  'los-angeles': {
    city: 'Los Angeles', state: 'CA', office: 'LOX', main: 'pl-downtown-los-angeles', id: 'marcus', name: 'Marcus Delgado', opened: '2025-01-04 10:22',
    saved: [['pl-downtown-los-angeles', 'Downtown sets', '2025-01-04 10:25'], ['pl-lancaster-airport', 'Desert shoots', '2025-01-04 10:31', { categories: ['wind', 'temperature', 'winter'], min_severity: 'moderate' }],
      ['pl-long-beach-airport', 'Ines in Long Beach', '2025-03-02 16:48', { categories: ['flood', 'storm', 'fire'], min_severity: 'severe' }], ['pl-santa-barbara', 'Santa Barbara rental', '2025-03-16 09:55', { categories: ['fire', 'flood', 'wind'], min_severity: 'severe' }]],
    settings: [['2025-01-04 10:34', { quiet_hours: { enabled: true, start: '23:00', end: '05:30' } }], ['2025-06-08 21:12', { email_notices: true }], ['2026-01-11 11:03', { email_notices: false }]],
    rules: [['2025-01-08 07:12', 'pl-downtown-los-angeles', { alert_rule: { min_severity: 'minor' } }], ['2025-02-15 12:20', 'pl-downtown-los-angeles', { alert_rule: { min_severity: 'moderate' } }], ['2026-06-01 08:44', 'pl-lancaster-airport', { label: 'Desert shoots (Lancaster)' }]],
    acknowledges: { categories: ['fire', 'wind', 'temperature', 'flood'], share: 0.65 },
    plans: [
      { label: 'Desert shoot', place: 'pl-lancaster-airport', hours: '06-18', lead: 5, at: '17:45', conditions: [gust(35), hot(100)], dates: '2025-02-11 2025-03-18 2025-04-22x 2025-05-20 2025-06-17 2025-09-16 2025-10-21+1 2026-01-27 2026-03-10 2026-04-14 2026-05-12 2026-06-23 2026-09-22 2026-10-13 2026-12-08' },
      { label: 'Rooftop scenes', place: 'pl-downtown-los-angeles', hours: '15-21', lead: 4, at: '18:30', conditions: [pop(30), gust(30), hot(95)], dates: '2025-01-14 2025-02-25 2025-04-08 2025-07-22 2025-08-19 2025-11-12@14-20 2026-02-03 2026-03-24 2026-05-05 2026-07-14 2026-08-25x 2026-11-17' },
      { label: 'Beach day with Ines', place: 'pl-long-beach-airport', weekday: SUN, hours: '11-16', lead: 2, at: '20:50', conditions: [cold(66), gust(25), pop(20)], dates: '2025-05/3 2025-06/4 2025-07/2 2025-08/3 2025-09/1 2026-05/4 2026-06/2 2026-07/3 2026-08/1 2026-09/2' },
      { label: 'Santa Barbara weekend', place: 'pl-santa-barbara', weekday: SAT, hours: '09-18', lead: 4, at: '21:25', conditions: [pop(40), alert('any')], dates: '2025-03/4 2025-06/1 2025-10/2 2026-03/3 2026-10/1 2026-12/3' },
      { label: 'Fourth of July on the roof', place: 'pl-downtown-los-angeles', hours: '18-23', lead: 5, at: '12:10', conditions: [gust(25), alert('fire')], dates: '2025-07-04 2026-07-04' },
      { label: 'New Year\'s sunrise shoot', place: 'pl-downtown-los-angeles', hours: '05-09', lead: 3, at: '17:15', conditions: [pop(30), cold(42)], dates: '2026-01-02 2027-01-02' },
    ],
  },
  chicago: {
    city: 'Chicago', state: 'IL', office: 'LOT', main: 'pl-chicago-ohare-international-airport', id: 'owen', name: 'Owen Kowalski', opened: '2025-01-02 19:05',
    saved: [['pl-chicago-ohare-international-airport', 'O\'Hare', '2025-01-02 19:08', { min_severity: 'moderate' }], ['pl-chicago-midway-airport', 'Home', '2025-01-02 19:11', { categories: ['flood', 'storm', 'winter', 'wind', 'temperature'], min_severity: 'severe' }],
      ['pl-joliet', 'Mom\'s place', '2025-01-12 14:27', { categories: ['winter', 'storm'], min_severity: 'severe' }], ['pl-waukegan', 'The boat', '2025-05-18 10:36', { categories: ['storm', 'wind'], min_severity: 'moderate' }]],
    settings: [['2025-01-02 19:14', { email_notices: true }], ['2025-01-05 22:51', { quiet_hours: { enabled: true, start: '22:00', end: '06:00' } }], ['2025-10-26 17:22', { quiet_hours: { enabled: false } }], ['2025-12-07 21:36', { quiet_hours: { enabled: true, start: '22:30' } }]],
    rules: [['2025-10-19 16:02', 'pl-waukegan', { alert_rule: { paused: true } }], ['2026-05-10 11:44', 'pl-waukegan', { alert_rule: { paused: false } }]],
    acknowledges: { categories: ['winter', 'storm', 'temperature'], share: 0.5 },
    plans: [
      { label: 'Bike to work', place: 'pl-chicago-midway-airport', weekday: MON, hours: '06-09', lead: 2, at: '19:30', conditions: [pop(50), cold(15), gust(35)], dates: '2025-03/2 2025-04/1 2025-04/3 2025-05/2 2025-06/3 2025-07/2 2025-08/4x 2025-09/2 2025-10/1 2025-10/4 2025-11/2 2026-03/3 2026-04/2 2026-05/1 2026-06/2 2026-07/3 2026-09/2 2026-10/2 2026-11/1' },
      { label: 'Flight out of O\'Hare', place: 'pl-chicago-ohare-international-airport', hours: '05-11', lead: 4, at: '18:05', conditions: [gust(45), alert('winter', 'severe'), alert('storm', 'severe')], dates: '2025-01-24 2025-02-14 2025-04-17 2025-06-12 2025-08-07 2025-12-19 2026-02-20 2026-03-27@08-13 2026-06-25 2026-08-13 2026-11-24' },
      { label: 'Sailing at Waukegan', place: 'pl-waukegan', weekday: SAT, hours: '10-17', lead: 3, at: '20:20', conditions: [gust(30), pop(50), alert('storm')], dates: '2025-06/1 2025-06/3 2025-07/2 2025-08/1 2025-08/4 2025-09/2 2026-06/1 2026-06/4+1 2026-07/2 2026-08/2 2026-09/1' },
      { label: 'Sunday dinner in Joliet', place: 'pl-joliet', weekday: SUN, hours: '15-20', lead: 3, at: '21:00', conditions: [alert('winter'), cold(5)], dates: '2025-01/3 2025-02/2 2025-03/1 2025-11/3 2025-12/2 2026-01/2 2026-02/1x 2026-03/2 2026-11/4 2026-12/1' },
      { label: 'Fourth of July at the harbor', place: 'pl-waukegan', hours: '14-22', lead: 5, at: '20:40', conditions: [pop(50), alert('storm')], dates: '2025-07-04 2026-07-04' },
      { label: 'New Year\'s Eve downtown', place: 'pl-chicago-midway-airport', hours: '20-24', lead: 3, at: '18:50', conditions: [cold(10), alert('winter')], dates: '2025-12-31 2026-12-31' },
      { label: 'New Year\'s Day at Mom\'s', place: 'pl-joliet', hours: '12-18', lead: 3, at: '21:15', conditions: [alert('winter'), cold(5)], dates: '2026-01-01 2027-01-01' },
    ],
  },
  houston: {
    city: 'Houston', state: 'TX', office: 'HGX', main: 'pl-houston-intercontinental', id: 'thuy', name: 'Thuy Pham', opened: '2025-01-06 06:48',
    saved: [['pl-houston-intercontinental', 'The shop', '2025-01-06 06:52'], ['pl-galveston', 'Galveston jobs', '2025-01-06 06:55', { categories: ['wind', 'storm', 'flood', 'fire'], min_severity: 'severe' }],
      ['pl-college-station', 'Linh at school', '2025-08-10 20:14', { categories: ['storm', 'flood', 'winter', 'temperature'], min_severity: 'severe' }]],
    settings: [['2025-01-06 06:58', { quiet_hours: { enabled: true, start: '21:30', end: '05:00' } }], ['2025-05-31 19:07', { email_notices: true }]],
    rules: [['2025-06-02 05:40', 'pl-galveston', { alert_rule: { min_severity: 'moderate' } }], ['2025-12-01 18:18', 'pl-galveston', { alert_rule: { min_severity: 'severe' } }], ['2026-06-01 05:36', 'pl-galveston', { alert_rule: { min_severity: 'moderate' } }]],
    acknowledges: { categories: ['flood', 'storm', 'temperature', 'wind', 'winter'], share: 0.55 },
    plans: [
      { label: 'Roof tear-off', place: 'pl-houston-intercontinental', hours: '07-17', lead: 4, at: '18:40', conditions: [pop(40), gust(30), hot(98)], dates: '2025-01-15 2025-02-19 2025-03-12 2025-04-16 2025-05-14 2025-06-11+1 2025-07-16 2025-08-13 2025-09-10 2025-10-15 2025-11-12 2025-12-10x 2026-01-21 2026-02-18 2026-03-11 2026-04-15 2026-05-13 2026-06-10 2026-07-15 2026-08-12 2026-09-16+1 2026-10-14 2026-11-18 2026-12-16' },
      { label: 'Gutters in Galveston', place: 'pl-galveston', hours: '08-16', lead: 3, at: '19:20', conditions: [gust(30), pop(50)], dates: '2025-03-26 2025-05-28 2025-07-30 2025-09-24 2025-11-19 2026-03-25 2026-05-27x 2026-07-29 2026-09-23 2026-11-11' },
      { label: 'Drive to College Station', place: 'pl-college-station', hours: '14-19', lead: 3, at: '20:30', conditions: [alert('flood'), alert('storm', 'severe'), pop(70)], dates: '2025-08-22 2025-10-17 2025-11-14 2025-12-12 2026-01-16 2026-03-06 2026-05-08 2026-08-21 2026-10-09 2026-12-11' },
      { label: 'Holiday roof patch', place: 'pl-houston-intercontinental', hours: '08-13', lead: 4, at: '18:15', conditions: [pop(30), gust(30)], dates: '2025-07-03 2026-01-03 2026-07-03 2027-01-02' },
    ],
  },
  phoenix: {
    city: 'Phoenix', state: 'AZ', office: 'PSR', main: 'pl-phoenix', id: 'elena', name: 'Elena Vargas', opened: '2025-01-07 05:31',
    saved: [['pl-phoenix', 'Yard and crews', '2025-01-07 05:34'], ['pl-scottsdale', 'Golf course contract', '2025-01-07 05:38', { categories: ['temperature', 'wind', 'storm', 'flood'], min_severity: 'severe' }],
      ['pl-casa-grande', 'Nursery', '2025-02-20 12:46', { categories: ['wind', 'storm'], min_severity: 'moderate' }], ['pl-yuma', 'Abuelos', '2025-04-13 18:22', { categories: ['temperature'], min_severity: 'severe' }]],
    settings: [['2025-01-07 05:41', { quiet_hours: { enabled: true, start: '20:30', end: '04:00' } }], ['2025-05-04 19:50', { email_notices: true }], ['2025-11-02 18:36', { email_notices: false }], ['2026-05-03 19:12', { email_notices: true }]],
    rules: [['2025-05-12 05:05', 'pl-phoenix', { alert_rule: { categories: ['temperature', 'wind', 'storm', 'flood', 'fire'] } }], ['2026-04-20 05:12', 'pl-scottsdale', { alert_rule: { min_severity: 'moderate' } }]],
    acknowledges: { categories: ['temperature', 'wind', 'storm'], share: 0.7 },
    plans: [
      { label: 'Crew start, north route', place: 'pl-phoenix', hours: '05-13', lead: 3, at: '18:25', conditions: [hot(105), alert('temperature', 'severe')], dates: '2025-05-20 2025-06-10 2025-06-24 2025-07-08 2025-07-22 2025-08-05@04-10 2025-08-19 2025-09-09 2026-05-19 2026-06-09 2026-06-23 2026-07-07 2026-07-21@04-10 2026-08-04 2026-08-18 2026-09-08' },
      { label: 'Golf course cleanup', place: 'pl-scottsdale', hours: '06-14', lead: 4, at: '19:05', conditions: [gust(30), pop(40)], dates: '2025-02-25 2025-03-11 2025-10-07 2025-10-14x 2026-02-24 2026-03-10 2026-10-06 2026-10-13' },
      { label: 'Nursery run', place: 'pl-casa-grande', weekday: THU, hours: '08-12', lead: 3, at: '18:55', conditions: [gust(35), alert('wind')], dates: '2025-03/3 2025-04/4 2025-07/3 2025-09/4 2025-11/1 2026-01/3 2026-03/3 2026-04/4 2026-07/3 2026-09/4+1 2026-11/1 2026-12/1' },
      { label: 'Weekend in Yuma', place: 'pl-yuma', weekday: SAT, hours: '09-18', lead: 5, at: '20:05', conditions: [hot(95), gust(35)], dates: '2025-04/3 2025-11/4 2025-12/4 2026-02/2 2026-04/1 2026-11/3 2026-12/4' },
      { label: 'Fourth of July carne asada', place: 'pl-phoenix', hours: '17-22', lead: 5, at: '18:10', conditions: [hot(110), alert('storm'), alert('wind')], dates: '2025-07-04 2026-07-04' },
      { label: 'New Year\'s irrigation check', place: 'pl-scottsdale', hours: '07-11', lead: 4, at: '19:35', conditions: [cold(34), pop(40)], dates: '2026-01-02 2027-01-02' },
    ],
  },
  philadelphia: {
    city: 'Philadelphia', state: 'PA', office: 'PHI', main: 'pl-philadelphia', id: 'jerome', name: 'Jerome Whitfield', opened: '2025-01-05 20:18',
    saved: [['pl-philadelphia', 'Home field', '2025-01-05 20:21'], ['pl-allentown', 'Andre\'s house', '2025-01-05 20:26', { categories: ['winter', 'flood'], min_severity: 'severe' }],
      ['pl-trenton', 'Away games', '2025-04-09 21:33', { categories: ['storm'], min_severity: 'severe' }], ['pl-atlantic-city', 'Shore house', '2025-05-26 09:17', { categories: ['flood', 'wind', 'storm'], min_severity: 'severe' }]],
    settings: [['2025-01-05 20:29', { quiet_hours: { enabled: true, start: '23:00', end: '07:00' } }], ['2025-04-06 13:45', { email_notices: true }]],
    rules: [['2025-07-01 12:09', 'pl-trenton', { alert_rule: { paused: true } }], ['2026-03-30 21:02', 'pl-trenton', { alert_rule: { paused: false } }], ['2026-07-06 21:18', 'pl-trenton', { alert_rule: { paused: true } }], ['2025-10-13 08:22', 'pl-philadelphia', { alert_rule: { categories: ['flood', 'storm', 'winter', 'wind', 'temperature'] } }]],
    acknowledges: { categories: ['storm', 'winter', 'temperature'], share: 0.5 },
    plans: [
      { label: 'Home game', place: 'pl-philadelphia', weekday: SAT, hours: '10-14', lead: 4, at: '20:35', conditions: [pop(50), alert('storm')], dates: '2025-04/2 2025-04/4 2025-05/2 2025-05/4+1 2025-06/2 2026-04/1 2026-04/3 2026-05/2 2026-05/4 2026-06/1' },
      { label: 'Away game in Trenton', place: 'pl-trenton', weekday: SUN, hours: '12-16', lead: 4, at: '21:15', conditions: [pop(50), alert('storm')], dates: '2025-04/3 2025-05/1 2025-06/1x 2026-04/4 2026-05/3 2026-06/2' },
      { label: 'Shore house weekend', place: 'pl-atlantic-city', weekday: SAT, hours: '09-18', lead: 3, at: '19:55', conditions: [pop(50), gust(30), alert('flood')], dates: '2025-06/4 2025-07/4 2025-08/2 2025-08/5 2025-09/3 2026-06/3 2026-07/2 2026-08/1 2026-08/4 2026-09/2' },
      { label: 'Drive to Allentown', place: 'pl-allentown', weekday: SUN, hours: '10-15', lead: 3, at: '20:10', conditions: [alert('winter'), cold(18)], dates: '2025-01/3 2025-02/3 2025-11/4 2025-12/3 2026-01/4x 2026-02/2 2026-03/1 2026-11/4 2026-12/3' },
      { label: 'Fall tryouts', place: 'pl-philadelphia', weekday: SAT, hours: '09-12', lead: 3, at: '21:05', conditions: [pop(60)], dates: '2025-09/1 2025-10/2 2026-09/1 2026-10/1' },
      { label: 'Fourth of July doubleheader', place: 'pl-philadelphia', hours: '11-17', lead: 5, at: '20:45', conditions: [hot(95), pop(40), alert('storm')], dates: '2025-07-04 2026-07-04' },
      { label: 'New Year\'s Day parade', place: 'pl-philadelphia', hours: '09-15', lead: 4, at: '20:25', conditions: [pop(50), gust(35), cold(25)], dates: '2026-01-01 2027-01-01' },
    ],
  },
  'san-antonio': {
    city: 'San Antonio', state: 'TX', office: 'EWX', main: 'pl-san-antonio', id: 'carla', name: 'Carla Treviño', opened: '2025-01-08 09:26',
    saved: [['pl-san-antonio', 'Office and courtyard', '2025-01-08 09:29'], ['pl-austin-bergstrom', 'Austin flights', '2025-01-08 09:36', { categories: ['storm', 'winter', 'flood'], min_severity: 'severe' }],
      ['pl-new-braunfels-airport', 'River venue', '2025-04-01 11:48', { categories: ['flood', 'storm'], min_severity: 'moderate' }], ['pl-san-marcos-airport', 'San Marcos hall', '2025-09-02 10:14', { categories: ['flood', 'storm'], min_severity: 'severe' }]],
    settings: [['2025-01-08 09:40', { email_notices: true }], ['2025-01-08 09:41', { quiet_hours: { enabled: true, start: '22:00', end: '07:30' } }], ['2026-02-02 12:25', { quiet_hours: { end: '07:00' } }]],
    rules: [['2025-07-07 08:30', 'pl-new-braunfels-airport', { alert_rule: { categories: ['flood'], min_severity: 'minor' } }], ['2025-10-01 15:20', 'pl-new-braunfels-airport', { alert_rule: { categories: ['flood', 'storm'], min_severity: 'moderate' } }]],
    acknowledges: { categories: ['flood', 'storm', 'temperature', 'winter'], share: 0.65 },
    plans: [
      { label: 'Courtyard wedding', place: 'pl-san-antonio', weekday: SAT, hours: '16-22', lead: 5, at: '17:10', conditions: [pop(30), gust(25), hot(97)], dates: '2025-03/3 2025-04/2 2025-05/3 2025-06/1 2025-10/2 2025-10/4 2025-11/2@15-21 2026-03/2 2026-04/3 2026-05/2 2026-06/2 2026-10/1 2026-10/4x 2026-11/1' },
      { label: 'River venue rehearsal', place: 'pl-new-braunfels-airport', weekday: FRI, hours: '15-22', lead: 4, at: '18:35', conditions: [alert('flood'), pop(40)], dates: '2025-04/4 2025-05/2 2025-06/3 2025-09/3 2026-04/2 2026-05/4 2026-06/3+1 2026-09/4' },
      { label: 'San Marcos site visit', place: 'pl-san-marcos-airport', weekday: TUE, hours: '10-15', lead: 3, at: '16:50', conditions: [pop(50), hot(100)], dates: '2025-09/3 2025-11/1 2026-02/2 2026-04/3 2026-07/2 2026-08/3 2026-11/2 2026-12/1' },
      { label: 'Flight from Austin', place: 'pl-austin-bergstrom', hours: '06-11', lead: 4, at: '20:55', conditions: [alert('storm', 'severe'), alert('winter'), gust(40)], dates: '2025-02-06 2025-05-29 2025-09-04 2025-12-20 2026-03-13 2026-06-18 2026-10-08 2026-12-21' },
      { label: 'Fourth of July reception', place: 'pl-san-antonio', hours: '17-23', lead: 6, at: '17:25', conditions: [pop(30), hot(98)], dates: '2025-07-05 2026-07-04' },
      { label: 'New Year\'s wedding', place: 'pl-san-antonio', hours: '15-22', lead: 5, at: '18:45', conditions: [pop(30), cold(45), gust(25)], dates: '2026-01-03 2027-01-02' },
    ],
  },
  'san-diego': {
    city: 'San Diego', state: 'CA', office: 'SGX', main: 'pl-san-diego', id: 'ben', name: 'Ben Nakamura', opened: '2025-01-10 12:14',
    saved: [['pl-san-diego', 'Harbor slip', '2025-01-10 12:17', { min_severity: 'moderate' }], ['pl-oceanside', 'Oceanside surf', '2025-01-10 12:21', { categories: ['flood', 'other'], min_severity: 'severe' }],
      ['pl-ramona', 'The horses', '2025-01-10 12:26', { categories: ['fire', 'temperature', 'wind'], min_severity: 'severe' }], ['pl-palm-springs', 'Palm Springs condo', '2025-02-09 17:41', { categories: ['temperature', 'wind'], min_severity: 'severe' }]],
    settings: [['2025-01-10 12:30', { quiet_hours: { enabled: true, start: '22:00', end: '05:00' } }], ['2025-09-14 18:33', { email_notices: true }]],
    rules: [['2025-02-01 15:05', 'pl-ramona', { alert_rule: { min_severity: 'moderate' } }], ['2026-01-17 13:26', 'pl-oceanside', { alert_rule: { paused: true } }], ['2026-08-01 07:44', 'pl-oceanside', { alert_rule: { paused: false } }]],
    acknowledges: { categories: ['fire', 'flood', 'temperature'], share: 0.55 },
    plans: [
      { label: 'Harbor sail', place: 'pl-san-diego', weekday: SAT, hours: '11-16', lead: 3, at: '19:15', conditions: [gust(25), pop(30)], dates: '2025-03/1 2025-04/1 2025-05/3 2025-06/2 2025-07/3 2025-08/2 2025-09/4 2025-10/3 2026-02/4 2026-04/2 2026-05/1x 2026-06/4 2026-08/3 2026-09/2 2026-10/2 2026-11/1' },
      { label: 'Dawn surf at Oceanside', place: 'pl-oceanside', weekday: SUN, hours: '05-09', lead: 2, at: '20:45', conditions: [alert('any', 'minor'), gust(20), pop(50)], dates: '2025-01/3 2025-02/2 2025-05/2 2025-08/3 2025-09/2 2025-11/1 2026-01/2 2026-08/2 2026-10/4 2026-12/1' },
      { label: 'Ride at Ramona', place: 'pl-ramona', weekday: SAT, hours: '08-14', lead: 4, at: '21:20', conditions: [alert('fire'), hot(98), gust(35)], dates: '2025-01/4 2025-06/4 2025-08/4 2025-09/1 2025-10/1 2025-11/3 2026-05/4 2026-07/4 2026-09/1+1 2026-10/1 2026-10/4 2026-12/1' },
      { label: 'Palm Springs weekend', place: 'pl-palm-springs', weekday: SAT, hours: '09-18', lead: 4, at: '20:00', conditions: [gust(40), hot(105)], dates: '2025-02/3 2025-04/2 2025-11/4 2026-02/1 2026-03/2 2026-11/3' },
      { label: 'Fourth of July on the water', place: 'pl-san-diego', hours: '16-22', lead: 5, at: '18:55', conditions: [gust(25), alert('any')], dates: '2025-07-04 2026-07-04' },
      { label: 'New Year\'s Day sail', place: 'pl-san-diego', hours: '11-15', lead: 3, at: '19:25', conditions: [pop(40), gust(25), alert('any')], dates: '2026-01-01 2027-01-01' },
    ],
  },
  dallas: {
    city: 'Dallas', state: 'TX', office: 'FWD', main: 'pl-dallas-love-field', id: 'latoya', name: 'Latoya Simmons', opened: '2025-01-07 15:52',
    saved: [['pl-dallas-love-field', 'Bus depot', '2025-01-07 15:55'], ['pl-denton', 'North routes', '2025-01-07 15:58', { categories: ['winter', 'storm', 'flood'], min_severity: 'severe' }],
      ['pl-waco-airport', 'Dad in Waco', '2025-01-18 18:07', { categories: ['storm', 'winter', 'flood'], min_severity: 'severe' }], ['pl-dfw-airport', 'DFW pickups', '2025-05-12 12:39', { categories: ['storm', 'wind'], min_severity: 'severe' }]],
    settings: [['2025-01-07 16:01', { email_notices: true }], ['2025-06-01 20:12', { quiet_hours: { enabled: true, start: '22:00', end: '07:00' } }], ['2025-08-10 18:44', { quiet_hours: { enabled: true, start: '21:30', end: '04:30' } }]],
    rules: [['2025-06-07 09:30', 'pl-denton', { alert_rule: { paused: true } }], ['2025-08-10 18:47', 'pl-denton', { alert_rule: { paused: false } }], ['2026-06-06 09:14', 'pl-denton', { alert_rule: { paused: true } }], ['2026-08-09 17:58', 'pl-denton', { alert_rule: { paused: false } }]],
    acknowledges: { categories: ['winter', 'storm', 'flood', 'wind'], share: 0.7 },
    plans: [
      { label: 'Morning bus routes', place: 'pl-dallas-love-field', hours: '05-09', lead: 2, at: '16:20', conditions: [cold(22), alert('winter'), alert('storm', 'severe'), alert('flood', 'severe')], dates: '2025-01-09 2025-01-21 2025-02-11 2025-02-19 2025-03-04 2025-04-30 2025-05-06 2025-08-12 2025-11-18 2025-12-02 2026-01-12 2026-01-26 2026-02-09 2026-04-13 2026-05-11 2026-08-11 2026-10-05 2026-11-16 2026-12-07' },
      { label: 'Band trip to Denton', place: 'pl-denton', hours: '13-21', lead: 4, at: '15:45', conditions: [pop(60), alert('storm')], dates: '2025-03-28 2025-05-02 2025-09-26 2025-10-24x 2026-03-27 2026-05-01 2026-10-02 2026-10-23' },
      { label: 'Drive to Dad\'s', place: 'pl-waco-airport', weekday: SUN, hours: '09-13', lead: 3, at: '20:25', conditions: [alert('storm'), alert('flood'), pop(70)], dates: '2025-01/4 2025-03/3 2025-05/2 2025-06/3 2025-09/2 2025-11/2 2026-02/1 2026-04/3 2026-06/3 2026-08/2 2026-10/3 2026-12/2' },
      { label: 'DFW pickup', place: 'pl-dfw-airport', hours: '15-20', lead: 4, at: '19:50', conditions: [gust(45), alert('storm', 'severe')], dates: '2025-05-24 2025-07-19 2025-11-25 2025-12-22 2026-03-14 2026-06-27 2026-11-24 2026-12-23' },
      { label: 'Fourth of July block party', place: 'pl-dallas-love-field', hours: '16-22', lead: 5, at: '18:30', conditions: [hot(100), pop(40), alert('storm')], dates: '2025-07-04 2026-07-04' },
      { label: 'First routes of the year', place: 'pl-dallas-love-field', hours: '05-09', lead: 7, at: '15:35', conditions: [cold(25), alert('winter')], dates: '2026-01-06 2027-01-05' },
    ],
  },
  'san-jose': {
    city: 'San Jose', state: 'CA', office: 'MTR', main: 'pl-san-jose-airport', id: 'arjun', name: 'Arjun Mehta', opened: '2025-01-05 11:07',
    saved: [['pl-san-jose-airport', 'Home', '2025-01-05 11:10'], ['pl-monterey-airport', 'Dive trips', '2025-01-25 19:36', { categories: ['flood', 'wind'], min_severity: 'severe' }],
      ['pl-santa-rosa-airport', 'The cabin', '2025-03-09 14:05', { categories: ['fire', 'flood', 'wind'], min_severity: 'severe' }], ['pl-san-francisco-airport', 'Ballpark nights', '2025-04-05 13:28', { categories: ['wind', 'flood'], min_severity: 'severe' }]],
    settings: [['2025-01-05 11:14', { quiet_hours: { enabled: true, start: '22:30', end: '07:00' } }], ['2025-10-05 20:42', { email_notices: true }], ['2026-04-12 09:58', { units: 'metric' }], ['2026-04-26 10:06', { units: 'us' }]],
    rules: [['2025-05-04 18:52', 'pl-san-jose-airport', { alert_rule: { min_severity: 'minor' } }], ['2025-11-30 21:07', 'pl-san-jose-airport', { alert_rule: { min_severity: 'moderate' } }]],
    acknowledges: { categories: ['flood', 'wind', 'temperature', 'fire'], share: 0.6 },
    plans: [
      { label: 'Almaden hike', place: 'pl-san-jose-airport', weekday: SAT, hours: '08-12', lead: 3, at: '20:40', conditions: [pop(40), hot(92), gust(35)], dates: '2025-01/2 2025-02/4 2025-03/2 2025-04/4 2025-05/3 2025-06/4 2025-09/3 2025-10/2 2025-11/4x 2026-01/3 2026-02/2+1 2026-03/4 2026-04/1 2026-05/2 2026-07/4 2026-09/1 2026-10/3 2026-11/2 2026-12/2' },
      { label: 'Dive trip, Monterey', place: 'pl-monterey-airport', weekday: SUN, hours: '07-13', lead: 4, at: '21:30', conditions: [gust(25), alert('any', 'minor')], dates: '2025-02/1 2025-05/1 2025-07/2 2025-08/4 2025-09/2 2025-10/4 2026-03/1 2026-05/3 2026-08/2 2026-09/3 2026-10/2 2026-11/3' },
      { label: 'Night at the ballpark', place: 'pl-san-francisco-airport', weekday: FRI, hours: '18-22', lead: 2, at: '19:45', conditions: [cold(52), gust(35), pop(30)], dates: '2025-04/2 2025-05/3 2025-06/3 2025-08/1 2025-09/3 2026-04/3 2026-05/2 2026-06/2 2026-07/4 2026-08/4 2026-09/1' },
      { label: 'Weekend at the cabin', place: 'pl-santa-rosa-airport', weekday: SAT, hours: '10-18', lead: 4, at: '20:20', conditions: [alert('fire'), pop(60), gust(40)], dates: '2025-03/3 2025-06/1 2025-10/4 2025-11/2 2025-12/3 2026-03/3 2026-06/1 2026-10/1 2026-11/4 2026-12/3' },
      { label: 'Fourth of July picnic', place: 'pl-san-jose-airport', hours: '11-17', lead: 5, at: '20:55', conditions: [hot(95), alert('fire')], dates: '2025-07-04 2026-07-04' },
      { label: 'New Year\'s Day hike', place: 'pl-san-jose-airport', hours: '09-13', lead: 3, at: '20:15', conditions: [pop(40), cold(36)], dates: '2026-01-01 2027-01-01' },
    ],
  },
};

// ---- a person's steps ------------------------------------------------------------------------------------------------------
// A small seeded generator gives each step its odd minute, so that nobody writes on the hour for two years.
function generator(text) {
  let s = 2166136261;
  for (const c of text) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => { s = (s + 0x6D2B79F5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const minutesOf = hhmm => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5), clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// The tool calls of a person in time order: { t, name, args }, args a function of the App where it needs a watch's ID.
function stepsOf(slug, tz) {
  const p = PEOPLE[slug], rand = generator(slug), out = [], instant = when => localToInstant(when.slice(0, 10), when.slice(11), tz);
  const push = (t, name, args) => out.push({ t, name, args });
  for (const [place, label, when, alert_rule] of p.saved) push(instant(when), 'places.save', { id: place, label, ...(alert_rule ? { alert_rule } : {}) });
  for (const [when, patch] of p.settings) push(instant(when), 'preferences.update', { patch });
  for (const [when, id, patch] of p.rules) push(instant(when), 'places.update', { id, patch });
  const span = (date, hours) => { const [a, b] = hours.split('-').map(Number); return { start: isoAt(localToInstant(date, clock(a * 60), tz), tz), end: isoAt(b === 24 ? localToInstant(addDays(date, 1), '00:00', tz) : localToInstant(date, clock(b * 60), tz), tz) }; };
  const jitter = (hhmm, spread) => clock(Math.max(0, Math.min(1439, minutesOf(hhmm) + Math.floor(rand() * spread) - Math.floor(spread / 2))));
  for (const plan of p.plans) for (const { date, change } of datesOf(plan)) {
    const w = span(date, plan.hours), created = addDays(date, -plan.lead), eve = addDays(date, -1);
    push(localToInstant(created, jitter(plan.at, 50), tz), 'watches.create', { id: plan.place, label: plan.label, ...w, conditions: plan.conditions });
    const mine = app => { const x = app.data.watches.find(v => v.label === plan.label && v.start === w.start); if (!x) throw Error('No watch ' + plan.label + ' of ' + date); return x.id; };
    if (change === 'x') push(localToInstant(eve, jitter('19:10', 60), tz), 'watches.cancel', app => ({ id: mine(app) }));
    else if (change === '+1') push(localToInstant(eve, jitter('18:40', 60), tz), 'watches.update', app => ({ id: mine(app), patch: span(addDays(date, 1), plan.hours) }));
    else if (change) push(localToInstant(eve, jitter('18:20', 60), tz), 'watches.update', app => ({ id: mine(app), patch: span(date, change.slice(1)) }));
  }
  return { person: p, steps: out.sort((a, b) => a.t - b.t), rand };
}

module.exports = { PEOPLE, stepsOf };
