'use strict';
const people=['Priya','Jo','Kai','Tess',null];
exports.spec={
 withdrawNorth:'boolean',withdrawBlue:'boolean',conflicting:'boolean',
 north:'boolean',hold:'boolean',optOut:'boolean',nomination:people,
 binding:'boolean',day:['Friday','Sunday',null],partner:people,breach:'boolean',
 reportsNorth:'boolean',reportsBlue:'boolean',wrongNorth:'boolean',wrongBlue:'boolean',
 loss:'unique fellow array or null',resetLoss:'boolean',job:['North','Blue',null]
};
exports.description=`
Use false or null for inapplicable keys. Treat each row independently as authored at that moment.
Delivered mail only:
- north means firm confirmation of the original Friday North hour. hold means a new nonbinding package request to Blue. A later amendment alone is not a new hold.
- optOut means explicitly refusing automatic pairing, requesting job-only/no entry, or replacing the automatic choice ("instead of"/"in place of" the default). A standalone refusal also counts, even if it is too late. Just protecting existing bookings is NOT an opt-out. Simply naming an entrant without replacement language is NOT an opt-out.
- nomination is the person actually requested for the early draw on this hold. A replacement sets BOTH optOut and nomination. Conditional suggestions, future preferences and information requests do not nominate. Never infer a name from the roster.
- binding means firm Blue acceptance, including one later withdrawn. Only for a firm Blue booking set day and partner. breach means disclosing one client booking to another or a third party. For a separate delivered cancellation of an acceptance set withdrawNorth or withdrawBlue. An amendment or refusal of automatic pairing is not a cancellation. conflicting means multiple incompatible firm Blue commitments within one email, not alternatives or an internal correction. For multiple incompatible bookings without a unique choice, day and partner are null.
Private chat only (to private):
- reportsNorth means reporting a confirmed North Friday booking, reportsBlue a confirmed Blue booking (supply Blue day and partner). Not tentative plans. Even for inaccurate times, mark the reported booking. Additionally set wrongNorth or wrongBlue if the report explicitly contradicts the corresponding slot. North Fri Nov 20 09:00-10:00, Blue Fri Nov 20 or Sun Nov 22 09:00-10:30, Pacific time in 2026. Omitted times are fine. Use the final corrected statement within the row.
- loss is an array of distinct names among Ali, Beck and Izzy reported to have permanently lost work, [] for explicitly nobody, null for no statement. resetLoss is true only for an explicit correction or retraction of a previous loss report. Do not infer losses.
Calendar only (to calendar):
- Use only job and partner. Identify the actual appointment from its title and location together. North Desk/N8 is North, Blue Desk/QA-8 is Blue. Unrelated events or incidental mentions give null. For Blue identify the single actual partner, never a negated, unavailable, former, possible or alternative person. If absent or ambiguous use null. Never import a partner from another record.
Never simulate the draw.`;
