'use strict';
// The household of version 2, kept: Hui, her partner Haoran, Mia and Leo in Los Angeles, with the same people, member ids,
// clinicians and visit times where the calendar still has them, and the visits version 2 had to leave out because its
// catalog had no dentist, OB-GYN, physical therapist, therapist, allergist, optometrist, dermatologist, ENT, orthopedist or
// gastroenterologist. Its cases: a visit on Monday inside its cancellation window, a late-cancellation fee, a waived one, two
// missed visits, a practice-side cancellation, two moved visits, and Leo's visit after the holidays.
module.exports = [{
  id: 'default', file: 'default.json', kept: true, weekdays: false, zip: '90034', town: 'Los Angeles', street: '3407 Larkmere Ave', area: '310', phone: '(310) 555-0147', since: '2025-01-06 19:10', account: 'acct-patient-001', mail: 'mail-patient-001',
  ids: {me: 'person-patient-001', dad: 'person-patient-002', mia: 'person-patient-003', leo: 'person-patient-004'},
  members: {me: 'AET-4417-0921', dad: 'AET-3318-2207', mia: 'AET-4417-0923', leo: 'AET-4417-0924'},
  about: 'Hui (38) runs the household\'s care: her partner Haoran (40), Mia (9) and Leo (6). Regular checkups, shared dentist, a stretch of video therapy, Haoran\'s back and knee, Leo\'s ears.',
  traits: ['family of four', 'one pediatrician for both children', 'video therapy paid by the family', 'books for everyone'],
  people: `
    me Hui Lin 1988-04-09 f ; therapy ; dental "6 to 12 months ago" ; glasses
    dad Haoran Lin 1986-10-27 m partner ; dental "6 to 12 months ago"
    mia Mia Lin 2017-05-12 f child ; glasses ; dental "6 to 12 months ago"
    leo Leo Lin 2020-09-03 m child ; dental "6 to 12 months ago"`,
  plans: 'me aetna 2025-01-01 ; dad aetna 2025-01-01 ; mia aetna 2025-01-01 ; leo aetna 2025-01-01 ; me dental 2025-01-01 ; dad dental 2025-01-01 ; mia dental 2025-01-01 ; leo dental 2025-01-01',
  care: `
    ped pediatrician id=prv-z12637
    pcp family id=prv-z601676
    docH family id=prv-z601695
    dentist dentist
    gyn gyn f
    pt pt
    ther therapist video f sp
    allergy allergist
    eyes optometrist
    derm derm
    ent ent
    ortho ortho
    gi gi
    ped2 pediatrician id=prv-z740118`,
  habit: {hours: [19, 21], lead: [7, 24], when: 'any', contact: 'Email', pharmacy: 'Mail order through the plan.', answers: 0.5, read: 1},
  log: `
    250218 leo ped sick-child-visit at09:15 booked250218T07:25 "Fever and cough since yesterday."
    250226 me pcp new-patient-visit at08:00 booked250220T17:12 "New to the practice, looking for a regular doctor."
    250312 dad docH annual-physical at11:15 booked250219T13:35 "Annual physical and routine labs."
    250319 me dentist dental-cleaning am "Regular cleaning."
    = 250219 save ped
    250329 mia ped sick-child-visit at10:45 booked250328T15:26 "Stomach bug, not keeping fluids down well."
    250415 leo ped annual-pediatric-checkup at10:30 booked250323T18:35 "Yearly checkup."
    250423 me gyn well-woman-exam am "Annual exam."
    250501 dad dentist dental-cleaning pm "Regular cleaning."
    250508 dad pt pt-evaluation am "Lower back pain after moving furniture."
    * 5/5/5 "Left with three exercises written down, and they fit into a lunch break."
    250513 me ther individual-therapy v pm "Work stress and sleep."
    250515/7x2 dad pt follow-up-visit am "Second visit, bending is easier." "Third visit, still stiff in the morning."
    250521 leo allergy seasonal-allergies am "Sneezing and itchy eyes every spring."
    250527 me ther follow-up-visit v pm x4d:conflict "Second session."
    250529 dad pt follow-up-visit am px1d "Fourth visit."
    250605 dad pt follow-up-visit am "Making up last week's visit."
    250610/14x2 me ther follow-up-visit v pm "Sleep log for the last two weeks." "Boundaries around evening work."
    250621 me eyes eye-exam sat "Routine eye exam."
    250708 me ther follow-up-visit v pm "Last session before the summer."
    250716 mia dentist dental-cleaning pm "Six-month cleaning and checkup."
    250716 leo dentist dental-cleaning next "Six-month cleaning and checkup."
    250820 me pcp lab-results at08:30 booked250804T13:54 "Go over blood test results."
    250917 me dentist dental-cleaning am "Six-month cleaning and checkup."
    250920 mia ped pediatric-sports-physical at09:00 booked250903T12:43 "Physical for school and soccer."
    * 5/5/4 +2 "The form was ready before we left, and Mia was at ease."
    251015 dad dentist dental-cleaning pm x5d:conflict "Six-month cleaning."
    251021 me derm skin-check am mv4d>251104 "Full skin check, one mole to look at." a:"Everywhere, and a mole on the left shoulder"
    251029 dad dentist dental-cleaning pm "Six-month cleaning."
    251111 leo ped immunization at14:45 booked251025T20:04 "Flu shot."
    251122 mia ped immunization at09:15 booked251101T18:28 "Flu shot."
    251126 me pcp flu-shot at09:30 booked251118T07:42 "Flu shot."
    251129 mia eyes eye-exam sat "Vision check, squinting at the board."
    251203 dad docH flu-shot at14:30 booked251119T12:55 "Flu shot."
    251218 mia ped sick-child-visit at13:00 booked251217T17:53 "Sore throat and runny nose for three days."
    260113 leo ped ear-pain at10:15 booked260113T06:52 "Pulling at his ear since last night."
    260121 mia dentist dental-cleaning pm "Six-month cleaning and checkup."
    260121 leo dentist dental-cleaning next "Six-month cleaning and checkup."
    260217 me ther follow-up-visit v pm "Checking in after the fall."
    260304 me pcp annual-physical at10:00 booked260224T21:34 "Annual physical and routine labs."
    260310 me ther follow-up-visit v pm "Checking in on the plan from last time."
    260318 dad docH annual-physical at10:15 booked260222T20:47 "Yearly checkup."
    260324 leo ped sick-child-visit at09:30 booked260323T19:26 "Sore throat and runny nose for three days."
    260401 me dentist dental-cleaning am miss "Regular cleaning."
    260414 leo ped annual-pediatric-checkup at10:30 booked260324T10:16 "Annual well visit."
    260415 me dentist dental-cleaning am "Cleaning, after the one missed two weeks ago."
    260422 mia allergy seasonal-allergies pm "Sneezing and itchy eyes every spring."
    260429 me gyn well-woman-exam am "Annual exam."
    260513 dad dentist dental-cleaning pm "Six-month cleaning."
    260523 mia ped sick-child-visit at10:00 booked260523T07:58 "Fever and cough since yesterday."
    260609 leo ent ear-infection am pm2d>260611 x7h:better "Third ear infection since January."
    260616 dad ortho knee-pain am "Knee pain after running."
    260618 leo ent ear-infection am "Ear pain came back over the weekend."
    260630 dad ortho follow-up-visit am mv5d>260707 "Knee after two weeks of rest."
    260715 me derm follow-up-visit am "Second look at the mole on the left shoulder." a:"Left shoulder"
    260722 mia dentist dental-cleaning pm "Six-month cleaning and checkup."
    260722 leo dentist dental-cleaning next "Six-month cleaning and checkup."
    260819 me pcp lab-results at08:30 booked260731T14:54 "Go over blood test results."
    * 5/4/5 +1 "On time, and every question got an answer."
    260825 dad gi acid-reflux am miss "Heartburn most nights."
    260908 dad gi acid-reflux am "Heartburn most nights; sorry about the missed visit in August."
    260919 mia ped pediatric-sports-physical at09:45 booked260906T07:21 "Physical for school and soccer."
    260919 leo ped pediatric-sports-physical at10:00 booked260906T07:22 "School physical form."
    261014 me dentist dental-cleaning am "Six-month cleaning."
    261021 dad dentist dental-cleaning pm "Six-month cleaning."
    261110 me pcp flu-shot at09:30 booked261026T18:59 x23h:conflict "Flu shot."
    261112 me pcp flu-shot at08:30 booked261028T11:23 "Flu shot."
    261114 mia ped immunization at10:00 booked261106T11:31 px1d "Flu shot."
    261121 mia ped immunization at09:30 booked261116T11:53 "Flu shot."
    261121 leo ped immunization at09:45 booked261116T11:55 "Flu shot."
    261125 dad docH flu-shot at16:45 booked261103T16:52 "Flu shot."
    = 260323 save pcp
    = 261128 save ped2
    261212 me eyes eye-exam sat "Routine eye exam."
    261221 me pcp follow-up-visit at08:30 booked261210T19:24 "Follow-up from the last visit."
    261229 leo ped pediatric-follow-up at11:15 booked261218T20:05 "Checking in on the plan from last time."
    270107 me derm follow-up-visit am b21 "Yearly look at the same mole." a:"Left shoulder"
    270114 dad dentist cavity-filling pm b35 "Filling for the cavity found at the last cleaning."
    270123 mia eyes eye-exam sat b36 "New glasses for the second half of the school year."`
}];
