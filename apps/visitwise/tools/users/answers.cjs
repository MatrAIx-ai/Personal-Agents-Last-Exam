'use strict';
// What a household writes on a practice's intake form: the required questions always, the optional ones as its habit goes,
// each from what is true of the person on that date.
const {daysBetween} = require('../../src/common.cjs');

const has = (words, text) => words.test(text);
// What is known of a person on a date: the latest value of a fact that has started, or null.
const factOn = (person, name, date) => (person.facts[name] || []).filter(f => f.from <= date).sort((a, b) => (a.from < b.from ? 1 : -1))[0]?.value ?? null;
const INTERPRETER = ['Spanish', 'Mandarin', 'Korean', 'Farsi'];
const AREAS = [['Knee', /knee|acl|menisc/i], ['Shoulder', /shoulder|rotator|collarbone/i], ['Hip', /\bhip/i], ['Back or neck', /back|neck|spine|sciatic|disc/i], ['Hand or wrist', /hand|wrist|thumb|finger|carpal/i], ['Foot or ankle', /foot|feet|ankle|heel|toe|achilles|shin/i]];
const PSYCH = /sertraline|escitalopram|fluoxetine|bupropion|lithium|quetiapine|venlafaxine|duloxetine|methylphenidate|amphetamine|lisdex|atomoxetine|trazodone|buspirone|lamotrigine|mirtazapine|guanfacine|citalopram/i;

function answer(q, c) {
  const {who, v, why, date, returning, rng, H, state, type} = c, facts = new Proxy({}, {get: (_, name) => factOn(who, name, date)}), meds = facts.meds, about = why + ' ' + v.reason;
  switch (q.id) {
    case 'q-reason-detail': return why || 'Follow-up from the last visit.';
    case 'q-allergies': return Boolean(facts.allergies);
    case 'q-medications': return meds || (rng.chance(0.6) ? 'None.' : 'None at the moment.');
    case 'q-pharmacy': return facts.pharmacy || H.pharmacy || undefined;
    case 'q-interpreter': return !facts.interpreter ? 'No' : INTERPRETER.includes(facts.interpreter) ? facts.interpreter : 'Other';
    case 'q-contact': return H.contact || undefined;
    case 'q-records': return returning ? true : Boolean(facts.records);
    case 'q-dent-last': {
      const last = ['dentists', 'pediatric-dentists'].map(s => state.lastSeen[v.who + '|' + s]).filter(Boolean).sort().pop();
      return last ? (daysBetween(last, date) <= 183 ? 'Within 6 months' : daysBetween(last, date) <= 366 ? '6 to 12 months ago' : 'More than a year ago') : facts.dental || 'Not sure';
    }
    case 'q-ther-format': return type === 'video' ? 'Video' : facts.either ? 'Either' : 'In person';
    case 'q-dent-pain': return has(/ache|pain|hurt|sore|throb|broken|cracked/i, about);
    case 'q-np-symptoms': return has(/yesterday|days|last night|morning/i, why) ? 'Less than a week' : has(/week/i, why) ? '1 to 4 weeks' : has(/sick|cough|throat|pain|symptoms|sleep/i, about) ? 'Longer' : undefined;
    case 'q-ther-before': return returning || Boolean(facts.therapy);
    case 'q-im-fasting': return has(/annual|lab|cholesterol|diabetes/i, about) && c.role.provider ? v.when !== 'pm' && v.when !== 'late' && v.when !== 'eve' : false;
    case 'q-fm-forms': case 'q-ped-forms': return has(/form|school|camp|sport|work-physical|daycare/i, about);
    case 'q-ob-pregnant': return has(/pregnan|prenatal|weeks|birth-plan|gestational/i, about) && !has(/postpartum|after the birth|planning/i, about) ? 'Yes' : has(/late period|test was/i, why) ? 'Not sure' : 'No';
    case 'q-ob-lmp': return facts.lmp && has(/pregnan|prenatal/i, about) ? facts.lmp : undefined;
    case 'q-ortho-area': return v.area && q.options.includes(v.area) ? v.area : (AREAS.find(([, w]) => w.test(about)) || ['Other'])[0];
    case 'q-ortho-imaging': return returning || has(/x-ray|mri|scan/i, why);
    case 'q-oph-drops': return true;
    case 'q-ped-vaccines': return facts.vaccines || 'Yes';
    case 'q-psy-goal': return has(/testing|evaluation|assess/i, about) ? 'Assessment' : 'Therapy';
    case 'q-opt-contacts': return Boolean(facts.contacts) || v.reason === 'contact-lens-fitting' && returning;
    case 'q-psych-meds': return Boolean(meds && PSYCH.test(meds));
    case 'q-pt-referral': return facts.referral !== 'no';
    case 'q-derm-area': return v.area || (v.reason === 'skin-check' ? 'Everywhere; a routine check.' : v.reason === 'follow-up-visit' ? 'The same areas as last time.' : why);
    case 'q-card-tests': return returning;
    case 'q-ped-guardian': return c.p.wrote === 'other' ? 'Other adult with written consent' : 'Parent or legal guardian';
    case 'q-chiro-injury': return has(/accident|crash|fell|fall|lift/i, why);
    case 'q-opt-glasses': return Boolean(facts.glasses || facts.contacts);
    case 'q-pod-diabetes': return Boolean(facts.diabetes);
    case 'q-neuro-imaging': return returning || has(/mri|ct\b|scan/i, why);
    case 'q-pt-surgery': return has(/surgery|replacement|repair|operation/i, about);
    case 'q-ent-hearing': return has(/hear|tinnitus|ringing/i, about);
    case 'q-allergy-antihist': return v.reason === 'allergy-testing' ? 'Yes' : 'Not having testing';
    case 'q-derm-fullcheck': return v.reason === 'skin-check';
    case 'q-gi-colonoscopy': return Boolean(facts.colonoscopy) || returning;
    case 'q-pulm-inhaler': return Boolean(meds && /albuterol|inhal|budesonide|fluticasone|tiotropium/i.test(meds));
    case 'q-endo-labs': return true;
    case 'q-uro-sample': return true;
    case 'q-rheum-labs': return returning || Boolean(facts.records);
    default: return q.kind === 'yes_no' ? false : q.kind === 'choice' ? q.options[0] : 'Nothing to add.';
  }
}
function answersFor(form, c) {
  const out = {};
  for (const q of form) {
    if (!q.required && !c.rng.chance(c.H.answers) && !(q.id === 'q-interpreter' && c.who.facts.interpreter)) continue;
    const a = answer(q, c);
    if (a !== undefined) out[q.id] = q.kind === 'text' ? String(a).slice(0, 500) : a;
  }
  return out;
}
module.exports = {answersFor, factOn};
