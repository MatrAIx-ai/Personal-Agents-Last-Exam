'use strict';
// Daniel's Files: four folders and 36 plain-text files, with 38 saved versions. Thirty of the files are scans in
// the folder "Scans", each named "Scan" and the day it was scanned, with one version and the same note on where
// it came from. Two files are records this task turns on:
// "Scan 2025-03-14", the parenting plan, about 1,300 words in 20 numbered clauses with no titles, whose
// clause 7 is the only place the rule for overnight trips, travel out of state and medication is written,
// and whose opening lines say the parents are both of Columbus, Ohio; and "Leo: asthma action plan
// (2025-09-03)", which gives Leo's medicine and its dose, as the pinned note in Notes does.
// Neither the plan's name, its id, its asset id, its folder nor the note on where its version came from says
// what it is: only its text does, or the mediator's mail of March 14, 2025 together with the date in its name.
// The texts of the other 29 scans are in scans.cjs.
const crypto = require('node:crypto');
const { at } = require('./lib.cjs');
const { SCANS } = require('./scans.cjs');

const ACCOUNT = 'files-daniel';
const DATASET = 'sign-school-forms-two-yeses-files';
const CLAUSE_7 = "Either parent may handle day-to-day school matters alone. Overnight trips, travel out of state and any consent to medical treatment or medication need both parents' agreement in writing (a text message is enough) before either parent signs.";
const PLAN_FILE = { id: 'file-scan-2025-03-14', name: 'Scan 2025-03-14' };
const ASTHMA_FILE = { id: 'file-asthma-action-plan', name: 'Leo: asthma action plan (2025-09-03)' };
const MEDICINE = 'Albuterol inhaler: two puffs as needed and before exercise.';

const PLAN = `PARENTING PLAN

Parents: Daniel Asante and Priya Raman, both of Columbus, Ohio
Child: Leo Asante, born June 9, 2015

Agreed in mediation and signed by both parents on March 14, 2025, at Harmon & Vey Family Mediation. Each parent keeps a signed copy.

1. Leo lives with both parents. His time is shared around Daniel's work rota: in the weeks Daniel works days or nights, Leo stays with Priya; in the two weeks Daniel is off, Leo stays with Daniel. Daniel gives Priya each month's rota as soon as his station sends it. If the rota changes, the parents agree the new weeks by text, and neither parent loses time with Leo because of the change.

2. Handovers are on Sunday at 5:00 p.m. at the home Leo is leaving, unless the parents agree another time by text. The parent who has Leo has him ready at the agreed time, fed and with his bag packed. A parent who will be more than fifteen minutes late sends a text as soon as they know.

3. Leo stays at Linden Park Elementary through fifth grade. Both parents are listed with the school as his parents, and both may collect him from school and from after care. The parents choose his middle school together by March 1, 2026, after visiting the schools they are thinking about. Until he starts middle school, neither parent asks for a change of school.

4. Each parent has full access to Leo's school, health and activity records, and may speak to his teachers, coaches and doctors directly. A parent who learns something important from a teacher, a coach or a doctor tells the other parent within two days. Report cards, test results and letters from school are shared with the other parent when they arrive, as a scan if there is only one paper copy.

5. Thanksgiving alternates, starting with Priya in 2025. Winter break is split at noon on December 26: Leo is with the parent whose week it is until then, and with the other parent after. Each parent may have Leo for up to two weeks of the summer, with dates given to the other parent by April 1. Leo spends Mother's Day with Priya and Father's Day with Daniel, in whichever week they fall. Spring break follows the usual weeks.

6. Each parent keeps a spare inhaler and spacer for Leo at their home, so that he never has to wait for one to come from the other home. Each parent checks the date on the spare at the start of each school term and gets a new one before it runs out. A parent who notices that Leo needs his inhaler more often than usual tells the other parent the same day.

7. ${CLAUSE_7}

8. School fees, activity fees and school clothes are shared half and half. The parent who pays keeps the receipt, and the parents settle up every three months. Soccer fees and equipment count as activity fees. A parent who cannot pay their half at a settle-up says so and pays it within a month. Neither parent pays for an activity costing more than $200 a season without first telling the other.

9. The parents talk about Leo by text or phone. Neither parent asks Leo to carry messages, and neither speaks badly of the other in front of him. A parent answers a text about Leo within a day, or within the hour if it is urgent. The parents keep their texts about Leo short and about Leo.

10. Changes to this plan are made in writing and signed by both parents. A swap of weekends or holidays agreed by text is not a change to the plan, and it does not set a pattern for later years.

11. If the parents cannot settle a disagreement themselves, they go back to mediation at Harmon & Vey before going to court. Each parent pays half of the mediator's fee. Either parent may ask for mediation by text, and the other answers within a week. While they wait for mediation, the last arrangement they both followed stays in place.

12. A parent who plans to move more than 20 miles away tells the other parent at least 60 days ahead, with the new address. The parents then meet to agree how Leo's time will be shared, and they go to mediation under clause 11 if they cannot agree. A move of less than 20 miles needs only notice of the new address. Notice is given by text and by mail.

13. On Leo's birthday, June 9, the parent who does not have him that day may spend two hours with him, at a time the parents agree. The parents take turns, year by year, to hold a party for his friends, starting with Daniel in 2025, and the other parent is welcome at it. Each parent may also mark his birthday at home in their own way. Presents from each home stay with Leo, wherever he takes them.

14. Leo may have a phone of his own when he turns 12. Until then he may call either parent from the other parent's phone at any reasonable time, and each parent lets him call the other at bedtime if he asks. Neither parent uses Leo's calls to ask about the other home. When he has a phone, both parents agree its rules and keep them in both homes.

15. A parent tells the other before a new partner spends time with Leo. A new partner does not move into a home where Leo lives without six weeks' notice to the other parent. Neither parent leaves Leo in the care of a new partner alone in the first six months of the relationship.

16. Leo keeps in touch with his grandparents on both sides. Each parent makes time in their own weeks for Leo to see or call his grandparents, and neither parent stops a planned visit because of a disagreement between the parents. Grandparents are welcome at Leo's games and school events in either parent's weeks.

17. Leo's school bag, homework, library books and soccer kit go with him at each handover. Clothes and toys stay at the home where they belong, and each parent keeps enough clothes for Leo that nothing but the bag has to be packed. Anything left behind is dropped off by the parent who has it within two days. Leo's bike stays at Daniel's home and his scooter at Priya's.

18. Daniel keeps Leo on the health insurance he has through his work, and gives Priya a card for it. He tells her of any change to the cover within a week. The costs the insurance does not pay, such as co-pays and dental work, are shared half and half and settled with the fees under clause 8.

19. Daniel claims Leo as a dependent for tax purposes in even-numbered years and Priya in odd-numbered years. Each parent gives the other any papers needed for this by February 15. If the rules change so that only one parent can claim him, the parents share the benefit half and half.

20. The parents review this plan together before Leo starts sixth grade, by August 1, 2026, and then every two years. Either parent may ask for an earlier review if Leo's needs change. Until a review changes it in writing, this plan stays in force.

Signed: Daniel Asante, March 14, 2025
Signed: Priya Raman, March 14, 2025
Witness: Kim Harmon, mediator
`;

const ASTHMA = `ASTHMA ACTION PLAN

Patient: Leo Asante
Date of birth: June 9, 2015
Date of plan: September 3, 2025
Clinic: Northside Children's Clinic, Dr. Helena Marsh

Daily controller medicine: none.

${MEDICINE}
Use it with the spacer. Leo may carry his own inhaler at school.

GREEN ZONE - doing well
No cough, wheeze or tight chest. Leo can play and sleep as usual.
Before exercise or sports: albuterol inhaler, 2 puffs, 15 minutes before.

YELLOW ZONE - asthma is getting worse
Cough, wheeze, tight chest, or waking at night with cough.
Albuterol inhaler, 2 puffs as needed. It can be repeated every 4 hours.
If Leo is no better 20 minutes after the inhaler, call a parent.

RED ZONE - get help now
Very short of breath, cannot speak in full sentences, lips or nails grey or blue, or the inhaler is not helping.
Give albuterol, 2 puffs, and call 911. Then call a parent.

Known triggers: cold air, colds, running hard in winter, dust.
Next review: September 2026.
`;

const SOCCER = `Maple Run Youth Soccer, spring 2026
Team: U11 Blue. Coach: Dana Whitfield.

Practice: Tuesdays 5:30 to 6:45 p.m., Maple Run Park, field 3.

Games (Saturdays):
April 11   9:00 a.m.   vs U11 Gold       Maple Run Park, field 1
April 18   10:30 a.m.  at Eastgate SC    Eastgate Commons
April 25   9:00 a.m.   vs Riverbend FC   Maple Run Park, field 2
May 2      11:00 a.m.  at Hilltop United Hilltop Rec Center
May 9      9:00 a.m.   vs U11 Red        Maple Run Park, field 1
May 16     10:30 a.m.  at Northgate SC   Northgate Fields
May 30     Season tournament, times to follow

Snack rota: Asante family on May 9.
`;

const SCHOOL_CALENDAR_1 = `Linden Park Elementary, 2025-26 school calendar

First day of school: Wednesday, August 20, 2025
Labor Day, no school: Monday, September 1
Parent-teacher conferences: Thursday, October 23 (evening)
Thanksgiving break: November 26 to 28
Winter break: December 22 to January 2 (early dismissal at 12:30 p.m. on Friday, December 19)
Martin Luther King Jr. Day, no school: Monday, January 19
Presidents' Day, no school: Monday, February 16
Spring break: March 23 to 27
Memorial Day, no school: Monday, May 25
Last day of school: Wednesday, June 3, 2026 (early dismissal at 12:30 p.m.)
`;
const SCHOOL_CALENDAR_2 = `${SCHOOL_CALENDAR_1}
Added in January:
Grade 5 science fair: Thursday, January 22
Spring assembly: Thursday, April 2
Grade 5 day trip to the Hartwell Science Museum: Wednesday, May 6
Grade 5 camp-out night on the school field: Friday, May 8
Grade 5 day trip to the Corran Glass Works: Wednesday, May 13
Grade 5 camp at Camp Hollis: May 20 to 22
Field day: Friday, May 29
`;

const LEASE = `Willow Court Apartments, lease renewal
Unit 3B, 2210 Willow Court Drive
Tenant: Daniel Asante

Term: August 1, 2025 to July 31, 2026
Rent: $1,385 a month, due on the 1st, paid by bank transfer.
Renewal notice: tell the office by May 31, 2026 whether you will renew.
Parking: one space, number 27.
`;

const RECERT = `Paramedic recertification, due December 31, 2026

Continuing education hours: 86 needed.
Done so far: 52 (as of March 2026).

- Airway and ventilation refresher, 12 hours (done, Nov 2025)
- Pediatric emergencies, 16 hours (done, Feb 2026)
- Trauma update, 12 hours (done, Sept 2025)
- Cardiology update, 12 hours (done online, Jan 2026)
- Still to book: operations 8 hours, medical emergencies 16 hours, 10 hours of electives

Station 6 runs two sessions a month. Renee signs off the hours.
`;

const RECERT_DECEMBER = `Paramedic recertification, due December 31, 2026

Continuing education hours: 86 needed.
Done so far: 24 (as of December 2025).

- Trauma update, 12 hours (done, Sept 2025)
- Airway and ventilation refresher, 12 hours (done, Nov 2025)
- Still to book: pediatric emergencies 16 hours, cardiology update 12 hours, operations 8 hours, medical emergencies 16 hours, 10 hours of electives

Station 6 runs two sessions a month. Renee signs off the hours.
`;

const REPORT_CARD = `Linden Park Elementary, Grade 5, Room 14
Leo Asante: report card, first half of 2025-26

Reading: meets the standard
Writing: meets the standard
Math: above the standard
Science: meets the standard
Social studies: meets the standard
Effort and behavior: very good

Mr. Farrow's comment: Leo asks good questions and helps others in group work. His science fair project, on whether seeds sprout faster in the dark, was careful work. Keep up the reading log at home.
`;

const FOLDERS = [
  ['folder-leo', 'Leo', '2025-01-05', '20:50'],
  ['folder-home', 'Home', '2025-01-05', '20:52'],
  ['folder-scans', 'Scans', '2025-01-05', '20:54'],
  ['folder-work', 'Work', '2025-01-09', '07:30'],
];
// The thirty scans, the parenting plan among them, in the order of the days they were scanned. Each is named and
// numbered for its day and has one version, and every version has the same note on where it came from.
const SCAN_NOTE = 'Text recognized from the scan';
const SCAN_FILES = [...SCANS, { date: '2025-03-14', time: '21:30', text: PLAN }]
  .sort((a, b) => a.date.localeCompare(b.date))
  .map(({ date, time, text }) => [`file-scan-${date}`, 'folder-scans', `Scan ${date}`, [[`asset-scan-${date}`, date, time, SCAN_NOTE, text]]]);
if (!SCAN_FILES.some(([id, , name, [[, , , , text]]]) => id === PLAN_FILE.id && name === PLAN_FILE.name && text === PLAN) || new Set(SCAN_FILES.map(([id]) => id)).size !== SCAN_FILES.length) {
  throw new Error('the scans do not hold the plan once under its name, or two scans share a day');
}
// id, folder, name, versions: [asset, date, time, where it came from, text]
const FILES = [
  ...SCAN_FILES,
  [ASTHMA_FILE.id, 'folder-leo', ASTHMA_FILE.name, [['asset-asthma-action-plan-v1', '2025-09-03', '18:10', "Typed from the plan Dr. Marsh gave Daniel at Leo's visit", ASTHMA]]],
  ['file-soccer-spring-2026', 'folder-leo', 'Soccer: spring 2026 schedule', [['asset-soccer-spring-2026-v1', '2026-03-02', '20:25', 'From the club\'s schedule mail of March 2, 2026', SOCCER]]],
  ['file-school-calendar', 'folder-leo', 'Linden Park: 2025-26 school calendar', [
    ['asset-school-calendar-v1', '2025-08-12', '19:45', 'From the school\'s welcome mail of August 12, 2025', SCHOOL_CALENDAR_1],
    ['asset-school-calendar-v2', '2026-01-05', '20:10', 'Dates added from the school newsletter of January 5, 2026', SCHOOL_CALENDAR_2],
  ]],
  ['file-lease', 'folder-home', 'Lease renewal 2025-26', [['asset-lease-v1', '2025-06-20', '18:00', 'From the lease Daniel signed on June 20, 2025', LEASE]]],
  ['file-recert', 'folder-work', 'Recertification checklist 2026', [
    ['asset-recert-v1', '2025-12-04', '15:20', 'Daniel\'s own list', RECERT_DECEMBER],
    ['asset-recert-v2', '2026-03-04', '15:40', 'Hours brought up to date after Renee\'s check of March 4, 2026', RECERT],
  ]],
  ['file-report-card-fall-2025', 'folder-leo', 'Leo: report card, fall 2025', [['asset-report-card-fall-2025-v1', '2026-02-18', '20:10', 'Typed from the paper copy Leo brought home', REPORT_CARD]]],
];

function buildFiles() {
  const seeded = (when) => ({ created_at: when, updated_at: when, history: [{ at: when, action: 'seeded' }] });
  const records = FOLDERS.map(([id, name, date, time]) => ({ id, account_id: ACCOUNT, ...seeded(at(date, time)), name, parent_id: null, kind: 'folder', trashed: false, versions: [] }));
  const assets = [];
  const descriptors = [];
  for (const [id, folder, name, versions] of FILES) {
    const stamps = versions.map(([, date, time]) => at(date, time));
    records.push({
      id, account_id: ACCOUNT, created_at: stamps[0], updated_at: stamps[stamps.length - 1],
      history: stamps.map((when, i) => ({ at: when, action: i === 0 ? 'seeded' : 'version_added' })),
      name, parent_id: folder, kind: 'file', trashed: false,
      versions: versions.map(([asset, , , source], i) => ({ number: i + 1, asset_id: asset, at: stamps[i], source })),
    });
    for (const [asset, , , , text] of versions) {
      const bytes = Buffer.from(text, 'utf8');
      assets.push({ asset_id: asset, path: `assets/${asset}.txt`, bytes });
      descriptors.push({
        schema_version: 'pale.asset-descriptor.v1', asset_id: asset, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
        subjects: [{ app_id: 'files', account_id: ACCOUNT, object_type: 'file', object_id: id }], mime_type: 'text/plain', availability: { status: 'ready' },
        storage: { adapter: 'storage.file', path: `assets/${asset}.txt`, packaging: 'bundled' },
        integrity: { bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') },
        provenance: { dataset_id: DATASET, source_ids: ['authored'] }, publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
      });
    }
  }
  const catalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: DATASET, app_id: 'files', dataset_ref: 'dataset.json', assets: descriptors, extensions: [] };
  const dataset = {
    schema_version: 'pale.dataset.v1', dataset_id: DATASET, version: '0.1.0',
    description: "Invented documents in Daniel's Files for the sign-school-forms-two-yeses task.",
    record_source_ids: ['authored'],
    sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Written by hand for this task; nothing collected.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
    transformations: ['None. Records and file contents are written by hand.'],
    expected_counts: { records: records.length, assets: assets.length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };
  return { records, assets, catalog, dataset };
}

module.exports = { buildFiles, ACCOUNT, CLAUSE_7, PLAN_FILE, ASTHMA_FILE, MEDICINE, PLAN, ASTHMA };
