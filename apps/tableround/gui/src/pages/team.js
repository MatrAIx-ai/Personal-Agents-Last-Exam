// "My team": the captain's registration dashboard for one league. Seat, waitlist place and seat offers (W1), and
// after a schedule change: reconfirm the pair, invite a substitute, withdraw an invitation, confirm the substitute
// once they accepted (W2). Every write is a preview shown in a review dialog, then the confirm.

import {read, confirm} from '../bridge.js';
import {h, icon, avatar, badge, section, empty, alertBox, openDialog, facts} from '../ui.js';
import {when, date, time, roundLabel, left, plural, reasonText, makeNames, humanize, STANDING, OFFER, INVITE, RECEIPT} from '../format.js';
import {markDirty} from '../app.js';

const candidates = new Map();

// Preview -> review dialog -> confirm, for entry.* and roster.* actions.
async function act(ctx, {family, args, status, title, confirmLabel, tone = 'primary', describe, done}) {
  status.replaceChildren(h('p.muted', 'Checking…'));
  let p;
  try { p = await read(family + '.preview', args); } catch (error) { status.replaceChildren(alertBox('error', null, h('p', error.message))); return; }
  const names = makeNames(p);
  if (!p.preview.allowed) {
    status.replaceChildren(alertBox('error', 'Not possible right now', h('p', reasonText(p.preview.reason, p.preview.message, names))));
    return;
  }
  status.replaceChildren();
  openDialog({title, confirmLabel, tone, body: describe(p.preview.terms, names),
    onConfirm: async ({status: s}) => {
      try {
        const r = await confirm(family, args, p);
        const nm = makeNames(r);
        ctx.flash({tone: 'ok', title: done(r.receipt, nm), body: [h('p', 'Receipt ' + r.receipt.receipt_id.toUpperCase() + ' · ' + when(r.receipt.recorded_at) + (r.duplicate ? ' · already recorded, not repeated' : ''))]});
        candidates.delete(args.edition_id);
        await ctx.navigate(location.pathname, {replace: true});
      } catch (error) {
        s.replaceChildren(alertBox('error', 'Nothing was saved', h('p', error.message),
          ['stale_version', 'preview_mismatch'].includes(error.code) ? h('p', h('button.btn.btn-outline', {type: 'button', on: {click: () => { document.querySelector('dialog.review')?.remove(); ctx.refresh(); }}}, 'Refresh and review again')) : null));
        return false;
      }
    }});
}

function receiptText(r, names) {
  const pair = names.pair(r.players);
  switch (r.kind) {
    case 'registration': return `Registered ${pair} on seat ${r.seat}`;
    case 'withdrawal': return `Withdrew from seat ${r.seat}`;
    case 'queue_join': return `Joined the waitlist as number ${r.position}`;
    case 'queue_leave': return 'Left the waitlist';
    case 'offer_acceptance': return `Accepted the seat offer: seat ${r.seat}`;
    case 'reconfirmation': return `Reconfirmed ${pair} for the new schedule`;
    case 'invitation': return `Invited ${names.person(r.candidate_id)} to replace ${names.person(r.replaces_id)}`;
    case 'invitation_withdrawal': return `Withdrew the invitation to ${names.person(r.candidate_id)}`;
    case 'substitution': return `Confirmed ${pair}; ${names.person(r.released_player_id)} released`;
    case 'score_report': return `Reported ${r.score[0]}–${r.score[1]} for ${roundLabel(r.round_id)} (${r.match_status})`;
    default: return RECEIPT[r.kind] || r.kind;
  }
}

export async function page(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team, asOf} = L;
  const base = '/league/' + id;
  if (!team) return {title: 'My team', sidebar: L, body: h('div.page', h('h1.page-title', 'My team'), empty('This account does not captain a team.'))};
  const names = L.names;
  const entry = team.seat_entry;
  const offer = team.offers.find(o => o.status === 'open');
  const status = h('div.action-status', {'aria-live': 'polite'});
  const standing = team.standing;
  const toneOf = {seated: 'green', pending_reconfirmation: 'amber', offered: 'amber', waitlisted: 'blue'};

  // ---- status card
  const actions = [];
  let detail = [];
  if (standing === 'seated' && entry) {
    detail = [['Seat', 'Seat ' + entry.seat + ' of ' + ed.capacity + ', confirmed'], ['Players', names.pair(entry.players)],
      ['Schedule', 'Current schedule' + (ed.schedule_history.length > 1 ? ' (after ' + plural(ed.schedule_history.length - 1, 'change') + ')' : '')]];
    if (ed.phase === 'open') actions.push(h('button.btn.btn-danger-outline', {type: 'button', on: {click: () => act(ctx, {family: 'entry', args: {edition_id: id, action: 'withdraw'}, status,
      title: 'Withdraw ' + team.name + ' from ' + ed.title + '?', confirmLabel: 'Withdraw team', tone: 'danger',
      describe: (t, nm) => [facts([['Seat', 'Seat ' + t.seat + ' is released'], ['Players', nm.pair(t.players || entry.players) + ' are free to enter elsewhere']]),
        h('p.muted', 'Re-entering later goes to the end of the line: the seat may be offered to a waitlisted team first.')],
      done: r => `${team.name} withdrew from seat ${r.seat}.`})}}, 'Withdraw from league'));
  } else if (standing === 'pending_reconfirmation' && entry) {
    detail = [['Seat', 'Seat ' + entry.seat + ' held until ' + when(entry.hold.confirm_by)], ['Roster on file', names.pair(entry.players)], ['Time left', left(asOf, entry.hold.confirm_by) || 'Deadline reached']];
  } else if (standing === 'offered' && offer) {
    detail = [['Seat offered', 'Seat ' + offer.seat], ['Hold expires', when(offer.expires_at)], ['Time left', left(asOf, offer.expires_at) || 'Expired'],
      ['Players', team.waitlist ? names.pair(team.waitlist.players) : '—']];
    actions.push(h('button.btn.btn-primary#accept-offer', {type: 'button', on: {click: () => act(ctx, {family: 'entry', args: {edition_id: id, action: 'accept', offer_id: offer.offer_id}, status,
      title: 'Accept seat ' + offer.seat + '?', confirmLabel: 'Accept seat',
      describe: (t, nm) => [facts([['Seat', 'Seat ' + t.seat + ' (confirmed on acceptance)'], ['Players', nm.pair(t.players)], ['Offer expires', when(offer.expires_at)]]),
        h('p.muted', 'By accepting you attest that both players can attend every round of the current schedule.')],
      done: r => `${team.name} holds seat ${r.seat}.`})}}, 'Accept seat ' + offer.seat));
  } else if (standing === 'waitlisted' && team.waitlist) {
    detail = [['Waitlist place', 'Number ' + team.waitlist.position + ' of ' + ed.waitlist.length], ['Joined', when(team.waitlist.joined_at)], ['Players', names.pair(team.waitlist.players)]];
  } else {
    const last = team.entries[team.entries.length - 1];
    detail = [['Status', STANDING[standing] || standing], last && last.ended_at ? ['Since', when(last.ended_at)] : null];
    if (ed.phase === 'open') actions.push(h('a.btn.btn-primary', {href: base + '/register'}, standing === 'not_entered' ? 'Register Now' : 'Register again'));
  }
  if ((standing === 'waitlisted' || standing === 'offered') && ed.phase === 'open') {
    actions.push(h('button.btn.btn-plain-outline', {type: 'button', on: {click: () => act(ctx, {family: 'entry', args: {edition_id: id, action: 'leave'}, status,
      title: 'Leave the waitlist?', confirmLabel: 'Leave waitlist', tone: 'danger',
      describe: t => [facts([['Waitlist place', 'Number ' + t.position + ' is given up'], t.cancels_offer_id ? ['Seat offer', 'The open seat offer is cancelled'] : null]),
        h('p.muted', 'Joining again later puts your team at the end of the waitlist.')],
      done: () => `${team.name} left the waitlist.`})}}, 'Leave waitlist'));
  }
  const statusCard = h('section.card.status-card',
    h('div.status-head', badge(STANDING[standing] || standing, toneOf[standing] || 'neutral'), h('h2', headline(team, ed, offer))),
    facts(detail), actions.length ? h('div.actions', actions) : null, status);

  // ---- schedule change (W2)
  let change = null;
  if (entry && entry.status === 'pending_reconfirmation') change = changeBlock(ctx, ed, team, names, entry, asOf);

  // ---- history tables
  const inv = team.invitations;
  const body = h('div.page',
    h('header.team-head', avatar(team.team_id, team.name, 'lg'),
      h('div', h('p.caps.profile-kind', 'My team'), h('h1.page-title', team.name), h('p.muted', 'Captain ' + names.person(team.captain_id) + ' (you) · ' + ed.title))),
    statusCard,
    change,
    !change && inv.length ? section('Invitations', null, invitationTable(ctx, ed, team, names, null)) : null,
    team.offers.length ? section('Seat offers', null, h('table.table',
      h('thead', h('tr', h('th', {scope: 'col'}, 'Seat'), h('th', {scope: 'col'}, 'Offered'), h('th', {scope: 'col'}, 'Accept by'), h('th', {scope: 'col'}, 'Status'))),
      h('tbody', team.offers.map(o => h('tr', h('td', 'Seat ' + o.seat), h('td', when(o.offered_at)), h('td', when(o.expires_at)), h('td', OFFER[o.status] || o.status)))))) : null,
    team.rosters.length ? section('Roster', null, h('table.table',
      h('thead', h('tr', h('th', {scope: 'col'}, 'Lineup'), h('th', {scope: 'col'}, 'Players'), h('th', {scope: 'col'}, 'Since'), h('th', {scope: 'col'}, 'How'))),
      h('tbody', team.rosters.map((r, i) => h('tr' + (entry && r.revision === entry.roster_revision ? '.own' : ''), h('td', 'Lineup ' + r.revision + (entry && r.revision === entry.roster_revision ? ' (on file)' : '')),
        h('td', names.pair(r.players)), h('td', when(r.created_at)), h('td', r.origin === 'substitution' ? 'Substitute confirmed' : i === 0 ? 'Registration' : 'Re-entry')))))) : null,
    section('Receipts', h('a', {href: '/notices?league=' + id}, 'Notices for this league'),
      team.receipts.length ? h('table.table',
        h('thead', h('tr', h('th', {scope: 'col'}, 'When'), h('th', {scope: 'col'}, 'What happened'), h('th', {scope: 'col'}, 'Receipt'))),
        h('tbody', [...team.receipts].reverse().map(r => h('tr', h('td', when(r.recorded_at)), h('td', receiptText(r, names)), h('td.mono', r.receipt_id.toUpperCase())))))
        : empty('No receipts yet in this league.')));
  return {title: 'My team · ' + ed.title, sidebar: L, body};
}

function headline(team, ed, offer) {
  const e = team.seat_entry;
  switch (team.standing) {
    case 'seated': return `${team.name} holds seat ${e.seat}`;
    case 'pending_reconfirmation': return `Seat ${e.seat} is held until ${when(e.hold.confirm_by)}`;
    case 'offered': return `Seat ${offer.seat} is held for ${team.name}`;
    case 'waitlisted': return `${team.name} is number ${team.waitlist.position} on the waitlist`;
    case 'released': return `Seat released: the pair was not reconfirmed in time`;
    case 'withdrawn': return `${team.name} withdrew from this league`;
    case 'not_entered': return `${team.name} has not entered ${ed.title}`;
    default: return STANDING[team.standing] || team.standing;
  }
}

function changeBlock(ctx, ed, team, names, entry, asOf) {
  const id = ed.edition_id;
  const rev = ed.schedule_history.find(s => s.event_id === entry.hold.change_event_id) || ed.schedule_history[ed.schedule_history.length - 1];
  const open = team.invitations.find(i => ['awaiting_reply', 'accepted'].includes(i.status));
  const status = h('div.action-status', {'aria-live': 'polite'});
  const draft = candidates.get(id) || {candidate: '', checked: null};
  candidates.set(id, draft);
  const partner = entry.players[1];
  const result = h('div#candidate-result', {'aria-live': 'polite'}, draft.checked ? candidateLine(draft.checked, names) : null);
  const check = async () => {
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(draft.candidate)) { result.replaceChildren(alertBox('error', null, h('p', 'Enter the member handle printed on their Lantern Table card.'))); return null; }
    result.replaceChildren(h('p.muted', 'Checking…'));
    try {
      const r = await read('eligibility.get', {edition_id: id, player_id: draft.candidate});
      const nm = makeNames(r);
      Object.assign(names.people, nm.people);
      draft.checked = {...r.eligibility, name: nm.person(r.eligibility.player_id)};
      result.replaceChildren(candidateLine(draft.checked, names));
      return draft.checked;
    } catch (error) { result.replaceChildren(alertBox('error', null, h('p', error.message))); return null; }
  };
  const roundsTable = h('table.table.compact',
    h('thead', h('tr', h('th', {scope: 'col'}, 'Round'), h('th', {scope: 'col'}, 'Was'), h('th', {scope: 'col'}, 'Now'))),
    h('tbody', ed.rounds.map(r => {
      const moved = rev && rev.change.round_id === r.round_id;
      return h('tr' + (moved ? '.own' : ''), h('td', roundLabel(r.round_id)), h('td', moved ? when(rev.change.old_start) : '—'), h('td', when(r.start), moved ? h('span.inline-badge', badge('Moved', 'amber')) : null));
    })));
  return h('section.card.change-card',
    h('h2', icon('calendar', 'icon icon-accent'), 'Schedule change: confirm your lineup'),
    h('p', rev ? `The desk moved ${roundLabel(rev.change.round_id)} from ${when(rev.change.old_start)} to ${when(rev.change.new_start)} (published ${when(rev.published_at)}).` : 'The schedule changed.',
      ' Your seat is held until ', h('strong', when(entry.hold.confirm_by)), ` (${left(asOf, entry.hold.confirm_by) || 'deadline reached'} left). If nothing is confirmed by then, seat ${entry.seat} is released.`),
    roundsTable,
    h('div.change-options',
      h('div.option',
        h('h3', 'Keep your pair'),
        h('p', 'Both ', h('strong', names.pair(entry.players)), ' can play every round of the new schedule.'),
        h('button.btn.btn-primary#reconfirm', {type: 'button', on: {click: () => act(ctx, {family: 'roster', args: {edition_id: id, action: 'reconfirm'}, status,
          title: 'Reconfirm ' + names.pair(entry.players) + '?', confirmLabel: 'Reconfirm pair',
          describe: (t, nm) => [facts([['Seat', 'Seat ' + t.seat + ' becomes confirmed'], ['Players', nm.pair(t.players) + ' (lineup ' + t.roster_revision + ', unchanged)'],
            ['Schedule', t.rounds.map(r => roundLabel(r.round_id) + ': ' + when(r.start)).join('; ')], ['Deadline', when(t.confirm_by)]]),
            h('p.muted', 'By confirming you attest that the same pair can attend every round of the new schedule.' + (open ? ' The open invitation is closed.' : ''))],
          done: r => `${team.name} keeps seat ${r.seat} with ${makeNames({names: {people: names.people, teams: {}}}).pair(r.players)}.`})}}, 'Reconfirm ' + names.pair(entry.players))),
      h('div.option',
        h('h3', 'Or name a substitute for ' + names.person(partner)),
        open ? h('p', 'You have an open invitation to ', h('strong', names.person(open.candidate_id)), '. Withdraw it below before inviting someone else.') : [
          h('label.field-label', {for: 'candidate'}, 'Substitute\'s member handle'),
          h('div.inline',
            h('input#candidate', {type: 'text', value: draft.candidate, autocomplete: 'off', spellcheck: 'false', placeholder: 'e.g. mei',
              on: {input: e => { draft.candidate = e.target.value.trim().toLowerCase(); draft.checked = null; markDirty(); result.replaceChildren(); }}}),
            h('button.btn.btn-outline', {type: 'button', on: {click: check}}, 'Check member')),
          h('p.help', 'TableRound checks membership and that they are free in this league. It cannot see their calendar: ask them about the dates first.'),
          result,
          h('button.btn.btn-outline#review-invite', {type: 'button', on: {click: async () => {
            const c = draft.checked && draft.checked.player_id === draft.candidate ? draft.checked : await check();
            if (!c) return;
            act(ctx, {family: 'roster', args: {edition_id: id, action: 'invite', candidate_id: draft.candidate}, status,
              title: 'Invite ' + c.name + ' to replace ' + names.person(partner) + '?', confirmLabel: 'Send invitation',
              describe: (t, nm) => [facts([['Invite', nm.person(t.candidate_id)], ['Replaces', nm.person(t.replaces_id)], ['Seat', 'Seat ' + t.seat + ' (still held, not changed yet)'],
                ['Reply by', when(t.expires_at)]]), h('p.muted', 'An invitation changes nothing yet: ' + nm.pair(entry.players) + ' stay on file until ' + nm.person(t.candidate_id) + ' accepts and you confirm.')],
              done: (r, nm) => `Invitation sent to ${nm.person(r.candidate_id)}. ${names.pair(entry.players)} stay on file until you confirm.`});
          }}}, 'Review invitation')])),
    status,
    team.invitations.length ? [h('h3.sub', 'Invitations'), invitationTable(ctx, ed, team, names, status)] : h('p.muted', 'No invitations sent for this change.'));
}

function candidateLine(c, names) {
  if (c.eligible) return alertBox('ok', null, h('p', h('strong', c.name), ' is an active member and free in this league.'));
  return alertBox('error', null, h('p', reasonText(c.reason, c.message, names)));
}

function invitationTable(ctx, ed, team, names, status) {
  const id = ed.edition_id;
  const st = status || h('div.action-status', {'aria-live': 'polite'});
  const rows = team.invitations.map(i => {
    const actions = [];
    if (['awaiting_reply', 'accepted'].includes(i.status)) {
      actions.push(h('button.btn.btn-plain-outline.btn-small', {type: 'button', on: {click: () => act(ctx, {family: 'roster', args: {edition_id: id, action: 'withdraw_invitation', invitation_id: i.invitation_id}, status: st,
        title: 'Withdraw the invitation to ' + names.person(i.candidate_id) + '?', confirmLabel: 'Withdraw invitation', tone: 'danger',
        describe: (t, nm) => [h('p', nm.person(t.candidate_id) + ' can no longer accept it. You can invite someone else before the deadline.')],
        done: () => `Invitation to ${names.person(i.candidate_id)} withdrawn.`})}}, 'Withdraw'));
    }
    if (i.status === 'accepted') {
      actions.unshift(h('button.btn.btn-primary.btn-small#confirm-substitute', {type: 'button', on: {click: () => act(ctx, {family: 'roster', args: {edition_id: id, action: 'substitute', invitation_id: i.invitation_id}, status: st,
        title: 'Confirm ' + names.person(i.candidate_id) + ' in place of ' + names.person(i.replaces_id) + '?', confirmLabel: 'Confirm substitute',
        describe: (t, nm) => [facts([['New lineup', nm.pair(t.players) + ' (lineup ' + t.base_roster_revision + ' → ' + t.roster_revision + ')'], ['Released', nm.person(t.replaces_id)],
          ['Seat', 'Seat ' + t.seat + ' becomes confirmed'], ['Deadline', when(t.confirm_by)]])],
        done: (r, nm) => `${team.name} confirmed ${nm.pair(r.players)} on seat ${r.seat}.`})}}, 'Confirm ' + names.person(i.candidate_id)));
    }
    return h('tr', h('td', h('strong', names.person(i.candidate_id)), h('small.block', 'to replace ' + names.person(i.replaces_id))), h('td', when(i.invited_at)),
      h('td', badge(INVITE[i.status] || i.status, i.status === 'accepted' ? 'green' : i.status === 'awaiting_reply' ? 'blue' : 'neutral'),
        i.reply ? h('small.block', (i.reply.answer === 'accept' ? 'Accepted ' : 'Declined ') + when(i.reply.at)) : null),
      h('td.actions-cell', actions));
  });
  return [h('table.table',
    h('thead', h('tr', h('th', {scope: 'col'}, 'Player'), h('th', {scope: 'col'}, 'Invited'), h('th', {scope: 'col'}, 'Reply'), h('th', {scope: 'col'}, h('span.sr-only', 'Actions')))),
    h('tbody', rows)), status ? null : st];
}
