'use strict';
// San Antonio: ten households.
module.exports = [
{
  id: 'courtney-stallworth', zip: '78218', town: 'San Antonio', street: '6214 Cavalryquill Dr', area: '210', since: '2025-06-25 13:20', military: true,
  about: 'Courtney (34) moved here in June 2025 when Derek (36) got orders to the post. New doctors for Owen (9) and Piper (5), a school that wants everything by August, and Derek away from October to May. She keeps two calendars and one folder.',
  traits: ['military family, moved in June 2025', 'husband away for seven months', 'records by the folder', 'speech therapy', 'new schools', 'notes to every new office'],
  people: `
    me Courtney Stallworth 1992-02-14 f ; records ; contacts ; dental "Within 6 months"
    der Derek Stallworth 1990-11-06 m spouse ; dental "Within 6 months"
    owen Owen Stallworth 2017-03-27 m child ; records ; allergies ; dental "Within 6 months"
    pip Piper Stallworth 2021-10-02 f child ; records ; dental "Within 6 months"`,
  plans: 'me uhc 2018-01-01 ; der uhc 2018-01-01 ; owen uhc 2018-01-01 ; pip uhc 2021-10-02 ; me dental 2018-01-01 ; der dental 2018-01-01 ; owen dental 2019-01-01 ; pip dental 2024-01-01',
  care: `
    kids pediatrician group
    talk speech
    itch allergist
    doc family
    kidteeth kidsdentist
    teeth dentist
    mind therapist f
    lady gyn f
    knee sports`,
  habit: {hours: [12, 14], lead: [6, 18], when: 'any', contact: 'Phone call', answers: 0.7, read: 0.95, reviewDays: [1, 5]},
  log: `
    250708 owen kids new-pediatric-patient-visit n:"New in town, records are in the folder I bring." "New in town, needs a form for fourth grade."
    250708 pip kids new-pediatric-patient-visit next "New in town, was in speech therapy before we moved."
    250722 pip talk childs-speech-delay n:"I can send the last report." "Picking up where we left off in our last city."
    250805/7x4 pip talk speech-therapy "K and G sounds." "K and G again." "Three-word sentences." "Before kindergarten."
    * 5/5/5 @4 "She said truck. It is a very important word in our house."
    250812 owen itch asthma "Wheezes in the new house, maybe the cedar."
    250826 der knee knee-pain "Left knee, before he leaves in October."
    250916 der teeth dental-cleaning "Cleaning before he leaves."
    251014 owen kids flu-shot "Flu shots."
    251014 pip kids flu-shot next "Flu shot."
    251104 owen kidteeth childs-dental-checkup "Six-month checkup."
    251104 pip kidteeth childs-dental-checkup next "Six-month checkup."
    260113 me mind stress eve "Month three of doing this alone."
    260127/14x3 me mind follow-up-visit eve "Second session." "A Sunday off, traded with a neighbor." "Counting down in weeks."
    260203 owen itch follow-up-visit "Cedar season."
    260310 me doc annual-physical "Yearly physical."
    260407 pip talk follow-up-visit x2d:conflict "Spring check."
    260421 pip talk follow-up-visit "Spring check."
    260512 owen kidteeth childs-dental-checkup "Six-month checkup."
    260512 pip kidteeth childs-dental-checkup next "Six-month checkup."
    260609 der doc annual-physical "Back home, everything checked."
    260728 owen kids sports-physical "Baseball form."
    260728 pip kids annual-pediatric-checkup next "Checkup before kindergarten."
    260915 me lady well-woman-exam "Yearly exam."
    261013 owen kids flu-shot "Flu shots."
    261013 pip kids flu-shot next "Flu shot."
    270112 owen itch follow-up-visit b34 "Before cedar season peaks."`
},
{
  id: 'leroy-hutchins', zip: '78244', town: 'San Antonio', street: '7031 Buglewick Dr', area: '210', since: '2025-02-04 06:05', military: true,
  about: 'Leroy (68) retired as an Air Force sergeant after 26 years near engines. Ringing ears, a knee held together by habit, and nights he finally talked about in the spring of 2025. He answers every question on the form, in capital letters once.',
  traits: ['retired soldier', 'ringing ears and hearing aids', 'therapy for trauma', 'knee injections', 'fills in the whole form', 'dawn appointments'],
  people: 'me Leroy Hutchins 1958-06-12 m ; glasses ; colonoscopy ; diabetes ; dental "Within 6 months" ; meds "Metformin 500 mg twice a day, amlodipine 10 mg." ; meds "2026-04-14" "Metformin 500 mg twice a day, amlodipine 10 mg, prazosin 1 mg at night."',
  plans: 'me advantage2 2023-06-01',
  care: `
    ears audiologist
    earsdoc ent
    knee ortho
    talk therapist
    meds psychiatrist
    doc internist
    eyes ophthalmologist
    feet podiatrist
    teeth dentist sp`,
  habit: {hours: [6, 7], lead: [9, 24], when: 'early', contact: 'Phone call', answers: 1, read: 0.97, reviewDays: [1, 2]},
  log: `
    250218 me earsdoc ringing-in-the-ears "BOTH EARS, SINCE 1994. Worse at night."
    250304 me ears hearing-test "Ordered by the ear doctor."
    250318 me ears hearing-aid-fitting "First pair."
    250415 me ears follow-up-visit "Four weeks with them. I can hear my watch."
    * 5/5/5 "Told the wife I heard the coffee machine. She said I was welcome."
    250506 me talk trauma "My wife asked me to. Then I asked myself."
    250520/14x7 me talk follow-up-visit "Second session." "Third session." "Said a name I had not said in years." "Fireworks week." "Slept five hours." "Told my son." "A quiet month."
    * 5/5/5 @5 "I do not have to explain what a convoy is. That helps."
    250916 me doc annual-physical "Yearly visit."
    251021 me doc flu-shot "Flu shot."
    251118 me knee knee-pain "Right knee, stairs and rain."
    251209 me knee follow-up-visit "The injection we talked about."
    260120 me feet diabetic-foot-care "Yearly foot check for diabetes."
    260317 me ears follow-up-visit "Yearly tune-up of the hearing aids."
    260414 me meds trauma "Nightmares are back since a funeral."
    260512 me meds follow-up-visit "Four weeks on the night pill."
    260519 me eyes diabetic-eye-exam "Yearly eye exam for diabetes."
    260630 me talk follow-up-visit "Before the Fourth of July."
    260915 me doc annual-physical "Yearly visit."
    260929 me knee follow-up-visit mv4d>261006 "Right knee, nine months after the injection."
    261020 me doc flu-shot "Flu shot."
    261110 me talk follow-up-visit "Veterans Day week."
    270119 me feet diabetic-foot-care b30 "Yearly foot check for diabetes."`
},
{
  id: 'yesenia-zaragoza', zip: '78228', town: 'San Antonio', street: '1547 Mockorange Notch Dr', area: '726', since: '2025-01-13 19:35', language: 'Spanish',
  about: 'Yesenia (38) and Ruben (41) have four children and one borderline sugar test. When Ruben\'s came back as diabetes in March 2025 the kitchen changed for six people; the children\'s visits, two or three at a time, carry on regardless.',
  traits: ['family of six', 'father newly diabetic', 'dietitian changed the kitchen', 'several children in one trip', 'marketplace plan', 'grandmother babysits on visit days'],
  people: `
    me Yesenia Zaragoza 1988-08-31 f ; meds "None."
    rub Ruben Zaragoza 1985-05-19 m spouse ; diabetes ; meds "2025-03-25" "Metformin 500 mg twice a day." ; meds "2026-01-20" "Metformin 1000 mg twice a day."
    cam Camila Zaragoza 2011-12-08 f child ; glasses
    die Diego Zaragoza 2014-04-22 m child
    sof Sofia Zaragoza 2017-09-05 f child ; allergies
    luc Lucas Zaragoza 2021-01-30 m child`,
  plans: 'me market 2024-01-01 ; rub market 2024-01-01 ; cam market 2024-01-01 ; die market 2024-01-01 ; sof market 2024-01-01 ; luc market 2024-01-01',
  care: `
    kids pediatrician
    doc family
    sugar endocrinologist
    food dietitian sp
    eyes optometrist
    lady gyn f
    toes podiatrist`,
  habit: {hours: [19, 21], lead: [4, 17], when: 'late', contact: 'Text message', answers: 0.3, read: 0.71, reviewDays: [2, 8]},
  log: `
    250211 luc kids well-child-checkup "Four-year checkup."
    250311 rub doc annual-physical "First physical in six years, his father has diabetes."
    250325 rub doc lab-results "Sugar was 9.2."
    250408 rub food diabetes-meal-planning "Tortillas. We need to talk about tortillas."
    250422 rub food follow-up-visit "Two weeks of the new plates."
    250513 cam eyes eye-exam "Glasses are a year old."
    250624 rub doc follow-up-visit "Three months, down 14 pounds."
    * 5/5/4 "They wrote the plan for my family, not for a brochure."
    250729 cam kids school-sports-physical "Dance team form."
    250729 die kids school-sports-physical next "Soccer form."
    250729 sof kids well-child-checkup next "Yearly checkup."
    250916 sof kids allergic-cough "Coughs every September."
    251007 luc kids flu-shot "Flu shots."
    251007 sof kids flu-shot next "Flu shot."
    251007 die kids flu-shot next "Flu shot."
    251021 rub toes diabetic-foot-care miss "First foot check."
    251104 rub toes diabetic-foot-care "First foot check."
    260120 rub sugar diabetes-care "Sugar went up over the holidays."
    260217 luc kids well-child-checkup "Five-year checkup."
    260310 me lady well-woman-exam "Yearly exam."
    260421 rub sugar follow-up-visit "Three months, A1C is 6.6."
    260728 cam kids school-sports-physical "Dance team form."
    260728 die kids school-sports-physical next "Soccer form."
    260728 sof kids well-child-checkup next "Yearly checkup."
    260908 rub sugar follow-up-visit mv2d>260915 "Half-year check."
    261006 luc kids flu-shot "Flu shots, all of us."
    261006 sof kids flu-shot next "Flu shot."
    261103 rub toes diabetic-foot-care "Yearly foot check."
    270216 luc kids well-child-checkup b62 "Six-year checkup."`
},
{
  id: 'corinne-haverty', zip: '78209', town: 'San Antonio', street: '218 Larkfield Notch', area: '210', since: '2025-09-02 10:45',
  about: 'Corinne (35) teaches art; she and Peter (37) learned in September 2025 that a second child was on the way and that her thyroid was slow. She moved offices at 20 weeks because the first was across town, and had Simon on April 28, 2026.',
  traits: ['pregnancy with a slow thyroid', 'changed obstetrician halfway', 'baby born April 2026', 'child added to the household', 'late-morning visits between classes', 'two plans in one house'],
  people: `
    me Corinne Haverty 1991-06-04 f ; lmp "July 22, 2025" ; dental "6 to 12 months ago" ; meds "Prenatal vitamin." ; meds "2025-09-30" "Levothyroxine 50 mcg, prenatal vitamin." ; meds "2026-06-15" "Levothyroxine 25 mcg."
    pet Peter Haverty 1989-03-09 m spouse
    sim Simon Haverty 2026-04-28 m child`,
  plans: 'me aetna 2022-08-01 ; pet cigna 2020-01-01 ; me dental 2022-08-01',
  care: `
    ob1 obgyn f
    ob2 obgyn f group
    gland endocrinologist
    kid pediatrician
    doc family
    move pt f
    teeth dentist
    feed dietitian sp`,
  habit: {hours: [10, 12], lead: [5, 19], when: 'am', contact: 'Email', answers: 0.55, read: 0.92, reviewDays: [2, 6]},
  log: `
    250916 me ob1 first-pregnancy-visit b6 "Eight weeks, second pregnancy in our family of three cats."
    250930 me gland thyroid "Thyroid test came back slow."
    251014 me ob1 prenatal-care "12 weeks."
    251111 me ob1 prenatal-care x3d:found "16 weeks."
    251118 me ob2 prenatal-care "17 weeks, closer to school and home."
    251125 me gland follow-up-visit "Dose check."
    251216 me ob2 prenatal-care "21 weeks, scan went well."
    260113 me ob2 prenatal-care "25 weeks."
    260127 me gland follow-up-visit "Dose check."
    260210 me ob2 prenatal-care "29 weeks."
    260224/14x3 me ob2 prenatal-care "31 weeks." "33 weeks." "35 weeks."
    260407/7x3 me ob2 prenatal-care "37 weeks." "38 weeks." "39 weeks."
    * 5/5/5 @3 "Never once made me feel like a file."
    = 260430 add sim
    = 260430 plan sim cigna 2026-04-28
    260502 sim kid 3-7-day-well-baby-checkup b1 any "Four days old, eats like a wrestler."
    260513 sim kid 2-week-well-baby-checkup any "Two weeks."
    260609 me ob2 follow-up-visit "Six weeks after the birth."
    260630 sim kid 2-month-well-baby-checkup "Two months."
    260721 me move pt-evaluation "Back and stomach after the birth."
    260901 sim kid 4-month-well-baby-checkup "Four months."
    260929 me gland follow-up-visit "Can I stop the pill?"
    261103 sim kid 6-month-well-baby-checkup "Six months."
    261110 sim kid flu-shot "First flu shot."
    270202 sim kid 9-month-well-baby-checkup b50 "Nine months."`
},
{
  id: 'clay-roper', weekdays: ['tue', 'wed', 'thu'], zip: '78249', town: 'San Antonio', street: '14410 Mesquitewick Way Apt 212', area: '830', since: '2025-01-28 18:50',
  about: 'Clay (21) rides saddle broncs for his university team. Wrist, collarbone, two ribs and a tooth in eighteen months, each with its own chain of visits; between rodeos he is the picture of health and forgets the account exists.',
  traits: ['college rodeo rider', 'one injury after another', 'long empty stretches', 'on a parent\'s plan', 'Tuesday to Thursday only', 'short answers'],
  people: 'me Clay Roper 2005-07-18 m ; dental "Within 6 months" ; meds "2025-03-01" "Ibuprofen."',
  plans: 'me cigna 2005-08-01 ; me dental3 2010-01-01',
  care: `
    hand hand
    bones ortho m
    fast urgent
    rehab pt
    sport sports
    teeth dentist
    fix oralsurgeon
    root endodontist
    skin derm
    doc np`,
  habit: {hours: [18, 21], lead: [1, 5], when: 'any', contact: 'Text message', answers: 0.05, read: 0.5, reviewDays: [0, 1]},
  log: `
    250304 me fast possible-fracture b0 "Right wrist. Fell off."
    250306 me hand hand-or-wrist-pain b1 "Right wrist is broken."
    250320 me hand follow-up-visit "Wrist, cast check."
    250417 me hand follow-up-visit "Wrist, cast off."
    250422 me rehab pt-evaluation "Wrist is stiff."
    250429/7x3 me rehab follow-up-visit "Wrist." "Wrist, can hold a rein." "Wrist, last one."
    251014 me bones shoulder-pain b1 "Collarbone, left shoulder side."
    251028 me bones follow-up-visit "Collarbone, two weeks."
    251118 me bones follow-up-visit "Collarbone, five weeks."
    * 5/5/5 "Told me when I could ride. Told me why. I waited."
    251125 me rehab shoulder-pain "Left shoulder after the collarbone."
    251202/7x3 me rehab follow-up-visit "Shoulder." "Shoulder." "Shoulder, done."
    260224 me teeth broken-tooth b0 "Horse's head, front tooth is chipped."
    260303 me root root-canal b3 "The dentist sent me for a root canal."
    260324 me teeth follow-up-visit "New front tooth."
    260414 me sport concussion-check b1 "Hit my head Saturday."
    260428 me sport follow-up-visit "Head is fine."
    260519 me sport follow-up-visit x2h:better "Head."
    260901 me doc school-sports-physical "Team form."
    260915 me skin changing-mole "Dark spot on my neck, my mom saw it." a:"Back of the neck"
    261110 me fast minor-injury b0 "Ribs."
    261124 me teeth dental-cleaning "Cleaning."
    270112 me sport return-to-sport b27 "Ribs, before the spring season."`
},
{
  id: 'paloma-villasenor', zip: '78207', town: 'San Antonio', street: '830 Huisachequill St', area: '210', since: '2025-03-04 20:15',
  about: 'Paloma (44) lives in Dallas and books for her parents in San Antonio, Anselmo (79) and Hortensia (75), from four hours away. Everything is written down for them: the interpreter, the ride, what to bring. His stroke in August 2025 made it a second job.',
  traits: ['books from another city', 'both parents need a Spanish interpreter', 'stroke and rehabilitation', 'instructions in every note', 'Medicare and state aid', 'none of the visits are her own'],
  people: `
    me Paloma Villasenor 1982-10-17 f
    papa Anselmo Villasenor 1947-02-20 m parent ; interpreter Spanish ; glasses ; meds "Lisinopril 20 mg." ; meds "2025-08-28" "Lisinopril 20 mg, clopidogrel 75 mg, atorvastatin 80 mg."
    mama Hortensia Villasenor 1951-07-08 f parent ; interpreter Spanish ; diabetes ; allergies ; meds "Metformin 1000 mg twice a day, insulin glargine 12 units."`,
  plans: 'papa dual 2021-01-01 ; mama dual 2021-01-01 ; me uhc 2020-01-01',
  care: `
    doc internist
    brain neuro
    rehab pt
    stroke physiatrist
    voice speech sp
    sugar endocrinologist
    eyes ophthalmologist
    feet podiatrist
    heart cardiologist`,
  habit: {hours: [20, 21], lead: [7, 28], when: 'am', contact: 'Phone call', pharmacy: 'The one that delivers to the blue house.', answers: 0.85, read: 0.99, reviewDays: [1, 4]},
  log: `
    250318 mama doc new-patient-visit n:"Spanish interpreter please. Her neighbor drives her and waits outside." "One doctor for both of my parents."
    250318 papa doc new-patient-visit next n:"Spanish interpreter please. He comes with my mother." "One doctor for both of my parents."
    250422 mama sugar diabetes-care n:"She brings the notebook with her sugar numbers." "Low sugar at night twice."
    250610 mama feet diabetic-foot-care "Yearly foot check for diabetes."
    250826 papa doc follow-up-visit b1 any n:"He left the hospital on Sunday. My aunt comes with him." "Five days after a small stroke."
    250904 papa brain numbness b3 any n:"Please call me during the visit, my number is on the account." "Left hand is weak and numb since the stroke."
    250909 papa stroke stroke-rehabilitation "Plan for the left hand and the walking."
    250916/7x7 papa rehab follow-up-visit "Walking with the bar." "Walking with the cane." "Stairs, three of them." "Buttons." "Stairs, all of them." "Around the block." "Last one, he wants to water the garden."
    250911 papa rehab pt-evaluation "Left side after the stroke."
    * 5/5/5 "He called me himself to tell me about the stairs."
    251014 mama doc flu-shot "Flu shot."
    251014 papa doc flu-shot next "Flu shot."
    251118 papa heart palpitations "They want to look for a reason for the stroke."
    260127 papa brain follow-up-visit "Five months after the stroke."
    260210 mama sugar follow-up-visit "Notebook is better, no low nights."
    260414 mama eyes diabetic-eye-exam x1d:other n:"Her ride fell through." "Yearly eye exam for diabetes."
    260428 mama eyes diabetic-eye-exam n:"Her neighbor drives." "Yearly eye exam for diabetes."
    260616 mama feet diabetic-foot-care "Yearly foot check for diabetes."
    260825 papa brain follow-up-visit "One year after the stroke."
    261013 mama doc flu-shot "Flu shot."
    261013 papa doc flu-shot next "Flu shot."
    270119 mama doc annual-physical b33 "Yearly visit."
    270119 papa doc annual-physical next "Yearly visit."`
},
{
  id: 'tanya-muldrow', zip: '78217', town: 'San Antonio', street: '3902 Starlit Quarry Dr', area: '210', since: '2025-02-11 15:10',
  about: 'Tanya (43) is a hospital nurse on her feet for twelve hours. First the heel, then the veins, then a pap result that needed a second look. She is a bad patient, she says: she diagnoses herself in the intake form and is right two times out of three.',
  traits: ['nurse, day shifts', 'heel pain and vein treatment', 'follow-up of an abnormal test', 'visits on her days off', 'writes the diagnosis herself', 'covers for colleagues, so visits move'],
  people: 'me Tanya Muldrow 1983-05-29 f ; allergies ; contacts ; dental "Within 6 months" ; meds "Ibuprofen on shift days."',
  plans: 'me blue 2012-01-01 ; me dental2 2012-01-01',
  care: `
    foot podiatrist
    move pt
    vein vein
    lady gyn f
    doc np
    skin derm
    teeth dentist
    back massage sp
    eyes optometrist`,
  habit: {hours: [14, 16], lead: [5, 20], when: 'any', contact: 'Email', answers: 0.6, read: 0.88, reviewDays: [0, 4]},
  log: `
    250225 me foot heel-pain "Plantar fasciitis, left. I looked it up, and I am a nurse."
    250318 me foot follow-up-visit mv3d>250325 "Three weeks with the insoles."
    250401 me move pt-evaluation "Left heel."
    250408/7x4 me move follow-up-visit "Second visit." "Third visit." "Fourth visit." "Twelve hours on the floor without limping."
    * 5/5/5 @4 "Homework I could do at the med cart."
    250617 me lady pap-smear "Pap smear, overdue by two years."
    250708 me lady follow-up-visit b4 "The result needs a closer look."
    250902 me vein varicose-veins "Left calf, after nineteen years of shifts."
    250923 me vein follow-up-visit mv1d>250930 "Ultrasound results."
    251028 me vein follow-up-visit "First treatment."
    251118 me vein follow-up-visit "Second treatment."
    260113 me lady follow-up-visit "Six-month check of the result."
    260210 me teeth dental-cleaning "Cleaning."
    260310 me back massage-session "Lower back, a present to myself."
    260407 me skin skin-check "First full skin check ever." a:"Everywhere, lower back first"
    260602 me vein follow-up-visit x1d:conflict "Seven-month check."
    260623 me vein follow-up-visit "Seven-month check."
    260714 me lady follow-up-visit "One-year check, hoping to be bored."
    * 5/5/5 "Boring result. Best word in medicine."
    260818 me teeth dental-cleaning "Cleaning."
    261006 me doc annual-physical "Yearly physical."
    261103 me foot heel-pain "Right heel this time. Same diagnosis."
    261201 me foot follow-up-visit "Right heel with the insoles."
    270112 me lady well-woman-exam b30 "Yearly exam."`
},
{
  id: 'adrian-escarcega', zip: '78253', town: 'San Antonio', street: '12619 Pricklywick Way', area: '210', since: '2025-01-31 21:25',
  about: 'Adrian (38) books for himself, Megan (36) and three-year-old Ivy. He had a vasectomy in May 2025, gave up on contact lenses, and in 2026 took over all of Ivy\'s ear infections when Megan went back to working days.',
  traits: ['father books for the family', 'vasectomy', 'child with ear infections', 'wife\'s plan ends, all move to his', 'screens and eye strain', 'plan change in January 2026'],
  people: `
    me Adrian Escarcega 1988-04-11 m ; glasses ; contacts ; dental "6 to 12 months ago"
    meg Megan Escarcega 1990-08-24 f spouse ; allergies ; dental "Within 6 months"
    ivy Ivy Escarcega 2023-05-17 f child`,
  plans: 'me aetna 2021-01-01 ; meg blue 2019-01-01 ; ivy blue 2023-05-17 ; me dental 2021-01-01 ; meg dental 2021-01-01',
  care: `
    snip urologist takes=aetna
    kid pediatrician takes=blue,aetna
    ears ent takes=aetna
    eyes optometrist takes=aetna
    doc family takes=aetna
    lady gyn takes=blue,aetna f
    teeth dentist
    skin derm takes=aetna
    wrist hand takes=aetna`,
  habit: {hours: [20, 22], lead: [2, 15], when: 'any', contact: 'Text message', answers: 0.45, read: 0.82, reviewDays: [0, 5]},
  log: `
    250318 me snip vasectomy-consultation "One daughter and done."
    250513 me snip follow-up-visit "The procedure."
    250617 me eyes eye-exam "Contacts burn after six hours of screens."
    250812 me snip follow-up-visit "The three-month test."
    * 5/5/5 "Less dramatic than changing a car seat."
    250520 ivy kid 24-month-well-baby-checkup "Two years old."
    250923 meg lady well-woman-exam am "Yearly exam."
    251028 ivy kid flu-shot "Flu shot."
    251125 ivy kid 30-month-well-baby-checkup "Two and a half."
    = 251215 plan meg aetna 2026-01-01
    = 251215 plan ivy aetna 2026-01-01
    260113 ivy kid ear-pain b0 "Woke up screaming, right ear."
    260210 ivy kid ear-pain b0 "The other ear."
    260317 ivy ears ear-infection "Fifth ear infection since daycare started."
    * 5/5/4 "Showed Ivy her own eardrum on the screen. She waved at it."
    260414 me wrist carpal-tunnel "Right hand goes numb at the keyboard."
    260512 me wrist follow-up-visit x3h:conflict "Right hand with the brace."
    260519 me wrist follow-up-visit "Right hand with the brace."
    260526 ivy kid annual-pediatric-checkup "Three-year checkup."
    260616 ivy ears follow-up-visit "Three months, one infection."
    260804 me teeth dental-cleaning "Cleaning."
    260804 meg teeth dental-cleaning next "Cleaning."
    260929 meg lady well-woman-exam am "Yearly exam."
    261020 ivy kid flu-shot "Flu shot."
    261117 me doc annual-physical "Yearly physical."
    261208 me skin wart-removal "Wart on my thumb." a:"Right thumb"
    270112 ivy ears follow-up-visit b30 "Winter check."`
},
{
  id: 'buck-ledbetter', zip: '78227', town: 'San Antonio', street: '9240 W Tumbleweed Notch Ln', area: '210', since: '2025-02-20 11:30',
  about: 'Buck (59) drives a truck between here and Laredo. The road decides: a license physical every year, a sleep mask he must use to keep it, blood pressure measured at rest stops, and a habit of canceling from the cab when a load runs late.',
  traits: ['truck driver', 'sleep apnea and license rules', 'yearly license physical', 'cancels from the road', 'late fees', 'kidney stones'],
  people: 'me Buck Ledbetter 1967-11-14 m ; colonoscopy ; glasses ; meds "Hydrochlorothiazide 25 mg." ; meds "2025-06-10" "Hydrochlorothiazide 25 mg, losartan 50 mg."',
  plans: 'me uhc 2020-01-01',
  care: `
    doc family
    sleepy sleep window=48
    heart cardiologist
    stones urologist
    back chiro
    tooth dentist sp
    eyes optometrist
    lungs pulm`,
  habit: {hours: [11, 12], lead: [3, 12], when: 'any', contact: 'Phone call', answers: 0.25, read: 0.62, reviewDays: [1, 6]},
  log: `
    250303 me doc work-physical "Physical for my commercial license."
    250317 me sleepy sleep-apnea "The license doctor says I have to be tested."
    250331 me sleepy sleep-study "Home test between two runs."
    250421 me sleepy follow-up-visit x4h:conflict "Results."
    250428 me sleepy follow-up-visit "Results."
    250602 me sleepy cpap-follow-up "First month with the mask, need the report for work."
    250610 me doc blood-pressure "158 at a truck stop in Cotulla."
    250708 me doc follow-up-visit x2h:conflict "Four weeks on two pills."
    250722 me doc follow-up-visit "Four weeks on two pills."
    250915 me back back-pain "Low back, fourteen hours in the seat."
    250922/7x2 me back follow-up-visit "Back." "Back, better."
    251013 me stones kidney-stones b1 "Side pain in Laredo, same as in 2019."
    251027 me stones follow-up-visit "After the stone."
    260223 me doc work-physical "Physical for my commercial license."
    * 5/4/5 "Signed the card and circled the number I need to fix."
    260302 me sleepy cpap-follow-up "Yearly report for work."
    260511 me heart chest-discomfort b1 "Tight chest unloading in the heat."
    260525 me heart follow-up-visit "After the stress test."
    260713 me doc follow-up-visit x5h:conflict "Blood pressure."
    260727 me doc follow-up-visit "Blood pressure."
    260914 me eyes eye-exam "Night signs are fuzzy."
    261012 me doc flu-shot "Flu shot."
    261116 me heart follow-up-visit "Six-month check."
    261221 me sleepy follow-up-visit b11 early "Mask leaks since the new cushion."
    270222 me doc work-physical b66 "Physical for my commercial license."`
},
{
  id: 'valentina-alegria', zip: '78212', town: 'San Antonio', street: '441 E Magnoliaquill Ave', area: '210', since: '2025-01-07 17:45',
  about: 'Valentina (41) sells houses and has met cedar fever every winter of her life. In January 2025 she finally started allergy shots; forty weeks later the season came and went. The migraines are another matter, and she reviews everyone.',
  traits: ['allergy shots for cedar', 'weekly visits in 2025', 'migraines', 'reviews most of her visits', 'real estate hours', 'keeps some dates outside the App'],
  people: 'me Valentina Alegria 1985-01-21 f ; allergies ; contacts ; dental "Within 6 months" ; meds "Fexofenadine in winter." ; meds "2025-10-14" "Fexofenadine in winter, propranolol 40 mg."',
  plans: 'me cigna 2023-01-01 ; me dental3 2023-01-01',
  care: `
    shots allergist
    head neuro
    doc internist f
    nose ent
    face plastic sp
    teeth dentist
    lady gyn f
    calm therapist f`,
  habit: {hours: [17, 19], lead: [2, 10], when: 'am', contact: 'Text message', pharmacy: 'The one beside my office.', answers: 0.5, read: 0.93, reviewDays: [0, 1]},
  log: `
    250114 me shots allergy-testing "Cedar fever, thirty winters in a row."
    * 5/5/4 "Forty-two pokes and a good laugh about it."
    250128 me shots follow-up-visit "Deciding about shots."
    250204/7x7 me shots allergy-shots once "Shot 1." "Shot 2." "Shot 3." "Shot 4." "Shot 5." "Shot 6." "Shot 7."
    250422/28x4 me shots allergy-shots "Monthly shot." "Monthly shot, arm swelled a little last time." "Monthly shot." "Monthly shot. I will set up the next ones at the desk."
    250603 me nose sinus-problems "Pressure behind the eyes in June, that is new."
    * 4/5/5 "A camera up the nose is a strange way to make a friend."
    250916 me head migraines "Headaches, not my sinuses. Left side, twice a week."
    251014 me head follow-up-visit "Four weeks of a diary."
    251209 me teeth dental-cleaning "Cleaning."
    260113 me shots allergy-shots "Monthly shot. Booked here, I lost the card with my dates."
    * 5/5/5 "First January of my life without a box of tissues in the car."
    260127 me head follow-up-visit "Three months on the pill, down to four a month."
    260310 me face botox-and-fillers x2d:cost "Asking about botox for the migraines and, fine, the forehead."
    260421 me shots allergy-shots "Monthly shot, I missed the one on my card."
    260519 me lady well-woman-exam "Yearly exam."
    260630 me shots allergy-shots "Monthly shot, back from two weeks away."
    260811 me head follow-up-visit mv1d>260818 "Half-year check."
    * 5/5/5 "Drove over from an empty new house and left with a plan for the winter."
    260922 me teeth dental-cleaning "Cleaning."
    261110 me shots allergy-shots "Shot before the season, and new dates for the card."
    270112 me head follow-up-visit b26 "Yearly look at the diary."
    270119 me shots allergy-shots b30 "Cedar season."`
}
];
