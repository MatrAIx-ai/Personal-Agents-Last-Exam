'use strict';
// Dani's Notes. created/updated are New York local times.
const n = (key, title, body, created, extra = {}) => ({ key, title, body, created, updated: extra.updated || created, tags: extra.tags || [], pinned: !!extra.pinned, revisions: extra.revisions || [] });

const NOTES = [
  n('parking', 'Parking ticket appeal (Jan 2025)',
    'Citation PC-2025-118842, Elm St meter 3-117, Jan 17.\nPhotos of FAIL display: 6:41 pm (phone camera roll, "Elm meter").\nHearing moved to Mar 18, 2:30, Room 104. Bring printed photos + card statement showing no charge.\nResult: dismissed (Mar 19).',
    '2025-01-24 21:15', { tags: ['admin'], updated: '2025-03-19 15:20' }),
  n('books', 'Books',
    'Read: Covenant of Water, Tom Lake, Demon Copperhead.\nWant: The Bee Sting (on hold), Intermezzo, James.\nMama recommends: anything by Ivo Andric (in Croatian, she says, "or it doesn\'t count").',
    '2025-03-02 22:10', { tags: ['personal'], updated: '2026-11-18 08:30' }),
  n('running', 'Running plan',
    'Mon rest, Tue 5k easy, Thu intervals 6x400, Sat long run (build to 12k by June).\nShoes: replace after 600 km. Current pair from Feb 2026.',
    '2025-03-03 07:05', { tags: ['personal'] }),
  n('budget', 'Budget 2026',
    'Rent 1,690 from Sept. Car 0 (paid off!). Savings target 600/mo.\nWedding: dress 240, shoes 90, gift 300, travel ~250 (gas + lake house share).\nChristmas gifts cap 400.',
    '2026-01-04 20:30', { tags: ['money'], updated: '2026-10-15 21:02' }),
  n('moh', 'Maid of honor - to do',
    '- Shower games (Jan 30 at Aunt Ruth\'s)\n- Toast draft (keep under 4 min!!)\n- Emergency kit: safety pins, stain pen, flats, mints, tissues\n- Help Maya with seating chart\n- Bachelorette: talk after holidays\n- Ask Jonah\'s sister about the reception playlist',
    '2025-12-22 08:40', { tags: ['wedding'], updated: '2026-11-16 21:40' }),
  n('toast', 'Toast ideas',
    'Start: the day we met at swim camp, both 11, both refused to jump.\nMiddle: Maya teaching me to drive in her dad\'s Volvo. Jonah\'s first dinner at Mama\'s (he ate four plates of sarma).\nEnd: "jump together".',
    '2026-02-11 23:05', { tags: ['wedding'] }),
  n('jury', 'Jury duty',
    'Summons came for Jul 13 = conference week. Moved it online, new date Jan 11, 8am, Court St. Confirmation + handbook in email.',
    '2026-06-18 14:20', { tags: ['admin'] }),
  n('apartment', 'Apartment',
    'Renewal signed for Sept 2026 - Aug 2027 at 1,690.\nBathroom fan: fixed Jul 2025. Kitchen tap drips again, tell Tomás.\nParking spot #14.',
    '2025-06-03 19:50', { tags: ['admin'], updated: '2026-06-11 20:25' }),
  n('questions', 'Questions for Dr. Ferreira (Nov 19)',
    '- How long in hospital?\n- How long will she need help at home? Can she be alone at night?\n- Driving? Stairs? (her bedroom is upstairs)\n- Who do we call on weekends?\n- Letter for my work + anything official\n- Vaccinations - when, where?',
    '2026-11-18 22:40', { tags: ['mom'] }),
  n('mom-admin', 'Mom surgery — admin',
    'Got Dr. Ferreira\'s letter confirming I\'m Mom\'s primary caregiver (it\'s in Files). Use it for anything official that needs proof — work leave, appointments, forms.',
    '2026-11-20 21:15', { tags: ['mom'] }),
  n('close', 'Year-end close 2026 - my list',
    '- Brightwater interim from Dec 7 (Greta + 2 associates)\n- Calder planning sign-off before Dec 18\n- Hand over Brightwater January fieldwork to Greta before holidays\n- HR-14 form after talking to Helen\n- Holiday party Dec 18',
    '2026-11-27 07:50', { tags: ['work'], pinned: true }),
  n('thanksgiving', 'Thanksgiving 2026 at Mama\'s',
    'Turkey breast only (it\'s just us two). Sarma Wed night. Pumpkin pie from Rosa\'s. Call Luka at 3 pm his time.',
    '2026-11-21 10:05', { tags: ['family'] }),
];

module.exports = { NOTES };
