// Routes of the reports area: {re, page, nav, params, check?, account?}, as in src/router.js. Every page here learns the
// account and today from its own read, so a first visit needs no diary read.
import {dashboardPage} from '../pages/dashboard.js';
import {chartsPage} from '../pages/trend-charts.js';
import {reportPage} from '../pages/report.js';
import {printPage} from '../pages/print.js';
import {snapshotsPage} from '../pages/snapshots.js';

const route = (path, page, nav) => ({re: new RegExp('^' + path + '$'), page, nav, params: () => ({}), account: true});
export const routes = [
  {re: /^\/trends$/, redirect: '/trends/charts'},
  route('/dashboard', dashboardPage, 'dashboard'), route('/trends/charts', chartsPage, 'charts'), route('/trends/report', reportPage, 'report'),
  route('/trends/print', printPage, 'print'), route('/trends/snapshots', snapshotsPage, 'snapshots')
];
