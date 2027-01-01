/*
 * Plan gates, as the web vault shows them.
 *
 *   premiumRequired()              the "Premium required" dialog for a Premium feature
 *                                  on a personal item; "Upgrade" opens the Premium page.
 *   upgradeOrganization(orgId)     the "Upgrade organization" dialog for a feature a free
 *                                  organization lacks; "Upgrade organization" opens its billing.
 *   needsUpgrade(error)            true when a tool refused with plan_required.
 */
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
