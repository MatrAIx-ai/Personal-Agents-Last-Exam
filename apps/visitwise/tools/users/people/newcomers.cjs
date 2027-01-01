'use strict';
// Two people who have not signed up yet. A run on their account starts logged out with nothing on file, so signing up, the
// first insurance card, the first visit and, for Tobias, his family can all be done from the start. `sign_up`, `plan` and
// `family` are what each of them would type; seeds/index.json lists them, and nothing of it is in the seed.
module.exports = [
{
  id: 'wren-halloway', city: 'chicago', area: '773', zip: '60614',
  about: 'Wren (29) moved to Lincoln Park for a job at a museum. She has a new Aetna card in her wallet, no doctor, and has never used Visitwise: she needs an account, the card on it and a first checkup.',
  traits: ['not signed up yet', 'first insurance card', 'first visit', 'single adult'],
  sign_up: {first_name: 'Wren', last_name: 'Halloway', birth_date: '1997-04-22', sex: 'female', email: 'wren.halloway@example.com'},
  plan: {key: 'aetna', member_id: 'AET-7140-3281', group_number: 'GRP-61877'}, family: []
},
{
  id: 'tobias-lindqvist', city: 'phoenix', area: '602', zip: '85016',
  about: 'Tobias (37) drives a route for a bakery; Marisol (35) teaches. Edie (5) needs a checkup for school, and the doctor they had has retired. He has no account yet: he signs up, adds his Cigna card, then Marisol and Edie, and books for her.',
  traits: ['not signed up yet', 'partner and child to add', 'one card for the family', 'school checkup'],
  sign_up: {first_name: 'Tobias', last_name: 'Lindqvist', birth_date: '1989-10-03', sex: 'male', email: 'tobias.lindqvist@example.com'},
  plan: {key: 'cigna', member_id: 'CIG-5528-9041', group_number: 'C-30716'},
  family: [{first_name: 'Marisol', last_name: 'Lindqvist', birth_date: '1991-06-18', sex: 'female', relationship: 'spouse'}, {first_name: 'Edie', last_name: 'Lindqvist', birth_date: '2021-08-09', sex: 'female', relationship: 'child'}]
}];
