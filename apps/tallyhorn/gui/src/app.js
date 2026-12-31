// Tallyhorn business page: scores, game pages with the box score and where to watch, standings, team and player
// pages, the fan's settings (spoiler mode, alerts, notices) and the Mossgate fantasy league (my team, matchup,
// players, waiver claims, trades) for the bound account. Every record comes from Tallyhorn's Agent tools through the
// shared Web Host (runtime/web/server.cjs); nothing from the fixtures or the dataset is embedded here. The pages
// follow the products a fan uses for each job: ESPN's scoreboard, game page, team schedule and standings, the NBA
// app's broadcaster listing, and ESPN Fantasy's team, matchup, waiver and trade screens, under Tallyhorn's own name
// and colours. As on ESPN, a scores strip runs across the top of every page, and the scoreboard and standings have a
// right rail with the favourite teams and the latest notices. Spoiler mode applies on every page, as it does to the
// Agent's reads: a hidden game's result shows only after Show result, which marks the game seen.
import {el as make} from '/shared/client.js';

// The shared el(), with every element that handles an event marked data-handles="click change …", so a browser test can
// tell that each visible control responds (listeners are not visible in the DOM otherwise).
const el = (tag, attrs = {}, ...children) => {
  const n = make(tag, attrs, ...children), events = Object.keys(attrs).filter(k => k.startsWith('on')).map(k => k.slice(2));
  if (events.length) n.dataset.handles = events.join(' ');
  return n;
};
const handle = (n, event, fn) => { n.addEventListener(event, fn); n.dataset.handles = ((n.dataset.handles || '') + ' ' + event).trim(); return n; };

const T = {
  league: 'tallyhorn.league.get', calendar: 'tallyhorn.league.calendar', team: 'tallyhorn.teams.get', search: 'tallyhorn.players.search', player: 'tallyhorn.players.get',
  games: 'tallyhorn.games.list', game: 'tallyhorn.games.get', watch: 'tallyhorn.watch.options', services: 'tallyhorn.services.list',
  account: 'tallyhorn.account.get', alerts: 'tallyhorn.alerts.list', notices: 'tallyhorn.notices.list', fantasy: 'tallyhorn.fantasy.league.get',
  roster: 'tallyhorn.fantasy.roster.get', lineup: 'tallyhorn.fantasy.lineup.get', matchup: 'tallyhorn.fantasy.matchup.get',
  claims: 'tallyhorn.fantasy.claims.list', trades: 'tallyhorn.fantasy.trades.list',
  updateAccount: 'tallyhorn.account.update', spoilers: 'tallyhorn.spoilers.set', markSeen: 'tallyhorn.games.mark_seen',
  createAlert: 'tallyhorn.alerts.create', updateAlert: 'tallyhorn.alerts.update', deleteAlert: 'tallyhorn.alerts.delete',
  setLineup: 'tallyhorn.fantasy.lineup.set', add: 'tallyhorn.fantasy.roster.add', drop: 'tallyhorn.fantasy.roster.drop',
  claim: 'tallyhorn.fantasy.claims.create', updateClaim: 'tallyhorn.fantasy.claims.update', cancelClaim: 'tallyhorn.fantasy.claims.cancel',
  propose: 'tallyhorn.fantasy.trades.propose', respond: 'tallyhorn.fantasy.trades.respond', cancelTrade: 'tallyhorn.fantasy.trades.cancel'
};
// The read tools, other than the account read that starts every page load (it gives the state version).
const READS = new Set([T.league, T.team, T.search, T.player, T.games, T.game, T.watch, T.services, T.alerts, T.notices, T.fantasy, T.roster, T.lineup, T.matchup, T.claims, T.trades]);
const SLOTS = ['G1', 'G2', 'F1', 'F2', 'C', 'UTIL1', 'UTIL2'];
const SLOT_FITS = {G1: 'G', G2: 'G', F1: 'F', F2: 'F', C: 'C'};
const KIND_LABEL = {game_start: 'Game start', close_game: 'Close game', game_final: 'Final score', injury: 'Injury', schedule_change: 'Schedule change',
  trade_offer: 'Trade offer', trade_response: 'Trade response', waiver_result: 'Waiver result'};
const REASON = {in_market: 'blacked out in this region (the team’s home market)', national_exclusive: 'blacked out: a national exclusive on Arcline Sports',
  player_taken: 'another team claimed him first', roster_full: 'the roster was full', drop_not_on_roster: 'the player to drop had left the roster',
  drop_locked: 'the player to drop was a locked starter', player_locked: 'a player was locked in a starting slot', not_on_roster: 'a player had left the roster',
  invalid: 'not valid at the run'};
// Why an accepted trade failed, on its card: the checks made when the other team accepted.
const TRADE_FAILED = {not_on_roster: 'a player in it had already left his fantasy roster', player_locked: 'a player in it was locked in a starting slot that week',
  roster_full: 'a roster would have gone over 12 players'};
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), account = null;
// The version observed by the read that rendered the current page. Writes send it unchanged, so a change made
// elsewhere in the meantime (by the assistant, a game event or time passing) is reported as a conflict.
let pageVersion = null, busy = false;
// The write whose answer was lost, while it is not known whether it was applied: it keeps its request ID and the version
// it was first sent with, so that sending it again is the very same request (see write()).
let unknown = null;

// ---------- styling ----------
// The Host's content policy refuses style attributes and <style> elements; a constructed stylesheet is how an App
// adds CSS. It is adopted after /shared/style.css, so its rules win over the shared ones.
const CSS = `
:root{--th-ink:#10202b;--th-muted:#5b6b76;--th-line:#d9e1e6;--th-bg:#f3f6f8;--th-card:#fff;--th-brand:#0b5d6b;--th-brand-2:#e8772e;--th-good:#1d7a46;--th-warn:#b25e09;--th-bad:#b3261e}
body{background:var(--th-bg);color:var(--th-ink);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0}
#app{max-width:1280px;margin:0 auto}
.th-header{background:var(--th-ink);color:#fff;padding:10px 16px 0}
.th-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.th-brand{display:flex;align-items:center;gap:8px;color:#fff;text-decoration:none}
.th-brand h1{font-size:22px;margin:0;letter-spacing:.5px;font-weight:800}
.th-mark{width:26px;height:26px;border-radius:50%;background:conic-gradient(var(--th-brand-2) 0 25%,#fff 0 30%,var(--th-brand) 0 100%);box-shadow:inset 0 0 0 3px var(--th-ink)}
.th-account{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:13px}
.th-account small{display:block;color:#b8c6cf}
.th-refresh{background:transparent;color:#fff;border:1px solid #4d6170;border-radius:6px;padding:5px 10px;cursor:pointer}
.th-header .th-refresh:hover,.th-header .th-refresh:focus-visible{background:#24394a;color:#fff;border-color:#6b8090}
.th-nav{display:flex;gap:2px;overflow-x:auto;margin-top:8px;scrollbar-width:none}
.th-nav a{color:#c9d6de;text-decoration:none;padding:8px 8px;white-space:nowrap;border-bottom:3px solid transparent;font-weight:600;font-size:14px}
.th-nav a[aria-current=page]{color:#fff;border-color:var(--th-brand-2)}
.th-nav .sep{border-left:1px solid #3a4c58;margin:8px 4px}
#status{height:auto;min-height:30px;margin:0;padding:6px 16px 4.5px;font-size:13px;background:#e3ecf0;color:var(--th-muted)}
#status[data-error]{background:#fbe9e7;color:var(--th-bad);font-weight:600}
#status[data-error],#status[data-note],#status[data-done]{position:sticky;top:0;z-index:5}
.page{padding:14px 16px 40px}
.th-foot{padding:12px 16px 28px;font-size:13px;color:var(--th-muted);border-top:1px solid var(--th-line)}
.th-foot a{color:var(--th-brand);font-weight:600}
h2.title{font-size:22px;margin:4px 0 10px}
#page h2[tabindex="-1"]:focus,#page h3[tabindex="-1"]:focus,#status:focus{outline:none}
.datebar [hidden]{display:none}
h3{margin:12px 0 6px}
.muted{color:var(--th-muted)}
.card{background:var(--th-card);border:1px solid var(--th-line);border-radius:10px}
.pad{padding:12px 14px}
.cols{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:14px}
@media (max-width:820px){.cols{grid-template-columns:minmax(0,1fr)}}
@media (max-width:900px){.cols.matchup{grid-template-columns:minmax(0,1fr)}}
.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.spread{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.badge{display:inline-block;white-space:nowrap;font-size:12px;font-weight:700;border-radius:999px;padding:1px 8px;background:#e7eef2;color:var(--th-ink)}
.badge[data-status=final],.badge[data-status=won],.badge[data-status=completed],.badge[data-status=active]{background:#dff3e6;color:var(--th-good)}
.badge[data-status=in_progress],.badge[data-status=pending],.badge[data-status=questionable]{background:#fff1dc;color:var(--th-warn)}
.badge[data-status=postponed],.badge[data-status=lost],.badge[data-status=invalid],.badge[data-status=out],.badge[data-status=doubtful],.badge[data-status=failed],.badge[data-status=rejected]{background:#fde2df;color:var(--th-bad)}
.badge[data-status=rescheduled],.badge[data-status=expired],.badge[data-status=cancelled]{background:#ece6f6;color:#5a3d8a}
button,.btn{font:inherit;font-size:14px;border:1px solid var(--th-line);background:#fff;border-radius:6px;padding:5px 11px;cursor:pointer;color:var(--th-ink);text-decoration:none;display:inline-block}
button.primary,.btn.primary{background:var(--th-brand);border-color:var(--th-brand);color:#fff}
button.danger{background:#fff;border-color:#e9b8b3;color:var(--th-bad)}
button:disabled{opacity:.5;cursor:default}
input:disabled,select:disabled,textarea:disabled{opacity:.55;cursor:default}
select,input[type=text],input[type=search],input[type=date],input[type=number]{font:inherit;font-size:14px;padding:5px 8px;border:1px solid var(--th-line);border-radius:6px;background:#fff;max-width:100%}
.field{display:flex;flex-direction:column;gap:3px;font-size:13px;color:var(--th-muted)}
.form-row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--th-line);vertical-align:middle}
th{font-size:12px;text-transform:uppercase;letter-spacing:.4px;color:var(--th-muted);white-space:nowrap}
.scroll table{min-width:520px}
[data-lineup] table{min-width:0}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
[data-game-log] td:first-child{white-space:nowrap}
.scroll{overflow-x:auto}
/* A table wider than its card scrolls sideways; the column that names each row (stick) stays in view meanwhile. */
.scroll .stick{position:sticky;left:0;z-index:1;background:var(--th-card)}
[data-available] td,[data-available] th{height:48px;padding-top:4px;padding-bottom:4px;box-sizing:border-box}
[data-available] .avail{display:flex;align-items:center;gap:10px}
[data-available] .avail-status{flex:0 0 128px}
[data-available] .avail .row{flex-wrap:nowrap}[data-available] .avail select{flex:none;width:150px}
[data-available] .avail button{flex:none}
.mark{flex:none;display:inline-block;vertical-align:middle;object-fit:cover;border-radius:8px;background:#dfe7eb}
.face{border-radius:50%;flex:none;display:inline-block;vertical-align:middle;object-fit:cover;background:#e3e9ec;box-sizing:border-box}
.face.team-pic{object-fit:contain;background:#f3f6f7;border:1px solid var(--th-line);padding:2px}
.credit-row{display:flex;gap:12px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--th-line)}
.credit-row img{width:56px;height:56px;border-radius:8px;object-fit:cover;flex:none}
.teamline{display:flex;align-items:center;gap:8px}
[data-record]{white-space:nowrap}
.field[hidden]{display:none}
.alert-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.alert-part{display:inline-flex;align-items:center;gap:8px}
.teamline a,.plink{color:var(--th-ink);font-weight:600;text-decoration:none}
.teamline a:hover,.plink:hover{text-decoration:underline}
.scoreboard{display:flex;flex-direction:column;gap:10px}
.game-row{display:grid;grid-template-columns:112px minmax(0,1fr) minmax(0,210px) auto;align-items:center;gap:16px;padding:12px 16px}
.game-row .gstatus{font-size:14px}
.game-row table.lines{min-width:0;font-size:14px}
.game-row .lines th,.game-row .lines td{border:0;padding:3px 6px}
.game-row .lines td.q{color:var(--th-muted);width:30px}
.game-row .lines td.pts{font-size:19px;font-weight:800;width:44px}
.game-row .lines tr.loser td{color:var(--th-muted)}
.game-row .lines tr.loser td.pts{font-weight:600}
.game-row .ginfo{display:flex;flex-direction:column;gap:6px;font-size:13px;border-left:1px solid var(--th-line);padding-left:14px}
.game-row .glinks{display:flex;flex-direction:column;gap:6px;align-items:stretch}
@media (max-width:820px){.game-row{grid-template-columns:minmax(0,1fr) auto}.game-row .ginfo{grid-column:1/-1;border:0;padding:0;flex-direction:row;gap:16px}.game-row .gstatus{grid-column:1/-1}}
.game-card{padding:10px 12px;display:flex;flex-direction:column;gap:6px}
.game-card .line{display:flex;justify-content:space-between;align-items:center;gap:8px}
.game-card .pts{font-size:20px;font-weight:800;font-variant-numeric:tabular-nums}
.game-card .loser{color:var(--th-muted);font-weight:600}
.game-card .meta{font-size:13px;color:var(--th-muted);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
.hidden-score{font-weight:700;color:#5a3d8a}
.datebar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.datebar .day{font-weight:700;font-size:16px}
.datebar input{width:auto}
.datebar [data-action=open-day]{margin-block:-6px}
.daystrip a{font-size:13px}
.hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr);align-items:center;gap:10px;padding:16px}
.hero .side a{overflow-wrap:normal;word-break:normal}
.page td,.page td *,.page th,.hero,.hero *,.teamline,.teamline *{overflow-wrap:normal}
.hero .side{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}
.hero .big{font-size:40px;font-weight:800;font-variant-numeric:tabular-nums}
.hero .mid{text-align:center}
@media (max-width:520px){.hero .big{font-size:28px}.hero{padding:10px;gap:6px}.hero .side a{font-size:13px}.hero .mid{font-size:13px}}
.watch-row{border-top:1px solid var(--th-line);padding:8px 0}
.verdict{font-weight:700;padding:8px 10px;border-radius:8px;background:#e7f3ee;color:var(--th-good)}
.verdict[data-ok=false]{background:#fdecea;color:var(--th-bad)}
.lock{color:var(--th-bad);font-weight:700}
.slot{font-weight:800;color:var(--th-brand);white-space:nowrap}
.empty{padding:20px;text-align:center;color:var(--th-muted);background:#fff;border:1px dashed var(--th-line);border-radius:10px}
.banner{padding:10px 12px;border-radius:8px;background:#e8f1f6;margin-bottom:12px}
.banner p{margin:0}
.notice{padding:10px 0;border-bottom:1px solid var(--th-line)}
.notice:last-child{border-bottom:0}
.inline-error{color:var(--th-bad);font-weight:600;font-size:13px}
.inline-error:empty{display:none}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.tabs a{padding:5px 10px;border-radius:999px;border:1px solid var(--th-line);text-decoration:none;color:var(--th-ink);background:#fff;font-size:14px}
.tabs a[aria-current=page]{background:var(--th-ink);color:#fff;border-color:var(--th-ink)}
.switch>button{flex:none;white-space:nowrap}
.switch{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--th-line)}
.offer{padding:12px 14px;margin-bottom:10px}
.offer .sides{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media (max-width:620px){.offer .sides{grid-template-columns:1fr}}
.offer .sides .their-drops{grid-column:1}.offer .sides .own-drops{grid-column:2}
@media (max-width:620px){.offer .sides .their-drops,.offer .sides .own-drops{grid-column:auto}}
.checks{display:flex;flex-direction:column;gap:4px;max-height:280px;overflow:auto}
.checks label{display:flex;flex-direction:row;justify-content:flex-start;gap:6px;align-items:center;font-size:14px;color:var(--th-ink);text-align:left;width:auto;margin:0}
.checks input[type=checkbox]{width:auto;flex:none;margin:0}
.pick-row{display:flex;align-items:center;gap:10px}
.pick-row.off{display:none}
.pick-row>a{color:var(--th-ink);font-size:14px}
[data-player-positions]{margin-top:10px}
@media (max-width:760px){[data-injury-team] .scroll td.stick{padding-right:12px}}
@media (max-width:430px){[data-injury-team] .scroll td.stick{padding-right:8px}}
.claim-drop{display:flex;align-items:center;gap:8px;margin-top:6px}.claim-drop select{width:240px;min-width:0}.claim-drop button{flex:none}
form[role=search]{flex-wrap:nowrap}form[role=search] button{flex:none}form[role=search] input{min-width:0}
.claim-warning{color:var(--th-warn);font-weight:600;font-size:13px;margin:6px 0 0;max-width:60ch}
.claim-mark{color:var(--th-warn);font-weight:600;white-space:nowrap}.claim-mark.off{visibility:hidden}
[data-claim-warnings]{padding-top:10px;border-top:1px solid var(--th-line)}
dialog{border:1px solid var(--th-line);border-radius:12px;max-width:440px;width:calc(100% - 32px);translate:0 var(--th-shift,0px)}
dialog .form-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
[data-drop-warnings]{display:flex;flex-direction:column;gap:6px;margin:10px 0 0}
[data-drop-warning]{margin:0;padding:8px 10px;border-radius:8px;background:#fde2df;color:var(--th-bad)}
.venue-photo{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;border-radius:8px;margin:6px 0}
.title-row{gap:10px}.title-row h2.title{margin:0}
.drop-pick{border:1px solid var(--th-line);border-radius:8px;padding:6px 10px;margin:8px 0;max-height:260px;overflow:auto}
.drop-pick label{display:flex;flex-direction:row;justify-content:flex-start;gap:8px;align-items:center;font-size:14px;color:var(--th-ink);text-align:left;width:auto;margin:0;padding:3px 0}
.drop-pick input[type=checkbox]{width:auto;flex:none;margin:0}
.drop-pick [data-drop-warning]{margin:0 0 6px 22px;padding:6px 8px;font-size:13px}
.crumbs{font-size:13px;margin-bottom:6px}
.crumbs a{color:var(--th-brand)}
.th-strip{display:flex;align-items:stretch;gap:4px;overflow-x:auto;background:#eef2f4;color:var(--th-ink);margin:-10px -16px 10px;padding:6px 12px;border-bottom:1px solid #c7d2d9;scrollbar-width:thin}
.th-strip:empty{display:none}
/* ESPN Fantasy has no scores strip: its pages open on the fantasy navigation (the strip stays on the league pages). */
[data-view=team] .th-strip,[data-view=matchup] .th-strip,[data-view=players] .th-strip,[data-view=claims] .th-strip,[data-view=trades] .th-strip,[data-view=league] .th-strip{display:none}
.th-strip .sday{flex:none;display:flex;align-items:center;padding:0 8px;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:var(--th-muted);white-space:nowrap}
.th-strip .sgame{flex:none;display:flex;flex-direction:column;gap:2px;min-width:118px;padding:5px 9px;background:#fff;border:1px solid var(--th-line);border-radius:6px;color:var(--th-ink);text-decoration:none;font-size:12px}
.th-strip .sgame:hover{border-color:var(--th-brand)}
.th-strip .sstatus{font-size:11px;font-weight:700;color:var(--th-muted);white-space:nowrap}
.th-strip .sline{display:flex;align-items:center;justify-content:space-between;gap:10px;font-weight:700;white-space:nowrap}
.th-strip .sline span{display:flex;align-items:center;gap:5px}
.th-strip .sline.loser{color:var(--th-muted);font-weight:600}
.th-strip .sline b{font-variant-numeric:tabular-nums}
.th-strip .sall{flex:none;display:flex;align-items:center;padding:0 10px;font-size:12px;font-weight:700;color:var(--th-brand);white-space:nowrap}
.with-rail{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}
@media (max-width:980px){.with-rail{grid-template-columns:minmax(0,1fr)}}
.rail{display:flex;flex-direction:column;gap:10px}
.rail h3{margin:6px 0 0;font-size:13px;text-transform:uppercase;letter-spacing:.4px;color:var(--th-muted)}
.rail-item{padding:10px 12px;display:flex;flex-direction:column;gap:5px;font-size:14px}
.rail-item p{margin:0}
.rail-watch{font-weight:700;color:var(--th-good)}
.rail-watch[data-rail-watch=false]{color:var(--th-bad)}
.sched td{white-space:nowrap}
[data-focus]{outline:3px solid var(--th-brand-2);outline-offset:2px;border-radius:8px;background:#fff8f0}
[data-injury-team] td.note{white-space:normal;min-width:260px}
[data-lineup] td:last-child .row{flex-wrap:nowrap}
.trade-sides{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin:10px 0}
@media (max-width:900px){.trade-sides{grid-template-columns:minmax(0,1fr)}}
.trade-side h4{margin:10px 12px 4px}
.trade-side table{min-width:0}
.trade-sum{margin:8px 12px;font-weight:600;font-size:14px}
.sched tr.part th,[data-lineup] tr.part th{background:#eef2f4;color:var(--th-ink)}
.stack{display:flex;flex-direction:column;gap:12px;min-width:0}
table.mini{font-size:13px}
table.mini th,table.mini td{padding:4px 4px}
table.mini td.num{white-space:nowrap}
table.mini tr.mine td{background:#eef6f7;font-weight:700}
table.lines th,table.lines td{text-align:center}
table.lines td:first-child,table.lines th:first-child{text-align:left}
th a.sort{color:inherit;text-decoration:none}
th a.sort:hover,th a.sort[aria-current=true]{color:var(--th-ink);text-decoration:underline}
.loading{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:18px 4px;color:var(--th-muted);font-weight:600}
.spinner{width:18px;height:18px;border-radius:50%;border:3px solid var(--th-line);border-top-color:var(--th-brand);animation:th-spin .8s linear infinite}
@keyframes th-spin{to{transform:rotate(360deg)}}
.skeleton{flex-basis:100%;display:grid;gap:10px}
.skeleton i{display:block;height:46px;border-radius:8px;background:linear-gradient(90deg,#e6ecef 0,#f4f7f8 50%,#e6ecef 100%);background-size:200% 100%;animation:th-shine 1.2s ease-in-out infinite}
@keyframes th-shine{from{background-position:100% 0}to{background-position:-100% 0}}
@media (prefers-reduced-motion:reduce){.spinner,.skeleton i{animation:none}}
.pager{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:12px 0}
.pager a[aria-current=page]{background:var(--th-ink);color:#fff;border-color:var(--th-ink)}
.showing{margin:6px 0 8px;font-size:13px}
/* Tablets and small windows. Players: the drop list and Add or Claim stand under the status, beside the name. My Team: each
   player takes two lines (up to 760 px the phone's stacked lines), so that the Move list keeps its width. Standings: rank and team stay in view. */
@media (max-width:1060px){
[data-available] .avail{flex-direction:column;align-items:flex-start;gap:4px}[data-available] .avail-status{flex:none}
[data-standings] tr>*:nth-child(1){position:sticky;left:0;z-index:1;background:var(--th-card);box-sizing:border-box;width:32px;min-width:32px;max-width:32px}
[data-standings] tr>*:nth-child(2){position:sticky;left:32px;z-index:1;background:var(--th-card)}
}
@media (max-width:1200px){[data-injury-team] td:last-child{min-width:104px}}
@media (min-width:761px) and (max-width:1120px){
[data-lineup] table,[data-lineup] tbody,[data-lineup] td{display:block}[data-lineup] thead{display:none}
[data-lineup] tr{display:grid;grid-template-columns:44px 64px 74px minmax(76px,1fr) minmax(0,1.6fr) auto;gap:4px 10px;padding:8px;align-items:center;border-bottom:1px solid var(--th-line)}
[data-lineup] tr.part{display:block;padding:0}[data-lineup] tr.part th{display:block}
[data-lineup] td{border:0;padding:0}[data-lineup] td.num{text-align:left}
[data-lineup] td:nth-child(1){grid-area:1/1/3/2}[data-lineup] td:nth-child(2){grid-area:1/2/2/5}[data-lineup] td:nth-child(3){grid-area:1/5/2/6}
[data-lineup] td:nth-child(4){grid-area:2/2/3/3}[data-lineup] td:nth-child(5){grid-area:2/3/3/4}[data-lineup] td:nth-child(6){grid-area:2/4/3/5}
[data-lineup] select[name=move]{width:112px}
[data-lineup] td:nth-child(7){grid-area:2/5/3/6}[data-lineup] td:nth-child(8){grid-area:1/6/3/7}
[data-lineup] td[data-week-games]::before{content:'Games: '}[data-lineup] td[data-avg]::before{content:'Avg: '}[data-lineup] td[data-week-points]::before{content:'Week: '}
}
[data-calendar-month] td:nth-child(2){min-width:150px}[data-calendar-month] td:nth-child(4){min-width:110px}
/* Phones, as ESPN's phone pages: compact game rows (teams and score, the status and the game link at the right, the
   channels on a line below), full-width sections on the game page, and standings that scroll sideways under a fixed rank and team
   column (team abbreviations). */
.tabbr{display:none}
@media (max-width:620px){
.scoreboard{gap:0}
.game-row{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"lines status" "lines links" "info info";gap:2px 10px;padding:8px 10px;border-radius:0;border-left:0;border-right:0;border-top:0}
.game-row .lines{grid-area:lines}.game-row .gstatus{grid-area:status;grid-column:auto;font-size:13px;text-align:right}.game-row .glinks{grid-area:links}
.game-row .ginfo{grid-area:info;display:block;font-size:12px;color:var(--th-muted)}
.game-row .ginfo>div:first-child,.game-row .ginfo small,.game-row .lines thead,.game-row .lines td.q{display:none}
.game-row .lines td{padding:1px 4px}.game-row .lines td.pts{font-size:17px}.game-row .mark{width:20px;height:20px}.game-row .glinks .btn{padding:3px 8px;font-size:13px}
[data-view=game] .page{padding-left:0;padding-right:0}[data-view=game] .crumbs{padding:0 10px}
[data-view=game] .page .card{border-radius:0;border-left:0;border-right:0}
[data-standings] .tname{display:none}[data-standings] .tabbr{display:inline}
[data-standings] tr>*:nth-child(2){box-shadow:1px 0 0 var(--th-line)}
}
@media (max-width:360px){.hero .side .mark{width:88px;height:88px}}
@media (max-width:400px){[data-matchup-side]{padding:12px 8px}[data-matchup-side] td{padding-left:4px;padding-right:4px}[data-available] .avail .row{flex-wrap:wrap;gap:4px}[data-available] .avail select{width:130px}[data-lineup] td:last-child .row{flex-wrap:wrap}}
@media (max-width:620px){[data-injury-team] .scroll th,[data-injury-team] .scroll td{padding-left:4px;padding-right:4px}[data-injury-team] .scroll .teamline{gap:5px}[data-injury-team] .scroll .face{width:24px;height:24px}
.th-account small{display:none}.page{padding:10px}
[data-available] .stick .teamline{flex-wrap:wrap;gap:2px 8px;width:140px}[data-available] .stick .face{display:none}[data-available] .stick .teamline>span{min-width:0}
.hide-sm{display:none}}
@media (max-width:760px){
[data-lineup] select[name=move]{min-width:112px}
[data-lineup] table,[data-lineup] tbody,[data-lineup] td{display:block}[data-lineup] thead{display:none}
[data-lineup] tr{display:grid;grid-template-columns:52px minmax(0,1fr);gap:4px 8px;padding:8px;border-bottom:1px solid var(--th-line)}
[data-lineup] td{border:0;padding:0}[data-lineup] td.hide-sm{display:none}[data-lineup] td:nth-child(n+3){grid-column:2}
[data-lineup] td[data-week-games]::before{content:'Games this week: '}[data-lineup] td[data-avg]::before{content:'Average: '}[data-lineup] td[data-week-points]::before{content:'This week: '}[data-lineup] td.num{text-align:left}}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- formatting: every time in the account's IANA zone, with the zone's abbreviation ----------
// The zone comes from the account read. Instants are never shown with their own offset, in UTC or in the browser's
// zone: "Nov 30, 2026, 7:30 PM PST". Where en-US names a zone only by its GMT offset, the British abbreviation is
// used (Europe/Lisbon reads WET or WEST).
let ZONE = 'America/Los_Angeles';
const formats = new Map();
function format(opts, locale = 'en-US') {
  const key = locale + ZONE + JSON.stringify(opts);
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(locale, {timeZone: ZONE, ...opts}));
  return formats.get(key);
}
const parts = (f, t) => Object.fromEntries(f.formatToParts(t).map(p => [p.type, p.value]));
function abbr(t) {
  const us = parts(format({timeZoneName: 'short'}), t).timeZoneName;
  if (!/^GMT|^UTC/.test(us)) return us;
  const gb = parts(format({timeZoneName: 'short'}, 'en-GB'), t).timeZoneName;
  return /^GMT|^UTC/.test(gb) ? us.replace('GMT', 'GMT ') : gb;
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function clockOf(t) { const p = parts(format({hour: 'numeric', minute: '2-digit', hour12: true}), t); return p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + abbr(t); }
function when(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = parts(format({year: 'numeric', month: 'short', day: 'numeric'}), t);
  return p.month + ' ' + p.day + ', ' + p.year + ', ' + clockOf(t);
}
const timeEl = iso => el('time', {datetime: iso}, when(iso));
const tipEl = iso => el('time', {datetime: iso, 'data-tip': ''}, clockOf(Date.parse(iso)));
function localDate(iso) { const p = parts(format({year: 'numeric', month: '2-digit', day: '2-digit'}), Date.parse(iso)); return p.year + '-' + p.month + '-' + p.day; }
// The calendar day of an instant in another zone, the league's: the day its standings are kept by.
function leagueDay(zone, iso) {
  const p = parts(new Intl.DateTimeFormat('en-US', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'}), Date.parse(iso));
  return p.year + '-' + p.month + '-' + p.day;
}
// A zone by the name people use for it all year, never its IANA name: "Pacific Time (Los Angeles)", or short, "ET".
// Where the browser names a zone only by its GMT offset, its city stands alone.
function zoneName(zone, style = 'longGeneric') {
  const city = zone.split('/').pop().replace(/_/g, ' ');
  try {
    const n = parts(new Intl.DateTimeFormat('en-US', {timeZone: zone, timeZoneName: style}), Date.now()).timeZoneName;
    return !n || /^(GMT|UTC)/.test(n) ? city : style === 'longGeneric' ? n + ' (' + city + ')' : n;
  } catch { return city; }
}
const ymd = d => /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
// A calendar day in UTC. Unlike Date.UTC, which reads the years 0 to 99 as 1900 to 1999, every year stays itself.
const utcDay = (y, m, d) => { const t = new Date(Date.UTC(2000, 0, 1)); t.setUTCFullYear(y, m, d); return t; };
const realDay = d => { const m = ymd(d); return !!m && utcDay(+m[1], +m[2] - 1, +m[3]).toISOString().slice(0, 10) === d; };
// The days a page can show (an address, the date picker, ‹ and ›, the day strip): Tallyhorn's tools take four-digit dates,
// and a date picker starts at the year 1. Before the first day and after the last there is no day to move to.
const FIRST_DAY = '0001-01-01', LAST_DAY = '9999-12-31';
const inRange = d => realDay(d) && d >= FIRST_DAY && d <= LAST_DAY;
function day(d, {year = true, dow = true} = {}) {
  const m = ymd(d);
  if (!m) return d;
  const w = utcDay(+m[1], +m[2] - 1, +m[3]).getUTCDay();
  return (dow ? DOW[w] + ', ' : '') + MON[+m[2] - 1] + ' ' + +m[3] + (year ? ', ' + m[1] : '');
}
// The day n days away, or null outside the days a page can show (the day after Dec 31, 9999 has no date).
const addDays = (d, n) => { const m = ymd(d), next = m ? utcDay(+m[1], +m[2] - 1, +m[3] + n).toISOString().slice(0, 10) : null; return next && inRange(next) ? next : null; };
const shortDay = iso => { const d = localDate(iso); return day(d, {year: false}); };
const label = text => String(text || '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const avg = x => (x == null ? '–' : (Math.round(x * 10) / 10).toFixed(1));
const pct = x => (x == null ? '–' : x.toFixed(3).replace(/^0/, ''));
const statusBadge = (s, text) => el('span', {class: 'badge', 'data-status': s}, text || label(s));
const periodOf = (p, clockText) => (p == null ? '' : p <= 4 ? 'Q' + p : p === 5 ? 'OT' : (p - 4) + 'OT') + (clockText ? ' · ' + clockText + ' left' : '');

// ---------- pictures: a photograph for each club, a picture for each fantasy team, one default picture for people ----------
// A club's picture is a photograph of its home arena from Wikimedia Commons under an open licence
// (gui/public/img/clubs/<team>.jpg, collected by dev/collect-pictures.cjs; CREDITS.json names each source, author and
// licence, and the Picture credits page lists them). Club logos and player photographs are not used. A club picture is an
// <img> with the club's name as its alt text; the Web Host serves gui/public from the page's static root.
// Every player (all synthetic) and the account's people show one default picture, as ESPN shows its default headshot for a
// player with no photograph (gui/public/img/people/silhouette.png), and each fantasy team (synthetic, as its manager is)
// shows its own picture (gui/public/img/fantasy/<fantasy_team_id>.png), as ESPN Fantasy shows each team's logo. Both are
// drawings from Wikimedia Commons, credited in CREDITS.json like the club pictures. Beside the written name they are
// decorative (empty alt text), so assistive tools read the name once.
const picture = (src, alt, size, cls, attrs = {}) => el('img', {src, alt, width: String(size), height: String(size), class: cls, decoding: 'async', ...(size < 48 ? {loading: 'lazy'} : {}), ...attrs});
const teamMark = (team, size = 28) => picture('/img/clubs/' + encodeURIComponent(team.team_id) + '.jpg', team.name + ' (home arena)', size, 'mark');
const SILHOUETTE = '/img/people/silhouette.png';
const avatar = (player, size = 30) => picture(SILHOUETTE, '', size, 'face', {'data-silhouette': ''});
const portrait = (person, size = 30) => picture(SILHOUETTE, '', size, 'face', {'data-silhouette': ''});
const teamTile = (team, size = 24) => picture('/img/fantasy/' + encodeURIComponent(team.fantasy_team_id) + '.png', '', size, 'face team-pic', {'data-team-tile': ''});
// A club's picture is a photograph of its home arena (v-<code> for the club tm-<code>): Game information shows it when the
// game is played there, and nothing when it is played elsewhere.
const atHomeArena = g => g.venue.venue_id === 'v-' + g.home_team.team_id.replace(/^tm-/, '');
// A scoreboard row names the arena alone, and its city too when it is not the home team's arena (the NBA Cup semifinals,
// a game abroad, the Spurs' games in Austin, a game that moved).
const venueLine = g => (atHomeArena(g) ? g.venue.name : g.venue.name + ', ' + g.venue.city);

// ---------- Host connection ----------
// The Host's own words never reach the page: they are kept as `detail` (the busy-lock test below reads them) and the
// page shows its own sentence. A 401 ("Access link required", runtime/web/server.cjs, checked before the request token)
// means the access link is no longer valid: the Host was restarted, with a new link and cookie. A 403 "Invalid request
// token" means the session's token no longer matches, which a reload mends. Neither is ever sent again, and the
// background check stops (sessionExpired) until the page is reloaded or a new access link is opened in the tab.
let sessionExpired = false;
// While a new access link is being opened (linkOpen), no request starts and no answer or failure goes on: what waits for it
// goes on when the link proves to be of this same session, and never when the page is loaded afresh for another one. So
// the page that is going away sends, says and draws nothing more.
let linkOpen = null;
async function sameLink() { while (linkOpen) await linkOpen; }
async function request(url, method = 'GET', value) {
  if (url === '/session') return ask(url, method, value);
  await sameLink();
  try { return await ask(url, method, value); } finally { await sameLink(); }
}
async function ask(url, method, value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error('The connection to Tallyhorn dropped before it answered.'), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => null);
  if (r.ok && !out) throw Object.assign(Error('The connection to Tallyhorn dropped before it answered.'), {code: 'connection_lost'});
  if (r.ok) return out;
  const detail = String(out?.error || '');
  if (r.status === 401) { sessionExpired = true; throw Object.assign(Error(MESSAGES.link_invalid), {code: 'link_invalid', detail}); }
  if (r.status === 403 && detail === 'Invalid request token') { sessionExpired = true; throw Object.assign(Error(MESSAGES.session_expired), {code: 'session_expired', detail}); }
  throw Object.assign(Error(MESSAGES.request_failed), {code: 'http_' + r.status, detail});
}
// ---------- what belongs to one session ----------
// Everything the page remembers (choices not sent, places, a write whose result is not known) belongs to one account in one
// session of one Host. `session` marks that session: a digest of its request token, never the token. A new access link in
// the same tab that gives another mark loads the page afresh, so nothing in memory (a write being sent again, an answer
// still on its way, a message) reaches the new session, and the old page is emptied at once (`leaving`; see sameLink). What the tab's storage
// holds is used only for the session, account and epoch it was made in. When the state starts over (a new epoch) in the
// same session, startedOver() drops what was made on the old state.
let session = '', leaving = false;
// Answers false when the page is being loaded afresh for another session.
async function setSession(token) {
  const digest = crypto.subtle ? await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tallyhorn' + token)) : null;
  const mark = digest ? [...new Uint8Array(digest).slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('') : crypto.randomUUID();
  if (session && mark !== session) {
    leaving = true; draftStore.drop();
    closeDialog();
    who.replaceChildren(); strip.replaceChildren(); document.title = 'Tallyhorn'; say('Loading…');
    page.replaceChildren(el('div', {class: 'loading', 'data-loading': 'session', role: 'status'}, el('span', {class: 'spinner', 'aria-hidden': 'true'}), 'Loading…'));
    history.replaceState(null, '', location.pathname + '#/scores');
    location.reload();   // the Host has set the new session's cookie, so the link itself is not needed again
    return false;
  }
  csrf = token; session = mark;
  return true;
}
// A write is kept in the tab's session storage from before it is sent until its result is known, so that a reload cannot
// lose it (see resume). Without storage the page works the same, except over a reload.
const STORE = 'tallyhorn-unsettled';
const store = {
  put(p) { try { sessionStorage.setItem(STORE, JSON.stringify({session, account: account?.account_id, key: p.key, tool: p.tool, args: p.args, id: p.id, lost: p.lost, withdrawn: p.withdrawn, record: p.record, draft: p.draft, values: [...p.values], whole: [...p.whole],
    done: typeof p.done === 'string' ? p.done : p.tool === T.setLineup ? 'Lineup saved.' : p.tool === T.claim ? 'Claim made.' : 'Saved.'})); } catch { /* no storage */ } },
  get() { try { return JSON.parse(sessionStorage.getItem(STORE)); } catch { return null; } },
  drop() { try { sessionStorage.removeItem(STORE); } catch { /* no storage */ } }
};
// A copy of the tab has a copy of the stored write. So the ID of a write the person has withdrawn (withdraw) is noted where every
// tab of the session can read it, until it is settled or confirmed after all, and no tab carries out a write noted there.
// Each is noted with its version and goes once Tallyhorn is past that version, because it can then no longer be applied. At most
// 50 are kept, those of the current session only. Without that storage only the tab itself knows.
const WITHDRAWN = 'tallyhorn-withdrawn';
const withdrawn = {
  all() { try { const x = JSON.parse(localStorage.getItem(WITHDRAWN)); return x?.session === session && x.account === account?.account_id && Array.isArray(x.notes) ? x.notes : []; } catch { return []; } },
  has(id) { return withdrawn.all().some(x => x.id === id); },
  // Keeps what `wanted` says, without those Tallyhorn is past.
  keep(wanted, more = []) {
    const past = v => v.epoch < pageVersion.epoch || (v.epoch === pageVersion.epoch && v.revision < pageVersion.revision);
    try {
      const notes = [...withdrawn.all().filter(x => wanted(x) && !past(x.version)), ...more].slice(-50);
      if (notes.length) localStorage.setItem(WITHDRAWN, JSON.stringify({session, account: account.account_id, notes})); else localStorage.removeItem(WITHDRAWN);
    } catch { /* no storage */ }
  },
  add(p) { withdrawn.keep(x => x.id !== p.id, [{id: p.id, version: p.args.expected_version}]); },
  drop(id) { if (withdrawn.has(id)) withdrawn.keep(x => x.id !== id); }
};
// The choices not sent are written to the tab's session storage when the page is left (a reload), and read back once by the
// first page load of the same session, account and epoch.
const DRAFT_STORE = 'tallyhorn-drafts';
const draftStore = {
  put() {
    if (leaving || draftsRun === null) return;   // a page that never drew (a failed load) leaves what is stored
    try {
      const all = new Map(drafts);
      if (account && pageVersion && drawnHere()) collectDrafts(all);
      if (all.size) sessionStorage.setItem(DRAFT_STORE, JSON.stringify({session, account: account.account_id, epoch: pageVersion.epoch, drafts: [...all]})); else draftStore.drop();
    } catch { /* no storage */ }
  },
  take() {
    try {
      const was = JSON.parse(sessionStorage.getItem(DRAFT_STORE));
      draftStore.drop();
      if (was && was.session === session && was.account === account.account_id && was.epoch === pageVersion.epoch) for (const [name, choices] of was.drafts) drafts.set(name, choices);
    } catch { /* no storage */ }
  },
  drop() { try { sessionStorage.removeItem(DRAFT_STORE); } catch { /* no storage */ } }
};
window.addEventListener('pagehide', () => draftStore.put());
// Plain wording for every refusal Tallyhorn can give.
const MESSAGES = {
  stale_version: 'Something changed since this page was loaded (a game update, the assistant, another window or time passing), so nothing was saved. The page now shows the current state; try again.',
  connection_lost: 'The connection dropped before Tallyhorn answered, and nothing has been saved so far. Try again: the same request is sent again, so it cannot be applied twice.',
  not_known: 'Tallyhorn did not answer, so it is not known yet whether this was saved. The page keeps checking. Pressing the same button again sends the same request, so it cannot be applied twice.',
  not_found: 'Tallyhorn has no such record.',
  forbidden: 'Only the team’s own manager can change this.',
  invalid_arguments: 'Some fields are missing or not valid.',
  permission_denied: 'This account can read Tallyhorn but cannot make changes.',
  player_locked: 'That player’s game this week has started, so he is locked and cannot be moved into or out of a starting slot.',
  ineligible_slot: 'That player’s positions do not fit that slot.',
  invalid_lineup: 'A player can fill only one slot.',
  week_closed: 'That week is complete; its lineup can no longer change.',
  not_on_roster: 'That player is not on the roster.',
  roster_full: 'The roster already has 12 players. Choose a player to drop.',
  player_unavailable: 'That player is not available: another team has him, or he is on waivers (claim him instead).',
  duplicate_alert: 'There is already an alert of that kind for that team.',
  duplicate_claim: 'You already have a pending claim for that player.',
  not_started: 'That game has not started yet, so it cannot be marked as seen.',
  invalid_time_zone: 'That is not a time zone Tallyhorn knows.',
  offer_expired: 'This offer has expired.',
  not_pending: 'This is no longer pending, so it cannot be changed.',
  idempotency_conflict: 'This request was already used for a different change. Refresh, then try again.',
  timed_out: 'Tallyhorn took too long to answer. Try again.',
  write_timed_out: 'Tallyhorn took too long to answer, and nothing has been saved so far. Try again: the same request is sent again, so it cannot be applied twice.',
  check_failed: 'Could not check Tallyhorn for changes just now, so this page may be out of date. Trying again in a few seconds.',
  busy: 'Tallyhorn was busy with other requests and did not answer. Try again.',
  session_expired: 'Your Tallyhorn session has ended, so this page cannot read or save anything. Reload the page; if it still does not open, open Tallyhorn again from your link.',
  link_invalid: 'Your session has ended. Open Tallyhorn again from your link.',
  not_available: 'That is not available to this account.',
  request_failed: 'Tallyhorn could not answer that request just now. Try again.',
  // Any answer the page has no sentence for (Core's internal_error, an App result it could not check, a fault in the page
  // itself): the page's own calm sentence, never Core's or the browser's words, which stay in `detail`.
  unexpected: 'Tallyhorn could not answer this request.',
  read_refused: 'Tallyhorn could not read what this page shows just now.',
  gone: 'What this page showed no longer exists in Tallyhorn: it was removed elsewhere.',
  gone_not_saved: 'Nothing was saved: what this page showed no longer exists in Tallyhorn. It was removed elsewhere.',
  result_unknown: 'It is not known whether the last change you sent before you opened this link was saved. Check it here before you send it again.',
  withdrawn: 'Your earlier request has not been saved so far, and this page will not send it again. Should it still arrive, the page will show it.',
  withdrawn_not_known: 'Tallyhorn did not answer, so it is not known yet whether your earlier request was saved. This page will not carry it out again; it keeps checking and will show what is saved.',
  withdrawn_not_saved: 'Your earlier request was not saved, and it can no longer be.',
  changed_elsewhere: 'Something changed elsewhere since this page was shown. What you have chosen here is kept; save it to check it against the current state, or choose Refresh to see the changes.'
};
// Refusals whose own message says more than the sentence above: who is locked, whose roster is full. Tallyhorn's messages can
// hold record IDs, times and argument names, so only these are read, each in the page's words; any other message keeps the
// sentence of its code.
const REASONS = {
  player_locked: [[/^(.+) is a locked starter and cannot be dropped this week\.$/, m => m[1] + ' is a locked starter and cannot be dropped this week.'],
    [/^(.+) is locked for week (\d+): his game has started/, m => m[1] + ' is locked for week ' + m[2] + ': his game has started, so he cannot move into or out of a starting slot.'],
    [/^(.+), (?:traded|to be dropped) by .+, is a locked starter this week\./, m => m[1] + ' is a locked starter this week, so this trade cannot be completed now. The offer stays pending.']],
  not_on_roster: [[/^(.+), (?:traded|to be dropped) by (.+), is no longer on that roster\./, m => m[1] + ' is no longer on the roster of ' + m[2] + ', so this trade cannot be completed. The offer stays pending.']],
  roster_full: [[/^(.+)'s roster would go over (\d+) players\./, m => 'With this trade ' + m[1] + ' would have more than ' + m[2] + ' players, so it cannot be completed now. The offer stays pending.'],
    [/^With this offer the roster would have (\d+) players, and the most is (\d+): name (\d+) more/, m => 'With this offer your roster would have ' + m[1] + ' players, and the most is ' + m[2] + '. Choose ' + plural(Number(m[3]), 'more player') + ' to drop.']],
  player_unavailable: [[/^(.+) is on waivers; claim him instead\.$/, m => m[1] + ' is on waivers: claim him instead.'], [/^(.+) is (?:on a fantasy roster\.|not on waivers \(rostered\)\.)$/, m => m[1] + ' is already on a fantasy roster.'],
    [/^(.+) is not on waivers \(free_agent\)\.$/, m => m[1] + ' is no longer on waivers: he is a free agent, so add him instead.']],
};
function reasonOf(code, message) {
  for (const [pattern, words] of Object.hasOwn(REASONS, code) ? REASONS[code] : []) { const m = pattern.exec(message || ''); if (m) return words(m); }
  return Object.hasOwn(MESSAGES, code) ? MESSAGES[code] : MESSAGES.unexpected;
}
// Core works on one call of an App at a time and holds a lock on its state meanwhile, so the page sends its calls one
// after another rather than letting several wait for the lock. A call refused because the lock was busy (Core: "App is
// locked; retry later. No write was committed.") is sent again after a pause; a write keeps its request ID.
// When the Host's call to Tallyhorn times out under load (HTTP 400, "MCP request timed out"), a read is sent again
// twice, after 0.5 s and 1 s; a write is not repeated here, because it may have been applied: write() sends it again
// with the same request ID, as for a lost response. Either way the last failure says so in a sentence.
let line = Promise.resolve();
const pause = ms => new Promise(done => setTimeout(done, ms));
// The same answers apply to every Host read, the run's tool list (/api/tools) included: the Host's own wording never
// reaches the page.
// The Host checks each call against the run's tool list, which it reads from Core just before the call. When Core's lock
// stays busy (Core waits 2.5 s for it), that read fails, and the Host answers HTTP 403 "Business operation not permitted"
// even for a tool the run allows; the tool list itself then fails with HTTP 400 "Tool discovery failed". For a tool the
// page discovered from /api/tools, and for the tool list, these are the busy lock, so they are sent again like Core's own
// answer. A 403 for a tool the page did not discover, or "Invalid request token", is a refusal and is not repeated.
const busyLock = (error, name) => (error.code === 'http_400' && /App is locked|Tool discovery failed/.test(error.detail || ''))
  || (error.code === 'http_403' && /Business operation not permitted/.test(error.detail || '') && !!name && tools.has(name));
// Under sustained load (an assistant reading back to back) the lock can stay busy for several attempts in a row, so a
// read, the tool list included, is sent again up to four times, after about 0.4, 0.9, 1.8 and 3.5 s, each with up to a
// quarter more at random so that callers who collided do not collide again: 6.6 to 8.3 s of pauses in all. A write is
// sent again at most three times, after 0.3, 0.6 and 0.9 s. When every attempt finds the lock busy, whichever answer
// came last, the page says Tallyhorn was busy, in a sentence.
const BUSY_PAUSES = {read: [400, 900, 1800, 3500], write: [300, 600, 900]};
const jitter = ms => ms + Math.round(Math.random() * ms / 4);
async function retrying(go, read, name) {
  const pauses = read ? BUSY_PAUSES.read : BUSY_PAUSES.write;
  for (let attempt = 0; ; attempt++) {
    try { return await go(); }
    catch (error) {
      if (busyLock(error, name)) {
        if (attempt < pauses.length) { await pause(read ? jitter(pauses[attempt]) : pauses[attempt]); continue; }
        throw Object.assign(Error(MESSAGES.busy), {code: 'busy'});
      }
      if (error.code === 'http_400' && /MCP request timed out/.test(error.detail || '')) {
        if (read && attempt < 2) { await pause(500 * (attempt + 1)); continue; }
        throw Object.assign(Error(MESSAGES.timed_out), {code: 'timed_out'});
      }
      // A 403 for a tool this page did not discover is a refusal, not the busy lock: it is not sent again.
      if (error.code === 'http_403' && /Business operation not permitted/.test(error.detail || '')) throw Object.assign(Error(MESSAGES.not_available), {code: 'not_available', detail: error.detail});
      throw error;
    }
  }
}
// Looked up before every single send: a write noted as withdrawn does not leave the page, unless its version has passed, when
// Tallyhorn can only answer it with the stored result or refuse it (askable).
const askable = new Set();
async function sendNow(name, args) {
  const r = await retrying(() => {
    if (args.request_id && !askable.has(args.request_id) && withdrawn.has(args.request_id)) throw Object.assign(Error('withdrawn'), {code: 'withdrawn'});
    return request('/api/call', 'POST', {name, arguments: args});
  }, READS.has(name) || name === T.account, name);
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(reasonOf(r.status, r.message)), {code: r.status, detail: r.message});
  return r;
}
function send(name, args) {
  const run = () => sendNow(name, args), next = line.then(run, run);
  line = next.catch(() => {});
  return next;
}
// Reads are kept for the state version they were answered at. Every write, game event, injury update and clock move
// raises the version, and every read reports the version it saw, so a kept read is the answer Tallyhorn would give
// again until the version changes. Each page load reads the account first; when its version is new, everything kept
// is dropped. Moving between pages then repeats only the reads the new page has not made yet.
const kept = new Map();
let keptAt = null;
const versionKey = v => (v ? v.epoch + '.' + v.revision : '');
// Since the page's last render began: how many reads were sent (not answered from the kept ones), and whether one of
// them saw a version other than the page's (see refresh).
let readsSent = 0, newerSeen = false;
function call(name, args = {}) {
  if (!READS.has(name)) return send(name, args);
  if (keptAt !== versionKey(pageVersion)) { kept.clear(); keptAt = versionKey(pageVersion); }
  const key = name + JSON.stringify(args);
  if (!kept.has(key)) kept.set(key, send(name, args).then(r => { readsSent++; if (versionKey(r.version) !== keptAt) { kept.delete(key); newerSeen = true; } return r; }, e => { kept.delete(key); throw e; }));
  return kept.get(key);
}
// A whole list. Tallyhorn's list tools take a limit but no offset, so a page that lists everything reads at the tool's
// largest limit and compares the count with the total the tool reports; showing() says so when a list is cut short.
const MAX_LIMIT = {[T.games]: 400, [T.search]: 500, [T.notices]: 500, [T.calendar]: 500};
async function list(name, args, key) {
  const r = await call(name, {...args, limit: MAX_LIMIT[name]});
  return {items: r[key], total: r.total};
}
// Long lists are shown 50 to a page, with the page in the route (#/notices/2), so reload, back and a shared link keep it.
const PAGE_SIZE = 50;
const pageOf = (arg, total) => Math.min(Math.max(1, parseInt(arg, 10) || 1), Math.max(1, Math.ceil(total / PAGE_SIZE)));
function pager(pathOf, current, total) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  return el('nav', {class: 'pager', 'aria-label': 'Pages', 'data-pager': String(pages)},
    current > 1 ? link(pathOf(current - 1), {class: 'btn', 'data-action': 'prev-page'}, '‹ Previous') : el('button', {type: 'button', disabled: true, title: 'This is the first page'}, '‹ Previous'),
    ...Array.from({length: pages}, (_, i) => link(pathOf(i + 1), {class: 'btn', 'data-page': String(i + 1), 'aria-current': i + 1 === current ? 'page' : false, 'aria-label': 'Page ' + (i + 1)}, String(i + 1))),
    current < pages ? link(pathOf(current + 1), {class: 'btn', 'data-action': 'next-page'}, 'Next ›') : el('button', {type: 'button', disabled: true, title: 'This is the last page'}, 'Next ›'));
}
const showing = (from, to, total, what) => el('p', {class: 'muted showing', 'data-showing': from + '-' + to + '/' + total},
  total ? 'Showing ' + (to > from ? from + '–' + to : String(from)) + ' of ' + plural(total, what) : 'No ' + what + 's');
const can = name => tools.has(name);
const writable = () => [T.setLineup, T.createAlert, T.spoilers, T.markSeen].some(can);

// ---------- routing: #/<view>/<arg>/<arg> (the Host refuses query strings) ----------
// What each page takes after its name: the most parts, and the parts it cannot do without (the record a game, team or
// player page shows; an offer after #/trades/offer). An empty last part counts as none (#/alerts/ is #/alerts).
const ROUTE_ARGS = {scores: [1], watch: [1], game: [2, 1], standings: [2], injuries: [0], calendar: [0], club: [1, 1], player: [1, 1], settings: [0],
  alerts: [1], notices: [1], credits: [0], team: [1], matchup: [1], players: [5], claims: [1], trades: [2], league: [0]};
function route() {
  // decodeURIComponent throws on a malformed escape (#/player/%E0%A4%A): that address is the not-found page, as is any
  // address with no page of its own (inherited names such as "constructor" included), one with more parts than its page
  // takes, and one without the record its page shows (#/game/, #/player).
  let malformed = false;
  const decode = x => { try { return decodeURIComponent(x); } catch { malformed = true; return ''; } };
  const [view = '', ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decode);
  while (args.length && args[args.length - 1] === '') args.pop();
  const name = view || 'scores', shape = Object.prototype.hasOwnProperty.call(ROUTE_ARGS, name) ? ROUTE_ARGS[name] : null;
  const complete = shape && args.length <= shape[0] && args.slice(0, shape[1] || 0).length === (shape[1] || 0) && args.slice(0, shape[1] || 0).every(a => ID_RE.test(a))
    && !(name === 'standings' && args[0] && !ID_RE.test(args[0])) && !(name === 'trades' && args[0] === 'offer' && !ID_RE.test(args[1] || ''));
  return {view: !malformed && complete ? name : 'not-found', args};
}
const hashOf = (...xs) => '#/' + xs.filter(x => x != null && x !== '').map(x => encodeURIComponent(String(x))).join('/');
// The not-found page, with the page's own sentence when it has one ("There is no fantasy week 0.").
// gone: the record the address names no longer exists (Tallyhorn answered not_found, or its list no longer has it), as
// opposed to an address Tallyhorn refuses as not valid. Only a gone record turns a standing page into Not found (see
// refresh).
const notFound = (say, gone = false) => Object.assign(Error(MESSAGES.not_found), {code: 'not_found', gone, ...(say ? {say} : {})});
// A read of a record named in the address: when Tallyhorn finds the name not valid (it is no ID at all) or has no such
// record, the page is the not-found page, never the App's "Some fields are missing or not valid".
const byAddress = (promise, say) => promise.catch(e => { throw ['invalid_arguments', 'not_found'].includes(e.code) ? notFound(say, e.code === 'not_found') : e; });
// The tools' pattern for a record's ID, and the longest search words players.search takes (tools.json).
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/, QUERY_MAX = 200, TRADE_SIDE_MAX = 6;
// players.search matches the letters and digits of a name; search words need at least one.
const SEARCHABLE = /[\p{L}\p{N}]/u, BARE_WORDS = 'Search words need a letter or a digit.';
// Only the record an address names is Not found when it does not exist (the game, team, player, season, alert, claim or
// offer). Any other value the page takes from the address (a date, a week, a page number, a player list, a sort column,
// a region, a trade partner, search words) is checked against the tool's schema and the league before it is read; a
// value the page cannot use leaves the page standing, with a sentence saying what it shows instead.
const addressNote = text => el('p', {class: 'banner', 'data-address-note': '', role: 'status'}, text);
const quoted = v => { const t = String(v); return '“' + (t.length > 24 ? t.slice(0, 24) + '…' : t) + '”'; };
// A part of a page that has reads of its own (a rail, Where to watch beside a game, the standings' points columns, the
// trade form): when those reads fail, the part says so and the rest of the page stands, and the status line says the
// page is not complete. An ended session or access link still ends the page.
const ENDS_PAGE = ['session_expired', 'link_invalid'];
let partsMissing = 0;
const softPart = (promise, fallback) => promise.catch(e => { if (ENDS_PAGE.includes(e.code)) throw e; partsMissing++; return fallback(e); });
const unread = (what, attrs = {}) => el('p', {class: 'muted', 'data-part-missing': '', ...attrs}, what + ' could not be read just now. Refresh to read again.');
const railMissing = () => el('aside', {class: 'rail', 'aria-label': 'Your teams and notices'}, unread('Your teams and recent notices', {'data-part-missing': 'rail'}));
// A part of a page drawn after the page itself (the rail of your teams and notices): the page shows the placeholder, with
// a visible "Loading…" line, as soon as its own reads are done; refresh() then reads the part and puts it in the
// placeholder's place, before it says the page is up to date (the status line and aria-busy wait for it). A redraw by the
// background check reads every part first, so a part it cannot read leaves the page as it was.
let deferred = [];
const later = (placeholder, load) => { deferred.push({placeholder, load}); return placeholder; };
const railLater = rows => later(el('aside', {class: 'rail', 'aria-label': 'Your teams and notices', 'data-rail-pending': ''},
  el('p', {class: 'muted', 'data-part-loading': ''}, 'Loading your teams and notices…')), () => softPart(rail(rows), railMissing));
// A page's tab title, "<the record or page> · Tallyhorn": a record's page gives its name (a game, a team, a player);
// every other page is named by its section (see refresh).
const titled = (title, content) => Object.assign(content, {title});
let scrollNext = true;
// ---------- the place on each page of this tab's history ----------
// How far a page was scrolled (its sideways tables too) and its open sections. Back and
// Forward come to a history entry that has its place, and the page is shown there again; a new address opens at the top.
// A choice made on a page (sorting, a region, a week, a trade partner, a date) opens an address too, but the person stays
// at the control used: `moving` says so to the page load the choice starts. The browser's own scroll restoration is off:
// a page here is drawn only after its reads.
history.scrollRestoration = 'manual';
const places = new Map();
let entry = null, shownEntry = null, arrival = null, moving = null;
const sectionName = d => (d.querySelector('summary')?.textContent || '').replace(/\s*\(\d+\)/, '');
const placeNow = () => ({y: Math.round(window.scrollY), xs: [...page.querySelectorAll('.scroll')].map(n => n.scrollLeft),
  open: [...page.querySelectorAll('details')].filter(d => d.open).map(sectionName)});
let placed = null;           // {at, y}: the place put back, and where that left the page, until all its parts are drawn
function putPlace(at, sections = true) {
  if (sections) for (const d of page.querySelectorAll('details')) d.open = at.open.includes(sectionName(d));
  const wide = [...page.querySelectorAll('.scroll')];
  if (wide.length === at.xs.length) wide.forEach((n, i) => { if (at.xs[i]) n.scrollLeft = at.xs[i]; });
  if (Math.round(window.scrollY) !== at.y) window.scrollTo(0, at.y);
  settling();
  placed = {at, y: Math.round(window.scrollY)};
}
// The column a table is sorted by (the standings, the players) is in view beside the columns that stay at the left.
function showSorted() {
  const a = page.querySelector('.scroll a.sort[aria-current=true]'), box = a?.closest('.scroll'), head = a?.closest('th');
  if (!box || box.scrollWidth <= box.clientWidth) return;
  const stays = [...box.querySelectorAll('thead th')].filter(n => getComputedStyle(n).position === 'sticky');
  if (stays.includes(head)) return;
  const col = head.getBoundingClientRect(), edge = box.getBoundingClientRect(), left = Math.max(edge.left, ...stays.map(n => n.getBoundingClientRect().right));
  if (col.left < left) box.scrollLeft -= left - col.left; else if (col.right > edge.right) box.scrollLeft += col.right - edge.right;
}
// Called when the address is about to change, or has just changed, while the page still shows the old one.
function leave(opening = null) {
  const here = shownEntry !== null && shownEntry === entry && !page.querySelector('[data-loading], [data-load-failed]') ? placeNow() : null;
  if (here) { places.set(entry, here); keepDrafts(); }
  if (opening) { entry = crypto.randomUUID(); history.pushState({entry}, '', opening); }
  else if (history.state?.entry) entry = history.state.entry;
  else { entry = crypto.randomUUID(); history.replaceState({entry}, ''); }
  // Opening or closing an alert's panel stays at the same place of the same list.
  const samelist = /^#\/alerts(\/|$)/.test(root.dataset.rendered || '') && route().view === 'alerts';
  arrival = !opening && places.get(entry) || (here && (moving || samelist) ? {...here, focus: moving?.focus || null} : null);
  moving = null;
}
// A choice on the page that opens an address: the focus and the place stay at its control.
function choose(focus, ...path) { if (location.hash !== hashOf(...path)) { moving = {focus}; follow(hashOf(...path)); } }
// An address the page opens itself, from a control on it; any other change (Back, an address typed) is a new action of the
// person's, after which no press counts as a second one (see press).
let following = false;
function follow(hash) { following = location.hash !== hash; location.hash = hash; }
// A change of address closes any dialog first (browser Back included), so no dialog can write after its page has gone.
// An access link pasted into the tab (#access=<token>) changes only the hash, as after a Host restart: it opens a new
// session in place.
window.addEventListener('hashchange', async () => {
  // Back is the person's own no to the question that was open; a change of address by the page, or an access link, is not.
  closeDialog(!following && !new URLSearchParams(location.hash.slice(1)).has('access'));
  if (!following) press = stopped = null;
  following = false;
  // Back from an alert's edit panel (#/alerts/<alert>) to the list closes the panel, and the focus goes back to that
  // alert's Edit button, as after Escape or Cancel.
  const from = /^#\/alerts\/([^/]+)$/.exec(root.dataset.rendered || ''), to = route();
  if (from && to.view === 'alerts' && !to.args.length && ID_RE.test(from[1])) focusNext = '[data-key="' + from[1] + '"] [data-action=edit-alert]';
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) { if (await openSession(token)) refresh(); return; }
  leave();
  scrollNext = true; refresh({nav: true});
});
function link(path, attrs, ...children) {
  const href = hashOf(...path);
  return el('a', {href, ...attrs, onclick: e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const {sort, position} = e.currentTarget.dataset, stay = sort ? '[data-sort="' + sort + '"]' : position ? '[data-position="' + position + '"]' : null;
    wordsStay = !!e.currentTarget.closest('[data-player-lists], [data-player-positions], [data-available] thead, [data-pager]');
    moving = stay && location.hash !== href ? {focus: stay} : null;
    if (location.hash === href) refresh({keep: false}); else follow(href);
  }}, ...children);
}
async function navigate(path, {keepStatus = false} = {}) {
  const href = hashOf(...path);
  if (location.hash !== href) { leave(href); scrollNext = true; }
  return refresh({keepStatus, nav: true});
}

// ---------- layout ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {class: 'th-nav', 'aria-label': 'Tallyhorn sections'});
const who = el('div', {class: 'th-account'});
const page = el('main', {class: 'page', id: 'page'});
// A view returns its content; refresh() puts it on the page only if no newer navigation has started meanwhile.
const paint = (...xs) => xs.flat().filter(x => x != null && x !== false);
const dialog = el('dialog', {'aria-labelledby': 'dialog-title'});
// ---------- choices not sent yet, kept over a redraw ----------
// A choice made on the page and not sent yet (a picked option, a ticked box, typed words) survives a redraw of the same
// page after another control on it saves, or after a write refused as stale reads the page again (the status line then
// says the choice is kept). Refresh, or a link to the page shown, is the way to see the current state: it keeps nothing,
// and the background check never redraws over such a choice (see checkForChanges). Before the page is drawn again, each
// field the user changed is remembered by its record's key (the nearest data-key) and its name (and, for a box, its
// value); the same field in the new drawing takes the choice back when it still offers it, and its change handlers run as
// for a choice made by hand (a margin field shows again, a trade's totals and drop list follow). A field that shows a
// saved value (Settings, an alert's edit panel: data-saved-fields) takes the choice back only while that value is still
// the one it was drawn with: when it was changed elsewhere meanwhile, the field shows the new value and the status line
// names it. The fields of the record whose write committed are left out: what they chose was just saved, so a new
// alert's form starts afresh. A change of page (a link, Back, another week) keeps nothing, except the page a write itself
// opens next (Save on an alert's panel goes back to the list), a change of address on Alerts, where the address only
// opens or closes an alert's edit panel over the same list, the words typed in the Players search box when a list
// tab, a position, a column header or a page link there is followed (they stay in the box, not searched), and the forms, which keep theirs as drafts
// (below); nor does a field with no record key.
const touched = new Set();   // fields the user changed since the page was last drawn
const touchedAt = new WeakMap();   // when each was last changed, as a count of changes, so a redraw can tell what changed while it was reading
let touches = 0;
let writeOpens = false;      // true only while a committed write's own follow-up starts the next page load (see write())
let pressed = null;          // the control on the page last clicked: the one whose write, or whose dialog's, is being saved
page.addEventListener('click', e => { pressed = e.target; }, true);
for (const type of ['input', 'change']) page.addEventListener(type, e => { if (e.target.matches?.('input, select, textarea')) { touched.add(e.target); touchedAt.set(e.target, ++touches); } });
let wordsStay = false;       // true from a click on a Players list tab, position, column header or page link until the page load it starts
const drawnWith = new WeakMap();   // the value each field of a saved record (data-saved-fields) was drawn with; null for one drawn hidden (the margin of an alert that has none)
let lastKept = [];           // the choices the last redraw was to put back, each with its outcome: 'kept', 'replaced', 'hidden' or none (it could not be put back)
const replaced = new Set();  // the labels of the fields that lost a choice to a value saved elsewhere, until the status line names them
// The players ticked as drops in an offer's Accept dialog when Accept offer was clicked, by offer: the dialog has closed
// by the time its write is refused, so they are ticked again when it is opened again, until the offer is accepted, the
// dialog is cancelled, or the page is left or refreshed. Escape keeps them too. The offer's players are kept with them: the ticks belong to that
// trade only.
const acceptDrops = new Map();
const FIELD_LABELS = {region_id: 'Region', time_zone: 'Time zone', kind: 'When', team_id: 'Team', margin: 'Margin'};
const offerPlayers = o => [pageVersion?.epoch, ...[o.proposer_gives, o.recipient_gives].map(xs => xs.map(p => p.player_id).join())].join('|');   // a version's epoch changes when the state starts over
const isHidden = f => !!f.closest('[hidden]');
const isBox = f => f.type === 'checkbox' || f.type === 'radio';
const fieldValue = f => (isBox(f) ? f.checked : f.value);
// A choice in words, as the status line names it when the page no longer offers it.
function choiceLabel(f) {
  if (f.tagName !== 'SELECT' || FIELD_LABELS[f.name] || f.closest('[data-claim-drop]')) return FIELD_LABELS[f.name] || f.getAttribute('aria-label');
  const picked = f.selectedOptions[0]?.text || '', of = f.closest('[data-player]')?.dataset.player;
  return f.name === 'move' ? f.getAttribute('aria-label') + ' to ' + picked : picked + (of ? ' for ' + of : '');
}
const fieldKey = f => { const owner = f.closest('[data-key]'); return owner && f.name ? owner.dataset.key + '|' + f.name + (f.type === 'checkbox' || f.type === 'radio' ? '|' + f.value : '') : null; };
// The choices to keep, read before the page for route r is drawn: only on a redraw of the page shown, of the page a write
// on it opens, or of Alerts with another edit panel open. A link followed while a write is saving is a change of page like
// any other: a choice made on week 8, or for one trade partner, never lands on week 7 or on another partner. all is
// false for Refresh and for a link to the page shown, which keep nothing but the Players search words and what was changed
// after that read began (since). An emptied search box is not kept: it shows the words that filter the list.
const choicesIn = (node, test) => [...node.querySelectorAll('input, select, textarea')].filter(f => touched.has(f) && test(f))
  // A field left half filled reads as empty: it is not a choice, and the form shows the saved value again.
  .filter(f => !f.validity.badInput)
  .map(f => ({key: fieldKey(f), chosen: fieldValue(f), drawn: drawnWith.get(f), label: choiceLabel(f), shown: !isHidden(f), moved: root.dataset.rendered !== location.hash}))
  .filter(k => k.key && (k.key !== SEARCH_KEY || k.chosen.trim()));
const SEARCH_KEY = 'player-search|query';
function keepChoices(r, {all, words, since = Infinity}) {
  if (!root.dataset.rendered || root.dataset.view !== r.view) return [];
  endAnswered();
  const same = all && (root.dataset.rendered === location.hash || writeOpens || r.view === 'alerts');
  return choicesIn(page, f => same || touchedAt.get(f) > since || (words && fieldKey(f) === SEARCH_KEY));
}
// ---------- drafts ----------
// What was chosen in a form and not sent stays when the form is left, whatever way (a link, Back, Escape, Cancel, another
// trade partner), and is there when the same form is opened again: Settings, a new alert, an alert's edit panel, and the
// trade form, by partner; the players ticked to give are the account's own, so they go along to any partner. The choices
// come back as over a redraw (restoreChoices), so a value saved elsewhere meanwhile is shown and named. A form nobody
// changed, or changed back, keeps nothing, nor does a list that opens another address (data-goes). Sending the form, or
// Refresh, ends its draft.
const drafts = new Map(), GIVING = 'propose-give', isGive = k => /^propose:[^|]*\|give\|/.test(k.key);
const startedWith = new WeakMap();   // the value each field of a form was drawn with
let draftsLeft = null;               // the page whose form was just left with a draft, until the status line says so
let draftsRun = null;                // the epoch the drafts were made at: they end when the state starts over
// Drops what was chosen or remembered on a state that has started over. Answers whether something not sent was lost. The
// players ticked in an Accept dialog belong to the old epoch's offer (offerPlayers): the Trades page names and drops them.
function startedOver() {
  const lost = drafts.size > 0 || touched.size > 0;
  drafts.clear(); draftsLeft = null; places.clear(); arrival = null; placed = null; touched.clear(); lastKept = []; replaced.clear(); unsent = false;
  if (!busy) unknown = null;
  return lost;
}
const DRAFTS_OF = {settings: /^settings$/, alerts: /^alert:/, trades: /^propose/, claims: /^claim-drop:/};
function keepDrafts() {
  const left = collectDrafts(drafts);
  if (left) draftsLeft = {name: PAGE_NAMES[root.dataset.view], form: left};
}
// Puts the choices of the forms on the page into a map of drafts; answers the last form that had any.
function collectDrafts(into) {
  let left = null;
  endAnswered();
  // While a write is not settled, a value set back to the one from before it is a choice too: the write may be saved.
  const unlike = f => { const key = fieldKey(f), sent = unknown && f.closest('[data-key]')?.dataset.key === unknown.record ? savedBy(unknown, key) : undefined; return sent !== undefined && fieldValue(f) !== sent; };
  for (const form of page.querySelectorAll('[data-draft]')) {
    const name = form.dataset.draft, kept = choicesIn(form, f => !('goes' in f.dataset) && (fieldValue(f) !== (startedWith.get(f) ?? false) || unlike(f))).map(k => ({...k, moved: false}));
    const give = name.startsWith('propose:') ? kept.filter(isGive) : [], own = kept.filter(k => !give.includes(k));
    if (name.startsWith('propose:')) { if (give.length) into.set(GIVING, give); else into.delete(GIVING); }
    if (own.length) into.set(name, own); else into.delete(name);
    if (kept.length) left = name;
  }
  return left;
}
// The drafts of the forms the page now shows. From here on they are choices on the page again.
function takeDrafts(have) {
  const taken = [];
  for (const form of page.querySelectorAll('[data-draft]')) {
    const name = form.dataset.draft, own = drafts.get(name) || [];
    const give = name.startsWith('propose:') ? (drafts.get(GIVING) || []).map(k => ({...k, key: name + '|' + k.key.slice(k.key.indexOf('|') + 1)})) : [];
    taken.push(...[...give, ...own].filter(k => !have.some(x => x.key === k.key)).map(k => ({...k, draft: true})));
    drafts.delete(name); if (name.startsWith('propose:')) drafts.delete(GIVING);
    if (draftsLeft?.form === name) draftsLeft = null;
  }
  return taken;
}
// What the status line adds about drafts: once, when a form is left with one, and when one is back on the page.
// Alerts deleted elsewhere that had changes not saved: the page says that the changes went with them, once on the status
// line and at the alert's own address.
const goneAlerts = new Map();        // alert ID -> whether the status line has said it
let goneClaims = 0;                  // the same for a pending claim whose drop was being changed when it was decided or cancelled
function sayGoneAlerts() {
  if (goneClaims) { goneClaims = 0; return ' A claim whose drop you were changing is no longer pending, and that choice is gone with it.' + sayGoneAlerts(); }
  const n = [...goneAlerts.values()].filter(said => !said).length;
  for (const id of goneAlerts.keys()) goneAlerts.set(id, true);
  return !n ? '' : n === 1 ? ' The alert you were changing was deleted elsewhere, and your changes to it are gone with it.' : ' The alerts you were changing were deleted elsewhere, and your changes to them are gone with them.';
}
function sayDrafts() {
  const back = lastKept.some(k => k.draft && !k.toldBack && isKept(k)), left = draftsLeft;
  for (const k of lastKept) k.toldBack = true;
  draftsLeft = null;
  return sayGoneAlerts() + (back ? ' What you chose here before and did not send is still here; Refresh clears it.' : '')
    + (left ? left.name === PAGE_NAMES[root.dataset.view] && left.form.startsWith('alert:') ? ' What you changed in that alert is not saved; it is still there when you choose Edit again.'
      : left.name === PAGE_NAMES[root.dataset.view] ? ' What you ticked for the other team is still there when you choose it again.' : ' What you chose on ' + left.name + ' and did not send is kept there.' : '');
}
// A write that committed ends the draft of its form, except for what was changed after the write was sent.
// The value a field holds once the write p is saved: null for one its form did not show, undefined for one not in it.
const savedBy = (p, key) => (p.whole.has(key) ? p.whole : p.values).get(key);
function endDraft(p) {
  let left = false;
  for (const name of p.draft ? [p.draft, ...(p.draft.startsWith('propose:') ? [GIVING] : [])] : []) {
    const saved = k => savedBy(p, k.key);
    const rest = (drafts.get(name) || []).filter(k => saved(k) !== k.chosen).map(k => (k.drawn !== undefined && saved(k) !== undefined ? {...k, drawn: saved(k)} : k));
    if (rest.length) { left = true; if (name === 'settings' || name.startsWith('claim-drop:') || (name.startsWith('alert:') && name !== 'alert:new')) drafts.set(name, rest); } else { drafts.delete(name); if (draftsLeft?.form === name) draftsLeft = null; }
  }
  return left;
}
// Puts the kept choices back into the fields under node (the page, or a part drawn after it), one after another, so a
// field that a restored choice brings (a trade's drop list) can take its own.
let restoring = false;       // the change events of choices put back are not the person's
function restoreChoices(kept, node) {
  restoring = true;
  try { putChoices(kept, node); } finally { restoring = false; }
}
function putChoices(kept, node) {
  for (const k of kept) {
    const f = [...node.querySelectorAll('input, select, textarea')].find(x => fieldKey(x) === k.key);
    if (!f) continue;
    const now = fieldValue(f), hidden = isHidden(f);
    // A field the form does not show now (the margin, when the alert is no longer a close-game alert) takes no choice back,
    // and the status line says so; one that was not shown when its page was replaced is no choice to speak of.
    if (k.shown && hidden) { k.outcome = 'hidden'; continue; }
    if (!k.shown) { if (hidden) f.value = k.chosen; k.outcome = 'kept'; continue; }
    if (now === k.chosen) { k.outcome = 'kept'; touched.add(f); continue; }
    if (k.drawn !== undefined && drawnWith.get(f) !== k.drawn && drawnWith.get(f) !== ownSent(k.key)) { k.outcome = 'replaced'; replaced.add(k.label); continue; }
    if (f.tagName === 'SELECT' && ![...f.options].some(o => o.value === k.chosen)) { delete k.outcome; continue; }
    if (isBox(f)) f.checked = k.chosen; else f.value = k.chosen;
    k.outcome = 'kept';
    f.dispatchEvent(new Event('change', {bubbles: true}));
  }
}
// Names, once, the fields whose choice gave way to a value saved elsewhere, and the choices the page no longer offers (''
// when there are none). A panel closed by a change of address took its choices with it on purpose: they are not named.
let replacedText = '';        // what it said last of values changed elsewhere: a write settled right after a reload says it again
// The ID of the claim whose drop a field's key belongs to, when the page has read that the claim is no longer pending.
const claimOver = key => { const id = /^claim-drop:([^|]+)\|/.exec(key || '')?.[1]; return id && claimsNow.names.has(id) && !claimsNow.open.has(id) ? id : null; };
function sayNotKept() {
  const changed = [...replaced], unsaid = lastKept.filter(k => !k.moved && !k.said), lost = unsaid.filter(k => !k.outcome && k.chosen && !k.note);
  replaced.clear();
  for (const k of unsaid) k.said = true;
  // A drop chosen for a claim that has been decided or cancelled went with the claim.
  const over = unsaid.filter(k => !k.outcome && claimOver(k.key)), claimsOver = over.map(k => ' Your claim for ' + claimsNow.names.get(claimOver(k.key)) + ' is no longer pending, so the drop you chose for it was not kept.').join('');
  for (const k of over) if (lost.includes(k)) lost.splice(lost.indexOf(k), 1);
  const sentence = (names, one, many) => { const xs = names.map(x => '“' + x + '”'), last = xs.pop(); return last ? ' ' + (xs.length ? xs.join(', ') + ' and ' + last + many : last + one) : ''; };
  replacedText = sentence(changed, ' was changed elsewhere and now shows the saved value, not your choice.', ' were changed elsewhere and now show the saved values, not your choices.');
  return replacedText + claimsOver
    + (unsaid.some(k => k.outcome === 'hidden') ? ' “Margin” was not kept: the alert is no longer a close-game alert.' : '') + unsaid.map(k => k.note || '').join('')
    // When a part of the page could not be read, a missing choice may still be offered: the page only cannot show it.
    + (partsMissing ? sentence(lost.map(k => k.label), ' could not be shown just now and was not kept.', ' could not be shown just now and were not kept.')
      : sentence(lost.map(k => k.label), ' is no longer offered and was not kept.', ' are no longer offered and were not kept.'));
}
// A refusal's sentence, said after the page was read and drawn again: what the page now shows, and what became of the
// choices that were on it. Only a refusal that ends with SHOWS_CURRENT speaks of the page.
const isKept = k => k.outcome === 'kept' && k.shown !== false && k.chosen !== '';
const SHOWS_CURRENT = ' The page now shows the current state; try again.';
function refusalText(error) {
  const gone = sayNotKept(), kept = lastKept.some(isKept);
  if (!error.message.endsWith(SHOWS_CURRENT)) return error.message + gone;
  return error.message.slice(0, -SHOWS_CURRENT.length) + gone + (!kept ? SHOWS_CURRENT
    : gone ? ' Your other choices are kept, and the rest of the page shows the current state; try again.' : ' What you have chosen here is kept, and the rest of the page shows the current state; try again.');
}
// A short footer under every page, at every width: the club photographs' authors and licences are on the Picture credits
// page (the section tabs also link it, but on a narrow screen that tab is scrolled out of view).
const foot = el('footer', {class: 'th-foot', 'data-footer': ''}, 'Club pictures are photographs of the home arenas; the fantasy team pictures and the default player picture are drawings. All are from Wikimedia Commons. ',
  link(['credits'], {'data-action': 'credits'}, 'Picture credits'));
// The header's Refresh reloads the page; it is disabled while a write is being sent (see write()).
const refreshButton = el('button', {type: 'button', class: 'th-refresh', 'data-action': 'refresh', onclick: () => refresh({keep: false})}, '↻ Refresh');
// The scores strip across the top of every page, as on ESPN: the previous day's and the current day's games.
const strip = el('nav', {class: 'th-strip', 'data-scores-strip': '', 'aria-label': 'Latest scores'});
root.replaceChildren(el('header', {class: 'th-header'}, strip,
  el('div', {class: 'th-top'},
    link(['scores'], {class: 'th-brand', 'aria-label': 'Tallyhorn scores'}, el('span', {class: 'th-mark', 'aria-hidden': 'true'}), el('h1', {}, 'Tallyhorn')),
    who, refreshButton),
  nav), status, page, foot, dialog);
const LEAGUE_SECTIONS = [['scores', 'Scores'], ['watch', 'Where to watch'], ['standings', 'Standings'], ['injuries', 'Injuries'], ['calendar', 'Calendar']];
const FANTASY_SECTIONS = [['team', 'My Team'], ['matchup', 'Matchup'], ['players', 'Players'], ['claims', 'Claims'], ['trades', 'Trades'], ['league', 'Fantasy league']];
const ACCOUNT_SECTIONS = [['alerts', 'Alerts'], ['notices', 'Notices'], ['settings', 'Settings'], ['credits', 'Picture credits']];
const SECTION_OF = {game: 'scores', club: 'standings', player: 'players'};
const PAGE_NAMES = Object.fromEntries([...LEAGUE_SECTIONS, ...FANTASY_SECTIONS, ...ACCOUNT_SECTIONS, ['game', 'Game'], ['club', 'Team'], ['player', 'Player']]);
// The section tabs need no data: they come from the lists above and the address, with the requested section marked
// (none for an address Tallyhorn has no page for). So a page whose reads all fail still shows them. The fantasy group
// shows until the account is known to have no fantasy team.
// The address the tabs and tab title were last drawn for, and the tab title of the page drawn last.
let navFor = null, shownTitle = null;
function renderNav(r) {
  const current = SECTION_OF[r.view] || r.view, links = list => list.map(([v, t]) => link([v], {'aria-current': v === current ? 'page' : false}, t));
  nav.replaceChildren(...links(LEAGUE_SECTIONS), el('span', {class: 'sep', 'aria-hidden': 'true'}),
    ...(!account || account.fantasy_team ? [...links(FANTASY_SECTIONS), el('span', {class: 'sep', 'aria-hidden': 'true'})] : []), ...links(ACCOUNT_SECTIONS));
  // While a page loads, the tab title names it by its section, or the kind of record it shows; once drawn, a record's
  // page puts the record's own name there (refresh).
  document.title = (PAGE_NAMES[r.view] || 'Not found') + ' · Tallyhorn';
  navFor = location.hash;
  const on = nav.querySelector('[aria-current=page]');
  if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
  settling();
}
// Once the account is read: its tabs (without the fantasy group if it has no team) and its name.
function renderHeader(r) {
  renderNav(r);
  who.replaceChildren(portrait(account.owner, 30), el('div', {}, el('strong', {}, account.owner.name),
    el('small', {}, account.region.name + (account.fantasy_team ? ' · ' + account.fantasy_team.name : ''))));
}
// An error, a write's own words, or a note on choices, stays in view while the page is scrolled (see #status in the styles).
function say(text, note = '') {
  status.setAttribute('aria-live', 'polite');
  status.textContent = text + note; delete status.dataset.error; delete status.dataset.code; delete status.dataset.resent; delete status.dataset.done;
  if (note) status.dataset.note = ''; else delete status.dataset.note;
}
// A write's own words stay in view like a refusal, until the next message.
function sayDone(text, note = '') { say(text, note); status.dataset.done = ''; }
function fail(error, box) {
  // The box beside the control is an alert and says the same words: they are announced once, by the box.
  clearBoxes();
  status.setAttribute('aria-live', box ? 'off' : 'polite');
  status.textContent = error.message; status.dataset.error = 'true'; status.dataset.code = error.code || 'error';
  if (box) { box.textContent = error.message; box.dataset.code = error.code || 'error'; }
  for (const k of ['refusal', 'done', 'note', 'resent']) delete status.dataset[k];
}
// A failure that means nothing was sent or saved: the next dialog ends it.
function refuse(error, box) { fail(error, box); status.dataset.refusal = ''; }
// One message is current at a time: a new one, or a new write, empties every box on the page.
function clearBoxes() { for (const b of page.querySelectorAll('.inline-error[role=alert]')) { b.textContent = ''; delete b.dataset.code; } }
// What the page's own checks say when they stop an action before anything is sent. It takes the place of an earlier
// refusal on the status line, and `at`, the control to change (or else the one clicked), is in view below that line.
function stop(text, code, box, at = null) {
  refuse(Object.assign(Error(text), {code}), box);
  at?.focus({preventScroll: true});
  reveal(at || pressed);
}
function loading(on) {
  root.setAttribute('aria-busy', String(on));
  for (const b of page.querySelectorAll('[data-write]')) b.disabled = on;
  lockFields(page);
}
// While a write is pending, the page's fields (the choices a write would send: an alert's kind and team, a drop, the
// players of an offer, the favourites) and its other buttons (Search, Try again) are locked too, so no choice can be made that the write's redraw would discard.
// A field locked here is marked, so the release unlocks only those, and a field the page shows read-only stays so.
function lockFields(within) {
  if (busy) { for (const f of within.querySelectorAll('input, select, textarea, button:not([data-write])')) if (!f.disabled) { f.disabled = true; f.dataset.writeLock = ''; } }
  else for (const f of within.querySelectorAll('[data-write-lock]')) { f.disabled = false; delete f.dataset.writeLock; }
}
// A write and a page load can overlap (a link or Back during a write; a newer load over a write's own re-read). The page
// stays busy, with its write controls disabled, until both are done: whichever finishes last releases it, through
// release(), never the other. `busy` is true while a write is pending; `loadingTicket` names the page load still
// running (0 when none). The 3-second check never starts while either is running (checkForChanges).
let loadingTicket = 0, writes = 0;
// A control a redraw gives the focus to (an alert's Edit button after its panel closes) is still disabled while the page
// is busy, and a disabled control cannot take the focus: it gets the focus when the page is released, unless the focus
// has gone elsewhere meanwhile.
let focusLater = null;
function release() {
  if (busy || loadingTicket) return;
  loading(false);
  stir();
  const target = focusLater, active = document.activeElement;
  focusLater = null;
  if (target && target.isConnected && !target.disabled && (!active || active === document.body || !active.isConnected)) target.focus({preventScroll: true});
  if (signDue) { const words = signDue; signDue = null; sign(words); }
}
// A write whose re-read was overtaken by a newer page load (a link or Back meanwhile) leaves its words to that load,
// which says them once it has redrawn the page from its own later read, so they are true when they appear (when that
// load has already finished, the write says them at once). The write is not over until they are said: the page stays
// busy, with every write control and the header's Refresh off, and the load that says them ends the write.
let owed = null;
function sayOwed(say = true) { const words = owed; owed = null; if (say) words(); finishWrite(); }
// ---------- the control used, over a redraw ----------
// The button that started a write is redrawn with the page; afterwards the focus goes back to the same button of the same
// record (data-key). When that record has gone from its list (Delete, Drop, Reject, Cancel offer), it goes to the record
// that takes its place, else to the one before it: to the same button there when that button asks first (a dialog), else
// to the record's first link, so that a second Enter cannot answer the next record. Only with no record left does it go to
// the page's heading, and never to the page body, nor into a closed section. A panel that closes says where its focus
// goes in focusNext.
let focusNext = null;
const CONTROL = 'button, a[href], summary, input, select, textarea';
const ASKS_FIRST = ['drop', 'delete-alert', 'cancel-claim', 'cancel-offer', 'accept'];
const inView = n => n.getClientRects().length > 0 && !(n.closest('details:not([open])') && !n.closest('summary'));
// Which control of the page it is, in words that hold over a redraw: its record, and its action, name or address.
const signOf = n => (n.closest('[data-key]')?.dataset.key || '') + '|' + (n.dataset.action || n.dataset.sort || (n.name ? n.name + (isBox(n) ? '=' + n.value : '') : '') || n.getAttribute('href') || n.tagName);
const twins = sign => [...page.querySelectorAll(CONTROL)].filter(n => signOf(n) === sign);
const refOf = n => { if (!n || !page.contains(n)) return null; const sign = signOf(n); return {sign, nth: twins(sign).indexOf(n)}; };
const byRef = ref => { const found = ref ? twins(ref.sign) : []; return found[ref?.nth] || found[0] || null; };
const rowOf = key => [...page.querySelectorAll('[data-key]')].find(n => n.dataset.key === key && inView(n));
function focusKey(n) {
  const owner = n?.closest?.('[data-key]');
  if (!owner || !page.contains(owner)) return null;
  const action = n.closest(CONTROL)?.dataset.action || null;
  const rows = action ? [...page.querySelectorAll('[data-action="' + action + '"]')].filter(inView).map(x => x.closest('[data-key]')?.dataset.key).filter(Boolean) : [];
  return {key: owner.dataset.key, action, rows};
}
function refocus(was, refused = false) {
  if (document.activeElement && document.activeElement !== document.body && document.activeElement.isConnected) return;
  const enabled = (n, sel) => [...n.querySelectorAll(sel)].find(x => !x.disabled && inView(x));
  const same = '[data-action="' + was?.action + '"]', owner = was && rowOf(was.key);
  let target = owner && ((was.action && enabled(owner, same)) || enabled(owner, 'button, a[href], select'));
  if (!target && was?.action) {
    const at = was.rows.indexOf(was.key);
    for (const key of [...was.rows.slice(at + 1), ...was.rows.slice(0, Math.max(0, at)).reverse()]) {
      const next = rowOf(key);
      if (next && enabled(next, same)) { target = ASKS_FIRST.includes(was.action) ? enabled(next, same) : enabled(next, 'a[href]') || next; break; }
    }
  }
  if (!target) target = refused ? status : page.querySelector('h2.title') || page.querySelector('h2, h3');
  if (!target) return;
  if (!target.matches(CONTROL)) target.tabIndex = -1;
  target.focus({preventScroll: true});   // the page stays where it is (a write may have scrolled to its result)
}
// A message held at the top of the window does not lie over the control just used.
function uncover() {
  const n = document.activeElement;
  if (!n || !page.contains(n) || dialog.open || getComputedStyle(status).position !== 'sticky') return;
  const at = n.getBoundingClientRect(), hidden = status.getBoundingClientRect().bottom - at.top;
  if (hidden > 0 && at.bottom > 0) { window.scrollBy(0, -hidden - 4); settling(); }
}
// After a refusal the control that was used is in view, below the status line that says why.
function showControl(was) {
  const target = was?.action && [...page.querySelectorAll('[data-action="' + was.action + '"]')].find(n => n.closest('[data-key]')?.dataset.key === was.key && inView(n));
  reveal(target);
}
function reveal(target) {
  if (!target?.isConnected) return;
  const at = target.getBoundingClientRect(), line = status.getBoundingClientRect();
  // A table that scrolls sideways starts at its left edge again after a redraw, so the control is brought in sideways too.
  target.scrollIntoView({block: at.top < Math.max(0, line.bottom) || at.bottom > window.innerHeight ? 'center' : 'nearest', inline: 'nearest'});
  settling();
}
// ---------- writes ----------
// A write sends the version of the read that drew the page and a request ID. When the answer is lost (the connection
// dropped, or the Host's call timed out), Tallyhorn may have applied it. The very same request (same ID, same version) is
// sent again at once, up to twice: Tallyhorn answers one it has applied with the stored result, whatever has changed
// since, and refuses one it never got as stale once the version has moved. When all three answers are lost, the page
// reads the version. If it has not moved, nothing was saved so far, and pressing again sends the same request. If it has,
// one more send of the same request tells whether it was applied. If that cannot be told now, the page says so, keeps the
// request (`unknown`) and asks again with each background check. No other write leaves the page before the result is
// known and said.
const LOST = ['connection_lost', 'timed_out'];
const unsure = error => [...LOST, 'busy', 'not_available'].includes(error.code) || /^http_/.test(error.code || '');
const sendAs = p => call(p.tool, {...p.args, request_id: p.id});
// What became of a write whose answer was lost: {result} when it was applied, {stale} when it can no longer be, {unmoved}
// when nothing has been saved so far, or {} when it is not known yet.
// A write found after a reload (p.reloaded) is sent again at once, also when nothing has been saved so far: its first
// request may still be on its way.
// One the person has withdrawn (withdraw) is never carried out by the page: the version is read first, also after a reload, and
// only once it has moved is the request asked about by its ID, which can then only be answered or refused as stale.
// The records started over while a write was unsettled: that write is gone, and nothing more is sent from the page that
// still shows the old records (overSince), until it is drawn again.
let overSince = false;
const startedAgain = () => Object.assign(Error('The records started over since this page was loaded, so nothing was saved.' + SHOWS_CURRENT), {code: 'stale_version'});
// A write withdrawn in another tab of the session is withdrawn here too.
function heed(p) { if (!p.withdrawn && withdrawn.has(p.id)) { p.withdrawn = true; p.told = false; p.then = null; } }
async function outcome(p) {
  try {
    heed(p);
    if (p.reloaded && !p.withdrawn) return {result: await sendAs(p)};
    const {version} = await send(T.account, {});
    if (versionKey(version) === versionKey(p.args.expected_version)) return {unmoved: true};
    if (version.epoch !== p.args.expected_version.epoch) { overSince = true; return {stale: startedAgain()}; }
    askable.add(p.id);
    return {result: await sendAs(p)};
  } catch (error) {
    if (error.code === 'withdrawn') return outcome(p);   // withdrawn in another tab meanwhile
    if (ENDS_PAGE.includes(error.code)) throw error;
    return unsure(error) ? {} : {stale: error};
  }
}
const APPLIED_ONCE = ' (The first response was lost; the same request was sent again, so it was applied once.)';
const APPLIED_RELOAD = ' (The page was loaded again before the answer came. The same request was sent again, so it was applied once.)';
const TOO_LATE = ' (You had sent this before you decided against it, and it had reached Tallyhorn.)';
const NOT_AFTER_RELOAD = 'What you sent just before this page was loaded again was not saved';
function begin(text) { busy = true; writes++; loading(true); refreshButton.disabled = true; owed = null; say(text); clearBoxes(); }
// The answer is known to be a success: the page is read again and says it. extra is said after the write's own words.
// Answers whether the write's words, and its end, were left to a newer page load.
// What was chosen on the write's record is saved now; what was changed there after it was sent is a new choice, and stays.
// Answers what the page says of it, or '' when there is none.
function newerThan(p) {
  // A new alert or an offer changed after it was sent is the next one being made: all its choices stay, so that they fit.
  const mine = [...touched].filter(f => p.record && f.closest('[data-key]')?.dataset.key === p.record);
  const next = mine.some(f => f.closest('[data-draft]:not([data-saved-fields])') && p.values.get(fieldKey(f)) !== fieldValue(f));
  let since = false;
  for (const f of next ? [] : mine) {
    if (savedBy(p, fieldKey(f)) === fieldValue(f)) touched.delete(f);
    else if (f.closest('[data-saved-fields]')) since = true;
  }
  // From here on a choice in this form is compared with what was saved, also when the page is not drawn again yet.
  for (const f of page.querySelectorAll('[data-saved-fields] :is(input, select, textarea)')) {
    const saved = f.closest('[data-key]')?.dataset.key === p.record ? savedBy(p, fieldKey(f)) : undefined;
    if (saved === undefined) continue;
    drawnWith.set(f, saved);
    if (saved !== null) startedWith.set(f, saved);
  }
  const left = endDraft(p);
  if (p.tool === T.deleteAlert) drafts.delete('alert:' + p.args.id);
  return next || since || left ? newerText(p, next) : '';
}
const newerText = (p, next) => next ? ' What you changed in the form since then has not been sent; ' + (p.tool === T.propose ? 'Send offer would send another offer.' : 'Add alert would add another alert.')
  : ' What you changed since then is not saved yet.';
// A new alert or an offer found quietly (settleQuietly) still stands in its form as it was sent. Left so, the form is empty
// at the next redraw; with anything changed since, it is the next one being made and stays whole.
let answered = null;
function endAnswered() {
  if (!answered) return;
  const mine = [...touched].filter(f => f.closest('[data-key]')?.dataset.key === answered.record);
  if (mine.every(f => answered.values.get(fieldKey(f)) === fieldValue(f))) for (const f of mine) touched.delete(f);
}
const doneText = (p, result, resent) => (typeof p.done === 'function' ? p.done(result) : p.done || 'Saved.') + (p.withdrawn ? TOO_LATE : p.reloaded ? APPLIED_RELOAD : resent ? APPLIED_ONCE : '');
async function committed(p, result, resent, extra = '') {
  unknown = null; withdrawn.drop(p.id);
  const newer = newerThan(p);
  versionReadAt = 0;   // the write moved the state version: the next page reads the account again
  // The redraw after the write (or the write's own follow-up, then) says whether the page was redrawn from a new read.
  // The write's words are true only then: when that read failed, the status line says the write was made and why the
  // page cannot show it yet; when a newer page load took over, that load says its own words.
  // A follow-up that opens another address (Save on an alert's panel goes back to the list) starts its page load at once,
  // before its first wait, so writeOpens is true for that load only. It belongs to the page the write was made on. A panel
  // changed since the write was sent stays open.
  const next = p.then && p.page === location.hash && !(newer && p.tool === T.updateAlert) ? (() => { writeOpens = true; try { return p.then(result); } finally { writeOpens = false; } })() : refresh({keepStatus: true});
  const shown = await next;
  const text = doneText(p, result, resent) + newer + (p.replaced || '') + extra;
  const words = () => { sayDone(text, sayNotKept() + sayDrafts()); status.dataset.resent = String(resent); };
  if (shown && shown.superseded) { if (loadingTicket) { owed = words; return true; } words(); }
  else if (shown && shown.redrawn === false) {
    if (shown.error) fail(Object.assign(Error(text + ' Tallyhorn could not show it yet: ' + shown.error.message.replace(/ Try again\.$/, '') + ' Choose Refresh to see it.'), {code: shown.error.code, detail: shown.error.detail}));
  } else words();
  finishWrite();
  if (!shown?.superseded) { refocus(p.was); uncover(); }
  return false;
}
// Refused because the state moved on or the record is gone or decided: the page reads the current state again, so
// a record deleted elsewhere disappears. The refusal is said only after the redraw, so a sentence such as "The page
// now shows the current state" is true when it appears, and it says what became of the choices on the page
// (refusalText); when the page's own record has gone, the page is Not found
// and the status line says nothing was saved because of that.
async function refusedMoved(p, error) {
  if (p.withdrawn) error = Object.assign(Error(MESSAGES.withdrawn_not_saved + SHOWS_CURRENT.replace('; try again', '')), {code: error.code, detail: error.detail});
  else if (p.reloaded) error = Object.assign(Error(error.code === 'stale_version' ? NOT_AFTER_RELOAD + ': something else had changed first. Send it again if you still want it.' : NOT_AFTER_RELOAD + '. ' + error.message.replace(SHOWS_CURRENT, '')), {code: error.code, detail: error.detail});
  if (p.replaced && !p.withdrawn) error.message += p.replaced;
  unknown = null; withdrawn.drop(p.id);
  versionReadAt = 0;
  say(p.withdrawn ? 'Reading the current state…' : 'Not saved. Reading the current state…');
  // Only a redraw from the new read makes the refusal's words true ("The page now shows the current state"). When
  // that read fails, refresh() has already put its failure on the status line, and only that failure shows. When a
  // newer page load took over the re-read, that load says the refusal after its own redraw. The page stays busy
  // through the re-read, so the header's Refresh cannot start one meanwhile.
  // A change to a claim that a waiver run decided meanwhile, or that was cancelled elsewhere, cannot be tried again.
  const decided = () => p.tool === T.updateClaim || p.tool === T.cancelClaim ? claimOver('claim-drop:' + p.args.id + '|') : null;
  const refusal = () => { if (decided()) { for (const k of lastKept) if (claimOver(k.key) === p.args.id) k.said = true;
    refuse(Object.assign(Error('Your claim for ' + claimsNow.names.get(p.args.id) + ' is no longer pending, so nothing was changed.' + sayNotKept() + ' The page now shows the current state.'), {code: error.code, detail: error.detail}), p.box && p.box.isConnected ? p.box : null);
  } else if (goneShown) refuse(Object.assign(Error(MESSAGES.gone_not_saved), {code: 'gone'})); else if (p.withdrawn) sayDone(error.message, sayNotKept()); else refuse(Object.assign(Error(refusalText(error)), {code: error.code, detail: error.detail}), p.box && p.box.isConnected ? p.box : null); };
  const shown = await refresh({keepStatus: true});
  if (shown.superseded) { if (loadingTicket) { owed = refusal; return true; } refusal(); }
  else if (shown.redrawn) refusal();
  finishWrite();
  if (!shown.superseded) { refocus(p.was, true); if (!p.withdrawn) showControl(p.was); }
  return false;
}
// Says that the answer was lost: nothing saved so far (unmoved), or not known yet.
function sayLost(p, unmoved, extra = '') {
  if (p.withdrawn) {
    p.told = true;
    if (unmoved) { clearBoxes(); sayDone(MESSAGES.withdrawn + extra); } else fail(Object.assign(Error(MESSAGES.withdrawn_not_known + extra), {code: 'not_known'}));
    return;
  }
  const code = unmoved ? p.lost : 'not_known';
  fail(Object.assign(Error(MESSAGES[code === 'timed_out' ? 'write_timed_out' : code] + extra), {code}), p.box?.isConnected ? p.box : null);
}
// All that the form of a write shows when it is sent, not only what was changed: its record holds these values afterwards.
function formValues(scope) {
  const form = !scope ? null : scope.matches('[data-saved-fields]') ? scope : scope.querySelector('[data-saved-fields]');
  return new Map(form ? [...form.querySelectorAll('input, select, textarea')].map(f => [fieldKey(f), isHidden(f) ? null : fieldValue(f)]) : []);
}
// The value this page itself sent for a field in the write that is not settled yet: finding it saved is no change made elsewhere.
function ownSent(key) {
  const kept = store.get(), p = unknown || (kept && kept.session === session && kept.account === account.account_id && kept.args.expected_version.epoch === pageVersion.epoch ? {whole: new Map(kept.whole)} : null);
  return p?.whole.get(key);
}
async function write(tool, args, {done, then, box} = {}) {
  // No write starts while another is pending or while the page is being read: its controls are disabled then. Should
  // one be asked for all the same, the page says so, and nothing is sent.
  if (busy || loadingTicket) {
    const line = busy ? 'Still saving the previous change. Nothing else was sent; try again when it is done.' : 'This page is still loading. Nothing was sent; try again when it is ready.';
    if (busy && box && box.isConnected) { box.textContent = line; box.dataset.code = 'not_sent'; }
    else if (!busy) fail(Object.assign(Error(line), {code: 'not_sent'}));
    return null;
  }
  const key = tool + JSON.stringify(args), again = unknown?.key === key ? unknown : null;
  // The record whose control started this write (see keepChoices): once it commits, its fields' choices are saved.
  const scope = pressed?.isConnected && page.contains(pressed) ? pressed.closest('[data-key]') : null;
  const p = {key, tool, id: again?.id || 'web-' + crypto.randomUUID(), args: again?.args || {...args, expected_version: drawnVersion}, lost: again?.lost || null, page: location.hash,
    was: focusKey(document.activeElement) || focusKey(pressed), record: scope?.dataset.key || null, draft: scope?.querySelector('[data-draft]')?.dataset.draft || scope?.dataset.draft || null,
    values: new Map([...touched].map(f => [fieldKey(f), fieldValue(f)])), whole: formValues(scope), done, then, box};
  let handedOff = false;   // the write's words (and its end) were left to a newer page load
  begin('Saving…');
  try {
    if (unknown && !again) {
      const earlier = unknown, was = await outcome(earlier);
      if (was.result) { handedOff = await committed(earlier, was.result, 1, ' What you pressed just now was not sent; press it again if you still want it.'); return null; }
      if (!was.stale && !was.unmoved) { sayLost(earlier, false, ' What you pressed just now was not sent.'); return null; }
      unknown = null;   // it was not applied, and a new write makes sure that it never is: both name the same version
    }
    if (overSince) throw startedAgain();
    let result, resent = 0;
    p.reloaded = again?.reloaded;
    withdrawn.drop(p.id);   // confirmed after all
    store.put(p);
    for (;;) {
      try { result = await sendAs(p); break; }
      catch (error) {
        if (error.code === 'withdrawn') resent = 2;   // in another tab, since this press
        else if (LOST.includes(error.code) || (p.lost && unsure(error))) p.lost = LOST.includes(error.code) ? error.code : p.lost;
        else throw error;
        if (resent < 2) { resent++; await pause(400); continue; }
        const was = await outcome(p);
        if (was.result) { result = was.result; resent++; break; }
        if (was.stale) throw was.stale;
        unknown = p;
        sayLost(p, was.unmoved);
        return null;
      }
    }
    handedOff = await committed(p, result, resent || (again ? 1 : 0));
    return result;
  } catch (thrown) {
    const error = thrown && thrown.code ? thrown : Object.assign(Error(MESSAGES.unexpected), {code: 'unexpected', detail: String(thrown && thrown.message || thrown)});
    // The Host failed after it had the request, so Tallyhorn may have applied it: the same press sends the same request.
    unknown = /^http_5/.test(error.code) ? p : null;
    if (ENDS_PAGE.includes(error.code) && !p.lost) store.drop();   // refused before it reached Tallyhorn
    // The session ended while the write was pending: the page gives way to the calm view at once, still busy, and only
    // then is released.
    if (ENDS_PAGE.includes(error.code)) { endPage(error); return null; }
    if (['stale_version', 'not_found', 'not_pending', 'offer_expired'].includes(error.code)) handedOff = await refusedMoved(p, error);
    else (RETRY.includes(error.code) || error.code === 'unexpected' || /^http_/.test(error.code) ? fail : refuse)(error, box);
    return null;
  } finally {
    if (!handedOff && busy) {
      finishWrite();
      refocus(p.was, true); showControl(p.was);
    }
  }
}
// The background check found a write whose result is still unknown: once the version has moved, the page finds out whether
// it was applied, and says so.
async function settle(version) {
  const p = unknown;
  heed(p);
  if (version && (!p.reloaded || p.withdrawn) && versionKey(version) === versionKey(p.args.expected_version)) {
    if (status.dataset.code === 'not_known' || (p.withdrawn && !p.told)) sayLost(p, true);
    if (p.reloaded) store.drop();   // said once after a reload; this page goes on watching for it
    return;
  }
  let handedOff = false;
  p.was = focusKey(document.activeElement) || p.was;
  begin(p.withdrawn ? 'Checking whether your earlier request was saved…' : 'Checking whether your last change was saved…');
  quietly = true;
  try {
    const was = await outcome(p);
    if (was.result) handedOff = await committed(p, was.result, 1);
    else if (was.stale) handedOff = await refusedMoved(p, was.stale);
    else sayLost(p, was.unmoved);
  } catch (error) {
    if (!ENDS_PAGE.includes(error.code)) throw error;
    unknown = null; endPage(error);
  } finally { quietly = false; if (!handedOff && busy) { finishWrite(); refocus(p.was, true); } }
}
// Cancel or Escape on a question whose same action on the same record was sent before, with the answer lost: the person has
// decided against it, so it is never carried out again, by this page, after a reload or by a copy of the tab (the stored request and the note for the other tabs say so). It may
// have arrived all the same: the page reads what is saved and says it, and goes on checking as long as that is not known.
// Choosing the action again and confirming it takes the request up again. A write of another kind, or of another record,
// is left as it is.
function withdraw(p) {
  p.withdrawn = true; p.told = false; p.then = null;
  store.put(p); withdrawn.add(p);
  if (!busy && !loadingTicket) settle(null);
}
// The action a question is about: the tool, and the record (and answer) in its arguments.
const sameAct = (p, [tool, {response, ...ids}]) => p.tool === tool && (!response || p.args.patch?.response === response) && Object.entries(ids).every(([k, v]) => p.args[k] === v);
// After a reload, or a Host restart: a write that was still waiting for its answer is settled as soon as the first page is
// drawn, before any control can be used, by sending the very same request once more. One of another account, another
// session or an earlier state is never sent; when it was this account's, the page says that its result is not known.
let resumed = false;
function resume() {
  resumed = true;
  withdrawn.keep(() => true);
  const p = store.get();
  if (!p?.args?.expected_version || unknown) return;
  if (p.session !== session || p.account !== account.account_id || p.args.expected_version.epoch !== pageVersion.epoch) {
    store.drop();
    if (p.session !== session && p.account === account.account_id) { fail(Object.assign(Error(MESSAGES.result_unknown), {code: 'result_unknown'})); }
    return;
  }
  unknown = {...p, values: new Map(p.values), whole: new Map(p.whole), page: null, was: null, then: null, box: null, reloaded: true, replaced: replacedText};
  settle(pageVersion);
}
// The write is over: the header's Refresh is back, and the page is released unless a page load is still running (then
// that load releases it when it is done).
function finishWrite() { if (!busy) return; busy = false; if (!unknown && !sessionExpired) store.drop(); refreshButton.disabled = false; release(); }
// A dialog may carry choices (body) with a check that runs on its OK button: when the check names what is missing, the
// dialog stays open and says so, and nothing is sent. Enter on one of its choices runs the check and shows what it says,
// and the dialog stays open: only its buttons answer it. The browser would otherwise answer with the form's first button,
// Cancel, and close the dialog without the choices.
// The page itself closes a dialog when its page goes. That is no answer to its question, unless the person left it (`left`:
// Back, or an address typed), which counts as Cancel.
let closedByPage = false;
function closeDialog(left = false) { if (dialog.open) { closedByPage = !left; dialog.close(); } }
let asking = null;   // what the open question is about
// `act` names what the question is about (sameAct), so that saying no also ends an earlier request for it.
function confirmDialog({act, title, text, ok, okClass = 'danger', dismiss = 'Cancel', body = null, check = null}) {
  return new Promise(resolve => {
    const why = el('p', {class: 'inline-error', role: 'alert', 'data-dialog-error': ''});
    // What is missing, in red, or (null, when nothing is) how to go ahead.
    const tell = missing => { why.className = missing ? 'inline-error' : 'muted'; why.textContent = missing || (unknown && sameAct(unknown, act) ? 'Nothing more has been sent yet. Choose ' : 'Nothing has been sent yet. Choose ') + ok + ' to go ahead.'; };
    const form = el('form', {method: 'dialog'},
      el('h2', {id: 'dialog-title'}, title), el('p', {}, text), body, why,
      el('div', {class: 'form-actions'},
        el('button', {type: 'submit', value: 'cancel', 'data-action': 'dialog-cancel'}, dismiss), el('button', {type: 'submit', value: 'ok', class: okClass, 'data-action': 'dialog-ok'}, ok)));
    handle(form, 'keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('input, select')) { e.preventDefault(); tell(check?.() || null); } });
    if (check) handle(form, 'submit', e => { if (e.submitter?.value !== 'ok') return; const missing = check(); if (missing) { e.preventDefault(); tell(missing); } });
    handle(form, 'change', () => { why.textContent = ''; });   // what it said was about the earlier choices
    dialog.replaceChildren(form);
    dialog.onclose = () => { const yes = dialog.returnValue === 'ok'; asking = null; stir(); resolve(yes); if (!yes && !closedByPage && unknown && sameAct(unknown, act)) withdraw(unknown); };
    dialog.returnValue = ''; closedByPage = false; asking = act;
    // An earlier refusal is over: the dialog says its own words, over the page. A write that may have been made keeps its line.
    if (status.dataset.error && 'refusal' in status.dataset) { clearBoxes(); say('Nothing has been sent yet.'); }
    dialog.showModal();
    stepAside();
    stir();
  });
}
// The button that confirms never opens at the place just pressed: the dialog moves down, or up, by as much as it takes.
function stepAside() {
  dialog.style.removeProperty('--th-shift');
  if (!press) return;
  const at = dialog.querySelector('[data-action=dialog-ok]').getBoundingClientRect(), box = dialog.getBoundingClientRect(), room = 24;
  if (press.x < at.left - room || press.x > at.right + room || press.y < at.top - room || press.y > at.bottom + room) return;
  const down = press.y + room + 1 - at.top, up = at.bottom + room + 1 - press.y;
  const by = box.bottom + down <= window.innerHeight - 8 ? down : box.top - up >= 8 ? -up : 0;
  if (by) dialog.style.setProperty('--th-shift', Math.round(by) + 'px');
}
// ---------- a second press at the same spot ----------
// When a dialog opens or closes, or the page is drawn anew, right after a press, a second press at that spot can meet a
// control the person has not seen there: the next claim's Move down, the next player's Add, a dialog's button. Such a
// press does nothing, and the page says so. It is one at the spot of the last press (the mouse has not moved away, nothing
// was scrolled, no key was pressed) soon after the change, on a control that was not at that spot at the first press. The
// time counts from when the controls there can be pressed, so a page that stays busy after it is drawn does not use it up. A
// press anywhere else, the keyboard and assistive technology are never held back. A finger moves a little during a tap:
// only one that moves away from the spot, as in scrolling, ends this.
// When the page changes during a press, a first one too, the press counts only for the control it went down on, and only
// if that could be pressed then: one that begins while the page is busy and is lifted when the controls are back does
// nothing, and the page says so. With nothing changed, a press goes where the browser gives it (a finger's tap just beside
// a small control goes to that control).
// A redraw that no press here caused (the background check) can put another record's control under a mouse that rests where it
// was, or under a finger on its way down. What was at each spot before it is remembered (`seen`) until the mouse moves away,
// a key is pressed, something is scrolled or a press is made: a press there on another control than the one shown before does
// nothing, and the page says so. For 1.5 s from then on, so does any further press at that spot (`stopped`).
const GUARD_MS = 1500, TAP_MS = 700, PRESSABLE = CONTROL + ', label';
let press = null, stirred = -Infinity, unaimed = '', signDue = null;   // unaimed: why the press under way does not count
let stopped = null;   // the last press stopped because what was under it had changed: where, what had been there, and until when a further press there is stopped too
let mouse = null, seen = null, quietly = false;   // quietly: a redraw under way that the background check started
const spotsNow = () => [...page.querySelectorAll(PRESSABLE)].filter(inView).map(n => ({aim: aimOf(pressable(n)), at: n.getBoundingClientRect()}));
function lookBefore() {
  if (seen && (seen.mouse || performance.now() - seen.at < TAP_MS)) return;   // nobody has pressed since an earlier redraw: what was aimed at is from before that one
  seen = {spots: spotsNow(), mouse, at: Infinity};
}
const lookedAfter = () => { if (seen) seen.at = performance.now(); };
const farMouse = e => !mouse || Math.hypot(mouse.x - e.clientX, mouse.y - e.clientY) > 6;
function changedUnder(e, n) {
  const was = seen; seen = null;
  if (!was || !n || n.disabled || !page.contains(n) || !(e.pointerType === 'mouse' ? was.mouse && Math.hypot(was.mouse.x - e.clientX, was.mouse.y - e.clientY) <= 6 : performance.now() - was.at < TAP_MS)) return false;
  // A finger's tap just beside a control goes to it: what counts is the control nearest to the tap, before and now.
  const reach = e.pointerType === 'mouse' ? 0 : 24;
  const nearest = spots => { let best = null; for (const x of spots) { const d = Math.hypot(Math.max(x.at.left - e.clientX, 0, e.clientX - x.at.right), Math.max(x.at.top - e.clientY, 0, e.clientY - x.at.bottom)); if (d <= reach && (!best || d <= best.d)) best = {d, aim: x.aim}; } return best?.aim ?? null; };
  const before = nearest(was.spots);
  if (before === null || before === aimOf(n) || before === nearest(spotsNow())) return false;
  stopped = {x: e.clientX, y: e.clientY, aim: before, slack: e.pointerType === 'mouse' ? 6 : 24, until: performance.now() + GUARD_MS};
  return true;
}
// The rest of a double press, or an impatient one: the person cannot have read yet what is there now. Such a press does not
// make the time longer.
const offStop = e => !!stopped && Math.hypot(stopped.x - e.clientX, stopped.y - e.clientY) > stopped.slack;
function stillStopped(e, n) {
  if (offStop(e) || performance.now() >= (stopped?.until ?? 0)) stopped = null;
  return !!stopped && !!n && !n.disabled && page.contains(n) && aimOf(n) !== stopped.aim;
}
let began = null;   // the latest press: the control it went down on, if that could be pressed then, and where
function stir() { stirred = performance.now(); easing(); }
// A scroll the page did not make itself ends all this too: by a person, or by a script that brings a button into view and
// then clicks it, which moves no mouse and turns no wheel. Scroll events come late, so it is looked for at each press and
// before each redraw too. `known` is where everything stood at the last look. When something above the controls in the page
// grows or shrinks, the browser may scroll by as much to keep the place, or as far as a shorter page goes, a frame or two
// later: `known` stays until that is over (`eased`), and only a place outside that reach is a scroll of somebody else's.
const SCROLLERS = '.scroll, .checks, .drop-pick, .th-strip, .th-nav, dialog';
let known = null, eased = 0;
const topOf = n => n.getBoundingClientRect().top + window.scrollY;
const look = () => { known = {y: window.scrollY, low: 0, high: 0, controls: [...page.querySelectorAll(PRESSABLE)].filter(n => { const at = n.getBoundingClientRect(); return inView(n) && at.bottom > 0 && at.top < window.innerHeight; }).map(n => [n, topOf(n)]),
  parts: new Map([...document.querySelectorAll(SCROLLERS)].map(n => [n, [n.scrollLeft, n.scrollTop, n.scrollWidth, n.scrollHeight, n.clientWidth, n.clientHeight]]))}; };
function scrolled() {
  const still = known?.controls.filter(([n]) => n.isConnected && inView(n));
  if (!still || (known.controls.length && !still.length)) return look();   // the page has just been drawn anew
  for (const [n, top] of still) { const by = topOf(n) - top; known.low = Math.min(known.low, by); known.high = Math.max(known.high, by); }
  const by = window.scrollY - known.y, atEnd = by < 0 && window.scrollY + window.innerHeight >= document.scrollingElement.scrollHeight - 1;
  const moved = !atEnd && (by < known.low - 1 || by > known.high + 1) || [...known.parts].some(([n, [x, y, ...size]]) => n.isConnected
    && Math.max(Math.abs(n.scrollLeft - x), Math.abs(n.scrollTop - y)) > 1 && size.join() === [n.scrollWidth, n.scrollHeight, n.clientWidth, n.clientHeight].join());
  if (moved) press = seen = stopped = null;
  if (!moved && !eased && known.high - known.low > 1) easing(); else if (moved || !eased) look();
}
function easing() { eased++; scrolled(); requestAnimationFrame(() => requestAnimationFrame(() => { scrolled(); if (!--eased) look(); })); }
// Called right after every scroll the page makes itself.
function settling() { look(); easing(); }
document.addEventListener('scroll', scrolled, {capture: true, passive: true});
new ResizeObserver(easing).observe(document.body);
const pressable = t => { const n = t?.closest?.(PRESSABLE); return n ? n.control || n : null; };
// The next day, page or week is the same control as the one pressed before it, though its address differs.
const STEPS = '.tabs:not(.daystrip), [data-pager], .pager, .datebar, .th-nav';
const aimOf = n => n.matches('a') && n.closest(STEPS) ? 'step|' + n.closest(STEPS).className : signOf(n) + (n.closest('[data-key]') && n.matches('button') ? '|' + n.textContent : '');
const farFrom = e => Math.hypot(press.x - e.clientX, press.y - e.clientY) > press.slack;
document.addEventListener('pointerdown', e => {
  const n = pressable(e.target), now = performance.now();
  began = {aim: n && !n.disabled ? aimOf(n) : null, at: now, node: e.target, top: e.target.getBoundingClientRect().top, x: e.clientX, y: e.clientY, lifted: Infinity};
  scrolled();
  if (press && farFrom(e)) press = null;
  unaimed = !!press && !!n && stirred >= press.at && now - stirred < GUARD_MS && !press.known.has(aimOf(n)) ? SECOND_PRESS : '';
  if (changedUnder(e, n) || stillStopped(e, n)) unaimed ||= CHANGED_PRESS;
  if (unaimed) { e.stopImmediatePropagation(); return; }
  if (press && n?.disabled) return;
  const slack = e.pointerType === 'mouse' ? 6 : 24, known = new Set();
  for (const dx of [0, -slack, slack]) for (const dy of [0, -slack, slack]) { const x = pressable(document.elementFromPoint(e.clientX + dx, e.clientY + dy)); if (x) known.add(aimOf(x)); }
  press = {x: e.clientX, y: e.clientY, at: now, slack, known, on: n};
}, true);
// Whether the page changed during the press (also when only a longer status line moved it), and what is under the press now
// is something it did not go down on. A click with no press just before it (the keyboard, a screen reader) is never one.
const changedSince = b => stirred >= b.at || !b.node.isConnected || Math.abs(b.node.getBoundingClientRect().top - b.top) > 1;
const strayed = n => !!began && !!n && !n.disabled && performance.now() - began.lifted < 700 && began.aim !== aimOf(n) && changedSince(began);
document.addEventListener('pointerup', e => {
  if (!began) return;
  began.lifted = performance.now();
  // A mouse press on a control that was replaced meanwhile makes no click, so it is answered here.
  if (e.pointerType === 'mouse' && Math.hypot(began.x - e.clientX, began.y - e.clientY) <= 6 && strayed(pressable(document.elementFromPoint(e.clientX, e.clientY)))) sign(unaimed || EARLY_PRESS);
}, true);
document.addEventListener('pointercancel', () => { began = null; }, true);
document.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') {
    if (seen?.mouse && Math.hypot(seen.mouse.x - e.clientX, seen.mouse.y - e.clientY) > 6) seen = null;
    if (farMouse(e)) mouse = {x: e.clientX, y: e.clientY};
  }
  if (press && e.pointerType === 'mouse' && farFrom(e)) press = null;
  if (e.pointerType === 'mouse' && offStop(e)) stopped = null;
}, true);
document.addEventListener('touchmove', e => {
  if (press && farFrom(e.touches[0])) { press = null; unaimed = ''; }
  if (offStop(e.touches[0])) { stopped = null; unaimed = ''; }
}, {capture: true, passive: true});
for (const type of ['wheel', 'keydown']) document.addEventListener(type, () => { press = seen = stopped = null; unaimed = ''; }, {capture: true, passive: true});
// A choice made in another field since then is a new action too.
for (const type of ['input', 'change']) document.addEventListener(type, e => { if (press && !restoring && e.target !== press.on) press = null; }, true);
document.addEventListener('mousedown', e => { if (unaimed) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('click', e => {
  const stray = strayed(pressable(e.target));
  if ((unaimed || stray) && e.detail > 0) { e.preventDefault(); e.stopImmediatePropagation(); sign(unaimed || EARLY_PRESS); }
  unaimed = '';
}, true);
// A key held down presses a button once.
document.addEventListener('keydown', e => { if (e.repeat && ['Enter', ' '].includes(e.key) && e.target.closest?.('button, a, summary')) e.preventDefault(); }, true);
const SECOND_PRESS = 'Your second press did nothing, because what is under it had just changed. Press again if you want it.';
const CHANGED_PRESS = 'Your press did nothing, because what is under it had just been updated. Wait a moment, then press again if you want it.';
const EARLY_PRESS = 'Your press did nothing, because the page was changing under it. Press again if you want it.';
function sign(words) {
  if (dialog.open) { const why = dialog.querySelector('[data-dialog-error]'); why.className = 'muted'; why.textContent = words; return; }
  if (busy || loadingTicket) { signDue = words; return; }
  if (![SECOND_PRESS, EARLY_PRESS, CHANGED_PRESS].some(w => status.textContent.includes(w))) {
    // The longer line must not move the page under the mouse: a second press there meets what the first one met.
    const top = page.getBoundingClientRect().top;
    status.textContent += ' ' + words; status.dataset.note = '';
    if (words === CHANGED_PRESS) window.scrollBy(0, page.getBoundingClientRect().top - top);
    settling();
  }
}
// Opens an address the user asked for. The address already open is read again when a message is up, so the message goes.
const openHash = (hash, focus) => { const was = location.hash; if (focus && hash !== was) moving = {focus}; follow(hash); if (location.hash === was && status.dataset.error) refresh(); };
// A disclosure (<details>) closes with Escape from anywhere inside it, and the focus goes back to its summary.
const closesOnEscape = d => handle(d, 'keydown', e => { if (e.key === 'Escape' && d.open) { e.preventDefault(); d.open = false; d.querySelector('summary').focus(); } });
const button = (text, attrs, onclick) => el('button', {type: 'button', 'data-write': '', ...attrs, onclick}, text);
const field = (text, control) => el('label', {class: 'field'}, el('span', {}, text), control);
const select = (name, options, value, attrs = {}) => {
  const s = el('select', {name, ...attrs}, ...options.map(([v, t]) => el('option', {value: v}, t)));
  s.value = value ?? options[0]?.[0] ?? '';
  return s;
};
const errorBox = () => el('div', {class: 'inline-error', role: 'alert'});
const empty = (title, text, attrs = {}) => el('div', {class: 'empty', 'data-empty': '', ...attrs}, el('h3', {}, title), el('p', {}, text));
const crumbs = (...items) => el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'},
  ...items.flatMap((x, i) => [i ? ' / ' : null, x.path ? link(x.path, {}, x.text) : el('span', {'aria-current': 'page'}, x.text)]));
const readOnlyNote = () => writable() ? null : el('div', {class: 'banner', 'data-read-only': ''},
  el('p', {}, el('strong', {}, 'Read-only access. '), 'This account can view Tallyhorn but cannot change settings, lineups, claims or trades.'));
const teamLine = (team, extra) => el('span', {class: 'teamline'}, teamMark(team, 24), link(['club', team.team_id], {}, team.name), extra || null);
const playerLink = p => link(['player', p.player_id], {class: 'plink'}, p.name);
const injury = s => (s && s !== 'active' ? statusBadge(s) : null);
const spoilerOn = teamId => account.spoilers.some(s => s.team.team_id === teamId && s.enabled);

// ---------- Scores: a day's games in the account zone ----------
// A season's standings rows for a page's rail (hidden games left out), with the season; asOf, a day, gives the table as
// it stood at the end of that day.
async function records(seasonId, asOf) {
  const {league, standings} = await call(T.league, {...(seasonId ? {season_id: seasonId} : {}), ...(asOf ? {as_of: asOf} : {})});
  return {rows: standings.teams, season: league.seasons.find(x => x.season_id === standings.season_id)};
}
// The standings in a page's right rail, as ESPN shows them beside a game or a team: every team's record and games
// behind, with the page's own teams marked.
const railStandings = (rows, marked, title = 'Standings') => el('section', {class: 'card rail-item', 'data-rail-standings': ''}, el('strong', {}, title),
  el('table', {class: 'mini'}, el('thead', {}, el('tr', {}, el('th', {}, 'Team'), el('th', {class: 'num'}, 'W-L'), el('th', {class: 'num'}, 'GB'))),
    el('tbody', {}, ...rows.map(t => el('tr', {class: marked.includes(t.team.team_id) ? 'mine' : '', 'data-rail-row': t.team.name},
      el('td', {}, el('span', {class: 'teamline'}, teamMark(t.team, 18), link(['club', t.team.team_id], {}, t.team.name))),
      el('td', {class: 'num'}, t.wins + '-' + t.losses), el('td', {class: 'num'}, t.games_behind ? String(t.games_behind) : '–'))))),
  link(['standings'], {}, 'Full standings ›'));
// A team's record beside a game, as of that game (games.list and games.get give it as team_records): including the game
// once it is final, before it otherwise; a play-in or playoff game shows the regular season before it.
const recordOf = (g, side) => g.team_records ? el('small', {class: 'muted', 'data-record': side}, g.team_records[side].wins + '-' + g.team_records[side].losses) : null;
// A strip of seven days around the chosen date, as on ESPN's scoreboard.
// Near the first or last day a page can show, the strip has only the days that exist.
const dayStrip = (view, date) => el('nav', {class: 'tabs daystrip', 'aria-label': 'Days'}, ...[-3, -2, -1, 0, 1, 2, 3].map(k => {
  const d = addDays(date, k);
  return d ? link([view, d], {'aria-current': k === 0 ? 'page' : false, 'data-strip-day': d}, day(d, {year: false})) : null;
}));
function gameStatus(g) {
  if (g.result_withheld) return el('span', {class: 'hidden-score', 'data-score-hidden': ''}, 'Score hidden');
  if (g.status === 'final') return el('strong', {}, g.period > 4 ? 'Final/' + periodOf(g.period) : 'Final');
  if (g.status === 'in_progress') return el('strong', {class: 'lock'}, periodOf(g.period, g.clock));
  if (g.status === 'postponed') return el('span', {}, statusBadge('postponed'), g.postponement_reason ? ' ' + g.postponement_reason : '');
  return el('span', {}, tipEl(g.starts_at), g.status === 'rescheduled' && g.original_starts_at ? el('span', {class: 'muted'}, ' · moved from ', timeEl(g.original_starts_at)) : null);
}
// The period names of a line score: 1 to 4, then OT, 2OT and so on.
const periodName = n => (n <= 4 ? String(n) : n === 5 ? 'OT' : (n - 4) + 'OT');
// One game as a full-width row, as on ESPN's scoreboard: the status, both teams with their marks and records, the
// score by period once the game is final (when its records hold the end of every period) and the total, then the venue, the channels and the
// link to the game page.
function gameCard(g) {
  const shown = g.score && !g.result_withheld, final = shown && g.status === 'final', live = g.status === 'in_progress' || g.status === 'final';
  const lose = side => final && g.winner_team_id !== g[side + '_team'].team_id;
  const periods = final && g.line_score ? g.line_score.home.length : 0;
  const sideRow = side => el('tr', {class: lose(side) ? 'loser' : ''}, el('td', {}, teamLine(g[side + '_team'], recordOf(g, side))),
    ...(periods ? g.line_score[side].map(x => el('td', {class: 'num q'}, String(x))) : []), shown ? el('td', {class: 'num pts', 'data-total': side}, String(g.score[side])) : null);
  return el('article', {class: 'card game-row', 'data-game': '', 'data-status': g.status, 'data-hidden': g.result_withheld ? 'true' : 'false'},
    el('div', {class: 'gstatus'}, gameStatus(g)),
    el('table', {class: 'lines', 'data-line-score': periods ? String(periods) : ''},
      periods ? el('thead', {}, el('tr', {}, el('th', {}, ''), ...Array.from({length: periods}, (_, i) => el('th', {class: 'num'}, periodName(i + 1))), el('th', {class: 'num'}, 'T'))) : null,
      el('tbody', {}, sideRow('away'), sideRow('home'))),
    el('div', {class: 'ginfo'}, el('div', {}, el('small', {class: 'muted'}, 'Venue'), el('div', {}, venueLine(g))),
      el('div', {}, el('small', {class: 'muted'}, 'TV'), el('div', {}, g.feeds.map(f => f.channel_name).join(' · ') || 'Not televised'))),
    el('div', {class: 'glinks'}, link(['game', g.game_id], {class: 'btn', 'data-action': 'open-game'}, final ? 'Box score' : live ? 'Game page' : 'Preview')));
}
// The current day, read once per state version: the day of the earliest game that is not final or postponed (a game
// in progress, otherwise the next game), in the account zone. The scoreboard and Where to watch open on it, and the
// scores strip shows it with the day before. One game is all this read needs.
let today = null;
async function currentDay() {
  const next = (await call(T.games, {status: ['in_progress', 'scheduled', 'rescheduled'], limit: 1})).games[0];
  return next ? localDate(next.starts_at) : localDate(new Date().toISOString());
}
// One game in the scores strip. Spoiler mode applies as everywhere: a hidden game shows "Score hidden" and no score,
// period, clock or winner, because the default games.list read withholds them.
function stripGame(g) {
  const shown = g.score && !g.result_withheld;
  const line = side => el('span', {class: 'sline' + (shown && g.status === 'final' && g.winner_team_id !== g[side + '_team'].team_id ? ' loser' : '')},
    el('span', {}, teamMark(g[side + '_team'], 16), g[side + '_team'].abbreviation), shown ? el('b', {}, String(g.score[side])) : null);
  const state = g.result_withheld ? el('span', {class: 'hidden-score'}, 'Score hidden')
    : g.status === 'final' ? (g.period > 4 ? 'Final/' + periodOf(g.period) : 'Final')
    : g.status === 'in_progress' ? el('span', {class: 'lock'}, periodOf(g.period, g.clock))
    : g.status === 'postponed' ? 'Postponed' : tipEl(g.starts_at);
  return link(['game', g.game_id], {class: 'sgame', 'data-strip-game': g.away_team.name + ' at ' + g.home_team.name, 'data-status': g.status,
    'data-strip-hidden': g.result_withheld ? 'true' : 'false'}, el('span', {class: 'sstatus'}, state), line('away'), line('home'));
}
function paintStrip(games) {
  if (!games || !today) return;
  const days = [addDays(today, -1), today].filter(Boolean).map(d => [d, games.filter(g => localDate(g.starts_at) === d)]).filter(([, list]) => list.length);
  strip.replaceChildren(...(days.length ? days.flatMap(([d, list]) => [el('span', {class: 'sday', 'data-scores-day': d}, day(d, {year: false})), ...list.map(stripGame)])
    : [el('span', {class: 'sday'}, 'No games on ' + day(today, {year: false}))]), link(['scores', today], {class: 'sall', 'data-action': 'full-scoreboard'}, 'Full scoreboard ›'));
}
// The right rail of the scoreboard and the standings: the account's favourite teams (current record, next game and
// whether the account's services can show it) and its latest notices. Every value is a default read, so a hidden
// game's result stays withheld here too. `rows` are the current season's standings when the page already has them.
async function rail(rows) {
  if (!rows) rows = (await call(T.league)).standings.teams;
  const byTeam = new Map(rows.map(t => [t.team.team_id, t]));
  // Each favourite team's next game and where to watch it, from one read of the games not final up to a week ahead and
  // one where-to-watch read for that week, whatever the number of favourites; only a team whose next game is further away
  // (the off-season) is read on its own.
  const upcoming = ['in_progress', 'scheduled', 'rescheduled'], weekEnd = addDays(today, 6) || today;
  const [soon, weekWatch, {notices}] = await Promise.all([
    account.favorite_teams.length ? list(T.games, {status: upcoming, to_date: weekEnd}, 'games').then(x => x.items) : [],
    account.favorite_teams.length ? call(T.watch, {from_date: today, to_date: weekEnd}).then(x => new Map(x.games.map(w => [w.game_id, w]))) : new Map(),
    call(T.notices, {limit: 3})]);
  const teams = await Promise.all(account.favorite_teams.map(async team => {
    const plays = g => g.home_team.team_id === team.team_id || g.away_team.team_id === team.team_id;
    const g = soon.find(plays) || (await call(T.games, {team_id: team.team_id, status: upcoming, limit: 1})).games[0];
    const w = g ? weekWatch.get(g.game_id) || (await call(T.watch, {game_id: g.game_id})).games[0] : null;
    return {team, row: byTeam.get(team.team_id), g, w};
  }));
  const teamCard = ({team, row, g, w}) => {
    const home = g && g.home_team.team_id === team.team_id, opp = g && (home ? g.away_team : g.home_team);
    const held = w ? w.available.filter(c => c.services.some(s => s.held)).map(c => c.channel_name) : [];
    return el('article', {class: 'card rail-item', 'data-rail-team': team.name},
      el('div', {class: 'row'}, teamMark(team, 32), el('div', {}, link(['club', team.team_id], {class: 'plink'}, team.name),
        el('div', {class: 'muted', 'data-rail-record': ''}, row ? row.wins + '-' + row.losses + (row.streak ? ' · Streak ' + row.streak : '') : ''))),
      row && row.hidden_games_left_out ? el('small', {class: 'hidden-score', 'data-rail-note': ''}, 'Record leaves out ' + plural(row.hidden_games_left_out, 'game') + ' you have not seen.') : null,
      g ? el('p', {'data-rail-next': ''}, el('span', {class: 'muted'}, g.status === 'in_progress' ? 'Now: ' : 'Next: '), (home ? 'vs ' : '@ ') + opp.name + ' · ',
        g.status === 'in_progress' ? (g.result_withheld ? el('span', {class: 'hidden-score'}, 'Score hidden') : el('span', {class: 'lock'}, periodOf(g.period, g.clock)))
          : [day(localDate(g.starts_at), {year: false}) + ', ', tipEl(g.starts_at)]) : el('p', {class: 'muted'}, 'No game scheduled.'),
      w ? el('p', {class: 'rail-watch', 'data-rail-watch': String(w.watchable_with_held_services)},
        w.watchable_with_held_services ? 'Watch on ' + held.join(', ') : 'None of your services can show it.') : null,
      g ? link(['game', g.game_id], {}, 'Game page and where to watch') : null);
  };
  return el('aside', {class: 'rail', 'data-rail': '', 'aria-label': 'Your teams and notices'},
    el('h3', {}, 'Your teams'), ...(teams.length ? teams.map(teamCard) : [el('p', {class: 'muted'}, 'No favourite teams. ', link(['settings'], {}, 'Choose them in Settings.'))]),
    el('h3', {}, 'Recent notices'), ...(notices.length ? notices.map(n => el('article', {class: 'card rail-item', 'data-rail-notice': n.kind},
      el('div', {class: 'spread'}, el('strong', {}, KIND_LABEL[n.kind] || label(n.kind)), el('small', {class: 'muted'}, timeEl(n.created_at))),
      el('p', {}, noticeText(n.summary)))) : [el('p', {class: 'muted'}, 'No notices yet.')]),
    link(['notices'], {}, 'All notices ›'));
}
// A date from the address that is no calendar day (2026-02-31): the current day, with a sentence saying so.
// A day before the year 1 (0000-06-01): the current day too, with a sentence giving the days a page can show.
const dayNote = asked => !asked || inRange(asked) ? null : addressNote(quoted(asked) + (realDay(asked) ? ' is before ' + day(FIRST_DAY, {dow: false}) + ', the first day Tallyhorn can show'
  : ' is not a calendar day') + ', so this shows ' + day(today) + ', the current day.');
// ‹ and › for the day before and after; at the first or last day a page can show, a disabled button says there is none.
const dayStep = (view, date, n) => {
  const d = addDays(date, n), text = n < 0 ? '‹' : '›', name = n < 0 ? 'Previous day' : 'Next day';
  return d ? link([view, d], {class: 'btn', 'data-action': n < 0 ? 'prev-day' : 'next-day', 'aria-label': name}, text)
    : el('button', {type: 'button', disabled: true, 'data-action': n < 0 ? 'prev-day' : 'next-day', 'aria-label': name, title: n < 0 ? 'Tallyhorn shows no day before ' + day(FIRST_DAY, {dow: false}) : 'Tallyhorn shows no day after ' + day(LAST_DAY, {dow: false})}, text);
};
// The NBA Cup championship counts neither in the standings nor in the playoffs, and Tallyhorn's games do not include it.
// The league calendar does: on its day, Scores and Where to watch say so and link there, so that they agree with it.
const cupFinal = date => softPart(call(T.calendar, {from_date: date, to_date: date, kind: 'cup'}).then(x => ({game: x.dates.find(d => /championship/i.test(d.name))})), () => ({lost: true}));
const cupNote = cup => cup.lost ? unread('The league calendar', {'data-part-missing': 'calendar'}) : !cup.game ? null
  : el('p', {class: 'banner', 'data-cup-final': ''}, 'The NBA Cup championship game is on this day' + (cup.game.place ? ', in ' + cup.game.place : '')
    + '. Tallyhorn does not carry that game or its score, because it does not count in the standings. ', link(['calendar'], {'data-action': 'open-calendar'}, 'League calendar'));
const noGames = (date, cup) => cup.game ? empty('No other games', 'Tallyhorn has no other games on ' + day(date) + '.') : empty('No games', 'No games are scheduled on ' + day(date) + '.');
async function showScores(r) {
  const note = dayNote(r.args[0]), date = r.args[0] && !note ? r.args[0] : today;
  // Each game card shows both teams' records as of that game, from the game read itself. The rail follows the page.
  const [{items: games, total}, cup] = await Promise.all([list(T.games, {date}, 'games'), cupFinal(date)]), side = railLater();
  // The picker takes the days a page can show; a day typed outside them is refused with the page's own sentence.
  const pickBox = el('span', {class: 'inline-error', role: 'alert', 'data-picker-error': ''});
  // A day picked in the calendar opens at once. A day being typed is a valid date after almost every key, so it opens when
  // its year is complete, with Enter, or with Go, which shows beside the field from the first key until then.
  let typing = false, year = Number(date.slice(0, 4));
  const goButton = el('button', {type: 'button', hidden: true, 'data-action': 'open-day', onclick: () => open()}, 'Go');
  const open = () => {
    const v = picker.value;
    if (inRange(v)) return openHash(hashOf('scores', v), 'input[name=date]');
    if (v) return stop('Choose a day from ' + day(FIRST_DAY, {dow: false}) + ' to ' + day(LAST_DAY, {dow: false}) + '.', 'bad_day', pickBox, picker);
    stop('The date is not complete: enter its month, day and year. This page still shows ' + day(date) + '.', 'incomplete_day', pickBox, picker);
  };
  const picker = el('input', {type: 'date', name: 'date', value: date, min: FIRST_DAY, max: LAST_DAY, 'aria-label': 'Choose a date',
    onpointerdown: () => { typing = false; },
    onkeydown: e => {
      if (e.key === 'Enter') { e.preventDefault(); open(); return; }
      if (e.key === ' ' || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown')) { typing = false; return; }   // these open the calendar
      if (/^\d$/.test(e.key) || ['Backspace', 'Delete', 'ArrowUp', 'ArrowDown'].includes(e.key)) { typing = true; goButton.hidden = false; }
    },
    onchange: () => {
      const v = picker.value, was = year;
      year = Number(v.split('-')[0]);
      if (typing ? year >= 1000 && was < 1000 && was > 0 : v) open();
    },
    // A date left incomplete says so, and the page keeps the day it shows.
    onblur: e => { if (!picker.value && e.relatedTarget !== goButton && picker.isConnected) { pickBox.textContent = 'The date is not complete. This page still shows ' + day(date) + '.'; pickBox.dataset.code = 'incomplete_day'; } }});
  return paint(el('div', {class: 'with-rail'}, el('div', {},
    el('h2', {class: 'title'}, 'Scores'), note,
    el('div', {class: 'datebar'}, dayStep('scores', date, -1),
      el('span', {class: 'day', 'data-day': date}, day(date)), dayStep('scores', date, 1), picker, goButton,
      el('span', {class: 'muted'}, 'Times in ' + zoneName(account.time_zone)), pickBox), dayStrip('scores', date), cupNote(cup),
    games.length < total ? showing(1, games.length, total, 'game') : null,
    games.length ? el('div', {class: 'scoreboard'}, ...games.map(g => gameCard(g))) : noGames(date, cup)), side));
}

// ---------- Where to watch for a date: the day's games by start time with their channels (ESPN's Where to Watch) ----------
// An ended or postponed game has no broadcasts to list (watch.options gives `options` ended or postponed): the day's list
// and the game page give the same reason, from this one place.
const NO_BROADCASTS = {ended: 'This game has ended. Where to watch lists live broadcasts only.', postponed: 'This game is postponed; it has no broadcasts until it is rescheduled.'};
async function showWatch(r) {
  const note = dayNote(r.args[0]), date = r.args[0] && !note ? r.args[0] : today;
  // One where-to-watch read for the whole day (the same calendar day in the account's zone), then a single-game read
  // only for a game it did not return.
  const [{items: games, total}, dayWatch, cup] = await Promise.all([list(T.games, {date}, 'games'), call(T.watch, {from_date: date, to_date: date}), cupFinal(date)]);
  const found = new Map(dayWatch.games.map(w => [w.game_id, w]));
  const options = await Promise.all(games.map(g => found.get(g.game_id) || call(T.watch, {game_id: g.game_id}).then(x => x.games[0])));
  const row = (g, w) => el('article', {class: 'card pad', 'data-watch-game': g.away_team.name + ' at ' + g.home_team.name},
    el('div', {class: 'spread'}, el('span', {class: 'row'}, g.status === 'postponed' ? statusBadge('postponed') : tipEl(g.starts_at), teamLine(g.away_team), '@', teamLine(g.home_team)),
      link(['game', g.game_id], {}, 'Game page')),
    w ? el('div', {class: 'row'}, ...w.available.map(c => el('span', {class: 'badge', 'data-held': String(c.services.some(s => s.held))}, c.channel_name + (c.services.some(s => s.held) ? ' · you have it' : ''))),
      ...w.blacked_out.map(c => el('span', {class: 'badge', 'data-status': 'postponed'}, c.channel_name + ' · blacked out'))) : null,
    w ? el('p', {class: 'verdict', 'data-watch-verdict': '', 'data-ok': String(w.watchable_with_held_services)},
      NO_BROADCASTS[w.options] || (w.watchable_with_held_services ? 'Your services can show it.' : 'None of your services can show it.')) : null);
  return paint(el('h2', {class: 'title'}, 'Where to watch'), note,
    el('p', {class: 'muted'}, 'Every game of the day in ' + account.region.name + ', with the channels that carry it and whether your services can show it. Times in ' + zoneName(account.time_zone) + '.'),
    dayStrip('watch', date), cupNote(cup), games.length < total ? showing(1, games.length, total, 'game') : null,
    games.length ? games.map((g, i) => row(g, options[i])) : noGames(date, cup));
}

// ---------- Game page: score, box score and where to watch ----------
const BOX_COLS = [['minutes', 'MIN'], ['points', 'PTS'], ['rebounds', 'REB'], ['assists', 'AST'], ['steals', 'STL'], ['blocks', 'BLK'], ['turnovers', 'TO']];
// One side's box score: each player who played, in the order Tallyhorn recorded the lines, then the team's totals. The
// box score does not record who started, so there is no starters and bench split.
function boxTable(team, side) {
  const shoot = (l, m, a) => l[m] + '-' + l[a];
  return el('section', {class: 'card pad', 'data-box-score': team.name},
    el('h3', {class: 'row'}, teamMark(team, 28), team.name),
    el('div', {class: 'scroll'}, el('table', {class: 'box'},
      el('thead', {}, el('tr', {}, el('th', {class: 'stick'}, 'Player'), ...BOX_COLS.map(([, t]) => el('th', {class: 'num'}, t)), el('th', {class: 'num'}, 'FG'), el('th', {class: 'num'}, '3PT'), el('th', {class: 'num'}, 'FT'))),
      el('tbody', {}, ...side.lines.map(l => el('tr', {'data-box-line': l.name},
        el('td', {class: 'stick'}, link(['player', l.player_id], {class: 'plink'}, l.name), ' ', el('span', {class: 'muted'}, l.positions.join('/'))),
        ...BOX_COLS.map(([k]) => el('td', {class: 'num'}, String(l[k]))), el('td', {class: 'num'}, shoot(l, 'fg_made', 'fg_attempted')),
        el('td', {class: 'num'}, shoot(l, 'three_made', 'three_attempted')), el('td', {class: 'num'}, shoot(l, 'ft_made', 'ft_attempted')))),
        el('tr', {class: 'totals'}, el('th', {class: 'stick'}, 'Team'), ...BOX_COLS.map(([k]) => el('th', {class: 'num'}, String(side.totals[k]))), el('th', {class: 'num'}, shoot(side.totals, 'fg_made', 'fg_attempted')),
          el('th', {class: 'num'}, shoot(side.totals, 'three_made', 'three_attempted')), el('th', {class: 'num'}, shoot(side.totals, 'ft_made', 'ft_attempted')))))));
}
async function watchPanel(g, asked) {
  // A region from the address that is not one of Tallyhorn's: the account's region, with a sentence saying so.
  const {regions} = await call(T.services), regionId = asked && regions.some(x => x.region_id === asked) ? asked : null;
  const watch = await call(T.watch, {game_id: g.game_id, ...(regionId ? {region_id: regionId} : {})});
  const w = watch.games[0], here = watch.region;
  const pick = select('region', regions.map(x => [x.region_id, x.name + (x.region_id === account.region.region_id ? ' (your region)' : '')]), here.region_id, {'aria-label': 'Region'});
  handle(pick, 'change', () => choose('select[name=region]', 'game', g.game_id, pick.value === account.region.region_id ? null : pick.value));
  const services = list => list.map(s => el('span', {class: 'badge', 'data-held': s.held ? 'true' : 'false'}, s.name + (s.held ? ' · you have it' : '')));
  const rows = w ? [
    ...w.available.map(c => el('div', {class: 'watch-row', 'data-channel': c.channel_name},
      el('div', {class: 'spread'}, el('strong', {}, c.channel_name), el('span', {class: 'muted'}, label(c.kind) + (c.feed ? ' · ' + c.feed + ' feed' : ''))),
      el('div', {class: 'row'}, el('span', {class: 'muted'}, c.services.length ? 'On:' : 'No service carries it here.'), ...services(c.services)))),
    ...w.blacked_out.map(c => el('div', {class: 'watch-row', 'data-blacked-out': c.channel_name},
      el('div', {class: 'spread'}, el('strong', {}, c.channel_name), statusBadge('postponed', 'Blacked out')), el('div', {class: 'muted'}, REASON[c.reason] || label(c.reason)))),
    ...w.not_in_region.map(c => el('div', {class: 'watch-row', 'data-not-in-region': c.channel_name},
      el('div', {class: 'spread'}, el('strong', {}, c.channel_name), el('span', {class: 'muted'}, 'Not carried in ' + here.name))))] : [];
  const verdict = !w ? null : el('p', {class: 'verdict', 'data-watch-verdict': '', 'data-ok': String(w.watchable_with_held_services)},
    NO_BROADCASTS[w.options] || (w.watchable_with_held_services ? 'Your services can show this game in ' + here.name + '.' : 'None of your services can show this game in ' + here.name + '.'));
  return el('section', {class: 'card pad', 'data-watch': ''}, el('div', {class: 'spread'}, el('h3', {}, 'Where to watch'), field('Region', pick)),
    asked && !regionId ? addressNote('That region is not one of Tallyhorn\'s, so this shows ' + account.region.name + ', your region.') : null,
    verdict, ...rows, here.region_id !== account.region.region_id ? el('p', {class: 'muted'}, 'Answered for ' + here.name + '; your account stays in ' + account.region.name + '.') : null);
}
// The score by period, as ESPN's game page shows it above the box score.
function lineScore(g) {
  const n = g.line_score.home.length;
  return el('section', {class: 'card pad', 'data-line-score': String(n)}, el('div', {class: 'scroll'}, el('table', {class: 'lines'},
    el('thead', {}, el('tr', {}, el('th', {class: 'stick'}, 'Team'), ...Array.from({length: n}, (_, i) => el('th', {class: 'num'}, periodName(i + 1))), el('th', {class: 'num'}, 'T'))),
    el('tbody', {}, ...['away', 'home'].map(s => el('tr', {'data-line': s}, el('td', {class: 'stick'}, teamLine(g[s + '_team'])), ...g.line_score[s].map(x => el('td', {class: 'num'}, String(x))),
      el('th', {class: 'num'}, String(g.score[s]))))))));
}
async function showGame(r) {
  const id = r.args[0], {game: g} = await byAddress(call(T.game, {game_id: id}));
  // The rail shows the season's standings as of the game: for a final, as they stood at the end of its day in the league's
  // time zone (league.get's time_zone, where a team plays at most once a day), so that the rail agrees with the records
  // beside the teams in any account zone; otherwise as they stand now. The title names that zone ("Standings as of Oct
  // 21, 2025 (ET)"), since in a zone far from it the game's own date, above, can be the next day. A play-in or playoff
  // game's rail shows its regular season's table, as the postseason has no standings of its own.
  const regular = g.season_id.replace(/-post$/, '');
  // Where to watch and the standings beside the game are drawn after the page (see later).
  const watchPart = later(el('section', {class: 'card pad', 'data-watch-pending': ''}, el('h3', {}, 'Where to watch'), el('p', {class: 'muted', 'data-part-loading': ''}, 'Loading where to watch…')),
    () => softPart(watchPanel(g, r.args[1]), () => el('section', {class: 'card pad', 'data-watch': ''}, el('h3', {}, 'Where to watch'), unread('Where to watch', {'data-part-missing': 'watch'}))));
  const standingsPart = g.result_withheld ? null : later(el('section', {class: 'card rail-item', 'data-standings-pending': ''}, el('p', {class: 'muted', 'data-part-loading': ''}, 'Loading the standings…')),
    () => softPart((async () => {
      const leagueZone = g.status === 'final' ? (await call(T.league, {season_id: regular})).league.time_zone : null;
      const asOf = leagueZone ? leagueDay(leagueZone, g.starts_at) : null;
      return railStandings((await records(regular, asOf)).rows, [g.home_team.team_id, g.away_team.team_id], asOf ? 'Standings as of ' + day(asOf, {dow: false}) + ' (' + zoneName(leagueZone, 'shortGeneric') + ')' : 'Standings now');
    })(), () => unread('The standings', {'data-part-missing': 'standings'})));
  const shown = g.score && !g.result_withheld;
  const show = g.result_withheld && can(T.markSeen) ? button('Show result', {class: 'primary', 'data-action': 'show-result'}, () =>
    write(T.markSeen, {id: g.game_id}, {done: 'Marked as seen. The result is shown.'})) : null;
  const side = s => el('div', {class: 'side'}, teamMark(g[s + '_team'], 104), link(['club', g[s + '_team'].team_id], {class: 'plink'}, g[s + '_team'].name), recordOf(g, s),
    shown ? el('span', {class: 'big', 'data-points': s}, String(g.score[s])) : null);
  // Tallyhorn keeps box scores for the 2026–27 season only; earlier seasons have the final score alone.
  const noBox = g.result_withheld ? 'Hidden by spoiler mode.' : g.status !== 'final' ? 'The box score appears when the game is final.'
    : 'Tallyhorn keeps box scores for the 2026–27 season only; games from earlier seasons have the final score.';
  const info = el('section', {class: 'card rail-item', 'data-game-info': ''}, el('strong', {}, 'Game information'),
    el('p', {}, day(localDate(g.starts_at)) + ', ', tipEl(g.starts_at)), el('p', {}, g.venue.name + ', ' + g.venue.city),
    atHomeArena(g) ? el('img', {src: '/img/clubs/' + encodeURIComponent(g.home_team.team_id) + '.jpg', alt: g.venue.name + ', home arena of the ' + g.home_team.name,
      class: 'venue-photo', 'data-venue-photo': '', decoding: 'async', loading: 'lazy'})
      : el('p', {class: 'muted', 'data-other-arena': ''}, 'Not the home arena of the ' + g.home_team.name + '.'),
    el('p', {class: 'muted'}, 'TV: ' + (g.feeds.map(f => f.channel_name).join(' · ') || 'not televised')));
  return titled(g.away_team.name + ' at ' + g.home_team.name + ', ' + day(localDate(g.starts_at), {dow: false}), paint(crumbs({text: 'Scores', path: ['scores', localDate(g.starts_at)]}, {text: g.away_team.name + ' at ' + g.home_team.name}),
    el('section', {class: 'card hero', 'data-game-hero': '', 'data-status': g.status},
      side('away'), el('div', {class: 'mid'}, gameStatus(g), el('div', {class: 'muted'}, day(localDate(g.starts_at))), el('div', {class: 'muted'}, g.venue.name + ', ' + g.venue.city), show),
      side('home')),
    g.result_withheld ? el('p', {class: 'banner', 'data-spoiler-note': ''}, 'Spoiler mode is on for a team in this game, and you have not seen it. The score and box score stay hidden, and the records leave this game out, until you choose Show result.') : null,
    el('div', {class: 'with-rail'},
      el('div', {class: 'stack'}, shown && g.status === 'final' && g.line_score ? lineScore(g) : null,
        shown && g.box_score ? el('div', {class: 'boxes stack'}, boxTable(g.away_team, g.box_score.away), boxTable(g.home_team, g.box_score.home))
          : el('section', {class: 'card pad', 'data-no-box': ''}, el('h3', {}, 'Box score'), el('p', {class: 'muted'}, noBox))),
      el('aside', {class: 'rail', 'aria-label': 'Where to watch and game information'}, watchPart, info, standingsPart))));
}

// ---------- Standings, team and player pages ----------
// Points for and against, their difference and the last ten games, from the season's final games as the default read
// gives them: a hidden game has no score there, so it is left out, as it is from the standings' records.
function pointsTable(games) {
  const by = new Map(), of = id => by.get(id) || by.set(id, {n: 0, pf: 0, pa: 0, results: []}).get(id);
  for (const g of games) {
    if (g.status !== 'final' || !g.score || g.result_withheld) continue;
    for (const side of ['home', 'away']) {
      const t = of(g[side + '_team'].team_id), other = side === 'home' ? 'away' : 'home';
      t.n++; t.pf += g.score[side]; t.pa += g.score[other]; t.results.push(g.winner_team_id === g[side + '_team'].team_id ? 'W' : 'L');
    }
  }
  return by;
}
const perGame = (sum, n) => (n ? (Math.round(sum / n * 10) / 10).toFixed(1) : '–');
const signed = (a, b, n) => { if (!n) return '–'; const d = Math.round((a - b) / n * 10) / 10; return (d > 0 ? '+' : '') + d.toFixed(1); };
const lastTen = t => { if (!t || !t.results.length) return '–'; const x = t.results.slice(-10); return x.filter(r => r === 'W').length + '-' + x.filter(r => r === 'L').length; };
// Standings columns that sort, as on ESPN: the key in the route (#/standings/<season>/<column>), the header, and the
// value to sort by with its direction (best first). The default order is the league's rank.
const STANDING_SORTS = {team: ['Team', t => t.team.name, 1], w: ['W', t => t.wins, -1], l: ['L', t => t.losses, 1], pct: ['Pct', t => t.win_pct, -1],
  gb: ['GB', t => t.games_behind || 0, 1], ppg: ['PPG', (t, p) => (p && p.n ? p.pf / p.n : -1), -1], opp: ['Opp PPG', (t, p) => (p && p.n ? p.pa / p.n : 1e9), 1],
  diff: ['Diff', (t, p) => (p && p.n ? (p.pf - p.pa) / p.n : -1e9), -1], l10: ['L10', (t, p) => (p ? p.results.slice(-10).filter(x => x === 'W').length : -1), -1]};
async function showStandings(r) {
  const sortOk = !r.args[1] || Object.prototype.hasOwnProperty.call(STANDING_SORTS, r.args[1]);
  // Only a season named in the address is Not found when Tallyhorn refuses it; #/standings names none, so a refused read
  // there is the page's own failure, with the page's sentence.
  const {league, standings} = await (r.args[0] ? byAddress(call(T.league, {season_id: r.args[0]})) : call(T.league, {}));
  const [{games, cut, lost}, side] = await Promise.all([softPart(list(T.games, {season_id: standings.season_id, status: ['final']}, 'games').then(x => ({games: x.items, cut: x.items.length < x.total})), () => ({games: [], cut: false, lost: true})),
    railLater(r.args[0] ? null : standings.teams)]);
  const points = pointsTable(games), sortKey = sortOk ? r.args[1] || null : null;
  const rows = [...standings.teams];
  if (sortKey) {
    const [, value, dir] = STANDING_SORTS[sortKey], v = t => value(t, points.get(t.team.team_id));
    rows.sort((a, b) => (typeof v(a) === 'string' ? v(a).localeCompare(v(b)) : (v(a) - v(b))) * dir || a.rank - b.rank);
  }
  const left = standings.teams.reduce((n, t) => n + (t.hidden_games_left_out || 0), 0);
  const cell = (col, text) => el('td', {class: 'num', 'data-col': col}, text);
  const head = (key, text, num) => {
    if (key === 'rank') return el('th', {}, link(['standings', standings.season_id], {class: 'sort', 'data-sort': 'rank', 'aria-label': 'Sort by rank'}, '#'));
    if (!STANDING_SORTS[key]) return el('th', {class: num ? 'num' : ''}, text);
    const on = sortKey === key;
    return el('th', {class: num ? 'num' : '', 'aria-sort': on ? (STANDING_SORTS[key][2] < 0 ? 'descending' : 'ascending') : 'none'},
      link(['standings', standings.season_id, key], {class: 'sort', 'data-sort': key, 'aria-current': on ? 'true' : false, title: 'Sort by ' + text}, text + (on ? ' ▾' : '')));
  };
  return paint(el('div', {class: 'with-rail'}, el('div', {},
    el('h2', {class: 'title'}, league.name + ' standings'),
    el('div', {class: 'tabs'}, ...league.seasons.map(s => link(['standings', s.season_id], {'aria-current': s.season_id === standings.season_id ? 'page' : false}, s.name))),
    sortOk ? null : addressNote('The standings have no such column to sort by, so they are in the league\'s order.'),
    lost ? unread('Points per game, their difference and the last ten', {'data-part-missing': 'points'}) : null,
    left ? el('p', {class: 'banner', 'data-spoiler-note': ''}, 'Records leave out games you have not seen (spoiler mode).') : null,
    cut ? el('p', {class: 'muted', 'data-showing': ''}, 'PPG, Opp PPG, Diff and L10 count the season’s first ' + games.length + ' final games.') : null,
    el('div', {class: 'card scroll', 'data-standings': ''}, el('table', {},
      el('thead', {}, el('tr', {}, head('rank'), head('team', 'Team'), ...[['w', 'W'], ['l', 'L'], ['pct', 'Pct'], ['gb', 'GB'], ['home', 'Home'], ['away', 'Away'], ['ppg', 'PPG'], ['opp', 'Opp PPG'],
        ['diff', 'Diff'], ['streak', 'Streak'], ['l10', 'L10']].map(([k, x]) => head(k, x, true)))),
      el('tbody', {}, ...rows.map(t => { const p = points.get(t.team.team_id), n = p ? p.n : 0;
        return el('tr', {'data-team-row': t.team.name}, el('td', {}, String(t.rank)), el('td', {class: 'team-cell'}, el('span', {class: 'teamline'}, teamMark(t.team, 24),
            link(['club', t.team.team_id], {'aria-label': t.team.name}, el('span', {class: 'tname'}, t.team.name), el('span', {class: 'tabbr'}, t.team.abbreviation)))),
          cell('w', String(t.wins)), cell('l', String(t.losses)), cell('pct', pct(t.win_pct)), cell('gb', t.games_behind ? String(t.games_behind) : '–'),
          cell('home', t.home_wins + '-' + t.home_losses), cell('away', t.away_wins + '-' + t.away_losses),
          cell('ppg', perGame(p ? p.pf : 0, n)), cell('opp', perGame(p ? p.pa : 0, n)), cell('diff', signed(p ? p.pf : 0, p ? p.pa : 0, n)),
          cell('streak', t.streak || '–'), cell('l10', lastTen(p))); }))))), side));
}
function scheduleRow(g, teamId, running) {
  const home = g.home_team.team_id === teamId, opp = home ? g.away_team : g.home_team, shown = g.score && !g.result_withheld;
  const res = shown && g.status === 'final' ? (g.winner_team_id === teamId ? 'W ' : 'L ') + (home ? g.score.home + '-' + g.score.away : g.score.away + '-' + g.score.home) : null;
  return el('tr', {'data-schedule-game': '', 'data-status': g.status}, el('td', {}, day(localDate(g.starts_at), {year: false})),
    el('td', {class: 'stick'}, el('span', {class: 'teamline'}, home ? 'vs' : '@', teamMark(opp, 20), link(['club', opp.team_id], {}, opp.name))),
    el('td', {}, res ? link(['game', g.game_id], {}, res) : g.result_withheld ? link(['game', g.game_id], {class: 'hidden-score', 'data-score-hidden': ''}, 'Score hidden') : g.status === 'postponed' ? statusBadge('postponed') : link(['game', g.game_id], {}, tipEl(g.starts_at))),
    el('td', {class: 'num'}, running || ''), tvCell(g.feeds.map(f => f.channel_name)));
}
// The TV column on one line, as on ESPN's schedule: the first channel and "+N" for the others; all of them on hover
// and on the game page's Where to watch.
const tvCell = names => el('td', {class: 'hide-sm', 'data-tv': names.length, ...(names.length > 1 ? {title: names.join(' · ')} : {})},
  names[0] || '', names.length > 1 ? el('span', {class: 'muted'}, ' +' + (names.length - 1)) : null);
async function showClub(r) {
  const {team} = await byAddress(call(T.team, {team_id: r.args[0]})), rec = team.record;
  const upcoming = team.schedule.filter(g => !['final'].includes(g.status)), played = team.schedule.filter(g => g.status === 'final');
  // The record after each game, as ESPN's schedule shows it; games hidden by spoiler mode do not count.
  const running = new Map();
  let w = 0, l = 0;
  for (const g of played) if (g.score && !g.result_withheld) { g.winner_team_id === team.team_id ? w++ : l++; running.set(g.game_id, w + '-' + l); }
  // The team's injured players with their latest reports, from one players.search read.
  const injured = team.players.filter(p => p.injury_status !== 'active');
  const [reports, leagueRead] = await Promise.all([injured.length ? softPart(list(T.search, {team_id: team.team_id}, 'players').then(x => x.items.filter(p => p.injury_status !== 'active')), () => null) : [],
    softPart(call(T.league), () => null)]);
  const part = (text, n) => el('tr', {class: 'part'}, el('th', {colspan: '5'}, text + ' (' + n + ')'));
  return titled(team.name, paint(crumbs({text: 'Standings', path: ['standings']}, {text: team.name}),
    el('section', {class: 'card pad row', 'data-team-header': ''}, teamMark(team, 104), el('div', {}, el('h2', {class: 'title'}, team.name),
      el('div', {class: 'muted'}, rec.wins + '-' + rec.losses + ' · ' + (rec.streak ? 'Streak ' + rec.streak + ' · ' : '') + team.venue.name + ', ' + team.venue.city + ' · ' + team.regional_channel.name),
      rec.hidden_games_left_out ? el('div', {class: 'hidden-score', 'data-spoiler-note': ''}, 'Record leaves out ' + plural(rec.hidden_games_left_out, 'game') + ' you have not seen.') : null)),
    el('div', {class: 'with-rail'},
      el('div', {}, el('h3', {}, 'Schedule'), el('div', {class: 'card scroll'}, el('table', {'data-team-schedule': '', class: 'sched'},
        el('thead', {}, el('tr', {}, el('th', {}, 'Date'), el('th', {class: 'stick'}, 'Opponent'), el('th', {}, 'Result / Time'), el('th', {class: 'num'}, 'W-L'), el('th', {class: 'hide-sm'}, 'TV'))),
        el('tbody', {}, played.length ? part('Results', played.length) : null, ...played.map(g => scheduleRow(g, team.team_id, running.get(g.game_id))),
          upcoming.length ? part('Upcoming', upcoming.length) : null, ...upcoming.map(g => scheduleRow(g, team.team_id, null))))),
        el('h3', {}, 'Roster'), el('div', {class: 'card scroll', 'data-roster': ''}, el('table', {},
          el('thead', {}, el('tr', {}, el('th', {class: 'stick'}, 'Player'), el('th', {class: 'num'}, 'No.'), el('th', {}, 'Pos'), el('th', {}, 'Status'))),
          el('tbody', {}, ...team.players.map(p => el('tr', {'data-roster-player': p.name}, el('td', {class: 'stick'}, el('span', {class: 'teamline'}, avatar(p, 32), playerLink(p))),
            el('td', {class: 'num'}, String(p.jersey_number)), el('td', {}, p.positions.join('/')), el('td', {}, injury(p.injury_status) || el('span', {class: 'muted'}, 'Active')))))))),
      el('aside', {class: 'rail', 'aria-label': 'Injuries and standings'},
        el('section', {class: 'card rail-item', 'data-team-injuries': ''}, el('strong', {}, 'Injuries'), !reports ? unread('The injury reports') : reports.length ? reports.map(p => el('div', {class: 'notice'},
          el('div', {class: 'row'}, avatar(p, 32), playerLink(p), el('span', {class: 'muted'}, p.positions.join('/')), statusBadge(p.injury.status)),
          el('p', {}, p.injury.note || ''), el('small', {}, 'Updated ', timeEl(p.injury.updated_at), p.injury.expected_return ? ' · expected back ' + day(p.injury.expected_return) : '')))
          : el('p', {class: 'muted'}, 'No injuries reported.')),
        leagueRead ? railStandings(leagueRead.standings.teams, [team.team_id]) : unread('The standings', {'data-part-missing': 'standings'})))));
}
async function showPlayer(r) {
  const {player: p} = await byAddress(call(T.player, {player_id: r.args[0]})), s = p.season, shoot = (l, m, a) => l[m] + '-' + l[a];
  // An account in no fantasy league reads no fantasy status (null) and no fantasy points: the page has no fantasy line
  // and no FPTS columns, as its header has no fantasy sections.
  const f = p.fantasy, fant = !f ? null : f.status === 'rostered' ? 'On ' + f.fantasy_team_name : f.status === 'waivers' ? 'On waivers until ' + when(f.waiver_run_at) : 'Free agent';
  const fpts = list => (f ? list : list.slice(0, -1));
  return titled(p.name, paint(crumbs({text: p.team.name, path: ['club', p.team.team_id]}, {text: p.name}),
    el('section', {class: 'card pad row', 'data-player-header': ''}, teamMark(p.team, 150),
      el('div', {}, el('div', {class: 'row'}, avatar(p, 30), el('h2', {class: 'title'}, p.name)), el('div', {class: 'muted'}, '#' + p.jersey_number + ' · ' + p.positions.join('/') + ' · ', link(['club', p.team.team_id], {}, p.team.name)),
        el('div', {class: 'row'}, statusBadge(p.injury_status), fant ? el('span', {class: 'muted', 'data-player-fantasy': ''}, fant) : null))),
    el('div', {class: 'cols'},
      el('div', {}, el('h3', {}, 'Season averages'), el('div', {class: 'card scroll', 'data-season': ''}, el('table', {},
        el('thead', {}, el('tr', {}, ...fpts(['GP', 'MIN', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'TO', '3PM', 'FPTS']).map(t => el('th', {class: 'num'}, t)))),
        el('tbody', {}, el('tr', {}, ...fpts([s.games_played, avg(s.minutes), avg(s.points), avg(s.rebounds), avg(s.assists), avg(s.steals), avg(s.blocks), avg(s.turnovers), avg(s.three_made), avg(s.fantasy_points)])
          .map(x => el('td', {class: 'num'}, String(x))))))),
        s.hidden_games_left_out ? el('p', {class: 'hidden-score', 'data-spoiler-note': ''}, 'Leaves out ' + plural(s.hidden_games_left_out, 'game') + ' you have not seen.') : null,
        s.games_played === 0 ? el('p', {class: 'muted', 'data-no-averages': ''}, 'No games with a box score in this season yet: Tallyhorn keeps box scores for the 2026–27 season only.') : null,
        el('h3', {}, 'Game log'), el('div', {class: 'card scroll'}, el('table', {'data-game-log': ''},
          el('thead', {}, el('tr', {}, ...fpts(['Date', 'Opp', 'MIN', 'FG', '3PT', 'FT', 'REB', 'AST', 'BLK', 'STL', 'TO', 'PTS', 'FPTS']).map((t, i) => el('th', {class: i > 1 ? 'num' : i ? '' : 'stick'}, t)))),
          el('tbody', {}, ...[...p.game_log].reverse().map(l => el('tr', {}, el('td', {class: 'stick'}, link(['game', l.game_id], {}, day(localDate(l.starts_at), {year: false}))),
            el('td', {}, el('span', {class: 'teamline', 'data-opponent': l.opponent.abbreviation}, (l.home ? 'vs ' : '@ '), teamMark(l.opponent, 22), l.opponent.abbreviation)),
            ...(l.hidden ? [el('td', {class: 'hidden-score', colspan: f ? '11' : '10', 'data-score-hidden': ''}, 'Hidden by spoiler mode')]
              : fpts([l.line.minutes, shoot(l.line, 'fg_made', 'fg_attempted'), shoot(l.line, 'three_made', 'three_attempted'), shoot(l.line, 'ft_made', 'ft_attempted'),
                l.line.rebounds, l.line.assists, l.line.blocks, l.line.steals, l.line.turnovers, l.line.points, avg(l.fantasy_points)]).map(x => el('td', {class: 'num'}, String(x)))))))))),
      el('div', {}, el('h3', {}, 'Injury report'), el('div', {class: 'card pad', 'data-injury': ''},
        // A player with no injury update has an active status and no update time: there is no report to show.
        p.injury && p.injury.updated_at ? [el('p', {}, statusBadge(p.injury.status), ' ', p.injury.note || ''), p.injury.expected_return ? el('p', {class: 'muted'}, 'Expected back ' + day(p.injury.expected_return)) : null,
          el('p', {class: 'muted'}, 'Updated ', timeEl(p.injury.updated_at))] : el('p', {class: 'muted'}, 'No injury reported.'),
        // Every earlier update, newest first (the latest is the report above).
        ...p.injury_history.slice(0, -1).reverse().map(u => el('p', {class: 'muted', 'data-injury-update': ''}, timeEl(u.at), ' · ', label(u.status), u.note ? ': ' + u.note : '')))))));
}

// ---------- Injuries: the league's current injury report, by team (ESPN's NBA injuries page) ----------
// Every player listed questionable, doubtful or out, with his latest report, grouped by team: players.search reads
// every player's status and latest injury update in one call.
const INJURY_ORDER = {out: 0, doubtful: 1, questionable: 2};
async function showInjuries() {
  const [{items, total}, side] = await Promise.all([list(T.search, {}, 'players'), railLater()]);
  const reports = items.filter(p => p.injury_status !== 'active');
  const byTeam = new Map();
  for (const p of reports) (byTeam.get(p.team.team_id) || byTeam.set(p.team.team_id, {team: p.team, players: []}).get(p.team.team_id)).players.push(p);
  const teams = [...byTeam.values()].sort((a, b) => a.team.name.localeCompare(b.team.name));
  return paint(el('div', {class: 'with-rail'}, el('div', {},
    el('h2', {class: 'title'}, 'Injuries'),
    items.length < total ? el('p', {class: 'muted', 'data-showing': ''}, 'This report covers the first ' + items.length + ' of ' + plural(total, 'player') + '.') : null,
    el('p', {class: 'muted'}, 'Every player listed questionable, doubtful or out, by team, with the latest report. ' + plural(reports.length, 'player') + ' on ' + plural(teams.length, 'team') + '.'),
    teams.length ? el('div', {class: 'stack'}, ...teams.map(({team, players}) => el('section', {class: 'card pad', 'data-injury-team': team.name},
      el('h3', {class: 'row'}, teamMark(team, 32), link(['club', team.team_id], {class: 'plink'}, team.name)),
      el('div', {class: 'scroll'}, el('table', {},
        el('thead', {}, el('tr', {}, ...['Name', 'Pos', 'Est. return', 'Status', 'Comment', 'Updated'].map((x, i) => el('th', {class: i ? '' : 'stick'}, x)))),
        el('tbody', {}, ...players.sort((a, b) => INJURY_ORDER[a.injury.status] - INJURY_ORDER[b.injury.status] || a.name.localeCompare(b.name)).map(p => el('tr', {'data-injury-player': p.name},
          el('td', {class: 'stick'}, el('span', {class: 'teamline'}, avatar(p, 32), playerLink(p))), el('td', {}, p.positions.join('/')),
          el('td', {}, p.injury.expected_return ? day(p.injury.expected_return, {year: false}) : '–'), el('td', {}, statusBadge(p.injury.status)),
          el('td', {class: 'note'}, p.injury.note || ''), el('td', {}, timeEl(p.injury.updated_at))))))))))
      : empty('No injuries', 'No player is listed questionable, doubtful or out.', {'data-no-injuries': ''})), side));
}

// ---------- League calendar: dated league events by month, each with the page it comes from ----------
const DATE_KINDS = {draft_lottery: 'Draft lottery', draft: 'Draft', free_agency: 'Free agency', summer_league: 'Summer League', schedule_release: 'Schedule',
  hall_of_fame: 'Hall of Fame', media_day: 'Media day', training_camp: 'Training camp', preseason: 'Preseason', opening_night: 'Opening night', cup: 'NBA Cup',
  trade_deadline: 'Trade deadline', all_star: 'All-Star', play_in: 'Play-in', playoffs: 'Playoffs', finals: 'Finals'};
async function showCalendar() {
  const [{items: dates, total}, side] = await Promise.all([list(T.calendar, {}, 'dates'), railLater()]);
  const months = new Map();
  for (const d of dates) (months.get(d.date.slice(0, 7)) || months.set(d.date.slice(0, 7), []).get(d.date.slice(0, 7))).push(d);
  const monthName = ym => new Intl.DateTimeFormat('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(ym + '-01T12:00:00Z'));
  return paint(el('div', {class: 'with-rail'}, el('div', {},
    el('h2', {class: 'title'}, 'League calendar'),
    el('p', {class: 'muted'}, 'Dated league events between the seasons and through them: the draft, free agency, the Summer League, training camps, the NBA Cup and the playoffs. ' + plural(total, 'event') + ', each with the public page it comes from.'),
    dates.length ? el('div', {class: 'stack'}, ...[...months].map(([ym, list]) => el('section', {class: 'card pad', 'data-calendar-month': ym},
      el('h3', {}, monthName(ym)),
      el('div', {class: 'scroll'}, el('table', {},
        el('thead', {}, el('tr', {}, ...['Date', 'Event', 'Kind', 'Place', 'Source'].map(x => el('th', {class: x === 'Event' ? 'stick' : ''}, x)))),
        el('tbody', {}, ...list.map(d => el('tr', {'data-calendar-date': d.date_id},
          el('td', {}, day(d.date, {year: false})), el('td', {class: 'stick'}, d.name), el('td', {}, el('span', {class: 'badge'}, DATE_KINDS[d.kind] || d.kind)),
          el('td', {}, d.place || '–'), el('td', {}, el('a', {href: d.source_url, target: '_blank', rel: 'noopener noreferrer', 'data-action': 'calendar-source'},
            new URL(d.source_url).hostname.replace(/^www\./, '') + ' ↗'))))))))))
      : empty('No events', 'The league calendar is empty.')), side));
}

// ---------- Settings: region, services, time zone, favourites and spoiler mode ----------
const ZONES = ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'Europe/Lisbon', 'Europe/London', 'Europe/Berlin', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney'];
// The favourite players of the Settings form: a box for every player, of which the page shows the favourites and the ones
// ticked, or, while words are typed in the box above them, the players whose names match (by the start of each word, as
// players.search matches). Each is a field of the form, so a tick not saved yet is kept as the form's other choices are. A
// favourite the read does not hold is listed all the same, so Save never drops one the page did not show.
const FAVORITE_PLAYERS_MAX = 100;   // the most account.update takes
const wordsOf = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
function favoritePlayers(read) {
  const was = account.favorite_players.map(p => p.player_id), about = new Map(read.map(p => [p.player_id, p]));
  const rows = [...account.favorite_players, ...read.filter(p => !was.includes(p.player_id))].map(p => {
    const more = about.get(p.player_id), input = el('input', {type: 'checkbox', name: 'favorite_player', value: p.player_id, 'aria-label': p.name, checked: was.includes(p.player_id)});
    return {input, words: wordsOf(p.name), node: el('div', {class: 'pick-row', 'data-favorite-player': p.name}, el('label', {}, input, avatar(p, 22), el('span', {}, p.name, more ? el('small', {class: 'muted'}, ' ' + more.positions.join('/') + ' · ' + more.team.abbreviation) : null)),
      was.includes(p.player_id) ? link(['player', p.player_id], {'aria-label': 'Player page of ' + p.name}, 'Player page') : null)};
  });
  const find = el('input', {type: 'search', name: 'favorite_find', value: '', maxlength: String(QUERY_MAX), placeholder: 'Type a name to add a player', 'aria-label': 'Find a player to add to your favourites'});
  const said = el('p', {class: 'muted', role: 'status', 'data-favorite-count': ''}), box = el('div', {class: 'checks', 'data-favorite-players': ''}, ...rows.map(x => x.node));
  const chosen = () => rows.filter(x => x.input.checked).map(x => x.input.value);
  const sync = () => {
    const words = wordsOf(find.value), typed = !!find.value.trim();
    let shown = 0;
    for (const x of rows) {
      const on = typed ? words.length > 0 && words.every(q => x.words.some(w => w.startsWith(q))) : x.input.checked || was.includes(x.input.value);
      x.node.classList.toggle('off', !on);
      if (on) shown++;
    }
    const n = chosen().length;
    said.textContent = (typed ? (shown ? plural(shown, 'player') + (shown === 1 ? ' matches' : ' match') : 'No player matches') + ' ' + quoted(find.value.trim()) + '. ' : '') + (n ? plural(n, 'player') + ' ticked.' : 'No player ticked.');
  };
  const node = el('div', {}, find, said, box);
  for (const type of ['input', 'change']) handle(node, type, sync);
  sync();
  return {node, chosen};
}
async function showSettings() {
  // The services and regions are the page's own read; the teams for the favourites come from league.get, a part of the
  // page: when it cannot be read, the rest stands, the favourites say so in place, and Save leaves them as they are.
  // The players to choose favourites from come from players.search, a part of the page in the same way.
  const ro = !can(T.updateAccount);
  const [{services, regions}, teamsRead, playersRead] = await Promise.all([call(T.services), softPart(call(T.league).then(x => x.standings.teams.map(t => t.team).sort((a, b) => a.name.localeCompare(b.name))), () => null),
    ro ? null : softPart(list(T.search, {}, 'players').then(x => x.items), () => null)]);
  const teams = teamsRead || [], box = errorBox();
  const region = select('region_id', regions.map(x => [x.region_id, x.name]), account.region.region_id, {disabled: ro});
  const zone = select('time_zone', [...new Set([account.time_zone, ...ZONES])].map(z => [z, zoneName(z)]), account.time_zone, {disabled: ro});
  const held = new Set(account.services.map(s => s.service_id)), favs = new Set(account.favorite_teams.map(t => t.team_id));
  const serviceBoxes = services.map(s => el('label', {}, el('input', {type: 'checkbox', name: 'service', value: s.service_id, 'aria-label': s.name, checked: held.has(s.service_id) || false, disabled: ro}), s.name));
  const teamBoxes = teams.map(t => el('label', {}, el('input', {type: 'checkbox', name: 'favorite_team', value: t.team_id, 'aria-label': t.name, checked: favs.has(t.team_id) || false, disabled: ro}), teamMark(t, 18), t.name));
  const players = ro || !playersRead ? null : favoritePlayers(playersRead);
  // Save sends the fields that differ from what the page was drawn with, never the drawn value of another (all of them when
  // none differs, so Save still answers).
  const ticked = boxes => boxes.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value), same = (ids, was) => ids.length === was.size && ids.every(id => was.has(id));
  const drawn = account;
  const save = () => {
    const all = {region_id: region.value, time_zone: zone.value, service_ids: ticked(serviceBoxes), ...(teamsRead ? {favorite_team_ids: ticked(teamBoxes)} : {}), ...(players ? {favorite_player_ids: players.chosen()} : {})};
    if (players && all.favorite_player_ids.length > FAVORITE_PLAYERS_MAX) return stop('You can have at most ' + FAVORITE_PLAYERS_MAX + ' favourite players. Untick ' + plural(all.favorite_player_ids.length - FAVORITE_PLAYERS_MAX, 'player') + ' first.', 'too_many_players', box);
    const unchanged = {region_id: region.value === drawn.region.region_id, time_zone: zone.value === drawn.time_zone, service_ids: same(all.service_ids, held), favorite_team_ids: same(all.favorite_team_ids || [], favs),
      favorite_player_ids: same(all.favorite_player_ids || [], new Set(drawn.favorite_players.map(p => p.player_id)))};
    const patch = Object.fromEntries(Object.entries(all).filter(([k]) => !unchanged[k]));
    return write(T.updateAccount, {id: drawn.account_id, patch: Object.keys(patch).length ? patch : all}, {done: 'Settings saved.', box});
  };
  const spoilerTeams = [...new Map([...account.favorite_teams.map(t => [t.team_id, t]), ...account.spoilers.map(s => [s.team.team_id, s.team])]).values()];
  return paint(el('h2', {class: 'title'}, 'Settings'), readOnlyNote(),
    el('div', {class: 'cols'},
      el('section', {class: 'card pad', 'data-settings': '', 'data-saved-fields': '', 'data-draft': 'settings', 'data-key': 'settings'},
        el('div', {class: 'form-row'}, field('Region', region), field('Time zone', zone)),
        el('h3', {}, 'Services you have'), el('div', {class: 'checks', 'data-services': ''}, ...serviceBoxes),
        el('h3', {}, 'Favourite teams'), teamsRead ? el('div', {class: 'checks', 'data-favorites': ''}, ...teamBoxes)
          : unread('The list of teams for your favourites', {'data-part-missing': 'favorite-teams'}),
        el('h3', {}, 'Favourite players'), ro || playersRead ? null : unread('The list of players for your favourites', {'data-part-missing': 'favorite-players'}),
        players ? players.node : account.favorite_players.length ? el('div', {}, ...account.favorite_players.map(p => el('div', {class: 'row'}, avatar(p, 22), playerLink(p))))
          : el('p', {class: 'muted'}, 'None.'),
        can(T.updateAccount) ? el('p', {}, button('Save settings', {class: 'primary', 'data-action': 'save-settings'}, save)) : null, box),
      el('section', {class: 'card pad', 'data-spoilers': ''}, el('h3', {}, 'Spoiler mode'),
        el('p', {class: 'muted'}, 'With spoiler mode on, a team’s scores, results, records and fantasy points from games you have not seen stay hidden everywhere, until you choose Show result on the game.'),
        ...spoilerTeams.map(t => {
          const s = account.spoilers.find(x => x.team.team_id === t.team_id), on = !!s?.enabled;
          return el('div', {class: 'switch', 'data-spoiler-team': t.name, 'data-on': String(on), 'data-key': t.team_id},
            el('span', {class: 'teamline'}, teamMark(t, 22), el('span', {}, el('strong', {}, t.name), el('br'), el('small', {class: 'muted'}, on ? 'Hiding scores since ' + when(s.since) : 'Scores shown'))),
            can(T.spoilers) ? button(on ? 'Turn off' : 'Turn on', {'data-action': 'toggle-spoiler'}, () => write(T.spoilers, {id: t.team_id, patch: {enabled: !on}},
              {done: 'Spoiler mode ' + (on ? 'off' : 'on') + ' for the ' + t.name + '.'})) : statusBadge(on ? 'active' : 'cancelled', on ? 'On' : 'Off'));
        }))));
}

// ---------- Alerts: score alert rules ----------
const ALERT_KINDS = [['game_start', 'Game start'], ['close_game', 'Close game'], ['game_final', 'Final score']];
async function showAlerts(r) {
  // The alerts are the page's own read; the teams for the forms come from league.get, a part of the page: when it cannot
  // be read, the list stands and the forms say so in their place.
  const [{alerts}, teamsRead] = await Promise.all([call(T.alerts), softPart(call(T.league).then(x => x.standings.teams.map(t => t.team).sort((a, b) => a.name.localeCompare(b.name))), () => null)]);
  const teams = teamsRead || [], formsMissing = () => unread('The teams for this form', {'data-part-missing': 'alert-teams'});
  const editing = r.args[0];
  // #/alerts/<alert> for an alert that does not exist is Not found, also when it was deleted elsewhere while its panel
  // was open (a redraw, Refresh, or a Save refused as stale then reading again): the record the address names is gone.
  for (const name of [...drafts.keys()]) {
    const id = name.startsWith('alert:') && name !== 'alert:new' ? name.slice(6) : null;
    if (id && !alerts.some(a => a.alert_id === id)) { drafts.delete(name); goneAlerts.set(id, id === editing); if (draftsLeft?.form === name) draftsLeft = null; }
  }
  if (editing && !alerts.some(a => a.alert_id === editing)) throw notFound(goneAlerts.has(editing) ? 'This alert was deleted elsewhere, and what you had changed in it is gone with it.' : 'There is no such alert.', true);
  // #/alerts/<alert> opens that alert's edit panel under its Edit button (aria-expanded). Edit again, Cancel, Escape and
  // Save close it, and the focus goes back to Edit; opening it puts the focus on its first field.
  const editOf = id => '[data-key="' + id + '"] [data-action=edit-alert]';
  const close = (a, keepStatus = false) => { focusNext = editOf(a.alert_id); return navigate(['alerts'], {keepStatus}); };
  if (editing && root.dataset.rendered !== location.hash) focusNext = '#alert-edit-form select[name=kind]';
  const form = (rule, onSave, okText) => {
    const kind = select('kind', ALERT_KINDS, rule?.kind || 'game_final'), team = select('team_id', teams.map(t => [t.team_id, t.name]), rule?.team.team_id || account.favorite_teams[0]?.team_id);
    const margin = el('input', {type: 'number', name: 'margin', min: '1', max: '30', value: rule?.margin ?? 5, 'aria-label': 'Margin in points'});
    const box = errorBox(), marginField = field('Within (points, 1 to 30, required)', margin);
    const sync = () => { marginField.hidden = kind.value !== 'close_game'; };
    handle(kind, 'change', sync); sync();
    return el('div', {class: 'form-row', 'data-alert-form': rule ? 'edit' : 'new', 'data-draft': 'alert:' + (rule?.alert_id || 'new'), ...(rule ? {'data-saved-fields': ''} : {'data-key': 'new-alert'})}, field('When', kind), field('Team', team), marginField,
      button(okText, {class: 'primary', 'data-action': rule ? 'save-alert' : 'add-alert'}, () => {
        const n = Number(margin.value);
        if (kind.value === 'close_game' && !(Number.isInteger(n) && n >= 1 && n <= 30)) return stop('The margin must be a whole number of points from 1 to 30.', 'invalid_arguments', box);
        return onSave({kind: kind.value, team_id: team.value, margin: kind.value === 'close_game' ? n : null}, box);
      }), box);
  };
  // Save on an alert's panel sends the fields that differ from the alert as drawn (all of them when none does); a new kind
  // takes its margin with it.
  const alertPatch = (a, v) => {
    const patch = {...(v.kind !== a.kind ? {kind: v.kind, margin: v.margin} : v.margin !== a.margin ? {margin: v.margin} : {}), ...(v.team_id !== a.team.team_id ? {team_id: v.team_id} : {})};
    return Object.keys(patch).length ? patch : v;
  };
  const row = a => {
    // Each separator stays with the part after it, so a narrow row wraps before a "·", never after one.
    const part = (...xs) => el('span', {class: 'alert-part'}, el('span', {'aria-hidden': 'true'}, '·'), ...xs);
    // The alert is named as the list names it: the kind ("Final score"), the team, and the margin of a close game.
    const kindName = KIND_LABEL[a.kind] || label(a.kind), within = a.margin ? 'within ' + plural(a.margin, 'point') : null;
    const text = el('span', {class: 'alert-line'}, el('strong', {}, kindName), part(teamLine(a.team)), within ? part(el('span', {}, within)) : null);
    if (editing === a.alert_id && can(T.updateAlert)) {
      const panel = !teamsRead ? formsMissing() : form(a, (v, box) => write(T.updateAlert, {id: a.alert_id, patch: alertPatch(a, v)}, {box, done: 'Alert updated.', then: () => close(a, true)}), 'Save');
      panel.id = 'alert-edit-form';
      // Escape closes the panel from anywhere in the alert's row: its fields, Edit, Save or Cancel.
      return handle(el('div', {class: 'notice', 'data-alert': a.team.name + ' ' + a.kind, 'data-key': a.alert_id},
        el('div', {class: 'spread'}, text, el('button', {type: 'button', class: 'btn', 'data-action': 'edit-alert', 'aria-expanded': 'true', 'aria-controls': 'alert-edit-form', onclick: () => close(a)}, 'Edit')),
        panel, el('p', {}, el('button', {type: 'button', 'data-action': 'cancel-edit', onclick: () => close(a)}, 'Cancel'))),
        'keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(a); } });
    }
    return el('div', {class: 'notice spread', 'data-alert': a.team.name + ' ' + a.kind, 'data-key': a.alert_id}, el('div', {}, text, el('div', {class: 'muted'}, 'Since ', timeEl(a.created_at))),
      el('div', {class: 'row'}, can(T.updateAlert) ? link(['alerts', a.alert_id], {class: 'btn', 'data-action': 'edit-alert', 'aria-expanded': 'false'}, 'Edit') : null,
        can(T.deleteAlert) ? button('Delete', {class: 'danger', 'data-action': 'delete-alert'}, async () => {
          if (await confirmDialog({act: [T.deleteAlert, {id: a.alert_id}], title: 'Delete this alert?', text: kindName + ' alerts for the ' + a.team.name + (within ? ' ' + within : '') + ' will stop.', ok: 'Delete'})) write(T.deleteAlert, {id: a.alert_id}, {done: 'Alert deleted.'});
        }) : null));
  };
  return paint(el('h2', {class: 'title'}, 'Alerts'), readOnlyNote(),
    el('section', {class: 'card pad', 'data-alerts': ''}, alerts.length ? alerts.map(row) : empty('No alerts', 'Add an alert to hear when a team’s game starts, is close late or ends.')),
    can(T.createAlert) ? el('section', {class: 'card pad'}, el('h3', {}, 'Add an alert'),
      teamsRead ? form(null, (v, box) => write(T.createAlert, {kind: v.kind, team_id: v.team_id, ...(v.margin ? {margin: v.margin} : {})}, {box, done: 'Alert added.'}), 'Add alert') : formsMissing()) : null);
}

// ---------- Notices ----------
// A notice's summary is composed by Tallyhorn; the page words reason codes plainly and shows dates and times as the
// rest of the page does (schedule changes give wall-clock times in the account zone).
function noticeText(text) {
  return String(text || '')
    .replace(/(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})/g, (m, d, h, mi) =>
      day(d, {year: false}) + ' ' + (+h % 12 || 12) + ':' + mi + ' ' + (+h < 12 ? 'AM' : 'PM') + ' ' + abbr(Date.parse(d + 'T12:00:00Z')))
    .replace(/Expected back (\d{4}-\d{2}-\d{2})/g, (m, d) => 'Expected back ' + day(d))
    .replace(/\(([a-z_]+)\)/g, (m, code) => '(' + (REASON[code] || label(code)) + ')');
}
// The Picture credits page: each club picture with its Commons page, author and licence (gui/public/img/CREDITS.json).
async function showCredits() {
  const res = await fetch('/img/CREDITS.json');
  if (!res.ok) throw Object.assign(Error('The picture credits could not be read.'), {code: 'credits_unavailable'});
  const {pictures, note} = await res.json();
  return paint(el('h2', {class: 'title'}, 'Picture credits'), el('p', {class: 'muted'}, note + ' No player photographs are used.'),
    el('section', {class: 'card', 'data-credits': ''}, ...Object.entries(pictures).map(([file, c]) => el('div', {class: 'credit-row', 'data-credit': file},
      el('img', {src: '/img/' + file, alt: '', width: '56', height: '56', loading: 'lazy', decoding: 'async'}),
      el('div', {}, el('strong', {}, c.subject), el('br'), el('a', {href: c.source_url, target: '_blank', rel: 'noopener noreferrer'}, c.title), el('br'),
        el('small', {class: 'muted'}, c.author + ' · ', c.license_url ? el('a', {href: c.license_url, target: '_blank', rel: 'noopener noreferrer'}, c.license) : c.license, ' · collected ' + day(c.collected, {dow: false})))))));
}
// A page number from the address that is not one of a list's pages: the nearest page, with a sentence saying so.
const pageNote = (asked, at, count, what) => {
  if (!asked || String(at) === asked) return null;
  const last = Math.max(1, Math.ceil(count / PAGE_SIZE));
  return addressNote(/^[1-9]\d*$/.test(asked) ? 'There ' + (last === 1 ? 'is 1 page' : 'are ' + last + ' pages') + ' of ' + what + ', so this shows page ' + at + '.' : quoted(asked) + ' is not a page number, so this shows page ' + at + '.');
};
async function showNotices(r) {
  const {items, total} = await list(T.notices, {}, 'notices'), at = /^[1-9]\d*$/.test(r.args[0] || '') ? pageOf(r.args[0], items.length) : 1, from = (at - 1) * PAGE_SIZE;
  const shown = items.slice(from, from + PAGE_SIZE), pages = pager(n => ['notices', n], at, items.length);
  return paint(el('h2', {class: 'title'}, 'Notices'), pageNote(r.args[0], at, items.length, 'notices'),
    el('p', {class: 'muted'}, 'Score alerts, injuries to your players, schedule changes, trade offers and answers, and waiver results, newest first.'),
    shown.length ? [showing(from + 1, from + shown.length, total, 'notice'), el('section', {class: 'card pad', 'data-notices': ''}, ...shown.map(n => el('article', {class: 'notice', 'data-notice': n.kind, 'data-hidden': n.result_withheld ? 'true' : 'false'},
      el('div', {class: 'spread'}, statusBadge(n.result_withheld ? 'cancelled' : 'final', KIND_LABEL[n.kind] || label(n.kind)), timeEl(n.created_at)),
      el('p', {}, noticeText(n.summary)),
      el('small', {}, n.game_id ? link(['game', n.game_id], {}, n.result_withheld ? 'Open the game (score hidden)' : 'Game page') : null,
        n.player_id && !n.claim_id ? link(['player', n.player_id], {}, 'Player') : null, n.offer_id ? link(['trades', 'offer', n.offer_id], {'data-action': 'open-offer'}, 'The offer') : null, n.claim_id ? link(['claims', n.claim_id], {'data-action': 'open-claim'}, 'The claim') : null)))), pages]
      : empty('No notices', 'Nothing has happened that your alerts and teams follow.'));
}

// ---------- Fantasy: My Team ----------
function noTeam() {
  return paint(el('h2', {class: 'title'}, 'Fantasy'), empty('No fantasy team', 'This account has no team in a fantasy league, so there is no roster, lineup, matchup, claim or trade to show.', {'data-no-fantasy': ''}));
}
// A lineup row's data cells, as on ESPN Fantasy's team page: the next game this week (opponent, day and time, or the
// last result once the week's games are played), games this week (and how many are left), the season's average of
// fantasy points, and a starter's fantasy points so far this week. Every game of the week is listed on hover.
function weekCells(p, points, season) {
  const games = p.week_games.filter(g => g.status !== 'postponed'), left = games.filter(g => g.status !== 'final'), next = left[0] || games[games.length - 1];
  const all = p.week_games.map(g => (g.home ? 'vs ' : '@ ') + g.opponent.abbreviation + ' ' + shortDay(g.starts_at) + ' ' + clockOf(Date.parse(g.starts_at)) + (g.status === 'postponed' ? ' (postponed)' : '')).join('; ');
  return [el('td', {class: 'hide-sm', 'data-next-game': '', ...(all ? {title: all} : {})}, next ? [el('strong', {}, (next.home ? 'vs ' : '@ ') + next.opponent.abbreviation), el('br'),
      el('small', {class: 'muted'}, next.status === 'final' ? 'Final · ' + shortDay(next.starts_at) : [shortDay(next.starts_at) + ' ', tipEl(next.starts_at)])] : el('span', {class: 'muted'}, 'No games')),
    el('td', {class: 'num', 'data-week-games': String(games.length)}, String(games.length), games.length && left.length < games.length ? el('small', {class: 'muted'}, ' (' + left.length + ' left)') : null),
    el('td', {class: 'num', 'data-avg': ''}, season ? avg(season.fantasy_points) : '–'),
    el('td', {class: 'num', 'data-week-points': ''}, points ? avg(points.points) : '–')];
}
const fits = (slot, positions) => !SLOT_FITS[slot] || positions.includes(SLOT_FITS[slot]);
// A fantasy week from the address (#/team/<week>, #/matchup/<week>) must be a whole number among the league's weeks
// that the tool answers for (its schema takes 1 to 30); otherwise the page shows the current week, with a sentence.
async function weekOf(asked, fl, tool) {
  if (!asked) return {week: undefined, note: null};
  const n = Number(asked), say = shownWeek => addressNote((/^\d+$/.test(asked) ? 'There is no week ' + asked + ' in ' + fl.name : quoted(asked) + ' is not a week number') + ', so this shows week ' + shownWeek + '.');
  if (!(/^\d+$/.test(asked) && n >= 1 && n <= 30 && fl.weeks.some(w => w.week === n))) return {week: undefined, note: say};
  try { await call(tool, {week: n}); return {week: n, note: null}; }
  catch (e) { if (e.code !== 'invalid_arguments') throw e; return {week: undefined, note: say}; }
}
// ---------- Fantasy: a drop that a pending offer or claim counts on ----------
// Dropping a player makes each pending trade offer or waiver claim that counts on him fail: an offer of the account's that
// gives him, one that drops him when it is accepted, another team's offer that asks for him, and a claim that drops him
// if it wins. Every place that drops a player at once (Drop on My Team, Add with a drop on Players, the Accept dialog's
// drop list) names each one in the same words and still lets the user go ahead; nothing is refused. pending is
// {offers, claims} as trades.list and claims.list give the pending ones, or null when they could not be read.
const readPending = () => softPart(Promise.all([call(T.trades, {status: ['pending']}), call(T.claims, {status: ['pending']})]).then(([t, c]) => ({offers: t.offers, claims: c.claims})),
  () => ({lost: true}));
const PENDING_UNREAD = 'Your pending trade offers and waiver claims could not be checked just now.';
function dropWarnings(pending, p) {
  if (!pending) return [el('p', {'data-drop-warning': 'unread'}, PENDING_UNREAD)];
  const has = (list, id) => list.some(x => x.player_id === id), id = p.player_id;
  return [...pending.offers.flatMap(o => o.direction === 'outgoing'
    ? [has(o.proposer_gives, id) ? ['offer', 'Your offer to ' + o.recipient.name + ' gives ' + p.name + ': it will fail if he is dropped.'] : null,
      has(o.proposer_drops, id) ? ['offer', 'Your offer to ' + o.recipient.name + ' drops ' + p.name + ' when it is accepted: it will fail if he is dropped now.'] : null]
    : [has(o.recipient_gives, id) ? ['offer', 'The offer from ' + o.proposer.name + ' asks for ' + p.name + ': accepting it will fail if he is dropped.'] : null]),
  ...pending.claims.map(c => c.drop_player?.player_id === id ? ['claim', 'Your waiver claim for ' + c.add_player.name + ' drops ' + p.name + ' if it wins: it will fail if he is dropped now.'] : null)]
    .filter(Boolean).map(([kind, text]) => el('p', {'data-drop-warning': kind}, text));
}

// ---------- Fantasy: what makes a waiver claim fail ----------
// A waiver run takes the account's claims in run and rank order. As its rule goes (runWaivers in src/fantasy.cjs), a claim
// fails when its player to drop has left the roster by then, also through an earlier claim that won; when that player is in
// a starting slot of the week the run falls in and that week's first game of the player's team, postponed games aside, has
// started; or when it drops nobody and the roster is full. The page follows the same steps with the roster, lineup and
// claims as they stand, and names what it finds before a claim is made, after it, and on Claims.
// The starters and their lock times in the week of each run: a map by run, or null when it could not be read. The roster
// read holds them for the current week; a later week has a lineup of its own.
const readLocks = (roster, runs) => softPart((async () => {
  const out = new Map();
  if (!runs.length) return out;
  const {fantasy_league: fl} = await call(T.fantasy);
  for (const run of new Set(runs)) {
    const at = Date.parse(run), own = fl.weeks.find(w => Date.parse(w.starts_at) <= at && at < Date.parse(w.ends_at))?.week ?? null;
    const week = own === null ? null : Math.max(own, roster.week ?? own);   // a run that is overdue takes place in the current week
    const starters = week === null ? [] : week === roster.week ? roster.players.filter(p => p.slot) : (await call(T.lineup, {week})).lineup.slots.map(x => x.player).filter(Boolean);
    out.set(run, {week, later: week !== roster.week, starters: new Map(starters.map(p => [p.player_id, p]))});
  }
  return out;
})(), () => null);
const byRun = (a, b) => Date.parse(a.run_at) - Date.parse(b.run_at) || a.rank - b.rank;
// What makes each claim fail as things stand: a map from the claim to {kind, ...}, without the claims that can win.
function claimRisks(claims, roster, locks) {
  const held = new Set(roster.players.map(p => p.player_id)), taken = new Map(), risks = new Map();
  let count = roster.roster_count;
  for (const c of [...claims].sort(byRun)) {
    const drop = c.drop_player, run = locks?.get(c.run_at), starter = drop && run?.starters.get(drop.player_id);
    if (drop && !held.has(drop.player_id)) { risks.set(c, taken.has(drop.player_id) ? {kind: 'shared', by: taken.get(drop.player_id)} : {kind: 'gone'}); continue; }
    if (starter && (starter.locked || (starter.lock_at && Date.parse(starter.lock_at) <= Date.parse(c.run_at)))) { risks.set(c, {kind: 'locked', starter, run}); continue; }
    if (!drop && count >= roster.roster_max) { risks.set(c, {kind: roster.roster_count >= roster.roster_max ? 'full' : 'filled'}); continue; }
    if (drop && !run) risks.set(c, {kind: 'unread'});
    if (drop) { held.delete(drop.player_id); taken.set(drop.player_id, c); } else count++;
  }
  return risks;
}
// The same in words: why the claim fails, and what helps.
function riskText(c, risk, roster) {
  const name = c.drop_player?.name;
  if (risk.kind === 'gone') return name + ' is no longer on your roster. Choose another drop, or this claim fails.';
  if (risk.kind === 'shared') return 'Your claim for ' + risk.by.add_player.name + ' also drops ' + name + ' and comes first. If it wins, this claim fails. Choose another player to drop for one of the two.';
  if (risk.kind === 'full') return 'Your roster is full (' + roster.roster_count + ' of ' + roster.roster_max + ') and this claim drops nobody. It fails if the roster is still full at its waiver run.';
  if (risk.kind === 'filled') return 'This claim drops nobody, and the claims before it can fill your roster. It fails if the roster is full at its waiver run.';
  if (risk.kind === 'unread') return 'Your lineup for the week of the waiver run could not be read just now, so this page cannot tell whether ' + name + ' is a locked starter then. A claim that drops a locked starter fails.';
  if (risk.starter.locked) return name + ' is a starter and already locked for the week, so this claim fails. Choose another player to drop.';
  return name + ' is a starter' + (risk.run.later ? ' in week ' + risk.run.week : '') + ' and locks ' + when(risk.starter.lock_at) + ', before the waiver run of ' + when(c.run_at) + '. A claim that drops a locked starter fails. Move '
    + name + ' to the bench on My Team' + (risk.run.later ? ' (week ' + risk.run.week + ')' : '') + ' before that game, or choose another player to drop.';
}
// The claims as the Claims page last read them: every claim's player, the ones still pending, and what makes those fail.
let claimsNow = {names: new Map(), open: new Set(), risks: new Map()};

async function showTeam(r) {
  if (!account.fantasy_team) return noTeam();
  const {fantasy_league: fl} = await call(T.fantasy), {week, note} = await weekOf(r.args[0], fl, T.lineup);
  // The lineup is the page's own read; the week's points (the matchup) and the season averages (players.search) are parts
  // of it, drawn after the page (see later), and each says so above the table when it cannot be read.
  const {lineup} = await call(T.lineup, week ? {week} : {});
  const editable = lineup.editable && can(T.setLineup), box = errorBox();
  const names = new Map([...lineup.slots.filter(s => s.player).map(s => [s.player.player_id, s.player.name]), ...lineup.bench.map(p => [p.player_id, p.name])]);
  // A Move goes to the bench or to a slot that fits the player, except a slot held by a player locked this week: lineup.set
  // never moves a locked player out of his slot, so that move would always be refused. A bench player with no such slot
  // left has no Move.
  const lockedIn = new Set(lineup.slots.filter(s => s.player?.locked).map(s => s.slot));
  const move = (p, from) => {
    if (!editable || p.locked) return null;
    const targets = [...(from ? [['bench', 'Bench']] : []), ...SLOTS.filter(s => s !== from && fits(s, p.positions) && !lockedIn.has(s)).map(s => [s, s])];
    if (!targets.length) return null;
    const pick = select('move', [['', 'Move to…'], ...targets], '', {'aria-label': 'Move ' + p.name});
    return el('span', {class: 'row'}, pick, button('Move', {'data-action': 'move'}, () => {
      if (!pick.value) return stop('Choose where to move ' + p.name + ' first.', 'choose_target', box, pick);
      // A starter's Move empties his old slot in the same patch (a player fills one slot); whoever held the new slot goes
      // to the bench, as lineup.set does with a displaced starter, and the status line names him.
      const patch = pick.value === 'bench' ? {[from]: null} : {...(from ? {[from]: null} : {}), [pick.value]: p.player_id};
      write(T.setLineup, {id: lineup.lineup_id, patch}, {box, done: res => 'Lineup saved.' + (res.moved_to_bench?.length ? ' ' + res.moved_to_bench.map(id => names.get(id) || 'A player').join(', ') + ' moved to the bench.' : '')});
    }));
  };
  // Drop is on every rostered player but a locked starter, as roster.drop allows, whether or not anyone is on the bench.
  // Dropping a player whom a pending trade offer or waiver claim still counts on makes it fail: the dialog names each one
  // (dropWarnings), and the user can still go ahead. The pending offers and claims are read with the page's other parts
  // whenever Drop is offered (readPending, below); when they could not be read, the dialog says so.
  const dropping = lineup.week_status === 'current' && can(T.drop);
  let pending = null;
  const dropBtn = p => (dropping && !(p.locked && lineup.slots.some(s => s.player?.player_id === p.player_id))) ? button('Drop', {class: 'danger', 'data-action': 'drop'}, async () => {
    const warnings = dropWarnings(pending, p), body = warnings.length ? el('div', {'data-drop-warnings': ''}, ...warnings) : null;
    if (await confirmDialog({act: [T.drop, {id: p.player_id}], title: 'Drop ' + p.name + '?', text: p.name + ' goes on waivers until the next run, and any team can claim him.', ok: 'Drop player', body})) write(T.drop, {id: p.player_id}, {box, done: p.name + ' was dropped.'});
  }) : null;
  const lockCell = p => p.locked ? el('span', {class: 'lock', 'data-locked': 'true'}, '🔒 Locked since ', timeEl(p.lock_at)) : p.lock_at ? el('span', {'data-locked': 'false'}, 'Locks ', timeEl(p.lock_at)) : el('span', {class: 'muted', 'data-locked': 'false'}, 'No game left this week');
  // A row's key names the lineup (its week) with the player, so a choice kept over a redraw (keepChoices) can only come
  // back on the same week's row.
  const prow = (p, slot, weekPoints, season) => el('tr', {'data-slot': slot || 'bench', 'data-player': p ? p.name : '', ...(p ? {'data-key': lineup.lineup_id + ':' + p.player_id} : {})},
    el('td', {class: 'slot'}, slot || 'Bench'),
    el('td', {}, p ? el('span', {class: 'teamline'}, avatar(p, 28), el('span', {}, playerLink(p), el('br'), el('small', {class: 'muted'}, p.positions.join('/') + ' · ' + p.team.abbreviation)), injury(p.injury_status)) : el('span', {class: 'muted'}, 'Empty')),
    ...(p ? weekCells(p, slot ? weekPoints.get(p.player_id) : null, season.get(p.player_id)) : [el('td', {class: 'hide-sm'}), el('td', {class: 'num'}), el('td', {class: 'num'}), el('td', {class: 'num'})]),
    el('td', {}, p ? lockCell(p) : ''),
    el('td', {}, p ? el('span', {class: 'row'}, move(p, slot), dropBtn(p)) : null));
  // The lineup table; per player, the season's averages and, for a starter, his fantasy points this week, once read.
  const lineupTable = (weekPoints, season, ...before) => el('div', {class: 'card scroll', 'data-lineup': lineup.week}, ...before, el('table', {},
    el('thead', {}, el('tr', {}, el('th', {}, 'Slot'), el('th', {}, 'Player'), el('th', {class: 'hide-sm'}, 'Next game'), el('th', {class: 'num', title: 'Games this week'}, 'GP'),
      el('th', {class: 'num', title: 'Season average of fantasy points per game'}, 'AVG'), el('th', {class: 'num', title: 'Fantasy points this week (starters)'}, 'FPTS'), el('th', {}, 'Lock'), el('th', {}, ''))),
    el('tbody', {}, ...lineup.slots.map(s => prow(s.player, s.slot, weekPoints, season)), el('tr', {class: 'part'}, el('th', {colspan: '8'}, 'Bench')), ...lineup.bench.map(p => prow(p, null, weekPoints, season)))));
  const statsPart = later(lineupTable(new Map(), new Map(), el('p', {class: 'muted', 'data-part-loading': ''}, 'Loading this week\'s points and the season averages…')), async () => {
    const [{matchup, lost: pointsLost}, {items, lost: averagesLost}, open] = await Promise.all([softPart(call(T.matchup, week ? {week} : {}), () => ({matchup: {sides: []}, lost: true})),
      softPart(list(T.search, {fantasy_team_id: account.fantasy_team.fantasy_team_id}, 'players'), () => ({items: [], lost: true})),
      dropping ? readPending() : null]);
    pending = open && !open.lost ? open : null;
    const own = matchup.sides.find(s => s.own);
    return [pointsLost ? unread('This week\'s fantasy points (FPTS)', {'data-part-missing': 'week-points'}) : null, averagesLost ? unread('The season averages (AVG)', {'data-part-missing': 'averages'}) : null,
      open?.lost ? unread('Your pending trade offers and waiver claims, which Drop checks,', {'data-part-missing': 'pending'}) : null,
      lineupTable(new Map((own ? own.starters : []).filter(s => s.player_id).map(s => [s.player_id, s])), new Map(items.map(p => [p.player_id, p.season])))].filter(Boolean);
  });
  const weeks = fl.weeks.filter(w => w.status !== 'upcoming' || w.week === fl.current_week + 1);
  const weekPick = select('week', weeks.map(w => [String(w.week), 'Week ' + w.week + ' (' + day(w.starts_on, {year: false, dow: false}) + ' – ' + day(w.ends_on, {year: false, dow: false}) + ')']), String(lineup.week), {'aria-label': 'Week'});
  handle(weekPick, 'change', () => choose('select[name=week]', 'team', weekPick.value));
  return paint(el('div', {class: 'teamline title-row'}, teamTile(lineup.fantasy_team, 32), el('h2', {class: 'title'}, lineup.fantasy_team.name)), note ? note(lineup.week) : null, readOnlyNote(), preseasonNote(fl),
    el('div', {class: 'spread'}, el('div', {class: 'row'}, weekPick, statusBadge(lineup.week_status === 'current' ? 'active' : lineup.week_status === 'complete' ? 'final' : 'scheduled', label(lineup.week_status)),
      lineup.carried_from_week ? el('span', {class: 'muted'}, 'Carried from week ' + lineup.carried_from_week) : null),
      el('span', {class: 'muted'}, lineup.saved_at ? ['Saved ', timeEl(lineup.saved_at)] : 'Not saved yet')),
    !lineup.editable ? el('p', {class: 'banner', 'data-week-closed': ''}, 'Week ' + lineup.week + ' is complete. Its lineup is shown as it stood and cannot change.') : null,
    box, statsPart);
}

// ---------- Fantasy: matchup ----------
async function showMatchup(r) {
  if (!account.fantasy_team) return noTeam();
  const {fantasy_league: fl} = await call(T.fantasy), {week, note} = await weekOf(r.args[0], fl, T.matchup);
  const {matchup: m} = await call(T.matchup, week ? {week} : {});
  const side = s => el('section', {class: 'card pad', 'data-matchup-side': s.own ? 'own' : 'opponent'},
    el('div', {class: 'spread'}, el('h3', {class: 'teamline'}, teamTile(s.fantasy_team, 28), s.fantasy_team.name), el('span', {class: 'pts', 'data-points': ''}, avg(s.points))),
    s.hidden_games_left_out ? el('p', {class: 'hidden-score', 'data-spoiler-note': ''}, 'Leaves out ' + plural(s.hidden_games_left_out, 'game') + ' you have not seen.') : null,
    el('table', {}, el('tbody', {}, ...s.starters.map(p => el('tr', {}, el('td', {class: 'slot'}, p.slot), el('td', {}, p.player_id ? el('span', {class: 'teamline'}, avatar(p, 28), link(['player', p.player_id], {class: 'plink'}, p.name)) : el('span', {class: 'muted'}, 'Empty')),
      el('td', {class: 'num'}, p.player_id ? plural(p.games_counted, 'game') : ''), el('td', {class: 'num'}, p.player_id ? avg(p.points) : ''))))));
  return titled('Matchup, week ' + m.week, paint(el('h2', {class: 'title'}, 'Matchup · week ' + m.week), note ? note(m.week) : null, preseasonNote(fl),
    // The weeks before and after, only where the league has them (no "Week 26 ›" after its last week).
    el('div', {class: 'tabs'}, fl.weeks.some(w => w.week === m.week - 1) ? link(['matchup', m.week - 1], {}, '‹ Week ' + (m.week - 1)) : null,
      fl.weeks.some(w => w.week === m.week + 1) ? link(['matchup', m.week + 1], {}, 'Week ' + (m.week + 1) + ' ›') : null),
    el('p', {class: 'muted'}, label(m.week_status) + '. Points are the starters’ fantasy points from final games this week.'),
    el('div', {class: 'cols matchup'}, ...m.sides.map(side))));
}

// ---------- Fantasy: available players (add, claim) ----------
// The positions players.search filters by, and the columns that sort, highest first, as on ESPN's Add Players page: the key in
// the address, the header, the figure and what it is. Without a column the players are in the order of their names.
const POSITIONS = {G: 'Guards', F: 'Forwards', C: 'Centers'}, NO_WORDS = '-';
const PLAYER_SORTS = {gp: ['GP', p => p.season.games_played, 'games played'], min: ['MIN', p => p.season.minutes, 'minutes'], pts: ['PTS', p => p.season.points, 'points'],
  reb: ['REB', p => p.season.rebounds, 'rebounds'], ast: ['AST', p => p.season.assists, 'assists'], fpts: ['FPTS', p => p.season.fantasy_points, 'fantasy points']};
async function showPlayers(r) {
  if (!account.fantasy_team) return noTeam();
  // #/players/<filter>/<page>/<search words>/<position>/<column to sort by>; the page number always comes before the words.
  // With a position or a column and no words, the words are "-" (NO_WORDS), which no search can be. Search words of spaces
  // alone are no search: the page shows the filter's whole list, as with no words.
  // A list name the page does not have shows the free agents; search words over the tool's limit are no search; a page
  // number past the end shows the last page; each with a sentence.
  const filterOk = !r.args[0] || ['free_agent', 'waivers', 'all'].includes(r.args[0]), filter = filterOk ? r.args[0] || 'free_agent' : 'free_agent', numbered = /^\d+$/.test(r.args[1] || '');
  if (!numbered && r.args.length > 2) throw notFound();
  // Search words match names by their letters and digits; words with neither (punctuation alone, "[" or "'") would match
  // every player, so they are no search either, with a sentence.
  const asked = r.args.length > 3 && r.args[2] === NO_WORDS ? '' : ((numbered ? r.args[2] : r.args[1]) || '').trim(), tooLong = asked.length > QUERY_MAX, bare = !!asked && !tooLong && !SEARCHABLE.test(asked);
  const query = tooLong || bare ? '' : asked;
  const positionOk = !r.args[3] || r.args[3] === 'all' || Object.hasOwn(POSITIONS, r.args[3]), position = positionOk && r.args[3] !== 'all' ? r.args[3] || null : null;
  const sortOk = !r.args[4] || Object.hasOwn(PLAYER_SORTS, r.args[4]), sort = sortOk ? r.args[4] || null : null;
  // The address of this page with other choices: a new list, position, column or search starts at its first page.
  const pathOf = (now = {}) => {
    const x = {filter, page: 1, words: query, position, sort, ...now};
    return ['players', x.filter, x.page, ...(x.position || x.sort ? [x.words || NO_WORDS, x.position || 'all', x.sort] : [x.words])];
  };
  const listArgs = q => ({...(filter === 'all' ? {} : {fantasy_status: filter}), ...(position ? {position} : {}), ...(q ? {query: q} : {})});
  let refused = false;
  // The players are the page's own read; the account's roster (its count, and the players to drop) is a part of it: when
  // it cannot be read, the list stands without Add and Claim, and says so in place of the roster line.
  // Add with a drop drops a player at once, so the pending offers and claims that count on him are read with it (dropWarnings).
  const [found, roster, open] = await Promise.all([list(T.search, listArgs(query), 'players').catch(e => { if (e.code !== 'invalid_arguments' || !query) throw e; refused = true; return list(T.search, listArgs(''), 'players'); }),
    softPart(call(T.roster).then(x => x.roster), () => null), can(T.add) || can(T.claim) ? readPending() : null]);
  const pending = open && !open.lost ? open : null;
  // players.search answers in the order of the names, so the page sorts: every player that matches, before it takes the 50 it
  // shows. A player with no games has no averages and comes last; equal figures stay in the order of the names.
  if (sort) { const v = PLAYER_SORTS[sort][1]; found.items = [...found.items].sort((a, b) => (v(b) ?? -1) - (v(a) ?? -1)); }
  const at = numbered ? pageOf(r.args[1], found.items.length) : 1, from = (at - 1) * PAGE_SIZE, shown = found.items.slice(from, from + PAGE_SIZE);
  const box = errorBox(), full = !!roster && roster.roster_count >= roster.roster_max;
  // A claim about to be made is checked with the pending ones before it, so the lineups of all their runs are read too.
  const runs = roster && can(T.claim) ? shown.filter(p => p.fantasy.status === 'waivers').map(p => p.fantasy.waiver_run_at) : [];
  const locks = runs.length ? await readLocks(roster, [...runs, ...(pending ? pending.claims.map(c => c.run_at) : [])]) : null;
  // What to say of a claim for p that drops the player chosen (none: nobody): why it fails as things stand, and what could not be read.
  const claimNotes = (p, id) => {
    const drop = roster.players.find(x => x.player_id === id), mine = {add_player: p, drop_player: drop || null, run_at: p.fantasy.waiver_run_at, rank: Infinity};
    const risk = claimRisks([...(pending ? pending.claims : []), mine], roster, locks).get(mine);
    return [risk ? riskText(mine, risk, roster) : null, pending || risk?.kind === 'full' || risk?.kind === 'locked' ? null
      : 'Your pending claims could not be read just now, so this page cannot tell whether one of them ' + (drop ? 'also drops ' + drop.name : 'takes the last place on your roster') + '. If one does and wins, this claim fails.'].filter(Boolean);
  };
  const notes = [filterOk ? null : addressNote('There is no such player list, so this shows the free agents.'),
    tooLong ? addressNote('Search words can be at most ' + QUERY_MAX + ' characters, so this shows the list without them.') : bare ? addressNote(BARE_WORDS + ' This shows the list without them.')
      : refused ? addressNote('Tallyhorn could not search for those words, so this shows the list without them.') : null,
    positionOk ? null : addressNote('There is no such position, so this shows every position.'), sortOk ? null : addressNote('The players have no such column to sort by, so they are in the order of their names.'),
    numbered ? pageNote(r.args[1], at, found.items.length, 'players') : null];
  const q = el('input', {type: 'search', name: 'query', value: query, maxlength: String(QUERY_MAX), placeholder: 'Search players by name', 'aria-label': 'Search players (at most ' + QUERY_MAX + ' characters)'});
  // Add drops at once, and a locked starter cannot be dropped this week, so Add does not offer him; a claim's drop waits
  // for its run.
  const dropPick = tool => select('drop', [['', full ? 'Choose a player to drop…' : 'Drop nobody'], ...roster.players.filter(p => tool === T.claim || !(p.slot && p.locked)).map(p => [p.player_id, 'Drop ' + p.name])], '', {'aria-label': 'Player to drop'});
  const action = p => {
    if (p.fantasy.status === 'rostered') return el('span', {class: 'teamline muted'}, teamTile({fantasy_team_id: p.fantasy.fantasy_team_id, name: p.fantasy.fantasy_team_name}, 22), p.fantasy.fantasy_team_name);
    const tool = p.fantasy.status === 'waivers' ? T.claim : T.add;
    if (!can(tool) || !roster) return null;
    const drop = dropPick(tool);
    return el('span', {class: 'row'}, drop, button(p.fantasy.status === 'waivers' ? 'Claim' : 'Add', {class: 'primary', 'data-action': p.fantasy.status === 'waivers' ? 'claim' : 'add'}, async () => {
      // Add with a drop drops that player at once: when a pending offer or claim counts on him, a dialog names each one first,
      // as Drop on My Team does, and Add and drop goes ahead. A claim's drop waits for its run (claimNotes).
      const dropped = tool === T.add && drop.value ? roster.players.find(x => x.player_id === drop.value) : null, warnings = dropped ? dropWarnings(pending, dropped) : [];
      if (warnings.length && !await confirmDialog({act: [T.add, {player_id: p.player_id}], title: 'Add ' + p.name + ' and drop ' + dropped.name + '?', text: dropped.name + ' goes on waivers until the next run, and any team can claim him.',
        ok: 'Add and drop', body: el('div', {'data-drop-warnings': ''}, ...warnings)})) return;
      // A claim that fails at its waiver run as things stand, or that the page could not check, is asked about before it is
      // made: the dialog says why, for the player chosen in it, and any of them can still be chosen.
      const claiming = tool === T.claim, chosen = () => (claiming ? claimNotes(p, drop.value) : []);
      if (chosen().length) {
        const pick = select('claim-drop', [['', 'Choose a player to drop…'], ...roster.players.map(x => [x.player_id, 'Drop ' + x.name]), ['nobody', 'Drop nobody']], drop.value, {'aria-label': 'Player to drop'});
        const why = el('p', {class: 'claim-warning', role: 'status', 'data-claim-risk': ''}), tell = () => { why.textContent = pick.value && pick.value !== 'nobody' ? claimNotes(p, pick.value).join(' ') : ''; };
        handle(pick, 'change', tell); tell();
        const text = 'Your roster has ' + roster.roster_count + ' of ' + roster.roster_max + ' players' + (full || !claimNotes(p, '').length ? '' : pending ? ', and your pending claims that drop nobody can fill it' : ', and your pending claims, which can fill it, could not be read just now')
          + '. ' + (claimNotes(p, '').length ? 'If it is full at the waiver run of ' + when(p.fantasy.waiver_run_at) + ', a claim that drops nobody fails.' : 'The claim takes part in the waiver run of ' + when(p.fantasy.waiver_run_at) + '.');
        if (!await confirmDialog({act: [T.claim, {player_id: p.player_id}], title: 'Claim ' + p.name + '?', text, ok: 'Make claim', okClass: 'primary', body: el('div', {}, field('Player to drop if the claim wins', pick), why), check: () => pick.value ? null : 'Choose a player to drop, or “Drop nobody”.'})) return;
        // The choice moves to the list beside the button, where it stays if the claim is refused.
        drop.value = pick.value === 'nobody' ? '' : pick.value; drop.dispatchEvent(new Event('change', {bubbles: true}));
      }
      const left = chosen(), unsafe = !left.length ? '' : drop.value ? ' ' + left.join(' ') + ' You can change the drop on Claims.' : ' It drops nobody, so it fails if your roster is full then. You can choose a drop on Claims.';
      write(tool, {player_id: p.player_id, ...(drop.value ? {drop_player_id: drop.value} : {})}, {box,
        // The run the claim was stored for, as Tallyhorn answers it (run_at), so the message, the Claims list and the record agree.
        done: claiming ? res => 'Claim made for ' + p.name + '. It runs ' + when(res.run_at) + '.' + unsafe : p.name + ' was added to your roster.'});
    }));
  };
  const head = (key, text, what, cls) => el('th', {class: cls, 'aria-sort': sort !== key ? 'none' : key ? 'descending' : 'ascending'},
    link(pathOf({sort: key}), {class: 'sort', 'data-sort': key || 'name', 'aria-current': sort === key ? 'true' : false, title: 'Sort by ' + what}, text + (sort === key ? ' ▾' : '')));
  // The words that filter the list are said beside it: the box can hold others, typed and not searched yet.
  if (query) notes.push(el('p', {class: 'muted', 'data-searched': ''}, 'Players matching ' + quoted(query) + '.'));
  return paint(el('h2', {class: 'title'}, 'Players'), ...notes, readOnlyNote(),
    el('div', {class: 'spread'}, el('div', {class: 'tabs', 'data-player-lists': ''}, ...[['free_agent', 'Free agents'], ['waivers', 'On waivers'], ['all', 'All players']].map(([k, t]) => link(pathOf({filter: k}), {'aria-current': k === filter ? 'page' : false}, t))),
      el('form', {class: 'row', role: 'search', 'data-key': 'player-search', onsubmit: e => {
        e.preventDefault();
        if (q.value.trim().length > QUERY_MAX) return stop('Search words can be at most ' + QUERY_MAX + ' characters.', 'query_too_long', box, q);
        if (q.value.trim() && !SEARCHABLE.test(q.value)) return stop(BARE_WORDS, 'query_bare', box, q);
        touched.delete(q);   // the words are searched now, no longer waiting in the box
        openHash(hashOf(...pathOf({words: q.value.trim()})));
      }}, q, el('button', {type: 'submit'}, 'Search'))),
    el('div', {class: 'tabs', 'data-player-positions': '', role: 'group', 'aria-label': 'Position'}, ...[['all', 'All positions'], ...Object.entries(POSITIONS)].map(([k, t]) =>
      link(pathOf({position: k === 'all' ? null : k}), {'data-position': k, 'aria-current': k === (position || 'all') ? 'page' : false}, t))),
    roster ? el('p', {class: 'muted'}, 'Your roster: ' + roster.roster_count + ' of ' + roster.roster_max + ' players.' + (full ? ' Adding or claiming a player needs a drop.' : ''))
      : unread('Your roster, which Add and Claim need,', {'data-part-missing': 'roster'}), open?.lost ? unread('Your pending trade offers and waiver claims, which Add with a drop checks,', {'data-part-missing': 'pending'}) : null, box,
    // One table: each player with their status and action, then their season averages in the same row. The name stays in view while
    // the table scrolls sideways.
    shown.length ? [showing(from + 1, from + shown.length, found.total, 'player'),
      found.items.length < found.total ? el('p', {class: 'muted'}, 'The list and its order cover the first ' + found.items.length + ' by name.') : null,
      el('div', {class: 'card scroll', 'data-available': filter}, el('table', {},
        el('thead', {}, el('tr', {}, head(null, 'Player', 'name', 'stick'), el('th', {}, 'Status'), ...Object.entries(PLAYER_SORTS).map(([k, [t, , what]]) => head(k, t, what, 'num')))),
        el('tbody', {}, ...shown.map(p => el('tr', {'data-player': p.name, 'data-fantasy-status': p.fantasy.status, 'data-key': p.player_id},
          el('td', {class: 'stick'}, el('span', {class: 'teamline'}, avatar(p, 26), el('span', {}, playerLink(p), el('br'), el('small', {class: 'muted'}, p.positions.join('/') + ' · ' + p.team.abbreviation)), injury(p.injury_status))),
          el('td', {}, el('div', {class: 'avail'}, el('span', {class: 'avail-status'}, p.fantasy.status === 'waivers' ? ['Waivers until ', timeEl(p.fantasy.waiver_run_at)] : label(p.fantasy.status)), action(p))),
          ...Object.entries(PLAYER_SORTS).map(([k, [, value]]) => el('td', {class: 'num', 'data-col': k}, k === 'gp' ? String(value(p)) : avg(value(p))))))))),
      pager(n => pathOf({page: n}), at, found.items.length)] : empty('No players', 'No player matches.'));
}

// ---------- Fantasy: waiver claims ----------
// Pending claims grouped by their waiver run, in run order (the list is already sorted by run, then rank).
const runsOf = claims => [...claims.reduce((m, c) => m.set(c.run_at, [...(m.get(c.run_at) || []), c]), new Map()).values()];
async function showClaims(r) {
  if (!account.fantasy_team) return noTeam();
  // The account's roster gives the players a pending claim can drop; when it cannot be read, the claims stand without that choice.
  const {claims} = await call(T.claims, {}), box = errorBox(), changing = can(T.updateClaim) && claims.some(c => c.status === 'pending');
  const roster = changing ? await softPart(call(T.roster).then(x => x.roster), () => null) : null;
  const open = claims.filter(c => c.status === 'pending').sort((a, b) => a.run_at.localeCompare(b.run_at) || a.rank - b.rank), past = claims.filter(c => c.status !== 'pending');
  // #/claims/<claim> opens the page on that claim (from a notice): it is marked and scrolled into view.
  const focus = r.args[0] || null, focused = c => (c.claim_id === focus ? {'data-focus': '', tabindex: '-1'} : {});
  if (focus && !claims.some(c => c.claim_id === focus)) throw notFound('There is no such claim.', true);
  for (const name of [...drafts.keys()]) if (name.startsWith('claim-drop:') && !open.some(c => 'claim-drop:' + c.claim_id === name)) { drafts.delete(name); goneClaims++; if (draftsLeft?.form === name) draftsLeft = null; }
  // What makes a pending claim fail as things stand (claimRisks). A lineup that could not be read is said once, above the claims.
  const onRoster = id => roster.players.some(p => p.player_id === id), locks = roster ? await readLocks(roster, open.map(c => c.run_at)) : null;
  const risksOf = list => (roster ? claimRisks(list, roster, locks) : new Map()), risks = risksOf(open);
  const warnings = new Map([...risks].filter(([, x]) => x.kind !== 'unread').map(([c, x]) => [c, riskText(c, x, roster)]));
  claimsNow = {names: new Map(claims.map(c => [c.claim_id, c.add_player.name])), open: new Set(open.map(c => c.claim_id)), risks: new Map([...risks].map(([c, x]) => [c.claim_id, riskText(c, x, roster)]))};
  // The drop of a pending claim is a form of its own, with its own key: Move up, Move down and Cancel claim neither send nor
  // forget a drop chosen and not saved.
  const dropForm = c => {
    const gone = c.drop_player && !onRoster(c.drop_player.player_id) ? [[c.drop_player.player_id, 'Drop ' + c.drop_player.name + ' (no longer on your roster)']] : [];
    const pick = select('drop', [['', 'Drop nobody'], ...gone, ...roster.players.map(p => [p.player_id, 'Drop ' + p.name])], c.drop_player?.player_id || '', {'aria-label': 'Player to drop for ' + c.add_player.name});
    return el('div', {class: 'claim-drop', 'data-claim-drop': c.add_player.name, 'data-key': 'claim-drop:' + c.claim_id, 'data-draft': 'claim-drop:' + c.claim_id, 'data-saved-fields': ''}, pick,
      button('Save drop', {'data-action': 'save-drop', 'aria-label': 'Save the drop for ' + c.add_player.name}, () => {
        const name = roster.players.find(p => p.player_id === pick.value)?.name || c.drop_player?.name;
        const seen = claimsNow, saved = {...c, drop_player: pick.value ? {player_id: pick.value, name} : null}, risk = risksOf(open.map(x => (x === c ? saved : x))).get(saved), expected = risk ? riskText(saved, risk, roster) : '';
        // Once the page was read again after the save, that read says whether the claim is still pending and what makes it fail.
        write(T.updateClaim, {id: c.claim_id, patch: {drop_player_id: pick.value || null}}, {box, done: () => {
          const more = claimsNow === seen ? expected : claimsNow.open.has(c.claim_id) ? claimsNow.risks.get(c.claim_id) : 'That claim is no longer pending.';
          return 'Drop saved for your claim for ' + c.add_player.name + ': ' + (pick.value ? name : 'nobody') + '.' + (more ? ' ' + more : '');
        }});
      }));
  };
  // What makes a claim fail stands below all the pending claims, and each claim has a mark whose room is always kept: a warning
  // that comes or goes with a change made elsewhere moves no claim and none of its buttons.
  const warned = open.filter(c => warnings.has(c));
  const card = (c, i, list) => el('div', {class: 'notice spread', 'data-claim': c.add_player.name, 'data-rank': c.rank, ...focused(c)},
    el('div', {}, el('span', {class: 'teamline'}, el('strong', {}, '#' + c.rank), avatar(c.add_player, 28), link(['player', c.add_player.player_id], {class: 'plink'}, c.add_player.name)), c.drop_player ? el('span', {class: 'muted'}, ' · drop ' + c.drop_player.name) : null,
      el('div', {class: 'muted'}, 'Runs ', timeEl(c.run_at), ' ', el('span', {class: 'claim-mark' + (warnings.has(c) ? '' : ' off'), 'data-claim-mark': '', 'aria-hidden': warnings.has(c) ? false : 'true'}, '⚠ Can fail')), roster ? dropForm(c) : null),
    el('div', {class: 'row', 'data-key': c.claim_id}, can(T.updateClaim) && i > 0 ? button('Move up', {'data-action': 'claim-up'}, () => write(T.updateClaim, {id: c.claim_id, patch: {rank: c.rank - 1}}, {box, done: 'Claim moved up.'})) : null,
      can(T.updateClaim) && i < list.length - 1 ? button('Move down', {'data-action': 'claim-down'}, () => write(T.updateClaim, {id: c.claim_id, patch: {rank: c.rank + 1}}, {box, done: 'Claim moved down.'})) : null,
      can(T.cancelClaim) ? button('Cancel claim', {class: 'danger', 'data-action': 'cancel-claim'}, async () => {
        if (await confirmDialog({act: [T.cancelClaim, {id: c.claim_id}], title: 'Cancel this claim?', text: 'Your claim for ' + c.add_player.name + ' will not run.', ok: 'Cancel claim', dismiss: 'Keep claim'})) write(T.cancelClaim, {id: c.claim_id}, {box, done: 'Claim cancelled.'});
      }) : null));
  return paint(el('h2', {class: 'title'}, 'Waiver claims'), readOnlyNote(), changing && !roster ? unread('Your roster, which a change of a claim’s drop needs and which shows whether a claim can fail,', {'data-part-missing': 'roster'})
    : roster && !locks ? unread('Your lineup for the week of the waiver run, which shows whether a claim’s player to drop is a locked starter then,', {'data-part-missing': 'lineup'}) : null, box,
    // A claim's rank is its place among the claims for the same waiver run, so with claims for more than one run each run
    // is a group of its own, ranked from #1, and Move up and Move down stay inside it.
    el('section', {class: 'card pad', 'data-pending-claims': ''}, el('h3', {}, 'Pending, in rank order'), !open.length ? el('p', {class: 'muted', 'data-empty': ''}, 'No pending claims. Claim a player on waivers from Players.')
      : runsOf(open).length === 1 ? open.map(card) : runsOf(open).flatMap(group => [el('h4', {'data-claim-run': group[0].run_at}, 'For the waiver run of ', timeEl(group[0].run_at)), ...group.map(card)]),
      warned.length ? el('div', {'data-claim-warnings': ''}, el('strong', {}, 'Claims that can fail as things stand'),
        ...warned.map(c => el('p', {class: 'claim-warning', id: 'claim-warning-' + (open.indexOf(c) + 1)}, 'Claim for ' + c.add_player.name + ': ', el('span', {'data-claim-warning': c.add_player.name}, warnings.get(c))))) : null),
    el('section', {class: 'card pad'}, el('h3', {}, 'Past claims'), past.length ? past.map(c => el('div', {class: 'notice spread', 'data-past-claim': c.add_player.name, ...focused(c)},
      el('span', {class: 'teamline'}, avatar(c.add_player, 28), link(['player', c.add_player.player_id], {class: 'plink'}, c.add_player.name), c.drop_player ? el('span', {class: 'muted'}, ' · drop ' + c.drop_player.name) : null),
      el('span', {class: 'row'}, statusBadge(c.status), c.reason ? el('small', {class: 'muted'}, REASON[c.reason] || label(c.reason)) : null, c.decided_at ? timeEl(c.decided_at) : null))) : el('p', {class: 'muted'}, 'None yet.')));
}

// ---------- Fantasy: trades ----------
// trades.list gives each player's season average and injury status as they are now, so a decided offer's card, which is
// about an earlier day, says "now" beside both.
const gives = (list, title, attrs = {}, decided = false) => el('div', attrs, el('h4', {}, title), ...list.map(p => el('div', {class: 'row'}, avatar(p, 24), playerLink(p),
  el('span', {class: 'muted'}, p.positions.join('/') + ' · ' + p.team.abbreviation + ' · ' + (decided ? 'season average now ' : '') + avg(p.season.fantasy_points) + ' FPTS'),
  decided && injury(p.injury_status) ? statusBadge(p.injury_status, label(p.injury_status) + ' now') : injury(p.injury_status),
  p.season.hidden_games_left_out ? el('small', {class: 'hidden-score'}, '(' + plural(p.season.hidden_games_left_out, 'unseen game') + ' left out)') : null)));
async function showTrades(r) {
  if (!account.fantasy_team) return noTeam();
  // The account's roster (its size and who is locked) is read with the page, so a trade that would take it past the
  // roster's limit offers a choice of players to drop (Accept, and the trade form), as Tallyhorn requires.
  // The pending claims are read too, for the Accept dialog's drop list: a player dropped there is named with each pending offer
  // or claim that counts on him (dropWarnings), as Drop on My Team does.
  const [{offers}, {fantasy_league: fl}, ownRoster, openClaims] = await Promise.all([call(T.trades, {}), call(T.fantasy), softPart(call(T.roster), () => null),
    can(T.respond) ? softPart(call(T.claims, {status: ['pending']}), () => null) : null]), box = errorBox();
  const pending = openClaims ? {offers: offers.filter(o => o.status === 'pending'), claims: openClaims.claims} : null;
  const room = ownRoster?.roster;
  // Players the account can drop in a trade: its own, not leaving in it, and not locked in a starting slot this week.
  const droppable = leaving => room ? room.players.filter(p => !leaving.includes(p.player_id) && !(p.slot && p.locked)) : [];
  const dropList = (players, name, onchange, notes) => el('fieldset', {class: 'drop-pick', 'data-drop-pick': name}, el('legend', {}, 'Players to drop'),
    ...players.flatMap(p => [el('label', {class: 'row'}, el('input', {type: 'checkbox', name, value: p.player_id, 'aria-label': 'Drop ' + p.name, ...(onchange ? {onchange} : {})}),
      avatar(p, 24), el('span', {}, p.name, ' ', el('small', {class: 'muted'}, p.positions.join('/') + ' · ' + p.team.abbreviation + (p.slot ? ' · ' + p.slot : ' · bench')))), ...(notes ? notes(p) : [])]));
  // How many players over the most the roster would be after a trade: 0 when it has room for all of them.
  const over = (gives, gets) => room ? Math.max(0, room.roster_count - gives + gets - room.roster_max) : 0;
  const players = n => plural(n, 'player');
  // A trade drops exactly the players it needs to keep the roster within its most. Send offer and the Accept dialog
  // refuse more drops than that (as they refuse fewer), name how many it needs, and send nothing. A trade needs at most
  // TRADE_SIDE_MAX drops (a team gets at most that many players), so the drops stay within what trades.propose and
  // trades.respond take.
  const extraDrops = (need, chosen) => chosen > need ? 'This trade needs ' + players(need) + ' dropped. Untick ' + players(chosen - need) + ' first.' : null;
  const incoming = offers.filter(o => o.direction === 'incoming' && o.status === 'pending'), outgoing = offers.filter(o => o.direction === 'outgoing' && o.status === 'pending');
  const past = offers.filter(o => o.status !== 'pending');
  // #/trades/offer/<offer> opens the page on that offer (from a notice): it is marked, its section opened and scrolled to.
  // #/trades/<team> opens the trade form with that team.
  const focus = r.args[0] === 'offer' ? r.args[1] : null;
  if (focus && !offers.some(o => o.offer_id === focus)) throw notFound('There is no such offer.', true);
  if (r.args[0] && r.args[0] !== 'offer' && r.args.length > 1) throw notFound();
  const partnerOk = !r.args[0] || r.args[0] === 'offer' || fl.teams.some(t => !t.own && t.fantasy_team_id === r.args[0]);
  // Each card shows what the trade does to both rosters: the players you get and give, the players you drop with it (named
  // in the offer, or chosen when you accepted) and those the other team drops, whether it is pending, done or failed. A
  // failed trade says why. Another team's offer reads "offers" while it is pending and "offered" after.
  // Only a pending offer says when it expires. A decided one shows, after its status, when it was decided, and an expired
  // one when it expired, so a past offer never reads as still open.
  const offerTime = o => {
    const at = o.status === 'pending' || o.status === 'expired' ? o.expires_at : o.decided_at;
    return at ? el('small', {class: 'muted', 'data-offer-time': o.status === 'pending' ? 'expires' : o.status}, ...(o.status === 'pending' ? ['Expires ', timeEl(at)] : [timeEl(at)])) : null;
  };
  const offerCard = o => {
    const incoming = o.direction === 'incoming', other = incoming ? o.proposer : o.recipient;
    const yourDrops = incoming ? o.recipient_drops : o.proposer_drops, theirDrops = incoming ? o.proposer_drops : o.recipient_drops;
    const decided = o.status !== 'pending';
    const failed = o.status === 'failed' ? el('p', {class: 'notice-line', 'data-failure': ''}, (o.recipient.fantasy_team_id === account.fantasy_team.fantasy_team_id ? 'You' : o.recipient.name)
      + ' accepted, but the trade failed: ' + (TRADE_FAILED[o.failure_reason] || 'it could not be completed') + '.') : null;
    return el('article', {class: 'card offer', 'data-offer': o.direction, 'data-offer-from': o.proposer.name, 'data-status': o.status, 'data-key': o.offer_id,
    ...(o.offer_id === focus ? {'data-focus': '', tabindex: '-1'} : {})},
    el('div', {class: 'spread'}, el('strong', {class: 'teamline'}, teamTile(other, 24), incoming ? o.proposer.name + (o.status === 'pending' ? ' offers' : ' offered') : 'Your offer to ' + o.recipient.name),
      el('span', {class: 'row'}, statusBadge(o.status), offerTime(o))),
    o.note ? el('p', {class: 'muted'}, '“' + o.note + '”') : null,
    failed,
    el('div', {class: 'sides'}, gives(incoming ? o.proposer_gives : o.recipient_gives, 'You get', {}, decided), gives(incoming ? o.recipient_gives : o.proposer_gives, 'You give', {}, decided),
      theirDrops.length ? gives(theirDrops, other.name + ' drops', {class: 'their-drops', 'data-drops': 'theirs'}, decided) : null,
      yourDrops.length ? gives(yourDrops, 'You drop', {class: 'own-drops', 'data-drops': 'own'}, decided) : null),
    o.status === 'pending' ? el('div', {class: 'row'},
      o.direction === 'incoming' && can(T.respond) ? [button('Accept', {class: 'primary', 'data-action': 'accept'}, async () => {
        // An offer that would take the roster past its limit needs drops: the dialog lists the players who can go and
        // stays open until enough are chosen; Tallyhorn checks the same and keeps the offer pending otherwise.
        const leaving = o.recipient_gives.map(p => p.player_id), need = over(leaving.length, o.proposer_gives.length);
        // Each player offered as a drop is named with the pending offers and claims that count on him (dropWarnings).
        const choices = need > 0 ? dropList(droppable(leaving), 'accept-drop', null, pending ? p => dropWarnings(pending, p) : null) : null;
        const before = acceptDrops.get(o.offer_id), ticked = before && before.players === offerPlayers(o) ? before.ticked : [];
        if (choices) for (const i of choices.querySelectorAll('input')) i.checked = ticked.some(p => p.player_id === i.value);
        const chosen = () => choices ? [...choices.querySelectorAll('input:checked')].map(i => i.value) : [];
        const body = choices ? el('div', {}, el('p', {'data-drop-need': String(need)}, 'Your roster would have ' + (room.roster_max + need) + ' players, and the most is ' + room.roster_max + '. Choose ' + players(need) + ' to drop.'),
          pending ? null : el('p', {'data-drop-warning': 'unread'}, PENDING_UNREAD), choices) : null;
        const check = () => extraDrops(need, chosen().length) || (need > chosen().length ? 'Choose ' + players(need - chosen().length) + (chosen().length ? ' more' : '') + ' to drop.' : null);
        if (await confirmDialog({act: [T.respond, {id: o.offer_id, response: 'accept'}], title: 'Accept the offer from ' + o.proposer.name + '?', text: 'The players change teams at once and go to the other team’s bench.', ok: 'Accept offer', okClass: 'primary', body, check})) {
          const drops = chosen();
          acceptDrops.set(o.offer_id, {from: o.proposer.name, players: offerPlayers(o), ticked: room ? room.players.filter(p => drops.includes(p.player_id)) : []});
          write(T.respond, {id: o.offer_id, patch: {response: 'accept', ...(drops.length ? {drop_player_ids: drops} : {})}}, {box, done: 'Offer accepted. The players have changed teams.',
            then: () => { acceptDrops.delete(o.offer_id); return refresh({keepStatus: true}); }});
        } else if (dialog.returnValue !== 'cancel' && chosen().length) {
          // Escape keeps the ticks for the next opening; they do not stop the page from being updated. Cancel drops them.
          const drops = chosen();
          acceptDrops.set(o.offer_id, {from: o.proposer.name, players: offerPlayers(o), ticked: room.players.filter(p => drops.includes(p.player_id)), aside: true});
        } else acceptDrops.delete(o.offer_id);
      }), button('Reject', {class: 'danger', 'data-action': 'reject'}, () => write(T.respond, {id: o.offer_id, patch: {response: 'reject'}}, {box, done: 'Offer rejected.'}))] : null,
      o.direction === 'outgoing' && can(T.cancelTrade) ? button('Cancel offer', {class: 'danger', 'data-action': 'cancel-offer'}, async () => {
        if (await confirmDialog({act: [T.cancelTrade, {id: o.offer_id}], title: 'Cancel your offer?', text: 'Your offer to ' + o.recipient.name + ' will be withdrawn.', ok: 'Cancel offer'})) write(T.cancelTrade, {id: o.offer_id}, {box, done: 'Offer cancelled.'});
      }) : null) : null);
  };
  let proposeForm = null;
  if (can(T.propose)) {
    const others = fl.teams.filter(t => !t.own), to = r.args[0] !== 'offer' && others.some(t => t.fantasy_team_id === r.args[0]) ? r.args[0] : others[0].fantasy_team_id;
    const rosters = await softPart(Promise.all([list(T.search, {fantasy_team_id: account.fantasy_team.fantasy_team_id}, 'players'), list(T.search, {fantasy_team_id: to}, 'players')]), () => null);
    if (!rosters) proposeForm = el('section', {class: 'card pad', 'data-propose': ''}, el('h3', {}, 'Propose a trade'), unread('The rosters for a trade', {'data-part-missing': 'propose'}));
    else {
    const [mine, theirs] = rosters;
    const pickTeam = select('recipient', others.map(t => [t.fantasy_team_id, t.name + ' (' + t.manager_name + ')']), to, {'aria-label': 'Trade with', 'data-goes': ''});
    handle(pickTeam, 'change', () => choose('select[name=recipient]', 'trades', pickTeam.value));
    // Both rosters side by side, as on ESPN Fantasy's trade screen: each player with his season averages, and a
    // running total of what each side gives.
    const sums = {give: el('p', {class: 'trade-sum', 'data-trade-sum': 'give'}), get: el('p', {class: 'trade-sum', 'data-trade-sum': 'get'})};
    const sideTable = (players, name, title, team) => {
      const rows = players.map(p => el('tr', {'data-trade-player': p.name},
        el('td', {}, el('input', {type: 'checkbox', name, value: p.player_id, 'aria-label': (name === 'give' ? 'Give ' : 'Get ') + p.name, onchange: total})),
        el('td', {class: 'stick'}, el('span', {class: 'teamline'}, avatar(p, 32), el('span', {}, playerLink(p), el('br'), el('small', {class: 'muted'}, p.positions.join('/') + ' · ' + p.team.abbreviation)), injury(p.injury_status))),
        ...[String(p.season.games_played), avg(p.season.points), avg(p.season.rebounds), avg(p.season.assists), avg(p.season.fantasy_points)].map(x => el('td', {class: 'num'}, x))));
      return el('div', {class: 'card scroll trade-side', 'data-trade-side': name}, el('h4', {class: 'teamline'}, team ? teamTile(team, 24) : null, title),
        el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', {class: 'stick'}, 'Player'), ...['GP', 'PTS', 'REB', 'AST', 'FPTS'].map(x => el('th', {class: 'num'}, x)))), el('tbody', {}, ...rows)), sums[name]);
    };
    const checked = name => [...proposeForm.querySelectorAll('input[name=' + name + ']:checked')].map(i => i.value);
    const byId = new Map([...mine.items, ...theirs.items].map(p => [p.player_id, p]));
    // Getting more players than the account gives can take its roster past the limit, and the form then lists the players
    // it can drop (not those it gives, no locked starter), with how many are needed: as on ESPN Fantasy and as Tallyhorn
    // requires, Send offer is refused until enough are ticked, and the ones chosen go with the offer.
    const dropBox = el('div', {'data-propose-drops': ''}), dropNote = el('p', {}), dropKey = {value: null};
    function total() {
      for (const name of ['give', 'get']) {
        const ps = checked(name).map(id => byId.get(id)), fp = ps.reduce((s, p) => s + (p.season.fantasy_points || 0), 0);
        sums[name].textContent = ps.length ? (name === 'give' ? 'You give ' : 'You get ') + plural(ps.length, 'player') + ', ' + avg(fp) + ' fantasy points a game together.' : (name === 'give' ? 'Choose players to give.' : 'Choose players to get.');
      }
      const give = checked('give'), need = over(give.length, checked('get').length), key = need > 0 ? need + ':' + give.join(',') : '';
      let opened = false;
      // The list is drawn again only when it changes (the players given, or how many must go), so a tick in it keeps its focus.
      if (key !== dropKey.value) {
        const kept = new Set(checked('propose-drop')), opens = !dropKey.value && dropBox.isConnected && !restoring;
        dropKey.value = key;
        if (!key) dropBox.replaceChildren();
        else {
          const pick = dropList(droppable(give), 'propose-drop', total);
          for (const i of pick.querySelectorAll('input')) i.checked = kept.has(i.value);
          dropBox.replaceChildren(dropNote, pick);
          opened = opens;   // below the rosters: it comes into view
        }
      }
      if (key) {
        if (opened) requestAnimationFrame(() => { dropBox.scrollIntoView({block: 'nearest'}); settling(); stir(); });
        const short = need - checked('propose-drop').length;
        dropNote.dataset.dropNeed = String(need);
        dropNote.textContent = 'With this trade your roster would have ' + (room.roster_max + need) + ' players, and the most is ' + room.roster_max + '. Choose ' + players(need) + ' to drop'
          + (short > 0 ? ' before you send the offer.' : short < 0 ? ', not ' + (need - short) + '.' : '.');
      }
    }
    const theirName = others.find(t => t.fantasy_team_id === to).name;
    const proposeBox = el('div', {class: 'trade-sides'}, sideTable(mine.items, 'give', 'You give: ' + account.fantasy_team.name, account.fantasy_team), sideTable(theirs.items, 'get', 'You get: ' + theirName, others.find(t => t.fantasy_team_id === to)));
    const dropsChosen = () => dropKey.value ? checked('propose-drop') : [];
    const dropsNeeded = () => dropKey.value ? Number(dropNote.dataset.dropNeed) : 0;
    const dropsMissing = () => Math.max(0, dropsNeeded() - dropsChosen().length);
    // An offer moves at most TRADE_SIDE_MAX players each way (trades.propose takes that many to give and to get): with more
    // ticked, Send offer says which side is over and by how many, and sends nothing.
    const tooMany = () => [['give', 'to give'], ['get', 'to get']].filter(([name]) => checked(name).length > TRADE_SIDE_MAX)
      .map(([name, what]) => players(checked(name).length - TRADE_SIDE_MAX) + ' ' + what).join(' and ');
    // The form's key names the trade partner, so ticks kept over a redraw (keepChoices) only come back for the same team.
    proposeForm = el('section', {class: 'card pad', 'data-propose': '', 'data-draft': 'propose:' + to, 'data-key': 'propose:' + to}, el('h3', {}, 'Propose a trade'), field('Trade with', pickTeam), proposeBox, dropBox,
      button('Send offer', {class: 'primary', 'data-action': 'propose'}, () => !checked('give').length && !checked('get').length
        ? stop('Tick at least one player to give or to get first.', 'choose_players', box)
        : tooMany() ? stop('An offer can move at most ' + TRADE_SIDE_MAX + ' players each way. Untick ' + tooMany() + ' first.', 'too_many_players', box)
        : extraDrops(dropsNeeded(), dropsChosen().length) ? stop(extraDrops(dropsNeeded(), dropsChosen().length), 'too_many_drops', box)
        : dropsMissing() ? stop('With this trade your roster would have ' + (room.roster_max + Number(dropNote.dataset.dropNeed)) + ' players, and the most is ' + room.roster_max + '. Tick ' + players(dropsMissing()) + (dropsChosen().length ? ' more' : '') + ' to drop first.', 'choose_drops', box)
        : write(T.propose, {recipient_team_id: pickTeam.value, give_player_ids: checked('give'), get_player_ids: checked('get'), ...(dropsChosen().length ? {drop_player_ids: dropsChosen()} : {})}, {box, done: 'Offer sent.', then: async () => { const shown = await refresh({keepStatus: true}); if (!shown.redrawn) return shown; const h = document.querySelector('#your-offers'); h?.after(el('p', {class: 'muted', role: 'status', 'data-offer-sent': ''}, 'Offer sent.')); h?.scrollIntoView({block: 'start'}); if (h) { h.tabIndex = -1; h.focus({preventScroll: true}); } return shown;}})));
    total();
    }
  }
  // What became of the drops ticked in an Accept dialog whose write was refused, for the status line (sayNotKept): each is
  // kept while the same offer is pending and the dialog still lists him. When the offer has gone, the line says that.
  const dialogChoices = () => [...acceptDrops].flatMap(([id, was]) => {
    const now = offers.find(x => x.offer_id === id), o = now && now.status === 'pending' && offerPlayers(now) === was.players ? now : null;
    if (!o) {
      acceptDrops.delete(id);
      return [{note: ' The offer from ' + was.from + (now?.status === 'expired' ? ' has expired' : now?.status === 'pending' ? ' was made again' : ' is no longer open') + (was.ticked.length ? ', so the players ticked to drop were not kept.' : '.')}];
    }
    const leaving = o.recipient_gives.map(p => p.player_id), listed = over(leaving.length, o.proposer_gives.length) > 0 ? droppable(leaving) : [];
    const still = was.ticked.filter(p => listed.some(x => x.player_id === p.player_id));
    if (still.length) acceptDrops.set(id, {...was, ticked: still}); else acceptDrops.delete(id);
    return was.ticked.map(p => ({chosen: true, dialog: true, label: 'Drop ' + p.name, ...(still.includes(p) ? {outcome: 'kept'} : {})}));
  });
  return Object.assign(paint(el('h2', {class: 'title'}, 'Trades'), partnerOk ? null : addressNote('That fantasy team is not in your league, so the trade form shows another team.'), readOnlyNote(),
    can(T.respond) && !openClaims ? unread('Your pending waiver claims, which Accept checks,', {'data-part-missing': 'claims'}) : null, box,
    el('h3', {}, 'Offers to you'), incoming.length ? incoming.map(offerCard) : el('p', {class: 'muted', 'data-empty': ''}, 'No pending offers.'),
    el('h3', {id: 'your-offers'}, 'Your offers'), outgoing.length ? outgoing.map(offerCard) : el('p', {class: 'muted'}, 'No pending offers of yours.'),
    proposeForm,
    closesOnEscape(el('details', {class: 'card pad', open: past.some(o => o.offer_id === focus) ? '' : false}, el('summary', {}, 'Past offers (' + past.length + ')'), ...past.map(offerCard)))), {dialogChoices});
}

// ---------- Fantasy: league standings and waiver order ----------
// Before the fantasy season's first week (a clock before the 2026-27 draft): a sentence in place of the week number, and
// a note that rosters fill at the draft.
const preseasonNote = fl => fl.current_week == null && fl.weeks[0] ? el('p', {class: 'notice-line muted', 'data-preseason': ''},
  'The fantasy season has not started: rosters fill at the league\'s draft, and week 1 begins ' + day(fl.weeks[0].starts_on) + '.') : null;
async function showLeague() {
  if (!account.fantasy_team) return noTeam();
  const {fantasy_league: fl} = await call(T.fantasy);
  return paint(el('h2', {class: 'title'}, fl.name),
    fl.current_week == null ? preseasonNote(fl) : el('p', {class: 'muted'}, 'Week ' + fl.current_week + ' · next waiver run ', timeEl(fl.next_waiver_run_at)),
    el('div', {class: 'cols'},
      el('div', {class: 'card scroll', 'data-fantasy-standings': ''}, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Team'), el('th', {}, 'Manager'), el('th', {class: 'num'}, 'W-L-T'), el('th', {class: 'num'}, 'Roster'))),
        el('tbody', {}, ...[...fl.teams].sort((a, b) => b.wins - a.wins || a.losses - b.losses).map(t => el('tr', {}, el('td', {}, el('span', {class: 'teamline'}, teamTile(t, 24), el('strong', {}, t.name), t.own ? ' (you)' : '')), el('td', {}, t.manager_name),
          el('td', {class: 'num'}, t.wins + '-' + t.losses + '-' + t.ties), el('td', {class: 'num'}, String(t.roster_count))))))),
      el('section', {class: 'card pad', 'data-waiver-order': ''}, el('h3', {}, 'Waiver order'), el('ol', {}, ...fl.waiver_order.map(t => el('li', {}, el('span', {class: 'teamline'}, teamTile(t, 22), t.name)))))));
}

const VIEWS = {scores: showScores, watch: showWatch, game: showGame, standings: showStandings, injuries: showInjuries, calendar: showCalendar, club: showClub, player: showPlayer, settings: showSettings, alerts: showAlerts,
  notices: showNotices, credits: showCredits, team: showTeam, matchup: showMatchup, players: showPlayers, claims: showClaims, trades: showTrades, league: showLeague};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and assistive tools can
// tell when a navigation or write has finished.
let ticket = 0, renders = 0;
function rendered() {
  root.dataset.rendered = location.hash; root.dataset.renders = String(++renders);
  shownEntry = entry;
  if (scrollNext) {
    scrollNext = false;
    if (arrival) putPlace(arrival); else window.scrollTo(0, 0);
    if (!arrival || arrival.focus) showSorted();
  }
}
// A part drawn after the page can make it longer: a place it could not reach before is reached then, unless the person has
// scrolled meanwhile.
function reachPlace() { if (placed && Math.round(window.scrollY) === placed.y && placed.y !== placed.at.y) putPlace(placed.at, false); }
const LOADING = {scores: 'scores', watch: 'where to watch', game: 'the game', standings: 'the standings', injuries: 'the injury report', calendar: 'the league calendar', club: 'the team', player: 'the player', settings: 'your settings',
  alerts: 'your alerts', notices: 'your notices', team: 'your team', matchup: 'the matchup', players: 'the players', claims: 'your claims', trades: 'your trades', league: 'the fantasy league', credits: 'the picture credits'};
// Opening another page shows at once which page is coming: the navigation marks its section and the old page's
// content gives way to a loading panel, so the highlighted section and the content never disagree. A refresh of the
// same page keeps its content until the new one is ready.
// Whether the page shows the content of the address it drew last, rather than another page's loading panel or failure
// (as after another page's link, then this one's again before the other page was drawn).
const drawnHere = () => root.dataset.rendered === location.hash && !page.querySelector('[data-loading], [data-load-failed]');
function showLoading(r) {
  if (!account) return;
  // A refresh of the page shown keeps its content (its tabs and tab title are put back if another page's had replaced
  // them); any other load, going back to a page whose content another page's loading panel has replaced included,
  // shows this page's own loading panel under its own tabs.
  if (drawnHere()) { if (navFor !== location.hash) { renderHeader(r); if (shownTitle) document.title = shownTitle; } return; }
  renderHeader(r);
  page.replaceChildren(el('div', {class: 'loading', 'data-loading': r.view, role: 'status'}, el('span', {class: 'spinner', 'aria-hidden': 'true'}), 'Loading ' + (LOADING[r.view] || 'the page') + '…',
    el('div', {class: 'skeleton', 'aria-hidden': 'true'}, el('i'), el('i'), el('i'), el('i'))));
}
// A page that could not be drawn says why in its place: Try again, or, once the session has ended, Reload page.
// Try again is offered only when trying again can help (a busy or slow Host, a lost connection); a refusal that would be
// given again the same way offers the way back to Scores instead. An access link that is no longer valid offers nothing:
// only the link the Host printed opens the page again.
const RETRY = ['busy', 'timed_out', 'connection_lost', 'request_failed'];
const loadFailed = error => {
  const ended = error.code === 'session_expired', invalidLink = error.code === 'link_invalid';
  return el('div', {class: 'empty', 'data-load-failed': '', ...(error.code === 'busy' ? {'data-busy': ''} : {}), ...(ended ? {'data-session-ended': ''} : {}), ...(invalidLink ? {'data-link-invalid': ''} : {})},
    el('h3', {}, error.code === 'busy' ? 'Tallyhorn is busy right now' : ended || invalidLink ? 'Your session has ended' : 'This page could not be loaded'), el('p', {}, error.message),
    ended ? el('button', {type: 'button', class: 'primary', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload page')
      : invalidLink ? null
      : RETRY.includes(error.code) || /^http_/.test(error.code || '') ? el('button', {type: 'button', class: 'primary', 'data-action': 'retry', onclick: () => refresh()}, 'Try again')
      : link(['scores'], {class: 'btn primary', 'data-action': 'go-scores'}, 'Go to Scores'));
};
const failedTitle = error => (error.code === 'busy' ? 'Busy' : ENDS_PAGE.includes(error.code) ? 'Session ended' : 'Not loaded') + ' · Tallyhorn';
// An ended session or access link: the page gives way to the calm view, and the status line says the same.
function endPage(error) { renderNav(route()); fail(error); page.replaceChildren(loadFailed(error)); document.title = failedTitle(error); }
// Moving to another page reuses the state version that the last read of the account found (at a page load, after a
// write, or by the idle check every 3 s) while that read is under FRESH_MS old, so a page change reads neither the
// account nor the tool list again, and the reads kept for that version (the league, the services, the current day) are
// not repeated. The new page is still checked before it is shown: every read it sends reports the version it saw, so
// when one saw another version (something changed meanwhile) the page is read again from the account; when all its
// reads were kept ones, the account is read once to check the version. A reload of the same page (Refresh, Try again),
// a write and a redraw after a change always read the account first.
const FRESH_MS = 5000;
let versionReadAt = 0;
// The version the content on the page was drawn at. A write is checked against it, never against the version of a read
// that failed before the page was drawn again.
let drawnVersion = null;
// refresh() answers whether it redrew the page from a new read: {redrawn: true}; {redrawn: false, error} when a read
// failed (the status line then says so, and the page keeps what it showed or shows the failure); or SUPERSEDED when a
// newer page load started meanwhile. Callers say their own words (a write's, "Updated with the latest changes.") only
// after a redraw.
const SUPERSEDED = Object.freeze({redrawn: false, superseded: true});
// Whether the last render replaced a standing page with Not found because its record had gone: the status line then
// says so, once the page has been redrawn (never before).
let goneShown = false;
// Said once, when choices not sent were dropped because Tallyhorn's records started over.
const STARTED_OVER = ' Tallyhorn’s records were started over, so what you had chosen and not sent was cleared.';
let overSaid = '';
async function refresh({keepStatus = false, background = false, nav = false, acc: given = null, keep = true, choices = null} = {}) {
  const mine = ++ticket, r = route(), shownAt = pageVersion, words = wordsStay, since = touches;
  wordsStay = false;
  // Refresh clears the choices of the page it stands on. A page that could not be drawn shows none, so they stay.
  if (!drawnHere()) keep = true;
  if (!entry) { entry = history.state?.entry || crypto.randomUUID(); history.replaceState({entry}, ''); }
  let kept = choices || keepChoices(r, {all: keep, words});
  // Another page, or a read that keeps nothing: what became of earlier choices no longer concerns the page.
  if (!keep || root.dataset.view !== r.view) { lastKept = []; replaced.clear(); acceptDrops.clear(); }
  if (!keep) for (const name of [...drafts.keys()]) if (DRAFTS_OF[r.view]?.test(name)) drafts.delete(name);
  goneShown = false; loadingTicket = mine;
  if (!account) renderNav(r);   // before any read, so a failed first load still has its tabs
  loading(true);
  showLoading(r);
  // The status line never says "Up to date." while the page is being read: it says what is loading. While a write is
  // pending, its "Saving…" (or its refusal being read) stays instead, and a load never says "Loading…" over it: a
  // redirect after a write (Save closes a panel onto the list) shows the loading panel under "Saving…", and the write's
  // own sentence follows once the page is drawn.
  const opening = !!account && !drawnHere();
  if (!background && !busy && (!keepStatus || opening)) say(!opening && drawnHere() ? 'Checking for changes…' : 'Loading ' + (LOADING[r.view] || 'the page') + '…');
  try {
    // The run's policy decides which tools the page may use; it does not change while the page is open.
    if (!tools.size) tools = new Set((await retrying(() => request('/api/tools'), true)).tools.map(t => t.name));
    const reuse = !given && nav && account && pageVersion && Date.now() - versionReadAt < FRESH_MS;
    const acc = given || (reuse ? null : await send(T.account, {}));
    readsSent = 0; newerSeen = false; partsMissing = 0;
    if (mine !== ticket) return SUPERSEDED;
    if (acc) { account = acc.account; pageVersion = acc.version; versionReadAt = Date.now(); }
    let over = false;
    if (draftsRun !== pageVersion.epoch) { if (draftsRun !== null) { over = true; if (startedOver()) overSaid = STARTED_OVER; if (!busy) store.drop(); kept = []; } else draftStore.take(); draftsRun = pageVersion.epoch; }
    if (ZONE !== account.time_zone) { ZONE = account.time_zone; formats.clear(); }
    renderHeader(r);
    root.dataset.view = VIEWS[r.view] ? r.view : 'not-found';
    // The current day comes from one games.list read that the address takes nothing from: when it cannot be read, the
    // page uses the account zone's date today and says the page is not complete.
    const current = await softPart(currentDay(), () => localDate(new Date().toISOString()));
    if (mine !== ticket) return SUPERSEDED;
    today = current;
    // The strip's games are read once the page is on screen (first, in a redraw by the background check); a strip that
    // cannot be read keeps its last content.
    const stripRead = () => list(T.games, {from_date: addDays(current, -1) || current, to_date: current}, 'games').then(x => x.items, () => null);
    deferred = [];
    // An address Tallyhorn has no page for shows the not-found state, never another page under no section.
    let content, missing = !VIEWS[r.view];
    if (!missing) {
      try { content = await VIEWS[r.view](r); }
      catch (error) {
        // Not found applies while a page is being opened. On a page already standing (Refresh, a redraw after a change,
        // a write refused as stale) a refused read keeps the page, with the status line saying so, except when the
        // record the address names is gone (deleted elsewhere, or the run was reset): then the page is Not found too.
        const standing = drawnHere();
        if (error.code !== 'not_found' || (standing && !error.gone)) throw error;
        missing = error.say || true;  // only the page's own sentences, never the App's message
        goneShown = standing;
      }
    }
    // A newer page load (a link followed while this page's reads were out) owns the page now: this one paints nothing,
    // neither its content nor its Not found, title or render mark.
    if (mine !== ticket) return SUPERSEDED;
    if (missing) {
      content = titled('Not found', paint(el('h2', {class: 'title'}, 'Not found'), el('div', {'data-not-found': ''}, empty('Nothing here', !VIEWS[r.view]
        ? 'Tallyhorn has no page at this address. Check the link, or start from Scores.' : typeof missing === 'string' ? missing + ' Check the link, or start from Scores.'
        : 'Tallyhorn has no such game, team or player. Check the link, or start from Scores.')),
        el('p', {}, link(['scores'], {class: 'btn primary'}, 'Go to Scores'))));
    }
    const parts = deferred;
    deferred = [];
    let shown = null;
    if (background) {
      for (const d of parts) { d.node = await d.load(); if (mine !== ticket) return SUPERSEDED; }
      shown = await stripRead();
      if (mine !== ticket) return SUPERSEDED;
    }
    if (reuse) {
      // The reused version is checked before the page is shown (see FRESH_MS).
      const check = newerSeen ? null : readsSent ? {version: pageVersion} : await send(T.account, {});
      if (mine !== ticket) return SUPERSEDED;
      if (!check || versionKey(check.version) !== versionKey(pageVersion)) return refresh({keepStatus, background, keep, choices: kept, ...(check ? {acc: check} : {})});
      versionReadAt = Date.now();
    }
    // A redraw by the background check that could not read a part of the page keeps what the page shows, as for a busy
    // Host: the check counts as failed and the next one tries again.
    if (background && partsMissing) { pageVersion = shownAt; throw Object.assign(Error(MESSAGES.busy), {code: 'busy'}); }
    // Someone started to type or choose while the background check was reading: it leaves the page alone, as it does when it
    // finds that before it reads.
    if (background && !over && holdsChoices()) { pageVersion = shownAt; versionReadAt = 0; return {redrawn: false, held: true}; }
    // On the page shown, what was typed or chosen while this read was running is kept too, and the field keeps the focus.
    let typing = null, before = null;
    if (drawnHere()) {
      before = {...placeNow(), used: background ? refOf(document.activeElement) : null, was: background ? focusKey(document.activeElement) : null};
      kept = keepChoices(r, {all: keep, words, since});
      const f = document.activeElement;
      if (page.contains(f) && f.matches('input, select, textarea')) typing = {key: fieldKey(f), from: f.selectionStart ?? null, to: f.selectionEnd ?? null};
    }
    scrolled();
    if (before && (background || quietly)) lookBefore();
    page.replaceChildren(...content);
    lookedAfter();
    stir();
    drawnVersion = pageVersion; redrawDue = overSince = false; foundQuietly = answered = null;
    // The page is drawn before its scores strip and the parts drawn after it: its own write controls stay disabled, as
    // during the whole load, until everything is read and the page is released (release()), so no write can start
    // while the page is still being read.
    if (!background) loading(true);
    document.title = shownTitle = (content.title || PAGE_NAMES[r.view] || 'Not found') + ' · Tallyhorn';
    unsent = false;
    touched.clear();
    for (const f of page.querySelectorAll('[data-draft] :is(input, select, textarea)')) startedWith.set(f, fieldValue(f));
    kept = [...kept, ...takeDrafts(kept)];
    lastKept = [...kept, ...(content.dialogChoices?.() || [])];
    for (const f of page.querySelectorAll('[data-saved-fields] :is(input, select, textarea)')) drawnWith.set(f, isHidden(f) ? null : fieldValue(f));
    if (background) { for (const d of parts) d.placeholder.replaceWith(...[].concat(d.node).filter(Boolean)); paintStrip(shown); }
    restoreChoices(kept, page);
    if (lastKept.some(k => !k.dialog && isKept(k))) unsent = true;   // the background check leaves kept choices alone
    if (typing?.key) {
      const f = [...page.querySelectorAll('input, select, textarea')].find(x => fieldKey(x) === typing.key);
      f?.focus({preventScroll: true});
      if (f && typing.from !== null) f.setSelectionRange(typing.from, typing.to);
    }
    const focusTarget = page.querySelector('[data-focus]');
    if (focusTarget && scrollNext && !arrival) { scrollNext = false; focusTarget.scrollIntoView({block: 'center'}); focusTarget.focus({preventScroll: true}); }
    if (focusNext) { const target = page.querySelector(focusNext); focusNext = null; if (target?.disabled) focusLater = target; else target?.focus({preventScroll: !!arrival}); }
    // A choice that opened this address keeps the focus at its control (a part drawn after the page can hold it).
    const wanted = nav && scrollNext ? arrival?.focus : null, takeFocus = () => { const n = wanted && page.querySelector(wanted); if (n && !n.disabled) n.focus({preventScroll: true}); return !!n; };
    takeFocus();
    // After a change of page (a link, Back or Forward), the focus never stays on the page body: it goes to the new page's
    // heading, from which the keyboard and a screen reader continue.
    const active = document.activeElement;
    if (nav && !background && !focusLater && (!active || active === document.body || !active.isConnected)) {
      const heading = page.querySelector('h2.title') || page.querySelector('h2, h3');
      if (heading) { heading.tabIndex = -1; heading.focus({preventScroll: true}); }
    }
    rendered();
    // A redraw of the page shown keeps its sideways scroll; one by the background check or after a write keeps its open
    // sections and the control that had the focus too.
    if (before) {
      if (background || busy) for (const d of page.querySelectorAll('details')) if (before.open.includes(sectionName(d))) d.open = true;
      const wide = [...page.querySelectorAll('.scroll')];
      if (keep && wide.length === before.xs.length) wide.forEach((n, i) => { if (before.xs[i]) n.scrollLeft = before.xs[i]; });
      if (before.used && (document.activeElement === document.body || !document.activeElement)) { const n = byRef(before.used); if (n && !n.disabled && inView(n)) n.focus({preventScroll: true}); else refocus(before.was); }
    }
    settling();
    // The page is on screen; the scores strip and the parts drawn after the page follow, before the status line says
    // the page is up to date.
    if (!background) {
      shown = await stripRead();
      if (mine !== ticket) return SUPERSEDED;
      paintStrip(shown);
      for (const d of parts) {
        const node = await d.load();
        if (mine !== ticket) return SUPERSEDED;
        if (!d.placeholder.isConnected) continue;
        const nodes = [].concat(node).filter(Boolean);
        // Write controls in the part stay disabled until the whole page is ready, like the page's own (loading()).
        for (const n of nodes) if (n.querySelectorAll) { for (const b of n.querySelectorAll('[data-write]')) b.disabled = true; lockFields(n); }
        // A choice made in the placeholder meanwhile goes over to the part that takes its place.
        const late = choicesIn(d.placeholder, () => true);
        kept = [...kept.filter(k => !late.some(x => x.key === k.key)), ...late];
        lastKept = [...lastKept.filter(k => !late.some(x => x.key === k.key)), ...late];
        d.placeholder.replaceWith(...nodes);
        for (const n of nodes) if (n.querySelectorAll) restoreChoices(kept, n);
        stir(); reachPlace();
        if (wanted && (document.activeElement === document.body || document.activeElement?.matches('#page h2, #page h3'))) takeFocus();
      }
      placed = null;
    }
    // A write overtaken by this load says its own words now, after this redraw from a later read. While a write is still
    // pending (a link followed during it), the page is not up to date yet: the status line says the write is being saved,
    // and the write's own words follow.
    if (owed && !background) sayOwed();
    else if (busy) { /* the write's own words come next */ }
    else if (partsMissing) { say('Part of this page could not be read just now. Refresh to read it again.', sayNotKept() + sayDrafts()); status.dataset.code = 'part_missing'; }
    else if (goneShown && !keepStatus) { say(MESSAGES.gone); status.dataset.code = 'gone'; }
    else if (!keepStatus) { say('Up to date.', sayNotKept() + sayDrafts() + overSaid); overSaid = ''; }
    failedChecks = 0;
    return {redrawn: true};
  } catch (thrown) {
    if (mine !== ticket) return SUPERSEDED;
    const error = thrown && thrown.code ? thrown : Object.assign(Error(MESSAGES.unexpected), {code: 'unexpected', detail: String(thrown && thrown.message || thrown)});
    // A redraw that the idle check started and that found Tallyhorn busy changes nothing on the page and says nothing:
    // the page keeps the version its content was read at (so the next check redraws it, and a write is checked against
    // what is shown), and the check counts as failed (see checkForChanges).
    if (background && error.code === 'busy') { pageVersion = shownAt; throw error; }
    // A read Tallyhorn refuses as not valid fails the page with the page's own words: "Some fields are missing or not
    // valid" belongs to forms, and a page's read has no fields.
    const shownError = error.code === 'invalid_arguments' ? Object.assign(Error(MESSAGES.read_refused), {code: error.code, detail: error.detail}) : error;
    fail(shownError);
    // On a page that has not rendered this route yet (a navigation, a reload or a direct visit), the failure takes the
    // page's place with Try again, and the tab title says so; a refresh of a page already shown keeps its content and
    // says so on the status line. When Tallyhorn was only busy, the panel says so calmly rather than that the page could
    // not be loaded; once the session has ended, it offers Reload page instead.
    if (ENDS_PAGE.includes(error.code) || !drawnHere()) { page.replaceChildren(loadFailed(shownError)); document.title = failedTitle(shownError); lastKept = []; replaced.clear(); acceptDrops.clear(); }
    // A write overtaken by this load still says its words (its refusal above all), after the failure is shown, and ends
    // there; once the session has ended, the calm view is all the page says.
    if (owed) sayOwed(!ENDS_PAGE.includes(error.code));
    return {redrawn: false, error: shownError};
  } finally {
    if (mine === ticket) { loadingTicket = 0; release(); if (!resumed && !busy && account && !sessionExpired && drawnHere()) resume(); }
  }
}

// ---------- shared state, as Lyra keeps it ----------
// A write whose result is not known is settled also while a dialog is open or a field has the focus. Then nothing is
// redrawn or disabled: the page only says the result, takes over the version its own write made, and is read again when
// the dialog is closed and the field left (redrawDue).
let redrawDue = false, foundQuietly = null;
const underHand = () => { const a = document.activeElement; return dialog.open || (!!a && page.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
async function settleQuietly() {
  const p = unknown, begun = writes, was = await outcome(p);
  if (unknown !== p || busy || writes !== begun || !(was.result || was.stale)) return;
  unknown = null; store.drop(); withdrawn.drop(p.id); versionReadAt = 0; redrawDue = true;
  if (was.result) {
    const v = was.result.version, own = p.args.expected_version;
    if (v && v.epoch === own.epoch && versionKey(drawnVersion) === versionKey(own)) drawnVersion = pageVersion = v;
    const whole = new Set(touched), newer = newerThan(p);
    if (p.tool === T.createAlert || p.tool === T.propose) { answered = p; for (const f of whole) touched.add(f); }
    foundQuietly = p; sayDone(doneText(p, was.result, 1) + newer);
  } else if (p.withdrawn) sayDone(MESSAGES.withdrawn_not_saved);
  else refuse(Object.assign(Error(p.reloaded ? NOT_AFTER_RELOAD + '.' : was.stale.message.replace(SHOWS_CURRENT, '')), {code: was.stale.code, detail: was.stale.detail}));
  const why = dialog.open && dialog.querySelector('[data-dialog-error]');
  if (why && !why.textContent) { why.className = 'muted'; why.textContent = status.textContent; }
}
// While the page is idle it asks Tallyhorn for the state version every 3 s and when the window regains focus. When the
// version has moved (the assistant wrote, a game event or injury update arrived, or time passed), it reads again and
// redraws the page in place. It never interrupts a write or a page load, and never redraws over an open dialog, a field
// being edited or a choice not sent yet: then it only says on the status line that something changed. A browser test
// can pause it by setting #app[data-auto-refresh=off].
const IDLE_CHECK_MS = 3000;
let checking = false, unsent = false, failedChecks = 0;
// A choice made on the page but not sent yet (a ticked box, a picked option, typed words) pauses the idle redraws until
// the page next renders, so they never discard it.
page.addEventListener('input', () => { unsent = true; });
page.addEventListener('change', () => { unsent = true; });
// A choice not sent yet (one kept after a refusal, and the drops kept for an Accept dialog, included), a field being
// edited or an open dialog.
const holdsTicks = () => [...acceptDrops.values()].some(x => x.ticked.length && !x.aside);
function holdsChoices() {
  const a = document.activeElement;
  return unsent || dialog.open || holdsTicks() || (!!a && page.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName));
}
const refreshQuietly = async () => { quietly = true; try { return await refresh({keepStatus: true}); } finally { quietly = false; } };
async function checkForChanges() {
  // The check reads the account's state version only (the status line's need), never the tool list; it pauses while
  // the tab is hidden, and stops for good once the session has ended, until the page is reloaded.
  if (sessionExpired || checking || busy || !account || root.getAttribute('aria-busy') === 'true' || document.hidden || root.dataset.autoRefresh === 'off') return;
  // A choice not sent yet, a field being edited or an open dialog: the check still reads the version, but does not
  // redraw; when the version has moved, the status line says so instead of claiming the page is current.
  const sayHeld = () => { if (!status.dataset.error || status.dataset.code === 'check_failed') { say(MESSAGES.changed_elsewhere); status.dataset.code = 'changed_elsewhere'; } };
  checking = true;
  // An answer that comes back after a write started, or after the page was read again, is older than what the page
  // shows: it is dropped, so the page's version and account never move backwards.
  const sentAt = {writes, version: versionKey(pageVersion)};
  try {
    const r = await send(T.account, {});
    if (busy || loadingTicket || writes !== sentAt.writes || versionKey(pageVersion) !== sentAt.version) return;
    // While the question about that very write is open, nothing is sent for it: the answer decides.
    if (unknown && dialog.open && asking && sameAct(unknown, asking)) return;
    if (unknown && underHand()) { await settleQuietly(); return; }
    if (unknown) { const p = unknown; await settle(r.version); if (p !== unknown || versionKey(r.version) !== versionKey(p.args.expected_version)) return; }
    if (redrawDue && !underHand()) {
      const p = foundQuietly, words = status.textContent, shown = await refreshQuietly();
      // What was chosen after the result was said is still not saved: now the page says so.
      if (p && shown.redrawn && status.textContent === words && status.dataset.done !== undefined && !/not saved yet|has not been sent/.test(words) && lastKept.some(k => k.key?.startsWith(p.record + '|') && !k.dialog && isKept(k)))
        sayDone(words + newerText(p, p.tool === T.createAlert || p.tool === T.propose), sayNotKept());
      return;
    }
    const moved = versionKey(r.version) !== versionKey(pageVersion);
    if (moved && holdsChoices() && (r.version.epoch === pageVersion.epoch || dialog.open || holdsTicks())) sayHeld();
    else if (moved && !busy && root.getAttribute('aria-busy') !== 'true' && root.dataset.autoRefresh !== 'off') {
      // A good check ends an earlier failed one: the page is known to be current again, once redrawn.
      const shown = await refresh({keepStatus: true, background: true, acc: r});
      if (shown.held) sayHeld();
      // Said only now, and only when the page was redrawn from the new read (a failed redraw has said why already).
      if (shown.redrawn && (!status.dataset.error || status.dataset.code === 'check_failed')) { if (goneShown) { say(MESSAGES.gone); status.dataset.code = 'gone'; } else { say('Updated with the latest changes.', sayNotKept() + sayGoneAlerts() + overSaid); overSaid = ''; } }
    } else if (!moved) {
      versionReadAt = Date.now();
      if (status.dataset.code === 'check_failed') say('Up to date.');
    }
    failedChecks = 0;
  } catch (error) {
    if (ENDS_PAGE.includes(error.code)) { endPage(error); return; }
    // The check failed even after its retries (or its redraw found Tallyhorn busy). One failed check is not shown: under
    // sustained load Core's lock can stay busy through a whole chain of retries, and the next check usually gets
    // through. After two failed checks in a row the page keeps what it shows, but the status line no longer says it is
    // up to date; an error the user has not acted on yet stays as it is. The next check tries again.
    if (++failedChecks >= 2 && (!status.dataset.error || status.dataset.code === 'check_failed')) {
      delete status.dataset.done;
      status.textContent = MESSAGES.check_failed; status.dataset.error = 'true'; status.dataset.code = 'check_failed';
    }
  } finally { checking = false; }
}
setInterval(checkForChanges, IDLE_CHECK_MS);
window.addEventListener('focus', checkForChanges);

// ---------- start ----------
// The access link (#access=<token>) opens a session, on a fresh load and when a link is pasted into the tab (see the
// hashchange listener). A link the Host does not accept (an old one, after a restart) keeps the calm view.
async function openSession(token) {
  let go = null; const mine = linkOpen = new Promise(done => { go = done; });
  try { return await openLink(token); }
  finally { if (!leaving) { if (linkOpen === mine) linkOpen = null; go(); } }
}
async function openLink(token) {
  // The choices on the page now, for the case that the link is of this same session.
  if (account && !page.querySelector('[data-loading], [data-load-failed]')) keepDrafts();
  try { if (!await setSession((await request('/session', 'POST', {token})).csrf)) return false; }
  catch (error) {
    sessionExpired = true;
    endPage(['http_403', 'link_invalid'].includes(error.code) ? Object.assign(Error(MESSAGES.link_invalid), {code: 'link_invalid', detail: error.detail}) : error);
    return false;
  }
  sessionExpired = false; failedChecks = 0; tools = new Set(); kept.clear(); keptAt = null; versionReadAt = 0;
  entry = null;
  history.replaceState(null, '', location.pathname + '#/scores');
  return true;
}
// The session (and its request token) is read before the address is: a malformed or unknown address then shows Not
// found, and the next click works, since every call carries the token.
(async () => {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) { if (!await openSession(token)) return; }
  else {
    try { await setSession((await request('/session')).csrf); }
    catch (error) { sessionExpired = true; endPage(error); return; }
  }
  await refresh();
})();
