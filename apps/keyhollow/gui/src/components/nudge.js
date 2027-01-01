/*
 * The Premium upgrade nudge the web vault shows when a free user reaches a Premium
 * feature, such as a file Send or a Premium report: a title, a sentence, a list of
 * what Premium adds, the monthly price and "Upgrade to Premium".
 *
 *   premiumNudge({title, text, features, badge})  resolves once the dialog closes.
 *     badge adds the "Premium" pill beside the title. The price line is the annual
 *     Premium price from keyhollow.subscription.get over twelve months; it is left
 *     out when the price cannot be read, as the web vault hides it then.
 *     "Upgrade to Premium" opens Settings, Subscription, Premium.
 */
import {h} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read} from '../core/api.js';
import {go} from '../core/router.js';
import {button} from './controls.js';
import {openDialog} from './dialog.js';

const dollars = cents => '$' + (cents / 100).toFixed(2);

export async function premiumNudge({title, text, features = [], badge = false}) {
  let monthly = null;
  try {
    const {subscription} = await read('keyhollow.subscription.get');
    monthly = Math.round(subscription.premium.price.amount_cents / 12);
  } catch { /* the price line is optional */ }
  return new Promise(resolve => {
    const upgrade = button('Upgrade to Premium', {variant:'primary', onClick:() => { dialog.close(); go('/settings/subscription/premium'); }});
    const dialog = openDialog({title, size:'small', className:'nudge-dialog', onClose:() => resolve(),
      headerEnd:badge ? h('span', {class:'badge brand premium-pill'}, icon('premium'), 'Premium') : null,
      body:[h('p', {class:'nudge-text'}, text),
        h('ul', {class:'nudge-list'}, features.map(f => h('li', {}, icon('check'), h('span', {}, f)))),
        monthly === null ? null : h('p', {class:'nudge-price'}, h('strong', {}, dollars(monthly)), ' / month · Cancel anytime'),
        h('hr', {class:'nudge-rule'})],
      footer:[upgrade, button('Close', {onClick:() => dialog.close()})]});
  });
}
