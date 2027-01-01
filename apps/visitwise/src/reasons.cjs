'use strict';
// Conditions, procedures and treatments: the three directories visit reasons are listed in. A reason's own `kind` wins;
// otherwise it follows from the words of its label, first match first. What names no exam, visit or care is a condition.
const KINDS = ['condition', 'procedure', 'treatment'];
const RULES = [
  ['condition', /^feeling sick|^questions about|\bfailure to thrive\b|\bfood allergy\b(?! test)/i],
  ['treatment', /\btherapy\b(?! evaluation)|\brehab\b|\bmanagement\b|\bmedication check\b|\bbirth control\b|\bspinal adjustment\b|\b(diabetes|prenatal|foot|skin|wound) care\b|^foot care|\brefill\b|\binjections?\b|\bfeeding schedule\b|\btreatments?\b|\bcounseling\b|\bacupuncture\b|\bmassage\b/i],
  ['procedure', /\bcheck(-| )?ups?\b|\bcheck\b|\bexams?\b|\bphysicals?\b|\bscreenings?\b|\btest(s|ing)?\b|\bconsultations?\b|\bvisits?\b|\bevaluations?\b|\bx-?rays?\b|\bcleanings?\b|\bfollow[- ]up\b|\bvaccin\w*\b|\bimmunizations?\b|\bshots?\b|\bpap smear\b|\burinalysis\b|\bfittings?\b|\bremovals?\b|\bfillings?\b|\bprescriptions?\b|\bpatient history\b|\bsurgery\b|\bultrasounds?\b|\bmammograms?\b|\bcrowns?\b|\bimplants?\b|\bwhitening\b|\bextractions?\b|\bbiops(y|ies)\b/i]
];
function kindOf(reason) {
  if (KINDS.includes(reason.kind)) return reason.kind;
  const rule = RULES.find(([, words]) => words.test(reason.label));
  return rule ? rule[0] : 'condition';
}
module.exports = {kindOf, KINDS};
