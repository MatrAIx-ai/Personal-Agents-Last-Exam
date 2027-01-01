'use strict';
// The links the web vault's server emails: an organization invitation and the
// verification of a new account's address. Bitwarden signs each link with a token; the
// App derives an invitation's token from the seed's random seed, the member and the time
// of the invitation, so the token needs no record of its own and a replay gives the same
// link.
const nodeCrypto = require('node:crypto');

const HOST = 'vault.keyhollow.example';
const invitationToken = (data, member) => nodeCrypto.createHmac('sha256', data.random_seed)
  .update('organization-invitation:' + member.id + ':' + member.invited_at).digest('hex').slice(0, 32);
const query = params => Object.entries(params).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
// existing tells the page whether to offer "Log in" or "Create account", as the server's
// orgUserHasExistingUser does in Bitwarden's link.
const invitationLink = (data, org, member, existing) => `https://${HOST}/#/accept-organization?` +
  query({organization_id:org.id, member_id:member.id, email:member.email, token:invitationToken(data, member), existing:existing ? 'true' : 'false'});
const signupLink = (email, token) => `https://${HOST}/#/finish-signup?` + query({email, token});
module.exports = {HOST, invitationToken, invitationLink, signupLink};
