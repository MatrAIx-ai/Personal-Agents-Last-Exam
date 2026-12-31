// /login?next=…, /signup and /password, shown without the menu. They practise the steps of an account: see src/session.js for
// what is kept (never a password) and what this does not protect.
import {h, icon, link} from '../dom.js';
import {field, modal, toast} from '../dialog.js';
import {LEAST, accountEmail, emailOk, loggedOut, safeNext, setEmail, setLoggedOut} from '../session.js';

const NOTE = 'A practice log-in: a password is never sent or stored, so any one of ' + LEAST + ' or more characters works. Do not use one you use elsewhere.';
function passwordBox(label, auto) {
  const el = h('input', {type: 'password', class: 'text-input', autocomplete: auto, 'aria-label': label});
  const eye = h('button', {type: 'button', class: 'link-btn', onclick: () => { const hidden = el.type === 'password'; el.type = hidden ? 'text' : 'password'; eye.textContent = hidden ? 'HIDE' : 'SHOW'; eye.setAttribute('aria-label', (hidden ? 'Hide ' : 'Show ') + label.toLowerCase()); el.focus(); }, 'aria-label': 'Show ' + label.toLowerCase()}, 'SHOW');
  return {el, node: h('div', {class: 'password-row'}, el, eye)};
}
const emailBox = (value = '') => h('input', {type: 'email', class: 'text-input', autocomplete: 'username', 'aria-label': 'E-mail address', value});

// One card in the middle of the page. send() returns what is wrong, as [message, field], or null when it is done.
function authPage({title, heading, lead, fields, button, send, below}) {
  const problem = h('p', {class: 'inline-error', role: 'alert', hidden: true}), main = h('div', {class: 'auth-main'});
  main.append(...[h('h1', {class: 'page-title'}, heading), lead ? h('p', {class: 'page-desc'}, lead) : null,
    fields ? h('form', {novalidate: true, oninput: () => { problem.hidden = true; }, onsubmit: async ev => {
      ev.preventDefault();
      const wrong = await send(main);
      if (!wrong) return;
      problem.textContent = wrong[0]; problem.hidden = false; wrong[1].focus();
    }}, fields, problem, h('button', {type: 'submit', class: 'btn btn-primary'}, button)) : null, below].filter(Boolean));
  return {title, nav: null, bare: true, node: h('div', {class: 'auth-page'}, h('div', {class: 'card auth-card'}, h('div', {class: 'auth-brand'}, icon('logo', 'brand-mark'), h('span', {}, 'Morselog')), main)), after: () => main.querySelector('input, a.btn')?.focus()};
}
// What stands in the card once an answer has been given.
const answer = (main, title, lines, ...more) => { main.replaceChildren(h('h1', {class: 'page-title', tabindex: '-1'}, title), ...lines.map(x => h('p', {class: 'box-text'}, x)), h('div', {class: 'auth-more'}, more)); main.querySelector('h1').focus(); };

export async function loginPage(ctx) {
  const next = safeNext(ctx.query.get('next')), known = await accountEmail();
  if (!loggedOut()) return authPage({title: 'Log in', heading: 'You are logged in', lead: 'as ' + known + '.', below: h('div', {class: 'auth-more'}, link(next, {class: 'btn btn-primary'}, 'GO ON'))});
  const email = emailBox(), pw = passwordBox('Password', 'current-password');
  return authPage({title: 'Log in', heading: 'Log in', button: 'LOG IN', fields: [field('E-mail address', email), field('Password', pw.node), h('p', {class: 'form-note'}, link('/password', {}, 'Forgot your password?')), h('p', {class: 'form-note auth-note'}, 'This copy of Morselog holds one account: ' + known + '. ' + NOTE)],
    async send() {
      if (!emailOk(email.value.trim())) return ['Enter your e-mail address.', email];
      if (email.value.trim().toLowerCase() !== known.toLowerCase()) return ['No account here uses this address. The one account is ' + known + '.', email];
      if (pw.el.value.length < LEAST) return ['Enter a password of at least ' + LEAST + ' characters.', pw.el];
      pw.el.value = '';
      setLoggedOut(false);
      toast('Welcome back');
      await ctx.navigate(next);
      return null;
    }, below: h('p', {class: 'auth-more'}, 'No account yet? ', link('/signup', {}, 'Sign up'))});
}

export async function signupPage() {
  const name = h('input', {type: 'text', class: 'text-input', autocomplete: 'name', maxlength: '200', 'aria-label': 'Your name'}), email = emailBox(), pw = passwordBox('Password', 'new-password'), agree = h('input', {type: 'checkbox'});
  const out = loggedOut();
  return authPage({title: 'Sign up', heading: 'Create an account', button: 'SIGN UP', fields: [field('Your name', name), field('E-mail address', email), field('Password', pw.node, {hint: 'At least ' + LEAST + ' characters'}),
    h('label', {class: 'choice'}, agree, h('span', {}, 'I agree to the ', link('/about/terms', {}, 'Terms of Service'), ' and the ', link('/about/privacy', {}, 'Privacy'), ' page'))],
  send(main) {
    if (!name.value.trim()) return ['Enter your name.', name];
    if (!emailOk(email.value.trim())) return ['Enter your e-mail address.', email];
    if (pw.el.value.length < LEAST) return ['Choose a password of at least ' + LEAST + ' characters.', pw.el];
    if (!agree.checked) return ['Please agree to the terms first.', agree];
    pw.el.value = '';
    answer(main, 'No second account here', ['This copy of Morselog holds one account, so none was created. Nothing you typed was sent or kept.', 'You can go on with the account that is here, and change its name and targets to yours.'],
      link(out ? '/login' : '/targets', {class: 'btn btn-primary'}, out ? 'LOG IN' : 'OPEN THE PROFILE'));
    return null;
  }, below: h('p', {class: 'auth-more'}, 'Have an account? ', link('/login', {}, 'Log in'))});
}

export async function passwordPage() {
  const email = emailBox(), out = loggedOut();
  return authPage({title: 'Forgot your password', heading: 'Forgot your password?', lead: 'Enter your e-mail address to get a link for a new one.', button: 'SEND THE LINK', fields: [field('E-mail address', email)],
    send(main) {
      if (!emailOk(email.value.trim())) return ['Enter your e-mail address.', email];
      answer(main, 'No e-mail is sent from here', ['This copy of Morselog runs without the internet, so no link is on its way.', 'You do not need the old password: any one of ' + LEAST + ' or more characters logs you in.'], link(out ? '/login' : '/more/account', {class: 'btn btn-primary'}, out ? 'BACK TO LOG IN' : 'YOUR ACCOUNT'));
      return null;
    }, below: h('p', {class: 'auth-more'}, link(out ? '/login' : '/more/account', {}, out ? 'Back to log in' : 'Back to your account'))});
}

// ---- the two changes on Your Account ----
function changeDialog({title, fields, button, send, note}) {
  const m = modal({title, cls: 'modal-small'});
  const save = () => { const wrong = send(m); if (wrong) { m.error({code: 'required', message: wrong[0]}); wrong[1].focus(); } };
  m.body.append(h('form', {novalidate: true, onsubmit: ev => { ev.preventDefault(); save(); }}, fields, h('p', {class: 'form-note'}, note), h('button', {type: 'submit', hidden: true})));
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, button));
  m.body.querySelector('input').focus();
  return m;
}
export async function changeEmail(refresh) {
  const email = emailBox(await accountEmail()), pw = passwordBox('Password', 'current-password');
  return changeDialog({title: 'Change your e-mail address', button: 'SAVE', fields: [field('E-mail address', email), field('Password', pw.node)], note: 'The address is kept in this browser and is the one to log in with. Your diary does not hold it. ' + NOTE, send(m) {
    if (!emailOk(email.value.trim())) return ['Enter an e-mail address, for example name@example.com.', email];
    if (pw.el.value.length < LEAST) return ['Enter your password: any ' + LEAST + ' or more characters.', pw.el];
    pw.el.value = '';
    setEmail(email.value.trim());
    m.close(); toast('Your e-mail address is changed'); refresh();
    return null;
  }});
}
export function changePassword() {
  const old = passwordBox('Password now', 'current-password'), pw = passwordBox('New password', 'new-password'), again = passwordBox('New password again', 'new-password');
  return changeDialog({title: 'Change your password', button: 'CHANGE PASSWORD', fields: [field('Password now', old.node), field('New password', pw.node, {hint: 'At least ' + LEAST + ' characters'}), field('New password again', again.node)], note: NOTE, send(m) {
    if (old.el.value.length < LEAST) return ['Enter the password you have now.', old.el];
    if (pw.el.value.length < LEAST) return ['Choose a new password of at least ' + LEAST + ' characters.', pw.el];
    if (pw.el.value === old.el.value) return ['The new password is the same as the old one.', pw.el];
    if (pw.el.value !== again.el.value) return ['The two new passwords are not the same.', again.el];
    for (const x of [old, pw, again]) x.el.value = '';
    m.close(); toast('Your password is changed');
    return null;
  }});
}
