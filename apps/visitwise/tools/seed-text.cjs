'use strict';
// Hand-authored text bank for tools/generate-seeds.cjs (build time only).
//
// Everything a seed says in words comes from here: practice names, invented streets, provider bios, other patients'
// reviews, intake questions and the wording of notices. All of it was written for Visitwise; none of it is taken
// from the reference product or from any real listing or review. `{a|b|c}` picks one alternative (expanded by the
// generator with its seeded random stream) and `${...}` style placeholders are filled from the record, e.g. {name}.
// The generator scans every finished string against the local CMS identifiers and re-draws on any hit, so a phrase
// here can never assemble into a real clinician's name or a real street address.

// ---- neighbourhoods (hand-authored, labelled `filled` in labels.json) ---------------------------------------------
// Census has no names for neighbourhoods inside the City of Los Angeles; these are the names people commonly use for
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
// Street names that do not exist on the Westside; combined with a house number and a suite, in the real ZIP.
const STREET_NAMES = ['Alderbrook', 'Amberline', 'Ashgrove', 'Baywood', 'Birchmont', 'Bluff Crest', 'Briarvale', 'Brookhollow',
  'Calloway', 'Canyon Mist', 'Carrowmore', 'Clearbrook', 'Coralwood', 'Corliss', 'Cotterell', 'Dawnridge', 'Delmore',
  'Driftstone', 'Elmhaven', 'Emberly', 'Fairhaven', 'Fallowfield', 'Fernleigh', 'Foxmoor', 'Galewood', 'Glenmarra',
  'Goldfinch', 'Hartwell', 'Hazelmere', 'Hollins', 'Ivybridge', 'Juniper Hill', 'Kestrel', 'Lakemont', 'Larchview',
  'Linnet', 'Lowell Ridge', 'Maplecrest', 'Marlowe', 'Meadowlark', 'Merrivale', 'Mistral', 'Northcliff', 'Oakhurst',
  'Orchard Glen', 'Palomar Vista', 'Pennwood', 'Quailbrook', 'Ravenna Park', 'Redfern', 'Rosemead Terrace', 'Saddlebrook',
  'Sandcastle', 'Seabreeze', 'Shadowmere', 'Silverleaf', 'Skylark', 'Sparrowhawk', 'Starling', 'Stonecrest', 'Sunderland',
  'Tamsin', 'Thistlewood', 'Torrance Glen', 'Trellis', 'Tumbleweed', 'Vale Crest', 'Wavecrest', 'Westholme', 'Whitlow',
  'Willowmere', 'Windermere Park', 'Wrenfield', 'Yarrow'];
const STREET_TYPES = [['Avenue', 34], ['Boulevard', 14], ['Street', 22], ['Drive', 10], ['Way', 6], ['Place', 6], ['Lane', 4], ['Court', 4]];
const SUITE_FORMS = [['Suite {n}', 62], ['Suite {n}{l}', 10], ['Floor {f}', 6], ['Unit {L}', 6], [null, 16]];

// ---- practice names -----------------------------------------------------------------------------------------------
// Place words (local, generic) and invented brand words. The generator rejects any name that is a real CMS facility.
const PLACE_WORDS = ['Westside', 'Palms', 'Mar Vista', 'Rancho Park', 'Overland', 'Ocean Park', 'Sawtelle', 'Beverlywood',
  'Ballona', 'Venice', 'Marina', 'Playa', 'Pico', 'Westwood', 'Century', 'Cheviot', 'Crescent', 'Bundy', 'Coastal',
  'Bayside', 'Wilshire', 'Brentwood', 'Culver', 'Mid-City', 'Fairfax', 'Robertson', 'Barrington', 'Sepulveda', 'Ocean View'];
const BRAND_WORDS = ['Juniper', 'Sycamore', 'Bluebird', 'Seabright', 'Lantern', 'Harborview', 'Driftwood', 'Amberleaf',
  'Willowmere', 'Saltgrass', 'Tidepool', 'Sandpiper', 'Magnolia', 'Fernway', 'Brightline', 'Northstar', 'Meridian',
  'Wavecrest', 'Hillcrest', 'Sunbeam', 'Greenleaf', 'Arbor', 'Bayview', 'Cypress', 'Kindred', 'Evergreen', 'Lighthouse',
  'Compass', 'Clearview', 'Silverlake', 'Cornerstone', 'Halcyon', 'Pacifica', 'Solana', 'Mariposa', 'Alder', 'Wren',
  'Heron', 'Starling', 'Morningside', 'Firefly', 'Linden', 'Larkin', 'Sage', 'Ojai', 'Terrace', 'Cobblestone', 'Riverstone'];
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
  ophthalmology: ['{p} Eye Institute', '{b} Eye Associates', '{s} Eye Care', '{p} Ophthalmology'],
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
const MULTI_FORMS = ['{p} Medical Group', '{b} Health Partners', '{p} Health Center', '{b} Medical Associates',
  '{p} Multispecialty Clinic', '{b} Medical Group', '{p} Physicians Group', '{b} Health', '{p} Community Health',
  '{b} Care Network', '{p} Medical Center Clinics', '{b} Physicians'];
// Large systems' words that must not appear in an invented practice name (they read as real hospitals).
const DENY_PRACTICE_WORDS = ['ucla', 'cedars', 'sinai', 'kaiser', 'providence', 'keck', 'usc', 'dignity', 'optum', 'regal',
  'heritage', 'facey', 'saint', 'st', 'john', 'johns', 'one medical', 'carbon', 'permanente', 'cobalt', 'harborline', 'sunmesa'];

// ---- bios ---------------------------------------------------------------------------------------------------------
// One focus line per specialty (what the provider sees most), then a sentence about approach, an optional sentence
// about experience (from the real graduation band), languages, practical notes and a personal line.
const FOCUS = {
  // One concept per item, without "and" or commas: the openers join two or three items as "A and B" or "A, B and C".
  'family-medicine': ['preventive care for all ages', 'high blood pressure', 'diabetes care', 'whole-family care', 'school sports physicals',
    'women\'s health', 'contraception counseling', 'weight management', 'travel vaccines', 'managing several conditions at once'],
  'internal-medicine': ['adult primary care', 'annual exams', 'diabetes management', 'high cholesterol', 'blood pressure control', 'the care of older adults',
    'preventive screening', 'complex chronic illness', 'pre-operative evaluations', 'thyroid problems', 'fatigue workups', 'coordinating care with specialists'],
  pediatrics: ['newborn care', 'well-child visits', 'childhood asthma', 'allergies in children', 'school sports physicals', 'adolescent health',
    'developmental concerns', 'behavior questions', 'catch-up vaccine schedules', 'feeding questions in the first year', 'infant sleep',
    'chronic conditions in children'],
  obgyn: ['prenatal care', 'annual well-woman exams', 'contraception', 'family planning', 'menopause care', 'heavy or irregular periods',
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
  'nurse-practitioner': ['primary care for adults', 'same-week sick visits', 'annual physicals', 'women\'s health', 'chronic condition follow-up',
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
  '{He} {believes} a good visit starts with listening, and {he} {leaves} time for questions.',
  '{He} {likes} to explain the reasoning behind each recommendation so {patients} can make their own choices.',
  '{His} approach is practical: a clear plan, written down, and a follow-up date before you leave.',
  '{Patients} often mention that {he} {is} unhurried and approachable.',
  '{He} {tries} to keep tests and referrals to the ones that will change the plan.',
  '{He} {works} closely with the rest of the team at {practice} so messages and refills do not get lost.',
  '{He} {prefers} to set goals together with each {patient} rather than hand out a list of rules.',
  'Shared decisions matter to {him}: {he} {lays} out the options, including watchful waiting.',
  '{He} {is} known for following up after test results instead of waiting for the next visit.',
  'Visits with {him} tend to be direct and focused, with time at the end for anything that was missed.',
  '{He} {treats} each {patient}\'s goals as the starting point, whether that is running again or sleeping through the night.',
  '{He} {keeps} the plan simple and checks in after a few weeks to see what is working.',
  'Being clear about costs and options is part of how {he} {practices}.',
  '{He} {enjoys} teaching, and many {patients} leave with a printed summary of the visit.'
];
const PEDS_APPROACH = [
  '{He} {talks} to children directly, in words they understand, and makes sure parents leave with a plan.',
  'Parents appreciate that {he} {answers} late-night-worry questions without making anyone feel silly.',
  '{He} {keeps} a calm room for nervous kids and lets them hold the stethoscope first.',
  '{He} {partners} with parents on vaccines, sleep and feeding, one step at a time.'
];
const THERAPY_APPROACH = [
  '{He} {draws} on cognitive behavioral and mindfulness-based methods, adjusted to each person.',
  'Sessions with {him} are collaborative, with practical skills to try between visits.',
  '{He} {offers} a warm, nonjudgmental space and a clear sense of what therapy can and cannot do.',
  '{He} {works} with clients at their own pace, and the first session is mostly about fit.'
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
const VIDEO_LINES = ['Video visits are available for follow-ups.', '{He} {offers} video visits for many follow-up concerns.',
  'Some visits can be done by video; the booking page shows which.', 'Video appointments are offered on selected days.',
  'Many check-ins can happen by video from home.', '{He} {keeps} part of the week for video visits.', 'Follow-up questions can often be handled over video.'];
const PERSONAL = [
  'Outside the office {he} {enjoys} hiking in the Santa Monica Mountains.', 'Away from work, {he} {is} usually at the beach with {his} family.',
  '{He} {spends} weekends cooking for friends and trying new restaurants in Sawtelle.', '{He} {is} a lifelong runner and has finished several marathons.',
  'Off the clock, {he} {plays} piano and tennis.', '{He} {lives} on the Westside with {his} partner and two kids.',
  '{He} {volunteers} at a free clinic once a month.', '{He} {is} an avid gardener and grows far too many tomatoes.',
  'When not at work, {he} {cycles} along the beach path.', '{He} {enjoys} reading, yoga and long walks with {his} dog.',
  '{He} {coaches} youth soccer on Saturday mornings in the off-season.', '{He} {loves} live music and the Hollywood Bowl in summer.',
  '{He} {surfs} early in the morning when the waves cooperate.', '{He} {bakes} bread on weekends and shares it with the office.',
  '{He} {is} a parent of three and understands busy family schedules.', '{He} {collects} vinyl records and old maps of Los Angeles.',
  '{He} {spends} free time painting watercolors.', 'Most Sundays {he} {can} be found at the farmers market.',
  '{He} {enjoys} camping in the Sierra with {his} family.', '{He} {is} learning the cello, slowly.',
  '{He} {swims} laps before clinic most mornings.', '{He} {plays} in a weekend basketball league.',
  '{He} {travels} whenever possible and has a soft spot for Mexico City.', '{He} {does} pottery and gives away most of the bowls.'
];
const NEW_PATIENT_LINES = ['{He} {welcomes} new {patients}.', 'New {patients} are welcome.', '{He} {is} glad to meet new {patients} and families.',
  '{He} {is} taking on new {patients} this season.', 'The practice has room for new {patients} with {him}.'];

// ---- reviews ------------------------------------------------------------------------------------------------------
// By overall rating. {doc} is how a patient names the provider ("Dr. Rossi", "Maya"), {kid} a child word.
const REVIEW_OPEN = {
  5: ['{Wonderful|Excellent|Fantastic} {visit|experience} {with|seeing} {doc}.', '{doc} is {the best|great|terrific}.', 'Could not ask for a better {doctor|provider}.',
    'So glad I found {doc}.', 'Really {happy|pleased} with my {visit|appointment}.', '{doc} was {kind|warm|patient} and {thorough|very thorough}.',
    'Ten out of ten.', 'Highly recommend {doc}.', 'This was my {second|third|fourth} visit and every one has been {great|easy}.', ''],
  4: ['Good {visit|experience} overall.', '{doc} came across as {helpful|knowledgeable} and {friendly|kind}.', 'Solid {visit|appointment}.', 'Pleased with the care.',
    'Mostly a {good|smooth} experience.', '{doc} really knows {pos} stuff.', ''],
  3: ['Mixed {feelings|experience}.', 'The {doctor|visit} was fine, the {office|logistics} less so.', 'Okay visit.', 'Average experience.',
    'Some good, some not so good.'],
  2: ['Not a great {visit|experience}.', 'Disappointing {visit|appointment}.', 'I expected more.', 'Left with more questions than answers.'],
  1: ['{Frustrating|Very frustrating} {visit|experience}.', 'Would not go back.', 'Poor experience.', 'I do not recommend this office.']
};
const REVIEW_BODY = {
  good: ['{Pro} went over {my results|everything|the plan} {in plain language|without rushing|step by step}.',
    '{I never felt rushed|Nothing felt rushed}, and every question got {an answer|a real answer}.', 'The front desk {was friendly|was organized|got me checked in fast}{| and the paperwork was quick}.',
    'I was {seen|called back} within {five|ten|a few} minutes of my appointment time.', '{Pro} {listened carefully|really listened} and {did not brush off my concerns|took my concerns seriously}.',
    'Booking online was easy and I got {a slot that week|an appointment the same week|a Saturday slot}.', '{Clear plan, clear follow-up, no surprises.|Left with a clear plan and a follow-up date.|I knew exactly what to do next when I left.}',
    'The {nurse|medical assistant|staff} {was|were} {lovely|great|kind} too.', 'Follow-up results came through the portal {within two days|quickly|the next day}.',
    '{Pro} remembered details from my last visit, which I appreciated.', 'The office is clean and {easy to find|easy to get to|has parking}.',
    'Explained the {options|pros and cons} {honestly|clearly} and let me decide.',
    'Running a few minutes late was no problem; they still fit me in.', 'Checked in on the tablet and was in a room right away.',
    '{Pro} called the next day to see how I was doing.', 'The visit summary in the portal matched everything we discussed.',
    'Calm, kind manner{| with a dry sense of humor}.', 'It felt like {he} had all the time in the world for me.',
    'No pressure to do anything I was not comfortable with.', 'Insurance was sorted out before I even arrived.',
    'The lobby was calm and quiet.', 'Got my referral sorted out the same day.', '{Pro} explained why each test mattered.',
    'Easy to reschedule when my plans changed.'],
  mixed: ['The {wait|wait time} was {about 40 minutes|longer than I hoped|almost an hour}, but the visit itself was {good|fine}.',
    'Parking {is tough|was a challenge|was expensive} in this area.', 'The visit felt a bit {rushed|short}.', 'It took a while to get {results|a call back}.',
    'The front desk {could be friendlier|was disorganized|lost my forms}.', 'Billing {was confusing|took several calls to sort out}.',
    'Good doctor, but the office {runs behind|is hard to reach by phone}.',
    'Had to repeat my history twice, once to the assistant and once to the doctor.', 'I only heard about my results because I called.',
    'The check-in tablet kept freezing.'],
  bad: ['I waited over an hour {past my appointment time|in the exam room} with no update.', 'I felt {dismissed|rushed} and my questions were {brushed off|not answered}.',
    'The office {cancelled|moved} my appointment {the day before|twice} with little notice.', 'Nobody called back {about my results|after the visit}.',
    'The visit lasted {five|maybe five} minutes after a long wait.', 'I was {charged|billed} for something I was told was covered.',
    'The front desk was rude when I asked about the wait.', 'It felt like a conveyor belt.']
};
const REVIEW_SPECIALTY = {
  pediatrics: ['{My son|My daughter|Our toddler} {actually likes|was not scared of|now asks for} {doc}.', 'Great with {nervous|shy|wiggly} kids.',
    '{Shots|Vaccines} were quick and {doc} distracted my {daughter|son} the whole time.', 'Gave us a clear plan for {the asthma|the eczema|bedtime battles}.',
    'My kids {actually like|now ask for} {doc}.', 'Our pediatrician for good now.'],
  dermatology: ['Thorough skin check, head to toe.', 'My {acne|eczema|rosacea} is finally under control.', 'Quick biopsy, results in a few days.'],
  dentistry: ['Painless cleaning{|, honestly}.', 'Very gentle with an anxious patient like me.', 'Explained exactly what each X-ray showed.'],
  'physical-therapy': ['My {knee|shoulder|back} feels better after {four|six|a few} sessions.', 'Exercises were easy to follow at home.'],
  orthopedics: ['Explained the MRI clearly and did not push surgery.', 'Back to {running|tennis|hiking} thanks to the plan.'],
  'therapy-counseling': ['Sessions feel productive and safe.', 'I have learned tools I actually use.', 'Felt at ease from the first session.'],
  psychology: ['Thoughtful and practical.', 'The assessment report was detailed and useful.'],
  psychiatry: ['Careful about medication and side effects.', 'Takes time to check in on how things are going.'],
  obgyn: ['Made me feel comfortable during an exam I dread.', 'Answered all my pregnancy questions without rushing.'],
  optometry: ['Fast, thorough exam and help picking frames.', 'Contacts fitting was quick.'],
  ophthalmology: ['Explained my eye pressure results clearly.', 'Cataract consult was thorough.'],
  cardiology: ['Explained my echo and stress test in detail.', 'Adjusted my blood pressure medicine carefully.'],
  'allergy-immunology': ['Allergy testing was quick and the plan works.', 'My {son\'s|daughter\'s} asthma is much better.'],
  'family-medicine': ['Sees my whole family and remembers all of us.', 'Good at preventive care without being preachy.', 'Our family doctor for good now.'],
  'internal-medicine': ['Coordinated with my specialists so I did not have to.', 'Very good at explaining lab results.', 'Finally a primary care doctor I trust.'],
  'nurse-practitioner': ['Got me in the same week and sorted it out.', 'Practical advice and quick prescriptions.'],
  chiropractic: ['Neck pain much better after a couple of visits.', 'Gave me stretches for desk work.'],
  ent: ['Finally a plan for my sinuses.', 'Hearing test and results in one visit.'],
  gastroenterology: ['Colonoscopy prep instructions were clear.', 'Took my symptoms seriously.'],
  neurology: ['My headaches are finally improving.', 'Patient and thorough exam.'],
  podiatry: ['Heel pain gone after the orthotics.', 'Quick fix for an ingrown toenail.'],
  urology: ['Professional and put me at ease.', 'Kidney stone follow-up was efficient.'],
  endocrinology: ['Great with my diabetes numbers and devices.', 'Thyroid dose finally right.'],
  rheumatology: ['Diagnosed what others missed.', 'Careful monitoring of my medication.'],
  pulmonology: ['Breathing test explained well.', 'My inhaler plan finally works.']
};
const REVIEW_CLOSE = {
  5: ['Highly recommend.', 'Coming back for sure.', 'Thank you!', 'Thank you, {doc}!', 'Glad I found this office.', '', '', ''],
  4: ['Would recommend.', 'Will return.', '', ''],
  3: ['Might try someone else next time.', '', ''],
  2: ['Probably will not return.', ''],
  1: ['Looking for a new {doctor|provider}.', '']
};
const SHORT_REVIEWS = {5: ['Great visit.', 'Kind, quick, on time.', 'Excellent care.', 'Very thorough.', 'Friendly and efficient.', 'Warm and reassuring.',
  'Listened and explained everything.', 'Best experience in years.'], 4: ['Good visit.', 'Helpful, a bit of a wait.', 'Nice and knowledgeable.'],
  3: ['Fine.', 'Long wait, decent visit.'], 2: ['Rushed.'], 1: ['Never called back.']};

// ---- intake questions ---------------------------------------------------------------------------------------------
const INTAKE_GENERIC = [
  {id: 'q-reason-detail', label: 'In a sentence or two, what would you like to cover at this visit?', kind: 'text', required: true},
  {id: 'q-allergies', label: 'Do you have any medication allergies?', kind: 'yes_no', required: true},
  {id: 'q-medications', label: 'List the medications you take now, with doses if you know them.', kind: 'text', required: false},
  {id: 'q-pharmacy', label: 'Preferred pharmacy (name and cross streets)', kind: 'text', required: false},
  {id: 'q-interpreter', label: 'Would you like an interpreter at the visit?', kind: 'choice', required: false, options: ['No', 'Spanish', 'Mandarin', 'Korean', 'Farsi', 'Other']},
  {id: 'q-records', label: 'Have records from a previous provider been sent to this office?', kind: 'yes_no', required: false},
  {id: 'q-contact', label: 'Best way to reach you about this visit', kind: 'choice', required: false, options: ['Phone call', 'Text message', 'Email']}
];
const INTAKE_SPECIALTY = {
  pediatrics: [{id: 'q-ped-vaccines', label: 'Is your child up to date on vaccines?', kind: 'choice', required: true, options: ['Yes', 'No', 'Not sure']},
    {id: 'q-ped-forms', label: 'Do you need a school, camp or sports form filled out?', kind: 'yes_no', required: false},
    {id: 'q-ped-guardian', label: 'Who will bring the child to the visit?', kind: 'choice', required: true, options: ['Parent or legal guardian', 'Other adult with written consent']}],
  dermatology: [{id: 'q-derm-area', label: 'Which areas of skin would you like checked?', kind: 'text', required: true},
    {id: 'q-derm-fullcheck', label: 'Would you like a full-body skin check at this visit?', kind: 'yes_no', required: false}],
  dentistry: [{id: 'q-dent-last', label: 'When was your last dental cleaning?', kind: 'choice', required: true, options: ['Within 6 months', '6 to 12 months ago', 'More than a year ago', 'Not sure']},
    {id: 'q-dent-pain', label: 'Are you in pain right now?', kind: 'yes_no', required: true}],
  orthopedics: [{id: 'q-ortho-area', label: 'Where is the problem?', kind: 'choice', required: true, options: ['Knee', 'Shoulder', 'Hip', 'Back or neck', 'Hand or wrist', 'Foot or ankle', 'Other']},
    {id: 'q-ortho-imaging', label: 'Have you had X-rays or an MRI for this?', kind: 'yes_no', required: false}],
  'physical-therapy': [{id: 'q-pt-referral', label: 'Do you have a referral or prescription for physical therapy?', kind: 'yes_no', required: true},
    {id: 'q-pt-surgery', label: 'Is this visit after a surgery?', kind: 'yes_no', required: false}],
  'therapy-counseling': [{id: 'q-ther-format', label: 'How would you like to meet?', kind: 'choice', required: true, options: ['In person', 'Video', 'Either']},
    {id: 'q-ther-before', label: 'Have you been in therapy before?', kind: 'yes_no', required: false}],
  psychology: [{id: 'q-psy-goal', label: 'Are you looking for therapy, an assessment, or not sure yet?', kind: 'choice', required: true, options: ['Therapy', 'Assessment', 'Not sure']}],
  psychiatry: [{id: 'q-psych-meds', label: 'Are you taking any psychiatric medication now?', kind: 'yes_no', required: true}],
  obgyn: [{id: 'q-ob-pregnant', label: 'Are you pregnant or could you be?', kind: 'choice', required: true, options: ['No', 'Yes', 'Not sure']},
    {id: 'q-ob-lmp', label: 'First day of your last period, if you know it', kind: 'text', required: false}],
  optometry: [{id: 'q-opt-contacts', label: 'Do you wear contact lenses?', kind: 'yes_no', required: true},
    {id: 'q-opt-glasses', label: 'Bring your current glasses. Do you have them?', kind: 'yes_no', required: false}],
  ophthalmology: [{id: 'q-oph-drops', label: 'Can someone drive you home if your eyes are dilated?', kind: 'yes_no', required: false}],
  cardiology: [{id: 'q-card-tests', label: 'Have you had an EKG, echo or stress test in the past year?', kind: 'yes_no', required: false}],
  'allergy-immunology': [{id: 'q-allergy-antihist', label: 'Have you stopped antihistamines for 5 days (needed for skin testing)?', kind: 'choice', required: true, options: ['Yes', 'No', 'Not having testing']}],
  gastroenterology: [{id: 'q-gi-colonoscopy', label: 'Have you had a colonoscopy before?', kind: 'yes_no', required: false}],
  neurology: [{id: 'q-neuro-imaging', label: 'Have you had a brain MRI or CT for this?', kind: 'yes_no', required: false}],
  endocrinology: [{id: 'q-endo-labs', label: 'Have you had blood work in the last 3 months?', kind: 'yes_no', required: false}],
  'family-medicine': [{id: 'q-fm-forms', label: 'Do you need a form completed (school, sports, work)?', kind: 'yes_no', required: false}],
  'internal-medicine': [{id: 'q-im-fasting', label: 'Will you be fasting for lab work at this visit?', kind: 'yes_no', required: false}],
  ent: [{id: 'q-ent-hearing', label: 'Is hearing loss part of the reason for the visit?', kind: 'yes_no', required: false}],
  podiatry: [{id: 'q-pod-diabetes', label: 'Do you have diabetes?', kind: 'yes_no', required: true}],
  urology: [{id: 'q-uro-sample', label: 'Please arrive able to give a urine sample. Understood?', kind: 'yes_no', required: false}],
  rheumatology: [{id: 'q-rheum-labs', label: 'Do you have recent lab results to share?', kind: 'yes_no', required: false}],
  pulmonology: [{id: 'q-pulm-inhaler', label: 'Do you use an inhaler now?', kind: 'yes_no', required: false}],
  chiropractic: [{id: 'q-chiro-injury', label: 'Is this from an accident or injury?', kind: 'yes_no', required: true}],
  'nurse-practitioner': [{id: 'q-np-symptoms', label: 'How long have you had these symptoms?', kind: 'choice', required: false, options: ['Less than a week', '1 to 4 weeks', 'Longer']}]
};

// ---- notices (other kinds than the booking confirmation, which BACKEND writes) --------------------------------------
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

module.exports = {NEIGHBORHOODS, CITY_FIXES, STREET_NAMES, STREET_TYPES, SUITE_FORMS, PLACE_WORDS, BRAND_WORDS, PRACTICE_FORMS,
  MULTI_FORMS, DENY_PRACTICE_WORDS, FOCUS, OPENERS, APPROACH, PEDS_APPROACH, THERAPY_APPROACH, EXPERIENCE, EXPERIENCE_NEW,
  LANGUAGE_LINES, VIDEO_LINES, PERSONAL, NEW_PATIENT_LINES, REVIEW_OPEN, REVIEW_BODY, REVIEW_SPECIALTY, REVIEW_CLOSE,
  SHORT_REVIEWS, INTAKE_GENERIC, INTAKE_SPECIALTY, NOTICE};
