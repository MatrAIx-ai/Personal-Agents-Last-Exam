/*
 * The Admin Console's routes, gathered for app.js: the organization root, which opens
 * the first area the account holder reaches (inventory 1.1), and every area's pages.
 * Each area lives in its own module:
 *   admin-vault.js      Shared folders (the organization vault)
 *   admin-members.js    Members
 *   admin-groups.js     Groups
 *   admin-reporting.js  Event logs, Reports, the five reports and Member access
 *   admin-billing.js    Subscription, Payment details, Billing history
 *   admin-settings.js   Organization info, Policies, Two-step login, Import, Export,
 *                       Claimed domains, Single sign-on, Device approvals, SCIM, Integrations
 *   admin-common.js     what they share; admin.css holds their styles.
 */
import {go} from '../core/router.js';
import {landing} from './admin-common.js';
import {ADMIN_VAULT_ROUTES} from './admin-vault.js';
import {MEMBERS_ROUTES} from './admin-members.js';
import {GROUPS_ROUTES} from './admin-groups.js';
import {REPORTING_ROUTES} from './admin-reporting.js';
import {BILLING_ROUTES} from './admin-billing.js';
import {SETTINGS_ROUTES} from './admin-settings.js';

export const ADMIN_ROUTES = [
  {path:'/organizations/:organizationId', layout:'admin', title:'Admin Console', page:ctx => go(landing(ctx.organization), {replace:true})},
  ...ADMIN_VAULT_ROUTES, ...MEMBERS_ROUTES, ...GROUPS_ROUTES, ...REPORTING_ROUTES, ...BILLING_ROUTES, ...SETTINGS_ROUTES
];
