// Player profile (with the challenge form), following list, team list and team page.
import {read, write} from '../bridge.js';
import {h, link, clear, ask} from '../dom.js';
import * as f from '../fmt.js';

const PREF = {everyone: 'Accepts challenges from everyone', friends: 'Accepts challenges from friends only', nobody: 'Does not accept challenges'};

function gameRow(g, meId) {
  const opp = g.white.id === meId ? g.black : g.white;
  const won = g.winner && ((g.winner === 'white') === (g.white.id === meId));
  return link('/game/' + g.id, {class: 'game-row'},
    h('span.perf', {}, f.perfName(g.perf)), h('span', {}, f.tc(g)), h('span', {}, g.rated ? 'Rated' : 'Casual'),
    h('span.players', {}, g.white.display_name + ' ' + (g.white.rating ?? '') + ' – ' + g.black.display_name + ' ' + (g.black.rating ?? '')),
    h('span.result', {class: g.winner ? (won ? 'win' : 'loss') : 'draw'}, g.result + ' ' + f.statusText(g)),
    h('time', {}, f.date(g.ended_at || g.started_at)), opp ? null : null);
}

export async function profile(ctx, id) {
  const {player: p} = await read('players.get', {player_id: id});
  const status = h('p.status', {role: 'status'});
  const follow = async () => { try { await write(p.i_follow ? 'following.unfollow' : 'following.follow', {player_id: p.id}); ctx.render(); } catch (e) { status.textContent = e.message; } };
  // Every rating, as on Lichess's profile; one with no games yet is shown greyed.
  const showForm = new URLSearchParams(location.search).get('challenge') === '1';
  const form = !p.is_me ? challengeForm(ctx, p, status) : null;
  if (form && !showForm) form.hidden = true;
  return h('div.page-menu', {},
    h('aside.page-menu-side.perfs', {}, ['correspondence', 'rapid', 'blitz', 'puzzle'].map(k => [k, p.ratings[k]]).map(([k, r]) => r
      ? h('div.perf-row', {}, h('span.perf', {}, f.perfName(k)), h('strong', {}, String(r.rating) + (r.provisional ? '?' : '')), h('small', {}, f.plural(r.games, k === 'puzzle' ? 'puzzle' : 'game')))
      : h('div.perf-row.none', {}, h('span.perf', {}, f.perfName(k)), h('strong', {}, '—'), h('small', {}, k === 'puzzle' ? 'No puzzles' : 'No games')))),
    h('section.page-menu-main.box.profile', {},
      h('div.profile-head', {}, h('h1', {}, p.title ? h('span.title', {}, p.title) : null, p.display_name),
        h('div.actions', {}, p.is_me ? null : [
          h('button.button', {type: 'button', onclick: () => { form.hidden = !form.hidden; }}, 'Challenge to a game'),
          h('button.button.button-empty', {type: 'button', onclick: follow}, p.i_follow ? 'Unfollow' : 'Follow')])),
      h('div.profile-info', {}, p.bio ? h('p.bio', {}, p.bio) : null,
        h('p', {}, 'Member since ' + f.date(p.joined_at)),
        h('p', {}, link('/@/' + p.id + '/following', {}, f.plural(p.following, 'following')), ' • ', f.plural(p.followers, 'follower'), p.follows_me ? ' • Follows you' : ''),
        h('p.pref', {}, PREF[p.challenge_pref])),
      form, status,
      h('h2', {}, 'Recent games'), p.recent_games.length ? h('div.game-list', {}, p.recent_games.map(g => gameRow(g, p.id))) : h('p.empty', {}, 'No finished games.')));
}

function challengeForm(ctx, p, status) {
  const color = h('select', {name: 'color'}, ['random', 'white', 'black'].map(c => h('option', {value: c}, c[0].toUpperCase() + c.slice(1))));
  const days = h('select', {name: 'days'}, [1, 2, 3, 5, 7, 10, 14].map(d => h('option', {value: d, selected: d === 3}, f.plural(d, 'day'))));
  const rated = h('input', {type: 'checkbox', name: 'rated', checked: true});
  const assist = h('input', {type: 'checkbox', name: 'assistance'});
  const message = h('input', {type: 'text', name: 'message', maxlength: '140', placeholder: 'Optional message'});
  const sync = () => { if (assist.checked) rated.checked = false; };
  assist.addEventListener('change', sync); rated.addEventListener('change', () => { if (rated.checked) assist.checked = false; });
  return h('form.box.challenge-form', {onsubmit: async e => {
    e.preventDefault();
    try {
      const r = await write('challenges.create', {opponent_id: p.id, color: color.value, days_per_move: Number(days.value), rated: rated.checked, assistance: assist.checked ? 'allowed' : 'none', ...(message.value ? {message: message.value} : {})});
      ctx.go('/challenge/' + r.challenge.id);
    } catch (err) { status.textContent = err.message; }
  }}, h('h2', {}, 'Correspondence challenge'),
  h('label', {}, 'Days per move ', days), h('label', {}, 'Color ', color),
  h('label.check', {}, rated, ' Rated'), h('label.check', {}, assist, ' Allow assistance (casual games only; shown to both players)'),
  h('label', {}, message), h('button.button', {type: 'submit'}, 'Send challenge'));
}

export async function following(ctx, id) {
  const meId = ctx.me.id;
  const list = await read('following.list');
  const status = h('p.status', {role: 'status'});
  const rows = (items, kind) => items.length ? h('table.slist', {}, h('tbody', {}, items.map(u => h('tr', {},
    h('td', {}, link('/@/' + u.id, {class: 'user-link'}, u.title ? h('span.title', {}, u.title) : null, u.display_name), u.mutual ? h('span.tag', {}, 'Friend') : null),
    h('td.muted', {}, PREF[u.challenge_pref]), h('td', {}, 'since ' + f.date(u.since)),
    h('td.actions', {}, kind === 'following' ? h('button.button.button-empty', {type: 'button', onclick: async () => { try { await write('following.unfollow', {player_id: u.id}); ctx.render(); } catch (e) { status.textContent = e.message; } }}, 'Unfollow')
      : link('/@/' + u.id + '?challenge=1', {class: 'button button-empty'}, 'Challenge')))))) : h('p.empty', {}, 'Nobody yet.');
  // One centred box, as Lichess's Friends page.
  return h('section.box.page-small.following-page', {}, h('header', {}, h('h1', {}, 'Following')),
    h('h2', {}, f.plural(list.following.length, 'player') + ' followed'), rows(list.following, 'following'),
    h('h2', {}, f.plural(list.followers.length, 'follower')), rows(list.followers, 'followers'), status);
}

export async function teams(ctx) {
  const {teams} = await read('teams.list');
  return h('div.page-menu', {},
    h('aside.page-menu-side', {}, h('nav.subnav', {}, link('/team', {class: 'active'}, 'All teams'), link('/@/' + ctx.me.id + '/following', {}, 'Following'))),
    h('section.page-menu-main.box', {}, h('h1', {}, 'Teams'),
      h('table.slist', {}, h('tbody', {}, teams.map(t => h('tr', {}, h('td', {}, link('/team/' + t.id, {class: 'team-name'}, t.name), h('p.muted', {}, t.description.slice(0, 140))),
        h('td', {}, f.plural(t.members, 'member')), h('td', {}, t.my_status === 'member' ? h('span.tag', {}, 'Member') : t.my_status === 'requested' ? h('span.tag', {}, 'Request pending') : '')))))));
}

export async function team(ctx, id) {
  const {team: t} = await read('teams.get', {team_id: id});
  const status = h('p.status', {role: 'status'}), confirmSlot = h('div.confirm-slot');
  const act = async (name) => { try { await write(name, {team_id: t.id}); ctx.render(); } catch (e) { status.textContent = e.message; status.classList.add('error'); } };
  return h('div.team-show', {},
    h('section.box.team-head', {}, h('h1', {}, t.name), h('p', {}, f.plural(t.members, 'member')),
      h('div.actions', {}, t.my_status === 'member' ? h('button.button.button-empty', {type: 'button', onclick: () => ask(confirmSlot, 'Quit ' + t.name + '?', 'Quit', () => act('teams.leave'))}, 'Quit this team')
        : t.my_status === 'requested' ? h('span.tag', {}, 'Join request pending') : h('button.button', {type: 'button', onclick: () => act('teams.request_join')}, 'Join team')), confirmSlot, status),
    h('div.team-body', {},
      h('section.box.team-info', {}, h('p.description', {}, t.description), h('h2', {}, 'Leaders'), h('ul', {}, t.leaders.map(l => h('li', {}, link('/@/' + l.id, {}, l.display_name))))),
      h('section.box.team-swiss', {}, h('h2', {}, 'Tournaments'), h('table.slist', {}, h('tbody', {}, t.swiss.map(s => h('tr', {class: s.status},
        h('td', {}, link('/swiss/' + s.id, {}, s.name)), h('td', {}, f.dateTime(s.starts_at)), h('td', {}, f.perfName(s.perf) + ' ' + s.clock.limit_s / 60 + '+' + s.clock.increment_s),
        h('td', {}, f.plural(s.nb_rounds, 'round')), h('td', {}, s.status === 'finished' ? 'Finished' : s.status === 'started' ? 'In progress' : 'Starts ' + f.time(s.starts_at))))))),
      h('section.box.team-members', {}, h('h2', {}, 'Members'), h('ul.members', {}, t.member_list.map(m => h('li', {}, link('/@/' + m.id, {}, m.display_name)))))));
}
