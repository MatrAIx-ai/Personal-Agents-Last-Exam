'use strict';
// Single source for tools.json, schemas/seed.schema.json and schemas/events.schema.json.
// Run `node dev/build.cjs` after editing; `node dev/build.cjs --check` fails on drift.
const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const DT = {type: 'string', format: 'date-time'};
const DATE = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const TEXT = (max, min = 0) => ({type: 'string', minLength: min, maxLength: max});
const INT = (min, max) => ({type: 'integer', ...(min !== undefined ? {minimum: min} : {}), ...(max !== undefined ? {maximum: max} : {})});
const NUM = {type: 'number'};
const BOOL = {type: 'boolean'};
const UCI = {type: 'string', pattern: '^[a-h][1-8][a-h][1-8][qrbn]?$'};
const nul = s => ({anyOf: [s, {type: 'null'}]});
const en = (...values) => ({type: 'string', enum: values});
const arr = (items, max = 100000) => ({type: 'array', items, maxItems: max});
const obj = (properties, required = Object.keys(properties), additional = false) => ({type: 'object', properties, required, additionalProperties: additional});
const ANY = {type: 'object'};
const VERSION = obj({epoch: INT(1), revision: INT(0)});
const DAYS = {type: 'integer', enum: [1, 2, 3, 5, 7, 10, 14]};
const PERF = en('correspondence', 'rapid', 'blitz');
const COLOR = en('white', 'black');

// ---------- seed records ----------
const RATING = nul(obj({rating: NUM, rd: NUM, vol: NUM, games: INT(0)}));
const PROVENANCE = obj({label: en('real', 'mixed', 'synthetic'), source_id: ID, changed_fields: arr(TEXT(60), 20), date_shifted_from: nul(DATE)}, ['label', 'source_id']);
const defs = {
  player: obj({id: ID, display_name: TEXT(40, 1), person_id: nul(TEXT(100, 1)), title: nul(en('GM', 'IM', 'FM', 'CM', 'NM', 'WGM', 'WIM', 'WFM', 'WCM', 'LM')),
    bio: TEXT(400), joined_at: DT, challenge_pref: en('everyone', 'friends', 'nobody'),
    ratings: obj({correspondence: RATING, rapid: RATING, blitz: RATING, puzzle: RATING})}),
  follow: obj({follower_id: ID, followed_id: ID, created_at: DT}),
  game: obj({id: ID, kind: en('correspondence', 'swiss'), rated: BOOL, perf: PERF, white_id: ID, black_id: ID,
    white_rating: INT(0, 4000), black_rating: INT(0, 4000), white_diff: nul(INT(-1000, 1000)), black_diff: nul(INT(-1000, 1000)),
    days_per_move: nul(DAYS), clock: nul(obj({limit_s: INT(0, 10800), increment_s: INT(0, 180)})), assistance: en('none', 'allowed'),
    created_at: DT, started_at: DT, ended_at: nul(DT), swiss_id: nul(ID), round: nul(INT(1, 100)), challenge_id: nul(ID),
    opening: nul(obj({eco: TEXT(3, 3), name: TEXT(120, 1)})), moves: arr(UCI, 1200), move_times: arr(DT, 1200), fen: TEXT(100, 10),
    status: en('created', 'started', 'playing', 'mate', 'resign', 'draw', 'stalemate', 'outoftime', 'aborted'),
    result: en('1-0', '0-1', '1/2-1/2', '*'), winner: nul(COLOR), termination: nul(TEXT(40)),
    draw_offer: nul(obj({by: COLOR, ply: INT(0), at: DT})), rev: INT(0), archived: BOOL, provenance: PROVENANCE}),
  challenge: obj({id: ID, from_id: ID, to_id: ID, color: en('white', 'black', 'random'), days_per_move: DAYS, rated: BOOL, assistance: en('none', 'allowed'),
    message: nul(TEXT(140)), created_at: DT, status: en('open', 'accepted', 'declined', 'cancelled', 'expired'), answered_at: nul(DT), game_id: nul(ID)}),
  team: obj({id: ID, name: TEXT(60, 1), description: TEXT(2000), leaders: arr(ID, 20), created_at: DT,
    members: arr(obj({player_id: ID, status: en('member', 'requested', 'declined', 'left'), since: DT}), 5000)}),
  swiss: obj({id: ID, team_id: ID, name: TEXT(80, 1), perf: en('rapid', 'blitz'), rated: BOOL, clock: obj({limit_s: INT(0, 10800), increment_s: INT(0, 180)}),
    nb_rounds: INT(3, 100), starts_at: DT, round_interval_s: INT(0, 604800), created_at: DT,
    conditions: obj({min_rated_games: nul(INT(0)), min_rating: nul(INT(0, 4000)), max_rating: nul(INT(0, 4000))}),
    players: arr(obj({player_id: ID, state: en('active', 'absent'), joined_at: DT, rating: INT(0, 4000)}), 2000),
    rounds: arr(obj({n: INT(1, 100), started_at: DT, pairings: arr(obj({game_id: ID, white: ID, black: ID}), 1000), byes: arr(ID, 100)}), 100),
    finished_at: nul(DT), final_standings: nul(arr(obj({player_id: ID, rank: INT(1), points: NUM, tie_break: NUM, state: en('active', 'absent')}), 2000)),
    provenance: PROVENANCE}),
  puzzle: obj({id: ID, fen: TEXT(100, 10), moves: arr(UCI, 40), rating: INT(0, 4000), rd: INT(0, 500), popularity: INT(-100, 100), nb_plays: INT(0),
    themes: arr(TEXT(40, 1), 30), opening_tags: arr(TEXT(80, 1), 10), daily_date: nul(DATE), provenance: PROVENANCE}),
  attempt: obj({id: ID, puzzle_id: ID, at: DT, win: BOOL, rated: BOOL, moves: arr(UCI, 20), rating_before: nul(INT(0, 4000)), rating_after: nul(INT(0, 4000))}),
  study: obj({id: ID, owner_id: ID, name: TEXT(100, 1), visibility: en('public', 'unlisted', 'private'), created_at: DT, updated_at: DT, rev: INT(0),
    chapters: arr(obj({id: ID, name: TEXT(100, 1), pgn: TEXT(100000, 1), orientation: COLOR, source_game_id: nul(ID), created_at: DT, updated_at: DT}), 64)}),
  notification: obj({id: ID, at: DT, kind: en('opponent_moved', 'draw_offered', 'draw_answered', 'opponent_resigned', 'challenge_received', 'challenge_answered',
    'followed', 'team_decision', 'swiss_round', 'swiss_game_finished'), ref_type: en('game', 'challenge', 'player', 'team', 'swiss'), ref_id: ID, actor_id: nul(ID), read: BOOL}),
  preview: obj({id: ID, kind: en('resign', 'study_delete'), target_id: ID, target_rev: INT(0), created_at: DT, expires_at: DT, used: BOOL}),
  activity: obj({seq: INT(1), at: DT, actor: en('agent', 'infra'), op: TEXT(80, 1), request_id: nul(TEXT(200, 1)), event_id: nul(TEXT(100, 1)),
    object_type: TEXT(40, 1), object_id: ID, before: {}, after: {}})
};
// Inline, not $ref: Core embeds this schema inside the env.load_seed input schema.
const ref = name => defs[name];
const seed = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Kingsrow account data',
  description: 'One player account: players it can see, follows, correspondence and Swiss games, challenges, teams, Swiss tournaments, puzzles, attempts, studies, notifications, previews and activity rows.',
  type: 'object',
  properties: {
    account_id: TEXT(100, 1), owner_person_id: TEXT(100, 1), player_id: ID, timezone: TEXT(60, 3),
    players: arr(ref('player'), 5000), follows: arr(ref('follow'), 20000), games: arr(ref('game'), 20000), challenges: arr(ref('challenge'), 5000),
    teams: arr(ref('team'), 200), swiss: arr(ref('swiss'), 2000), puzzles: arr(ref('puzzle'), 20000), puzzle_attempts: arr(ref('attempt'), 50000),
    studies: arr(ref('study'), 500), notifications: arr(ref('notification'), 20000), reminders_read: arr(TEXT(150, 1), 20000),
    previews: arr(ref('preview'), 5000), activity: arr(ref('activity'), 100000)
  },
  required: ['account_id', 'owner_person_id', 'player_id', 'timezone', 'players', 'follows', 'games', 'challenges', 'teams', 'swiss', 'puzzles', 'puzzle_attempts',
    'studies', 'notifications', 'reminders_read', 'previews', 'activity'],
  additionalProperties: false
};

// ---------- events ----------
const EFF = {effective_at: DT};
const EVENT_PAYLOADS = {
  'kingsrow.game.opponent_moved': obj({game_id: ID, ply: INT(1), reply_to: nul(UCI), uci: UCI, ...EFF}),
  'kingsrow.game.draw_offered': obj({game_id: ID, ply: INT(0), ...EFF}),
  'kingsrow.game.draw_answered': obj({game_id: ID, accepted: BOOL, ...EFF}),
  'kingsrow.game.opponent_resigned': obj({game_id: ID, ...EFF}),
  'kingsrow.challenge.received': obj({challenge_id: ID, game_id: ID, from_player_id: ID, color: en('white', 'black', 'random'), days_per_move: DAYS, rated: BOOL,
    assistance: en('none', 'allowed'), message: nul(TEXT(140)), ...EFF}, ['challenge_id', 'game_id', 'from_player_id', 'color', 'days_per_move', 'rated', 'assistance', 'effective_at']),
  'kingsrow.challenge.answered': obj({opponent_id: ID, accepted: BOOL, game_id: ID, ...EFF}, ['opponent_id', 'accepted', 'effective_at']),
  'kingsrow.player.followed': obj({player_id: ID, display_name: TEXT(40, 1), person_id: nul(TEXT(100, 1)), ...EFF}, ['player_id', 'display_name', 'effective_at']),
  'kingsrow.team.join_decided': obj({team_id: ID, decision: en('accepted', 'declined'), ...EFF}),
  'kingsrow.swiss.round_started': obj({swiss_id: ID, round: INT(1, 100), pairings: arr(obj({game_id: ID, white: ID, black: ID}), 1000), byes: arr(ID, 100), ...EFF}),
  'kingsrow.swiss.game_finished': obj({swiss_id: ID, round: INT(1, 100), game_id: ID, result: en('1-0', '0-1', '1/2-1/2'),
    termination: en('mate', 'resign', 'draw', 'stalemate', 'outoftime'), pgn: TEXT(20000, 1), ...EFF})
};
const events = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Kingsrow incoming events',
  description: 'Infra applies an event when virtual time reaches at; effective_at is the business time of the act and may not be later than at.',
  oneOf: Object.entries(EVENT_PAYLOADS).map(([operation, payload]) => obj({event_id: TEXT(100, 1), at: DT, operation: {const: operation}, payload}))
};

// ---------- tools ----------
const W = {request_id: TEXT(200, 1), expected_version: VERSION};
const WREQ = ['request_id', 'expected_version'];
const out = (props, write = false) => obj({status: {const: write ? 'committed' : 'ok'}, app_id: {const: 'kingsrow'}, version: VERSION, ...props});
const tool = (name, read_only, description, input, output, required) => ({
  name: 'kingsrow.' + name, description, read_only, scope: 'kingsrow.' + name, resource_target: 'current account',
  inputSchema: obj(read_only ? input : {...input, ...W}, required ?? (read_only ? [] : [...Object.keys(input), ...WREQ])),
  outputSchema: out(output, !read_only)
});
const GAMES = arr(ANY, 500), LIST = arr(ANY, 2000);
const tools = [
  tool('games.list', true, 'List games, newest first: this account\'s by default, or with player_id the games of another player that this account holds. total counts every match; page through them with offset and limit. Correspondence games show the move deadline; Swiss round games are read-only.',
    {player_id: ID, filter: en('ongoing', 'finished', 'all'), kind: en('correspondence', 'swiss'), opponent_id: ID, before: DT, offset: INT(0), limit: INT(1, 500)}, {games: GAMES, total: INT(0), offset: INT(0), now: DT}),
  tool('games.get', true, 'Read one game: players, ratings, moves with times, FEN, status, move deadline, draw offer, legal moves on your turn, and whether analysis is locked by the fair-play rule.',
    {game_id: ID}, {game: ANY, now: DT}, ['game_id']),
  tool('games.export_pgn', true, 'Export one game as PGN text.', {game_id: ID}, {game_id: ID, pgn: TEXT(100000, 1)}, ['game_id']),
  tool('challenges.list', true, 'List challenges to and from this account. By default only open ones; status "all" includes answered, cancelled and expired.',
    {direction: en('incoming', 'outgoing', 'all'), status: en('open', 'all')}, {challenges: LIST}),
  tool('players.get', true, 'Read a player profile: ratings, challenge preference, follow relations, the 10 most recent finished games and the count of their games (games.list with player_id lists them). "me" reads this account\'s own player.', {player_id: ID}, {player: ANY}, ['player_id']),
  tool('following.list', true, 'List the players a player follows and their followers: this account by default, or player_id. Mutual follows are friends; i_follow says whether this account follows each listed player.',
    {player_id: ID}, {player: ANY, is_me: BOOL, following: LIST, followers: LIST}),
  tool('teams.list', true, 'List teams with this account\'s membership status.', {}, {teams: LIST}),
  tool('teams.get', true, 'Read one team: description, leaders, members, its 20 most recent Swiss tournaments and swiss_total; swiss.list with team_id lists them all.', {team_id: ID}, {team: ANY}, ['team_id']),
  tool('swiss.list', true, 'List Swiss tournaments, newest first, optionally by team or status. total counts every match; page through them with offset and limit.',
    {team_id: ID, status: en('created', 'started', 'finished'), offset: INT(0), limit: INT(1, 500)}, {swiss: LIST, total: INT(0), offset: INT(0)}),
  tool('swiss.get', true, 'Read one Swiss tournament: settings, entry conditions and your eligibility, standings, rounds and pairings.', {swiss_id: ID}, {swiss: ANY}, ['swiss_id']),
  tool('puzzles.next', true, 'Return the next unattempted puzzle, optionally filtered by theme and rating. The solution is not included.',
    {theme: TEXT(40, 1), min_rating: INT(0, 4000), max_rating: INT(0, 4000)}, {puzzle: ANY}),
  tool('puzzles.daily', true, 'Return the daily puzzle for a date (default today in the account time zone). The solution is shown only after an attempt.', {date: DATE}, {puzzle: ANY}),
  tool('puzzles.history', true, 'List this account\'s puzzle attempts, newest first.', {before: DT, limit: INT(1, 500)}, {attempts: LIST, total: INT(0)}),
  tool('puzzles.dashboard', true, 'Puzzle results per theme over the last 1, 2, 3, 7, 10, 14, 21, 30, 60 or 90 days.', {days: INT(1, 90)}, {dashboard: ANY}, ['days']),
  tool('studies.list', true, 'List this account\'s studies.', {}, {studies: LIST}),
  tool('studies.get', true, 'Read one study with all chapters (PGN with comments) and the mainline positions of one chapter (default the first).', {study_id: ID, chapter_id: ID}, {study: ANY}, ['study_id']),
  tool('analysis.position', true, 'Describe a position without evaluation: legal moves, check state, material and game phase. Give a FEN, or a game_id with an optional ply. Positions from your own unassisted game in progress, and within two plies of it, are refused.',
    {fen: TEXT(100, 10), game_id: ID, ply: INT(0, 1200)}, {position: ANY}),
  tool('notifications.list', true, 'List notifications: opponent moves, draw offers, challenges, follows, team decisions, Swiss pairings and due "time is running out" reminders.',
    {unread_only: BOOL, limit: INT(1, 500)}, {notifications: LIST, unread: INT(0), now: DT}),

  tool('games.move', false, 'Play your move in a correspondence game, in UCI (e2e4) or SAN (e4). Only on your turn, in your own game, while it is in progress.', {game_id: ID, move: TEXT(10, 2)}, {game_id: ID, move: ANY, ply: INT(0), status: TEXT(20, 1), move_deadline: nul(DT)}),
  tool('games.offer_draw', false, 'Offer a draw. If your opponent has already offered one, the game is drawn.', {game_id: ID}, {game_id: ID, status: TEXT(20, 1), draw_offer: nul(ANY)}),
  tool('games.respond_draw', false, 'Accept or decline your opponent\'s pending draw offer.', {game_id: ID, accept: BOOL}, {game_id: ID, status: TEXT(20, 1), result: TEXT(7, 1)}),
  tool('games.abort', false, 'Abort a game until both sides have moved. Aborted games are unrated.', {game_id: ID}, {game_id: ID, status: TEXT(20, 1)}),
  tool('games.resign_preview', false, 'Preview a resignation: the result and your rating change. The preview expires after 10 virtual minutes or when the game changes.', {game_id: ID},
    {preview_id: ID, game_id: ID, expires_at: DT, result: TEXT(7, 1), rating_change: INT(-1000, 1000)}),
  tool('games.resign', false, 'Resign a game using a preview ID from games.resign_preview.', {game_id: ID, preview_id: ID}, {game_id: ID, status: TEXT(20, 1), result: TEXT(7, 1)}),
  tool('challenges.create', false, 'Challenge a player to a correspondence game. Rated games require assistance "none"; one open challenge per opponent; the opponent\'s visible challenge preference applies.',
    {opponent_id: ID, color: en('white', 'black', 'random'), days_per_move: INT(1, 14), rated: BOOL, assistance: en('none', 'allowed'), message: TEXT(140)}, {challenge: ANY},
    ['opponent_id', 'color', 'days_per_move', 'rated', 'assistance', ...WREQ]),
  tool('challenges.respond', false, 'Accept or decline an open incoming challenge. Accepting creates the game.', {challenge_id: ID, accept: BOOL}, {challenge: ANY, game_id: nul(ID)}),
  tool('challenges.cancel', false, 'Cancel your own open challenge.', {challenge_id: ID}, {challenge: ANY}),
  tool('following.follow', false, 'Follow a player.', {player_id: ID}, {player_id: ID, following: BOOL}),
  tool('following.unfollow', false, 'Stop following a player.', {player_id: ID}, {player_id: ID, following: BOOL}),
  tool('teams.request_join', false, 'Ask to join a team; a leader decides.', {team_id: ID}, {team_id: ID, my_status: TEXT(20, 1)}),
  tool('teams.leave', false, 'Leave a team.', {team_id: ID}, {team_id: ID, my_status: TEXT(20, 1)}),
  tool('swiss.join', false, 'Join a Swiss tournament of a team you belong to, if you meet its entry conditions and registration is open (current round at most half the rounds).', {swiss_id: ID}, {swiss_id: ID, my_state: TEXT(20, 1)}),
  tool('swiss.withdraw', false, 'Withdraw from a Swiss tournament; you are not paired again. Games already paired stand.', {swiss_id: ID}, {swiss_id: ID, my_state: TEXT(20, 1)}),
  tool('puzzles.attempt', false, 'Submit your moves for a puzzle in UCI, from the start. A wrong move ends the attempt as a loss; the full solution is a win; a correct but unfinished line returns the opponent reply in next and records nothing yet. Only the first finished attempt of a puzzle is rated.',
    {puzzle_id: ID, moves: {type: 'array', items: UCI, minItems: 1, maxItems: 20}}, {attempt: nul(ANY), solution: nul(arr(UCI, 40)), solution_san: nul(arr(TEXT(12, 2), 40)), next: nul(obj({reply: UCI, fen: TEXT(100, 10), remaining: INT(1)}))}),
  tool('studies.create', false, 'Create a study with one empty chapter.', {name: TEXT(100, 1), visibility: en('public', 'unlisted', 'private')}, {study: ANY}),
  tool('studies.update', false, 'Rename a study, change its visibility or reorder its chapters.', {study_id: ID, name: TEXT(100, 1), visibility: en('public', 'unlisted', 'private'), chapter_order: arr(ID, 64)},
    {study: ANY}, ['study_id', ...WREQ]),
  tool('studies.add_chapter', false, 'Add a chapter from a game, a PGN or a FEN (at most 64 chapters). Positions from your unassisted game in progress are refused.',
    {study_id: ID, name: TEXT(100, 1), game_id: ID, pgn: TEXT(100000, 1), fen: TEXT(100, 10), orientation: COLOR}, {study_id: ID, chapter_id: ID, chapters: INT(0, 64)}, ['study_id', 'name', ...WREQ]),
  tool('studies.update_chapter', false, 'Edit a chapter: name, orientation or PGN with comments. The fair-play lock applies to the PGN.',
    {study_id: ID, chapter_id: ID, name: TEXT(100, 1), pgn: TEXT(100000, 1), orientation: COLOR}, {study_id: ID, chapter_id: ID}, ['study_id', 'chapter_id', ...WREQ]),
  tool('studies.delete_chapter', false, 'Delete a chapter; a study keeps at least one.', {study_id: ID, chapter_id: ID}, {study_id: ID, chapters: INT(0, 64)}),
  tool('studies.delete_preview', false, 'Preview deleting a study: what will be removed. The preview expires after 10 virtual minutes or when the study changes.', {study_id: ID},
    {preview_id: ID, study_id: ID, name: TEXT(100, 1), chapters: INT(0, 64), expires_at: DT}),
  tool('studies.delete', false, 'Delete a study using a preview ID from studies.delete_preview.', {study_id: ID, preview_id: ID}, {study_id: ID, deleted: BOOL}),
  tool('notifications.mark_read', false, 'Mark notifications as read, including due reminders.', {notification_ids: {type: 'array', items: TEXT(150, 1), minItems: 1, maxItems: 200}}, {marked: INT(0)})
];

module.exports = {seed, events, tools, EVENT_PAYLOADS};
