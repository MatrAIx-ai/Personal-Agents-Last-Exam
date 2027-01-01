// Home (correspondence lobby), game page, analysis board and challenge page.
import {read, write} from '../bridge.js';
import {h, link, clear, ask} from '../dom.js';
import {board, miniBoard} from '../board.js';
import * as f from '../fmt.js';
import {notificationHref, notificationTitle, notificationText} from '../notify.js';

const playerLine = (p, extra) => h('span.user-link', {}, p.title ? h('span.title', {}, p.title) : null, link('/@/' + p.id, {}, p.display_name), p.rating != null ? h('span.rating', {}, String(p.rating)) : null, extra || null);

export async function home(ctx) {
  const [ongoing, challenges, swiss, daily, notes, studies] = await Promise.all([
    read('games.list', {filter: 'ongoing', kind: 'correspondence', limit: 50}),
    read('challenges.list', {direction: 'all'}),
    read('swiss.list', {status: 'created', limit: 5}),
    read('puzzles.daily', {}).catch(() => null),
    read('notifications.list', {limit: 5}),
    read('studies.list')
  ]);
  const now = Date.parse(ongoing.now);
  const games = ongoing.games.sort((a, b) => (b.my_turn - a.my_turn) || (Date.parse(a.move_deadline) - Date.parse(b.move_deadline)));
  const incoming = challenges.challenges.filter(c => c.direction === 'incoming'), outgoing = challenges.challenges.filter(c => c.direction === 'outgoing');
  const myTurn = games.filter(g => g.my_turn).length;
  // As on Lichess's home: side column, the play panel with a timeline and cards under it, and the play buttons.
  return h('div.lobby', {},
    h('aside.lobby-side', {},
      h('section.box.lobby-swiss', {}, h('h2', {}, 'Team tournaments'),
        swiss.swiss.length ? h('ul.list', {}, swiss.swiss.map(s => h('li', {}, link('/swiss/' + s.id, {}, s.name), h('time', {}, f.dateTime(s.starts_at)), h('small', {}, f.plural(s.players, 'player'))))) : h('p.empty', {}, 'No upcoming tournaments')),
      h('section.box.lobby-links', {}, link('/@/' + ctx.me.id + '/following', {}, 'Following'), link('/team', {}, 'Teams'), link('/study', {}, 'Studies'), link('/training/dashboard/30', {}, 'Puzzle dashboard'))),
    h('section.lobby-main', {},
      h('h1.visually-hidden', {}, 'Correspondence'),
      h('div.tabs', {role: 'tablist'}, h('span.tab', {}, 'Correspondence'), h('span.tab.active', {role: 'tab', 'aria-selected': 'true'}, f.plural(games.length, 'game') + ' in play')),
      h('div.lobby-app.box', {},
        incoming.length ? h('section.challenges', {}, h('h2', {}, 'Incoming challenges'), incoming.map(c => challengeRow(c, now))) : null,
        outgoing.length ? h('section.challenges', {}, h('h2', {}, 'Your challenges'), outgoing.map(c => challengeRow(c, now))) : null,
        h('div.now-playing', {}, games.length ? games.map(g => {
          const opp = g.my_color === 'white' ? g.black : g.white;
          return link('/game/' + g.id, {class: 'mini-game' + (g.my_turn ? ' my-turn' : '')}, miniBoard(g.fen, g.my_color, g.last_move?.uci),
            h('span.meta', {}, h('span.name', {}, opp.display_name), h('span.indicator', {}, g.my_turn ? 'Your turn' : 'Waiting'),
              h('span.deadline', {}, f.remaining(g.move_deadline, now))));
        }) : h('p.empty', {}, 'No correspondence games in play.'))),
      h('section.box.timeline', {}, h('h2', {}, 'Recent activity'),
        notes.notifications.length ? h('ol.entries', {}, notes.notifications.map(n => h('li', {}, link(notificationHref(n), {class: 'entry' + (n.read ? '' : ' unread')},
          h('time', {datetime: n.at}, f.ago(n.at, now)), h('strong', {}, notificationTitle(n)), h('span', {}, notificationText(n)))))) : h('p.empty', {}, 'Nothing yet.')),
      studies.studies.length ? h('div.lobby-studies', {}, studies.studies.slice(0, 3).map(s => link('/study/' + s.id, {class: 'study-card'}, h('h2', {}, s.name),
        h('p', {}, f.plural(s.chapters, 'chapter') + ' • ' + s.visibility), h('time', {}, 'Updated ' + f.date(s.updated_at))))) : null),
    h('aside.lobby-play', {},
      h('div.lobby-buttons', {}, link('/challenge/new', {class: 'button'}, 'Challenge a friend'), link('/analysis', {class: 'button button-empty'}, 'Analysis board'), link('/training', {class: 'button button-empty'}, 'Puzzles')),
      h('p.lobby-counts', {}, h('strong', {}, String(myTurn)), ' of ', h('strong', {}, String(games.length)), ' games wait for your move'),
      daily ? h('section.box.daily-puzzle', {}, link('/training/daily', {class: 'daily'}, miniBoard(boardAfter(daily.puzzle), sideToPlay(daily.puzzle)), h('span', {}, 'Puzzle of the day'), h('small', {}, (sideToPlay(daily.puzzle) === 'white' ? 'White' : 'Black') + ' to play'))) : null));
}

function challengeRow(c, now) {
  return link('/challenge/' + c.id, {class: 'challenge-row'}, h('span.user', {}, c.opponent.display_name), h('span', {}, (c.rated ? 'Rated' : 'Casual') + ' • ' + c.days_per_move + 'd/move'),
    c.assistance === 'allowed' ? h('span.tag', {}, 'Assistance allowed') : null, h('span.muted', {}, 'expires in ' + f.remaining(c.expires_at, now)));
}

export const boardAfter = p => p.after_fen;
export const sideToPlay = p => p.player_color;

// ---------- game page ----------
export async function game(ctx, id) {
  const {game: g, now} = await read('games.get', {game_id: id});
  const orientation = g.my_color || 'white';
  const top = orientation === 'white' ? 'black' : 'white', bottom = orientation;
  const status = h('p.status', {role: 'status'}), confirmSlot = h('div.confirm-slot');
  const refresh = () => ctx.render();
  async function act(name, args) {
    try { await write(name, {game_id: g.id, ...args}); await refresh(); }
    catch (e) { status.textContent = e.message; status.classList.add('error'); }
  }
  const playable = g.status === 'started' && !!g.my_color;
  const boardEl = board({fen: g.fen, orientation, lastMove: g.last_move?.uci, check: g.in_check, legal: g.my_turn ? g.legal_moves : [], onMove: g.my_turn ? uci => act('games.move', {move: uci}) : null});
  const clock = color => {
    if (g.kind !== 'correspondence') return h('div.clock', {}, f.tc(g));
    const running = g.status === 'started' && g.turn === color;
    // As on Lichess, the side to move shows its time left; the other side its full allowance.
    return h('div.clock', {class: running ? 'running' : ''}, running ? f.remaining(g.move_deadline, Date.parse(now)) : f.plural(g.days_per_move, 'day'));
  };
  const box = color => h('div.player-box', {class: color}, playerLine(g[color], g[color].rating_diff != null ? h('span.diff', {class: g[color].rating_diff >= 0 ? 'good' : 'bad'}, f.diff(g[color].rating_diff)) : null), clock(color));
  const pairs = [];
  for (let i = 0; i < g.moves.length; i += 2) pairs.push(h('div.move-pair', {}, h('span.index', {}, String(i / 2 + 1)), h('span.move', {title: f.dateTime(g.moves[i].played_at)}, g.moves[i].san),
    g.moves[i + 1] ? h('span.move', {title: f.dateTime(g.moves[i + 1].played_at)}, g.moves[i + 1].san) : h('span.move.empty')));
  const offerFromOpponent = g.draw_offer && g.draw_offer.by !== g.my_color;
  const controls = playable ? h('div.controls', {},
    g.ply < 2 ? h('button', {type: 'button', onclick: () => act('games.abort', {})}, 'Abort') : null,
    offerFromOpponent ? null : h('button', {type: 'button', disabled: g.draw_offer?.by === g.my_color, onclick: () => act('games.offer_draw', {})}, g.draw_offer?.by === g.my_color ? 'Draw offer sent' : 'Offer draw'),
    h('button', {type: 'button', onclick: async () => {
      try {
        const p = await write('games.resign_preview', {game_id: g.id});
        ask(confirmSlot, 'Resign this game? Result ' + p.result + (g.rated ? ', rating ' + f.diff(p.rating_change) : '') + '.', 'Resign', () => act('games.resign', {preview_id: p.preview_id}));
      } catch (e) { status.textContent = e.message; status.classList.add('error'); }
    }}, 'Resign')) : null;
  const offer = playable && offerFromOpponent ? h('div.draw-offer', {}, h('p', {}, 'Your opponent offers a draw'),
    h('button', {type: 'button', onclick: () => act('games.respond_draw', {accept: true})}, 'Accept'), h('button', {type: 'button', onclick: () => act('games.respond_draw', {accept: false})}, 'Decline')) : null;
  const result = g.status !== 'started' && g.status !== 'playing' ? h('div.result', {}, h('strong', {}, g.result), h('span', {}, f.statusText(g))) : null;
  const analysisHref = '/analysis?game=' + encodeURIComponent(g.id);
  // Lichess shows the series between the two players (its crosstable); here, the owner's last games with this opponent.
  const opponent = g.my_color ? g[g.my_color === 'white' ? 'black' : 'white'] : null;
  const series = opponent ? (await read('games.list', {opponent_id: opponent.id, filter: 'finished', limit: 8}).catch(() => null)) : null;
  return h('div.round', {},
    h('aside.round-side', {},
      h('section.box.game-meta', {},
        h('div.setup', {}, h('span.perf', {}, f.perfName(g.perf)), h('span', {}, f.tc(g)), h('span', {}, g.rated ? 'Rated' : 'Casual'),
          g.assistance === 'allowed' ? h('span.tag', {}, 'Assistance allowed') : null),
        h('time', {datetime: g.started_at}, f.date(g.started_at)),
        h('div.players', {}, h('div', {}, '♔ ', playerLine(g.white)), h('div', {}, '♚ ', playerLine(g.black))),
        g.swiss_id ? link('/swiss/' + g.swiss_id, {}, 'Swiss round ' + g.round) : null,
        g.opening ? h('p.opening', {}, g.opening.eco + ' ' + g.opening.name) : null),
      series ? seriesBox(series, opponent, g.my_color === 'white' ? g.white.id : g.black.id) : null),
    h('div.round-board', {}, h('h1.visually-hidden', {}, g.white.display_name + ' vs ' + g.black.display_name), boardEl),
    h('section.round-table', {},
      box(top),
      h('div.moves', {role: 'log', 'aria-label': 'Moves'}, pairs, g.no_moves_note ? h('p.no-moves-note', {}, g.no_moves_note) : null, result),
      offer, controls, confirmSlot, status,
      h('div.analysis-link', {}, g.analysis_locked
        ? h('span.locked', {title: 'Analysis opens when this unassisted game ends.'}, 'Analysis locked until the game ends')
        : link(analysisHref, {class: 'button button-empty'}, 'Analysis board')),
      box(bottom)));
}

function seriesBox(series, opponent, meId) {
  let mine = 0;
  const played = series.games.filter(x => x.status !== 'aborted'); // an aborted game has no result to count
  const rows = played.map(x => {
    const color = x.white.id === meId ? 'white' : 'black';
    const score = !x.winner ? 0.5 : x.winner === color ? 1 : 0;
    mine += score;
    return h('li', {}, link('/game/' + x.id, {}, h('span.result', {class: score === 1 ? 'win' : score === 0 ? 'loss' : 'draw'}, score === 1 ? 'Won' : score === 0 ? 'Lost' : 'Drawn'),
      ' ' + f.statusText(x)), h('time', {}, f.date(x.ended_at)));
  });
  const half = n => String(Math.floor(n)) + (n % 1 ? '½' : '');
  return h('section.box.series', {}, h('h2', {}, 'Your games with ' + opponent.display_name),
    played.length ? [h('p.series-score', {}, 'You ' + half(mine) + ' – ' + half(played.length - mine) + ' ' + opponent.display_name + ' in the last ' + f.plural(played.length, 'game')),
      h('ul.list.series-games', {}, rows)] : h('p.empty', {}, 'No finished games yet.'));
}

// ---------- analysis board ----------
// Laid out as Lichess's analysis board: a small box on the left, the board with FEN and PGN under it,
// and on the right a position bar (where Lichess shows its engine) and the move table. The legal moves,
// which Lichess does not list, go under the board.
export async function analysis(ctx) {
  const q = new URLSearchParams(location.search);
  const gameId = q.get('game');
  let fen = q.get('fen') || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ply = q.get('ply') != null ? Number(q.get('ply')) : null, gameView = null;
  const panel = h('section.analyse-tools'), movesPanel = h('div.analyse-moves'), legalPanel = h('div.legal'), controls = h('div.analyse-controls');
  const boardWrap = h('div.analyse-board'), status = h('p.status', {role: 'status'});
  const fenInput = h('input', {type: 'text', 'aria-label': 'FEN', spellcheck: 'false', value: fen});
  if (gameId) gameView = (await read('games.get', {game_id: gameId})).game;
  const last = gameView ? gameView.moves.length : 0;
  async function show(args) {
    try {
      const {position: p} = await read('analysis.position', args);
      fen = p.fen; fenInput.value = p.fen;
      clear(boardWrap, board({fen: p.fen, orientation: gameView?.my_color || 'white', legal: p.legal_moves, check: p.in_check,
        onMove: uci => { const b = p.legal_moves.find(m => m.uci === uci); if (b) explore(uci); }}));
      clear(panel, h('p.turn', {}, (p.turn === 'white' ? 'White' : 'Black') + ' to play' + (p.checkmate ? ' — checkmate' : p.stalemate ? ' — stalemate' : p.in_check ? ' — in check' : '')),
        h('p.facts', {}, p.phase[0].toUpperCase() + p.phase.slice(1) + ' • Material ' + p.material.white.points + '–' + p.material.black.points),
        h('p.muted', {}, 'No engine: legal moves and material only'));
      // at < 0: a position explored off the game's moves; only First and Last lead back to the game.
      const at = ply == null ? last : ply, off = at < 0;
      clear(movesPanel, gameView ? moveTable(gameView, at) : h('p.muted.no-moves', {}, 'Play a legal move to explore from this position.'));
      clear(controls, gameView ? [['First move', '⏮', 0, !off && at === 0], ['Previous move', '◀', at - 1, off || at === 0], ['Next move', '▶', at + 1, off || at === last], ['Last move', '⏭', last, !off && at === last]]
        .map(([label, icon, n, disabled]) => h('button', {type: 'button', 'aria-label': label, title: label, disabled, onclick: () => go(n)}, icon)) : null);
      clear(legalPanel, h('h3', {}, f.plural(p.legal_moves.length, 'legal move')), h('div.move-chips', {}, p.legal_moves.map(m => h('button.chip', {type: 'button', onclick: () => explore(m.uci)}, m.san))));
      status.textContent = ''; status.classList.remove('error');
    } catch (e) {
      clear(boardWrap, h('div.locked-board', {role: 'alert'}, h('strong', {}, e.code === 'position_from_ongoing_game' ? 'Analysis locked' : 'Cannot show this position'), h('p', {}, e.message)));
      clear(panel, h('p.turn', {}, 'No position')); clear(movesPanel); clear(controls); clear(legalPanel); status.textContent = e.code || ''; status.classList.add('error');
    }
  }
  function go(n) { ply = n; show({game_id: gameView.id, ply: n}); }
  async function explore(uci) {
    // Local exploration is still checked by the App: the next position is sent as a FEN.
    const {position: p} = await read('analysis.position', {fen}).catch(() => ({position: null}));
    if (!p) return;
    const next = await nextFen(fen, uci);
    if (next) { ply = -1; show({fen: next}); }
  }
  function moveTable(g, current) {
    const move = i => h('button.move', {type: 'button', class: current === i + 1 ? 'active' : '', onclick: () => go(i + 1)}, g.moves[i].san);
    const rows = [];
    for (let i = 0; i < g.moves.length; i += 2) rows.push(h('div.move-pair', {}, h('span.index', {}, String(i / 2 + 1)), move(i), g.moves[i + 1] ? move(i + 1) : h('span.move.empty')));
    return h('div.moves', {role: 'list', 'aria-label': 'Moves'}, rows);
  }
  const pgn = gameView ? h('label.pgn', {}, h('span', {}, 'PGN'), h('textarea', {readonly: true, rows: 4, spellcheck: 'false', 'aria-label': 'PGN'},
    '[White "' + gameView.white.display_name + '"]\n[Black "' + gameView.black.display_name + '"]\n[Result "' + (gameView.result || '*') + '"]\n\n' +
    gameView.moves.map((m, i) => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m.san).join(' ') + (gameView.no_moves_note ? '{ ' + gameView.no_moves_note + ' }' : '') + ' ' + (gameView.result || '*'))) : null;
  const view = h('div.analyse', {}, h('h1.visually-hidden', {}, 'Analysis board'),
    h('aside.analyse-meta', {}, h('section.analyse-game.box', {}, gameView ? link('/game/' + gameView.id, {}, gameView.white.display_name + ' – ' + gameView.black.display_name) : 'Free analysis')),
    h('div.analyse-main', {}, boardWrap, status,
      h('div.fen-pgn', {}, h('div.fen-row', {}, h('label', {}, h('span', {}, 'FEN'), fenInput), h('button.button.button-empty', {type: 'button', onclick: () => { ply = -1; show({fen: fenInput.value.trim()}); }}, 'Load')), pgn), legalPanel),
    h('aside.analyse-side', {}, h('section.analyse-box', {}, panel, movesPanel), controls));
  await show(gameId ? {game_id: gameId, ...(ply != null ? {ply} : {})} : {fen});
  return view;
}

// Applying a move to a FEN for exploration uses the App: the legal move list already
// carries the SAN, and the next FEN comes from analysis.position on that move's result.
async function nextFen(fen, uci) {
  const {applyUci} = await import('../fen.js');
  return applyUci(fen, uci);
}

// ---------- challenge page ----------
export async function challenge(ctx, id) {
  const list = await read('challenges.list', {status: 'all'});
  const c = list.challenges.find(x => x.id === id);
  if (!c) throw Object.assign(new Error('No challenge with that ID.'), {code: 'not_found'});
  const status = h('p.status', {role: 'status'});
  const act = async (name, args, after) => { try { const r = await write(name, args); after ? ctx.go(after(r)) : ctx.render(); } catch (e) { status.textContent = e.message; } };
  const open = c.status === 'open';
  const cap = x => x[0].toUpperCase() + x.slice(1);
  const side = c.color === 'random' ? 'Random side' : (c.direction === 'outgoing' ? 'You play ' : c.challenger.display_name + ' plays ') + cap(c.color);
  // Laid out as Lichess's challenge page: the game's terms in a band, then panels, then the answer buttons.
  return h('div.challenge-page', {}, h('section.box.challenge', {},
    h('h1', {}, c.direction === 'incoming' ? c.challenger.display_name + ' challenges you' : 'Challenge to ' + c.opponent.display_name),
    h('div.challenge-terms', {}, h('div.terms-main', {}, h('span.terms-icon', {'aria-hidden': 'true'}), h('div', {}, h('strong', {}, 'Correspondence'), h('span', {}, f.plural(c.days_per_move, 'day') + ' per move'))),
      h('div.terms-side', {}, h('span', {}, side), h('span', {}, c.rated ? 'Rated' : 'Casual'))),
    h('div.challenge-panels', {},
      h('section.opponent.panel', {}, h('h2', {}, c.direction === 'incoming' ? 'Challenger' : 'Opponent'), h('p', {}, link('/@/' + c.opponent.id, {}, c.opponent.display_name)),
        h('p.muted', {}, c.direction === 'incoming' ? 'Accepting starts the game at once.' : 'They can accept or decline until the challenge expires.')),
      h('section.message.panel', {}, h('h2', {}, 'Message'), c.message ? h('blockquote', {}, c.message) : h('p.muted', {}, 'No message.')),
      h('section.assistance.panel', {}, h('h2', {}, 'Analysis board'), c.assistance === 'allowed' ? h('p.tag', {}, 'Assistance allowed: both players may use the analysis board') : h('p', {}, 'No assistance: analysis opens when the game ends.')),
      h('section.dates.panel', {}, h('h2', {}, 'Dates'), h('p', {}, 'Created ' + f.dateTime(c.created_at)), h('p', {}, open ? 'Expires ' + f.dateTime(c.expires_at) : cap(c.status) + (c.answered_at ? ' ' + f.dateTime(c.answered_at) : '')))),
    open ? (c.direction === 'incoming'
      ? h('div.buttons', {}, h('button.button', {type: 'button', onclick: () => act('challenges.respond', {challenge_id: c.id, accept: true}, r => '/game/' + r.game_id)}, 'Accept'),
          h('button.button.button-empty', {type: 'button', onclick: () => act('challenges.respond', {challenge_id: c.id, accept: false})}, 'Decline'))
      : h('div.buttons', {}, h('p.waiting', {}, 'Waiting for ' + c.opponent.display_name + '…'), h('button.button.button-empty', {type: 'button', onclick: () => act('challenges.cancel', {challenge_id: c.id})}, 'Cancel')))
      : h('p.final', {}, 'This challenge was ' + c.status + '.', c.game_id ? [' ', link('/game/' + c.game_id, {}, 'Go to the game')] : null),
    status));
}
