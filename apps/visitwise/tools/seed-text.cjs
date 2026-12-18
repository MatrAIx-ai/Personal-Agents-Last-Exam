'use strict';
// Hand-authored text bank for tools/generate-seeds.cjs (build time only).
//
// Everything a seed says in words comes from here: practice names, invented streets, provider bios, other patients'
// reviews, intake questions and the wording of notices. All of it was written for Visitwise; none of it is taken
// from the reference product or from any real listing or review. `{a|b|c}` picks one alternative (expanded by the
// generator with its seeded random stream) and `${...}` style placeholders are filled from the record, e.g. {name}.
// The generator scans every finished string against the local CMS identifiers and re-draws on any hit, so a phrase
// here can never assemble into a real clinician's name or a real street address.

// ---- neighborhoods (hand-authored, labeled `filled` in labels.json) ---------------------------------------------
// Census has no names for neighborhoods inside the City of Los Angeles; these are the names people commonly use for
// each slice ZIP. null where the city name is what people say (Beverly Hills, Culver City).
const NEIGHBORHOODS = {
  '90008': 'Baldwin Hills', '90016': 'West Adams', '90019': 'Mid-City', '90024': 'Westwood', '90025': 'Sawtelle',
  '90034': 'Palms', '90035': 'Beverlywood', '90036': 'Miracle Mile', '90048': 'Beverly Grove', '90056': null,
  '90064': 'Rancho Park', '90066': 'Mar Vista', '90067': 'Century City', '90073': 'West Los Angeles', '90094': 'Playa Vista',
  '90095': 'Westwood', '90210': 'Beverly Crest', '90211': null, '90212': null, '90230': null, '90232': null,
  '90291': 'Venice', '90292': 'Marina del Rey', '90401': 'Downtown Santa Monica', '90402': 'North of Montana',
  '90403': 'Wilshire Montana', '90404': 'Pico', '90405': 'Ocean Park'
};

// Mailing-city spellings in the CMS file that need tidying (typos, abbreviations, a suite in the city column).
const CITY_FIXES = {'marina dl rey': 'Marina del Rey', 'marina del ray': 'Marina del Rey', 'santa moncia': 'Santa Monica',
  'w hollywood': 'West Hollywood'};

// ---- invented streets ---------------------------------------------------------------------------------------------
// Street names that do not exist on the Westside, with the street types of commercial frontage (no Court, Lane or
// Place); combined with a house number and a suite, in the real ZIP. The UCLA campus ZIP has no ordinary streets, so
// a location there takes one of the campus's own street names with an invented building number. The generator
// rejects any result that is, after normalizing abbreviations, a CMS address.
const STREET_NAMES = ['Alderbrook', 'Amberline', 'Ashgrove', 'Baywood', 'Birchmont', 'Briarvale', 'Brookhollow', 'Calloway',
  'Carrowmore', 'Clearbrook', 'Coralwood', 'Corliss', 'Cotterell', 'Delmore', 'Driftstone', 'Elmhaven', 'Emberly', 'Fairhaven',
  'Fallowfield', 'Fernleigh', 'Foxmoor', 'Galewood', 'Glenmarra', 'Hartwell', 'Hazelmere', 'Hollins', 'Ivybridge', 'Kestrel',
  'Lakemont', 'Larchview', 'Linnet', 'Maplecrest', 'Marlowe', 'Merrivale', 'Mistral', 'Northcliff', 'Oakhurst', 'Pennwood',
  'Quailbrook', 'Redfern', 'Saddlebrook', 'Silverleaf', 'Starling', 'Stonecrest', 'Sunderland', 'Tamsin', 'Westholme',
  'Whitlow', 'Willowmere', 'Wrenfield', 'Yarrow', 'Ashcombe', 'Bellmore', 'Danford', 'Halstead', 'Kingsley', 'Lyndale', 'Prescott'];
const STREET_TYPES = [['Avenue', 40], ['Boulevard', 22], ['Street', 26], ['Drive', 12]];
const SUITE_FORMS = [['Suite {n}', 64], ['Suite {n}{l}', 10], ['Floor {f}', 6], [null, 20]];
// [street, lowest number, highest number] by ZIP, for the campus ZIP.
const CAMPUS_STREETS = {'90095': [['Westwood Plaza', 100, 999], ['Medical Plaza', 100, 999], ['Le Conte Avenue', 10800, 10999]]};

// ---- practice names -----------------------------------------------------------------------------------------------
// A practice name names a place only where its locations are: the neighborhood or city they share, or "Westside"
// (the generator draws {p} from those). PLACE_WORDS lists the place names the generator's check looks for in a name,
// to catch a practice named after somewhere else. Brand words are invented and name no place.
const PLACE_WORDS = ['Westside', 'Palms', 'Mar Vista', 'Rancho Park', 'Overland', 'Ocean Park', 'Sawtelle', 'Beverlywood',
  'Ballona', 'Venice', 'Marina', 'Playa', 'Pico', 'Westwood', 'Century', 'Cheviot', 'Crescent', 'Bundy', 'Coastal',
  'Bayside', 'Wilshire', 'Brentwood', 'Culver', 'Mid-City', 'Fairfax', 'Robertson', 'Barrington', 'Sepulveda', 'Ocean View',
  'Silver Lake', 'Silverlake', 'Echo Park', 'Los Feliz', 'Hollywood', 'Koreatown', 'Downtown', 'Pasadena', 'Burbank', 'Glendale',
  'Santa Monica', 'Beverly Hills', 'Beverly Grove', 'Beverly Crest', 'Culver City', 'Miracle Mile', 'Baldwin Hills', 'West Adams',
  'Century City', 'Playa Vista', 'Marina del Rey', 'Montana', 'Inglewood', 'Torrance', 'Morningside', 'Hillcrest', 'Ojai', 'Pacifica'];
const BRAND_WORDS = ['Bayberry', 'Sycamore', 'Bluebird', 'Seabright', 'Lantern', 'Driftwood', 'Amberleaf',
  'Willowmere', 'Saltgrass', 'Tidepool', 'Sandpiper', 'Magnolia', 'Fernway', 'Brightline', 'Northstar', 'Meridian',
  'Wavecrest', 'Sunbeam', 'Greenleaf', 'Arbor', 'Cypress', 'Quailbrush', 'Evergreen', 'Lighthouse',
  'Compass', 'Clearview', 'Cornerstone', 'Halcyon', 'Alder', 'Wren', 'Heron', 'Starling', 'Firefly', 'Linden', 'Larkin',
  'Sage', 'Terrace', 'Cobblestone', 'Riverstone', 'Bramble', 'Kestrel', 'Lumen', 'Tamarind', 'Thistle', 'Larchwood'];
// Nouns by specialty, for one-specialty practices. {p} is a place word, {b} a brand word, {s} a provider's surname.
const PRACTICE_FORMS = {
  'family-medicine': ['{p} Family Medicine', '{b} Family Practice', '{p} Primary Care', '{b} Family Health', '{s} Family Medicine', '{p} Family Doctors'],
  'internal-medicine': ['{p} Internal Medicine', '{b} Internists', '{b} Primary Care', '{s} Internal Medicine', '{p} Adult Medicine', '{b} Medical Associates'],
  pediatrics: ['{p} Pediatrics', '{b} Pediatric Group', '{b} Children\'s Clinic', '{s} Pediatrics', '{p} Kids Care', '{b} Pediatric Partners'],
  obgyn: ['{p} OB-GYN', '{b} Women\'s Health', '{p} Women\'s Care', '{s} Obstetrics & Gynecology', '{b} Women\'s Medical Group'],
  dermatology: ['{p} Dermatology', '{b} Skin Clinic', '{s} Dermatology', '{b} Dermatology Associates', '{p} Skin & Laser'],
  dentistry: ['{p} Dental', '{b} Family Dentistry', '{s} Dental Care', '{b} Dental Studio', '{p} Smile Studio'],
  psychiatry: ['{b} Psychiatry', '{p} Psychiatric Associates', '{s} Psychiatry', '{b} Mind & Mood Clinic'],
  psychology: ['{b} Psychological Services', '{p} Psychology Group', '{s} Psychology', '{b} Counseling & Assessment'],
  'therapy-counseling': ['{b} Counseling', '{p} Therapy Collective', '{b} Family Therapy', '{s} Counseling', '{b} Wellness Therapy'],
  ophthalmology: ['{p} Eye Physicians', '{b} Eye Associates', '{s} Eye Care', '{p} Ophthalmology'],
  optometry: ['{p} Optometry', '{b} Eye Care', '{s} Optometry', '{b} Vision Center', '{p} Family Eye Care'],
  cardiology: ['{p} Cardiology', '{b} Heart Center', '{s} Cardiology', '{b} Cardiovascular Associates'],
  orthopedics: ['{p} Orthopedics', '{b} Bone & Joint', '{s} Orthopaedic Surgery', '{b} Sports & Spine Orthopedics'],
  ent: ['{p} ENT', '{b} Ear & Sinus Care', '{s} Otolaryngology', '{b} Sinus & Hearing Center'],
  gastroenterology: ['{p} Gastroenterology', '{b} Digestive Health', '{s} GI Associates', '{b} Digestive Care'],
  podiatry: ['{p} Foot & Ankle', '{b} Podiatry', '{s} Foot Care', '{b} Foot & Ankle Center'],
  urology: ['{p} Urology', '{b} Urology Associates', '{s} Urology', '{b} Men\'s & Women\'s Urology'],
  neurology: ['{p} Neurology', '{b} Neurology Associates', '{s} Neurology', '{b} Brain & Nerve Clinic'],
  'allergy-immunology': ['{p} Allergy & Asthma', '{b} Allergy Clinic', '{s} Allergy & Immunology', '{b} Allergy Associates'],
  endocrinology: ['{p} Endocrinology', '{b} Diabetes & Thyroid Center', '{s} Endocrinology', '{b} Hormone Health'],
  rheumatology: ['{p} Rheumatology', '{b} Arthritis & Rheumatology', '{s} Rheumatology', '{b} Joint Health'],
  pulmonology: ['{p} Pulmonary', '{b} Lung & Sleep', '{s} Pulmonary Medicine', '{b} Breathing Center'],
  'physical-therapy': ['{p} Physical Therapy', '{b} PT & Performance', '{s} Physical Therapy', '{b} Movement Clinic', '{p} Rehab & Sports PT'],
  chiropractic: ['{p} Chiropractic', '{b} Spine & Wellness', '{s} Chiropractic', '{b} Chiropractic Studio'],
  'nurse-practitioner': ['{b} Health Clinic', '{p} Primary Care', '{b} Care Clinic', '{s} Health Services', '{p} Walk-In Clinic']
};
// Practices with several specialties (most CMS groups of 4 or more).
const MULTI_FORMS = ['{p} Medical Group', '{b} Health Partners', '{p} Health Associates', '{b} Medical Associates',
  '{p} Multispecialty Clinic', '{b} Medical Group', '{p} Physicians Group', '{b} Health', '{p} Specialty Care',
  '{b} Care Network', '{p} Medical Offices', '{b} Physicians'];
// Words and phrases that must not appear in an invented practice name: large systems' names and words that make a
// name read as a hospital, a public or community health center or an institute (Westwood and Santa Monica have real
// medical centers), and the invented carriers' names (a practice must not read as an insurer). A phrase matches whole
// words in order.
const DENY_PRACTICE_WORDS = ['ucla', 'cedars', 'sinai', 'kaiser', 'providence', 'keck', 'usc', 'dignity', 'optum', 'regal',
  'heritage', 'facey', 'saint', 'st', 'john', 'johns', 'one medical', 'carbon', 'permanente', 'kindred', 'adventist',
  'methodist', 'presbyterian', 'samaritan', 'memorial', 'hospital', 'hospitals', 'medical center', 'medical centers',
  'health center', 'health centers', 'community health', 'community clinic', 'family clinic', 'medical plaza', 'institute',
  'cobalt', 'cobaltcare', 'harborline', 'sunmesa', 'juniper', 'larkspur', 'tidewell', 'copperleaf', 'lumenwell', 'saltbrook',
  'fernhollow', 'poppyfield', 'kestrelpoint'];

// ---- bios ---------------------------------------------------------------------------------------------------------
// One focus line per specialty (what the provider sees most), then a sentence about approach, an optional sentence
// about experience (from the real graduation band), languages, practical notes and a personal line.
const FOCUS = {
  // One concept per item, without "and" or commas: the openers join two or three items as "A and B" or "A, B and C".
  'family-medicine': ['preventive care for all ages', 'high blood pressure', 'diabetes care', 'whole-family care', 'school sports physicals',
    'women\'s health', 'contraception counseling', 'weight management', 'travel vaccines', 'managing several conditions at once'],
  'internal-medicine': ['adult primary care', 'yearly exams', 'diabetes management', 'high cholesterol', 'blood pressure control', 'the care of older adults',
    'preventive screening', 'complex chronic illness', 'pre-operative evaluations', 'thyroid problems', 'fatigue workups', 'coordinating care with specialists'],
  pediatrics: ['newborn care', 'well-child visits', 'childhood asthma', 'allergies in children', 'school sports physicals', 'adolescent health',
    'developmental concerns', 'behavior questions', 'catch-up vaccine schedules', 'feeding questions in the first year', 'infant sleep',
    'chronic conditions in children'],
  obgyn: ['prenatal care', 'yearly well-woman exams', 'contraception', 'family planning', 'menopause care', 'heavy or irregular periods',
    'minimally invasive gynecologic surgery', 'fertility questions', 'pelvic pain', 'endometriosis'],
  dermatology: ['acne', 'rosacea', 'skin cancer screening', 'mole checks', 'eczema', 'psoriasis', 'hair loss', 'conditions in skin of color', 'pediatric dermatology',
    'Mohs surgery follow-up', 'sun damage', 'cosmetic concerns'],
  dentistry: ['cleanings', 'preventive dentistry', 'fillings', 'crowns', 'dental anxiety', 'children\'s dentistry', 'gum health', 'implant restorations',
    'teeth whitening', 'veneers'],
  psychiatry: ['depression', 'anxiety', 'adult ADHD', 'bipolar disorder', 'medication management', 'postpartum mood', 'insomnia', 'PTSD',
    'college mental health'],
  psychology: ['cognitive behavioral therapy for anxiety', 'psychological assessments', 'learning assessments', 'relationship concerns', 'grief',
    'life transitions', 'exposure therapy for OCD', 'therapy for children', 'therapy for teens', 'trauma-focused therapy'],
  'therapy-counseling': ['anxiety', 'stress', 'couples counseling', 'family therapy', 'grief', 'life transitions', 'career stress', 'parenting support',
    'LGBTQ+ affirming care', 'teen counseling'],
  ophthalmology: ['cataract surgery', 'glaucoma', 'diabetic eye exams', 'dry eye', 'retina problems', 'pediatric eye care', 'LASIK consultations'],
  optometry: ['comprehensive eye exams', 'contact lens fittings', 'children\'s vision', 'dry eye', 'myopia control for kids', 'glasses prescriptions',
    'eye exams for diabetes'],
  cardiology: ['high blood pressure', 'chest pain evaluations', 'heart rhythm problems', 'heart failure', 'high cholesterol', 'heart disease prevention',
    'echocardiograms', 'stress tests', 'women\'s heart health'],
  orthopedics: ['sports injuries', 'knee problems', 'shoulder problems', 'joint replacement', 'hand surgery', 'wrist conditions', 'fractures', 'back pain',
    'arthritis'],
  ent: ['sinus problems', 'ear infections', 'hearing concerns', 'tonsil problems', 'voice problems', 'swallowing problems', 'nasal allergies',
    'sleep apnea evaluations', 'pediatric ENT care'],
  gastroenterology: ['colon cancer screening', 'reflux', 'heartburn', 'IBS', 'inflammatory bowel disease', 'liver disease', 'abdominal pain', 'endoscopy'],
  podiatry: ['heel pain', 'plantar fasciitis', 'ingrown toenails', 'diabetic foot care', 'sports foot injuries', 'bunions', 'custom orthotics', 'ankle sprains'],
  urology: ['kidney stones', 'prostate health', 'urinary incontinence', 'urinary tract infections', 'vasectomy consultations', 'men\'s health', 'blood in the urine'],
  neurology: ['migraines', 'headaches', 'epilepsy', 'memory concerns', 'multiple sclerosis', 'neuropathy', 'Parkinson\'s disease', 'sleep disorders'],
  'allergy-immunology': ['seasonal allergies', 'asthma', 'food allergies', 'allergy testing', 'allergy shots', 'eczema', 'hives', 'allergies in children'],
  endocrinology: ['type 1 diabetes', 'type 2 diabetes', 'thyroid disease', 'osteoporosis', 'PCOS', 'hormone concerns', 'pituitary disorders', 'insulin pumps'],
  rheumatology: ['rheumatoid arthritis', 'lupus', 'gout', 'psoriatic arthritis', 'osteoarthritis', 'joint swelling'],
  pulmonology: ['asthma', 'COPD', 'chronic cough', 'sleep apnea', 'shortness of breath', 'lung nodules', 'pulmonary function testing'],
  'physical-therapy': ['back pain', 'neck pain', 'post-surgical rehab', 'running injuries', 'shoulder rehab', 'fall prevention', 'pelvic floor therapy',
    'sports performance'],
  chiropractic: ['low back pain', 'neck pain', 'tension headaches', 'desk-work strain', 'sports injuries', 'pregnancy-related back pain', 'mobility plans'],
  'nurse-practitioner': ['primary care for adults', 'same-week sick visits', 'yearly physicals', 'women\'s health', 'chronic condition follow-up',
    'urgent care concerns', 'skin concerns', 'vaccines', 'preventive care']
};
const OPENERS = [
  '{name} sees {patients} for {f1} and {f2}.',
  '{name} focuses on {f1}, with a particular interest in {f2}.',
  'Most of {name}\'s {patients} come in for {f1}; {he} also {sees} many people for {f2}.',
  '{name} {helps} {patients} with {f1} and {f2}.',
  'At {practice}, {name} {sees} {patients} for {f1}, plus {f2}.',
  '{name}\'s practice centers on {f1}. {He} also {has} a strong interest in {f2}.',
  '{name} {works} with {patients} on {f1} and {f2}.',
  '{Patients} see {name} for {f1}, {f2} or {f3}.'
];
const APPROACH = [
  '{He} {believes} a good visit starts with {listening|real listening|a conversation}, and {he} {leaves} time {for questions|at the end for questions|to talk things through}.',
  '{He} {likes} to explain the reasoning behind each {recommendation|test|treatment} so {patients} can make their own choices.',
  '{His} approach is {practical|straightforward|hands-on}: a clear plan, {written down|in writing}, and a follow-up date before you leave.',
  '{Patients} often mention that {he} {is} {unhurried and approachable|calm and approachable|patient and approachable}.',
  '{He} {tries} to keep tests and referrals to the ones that will {change the plan|make a difference|change what happens next}.',
  '{He} {works} closely with the rest of the team at {practice} so {messages and refills|messages, forms and refills|questions and refills} do not get lost.',
  '{He} {prefers} to set goals together with each {patient} rather than hand out a list of {rules|instructions|dos and don\'ts}.',
  'Shared decisions matter to {him}: {he} {lays} out the options, including {watchful waiting|doing nothing for now|a wait-and-see approach}.',
  '{He} {is} known for following up after {test results|lab results|a new prescription} instead of waiting for the next visit.',
  'Visits with {him} tend to be {direct and focused|focused and friendly|efficient but unhurried}, with time at the end for anything that was missed.',
  '{He} {treats} each {patient}\'s goals as the starting point, whether that is {running again|sleeping through the night|getting back to work|keeping up with the grandkids}.',
  '{He} {keeps} the plan simple and checks in after {a few weeks|a month|two weeks} to see what is working.',
  'Being clear about {costs and options|costs, options and timelines|what things cost} is part of how {he} {practices}.',
  '{He} {enjoys} teaching, and many {patients} leave with a {printed|written} summary of the visit.',
  '{He} {asks} about {sleep, stress and work|sleep and stress|work and family}, because they often matter as much as the symptom.',
  '{He} {writes} down the next steps in plain language at the end of {every|each} visit.',
  '{He} {makes} a point of explaining what each result means, not just whether it is {normal|in range}.',
  '{He} {would} rather spend {an extra five minutes|a few extra minutes} now than have {patients} call back unsure of the plan.'
];
const PEDS_APPROACH = [
  '{He} {talks} to children directly, in words they understand, and makes sure parents leave with a plan.',
  'Parents appreciate that {he} {answers} {late-night-worry|small, nagging|first-time-parent} questions without making anyone feel silly.',
  '{He} {keeps} a calm room for nervous kids and lets them hold the {stethoscope|otoscope} first.',
  '{He} {partners} with parents on {vaccines, sleep and feeding|sleep, feeding and growth|school, sleep and screens}, one step at a time.',
  '{He} {likes} to give older kids a say in their own care.',
  '{He} {makes} time for the questions parents {forget to ask until the end|save for the doorway}.'
];
const THERAPY_APPROACH = [
  '{He} {draws} on cognitive behavioral and mindfulness-based methods, adjusted to each person.',
  'Sessions with {him} are collaborative, with practical {skills|tools|exercises} to try between visits.',
  '{He} {offers} a {warm|steady}, nonjudgmental space and a clear sense of what therapy can and cannot do.',
  '{He} {works} with clients at their own pace, and the first session is mostly about fit.',
  '{He} {helps} clients notice patterns and try small changes {between sessions|from week to week}.'
];
const EXPERIENCE = [
  '{He} {has} been in practice for more than {years} years.',
  'With more than {years} years in practice, {he} {has} seen how much small changes add up.',
  '{He} completed {his} training about {years} years ago and has worked on the Westside for much of that time.',
  '{He} {has} cared for {patients} for over {years} years.'
];
const EXPERIENCE_NEW = [
  '{He} recently finished {his} training and joined {practice}.',
  '{He} is early in {his} career and brings current training to every visit.'
];
const LANGUAGE_LINES = ['{He} {speaks} {langs}.', 'Visits are available in {langs}.', '{He} {offers} visits in {langs}.',
  '{He} {is} comfortable seeing {patients} in {langs}.'];
const VIDEO_LINES = ['Video visits are available for {follow-ups|many follow-ups|routine check-ins}.', '{He} {offers} video visits for {many follow-up concerns|medication check-ins|test result reviews}.',
  'Some visits can be done by video; the booking page shows which.', 'Video appointments are offered on {selected days|some weekdays|certain afternoons}.',
  'Many check-ins can happen by video from {home|work}.', '{He} {keeps} part of the week for video visits.', 'Follow-up questions can often be handled {over video|in a short video visit}.'];
const PERSONAL = [
  'Outside the office {he} {enjoys} hiking in the {Santa Monica Mountains|canyons above the city|hills near home}.', 'Away from work, {he} {is} usually at the {beach|park|pool} with {his} family.',
  '{He} {spends} weekends cooking for friends and trying new restaurants in Sawtelle.', '{He} {is} a lifelong runner and has finished {several marathons|a few marathons|many half marathons}.',
  'Off the clock, {he} {plays} {piano and tennis|guitar and pickleball|chess and tennis}.', '{He} {lives} on the Westside with {his} {partner and two kids|family|partner and a very old cat}.',
  '{He} {volunteers} at a free clinic {once a month|on some Saturdays|a few times a year}.', '{He} {is} an avid gardener and grows far too many tomatoes.',
  'When not at work, {he} {cycles} along the beach path.', '{He} {enjoys} {reading, yoga and long walks with|weekend hikes with|early walks with} {his} dog.',
  '{He} {coaches} youth soccer on Saturday mornings in the off-season.', '{He} {loves} live music and the Hollywood Bowl in summer.',
  '{He} {surfs} early in the morning when the waves cooperate.', '{He} {bakes} bread on weekends and shares it with the office.',
  '{He} {is} a parent of three and understands busy family schedules.', '{He} {collects} vinyl records and old maps of Los Angeles.',
  '{He} {spends} free time {painting watercolors|sketching|in the garden}.', 'Most Sundays {he} {can} be found at the farmers market.',
  '{He} {enjoys} camping in the Sierra with {his} family.', '{He} {is} learning the cello, slowly.',
  '{He} {swims} laps before clinic {most mornings|a few days a week}.', '{He} {plays} in a weekend basketball league.',
  '{He} {travels} whenever possible and has a soft spot for Mexico City.', '{He} {does} pottery and gives away most of the bowls.'
];
const NEW_PATIENT_LINES = ['{He} {welcomes} new {patients}{| of all ages| this year}.', 'New {patients} are {welcome|always welcome}.', '{He} {is} glad to meet new {patients} and families.',
  '{He} {is} taking on new {patients} this {season|fall|year}.', 'The practice has room for new {patients} with {him}.'];

// ---- reviews ------------------------------------------------------------------------------------------------------
// By overall rating. {doc} is how a patient names the provider ("Dr. Rossi", "Maya"). The generator uses any one
// finished sentence at most a few times across the seed and never puts two sentences on the same theme (recommend,
// thanks, coming back, the wait ...) in one review, so these lists carry many alternatives. No nested braces: an
// alternative cannot hold another placeholder.
const REVIEW_OPEN = {
  5: ['{Wonderful|Excellent|Fantastic|Great|Lovely} {visit|experience|appointment} with {doc}{| today| this week| last week| this morning}.',
    '{doc} is {the best|great|terrific|wonderful} {at explaining things|at putting people at ease|with nervous patients|, plain and simple}.',
    'Could not ask for a better {doctor|provider}{| for my family| for our family| in this area}.',
    'So {glad|happy|relieved} I found {doc}{| after moving to the area| on the first try| after a long search}.',
    'Really {happy|pleased} with my {visit|appointment|checkup}{| today| last week| this month| overall}.',
    '{doc} was {kind|warm|patient|calm|gentle|friendly} and {thorough|very thorough|careful|clear|unhurried}.',
    '{doc} has seen me {twice|three times|four times|a few times} now and {each|every} visit has been {great|easy|smooth|excellent}.',
    '{Five stars|Top marks} for {doc}.', '{Five stars|Top marks|Ten out of ten} from me{| this time| again}.',
    'Best {doctor|provider} {I have had in years|I have seen in a long time|we have found on the Westside}.',
    'Exactly what I {hoped for|needed|was looking for} in a {doctor|provider}.',
    'A {great|wonderful|reassuring} {first visit|follow-up|checkup} with {doc}.', '', ''],
  4: ['Good {visit|experience|appointment} overall.', 'Good {visit|experience} with {doc}{| overall| this time}.',
    '{doc} came across as {helpful|knowledgeable|competent} and {friendly|kind|approachable}.',
    'Solid {visit|appointment|checkup}{| overall| with a few small hiccups}.', '{Pleased|Satisfied|Happy} with the {care|visit|appointment}{| overall| this time}.',
    'Mostly a {good|smooth|positive} {experience|visit}.', '{doc} really knows {pos} {stuff|field|specialty}.',
    'A {good|solid|pleasant} {first visit|follow-up|checkup}.', 'I would give {four and a half|four} stars if I could.', ''],
  3: ['Mixed {feelings|experience|impressions}{| about this one| overall}.', 'The {doctor|visit} was fine, the {office|logistics|scheduling} less so.',
    '{Okay|Fine|Average} {visit|experience}{| overall| this time}.', 'Some good, some not so good{| this time| at this office}.',
    'A middle-of-the-road {visit|experience}.', '{doc} was {fine|pleasant enough}, but {the day|the visit} had problems.'],
  2: ['Not a great {visit|appointment}{| this time}.', 'Disappointing {visit|appointment|experience}{| overall}.', 'I expected more from this office.',
    'I expected better from {doc}.', 'Left with more questions than answers.', 'Hard to recommend {this office|this visit} {right now|after this}.'],
  1: ['{Frustrating|Very frustrating|Upsetting} {visit|experience}.', 'Would not go back{| to this office}.',
    '{Poor|Bad|Very poor} experience{| overall| from start to finish}.', 'I do not recommend this office{| right now}.', 'Not the care I {expected|needed}.']
};
const REVIEW_BODY = {
  good: ['{Pro} went over {my results|everything|the plan|my options} {in plain language|without rushing|step by step|carefully}.',
    '{I never felt rushed|Nothing felt rushed|There was no rush}, and every question got {an answer|a real answer|a clear answer}.',
    'The front desk {was friendly|was organized|was quick|got me checked in fast}{| and the paperwork was quick| and the forms were short}.',
    'I was {seen|called back|in a room} within {five|ten|fifteen|a few} minutes of my {appointment time|check-in}.',
    '{Pro} {listened carefully|really listened|paid attention} and {did not brush off my concerns|took my concerns seriously|asked good follow-up questions}.',
    'Booking online was {easy|simple|quick} and I got {a slot that week|an appointment the same week|a Saturday slot|a next-day appointment}.',
    '{Left with a clear plan and a follow-up date.|I knew exactly what to do next when I left.|Clear next steps, and no surprises.}',
    'The {nurse|medical assistant} was {lovely|great|kind|friendly|gentle} too.', 'The whole staff was {friendly|welcoming|helpful|patient} too.',
    'Follow-up results came through the portal {within two days|quickly|the next day|by the end of the week}.',
    '{Pro} remembered details from my {last visit|previous visit|last appointment}, which I {appreciated|liked|noticed}.',
    'The office is clean and {easy to find|easy to get to|has parking|close to the bus line}.',
    '{Pro} explained the {options|pros and cons|choices} {honestly|clearly|patiently} and let me decide.',
    'Running {a few|ten|five} minutes late was no problem; they still fit me in.',
    'Checked in on the tablet and was in a room {right away|within minutes|almost immediately}.',
    '{Pro} called {the next day|two days later|that evening} to see how I was doing.',
    'The visit summary in the portal matched everything we {discussed|talked about|covered}.',
    'Calm, kind manner{| with a dry sense of humor| and a good listener| that put me at ease}.',
    'It felt like {he} had all the time in the world for me.', '{Pro} never once looked at the clock.',
    'No pressure to do anything I was not comfortable with{| at all}.', 'Insurance was sorted out {before I even arrived|ahead of time|before the visit}.',
    'The {lobby|front room} was {calm and quiet|bright and calm|quiet and clean}.', 'Got my referral sorted out {the same day|that afternoon|before I left}.',
    '{Pro} explained why each {test|lab|step} mattered.', 'Easy to reschedule when my {plans changed|schedule changed|work shifted}.',
    'Reminder texts {came at the right times|were helpful|made it easy to remember}.', 'The {exam room|office} was {spotless|clean and bright|comfortable}.',
    '{Pro} {wrote down|printed out|sent me} the instructions so I would not forget.', 'I appreciated that {he} asked about my {work|stress|sleep} too.',
    'The cost of the visit was explained up front.', '{Pro} {double-checked|reviewed} my medication list {carefully|line by line}.'],
  mixed: ['The {wait|wait time} was {about 40 minutes|longer than I hoped|almost an hour|close to half an hour}, but the visit itself was {good|fine|worth it}.',
    'Parking {is tough|was a challenge|was expensive|took a while to find} {in this area|around the building|on a weekday}.',
    'The visit felt a bit {rushed|short|hurried}{| at the end| toward the end}.', 'It took a while to get {results|a call back|the referral|a refill}.',
    'The front desk {could be friendlier|was disorganized|lost my forms|seemed overwhelmed}.', 'Billing {was confusing|took several calls to sort out|sent me two statements}.',
    'Good {doctor|provider}, but the office {runs behind|is hard to reach by phone|double-booked my slot}.',
    'Had to repeat my history twice, once to the assistant and once to the doctor.', 'I only heard about my {results|lab work} because I called.',
    'The check-in tablet kept {freezing|logging me out}.', 'Portal messages {took days|went unanswered for a while} to get a reply.',
    'The building elevators were {slow|out of order} that day.'],
  bad: ['I waited over an hour {past my appointment time|in the exam room|in the lobby} with no update.',
    'I felt {dismissed|rushed|unheard} and my questions were {brushed off|not answered|cut short}.',
    'The office {cancelled|moved} my appointment {the day before|twice|at the last minute} with little notice.',
    'Nobody called back {about my results|after the visit|about the referral}.', 'The visit lasted {five|maybe five|barely ten} minutes after a long wait.',
    'I was {charged|billed} for something I was told was covered.', 'The front desk was {rude|short with me} when I asked about the delay.',
    'It felt like a conveyor belt{| from check-in to checkout}.', 'My {prescription|referral} was sent to the wrong {pharmacy|office}.']
};
const REVIEW_SPECIALTY = {
  pediatrics: ['{My son|My daughter|Our toddler|Our youngest} {actually likes|was not scared of|now asks for} {doc}.', 'Great with {nervous|shy|wiggly|tired} {kids|toddlers|little ones}.',
    '{Shots|Vaccines} were quick and {doc} distracted my {daughter|son} the whole time.', 'Gave us a clear plan for {the asthma|the eczema|bedtime battles|picky eating}.',
    'My kids {actually like|now ask for|look forward to seeing} {doc}.', 'Our pediatrician for good now.', '{doc} spoke to my {son|daughter} directly, not just to me.',
    'Sick visit on short notice, and {doc} was {calm|reassuring|unhurried}.', 'The {play corner|stack of picture books} kept my {son|daughter} busy.'],
  dermatology: ['Thorough skin check, head to toe.', 'My {acne|eczema|rosacea} is finally under control.', 'Quick biopsy, results in {a few days|under a week}.',
    'Spotted a mole I had never noticed{| and took care of it}.', 'Sunscreen advice that I actually follow now.'],
  dentistry: ['Painless cleaning{|, honestly}.', 'Very gentle with an anxious patient like me.', 'Explained exactly what each X-ray showed.', 'My filling was done in {twenty minutes|no time}.'],
  'physical-therapy': ['My {knee|shoulder|back|ankle} feels better after {four|six|a few} sessions.', 'Exercises were easy to follow at home.',
    'Each session built on the last one.', 'Adjusted the exercises when something hurt.'],
  orthopedics: ['Explained the MRI clearly and did not push surgery.', 'Back to {running|tennis|hiking|surfing} thanks to the plan.', 'The brace and exercises did the trick.'],
  'therapy-counseling': ['Sessions feel {productive and safe|focused and safe|useful}.', 'I have learned tools I actually use{| every week}.', 'Felt at ease from the first session.',
    'Never judgmental, always honest.'],
  psychology: ['Thoughtful and practical.', 'The assessment report was {detailed and useful|clear and useful}.', 'Gave me {skills|strategies} I use every day.'],
  psychiatry: ['Careful about medication and side effects.', 'Takes time to check in on how things are going.', 'Changed my dose {slowly|carefully} and checked in often.'],
  obgyn: ['Made me feel comfortable during an exam I dread.', 'Answered all my pregnancy questions without hurrying.', 'Talked through every option for birth control.'],
  optometry: ['Fast, thorough exam and help picking frames.', 'Contacts fitting was quick.', 'My new prescription is spot on.'],
  ophthalmology: ['Explained my eye pressure results clearly.', 'Cataract consult was thorough.', 'Drew a picture of my eye to explain it.'],
  cardiology: ['Explained my echo and stress test in detail.', 'Adjusted my blood pressure medicine carefully.', 'My heart rhythm questions finally got answers.'],
  'allergy-immunology': ['Allergy testing was quick and the plan works.', 'My {son\'s|daughter\'s} asthma is much better.', 'Spring is bearable again.'],
  'family-medicine': ['Sees my whole family and remembers all of us.', 'Good at preventive care without being preachy.', 'Our family doctor for good now.',
    'Handled my {son\'s|daughter\'s} sports physical and my checkup back to back.'],
  'internal-medicine': ['Coordinated with my specialists so I did not have to.', 'Very good at explaining lab results.', 'Finally a primary care doctor I trust.',
    'Caught a thyroid problem early.'],
  'nurse-practitioner': ['Got me in the same week and sorted it out.', 'Practical advice and quick prescriptions.', 'Explained everything in plain words.'],
  chiropractic: ['Neck pain much better after a couple of visits.', 'Gave me stretches for desk work.', 'My lower back is finally loose again.'],
  ent: ['Finally a plan for my sinuses.', 'Hearing test and results in one visit.', 'My ears stopped popping after the treatment.'],
  gastroenterology: ['Colonoscopy prep instructions were clear.', 'Took my symptoms seriously.', 'Found the cause of my stomach pain.'],
  neurology: ['My headaches are finally improving.', 'Patient and thorough exam.', 'Explained my nerve test step by step.'],
  podiatry: ['Heel pain gone after the orthotics.', 'Quick fix for an ingrown toenail.', 'Walking without pain again.'],
  urology: ['Professional and put me at ease.', 'Kidney stone follow-up was efficient.', 'Explained every result without jargon.'],
  endocrinology: ['Great with my diabetes numbers and devices.', 'Thyroid dose finally right.', 'My glucose sensor finally makes sense.'],
  rheumatology: ['Diagnosed what others missed.', 'Careful monitoring of my medication.', 'My joints are calmer than in years.'],
  pulmonology: ['Breathing test explained well.', 'My inhaler plan finally works.', 'Sleeping better since the new treatment.']
};
const REVIEW_CLOSE = {
  5: ['{Highly|Definitely|Absolutely} recommend.', '{Highly|Definitely} recommend {doc}{| to friends| to anyone nearby| to families}.',
    'Coming back for {sure|my next checkup|the follow-up}.', 'Thank you!', 'Thank you, {doc}!', 'Thanks again, {doc}.',
    'Glad I found this {office|practice}.', 'Already booked my next {visit|checkup}.', 'Telling my {friends|family|neighbors} about {doc}.', '', '', '', ''],
  4: ['Would recommend{| overall| with that caveat}.', 'Will {return|be back|book again}.', 'I will see {doc} again.', '', '', ''],
  3: ['Might try someone else next time.', 'Will give it one more {try|chance}.', 'Hoping the next visit goes better.', '', ''],
  2: ['Probably will not return.', 'Looking at other options.', ''],
  1: ['Looking for a new {doctor|provider}.', 'Switching {offices|providers}.', '']
};
// Whole reviews of a few words. Each is used at most a few times; then the generator writes a longer review.
const SHORT_REVIEWS = {5: ['Great visit.', 'Kind, quick, on time.', 'Excellent care.', 'Very thorough.', 'Friendly and efficient.', 'Warm and reassuring.',
  'Listened and explained everything.', 'Best experience in years.', 'On time and very kind.', 'Smart, kind and fast.', 'Wonderful bedside manner.',
  'Patient and clear.', 'Thorough and friendly.', 'Calm and caring.', 'No wait, great care.'],
  4: ['Good visit.', 'Helpful, a bit of a wait.', 'Nice and knowledgeable.', 'Pretty good overall.', 'Good care, slow check-in.', 'Helpful and kind.'],
  3: ['Fine.', 'Long wait, decent visit.', 'It was okay.', 'Not bad, not great.'], 2: ['Rushed.', 'Too long a wait.', 'Not what I hoped.'],
  1: ['Never called back.', 'Very disappointing.']};
// Themes a review states once at most (a second sentence on the same theme is redrawn or left out).
const REVIEW_THEMES = [['recommend', /recommend/i], ['thanks', /\bthank/i], ['found', /\bfound\b/i],
  ['return', /\b(?:come|coming|go|going|be) back\b|\breturn\b|book again|see .+ again|next (?:visit|checkup)|someone else|other options|switching|looking for a new/i],
  ['for good', /for good now/i], ['plan', /clear plan|next steps/i], ['rush', /\brush/i], ['wait', /\bwait|\bdelay\b|\blate\b/i],
  ['stars', /\bstars?\b|top marks|ten out of ten/i], ['glad', /\bglad\b/i], ['front desk', /front desk/i], ['results', /\bresults\b/i],
  ['clean', /\bclean\b|spotless/i], ['time', /all the time in the world|looked at the clock/i], ['listen', /listen/i]];

// ---- intake questions ---------------------------------------------------------------------------------------------
// Worded for whoever fills the form: the patient or a guardian booking for a child ("the patient", not "you").
const INTAKE_GENERIC = [
  {id: 'q-reason-detail', label: 'In a sentence or two, what should this visit cover?', kind: 'text', required: true},
  {id: 'q-allergies', label: 'Does the patient have any medication allergies?', kind: 'yes_no', required: true},
  {id: 'q-medications', label: 'Medications the patient takes now, with doses if known', kind: 'text', required: false},
  {id: 'q-pharmacy', label: 'Preferred pharmacy (name and cross streets)', kind: 'text', required: false},
  {id: 'q-interpreter', label: 'Is an interpreter needed at the visit?', kind: 'choice', required: false, options: ['No', 'Spanish', 'Mandarin', 'Korean', 'Farsi', 'Other']},
  {id: 'q-records', label: 'Have records from a previous provider been sent to this office?', kind: 'yes_no', required: false},
  {id: 'q-contact', label: 'Best way to reach you about this visit', kind: 'choice', required: false, options: ['Phone call', 'Text message', 'Email']}
];
const INTAKE_SPECIALTY = {
  pediatrics: [{id: 'q-ped-vaccines', label: 'Is the child up to date on vaccines?', kind: 'choice', required: true, options: ['Yes', 'No', 'Not sure']},
    {id: 'q-ped-forms', label: 'Is a school, camp or sports form needed?', kind: 'yes_no', required: false},
    {id: 'q-ped-guardian', label: 'Who will bring the child to the visit?', kind: 'choice', required: true, options: ['Parent or legal guardian', 'Other adult with written consent']}],
  dermatology: [{id: 'q-derm-area', label: 'Which areas of skin should be checked?', kind: 'text', required: true},
    {id: 'q-derm-fullcheck', label: 'Should this visit include a full-body skin check?', kind: 'yes_no', required: false}],
  dentistry: [{id: 'q-dent-last', label: 'When was the patient\'s last dental cleaning?', kind: 'choice', required: true, options: ['Within 6 months', '6 to 12 months ago', 'More than a year ago', 'Not sure']},
    {id: 'q-dent-pain', label: 'Is the patient in pain right now?', kind: 'yes_no', required: true}],
  orthopedics: [{id: 'q-ortho-area', label: 'Where is the problem?', kind: 'choice', required: true, options: ['Knee', 'Shoulder', 'Hip', 'Back or neck', 'Hand or wrist', 'Foot or ankle', 'Other']},
    {id: 'q-ortho-imaging', label: 'Have X-rays or an MRI been done for this?', kind: 'yes_no', required: false}],
  'physical-therapy': [{id: 'q-pt-referral', label: 'Is there a referral or prescription for physical therapy?', kind: 'yes_no', required: true},
    {id: 'q-pt-surgery', label: 'Is this visit after a surgery?', kind: 'yes_no', required: false}],
  'therapy-counseling': [{id: 'q-ther-format', label: 'Preferred way to meet', kind: 'choice', required: true, options: ['In person', 'Video', 'Either']},
    {id: 'q-ther-before', label: 'Has the patient been in therapy before?', kind: 'yes_no', required: false}],
  psychology: [{id: 'q-psy-goal', label: 'Is this for therapy, an assessment, or not sure yet?', kind: 'choice', required: true, options: ['Therapy', 'Assessment', 'Not sure']}],
  psychiatry: [{id: 'q-psych-meds', label: 'Is the patient taking any psychiatric medication now?', kind: 'yes_no', required: true}],
  obgyn: [{id: 'q-ob-pregnant', label: 'Is the patient pregnant, or possibly pregnant?', kind: 'choice', required: true, options: ['No', 'Yes', 'Not sure']},
    {id: 'q-ob-lmp', label: 'First day of the last period, if known', kind: 'text', required: false}],
  optometry: [{id: 'q-opt-contacts', label: 'Does the patient wear contact lenses?', kind: 'yes_no', required: true},
    {id: 'q-opt-glasses', label: 'Will the patient bring their current glasses?', kind: 'yes_no', required: false}],
  ophthalmology: [{id: 'q-oph-drops', label: 'Can someone drive the patient home if their eyes are dilated?', kind: 'yes_no', required: false}],
  cardiology: [{id: 'q-card-tests', label: 'Has the patient had an EKG, echo or stress test in the past year?', kind: 'yes_no', required: false}],
  'allergy-immunology': [{id: 'q-allergy-antihist', label: 'Have antihistamines been stopped for 5 days (needed for skin testing)?', kind: 'choice', required: true, options: ['Yes', 'No', 'Not having testing']}],
  gastroenterology: [{id: 'q-gi-colonoscopy', label: 'Has the patient had a colonoscopy before?', kind: 'yes_no', required: false}],
  neurology: [{id: 'q-neuro-imaging', label: 'Has the patient had a brain MRI or CT for this?', kind: 'yes_no', required: false}],
  endocrinology: [{id: 'q-endo-labs', label: 'Has the patient had blood work in the last 3 months?', kind: 'yes_no', required: false}],
  'family-medicine': [{id: 'q-fm-forms', label: 'Is a form needed (school, sports, work)?', kind: 'yes_no', required: false}],
  'internal-medicine': [{id: 'q-im-fasting', label: 'Will the patient be fasting for lab work at this visit?', kind: 'yes_no', required: false}],
  ent: [{id: 'q-ent-hearing', label: 'Is hearing loss part of the reason for the visit?', kind: 'yes_no', required: false}],
  podiatry: [{id: 'q-pod-diabetes', label: 'Does the patient have diabetes?', kind: 'yes_no', required: true}],
  urology: [{id: 'q-uro-sample', label: 'The patient should arrive able to give a urine sample. Understood?', kind: 'yes_no', required: false}],
  rheumatology: [{id: 'q-rheum-labs', label: 'Are there recent lab results to share?', kind: 'yes_no', required: false}],
  pulmonology: [{id: 'q-pulm-inhaler', label: 'Does the patient use an inhaler now?', kind: 'yes_no', required: false}],
  chiropractic: [{id: 'q-chiro-injury', label: 'Is this from an accident or injury?', kind: 'yes_no', required: true}],
  'nurse-practitioner': [{id: 'q-np-symptoms', label: 'How long have the symptoms lasted?', kind: 'choice', required: false, options: ['Less than a week', '1 to 4 weeks', 'Longer']}]
};

// ---- notices (other kinds than the booking confirmation, which src/notices.cjs writes) --------------------------------------
// {who} = "Your" or "Mia's", {display}, {practice}, {when} (spoken local time), {where}.
const NOTICE = {
  booking_confirmed: {title: 'Visit booked with {display}',
    body: '{who} visit with {display} at {practice} is booked for {when} PT, {where}. Open Visitwise to see the visit details and the practice\'s cancellation policy.'},
  reminder: {title: 'Reminder: visit with {display} on {day}',
    body: 'This is a reminder that {whol} visit with {display} at {practice} is on {when} PT, {where}. If you need to cancel, the practice asks for {window} hours\' notice.'},
  cancelled: {title: 'Visit with {display} cancelled',
    body: '{who} visit with {display} on {when} PT has been cancelled.{fee} You can book a new time on Visitwise.'},
  practice_cancelled: {title: '{practice} cancelled a visit',
    body: '{practice} cancelled {whol} visit with {display} on {when} PT. No fee applies. Open Visitwise to choose another time.'},
  rescheduled: {title: 'Visit with {display} moved to {day}',
    body: '{who} visit with {display} has been moved to {when} PT, {where}. The earlier time has been released.'},
  practice_rescheduled: {title: '{practice} moved a visit',
    body: '{practice} moved {whol} visit with {display} to {when} PT, {where}. Open Visitwise if the new time does not work.'},
  fee_recorded: {title: 'Fee recorded for a visit with {display}',
    body: 'A {feekind} fee of {amount} was recorded for {whol} visit with {display} on {when} PT, under the practice\'s policy at booking.'},
  review_request: {title: 'How was your visit with {display}?',
    body: 'Thanks for visiting {display} at {practice}. You can leave a short review on Visitwise; it helps other patients choose.'},
  plan_changed: {title: 'Check the plan for an upcoming visit',
    body: 'The plan on file for {whol} visit with {display} on {when} PT changed. Open Visitwise to confirm the plan for this visit.'}
};

module.exports = {NEIGHBORHOODS, CITY_FIXES, STREET_NAMES, STREET_TYPES, SUITE_FORMS, CAMPUS_STREETS, PLACE_WORDS, BRAND_WORDS, PRACTICE_FORMS,
  MULTI_FORMS, DENY_PRACTICE_WORDS, FOCUS, OPENERS, APPROACH, PEDS_APPROACH, THERAPY_APPROACH, EXPERIENCE, EXPERIENCE_NEW,
  LANGUAGE_LINES, VIDEO_LINES, PERSONAL, NEW_PATIENT_LINES, REVIEW_OPEN, REVIEW_BODY, REVIEW_SPECIALTY, REVIEW_CLOSE,
  SHORT_REVIEWS, REVIEW_THEMES, INTAKE_GENERIC, INTAKE_SPECIALTY, NOTICE};
