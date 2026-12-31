// vw-login /login?next=…, vw-signup /signup?next=… and vw-password /password?step=new: logging in is page state. The App is
// told an email address, never a password: a typed password stays in its field, is checked for its form only, and is gone
// when the page changes. The pages say so, so nobody types a password they use elsewhere.
import {h, icon, link, denied, notHere} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {inline, writer, field, select, toast} from '../dialog.js';
import {safeNext, signedIn} from '../session.js';
import {instantLong} from '../format.js';
import {BRAND} from '../meta.js';
import {NOT_HERE} from '../links.js';

const NOTE = 'This is a demonstration site. Your password is never sent or stored, so any one of eight characters or more works. Do not use one you use elsewhere.';
const input = (attrs, value = '') => h('input', {class: 'input', type: 'text', ...attrs, value});
function passwordBox(label, auto) {
  const el = input({type: 'password', autocomplete: auto, 'aria-label': label, minlength: 8});
  const eye = h('button', {type: 'button', class: 'link-btn', onclick: () => { const on = el.type === 'password'; el.type = on ? 'text' : 'password'; eye.textContent = on ? 'Hide' : 'Show'; el.focus(); }}, 'Show');
  return {el, node: h('div', {class: 'pw-wrap'}, el, eye)};
}
// One card on cream with a form; `send()` gives [tool, args], or a sentence when something is missing.
function authPage({title, heading, line, fields, submit, tool, send, done, below, wide}) {
  const card = h('div', {class: 'auth-card' + (wide ? ' is-wide' : '')}), ui = inline(card), w = writer(ui, {});
  const hint = h('p', {class: 'field-error', role: 'alert', hidden: true});
  const go = h('button', {type: 'submit', class: 'btn btn-primary btn-block'}, submit);
  if (tool && !allowed(tool)) denied(go);
  card.append(...[icon('logo', 'brand-mark'), h('h1', {}, heading), line ? h('p', {class: 'page-desc'}, line) : null, h('form', {novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    const x = send();
    hint.hidden = typeof x !== 'string';
    if (typeof x === 'string') { hint.textContent = x; return; }
    w.submit(x[0], x[1], done);
  }}, fields, hint, ui.conflictBox, ui.errorBox, go), below].filter(Boolean));
  return {title, frame: 'site', hero: 'cream', route: 'auth', cls: 'page-auth', flush: true, node: h('div', {class: 'auth'}, card)};
}
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export async function loginPage(ctx) {
  const household = await ctx.household(), next = safeNext(ctx.query.get('next'));
  if (signedIn(household) && household.session) return authPage({title: 'Log in', heading: 'You are logged in', line: 'as ' + household.session.email, fields: [], submit: 'Go on', send: () => { ctx.navigate(next); return ''; }, below: null});
  const email = input({type: 'email', autocomplete: 'username', 'aria-label': 'Email'}, ctx.query.get('email') || ''), pw = passwordBox('Password', 'current-password');
  return authPage({title: 'Log in', heading: 'Log in to ' + BRAND, tool: 'session.sign_in', submit: 'Log in', fields: [field('Email', email), field('Password', pw.node), h('p', {class: 'small'}, link('/password', {}, 'Forgot your password?')), h('p', {class: 'muted small'}, NOTE)],
    send: () => (!emailOk(email.value.trim()) ? 'Enter your email address.' : pw.el.value.length < 8 ? 'Enter a password of at least eight characters.' : ['session.sign_in', {email: email.value.trim()}]),
    done: () => { pw.el.value = ''; toast('Welcome back.'); return ctx.navigate(next); },
    below: h('div', {class: 'auth-alt'}, h('p', {}, 'New to ' + BRAND + '? ', link('/signup' + (next === '/' ? '' : '?next=' + encodeURIComponent(next)), {class: 'ulink'}, 'Sign up')), h('p', {}, 'A doctor or practice? ', notHere('button', {class: 'link-btn'}, NOT_HERE.doctorLogin, 'Practice log in')))});
}

export async function signupPage(ctx) {
  const household = await ctx.household(), next = safeNext(ctx.query.get('next')), today = await ctx.today();
  if (household.account && household.account.registered) return authPage({title: 'Sign up', heading: 'You already have an account', line: 'There is one ' + BRAND + ' account here, for ' + household.account.email + '.', fields: [], submit: 'Log in instead', send: () => { ctx.navigate('/login?email=' + encodeURIComponent(household.account.email) + (next === '/' ? '' : '&next=' + encodeURIComponent(next))); return ''; }});
  const first = input({autocomplete: 'given-name', 'aria-label': 'First name', maxlength: 60}), last = input({autocomplete: 'family-name', 'aria-label': 'Last name', maxlength: 60}), email = input({type: 'email', autocomplete: 'username', 'aria-label': 'Email'}, (household.account && household.account.email) || '');
  const born = input({type: 'date', max: today, 'aria-label': 'Date of birth'}), sex = select([['', 'Choose'], ['female', 'Female'], ['male', 'Male']], '', {class: 'select', 'aria-label': 'Sex'}), zip = input({inputmode: 'numeric', maxlength: 5, 'aria-label': 'Home ZIP code'}, household.home_zip || ''), phone = input({type: 'tel', 'aria-label': 'Phone'}), pw = passwordBox('Password', 'new-password');
  const agree = h('input', {type: 'checkbox', 'aria-label': 'I agree to the terms'});
  return authPage({title: 'Sign up', heading: 'Create your account', line: 'Book visits, keep your doctors and see your insurance in one place.', wide: true, tool: 'session.sign_up', submit: 'Sign up',
    fields: [h('div', {class: 'form-grid'}, field('First name', first), field('Last name', last), field('Email', email, {cls: 'is-wide'}), field('Password', pw.node, {cls: 'is-wide', hint: 'At least eight characters.'}), field('Date of birth', born), field('Sex', sex), field('Home ZIP code', zip), field('Phone (optional)', phone)),
      h('label', {class: 'check-line'}, agree, h('span', {}, 'I agree to the ', link('/about/terms', {}, 'terms'), ' and the ', link('/about/privacy', {}, 'privacy notice'), '.')), h('p', {class: 'muted small'}, NOTE)],
    send: () => (!first.value.trim() || !last.value.trim() ? 'Enter your first and last name.' : !emailOk(email.value.trim()) ? 'Enter your email address.' : pw.el.value.length < 8 ? 'Choose a password of at least eight characters.' : !born.value ? 'Enter your date of birth.' : !sex.value ? 'Choose the sex on your insurance card.' : !/^\d{5}$/.test(zip.value.trim()) ? 'Enter your five-digit home ZIP code.' : !agree.checked ? 'Agree to the terms to go on.'
      : ['session.sign_up', {first_name: first.value.trim(), last_name: last.value.trim(), email: email.value.trim(), birth_date: born.value, sex: sex.value, home_zip: zip.value.trim(), ...(phone.value.trim() ? {phone: phone.value.trim()} : {})}]),
    done: () => { pw.el.value = ''; toast('Welcome to ' + BRAND + '.'); return ctx.navigate(next === '/' ? '/account/insurance' : next); },
    below: h('div', {class: 'auth-alt'}, h('p', {}, 'Already have an account? ', link('/login', {class: 'ulink'}, 'Log in')))});
}

// Forgotten or changed: ask for a link (it comes as a message on the account), then choose a new password.
export async function passwordPage(ctx) {
  const household = await ctx.household(), acct = allowed('account.get') ? await read('account.get', {}).catch(() => null) : null, reset = acct && acct.password_reset;
  if (reset) {
    const pw = passwordBox('New password', 'new-password'), again = passwordBox('New password again', 'new-password'), tz = (household.metro && household.metro.tz_label) || '';
    return authPage({title: 'New password', heading: 'Choose a new password', line: 'You asked for this on ' + instantLong(reset.requested_at, tz) + '.' + (reset.expires_at ? ' The link works until ' + instantLong(reset.expires_at, tz) + '.' : ''), tool: 'session.reset_password', submit: 'Save the new password',
      fields: [field('New password', pw.node), field('The same again', again.node), h('p', {class: 'muted small'}, NOTE)],
      send: () => (pw.el.value.length < 8 ? 'Choose a password of at least eight characters.' : pw.el.value !== again.el.value ? 'The two passwords are not the same.' : ['session.reset_password', {reset_id: reset.reset_id}]),
      done: () => { pw.el.value = again.el.value = ''; toast('Your password is changed.'); return ctx.navigate('/'); }});
  }
  const email = input({type: 'email', autocomplete: 'username', 'aria-label': 'Email'}, (signedIn(household) && household.session && household.session.email) || '');
  return authPage({title: 'Password', heading: signedIn(household) ? 'Change your password' : 'Forgot your password?', line: 'Tell us your email address and we send you a link to choose a new one.', tool: 'session.request_password_reset', submit: 'Send the link', fields: [field('Email', email)],
    send: () => (emailOk(email.value.trim()) ? ['session.request_password_reset', {email: email.value.trim()}] : 'Enter your email address.'),
    done: () => { toast('We sent a message with the link. You can also go on here.'); return ctx.navigate('/password?step=new'); }, below: h('div', {class: 'auth-alt'}, h('p', {}, link(signedIn(household) ? '/account/settings' : '/login', {class: 'ulink'}, 'Go back')))});
}
