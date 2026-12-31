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
    clinic np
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
  id: 'guorong-shenwu', zip: '11355', town: 'Flushing', street: '42-318 Peartree Hollow Ave', area: '718', since: '2025-01-08 09:15', language: 'Mandarin',
  about: 'Guorong (77) is a retired tailor and a widower. He keeps a paper calendar, books weeks ahead in the morning and asks for a Mandarin interpreter. Heart, sugar and eyes each have their own doctor; the cataract was done in the spring of 2026.',
  traits: ['retired', 'Original Medicare', 'needs a Mandarin interpreter', 'several specialists', 'books weeks ahead in the morning', 'reads every notice'],
  people: `me Guorong Shenwu 1949-05-30 m ; interpreter Mandarin ; diabetes ; glasses ; allergies ; dental "More than a year ago" ; colonoscopy ; meds "Metformin 500 mg twice a day, lisinopril 10 mg, atorvastatin 20 mg." ; meds "2025-10-08" "Metformin 1000 mg twice a day, lisinopril 20 mg, atorvastatin 20 mg, baby aspirin."`,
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
    260714 me dent dental-cleaning "A back tooth moves when I chew."
    260728 me dent follow-up-visit x6d:cost "Second visit for the back tooth."
    260818 me heart follow-up-visit "Six-month check, bring the blood pressure book."
    260922 me water follow-up-visit mv7d>261006 "The new pill helps, up twice a night now."
    261013 me doctor flu-shot "Flu shot for people over 65."
    261110 me sugar follow-up-visit "Six-month check."
    261201 me feet diabetic-foot-care "Six-month foot check."
    270112 me heart follow-up-visit b40 "Six-month check."
    270209 me doctor annual-physical b62 open "Yearly visit with my list of medicines."`
}
];
