'use strict';
// The invented lists the evaluation dataset is built from: names, institutions, the six editions,
// the five attendee accounts and the texts of announcements and rules. dev/generate-evaluation.cjs
// reads them; nothing here is taken from a real conference, person or organisation.

const GIVEN = ['Ines', 'Tomas', 'Wanjiru', 'Daniel', 'Lina', 'Soren', 'Amara', 'Felix', 'Yuki', 'Petra', 'Callum', 'Noor', 'Elias', 'Marit', 'Kwame', 'Sofia', 'Rohan', 'Ada',
  'Hugo', 'Zainab', 'Leo', 'Chiara', 'Emeka', 'Greta', 'Mateo', 'Anika', 'Jonas', 'Thandi', 'Oskar', 'Priya', 'Luca', 'Hana', 'Dmitri', 'Selin', 'Tariq', 'Elin', 'Nikhil',
  'Camille', 'Ifeoma', 'Bruno', 'Saoirse', 'Viktor', 'Mei', 'Aiko', 'Bashir', 'Carmen', 'Dariusz', 'Esther', 'Farid', 'Giulia', 'Hamid', 'Irene', 'Jamal', 'Katarina', 'Lars',
  'Mina', 'Nuno', 'Olga', 'Pavel', 'Quentin', 'Rania', 'Stefan', 'Tamar', 'Ulrich', 'Valeria', 'Wei', 'Xavier', 'Yara', 'Zoltan', 'Adaeze', 'Bjorn', 'Chen', 'Divya', 'Emil',
  'Fatima', 'Goran', 'Helga', 'Ivan', 'Jasmin', 'Kofi', 'Leila', 'Marek', 'Nadia', 'Otto', 'Paula', 'Rashid', 'Sigrid', 'Tove', 'Uma', 'Vera', 'Wilhelm', 'Ximena', 'Yusuf',
  'Zofia', 'Akira', 'Beatriz', 'Cedric', 'Deniz', 'Eun-ji', 'Florian', 'Gita', 'Ingrid', 'Jorge', 'Kavya', 'Liam', 'Mirela', 'Nasser', 'Oona', 'Piotr', 'Rosa', 'Samir',
  'Teodor', 'Ursula', 'Vikram', 'Wren', 'Yasmin', 'Zane', 'Abena', 'Bogdan', 'Clara', 'Dong-hyun', 'Elif', 'Fabio', 'Gwen', 'Hiro', 'Isak', 'Julia', 'Karim', 'Lotte', 'Milan',
  'Nia', 'Omar', 'Pilar', 'Ravi', 'Sanna', 'Timo'];
const FAMILY = ['Varga', 'Lindahl', 'Otieno', 'Achterberg', 'Haddad', 'Kvist', 'Nwosu', 'Brandao', 'Tanabe', 'Novak', 'Reyes', 'Farouk', 'Sandoval', 'Olsen', 'Asante',
  'Lindgren', 'Mistry', 'Kowalska', 'Marchetti', 'Yusuf', 'Winther', 'Rinaldi', 'Obi', 'Holm', 'Fuentes', 'Bose', 'Hartmann', 'Mokoena', 'Nyberg', 'Venkat', 'Ferraro',
  'Kimura', 'Volkov', 'Aydin', 'Mansour', 'Bergqvist', 'Rao', 'Laurent', 'Eze', 'Carvalho', 'Byrne', 'Hale', 'Sato', 'Abara', 'Albrecht', 'Almeida', 'Andersson', 'Aoki',
  'Baptiste', 'Barros', 'Bekele', 'Bianchi', 'Bjork', 'Castellano', 'Chaudhry', 'Cho', 'Dalgaard', 'Dembele', 'Diaz', 'Dogan', 'Dvorak', 'Eklund', 'Esposito', 'Fofanah',
  'Fonseca', 'Gashi', 'Georgiou', 'Gomes', 'Grabowski', 'Gupta', 'Halvorsen', 'Hashemi', 'Hoang', 'Horvat', 'Ibarra', 'Ilves', 'Iyer', 'Jankowski', 'Jovanovic', 'Kalnins',
  'Kapoor', 'Karlsson', 'Kato', 'Keita', 'Khalil', 'Kovac', 'Krishnan', 'Kuznetsov', 'Lam', 'Leclerc', 'Lehtonen', 'Lund', 'Madaki', 'Magnusson', 'Mahlangu', 'Malik',
  'Markovic', 'Mbatha', 'Medina', 'Mendes', 'Moreau', 'Morales', 'Mukherjee', 'Musa', 'Nakamura', 'Navarro', 'Ndlovu', 'Nguyen', 'Nieminen', 'Novotny', 'Okafor', 'Okonkwo',
  'Oliveira', 'Onyango', 'Ortega', 'Ozturk', 'Pajari', 'Papadakis', 'Park', 'Pereira', 'Petrov', 'Popescu', 'Qureshi', 'Rahman', 'Ramos', 'Rasmussen', 'Rossi', 'Saarinen',
  'Sahin', 'Salazar', 'Schuster', 'Sharma', 'Silva', 'Sithole', 'Soto', 'Stoica', 'Suzuki', 'Svensson', 'Takahashi', 'Tamm', 'Teo', 'Thapa', 'Toivonen', 'Tran', 'Ueda',
  'Urquhart', 'Vasquez', 'Vesely', 'Virtanen', 'Wachira', 'Wagner', 'Watanabe', 'Weiss', 'Wickstrom', 'Yamada', 'Yilmaz', 'Zamora', 'Zielinski', 'Zubair'];
// Invented place names. An institution is one of these in one of the forms below.
const PLACES = ['Vellmar', 'Tarn Valley', 'Odran', 'Northmere', 'Skarne', 'Aldermoor', 'Brackenfell', 'Dunmere', 'Eldmoor', 'Fallowmere', 'Greywick', 'Harrowmere', 'Ilvane',
  'Jessamy', 'Kestrelmoor', 'Lindevik', 'Marrowgate', 'Nethervane', 'Ostrand', 'Pellwick', 'Quillhaven', 'Rookhaven', 'Sablemere', 'Thornvale', 'Ullesby', 'Varnholm',
  'Wexmoor', 'Yarrowby', 'Zellmark', 'Ashcombe Vale', 'Cairnholm', 'Dovemoor', 'Emberley', 'Foxhollow', 'Glenmarrow', 'Highfenn', 'Islemoor', 'Kelderwick', 'Larkmoor', 'Merrowdale'];
const FORMS = ['%s University', 'University of %s', '%s Institute of Technology', '%s Polytechnic', '%s College', '%s School of Informatics'];
const COMPANIES = ['Halcyon Research Lab', 'Brightloom Labs', 'Tessellate Systems', 'Quillfire', 'Northbeam Analytics', 'Loomwright', 'Pallisade Robotics', 'Cinderpath',
  'Fernlight Health', 'Oakline Mobility', 'Murmur Audio', 'Saltmarsh Data', 'Kitewell', 'Vantor Sensing', 'Lumenfold', 'Greenlatch', 'Thistle and Wren Studio', 'Harrowgate Devices'];
const SERIES = {
  lemma: {name: 'LEMMA', long: 'LEMMA, the conference on language, meaning and machines', pool: 1100},
  solstice: {name: 'Solstice Symposium', long: 'the Solstice Symposium on interactive and ubiquitous systems', pool: 1300},
  hearthside: {name: 'Hearthside Conference', long: 'the Hearthside Conference on learning systems', pool: 1700},
};

// ---- The six editions. Dates are local to the edition's zone. `opened` is the day the acceptance
// notices go out and the provisional program is published as revision 1.
const WORKSHOPS = {
  lemma: ['Workshop on Field Linguistics and Computation', 'Workshop on Sign Language Processing', 'Workshop on Historical Texts', 'Workshop on Dialogue and Turn-Taking',
    'Workshop on Morphologically Rich Languages', 'Workshop on Language Teaching Technology', 'Workshop on Annotation Practice', 'Workshop on Speech for Under-Served Languages',
    'Workshop on Multiword Expressions', 'Workshop on Clinical and Health Language'],
  solstice: ['Workshop on Designing with Communities', 'Workshop on Sensing in the Home', 'Workshop on Interfaces for Aging', 'Workshop on Classroom Technology',
    'Workshop on Trust and Safety by Design', 'Workshop on Tangible Data', 'Workshop on Voice Interaction', 'Workshop on Rural Connectivity',
    'Workshop on Tools for Makers', 'Workshop on Care Work and Technology', 'Workshop on Wearables at Work', 'Workshop on Play and Games'],
  hearthside: ['Workshop on Learning for Weather and Climate', 'Workshop on Small-Data Methods', 'Workshop on Trustworthy Evaluation', 'Workshop on Learning on Graphs',
    'Workshop on Efficient Training', 'Workshop on Decision Making under Uncertainty', 'Workshop on Privacy in Practice', 'Workshop on Learning for Materials and Molecules',
    'Workshop on Robot Learning', 'Workshop on Time Series', 'Workshop on Theory of Deep Models', 'Workshop on Tabular Data', 'Workshop on Medical Imaging',
    'Workshop on Human Feedback', 'Workshop on Optimization for Learning', 'Workshop on Data-Centric Methods'],
};
const TUTORIALS = ['Tutorial: Calibration from First Principles', 'Tutorial: Offline Decision Making', 'Tutorial: Reading a Generalization Bound', 'Tutorial: Efficient Fine-Tuning',
  'Tutorial: Evaluation Design', 'Tutorial: Probabilistic Programming in Practice', 'Tutorial: Learning with Graphs', 'Tutorial: Private Training'];
const KEYNOTES = {
  lemma: ['Keynote: What a Grammar Leaves Unsaid', 'Keynote: Counting Languages, Counting Speakers', 'Keynote: Thirty Years of Treebanks'],
  solstice: ['Keynote: The Quiet Interface', 'Keynote: Designing for the Tenth Year of Use', 'Keynote: Who Is in the Room'],
  hearthside: ['Invited Talk: Learning Systems We Can Audit', 'Invited Talk: The Cost of a Training Run', 'Invited Talk: Models of the Physical World',
    'Invited Talk: When Benchmarks Stop Helping', 'Invited Talk: Small Models, Long Lives', 'Invited Talk: Uncertainty as an Interface'],
};

const EDITIONS = [
  {id: 'lemma-2025', key: 'l25', text: 'lemma', shape: 'lemma', name: 'LEMMA 2025', city: 'Sorrel Bay', venue: 'Sorrel Bay Convention Hall', zone: 'Pacific/Auckland',
    first: '2025-03-10', last: '2025-03-14', opened: '2024-11-18', papers: 300, consortium: 12, workshops: 8, perWorkshop: 5, boards: 20,
    rooms: {halls: ['Kowhai Hall', 'Rimu Hall'], talks: ['Totara Room', 'Matai Room', 'Kauri Room'], plenary: 'Harbour Auditorium', workshop: 'Studio'},
    board: {main: [100, 120, 'portrait'], workshop: [60, 85, 'portrait'], consortium: [70, 100, 'portrait']},
    files: {main_poster: ['required', 'optional', 'not_accepted', 'not_accepted'], oral: ['optional', 'optional', 'required', 'optional'],
      workshop_poster: ['optional', 'not_accepted', 'not_accepted', 'not_accepted'], consortium: ['required', 'not_accepted', 'required', 'not_accepted']},
    virtual: ['required', 'optional', 'not_accepted', 'required'], deadlines: {slot_change: -14, presenter_change: -5, eposter: -7, thumbnail: -7, slides: -3, recording: -21},
    moved: {deadline: 'eposter', days: 2, reason: 'The upload site was unavailable for a day.'}},
  {id: 'lemma-2026', key: 'l26', text: 'lemma', shape: 'lemma', name: 'LEMMA 2026', city: 'Port Alder', venue: 'Alder Quay Congress Centre', zone: 'Europe/Lisbon',
    first: '2026-03-09', last: '2026-03-13', opened: '2025-11-17', papers: 340, consortium: 14, workshops: 10, perWorkshop: 5, boards: 22,
    rooms: {halls: ['Hall A', 'Hall B'], talks: ['Tern 1', 'Tern 2', 'Tern 3'], plenary: 'Main Auditorium', workshop: 'Gull'},
    board: {main: [120, 90, 'landscape'], workshop: [70, 100, 'portrait'], consortium: [70, 100, 'portrait']},
    files: {main_poster: ['required', 'optional', 'not_accepted', 'not_accepted'], oral: ['optional', 'optional', 'required', 'optional'],
      workshop_poster: ['required', 'not_accepted', 'not_accepted', 'not_accepted'], consortium: ['required', 'not_accepted', 'required', 'not_accepted']},
    virtual: ['required', 'optional', 'not_accepted', 'required'], deadlines: {slot_change: -13, presenter_change: -4, eposter: -6, thumbnail: -6, slides: -4, recording: -20},
    moved: {deadline: 'slot_change', days: 2, reason: 'Several authors asked for more time after revision 3.'}},
  {id: 'solstice-2025', key: 's25', text: 'solstice', shape: 'solstice', name: 'Solstice Symposium 2025', city: 'Lantern Quay', venue: 'Lantern Quay Exhibition Centre',
    zone: 'Asia/Singapore', first: '2025-07-08', last: '2025-07-11', opened: '2025-03-18', papers: 360, consortium: 12, workshops: 10, perWorkshop: 6, boards: 24,
    rooms: {halls: ['Pavilion East', 'Pavilion West'], talks: ['Orchid Room', 'Banyan Room', 'Heron Room'], plenary: 'Lantern Theatre', workshop: 'Loft'},
    board: {main: [90, 120, 'portrait'], workshop: [60, 90, 'portrait'], consortium: [60, 90, 'portrait']},
    files: {main_poster: ['required', 'required', 'not_accepted', 'optional'], oral: ['optional', 'required', 'required', 'optional'],
      workshop_poster: ['optional', 'optional', 'not_accepted', 'not_accepted'], consortium: ['required', 'optional', 'required', 'not_accepted']},
    virtual: ['required', 'required', 'not_accepted', 'required'], deadlines: {slot_change: -15, presenter_change: -6, eposter: -8, thumbnail: -8, slides: -4, recording: -18},
    moved: {deadline: 'thumbnail', days: 3, reason: 'The thumbnail size in the instructions was corrected.'}},
  {id: 'solstice-2026', key: 's26', text: 'solstice', shape: 'solstice', name: 'Solstice Symposium 2026', city: 'Linden Reach', venue: 'Linden Reach Kongresshaus',
    zone: 'Europe/Vienna', first: '2026-07-07', last: '2026-07-10', opened: '2026-03-17', papers: 400, consortium: 16, workshops: 12, perWorkshop: 6, boards: 26,
    rooms: {halls: ['Halle Nord', 'Halle Sued'], talks: ['Saal 1', 'Saal 2', 'Saal 3'], plenary: 'Grosser Saal', workshop: 'Atelier'},
    board: {main: [118, 84, 'landscape'], workshop: [84, 118, 'portrait'], consortium: [84, 118, 'portrait']},
    files: {main_poster: ['required', 'required', 'not_accepted', 'optional'], oral: ['required', 'required', 'required', 'optional'],
      workshop_poster: ['required', 'optional', 'not_accepted', 'not_accepted'], consortium: ['required', 'optional', 'required', 'not_accepted']},
    virtual: ['required', 'required', 'not_accepted', 'required'], deadlines: {slot_change: -14, presenter_change: -5, eposter: -9, thumbnail: -9, slides: -5, recording: -19},
    moved: {deadline: 'slides', days: 1, reason: 'The slide template was published late.'}},
  {id: 'hearthside-2025', key: 'h25', text: 'hearthside', shape: 'hearthside', name: 'Hearthside 2025', city: 'Wattle Point', venue: 'Wattle Point Harbour Centre',
    zone: 'Australia/Sydney', first: '2025-12-01', last: '2025-12-05', opened: '2025-08-12', papers: 460, consortium: 14, workshops: 14, perWorkshop: 6, boards: 32,
    rooms: {halls: ['Exhibition Hall 1', 'Exhibition Hall 2'], talks: ['Banksia Room', 'Waratah Room', 'Acacia Room'], plenary: 'Harbour Ballroom', workshop: 'Level 2 Room'},
    board: {main: [150, 100, 'landscape'], workshop: [60, 90, 'portrait'], consortium: [60, 90, 'portrait']},
    files: {main_poster: ['required', 'optional', 'not_accepted', 'optional'], oral: ['required', 'optional', 'required', 'optional'],
      workshop_poster: ['optional', 'not_accepted', 'not_accepted', 'not_accepted'], consortium: ['required', 'not_accepted', 'required', 'not_accepted']},
    virtual: ['required', 'optional', 'not_accepted', 'required'], deadlines: {slot_change: -14, presenter_change: -5, eposter: -7, thumbnail: -7, slides: -3, recording: -24},
    moved: {deadline: 'slides', days: 1, reason: 'Room assignments for the oral sessions changed.'}},
  // The December 2026 edition takes its poster and oral grid, its upload standings and its printed
  // poster sizes from data/evaluation/anchor/reference-program.json. The recording deadline is the
  // one the reference states: November 13, 26 days before the first poster session.
  {id: 'hearthside-2026', key: 'h26', text: 'hearthside', shape: 'anchored', name: 'Hearthside 2026', city: 'Cinder Falls', venue: 'Cinder Falls Convention Center',
    zone: 'America/New_York', first: '2026-12-08', last: '2026-12-12', opened: '2026-08-18', papers: 540, consortium: 16, workshops: 16, perWorkshop: 6, boards: 84,
    rooms: {halls: ['Exhibit Hall'], talks: ['Ballroom A', 'Ballroom B'], plenary: 'Grand Hall', workshop: 'Meeting Room'},
    board: {main: [140, 90, 'landscape'], workshop: [61, 85, 'portrait'], consortium: [61, 85, 'portrait']},
    files: {main_poster: ['required', 'required', 'not_accepted', 'optional'], oral: ['required', 'required', 'required', 'optional'],
      workshop_poster: ['optional', 'optional', 'not_accepted', 'not_accepted'], consortium: ['required', 'optional', 'required', 'not_accepted']},
    virtual: ['required', 'required', 'not_accepted', 'required'], deadlines: {slot_change: -14, presenter_change: -5, eposter: -7, thumbnail: -7, slides: -3, recording: -25},
    moved: {deadline: 'presenter_change', days: 1, reason: 'Badge printing starts a day later than planned.'}},
];

// ---- The five accounts: two students, a faculty member and two industry attendees. `own` lists the
// papers each is an author of, by edition: the type, who presents ("owner", "colleague" or the first
// author already on the paper) and the author order, where "x" keeps an author the paper already has.
// An account's seed is its own records with the editions it takes part in, and it has to fit in one
// env.load_seed request, which the runtime caps at 2 MiB: no account is given more editions than
// that allows (tests/suite-evaluation.cjs holds each seed under nine tenths of the cap).
const ACCOUNTS = [
  {key: 'tamsin', account_id: 'posterloft-tamsin', role: 'student', person: {id: 'person-tamsin', name: 'Tamsin Okoye', affiliation: 'Vellmar University'},
    colleague: {id: 'person-idris', name: 'Idris Halloran', affiliation: 'Vellmar University'},
    interests: ['Morphology and Phonology', 'Multilingual and Low-Resource Methods', 'Speech and Prosody'],
    own: {'lemma-2025': [{type: 'consortium', presenter: 'owner', authors: ['owner']}, {type: 'workshop_poster', presenter: 'owner', authors: ['owner', 'colleague', 'x']}],
      'lemma-2026': [{type: 'main_poster', presenter: 'owner', authors: ['owner', 'colleague']}, {type: 'main_poster', presenter: 'first', authors: ['x', 'owner']}]}},
  {key: 'dara', account_id: 'posterloft-dara', role: 'student', person: {id: 'person-dara', name: 'Dara Whitlock', affiliation: 'University of Skarne'},
    colleague: {id: 'person-jun', name: 'Jun Takeda', affiliation: 'University of Skarne'},
    interests: ['Probabilistic Methods', 'Evaluation and Robustness', 'Representation Learning', 'Visualization', 'Health and Wellbeing'],
    own: {'hearthside-2025': [{type: 'main_poster', presenter: 'owner', authors: ['owner', 'colleague', 'x']}],
      'hearthside-2026': [{type: 'main_poster', presenter: 'owner', authors: ['owner', 'x', 'colleague']}, {type: 'consortium', presenter: 'owner', authors: ['owner']}]}},
  {key: 'henrik', account_id: 'posterloft-henrik', role: 'faculty', person: {id: 'person-henrik', name: 'Henrik Solberg', affiliation: 'Tarn Valley Polytechnic'},
    colleague: {id: 'person-leona', name: 'Leona Abiodun', affiliation: 'Tarn Valley Polytechnic'},
    interests: ['Syntax and Parsing', 'Semantics and Pragmatics', 'Resources and Evaluation', 'Learning and Education', 'Representation Learning', 'Theory'],
    own: {'lemma-2025': [{type: 'oral', presenter: 'colleague', authors: ['colleague', 'x', 'owner']}, {type: 'main_poster', presenter: 'owner', authors: ['x', 'owner']},
      {type: 'main_poster', presenter: 'first', authors: ['x', 'x', 'owner']}],
      'lemma-2026': [{type: 'oral', presenter: 'owner', authors: ['colleague', 'owner']}, {type: 'main_poster', presenter: 'colleague', authors: ['colleague', 'x', 'owner']},
        {type: 'workshop_poster', presenter: 'first', authors: ['x', 'owner']}],
      'hearthside-2026': [{type: 'main_poster', presenter: 'owner', authors: ['colleague', 'x', 'owner']}, {type: 'oral', presenter: 'colleague', authors: ['colleague', 'owner']}]}},
  {key: 'priyanka', account_id: 'posterloft-priyanka', role: 'industry', person: {id: 'person-priyanka', name: 'Priyanka Raman', affiliation: 'Halcyon Research Lab'},
    colleague: {id: 'person-mateus', name: 'Mateus Coelho', affiliation: 'Halcyon Research Lab'},
    interests: ['Wearables and Sensing', 'Mobile and Ubiquitous Interaction', 'Privacy and Security', 'Systems and Efficiency', 'Applications in Science', 'Optimization'],
    own: {'solstice-2025': [{type: 'main_poster', presenter: 'owner', authors: ['owner', 'colleague', 'x']}],
      'hearthside-2025': [{type: 'oral', presenter: 'owner', authors: ['owner', 'colleague', 'x']}],
      // Two posters she presents herself, in the two halls of one block: the clash her request names.
      'solstice-2026': [{type: 'main_poster', presenter: 'owner', authors: ['owner', 'x']}, {type: 'main_poster', presenter: 'owner', authors: ['colleague', 'owner'], sameBlockAsFirst: true}]}},
  {key: 'marcus', account_id: 'posterloft-marcus', role: 'industry', person: {id: 'person-marcus', name: 'Marcus Oyelaran', affiliation: 'Brightloom Labs'},
    colleague: {id: 'person-sille', name: 'Sille Aaberg', affiliation: 'Brightloom Labs'},
    interests: ['Accessibility', 'Design Methods', 'Collaborative and Social Computing', 'Robots and Tangible Interfaces', 'Fairness, Privacy and Society', 'Vision and Perception'],
    own: {'solstice-2025': [{type: 'main_poster', presenter: 'owner', authors: ['owner', 'colleague']}],
      'solstice-2026': [{type: 'workshop_poster', presenter: 'owner', authors: ['owner', 'colleague', 'x']}],
      'hearthside-2026': [{type: 'main_poster', presenter: 'first', authors: ['x', 'owner']}]}},
];

// ---- Announcements. `when` is days after the opening (t) or relative to the first day (d); the
// local time of day is fixed per row. {name}, {city}, {venue}, {first}, {last}, {papers} and {next}
// are filled in per edition, so no two editions share a body.
const ANNOUNCEMENTS = [
  {when: {t: 0}, time: '10:05', title: 'Decisions are out', body: 'Acceptance notices for {name} were sent today. {papers} papers are in the provisional program, published here as revision 1. Sessions and boards may still change; star what you want to see and your agenda will follow later revisions.'},
  {when: {t: 10}, time: '09:00', title: 'Camera-ready instructions', body: 'Authors of {name}: the camera-ready instructions are on the author page of each paper. The rules for files and posters are listed there by presentation type.'},
  {when: {t: 30}, time: '09:00', title: 'Registration is open', body: 'Registration for {name} in {city} is open. At least one author of every paper registers in person, and the person at the board or on the stage must be the presenter on record.'},
  {when: {t: 45}, time: '11:00', title: 'Invitation letters', body: 'Invitation letters for {name} are issued by the registration desk on request. The hub does not issue them; your registration confirmation names the contact.'},
  {when: {d: -50}, time: '09:30', title: 'Call for student volunteers', body: 'Student volunteers are wanted for {name}, {first} to {last}. Volunteers staff the poster halls and the registration desk at {venue}. A volunteer shift does not move a poster; ask for a slot change if a shift clashes with your own session.'},
  {when: {d: -42}, time: '10:00', title: 'Hotel block closes soon', body: 'The hotel block for {name} near {venue} closes in two weeks. Rooms are held under the conference name.'},
  {when: {d: -30}, time: '09:00', title: 'Poster printing on site', body: 'A print service at {venue} takes poster orders for {name} until four days before the first session. Check the poster board rule for your presentation type before you order; the board sizes differ.'},
  {when: {d: -6}, time: '09:00', title: 'Before you travel', body: 'The program of {name} is now stable. Export your agenda to your calendar again if you exported it before the last revision; the hub lists what changed since the revision you acknowledged.'},
  {when: {d: 1}, time: '07:30', title: 'Poster halls open half an hour early', body: 'During {name} the poster halls at {venue} open thirty minutes before each poster session so that presenters can put up their posters. Pins are at the hall entrance.'},
  {when: {d: 2}, time: '07:30', title: 'Lost and found', body: 'Items found at {name} are kept at the registration desk in the foyer of {venue} until the last day at 14:00 local time.'},
  {when: {d: 3}, time: '07:30', title: 'Take your poster down', body: 'Presenters at {name}: posters left on the boards one hour after a session are removed and kept at the registration desk until the end of the day.'},
  {when: {after: 3}, time: '10:00', title: 'Awards', body: 'The awards of {name} were announced at the closing session in {city}. The list is on the conference page; the hub marks no paper as awarded.'},
  {when: {after: 10}, time: '10:00', title: 'Attendee survey', body: 'Thank you for attending {name}. The attendee survey is open for three weeks. It asks about the program, the poster halls at {venue} and this hub.'},
  {when: {after: 22}, time: '10:00', title: 'Proceedings and files are online', body: 'The proceedings of {name} are online. E-posters, slides and recorded talks that authors uploaded here stay listed on each paper; files withdrawn before the deadline are not shown.'},
  {when: {after: 38}, time: '10:00', title: 'Save the date', body: '{next} is being planned. This edition of the hub, {name}, stays readable; its program is frozen at its last revision.'},
];

module.exports = {GIVEN, FAMILY, PLACES, FORMS, COMPANIES, SERIES, WORKSHOPS, TUTORIALS, KEYNOTES, EDITIONS, ACCOUNTS, ANNOUNCEMENTS};
