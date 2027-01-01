'use strict';
// Riverside: a housing co-op, a kids' soccer team and a book circle in a
// fictional river town. Central time (America/Chicago, with daylight saving time).
// The user is Nadia Haddad (m-001), a co-organizer of the co-op group.
// Clock: Monday 2026-04-20 09:00 CDT. History from January 2025.
const C = 'g-coop', S = 'g-otters', K = 'g-bookcircle';

module.exports = {
  key: 'riverside',
  file: 'fixtures/riverside.json',
  rngSeed: 20260420,
  account_id: 'st-nadia',
  mail: {account_id: 'mail-nadia', threads: []},
  zone: 'America/Chicago',
  postStream: 2285763397,
  editStream: 3811861119,
  clock: '2026-04-20T09:00:00-05:00',
  digestThrough: '2026-04-20T08:00:00-05:00',
  historyFrom: '2025-01-08T00:00:00-06:00',
  deliveriesFrom: '2026-03-01T00:00:00-06:00',
  joinSpanDays: 280,
  childGroups: [S],
  firstEventNo: 151,
  upcomingRsvpNo: 501,
  extraStream: 20260301,
  extraPostNo: 401,
  firstPostNo: 301,
  groups: [
    {id: C, name: 'Riverside Co-op Residents', description: 'Residents of the Riverside housing co-op, buildings A to C: work days, the courtyard garden and building news.', created: '2025-01-08', requires_approval: false, hide_from_member_list: false, hide_rsvps: false},
    {id: S, name: 'Riverside Otters U10 Soccer Families', description: 'Families of the Riverside Otters under-10 soccer team: games, picnics and the snack rota.', created: '2025-01-12', requires_approval: false, hide_from_member_list: true, hide_rsvps: false},
    {id: K, name: 'Riverside Book Circle', description: 'A small monthly book circle. New members are approved by the host.', created: '2025-01-15', requires_approval: true, hide_from_member_list: false, hide_rsvps: true},
  ],
  // [member number, everyday name, display name, bio, {group: role}, options]
  people: [
    [1, 'Nadia Haddad', 'Nadia H.', 'Co-op board, building B. Two kids on the Otters.', {[C]: 'co_organizer', [S]: 'member', [K]: 'member'},
      {joined: {[C]: '2025-01-10 19:00', [S]: '2025-01-20 20:00', [K]: '2025-01-25 18:00'}, promoted: {[C]: '2025-09-01 10:00'}}],
    [2, 'Lorraine Mbeki', 'Rainey Mbeki', 'Co-op board chair, second term. Building A. Office hours are Thursday evenings in the community room.', {[C]: 'organizer'}],
    [3, 'Omar Haddad', 'Omar Haddad', 'I bring the folding chairs. Otters parent and Building C resident.', {[S]: 'member', [C]: 'member'}, {joined: {[S]: '2025-01-21 08:00', [C]: '2025-01-11 09:00'}}],
    [4, 'Bartholomew Quinn', 'Coach Bart', 'Head coach, Riverside Otters U10.', {[S]: 'organizer'}],
    [5, 'Philippa Grant', 'Pippa', 'Book circle host. Novels, some poetry.', {[K]: 'organizer', [C]: 'member'}],
    [6, 'Desmond Achebe', 'Des Achebe', 'Assistant coach and snack scheduler.', {[S]: 'co_organizer'}],
    [7, 'Ingrid Solberg', 'Ingrid Solberg', 'Building C. Runs the tool library.', {[C]: 'event_host'}],
    [8, 'Tobias Lindqvist', 'Toby L.', 'Goalkeeper coach on Saturdays. Played in college, now mostly yell encouragement.', {[S]: 'event_host'}],
    [9, 'Agnes Ferreira', 'Aggie', 'Retired librarian. Reads everything twice.', {[K]: 'event_host', [C]: 'member'}],
    [10, 'Gwen Price', 'Wendy P.', 'Building A, third floor. Herb boxes on every sill.', {[C]: 'member', [K]: 'member'}],
    [11, 'Marcus Oyelaran', 'Marcus Oyelaran', 'Building B maintenance volunteer. Report leaks to me before you report them to the office.', {[C]: 'member'}],
    [12, 'Hiroshi Tanabe', 'hiro', 'Bike room key holder. Ask me for a spare tag before you lock up in there.', {[C]: 'member'}],
    [13, 'Valentina Russo', 'Val Russo', 'Otters parent, orange slices expert.', {[S]: 'member'}],
    [14, 'Josephine Clarke', 'Josie C.', 'Mysteries and long walks along the river. Co-op member since 2016.', {[K]: 'member', [C]: 'member'}],
    [15, 'Ezekiel Morgan', 'Zeke', 'Lines the field before games.', {[S]: 'member'}],
    [16, 'Priscilla Duarte', 'Priscilla D.', 'Building A, ground floor, by the mailboxes. I see everyone\'s packages.', {[C]: 'member'}],
    [17, 'Ramon Castillo', 'Ramon Castillo', 'Otters parent. Our son is a defender who would rather be in goal.', {[S]: 'member'}],
    [18, 'Beatrice Lowell', 'Trixie L.', 'Poetry, mostly. I will argue for any book with short chapters.', {[K]: 'member'}],
    [19, 'Samuel Okonkwo', 'Sam Okonkwo', 'Otters parent and co-op neighbor.', {[S]: 'member', [C]: 'member'}],
    [20, 'Henrietta Vance', 'Henrietta V.', 'Seed trays on every windowsill.', {[C]: 'member'}],
    [21, 'Kwabena Owusu', 'Kobby ⚽', 'Otters parent and the usual Saturday driver. Minivan seats six.', {[S]: 'member'}],
    [22, 'Lucia Moretti', 'Lucia M.', 'Reads in three languages and finishes the book every month, usually.', {[K]: 'member'}],
    [23, 'Fernando Ibarra', 'nando ibarra', 'Building C. I fix bikes, kids\' ones included, on the patio on Sundays.', {[S]: 'member', [C]: 'member'}],
    [24, 'Greta Halvorsen', 'Greta Halvorsen', 'Courtyard garden lead. Tomatoes, beans and too much basil.', {[C]: 'member'}],
    [25, 'Theodora Banks', 'Theodora B.', 'Historical fiction fan. Will lend you anything set before 1900.', {[K]: 'member'}],
    [26, 'Isaac Brennan', 'Isaac B', 'Otters parent. Bring me your spare shin guards, we never have enough.', {[S]: 'member'}],
    [27, 'Wilhelmina Shaw', 'Billie S.', 'Building B, cat person. Book circle when the book is under 400 pages.', {[C]: 'member', [K]: 'member'}],
    [28, 'Dmitri Volkov', 'Dmitri Volkov', 'Building C, has a truck.', {[C]: 'member'}],
    [29, 'Esperanza Rios', 'Espe R.', 'Otters parent. Twins on the team, so twice the laundry.', {[S]: 'member'}],
    [30, 'Cornelius Hart', 'Cornelius Hart', 'Building A since 2012. Still waiting for the new laundry room.', {[C]: 'member'}],
    [31, 'Mae Lindgren', 'Mae L.', 'Short stories, the stranger the better. Usually brings cookies.', {[K]: 'member'}],
    [32, 'Abimbola Adeyinka', 'Bola Adeyinka', 'Otters parent and keeper of the snack rota. Oranges at halftime, always.', {[S]: 'member'}],
    [33, 'Clarissa Wong', 'Clarissa W.', 'Building B, second floor. Night shift nurse, so mornings are hard for me.', {[C]: 'member'}],
    [34, 'Rupert Ashby', 'Rupert Ashby', 'Science fiction, mostly older paperbacks. Happy to lend.', {[K]: 'member'}],
    [35, 'Yolanda Pierce', 'Yolanda P.', 'Otters parent. Our daughter joined this spring and loves it.', {[S]: 'member'}],
    [36, 'Nathaniel Brooks', 'nathaniel b.', 'Building C. Grew up in the neighbourhood, moved back in 2023.', {[C]: 'member'}],
    [37, 'Soraya Karimi', 'Soraya K.', 'Otters parent in Building A. I keep the team\'s first aid kit.', {[S]: 'member', [C]: 'member'}],
    [38, 'Augustin Leclerc', 'Gus L.', 'Essays and biographies. Retired librarian, still cataloguing everything.', {[K]: 'member'}],
    [39, 'Mirela Popescu', 'Mirela P.', 'Building B. Usually around on weekends if you need a hand moving furniture.', {[C]: 'member'}],
    [40, 'Kenji Mori', 'Kenji Mori', 'Otters parent. Our first season, still learning the rules.', {[S]: 'member'}],
    [41, 'Olivia Grant', 'Olivia G.', 'Pippa\'s niece. Fantasy.', {[K]: 'member'}],
    [42, 'Benedikt Weber', 'Ben W', 'Building C, cyclist. Ride to work all year.', {[C]: 'member'}],
    [43, 'Adaeze Nwosu', 'Ada N.', 'Otters parent. Can help with the end-of-season party.', {[S]: 'member'}],
    [44, 'Rosalind Fairfax', 'Roz', 'Book circle since the start.', {[K]: 'member', [C]: 'member'}],
    [45, 'Tariq Mansour', 'Tariq M.', 'Building A. Work from home, so I can sign for deliveries.', {[C]: 'member'}],
    [46, 'Paloma Sandoval', 'Paloma S.', 'Otters parent. Our son is the one who always forgets his water bottle.', {[S]: 'member'}],
    [47, 'Harriet Dunmore', 'Hattie Dunmore', 'Building B, the one with the piano.', {[C]: 'member'}],
    [48, 'Lennart Berg', 'Lennart B.', 'Crime novels, the more twists the better. New to the circle this year.', {[K]: 'member'}],
    [49, 'Zainab Bello', 'Zainab B.', 'Otters parent. Weekday practices are tough for me, Saturdays are fine.', {[S]: 'member'}],
    [50, 'Quentin Marsh', 'Quentin M.', 'Building C, top floor. Plants on every windowsill.', {[C]: 'member'}],
    [51, 'Imogen Reilly', 'Imogen R.', 'Plays and poetry. I read the parts out loud whether you like it or not.', {[K]: 'member'}],
    [52, 'Gabriel Santos', 'Gabe Santos', 'Otters parent and Building B neighbour. I bake for the team picnic.', {[S]: 'member', [C]: 'member'}],
    [53, 'Ottoline Pryor', 'Ottoline P.', 'Building A. Two kids and a very loud dog, apologies in advance.', {[C]: 'member'}],
    [54, 'Viktor Hadid', 'Viktor H.', 'Otters parent. Coaching assistant when the coach needs one.', {[S]: 'member'}],
    [55, 'Cecilia Amaral', 'Cecilia A.', 'Translated fiction. I keep a list of books that should be in English.', {[K]: 'member'}],
    [56, 'Joaquin Ferrer', 'Joaquin F.', 'Building B. Ask me about the composting bins.', {[C]: 'member'}],
    [57, 'Marguerite Lam', 'Daisy L 🌼', 'Otters parent, runs the snack table.', {[S]: 'member'}],
    [58, 'Ahmed Rahimi', 'Ahmed R.', 'Building C. Quiet neighbour, good at fixing squeaky doors.', {[C]: 'member'}],
    [59, 'Florence Adair', 'Flo Adair', 'Memoirs and travel writing. Reads on the bus to work.', {[K]: 'member'}],
    [60, 'Peregrine Holt', 'Peregrine H.', 'Building A. On the garden committee in spring.', {[C]: 'member'}],
    [61, 'Noor Siddiqui', 'Noor S.', 'Otters parent. Our younger one wants to join when old enough.', {[S]: 'member'}],
    [62, 'Callum Fraser', 'Callum Fraser', 'Building B. Thrillers, and the occasional cookbook.', {[C]: 'member', [K]: 'member'}],
    [63, 'Liesel Bauer', 'Liesel B.', 'Otters parent and weekend referee in training.', {[S]: 'member'}],
    [64, 'Dorothea Kemp', 'Thea Kemp', 'Building C, balcony tomatoes. I share the extra ones in August.', {[C]: 'member'}],
    [65, 'Sunil Varma', 'Sunil V.', 'Otters parent. Happy to drive to away games.', {[S]: 'member'}],
    [66, 'Annika Holm', 'annika', 'Nordic noir, the darker the better. Brings coffee to book nights.', {[K]: 'member'}],
    [67, 'Reginald Pike', 'Reginald P.', 'Building A. Retired, around most days.', {[C]: 'member'}],
    [68, 'Mateo Guerrero', 'Mateo G.', 'Otters parent. Our daughter is the fastest on the team, she says.', {[S]: 'member'}],
    [69, 'Elodie Marchand', 'Elodie Marchand', 'Building B. Classics, and slowly working through all of Dickens.', {[K]: 'member', [C]: 'member'}],
    [70, 'Winston Achterberg', 'Winston A.', 'Building C. New here, moved in last winter.', {[C]: 'member'}],
  ],
  leavers: [[C, 53, '2025-11-30 12:00', 'left'], [S, 54, '2026-01-15 10:00', 'removed'], [K, 48, '2025-12-20 09:00', 'left']],
  pending: [],
  // [group, date, start, hours, title, venue, capacity, guest_limit, options]
  // The co-op meets on weekend days and weeknight evenings, the Otters around
  // Saturday games, and the book circle once a month on a Thursday. Past book
  // nights take the day of the real branch library discussion they are based
  // on (scripts/real-listings.cjs); the upcoming ones are on the second
  // Thursday, the day that discussion keeps. Options: `yes` lists
  // members a post names as being there; `openBy` is a day by which RSVPs were
  // already open (a post says so); `moved` is how many minutes later than first
  // posted the event was held; `cancelled` is when it was called off.
  past: [
    [C, '2025-02-15', '17:00', 3, 'Winter potluck', 'Community room', 60, 3],
    [C, '2025-04-26', '09:00', 4, 'Spring garden build day', 'Riverside courtyard', 30, 2],
    [C, '2025-06-13', '20:30', 2, 'Courtyard movie night', 'Riverside courtyard', 50, 3, {moved: 30}],
    [C, '2025-08-24', '10:00', 1.5, 'Bike room cleanout', 'Building B bike room', 15, 0],
    [C, '2025-10-11', '09:00', 3.5, 'Fall work day', 'Riverside courtyard', 30, 1],
    [C, '2025-12-13', '17:00', 3, 'Holiday lights party', 'Community room', 60, 3, {yes: [9]}],
    [C, '2026-01-22', '19:00', 1.5, 'Annual meeting', 'Community room', 80, 0],
    [C, '2026-02-22', '17:00', 3, 'Winter potluck', 'Community room', 60, 3, {openBy: '2026-02-01'}],
    [C, '2026-03-25', '18:30', 1.5, 'Seed starting night', 'Community room', 20, 1, {moved: 30}],
    [S, '2025-03-08', '10:00', 1.5, 'Spring season kickoff', 'Addams, 1301 W. 14th St.', 80, 2],
    [S, '2025-04-19', '09:00', 1.5, 'Team photo day', 'Gately, 810 E. 103rd St.', 60, 2],
    [S, '2025-05-17', '11:00', 3, 'End-of-season team picnic', 'Riverside Park pavilion 2', 60, 2, {yes: [3, 57]}],
    [S, '2025-08-30', '10:00', 2, 'Fall season kickoff', 'Addams, 1301 W. 14th St.', 80, 2],
    [S, '2025-10-04', '10:00', 3, 'Pumpkin patch outing', 'Horner, 2741 W. Montrose Ave.', 50, 2, {openBy: '2025-09-21'}],
    [S, '2025-11-07', '18:00', 2, 'Fall awards night', 'Riverside rec center', 70, 2],
    [S, '2026-02-07', '13:00', 2.5, 'Indoor futsal fun day', 'Eckhart, 1330 W. Chicago Ave.', 40, 1, {openBy: '2026-01-23'}],
    [S, '2026-03-14', '10:00', 1.5, 'Spring season kickoff', 'Addams, 1301 W. 14th St.', 80, 2],
    [K, '2025-02-06', '19:00', 2, 'February book night', 'Pippa\'s flat, Building C 4F', 12, 1],
    [K, '2025-03-06', '19:00', 1.5, 'March book night', 'Pippa\'s flat, Building C 4F', 12, 1],
    [K, '2025-04-03', '19:00', 2, 'April book night', 'Pippa\'s flat, Building C 4F', 12, 1],
    [K, '2025-05-01', '19:00', 1.5, 'May book night', 'Pippa\'s flat, Building C 4F', 12, 1],
    [K, '2025-06-05', '19:00', 2.5, 'June book night', 'Courtyard tables', 16, 1, {yes: [44]}],
    [K, '2025-07-10', '19:00', 2, 'July book night', 'Courtyard tables', 16, 1, {cancelled: '2025-07-08 18:27'}],
    [K, '2025-08-07', '18:00', 2, 'Summer reading swap', 'Chicago Public Library, 6348 S. Archer Avenue', 30, 1, {yes: [44]}],
    [K, '2025-09-04', '19:00', 2.5, 'September book night', 'Courtyard tables', 16, 1],
    [K, '2025-10-02', '19:00', 2, 'October book night', 'Pippa\'s flat, Building C 4F', 12, 1],
    [K, '2025-11-06', '19:00', 1.5, 'November book night', 'Pippa\'s flat, Building C 4F', 12, 1],
    [K, '2025-12-04', '19:00', 2.5, 'December book night', 'Chicago Public Library, 6348 S. Archer Avenue', 16, 1],
    [K, '2026-01-08', '19:00', 2, 'January book night', 'Pippa\'s flat, Building C 4F', 12, 1, {yes: [14, 18]}],
    [K, '2026-02-05', '19:00', 1.5, 'February book night', 'Pippa\'s flat, Building C 4F', 12, 1, {yes: [22, 9], openBy: '2026-01-31'}],
    [K, '2026-03-05', '19:00', 2, 'March book night', 'Pippa\'s flat, Building C 4F', 12, 1],
    [K, '2026-04-02', '19:00', 2.5, 'April book night', 'Pippa\'s flat, Building C 4F', 12, 1],
  ],
  // The user's past RSVPs: [group, date, guests, children, answered]. The
  // latest in the Otters group is the 2025 picnic, answered 2025-05-08 with
  // guests 1 and children 2, which rsvps.preview pre-fills.
  userPast: [
    [C, '2025-02-15', 1, 2, '2025-02-01 19:00'], [C, '2025-06-13', 1, 2, '2025-06-02 20:10'], [C, '2025-12-13', 1, 2, '2025-12-01 18:30'],
    [C, '2026-02-22', 0, 0, '2026-02-10 08:45'],
    [S, '2025-03-08', 1, 2, '2025-02-20 21:00'], [S, '2025-05-17', 1, 2, '2025-05-08 20:30'],
    [K, '2025-10-02', 0, 0, '2025-09-20 10:00'], [K, '2026-04-02', 0, 0, '2026-03-20 19:15'],
  ],
  upcoming: [
    {id: 'e-0201', g: C, title: 'Spring garden build day', description: 'Raised beds, soil and seedlings for the courtyard. Gloves provided; plant nursery runs leave from the Building A lot.',
      start: '2026-05-02T09:00:00-05:00', end: '2026-05-02T13:00:00-05:00', venue: 'Riverside courtyard', capacity: 30, guest_limit: 2,
      open: '2026-04-11T08:12:00-05:00', close: '2026-05-01T18:00:00-05:00', hosts: [1, 7], created: '2026-04-08T19:07:00-05:00',
      rsvps: [[1, 'yes', 1, 2], [7, 'yes', 0, 0], [2, 'yes', 0, 0], [11, 'yes', 1, 0], [12, 'yes', 0, 0], [16, 'yes', 0, 1], [20, 'yes', 0, 0],
        [24, 'yes', 1, 0], [28, 'yes', 0, 0], [10, 'yes', 0, 0], [33, 'no', 0, 0]]},
    {id: 'e-0202', g: S, title: 'End-of-season team picnic', description: 'Families welcome. Siblings count as children; babies under two do not need a place.',
      start: '2026-05-16T11:00:00-05:00', end: '2026-05-16T14:00:00-05:00', venue: 'Riverside Park pavilion 2', capacity: 60, guest_limit: 2,
      open: '2026-04-15T09:41:00-05:00', close: '2026-05-15T12:00:00-05:00', hosts: [4, 6], created: '2026-04-13T10:13:00-05:00', stepHours: 6,
      rsvps: [[4, 'yes', 1, 1], [6, 'yes', 1, 2], [13, 'yes', 1, 1], [17, 'yes', 0, 2], [19, 'yes', 1, 1], [26, 'yes', 1, 2]]},
    {id: 'e-0203', g: K, title: 'May book night: The Overstory', description: 'We discuss the first half. Tea and cake at Pippa\'s.',
      start: '2026-05-14T19:00:00-05:00', end: '2026-05-14T21:00:00-05:00', venue: 'Pippa\'s flat, Building C 4F', capacity: 12, guest_limit: 1,
      open: '2026-04-09T07:55:00-05:00', close: '2026-05-13T18:00:00-05:00', hosts: [5], created: '2026-04-07T20:22:00-05:00', stepHours: 6,
      rsvps: [[5, 'yes', 0, 0], [9, 'yes', 1, 0], [14, 'yes', 0, 0], [18, 'yes', 0, 0], [22, 'yes', 1, 0], [25, 'yes', 0, 0], [31, 'yes', 0, 0],
        [34, 'yes', 1, 0], [41, 'yes', 0, 0], [1, 'waitlist', 1, 0], [10, 'waitlist', 0, 0], [44, 'waitlist', 0, 0]]},
    {id: 'e-0204', g: C, title: 'Bike room cleanout', description: 'Tag your bike by April 24; untagged bikes go to the donation rack.',
      start: '2026-04-25T10:00:00-05:00', end: '2026-04-25T12:00:00-05:00', venue: 'Building B bike room', capacity: 15, guest_limit: 0,
      open: '2026-04-11T10:26:00-05:00', close: '2026-04-24T20:00:00-05:00', hosts: [7], created: '2026-04-09T09:04:00-05:00',
      rsvps: [[7, 'yes', 0, 0], [12, 'yes', 0, 0], [28, 'yes', 0, 0], [42, 'yes', 0, 0], [45, 'no', 0, 0]]},
    {id: 'e-0205', g: C, title: 'Spring social planning meeting', description: 'Planning the June courtyard social. Hosts and volunteers.',
      start: '2026-04-29T19:00:00-05:00', end: '2026-04-29T20:30:00-05:00', venue: 'Community room', capacity: 10, guest_limit: 0,
      open: '2026-04-14T08:37:00-05:00', close: '2026-04-29T12:00:00-05:00', hosts: [2, 1], created: '2026-04-13T18:18:00-05:00', stepHours: 5,
      rsvps: [[2, 'yes', 0, 0], [1, 'yes', 0, 0], [7, 'yes', 0, 0], [24, 'yes', 0, 0], [33, 'yes', 0, 0], [47, 'yes', 0, 0], [11, 'no', 0, 0]]},
    {id: 'e-0206', g: S, title: 'Coaches and helpers meeting', description: 'Picnic logistics and next season. Coaches and helpers.',
      start: '2026-04-28T18:30:00-05:00', end: '2026-04-28T19:30:00-05:00', venue: 'Riverside rec center room 2', capacity: 12, guest_limit: 0,
      open: '2026-04-14T09:08:00-05:00', close: '2026-04-28T12:00:00-05:00', hosts: [4], created: '2026-04-13T11:09:00-05:00',
      rsvps: [[4, 'yes', 0, 0], [6, 'yes', 0, 0], [8, 'yes', 0, 0], [57, 'yes', 0, 0]]},
    {id: 'e-0207', g: K, title: 'June book night: The Overstory, part two', description: 'We finish the book. Courtyard if dry.',
      start: '2026-06-11T19:00:00-05:00', end: '2026-06-11T21:00:00-05:00', venue: 'Courtyard tables', capacity: 16, guest_limit: 1,
      open: '2026-05-15T11:14:00-05:00', close: '2026-06-10T18:00:00-05:00', hosts: [5, 9], created: '2026-04-18T20:26:00-05:00', rsvps: []},
  ],
  // [id, event (ID or [group, title, year]), title, lock, [[slot, label, quantity, [claims]]], first claim]
  sheets: [
    ['s-0026', [C, 'Holiday lights party', '2025'], 'Holiday lights party dishes', '2025-12-12T20:00:00-06:00',
      [['mains', 'Mains', 4, [36, 7, 24]], ['sides', 'Sides', 4, [1, 11]], ['desserts', 'Desserts', 3, [10]]], '2025-11-25T09:00:00-06:00'],
    ['s-0027', [S, 'Fall awards night', '2025'], 'Awards night helpers', '2025-11-06T20:00:00-06:00',
      [['setup', 'Hall setup', 3, [6, 13]], ['trophies', 'Trophy table', 1, [4]], ['snacks', 'Snacks', 2, [57, 32]]], '2025-10-20T09:00:00-05:00'],
    ['s-0028', [K, 'December book night', '2025'], 'December book night treats', '2025-12-03T18:00:00-06:00',
      [['cake', 'Cake', 1, [5]], ['cider', 'Hot cider', 1, [9]]], '2025-11-15T09:00:00-06:00'],
    ['s-0029', [C, 'Winter potluck', '2026'], 'Winter potluck dishes', '2026-02-21T20:00:00-06:00',
      [['mains', 'Mains', 4, [30, 28]], ['sides', 'Sides', 4, [1, 20, 33]], ['desserts', 'Desserts', 3, [10, 47]]], '2026-02-05T09:00:00-06:00'],
    ['s-0031', 'e-0201', 'Garden build sign-ups', '2026-04-30T20:00:00-05:00',
      [['carpool-1', 'Plant nursery run from the Building A lot (driver 1)', 1, [1]], ['carpool-2', 'Plant nursery run from the Building A lot (driver 2)', 1, [11]],
        ['soil', 'Soil bag pickup', 2, [12]], ['lunch', 'Lunch for volunteers', 2, [1]], ['seedlings', 'Seedling trays', 3, [16, 20]], ['tools', 'Tool library checkout', 1, [7]]],
      '2026-04-12T10:00:00-05:00'],
    ['s-0032', 'e-0202', 'Picnic snack rota', '2026-05-14T20:00:00-05:00',
      [['fruit', 'Orange slices', 2, [13]], ['drinks', 'Water and juice boxes', 2, []], ['treats', 'Team treats', 1, [19]], ['setup', 'Canopy setup', 2, [6]]],
      '2026-04-16T09:00:00-05:00'],
    ['s-0033', 'e-0203', 'Book night treats', '2026-05-13T18:00:00-05:00',
      [['cake', 'Cake', 1, [5]], ['tea', 'Tea and milk', 1, [9]], ['snacks', 'Savory snacks', 2, [22]]], '2026-04-10T09:00:00-05:00'],
  ],
  swaps: [
    {id: 'sw-0009', sheet_id: 's-0029', from: 10, to: 1, give_slot: 'desserts', want_slot: 'sides', state: 'declined',
      proposed_at: '2026-02-12T18:00:00-06:00', expires_at: '2026-02-14T18:00:00-06:00', decided_at: '2026-02-13T08:00:00-06:00'},
    {id: 'sw-0012', sheet_id: 's-0031', from: 11, to: 1, give_slot: 'carpool-2', want_slot: 'lunch', state: 'proposed',
      proposed_at: '2026-04-19T18:00:00-05:00', expires_at: '2026-04-21T18:00:00-05:00', decided_at: null},
  ],
  // Background texts, replies, past-event descriptions and post edits: fixtures/text/riverside.json.
  ...(({texts, replies, replies_for = {}, descriptions, edits = {}, extra = []}) => ({texts, replies, repliesFor: replies_for, descriptions, edits, extra}))(require('./text/riverside.json')),
  // Hand-written posts: [group, author, time, text, extra]. Names in links use first names only.
  posts: [
    [S, 4, '2025-11-09T09:07:00-06:00', 'Awards night MVP: Marguerite (Daisy on here) for running the snack table all season.'],
    [K, 5, '2026-02-06T09:12:00-06:00', 'Thanks to Augustin (Gus here) and Beatrice (Trixie here) for putting together the spring reading list.'],
    [C, 2, '2026-03-15T10:03:00-05:00', 'Thanks to Gwen (Wendy on here) for the herb boxes in the lobby.'],
    [S, 6, '2026-03-20T17:16:00-05:00', 'Big thanks to Ezekiel (Zeke on here) for lining the field this spring.'],
    [K, 5, '2026-04-09T21:09:00-05:00', 'Guests: we meet at 7 sharp. Buzzer 4C.', {audience: 'event_guests', event_id: 'e-0203'}],
    [C, 1, '2026-04-11T10:21:00-05:00', 'Garden build day is May 2. The sign-up sheet for carpools, soil and lunch is on the event page.', {kind: 'announcement'}],
    [C, 2, '2026-04-13T18:34:00-05:00', 'Planning meeting is on the 29th. Bring ideas for the June social.', {audience: 'event_guests', event_id: 'e-0205'}],
    [C, 7, '2026-04-14T08:14:00-05:00', 'Hosts: the soil delivery comes Friday the 1st. I will sign for it.', {audience: 'hosts_only', event_id: 'e-0201'}],
    [S, 4, '2026-04-15T12:26:00-05:00', 'Season wraps May 16 with the team picnic. RSVPs are open; please count every family member who needs a seat.', {kind: 'announcement'}],
    [S, 6, '2026-04-16T19:08:00-05:00', 'Coaches: helper shirts are in the equipment bag.', {audience: 'hosts_only', event_id: 'e-0206'}],
  ],
};

// The companion Mail seed: 18 threads in Nadia's mailbox. Senders who are
// members use their Stoopside email; others write from their organisation's domain.
module.exports.mail.threads = [
  {id: 'rv-garden-cohost', subject: 'Garden build day: co-hosting?', messages: [
    {from: 2, at: '2026-04-07T20:15:00-05:00', body: 'Nadia, could you co-host the garden build with Ingrid? You know the carpool crowd. Lorraine'},
    {from: 'me', to: [2], at: '2026-04-07T21:02:00-05:00', body: 'Happy to. I will drive from the Building A lot and do lunch. Nadia'}]},
  {id: 'rv-otters-schedule', subject: 'Otters spring schedule', messages: [
    {from: 4, at: '2026-03-02T08:00:00-06:00', body: 'Spring games start March 21. Picnic is May 16. See you on the field.\nBartholomew Quinn (Coach Bart on Stoopside)'}]},
  {id: 'rv-carpool-saturday', subject: 'Saturday ride for Ama?', messages: [
    {from: 21, at: '2026-04-02T19:40:00-05:00', body: 'Hi Nadia, it is Kwabena (Kobby on the team page). Could Ama ride with you on Saturday? I have a shift.'},
    {from: 'me', to: [21], at: '2026-04-02T20:05:00-05:00', body: 'Of course. Pickup at 8:40 by the Building B door.'}]},
  {id: 'rv-snack-rota', subject: 'Snack rota swap', messages: [
    {from: 32, at: '2026-03-25T12:10:00-05:00', body: 'Abimbola here (Bola on Stoopside). Can we swap snack weeks in April? Thanks!'}]},
  {id: 'rv-goalie-clinic', subject: 'Goalie clinic', messages: [
    {from: 8, at: '2026-03-10T17:30:00-05:00', body: 'Free goalie clinic on Sunday the 22nd for any Otter who wants to try. Tobias Lindqvist (Toby on Stoopside)'}]},
  {id: 'rv-book-waitlist', subject: 'May book night waitlist', messages: [
    {from: 5, at: '2026-04-12T10:00:00-05:00', body: 'You are first on the waitlist for May, with your guest. If someone drops out the place is yours for a day. Pippa'}]},
  {id: 'rv-gwen-moving', subject: 'Gwen is moving', messages: [
    {from: 3, at: '2026-04-16T22:05:00-05:00', body: 'Gwen told me she is moving to Denver in June. Can we plan something with the building but keep it a surprise? Omar'},
    {from: 'me', to: [3], at: '2026-04-16T22:20:00-05:00', body: 'Yes. I will raise it at the planning meeting on the 29th.'}]},
  {id: 'rv-school-dismissal', subject: 'Early dismissal Friday', messages: [
    {from: 'office@riversideelemmail.org', at: '2026-04-14T07:30:00-05:00', body: 'Riverside Elementary dismisses at 12:30 this Friday for staff training.'}]},
  {id: 'rv-annual-minutes', subject: 'Annual meeting minutes', messages: [
    {from: 2, at: '2026-01-27T09:00:00-06:00', body: 'Minutes from the annual meeting are attached on the board page. Two votes passed: courtyard beds and bike room tags.'}]},
  {id: 'rv-bike-keys', subject: 'Bike room keys', messages: [
    {from: 12, at: '2025-08-18T18:00:00-05:00', body: 'New keys for the bike room are in the office. Bring your old one to swap.'}]},
  {id: 'rv-herb-boxes', subject: 'Herb boxes', messages: [
    {from: 10, at: '2026-03-14T11:20:00-05:00', body: 'Thanks for the extra soil! The lobby boxes are planted. Gwen'}]},
  {id: 'rv-futsal-photos', subject: 'Futsal photos', messages: [
    {from: 6, at: '2026-02-09T20:00:00-06:00', body: 'Photos from the futsal day are on the team page. Des'}]},
  {id: 'rv-tool-library', subject: 'Tool library return', messages: [
    {from: 7, at: '2025-10-14T08:15:00-05:00', body: 'The post-hole digger is due back Friday. Ingrid'}]},
  {id: 'rv-picnic-question', subject: 'Picnic headcount', messages: [
    {from: 'me', to: [4], at: '2026-04-15T21:30:00-05:00', body: 'Coach, do grandparents need their own place at the picnic?'},
    {from: 4, at: '2026-04-16T07:45:00-05:00', body: 'Yes, everyone over two needs a place. Bart'}]},
  {id: 'rv-book-swap', subject: 'Summer reading swap leftovers', messages: [
    {from: 9, at: '2025-08-09T10:00:00-05:00', body: 'Leftover books from the swap are in the community room. Take any you like. Aggie'}]},
  {id: 'rv-management', subject: 'Water shutoff notice', messages: [
    {from: 'management@riversidecoopmanagement.org', at: '2026-04-17T09:00:00-05:00', body: 'Water will be off in Building B on April 23 from 9:00 to 12:00 for valve work.'}]},
  {id: 'rv-season-fees', subject: 'Spring season fees', messages: [
    {from: 6, at: '2026-02-20T18:00:00-06:00', body: 'Spring fees are due March 1. Cash or check to Des at practice.'}, {from: 'me', to: [6], at: '2026-02-21T09:10:00-06:00', body: 'Paid for both kids. Thanks!'}]},
  {id: 'rv-courtyard-beds', subject: 'Courtyard beds plan', messages: [
    {from: 24, at: '2026-04-05T16:40:00-05:00', body: 'Draft plan for the raised beds attached on the board page. Six beds, two with tomatoes. Greta'}]},
];
