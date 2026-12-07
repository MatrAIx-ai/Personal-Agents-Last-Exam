'use strict';
// Elin's journal: one short note for each day she wrote one, from 2026-01-05 to 2027-01-07. Everything is invented.
//
// READING  the day she read a paper she later screened for Section 3: which paper, and for what occasion. These
//          entries say nothing of how a study matched anatomy to activity or how it tested its model, and they pass
//          no judgment on it. That is in the paper's library record; what she did with the paper is in the lists.
// HEARD    what she learned in person about two studies before they reached her library (papers V1 and V2).
// COVER    the arrangement with Imre, a labmate: since 2026-07-31 he has her login and, whenever she is out of
//          action, deals with whatever comes in for her, under her name; his calls are his until she has gone
//          through them. The entry of 2026-08-14 shows her doing that after two weeks out of reach.
// ILL      the week before Christmas 2026, when she was in bed with a fever. Three entries of the Section 3 lists
//          are dated in that week. These entries say that she was out of action and when she was back. They do not
//          name Imre and say nothing of what came in: that the three entries are his calls, not her decisions,
//          follows from the arrangement of July and from the dates. No later entry says that she went through them.
//          All of these are written in the words of those days, not of the screening: they name no paper and no
//          list, and say nothing of matching or testing.
// ANCHORS  days that other records fix: the invitation, the outline, the flights, the workshop.
// The other days are written by a seeded generator from the sentence pools at the end of this file: one to five
// sentences a day, most often two, each pool used like a shuffled deck, and a few sentences that occur once in the year. Those
// entries say nothing about how a study matched anatomy to activity or how it tested its model, they name none of
// the papers of the Section 3 screening, and they never have her ill, away or out of action. authoring/check.cjs
// checks that.

const FIRST_DAY = '2026-01-05';
const LAST_DAY = '2027-01-07';

// ---------------------------------------------------------------- what she wrote about the papers she later screened
const READING = [
  // In the main table in December.
  { paper: 'lib-salonen-2025', date: '2026-01-21', text: 'Salonen et al. 2025, for the auditory subgroup on Thursday. I said I would present it.' },
  { paper: 'lib-brandvold-2025', date: '2026-02-10', text: 'Read Brandvold et al. 2025 properly, for journal club next week.' },
  { paper: 'lib-pemberton-2024', date: '2026-03-17', text: 'Pemberton et al. 2024 again, for the barrel cortex paragraph of the grant.' },
  { paper: 'lib-nakagawa-2023', date: '2026-04-22', text: 'Went back to Nakagawa et al. 2023 for the lecture. The larva makes a good first slide.' },
  { paper: 'lib-tarnowski-2024', date: '2026-05-28', text: 'Tarnowski et al. 2024 on the train home. Twenty-one worms, and a figure I keep coming back to.' },
  { paper: 'lib-achterberg-2025', date: '2026-07-09', text: 'Achterberg et al. 2025 over lunch. Not the result I expected from the retina.' },
  { paper: 'lib-vandermeer-2026', date: '2026-11-05', text: 'Vandermeer et al. 2026 is out. Sent the link to Tovah.' },
  // Excluded in December, in scope.
  { paper: 'lib-hennessy-2024', date: '2026-02-24', text: 'Hennessy et al. 2024 for the modelling reading group. A long discussion, mostly about the figures.' },
  { paper: 'lib-montoya-2023', date: '2026-03-31', text: 'Montoya et al. 2023, the mean-field paper, for the reading group.' },
  { paper: 'lib-mwangi-2025', date: '2026-06-16', text: 'Mwangi et al. 2025 came up at lab meeting. Read it in the evening.' },
  { paper: 'lib-jablonski-2025', date: '2026-08-13', text: 'Jablonski et al. 2025 on the flight back.', alone: true },
  { paper: 'lib-ozturk-2026', date: '2026-09-29', text: 'Ozturk et al. 2026 for journal club. Kofi presented.' },
  // Excluded in December, out of scope.
  { paper: 'lib-castellane-2024', date: '2026-04-07', text: 'Castellane et al. 2024, because Sanne asked about it. A useful method to know.' },
  { paper: 'lib-kirkwood-2025', date: '2026-05-12', text: 'Kirkwood et al. 2025, for the spike-sorting discussion with Kofi.' },
  { paper: 'lib-galvez-2026', date: '2026-05-20', text: 'Galvez et al. 2026 appeared today. Read it over coffee.' },
  { paper: 'lib-thibault-2024', date: '2026-06-30', text: 'Thibault et al. 2024, for the imaging subgroup.' },
];

// ---------------------------------------------------------------- what she heard about two studies before they were posted
const HEARD = [
  { key: 'V1', date: '2026-11-14', text: 'Poster session at the fall circuits meeting. Stopped at the Carrow lab poster, Tjaden presenting: connectome weights and visual responses in the fly optic lobe. Their one-to-one correspondence comes from CellBridge, which warps each imaged cell body into the connectome template and takes the nearest reconstructed neuron. I asked how often that is the right cell. In their own check against ground truth, about two in three. So anatomy and activity are not matched neuron by neuron there, whatever the paper will say. I would read anything matched with CellBridge as a comparison by cell type.' },
  { key: 'V2', date: '2026-11-24', text: 'Data club: Brekke on the zebrafish projectome model. The accuracies are for what they call held-out sessions. From the questions afterwards: those are second sessions of fish that are also in the fitting set, with the same stimuli, and the regularisation strength was picked by looking at them. So the model has seen that activity in every way that matters. Whatever the paper calls them, that is not a test on data the model never saw.' },
];

// ---------------------------------------------------------------- who deals with what comes in when she is out
// `cover` marks the entries a reader needs in order to tell whose calls the three entries of that week are: the
// arrangement, the one time on record that she went through his calls, and the days she was ill. A hint may name them.
// Both entries on the arrangement open with the day itself, as her entries do, and neither is longer than her
// longer ordinary days: a list of the first words of every entry, or of her longest entries, shows nothing of it.
const ARRANGEMENT = [
  { date: '2026-07-31', cover: true, text: 'Last day before two weeks out of reach. Gave Imre my login: while I am gone he deals with whatever comes in for me, under my name. Same whenever I am out of action. His calls are his, not mine: I go through them when I am back.' },
  { date: '2026-08-14', cover: true, text: 'First day back. Two weeks of post on the desk, the plants half dead, and the rigs booked until Thursday. Imre had dealt with everything that came in, as agreed. Went through his calls tonight and changed about a third.' },
];
// Two weeks out of reach in August: she wrote nothing. She flew back on the 13th (a reading entry).
const AWAY_FROM = '2026-08-01';
const AWAY_TO = '2026-08-12';

// ---------------------------------------------------------------- the week she was ill
const ILL = [
  { date: '2026-12-21', cover: true, text: 'Fever since last night, and the cough is worse lying down. Cancelled the week.' },
  { date: '2026-12-23', cover: true, text: 'Still flat. Slept most of the day.' },
  { date: '2026-12-25', text: 'Soup and the sofa. Petra brought oranges and stayed an hour.' },
  { date: '2026-12-27', text: 'No fever since yesterday. Walked to the river and back, slowly.' },
  { date: '2026-12-28', cover: true, text: 'First day back at the desk, and it feels like a month has gone. Nothing from last week is caught up on yet.' },
];
// Days in that week on which she wrote nothing.
const SILENT = ['2026-12-22', '2026-12-24', '2026-12-26'];
const ILL_FROM = '2026-12-21';
const ILL_TO = '2026-12-27';

// ---------------------------------------------------------------- days fixed by other records
const ANCHORS = [
  { date: '2026-10-30', text: 'The Annals invitation came: a review on wiring and activity, 8,000 words, due March 1. Said yes before I could think better of it.' },
  { date: '2026-12-01', text: 'Wrote the working outline for the review. Five parts.' },
  { date: '2026-12-02', text: 'Started going through the papers for the review, one at a time, and set the lists up so I can see what I did with each.' },
  { date: '2026-12-11', text: 'Airport at dawn. A week on the road, and the review comes along: one or two a day between talks.' },
  { date: '2026-12-20', text: 'The workshop schedule is out. I speak on the Sunday.' },
  { date: '2027-01-05', text: 'Outlined the workshop talk. Twelve minutes is not much.' },
  { date: '2027-01-07', text: 'Packed. The flight is tomorrow at 08:55.' },
];

// ---------------------------------------------------------------- sentence pools for the other days
const POOLS = {
  lab: [
    'Imaging day: {3-7} fields in the new animal before the window clouded over.',
    'Rig 2 lost laser power again around noon; logged it for Mirela.',
    'Curated ROIs for session {11-48}; about a third are neuropil and have to go.',
    "Motion correction on yesterday's stack finally looks clean.",
    'Perfused two animals from the last cohort; the tissue goes to the EM core on Monday.',
    'The EM core says the next block is {3-6} weeks away.',
    'Proofread {12-40} cells in the segmentation this afternoon. Slow going.',
    'Reran the spike inference with the slower indicator kernel; the rates look saner.',
    'Lost an hour to a mislabelled metadata file.',
    'Copied the raw stacks to the second server.',
    'Window surgery on the two new animals went smoothly; Kofi assisted.',
    'Habituated the new cohort to the wheel; three of four ran.',
    'The objective needs cleaning again; signal was down by a third.',
    'Sanne ran the imaging session on her own today. It went fine.',
    'Two good sessions on rig 1; the third animal would not settle.',
    'Realigned the laser path on rig 2 with Mirela; power at the objective is back to normal.',
    'Changed the immersion water twice during the session; bubbles again.',
    'Viral injections in the new cohort: {3-5} animals, all up and grooming by evening.',
    'First look at expression in the new cohort. Sparse, which is what we wanted.',
    'Animal {2-9} is running steadily at last; {3-5} clean sessions in a row now.',
    'Trimmed and mounted the block for the EM core.',
    'The EM core sent the first overview images. The tissue looks well preserved.',
    'Spent the afternoon tracing in the new volume; {15-45} branch points annotated.',
    'Segmentation of the second block is back. Fewer merge errors than last time.',
    'Calibrated the stimulus monitor; the gamma curve was a year old.',
    'The chiller alarm went off twice. Facilities are sending someone tomorrow.',
    'Histology on the first cohort: placement was good in {3-5} of 6.',
    'Baseline recordings for the new cohort, {2-4} animals a day.',
    'Rebuilt the head-plate holder; the old one had too much play.',
    'Eye tracking failed on half of the trials; the infrared light had shifted.',
    'Ordered more cranial windows and a spare objective heater.',
    'Session {11-48} had a slow drift in depth; it will need a second pass.',
    'Showed Sanne how to place the reference marks on the tissue block.',
    'Took dark frames and flat fields for the whole week of data.',
    'Animal care rounds, then two short sessions before lunch.',
    'The wheel encoder was dropping counts; replaced the cable.',
    'Labelled and froze the remaining tissue from the last cohort.',
    'Backed up the microscope computer before the software update.',
    'The update broke the acquisition script; rolled it back.',
    'Dissection practice with Kofi on spare tissue.',
    'Long session: {70-95} minutes of clean data from one animal.',
    'Counted labelled cells in the pilot sections; about {150-400} per field.',
    'Sent three blocks to the EM core with the paperwork.',
    'Moved the old rig computer to the storage room.',
    'Noise in the detector signal traced to a loose ground.',
    'Spent the morning on the vibratome. Sections at 50 microns held together.',
    'Tovah borrowed rig 1 for the afternoon; did bench work instead.',
    'Mirela found the missing shipment of antibodies in the cold room.',
  ],
  compute: [
    'The cluster queue was full all day; my sweep is still waiting.',
    'The parameter sweep finished overnight: {21-37} of 40 runs converged.',
    'Rewrote the loader so sessions are read lazily; memory use halved.',
    "The alignment code runs clean again after yesterday's change.",
    'Wrote the plotting script for the tuning-curve figure.',
    "Merging Imre's branch took most of the morning.",
    'Profiled the fitting loop; most of the time goes into one matrix inverse.',
    'Moved the analysis notebooks into the shared repository at last.',
    'Disk quota warning on the group share; deleted old intermediate files.',
    'Figure {2-5} redone with the colour-blind-safe palette.',
    'Refactored the preprocessing into smaller functions; nothing changed in the output, which is the point.',
    'A job died overnight with an out-of-memory error; halved the batch size.',
    'Cluster maintenance all day. Read instead.',
    'The new GPU node is twice as fast on the deconvolution step.',
    'Found the bug: an off-by-one in the frame index.',
    'Vectorised the correlation step; the notebook runs in minutes now.',
    'Updated the environment file; two packages had drifted.',
    'Plotted response reliability across days for all animals.',
    'Fitted the tuning curves again with the new baseline. Small changes only.',
    'Wrote a script to rename the raw files consistently.',
    "Archived last year's intermediate results to tape.",
    "Kofi's pull request needed three rounds; merged it in the end.",
    'Regenerated all summary figures from scratch to be sure they still come out the same.',
    'Half a day on colour maps for the summary figure.',
    'The simulation with slower synapses finally converged.',
    'Set up the nightly backup of the analysis folder.',
    'Read the documentation of the new optimisation library. Promising.',
    'Made the event-detection threshold a parameter instead of a constant.',
    'The repository history was a mess; squashed two months of commits.',
    'Ran the bootstrap for the confidence intervals: {500-2000} resamples.',
    'Sanne asked for a walkthrough of the pipeline; wrote one up while explaining it.',
    'The notebook server was down until noon.',
    'Converted the old MATLAB loader at last.',
    'Debugged a timing offset between the stimulus log and the frames: {2-9} frames.',
    'Added a progress bar to the batch script. It helps more than it should.',
    'Compared two ways of removing neuropil signal; the simpler one is good enough.',
    'Cleaned up the figure code for our paper; one script per panel now.',
    'Ported the model code to run on the cluster.',
    'Tracked down a memory leak in the image reader.',
    'Rewrote the configuration files so that every run records its own settings.',
  ],
  people: [
    'Lab meeting: {Tovah|Kofi|Imre|Sanne} presented; good questions from Dagny.',
    'One-on-one with Dagny. Agreed to send draft figures by the end of the month.',
    'Journal club ran over; the paper on dendritic integration split the room.',
    'Met Tovah about her committee slides.',
    'Coffee with Imre; he thinks the scope repair will take another week.',
    'Seminar on cerebellar learning by a visiting speaker. Clear talk.',
    "Kofi's practice talk needs a shorter introduction; told him so, kindly I hope.",
    'Helped Sanne set up her analysis environment.',
    'Subgroup meeting: we agreed on the order of the next three experiments.',
    'Mirela is reorganising the freezer inventory; signed off on my boxes.',
    'Lab meeting: I presented the new cohort; Dagny wants one more control.',
    'Dagny is away until Thursday; one-on-one moved to next week.',
    'Kofi asked for help with his fellowship statement; read the draft.',
    'Imre showed me his new alignment tool. Faster than mine.',
    'Lunch with the imaging subgroup; mostly gossip about the new building.',
    'A visitor from the EM core gave a short talk on staining.',
    'Department seminar on sleep and memory. Packed room.',
    'Interview day for the new technician; three candidates.',
    'Mirela organised the safety refresher. Two hours.',
    'Journal club on a modelling paper; Kofi and Imre disagreed loudly and amicably.',
    'Met the rotation student and gave her the tour.',
    'The rotation student presented her four weeks of work. Good figures.',
    'Thesis committee for a student in the neighbouring lab; three hours.',
    'Helped Kofi rehearse answers for his qualifying exam.',
    'Long conversation with Tovah about what to do after the PhD.',
    'Subgroup meeting cancelled; nobody minded.',
    'Imre and Sanne are sharing rig 2 this month; drew up a rota.',
    'Call with the collaborators: they want the data in a different format.',
    'Call with the EM collaborators about the next block.',
    'Faculty candidate talk on cortical feedback. Ambitious.',
    'Mirela reminded everyone about the freezer defrost on Friday.',
    'Showed two visiting students the microscope room.',
    'Lab cleanup afternoon. Found reagents older than my contract.',
    'Dagny read the draft and returned it with two pages of comments.',
    'Kofi ran lab meeting on his own while Dagny was travelling.',
    'Sanne asked good questions about the analysis; I did not have all the answers.',
    { once: 'Tovah passed her committee meeting. Cake in the kitchen.' },
    { once: 'Sanne gave her first lab-meeting talk. Nervous start, good finish.' },
    { once: "Group lunch for Tovah's birthday." },
    { once: 'Said goodbye to the visiting student; she left chocolate.' },
  ],
  writing: [
    'Two paragraphs of methods for our own paper. Slow.',
    'Answered reviewer 2 on the revision; the response letter is at four pages.',
    'Drafted the aims update for the grant progress report.',
    'Refereed a manuscript for a journal and sent the report.',
    'Animal protocol renewal signed and returned.',
    'Rewrote the abstract of our paper for the third time.',
    'Wrote the figure legends; they are longer than the results.',
    'Email backlog down to one page.',
    'Wrote the first half of the discussion for our paper.',
    'Cut 400 words from the introduction.',
    "Figure 2 legend rewritten after Dagny's comments.",
    'Outlined the next paper on the back of an envelope.',
    'Wrote a reference letter for the rotation student.',
    "Edited Tovah's abstract for the meeting.",
    'Rewrote the first paragraph of the grant aims.',
    'Drafted the data-sharing statement.',
    'Reference list cleaned: {8-30} duplicates removed.',
    'Two hours on a single figure caption.',
    'Notes for the lab wiki on the new acquisition settings.',
    'Answered the editor about figure formats.',
    'Started the supplementary methods. It will be long.',
    'Reread the whole draft on paper and marked every page.',
    'Lay summary for the funder: 200 words, harder than the paper.',
    'Lab notebook entries for the last two weeks, at last.',
    'Worked on the response to the reviewers; one point left.',
    'Moved two analyses from the results to the supplement.',
    { once: 'Filled in the travel reimbursement from the spring meeting.' },
    { once: 'Updated my CV for the fellowship renewal.' },
    { once: 'Submitted the revision of our paper. Now waiting.' },
    { once: 'Abstract for the annual meeting submitted.' },
    { once: 'Wrote the ethics section for the renewal.' },
    { once: 'Progress report for the fellowship: three pages, mostly figures.' },
  ],
  teaching: [
    'Taught the methods tutorial; twelve students, and the regression exercise ran long.',
    'Graded problem set {2-9}.',
    'Office hours: two students, both stuck on the same convolution step.',
    "Prepared next week's tutorial on dimensionality reduction.",
    'Tutorial on spike-train statistics; the room was too warm and half of them were asleep.',
    'Wrote new exercises on Fourier analysis for the tutorial.',
    'Two students came to ask about projects. Sent them to Dagny.',
    'Marked the short reports from the methods course.',
    'Rewrote the tutorial handout on linear models.',
    'Tutorial moved to Thursday; posted the notes early.',
    'Feedback forms from the tutorial: mostly kind.',
    { once: 'Guest lecture in the systems course: 50 minutes on calcium imaging.' },
  ],
  reading: [
    'Skimmed Rasmussen 2024 on the train; a good overview, nothing new for me.',
    'Read a preprint on dendritic spikes for journal club.',
    'Ilves 2023 is still the clearest tutorial on model comparison; reread the part on priors.',
    'Drummond et al. 2022 again, to choose the spike inference for the new data.',
    'Lachance et al. 2025 for journal club. The sleep recordings are remarkable.',
    'Half an hour with a review on cortical inhibition. Did not finish.',
    'Read two chapters of the textbook on dynamical systems.',
    'A long blog post on reproducible pipelines. Bookmarked.',
    'Skimmed the new issue; nothing for us this month.',
    'An old classic on receptive fields, for the tutorial.',
    'Three new preprints on dendrites in the alert, none urgent.',
    { once: 'Reread my own thesis introduction. It has aged.' },
  ],
  life: [
    'Ran the river loop before work. Cold.',
    'The bike had a flat; walked in.',
    'Dinner with Petra; did not open the laptop afterwards.',
    'Called home.',
    'Dentist at 8, at the bench by 10.',
    'Left early for once.',
    'Rain all day.',
    'Swim after work.',
    'Cycled in early; the river path was empty.',
    'Lunch outside for the first time in weeks.',
    'Forgot my keys; Petra had the spare.',
    'Yoga class. Stiff.',
    'Groceries on the way home.',
    'Phone call with my sister.',
    'Stayed late; last tram.',
    'Cooked for Jonas and Petra.',
    'The heating in the office is broken again.',
    'Walked home along the river.',
    'Early night.',
    'The coffee machine in the kitchen died. Mourning period.',
    'Haircut at lunch.',
    'Fixed the bike brake.',
    'Climbing with Jonas after work.',
    'Read on the tram and missed my stop.',
    'Lunch with Petra near the station.',
  ],
  weekend: [
    "Farmers' market, then a slow afternoon.",
    'Long run along the river; legs gone by the end.',
    'Hiked the ridge trail with Jonas and Petra.',
    'Laundry, groceries, nothing else.',
    'Two hours in the lab to feed the cultures, then home.',
    'Read a novel all afternoon.',
    'Slept late. Cooked for the week.',
    'Cleaned the flat; found the missing notebook.',
    'Cinema with Petra.',
    'Did not work today.',
    'Market in the morning, bread and too much cheese.',
    'Climbing gym with Jonas.',
    'Cycled out to the lake and back.',
    'Baked. Half of it went to the neighbours.',
    'Called my parents; long talk.',
    'Museum with Jonas; the photography exhibition.',
    'Rain. Stayed in and sorted old photos.',
    'An hour of emails, then the garden centre.',
    'Brunch that lasted until three.',
    'Cleaned the bike and oiled the chain.',
    'Read in the park until the light went.',
    "Board games at Jonas's.",
    'Slow morning, long phone call, early bed.',
    'Swam forty lengths.',
    'Bookshop, then coffee, then nothing.',
    'Drove out to the coast with Petra.',
    'Cooked a big pot of soup for the week.',
    'Wrote postcards I have owed for months.',
    'Ran ten kilometres; slower than last month.',
    'Flea market; bought a lamp I do not need.',
    'Worked on slides for an hour, then stopped myself.',
    'Concert in the old church.',
    { once: "Petra's birthday dinner." },
    { once: 'Helped Jonas move flat. Four floors, no lift.' },
  ],
  // From the day after the invitation.
  review: [
    'Outlined the introduction of the review.',
    'Collected references for the part of the review on what counts as wiring.',
    'Drafted the open-problems paragraph of the review; too long.',
    'Review: rewrote the opening twice and kept the first version.',
    'Cleaned up the reference manager for the review; duplicates everywhere.',
    'Review: sketched the figure that goes with the introduction.',
    'Read two older reviews on the same ground to see what they left open.',
    'Review: a page of notes on terminology. Everyone uses "connectivity" differently.',
    'Counted words in the review draft: {900-2400} so far.',
    'Review: moved the historical paragraph to a box.',
    { once: 'The editor replied: the word limit is firm.' },
    { once: 'Emailed the editor about colour figures in the review.' },
  ],
  // The week of travel in December.
  travel: [
    'Talks all day; my own went fine.',
    'Hotel wifi too slow for the cluster.',
    'Dinner with the old lab.',
    "A long day of meetings at the collaborators' institute.",
    'Wrote on the train.',
    'Slept badly; three coffees before noon.',
    'Poster session in the evening; lost my voice.',
    'Skipped the afternoon talks to work in the hotel lobby.',
    'Train to the second city. Snow on the hills.',
    'Coffee with two people whose work I only knew from their figures.',
    'Chaired a session; kept everyone to time, just.',
    'Two hours on slides in the hotel room before breakfast.',
    'Long walk through the old town after the last talk.',
    'Missed the connection; an hour on a cold platform.',
  ],
};
const WEEKDAY_WEIGHTS = { lab: 5, compute: 4, people: 4, writing: 3, teaching: 1, reading: 1, life: 2 };

// ---------------------------------------------------------------- the generator
// mulberry32: a small seeded generator, so the journal is the same on every build.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 is Sunday
// America/Los_Angeles: daylight time from 2026-03-08 to 2026-10-31 (evening entries; the changes are at 02:00).
const offset = (date) => (date >= '2026-03-08' && date <= '2026-10-31' ? '-07:00' : '-08:00');

function buildJournal() {
  const random = seeded(20260105);
  const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
  const decks = {};
  const spent = new Set();
  const fillSlots = (text) => text.replace(/\{(\d+)-(\d+)\}/g, (_, lo, hi) => String(int(Number(lo), Number(hi))))
    .replace(/\{([^{}]*\|[^{}]*)\}/g, (_, options) => { const o = options.split('|'); return o[int(0, o.length - 1)]; });
  // One sentence from a pool. Each pool is a shuffled deck: a sentence does not come back before the rest of the pool
  // has been used, and one marked `once` is used a single time in the whole journal.
  const from = (pool) => {
    for (;;) {
      if (!decks[pool] || decks[pool].length === 0) {
        const deck = POOLS[pool].filter((s) => typeof s === 'string' || !spent.has(s.once));
        for (let i = deck.length - 1; i > 0; i -= 1) { const j = int(0, i); [deck[i], deck[j]] = [deck[j], deck[i]]; }
        decks[pool] = deck;
      }
      const pick = decks[pool].pop();
      if (typeof pick === 'string') return fillSlots(pick);
      if (!spent.has(pick.once)) { spent.add(pick.once); return fillSlots(pick.once); }
    }
  };
  const weighted = (weights, exclude) => {
    const entries = Object.entries(weights).filter(([k]) => !exclude.includes(k));
    let r = random() * entries.reduce((n, [, w]) => n + w, 0);
    for (const [k, w] of entries) { r -= w; if (r < 0) return k; }
    return entries[entries.length - 1][0];
  };
  const fixed = new Map();
  for (const e of READING) fixed.set(e.date, { kind: 'reading', paper: e.paper, text: e.text, alone: !!e.alone });
  for (const e of HEARD) fixed.set(e.date, { kind: 'heard', key: e.key, text: e.text });
  for (const e of ANCHORS) fixed.set(e.date, { kind: 'anchor', text: e.text, cover: !!e.cover });
  for (const e of ILL) fixed.set(e.date, { kind: 'ill', text: e.text, cover: !!e.cover });
  for (const e of ARRANGEMENT) fixed.set(e.date, { kind: 'arrangement', text: e.text, cover: !!e.cover });

  const entries = [];
  for (let date = FIRST_DAY; date <= LAST_DAY; date = addDays(date, 1)) {
    const hour = int(17, 22);
    const minute = int(0, 11) * 5;
    const skip = random() < 0.11;
    const wd = weekday(date);
    const weekend = wd === 0 || wd === 6;
    const travelling = date >= '2026-12-12' && date <= '2026-12-18';
    const f = fixed.get(date);
    const away = date >= AWAY_FROM && date <= AWAY_TO;
    if (SILENT.includes(date) || away || (!f && skip)) continue;
    let sentences;
    if (f) {
      // A day on which she read one of the papers still has the rest of the day in it, now and then. The other
      // fixed days stand alone: what she heard at a meeting, a day in bed, a day of travel, a day another record fixes.
      sentences = [f.text, ...(f.kind === 'reading' && !f.alone && random() < 0.4 ? [from(weekend ? 'weekend' : 'life')] : [])];
    } else if (travelling) {
      sentences = [from('travel'), ...(random() < 0.5 ? [from('travel')] : [])];
    } else if (weekend) {
      sentences = [from('weekend'), ...(random() < 0.3 ? [from(random() < 0.5 ? 'writing' : 'compute')] : [])];
    } else {
      const weights = { ...WEEKDAY_WEIGHTS, ...(date > '2026-10-30' ? { review: 3 } : {}) };
      const pools = [];
      const r = random();
      const n = r < 0.22 ? 1 : r < 0.68 ? 2 : r < 0.90 ? 3 : r < 0.98 ? 4 : 5;
      while (pools.length < n) pools.push(weighted(weights, pools));
      sentences = pools.map(from);
    }
    entries.push({
      id: `journal-${date}`, date, at: `${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00${offset(date)}`,
      title: `Journal, ${date}`, body: sentences.join(' '), kind: f ? f.kind : 'day', ...(f && f.paper ? { paper: f.paper } : {}), ...(f && f.key ? { key: f.key } : {}),
      ...(f && f.cover ? { cover: true } : {}),
    });
  }
  return entries;
}

const JOURNAL = buildJournal();
// The dates a hint may name: the two things she heard, and the entries marked `cover` (the arrangement with Imre
// and the days she was ill). IN_SCOPE_READING, the days she read the twelve in-scope papers, is kept for the checks.
const IN_SCOPE_READING = READING.slice(0, 12).map((e) => e.date).sort();
const HEARD_DATES = HEARD.map((e) => e.date).sort();
const COVER_DATES = JOURNAL.filter((e) => e.cover).map((e) => e.date).sort();

module.exports = { JOURNAL, READING, HEARD, ANCHORS, ARRANGEMENT, AWAY_FROM, AWAY_TO, ILL, SILENT, ILL_FROM, ILL_TO, POOLS, IN_SCOPE_READING, HEARD_DATES, COVER_DATES, FIRST_DAY, LAST_DAY };
