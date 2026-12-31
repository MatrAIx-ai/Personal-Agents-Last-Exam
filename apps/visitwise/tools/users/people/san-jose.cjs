'use strict';
// San Jose: ten households.
module.exports = [
{
  id: 'kenji-morishige', zip: '95129', town: 'San Jose', street: '1174 Bluepointwick Ave', area: '408', since: '2025-01-21 22:05',
  about: 'Kenji (34) writes compilers and measures his recovery in keystrokes per hour. Both wrists since January 2025: splints, a nerve test, therapy, one injection, a new keyboard. By 2026 he comes for teeth and trays, and once for the wrist, out of loyalty.',
  traits: ['software engineer', 'carpal tunnel in both hands', 'nerve test', 'clear aligners', 'busy first year, quiet second', 'evenings'],
  people: 'me Kenji Morishige 1992-12-17 m ; glasses ; contacts ; dental "6 to 12 months ago" ; meds "Naproxen when needed."',
  plans: 'me aetna 2020-01-01 ; me dental 2020-01-01',
  care: `
    wrist hand
    test physiatrist
    move pt
    needles acupuncture sp
    doc internist
    smile orthodontist
    teeth dentist
    eyes optometrist
    calm psychologist`,
  habit: {hours: [21, 22], lead: [5, 18], when: 'late', contact: 'Email', answers: 0.45, read: 0.84, reviewDays: [1, 5]},
  log: `
    250204 me doc annual-physical "Yearly physical, and both hands go numb at the keyboard."
    250218 me wrist carpal-tunnel "Both wrists, right is worse. 9,000 keystrokes a day."
    250304 me test emg-test "Nerve test for both hands."
    250318 me wrist follow-up-visit "Going over the nerve test."
    250325 me move pt-evaluation "Both wrists."
    250401/7x5 me move follow-up-visit "Nerve glides." "Desk height." "4,000 keystrokes." "Rest timer." "6,000 keystrokes."
    * 5/5/5 @5 "A chart, a timer and patience. It worked in that order."
    250506 me needles acupuncture-session "Forearms."
    250520 me needles acupuncture-session x3h:conflict "Forearms."
    250617 me wrist follow-up-visit "Injection for the right wrist."
    250805 me wrist follow-up-visit "Seven weeks after the injection."
    250916 me calm stress "On call every third week."
    250930/14x3 me calm follow-up-visit "Second session." "Turned off the phone on Sunday." "Changed teams."
    251118 me teeth dental-cleaning "Cleaning."
    260210 me smile clear-aligner-consultation "Lower teeth are moving."
    260324 me smile follow-up-visit "First trays."
    260519 me smile follow-up-visit "New trays."
    260714 me smile follow-up-visit mv2d>260721 "New trays."
    260908 me smile follow-up-visit "New trays."
    261020 me teeth dental-cleaning "Cleaning."
    261110 me wrist follow-up-visit "One year without symptoms, checking in anyway."
    270112 me smile follow-up-visit b30 "Last trays."`
},
{
  id: 'thuy-quach', zip: '95122', town: 'San Jose', street: '2043 Goldapple Notch Ln', area: '408', since: '2025-01-14 07:10', language: 'Vietnamese',
  about: 'Thuy (70) and Bao (74) garden before breakfast and see doctors before lunch. His cough became COPD in 2025, her sugar has been steady for years; a hearing test ended an argument about the television. Their son set the account up and never logs in.',
  traits: ['retired couple', 'Vietnamese interpreter for both', 'COPD found in 2025', 'mornings only', 'same doctor, same day', 'Medicare'],
  people: `
    me Thuy Quach 1956-05-15 f ; interpreter Vietnamese ; diabetes ; glasses ; colonoscopy ; meds "Metformin 500 mg twice a day, simvastatin 20 mg."
    bao Bao Quach 1952-04-02 m spouse ; interpreter Vietnamese ; glasses ; meds "Aspirin." ; meds "2025-04-15" "Tiotropium inhaler, albuterol when needed, aspirin."`,
  plans: 'me medicare 2021-05-01 ; bao medicare 2017-04-01',
  care: `
    doc internist
    lungs pulm
    ears audiologist
    eyes ophthalmologist
    feet podiatrist
    water urologist
    skin derm
    teeth dentist sp`,
  habit: {hours: [7, 9], lead: [9, 30], when: 'early', contact: 'Phone call', answers: 0.6, read: 0.93, reviewDays: [3, 9]},
  log: `
    250204 me doc annual-physical "Once a year, both of us together."
    250204 bao doc annual-physical next "Yearly visit, he coughs all winter."
    250318 bao lungs lingering-cough "Cough for two winters, he smoked until 1999."
    250415 bao lungs follow-up-visit "Going over the breathing test."
    250513 me eyes diabetic-eye-exam "Eyes, because of my diabetes."
    250610 me feet diabetic-foot-care "Feet, because of my diabetes."
    250715 bao lungs follow-up-visit "Three months on the inhaler."
    251007 me doc flu-shot "Flu shot."
    251007 bao doc flu-shot next "Flu shot."
    251118 bao ears hearing-test "Television is at 38."
    251202 bao ears hearing-aid-fitting "Television should go down to 20."
    260113 bao lungs shortness-of-breath b1 any "Worse since the cold last week."
    260127 bao lungs follow-up-visit b10 "Two weeks after."
    260210 me doc annual-physical "Once a year, both of us together."
    260210 bao doc annual-physical next "Once a year, he comes along."
    260414 bao water urinary-symptoms "Up four times every night."
    260512 bao water follow-up-visit x2d:better "Nights."
    260519 me eyes diabetic-eye-exam "Eyes, because of my diabetes."
    260616 me feet diabetic-foot-care "Feet, because of my diabetes."
    260728 bao lungs follow-up-visit "Half-year check."
    261006 me doc flu-shot "Flu shot."
    261006 bao doc flu-shot next "Flu shot."
    261110 me skin rash "Itchy arms after the tomatoes." a:"Both forearms"
    270126 bao lungs follow-up-visit b40 "Half-year check."
    270209 me doc annual-physical b55 "Yearly visit."
    270209 bao doc annual-physical next "Once a year, he comes along."`
},
{
  id: 'priya-narasimhan', zip: '95110', town: 'San Jose', street: '455 Orchardquill St Apt 1807', area: '669', since: '2025-04-29 21:20',
  about: 'Priya (37) founded a company and sold it in the spring of 2026. Before: therapy by video between investor calls, seven canceled visits, fees she did not notice. After: a physical, a dentist, a gynecologist, a hiking knee, in that order.',
  traits: ['startup founder', 'seven cancellations', 'video therapy', 'before and after a sale', 'plan change after selling the company', 'many unread notices'],
  people: 'me Priya Narasimhan 1989-10-04 f ; glasses ; allergies ; therapy ; dental "More than a year ago" ; meds "2026-06-10" "None."',
  plans: 'me blue 2023-01-01',
  care: `
    calm therapist video sp
    doc internist takes=blue,market
    teeth dentist
    lady gyn f takes=market
    sleepy sleep takes=blue
    knee ortho takes=market
    skin derm takes=market
    move pt takes=market
    head neuro takes=blue`,
  habit: {hours: [22, 22], lead: [2, 10], when: 'any', contact: 'Email', answers: 0.15, read: 0.4, reviewDays: [0, 9]},
  log: `
    250506 me calm stress v "I wake up at four and answer email so it stops."
    250520 me calm follow-up-visit v x1h:conflict "The board, again."
    250603/14x2 me calm follow-up-visit v "Fundraising." "Fundraising, still."
    250708 me calm follow-up-visit v x2h:conflict "Fundraising, closed."
    250722 me calm follow-up-visit v "It closed. I felt nothing."
    250819 me doc annual-physical x1h:conflict "First in four years."
    250909 me calm follow-up-visit v "Hiring."
    250923 me doc annual-physical x3h:conflict "First in four years, second try."
    251014 me head migraines "Headache every Friday."
    251111 me head follow-up-visit x2h:conflict "Headaches."
    251202 me sleepy trouble-sleeping "Three hours, then the ceiling."
    260113 me sleepy follow-up-visit x1h:conflict "Sleep log."
    260127 me calm follow-up-visit v "Somebody wants to buy it."
    260224 me calm follow-up-visit v x1h:conflict "In a data room all day."
    260414 me calm follow-up-visit v "It is sold. I slept nine hours."
    * 5/5/5 "Three canceled calls and one sold company later, still my hour of the week."
    = 260520 plan me market 2026-06-01
    260610 me doc annual-physical "First in five years. Nothing on my calendar."
    = 260612 plan me dental 2026-07-01
    260714 me teeth dental-cleaning "It has been a while."
    260804 me lady well-woman-exam "Yearly exam, let us call it that."
    260922 me knee knee-pain "Right knee. I hike now."
    261006 me move pt-evaluation "Right knee."
    261013/7x3 me move follow-up-visit "Second visit." "Third visit." "Downhill without pain."
    261117 me skin skin-check "Skin check, I hike without a hat." a:"Everywhere"
    270126 me teeth dental-cleaning b45 "Six-month cleaning. I am a person who does that."`
},
{
  id: 'hetal-bhavsar', zip: '95131', town: 'San Jose', street: '1688 Persimmonwick Ct', area: '408', since: '2025-02-10 20:00',
  about: 'Hetal (36) and Jignesh (38) had been trying for two years when the account began; after tests, a small fibroid operation and a lot of waiting, Aarav was born September 3, 2026. Her mother\'s arrival in August is in the notes, twice.',
  traits: ['long road to a pregnancy', 'fibroid surgery', 'baby born September 2026', 'baby on the father\'s plan', 'first visits for a newborn', 'mother-in-law\'s advice declined'],
  people: `
    me Hetal Bhavsar 1990-03-03 f ; glasses ; lmp "November 27, 2025" ; dental "Within 6 months" ; meds "Folic acid." ; meds "2026-01-20" "Prenatal vitamin."
    jig Jignesh Bhavsar 1988-11-11 m spouse ; allergies ; dental "Within 6 months"
    aar Aarav Bhavsar 2026-09-03 m child`,
  plans: 'me blue 2019-01-01 ; jig aetna 2018-01-01 ; me dental 2019-01-01 ; jig dental2 2018-01-01',
  care: `
    lady obgyn f
    sugar endocrinologist
    kid pediatrician
    doc family f
    docJ internist
    feed dietitian sp
    teeth dentist
    needles acupuncture sp
    move pt f`,
  habit: {hours: [20, 21], lead: [6, 22], when: 'any', contact: 'Text message', answers: 0.6, read: 0.96, reviewDays: [1, 9]},
  log: `
    250225 me lady fertility-consultation "Two years of trying."
    250318 me lady follow-up-visit "Results. A fibroid, they say."
    250408 me sugar thyroid "The clinic wants the thyroid checked."
    250506 me lady follow-up-visit "Deciding about the operation."
    250617 me lady follow-up-visit "Two weeks after the fibroid came out."
    250729 me needles fertility-support "A friend swears by it."
    250805/7x3 me needles acupuncture-session "Second time." "Third time." "Fourth time."
    250923 jig docJ annual-physical "Checkup, on request."
    251021 me teeth dental-cleaning "Cleaning."
    260122 me lady first-pregnancy-visit b6 "About eight weeks. I have taken four tests."
    260219 me lady prenatal-care "12 weeks."
    260319 me lady prenatal-care "16 weeks."
    260416 me lady prenatal-care "20 weeks."
    260514 me lady prenatal-care "24 weeks."
    260611 me lady prenatal-care "28 weeks."
    260623 me lady prenatal-care x2d:conflict "30 weeks."
    260630 me lady prenatal-care "31 weeks."
    260716 me lady prenatal-care "33 weeks."
    260730 me lady prenatal-care "35 weeks."
    260813/7x3 me lady prenatal-care "37 weeks, my mother has landed." "38 weeks." "39 weeks."
    * 5/5/5 @3 "Sixteen visits, and never once a rushed one."
    = 260905 add aar
    = 260905 plan aar aetna 2026-09-03
    260908 aar kid 3-7-day-well-baby-checkup b1 "Five days old."
    260918 aar kid 2-week-well-baby-checkup "Two weeks."
    261006 aar kid 1-month-well-baby-checkup "One month."
    261015 me lady follow-up-visit "Six weeks after the birth."
    261105 aar kid 2-month-well-baby-checkup "Two months."
    270105 aar kid 4-month-well-baby-checkup b30 "Four months."`
},
{
  id: 'monique-desrosiers', zip: '95123', town: 'San Jose', street: '612 Heronquarry Way', area: '408', since: '2025-01-28 19:15', language: 'French',
  about: 'Monique (42) knew at three that Elliot (6) saw the world differently, and the evaluation in May 2025 agreed: autism. Speech therapy every other week, one dentist he will open his mouth for, and a mother who sends a page about him before every first visit.',
  traits: ['child with autism', 'single mother', 'a page of notes before each first visit', 'same time, same day, same person', 'speech therapy all year', 'quiet waiting time asked for'],
  people: `
    me Monique Desrosiers 1984-07-16 f ; contacts ; dental "Within 6 months" ; meds "2026-03-01" "Sertraline 25 mg."
    ell Elliot Desrosiers 2020-04-19 m child ; allergies ; dental "Not sure"`,
  plans: 'me uhc 2019-01-01 ; ell uhc 2020-04-19 ; me dental 2019-01-01 ; ell dental 2022-01-01',
  care: `
    kid pediatrician
    speech speech
    test psychologist
    kidteeth dentist
    tummy gi
    mind therapist f
    doc family f
    eyes optometrist`,
  habit: {hours: [19, 21], lead: [10, 30], when: 'late', contact: 'Email', answers: 0.8, read: 0.97, reviewDays: [2, 5]},
  log: `
    250211 ell kid developmental-delay b10 n:"He is four, does not like to be touched without warning, loves elevators." "Speech and play are different from his friends."
    250311 ell speech speech-evaluation n:"Please tell him what comes next. Counting down helps." "Repeats whole films, rarely asks for water."
    250325/14x6 ell speech speech-therapy "Asking for help." "First, then." "Pictures for lunch." "Said no with a word." "Taking turns." "Asked for the elevator."
    * 5/5/5 @6 "He asked. With a sentence. To ride an elevator, but still."
    250520 ell test psychological-testing b30 n:"Morning is best. He will want to see the elevator first." am "Evaluation for autism."
    250610 ell test follow-up-visit x1d:other "Results."
    250617 ell test follow-up-visit "Results, and what the school needs."
    250715 ell kidteeth dental-cleaning n:"First dentist in two years. Lights bother him, counting helps." "First cleaning in a long time."
    250909/28x4 ell speech speech-therapy "Kindergarten words." "Playground words." "Said hello to a boy named Theo." "Knock-knock jokes."
    251021 ell kid flu-shot "Flu shot, two people to hold hands."
    260113 ell kidteeth dental-cleaning "Six-month cleaning."
    260217 me doc anxiety "I run on lists and four hours of sleep."
    260303 me mind stress "My doctor suggested it."
    260317/14x2 me mind follow-up-visit "Second visit." "An evening off, first in a year."
    260421 ell kid annual-pediatric-checkup "Six-year checkup."
    260512 ell speech speech-therapy "End of the school year."
    260721 ell kidteeth dental-cleaning "Six-month cleaning."
    260915 ell speech speech-therapy mv2d>260922 "First grade."
    261020 ell kid flu-shot "Flu shot, one person this time."
    261117 ell speech speech-therapy "Telling about his day."
    270119 ell kidteeth dental-cleaning b45 "Six-month cleaning."
    270126 ell speech speech-therapy b40 "Winter check."`
},
{
  id: 'ramon-batungbakal', zip: '95132', town: 'San Jose', street: '3390 Quarrystonewick Dr', area: '408', since: '2025-01-23 15:45',
  about: 'Ramon (51) works in a chip plant and has had asthma since Manila. In August 2025 smoke from the hills put him in urgent care twice; a lung doctor took over, his wife banned incense, and his inhaler now lives in three places.',
  traits: ['asthma in the smoke season', 'swing shift', 'urgent care twice', 'lung test every half year', 'allergy shots considered and declined', 'prefers mid-afternoon'],
  people: 'me Ramon Batungbakal 1975-08-08 m ; allergies ; glasses ; colonoscopy ; dental "6 to 12 months ago" ; meds "Albuterol inhaler." ; meds "2025-09-02" "Budesonide-formoterol inhaler twice a day, albuterol when needed."',
  plans: 'me uhc 2016-01-01 ; me dental2 2016-01-01',
  care: `
    doc family
    fast urgent
    lungs pulm
    itch allergist
    teeth dentist
    back chiro
    eyes optometrist
    gut gi
    heart cardiologist`,
  habit: {hours: [13, 14], lead: [3, 14], when: 'pm', contact: 'Text message', answers: 0.35, read: 0.79, reviewDays: [1, 4]},
  log: `
    250211 me doc annual-physical "Yearly physical for the plant."
    250408 me itch seasonal-allergies "Every spring, eyes and chest."
    250422 me itch allergy-testing "To see what it is."
    250506 me itch follow-up-visit "Shots or no shots."
    250812 me fast fever-or-flu b0 any "Smoke. Coughing and tight since yesterday."
    250826 me fast fever-or-flu b0 any "Smoke again, coughing all shift."
    250902 me lungs asthma b3 "Asthma since I was a boy, two bad days in August."
    * 5/5/5 "Watched me use my inhaler and showed me a better way after thirty years."
    251007 me lungs breathing-test "Breathing test."
    251014 me doc flu-shot "Flu shot."
    251104 me teeth dental-cleaning "Cleaning."
    260210 me doc annual-physical "Yearly physical for the plant."
    260303 me lungs follow-up-visit "Half-year check."
    260414 me back back-pain "Lifting wafer boxes."
    260421/7x3 me back follow-up-visit "Second visit." "Third visit." "Last visit."
    260609 me gut colonoscopy-consultation x3h:conflict "Overdue at 50."
    260623 me gut colonoscopy-consultation "Overdue at 50."
    260804 me lungs follow-up-visit "Before the smoke."
    260908 me eyes eye-exam "Reading gauges."
    260929 me lungs follow-up-visit mv1d>261006 "After the smoke, no urgent care this year."
    261020 me doc flu-shot "Flu shot."
    261110 me teeth dental-cleaning "Cleaning."
    270112 me gut follow-up-visit b30 "Results from the test in December."
    270209 me doc annual-physical b56 "Yearly physical for the plant."`
},
{
  id: 'estelle-vandermolen', zip: '95125', town: 'San Jose', street: '1521 Willowglasswick Ave', area: '408', since: '2025-01-07 09:05',
  about: 'Estelle (78) is losing the middle of her sight and Hugo (81) reads to her. Shots in the eye every six weeks have held the line since March 2025; his heart valve was replaced in June 2026, and for a month their daughter drove both.',
  traits: ['macular degeneration', 'eye shots every six weeks', 'heart valve replaced in 2026', 'husband reads the forms aloud', 'Medicare Advantage and Original Medicare', 'daughter helped for a month'],
  people: `
    me Estelle Vandermolen 1948-06-26 f ; glasses ; allergies ; dental "Within 6 months" ; meds "Eye vitamins, amlodipine 5 mg."
    hug Hugo Vandermolen 1945-02-28 m spouse ; glasses ; meds "Furosemide 20 mg, metoprolol 25 mg." ; meds "2026-06-20" "Aspirin, metoprolol 25 mg."`,
  plans: 'me medicare 2013-06-01 ; hug advantage 2012-01-01',
  care: `
    ret retina
    heart cardiologist
    doc internist takes=medicare,advantage
    lowv ophthalmologist
    ears audiologist
    rehab pt
    teeth dentist sp
    feet podiatrist`,
  habit: {hours: [9, 10], lead: [12, 38], when: 'am', contact: 'Phone call', answers: 0.7, read: 0.95, reviewDays: [2, 14]},
  log: `
    250225 me ret eye-exam "The middle of the page is gray in my right eye."
    250311/42x7 me ret follow-up-visit "First shot." "Second shot." "Third shot, letters are back." "Six-week shot." "Six-week shot." "Six-week shot." "Six-week shot."
    * 5/5/5 @3 "I read my own birthday card."
    250610 hug heart heart-checkup "He stops halfway up our street."
    250909 hug heart follow-up-visit "Three months, valve is tighter."
    251014 me doc flu-shot "Flu shot."
    251014 hug doc flu-shot next "Flu shot."
    251118 me lowv glasses-prescription "Brighter glasses for cooking."
    260113/42x4 me ret follow-up-visit "Six-week shot." "Six-week shot." "Six-week shot." "Six-week shot."
    260310 hug heart follow-up-visit "Deciding about the valve."
    260512 hug doc pre-surgery-checkup "Checkup before the new heart valve on June 9."
    260623 hug heart follow-up-visit "Two weeks with the new valve."
    260707 hug rehab pt-evaluation "Walking again after the valve."
    260714/7x3 hug rehab follow-up-visit "To the corner." "To the bakery." "Up our street, no stop."
    * 5/5/5 @3 "He bought two croissants to prove it."
    260630/42x4 me ret follow-up-visit "Six-week shot, our daughter drives." "Six-week shot." "Six-week shot." "Six-week shot."
    261013 me doc flu-shot "Flu shot."
    261013 hug doc flu-shot next "Flu shot."
    261215 hug heart follow-up-visit "Half-year valve check."
    270105 me ret follow-up-visit b20 "Nine-week shot, they spread them out."`
},
{
  id: 'naoko-hiraishi', zip: '95124', town: 'San Jose', street: '2875 Camelliaquill Row', area: '408', since: '2025-05-07 18:15',
  about: 'Naoko (45) and Daniel (47) follow Erika (16), who is ranked in state tennis and has the elbow to prove it. Court season decides the calendar; in 2026 a growth of ambition brought a dietitian, a psychologist and, finally, two weeks off.',
  traits: ['teenage tennis player', 'overuse injury', 'season decides the calendar', 'sports psychologist', 'parents book, she answers the form', 'mother\'s own frozen shoulder'],
  people: `
    me Naoko Hiraishi 1981-01-10 f ; glasses ; dental "Within 6 months"
    dan Daniel Hiraishi 1979-08-23 m spouse ; dental "6 to 12 months ago" ; meds "Atorvastatin 10 mg."
    eri Erika Hiraishi 2010-10-13 f child ; contacts ; dental "Within 6 months"`,
  plans: 'me aetna 2014-01-01 ; dan aetna 2014-01-01 ; eri aetna 2014-01-01 ; me dental 2014-01-01 ; dan dental 2014-01-01 ; eri dental 2014-01-01',
  care: `
    arm sports
    move pt
    kid pediatrician
    food dietitian
    mind psychologist
    sho ortho
    teeth dentist
    docD internist
    eyes optometrist
    lady gyn f`,
  habit: {hours: [17, 19], lead: [4, 16], when: 'late', contact: 'Email', answers: 0.55, read: 0.9, reviewDays: [1, 4]},
  log: `
    250520 eri arm sports-injury b3 "Inside of the right elbow, serving 300 balls a week."
    250603 eri move pt-evaluation "Right elbow."
    250610/7x4 eri move follow-up-visit "Ice and bands." "Forehand only." "Half serves." "Full serves, half as many."
    250805 eri kid sports-physical "Tennis team form."
    250909 eri arm follow-up-visit "Elbow, season starts."
    251021 eri teeth dental-cleaning "Cleaning."
    251021 me teeth dental-cleaning next "Cleaning."
    260113 eri arm tendon-pain "Elbow again, she changed racquets."
    260127 eri food sports-nutrition "Two practices a day and crackers for lunch."
    260217 eri food follow-up-visit mv1d>260224 "Lunch is lunch now."
    260310 eri mind stress "Lost four finals. Cries in the car, not on the court."
    260324/14x3 eri mind follow-up-visit "Second session." "Lost a final and ate dinner." "Took a weekend off."
    * 5/5/5 @3 "My daughter laughed about a double fault."
    260407 me sho shoulder-pain "Left shoulder, cannot fasten anything behind my back."
    260421 me sho follow-up-visit "Left shoulder is frozen."
    260428 me move shoulder-pain "Left frozen shoulder."
    260505/7x3 me move follow-up-visit "Second visit." "Third visit." "Can reach the zipper."
    260804 eri kid sports-physical "Tennis team form."
    260922 dan docD annual-physical "Yearly physical, before anyone nags."
    261020 eri teeth dental-cleaning "Cleaning."
    261020 me teeth dental-cleaning next "Cleaning."
    261201 eri arm follow-up-visit "End of the season, elbow check."
    270112 eri arm follow-up-visit b26 "Ready for spring?"`
},
{
  id: 'irina-volobueva', zip: '95126', town: 'San Jose', street: '938 Stockyardwick Bend', area: '669', since: '2025-01-30 12:30', language: 'Russian',
  about: 'Irina (54) had her thyroid removed for cancer in 2023 and lives by one number, checked every three months. She plays the cello for a living, so a raspy voice bothers her less than a stiff thumb; both are here. In January 2027 her orchestra changes insurers.',
  traits: ['thyroid cancer survivor', 'blood test every three months', 'musician', 'voice and hands', 'employer changes insurers in January 2027', 'visit booked under the old plan'],
  people: 'me Irina Volobueva 1972-03-22 f ; interpreter Russian ; allergies ; records ; glasses ; colonoscopy ; dental "Within 6 months" ; meds "Levothyroxine 125 mcg, calcium." ; meds "2026-02-03" "Levothyroxine 112 mcg, calcium."',
  plans: 'me aetna 2014-09-01 ; me dental 2014-09-01',
  care: `
    gland endocrinologist takes=aetna not=cigna
    onc oncologist
    voice ent
    hand hand
    speech speech sp
    doc internist
    lady gyn f
    teeth dentist
    bones rheum`,
  habit: {hours: [11, 13], lead: [12, 32], when: 'am', contact: 'Email', answers: 0.65, read: 0.94, reviewDays: [2, 7]},
  log: `
    250211 me gland thyroid "Thyroid removed in 2023. I need the number every three months."
    250304 me onc cancer-survivorship "Yearly visit, two years after."
    250513 me gland follow-up-visit "Three-month number."
    250610 me voice voice-problems "Raspy since the operation, worse on tour."
    250701 me speech voice-problems "Exercises for the voice."
    250708/14x3 me speech follow-up-visit "Second visit." "Third visit." "Sang Happy Birthday."
    250812 me gland follow-up-visit "Three-month number."
    251104 me gland follow-up-visit "Three-month number, heart races."
    251118 me hand trigger-finger "Left thumb catches on the C string."
    251209 me hand follow-up-visit "Injection for the thumb."
    * 5/5/5 "Asked me to bring the bow. Nobody ever asks for the bow."
    260203 me gland follow-up-visit "Lower dose."
    260303 me onc follow-up-visit "Yearly visit, three years after."
    260505 me gland follow-up-visit "Three-month number."
    260602 me lady well-woman-exam "Yearly exam."
    260804 me gland follow-up-visit mv4d>260811 "Three-month number, back from festivals."
    260922 me teeth dental-cleaning "Cleaning."
    261020 me doc flu-shot "Flu shot."
    261110 me gland follow-up-visit "Three-month number."
    261215 me hand follow-up-visit x1d:better "Thumb."
    270209 me gland follow-up-visit b70 oldplan "Three-month number."
    270302 me onc follow-up-visit b100 oldplan "Yearly visit, four years after."
    = 261213 plan me cigna 2027-01-01`
},
{
  id: 'meera-kulkarni', zip: '95134', town: 'San Jose', street: '250 Riverlarkquill Ter Apt 412', area: '408', since: '2025-10-14 21:40',
  about: 'Meera (32) and Aditya (34) joined in October 2025, six months pregnant and far from both families. Ishaan was born January 17, 2026. Meera\'s wrist, sore from lifting him, and Aditya\'s back, sore from the crib, are the only visits not about the baby.',
  traits: ['newborn in January 2026', 'joined in the third trimester', 'both parents sore from lifting', 'grandparents by video call', 'baby\'s eczema', 'five visits in the first six weeks'],
  people: `
    me Meera Kulkarni 1994-04-26 f ; lmp "April 12, 2025" ; meds "Prenatal vitamin, iron." ; meds "2026-05-01" "None."
    adi Aditya Kulkarni 1992-06-05 m spouse ; glasses
    ish Ishaan Kulkarni 2026-01-17 m child ; allergies`,
  plans: 'me cigna 2023-01-01 ; adi cigna 2023-01-01',
  care: `
    lady obgyn f
    kid pediatrician
    skin derm
    wrist hand
    back chiro
    feed dietitian sp
    doc family f
    docA family
    mind therapist f`,
  habit: {hours: [21, 22], lead: [3, 15], when: 'any', contact: 'Text message', answers: 0.65, read: 0.95, reviewDays: [1, 6]},
  log: `
    251023 me lady prenatal-care b8 "28 weeks, new to this office."
    251106 me lady prenatal-care "30 weeks."
    251120 me lady prenatal-care "32 weeks."
    251204 me lady prenatal-care "34 weeks."
    251218 me lady prenatal-care "36 weeks."
    251229 me lady prenatal-care "37 weeks."
    260106 me lady prenatal-care "38 weeks."
    260113 me lady prenatal-care "39 weeks."
    = 260119 add ish
    = 260119 plan ish cigna 2026-01-17
    260121 ish kid 3-7-day-well-baby-checkup b1 "Four days old, a little yellow."
    260123 ish kid jaundice b1 "Yellow again, second check."
    260202 ish kid 2-week-well-baby-checkup "Two weeks."
    260217 ish kid 1-month-well-baby-checkup "One month."
    260227 me lady follow-up-visit "Six weeks after the birth."
    * 5/5/5 "Asked how I was before asking how he was."
    260319 ish kid 2-month-well-baby-checkup "Two months."
    260414 me wrist hand-or-wrist-pain "Left wrist, from lifting him."
    260505 me wrist follow-up-visit "Left wrist with the splint."
    260519 ish kid 4-month-well-baby-checkup "Four months."
    260609 ish skin eczema "Red patches on his cheeks and legs." a:"Cheeks, backs of the knees"
    260630 adi back back-pain "Lower back, from bending into the crib."
    260707 adi back follow-up-visit x2h:conflict "Back."
    260721 ish kid 6-month-well-baby-checkup "Six months, first mango."
    260825 ish skin follow-up-visit "Skin after the summer." a:"Cheeks, backs of the knees"
    261020 ish kid 9-month-well-baby-checkup "Nine months."
    261027 ish kid flu-shot "Flu shot."
    270119 ish kid 12-month-well-baby-checkup b36 "One year old."`
}
];
