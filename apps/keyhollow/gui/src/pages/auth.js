/*
 * The signed-out pages: log in (email step, then master password step), request
 * password hint, two-step verification, log in with device and the lock page. The
 * entry points that cannot work here (log in with passkey, single sign-on and create
 * account) stay visible and disabled, each with its reason.
 *
 *   AUTH_ROUTES            the routes, all with layout "anon".
 *   returnAfterUnlock(p)   remembers the signed-in page to return to after log in or unlock.
 *   anonFrame(root, {...}) the signed-out frame (logo, illustration, title, card,
 *                          secondary line and footer), for other public pages.
 */
import {h, clear, withReason} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href} from '../core/router.js';
import {button, busy} from '../components/controls.js';
import {textField, passwordField, checkbox, checkEmail, checkMin} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {simpleDialog, openDialog} from '../components/dialog.js';
import {heroPicture} from '../components/pictures.js';

const HOST = 'vault.keyhollow.example';
const REASONS = {
  passkey:'Log in with passkey needs a hardware or platform authenticator, which the test browser cannot provide.',
  sso:'Single sign-on needs an outside identity provider, which Keyhollow does not reach.',
  signup:'Keyhollow holds one existing account, so a new account cannot be created here.',
  resend:'Keyhollow sends one code for each log in. Go back and log in again to get a new code.'
};
// What the signed-out pages keep for this page load only: the email typed and the page to return to.
const memory = {email:null, back:null};
export const returnAfterUnlock = path => { if (path && !/^\/(login|lock|2fa|hint)/.test(path)) memory.back = path; };
const afterUnlock = () => { const target = memory.back || '/vault'; memory.back = null; go(target.split('?')[0], {query:Object.fromEntries(new URLSearchParams(target.split('?')[1] || ''))}); };

export function anonFrame(root, {title, subtitle, illustration = 'lock', card, secondary, footer, year}) {
  document.title = 'Keyhollow Web vault';
  clear(root, h('div', {class:'anon'},
    h('div', {class:'anon-logo'}, h('img', {src:'/favicon.svg', alt:''}), 'Keyhollow'),
    h('div', {class:'anon-hero'}, heroPicture(illustration), h('h1', {}, title), subtitle && h('p', {}, subtitle)),
    h('main', {class:'anon-card'}, card),
    secondary && h('div', {class:'anon-secondary'}, secondary),
    h('footer', {class:'anon-footer'}, h('div', {}, footer || ['Accessing: ', h('strong', {}, HOST)]),
      h('div', {}, '© ' + (year || new Date().getFullYear()) + ' Keyhollow, Version 2.0.0'))));
}
const yearOf = session => (session.since || '').slice(0, 4);
const disabledBlock = (label, iconName, reason) => withReason(button(label, {icon:iconName, block:true}), reason, {block:true});

function loginPage(ctx) {
  const {session} = ctx;
  let step = 'email';
  const remembered = session.status === 'logged_out' ? session.email : null;
  const email = textField({label:'Email address', required:true, type:'email', autocomplete:'email', value:memory.email || remembered || ''});
  const remember = checkbox({label:'Remember email', checked:!!remembered});
  const password = passwordField({label:'Master password', required:true, autocomplete:'current-password'});

  function emailStep() {
    step = 'email';
    const form = h('form', {novalidate:true, onsubmit:event => { event.preventDefault(); next(); }},
      email.el, remember.el, h('div', {class:'form-spacer'}), button('Continue', {variant:'primary', type:'submit', block:true}),
      h('p', {class:'or'}, 'or'),
      disabledBlock('Log in with passkey', 'passkey', REASONS.passkey),
      disabledBlock('Use single sign-on', 'provider', REASONS.sso));
    anonFrame(ctx.root, {title:'Log in to Keyhollow', illustration:'lock', card:form, year:yearOf(session),
      secondary:['New to Keyhollow? ', withReason(h('button', {type:'button', class:'link-button'}, 'Create account'), REASONS.signup)]});
    email.input.focus();
  }
  function next() {
    if (!checkEmail(email, email.input.value)) return;
    memory.email = email.input.value.trim();
    // The step changes without a route change; a history entry lets Back return to the email step.
    history.pushState({step:'password'}, '', location.href);
    passwordStep();
  }
  function passwordStep() {
    step = 'password';
    password.clearError();
    const submit = button('Log in', {variant:'primary', type:'submit', block:true});
    const form = h('form', {novalidate:true, onsubmit:async event => {
      event.preventDefault();
      if (!checkMin(password, password.input.value, 8)) { password.input.focus(); return; }
      await busy(submit, async () => {
        try {
          const {session:next} = await write('keyhollow.session.login', {email:memory.email, master_password:password.input.value, remember_email:remember.input.checked}, {fresh:true});
          password.input.value = '';
          if (next.status === 'unlocked') afterUnlock(); else go('/2fa');
        } catch (error) {
          if (error.code === 'invalid_master_password' || error.code === 'invalid_value') { password.setError(error.message); password.input.focus(); }
          else errorToast(error);
        }
      });
    }},
      password.el, h('a', {class:'hint-link', href:href('/hint')}, 'Hint'), submit,
      h('p', {class:'or'}, 'or'),
      button('Log in with device', {icon:'mobile', block:true, onClick:() => go('/login-with-device')}),
      button('Back', {block:true, onClick:() => history.back()}));
    anonFrame(ctx.root, {title:'Welcome back', subtitle:memory.email, illustration:'user', card:form, year:yearOf(session)});
    password.input.focus();
  }
  const onPop = () => { if (location.hash.startsWith('#/login')) { if (step === 'password' && !history.state?.step) emailStep(); else if (history.state?.step === 'password' && memory.email) passwordStep(); } };
  window.addEventListener('popstate', onPop);
  if (history.state?.step === 'password' && memory.email) passwordStep(); else emailStep();
  return {destroy:() => window.removeEventListener('popstate', onPop)};
}

function hintPage(ctx) {
  const email = textField({label:'Account email', required:true, type:'email', autocomplete:'email', value:memory.email || (ctx.session.status === 'logged_out' ? ctx.session.email : '') || ''});
  const submit = button('Request hint', {variant:'primary', type:'submit', block:true});
  const form = h('form', {novalidate:true, onsubmit:async event => {
    event.preventDefault();
    if (!checkEmail(email, email.input.value)) return;
    await busy(submit, async () => {
      try {
        const {message} = await write('keyhollow.session.request_hint', {email:email.input.value.trim()}, {fresh:true});
        toast(message);
        go('/login');
      } catch (error) { errorToast(error); }
    });
  }}, email.el, submit, h('div', {class:'form-gap'}), button('Cancel', {block:true, onClick:() => go('/login')}));
  anonFrame(ctx.root, {title:'Request password hint', subtitle:'Enter your account email address and your password hint will be sent to you',
    illustration:'user', card:form, year:yearOf(ctx.session)});
  email.input.focus();
}

const PROVIDERS = {
  authenticator:{name:'Authenticator app', subtitle:'Enter the code from your authenticator app', description:'Enter a code generated by an authenticator app like Bitwarden Authenticator.'},
  email:{name:'Email', subtitle:'Enter the code sent to your email', description:'Enter a code sent to your email.'}
};
function twoStepPage(ctx) {
  const challenge = ctx.session.two_step;
  let provider = challenge.default_provider;
  function render() {
    const recovery = provider === 'recovery_code';
    const code = textField({label:recovery ? 'Recovery code' : 'Verification code', required:true, autocomplete:'one-time-code', inputmode:recovery ? null : 'numeric'});
    const remember = checkbox({label:'Don\'t ask again on this device for 30 days'});
    const submit = button(recovery ? 'Submit' : 'Continue logging in', {variant:'primary', type:'submit', block:true});
    const form = h('form', {novalidate:true, onsubmit:async event => {
      event.preventDefault();
      if (!code.input.value.trim()) { toast(recovery ? 'Recovery code is required.' : 'Verification code is required.', {variant:'error', title:'An error has occurred.'}); return; }
      await busy(submit, async () => {
        try {
          await write('keyhollow.session.two_step', {provider, code:code.input.value.trim(), remember:remember.input.checked}, {fresh:true});
          if (recovery) toast('Two-step login turned off on your account.');
          afterUnlock();
        } catch (error) { errorToast(error); }
      });
    }},
      recovery && h('p', {class:'page-note form-gap'}, 'Log in below using your single-use recovery code. This will turn off all two-step providers on your account.'),
      code.el,
      provider === 'email' && h('div', {class:'form-gap'}, withReason(h('button', {type:'button', class:'link-button'}, 'Resend code'), REASONS.resend)),
      !recovery && remember.el, submit, h('p', {class:'or'}, 'or'),
      challenge.providers.length > 1 && !recovery && button('Select another method', {block:true, onClick:chooseMethod}),
      recovery ? button('Cancel', {block:true, onClick:() => { provider = challenge.default_provider; render(); }})
        : button('Use your recovery code', {block:true, onClick:() => { provider = 'recovery_code'; render(); }}));
    anonFrame(ctx.root, {title:recovery ? 'Recover account two-step login' : 'Verify your Identity', subtitle:recovery ? null : PROVIDERS[provider].subtitle,
      illustration:recovery ? 'key' : 'lock', card:form, year:yearOf(ctx.session),
      secondary:h('a', {href:href('/login')}, 'Back to log in')});
    code.input.focus();
  }
  function chooseMethod() {
    const dialog = openDialog({title:'Select two-step login method', size:'large', alt:true,
      body:challenge.providers.map(p => h('button', {type:'button', class:'nav-card-row', onclick:() => { provider = p; dialog.close(); render(); }},
        icon(p === 'email' ? 'send' : 'mobile'), h('span', {class:'grow'}, h('strong', {}, PROVIDERS[p].name), h('span', {class:'menu-desc'}, PROVIDERS[p].description)))),
      footer:button('Cancel', {onClick:() => dialog.close()})});
  }
  render();
}

function deviceLoginPage(ctx) {
  let timer = null, resendTimer = null, stopped = false;
  const email = memory.email || (ctx.session.status === 'logged_out' ? ctx.session.email : null);
  const phrase = h('div', {class:'fingerprint', 'aria-live':'polite'}, 'Loading');
  const resend = button('Resend notification', {block:true, onClick:() => request()});
  resend.hidden = true;
  const card = h('div', {},
    h('p', {class:'page-note'}, 'Unlock Keyhollow on your device. Make sure the Fingerprint phrase matches the one below before approving.'),
    h('h2', {class:'fingerprint-title'}, 'Fingerprint phrase'), phrase, h('div', {class:'form-gap'}), resend,
    h('p', {class:'anon-secondary'}, 'Need another option? ', h('a', {href:href('/login')}, 'View all log in options')));
  anonFrame(ctx.root, {title:'Request sent', subtitle:'A notification was sent to your device', illustration:'mobile', card, year:yearOf(ctx.session)});
  async function request() {
    resend.hidden = true;
    try {
      const {auth_request:sent} = await write('keyhollow.session.login_with_device', {email}, {fresh:true});
      phrase.textContent = sent.fingerprint_phrase;
    } catch (error) { phrase.textContent = error.message; errorToast(error); return; }
    clearTimeout(resendTimer);
    resendTimer = setTimeout(() => { resend.hidden = false; }, 12000);
  }
  // Another device answers through Keyhollow's Infra events, so the page reads the session until it opens.
  async function poll() {
    if (stopped) return;
    try {
      const {session} = await read('keyhollow.session.get');
      if (session.status === 'unlocked') { toast('Login approved'); afterUnlock(); return; }
      if (session.two_step) { go('/2fa'); return; }
    } catch { /* the next poll tries again */ }
    timer = setTimeout(poll, 3000);
  }
  if (!email) { toast('User email missing', {variant:'error', title:'An error has occurred.'}); go('/login'); return; }
  if (ctx.session.auth_request) { phrase.textContent = ctx.session.auth_request.fingerprint_phrase; resendTimer = setTimeout(() => { resend.hidden = false; }, 12000); }
  else request();
  timer = setTimeout(poll, 3000);
  return {destroy() { stopped = true; clearTimeout(timer); clearTimeout(resendTimer); }};
}

function lockPage(ctx) {
  const password = passwordField({label:'Master password', required:true, autocomplete:'current-password'});
  const submit = button('Unlock', {variant:'primary', type:'submit', block:true});
  const form = h('form', {novalidate:true, onsubmit:async event => {
    event.preventDefault();
    if (!password.input.value) { toast('Master password is required.', {variant:'error', title:'An error has occurred.'}); return; }
    await busy(submit, async () => {
      try {
        await write('keyhollow.session.unlock', {master_password:password.input.value}, {fresh:true});
        password.input.value = '';
        afterUnlock();
      } catch (error) { errorToast(error); }
    });
  }}, password.el, submit, h('p', {class:'or'}, 'or'), button('Log out', {block:true, onClick:logOut}));
  anonFrame(ctx.root, {title:'Your vault is locked', subtitle:ctx.session.email, illustration:'lock', card:form, year:yearOf(ctx.session),
    footer:['Accessing ', h('strong', {}, HOST)]});
  password.input.focus();
  async function logOut() {
    const choice = await simpleDialog({title:'Log out', text:'Are you sure you want to log out?', type:'warning',
      buttons:[{label:'Log out', value:true, variant:'primary'}, {label:'Cancel', value:false}]});
    if (!choice) return;
    try { await write('keyhollow.session.logout', {}, {fresh:true}); go('/login'); } catch (error) { errorToast(error); }
  }
}

// Pages for entry points that cannot work here: each states its reason.
function unavailablePage(title, subtitle, illustration, reason, fields = []) {
  return ctx => {
    const card = h('div', {}, fields.map(label => textField({label, disabled:true}).el),
      withReason(button('Continue', {variant:'primary', block:true}), reason, {block:true}),
      h('p', {class:'callout'}, icon('info'), h('span', {}, reason)),
      h('p', {class:'anon-secondary'}, h('a', {href:href('/login')}, 'Use different login method')));
    anonFrame(ctx.root, {title, subtitle, illustration, card, year:yearOf(ctx.session)});
  };
}

export const AUTH_ROUTES = [
  {path:'/login', layout:'anon', page:loginPage},
  {path:'/hint', layout:'anon', page:hintPage},
  {path:'/2fa', layout:'anon', page:twoStepPage},
  {path:'/login-with-device', layout:'anon', page:deviceLoginPage},
  {path:'/lock', layout:'anon', page:lockPage},
  {path:'/login-with-passkey', layout:'anon', page:unavailablePage('Log in with passkey', 'Keep this window open and follow prompts from your browser.', 'passkey', REASONS.passkey)},
  {path:'/sso', layout:'anon', page:unavailablePage('Single sign-on', 'To log in with your SSO provider, enter your organization\'s SSO identifier to begin.', 'provider', REASONS.sso, ['SSO identifier'])},
  {path:'/signup', layout:'anon', page:unavailablePage('Create account', null, 'user', REASONS.signup, ['Email address', 'Name'])}
];
