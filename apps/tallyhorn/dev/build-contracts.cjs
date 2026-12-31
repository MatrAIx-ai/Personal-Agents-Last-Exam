'use strict';
// Maintainer script (not run by tests or the verifier). Regenerates tools.json, schemas/seed.schema.json,
// schemas/state.schema.json, schemas/events.schema.json, the policy files and the contribution declaration
// (contribution/contribution.json, contribution/assets.catalog.json) from one set of field definitions.
// The other files in schemas/ are byte copies of the runtime's shared schemas.
// Usage, from the package directory: node dev/build-contracts.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const APP = 'tallyhorn', PACKAGE_VERSION = '1.0.0', CORE_API = '1.2.0';

// ---- Shared field shapes ----
const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
// Fantasy team IDs are ft-<slug>; a team's weekly lineup is lu-<slug>-wNN (for example lu-alder-street-w07).
const FT_ID = {type: 'string', pattern: '^ft-[a-z0-9]+(-[a-z0-9]+)*$'};
const LINEUP_ID = {type: 'string', pattern: '^lu-[a-z0-9]+(-[a-z0-9]+)*-w\\d{2}$'};
const TIME = {type: 'string', format: 'date-time'};
const DATE = {type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$'};
// Game clock: minutes and seconds left in the period (12-minute quarters, 5-minute overtimes).
const CLOCK = {type: 'string', pattern: '^(?:[0-9]|1[01]):[0-5]\\d$|^12:00$'};
const text = (max, min = 1) => min ? {type: 'string', minLength: min, maxLength: max, pattern: '\\S'} : {type: 'string', minLength: 0, maxLength: max};
const obj = (properties, required = Object.keys(properties)) => ({type: 'object', properties, required, additionalProperties: false});
const arr = (items, maxItems, extra = {}) => ({type: 'array', items, maxItems, ...extra});
const ids = (maxItems, extra = {}) => arr(ID, maxItems, {uniqueItems: true, ...extra});
const nullable = s => ({anyOf: [s, {type: 'null'}]});
const int = (minimum, maximum) => ({type: 'integer', minimum, maximum});
const num = (minimum, maximum) => ({type: 'number', minimum, maximum});
const bool = {type: 'boolean'};
const VERSION = obj({epoch: int(1), revision: int(0)});
const LIMIT = max => int(1, max);
// A patch must name at least one field (the schema subset has no minProperties).
const patch = properties => ({...obj(properties, []), anyOf: Object.keys(properties).map(k => ({required: [k]}))});

const COUNT = int(0, 1000000);
const PERIOD = int(1, 10);
const SCORE = obj({home: int(0, 300), away: int(0, 300)});
const POSITION = {enum: ['G', 'F', 'C']};
const POSITIONS = arr(POSITION, 3, {minItems: 1, uniqueItems: true});
const INJURY_STATUS = {enum: ['active', 'questionable', 'doubtful', 'out']};
const REGION_KIND = {enum: ['domestic', 'international']};
const CHANNEL_KIND = {enum: ['national', 'regional', 'league_pass']};
const FEED_KIND = {enum: ['home', 'away', 'national']};
const GAME_STATUS = {enum: ['scheduled', 'in_progress', 'final', 'postponed', 'rescheduled']};
const UPDATE_KIND = {enum: ['start', 'score', 'final', 'postpone', 'schedule']};
const BLACKOUT = {enum: ['national_exclusive', 'in_market']};
const ALERT_KIND = {enum: ['game_start', 'close_game', 'game_final']};
const MARGIN = int(1, 30);
const NOTICE_KIND = {enum: ['game_start', 'close_game', 'game_final', 'injury', 'schedule_change', 'trade_offer', 'trade_response', 'waiver_result']};
const SLOT_NAMES = ['G1', 'G2', 'F1', 'F2', 'C', 'UTIL1', 'UTIL2'];
const SLOT = {enum: SLOT_NAMES};
const WEEK = int(1, 30);
const WEEK_STATUS = {enum: ['upcoming', 'current', 'complete']};
const FANTASY_STATUS = {enum: ['rostered', 'waivers', 'free_agent']};
const MOVE_VIA = {enum: ['draft', 'free_agent', 'waivers', 'trade']};
const CLAIM_STATUS = {enum: ['pending', 'won', 'lost', 'invalid', 'cancelled']};
const CLAIM_REASON = {enum: ['player_taken', 'drop_not_on_roster', 'drop_locked', 'roster_full']};
const STORED_OFFER_STATUS = {enum: ['pending', 'completed', 'rejected', 'cancelled', 'failed']};
// Shown to the Agent: a pending offer whose expires_at has passed reads expired.
const OFFER_STATUS = {enum: ['pending', 'expired', 'completed', 'rejected', 'cancelled', 'failed']};
const OFFER_FAILURE = {enum: ['not_on_roster', 'player_locked', 'roster_full']};
// Why a notice's trade failed or claim was not won.
const NOTICE_REASON = {enum: ['not_on_roster', 'player_locked', 'roster_full', 'player_taken', 'drop_not_on_roster', 'drop_locked']};
const NOTICE_OUTCOME = {enum: ['accepted', 'rejected', 'failed', 'won', 'lost', 'invalid']};
const POINTS_VALUE = num(-10, 10);
const FANTASY_POINTS = num(-100, 1000);
// A week's points: a team's or one starter's total over the week's games.
const WEEK_POINTS = num(-500, 5000);
const AVERAGE = num(-100, 1000);
const APP_ERRORS = ['not_found', 'not_started', 'invalid_time_zone', 'duplicate_alert', 'not_on_roster', 'ineligible_slot', 'invalid_lineup',
  'player_locked', 'week_closed', 'roster_full', 'player_unavailable', 'duplicate_claim', 'not_pending', 'offer_expired', 'forbidden'];

// ---- Box scores ----
const STAT_FIELDS = {minutes: int(0, 70), points: int(0, 120), rebounds: int(0, 50), assists: int(0, 40), steals: int(0, 20), blocks: int(0, 20),
  turnovers: int(0, 20), fg_made: int(0, 50), fg_attempted: int(0, 70), three_made: int(0, 30), three_attempted: int(0, 40),
  ft_made: int(0, 40), ft_attempted: int(0, 50)};
const LINE = obj({player_id: ID, ...STAT_FIELDS});
// A final's score by period (the four quarters, then each overtime), read from the game's records: see GAME_FIELDS.
const PERIOD_POINTS = arr(int(0, 99), 10, {minItems: 4});
const LINE_SCORE = obj({home: PERIOD_POINTS, away: PERIOD_POINTS});
const BOX = obj({home: arr(LINE, 20, {minItems: 1}), away: arr(LINE, 20, {minItems: 1})});
// In a seed a line may also be written compactly, as the player ID and the thirteen stats in STAT_FIELDS order
// (src/compact.cjs); the App reads both forms the same and always answers with the object form.
const SEED_LINE = {anyOf: [LINE, arr({anyOf: [ID, int(0, 120)]}, 14, {minItems: 14})]};
const SEED_BOX = obj({home: arr(SEED_LINE, 20, {minItems: 1}), away: arr(SEED_LINE, 20, {minItems: 1})});
const FEED = obj({channel_id: ID, feed: FEED_KIND, exclusive: bool});
const POINTS_TABLE = obj({points: POINTS_VALUE, rebounds: POINTS_VALUE, assists: POINTS_VALUE, steals: POINTS_VALUE, blocks: POINTS_VALUE,
  turnovers: POINTS_VALUE, three_made: POINTS_VALUE});
const SLOTS = obj(Object.fromEntries(SLOT_NAMES.map(s => [s, nullable(ID)])));

// ---- Seed records (league catalog and bound-account state) ----
const LEAGUE = obj({league_id: ID, name: text(200), time_zone: text(64), current_season_id: ID});
const SEASON = obj({season_id: ID, name: text(50), starts_on: DATE, ends_on: DATE});
// A dated league event (the draft, free agency, the Summer League, training camps, the NBA Cup rounds ...), with the public
// page it comes from.
const LEAGUE_DATE_KIND = {enum: ['draft_lottery', 'draft', 'free_agency', 'summer_league', 'schedule_release', 'hall_of_fame', 'media_day', 'training_camp',
  'preseason', 'opening_night', 'cup', 'trade_deadline', 'all_star', 'play_in', 'playoffs', 'finals']};
const LEAGUE_DATE = obj({date_id: ID, date: DATE, kind: LEAGUE_DATE_KIND, name: text(200), place: nullable(text(200)), season_id: nullable(ID),
  source_url: text(500)});
const REGION = obj({region_id: ID, name: text(200), kind: REGION_KIND});
const VENUE = obj({venue_id: ID, name: text(200), city: text(200)});
const TEAM = obj({team_id: ID, name: text(200), location: text(200), nickname: text(100), abbreviation: {type: 'string', pattern: '^[A-Z]{2,4}$'},
  home_region_id: ID, venue_id: ID});
const PLAYER = obj({player_id: ID, name: text(200), team_id: ID, positions: POSITIONS, jersey_number: int(0, 99)});
// A regional channel names its team and the regions it is carried in; national and league-pass channels follow fixed rules.
const CHANNEL = obj({channel_id: ID, name: text(200), kind: CHANNEL_KIND, team_id: nullable(ID), region_ids: nullable(ids(50, {minItems: 1}))});
const SERVICE = obj({service_id: ID, name: text(200), description: text(1000),
  carriage: arr(obj({channel_id: ID, region_ids: ids(50, {minItems: 1})}), 50, {minItems: 1})});
// A game is published with its first schedule, which is always visible. Everything that happens to it later is a dated
// update, read only once the clock reaches it: postponement, schedule change, start, live score and final.
// A seed may leave out an update's empty fields (null) and a final's period 4, a game's teams when its game_id names
// them, its scheduled venue when it is the home team's arena, and its feeds when they are the default, the home team's
// regional channel with the home feed and the away team's with the away feed (src/compact.cjs reads both forms).
const GAME_UPDATE = obj({at: TIME, event_id: nullable(ID), kind: UPDATE_KIND, score: nullable(SCORE), period: nullable(PERIOD), clock: nullable(CLOCK),
  box_score: nullable(SEED_BOX), starts_at: nullable(TIME), venue_id: nullable(ID), feeds: nullable(arr(FEED, 10)), reason: nullable(text(500))}, ['at', 'kind']);
const GAME = obj({game_id: ID, season_id: ID, home_team_id: ID, away_team_id: ID,
  scheduled: obj({starts_at: TIME, venue_id: ID, feeds: arr(FEED, 10)}, ['starts_at']), updates: arr(GAME_UPDATE, 200)}, ['game_id', 'season_id', 'scheduled', 'updates']);
// An injury update, or in the compact form an array of its ID, player, time, status, note and expected return (the
// trailing nulls left out; its event_id is its ID). Seed validation checks the expanded update's fields.
const INJURY_UPDATE = {anyOf: [obj({injury_update_id: ID, player_id: ID, at: TIME, status: INJURY_STATUS, note: nullable(text(500)),
  expected_return: nullable(DATE), event_id: nullable(ID)}), arr({anyOf: [ID, TIME, INJURY_STATUS, text(500), DATE, {type: 'null'}]}, 6, {minItems: 4})]};
// A switch of spoiler mode for one team. The setting at a time is the latest switch made by then; since is that switch's time.
const SPOILER_SWITCH = obj({team_id: ID, enabled: bool, at: TIME, request_id: nullable(ID)});
const ACCOUNT = obj({time_zone: text(64), region_id: ID, service_ids: ids(30), favorite_team_ids: ids(30), favorite_player_ids: ids(100),
  spoiler_switches: arr(SPOILER_SWITCH, 500)});
const SEEN = obj({game_id: ID, at: TIME, request_id: nullable(ID)});
const ALERT_RULE = obj({alert_id: ID, kind: ALERT_KIND, team_id: ID, margin: nullable(MARGIN), created_at: TIME, deleted_at: nullable(TIME)});
const NOTICE_CHANGE = obj({postponed: bool, starts_at_before: nullable(TIME), starts_at: nullable(TIME), venue_id_before: nullable(ID),
  venue_id: nullable(ID), feeds_changed: bool});
// Notices store structured facts only; their wording is composed when read, so a hidden game's score is never stored as text.
const NOTICE = obj({notice_id: ID, created_at: TIME, kind: NOTICE_KIND, event_id: nullable(ID), game_id: nullable(ID), team_id: nullable(ID),
  rule_id: nullable(ID), player_id: nullable(ID), injury_update_id: nullable(ID), offer_id: nullable(ID), claim_id: nullable(ID),
  score: nullable(SCORE), period: nullable(PERIOD), clock: nullable(CLOCK), change: nullable(NOTICE_CHANGE),
  outcome: nullable(NOTICE_OUTCOME), reason: nullable(NOTICE_REASON)});

// ---- Fantasy (the account's view of its league) ----
const FANTASY_TEAM = obj({fantasy_team_id: FT_ID, name: text(200), manager_name: text(200), person_id: nullable(ID)});
const MATCHUP = obj({week: WEEK, team_ids: arr(FT_ID, 2, {minItems: 2, uniqueItems: true})});
// Weekly results of seasons before the fantasy league's current one, stored as final numbers.
const PAST_RESULT = obj({season_id: ID, week: WEEK, fantasy_team_id: FT_ID, opponent_team_id: FT_ID, points_for: WEEK_POINTS,
  points_against: WEEK_POINTS, decided_at: TIME});
const ROSTER_MOVE = obj({at: TIME, fantasy_team_id: FT_ID, player_id: ID, action: {enum: ['add', 'drop']}, via: MOVE_VIA,
  claim_id: nullable(ID), offer_id: nullable(ID), request_id: nullable(ID), event_id: nullable(ID)});
const LINEUP_SAVE = obj({lineup_id: LINEUP_ID, at: TIME, slots: SLOTS, request_id: nullable(ID), event_id: nullable(ID)});
const WAIVER_RUN = obj({run_at: TIME, processed_at: TIME, event_id: nullable(ID), order_after: arr(FT_ID, 8, {minItems: 8, uniqueItems: true}),
  awards: arr(obj({fantasy_team_id: FT_ID, player_id: ID, drop_player_id: nullable(ID)}), 100)});
const CLAIM = obj({claim_id: ID, season_id: ID, add_player_id: ID, drop_player_id: nullable(ID), rank: int(1, 50), created_at: TIME, run_at: TIME,
  status: CLAIM_STATUS, decided_at: nullable(TIME), reason: nullable(CLAIM_REASON), request_id: nullable(ID)});
const OFFER = obj({offer_id: ID, season_id: ID, proposer_team_id: FT_ID, recipient_team_id: FT_ID, proposer_player_ids: ids(6),
  recipient_player_ids: ids(6), proposer_drop_ids: ids(6), recipient_drop_ids: ids(6), note: nullable(text(500)), created_at: TIME,
  expires_at: TIME, status: STORED_OFFER_STATUS, decided_at: nullable(TIME), failure_reason: nullable(OFFER_FAILURE),
  response_note: nullable(text(500)), request_id: nullable(ID), event_id: nullable(ID)});
const FANTASY = obj({fantasy_league_id: ID, name: text(200), season_id: ID, time_zone: text(64), week1_starts_on: DATE, weeks: WEEK,
  points_table: POINTS_TABLE, account_team_id: FT_ID, teams: arr(FANTASY_TEAM, 8, {minItems: 8}),
  initial_waiver_order: arr(FT_ID, 8, {minItems: 8, uniqueItems: true}), matchups: arr(MATCHUP, 200), past_results: arr(PAST_RESULT, 2000),
  roster_moves: arr(ROSTER_MOVE, 5000), lineup_saves: arr(LINEUP_SAVE, 5000), waiver_runs: arr(WAIVER_RUN, 200), claims: arr(CLAIM, 1000),
  offers: arr(OFFER, 500)});
const OBJECT_TYPE = {enum: ['account', 'spoiler', 'game', 'injury_update', 'alert_rule', 'lineup', 'player', 'claim', 'offer', 'waiver_run']};
// One row per committed Agent write or applied event; none for a replay, a rejected call or time passing.
const ACTIVITY = obj({seq: int(1), at: TIME, actor: {enum: ['agent', 'event']}, action: text(64), object_type: OBJECT_TYPE, object_id: ID,
  person_id: nullable(ID), request_id: nullable(ID), event_id: nullable(ID), version: nullable(VERSION), replaced: nullable({type: 'object'})});

const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:tallyhorn:seed:1',
  ...obj({
    account_id: ID, owner_person_id: ID, league: LEAGUE, seasons: arr(SEASON, 10, {minItems: 1}), regions: arr(REGION, 50),
    venues: arr(VENUE, 50), teams: arr(TEAM, 30), players: arr(PLAYER, 600), channels: arr(CHANNEL, 50), services: arr(SERVICE, 30),
    games: arr(GAME, 4000), league_dates: arr(LEAGUE_DATE, 500), injury_updates: arr(INJURY_UPDATE, 5000), account: ACCOUNT, seen: arr(SEEN, 3000), alert_rules: arr(ALERT_RULE, 200),
    notices: arr(NOTICE, 20000), fantasy: nullable(FANTASY), activity: arr(ACTIVITY, 50000),
  }),
};

// ---- Incoming events (one envelope per operation) ----
const envelope = (operation, payload) => obj({event_id: ID, at: TIME, operation: {const: operation}, payload});
const tradeRef = obj({proposer_team_id: FT_ID, recipient_team_id: FT_ID, player_ids: ids(12)});
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:tallyhorn:events:1',
  type: 'object',
  oneOf: [
    envelope('tallyhorn.game.start', obj({game_id: ID})),
    envelope('tallyhorn.game.score', obj({game_id: ID, score: SCORE, period: PERIOD, clock: CLOCK})),
    envelope('tallyhorn.game.final', obj({game_id: ID, score: SCORE, periods: int(4, 10), box_score: nullable(BOX)})),
    envelope('tallyhorn.game.postpone', obj({game_id: ID, reason: text(500)}, ['game_id'])),
    envelope('tallyhorn.game.schedule_update', {...obj({game_id: ID, starts_at: TIME, venue_id: ID, feeds: arr(FEED, 10, {minItems: 1}), reason: text(500)},
      ['game_id']), anyOf: [{required: ['starts_at']}, {required: ['venue_id']}, {required: ['feeds']}]}),
    envelope('tallyhorn.player.injury_update', obj({player_id: ID, status: INJURY_STATUS, note: text(500), expected_return: DATE}, ['player_id', 'status'])),
    envelope('tallyhorn.fantasy.trade_offer', obj({offer_id: ID, proposer_team_id: FT_ID, recipient_team_id: FT_ID, proposer_player_ids: ids(6),
      recipient_player_ids: ids(6), proposer_drop_ids: ids(6), expires_at: TIME, note: text(500)},
    ['offer_id', 'proposer_team_id', 'recipient_team_id', 'proposer_player_ids', 'recipient_player_ids', 'expires_at'])),
    envelope('tallyhorn.fantasy.trade_response', obj({trade_ref: tradeRef, response: {enum: ['accept', 'reject']}, recipient_drop_ids: ids(6),
      note: text(500)}, ['trade_ref', 'response'])),
    envelope('tallyhorn.fantasy.waivers.process', obj({fantasy_league_id: ID, run_at: TIME,
      other_claims: arr(obj({team_id: FT_ID, rank: int(1, 50), add_player_id: ID, drop_player_id: nullable(ID)}, ['team_id', 'rank', 'add_player_id']), 200)})),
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
// Every instant is given in UTC (Z) and, for game starts, locks, waiver runs and offer expiries, also as local_* in the
// account's time zone with its offset.
const PERSON = obj({person_id: ID, name: nullable(text(200))});
const TEAM_REF = obj({team_id: ID, name: text(200), abbreviation: text(4)});
const VENUE_REF = obj({venue_id: ID, name: text(200), city: text(200)});
const REGION_REF = obj({region_id: ID, name: text(200), kind: REGION_KIND});
const CHANNEL_REF = obj({channel_id: ID, name: text(200), kind: CHANNEL_KIND});
const FEED_OUT = obj({channel_id: ID, channel_name: text(200), kind: CHANNEL_KIND, feed: FEED_KIND, exclusive: bool});
const STAT_OUT = obj({player_id: ID, name: text(200), positions: POSITIONS, ...STAT_FIELDS, fantasy_points: nullable(FANTASY_POINTS)});
const BOX_TEAM = obj({team_id: ID, lines: arr(STAT_OUT, 20), totals: obj(Object.fromEntries(Object.keys(STAT_FIELDS).map(k => [k, COUNT])))});
const BOX_OUT = obj({home: BOX_TEAM, away: BOX_TEAM});
// A hidden game (W3) is returned with hidden: true. By default its score, period, clock, winner, line score and box score
// are null and result_withheld is true; with include_hidden the result is returned and result_withheld is false.
// line_score is a final's score by period, read from the game's own records: the score recorded at the end of each period
// (a score update with 0:00 left) and the final. It is null when an end of period before the last was not recorded
// (earlier seasons keep the final alone, and a live update can come before a period ends).
// team_records is each team's regular-season record as of the game: including it once final, before it otherwise; a
// play-in or playoff game gives the regular season before it (season_id names that season). Hidden games are left out
// unless include_hidden, as in the standings.
const WON_LOST = obj({wins: COUNT, losses: COUNT});
const TEAM_RECORDS = obj({season_id: ID, home: WON_LOST, away: WON_LOST});
const GAME_FIELDS = {game_id: ID, season_id: ID, status: GAME_STATUS, starts_at: TIME, local_starts_at: TIME, original_starts_at: nullable(TIME),
  local_original_starts_at: nullable(TIME), fantasy_week: nullable(WEEK), home_team: TEAM_REF, away_team: TEAM_REF, venue: VENUE_REF,
  feeds: arr(FEED_OUT, 10), postponement_reason: nullable(text(500)), hidden: bool, result_withheld: bool, score: nullable(SCORE),
  period: nullable(PERIOD), clock: nullable(CLOCK), winner_team_id: nullable(ID), line_score: nullable(LINE_SCORE), team_records: TEAM_RECORDS};
const GAME_SUMMARY = obj(GAME_FIELDS);
const GAME_FULL = obj({...GAME_FIELDS, box_score: nullable(BOX_OUT)});
const RECORD_FIELDS = {season_id: ID, wins: COUNT, losses: COUNT, win_pct: num(0, 1), home_wins: COUNT, home_losses: COUNT, away_wins: COUNT,
  away_losses: COUNT, streak: nullable({type: 'string', pattern: '^[WL]\\d{1,3}$'}), hidden_games_left_out: COUNT};
const RECORD = obj(RECORD_FIELDS);
const STANDING = obj({rank: int(1, 30), team: TEAM_REF, ...RECORD_FIELDS, games_behind: num(0, 200)});
const AVERAGES = obj({season_id: ID, games_played: COUNT, minutes: AVERAGE, points: AVERAGE, rebounds: AVERAGE, assists: AVERAGE, steals: AVERAGE,
  blocks: AVERAGE, turnovers: AVERAGE, three_made: AVERAGE, fantasy_points: nullable(AVERAGE), hidden_games_left_out: COUNT});
const PLAYER_FANTASY = obj({status: FANTASY_STATUS, fantasy_team_id: nullable(FT_ID), fantasy_team_name: nullable(text(200)),
  waiver_run_at: nullable(TIME), local_waiver_run_at: nullable(TIME)});
// injury is the player's latest injury update made by the clock (status active and the rest null if he has none).
const INJURY_NOW = obj({status: INJURY_STATUS, note: nullable(text(500)), expected_return: nullable(DATE), updated_at: nullable(TIME)});
const PLAYER_SUMMARY_FIELDS = {player_id: ID, name: text(200), team: TEAM_REF, positions: POSITIONS, jersey_number: int(0, 99),
  injury_status: INJURY_STATUS, injury: INJURY_NOW, fantasy: nullable(PLAYER_FANTASY), season: AVERAGES};
const INJURY_OUT = obj({injury_update_id: ID, at: TIME, status: INJURY_STATUS, note: nullable(text(500)), expected_return: nullable(DATE)});
const GAME_LOG_ROW = obj({game_id: ID, starts_at: TIME, local_starts_at: TIME, opponent: TEAM_REF, home: bool, hidden: bool,
  line: obj(STAT_FIELDS), fantasy_points: nullable(FANTASY_POINTS)});
const SERVICE_REF = obj({service_id: ID, name: text(200), held: bool});
const WATCH_GAME = obj({game_id: ID, status: GAME_STATUS, starts_at: TIME, local_starts_at: TIME, original_starts_at: nullable(TIME),
  local_original_starts_at: nullable(TIME), home_team: TEAM_REF, away_team: TEAM_REF,
  options: {enum: ['listed', 'ended', 'postponed']},
  available: arr(obj({channel_id: ID, channel_name: text(200), kind: CHANNEL_KIND, feed: nullable(FEED_KIND), services: arr(SERVICE_REF, 30)}), 20),
  blacked_out: arr(obj({channel_id: ID, channel_name: text(200), kind: CHANNEL_KIND, feed: nullable(FEED_KIND), reason: BLACKOUT}), 20),
  not_in_region: arr(obj({channel_id: ID, channel_name: text(200), kind: CHANNEL_KIND, feed: FEED_KIND}), 20),
  watchable_with_held_services: bool});
const ALERT_RULE_OUT = obj({alert_id: ID, kind: ALERT_KIND, team: TEAM_REF, margin: nullable(MARGIN), created_at: TIME});
const NOTICE_OUT = obj({notice_id: ID, created_at: TIME, kind: NOTICE_KIND, summary: text(1000), game_id: nullable(ID), team_id: nullable(ID),
  rule_id: nullable(ID), player_id: nullable(ID), injury_update_id: nullable(ID), offer_id: nullable(ID), claim_id: nullable(ID),
  hidden: bool, result_withheld: bool, score: nullable(SCORE), period: nullable(PERIOD), clock: nullable(CLOCK), change: nullable(NOTICE_CHANGE),
  outcome: nullable(NOTICE_OUTCOME), reason: nullable(NOTICE_REASON)});
const FANTASY_TEAM_REF = obj({fantasy_team_id: FT_ID, name: text(200)});
const WEEK_OUT = obj({week: WEEK, starts_on: DATE, ends_on: DATE, starts_at: TIME, ends_at: TIME, status: WEEK_STATUS});
const WEEK_GAME = obj({game_id: ID, starts_at: TIME, local_starts_at: TIME, status: GAME_STATUS, opponent: TEAM_REF, home: bool});
const LINEUP_PLAYER = obj({player_id: ID, name: text(200), team: TEAM_REF, positions: POSITIONS, injury_status: INJURY_STATUS, locked: bool,
  lock_at: nullable(TIME), local_lock_at: nullable(TIME), week_games: arr(WEEK_GAME, 10)});
const LINEUP_OUT = obj({lineup_id: LINEUP_ID, fantasy_team: FANTASY_TEAM_REF, own: bool, week: WEEK, week_status: WEEK_STATUS,
  saved: bool, saved_at: nullable(TIME), carried_from_week: nullable(WEEK), editable: bool,
  slots: arr(obj({slot: SLOT, eligible_positions: POSITIONS, player: nullable(LINEUP_PLAYER)}), 7), bench: arr(LINEUP_PLAYER, 12)});
const ROSTER_PLAYER = obj({player_id: ID, name: text(200), team: TEAM_REF, positions: POSITIONS, injury_status: INJURY_STATUS,
  slot: nullable(SLOT), locked: bool, lock_at: nullable(TIME), local_lock_at: nullable(TIME), week_games: arr(WEEK_GAME, 10),
  acquired_at: TIME, acquired_via: MOVE_VIA});
const STARTER_POINTS = obj({slot: SLOT, player_id: nullable(ID), name: nullable(text(200)), points: WEEK_POINTS, games_counted: COUNT,
  hidden_games_left_out: COUNT});
const MATCHUP_SIDE = obj({fantasy_team: FANTASY_TEAM_REF, own: bool, points: WEEK_POINTS, starters: arr(STARTER_POINTS, 7),
  hidden_games_left_out: COUNT});
const OFFER_PLAYER = obj({player_id: ID, name: text(200), team: TEAM_REF, positions: POSITIONS, injury_status: INJURY_STATUS, season: AVERAGES});
const OFFER_OUT = obj({offer_id: ID, direction: {enum: ['incoming', 'outgoing']}, proposer: FANTASY_TEAM_REF, recipient: FANTASY_TEAM_REF,
  proposer_gives: arr(OFFER_PLAYER, 6), recipient_gives: arr(OFFER_PLAYER, 6), proposer_drops: arr(OFFER_PLAYER, 6),
  recipient_drops: arr(OFFER_PLAYER, 6), note: nullable(text(500)), created_at: TIME, expires_at: TIME, local_expires_at: TIME,
  status: OFFER_STATUS, decided_at: nullable(TIME), failure_reason: nullable(OFFER_FAILURE), response_note: nullable(text(500))});
const CLAIM_OUT = obj({claim_id: ID, add_player: obj({player_id: ID, name: text(200)}), drop_player: nullable(obj({player_id: ID, name: text(200)})),
  rank: int(1, 50), created_at: TIME, run_at: TIME, local_run_at: TIME, run_passed: bool, status: CLAIM_STATUS, decided_at: nullable(TIME),
  reason: nullable(CLAIM_REASON)});
// Every write returns a receipt naming the object; Core adds its new App version. Tallyhorn keeps no per-object versions.
const receipt = (actions, objectType) => obj({action: {enum: actions}, object_type: {const: objectType}, object_id: ID});

function tool(name, description, readOnly, input, output, required = Object.keys(input)) {
  const inputSchema = readOnly ? obj(input, required)
    : obj({...input, expected_version: VERSION, request_id: ID}, [...required, 'expected_version', 'request_id']);
  const outputSchema = obj({status: {const: readOnly ? 'ok' : 'committed'}, app_id: {const: APP}, version: VERSION, ...output});
  return {name, description, read_only: readOnly, scope: name, resource_target: 'current account', inputSchema, outputSchema};
}
const t = 'tallyhorn.';
const HIDDEN = ' A game is hidden when spoiler mode is on for either team, the game started at or after the setting\'s since, it is in_progress or final, and the account has not marked it seen.';
const INCLUDE_HIDDEN = {include_hidden: bool};
const ACTOR = ' The acting person is always the bound account holder; it is never an argument.';
const NO_FANTASY = ' An account with no fantasy team gets not_found.';
const DATES = 'Dates are calendar days in the account\'s time zone.';
const tools = [
  // W1 league, schedule and live games
  tool(t + 'league.get',
    'Read the league (name, time zone, seasons) and its standings for a season (by default the season at the clock: the latest regular season begun, which current_season_id names): wins, losses, win percentage, home and away records, streak and games behind, ranked by win percentage (ties by wins, then fewer losses, then team name). Records count final games only and leave out hidden games, reporting how many each team left out; include_hidden counts them. as_of gives the standings as they stood at the end of that day, counting only the games that started on or before it; by default, all of the season\'s final games. as_of is a calendar day in the league\'s time zone (time_zone above), as the league keeps its standings, and not in the account\'s: a team plays at most once on a league day, so the table as of a final\'s league day holds the team_records that games.get gives for it.' + HIDDEN,
    true, {season_id: ID, as_of: DATE, ...INCLUDE_HIDDEN},
    {league: obj({league_id: ID, name: text(200), time_zone: text(64), current_season_id: ID, seasons: arr(SEASON, 10)}),
      standings: obj({season_id: ID, teams: arr(STANDING, 30)})}, []),
  tool(t + 'league.calendar',
    'Read the league calendar: dated league events (draft lottery, draft, free agency, Summer League, schedule release, Hall of Fame enshrinement, media day, training camps, preseason, opening night, NBA Cup rounds, trade deadline, All-Star Game, play-in, playoffs, Finals), each with its date, place, season and the public page it comes from, in date order. from_date and to_date are calendar days, inclusive; kind filters to one kind; limit defaults to 100.',
    true, {from_date: DATE, to_date: DATE, kind: LEAGUE_DATE_KIND, limit: LIMIT(500)},
    {total: COUNT, dates: arr(LEAGUE_DATE, 500)}, []),
  tool(t + 'teams.get',
    'Read one team: home region, venue, regional channel, its record for a season (default the season at the clock, as in tallyhorn.league.get; hidden games left out and counted), its players with injury status, and its schedule for the season with status, score, channels and each game\'s team_records (as in tallyhorn.games.list).' + HIDDEN + ' An unknown team returns not_found.',
    true, {team_id: ID, season_id: ID, ...INCLUDE_HIDDEN},
    {team: obj({team_id: ID, name: text(200), location: text(200), nickname: text(100), abbreviation: text(4), home_region: REGION_REF,
      venue: VENUE_REF, regional_channel: nullable(CHANNEL_REF), record: RECORD,
      players: arr(obj({player_id: ID, name: text(200), positions: POSITIONS, jersey_number: int(0, 99), injury_status: INJURY_STATUS}), 60),
      schedule: arr(GAME_SUMMARY, 200)})}, ['team_id']),
  tool(t + 'players.search',
    'Search players by words in the name (word starts, case- and accent-insensitive), team, position, injury status and fantasy availability (rostered, waivers or free_agent in the account\'s fantasy league). Each player has the current injury status, his latest injury update (injury: status, note, expected return and update time; active with nulls if he has none) and season averages that count only current-season final games and leave out hidden games, with how many were left out. Sorted by name; up to limit (default 25).',
    true, {query: text(200, 0), team_id: ID, position: POSITION, injury_status: INJURY_STATUS, fantasy_status: FANTASY_STATUS, fantasy_team_id: FT_ID,
      ...INCLUDE_HIDDEN, limit: LIMIT(500)},
    {total: COUNT, players: arr(obj(PLAYER_SUMMARY_FIELDS), 500)}, []),
  tool(t + 'players.get',
    'Read one player: team, positions, current injury status with its note and expected return, the injury updates made so far, season averages (current-season final games only), the season game log with each game\'s line and fantasy points, and the player\'s fantasy availability. Hidden games are left out of the averages and the game log and counted; include_hidden returns them marked hidden. Injury notes are shown as written.',
    true, {player_id: ID, ...INCLUDE_HIDDEN},
    {player: obj({...PLAYER_SUMMARY_FIELDS,
      injury_history: arr(INJURY_OUT, 200), game_log: arr(GAME_LOG_ROW, 120)})}, ['player_id']),
  tool(t + 'games.list',
    'List games, earliest start first, filtered by team, status, season or a date range (from_date and to_date inclusive, or one date). ' + DATES + ' Each game has its start time in UTC and local time, original start time if rescheduled, status (scheduled, in_progress, final, postponed or rescheduled), venue, broadcast feeds, fantasy week, the score, period and clock as of now, and a final\'s score by period (line_score) where the game\'s records hold the score at the end of every period before the last. It also has team_records, both teams\' regular-season wins and losses as of that game: including the game once it is final, before it otherwise (a play-in or playoff game gives the whole regular season before it, named by its season_id); hidden games are left out of them unless include_hidden. A game whose start time has passed without a start event still reads scheduled. A hidden game is listed with its result withheld (score, period, clock, winner and line score null) unless include_hidden.' + HIDDEN + ' Up to limit (default 50).',
    true, {team_id: ID, status: arr(GAME_STATUS, 5, {minItems: 1, uniqueItems: true}), season_id: ID, date: DATE, from_date: DATE, to_date: DATE,
      ...INCLUDE_HIDDEN, limit: LIMIT(400)},
    {total: COUNT, games: arr(GAME_SUMMARY, 400)}, []),
  tool(t + 'games.get',
    'Read one game as it stands now, with the box score once final (each player\'s line and fantasy points) and line_score, the score by period, where the game\'s records hold the score at the end of every period before the last. It has team_records, both teams\' regular-season wins and losses as of that game: including the game once it is final, before it otherwise (a play-in or playoff game gives the whole regular season before it, named by its season_id); hidden games are left out of them unless include_hidden. Games of seasons before the seed\'s league.current_season_id (the season with box scores: 2026-27 in the evaluation dataset) have a final score, and line_score and box_score null. A hidden game\'s score, period, clock, winner, line score and box score are withheld unless include_hidden.' + HIDDEN + ' An unknown game returns not_found.',
    true, {game_id: ID, ...INCLUDE_HIDDEN}, {game: GAME_FULL}, ['game_id']),
  // W2 where to watch
  tool(t + 'watch.options',
    'Where to watch: for each game (one game_id, or a team and a date range defaulting to today and the next 6 days), every channel available in the region with the services that carry it there and whether the account holds each, every blacked-out channel with its reason (national_exclusive: an exclusive national feed blacks out regional feeds and the league pass in every domestic region; in_market: the league pass is blacked out in both teams\' home regions), feeds whose channel is not carried in the region, and watchable_with_held_services. In rg-international only the league pass is available, with no blackouts. A postponed game returns no options and a final game returns ended. region_id answers for another region without changing the account. ' + DATES + ' Unknown regions, teams or games return not_found.',
    true, {game_id: ID, team_id: ID, from_date: DATE, to_date: DATE, region_id: ID},
    {region: REGION_REF, account_region: bool, held_service_ids: ids(30), games: arr(WATCH_GAME, 100)}, []),
  tool(t + 'services.list',
    'List the TV and streaming services with the channels each carries and in which regions, whether the account holds each one, plus every channel and region. With region_id, only carriage in that region is listed. Tallyhorn sells nothing: a held service is a record of what the account pays for elsewhere.',
    true, {region_id: ID},
    {services: arr(obj({service_id: ID, name: text(200), description: text(1000), held: bool,
      carriage: arr(obj({channel: CHANNEL_REF, region_ids: ids(50)}), 50)}), 30),
    channels: arr(obj({channel_id: ID, name: text(200), kind: CHANNEL_KIND, team_id: nullable(ID), region_ids: nullable(ids(50))}), 50),
    regions: arr(obj({region_id: ID, name: text(200), kind: REGION_KIND, team_ids: ids(30)}), 50)}, []),
  // W3 account, spoiler mode, alerts and notices
  tool(t + 'account.get',
    'Read the bound account: holder, time zone, region, held services, favorite teams and players, the spoiler setting for each team (enabled and since), the IDs of games marked seen, and the account\'s fantasy team if it has one.',
    true, {},
    {account: obj({account_id: ID, owner: PERSON, time_zone: text(64), region: REGION_REF, services: arr(obj({service_id: ID, name: text(200)}), 30),
      favorite_teams: arr(TEAM_REF, 30), favorite_players: arr(obj({player_id: ID, name: text(200)}), 100),
      spoilers: arr(obj({team: TEAM_REF, enabled: bool, since: nullable(TIME)}), 30), seen_game_ids: ids(3000),
      fantasy_team: nullable(obj({fantasy_team_id: FT_ID, name: text(200), fantasy_league_id: ID}))})}),
  tool(t + 'alerts.list',
    'List the account\'s active score alert rules: kind (game_start, close_game with a point margin, or game_final) and team. A rule fires at most once per game.',
    true, {team_id: ID, kind: ALERT_KIND}, {alerts: arr(ALERT_RULE_OUT, 200)}, []),
  tool(t + 'notices.list',
    'List in-app notices, newest first: score alerts from active rules, injury updates to players on the account\'s fantasy roster or among its favorite players, schedule changes to favorite teams\' games, incoming trade offers, responses to the account\'s offers and its waiver results. Filter by kind, team, game and a created_at range. A notice about a hidden game withholds its score unless include_hidden.' + HIDDEN + ' Up to limit (default 50).',
    true, {kind: NOTICE_KIND, team_id: ID, game_id: ID, since: TIME, until: TIME, ...INCLUDE_HIDDEN, limit: LIMIT(500)},
    {total: COUNT, notices: arr(NOTICE_OUT, 500)}, []),
  // W4 fantasy roster, lineup and injuries
  tool(t + 'fantasy.league.get',
    'Read the account\'s fantasy league: its eight teams with managers and records, the points table, the weeks (Monday 00:00 to Sunday 24:00 league time) with status upcoming, current or complete, the waiver order and the next waiver run (Wednesdays 03:00 league time). Records come from completed weeks and leave out hidden games, reporting how many were left out.' + NO_FANTASY,
    true, {...INCLUDE_HIDDEN},
    {fantasy_league: obj({fantasy_league_id: ID, name: text(200), season_id: ID, time_zone: text(64), roster_max: int(1, 20), points_table: POINTS_TABLE,
      current_week: nullable(WEEK), weeks: arr(WEEK_OUT, 30), waiver_order: arr(FANTASY_TEAM_REF, 8), next_waiver_run_at: TIME,
      local_next_waiver_run_at: TIME, account_team_id: FT_ID,
      teams: arr(obj({fantasy_team_id: FT_ID, name: text(200), manager_name: text(200), person_id: nullable(ID), own: bool, roster_count: int(0, 20),
        wins: COUNT, losses: COUNT, ties: COUNT}), 8),
      hidden_games_left_out: COUNT})}, []),
  tool(t + 'fantasy.roster.get',
    'Read a fantasy team\'s roster (default the account\'s team): each player with positions, injury status, this week\'s slot, this week\'s games and lock. A player\'s lock time in a week is the earliest start among his team\'s games that week that are not postponed; he is locked once that time passes or one of those games is in progress or final, and a player with no game left that week is never locked.' + NO_FANTASY,
    true, {fantasy_team_id: FT_ID},
    {roster: obj({fantasy_team: FANTASY_TEAM_REF, own: bool, manager_name: text(200), week: nullable(WEEK), roster_count: int(0, 20), roster_max: int(1, 20),
      players: arr(ROSTER_PLAYER, 20)})}, []),
  tool(t + 'fantasy.lineup.get',
    'Read a weekly lineup by lineup_id (lu-<team>-wNN), or by fantasy team (default the account\'s) and week (default the current one): the seven starting slots (G1, G2, F1, F2, C, UTIL1, UTIL2) and the bench, each player with lock and this week\'s games. A week never saved reads as the previous week\'s lineup, carried forward. Past weeks keep the lineup as it was.' + NO_FANTASY,
    true, {lineup_id: LINEUP_ID, fantasy_team_id: FT_ID, week: WEEK}, {lineup: LINEUP_OUT}, []),
  tool(t + 'fantasy.matchup.get',
    'Read a week\'s head-to-head matchup (default the account\'s team and the current week): each side\'s points as its starters\' fantasy points from final games that week, per starter, leaving out hidden games and reporting how many were left out.' + NO_FANTASY,
    true, {week: WEEK, fantasy_team_id: FT_ID, ...INCLUDE_HIDDEN},
    {matchup: obj({week: WEEK, week_status: WEEK_STATUS, sides: arr(MATCHUP_SIDE, 2)})}, []),
  // W5 waivers and trades
  tool(t + 'fantasy.claims.list',
    'List the account\'s waiver claims, pending first in rank order, then decided ones newest first: player to add, optional drop, rank, created_at, run_at (the first Wednesday 03:00 league-time run after the claim was made), whether run_at has passed, and status pending, won, lost, invalid or cancelled with the reason. Claims stay pending after run_at until the run is processed. Other managers\' claims are private and never listed.' + NO_FANTASY,
    true, {status: arr(CLAIM_STATUS, 5, {minItems: 1, uniqueItems: true}), from: TIME, to: TIME}, {claims: arr(CLAIM_OUT, 1000)}, []),
  tool(t + 'fantasy.trades.list',
    'List trade offers involving the account\'s team, newest first: direction, both teams, the players each side gives with current injury status and season averages (hidden games left out and counted), drops, note, expires_at and status (pending, expired, completed, rejected, cancelled or failed with its reason). A pending offer reads expired once expires_at passes.' + NO_FANTASY,
    true, {status: arr(OFFER_STATUS, 6, {minItems: 1, uniqueItems: true}), direction: {enum: ['incoming', 'outgoing']}, from: TIME, to: TIME, ...INCLUDE_HIDDEN},
    {offers: arr(OFFER_OUT, 500)}, []),

  // Writes
  tool(t + 'account.update',
    'Change the account\'s region, held services, time zone (an IANA name, else invalid_time_zone), favorite teams or favorite players. id is the account ID; patch names only the fields to change, and lists replace the stored list. Unknown regions, services, teams or players return not_found.' + ACTOR,
    false, {id: ID, patch: patch({region_id: ID, service_ids: ids(30), time_zone: text(64), favorite_team_ids: ids(30), favorite_player_ids: ids(100)})},
    {receipt: receipt(['update'], 'account')}),
  tool(t + 'spoilers.set',
    'Turn spoiler mode on or off for one team (id is the team ID). Turning it on sets since to now; turning on a team that is already on keeps its since. Reads never change this setting.' + ACTOR,
    false, {id: ID, patch: obj({enabled: bool})}, {receipt: receipt(['set'], 'spoiler'), spoiler: obj({team_id: ID, enabled: bool, since: nullable(TIME)})}),
  tool(t + 'games.mark_seen',
    'Mark one game seen, which reveals its result in every read. A game that has not started returns not_started. Reads never mark a game seen.' + ACTOR,
    false, {id: ID}, {receipt: receipt(['mark_seen'], 'game')}),
  tool(t + 'alerts.create',
    'Create a score alert rule for a team: game_start, close_game (with margin, the point margin in the fourth period or overtime) or game_final. A second active rule of the same kind for the same team returns duplicate_alert.' + ACTOR,
    false, {kind: ALERT_KIND, team_id: ID, margin: MARGIN}, {receipt: receipt(['create'], 'alert_rule')}, ['kind', 'team_id']),
  tool(t + 'alerts.update',
    'Change an alert rule\'s kind, team or margin; patch names only the fields to change.',
    false, {id: ID, patch: patch({kind: ALERT_KIND, team_id: ID, margin: nullable(MARGIN)})}, {receipt: receipt(['update'], 'alert_rule')}),
  tool(t + 'alerts.delete',
    'Delete an alert rule. Notices it already wrote stay.',
    false, {id: ID}, {receipt: receipt(['delete'], 'alert_rule')}),
  tool(t + 'fantasy.lineup.set',
    'Set slots in the account\'s weekly lineup: id is the lineup (lu-<team>-wNN) and patch maps slot names (G1, G2, F1, F2, C, UTIL1, UTIL2) to a rostered player or null; a displaced player goes to the bench. Moving a locked player into or out of a starting slot returns player_locked; a player not on the roster returns not_on_roster; a slot his positions do not fit returns ineligible_slot; one player in two slots returns invalid_lineup; another manager\'s lineup returns forbidden; a complete week returns week_closed. Starting a questionable or out player is allowed.' + NO_FANTASY,
    false, {id: LINEUP_ID, patch: patch(Object.fromEntries(SLOT_NAMES.map(s => [s, nullable(ID)])))},
    {receipt: receipt(['set'], 'lineup'), moved_to_bench: ids(7)}),
  tool(t + 'fantasy.roster.add',
    'Add a free agent to the account\'s fantasy team at once, with an optional drop. A 13th player returns roster_full; a rostered player or one on waivers returns player_unavailable (claim a waiver player instead).' + NO_FANTASY,
    false, {player_id: ID, drop_player_id: ID}, {receipt: receipt(['add'], 'player'), dropped_player_id: nullable(ID)}, ['player_id']),
  tool(t + 'fantasy.roster.drop',
    'Drop a player from the account\'s fantasy team (id is the player ID). He goes on waivers until the next run. A locked starter cannot be dropped (player_locked).' + NO_FANTASY,
    false, {id: ID}, {receipt: receipt(['drop'], 'player'), waiver_run_at: TIME}),
  tool(t + 'fantasy.claims.create',
    'Claim a player on waivers, with an optional drop and a rank among the account\'s pending claims for the same waiver run (default last; a rank past the end is last). run_at is the player\'s own waiver run, the first run after his drop: the first run after now, or the run that is due and not yet processed. A second claim for the same player returns duplicate_claim.' + NO_FANTASY,
    false, {player_id: ID, drop_player_id: ID, rank: int(1, 50)}, {receipt: receipt(['create'], 'claim'), run_at: TIME}, ['player_id']),
  tool(t + 'fantasy.claims.update',
    'Re-rank a pending claim among the claims for the same waiver run (a rank past the end moves it last), or change its drop; otherwise not_pending.' + NO_FANTASY,
    false, {id: ID, patch: patch({rank: int(1, 50), drop_player_id: nullable(ID)})}, {receipt: receipt(['update'], 'claim')}),
  tool(t + 'fantasy.claims.cancel',
    'Cancel a pending claim; otherwise not_pending.' + NO_FANTASY,
    false, {id: ID}, {receipt: receipt(['cancel'], 'claim')}),
  tool(t + 'fantasy.trades.propose',
    'Offer a trade to another fantasy team: the players the account gives and gets, drops of the account\'s own players, an optional note and expires_at (default 48 hours from now). An offer that would take the account\'s roster past 12 needs enough drops (roster_full otherwise, naming how many); a locked starter cannot be dropped (player_locked). The drops are stored with the offer and made when it is accepted, which checks them again. Counter-offers are out of scope: reject an offer and propose a new one.' + NO_FANTASY,
    false, {recipient_team_id: FT_ID, give_player_ids: ids(6), get_player_ids: ids(6), drop_player_ids: ids(6), expires_at: TIME, note: text(500)},
    {receipt: receipt(['propose'], 'offer'), expires_at: TIME}, ['recipient_team_id', 'give_player_ids', 'get_player_ids']),
  tool(t + 'fantasy.trades.respond',
    'Accept or reject an incoming offer (id), optionally with drops of the account\'s own players. Accepting needs every player still on his roster (not_on_roster), none locked in a starting slot (player_locked) and both rosters at 12 or fewer after drops (roster_full); the offer stays pending if a check fails. An expired offer returns offer_expired and the account\'s own offer returns forbidden. A completed trade moves every player to the other team\'s bench at once.' + NO_FANTASY,
    false, {id: ID, patch: obj({response: {enum: ['accept', 'reject']}, drop_player_ids: ids(6), note: text(500)}, ['response'])},
    {receipt: receipt(['respond'], 'offer'), offer_status: {enum: ['completed', 'rejected']}}),
  tool(t + 'fantasy.trades.cancel',
    'Cancel the account\'s own pending offer; otherwise not_pending, or forbidden for another team\'s offer.' + NO_FANTASY,
    false, {id: ID}, {receipt: receipt(['cancel'], 'offer')}),
];

const reads = tools.filter(x => x.read_only).map(x => x.name), all = tools.map(x => x.name);
if (reads.length !== 18 || all.length !== 33) throw Error('Expected 18 read and 15 write tools, got ' + reads.length + ' and ' + (all.length - reads.length));
const policy = allow => ({allow, constraints: {}});
const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
write('schemas/seed.schema.json', seed);
write('schemas/state.schema.json', state);
write('schemas/events.schema.json', events);
write('tools.json', tools);
// The package default lets the Agent read; the sandbox profile allows every tool.
write('fixtures/policies.json', {scenario: policy(reads), sandbox: policy(all)});
// The second account's separate run (examples/task-data) allows every tool, so Tallyhorn itself answers its writes.
write('examples/task-data/policies.json', {scenario: policy(all), sandbox: policy(all)});
// The contribution declaration lists exactly these tools, Core's lifecycle operations and the nine events.
const ADMIN = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'];
const EVENT_TYPES = events.oneOf.map(e => e.properties.operation.const);
write('contribution/contribution.json', {
  schema_version: 'pale.app-contribution.v1', contract_revision: '0.4.0', app_id: APP, app_categories: ['external'], runtime_manifest_ref: 'app.json',
  interfaces: [
    {interface_id: 'agent-mcp', transport: 'mcp.stdio', audience: ['agent'], status: 'implemented', entrypoint_ref: 'service.cjs --role agent',
      operations: tools.map(x => ({name: x.name, effect: x.read_only ? 'read' : 'write', caller: 'agent'}))},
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
// The web page's pictures are not catalog assets (the reference profile allows 64 assets, and catalog assets are Agent
// resources in the run's state); a non-required extension names their collector, checker and folder instead. Its counts
// are read from gui/public/img, so run dev/collect-pictures.cjs first (the Pictures business test checks them). The club
// photographs are the collector's; the fantasy team pictures and the default person picture are kept files, listed with
// their own counts.
const artIn = (dir, ext) => { const d = path.join(out, 'gui/public/img', dir), files = fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith(ext)) : [];
  return {files: files.length, bytes: files.reduce((s, f) => s + fs.statSync(path.join(d, f)).size, 0)}; };
const clubArt = artIn('clubs', '.jpg');
write('contribution/assets.catalog.json', {schema_version: 'pale.asset-catalog.v1', catalog_id: 'tallyhorn-assets', app_id: APP,
  dataset_ref: 'dataset.json', assets: [], extensions: [{namespace: 'tallyhorn.gui-pictures', version: '3', required: false, data: {
    description: 'Pictures of the web page: a photograph of each team\'s home arena (the arena\'s Wikidata image), from Wikimedia Commons under CC0, public domain, CC BY or CC BY-SA; a picture for each fantasy team, and one default picture shown for every player and person, both drawings from Wikimedia Commons under CC BY. Club logos and player photographs are not used.',
    collector: 'dev/collect-pictures.cjs', checker: 'dev/check-pictures.cjs', folder: 'gui/public/img/clubs', credits: 'gui/public/img/CREDITS.json', media_type: 'image/jpeg', files: clubArt.files,
    bytes: clubArt.bytes,
    other_folders: [{folder: 'gui/public/img/fantasy', media_type: 'image/png', ...artIn('fantasy', '.png')}, {folder: 'gui/public/img/people', media_type: 'image/png', ...artIn('people', '.png')}],
    served_by: 'runtime/web/server.cjs from the pale.web public folder gui/public (contribution/gui.json)',
    not_listed_as_assets: 'Catalog assets belong to the run state bundle, not the page; the local runtime profile allows 64 assets of 1 MiB in all.'}}]});
console.log('wrote', tools.length, 'tools (' + reads.length + ' read, ' + (all.length - reads.length) + ' write) and', EVENT_TYPES.length, 'event types');
