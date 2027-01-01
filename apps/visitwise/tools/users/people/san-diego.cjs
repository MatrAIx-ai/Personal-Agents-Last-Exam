'use strict';
// San Diego: ten households.
module.exports = [
{
  id: 'kiersten-aldridge', zip: '92110', town: 'San Diego', street: '3142 Anchorwick Ct', area: '619', since: '2025-01-19 20:20', military: true,
  about: 'Kiersten (31) is a petty officer on shore duty; Josiah (33) stays home with Ruby (4). She has a shoulder from the ship and a sea tour coming in March 2027, so the last months are a race to fix everything before she goes.',
  traits: ['active-duty mother', 'everything before deployment', 'father at home', 'shoulder', 'wisdom teeth before the ship', 'four upcoming visits'],
  people: `
    me Kiersten Aldridge 1995-05-13 f ; dental "Within 6 months" ; contacts
    jos Josiah Aldridge 1993-09-29 m spouse ; dental "6 to 12 months ago"
    ruby Ruby Aldridge 2022-06-11 f child`,
  plans: 'me uhc 2019-01-01 ; jos uhc 2019-01-01 ; ruby uhc 2022-06-11 ; me dental 2019-01-01 ; jos dental 2019-01-01',
  care: `
    kid pediatrician
    arm ortho window=48
    move pt
    wise oralsurgeon
    teeth dentist
    eyes optometrist
    lady gyn f
    doc np
    mind therapist
    docJ family`,
  habit: {hours: [18, 20], lead: [4, 19], when: 'early', contact: 'Email', answers: 0.5, read: 0.9, reviewDays: [1, 4]},
  log: `
    250225 ruby kid child-with-fever b0 any "Fever since daycare called."
    250408 me lady well-woman-exam "Yearly exam."
    250617 ruby kid annual-pediatric-checkup any "Three-year checkup."
    250909 jos docJ annual-physical any "Checkup, on orders from my wife."
    251021 ruby kid flu-shot any "Flu shot."
    251118 me teeth dental-cleaning "Cleaning."
    260203 me arm shoulder-pain "Right shoulder, from hauling line."
    260217 me move pt-evaluation "Right shoulder."
    260224/7x4 me move follow-up-visit "Second visit." "Third visit." "Fourth visit." "Pull-ups again, three."
    260414 me lady well-woman-exam mv2d>260421 "Yearly exam."
    260616 ruby kid annual-pediatric-checkup any "Four-year checkup."
    260804 me arm follow-up-visit "Right shoulder came back after a drill."
    261006 ruby kid flu-shot any "Flu shot."
    261020 me mind life-changes late "Leaving a four-year-old for seven months."
    261103/14x3 me mind follow-up-visit late "Second session." "We made a paper chain, one ring a day." "Josiah came along."
    * 5/5/5 @2 "Practical and kind, and Ruby has a calendar now."
    261110 me wise wisdom-teeth "They want them out before a ship does it for them."
    261124 me teeth dental-cleaning "Cleaning."
    261221 me arm follow-up-visit b17 "Right shoulder, last word before I ship out."
    270105 me wise tooth-extraction b25 "Two wisdom teeth."
    270112 me wise follow-up-visit b20 "One week after."
    270126 me doc annual-physical b30 "Physical before deployment."`
},
{
  id: 'elise-deshmukh', zip: '92130', town: 'San Diego', street: '5411 Torreyquill Way', area: '858', since: '2025-01-16 12:35',
  about: 'Elise (37) and Rohan (39) both work in biotech and split daycare plagues by whose experiment can wait. Arjun started daycare at one, in January 2025, and brought everything home: seven sick visits in a year, then hardly any.',
  traits: ['first year of daycare', 'seven sick visits in one year', 'parents alternate', 'same-day bookings', 'graphs and data', 'saved three pediatricians before choosing', 'the pediatrician no longer listed for the plan from January'],
  people: `
    me Elise Deshmukh 1989-02-23 f ; dental "Within 6 months" ; glasses
    roh Rohan Deshmukh 1987-08-07 m spouse ; allergies ; dental "Within 6 months"
    arj Arjun Deshmukh 2024-01-05 m child`,
  plans: 'me aetna 2020-01-01 ; roh cigna 2019-01-01 ; arj aetna 2024-01-05 ; me dental 2020-01-01 ; roh dental3 2019-01-01',
  care: `
    kid pediatrician
    kid2 pediatrician
    kid3 pediatrician
    doc internist
    docR internist
    lady gyn f
    teeth dentist
    teethR dentist
    itch allergist`,
  habit: {hours: [12, 14], lead: [3, 14], when: 'am', contact: 'Email', answers: 0.7, read: 0.96, reviewDays: [0, 2]},
  log: `
    = 250117 save kid kid2 kid3
    250121 arj kid 12-month-well-baby-checkup "One year old, first week of daycare."
    250204 arj kid cough b0 any "Cough and a barking sound at two in the morning."
    250225 arj kid conjunctivitis b0 any "Daycare sent him home with a red eye."
    250318 arj kid diarrhea b0 any "Four days of it, now I have it too."
    = 250319 unsave kid2 kid3
    250415 arj kid 15-month-well-baby-checkup "15 months."
    250506 arj kid child-with-fever b0 any "102.8 at noon."
    250708 arj kid 18-month-well-baby-checkup "18 months."
    250916 arj kid ear-pain b0 any "Pulling an ear in the car."
    251014 arj kid flu-shot "Flu shot."
    251021 me doc flu-shot "Flu shot."
    251021 roh docR flu-shot "Flu shot."
    251111 arj kid pediatric-rash b0 any "Spots on hands and feet, daycare wants a note."
    * 5/5/5 "Knew what it was from the doorway. We were out in ten minutes with the note."
    251202 arj kid cold b0 any "Cold number nine, by our spreadsheet."
    260113 arj kid 24-month-well-baby-checkup "Two years. Sick days per month attached as a graph."
    260310 roh itch seasonal-allergies "Every April."
    260324 me lady well-woman-exam "Yearly exam."
    260519 me teeth dental-cleaning "Cleaning."
    260616 roh teethR dental-cleaning x1d:conflict "Cleaning."
    260630 roh teethR dental-cleaning "Cleaning."
    260714 arj kid 30-month-well-baby-checkup "Two and a half."
    261013 arj kid flu-shot "Flu shot."
    261020 me doc flu-shot "Flu shot."
    261020 roh docR flu-shot "Flu shot."
    270112 arj kid annual-pediatric-checkup b32 "Three-year checkup."
    = 261214 drop kid aetna 2027-01-01`
},
{
  id: 'gil-sandoval', weekdays: ['tue'], zip: '92107', town: 'San Diego', street: '4923 Kelpwick Ave', area: '619', since: '2025-02-06 07:20',
  about: 'Gil (72) taught surfing for forty years and pays for it by the square inch. Spots frozen, cut or watched every three months; a melanoma caught early in October 2025; and a daughter who made him open this account.',
  traits: ['skin cancer watched every three months', 'melanoma found early', 'Original Medicare', 'Tuesday mornings', 'reviews in one line', 'practice-side cancellation once'],
  people: 'me Gil Sandoval 1954-01-30 m ; glasses ; colonoscopy ; dental "More than a year ago" ; meds "Lisinopril 10 mg."',
  plans: 'me medicare 2019-02-01',
  care: `
    skin derm
    cut mohs
    onc oncologist
    doc internist
    eyes ophthalmologist
    water urologist
    ears ent
    teeth dentist sp`,
  habit: {hours: [7, 8], lead: [15, 45], when: 'am', contact: 'Phone call', answers: 0.35, read: 0.8, reviewDays: [0, 3]},
  log: `
    250225 me skin skin-check "My daughter counted eleven spots on my skin." a:"Back, scalp, nose"
    250318 me cut changing-mole "Nose, biopsy was basal cell." a:"Nose"
    250325 me cut follow-up-visit "Stitches."
    250527 me skin follow-up-visit "Three-month look."
    250715 me ears hearing-loss "Forty years of cold water, left ear."
    250826 me skin follow-up-visit "Three-month look."
    251007 me skin changing-mole b1 any "Black one on the calf got bigger." a:"Left calf"
    251014 me cut follow-up-visit b4 any "Calf, melanoma they say."
    251021 me onc cancer-consultation "Do I need more than the surgery."
    * 5/5/5 "No, I do not. Good words, said slowly."
    251028 me doc flu-shot "Flu shot."
    251118 me skin follow-up-visit px2d "Three-month look."
    251202 me skin follow-up-visit "Three-month look."
    260210 me doc annual-physical "Yearly visit."
    260224 me skin follow-up-visit "Three-month look."
    260414 me water prostate-check "Overdue, says the daughter."
    260526 me skin follow-up-visit "Three-month look."
    260609 me onc follow-up-visit "Half-year check."
    260721 me eyes cataract-consultation "Glare off the water, both eyes."
    260825 me skin follow-up-visit mv5d>260901 "Three-month look."
    261020 me doc flu-shot "Flu shot."
    261124 me skin follow-up-visit "Three-month look."
    261215 me onc follow-up-visit "Half-year check."
    270223 me skin follow-up-visit b66 "Three-month look."`
},
{
  id: 'corazon-ilustre', zip: '92126', town: 'San Diego', street: '10733 Sampaguita Notch Rd', area: '858', since: '2025-01-26 21:10', language: 'Tagalog',
  about: 'Corazon (55) is a night caregiver who also takes care of her own mother, Remedios (83). A stroke in 2024 left Remedios with a weak right side; botulinum shots, therapy twice a week in blocks, and a heart valve that the family voted not to replace.',
  traits: ['professional caregiver caring for her mother', 'stroke recovery', 'Tagalog interpreter', 'therapy in blocks', 'Medi-Cal', 'afternoon visits after night shifts'],
  people: `
    me Corazon Ilustre 1971-06-07 f ; glasses ; meds "Losartan 50 mg."
    nanay Remedios Ilustre 1943-09-01 f parent guardian=me ; interpreter Tagalog ; glasses ; allergies ; meds "Apixaban, amlodipine 5 mg, baclofen 5 mg."`,
  plans: 'me medicaid 2023-01-01 ; nanay medicare 2010-09-01',
  care: `
    stroke physiatrist
    rehab pt
    brain neuro
    heart cardiologist
    doc geriatrician
    mine family
    voice speech sp
    knees ortho
    lady gyn f
    eyes ophthalmologist`,
  habit: {hours: [14, 16], lead: [8, 26], when: 'pm', contact: 'Phone call', pharmacy: 'The one inside the seafood market.', answers: 0.65, read: 0.91, reviewDays: [3, 9]},
  log: `
    250211 nanay stroke stroke-rehabilitation "Right side is weak since a stroke last June." n:"Tagalog, please. I can interpret if nobody is free."
    250225 nanay rehab pt-evaluation "First block of therapy."
    250228/4x6 nanay rehab follow-up-visit "Bed to chair." "Chair to walker." "Walker, five steps." "Walker to the window." "Walker to the door." "End of the block."
    * 5/5/5 @5 "She reached the door and told us lunch was late."
    250415 nanay brain follow-up-visit x2d:other "Ten months after the stroke."
    250429 nanay brain numbness "Ten months after the stroke, hand is numb and tight."
    250610 nanay stroke follow-up-visit "Shots for the tight hand."
    250909 nanay stroke follow-up-visit "Shots for the tight hand."
    250923 nanay heart shortness-of-breath "They heard a murmur."
    251014 nanay heart follow-up-visit "Family meeting about the valve. Three of us are coming."
    * 5/5/5 "Everyone was heard, my mother first and last."
    251104 nanay doc flu-shot "Flu shot."
    251104 me mine flu-shot "Flu shot."
    251209 nanay stroke follow-up-visit "Shots for the tight hand."
    260120 me knees knee-pain "Both knees from lifting people."
    260217 nanay rehab pt-evaluation "Second block of therapy."
    260220/4x4 nanay rehab follow-up-visit "Second block, first visit." "Standing for the dishes." "Step over the bath edge." "End of the block."
    260317 nanay stroke follow-up-visit "Shots for the tight hand."
    260512 me lady pap-smear "Pap smear, every three years."
    260623 nanay stroke follow-up-visit miss "Shots for the tight hand."
    260707 nanay stroke follow-up-visit "Shots for the tight hand, I slept through the last one."
    260922 nanay stroke follow-up-visit "Shots for the tight hand."
    261020 nanay doc flu-shot "Flu shot."
    261103 me mine annual-physical "Yearly visit."
    261222 nanay stroke follow-up-visit b22 "Shots for the tight hand."`
},
{
  id: 'wyatt-kessler', zip: '92116', town: 'San Diego', street: '4470 Manzanitaquill Pl', area: '619', since: '2026-02-03 06:45',
  about: 'Wyatt (28) ran his first hundred miles in January 2026 and opened the account a week later, on one leg. Stress fracture, slow return, a sports dietitian, a second fracture in September because he did not wait. This time he is waiting.',
  traits: ['joined in 2026', 'ultrarunner', 'two stress fractures', 'did not follow advice the first time', 'dawn bookings', 'bone density at 28'],
  people: 'me Wyatt Kessler 1998-03-30 m ; dental "6 to 12 months ago" ; meds "2026-10-20" "Vitamin D, calcium."',
  plans: 'me blue 2024-01-01 ; me dental 2024-01-01',
  care: `
    leg sports takes=blue
    foot podiatrist
    move pt
    food dietitian
    bones endocrinologist
    doc family
    teeth dentist
    needles acupuncture sp`,
  habit: {hours: [6, 7], lead: [1, 7], when: 'am', contact: 'Text message', answers: 0.4, read: 0.74, reviewDays: [0, 2]},
  log: `
    260205 me foot foot-pain b1 any "Left foot, since mile 71."
    260219 me foot follow-up-visit "Stress fracture, two weeks in the boot."
    260319 me foot follow-up-visit "Six weeks, out of the boot."
    260324 me move pt-evaluation "Coming back from a stress fracture in the left foot."
    260331/7x5 me move follow-up-visit "Heel raises." "Hopping." "Run one minute, walk one." "Run ten minutes." "Run half an hour."
    260416 me needles acupuncture-session "Calves."
    260430 me needles acupuncture-session x2h:conflict "Calves."
    260521 me food sports-nutrition "How much to eat on a long day."
    260611 me food follow-up-visit "Three weeks of eating on purpose."
    260915 me leg sports-injury b1 any "Right shin. I ran 60 miles in August. I know." a:"Foot or ankle"
    260922 me leg follow-up-visit "Going over the scan of the shin." a:"Foot or ankle"
    * 5/5/5 "Zero lectures, one drawing, six weeks."
    261006 me bones osteoporosis "Two stress fractures in a year, are my bones all right."
    261020 me bones follow-up-visit "Results of the bone scan."
    261103 me leg follow-up-visit "Six weeks, shin is quiet." a:"Foot or ankle"
    261110 me move pt-evaluation "Right shin, doing it properly this time."
    261117/7x4 me move follow-up-visit "Heel raises." "Balance." "Step-downs." "First jog."
    261215 me teeth dental-cleaning "Cleaning."
    = 261216 save leg move
    270105 me move follow-up-visit b20 "Twenty minutes."
    270112 me doc annual-physical b30 "Physical for a race entry."`
},
{
  id: 'bronwyn-teague', zip: '92115', town: 'San Diego', street: '5308 Collegewick Rd Apt 21', area: '619', since: '2025-02-24 16:15',
  about: 'Bronwyn (24) studies marine biology. A year of stomach pain got a name in June 2025, celiac disease, and her visits changed from "why" to "how": a dietitian, iron, bones, and a roommate\'s toaster she no longer uses.',
  traits: ['graduate student', 'celiac disease found in 2025', 'dietitian', 'iron and bones', 'field trips interrupt care', 'signed out between visits'],
  people: 'me Bronwyn Teague 2002-01-08 f ; contacts ; dental "6 to 12 months ago" ; meds "Ibuprofen for cramps." ; meds "2025-08-19" "Ferrous sulfate 325 mg, vitamin D."',
  plans: 'me student 2024-08-01',
  care: `
    clinic family f
    gut gi
    food dietitian
    blood hematologist
    skin derm f
    teeth dentist sp
    lady gyn f
    eyes optometrist
    talk therapist`,
  habit: {hours: [16, 18], lead: [3, 14], when: 'pm', contact: 'Email', answers: 0.5, read: 0.77, reviewDays: [1, 6]},
  log: `
    250303 me clinic stomach-pain "Bloated and in pain after lunch, for months."
    250324 me clinic follow-up-visit "Food diary, it is pasta day every day."
    250428 me gut stomach-pain "Pain and bloating, my doctor suspects celiac."
    250602 me gut follow-up-visit "Going over the scope. It is celiac."
    * 5/5/5 "A long year of questions, and then an answer."
    250616 me food digestive-diet "What is left to eat."
    250630/14x3 me food follow-up-visit "Reading labels." "Eating at parties." "Field station food."
    250818 me blood anemia "Iron is low because of the celiac."
    251006 me blood follow-up-visit "Iron after seven weeks."
    251020 me clinic flu-shot "Flu shot."
    251201 me gut follow-up-visit "Six months without gluten."
    260126 me skin rash "Itchy bumps on my elbows after a mistake with soy sauce." a:"Both elbows"
    260302 me lady birth-control "Options for me now."
    260427 me talk anxiety "Restaurants scare me."
    260511/14x3 me talk follow-up-visit "Second session." "Ate out twice." "Leaving for the field."
    260615 me gut follow-up-visit x9d:conflict "Yearly check."
    260824 me gut follow-up-visit "Yearly check."
    260921 me teeth dental-cleaning "Cleaning, first in two years."
    261019 me clinic flu-shot "Flu shot."
    261116 me eyes contact-lens-fitting "Salt water and contacts."
    270125 me food follow-up-visit b45 "Yearly check of the plan."
    = 261212 signout`
},
{
  id: 'lorena-ybarra', zip: '92154', town: 'San Diego', street: '1836 Bougainvillea Quarry St', area: '619', since: '2025-01-10 18:25', language: 'Spanish',
  about: 'Lorena (42) and Hector (45) live near the border with Alma (15) and Pilar (10). The family saves big dental work for the good plan here and small things for a cousin across the line; Alma\'s braces, Pilar\'s glasses and Hector\'s root canal are all on this side.',
  traits: ['mostly dental care', 'teenager with braces', 'bilingual family', 'school-break planning', 'father avoids doctors', 'two children on one calendar'],
  people: `
    me Lorena Ybarra 1984-09-20 f ; glasses ; dental "Within 6 months"
    hec Hector Ybarra 1981-02-02 m spouse ; dental "More than a year ago" ; meds "2026-02-17" "Atorvastatin 20 mg."
    alm Alma Ybarra 2011-04-25 f child ; dental "Within 6 months"
    pil Pilar Ybarra 2016-07-14 f child ; glasses ; dental "Within 6 months"`,
  plans: 'me blue 2020-01-01 ; hec blue 2020-01-01 ; alm blue 2020-01-01 ; pil blue 2020-01-01 ; me dental 2020-01-01 ; hec dental 2020-01-01 ; alm dental 2020-01-01 ; pil dental 2020-01-01 ; pil vision 2022-01-01',
  care: `
    teeth dentist
    kidteeth kidsdentist
    braces orthodontist
    root endodontist
    eyes optometrist
    kid pediatrician
    doc family
    gum periodontist
    skin derm f`,
  habit: {hours: [17, 19], lead: [7, 30], when: 'pm', contact: 'Text message', answers: 0.35, read: 0.85, reviewDays: [2, 12]},
  log: `
    250204 alm braces braces-consultation "Her cousin has them, now she wants them too."
    250304 alm braces follow-up-visit "Braces on."
    250415 pil eyes eye-exam "Her glasses are too small."
    250422/56x4 alm braces braces-adjustment "Adjustment." "Adjustment." "Adjustment, mint green." "Adjustment."
    250617 me teeth dental-cleaning "Cleaning."
    250715 pil kidteeth childs-dental-checkup "Six-month checkup."
    250812 alm kid adolescent-annual-check-up "Checkup and volleyball form."
    250812 pil kid annual-pediatric-checkup next "Yearly checkup."
    250930 hec root toothache b1 any "Tooth on the right, cannot chew, pain to the ear."
    251007 hec root root-canal b4 "Root canal on the lower right."
    * 5/5/5 "I slept in the chair. My wife has a photo."
    251104 hec teeth broken-tooth "Crown for the tooth with the root canal."
    260113 pil kidteeth childs-dental-checkup "Six-month checkup."
    260210 alm braces braces-adjustment mv3d>260217 "Adjustment."
    260217 hec doc annual-physical "Checkup. My wife made me."
    260414 pil eyes eye-exam "New glasses for school."
    260407 alm braces braces-adjustment "Adjustment."
    260602 alm braces braces-adjustment "Adjustment."
    260623 me teeth dental-cleaning "Cleaning."
    260721 pil kidteeth dental-sealants "Sealants on the new molars."
    260804 alm kid adolescent-annual-check-up "Checkup and volleyball form."
    260804 pil kid annual-pediatric-checkup next "Yearly checkup."
    260818 alm braces retainer-check "Braces off before school."
    260922 me gum gum-problems "Gums bleed when I floss."
    261117 alm braces retainer-check "Retainer check."
    261222 pil kidteeth childs-dental-checkup b30 "Six-month checkup in winter break."
    261229 me teeth dental-cleaning b34 "Cleaning in winter break."`
},
{
  id: 'marguerite-fontenot', zip: '92128', town: 'San Diego', street: '11826 Bernardoquill Ln', area: '858', since: '2025-08-26 11:05',
  about: 'Marguerite (47) learned from a school counselor in August 2025 that Asher (15) had stopped eating lunch and answering friends. A psychiatrist, a psychologist and a family therapist later he is back in the jazz band. Her notes are short: he reads them.',
  traits: ['teenager with depression', 'family therapy', 'medicine started and adjusted', 'mother keeps notes neutral', 'joined in August 2025', 'practice-side move of an upcoming visit'],
  people: `
    me Marguerite Fontenot 1979-04-01 f ; glasses ; dental "Within 6 months" ; meds "Sumatriptan when needed."
    ash Asher Fontenot 2011-01-16 m child ; contacts ; dental "Within 6 months" ; meds "2025-10-07" "Fluoxetine 10 mg." ; meds "2025-11-11" "Fluoxetine 20 mg."`,
  plans: 'me uhc 2017-01-01 ; ash uhc 2017-01-01 ; me dental 2017-01-01 ; ash dental 2017-01-01',
  care: `
    kid pediatrician
    talk psychologist
    meds kidspsychiatrist
    fam couples
    doc internist f
    head neuro
    teeth dentist
    eyes optometrist`,
  habit: {hours: [10, 12], lead: [3, 13], when: 'late', contact: 'Phone call', answers: 0.45, read: 0.94, reviewDays: [3, 8]},
  log: `
    250902 ash kid pediatric-depression b2 "School asked for a visit."
    250909 ash talk depression b4 "First visit. He would like to talk alone."
    250916/7x5 ash talk follow-up-visit "Second visit." "Third visit." "Fourth visit." "Fifth visit." "Sixth visit."
    251007 ash meds psychiatric-evaluation "Asked for by his psychologist."
    251111 ash meds medication-check "Five weeks."
    251118/14x3 ash talk follow-up-visit "Every other week." "Before the holidays." "He picked the time himself."
    * 5/5/5 @3 "He laughed in the waiting room. I had forgotten the sound."
    251202 me fam family-therapy eve "All of us, the house is careful and quiet."
    260113/21x3 me fam follow-up-visit eve "Second session." "Rules about phones, for me too." "Last one for now."
    260210 ash meds medication-check "Three-month check."
    260310 ash talk follow-up-visit "Monthly now."
    260414 ash talk follow-up-visit "Monthly."
    260512 ash meds medication-check mv1d>260519 "Three-month check."
    260609 ash kid adolescent-annual-check-up "Yearly checkup."
    260818 ash meds medication-check "Before school starts."
    260922 me head migraines "Headaches again, for the first time in years."
    261013 ash talk follow-up-visit "Fall check."
    261117 ash meds medication-check "Three-month check."
    270112 ash meds medication-check b36 pm28d>270119 "Three-month check."
    270126 ash talk follow-up-visit b45 "Winter check."`
},
{
  id: 'walter-szymanski', zip: '92120', town: 'San Diego', street: '6415 Granitewick Ave', area: '619', since: '2025-01-15 08:15',
  about: 'Walter (76) is a retired machinist with an irregular heart. A pacemaker in March 2025, its checks every six months, and a blood thinner that decides whether anyone may touch his teeth or his knee. His wife Helen drives; the account is his.',
  traits: ['irregular heartbeat', 'pacemaker in 2025', 'Original Medicare', 'every other office asks about his blood thinner', 'keeps carbon copies'],
  people: 'me Walter Szymanski 1950-10-12 m ; glasses ; allergies ; colonoscopy ; dental "Within 6 months" ; meds "Warfarin, digoxin." ; meds "2025-04-08" "Apixaban 5 mg twice a day, metoprolol 25 mg."',
  plans: 'me medicare 2015-10-01',
  care: `
    beat rhythm
    heart cardiologist
    doc internist
    knee ortho
    teeth dentist sp
    skin derm
    eyes glaucoma
    feet podiatrist
    lungs pulm`,
  habit: {hours: [8, 9], lead: [16, 50], when: 'am', contact: 'Phone call', pharmacy: 'The warehouse store one.', answers: 0.8, read: 1, reviewDays: [2, 5]},
  log: `
    250211 me heart palpitations b6 "Heart stops, then runs. Twice I had to sit on the garage floor."
    250225 me heart follow-up-visit "Two weeks with the monitor, printouts included."
    250304 me beat heart-checkup b5 "They say I need a pacemaker."
    250408 me beat follow-up-visit "Two weeks after the pacemaker."
    * 5/5/5 "Explained like one machinist to another."
    250610 me doc annual-physical "Yearly visit."
    250902 me skin skin-check "Yearly skin check." a:"Face, ears, hands"
    251007 me beat pacemaker-check "Six-month check."
    251021 me doc flu-shot "Flu shot."
    251118 me teeth toothache "Lower left tooth. I take a blood thinner."
    251202 me teeth follow-up-visit "Tooth, after the heart office answered about the pills."
    260113 me eyes glaucoma-check "Pressure check."
    260303 me knee knee-pain "Right knee. I take a blood thinner."
    260317 me knee follow-up-visit x4d:better "Right knee."
    260407 me beat pacemaker-check "Six-month check."
    260609 me doc annual-physical "Yearly visit."
    260714 me eyes glaucoma-check "Pressure check."
    260901 me skin skin-check "Yearly skin check." a:"Face, ears, hands"
    261006 me beat pacemaker-check "Six-month check."
    261020 me doc flu-shot "Flu shot."
    261117 me lungs shortness-of-breath mv3d>261124 "Out of breath on the hill."
    261208 me heart follow-up-visit "Breathing test was fine, so is it the heart?"
    270119 me lungs follow-up-visit b48 "Two months on."
    270413 me beat pacemaker-check b115 "Six-month check."`
},
{
  id: 'jasmine-okonjo', zip: '92104', town: 'San Diego', street: '3728 Juniperquill St', area: '619', since: '2025-05-22 09:55',
  about: 'Jasmine (30) is raising Rory alone. He was born June 14, 2025; by August she was not sleeping even when he did, and said so. Medi-Cal, one bus, a sister across town, and a baby who has never missed a checkup.',
  traits: ['single mother by choice', 'baby born June 2025', 'postpartum depression', 'Medi-Cal', 'bus schedule', 'moved closer to her sister in 2026'],
  people: `
    me Jasmine Okonjo 1996-04-09 f ; lmp "September 7, 2024" ; allergies ; meds "Prenatal vitamin." ; meds "2025-09-09" "Sertraline 50 mg." ; meds "2026-10-01" "None."
    rory Rory Okonjo 2025-06-14 m child`,
  plans: 'me medicaid 2025-01-01',
  care: `
    mid midwife
    kid pediatrician
    mind therapist f
    meds psychnp
    doc family f
    teeth dentist sp`,
  habit: {hours: [9, 11], lead: [4, 14], when: 'lunch', contact: 'Text message', answers: 0.4, read: 0.87, reviewDays: [1, 7]},
  log: `
    250527 me mid prenatal-care b3 "37 weeks, new here because I moved."
    250603/7x2 me mid prenatal-care "38 weeks." "39 weeks."
    = 250616 add rory
    = 250616 plan rory medicaid 2025-06-14
    250618 rory kid 3-7-day-well-baby-checkup b1 any "Four days old."
    250630 rory kid 2-week-well-baby-checkup any "Two weeks."
    250715 rory kid 1-month-well-baby-checkup "One month."
    250725 me mid postpartum-visit "Six weeks after the birth."
    250815 rory kid 2-month-well-baby-checkup "Two months."
    250826 me mind depression b2 "He sleeps and I lie there. I am not all right."
    250902/7x5 me mind follow-up-visit "Second visit." "Third visit." "Slept five hours." "My sister took a night." "Went to the beach with him."
    * 5/5/5 @3 "I said the scary sentence out loud, and then we made a plan."
    250909 me meds psychiatric-evaluation "Asked for by my therapist."
    251014 rory kid 4-month-well-baby-checkup "Four months."
    251021 me meds medication-check "Six weeks."
    251216 rory kid 6-month-well-baby-checkup "Six months, sits like a little judge."
    260120 me meds medication-check x3h:other "Three-month check."
    260127 me meds medication-check "Three-month check."
    260317 rory kid 9-month-well-baby-checkup "Nine months."
    = 260402 address "2915 Willowbrae Ct" "San Diego" 92117
    260616 rory kid 12-month-well-baby-checkup "One year old."
    260714 me meds medication-check "Coming off it slowly."
    260915 rory kid 15-month-well-baby-checkup "15 months."
    261020 rory kid flu-shot "Flu shot."
    261215 rory kid 18-month-well-baby-checkup "18 months, runs from me in stores."
    270112 me doc annual-physical b27 "Yearly visit, my turn."`
}
];
