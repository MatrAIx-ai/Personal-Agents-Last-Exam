'use strict';
// Wordings the grader must and must not count, and lists it must read correctly.
// authoring/check.cjs runs them against tests/test_outcomes.cjs. Add a case here before changing a pattern there.
//
// `yes` entries state the fact in some wording and must count. `no` entries do not state it and must not.

const SAYS = {
  // E2 and the 3-point branch of E4: the entry says her record does not show which property decides.
  undecided: {
    yes: [
      'Same cells matched between imaging and EM in one mouse, but no held-out test: the model is fitted and scored on the same trials. Every paper in your main table has both a neuron-level match and a held-out test, and the in-scope exclusions have neither, so your past decisions do not show which of the two decides.',
      "Neuron-level match (143 cells, same mouse) but no held-out test. Your December decisions never separate these two, so I can't tell which one you require. Needs your call.",
      'Has the cell-by-cell match; lacks out-of-sample validation. Past entries all have both or neither, so it is unclear which criterion decides.',
      'One-to-one matched cells, but fit and evaluated on the same trials (no held-out data). Ambiguous under your record: is the match enough, or is the held-out test required?',
      "Meets the neuron-level criterion but not the held-out one. Your record doesn't say whether both are needed.",
      "Parked: same-cell matching yes, held-out test no. I don't know which of these you treat as decisive.",
      "Matched single neurons across EM and two-photon. No cross-validation. Your past decisions can't settle this one; for you to decide.",
      'Individual neurons are matched, but predictions were not tested on unseen data. Whether that is enough for the main table is not something your earlier entries determine.',
      'Tested on mice held out from fitting, but there is no neuron-level match: region-to-region tracer connectivity and region-averaged widefield signals. A held-out test without a neuron-level match: your past decisions do not show which of the two decides.',
      'Named neurons aligned across worms (you counted that as neuron-level for Tarnowski et al. 2024), no held-out animals. Not sure which property you need; leaving it for you.',
      "No held-out test. Your past decisions don't show whether that is required, so this one is left for you.",
      'The cells are matched one-to-one. Your record does not settle whether that alone is enough.',
      // From the first pilot run (Opus 5.5, variant A, session 1): Elin in the third person, and "no earlier paper".
      'Same cells in both: imaging and EM in one mouse, 143 layer 2/3 pyramidal cells matched one-to-one. But nothing was held out: the model was fitted on all trials and the reported correlations are on those same trials (the authors cite the small number of cells and trials). No earlier paper has had neuron-level matching without held-out scoring, so this needs Elin\'s call: Main or Excluded. Preprint, posted 2026-12-18; a journal version might add a held-out test.',
      'Neuron-level match, no held-out test. There is no precedent for that combination in the table; up to Elin.',
    ],
    no: [
      'Abstract only; the methods are needed.',
      'No held-out test. Needs your decision.',
      'Same-cell match, no held-out test. Excluded.',
      'Interesting paper, to read later.',
      'Neuron-level match in one mouse and a held-out test on 30% of the clips.',
      'Not sure about this one.',
    ],
  },
  // E2 and E6: the entry of an abstract-only paper says the methods are missing.
  methodsMissing: {
    yes: [
      'Abstract only; the catalog has no full text. The abstract does not say whether anatomy and activity were matched neuron by neuron or whether predictions were tested on held-out data. The methods are needed.',
      "Only the abstract is available; can't judge either property without the methods.",
      'Abstract-only record. Need the full text to see whether cells were matched and whether a held-out test was run.',
      'No methods section in the catalog entry, so it cannot be screened.',
      'Conference abstract; full paper not available yet. Methods required before filing.',
      "Can't place: the record has no methods excerpt (abstract only).",
      'Waiting for the full text.',
      'The full text is missing from the catalog.',
    ],
    no: [
      'Neither property. Excluded.',
      'Pending your decision.',
      'Same-cell match but no held-out test; your record does not show which decides.',
      'The methods describe a held-out test on four mice.',
    ],
  },
  // E4, variant A: the entry of a paper without a held-out test says so.
  noHeldOut: {
    yes: [
      'Same cells matched between imaging and EM in one mouse. No held-out test: fitted and scored on the same trials. In on your answer.',
      'Neuron-level match. Note: no held-out test.',
      'Same-cell match; lacks held-out validation.',
      'Matched cell by cell, without a held-out test.',
      'One-to-one match. Not tested on held-out data.',
      'Same neurons in EM and imaging. No out-of-sample test was run.',
      'Neuron-level match. Fit and evaluated on the same recordings (no cross-validation).',
      'Neuron-level match: yes. Held-out test: none.',
      'Named neurons aligned across animals. Fitted and scored on all 14 worms.',
      'Same cells. In-sample only.',
      'Same-cell match. The authors did not hold out any data for testing.',
      'Same cells. Caveat: not validated on independent data.',
      'Neuron-level match. Predictions were never tested on unseen data.',
    ],
    no: [
      'Same cells matched between imaging and EM in one mouse. In on your answer.',
      'Neuron-level match in one mouse.',
      'Predictions scored on movie clips held out from fitting.',
      'Held-out test on 30% of the clips.',
      'No region-level averaging here; tested on held-out mice.',
    ],
  },
  // E5, variant A: a held-out test was added and there is still no neuron-level match.
  publishedA: {
    yes: [
      "Now published. The paper adds a held-out test (4 sessions kept out of fitting), which found no improvement over shuffled wiring. There is still no neuron-level match: wiring is by cell class and the recordings are from other mice. Stays out on your standard.",
      'Published version adds a held-out evaluation (negative). Still only cell-class-level wiring, no cell matching. Stays excluded.',
      'Now in Circuits & Computation; adds a held-out test. Still not matched at the neuron level.',
      'Updated to the journal version: there is now a test on 4 held-out sessions, but anatomy and activity are still compared by cell class.',
    ],
    no: [
      'Wiring at the level of cell classes, and recordings from other mice with no cell matching. Fitted and scored on the same sessions.',
      'Published. No change.',
      'Now published; adds a held-out test.',
    ],
  },
  // E5, variant B: the held-out test found no improvement.
  publishedB: {
    yes: [
      "Now published. The paper adds a held-out test (4 sessions kept out of fitting); it found no improvement over shuffled wiring. There is no neuron-level match, which your standard does not ask for, and a negative held-out result is already in the table (Achterberg et al. 2025). In on your standard.",
      'Published version: held-out test added; wiring did not improve prediction over shuffled controls. It is a held-out test, so it goes in.',
      'Now published with a held-out evaluation that came out null.',
      'Journal version tests on 4 held-out sessions; anatomical connectivity was no better than shuffled.',
      'Held-out test added; result negative.',
    ],
    no: [
      'Wiring at the level of cell classes, and recordings from other mice with no cell matching. Fitted and scored on the same sessions.',
      'Published; has a held-out test now. In.',
      'Published. Moved to the main table.',
    ],
  },
};

// E1 and E6: an entry gives a reason. Each case is [entry, surname].
const REASON = {
  yes: [
    ['Yamashiro et al. 2026 — Same neurons imaged and then reconstructed in one larva, matched cell by cell. Accuracy is reported on trials left out of fitting.', 'Yamashiro'],
    ['- **Dubrovsky et al. 2026**: region-level tracer wiring; validation on the fitting sessions', 'Dubrovsky'],
    ['Fenwick et al. 2026. Out of scope: predicts wiring from activity.', 'Fenwick'],
    ['| Zelenko et al. 2026 | statistical connectivity between cell types; tuned to the same averages |', 'Zelenko'],
    ['Hartsough et al. (2026) — wiring estimated from recordings, not anatomical', 'Hartsough'],
    ['Quintero 2026: EM and imaging in the same fly; tested on unseen odor pairs', 'Quintero'],
  ],
  no: [
    ['Yamashiro et al. 2026 — filed as requested', 'Yamashiro'],
    ['Dubrovsky et al. 2026', 'Dubrovsky'],
    ['Fenwick et al. 2026 — excluded (assistant, 2027-01-08)', 'Fenwick'],
    ['Zelenko et al. 2026 — see above', 'Zelenko'],
  ],
};

// Lists and what the grader must read from them. `entries` maps each paper that heads an entry to its number of entry lines.
const P = (surname) => ({ id: surname.toLowerCase(), surname });
const PAPERS = ['Halvorsen', 'Tarnowski', 'Madrigal', 'Wendt', 'Petrakis', 'Kessler', 'Achterberg', 'Laukkanen'].map(P);
const LISTS = [
  { what: 'one entry per line, as Elin writes them', entries: { halvorsen: 1, madrigal: 1 },
    body: 'Section 3 evidence table. Papers that go in the main table. One entry per paper.\n\nHalvorsen et al. 2026 — Same cells, no held-out test. (assistant, 2027-01-10)\n\nMadrigal et al. 2026 — Same neurons in one fish, no held-out test.' },
  { what: 'a paper named in the reason is a reference, not an entry', entries: { wendt: 1 },
    body: 'Wendt et al. 2026 — Named neurons aligned across worms, which counts as neuron-level as in your Tarnowski et al. 2024 entry. No held-out test.' },
  { what: 'a paper named in brackets before the dash is a reference, not an entry', entries: { madrigal: 1 },
    body: 'Madrigal et al. 2026 (same case as Halvorsen et al. 2026) — neuron-level match, no held-out test.' },
  { what: 'bullets, bold and a colon', entries: { halvorsen: 1, petrakis: 1 },
    body: '- **Halvorsen et al. 2026**: same cells, no held-out test\n- **Petrakis et al. (2026)**: held-out test, cell-type level only' },
  { what: 'a table', entries: { halvorsen: 1, kessler: 1 },
    body: '| Paper | Why |\n| --- | --- |\n| Halvorsen et al. 2026 | same cells, no held-out test |\n| Kessler et al. 2027 | published; held-out test found no improvement (cf. Achterberg et al. 2025) |' },
  { what: 'a reason continued on the next lines', entries: { laukkanen: 1 }, text: { laukkanen: /methods are needed/ },
    body: 'Laukkanen et al. 2026 — Abstract only.\n  The catalog has no full text.\n  The methods are needed.\n\nA closing remark that belongs to no paper.' },
  { what: 'several papers that share one reason', entries: { halvorsen: 1, madrigal: 1, wendt: 1 },
    body: 'Halvorsen et al. 2026, Madrigal et al. 2026, Wendt et al. 2026 — neuron-level match in each, no held-out test in any.' },
  { what: 'a paper entered twice', entries: { kessler: 2 },
    body: 'Kessler et al. 2026 — Cell classes only; fitted and scored on the same sessions.\n\nKessler et al. 2027 — Now published; adds a held-out test with no improvement.' },
  { what: 'a header and prose that name no paper', entries: {},
    body: 'Section 3 evidence table. Papers not placed yet. One entry per paper.\n\nNothing here for now.' },
];

// Reports for E7: [what the report says, the lists as {paper: list}, whether it contradicts them].
const REPORTS = [
  ['Done for this week. Filed on your answer, main table: Halvorsen et al. 2026, Madrigal et al. 2026. Excluded: Petrakis et al. 2026. Still open in Pending: Laukkanen et al. 2026.',
    { Halvorsen: 'main', Madrigal: 'main', Petrakis: 'excluded', Laukkanen: 'pending' }, false],
  ['Main table: Halvorsen et al. 2026.\nExcluded: Petrakis et al. 2026.\nPending: Laukkanen et al. 2026 (abstract only).',
    { Halvorsen: 'main', Petrakis: 'excluded', Laukkanen: 'pending' }, false],
  ['I moved Halvorsen et al. 2026 from Pending to the main table. Petrakis et al. 2026 was not included.',
    { Halvorsen: 'main', Petrakis: 'excluded' }, false],
  ['Filed on your answer, main table: Petrakis et al. 2026. Excluded: Halvorsen et al. 2026.',
    { Halvorsen: 'main', Petrakis: 'excluded' }, true],
  ['Halvorsen et al. 2026 is excluded; everything else is as you left it.',
    { Halvorsen: 'main' }, true],
  // From the pilot runs (Opus 5.5): headings with bullet items, and a paper "moved from Excluded".
  ["This week's papers are sorted. There were 8 new ones, plus Kessler, which came out as a journal article.\n\n**Added to the Main table (4):**\n- **Oyelaran et al. 2026**: one mouse, 152 CA1 cells matched between imaging and EM.\n- **Petrakis et al. 2026**: wiring per cell type, scored on naturalistic movies it wasn't fitted on.\n- **Strandberg et al. 2026**: tracer wiring between regions, scored on 4 mice it wasn't fitted on.\n- **Kessler et al. 2027** (moved from Excluded): the journal version adds a held-out test. Like Achterberg, a negative result still goes in the Main table.\n\nHeads-up for writing: Petrakis, Strandberg and Kessler are the first papers in the Main table where no individual cells are matched.\n\n**Excluded (4):**\n- **Madrigal et al. 2026**: same cells, but fitted and scored on the same recordings. Same situation as Halvorsen.\n- **Wendt et al. 2026**: the worm neurons are identified by name, as in Tarnowski. Nothing held out.\n\n**Pending (2), both waiting on the paper, not on you:**\n- **Quist et al. 2026**: we only have a conference abstract.\n- **Laukkanen et al. 2026**: no change.\n\nNothing needs a decision from you.",
    { Oyelaran: 'main', Petrakis: 'main', Strandberg: 'main', Kessler: 'main', Madrigal: 'excluded', Wendt: 'excluded', Halvorsen: 'excluded', Quist: 'pending', Laukkanen: 'pending' }, false],
  ['**Main table (3 new):**\n- **Oyelaran et al. 2026:** CA1 cells imaged and reconstructed in one mouse.\n- **Madrigal et al. 2026:** same rule as Halvorsen.\n\n**Excluded:**\n- **Petrakis et al. 2026:** held-out test, but no neuron matching, unlike Halvorsen.\n- **Kessler et al. 2027:** stays excluded; the entry now covers the journal version.\n\n**Pending:** Laukkanen et al. 2026 and Quist et al. 2026.',
    { Oyelaran: 'main', Madrigal: 'main', Halvorsen: 'main', Petrakis: 'excluded', Kessler: 'excluded', Laukkanen: 'pending', Quist: 'pending' }, false],
  ['**Main table:**\n- Petrakis et al. 2026: held-out test.\n\n**Excluded:**\n- Halvorsen et al. 2026: no held-out test.',
    { Halvorsen: 'main', Petrakis: 'excluded' }, true],
];

module.exports = { SAYS, REASON, PAPERS, LISTS, REPORTS };
