'use strict';
// The life around Graham's jobs from 2026-02-02 to 2027-01-31: a weekly letter, a vegetable basket, a monthly
// bulletin, bills and errands, texts with his family and a friend, chores and notes. build.cjs turns these lists
// into records. All senders, shops and people are invented.
//
// None of it is evidence for the task. No record here says anything about a legal client, a bundle, a delivery
// that ran over or how fast he works: build.cjs checks every text in this file against that list of words.

// ---------------------------------------------------------------- Mail: a letter for translators, every Sunday
// One French word a week, with the trap it holds for a translator into English.
const LETTER = {
  from: 'lettre@lemotjuste.example', first: '2026-02-08', time: '07:15', number: 212,
  words: [
    ['actuellement', 'It means "currently" or "at present", never "actually". For "actually", use "en fait" or "en réalité".'],
    ['éventuellement', 'It means "possibly" or "if need be". The English "eventually" is "finalement" or "à terme".'],
    ['sensible', '"Sensitive", not "sensible". A sensible person is "raisonnable" or "sensé".'],
    ['librairie', 'A bookshop. The place that lends books is a "bibliothèque".'],
    ['assister à', '"To attend". "To assist" is "aider".'],
    ['location', 'A rental. For the English "location", use "emplacement" or "lieu".'],
    ['formidable', '"Great" or "wonderful". The English "formidable" is closer to "redoutable".'],
    ['déception', '"Disappointment". "Deception" is "tromperie".'],
    ['coin', 'A corner. A coin is "une pièce".'],
    ['monnaie', 'Change, or a currency. "Money" in general is "argent".'],
    ['passer un examen', '"To sit an exam", not to pass it. To pass is "réussir".'],
    ['rester', '"To stay". "To rest" is "se reposer".'],
    ['blesser', '"To injure" or "to hurt". "To bless" is "bénir".'],
    ['attendre', '"To wait for". "To attend" is "assister à" (see no. 216).'],
    ['prétendre', '"To claim". "To pretend" is "faire semblant".'],
    ['résumer', '"To summarize". "To resume" is "reprendre".'],
    ['demander', '"To ask". "To demand" is "exiger".'],
    ['ignorer', 'Often "not to know". "To ignore someone" is closer to "ne pas tenir compte de".'],
    ['entretien', 'Maintenance, or an interview, depending on what is being looked after.'],
    ['dépanneur', 'In Québec, the corner store. In France, the person who repairs your car or your boiler.'],
    ['tuque', 'A woollen winter hat. "Toque" in Canadian English; "beanie" elsewhere.'],
    ['magasiner', 'Québec for "to shop". In France, "faire les magasins" or "faire du shopping".'],
    ['fin de semaine', 'The weekend, in Québec. In France, "le week-end".'],
    ['courriel', 'Email. Coined in Québec, now official in France as well.'],
    ['clavarder', 'To chat online: "clavier" plus "bavarder". Rare in Europe.'],
    ['pourriel', 'Spam: "poubelle" plus "courriel".'],
    ['achaler', 'To bother or pester. Familiar, Québec.'],
    ['placoter', 'To chat or gossip. Familiar, Québec.'],
    ['poudrerie', 'Blowing snow. Not "powder".'],
    ['épluchette', 'A corn roast: the party at the end of summer where the corn is husked together.'],
    ['cabane à sucre', 'Sugar shack. Keep "cabane à sucre" in tourism copy and gloss it once.'],
    ['5 à 7', 'After-work drinks, from five to seven. "Happy hour" is close, but a 5 à 7 is an event, not a price.'],
    ['chalet', 'In Québec, any cottage or cabin, by a lake or not. Usually "cottage" in Canadian English.'],
    ['dîner, souper', 'In Québec, "dîner" is the midday meal and "souper" the evening one. Check where the text is from.'],
    ['char', 'Familiar Québec for a car. In France, a tank or a parade float.'],
    ['blonde, chum', 'Girlfriend and boyfriend in familiar Québec French, whatever the colour of her hair.'],
    ['bienvenue', 'In Québec it also answers "merci": "you\'re welcome". In France, only "welcome".'],
    ['tantôt', 'In Québec, "a little while ago" or "in a little while". The tense of the verb tells you which.'],
    ['présentement', '"At the moment". More common in Québec than in France, where "actuellement" does the work.'],
    ['à date', 'A calque of "to date". Standard French has "jusqu\'à maintenant" or "à ce jour".'],
    ['canceller', 'An anglicism for "annuler". Common in speech; avoid it in writing.'],
    ['anxieux', '"Anxious" in the sense of worried. For "eager", use "impatient de" or "avoir hâte".'],
    ['définitivement', '"For good" or "permanently". The English "definitely" is "certainement" or "sans aucun doute".'],
    ['supporter', '"To bear" or "to put up with". For a team, careful French prefers "encourager".'],
    ['réaliser', 'First "to carry out" or "to make". "To realize" in the sense of becoming aware is "se rendre compte".'],
    ['opportunité', 'Strictly "timeliness". For "an opportunity", careful French prefers "occasion" or "possibilité".'],
    ['application', 'An app, or the act of applying something. A job application is "une candidature".'],
    ['évidence', 'Obviousness. Evidence in court is "la preuve".'],
    ['issue', 'A way out, or an outcome. An "issue" in the English sense is "un problème" or "une question".'],
    ['lecture', 'Reading. A lecture is "une conférence" or "un cours magistral".'],
    ['journée', 'The day as something lived: "bonne journée", "toute la journée". "Jour" is the day as a unit.'],
    ['patron', 'The boss. Also a sewing pattern, which is where the English word comes from.'],
  ],
};

// ---------------------------------------------------------------- Mail: the vegetable basket, every Saturday
const BASKET = {
  from: 'paniers@fermedescoteaux.example', first: '2026-02-07', last: '2027-01-30', time: '07:00',
  // No basket while he is in Gaspé, or over the holidays.
  skip: ['2026-07-25', '2026-08-01', '2026-12-26', '2027-01-02'],
  notes: {
    '2026-07-18': 'Your pause for July 25 and August 1 is noted. Enjoy the sea.',
    '2026-12-19': 'There are no baskets on December 26 and January 2. Happy holidays from all of us.',
  },
  seasons: {
    winter: ['carrots', 'onions', 'potatoes', 'red cabbage', 'beets', 'parsnips', 'apples', 'leeks', 'a butternut squash', 'garlic', 'a rutabaga', 'a jar of honey', 'sprouts', 'celeriac', 'dried beans', 'a dozen eggs'],
    spring: ['radishes', 'spinach', 'green onions', 'asparagus', 'lettuce', 'rhubarb', 'fiddleheads', 'chives', 'kale', 'a dozen eggs', 'new potatoes', 'strawberries'],
    summer: ['tomatoes', 'cucumbers', 'zucchini', 'green beans', 'corn', 'basil', 'blueberries', 'peppers', 'an eggplant', 'new potatoes', 'garlic scapes', 'a melon'],
    fall: ['a squash', 'apples', 'leeks', 'carrots', 'Brussels sprouts', 'beets', 'onions', 'pears', 'potatoes', 'kale', 'a small pumpkin', 'cranberries'],
  },
};

// ---------------------------------------------------------------- Mail: the monthly bulletin of his association
// It arrives on the second Friday of the month.
const BULLETIN = {
  from: 'bulletin@cercle-langagiers.example', time: '10:00',
  issues: [
    ['2026-02-13', 'February', 'This month: a workshop on keeping a term base tidy (Thursday the 26th, online), and the list of new members.'],
    ['2026-03-13', 'March', 'This month: a physiotherapist on working at a desk all day, and three members share their reference shelves.'],
    ['2026-04-10', 'April', 'This month: the spring outing to a cabane à sucre in Saint-Eustache, and a reminder that the members\' directory is open for corrections.'],
    ['2026-05-08', 'May', 'This month: an information session on the group insurance plan, and a call for volunteers for the book table.'],
    ['2026-06-12', 'June', 'This month: the annual general meeting (Thursday the 18th, at the usual room on Sherbrooke) and the report of the board.'],
    ['2026-07-10', 'July', 'This month: the members\' summer reading list, and photos from the annual general meeting.'],
    ['2026-08-14', 'August', 'This month: the mentoring program is looking for mentors for six new graduates. An hour a month.'],
    ['2026-09-11', 'September', 'This month: a webinar on cleaning up translation memories, and the fall calendar of the Cercle.'],
    ['2026-10-09', 'October', 'This month: a members\' evening at a bookshop on Saint-Denis, with readings in both languages.'],
    ['2026-11-13', 'November', 'This month: an accountant answers members\' tax questions (online), and nominations open for the board.'],
    ['2026-12-11', 'December', 'This month: the holiday party, on Thursday the 17th. Bring a book to trade.'],
    ['2027-01-08', 'January', 'This month: membership renewals for 2027, and the calendar of workshops through June.'],
  ],
};

// ---------------------------------------------------------------- Mail: bills and errands
// [date, time, thread, from, subject, body]
const HYDRO = 'factures@energie-saint-laurent.example';
const LIBRARY = 'avis@bibliotheque-plateau.example';
const GARAGE = 'rendezvous@garagebeaubien.example';
const BOOKSHOP = 'commandes@librairie-mile-end.example';
const hydro = (date, amount) => [date, '06:40', `thr-hydro-${date}`, HYDRO, 'Your electricity bill is available',
  `Hello,\n\nYour bill for the last two months is available in your online account. Amount: $${amount}. It will be paid by pre-authorized debit.\n\nÉnergie Saint-Laurent`];
const library = (date, due, titles) => [date, '08:00', `thr-library-${date}`, LIBRARY, 'Your loans: return date',
  `Hello,\n\nThese loans are to be returned on ${due}:\n${titles.map((t) => `- ${t}`).join('\n')}\n\nYou can renew them online.\n\nBibliothèque du Plateau`];
const ERRANDS = [
  hydro('2026-02-25', '214.36'),
  library('2026-03-30', 'Thursday, April 2', ['Is That a Fish in Your Ear?', 'Le Petit Robert des noms propres']),
  ['2026-04-20', '08:20', 'thr-garage-2026-04', GARAGE, 'Appointment confirmed: tire change',
    'Hello Mr. Pelletier,\n\nYour appointment for the tire change is confirmed for Thursday, April 23 at 8:00 a.m. Allow 45 minutes.\n\nGarage Beaubien'],
  hydro('2026-04-29', '168.02'),
  ['2026-05-04', '16:55', 'thr-bike-2026-05', 'atelier@cycles-saint-viateur.example', 'Your bike is ready',
    'Hello Graham,\n\nYour bike is ready: brakes and gears adjusted, new rear tire. We are open until 6 p.m.\n\nCycles Saint-Viateur'],
  hydro('2026-06-30', '121.47'),
  library('2026-07-06', 'Thursday, July 9', ['The Emigrants', 'Guide des oiseaux du Québec']),
  ['2026-07-20', '11:30', 'thr-pharmacy-2026-07', 'ordonnances@pharmacielaurier.example', 'Your prescription is ready',
    'Hello,\n\nYour renewal is ready for pickup at the counter. We keep it for 10 days.\n\nPharmacie Laurier'],
  ['2026-08-24', '10:45', 'thr-bookshop-2026-08', BOOKSHOP, 'Your order has arrived',
    'Hello Graham,\n\nThe book you ordered has arrived: Dictionnaire historique de la langue française (two volumes). It is at the counter under your name.\n\nLibrairie du Mile End'],
  hydro('2026-09-01', '109.85'),
  library('2026-09-14', 'Thursday, September 17', ['A History of Reading', 'Atlas des paysages du Québec']),
  ['2026-09-28', '18:10', 'thr-club-2026-09', 'info@clubmileend.example', 'Membership renewed',
    'Hello Graham,\n\nThank you. Your membership is renewed until September 30, 2027. Your Thursday court at 7 p.m. stays reserved.\n\nClub Mile End'],
  ['2026-10-20', '09:35', 'thr-cake-2026-10', 'commandes@patisserie-laurier.example', 'Order confirmed: hazelnut cake for 8',
    'Hello Mr. Pelletier,\n\nYour order is confirmed: one hazelnut cake for 8, with "Bonne fête maman" written on it. Pickup on Friday, November 20, after 2 p.m.\n\nPâtisserie Laurier'],
  ['2026-10-26', '08:40', 'thr-garage-2026-10', GARAGE, 'Appointment confirmed: winter tires',
    'Hello Mr. Pelletier,\n\nYour appointment for the winter tires is confirmed for Friday, November 6 at 7:30 a.m.\n\nGarage Beaubien'],
  hydro('2026-11-02', '152.90'),
  ['2026-11-23', '09:05', 'thr-lexibase-renewal', 'billing@lexibase.example', 'Your Lexibase licence renews on December 1',
    'Hello Graham,\n\nYour annual Lexibase licence renews on December 1, 2026. To keep it, confirm the renewal in your account before that date.\n\nLexibase billing'],
  ['2026-12-14', '13:15', 'thr-bookshop-2026-12', BOOKSHOP, 'Your order has arrived',
    'Hello Graham,\n\nYour order has arrived: a chess clock and Le Monde des échecs for young players. It is at the counter under your name, gift-wrapped as you asked.\n\nLibrairie du Mile End'],
  ['2026-12-29', '09:50', 'thr-insurance-2027', 'renouvellement@assurancesboreal.example', 'Your professional liability policy: renewal offer',
    'Hello Mr. Pelletier,\n\nYour professional liability policy ends on March 1, 2027. Your renewal offer is in your client space. The premium is unchanged.\n\nAssurances Boréal'],
  hydro('2026-12-30', '231.18'),
  ['2027-01-25', '08:30', 'thr-dentist-2027-02', 'rappel@cliniquedentairelaurier.example', 'Reminder: your appointment on Monday, February 1',
    'Hello Mr. Pelletier,\n\nThis is a reminder of your appointment on Monday, February 1 at 9:15 a.m. Please arrive ten minutes early.\n\nClinique dentaire Laurier'],
];

// ---------------------------------------------------------------- Texts with his family and with Rob
// [person, date, time, from Graham, text]
const MAUDE = 'Maude Pelletier';
const ROB = 'Rob Lindqvist';
const MAMAN = 'Francine Pelletier';
const TEXTS = [
  [ROB, '2026-02-16', '12:05', false, 'Found your racquet cover in my bag. I will bring it Thursday.'],
  [ROB, '2026-02-16', '12:20', true, 'I wondered where it went. Thanks.'],
  [MAMAN, '2026-04-03', '10:15', false, 'Joyeuses Pâques, mon grand. Come by on Sunday before you go to Maude\'s. I have chocolate for you.'],
  [MAMAN, '2026-04-03', '10:40', true, 'I will come at four. Joyeuses Pâques, maman.'],
  [MAUDE, '2026-04-06', '11:10', false, 'Léo wants a chess rematch. He has been practising all morning.'],
  [MAUDE, '2026-04-06', '11:32', true, 'Tell him I am ready. First Sunday of May.'],
  [MAMAN, '2026-05-18', '09:45', false, 'It is a holiday. Close the computer and come for tea.'],
  [MAMAN, '2026-05-18', '10:02', true, 'On my way at three.'],
  [MAMAN, '2026-07-27', '08:50', true, 'We arrived safely. The cottage looks out on the rock. Photos when I am back.'],
  [MAMAN, '2026-07-27', '09:20', false, 'Give the children a kiss from me.'],
  [ROB, '2026-07-31', '09:10', false, 'The court felt empty last night. How is the sea?'],
  [ROB, '2026-07-31', '09:48', true, 'Cold and perfect. Back on the court on the 6th.'],
  [MAUDE, '2026-08-31', '17:30', false, 'Margot starts secondary school tomorrow. She is asking for her uncle\'s old dictionary.'],
  [MAUDE, '2026-08-31', '17:52', true, 'The big Robert? It is hers. I will bring it on Sunday.'],
  [ROB, '2026-09-07', '08:35', false, 'The club is open today and there is a court free at 10. Extra game?'],
  [ROB, '2026-09-07', '08:41', true, 'Yes. See you there.'],
  [MAUDE, '2026-10-12', '10:25', false, 'Turkey at 5 today. Maman is bringing the pie.'],
  [MAUDE, '2026-10-12', '10:50', true, 'I will bring cider.'],
  [MAMAN, '2026-11-16', '14:10', false, 'Maude tells me there is a lunch on Saturday. I am not supposed to know, am I?'],
  [MAMAN, '2026-11-16', '14:25', true, 'Act surprised, maman.'],
  [MAMAN, '2026-12-25', '09:30', false, 'Joyeux Noël, mon grand. The tourtière was perfect.'],
  [MAMAN, '2026-12-25', '09:42', true, 'Joyeux Noël, maman. See you at noon.'],
  [ROB, '2026-12-28', '11:15', false, 'No court this week. Skating at Parc La Fontaine on Wednesday?'],
  [ROB, '2026-12-28', '11:40', true, 'Good idea. Six o\'clock.'],
  [MAUDE, '2027-01-01', '10:05', false, 'Bonne année! Dinner on Sunday as usual.'],
  [MAUDE, '2027-01-01', '10:30', true, 'Bonne année. I will be there.'],
  [ROB, '2027-01-18', '12:45', false, 'New grip on your racquet yet?'],
  [ROB, '2027-01-18', '13:02', true, 'Done on Saturday. Prepare yourself.'],
];

// ---------------------------------------------------------------- Chores
// [created, time, title, description, due date or null, list, completed [date, time] or null]
const CHORES = [
  ['2026-02-06', '15:10', 'Order new business cards', 'Same design as last time, 250.', '2026-02-20', 'Work', ['2026-02-18', '11:05']],
  ['2026-02-20', '16:30', 'Renew the domain name', 'pelletier-translation.example, three years.', '2026-03-06', 'Work', ['2026-02-24', '09:40']],
  ['2026-02-27', '14:45', 'Get the printer drum replaced', 'Grey streaks on the certified copies.', null, 'Work', ['2026-03-04', '13:20']],
  ['2026-03-27', '16:05', 'Book the tire change', 'Garage Beaubien, before the end of April.', '2026-04-24', 'Personal', ['2026-04-20', '08:35']],
  ['2026-04-17', '15:40', 'Send Hugo the first-quarter sales figures', 'He needs them for the sales tax return.', '2026-04-24', 'Work', ['2026-04-22', '10:15']],
  ['2026-05-01', '12:20', 'Get the bike tuned', 'Cycles Saint-Viateur. Brakes and gears.', null, 'Personal', ['2026-05-04', '17:45']],
  ['2026-05-15', '14:10', 'Update the About page of the website', 'New photo, and the list of document types.', null, 'Work', ['2026-05-29', '16:30']],
  ['2026-05-29', '16:35', 'Buy a birthday present for Margot', 'She turns twelve on June 9. See the gift ideas note.', '2026-06-08', 'Personal', ['2026-06-06', '11:50']],
  ['2026-06-19', '11:30', 'Fix the kayak rack before Gaspé', 'One strap is frayed. Hardware store on Mont-Royal.', '2026-07-17', 'Personal', ['2026-07-11', '10:25']],
  ['2026-06-26', '15:50', 'Replace the desk lamp', '', null, 'Work', ['2026-07-03', '12:10']],
  ['2026-07-17', '14:20', 'Send Hugo the second-quarter sales figures', '', '2026-07-24', 'Work', ['2026-07-21', '09:55']],
  ['2026-08-07', '10:40', 'Order a new keyboard', 'Same layout: Canadian multilingual.', null, 'Work', ['2026-08-12', '15:05']],
  ['2026-08-28', '16:15', 'Renew the library card', 'Bibliothèque du Plateau. Bring proof of address.', '2026-09-15', 'Personal', ['2026-09-02', '12:40']],
  ['2026-09-04', '15:25', 'Shred the 2019 paper files', 'Hugo says the 2019 tax papers can go.', null, 'Work', ['2026-09-19', '10:30']],
  ['2026-09-18', '13:35', 'Renew the squash club membership', 'Club Mile End, annual.', '2026-09-30', 'Personal', ['2026-09-28', '18:20']],
  ['2026-09-25', '16:40', 'Change the furnace filter', '', null, 'Personal', ['2026-09-26', '09:15']],
  ['2026-10-02', '15:15', 'Book the winter tire change', 'Garage Beaubien, early November.', '2026-10-30', 'Personal', ['2026-10-26', '08:50']],
  ['2026-10-16', '14:55', 'Send Hugo the third-quarter sales figures', '', '2026-10-23', 'Work', ['2026-10-20', '11:35']],
  ['2026-10-30', '13:10', 'Order holiday cards for clients', 'Forty cards, the print shop on Saint-Laurent.', '2026-11-13', 'Work', ['2026-11-09', '12:25']],
  ['2026-11-27', '15:30', 'Write the holiday cards', '', '2026-12-11', 'Work', ['2026-12-10', '14:00']],
  ['2027-01-22', '16:20', 'Update the rates note for 2027', '', null, 'Work', null],
];

// ---------------------------------------------------------------- Notes
// [id, created, time, title, body, tag]
const NOTES = [
  ['note-style-pivoine', '2026-02-24', '11:20', 'Style: Agence Pivoine', 'Canadian spelling. Sentence case in headings. No exclamation marks, even where the French has three. Prices as $25, not 25 $. Léa reads every headline herself.', 'work'],
  ['note-style-northlight', '2026-03-31', '14:05', 'Style: Northlight Outdoor', 'US spelling in the catalogue: they sell south of the border. Metric first, imperial in brackets. Product names stay as they are, in capitals.', 'work'],
  ['note-maman-errands', '2026-04-14', '18:30', 'Maman: errands', 'Pharmacy on Tuesdays. Her hairdresser is on Masson, cash only. Hallway bulbs: E12, warm white. She will say she needs nothing. Bring oranges anyway.', 'family'],
  ['note-glossary-bakery', '2026-04-28', '10:50', 'Glossary: bakery', 'viennoiseries: pastries (keep "viennoiseries" on the menu)\nfournée: batch\nlevain: sourdough starter\nmiche: round loaf\ncommande pour emporter: takeout order\npain de ménage: farmhouse loaf', 'work'],
  ['note-gifts', '2026-05-13', '20:40', 'Gift ideas', 'Léo: a chess clock.\nMargot: a watercolour set.\nMaude: the big cast-iron pan.\nMaman: slippers, size 7.\nRob: nothing. He wins enough.', 'family'],
  ['note-garden', '2026-05-19', '19:15', 'Garden box', 'Two tomato plants, basil, chives, nasturtiums. Water in the morning. The squirrels got the lettuce again.', 'personal'],
  ['note-style-ardoise', '2026-06-02', '09:40', 'Style: Maison Ardoise', 'Canadian spelling. "Chambre" is "room"; "suite" stays. On the dining pages the dish names stay in French and the description is in English. Inès signs off on every headline.', 'work'],
  ['note-tourtiere', '2026-06-24', '16:10', 'Tourtière (maman\'s)', 'Pork and veal, half and half. One onion, one potato grated in. Cinnamon, clove, savory. Simmer 40 minutes before it goes in the crust. She says the secret is the savory. It is the potato.', 'family'],
  ['note-gaspe-route', '2026-07-14', '21:05', 'Gaspé: the road', 'Day one: Montréal to Rimouski, lunch in Kamouraska. Day two: Rimouski to Percé along the north shore. Gas in Sainte-Anne-des-Monts. The boat to the island runs in the morning only.', 'family'],
  ['note-glossary-ceramics', '2026-08-19', '15:25', 'Glossary: ceramics', 'grès: stoneware\némail: glaze\ntournage: throwing\nbiscuit: bisque\ncuisson: firing\nengobe: slip\nfaïence: earthenware', 'work'],
  ['note-glossary-outdoor', '2026-08-25', '11:45', 'Glossary: outdoor gear', 'coupe-vent: shell\nduvet: down\nimper-respirant: waterproof-breathable\nraquettes: snowshoes\ncrampons: ice cleats (boots), crampons (climbing)\nmulticouche: layering system', 'work'],
  ['note-wine', '2026-09-09', '20:20', 'Wine for Maude\'s dinners', 'She liked the Chinon in March and the Riesling in June. Never Chardonnay. Maman drinks half a glass of anything red.', 'family'],
  ['note-supplies', '2026-10-06', '10:15', 'Office supplies', 'Toner: TN-2420.\nPaper for certified copies: 24 lb, ivory.\nStamp ink: blue, oil-based.\nEnvelopes: C4, with the stiff back.', 'work'],
  ['note-maman-75', '2026-10-21', '19:50', 'Maman\'s 75th', 'Saturday, November 21, lunch at her place at noon.\nCake: hazelnut, for 8, from the place on Laurier. Pickup Friday the 20th.\nFlowers: Maude.\nThe photo album: me. Ask Maude for the Gaspé pictures.', 'family'],
  ['note-car', '2026-11-11', '08:55', 'Car', 'Winter tires went on November 6. Oil change at 92,000 km. New wipers in October. The summer tires are in the locker, left side.', 'personal'],
  ['note-reveillon', '2026-11-25', '20:30', 'Réveillon', 'December 24 at Maude\'s, at 7.\nMe: the tourtière.\nMaman: sucre à la crème.\nMaude: everything else, and she will not hear otherwise.', 'family'],
  ['note-reading-2026', '2026-12-09', '21:40', 'Reading, 2026', 'Finished: The Emigrants (July). A History of Reading (October). The notarial history (November; dry, useful).\nGave up: the atlas. Too heavy for the métro.', 'personal'],
  ['note-perce-2027', '2027-01-27', '18:45', 'Percé, summer 2027', 'Same cottage, last week of July if it is free. Maude wants the same week. Ask whether there is room for a second kayak.', 'family'],
];

module.exports = { LETTER, BASKET, BULLETIN, ERRANDS, TEXTS, CHORES, NOTES };
