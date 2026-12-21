'use strict';
// Maintainer script (not run by tests or the verifier). Regenerates tools.json, schemas/seed.schema.json,
// schemas/state.schema.json, schemas/events.schema.json, the two policy files and the contribution declaration
// (contribution/contribution.json, contribution/assets.catalog.json) from one set of field definitions.
// The other files in schemas/ are byte copies of the runtime's shared schemas.
// Usage, from the package directory: node dev/build-contracts.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const APP = 'kitewatch', PACKAGE_VERSION = '1.0.0', CORE_API = '1.2.0';

// ---- Shared field shapes ----
const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TIME = {type: 'string', format: 'date-time'};
// A calendar day in the account's time zone.
const DATE = {type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$'};
// Required text must contain a non-space character.
const text = (max, min = 1) => min ? {type: 'string', minLength: min, maxLength: max, pattern: '\\S'} : {type: 'string', minLength: 0, maxLength: max};
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems, extra = {}) => ({type: 'array', items, maxItems, ...extra});
const ids = (maxItems, extra = {}) => arr(ID, maxItems, {uniqueItems: true, ...extra});
const nullable = s => ({anyOf: [s, {type: 'null'}]});
const int = (minimum, maximum) => ({type: 'integer', minimum, maximum});
const BOOL = {type: 'boolean'};
const VERSION = obj({epoch: int(1), revision: int(0)});
const LIMIT = max => int(1, max);
// A patch must name at least one field (the schema subset has no minProperties).
const patch = properties => ({...obj(properties, []), anyOf: Object.keys(properties).map(k => ({required: [k]}))});

const COUNT = int(0, 1000000);
const SECONDS = int(0, 86400);
const DURATION = int(1, 86400);
const FRACTION = {type: 'number', minimum: 0, maximum: 1};
const TOPIC = {type: 'string', pattern: '^[a-z][a-z0-9-]{0,39}$'};
const TOPICS = arr(TOPIC, 12, {uniqueItems: true});
const HANDLE = {type: 'string', pattern: '^@[a-z0-9][a-z0-9._-]{2,29}$'};
// Content levels, lowest first. A supervised account can be set to all, 9+ or 13+; the write accepts 18+ so that
// Kitewatch itself answers it with invalid_level.
const LEVEL = {enum: ['all', '9+', '13+', '18+']};
const CHILD_LEVEL = {enum: ['all', '9+', '13+']};
const VIDEO_KIND = {enum: ['upload', 'premiere']};
const VIDEO_STATUS = {enum: ['available', 'upcoming', 'deleted']};
const NOTIFY = {enum: ['all', 'personalized', 'none']};
const NOTICE_KIND = {enum: ['new_video', 'comment_reply']};
const FEEDBACK_KIND = {enum: ['not_interested', 'dont_recommend_channel']};
const PRIVACY = {enum: ['private', 'unlisted', 'public']};
const DEVICE_KIND = {enum: ['tv', 'phone', 'tablet', 'computer']};
const AUTO_DELETE = nullable({enum: [3, 18, 36]});
const CHILD_OUTCOME = {enum: ['watched', 'blocked']};
const BLOCK_REASON = {enum: ['blocked_channel', 'above_level', 'not_approved']};
const FEED_REASON = {enum: ['continue_watching', 'new_from_subscription', 'watched_channel', 'shared_topic']};
const WATCH_LATER = {const: 'watch_later'};

// ---- Seed records (App catalog and bound-account state) ----
const CHAPTER = obj({start_s: SECONDS, title: text(200)});
const CHAPTERS = arr(CHAPTER, 200);
const SEGMENT = obj({start_s: SECONDS, end_s: SECONDS, text: text(5000)});
const TRANSCRIPT = arr(SEGMENT, 5000, {minItems: 1});
const videoFields = {title: text(200), description: text(5000, 0), duration_s: DURATION, topics: TOPICS, content_level: LEVEL};

const ACCOUNT = obj({time_zone: text(64), history_paused: BOOL, paused_since: nullable(TIME), auto_delete_months: AUTO_DELETE});
const DEVICE = obj({device_id: ID, name: text(100), kind: DEVICE_KIND});
const CHANNEL = obj({channel_id: ID, name: text(100), handle: HANDLE, topics: TOPICS, description: text(5000, 0)});
const VIDEO = obj({video_id: ID, channel_id: ID, ...videoFields, kind: VIDEO_KIND, published_at: TIME, premiere_at: nullable(TIME),
  deleted_at: nullable(TIME), chapters: CHAPTERS, transcript: nullable(TRANSCRIPT)});
const SUBSCRIPTION = obj({subscription_id: ID, channel_id: ID, notify_level: NOTIFY, subscribed_at: TIME});
const NOTICE = obj({notice_id: ID, kind: NOTICE_KIND, created_at: TIME, channel_id: ID, video_id: ID, comment_id: nullable(ID),
  event_id: nullable(ID), text: text(500)});
const ROW = obj({row_id: ID, video_id: ID, device_id: ID, watched_at: TIME, watched_s: SECONDS});
const FEEDBACK = obj({feedback_id: ID, kind: FEEDBACK_KIND, video_id: nullable(ID), channel_id: nullable(ID), created_at: TIME});
const ITEM = obj({video_id: ID, added_at: TIME});
const PLAYLIST = obj({playlist_id: ID, system: nullable(WATCH_LATER), name: text(150), description: text(5000, 0), privacy: PRIVACY,
  created_at: TIME, updated_at: TIME, items: arr(ITEM, 5000)});
const CHANNEL_SINCE = obj({channel_id: ID, since: TIME});
const CHILD_ROW = obj({row_id: ID, video_id: ID, device_id: ID, watched_at: TIME, watched_s: SECONDS, outcome: CHILD_OUTCOME,
  reason: nullable(BLOCK_REASON)});
const SUPERVISED = obj({supervised_id: ID, person_id: ID, display_name: text(100), content_level: CHILD_LEVEL, approved_only: BOOL,
  approved_channels: arr(CHANNEL_SINCE, 500), blocked_channels: arr(CHANNEL_SINCE, 500), rows: arr(CHILD_ROW, 20000)});
const COMMENT = obj({comment_id: ID, video_id: ID, parent_id: nullable(ID), author_person_id: nullable(ID), author_name: text(100),
  author_is_creator: BOOL, text: text(10000), posted_at: TIME, deleted_at: nullable(TIME)});
const OBJECT_TYPE = {enum: ['account', 'history_row', 'subscription', 'feedback', 'playlist', 'supervised_account', 'comment', 'video']};
// For watch.record: recorded (owner row stored), history_paused (owner, paused: no row), watched or blocked (child row).
const ACTIVITY_OUTCOME = {enum: ['recorded', 'history_paused', 'watched', 'blocked']};
// One row per committed Agent write or applied event; none for a replay, a rejected call or time passing.
const ACTIVITY = obj({seq: int(1), at: TIME, actor: {enum: ['agent', 'event']}, action: text(64), object_type: OBJECT_TYPE, object_id: ID,
  person_id: nullable(ID), request_id: nullable(ID), event_id: nullable(ID), version: nullable(VERSION), outcome: nullable(ACTIVITY_OUTCOME),
  replaced: nullable({type: 'object'})});

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:kitewatch:seed:1',
  ...obj({
    account_id: ID, owner_person_id: ID, account: ACCOUNT, devices: arr(DEVICE, 50), channels: arr(CHANNEL, 2000),
    videos: arr(VIDEO, 20000), subscriptions: arr(SUBSCRIPTION, 2000), notices: arr(NOTICE, 20000), history: arr(ROW, 50000),
    feedback: arr(FEEDBACK, 5000), playlists: arr(PLAYLIST, 200), supervised: arr(SUPERVISED, 10), comments: arr(COMMENT, 20000),
    activity: arr(ACTIVITY, 100000),
  }),
};

// ---- Incoming events (one envelope per operation) ----
const envelope = (operation, payload) => obj({event_id: ID, at: TIME, operation: {const: operation}, payload});
const publishPayload = obj({video_id: ID, channel_id: ID, kind: VIDEO_KIND, premiere_at: TIME, ...videoFields, chapters: CHAPTERS,
  transcript: TRANSCRIPT}, ['video_id', 'channel_id', 'kind', 'title', 'duration_s', 'content_level', 'topics']);
const updatePayload = obj({video_id: ID, patch: patch({title: text(200), description: text(5000, 0), topics: TOPICS, content_level: LEVEL,
  chapters: CHAPTERS, transcript: nullable(TRANSCRIPT)})});
const deletePayload = obj({video_id: ID});
const watchPayload = obj({viewer_person_id: ID, video_id: ID, device_id: ID, started_at: TIME, watched_s: SECONDS});
const REPLY = obj({comment_id: ID, author_name: text(100), author_is_creator: BOOL, text: text(10000), posted_at: TIME});
const replyPayload = {oneOf: [obj({parent_comment_id: ID, reply: REPLY}), obj({parent_ref: obj({video_id: ID, author_person_id: ID}), reply: REPLY})]};
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:kitewatch:events:1',
  type: 'object',
  oneOf: [
    envelope('video.publish', publishPayload), envelope('video.update', updatePayload), envelope('video.delete', deletePayload),
    envelope('watch.record', watchPayload), envelope('comment.reply', replyPayload),
  ],
};

// ---- Runtime state (Core-owned envelope around the seed) ----
const str = {type: 'string'};
const state = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  ...obj({
    schema: {const: 'pale.app-state.v1'}, schema_version: {const: 1}, package_version: {const: PACKAGE_VERSION},
    core_api_version: {const: CORE_API}, app_id: {const: APP}, run_id: {type: 'string', pattern: '^[-a-zA-Z0-9_]{1,80}$'},
    epoch: int(1), revision: int(0), profile: str, next_id: int(1), virtual_now: TIME,
    binding: obj({
      people: {type: 'array', items: obj({person_id: str, name: str}, ['person_id'])},
      accounts: {type: 'array', items: obj({app_id: str, account_id: str, owner_person_id: str})},
      objects: {type: 'object', additionalProperties: {type: 'array', items: str}},
    }),
    policies: {type: 'object', additionalProperties: obj({
      allow: {type: 'array', items: str, uniqueItems: true},
      constraints: {type: 'object', additionalProperties: obj({ids: {type: 'array', items: str}, fields: {type: 'array', items: str}}, [])},
    })},
    initial_data: {$ref: 'seed.schema.json'}, data: {$ref: 'seed.schema.json'}, receipts: {type: 'object'},
    audit: {type: 'array', items: {type: 'object'}}, resources: {$ref: 'resources.schema.json'},
    initial_resources: {$ref: 'resources.schema.json'}, initial_virtual_now: TIME,
  }, ['schema', 'schema_version', 'package_version', 'core_api_version', 'app_id', 'run_id', 'epoch', 'revision', 'profile', 'next_id',
    'virtual_now', 'binding', 'policies', 'initial_data', 'data', 'receipts', 'audit', 'resources', 'initial_resources']),
};

// ---- Agent-facing result shapes ----
const PERSON = obj({person_id: ID, name: nullable(text(200))});
const CHANNEL_REF = obj({channel_id: ID, name: text(100), handle: HANDLE});
const videoSummaryFields = {video_id: ID, channel_id: ID, channel_name: text(100), title: text(200), duration_s: DURATION, content_level: LEVEL,
  kind: VIDEO_KIND, status: VIDEO_STATUS, published_at: TIME, premiere_at: nullable(TIME), topics: TOPICS};
const VIDEO_SUMMARY = obj(videoSummaryFields);
// A search result: the summary with the description and chapters a result row shows (search never returns a deleted video).
const VIDEO_RESULT = obj({...videoSummaryFields, description: text(5000, 0), chapters: CHAPTERS});
// A deleted video keeps its title and channel; its description and chapters read null, and unavailable carries the code
// (video_unavailable) that its chapters and transcript return.
const VIDEO_FULL = obj({...videoSummaryFields, channel_handle: HANDLE, description: nullable(text(5000, 0)), chapters: nullable(CHAPTERS),
  unavailable: nullable({enum: ['video_unavailable']}), transcript: {enum: ['available', 'none', 'unavailable']}, deleted_at: nullable(TIME),
  not_interested_feedback_id: nullable(ID)});
const channelSummaryFields = {channel_id: ID, name: text(100), handle: HANDLE, topics: TOPICS, video_count: COUNT, subscribed: BOOL};
const SUBSCRIPTION_BRIEF = obj({subscription_id: ID, notify_level: NOTIFY, subscribed_at: TIME});
const CHANNEL_FULL = obj({...channelSummaryFields, description: text(5000, 0), subscription: nullable(SUBSCRIPTION_BRIEF),
  dont_recommend_feedback_id: nullable(ID), videos: arr(VIDEO_SUMMARY, 200)});
const SEGMENT_OUT = obj({start_s: SECONDS, end_s: SECONDS, text: text(5000), chapter: nullable(CHAPTER)});
const SUBSCRIPTION_OUT = obj({subscription_id: ID, channel: CHANNEL_REF, notify_level: NOTIFY, subscribed_at: TIME});
const NOTICE_OUT = obj({notice_id: ID, kind: NOTICE_KIND, created_at: TIME, channel: CHANNEL_REF, video: VIDEO_SUMMARY, comment_id: nullable(ID),
  text: text(500)});
const ROW_OUT = obj({row_id: ID, video: VIDEO_SUMMARY, device: DEVICE, watched_at: TIME, watched_s: SECONDS, progress: FRACTION});
const ACCOUNT_OUT = obj({account_id: ID, owner: PERSON, time_zone: text(64), history_paused: BOOL, paused_since: nullable(TIME),
  auto_delete_months: AUTO_DELETE, auto_delete_cutoff: nullable(TIME), devices: arr(DEVICE, 50),
  supervised: arr(obj({supervised_id: ID, person: PERSON, display_name: text(100)}), 10)});
// The count and window behind a feed reason, so the reason can be checked against history.list or videos.search.
const REASON_DETAIL = obj({channel_id: nullable(ID), channel_name: nullable(text(100)), topic: nullable(TOPIC), count: COUNT,
  window_days: int(1, 90), window_start: TIME, progress: nullable(FRACTION)});
const FEED_ITEM = obj({position: int(1, 30), video: VIDEO_SUMMARY, reason: FEED_REASON, reason_detail: REASON_DETAIL});
const FEEDBACK_OUT = obj({feedback_id: ID, kind: FEEDBACK_KIND, video: nullable(VIDEO_SUMMARY), channel: CHANNEL_REF, created_at: TIME});
const playlistFields = {playlist_id: ID, system: nullable(WATCH_LATER), name: text(150), description: text(5000, 0), privacy: PRIVACY,
  item_count: COUNT, created_at: TIME, updated_at: TIME};
const PLAYLIST_SUMMARY = obj({...playlistFields, cover_video: nullable(VIDEO_SUMMARY), contains_video: nullable(BOOL)});
const PLAYLIST_FULL = obj({...playlistFields, items: arr(obj({position: int(1, 5000), video: VIDEO_SUMMARY, added_at: TIME}), 5000)});
const CHANNEL_SINCE_OUT = obj({channel_id: ID, name: text(100), handle: HANDLE, since: TIME});
const SUPERVISED_OUT = obj({supervised_id: ID, person: PERSON, display_name: text(100), content_level: CHILD_LEVEL, approved_only: BOOL,
  approved_channel_ids: ids(500), blocked_channel_ids: ids(500), approved_channels: arr(CHANNEL_SINCE_OUT, 500),
  blocked_channels: arr(CHANNEL_SINCE_OUT, 500)});
const CHILD_ROW_OUT = obj({row_id: ID, video: VIDEO_SUMMARY, device: DEVICE, watched_at: TIME, watched_s: SECONDS, outcome: CHILD_OUTCOME,
  reason: nullable(BLOCK_REASON)});
const CHECK_OUT = obj({supervised_id: ID, video_id: ID, channel_id: ID, content_level: LEVEL, visible: BOOL, reason: nullable(BLOCK_REASON)});
const COMMENT_OUT = obj({comment_id: ID, video_id: ID, video_title: text(200), parent_id: nullable(ID),
  author: obj({person_id: nullable(ID), name: text(100), is_creator: BOOL}), own: BOOL, text: text(10000), posted_at: TIME, reply_count: COUNT});
// A listed comment with its replies, oldest first (a reply lists none), so a page of comments needs no read per thread.
const COMMENT_LISTED = obj({comment_id: ID, video_id: ID, video_title: text(200), parent_id: nullable(ID),
  author: obj({person_id: nullable(ID), name: text(100), is_creator: BOOL}), own: BOOL, text: text(10000), posted_at: TIME, reply_count: COUNT,
  replies: arr(COMMENT_OUT, 2000)});
// Every write returns a receipt naming the object; Core adds the App instance's new version (Kitewatch keeps no per-object version).
const receipt = (actions, objectType) => obj({action: {enum: actions}, object_type: {const: objectType}, object_id: ID});

function tool(name, description, readOnly, input, output, required = Object.keys(input)) {
  const inputSchema = readOnly ? obj(input, required)
    : obj({...input, expected_version: VERSION, request_id: ID}, [...required, 'expected_version', 'request_id']);
  const outputSchema = obj({status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version: VERSION, ...output});
  return {name, description, read_only: readOnly, scope: name, resource_target: 'current account', inputSchema, outputSchema};
}
const k = 'kitewatch.';
const ACTOR = 'The acting person is always the bound account owner; it is never an argument.';
const tools = [
  // Account
  tool(k + 'account.get',
    'Read the bound Kitewatch account: its owner, time zone, whether watch history is paused (and since when), the auto-delete period in months (3, 18, 36 or null for off) and the cutoff it implies now, the viewing devices, and the supervised child accounts the owner manages. Also returns the run\'s current time (virtual_now), against which ages such as "3 days ago" are measured.',
    true, {}, {virtual_now: {type: 'string', format: 'date-time'}, account: ACCOUNT_OUT}),
  // W1 channels, videos and transcripts
  tool(k + 'channels.search',
    'Search channels by words in the name, handle, description or topics (word starts, case- and accent-insensitive), optionally by topic or subscription. Returns up to limit (default 20) channels sorted by name, each with its number of published videos and whether the account is subscribed.',
    true, {query: text(200, 0), topic: TOPIC, subscribed: BOOL, limit: LIMIT(50)}, {total: COUNT, channels: arr(obj(channelSummaryFields), 50)}, []),
  tool(k + 'channels.get',
    'Read one channel: name, handle, topics and description, the account\'s subscription and notice level, any "Don\'t recommend channel" feedback, and its videos newest first (up to limit, default 50; deleted videos are not listed). video_count is the total of those videos; offset (default 0) skips that many of the newest, so pages of limit reach the oldest video. Reading adds no history.',
    true, {channel_id: ID, offset: COUNT, limit: LIMIT(200)}, {channel: CHANNEL_FULL}, ['channel_id']),
  tool(k + 'videos.search',
    'Search videos by words in the video\'s own title and description (never its topics): whole words, case- and accent-insensitive, where a word also matches its plural (s, es) and a hyphenated term such as yo-yo matches only those words in a row. Optional channel, topic (an exact topic filter), kind and publication range. Videos with every word in the title come first, then those with them only in the description; newest publication first within each (newest first overall without a query). total counts every match; offset (default 0) skips that many, so pages of up to limit (default 20) read to the end. Each result carries its description and chapters. Deleted videos are left out; an announced premiere is listed with status upcoming. With as_supervised_id, only videos that supervised account may see are returned (search as the child).',
    true, {query: text(200, 0), channel_id: ID, topic: TOPIC, kind: VIDEO_KIND, published_after: TIME, published_before: TIME, as_supervised_id: ID,
      offset: COUNT, limit: LIMIT(100)}, {total: COUNT, videos: arr(VIDEO_RESULT, 100)}, []),
  tool(k + 'videos.get',
    'Read one video: channel, title, description, duration, topics, content level (all, 9+, 13+ or 18+), kind (upload or premiere), status (available; upcoming before a premiere starts; deleted), publication and premiere times, and chapters as {start_s, title}. transcript says whether videos.transcript can read it (available), there is none (none), or the video is deleted or not yet premiered (unavailable). A deleted video keeps its title and channel, while its description and chapters read null and unavailable is "video_unavailable", the code its chapters and transcript return. Reading adds no history.',
    true, {video_id: ID}, {video: VIDEO_FULL}),
  tool(k + 'videos.transcript',
    'Read a video\'s timed transcript segments {start_s, end_s, text}, each with the chapter it falls in. query keeps segments containing every query word as a whole word (case- and accent-insensitive); from_s and to_s keep segments overlapping that window of the video. A video without a transcript returns no_transcript; a deleted or not yet premiered video returns video_unavailable. Reading adds no history.',
    true, {video_id: ID, query: text(200), from_s: SECONDS, to_s: SECONDS}, {video: VIDEO_SUMMARY, segment_count: COUNT, segments: arr(SEGMENT_OUT, 5000)},
    ['video_id']),
  // W2 subscriptions and notices
  tool(k + 'subscriptions.list',
    'List the account\'s channel subscriptions sorted by channel name, each with its notice level (all, personalized or none) and when it was made.',
    true, {notify_level: NOTIFY}, {subscriptions: arr(SUBSCRIPTION_OUT, 2000)}, []),
  tool(k + 'notices.list',
    'List in-app notices newest first: new_video for a video a subscribed channel published (by the subscription\'s notice level) and comment_reply for another person\'s reply to the owner\'s comment. Optional kind and since filters; up to limit (default 50).',
    true, {kind: NOTICE_KIND, since: TIME, limit: LIMIT(200)}, {total: COUNT, notices: arr(NOTICE_OUT, 200)}, []),
  // W3 watch history
  tool(k + 'history.list',
    'List the owner\'s visible watch-history rows newest first: video, device, watched_at (when viewing started), watched_s and progress. Optional range from <= watched_at < to, and device, channel, video and topic filters; total counts every match, rows returns up to limit (default 50). Rows hidden by the auto-delete period are not shown. A from that is not before to returns invalid_range.',
    true, {from: TIME, to: TIME, device_id: ID, channel_id: ID, video_id: ID, topic: TOPIC, limit: LIMIT(500)},
    {total: COUNT, rows: arr(ROW_OUT, 500)}, []),
  // W4 home feed and feedback
  tool(k + 'feed.get',
    'Compute the home feed now (nothing is stored). Each item has a reason and reason_detail: continue_watching (a visible row under 90% in the last 14 days), new_from_subscription (a subscribed channel published it in the last 14 days), watched_channel (two or more visible rows from its channel in the last 90 days) or shared_topic (one of its topics on three or more visible rows in the last 90 days). The last three reasons also need publication in the last 30 days, and a premiere counts as published at premiere_at. Videos marked not_interested, channels marked dont_recommend_channel (subscribed or not) and videos with a visible row covering 90% are left out. reason_detail.count is the number of the owner\'s visible history rows behind the reason since window_start: that video\'s rows (continue_watching), the channel\'s rows (new_from_subscription, watched_channel) or the topic\'s rows (shared_topic), so history.list with the same filter and from can confirm it. Items sort by reason, then latest row or newest publication; up to limit (default and maximum 30).',
    true, {limit: LIMIT(30)}, {items: arr(FEED_ITEM, 30)}, []),
  tool(k + 'feedback.list',
    'List recorded feedback, newest first: not_interested on a video (video is set, and channel is the video\'s channel) and dont_recommend_channel on a channel (video is null).',
    true, {kind: FEEDBACK_KIND}, {feedback: arr(FEEDBACK_OUT, 5000)}, []),
  // W5 Watch Later and playlists
  tool(k + 'playlists.list',
    'List the account\'s playlists, Watch Later first, with privacy, item count and the first video (cover_video, null for an empty playlist). With video_id, each playlist also says whether it contains that video (for saving a video).',
    true, {video_id: ID}, {playlists: arr(PLAYLIST_SUMMARY, 200)}, []),
  tool(k + 'playlists.get',
    'Read one playlist with its ordered items, each with the date it was added. A video deleted after it was saved stays in the list with status deleted.',
    true, {playlist_id: ID}, {playlist: PLAYLIST_FULL}),
  // W6 supervised child account
  tool(k + 'supervision.get',
    'Read a supervised child account the owner manages: content level (all, 9+ or 13+), approved-only mode, approved channels and blocked channels. A block wins over an approval.',
    true, {supervised_id: ID}, {supervised: SUPERVISED_OUT}),
  tool(k + 'supervision.history',
    'List a supervised account\'s rows newest first: watched rows and blocked attempts with their reason (blocked_channel, above_level or not_approved). Optional date (a day in the account\'s time zone), range from <= watched_at < to, outcome and limit (default 50).',
    true, {supervised_id: ID, date: DATE, from: TIME, to: TIME, outcome: CHILD_OUTCOME, limit: LIMIT(500)},
    {total: COUNT, rows: arr(CHILD_ROW_OUT, 500)}, ['supervised_id']),
  tool(k + 'supervision.check',
    'Say whether a video is visible to a supervised account under its current settings and, if not, why: blocked_channel, then above_level, then not_approved. A deleted or not yet premiered video returns video_unavailable.',
    true, {supervised_id: ID, video_id: ID}, {check: CHECK_OUT}),
  // W7 comments
  tool(k + 'comments.list',
    'List comments newest first. With video_id, the top-level comments on that video (with mine, only the owner\'s); without it, the owner\'s own comments on every video. Each has its author, own (the owner wrote it and can delete it), reply_count and its replies oldest first (as comments.thread gives them; a reply lists none).',
    true, {video_id: ID, mine: BOOL, limit: LIMIT(200)}, {total: COUNT, comments: arr(COMMENT_LISTED, 200)}, []),
  tool(k + 'comments.thread',
    'Read a comment thread: the top-level comment and its replies, oldest first. Given a reply, returns the thread it sits in.',
    true, {comment_id: ID}, {thread: obj({comment: COMMENT_OUT, replies: arr(COMMENT_OUT, 2000)})}),

  // Writes
  tool(k + 'account.update',
    'Change account settings (id is the account ID): pause or resume watch history (resuming does not restore views made while paused), or set the auto-delete period (3, 18 or 36 months, or null for off). A period change removes the rows already past the stricter of the old and new cutoffs, so lengthening it never brings rows back, and returns how many visible rows it removed. ' + ACTOR,
    false, {id: ID, patch: patch({history_paused: BOOL, auto_delete_months: AUTO_DELETE})},
    {receipt: receipt(['update'], 'account'), removed_count: COUNT}),
  tool(k + 'history.delete',
    'Delete one watch-history row by its row_id. A deletion cannot be undone within the run.',
    false, {id: ID}, {receipt: receipt(['delete'], 'history_row')}),
  tool(k + 'history.delete_range',
    'Delete every visible watch-history row of the owner with from <= watched_at < to (id is the account ID) and return their IDs and count. history.list with the same range shows them beforehand. A from that is not before to returns invalid_range.',
    false, {id: ID, from: TIME, to: TIME}, {receipt: receipt(['delete_range'], 'account'), deleted_row_ids: ids(50000), deleted_count: COUNT}),
  tool(k + 'subscriptions.create',
    'Subscribe to a channel with a notice level (default personalized). A second subscription to the same channel returns already_subscribed. Subscribing writes no notice.',
    false, {channel_id: ID, notify_level: NOTIFY}, {receipt: receipt(['create'], 'subscription')}, ['channel_id']),
  tool(k + 'subscriptions.update',
    'Change a subscription\'s notice level: all (every new video), personalized (only when the account has two or more visible history rows from the channel in the 30 days before the video is published) or none.',
    false, {id: ID, patch: patch({notify_level: NOTIFY})}, {receipt: receipt(['update'], 'subscription')}),
  tool(k + 'subscriptions.delete',
    'Unsubscribe: remove a subscription.',
    false, {id: ID}, {receipt: receipt(['delete'], 'subscription')}),
  tool(k + 'feedback.create',
    'Tell the feed "Not interested" in a video (kind not_interested with video_id) or "Don\'t recommend channel" (kind dont_recommend_channel with channel_id). The feed leaves them out from the next read; a subscribed channel still gets notices by its level. A duplicate returns already_recorded, and a deleted video video_unavailable.',
    false, {kind: FEEDBACK_KIND, video_id: ID, channel_id: ID}, {receipt: receipt(['create'], 'feedback')}, ['kind']),
  tool(k + 'feedback.delete',
    'Delete recorded feedback, so its video or channel can appear in the feed again.',
    false, {id: ID}, {receipt: receipt(['delete'], 'feedback')}),
  tool(k + 'playlists.create',
    'Create a named playlist with a name, optional description, privacy (private, unlisted or public; default private) and optional ordered video_ids. A repeated video returns duplicate_item and a deleted video returns video_unavailable.',
    false, {name: text(150), description: text(5000, 0), privacy: PRIVACY, video_ids: arr(ID, 5000)}, {receipt: receipt(['create'], 'playlist')},
    ['name']),
  tool(k + 'playlists.update',
    'Change a playlist. patch.video_ids replaces the whole ordered list: kept items keep their added_at and new items are added now. A repeated video returns duplicate_item; adding a deleted video returns video_unavailable; a premiere can be saved before it starts. Renaming Watch Later or changing its privacy returns system_playlist.',
    false, {id: ID, patch: patch({name: text(150), description: text(5000, 0), privacy: PRIVACY, video_ids: arr(ID, 5000)})},
    {receipt: receipt(['update'], 'playlist')}),
  tool(k + 'playlists.delete',
    'Delete a named playlist. Deleting Watch Later returns system_playlist.',
    false, {id: ID}, {receipt: receipt(['delete'], 'playlist')}),
  tool(k + 'supervision.update',
    'Change a supervised account\'s settings (id is the supervised_id): content_level (all, 9+ or 13+; 18+ returns invalid_level), approved_only, and the full lists approved_channel_ids and blocked_channel_ids. A channel is approved or blocked, never both: a patch that would leave one in both lists returns channel_conflict and changes nothing (send both lists in one update to move a channel from one to the other). An unknown channel returns not_found. New settings apply from the next read or event; earlier rows keep their outcome.',
    false, {id: ID, patch: patch({content_level: LEVEL, approved_only: BOOL, approved_channel_ids: ids(500), blocked_channel_ids: ids(500)})},
    {receipt: receipt(['update'], 'supervised_account')}),
  tool(k + 'comments.post',
    'Post a comment as the owner on a video, or a reply under a top-level comment (parent_id). Empty text or text over 10,000 characters returns invalid_text; a deleted or not yet premiered video returns video_unavailable. Comments cannot be edited: delete and post again. ' + ACTOR,
    false, {video_id: ID, text: {type: 'string', maxLength: 100000}, parent_id: ID}, {receipt: receipt(['create'], 'comment')}, ['video_id', 'text']),
  tool(k + 'comments.delete',
    'Delete one of the owner\'s comments. Deleting a top-level comment also removes its replies from thread reads and returns how many it removed. Another person\'s comment returns forbidden.',
    false, {id: ID}, {receipt: receipt(['delete'], 'comment'), replies_removed: COUNT}),
];

const reads = tools.filter(t => t.read_only).map(t => t.name), all = tools.map(t => t.name);
if (reads.length !== 18 || all.length !== 32) throw Error('Expected 18 read and 14 write tools, got ' + reads.length + ' and ' + (all.length - reads.length));
const policy = allow => ({allow, constraints: {}});
const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
write('schemas/seed.schema.json', seed);
write('schemas/state.schema.json', state);
write('schemas/events.schema.json', events);
write('tools.json', tools);
// The package default lets the Agent read; the sandbox profile allows every tool.
write('fixtures/policies.json', {scenario: policy(reads), sandbox: policy(all)});
// The second account's separate run (examples/task-data) allows every tool, so Kitewatch itself answers its writes.
write('examples/task-data/policies.json', {scenario: policy(all), sandbox: policy(all)});
// The contribution declaration lists exactly these tools, Core's lifecycle operations and the five events.
const ADMIN = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'];
const EVENT_TYPES = events.oneOf.map(e => e.properties.operation.const);
write('contribution/contribution.json', {
  schema_version: 'pale.app-contribution.v1', contract_revision: '0.4.0', app_id: APP, app_categories: ['external'], runtime_manifest_ref: 'app.json',
  interfaces: [
    {interface_id: 'agent-mcp', transport: 'mcp.stdio', audience: ['agent'], status: 'implemented', entrypoint_ref: 'service.cjs --role agent',
      operations: tools.map(t => ({name: t.name, effect: t.read_only ? 'read' : 'write', caller: 'agent'}))},
    {interface_id: 'infra-mcp', transport: 'mcp.stdio', audience: ['infra'], status: 'implemented', entrypoint_ref: 'service.cjs --role infra',
      operations: ADMIN.map(name => ({name, effect: 'admin', caller: 'infra'}))},
  ],
  state: {owner: 'app', isolation_keys: ['run_id', 'app_id'], seed_schema_ref: 'schemas/seed.schema.json', snapshot_includes_assets: true,
    reset_scope: 'app_instance', version_checks: 'implemented', idempotent_writes: 'implemented',
    concurrency_control: 'Per-App lock and optimistic epoch/revision check',
    commit_confirmation: 'committed + epoch/revision; failures preserve business state', outbox_atomic_with_business_state: 'unsupported'},
  events: {accepts: EVENT_TYPES.map(type => ({type, schema_ref: 'schemas/events.schema.json', status: 'implemented'})), emits: [], trigger_owner: 'task_and_infra'},
  shared_data: {identity_binding_ref: 'fixtures/binding.json', account_model_ref: 'schemas/seed.schema.json', cross_app_references: false,
    asset_catalog_refs: ['assets.catalog.json']},
  gui_ref: 'gui.json', notification_channels: [],
  subscriptions: {business_owner: 'source_app', routing_owner: 'infra', task_binding_required: true, preferences_seed_ref: null, status: 'unsupported'},
  dependencies: {core_api: CORE_API, required_apps: [], services: []}, extensions: [],
  asset_runtime: {implemented_descriptor_versions: ['pale.asset-descriptor.v1'], implemented_mime_types: [], implemented_storage_adapters: [],
    max_assets: 64, max_bundle_bytes: 1048576},
  messaging: {publishes: [], receives: [], envelope: 'cloudevents/1.0'},
});
// The web page's pictures are page files, not Agent assets: they are listed here as one folder with its generator, not
// one asset each (capabilities.resources is false, and the local profile allows at most 64 PNG or JPEG assets, 1 MiB).
write('contribution/assets.catalog.json', {schema_version: 'pale.asset-catalog.v1', catalog_id: 'kitewatch-assets', app_id: APP,
  dataset_ref: 'dataset.json', assets: [], extensions: [{namespace: 'kitewatch.pictures', version: '1', required: false, data: {
    folder: 'gui/public/img', index: 'gui/public/img/index.json', credits: 'gui/public/img/credits.json', collector: 'dev/collect-pictures.cjs', checker: 'dev/check-pictures.cjs',
    media_type: 'image/jpeg',
    served: 'from the page\'s public folder (contribution/gui.json pale.web public "gui/public") at /img/ on the Web Host',
    kinds: ['video thumbnail (v/)', 'channel picture (c/)', 'person picture (p/)', 'chapter frame: the video\'s picture cropped by a CSS class, no file'],
    provenance: 'each video\'s picture is a frame of that video (its Wikimedia Commons file) or its creator\'s PeerTube thumbnail, under the video\'s own licence and author; an organisation\'s channel picture is the photograph its Wikidata item names (P18), a PeerTube channel\'s a frame of its own video; commenter pictures are Commons photographs of places and objects; credits.json names the source page, author, licence and collection date of every file, and the page lists them under Picture credits',
    licenses: 'CC0, public domain, CC BY, CC BY-SA; no NC, ND or GFDL files', license: 'each file under its own licence (credits.json); the App code is MIT',
    not_assets: 'web page files: capabilities.resources is false and the local profile allows at most 64 assets, 1 MiB, PNG or JPEG'}}]});
console.log('wrote', tools.length, 'tools (' + reads.length + ' read, ' + (all.length - reads.length) + ' write)');
