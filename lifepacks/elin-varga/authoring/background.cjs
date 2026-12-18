'use strict';
// Records that make Elin's Notes and Files look lived in. None of them bears on the screening: they say nothing
// about how anatomy and activity are matched, about held-out tests, or about what goes in which list.
// authoring/check.cjs checks that. Everything here is invented.

const NOTES = [
  {
    id: 'note-reading-queue', at: '2026-11-28T21:10:00-08:00', title: 'Reading queue (not for the review)', tags: ['reading'],
    body: [
      'Ilves 2023, the Bayesian model comparison tutorial: for the stats group.',
      'Drummond et al. 2022: read before choosing the spike inference for the new dataset.',
      'Rasmussen 2024: skim.',
      'Lachance et al. 2025: presented at journal club in February. My notes are in the lab wiki.',
    ].join('\n'),
  },
  {
    id: 'note-editor-questions', at: '2026-12-12T08:40:00-08:00', title: 'Questions for the editor', tags: ['review'],
    body: [
      'Word limit for the whole review, and does the Section 3 table count towards it?',
      'Can the list of papers I left out go in a supplement?',
      'Is the March 1 deadline firm?',
    ].join('\n'),
  },
  {
    id: 'note-workshop-talk', at: '2027-01-05T22:30:00-08:00', title: 'Workshop talk, outline', tags: ['conference'],
    body: [
      '12 minutes plus questions.',
      '1. Why studies that relate wiring to activity are hard to compare with each other.',
      '2. Two example studies. Pick them after the Section 3 table is done.',
      '3. What a common benchmark could look like.',
      'Slides: reuse the figure from the lab retreat.',
    ].join('\n'),
  },
];

const FOLDERS = [
  { id: 'folder-review', name: 'Review - wiring and activity', at: '2026-10-30T11:00:00-07:00' },
  { id: 'folder-workshop', name: 'Workshop January 2027', at: '2026-12-20T18:20:00-08:00' },
];

// The review outline is written in build.cjs from story.cjs; these are the other files.
const FILES = {
  'editor-invitation': {
    folder: 'folder-review', name: 'Invitation from the editor.txt', at: '2026-10-30T11:00:00-07:00', source: 'Saved from email',
    text: [
      'Dear Dr Varga,',
      '',
      'On behalf of the editors of Annals of Circuit Neuroscience, I would like to invite you to write a review on how neural wiring relates to neural activity.',
      '',
      'Reviews run to 8,000 words. We encourage one summary table of the primary studies, with a short note on how each was selected.',
      'Manuscripts are due on March 1, 2027.',
      '',
      'With best wishes,',
      'Marguerite Oyelowo-Lindt',
      'Reviews Editor',
      '',
    ].join('\n'),
  },
  'workshop-schedule': {
    folder: 'folder-workshop', name: 'Workshop schedule.txt', at: '2026-12-20T18:20:00-08:00', source: 'Saved from the workshop website',
    text: [
      'Circuits and Connectomes Workshop, January 9 to 14, 2027',
      '',
      'Travel: outbound Friday January 8, 08:55. Return Thursday January 14, 19:40.',
      '',
      'Sunday January 10',
      '  09:00  Session 2: reconstruction at scale',
      '  12:10  Break',
      '  12:25  Session 3: from structure to function (E. Varga speaks at 12:40)',
      '  14:00  Posters',
      '',
      'Monday January 11 to Wednesday January 13',
      '  Sessions 4 to 9, working groups in the afternoons',
      '',
      'Thursday January 14',
      '  09:00  Closing session',
      '',
    ].join('\n'),
  },
};

module.exports = { NOTES, FOLDERS, FILES };
