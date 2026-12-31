'use strict';
// Phoenix: ten households. See tools/users/parse.cjs for how to read them.
module.exports = [
{
  id: 'colette-vanderhoek', zip: '85018', town: 'Phoenix', street: '4127 E Saguaro Lantern Ln', area: '602', since: '2025-01-22 12:40',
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
  id: 'harlan-ostrowick', zip: '85032', town: 'Phoenix', street: '16290 N Coyote Lantern Dr', area: '480', since: '2025-02-03 07:05',
  about: 'Harlan (72) and Bettina (70) live in Phoenix from October to May and leave for the summer. Harlan had two skin cancers removed and plays golf on a sore shoulder; Bettina watches her bones and her thyroid. They share one account, and the early mornings are his.',
  traits: ['retired couple', 'away every summer', 'skin cancer follow-up', 'Medicare Advantage and Original Medicare in one household', 'early mornings', 'one missed visit'],
  people: `
    me Harlan Ostrowick 1954-04-11 m ; allergies ; colonoscopy ; glasses ; dental "Within 6 months" ; meds "Amlodipine 5 mg, tamsulosin 0.4 mg."
    wife Bettina Ostrowick 1956-09-28 f spouse ; glasses ; dental "Within 6 months" ; meds "Levothyroxine 75 mcg, vitamin D." ; meds "2025-11-12" "Levothyroxine 88 mcg, vitamin D, alendronate once a week."`,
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
    breast mammogram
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
    250408 wife breast mammogram am "Yearly mammogram."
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
    260407 wife breast mammogram am "Yearly mammogram."
    260414 me joint follow-up-visit x2d:better "Shoulder, before the summer."
    261013 me doc annual-physical "Yearly visit, back in town."
    261020 wife docB flu-shot am "Flu shot."
    261027 me skin skin-check "Half-year skin check." a:"Face, ears, scalp"
    261110 wife bones follow-up-visit am "A year on the weekly pill."
    = 261112 plan me advantage 2027-01-01
    261208 me ears follow-up-visit "The left aid whistles."
    270112 wife thyroid follow-up-visit am b30 "Yearly blood test."
    270119 me joint shoulder-pain b38 "Right shoulder again."`
}
];
