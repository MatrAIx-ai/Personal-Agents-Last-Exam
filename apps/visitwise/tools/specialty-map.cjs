'use strict';
// The 72 Zocdoc specialties (the directory at zocdoc.com/specialty, saved 2026-12-18), keyed by Zocdoc's URL slug,
// with the singular label a provider card shows, the CMS primary specialties that correspond (for the NPI join's
// cross-check and the CMS counts), other card labels that file under the same specialty, and the hours profile the
// synthetic office hours use. tools/build-reasons.cjs writes data/specialties.json from this table and the
// parsed directory. `facility: true` marks entries Zocdoc lists for facilities rather than clinicians.
//
// [slug, singular, CMS pri_spec values, other card labels, hours profile, facility]
const ROWS = [
  ['acupuncturists', 'Acupuncturist', [], ['Licensed Acupuncturist'], 'wellness'],
  ['allergists', 'Allergist', ['ALLERGY/IMMUNOLOGY'], ['Allergist / Immunologist', 'Pediatric Allergist'], 'specialist'],
  ['audiologists', 'Audiologist', ['QUALIFIED AUDIOLOGIST'], [], 'specialist'],
  ['cardiologists', 'Cardiologist', ['CARDIOVASCULAR DISEASE (CARDIOLOGY)', 'INTERVENTIONAL CARDIOLOGY', 'CARDIAC ELECTROPHYSIOLOGY',
    'ADVANCED HEART FAILURE AND TRANSPLANT CARDIOLOGY', 'ADULT CONGENITAL HEART DISEASE (ACHD)'], ['Pediatric Cardiologist', 'Cardiac Electrophysiologist'], 'specialist'],
  ['chiropractors', 'Chiropractor', ['CHIROPRACTIC'], [], 'wellness'],
  ['cosmetic-dentists', 'Cosmetic Dentist', [], [], 'dental'],
  ['ct-scan-facilities', 'CT Scan Facility', [], [], 'imaging', true],
  ['dentists', 'Dentist', ['DENTIST'], ['General Dentist'], 'dental'],
  ['dermatologists', 'Dermatologist', ['DERMATOLOGY', 'MICROGRAPHIC DERMATOLOGIC SURGERY (MDS)'], ['Pediatric Dermatologist', 'Mohs Surgeon'], 'specialist'],
  ['dietitians', 'Dietitian', ['REGISTERED DIETITIAN OR NUTRITION PROFESSIONAL'], ['Registered Dietitian'], 'wellness'],
  ['ear-nose-throat-doctors', 'Ear, Nose & Throat Doctor', ['OTOLARYNGOLOGY'], ['Otolaryngologist', 'Pediatric Otolaryngologist'], 'specialist'],
  ['emergency-medicine-physicians', 'Emergency Medicine Physician', ['EMERGENCY MEDICINE'], [], 'urgent'],
  ['endocrinologists', 'Endocrinologist', ['ENDOCRINOLOGY'], ['Pediatric Endocrinologist'], 'specialist'],
  ['endodontists', 'Endodontist', [], [], 'dental'],
  ['eye-doctors', 'Eye Doctor', [], [], 'eye'],
  ['family-physicians', 'Family Physician', ['FAMILY PRACTICE', 'GENERAL PRACTICE'], ['Family Medicine Physician'], 'primary'],
  ['gastroenterologists', 'Gastroenterologist', ['GASTROENTEROLOGY'], ['Pediatric Gastroenterologist'], 'specialist'],
  ['hand-surgeons', 'Hand Surgeon', ['HAND SURGERY'], [], 'specialist'],
  ['hearing-specialist', 'Hearing Specialist', [], ['Hearing Aid Specialist'], 'specialist'],
  ['hematologists', 'Hematologist', ['HEMATOLOGY', 'HEMATOLOGY/ONCOLOGY'], ['Hematologist / Oncologist'], 'specialist'],
  ['immediate-care-clinics', 'Immediate Care Clinic', [], [], 'urgent', true],
  ['infectious-disease-specialists', 'Infectious Disease Specialist', ['INFECTIOUS DISEASE'], [], 'specialist'],
  ['infertility-specialists', 'Infertility Specialist', [], ['Reproductive Endocrinologist'], 'specialist'],
  ['internists', 'Internist', ['INTERNAL MEDICINE', 'GERIATRIC MEDICINE'], ['Internal Medicine Physician'], 'primary'],
  ['mammography-facilities', 'Mammography Facility', [], [], 'imaging', true],
  ['marriage-and-family-therapists', 'Marriage and Family Therapist', ['MARRIAGE AND FAMILY THERAPIST'], [], 'therapy'],
  ['massage-therapists', 'Massage Therapist', [], [], 'wellness'],
  ['midwives', 'Midwife', ['CERTIFIED NURSE MIDWIFE (CNM)'], ['Certified Nurse Midwife'], 'primary'],
  ['mri-facilities', 'MRI Facility', [], [], 'imaging', true],
  ['naturopathic-doctors', 'Naturopathic Doctor', [], [], 'wellness'],
  ['nephrologists', 'Nephrologist', ['NEPHROLOGY'], [], 'specialist'],
  ['neurologists', 'Neurologist', ['NEUROLOGY', 'EPILEPTOLOGISTS'], ['Pediatric Neurologist'], 'specialist'],
  ['neurosurgeons', 'Neurosurgeon', ['NEUROSURGERY'], [], 'specialist'],
  ['nurse-practitioners', 'Nurse Practitioner', ['NURSE PRACTITIONER', 'CERTIFIED CLINICAL NURSE SPECIALIST (CNS)'],
    ['Family Nurse Practitioner', 'Psychiatric Nurse Practitioner', 'Adult Nurse Practitioner', 'Pediatric Nurse Practitioner', "Women's Health Nurse Practitioner"], 'primary'],
  ['nutritionists', 'Nutritionist', [], [], 'wellness'],
  ['obgyns', 'OB-GYN', ['OBSTETRICS/GYNECOLOGY', 'GYNECOLOGICAL ONCOLOGY'], ['Obstetrician-Gynecologist', 'Gynecologist', 'OBGYN'], 'specialist'],
  ['oncologists', 'Oncologist', ['MEDICAL ONCOLOGY', 'RADIATION ONCOLOGY', 'SURGICAL ONCOLOGY'], ['Medical Oncologist', 'Radiation Oncologist'], 'specialist'],
  ['ophthalmologists', 'Ophthalmologist', ['OPHTHALMOLOGY'], ['Pediatric Ophthalmologist', 'Retina Specialist'], 'eye'],
  ['optometrists', 'Optometrist', ['OPTOMETRY'], [], 'eye'],
  ['oral-surgeons', 'Oral Surgeon', ['ORAL SURGERY', 'MAXILLOFACIAL SURGERY'], ['Oral and Maxillofacial Surgeon'], 'dental'],
  ['orthodontists', 'Orthodontist', [], [], 'dental'],
  ['orthopedic-immediate-care-clinics', 'Orthopedic Immediate Care Clinic', [], [], 'urgent', true],
  ['orthopedic-surgeons', 'Orthopedic Surgeon', ['ORTHOPEDIC SURGERY'], ['Orthopedist', 'Pediatric Orthopedic Surgeon', 'Spine Surgeon'], 'specialist'],
  ['pain-management-specialists', 'Pain Management Specialist', ['PAIN MANAGEMENT', 'INTERVENTIONAL PAIN MANAGEMENT'], [], 'specialist'],
  ['pediatric-dentists', 'Pediatric Dentist', [], [], 'dental'],
  ['pediatric-immediate-care-clinics', 'Pediatric Immediate Care Clinic', [], [], 'urgent', true],
  ['pediatricians', 'Pediatrician', ['PEDIATRIC MEDICINE'], ['Pediatric Physician'], 'primary'],
  ['periodontists', 'Periodontist', [], [], 'dental'],
  ['physiatrists', 'Physiatrist', ['PHYSICAL MEDICINE AND REHABILITATION'], ['Physical Medicine and Rehabilitation Physician'], 'specialist'],
  ['physical-therapists', 'Physical Therapist', ['PHYSICAL THERAPIST IN PRIVATE PRACTICE'], [], 'therapy-pt'],
  ['physician-assistants', 'Physician Assistant', ['PHYSICIAN ASSISTANT'], [], 'primary'],
  ['plastic-surgeons', 'Plastic Surgeon', ['PLASTIC AND RECONSTRUCTIVE SURGERY'], [], 'specialist'],
  ['podiatrists', 'Podiatrist', ['PODIATRY'], ['Foot and Ankle Surgeon'], 'specialist'],
  ['primary-care-doctors', 'Primary Care Doctor', [], ['Primary Care Physician'], 'primary'],
  ['prosthodontists', 'Prosthodontist', [], [], 'dental'],
  ['psychiatrists', 'Psychiatrist', ['PSYCHIATRY', 'GERIATRIC PSYCHIATRY', 'NEUROPSYCHIATRY', 'ADDICTION MEDICINE'], ['Child and Adolescent Psychiatrist'], 'therapy'],
  ['psychologists', 'Psychologist', ['CLINICAL PSYCHOLOGIST'], ['Clinical Psychologist', 'Neuropsychologist'], 'therapy'],
  ['psychotherapists', 'Psychotherapist', [], [], 'therapy'],
  ['pulmonologists', 'Pulmonologist', ['PULMONARY DISEASE', 'CRITICAL CARE (INTENSIVISTS)'], ['Pediatric Pulmonologist'], 'specialist'],
  ['radiologists', 'Radiologist', ['DIAGNOSTIC RADIOLOGY', 'INTERVENTIONAL RADIOLOGY', 'NUCLEAR MEDICINE'], [], 'imaging'],
  ['retail-clinics', 'Retail Clinic', [], [], 'urgent', true],
  ['rheumatologists', 'Rheumatologist', ['RHEUMATOLOGY'], [], 'specialist'],
  ['sleep-medicine-specialists', 'Sleep Medicine Specialist', ['SLEEP MEDICINE'], [], 'specialist'],
  ['speech-language-pathologists', 'Speech-Language Pathologist', ['QUALIFIED SPEECH LANGUAGE PATHOLOGIST'], [], 'therapy-pt'],
  ['sports-medicine-specialists', 'Sports Medicine Specialist', ['SPORTS MEDICINE'], [], 'specialist'],
  ['surgeons', 'Surgeon', ['GENERAL SURGERY', 'COLORECTAL SURGERY (PROCTOLOGY)', 'VASCULAR SURGERY', 'THORACIC SURGERY', 'CARDIAC SURGERY'],
    ['General Surgeon', 'Colorectal Surgeon', 'Vascular Surgeon'], 'specialist'],
  ['therapist-counselors', 'Therapist / Counselor', ['CLINICAL SOCIAL WORKER', 'MENTAL HEALTH COUNSELOR'],
    ['Therapist', 'Counselor', 'Licensed Clinical Social Worker', 'Professional Counselor', 'Mental Health Counselor'], 'therapy'],
  ['travel-medicine-specialists', 'Travel Medicine Specialist', [], [], 'primary'],
  ['ultrasound-facilities', 'Ultrasound Facility', [], [], 'imaging', true],
  ['urgent-care', 'Urgent Care Clinic', [], ['Urgent Care', 'Urgent Care Provider'], 'urgent', true],
  ['urologists', 'Urologist', ['UROLOGY'], ['Pediatric Urologist'], 'specialist'],
  ['x-ray-facilities', 'X-Ray Facility', [], [], 'imaging', true]
];
const SPECIALTIES = ROWS.map(([slug, label, cms, cardLabels, hours, facility]) => ({slug, label, cms, card_labels: cardLabels, hours, facility: !!facility}));
const fold = s => String(s || '').toLowerCase().replace(/\(virtual\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const BY_LABEL = new Map();
for (const s of SPECIALTIES) for (const l of [s.label, s.slug.replace(/-/g, ' '), ...s.card_labels]) BY_LABEL.set(fold(l), s.slug);
// A card's specialty label ("Family Nurse Practitioner (Virtual)") to a slug, or null when it is not one of the 72.
function slugOfLabel(label) {
  const f = fold(label);
  if (BY_LABEL.has(f)) return BY_LABEL.get(f);
  if (BY_LABEL.has(f.replace(/s$/, ''))) return BY_LABEL.get(f.replace(/s$/, ''));
  for (const [k, v] of BY_LABEL) if (f.endsWith(' ' + k)) return v;   // "Pediatric Nurse Practitioner" and the like
  return null;
}
const BY_CMS = new Map();
for (const s of SPECIALTIES) for (const c of s.cms) BY_CMS.set(c, s.slug);
// The first version's specialty ids to the Zocdoc slugs: its intake questions (tools/seed-text.cjs) are kept by those ids.
const V1_SPECIALTY = {
  'family-medicine': ['family-physicians', 'primary-care-doctors'], 'internal-medicine': ['internists', 'primary-care-doctors'], pediatrics: ['pediatricians'],
  obgyn: ['obgyns', 'midwives'], dermatology: ['dermatologists'],
  dentistry: ['dentists', 'cosmetic-dentists', 'pediatric-dentists', 'endodontists', 'periodontists', 'prosthodontists', 'oral-surgeons', 'orthodontists'],
  psychiatry: ['psychiatrists'], psychology: ['psychologists'], 'therapy-counseling': ['therapist-counselors', 'marriage-and-family-therapists', 'psychotherapists'],
  ophthalmology: ['ophthalmologists', 'eye-doctors'], optometry: ['optometrists', 'eye-doctors'], cardiology: ['cardiologists'],
  orthopedics: ['orthopedic-surgeons', 'hand-surgeons', 'sports-medicine-specialists'], ent: ['ear-nose-throat-doctors'], gastroenterology: ['gastroenterologists'],
  podiatry: ['podiatrists'], urology: ['urologists'], neurology: ['neurologists'], 'allergy-immunology': ['allergists'], endocrinology: ['endocrinologists'],
  rheumatology: ['rheumatologists'], pulmonology: ['pulmonologists'], 'physical-therapy': ['physical-therapists'], chiropractic: ['chiropractors'],
  'nurse-practitioner': ['nurse-practitioners', 'physician-assistants']
};
const V1_OF = {};
for (const [v1, list] of Object.entries(V1_SPECIALTY)) for (const s of list) if (!V1_OF[s]) V1_OF[s] = v1;
module.exports = {SPECIALTIES, V1_SPECIALTY, V1_OF, slugOfLabel, slugOfCms: c => BY_CMS.get(c) || null, isVirtualLabel: l => /\(virtual\)/i.test(String(l || ''))};
