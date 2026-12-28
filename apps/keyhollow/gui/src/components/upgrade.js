/*
 * Plan gates, as the web vault shows them.
 *
 *   premiumRequired()              the "Premium required" dialog for a Premium feature
 *                                  on a personal item; "Upgrade" opens the Premium page.
 *   upgradeOrganization(orgId)     the "Upgrade organization" dialog for a feature a free
 *                                  organization lacks; "Upgrade organization" opens its billing.
 *   planGate({title, text, action, href})  the in-page upgrade state of a plan-gated page,
 *                                  for a page whose read answered plan_required.
 *   needsUpgrade(error)            true when a tool refused with plan_required.
 */
import {h} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {simpleDialog} from './dialog.js';
import {go} from '../core/router.js';

export const needsUpgrade = error => error?.code === 'plan_required';

export async function premiumRequired(text = 'A Premium membership is required to use this feature.') {
  const choice = await simpleDialog({title:'Premium required', text, type:'info',
    buttons:[{label:'Upgrade', value:'upgrade', variant:'primary'}, {label:'Cancel', value:null}]});
  if (choice === 'upgrade') go('/settings/subscription/premium');
}

export async function upgradeOrganization(organizationId) {
  const choice = await simpleDialog({title:'Upgrade organization', type:'info',
    text:'This feature is not available for free organizations. Switch to a paid plan to unlock more features.',
    buttons:[{label:'Upgrade organization', value:'upgrade', variant:'primary'}, {label:'Cancel', value:null}]});
  if (choice === 'upgrade') go('/organizations/' + organizationId + '/billing/subscription');
}

export function planGate({title = 'Premium required', text, action = 'Upgrade', href = '#/settings/subscription/premium'}) {
  return h('div', {class:'empty-state plan-gate'},
    h('div', {class:'illustration', 'aria-hidden':'true'}, icon('premium')),
    h('h2', {}, title), text && h('p', {}, text),
    h('div', {class:'actions'}, h('a', {class:'button primary', href}, icon('diamond'), h('span', {}, action))));
}
