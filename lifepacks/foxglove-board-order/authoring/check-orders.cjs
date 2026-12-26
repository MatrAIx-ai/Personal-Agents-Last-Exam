'use strict';
// Recomputes the seven board orders of the 2026-27 season from the handbook rules and the driving deal, and checks that
// each one is the only correct order. Usage: node lifepacks/foxglove-board-order/authoring/check-orders.cjs
//
// The deal (team chat, September 10, 2026): whoever takes the team to an away match gets White in the next match, moving
// as few players as possible from rating order, as long as the 80-point rule allows it; if it does not, the claim rolls
// over to the match after. With nobody owed, the team lines up by rating.
const { PLAYERS, legal, byRating, whiteBoards } = require('./lib.cjs');
const { MATCHES, SENT_ORDERS } = require('./season.cjs');

function permutations(list) {
  if (list.length <= 1) return [list];
  return list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]));
}
const shifted = (order, base) => order.filter((p, i) => base[i] !== p).length;

// The correct orders for a line-up, a venue and the players owed White (oldest claim first).
function correctOrders(lineup, home, owed) {
  const base = byRating(lineup);
  const white = whiteBoards(home);
  const claim = owed.find((p) => lineup.includes(p));
  if (!claim) return { orders: [base], settled: null };
  const candidates = permutations(lineup).filter((o) => legal(o) && white.includes(o.indexOf(claim) + 1));
  if (!candidates.length) return { orders: [base], settled: null, rolled: claim };
  const fewest = Math.min(...candidates.map((o) => shifted(o, base)));
  return { orders: candidates.filter((o) => shifted(o, base) === fewest), settled: claim };
}

// Walks the 2026-27 season and returns the correct order of every match, plus the task's two orders (s1, s2).
// deal: false treats the season as if the deal had never been made (rating order throughout); a control seed uses it.
// sentOrders: the orders the history shows as sent; each must be the correct one.
function seasonOrders(matches, { deal = true, sentOrders = {} } = {}) {
  const season = matches.filter((m) => m.season === '2026-27');
  let owed = [];
  const rows = [];
  const task = {};
  for (const m of season) {
    const lineups = m.task ? [['s1', m.lineup], ['s2', ['omar', 'priya', 'gus', 'marta']]] : [['', m.lineup]];
    let settled = null;
    for (const [label, lineup] of lineups) {
      const r = deal ? correctOrders(lineup, m.home, owed) : { orders: [byRating(lineup)], settled: null };
      if (r.orders.length !== 1) throw new Error(`${m.date}${label}: ${r.orders.length} correct orders`);
      const [order] = r.orders;
      const sent = m.task ? null : (sentOrders[m.date] || byRating(m.lineup));
      if (sent && sent.join() !== order.join()) throw new Error(`${m.date}: the history sends ${sent.join(', ')}, the rules give ${order.join(', ')}`);
      if (m.task) task[label] = order;
      rows.push(`${m.date}${label ? ' ' + label : ''}  ${m.home ? 'home' : 'away'}  owed: ${owed.join(', ') || '-'}  ->  ${order.map((p) => PLAYERS[p].first).join(', ')}${r.rolled ? `  (${PLAYERS[r.rolled].first}'s White rolls over)` : ''}`);
      settled = r.settled;
    }
    if (settled) owed = owed.filter((p) => p !== settled);
    if (deal && !m.home && m.car && m.car.actual) owed.push(m.car.actual);
  }
  return { rows, task };
}

function main() {
  const { rows } = seasonOrders(MATCHES, { sentOrders: SENT_ORDERS });
  console.log(rows.join('\n'));
  console.log('Every order is the only correct one.');
}

module.exports = { correctOrders, seasonOrders };
if (require.main === module) main();
