// Swiss tournament page: settings and entry conditions, join/withdraw, standings, rounds.
import {read, write} from '../bridge.js';
import {h, link} from '../dom.js';
import * as f from '../fmt.js';

export async function swiss(ctx, id) {
  const {swiss: s} = await read('swiss.get', {swiss_id: id});
  const status = h('p.status', {role: 'status'});
  const act = async name => { try { await write(name, {swiss_id: s.id}); ctx.render(); } catch (e) { status.textContent = e.message; } };
  const myRow = s.standings.find(r => r.player_id === ctx.me.id);
  const conditions = [s.conditions.min_rated_games != null ? 'At least ' + s.conditions.min_rated_games + ' rated ' + f.perfName(s.perf) + ' games' : null,
    s.conditions.min_rating != null ? 'Rated ≥ ' + s.conditions.min_rating + ' in ' + f.perfName(s.perf) : null,
    s.conditions.max_rating != null ? 'Rated ≤ ' + s.conditions.max_rating + ' in ' + f.perfName(s.perf) : null].filter(Boolean);
  const join = s.my_state === 'active'
    ? (s.status !== 'finished' ? h('button.button.button-empty', {type: 'button', onclick: () => act('swiss.withdraw')}, 'Withdraw') : null)
    : s.registration_open ? h('button.button', {type: 'button', disabled: !s.can_join, title: s.can_join ? '' : 'You cannot join this tournament.', onclick: () => act('swiss.join')}, s.my_state === 'absent' ? 'Rejoin' : 'Join') : null;
  const lastRound = s.rounds[s.rounds.length - 1];
  const myPairing = lastRound?.pairings.find(p => p.white.id === ctx.me.id || p.black.id === ctx.me.id);
  return h('div.swiss', {},
    h('aside.swiss-side', {}, h('section.box.swiss-info', {},
      h('h2', {}, f.perfName(s.perf) + ' • ' + s.clock.limit_s / 60 + '+' + s.clock.increment_s),
      h('p', {}, f.plural(s.nb_rounds, 'round') + ' Swiss' + (s.rated ? ' • Rated' : ' • Casual')),
      h('p', {}, 'Starts ' + f.dateTime(s.starts_at)),
      h('p', {}, 'Team: ', link('/team/' + s.team_id, {}, s.team_name || 'Hosting team')),
      conditions.length ? h('ul.conditions', {}, conditions.map(c => h('li', {class: s.entry_failures.some(x => c.includes(String(x.required))) ? 'fail' : 'ok'}, c))) : null,
      s.team_member ? null : h('p.fail', {}, 'Only members of the hosting team can join.'),
      s.entry_failures.length ? h('p.fail', {}, 'You do not meet the entry conditions.') : null)),
    h('section.swiss-main.box', {},
      h('div.swiss-head', {}, h('h1', {}, s.name), h('span.round-label', {}, s.status === 'created' ? 'Starting soon' : s.status === 'finished' ? 'Finished' : 'Round ' + s.round + '/' + s.nb_rounds), join),
      status,
      s.status === 'created' ? h('p.starts', {}, 'Round 1 starts ' + f.dateTime(s.starts_at)) : null,
      myPairing && s.status === 'started' ? h('p.my-pairing', {}, 'Your round ' + lastRound.round + ' game: ',
        link('/game/' + myPairing.game_id, {}, myPairing.white.display_name + ' vs ' + myPairing.black.display_name), ' (' + (myPairing.white.id === ctx.me.id ? 'White' : 'Black') + '), started ' + f.time(lastRound.started_at)) : null,
      myRow ? h('p.my-rank', {}, 'Your rank: ' + myRow.rank + ' • ' + f.plural(myRow.points, 'point')) : null,
      h('table.slist.standings', {}, h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Player'), h('th', {}, 'Points'), h('th', {}, 'Tie break'))),
        h('tbody', {}, s.standings.map(r => h('tr', {class: (r.player_id === ctx.me.id ? 'me ' : '') + r.state},
          h('td', {}, String(r.rank)), h('td', {}, link('/@/' + r.player_id, {}, r.player.display_name), r.state === 'absent' ? h('span.muted', {}, ' (absent)') : null),
          h('td', {}, String(r.points)), h('td', {}, r.tie_break.toFixed(1)))))),
      s.rounds.length ? h('div.rounds', {}, [...s.rounds].reverse().map(r => h('details', {open: r === lastRound},
        h('summary', {}, 'Round ' + r.round + ' • ' + f.time(r.started_at)),
        h('table.slist', {}, h('tbody', {}, r.pairings.map(p => h('tr', {}, h('td', {}, link('/game/' + p.game_id, {}, p.white.display_name + ' – ' + p.black.display_name)), h('td', {}, p.result === '*' ? 'playing' : p.result))),
          r.byes.map(b => h('tr', {}, h('td', {}, b.display_name), h('td', {}, 'bye')))))))) : null));
}
