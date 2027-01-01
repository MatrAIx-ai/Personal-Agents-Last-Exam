// Entry points for what this App cannot do: each one opens and says plainly what is missing and what works instead.
import {h, icon, link} from '../dom.js';
import {modal, topDialog} from '../dialog.js';
import {navigate} from '../router.js';
import {costText} from '../plans-data.js';

// {title, lines, go: [address, button text], act: [button text, what it does]}
const APP = ['An app for phones is not available here. Morselog runs in the browser, and its pages fit a phone’s screen.', 'The diary is the same everywhere: open it in the phone’s browser.'];
const SOCIAL = name => ({title: 'Morselog on ' + name, lines: ['Morselog on ' + name + ' is not available here.', 'Questions about Morselog are answered under Support.'], go: ['/support', 'OPEN SUPPORT']});
const ANSWERS = {
  appstore: {title: 'Morselog for iPhone', lines: APP}, playstore: {title: 'Morselog for Android', lines: APP},
  x: SOCIAL('X'), facebook: SOCIAL('Facebook'), instagram: SOCIAL('Instagram'), youtube: SOCIAL('YouTube'),
  friend: {title: 'Add a friend', lines: ['Connecting with a friend’s diary is not available here.', 'You can still pass a recipe on: share it as text, and your friend pastes it under Import Recipe.']},
  cookies: {title: 'Cookies', lines: ['Morselog sets one cookie: it keeps you signed in until the browser closes. There are no advertising or tracking cookies, so there is nothing to switch off.'], go: ['/about/privacy', 'READ PRIVACY']},
  gold: {title: 'Pay for Gold', lines: [costText('gold'), 'Paying is not available here, and no card details are asked for.', 'You lose nothing by it: everything Morselog has from Gold already works in your account.'], go: ['/plans', 'SEE THE PLANS']},
  pro: {title: 'Morselog Pro', lines: ['Accounts for professionals are not available here.', 'A dietitian or a clinician can still see your diary: share it with them, and choose what they see.'], go: ['/more/sharing', 'OPEN SHARING']},
  barcode: {title: 'Barcodes', lines: ['Reading a barcode is not available here.', 'A packaged product is found by its brand and name, under the Brands tab of the search.'], go: ['/foods/search?scope=branded', 'SEARCH PRODUCTS']},
  translation: {title: 'Languages', lines: ['Morselog is in English only, and so are its foods. A food or a recipe of yours keeps the one name you give it, in any language you like.']},
  deleteaccount: {title: 'Delete the account', lines: ['Deleting the account is not available here.', 'You can take a copy of your records on Your Account, delete single entries where they stand, or log out.'], go: ['/more/account', 'YOUR ACCOUNT']}
};

// Leaves every open dialog and goes to a page.
const leaveTo = href => { while (topDialog()) topDialog().close(); return navigate(href); };
export function openAnswer(id, more = {}) { return openPlain({...ANSWERS[id], ...more}); }
export function openPlain({title, lines, go, act}) {
  if (document.querySelector('dialog.modal-answer')) return null;
  const m = modal({title, cls: 'modal-small modal-answer', light: true});
  m.body.append(lines.map(t => h('p', {class: 'answer-text'}, t)));
  m.foot.append(go && location.pathname !== go[0] ? h('button', {type: 'button', class: 'btn', onclick: () => leaveTo(go[0])}, go[1]) : null,
    act ? h('button', {type: 'button', class: 'btn', onclick: () => { m.close(); act[1](); }}, act[0]) : null,
    h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'OK'));
  return m;
}

// A Gold card, as the reference shows them: pale yellow, or white inside a card. UPGRADE leads to the plans.
export function goldCard({title, text, picture, white = false}) {
  return h('aside', {class: 'gold-card' + (white ? ' gold-white' : ''), 'aria-label': 'Morselog Gold'}, picture ? icon(picture, 'gold-picture') : null,
    h('div', {class: 'gold-text'}, h('strong', {}, title), h('p', {}, text)),
    h('button', {type: 'button', class: 'btn btn-dark', onclick: () => leaveTo('/plans')}, 'UPGRADE'));
}
// Under tables of sums. The rule itself is said once, in Support.
export const sumNote = () => ['≥ means “at least”. ', link('/support?topic=missing-values', {}, 'When does it stand there?')];
// The small question mark beside a title: it opens the topic in Support.
export const helpMark = (topic, about) => link('/support?topic=' + topic, {class: 'help-mark', 'aria-label': 'Help: ' + about, title: 'Help: ' + about}, icon('help'));
