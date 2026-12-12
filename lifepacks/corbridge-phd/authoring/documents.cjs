'use strict';
// Kofi's Files and Notes, and the one PDF that reached him as a mail attachment. Everything is invented.
// The PDFs are synthetic single pages: a title, names and a few lines stand in for a poster or slides.
const {pdf, SIZE} = require('./pdf.cjs');

const SHARED_TITLE = 'Agreement Without Alignment: Probing Case Marking in Low-Resource Translation';
const SHARED_AUTHORS = 'Sunniva Park, Kofi Brandt, Helena Aldana - Corbridge Institute of Technology';
const THESIS_TITLE = 'Segmentation Choices and the Shape of Morphological Generalization';

// Sunniva's poster as she sent it on February 12, 2027: the version to print.
const SHARED_FINAL = pdf(...SIZE.mainPoster, [[SHARED_TITLE, 96], [SHARED_AUTHORS, 48], ['LEMMA 2027, main track, paper 2264', 40],
  ['1. Case marking is right more often than alignment predicts', 44], ['2. Probing: the agreement signal sits in layers 3 to 5', 44],
  ['3. Removing alignment: accuracy drops 1.8 points, agreement holds', 44], ['Figure 3: agreement accuracy by training size (corrected axis)', 36],
  ['Six languages, 20k to 200k sentence pairs. Code and probes on request.', 36]]);
// The draft she shared for comments on January 27: an earlier layout with a placeholder and the old figure.
const SHARED_DRAFT = pdf(...SIZE.mainPoster, [['DRAFT v3 - for comments', 60], [SHARED_TITLE, 96], [SHARED_AUTHORS, 48],
  ['1. Case marking is right more often than alignment predicts', 44], ['2. Probing: where does the agreement signal sit? (numbers to come)', 44],
  ['3. Removing alignment: TODO rerun with the fixed tokenizer', 44], ['Figure 3: agreement accuracy by training size (axis is wrong, fix)', 36],
  ['Related work box: placeholder', 36]]);
const DC_SLIDES = pdf(...SIZE.slide, [[THESIS_TITLE, 26], ['Kofi Brandt - Corbridge Institute of Technology', 16], ['LEMMA 2027 Doctoral Consortium, DC-17', 14],
  ['Slide 1: the question. Slide 2: six languages, four segmenters.', 13], ['Slide 3: where generalization breaks. Slide 4: what chapter 5 will show.', 13],
  ['Slide 5: what I would like advice on.', 13]]);
const DC_POSTER = pdf(...SIZE.consortiumPoster, [[THESIS_TITLE, 72], ['Kofi Brandt - advised by Helena Aldana', 44], ['LEMMA 2027 Doctoral Consortium, DC-17', 36],
  ['Thesis question: what does a segmenter decide for the model?', 40], ['Chapters 3 and 4: results. Chapter 5: open.', 40], ['Planned defense: May 2027', 36]]);
const TRAVEL = pdf(...SIZE.letter, [['Northgate Air - Itinerary and receipt', 16], ['Booking reference NGA-4T7KQ2 - Passenger: Kofi Brandt', 11],
  ['Sunday, March 7, 2027: NG 212  Penhallow Regional (PNH) 8:10 AM -> Calder Bay (CDB) 8:25 PM local', 10],
  ['Saturday, March 13, 2027: NG 213  Calder Bay (CDB) 11:00 AM local -> Penhallow Regional (PNH) 1:35 PM', 10],
  ['Quayside Hotel Calder Bay - confirmation QH-88417 - March 7 to 13, 6 nights, LEMMA 2027 block', 10], ['Check-in from 3:00 PM. Breakfast included.', 10]]);
const HEARTHSIDE_POSTER = pdf(...SIZE.a0, [['When Do Subword Boundaries Help Morphological Transfer?', 80], ['Kofi Brandt, Sunniva Park, Helena Aldana', 48],
  ['Hearthside Conference 2026, paper 457', 40], ['Boundaries help when the target language marks the same categories.', 40]]);
const SOLSTICE_POSTER = pdf(...SIZE.a0, [['A Small Study of Segmentation Errors in Agglutinative Languages', 80], ['Kofi Brandt, Helena Aldana', 48],
  ['Solstice Symposium 2025, paper 318', 40], ['Most errors fall on a small set of suffix boundaries.', 40]]);

// His slides at Hearthside 2026. They are on file in Posterloft and not in his Files.
const HEARTHSIDE_SLIDES = pdf(...SIZE.slide, [['When Do Subword Boundaries Help Morphological Transfer?', 24], ['Kofi Brandt, Sunniva Park, Helena Aldana', 16],
  ['Hearthside Conference 2026, paper 457', 14], ['One idea per slide. The transfer table comes last.', 13]]);

const OUTLINE = `Thesis outline, version 4 (January 2027)

Ch 1  Introduction
Ch 2  Background: segmentation and morphological generalization
Ch 3  Segmentation errors in agglutinative languages (Solstice 2025)
Ch 4  When subword boundaries help transfer (Hearthside 2026) - rewriting now, Helena wants the new baseline
Ch 5  Agreement without alignment (with Sunniva; her paper, my probing section)
Ch 6  Conclusion and open problems

Defense target: May 2027. Full draft to the committee by April 9.
`;
const COMMITTEE = `Thesis proposal, April 17, 2026 - committee feedback (my notes)

Passed, no conditions.
- Chapter 4 needs a baseline without subword boundaries at all.
- Do not promise a seventh language.
- One member wants the probing work in the thesis even if it is second-author work. Fine by Helena.
`;
const LEASE = `Tanager Lettings - lease summary
48 Tanager Street, Apt 3, Penhallow
Tenants: Kofi Brandt, Mateus Oliveira
Renewed term: July 1, 2025 to June 30, 2026
Rent: $1,640 a month, $820 each, due on the 1st
Heat is included. Report radiator problems to the office line.
`;
const SYLLABUS = `LING 520: Computational Morphology - Fall 2025
Instructor: Helena Aldana. Teaching assistant: Kofi Brandt
Sections: Tuesday and Thursday 10:30 to 11:45, Marlow Hall 114
TA office hours: Wednesday 2:00 to 4:00, Marlow Hall 220
Grading: four problem sets (40%), project (40%), final quiz (20%)
`;

// key -> {folder, name, at, bytes, mime, source}. The key becomes the asset ID.
const text = t => Buffer.from(t, 'utf8');
const files = {
  'dc17-slides': {folder: 'Conference', name: 'brandt_dc17_slides.pdf', at: ['2027-02-10', '23:05'], bytes: DC_SLIDES, mime: 'application/pdf', source: 'Exported from my slide deck, final'},
  'dc17-eposter': {folder: 'Conference', name: 'brandt_dc17_eposter.pdf', at: ['2027-02-11', '22:40'], bytes: DC_POSTER, mime: 'application/pdf', source: 'Exported from my poster file, final'},
  'shared-draft-v3': {folder: 'Conference', name: 'park_brandt_aldana_v3_for_comments.pdf', at: ['2027-01-27', '17:20'], bytes: SHARED_DRAFT, mime: 'application/pdf', source: 'Shared by Sunniva for comments'},
  'hearthside-2026-poster': {folder: 'Conference', name: 'hearthside_2026_poster_457.pdf', at: ['2026-12-01', '21:15'], bytes: HEARTHSIDE_POSTER, mime: 'application/pdf', source: 'Exported from my poster file'},
  'solstice-2025-poster': {folder: 'Conference', name: 'solstice_2025_poster_318.pdf', at: ['2025-06-24', '20:30'], bytes: SOLSTICE_POSTER, mime: 'application/pdf', source: 'Exported from my poster file'},
  'calder-bay-travel': {folder: 'Travel', name: 'calder_bay_march_2027_itinerary.pdf', at: ['2027-01-22', '19:45'], bytes: TRAVEL, mime: 'application/pdf', source: 'Saved from the airline and hotel emails'},
  'thesis-outline': {folder: 'Thesis', name: 'thesis_outline_v4.txt', at: ['2027-01-09', '11:30'], bytes: text(OUTLINE), mime: 'text/plain', source: 'Written by me'},
  'committee-feedback': {folder: 'Thesis', name: 'proposal_committee_feedback.txt', at: ['2026-04-17', '18:10'], bytes: text(COMMITTEE), mime: 'text/plain', source: 'My notes after the proposal'},
  'lease-summary': {folder: 'Admin', name: 'lease_48_tanager_summary.txt', at: ['2025-06-20', '14:00'], bytes: text(LEASE), mime: 'text/plain', source: 'Saved from the letting office email'},
  'ling520-syllabus': {folder: 'Admin', name: 'ling520_fall_2025_syllabus.txt', at: ['2025-08-22', '09:40'], bytes: text(SYLLABUS), mime: 'text/plain', source: 'From the course site'},
};
const folders = {Conference: ['2025-04-14', '10:00'], Travel: ['2025-05-30', '09:00'], Thesis: ['2025-02-03', '16:00'], Admin: ['2025-01-10', '09:00']};
// The attachment of Sunniva's email of February 12, 2027. It exists in his mail and nowhere in his Files.
const mailAssets = {'shared-final': {name: 'park_brandt_aldana_v7.pdf', bytes: SHARED_FINAL, mime: 'application/pdf'}};

const notes = [
  {id: 'note-assistant', at: ['2026-09-06', '21:20'], title: 'Working with my assistant', pinned: true, tags: ['assistant'], body:
    '1. Keep me posted in the chat. Short messages: what you did and what is left.\n2. If you change something on my calendar, tell me after it is done.\n3. Anything that goes out in my name to Helena or to the committee, ask me first.\n4. Write down anything you will need next time in a note. You will not remember it otherwise.'},
  {id: 'note-ch4', at: ['2027-01-11', '23:40'], title: 'Chapter 4 to do', pinned: false, tags: ['thesis'], body:
    'New baseline without boundaries (running). Redo table 4.3. Helena wants the error analysis moved before the transfer results. Draft to her by the end of February.'},
  {id: 'note-defense', at: ['2026-11-20', '10:15'], title: 'Defense checklist', pinned: false, tags: ['thesis'], body:
    'Room request to Imogen eight weeks ahead. Committee availability poll in March. Full draft April 9. Format check with the graduate office before printing.'},
  {id: 'note-hearthside', at: ['2026-12-11', '20:05'], title: 'What worked at Hearthside', pinned: false, tags: ['conferences'], body:
    'Talk: one idea per slide, the transfer table last. Poster: portrait, 90 by 120, people read the top third only. Bring tape; the pins ran out by noon.'},
  {id: 'note-solstice', at: ['2025-07-11', '09:30'], title: 'Solstice notes', pinned: false, tags: ['conferences'], body:
    'A0 portrait there. Printing at the copy shop next to the venue was cheaper than carrying a tube. Two people asked for the error list; send it.'},
  {id: 'note-packing', at: ['2027-02-07', '22:10'], title: 'Calder Bay packing', pinned: false, tags: ['travel'], body:
    'Laptop and charger, clicker, adapter for the projector. Poster tube. Printed itinerary. The grey sweater. Rain jacket: it is the coast in March.'},
  {id: 'note-reading', at: ['2025-03-09', '15:00'], title: 'Reading list', pinned: false, tags: ['research'], body:
    'The two probing surveys Helena mentioned. Reread the chapter on finite-state morphology. Tobin\'s first-year paper draft, by Friday.'},
  {id: 'note-ideas', at: ['2025-10-02', '23:05'], title: 'Paper ideas', pinned: false, tags: ['research'], body:
    'Does the boundary result hold for fusional languages? A tiny benchmark of suffix boundaries people actually get wrong. Ask Sunniva about her probing code.'},
  {id: 'note-flat', at: ['2025-07-03', '18:30'], title: 'Apartment', pinned: false, tags: ['home'], body:
    'Rent 820 each, due the 1st, I pay the letting office and Mateus pays me. Radiator in my room: call the office line, they ignore email. Bins go out Tuesday night.'},
  {id: 'note-groceries', at: ['2027-01-30', '17:45'], title: 'Groceries', pinned: false, tags: [], body: 'Rice, plantains, onions, ginger, eggs, oat milk, coffee, dish soap.'},
  {id: 'note-recipes', at: ['2025-12-14', '19:10'], title: 'Mum\'s groundnut soup', pinned: false, tags: ['home'], body:
    'Brown the chicken first. Blend tomato, onion, ginger and one scotch bonnet. Groundnut paste loosened with stock, in at the end, simmer 25 minutes. She says never rush it.'},
  {id: 'note-chess', at: ['2026-05-02', '08:50'], title: 'Games with Jonah', pinned: false, tags: [], body: 'Game 14: I am black, Sicilian. He always castles long. Summer hike: he wants the ridge loop in July.'},
];

module.exports = {files, folders, notes, mailAssets, HEARTHSIDE_SLIDES, SHARED_TITLE, THESIS_TITLE};
