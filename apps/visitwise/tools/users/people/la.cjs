'use strict';
// Los Angeles: ten households beside the default one (people/default.cjs).
module.exports = [
{
  id: 'dashiell-brandt', zip: '90026', town: 'Los Angeles', street: '1846 Foxtail Hollow Ter', area: '323', since: '2025-01-24 23:05',
  about: 'Dashiell (41) writes for television. An ADHD diagnosis in the spring of 2025, then the show ended and with it the guild\'s insurance: two months of paying himself, a marketplace plan from September, and the guild plan back in July 2026.',
  traits: ['three plan changes', 'gap without insurance', 'video therapy', 'medicine checks every two or three months', 'late-night booking'],
  people: 'me Dashiell Brandt 1985-05-13 m ; glasses ; dental "Within 6 months" ; therapy ; meds "2025-04-22" "Methylphenidate ER 18 mg." ; meds "2025-06-10" "Methylphenidate ER 36 mg." ; meds "2026-03-04" "Methylphenidate ER 36 mg, sertraline 50 mg."',
  plans: 'me cigna 2022-07-01..2025-06-30 ; me dental3 2022-07-01..2025-06-30',
  care: `
    mind psychiatrist video takes=cigna
    talk therapist video sp
    doc internist takes=cigna,market2
    teeth dentist takes=dental3
    neck chiro sp
    skin derm takes=cigna`,
  habit: {hours: [22, 22], lead: [3, 12], when: 'pm', contact: 'Email', answers: 0.5, read: 0.6, reviewDays: [0, 4]},
  log: `
    250204 me doc trouble-sleeping "Four hours a night during the writers' room."
    250304 me talk individual-therapy v "Everything is due and I am cleaning the oven."
    250318/14x4 me talk follow-up-visit v "Lists that do not work." "The therapist asked if anyone ever tested me for ADHD." "Waiting for the evaluation." "After the evaluation."
    250408 me mind adhd-evaluation b20 "Never finished a school year without a crisis. My therapist suggested the test."
    250422 me mind follow-up-visit v "Results and a first prescription."
    250610 me mind medication-check v "Seven weeks on the first dose."
    * 5/5/5 "Forty years of excuses explained in one hour."
    250617 me teeth dental-cleaning "Cleaning while I still have insurance."
    250715 me talk follow-up-visit v x1d:cost "Between shows."
    250812 me mind medication-check v sp "Need the refill, paying myself this time."
    = 250826 plan me market2 2025-09-01
    251007 me doc blood-pressure "New insurance. Heart rate check because of the ADHD medicine."
    251118 me mind medication-check v sp "Three-month check, paying myself."
    260113 me neck neck-pain "Neck and right arm after a week at the kitchen table."
    260120/7x3 me neck follow-up-visit "Neck." "Neck, can turn left again." "Neck, last one."
    260304 me mind follow-up-visit v sp "Low since New Year, not just tired."
    260408 me mind medication-check v sp "Five weeks on the new one."
    = 260622 plan me cigna 2026-07-01
    = 260622 plan me dental3 2026-07-01
    260714 me mind medication-check v "Back on a show, back on the old plan."
    260728/28x3 me talk follow-up-visit v "Starting again after a year." "Writers' room, round two." "Saying no to a second job."
    260917 me teeth dental-cleaning "Cleaning, a year late."
    261103 me mind medication-check v mv2d>261110 "Three-month check."
    261216 me skin rash b2 "Itchy patches on both elbows." a:"Both elbows"
    270112 me talk follow-up-visit v b26 "First one of the year."
    270209 me mind medication-check v b55 "Three-month check."`
},
{
  id: 'rosaura-meza', zip: '90033', town: 'Los Angeles', street: '2418 Marigold Quarry St', area: '213', since: '2025-02-02 06:25', language: 'Spanish',
  about: 'Rosaura (35) has Medi-Cal for herself and three children: Emiliano (13), Citlali (8) and Bruno, who turned two in March 2026. Bruno\'s checkups are the backbone; her own gallbladder waited until the stomach pain could not.',
  traits: ['mother of three', 'Medi-Cal', 'Spanish interpreter', 'toddler checkups', 'Saturday visits when possible', 'surgery in 2026'],
  people: `
    me Rosaura Meza 1991-09-08 f ; interpreter Spanish ; meds "2026-02-12" "Omeprazole 20 mg."
    emi Emiliano Meza 2013-06-30 m child
    cit Citlali Meza 2018-10-17 f child ; allergies
    bru Bruno Meza 2024-03-18 m child`,
  plans: 'me medicaid 2023-01-01 ; emi medicaid 2023-01-01 ; cit medicaid 2023-01-01 ; bru medicaid 2024-03-18',
  care: `
    kids pediatrician
    doc family f
    belly gi
    cut surgeon
    eyes optometrist
    skin derm`,
  habit: {hours: [6, 7], lead: [6, 18], when: 'sat', contact: 'Text message', pharmacy: 'The one across from the clinic on First Street.', answers: 0.4, read: 0.75, reviewDays: [2, 9]},
  log: `
    250322 bru kids 12-month-well-baby-checkup "One year old, first steps last week."
    250322 cit kids well-child-checkup next "Yearly checkup."
    250419 bru kids child-with-fever b1 any "Fever of 102 for two days, not eating."
    250621 bru kids 15-month-well-baby-checkup "15 months."
    250802 emi kids sports-physical "Soccer form for middle school."
    250920 bru kids 18-month-well-baby-checkup "18 months, says six words."
    * 5/5/3 "Busy Saturday, but every one of my questions got an answer in the end."
    251011 bru kids flu-shot "Flu shots for three."
    251011 cit kids flu-shot next "Flu shot."
    251011 emi kids flu-shot next "Flu shot."
    251122 cit eyes eye-exam "Headaches after reading."
    260113 me doc stomach-pain pm "Pain under the ribs on the right after dinner, three times this month."
    260212 me belly stomach-pain any b16 "Sent by my doctor. Pain after greasy food."
    260303 me cut gallbladder-problems any "The scan showed stones."
    260321 bru kids 24-month-well-baby-checkup "Two years old."
    260321 cit kids well-child-checkup next "Yearly checkup."
    260407 me cut post-surgery-check any "Ten days after the gallbladder operation."
    * 5/5/5 "They explained it twice, slowly, and drew where the four small cuts would be."
    260509 emi kids pediatric-acne x4d:conflict "Pimples on the forehead and back."
    260613 emi kids pediatric-acne "Pimples on the forehead and back."
    260801 emi kids sports-physical "Soccer form."
    260912 emi skin acne any "The cream did not help." a:"Forehead, chest and back"
    260919 bru kids 30-month-well-baby-checkup "Two and a half, talks all day."
    261010 bru kids flu-shot "Flu shots for three."
    261010 cit kids flu-shot next "Flu shot."
    261010 emi kids flu-shot next x3d:conflict "Flu shot."
    261107 emi kids flu-shot "Flu shot."
    261121 me doc annual-physical "Yearly physical, first one since Bruno was born."
    270116 emi skin follow-up-visit any b34 "Three months on the new cream." a:"Forehead, chest and back"`
},
{
  id: 'myungsook-bang', zip: '90005', town: 'Los Angeles', street: '3377 W Persimmon Notch Dr Apt 410', area: '213', since: '2025-01-13 08:05', language: 'Korean',
  about: 'Myungsook (71) sings in a church choir and keeps her appointments to the minute. Thin bones, a wrist broken in the spring of 2025, acupuncture through the winter, and a hearing test her choir director asked for.',
  traits: ['retired', 'lives alone', 'Korean interpreter', 'Original Medicare', 'acupuncture in series, paid by herself', 'never late, never cancels'],
  people: 'me Myungsook Bang 1955-03-26 f ; interpreter Korean ; glasses ; dental "Within 6 months" ; meds "Calcium and vitamin D." ; meds "2025-06-03" "Alendronate 70 mg once a week, calcium and vitamin D."',
  plans: 'me medicare 2020-03-01',
  care: `
    doc internist
    bones rheum
    wrist hand
    rehab pt
    needles acupuncture sp
    ears audiologist
    eyes ophthalmologist
    teeth dentist sp`,
  habit: {hours: [7, 8], lead: [10, 21], when: 'am', contact: 'Phone call', answers: 0.65, read: 1, reviewDays: [1, 3]},
  log: `
    250127 me doc annual-physical "Yearly visit."
    250310 me teeth dental-cleaning "Cleaning, twice a year."
    250422 me wrist hand-or-wrist-pain b1 any "I slipped at the church door and landed on my left hand yesterday."
    250429 me wrist follow-up-visit "One week in the splint."
    250603 me bones osteoporosis "The wrist doctor says a small fall should not break a bone."
    250610 me rehab pt-evaluation "Left wrist, stiff after six weeks in the cast."
    250617/7x4 me rehab follow-up-visit "Wrist, second visit." "Can turn a key." "Can hold the hymn book." "Last visit."
    250909 me teeth dental-cleaning "Cleaning, twice a year."
    251006 me doc flu-shot "Flu shot."
    251104 me needles acupuncture-session "Shoulders and sleep."
    251111/7x5 me needles acupuncture-session once "Second of six." "Third of six." "Fourth of six." "Fifth of six." "Last of six."
    * 5/5/5 "I sleep until five now instead of three."
    260126 me doc annual-physical "Yearly visit."
    260309 me teeth dental-cleaning "Cleaning, twice a year."
    260406 me ears hearing-test "The choir director says I come in late."
    260518 me eyes eye-exam "Yearly eye exam."
    260602 me bones follow-up-visit "One year on the weekly pill."
    260908 me teeth dental-cleaning "Cleaning, twice a year."
    261005 me doc flu-shot "Flu shot."
    261102 me needles acupuncture-session "Winter sessions again."
    261109/7x3 me needles acupuncture-session once "Second of four." "Third of four." "Last of four."
    270125 me doc annual-physical b45 "Yearly visit."`
},
{
  id: 'armen-vardanyan', zip: '91205', town: 'Glendale', street: '716 Pomegranate Hollow Ct', area: '818', since: '2025-04-03 13:45', language: 'Armenian',
  about: 'Armen (52) drives his father Hrant (82) to everything. Hrant\'s heart failure was found in April 2025 after a night in the hospital; since then a weight chart hangs in the kitchen and somebody sees him every four to six weeks.',
  traits: ['son caring for his father', 'heart failure', 'visits every four to six weeks', 'Medicare Advantage', 'Armenian-speaking household', 'a practice-side move'],
  people: `
    me Armen Vardanyan 1974-07-15 m ; meds "Atorvastatin 40 mg."
    dad Hrant Vardanyan 1944-11-03 m parent ; interpreter Armenian ; glasses ; allergies ; meds "Furosemide 40 mg, sacubitril-valsartan, metoprolol 50 mg, apixaban." ; meds "2026-05-05" "Furosemide 40 mg twice a day, sacubitril-valsartan, metoprolol 50 mg, apixaban, dapagliflozin 10 mg."`,
  plans: 'me blue 2019-01-01 ; dad advantage 2020-01-01',
  care: `
    heart cardiologist group
    kidneys kidney
    lungs pulm
    doc family
    mine internist
    legs vein
    food dietitian`,
  habit: {hours: [12, 14], lead: [8, 26], when: 'am', contact: 'Phone call', pharmacy: 'The pharmacy at the corner of our street, they deliver.', answers: 0.7, read: 0.95, reviewDays: [1, 5]},
  log: `
    250410 dad heart heart-failure-care b5 "Three days out of the hospital. He weighs himself every morning now." n:"I drive him and I translate. Please give the instructions to both of us."
    250424 dad heart follow-up-visit "Two weeks later, down four pounds."
    250501 dad doc new-patient-visit "He needs a family doctor closer to my house."
    250522 dad heart follow-up-visit "Monthly check."
    250612 dad kidneys high-creatinine "The heart doctor saw a high number in the kidney test."
    250626 dad heart follow-up-visit "Monthly check, ankles are thinner."
    = 250627 save heart
    250717 dad food nutrition-counseling "Less salt. My mother cooked with salt for fifty years."
    250814 dad heart follow-up-visit "Six-week check."
    250911 dad kidneys follow-up-visit "Kidney test again."
    251002 dad doc flu-shot "Flu shot."
    251009 dad heart follow-up-visit pm3d>251016 "Six-week check."
    251120 dad lungs shortness-of-breath b2 any "Out of breath after ten steps."
    251211 dad heart follow-up-visit "Six-week check."
    260115 me mine annual-physical eve "My father is 81. I should look after my own heart."
    260122 dad heart follow-up-visit "Six-week check."
    260305 dad heart follow-up-visit x1d:other "Six-week check."
    260312 dad heart follow-up-visit "Six-week check after the cold."
    * 5/5/5 "He came in worried and left arguing about soccer."
    260402 dad kidneys follow-up-visit "Half-year kidney test."
    260505 dad heart follow-up-visit b1 any "Four pounds in three days."
    260519 dad heart follow-up-visit b10 "Two weeks on the higher dose."
    260616 dad legs varicose-veins "Knotted veins on both legs, heavy by the evening."
    260730 dad heart follow-up-visit "Six-week check."
    260910 dad heart follow-up-visit "Six-week check."
    261001 dad doc flu-shot "Flu shot."
    261022 dad heart follow-up-visit "Six-week check."
    261203 dad heart follow-up-visit "Six-week check."
    270114 dad heart follow-up-visit b36 "Six-week check."
    270121 me mine annual-physical eve b30 "Yearly physical."
    270204 dad kidneys follow-up-visit b50 "Kidney test."`
},
{
  id: 'cody-fenwick', zip: '90291', town: 'Los Angeles', street: '27 Driftglass Ave Unit B', area: '424', since: '2025-03-17 05:50',
  about: 'Cody (47) frames houses and surfs before work. Left shoulder surgery in September 2025 kept him off both for months. He has no regular doctor, shows up at seven in the morning, and wrote more reviews than anyone expected.',
  traits: ['self-employed', 'marketplace plan', 'shoulder surgery and long rehab', 'skin checks', 'no regular doctor', 'writes reviews', 'first thing in the morning'],
  people: 'me Cody Fenwick 1979-10-20 m ; dental "More than a year ago" ; referral ; meds "Ibuprofen 600 mg most days."',
  plans: 'me market2 2024-01-01',
  care: `
    joint ortho m
    scan mri
    rehab pt
    skin derm
    ears ent
    stitch urgent
    teeth dentist sp`,
  habit: {hours: [6, 6], lead: [3, 14], when: 'early', contact: 'Text message', answers: 0.2, read: 0.85, reviewDays: [0, 2]},
  log: `
    250325 me skin skin-check "Thirty years in the sun, never checked." a:"Everywhere, nose and shoulders first"
    * 5/5/5 "Ten minutes, one thing frozen off, told to buy a hat. Bought a hat."
    250508 me stitch cuts-and-stitches b0 any "Cut the back of my hand on flashing."
    250624 me joint shoulder-pain "Left shoulder, cannot lift a sheet of plywood."
    250708 me scan mri-scan "Left shoulder, ordered after the first visit."
    250715 me joint follow-up-visit "Going over the scan."
    * 5/4/4 "Showed me the tear on the screen and let me decide."
    250902 me joint follow-up-visit "Last questions before the surgery on September 11."
    250923 me joint follow-up-visit "Twelve days after surgery, stitches out."
    250930 me rehab rehab-after-surgery "Left rotator cuff repair, sling for four more weeks."
    251007/7x5 me rehab follow-up-visit once "Week two." "Week three." "Week four." "Sling is off." "Reaching to the first shelf."
    251118/14x4 me rehab follow-up-visit "Every other week now." "Light tools allowed." "Reaching overhead." "Pushing up off the floor."
    * 5/5/5 @4 "Surfed on day 140. Small waves, big grin."
    = 260114 save rehab joint
    260324 me skin skin-check "One year later." a:"Everywhere"
    260414 me teeth toothache "Bottom right, only with cold beer."
    260616 me ears hearing-loss "Water stays in the right ear for days."
    260630 me ears follow-up-visit x9h:conflict "Right ear."
    260714 me ears follow-up-visit "Right ear."
    260922 me joint follow-up-visit "One year after surgery."
    261110 me stitch minor-injury b0 any "Nail through the boot."
    261222 me skin changing-mole b5 "New dark spot by the left ear." a:"Left side of the face"`
},
{
  id: 'talia-rosengarten', zip: '91436', town: 'Encino', street: '16802 Finchorchard Way', area: '818', since: '2025-01-09 14:20',
  about: 'Talia (36) and Micah (39) have twins, Ezra and Noa, born in August 2024. Everything happens twice: checkups back to back, ear infections a week apart, and speech therapy for Ezra from the summer of 2026.',
  traits: ['twins', 'two appointments one after the other', 'ear infections', 'speech therapy', 'both parents work', 'naptime decides the hour'],
  people: `
    me Talia Rosengarten 1990-04-18 f ; dental "6 to 12 months ago" ; contacts
    mic Micah Rosengarten 1987-02-27 m spouse ; allergies ; dental "Within 6 months"
    ezra Ezra Rosengarten 2024-08-20 m child
    noa Noa Rosengarten 2024-08-20 f child`,
  plans: `me blue 2020-01-01 ; mic blue 2020-01-01 ; ezra blue 2024-08-20 ; noa blue 2024-08-20 ; me dental 2020-01-01 ; mic dental 2020-01-01`,
  care: `
    kids pediatrician f
    ears kidsent
    speech speech
    hear audiologist
    lady obgyn f
    doc internist m
    teeth dentist`,
  habit: {hours: [13, 14], lead: [4, 22], when: 'am', contact: 'Text message', pharmacy: 'The drive-through on the boulevard.', answers: 0.6, read: 0.88, reviewDays: [1, 6]},
  log: `
    250225 ezra kids 6-month-well-baby-checkup "Six months."
    250225 noa kids 6-month-well-baby-checkup next "Six months."
    250318 noa kids ear-pain b0 any "Up all night, pulling the left ear."
    250325 ezra kids ear-pain b0 any "His turn. Fever and the right ear."
    250527 ezra kids 9-month-well-baby-checkup "Nine months, crawling."
    250527 noa kids 9-month-well-baby-checkup next "Nine months, crawling faster."
    * 5/5/4 "Two babies, two car seats, and still time for my list."
    250710 me lady well-woman-exam "Yearly exam, first one since the birth."
    250826 ezra kids 12-month-well-baby-checkup "One year."
    250826 noa kids 12-month-well-baby-checkup next "One year."
    251014 noa kids ear-pain b1 any "Third one since spring."
    251111 noa ears ear-infection "Fourth ear infection in a year."
    251125 noa kids 15-month-well-baby-checkup "15 months."
    251125 ezra kids 15-month-well-baby-checkup next "15 months."
    260120 noa ears follow-up-visit mv1d>260127 "Two weeks after the tubes went in."
    260224 ezra kids 18-month-well-baby-checkup "18 months."
    260224 noa kids 18-month-well-baby-checkup next "18 months."
    260331 mic doc annual-physical eve "First physical as a father."
    260602 ezra hear hearing-test "His sister talks, he points. Ruling out hearing first."
    260616 ezra speech speech-evaluation "Fewer than ten words at 22 months."
    260623/14x5 ezra speech speech-therapy "Snack words." "Bath words." "Two words together, once." "Animal sounds." "Says his sister's name."
    * 5/5/5 @5 "He said juice. Then he said more juice. We cried in the parking lot."
    260825 ezra kids 24-month-well-baby-checkup "Two years."
    260825 noa kids 24-month-well-baby-checkup next "Two years."
    = 260901 save kids speech
    261013 me teeth dental-cleaning x2d:conflict "Cleaning."
    261027 ezra kids flu-shot "Flu shot."
    261027 noa kids flu-shot next "Flu shot."
    270112 ezra speech speech-therapy b28 "Sentences of three words."
    270223 ezra kids 30-month-well-baby-checkup b70 "Two and a half."
    270223 noa kids 30-month-well-baby-checkup next "Two and a half."`
},
{
  id: 'jordan-oyelaran', zip: '90007', town: 'Los Angeles', street: '1029 W Brightquill Row Apt 12', area: '323', since: '2025-08-28 16:35',
  about: 'Jordan (20) plays midfield for her university. The account starts with a preseason physical in August 2025; in October her knee went, and the next year is counted in physical therapy visits, two a week at first.',
  traits: ['college athlete', 'knee surgery and a year of rehab', 'joined in August 2025', 'student plan', 'around practice and classes', 'sports psychologist'],
  people: 'me Jordan Oyelaran 2006-03-11 f ; contacts ; meds "2025-11-20" "Naproxen for the first two weeks." ; meds "2026-01-01" "Vitamin D."',
  plans: 'me student 2025-08-01',
  care: `
    team sports f
    knee ortho
    scan mri
    rehab pt group
    head psychologist f
    food dietitian
    eyes optometrist`,
  habit: {hours: [16, 19], lead: [1, 6], when: 'am', contact: 'Text message', answers: 0.3, read: 0.5, reviewDays: [0, 7]},
  log: `
    250904 me eyes contact-lens-fitting "Contacts that stay in when I head the ball."
    251021 me team knee-pain b1 any "Planted my right foot on Saturday and heard a pop."
    251023 me scan mri-scan b1 any "Right knee."
    251028 me knee sports-injury b3 "Right ACL is torn."
    251125 me knee follow-up-visit "Twelve days after the right ACL surgery."
    251202 me rehab rehab-after-surgery "Right ACL, week three."
    251205/3x5 me rehab follow-up-visit "Bend is at 90." "Walking without crutches." "Stationary bike." "Finals week, came anyway." "Last one before going home."
    260113/7x6 me rehab follow-up-visit "Back on campus." "Leg press." "Single-leg squats." "Balance board." "Three months, first jog." "Jogging without limping."
    * 5/5/5 @5 "Jogged today. Four laps. I counted every one."
    = 260218 save rehab
    260224 me head stress "The team plays and I hold the water bottles."
    260310/14x3 me head follow-up-visit "Second visit." "Made a plan for match days." "Went to training and did not cry."
    260512 me knee follow-up-visit "Six months, strength test."
    260818 me rehab knee-pain "Ladder drills hurt a little."
    260915 me team return-to-sport "Ten months, can I train with contact."
    261110 me knee follow-up-visit "One year."
    261215 me team follow-up-visit x6h:conflict "Check before the winter break."
    270113 me team follow-up-visit b26 "Check before the spring season."`
},
{
  id: 'odalys-quintanar', zip: '90045', town: 'Los Angeles', street: '545 Sandverbena Hollow Pl Apt 304', area: '424', since: '2025-01-28 15:15',
  about: 'Odalys (39) teaches fourth grade and has had lupus for eleven years. Four rheumatology visits a year, kidneys and eyes checked because of it, all after three o\'clock or in school breaks. When a flare comes she books for the next day.',
  traits: ['teacher', 'lupus', 'quarterly specialist visits', 'after-school hours', 'eye exams because of a medicine', 'updates her intake answers before visits'],
  people: 'me Odalys Quintanar 1987-01-16 f ; allergies ; glasses ; records ; dental "Within 6 months" ; meds "Hydroxychloroquine 400 mg, prednisone 5 mg." ; meds "2026-04-16" "Hydroxychloroquine 400 mg, prednisone 5 mg, mycophenolate 500 mg twice a day."',
  plans: 'me hmo 2021-08-01 ; me dental4 2021-08-01 ; me vision 2021-08-01',
  care: `
    rheum rheum f
    kidneys kidney
    eyes ophthalmologist
    skin derm f
    doc family f
    teeth dentist
    gyn gyn f
    ob mfm`,
  habit: {hours: [15, 17], lead: [12, 30], when: 'late', contact: 'Email', pharmacy: 'Mail order, 90 days at a time.', answers: 0.85, read: 0.98, reviewDays: [2, 4]},
  log: `
    250213 me rheum lupus "New to this office after my doctor moved. Joints are quiet right now." n:"I sent eleven years of records by mail."
    250401 me teeth dental-cleaning any "Cleaning in spring break."
    250515 me rheum follow-up-visit upd2:"Three-month visit. New: mouth sores since last week." "Three-month visit."
    250619 me eyes eye-exam any "Yearly exam because of hydroxychloroquine."
    250708 me gyn well-woman-exam any "Yearly exam in the summer break."
    250814 me rheum follow-up-visit "Three-month visit before school starts."
    251002 me skin rash b1 any "Red cheeks after field day." a:"Face and forearms"
    251009 me doc flu-shot "Flu shot."
    251113 me rheum follow-up-visit "Three-month visit."
    * 5/5/4 "I bring a list, we go through the list. Simple and it works."
    251230 me teeth dental-cleaning any "Cleaning in winter break."
    260212 me rheum follow-up-visit "Three-month visit, tired since January."
    260219 me kidneys kidney-disease "Protein in the last urine test."
    260326 me rheum follow-up-visit b1 any "Knees and hands swollen since Tuesday."
    260416 me rheum follow-up-visit "Starting the new medicine."
    260528 me kidneys follow-up-visit "Six weeks on the new medicine."
    260618 me eyes eye-exam any "Yearly exam because of hydroxychloroquine."
    260707 me gyn well-woman-exam any "Yearly exam in the summer break."
    260716 me rheum follow-up-visit "Three-month visit."
    260825 me kidneys follow-up-visit "Protein is going down."
    261008 me doc flu-shot "Flu shot."
    261015 me rheum follow-up-visit mv2d>261022 "Three-month visit."
    261124 me kidneys follow-up-visit any "Three-month kidney check."
    261229 me teeth dental-cleaning any b40 "Cleaning in winter break."
    270121 me rheum follow-up-visit b60 "Three-month visit."`
},
{
  id: 'shirin-daneshvar', zip: '90024', town: 'Los Angeles', street: '10960 Cypressquill Ave Apt 1102', area: '310', since: '2025-02-20 11:10', language: 'Farsi',
  about: 'Shirin (66) and Kamran (71) retired within a year of each other and are fixing what work left no time for: his implants, her knees and cataract, vaccines for a long trip. She turned 65 in October 2025 and moved from her employer\'s plan to Medicare.',
  traits: ['turned 65 and moved to Medicare', 'retired couple', 'Farsi-speaking household', 'dental implants', 'travel vaccines', 'one phone, two calendars'],
  people: `
    me Shirin Daneshvar 1960-10-09 f ; interpreter Farsi ; glasses ; dental "6 to 12 months ago" ; meds "Levothyroxine 100 mcg."
    kam Kamran Daneshvar 1955-06-01 m spouse ; interpreter Farsi ; diabetes ; dental "More than a year ago" ; meds "Metformin 1000 mg twice a day, rosuvastatin 10 mg."`,
  plans: 'me aetna 2015-01-01 ; kam medicare 2020-06-01 ; me dental 2015-01-01 ; kam dental 2020-06-01',
  care: `
    doc internist f
    docK internist m
    teeth dentist
    implant oralsurgeon
    knees ortho
    eyes ophthalmologist
    sugar endocrinologist
    trip travel sp`,
  habit: {hours: [10, 12], lead: [7, 28], when: 'any', contact: 'Phone call', answers: 0.55, read: 0.9, reviewDays: [2, 12]},
  log: `
    250311 kam teeth broken-tooth "A bridge from 1998 came loose."
    250401 kam implant dental-implant-consultation "Two implants instead of the old bridge."
    250429 kam implant follow-up-visit "First implant."
    250527 kam implant follow-up-visit "Second implant."
    250612 kam sugar diabetes-care "A1C is 7.4."
    250805 kam implant follow-up-visit x2d:conflict "Healing check."
    250819 kam implant follow-up-visit "Healing check."
    * 5/5/5 "No pain to speak of. I ate kebab in week three."
    = 250925 plan me medicare 2025-10-01
    251016 me doc new-patient-visit "I have Medicare since this month and would like to start fresh."
    251030 me knees knee-pain "Both knees, worse on the stairs down."
    251120 kam docK flu-shot "Flu shot."
    251120 me doc flu-shot "Flu shot."
    260122 me knees joint-swelling "Left knee after a long walk."
    260219 me eyes cataract-consultation "Headlights have rings around them."
    260312 kam sugar follow-up-visit "A1C check."
    260326 me eyes follow-up-visit "Measurements for the lens."
    260423 me eyes follow-up-visit "Two weeks after the left eye."
    260514 kam teeth dental-cleaning "Cleaning."
    260514 me teeth dental-cleaning next "Cleaning."
    260604 me trip travel-vaccines "Six weeks in Central Asia in September."
    260604 kam trip travel-vaccines next "Same trip."
    260709 me docK general-consultation x1d:mistake "Yearly visit."
    260716 me doc annual-physical "Yearly visit before the trip."
    261015 kam trip illness-after-travel b1 "Stomach trouble since we landed on Sunday."
    261112 kam docK annual-physical "Yearly visit."
    261203 kam sugar follow-up-visit "A1C check."
    270114 me knees follow-up-visit b35 "Left knee, before deciding about an injection."
    270121 kam teeth dental-cleaning b45 "Cleaning."
    270121 me teeth dental-cleaning next "Cleaning."`
},
{
  id: 'terrell-whitlow', zip: '90301', town: 'Inglewood', street: '822 Magpie Notch Ln', area: '310', since: '2025-05-12 19:00',
  about: 'Terrell (43) has his daughter Imani (15) most of the week. She is on her mother\'s insurance, he is on his; braces, skin and a hard autumn at school are hers, a mask for sleep apnea is his.',
  traits: ['single father', 'teenager on the other parent\'s plan', 'braces', 'sleep apnea', 'after school only', 'started slowly in 2025'],
  people: `
    me Terrell Whitlow 1983-01-29 m ; dental "Not sure" ; meds "2025-12-01" "Amlodipine 5 mg."
    imani Imani Whitlow 2011-09-24 f child ; dental "Within 6 months" ; allergies`,
  plans: 'me uhc 2022-01-01 ; imani aetna 2020-01-01 ; imani dental 2020-01-01',
  care: `
    kid pediatrician f
    braces orthodontist
    skin derm f
    talk kidspsychologist
    sleepy sleep
    doc internist
    mom gyn f`,
  habit: {hours: [18, 20], lead: [5, 19], when: 'late', contact: 'Text message', answers: 0.35, read: 0.8, reviewDays: [0, 5]},
  log: `
    250618 imani kid adolescent-annual-check-up "Yearly checkup before high school."
    250903 imani braces braces-consultation "Two dentists said braces."
    251105 me doc blood-pressure "The machine at the store said 162."
    260107 imani braces follow-up-visit "Braces on."
    260128 me sleepy snoring "My daughter says I stop breathing at night."
    260211 me sleepy sleep-study early "Overnight study, picking up the kit."
    260225 me sleepy follow-up-visit "Result of the study."
    260218 imani braces braces-adjustment "Adjustment."
    260325 me sleepy cpap-follow-up "One month with the mask."
    * 5/5/4 "Went in for snoring, came out with a plan. I dream again."
    260401 imani braces braces-adjustment "Adjustment."
    260415 imani skin acne "Skin on her cheeks since winter." a:"Cheeks and forehead"
    260513 imani braces braces-adjustment "Adjustment, wire is poking."
    260610 imani skin follow-up-visit "Eight weeks on the cream." a:"Cheeks and forehead"
    260624 imani kid adolescent-annual-check-up "Yearly checkup and volleyball form."
    260708 imani braces braces-adjustment "Adjustment."
    260819 imani braces braces-adjustment x1d:conflict "Adjustment."
    260826 imani braces braces-adjustment "Adjustment."
    260923 imani talk anxiety "Stomach aches every Sunday night. New school, no friends yet."
    261007/14x4 imani talk follow-up-visit "Second visit." "Joined the stage crew." "A bad week." "Someone saved her a seat."
    * 5/5/5 @4 "My daughter asked when the next one is. That says it all."
    = 261119 save talk
    261014 imani braces braces-adjustment "Adjustment."
    261111 me doc annual-physical "Yearly physical, pressure is better."
    261209 imani braces braces-adjustment "Adjustment."
    270113 imani talk follow-up-visit b20 "After winter break."
    270127 imani braces braces-adjustment b40 "Adjustment."`
}
];
