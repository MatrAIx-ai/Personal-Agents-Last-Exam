'use strict';
// Hand-authored text bank for the build: tools/catalog-synthetic.cjs and tools/seed-synthetic.cjs (build time only).
//
// The words a v2 seed says that no page publishes: the practices' intake questions and the wording of the
// household's notices. All of it was written for Visitwise; none of it is taken from the reference product or from
// any listing or review. Placeholders such as {display} are filled from the record. Intake questions are keyed by
// the v1 specialty ids; tools/seed-synthetic.cjs maps each Zocdoc specialty to them (tools/specialty-map.cjs) and
// stores the Zocdoc ids in the question's specialty_ids. (The v1 banks of invented names, streets, bios and reviews
// went with the v1 generator: v2 shows the published names, addresses and reviews.)

// ---- intake questions ---------------------------------------------------------------------------------------------
// Worded for whoever fills the form: the patient or a guardian booking for a child ("the patient", not "you").
const INTAKE_GENERIC = [
  {id: 'q-reason-detail', label: 'In a sentence or two, what should this visit cover?', kind: 'text', required: true},
  {id: 'q-allergies', label: 'Does the patient have any medication allergies?', kind: 'yes_no', required: true},
  {id: 'q-medications', label: 'Medications the patient takes now, with doses if known', kind: 'text', required: false},
  {id: 'q-pharmacy', label: 'Preferred pharmacy (name and cross streets)', kind: 'text', required: false},
  {id: 'q-interpreter', label: 'Is an interpreter needed at the visit?', kind: 'choice', required: false, options: ['No', 'Spanish', 'Mandarin', 'Korean', 'Farsi', 'Other']},
  {id: 'q-records', label: 'Have records from a previous provider been sent to this office?', kind: 'yes_no', required: false},
  {id: 'q-contact', label: 'Best way to reach you about this visit', kind: 'choice', required: false, options: ['Phone call', 'Text message', 'Email']}
];
const INTAKE_SPECIALTY = {
  pediatrics: [{id: 'q-ped-vaccines', label: 'Is the child up to date on vaccines?', kind: 'choice', required: true, options: ['Yes', 'No', 'Not sure']},
    {id: 'q-ped-forms', label: 'Is a school, camp or sports form needed?', kind: 'yes_no', required: false},
    {id: 'q-ped-guardian', label: 'Who will bring the child to the visit?', kind: 'choice', required: true, options: ['Parent or legal guardian', 'Other adult with written consent']}],
  dermatology: [{id: 'q-derm-area', label: 'Which areas of skin should be checked?', kind: 'text', required: true},
    {id: 'q-derm-fullcheck', label: 'Should this visit include a full-body skin check?', kind: 'yes_no', required: false}],
  dentistry: [{id: 'q-dent-last', label: 'When was the patient\'s last dental cleaning?', kind: 'choice', required: true, options: ['Within 6 months', '6 to 12 months ago', 'More than a year ago', 'Not sure']},
    {id: 'q-dent-pain', label: 'Is the patient in pain right now?', kind: 'yes_no', required: true}],
  orthopedics: [{id: 'q-ortho-area', label: 'Where is the problem?', kind: 'choice', required: true, options: ['Knee', 'Shoulder', 'Hip', 'Back or neck', 'Hand or wrist', 'Foot or ankle', 'Other']},
    {id: 'q-ortho-imaging', label: 'Have X-rays or an MRI been done for this?', kind: 'yes_no', required: false}],
  'physical-therapy': [{id: 'q-pt-referral', label: 'Is there a referral or prescription for physical therapy?', kind: 'yes_no', required: true},
    {id: 'q-pt-surgery', label: 'Is this visit after a surgery?', kind: 'yes_no', required: false}],
  'therapy-counseling': [{id: 'q-ther-format', label: 'Preferred way to meet', kind: 'choice', required: true, options: ['In person', 'Video', 'Either']},
    {id: 'q-ther-before', label: 'Has the patient been in therapy before?', kind: 'yes_no', required: false}],
  psychology: [{id: 'q-psy-goal', label: 'Is this for therapy, an assessment, or not sure yet?', kind: 'choice', required: true, options: ['Therapy', 'Assessment', 'Not sure']}],
  psychiatry: [{id: 'q-psych-meds', label: 'Is the patient taking any psychiatric medication now?', kind: 'yes_no', required: true}],
  obgyn: [{id: 'q-ob-pregnant', label: 'Is the patient pregnant, or possibly pregnant?', kind: 'choice', required: true, options: ['No', 'Yes', 'Not sure']},
    {id: 'q-ob-lmp', label: 'First day of the last period, if known', kind: 'text', required: false}],
  optometry: [{id: 'q-opt-contacts', label: 'Does the patient wear contact lenses?', kind: 'yes_no', required: true},
    {id: 'q-opt-glasses', label: 'Will the patient bring their current glasses?', kind: 'yes_no', required: false}],
  ophthalmology: [{id: 'q-oph-drops', label: 'Can someone drive the patient home if their eyes are dilated?', kind: 'yes_no', required: false}],
  cardiology: [{id: 'q-card-tests', label: 'Has the patient had an EKG, echo or stress test in the past year?', kind: 'yes_no', required: false}],
  'allergy-immunology': [{id: 'q-allergy-antihist', label: 'Have antihistamines been stopped for 5 days (needed for skin testing)?', kind: 'choice', required: true, options: ['Yes', 'No', 'Not having testing']}],
  gastroenterology: [{id: 'q-gi-colonoscopy', label: 'Has the patient had a colonoscopy before?', kind: 'yes_no', required: false}],
  neurology: [{id: 'q-neuro-imaging', label: 'Has the patient had a brain MRI or CT for this?', kind: 'yes_no', required: false}],
  endocrinology: [{id: 'q-endo-labs', label: 'Has the patient had blood work in the last 3 months?', kind: 'yes_no', required: false}],
  'family-medicine': [{id: 'q-fm-forms', label: 'Is a form needed (school, sports, work)?', kind: 'yes_no', required: false}],
  'internal-medicine': [{id: 'q-im-fasting', label: 'Will the patient be fasting for lab work at this visit?', kind: 'yes_no', required: false}],
  ent: [{id: 'q-ent-hearing', label: 'Is hearing loss part of the reason for the visit?', kind: 'yes_no', required: false}],
  podiatry: [{id: 'q-pod-diabetes', label: 'Does the patient have diabetes?', kind: 'yes_no', required: true}],
  urology: [{id: 'q-uro-sample', label: 'The patient should arrive able to give a urine sample. Understood?', kind: 'yes_no', required: false}],
  rheumatology: [{id: 'q-rheum-labs', label: 'Are there recent lab results to share?', kind: 'yes_no', required: false}],
  pulmonology: [{id: 'q-pulm-inhaler', label: 'Does the patient use an inhaler now?', kind: 'yes_no', required: false}],
  chiropractic: [{id: 'q-chiro-injury', label: 'Is this from an accident or injury?', kind: 'yes_no', required: true}],
  'nurse-practitioner': [{id: 'q-np-symptoms', label: 'How long have the symptoms lasted?', kind: 'choice', required: false, options: ['Less than a week', '1 to 4 weeks', 'Longer']}]
};

// ---- notices (other kinds than the booking confirmation, which src/notices.cjs writes) --------------------------------------
// {who} = "Your" or "Mia's", {display}, {practice}, {when} (spoken local time), {where}.
const NOTICE = {
  booking_confirmed: {title: 'Visit booked with {display}',
    body: '{who} visit with {display} at {practice} is booked for {when} PT, {where}. Open Visitwise to see the visit details and the practice\'s cancellation policy.'},
  reminder: {title: 'Reminder: visit with {display} on {day}',
    body: 'This is a reminder that {whol} visit with {display} at {practice} is on {when} PT, {where}. If you need to cancel, the practice asks for {window} hours\' notice.'},
  cancelled: {title: 'Visit with {display} cancelled',
    body: '{who} visit with {display} on {when} PT has been cancelled.{fee} You can book a new time on Visitwise.'},
  practice_cancelled: {title: '{practice} cancelled a visit',
    body: '{practice} cancelled {whol} visit with {display} on {when} PT. No fee applies. Open Visitwise to choose another time.'},
  rescheduled: {title: 'Visit with {display} moved to {day}',
    body: '{who} visit with {display} has been moved to {when} PT, {where}. The earlier time has been released.'},
  practice_rescheduled: {title: '{practice} moved a visit',
    body: '{practice} moved {whol} visit with {display} to {when} PT, {where}. Open Visitwise if the new time does not work.'},
  fee_recorded: {title: 'Fee recorded for a visit with {display}',
    body: 'A {feekind} fee of {amount} was recorded for {whol} visit with {display} on {when} PT, under the practice\'s policy at booking.'},
  review_request: {title: 'How was your visit with {display}?',
    body: 'Thanks for visiting {display} at {practice}. You can leave a short review on Visitwise; it helps other patients choose.'},
  plan_changed: {title: 'Check the plan for an upcoming visit',
    body: 'The plan on file for {whol} visit with {display} on {when} PT changed. Open Visitwise to confirm the plan for this visit.'}
};

module.exports = {INTAKE_GENERIC, INTAKE_SPECIALTY, NOTICE};
