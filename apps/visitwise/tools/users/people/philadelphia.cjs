'use strict';
// Philadelphia: ten households.
module.exports = [
{
  id: 'freya-tasdelen', zip: '19147', town: 'Philadelphia', street: '938 Wrenquarry St', area: '267', since: '2025-02-18 04:50',
  about: 'Freya (32) and Emre (34) opened the account while timing contractions; Ada was born on March 21, 2025. Every checkup of a first year and a half is here, on the right week, with a cold, a rash and one very long night in between.',
  traits: ['first baby, born March 2025', 'complete baby checkup calendar', 'postpartum support', 'night-time booking with a newborn', 'child on the father\'s plan', 'moved to a larger flat in 2026'],
  people: `
    me Freya Tasdelen 1994-10-11 f ; dental "6 to 12 months ago" ; lmp "June 14, 2024" ; meds "Prenatal vitamin." ; meds "2025-06-10" "Sertraline 25 mg."
    emre Emre Tasdelen 1992-01-08 m spouse ; allergies
    ada Ada Tasdelen 2025-03-21 f child`,
  plans: 'me aetna 2022-09-01 ; emre blue 2021-01-01 ; me dental 2022-09-01',
  care: `
    ob midwife
    kid pediatrician f
    mind therapist f
    doc family f
    move pt f
    teeth dentist
    skin derm`,
  habit: {hours: [6, 7], lead: [3, 16], when: 'any', contact: 'Text message', pharmacy: 'The one with the night window.', answers: 0.5, read: 0.94, reviewDays: [2, 9]},
  log: `
    250225 me ob prenatal-care b5 "36 weeks. New to this practice, my old one closed its birth unit."
    250304/7x3 me ob prenatal-care "37 weeks." "38 weeks." "39 weeks."
    = 250323 add ada
    = 250323 plan ada blue 2025-03-21
    250325 ada kid 3-7-day-well-baby-checkup b1 "Four days old, sleepy eater."
    250404 ada kid 2-week-well-baby-checkup b5 "Two weeks."
    250422 ada kid 1-month-well-baby-checkup "One month."
    250502 me ob postpartum-visit "Six weeks after the birth."
    250522 ada kid 2-month-well-baby-checkup "Two months, first vaccines."
    250603 me mind depression b4 "I cry when she sleeps and when she does not."
    250610 me doc depression b5 "My therapist asked me to see a doctor too."
    250617/14x5 me mind follow-up-visit "Second session." "Slept four hours in a row." "Went out alone, came back early." "Went out alone, came back late." "She laughed at me, I laughed back."
    * 5/5/5 @5 "I was told this has a name and an end. Both were true."
    250722 ada kid 4-month-well-baby-checkup "Four months."
    250923 ada kid 6-month-well-baby-checkup "Six months, tasted carrots."
    251118 ada kid cold b0 "First cold, will not drink."
    251223 ada kid 9-month-well-baby-checkup "Nine months."
    260324 ada kid 12-month-well-baby-checkup mv2d>260327 "One year old."
    = 260415 address "1406 Thimblewood Rd" Philadelphia 19119
    260623 ada kid 15-month-well-baby-checkup "15 months, walks into everything."
    260804 me teeth dental-cleaning "Two years late."
    260922 ada kid 18-month-well-baby-checkup "18 months."
    261020 ada kid flu-shot "Flu shot."
    261124 emre skin eczema "Elbows, every winter." a:"Inside of both elbows"
    270323 ada kid 24-month-well-baby-checkup b95 "Two years."`
},
{
  id: 'nadia-petrosyan', zip: '19103', town: 'Philadelphia', street: '2024 Pinequill St Apt 1504', area: '215', since: '2025-01-12 13:15',
  about: 'Nadia (33) is an architect with Crohn\'s disease. A flare in the spring of 2025 ended four quiet years; since then a gastroenterologist every eight weeks, a surgeon\'s opinion she was glad not to need, and a dietitian who understands deadlines.',
  traits: ['Crohn\'s disease', 'visit every eight weeks', 'second opinion from a surgeon', 'iron infusions', 'plans around project deadlines', 'edited one of her reviews'],
  people: 'me Nadia Petrosyan 1993-04-24 f ; allergies ; records ; colonoscopy ; contacts ; dental "Within 6 months" ; meds "Mesalamine 2.4 g." ; meds "2025-06-24" "Adalimumab injection every two weeks."',
  plans: 'me blue 2019-01-01 ; me dental 2019-01-01',
  care: `
    gut gi
    cut surgeon
    food dietitian
    blood hematologist
    skin derm f
    doc internist
    mind therapist
    teeth dentist
    eyes ophthalmologist
    joints rheum`,
  habit: {hours: [12, 13], lead: [10, 35], when: 'early', contact: 'Email', pharmacy: 'Specialty pharmacy by mail.', answers: 0.8, read: 0.89, reviewDays: [1, 3]},
  log: `
    250121 me doc annual-physical "Yearly physical. Crohn's, quiet for four years."
    250408 me gut bowel-changes b2 any "Eight trips a day since last Thursday."
    250422 me gut follow-up-visit b10 "Going over the scope."
    * 5/5/4 +1 "Fast when it had to be fast." 
    ** +70 5/5/5 "Fast when it had to be fast, patient when I needed to think. Edited after the third visit."
    250520 me cut surgical-consultation "Second opinion, is surgery needed."
    250610 me food digestive-diet "What to eat on site visits."
    250624 me gut follow-up-visit "Starting the injections."
    250819 me gut follow-up-visit "Eight weeks on the injections."
    250909 me blood anemia "Iron is low since the flare."
    250923/14x3 me blood iron-infusion "First infusion." "Second infusion." "Third infusion."
    251014 me gut follow-up-visit "Eight-week visit."
    251209 me gut follow-up-visit "Eight-week visit."
    260120 me doc annual-physical "Yearly physical."
    260203 me gut follow-up-visit mv6d>260210 "Eight-week visit."
    260317 me skin rash "Red patches since the injections." a:"Knees and scalp"
    260331 me gut follow-up-visit "Eight-week visit."
    260519 me joints joint-swelling "Ankles hurt in the morning."
    260526 me gut follow-up-visit "Eight-week visit."
    260707 me teeth dental-cleaning "Cleaning."
    260721 me gut follow-up-visit "Eight-week visit."
    260915 me gut follow-up-visit x4d:conflict "Eight-week visit."
    260929 me gut follow-up-visit "Eight-week visit, a week late."
    261124 me gut follow-up-visit "Eight-week visit."
    = 261125 save gut
    270119 me gut follow-up-visit b50 "Eight-week visit."
    270126 me doc annual-physical b55 "Yearly physical."`
},
{
  id: 'augustus-wellborn', zip: '19138', town: 'Philadelphia', street: '6419 Bramblecote Ave', area: '215', since: '2025-01-23 08:55',
  about: 'Augustus (70) worked forty years in a steel mill. Diabetes, kidneys at a third of their strength and feet he cannot quite feel: four offices share him, and he decided in 2026 to hear about dialysis before he needs it.',
  traits: ['retired steelworker', 'kidney disease and diabetes', 'foot care every ten weeks', 'learning about dialysis early', 'Medicare Advantage', 'changed plans in January 2027'],
  people: 'me Augustus Wellborn 1956-02-17 m ; diabetes ; glasses ; colonoscopy ; allergies ; dental "More than a year ago" ; meds "Insulin glargine 20 units, lisinopril 40 mg, furosemide 20 mg." ; meds "2026-03-03" "Insulin glargine 18 units, lisinopril 40 mg, furosemide 40 mg, sevelamer with meals."',
  plans: 'me advantage 2021-03-01',
  care: `
    kidney kidney takes=advantage,advantage2
    doc internist takes=advantage,advantage2
    feet podiatrist takes=advantage
    eyes retina takes=advantage
    food dietitian takes=advantage
    heart cardiologist takes=advantage
    veins vein takes=advantage
    teeth dentist sp`,
  habit: {hours: [8, 10], lead: [13, 32], when: 'am', contact: 'Phone call', answers: 0.5, read: 0.81, reviewDays: [2, 7]},
  log: `
    250204 me kidney kidney-disease "Number was 38 last fall. My feet swell."
    250218 me feet diabetic-foot-care "Ten-week foot check, I do not feel the small toe."
    250311 me doc annual-physical "Yearly visit."
    250429 me feet diabetic-foot-care "Ten-week foot check."
    250506 me kidney follow-up-visit "Three-month visit."
    250603 me eyes diabetic-eye-exam "Yearly eye exam for diabetes."
    250708 me feet diabetic-foot-care "Ten-week foot check."
    250805 me kidney follow-up-visit "Three-month visit."
    250916 me feet diabetic-foot-care x1d:other "Ten-week foot check."
    250930 me feet diabetic-foot-care "Ten-week foot check."
    251021 me doc flu-shot "Flu shot."
    251104 me kidney follow-up-visit "Three-month visit, number is 33."
    251202 me food nutrition-counseling "Potassium. I love potatoes."
    260113 me feet diabetic-foot-care "Ten-week foot check."
    260203 me kidney follow-up-visit "Three-month visit."
    260303 me kidney dialysis-planning "I would like to know what is coming before it comes."
    * 5/5/5 "Straight talk, no hurry. My son listened on the phone."
    260324 me feet diabetic-foot-care "Ten-week foot check."
    260414 me doc annual-physical "Yearly visit."
    260505 me heart shortness-of-breath "Short of breath lying flat."
    260602 me eyes diabetic-eye-exam "Yearly eye exam for diabetes."
    260609 me feet diabetic-foot-care "Ten-week foot check."
    260707 me kidney follow-up-visit "Three-month visit."
    260818 me feet diabetic-foot-care miss "Ten-week foot check."
    260825 me feet diabetic-foot-care "Ten-week foot check, I wrote down the wrong day."
    261006 me kidney follow-up-visit "Three-month visit."
    261020 me doc flu-shot "Flu shot."
    261103 me feet diabetic-foot-care "Ten-week foot check."
    = 261124 plan me advantage2 2027-01-01
    270112 me kidney follow-up-visit b20 "Three-month visit."
    270119 me doc follow-up-visit b18 "New plan since January 1, same body."`
},
{
  id: 'sophea-chhim', zip: '19148', town: 'Philadelphia', street: '2318 Goslingwick Row', area: '267', since: '2025-03-13 17:40',
  about: 'Sophea (41) is the family\'s calendar, interpreter and driver: her mother Vanna (68) speaks Khmer, her son Dara (17) is leaving for college in 2027 and her daughter Lina (12) has scoliosis that is measured every four months.',
  traits: ['three generations', 'interprets for her mother', 'scoliosis checks every four months', 'college forms', 'three different plans in one house', 'note to the office with every first visit'],
  people: `
    me Sophea Chhim 1985-05-05 f ; glasses ; dental "6 to 12 months ago"
    mom Vanna Chhim 1958-04-13 f parent ; interpreter Khmer ; diabetes ; meds "Metformin 500 mg, lovastatin 20 mg."
    dara Dara Chhim 2009-08-08 m child ; contacts ; dental "6 to 12 months ago"
    lina Lina Chhim 2014-06-19 f child ; dental "6 to 12 months ago"`,
  plans: 'me hmo 2021-01-01 ; dara hmo 2021-01-01 ; lina hmo 2021-01-01 ; mom dual 2023-05-01 ; me dental2 2021-01-01 ; dara dental2 2021-01-01 ; lina dental2 2021-01-01',
  care: `
    back kidsortho
    kid pediatrician
    docM internist f
    eyesM ophthalmologist
    teeth dentist
    brace physiatrist
    doc family f
    eyes optometrist
    move kidspt`,
  habit: {hours: [17, 19], lead: [6, 29], when: 'late', contact: 'Text message', answers: 0.55, read: 0.84, reviewDays: [1, 10]},
  log: `
    250325 lina kid spine-deformation-scoliosis "The school nurse saw one shoulder higher."
    250415 lina back back-pain "Curve in her spine, X-rays are done." a:"Back or neck" n:"She is 10 and nervous. Please explain things to her too."
    250506 mom docM new-patient-visit am n:"My mother speaks Khmer. I will interpret." "New doctor closer to our house."
    250520 lina brace brace-or-prosthesis "Fitting the back brace."
    250617 lina brace follow-up-visit "Four weeks in the brace, sore under the arm."
    250714 dara kid adolescent-annual-check-up "Checkup and form for the summer program."
    250819 lina back follow-up-visit "Four-month measurement." a:"Back or neck"
    250909 mom eyesM diabetic-eye-exam am "Yearly eye exam for diabetes."
    251007 lina teeth dental-cleaning "Cleaning."
    251007 dara teeth dental-cleaning next "Cleaning."
    251104 mom docM flu-shot am "Flu shot."
    251216 lina back follow-up-visit "Four-month measurement." a:"Back or neck"
    * 5/5/5 "Spoke to my daughter first and me second. She stood taller, brace and all."
    260203 lina move pt-evaluation "Exercises for the spine."
    260210/14x4 lina move follow-up-visit "Second visit." "Third visit." "Fourth visit." "Home program."
    260414 lina back follow-up-visit "Four-month measurement." a:"Back or neck"
    260512 mom docM diabetes-care am "Sugar check, she stopped the rice for two months."
    260721 dara kid adolescent-annual-check-up "Checkup before senior year."
    260818 lina back follow-up-visit x1d:conflict "Four-month measurement." a:"Back or neck"
    260901 lina back follow-up-visit "Four-month measurement." a:"Back or neck"
    260915 mom eyesM diabetic-eye-exam am "Yearly eye exam for diabetes."
    261013 mom docM flu-shot am "Flu shot."
    261110 me doc annual-physical "My own checkup, I am always the last one."
    261208 dara eyes contact-lens-fitting "Contacts for prom and for college."
    261222 lina back follow-up-visit b40 "Four-month measurement." a:"Back or neck"
    270126 lina teeth dental-cleaning b42 "Cleaning."
    270126 dara teeth dental-cleaning next "Cleaning."`
},
{
  id: 'maureen-geraghty', zip: '19128', town: 'Philadelphia', street: '455 Fernhollow Notch Ln', area: '215', since: '2025-08-19 21:00',
  about: 'Maureen (46) has two teenagers in contact sports. Connor (16) had a concussion in his third football game; Fiona (14) sprains the same ankle every season. The account began with two sports forms and turned into a diary of ice packs.',
  traits: ['two teenage athletes', 'concussion', 'repeated ankle sprains', 'starts every August with forms', 'divorced, co-parent in another state', 'fast bookings after a weekend game'],
  people: `
    me Maureen Geraghty 1980-03-28 f ; glasses ; allergies ; dental "Within 6 months" ; meds "2026-06-02" "Vitamin D."
    con Connor Geraghty 2010-02-10 m child ; contacts ; dental "Within 6 months"
    fio Fiona Geraghty 2012-05-06 f child ; dental "Within 6 months"`,
  plans: 'me blue 2018-07-01 ; con blue 2018-07-01 ; fio blue 2018-07-01 ; me dental4 2018-07-01 ; con dental4 2018-07-01 ; fio dental4 2018-07-01',
  care: `
    kid pediatrician
    sport sports
    rehab pt
    foot podiatrist
    teeth dentist
    eyes optometrist
    lady gyn f
    doc internist f
    skin derm f`,
  habit: {hours: [19, 21], lead: [0, 6], when: 'late', contact: 'Text message', answers: 0.35, read: 0.79, reviewDays: [0, 3]},
  log: `
    250826 con kid pre-sports-physical "Football form."
    250826 fio kid pre-sports-physical next "Soccer form."
    250923 con sport concussion-check b1 any "Helmet to helmet on Saturday. Dizzy, light bothers him."
    250930 con sport follow-up-visit b5 any "Ten days later, school half days."
    251014 con sport follow-up-visit b10 any "No headache for five days. Can he run?"
    251028 con sport return-to-sport b10 any "Last step before games."
    * 5/5/5 "Nobody rushed him and nobody scared him. He sat out four games and grumbled about all of them."
    251021 fio sport ankle-sprain b1 any "Right ankle, landed on a cleat."
    251104 fio rehab pt-evaluation "Right ankle, third sprain in two years."
    251111/7x4 fio rehab follow-up-visit "Balance." "Hops." "Side steps." "Last one."
    260113 me doc annual-physical am b14 "Yearly physical, first since 2022."
    260217 fio teeth dental-cleaning "Cleaning."
    260217 con teeth dental-cleaning next "Cleaning."
    260414 fio sport ankle-sprain b0 any "Same ankle, spring league."
    260505 fio foot foot-pain "Is something wrong with that ankle?"
    260602 me lady menopause am b20 "46 and awake at four with the fan on."
    260714 fio skin wart-removal "Two warts from the pool." a:"Sole of the left foot"
    260811 con kid sports-physical "Football form, last year of it."
    260811 fio kid sports-physical next "Soccer form."
    260901 con eyes eye-exam "New contacts."
    261006 con sport possible-fracture b1 any "Little finger points the wrong way."
    261020 me doc flu-shot b8 "Flu shot."
    261124 me lady follow-up-visit x2h:conflict "Six months on."
    261215 me lady follow-up-visit "Six months on."
    270119 fio sport ankle-sprain b31 "A brace for the season that starts in March."`
},
{
  id: 'benedikt-hausler', zip: '19104', town: 'Philadelphia', street: '3811 Slatequill St Rm 6', area: '267', since: '2025-01-09 14:30',
  about: 'Benedikt (30) is a doctoral student in philosophy with epilepsy. He cannot drive until he is six months without a seizure, so everything is on a tram line. The count was reset twice in 2025 and passed the mark in June 2026.',
  traits: ['epilepsy', 'cannot drive', 'student plan', 'medicine changes', 'counts seizure-free months', 'offices along one tram line'],
  people: 'me Benedikt Hausler 1996-09-01 m ; glasses ; records ; therapy ; dental "6 to 12 months ago" ; meds "Levetiracetam 1000 mg twice a day." ; meds "2025-05-13" "Levetiracetam 1500 mg twice a day." ; meds "2025-12-02" "Lamotrigine 200 mg, levetiracetam 500 mg twice a day."',
  plans: 'me student 2023-08-15',
  care: `
    brain neuro
    mood psychiatrist
    talk therapist
    doc family
    test neuropsych
    teeth dentist sp
    eyes optometrist
    bones endocrinologist`,
  habit: {hours: [13, 15], lead: [6, 22], when: 'pm', contact: 'Email', answers: 0.6, read: 0.86, reviewDays: [1, 5]},
  log: `
    250121 me brain seizures "Moved here from another university hospital. Last seizure October 4."
    250225 me doc new-patient-visit "A regular doctor for everything that is not my brain."
    250325 me brain follow-up-visit "Two months without one, then one last Friday."
    250513 me brain follow-up-visit "Six weeks on the higher dose."
    250617 me mood depression "The medicine works and makes me someone I do not like."
    250708 me mood follow-up-visit "Three weeks later."
    250909 me talk individual-therapy "Being the person nobody lets climb a ladder."
    250923/14x4 me talk follow-up-visit "Second session." "Told my students." "Another one, in the library." "Starting the count again."
    251118 me brain follow-up-visit b2 any "Seizure on November 14, first in seven months."
    251202 me brain follow-up-visit b10 "Changing medicines."
    260113 me brain follow-up-visit "Six weeks on the new one, mood is mine again."
    * 5/5/5 "Asked about my dissertation before my dosage."
    260210 me test psychological-testing "Memory testing before the new dose."
    260324 me brain follow-up-visit "Four months without one."
    260428 me teeth broken-tooth "Chipped in November, never fixed."
    260616 me brain follow-up-visit "Six months and four weeks. The driving form."
    * 5/5/4 "Signed the form and shook my hand twice."
    = 260617 save brain
    260721 me talk follow-up-visit "Bought a used bicycle instead."
    260915 me eyes glasses-prescription "These glasses are scratched beyond hope."
    260922 me brain follow-up-visit mv1d>260929 "Nine months."
    261020 me doc flu-shot "Flu shot."
    261117 me bones osteoporosis "Bones, after ten years on these medicines."
    261215 me brain follow-up-visit "One year."
    270126 me talk follow-up-visit b40 "Finishing the last chapter."
    270316 me brain follow-up-visit b90 "Fifteen months."`
},
{
  id: 'roxanne-delacroix', weekdays: {both: ['tue']}, zip: '19119', town: 'Philadelphia', street: '7215 Cobblewick Ave', area: '215', since: '2025-10-27 22:10',
  about: 'Roxanne (48) and Philip (51) joined in October 2025, the week their younger son left for college, to see one person: a couples therapist, every other Tuesday at the end of the day. A year later they still go, and each has a therapist of their own.',
  traits: ['couples therapy every two weeks', 'two people, three therapists', 'end of the working day', 'empty nest', 'he moves visits, she keeps them', 'only one body-doctor visit'],
  people: `
    me Roxanne Delacroix 1978-07-23 f ; glasses ; dental "Within 6 months"
    phil Philip Delacroix 1975-06-09 m spouse ; meds "2026-04-20" "Escitalopram 10 mg."`,
  plans: 'me aetna 2016-01-01 ; phil aetna 2016-01-01',
  care: `
    both couples
    hers therapist f
    his psychologist m
    doc internist
    lady gyn f`,
  habit: {hours: [21, 22], lead: [7, 13], when: 'late', contact: 'Email', answers: 0.65, read: 0.9, reviewDays: [4, 11]},
  log: `
    251104 me both couples-therapy b7 "The house is quiet and we do not know how to be in it."
    251118/14x3 me both follow-up-visit "Second session." "Who we were before the boys." "The holiday visit."
    260120/14x5 me both follow-up-visit "After the holidays." "He listens and then fixes." "She plans and then resents." "A weekend away, half good." "Spring break with everyone home."
    * 5/5/5 @5 "Twenty-four years married and we learned to take turns."
    260203 me hers individual-therapy "Something of my own to look at."
    260303/28x4 me hers follow-up-visit "Second session." "My mother." "Applying for a job." "Got the job."
    260407 phil his depression mv2d>260414 "I thought it was only tiredness."
    260428/14x4 phil his follow-up-visit "Second session." "Told my brother." "Less gray." "Went fishing."
    260519 me both follow-up-visit "Once a month now."
    260623 me both follow-up-visit x1d:conflict "Monthly."
    260721 me both follow-up-visit "Monthly, after a skipped one."
    260915 me both follow-up-visit "Back from the summer."
    260922 me lady well-woman-exam "Yearly exam."
    261013 phil his follow-up-visit mv1d>261020 "Fall check."
    261117 me both follow-up-visit "Before the boys come home."
    261215 me both follow-up-visit "One year later."
    270112 me both follow-up-visit b26 "Monthly."
    270119 phil his follow-up-visit b20 "Winter check."`
},
{
  id: 'cordelia-ravenel', zip: '19130', town: 'Philadelphia', street: '820 N Candlemoth St', area: '215', since: '2025-01-05 07:50',
  about: 'Cordelia (61) restores paintings and has glaucoma, so her eyes are measured every three months and her fields every year. A detached retina in February 2026 cost her six weeks and no sight. She still has her employer\'s plan and a vision card for the glasses.',
  traits: ['glaucoma', 'eyes measured every three months', 'detached retina in 2026', 'works with her eyes', 'morning light only', 'exact about times'],
  people: 'me Cordelia Ravenel 1965-11-30 f ; glasses ; allergies ; colonoscopy ; dental "Within 6 months" ; meds "Latanoprost drops at night." ; meds "2025-10-07" "Latanoprost at night, timolol in the morning."',
  plans: 'me blue 2008-01-01 ; me vision 2015-01-01 ; me dental 2015-01-01',
  care: `
    press glaucoma
    ret retina
    frames optometrist
    doc internist f
    hands hand
    teeth dentist
    lady gyn f
    neck pt`,
  habit: {hours: [7, 8], lead: [20, 60], when: 'early', contact: 'Email', pharmacy: 'The independent one near the museum.', answers: 0.75, read: 1, reviewDays: [2, 6]},
  log: `
    250128 me press glaucoma-check "Quarterly pressure check."
    250408 me teeth dental-cleaning "Cleaning."
    250429 me press glaucoma-check "Quarterly pressure check."
    250610 me frames glasses-prescription "Glasses for 40 centimeters, my working distance."
    250722 me press glaucoma-check "Quarterly pressure check and visual fields."
    251007 me press glaucoma-check "Pressure is up in the left eye."
    251104 me press follow-up-visit "Four weeks on the second drop."
    251118 me teeth dental-cleaning "Cleaning."
    260113 me doc annual-physical "Yearly physical."
    260127 me press glaucoma-check "Quarterly pressure check."
    260217 me ret red-eye b0 any "Flashes and a curtain in the right eye since six this morning."
    260224 me ret follow-up-visit b5 any "One week after the retina was reattached."
    * 5/5/5 "Seen the same morning. I can still tell cobalt from ultramarine."
    260317 me ret follow-up-visit "Four weeks after."
    260414 me ret follow-up-visit "Eight weeks after, back at the easel."
    = 260415 save ret press
    260505 me press glaucoma-check "Quarterly pressure check."
    260526 me teeth dental-cleaning mv7d>260602 "Cleaning."
    260630 me neck neck-pain "Neck from looking down through a microscope."
    260707/7x3 me neck follow-up-visit "Second visit." "Third visit." "Last visit."
    260804 me press glaucoma-check "Quarterly pressure check and visual fields."
    260915 me frames glasses-prescription "New working glasses after the operation."
    261103 me press glaucoma-check "Quarterly pressure check."
    261201 me teeth dental-cleaning "Cleaning."
    270112 me doc annual-physical b60 "Yearly physical."
    270202 me press glaucoma-check b75 "Quarterly pressure check."`
},
{
  id: 'antonella-bevilacqua', zip: '19145', town: 'Philadelphia', street: '2607 S Pebblequarry St', area: '215', since: '2025-01-28 11:45',
  about: 'Antonella (39), Rocco (42) and Gia (11) use Visitwise for teeth and nothing else. Rocco ground through two crowns, Gia is in braces, Antonella got the implant she had put off for ten years. Their medical doctor is an uncle who does not take online bookings.',
  traits: ['teeth only, whole family', 'braces', 'implant', 'crowns from grinding', 'dental plan runs out by October', 'lunch-break bookings'],
  people: `
    me Antonella Bevilacqua 1987-12-12 f ; dental "Within 6 months" ; allergies
    roc Rocco Bevilacqua 1984-08-20 m spouse ; dental "Within 6 months"
    gia Gia Bevilacqua 2015-04-14 f child ; dental "Within 6 months"`,
  plans: 'me dental 2020-01-01 ; roc dental 2020-01-01 ; gia dental 2020-01-01',
  care: `
    teeth dentist
    kidteeth kidsdentist
    braces orthodontist
    implant oralsurgeon
    cap prosthodontist
    root endodontist
    gums periodontist`,
  habit: {hours: [11, 13], lead: [5, 26], when: 'pm', contact: 'Phone call', answers: 0.4, read: 0.88, reviewDays: [0, 8]},
  log: `
    250211 me teeth dental-cleaning "Six-month cleaning."
    250211 roc teeth dental-cleaning next "Six-month cleaning."
    250304 roc cap crown-or-bridge "The crown on the lower left, I bit through it."
    250318 roc cap follow-up-visit "Fitting the crown."
    250408 gia kidteeth childs-dental-checkup "Six-month checkup."
    250513 gia braces braces-consultation "Her front teeth cross."
    250617 gia braces follow-up-visit "Braces on, she chose purple."
    250729/49x3 gia braces braces-adjustment "Adjustment, purple again." "Adjustment, orange for Halloween." "Adjustment, green."
    250819 me teeth dental-cleaning "Six-month cleaning."
    250819 roc teeth dental-cleaning next "Six-month cleaning."
    251014 gia kidteeth childs-dental-checkup "Six-month checkup, brushing around the braces."
    260113 me implant dental-implant-consultation "The gap since 2015. The new year starts a new maximum."
    260210 me implant follow-up-visit "Placing the implant."
    260224 me implant follow-up-visit "Two weeks after."
    * 5/5/5 "Ten years of excuses, forty minutes of work."
    260303 me teeth dental-cleaning "Six-month cleaning."
    260303 roc teeth dental-cleaning next "Six-month cleaning."
    260203 gia braces braces-adjustment "Adjustment, red."
    260331 gia braces braces-adjustment mv1d>260407 "Adjustment."
    260421 roc root cracked-tooth b2 "The other side now. Cracked on a chestnut."
    260505 roc cap crown-or-bridge "Crown after the root canal."
    260519 roc cap follow-up-visit x3h:conflict "Fitting the crown."
    260602 roc cap follow-up-visit "Fitting the crown."
    260623 me cap crown-or-bridge "Crown for the implant."
    260707 me cap follow-up-visit "Fitting it."
    260519 gia braces braces-adjustment "Adjustment."
    260714 gia braces braces-adjustment "Adjustment."
    260915 me teeth dental-cleaning "Six-month cleaning."
    260915 roc teeth dental-cleaning next "Six-month cleaning."
    261006 gia braces retainer-check "Braces off."
    270112 me gums gum-problems b30 "Gums bleed on one side, waited for the new year."
    270119 gia braces retainer-check b38 "Retainer check."`
},
{
  id: 'thaddeus-moyo', zip: '19143', town: 'Philadelphia', street: '5030 Larchquill Ter Apt 1', area: '267', since: '2025-05-19 15:20',
  about: 'Thaddeus (27) tends bar until two and has had anxiety, a broken hand and one very good year of physical therapy. He paid for a toothache himself and changes to a cheaper plan in January 2027, with one visit already booked under the old one.',
  traits: ['bartender', 'two plan changes', 'visit under a plan that ends before it', 'hand fracture', 'afternoon riser', 'password reset'],
  people: 'me Thaddeus Moyo 1999-02-28 m ; contacts ; dental "Not sure" ; meds "2026-02-03" "Buspirone 10 mg twice a day."',
  plans: 'me market 2025-02-01',
  care: `
    hand hand takes=market
    fix er
    rehab pt takes=market
    mind psychiatrist takes=market not=market2
    talk therapist takes=market
    doc np
    teeth dentist sp
    ears ent takes=market`,
  habit: {hours: [14, 15], lead: [2, 9], when: 'pm', contact: 'Text message', answers: 0.2, read: 0.58, reviewDays: [0, 2]},
  log: `
    250527 me doc new-patient-visit "Need a doctor who is open after I wake up."
    250708 me ears ringing-in-the-ears "Loud room, six nights a week."
    250902 me fix possible-fracture b0 "Caught a keg with my left hand."
    250904 me hand hand-injury b1 "Two broken bones in the left hand."
    250918 me hand follow-up-visit "Two weeks in the cast."
    251009 me hand follow-up-visit "Cast off."
    251014 me rehab pt-evaluation "Left hand, cannot close it after five weeks in the cast."
    251021/7x5 me rehab follow-up-visit "Putty." "Towel." "Can hold a shaker." "Can shake it." "Both hands, full shift."
    * 5/5/5 @4 "First drink I shook went to the front desk. It was lemonade."
    = 251120 save rehab
    260120 me talk anxiety "Heart races when the room is full. The room is always full."
    260203 me mind anxiety "Asked for by my therapist."
    260210/14x4 me talk follow-up-visit "Second session." "Closed alone." "Asked for Mondays off." "Mondays are good."
    260317 me mind medication-check "Six weeks on the medicine."
    = 260418 reset
    260609 me mind medication-check x1h:other "Three-month check."
    260623 me mind medication-check "Three-month check."
    260922 me mind medication-check "Three-month check."
    261020 me doc flu-shot "Flu shot."
    261103 me teeth toothache b1 "Cold beer, sharp pain, left side."
    270112 me mind medication-check b45 oldplan "Three-month check."
    = 261211 plan me market2 2027-01-01
    270126 me doc annual-physical b14 "Yearly physical on the new plan."`
}
];
