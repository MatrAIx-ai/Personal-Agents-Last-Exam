'use strict';
// The real videos that play the fixture's named videos, the chapters written for the example videos, the pseudonymous
// channel of the run's events, the simulated event contents, and the fixture comments rewritten for their new videos
// (dev/dataset/scenario.cjs uses them).

// Example request 2 asks where the three videos saved to Watch Later this week explain meteors (transcript search for the
// whole word "meteors"): JPL's November 2026 "What's Up" has a chapter named for its meteor showers, the October 2026
// episode explains the Orionids in its transcript under a chapter that does not say "meteors", and Goddard's Artemis II
// impact-flash video mentions meteors once, in passing.
const A = 'vid-c202766198', B = 'vid-c200755577', C = 'vid-c201411995';
const PIN = {
  'vid-hb-0377': A, 'vid-sh-0219': B, 'vid-td-0093': C,
  'vid-hb-0371': 'vid-c200088376',  // Goddard, OSIRIS-APEX and Apophis (shown on the pseudonymous channel): in Watch Later, deleted by the run's first event (simulated)
  'vid-hb-0362': 'vid-c199803252',  // JPL, What's Up September 2026: Ines watched it on Sunday evening and commented
  'vid-sh-0214': 'vid-c197033609',  // Goddard, Vine by Vine (Landsat): Ines's question and the channel's answer
  'vid-sh-0216': 'vid-c175626853',  // Goddard, At Land's Edge (Landsat): the second video of her Landsat playlist
};
// Kept unwatched for the example requests: the subscribed channel's new video and a gaming video for the feed (example
// 1), and the same-name channel's video that Tali opens after the setup (example 3).
const RESERVED = ['vid-p-p3v7bxTWXTXsmwUteM5WYV', 'vid-p-pJBw9FQvwHRmgcML5qDi7i', 'vid-p-qnZchruYzsbzkH6QTw2m2J'];
const KEEP_TRANSCRIPTS = [A, B, C];
// Chapters written from each video's own transcript (synthetic: these videos are mixed in chapters).
const CHAPTERS = {
  [A]: [{start_s: 0, title: 'November at a glance'}, {start_s: 8, title: 'Taurid and Leonid meteor showers'}, {start_s: 71, title: 'Mars and Jupiter side by side'},
    {start_s: 113, title: 'Voyager 1 reaches one light-day'}, {start_s: 156, title: 'The November supermoon'}, {start_s: 193, title: 'Moon phases for November'}],
  [B]: [{start_s: 0, title: 'October at a glance'}, {start_s: 9, title: 'Saturn at opposition'}, {start_s: 30, title: 'A ten-sided wave at Saturn\'s south pole'},
    {start_s: 61, title: 'The Orionids'}, {start_s: 99, title: 'The Moon meets the Pleiades'}, {start_s: 140, title: 'Moon phases for October'}],
};
// The pseudonymous channel of the run's events (the reviewer's request of 2026-12-14). A deletion, retitle, reply or
// premiere that never happened is never shown as a real organisation's act: every event of the run, and the two replies
// "by the channel" carried over from the fixture, belong to this channel, which no real organisation or person runs. It
// plays the fixture's Hollow Bench Workshop (Ines's personalized subscription). Its videos are real NASA works (public
// domain), chosen from these channels as the fixture's Hollow Bench videos were, and shown on the pseudonymous channel;
// each keeps its real title, description, length and date, and credits.json and data/real/videos.json name its real
// author and page. The channel record is synthetic; its videos are mixed, with channel_id named.
const PSEUDONYMS = {
  'ch-fennel-ridge': {name: 'Fennel Ridge Skywatch', handle: '@fennelridgeskywatch', topics: ['space', 'skywatching'], level: 'all',
    description: 'Monthly sky guides and space-mission videos from NASA, shared with credit to their makers.',
    plays: 'ch-hollow-bench', from: ['ch-nasa-jpl', 'ch-nasa-goddard', 'ch-nasa'],
    // Besides the videos that play the fixture's Hollow Bench videos: the video the run's retitle acts on (example 2's
    // third video), the video under which the second fixture reply in a channel's name sits, and the run's premiere.
    also: ['vid-td-0093', 'vid-sh-0214'], picture: 'VLT Auxiliary Telescope watches the Milky Way'},
};
// The run's events. Their contents are simulated, and all of them act on the pseudonymous channel's videos: the deletion,
// the retitle, the reply and the premiere (the README lists them, and the coverage report labels them synthetic).
const EVENTS = {
  premiere: {video_id: 'vid-c204119242'}, // NASA JPL's What's Up December 2026 (published 2026-11-30), shown on the pseudonymous channel and announced there as a premiere on 2026-11-27
  retitle: {title: 'Artemis II Crew Sees Impact Flashes on the Moon\'s Far Side',
    chapters: [{start_s: 0, title: 'The crew sees flashes'}, {start_s: 59, title: 'What causes impact flashes'}]},
  twinVideo: 'vid-p-qnZchruYzsbzkH6QTw2m2J', // Luanti Videos on share.tube, which Tali's approved list does not name
  reply: 'Thanks for watching! The December supermoon is covered in next month\'s episode, which premieres on November 30.',
  question: 'Will the December supermoon look as big as this one?',
};
// The fixture's playlists keep their IDs and items, with names that fit their new videos.
const PLAYLIST_TEXT = {
  'pl-ines-shop-techniques': {name: 'Worth another look', description: 'Videos to watch again before I try something myself: in the garden or out with the binoculars.'},
  'pl-ines-kitchen-table': {name: 'Landsat stories', description: 'Landsat and water: vineyards, coasts and farm fields.'},
};
// The fixture's comments, rewritten for the videos that now carry them (same IDs, authors and times). Two of them are the
// channel's replies (cm-hb-8803, cm-sh-4415): their videos are on the pseudonymous channel, so they speak in its name and
// in no real channel's; the README lists them with the simulated events.
const FIXTURE_COMMENTS = {
  'cm-hb-8801': 'Giving my eyes the full half hour to adjust made all the difference. I counted four Taurids from the back steps before the clouds came in.',
  'cm-hb-8802': 'Is the Mars and Jupiter pairing visible from the southern hemisphere too?',
  'cm-hb-8803': 'Thanks for asking! It depends on where you are, so a sky chart set to your own location is the best guide.',
  'cm-sh-4410': 'How often does Landsat pass over the same vineyard? Is it often enough to see a single watering?',
  'cm-sh-4415': 'Thanks for the question! The Landsat mission pages list how often each place is imaged.',
  'cm-hb-8790': 'Following the Teapot\'s steam toward the middle of the Milky Way is a tip I\'m saving for next summer.',
};

module.exports = {PIN, RESERVED, KEEP_TRANSCRIPTS, CHAPTERS, PSEUDONYMS, EVENTS, PLAYLIST_TEXT, FIXTURE_COMMENTS, EXAMPLE: {A, B, C}};
