import {el, box, p, dialog, actions, primary} from './ui.js';

const TEXTS = {
  terms: ['Terms of Service', [
    ['Using Brightwire', 'Brightwire lets you control connected devices, run routines and share your home with the people you live with. You need a Brightwire account and must be at least 13 years old to use it.'],
    ['Your account', 'Keep your password private. You are responsible for the devices you add and for the members you invite to a location.'],
    ['Safety', 'Do not rely on Brightwire as your only protection against fire, flooding or intrusion. Locks, alarms and sensors can stop responding when a device loses power or its connection.'],
    ['Changes', 'We may update these terms. When a change is significant, we will tell you in the app before it takes effect.']]],
  privacy: ['Privacy Policy', [
    ['What we collect', 'Your name and email address, the locations and rooms you set up, the devices you connect and the events those devices report.'],
    ['How we use it', 'To show the state of your home, run your routines, send notifications and keep your account secure.'],
    ['Sharing', 'Members of a location can see its devices and history. Camera sharing gives the person you choose access only for the time you set.'],
    ['Your choices', 'You can remove devices, members and locations at any time from the settings of your home.']]],
  cookies: ['Cookie Policy', [
    ['Essential cookies', 'Brightwire uses a cookie to keep you signed in while you use this site. The site cannot work without it.'],
    ['Preferences', 'If you choose Remember my ID, your email address is stored in this browser. Clear that option the next time you sign in to remove it.']]],
  incentives: ['Notice of Financial Incentives', [['Offers', 'If you opt in to news and special offers, we may send you discounts based on the kinds of devices you use. You can opt out at any time.']]],
  custom: ['Customization Service', [['Personalized suggestions', 'When this is on, Brightwire suggests routines and devices based on how you use your home.']]],
  news: ['News and special offers', [['Email updates', 'Occasional emails about new features and offers. Every email includes a link to unsubscribe.']]],
  security: ['Report Vulnerability', [['Reporting a security issue', 'If you believe you have found a security vulnerability in Brightwire, tell us what you found and how to reproduce it, and give us reasonable time to fix it before sharing it publicly. The reporting form is not available here.']]]
};
export function legal(kind) {
  const [title, parts] = TEXTS[kind];
  const dlg = dialog(title, [box('modal-body legal', parts.map(([h, t]) => [el('h3', {}, h), p('', t)])), actions(primary('Close', () => dlg.close()))]);
}
