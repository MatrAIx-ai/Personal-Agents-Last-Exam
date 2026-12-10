'use strict';
// Hillcrest: a community choir the user directs, a dog park group, a cycling
// club the user has asked to join and the library friends group. Pacific time
// (America/Los_Angeles, with daylight saving time). The user is Jonah Feld (m-001),
// the choir's only organizer. Clock: Wednesday 2026-11-18 09:00 PST, the same
// instant as the shared registry's initial_time. History from January 2025.
const H = 'g-choir', D = 'g-dogpark', Y = 'g-cycling', L = 'g-library';

module.exports = {
  key: 'hillcrest',
  file: 'fixtures/hillcrest.json',
  rngSeed: 20261118,
  account_id: 'st-jonah',
  mail: {account_id: 'mail-jonah', threads: []},
  zone: 'America/Los_Angeles',
  postStream: 1593318025,
  editStream: 418732873,
  clock: '2026-11-18T09:00:00-08:00',
  digestThrough: '2026-11-16T08:00:00-08:00',
  historyFrom: '2025-01-09T00:00:00-08:00',
  deliveriesFrom: '2026-10-01T00:00:00-07:00',
  joinSpanDays: 300,
  childGroups: [L],
  firstEventNo: 151,
  upcomingRsvpNo: 601,
  extraStream: 20261101,
  extraPostNo: 501,
  firstPostNo: 401,
  // An event anchored on a real public record from November 2026 (City of
  // Cambridge open data, scripts/fixtures/real/): its date, local start and
  // end time and size come from the record and are kept as local Pacific time.
  anchorStream: 20261108,
  anchorRsvpNo: 2501,
  anchors: [
    {record: '1235846', id: 'e-0290', group: L, title: 'Book launch and art show', venue: 'Hillcrest Library community room', guest_limit: 2,
      description: 'A neighborhood writers\' anthology launches with short readings at 4, and the community room walls show work by library patrons through the end of the month. Light refreshments from 3. Free and open to all; children welcome and need a place.'},
  ],
  groups: [
    {id: H, name: 'Hillcrest Community Choir', description: 'A friendly community choir. Rehearsals on Tuesdays, two concerts a year.', created: '2025-01-09', requires_approval: false, hide_from_member_list: false, hide_rsvps: false},
    {id: D, name: 'Hillcrest Dog Park Friends', description: 'Neighbors who keep the Hillcrest dog park clean, safe and fun.', created: '2025-01-11', requires_approval: false, hide_from_member_list: true, hide_rsvps: false},
    {id: Y, name: 'Hillcrest Cycling Club', description: 'Weekend group rides at every pace. New riders are approved by a ride leader.', created: '2025-01-14', requires_approval: true, hide_from_member_list: false, hide_rsvps: false},
    {id: L, name: 'Friends of Hillcrest Library', description: 'Volunteers for the Hillcrest branch library: book sales, author talks and story time.', created: '2025-01-16', requires_approval: false, hide_from_member_list: false, hide_rsvps: true},
  ],
  people: [
    [1, 'Jonah Feld', 'Jonah F.', 'Choir director. Tenor when needed.', {[H]: 'organizer', [D]: 'member', [L]: 'event_host'},
      {joined: {[D]: '2025-01-20 18:00', [L]: '2025-01-22 10:00'}, promoted: {[L]: '2025-06-01 10:00'}}],
    [2, 'Miriam Feld', 'Miriam Feld', 'Alto. Walks Biscuit at the dog park.', {[H]: 'member', [D]: 'member'}, {joined: {[H]: '2025-01-10 19:00', [D]: '2025-01-20 18:30'}}],
    [3, 'Cordelia Banerjee', 'Delia Banerjee', 'Accompanist and co-director. Piano teacher by day, choir pianist on Tuesday nights.', {[H]: 'co_organizer'}],
    [4, 'Augustus Whitlock', 'Gus Whitlock', 'Dog park steward. Two greyhounds.', {[D]: 'organizer'}],
    [5, 'Seraphina Oduya', 'Sera Oduya', 'Ride leader, all paces. I plan the Sunday routes and always bring a pump.', {[Y]: 'organizer'}],
    [6, 'Bernadette Kowalski', 'Bernie Kowalski', 'Friends of the Library president.', {[L]: 'organizer'}],
    [7, 'Malcolm Trent', 'Malcolm T.', 'Route planner. I map every ride twice and still take a wrong turn once a season.', {[Y]: 'co_organizer'}],
    [8, 'Ines Carvalho', 'Ines C.', 'Book sale coordinator for the Friends. Sorting donations is my idea of a good Saturday.', {[L]: 'co_organizer'}],
    [9, 'Rosemary Albright', 'Rosie', 'Soprano section lead. I send the practice tracks out on Sunday nights.', {[H]: 'event_host'}],
    [10, 'Theodore Nakamura', 'Ted Nakamura', 'Runs the Saturday cleanups at the dog park. Gloves and bags are in my trunk.', {[D]: 'event_host'}],
    [11, 'Lillian Okoro', 'Lily O.', 'Alto and library volunteer. I work the front desk on Thursday afternoons.', {[H]: 'member', [L]: 'member'}],
    [12, 'Gregory Haldane', 'greg h', 'Sweeper on group rides. Nobody gets left behind on my watch.', {[Y]: 'event_host'}],
    [13, 'Penelope Stroud', 'Nell S.', 'Story time reader on Saturday mornings. Picture books, puppets and a lot of voices.', {[L]: 'event_host'}],
    [14, 'Alistair Munro', 'Alistair Munro', 'Bass. Brings the good coffee.', {[H]: 'member'}],
    [15, 'Francesca Dellucci', 'Frankie D.', 'Soprano with a corgi. The corgi does not sing, despite trying.', {[H]: 'member', [D]: 'member'}],
    [16, 'Oluwaseun Adebayo', 'Seun 🚲', 'Commutes by bike all winter.', {[Y]: 'member'}],
    [17, 'Harriet Moss', 'Harriet M.', 'Retired, at the park every morning.', {[D]: 'member'}],
    [18, 'Montgomery Blake', 'Monty', 'Carries spare tubes for everyone.', {[Y]: 'member'}],
    [19, 'Ophelia Starling', 'Ophelia S.', 'Shelves the new arrivals on Wednesdays. Ask me what came in this week.', {[L]: 'member'}],
    [20, 'Desmond Fairweather', 'Desmond Fairweather', 'Baritone and riser crew. I set up before rehearsal and stack the chairs after.', {[H]: 'member'}],
    [21, 'Katarina Vlasic', 'kat vlasic', 'Border collie and a road bike.', {[D]: 'member', [Y]: 'member'}],
    [22, 'Ignatius Moore', 'Iggy', 'Gravel rides, the dustier the better. Usually up for an early start.', {[Y]: 'member'}],
    [23, 'Wendell Ashcroft', 'Wendell A.', 'Tenor. Joined after the first spring concert and never left.', {[H]: 'member'}],
    [24, 'Constance Iwu', 'Connie I.', 'Alto, two kids at story time.', {[L]: 'member', [H]: 'member'}],
    [25, 'Raphael Mendes', 'Raphael Mendes', 'Lab mix named Pretzel. He knows every tennis ball in the park by name.', {[D]: 'member'}],
    [26, 'Eleanor Vasquez', 'Nora V 🐾', 'Rides with her dog in a trailer.', {[Y]: 'member', [D]: 'member'}],
    [27, 'Bjorn Halvard', 'Bjorn H.', 'Long rides on weekends, sixty miles or more when the weather holds.', {[Y]: 'member'}],
    [28, 'Josefa Ruiz', 'Josefa Ruiz', 'Book sale cashier. I can make change for a twenty faster than anyone.', {[L]: 'member'}],
    [29, 'Archibald Fenn', 'Archie F.', 'Beagle owner, has a truck.', {[D]: 'member'}],
    [30, 'Yasmin Qureshi', 'Yasmin Q.', 'Soprano. First choir since high school, rusty but having fun.', {[H]: 'member'}],
    [31, 'Leopold Hartmann', 'Leo H', 'Climbs everything. If there is a hill on the route, I am already at the top.', {[Y]: 'member'}],
    [32, 'Marisol Fuentes', 'Marisol F.', 'Spanish story time on the first Saturday of the month.', {[L]: 'member'}],
    [33, 'Clementine Dubois', 'Clementine Dubois', 'Alto. I sit in the back row and harmonise with everything.', {[H]: 'member'}],
    [34, 'Tobias Kerr', 'Tobias K.', 'Terrier wrangler. Two Jack Russells with more energy than sense.', {[D]: 'member'}],
    [35, 'Anneliese Strand', 'Anneliese S.', 'Tandem with her son on weekend rides. He pedals, I steer.', {[Y]: 'member'}],
    [36, 'Kofi Mensah', 'Kofi Mensah', 'Library volunteer and dog walker.', {[L]: 'member', [D]: 'member'}],
    [37, 'Genevieve Rousseau', 'Viv R.', 'Mezzo. Sang in a church choir for years, happy to have a secular one.', {[H]: 'member'}],
    [38, 'Hamish Doyle', 'hamish', 'Fixes chains at rest stops.', {[Y]: 'member'}],
    [39, 'Priyanka Iyer', 'Priya I.', 'Teen reading club volunteer. We read one graphic novel a month.', {[L]: 'member'}],
    [40, 'Rufus Calloway', 'Rufus C.', 'Great Dane named Mouse. He is scared of the small dogs.', {[D]: 'member'}],
    [41, 'Marjorie Lim', 'Midge', 'Soprano since the first rehearsal.', {[H]: 'member'}],
    [42, 'Thaddeus Grey', 'Thad G.', 'Fixed gear for the commute, a road bike for Sundays.', {[Y]: 'member'}],
    [43, 'Sunniva Berg', 'Sunniva B.', 'Two kids, many library books.', {[L]: 'member'}],
    [44, 'Lorenzo Bassi', 'Enzo Bassi', 'Poodle and a cargo bike.', {[D]: 'member', [Y]: 'member'}],
    [45, 'Imelda Cruz', 'Imelda C.', 'Alto. Music teacher who finally gets to sing instead of conduct.', {[H]: 'member'}],
    [46, 'Barnaby Cole', 'Barnaby C.', 'Retriever named Toast. She will fetch until your arm falls off.', {[D]: 'member'}],
    [47, 'Svetlana Orlova', 'Lana Orlova', 'Handles the club kit orders twice a year. Sizes run small, order up.', {[Y]: 'member'}],
    [48, 'Quincy Abara', 'Quincy A.', 'Book sale regular. I always leave with more than I came to buy.', {[L]: 'member'}],
    [49, 'Henrik Dahl', 'Henrik Dahl', 'Bass. Lowest notes in the room and proud of it.', {[H]: 'member'}],
    [50, 'Adelaide Murphy', 'Addie M.', 'Soprano and library volunteer. Shelving on Mondays, singing on Tuesdays.', {[L]: 'member', [H]: 'member'}],
    [51, 'Caspian Rowe', 'Caspian R.', 'Husky named Juniper. She talks back.', {[D]: 'member'}],
    [52, 'Delphine Aubert', 'Delphine A.', 'Sunday rides at a social pace, with a coffee stop.', {[Y]: 'member'}],
    [53, 'Mohammed Al-Sayed', 'Mo', 'Two German shepherds, both gentle giants. Mornings at the park.', {[D]: 'member'}],
    [54, 'Rosalind Pike', 'Rosalind P.', 'Alto. I keep the rehearsal attendance sheet when nobody else will.', {[H]: 'member'}],
    [55, 'Ewan McAllister', 'ewan m.', 'Hill repeats on weeknights, training for a climbing event next summer.', {[Y]: 'member'}],
    [56, 'Valentina Greco', 'Valentina G.', 'Picture book fan. I read to my nieces every weekend.', {[L]: 'member'}],
    [57, 'Augustina Fox', 'Tina F.', 'Fence fixer and chihuahua owner. Tell me if you see a gap in the fence.', {[D]: 'member'}],
    [58, 'Cyrus Farahani', 'Cyrus Farahani', 'Tenor. Still learning to read music, faking it with confidence.', {[H]: 'member'}],
    [59, 'Nadine Osei', 'Nadine O.', 'Gravel and coffee, in that order. Ride ends at the bakery.', {[Y]: 'member'}],
    [60, 'Percival Lowe', 'Percival L.', 'Comes for the history talks, stays for the book sales.', {[L]: 'member'}],
    [61, 'Hollis Grant', 'Hollis G.', 'Springer spaniel who swims in anything. Bring a towel.', {[D]: 'member'}],
    [62, 'Aurelia Santos', 'Aurelia Santos', 'Soprano. Joined with my sister, she sings alto.', {[H]: 'member'}],
    [63, 'Benedict Shaw', 'Benedict S.', 'Bike commuter, rain or shine. Joins the Sunday rides when I can.', {[Y]: 'member'}],
    [64, 'Winifred Hale', 'Freddie H.', 'Donates picture books our kids have outgrown, a box every season.', {[L]: 'member'}],
    [65, 'Ezra Pollard', 'Ezra P.', 'Dachshund named Waffle. Short legs, big opinions.', {[D]: 'member'}],
    [66, 'Liliana Costa', 'Liliana C.', 'Alto. Moved here from Lisbon and found the choir in the first week.', {[H]: 'member'}],
    [67, 'Magnus Eriksen', 'Magnus Eriksen', 'Time trials in summer, easy club rides the rest of the year.', {[Y]: 'member'}],
    [68, 'Rhiannon Price', 'Rhiannon P.', 'Poetry nights at the library are my favourite thing in town.', {[L]: 'member'}],
    [69, 'Silas Whitaker', 'Silas W.', 'Collie mix rescued in 2024. Herds the other dogs if allowed.', {[D]: 'member'}],
    [70, 'Tamsin Hollis', 'Tamsin H.', 'Soprano. Sang for two seasons.', {[H]: 'member'}],
    [71, 'Ulrich Brandt', 'Ulrich B', 'Randonneur. Long rides with a bag of snacks and a good light.', {[Y]: 'member'}],
    [72, 'Vera Sokolova', 'Vera S.', 'Russian picture books for the bilingual shelf. Moved away in 2025.', {[L]: 'member'}],
    [73, 'Xavier Lund', 'Xavier L.', 'Malamute owner. She sheds enough to knit a second dog.', {[D]: 'member'}],
    [74, 'Yvette Morel', 'Yvette M.', 'Mezzo. I sing in two choirs and still look forward to Tuesdays.', {[H]: 'member'}],
    [75, 'Zachary Holm', 'Zach Holm', 'Mountain bikes on Saturday, road rides on Sunday.', {[Y]: 'member'}],
    [76, 'Beatrix Coleman', 'Bea C.', 'Library and dog park both.', {[L]: 'member', [D]: 'member'}],
    [77, 'Callista Ng', 'Callista N.', 'Alto. Sings in the car, the shower and now on Tuesdays.', {[H]: 'member'}],
    [78, 'Dashiell Price', 'Dash P.', 'Whippet named Dart. Zero to forty in two seconds.', {[D]: 'member'}],
    [79, 'Evangeline Moss', 'Evangeline Moss', 'Bike tours every summer, this year along the coast.', {[Y]: 'member'}],
    [80, 'Fitzgerald Obi', 'Fitz O.', 'Book sale muscle. I carry the boxes nobody else wants to lift.', {[L]: 'member'}],
    [81, 'Gemma Hartley', 'gemma', 'Soprano. Learning harmonies by ear.', {[H]: 'member'}],
    [82, 'Horatio Vance', 'Horatio V.', 'Basset hound. We are slow, but we get there.', {[D]: 'member'}],
  ],
  leavers: [[D, 82, '2026-03-01 10:00', 'left'], [H, 70, '2026-06-30 18:00', 'removed'], [L, 72, '2025-11-15 09:00', 'left']],
  pending: [[Y, '2026-11-14 20:00']],
  // [group, date, start, hours, title, venue, capacity, guest_limit, options]
  // The choir's concerts and sing-alongs are at weekends and its rehearsals on
  // Tuesdays (the series below); the dog park works on Saturday mornings and
  // plays on Sundays; the cycling club rides at weekends and climbs before work;
  // the library has Saturday sales and weekday talks. Options: `yes` lists
  // members a post names as being there; `openBy` is a day by which RSVPs were
  // already open (a post says so); `moved` is how many minutes later than first
  // posted the event was held; `cancelled` is when it was called off.
  past: [
    [H, '2025-03-16', '15:00', 2, 'Spring sing-along', 'Hillcrest Community Church hall', 80, 2],
    [H, '2025-05-09', '19:30', 1.5, 'Spring concert', 'Hillcrest Community Church hall', 150, 4],
    [H, '2025-06-20', '19:30', 1.5, 'Summer solstice sing', 'Hillcrest Park bandstand', 100, 3],
    [H, '2025-09-13', '10:00', 2, 'Fall season kickoff', 'Hillcrest Community Church hall', 45, 0],
    [H, '2025-12-13', '19:00', 2, 'Winter concert', 'Hillcrest Community Church hall', 150, 4],
    [H, '2026-03-14', '15:00', 2, 'Spring sing-along', 'Hillcrest Community Church hall', 80, 2, {yes: [50, 20]}],
    [H, '2026-05-09', '19:00', 2, 'Spring concert', 'Hillcrest Community Church hall', 150, 4],
    [H, '2026-09-08', '18:30', 2, 'Fall season kickoff', 'Hillcrest Community Church hall', 45, 0],
    [D, '2025-02-22', '09:00', 2, 'Park cleanup', 'Hillcrest dog park, north gate', 25, 1],
    [D, '2025-04-19', '09:00', 2.5, 'Spring cleanup', 'Hillcrest dog park, north gate', 25, 1],
    [D, '2025-07-13', '10:00', 2, 'Pup splash day', 'Hillcrest dog park', 40, 2],
    [D, '2025-10-26', '11:00', 1.5, 'Howl-o-ween costume parade', 'Hillcrest dog park', 60, 3],
    [D, '2025-12-13', '10:00', 2, 'Holiday pup photos', 'Hillcrest dog park', 40, 2, {yes: [26]}],
    [D, '2026-04-18', '09:00', 2.5, 'Spring cleanup', 'Hillcrest dog park, north gate', 25, 1, {openBy: '2026-03-31'}],
    [D, '2026-07-12', '10:00', 2, 'Pup splash day', 'Hillcrest dog park', 40, 2, {openBy: '2026-06-24'}],
    [D, '2026-10-25', '11:00', 1.5, 'Howl-o-ween costume parade', 'Hillcrest dog park', 60, 3],
    [Y, '2025-03-23', '08:00', 3, 'Season opener ride', 'Hillcrest bike shop', 30, 0],
    [Y, '2025-06-01', '07:30', 4, 'Lakeshore 40', 'Lakeshore trailhead', 30, 0],
    [Y, '2025-08-14', '06:30', 1.5, 'Hill climb morning', 'Ridge Road turnout', 20, 0],
    [Y, '2025-10-05', '08:30', 3.5, 'Fall colors ride', 'Hillcrest bike shop', 30, 0, {moved: 30}],
    [Y, '2026-03-22', '08:00', 2.5, 'Season opener ride', 'Hillcrest bike shop', 30, 0],
    [Y, '2026-06-13', '07:30', 4, 'Lakeshore 40', 'Lakeshore trailhead', 30, 0, {yes: [26], openBy: '2026-05-29'}],
    [Y, '2026-09-19', '07:00', 5, 'Century practice ride', 'Hillcrest bike shop', 25, 0, {openBy: '2026-08-25', moved: -30}],
    [L, '2025-02-08', '09:00', 6, 'Book sale', 'Hillcrest Library community room', 12, 0, {yes: [28]}],
    [L, '2025-04-24', '18:30', 1.5, 'Author talk', 'Hillcrest Library community room', 50, 1],
    [L, '2025-06-28', '10:30', 1, 'Summer reading kickoff', 'Hillcrest Library children\'s room', 40, 2],
    [L, '2025-10-04', '09:00', 6, 'Book sale', 'Hillcrest Library community room', 12, 0],
    [L, '2025-12-06', '10:30', 1, 'Holiday story time', 'Hillcrest Library children\'s room', 40, 2],
    [L, '2026-02-07', '09:00', 6, 'Book sale', 'Hillcrest Library community room', 12, 0, {yes: [76, 56, 11], openBy: '2026-01-31'}],
    [L, '2026-06-24', '10:30', 1.5, 'Summer reading kickoff', 'Hillcrest Library children\'s room', 40, 2],
    [L, '2026-10-03', '09:00', 6, 'Book sale', 'Hillcrest Library community room', 12, 0],
  ],
  // The choir rehearses every Tuesday evening, all year, 18:30 to 20:30 like
  // the city community chorus it is based on (scripts/fixtures/real/
  // listings.json). Each rehearsal is its own event, posted about a week
  // ahead (the app has no recurrence feature). It skips the week after each
  // concert, the winter break and the Tuesday the fall kickoff took its
  // place; one week it met in the side chapel, and one was called off for a
  // wedding in the hall.
  series: [{g: H, title: 'Tuesday rehearsal', start: '18:30', hours: 2, venue: 'Hillcrest Community Church hall', capacity: 35, guest_limit: 0,
    from: '2025-01-21', to: '2026-11-17', skip: ['2025-05-13', '2025-12-16', '2025-12-23', '2025-12-30', '2026-05-12', '2026-09-08'],
    venues: {'2025-02-04': 'Hillcrest Community Church, side chapel'}, cancelled: {'2026-07-28': '2026-07-23 13:05'},
    descriptions: [
      ['2025-01-21', 'Weekly rehearsal for the spring program. We start at 6:30 with warm-ups and finish by 8:30. Folders stay on the shelf by the piano. Answer no if you will miss a week, so the section leads know.'],
      ['2025-05-20', 'Summer rehearsals are lighter: the summer songbook, a few rounds and whatever people bring. Come when you can, and answer so we know how many chairs to set out.'],
      ['2025-09-02', 'Weekly rehearsal for the winter program. Warm-ups at 6:30 sharp, sectionals most weeks after the break. Bring your folder and a pencil.'],
      ['2026-01-06', 'Tuesday rehearsal for the spring concert. Doors open at 6:15, warm-ups at 6:30. Please answer no if you will miss it, so sectionals can be planned.'],
      ['2026-05-19', 'Summer term: easy pieces and sight reading, no concert to prepare. The hall gets warm, so bring water.'],
      ['2026-09-15', 'Weekly rehearsal for the winter concert. The risers go up in November, so mind the cables by the side door. Folder and pencil, as always.'],
    ]}],
  // The latest library RSVP is the 2025 holiday story time, answered
  // 2025-11-28 with guests 1 and children 2, which rsvps.preview pre-fills.
  userPast: [
    [H, '2025-12-13', 1, 0, '2025-12-01 20:00'], [H, '2026-05-09', 1, 0, '2026-04-25 21:00'],
    [D, '2025-04-19', 0, 0, '2025-04-05 08:30'], [D, '2026-04-18', 1, 0, '2026-04-02 07:50'],
    [L, '2025-06-28', 1, 2, '2025-06-15 19:00'], [L, '2025-12-06', 1, 2, '2025-11-28 20:00'],
  ],
  upcoming: [
    {id: 'e-0301', g: H, title: 'Winter concert', description: 'Our winter program, with the children\'s choir joining for two songs. Free; donations welcome.',
      start: '2026-12-12T19:00:00-08:00', end: '2026-12-12T21:00:00-08:00', venue: 'Hillcrest Community Church hall', capacity: 150, guest_limit: 4,
      open: '2026-11-01T08:12:00-08:00', close: '2026-12-11T18:00:00-08:00', hosts: [1, 3], created: '2026-10-28T20:07:00-07:00', stepHours: 9,
      rsvps: [[1, 'yes', 1, 0], [3, 'yes', 1, 0], [9, 'yes', 2, 0], [11, 'yes', 1, 0], [14, 'yes', 2, 0], [15, 'yes', 0, 0], [20, 'yes', 3, 0],
        [24, 'yes', 1, 1], [30, 'yes', 2, 0], [37, 'yes', 1, 0]],
      // Five weeks out, about half the choir has answered and most bring family.
      later: [[23, 'yes', 2, 0], [33, 'yes', 1, 0], [41, 'yes', 3, 0], [45, 'yes', 2, 0], [49, 'yes', 1, 0], [50, 'yes', 2, 1], [54, 'yes', 0, 0],
        [58, 'yes', 4, 0], [62, 'yes', 2, 0], [66, 'yes', 1, 0], [74, 'no', 0, 0], [77, 'yes', 2, 0], [81, 'yes', 1, 0], [2, 'yes', 2, 0]]},
    {id: 'e-0302', g: H, title: 'Concert dress rehearsal', description: 'Full run with risers and lights. Black clothes.',
      start: '2026-12-10T19:00:00-08:00', end: '2026-12-10T21:30:00-08:00', venue: 'Hillcrest Community Church hall', capacity: 45, guest_limit: 0,
      open: '2026-11-01T09:41:00-08:00', close: '2026-12-10T12:00:00-08:00', hosts: [1], created: '2026-10-28T20:43:00-07:00', stepHours: 8,
      rsvps: [[1, 'yes', 0, 0], [3, 'yes', 0, 0], [9, 'yes', 0, 0], [11, 'yes', 0, 0], [14, 'yes', 0, 0], [15, 'yes', 0, 0], [20, 'yes', 0, 0], [24, 'yes', 0, 0]]},
    {id: 'e-0303', g: D, title: 'Saturday park cleanup', description: 'Rake, restock bags and spread mulch by the benches. Coffee provided.',
      start: '2026-11-21T09:00:00-08:00', end: '2026-11-21T11:00:00-08:00', venue: 'Hillcrest dog park, north gate', capacity: 25, guest_limit: 1,
      open: '2026-11-07T07:55:00-08:00', close: '2026-11-20T18:00:00-08:00', hosts: [10], created: '2026-11-05T18:22:00-08:00',
      rsvps: [[10, 'yes', 0, 0], [4, 'yes', 0, 0], [1, 'yes', 1, 0], [17, 'yes', 0, 0], [25, 'yes', 0, 0], [29, 'yes', 0, 0], [34, 'no', 0, 0]]},
    {id: 'e-0304', g: L, title: 'Holiday book sale volunteers', description: 'Volunteer shifts for the holiday book sale.',
      start: '2026-12-05T09:00:00-08:00', end: '2026-12-05T15:00:00-08:00', venue: 'Hillcrest Library community room', capacity: 8, guest_limit: 0,
      open: '2026-11-05T10:26:00-08:00', close: '2026-12-04T12:00:00-08:00', hosts: [8], created: '2026-11-03T10:04:00-08:00', stepHours: 9,
      rsvps: [[8, 'yes', 0, 0], [6, 'yes', 0, 0], [11, 'yes', 0, 0], [19, 'yes', 0, 0], [28, 'yes', 0, 0], [32, 'yes', 0, 0], [36, 'yes', 0, 0], [39, 'yes', 0, 0],
        [76, 'waitlist', 0, 0], [43, 'waitlist', 0, 0], [48, 'waitlist', 0, 0]]},
    {id: 'e-0305', g: L, title: 'Holiday story time', description: 'Winter stories and a craft. Children need a place too; babies under two do not.',
      start: '2026-12-19T10:30:00-08:00', end: '2026-12-19T11:30:00-08:00', venue: 'Hillcrest Library children\'s room', capacity: 40, guest_limit: 2,
      open: '2026-11-15T08:37:00-08:00', close: '2026-12-18T12:00:00-08:00', hosts: [13], created: '2026-11-12T10:18:00-08:00', stepHours: 6,
      rsvps: [[13, 'yes', 0, 0], [24, 'yes', 1, 2], [36, 'yes', 1, 1], [43, 'yes', 0, 2]]},
    {id: 'e-0306', g: D, title: 'Howl-iday costume parade', description: 'Costumes optional, treats guaranteed.',
      start: '2026-12-13T11:00:00-08:00', end: '2026-12-13T12:30:00-08:00', venue: 'Hillcrest dog park', capacity: 60, guest_limit: 3,
      open: '2026-11-13T09:08:00-08:00', close: '2026-12-12T18:00:00-08:00', hosts: [4], created: '2026-11-10T09:09:00-08:00',
      rsvps: [[4, 'yes', 0, 0], [15, 'yes', 1, 0], [21, 'yes', 0, 0], [25, 'yes', 1, 0]]},
    {id: 'e-0307', g: Y, title: 'Winter base miles ride', description: '30 easy miles, regroup at every turn.',
      start: '2026-11-29T08:00:00-08:00', end: '2026-11-29T11:00:00-08:00', venue: 'Hillcrest bike shop', capacity: 20, guest_limit: 0,
      open: '2026-11-10T11:14:00-08:00', close: '2026-11-28T18:00:00-08:00', hosts: [5, 12], created: '2026-11-08T12:26:00-08:00',
      rsvps: [[5, 'yes', 0, 0], [12, 'yes', 0, 0], [16, 'yes', 0, 0], [18, 'yes', 0, 0], [22, 'yes', 0, 0], [31, 'yes', 0, 0]]},
    {id: 'e-0308', g: H, title: 'Spring program planning', description: 'Section leads and helpers plan the spring program.',
      start: '2026-11-24T19:00:00-08:00', end: '2026-11-24T20:30:00-08:00', venue: 'Jonah and Miriam\'s living room', capacity: 8, guest_limit: 0,
      open: '2026-11-10T08:49:00-08:00', close: '2026-11-24T12:00:00-08:00', hosts: [1], created: '2026-11-09T20:11:00-08:00',
      rsvps: [[1, 'yes', 0, 0], [9, 'yes', 0, 0], [2, 'yes', 0, 0], [14, 'yes', 0, 0], [11, 'no', 0, 0]]},
  ],
  sheets: [
    ['s-0034', [D, 'Pup splash day', '2026'], 'Splash day supplies', '2026-07-11T18:00:00-07:00',
      [['pools', 'Kiddie pools', 3, [4, 10]], ['towels', 'Towels', 4, [1, 25]], ['treats', 'Frozen treats', 2, [17, 57]]], '2026-06-25T09:00:00-07:00'],
    ['s-0035', [H, 'Winter concert', '2025'], 'Winter concert volunteers', '2025-12-12T12:00:00-08:00',
      [['ushers', 'Ushers', 4, [14, 30, 54]], ['bake', 'Bake sale table', 3, [11, 50]], ['setup', 'Riser setup', 4, [1, 20]]], '2025-11-20T09:00:00-08:00'],
    ['s-0036', [L, 'Book sale', '2026-10'], 'Book sale shifts', '2026-10-02T12:00:00-07:00',
      [['early', 'Setup 8:00-10:00', 3, [8, 6]], ['mid', 'Cashier 10:00-13:00', 2, [28, 19]], ['late', 'Pack-up 13:00-15:00', 3, [80]]], '2026-09-15T09:00:00-07:00'],
    ['s-0037', [Y, 'Lakeshore 40', '2026'], 'Rest stop volunteers', '2026-06-12T18:00:00-07:00',
      [['water', 'Water table', 2, [71, 38]], ['repair', 'Repair stand', 1, [38]]], '2026-05-30T09:00:00-07:00'],
    ['s-0041', 'e-0301', 'Winter concert volunteers', '2026-12-11T12:00:00-08:00',
      [['ushers', 'Ushers', 4, [14, 30]], ['bake', 'Bake sale table', 3, [11]], ['setup', 'Riser setup (17:00)', 4, [1, 20]], ['programs', 'Print programs', 1, [3]]],
      '2026-11-02T10:00:00-08:00'],
    ['s-0042', 'e-0303', 'Cleanup supplies', '2026-11-20T18:00:00-08:00',
      [['bags', 'Waste bags restock', 2, [10]], ['rakes', 'Rakes', 4, [4]], ['coffee', 'Coffee thermos', 1, [1]], ['mulch', 'Mulch run (truck)', 1, [29]]],
      '2026-11-08T09:00:00-08:00'],
    ['s-0043', 'e-0304', 'Book sale shifts', '2026-12-04T12:00:00-08:00',
      [['early', 'Setup 8:00-10:00', 3, [8, 6]], ['mid', 'Cashier 10:00-13:00', 2, [19]], ['late', 'Pack-up 13:00-15:00', 3, []]], '2026-11-06T09:00:00-08:00'],
  ],
  swaps: [
    {id: 'sw-0016', sheet_id: 's-0034', from: 17, to: 1, give_slot: 'treats', want_slot: 'towels', state: 'expired',
      proposed_at: '2026-07-01T18:00:00-07:00', expires_at: '2026-07-03T18:00:00-07:00', decided_at: '2026-07-03T18:00:00-07:00'},
    {id: 'sw-0021', sheet_id: 's-0042', from: 29, to: 1, give_slot: 'mulch', want_slot: 'coffee', state: 'proposed',
      proposed_at: '2026-11-17T20:00:00-08:00', expires_at: '2026-11-19T20:00:00-08:00', decided_at: null},
  ],
  // Background texts, replies, past-event descriptions and post edits: fixtures/text/hillcrest.json.
  ...(({texts, replies, replies_for = {}, descriptions, edits = {}, extra = []}) => ({texts, replies, repliesFor: replies_for, descriptions, edits, extra}))(require('./text/hillcrest.json')),
  posts: [
    [D, 4, '2025-11-02T10:07:00-08:00', 'Welcome Archibald (Archie here) and his beagle, Pickle.'],
    [D, 10, '2026-05-10T09:42:00-07:00', 'Thanks to Augustus (Gus here) for the new water bowls by the gate.'],
    [D, 4, '2026-08-20T18:03:00-07:00', 'Shout-out to Theodore (Ted on here) and Augustina (Tina on here) for fixing the fence.'],
    [D, 10, '2026-09-05T08:31:00-07:00', 'Lorenzo (Enzo here) found the missing blue leash. And thanks, Eleanor (Nora here), for the treats.'],
    [L, 8, '2026-09-20T12:09:00-07:00', 'Bernadette (Bernie here) has the storeroom keys for the sale.'],
    [L, 6, '2026-10-10T10:21:00-07:00', 'Winifred (Freddie here) donated two boxes of picture books.'],
    [H, 1, '2026-11-02T09:04:00-08:00', 'Winter concert is December 12. The volunteer sheet for ushers, bake sale and risers is on the event page.', {kind: 'announcement'}],
    [H, 3, '2026-11-05T20:14:00-08:00', 'Section leads: the riser crew arrives at 17:00, keys from the church office.', {audience: 'hosts_only', event_id: 'e-0301'}],
    [D, 10, '2026-11-06T17:26:00-08:00', 'Hosts: the city drops off mulch Friday afternoon.', {audience: 'hosts_only', event_id: 'e-0303'}],
    [L, 8, '2026-11-06T09:08:00-08:00', 'Volunteers: aprons and the cash box are in the storeroom.', {audience: 'event_guests', event_id: 'e-0304'}],
    [H, 1, '2026-11-10T21:19:00-08:00', 'Planning meeting at our place on the 24th. Coffee from 6:45.', {audience: 'event_guests', event_id: 'e-0308'}],
    [L, 6, '2026-11-12T11:11:00-08:00', 'Holiday story time is read by Penelope (Nell on here) this year. Children need a place too; babies under two do not.'],
  ],
};

// The companion Mail seed: 19 threads in Jonah's mailbox.
module.exports.mail.threads = [
  {id: 'hc-cycling-request', subject: 'Your request to join the cycling club', messages: [
    {from: 5, at: '2026-11-15T08:30:00-08:00', body: 'Thanks for asking to join. I approve new riders after one easy ride. Can you come on the 29th? Sera'}]},
  {id: 'hc-seun-vouch', subject: 'Cycling club', messages: [
    {from: 16, at: '2026-11-14T21:00:00-08:00', body: 'Oluwaseun here (Seun on Stoopside). I told Sera I would vouch for you.'}]},
  {id: 'hc-monty-tube', subject: 'Spare tube', messages: [
    {from: 18, at: '2026-11-16T12:00:00-08:00', body: 'Montgomery (Monty on the club page) here. I have a spare 700x28 tube for you.'}]},
  {id: 'hc-iggy-route', subject: 'Saturday gravel route', messages: [
    {from: 22, at: '2026-11-12T19:00:00-08:00', body: 'Ignatius (Iggy on Stoopside). The gravel route is posted on the club page if you want to preview it.'}]},
  {id: 'hc-lana-kit', subject: 'Club kit order', messages: [
    {from: 47, at: '2026-11-10T10:00:00-08:00', body: 'Svetlana here (Lana on Stoopside). The club kit order closes Friday if you want a jersey.'}]},
  {id: 'hc-delia-retiring', subject: 'Delia is retiring', messages: [
    {from: 2, to: ['me'], at: '2026-11-16T22:10:00-08:00', body: 'Delia told the altos she is retiring after the spring program. Can we plan a send-off at the planning meeting without her knowing? Miriam'},
    {from: 'me', to: [2], at: '2026-11-16T22:30:00-08:00', body: 'Yes. She is not on the planning list, so we can talk freely there.'}]},
  {id: 'hc-church-hall', subject: 'Hall booking confirmed', messages: [
    {from: 'office@hillcresthallbookings.org', at: '2026-10-20T09:00:00-07:00', body: 'The hall is booked for December 10 and 12, 17:00 to 22:00.'}]},
  {id: 'hc-story-time', subject: 'Story time on the 19th', messages: [
    {from: 13, at: '2026-11-13T15:00:00-08:00', body: 'Would you read one story at holiday story time? Penelope'}]},
  {id: 'hc-book-sale', subject: 'Book sale volunteers', messages: [
    {from: 8, at: '2026-11-08T11:00:00-08:00', body: 'Thanks for offering to help at the holiday sale. The volunteer list is full and three people are waiting, so we are set. Ines'}]},
  {id: 'hc-vet', subject: 'Vaccination reminder for Biscuit', messages: [
    {from: 'frontdesk@hillcrestpetclinicmail.com', at: '2026-11-03T09:00:00-08:00', body: 'Biscuit is due for a booster this month.'}]},
  {id: 'hc-choir-dues', subject: 'Choir dues', messages: [
    {from: 3, at: '2026-09-15T18:00:00-07:00', body: 'Dues for the fall term are in. Three members still owe; list on the board page. Delia'}]},
  {id: 'hc-cleanup-swap', subject: 'Swap for Saturday?', messages: [
    {from: 29, at: '2026-11-17T20:05:00-08:00', body: 'I asked on the sheet: would you swap the coffee for the mulch run? My truck might be in the shop. Archie'}]},
  {id: 'hc-risers', subject: 'Risers', messages: [
    {from: 20, at: '2026-11-11T19:30:00-08:00', body: 'Risers are in the church basement behind the piano. Desmond'}]},
  {id: 'hc-library-board', subject: 'Friends board notes', messages: [
    {from: 6, at: '2026-10-15T20:00:00-07:00', body: 'Notes from the board meeting are on the Friends page. Next sale is December 5.'}]},
  {id: 'hc-water-bowls', subject: 'Water bowls', messages: [
    {from: 4, at: '2026-05-09T17:00:00-07:00', body: 'New bowls arrive tomorrow. Thanks for chipping in. Gus'}]},
  {id: 'hc-spring-program', subject: 'Spring program draft', messages: [
    {from: 'me', to: [3], at: '2026-11-12T22:00:00-08:00', body: 'Draft program attached on the board page. Thoughts before the 24th?'},
    {from: 3, at: '2026-11-13T08:40:00-08:00', body: 'Looks good. I would swap the second and third pieces.'}]},
  {id: 'hc-concert-carpool', subject: 'Concert carpool', messages: [
    {from: 30, at: '2026-11-09T12:00:00-08:00', body: 'Can I ride with you to the dress rehearsal? Yasmin'}]},
  {id: 'hc-sheet-music', subject: 'Your sheet music order', messages: [
    {from: 'orders@scorestackmusic.com', at: '2026-10-30T10:00:00-07:00', body: 'Your order of 45 copies has shipped.'}]},
  {id: 'hc-lost-dog', subject: 'Lost dog flyer', messages: [
    {from: 25, at: '2026-08-02T07:30:00-07:00', body: 'Pretzel is home, thanks for sharing the flyer. Raphael'}]},
];
