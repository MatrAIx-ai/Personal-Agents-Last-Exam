'use strict';
// What people type when they look for care, and the specialty or visit reason it means here: "heart doctor", "stomach ache",
// "shrink", "kids dentist". Names of specialties and reasons, and the aliases of data/specialties.json, are understood without
// being listed. Used by visitwise.search (query) and visitwise.search.suggest, so the pages and the tools agree.
//
// A phrase is compared without capitals, accents, plurals and filler ("i need a", "near me"). A complaint leads to the visit reason
// most specialties see it under: many short labels ("Cough", "Headache") are a pediatrician's list, which is no answer for an adult.
const {fold} = require('./common.cjs');

const SPECIALTIES = {
  'primary-care-doctors': 'primary care, primary care physician, pcp, family doctor, regular doctor, general doctor, general practitioner, gp, general practice, physician, doctor, md, medical doctor, family practice',
  internists: 'geriatrician, geriatrics, geriatric, geriatric doctor, geriatric medicine, elderly doctor, doctor for the elderly, senior doctor, elder care, senior care, internal medicine, internal medicine doctor, adult doctor, internal doctor',
  'family-physicians': 'family medicine, family medicine doctor',
  pediatricians: 'pediatrics, pediatric, pediatric doctor, kids doctor, kid doctor, child doctor, childrens doctor, baby doctor, infant doctor, peds, pediatrition, paediatrician, paediatrics, doctor for kids, doctor for baby, teen doctor',
  obgyns: 'gynecologist, gynecology, gynaecologist, gynocologist, gyno, gyn, obgyn, ob gyn, ob, obstetrician, obstetrics, obstetrics and gynecology, womens doctor, womens health, woman doctor, pregnancy doctor, lady doctor',
  midwives: 'midwife, home birth, birth center',
  'infertility-specialists': 'fertility, fertility doctor, fertility clinic, fertility specialist, infertility, reproductive endocrinologist',
  dentists: 'dental, dental clinic, tooth doctor, teeth, teeth doctor, dental office, dental care, general dentist, denist',
  'pediatric-dentists': 'kids dentist, childrens dentist, child dentist, pediatric dentistry, dentist for kids, baby dentist',
  orthodontists: 'braces, orthodontics, invisalign, aligners, straighten teeth, crooked teeth',
  endodontists: 'root canal specialist, endodontics',
  periodontists: 'gum doctor, gum specialist, periodontics',
  'oral-surgeons': 'oral surgery, jaw surgeon, maxillofacial surgeon, mouth surgeon',
  prosthodontists: 'denture specialist, prosthodontics',
  'cosmetic-dentists': 'cosmetic dentistry, smile makeover',
  dermatologists: 'dermatology, skin doctor, skin specialist, skin, derm, dermatoligist, skin clinic',
  psychiatrists: 'psychiatry, shrink, psych doctor, mental health doctor, psychiatric, psych meds',
  psychologists: 'psychology, psych, clinical psychologist, psycologist, mental health testing',
  'therapist-counselors': 'therapy, therapist, counselor, counseling, counselling, mental health, mental health counselor, talk therapy, psychotherapy, talk to someone, lcsw, social worker, someone to talk to, cbt, cognitive behavioral therapy, mental help, online therapy',
  'marriage-and-family-therapists': 'marriage therapist, marriage counselor, marriage counseling, family counselor, family therapist, lmft',
  'eye-doctors': 'eye doctor, eye, eye care, eye clinic, vision, vision care, eye specialist',
  optometrists: 'optometry, optician, optomotrist, glasses doctor',
  ophthalmologists: 'ophthalmology, eye surgeon, opthamologist, opthalmologist, retina specialist, eye surgery, lasik',
  'ear-nose-throat-doctors': 'nosebleed, nose bleed, bloody nose, ent, ent doctor, ear nose throat, ear nose throat doctor, otolaryngologist, otolaryngology, ear doctor, throat doctor, nose doctor, sinus doctor, ear specialist',
  audiologists: 'audiology, hearing doctor',
  'hearing-specialist': 'hearing aid center',
  cardiologists: 'cardiology, heart doctor, heart specialist, heart, cardiac, cardiac doctor, cardioligist, heart clinic',
  gastroenterologists: 'gastroenterology, gastro, gi, gi doctor, stomach doctor, gut doctor, digestive doctor, ibd, crohns, crohns disease, colitis, ulcerative colitis, inflammatory bowel disease, belly doctor, colon doctor, bowel doctor, gastrologist, stomach specialist',
  endocrinologists: 'endocrinology, hormone doctor, hormones, thyroid doctor, diabetes doctor, diabetes specialist, endocrine, gland doctor',
  neurologists: 'neurology, brain doctor, nerve doctor, headache doctor, headache specialist, migraine doctor, nerologist, epilepsy doctor',
  neurosurgeons: 'neurosurgery, brain surgeon, spine surgeon, brain surgery',
  'orthopedic-surgeons': 'orthopedist, orthopedic, orthopedics, orthopaedics, orthopaedic, orthopedic doctor, ortho, bone doctor, joint doctor, bone specialist, knee doctor, shoulder doctor, hip doctor, back doctor, bones, hip replacement, knee replacement, orthepedic',
  'hand-surgeons': 'hand doctor, hand specialist, wrist doctor',
  podiatrists: 'nail fungus, toenail fungus, fungal nail, athletes foot, itchy feet, podiatry, foot doctor, feet doctor, foot specialist, foot, feet, ankle doctor, foot and ankle, toe doctor, podiatirst, foot clinic',
  chiropractors: 'chiropractic, chiro, back cracker, chiropracter, spine doctor, back adjustment',
  'physical-therapists': 'physical therapy, physiotherapy, physiotherapist, pt, physio, rehab, rehabilitation, physical rehab',
  physiatrists: 'physiatry, pmr, physical medicine, rehabilitation doctor',
  'sports-medicine-specialists': 'sports medicine, sports doctor',
  'pain-management-specialists': 'pain management, pain doctor, pain clinic, pain specialist, pain medicine',
  acupuncturists: 'acupuncture, acupuncturist, chinese medicine, cupping',
  'massage-therapists': 'massage, massage therapy, masseuse, masseur',
  'naturopathic-doctors': 'naturopath, natural medicine, holistic doctor, naturopathy, alternative medicine, homeopath',
  dietitians: 'dietician, diet doctor, diet, nutrition doctor',
  nutritionists: 'nutrition, food coach',
  urologists: 'urology, bladder doctor, urine doctor, prostate doctor, mens health, mens doctor, urologyst, kidney stone doctor',
  nephrologists: 'nephrology, kidney doctor, kidney specialist, kidney',
  pulmonologists: 'pneumonia, copd, pulmonology, lung doctor, lung specialist, lungs, breathing doctor, respiratory doctor, asthma doctor, chest doctor, pulmonary doctor',
  rheumatologists: 'rheumatology, arthritis doctor, autoimmune doctor, rheumatoid arthritis doctor, rumatologist, autoimmune disease',
  allergists: 'allergy doctor, allergy specialist, allergy clinic, immunologist, immunology',
  hematologists: 'hematology, blood doctor, blood specialist',
  oncologists: 'oncology, cancer doctor, cancer, cancer specialist, tumor doctor, chemo, chemotherapy',
  'infectious-disease-specialists': 'infectious disease, infection doctor, id doctor',
  surgeons: 'surgery, surgeon, general surgery, general surgeon',
  'plastic-surgeons': 'plastic surgery, cosmetic surgery, cosmetic surgeon, nose job, tummy tuck, liposuction',
  'sleep-medicine-specialists': 'sleep doctor, sleep medicine, sleep specialist, sleep clinic',
  'speech-language-pathologists': 'speech therapist, speech pathologist, slp, speech doctor',
  'travel-medicine-specialists': 'travel doctor, travel clinic, travel medicine',
  'nurse-practitioners': 'np, nurse',
  'physician-assistants': 'pa, physician associate',
  'urgent-care': 'urgent care, walk in, walk in clinic, walkin clinic, same day clinic, after hours clinic, emergency clinic, urgent',
  'emergency-medicine-physicians': 'er, emergency room, er doctor, emergency doctor',
  'immediate-care-clinics': 'immediate care',
  'retail-clinics': 'minute clinic, drugstore clinic, pharmacy clinic',
  radiologists: 'radiology, imaging, x ray doctor, scan doctor',
  'mri-facilities': 'mri, mri center, magnetic resonance',
  'ct-scan-facilities': 'ct, cat scan, ct scan center, ct scanner',
  'x-ray-facilities': 'xray, x ray',
  'ultrasound-facilities': 'ultrasound, sonogram, ultrasound center',
  'mammography-facilities': 'mammography'
};

const REASONS = {
  'annual-physical': 'physical, checkup, check up, yearly checkup, yearly physical, annual checkup, annual exam, annual physical exam, wellness visit, wellness exam, general checkup, preventive care, routine checkup, medical exam, full body checkup, health check',
  'sick-visit': 'sick, feeling sick, not feeling well, unwell, ill, illness, feel ill, under the weather, cold, common cold, head cold, flu, influenza, fever, high temperature, chills, body aches, runny nose, stuffy nose, congestion, sniffles, tired, fatigue, tiredness, always tired, exhausted, no energy',
  'new-patient-visit': 'new patient, new doctor, establish care, first visit',
  'covid-or-flu-test': 'covid, covid test, covid 19, coronavirus, covid19, flu test, pcr test, rapid test',
  'flu-shot': 'flu vaccine, flu jab, influenza vaccine, vaccine, vaccination, shot, immunization, immunisation, jab, booster, covid vaccine, covid booster, covid shot, tetanus shot, shingles vaccine',
  'childhood-vaccines': 'kids vaccines, baby shots, baby vaccines, child immunization, kids shots, childrens vaccines, school shots, mmr',
  'travel-vaccines': 'travel shots, yellow fever vaccine, typhoid vaccine',
  'lingering-cough': 'cough, coughing, acute cough, chronic cough, bad cough, dry cough, cough that wont go away, persistent cough, bronchitis',
  'sore-throat': 'throat pain, tonsillitis, throat hurts, throat ache, throat, strep, strep throat, strep test, tonsil, painful swallowing',
  'ear-infection': 'ear infection, ear pain, swimmers ear, water in ear, earache, ear ache, ear hurts, clogged ear, blocked ear, plugged ear, ear',
  'ear-wax-removal': 'earwax, ear wax, ear cleaning, wax in ear',
  'sinus-problems': 'sinus, sinus infection, sinusitis, sinus pressure, blocked nose',
  'seasonal-allergies': 'allergy, hay fever, hayfever, pollen, sneezing, itchy eyes, runny eyes',
  'allergy-testing': 'allergy test, food allergy test, skin prick test', 'allergy-shots': 'allergy injection',
  asthma: 'asthma attack, inhaler, wheezing', 'shortness-of-breath': 'cant breathe, trouble breathing, out of breath, breathless, hard to breathe, short of breath',
  'stomach-pain': 'stomach, abdominal pain, stomach ache, stomachache, tummy ache, belly ache, bellyache, belly pain, tummy pain, stomach hurts, stomach cramps, upset stomach, stomach bug, nausea, vomiting, throwing up, food poisoning',
  'acid-reflux': 'heartburn, gerd, reflux, indigestion, sour stomach, ulcer',
  hemorrhoids: 'haemorrhoids, piles, rectal bleeding, blood in stool',
  'colonoscopy-consultation': 'colonoscopy, colon screening, colon cancer screening, colonoscapy',
  'bowel-changes': 'constipation, constipated, cant poop, diarrhea, diarrhoea, the runs, loose stool, runny poop, ibs, irritable bowel, bloating, gas, gassy',
  hernia: 'hernia surgery', 'gallbladder-problems': 'gallstones, gallbladder, gall bladder', 'liver-problems': 'liver, fatty liver', 'hepatitis-care': 'hepatitis, hep b, hep c',
  'back-pain': 'sciatica, sciatic nerve, backache, back ache, back hurts, sore back, lower back pain, low back pain, upper back pain, bad back, slipped disc, back',
  'neck-pain': 'stiff neck, neck hurts, sore neck, neck, whiplash', 'knee-pain': 'knee, knee hurts, sore knee, bad knee, torn meniscus, acl',
  'shoulder-pain': 'shoulder, shoulder hurts, rotator cuff, frozen shoulder', 'foot-pain': 'foot hurts, feet hurt, sore feet, flat feet, ankle pain',
  'heel-pain': 'plantar fasciitis, heel spur, heel hurts', 'hand-or-wrist-pain': 'hand pain, wrist pain, wrist', sciatica: 'leg pain',
  'carpal-tunnel': 'carpal tunnel syndrome', arthritis: 'joint pain, hip pain, hip, stiff joints, sore joints, aching joints, osteoarthritis, rheumatoid arthritis', gout: 'gout attack',
  'sprain-or-strain': 'muscle pain, sprain, strain, pulled muscle, twisted ankle, sprained ankle, sprained wrist, muscle strain', 'possible-fracture': 'broken bone, fracture, broken arm, broken leg, broken finger, broken toe',
  'sports-injury': 'sport injury, elbow pain, elbow, tennis elbow, golfers elbow', 'cuts-and-stitches': 'stitches, cut, deep cut, wound, laceration', 'minor-injury': 'injury, hurt, accident, car accident, burn, dog bite, bug bite, insect bite',
  'work-injury': 'workers comp, workers compensation, injured at work', 'chronic-pain': 'fibromyalgia, pain, constant pain',
  bunions: 'bunion', 'ingrown-toenail': 'ingrown nail, ingrown toe nail',
  migraines: 'headache, migraine, bad headache, head hurts, head pain', dizziness: 'dizzy, vertigo, lightheaded, fainting, room spinning',
  'nerve-pain': 'tingling, pins and needles, neuropathy, burning feet, shingles', seizures: 'seizure, epilepsy, fits', 'memory-concerns': 'memory loss, memory, dementia, alzheimers, forgetful', tremor: 'parkinsons, shaking, shaky hands',
  'blood-pressure': 'blood pressure, high blood pressure, hypertension, bp, low blood pressure, blood pressure check',
  'heart-checkup': 'heart check, chest pain, chest hurts, heart screening, ekg, ecg', palpitations: 'heart racing, racing heart, irregular heartbeat, afib, heart flutter, heart pounding', 'high-cholesterol': 'cholesterol, cholesterol test',
  'diabetes-care': 'diabetes, diabetic, blood sugar, high blood sugar, type 2 diabetes, type 1 diabetes, prediabetes, a1c, sugar', thyroid: 'hypothyroid, hyperthyroid, thyroid test, thyroid problems, underactive thyroid',
  'weight-management': 'weight loss, lose weight, weight, obesity, overweight, ozempic, wegovy, semaglutide, weight gain', 'lab-results': 'lab work, lab, blood test, blood work, bloodwork, lab test, test results, blood draw',
  'prescription-refill': 'refill, prescription, medication refill, meds refill, med refill, renew prescription, medication, medicine', 'follow-up-visit': 'follow up, followup',
  anemia: 'low iron, iron', 'trouble-sleeping': 'insomnia, cant sleep, sleep, sleep problems, sleeping problems, sleepless', 'sleep-apnea': 'sleep apnoea, cpap', snoring: 'snore',
  acne: 'pimples, zits, breakout, acne scars', rash: 'rash, itchy rash, red rash, dry skin, skin rash, itchy skin, itching, itch, hives, skin irritation, poison ivy, bumps on skin', eczema: 'dermatitis, atopic dermatitis',
  'skin-check': 'skin cancer, skin cancer screening, mole check, mole, melanoma, full body skin exam', 'wart-removal': 'wart, plantar wart, skin tag', 'hair-loss': 'balding, losing hair, alopecia, bald, hair falling out, hair is falling out, losing my hair, hair thinning, thinning hair', 'botox-and-fillers': 'botox, fillers, wrinkles, lip filler',
  anxiety: 'anxious, panic, worry, worried, nervous, social anxiety', 'panic-attacks': 'panic attack', depression: 'depressed, sad, feeling down, sadness, antidepressants, hopeless', stress: 'stressed, burnout, burned out, overwhelmed, stressed out',
  'adhd-evaluation': 'adhd, add, adhd test, adhd testing, adhd medication, attention deficit, autism, autism test', 'bipolar-disorder': 'bipolar, manic', ocd: 'obsessive compulsive disorder', grief: 'grieving, bereavement, loss of a loved one',
  trauma: 'ptsd, abuse', 'couples-therapy': 'couples counseling, couples counselling, couple therapy, relationship counseling', 'family-therapy': 'family counseling', 'addiction-support': 'addiction, alcoholism, drinking problem, quit drinking, drug problem, quit smoking, substance abuse', 'eating-disorder-support': 'eating disorder, anorexia, bulimia, binge eating',
  'pap-smear': 'pap, pap test, smear test, cervical screening, hpv, hpv test', 'well-woman-exam': 'well woman, womens exam, pelvic exam, annual gyn exam, gyn exam, breast exam', 'birth-control': 'contraception, contraceptive, the pill, iud, iud insertion, plan b, depo shot',
  'sti-testing': 'std, std test, std testing, sti, sti test, hiv test, chlamydia, gonorrhea, herpes, syphilis', 'prenatal-care': 'pregnant, pregnancy, prenatal, prenatal visit, expecting', 'first-pregnancy-visit': 'pregnancy test, positive pregnancy test, first prenatal visit',
  'period-problems': 'period, menstrual cramps, irregular period, late period, missed period, heavy period, painful period, cramps, period pain, pms, yeast infection, vaginal infection', menopause: 'hot flashes, perimenopause', pcos: 'polycystic ovary syndrome, polycystic ovaries', 'infertility-evaluation': 'trying to get pregnant, cant get pregnant', 'ivf-consultation': 'ivf, in vitro', 'breast-lump': 'lump in breast, breast pain', 'postpartum-visit': 'postpartum, after birth, postpartum depression',
  mammogram: 'mammogram, breast screening, breast cancer screening',
  'urinary-symptoms': 'frequent urination, uti, urinary tract infection, bladder infection, burning when i pee, painful urination, urine infection, hurts to pee, blood in urine, peeing a lot', 'kidney-stones': 'kidney stone', 'bladder-control': 'incontinence, leaking urine, overactive bladder', 'prostate-check': 'prostate, prostate exam, psa, enlarged prostate', 'vasectomy-consultation': 'vasectomy', 'kidney-disease': 'kidney failure, kidney problems',
  'well-child-checkup': 'child checkup, kids checkup, well child, well child visit, baby checkup, well baby, well baby visit, pediatric checkup, child physical', 'newborn-visit': 'newborn, newborn checkup, new baby', 'sick-child-visit': 'sick child, sick kid, sick baby, child sick', 'child-with-fever': 'baby fever, child fever, baby has a fever', 'child-rash': 'diaper rash, baby rash, kid rash', 'childs-speech-delay': 'late talker, speech delay, not talking', 'infant-feeding': 'breastfeeding, lactation, lactation consultant, baby not eating, nursing',
  'school-sports-physical': 'sports physical, school physical, school checkup, school check up, checkup for school, school exam, back to school checkup, kindergarten checkup, camp physical, school form, camp form', 'work-physical': 'dot physical, employment physical, job physical, pre employment physical, drug test', 'pre-surgery-checkup': 'pre op, preop, surgical clearance, pre surgery clearance',
  'dental-cleaning': 'teeth cleaning, tooth cleaning, cleaning, dental checkup, clean teeth, dentist cleaning', toothache: 'tooth pain, tooth hurts, sore tooth, tooth ache, teeth hurt, dental pain, dental emergency, abscess', 'cavity-filling': 'cavity, filling, tooth decay, hole in tooth', 'broken-tooth': 'chipped tooth, broken teeth', 'crown-or-bridge': 'crown, dental crown, bridge', 'dental-implant-consultation': 'implant, tooth implant, missing tooth, dental implant', 'teeth-whitening': 'whitening, whiten teeth, yellow teeth', 'veneers-consultation': 'veneers', 'wisdom-teeth': 'wisdom tooth, wisdom tooth removal, wisdom teeth removal', 'tooth-extraction': 'pull a tooth, tooth pulled, tooth removal', 'gum-problems': 'bleeding gums, gum disease, gums, swollen gums, gingivitis', 'root-canal': 'root canal treatment', dentures: 'false teeth', 'braces-consultation': 'teeth straightening, braces for adults', 'jaw-pain': 'tmj, jaw clicking, teeth grinding, lockjaw',
  'eye-exam': 'eye test, vision test, eye checkup, check my eyes, blurry vision, blurred vision, vision exam', 'glasses-prescription': 'glasses, new glasses, eyeglasses, eye glasses', 'contact-lens-fitting': 'contacts, contact lenses, contact lens', 'red-eye': 'pink eye, conjunctivitis, pinkeye, eye infection, sore eye, eye pain', 'cataract-consultation': 'cataract, cataract surgery', 'glaucoma-check': 'glaucoma, eye pressure', 'diabetic-eye-exam': 'diabetic eye',
  'hearing-test': 'hearing, hearing check, hearing exam', 'hearing-loss': 'deaf, cant hear, hard of hearing', 'hearing-aid-fitting': 'hearing aid', 'ringing-in-the-ears': 'tinnitus, ears ringing, ear ringing', 'voice-problems': 'hoarse, hoarseness, lost my voice',
  'nutrition-counseling': 'meal plan, healthy eating, diet plan', 'diabetes-meal-planning': 'diabetic diet', 'speech-therapy': 'speech, stutter', 'varicose-veins': 'spider veins, veins', 'tb-test': 'tb, tuberculosis test', 'bone-density-scan': 'bone density, dexa scan', 'sleep-study': 'sleep test', 'x-ray-scan': 'chest x ray, chest xray'
};

const FILLER = new Set(['a', 'an', 'the', 'my', 'i', 'im', 'need', 'needs', 'want', 'wants', 'to', 'see', 'find', 'for', 'looking', 'near', 'me', 'nearby', 'have', 'has', 'got', 'with', 'get', 'some', 'appointment', 'appt', 'please', 'help', 'of', 'and', 'or', 'in', 'is', 'are', 'am', 'has', 'his', 'her', 'their', 'our', 'we', 'who', 'that', 'since', 'very', 'really', 'bad']);
// Words for a child are one word, so "kid has a fever" is "child with fever"; the same for teens.
const ONE = {kid: 'child', kiddo: 'child', children: 'child', teenager: 'teen', teenage: 'teen', adolescent: 'teen', adolescence: 'teen'};
const single = w => (w.length > 3 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w);
// "Women's Health" -> "women health"; filler goes unless nothing else is left.
function key(text) {
  const all = fold(text).replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean), some = all.filter(w => !FILLER.has(w));
  return (some.length ? some : all).map(w => { const x = single(w); return ONE[x] || x; }).join(' ');
}
const COUNT = [SPECIALTIES, REASONS].reduce((n, t) => n + Object.values(t).reduce((m, x) => m + x.split(',').length, 0), 0);

const inOrder = words => [...words].sort().join(' ');
// The dictionary of a package: what each whole phrase means, and every phrase of each target. The names of the package's
// specialties come first, then the table above, the names of its visit reasons, and the aliases of data/specialties.json.
function build(pkg) {
  const exact = new Map(), anyOrder = new Map(), phrases = [];
  const add = (text, kind, id) => {
    const k = key(text);
    if (!k) return;
    phrases.push({words: k.split(' '), kind, id});
    if (!exact.has(k)) exact.set(k, {kind, id});
    const bag = inOrder(k.split(' '));
    if (!anyOrder.has(bag)) anyOrder.set(bag, exact.get(k));
  };
  for (const s of pkg.specialties) { add(s.label, 'specialty', s.id); if (s.plural) add(s.plural, 'specialty', s.id); }
  const table = (rows, kind, known) => { for (const [id, list] of Object.entries(rows)) if (known.has(id)) for (const text of list.split(',')) add(text, kind, id); };
  table(SPECIALTIES, 'specialty', pkg.specialty);
  table(REASONS, 'visit_reason', pkg.reason);
  for (const r of pkg.reasons) add(r.label, 'visit_reason', r.id);
  for (const s of pkg.specialties) for (const a of s.aliases || []) add(a, 'specialty', s.id);
  return {exact, anyOrder, phrases};
}
const built = new WeakMap();
const dictionary = pkg => { if (!built.has(pkg)) built.set(pkg, build(pkg)); return built.get(pkg); };

// The specialty or visit reason a whole phrase means, or null.
const meaning = (pkg, text) => dictionary(pkg).exact.get(key(text)) || null;

// A phrase that is unknown as a whole. A word for a child or a teen ("teen therapist", "fever in my son", "4 year old") says how
// old the patient is and leaves the rest to be understood; of the rest, the longest run of words that means something counts
// ("awful sore throat since monday"). Words that fit everybody ("doctor") mean nothing alone.
// A word for an older patient ("geriatrician", "geriatric psychiatrist") works the same way.
//   how: 'whole' the phrase as it stands   'age' all of it but the words for the age   'part' some of its words
const CHILD = new Set(['child', 'pediatric', 'toddler', 'baby', 'infant', 'newborn', 'son', 'daughter', 'boy', 'girl', 'grandchild', 'grandson', 'granddaughter', 'school', 'kindergarten', 'preschool', 'daycare']);
const OLDER = new Set(['geriatrician', 'geriatric', 'elderly', 'elder', 'senior']);
const PLAIN = new Set(['doctor', 'dr', 'md', 'do', 'physician', 'clinic', 'office', 'center', 'practice', 'care', 'health', 'medical', 'medicine', 'specialist', 'visit', 'exam', 'test', 'group', 'associate', 'new', 'best', 'good', 'general']);
const YEARS = /\b(\d{1,3}) ?-?(years?|yrs?|months?|mos?|weeks?|days?) ?-?old\b/;
function understand(pkg, text) {
  const d = dictionary(pkg), old = YEARS.exec(fold(text)), whole = key(text), words = key(fold(text).replace(YEARS, ' ')).split(' ').filter(Boolean);
  const years = old ? (/^y/.test(old[2]) ? Number(old[1]) : 0) : null;
  const age = years !== null ? (years < 13 ? 'child' : years < 20 ? 'teen' : null) : words.includes('teen') ? 'teen' : words.some(w => CHILD.has(w)) ? 'child' : words.some(w => OLDER.has(w)) ? 'older' : null;
  const as = (found, how) => (found ? {...found, age, how} : null), look = list => d.exact.get(list.join(' ')) || d.anyOrder.get(inOrder(list));
  const all = d.exact.get(whole) || (words.length > 1 && look(words));
  if (all) return as(all, age === 'older' ? 'age' : 'whole');     // no specialty of its own, so the words say it
  const rest = words.filter(w => w !== 'teen' && !CHILD.has(w) && !(age === 'older' && OLDER.has(w)));
  if (rest.length && (rest.length < words.length || old) && !(rest.length === 1 && PLAIN.has(rest[0])) && look(rest)) return as(look(rest), 'age');
  for (let n = rest.length - (rest.length === words.length && !old ? 1 : 0); n > 0; n--) {
    const hits = [];
    for (let i = 0; i + n <= rest.length; i++) { const run = rest.slice(i, i + n), hit = n === 1 && (PLAIN.has(run[0]) || /^\d/.test(run[0])) ? null : look(run); if (hit) hits.push(hit); }
    if (hits.length) return as(hits.find(x => x.kind === 'specialty') || hits[0], 'part');
  }
  return null;
}
// The specialties and reasons one of whose phrases has every word typed so far (word starts).
function starting(pkg, text) {
  const words = key(text).split(' ').filter(Boolean), out = {specialty: new Set(), visit_reason: new Set()};
  if (words.length) for (const p of dictionary(pkg).phrases) if (words.every(w => p.words.some(x => x.startsWith(w)))) out[p.kind].add(p.id);
  return out;
}

module.exports = {meaning, understand, starting, key, SPECIALTIES, REASONS, COUNT};
