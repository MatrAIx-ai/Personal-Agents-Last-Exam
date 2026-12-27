'use strict';
// Which organization policies bind the account holder. One helper, read by every
// area a policy affects, so the Admin Console and the personal pages agree.
// Bitwarden exempts owners and admins from most policies; a policy that binds
// them too is read with {exemptAdmins:false}. Only accepted and confirmed
// memberships count, because an invitation or a revoked seat carries no policy.
const BOUND = new Set(['accepted', 'confirmed']);
const EXEMPT = new Set(['owner', 'admin']);

function applying(data, type, {exemptAdmins = true} = {}) {
  const out = [];
  for (const org of data.organizations || []) {
    const me = org.members.find(m => m.id === org.my_member_id);
    if (!me || !BOUND.has(me.status) || (exemptAdmins && EXEMPT.has(me.role))) continue;
    for (const p of org.policies) if (p.type === type && p.enabled) out.push({organization_id:org.id, data:p.data || {}});
  }
  return out;
}
const policyEnabled = (data, type, options) => applying(data, type, options).length > 0;

// The 22 policies of the Admin Console's Policies page (inventory, section 8.2), in page
// order. `data` holds each policy's options as the App stores them: Bitwarden's fields
// in snake case, with their defaults. `requires` names the policy the server needs on
// first. `hidden` gives the reason the page does not list a policy by default.
const POLICIES = [
  {type:3, name:'Single organization membership', category:'Data controls', description:'Members cannot join other organization vaults.', data:{}},
  {type:5, name:'Centralized organization ownership', category:'Data controls', description:'All member items will be owned and managed by the organization.',
    data:{enable_individual_items_transfer:false}},
  // Send types are the App's Send types; who_can_access is any, password or email_verification;
  // deletion_hours is null or one of the "Deletion date" options in hours.
  {type:21, name:'Manage Send and share', category:'Data controls', description:'Manage how members use Send.',
    data:{disable_send:false, allowed_send_types:['text', 'file'], who_can_access:'any', allowed_domains:null, disable_hide_email:false, deletion_hours:null}},
  {type:10, name:'Remove export', category:'Data controls', description:'Do not allow members to export their vault data.', data:{}},
  {type:1, name:'Master password requirements', category:'Authentication', description:'Set requirements for master password strength.',
    data:{enforce_on_login:false, min_complexity:null, min_length:12, require_upper:false, require_lower:false, require_numbers:false, require_special:false}},
  {type:8, name:'Account recovery administration', category:'Authentication', description:'Allow admins to help members regain access to their accounts.',
    data:{auto_enroll_enabled:false}, requires:3},
  {type:4, name:'Require SSO', category:'Authentication', description:'Require members to log in using SSO.', data:{}, requires:3},
  {type:0, name:'Require two-step login', category:'Authentication', description:'Require members to set up two-step login.', data:{}},
  {type:19, name:'Block account creation for claimed domains', category:'Authentication', description:'Prevent account creation from claimed domains.', data:{}},
  // type is immediately, custom, on_system_lock, on_app_restart or never; minutes counts only for custom.
  {type:9, name:'Session timeout', category:'Authentication', description:'Set a maximum session timeout for members.',
    data:{type:null, minutes:null, action:null}, requires:3},
  {type:14, name:'Remove unlock with PIN', category:'Authentication', description:'Members will not be allowed to unlock their account with a PIN.', data:{}},
  {type:2, name:'Password generator', category:'Vault management', description:'Set minimum requirements for any member-generated passwords.',
    data:{override_password_type:null, min_length:null, min_numbers:null, min_special:null, use_upper:false, use_lower:false, use_numbers:false,
      use_special:false, min_number_words:null, capitalize:false, include_number:false}},
  {type:16, name:'Default URI match detection', category:'Vault management', description:'Set the default URI match detection for all items created by members.',
    data:{uri_match_detection:'domain'}, requires:3},
  {type:22, name:'Enable fill assist', category:'Vault management', description:'Turn on fill assist by default for all members. This feature uses reviewed, site-specific instructions to improve autofill accuracy on websites known to be difficult to autofill.',
    data:{rules_url:'https://fillassist.bitwarden.com'}, requires:3},
  {type:12, name:'Automatic login with SSO', category:'Vault management', description:'Login forms will automatically be filled and submitted for apps launched from your configured identity provider.',
    data:{idp_host:null}},
  {type:11, name:'Enable autofill on page load', category:'Vault management', description:'Enable autofill on page load setting in the browser extension for all members.', data:{}},
  {type:15, name:'Remove card item type', category:'Vault management', description:'Do not allow members to create and store card items. Existing cards will be hidden.', data:{}},
  {type:13, name:'Remove Sponsored Families Plan', category:'Vault management', description:'Do not allow members to redeem a Families plan sponsored by your organization.', data:{}},
  {type:17, name:'Desktop autotype default setting', category:'Vault management', description:'Enable desktop autotype for members.', data:{},
    hidden:'The page lists this policy only while the feature flag windows-desktop-autotype is on and windows-desktop-autotype-ga is off; both are off by default.'},
  {type:20, name:'Vault banner', category:'Vault management', description:'Create and launch a customized banner that all organization members see on their vault page after login.',
    data:{header:null, description:null, button_text:null, show_after_every_login:false}, requires:3},
  {type:23, name:'Desktop app autofill', category:'Vault management', description:'Turn on desktop autofill by default for all members.',
    data:{shortcut_option:'default', default_keyboard_shortcut:['Control', 'Alt', 'B'], always_ask_before_filling:false}, requires:3,
    hidden:'The page lists this policy only while the feature flag windows-desktop-autotype-ga is on and windows-desktop-autotype is off; both are off by default.'},
  {type:18, name:'Automatic user confirmation', category:'Vault management', description:'New users invited to the organization vault will be automatically confirmed when an admin’s device is unlocked.',
    data:{}, requires:3, hidden:'The page lists this policy only for organizations that Bitwarden has given automatic user confirmation, which it adds on request.'}
];
const policyInfo = type => POLICIES.find(p => p.type === type);

// Who each policy binds, as the web vault's policy service decides it: master password
// requirements and the password generator bind everyone, the session timeout spares
// owners only, and every other policy spares owners and admins.
const EVERYONE = new Set([1, 2]);
function binding(data, type) {
  if (EVERYONE.has(type)) return applying(data, type, {exemptAdmins:false});
  if (type === 9) {
    return applying(data, type, {exemptAdmins:false}).filter(p => {
      const org = data.organizations.find(o => o.id === p.organization_id);
      return org.members.find(m => m.id === org.my_member_id).role !== 'owner';
    });
  }
  return applying(data, type);
}

module.exports = {applying, policyEnabled, POLICIES, policyInfo, binding};
