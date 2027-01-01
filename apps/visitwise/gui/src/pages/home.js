// vw-home /: the reference's home page from top to bottom with our own words, drawings and data: the hero search, the
// plans band, two rows of clinician cards (visitwise.search), the specialties band, three cards on how it works, the
// phone app, practices and health systems, clinicians by city, jobs and common visit reasons. Someone who is logged in
// also sees their next visits and their care team under the hero.
import {h, icon, link, notHere} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {portrait, offersVideo} from '../avatar.js';
import {carrierLogo} from '../marks.js';
import {searchBar, searchHref, pickPlan} from '../searchbar.js';
import {guideInShort, readGuide} from './guide.js';
import {catalog, visited, starsOf, providerHref, factLine, factItems, placeText, accordion, reasonHref, specialtyHref, metroName, reasonsFor, sideScroll} from '../parts.js';
import {localDate, daysBetween, dateShort, count, instantDay, timeTz, inWords} from '../format.js';
import {specialtyIcon, statusLabel, BRAND} from '../meta.js';
import {setSpecialties} from '../shell.js';
import {signedIn} from '../session.js';
import {NOT_HERE, appCode, storeBadges} from '../links.js';
import {navigate} from '../router.js';

const CARDS = 10;

function openText(start, today) {
  if (!start) return 'No open times in the next two weeks';
  const n = daysBetween(today, localDate(start));
  return 'Next available ' + (n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'on ' + dateShort(localDate(start)));
}
export function clinicianCard(r, today, extra) {
  const p = r.provider;
  const href = providerHref(p.id, {...extra, ...(r.location ? {loc: r.location.id} : {})});
  return h('article', {class: 'pcard'},
    h('div', {class: 'pcard-top'}, portrait(p, {size: 96, video: offersVideo(p)}),
      h('div', {}, link(href, {class: 'pcard-name'}, p.display_name), h('p', {class: 'pcard-spec'}, p.specialty_label || p.primary_specialty.label),
        h('div', {class: 'pcard-rating'}, starsOf(p)))),
    r.location ? h('p', {class: 'pcard-place'}, icon('pin', 'icon-sm'), placeText(r.location) + ', ' + r.location.state) : null,
    factItems(factLine(p, {accepting: r.accepting_new, status: r.patient_status}), 'pcard-tags'),
    h('p', {class: 'pcard-next'}, openText(r.next_open && r.next_open.start, today)),
    link(href, {class: 'btn btn-primary btn-block'}, 'Book online'));
}

function cardRow({key, title, sub, result, today, allHref, extra}) {
  const xs = (result.results || []).slice(0, CARDS);
  if (!xs.length) return null;
  const track = h('div', {class: 'pcards'}, xs.map(r => clinicianCard(r, today, extra)), result.total > xs.length ? h('div', {class: 'pcard pcard-more'}, link(allHref, {class: 'btn btn-outline'}, 'See more')) : null);
  const [prev, next] = sideScroll(track, () => Math.max(track.clientWidth - 24, 200), {prevLabel: 'Earlier cards', nextLabel: 'More cards', cls: 'carousel-btn'});
  return h('section', {class: 'home-' + key + ' section'},
    h('div', {class: 'section-head'},
      h('div', {}, h('h2', {class: 'section-title'}, title), h('p', {class: 'section-sub'}, sub)),
      h('div', {class: 'section-tools'}, link(allHref, {class: 'ulink'}, 'See all (' + Number(result.total || 0).toLocaleString('en-US') + ')'), prev, next)), track);
}

// The plans band: six tiles, five carriers and "See all", as the reference's; a tile opens that carrier's plans.
export function plansBand({cat, household, title, sub, onPick, cls, current = '', carrier = ''}) {
  // The carriers most people have come first; the rest keep the App's order.
  const KNOWN = [/^blue ?cross/i, /^united ?health/i, /^aetna/i, /^cigna/i, /^medicare$/i], known = c => (KNOWN.findIndex(r => r.test(c.name)) + 1) || 99;
  const none = c => (c.provider_count === 0 ? 1 : 0), carriers = [...(cat.carriers || [])].sort((a, b) => none(a) - none(b) || known(a) - known(b));
  const covered = ((household && household.patients) || []).some(p => (p.coverages || []).some(c => c.active_today));
  const choose = async c => {
    const got = await pickPlan({plans: cat.plans, carriers, household, current: {plan: current}, carrier: c || ''});
    if (got) onPick(got);
  };
  return h('section', {class: cls},
    h('div', {class: 'section-head'}, h('div', {}, h('h2', {class: 'section-title'}, title), h('p', {class: 'section-sub'}, (covered ? 'Choose a plan' : 'Add a plan') + ' to see ' + sub))),
    h('div', {class: 'carrier-tiles'}, carriers.slice(0, 5).map(c => h('button', {type: 'button', class: 'carrier-tile' + (c.id === carrier || cat.plans.some(p => p.id === current && p.carrier_id === c.id) ? ' is-on' : ''), 'aria-label': 'Plans from ' + c.name,
      onclick: () => choose(c.id)}, carrierLogo(c, {width: 124, decorative: true}))),
    h('button', {type: 'button', class: 'carrier-tile carrier-tile-more', onclick: () => choose()}, 'See all (' + carriers.length.toLocaleString('en-US') + ')')),
    h('div', {class: 'carrier-actions'}, h('button', {type: 'button', class: 'btn btn-outline', onclick: () => choose()}, current ? 'Change your insurance' : covered ? 'Choose your insurance' : 'Add your plan')));
}

// The specialties the reference lists under each city.
const CITY_LINKS = [['primary-care-doctors', 'Doctors'], ['dentists', 'Dentists'], ['pediatric-dentists', 'Pediatric Dentists'], ['pediatricians', 'Pediatricians'], ['dermatologists', 'Dermatologists'],
  ['obgyns', 'OB-GYNs'], ['psychiatrists', 'Psychiatrists'], ['therapist-counselors', 'Therapists'], ['eye-doctors', 'Eye Doctors'], ['ear-nose-throat-doctors', 'ENT Doctors'], ['urgent-care', 'Urgent Care']];
const REASON_GROUPS = [['Medical', ['obgyns', 'primary-care-doctors', 'dermatologists', 'gastroenterologists', 'ear-nose-throat-doctors']], ['Dental', ['dentists', 'orthodontists', 'oral-surgeons']],
  ['Mental health', ['psychiatrists', 'psychologists', 'therapist-counselors']], ['Vision', ['eye-doctors', 'optometrists', 'ophthalmologists']]];

export async function homePage(ctx) {
  const household = await ctx.household();
  const cat = await catalog();
  setSpecialties(cat.specialties);
  const today = await ctx.today(), inside = signedIn(household);
  const zip = household.home_zip || '';
  const spec = id => cat.specialties.find(s => s.id === id);
  const first = ['primary-care-doctors', 'family-physicians', 'internists'].map(spec).find(s => s && s.provider_count) || cat.specialties[0];
  const second = ['dentists', 'pediatricians', 'dermatologists'].map(spec).find(s => s && s.provider_count && s !== first) || cat.specialties[1];
  const metro = household.metro || {};
  // The first row is the city's best-rated primary care: the first of these specialties with a published rating, or else the
  // first one, unrated and without the claim.
  const care = [first, ...['family-physicians', 'internists', 'pediatricians'].map(spec).filter(s => s && s !== first && s.provider_count)].slice(0, 3);
  // Only those of the specialty itself, with a rating, stand under "Highly rated": a gastroenterologist who is also listed as a
  // family physician does not.
  const PRIMARY = new Set(['primary-care-doctors', 'family-physicians', 'internists']), isOf = s => p => p.primary_specialty.id === s.id || (s.id === 'primary-care-doctors' && PRIMARY.has(p.primary_specialty.id));
  const ratedOf = (r, s) => (r.results || []).filter(x => x.provider.review_count && isOf(s)(x.provider));
  const area = metro.id ? {metro: metro.id} : zip ? {zip} : {};
  const [tops, soonest, own, team, hospitals] = await Promise.all([
    Promise.all(care.map(s => read('search', {specialty_id: s.id, sort: 'rating', ...area}))),
    read('search', {specialty_id: second.id, sort: 'soonest', ...(zip ? {zip} : {})}),
    inside ? readGuide(household) : null,
    inside ? read('care_team.get', {}) : null,
    allowed('hospitals.list') ? read('hospitals.list', {}).catch(() => null) : null
  ]);

  const at = Math.max(0, tops.findIndex((r, i) => ratedOf(r, care[i]).length)), best = care[at], hasRatings = ratedOf(tops[at], best).length > 0, rated = hasRatings ? {...tops[at], results: ratedOf(tops[at], best)} : tops[at];

  // Hero. The reference's switch offers an assistant beside the classic search; ours says that it is not available here.
  const bar = searchBar({variant: 'hero', values: {zip}, catalog: cat, household});
  const hero = h('section', {class: 'home-hero'},
    h('h1', {class: 'home-title'}, 'Find a doctor nearby', h('br'), ' who takes your plan'),
    h('p', {class: 'home-sub'}, 'Not feeling well, or due for a checkup? Start here.'),
    h('div', {class: 'mode-toggle', role: 'group', 'aria-label': 'Kind of search'},
      notHere('button', {}, NOT_HERE.assistant, icon('sparkle'), 'Care assistant'), h('button', {type: 'button', class: 'is-on', 'aria-pressed': 'true', onclick: () => bar.querySelector('input').focus()}, 'Classic search')),
    bar);

  // My Visitwise, once logged in: one's next visits, the doctors saved and not visited yet, the Well Guide, and the care team of
  // those the family has visited or is about to.
  const next = ((own && own.booked) || []).filter(a => a.status === 'booked').slice(0, 3);
  const doctors = (team && team.clinicians) || [], known = doctors.filter(visited).slice(0, 4), recent = doctors.filter(c => !visited(c)).sort((a, b) => Date.parse(b.saved_at) - Date.parse(a.saved_at)).slice(0, 3);
  const chips = list => h('div', {class: 'saved-strip'}, list.map(({provider: p}) => link(providerHref(p.id), {class: 'saved-chip'}, portrait(p, {size: 48}), h('span', {}, h('span', {class: 'saved-name'}, p.display_name), h('span', {class: 'saved-spec'}, p.primary_specialty.label)))));
  const mine = !inside ? null : h('section', {class: 'home-mine', 'aria-label': 'My ' + BRAND}, h('p', {class: 'eyebrow'}, 'My ' + BRAND), h('div', {class: 'mine-cols' + (recent.length ? '' : ' no-recent')},
    h('section', {class: 'home-visits-sec'}, h('div', {class: 'section-head'}, h('h2', {class: 'section-title'}, 'Your next visits'), link('/appointments', {class: 'ulink'}, 'All appointments')),
      next.length ? h('div', {class: 'home-visits'}, next.map(a => link('/appointments/' + encodeURIComponent(a.id), {class: 'visit-line'}, portrait(a.provider, {size: 48}),
        h('span', {class: 'visit-when'}, instantDay(a.start) + ', ' + timeTz(a.start, a.tz_label)), h('span', {class: 'visit-who'}, a.provider.display_name + ' · ' + a.visit_reason.label),
        h('span', {class: 'status-chip status-' + statusLabel(a.status)[1]}, statusLabel(a.status)[0]), h('span', {class: 'visit-for'}, 'For ' + a.patient.first_name))))
        : h('p', {class: 'empty'}, 'No upcoming visits. Search above to book one.')),
    recent.length ? h('section', {class: 'home-recent'}, h('div', {class: 'section-head'}, h('h2', {class: 'section-title'}, 'Recently saved'), link('/care-team?show=saved', {class: 'ulink'}, 'See all saved')), chips(recent)) : null,
    guideInShort(own.guide),
    h('section', {class: 'home-team'}, h('div', {class: 'section-head'}, h('h2', {class: 'section-title'}, 'Your care team'), link('/care-team', {class: 'ulink'}, 'See all')),
      known.length ? chips(known) : h('p', {class: 'empty'}, 'The doctors your family visits will be here.'))));

  const plural = s => String(s.plural || s.label);
  const plans = plansBand({cat, household, cls: 'home-plans section', title: 'Find someone in your network: ' + count(cat.plans.length, 'plan') + ' to choose from',
    sub: inWords(plural(first)) + ' who take it', onPick: got => navigate(searchHref({specialty: first.id, zip, plan: got.plan, patient: got.patient}))});

  const rows = [
    cardRow({key: 'rated', title: hasRatings ? 'Highly rated ' + inWords(plural(best)) : plural(best) + ' near you',
      sub: hasRatings ? 'Ordered by what patients said after their visits' : 'In and around ' + metroName(metro), result: rated, today, allHref: searchHref({specialty: best.id, metro: metro.id, zip: metro.id ? '' : zip, sort: hasRatings ? 'rating' : ''})}),
    cardRow({key: 'soonest', title: plural(second) + ' you can see soon', sub: 'The earliest open times first', result: soonest, today, allHref: searchHref({specialty: second.id, zip})})].filter(Boolean);

  const TOP = [['primary-care-doctors', 'Primary Care'], ['dentists', 'Dentist'], ['obgyns', 'OB-GYN'], ['dermatologists', 'Dermatologist'], ['psychiatrists', 'Psychiatrist'], ['eye-doctors', 'Eye Doctor']];
  const top = TOP.filter(([id]) => spec(id)).map(([id, label]) => ({id, label, icon: spec(id).icon}));
  for (const s of cat.specialties.slice().sort((a, b) => (b.provider_count || 0) - (a.provider_count || 0))) if (top.length < 6 && !top.some(t => t.id === s.id)) top.push({id: s.id, label: s.label, icon: s.icon});
  const specs = h('section', {class: 'home-specs section'}, h('div', {class: 'section-head'}, h('h2', {class: 'section-title'}, 'What people look for most')),
    h('div', {class: 'spec-tiles'}, top.map(s => link(specialtyHref(s.id), {class: 'spec-tile'}, h('span', {class: 'spec-tile-icon'}, icon(specialtyIcon(s.icon || s.id), 'icon')), h('span', {}, s.label)))));

  const prop = (art, title, label, href) => h('article', {class: 'prop-card'}, h('img', {src: '/art/' + art + '.svg', alt: '', width: 296, height: 296}), h('h3', {}, title), link(href, {class: 'btn btn-outline'}, label));
  const props = h('section', {class: 'home-props', id: 'how-it-works', 'aria-labelledby': 'props-title'}, h('h2', {id: 'props-title'}, 'Care that fits around you'),
    h('div', {class: 'prop-cards'}, prop('prop-plan', 'See who takes your plan', 'See specialties', '/specialties'), prop('prop-reviews', 'Read what patients say', 'See doctors', searchHref({zip, sort: 'rating'})),
      prop('prop-book', 'Pick a time and book it online', 'See open times', searchHref({zip, from: today, to: today}))));

  const app = h('section', {class: 'home-app', 'aria-labelledby': 'app-title'}, h('div', {class: 'home-app-inner'},
    h('div', {class: 'home-app-text'}, h('h2', {id: 'app-title'}, 'Every visit,', h('br'), ' in your pocket'), h('p', {}, 'Find a doctor, book, and look after the whole family’s visits on your phone.'), h('div', {class: 'app-get'}, appCode(), storeBadges())),
    h('img', {class: 'home-app-art', src: '/art/app-phone.svg', alt: '', width: 696, height: 570})));

  const practices = h('section', {class: 'home-two', 'aria-labelledby': 'prac-title'}, h('img', {src: '/art/practice-desk.svg', alt: '', width: 696, height: 475}),
    h('div', {}, h('p', {class: 'eyebrow'}, BRAND + ' for private practices'), h('h2', {id: 'prac-title'}, 'Run a practice with open times to fill?'),
      h('ul', {class: 'dots'}, h('li', {}, 'Be found by patients who are looking nearby'), h('li', {}, 'Let them book online, day or night'),
        h('li', {}, 'Have calls answered by ', notHere('button', {class: 'link-btn'}, NOT_HERE.phone, 'an AI phone assistant'), h('span', {class: 'tag-new'}, 'New'))),
      link('/about/practices', {class: 'btn btn-primary'}, 'Learn about listing your practice')));

  const hosp = ((hospitals && hospitals.hospitals) || []).slice().sort((a, b) => b.provider_count - a.provider_count).slice(0, 6);
  const systems = h('section', {class: 'home-systems', 'aria-labelledby': 'sys-title'}, h('div', {}, h('p', {class: 'eyebrow'}, BRAND + ' for health systems'),
    h('h2', {id: 'sys-title'}, 'Look up doctors by hospital'), notHere('button', {class: 'btn btn-primary'}, NOT_HERE.enterprise, 'Partner with ' + BRAND)),
  h('div', {class: 'system-names'}, hosp.length ? hosp.map(x => link('/hospitals/' + encodeURIComponent(x.id), {class: 'system-name'}, x.name)) : link('/hospitals', {class: 'system-name'}, 'Browse hospitals')));

  // Clinicians by city: each city's links are read when its row opens, so only specialties with a clinician there are listed.
  const cityLinks = m => async () => {
    const got = await read('locations.get', {metro: m.id});
    const have = new Map((got.specialties || []).map(s => [s.id, s.count]));
    const medicare = cat.carriers.find(c => /^medicare$/i.test(c.name));
    const xs = CITY_LINKS.filter(([id]) => have.get(id)).map(([id, label]) => [m.name + ' ' + label, specialtyHref(id, {metro: m.id})]);
    if (medicare) xs.push([m.name + ' Medicare', '/insurance/' + encodeURIComponent(medicare.id) + '?metro=' + m.id]);
    if ((got.hospitals || []).length) xs.push([m.name + ' Hospitals', '/hospitals?metro=' + m.id]);
    xs.push(['More in ' + m.name, '/locations/' + m.id]);
    return h('div', {class: 'acc-links'}, xs.map(([t, href]) => link(href, {}, t)));
  };
  const cities = cat.metros.length ? h('section', {'aria-labelledby': 'city-title', id: 'by-city'}, h('h2', {class: 'section-title', id: 'city-title'}, 'Doctors and dentists in our ten cities'),
    h('div', {class: 'acc-grid'}, cat.metros.map(m => accordion(m.name, cityLinks(m))))) : null;

  const jobs = h('section', {class: 'home-jobs', 'aria-labelledby': 'jobs-title'}, h('div', {}, h('p', {class: 'eyebrow'}, BRAND + ' jobs'), h('h2', {id: 'jobs-title'}, 'Help people get the care they need'),
    link('/about/careers', {class: 'btn btn-primary'}, 'View job openings')), h('img', {src: '/art/jobs-team.svg', alt: '', width: 560, height: 464}));

  const groups = REASON_GROUPS.map(([label, ids]) => {
    const lists = ids.map(id => reasonsFor(cat, id)), out = [];
    for (let i = 0; out.length < 12 && lists.some(l => i < l.length); i++) for (const l of lists) if (l[i] && out.length < 12 && !out.includes(l[i])) out.push(l[i]);
    return [label, out];
  }).filter(([, xs]) => xs.length);
  const reasons = h('section', {'aria-labelledby': 'reasons-title', id: 'visit-reasons'}, h('h2', {class: 'section-title', id: 'reasons-title'}, 'Common visit reasons'),
    h('div', {class: 'acc-grid'}, groups.map(([label, xs]) => accordion(label, h('div', {class: 'acc-links'}, xs.map(r => link(reasonHref(r), {}, r.label)))))));

  return {title: 'Find a doctor and book online', frame: 'site', route: 'home', cls: 'page-home', flush: true,
    node: h('div', {class: 'home'}, hero, mine, plans, ...rows, specs, props, app, practices, systems, h('div', {class: 'home-band'}, cities, jobs, reasons))};
}
