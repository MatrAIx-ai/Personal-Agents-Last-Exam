// The information pages, in our own words: vw-how-it-works /how-it-works, vw-help /help and /help/<topic>, vw-about /about
// and /about/<page>, vw-privacy-choices /privacy-choices. They say what the site does and, where the reference has a
// function this site lacks, that it is not here. DEMO, on /about and /about/terms, is the one statement that the site is a
// demonstration and what on it is made up; the other pages speak as a booking site does and lead there.
import {h, link, notHere} from '../dom.js';
import {accordion, crumbs} from '../parts.js';
import {BRAND, ZOCDOC_NOTE, MAP_NOTE} from '../meta.js';
import {NOT_HERE, appCode, storeBadges} from '../links.js';

const p = (...xs) => h('p', {}, xs), to = (href, label) => link(href, {class: 'ulink'}, label), ul = xs => h('ul', {class: 'dots'}, xs.map(x => h('li', {}, x))), ol = xs => h('ol', {class: 'nums'}, xs.map(x => h('li', {}, x)));
const go = (...xs) => h('div', {class: 'btn-row'}, xs.map(([label, href], i) => link(href, {class: 'btn ' + (i ? 'btn-outline' : 'btn-primary')}, label)));
function info(title, line, body, {trail = [], hero = 'cream'} = {}) {
  return {title, frame: 'site', hero, route: 'info', cls: 'page-info', node: h('div', {}, h('section', {class: 'info-hero' + (hero === 'sky' ? ' is-sky' : '')}, h('div', {}, h('h1', {}, title), line ? h('p', {}, line) : null)), h('div', {class: 'info'}, body), crumbs([...trail, [title, null]]))};
}

export async function howPage() {
  const row = (art, title, text, label, href) => h('div', {class: 'how-row'}, h('img', {src: '/art/' + art + '.svg', alt: '', width: 420, height: 420}), h('div', {}, h('h2', {}, title), p(text), h('div', {class: 'btn-row'}, link(href, {class: 'btn btn-outline'}, label))));
  return info('How ' + BRAND + ' works', 'From “I should see someone” to a booked visit, in a few minutes.', [
    row('prop-plan', '1. Say what you need', 'Search for a specialty, a condition, a procedure or a name, near a ZIP code or in one of our ten city areas. Add your insurance and we mark who is in network on each day.', 'Start a search', '/'),
    row('prop-reviews', '2. Compare', 'Every profile shows the offices, the open times for the next two weeks, the visit reasons and what public sources say about the clinician. Where patients have given ratings, you see the average.', 'Browse doctors', '/doctors'),
    row('prop-book', '3. Book', 'Pick a time and we hold it for ten minutes. Tell us who the visit is for and how you pay, answer a few questions, and it is booked. You can move or cancel it later.', 'See open times', '/search'),
    h('h2', {}, 'After you book'), ul(['Your visits, with reminders and calendar files, are under Appointment history.', 'Everyone your family has seen is in your care team, one click from the next visit.', 'After a visit, you can leave a review.']), go(['Find a doctor', '/'], ['Help center', '/help'])]);
}

const TOPICS = [
  ['booking', 'Booking a visit', 'Holding a time, booking for family, new and returning patients', [
    ['How do I book?', ['Open a doctor’s profile, choose a day and a time, and fill in the short form. Your time is held for ten minutes while you do.']],
    ['Can I book for my child or my partner?', ['Yes. Add them under ', to('/account/family', 'Family'), ', then choose them in the form. Someone under 18 needs a responsible adult.']],
    ['What does “new patient” mean?', ['Someone the practice has not seen before. Some visit reasons are only for returning patients; we show which.']],
    ['Why is a time gone?', ['Someone else may have booked it while you were looking. Pick another one, or look at later dates.']],
    ['Which time zone are the times in?', ['The office’s own. The letters after the time say which: ET, CT, MST or PT.']]]],
  ['changes', 'Changing or canceling', 'Moving a visit, late fees and missed visits', [
    ['How do I move a visit?', ['Open it under ', to('/appointments', 'Appointments'), ' and choose Reschedule. Moving a visit costs nothing.']],
    ['Is there a fee for canceling?', ['The terms are shown before you book and on the visit. Canceling is free until the day and time they name; after that a late fee is noted on your account. They are Visitwise’s own booking terms.']],
    ['Where do I see fees?', ['Under ', to('/account/fees', 'Fees'), '. They are only noted there; there is nothing to pay.']]]],
  ['insurance', 'Insurance', 'Adding a card, networks and paying for yourself', [
    ['How do I add my card?', ['Under ', to('/account/insurance', 'Insurance'), ', choose Add insurance and copy the member ID from the card.']],
    ['What does “in network” mean?', ['The clinician takes your plan on that date. Networks change, and not every insurer confirms them to us; where it has not, we say so.']],
    ['Can I book without insurance?', ['Yes. Choose “I’m paying for myself”; the visit is then noted as self-pay.']]]],
  ['account', 'Your account', 'Logging in, passwords and messages', [
    ['I forgot my password', ['Ask for a new one on the ', to('/password', 'password page'), '.']],
    ['Which messages do you send?', ['Bookings and changes always. Reminders, review requests and news are up to you, under ', to('/account/settings', 'Settings'), '.']],
    ['Can I get text messages?', ['No. This site cannot send any.']]]],
  ['reviews', 'Reviews', 'Who can write one and what we show', [
    ['Who can leave a review?', ['Anyone who had the visit, once it has taken place. It is under ', to('/account/reviews', 'Reviews'), ' and on the visit.']],
    ['Why do many doctors have no reviews?', ['We show a rating only where a public listing published one. We do not make ratings up.']],
    ['Can I change my review?', ['Yes, at any time.']]]],
  ['how-search-works', 'How our search works', 'Who is listed and in what order', [
    ['Who is listed?', ['Clinicians and clinics in ten city areas, taken from public sources. Nobody pays to be listed. ', to('/about/listings', 'How our listings work')]],
    ['How are results ordered?', ['By the soonest open time, unless you choose distance or rating. There are no paid places.']],
    ['Why does someone not show up?', ['They may have no open time in the days you chose, be farther than the distance you set, or be out of network for your plan. Remove a filter or look at later dates.']]]]
];
const answers = t => t[3].map(([q, a]) => accordion(q, h('p', {}, a)));

export async function helpPage(ctx) {
  const q = (ctx.query.get('q') || '').trim(), words = q.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const hits = words.length ? TOPICS.flatMap(t => t[3].map(([ask, a]) => ({t, ask, a}))).filter(x => { const text = (x.ask + ' ' + x.a.map(y => (typeof y === 'string' ? y : y.textContent)).join(' ')).toLowerCase(); return words.some(w => text.includes(w.replace(/s$/, ''))); }) : [];
  const box = h('input', {class: 'input', type: 'search', placeholder: 'What do you need help with?', 'aria-label': 'Search the help center', value: q});
  const r = info('Help center', 'Answers about finding a doctor, booking, insurance and your account.', [
    q ? h('div', {class: 'faq'}, h('h2', {}, hits.length ? 'Answers for “' + q + '”' : 'Nothing found for “' + q + '”'), hits.map(x => accordion(x.ask, h('p', {}, x.a), {open: hits.length === 1})), hits.length ? null : p('Try one of the topics below.')) : null,
    h('h2', {}, 'Topics'), h('div', {class: 'info-cards'}, TOPICS.map(([id, t, line]) => link('/help/' + id, {class: 'info-card'}, h('b', {}, t), h('span', {class: 'small muted'}, line)))),
    h('h2', {}, 'Still stuck?'), p('See ', to('/about/contact', 'how to reach us'), '.')], {hero: 'sky'});
  r.title = 'Help center';
  r.node.querySelector('.info-hero > div').append(h('form', {class: 'help-search', role: 'search', onsubmit: ev => { ev.preventDefault(); ctx.navigate('/help' + (box.value.trim() ? '?q=' + encodeURIComponent(box.value.trim()) : '')); }}, box, h('button', {type: 'submit', class: 'btn btn-primary'}, 'Search')));
  return r;
}
export async function helpTopicPage(ctx) {
  const t = TOPICS.find(x => x[0] === ctx.params.id);
  if (!t) return info('We have no such topic', 'The help center lists them all.', go(['Help center', '/help']), {trail: [['Help center', '/help']]});
  return info(t[1], t[2] + '.', [h('div', {class: 'faq'}, answers(t)), h('h2', {}, 'More topics'), ul(TOPICS.filter(x => x !== t).map(x => to('/help/' + x[0], x[1])))], {trail: [['Help center', '/help']], hero: 'sky'});
}

const DEMO = ['This is a demonstration site, made for research on how people and software book care. It is not a real booking service: nothing you book, cancel or write here reaches a doctor’s office, an insurer or anyone else.',
  'The clinicians, practices and hospitals are real and come from public sources. None of them has joined or endorsed this site.',
  'The open times, cancellation terms, fees and questions before a visit are made up. So are some of the insurance networks, and every account, visit and message.'];

const ABOUT = {
  '': ['About ' + BRAND, 'A place to find a doctor nearby and book online.', () => [p(BRAND + ' brings together who practices near you, when they have time, and whether they take your plan. It covers ten city areas, from New York to San Jose.'),
    h('h2', {id: 'demonstration'}, 'A demonstration site'), DEMO.map(x => p(x)), p('Please do not enter real personal or health information.'), h('h2', {}, 'Find out more'),
    ul([to('/how-it-works', 'How it works'), to('/about/listings', 'How our listings work'), to('/about/community-standards', 'Community standards'), to('/about/terms', 'Terms of use'), to('/about/contact', 'Contact us')]), go(['Find a doctor', '/'], ['Browse locations', '/locations'])]],
  listings: ['How our listings work', 'Where the clinicians on ' + BRAND + ' come from, and what we add.', () => [h('h2', {}, 'From public records'), p('Names, specialties, schools, offices, phone numbers and hospital ties come from files the Centers for Medicare & Medicaid Services publishes: the Doctors and Clinicians file and the National Provider Identifier registry. It does not endorse this site.'),
    p('A small number of clinicians in Los Angeles are listed from another public site. ' + ZOCDOC_NOTE), p('Where a record has nothing, we say “Not listed”. We do not make up photos, ratings, reviews or biographies.'),
    h('h2', {}, 'What is our own'), ul(['Open times, cancellation terms, fees and the questions before a visit are ours. No practice has published them.', 'Which visit reasons a clinician offers is ours as well: they are the usual ones of the specialty, unless a listing named them.', 'Where no insurer publishes that a clinician is in its network, the network shown is ours too, and it is marked “not confirmed by the insurer”.']), p('What that means for a visit booked here is on ', to('/about', 'About ' + BRAND), '.'),
    h('h2', {}, 'Maps'), p(MAP_NOTE + ' Names of neighborhoods are mostly from the U.S. Board on Geographic Names; a few are placed by us, to within about a mile. The data is in the public domain, and none of these sources endorses this site.'), h('h2', {}, 'Is something wrong?'), p('Listings here cannot be corrected through the site. The source is the registry itself: a clinician can change their record there.')]],
  'verified-reviews': ['Verified reviews', 'What a review on ' + BRAND + ' stands for.', () => [ul(['Only someone who had the visit can review it, once it has taken place.', 'Published reviews come from public listings. We reword their text and keep their stars, date and the name as it was shown.', 'Your own review shows as yours, apart from the published ones, and does not change the published rating.', 'Nobody can pay to add, change or remove a review.']), go(['Your reviews', '/account/reviews'], ['Community standards', '/about/community-standards'])]],
  'community-standards': ['Community standards', 'A few rules that keep reviews useful and kind.', () => [h('h2', {}, 'Do'), ul(['Write about your own visit: how you were received, how long you waited, whether things were explained.', 'Be fair, and keep it about the visit.']), h('h2', {}, 'Don’t'), ul(['Share anyone’s health details, full name or contact details.', 'Insult, threaten or discriminate.', 'Write for someone else, or for a reward.']), h('h2', {}, 'If a review breaks these rules'), p('It is not shown.')]],
  stories: ['Patient stories and articles', 'There are no articles here yet.', () => [p(BRAND + ' does not publish a magazine. For questions about booking and insurance, the help center has short answers.'), go(['Help center', '/help'], ['Find a doctor', '/'])]],
  'practice-resources': ['Practice resources', 'Guides for practices are not available here.', () => [p('Practices cannot join or manage a listing here, so there is no material for them. What we show about a practice, and where it comes from, is explained on the listings page.'), go(['How our listings work', '/about/listings'])]],
  'tech-blog': ['Tech blog', 'There is no tech blog here.', () => [p('How the site is built is not written up on these pages.'), go(['About ' + BRAND, '/about'])]],
  press: ['Press', 'There is no press office here.', () => [p(BRAND + ' has no press releases, media kit or spokesperson.'), go(['About ' + BRAND, '/about'])]],
  careers: ['Careers', 'There are no job openings here.', () => [p(BRAND + ' is not hiring. If that changes, openings will be listed on this page.'), go(['About ' + BRAND, '/about'])]],
  contact: ['Contact us', 'The quickest answers are in the help center.', () => [h('h2', {}, 'About a visit'), p('Every visit has its own page under ', to('/appointments', 'Appointments'), ': see it, move it, cancel it or change your answers there.'), p('Please do not phone the office about it. A visit booked here is not in the office’s calendar, so nobody there can look it up or change it.'), h('h2', {}, 'About ' + BRAND), p('We have no phone line or mailbox of our own. The help center covers booking, insurance, your account and reviews.'), h('h2', {}, 'In an emergency'), p('Call 911. Do not use this site.'), go(['Help center', '/help'], ['Your appointments', '/appointments'])]],
  practices: ['List your practice on ' + BRAND, 'What patients see, and why you cannot sign up here.', () => [p('Patients find practices by specialty, place and insurance, compare open times and book online.'), p('Practices cannot create an account or change a listing here. Clinicians are listed from public records and, for a few, from another public site.'),
    h('div', {class: 'btn-row'}, notHere('button', {class: 'btn btn-primary'}, NOT_HERE.practice, 'Get started'), link('/practices', {class: 'btn btn-outline'}, 'See practices on ' + BRAND))]],
  app: ['The ' + BRAND + ' app', 'There is no phone app to download.', () => [p('Every page works in your phone’s browser, with the same functions as on a computer.'), h('div', {class: 'app-get'}, appCode(), storeBadges())]],
  terms: ['Terms of use', 'The short version, in plain words.', () => [h('h2', {}, 'What this site is'), ul([...DEMO, 'It takes no payment. Fees are only noted on an account.']), h('h2', {}, 'Using it'), ul(['Nothing here is medical advice. Ask a clinician about your health; in an emergency call 911.', 'Listings come from public sources and may be out of date.', 'Do not enter real personal or health information.', 'Do not use the site to harass anyone listed on it.'])]],
  privacy: ['Privacy', 'What the site keeps, and what it does not.', () => [ul(['What you do here (visits, plans, reviews, messages) is kept with this site only. It is passed on to nobody.', 'Passwords are never sent or stored.', 'The site loads nothing from other companies: no ads, no trackers, no outside maps.', 'One cookie keeps you connected while the site is open. There are no others.']), p('Read ', to('/about/terms', 'what this site is'), ' before you enter anything about yourself.'), go(['Your privacy choices', '/privacy-choices'])]],
  'consumer-health': ['Consumer health information', 'How we treat what you tell us about your health.', () => [p('A visit reason or an answer to a question before a visit says something about your health. On ' + BRAND + ' it is used only to show and book your visits. It is not shared, sold or used for advertising.'), go(['Privacy', '/about/privacy'])]]
};
export async function aboutPage(ctx) {
  const page = ABOUT[ctx.params.id || ''];
  if (!page) return info('We have no such page', 'You may have followed an old link.', go(['About ' + BRAND, '/about'], ['Home', '/']), {trail: [['About us', '/about']]});
  return info(page[0], page[1], page[2](), {trail: ctx.params.id ? [['About us', '/about']] : []});
}

export async function privacyChoicesPage() {
  const row = (label, line, state) => h('div', {class: 'switch-row'}, h('div', {}, p(h('b', {}, label)), h('p', {class: 'muted small'}, line)), h('span', {class: 'always-on'}, state));
  return info('Your privacy choices', 'There is little to choose, because we collect little.', h('div', {class: 'card'}, row('What the site needs', 'One cookie that keeps you connected while the site is open.', 'Always on'), row('Measuring how the site is used', 'We do not measure it.', 'Not used'), row('Ads and social media', 'There are none, and nothing about you is sold or shared.', 'Not used'), h('p', {class: 'small'}, 'Messages from us are a separate choice, under ', to('/account/settings', 'Settings'), '.')), {trail: [['Privacy', '/about/privacy']]});
}
