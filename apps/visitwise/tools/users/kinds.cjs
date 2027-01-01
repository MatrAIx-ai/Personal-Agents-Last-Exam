'use strict';
// Kinds of care a persona can ask for, as rules over the catalog: the clinician's own (primary) specialty and, where one
// specialty holds very different jobs, the label it goes by. `also` widens the rule when the city has nobody for it.
const K = (specs, label = null, more = {}) => ({specs: [].concat(specs), label, ...more});
// Offices a general rule should not send an ordinary household to, by name: mental-health groups for primary care, and care for a
// closed circle of patients.
const NOT_GENERAL = /psych|behavior|mental|mind|recovery|addiction|hospice|homeless|circle the city|veteran|correction|nursing home|wound|student|pain|weight|sleep|medspa|aesthet/i;
// Care for a closed circle: tribal health services, clinics for people without a home, and offices on military posts (by ZIP). Only an
// account marked `military` is sent to the latter.
const CLOSED = /indian health|circle the city|homeless|hospice/i, POSTS = new Set(['92134', '92140', '92145', '78234']);
const GENERAL = new Set(['family', 'internist', 'geriatrician', 'np', 'pa', 'pediatrician', 'gyn', 'obgyn']);
// Children's offices, which a grown patient is not sent to.
const CHILDRENS = /child|pediatric|kids/i;
// The plan kind that pays for a kind of care first, when the patient has one.
const PAYS = {optometrist: 'vision', dentist: 'dental', kidsdentist: 'dental', orthodontist: 'dental', endodontist: 'dental', periodontist: 'dental', oralsurgeon: 'dental', prosthodontist: 'dental', cosmetic: 'dental'};
const NOT_CHILD = /^(?!.*(Pediatric|Child)).*$/;
const KINDS = {
  family: K('family-physicians'), internist: K('internists', /^Internist$/), geriatrician: K('internists', /Geriatrician/, {also: 'internist'}),
  np: K('nurse-practitioners', /^(Family|Adult|Primary Care)? ?Nurse Practitioner$/), pa: K('physician-assistants', /^Physician Assistant$/),
  pediatrician: K('pediatricians', /^Pediatrician$/), devped: K('pediatricians', /Developmental/, {also: 'pediatrician'}),
  dentist: K('dentists'), kidsdentist: K('pediatric-dentists', null, {also: 'dentist'}), orthodontist: K('orthodontists'), endodontist: K('endodontists'), periodontist: K('periodontists'),
  cosmetic: K('cosmetic-dentists', null, {any: true, also: 'dentist'}), oralsurgeon: K('oral-surgeons'), prosthodontist: K('prosthodontists', null, {also: 'dentist'}),
  obgyn: K('obgyns', /^(OB-GYN|Obstetrician)$/), gyn: K('obgyns', /^(OB-GYN|Gynecologist)$/), mfm: K('obgyns', /Maternal/, {also: 'obgyn'}), urogyn: K('obgyns', /Urogyn/, {also: 'gyn'}), midwife: K('midwives'),
  fertility: K('infertility-specialists', null, {also: 'gyn'}),
  derm: K('dermatologists', /^Dermatologist$/), mohs: K('dermatologists', /Mohs/, {also: 'derm'}), plastic: K('plastic-surgeons'),
  optometrist: K('optometrists'), ophthalmologist: K('ophthalmologists', /^Ophthalmologist$/), retina: K('ophthalmologists', /Retina/, {also: 'ophthalmologist'}), glaucoma: K('ophthalmologists', /Glaucoma/, {also: 'ophthalmologist'}),
  allergist: K('allergists', NOT_CHILD), kidsallergist: K('allergists', /Pediatric/, {also: 'allergist'}), ent: K('ear-nose-throat-doctors', NOT_CHILD), kidsent: K('ear-nose-throat-doctors', /Pediatric/, {also: 'ent'}),
  cardiologist: K('cardiologists', /^(Cardiologist|Interventional Cardiologist|Heart Failure Cardiologist)$/), rhythm: K('cardiologists', /Electrophys/, {also: 'cardiologist'}), kidscardiologist: K('cardiologists', /Pediatric|Congenital/, {also: 'cardiologist'}),
  gi: K('gastroenterologists', NOT_CHILD), kidsgi: K('gastroenterologists', /Pediatric/, {also: 'gi'}), endocrinologist: K('endocrinologists', NOT_CHILD), kidsendo: K('endocrinologists', /Pediatric/, {also: 'endocrinologist'}),
  rheum: K('rheumatologists', NOT_CHILD), neuro: K('neurologists', NOT_CHILD), kidsneuro: K('neurologists', /Pediatric/, {also: 'neuro'}), pulm: K('pulmonologists', /^Pulmonologist$/), kidspulm: K('pulmonologists', /Pediatric/, {also: 'pulm'}),
  kidney: K('nephrologists', NOT_CHILD), urologist: K('urologists', NOT_CHILD), hematologist: K('hematologists', NOT_CHILD), oncologist: K('oncologists', /Medical/), infectious: K('infectious-disease-specialists', NOT_CHILD),
  sleep: K('sleep-medicine-specialists'), travel: K('travel-medicine-specialists', NOT_CHILD, {any: true}),
  pt: K('physical-therapists', NOT_CHILD), kidspt: K('physical-therapists', /Pediatric/, {also: 'pt'}), chiro: K('chiropractors', NOT_CHILD), acupuncture: K('acupuncturists'), massage: K('massage-therapists'), podiatrist: K('podiatrists'),
  ortho: K('orthopedic-surgeons', /^(Orthopedic Surgeon|Sports Medicine Orthopedic Surgeon)$/), hipknee: K('orthopedic-surgeons', /Hip and Knee/, {also: 'ortho'}), spine: K('orthopedic-surgeons', /Spine/, {also: 'ortho'}),
  kidsortho: K('orthopedic-surgeons', /Pediatric/, {also: 'ortho'}), hand: K('hand-surgeons'), sports: K('sports-medicine-specialists'), pain: K('pain-management-specialists'), physiatrist: K('physiatrists', NOT_CHILD), neurosurgeon: K('neurosurgeons'),
  surgeon: K('surgeons', /General Surgeon/), vein: K('surgeons', /Vascular/, {also: 'surgeon'}),
  psychiatrist: K('psychiatrists', /^Psychiatrist$/), kidspsychiatrist: K('psychiatrists', /Child/, {also: 'psychiatrist'}), psychnp: K('nurse-practitioners', /Psychiatric/, {also: 'psychiatrist'}),
  psychologist: K('psychologists', /^(Clinical Psychologist|Psychologist|Counseling Psychologist)$/, {also: 'therapist'}), kidspsychologist: K('psychologists', /Child/, {also: 'psychologist'}), neuropsych: K('psychologists', /Neuropsych/, {also: 'psychologist'}),
  therapist: K('therapist-counselors', /Social Worker|Counselor$/, {also: 'couples'}), couples: K('marriage-and-family-therapists', null, {also: 'psychologist'}), analyst: K('psychotherapists', null, {also: 'therapist'}),
  speech: K('speech-language-pathologists'), audiologist: K('audiologists'), hearingaid: K('hearing-specialist', null, {also: 'audiologist'}), dietitian: K('dietitians'), nutrition: K('nutritionists', null, {also: 'dietitian'}), naturopath: K('naturopathic-doctors', null, {also: 'nutrition'}),
  urgent: K('urgent-care', null, {also: 'er'}), er: K('emergency-medicine-physicians', NOT_CHILD), retail: K('retail-clinics', null, {also: 'np'}),
  xray: K('x-ray-facilities', null, {also: 'radiologist'}), mri: K('mri-facilities', null, {also: 'radiologist'}), mammogram: K('mammography-facilities'), ultrasound: K('ultrasound-facilities', null, {also: 'radiologist'}), radiologist: K('radiologists', /Diagnostic/)
};
// A reason that a fallback kind does not list is booked as the nearest one it does.
const NEAR = {'x-ray-scan': 'general-consultation', 'mri-scan': 'general-consultation', 'ultrasound-scan': 'general-consultation', 'pregnancy-ultrasound': 'general-consultation',
  'bone-density-scan': 'general-consultation', 'childs-dental-checkup': 'dental-cleaning', 'childs-first-dental-visit': 'dental-cleaning', 'dental-sealants': 'dental-cleaning', 'crown-or-bridge': 'broken-tooth', dentures: 'broken-tooth', 'veneers-consultation': 'broken-tooth',
  'covid-or-flu-test': 'fever-or-flu', 'urinary-infection-symptoms': 'fever-or-flu', 'sore-throat': 'fever-or-flu', 'minor-burn': 'minor-injury', 'work-injury': 'minor-injury', 'infertility-evaluation': 'fertility-consultation', 'ivf-consultation': 'fertility-consultation', pcos: 'period-problems',
  'egg-freezing': 'fertility-consultation', 'naturopathic-visit': 'nutrition-counseling', 'herbal-and-supplement-review': 'nutrition-counseling', 'stress-and-sleep': 'nutrition-counseling', 'hearing-aid-repair': 'hearing-aid-fitting', 'flu-shot': 'general-consultation', 'tb-test': 'general-consultation'};
module.exports = {CHILDRENS, CLOSED, POSTS, KINDS, NEAR, NOT_GENERAL, GENERAL, PAYS};
