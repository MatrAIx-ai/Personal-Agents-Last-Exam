// Puzzle trainer (next or daily puzzle) and puzzle dashboard.
import {read, write} from '../bridge.js';
import {h, link, clear} from '../dom.js';
import {board} from '../board.js';
import * as f from '../fmt.js';

export async function puzzle(ctx, mode) {
  const {puzzle: p} = mode === 'daily' ? await read('puzzles.daily', {}) : await read('puzzles.next', {});
  const wrap = h('div.puzzle-board'), feedback = h('div.puzzle-feedback', {role: 'status'});
  const moves = [];
  let fen = p.after_fen, last = p.initial_move, done = false;
  async function draw() {
    const legal = done ? [] : (await read('analysis.position', {fen}).catch(() => ({position: {legal_moves: []}}))).position.legal_moves;
    clear(wrap, board({fen, orientation: p.player_color, lastMove: last, legal, onMove: done ? null : play}));
  }
  async function play(uci) {
    moves.push(uci);
    try {
      const r = await write('puzzles.attempt', {puzzle_id: p.id, moves});
      if (r.next) {
        fen = r.next.fen; last = r.next.reply;
        clear(feedback, h('p.good', {}, 'Best move! Keep going…'));
        return draw();
      }
      done = true;
      const a = r.attempt;
      clear(feedback, h('div', {class: a.win ? 'good' : 'bad'}, h('strong', {}, a.win ? 'Success!' : 'Puzzle failed'),
        a.rated ? h('p', {}, 'Puzzle rating ' + a.rating_after + ' (' + f.diff(a.rating_after - a.rating_before) + ')') : h('p.muted', {}, 'Already played: not rated'),
        h('p', {}, 'Solution: ' + (r.solution_san || r.solution).join(' ')), link('/training', {class: 'button'}, 'Next puzzle')));
      fen = solutionFen(p, r.solution); last = r.solution[r.solution.length - 1];
      draw();
    } catch (e) { moves.pop(); clear(feedback, h('p.bad', {}, e.message)); }
  }
  await draw();
  clear(feedback, h('p', {}, h('strong', {}, 'Your turn'), ' Find the best move for ' + p.player_color + '.'));
  return h('div.puzzle', {},
    h('aside.puzzle-side', {}, h('section.box.puzzle-info', {}, h('h1', {}, mode === 'daily' ? 'Puzzle of the day' : 'Puzzle ' + p.id),
      h('p', {}, 'Rating: ', h('strong', {}, String(p.rating))), h('p', {}, f.plural(p.plays, 'play')),
      h('div.themes', {}, p.themes.map(t => h('span.tag', {}, t))), p.daily_date ? h('p', {}, f.date(p.daily_date + 'T12:00:00Z')) : null),
      h('nav.box.subnav', {}, link('/training', {}, 'Next puzzle'), link('/training/daily', {}, 'Puzzle of the day'), link('/training/dashboard/30', {}, 'Dashboard'))),
    wrap, h('section.puzzle-tools.box', {}, feedback));
}

function solutionFen(p, solution) {
  // Display only: replays the solution locally after the attempt has ended.
  return p.after_fen && solution.length ? solution.reduce((fen, uci) => applyLocal(fen, uci), p.after_fen) : p.after_fen;
}
let applyLocal = (fen) => fen;
import('../fen.js').then(m => { applyLocal = m.applyUci; });

// Dashboard as on Lichess: the period's figures as tiles; theme tables on their own pages (improvement areas, strengths).
const VIEWS = [['dashboard', 'Dashboard'], ['improvementAreas', 'Improvement areas'], ['strengths', 'Strengths']];
export async function dashboard(ctx, days, view = 'dashboard') {
  const {dashboard: d} = await read('puzzles.dashboard', {days});
  const base = '/training/dashboard/' + days;
  const solved = t => t.wins / t.puzzles;
  const themes = d.themes.filter(t => t.puzzles >= 2).sort(view === 'strengths' ? (a, b) => solved(b) - solved(a) || b.puzzles - a.puzzles : (a, b) => solved(a) - solved(b) || b.puzzles - a.puzzles);
  const title = VIEWS.find(([k]) => k === view)[1];
  const tile = (cls, value, label) => h('div.metric', {class: cls}, h('strong', {}, value), h('span', {}, label));
  const body = view === 'dashboard'
    ? [h('div.metrics', {}, tile('played', String(d.puzzles), 'Played'), tile('rating', String(d.rating ?? '—'), 'Puzzle rating'),
        tile('solved', d.puzzles ? Math.round(100 * d.wins / d.puzzles) + '%' : '—', 'Solved'), tile('failed', String(d.puzzles - d.wins), 'Failed')),
      d.puzzles ? h('p.dashboard-links', {}, 'Themes: ', link(base + '/improvementAreas', {}, 'improvement areas'), ' • ', link(base + '/strengths', {}, 'strengths'), ' (' + f.plural(d.themes.length, 'theme') + ' played)')
        : h('p.empty', {}, 'No puzzles played in this period.')]
    : themes.length ? h('table.slist.themes', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Theme'), h('th', {}, 'Puzzles'), h('th', {}, 'Solved'), h('th', {}, ''))),
        h('tbody', {}, themes.map(t => {
          const bar = h('span.bar-fill');
          bar.style.width = Math.round(100 * solved(t)) + '%';
          return h('tr', {}, h('td', {}, t.theme), h('td', {}, String(t.puzzles)), h('td', {}, Math.round(100 * solved(t)) + '%'), h('td.bar', {}, bar));
        }))) : h('p.empty', {}, 'Play at least two puzzles of a theme to see it here.');
  return h('div.page-menu', {},
    h('aside.page-menu-side', {}, h('nav.subnav', {}, link('/training', {}, 'Puzzles'), link('/training/daily', {}, 'Puzzle of the day'),
      VIEWS.map(([k, label]) => link(base + (k === 'dashboard' ? '' : '/' + k), {class: k === view ? 'active' : ''}, label)))),
    h('section.page-menu-main.box.puzzle-dashboard', {},
      h('div.dashboard-head', {}, h('div', {}, h('h1', {}, view === 'dashboard' ? 'Puzzle dashboard' : title), h('p.muted', {}, 'Your puzzles in the last ' + f.plural(days, 'day'))),
        h('select', {'aria-label': 'Period', onchange: e => ctx.go('/training/dashboard/' + e.target.value + (view === 'dashboard' ? '' : '/' + view))},
          [1, 2, 3, 7, 10, 14, 21, 30, 60, 90].map(n => h('option', {value: n, selected: n === days}, n === 1 ? '1 day' : n + ' days')))),
      body));
}
