// Display metadata owned by the GUI: labels for codes, icon keys and error wording. Business values (providers,
// availability, plans, appointments) always come from the App's tools.
import {inWords, aOrAn} from './format.js';
export const BRAND = 'Visitwise';
// The base map of a city: gui/src/geo/<metro id>.js (Census TIGER/Line, built by tools/build-geo.cjs).
export const sliceFor = metro => (metro && (metro.metro_id || metro.id || metro)) || 'la';

// Where a clinician's listing comes from: one line under the profile, which leads to "How our listings work"
// (/about/listings) with the whole of it. ZOCDOC_NOTE is the one place the pages name another site: honest attribution of
// the listings that came from it.
export const SOURCE_NOTES = {
  zocdoc: 'Listed from another public directory.',
  cms: 'Listed from the Doctors and Clinicians file of the Centers for Medicare & Medicaid Services.',
  nppes: 'Listed from the National Provider Identifier registry of the Centers for Medicare & Medicaid Services.'
};
export const ZOCDOC_NOTE = 'Their name, photo, practice, plans and rating are as published on Zocdoc’s public pages in December 2026; review texts are reworded. Zocdoc does not endorse Visitwise.';
// The pages speak as a booking site does. That this is a demonstration site, and what is made up, is said once and in full on
// /about and in the terms (DEMO in pages/info.js), which the footer of every page links to. What follows keeps the pages honest
// without it: no fee, window, question or unpublished network is put in a practice's or an insurer's mouth.
export const TERMS_NOTE = BRAND + '’s own booking terms. Fees are noted on your account; nothing is charged here.';
// A network link that no plan directory or listing published is the site's own: wherever it is shown, it says so.
// Where open times are shown, they are said to be the site's own.
export const OWN_TIMES = 'Open times are ' + BRAND + '’s own, not the office’s calendar.';
// A clinician of a pediatric specialty is booked for patients up to an age (provider.patients_up_to), which is the site's rule.
export const upToText = p => BRAND + ' books ' + aOrAn(inWords(p.specialty_label || p.primary_specialty.label)) + ' for patients up to ' + p.patients_up_to + '.';
export const UNCONFIRMED = 'not confirmed by the insurer';
export const networkNote = name => 'The insurer has not confirmed that ' + name + ' takes this plan.';
export const REWORDED = 'The stars, dates and names are as published. We reworded the texts, so they are not the patients’ own words.';
export const MAP_NOTE = 'Maps are drawn from U.S. Census Bureau TIGER/Line® data, and the ground far outside a city from Natural Earth.';

export const VISIT_TYPES = [['in_person', 'In-person visit'], ['video', 'Video visit']];
export const visitTypeLabel = v => ({in_person: 'In person', video: 'Video visit', 'in-person': 'In person'})[v] || (v ? String(v).replace(/_/g, ' ') : '');
export const GENDERS = [['', 'Any gender'], ['F', 'Female clinicians'], ['M', 'Male clinicians']];
export const genderWord = g => ({F: 'female', M: 'male', female: 'female', male: 'male'})[g] || '';
export const SORTS = [['soonest', 'Soonest available'], ['distance', 'Distance'], ['rating', 'Rating']];
export const RADII = [['1', 'Within 1 mile'], ['2', 'Within 2 miles'], ['5', 'Within 5 miles'], ['10', 'Within 10 miles'], ['25', 'Within 25 miles'], ['50', 'Within 50 miles']];
export const WEEKDAYS = [['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday'], ['7', 'Sunday']];

// ISO 639-1 codes the seed uses for languages, with their English names.
const LANGUAGES = {en: 'English', es: 'Spanish', zh: 'Mandarin', 'zh-yue': 'Cantonese', yue: 'Cantonese', ko: 'Korean',
  tl: 'Tagalog', vi: 'Vietnamese', fa: 'Farsi', hy: 'Armenian', ru: 'Russian', ja: 'Japanese', he: 'Hebrew',
  ar: 'Arabic', hi: 'Hindi', fr: 'French', pt: 'Portuguese', de: 'German', it: 'Italian', th: 'Thai', bn: 'Bengali',
  pa: 'Punjabi', ur: 'Urdu', gu: 'Gujarati', km: 'Khmer', am: 'Amharic', uk: 'Ukrainian', pl: 'Polish', ta: 'Tamil'};
export const languageName = code => LANGUAGES[code] || LANGUAGES[String(code).toLowerCase()] || String(code || '');

export const PLAN_TYPES = {ppo: 'PPO', hmo: 'HMO', epo: 'EPO', pos: 'POS', medicare_advantage: 'Medicare Advantage', medicaid: 'Medicaid'};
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
// A person's plan where two of theirs stand side by side: "Delta Dental · PPO (dental)", and the type where the name leaves it out.
export const coverageText = c => { const extra = c.kind && c.kind !== 'medical' ? c.kind : planType(c.plan_type); return planText(c.carrier_name, c.plan_name) + (extra && !String(c.plan_name).toLowerCase().includes(extra.toLowerCase()) ? ' (' + extra + ')' : ''); };
export const planType = t => PLAN_TYPES[String(t || '').toLowerCase()] || (/^[a-z]{2,4}$/.test(String(t || '')) ? String(t).toUpperCase() : String(t || ''));

export const RELATIONSHIPS = {self: 'You', spouse: 'Spouse', partner: 'Partner', child: 'Child', dependent: 'Dependent', parent: 'Parent', sibling: 'Sibling', other: 'Family member'};
export const relationshipLabel = r => RELATIONSHIPS[r] || (r ? r[0].toUpperCase() + r.slice(1) : '');

export const APPOINTMENT_STATUS = {
  booked: ['Booked', 'ok'], completed: ['Completed', 'done'], cancelled: ['Canceled', 'off'],
  cancelled_by_patient: ['Canceled', 'off'], cancelled_by_practice: ['Canceled', 'warn'],
  patient_cancelled: ['Canceled', 'off'], practice_cancelled: ['Canceled', 'warn'],
  no_show: ['Missed', 'warn'], rescheduled: ['Rescheduled', 'off'], moved: ['Rescheduled', 'off']
};
export const statusLabel = s => (APPOINTMENT_STATUS[s] || [s ? String(s).replace(/_/g, ' ') : '', 'off']);
// History rows in words: the App sends each row's sentence ("Reminder sent by Visitwise"); a row without one is worded from
// its action code here, never shown as the code.
export const HISTORY_ACTIONS = {
  booked: 'Booked', rescheduled: 'Rescheduled', cancelled_by_patient: 'Canceled', cancelled_by_practice: 'Canceled',
  moved_by_practice: 'Moved to another time', completed: 'Visit completed', no_show: 'Recorded as a missed visit',
  intake_updated: 'Intake answers updated', coverage_updated: 'Insurance updated', reminder_sent: 'Reminder sent', plan_changed: 'No longer listed for your plan',
  held: 'Time held', cancelled: 'Canceled', practice_cancelled: 'Canceled', practice_rescheduled: 'Moved to another time',
  reminder: 'Reminder sent', notice: 'Message sent'};
// A code without a label reads as words ("some_code" -> "Some code"), never as the code.
export const historyAction = (code, label) => label || HISTORY_ACTIONS[code] || (code ? String(code).charAt(0).toUpperCase() + String(code).slice(1).replace(/_/g, ' ') : 'Updated');
// The App's sentence, with "(you)" after the account holder's name.
export function historyText(x, household) {
  const text = x.text || historyAction(x.action, x.label);
  const you = x.by_kind === 'account_holder' || (household && x.by === household.account_holder_person_id);
  return you && x.by_label && text.endsWith(' by ' + x.by_label) ? text + ' (you)' : text;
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
  invalid_date_range: 'These dates do not work. Choose days from today on, up to a year ahead.',
  slot_unavailable: 'That time is no longer open. Pick another one.',
  hold_expired: 'The 10 minutes we kept this time for you have passed, so the time was let go.',
  invalid_visit_reason: 'This clinician does not see patients for that reason. Choose another reason.',
  not_accepting_new_patients: 'This clinician is not taking new patients on that date, and this patient has not been seen at the practice before.',
  out_of_network: 'This plan is not accepted by the clinician on the visit date. Choose another plan on file, or pay for the visit yourself.',
  intake_required: 'Every required question needs an answer before the visit can be booked.',
  invalid_intake_answer: 'One of the answers is not in the form its question asks for. Check the questions and send again.',
  coverage_inactive: 'That plan is not active for this patient on the visit date. Choose another plan on file, or pay for the visit yourself.',
  coverage_required: 'This patient has no plan on file for the visit date. Add one under Insurance, or pay for the visit yourself.',
  already_saved: 'This clinician is already in your saved list.',
  not_booked: 'This visit is not booked any more, so it cannot be changed.',
  visit_started: 'This visit has already started, so it can no longer be changed here.',
  different_practice: 'A visit can only move to another time with the same practice. Book a new visit instead, and cancel this one.',
  hold_patient_mismatch: 'The new time is held for someone else in your household. Pick the time again for this patient.',
  patient_not_eligible: 'This reason does not fit the patient’s age. Choose another reason, or the patient the visit is for.',
  intake_closed: 'It is too close to the visit to change these answers here.',
  plan_overlap: 'These dates overlap a plan of the same kind already on file. End that plan first, or use “Switch plans” on its card.',
  coverage_in_use: 'A visit was booked with this plan, so it stays on file. You can set the day it ended instead.',
  guardian_required: 'Choose the adult responsible for this child.',
  invalid_guardian: 'The responsible person must be an adult in your family.',
  patient_exists: 'Someone with this name and date of birth is already in your family.',
  is_guardian: 'This person is responsible for someone else in your family. Choose another responsible adult for them first.',
  not_registered: 'Sign up first, then come back to this page.',
  account_holder: 'The account belongs to this person, so they cannot be removed.',
  has_upcoming_visits: 'This person still has upcoming visits. Cancel or move them first.',
  visit_not_completed: 'You can review a visit once it has taken place.',
  already_reviewed: 'You have already reviewed this visit. You can edit that review.',
  account_exists: 'This email address already has an account. Log in instead.',
  one_account: 'This household already has an account, and a household has one. Log in to it, or ask for a new password if you have forgotten yours.',
  visit_overlap: 'This person already has a visit at that time.',
  invalid_relationship: 'A family has one spouse or partner, who is an adult. A child is younger than you, and a parent is older.',
  unknown_email: 'We have no account with that email address.',
  reset_expired: 'This password link has run out. Ask for a new one.',
  slot_booked: 'Your household already booked that time.',
  stale_version: 'Something on your account changed after this page opened (in another tab or on another device).',
  idempotency_conflict: 'This form was already sent with different details. Reload before sending it again.',
  permission_denied: 'This action is not allowed in the current session.',
  access_denied: 'Your session has ended. Open the site’s link again.',
  host_error: 'Visitwise could not complete this request. Try again.',
  internal_error: 'Visitwise could not complete this request.'
};
// The App's patient_not_eligible message ("… is for a baby 1 month old, until 2 months; the patient is 38 years old on
// 2026-12-22."), with its date in words and what to do next.
export const eligibleText = (msg, dateWords) => / is listed as /.test(msg || '') ? String(msg) : String(msg || 'This reason does not fit the patient’s age.').replace(/\b\d{4}-\d{2}-\d{2}\b/g, d => dateWords(d))
  + ' Choose another reason, or the patient the visit is for.';
// The App's visit_overlap message names the other visit; the page asks whether both are meant.
export const overlapText = msg => (/^(.+?), which overlaps this time\./.exec(String(msg || '')) || [null, ERRORS.visit_overlap.replace(/\.$/, '')])[1] + '. The two overlap. Do you want both?';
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
