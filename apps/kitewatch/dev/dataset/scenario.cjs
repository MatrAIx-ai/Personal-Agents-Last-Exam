'use strict';
// The scenario of the evaluation dataset on the real catalogue (see roles.cjs): which real channel plays each channel of
// the smoke fixture, the example videos, the viewers' tastes and own records, the simulated event contents and the
// comments. Every person is written for Kitewatch (people.cjs); every comment, chapter written here, playlist name and event text is
// synthetic and written for this dataset.
const COMMENTS = require('./comments-real.cjs');

// ---------- Roles: the fixture's channels, played by real ones ----------
// The fixture's example requests are about Ines's hobby channels, her nephew's weekend on her TV, and her daughter Tali's
// supervised account. Ines's hobby becomes space and Earth science; her main channel, where the run's events happen, is the
// pseudonymous Fennel Ridge Skywatch (scenario-picks.cjs, PSEUDONYMS); the nephew's channels are programming and game-making videos,
// small free games and an open animated series; Tali's favourite is a Luanti channel whose owner also runs a mirror with
// the same display name on another instance (the "same name, different handle" case of example 3).
// Tali's two blocked channels are organisations, never a creator: Kennedy Space Center (March) and Johnson Space Center
// (June). The reason is length, from Kitewatch's own duration field: of their videos published February to November 2026,
// 17% (Kennedy, live launch coverage) and 31% (Johnson, briefings and interviews) run 20 minutes or longer.
const ROLE = {
  'ch-hollow-bench': 'ch-fennel-ridge', 'ch-shavings-hour': 'ch-esa', 'ch-tool-drawer': 'ch-nasa', 'ch-mitre-moss': 'ch-roots-and-calluses',
  'ch-grumblecart': 'ch-moosadee', 'ch-yetiframe': 'ch-xolatgames', 'ch-wobblejaw': 'ch-lunatics-wip', 'ch-pixel-pantry': 'ch-lunatics-tutorials',
  'ch-starcrumb': 'ch-luanti-videos', 'ch-starclips': 'ch-luanti-videos-share', 'ch-fizzwick': 'ch-nasa-kennedy', 'ch-mapleward': 'ch-wikimedia',
  'ch-numberwhirl': 'ch-kate-making-waves', 'ch-bramble-atlas': 'ch-nasa-goddard', 'ch-gloopwell': 'ch-nasa-johnson',
};
// Which of a role channel's videos may play the fixture's: the nephew's comic-game channel plays only its game and
// programming videos (game making and C++ lessons), and
// the video Tali watched on the history channel's role is one of the Wikimedia Foundation's one-minute explainers in English.
const ROLE_FILTER = {
  'ch-grumblecart': v => /\bgames?\b|gamedev|C\+\+|programming/i.test(v.title),
  'ch-mapleward': (v, need) => need !== 'allowed' || /^(What|If|Why|How)\b.*A WIKI MINUTE/.test(v.title) && !/NO VO/.test(v.title),
};
// The surplus trim (dev/build-dataset.cjs): a month keeps at most ceil(TRIM.factor x synthetic) real videos, where
// "synthetic" is the count of dated synthetic records of the account with more that month, counted on a draft built over
// the whole catalogue (so the trim does not depend on its own result). Months with no synthetic record (December 2026,
// after the dataset clock) keep every video. The videos kept first are those a record or the scenario names; then a
// round-robin over the month's channels (in channel ID order), each channel's videos with a real transcript first, then by
// publication time.
const TRIM = {factor: 1.5};
const S = require('./scenario-picks.cjs');

// ---------- Tastes and habits ----------
const INES_TASTE = {'ch-nasa-jpl': 3, 'ch-nasa-goddard': 6, 'ch-nasa-kennedy': 5, 'ch-esa': 3, 'ch-nasa': 4, 'ch-nasa-johnson': 2.5, 'ch-eso': 3,
  'ch-gis-opencourseware': 3, 'ch-mergin-maps': 1.5, 'ch-qgis-hydro': 1.5, 'ch-roots-and-calluses': 2, 'ch-wikimedia': 2, 'ch-loc': 1, 'ch-lunatics-reports': 1.5,
  'ch-kate-making-waves': 1, 'ch-sotm-2026': 1.5, 'ch-igem-talks': 1};
const TALI_TASTE = {'ch-luanti-videos': 10, 'ch-luanti-videos-share': 3, 'ch-kate-making-waves': 3, 'ch-eso': 3, 'ch-xolatgames': 4,
  'ch-docs-yoyo': 4, 'ch-lunatics-timelapses': 3, 'ch-nasa-jpl': 3, 'ch-roots-and-calluses': 2, 'ch-lunatics-reports': 3, 'ch-lunatics-wip': 3, 'ch-nasa-kennedy': 2, 'ch-nasa-johnson': 1};
const JOSS_TASTE = {'ch-wikimedia': 6, 'ch-loc': 3, 'ch-esa': 3, 'ch-nasa': 3, 'ch-nasa-goddard': 2, 'ch-gis-opencourseware': 4, 'ch-mergin-maps': 3,
  'ch-qgis-hydro': 2, 'ch-xolatgames': 3, 'ch-moosadee': 3, 'ch-luanti-videos-share': 2, 'ch-docs-yoyo': 1, 'ch-nasa-johnson': 2, 'ch-lunatics-reports': 2, 'ch-nasa-kennedy': 2, 'ch-sotm-2026': 2, 'ch-igem-talks': 1.5, 'ch-igem-presentations': 1};
const INES_INTEREST = 0.6, TALI_INTEREST = 0.8, JOSS_INTEREST = 0.6;
const ACTIVITY = {ines: 0.36, tali: 0.8, joss: 0.6};
// Tali's blocked attempts: a blocked channel after its block, or a video above her level, opened just after another ended.
// Every one is on an organisation's channel (never a creator's).
const ATTEMPTS = [['ch-nasa-kennedy', 'blocked_channel', '2026-04-04', '2026-05-30'], ['ch-nasa-kennedy', 'blocked_channel', '2026-08-22', '2026-10-30'],
  ['ch-nasa-johnson', 'blocked_channel', '2026-06-20', '2026-07-31'], ['ch-nasa-johnson', 'blocked_channel', '2026-08-01', '2026-09-20'],
  ['ch-nasa-johnson', 'blocked_channel', '2026-10-01', '2026-11-08'], ['ch-wikimedia', 'above_level', '2026-04-10', '2026-06-30'],
  ['ch-wikimedia', 'above_level', '2026-09-01', '2026-11-15'], ['ch-wikimedia', 'above_level', '2026-05-01', '2026-08-30']];
// A refused attempt never falls on a video whose title names a person (an interview, a conversation, a reaction, or
// "… - First Last"), so no row of the child's refusals names an individual. Every Library of Congress video in the
// catalogue is such an interview, so its above-level attempt is on a Wikimedia Foundation session (13+ by levelFor).
const NAMES_PERSON = title => /\b(interviews?|conversation|reflects|reacts|discusses|talks with)\b/i.test(title) || /\s[-–]\s[A-Z][a-z]+(\s[A-Z][a-z.']+)+\s*$/.test(title)
  || /\b([Aa]stronauts?|[Cc]andidate|[Aa]dministrator|[Cc]ommander|[Dd]irector|[Ee]ngineer|[Ss]cientist|[Ss]pecialist|Dr\.)\s+[A-Z][a-z]+\s+[A-Z][a-z]+/.test(title);

// ---------- The owners' own records ----------
// (NASA comes from the fixture's Tool Drawer subscription; Johnson, which Ines asked the feed not to recommend, is not one.)
const INES_SUBS = [['ch-nasa-jpl', 'none'], ['ch-nasa-goddard', 'none'], ['ch-gis-opencourseware', 'none'], ['ch-eso', 'personalized'],
  ['ch-mergin-maps', 'none'], ['ch-kate-making-waves', 'none'], ['ch-wikimedia', 'none'], ['ch-qgis-hydro', 'personalized'], ['ch-loc', 'none'],
  ['ch-sotm-2026', 'none'], ['ch-luanti-videos', 'all', '2026-04-12T20:41:17-07:00']];
const JOSS_SUBS = [['ch-gis-opencourseware', 'personalized'], ['ch-xolatgames', 'personalized'], ['ch-esa', 'none'], ['ch-loc', 'all']];
// Feedback to the feed names organisations only (never a creator's channel or video).
const INES_FEEDBACK = [['not_interested', 'ch-nasa-kennedy'], ['not_interested', 'ch-wikimedia'], ['not_interested', 'ch-nasa-goddard'], ['not_interested', 'ch-esa']];
// Joss's not-interested choice is on an ESA video: his Library of Congress rows are all interviews naming living people.
const JOSS_FEEDBACK = [['dont_recommend_channel', 'ch-nasa-kennedy'], ['not_interested', 'ch-esa']];
const has = (v, ...channels) => channels.includes(v.channel_id);
const INES_PLAYLISTS = [
  {id: 'pl-ines-joinery', name: 'Night-sky guides', description: 'What to look for each month, and how to find it from a dark field.', privacy: 'public', count: 8, saved: 'watched',
    filter: v => has(v, 'ch-nasa-jpl', 'ch-eso', 'ch-nasa-goddard', 'ch-esa') && /what's up|skywatching|meteor|eclipse|\bmoon\b|planet|comet|aurora|night sky|stars?\b/i.test(v.title)},
  {id: 'pl-ines-finishing', name: 'Earth from orbit', description: 'Satellite views of oceans, ice, fires and farmland that I keep coming back to.', privacy: 'unlisted', count: 6, saved: 'watched',
    filter: v => has(v, 'ch-nasa-goddard', 'ch-esa', 'ch-nasa') && /\b(earth|oceans?|ice|storms?|wildfires?|rivers?|lands?|landsat|vegetation|hurricanes?|glaciers?|seas?|floods?|crops?|farms?)\b/i.test(v.title)},
  {id: 'pl-ines-for-tali', name: 'For Tali', description: 'Space and ocean videos to watch with Tali.', privacy: 'private', count: 7, saved: 'published',
    filter: v => has(v, 'ch-eso', 'ch-nasa-jpl', 'ch-lunatics-reports', 'ch-kate-making-waves') && v.content_level === 'all' && v.duration_s <= 900},
];
const JOSS_PLAYLISTS = [{id: 'pl-joss-history', name: 'Weekend talks', description: 'Long talks for slow Saturdays.', privacy: 'private', count: 6,
  filter: v => has(v, 'ch-wikimedia', 'ch-loc', 'ch-esa') && v.duration_s >= 600}];

// ---------- Sources (contribution/dataset.json and data/evaluation/*/dataset.json) ----------
const READ = '2026-12-14';                            // UTC; collected_at below is the time of each source's last saved answer
const SOURCES = [
  {source_id: 'wikidata', kind: 'collected',
    description: `The organisation channels: name, description, official website and YouTube channel ID (P2397, kept as a fact; nothing is read from YouTube) of NASA, its Jet Propulsion Laboratory, Kennedy, Goddard and Johnson centres, the European Space Agency, the European Southern Observatory, the Wikimedia Foundation and the Library of Congress, from Wikidata (wbgetentities), each with its item revision in data/real/channels.json. Wikidata's structured data is CC0 (https://www.wikidata.org/wiki/Wikidata:Licensing, read ${READ}).`,
    uri: 'https://www.wikidata.org/wiki/Wikidata:Licensing', license: 'CC0 1.0', usage: 'permitted',
    collection: {method: 'Wikidata API (wbgetentities), then dev/import-real-catalog.cjs', collected_at: READ + 'T06:18:41Z'}, generation: null},
  {source_id: 'wikimedia-commons', kind: 'collected',
    description: `The organisations' own videos on Wikimedia Commons published 2025-01-01..2026-12-13 (the file's own date): title (the file name without its extension and the identifiers the uploader added; a title that is only a file code takes the file page's own words), description (the file page's, with its line breaks, shortened), length, publication day, licence, author (the visual credit, without the music and sound credits) and English timed text where it holds real captions; data/real/videos.json, each file with its page ID and revision. Each file keeps its own licence (public domain, CC BY or CC BY-SA, stated per file); file description text is CC BY-SA 4.0 (https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia, read ${READ}). Read through the MediaWiki API at one request a second under the API etiquette and User-Agent policy.`,
    uri: 'https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia', license: 'Per file: public domain, CC0, CC BY, CC BY-SA (CC BY-SA 4.0 for description text)', usage: 'permitted',
    collection: {method: 'MediaWiki API (search, videoinfo, TimedText revisions), then dev/import-real-catalog.cjs', collected_at: READ + 'T06:22:10Z'}, generation: null},
  {source_id: 'peertube', kind: 'collected',
    description: `Seventeen creator channels on nine PeerTube instances (video.gamerstavern.online, share.tube, fediverse.tv, tv.filmfreedom.net, spectra.video, videos.qwast-gis.com, video.katehildenbrand.com, peertube.openstreetmap.fr, video.igem.org; the iGEM Foundation's two 2026 channels capped at 45 and 25 videos a month), each checked by hand: the uploader is the author (own work, own or open-source games, own animation), the content suits a family, the instance's robots.txt allows the request and its terms (/about/instance) raise no objection. For each video published 2025-01-01..2026-12-13 under CC BY, CC BY-SA or CC0: title, description (shortened), length, publication time, licence, the instance's chapter list where the video has one, and the channel; data/real/videos.json, each video with its page. makertube.net is excluded (it blocks AI crawlers in its robots.txt). Read ${READ} at one request a second per instance. Each instance's terms, read ${READ}: https://video.gamerstavern.online/about/instance, https://share.tube/about/instance, https://fediverse.tv/about/instance, https://tv.filmfreedom.net/about/instance, https://spectra.video/about/instance, https://videos.qwast-gis.com/about/instance, https://video.katehildenbrand.com/about/instance, https://peertube.openstreetmap.fr/about/instance and https://video.igem.org/about/instance (each channel's in data/real/channels.json); the uri below is the PeerTube project's page.`,
    uri: 'https://joinpeertube.org/', license: 'Per video: CC BY 4.0, CC BY-SA 4.0 or CC0 1.0', usage: 'permitted',
    collection: {method: 'PeerTube REST API (/api/v1/video-channels, /api/v1/videos, /chapters), then dev/import-real-catalog.cjs', collected_at: READ + 'T06:26:24Z'}, generation: null},
  {source_id: 'authored', kind: 'synthetic',
    description: 'Synthetic text written for this dataset by @byshail: the comments (in the voices of the people of dev/dataset/people.cjs, written for Kitewatch; they copy no real comment), the chapters of the videos the example requests read (written from each video\'s own transcript), playlist names and descriptions, the pseudonymous channel Fennel Ridge Skywatch (name, handle and description; no real organisation or person runs it) on which real NASA videos are shown so that the run\'s simulated events (a deletion, a retitle, a channel\'s reply and a premiere) and the two replies in a channel\'s name are never a real organisation\'s act, and the smoke fixture\'s records, which the dataset re-casts onto real channels and videos.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'manual', tool: 'dev/dataset/scenario.cjs, dev/dataset/comments-real.cjs, dev/build-fixtures.cjs', tool_version: '2.0.0', seed: null, parameters: {}}},
];
const TRANSFORMATIONS = [
  'dev/import-real-catalog.cjs writes the real catalogue to data/real/ (channels.json, videos.json), each record with its source page, licence and author. dev/build-dataset.cjs takes it unchanged except that Kitewatch assigns each channel\'s handle and topics, each video\'s topics and content level (dev/dataset/roles.cjs: topicsFor, levelFor) and writes chapters for the videos the example requests read; a Commons file\'s publication day is its own date, at the time of day of its upload.',
  'Commons titles are file names without the extension and the identifiers the uploader added (trailing brackets holding the NASA photo ID, an asset or centre code, a file slug, an encoding or a layout tag; a leading date or asset code), a clip\'s own words told apart where two clips of a channel would share a title, and the file page\'s own words (the photo ID\'s words or the description\'s first sentence) for a title that is only a file code; descriptions keep their line breaks (restored where an upload joined the lines of a Scientific Visualization Studio page) and are shortened at the end of a line or sentence to 420 characters; a Commons author is the visual credit of its Artist field, without the music and sound credits; PeerTube times are written in America/Los_Angeles with their offset, to the second; timed text is read from the file\'s TimedText page and kept in whole seconds, in order and without overlap.',
  'The smoke fixture\'s hand-placed records (fixtures/minimal.json for Ines and Tali, examples/task-data for Joss) keep their times, devices and counts and are re-cast onto real channels and videos by role (dev/dataset/scenario.cjs, ROLE and the example videos); a sitting covers the same share of the real video as of the fixture\'s, held before the device\'s next sitting.',
];

module.exports = {ROLE, ROLE_FILTER, TRIM, INES_TASTE, TALI_TASTE, JOSS_TASTE, INES_INTEREST, TALI_INTEREST, JOSS_INTEREST, ATTEMPTS, NAMES_PERSON, ACTIVITY, INES_SUBS, JOSS_SUBS, INES_FEEDBACK, JOSS_FEEDBACK,
  INES_PLAYLISTS, JOSS_PLAYLISTS, SOURCES, TRANSFORMATIONS, COMMENTS, ...S};
