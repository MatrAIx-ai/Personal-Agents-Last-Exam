'use strict';
// New York City: ten households. See tools/users/parse.cjs for how to read them.
module.exports = [
{
  id: 'ines-valdovinos', zip: '10027', town: 'New York', street: '611 Quillmere St Apt 5B', area: '646', since: '2025-01-14 22:20',
  about: 'Ines (28) is in the fourth year of a doctorate and rarely plans more than a week ahead. Therapy every other week, migraines since the summer, student insurance that changed insurers in August 2026.',
  traits: ['student', 'books late in the evening', 'therapy every two weeks', 'migraines', 'lives alone'],
  people: `me Ines Valdovinos 1998-03-22 f ; contacts ; dental "More than a year ago" ; meds "2025-09-16" "Sumatriptan 50 mg when a migraine starts." ; meds "2026-02-10" "Sumatriptan 50 mg when needed, topiramate 25 mg at night."`,
  plans: 'me student 2024-08-15 ; me vision2 2024-08-15',
  care: `
    clinic family f
    ther psychologist f
    head neuro
    teeth dentist sp
    eyes optometrist
    skin derm`,
  habit: {hours: [22, 22], lead: [2, 6], when: 'late', contact: 'Text message', pharmacy: 'The one on campus, near the main gate.', answers: 0.35, read: 0.8, reviewDays: [0, 3]},
  log: `
    250121 me clinic new-patient-visit "Need a regular doctor now that the campus clinic only does same-day visits."
    250204 me ther individual-therapy "Trouble starting work, and dreading advisor meetings."
    250218/14x3 me ther follow-up-visit "Second session, brought the week's schedule." "Advisor meeting went better than expected." "Sleeping past noon again."
    = 250220 save ther
    250411 me teeth dental-cleaning "Overdue cleaning, first one in about two years."
    250422 me ther follow-up-visit x3h:conflict "Seminar talk next week."
    250506/14x2 me ther follow-up-visit "After the seminar talk." "Planning the summer without classes."
    250717 me clinic migraines "Third bad headache this month, light hurts."
    250909 me head migraines b21 "Headaches with aura about twice a week since July."
    * 5/5/4 "Got a drawing of what an aura is, and it is on my fridge now."
    250916/14x4 me ther follow-up-visit "Back from the summer." "Qualifying exam nerves." "Exam is in nine days." "Passed. Now what?"
    251014 me clinic flu-shot lunch b0 "Flu shot."
    251104 me head follow-up-visit "Headache diary for eight weeks."
    251202 me ther follow-up-visit miss "End of term."
    260113/28x4 me ther follow-up-visit "Once a month from now on." "Teaching two sections this spring." "A calmer month." "Thinking about leaving the program."
    260210 me head follow-up-visit "Still seven headache days a month."
    260326 me eyes contact-lens-fitting "New contact lenses, the old ones dry out."
    260519 me skin acne "Breaking out along the jaw since spring." a:"Jaw and chin"
    260708 me clinic birth-control mv1d>260714 "Want to talk through options that go with migraine medicine."
    260804 me head follow-up-visit "Down to three headache days a month."
    * 5/5/5 "Short visit, clear plan, and the diary was actually read."
    = 260812 plan me cigna 2026-08-15
    260922/28x3 me ther follow-up-visit "Writing year begins." "Chapter two is late." "Asked for an extension and got it."
    261016 me teeth dental-cleaning "Cleaning, and one molar feels rough."
    261222 me ther follow-up-visit "Before going home for the holidays."
    270112 me head follow-up-visit b26 "Half-year check on the night medicine."`
},
{
  id: 'guorong-shen', zip: '11355', town: 'Flushing', street: '42-318 Peartree Hollow Ave', area: '718', since: '2025-01-08 09:15', language: 'Mandarin',
  about: 'Guorong (77) is a retired tailor and a widower. He keeps a paper calendar, books weeks ahead in the morning and asks for a Mandarin interpreter. Heart, sugar and eyes each have their own doctor; the cataract was done in the spring of 2026.',
  traits: ['retired', 'Original Medicare', 'needs a Mandarin interpreter', 'several specialists', 'books weeks ahead in the morning', 'reads every notice'],
  people: `me Guorong Shen 1949-05-30 m ; interpreter Mandarin ; diabetes ; glasses ; allergies ; dental "More than a year ago" ; colonoscopy ; meds "Metformin 500 mg twice a day, lisinopril 10 mg, atorvastatin 20 mg." ; meds "2025-10-08" "Metformin 1000 mg twice a day, lisinopril 20 mg, atorvastatin 20 mg, baby aspirin."`,
  plans: 'me medicare 2014-05-01',
  care: `
    doctor internist m
    heart cardiologist group
    sugar endocrinologist
    eyes ophthalmologist group
    feet podiatrist
    dent dentist sp solo
    water urologist m`,
  habit: {hours: [8, 10], lead: [18, 40], when: 'am', contact: 'Phone call', pharmacy: 'The one next to the library branch.', answers: 0.8, read: 1, reviewDays: [2, 6]},
  log: `
    250211 me doctor new-patient-visit early "My doctor retired. I have diabetes and high blood pressure. Please have a Mandarin interpreter."
    250304 me heart heart-checkup "Yearly heart check. My father had a heart attack at 70."
    250325 me sugar diabetes-care "A1C was 7.9 in February."
    250415 me eyes diabetic-eye-exam "Yearly eye exam for diabetes. Street signs look foggy at night."
    = 250416 save doctor
    250520 me feet diabetic-foot-care "Check of both feet, toenails are hard to cut."
    250617 me doctor lab-results "Go over the blood and urine tests."
    250708 me sugar follow-up-visit "Three months after the change in diet. I write my sugar every morning."
    250923 me eyes cataract-consultation "Reading the newspaper is hard with the right eye."
    * 5/5/5 "I understood what a cataract is and what comes next. No hurry to decide."
    251008 me sugar follow-up-visit "Morning sugar is still over 150."
    251021 me doctor flu-shot "Flu shot for people over 65."
    251118 me feet diabetic-foot-care "Six-month foot check."
    251209 me heart follow-up-visit "Swollen ankles in the evening."
    260120 me water prostate-check "I get up four times a night."
    260210 me doctor annual-physical "Yearly visit with my list of medicines."
    260224 me eyes follow-up-visit "Measurements before the operation on the right eye."
    260310 me doctor pre-surgery-checkup "The eye clinic asks for a check before the cataract operation on March 24."
    260331 me eyes follow-up-visit "One week after the operation on the right eye."
    260428 me eyes follow-up-visit "One month after the operation, I can read without the lamp."
    260505 me sugar follow-up-visit "A1C check."
    = 260506 save eyes sugar
    260602 me feet diabetic-foot-care "Six-month foot check, new shoes rub the left heel."
    260714 me dent toothache "A back tooth moves and hurts when I chew."
    260728 me dent follow-up-visit x6d:cost "Second visit for the back tooth."
    260818 me heart follow-up-visit "Six-month check, bring the blood pressure book."
    260922 me water follow-up-visit mv7d>261006 "The new pill helps, up twice a night now."
    261013 me doctor flu-shot "Flu shot for people over 65."
    261110 me sugar follow-up-visit "Six-month check."
    261201 me feet diabetic-foot-care "Six-month foot check."
    270112 me heart follow-up-visit b40 "Six-month check."
    270209 me doctor annual-physical b62 open "Yearly visit with my list of medicines."`
},
{
  id: 'tamsin-vance', zip: '11215', town: 'Brooklyn', street: '288 Thornmantle Pl Apt 2', area: '917', since: '2025-03-02 20:05',
  about: 'Tamsin (34) and Desmond (36) had their first child, Juno, on November 6, 2026. A thin 2025 with a cleaning and a checkup, then a pregnancy with a midwife from the first visit to the last week, then a newborn\'s visits.',
  traits: ['first pregnancy', 'baby born November 2026', 'midwife care', 'baby on the father\'s plan', 'partner comes along', 'moves visits rather than canceling them'],
  people: `
    me Tamsin Vance 1992-07-19 f ; dental "6 to 12 months ago" ; meds "2026-02-15" "Prenatal vitamin." ; lmp "February 1, 2026"
    des Desmond Vance 1990-01-30 m spouse ; allergies ; dental "More than a year ago"
    juno Juno Vance 2026-11-06 f child`,
  plans: 'me aetna 2023-06-01 ; des uhc 2022-02-01 ; me dental 2023-06-01 ; des dental2 2022-02-01',
  care: `
    midwife midwife f
    scan mfm
    doc family
    teeth dentist
    teethD dentist
    baby pediatrician
    body massage sp
    rehab pt f`,
  habit: {hours: [20, 21], lead: [9, 25], when: 'any', contact: 'Text message', pharmacy: 'The corner one on the avenue.', answers: 0.55, read: 0.97, reviewDays: [1, 6]},
  log: `
    250415 me teeth dental-cleaning "Cleaning, overdue by a few months."
    250924 des doc annual-physical "First physical in about four years."
    251106 me midwife well-woman-exam "Yearly exam, and we would like to start trying in the new year."
    260319 des teethD dental-cleaning "Cleaning before life gets busy."
    260331 me midwife first-pregnancy-visit b12 "First visit, about eight weeks."
    * 5/5/4 "Long first visit with room for every question on our list, including the silly ones."
    = 260401 save midwife
    260428 me midwife prenatal-care "12 weeks. Nausea is letting up."
    260526 me midwife prenatal-care "16 weeks."
    260618 me scan prenatal-care b30 "20-week scan and measurements."
    260623 me midwife prenatal-care mv2d>260625 "20 weeks, going over the scan."
    260714 me teeth dental-cleaning "Cleaning while pregnant, gums bleed a little."
    260721 me midwife prenatal-care "24 weeks, glucose test."
    260818 me midwife prenatal-care "28 weeks."
    260820 me body prenatal-massage "Lower back, side-lying please."
    260901 me midwife prenatal-care "30 weeks."
    260915 me midwife prenatal-care "32 weeks."
    260922 me midwife birth-plan "Birth plan, Desmond is coming too."
    260929 me midwife prenatal-care mv1d>261001 "34 weeks."
    261013 me midwife prenatal-care "36 weeks."
    261020/7x3 me midwife prenatal-care "37 weeks." "38 weeks." "39 weeks, baby has dropped."
    = 261109 add juno
    = 261109 plan juno uhc 2026-11-06
    261110 juno baby 3-7-day-well-baby-checkup b1 "First checkup, four days old. Feeding every two hours."
    261120 juno baby 2-week-well-baby-checkup b6 "Two weeks old, weight check."
    * 5/5/5 "Two tired parents, one calm half hour."
    261208 juno baby 1-month-well-baby-checkup "One month old."
    261216 me midwife postpartum-visit "Six weeks after the birth."
    270107 juno baby 2-month-well-baby-checkup b24 "Two months old, first round of vaccines."
    270112 me rehab pt-evaluation b20 "Core and pelvic floor after the birth."`
},
{
  id: 'altagracia-brito', zip: '10468', town: 'Bronx', street: '2714 Goldfinch Hollow Ave Apt 6D', area: '347', since: '2025-01-19 17:30', language: 'Spanish',
  about: 'Altagracia (63) is raising two grandchildren, Jayden (11) and Nayeli (6), and asks for Spanish at her own visits. Jayden\'s asthma sets the rhythm of the year; her own blood pressure and knees come after school hours.',
  traits: ['grandmother raising grandchildren', 'guardian who is not the parent', 'Medicaid', 'Spanish interpreter', 'child with asthma', 'visits after school'],
  people: `
    me Altagracia Brito 1963-02-11 f ; interpreter Spanish ; glasses ; meds "Losartan 50 mg." ; meds "2026-03-24" "Losartan 100 mg, acetaminophen when the knees hurt."
    jay Jayden Brito 2015-04-23 m other guardian=me ; meds "Albuterol inhaler when needed." ; meds "2025-03-14" "Fluticasone inhaler twice a day, albuterol inhaler when needed." ; allergies
    nay Nayeli Brito 2020-10-05 f other guardian=me`,
  plans: 'me medicaid 2022-05-01 ; jay medicaid 2023-09-01 ; nay medicaid 2023-09-01',
  care: `
    doc internist f
    kids pediatrician f
    lungs kidspulm
    skintest allergist
    knees ortho
    eyes optometrist
    talk therapist f`,
  habit: {hours: [15, 18], lead: [4, 14], when: 'late', contact: 'Phone call', pharmacy: 'The one under the elevated train.', answers: 0.45, read: 0.7, reviewDays: [1, 7]},
  log: `
    250204 jay kids asthma b1 "Coughing every night this week, uses the blue inhaler a lot."
    250313 jay lungs asthma "Asthma that keeps coming back in winter."
    250320 me doc blood-pressure "Pressure was 158 at the pharmacy machine."
    250410 nay kids well-child-checkup "Yearly checkup, four and a half."
    250424 jay kids annual-pediatric-checkup "Yearly checkup and the camp form."
    250508 jay skintest allergy-testing "To find out what sets off the asthma. We have a cat."
    250612 jay lungs follow-up-visit "Three months on the daily inhaler."
    * 5/5/4 "He learned to use the spacer by himself. Fewer nights awake since."
    250925 nay kids sick-child-visit b0 am "Fever since last night, pulling at her ear."
    251007 jay kids flu-shot "Flu shot for asthma."
    251007 nay kids flu-shot next "Flu shot."
    251014 me doc flu-shot x2h:other "Flu shot."
    251118 jay kids wheezing b0 any "Breathing fast after gym, inhaler did not help enough."
    251120 jay lungs follow-up-visit b1 "After the bad attack two days ago."
    260113 nay eyes eye-exam "The school nurse says she cannot read the bottom lines."
    260324 me doc follow-up-visit "Pressure is still high in the morning."
    260407 me knees knee-pain "Both knees hurt on the stairs."
    260428 jay kids annual-pediatric-checkup "Yearly checkup, eleven years old."
    260428 nay kids well-child-checkup next "Yearly checkup."
    260519 me knees joint-swelling mv3d>260602 "Right knee is swollen again."
    260616 jay lungs follow-up-visit "Before summer camp, needs the plan for the nurse."
    260820 me talk grief "My daughter passed three years ago this month. I never spoke with anyone."
    = 260821 save talk
    260903/14x3 me talk follow-up-visit "Second visit." "The children ask questions I cannot answer." "Sleeping a little better."
    261006 jay kids flu-shot "Flu shot for asthma."
    261006 nay kids flu-shot next "Flu shot."
    261117 jay lungs follow-up-visit miss "Before winter."
    261201 me doc follow-up-visit "Blood pressure and the results from November."
    261222 jay lungs follow-up-visit b20 "Before winter, moved after we missed the last one."
    270112 me talk follow-up-visit b25 "Once a month now."`
},
{
  id: 'rafferty-doyle', zip: '10036', town: 'New York', street: '533 W Lanternfish St Apt 14', area: '332', since: '2025-02-10 13:10',
  about: 'Rafferty (31) dances eight shows a week. Ankles, hips and a tight back keep him in treatment rooms, always before a matinee or on his Monday off. His show closed at the end of 2025 and he bought a marketplace plan for January.',
  traits: ['dancer', 'new plan in January 2026 after a job ended', 'Mondays off', 'physical therapy in series', 'pays for massage himself', 'cancels when rehearsal calls'],
  people: 'me Rafferty Doyle 1995-06-08 m ; contacts ; dental "Within 6 months" ; meds "Ibuprofen after shows."',
  plans: 'me cigna 2024-03-01 ; me dental3 2024-03-01',
  care: `
    ankle sports takes=cigna,market
    rehab pt takes=cigna,market
    hands massage sp
    needles acupuncture sp
    food dietitian
    teeth dentist takes=dental3
    hip ortho takes=market
    doc np takes=market`,
  habit: {hours: [12, 14], lead: [2, 7], when: 'am', contact: 'Text message', answers: 0.25, read: 0.65, reviewDays: [0, 2]},
  log: `
    250217 me hands sports-massage "Calves and hips, eight shows a week."
    250310 me ankle ankle-sprain b0 any "Rolled the left ankle coming off a lift last night."
    250313 me rehab sports-injury b1 "Left ankle sprain, show in ten days if possible."
    250317/4x4 me rehab follow-up-visit "Balance board." "Small jumps." "Back in class, no lifts yet." "Full show tonight."
    * 5/5/5 "Back on stage on day ten, taped but fine."
    = 250402 save rehab
    250414 me hands sports-massage x5h:conflict "Hips."
    250519 me needles acupuncture-session "Tight lower back."
    250616 me teeth dental-cleaning "Six-month cleaning."
    250721 me hands sports-massage "Whole body, tour starts Friday."
    250922 me food sports-nutrition "Losing weight during the run without trying."
    251020 me food follow-up-visit x1d:conflict "Food log from two weeks."
    251103 me needles acupuncture-session "Lower back again, long week."
    251215 me teeth dental-cleaning "Cleaning before the insurance ends."
    = 251216 plan me market 2026-01-01
    = 251216 endplan me dental3 2025-12-31
    260119 me doc new-patient-visit "New insurance, need someone who can write referrals."
    260209 me hip sports-injury "Front of the right hip pinches in a deep bend." a:"Hip"
    260216 me rehab pt-evaluation "Right hip, before an audition season."
    260223/7x5 me rehab follow-up-visit "Hip, week two." "Hip, week three. Less pinching." "Hip, week four." "Audition went well." "Last visit for the hip."
    260427 me hip follow-up-visit mv1d>260504 "Hip after eight weeks of exercises."
    260622 me hands sports-massage "Calves, new show, raked stage."
    260810 me hands sports-massage "Calves and feet."
    261005 me doc flu-shot x3h:conflict "Flu shot."
    261019 me doc flu-shot "Flu shot."
    261130 me ankle tendon-pain "Left Achilles is sore in the morning."
    * 4/5/5 "Straight answer about what I can and cannot dance on."
    261228 me ankle follow-up-visit b12 "Achilles after three weeks of heel drops."
    270104 me rehab pt-evaluation b18 "Left Achilles."`
},
{
  id: 'priyanka-sundaram', zip: '10013', town: 'New York', street: '74 Millwrack Ln Apt 9A', area: '212', since: '2025-01-05 21:15',
  about: 'Priyanka (36) and Theo (38) spent two years on fertility treatment. She keeps the plan in a spreadsheet, books each step the day the last one ends, and does not discuss it at work. In December 2026 she had her first pregnancy visit.',
  traits: ['couple in fertility treatment', 'two employer plans', 'plans every step', 'early mornings before work', 'first pregnancy visit in December 2026'],
  people: `
    me Priyanka Sundaram 1990-02-27 f ; glasses ; dental "Within 6 months" ; meds "Levothyroxine 50 mcg, folic acid." ; meds "2026-03-01" "Levothyroxine 75 mcg, folic acid, vitamin D." ; meds "2026-12-02" "Levothyroxine 75 mcg, prenatal vitamin, progesterone."
    theo Theo Marchbanks 1988-09-14 m spouse ; dental "Within 6 months"`,
  plans: 'me uhc 2021-01-01 ; theo aetna 2019-07-01 ; me dental2 2021-01-01 ; theo dental 2019-07-01',
  care: `
    gyn gyn f
    fert fertility
    gland endocrinologist f
    needles acupuncture sp
    talk couples
    ob obgyn f
    teeth dentist
    teethT dentist`,
  habit: {hours: [20, 22], lead: [6, 16], when: 'early', contact: 'Email', pharmacy: 'Mail order, with the refrigerated ones to the front desk.', answers: 0.9, read: 1, reviewDays: [3, 9]},
  log: `
    250123 me gyn well-woman-exam "Yearly exam. We have been trying for a year."
    250211 me fert infertility-evaluation "First visit for both of us, records are in the shared folder."
    250218 me gland thyroid "Thyroid level was borderline, clinic wants it lower before treatment."
    250225 theo fert infertility-evaluation "Tests on my side."
    250318 me fert follow-up-visit "Results for both of us."
    250408 me gland lab-results "Level after six weeks on the new dose."
    250417 theo teethT dental-cleaning "Six-month cleaning."
    250506 me fert follow-up-visit "Second monitored cycle."
    250603 me fert follow-up-visit "Third cycle, deciding what comes next."
    250619 me needles fertility-support "Once a week for a month."
    250626/7x3 me needles acupuncture-session "Second session." "Third session." "Fourth session."
    250909 me fert ivf-consultation b30 "IVF, timing and costs."
    250923 me talk couples-therapy eve "We argue about calendars."
    251007/21x3 me talk follow-up-visit eve "Second session." "Holidays with both families." "Better at asking for a day off from it."
    251021 me fert follow-up-visit "Start of the first IVF cycle."
    251111 me fert follow-up-visit "After the retrieval."
    251209 me fert follow-up-visit "Result of the first transfer."
    260224 me gland follow-up-visit "Dose check before the second transfer."
    260310 me fert follow-up-visit "Planning the second transfer."
    260414 me teeth dental-cleaning "Six-month cleaning."
    260512 me fert follow-up-visit pm5d>260519 "After the second transfer."
    260917 me gyn well-woman-exam "Yearly exam."
    261006 me fert follow-up-visit "Preparing for the third transfer."
    261110 me fert follow-up-visit "Blood test after the third transfer."
    * 5/5/5 +20 "Two years, and at every visit I knew what the next step was."
    = 261130 save ob fert
    261216 me ob first-pregnancy-visit b13 "First pregnancy visit, about eight weeks after IVF."
    270113 me ob prenatal-care b27 "12 weeks."
    270119 me gland follow-up-visit b30 "Thyroid in early pregnancy."`
},
{
  id: 'concetta-scarpati', zip: '10312', town: 'Staten Island', street: '95 Periwinkle Notch Ter', area: '929', since: '2025-01-11 08:40',
  about: 'Concetta (44) runs a household of six from a color-coded calendar: her husband Vito and four children from 7 to 15. School forms in August, braces every couple of months, and two or three children seen in one trip whenever the office allows it.',
  traits: ['family of six', 'several children in one trip', 'braces', 'sports and school forms', 'books on Saturday mornings', 'one insurance card for everyone'],
  people: `
    me Concetta Scarpati 1982-08-03 f ; glasses ; dental "Within 6 months"
    vito Vito Scarpati 1980-03-17 m spouse ; dental "More than a year ago" ; meds "2025-06-24" "Rosuvastatin 10 mg."
    gia Gianna Scarpati 2011-05-29 f child ; contacts ; dental "Within 6 months"
    dom Dominic Scarpati 2013-09-12 m child ; dental "Within 6 months"
    nico Nico Scarpati 2016-02-06 m child ; allergies ; dental "Within 6 months"
    mila Mila Scarpati 2019-07-21 f child ; dental "Within 6 months"`,
  plans: `me uhc 2018-01-01 ; vito uhc 2018-01-01 ; gia uhc 2018-01-01 ; dom uhc 2018-01-01 ; nico uhc 2018-01-01 ; mila uhc 2019-07-21
    me dental2 2018-01-01 ; vito dental2 2018-01-01 ; gia dental2 2018-01-01 ; dom dental2 2018-01-01 ; nico dental2 2018-01-01 ; mila dental2 2020-01-01`,
  care: `
    kids pediatrician group
    teeth dentist
    kidteeth kidsdentist
    braces orthodontist
    doc internist
    lady gyn f
    head sports
    bones er
    eyes optometrist`,
  habit: {hours: [7, 9], lead: [15, 45], when: 'late', contact: 'Text message', answers: 0.4, read: 0.9, reviewDays: [1, 10]},
  log: `
    250128 mila kidteeth childs-dental-checkup "Six-month checkup."
    250128 nico kidteeth childs-dental-checkup next "Six-month checkup."
    250211 gia braces braces-consultation "The dentist says it is time."
    250311 gia braces follow-up-visit "Braces go on today."
    = 250312 save braces
    250422 gia braces braces-adjustment "Adjustment."
    250603 gia braces braces-adjustment "Adjustment, one bracket is loose."
    250624 vito doc annual-physical early "My wife made this appointment."
    250717 gia braces braces-adjustment "Adjustment."
    250805 dom kids school-sports-physical am "Football form."
    250805 gia kids school-sports-physical next "Volleyball form."
    250805 nico kids annual-pediatric-checkup next "Yearly checkup and school form."
    250819 mila kids well-child-checkup am "Yearly checkup, starting first grade."
    250916 gia braces braces-adjustment "Adjustment."
    250930 dom head concussion-check b1 any "Hit his head at practice on Saturday, headache since."
    251007 dom head follow-up-visit b5 any "One week later, needs a note for the coach."
    * 5/5/5 "Clear rules for going back to practice, in words a 12-year-old accepts."
    251104 gia braces braces-adjustment "Adjustment."
    251113 me lady well-woman-exam am "Yearly exam."
    260127 mila kidteeth childs-dental-checkup "Six-month checkup."
    260127 nico kidteeth childs-dental-checkup next "Six-month checkup."
    260203 gia braces braces-adjustment mv2d>260210 "Adjustment."
    260217 me teeth dental-cleaning am "Cleaning."
    260303 vito teeth dental-cleaning early x20h:conflict "Cleaning."
    260324 gia braces braces-adjustment "Adjustment."
    260421 mila eyes eye-exam "Covers one eye when she reads."
    260512 gia braces braces-adjustment "Almost done, she hopes."
    260623 gia braces retainer-check "Braces came off, first retainer."
    260707 nico bones possible-fracture b0 any "Fell off his bike, wrist is swollen."
    260721 nico bones follow-up-visit any "Wrist after two weeks in the splint."
    260804 dom kids school-sports-physical am "Football form."
    260804 gia kids school-sports-physical next "Volleyball form."
    260804 nico kids annual-pediatric-checkup next "Yearly checkup and school form."
    260818 mila kids well-child-checkup am "Yearly checkup."
    260915 gia braces retainer-check "Retainer check."
    261020 vito doc flu-shot early "Flu shot."
    261110 me lady well-woman-exam am "Yearly exam."
    270112 mila kidteeth childs-dental-checkup b40 "Six-month checkup, late this time."
    270112 nico kidteeth childs-dental-checkup next "Six-month checkup, late this time."
    270126 gia braces retainer-check b50 "Retainer check."`
},
{
  id: 'yelena-zhuravleva', zip: '11235', town: 'Brooklyn', street: '3021 Saltgrass Hollow Walk Apt 17B', area: '718', since: '2025-01-27 10:55', language: 'Russian',
  about: 'Yelena (47) books for her parents, Boris (76) and Raisa (74), who live two floors down and prefer Russian. Boris has a pacemaker; Raisa\'s memory became the worry of 2026. Her own care is one line in a long list.',
  traits: ['caregiver for both parents', 'parents on Medicare', 'Russian-speaking household', 'pacemaker checks', 'memory concerns', 'notes for the office with most bookings'],
  people: `
    me Yelena Zhuravleva 1979-11-02 f ; glasses
    dad Boris Zhuravlev 1950-04-15 m parent ; interpreter Russian ; meds "Apixaban 5 mg twice a day, metoprolol 25 mg." ; glasses
    mom Raisa Zhuravleva 1952-01-08 f parent ; interpreter Russian ; allergies ; meds "Amlodipine 5 mg, omeprazole." ; meds "2026-05-20" "Amlodipine 5 mg, omeprazole, donepezil 5 mg at night."`,
  plans: 'me cigna 2020-01-01 ; dad medicare 2015-04-01 ; mom medicare 2017-01-01',
  care: `
    heart rhythm
    doc internist
    eyes glaucoma
    joints rheum
    memory neuro
    test neuropsych
    mine np f
    walk pt`,
  habit: {hours: [9, 11], lead: [12, 30], when: 'am', contact: 'Phone call', pharmacy: 'The one on the ground floor of our building.', answers: 0.75, read: 1, reviewDays: [2, 8]},
  log: `
    250218 dad heart heart-checkup n:"I am his daughter and will come with him. He speaks Russian." "New to this office. He has had a pacemaker for two years."
    250227 mom doc new-patient-visit "Needs a new doctor nearer to home. I bring all her papers."
    250227 dad doc new-patient-visit next "Same doctor as my mother if possible."
    = 250228 save doc
    250325 dad eyes glaucoma-check "Eye pressure, uses drops at night."
    250515 mom joints arthritis "Hands are stiff in the morning."
    250819 dad heart pacemaker-check "Six-month pacemaker check."
    250923 dad eyes glaucoma-check "Eye pressure, half-year check."
    251021 mom doc flu-shot "Flu shot."
    251021 dad doc flu-shot next "Flu shot."
    251118 mom joints follow-up-visit x3d:better "Hands."
    260217 dad heart pacemaker-check n:"Daughter comes along." "Six-month pacemaker check."
    260303 mom doc annual-physical "Yearly visit. She asks the same question many times a day."
    260324 dad eyes glaucoma-check "Eye pressure."
    260414 mom memory memory-concerns b32 n:"Please speak to her first and to me after." "Forgets names and left the stove on twice."
    * 5/5/5 "My mother was spoken to, not over. We left with a written list."
    260429 mom test psychological-testing b14 "Memory testing, asked for by the neurologist."
    260520 mom memory follow-up-visit "Going over the test and what to do now."
    260609 me mine annual-physical "Yearly physical. I have put this off for two years."
    260616 mom walk pt-evaluation "Slower on her feet, one fall in the kitchen."
    260623/7x4 mom walk follow-up-visit "Second visit." "Third visit, with the cane." "Fourth visit." "Last visit, goes up the stairs alone."
    260825 dad heart pacemaker-check "Six-month pacemaker check."
    260922 mom memory follow-up-visit "Three months on the new pill, sleeps badly."
    260929 dad eyes glaucoma-check mv6d>261006 "Eye pressure."
    261020 mom doc flu-shot "Flu shot."
    261020 dad doc flu-shot next "Flu shot."
    261215 mom memory follow-up-visit "Three-month check."
    270119 mom doc annual-physical b45 open "Yearly visit."
    270216 dad heart pacemaker-check b70 "Six-month pacemaker check."
    270119 dad doc annual-physical next "Yearly visit."`
},
{
  id: 'stavros-kaloudis', zip: '11103', town: 'Astoria', street: '30-419 Brinewater St', area: '718', since: '2025-01-30 19:45',
  about: 'Stavros (45) owns a tile shop, has a dental card and nothing else, and is frightened of the dentist. A molar he ignored became a root canal, a crown and, on the other side, an implant. He cancels when nerves win and always comes back.',
  traits: ['only ever sees dentists', 'no medical plan', 'dental anxiety', 'late cancellations with fees', 'one missed visit', 'implant in stages'],
  people: 'me Stavros Kaloudis 1981-12-05 m ; dental "More than a year ago" ; meds "2026-02-17" "Amoxicillin for a week before and after the implant."',
  plans: 'me dental 2025-01-01',
  care: `
    teeth dentist
    root endodontist
    gums periodontist
    surgeon oralsurgeon
    cap prosthodontist`,
  habit: {hours: [19, 20], lead: [1, 9], when: 'any', contact: 'Phone call', answers: 0.3, read: 0.55, reviewDays: [0, 5]},
  log: `
    250206 me teeth toothache b2 "Upper left tooth, cannot sleep. I am nervous at the dentist, please go slowly."
    250211 me root root-canal b3 "The dentist sent me for a root canal."
    250218 me root follow-up-visit "Second half of the root canal."
    * 5/5/5 "I was told every step before it happened. That is how it works for me."
    250304 me cap crown-or-bridge x4h:other "Crown on the tooth with the root canal."
    250318 me cap crown-or-bridge "Crown on the tooth with the root canal."
    250401 me cap follow-up-visit "Fitting the crown."
    250522 me teeth dental-cleaning x1d:other "Cleaning."
    250612 me teeth dental-cleaning "Cleaning, the first in three years."
    250626 me gums deep-cleaning "Deep cleaning, right side."
    250710 me gums follow-up-visit "Deep cleaning, left side."
    251009 me gums follow-up-visit miss "Three-month gum check."
    251106 me gums follow-up-visit "Three-month gum check, a month late."
    251211 me teeth broken-tooth b1 "Lower right molar cracked on an olive pit."
    260113 me surgeon tooth-extraction "The cracked molar has to come out."
    260120 me surgeon follow-up-visit "Stitches, one week later."
    260217 me surgeon dental-implant-consultation "Implant where the molar was."
    260324 me surgeon follow-up-visit x2h:other "Placing the implant."
    260407 me surgeon follow-up-visit "Placing the implant, this time for real."
    * 5/5/4 "I canceled twice before this one and nobody made me feel small about it."
    = 260408 save surgeon root
    260421 me surgeon follow-up-visit "Two weeks after the implant."
    260611 me teeth dental-cleaning "Six-month cleaning."
    260804 me surgeon follow-up-visit "Is the bone ready for the crown."
    260825 me cap crown-or-bridge "Crown for the implant."
    260915 me cap follow-up-visit "Fitting the crown on the implant."
    261117 me gums follow-up-visit mv1d>261124 "Yearly gum check."
    261222 me teeth dental-cleaning b9 "Six-month cleaning."
    270112 me gums follow-up-visit b22 "Gum check in the new year."`
},
{
  id: 'kwabena-frimpong', zip: '10030', town: 'New York', street: '209 W Copperbell St Apt 3', area: '917', since: '2025-09-15 09:50', preferences: {reminders_email: false, review_requests_email: false},
  about: 'Kwabena (38) is a sous-chef who joined in the autumn of 2025 with a bad back. He books the same morning, cancels an hour before when someone calls in sick, has every reminder switched off and pays for it in fees.',
  traits: ['restaurant hours', 'same-day bookings', 'reminders switched off', 'late cancellations with fees', 'marketplace plan', 'joined in September 2025'],
  people: 'me Kwabena Frimpong 1988-08-21 m ; dental "Not sure" ; meds "2026-03-10" "Cyclobenzaprine 5 mg at night."',
  plans: 'me market2 2025-01-01',
  care: `
    back chiro sp
    burn er
    pain pain
    move pt
    doc family m
    sleepy sleep
    teeth dentist sp
    foot podiatrist`,
  habit: {hours: [9, 10], lead: [0, 1], when: 'any', contact: 'Text message', answers: 0.1, read: 0.35, together: false, reviewDays: [0, 1]},
  log: `
    250916 me back spinal-adjustment b0 "Low back locked up lifting stock pots."
    250923 me back follow-up-visit b0 "Still stiff on the left side."
    251006 me back follow-up-visit x1h:conflict "Back again."
    251013 me back follow-up-visit b0 "Back again, double shifts all week."
    251020 me burn minor-injury b0 "Grease burn on the right forearm."
    * 4/5/4 "In and out between lunch and dinner service."
    251117 me teeth toothache b0 "Something hot sets off a back tooth."
    251201 me doc sick-visit b0 "Fever and chills since the night shift."
    260126 me back follow-up-visit x2h:conflict "Back."
    260209 me doc new-patient-visit b1 "Want blood tests, my father has diabetes."
    260223 me doc lab-results x1h:conflict "Go over the blood tests."
    260302 me doc lab-results b1 "Go over the blood tests, second try."
    260309 me pain back-pain b2 "Back pain for six months, down the left leg now."
    260316 me move back-pain b1 "Referral for the back and left leg."
    260323/7x5 me move follow-up-visit b1 "Second visit." "Third visit." "Fourth visit, leg pain is gone." "Fifth visit." "Lifting technique with real stock pots."
    * 5/5/5 @3 "Learned to lift like I should have learned at twenty."
    = 260406 save move
    260511 me pain follow-up-visit b1 "After six weeks of exercises."
    260615 me foot heel-pain b0 "Heel hurts on the first steps after a break."
    260713 me foot follow-up-visit miss "Heel after new kitchen shoes."
    260824 me sleepy trouble-sleeping b3 "Wide awake until four after closing shifts."
    260921 me sleepy follow-up-visit x3h:conflict "Sleep diary."
    261019 me doc flu-shot b0 "Flu shot before the holidays."
    261109 me move back-pain b1 "Back is talking again."
    261116/7x2 me move follow-up-visit b1 "Second visit." "Third visit, better."
    261214 me burn cuts-and-stitches b0 "Cut the left thumb on a mandoline."
    261221 me burn follow-up-visit b3 "Stitches out."`
}
];
