// Homegrid web: a utility and home-internet account site with one page per workflow. Routes are real URLs, so
// reload, Back/Forward and direct links return the same page. Pages read and write the account through the
// Agent MCP tools via the shared Web Host. This file is served at /app.js; the modules it imports at /src/.
//
// Tools the pages call: 'homegrid.account.get' 'homegrid.services.list' 'homegrid.orders.list' 'homegrid.equipment.list'
// 'homegrid.bills.list' 'homegrid.bills.get' 'homegrid.payments.list' 'homegrid.notifications.list' 'homegrid.preferences.get'
// 'homegrid.outages.list' 'homegrid.advisories.list' 'homegrid.premises.search' 'homegrid.plans.list' 'homegrid.orders.preview'
// 'homegrid.orders.create' 'homegrid.orders.reschedule' 'homegrid.orders.cancel' 'homegrid.appointments.slots'
// 'homegrid.appointments.book' 'homegrid.appointments.reschedule' 'homegrid.appointments.cancel' 'homegrid.connection.run_test'
// 'homegrid.equipment.schedule_return' 'homegrid.outages.report' 'homegrid.payments.make' 'homegrid.autopay.set'
// 'homegrid.arrangements.request' 'homegrid.preferences.update' 'homegrid.notifications.acknowledge'
import {routes, start} from './src/shell.js';
import {home, billing, statement, pay, usage} from './src/pages-account.js';
import {services, request, order} from './src/pages-service.js';
import {outages, report} from './src/pages-outage.js';
import {notices, account, search, credits} from './src/pages-notice.js';
import {monthName, billById} from './src/core.js';

const billTitle = m => { const b = billById(m[1]); return b ? 'Bill for ' + monthName(b.period.from.slice(0, 7), {month: 'long', year: 'numeric'}) : 'Bill'; };
routes.push(
  [/^\/$/, home, {section: 'home', title: 'Account overview', tint: true}],
  [/^\/billing$/, billing, {section: 'billing', title: 'Billing & payment history'}],
  [/^\/billing\/pay$/, pay, {section: 'billing', title: 'Pay bill', tint: true}],
  [/^\/billing\/bills\/([\w-]+)$/, statement, {section: 'billing', title: billTitle}],
  [/^\/usage$/, usage, {section: 'usage', title: 'Energy & water usage'}],
  [/^\/services$/, services, {section: 'services', title: 'Start, stop or move service'}],
  [/^\/services\/(move|start|stop|hotspot)$/, request, {section: 'services', title: m => ({move: 'Move my services', start: 'Start service', stop: 'Stop service', hotspot: 'Borrow a hotspot'}[m[1]]), tint: true}],
  [/^\/services\/orders\/([\w-]+)$/, order, {section: 'services', title: 'Order'}],
  [/^\/outages$/, outages, {section: 'outages', title: 'Outage center', outageSite: 'center'}],
  [/^\/outages\/report$/, report, {section: 'outages', title: 'Report an outage', outageSite: 'report'}],
  [/^\/notices(?:\/([\w-]+))?$/, notices, {section: 'notices', title: 'Notices'}],
  [/^\/account$/, account, {section: 'account', title: 'Profile & alerts'}],
  [/^\/search$/, search, {section: 'search', title: 'Search'}],
  [/^\/credits$/, credits, {section: 'credits', title: 'Photo credits'}]);
start();
