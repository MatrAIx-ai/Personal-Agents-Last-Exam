'use strict';
// Phoenix: ten households. See tools/users/parse.cjs for how to read them.
module.exports = [
{
  id: 'colette-vanderhoek', zip: '85018', town: 'Phoenix', street: '4127 E Saguaro Notch Ln', area: '602', since: '2025-01-22 12:40',
  about: 'Colette (41) and Marisol (39) adopted siblings Amadeo and Lucia in March 2026. A quiet account for two healthy adults turns into a full calendar: first visits, vaccines to catch up on, dentists and a child therapist.',
  traits: ['two mothers', 'adopted two children in March 2026', 'family changes', 'each parent has an own plan', 'books at lunch'],
  people: `
    me Colette Vanderhoek 1985-10-02 f ; dental "Within 6 months"
    wife Marisol Vanderhoek 1987-06-17 f spouse ; glasses ; dental "Within 6 months"
    amadeo Amadeo Vanderhoek 2018-01-25 m child ; vaccines "Not sure" ; vaccines "2026-04-01" "Yes"
    lucia Lucia Vanderhoek 2021-08-08 f child ; vaccines "No" ; vaccines "2026-05-06" "Yes" ; allergies`,
  plans: 'me uhc 2023-01-01 ; wife cigna 2024-07-01 ; me dental 2023-01-01 ; wife dental3 2024-07-01',
  care: `
    doc family f
    docM np f
    kids pediatrician f group
    teeth dentist
    teethM dentist
    kidteeth kidsdentist
    talk kidspsychologist
    speech speech
    eyes optometrist
    skin derm`,
  habit: {hours: [11, 13], lead: [5, 15], when: 'any', contact: 'Email', pharmacy: 'Any near the Camelback office.', answers: 0.6, read: 0.95, reviewDays: [1, 3]},
  log: `
    250206 me doc annual-physical "Yearly physical before the adoption home study."
    250213 wife docM annual-physical "Physical with a form for the adoption agency."
    * 5/4/5 "Form filled in and signed at the same visit."
    250327 me teeth dental-cleaning "Six-month cleaning."
    250410 wife teethM dental-cleaning "Six-month cleaning."
    250602 me skin skin-check "Grew up outdoors, never had a full check." a:"Everywhere, freckles on both shoulders"
    250918 me teeth dental-cleaning x4d:conflict "Six-month cleaning."
    251002 me teeth dental-cleaning "Six-month cleaning, moved from September."
    251023 wife docM flu-shot "Flu shot."
    251023 me doc flu-shot "Flu shot."
    251106 wife teethM dental-cleaning "Six-month cleaning."
    260212 me doc annual-physical "Yearly physical. The children arrive in March."
    = 260311 add amadeo
    = 260311 add lucia
    = 260312 plan amadeo uhc 2026-03-10
    = 260312 plan lucia uhc 2026-03-10
    = 260312 plan amadeo dental 2026-04-01
    = 260312 plan lucia dental 2026-04-01
    260317 amadeo kids new-patient-visit b4 am "First visit after the adoption. We have two years of records and a gap before that." n:"Two children, one family. We may need a longer visit."
    260317 lucia kids new-patient-visit next "First visit after the adoption. Hives after amoxicillin, according to her file."
    * 5/5/5 +1 "Both kids seen in one morning, and nobody was rushed through the records."
    = 260317 save kids
    260331 lucia kids childhood-vaccines "Catch-up vaccines, first round."
    260331 amadeo kids childhood-vaccines next "One catch-up vaccine."
    260414 amadeo talk individual-therapy late "A new home and a new school. Trouble falling asleep."
    260421 lucia kidteeth childs-first-dental-visit am "First dental visit that we know of."
    260421 amadeo kidteeth childs-dental-checkup next "Checkup, says a back tooth is sore."
    260428/14x4 amadeo talk follow-up-visit late "Second visit, bringing his drawings." "Bedtime takes an hour." "First sleepover invitation." "School ended well."
    260505 lucia kids childhood-vaccines "Catch-up vaccines, second round."
    260512 amadeo kidteeth cavity-filling late "Two small fillings."
    260519 lucia speech childs-speech-delay "Hard for others to understand her."
    260602/14x3 lucia speech follow-up-visit "Practicing the S sound." "Working on longer sentences." "Words list for the summer."
    260730 amadeo kids school-sports-physical "School form and swim team."
    260730 lucia kids well-child-checkup next "Checkup before kindergarten, almost five."
    260825 amadeo eyes eye-exam "Sits very close to the board."
    260917 wife docM annual-physical "Yearly physical. Tired, two kids since March."
    261020 lucia kids flu-shot "Flu shots for both children."
    261020 amadeo kids flu-shot next "Flu shot."
    261103 lucia kidteeth childs-dental-checkup "Six-month checkup."
    261103 amadeo kidteeth childs-dental-checkup next "Six-month checkup."
    261215 amadeo talk follow-up-visit late "First holidays together, checking in."
    = 261201 plan wife uhc 2027-01-01
    270119 wife docM follow-up-visit b45 "Blood pressure was high in September, second look."
    270126 lucia kids follow-up-visit b20 "Weight and height check."`
},
{
  id: 'harlan-ostrom', zip: '85032', town: 'Phoenix', street: '16290 N Coyotequill Dr', area: '480', since: '2025-02-03 07:05',
  about: 'Harlan (72) and Bettina (70) live in Phoenix from October to May and leave for the summer. Harlan had two skin cancers removed and plays golf on a sore shoulder; Bettina watches her bones and her thyroid. They share one account, and the early mornings are his.',
  traits: ['retired couple', 'away every summer', 'skin cancer follow-up', 'Medicare Advantage and Original Medicare in one household', 'early mornings', 'one missed visit'],
  people: `
    me Harlan Ostrom 1954-04-11 m ; allergies ; colonoscopy ; glasses ; dental "Within 6 months" ; meds "Amlodipine 5 mg, tamsulosin 0.4 mg."
    wife Bettina Ostrom 1956-09-28 f spouse ; glasses ; dental "Within 6 months" ; meds "Levothyroxine 75 mcg, vitamin D." ; meds "2025-11-12" "Levothyroxine 88 mcg, vitamin D, alendronate once a week."`,
  plans: 'me medicare 2019-04-01 ; wife advantage 2021-10-01',
  care: `
    skin derm m
    cancer mohs
    joint sports
    rehab pt
    doc internist
    docB family f
    bones rheum
    thyroid endocrinologist
    lady gyn f
    ears audiologist
    teeth dentist sp`,
  habit: {hours: [6, 7], lead: [14, 30], when: 'early', contact: 'Phone call', answers: 0.7, read: 0.9, reviewDays: [2, 5]},
  log: `
    250218 me skin skin-check "Half-year skin check. Forty years of golf without a hat." a:"Face, ears, back of the hands"
    250304 me cancer changing-mole "Biopsy on the left ear came back as basal cell." a:"Left ear"
    250311 me skin follow-up-visit "Stitches out on the left ear." a:"Left ear"
    250313 wife docB new-patient-visit am "Winter visitor for years, here for good from now on, apart from the summers."
    250325 me joint shoulder-pain "Right shoulder hurts on the backswing."
    250401 me rehab shoulder-pain "Right shoulder, four visits ordered."
    250408/7x3 me rehab follow-up-visit "Second visit." "Can lift a gallon of milk again." "Last one before we drive north."
    * 4/5/5 "Two exercises and a towel. I do them on the range."
    250408 wife lady well-woman-exam am "Yearly exam."
    = 250415 save skin
    251014 me doc annual-physical "Back from the summer, yearly visit."
    251016 wife docB flu-shot am "Flu shot."
    251021 me skin skin-check "Half-year skin check." a:"Face, ears, scalp"
    251028 me doc flu-shot miss "Flu shot."
    251104 me doc flu-shot "Flu shot, sorry about last week."
    251106 wife bones osteoporosis am "Bone density was low on the last scan."
    251112 wife thyroid thyroid am "Tired and cold since September."
    251202 me teeth broken-tooth "Broke a lower molar on a pecan."
    260113 wife thyroid follow-up-visit am "Blood test after the new dose."
    260120 me ears hearing-test "Bettina says the television is too loud."
    260203 me ears hearing-aid-fitting "Trying the smaller pair."
    260210 me skin skin-check "Half-year skin check, rough spot on the scalp." a:"Scalp"
    260224 me cancer follow-up-visit "Second spot, on the scalp this time." a:"Scalp"
    * 5/4/4 "Long morning, as they said it would be. I was driving home by lunch."
    260317 wife docB annual-physical am "Yearly visit."
    260407 wife lady well-woman-exam am "Yearly exam, bring the results of the last bone scan."
    260414 me joint follow-up-visit x2d:better "Shoulder, before the summer."
    261013 me doc annual-physical "Yearly visit, back in town."
    261020 wife docB flu-shot am "Flu shot."
    261027 me skin skin-check "Half-year skin check." a:"Face, ears, scalp"
    261110 wife bones follow-up-visit am "A year on the weekly pill."
    = 261112 plan me advantage 2027-01-01
    261208 me ears follow-up-visit "The left aid whistles."
    270112 wife thyroid follow-up-visit am b30 "Yearly blood test."
    270119 me joint shoulder-pain b38 "Right shoulder again."`
},
{
  id: 'leilani-kahale', zip: '85042', town: 'Phoenix', street: '2836 E Creosote Hollow Way', area: '602', since: '2025-06-03 15:50',
  about: 'Leilani (34) teaches seventh-grade science. A dust storm, then a cough that would not leave: it took from June to August 2025 to learn it was valley fever. A year of blood tests every two months followed, always after the last bell.',
  traits: ['teacher', 'valley fever', 'long search for a diagnosis', 'blood tests every two months', 'after the school day', 'joined in June 2025'],
  people: 'me Leilani Kahale 1992-08-28 f ; contacts ; dental "6 to 12 months ago" ; meds "2025-08-12" "Fluconazole 400 mg." ; meds "2026-08-20" "None."',
  plans: 'me blue 2022-08-01 ; me dental 2022-08-01',
  care: `
    doc np f
    lungs pulm
    germs infectious
    teeth dentist
    skin derm f
    lady gyn f
    move pt`,
  habit: {hours: [16, 18], lead: [4, 12], when: 'late', contact: 'Email', pharmacy: 'The one across from the school.', answers: 0.7, read: 0.9, reviewDays: [2, 6]},
  log: `
    250605 me doc lingering-cough b1 any "Cough and fever since the dust storm three weeks ago."
    250619 me doc follow-up-visit "Antibiotics did nothing."
    250701 me lungs lingering-cough any "Six weeks of coughing, tired to the bone."
    250715 me lungs follow-up-visit any "Chest scan and a blood test."
    250812 me germs persistent-infection any "The blood test says valley fever."
    * 5/5/5 "Somebody finally said its name. I slept that night."
    = 250813 save germs
    250909/56x3 me germs follow-up-visit "Four weeks on the medicine." "Level is falling. Dry lips, thin hair." "Level again."
    251021 me doc flu-shot "Flu shot."
    260113 me lungs follow-up-visit "Lungs six months later."
    260303 me germs follow-up-visit "Level again."
    260324 me teeth dental-cleaning "Cleaning in spring break."
    260428 me germs follow-up-visit mv2d>260505 "Level again."
    260609 me lady well-woman-exam any "Yearly exam."
    260623 me skin hair-loss any "Hair came out in handfuls in the spring." a:"Top of the head"
    260630 me germs follow-up-visit any "A year this month."
    260818 me germs follow-up-visit "Stopping the medicine."
    260908 me move back-pain "Back, a month into standing all day again."
    260915/7x3 me move follow-up-visit "Second visit." "Third visit." "Last visit."
    261013 me doc flu-shot "Flu shot."
    261110 me germs follow-up-visit "Three months without the medicine."
    270209 me germs follow-up-visit b55 "Six months without the medicine."`
},
{
  id: 'beatriz-peralta', zip: '85008', town: 'Phoenix', street: '3344 E Hummingbird Quarry Rd', area: '602', since: '2025-01-15 06:40', language: 'Spanish',
  about: 'Beatriz (33) and Joaquin (35) are raising Mateo (6), who carries two injectors because of peanuts and sesame. Weekly allergy shots since the spring of 2025 have turned the clinic staff into family; everything else fits around those afternoons.',
  traits: ['child with a food allergy', 'weekly allergy shots', 'afternoons after kindergarten', 'mother books, father drives', 'marketplace plan', 'one trip to urgent care'],
  people: `
    me Beatriz Peralta 1993-01-19 f ; meds "None."
    joa Joaquin Peralta 1991-10-06 m spouse
    mat Mateo Peralta 2020-07-31 m child ; allergies ; dental "6 to 12 months ago" ; meds "Epinephrine injector, cetirizine 5 mg."`,
  plans: 'me market 2024-01-01 ; joa market 2024-01-01 ; mat market 2024-01-01',
  care: `
    shots allergist
    kid pediatrician
    fast urgent
    doc family
    skin derm`,
  habit: {hours: [6, 7], lead: [3, 9], when: 'late', contact: 'Text message', pharmacy: 'The one that keeps the injectors in stock.', answers: 0.35, read: 0.87, reviewDays: [0, 4]},
  log: `
    250206 mat shots food-allergy "Swollen lips after a cookie at a birthday."
    250313 mat shots allergy-testing "Skin test for trees and grass too."
    250403 mat shots follow-up-visit "Deciding about the shots."
    250417/7x6 mat shots allergy-shots once "Shot 1." "Shot 2." "Shot 3." "Shot 4." "Shot 5." "Shot 6."
    * 5/5/5 @6 "We count to three in two languages. He holds out his arm at two."
    = 250501 save shots
    250605/14x4 mat shots allergy-shots once "Shot 7." "Shot 8." "Shot 9." "Shot 10."
    250731 mat kid annual-pediatric-checkup am "Five-year checkup, form for the injector at school."
    250823 mat fast sore-throat b0 any "Throat hurts and hoarse since a taco stand, no hives."
    251002 mat shots allergy-shots "Monthly now."
    251030 mat shots allergy-shots "Monthly shot."
    251030 mat kid flu-shot any "Flu shot, observed for his allergy."
    251204 mat shots allergy-shots x1d:other "Monthly shot."
    251211 mat shots allergy-shots "Monthly shot."
    260115 mat shots allergy-shots "Monthly shot."
    260226 mat shots allergy-shots "Monthly shot."
    260409 mat shots follow-up-visit "One year of shots, testing again."
    260604 joa doc annual-physical "His first physical since high school."
    260806 mat kid annual-pediatric-checkup am "Six-year checkup and the school form."
    260917 mat shots allergy-shots "Shots again after the summer."
    261015 mat shots allergy-shots "Monthly shot."
    261029 mat kid flu-shot "Flu shot."
    261119 mat shots allergy-shots mv1d>261203 "Monthly shot."
    261224 mat shots allergy-shots b18 am "Monthly shot, before the holidays."
    270121 me doc annual-physical b40 "Yearly physical, my turn."`
},
{
  id: 'rex-hollander', zip: '85043', town: 'Phoenix', street: '7419 W Ironbark Hollow Rd', area: '623', since: '2025-02-17 19:35',
  about: 'Rex (55) pours concrete and is paid by the job, so an hour at a clinic is an hour without pay. No insurance until January 2026, when his daughter signed him up on the marketplace; the back he had been paying cash for got an X-ray the same month.',
  traits: ['no insurance in 2025', 'first plan in January 2026', 'back pain from work', 'pays cash and asks the price', 'cancels when a job comes up', 'injections'],
  people: 'me Rex Hollander 1971-06-10 m ; dental "More than a year ago" ; colonoscopy ; meds "Ibuprofen 800 mg." ; meds "2026-03-10" "Naproxen 500 mg, omeprazole, gabapentin 300 mg at night."',
  care: `
    back chiro sp
    er er sp
    doc family takes=market
    scan xray
    pain pain takes=market
    move pt takes=market
    teeth dentist sp
    gut gi takes=market`,
  plans: '',
  habit: {hours: [18, 20], lead: [1, 8], when: 'late', contact: 'Phone call', answers: 0.15, read: 0.6, reviewDays: [1, 9]},
  log: `
    250224 me back back-pain "Low back went out lifting a form."
    250303 me back follow-up-visit "Back."
    250310 me back follow-up-visit x3h:cost "Back."
    250421 me er minor-injury b0 any "Concrete burn above the boot."
    250616 me back follow-up-visit "Back, after two weeks of driveways."
    250714 me teeth toothache b1 any "Broken filling, bottom left hurts."
    250922 me back follow-up-visit x1h:conflict "Back."
    251006 me back follow-up-visit "Back, down the right leg this time."
    = 251218 plan me market 2026-01-01
    260112 me doc new-patient-visit "I have insurance now. My daughter did it. Everything needs looking at."
    260126 me scan x-ray-scan "Low back, ordered by the new doctor."
    260209 me doc follow-up-visit "Going over the scan."
    * 5/5/5 "Drew my back on the paper sheet and wrote down what to lift and what not to."
    260310 me pain sciatica "Right leg burns to the foot."
    260407 me pain epidural-injection "The shot we talked about."
    260421 me move pt-evaluation "Sent by the pain doctor."
    260428/7x5 me move follow-up-visit "Second visit." "Third visit." "Fourth visit, bending from the hips." "Fifth visit." "Last visit."
    260616 me pain follow-up-visit x6h:conflict "After the shot."
    260630 me pain follow-up-visit "After the shot, leg is quiet."
    260818 me gut colonoscopy-consultation "The doctor says everybody over 45."
    261013 me doc annual-physical "Checkup so I do not lose the insurance."
    261124 me gut follow-up-visit "Results."
    270119 me pain follow-up-visit b34 "Leg starts again in the cold."`
},
{
  id: 'skylar-brinkerhoff', zip: '85004', town: 'Phoenix', street: '418 N Paloquill Ave Apt 7F', area: '480', since: '2025-08-24 21:35',
  about: 'Skylar (19) started college downtown in August 2025 on her father\'s plan. Panic attacks in the second week, a psychologist by the fourth, a dietitian who helped her eat again, and by the next autumn a roommate, a job and a visit every six weeks.',
  traits: ['first year of college', 'panic attacks', 'eating support', 'therapy that tapers off', 'on a parent\'s plan', 'privacy matters, notices kept in the app'],
  people: 'me Skylar Brinkerhoff 2007-05-15 f ; contacts ; therapy ; dental "Within 6 months" ; meds "2025-11-18" "Fluoxetine 10 mg." ; meds "2026-01-13" "Fluoxetine 20 mg."',
  plans: 'me aetna 2007-05-15 ; me vision 2015-01-01',
  care: `
    talk psychologist f
    meds psychnp
    food dietitian
    doc np f
    eyes optometrist
    lady gyn f`,
  preferences: {reminders_email: false, review_requests_email: false},
  habit: {hours: [20, 22], lead: [3, 10], when: 'pm', contact: 'Text message', answers: 0.4, read: 0.92, reviewDays: [1, 3]},
  log: `
    250909 me talk panic-attacks b6 "Heart racing in lecture halls. I left class twice."
    250916/7x6 me talk follow-up-visit "Second session." "Sat near the door, stayed the hour." "Midterms." "Went home for a weekend." "Skipping meals when I am nervous." "Telling my dad."
    251028 me food eating-disorder-support "Coffee until dinner, most days."
    251111/14x3 me food follow-up-visit "Breakfast three times this week." "Ate with people." "Plan for winter break."
    251118 me meds psychiatric-evaluation "My psychologist asked for a second opinion about medicine."
    251209 me talk follow-up-visit mv1d>251216 "Finals."
    260113 me meds medication-check "Two months, sleeping better."
    260120/21x3 me talk follow-up-visit "New semester." "Presented in class." "A bad day that stayed one day."
    * 5/5/5 @2 "I read my notes in front of 60 people today."
    260407 me meds medication-check "Spring check."
    260505 me food follow-up-visit "Before the summer."
    260825 me doc annual-physical "Physical for a campus job."
    260908 me talk follow-up-visit "Second year, a roommate I like."
    260915 me eyes contact-lens-fitting "New lenses."
    261020 me talk follow-up-visit "Every six weeks now."
    261103 me meds medication-check x4h:conflict "Fall check."
    261110 me meds medication-check "Fall check."
    261201 me talk follow-up-visit "Before finals."
    270119 me talk follow-up-visit b34 "New semester."`
},
{
  id: 'wilhelmina-oakley', zip: '85016', town: 'Phoenix', street: '1905 E Quailbrush Notch Ln', area: '602', since: '2025-03-19 10:25',
  about: 'Wilhelmina (65) lost her husband in February 2025 and turned 65 in May 2026, which meant leaving his employer\'s plan for Medicare. The account follows grief first, then the long list of things she had put off while caring for him.',
  traits: ['widowed in 2025', 'turned 65, moved to Medicare in May 2026', 'grief counseling', 'catching up on her own care', 'removed her late husband from the household', 'mid-morning person'],
  people: `
    me Wilhelmina Oakley 1961-05-27 f ; glasses ; allergies ; dental "More than a year ago" ; meds "2025-10-15" "Losartan 25 mg."
    art Arthur Oakley 1957-01-03 m spouse`,
  plans: 'me uhc 2009-01-01 ; me dental 2009-01-01 ; art medicare 2022-01-01',
  care: `
    talk therapist f takes=uhc,medicare
    doc internist f takes=uhc,medicare
    gut gi takes=uhc
    lady gyn f takes=uhc
    skin derm takes=uhc
    joints rheum takes=medicare
    eyes ophthalmologist takes=medicare
    teeth dentist takes=dental
    sleepy sleep takes=uhc`,
  habit: {hours: [9, 11], lead: [8, 28], when: 'am', contact: 'Phone call', answers: 0.75, read: 0.93, reviewDays: [3, 15]},
  log: `
    = 250320 remove art
    250402 me talk grief "My husband died on February 9. I do not know what to do with the mornings."
    250409/7x4 me talk follow-up-visit "Second visit." "His birthday would have been in January, I keep counting." "The garage." "Went to choir."
    250528/21x4 me talk follow-up-visit "Every three weeks now." "First trip alone." "The closet." "I laughed at something."
    * 5/5/5 @4 "I had time to find my words."
    250610 me doc new-patient-visit "I have not seen a doctor for myself in four years."
    250701 me gut colonoscopy-consultation "Never had one."
    250805 me lady well-woman-exam "Four years late."
    250819 me skin skin-check "A gardener's skin." a:"Arms, face, neck"
    250923 me teeth dental-cleaning "Four years late, like everything."
    251015 me doc blood-pressure "Pressure was high at the dentist."
    251104 me doc flu-shot "Flu shot."
    260113 me sleepy trouble-sleeping "Awake at three every night."
    260203 me sleepy follow-up-visit x2d:better "Sleep."
    260210 me talk follow-up-visit "One year."
    260324 me teeth dental-cleaning "Six-month cleaning."
    = 260415 plan me medicare 2026-05-01
    260512 me doc annual-physical "First visit with Medicare."
    260609 me joints arthritis "Thumbs, from the pruning shears."
    260714 me eyes cataract-consultation "Glare when I drive to choir."
    260922 me teeth dental-cleaning "Six-month cleaning."
    261020 me doc flu-shot "Flu shot."
    261117 me eyes follow-up-visit "Measurements before the first eye in January."
    270126 me eyes follow-up-visit b60 "One week after the first eye."
    270209 me talk follow-up-visit b56 "Two years."`
},
{
  id: 'yusuf-karagoz', zip: '85021', town: 'Phoenix', street: '8720 N Ocotillo Quarry Ct', area: '602', since: '2025-01-10 03:00',
  about: 'Yusuf (44) has long COVID and runs his illness like the logistics projects he used to manage: visits sixty days out, a one-page summary attached to each, and a map of eight clinicians in one spreadsheet. His energy decides what he cancels.',
  traits: ['long COVID', 'eight different clinicians', 'books two months ahead', 'long notes to the office', 'cancels on bad days', 'some care he pays for himself'],
  people: 'me Yusuf Karagoz 1982-04-08 m ; allergies ; records ; glasses ; meds "Metoprolol 25 mg, salt tablets." ; meds "2026-02-24" "Metoprolol 25 mg, salt tablets, low-dose naltrexone."',
  plans: 'me cigna 2017-01-01',
  care: `
    doc internist
    heart cardiologist
    lungs pulm
    brain neuro
    pace physiatrist
    herbs naturopath sp
    sleepy sleep
    mind therapist
    gut gi`,
  habit: {hours: [6, 9], lead: [40, 65], when: 'lunch', contact: 'Email', pharmacy: 'Delivery only, please.', answers: 1, read: 0.98, reviewDays: [2, 8]},
  log: `
    250127 me doc new-patient-visit b14 n:"I am sending a one-page summary. I can sit for about 30 minutes." "Ill since COVID in July 2024. Exhausted after small efforts."
    250317 me heart palpitations n:"One-page summary sent." "Heart goes from 70 to 140 when I stand up."
    250407 me lungs shortness-of-breath n:"One-page summary sent." "Air hunger after climbing stairs."
    250421 me heart follow-up-visit "Going over two weeks with the monitor."
    250512 me brain memory-concerns "I lose words. I used to run meetings."
    250616 me pace chronic-pain "Learning to pace. My limit is 2,000 steps."
    250714 me pace follow-up-visit x1d:other "Step log."
    250811 me pace follow-up-visit "Step log."
    250908 me herbs naturopathic-visit "What of all this is worth taking."
    251006 me herbs follow-up-visit "Down from nine supplements to two."
    251020 me sleepy trouble-sleeping "Ten hours of sleep and none of the rest."
    251117 me mind life-changes "Grieving a job and a body."
    251201/28x3 me mind follow-up-visit "Second session." "Holidays with a chair by the wall." "Applied for part-time work."
    260126 me heart follow-up-visit "One year, heart rate log attached." n:"Log attached to my message."
    260224 me doc follow-up-visit "Trying one new medicine."
    * 5/5/5 "Read my page before I came in. That saved me twenty minutes of breath."
    260330 me pace follow-up-visit x1d:other "3,000 steps."
    260427 me pace follow-up-visit "3,500 steps."
    260615 me gut stomach-pain "Cramps after most meals."
    260727 me gut follow-up-visit "Food list from six weeks."
    260914 me brain follow-up-visit "Words are coming back."
    261102 me heart follow-up-visit "Every nine months now."
    261207 me doc annual-physical "Yearly summary, half a page this time."
    270125 me pace follow-up-visit b60 "5,000 steps."
    270222 me mind follow-up-visit b68 "Part-time job, month three."`
},
{
  id: 'travis-mulcahy', zip: '85050', town: 'Phoenix', street: '21506 N Firewheel Notch Trl', area: '480', since: '2025-01-03 12:15',
  about: 'Travis (39) is a firefighter with a 48-hour shift pattern; Ingrid (37) is a dental hygienist who nags him about teeth. His department wants a lung test and a physical each year, and a ceiling that fell on him in July 2025 cost him a knee.',
  traits: ['firefighter shift pattern', 'yearly department physical', 'work injury', 'knee surgery', 'hearing test for work', 'wife hides the reminders on the fridge'],
  people: `
    me Travis Mulcahy 1987-12-14 m ; dental "Within 6 months" ; meds "2025-09-01" "Ibuprofen 600 mg."
    ing Ingrid Mulcahy 1989-11-20 f spouse ; contacts ; dental "Within 6 months" ; meds "2026-04-28" "Prenatal vitamin." ; lmp "March 2, 2026"`,
  plans: 'me blue 2014-01-01 ; ing blue 2016-06-01 ; me dental 2014-01-01 ; ing dental 2016-06-01',
  care: `
    doc family m
    lungs pulm
    ears audiologist
    knee ortho
    scan mri
    rehab pt
    mind therapist
    ob obgyn f
    teeth dentist
    hurt sports`,
  habit: {hours: [12, 15], lead: [5, 16], when: 'any', contact: 'Text message', answers: 0.3, read: 0.76, reviewDays: [1, 5]},
  log: `
    250121 me doc work-physical "Yearly form for the department."
    250128 me lungs breathing-test "Yearly test for the mask."
    250218 me ears hearing-test "Yearly test, sirens."
    250715 me hurt knee-pain b1 "Part of a ceiling came down on my left knee Sunday night."
    250722 me scan mri-scan "Left knee."
    250729 me knee sports-injury "Left knee, meniscus." a:"Knee"
    250902 me knee follow-up-visit "Ten days after surgery on the left knee."
    250909 me rehab rehab-after-surgery "Left knee, back to ladders by November."
    250916/6x7 me rehab follow-up-visit "Knee." "Knee, stairs." "Knee, squats." "Knee, vest on." "Knee, vest and hose." "Ladder." "Ladder with the vest."
    * 5/5/5 @7 "Boxes, stairs, a hose bag. I can do my job again."
    251104 me knee follow-up-visit "Cleared for duty or not."
    260120 me doc work-physical "Yearly form for the department."
    260127 me lungs breathing-test "Yearly test for the mask."
    260217 me ears hearing-test "Yearly test, sirens."
    260310 me mind trauma "A call in February I keep hearing."
    260324/14x3 me mind follow-up-visit "Second session." "Slept through a shift." "Telling the crew that I come here."
    260428 ing ob first-pregnancy-visit "About eight weeks."
    260526/28x4 ing ob prenatal-care "12 weeks." "16 weeks." "20 weeks." "24 weeks."
    260922 ing ob follow-up-visit "28 weeks, sugar test."
    261013 ing ob prenatal-care "32 weeks."
    261110 ing ob prenatal-care "36 weeks."
    261124/7x2 ing ob prenatal-care "38 weeks." "39 weeks."
    270119 me doc work-physical b40 "Yearly form for the department."
    270121 ing ob follow-up-visit b20 "Six weeks after the birth."`
},
{
  id: 'shoshana-feldbaum', zip: '85254', town: 'Phoenix', street: '6137 E Desertquill Pl', area: '480', since: '2025-05-06 17:05',
  about: 'Shoshana (35) went from "your labs are normal" to a diagnosis of polycystic ovaries in the summer of 2025. An accountant, she never books between January and April 15, and everything she wants to know is on a numbered list.',
  traits: ['polycystic ovary syndrome', 'accountant, no visits in tax season', 'numbered questions', 'egg freezing', 'weight and sugar', 'second opinion'],
  people: 'me Shoshana Feldbaum 1991-06-30 f ; glasses ; allergies ; dental "Within 6 months" ; meds "2025-08-05" "Metformin 500 mg twice a day." ; meds "2026-05-12" "Metformin 1000 mg twice a day, spironolactone 50 mg."',
  plans: 'me aetna 2020-01-01 ; me dental2 2020-01-01',
  care: `
    lady gyn f
    second gyn f
    gland endocrinologist
    eggs fertility sp
    food dietitian
    skin derm f
    doc internist f
    teeth dentist
    talk therapist f`,
  habit: {hours: [17, 18], lead: [9, 24], when: 'late', contact: 'Email', answers: 0.85, read: 0.97, reviewDays: [0, 3]},
  log: `
    250520 me lady period-problems "1. Cycles of 60 days. 2. Hair on my chin. 3. Tired."
    250617 me lady follow-up-visit "1. What is normal for me? 2. What next?"
    250708 me second period-problems "Second opinion. 1. Could it be PCOS? 2. Which tests?"
    * 5/5/5 "I brought eleven questions and left with eleven answers."
    250805 me gland weight-management "1. Sugar. 2. Weight. 3. Which first?"
    250819 me food nutrition-counseling "1. Lunch at a desk. 2. Snacks at ten at night."
    250909/21x2 me food follow-up-visit "1. Lunch solved. 2. Snacks not." "1. Snacks solved."
    251014 me second follow-up-visit "1. First cycle under 40 days."
    251104 me gland follow-up-visit "Three months of metformin."
    251118 me teeth dental-cleaning "Six-month cleaning."
    251209 me doc annual-physical "Everything before January. After that I disappear until April 15."
    260421 me gland follow-up-visit "Tax season is over. 1. Labs. 2. Dose."
    260512 me skin acne "1. Jaw. 2. The chin hair." a:"Jaw and chin"
    260602 me teeth dental-cleaning x2d:conflict "Six-month cleaning."
    260616 me teeth dental-cleaning "Six-month cleaning."
    260630 me eggs egg-freezing "I am 35 today. 1. Odds. 2. Cost. 3. Timing."
    260721 me eggs follow-up-visit "1. Test results. 2. A calendar."
    260915 me eggs follow-up-visit "Ready to start in October."
    261013 me eggs follow-up-visit "Before the retrieval."
    261103 me eggs follow-up-visit "Numbers after the retrieval."
    261117 me second well-woman-exam "Yearly exam."
    261208 me doc annual-physical "Everything before January, again."
    261222 me gland follow-up-visit b20 open "1. Labs. 2. Can the dose go down?"
    270420 me teeth dental-cleaning b122 "Six-month cleaning, after tax season."`
}
];
