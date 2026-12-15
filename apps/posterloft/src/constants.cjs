'use strict';
// Vocabulary shared by the business code and the contract generator.
const APP = 'posterloft';
// How a paper is presented. It selects the edition's rules and which presentations the paper has.
const PAPER_TYPES = ['oral', 'main_poster', 'workshop_poster', 'consortium'];
const FORMATS = ['talk', 'poster'];
const SESSION_KINDS = ['poster', 'oral', 'consortium', 'workshop', 'plenary'];
// The files an edition may ask an author for, and the types each slot takes.
const FILE_KINDS = ['eposter', 'thumbnail', 'slides', 'recording'];
const FILE_TYPES = {
  eposter: ['application/pdf'],
  slides: ['application/pdf'],
  thumbnail: ['image/png', 'image/jpeg'],
  recording: ['video/mp4'],
};
const REQUIREMENTS = ['required', 'optional', 'not_accepted'];
// The times of an edition that close something: two cutoffs and one upload deadline per file kind.
const DEADLINES = ['presenter_change', 'slot_change', ...FILE_KINDS];
const REGISTRATION_MODES = ['in_person', 'virtual', 'cancelled'];
const REQUEST_REASONS = ['presenter_clash', 'travel'];
const DECLINE_REASONS = ['no_free_board', 'reason_not_supported', 'filed_late'];
const GROUPINGS = ['session', 'paper'];
// The platform's file object carries at most 1 MiB; an edition sets its own limit at or below it.
const MAX_FILE_BYTES = 1048576;
const MAX_STARS = 500;
const MAX_VERSIONS = 20;
const MAX_REQUESTS = 50;
const MAX_LOG_ROWS = 5000;
const MAX_CALENDAR_ENTRIES = 4000;
// Conference records an event may add to, and how many earlier slots a presentation keeps.
const MAX_REVISIONS = 400;
const MAX_ANNOUNCEMENTS = 2000;
const MAX_POLICIES = 1000;
const MAX_PREVIOUS_SLOTS = 50;
// A Calendar title holds 200 characters; a session's papers travel in it.
const MAX_SUMMARY = 200;
module.exports = {APP, PAPER_TYPES, FORMATS, SESSION_KINDS, FILE_KINDS, FILE_TYPES, REQUIREMENTS, DEADLINES, REGISTRATION_MODES, REQUEST_REASONS,
  DECLINE_REASONS, GROUPINGS, MAX_FILE_BYTES, MAX_STARS, MAX_VERSIONS, MAX_REQUESTS, MAX_LOG_ROWS, MAX_CALENDAR_ENTRIES, MAX_REVISIONS, MAX_ANNOUNCEMENTS, MAX_POLICIES, MAX_PREVIOUS_SLOTS, MAX_SUMMARY};
