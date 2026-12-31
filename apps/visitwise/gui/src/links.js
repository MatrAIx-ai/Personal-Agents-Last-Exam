// The site's fixed links: the nine directories, the header, the phone menu and the footer, in the reference's places
// and order with our own names. A function this site does not have (NOT_HERE) keeps its place, can be clicked and says
// plainly that it is not available here.
import {h, icon, link, notHere} from './dom.js';
import {BRAND} from './meta.js';

export const DIRECTORIES = [
  ['Browse specialties', '/specialties'], ['Browse doctors', '/doctors'], ['Browse practices', '/practices'],
  ['Browse hospitals', '/hospitals'], ['Browse insurances', '/insurance'], ['Browse locations', '/locations'],
  ['Browse conditions', '/conditions'], ['Browse procedures', '/procedures'], ['Browse treatments', '/treatments']];

export const NOT_HERE = {
  app: {title: 'The phone app is not available here', text: BRAND + ' runs in the browser only. Every page works on a phone: open the site there and use the menu at the top right.'},
  assistant: {title: 'The care assistant is not available here', text: 'Describing a problem to an assistant in your own words is not part of this site. Search by specialty, condition, procedure or name instead.', alternative: ['Browse conditions', '/conditions']},
  phone: {title: 'The AI phone assistant is not available here', text: 'Practices cannot connect a phone line to ' + BRAND + ', so there is no assistant to answer their calls.', alternative: ['Practices on ' + BRAND, '/practices']},
  practice: {title: 'Practice accounts are not available here', text: ['Practices cannot join ' + BRAND + ' or manage their listings on this site. Clinicians are listed from public records.', 'If you are a patient, everything you need is on the patient side: search, book, change and review visits.'], alternative: ['How our listings work', '/about/listings']},
  ehr: {title: 'Record system connections are not available here', text: 'Electronic record systems cannot be connected to ' + BRAND + '. Open times on this site are its own.', alternative: ['How our listings work', '/about/listings']},
  developers: {title: 'Developer access is not available here', text: 'There is no public programming interface to sign up for on this site.'},
  enterprise: {title: 'Health system partnerships are not available here', text: 'Health systems cannot sign up on this site. You can still find their clinicians by hospital.', alternative: ['Browse hospitals', '/hospitals']},
  jobs: {title: 'There are no job openings here', text: BRAND + ' is a demonstration site and is not hiring.', alternative: ['About ' + BRAND, '/about']},
  social: {title: 'We have no page there', text: BRAND + ' does not run channels on other sites.', alternative: ['Help center', '/help']},
  doctorLogin: {title: 'Practice accounts are not available here', text: 'Only patients can log in on this site.', alternative: ['Log in as a patient', '/login']}
};
export const newTag = () => h('span', {class: 'tag-new'}, 'New');

const storeBadge = (name, small, ic) => notHere('button', {class: 'store-badge', 'aria-label': small + ' ' + name}, NOT_HERE.app, icon(ic, 'icon'), h('span', {}, h('small', {}, small), name));
export const storeBadges = () => h('div', {class: 'store-badges'}, storeBadge('App Store', 'Get it from the', 'app-ios'), storeBadge('Google Play', 'Get it from', 'app-android'));

// [label, href], [label, {not: key, tag: true}]
export const ABOUT_LINKS = [['Home', '/'], ['How it works', '/how-it-works'], ['About us', '/about'], ['Press', '/about/press'], ['Careers', '/about/careers'], ['Contact us', '/about/contact'], ['Help', '/help']];
export const DISCOVER_LINKS = [['Patient stories and articles', '/about/stories'], ['Practice resources', '/about/practice-resources'], ['Community standards', '/about/community-standards'],
  ['Verified reviews', '/about/verified-reviews'], ['Tech blog', '/about/tech-blog', true]];
export const DOCTOR_LINKS = [['Try our AI phone assistant', {not: 'phone'}, true], ['List your practice on ' + BRAND, '/about/practices'], ['Become an EHR partner', {not: 'ehr'}],
  ['Access ' + BRAND + ' for developers', {not: 'developers'}], ['Learn about ' + BRAND + ' for health systems', {not: 'enterprise'}]];

export function entry([label, to, isNew], cls, extra = {}) {
  const kids = [label, isNew ? newTag() : null];
  return typeof to === 'string' ? link(to, {class: cls, ...extra}, kids) : notHere('button', {class: cls}, NOT_HERE[to.not], kids);
}
export const SOCIAL = [['Posts', 'soc-posts'], ['Pictures', 'soc-pictures'], ['Community', 'soc-friends'], ['Company page', 'soc-work'], ['Videos', 'soc-video']];

// The account menu of someone who is logged in: the same list in the header, the phone menu and beside the account pages.
export const ACCOUNT_LINKS = [['Appointments', '/appointments', 'calendar', 'appointments'], ['Care team', '/care-team', 'team', 'care-team'], ['Messages', '/messages', 'mail', 'messages'],
  ['Insurance', '/account/insurance', 'card', 'insurance'], ['Family', '/account/family', 'family', 'family'], ['Reviews', '/account/reviews', 'star-line', 'reviews'],
  ['Fees', '/account/fees', 'receipt', 'fees'], ['Profile', '/account/profile', 'user', 'profile'], ['Settings', '/account/settings', 'gear', 'settings']];
