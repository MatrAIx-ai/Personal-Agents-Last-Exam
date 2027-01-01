'use strict';
// Dallas: ten households.
module.exports = [
{
  id: 'savannah-merriweather', zip: '75219', town: 'Dallas', street: '3415 Turtlewick Blvd Apt 611', area: '214', since: '2025-01-18 05:35',
  about: 'Savannah (33) flies international routes and learns her roster on the 20th of the month before. One in three visits moves, some twice; her back, her sinuses and her sleep all come from the job, and she answers intake forms from hotel rooms.',
  traits: ['flight attendant', 'moves one visit in three', 'sinus and ear trouble', 'late cancellations', 'odd hours', 'vaccines for new routes'],
  people: 'me Savannah Merriweather 1993-10-28 f ; contacts ; allergies ; dental "Within 6 months" ; meds "Loratadine." ; meds "2026-02-03" "Loratadine, fluticasone nasal spray."',
  plans: 'me aetna 2019-01-01 ; me dental 2019-01-01',
  care: `
    ears ent
    back chiro
    doc np
    skin derm
    lady gyn f
    trip travel
    teeth dentist
    sleepy sleep
    rub massage sp`,
  habit: {hours: [6, 22], lead: [2, 12], when: 'any', contact: 'Email', answers: 0.4, read: 0.6, reviewDays: [0, 6]},
  log: `
    250204 me ears sinus-problems mv2d>250211 "Cannot clear my ears on descent."
    250304 me ears follow-up-visit "Still blocked on the left."
    250318 me back back-pain "Lower back. Bins, carts, jump seats."
    250401 me back follow-up-visit x5h:conflict "Back."
    250415 me back follow-up-visit mv1d>250422 "Back."
    250520 me trip travel-vaccines "Vaccines for a new route to West Africa."
    250610 me teeth dental-cleaning x1d:conflict "Cleaning."
    250715 me teeth dental-cleaning "Cleaning, third time booking it."
    250819 me lady well-woman-exam mv3d>250902 "Yearly exam."
    251014 me sleepy trouble-sleeping "Four time zones a week."
    251104 me sleepy follow-up-visit mv2d>251118 "Sleep log."
    260203 me ears sinus-problems b1 "Third infection this winter, grounded until cleared."
    260210 me ears follow-up-visit b5 "Need the clearance form."
    * 5/5/5 "Cleared, signed, and back in the air by Thursday."
    260324 me rub massage-session "Shoulders."
    260414 me skin skin-check "Sun at every altitude, never checked." a:"Shoulders and face"
    260609 me back back-pain "Lower back after turbulence."
    260616 me back follow-up-visit x3h:conflict "Back."
    260623 me back follow-up-visit "Back."
    260818 me teeth dental-cleaning mv1d>260825 "Cleaning."
    260922 me lady well-woman-exam "Yearly exam."
    261013 me doc flu-shot "Flu shot."
    261222 me ears follow-up-visit b12 "Before the holiday flying."
    = 260605 card me aetna`
},
{
  id: 'ananya-venkatesan', zip: '75252', town: 'Dallas', street: '17818 Pecanquill Dr', area: '972', since: '2025-01-12 21:50',
  about: 'Ananya (38) and Suresh (41) have Kavya (9). From May to November 2025 his parents stayed with them: Lakshmi (68) and Raghavan (72) had visitor insurance nobody took, so every visit of theirs was paid in cash, planned to the week of their flight.',
  traits: ['grandparents visiting for six months', 'added and later removed from the household', 'grandparents pay cash', 'child with eczema', 'Sunday-evening planner', 'two languages in the notes'],
  people: `
    me Ananya Venkatesan 1988-01-31 f ; glasses ; dental "Within 6 months"
    sur Suresh Venkatesan 1985-07-19 m spouse ; dental "6 to 12 months ago" ; meds "Vitamin B12."
    kav Kavya Venkatesan 2017-04-04 f child ; allergies ; dental "Within 6 months"
    lak Lakshmi Venkatesan 1958-03-12 f parent ; interpreter Tamil ; diabetes ; glasses ; meds "Metformin 500 mg, telmisartan 40 mg."
    rag Raghavan Venkatesan 1954-11-23 m parent ; interpreter Tamil ; glasses ; meds "Telmisartan 80 mg."`,
  plans: 'me cigna 2018-01-01 ; sur cigna 2018-01-01 ; kav cigna 2018-01-01 ; me dental3 2018-01-01 ; sur dental3 2018-01-01 ; kav dental3 2018-01-01',
  care: `
    kid pediatrician
    skin derm
    doc internist
    old internist sp
    eyesO optometrist sp
    teethO dentist sp
    kidteeth kidsdentist
    teeth dentist
    knee ortho sp
    lady gyn f
    eyes optometrist`,
  habit: {hours: [20, 22], lead: [8, 24], when: 'pm', contact: 'Email', answers: 0.7, read: 0.95, reviewDays: [2, 10]},
  log: `
    250304 kav skin child-rash "Elbows and knees, worse in winter." a:"Elbows and knees"
    250408 kav kid annual-pediatric-checkup "Eight-year checkup."
    = 250511 add lak
    = 250511 add rag
    250527 lak old new-patient-visit am n:"My mother-in-law is visiting from Chennai until November. She speaks Tamil, I will interpret." "Diabetes medicines for six months."
    250527 rag old new-patient-visit next n:"Same visit as his wife." "Blood pressure tablets for six months."
    250617 rag eyesO eye-exam "Glasses broke on the flight."
    250708 lak knee knee-pain "Right knee, no stairs at home."
    250722 lak knee follow-up-visit x2d:cost "Right knee."
    250805 rag teethO toothache b2 "Lower tooth hurts at night."
    250826 lak old lab-results "Sugar after three months."
    251014 lak old follow-up-visit "Last visit before they fly home, prescriptions please."
    251014 rag old follow-up-visit next "Last visit before they fly home."
    * 5/5/5 "Patient with two grandparents and one tired interpreter."
    = 251112 remove lak
    = 251112 remove rag
    251118 kav kid flu-shot "Flu shot."
    251216 kav kidteeth childs-dental-checkup "Six-month checkup."
    260203 sur doc annual-physical "Yearly physical."
    260310 me lady well-woman-exam "Yearly exam."
    260414 kav kid annual-pediatric-checkup "Nine-year checkup."
    260512 kav skin follow-up-visit "Summer plan for the elbows." a:"Elbows and knees"
    260623 kav kidteeth childs-dental-checkup "Six-month checkup."
    260811 me teeth dental-cleaning "Cleaning."
    260811 sur teeth dental-cleaning next "Cleaning."
    261013 kav kid flu-shot "Flu shot."
    261215 kav kidteeth childs-dental-checkup mv1d>261217 "Six-month checkup."
    270209 sur doc annual-physical b58 "Yearly physical."`
},
{
  id: 'preston-aldenham', zip: '75225', town: 'Dallas', street: '4306 Greenbriarwick Ln', area: '214', since: '2025-02-27 06:15',
  about: 'Preston (57) runs a logistics company, wakes at five, and treats his blood pressure like a quarterly target. Four numbers-driven visits a year, a colonoscopy, a stress test before a climb in Peru, and an assistant who moves everything twice.',
  traits: ['executive', 'blood pressure as a target', 'five in the morning', 'assistant moves his visits', 'travel shots for a climb', 'edited review', 'his urologist no longer listed for his plan from January'],
  people: 'me Preston Aldenham 1969-06-02 m ; glasses ; dental "Within 6 months" ; colonoscopy ; meds "Olmesartan 20 mg." ; meds "2025-06-17" "Olmesartan 40 mg, rosuvastatin 10 mg."',
  plans: 'me uhc 2015-01-01 ; me dental 2015-01-01',
  care: `
    doc internist
    heart cardiologist
    gut gi
    skin derm
    trip travel
    teeth dentist
    water urologist
    back pt
    eyes ophthalmologist`,
  habit: {hours: [6, 6], lead: [20, 60], when: 'early', contact: 'Email', answers: 0.3, read: 0.7, reviewDays: [1, 3]},
  log: `
    250318 me doc blood-pressure "Average 146 over 92, spreadsheet attached."
    250617 me doc follow-up-visit "Q2. Average 141."
    250715 me gut colonoscopy-consultation "Five years since the last."
    250916 me doc follow-up-visit mv6d>250930 "Q3. Average 133."
    251104 me teeth dental-cleaning "Cleaning."
    251216 me doc follow-up-visit "Q4. Average 128."
    * 4/5/5 +1 "Efficient."
    ** +30 5/5/5 "Efficient, and the cholesterol turned up along the way too. Raising this to five."
    260120 me skin skin-check "Skin check, golfer's neck." a:"Neck, scalp, ears"
    260317 me doc annual-physical "Yearly physical. Q1 average 126."
    260407 me heart heart-checkup "Climbing to 15,000 feet in September."
    260421 me heart follow-up-visit mv5d>260505 "Going over the stress test."
    260519 me teeth dental-cleaning "Cleaning."
    260616 me doc follow-up-visit "Q2. Average 125."
    260714 me trip travel-vaccines "Vaccines for Peru, September 4 to 19."
    260804 me trip follow-up-visit x9d:conflict "Second round before Peru."
    260811 me trip follow-up-visit "Second round before Peru."
    261006 me doc follow-up-visit mv3d>261020 "Q3. Average 122, lost nine pounds on a mountain."
    261103 me back back-pain "Lower back, all of it from the descent."
    261110/7x2 me back follow-up-visit "Second visit." "Third visit."
    261124 me teeth dental-cleaning x2d:conflict "Cleaning."
    261208 me teeth dental-cleaning "Cleaning."
    261221 me doc follow-up-visit b30 mv12d>261222 "Q4."
    270119 me water prostate-check b45 "Yearly check."
    = 261211 drop water uhc 2027-01-01`
},
{
  id: 'mavis-tolliver', weekdays: ['tue', 'thu'], zip: '75216', town: 'Dallas', street: '2744 Honeylocust Quarry Dr', area: '214', since: '2025-01-27 11:20',
  about: 'Mavis (74) has rheumatoid arthritis in every finger and types with a pencil eraser. A visit to her rheumatologist every eight weeks, a new shoulder in October 2025, and a church van that takes her on Tuesdays and Thursdays.',
  traits: ['rheumatoid arthritis', 'medicine visits every eight weeks', 'shoulder replacement', 'Tuesdays and Thursdays with the church van', 'Medicare'],
  people: 'me Mavis Tolliver 1952-08-05 f ; glasses ; allergies ; dental "More than a year ago" ; meds "Methotrexate once a week, folic acid, prednisone 5 mg." ; meds "2025-06-10" "Methotrexate once a week, folic acid, tocilizumab infusion every month."',
  plans: 'me medicare 2017-08-01',
  care: `
    joints rheum
    arm ortho
    move pt
    doc internist f
    eyes ophthalmologist
    bones endocrinologist
    feet podiatrist
    lungs pulm
    dent dentist sp`,
  habit: {hours: [10, 12], lead: [14, 40], when: 'am', contact: 'Phone call', pharmacy: 'The one next to the fellowship hall.', answers: 0.55, read: 0.92, reviewDays: [3, 9]},
  log: `
    250211 me joints arthritis "Rheumatoid arthritis for 22 years. My doctor moved to Florida."
    250408 me joints follow-up-visit "Eight-week visit, hands are worse."
    250603 me joints follow-up-visit "Starting the infusions."
    250617 me arm shoulder-pain "Right shoulder will not go above my chin."
    250729 me joints follow-up-visit "Eight-week visit."
    250909 me doc pre-surgery-checkup "Checkup before the shoulder replacement on October 7."
    250923 me joints follow-up-visit "Eight-week visit, before surgery."
    251021 me arm follow-up-visit "Two weeks with the new right shoulder."
    251104 me move rehab-after-surgery "New right shoulder."
    251111/7x5 me move follow-up-visit "Second visit." "Third visit." "Combed my hair." "Reached the second shelf." "Raised my hand in church."
    * 5/5/5 @5 "The whole choir saw it."
    251216 me joints follow-up-visit "Eight-week visit."
    260210 me joints follow-up-visit "Eight-week visit."
    260303 me bones osteoporosis "Bones, after years of prednisone."
    260407 me joints follow-up-visit "Eight-week visit."
    260519 me eyes eye-exam "Dry eyes and yearly exam."
    260602 me joints follow-up-visit "Eight-week visit."
    260728 me joints follow-up-visit x1d:other "Eight-week visit."
    260804 me joints follow-up-visit "Eight-week visit."
    260929 me joints follow-up-visit "Eight-week visit."
    261020 me doc flu-shot "Flu shot."
    261124 me joints follow-up-visit "Eight-week visit."
    270119 me joints follow-up-visit b50 "Eight-week visit."`
},
{
  id: 'heather-quarterman', zip: '75218', town: 'Dallas', street: '9946 Lakegrovequill Dr', area: '469', since: '2025-01-22 20:40',
  about: 'Heather (40) and Ben (43) married with two children already: Lily (12) is hers and on her plan, Mason (9) is his and on his mother\'s. Weekends decide who books what; nobody is ever sure which card to bring, so she writes it in the note.',
  traits: ['blended family', 'each child on a different plan', 'which card to bring', 'every other week', 'child with asthma, child with braces', 'notes about insurance'],
  people: `
    me Heather Quarterman 1986-11-29 f ; contacts ; dental "Within 6 months"
    ben Ben Quarterman 1983-04-10 m spouse ; dental "Not sure" ; meds "2026-03-24" "Omeprazole 20 mg."
    lily Lily Quarterman 2014-02-22 f child ; dental "Within 6 months"
    mas Mason Quarterman 2017-08-26 m child guardian=ben ; allergies ; dental "Within 6 months" ; meds "Albuterol inhaler before sports."`,
  plans: 'me aetna 2020-01-01 ; lily aetna 2020-01-01 ; ben cigna 2018-01-01 ; mas uhc 2019-01-01 ; me dental 2020-01-01 ; lily dental 2020-01-01 ; mas dental2 2019-01-01',
  care: `
    kid pediatrician takes=aetna,uhc
    lungs allergist takes=uhc
    braces orthodontist
    kidteeth kidsdentist
    gut gi takes=cigna
    doc family
    lady gyn f
    eyes optometrist
    teeth dentist`,
  habit: {hours: [19, 21], lead: [5, 22], when: 'late', contact: 'Text message', answers: 0.5, read: 0.83, reviewDays: [1, 6]},
  log: `
    250211 mas kid pediatric-asthma n:"Mason is on his mother's UnitedHealthcare card, not ours." "Coughing after soccer."
    250318 mas lungs allergy-testing n:"UnitedHealthcare card, please." "What sets it off."
    250408 lily braces braces-consultation "The dentist says now or wait a year."
    250513 lily braces follow-up-visit "Braces on, teal."
    250624/49x5 lily braces braces-adjustment "Adjustment." "Adjustment." "Adjustment, orange and black." "Adjustment." "Adjustment."
    250729 lily kid sports-physical "Swim team form."
    250805 mas kid sports-physical n:"UnitedHealthcare card, please." "Soccer form."
    251014 lily kid flu-shot "Flu shot."
    251021 mas kid flu-shot n:"UnitedHealthcare card, please." "Flu shot."
    251118 me lady well-woman-exam "Yearly exam."
    260203 mas lungs follow-up-visit "Winter check."
    260224 lily braces braces-adjustment mv1d>260303 "Adjustment."
    260324 ben gut acid-reflux "Heartburn since the holidays."
    260421 ben gut follow-up-visit x5h:conflict "Heartburn after four weeks."
    260505 ben gut follow-up-visit "Heartburn after four weeks."
    * 5/5/4 "Fewer pills than I feared, less coffee than I hoped."
    260519 lily braces braces-adjustment "Adjustment."
    260728 lily kid sports-physical "Swim team form."
    260804 mas kid sports-physical "Soccer form."
    260908 lily braces retainer-check "Braces off."
    261013 lily kid flu-shot "Flu shot."
    261020 mas kid flu-shot "Flu shot."
    261117 mas lungs follow-up-visit "Before winter."
    270112 lily braces retainer-check b32 "Retainer check."`
},
{
  id: 'darnell-rutledge', zip: '75208', town: 'Dallas', street: '618 Copperline Notch Ave', area: '214', since: '2025-03-10 09:40',
  about: 'Darnell (35) cuts hair in his own chair, stands ten hours and has no insurance by arithmetic: he adds up what care costs him in a year and compares. Feet, a cyst, a tooth, blood pressure; he asks the price, pays, and keeps the receipts.',
  traits: ['barber', 'no insurance by choice', 'pays for every visit', 'compares prices', 'Mondays off', 'saved a doctor who takes no new patients'],
  people: 'me Darnell Rutledge 1991-12-21 m ; dental "More than a year ago" ; meds "2025-10-20" "Amlodipine 5 mg."',
  plans: '',
  care: `
    doc family sp m
    wish derm closed
    feet podiatrist sp
    lump surgeon sp
    tooth dentist sp
    fix endodontist sp
    move pt sp
    back massage sp
    eyes optometrist sp`,
  habit: {hours: [9, 10], lead: [2, 11], when: 'any', contact: 'Phone call', answers: 0.3, read: 0.81, reviewDays: [0, 4]},
  log: `
    250324 me feet heel-pain "Ten hours a day standing. No insurance, tell me the price first please."
    250407 me feet follow-up-visit "Two weeks with the inserts."
    = 250408 save feet wish
    250519 me lump lump-removal "Lump on the back of my neck, collar rubs it."
    250602 me lump follow-up-visit "Stitches out."
    250728 me tooth toothache b1 "Back tooth, been chewing on the left for a month."
    250804 me fix root-canal "Root canal or pull it."
    * 5/5/5 "Gave me two prices and two honest opinions."
    250825 me tooth follow-up-visit "Crown, second half in September."
    250915 me tooth follow-up-visit x3d:cost "Crown, second half."
    251006 me tooth follow-up-visit "Crown, second half."
    251020 me doc blood-pressure "158 at a health fair, in my own shop."
    251117 me doc follow-up-visit "Four weeks on the pill."
    260126 me back massage-session "Shoulders."
    260309 me doc follow-up-visit "Blood pressure, 129 today I hope."
    260413 me eyes eye-exam "I read hairlines for a living and they are getting blurry."
    260601 me move pt-evaluation "Right shoulder, clippers all day."
    260608/7x3 me move follow-up-visit "Second visit." "Third visit." "Last one I can pay for."
    260720 me tooth dental-cleaning "Cleaning, cheaper than the alternative."
    260914 me doc follow-up-visit mv2d>260928 "Half-year blood pressure check."
    261019 me doc flu-shot "Flu shot."
    261207 me back massage-session x5h:conflict "Shoulders before the holiday rush."
    270111 me doc follow-up-visit b27 "New year, same pill?"`
},
{
  id: 'folasade-akinwumi', zip: '75243', town: 'Dallas', street: '8613 Whitewingwick Ct', area: '972', since: '2025-02-06 14:25',
  about: 'Folasade (36) has sickle cell disease and a doctorate in statistics. She tracks pain days, keeps a letter for emergency rooms in her bag, and spent 2026 getting a hip looked at. Her hematologist sees her every two months, crisis or not.',
  traits: ['sickle cell disease', 'hematologist every two months', 'hip pain', 'emergency letter in the note', 'tracks pain days', 'eye checks because of the disease'],
  people: 'me Folasade Akinwumi 1990-03-17 f ; records ; glasses ; allergies ; dental "Within 6 months" ; meds "Hydroxyurea 1000 mg, folic acid." ; meds "2026-01-20" "Hydroxyurea 1500 mg, folic acid."',
  plans: 'me aetna 2019-01-01 ; me dental2 2019-01-01',
  care: `
    blood hematologist
    hip hipknee
    scan mri
    eyes retina
    doc internist f
    lungs pulm
    pain pain
    teeth dentist
    lady gyn f
    calm psychologist`,
  habit: {hours: [13, 15], lead: [10, 28], when: 'any', contact: 'Email', pharmacy: 'Specialty pharmacy, delivered.', answers: 0.9, read: 0.98, reviewDays: [1, 5]},
  log: `
    250218 me blood general-consultation n:"I carry a letter for emergency rooms and would like a new one with your name on it." "Sickle cell disease, new to this office. Four crises last year."
    250415 me blood follow-up-visit "Two-month visit, six pain days."
    250513 me eyes eye-exam "Yearly retina exam because of sickle cell."
    250610 me blood follow-up-visit "Two-month visit, four pain days."
    250812 me blood follow-up-visit "Two-month visit, heat was hard."
    250826 me blood follow-up-visit b1 "Out of the hospital yesterday."
    251014 me blood follow-up-visit "Two-month visit, two pain days."
    251028 me doc flu-shot "Flu shot."
    251209 me blood follow-up-visit "Two-month visit."
    260120 me blood follow-up-visit "Dose change."
    260217 me hip joint-swelling "Left hip hurts when I stand up." a:"Hip"
    260303 me scan mri-scan "Left hip, ordered by the orthopedist."
    260317 me hip follow-up-visit "Going over the hip scan." a:"Hip"
    * 5/5/5 "Showed me my hip and three roads, none of them today."
    260324 me blood follow-up-visit "Two-month visit, about the hip too."
    260512 me eyes eye-exam "Yearly retina exam because of sickle cell."
    260526 me blood follow-up-visit "Two-month visit, one pain day."
    260616 me lady well-woman-exam "Yearly exam."
    260721 me blood follow-up-visit "Two-month visit."
    260915 me blood follow-up-visit mv1d>260922 "Two-month visit."
    261006 me hip follow-up-visit "Half a year later." a:"Hip"
    261020 me doc flu-shot "Flu shot."
    261117 me blood follow-up-visit "Two-month visit, zero pain days. Zero."
    = 261118 save blood
    270119 me blood follow-up-visit b45 "Two-month visit."`
},
{
  id: 'eunice-broadnax', zip: '75232', town: 'Dallas', street: '6028 Cedarwax Notch Ln', area: '214', since: '2025-01-09 15:30',
  about: 'Eunice (69) cooks for her church and has diabetes; she sees no contradiction. Feet, eyes, kidneys and teeth are each checked on schedule, the grandchildren set up the account, and on New Year\'s Day 2026 she changed to a plan with a dental card.',
  traits: ['diabetes with every yearly check', 'plan change on January 1, 2026', 'church cook', 'grandchildren set up the account', 'midday phone calls', 'weight and walking group'],
  people: 'me Eunice Broadnax 1957-07-20 f ; diabetes ; glasses ; colonoscopy ; dental "More than a year ago" ; meds "Glipizide 5 mg, metformin 1000 mg twice a day, lisinopril 10 mg." ; meds "2026-05-19" "Semaglutide weekly, metformin 1000 mg twice a day, lisinopril 10 mg."',
  plans: 'me medicare 2022-07-01',
  care: `
    sugar endocrinologist takes=medicare
    sugar2 endocrinologist takes=advantage
    feet podiatrist takes=medicare
    eyes ophthalmologist takes=medicare
    kidney kidney takes=medicare
    doc internist f takes=medicare,advantage
    dent dentist
    food dietitian takes=medicare
    knees ortho`,
  habit: {hours: [12, 15], lead: [7, 22], when: 'am', contact: 'Phone call', answers: 0.45, read: 0.89, reviewDays: [2, 6]},
  log: `
    250121 me doc annual-physical "Yearly visit."
    250218 me sugar diabetes-care "A1C is 8.1 and I know why."
    250311 me feet diabetic-foot-care "Yearly foot check for diabetes."
    250415 me food diabetes-meal-planning "I cook for 80 people on Sundays and I taste."
    250429 me food follow-up-visit "Smaller spoon."
    250520 me sugar follow-up-visit "Three months, A1C 7.6."
    * 5/5/5 "Never once said peach cobbler in a mean voice."
    250617 me eyes diabetic-eye-exam "Yearly eye exam for diabetes."
    250715 me kidney high-creatinine "One number was a little high."
    250916 me sugar follow-up-visit "Three months."
    251021 me doc flu-shot "Flu shot."
    251118 me kidney follow-up-visit "Number again."
    = 251211 plan me advantage 2026-01-01
    = 251211 plan me dental4 2026-01-01
    260127 me doc annual-physical "Yearly visit, new card."
    260210 me dent dental-cleaning "I have a dental card now."
    260217 me sugar2 diabetes-care "New sugar doctor on the new plan."
    260324 me dent cavity-filling "Two fillings."
    260519 me sugar2 follow-up-visit "Starting the weekly shot."
    260811 me sugar2 follow-up-visit "Down 11 pounds."
    260825 me dent dental-cleaning "Cleaning."
    260922 me knees knee-pain "Left knee, walking group."
    261020 me doc flu-shot x1d:mistake "Flu shot."
    261027 me doc flu-shot "Flu shot."
    261117 me sugar2 follow-up-visit "A1C 6.4. Six point four!"
    270119 me doc annual-physical b30 "Yearly visit."
    270216 me sugar2 follow-up-visit b60 "Three months."`
},
{
  id: 'caleb-sorrells', zip: '75206', town: 'Dallas', street: '5719 Birchquill Ave Apt 3', area: '469', since: '2025-08-31 22:35',
  about: 'Caleb (19) started college in Dallas in August 2025 with severe acne and a strict medicine that wants a visit every thirty days. Seven months of it, then clear skin, then a year in which he only comes for a scar, a flu shot and his eyes.',
  traits: ['college student', 'monthly visits for seven months, then almost none', 'acne medicine with strict rules', 'video when possible', 'parents\' plan from another state', 'late-night booking'],
  people: 'me Caleb Sorrells 2007-02-08 m ; contacts ; dental "Within 6 months" ; meds "2025-10-14" "Isotretinoin 20 mg." ; meds "2025-11-13" "Isotretinoin 40 mg." ; meds "2026-05-15" "None."',
  plans: 'me aetna 2007-02-08 ; me dental 2010-01-01',
  care: `
    skin derm
    doc np
    mood psychiatrist
    lips family
    eyes optometrist
    teeth dentist
    wrist hand`,
  habit: {hours: [21, 22], lead: [3, 9], when: 'pm', contact: 'Text message', answers: 0.25, read: 0.69, reviewDays: [0, 2]},
  log: `
    250911 me skin acne "Face, chest and back since I was 14. Nothing worked." a:"Face, chest and back"
    251014 me skin follow-up-visit "Blood test and first month." a:"Face, chest and back"
    251113/30x6 me skin follow-up-visit "Month two, worse before better." "Month three." "Month four, my mom cried." "Month five." "Month six." "Month seven, last one."
    * 5/5/5 @3 "Sent my mom a picture without a filter."
    260120 me mood depression "The medicine asks for a check, and it was a low month."
    260217 me mood follow-up-visit "Better."
    260324 me doc annual-physical "Physical for a summer camp job."
    260428 me lips sore-throat b1 any "Throat like sandpaper, finals next week."
    260616 me skin follow-up-visit "One month after the last pill."
    260825 me eyes contact-lens-fitting "My eyes are not dry any more."
    260915 me teeth dental-cleaning "Cleaning."
    260922 me skin follow-up-visit x1d:better "Scars on the left cheek."
    261013 me doc flu-shot "Flu shot."
    261027 me wrist hand-or-wrist-pain b1 "Fell off a scooter, right wrist."
    261110 me wrist follow-up-visit "Right wrist after two weeks."
    261208 me skin follow-up-visit "Scars on the left cheek."
    = 251020 save skin
    = 260301 save mood
    270119 me mood follow-up-visit b32 "Winter check, my idea."
    270202 me skin follow-up-visit b48 "Second look at the scars."`
},
{
  id: 'judith-halvorsen', zip: '75230', town: 'Dallas', street: '7115 Willowispwick Rd', area: '214', since: '2025-01-03 10:50',
  about: 'Judith (66) ran marathons until her left hip gave out. She got a new one in June 2025, walked a 5K the next May, and then began to negotiate with the right one. A retired accountant, she reads policies before she books and pays no fees.',
  traits: ['hip replacement', 'three rounds of rehab', 'reads cancellation policies', 'never paid a fee', 'swimmer in the meantime', 'Medicare since 2025'],
  people: 'me Judith Halvorsen 1960-01-18 f ; glasses ; colonoscopy ; dental "Within 6 months" ; meds "Vitamin D." ; meds "2025-06-10" "Aspirin for four weeks, vitamin D."',
  plans: 'me medicare 2025-01-01',
  care: `
    hip hipknee
    move pt
    doc internist
    heart cardiologist
    skin derm
    teeth dentist sp
    bones rheum
    food nutrition sp
    eyes ophthalmologist
    lady gyn f`,
  habit: {hours: [10, 11], lead: [15, 45], when: 'am', contact: 'Email', answers: 0.75, read: 1, reviewDays: [2, 4]},
  log: `
    250121 me hip arthritis "Left hip, eleven marathons." a:"Hip"
    250204 me move pt-evaluation "Left hip, trying everything else first."
    250211/7x4 me move follow-up-visit "Second visit." "Third visit." "Fourth visit." "It is not enough."
    250408 me hip follow-up-visit "Deciding on the date." a:"Hip"
    250513 me doc pre-surgery-checkup "Checkup before the hip replacement on June 3."
    250520 me heart heart-checkup "The hospital wants a heart check at my age."
    250617 me hip follow-up-visit "Two weeks with the new left hip." a:"Hip"
    250624 me move rehab-after-surgery "New left hip, three weeks."
    250701/7x6 me move follow-up-visit "Cane." "Cane, stairs." "No cane." "Pool allowed." "One mile." "Two miles."
    * 5/5/5 @6 "Set the pace, then told me to slow down. Rightly."
    250909 me hip follow-up-visit "Three months." a:"Hip"
    251104 me doc flu-shot "Flu shot."
    260120 me skin skin-check "Outdoor runner, forty years." a:"Shoulders, legs, face"
    260324 me teeth dental-cleaning "Cleaning."
    260512 me doc annual-physical "Yearly visit. I walked a 5K on Saturday."
    260609 me hip follow-up-visit "One year." a:"Hip"
    260929 me hip arthritis "Now the right one." a:"Hip"
    261013 me move pt-evaluation "Right hip, trying everything else first, again."
    261020/7x3 me move follow-up-visit "Second visit." "Third visit." "Fourth visit."
    261103 me doc flu-shot "Flu shot."
    270126 me hip follow-up-visit b55 "Right hip, how long can I wait." a:"Hip"`
}
];
