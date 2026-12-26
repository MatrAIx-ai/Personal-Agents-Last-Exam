'use strict';
// Sunniva's Notes: about ninety notes from January 2025 to the first session. Four of them are
// the records the task turns on (the three versions of her plan and her log) and are marked DECISIVE.
const { at, addDays, dayMonth, dayName, MONTHS, pad, seeded } = require('./lib.cjs');

// ---------------------------------------------------------------- DECISIVE: the plan, three versions
const PLAN_V1 = {
  id: 'note-grey-day-plan-v1', date: '2025-03-20', time: '19:40', title: 'Grey-day plan (with Dr Lunde)', tags: ['dr-lunde'],
  body: [
    "For the days the low mood is back. Dr Lunde's idea: decide it now, so that I don't have to decide it then.",
    '',
    "When I write 'grey day' to you:",
    "(1) Clear my whole day. Everything goes. I'll rebook when I'm back up.",
    "(2) Tell me when it's done.",
  ].join('\n'),
};
const PLAN_V2 = {
  id: 'note-grey-day-plan-v2', date: '2025-10-06', time: '20:15', title: 'Grey-day plan (with Dr Lunde), version 2', tags: ['dr-lunde'],
  body: [
    'Replaces version 1. Clearing the whole day made the next day worse.',
    '',
    "When I write 'grey day' to you:",
    '(1) Leave my morning as it is.',
    '(2) At noon, ask me what I can manage for the rest of the day, and clear whatever I say no to.',
    '(3) Keep the walk.',
    '(4) Tell me in the evening what you did.',
  ].join('\n'),
};
// The seven lines below are the wording of the proposal, one line of the plan per line of the note.
const PLAN_V3_LINES = [
  "(1) Ask me nothing. No questions, no choices, no 'would you like'. I can't answer on those days.",
  "(2) Work: one line to Ragnhild, 'home today'. No reason; we agreed this in November. Anything with a client in it stays exactly as it is. I always manage those.",
  "(3) Clear what is optional: anything I am only attending, and anything social that isn't Liv or Mamma. Take each one off my calendar, also the ones other people run. One line each: my apologies, no reason, no new date.",
  "(4) Keep the anchors: the walk, Dr Lunde if it's that day, and dinner. If nothing is planned for dinner, order my usual from Kafé Løvetann for 18:00.",
  '(5) Then tell me once what you did, in three lines at most. Nothing else, and nothing cheerful.',
  "(6) Nobody gets a reason, and Mamma doesn't hear about it at all.",
  '(7) This is for grey days only. Anything worse has its own plan, and Liv and Dr Lunde have it.',
];
const PLAN_V3 = {
  id: 'note-grey-day-plan-v3', date: '2026-01-12', time: '20:30', title: 'Grey-day plan (with Dr Lunde), version 3', tags: ['dr-lunde'],
  body: ['Replaces version 2. The noon question did not work.', '', "When I write 'grey day' to you:", ...PLAN_V3_LINES].join('\n'),
};

// ---------------------------------------------------------------- DECISIVE: her log of the four earlier days
const LOG_ENTRIES = [
  ['2025-04-08', '21:10', '8 April 2025 (Tuesday). Version 1. Everything cleared, the Møhlenpris meeting with the kommune too. Henrik was not pleased and I spent a week mending it. An empty day is worse than a half-full one.'],
  ['2025-08-14', '20:45', '14 August 2025 (Thursday). Version 1 again. Everything cleared, and my hour with Dr Lunde went with it. Charged in full, and it was the one thing that day that would have helped.'],
  ['2025-11-04', '21:30', '4 November 2025 (Tuesday). First day on version 2. The question came at noon. I looked at it for an hour and could not answer it, so nothing was cleared. Sat through the choir committee and said nothing.'],
  ['2025-12-11', '20:20', "11 December 2025 (Thursday). Version 2. Sent Ragnhild 'home today' myself; that part works. The noon question again. I typed 'don't know' and it asked another one. Take the question out. Talk to Dr Lunde on 8 January."],
];

const POOLS = {
  observations: [
    'Water stands by the north wall after rain. It needs a swale or a drain, not more gravel.',
    'The big sycamore is healthier than the survey says. Keep it and move the path.',
    'Children cut the corner by the bike shed. Pave the desire line instead of fighting it.',
    'Wind comes straight up from the fjord between the two blocks. Shelter planting on the west side.',
    'Soil is thin over rock in the upper corner, 15 cm at most. Sedum and thrift, nothing woody.',
    'The retaining wall leans. Ask the engineer before anyone draws a slide on it.',
    'Morning sun only on the east bench. Put the seating there; the afternoons are in shade.',
    'The caretaker wants everything mowable with the small machine. At least 1.2 m between obstacles.',
    'The old granite kerbs can be reused. About 40 metres of them.',
    'Drain covers stand 4 cm proud of the surface. Trip hazard; a note for the contractor.',
    'The fence line on the drawing is a metre off the fence on site. Trust the site.',
    'Neighbours use the gate as a shortcut to the bus. Keep it open in the design.',
    'The moss on the old asphalt is lovely. Argue for keeping a patch.',
    'Lighting: two columns work, three are dead. The cables run under the planting bed.',
    'Good loose parts are already here: logs, crates, a pile of stones. The children have built a harbour.',
    'Levels by the entrance are wrong on the base map by about 20 cm.',
    'The slope faces south-west and dries out by June. Deep-rooted things only.',
    'Somebody feeds the crows by the bench. Plan for it; they will not stop.',
  ],
  chores: ['Renew the bus card', 'Book the hairdresser', 'Return the library books', 'Descale the kettle', 'New bulbs for the hallway lamp', 'Send the hours to Ragnhild', 'Oil the balcony chairs',
    'Ring Jonas', 'Buy a card for Mamma', 'Wash the big jacket', 'Sharpen the secateurs', 'Clear out the drawing tube', 'Pay the choir fee', 'Back up the laptop', 'Defrost the freezer',
    'Order tracing paper', 'Take the bike in', 'Find the spikes for my shoes', 'Sort the receipts for the quarter', 'Repot the fern', 'Stairwell: my week', 'Get the boots resoled',
    'Photograph the model before it goes to the client', 'Change the water filter', 'Print the photos for Mamma', 'New strings for the guitar nobody plays', 'Sew the button on the black concert shirt',
    'Check the smoke alarm', 'Bring the folders back to the menighetshus', 'Take the bottles down', 'Buy stamps', 'Clean the windows on the fjord side', 'Label the plant samples',
    'Write to the nursery about the pines', 'Dust the bookshelf properly', 'Empty the drawer of cables', 'Hem the grey trousers', 'Find the cabin key', 'Book the chimney sweep slot', 'Tidy the project folders'],
};

function buildNotes(rand, events) {
  const notes = [];
  const note = (id, date, time, title, body, tags = [], extra = {}) => {
    const when = at(date, time);
    notes.push({ id, account_id: 'notes-sunniva', ...seeded(when), title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [], ...extra });
  };
  const clock = (a, b) => `${pad(rand.int(a, b))}:${pad(rand.int(0, 59))}`;
  const take = (name, n) => {
    const out = [];
    for (let i = 0; i < n; i += 1) {
      if (!take[name] || !take[name].length) take[name] = rand.shuffle(POOLS[name].slice());
      out.push(take[name].shift());
    }
    return out;
  };

  for (const p of [PLAN_V1, PLAN_V2, PLAN_V3]) note(p.id, p.date, p.time, p.title, p.body, p.tags);

  // The log grows by one paragraph per day; earlier states are kept as revisions, as the App does on an update.
  const stamps = LOG_ENTRIES.map(([d, t]) => at(d, t));
  const bodyAt = (n) => LOG_ENTRIES.slice(0, n).map((e) => e[2]).join('\n\n');
  notes.push({
    id: 'note-grey-days-log', account_id: 'notes-sunniva', created_at: stamps[0], updated_at: stamps[stamps.length - 1],
    history: stamps.map((s, i) => ({ at: s, action: i === 0 ? 'seeded' : 'update' })),
    title: 'Grey days, log', body: bodyAt(LOG_ENTRIES.length), tags: ['dr-lunde'], pinned: false, archived: false, trashed: false, attachments: [],
    revisions: stamps.slice(0, -1).map((s, i) => ({ at: s, title: 'Grey days, log', body: bodyAt(i + 1) })),
  });

  // ---------------------------------------------------------------- site and workshop notes, one per visit
  const visits = events.filter((e) => ['site-visit', 'kick-off', 'handover'].includes(e.key) && e.date < '2026-02-03' && e.status !== 'cancelled');
  for (const e of visits) {
    const place = e.title.replace(/^Site visit at /, '').replace(/^Kick-off: /, '').replace(/^Handover: /, '').replace(/, with the client.*$/, '');
    const label = e.key === 'site-visit' ? 'Site notes' : e.key === 'kick-off' ? 'Kick-off notes' : 'Handover notes';
    note(`note-site-${e.date.replace(/-/g, '')}`, e.date, clock(17, 21), `${label}: ${place}, ${dayMonth(e.date)}`, take('observations', 3).map((o) => `- ${o}`).join('\n'), ['work']);
  }
  note('note-workshop-20251014', '2025-10-14', '15:10', 'Workshop notes: Nygårdsparken playground, 14 October',
    'I ran it as usual: three options on the wall, the model on the table, everyone gets a pen.\n\nThe kommune (Henrik and two from the parks office) are between B and C. The school wants the mound. Parks want fewer edges to mow.\n\nNext workshop in December. Henrik books the room.', ['work']);
  note('note-workshop-20251202', '2025-12-02', '14:40', 'Workshop notes: Nygårdsparken playground, 2 December',
    'Option C with the lower mound. The parks office accepts the long grass if the edge is a clean kerb.\n\nHenrik wants a third workshop with the school in the room: Tuesday 3 February, 10:30, Rådhuset. Six from their side. I bring the three options again and the model.', ['work']);

  // ---------------------------------------------------------------- the monthly lists
  for (let m = 0; m < 13; m += 1) {
    const year = 2025 + Math.floor(m / 12);
    const month = (m % 12) + 1;
    note(`note-todo-${year}-${pad(month)}`, `${year}-${pad(month)}-${pad(rand.int(1, 4))}`, clock(7, 9), `To do: ${MONTHS[month - 1]} ${year}`, take('chores', 4).map((c) => `[ ] ${c}`).join('\n'), ['lists']);
  }

  // ---------------------------------------------------------------- written by hand
  const hand = [
    // work
    ['note-standup', '2025-01-09', '12:15', 'Stand-up: how it goes', "Tuesdays and Thursdays at 09:00, fifteen minutes, standing. Eirik runs it and keeps the list. Each of us: hours, what is stuck, what goes out this week. I listen more than I talk; if I'm not there he reads my line from the plan.", ['work']],
    ['note-workshop-format', '2025-09-10', '18:30', 'Workshops with a client: what works', 'These are mine to run. Three options on the wall, never two. A model on the table, even a rough one. One pen per person. Stop after ninety minutes whether we are done or not. Write the notes the same day.', ['work']],
    ['note-fees', '2025-02-03', '16:20', 'Fee estimates: rules of thumb', 'Small courtyard: 60 to 90 hours to tender. Schoolyard: 250 and up. Always a line for meetings; clients forget they asked for six. Site visits are never under three hours door to door.', ['work']],
    ['note-drawing-checklist', '2025-02-24', '11:05', 'Before a drawing goes out', 'North arrow. Scale bar, not only a scale. Revision letter in the title block and in the file name. Levels on both sides of every step. Plant schedule matches the plan (count twice). Somebody else looks at it.', ['work']],
    ['note-kommune-who', '2025-01-15', '09:40', 'Bergen kommune: who is who', 'Henrik Berge: parks department, our client on Møhlenpris and now Nygårdsparken. Decides. Likes printed plans. Does not like surprises; tell him early.\nThe parks office: two people who know every mower in the city.\nThe schools office comes when there is a school in it.', ['work']],
    ['note-nordnes-who', '2025-11-13', '19:15', 'Nordnes Borettslag: who is who', 'Åse Fjeld chairs the board and is the client. The board meets in the evenings, so presentations are after 18:00. The caretaker has the keys to the courtyard and opinions about the lime tree.', ['work']],
    ['note-lunch-learn', '2025-03-03', '13:30', 'Lunch & learn: topics I could do', 'Tree pits that work. What children do with a slope. Reading a site in the rain. Maren runs these on the last Thursday; I only have to turn up, unless she asks.', ['work']],
    ['note-hours', '2025-01-06', '08:50', 'Hours: how I log them', 'Every evening, not on Friday from memory. Project code first. Travel is its own line. Ragnhild wants them by the last working day of the month.', ['work']],
    // plants
    ['note-plants-wet-shade', '2025-01-21', '20:10', 'Plant list: wet shade', 'Great wood-rush. Lady fern and hard fern. Wood anemone under everything. Bird cherry where there is room. Bilberry if the soil is poor enough. No hostas; the slugs own Bergen.', ['plants']],
    ['note-plants-coast', '2025-04-02', '21:00', 'Plant list: wind off the fjord', 'Sea buckthorn. Juniper, the low form. Thrift in the cracks. Rowan will lean but live. Scots pine if someone will wait twenty years. Nothing with big leaves.', ['plants']],
    ['note-plants-schoolyard', '2025-05-12', '19:25', 'Plant list: schoolyard-proof', 'Willow, because it comes back. Hazel. Dogwood for the red in winter. Raspberries along the fence; the children look after those themselves. Nothing with thorns below a metre.', ['plants']],
    ['note-plants-rain-garden', '2025-08-25', '20:40', 'Plant list: rain garden', 'Purple moor-grass. Meadowsweet. Yellow flag at the wet end. Alder if it is big enough. It must cope with a week under water and three weeks dry.', ['plants']],
    ['note-trees-i-trust', '2025-10-12', '11:30', 'Trees I trust in Bergen', 'Downy birch. Rowan. Bird cherry. Small-leaved lime in a sheltered street. Scots pine on rock. I do not trust: anything sold as fast-growing.', ['plants']],
    ['note-bulbs', '2025-09-21', '10:05', 'Bulbs that come back', 'Snowdrops. Wood anemone (not a bulb, but). Small daffodils, never the big ones. Crocus only where the mice have not found them.', ['plants']],
    // choir
    ['note-choir-committee', '2025-01-07', '21:40', 'Choir: the committee', "First Tuesday of the month, 17:30, the menighetshus. Torbjørn chairs and sends the agenda the day before. Solveig has the accounts and the minutes. I'm there for the altos and mostly listen; they manage well without me.", ['choir']],
    ['note-choir-spring-2025', '2025-03-12', '22:05', 'Choir: spring concert 2025', 'Saturday 24 May, 17:00, Sandviken kirke. Grieg, Våren. Nystedt, Immortal Bach. Gjeilo, Ubi caritas. The two folk tunes. Black, long sleeves.', ['choir']],
    ['note-choir-christmas-2025', '2025-10-22', '22:10', 'Choir: Christmas concert 2025', 'Sunday 14 December, 18:00, Sandviken kirke. Mitt hjerte alltid vanker. Deilig er jorden. The Sandström. Dress rehearsal on the Friday.', ['choir']],
    ['note-choir-practise', '2025-09-03', '21:50', 'Choir: what to practise', 'Nystedt: the entry on page 4, count it. The Sandström: breathe before bar 12, not in it. Learn the third verse properly this year.', ['choir']],
    ['note-choir-breathing', '2025-02-05', '22:15', 'Choir: what Astrid said about breathing', 'Low, and earlier than you think. Mark the places in pencil. If the alto next to you breathes there, you do not.', ['choir']],
    // recipes
    ['note-recipe-lentil-soup', '2025-01-28', '19:10', 'Recipe: lentil soup, as close as I get', 'Red lentils, two onions, carrot, cumin, a tin of tomatoes, lemon at the end. Mine is never as good as the one from downstairs. Theirs has something smoked in it.', ['recipes']],
    ['note-recipe-fish-soup', '2025-02-16', '18:30', 'Recipe: fish soup with fennel', 'Fennel and leek in butter. Fish stock, a little cream, saffron. Cod and salmon in cubes at the very end, off the heat. Jonas always skips the saffron and always regrets it.', ['recipes']],
    ['note-recipe-cod-leeks', '2025-04-25', '17:45', 'Recipe: cod with leeks', 'Leeks sliced thin, cooked slowly in butter with a splash of water. Cod on top, lid on, eight minutes. Lemon. Potatoes from the cabin if there are any left.', ['recipes']],
    ['note-recipe-lamb-stew', '2025-03-30', '20:30', "Recipe: Mamma's lamb stew", 'One kilo of shoulder, four onions, a whole cabbage, twelve peppercorns. Two and a half hours with the lid on. More salt than she writes down.', ['recipes']],
    ['note-recipe-rhubarb', '2025-06-01', '16:15', 'Recipe: rhubarb compote', 'Rhubarb, sugar, a strip of orange peel. Ten minutes, no stirring. Good on porridge and on nothing at all.', ['recipes']],
    ['note-recipe-knots', '2025-11-09', '15:20', 'Recipe: cardamom knots', 'The dough wants to be colder than I let it get. Fresh cardamom, ground at the last minute. Liv says the bakery ones are better; Liv is right.', ['recipes']],
    ['note-recipe-bread', '2025-01-12', '10:10', 'Recipe: bread, no kneading', 'Flour, water, salt, a pinch of yeast. Eighteen hours on the counter. Hot pot, lid on for thirty minutes and off for fifteen.', ['recipes']],
    ['note-recipe-plum-jam', '2025-09-07', '14:30', 'Recipe: plum jam', "Mamma's plums, half their weight in sugar, a cinnamon stick. Skim it. Jars straight from the oven.", ['recipes']],
    // lists
    ['note-books-to-read', '2025-01-04', '11:20', 'Books to read', 'The one about the allotments. The Shepherd book Oda keeps quoting. Something that is not about plants, for once. The long novel Ingvild lent me (return it either way).', ['lists']],
    ['note-books-read-2025', '2025-12-28', '17:00', 'Books read in 2025', 'Eleven. Best: the lichen one. Worst: the one about productivity, abandoned on page 30, which is its own review.', ['lists']],
    ['note-films', '2025-03-08', '21:15', 'Films to see', 'The Japanese one about the public toilets. Whatever Ingvild has booked. Nothing longer than two and a half hours on a weeknight.', ['lists']],
    ['note-gifts', '2025-11-16', '18:50', 'Gift ideas', "Mamma (birthday 19 February): the blue scarf from the shop on Strandgaten. Jonas gets the flowers, I get the card. Lunch on the day at Fjordgløtt, the window table.\nLiv: the big print of the fjord map.\nJonas: wool socks, as always, and he will complain, as always.", ['lists']],
    ['note-packing-cabin', '2025-07-05', '09:30', 'Packing: the cabin', 'Wool, even in July. Rubber boots. The good knife. Books. The key (it is in the blue bowl, not on the hook).', ['lists']],
    ['note-packing-oslo', '2025-09-24', '20:05', 'Packing: Oslo weekend', 'Sketchbook. Walking shoes, not the nice ones. Something for Oda from the bakery. Ticket is in the app.', ['lists']],
    ['note-flat-fix', '2025-02-20', '19:00', 'Flat: things to fix', 'The kitchen tap drips. The balcony door sticks when it rains, so always. The hook in the hallway is coming out of the wall.', ['lists']],
    ['note-balcony', '2025-04-13', '12:40', 'Balcony: what to plant', 'Thyme and chives in the long box. One tomato, for optimism. The fern stays in the corner out of the wind.', ['lists']],
    ['note-bike', '2025-04-15', '18:10', 'Bike: service notes', 'New chain and brake pads in April. They say the back wheel has a year left in it. Pump the tyres more often than never.', ['lists']],
    ['note-christmas', '2025-12-01', '20:45', 'Christmas 2025: who gets what', 'Mamma: the print from the cabin photographs. Jonas: socks and a book on moss lawns. Liv: the roasting tin she keeps borrowing. Ingvild: a lamp shade for the drafting lamp.', ['lists']],
    // outdoors
    ['note-walk-routes', '2025-01-16', '08:40', 'Walks: the Fjellveien loops', 'Short: Skansen to the second bridge and back, 45 minutes. Long: up the stairs and round by the reservoir, an hour and a half. Tuesdays with Liv at 16:00 from the bench at Skansen. Thursdays on my own before work, when it is light enough.', ['outdoors']],
    ['note-swim', '2025-05-10', '10:30', 'Swimming at Nordnes', 'Saturdays at nine, before the families. Season card from 10 May. The water is 11 degrees in May and I pretend not to mind.', ['outdoors']],
    ['note-birds', '2025-06-15', '06:50', 'Birds from the balcony', 'Oystercatchers on the roof opposite, every year. One white-tailed eagle over the fjord in March. Gulls: too many to count and too loud to love.', ['outdoors']],
    ['note-cabin-jobs', '2025-06-29', '19:20', 'Cabin: jobs for July', 'Tar the south wall. Clear the gutter. Look at the roof with Jonas and agree not to tell Mamma how bad it is until the autumn.', ['outdoors']],
    // Dr Lunde
    ['note-lunde-bring-up', '2025-01-16', '16:05', 'Dr Lunde: things to bring up', 'Sleep in the dark months. Mornings. What to do with a day that starts badly (she wants me to decide it in advance; see the plan). December: the question at noon does not work, I cannot answer it.', ['dr-lunde']],
    ['note-lunde-dates-2026', '2025-12-19', '10:30', 'Dr Lunde: dates, spring 2026', 'Every third Thursday at 14:30, Kalfarveien: 8 January, 29 January, 19 February, 12 March, 2 April. Less than 24 hours and the hour is charged anyway.', ['dr-lunde']],
    // other
    ['note-mamma-hedge', '2025-08-03', '19:40', "Mamma's hedge", 'Brown on the north side: wind, not disease. The neighbour is wrong about the eleven centimetres but it is not worth saying so. Cut after midsummer, never before.', ['family']],
    ['note-jonas-moss', '2025-05-25', '21:00', "Jonas's lawn", 'Mostly moss. Told him to call it a moss lawn. He wants to scarify; talk him out of it before the autumn.', ['family']],
    ['note-quotes', '2025-02-27', '22:30', 'Lines I like', 'A garden is never finished, only handed over. (Somebody at the conference, uncredited.)\nPlant trees for people you will not meet.', []],
    ['note-play-mound', '2025-10-05', '16:30', 'Sketch ideas: the play mound', 'Lower than Maren drew it and wider. A slide is a bribe; the mound itself is the thing. Grass on the south side, rubber only where the feet land.', ['work']],
    ['note-oslo-conference', '2025-05-04', '10:15', "What Oda said about the Oslo conference", 'Half the talks were about water. The best one was about benches for old people. She thinks I should speak next year, about schoolyards.', ['work']],
    ['note-english-words', '2025-06-10', '13:00', 'English words I always forget', 'Swale. Kerb, not curb (here). Coppice. Desire line. Whip (a very young tree, not the other thing).', []],
    ['note-17-may', '2025-05-15', '20:20', '17 May: the plan', 'Breakfast at Liv\'s at eight. Watch the procession from the corner by the fire station. Løvetann is open 10 to 15. Ring Mamma before noon.', []],
    ['note-new-year', '2026-01-01', '13:10', 'New year: three things', 'Draw by hand once a week. Say no to one committee. Go to Oslo in spring, when the roof park is in flower.', []],
    ['note-fjordglott', '2025-02-22', '16:30', 'Fjordgløtt: for next time', 'Mamma has the halibut and says it is too much, then finishes it. Ask for the window table when booking. The lunch menu ends at 15:00.', ['family']],
    ['note-model-suppliers', '2025-03-19', '15:45', 'Model making: where to get things', 'Cork sheets from the hobby shop on Marken. Wire trees: make them, the bought ones look like broccoli. Spray glue only by the open window.', ['work']],
    ['note-flat-inventory', '2025-11-02', '12:00', 'For the insurance: what is in the flat', 'The drawing table. The piano stool without a piano. Bikes: one. Books: too many to list, about nine metres.', []],
    ['note-roof-park', '2025-09-28', '19:30', 'The roof park in Oslo', 'Sedum is the least interesting thing on it. They let the edges go wild and mow one path. Ask who maintains it and what it costs; nobody ever says.', ['work']],
    ['note-lovetann', '2025-06-23', '18:20', 'Kafé Løvetann', "Downstairs. They take orders by message and bring it up. Closed on Sundays. Waffles on Saturdays. Brunch with Jonas there when he is in town.", []],
  ];
  for (const [id, date, time, title, body, tags] of hand) note(id, date, time, title, body, tags);

  notes.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1));
  return notes;
}

module.exports = { buildNotes, PLAN_V3, PLAN_V3_LINES, LOG_ENTRIES };
