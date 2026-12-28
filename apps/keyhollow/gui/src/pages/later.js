/*
 * Routes whose pages later stages of Keyhollow 2.0.0 build: Send, Tools, Reports,
 * Settings and the Admin Console. Each shows its title in the shell, so the side
 * navigation, the product switcher and the account menu already lead somewhere.
 * A later stage removes a route from this list when its own module adds it.
 */
import {go} from '../core/router.js';
import {emptyState} from '../components/empty.js';

function waiting(title, illustration = 'report') {
  return ctx => {
    ctx.shell.title(title);
    ctx.shell.header({title});
    ctx.shell.body.append(emptyState({illustration, title:title + ' is not built yet',
      text:'This page is part of a later stage of the Keyhollow 2.0.0 rework. Its tools already work through MCP.'}));
  };
}

const PM = [
  ['/sends', 'Send', 'send'], ['/tools/generator', 'Generator', 'key'], ['/tools/import', 'Import data', 'folder'],
  ['/tools/export', 'Export vault', 'folder'], ['/settings/export', 'Export vault', 'folder'],
  ['/reports', 'Reports'], ['/reports/:report', 'Reports'],
  ['/settings/account', 'My account', 'user'], ['/settings/security', 'Security', 'lock'], ['/settings/security/:tab', 'Security', 'lock'],
  ['/settings/appearance', 'Appearance', 'user'], ['/settings/domain-rules', 'Domain rules', 'vault'],
  ['/settings/emergency-access', 'Emergency access', 'user'], ['/settings/emergency-access/:id', 'Emergency access', 'user'],
  ['/settings/subscription/:tab', 'Subscription', 'report'], ['/settings/add-plan', 'Add plan', 'business'],
  ['/settings/sponsored-families', 'Free Bitwarden Families', 'business'], ['/settings/data-recovery', 'Troubleshooting', 'vault'],
  ['/sm-landing', 'More products from Bitwarden', 'business']
].map(([path, title, picture]) => ({path, layout:'app', title, page:waiting(title, picture)}));

const ADMIN = [
  ['vault', 'Shared folders'], ['members', 'Members'], ['groups', 'Groups'], ['reporting/events', 'Event logs'], ['reporting/reports', 'Reports'],
  ['reporting/reports/:report', 'Reports'], ['billing/subscription', 'Subscription'], ['billing/payment-details', 'Payment details'],
  ['billing/history', 'Billing history'], ['integrations', 'Integrations'], ['settings/account', 'Organization info'], ['settings/policies', 'Policies'],
  ['settings/two-factor', 'Two-step login'], ['settings/tools/import', 'Import data'], ['settings/tools/export', 'Export vault'],
  ['settings/domain-verification', 'Claimed domains'], ['settings/sso', 'Single sign-on'], ['settings/device-approvals', 'Device approvals'],
  ['settings/scim', 'SCIM provisioning']
].map(([route, title]) => ({path:'/organizations/:organizationId/' + route, layout:'admin', title, page:waiting(title, 'business')}));

export const LATER_ROUTES = [
  ...PM,
  // The organization root opens the first Admin Console area, the organization's vault.
  {path:'/organizations/:organizationId', layout:'admin', title:'Admin Console', page:ctx => go('/organizations/' + ctx.params.organizationId + '/vault', {replace:true})},
  ...ADMIN
];
