'use strict';
// Word and sentence pools for lanternfield-gen. Every name here is invented for the package: hosts and reviewers
// are fictional and shown by first name only, as the reference site does; no real person, listing or review text
// is used.
const FIRST = ['Aaron', 'Abby', 'Adela', 'Adrian', 'Aisha', 'Alan', 'Alba', 'Alec', 'Alma', 'Amara', 'Amir', 'Ana', 'Andre', 'Anika', 'Anton', 'Ari', 'Arlo', 'Asha', 'Ava', 'Bea', 'Ben', 'Bianca', 'Blake', 'Bo', 'Brenna', 'Bruno', 'Cal', 'Cam', 'Carla', 'Carmen', 'Cass', 'Cecil', 'Chen', 'Chloe', 'Clara', 'Cole', 'Cora', 'Dalia', 'Dana', 'Dante', 'Darius', 'Della', 'Dev', 'Diego', 'Dina', 'Eamon', 'Eden', 'Eli', 'Elise', 'Emeka', 'Emil', 'Erin', 'Esme', 'Evan', 'Fatima', 'Felix', 'Fern', 'Finn', 'Flora', 'Gabe', 'Gemma', 'Gia', 'Gil', 'Greta', 'Hana', 'Hank', 'Harper', 'Hector', 'Helen', 'Hugo', 'Ida', 'Ines', 'Ira', 'Iris', 'Isaac', 'Ivy', 'Jada', 'Jade', 'Jai', 'Jana', 'Jasper', 'Jen', 'Joel', 'Jonah', 'Josie', 'Jude', 'Juno', 'Kai', 'Kara', 'Kate', 'Kenji', 'Kian', 'Kira', 'Kofi', 'Lana', 'Lars', 'Leah', 'Leo', 'Lia', 'Lila', 'Linus', 'Liv', 'Lorna', 'Luca', 'Luis', 'Lupe', 'Mae', 'Malik', 'Mara', 'Marco', 'Maren', 'Mateo', 'Maya', 'Mei', 'Milo', 'Mina', 'Nadia', 'Nate', 'Neha', 'Nell', 'Nico', 'Nina', 'Noah', 'Nora', 'Odin', 'Olga', 'Omar', 'Opal', 'Oren', 'Otis', 'Paige', 'Paz', 'Pedro', 'Petra', 'Pia', 'Quinn', 'Rafa', 'Rania', 'Ravi', 'Reid', 'Remy', 'Rhea', 'Rosa', 'Rowan', 'Ruth', 'Sage', 'Sam', 'Sana', 'Sasha', 'Seth', 'Shay', 'Silas', 'Sofia', 'Sol', 'Suki', 'Tala', 'Tess', 'Theo', 'Tomas', 'Tova', 'Uma', 'Vera', 'Vic', 'Wade', 'Wes', 'Willa', 'Xavi', 'Yara', 'Yusuf', 'Zane', 'Zara', 'Zoe'];
const PAIRS = ['& Luis', '& Dana', '& Sam', '& Theo', '& Mei', '& Jonah', '& Rosa', '& Kai'];
const LANGS = [['English'], ['English', 'Spanish'], ['English', 'French'], ['English', 'Mandarin'], ['English', 'Polish'], ['English', 'Hindi'], ['English', 'Portuguese'], ['English', 'German'], ['English', 'Korean'], ['English', 'Tagalog']];
const WORK = ['Architect', 'Nurse', 'Teacher', 'Software engineer', 'Chef', 'Photographer', 'Musician', 'Retired engineer', 'Real estate agent', 'Graphic designer', 'Physical therapist', 'Bike mechanic', 'Florist', 'Writer', 'Small business owner', 'Ceramicist', 'Paralegal', 'Brewer'];
const HOBBY = ['restoring old furniture', 'long bike rides', 'baking sourdough', 'live music', 'gardening', 'running by the water', 'pottery', 'vintage records', 'trying every taco spot in town', 'birdwatching', 'board games', 'woodworking', 'swimming', 'film photography'];

const ADJ = ['Sunny', 'Bright', 'Quiet', 'Cozy', 'Airy', 'Leafy', 'Modern', 'Classic', 'Charming', 'Light-filled', 'Calm', 'Stylish', 'Restored', 'Spacious', 'Tucked-away', 'Updated', 'Warm', 'Garden-level', 'Top-floor', 'Corner'];
const PTYPE = {
  entire_home: { home: 'home', bungalow: 'bungalow', townhouse: 'townhouse', apartment: 'apartment', condo: 'condo', loft: 'loft', cottage: 'cottage', guesthouse: 'guesthouse', flat: 'flat' },
  private_room: { room: 'room', suite: 'guest suite' },
  shared_room: { shared: 'shared room' }
};
const FEATURE = {
  austin: ['with a shaded porch', 'with a backyard and grill', 'by the hike and bike trail', 'with a plunge pool', 'near live music', 'with a screened patio', 'with a sunny deck', 'a short ride to downtown'],
  chicago: ['steps from the L', 'with a vintage greystone feel', 'near the lakefront path', 'with a rooftop deck', 'with exposed brick', 'by the 606 trail', 'with a garden patio', 'in a classic two-flat'],
  'san-francisco': ['with a bay window', 'near the park', 'with city views', 'in a Victorian', 'on a quiet hill', 'with a fog-proof sunroom', 'near Muni lines', 'with a garden courtyard']
};
const DESC_OPEN = ['Settle into this {adj} {ptype} in {hood}.', 'Our {ptype} sits on a calm street in {hood}.', 'Welcome to a {adj} {ptype} in the heart of {hood}.', 'This {ptype} in {hood} was renovated with care and is ready for your stay.', 'A {adj} {ptype} on a tree-lined block of {hood}.'];
const DESC_MID = ['The kitchen is stocked for real cooking, with good knives and a coffee setup.', 'Big windows bring in light most of the day.', 'Beds are made with crisp cotton sheets and there are extra blankets in the closet.', 'There is a desk by the window with fast wifi for remote work.', 'Cafes, a grocery store and a laundromat are within a few blocks.', 'Street parking is easy most evenings.', 'The bathroom has a deep tub and plenty of hot water.', 'We left a guidebook with our favorite neighborhood spots.'];
// Lines only for an entire home.
const DESC_HOME = ['Families like the space to spread out and the quiet nights.', 'You will have the whole place to yourself.'];
// Lines only for a private or shared room.
const DESC_ROOM = ['The room has its own lock and a reading chair; the kitchen is shared.', 'I live here too and am happy to point you to the best tacos nearby.'];
// Neighborhood names that read with "the" in a sentence.
const THE = ['Loop', 'Near North Side', 'Near West Side', 'Lower West Side', 'Mission', 'Marina', 'Outer Sunset', 'Inner Richmond'];
const inHood = h => (THE.includes(h) ? 'the ' : '') + h;
const DESC_END = ['We hope you love it as much as we do.', 'Message us with any questions before you book.', 'Check-in is easy and we are a text away.', 'Please read the house rules before booking.'];

const REVIEW = {
  high: ['Exactly as pictured and spotless.', 'One of the best stays we have had in {city}.', '{host} was quick to answer and the place was ready early.', 'Great location in {hood}, quiet at night.', 'Comfortable beds and a really well stocked kitchen.', 'We would stay here again in a heartbeat.', 'Check-in instructions were clear and easy.', 'Lovely touches everywhere, from the coffee to the fresh flowers.', 'Perfect base for exploring {city}.', 'Walkable to great food, and the space felt like home.'],
  mid: ['Good value for the area.', 'Nice place overall, a few things could be updated.', 'Location in {hood} was handy.', 'The space was fine for a short stay.', 'Beds were a bit firm but we slept well.', 'Some street noise in the evening.', 'Wifi dropped a couple of times.', '{host} replied within a few hours.'],
  low: ['The place needed a better clean when we arrived.', 'Check-in did not go smoothly and it took a while to get in.', 'Photos made it look bigger than it is.', 'Hot water ran out quickly.', 'It was noisier than we expected.', 'We had to ask twice for extra towels.']
};
const GUEST_ASK = ['Hi {host}, is early check-in possible on our arrival day?', 'Hello! Could we drop our bags before check-in?', 'Hi {host}, is there parking near the place?', 'Hi! Is the place good for a toddler?', 'Hello, what is the best way to get there from the airport?', 'Hi {host}, can we check out a little late on the last day?', 'Hi, is there a hair dryer at the place?', 'Hello {host}, do you have a pack and play?'];
const HOST_REPLY = ['Hi {guest}! Yes, that should work, I will confirm the day before.', 'Hello {guest}, thanks for asking. Street parking is free after 6 pm.', 'Hi {guest}, the train is the easiest way, about 40 minutes.', 'Hi {guest}, sure thing. I will leave a note in the guidebook.', 'Hello {guest}! Unfortunately not this time, we have guests leaving that morning.', 'Hi {guest}, yes, there is one in the hall closet.'];

// Chicago Experiences and Services (v1 scope). Titles and texts are written for the package.
const EXPERIENCES = [
  ['Architecture walk through the Loop', 'history_culture', 120, 4500, 10, 'Loop'],
  ['Deep-dish pizza class in a home kitchen', 'food_drink', 150, 7900, 8, 'Lincoln Park'],
  ['River bridges history walk', 'history_culture', 90, 3900, 12, 'Near North Side'],
  ['Murals of Pilsen with a local painter', 'art_design', 105, 3800, 12, 'Lower West Side'],
  ['Blues history night with live music', 'entertainment', 180, 6500, 10, 'Bridgeport'],
  ['Neighborhood bike tour with stops for coffee', 'sports', 150, 5500, 10, 'Lake View'],
  ['Neighborhood food crawl in West Town', 'food_drink', 180, 8900, 10, 'West Town'],
  ['Screen printing workshop', 'art_design', 150, 7200, 6, 'Logan Square'],
  ['Hyde Park architecture and campus walk', 'history_culture', 120, 4200, 12, 'Hyde Park'],
  ['Pierogi making with a family recipe', 'food_drink', 150, 6800, 8, 'Near West Side'],
  ['Improv comedy workshop for beginners', 'entertainment', 120, 5000, 12, 'Lincoln Park'],
  ['Birding walk along the lakeshore', 'nature_outdoors', 120, 3500, 10, 'Uptown'],
  ['Jazz club evening with a musician', 'entertainment', 180, 7500, 8, 'Uptown'],
  ['Photo walk at the river at golden hour', 'art_design', 120, 5900, 8, 'Loop'],
  ['Craft beer tasting in a small brewery', 'food_drink', 120, 6200, 12, 'Logan Square'],
  ['Running tour on the lakefront trail', 'sports', 75, 3000, 10, 'Edgewater'],
  ['Vintage shopping walk in Wicker Park', 'art_design', 120, 4000, 8, 'West Town'],
  ['Mexican market breakfast tour', 'food_drink', 120, 5200, 10, 'Lower West Side'],
  ['Pottery wheel session', 'art_design', 120, 8500, 6, 'Edgewater'],
  ['Indoor climbing session for beginners', 'sports', 90, 6000, 8, 'Near North Side']
];
const SERVICES = [
  ['Private chef dinner at your stay', 'chef', [['Three-course dinner for two', 32000, 150], ['Family-style dinner for up to six', 54000, 180]], 'Near North Side'],
  ['Portrait photo session in the city', 'photography', [['30-minute session, 15 edited photos', 15000, 30], ['One-hour session, 40 edited photos', 26000, 60]], 'Loop'],
  ['In-stay massage', 'massage', [['60-minute Swedish massage', 13000, 60], ['90-minute deep tissue massage', 18500, 90]], 'Lincoln Park'],
  ['Personal training at the lakefront', 'training', [['One-hour session', 8000, 60], ['Three sessions', 21000, 60]], 'Lake View'],
  ['Hair and makeup for events', 'beauty', [['Makeup only', 11000, 60], ['Hair and makeup', 19000, 105]], 'West Town'],
  ['Breakfast catering delivered', 'catering', [['Breakfast for four', 9500, 30], ['Brunch spread for eight', 21000, 45]], 'Logan Square'],
  ['Yoga class at your stay', 'training', [['Private 60-minute class', 9000, 60], ['Group class up to six', 16000, 75]], 'Edgewater'],
  ['Family photo session', 'photography', [['45-minute session, 25 photos', 22000, 45]], 'Hyde Park'],
  ['Prenatal massage', 'massage', [['60-minute session', 14000, 60]], 'Uptown'],
  ['Meal prep for your week', 'chef', [['Five dinners for two', 38000, 180]], 'Near West Side'],
  ['Nail care at your stay', 'beauty', [['Manicure', 6000, 45], ['Manicure and pedicure', 11000, 90]], 'Lincoln Park'],
  ['Kids party catering', 'catering', [['Snacks and cake for twelve', 26000, 60]], 'Bridgeport']
];
const EXP_TEXT = {
  history_culture: ['We walk at an easy pace and stop often for stories about the buildings and the people who made them.', 'Expect about two miles on foot, with a coffee stop halfway.'],
  food_drink: ['You cook or taste alongside the host, and every guest leaves with the recipes.', 'Tell us about allergies when you book and we will plan around them.'],
  art_design: ['No experience needed; materials are included and you take your work home.', 'Groups stay small so everyone gets time with the host.'],
  entertainment: ['Seats are saved for the group, and the host shares the history between sets.', 'Drinks are not included; there is a two-drink minimum at the venue.'],
  nature_outdoors: ['Binoculars are provided, and the route is flat and stroller friendly.', 'We go out in most weather; dress in layers.'],
  sports: ['The pace suits beginners, and the host adjusts the route to the group.', 'Equipment is provided; wear clothes you can move in.']
};
module.exports = { DESC_HOME, DESC_ROOM, THE, inHood, EXP_TEXT, FIRST, PAIRS, LANGS, WORK, HOBBY, ADJ, PTYPE, FEATURE, DESC_OPEN, DESC_MID, DESC_END, REVIEW, GUEST_ASK, HOST_REPLY, EXPERIENCES, SERVICES };
