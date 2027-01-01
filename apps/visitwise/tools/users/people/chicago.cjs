'use strict';
// Chicago: ten households.
module.exports = [
{
  id: 'bernadette-kuzma', zip: '60634', town: 'Chicago', street: '3651 N Hartsquill Ave', area: '773', since: '2025-01-16 09:25',
  about: 'Bernadette (49) is a night-shift nurse. Everything happens at eight in the morning, on the way home: a sleep clinic, hot flashes, a bad Achilles. She reads the notices at the end of the week, all at once.',
  traits: ['night-shift nurse', 'first appointment after work', 'sleep trouble', 'menopause', 'work physical every January', 'books right after a shift'],
  people: 'me Bernadette Kuzma 1977-02-22 f ; glasses ; dental "Within 6 months" ; meds "Ibuprofen when needed." ; meds "2025-09-16" "Estradiol patch, progesterone 100 mg at night."',
  plans: 'me uhc 2016-01-01 ; me dental 2016-01-01',
  care: `
    doc internist f
    sleepy sleep
    lady gyn f
    foot podiatrist
    rehab pt
    teeth dentist
    eyes optometrist`,
  habit: {hours: [8, 9], lead: [7, 21], when: 'early', contact: 'Email', answers: 0.5, read: 0.93, reviewDays: [2, 7]},
  log: `
    250127 me doc work-physical "Yearly form for the hospital."
    250218 me sleepy trouble-sleeping "Night shifts for 19 years, I sleep four hours in the day."
    250311 me sleepy sleep-study "Take-home study."
    250325 me sleepy follow-up-visit "Results of the study."
    250422 me teeth dental-cleaning "Cleaning."
    250610 me lady period-problems "Two periods in one month, then none for three."
    250916 me lady menopause "Hot flashes on the ward."
    * 5/5/5 "Three choices on one page, with what each one does and does not do."
    251014 me lady follow-up-visit "Four weeks on the patch."
    251104 me teeth dental-cleaning "Cleaning."
    251120 me foot heel-pain "Back of the heel, twelve-hour shifts."
    251202 me rehab pt-evaluation "Left Achilles, sent by the foot doctor."
    260120 me doc work-physical "Yearly form for the hospital."
    260203 me sleepy follow-up-visit x1d:conflict "Yearly check."
    260217 me sleepy follow-up-visit "Yearly check."
    260324 me eyes eye-exam "Reading glasses are not enough any more."
    260505 me teeth dental-cleaning "Cleaning."
    260908 me lady follow-up-visit "One year on the patch."
    261006 me doc blood-pressure "It was 148 in the staff room, twice."
    261103 me doc follow-up-visit "Home readings from four weeks."
    261110 me teeth dental-cleaning x6h:conflict "Cleaning."
    261201 me teeth dental-cleaning "Cleaning, moved from November."
    270119 me doc work-physical b40 "Yearly form for the hospital."
    270126 me sleepy follow-up-visit b45 "Yearly check."`
},
{
  id: 'dorota-wojtas', zip: '60630', town: 'Chicago', street: '5418 W Millpond Notch Row', area: '773', since: '2025-02-08 10:30',
  about: 'Dorota (45) manages three generations under one roof: her mother Halina (78), who got a new hip in February 2026, her husband Pawel (47), who forgets his own visits, and Zofia (12), who is outgrowing her asthma.',
  traits: ['three generations in one house', 'hip replacement and rehab', 'grandmother needs a Polish interpreter', 'husband misses visits', 'weekend planner', 'two parents, one plan'],
  people: `
    me Dorota Wojtas 1981-06-14 f ; glasses ; dental "Within 6 months"
    paw Pawel Wojtas 1979-04-04 m spouse ; dental "Not sure" ; meds "2025-05-13" "Allopurinol 100 mg."
    hal Halina Wojtas 1948-02-19 f parent ; interpreter Polish ; glasses ; meds "Amlodipine 5 mg, acetaminophen for the hip." ; meds "2026-02-20" "Amlodipine 5 mg, apixaban for five weeks, acetaminophen."
    zof Zofia Wojtas 2014-09-02 f child ; allergies ; dental "Within 6 months" ; meds "Albuterol inhaler before sports."`,
  plans: 'me blue 2017-01-01 ; paw blue 2017-01-01 ; zof blue 2017-01-01 ; hal medicare 2013-02-01 ; me dental2 2017-01-01 ; zof dental2 2017-01-01 ; paw dental2 2017-01-01',
  care: `
    hip hipknee
    docH internist
    rehab pt
    kid pediatrician
    joints rheum
    teeth dentist
    skin derm f
    toe podiatrist`,
  habit: {hours: [9, 11], lead: [10, 35], when: 'any', contact: 'Phone call', answers: 0.6, read: 0.9, reviewDays: [3, 12]},
  log: `
    250304 hal docH new-patient-visit "She moved in with us in January. Right hip hurts, walks with a cane." n:"Polish interpreter, please. I can come too."
    250325 hal hip arthritis "Right hip, worse at night." a:"Hip"
    250415 zof kid asthma "Spring asthma, needs a new inhaler plan."
    250513 paw joints gout "Big toe, red and hot since Sunday."
    250603 paw joints follow-up-visit miss "Blood test for gout."
    250617 paw joints follow-up-visit "Blood test for gout, he forgot the last one."
    250812 zof kid annual-pediatric-checkup "Yearly checkup and school form."
    250826 me teeth dental-cleaning "Cleaning."
    250826 zof teeth dental-cleaning next "Cleaning."
    251007 hal hip follow-up-visit "Exercises did not help enough." a:"Hip"
    251028 hal docH flu-shot "Flu shot."
    251209 hal hip follow-up-visit "Deciding about the new hip." a:"Hip"
    260127 hal docH pre-surgery-checkup "Checkup before the hip replacement on February 17."
    260303 hal hip follow-up-visit "Two weeks after the hip replacement." a:"Hip"
    260310 hal rehab rehab-after-surgery "New right hip, three weeks."
    260317/7x6 hal rehab follow-up-visit "Second visit." "Walks to the corner." "Stairs with the rail." "Without the cane in the house." "In and out of the car." "Last visit."
    * 5/5/5 @6 "She danced at my cousin's wedding. Slowly, but she danced."
    260407 hal hip follow-up-visit "Seven weeks after surgery." a:"Hip"
    260519 me skin skin-check "First full check, my aunt had melanoma."
    260818 zof kid annual-pediatric-checkup "Yearly checkup and school form."
    260825 me teeth dental-cleaning "Cleaning."
    260825 zof teeth dental-cleaning next "Cleaning."
    260922 paw toe ingrown-toenail "He finally asked for a visit himself."
    261020 hal docH flu-shot "Flu shot."
    261215 hal docH annual-physical "Yearly visit."
    270216 hal hip follow-up-visit b60 "One year with the new hip." a:"Hip"`
},
{
  id: 'declan-thornton', zip: '60607', town: 'Chicago', street: '1210 W Harbinger Notch St Apt 803', area: '312', since: '2025-01-07 21:50',
  about: 'Declan (26) studies law and has had type 1 diabetes since he was nine. He turned 26 in February 2026, left his parents\' plan and spent an evening checking that every one of his doctors took the new one.',
  traits: ['student', 'type 1 diabetes', 'turned 26 and left a parent\'s plan', 'a visit every three months', 'eyes checked every year', 'gets everything done between semesters'],
  people: 'me Declan Thornton 2000-02-14 m ; diabetes ; glasses ; records ; dental "Within 6 months" ; meds "Insulin by pump, about 45 units a day." ; meds "2026-05-20" "Insulin by pump, about 40 units a day, vitamin D."',
  plans: 'me aetna 2012-01-01 ; me dental 2012-01-01',
  care: `
    sugar endocrinologist takes=aetna,market2
    eyes ophthalmologist takes=aetna,market2
    food dietitian takes=aetna
    talk therapist takes=market2
    doc family takes=aetna,market2
    teeth dentist takes=dental`,
  habit: {hours: [21, 22], lead: [15, 40], when: 'pm', contact: 'Text message', pharmacy: 'Mail order for the pump supplies.', answers: 0.7, read: 0.7, reviewDays: [1, 2]},
  log: `
    250113 me sugar diabetes-care "New to Chicago, type 1 for 15 years, on a pump."
    250414 me sugar follow-up-visit "Three-month visit, A1C 7.1."
    250603 me eyes diabetic-eye-exam "Yearly eye exam for diabetes."
    250610 me food diabetes-meal-planning "Counting carbs with a summer job and no kitchen."
    250714 me sugar follow-up-visit "Three-month visit."
    250805 me teeth dental-cleaning "Cleaning before classes."
    251013 me sugar follow-up-visit mv4d>251020 "Three-month visit."
    251216 me doc flu-shot "Flu shot after finals."
    260112 me sugar follow-up-visit "Three-month visit, sick days in December."
    = 260208 plan me market2 2026-03-01
    = 260208 endplan me dental 2026-02-28
    260216 me teeth dental-cleaning b9 "Cleaning before my parents' plan ends."
    260413 me sugar follow-up-visit "Three-month visit, first one on my own insurance."
    * 5/5/5 "Pump data was on the screen before I sat down, so we talked about life instead."
    = 260414 save sugar eyes
    260520 me doc annual-physical "Yearly physical."
    260602 me eyes diabetic-eye-exam "Yearly eye exam for diabetes."
    260713 me sugar follow-up-visit "Three-month visit."
    260915 me talk stress "Third year, job interviews, and a disease that does not take days off."
    260929/14x4 me talk follow-up-visit "Second session." "Interview week." "Got the offer." "Telling a new employer about the pump."
    261019 me sugar follow-up-visit "Three-month visit."
    261221 me doc flu-shot x2d:conflict "Flu shot after finals."
    270118 me sugar follow-up-visit b45 "Three-month visit."
    270125 me doc flu-shot b10 "Flu shot, late."`
},
{
  id: 'otis-pettway', zip: '60619', town: 'Chicago', street: '8127 S Lantana Hollow Ave', area: '773', since: '2025-03-05 14:10',
  about: 'Otis (74) drove buses for the city; Lindiwe (70) taught music. His lungs and prostate, her blood pressure and feet. They go everywhere together, so his visit and hers are often half an hour apart.',
  traits: ['retired couple', 'COPD', 'Medicare Advantage', 'visits on the same day', 'phone people', 'quit smoking in 2025'],
  people: `
    me Otis Pettway 1952-05-21 m ; glasses ; colonoscopy ; meds "Tiotropium inhaler, albuterol when needed, tamsulosin 0.4 mg."
    lin Lindiwe Pettway 1956-08-11 f spouse ; diabetes ; meds "Metformin 500 mg twice a day, losartan 50 mg."`,
  plans: 'me advantage 2017-06-01 ; lin advantage 2021-09-01 ; me vision 2020-01-01 ; lin vision 2020-01-01',
  care: `
    lungs pulm
    doc internist
    water urologist m
    feet podiatrist
    eyes optometrist
    heart cardiologist`,
  habit: {hours: [13, 15], lead: [9, 30], when: 'am', contact: 'Phone call', pharmacy: 'The one with the bus stop in front.', answers: 0.5, read: 0.85, reviewDays: [2, 6]},
  log: `
    250318 me lungs copd "Short of breath on one flight of stairs."
    250415 me doc new-patient-visit "We both want one doctor."
    250415 lin doc new-patient-visit next "Same doctor as my husband."
    250506 me lungs breathing-test "Breathing test."
    250617 me lungs follow-up-visit "Three months. I stopped smoking on Easter Sunday."
    * 5/5/5 "Fifty-one years of cigarettes and nobody ever asked me why until now."
    250715 lin feet diabetic-foot-care "Yearly foot check for diabetes."
    250909 me water urinary-symptoms "Up five times a night."
    251014 me doc flu-shot "Flu shot."
    251014 lin doc flu-shot next "Flu shot."
    251118 me lungs follow-up-visit "Half-year check, no cigarettes."
    260113 me lungs lingering-cough b1 any "Coughing for three weeks, yellow."
    260127 me lungs follow-up-visit b12 "Two weeks after the antibiotics."
    260310 me water follow-up-visit "Half-year check."
    260414 lin doc annual-physical "Yearly visit."
    260414 me doc annual-physical next "Yearly visit."
    260512 me eyes eye-exam "New glasses."
    260512 lin eyes diabetic-eye-exam next "Yearly eye exam for diabetes."
    260714 lin feet diabetic-foot-care "Yearly foot check for diabetes."
    260818 me lungs follow-up-visit x2d:conflict "Half-year check."
    260901 me lungs follow-up-visit "Half-year check."
    261006 lin heart palpitations "Heart skips when I lie down."
    261020 me doc flu-shot "Flu shot."
    261020 lin doc flu-shot next "Flu shot."
    261117 lin heart follow-up-visit "Going over two weeks with the monitor."
    270112 me lungs follow-up-visit b35 "Breathing in winter."`
},
{
  id: 'claire-benhaddou', zip: '60625', town: 'Chicago', street: '4736 N Bluestem Quarry Ave', area: '872', since: '2025-03-29 21:40', language: 'French',
  about: 'Claire (35) and Samir (38) noticed at two that Yasmine spoke little in any of the family\'s three languages. A year of weekly speech therapy, a hearing test and a developmental evaluation later, she tells jokes.',
  traits: ['one child', 'speech therapy every week', 'three languages at home', 'developmental evaluation', 'parents take turns', 'Wednesday mornings'],
  people: `
    me Claire Benhaddou 1991-03-03 f ; interpreter French ; contacts ; dental "Within 6 months"
    sam Samir Benhaddou 1988-07-07 m spouse ; dental "More than a year ago"
    yas Yasmine Benhaddou 2023-02-05 f child ; allergies`,
  plans: 'me cigna 2021-01-01 ; sam cigna 2021-01-01 ; yas cigna 2023-02-05 ; me dental3 2021-01-01 ; sam dental3 2021-01-01',
  care: `
    kid pediatrician f
    hear audiologist
    speech speech
    dev devped
    lady gyn f
    teeth dentist`,
  habit: {hours: [20, 22], lead: [6, 20], when: 'am', contact: 'Email', answers: 0.75, read: 0.94, reviewDays: [1, 8]},
  log: `
    250412 yas kid delayed-speech b12 "Two years old, about ten words across French, Arabic and English."
    250507 yas hear hearing-test "Ruling out hearing first."
    250521 yas speech childs-speech-delay "First evaluation."
    250604/7x6 yas speech speech-therapy "Bubbles and one-word requests." "Animal sounds." "Points and says more." "Two words together." "Songs in French." "Waiting her turn."
    * 5/5/5 @4 "Encore was word number thirty."
    = 250620 save speech
    250917/14x5 yas speech speech-therapy "After the summer, two words together every day." "Asks where." "A cold, but she wanted to come." "Colors." "Short sentences."
    251203 yas dev developmental-delay b30 "The speech therapist suggested a wider look."
    260211 yas kid annual-pediatric-checkup "Three-year checkup."
    260225/28x3 yas speech speech-therapy "Once a month now." "Tells what happened at daycare." "Tells a joke, badly."
    260506 yas dev follow-up-visit "Going over the evaluation, six months later."
    * 5/5/5 "An hour of blocks and stories, and a report we could both understand."
    260520 me lady well-woman-exam "Yearly exam."
    260923 yas speech speech-therapy mv1d>260930 "Check after the summer."
    261014 yas kid flu-shot "Flu shot."
    261104 me teeth dental-cleaning "Cleaning."
    261118 sam teeth dental-cleaning x4h:conflict "Cleaning."
    261216 sam teeth dental-cleaning "Cleaning, I had a deadline last month."
    270113 yas speech speech-therapy b33 "Last check, maybe."
    270210 yas kid annual-pediatric-checkup b60 "Four-year checkup."`
},
{
  id: 'annika-sorensen', zip: '60614', town: 'Chicago', street: '2230 N Tamarackwick St Apt 2F', area: '312', since: '2025-10-05 08:35',
  about: 'Annika (33) opened the account in October 2025 for one flu shot and forgot it. In April 2026 she signed up for the marathon, and with it came a stress reaction in her shin, a physical therapist, a dietitian and Grayson (35), who runs too.',
  traits: ['almost nothing in 2025', 'marathon training', 'running injury', 'couple with separate employer plans', 'weekday mornings before work', 'moves visits around long runs'],
  people: `
    me Annika Sorensen 1993-07-26 f ; contacts ; dental "Within 6 months"
    gray Grayson Holloway 1991-05-05 m partner ; dental "6 to 12 months ago" ; meds "2026-08-01" "Cetirizine in the fall."`,
  plans: 'me blue 2023-01-01 ; gray uhc 2022-01-01 ; me dental 2023-01-01 ; gray dental2 2022-01-01 ; me vision2 2023-01-01',
  care: `
    doc np
    leg sports
    rehab pt
    food dietitian
    teeth dentist
    teethG dentist
    eyes optometrist
    lady gyn f
    docG family
    toes podiatrist
    rub massage sp`,
  habit: {hours: [7, 9], lead: [2, 11], when: 'early', contact: 'Text message', answers: 0.3, read: 0.78, reviewDays: [0, 3]},
  log: `
    251009 me doc flu-shot "Flu shot."
    260414 me doc annual-physical "Physical before marathon training. I signed up."
    260505 me lady well-woman-exam "Yearly exam."
    260519 me teeth dental-cleaning "Cleaning."
    260602 me eyes contact-lens-fitting "Contacts that survive wind."
    260707 me leg sports-injury "Right shin hurts at mile four and keeps hurting." a:"Foot or ankle"
    260709 me rehab sports-injury b1 "Right shin, stress reaction, no running for three weeks."
    260714/7x5 me rehab follow-up-visit "Pool running." "Hops without pain." "First two miles." "Five miles." "Back on the plan."
    * 5/5/5 "Kept me from running, which is why I got to run."
    260721 me food sports-nutrition "The shin doctor asked if I eat enough. I do not."
    260811 me food follow-up-visit "Three weeks of eating more."
    260804 me leg follow-up-visit mv1d>260806 "Three-week check on the shin." a:"Foot or ankle"
    260915 gray toes foot-pain "Top of the left foot, after 18 miles."
    260922 gray docG new-patient-visit "Never had a doctor in this city."
    260929 me rub sports-massage "Legs, two weeks before the race."
    261006 gray rub sports-massage x3h:conflict "Legs, five days before the race."
    261014 me rub sports-massage "Legs, after the race. 4 hours 11."
    261020 gray teethG dental-cleaning "Cleaning."
    261103 me teeth dental-cleaning "Cleaning."
    261117 gray docG follow-up-visit "Going over the first blood tests."
    261208 me leg knee-pain "Left knee since the race."
    270105 me leg follow-up-visit b20 "Left knee after three weeks off."
    270112 me doc annual-physical b25 "Yearly physical."`
},
{
  id: 'marisela-ontiveros', zip: '60632', town: 'Chicago', street: '4409 S Goldenrod Notch Ct', area: '708', since: '2025-01-21 12:05', language: 'Spanish',
  about: 'Marisela (31) found out in January 2025 that she was pregnant, in May that she had gestational diabetes, and on August 19 she had Lucero. She learned to test her sugar four times a day, kept the diet afterwards, and brings the baby to every checkup on the week it is due.',
  traits: ['high-risk pregnancy', 'gestational diabetes', 'baby born August 2025', 'baby checkups on schedule', 'marketplace plan', 'husband rarely comes'],
  people: `
    me Marisela Ontiveros 1995-02-07 f ; lmp "November 24, 2024" ; meds "Prenatal vitamin." ; meds "2025-06-01" "Prenatal vitamin, insulin at bedtime." ; meds "2025-09-20" "None."
    efr Efrain Ontiveros 1993-12-01 m spouse
    luz Lucero Ontiveros 2025-08-19 f child ; allergies`,
  plans: 'me market 2025-01-01 ; efr market 2025-01-01',
  care: `
    ob obgyn f
    risk mfm
    food dietitian
    kid pediatrician
    doc family f
    docE family m`,
  habit: {hours: [12, 13], lead: [5, 14], when: 'am', contact: 'Text message', pharmacy: 'The one by the orange line.', answers: 0.45, read: 0.96, reviewDays: [1, 5]},
  log: `
    250128 me ob first-pregnancy-visit "First visit, about nine weeks."
    250225 me ob prenatal-care "13 weeks."
    250325 me ob prenatal-care "17 weeks."
    250415 me risk prenatal-care "20-week scan."
    250422 me ob prenatal-care "21 weeks."
    250520 me ob prenatal-care "25 weeks, the sugar test came back high."
    250527 me food diabetes-meal-planning b4 "Gestational diabetes, found last week."
    250603 me risk follow-up-visit "Two weeks of sugar numbers."
    250617 me ob prenatal-care "29 weeks."
    250701 me risk follow-up-visit "Growth scan, 31 weeks."
    250715 me ob prenatal-care "33 weeks."
    250729 me risk follow-up-visit "Growth scan, 35 weeks."
    250805 me ob prenatal-care "36 weeks."
    250812 me ob prenatal-care "37 weeks, planning an early birth."
    * 5/5/5 "Someone called me by my name every single time. It matters more than you think."
    = 250821 add luz
    = 250821 plan luz market 2025-08-19
    250824 luz kid 3-7-day-well-baby-checkup b1 any "Five days old."
    250903 luz kid 2-week-well-baby-checkup any "Two weeks old, back to birth weight."
    250930 me ob follow-up-visit "Six weeks after the birth, and the sugar test."
    251021 luz kid 2-month-well-baby-checkup "Two months."
    251222 luz kid 4-month-well-baby-checkup "Four months."
    260223 luz kid 6-month-well-baby-checkup "Six months."
    260317 luz kid child-rash b0 any "Rash all over since yesterday, no fever."
    260525 luz kid 9-month-well-baby-checkup "Nine months, crawls backwards."
    260609 me doc diabetes-care "Yearly sugar test after gestational diabetes."
    260824 luz kid 12-month-well-baby-checkup "One year old."
    261006 efr docE new-patient-visit eve x3h:other "Has not seen a doctor since school."
    261124 luz kid 15-month-well-baby-checkup "15 months, runs."
    261201 luz kid flu-shot "Second flu shot."
    270223 luz kid 18-month-well-baby-checkup b70 "18 months."`
},
{
  id: 'xochitl-barrientos', zip: '60608', town: 'Chicago', street: '1822 S Copperleaf Hollow St Rear', area: '312', since: '2025-02-26 16:50',
  about: 'Xochitl (36) paints murals and has psoriasis that moved into her finger joints. She compares prices, asks what a visit costs before booking, cancels what she cannot afford, and changed to a cheaper marketplace plan in January 2026 that her skin doctor does not take.',
  traits: ['self-employed artist', 'psoriasis and joint pain', 'cheaper plan in January 2026', 'dermatologist outside the new plan', 'cancels because of cost', 'bilingual'],
  people: 'me Xochitl Barrientos 1990-05-29 f ; allergies ; dental "More than a year ago" ; meds "Clobetasol cream." ; meds "2025-09-04" "Clobetasol cream, methotrexate once a week, folic acid."',
  plans: 'me blue 2024-01-01',
  care: `
    skin derm takes=blue not=market
    joints rheum takes=blue,market
    doc family takes=blue,market
    skin2 derm takes=market
    hand hand takes=market
    teeth dentist sp
    calm therapist takes=market`,
  habit: {hours: [16, 18], lead: [4, 17], when: 'pm', contact: 'Email', answers: 0.55, read: 0.82, reviewDays: [1, 10]},
  log: `
    250312 me skin psoriasis "Elbows, scalp and now the hands. I work with my hands." a:"Elbows, scalp, backs of the hands"
    250423 me skin follow-up-visit "Six weeks on the cream." a:"Elbows, scalp, backs of the hands"
    250610 me joints joint-swelling "Two fingers on the right hand swell like sausages."
    250708 me joints lab-results "Going over the blood tests and X-rays."
    250904 me joints follow-up-visit "Starting the weekly pill."
    * 5/5/4 "Told me what the pill costs before I asked. Rare and appreciated."
    251009 me doc new-patient-visit x3d:cost "I need a regular doctor and a liver test for the new medicine."
    251023 me doc new-patient-visit "Liver test for the new medicine, and I need a regular doctor."
    251120 me skin follow-up-visit "Skin is quieter, scalp is not." a:"Scalp"
    = 251212 plan me market 2026-01-01
    260115 me skin follow-up-visit b40 oldplan x20d:cost "Scalp." a:"Scalp"
    260212 me skin2 psoriasis "New dermatologist because of the new plan." a:"Scalp and hands"
    260226 me joints follow-up-visit "Six months on the weekly pill."
    260409 me skin2 follow-up-visit "Scalp treatment, eight weeks." a:"Scalp"
    260423 me hand trigger-finger "Right middle finger locks around the brush."
    260604 me hand follow-up-visit "Finger after the splint."
    260716 me calm stress "Two commissions, one kitchen, no sleep."
    260730/14x3 me calm follow-up-visit "Second session." "Learned to say a price without apologizing." "Last one for now."
    260827 me joints follow-up-visit mv3d>260903 "Yearly check on the weekly pill."
    261015 me teeth dental-cleaning "Cleaning, asked for the price first."
    261112 me skin2 follow-up-visit "Winter plan." a:"Scalp and hands"
    261217 me doc lab-results b8 "Liver test."
    = 261205 save joints skin2
    270128 me joints follow-up-visit b44 "Half-year check."`
},
{
  id: 'latrice-goodwin', zip: '60628', town: 'Chicago', street: '11240 S Thrushquill Ln', area: '773', since: '2025-01-14 06:55',
  about: 'Latrice (39) has five children between 4 and 16 and a job that starts at eight. Flu shots are an expedition, school forms are due in August, and Malik\'s attention at school turned into an ADHD evaluation in 2026.',
  traits: ['single mother of five', 'three children in one trip', 'ADHD evaluation', 'school forms', 'marketplace plan with lower income', 'often reschedules for one child'],
  people: `
    me Latrice Goodwin 1987-10-10 f ; meds "2026-04-20" "Ferrous sulfate 325 mg."
    marc Marcus Goodwin 2010-04-17 m child ; contacts
    aal Aaliyah Goodwin 2012-08-30 f child ; allergies
    mal Malik Goodwin 2015-11-11 m child ; meds "2026-05-01" "Methylphenidate ER 18 mg on school days."
    sim Simone Goodwin 2018-06-02 f child
    zi Zion Goodwin 2022-03-09 m child`,
  plans: 'me market 2024-01-01 ; marc market 2024-01-01 ; aal market 2024-01-01 ; mal market 2024-01-01 ; sim market 2024-01-01 ; zi market 2024-01-01',
  care: `
    kids pediatrician
    doc np f
    mind kidspsychologist
    bones sports
    eyes optometrist
    blood hematologist`,
  habit: {hours: [6, 7], lead: [3, 25], when: 'late', contact: 'Text message', pharmacy: 'The 24-hour one.', answers: 0.25, read: 0.68, reviewDays: [2, 9]},
  log: `
    250218 zi kids child-with-fever b0 any "Fever 103, will not drink."
    250311 zi kids well-child-checkup "Three-year checkup."
    250422 aal kids allergic-reaction b1 any "Hives after a peanut candy at school."
    250805 marc kids school-sports-physical "Basketball form."
    250805 aal kids school-sports-physical next "Track form."
    250805 mal kids annual-pediatric-checkup next "Yearly checkup and school form."
    250819 sim kids well-child-checkup "Yearly checkup, second grade."
    251021 mal kids flu-shot "Flu shots, five in two trips."
    251021 sim kids flu-shot next "Flu shot."
    251021 zi kids flu-shot next "Flu shot."
    251028 marc kids flu-shot x2h:conflict "Flu shot."
    260113 marc bones ankle-sprain b0 any "Came down on someone's foot."
    260210 mal kids adhd-evaluation "His teacher wrote a letter. Cannot sit through math."
    260224 mal mind psychological-testing b13 "Testing for attention, asked for by the pediatrician."
    260310 zi kids well-child-checkup mv1d>260317 "Four-year checkup."
    260331 mal kids follow-up-visit "Going over the testing."
    * 5/5/4 "Nobody called my son bad. Not once."
    260420 me doc annual-physical "I am tired. Everyone says of course you are."
    260504 me blood anemia "Iron was very low."
    260505 mal kids follow-up-visit "Four weeks on the medicine."
    260616 me blood follow-up-visit "Iron after six weeks."
    260804 marc kids school-sports-physical "Basketball form."
    260804 aal kids school-sports-physical next "Track form."
    260804 sim kids well-child-checkup next "Yearly checkup."
    260818 mal kids follow-up-visit "Before school starts."
    260915 sim eyes eye-exam "Failed the eye test at school."
    261020 zi kids flu-shot "Flu shots, all of them this time."
    261020 sim kids flu-shot next "Flu shot."
    261020 mal kids flu-shot next "Flu shot."
    261117 mal kids follow-up-visit miss "Three-month check on the medicine."
    261208 mal kids follow-up-visit "Three-month check on the medicine."
    270309 zi kids well-child-checkup b80 "Five-year checkup."`
},
{
  id: 'gordon-lisecki', zip: '60656', town: 'Chicago', street: '5877 N Juneberry Notch Row Unit 4', area: '773', since: '2025-02-01 07:45',
  about: 'Gordon (53) had a stent put in on January 20, 2025, two months after his divorce. The account starts twelve days later and reads like a man rebuilding: heart checks, food, a therapist, and the last cigarette in June.',
  traits: ['heart attack at 51', 'rebuilt his habits', 'dietitian and therapist', 'punctual', 'writes long intake answers', 'books the next visit the same evening'],
  people: 'me Gordon Lisecki 1973-09-27 m ; glasses ; dental "Not sure" ; meds "Aspirin, clopidogrel 75 mg, atorvastatin 80 mg, metoprolol 25 mg." ; meds "2026-02-02" "Aspirin, atorvastatin 80 mg, metoprolol 25 mg."',
  plans: 'me aetna 2018-01-01 ; me dental2 2018-01-01',
  care: `
    heart cardiologist
    doc internist m
    food dietitian m
    talk therapist
    lungs pulm
    teeth dentist
    knee ortho`,
  habit: {hours: [19, 20], lead: [14, 45], when: 'late', contact: 'Email', pharmacy: 'The one on the ground floor of the clinic building.', answers: 0.95, read: 1, reviewDays: [0, 1]},
  log: `
    250210 me heart heart-checkup b8 "Three weeks after a stent. I am walking 20 minutes a day and I am scared of the stairs."
    250224 me doc new-patient-visit "I had a heart attack in January. I have not had a regular doctor in ten years. That changes today."
    250310 me heart follow-up-visit "Seven weeks. Walking 40 minutes. Is it normal to be tired at four o'clock?"
    250318 me food nutrition-counseling "I cook for one now. I need six dinners that are not pizza."
    250415 me food follow-up-visit "The six dinners. Four worked."
    250506 me talk life-changes "Divorced in November, heart attack in January. My daughter says I should talk to someone."
    250520/14x6 me talk follow-up-visit "Second session." "I called my brother." "First weekend with nothing planned." "I stopped smoking on Tuesday." "Three weeks without a cigarette." "I slept in the middle of the bed."
    * 5/5/5 @6 "I did not think I was a person who does this. I am."
    250609 me heart follow-up-visit "Five months. I would like to jog."
    250708 me lungs breathing-test "I smoked for 30 years. I would like to know where I stand."
    250909 me teeth dental-cleaning "I have not been in a while. My heart doctor asked about my gums."
    251208 me heart follow-up-visit "Eleven months. 5K in 41 minutes."
    260202 me heart follow-up-visit "One year. Can one of the pills stop?"
    * 5/5/5 "One pill fewer and a handshake."
    260317 me doc annual-physical "First yearly physical that I am looking forward to."
    260324 me teeth dental-cleaning "Six-month cleaning."
    260526 me knee knee-pain "Right knee since I started hills. I would like to keep running."
    260616 me knee follow-up-visit x5d:better "Knee with the new shoes."
    260803 me heart follow-up-visit "Half-year check."
    260922 me teeth dental-cleaning "Six-month cleaning."
    261110 me talk follow-up-visit "Holidays are coming. I would like to be ready."
    270125 me heart follow-up-visit b50 "Two years."
    270316 me doc annual-physical b88 "Yearly physical."`
}
];
