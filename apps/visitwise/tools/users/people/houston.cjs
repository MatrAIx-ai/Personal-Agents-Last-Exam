'use strict';
// Houston: ten households.
module.exports = [
{
  id: 'adaeze-obi', zip: '77077', town: 'Houston', street: '12418 Silverleaf Notch Dr', area: '832', since: '2025-08-11 21:20',
  about: 'Adaeze (40), Kelechi (43) and their three children moved from Lagos to Houston in August 2025 for his job. The first three months are a wall of first visits: records, vaccines, school forms, dentists for five. Then it goes quiet.',
  traits: ['moved from abroad in August 2025', 'five first visits in one autumn', 'school vaccines', 'family trip home with travel vaccines', 'sickle cell trait check', 'mother books for everyone'],
  people: `
    me Adaeze Obi 1986-06-23 f ; glasses ; records ; dental "More than a year ago"
    kel Kelechi Obi 1983-02-11 m spouse ; dental "More than a year ago" ; meds "2025-09-23" "Lisinopril 10 mg."
    kam Kamsi Obi 2012-03-30 f child ; dental "Not sure" ; vaccines "Not sure" ; vaccines "2025-11-01" "Yes"
    tob Tobenna Obi 2015-08-17 m child ; dental "Not sure" ; vaccines "Not sure" ; vaccines "2025-11-01" "Yes" ; allergies
    som Somto Obi 2020-12-24 m child ; dental "Not sure" ; vaccines "No" ; vaccines "2025-12-01" "Yes"`,
  plans: 'me cigna 2025-08-01 ; kel cigna 2025-08-01 ; kam cigna 2025-08-01 ; tob cigna 2025-08-01 ; som cigna 2025-08-01 ; me dental 2025-08-01 ; kel dental 2025-08-01 ; kam dental 2025-08-01 ; tob dental 2025-08-01 ; som dental 2025-08-01',
  care: `
    kids pediatrician group
    doc family f
    teeth dentist
    kidteeth kidsdentist
    blood hematologist
    heart cardiologist
    trip travel
    eyes optometrist
    lady gyn f
    wish obgyn closed`,
  habit: {hours: [20, 22], lead: [4, 13], when: 'any', contact: 'Email', answers: 0.8, read: 0.97, reviewDays: [1, 6]},
  log: `
    250818 kam kids new-pediatric-patient-visit b5 "New to the country. School starts next week and wants a vaccine record."
    250818 tob kids new-pediatric-patient-visit next "New to the country, same as his sister."
    250818 som kids new-pediatric-patient-visit next "New to the country, starts pre-kindergarten."
    * 5/5/4 "Three children, three vaccine cards from another country, and it all made sense by noon."
    250909 som kids childhood-vaccines "Second round of the missing vaccines."
    250923 kel doc new-patient-visit "Blood pressure tablets from home are finished."
    250930 me doc new-patient-visit "First visit here."
    251014 kam kidteeth dental-cleaning "First cleaning in Houston."
    251014 tob kidteeth dental-cleaning next "First cleaning in Houston."
    251014 som kidteeth childs-first-dental-visit next "First dental visit ever."
    251028 tob kids flu-shot "Flu shots."
    251028 kam kids flu-shot next "Flu shot."
    251028 som kids flu-shot next "Flu shot, and the last missing vaccine."
    251118 me teeth dental-cleaning "Cleaning."
    251118 kel teeth dental-cleaning next "Cleaning."
    251209 tob blood abnormal-blood-count "The school screening mentioned sickle cell trait."
    260310 kel heart heart-checkup "My father died of his heart at 58."
    260414 kam eyes eye-exam "Cannot read the whiteboard."
    260602 me trip travel-vaccines "Going home for five weeks in July, all of us."
    260609 kam trip travel-vaccines "Malaria tablets and one shot before the trip."
    260609 tob trip travel-vaccines next "Same trip."
    260609 som trip travel-vaccines next "Same trip."
    260818 kam kids sports-physical "Volleyball form."
    260818 som kids well-child-checkup next "Yearly checkup."
    260922 kel doc follow-up-visit mv3d>260929 "Yearly blood pressure visit."
    261020 som kids flu-shot "Flu shots."
    261020 tob kids flu-shot next "Flu shot."
    261020 kam kids flu-shot next "Flu shot."
    = 261020 save wish
    261110 me lady well-woman-exam "Yearly exam."
    270119 me doc annual-physical b33 "Yearly physical."`
},
{
  id: 'bich-dao', zip: '77036', town: 'Houston', street: '9317 Kingbird Quarry Ln', area: '281', since: '2025-01-20 20:35', language: 'Vietnamese',
  about: 'Bich (58) and Duc (61) run a dry cleaner six days a week, so care happens on Mondays. Duc has carried hepatitis B since childhood and gets his liver checked twice a year; Bich\'s hands and back pay for forty years of pressing shirts.',
  traits: ['shop owners', 'Mondays only', 'Vietnamese interpreter', 'hepatitis B checks twice a year', 'marketplace plan', 'one of the two always minds the shop'],
  people: `
    me Bich Dao 1968-03-05 f ; interpreter Vietnamese ; glasses ; dental "Not sure" ; meds "Acetaminophen most days."
    duc Duc Dao 1965-10-28 m spouse ; interpreter Vietnamese ; colonoscopy ; meds "Entecavir 0.5 mg every night."`,
  plans: 'me market 2024-01-01 ; duc market 2024-01-01',
  care: `
    liver gi takes=market
    doc family
    hands hand
    back chiro sp
    needles acupuncture sp
    eyes optometrist
    lady gyn f
    teeth dentist sp`,
  habit: {hours: [20, 21], lead: [6, 25], when: 'am', contact: 'Phone call', answers: 0.45, read: 0.86, together: true, reviewDays: [1, 14]},
  log: `
    250203 duc liver liver-problems "Hepatitis B since I was a child. Check twice a year."
    250310 me hands carpal-tunnel "Both hands fall asleep at night."
    250324 me hands follow-up-visit "Two weeks with the night splints."
    250428 me needles acupuncture-session "Neck and hands."
    250505/7x4 me needles acupuncture-session "Second time." "Third time, hands are better." "Fourth time." "Fifth time."
    250630 duc doc annual-physical "Yearly visit."
    250811 duc liver follow-up-visit "Half-year liver check."
    250922 me doc annual-physical "Yearly visit."
    251020 me doc flu-shot "Flu shot."
    251027 duc doc flu-shot "Flu shot."
    260112 me lady well-woman-exam "First exam in many years."
    260209 duc liver follow-up-visit "Half-year liver check."
    260316 me back back-pain "Low back after the busy season."
    260323/7x2 me back follow-up-visit "Second visit." "Third visit."
    260427 duc liver colonoscopy-consultation "Ten years since the last one."
    260615 me eyes eye-exam "Threading a needle is hard now."
    260713 duc doc annual-physical "Yearly visit."
    260817 duc liver follow-up-visit x3d:conflict "Half-year liver check."
    260831 duc liver follow-up-visit "Half-year liver check."
    * 5/5/5 "Numbers are good again. We celebrated with one hour off."
    261019 me doc flu-shot "Flu shot."
    261026 duc doc flu-shot "Flu shot."
    261116 me teeth toothache b2 "Upper right tooth hurts with hot tea."
    270118 me hands follow-up-visit b34 "Right hand sleeps again."
    270222 duc liver follow-up-visit b66 "Half-year liver check."`
},
{
  id: 'rosalind-eubanks', zip: '77004', town: 'Houston', street: '3206 Callawick St', area: '713', since: '2025-01-06 10:10',
  about: 'Rosalind (52) finished breast cancer treatment in November 2024. The account opens with her first follow-up as a survivor: oncology every four months, mammograms, a swollen arm that needs hands-on therapy, and a support she picked herself.',
  traits: ['breast cancer survivor', 'oncology every four months', 'physical therapy for the arm', 'mammogram every autumn', 'brings a notebook', 'works from home'],
  people: 'me Rosalind Eubanks 1974-01-12 f ; allergies ; records ; glasses ; colonoscopy ; dental "Within 6 months" ; meds "Letrozole 2.5 mg." ; meds "2025-10-01" "Letrozole 2.5 mg, calcium, vitamin D."',
  plans: 'me uhc 2019-01-01 ; me dental 2019-01-01',
  care: `
    onc oncologist
    scan mammogram
    arm pt f
    doc internist f
    bones endocrinologist
    talk therapist f
    lady gyn f
    teeth dentist
    skin derm`,
  habit: {hours: [9, 11], lead: [12, 40], when: 'am', contact: 'Email', pharmacy: 'Mail order, 90 days.', answers: 0.9, read: 1, reviewDays: [1, 4]},
  log: `
    250121 me onc cancer-survivorship "First follow-up since radiation ended in November."
    250204 me arm pt-evaluation "Left arm is swollen and heavy since the surgery."
    250211/7x6 me arm follow-up-visit "Second visit, new sleeve." "Third visit." "Fourth visit." "Arm measured, down a centimeter." "Learned to do the massage myself." "Last visit for now."
    * 5/5/5 @6 "I can put on a coat again without a plan."
    = 250326 save arm onc
    250408 me talk life-changes "Everyone says I must be so happy it is over."
    250422/21x4 me talk follow-up-visit "Second session." "Back at book club." "Scan next month, not sleeping." "Good summer."
    250520 me onc follow-up-visit "Four-month visit."
    250617 me bones osteoporosis "Bones, because of the medicine."
    250923 me onc follow-up-visit "Four-month visit."
    251014 me scan mammogram "Yearly mammogram, right side only."
    251028 me doc flu-shot "Flu shot."
    260113 me lady well-woman-exam "Yearly exam."
    260127 me onc follow-up-visit "Four-month visit, two years since the surgery."
    260310 me teeth dental-cleaning "Cleaning."
    260414 me doc annual-physical "Yearly physical."
    260526 me onc follow-up-visit mv5d>260602 "Four-month visit."
    260707 me arm pt-evaluation b4 "Arm is heavy again after a long flight."
    260714/7x2 me arm follow-up-visit "Second visit." "Third visit, back to normal."
    260818 me skin skin-check "The radiated skin and everything else." a:"Chest and left shoulder first"
    260929 me onc follow-up-visit "Four-month visit."
    261013 me scan mammogram "Yearly mammogram, right side only."
    261103 me doc flu-shot "Flu shot."
    270126 me onc follow-up-visit b75 "Four-month visit, three years since the surgery."`
},
{
  id: 'bryce-dunleavy', zip: '77007', town: 'Houston', street: '4611 Fernquill St Unit C', area: '713', since: '2025-03-23 22:45',
  about: 'Bryce (24) sells gym memberships and lives on an app. He forgets visits he booked at eleven at night, misses four in two years, and still gets through a shoulder injury, an acne treatment and a set of clear aligners.',
  traits: ['four missed visits', 'books on impulse at night', 'gym injury', 'acne treatment every month', 'clear aligners', 'still on a parent\'s plan'],
  people: 'me Bryce Dunleavy 2002-07-04 m ; contacts ; dental "6 to 12 months ago" ; meds "2025-06-24" "Isotretinoin 40 mg."',
  plans: 'me blue 2010-01-01 ; me dental2 2010-01-01',
  care: `
    skin derm takes=blue
    joint sports
    rehab pt
    smile orthodontist
    teeth dentist
    doc pa
    food dietitian`,
  habit: {hours: [22, 22], lead: [2, 9], when: 'pm', contact: 'Text message', answers: 0.12, read: 0.45, reviewDays: [0, 0]},
  log: `
    250401 me skin acne "Back and shoulders, had it since high school." a:"Back, shoulders, jaw"
    250513 me skin follow-up-visit miss "Creams did nothing."
    250527 me skin follow-up-visit "Creams did nothing." a:"Back, shoulders, jaw"
    250624/30x5 me skin follow-up-visit "Starting the strong pill." "Month two, dry lips." "Month three." "Month four, back is almost clear." "Month five."
    * 5/4/5 @4 "Wore a tank top to work. That is the review."
    250812 me joint sports-injury "Right shoulder popped during a bench press." a:"Shoulder"
    250821 me rehab shoulder-pain "Right shoulder."
    250828/7x3 me rehab follow-up-visit "Shoulder." "Shoulder, 60 percent." "Shoulder, 80 percent."
    250918 me rehab follow-up-visit miss "Shoulder, last one."
    251211 me skin follow-up-visit x2h:other "Month six."
    251218 me skin follow-up-visit "Month six, last pill."
    260219 me smile clear-aligner-consultation "One crooked tooth in every photo."
    260319 me smile follow-up-visit "First set of trays."
    260430 me smile follow-up-visit "New trays."
    260611 me smile follow-up-visit miss "New trays."
    260618 me smile follow-up-visit "New trays, a week late."
    260730 me teeth dental-cleaning "The aligner office told me to."
    260910 me smile follow-up-visit "New trays."
    260929 me food sports-nutrition "How to gain without the fast food."
    261022 me smile follow-up-visit "New trays."
    261117 me doc flu-shot miss "Flu shot, my mom keeps texting me."
    261222 me smile follow-up-visit b6 "Last trays, I hope."`
},
{
  id: 'maybelle-purvis', zip: '77339', town: 'Kingwood', street: '2107 Whistlingteal Ct', area: '281', since: '2025-02-13 08:30',
  about: 'Maybelle (77) keeps the calendar for herself and Eldon (80), who gave up driving at night. Two cataract operations, a pair of hearing aids and a stubborn heart rhythm later, they have learned to ask for the ten o\'clock slot.',
  traits: ['married 54 years', 'two cataract operations', 'hearing aids', 'atrial fibrillation', 'no driving after dark', 'both on Original Medicare'],
  people: `
    me Maybelle Purvis 1949-08-19 f ; glasses ; colonoscopy ; dental "Within 6 months" ; meds "Levothyroxine 50 mcg, omeprazole."
    eld Eldon Purvis 1946-05-07 m spouse ; glasses ; meds "Warfarin, metoprolol 50 mg." ; meds "2025-05-20" "Apixaban 5 mg twice a day, metoprolol 50 mg."`,
  plans: 'me medicare 2014-08-01 ; eld medicare 2011-05-01',
  care: `
    eyes ophthalmologist
    ears audiologist
    heart cardiologist
    doc internist
    joints rheum
    feet podiatrist
    teeth dentist sp
    lady urogyn`,
  habit: {hours: [8, 10], lead: [11, 33], when: 'am', contact: 'Phone call', pharmacy: 'The grocery store one.', answers: 0.7, read: 0.99, reviewDays: [2, 10]},
  log: `
    250225 eld ears hearing-test sp "He says I mumble. I do not mumble."
    250304 me doc annual-physical "Yearly visit."
    250318 eld ears hearing-aid-fitting sp "Trying them on."
    250401 eld ears follow-up-visit sp "First two weeks with the hearing aids."
    * 5/5/5 "He heard the frogs in the creek and called me outside to listen."
    250415 me eyes cataract-consultation "I cannot thread a needle or read a menu."
    250520 eld heart palpitations b6 "Heart runs away with him when he sits still."
    250603 eld heart follow-up-visit "Two weeks on the new blood thinner."
    250617 me eyes follow-up-visit "One week after the right eye."
    250715 me eyes follow-up-visit "One week after the left eye."
    250909 me joints arthritis "Thumbs and knuckles."
    251007 me doc flu-shot "Flu shot."
    251007 eld doc flu-shot next "Flu shot."
    251202 eld heart follow-up-visit "Half-year heart check."
    260113 me joints follow-up-visit x2d:other "Hands."
    260127 me joints follow-up-visit "Hands."
    260310 me doc annual-physical "Yearly visit."
    260310 eld doc annual-physical next "Yearly visit."
    260421 eld eyes cataract-consultation "His turn, headlights have halos."
    260602 eld heart follow-up-visit "Half-year heart check, before the eye operation."
    260623 eld eyes follow-up-visit "One week after the left eye."
    260818 me lady bladder-control "I plan every trip around the restrooms."
    260915 me lady follow-up-visit "Four weeks of the exercises."
    261006 eld doc flu-shot "Flu shot."
    261006 me doc flu-shot next "Flu shot."
    261103 eld feet ingrown-toenail "Left big toe."
    261201 eld heart follow-up-visit "Half-year heart check."
    270112 me eyes eye-exam b30 "Yearly eye exam."
    270112 eld eyes eye-exam next "Yearly eye exam."`
},
{
  id: 'keisha-thibodeaux', zip: '77021', town: 'Houston', street: '3519 Mossquarry Dr', area: '832', since: '2025-01-30 18:20',
  about: 'Keisha (37) works for the school district and Jaylen (10) is insured through his father. ADHD medicine checks, broken glasses, tonsils out in June 2026. She pays for her own therapy because the good one was not on her list.',
  traits: ['single mother', 'child on his father\'s plan', 'ADHD medicine checks', 'tonsils out in 2026', 'pays for her own therapy', 'late afternoon only'],
  people: `
    me Keisha Thibodeaux 1989-04-16 f ; dental "6 to 12 months ago" ; therapy ; meds "2025-11-05" "Escitalopram 10 mg."
    jay Jaylen Thibodeaux 2016-02-29 m child ; glasses ; dental "Within 6 months" ; meds "Lisdexamfetamine 20 mg on school days." ; meds "2025-09-10" "Lisdexamfetamine 30 mg on school days."`,
  plans: 'me blue 2020-09-01 ; jay aetna 2016-03-01 ; me dental 2020-09-01 ; jay dental2 2018-01-01',
  care: `
    kid pediatrician
    mind kidspsychiatrist
    throat kidsent
    eyes optometrist window=48
    kidteeth kidsdentist
    doc family f
    talk psychologist f sp
    teeth dentist`,
  habit: {hours: [17, 19], lead: [5, 21], when: 'late', contact: 'Text message', answers: 0.5, read: 0.83, reviewDays: [0, 6]},
  log: `
    250212 jay mind adhd-evaluation "Second opinion, his school wants an updated letter."
    250312 jay kid annual-pediatric-checkup "Nine-year checkup."
    250319 jay mind medication-check "Four weeks on the medicine."
    250514 jay kidteeth childs-dental-checkup "Six-month checkup."
    250604 jay mind medication-check "End of the school year."
    250910 jay mind medication-check "New grade, wears off by noon."
    251008 me talk anxiety "I am fine at work and fall apart in the car."
    251022/14x4 me talk follow-up-visit "Second session." "Told my sister no." "Thanksgiving plan." "Car is just a car again."
    * 5/5/5 @4 "Paid for it myself and would again."
    251105 me doc anxiety "My psychologist thinks a medicine could help for a while."
    251119 jay kidteeth childs-dental-checkup "Six-month checkup."
    260114 jay kid pharyngitis-strep-throat b0 any "Third strep since September."
    260204 jay mind medication-check mv2d>260211 "Winter check."
    260311 jay kid annual-pediatric-checkup "Ten-year checkup, sleeps with his mouth open."
    260415 jay throat sore-throat "Five throat infections in a year."
    260624 jay throat follow-up-visit "Ten days after the tonsils came out."
    * 5/5/4 "He picked his ice cream flavor for after. He picked before we parked."
    260715 jay eyes eye-exam "New glasses, the dog ate the old ones."
    260819 jay mind medication-check "Before school starts."
    260902 me doc follow-up-visit "Stopping the medicine slowly."
    261021 jay kid flu-shot "Flu shot."
    261028 me teeth dental-cleaning x1d:cost "Cleaning."
    261209 jay mind medication-check "Winter check."
    261221 jay eyes red-eye b3 am "Pink eye."
    270113 jay kidteeth childs-dental-checkup b40 "Six-month checkup, late."
    270317 jay kid annual-pediatric-checkup b88 "Eleven-year checkup."`
},
{
  id: 'wenqian-luo', zip: '77005', town: 'Houston', street: '2520 Quillwort Notch Blvd Apt 9', area: '713', since: '2025-01-17 13:55', language: 'Mandarin',
  about: 'Wenqian (29) is a postdoc in materials science who had never used a dentist in this country. Four wisdom teeth, two cavities and a night guard later she is a regular; a sore wrist and a visa medical exam fill the rest.',
  traits: ['researcher from abroad', 'teeth above all', 'wisdom teeth out in stages', 'asks for written instructions', 'student-style plan through the university', 'lunch-hour visits'],
  people: 'me Wenqian Luo 1997-11-08 f ; glasses ; dental "More than a year ago" ; allergies ; meds "2025-06-17" "Ibuprofen for five days."',
  plans: 'me student 2024-09-01 ; me dental 2025-01-01',
  care: `
    teeth dentist f
    wisdom oralsurgeon
    doc np f
    wrist hand
    eyes optometrist
    skin derm f
    lady gyn f`,
  habit: {hours: [12, 13], lead: [3, 15], when: 'lunch', contact: 'Email', answers: 0.65, read: 0.91, reviewDays: [2, 5]},
  log: `
    250129 me teeth dental-cleaning "First dental visit in the United States. Please explain the insurance part too."
    * 5/5/5 "Everything was written down for me, even the tooth numbers."
    250212 me teeth cavity-filling "Two fillings on the left."
    250305 me wisdom wisdom-teeth "The lower left one hurts when I bite."
    250319 me teeth cavity-filling mv2d>250326 "One filling on the right."
    250617 me wisdom tooth-extraction "Lower left wisdom tooth."
    250624 me wisdom follow-up-visit "One week after."
    250730 me teeth dental-cleaning "Six-month cleaning."
    250910 me doc new-patient-visit "Form for the visa medical exam."
    250917 me doc lab-results "Results for the visa form."
    251119 me wrist hand-or-wrist-pain "Right wrist after weeks of pipetting."
    251203 me wrist follow-up-visit "Right wrist with the brace."
    260114 me wisdom tooth-extraction "Both wisdom teeth on the right."
    260121 me wisdom follow-up-visit "One week after."
    260128 me teeth dental-cleaning "Six-month cleaning."
    260304 me wisdom jaw-pain x3d:cost "Jaw hurts in the morning, I grind my teeth."
    260408 me teeth follow-up-visit x1d:mistake "Night guard."
    260415 me teeth follow-up-visit "Night guard fitting."
    260520 me eyes eye-exam "New glasses, screens all day."
    260617 me lady well-woman-exam "First exam of this kind for me."
    260805 me teeth dental-cleaning "Six-month cleaning."
    260916 me skin eczema "Hands from the gloves in the lab." a:"Both hands"
    261014 me doc flu-shot "Flu shot."
    261111 me wisdom tooth-extraction "The last wisdom tooth."
    261118 me wisdom follow-up-visit "One week after."
    = 261119 save teeth wisdom
    270203 me teeth dental-cleaning b48 "Six-month cleaning."`
},
{
  id: 'graciela-montemayor', zip: '77011', town: 'Houston', street: '6823 Ashwing Hollow Ct', area: '713', since: '2025-03-10 07:35', language: 'Spanish',
  about: 'Graciela (50) looks after her mother Ofelia (76), whose hand began to shake in the spring of 2025. A name for it came in June, then therapists for walking and swallowing, a fall in December, and pills that must be on time.',
  traits: ['daughter caring for her mother', 'Parkinson\'s found in 2025', 'speech and physical therapy', 'Spanish interpreter for the mother', 'Medicare and state aid in one plan', 'sister sometimes takes over'],
  people: `
    me Graciela Montemayor 1976-09-14 f ; glasses ; meds "Metformin 500 mg."
    mom Ofelia Montemayor 1950-02-03 f parent guardian=me ; interpreter Spanish ; glasses ; meds "Losartan 50 mg." ; meds "2025-06-18" "Carbidopa-levodopa three times a day, losartan 50 mg." ; meds "2026-04-22" "Carbidopa-levodopa four times a day, losartan 50 mg, melatonin."`,
  plans: 'me market2 2024-01-01 ; mom dual 2022-03-01',
  care: `
    brain neuro
    walk pt
    voice speech
    doc family
    mine np f
    bone er
    joint ortho
    mind therapist f`,
  habit: {hours: [7, 8], lead: [7, 24], when: 'am', contact: 'Phone call', pharmacy: 'The one that packs the pills by day and hour.', answers: 0.8, read: 0.94, reviewDays: [1, 7]},
  log: `
    250324 mom doc new-patient-visit "Her right hand shakes when she rests it. It is new."
    250416 mom brain tremor b20 "Right hand tremor since February, smaller handwriting." n:"Spanish interpreter for my mother, please. I am her daughter."
    250618 mom brain follow-up-visit "Going over the scan. They think it is Parkinson's."
    250702 mom walk pt-evaluation "Balance and short steps."
    250709/7x5 mom walk follow-up-visit "Big steps." "Turning around in the kitchen." "Getting out of the low chair." "Walking to music." "Home program."
    * 5/5/5 @4 "She walked to a bolero. The whole room clapped."
    250917 mom brain follow-up-visit "Three months on the pills."
    251015 mom doc flu-shot "Flu shot."
    251210 mom bone minor-injury b0 any "Fell in the bathroom, bruised hip, can stand."
    251212 mom doc follow-up-visit b1 any "Two days after the fall."
    260114 mom brain follow-up-visit "After the fall, freezing in doorways."
    260211 mom voice swallowing-problems "Coughs when she drinks water."
    260225/14x4 mom voice speech-therapy "Small sips, chin down." "Louder voice." "Reading aloud." "Last session."
    260318 me mine annual-physical x2h:conflict "My own checkup, which I keep canceling."
    260422 mom brain follow-up-visit "Pills wear off before the next one."
    260520 me mine annual-physical "My own checkup, finally."
    260610 me mind stress "My sister says I should talk to someone who is not my mother."
    260624/14x2 me mind follow-up-visit "Second session." "Asked my sister for Saturdays."
    260826 mom brain follow-up-visit mv1d>260909 "Four-month visit."
    261014 mom doc flu-shot "Flu shot."
    261202 mom walk pt-evaluation "A refresher, she is slower again."
    261209/7x2 mom walk follow-up-visit "Second visit." "Third visit."
    270113 mom brain follow-up-visit b45 open "Four-month visit."`
},
{
  id: 'vikram-rajagopal', zip: '77056', town: 'Houston', street: '1122 Postheron Ln Apt 2204', area: '346', since: '2025-02-24 06:15',
  about: 'Vikram (46) owns two restaurants, tastes for a living and has the gout and the kidney stones to show for it. A stone in May 2025, a flare on opening night, an executive physical every February, and weekly promises to a dietitian.',
  traits: ['restaurant owner', 'gout', 'kidney stones', 'books at six in the morning', 'private plan for the self-employed', 'moves visits when a kitchen calls'],
  people: 'me Vikram Rajagopal 1980-12-19 m ; allergies ; dental "Within 6 months" ; meds "Allopurinol 100 mg." ; meds "2025-10-28" "Allopurinol 300 mg, colchicine when needed."',
  plans: 'me blue 2023-01-01 ; me dental4 2023-01-01',
  care: `
    doc internist
    joints rheum
    stones urologist window=48
    food dietitian
    heart cardiologist
    teeth dentist
    sleepy sleep`,
  habit: {hours: [6, 6], lead: [3, 18], when: 'am', contact: 'Text message', answers: 0.4, read: 0.72, reviewDays: [0, 3]},
  log: `
    250304 me doc annual-physical "Yearly physical, my wife's birthday present."
    250318 me doc lab-results "Uric acid and cholesterol are high."
    250506 me stones kidney-stones b1 any "Passed out from pain on Saturday, the scan showed a stone."
    250520 me stones follow-up-visit "Two weeks later, no stone yet."
    250610 me stones follow-up-visit mv1d>250617 "Stone passed. What was it made of?"
    250708 me food nutrition-counseling "I taste 40 dishes a day."
    250805 me food follow-up-visit x2h:conflict "Food log."
    250819 me food follow-up-visit "Food log, honest version."
    251014 me joints gout b2 any "Right big toe, opening night of the second place."
    251028 me joints follow-up-visit "Two weeks after the flare."
    * 5/5/5 "Explained it with a sugar cube and a glass of water. I use it on my cooks now."
    251202 me teeth dental-cleaning "Cleaning."
    260127 me joints follow-up-visit "Three months, no flare."
    260217 me doc annual-physical "Yearly physical."
    260310 me heart high-cholesterol "My father had a bypass at 55."
    260324 me heart follow-up-visit "Going over the scan of my arteries."
    260505 me stones follow-up-visit "One year, any new stones."
    260602 me teeth dental-cleaning x5h:conflict "Cleaning."
    260616 me teeth dental-cleaning "Cleaning."
    260714 me joints follow-up-visit "Half-year check, one small flare in June."
    260915 me sleepy snoring "My wife moved to the guest room."
    261006 me sleepy sleep-study "Take-home study."
    261020 me sleepy follow-up-visit mv2d>261027 "Results of the study."
    261117 me food follow-up-visit "Back after a year. Down nine pounds."
    261221 me stones follow-up-visit b13 early "Back pain on the left, maybe another stone."
    270119 me joints follow-up-visit b32 "Half-year check."
    270223 me doc annual-physical b68 "Yearly physical."`
},
{
  id: 'delphine-arceneaux', zip: '77098', town: 'Houston', street: '1931 Velvetleaf Notch St', area: '713', since: '2026-01-08 19:25',
  about: 'Delphine (32) and Tate (34) set a wedding for October 24, 2026 and joined in January with a list: skin, teeth, a scar, his back for the first dance. Married, she changed her last name in the account and moved to his plan.',
  traits: ['joined in 2026', 'wedding in October 2026', 'changed her name', 'moved to the spouse\'s plan', 'cosmetic visits paid by themselves', 'everything has a deadline'],
  people: `
    me Delphine Arceneaux 1994-05-02 f ; contacts ; dental "Within 6 months"
    tate Tate Winterbourne 1992-02-16 m partner ; allergies ; dental "More than a year ago"`,
  plans: 'me aetna 2024-06-01 ; tate uhc 2021-01-01 ; me dental 2024-06-01 ; tate dental2 2021-01-01',
  care: `
    skin derm f
    scar plastic sp
    teeth dentist
    white cosmetic sp
    smile orthodontist
    back chiro
    doc family
    talk couples
    food nutrition sp
    lady gyn f`,
  habit: {hours: [18, 20], lead: [7, 27], when: 'pm', contact: 'Text message', answers: 0.6, read: 0.95, reviewDays: [1, 2]},
  log: `
    260120 me skin acne "Chin breakouts, wedding in nine months." a:"Chin"
    260127 tate teeth dental-cleaning "It has been three years."
    260203 me smile clear-aligner-consultation "One tooth turned back after braces."
    260303 me smile follow-up-visit "First trays."
    260310 me skin follow-up-visit "Six weeks on the cream." a:"Chin"
    260324 me scar scar-revision "Scar on my shoulder from a bike fall, the dress is open there." a:"Left shoulder"
    260407 tate back back-pain "Low back. I have to dip her in the first dance."
    260414/7x4 tate back follow-up-visit "Second visit." "Third visit." "Fourth visit." "Dip tested."
    * 5/5/5 @4 "Dipped her in the parking lot. No pain. Some applause."
    260414 me smile follow-up-visit "New trays."
    260505 me talk couples-therapy eve "Four sessions before the wedding, on purpose."
    260519/14x3 me talk follow-up-visit eve "Money." "Families." "Who does what."
    260609 me smile follow-up-visit "New trays."
    260623 me lady well-woman-exam "Yearly exam."
    260721 me scar follow-up-visit "Shoulder after the first treatment." a:"Left shoulder"
    260804 me teeth dental-cleaning "Cleaning."
    260818 me smile follow-up-visit "Last trays."
    260922 me white teeth-whitening "Four weeks before the wedding."
    * 5/4/5 "Exactly as white as I asked, not one shade more."
    261006 tate skin rash b2 "Rash on the neck from the new collar." a:"Neck"
    = 261104 person me last_name Winterbourne
    = 261104 person tate relationship spouse
    = 261105 plan me uhc 2026-11-01
    261117 me doc new-patient-visit "Regular doctor for both of us."
    261117 tate doc new-patient-visit next "Regular doctor for both of us."
    270112 me smile retainer-check b27 "Retainer check."`
}
];
