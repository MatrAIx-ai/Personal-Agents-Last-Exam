/*
 * Create account and joining an organization, as the web vault's registration and
 * invitation pages do (Password Manager inventory, section 1):
 *
 *   #/signup                 "Create account": email address, name and the updates box,
 *                            then "Check your email" once the verification email is sent.
 *   #/finish-signup          "Set a strong password", opened by the emailed link
 *                            (?email=&token=) or by an invitation (?email=&organization_id=
 *                            &member_id=&token=&invite=1): master password, confirmation, hint,
 *                            strength meter and "Check known data breaches for this password".
 *                            The new account logs in at once.
 *   #/signup-link-expired    "Expired link", for a link that no longer works.
 *   #/accept-organization    "Join organization", opened by the invitation email: a signed-in
 *                            account it was sent to accepts at once; otherwise the page offers
 *                            "Log in" and "Create account".
 *
 *   SIGNUP_ROUTES
 */
import {h} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href} from '../core/router.js';
import {button, busy} from '../components/controls.js';
import {textField, passwordField, checkbox, checkEmail, checkRequired, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {confirm} from '../components/dialog.js';
import {strengthMeter, confirmWeak} from '../components/strength.js';
import {anonFrame, returnAfterUnlock} from './auth.js';

const MIN_MASTER_PASSWORD = 12;
const value = field => field.input.value;
const legal = () => h('p', {class:'fine-print muted'}, 'By continuing, you agree to the Terms of Service and Privacy Policy.');

function signupPage(ctx) {
  const email = textField({label:'Email address', required:true, type:'email', autocomplete:'email', value:ctx.query.email || ''});
  const name = textField({label:'Name', autocomplete:'name'});
  const updates = checkbox({label:'Receive updates from Keyhollow in your inbox.', description:'Unsubscribe at any time.'});
  const submit = button('Continue', {variant:'primary', type:'submit', block:true});
  function form() {
    const el = h('form', {novalidate:true, onsubmit:async event => {
      event.preventDefault();
      if (!checkEmail(email, value(email))) return email.input.focus();
      if ([...value(name).trim()].length > 50) return name.setError(MESSAGES.max(50));
      name.clearError();
      await busy(submit, async () => {
        try {
          await write('keyhollow.signup.start', {email:value(email).trim(), name:value(name).trim() || null, receive_marketing:updates.input.checked}, {fresh:true});
          sent(value(email).trim());
        } catch (error) { errorToast(error); }
      });
    }}, email.el, name.el, updates.el, h('div', {class:'form-spacer'}), submit, legal());
    anonFrame(ctx.root, {title:'Create account', illustration:'user', card:el,
      secondary:['Already have an account? ', h('a', {href:href('/login')}, 'Log in')]});
    email.input.focus();
  }
  function sent(address) {
    const card = h('div', {class:'check-email'}, h('p', {}, 'Follow the link in the email sent to'), h('p', {}, h('strong', {}, address)),
      h('p', {}, 'and continue creating your account.'),
      h('p', {class:'muted'}, 'No email? ', h('button', {type:'button', class:'link-button', onclick:form}, 'Go back'), ' to edit your email address.'));
    anonFrame(ctx.root, {title:'Check your email', illustration:'envelope', card,
      secondary:['Already have an account? ', h('a', {href:href('/login')}, 'Log in')]});
  }
  form();
}

// The master password step, for an emailed sign-up link or an invitation.
function finishPage(ctx) {
  const q = ctx.query, email = q.email || '';
  const invitation = q.invite ? {organization_id:q.organization_id, member_id:q.member_id, token:q.token} : null;
  if (!email || !q.token) return go('/signup-link-expired', {replace:true});
  const password = passwordField({label:'Master password', required:true, autocomplete:'new-password',
    hint:`Important: Your master password cannot be recovered if you forget it! ${MIN_MASTER_PASSWORD} character minimum.`});
  const meter = strengthMeter({input:password.input, form:'signup', extra:() => ({email})});
  const again = passwordField({label:'Confirm master password', required:true, autocomplete:'new-password'});
  const hint = textField({label:'Master password hint (optional)', onInput:() => countHint()});
  const countHint = () => hint.setHint(`If you forget your password, the password hint can be sent to your email. ${[...value(hint)].length}/50 character maximum.`);
  countHint();
  const breaches = checkbox({label:'Check known data breaches for this password', checked:true});
  const submit = button('Create account', {variant:'primary', type:'submit', block:true});
  const form = h('form', {novalidate:true, onsubmit:async event => {
    event.preventDefault();
    if (![checkRequired(password, value(password)) && longEnough(), checkRequired(again, value(again)) && matches(), hintOk()].every(Boolean)) return;
    await busy(submit, async () => {
      try {
        // The form asks about an exposed password, then a weak one, before it creates the account.
        if (breaches.input.checked) {
          const {exposed_count:count} = await read('keyhollow.password.strength', {password:value(password), form:'signup', email, check_breaches:true});
          if (count && !await confirm({title:'Exposed master password', type:'warning',
            text:`Password found in a data breach ${count} time${count === 1 ? '' : 's'}. Use a unique password to protect your account. Are you sure you want to use an exposed password?`})) return;
        }
        if (!await confirmWeak(await meter.check())) return;
        const result = await write('keyhollow.signup.finish', {email, ...(invitation ? {invitation} : {token:q.token}), master_password:value(password),
          confirm_master_password:value(again), hint:value(hint).trim() || null}, {fresh:true});
        toast(result.message);
        if (result.invitation) toast(result.invitation.message, {variant:result.invitation.status === 'accepted' ? 'success' : 'error',
          title:result.invitation.status === 'accepted' ? 'Invitation accepted' : null});
        go('/vault');
      } catch (error) {
        if (/link has expired/.test(error.message)) go('/signup-link-expired');
        else errorToast(error);
      }
    });
  }}, password.el, meter.el, again.el, hint.el, breaches.el, h('div', {class:'form-spacer'}), submit);
  function longEnough() {
    if ([...value(password)].length < MIN_MASTER_PASSWORD) { password.setError(`Master password must be at least ${MIN_MASTER_PASSWORD} characters long.`); return false; }
    password.clearError();
    return true;
  }
  function matches() {
    if (value(again) !== value(password)) { again.setError('Master password confirmation does not match.'); return false; }
    again.clearError();
    return true;
  }
  function hintOk() {
    const text = value(hint).trim();
    if ([...text].length > 50) { hint.setError(MESSAGES.max(50)); return false; }
    if (text && text === value(password)) { hint.setError('Your password hint cannot be the same as your password.'); return false; }
    hint.clearError();
    return true;
  }
  anonFrame(ctx.root, {title:'Set a strong password', subtitle:'Finish creating your account by setting a password', illustration:'lock', card:form,
    secondary:email ? ['Creating an account for ', h('strong', {}, email)] : null});
  password.input.focus();
}

function expiredPage(ctx) {
  const card = h('div', {}, h('p', {}, 'Please restart registration or try logging in.'), h('p', {class:'muted'}, 'You may already have an account.'),
    h('div', {class:'form-spacer'}), button('Restart registration', {variant:'primary', block:true, onClick:() => go('/signup')}),
    h('div', {class:'form-gap'}), button('Log in', {block:true, onClick:() => go('/login')}));
  anonFrame(ctx.root, {title:'Expired link', illustration:'envelope', card});
}

// "Join organization". A signed-in account the invitation was sent to accepts at once, as the
// web vault does; any other visitor chooses between logging in and creating an account.
async function acceptPage(ctx) {
  const q = ctx.query, args = {organization_id:q.organization_id, member_id:q.member_id, token:q.token};
  const frame = card => anonFrame(ctx.root, {title:'Join organization', illustration:'user', card});
  let invitation;
  try { invitation = (await read('keyhollow.invitation.get', args)).invitation; } catch (error) {
    return frame(h('div', {}, h('p', {class:'callout danger'}, icon('error'), h('span', {}, error.message)),
      button('Log in', {block:true, onClick:() => go('/login')})));
  }
  const here = location.hash.slice(1);
  const session = ctx.session, signedIn = session.status === 'unlocked';
  if (signedIn && session.email.toLowerCase() === invitation.email.toLowerCase()) {
    try {
      const result = await write('keyhollow.organization.accept', args, {fresh:true});
      toast(result.message.replace(/^Invitation accepted\. /, ''), {title:'Invitation accepted'});
      return go('/vault', {replace:true});
    } catch (error) {
      return frame(h('div', {}, h('p', {class:'callout danger'}, icon('error'), h('span', {}, error.message)),
        button('Go to my vault', {block:true, onClick:() => go('/vault')})));
    }
  }
  const logIn = () => { returnAfterUnlock(here); go('/login', {query:{email:invitation.email}}); };
  const create = () => go('/finish-signup', {query:{email:invitation.email, organization_id:invitation.organization_id, member_id:invitation.member_id,
    token:args.token, invite:1}});
  const parts = [h('p', {class:'join-org'}, h('strong', {}, invitation.organization_name)),
    h('p', {}, 'You\'ve been invited to join the organization listed above. To accept the invitation, you need to log in or create a new Keyhollow account.')];
  if (session.status !== 'logged_out') {
    // Another account holds the browser's session; it has to log out first.
    parts.push(h('p', {class:'callout warning'}, icon('warning'), h('span', {}, `This invitation was sent to ${invitation.email}. Log out, then log in with that account to accept it.`)));
    parts.push(button('Log out', {variant:'primary', block:true, onClick:async () => {
      try { await write('keyhollow.session.logout', {}, {fresh:true}); ctx.refresh(); } catch (error) { errorToast(error); }
    }}));
  } else {
    const primary = invitation.account_exists ? 'login' : 'create';
    parts.push(h('div', {class:'form-spacer'}), button('Log in', {variant:primary === 'login' ? 'primary' : 'secondary', block:true, onClick:logIn}),
      h('div', {class:'form-gap'}), button('Create account', {variant:primary === 'create' ? 'primary' : 'secondary', block:true, onClick:create}));
  }
  frame(h('div', {}, parts));
}

export const SIGNUP_ROUTES = [
  {path:'/signup', layout:'anon', page:signupPage},
  {path:'/finish-signup', layout:'anon', page:finishPage},
  {path:'/signup-link-expired', layout:'anon', page:expiredPage},
  {path:'/accept-organization', layout:'public', page:acceptPage}
];
