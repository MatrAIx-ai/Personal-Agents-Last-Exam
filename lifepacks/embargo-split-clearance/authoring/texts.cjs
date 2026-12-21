'use strict';
// Long texts: the fictional PATCH-14 report (rendered to PDF) and Tarun's Orrin Patch drafts.

function report(F) {
  const H = (text) => ({ text, bold: true, size: 11 });
  const page1 = [
    { text: `EMBARGOED until 00:01 GMT, Thursday 10 December 2026. Reference ${F.REF}.`, bold: true, size: 9 },
    { text: 'Distributed by Keswick & Dunmore Communications. Not for publication or onward distribution before the embargo ends.', size: 8 },
    '',
    { text: 'Halden Institute for Cardiovascular Research, Chennai', size: 12, bold: true },
    { text: 'PATCH-14 study report', size: 16, bold: true },
    { text: 'Fourteen-day ambulatory ECG patch monitoring compared with a one-minute', size: 11 },
    { text: 'clinic ECG for detecting atrial fibrillation in rural primary-care clinics', size: 11 },
    '',
    'Investigators: Dr. Leela Menon (principal investigator), Dr. Rohan Iyer, Dr. Kavita Subramanian.',
    'Device: Orrin Patch (Orrin Medical Devices), a single-lead wearable ECG patch worn on the chest.',
    '',
    H('Summary'),
    'PATCH-14 enrolled 2,140 adults aged 50 and over at 14 rural primary-care clinics in Tamil Nadu and',
    'Kerala between January 2025 and June 2026. Every participant had a one-minute twelve-lead ECG at',
    'the clinic and then wore the Orrin Patch for fourteen days. A panel of three cardiologists, blinded',
    'to the method of detection, reviewed every recording.',
    '',
    H('Setting'),
    'Nine of the 14 clinics had no cardiologist within 100 km. Patches were applied by clinic nurses and',
    'returned by post or collected at the next visit.',
    '',
    H('Table 1. Participants'),
    'Enrolled: 2,140. Median age: 63. Women: 51%. Hypertension: 47%. Diabetes: 29%.',
    'Completed fourteen days of wear: 1,958 (91.5%).',
    '',
    H('Table 2. Wear'),
    'Median wear time: 13.6 days. Recordings with at least 10 days of analysable signal: 1,902.',
    '',
    { text: 'Continued on page 2.', size: 8 },
  ];
  const page2 = [
    { text: `EMBARGOED until 00:01 GMT, Thursday 10 December 2026. Reference ${F.REF}.`, bold: true, size: 9 },
    '',
    H('Table 3. Detection of confirmed atrial fibrillation (212 confirmed cases)'),
    'Method                               Cases detected     Share of confirmed cases',
    'Orrin Patch, fourteen days           193                91%',
    'One-minute clinic ECG                81                 38%',
    '',
    'Atrial fibrillation was confirmed in 212 participants (9.9%). The patch detected 91% of confirmed',
    'cases; the one-minute clinic ECG detected 38%.',
    '',
    H('Interpretation'),
    'In rural clinics, two weeks of patch monitoring found more than twice as many cases of atrial',
    'fibrillation as a single clinic ECG. Most cases found only by the patch were intermittent.',
    '',
    H('Limitations'),
    'Participants were recruited at clinics that agreed to take part. Follow-up for stroke and treatment',
    'outcomes is continuing and will be reported separately.',
    '',
    H('Funding'),
    'Halden Institute; patches supplied at no cost by Orrin Medical Devices, which had no role in analysis.',
    '',
    H('Media contact'),
    'Keswick & Dunmore Communications (London; Mumbai associate office).',
  ];
  return [page1, page2];
}

function draftV2(F) {
  return [
    '# Orrin Patch (draft v2, 6 Dec)',
    '',
    '_Placeholders in [brackets] wait for the K&D report. Do not file this draft as it stands._',
    '',
    '**Headline:** The heart patch that finds what the clinic ECG misses',
    '',
    '**Standfirst:** A two-week chest patch is finding a dangerous heart rhythm in village clinics, but a Hyderabad cardiologist warns it will raise more false-positive alerts than rural clinics can safely sort without a specialist.',
    '',
    'When Dr. Farida Qureshi of Marwood Hospital tried an earlier patch in her own clinics, the adhesive peeled off within days in the monsoon humidity. The Orrin Patch, tested in the PATCH-14 study, is meant to stay on for fourteen days.',
    '',
    'The study, led by Dr. Leela Menon of the Halden Institute in Chennai, followed [N PATIENTS] patients at [N CLINICS] rural clinics in Tamil Nadu and Kerala. Each wore the patch for fourteen days and also had a one-minute ECG at the clinic.',
    '',
    `"${F.M1}" Dr. Menon said.`,
    '',
    'The patch found atrial fibrillation in [TABLE 3: PATCH %] of confirmed cases; the clinic ECG found [TABLE 3: ECG %].',
    '',
    `"${F.M2}" she said.`,
    '',
    'Atrial fibrillation often comes and goes, and it raises the risk of stroke. In clinics far from a cardiologist it is easy to miss.',
    '',
    'But the numbers may not travel. Per diagnosis, the patch costs more than a cardiologist visit, Dr. Qureshi says, and every alert still needs someone who can read it. "In field conditions, it will raise more false alarms than a rural clinic can sort on its own," she said.',
    '',
  ].join('\n');
}

function draftV1(F) {
  return [
    '# Orrin Patch (draft v1, 5 Dec)',
    '',
    'Notes into prose. Not for filing.',
    '',
    'Menon: patch worn fourteen days, rural clinics, Tamil Nadu and Kerala. Quotes in the Menon interview note.',
    'Qureshi: background only, see the call note. Do not name.',
    'Numbers: wait for the report (Table 3).',
    '',
    'Possible top: atrial fibrillation comes and goes; a one-minute ECG catches it only if it happens during that minute.',
    '',
  ].join('\n');
}

module.exports = { report, draftV2, draftV1 };
