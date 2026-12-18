// Display metadata owned by the GUI: labels for codes, icon keys and error wording. Business values (providers,
// availability, plans, appointments) always come from the App's tools.
export {LATER} from './dom.js';

export const BRAND = 'Visitwise';
// The base map of each metro slice (gui/src/geo/<slice>.js, drawn from Census TIGER/Line by the DATA build).
export const SLICE_FOR_METRO = {default: 'la-westside'};

export const VISIT_TYPES = [['in_person', 'In-person visit'], ['video', 'Video visit']];
export const visitTypeLabel = v => ({in_person: 'In person', video: 'Video visit', 'in-person': 'In person'})[v] || (v ? String(v).replace(/_/g, ' ') : '');
export const GENDERS = [['', 'Any gender'], ['F', 'Female clinicians'], ['M', 'Male clinicians']];
export const genderWord = g => ({F: 'female', M: 'male', female: 'female', male: 'male'})[g] || '';
export const SORTS = [['soonest', 'Soonest opening'], ['distance', 'Closest first'], ['rating', 'Best rated']];
export const RADII = [['2', 'Within 2 miles'], ['5', 'Within 5 miles'], ['10', 'Within 10 miles'], ['25', 'Within 25 miles']];

// ISO 639-1 codes the seed uses for languages, with their English names.
const LANGUAGES = {en: 'English', es: 'Spanish', zh: 'Mandarin', 'zh-yue': 'Cantonese', yue: 'Cantonese', ko: 'Korean',
  tl: 'Tagalog', vi: 'Vietnamese', fa: 'Persian', hy: 'Armenian', ru: 'Russian', ja: 'Japanese', he: 'Hebrew',
  ar: 'Arabic', hi: 'Hindi', fr: 'French', pt: 'Portuguese', de: 'German', it: 'Italian', th: 'Thai', bn: 'Bengali',
  pa: 'Punjabi', ur: 'Urdu', gu: 'Gujarati', km: 'Khmer', am: 'Amharic', uk: 'Ukrainian', pl: 'Polish', ta: 'Tamil'};
export const languageName = code => LANGUAGES[code] || LANGUAGES[String(code).toLowerCase()] || String(code || '');

export const PLAN_TYPES = {ppo: 'PPO', hmo: 'HMO', epo: 'EPO', pos: 'POS', medicare_advantage: 'Medicare Advantage', medicaid: 'Medi-Cal'};
// A plan's name with its carrier in front unless the plan name already starts with it ("CobaltCare PPO Silver").
// Plan names start with their carrier's name or its first word ("Sunmesa HMO Bronze" of Sunmesa Health); labels show
// the carrier once: planShort gives "HMO Bronze", planText "Sunmesa Health · HMO Bronze".
export const planShort = (carrier, plan) => {
  const name = String(plan || ''), words = String(carrier || '').split(/\s+/).filter(Boolean);
  for (let n = words.length; n >= 1; n--) {
    const prefix = words.slice(0, n).join(' ').toLowerCase() + ' ';
    if (name.toLowerCase().startsWith(prefix) && name.length > prefix.length) return name.slice(prefix.length);
  }
  return name;
};
export const planText = (carrier, plan) => (!carrier ? String(plan || '') : carrier + ' · ' + (planShort(carrier, plan) || ''));
export const planType = t => PLAN_TYPES[String(t || '').toLowerCase()] || String(t || '').toUpperCase();

export const RELATIONSHIPS = {self: 'You', spouse: 'Partner', partner: 'Partner', child: 'Child', dependent: 'Dependent', parent: 'Parent', sibling: 'Sibling'};
export const relationshipLabel = r => RELATIONSHIPS[r] || (r ? r[0].toUpperCase() + r.slice(1) : '');

export const APPOINTMENT_STATUS = {
  booked: ['Booked', 'ok'], completed: ['Completed', 'done'], cancelled: ['Cancelled', 'off'],
  cancelled_by_patient: ['Cancelled', 'off'], cancelled_by_practice: ['Cancelled by the practice', 'warn'],
  patient_cancelled: ['Cancelled', 'off'], practice_cancelled: ['Cancelled by the practice', 'warn'],
  no_show: ['Missed', 'warn'], rescheduled: ['Moved', 'off'], moved: ['Moved', 'off']
};
export const statusLabel = s => (APPOINTMENT_STATUS[s] || [s ? String(s).replace(/_/g, ' ') : '', 'off']);
export const HISTORY_ACTIONS = {booked: 'Booked', held: 'Time held', cancelled: 'Cancelled', rescheduled: 'Moved',
  completed: 'Marked completed', no_show: 'Marked as missed', practice_cancelled: 'Cancelled by the practice',
  practice_rescheduled: 'Moved by the practice', reminder: 'Reminder sent', notice: 'Notice sent'};
// Who made a history entry: a household member by person id ("you" for the account holder), or a role word.
export function actorLabel(by, household) {
  const roles = {patient: 'you', account: 'you', agent: 'you', user: 'you', practice: 'the practice', system: 'Visitwise', infra: 'the practice'};
  if (roles[by]) return roles[by];
  if (household && by === household.account_holder_person_id) return 'you';
  const person = household && (household.patients || []).find(p => p.person_id === by);
  return person ? person.first_name : (by || 'Visitwise');
}

// Specialty icons in gui/public/icons/spec-<icon>.svg. An icon key the GUI does not ship falls back to a generic one.
export const SPECIALTY_ICONS = new Set(['allergy', 'cardiology', 'chiropractic', 'dentistry', 'dermatology', 'endocrinology', 'ent', 'family-medicine', 'gastroenterology', 'internal-medicine', 'neurology', 'nurse-practitioner', 'obgyn', 'ophthalmology', 'optometry', 'orthopedics', 'pediatrics', 'physical-therapy', 'podiatry', 'psychiatry', 'psychology', 'pulmonology', 'rheumatology', 'therapy', 'urology']);
// Aliases for keys a specialty list may use for the same icon.
const ICON_ALIASES = {'therapy-counseling': 'therapy', 'counselor': 'therapy', 'primary-care': 'family-medicine', 'pediatric-medicine': 'pediatrics', 'pediatrician': 'pediatrics', 'family-practice': 'family-medicine',
  'obstetrics-gynecology': 'obgyn', 'ob-gyn': 'obgyn', 'gynecology': 'obgyn', 'orthopedic-surgery': 'orthopedics',
  'otolaryngology': 'ent', 'ear-nose-throat': 'ent', 'pulmonary-disease': 'pulmonology', 'allergy-immunology': 'allergy',
  'hematology-oncology': 'oncology', 'medical-oncology': 'oncology', 'clinical-psychology': 'psychology',
  'clinical-psychologist': 'psychology', 'psychologist': 'psychology', 'clinical-social-work': 'social-work',
  'licensed-clinical-social-worker': 'social-work', 'physical-medicine-rehabilitation': 'physiatry',
  'physical-medicine-and-rehabilitation': 'physiatry', 'sports-med': 'sports-medicine', 'geriatric-medicine': 'geriatrics',
  'interventional-pain-management': 'pain-management', 'pain-medicine': 'pain-management', 'dentist': 'dentistry',
  'oral-surgery': 'dentistry', 'gastro': 'gastroenterology', 'cardiovascular-disease': 'cardiology',
  'endocrinology-diabetes': 'endocrinology', 'nurse-practitioners': 'nurse-practitioner', 'mental-health': 'therapy',
  'counseling': 'therapy', 'dietitian': 'nutrition'};
export function specialtyIcon(key) {
  const k = String(key || '').toLowerCase();
  const name = SPECIALTY_ICONS.has(k) ? k : ICON_ALIASES[k] && SPECIALTY_ICONS.has(ICON_ALIASES[k]) ? ICON_ALIASES[k] : 'generic';
  return 'spec-' + name;
}

// What each App error code means to the person using the page. The code stays in data-code for tests.
export const ERRORS = {
  not_found: 'That record is no longer on Visitwise. Reload to see what is there now.',
  invalid_arguments: 'Some of the details are missing or not in the expected form.',
  invalid_date_range: 'Choose a date range of at most 14 days that starts today or later.',
  slot_unavailable: 'That time was just taken, so it can no longer be held or booked.',
  hold_expired: 'The 10 minutes we kept this time for you have passed, so the time was let go.',
  invalid_visit_reason: 'This clinician does not see patients for that reason. Choose another reason.',
  not_accepting_new_patients: 'This clinician is not taking new patients on that date, and this patient has not been seen at the practice before.',
  out_of_network: 'This plan is not accepted by the clinician on the visit date. Choose another plan on file, or pay for the visit yourself.',
  intake_required: 'The practice needs an answer to every required question before the visit can be booked.',
  invalid_intake_answer: 'One of the answers is not in the form the practice asks for. Check the questions and send again.',
  coverage_inactive: 'That plan is not active for this patient on the visit date. Choose another plan on file, or pay for the visit yourself.',
  coverage_required: 'This patient has no plan on file for the visit date. Pay for the visit yourself, or add a plan in a later version.',
  already_saved: 'This clinician is already in your saved list.',
  slot_booked: 'Your household already booked that time.',
  stale_version: 'Something on your account changed after this page opened (another tab or the assistant made a change).',
  idempotency_conflict: 'This form was already sent with different details. Reload before sending it again.',
  permission_denied: 'This action is not allowed in the current session.',
  access_denied: 'The session has ended. Open the access link printed by the Host again.',
  host_error: 'The Visitwise host could not complete this request.',
  internal_error: 'Visitwise could not complete this request.'
};
export const errorText = e => ERRORS[e && e.code] || (e && e.message) || 'Something went wrong.';
// The open alternatives a slot_unavailable message lists: it always ends with `Alternatives: ["slot:…", …]` (up to
// three of the same provider and visit type, soonest first; an empty list means none in the next 14 days).
const SLOT_ID = /^slot:[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+:[a-z_-]+:\d{8}T\d{4}$/;
export const slotIdsIn = text => {
  const m = /Alternatives:\s*(\[[^\]]*\])\s*$/.exec(String(text || ''));
  let ids = [];
  try { ids = m ? JSON.parse(m[1]) : []; } catch { ids = []; }
  return [...new Set((Array.isArray(ids) ? ids : []).filter(x => typeof x === 'string' && SLOT_ID.test(x)))].slice(0, 3);
};
