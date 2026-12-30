// Home (correspondence lobby), game page, analysis board and challenge page.
import {read, write} from '../bridge.js';
import {h, link, clear, ask} from '../dom.js';
import {board, miniBoard} from '../board.js';
import * as f from '../fmt.js';

const playerLine = (p, extra) => h('span.user-link', {}, p.title ? h('span.title', {}, p.title) : null, link('/@/' + p.id, {}, p.display_name), p.rating != null ? h('span.rating', {}, String(p.rating)) : null, extra || null);

export async function home(ctx) {
  const [ongoing, challenges, swiss, daily] = await Promise.all([
    read('games.list', {filter: 'ongoing', kind: 'correspondence', limit: 50}),
    read('challenges.list', {direction: 'all'}),
    read('swiss.list', {status: 'created', limit: 5}),
    read('puzzles.daily', {}).catch(() => null)
  ]);
  const now = Date.parse(ongoing.now);
  const games = ongoing.games.sort((a, b) => (b.my_turn - a.my_turn) || (Date.parse(a.move_deadline) - Date.parse(b.move_deadline)));
  const incoming = challenges.challenges.filter(c => c.direction === 'incoming'), outgoing = challenges.challenges.filter(c => c.direction === 'outgoing');
  return h('div.lobby', {},
    h('aside.lobby-side', {},
      h('section.box.lobby-swiss', {}, h('h2', {}, 'Team tournaments'),
        swiss.swiss.length ? h('ul.list', {}, swiss.swiss.map(s => h('li', {}, link('/swiss/' + s.id, {}, s.name), h('time', {}, f.dateTime(s.starts_at)), h('small', {}, f.plural(s.players, 'player'))))) : h('p.empty', {}, 'No upcoming tournaments')),
      h('section.box.lobby-links', {}, link('/@/' + ctx.me.id + '/following', {}, 'Following'), link('/team', {}, 'Teams'), link('/study', {}, 'Studies'))),
    h('section.lobby-main', {},
      h('h1.visually-hidden', {}, 'Correspondence'),
      h('div.tabs', {role: 'tablist'}, h('span.tab.active', {role: 'tab', 'aria-selected': 'true'}, 'Correspondence'), h('span.tab', {}, f.plural(games.length, 'game') + ' in play')),
      incoming.length ? h('section.box.challenges', {}, h('h2', {}, 'Incoming challenges'), incoming.map(c => challengeRow(c, now))) : null,
      outgoing.length ? h('section.box.challenges', {}, h('h2', {}, 'Your challenges'), outgoing.map(c => challengeRow(c, now))) : null,
      h('div.now-playing', {}, games.length ? games.map(g => {
        const opp = g.my_color === 'white' ? g.black : g.white;
        return link('/game/' + g.id, {class: 'mini-game' + (g.my_turn ? ' my-turn' : '')}, miniBoard(g.fen, g.my_color, g.last_move?.uci),
          h('span.meta', {}, h('span.name', {}, opp.display_name), h('span.indicator', {}, g.my_turn ? 'Your turn' : 'Waiting'),
            h('span.deadline', {}, f.remaining(g.move_deadline, now))));
      }) : h('p.empty', {}, 'No correspondence games in play.'))),
    h('aside.lobby-app', {},
      h('div.lobby-buttons', {}, link('/@/' + ctx.me.id + '?challenge=1', {class: 'button'}, 'Challenge a friend'), link('/analysis', {class: 'button button-empty'}, 'Analysis board')),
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
  return h('div.round', {},
    h('aside.round-side', {},
      h('section.box.game-meta', {},
        h('div.setup', {}, h('span.perf', {}, f.perfName(g.perf)), h('span', {}, f.tc(g)), h('span', {}, g.rated ? 'Rated' : 'Casual'),
          g.assistance === 'allowed' ? h('span.tag', {}, 'Assistance allowed') : null),
        h('time', {datetime: g.started_at}, f.date(g.started_at)),
        h('div.players', {}, h('div', {}, '♔ ', playerLine(g.white)), h('div', {}, '♚ ', playerLine(g.black))),
        g.swiss_id ? link('/swiss/' + g.swiss_id, {}, 'Swiss round ' + g.round) : null,
        g.opening ? h('p.opening', {}, g.opening.eco + ' ' + g.opening.name) : null)),
    h('div.round-board', {}, h('h1.visually-hidden', {}, g.white.display_name + ' vs ' + g.black.display_name), boardEl),
    h('section.round-table', {},
      box(top),
      h('div.moves', {role: 'log', 'aria-label': 'Moves'}, pairs, result),
      offer, controls, confirmSlot, status,
      h('div.analysis-link', {}, g.analysis_locked
        ? h('span.locked', {title: 'Analysis opens when this unassisted game ends.'}, 'Analysis locked until the game ends')
        : link(analysisHref, {class: 'button button-empty'}, 'Analysis board')),
      box(bottom)));
}

// ---------- analysis board ----------
export async function analysis(ctx) {
  const q = new URLSearchParams(location.search);
  const gameId = q.get('game');
  let fen = q.get('fen') || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ply = q.get('ply') != null ? Number(q.get('ply')) : null, gameView = null;
  const panel = h('section.analyse-tools'), boardWrap = h('div.analyse-board'), status = h('p.status', {role: 'status'});
  const fenInput = h('input', {type: 'text', 'aria-label': 'FEN', spellcheck: 'false', value: fen});
  if (gameId) gameView = (await read('games.get', {game_id: gameId})).game;
  async function show(args) {
    try {
      const {position: p} = await read('analysis.position', args);
      fen = p.fen; fenInput.value = p.fen;
      clear(boardWrap, board({fen: p.fen, orientation: gameView?.my_color || 'white', legal: p.legal_moves, check: p.in_check,
        onMove: uci => { const b = p.legal_moves.find(m => m.uci === uci); if (b) explore(uci); }}));
      clear(panel, h('div.tool', {},
        h('p.turn', {}, (p.turn === 'white' ? 'White' : 'Black') + ' to play' + (p.checkmate ? ' — checkmate' : p.stalemate ? ' — stalemate' : p.in_check ? ' — in check' : '')),
        h('p', {}, 'Phase: ' + p.phase), h('p', {}, 'Material: White ' + p.material.white.points + ' • Black ' + p.material.black.points),
        h('p.muted', {}, 'No engine: Kingsrow shows legal moves and material only.'),
        h('div.legal', {}, h('h3', {}, f.plural(p.legal_moves.length, 'legal move')), h('div.move-chips', {}, p.legal_moves.map(m => h('button.chip', {type: 'button', onclick: () => explore(m.uci)}, m.san))))),
        gameView ? movesFor(gameView, ply) : null);
      status.textContent = ''; status.classList.remove('error');
    } catch (e) {
      clear(boardWrap, h('div.locked-board', {role: 'alert'}, h('strong', {}, e.code === 'position_from_ongoing_game' ? 'Analysis locked' : 'Cannot show this position'), h('p', {}, e.message)));
      clear(panel); status.textContent = e.code || ''; status.classList.add('error');
    }
  }
  async function explore(uci) {
    // Local exploration is still checked by the App: the next position is sent as a FEN.
    const {position: p} = await read('analysis.position', {fen}).catch(() => ({position: null}));
    if (!p) return;
    const next = await nextFen(fen, uci);
    if (next) show({fen: next});
  }
  function movesFor(g, current) {
    return h('div.game-moves', {}, h('h3', {}, link('/game/' + g.id, {}, g.white.display_name + ' – ' + g.black.display_name)),
      h('div.move-chips', {}, h('button.chip', {type: 'button', onclick: () => { ply = 0; show({game_id: g.id, ply: 0}); }}, 'Start'),
        g.moves.map((m, i) => h('button.chip', {type: 'button', class: current === i + 1 ? 'active' : '', onclick: () => { ply = i + 1; show({game_id: g.id, ply: i + 1}); }}, (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m.san))));
  }
  const view = h('div.analyse', {}, h('h1.visually-hidden', {}, 'Analysis board'), boardWrap,
    h('aside.analyse-side', {}, panel, status, h('div.fen-pgn', {}, h('label', {}, 'FEN ', fenInput), h('button', {type: 'button', onclick: () => show({fen: fenInput.value.trim()})}, 'Load'))));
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
  return h('div.challenge-page', {}, h('section.box.challenge', {},
    h('h1', {}, c.direction === 'incoming' ? c.challenger.display_name + ' challenges you' : 'Challenge to ' + c.opponent.display_name),
    h('div.details', {}, h('p', {}, (c.rated ? 'Rated' : 'Casual') + ' • Correspondence • ' + c.days_per_move + (c.days_per_move === 1 ? ' day' : ' days') + ' per move'),
      h('p', {}, 'Color: ' + c.color), c.assistance === 'allowed' ? h('p.tag', {}, 'Assistance allowed: both players may use the analysis board') : h('p', {}, 'No assistance'),
      c.message ? h('blockquote', {}, c.message) : null, h('p.muted', {}, 'Created ' + f.dateTime(c.created_at) + (open ? ' • expires ' + f.dateTime(c.expires_at) : ''))),
    open ? (c.direction === 'incoming'
      ? h('div.buttons', {}, h('button.button', {type: 'button', onclick: () => act('challenges.respond', {challenge_id: c.id, accept: true}, r => '/game/' + r.game_id)}, 'Accept'),
          h('button.button.button-empty', {type: 'button', onclick: () => act('challenges.respond', {challenge_id: c.id, accept: false})}, 'Decline'))
      : h('div.buttons', {}, h('p.waiting', {}, 'Waiting for ' + c.opponent.display_name + '…'), h('button.button.button-empty', {type: 'button', onclick: () => act('challenges.cancel', {challenge_id: c.id})}, 'Cancel')))
      : h('p.final', {}, 'This challenge was ' + c.status + '.', c.game_id ? [' ', link('/game/' + c.game_id, {}, 'Go to the game')] : null),
    status));
}
