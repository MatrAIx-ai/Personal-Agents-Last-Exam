#!/usr/bin/env node
'use strict';
// data/visit-reasons.json and data/specialties.json for v3: v2's lists (the reasons of the saved profile, and
// Visitwise's own) with reasons of our own wording for the specialties v2 had none for, and the NPPES taxonomy codes
// each specialty covers.
//
//   node tools/build-reasons.cjs [--raw <raw>] [--check]
//
// Reads v2's two files as they were at commit 73005727 (<raw>/visitwise-v3/zocdoc-v2/, checked by SHA-256). A reason
// says what a visit can be booked for; it is offered by every clinician of its specialties and claims nothing about one
// clinician. `kind` files it under Conditions, Procedures or Treatments.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {TAXONOMY, FACILITY} = require('./taxonomy-map.cjs');

const APP = path.join(__dirname, '..');
const V2 = {'visit-reasons.json': '7cab48eaeedc90cf1fc139876ab3b065076e8d104ee486944a3af55483f3f967', 'specialties.json': '2f533830f25704db4036f4e57dc52d7c2b1b71174bb95b8df7a72460f71f4140'};
const C = 'condition', P = 'procedure', T = 'treatment', video = true;
// id: [label, kind, can be a video visit, only for patients the office knows]
const NEW = {
  'acupuncture-session': ['Acupuncture session', T], 'chronic-pain': ['Chronic pain', C, video], 'fertility-support': ['Fertility support', T, video], 'stress-and-sleep': ['Stress and sleep', C, video],
  'hearing-test': ['Hearing test', P], 'hearing-aid-fitting': ['Hearing aid fitting', P], 'hearing-aid-repair': ['Hearing aid repair or adjustment', P], 'ringing-in-the-ears': ['Ringing in the ears', C], 'dizziness': ['Dizziness or balance problems', C],
  'ear-wax-removal': ['Ear wax removal', P], 'teeth-whitening': ['Teeth whitening', T], 'veneers-consultation': ['Veneers consultation', P], 'crown-or-bridge': ['Crown or bridge', P], 'dentures': ['Dentures', P], 'dental-implant-consultation': ['Dental implant consultation', P],
  'root-canal': ['Root canal', P], 'tooth-sensitivity': ['Tooth sensitivity', C], 'cracked-tooth': ['Cracked tooth', C], 'braces-consultation': ['Braces consultation', P], 'clear-aligner-consultation': ['Clear aligner consultation', P],
  'braces-adjustment': ['Braces adjustment', T, false, true], 'retainer-check': ['Retainer check', P], 'wisdom-teeth': ['Wisdom teeth consultation', P], 'tooth-extraction': ['Tooth extraction', P], 'jaw-pain': ['Jaw pain', C], 'gum-grafting': ['Gum graft consultation', P],
  'deep-cleaning': ['Deep cleaning', P], 'childs-first-dental-visit': ['Child\'s first dental visit', P], 'childs-dental-checkup': ['Child\'s dental checkup', P], 'dental-sealants': ['Dental sealants', P],
  'ct-scan': ['CT scan', P], 'mri-scan': ['MRI scan', P], 'open-mri-scan': ['Open MRI scan', P], 'x-ray-scan': ['X-ray', P], 'ultrasound-scan': ['Ultrasound', P], 'pregnancy-ultrasound': ['Pregnancy ultrasound', P], 'mammogram': ['Screening mammogram', P],
  'diagnostic-mammogram': ['Diagnostic mammogram', P], 'bone-density-scan': ['Bone density scan', P], 'imaging-results': ['Imaging results', P, video, true], 'image-guided-procedure': ['Image-guided procedure consultation', P],
  'nutrition-counseling': ['Nutrition counseling', T, video], 'diabetes-meal-planning': ['Meal planning for diabetes', T, video], 'digestive-diet': ['Diet for digestive problems', T, video], 'sports-nutrition': ['Sports nutrition', T, video], 'eating-disorder-support': ['Eating disorder support', T, video],
  'minor-injury': ['Minor injury', C], 'cuts-and-stitches': ['Cuts and stitches', P], 'minor-burn': ['Minor burn', C], 'sprain-or-strain': ['Sprain or strain', C], 'possible-fracture': ['Possible broken bone', C], 'fever-or-flu': ['Fever or flu symptoms', C, video],
  'covid-or-flu-test': ['COVID-19 or flu test', P], 'urinary-infection-symptoms': ['Urinary infection symptoms', C, video], 'tb-test': ['TB skin test', P], 'work-injury': ['Work injury', C], 'travel-vaccines': ['Travel vaccines', P], 'travel-health-consultation': ['Travel health consultation', P, video],
  'illness-after-travel': ['Illness after travel', C, video], 'hand-or-wrist-pain': ['Hand or wrist pain', C], 'carpal-tunnel': ['Carpal tunnel symptoms', C], 'trigger-finger': ['Trigger finger', C], 'hand-injury': ['Hand injury', C],
  'anemia': ['Anemia', C, video], 'abnormal-blood-count': ['Abnormal blood count', C, video], 'blood-clot-history': ['Blood clot history', C, video], 'easy-bruising': ['Easy bruising or bleeding', C], 'iron-infusion': ['Iron infusion', T, false, true],
  'cancer-consultation': ['New cancer diagnosis consultation', P], 'cancer-second-opinion': ['Second opinion on a cancer diagnosis', P, video], 'cancer-treatment-visit': ['Cancer treatment visit', T, false, true], 'cancer-survivorship': ['Follow-up after cancer treatment', P, video], 'cancer-genetic-risk': ['Family history of cancer', C, video],
  'persistent-infection': ['Infection that keeps coming back', C, video], 'hiv-care': ['HIV care', T, video], 'hepatitis-care': ['Hepatitis care', T, video], 'hiv-prevention': ['HIV prevention (PrEP)', T, video],
  'infertility-evaluation': ['Infertility evaluation', P], 'ivf-consultation': ['IVF consultation', P, video], 'egg-freezing': ['Egg freezing consultation', P, video], 'recurrent-pregnancy-loss': ['Recurrent pregnancy loss', C, video], 'pcos': ['Polycystic ovary syndrome', C, video],
  'massage-session': ['Massage session', T], 'sports-massage': ['Sports massage', T], 'prenatal-massage': ['Prenatal massage', T], 'naturopathic-visit': ['Naturopathic new patient visit', P, video], 'herbal-and-supplement-review': ['Herb and supplement review', P, video],
  'postpartum-visit': ['Postpartum visit', P], 'birth-plan': ['Birth plan discussion', P, video], 'kidney-disease': ['Kidney disease', C, video], 'high-creatinine': ['Abnormal kidney test', C, video], 'dialysis-planning': ['Dialysis planning', P], 'swollen-legs': ['Swollen legs', C],
  'seizures': ['Seizures', C], 'tremor': ['Tremor', C], 'spine-surgery-consultation': ['Spine surgery consultation', P], 'herniated-disc': ['Herniated disc', C], 'brain-tumor-consultation': ['Brain tumor consultation', P], 'nerve-compression': ['Pinched nerve', C],
  'joint-injection': ['Joint injection', T], 'epidural-injection': ['Epidural steroid injection consultation', P], 'nerve-pain': ['Nerve pain', C, video], 'medication-review-for-pain': ['Pain medication review', T, video, true], 'sciatica': ['Sciatica', C],
  'stroke-rehabilitation': ['Rehabilitation after a stroke', T], 'emg-test': ['Nerve and muscle test (EMG)', P], 'brace-or-prosthesis': ['Brace or prosthesis evaluation', P],
  'breast-surgery-consultation': ['Breast surgery consultation', P], 'facial-surgery-consultation': ['Facial surgery consultation', P], 'body-contouring-consultation': ['Body contouring consultation', P], 'scar-revision': ['Scar revision', P], 'botox-and-fillers': ['Botox and fillers', T], 'reconstructive-surgery': ['Reconstructive surgery consultation', P],
  'sleep-study': ['Sleep study', P], 'sleep-apnea': ['Sleep apnea', C, video], 'cpap-follow-up': ['CPAP follow-up', T, video, true], 'restless-legs': ['Restless legs', C, video],
  'speech-evaluation': ['Speech evaluation', P], 'speech-therapy': ['Speech therapy session', T, video], 'swallowing-problems': ['Swallowing problems', C], 'voice-problems': ['Voice problems', C], 'childs-speech-delay': ['Child\'s speech or language delay', C, video], 'stuttering': ['Stuttering', C, video],
  'concussion-check': ['Concussion check', P], 'tendon-pain': ['Tendon pain', C], 'return-to-sport': ['Return-to-sport evaluation', P], 'ankle-sprain': ['Ankle sprain', C],
  'hernia': ['Hernia', C], 'gallbladder-problems': ['Gallbladder problems', C], 'surgical-consultation': ['Surgery consultation', P], 'post-surgery-check': ['Check after surgery', P, false, true], 'varicose-veins': ['Varicose veins', C], 'hemorrhoids': ['Hemorrhoids', C], 'breast-lump': ['Breast lump', C], 'lump-removal': ['Lump or cyst removal', P],
  'relationship-problems': ['Relationship problems', C, video], 'life-changes': ['Life changes', C, video], 'addiction-support': ['Alcohol or drug use', C, video], 'bipolar-disorder': ['Bipolar disorder', C, video], 'panic-attacks': ['Panic attacks', C, video], 'ocd': ['Obsessive-compulsive disorder', C, video],
  'pacemaker-check': ['Pacemaker check', P, false, true], 'heart-failure-care': ['Heart failure care', T, video], 'high-cholesterol': ['High cholesterol', C, video], 'chest-discomfort': ['Chest discomfort', C], 'lupus': ['Lupus', C, video], 'gout': ['Gout', C, video],
  'copd': ['COPD', C, video], 'breathing-test': ['Breathing test', P], 'allergy-testing': ['Allergy testing', P], 'allergy-shots': ['Allergy shots', T, false, true], 'heel-pain': ['Heel pain', C], 'bunions': ['Bunions', C], 'liver-problems': ['Liver problems', C, video], 'wart-removal': ['Wart removal', P]
};
// The full list of our own reasons for each specialty here; the others keep v2's. "follow-up-visit" is in all of them.
const OF = {
  acupuncturists: 'acupuncture-session back-pain neck-pain chronic-pain migraines stress-and-sleep fertility-support', allergists: 'asthma eczema food-allergy rash seasonal-allergies sinus-problems allergy-testing allergy-shots',
  audiologists: 'hearing-test hearing-loss hearing-aid-fitting ringing-in-the-ears dizziness', cardiologists: 'blood-pressure heart-checkup lab-results palpitations pre-surgery-checkup shortness-of-breath chest-discomfort high-cholesterol heart-failure-care pacemaker-check',
  'cosmetic-dentists': 'teeth-whitening veneers-consultation crown-or-bridge dental-implant-consultation broken-tooth', 'ct-scan-facilities': 'ct-scan', dermatologists: 'acne changing-mole child-rash eczema hair-loss psoriasis rash skin-check wart-removal',
  dietitians: 'nutrition-counseling diabetes-meal-planning weight-management digestive-diet sports-nutrition eating-disorder-support', nutritionists: 'nutrition-counseling weight-management digestive-diet sports-nutrition',
  'ear-nose-throat-doctors': 'ear-infection hearing-loss seasonal-allergies sinus-problems snoring sore-throat dizziness ringing-in-the-ears ear-wax-removal voice-problems', 'emergency-medicine-physicians': 'minor-injury cuts-and-stitches fever-or-flu possible-fracture sprain-or-strain',
  endodontists: 'root-canal toothache cracked-tooth tooth-sensitivity broken-tooth', gastroenterologists: 'acid-reflux bowel-changes colonoscopy-consultation stomach-pain liver-problems hemorrhoids', 'hand-surgeons': 'hand-or-wrist-pain carpal-tunnel trigger-finger hand-injury arthritis',
  'hearing-specialist': 'hearing-test hearing-aid-fitting hearing-aid-repair hearing-loss', hematologists: 'anemia abnormal-blood-count blood-clot-history easy-bruising iron-infusion', 'immediate-care-clinics': 'minor-injury cuts-and-stitches sprain-or-strain possible-fracture fever-or-flu covid-or-flu-test sore-throat ear-infection urinary-infection-symptoms',
  'infectious-disease-specialists': 'persistent-infection hiv-care hiv-prevention hepatitis-care illness-after-travel', 'infertility-specialists': 'infertility-evaluation ivf-consultation egg-freezing recurrent-pregnancy-loss pcos fertility-consultation',
  'mammography-facilities': 'mammogram diagnostic-mammogram bone-density-scan', 'marriage-and-family-therapists': 'anxiety couples-therapy depression family-therapy grief individual-therapy stress trauma relationship-problems life-changes', 'massage-therapists': 'massage-session sports-massage prenatal-massage neck-pain back-pain',
  midwives: 'birth-control first-pregnancy-visit pap-smear period-problems prenatal-care well-woman-exam postpartum-visit birth-plan', 'mri-facilities': 'mri-scan open-mri-scan', 'naturopathic-doctors': 'naturopathic-visit herbal-and-supplement-review nutrition-counseling stress-and-sleep',
  nephrologists: 'kidney-disease high-creatinine blood-pressure kidney-stones dialysis-planning swollen-legs', neurologists: 'memory-concerns migraines numbness trouble-sleeping seizures tremor dizziness', neurosurgeons: 'spine-surgery-consultation herniated-disc nerve-compression brain-tumor-consultation back-pain',
  oncologists: 'cancer-consultation cancer-second-opinion cancer-treatment-visit cancer-survivorship cancer-genetic-risk', 'oral-surgeons': 'wisdom-teeth tooth-extraction dental-implant-consultation jaw-pain', orthodontists: 'braces-consultation clear-aligner-consultation braces-adjustment retainer-check',
  'orthopedic-immediate-care-clinics': 'sprain-or-strain possible-fracture sports-injury minor-injury', 'pain-management-specialists': 'chronic-pain back-pain neck-pain sciatica nerve-pain joint-injection epidural-injection medication-review-for-pain', 'pediatric-dentists': 'childs-first-dental-visit childs-dental-checkup dental-sealants cavity-filling toothache',
  'pediatric-immediate-care-clinics': 'fever-or-flu ear-infection minor-injury cuts-and-stitches sprain-or-strain', periodontists: 'gum-problems deep-cleaning gum-grafting dental-implant-consultation', physiatrists: 'back-pain nerve-pain joint-injection stroke-rehabilitation emg-test brace-or-prosthesis sports-injury',
  'plastic-surgeons': 'breast-surgery-consultation facial-surgery-consultation body-contouring-consultation scar-revision botox-and-fillers reconstructive-surgery', podiatrists: 'diabetic-foot-care foot-pain ingrown-toenail heel-pain bunions ankle-sprain', prosthodontists: 'crown-or-bridge dentures dental-implant-consultation veneers-consultation broken-tooth',
  psychiatrists: 'adhd-evaluation anxiety depression medication-check prescription-refill psychiatric-evaluation trauma trouble-sleeping bipolar-disorder panic-attacks ocd addiction-support', psychologists: 'adhd-evaluation anxiety couples-therapy depression grief individual-therapy psychological-testing stress trauma panic-attacks ocd',
  psychotherapists: 'anxiety couples-therapy depression family-therapy grief individual-therapy stress trauma relationship-problems life-changes', pulmonologists: 'asthma lingering-cough shortness-of-breath snoring trouble-sleeping copd breathing-test sleep-apnea', radiologists: 'imaging-results image-guided-procedure',
  'retail-clinics': 'flu-shot covid-or-flu-test sore-throat ear-infection tb-test school-sports-physical', rheumatologists: 'arthritis joint-swelling osteoporosis psoriasis gout lupus joint-injection', 'sleep-medicine-specialists': 'sleep-study sleep-apnea cpap-follow-up trouble-sleeping snoring restless-legs',
  'speech-language-pathologists': 'speech-evaluation speech-therapy childs-speech-delay stuttering swallowing-problems voice-problems', 'sports-medicine-specialists': 'sports-injury knee-pain shoulder-pain ankle-sprain tendon-pain concussion-check return-to-sport joint-injection',
  surgeons: 'surgical-consultation hernia gallbladder-problems hemorrhoids breast-lump lump-removal varicose-veins post-surgery-check', 'therapist-counselors': 'anxiety couples-therapy depression family-therapy grief individual-therapy stress trauma relationship-problems life-changes addiction-support',
  'travel-medicine-specialists': 'travel-vaccines travel-health-consultation illness-after-travel', 'ultrasound-facilities': 'ultrasound-scan pregnancy-ultrasound', 'urgent-care': 'minor-injury cuts-and-stitches minor-burn sprain-or-strain possible-fracture fever-or-flu covid-or-flu-test sore-throat ear-infection urinary-infection-symptoms work-injury',
  'x-ray-facilities': 'x-ray-scan'
};
// What parents bring a child for, and v2 gave to doctors for adults and to specialists only.
const ALSO = {pediatricians: 'acid-reflux bowel-changes eczema lab-results lingering-cough migraines minor-injury prescription-refill rash seasonal-allergies sinus-problems trouble-sleeping urinary-symptoms'};
const NO_FOLLOW_UP = /-facilities$|^retail-clinics$|^travel-medicine/;

const CHILD = /\b(child|childhood|newborn|infant|adolescent|teen|pediatric|school|baby)\b/i;
function build(raw) {
  const v2 = f => { const t = fs.readFileSync(path.join(raw, 'visitwise-v3', 'zocdoc-v2', f), 'utf8'); if (crypto.createHash('sha256').update(t).digest('hex') !== V2[f]) throw new Error(f + ' is not v2\'s file'); return JSON.parse(t); };
  const reasons = v2('visit-reasons.json'), specs = v2('specialties.json'), byId = new Map(reasons.reasons.map(r => [r.id, r])), slugs = new Set(specs.specialties.map(s => s.id));
  for (const s of Object.keys(OF)) if (!slugs.has(s)) throw new Error('unknown specialty ' + s);
  for (const r of reasons.reasons) if (r.source === 'visitwise') r.specialty_ids = r.specialty_ids.filter(s => !OF[s]);
  for (const [id, [label, kind, v, known]] of Object.entries(NEW)) { if (byId.has(id)) throw new Error(id + ' exists in v2'); byId.set(id, {id, label, zocdoc_id: null, specialty_ids: [], new_patient_ok: !known, video_ok: Boolean(v), source: 'visitwise', kind}); }
  for (const [s, list] of Object.entries(OF)) for (const id of [...list.split(' '), ...(NO_FOLLOW_UP.test(s) ? [] : ['follow-up-visit'])]) {
    const r = byId.get(id);
    if (!r) throw new Error(s + ': unknown reason ' + id);
    if (!r.specialty_ids.includes(s)) r.specialty_ids.push(s);
  }
  for (const [s, list] of Object.entries(ALSO)) for (const id of list.split(' ')) { const r = byId.get(id); if (!r) throw new Error(s + ': unknown reason ' + id); if (!r.specialty_ids.includes(s)) r.specialty_ids.push(s); }
  // A visit that is about a child belongs to those who see children by their specialty: family physicians and the pediatric
  // ones, not to every primary care doctor, because internists and geriatricians are primary care too.
  for (const r of byId.values()) if (CHILD.test(r.label)) r.specialty_ids = r.specialty_ids.filter(s => s !== 'primary-care-doctors' && s !== 'internists');
  const list = [...byId.values()].filter(r => r.specialty_ids.length).sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const r of list) r.specialty_ids.sort();
  const unused = Object.keys(NEW).filter(id => !byId.get(id).specialty_ids.length);
  if (unused.length) throw new Error('reasons of no specialty: ' + unused.join(', '));
  const tax = new Map();
  for (const [c, [s]] of Object.entries(TAXONOMY)) tax.set(s, [...(tax.get(s) || []), c]);
  for (const f of FACILITY) if (slugs.has(f.slug)) tax.set(f.slug, [...new Set([...(tax.get(f.slug) || []), ...f.codes])]);
  tax.set('x-ray-facilities', ['261QR0200X']);
  for (const s of specs.specialties) s.nppes_taxonomy = (tax.get(s.id) || []).sort();
  specs.note += ' nppes_taxonomy lists the NPPES taxonomy codes tools/taxonomy-map.cjs files under it (v3).';
  reasons.note += ' v3 adds Visitwise\'s own reasons for the specialties v2 had none for, with their kind.';
  reasons.reasons = list;
  return {'data/visit-reasons.json': JSON.stringify(reasons, null, 2) + '\n', 'data/specialties.json': JSON.stringify(specs, null, 2) + '\n'};
}
function main(argv = process.argv.slice(2)) {
  const raw = argv.includes('--raw') ? path.resolve(argv[argv.indexOf('--raw') + 1]) : path.join(APP, '..', '..', '..', 'raw'), files = build(raw), off = [];
  for (const [f, t] of Object.entries(files)) { if (argv.includes('--check')) { if (fs.readFileSync(path.join(APP, f), 'utf8') !== t) off.push(f); } else fs.writeFileSync(path.join(APP, f), t); }
  if (off.length) { console.error('differs from a fresh build: ' + off.join(', ')); process.exit(1); }
  console.log(JSON.parse(files['data/visit-reasons.json']).reasons.length + ' visit reasons');
}
module.exports = {build};
if (require.main === module) main();
