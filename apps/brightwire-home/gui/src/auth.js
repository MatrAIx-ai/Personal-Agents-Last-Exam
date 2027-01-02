import {el, box, span, p, btn, icon, iconBtn, uid, fill, unavailable, notice} from './ui.js';
import {state, errorText} from './household.js';
import {legal} from './legal.js';

const REMEMBER = 'brightwire.remembered';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const strong = v => v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v);
const RULE = 'Use at least 8 characters, including a letter and a number.';

function line(label, attrs = {}) {
  const id = uid('a');
  const secret = attrs.type === 'password';
  const input = el('input', {id, type: 'text', placeholder: ' ', ...attrs});
  const eye = secret ? iconBtn('eyeoff', 'Show password', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    fill(eye, icon(show ? 'eye' : 'eyeoff'));
  }, {class: 'icon-btn eye'}) : null;
  const node = box('uline', input, el('label', {for: id}, label), eye);
  node.input = input;
  return node;
}
function birthday() {
  const month = el('select', {'aria-label': 'Month', required: true}, el('option', {value: ''}, 'Month'), MONTHS.map((m, i) => el('option', {value: i + 1}, m)));
  const day = line('Day', {inputmode: 'numeric', maxlength: 2, autocomplete: 'bday-day'});
  const year = line('Year', {inputmode: 'numeric', maxlength: 4, autocomplete: 'bday-year'});
  const node = box('birthday', box('uline sel', month), day, year);
  node.valid = () => {
    const m = +month.value, d = +day.input.value, y = +year.input.value;
    return m > 0 && d >= 1 && d <= 31 && y >= 1900 && y <= 2026;
  };
  node.age = () => 2026 - +year.input.value;
  return node;
}
const round = (label, attrs = {}, extra) => {
  const input = el('input', {type: 'checkbox', ...attrs});
  const node = box('round-check', el('label', {}, input, span('', label)), extra);
  node.input = input;
  return node;
};
const pill = (label, attrs = {}) => el('button', {type: 'submit', class: 'pill', ...attrs}, label);
const grey = (label, fn) => btn(label, fn, {class: 'pill grey'});
const textLink = (label, fn) => btn(label, fn, {class: 'auth-link'});

export function authPage(root, done) {
  let email = localStorage.getItem(REMEMBER) || '';
  const card = el('main', {class: 'auth-card', 'data-page': 'signin'});
  document.title = 'Sign in · Brightwire Account';
  fill(root, box('auth',
    el('header', {class: 'auth-top'}, btn('Brightwire Account', () => start(), {class: 'auth-brand'})),
    card,
    box('auth-mark', 'Brightwire Account'),
    el('footer', {class: 'auth-foot'},
      box('', textLink('Terms and Conditions', () => legal('terms')), el('strong', {}, textLink('Brightwire account Privacy Notice', () => legal('privacy'))), textLink('Notice', () => notice('Notice', 'There are no notices at this time.')), textLink('Contact us', () => unavailable('Customer support'))),
      span('', 'Copyright © 2026 Brightwire. All Rights Reserved.'))));

  function show(name, title, ...content) {
    card.dataset.step = name;
    card.className = 'auth-card' + (['email', 'password', 'choose', 'terms'].includes(name) ? ' centered' : '');
    document.title = title + ' · Brightwire Account';
    fill(card, content);
    card.querySelector('input:not([type=checkbox])')?.focus();
  }
  // A step with a form: `ready` enables the button, `submit` may throw.
  function step(fields, buttons, ready, submit) {
    const error = el('p', {class: 'auth-error', role: 'alert'});
    const form = el('form', {class: 'auth-form', novalidate: true}, fields, error, buttons);
    const go = form.querySelector('[type=submit]');
    const sync = () => { go.disabled = !ready(); };
    form.addEventListener('input', sync);
    form.addEventListener('change', sync);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!ready()) return;
      error.textContent = '';
      go.disabled = true;
      try { await submit(); } catch (err) { error.textContent = err.plain ? err.message : errorText(err); }
      sync();
    });
    sync();
    return form;
  }
  const stop = msg => { throw Object.assign(new Error(msg), {plain: true}); };
  const heading = () => el('h1', {class: 'auth-hero'}, 'One account. Any device.', el('br'), 'Just for you.');

  function start(message) {
    const f = line('Email address', {type: 'email', name: 'email', autocomplete: 'username', value: email, maxlength: 160});
    const keep = round('Remember my ID', {checked: Boolean(localStorage.getItem(REMEMBER))});
    const alt = (ic, label) => btn([span('alt-icon', ic), span('', label)], () => unavailable(label), {class: 'pill grey alt'});
    show('email', 'Sign in', heading(), p('auth-lead', 'Sign in to get started'),
      message ? p('auth-ok', message) : null,
      step([f, keep], pill('Next'), () => f.input.value.trim().length > 0, async () => {
        const v = f.input.value.trim();
        if (!validEmail(v)) stop('Enter a valid email address.');
        await state.call('account.lookup', {email: v});
        email = v;
        if (keep.input.checked) localStorage.setItem(REMEMBER, v); else localStorage.removeItem(REMEMBER);
        password();
      }),
      box('auth-links', textLink('Find ID', findId), textLink('Create account', choose)),
      alt(span('g-mark', 'G'), 'Sign in with Google'), alt(icon('qr'), 'Sign in with QR code'));
  }
  function password() {
    const f = line('Password', {type: 'password', name: 'password', autocomplete: 'current-password', maxlength: 100});
    show('password', 'Sign in', heading(), p('auth-lead', 'Enter your password'),
      btn([span('', email), icon('edit')], () => start(), {class: 'auth-who', 'aria-label': 'Change account ' + email}),
      step([el('input', {type: 'email', autocomplete: 'username', value: email, hidden: true, readonly: true}), f], pill('Sign in'), () => f.input.value.length > 0, async () => {
        await state.send('account.sign_in', {email, password: f.input.value});
        await done();
      }),
      box('auth-links', textLink('Forgot password?', forgot)));
  }
  function findId() {
    const first = line('First name', {autocomplete: 'given-name'}), last = line('Last name', {autocomplete: 'family-name'}), born = birthday();
    show('find', 'Find ID', el('h1', {}, 'Find your account ID'), p('', 'Please enter your information below.'),
      step([first, last, born], box('auth-row', grey('Back', () => start()), pill('Continue')), () => first.input.value.trim() && last.input.value.trim() && born.valid(), async () => {
        const {accounts} = await state.call('account.find_id', {name: (first.input.value.trim() + ' ' + last.input.value.trim()).slice(0, 120)});
        show('found', 'Find ID', el('h1', {}, accounts.length ? 'We found your account ID' : "We couldn't find your account ID"),
          accounts.length ? el('ul', {class: 'found'}, accounts.map(a => el('li', {}, a))) : p('', 'Check your information and try again, or create a new account.'),
          box('auth-row', grey(accounts.length ? 'Find another' : 'Try again', findId), btn('Sign in now', () => start(), {class: 'pill'})));
      }));
  }
  function forgot() {
    const f = line('Email address', {type: 'email', value: email, autocomplete: 'username', maxlength: 160});
    show('forgot', 'Reset password', el('h1', {}, 'Reset password'), p('', "Enter your account ID and we'll send you a verification code."),
      step([f], box('auth-row', grey('Back', password), pill('Continue')), () => validEmail(f.input.value), async () => {
        email = f.input.value.trim();
        const {message} = await state.send('account.request_reset', {email});
        verify(message);
      }));
  }
  function verify(message) {
    const f = line('Verification code', {inputmode: 'numeric', maxlength: 6, autocomplete: 'one-time-code'});
    const mail = el('aside', {class: 'mail-note', 'aria-label': 'Email notification'}, icon('mail'), box('', el('strong', {}, message.subject), p('', 'To ' + message.to), p('', 'Your verification code is ', el('b', {'data-code': message.code}, message.code), '. It expires in 15 minutes.')));
    document.querySelector('.mail-note')?.remove();
    root.append(mail);
    const leave = next => () => { mail.remove(); next(); };
    show('verify', 'Reset password', el('h1', {}, "Verify it's you"), p('', 'Enter the 6-digit code sent to ' + message.to + '.'),
      step([f, textLink('Resend code', async () => { try { const again = await state.send('account.request_reset', {email}); mail.remove(); verify(again.message); } catch (err) { notice('Resend code', errorText(err)); } })],
        box('auth-row', grey('Back', leave(forgot)), pill('Verify')), () => /^\d{6}$/.test(f.input.value), async () => {
          const code = f.input.value;
          await state.call('account.check_reset', {email, code});
          mail.remove();
          renew(code);
        }));
  }
  function renew(code) {
    const a = line('New password', {type: 'password', autocomplete: 'new-password', maxlength: 100}), b = line('Confirm password', {type: 'password', autocomplete: 'new-password', maxlength: 100});
    show('renew', 'Reset password', el('h1', {}, 'Create a new password'), p('', RULE),
      step([a, b], box('auth-row', grey('Cancel', () => start()), pill('Reset password')), () => a.input.value && b.input.value, async () => {
        if (!strong(a.input.value)) stop(RULE);
        if (a.input.value !== b.input.value) stop("Passwords don't match.");
        try { await state.send('account.reset_password', {email, code, password: a.input.value}); }
        catch (err) {
          if (err.code !== 'invalid_code') throw err;
          show('badcode', 'Reset password', el('h1', {}, 'Reset password'), el('p', {class: 'auth-error', role: 'alert'}, err.message), box('auth-row', grey('Cancel', () => start()), btn('Get a new code', forgot, {class: 'pill'})));
          return;
        }
        start('Your password has been reset. Sign in with your new password.');
      }));
  }
  function choose() {
    show('choose', 'Create account', el('h1', {class: 'auth-hero'}, 'One Account, Enjoy All!'), p('auth-lead', 'Enjoy the Brightwire service any time, anywhere, by signing up only once.'),
      box('auth-stack', btn('Create account for myself', terms, {class: 'pill'}), btn('Create account for child under 13', () => unavailable('Creating an account for a child'), {class: 'pill'})),
      box('auth-links', textLink('Back to sign in', () => start())));
  }
  function terms() {
    const details = kind => textLink('Details', () => legal(kind));
    const need = [round('Brightwire Service Terms and Conditions', {}, details('terms')), round('Notice of Financial Incentives', {}, details('incentives'))];
    const opts = [round('Turn on Customization Service (optional)', {}, details('custom')), round('Get news and special offers (optional)', {}, details('news'))];
    const all = round('All (optional)');
    all.input.addEventListener('change', () => opts.forEach(o => { o.input.checked = all.input.checked; }));
    opts.forEach(o => o.input.addEventListener('change', () => { all.input.checked = opts.every(x => x.input.checked); }));
    show('terms', 'Create account', el('h1', {class: 'auth-hero'}, 'Create your Brightwire account'),
      step([p('', 'Check our ', textLink('Privacy Notice', () => legal('privacy')), ' to see how we manage your data.'), need, el('hr'), p('', 'Check out the following options:'), opts, el('hr'), all],
        box('auth-row', grey('Cancel', () => start()), pill('Agree')), () => need.every(n => n.input.checked), async () => details_()));
  }
  function details_() {
    const mail = line('Email', {type: 'email', autocomplete: 'username', maxlength: 160});
    const a = line('Password', {type: 'password', autocomplete: 'new-password', maxlength: 100}), b = line('Confirm password', {type: 'password', autocomplete: 'new-password', maxlength: 100});
    const first = line('First name', {autocomplete: 'given-name', maxlength: 50}), last = line('Last name', {autocomplete: 'family-name', maxlength: 50});
    const born = birthday(), zip = line('ZIP code', {inputmode: 'numeric', maxlength: 10, autocomplete: 'postal-code'});
    const all = [mail, a, b, first, last, zip];
    show('signup', 'Create account', el('h1', {}, 'Create your Brightwire account'),
      step([mail, a, b, first, last, born, zip], box('auth-row', grey('Back', terms), pill('Next')), () => all.every(f => f.input.value.trim()) && born.valid(), async () => {
        if (!validEmail(mail.input.value)) stop('Enter a valid email address.');
        if (!strong(a.input.value)) stop(RULE);
        if (a.input.value !== b.input.value) stop("Passwords don't match.");
        if (born.age() < 13) stop('You must be at least 13 to create an account.');
        if (!/^\d{5}(-\d{4})?$/.test(zip.input.value.trim())) stop('Enter a valid ZIP code.');
        await state.send('account.sign_up', {email: mail.input.value.trim(), password: a.input.value, name: first.input.value.trim() + ' ' + last.input.value.trim()});
        await done();
      }));
  }
  start();
}
