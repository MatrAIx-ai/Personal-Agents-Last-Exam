// The Care Recipient Profile, as the reference portal shows it: one "Demographic Detail" card with the person's
// picture and their name, gender, email address, contact number, date of birth, marital status, religion, nationality,
// language and address, in the reference portal's order; a value the agency does not have reads "-".
// The agency shares it with a family member through the view_client_profile access.
import {el, cardHead, avatar, dateMonthDay, phone} from '../lib.js';

export default async function recipientPage(ctx) {
  const client = ctx.account.client, p = client.profile;
  const head = el('div', {class: 'page-head'}, el('h1', {class: 'h-small'}, 'Care Recipient Profile'));
  if (!p) return {title: 'Care Recipient Profile', node: el('section', {class: 'page'}, head, el('div', {class: 'empty', 'data-testid': 'profile-not-shared'},
    el('h2', {}, 'The profile is not shared with you'), el('p', {}, 'The agency decides which family members see ' + client.name + '\'s profile. Ask the care team if you need it.')))};
  const show = (label, value, testid) => el('div', {class: 'vfield', 'data-testid': testid}, el('dt', {}, label), el('dd', {}, value || '-'));
  const born = p.date_of_birth ? dateMonthDay(p.date_of_birth).replace(/^(\w+\s\d+)$/, '$1, ' + p.date_of_birth.slice(0, 4)) : null;
  const card = el('section', {class: 'card profile-card recipient-card', 'data-testid': 'recipient'},
    cardHead('person', 'Demographic Detail'),
    el('div', {class: 'recipient-body'},
      avatar({id: client.person_id, name: client.name}, 'xxl'),
      el('div', {class: 'field-box plain'},
        el('dl', {class: 'field-col'},
          show('Care Recipient Name', client.name, 'name'), show('Email Address', p.email, 'email'), show('DOB', born, 'dob'), show('Religion', p.religion, 'religion'), show('Language Spoken', p.language, 'language')),
        el('dl', {class: 'field-col'},
          show('Gender', p.gender, 'gender'), show('Contact Number', phone(p.phone), 'phone'), show('Marital Status', p.marital_status, 'marital-status'), show('Nationality', p.nationality, 'nationality'), show('Address', client.address, 'address')))));
  return {title: 'Care Recipient Profile', node: el('section', {class: 'page'}, head, card)};
}
