// League (edition) pages: Home, Register and Teams, laid out like start.gg's tournament page, registration page
// and attendee list.

import {read, confirm} from '../bridge.js';
import {h, icon, avatar, tile, badge, section, empty, alertBox, openDialog, facts} from '../ui.js';
import {day, dayLong, date, when, time, span, roundLabel, plural, left, reasonText, makeNames, SEAT, STANDING, PHASE, zone} from '../format.js';
import {VENUE, DESK, GAME, leagueMark, bannerFor, VENUE_PHOTO, EVENT_MARK} from '../brand.js';
import {markDirty} from '../app.js';

const live = s => s.status === 'confirmed' || s.status === 'pending_reconfirmation';

export function profileHeader(ed, {banner = true} = {}) {
  const first = ed.rounds[0].start, last = ed.rounds[ed.rounds.length - 1].start;
  return [
    banner ? h('img.banner', {src: bannerFor(ed.edition_id, first), alt: '', width: 1280, height: 400}) : null,
    h('header.profile',
      tile(leagueMark(first), '.profile-badge'),
      h('div.profile-text',
        h('p.caps.profile-kind', 'League'),
        h('h1.profile-title', ed.title),
        h('p.profile-meta',
          h('span', icon('calendar', 'icon icon-accent'), span(first, last)),
          h('span', icon('pin', 'icon icon-accent'), VENUE.street + ', ' + VENUE.city))))
  ];
}

// Notices that need the captain's action, shown at the top of league pages.
export function actionBanner(ed, team, asOf) {
  if (!team) return null;
  const base = '/league/' + ed.edition_id + '/team';
  const entry = team.seat_entry;
  if (entry && entry.status === 'pending_reconfirmation') {
    return alertBox('warn', 'The schedule changed: confirm your pair by ' + when(entry.hold.confirm_by) + '.',
      h('p', 'Seat ' + entry.seat + ' is held for ' + team.name + ' until then (' + (left(asOf, entry.hold.confirm_by) || 'now') + ' left). ', h('a', {href: base}, 'Reconfirm or name a substitute')));
  }
  const offer = team.offers.find(o => o.status === 'open');
  if (team.standing === 'offered' && offer) {
    return alertBox('warn', 'Seat ' + offer.seat + ' is held for ' + team.name + ' until ' + when(offer.expires_at) + '.',
      h('p', (left(asOf, offer.expires_at) || 'No time') + ' left to accept. ', h('a', {href: base}, 'Review the offer')));
  }
  return null;
}

function rulesText(ed) {
  const r = ed.rules;
  return [
    ['Seats', `${r.seats} teams of two. A team is its captain and one partner; both must hold an active Lantern Table membership and sign the league consent at the desk.`],
    ['Waitlist', `When every seat is taken, teams join the waitlist. When a seat frees up, the desk offers it to the next waiting team, who has ${r.offer_hold_hours} hours to accept (never past entry close).`],
    ['Schedule changes', 'If the desk moves a round before entry closes, every seated team must reconfirm its pair, or confirm a substitute who accepted an invitation, before the stated deadline. An unconfirmed seat is released at the deadline.'],
    ['Check-in', `Opens ${r.checkin_minutes} minutes before each round and closes at the start. The desk checks players in at the door; a team is ready when both players on its locked lineup have arrived.`],
    ['Scoring', `Every pair of teams meets once, best of three games. Captains report games won in the published home/away order; matching reports make the result official, different reports go to the desk for a ruling. A win is worth ${r.scoring.win_points} points. Pending, disputed and unplayed matches count for nothing.`],
    ['Ranking', 'Points, then games won minus games lost, then team code.']
  ];
}

export async function home(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team, asOf, names} = L;
  const base = '/league/' + id;
  const seated = ed.seats.filter(live);
  const first = ed.rounds[0];
  const body = h('div.details-page',
    profileHeader(ed),
    h('div.details-body',
      actionBanner(ed, team, asOf),
      h('div.prose',
        h('p', `Lantern Table's monthly doubles league: ${ed.capacity} pairs, ${plural(ed.rounds.length, 'round')}, and every pair meets every other pair once. Bring a partner, sign the league consent at the counter, and register your team here.`),
        h('p', h('strong', 'Entry closes: '), dayLong(ed.entry_close)),
        h('p', h('strong', 'Rounds: '), ed.rounds.map(r => date(r.start) + ' at ' + time(r.start)).join(' · '), ' ', zone(first.start)),
        h('p', h('strong', 'Check-in: '), `opens ${ed.rules.checkin_minutes} minutes before each round at the counter and closes when the round starts.`),
        h('p', h('strong', 'Status: '), PHASE[ed.phase] + (ed.phase === 'open' ? ` · ${ed.seats_taken} of ${ed.capacity} seats taken` + (ed.waitlist.length ? `, ${plural(ed.waitlist.length, 'team')} on the waitlist` : '') : ''))),
      h('h2.section-title', 'Events'),
      h('article.event-card',
        h('div.event-card-main',
          tile(EVENT_MARK, '.event-art'),
          h('div',
            h('h3', h('a', {href: base + '/event'}, 'Doubles')),
            h('p.muted', 'Teams · ' + GAME),
            h('p.event-when', icon('dot', 'icon icon-dot'), dayLong(first.start))),
          h('div.event-card-cta', h('a.btn.btn-outline', {href: base + '/event'}, 'View Event'))),
        h('nav.event-card-tabs', {'aria-label': 'Doubles event pages'},
          h('a', {href: base + '/event'}, 'Overview'), h('a', {href: base + '/event/bracket'}, 'Bracket'),
          h('a', {href: base + '/event/standings'}, 'Standings'), h('a', {href: base + '/event/matches'}, 'Matches'))),
      h('h2.section-title', 'Teams'),
      seated.length ? h('ul.attendee-grid', seated.map(s => h('li', avatar(s.team_id, s.team_name), h('span', h('strong', s.team_name), h('small', 'Seat ' + s.seat))))) : empty('No team has registered yet.'),
      h('p.center', h('a', {href: base + '/teams'}, 'View all ' + plural(seated.length, 'team'))),
      h('h2.section-title', 'Location'),
      h('div.location',
        h('img', {src: VENUE_PHOTO, alt: 'Tables in the back room', width: 320, height: 200}),
        h('div', h('strong', VENUE.name), h('p', VENUE.street), h('p', VENUE.city), h('p.muted', VENUE.room + '. ' + VENUE.hours + '.'))),
      h('h2.section-title', 'Admins'),
      h('ul.admins', h('li', avatar('desk', VENUE.name), h('span', h('strong', DESK), h('small', 'Organizer: publishes the schedule, reviews the waitlist, checks players in and rules on disputes')))),
      h('h2.section-title', 'Rules'),
      h('dl.rules', rulesText(ed).map(([k, v]) => [h('dt', k), h('dd', v)]))));
  return {title: ed.title, sidebar: L, banner: true, body};
}

export async function teams(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team} = L;
  const tab = ctx.route.query.view === 'draw' ? 'draw' : 'seats';
  const base = '/league/' + id + '/teams';
  const locked = ed.field && ed.field.status === 'locked';
  const own = team ? team.team_id : null;
  const rows = tab === 'seats' ? ed.seats : (locked ? ed.field.positions : []);
  const statusBadge = s => s.status === 'confirmed' ? badge('Confirmed', 'green') : s.status === 'pending_reconfirmation' ? badge('Awaiting reconfirmation', 'amber')
    : s.status === 'held' ? badge('Held for a waitlisted team', 'blue') : badge('Open seat', 'neutral');
  const byes = pos => locked ? ed.field.byes.filter(b => b.team_id === pos.team_id).map(b => roundLabel(b.round_id)) : [];
  const body = h('div.page',
    h('h1.page-title', 'Teams'),
    h('nav.tabs', {'aria-label': 'Teams views'},
      h('a' + (tab === 'seats' ? '.active' : ''), {href: base, 'aria-current': tab === 'seats' ? 'page' : null}, 'Seats'),
      h('a' + (tab === 'draw' ? '.active' : ''), {href: base + '?view=draw', 'aria-current': tab === 'draw' ? 'page' : null}, 'Draw')),
    tab === 'seats' ? h('p.count', `Displaying 1 - ${ed.seats.length} of ${ed.seats.length} seats · ${ed.waitlist.length ? plural(ed.waitlist.length, 'team') + ' on the waitlist' : 'nobody on the waitlist'}` +
      (ed.waitlist.own_position ? ` (your team is number ${ed.waitlist.own_position})` : '')) : null,
    tab === 'seats' ? h('table.table',
      h('thead', h('tr', h('th', {scope: 'col'}, 'Team'), h('th', {scope: 'col'}, 'Seat'), h('th', {scope: 'col'}, 'Status'))),
      h('tbody', rows.map(s => h('tr' + (s.team_id && s.team_id === own ? '.own' : ''),
        h('td', s.team_name ? h('span.team-cell', avatar(s.team_id, s.team_name), h('span', h('strong', s.team_name), s.team_id === own ? h('small', 'Your team · ' + L.names.pair(team.seat_entry ? team.seat_entry.players : [])) : null))
          : h('span.team-cell.muted', h('span.avatar.letter.avatar-md', {'aria-hidden': 'true'}, String(s.seat)), s.status === 'held' ? 'Held for the next team on the waitlist' : 'Open')),
        h('td', 'Seat ' + s.seat), h('td', statusBadge(s)))))) :
      locked ? [h('p.count', `Field locked ${when(ed.field.locked_at)} · ${plural(ed.field.positions.length, 'team')} in draw order`),
        h('table.table',
          h('thead', h('tr', h('th', {scope: 'col'}, 'Position'), h('th', {scope: 'col'}, 'Team'), h('th', {scope: 'col'}, 'Seat'), h('th', {scope: 'col'}, 'Byes'))),
          h('tbody', rows.map(p => h('tr' + (p.team_id === own ? '.own' : ''), h('td', String(p.position)),
            h('td', h('span.team-cell', avatar(p.team_id, p.team_name), h('strong', p.team_name))), h('td', 'Seat ' + p.seat), h('td', byes(p).join(', ') || '—')))))]
        : ed.field && ed.field.status === 'cancelled' ? empty('This league was cancelled: fewer than two teams confirmed.')
          : empty('The draw is made when the field locks after entry closes (' + when(ed.entry_close) + '). Teams are placed by seat number.'));
  return {title: 'Teams · ' + ed.title, sidebar: L, body};
}

// ---------------------------------------------------------------------------------------------------- Register
const drafts = new Map();

export async function register(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team, asOf, names} = L;
  const base = '/league/' + id;
  const draft = drafts.get(id) || {partner: '', checked: null, attest: false, step: 1};
  drafts.set(id, draft);
  const freeSeats = ed.seats.filter(s => s.status === 'free').length;
  const waitlistMode = freeSeats === 0 || ed.waitlist.length > 0;
  const captain = team ? team.captain_id : null;
  const already = team && ['seated', 'pending_reconfirmation', 'offered', 'waitlisted'].includes(team.standing);
  const blocked = !team ? 'This account does not captain a team, so it cannot register.' :
    ed.phase !== 'open' ? 'Entry for this league closed on ' + when(ed.entry_close) + '.' :
      ['seated', 'pending_reconfirmation', 'offered', 'waitlisted'].includes(team.standing) ? null : null;

  const header = h('header.reg-head', h('a.reg-back', {href: base}, icon('back'), 'Back to ' + ed.title), h('h1', 'Register for ' + ed.title));
  const cart = h('aside.reg-cart', {'aria-label': 'Your entry'},
    h('img.reg-cart-banner', {src: bannerFor(id, ed.rounds[0].start), alt: '', width: 360, height: 112}),
    h('div.reg-cart-head', tile(leagueMark(ed.rounds[0].start)),
      h('div', h('strong', ed.title), h('small', span(ed.rounds[0].start, ed.rounds[ed.rounds.length - 1].start)))),
    h('p.reg-cart-place', icon('pin', 'icon icon-accent'), VENUE.name + ', ' + VENUE.city),
    h('h2.reg-cart-title', 'Your entry'),
    h('div.reg-cart-box',
      h('div.reg-cart-line.head', h('strong', team ? team.name : 'No team'), h('span', already ? STANDING[team.standing] : waitlistMode ? 'Waitlist' : 'Doubles')),
      h('div.reg-cart-line', h('span', 'Captain'), h('span', captain ? names.person(captain) : '—')),
      h('div.reg-cart-line', h('span', 'Partner'), h('span#cart-partner', already ? names.person(currentPlayers(team)[1]) :
        draft.checked && draft.checked.eligible ? draft.checked.name : '—')),
      h('div.reg-cart-line', h('span', 'Entry closes'), h('span', when(ed.entry_close))),
      already ? h('div.reg-cart-total', h('span.caps', team.seat_entry ? 'Your seat' : 'Waitlist'),
        h('strong', team.seat_entry ? 'Seat ' + team.seat_entry.seat + ' of ' + ed.capacity : 'Number ' + team.waitlist.position))
        : h('div.reg-cart-total', h('span.caps', waitlistMode ? 'Waitlist' : 'Seats left'),
          h('strong', waitlistMode ? 'You would be number ' + (ed.waitlist.length + 1) : freeSeats + ' of ' + ed.capacity))));

  let mainCol;
  if (blocked || already) {
    mainCol = h('div.reg-steps',
      already ? alertBox('ok', team.name + ': ' + (STANDING[team.standing] || team.standing),
        h('p', team.standing === 'waitlisted' ? 'Your team is number ' + team.waitlist.position + ' on the waitlist.' :
          team.standing === 'offered' ? 'A seat is being held for your team. Accept it from My team before it expires.' :
            'Your team holds seat ' + team.seat_entry.seat + '.'), h('p', h('a.btn.btn-primary', {href: base + '/team'}, 'Go to My team')))
        : alertBox('info', 'Registration is not available', h('p', blocked), h('p', h('a', {href: base}, 'Back to the league'))));
  } else {
    const status = h('div.step-status', {'aria-live': 'polite'});
    const partnerInput = h('input#partner', {type: 'text', name: 'partner', value: draft.partner, autocomplete: 'off', spellcheck: 'false',
      placeholder: 'e.g. bo', 'aria-describedby': 'partner-help partner-result',
      on: {input: e => { draft.partner = e.target.value.trim().toLowerCase(); draft.checked = null; markDirty(); result.replaceChildren(); }}});
    const result = h('div#partner-result', {'aria-live': 'polite'}, draft.checked ? eligibilityLine(draft.checked, names) : null);
    const check = async () => {
      result.replaceChildren(h('p.muted', 'Checking…'));
      if (!/^[a-z][a-z0-9-]{0,39}$/.test(draft.partner)) {
        draft.checked = null;
        result.replaceChildren(alertBox('error', null, h('p', 'Enter your partner\'s member handle: lowercase letters, as printed on their Lantern Table card.')));
        return null;
      }
      try {
        const r = await read('eligibility.get', {edition_id: id, player_id: draft.partner});
        const nm = makeNames(r);
        draft.checked = {...r.eligibility, name: nm.person(r.eligibility.player_id)};
        Object.assign(names.people, nm.people);
        result.replaceChildren(eligibilityLine(draft.checked, names));
        document.getElementById('cart-partner').textContent = draft.checked.eligible ? draft.checked.name : '—';
        return draft.checked;
      } catch (error) {
        result.replaceChildren(alertBox('error', null, h('p', error.message)));
        return null;
      }
    };
    const attest = h('input#attest', {type: 'checkbox', checked: draft.attest, on: {change: e => { draft.attest = e.target.checked; markDirty(); }}});
    const goStep = n => { draft.step = n; ctx.refresh(); };
    const steps = [
      stepCard(1, 'Team & partner', draft.step === 1, draft.step > 1 ? names.pair([captain]) + ' & ' + (draft.checked ? draft.checked.name : '') : null, () => goStep(1),
        h('div.step-inner',
          h('p.field-label', 'Team', h('em', 'required')),
          h('div.choice.selected', h('span.choice-left', avatar(team.team_id, team.name, 'sm'), h('strong', team.name)), h('span.choice-note', 'Captain: ' + names.person(captain) + ' (you)')),
          h('label.field-label', {for: 'partner'}, 'Partner\'s member handle', h('em', 'required')),
          h('div.inline', partnerInput, h('button.btn.btn-outline', {type: 'button', on: {click: check}}, 'Check member')),
          h('p#partner-help.help', 'The handle on your partner\'s Lantern Table card. TableRound checks membership and that they are not on another team; it never shows their other entries.'),
          result),
        h('div.step-foot', h('button.btn.btn-primary', {type: 'button', on: {click: async () => {
          const c = draft.checked && draft.checked.player_id === draft.partner ? draft.checked : await check();
          if (c && c.eligible) goStep(2);
        }}}, 'Continue'))),
      stepCard(2, 'Schedule', draft.step === 2, draft.step > 2 ? 'Both players can attend every round' : null, () => goStep(2),
        h('div.step-inner',
          h('ul.round-list', ed.rounds.map(r => h('li', h('strong', roundLabel(r.round_id)), h('span', dayLong(r.start)), h('small', 'Check-in ' + time(r.checkin.opens_at) + '–' + time(r.checkin.closes_at))))),
          h('label.check', attest, h('span', 'Both of us can play every round on this schedule.'))),
        h('div.step-foot', h('button.btn.btn-primary', {type: 'button', on: {click: () => {
          if (!draft.attest) { status.replaceChildren(alertBox('error', null, h('p', 'Tick the box to confirm both players can attend every round.'))); return; }
          goStep(3);
        }}}, 'Continue'))),
      stepCard(3, waitlistMode ? 'Join the waitlist' : 'Review & register', draft.step === 3, null, null,
        h('div.step-inner',
          waitlistMode ? alertBox('info', freeSeats === 0 ? `All ${ed.capacity} seats are taken.` : 'Waitlisted teams come first.',
            h('p', `Your team joins the waitlist as number ${ed.waitlist.length + 1}. When a seat frees up the desk offers it in waitlist order, and you get ${ed.rules.offer_hold_hours} hours to accept.`)) : null,
          facts([['Team', team.name], ['Players', names.person(captain) + ' & ' + (draft.checked ? draft.checked.name : '—')],
            ['Schedule', plural(ed.rounds.length, 'round') + ', ' + span(ed.rounds[0].start, ed.rounds[ed.rounds.length - 1].start)]]),
          status),
        h('div.step-foot', h('button.btn.btn-primary#review-entry', {type: 'button', on: {click: () => review(ctx, ed, team, names, draft, waitlistMode ? 'join' : 'register', status)}},
          waitlistMode ? 'Review waitlist entry' : 'Review registration')))
    ];
    mainCol = h('div.reg-steps', h('div.reg-note', icon('user', 'icon'), h('p', 'Registering as ', h('strong', names.person(captain)), ', captain of ', h('strong', team.name), '. Entry closes ' + when(ed.entry_close) + '.')), steps);
  }
  const body = h('div.reg-page', header, h('div.reg-layout', mainCol, cart));
  return {title: 'Register · ' + ed.title, bare: true, body};
}

function currentPlayers(team) {
  return team.seat_entry ? team.seat_entry.players : team.waitlist ? team.waitlist.players : [];
}

function eligibilityLine(c, names) {
  if (c.eligible) return alertBox('ok', null, h('p', h('strong', c.name), ' is an active member and free to play in this league.'));
  return alertBox('error', null, h('p', reasonText(c.reason, c.message, names)));
}

function stepCard(n, title, open, summary, onEdit, ...content) {
  return h('section.step' + (open ? '.open' : ''), {'aria-label': 'Step ' + n},
    h('h2.step-title', n + '. ' + title, !open && summary ? h('small', summary) : null,
      !open && onEdit ? h('button.btn.btn-link', {type: 'button', on: {click: onEdit}}, 'Edit') : null),
    open ? content : null);
}

async function review(ctx, ed, team, names, draft, action, status) {
  status.replaceChildren(h('p.muted', 'Checking the field…'));
  const args = {edition_id: ed.edition_id, action, lineup: [team.captain_id, draft.partner]};
  let p;
  try { p = await read('entry.preview', args); } catch (error) { status.replaceChildren(alertBox('error', null, h('p', error.message))); return; }
  const pv = p.preview;
  if (!pv.allowed) {
    status.replaceChildren(alertBox('error', 'Not possible right now', h('p', reasonText(pv.reason, pv.message, names)),
      pv.reason === 'field_full' || pv.reason === 'queue_priority' ? h('p', h('button.btn.btn-outline', {type: 'button', on: {click: () => ctx.refresh()}}, 'Refresh the field')) : null));
    return;
  }
  status.replaceChildren();
  const t = pv.terms;
  const nm = makeNames(p);
  openDialog({
    title: action === 'join' ? 'Join the waitlist?' : 'Register ' + team.name + '?',
    confirmLabel: action === 'join' ? 'Join waitlist' : 'Confirm registration',
    body: [
      facts([['League', ed.title], ['Team', team.name], ['Players', nm.pair(t.players)],
        action === 'join' ? ['Waitlist place', 'Number ' + t.position] : ['Seat', 'Seat ' + t.seat + ' of ' + ed.capacity + ' (confirmed on registration)'],
        ['Schedule', (t.rounds || ed.rounds).map(r => roundLabel(r.round_id) + ': ' + when(r.start)).join('; ')]]),
      h('p.muted', 'By confirming you attest that both players can attend every round of this schedule.')],
    onConfirm: async ({status: s}) => {
      try {
        const r = await confirm('entry', args, p);
        drafts.delete(ed.edition_id);
        const rc = r.receipt;
        ctx.flash({tone: 'ok', title: action === 'join' ? `${team.name} is number ${rc.position} on the waitlist.` : `${team.name} holds seat ${rc.seat}.`,
          body: [h('p', 'Receipt ' + rc.receipt_id.toUpperCase() + ' · ' + when(rc.recorded_at) + (r.duplicate ? ' · already recorded, not repeated' : ''))]});
        await ctx.navigate('/league/' + ed.edition_id + '/team');
      } catch (error) {
        s.replaceChildren(alertBox('error', 'Nothing was saved', h('p', error.message),
          ['stale_version', 'preview_mismatch'].includes(error.code) ? h('p', h('button.btn.btn-outline', {type: 'button', on: {click: () => { document.querySelector('dialog.review')?.remove(); ctx.refresh(); }}}, 'Refresh and review again')) : null));
        return false;
      }
    }
  });
}
