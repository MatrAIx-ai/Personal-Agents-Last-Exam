// Staff, as the reference portal's Staff page and "View Staff Profile" show them: each caregiver as a first name and
// an initial, the services they have completed for this client, the languages they speak, and their own About text.
// Needs the view_staff_profile access.
import {el, cardHead, avatar, plural, staffName} from '../lib.js';

export async function staffPage(ctx) {
  const [roster] = await ctx.read([['porchlight.caregivers.list']]);
  const shown = [...roster.items].sort((a, b) => b.services_completed - a.services_completed || staffName(a).localeCompare(staffName(b)));
  const list = el('div', {class: 'staff-list', 'data-testid': 'roster'}, shown.map(c => el('article', {class: 'staff-card', id: 'caregiver-' + c.id, 'data-caregiver': c.id},
    el('div', {class: 'staff-head'}, avatar(c, 'xl'), el('h2', {}, staffName(c))),
    el('p', {}, el('strong', {}, 'Services Completed: '), el('span', {'data-testid': 'completed-' + c.id}, String(c.services_completed))),
    el('p', {}, el('strong', {}, 'Language Spoken: '), (c.languages || []).join(', ')),
    el('a', {href: '/staff/' + encodeURIComponent(c.id), 'data-link': true, class: 'link view-more', 'data-testid': 'profile-' + c.id}, 'View more'))));
  return {title: 'Staff', node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {class: 'h-small'}, 'Staff')),
    el('section', {class: 'card roster-card'}, cardHead('team', 'Staff', el('span', {class: 'muted'}, plural(shown.length, 'staff member', 'staff members'))), list))};
}

export async function staffProfile(ctx) {
  const id = ctx.params[0];
  const back = el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, el('a', {href: '/staff', 'data-link': true, 'data-testid': 'back-to-staff', 'aria-label': 'Back to Staff', title: 'Back to Staff'}, el('img', {src: '/img/icons/back.png', alt: '', width: 18, height: 18})));
  let c;
  try {
    [{caregiver: c}] = await ctx.read([['porchlight.caregiver.get', {id}]]);
  } catch (error) {
    if (error.code !== 'not_found') throw error;
    return {title: 'Staff member not found', node: el('section', {class: 'page'}, back, el('div', {class: 'empty big', 'data-testid': 'caregiver-missing'},
      el('h1', {}, 'We could not find that staff member'), el('p', {}, 'The link may be out of date.'), el('a', {href: '/staff', 'data-link': true, class: 'btn btn-primary'}, 'Back to staff')))};
  }
  const name = staffName(c);
  const show = (label, value, testid) => el('div', {class: 'vfield', ...(testid ? {'data-testid': testid} : {})}, el('dt', {}, label), el('dd', {}, value));
  const profile = el('section', {class: 'card profile-card', 'data-testid': 'caregiver-profile', 'data-caregiver': c.id},
    el('div', {class: 'back-head'}, back, cardHead('team', 'View Staff Profile')),
    el('div', {class: 'profile-photo'}, avatar(c, 'xxl')),
    el('div', {class: 'field-box plain'},
      el('dl', {class: 'field-col'}, show('Name', name), show('Language Spoken', (c.languages || []).join(', ') || '-')),
      el('dl', {class: 'field-col'}, show('Service Completed', String(c.services_completed), 'services-completed'))),
    el('dl', {class: 'about'}, show('About ' + name, c.about || '-', 'about')));
  return {title: name, node: el('section', {class: 'page'}, profile)};
}
