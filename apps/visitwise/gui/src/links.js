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
  assistant: {title: 'The care assistant is not available here', text: 'Describing a problem to an assistant in your own words is not possible here. Search by specialty, condition, procedure or name instead.', alternative: ['Browse conditions', '/conditions']},
  phone: {title: 'The AI phone assistant is not available here', text: 'Practices cannot connect a phone line to ' + BRAND + ', so there is no assistant to answer their calls.', alternative: ['Practices on ' + BRAND, '/practices']},
  practice: {title: 'Practice accounts are not available here', text: ['Practices cannot join ' + BRAND + ' or manage their listings. Clinicians are listed from public sources.', 'If you are a patient, everything you need is on the patient side: search, book, change and review visits.'], alternative: ['How our listings work', '/about/listings']},
  ehr: {title: 'Record system connections are not available here', text: 'Electronic record systems cannot be connected to ' + BRAND + '. The open times shown are our own.', alternative: ['How our listings work', '/about/listings']},
  developers: {title: 'Developer access is not available here', text: 'There is no public programming interface to sign up for.'},
  enterprise: {title: 'Health system partnerships are not available here', text: 'Health systems cannot sign up. You can still find their clinicians by hospital.', alternative: ['Browse hospitals', '/hospitals']},
  jobs: {title: 'There are no job openings here', text: BRAND + ' is not hiring.', alternative: ['About ' + BRAND, '/about']},
  social: {title: 'We have no page there', text: BRAND + ' does not run channels on other sites.', alternative: ['Help center', '/help']},
  qr: {title: 'The QR code is not available here', text: 'It would lead to a phone app, and there is none. ' + BRAND + ' runs in the browser: open the site on your phone and use the menu at the top right.'},
  location: {title: 'Your current location is not available here', text: BRAND + ' does not ask your device where you are. A search starts from the ZIP code on your profile, or from the place you type in the search bar.', alternative: ['Change where searches start', '/account/profile']},
  outsideMap: {title: 'Outside maps are not available here', text: BRAND + ' does not open other companies’ maps. Each doctor’s profile has the full address under “Get directions”, with a button to copy it for your maps app.'},
  mapError: {title: 'Map corrections are not available here', text: 'The map is drawn from files of the U.S. Census Bureau, so a wrong street or name cannot be corrected through ' + BRAND + '.', alternative: ['About our maps', '/about/listings']},
  officeMessage: {title: 'Messages to the office are not available here', text: ['A doctor’s office cannot read messages sent from ' + BRAND + '.', 'An upcoming visit has a page of its own: move it, cancel it, answer the questions or add a note there. The office cannot look it up.'], alternative: ['Your appointments', '/appointments']},
  videoRoom: {title: 'Joining a video visit is not available here', text: [BRAND + ' has no video room, so a video visit cannot take place on this page.', 'You can move or cancel it here, or book an office visit instead.']},
  formUpload: {title: 'Uploading forms is not available here', text: [BRAND + ' keeps no files. Type your answers to the questions on this page instead.', 'If you have a form on paper, take it with you to the visit.']},
  cardPhoto: {title: 'A photo of your card is not available here', text: BRAND + ' keeps no photos. Choose “Add insurance” and type the member ID and the group number from the card: that is all a booking needs.'},
  permissions: {title: 'Permissions are not available here', text: BRAND + ' does not ask your device for anything: not where you are, not its camera, and it sends it no alerts. So there is nothing to allow or to take back.', alternative: ['Your privacy choices', '/privacy-choices']},
  doctorLogin: {title: 'Practice accounts are not available here', text: 'Only patients can log in.', alternative: ['Log in as a patient', '/login']}
};
// Sending a link through another company's app.
export const shareBy = app => ({title: 'Sharing by ' + app + ' is not available here', text: BRAND + ' does not open other apps or send anything for you. Choose “Copy link” and paste it where you want it.'});
export const newTag = () => h('span', {class: 'tag-new'}, 'New');

const storeBadge = (name, small, ic) => notHere('button', {class: 'store-badge', 'aria-label': small + ' ' + name}, NOT_HERE.app, icon(ic, 'icon'), h('span', {}, h('small', {}, small), name));
// The phone app where the reference has it on a wide window: a QR code to scan, here a drawing that is no code, beside the stores.
export const appCode = () => notHere('button', {class: 'app-qr', 'aria-label': 'QR code for the phone app', title: 'QR code for the phone app'}, NOT_HERE.qr, icon('qr', ''));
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

// The account menu of someone who is logged in: the same list in the header, the phone menu and beside the account pages. The
// reference's four entries come first, then the pages it keeps inside its settings or has under other names.
export const MAIN_LINKS = [['My ' + BRAND, '/', 'heart', 'home'], ['Well Guide', '/well-guide', 'check', 'well-guide'], ['Appointment history', '/appointments', 'calendar', 'appointments'], ['Settings', '/account/settings', 'gear', 'settings']];
export const ACCOUNT_LINKS = [...MAIN_LINKS, ['Care team', '/care-team', 'team', 'care-team'], ['Messages', '/messages', 'mail', 'messages'],
  ['Insurance', '/account/insurance', 'card', 'insurance'], ['Family', '/account/family', 'family', 'family'], ['Reviews', '/account/reviews', 'star-line', 'reviews'],
  ['Fees', '/account/fees', 'receipt', 'fees'], ['Profile', '/account/profile', 'user', 'profile']];
