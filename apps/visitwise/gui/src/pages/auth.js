// vw-login /login?next=…, vw-signup /signup?next=… and vw-password /password?step=sent|new: logging in is page state. The App is
// told an email address, never a password: a typed password stays in its field, is checked for its form only, and is gone
// when the page changes. The pages say so, so nobody types a password they use elsewhere. No page shows the address of an
// account to someone who is not logged in: an address that is in use is told to log in, and nothing more.
import {h, icon, link, denied, notHere} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {inline, writer, settle, remark, field, select, toast} from '../dialog.js';
import {safeNext, signedIn} from '../session.js';
import {instantLong, age, phoneOf} from '../format.js';
import {BRAND} from '../meta.js';
import {NOT_HERE} from '../links.js';

const NOTE = 'We never send or store your password, so any eight characters or more will do. Do not use one you use elsewhere.';
const input = (attrs, value = '') => h('input', {class: 'input', type: 'text', ...attrs, value});
function passwordBox(label, auto) {
  const el = input({type: 'password', autocomplete: auto, 'aria-label': label, minlength: 8});
  const eye = h('button', {type: 'button', class: 'link-btn', onclick: () => { const on = el.type === 'password'; el.type = on ? 'text' : 'password'; eye.textContent = on ? 'Hide' : 'Show'; el.focus(); }}, 'Show');
  return {el, node: h('div', {class: 'pw-wrap'}, el, eye)};
}
// One card on cream with a form; `send()` gives [tool, args], or a sentence when something is missing.
function authPage({title, heading, line, fields, submit, tool, send, done, below, wide, error}) {
  const card = h('div', {class: 'auth-card' + (wide ? ' is-wide' : '')}), ui = inline(card), w = writer(ui, {onError: error});
  const hint = h('p', {class: 'field-error', role: 'alert', hidden: true});
  const go = h('button', {type: 'submit', class: 'btn btn-primary btn-block'}, submit);
  if (tool && !allowed(tool)) denied(go);
  const settled = () => { settle(hint, send); ui.settle(); };
  card.append(...[icon('logo', 'brand-mark'), h('h1', {}, heading), line ? h('p', {class: 'page-desc'}, line) : null, h('form', {novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    const x = send();
    hint.hidden = true;
    if (typeof x === 'string') { ui.clearError(); if (x) remark(hint, x); return; }
    w.submit(x[0], x[1], done);
  }, oninput: settled, onchange: settled}, fields, hint, ui.conflictBox, ui.errorBox, go), below].filter(Boolean));
  return {title, frame: 'site', hero: 'cream', route: 'auth', cls: 'page-auth', flush: true, node: h('div', {class: 'auth'}, card)};
}
const TOO_YOUNG = 'You have to be 18 or older to open an account. A parent or guardian signs up, and adds you under Family.';
// The ZIP code of a form is outside our ten city areas.
export const zipRefusal = zip => 'Home ZIP code: ' + BRAND + ' lists clinicians in ten city areas, and ' + zip + ' is not in one of them. Enter the ZIP code you want to look for care around.';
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
  const me = signedIn(household) && household.session ? (household.patients || []).find(p => p.relationship === 'self') : null, login = '/login' + (next === '/' ? '' : '?next=' + encodeURIComponent(next));
  const first = input({autocomplete: 'given-name', 'aria-label': 'First name', maxlength: 60}), last = input({autocomplete: 'family-name', 'aria-label': 'Last name', maxlength: 60}), email = input({type: 'email', autocomplete: 'username', 'aria-label': 'Email'});
  const born = input({type: 'date', max: today, 'aria-label': 'Date of birth'}), sex = select([['', 'Choose'], ['female', 'Female'], ['male', 'Male']], '', {class: 'select', 'aria-label': 'Sex'}), zip = input({inputmode: 'numeric', maxlength: 5, 'aria-label': 'Home ZIP code'}, household.account && household.account.registered ? '' : household.home_zip || ''), phone = input({type: 'tel', 'aria-label': 'Phone'}), pw = passwordBox('Password', 'new-password');
  const agree = h('input', {type: 'checkbox', 'aria-label': 'I agree to the terms'});
  return authPage({title: 'Sign up', heading: 'Create your account', line: 'Book visits, keep your doctors and see your insurance in one place.', wide: true, tool: 'session.sign_up', submit: 'Sign up',
    error: (e, u) => {
      const why = {not_found: zipRefusal(zip.value.trim()), under_age: TOO_YOUNG}[e.code];
      if (why) { u.error(e, null, null, why); u.concerns(e.code === 'under_age' ? born : zip); return true; }
      if (!['account_exists', 'one_account'].includes(e.code)) return false; u.error(e, null, h('div', {class: 'btn-row'}, link(login, {class: 'btn btn-small btn-primary'}, 'Log in'), link('/password', {class: 'btn btn-small btn-outline'}, 'Forgot your password?'))); return true; },
    fields: [me ? h('p', {class: 'note-box'}, icon('info', 'icon'), h('span', {}, 'You are logged in as ' + me.first_name + ' ' + me.last_name + '. ', link('/account/profile', {class: 'ulink'}, 'Go to your account'), ', or sign out first if this is for someone else.')) : null, h('div', {class: 'form-grid'}, field('First name', first), field('Last name', last), field('Email', email, {cls: 'is-wide'}), field('Password', pw.node, {cls: 'is-wide', hint: 'At least eight characters.'}), field('Date of birth', born), field('Sex', sex), field('Home ZIP code', zip), field('Phone (optional)', phone)),
      h('label', {class: 'check-line'}, agree, h('span', {}, 'I agree to the ', link('/about/terms', {}, 'terms'), ' and the ', link('/about/privacy', {}, 'privacy notice'), '.')), h('p', {class: 'muted small'}, NOTE)],
    send: () => (!first.value.trim() || !last.value.trim() ? 'Enter your first and last name.' : !emailOk(email.value.trim()) ? 'Enter your email address.' : pw.el.value.length < 8 ? 'Choose a password of at least eight characters.' : !born.value ? 'Enter your date of birth.' : born.value > today || age(born.value, today) > 120 ? 'Check your date of birth: this day is not a possible one.' : age(born.value, today) < 18 ? TOO_YOUNG : !sex.value ? 'Choose the sex on your insurance card.' : !/^\d{5}$/.test(zip.value.trim()) ? 'Enter your five-digit home ZIP code.' : phoneOf(phone.value) === null ? 'Enter the phone with its area code, ten digits in all, or leave it empty.' : !agree.checked ? 'Agree to the terms to go on.'
      : ['session.sign_up', {first_name: first.value.trim(), last_name: last.value.trim(), email: email.value.trim(), birth_date: born.value, sex: sex.value, home_zip: zip.value.trim(), ...(phoneOf(phone.value) ? {phone: phoneOf(phone.value)} : {})}]),
    done: () => { pw.el.value = ''; toast('Welcome to ' + BRAND + '.'); return ctx.navigate(next === '/' ? '/account/insurance' : next); },
    below: h('div', {class: 'auth-alt'}, h('p', {}, 'Already have an account? ', link(login, {class: 'ulink'}, 'Log in')))});
}

// Forgotten or changed: ask for a link, which comes as a message, and choose a new password where it leads.
export async function passwordPage(ctx) {
  const household = await ctx.household(), acct = allowed('account.get') ? await read('account.get', {}).catch(() => null) : null, reset = acct && acct.password_reset, step = ctx.query.get('step');
  // The link of the message leads to step=new; without it, this page says that a message is on its way.
  if (reset && step !== 'new' && step !== 'again') {
    return authPage({title: 'Check your messages', heading: 'Check your messages', line: 'We sent a link to the email address you gave. Open it within one hour to choose a new password.', fields: [], submit: signedIn(household) ? 'Open your messages' : 'I have the link',
      // Logged out, the message can only be read in the mailbox: whoever has its link open goes on from here.
      send: () => { ctx.navigate(signedIn(household) ? '/messages' : '/password?step=new'); return ''; }, below: h('div', {class: 'auth-alt'}, signedIn(household) ? null : h('p', {}, 'The message is in your mailbox, not on this page. ', link('/login', {class: 'ulink'}, 'Back to log in')), h('p', {}, 'Nothing there? ', link('/password?step=again', {class: 'ulink'}, 'Send it again')))});
  }
  if (!reset && step === 'new') {
    return authPage({title: 'This link has ended', heading: 'This link has ended', line: 'A link for a new password works once, for one hour. Ask for a new one.', fields: [], submit: 'Send a new link', send: () => { ctx.navigate('/password?step=again'); return ''; }, below: h('div', {class: 'auth-alt'}, h('p', {}, link(signedIn(household) ? '/account/settings' : '/login', {class: 'ulink'}, 'Go back')))});
  }
  if (reset && step === 'new') {
    const pw = passwordBox('New password', 'new-password'), again = passwordBox('New password again', 'new-password'), tz = (household.metro && household.metro.tz_label) || '';
    return authPage({title: 'New password', heading: 'Choose a new password', line: 'You asked for this on ' + instantLong(reset.requested_at, tz) + '.' + (reset.expires_at ? ' The link works until ' + instantLong(reset.expires_at, tz) + '.' : ''), tool: 'session.reset_password', submit: 'Save the new password',
      fields: [field('New password', pw.node), field('The same again', again.node), h('p', {class: 'muted small'}, NOTE)],
      send: () => (pw.el.value.length < 8 ? 'Choose a password of at least eight characters.' : pw.el.value !== again.el.value ? 'The two passwords are not the same.' : ['session.reset_password', {reset_id: reset.reset_id}]),
      done: () => { pw.el.value = again.el.value = ''; toast('Your password is changed.'); return ctx.navigate('/'); }});
  }
  const email = input({type: 'email', autocomplete: 'username', 'aria-label': 'Email'}, (signedIn(household) && household.session && household.session.email) || '');
  return authPage({title: 'Password', heading: signedIn(household) ? 'Change your password' : 'Forgot your password?', line: 'Tell us your email address and we send you a link to choose a new one.', tool: 'session.request_password_reset', submit: 'Send the link', fields: [field('Email', email)],
    send: () => (emailOk(email.value.trim()) ? ['session.request_password_reset', {email: email.value.trim()}] : 'Enter your email address.'),
    done: () => ctx.navigate('/password?step=sent'), below: h('div', {class: 'auth-alt'}, h('p', {}, link(signedIn(household) ? '/account/settings' : '/login', {class: 'ulink'}, 'Go back')))});
}
