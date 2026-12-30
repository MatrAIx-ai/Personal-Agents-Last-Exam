// Notification wording, shared by the header's dropdown and the home page's timeline.
export function notificationHref(n) {
  return {game: '/game/', challenge: '/challenge/', player: '/@/', team: '/team/', swiss: '/swiss/'}[n.ref_type] + encodeURIComponent(n.ref_id);
}
export function notificationTitle(n) {
  return {opponent_moved: 'Your turn', draw_offered: 'Draw offer', draw_answered: 'Draw answer', opponent_resigned: 'Game over', challenge_received: 'Challenge',
    challenge_answered: 'Challenge answered', followed: 'New follower', team_decision: 'Team', swiss_round: 'Swiss round started', swiss_game_finished: 'Swiss game over',
    time_running_out: 'Time is running out'}[n.kind] || n.kind;
}
export function notificationText(n) {
  const who = n.actor?.display_name || '';
  return {opponent_moved: who + ' moved', draw_offered: who + ' offers a draw', draw_answered: who + ' answered your draw offer', opponent_resigned: who + ' resigned',
    challenge_received: who + ' challenges you', challenge_answered: who + ' answered your challenge', followed: who + ' started following you',
    team_decision: 'Your join request was decided', swiss_round: 'Your pairing is ready', swiss_game_finished: 'Result recorded',
    time_running_out: 'Your move is due soon'}[n.kind] || '';
}
