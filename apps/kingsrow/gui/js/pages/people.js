// Player profile (with the challenge form), following list, team list and team page.
import {read, write} from '../bridge.js';
import {h, link, clear, ask} from '../dom.js';
import * as f from '../fmt.js';

const PREF = {everyone: 'Accepts challenges from everyone', friends: 'Accepts challenges from friends only', nobody: 'Does not accept challenges'};

// when: the date shown, by default the day the game ended; the full games list, sorted by start, shows the start.
function gameRow(g, meId, when = g.ended_at || g.started_at) {
  const won = g.winner && ((g.winner === 'white') === (g.white.id === meId));
  return link('/game/' + g.id, {class: 'game-row'},
    h('span.perf', {}, f.perfName(g.perf)), h('span', {}, f.tc(g)), h('span', {}, g.rated ? 'Rated' : 'Casual'),
    h('span.players', {}, g.white.display_name + ' ' + (g.white.rating ?? '') + ' – ' + g.black.display_name + ' ' + (g.black.rating ?? '')),
    h('span.result', {class: g.winner ? (won ? 'win' : 'loss') : 'draw'}, g.result + ' ' + f.statusText(g)),
    h('time', {datetime: when}, f.date(when)));
}

export async function profile(ctx, id) {
  const {player: p} = await read('players.get', {player_id: id});
  const status = h('p.status', {role: 'status'});
  const follow = async () => { try { await write(p.i_follow ? 'following.unfollow' : 'following.follow', {player_id: p.id}); ctx.render(); } catch (e) { status.textContent = e.message; } };
  // Every rating, as on Lichess's profile; one with no games yet is shown greyed.
  const showForm = new URLSearchParams(location.search).get('challenge') === '1';
  const form = !p.is_me ? challengeForm(ctx, () => p.id, status) : null;
  if (form && !showForm) form.hidden = true;
  return h('div.page-menu', {},
    h('aside.page-menu-side.perfs', {}, ['correspondence', 'rapid', 'blitz', 'puzzle'].map(k => [k, p.ratings[k]]).map(([k, r]) => r
      ? h('div.perf-row', {}, h('span.perf', {}, f.perfName(k)), h('strong', {}, String(r.rating) + (r.provisional ? '?' : '')), h('small', {}, f.plural(r.games, k === 'puzzle' ? 'puzzle' : 'game')))
      : h('div.perf-row.none', {}, h('span.perf', {}, f.perfName(k)), h('strong', {}, '—'), h('small', {}, k === 'puzzle' ? 'No puzzles' : 'No games')))),
    h('section.page-menu-main.box.profile', {},
      h('div.profile-head', {}, h('h1', {}, p.title ? h('span.title', {}, p.title) : null, p.display_name),
        h('div.actions', {}, p.is_me ? link('/challenge/new', {class: 'button'}, 'Challenge a friend') : [
          h('button.button', {type: 'button', onclick: () => { form.hidden = !form.hidden; }}, 'Challenge to a game'),
          h('button.button.button-empty', {type: 'button', onclick: follow}, p.i_follow ? 'Unfollow' : 'Follow')])),
      h('div.profile-info', {}, p.bio ? h('p.bio', {}, p.bio) : null,
        h('p', {}, 'Member since ' + f.date(p.joined_at)),
        h('p', {}, link('/@/' + p.id + '/following', {}, f.plural(p.following, 'following')), ' • ', link('/@/' + p.id + '/following#followers', {}, f.plural(p.followers, 'follower')), p.follows_me ? ' • Follows you' : ''),
        h('p.pref', {}, PREF[p.challenge_pref])),
      form, status,
      // As Lichess's profile: recent activity, and a tab with every game.
      h('nav.tabs.profile-tabs', {}, h('span.tab.active', {}, 'Recent games'), link('/@/' + p.id + '/games', {class: 'tab'}, f.plural(p.games, 'game'))),
      p.recent_games.length ? h('div.game-list', {}, p.recent_games.map(g => gameRow(g, p.id))) : h('p.empty', {}, 'No finished games.'),
      p.games > p.recent_games.length ? h('p.more', {}, link('/@/' + p.id + '/games', {}, 'All ' + f.plural(p.games, 'game') + ' →')) : null));
}

// Pages of a long list: 1-based page from ?page=, links to the newer and older pages.
function pageOf() { return Math.max(1, Number(new URLSearchParams(location.search).get('page')) || 1); }
function pager(href, page, per, total, noun) {
  const pages = Math.max(1, Math.ceil(total / per)), from = total ? (page - 1) * per + 1 : 0, to = Math.min(total, page * per);
  return h('nav.pager', {'aria-label': 'Pages'},
    page > 1 ? link(href(page - 1), {rel: 'prev'}, '← Newer') : h('span.muted', {}, '← Newer'),
    h('span', {}, total ? from + '–' + to + ' of ' + f.plural(total, noun) + ' • page ' + page + ' of ' + pages : 'No ' + noun + 's'),
    page < pages ? link(href(page + 1), {rel: 'next'}, 'Older →') : h('span.muted', {}, 'Older →'));
}

const GAME_TABS = [['all', null, 'All'], ['ongoing', null, 'In play'], ['finished', null, 'Finished'], ['all', 'correspondence', 'Correspondence'], ['all', 'swiss', 'Swiss']];
export async function playerGames(ctx, id) {
  const q = new URLSearchParams(location.search), filter = q.get('filter') || 'all', kind = q.get('kind') || null, page = pageOf(), PER = 30;
  const {player: p} = await read('players.get', {player_id: id});
  const list = await read('games.list', {player_id: p.id, filter, ...(kind ? {kind} : {}), offset: (page - 1) * PER, limit: PER});
  const href = (n, fl = filter, k = kind) => '/@/' + p.id + '/games?' + new URLSearchParams({...(fl !== 'all' ? {filter: fl} : {}), ...(k ? {kind: k} : {}), ...(n > 1 ? {page: n} : {})});
  return h('div.page-menu', {},
    h('aside.page-menu-side', {}, h('nav.subnav', {}, link('/@/' + p.id, {}, p.display_name), GAME_TABS.map(([fl, k, label]) => link(href(1, fl, k), {class: fl === filter && k === kind ? 'active' : ''}, label)))),
    h('section.page-menu-main.box.player-games', {},
      h('h1', {}, p.is_me ? 'My games' : p.display_name + '\'s games'),
      p.is_me ? null : h('p.muted', {}, 'Games that this account holds: ' + p.display_name + '\'s games with you and in the Swiss events shown here.'),
      h('p.muted', {}, 'Newest first, by the day each game started.'), pager(href, page, PER, list.total, 'game'),
      list.games.length ? h('div.game-list', {}, list.games.map(g => gameRow(g, p.id, g.started_at))) : h('p.empty', {}, 'No games here.'),
      list.total > PER ? pager(href, page, PER, list.total, 'game') : null));
}

function challengeForm(ctx, opponentId, status, extra) {
  const color = h('select', {name: 'color'}, ['random', 'white', 'black'].map(c => h('option', {value: c}, c[0].toUpperCase() + c.slice(1))));
  const days = h('select', {name: 'days'}, [1, 2, 3, 5, 7, 10, 14].map(d => h('option', {value: d, selected: d === 3}, f.plural(d, 'day'))));
  const rated = h('input', {type: 'checkbox', name: 'rated', checked: true});
  const assist = h('input', {type: 'checkbox', name: 'assistance'});
  const message = h('input', {type: 'text', name: 'message', maxlength: '140', placeholder: 'Optional message'});
  const sync = () => { if (assist.checked) rated.checked = false; };
  assist.addEventListener('change', sync); rated.addEventListener('change', () => { if (rated.checked) assist.checked = false; });
  return h('form.box.challenge-form', {onsubmit: async e => {
    e.preventDefault();
    const opponent = opponentId();
    if (!opponent) { status.textContent = 'Choose an opponent first.'; return; }
    try {
      const r = await write('challenges.create', {opponent_id: opponent, color: color.value, days_per_move: Number(days.value), rated: rated.checked, assistance: assist.checked ? 'allowed' : 'none', ...(message.value ? {message: message.value} : {})});
      ctx.go('/challenge/' + r.challenge.id);
    } catch (err) { status.textContent = err.message; }
  }}, h('h2', {}, 'Correspondence challenge'), extra || null,
  h('label', {}, 'Days per move ', days), h('label', {}, 'Color ', color),
  h('label.check', {}, rated, ' Rated'), h('label.check', {}, assist, ' Allow assistance (casual games only; shown to both players)'),
  h('label', {}, message), h('button.button', {type: 'submit'}, 'Send challenge'));
}

// "Challenge a friend", as Lichess's: choose the opponent, then the game's terms. The players offered are the
// ones this account knows: friends, follows both ways and the members of its teams.
export async function challengeNew(ctx) {
  const [rel, {teams: all}] = await Promise.all([read('following.list'), read('teams.list')]);
  const mine = await Promise.all(all.filter(t => t.my_status === 'member').map(t => read('teams.get', {team_id: t.id}).then(r => r.team)));
  const seen = new Set([ctx.me.id]), group = (label, people) => {
    const rows = people.filter(u => !seen.has(u.id) && seen.add(u.id)).sort((a, b) => a.display_name.localeCompare(b.display_name));
    return rows.length ? h('optgroup', {label}, rows.map(u => h('option', {value: u.id}, u.display_name))) : null;
  };
  const friends = rel.following.filter(u => u.mutual);
  const select = h('select', {name: 'opponent', required: true}, h('option', {value: ''}, 'Choose a player…'),
    group('Friends', friends), group('Following', rel.following), group('Followers', rel.followers),
    mine.map(t => group(t.name, t.member_list)));
  const pre = new URLSearchParams(location.search).get('opponent');
  if (pre && [...select.options].some(o => o.value === pre)) select.value = pre;
  const about = h('p.opponent-info.muted', {'aria-live': 'polite'});
  const status = h('p.status', {role: 'status'});
  const describe = async () => {
    if (!select.value) { about.textContent = 'Choose who to challenge.'; return; }
    const {player: p} = await read('players.get', {player_id: select.value});
    clear(about, link('/@/' + p.id, {}, p.display_name), ' • ', PREF[p.challenge_pref], p.i_follow && p.follows_me ? ' • Friend' : p.follows_me ? ' • Follows you' : '');
  };
  select.addEventListener('change', describe);
  await describe();
  return h('div.page-small.box.challenge-new', {}, h('header', {}, h('h1', {}, 'Challenge a friend')),
    challengeForm(ctx, () => select.value, status, [h('label.opponent', {}, 'Opponent ', select), about]), status);
}

export async function following(ctx, id) {
  const list = await read('following.list', {player_id: id});
  const status = h('p.status', {role: 'status'});
  const who = list.player;
  const rows = (items, kind) => items.length ? h('table.slist', {}, h('tbody', {}, items.map(u => h('tr', {},
    h('td', {}, link('/@/' + u.id, {class: 'user-link'}, u.title ? h('span.title', {}, u.title) : null, u.display_name), u.mutual ? h('span.tag', {}, 'Friend') : null,
      !list.is_me && u.i_follow ? h('span.tag', {}, 'You follow') : null),
    h('td.muted', {}, PREF[u.challenge_pref]), h('td', {}, 'since ' + f.date(u.since)),
    h('td.actions', {}, !list.is_me ? null : kind === 'following' ? h('button.button.button-empty', {type: 'button', onclick: async () => { try { await write('following.unfollow', {player_id: u.id}); ctx.render(); } catch (e) { status.textContent = e.message; } }}, 'Unfollow')
      : u.id === ctx.me.id ? null : link('/challenge/new?opponent=' + encodeURIComponent(u.id), {class: 'button button-empty'}, 'Challenge')))))) : h('p.empty', {}, 'Nobody yet.');
  // One centred box, as Lichess's Friends page; another player's lists are read-only.
  return h('section.box.page-small.following-page', {}, h('header', {}, h('h1', {}, list.is_me ? 'Following' : who.display_name + ' • Following'),
      list.is_me ? null : h('p', {}, link('/@/' + who.id, {}, 'Back to ' + who.display_name + '\'s profile'))),
    h('h2', {}, list.is_me ? f.plural(list.following.length, 'player') + ' followed' : who.display_name + ' follows ' + (list.following.length ? f.plural(list.following.length, 'player') : 'nobody')), rows(list.following, 'following'),
    h('h2', {id: 'followers'}, f.plural(list.followers.length, 'follower')), rows(list.followers, 'followers'), status);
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
      h('section.box.team-swiss', {}, h('h2', {}, 'Tournaments'), swissTable(t.swiss),
        t.swiss_total > t.swiss.length ? h('p.more', {}, link('/team/' + t.id + '/tournaments', {}, 'All ' + f.plural(t.swiss_total, 'tournament') + ' →')) : null),
      h('section.box.team-members', {}, h('h2', {}, 'Members'), h('ul.members', {}, t.member_list.map(m => h('li', {}, link('/@/' + m.id, {}, m.display_name)))))));
}

function swissTable(list) {
  return h('div.table-scroll', {}, h('table.slist', {}, h('tbody', {}, list.map(s => h('tr', {class: s.status},
    h('td', {}, link('/swiss/' + s.id, {}, s.name)), h('td', {}, f.dateTime(s.starts_at)), h('td', {}, f.perfName(s.perf) + ' ' + s.clock.limit_s / 60 + '+' + s.clock.increment_s),
    h('td', {}, f.plural(s.nb_rounds, 'round')), h('td', {}, s.status === 'finished' ? 'Finished' : s.status === 'started' ? 'In progress' : 'Starts ' + f.time(s.starts_at)))))));
}

export async function teamTournaments(ctx, id) {
  const page = pageOf(), PER = 50;
  const [{team: t}, list] = await Promise.all([read('teams.get', {team_id: id}), read('swiss.list', {team_id: id, offset: (page - 1) * PER, limit: PER})]);
  const href = n => '/team/' + t.id + '/tournaments' + (n > 1 ? '?page=' + n : '');
  return h('section.box.team-tournaments', {}, h('h1', {}, t.name + ' • Tournaments'), h('p', {}, link('/team/' + t.id, {}, 'Back to the team')),
    pager(href, page, PER, list.total, 'tournament'), swissTable(list.swiss), list.total > PER ? pager(href, page, PER, list.total, 'tournament') : null);
}
