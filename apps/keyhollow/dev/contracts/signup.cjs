'use strict';
// Create account, from the log in page and from an organization invitation, and joining an
// organization from its invitation.
const c = require('./common.cjs');
const {obj, nul, en, any, bool, tool} = c;
const {sessionView} = require('./session.cjs');

const invitation = {organization_id:any, member_id:any, token:any};
const tools = [
  tool('keyhollow.invitation.get', true, 'Read the organization invitation an emailed "Join organization" link names, before anyone logs in: the organization, the invited address and whether an account already uses it, which decides between "Log in" and "Create account". Refuses a link whose invitation was accepted, revoked or removed.',
    invitation, {invitation:obj({organization_id:any, organization_name:any, member_id:any, email:any, account_exists:bool})}, ['organization_id', 'member_id', 'token']),
  tool('keyhollow.signup.start', false, 'Start creating an account ("Create account": email address, name and "Receive updates from Bitwarden in your inbox"), while logged out. The server emails a link that verifies the address and opens the master password step; it goes to the bound person\'s Mail, since no account holds the address yet. An address that already has an account gets the same reply and no email.',
    {email:any, name:any, receive_marketing:bool}, {email:any, ...c.message}, ['email']),
  tool('keyhollow.signup.finish', false, 'Finish creating an account ("Set a strong password", then "Create account"), while logged out: the emailed link\'s email and token, or an organization invitation to that address, then master_password, confirm_master_password and an optional hint of at most 50 characters. The master password needs 12 characters, or more under the inviting organization\'s master password requirements. The new account logs in at once, and an invitation it came from is accepted and waits for an administrator to confirm the member. The weak and exposed password questions are asked by the page before this call, with keyhollow.password.strength.',
    {email:any, token:any, invitation:obj(invitation, []), master_password:any, confirm_master_password:any, hint:nul(any)},
    {account:obj({account_id:any, email:any, name:nul(any)}), strength:obj({score:c.int(0, 4), label:any, variant:any}),
      invitation:nul(obj({organization_id:any, status:en('accepted', 'invited'), message:any})), session:sessionView, ...c.message},
    ['email', 'master_password', 'confirm_master_password']),
  tool('keyhollow.organization.accept', false, 'Accept an organization invitation from its emailed link, as the signed-in account, which must be the one the invitation was sent to. The member then waits for an administrator to confirm them ("Needs confirmation"). The organization\'s two-step login and single organization policies can refuse the account.',
    invitation, {organization_id:any, member_id:any, member_status:en('accepted'), ...c.message}, ['organization_id', 'member_id', 'token'])
];
module.exports = {seed:{}, tools, events:[]};
