// Kinodex business page: titles, credits and parental guides, where to watch, the watchlist, diary, reviews and
// lists, availability alerts, corrections and notices for the bound account. Every record comes from Kinodex's
// Agent tools through the shared Web Host (runtime/web/server.cjs); nothing from the fixtures or the dataset is
// embedded here. The pages follow the products a viewer would use for each job: the title page, full credits,
// parents guide, episodes and "Suggest an edit" (IMDb); where to watch, grouped by Stream, Rent and Buy on the
// person's own services, with alerts (JustWatch); the diary, reviews behind a spoiler gate, the watchlist and
// lists (Letterboxd). Kinodex keeps its own name, mark and colours.
import {el} from '/shared/client.js';

const T = {
  search: 'kinodex.titles.search', title: 'kinodex.titles.get', episodes: 'kinodex.episodes.list', person: 'kinodex.people.get',
  credits: 'kinodex.credits.list', guide: 'kinodex.guide.get', offers: 'kinodex.offers.search', forTitle: 'kinodex.offers.for_title',
  services: 'kinodex.services.list', account: 'kinodex.account.get', watchlist: 'kinodex.watchlist.get', diary: 'kinodex.diary.list',
  lists: 'kinodex.lists.list', list: 'kinodex.lists.get', reviews: 'kinodex.reviews.list', alerts: 'kinodex.alerts.list',
  corrections: 'kinodex.corrections.list', notices: 'kinodex.notices.list',
  updateServices: 'kinodex.services.update', saveWatchlist: 'kinodex.watchlist.save', log: 'kinodex.diary.log', updateEntry: 'kinodex.diary.update',
  deleteEntry: 'kinodex.diary.delete', createList: 'kinodex.lists.create', saveList: 'kinodex.lists.save', deleteList: 'kinodex.lists.delete',
  createAlert: 'kinodex.alerts.create', updateAlert: 'kinodex.alerts.update', deleteAlert: 'kinodex.alerts.delete',
  submit: 'kinodex.corrections.submit', amend: 'kinodex.corrections.amend', withdraw: 'kinodex.corrections.withdraw'
};
const CATEGORIES = [['violence', 'Violence'], ['language', 'Language'], ['sexual_content', 'Sexual content'], ['frightening', 'Frightening scenes'], ['substances', 'Substances']];
const SEVERITY = {none: 'None', mild: 'Mild', moderate: 'Moderate', severe: 'Severe'};
const ROLES = [['director', 'Directed by', 'Director'], ['writer', 'Writing credits', 'Writer'], ['actor', 'Cast', 'Actor'], ['composer', 'Music by', 'Composer'],
  ['cinematographer', 'Cinematography by', 'Cinematographer'], ['editor', 'Film editing by', 'Editor'], ['producer', 'Produced by', 'Producer']];
const ALERT_KIND = {available_on_my_services: 'When it is on my services', price_below: 'When the price drops below', new_season: 'When a new season is added'};
const FIELD_LABEL = {runtime: 'Runtime of a version', release_date: 'Release date', certification: 'Certification', credit: 'Cast or crew credit', guide_item: 'Parents guide item'};
const REASON = {seed: 'First published', published_update: 'Published update', correction_approved: 'Correction approved'};
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), account = null, accountVersion = null, people = [], services = [], sessionExpired = false;
// The version observed by the earliest read of the render that drew the current page (paint(), below). Writes send it
// unchanged, so a change made elsewhere in the meantime (by your assistant, a catalog event or time passing) is reported
// as a conflict. `latest` is the newest version any answer carried.
let pageVersion = null, latest = null, busy = false, writes = 0, drawTicket = 0, heldByWrite = [], writeHash = null;
const sameVersion = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
// A version is older than another when its epoch is lower (a reset advances the epoch), or its revision is lower in the
// same epoch. The page never takes an older version than one it already knows.
const older = (a, b) => !!a && !!b && (a.epoch < b.epoch || (a.epoch === b.epoch && a.revision < b.revision));
// Writes whose answer was lost, by tool and values: each keeps its request ID and the versions it was first sent with, so a
// retry is the very same request (deliver(), below).
const pending = new Map();
// The same requests in the tab's session storage, from before each is sent until its result is known and said (`unsaid`: known,
// not said yet), so a reload can settle them (settleKept(), below). They belong to one session and one epoch of its data: a Host started again
// may hold other data under the same run, account and version, so in another session they are neither sent nor shown. The
// storage names the session by a digest of its request token (`mark`).
const UNSETTLED = 'kinodex.unsettled', unsaid = new Set();
let keptRun = null, mark = '', going = false, orphan = null;
const markOf = async token => { try { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return ''; } };
function remember() {
  const list = [...unsaid, ...pending.values()].map(p => ({...Object.fromEntries(['tool', 'args', 'key', 'target', 'id', 'version', 'run', 'from', 'slot', 'held', 'form', 'sent', 'put', 'go'].map(k => [k, p[k]])),
    session: mark, done: typeof p.done === 'function' ? {words: Object.keys(DONE).find(k => DONE[k] === p.done)} : p.done}));
  try { if (list.length && mark) sessionStorage.setItem(UNSETTLED, JSON.stringify(list)); else sessionStorage.removeItem(UNSETTLED); } catch { /* remembered in the page only */ }
}
const settled = p => { pending.delete(p.key); unsaid.add(p); };
// Not while the page is being left: what is said then, nobody reads.
const allSaid = () => { if (unsaid.size && !going) { unsaid.clear(); remember(); } };
// The words of a write done, where they depend on its answer.
const DONE = {
  alert: r => 'Alert set: ' + alertText(r.alert) + '.',
  notify: r => 'Alert set: Kinodex will tell you when ' + r.alert.title_name + ' is on your services.',
  correction: r => 'Correction submitted: ' + FIELD_LABEL[r.correction.field] + ' of ' + r.correction.title_name + ', ' + valueText(r.correction.field, r.correction.proposed_value) + '. Kinodex will decide it.',
  order: r => 'Watchlist saved: ' + plural(r.count, 'title') + '.',
  deleted: r => 'Diary entry deleted.' + ((r.removed?.rating != null || r.removed?.review) ? ' Removed with it: ' + [r.removed.rating != null ? 'rating ' + starText(r.removed.rating) : null, r.removed.review ? 'the review' : null].filter(Boolean).join(' and ') + '.' : ''),
  log: r => 'Logged ' + r.entry.title_name + (r.entry.episodes.length ? ' ' + r.entry.episodes.map(epCode).join(', ') : '') + ' on ' + day(r.entry.watched_on) + (r.entry.rewatch ? ' (rewatch)' : '') + '.' + (r.removed_from_watchlist ? ' Removed from your watchlist.' : ''),
  services: r => 'Saved: ' + (r.service_ids.map(serviceName).join(', ') || 'no streaming services') + ' in ' + r.region + '.' + (r.fired?.length ? ' ' + plural(r.fired.length, 'alert') + ' fired because of this change: ' + r.fired.join(', ') + '.' : '')
};
// Per-page choices that are not records: filters, revealed spoilers, an unsaved reorder or list being edited.
const ui = {revealed: new Set(), guideSpoilers: new Set(), allSynopses: new Set(), morePhotos: new Set(), edits: new Map(), targets: new Map()};

// ---------- styling ----------
// The Host's content policy refuses style attributes and <style> elements; a constructed stylesheet is how an
// App adds CSS. It is adopted after /shared/style.css, so its rules win over the shared ones.
const CSS = `
:root{--ink:#1b1e2c;--muted:#5f6475;--line:#e3e4ec;--page:#f6f6f9;--indigo:#33318a;--indigo-dark:#24226a;--indigo-soft:#ebeaf8;--teal:#0d7a70;--teal-soft:#dff2ef;--amber:#965207;--amber-soft:#fcefdc;--red:#a4261d;--red-soft:#fbeceb;--star:#0d7a70}
body{background:var(--page);color:var(--ink)}
a{color:var(--indigo)}
[hidden]{display:none!important}
h4{margin:0}
#app{min-height:100vh}
.kx-header{position:sticky;top:0;z-index:5;background:var(--indigo-dark);color:#fff}
.kx-top{display:flex;align-items:center;gap:16px;max-width:1280px;margin:0 auto;padding:10px 24px;min-height:62px}
.kx-brand{display:flex;align-items:center;gap:9px;color:#fff;text-decoration:none;flex-shrink:0}
.kx-mark{position:relative;display:block;width:32px;height:32px;border-radius:8px;background:#fff;overflow:hidden}
.kx-mark::before{content:"";position:absolute;left:6px;top:6px;width:14px;height:14px;border-radius:50%;border:4px solid var(--indigo)}
.kx-mark::after{content:"";position:absolute;right:4px;bottom:4px;width:9px;height:9px;border-radius:2px;background:var(--teal)}
.kx-brand h1{font-size:21px;font-weight:750;letter-spacing:-.035em}
.kx-search{flex:1;max-width:560px;display:flex;align-items:center;gap:8px;height:40px;padding:0 14px;border-radius:8px;background:#fff}
.kx-search input{border:0;padding:0;height:100%;background:transparent;color:var(--ink)}
.kx-search input:focus-visible{outline:none}
.kx-search:focus-within{box-shadow:0 0 0 3px #9b98e6}
.lens{position:relative;flex-shrink:0;width:13px;height:13px;border:2px solid #555b6e;border-radius:50%;margin-bottom:3px}
.lens::after{content:"";position:absolute;right:-5px;bottom:-5px;width:2px;height:6px;background:#555b6e;transform:rotate(-45deg)}
.kx-account{margin-left:auto;display:flex;align-items:center;gap:10px;flex-shrink:0;color:#fff;text-decoration:none}
.kx-account .who{display:flex;flex-direction:column;align-items:flex-end;line-height:1.25}
.kx-account .who strong{font-size:13px}.kx-account .who small{font-size:11.5px;color:#cfd0ef}
.avatar-dot{display:block;width:34px;height:34px;border-radius:50%;overflow:hidden;background:var(--indigo-soft);flex-shrink:0}
.avatar-dot svg{display:block;width:100%;height:100%;fill:#a9a7dc}
.kx-refresh{border-radius:8px;padding:7px 12px;background:transparent;border-color:#6b69b8;color:#fff}
.kx-refresh:hover{background:#3b398f;color:#fff}
.kx-nav{display:flex;gap:2px;max-width:1280px;margin:0 auto;padding:0 18px;overflow-x:auto;scrollbar-width:none}
.kx-nav::-webkit-scrollbar{display:none}
.kx-nav a{position:relative;flex-shrink:0;padding:8px 12px 11px;color:#d6d6f3;text-decoration:none;font-weight:500;white-space:nowrap;font-size:13.5px}
.kx-nav a:hover{color:#fff}
.kx-nav a[aria-current=page]{color:#fff}
.kx-nav a[aria-current=page]::after{content:"";position:absolute;left:8px;right:8px;bottom:0;height:3px;border-radius:3px 3px 0 0;background:#6fd3c6}
#status{max-width:1280px;height:auto;min-height:30px;margin:0 auto;padding:4px 24px 6px;font-size:12px;color:var(--muted);background:transparent}
#status[data-pinned]{position:sticky;top:var(--head,0);z-index:4}
#status[data-pinned][data-state=message]{max-width:none;padding-inline:max(24px,calc((100% - 1280px)/2 + 24px));background:var(--teal-soft);color:#0a4a43}
[data-press-again]{outline:2px dashed var(--amber)!important;outline-offset:2px}
#status[data-error=true]{max-width:none;padding:9px 24px;color:var(--red);background:var(--red-soft);font-weight:500}
.page{max-width:1280px;margin:0 auto;padding:16px 24px 64px}
.crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0 12px;font-size:13px;color:var(--muted)}
.crumbs a{color:#3d4256}.crumbs .sep{color:#a7aab8}.crumbs [aria-current=page]{color:var(--ink);font-weight:600}
.title-xl{font-size:40px;font-weight:750;letter-spacing:-.035em;line-height:1.1;margin-bottom:6px}
.title-l{font-size:28px;font-weight:750;letter-spacing:-.03em;line-height:1.2;margin-bottom:6px}
.meta-line{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;color:#454a5c}
.meta-line .dot{color:#a0a3b1}
.muted{color:var(--muted)}
.card{background:#fff;border:1px solid var(--line);border-radius:12px}
.pad{padding:16px 18px}
.section{margin-top:28px}
.section>h3,.sec-head{font-size:21px;font-weight:700;letter-spacing:-.02em;margin-bottom:10px;display:flex;align-items:center;gap:10px}
.sec-head::before,.section>h3::before{content:"";width:4px;height:22px;border-radius:2px;background:var(--teal);flex-shrink:0}
.sec-head a{font-size:14px;font-weight:600;text-decoration:none;margin-left:auto}
.cols{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:32px;align-items:start;margin-top:18px}
.chip{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:3px 11px;font-size:13px;background:#fff;border:1px solid #cfd1dc;color:#2e3346;text-decoration:none}
.chip[aria-pressed=true],.chip[aria-current=page]{background:var(--indigo);border-color:var(--indigo);color:#fff}
.chips{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0}
.badge{display:inline-flex;align-items:center;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;background:#eeeff4;color:#3b4052;white-space:nowrap}
.badge[data-tone=ok]{background:var(--teal-soft);color:#0a5a52}
.badge[data-tone=warn]{background:var(--amber-soft);color:var(--amber)}
.badge[data-tone=bad]{background:var(--red-soft);color:var(--red)}
.badge[data-tone=info]{background:var(--indigo-soft);color:var(--indigo)}
.banner{display:flex;gap:12px;align-items:flex-start;border-radius:10px;padding:11px 15px;margin:10px 0}
.banner p{flex:1}.banner strong{display:block;margin-bottom:2px}
.banner.warn{background:var(--amber-soft);color:#5a3204}.banner.info{background:var(--indigo-soft);color:#24226a}.banner.ok{background:var(--teal-soft);color:#0a4a43}
.inline-error{margin-top:10px;padding:10px 14px;border-radius:10px;background:var(--red-soft);color:#6f1712;font-weight:500}
.inline-error:empty{display:none}
.empty{padding:36px 24px;text-align:center;color:var(--muted);background:#fff;border:1px dashed #d4d6e0;border-radius:12px}
.empty h3{margin-bottom:6px;color:#3d4256;font-size:17px;font-weight:600}
.form{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px 16px}
.form .full{grid-column:1/-1}
.field{display:flex;flex-direction:column;gap:5px;font-size:13px}
.field>span{font-weight:600;color:#3d4256}
.field input,.field select,.field textarea{border-radius:8px}
.check{display:flex;align-items:center;gap:8px;font-size:14px}
.check input{width:auto}
.check-row{display:flex;flex-wrap:wrap;gap:8px 18px}
.form-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:14px}
.form-actions button,.btn{border-radius:8px;padding:8px 16px;font-weight:600}
.primary{background:var(--indigo);border-color:var(--indigo)}
.primary:hover{background:var(--indigo-dark)}
.danger{color:var(--red);border-color:#ecc9c6}
.danger:hover{background:var(--red-soft);border-color:#e0a9a4}
.linkish{border:0;background:transparent;padding:0;color:var(--indigo);text-decoration:underline;font-weight:500}
a.btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #d6d8e2;background:#fff;color:var(--ink);text-decoration:none}
a.btn.primary{background:var(--indigo);border-color:var(--indigo);color:#fff}
dialog{translate:0 var(--aside,0px);border:0;border-radius:16px;padding:24px 26px;max-width:560px;width:calc(100vw - 32px);box-shadow:0 18px 60px #0003}
dialog::backdrop{background:#1b1e2c8c}
dialog h2{font-size:24px;margin-bottom:12px}
dialog .close-x{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;padding:0;font-size:20px;line-height:1}
.poster{position:relative;display:block;aspect-ratio:2/3;border-radius:6px;overflow:hidden;background:#20222e;box-shadow:0 1px 3px #0003,inset 0 0 0 1px #0000001a;flex-shrink:0}
.poster img{display:block;width:100%;height:100%;object-fit:cover}
.poster::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#ffffff14,#0000 35%,#0000 70%,#0000002e);pointer-events:none}
.poster.xs{width:34px;border-radius:4px}
.poster.sm{width:56px}
.poster.md{width:110px}
.poster.lg{width:190px}
.stars{color:var(--star);letter-spacing:1px;font-size:15px;white-space:nowrap}
.stars.none{color:#a5a8b5;letter-spacing:0}
.svc{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:8px;border:1px solid var(--line);background:#fff;overflow:hidden;flex-shrink:0}
.svc img{display:block;width:78%;height:78%;object-fit:contain}
`;
const CSS2 = `
.prose{font-size:15.5px;line-height:1.6;color:#2c3142;max-width:72ch}
.credit-block{margin:14px 0 0;border-top:1px solid var(--line)}
.credit-block>div{display:flex;align-items:baseline;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.credit-block dt{font-weight:700}.credit-block dd{margin:0;display:flex;flex-wrap:wrap;gap:4px 0;flex:1}
.row-chevron{margin-left:auto;font-size:22px;line-height:1;text-decoration:none;color:var(--ink);padding:0 4px}
.title-top{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:14px}
.title-top .meta-line{font-size:15px}
.top-ratings{display:flex;gap:26px;flex-shrink:0}
.top-rating{display:flex;flex-direction:column;align-items:center;gap:2px}
.rating-val{display:flex;align-items:baseline;gap:5px;flex-wrap:wrap;justify-content:center}
.rating-val strong{font-size:20px}
.big-star{color:var(--star);font-size:22px}
.kicker{display:block;font-size:11.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--muted)}
.hero{display:grid;grid-template-columns:190px minmax(0,1fr) 290px;gap:26px;align-items:start}
.hero-main .prose{margin:12px 0 4px}
.hero-side .btn,.hero-side button{width:100%;justify-content:center;text-align:center}
.streaming{display:flex;flex-direction:column;gap:8px}
.stream-tiles{display:flex;gap:8px}
.stream-tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;flex:1;min-height:62px;padding:8px 6px;border:1px solid var(--line);border-radius:10px;background:#fff;font-size:12px;text-align:center}
.stream-tile.mine{border-color:var(--teal);box-shadow:inset 0 0 0 1px var(--teal)}
.stream-tile.more{flex:0 0 60px;font-weight:700;font-size:16px;color:var(--muted)}
.set-services{font-weight:600;font-size:13.5px;text-decoration:none}
.counts{font-size:13.5px;color:var(--muted)}.counts strong{color:var(--ink)}
.offer-list{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff}
.offer-row{border-bottom:1px solid var(--line)}
.offer-row:last-child{border-bottom:0}
.offer-row[data-mine=true]{background:#f3faf9}
.leaving-strip{display:flex;align-items:center;gap:8px;padding:6px 16px;background:var(--red-soft);color:var(--red);font-weight:600;font-size:13px}
.clock-dot{position:relative;width:13px;height:13px;border-radius:50%;background:var(--red)}
.clock-dot::after{content:"";position:absolute;left:5px;top:2px;width:2px;height:5px;background:#fff;box-shadow:2px 3px 0 -0.5px #fff}
.offer-cells{display:grid;grid-template-columns:minmax(150px,1.2fr) minmax(0,1fr) minmax(120px,1fr) auto;gap:10px 16px;align-items:center;padding:12px 16px}
.offer-svc{display:flex;align-items:center;gap:10px}
.offer-meta{display:flex;align-items:center;gap:8px;font-size:13px;color:#454a5c}
.offer-meta .q{border:1px solid #8b8fa1;border-radius:3px;padding:0 4px;font-size:11px;font-weight:700;color:#454a5c}
.offer-price strong{display:block;font-size:14px}.offer-price small{display:block;font-size:12.5px;color:#454a5c}
.offer-price .leaving{color:var(--amber);font-weight:600}
.result-body{min-width:0}
.result>a{display:block;width:110px}
.result .poster.md{width:100%}
.result .kicker{margin:10px 0 6px}
.watch-row{display:flex;flex-wrap:wrap;gap:12px}
.wgroup{display:flex;flex-direction:column;gap:6px}
.wgroup-head{padding:2px 10px;font-size:11.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;text-align:center;background:#e6e7f0;color:#3b4052;border-radius:3px}
.wgroup[data-group=rent] .wgroup-head,.wgroup[data-group=buy] .wgroup-head{background:#d5d7e5}
.wtiles{display:flex;flex-wrap:wrap;gap:8px}
.wtile{display:flex;flex-direction:column;align-items:center;gap:3px;width:78px;padding:6px 4px;border-radius:9px;border:1px solid transparent;text-align:center}
.wtile .svc{width:42px;height:42px}
.wtile small{font-size:11.5px;line-height:1.25}
.wtile[data-mine=true]{border-color:#a9dcd5;background:var(--teal-soft)}
.wtile .leaving{color:var(--amber);font-weight:700}
.notify{margin-top:12px;padding:12px 14px;border-radius:10px;background:#f1f1f6;max-width:520px}
.notify p{margin-bottom:4px}
.notify .btn{margin-top:6px}
.ratings{margin-top:16px}
.ratings-head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--line);padding-bottom:6px;margin-bottom:10px}
.histo{display:flex;align-items:flex-end;gap:8px}
.histo .stars{font-size:12px}
.hbars{display:flex;align-items:flex-end;gap:2px;height:48px;flex:1}
.hbars i{flex:1;background:#b9bcd0;border-radius:2px 2px 0 0;min-height:2px}
.avg{font-size:24px;font-weight:600;color:#454a5c}
.page-head{display:flex;align-items:center;gap:18px;margin:6px 0 16px}
.page-head-title{font-weight:600;color:#454a5c}
.cert-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:6px 0 4px;color:#454a5c}
.cert-box{display:inline-grid;place-items:center;min-width:34px;height:34px;padding:0 6px;border:2px solid var(--ink);border-radius:4px;font-weight:800;color:var(--ink)}
.sevbar{display:inline-block;min-width:160px;padding:2px 12px;margin-bottom:8px;font-size:12px;font-weight:800;letter-spacing:.1em;color:#1b1e2c;clip-path:polygon(0 0,100% 0,95% 100%,0 100%)}
.sevbar[data-sev=none]{background:#d9dbe4}.sevbar[data-sev=mild]{background:#7cc37f}.sevbar[data-sev=moderate]{background:#f0b55a}.sevbar[data-sev=severe]{background:#e0675d}
.contrib{border-top:1px solid var(--line);margin-top:10px}
.row-link{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--line);color:var(--ink);text-decoration:none}
.contrib .notice{padding:8px 0}
.btn.pill{border-radius:999px;padding:9px 22px}
.credit-block dd a+a::before{content:"·";color:#9a9db0;margin:0 8px;display:inline-block}
.hero-side{display:flex;flex-direction:column;gap:10px}
.on-list{background:var(--teal);border-color:var(--teal);color:#fff}
.on-list:hover{background:#0a645c;color:#fff}
.cast-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px 20px}
.photo-row{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:12px}
.photo-tile{margin:0;min-width:0}
.photo-tile img{display:block;width:100%;height:auto;aspect-ratio:2/3;object-fit:cover;border-radius:8px;background:var(--indigo-soft)}
.photo-tile figcaption{display:flex;flex-direction:column;gap:1px;margin-top:5px;font-size:12px;line-height:1.3;color:var(--muted)}
.photo-tile figcaption span,.photo-tile figcaption small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:var(--ink)}
.photo-tile figcaption small{font-size:12px;color:var(--muted)}
.photo-more{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:100%;aspect-ratio:2/3;align-self:start;border:1px solid var(--line);border-radius:8px;background:var(--indigo-soft);color:var(--indigo);padding:0;cursor:pointer}
.photo-more strong{font-size:22px}.photo-more small{font-size:12px}
.photo-more:hover{background:#dcdaf3}
.cast{display:flex;align-items:center;gap:12px}
.cast .face{display:grid;place-items:center;width:58px;height:58px;border-radius:50%;background:var(--indigo-soft);color:var(--indigo);font-weight:700;font-size:17px;flex-shrink:0}
.cast a{font-weight:600;text-decoration:none;color:var(--ink)}
.cast small{display:block}
.guide-sum{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.guide-sum>div{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:#fff}
.sev{display:inline-flex;align-items:center;gap:6px;font-weight:600;font-size:13px;white-space:nowrap}
.sev i{display:inline-block;width:8px;height:14px;border-radius:2px;background:#dfe0e8}
.sev[data-sev=mild] i:nth-child(-n+1),.sev[data-sev=moderate] i:nth-child(-n+2),.sev[data-sev=severe] i:nth-child(-n+3){background:currentColor}
.sev[data-sev=none]{color:#4d6b5a}.sev[data-sev=mild]{color:#3c6f3f}.sev[data-sev=moderate]{color:var(--amber)}.sev[data-sev=severe]{color:var(--red)}
.table{width:100%;border-collapse:collapse;font-size:14px;background:#fff}
.table th{text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);font-weight:600;padding:8px 10px;border-bottom:1px solid var(--line)}
.table td{padding:10px;border-bottom:1px solid var(--line);vertical-align:middle}
.other-regions{padding:10px 0 4px}
.other-regions summary{cursor:pointer;color:var(--indigo);font-weight:600}
.alert-box{margin-top:16px}
.alert-box>h3{font-size:19px;font-weight:700;margin-bottom:6px}
.year-tabs select{width:auto;padding:4px 10px;border-radius:999px}
.inline-search{display:flex;gap:8px;max-width:520px;margin:10px 0}
.inline-search button{flex-shrink:0}
.alert-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:10px 0;border-top:1px solid var(--line)}
.alert-row:first-child{border-top:0}
.review{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 14px;padding:16px 0;border-bottom:1px solid var(--line)}
.review.no-poster{grid-template-columns:minmax(0,1fr)}
.review-by{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:13.5px;color:#454a5c}
.review-by strong{color:var(--ink)}
.review-text{font-size:15px;line-height:1.6;margin-top:6px;white-space:pre-line}
.spoiler-gate{margin-top:8px;padding:10px 14px;border-radius:9px;background:#f0f0f5;color:#454a5c;display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}
.title-list{list-style:none;margin:0;padding:0;counter-reset:t}
.title-row{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:14px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line)}
.title-row:last-child{border-bottom:0}
.title-row h3{font-size:16px;font-weight:700}.title-row h3 a{color:var(--ink);text-decoration:none}
.title-row h3 a:hover{text-decoration:underline}
.filters{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px 12px;padding:14px 16px;margin:10px 0;background:#fff;border:1px solid var(--line);border-radius:12px}
.filters .field{font-size:12px}
.filters .form-actions{grid-column:1/-1;margin-top:0}
.filters .inline-error{grid-column:1/-1;margin-top:0}
.pager{display:flex;gap:10px;align-items:center;justify-content:center;margin-top:14px}
.poster-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:18px 16px}
.poster-grid a{display:flex;flex-direction:column;gap:7px;text-decoration:none;color:var(--ink)}
.poster-grid .poster{width:100%}
.poster-grid small{font-size:13px;font-weight:600;color:var(--ink);line-height:1.3}
.reorder{list-style:none;margin:0;padding:0}
.reorder li{display:grid;grid-template-columns:30px 34px minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 14px;border-bottom:1px solid var(--line)}
.reorder li:last-child{border-bottom:0}
.reorder .n{font-weight:700;color:var(--muted);text-align:center}
.mini{display:flex;flex-wrap:wrap;gap:4px}
.mini button{padding:3px 9px;border-radius:7px;font-size:12px}
.diary{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden}
.diary th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600;padding:9px 10px;border-bottom:1px solid var(--line);background:#fafafd}
.diary td{padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:middle;font-size:14px}
.diary tr.month-start td{border-top:2px solid #d6d7e3}
.cal-chip{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;width:46px;height:48px;border-radius:6px;background:var(--indigo);color:#fff;line-height:1.1}
.cal-chip b{font-size:13px;letter-spacing:.06em}.cal-chip small{font-size:11px;color:#d8d7f6}
.daynum{font-size:22px;font-weight:300;color:#454a5c;width:34px;display:inline-block;text-align:center}
.diary .t a{font-weight:700;color:var(--ink);text-decoration:none}
.diary .t a:hover{text-decoration:underline}
.ep-chip{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:5px;background:#eef0f6;font-size:12px;color:#454a5c;font-weight:600}
.icon{font-size:16px;color:#8b8fa1}
.icon.on{color:var(--teal);font-weight:700}
.with{font-size:13px;color:#454a5c}
.entry{display:grid;grid-template-columns:150px minmax(0,1fr);gap:24px;align-items:start}
.entry .poster{width:150px}
.year-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 14px}
.list-card{display:grid;grid-template-columns:150px minmax(0,1fr);gap:16px;padding:14px 16px;align-items:center;text-decoration:none;color:var(--ink);margin-bottom:12px}
.stack{position:relative;height:84px}
.stack .poster{position:absolute;top:0;width:56px;border:2px solid #fff}
.stack .poster:nth-child(1){left:0;z-index:5}.stack .poster:nth-child(2){left:23px;z-index:4}.stack .poster:nth-child(3){left:46px;z-index:3}.stack .poster:nth-child(4){left:69px;z-index:2}.stack .poster:nth-child(5){left:92px;z-index:1}
.list-card h3{font-size:18px;font-weight:700}
.ranked{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:18px 16px}
.ranked li{display:flex;flex-direction:column;gap:6px}
.ranked .rank{font-weight:700;color:var(--muted);font-size:13px}
.ranked a{text-decoration:none;color:var(--ink);display:flex;flex-direction:column;gap:6px}
.ranked .poster{width:100%}
.pick{display:flex;flex-direction:column;gap:4px;margin-top:8px}
.pick>div{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:8px;background:#fafafd}
.pick>div>span:not(.poster){flex:1}
.chooser{display:flex;flex-direction:column;gap:6px;margin:6px 0 10px}
.chooser button{display:flex;justify-content:space-between;text-align:left;border-radius:9px}
.chooser button.saved{background:var(--teal-soft);border-color:#a9dcd5}
.ep{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px;padding:14px 0;border-bottom:1px solid var(--line)}
.ep h4{font-size:16px;font-weight:700}
.ep .syn{grid-column:1/-1;font-size:14.5px;line-height:1.55;color:#2c3142}
.ep .withheld{color:var(--muted);font-style:italic}
.ep-actions{display:flex;gap:8px;align-items:center}
.guide-cat ul,.spoilers ul{margin:8px 0 0;padding-left:20px}
.guide-cat li,.spoilers li{margin:6px 0;line-height:1.55}
.spoilers{margin-top:22px;padding:16px 18px;border-radius:12px;background:#f1f1f6}
.spoilers h3{font-size:19px;font-weight:700;margin-bottom:6px}
.version-bar{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:10px 0 4px}
.kv{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:7px 18px;font-size:14px}
.kv dt{color:var(--muted)}.kv dd{margin:0;font-weight:500}
.fil-row{display:grid;grid-template-columns:60px 34px minmax(0,1fr);gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}
.fil-row:last-child{border-bottom:0}
.known{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}
.known a{display:flex;gap:12px;align-items:center;padding:10px;text-decoration:none;color:var(--ink)}
.person-hero{display:flex;align-items:center;gap:20px}
.person-hero .face{display:grid;place-items:center;width:110px;height:110px;border-radius:50%;background:var(--indigo-soft);color:var(--indigo);font-weight:750;font-size:36px;flex-shrink:0}
.face.photo{overflow:hidden;padding:0}.face.photo img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 18%}
.face.silhouette{overflow:hidden;padding:0}.face.silhouette svg{display:block;width:100%;height:100%;fill:#a9a7dc}
.result{display:grid;grid-template-columns:110px minmax(0,1fr);gap:18px;padding:18px;border-bottom:1px solid var(--line)}
.result:last-child{border-bottom:0}
.result h3{font-size:19px;font-weight:700}.result h3 a{color:var(--ink);text-decoration:none}
.svc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.svc-tile{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:#fff;cursor:pointer}
.svc-tile:has(input:checked){border-color:var(--teal);background:var(--teal-soft)}
.svc-tile input{width:18px;height:18px;accent-color:var(--teal);margin-left:auto}
.svc-tile small{display:block}
.notice{padding:14px 0;border-top:1px solid var(--line)}
.notice:first-child{border-top:0}
.corr{padding:16px 18px;margin-bottom:12px}
.corr h3{font-size:17px;font-weight:700}
.change{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:8px 0;font-size:14.5px}
.change .from{text-decoration:line-through;color:var(--muted)}
.decision{margin-top:8px;padding:8px 12px;border-left:3px solid #c8cad8;background:#fafafd;border-radius:0 8px 8px 0;font-size:14px}
.field-pick{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 16px}
.amend{margin-top:10px;padding-top:10px;border-top:1px dashed #d4d6e0}
.form-actions{justify-content:flex-start}
p[data-current]{margin:2px 0 12px}
.ranked.section{margin-top:22px}
dialog .form-actions{justify-content:flex-end}
a:has(> .poster){text-decoration:none}
.t-in{display:flex;align-items:center;gap:10px}
.who-cell{display:flex;align-items:center;gap:12px}
.credits-table .face{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:var(--indigo-soft);color:var(--indigo);font-weight:700;font-size:13px;flex-shrink:0}
.poster-col{display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.pic-note{font-size:12px;color:var(--muted);line-height:1.35}
.ep{grid-template-columns:128px minmax(0,1fr) auto;align-items:start}
.ep .syn{grid-column:2/-1}
.ep-thumb{display:block;width:128px;aspect-ratio:16/9;border-radius:6px;overflow:hidden;background:#20222e;grid-row:1/3}
.ep-thumb img{display:block;width:100%;height:100%;object-fit:cover}
.ep-thumb.crop-0 img{object-position:50% 15%}.ep-thumb.crop-1 img{object-position:50% 50%}.ep-thumb.crop-2 img{object-position:50% 85%}.ep-thumb.crop-3 img{object-position:50% 33%}.ep-thumb.crop-4 img{object-position:50% 68%}
.credit-list{list-style:none;margin:0;padding:0}
.credit-list li{display:grid;grid-template-columns:64px minmax(0,1fr);gap:14px;align-items:start;padding:12px 0;border-bottom:1px solid var(--line)}
.credit-list img{display:block;width:64px;height:96px;object-fit:cover;border-radius:4px;background:#20222e}
.credit-list li.credit-target{background:var(--indigo-soft);border-radius:8px;padding-left:10px;padding-right:10px}
.credit-list h4{font-size:15px;font-weight:700}
.credit-list p{margin:2px 0 0;font-size:13.5px;color:#2c3142;overflow-wrap:anywhere}
.logo-credits li{grid-template-columns:48px minmax(0,1fr)}
.logo-credits .svc{width:48px;height:48px}
.logo-credits .svc img{width:78%;height:78%;object-fit:contain;background:none;border-radius:0}
.kx-foot{max-width:1280px;margin:0 auto;padding:0 24px 40px;font-size:13px;color:var(--muted)}
.entry h2 a{color:var(--ink);text-decoration:none}
form .sec-head{margin-top:22px}
.credits-table td:first-child{width:40%}
.kx-loading{display:flex;flex-direction:column;align-items:center;gap:12px;padding:56px 16px 72px;color:var(--muted)}
.kx-loading.in-dialog{padding:20px 8px 24px}
.kx-loading p{margin:0;font-weight:600}
.kx-spinner{width:30px;height:30px;border-radius:50%;border:3px solid var(--indigo-soft);border-top-color:var(--indigo);animation:kx-spin .8s linear infinite}
@keyframes kx-spin{to{transform:rotate(360deg)}}
.kx-skel{display:flex;flex-direction:column;gap:10px;width:min(560px,100%)}
.kx-skel i{display:block;height:14px;border-radius:7px;background:#e3e4ec}
.kx-skel i:nth-child(2){width:82%}.kx-skel i:nth-child(3){width:64%}
#app[aria-busy=true] #page:not(:has([data-loading])){opacity:.5;transition:opacity .15s;pointer-events:none}
button:disabled,input:disabled,select:disabled,textarea:disabled{opacity:.55;cursor:not-allowed}
#status[data-state=loading]::before,#status[data-state=saving]::before{content:"";display:inline-block;width:9px;height:9px;margin-right:7px;border-radius:50%;border:2px solid #c9c8ef;border-top-color:var(--indigo);vertical-align:-1px;animation:kx-spin .8s linear infinite}
#status[data-state=changed],#status[data-state=sync]{color:var(--amber)}
#status[data-state=expired],#status[data-state=busy]{color:var(--red)}
#page:focus{outline:none}
[data-page-note] p{margin:0}
[data-page-note],.title-l,.inline-error{overflow-wrap:anywhere}
@media (prefers-reduced-motion:reduce){.kx-spinner,#status::before{animation:none}}
@media (max-width:980px){
.hero{grid-template-columns:120px minmax(0,1fr)}
.hero-side{max-width:none}
.hero-side>*{flex:1 1 200px}
.hero .poster.lg{width:120px}
.hero-side{grid-column:1/-1;flex-direction:row;flex-wrap:wrap}
.hero-side .btn,.hero-side button{width:auto}
.cols{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:700px){
.title-top{flex-direction:column;gap:8px}
.top-ratings{gap:18px}
.top-rating{align-items:flex-start}
.offer-cells{grid-template-columns:minmax(0,1fr) auto;padding:10px 12px}
.offer-meta{grid-column:1/-1;order:3}
.offer-mine{display:none}
.result{grid-template-columns:60px minmax(0,1fr);gap:12px;padding:14px 12px}
.result>a,.result .poster.md{width:60px}
.sec-head small{display:block;font-weight:400}
.sec-head:has(small){flex-wrap:wrap}
.wtile{width:66px}
.sevbar{min-width:120px}
.kx-top{flex-wrap:wrap;gap:8px 10px;padding:8px 14px}
.kx-search{order:3;max-width:none;flex-basis:100%}
.kx-account .who{display:none}
.page{padding:12px 14px 48px}
.title-xl{font-size:30px}
.hero{grid-template-columns:84px minmax(0,1fr);gap:14px}
.hero .poster.lg{width:84px}
.credit-block>div{grid-template-columns:70px minmax(0,1fr)}
.poster-grid,.ranked{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 10px}
.diary thead{display:none}
.diary,.diary tbody{display:block}
.diary tr{display:grid;grid-template-columns:48px 36px minmax(0,1fr) auto;gap:2px 8px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line)}
.diary td{display:block;border:0;padding:0}
.diary td.c-month:empty{visibility:hidden}
.diary td.c-year,.diary td.c-with,.diary td.c-rw,.diary td.c-rev,.diary td.c-edit{grid-column:3/-1;font-size:12px}
.diary td.c-year:empty,.diary td.c-with:empty,.diary td.c-rw:empty,.diary td.c-rev:empty,.diary td.c-edit:empty{display:none}
.diary tr.month-start td{border-top:0}
.diary tr.month-start{border-top:2px solid #d6d7e3}
.entry{grid-template-columns:90px minmax(0,1fr);gap:14px}
.entry .poster{width:90px}
.list-card{grid-template-columns:minmax(0,1fr)}
.title-row{grid-template-columns:44px minmax(0,1fr)}
.title-row>:last-child{grid-column:2}
.poster.sm{width:44px}
.result{grid-template-columns:60px minmax(0,1fr)}
.offer-group{grid-template-columns:52px minmax(0,1fr)}
.reorder li{grid-template-columns:26px 34px minmax(0,1fr)}
.reorder li .mini{grid-column:2/-1}
.table{font-size:13px}
}
`;
const sheet = new CSSStyleSheet();
// Watchlist, list pages and the log form follow Letterboxd's placement (captures kx-letterboxd-watchlist.jpg,
// kx-letterboxd-list-header.jpg, kx-letterboxd-list-grid.jpg and kx-letterboxd-log-dialog.jpg): the count above the
// grid, a filter and sort bar, actions and help in a side column, and the "I watched…" field order.
const CSS3 = `
.lb-layout{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:36px;align-items:start;margin-top:8px}
.lb-narrow{max-width:950px;margin:0 auto}
.lb-head-row{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.lb-head-row .side-actions{flex-direction:row}
.lb-head-row .side-actions>*{border-top:0;border-left:1px solid #d6d4f2;padding:8px 14px}
.lb-head-row .side-actions>*:first-child{border-left:0}
.lb-after{margin-top:28px;max-width:560px}
.lb-after .side-head{margin-top:20px}
.lb-after .side-head:first-child{margin-top:0}
.lb-head{margin:0;padding-bottom:7px;border-bottom:1px solid #cfd1dc;font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#454a5c;gap:8px}
.lb-head .muted{letter-spacing:0;text-transform:none;font-weight:400}
.lb-bar{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:6px 14px;padding:6px 0;border-bottom:1px solid #cfd1dc;margin-bottom:16px;font-size:12px}
.lb-bar label{display:flex;align-items:center;gap:6px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;font-size:11px;font-weight:600}
.lb-bar select{width:auto;padding:3px 24px 3px 8px;font-size:12px;border-radius:6px;text-transform:none;letter-spacing:0}
.lb-bar .lb-updated{margin-right:auto;text-transform:none;letter-spacing:0}
.empty-box{padding:52px 20px;text-align:center;color:var(--muted);border:1px solid #cfd1dc;border-radius:6px;background:#fff}
.lb-side{display:flex;flex-direction:column;gap:20px}
.sub-band{display:flex;align-items:center;gap:18px;margin:6px 0 20px;padding:14px 20px;border-radius:10px;background:var(--indigo-dark);color:#fff}
.sub-band .page-head-title,.sub-band .page-head-title a{margin:0;font-weight:600;color:#cfd0ef;text-decoration:none}
.sub-band .title-xl{margin:0;color:#fff}
.band{position:relative}
.band.has-backdrop{overflow:hidden;isolation:isolate;border-radius:12px;background:#1b1e2c;color:#fff;padding:20px 22px;margin:0 0 16px}
.backdrop-pic{position:absolute;inset:-30px;z-index:-2;background-size:cover;background-position:50% 28%;background-repeat:no-repeat;filter:blur(14px) brightness(.7) saturate(1.15)}
.band.has-backdrop::before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,#14162ad1,#14162a99 50%,#14162aa6)}
.list-band .backdrop-pic{filter:blur(10px) brightness(.85) saturate(1.1)}
.list-band.has-backdrop::before{background:linear-gradient(180deg,#14162a1f,#14162a33 60%,#14162acc)}
.has-backdrop .title-top{margin-bottom:0}
.has-backdrop .title-xl,.has-backdrop .meta-line,.has-backdrop a,.has-backdrop strong{color:#fff}
.has-backdrop .muted,.has-backdrop small,.has-backdrop .kicker{color:#e2e3ef}
.has-backdrop .dot{color:#c4c6dc}
.has-backdrop .stars,.has-backdrop .big-star{color:#86e5d9}
.list-band.has-backdrop{display:flex;align-items:flex-end;justify-content:flex-end;min-height:190px;padding:12px 16px}
.band-credit{margin:0;font-size:12px;line-height:1.5;color:#fff;background:#14162ad1;padding:2px 9px;border-radius:8px;width:fit-content}
.by{display:inline-flex;align-items:center;gap:6px}
.avatar-dot.sm{width:22px;height:22px}
.avatar-dot.md{width:46px;height:46px}
.member-bar{display:flex;align-items:center;gap:12px;margin:2px 0 12px}
.member-bar strong,.member-bar small{display:block}
.sub-layout{grid-template-columns:minmax(0,1fr) 380px}
.sub-main>:first-child{margin-top:0}
.explore-card{display:flex;gap:14px;align-items:flex-start;padding:12px;border:1px solid #cfd1dc;border-radius:8px;background:#fff}
.explore-card small{display:block;margin:2px 0 8px}
.explore-links{display:flex;flex-direction:column;border:1px solid #cfd1dc;border-radius:8px;background:#fff}
.explore-link{display:flex;justify-content:space-between;align-items:center;padding:11px 14px;border-top:1px solid var(--line);color:var(--ink);text-decoration:none;font-weight:500}
.explore-link:first-child{border-top:0}
.explore-link:hover{background:var(--indigo-soft)}

.side-actions{display:flex;flex-direction:column;border-radius:8px;overflow:hidden;background:var(--indigo-soft);border:1px solid #d6d4f2}
.side-actions>*{display:block;text-align:center;padding:10px 12px;border:0;border-top:1px solid #d6d4f2;border-radius:0;background:transparent;color:var(--indigo-dark);font-weight:500;text-decoration:none}
.side-actions>*:first-child{border-top:0}
.side-actions>*:hover{background:#dedcf5}
.side-actions .danger{color:var(--red)}
.side-head{margin:0;padding-bottom:6px;border-bottom:1px solid #cfd1dc;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#454a5c}
.lb-side p{margin:0;font-size:13.5px;line-height:1.55}
.side-stat{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border:1px solid #cfd1dc;border-radius:8px;background:#fff;font-size:13px}
.side-stat strong{font-size:28px;font-weight:300;color:var(--ink)}
.lb-search{display:flex;gap:6px}.lb-search input{flex:1}
.lb-owner{font-size:13px;color:var(--muted);margin-bottom:6px}
.ranked.lb{grid-template-columns:repeat(auto-fill,minmax(118px,1fr))}
.ranked.lb li{align-items:center;text-align:center}
.ranked.lb .rank{order:2;color:var(--ink);font-weight:600}
.ranked.lb a{order:1;width:100%}
.log-dialog{max-width:860px;margin:8px auto 0;border-radius:10px;overflow:hidden;background:#fff;box-shadow:0 8px 28px #1b1e2c26;border:1px solid var(--line)}
.log-head{display:flex;justify-content:space-between;align-items:center;padding:14px 20px;background:var(--indigo-dark);color:#fff}
.log-head h2{margin:0;font-size:18px;font-weight:700}
.log-close{color:#fff;text-decoration:none;font-size:24px;line-height:1}
.log-body{display:grid;grid-template-columns:150px minmax(0,1fr);gap:28px;padding:24px 28px}
.log-body .poster{width:150px}
.log-main{display:flex;flex-direction:column;gap:14px}
.log-main h3{margin:0;font-size:24px;font-weight:750}
.log-main h3 small{display:inline;margin-left:4px;font-size:18px;font-weight:400}
.log-row{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px 28px}
.log-row .field{min-width:180px}
.log-main textarea{min-height:120px}
.log-foot{display:flex;justify-content:flex-end;align-items:center;gap:10px;padding:12px 20px;background:var(--page);border-top:1px solid var(--line)}
.log-foot .inline-error{margin-right:auto;flex:1}
.log-dialog>.banner{margin:0 28px 16px}
.log-dialog>[data-draft]{margin:16px 28px 0}
.log-foot>a,.log-foot>button{flex-shrink:0;white-space:nowrap}
@media (max-width:560px){
.ep{grid-template-columns:88px minmax(0,1fr)}
.ep-thumb{width:88px}
.ep-actions{grid-column:2}
.credit-list li{grid-template-columns:48px minmax(0,1fr)}
.credit-list img{width:48px;height:72px}
.band.has-backdrop{padding:14px}
.list-band.has-backdrop{min-height:110px;padding:10px 12px}
}
@media (max-width:760px){
.lb-layout{grid-template-columns:minmax(0,1fr);gap:20px}
.lb-bar{justify-content:flex-start}
.log-body{grid-template-columns:minmax(0,1fr);padding:16px}
.log-dialog>.banner{margin:0 16px 12px}
.log-dialog>[data-draft]{margin:12px 16px 0}
.log-body .poster{width:90px}
.log-foot{flex-wrap:wrap}
.log-foot .inline-error{flex-basis:100%}
}
`;
sheet.replaceSync(CSS + CSS2 + CSS3);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
for (let i = 0; i <= 10; i++) sheet.insertRule('.hbars i[data-h="' + i + '"]{height:' + Math.max(4, i * 10) + '%}', sheet.cssRules.length);

// ---------- formatting: every time in the account's time zone; dates stay calendar dates ----------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// The account's IANA time zone (kinodex.account.get), e.g. America/Los_Angeles. Every instant is shown in it, with
// its abbreviation, whatever the browser's time zone and whatever offset the record was written with. A Kinodex that
// does not report the zone gets the earlier behaviour: each record in the offset it was written with.
let zone = null;
const ownOffset = off => (off === '-08:00' ? 'PST' : off === '-07:00' ? 'PDT' : off === 'Z' || off === '+00:00' ? 'UTC'
  : 'UTC' + (off[0] === '-' ? '−' : '+') + (+off.slice(1, 3)) + (off.slice(4) === '00' ? '' : ':' + off.slice(4)));
const zoneFormats = new Map();
function zoneFormat(name, locale) {
  const key = name + '|' + locale;
  if (!zoneFormats.has(key)) zoneFormats.set(key, new Intl.DateTimeFormat(locale, {timeZone: name, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short'}));
  return zoneFormats.get(key);
}
// The instant's wall time in the account's zone. The abbreviation is the zone's own (PST, PDT, GMT, BST, EST);
// en-GB names British Summer Time where en-US would write GMT+1.
function parts(iso) {
  const ms = Date.parse(iso || '');
  if (!/T\d{2}:\d{2}/.test(iso || '') || Number.isNaN(ms)) return null;
  if (!zone) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.exec(iso);
    return m && {y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: m[5], abbr: ownOffset(m[6]), date: m[1] + '-' + m[2] + '-' + m[3]};
  }
  const read = locale => Object.fromEntries(zoneFormat(zone, locale).formatToParts(ms).map(x => [x.type, x.value]));
  let p = read('en-US');
  if (/^GMT[+-]/.test(p.timeZoneName)) { const gb = read('en-GB'); if (!/^GMT[+-]|^UTC/.test(gb.timeZoneName)) p.timeZoneName = gb.timeZoneName; }
  if (/^GMT[+-]0(?::00)?$/.test(p.timeZoneName)) p.timeZoneName = 'GMT';   // newer browsers write London's winter time as GMT+0
  const pad2 = n => String(n).padStart(2, '0');
  return {y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: pad2(+p.minute), abbr: p.timeZoneName, date: p.year + '-' + pad2(p.month) + '-' + pad2(p.day)};
}
const clock = (h, mi) => (h % 12 || 12) + ':' + mi + ' ' + (h < 12 ? 'AM' : 'PM');
// "Oct 6, 2026, 1:00 AM PDT": the account's wall time and zone abbreviation.
function when(iso, {year = true, date = true} = {}) {
  const p = parts(iso);
  if (!p) return iso || '';
  return (date ? MONTHS[p.mo - 1] + ' ' + p.d + (year ? ', ' + p.y : '') + ', ' : '') + clock(p.h, p.mi) + ' ' + p.abbr;
}
const timeEl = (iso, opts) => el('time', {datetime: iso, title: when(iso)}, when(iso, opts));
// The calendar date of an instant in the account's zone ("today" for the run's clock).
const localDate = iso => parts(iso)?.date || '';
// A wall time on a calendar date in the account's zone, as an instant with that moment's offset (an alert's end
// is 23:59 on the chosen day where the person lives). Without a zone, the offset of the run's clock (asOf).
function zoned(date, hm, asOf) {
  if (!zone) return date + 'T' + hm + ':00' + ((/(Z|[+-]\d{2}:\d{2})$/.exec(asOf || '') || [])[1] || 'Z');
  const [y, mo, d] = date.split('-').map(Number), [h, mi] = hm.split(':').map(Number), wall = Date.UTC(y, mo - 1, d, h, mi);
  let ms = wall;
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(zoneFormat(zone, 'en-US').formatToParts(ms).map(x => [x.type, x.value]));
    ms = wall - (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - ms);
  }
  const off = Math.round((wall - ms) / 60000), sign = off < 0 ? '-' : '+', abs = Math.abs(off);
  return date + 'T' + hm + ':00' + sign + String(Math.floor(abs / 60)).padStart(2, '0') + ':' + String(abs % 60).padStart(2, '0');
}
// Calendar dates (watched_on, air and release dates) are labels, not instants: the weekday comes from UTC arithmetic.
const ymd = d => /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
const weekday = d => { const m = ymd(d); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() : 0; };
function day(d, {dow = true, year = true} = {}) {
  const m = ymd(d);
  if (!m) return d || '';
  return (dow ? DOW[weekday(d)] + ', ' : '') + MONTHS[+m[2] - 1] + ' ' + (+m[3]) + (year ? ', ' + m[1] : '');
}
const dateEl = (d, opts) => el('time', {datetime: d}, day(d, opts));
const runtime = min => min == null ? '' : (min >= 60 ? Math.floor(min / 60) + 'h' + (min % 60 ? ' ' + (min % 60) + 'm' : '') : min + 'm');
const money = (price, currency) => price == null ? '' : ({USD: '$', GBP: '£', CAD: 'CA$'}[currency] ?? (currency + ' ')) + Number(price).toFixed(2);
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const label = text => String(text || '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
// Kinodex's own IDs never reach the page's text: a message that names a record by ID names it in words instead.
const ID_WORDS = {tt: 'title', ed: 'edition', ep: 'episode', pp: 'person', cr: 'credit', gi: 'guide item', of: 'offer', al: 'alert', co: 'correction', nt: 'notice',
  de: 'diary entry', rv: 'review', ls: 'list', person: 'person', diary: 'diary entry', list: 'list', alert: 'alert', corr: 'correction', notice: 'notice'};
// Seeded IDs and the ones Kinodex mints for new records; prefixes that also start English words need a digit.
const ID_SHAPE = '(?:(?:tt|pp|person|ed|ep|gi|ls|cr|nt|rv)-[a-z0-9][a-z0-9-]*|(?:co|de|al|of|diary|list|alert|corr|notice)-\\d[a-z0-9-]*)';
const ID_IN_TEXT = new RegExp('\\b(tt|pp|person|ed|ep|gi|ls|cr|nt|rv|co|de|al|of|diary|list|alert|corr|notice)-(?:(?<=\\b(?:tt|pp|person|ed|ep|gi|ls|cr|nt|rv)-)[a-z0-9]|\\d)[a-z0-9-]*\\b', 'g');
const scrub = text => String(text || '')
  .replace(new RegExp('\\b(Title|Edition|Episode|Person|Credit|Guide item|Item|Offer|Alert|Rule|Correction|Notice|Diary entry|Entry|Review|List)\\s+(?:ID\\s+)?' + ID_SHAPE + '\\b', 'g'), (m, w) => 'That ' + w.toLowerCase())
  .replace(new RegExp('\\s*\\(' + ID_SHAPE + '\\)', 'g'), '')
  .replace(ID_IN_TEXT, (m, k) => 'the ' + ID_WORDS[k]);

// ---------- pictures: real photographs from Wikimedia Commons, one per title, from the page's own public folder ----------
// Kinodex ships no posters (real posters are copyrighted). A title shows its own Wikidata photograph, or a portrait of a
// credited actor or its director (never a still), with a reviewed description as its alt text and caption. /img/index.json says which titles have a
// file and which people have a portrait; a title without one (a seed of a task's own) shows a plain block and a person
// the silhouette, and no request fails. Each service has a logo from Wikimedia Commons (svcTile(), below). A title page and a list page also
// show a title's picture as a backdrop (backdrop(), below). The household and the reviewers are invented people: where a
// member's photo would be, they show Kinodex's silhouette in a round frame (avatar(), below), as the account owner does
// in the header; the people of the catalog show their portrait or the silhouette.
let pictures = {}, portraits = {}, logos = {};
async function loadPictures() {
  try { const res = await fetch('/img/index.json'); if (res.ok) {const j = await res.json(); pictures = j.titles || {}; portraits = j.people || {}; logos = j.services || {};} }
  catch { pictures = {}; portraits = {}; logos = {}; }
}
const caption = id => pictures[id] ? pictures[id][1].replace(/ \(photograph\)$/, '') : '';
// Kinodex's own neutral silhouette, drawn here as an inline SVG (a head and shoulders in the page's indigo): a person
// without a licensed portrait shows it, never initials (round of 2026-12-18). An inline SVG is part of the page, not a
// picture it loads.
const SVG_NS = 'http://www.w3.org/2000/svg';
function silhouette() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of [['viewBox', '0 0 100 100'], ['aria-hidden', 'true'], ['focusable', 'false']]) svg.setAttribute(k, v);
  for (const [tag, attrs] of [['circle', {cx: 50, cy: 38, r: 18}], ['ellipse', {cx: 50, cy: 97, rx: 37, ry: 25}]]) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) shape.setAttribute(k, String(v));
    svg.append(shape);
  }
  return svg;
}
// A person's portrait when Kinodex has one, otherwise the silhouette.
const face = (personId, name) => portraits[personId]
  ? el('span', {class: 'face photo'}, el('img', {src: '/img/' + portraits[personId][0], alt: portraits[personId][1], width: 360, height: 540, loading: 'lazy', decoding: 'async'}))
  // No licensed portrait: the silhouette, named for assistive tools with the person's name.
  : el('span', {class: 'face silhouette', role: 'img', 'aria-label': name || 'No photograph', 'data-silhouette': ''}, silhouette());
const poster = (t, size = 'sm') => {
  const pic = pictures[t.title_id];
  return el('span', {class: 'poster ' + size, 'data-poster': t.title_id},
    pic ? el('img', {src: '/img/' + pic[0], alt: pic[1], width: 360, height: 540, loading: size === 'lg' ? false : 'lazy', decoding: 'async'}) : null);
};
// A service's logo, as JustWatch and IMDb show a provider: a picture from Wikimedia Commons (/img/s/<service id>.png, credited
// on Picture credits) on a white rounded tile, its alt text naming the service ("Northcast logo"), as every picture on the
// page has a description. A service without a file (a seed of a task's own) shows an empty tile, never letters.
const svcTile = id => el('span', {class: 'svc', 'data-logo': id},
  logos[id] ? el('img', {src: '/img/' + logos[id][0], alt: logos[id][1], width: 330, height: 330, loading: 'lazy', decoding: 'async'}) : null);
// A wide backdrop from a title's own picture, the file in its poster slot: cropped wide (cover, the same place for every
// title), blurred and darkened under a veil so the text on it reads. It is set through the element's style (the page's
// policy allows no inline style attribute) and is decorative: the picture, its description and its credit are on the
// page. A title without a picture has no backdrop and loads nothing.
function backdrop(t) {
  const pic = t && pictures[t.title_id];
  if (!pic) return null;
  const layer = el('span', {class: 'backdrop-pic', 'aria-hidden': 'true'});
  layer.style.backgroundImage = 'url("/img/' + pic[0] + '")';
  return layer;
}
// A band with a backdrop behind its content (JustWatch's title backdrop, Letterboxd's list banner); without a picture,
// only the content.
const band = (t, cls, ...content) => { const b = backdrop(t); return el('div', {class: 'band ' + cls + (b ? ' has-backdrop' : ''), ...(b ? {'data-backdrop': t.title_id} : {})}, b, ...content); };
// Letterboxd's list banner: the backdrop of the list's first title, in the list's own order, that has a picture (sorting
// the page does not change it), with a line naming that title and its credit.
function listBand(l) {
  const lead = [...l.items].sort((a, b) => a.position - b.position).find(x => pictures[x.title_id]);
  return lead ? band(lead, 'list-band', el('p', {class: 'band-credit'}, 'Backdrop: ', link(['title', lead.title_id], {}, lead.name), ' · ',
    link(['credits', lead.title_id], {'data-action': 'backdrop-credit'}, 'Credit'))) : null;
}
// An invented person (the household, a reviewer, the account owner in the header) has no photograph: where Letterboxd
// shows a member's picture, or its default one, Kinodex shows its silhouette in a round frame, named for assistive tools
// with the person's name. size: 'sm' beside a name in a line, 'md' in the member bar, '' (34 px) in the header.
const avatar = (name, {size = 'sm'} = {}) => el('span', {class: ['avatar-dot', size].filter(Boolean).join(' '), role: 'img', 'aria-label': name || 'Member',
  'data-avatar': ''}, silhouette());
const ownerName = () => people.find(p => p.owner)?.name || 'You';
// Letterboxd's member bar over a member's diary, lists and watchlist: the owner's picture, name and diary count.
function memberBar() {
  const owner = people.find(p => p.owner);
  return owner ? el('div', {class: 'member-bar', 'data-member-bar': ''}, avatar(owner.name, {size: 'md'}),
    el('div', {}, el('strong', {}, owner.name), el('small', {class: 'muted'}, plural(owner.diary_entries, 'diary entry', 'diary entries')))) : null;
}
const starText = r => r == null ? '' : '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');
const stars = r => r == null ? el('span', {class: 'stars none'}, 'No rating') : el('span', {class: 'stars', 'aria-label': r === 1 ? '1 star' : r + ' stars', 'data-rating': String(r)}, starText(r));
const badge = (text, tone) => el('span', {class: 'badge', 'data-tone': tone || false}, text);
const personName = id => people.find(p => p.person_id === id)?.name || label(String(id).replace(/^person-/, ''));
const serviceName = id => services.find(s => s.service_id === id)?.name || label(id);
const sevEl = s => el('span', {class: 'sev', 'data-sev': s}, el('i'), el('i'), el('i'), SEVERITY[s] || label(s));
const epCode = e => 'S' + e.season_number + '.E' + e.number;

// ---------- Host connection ----------
// While another MCP client (an assistant reading back to back) holds Core's file lock, Core gives up waiting after 2.5 s
// (runtime/core/mcp.cjs) and the Host answers for it (runtime/web/server.cjs): 400 with Core's
// {"code":-32001,"message":"App is locked; …"} or "MCP request timed out", 400 "Tool discovery failed" on /api/tools,
// or 403 "Business operation not permitted" on /api/call when its own tools/list failed. None of these ran the tool.
// Each is "busy" here, and the page never shows the Host's or Core's words for it. A 403 for a tool this page did not
// discover, and 403 "Invalid request token", are refusals, not busy answers, and are never asked again.
const LOCKED = /App is locked|MCP request timed out|-32001/;
function hostBusy(url, status, text, name) {
  if (url === '/api/tools') return status === 400 && (/Tool discovery failed/.test(text) || LOCKED.test(text));
  if (url !== '/api/call' || !tools.has(name)) return false;
  return status === 400 ? LOCKED.test(text) : status === 403 && text === 'Business operation not permitted';
}
const coded = (code, detail = '') => Object.assign(Error(MESSAGES[code] || MESSAGES.http), {code, detail});
// The background check's read carries X-Kinodex-Check, so a test or a person reading the network can tell it from a
// page's own reads (the Host ignores the header).
let opening = null;
async function request(url, method = 'GET', value, {background = false} = {}) {
  let r;
  // An answer that arrives after another session was opened in this tab belongs to none of its pages. While an access link is
  // being opened, answers and new requests wait until it is known which session the page has.
  const mine = csrf, over = async () => {
    if (!url.startsWith('/api/')) return;
    while (opening) await opening;
    if (mine !== csrf) throw coded('other_session');
  };
  await over();
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf, ...(background ? {'X-Kinodex-Check': 'background'} : {})} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { await over(); throw coded('connection_lost'); }
  // An answer cut off on its way is a lost answer too.
  const out = await r.json().catch(async () => { await over(); if (r.ok) throw coded('connection_lost'); return {}; });
  await over();
  const text = String(out.error || '');
  if (!r.ok && hostBusy(url, r.status, text, value?.name)) throw coded('busy', text);
  // A 401 ("Access link required") means this page's session is not the Host's: a restarted Host makes a new access link
  // and a new session cookie at every start (runtime/web/server.cjs answers 401 before it checks the request token). Only
  // that new link opens a session again, so nothing is asked again, the background check stops, and the page says so.
  if (r.status === 401) { sessionExpired = true; throw coded('access_link', text); }
  // A 403 "Invalid request token": the session's token no longer matches; only a reload opens a new session.
  if (r.status === 403 && url === '/api/call' && text === 'Invalid request token') { sessionExpired = true; throw coded('session_expired', text); }
  if (r.status === 403 && url === '/api/call' && text === 'Business operation not permitted') throw coded('not_available', text);
  if (!r.ok) throw Object.assign(coded('http', text), {code: 'http_' + r.status});
  if (out.version && !older(out.version, latest)) latest = out.version;
  return out;
}
// A read or the tool list that met a busy Host is asked again after about 0.4, 0.9, 1.8 and 3.5 s, each up to a quarter
// longer at random (6.6 to 8.3 s in all, never in step with another client); then the page says Kinodex is busy. A write
// is sent once: a busy answer keeps its request ID, so trying again resends the same request (write(), below).
const RETRY_MS = [400, 900, 1800, 3500];
const pause = attempt => new Promise(done => setTimeout(done, RETRY_MS[attempt] * (1 + Math.random() / 4)));
async function patiently(send) {
  for (let attempt = 0; ; attempt++) {
    try { return await send(); }
    catch (error) { if (error.code !== 'busy' || attempt >= RETRY_MS.length) throw error; await pause(attempt); }
  }
}
// Plain wording for each Kinodex, Core and Host answer; explain() adds the specifics Kinodex reports. A code not listed
// here gets the generic `refused` sentence, never Core's or the Host's own words.
const MESSAGES = {
  stale_version: 'Something changed since this page was loaded (in another window, by your assistant, a catalog update or time passing). The page now shows the current state: check it, then try again.',
  connection_lost: 'The connection dropped before Kinodex answered. Try again: the same request is resent, so it cannot be applied twice.',
  busy: 'Kinodex is busy right now. Try again in a moment.',
  busy_write: 'Kinodex is busy right now and did not answer in time. Try again: the same request is resent, so it cannot be applied twice.',
  lost_unknown: 'It is not known yet whether Kinodex saved this: its answer did not arrive. Try again: the same request is resent, so it cannot be applied twice.',
  lost_unsaved: 'The connection dropped before Kinodex answered, and nothing was changed. Check the page, then try again.',
  lost_reloaded: 'It is not known yet whether your last change was saved: Kinodex has not answered. The page keeps asking, and the change cannot be applied twice.',
  lost_session: 'Kinodex was opened anew before it answered your last change, so it is not known whether that was saved. Check it before you make it again.',
  earlier_unsaved: 'Your earlier change, whose answer was lost, was not saved.',
  earlier_unknown: 'Kinodex has not answered yet whether your earlier change was saved, so this one was not sent. Try again in a moment.',
  session_expired: 'Your session has expired. Reload the page to continue.',
  access_link: 'Your session has ended. Open Kinodex again from your link.',
  not_available: 'That action isn\'t available here.',
  http: 'Kinodex could not answer that request. Try again in a moment.',
  refused: 'Kinodex could not do that just now. Try again in a moment.',
  sync_failed: 'Kinodex could not check this page for changes. It checks again every few seconds.',
  changed: 'Something changed elsewhere since this page was loaded. The page shows it as soon as you finish here.',
  not_found: 'Kinodex has no such record.',
  invalid_date: 'That date is not allowed.',
  invalid_rating: 'Ratings go in half stars, from ½ to 5.',
  invalid_threshold: 'A price alert needs a rent or buy price that this title has in your region.',
  already_true: 'That is already true now, so no alert was saved.',
  duplicate_alert: 'You already have an active alert of this kind for this title.',
  not_active: 'This alert is no longer active (it fired, expired or was deleted), so it cannot be changed.',
  already_submitted: 'You already have an open correction for this. Wait for its decision, or amend it if more information is asked for.',
  already_decided: 'This correction has already been decided or withdrawn.',
  no_change: 'Nothing would change: that is already the current value.',
  object_version_conflict: 'This list or setting changed since you opened it. The page now shows the current state: check it, then try again.',
  idempotency_conflict: 'This request was already used for a different change. Refresh, then try again.',
  invalid_arguments: 'Some fields are missing or not valid.',
  permission_denied: 'This account can read Kinodex but cannot make changes.'
};
// What Kinodex reported is added to these (explain(), below); never to invalid_arguments, whose detail is Core's (but for
// one Kinodex sentence that explain() matches whole).
const DETAIL = new Set(['not_found', 'invalid_date', 'invalid_threshold', 'already_true', 'not_active', 'already_submitted', 'already_decided']);
const WRITES = new Set([T.updateServices, T.saveWatchlist, T.log, T.updateEntry, T.deleteEntry, T.createList, T.saveList, T.deleteList, T.createAlert, T.updateAlert,
  T.deleteAlert, T.submit, T.amend, T.withdraw]);
async function call(name, args = {}) {
  const send = () => request('/api/call', 'POST', {name, arguments: args});
  let r;
  if (!WRITES.has(name)) r = await patiently(send);
  else try { r = await send(); } catch (error) { throw error.code === 'busy' ? Object.assign(Error(MESSAGES.busy_write), {code: 'busy', detail: error.detail}) : error; }
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || MESSAGES.refused), {code: r.status, detail: r.message || ''});
  // The earliest read of a render gives the page its version (paint(), below).
  if (!WRITES.has(name) && rendering && rendering.ticket === ticket && !rendering.version && r.version) rendering.version = r.version;
  return r;
}
// The route's own record read (the title, person, diary entry or list the address names). Its not_found or
// invalid_arguments, while the page is being opened, means the address names nothing: refresh() shows Not found.
const own = promise => promise.catch(error => { throw Object.assign(error, {own: true}); });
// Any other read of a page: one refused for what it asked leaves its part of the page out, and the page says so in place
// and on the status line (refresh(), below); the page stands. A busy Host, a lost connection or an expired session still
// go to the page as a whole.
const PAGE_WIDE = ['busy', 'connection_lost', 'session_expired', 'access_link'];
function part(promise, fallback, what) {
  const at = rendering;
  return promise.catch(error => {
    if (PAGE_WIDE.includes(error.code) || /^http_/.test(error.code || '')) throw error;
    if (at) at.missed.push(what);
    return fallback;
  });
}
// An address value shown back in a note, cut short so a long one cannot push the page sideways.
const echo = v => (String(v).length > 40 ? String(v).slice(0, 37) + '…' : String(v));
const can = name => tools.has(name);
const writable = () => [T.log, T.saveWatchlist, T.createList, T.createAlert, T.submit, T.updateServices].some(can);

// ---------- routing: #/<view>/<arg>/<arg> (the Host refuses query strings) ----------
// An address whose escapes do not decode (#/title/%E0%A4%A) is no page: route() marks it `bad`, and refresh() shows Not
// found for it, as for an unknown view (#/nonsense, #/constructor), a view given more parts than it takes, or a missing or
// malformed record ID (#/title/, #/list/, the tools' own ID pattern). The other parts are page choices (search words, a
// season, a guide version, a year) that the view checks against the tools' schemas before its read; one it cannot use
// gives the page with a note, never Not found.
function route() {
  let parts;
  try { parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); } catch { parts = null; }
  if (!parts) return {view: '', args: [], bad: true};
  while (parts.length > 1 && parts.at(-1) === '') parts.pop();
  const [view, ...args] = parts;
  return {view: view || 'titles', args, bad: false};
}
// How many parts after the view each view takes, and the parts after a title's ID.
const TAKES = {titles: 1, title: 4, person: 1, watch: 1, watchlist: 1, diary: 1, entry: 2, log: 2, reviews: 1, lists: 0, list: 2, alerts: 0, corrections: 0,
  notices: 0, account: 0, credits: 1};
const TITLE_TAKES = {'': 1, credits: 2, guide: 3, episodes: 4, edit: 3};
const RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
function noPage(r) {
  if (r.bad || !Object.hasOwn(VIEWS, r.view) || r.args.length > TAKES[r.view]) return true;
  const [a, b] = r.args;
  if (['title', 'person', 'entry', 'log', 'list'].includes(r.view) && !(a && RECORD_ID.test(a))) return true;
  if (r.view === 'title' && (!Object.hasOwn(TITLE_TAKES, b || '') || r.args.length > TITLE_TAKES[b || ''])) return true;
  if (r.view === 'watchlist' && a && a !== 'edit') return true;
  if (['entry', 'list'].includes(r.view) && b && b !== 'edit') return true;
  if (r.view === 'list' && a === 'new' && b) return true;
  if (['log', 'credits'].includes(r.view) && (r.view === 'log' ? b : a) && !RECORD_ID.test(r.view === 'log' ? b : a)) return true;
  return false;
}
const notFound = () => Object.assign(Error(MESSAGES.not_found), {code: 'not_found', own: true});
// The tools' limits on words a person types or an address carries (tools.json: titles.search and offers.search take at
// most 200 characters; a list name 120; evidence 2,000).
const SEARCH_MAX = 200;
const hashOf = (...xs) => '#/' + xs.filter(x => x != null && x !== '').map(encodeURIComponent).join('/');
let scrollNext = true;
// A real link (it can be opened in a new tab); a plain click on the current route refreshes it.
function link(path, attrs = {}, ...children) {
  const href = hashOf(...path), {onclick: own, ...rest} = attrs;
  return el('a', {href, ...rest, onclick: e => {
    own?.(e);
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash === href) redraw(); else location.hash = href;
  }}, ...children);
}
// After a write, move to the page that shows its result without a second render from hashchange.
async function navigate(path) {
  if (busy && writeHash !== null && location.hash !== writeHash) { await refresh({keepStatus: true}); return; }
  const href = hashOf(...path);
  if (location.hash !== href) { leave(); history.pushState(null, '', href); arrive(); }
  await refresh({keepStatus: true});
}

// ---------- layout: header (mark, search, account, Refresh), sections, status, then the page ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {class: 'kx-nav', 'aria-label': 'Kinodex sections'});
// The search box takes what titles.search takes: at most 200 characters (its schema's maxLength).
const searchBox = el('input', {type: 'search', name: 'query', maxlength: String(SEARCH_MAX), placeholder: 'Search films and series', 'aria-label': 'Search titles'});
// The page sets the box when a page opens or the person asks for a redraw (the Titles page: its address's words; any other:
// none), never in a redraw that keeps what was typed, nor over words typed since that redraw began.
let searchEdits = 0;
searchBox.addEventListener('input', () => { searchEdits++; });
const setSearch = (r, words) => { if (!r.keepSearch && r.searchEdits === searchEdits) searchBox.value = words; };
const searchForm = el('form', {class: 'kx-search', role: 'search', onsubmit: e => { e.preventDefault(); ui.titles = {}; const h = hashOf('titles', searchBox.value.trim()); if (location.hash === h) refresh(); else location.hash = h; }},
  el('span', {class: 'lens', 'aria-hidden': 'true'}), searchBox);
const who = link(['account'], {class: 'kx-account', 'data-account': ''});
const page = el('main', {class: 'page', id: 'page', tabindex: '-1'});
const dialog = el('dialog', {'aria-labelledby': 'dialog-title'});
const header = el('header', {class: 'kx-header'},
  el('div', {class: 'kx-top'},
    link(['titles'], {class: 'kx-brand', 'aria-label': 'Kinodex home'}, el('span', {class: 'kx-mark', 'aria-hidden': 'true'}), el('h1', {}, 'Kinodex')),
    searchForm, who,
    // Refresh reads everything again, the tool list and the account included, and starts an open editor again.
    el('button', {type: 'button', class: 'kx-refresh', 'data-action': 'refresh', onclick: () => {
      // Refresh shows what is stored in place of what is typed; a page that is not on screen (it could not load) loses nothing.
      if (root.dataset.rendered === location.hash && !['busy', 'error'].includes(root.dataset.view)) { ui.order = null; ui.edits.delete(route().args[0]); ui.targets.clear(); }
      refresh({full: true});
    }}, '↻ Refresh')),
  nav);
const footer = el('footer', {class: 'kx-foot'}, 'Titles, episodes, cast and crew from Wikidata, Wikipedia (CC BY-SA 4.0) and TVmaze (CC BY-SA 4.0). Pictures from Wikimedia Commons. ',
  link(['credits'], {'data-action': 'picture-credits'}, 'Credits'));
root.replaceChildren(header, status, page, footer, dialog);
const SECTIONS = [['titles', 'Titles'], ['watch', 'Where to watch'], ['watchlist', 'Watchlist'], ['diary', 'Diary'], ['reviews', 'Reviews'], ['lists', 'Lists'],
  ['alerts', 'Alerts'], ['corrections', 'Corrections'], ['notices', 'Notices'], ['account', 'Account']];
const SECTION_OF = {title: 'titles', person: 'titles', entry: 'diary', log: 'diary', list: 'lists'};
function renderHeader(r) {
  const current = SECTION_OF[r.view] || r.view;
  nav.replaceChildren(...SECTIONS.map(([view, text]) => link([view], {'aria-current': view === current ? 'page' : false}, text)));
  if (!account) return;
  const owner = people.find(p => p.owner) || {name: 'Your account'};
  who.replaceChildren(el('div', {class: 'who'}, el('strong', {}, owner.name),
    el('small', {}, account.region + ' · ' + (account.service_ids.map(serviceName).join(', ') || 'no services'))),
  avatar(owner.name, {size: ''}));
  who.dataset.account = account.account_id;
  const on = nav.querySelector('[aria-current=page]');
  if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
}

// ---------- status line, tab title, loading ----------
// #status[data-state] says what the line holds: "fresh" ("Up to date.", said only right after the page's data was read,
// by a render or by the background check), "loading", "saving", "changed" (a change made elsewhere waits until the person
// finishes a form or dialog), "sync" (two background checks in a row failed), "expired", "busy", "message" (a
// confirmation), "none" (a page that shows no data, such as Not found) or "error" (a refusal, with data-error and data-code).
function sayState(state, text, code) {
  status.textContent = text; status.dataset.state = state;
  delete status.dataset.error; delete status.dataset.pinned; status.setAttribute('aria-live', 'polite');
  if (code) status.dataset.code = code; else delete status.dataset.code;
}
// What was done is in sight without scrolling: out of the window, the line is held under the header, as a refusal is, and never
// lies over the control just used.
const say = (text, ...more) => {
  sayState('message', text);
  status.append(...more);
  const b = status.getBoundingClientRect();
  if (b.top >= header.getBoundingClientRect().bottom - 1 && b.bottom <= innerHeight) return;
  pin();
  const used = document.activeElement;
  if (!used || used === page || !page.contains(used)) return;
  const at = used.getBoundingClientRect(), hidden = status.getBoundingClientRect().bottom - at.top;
  if (hidden > 0 && at.bottom > 0) window.scrollBy(0, -hidden - 4);
};
const fresh = () => sayState('fresh', 'Up to date.');
const current = () => (['not-found', 'access', 'busy', 'error'].includes(root.dataset.view) ? sayState('none', '') : fresh());
// A refusal is said on the status line and, where there is one, in its form's own message box, beside Save: the form may
// have been drawn anew since (boxNow). It is announced once: by the box (role=alert), or by the line when no box shows it.
// The line then stays under the header while the page is scrolled (CSS: #status[data-pinned]).
function fail(error, box) {
  const at = boxNow(box), text = scrub(error.message);
  if (at) status.setAttribute('aria-live', 'off');
  status.textContent = text; status.dataset.state = 'error'; status.dataset.code = error.code || 'error'; status.dataset.error = 'true';
  if (at) { delete status.dataset.pinned; at.setAttribute('role', 'alert'); at.textContent = text; at.dataset.code = error.code || 'error'; } else { status.setAttribute('aria-live', 'polite'); pin(); }
  return at;
}
const pin = () => { headHeight(); status.dataset.pinned = ''; };
// The background check draws the page anew under a message the person has not acted on yet: the message goes on in the box
// that takes its place, and in sight if it was; with no such box left, a refusal is pinned on the line. It was announced
// when it came, so the new box says it without role=alert until it holds another message. A note with what was entered in a
// form that is gone (notKept) goes on too, on its record's card or at the top of the page: nothing else shows those words.
function holdMessage() {
  const box = [...page.querySelectorAll('.inline-error:not([data-still-saving])')].find(n => n.textContent), notes = [...page.querySelectorAll('[data-not-kept]')].filter(n => !n.closest('form'));
  if (!box && !notes.length) return null;
  const b = box?.getBoundingClientRect(), seen = b && b.top >= header.getBoundingClientRect().bottom && b.bottom <= innerHeight;
  return () => {
    for (const n of notes) { const card = cardNow(cardKey(n) || n.dataset.ofCard); if (card) card.append(n); else page.prepend(n); }
    if (!box) return;
    const at = boxNow(box);
    if (at) { at.removeAttribute('role'); at.textContent = box.textContent; at.dataset.code = box.dataset.code || ''; if (seen) inSight(at); }
    else if (status.dataset.error) pin();
  };
}
// The message box that stands where `box` stood: on the same record's card, in the same form, or on the page itself.
function boxNow(box) {
  if (!box || box.closest('dialog')) return box?.isConnected && dialog.open ? box : null;
  const shown = n => (n && !n.closest('details:not([open])') ? n : null);
  if (box.isConnected) return shown(box);
  const card = box.closest('article'), record = card && RECORD_ATTRS.find(a => card.hasAttribute(a));
  if (record) return shown(page.querySelector('article[' + record + '="' + cssEscape(card.getAttribute(record)) + '"] .inline-error'));
  const form = box.closest('form'), kind = form && form.getAttributeNames().find(a => /^data-.*-form$/.test(a));
  if (form) return kind ? shown(page.querySelector('form[' + kind + '="' + cssEscape(form.getAttribute(kind)) + '"] .inline-error')) : null;
  return page.querySelector(':scope > .inline-error');
}
// One message at a time: a form's own message (a field missing, nothing to save) takes the place of an earlier refusal, on
// the line or in another box, and is brought into sight.
function ownMessage(box) {
  if (!box) return;
  if (status.dataset.error) sayState('none', '');
  clearBoxes(box); box.setAttribute('role', 'alert');
  inSight(box);
}
function clearBoxes(but) { for (const n of page.querySelectorAll('.inline-error')) if (n !== but) { n.textContent = ''; delete n.dataset.code; n.setAttribute('role', 'alert'); } }
// After Save the refusal and the notes it left are brought into the part of the window the header leaves free; if they do
// not all fit, the message itself (or, with none, the first note).
const headHeight = () => root.style.setProperty('--head', header.offsetHeight + 'px');
function inSight(box) {
  const from = Math.max(header.getBoundingClientRect().bottom, 'pinned' in status.dataset ? status.getBoundingClientRect().bottom : 0), room = innerHeight - from;
  const span = xs => { const rects = xs.map(n => n.getBoundingClientRect()); return {top: Math.min(...rects.map(x => x.top)) - 8, bottom: Math.max(...rects.map(x => x.bottom)) + 8}; };
  const own = box?.isConnected && box.textContent ? [box] : [], notes = [...page.querySelectorAll('[data-changed-elsewhere], [data-titles-choice], [data-not-kept]')];
  if (!own.length && !notes.length) return;
  let at = span([...notes, ...own]);
  if (at.bottom - at.top > room) at = span(own.length ? own : [notes[0]]);
  if (at.top < from || at.bottom - at.top > room) window.scrollBy(0, at.top - from); else if (at.bottom > innerHeight) window.scrollBy(0, at.bottom - innerHeight);
}
window.addEventListener('resize', () => { if ('pinned' in status.dataset) headHeight(); });
// While a read runs the page is marked busy and its write buttons are off. A page that stays (a filter, Show more, the
// same address again) is dimmed under "Loading…"; a page change shows a loading panel in its place (placeholder()), so
// the old page never stands under the new address (CSS: #app[aria-busy=true]).
function loading(on) {
  root.setAttribute('aria-busy', String(on));
  // After the session ended nothing can be written, so the write controls and held fields stay off.
  const off = on || sessionExpired;
  for (const b of document.querySelectorAll('[data-write]')) b.disabled = off || b.hasAttribute('data-off');
  // While a write runs, the page's and the dialog's fields are held too (not the header search), so nothing typed meanwhile
  // is lost or taken for saved; a field that was off already stays off.
  // The editors' own controls (move, remove, find, add) are held with them: they change what the pending save replaces.
  if (on && busy) for (const x of document.querySelectorAll('#page input, #page textarea, #page select, dialog input, dialog textarea, dialog select, #page button:is([data-action=top], [data-action=up], [data-action=down], [data-action=remove], [data-action=find], [data-action=add], [data-action=discard])')) if (!x.disabled) { x.disabled = true; x.dataset.heldByWrite = ''; }
  if (!off) for (const x of document.querySelectorAll('[data-held-by-write]')) { x.disabled = false; delete x.dataset.heldByWrite; }
  const again = document.querySelector('.kx-refresh'); if (again) again.disabled = busy;
}
// A write and a page render can overlap (a section tab clicked while a write runs). Whichever ends last gives the page back
// (the write checks whether the latest render is still running; that render, when it ends, checks the write):
// until then it stays busy, its write buttons stay off and the header Refresh stays off while the write runs, so a
// render that ends first never says "Up to date." or lets go of the page under a pending write (round of 2026-12-18).
function release() {
  if (busy) return;
  loading(false);
  for (const b of heldByWrite) if (b.isConnected && !b.hasAttribute('data-off')) b.disabled = false;
  heldByWrite = [];
}
// The tab title follows the page: "<item or page> · Kinodex".
const setTitle = text => { document.title = text ? text + ' · Kinodex' : 'Kinodex'; };
const placeholder = () => el('div', {class: 'kx-loading', 'data-loading': ''}, el('span', {class: 'kx-spinner', 'aria-hidden': 'true'}), el('p', {}, 'Loading…'),
  el('div', {class: 'kx-skel', 'aria-hidden': 'true'}, el('i'), el('i'), el('i')));
// Views draw through paint(r, …): only the render that is still current may replace the page, and only then does the page
// take that render's version.
let ticket = 0, rendering = null, pressedAt = 0;
// A press of the main button that has begun. It ends after the click that follows, with a context menu, when the window loses
// the focus, and by itself after 8 s: a release outside the page is never heard.
const PRESS_MS = 8000, pressing = () => pressedAt > 0 && performance.now() - pressedAt < PRESS_MS;
window.addEventListener('pointerdown', e => { pressedAt = e.button === 0 ? performance.now() : 0; }, true);
for (const type of ['blur', 'contextmenu']) window.addEventListener(type, () => { pressedAt = 0; }, true);
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => setTimeout(() => { pressedAt = 0; }), true);
// What each field was drawn with (in an edit form, its saved value): a redraw tells from it what the person entered, and,
// in an edit form, a field changed elsewhere from one that was not (keepView, below).
const drawn = new WeakMap(), fieldValue = n => (['checkbox', 'radio'].includes(n.type) ? n.checked : n.value);
const fieldsOnPage = () => [...page.querySelectorAll('input[name], select[name], textarea[name]')];
function paint(r, ...xs) {
  if (r.ticket !== ticket) return false;
  // A question opened, or a press begun, while the background check read: it is about the page as it stands. The next check
  // reads again.
  if (r.quiet && (dialog.open || pressing())) { r.dropped = true; return false; }
  // What is open, typed or focused is taken as the page is replaced, not when its reads began: a person may type meanwhile.
  const again = r.keep?.(), sayOn = (r.quiet || r.keepNotes) && holdMessage(), focused = document.activeElement, moved = focused !== r.focusAt && page.contains(focused) && focusKey(focused);
  const caret = moved && ['text', 'search', 'textarea'].includes(focused.type) ? [focused.selectionStart, focused.selectionEnd] : null;
  stir(r.quiet);
  // The page shown and its address change together, so leave() never looks for a form's fields under another page's address.
  root.dataset.rendered = r.hash; root.dataset.view = r.view;
  page.replaceChildren(...xs.flat(Infinity).filter(x => x != null && x !== false));
  for (const n of fieldsOnPage()) drawn.set(n, fieldValue(n));
  again?.(); owed = '';
  if (r.arriving) resume(r);
  if (moved && refocus(moved) && caret && document.activeElement.setSelectionRange) document.activeElement.setSelectionRange(...caret);
  if (sayOn) sayOn();
  pageVersion = r.version || latest;
  return true;
}

// ---------- focus, dialogs and panels ----------
// A selector that finds the same control again after the page is drawn anew (by a write, the background check or a
// refusal): its action, name or link, inside the record it belongs to.
const cssEscape = v => globalThis.CSS.escape(v);
const RECORD_ATTRS = ['data-alert-id', 'data-correction-id', 'data-entry-id', 'data-list-id', 'data-offer-id', 'data-review-id', 'data-episode-id', 'data-title-id'];
function focusKey(node) {
  if (!node || node === document.body || !root.contains(node) || node.closest('dialog')) return null;
  const own = ['data-action', 'data-filter', 'data-source', 'data-season', 'data-field'].find(a => node.hasAttribute(a));
  let sel = own ? node.tagName.toLowerCase() + '[' + own + '="' + cssEscape(node.getAttribute(own)) + '"]'
    : node.tagName === 'A' && node.getAttribute('href') ? 'a[href="' + cssEscape(node.getAttribute('href')) + '"]'
    : node.name ? node.tagName.toLowerCase() + '[name="' + cssEscape(node.name) + '"]' + (['checkbox', 'radio'].includes(node.type) && node.hasAttribute('value') ? '[value="' + cssEscape(node.value) + '"]' : '')
    : node.tagName === 'SUMMARY' && node.parentElement?.dataset.panel ? 'details[data-panel="' + cssEscape(node.parentElement.dataset.panel) + '"] > summary' : null;
  if (!sel) return null;
  const holder = node.parentElement?.closest(RECORD_ATTRS.map(a => '[' + a + ']').join(','));
  if (holder) { const a = RECORD_ATTRS.find(x => holder.hasAttribute(x)); sel = '[' + a + '="' + cssEscape(holder.getAttribute(a)) + '"] ' + sel; }
  return sel;
}
const refocus = key => {
  const n = key && root.querySelector(key);
  if (!n || n.disabled || !n.getClientRects().length) return false;
  if (n.tabIndex < 0 && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
  n.focus({preventScroll: true});
  return document.activeElement === n;
};
// Where the focus goes when the control used is gone or off once the page is drawn anew: the same control, else the one that
// takes its place, else the same control of the next record (or the one before), else the nearest thing it was about.
const TWIN = {watchlist: 'unwatchlist', unwatchlist: 'watchlist', 'show-spoilers': 'hide-spoilers', 'hide-spoilers': 'show-spoilers', 'show-synopses': 'hide-synopses',
  'hide-synopses': 'show-synopses', top: 'down', up: 'down', down: 'up', next: 'prev', prev: 'next', 'keep-mine': 'save-order', 'use-saved': 'save-order'};
const AFTER = {reveal: '.review-text', notify: '[data-notify=set]'};
const ELSE = {remove: ['input[name=add]', '[data-action=save-order]', '[data-action=discard]'], add: ['input[name=add]'], 'keep-mine': ['[data-action=save-list]'], 'use-saved': ['[data-action=save-list]'],
  'delete-alert': ['#page h2'], withdraw: ['#page h2'], 'start-over': ['#page form :is(input, select, textarea)', '#page [data-reorder] button:not(:disabled)']};
function nextFocus(node) {
  const key = focusKey(node), action = node?.dataset?.action;
  if (!key) return [];
  const keys = [key];
  if (!action || !page.contains(node)) return keys;
  const holder = node.parentElement.closest(RECORD_ATTRS.map(x => '[' + x + ']').join(',')), attr = holder && RECORD_ATTRS.find(a => holder.hasAttribute(a));
  const mine = attr ? '[' + attr + '="' + cssEscape(holder.getAttribute(attr)) + '"] ' : '';
  if (TWIN[action]) keys.push(mine + '[data-action="' + TWIN[action] + '"]');
  if (AFTER[action]) keys.push(mine + AFTER[action]);
  if (action === 'show-more') {
    const list = node.closest('p').previousElementSibling, box = list.closest('[data-other-group]') ? '[data-other-group] > .card' : '[data-review-list]';
    keys.push(box + ' > :nth-child(' + (list.children.length + 1) + ') a');
  }
  if (attr) {
    const all = [...page.querySelectorAll('[' + attr + '] [data-action="' + action + '"]')], i = all.indexOf(node);
    keys.push(...[...all.slice(i + 1), ...all.slice(0, i).reverse()].map(focusKey));
  }
  return [...keys, ...(ELSE[action] || [])];
}
// What a person had open or typed on the page, kept when the same address is drawn anew: open panels (<details>), and the
// values the person entered in form fields when the page draws itself anew (the background check, the re-read after
// a stale refusal, a write made elsewhere on the page, such as "+ Add to watchlist" beside a half-filled alert form, or a
// redraw that saves nothing, such as "Show it anyway" or Next). A redraw the person asked for (Refresh, Clear, Apply) shows
// what was read, not what was typed before, and so does the form whose write it follows (`skip`), which starts afresh;
// what is typed while its reads run stays there too. A field the person left alone shows what was read. The header search
// is outside the page: only setSearch() (below) writes it.
// An edit form (form[data-edit-record]: a form filled from a stored record that saves changes to it) is kept field by
// field (2026-12-27): a field whose saved value is drawn as before keeps what was typed; a field whose saved value changed
// elsewhere shows the new one, and a form that held typed changes then says which fields those are. So an old value never
// stands over a newer one, and the save, which compares with the record as now drawn, sends only what the person changed.
// What the person entered that the page can no longer hold is named, never dropped silently (notKept): a choice no longer
// offered, or the entries of a form that is gone because its record was closed elsewhere.
// keepView() is called as a redraw begins and answers r.keep: paint() calls it just before it replaces the page, and calls
// what that answers just after. A second paint of the same redraw starts again from the first one's fields.
function keepView({fields: keepFields = false, skip = null} = {}) {
  let start = new Map(fieldsOnPage().map(n => [n, fieldValue(n)])), kept = null;
  const noted = [...page.querySelectorAll('[data-draft]')].map(n => n.closest('form')).filter(f => f && f !== skip && !skip?.contains(f)).map(formKey);
  return () => {
    const open = openPanels(), now = fieldsOnPage(), typed = n => fieldValue(n) !== start.get(n);
    const fields = [...(kept || []).filter(f => !f.now || !typed(f.now)), ...takeFields(now.filter(n => typed(n) || (!kept && keepFields && !skip?.contains(n))))];
    return () => {
      openAgain(open);
      const notes = putBack(fields);
      kept = fields; start = new Map(fieldsOnPage().map(n => [n, fieldValue(n)]));
      notes();
      for (const key of noted) { const form = page.querySelector(key); if (form && !form.querySelector('[data-draft]') && fieldsIn(form).some(n => entered(n))) noteDraft(form, key); }
    };
  };
}
const panelName = d => d.dataset.panel || (d.querySelector(':scope > summary')?.textContent || '').replace(/\s*\(\d+\)$/, '');
const openPanels = () => [...page.querySelectorAll('details[open]')].map(panelName);
const openAgain = open => { for (const d of page.querySelectorAll('details')) if (open.includes(panelName(d))) d.open = true; };
// A selector that finds a form again once the page is drawn anew, and the card of the record it is on.
const cardKey = node => { const item = node.closest('article'), attr = item && RECORD_ATTRS.find(a => item.hasAttribute(a)); return attr ? 'article[' + attr + '="' + cssEscape(item.getAttribute(attr)) + '"]' : null; };
function formKey(form) {
  const kind = form.getAttributeNames().find(a => /^data-.*-form$/.test(a)), card = cardKey(form);
  return kind ? 'form[' + kind + '="' + cssEscape(form.getAttribute(kind)) + '"]' : card ? card + ' form' : 'form.' + form.classList[0];
}
// What the person entered in the fields `nodes`, as plain values: takeFields() reads it from the page, putBack() puts it into
// the page as drawn anew, and answers the function that writes the notes on what could not be put back.
const differs = n => drawn.has(n) && fieldValue(n) !== drawn.get(n);
// The write of a form (or editor) whose result the page has not said yet. A value set back to what it was before that write
// equals the one the form was drawn with, but the person chose it after another was sent: it counts as entered too.
const lastSent = of => [...unsaid, ...pending.values()].filter(p => !p.none && of(p)).pop();
const setBack = (n, at = location.hash) => {
  const form = n.closest('form'), key = form && focusKey(n), p = key && lastSent(x => x.from === at && x.put?.includes(key) && x.form === formKey(form));
  return !!p && asSaved(n.type, fieldValue(n)) !== asSaved(n.type, p.sent[key]);
};
const entered = (n, at) => differs(n) || setBack(n, at);
function takeFields(nodes, at) {
  const typedIn = new Set(fieldsOnPage().filter(n => entered(n, at) || n.validity.badInput).map(n => n.closest('form')));
  return nodes.map(n => {
    const form = n.closest('form'), part = n.validity.badInput;
    // data-chosen: a preselected choice the rest of the form is about counts as chosen once anything else is entered.
    return {key: focusKey(n), form: form && formKey(form), card: cardKey(n), about: n.closest('article')?.querySelector('h3')?.textContent || '', name: fieldName(n), field: n.name, part, entered: part || entered(n, at) || ('chosen' in n.dataset && typedIn.has(form)),
      type: n.type, value: n.value, checked: n.checked, edit: !!n.closest('form[data-edit-record]'), was: drawn.get(n), typed: typedIn.has(form), words: enteredWords(n)};
  });
}
// Whether the value now saved is one this page sent, its answer lost: no change from elsewhere.
const ownSave = (f, now) => [...unsaid, ...pending.values()].some(p => p.from === location.hash && p.form === f.form && p.sent && f.key in p.sent && asSaved(f.type, p.sent[f.key]) === now);
function putBack(fields) {
  const changed = new Map(), lost = new Map(), parts = new Map(), standing = new Map(), add = (map, k, x) => map.set(k, [...(map.get(k) || []), x]);
  const lose = f => { if (f.form && f.entered) add(lost, f.form, f); };
  for (const f of fields) {
    const n = f.now = f.key && page.querySelector(f.key), tick = ['checkbox', 'radio'].includes(f.type);
    if (!n) { lose(f); continue; }
    const form = n.closest('form'); standing.set(f.form, form);
    if (f.edit && form?.matches('[data-edit-record]') && drawn.get(n) !== f.was && !ownSave(f, drawn.get(n))) { if (f.typed) add(changed, form, fieldName(n)); continue; }
    if (!f.entered) continue;
    if (f.part) { if (form) add(parts, form, f.name); continue; }
    if (n.tagName === 'SELECT' && ![...n.options].some(o => o.value === f.value)) { lose(f); if (f.edit || !f.form) continue; }
    if (fieldValue(n) === (tick ? f.checked : f.value)) continue;
    if (tick) n.checked = f.checked; else n.value = f.value;
    for (const type of ['input', 'change']) n.dispatchEvent(new Event(type, {bubbles: true}));
  }
  return () => {
    for (const [form, xs] of changed) changedElsewhere(form, xs);
    for (const [form, xs] of lost) notKept(standing.get(form), xs);
    for (const [form, xs] of parts) besideSave(form, el('div', {class: 'banner warn full', role: 'note', 'data-part': ''}, el('p', {}, 'Not complete, so not kept: ' + xs.join(', ') + '. Enter it again.')));
  };
}
const besideSave = (form, note) => { const at = form.querySelector('button[type=submit]')?.closest('.form-actions, .log-foot'); if (at) at.before(note); else form.append(note); };
// A field's name in that note: its label, or data-note-name where the label alone would not name it ("Below").
function fieldName(n) {
  const group = n.closest('.field'), own = n.closest('label');
  return n.dataset.noteName || ((group ? group.querySelector(':scope > span') : own?.querySelector('strong') || own)?.textContent || '').replace(/\s*\((?:required|optional)\)$/, '').trim();
}
// The note an edit form or the list editor gets when fields the person had not saved were replaced: which ones changed
// elsewhere, by name, beside the form's Save. A field the person then changes leaves the note, which goes with the last one:
// it no longer shows the saved value. `left` hears of each.
function changedElsewhere(form, xs, left) {
  const names = [...new Set(xs.filter(Boolean))], one = names.length === 1 && names[0] !== 'Titles';
  const note = el('div', {class: 'banner warn full', role: 'note', 'data-changed-elsewhere': names.join('|')}, el('p', {},
    (names.length ? 'Changed elsewhere since you opened this: ' + names.join(', ') + '. ' + (one ? 'It now shows the saved value' : 'They now show the saved values')
      : 'Part of this changed elsewhere since you opened it, and now shows the saved values') + '; the rest of what you typed is kept.'));
  besideSave(form, note);
  form.addEventListener('input', function drop(e) {
    if (!note.isConnected) return form.removeEventListener('input', drop);
    const name = fieldName(e.target);
    if (!names.includes(name)) return;
    form.removeEventListener('input', drop); note.remove(); left?.(name);
    const rest = names.filter(x => x !== name);
    if (rest.length) changedElsewhere(form, rest, left);
  });
}
// That card as now drawn; null when it is gone or in a closed panel.
function cardNow(key) {
  const card = key && page.querySelector(key);
  return card && !card.closest('details:not([open])') ? card : null;
}
// What a field holds, in words: its choice, day or text.
function enteredWords(n) {
  if (['checkbox', 'radio'].includes(n.type)) return '“' + (n.closest('label')?.textContent.trim() || fieldName(n)) + '” ' + (n.checked ? 'ticked' : 'not ticked');
  const text = n.tagName === 'SELECT' ? n.selectedOptions[0]?.textContent || '' : n.type === 'date' && n.value ? day(n.value) : n.value.trim();
  return fieldName(n) + (n.validity.badInput ? ', not complete' : text ? ' “' + text + '”' : ' left empty');
}
// The note for what was entered (`xs`: fields, as taken) and could not be kept: in the form as now drawn (`now`), beside its
// Save, for a choice no longer offered; or, when the form is gone, on its record's card, or at the top of the page if the
// card is not in sight.
function notKept(now, xs) {
  const what = xs.map(f => f.words).join(', '), card = cardNow(xs[0].card), name = !card && xs[0].about;
  const note = el('div', {class: 'banner warn full', role: 'note', 'data-not-kept': '', ...(xs[0].card ? {'data-of-card': xs[0].card} : {})}, el('p', {}, now
    ? 'No longer offered since you opened this: ' + what + '. Choose again; the rest of what you entered is kept.'
    : (name ? name + ': the' : 'The') + ' form you were filling in is no longer on this page, so what you entered was not saved: ' + what + '.'));
  if (!now) { if (card) card.append(note); else page.prepend(note); return; }
  now.addEventListener('input', e => { if (xs.some(f => f.field === e.target.name)) note.remove(); });
  besideSave(now, note);
}
// A redraw that saves nothing and that the person did not ask to start afresh (a spoiler review shown, a page of results,
// a filter chip or menu, Show more) keeps what was typed in the page's forms, as a write elsewhere on the page does.
const redraw = () => refresh({keepFields: true});
// A summary says whether its panel is open (aria-expanded), and Escape closes an open panel, giving its summary the focus.
const markPanels = () => { for (const s of page.querySelectorAll('details > summary')) s.setAttribute('aria-expanded', String(s.parentElement.open)); };
document.addEventListener('toggle', e => { const s = e.target.querySelector?.(':scope > summary'); if (s) s.setAttribute('aria-expanded', String(e.target.open)); }, true);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || dialog.open || e.defaultPrevented) return;
  const open = document.activeElement?.closest?.('details[open]');
  if (open && page.contains(open)) { e.preventDefault(); open.open = false; open.querySelector(':scope > summary')?.focus(); }
});
// The control that opened a dialog: marked aria-expanded while the dialog is open, and given the focus back when it
// closes, or its counterpart on the page drawn anew after a write. A route change (browser Back) closes an open dialog
// first (hashchange, below): a dialog never outlives its page, and never writes from another page.
let lastClicked = null, opener = null, dialogGone = false, dialogHash = '', pendingFocus = null;
root.addEventListener('click', e => { lastClicked = e.target.closest('button, a, summary, [role=button]'); }, true);
function showDialog() {
  dialogGone = false; dialogHash = location.hash;
  const from = document.activeElement && document.activeElement !== document.body ? document.activeElement : lastClicked;
  opener = from ? {node: from, key: focusKey(from)} : null;
  if (from?.hasAttribute('aria-haspopup')) from.setAttribute('aria-expanded', 'true');
  stir();
  dialog.showModal();
  stepAside();
}
// The confirming button never opens at the place just pressed: the dialog moves down, or up, by as much.
function stepAside() {
  dialog.style.removeProperty('--aside');
  const n = dialog.querySelector('[data-action=dialog-ok]');
  if (!n || !press || performance.now() - press.at > 3000) return;
  const at = n.getBoundingClientRect(), box = dialog.getBoundingClientRect();
  if (!within(at, press, 24)) return;
  const down = press.y + 25 - at.top, up = at.bottom + 25 - press.y, by = box.bottom + down <= innerHeight - 8 ? down : box.top - up >= 8 ? -up : 0;
  if (by) dialog.style.setProperty('--aside', Math.round(by) + 'px');
}
dialog.addEventListener('close', () => {
  stir();
  const was = opener;
  opener = null;
  if (!was) return;
  if (was.node.isConnected) was.node.setAttribute('aria-expanded', 'false');
  if (dialogGone) return;
  setTimeout(() => {
    if (was.node.isConnected && !was.node.disabled) { was.node.focus({preventScroll: true}); return; }
    if (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement)) return;
    if (!refocus(was.key)) page.focus({preventScroll: true});
  });
});
// A click outside the dialog (on its backdrop) closes it as Cancel does, at every width; a confirmation so closed does nothing.
dialog.addEventListener('click', e => {
  if (e.target !== dialog) return;
  const b = dialog.getBoundingClientRect();
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close();
});

// ---------- a second press at the same spot ----------
// When a press opens a dialog or moves the page, a second press at the same spot meets a control the person has not seen
// there. It does nothing, and that control is outlined for a moment: a pointer press where the last one was (the pointer has
// not moved away, nothing was scrolled and no key was pressed), soon after it or after the page moved, on a control that was
// not there at the first press. So does a press just after the page was drawn anew by itself, when that brought another
// control under a resting mouse or a finger. The keyboard and assistive tools, which act on a control and not on a spot, are
// never held back, and neither is a press anywhere else.
const GUARD_MS = 1500, REDRAWN_MS = 500, CONTROL = 'button, a[href], summary, input, select, textarea, label';
let press = null, pointer = null, stirred = 0, redrawn = null, unaimed = null;
const within = (r, p, d) => p.x >= r.left - d && p.x <= r.right + d && p.y >= r.top - d && p.y <= r.bottom + d;
const controlOf = t => { const n = t?.closest?.(CONTROL); return n ? n.control || n : t === dialog ? dialog : null; };
// The page is about to move; `byItself`: without a press, so where each control on screen stood is remembered.
function stir(byItself = false) {
  if (!byItself) { stirred = performance.now(); return; }
  redrawn = {at: performance.now(), spots: [...page.querySelectorAll(CONTROL)].map(n => [focusKey(n.control || n), n.getBoundingClientRect()]).filter(([key, b]) => key && b.height && b.bottom > 0 && b.top < innerHeight)};
}
function controlsAt(p) {
  const found = new Set();
  for (const dx of [0, -p.slack, p.slack]) for (const dy of [0, -p.slack, p.slack]) { const n = controlOf(document.elementFromPoint(p.x + dx, p.y + dy)); if (n) found.add(n); }
  return [...found].map(n => [n, focusKey(n)]);
}
function notAimed(e, n) {
  const now = performance.now(), key = focusKey(n);
  if (press && now - Math.max(press.at, stirred) < GUARD_MS && !press.controls.some(([was, k]) => was === n || (k && k === key))) return true;
  if (!redrawn || now - redrawn.at > REDRAWN_MS || (e.pointerType === 'mouse' && pointer?.at > redrawn.at) || !page.contains(n)) return false;
  return !redrawn.spots.some(([k, b]) => k === key && within(b, {x: e.clientX, y: e.clientY}, 6));
}
const movedAway = e => press && Math.hypot(press.x - e.clientX, press.y - e.clientY) > press.slack;
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || (pointer && pointer.x === e.clientX && pointer.y === e.clientY)) return;
  pointer = {x: e.clientX, y: e.clientY, at: performance.now()};
  if (movedAway(e)) press = null;
}, true);
document.addEventListener('pointerdown', e => {
  if (movedAway(e)) press = null;
  const n = controlOf(e.target);
  unaimed = n && notAimed(e, n) ? n : null;
  if (unaimed) {
    e.stopImmediatePropagation();
    n.dataset.pressAgain = ''; setTimeout(() => { delete n.dataset.pressAgain; }, 700);
    return;
  }
  press = {x: e.clientX, y: e.clientY, at: performance.now(), slack: e.pointerType === 'mouse' ? 6 : 24};
  press.controls = controlsAt(press);
}, true);
// A finger moves a little during a tap: only a scroll (the browser then cancels the press) or a clear way off counts.
document.addEventListener('pointercancel', () => { press = null; unaimed = null; }, true);
document.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' && movedAway(e)) press = null; }, true);
for (const type of ['wheel', 'keydown']) document.addEventListener(type, () => { press = null; unaimed = null; }, {capture: true, passive: true});
document.addEventListener('mousedown', e => { if (unaimed) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
// A press that lifts late: the click counts only on the control the press went down on, or on one that stood at the same place
// then (a finger beside a small button gives the button the click). Either way that control was on when the press began, so
// one that came back, or came under the finger, meanwhile does nothing. A question's buttons count only in the same question.
let down = null;
// A busy page takes no presses at all (CSS: #app[aria-busy=true]), so its links are off then too.
const isOn = n => n === dialog || !(n.disabled || (busy && n.matches('[data-write]')) || getComputedStyle(n).pointerEvents === 'none');
window.addEventListener('pointerdown', e => {
  const n = controlOf(e.target), at = {x: e.clientX, y: e.clientY};
  down = {n, stood: [...document.querySelectorAll(CONTROL)].map(x => [x, x.getBoundingClientRect()]).filter(([x, b]) => (x.control || x) === n || within(b, at, 40)).map(([x, b]) => { const c = x.control || x; return {n: c, key: focusKey(c), on: isOn(c), x: b.left, y: b.top}; })};
}, true);
window.addEventListener('pointercancel', () => { down = null; }, true);
function lateOn(target, n) {
  if (!down) return true;
  if (n === dialog) return down.n !== dialog;
  const key = !dialog.contains(n) && focusKey(n), b = (target.closest(CONTROL) || n).getBoundingClientRect();
  return !down.stood.some(d => d.on && (d.n === n || (key && d.key === key)) && (d.n === down.n || Math.hypot(d.x - b.left, d.y - b.top) <= 4));
}
document.addEventListener('click', e => {
  const n = controlOf(e.target), late = e.detail > 0 && ['mouse', 'touch', 'pen'].includes(e.pointerType) && n && lateOn(e.target, n);
  if ((unaimed && e.detail > 0) || late) { e.preventDefault(); e.stopImmediatePropagation(); }
  if (late && n !== dialog && n !== unaimed) { n.dataset.pressAgain = ''; setTimeout(() => { delete n.dataset.pressAgain; }, 700); }
  unaimed = null;
}, true);
// A key held down presses a control once.
document.addEventListener('keydown', e => { if (e.repeat && ['Enter', ' '].includes(e.key) && e.target.closest?.('button, a, summary')) e.preventDefault(); }, true);

// ---------- what was typed and not sent, and the place on each page ----------
// What a person typed in a form and has not sent is kept when they leave its page (Cancel, a link, Back, another section, a
// reload), and is there again when that page is opened: in every form that saves something. The form then says so and offers
// to start over. It goes when the form is sent, and Refresh starts the page afresh. It is put back field by field, as in a
// redraw (putBack): a field whose saved value changed meanwhile shows the new one, and the form names it. The list and
// watchlist editors keep what they hold themselves (ui.edits, ui.order). Search boxes and filters are not kept.
const drafts = new Map(), sentForms = new WeakSet();
const draftForms = () => [...page.querySelectorAll('form:not(.filters, [role=search], .lb-search, [data-list-form])')];
// The place on each page of this tab's history: how far it was scrolled, its open panels, its filters and the control last
// used. Back and Forward come to an entry that has its place; a new address opens at the top. The browser's own scroll
// restoration is off, since a page is drawn only after its reads.
history.scrollRestoration = 'manual';
const places = new Map(), VIEW_STATE = ['titles', 'watch', 'watchShown', 'watchlistView', 'listView', 'diaryWith', 'reviewPages'];
const viewState = () => structuredClone(Object.fromEntries(VIEW_STATE.map(k => [k, ui[k]])));
let entry = null, shownEntry = null, shownState = null, arrival = null, leftTyped = false, leftAt = '';
// Called as a page is left, while it is still drawn. leftTyped: the next page says that something typed was kept.
// Whether a field, or an editor, still holds what was sent in a write whose result is not known yet.
const sentAs = (at, f) => [...pending.values()].some(p => p.from === at && p.form === f.form && p.sent?.[f.key] === (['checkbox', 'radio'].includes(f.type) ? f.checked : f.value));
const sentEditor = slot => [...pending.values()].some(p => p.slot === slot && p.held === stateOf(editorIn(slot)));
function leave() {
  if (page.querySelector('[data-loading]') || ['busy', 'error', 'access'].includes(root.dataset.view) || !root.dataset.rendered) return;
  const at = leftAt = root.dataset.rendered;
  leftTyped = false;
  if (pageVersion && latest && pageVersion.epoch !== latest.epoch) {
    drafts.clear(); ui.edits.clear(); ui.order = null;
    return;
  }
  const held = draftForms().filter(f => !sentForms.has(f)).flatMap(f => takeFields(fieldsOnPage().filter(n => f.contains(n)), at)).filter(f => f.typed);
  if (held.length) { drafts.set(at, held); leftTyped = held.some(f => f.entered && !f.part && !sentAs(at, f)); } else drafts.delete(at);
  for (const [id, s] of ui.edits) { if (!editorTyped(s)) ui.edits.delete(id); else if (at === hashOf('list', id, ...(id === 'new' ? [] : ['edit']))) leftTyped = !sentEditor(id); }
  if (ui.order && !editorTyped(ui.order)) ui.order = null;
  if (ui.order && at === '#/watchlist/edit') leftTyped = !sentEditor('order');
  if (!leftTyped && [...pending.values()].some(p => p.from === at)) leftTyped = 'sent';
  if (entry && shownEntry === entry) places.set(entry, {y: Math.round(window.scrollY), open: openPanels(), tab: page.querySelector('[data-offer-tab][aria-pressed=true]')?.dataset.offerTab, state: shownState, focus: focusKey(lastClicked)});
}
function arrive() {
  const known = history.state?.entry;
  if (known) entry = known; else { entry = crypto.randomUUID(); history.replaceState({entry}, ''); }
  arrival = (known && places.get(known)) || null;
  if (arrival?.state) for (const k of VIEW_STATE) ui[k] = structuredClone(arrival.state[k]);
  scrollNext = true;
}
// Once the page is drawn: the place it had, or its top.
function takePlace() {
  shownEntry = entry; shownState = viewState();
  if (!scrollNext) return;
  scrollNext = false;
  if (!arrival) { window.scrollTo(0, 0); return; }
  openAgain(arrival.open);
  if (arrival.tab && arrival.tab !== 'all') page.querySelector('[data-offer-tab="' + arrival.tab + '"]')?.click();
  window.scrollTo(0, arrival.y);
  if ([page, document.body].includes(document.activeElement)) refocus(arrival.focus);
  arrival = null;
}
const startOver = go => el('button', {type: 'button', class: 'linkish', 'data-action': 'start-over', onclick: go}, 'Start over');
const draftNote = go => el('div', {class: 'banner info full', role: 'note', 'data-draft': ''}, el('p', {}, 'What you entered before is still here. It is not saved yet. ', startOver(go)));
// Puts the draft of the page just opened back into its forms.
function resume(r) {
  const held = drafts.get(r.hash);
  if (!held) return;
  for (const key of new Set(held.map(f => f.form))) { const d = page.querySelector(key)?.closest('details'); if (d) d.open = true; }
  putBack(held)();
  for (const key of new Set(held.map(f => f.form))) {
    const form = page.querySelector(key);
    if (!form || !fieldsOnPage().some(n => form.contains(n) && entered(n))) continue;
    form.dataset.dirty = ''; form.querySelector('[data-choice-note]')?.remove();
    noteDraft(form, key);
  }
  r.resumed = true;
}
// "Start over" empties its own form; what was typed in the page's other forms stays.
function noteDraft(form, key) {
  const note = draftNote(() => { dropDraft(location.hash, key); if (form.matches('[data-edit-form]')) { const [id, , field] = route().args; for (const k of [...ui.targets.keys()]) if (k.startsWith(id + ' ' + field + ' ')) ui.targets.delete(k); } refresh({keepFields: true, skip: page.querySelector(key)}); }), body = form.querySelector('.log-body');
  if (body) body.before(note); else form.prepend(note);
}
const dropDraft = (hash, key) => { const rest = (drafts.get(hash) || []).filter(f => f.form !== key); if (rest.length) drafts.set(hash, rest); else drafts.delete(hash); };
// A reload keeps both, in this tab and for this session only.
const KEPT = 'kinodex.kept';
window.addEventListener('pageshow', () => { going = false; });
window.addEventListener('pagehide', () => {
  leave(); going = true;
  try { sessionStorage.setItem(KEPT, JSON.stringify({session: mark, run: keptRun, places: [...places].slice(-60), drafts: [...drafts], targets: [...ui.targets], edits: [...ui.edits], order: ui.order || null})); } catch { /* kept in the page only */ }
});
function takeKept() {
  try {
    for (const p of JSON.parse(sessionStorage.getItem(UNSETTLED) || '[]')) {
      if (!mark || p.session !== mark) { orphan = p.run; continue; }
      pending.set(p.key, {...p, session: csrf, done: p.done?.words ? DONE[p.done.words] : p.done, again: true}); keptRun = p.run;
    }
    if (orphan) remember();
  } catch { /* nothing remembered */ }
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT) || '{}');
    sessionStorage.removeItem(KEPT);
    if (!mark || kept.session !== mark) return;
    for (const [k, v] of kept.places) places.set(k, v);
    for (const [k, v] of kept.drafts) drafts.set(k, v);
    for (const [k, v] of kept.targets || []) ui.targets.set(k, v);
    for (const [k, v] of kept.edits) ui.edits.set(k, v);
    ui.order = kept.order; keptRun = kept.run;
  } catch { /* nothing kept */ }
}

// The attributes of a button that opens a dialog.
const opens = {'aria-haspopup': 'dialog', 'aria-expanded': 'false'};
// Adds what Kinodex reported to the plain wording: today's date for a future watch, the offer that already matches.
function explain(error) {
  const d = error.detail || '', cert = /^Certifications in (US|UK|CA) are ([^.]+)\.$/.exec(d);
  let text = error.message;
  if (error.code === 'invalid_date') {
    const m = /\((\d{4}-\d{2}-\d{2})\) is after today \((\d{4}-\d{2}-\d{2}) in (.+?)\)/.exec(d);
    // Kinodex's other date refusals (a watch before the release or the episode, an alert's end in the past) in words:
    // never a field name or an ISO date.
    const before = /before (.+?)'s earliest release \((\d{4}-\d{2}-\d{2})\)/.exec(d), aired = /before the episode aired \((\d{4}-\d{2}-\d{2})\)/.exec(d);
    text = m ? 'A watch date cannot be in the future: ' + day(m[1]) + ' is after today, ' + day(m[2]) + '.'
      : before ? 'A watch date cannot be before ' + before[1] + ' came out, on ' + day(before[2]) + '.'
      : aired ? 'A watch date cannot be before the episode aired, on ' + day(aired[1]) + '.'
      : /expires_at/.test(d) ? 'The end day must be after today.' : 'That date is not allowed: choose another day.';
  } else if (error.code === 'already_true') {
    const m = /offer \S+ \(([^,]+), (subscription|rent|buy|free_with_ads), ([A-Z]{2})(.*?)\) matches now/.exec(d);
    if (m) {
      const until = /until (\S+?)$/.exec(m[4].trim().replace(/^,\s*/, ''));
      text = 'That is already true now: ' + (m[2] === 'subscription' ? 'it is included with ' + m[1] : 'it is on ' + m[1] + ' (' + label(m[2]) + (/[$£]|\d/.test(m[4]) ? ', ' + m[4].replace(/^,\s*/, '').replace(/,?\s*until .*/, '') : '') + ')') +
        ' in the ' + m[3] + (until ? ' until ' + when(until[1]) : '') + '. No alert was saved.';
    } else text += ' ' + d;
  } else if (error.code === 'invalid_arguments' && cert) {
    // A certification the region does not use (Suggest an edit, Amend): Kinodex's own sentence, matched whole, names
    // the ones it takes. Core's wording for other invalid_arguments answers stays out.
    text = 'That certification is not used in ' + cert[1] + '. Enter one of ' + cert[2] + '.';
  } else if (DETAIL.has(error.code) && d) text += ' ' + d;
  return Object.assign(Error(text), {code: error.code, detail: d});
}
// One write: the version from the read that rendered the page (or the form's own base version), and a request ID, both kept
// only after a lost or busy answer (deliver(), below); any other answer clears them. The status line says "Saving…" while it runs, and the page it moves to says
// "Loading…" until its data is read; then the line confirms the write. A write refused as stale reads the page again,
// so it shows the current state (a record deleted elsewhere disappears), and closes a dialog built from the old record;
// the line then says what is true: the page now shows the current state, the record is gone, or the current state could
// not be read. An editor (`editor`, its own re-read: rebase(), below) keeps the person's unsaved changes and takes the
// version just read, so the next save can go through, unless its record is gone: then the page says Not found.
const GONE = 'This record is no longer in Kinodex: it was deleted elsewhere since this page was loaded, so nothing was changed.';
const UNREAD = 'Something changed since this page was loaded, and Kinodex could not read the current state just now. Nothing was changed: Refresh, then try again.';
const KEPT_UNREAD = 'Something changed since you opened this, and Kinodex could not read the current state just now. Nothing was changed, and your changes are kept here: try again in a moment.';
const CLASH = 'The titles or their order changed elsewhere since you opened this. Nothing was saved, and your own are still shown: choose which to keep, then save.';
const afterStale = (code, outcome) => Object.assign(Error(outcome === 'clash' ? CLASH : outcome === 'kept-unread' ? KEPT_UNREAD : outcome === 'not-found' ? GONE : ['drawn', 'superseded'].includes(outcome) ? MESSAGES[code] : UNREAD), {code});
const STILL_SAVING = 'Still saving the previous change. Nothing else was sent; try again when it is done.';
function stillSaving(box) {
  const where = box || (dialog.open ? dialog.querySelector('form, [data-lists-loading], .chooser-body') || dialog : page);
  const note = box || where.querySelector(':scope > [data-still-saving]') || where.insertBefore(el('p', {class: 'inline-error', role: 'alert', 'data-still-saving': ''}), where.firstChild);
  note.textContent = STILL_SAVING; note.dataset.code = 'write_pending';
}
const after = (prefix, error) => { if (prefix) error.message = prefix + error.message; return error; };
async function write(tool, args, {done, then, box, form, version, editor, slot, go} = {}) {
  // Only one write at a time. Its controls are off while it runs; one that is reached all the same (a form sent with
  // Enter, a key on a focused control, any other path) sends nothing and says so where it was asked: in its form's box, in
  // the open dialog (which stays open) or at the top of the page. The status line keeps "Saving…".
  if (busy) { stillSaving(box); return null; }
  const own = form?.matches('form') ? form : box?.closest('form') || null, bare = Object.entries(args).filter(([k]) => !k.startsWith('expected_'));
  const p = {tool, args, key: tool + JSON.stringify(bare), target: [tool, args.id || args.title_id || '', location.hash].join(' '), id: 'web-' + crypto.randomUUID(), version: version || pageVersion,
    run: keptRun, session: csrf, from: location.hash, done, then, go, box, editor, slot, held: slot && stateOf(editorIn(slot)), skip: form || own, form: own && formKey(own), sent: own && sentValues(own), put: own && fieldsIn(own).filter(n => entered(n)).map(focusKey)};
  // After the write, the focus goes back to the control that made it (or the one that takes its place), or to the summary of
  // the panel it was made in.
  const panel = document.activeElement?.closest?.('details'), used = panel && page.contains(panel) ? panel.querySelector(':scope > summary') : document.activeElement;
  const focus = pendingFocus = nextFocus(focusKey(used) ? used : opener?.node.isConnected ? opener.node : null);
  busy = true; writes++; writeHash = location.hash; loading(true);
  sayState('saving', 'Saving…');
  const locked = [...document.querySelectorAll('button[data-write]:not(:disabled)')]; for (const b of locked) b.disabled = true;
  heldByWrite.push(...locked);
  clearBoxes();
  try {
    const {result, prefix} = await deliver(p);
    if (csrf !== p.session) return null;
    await finish(p, result, prefix);
    return result;
  } catch (error) {
    if (csrf !== p.session) return null;
    if (error.code === 'access_link') { linkView(); return null; }
    if (error.code === 'session_expired') { expired(); return null; }
    if (error.earlier) { await overtaken(error.earlier, error.result, error.prefix); return null; }
    let said, outcome;
    const conflict = ['stale_version', 'object_version_conflict'].includes(error.code);
    if (conflict) {
      if (dialog.open) dialog.close();
      outcome = await (editor ? editor() : refresh({keepStatus: true, keepFields: true}));
      if (csrf !== p.session) return null;
      said = fail(after(error.prefix, afterStale(error.code, outcome)), box);
    } else said = fail(after(error.prefix, explain(error)), box);
    inSight(said);
    return null;
  } finally { if (csrf === p.session) endWrite(focus); }
}
function endWrite(focus) {
  busy = false; writes++; allSaid();
  if (drawTicket !== ticket) release();
  // The control was off while the page was drawn: it has the focus again.
  if (!dialog.open && location.hash === writeHash && [page, document.body].includes(document.activeElement)) focus.some(refocus);
}
const fieldsIn = form => fieldsOnPage().filter(n => form.contains(n));
const sentValues = form => Object.fromEntries(fieldsIn(form).map(n => [focusKey(n), fieldValue(n)]));
// Region or services saved: the alerts it fired, by title.
const nameFired = async r => { if (r.triggered_alerts?.length) r.fired = await Promise.all(r.triggered_alerts.map(x => call(T.title, {title_id: x.title_id}).then(y => y.title.name))); };
const wordsOf = (p, result) => (typeof p.done === 'function' ? p.done(result) : p.done || 'Saved.');
// What a field sent as `v` holds once saved.
const asSaved = (type, v) => typeof v !== 'string' ? v : type === 'number' && v ? String(Number(v)) : v.trim();
// A write found applied from another page, or after a reload: what is kept of its form or editor goes, unless the person has
// changed it since; that stays, compared with what was saved. Answers whether it stays.
function forget(p) {
  if (p.slot) {
    const s = editorIn(p.slot), now = stateOf(s);
    if (!now) return false;
    if (now === p.held) { closeEditor(p.slot); return false; }
    if (s.original) s.original = JSON.parse(p.held);
    return true;
  }
  const kept = (drafts.get(p.from) || []).filter(f => f.form === p.form);
  if (kept.every(f => !f.part && (['checkbox', 'radio'].includes(f.type) ? f.checked : f.value) === p.sent?.[f.key])) { dropDraft(p.from, p.form); return false; }
  for (const f of kept) if (f.edit && p.sent && f.key in p.sent) f.was = asSaved(f.type, p.sent[f.key]);
  return true;
}
// The write is done: the page it leads to, or this one drawn anew, then its words.
async function finish(p, result, prefix = '') {
  const here = csrf;
  const form = p.form && page.querySelector(p.form);
  if (form) sentForms.add(form);
  dropDraft(p.from, p.form);
  // Drawn anew in place, the page keeps what was typed in its other forms; the form that made the write (`form`, the
  // one its message box is in, or the card of a record it closed) starts afresh.
  if (p.then) await p.then(result); else if (p.go) await navigate(p.go); else await refresh({keepStatus: true, keepFields: true, skip: form || p.skip});
  if (sessionExpired || csrf !== here) return;
  const said = prefix + wordsOf(p, result);
  // The write is done even when the page it moves to could not load: both are said.
  if (['busy', 'error'].includes(root.dataset.view)) status.textContent = said + ' ' + status.textContent; else say(said);
}

// ---------- a write whose answer was lost ----------
// When the answer to a write is lost (the connection dropped, or the Host was too busy to say), Kinodex may have applied it.
// The request stays in `pending` as it was sent, with its ID and versions. Kinodex answers the same request again with its
// first answer and applies nothing; one it never got is refused as stale once anything has changed. So the page reads the
// version: if it has not moved, nothing was applied and the person may try again, which sends the same request; if it has,
// sending that request once more tells for certain, and the page says so in place of "Try again". While that is not known,
// the same press sends the same request, and a write with other values waits until it is. The background check finds out too
// (settleLost()), and so does the page after a reload (settleKept()).
const UNSURE = error => ['connection_lost', 'busy'].includes(error.code) || /^http_/.test(error.code || '');
// A request made in an earlier session is sent only to find out about it (`again`; settleKept()).
const sendAs = async p => { if (csrf !== p.session) throw coded('other_session'); return call(p.tool, {...p.args, expected_version: p.version, request_id: p.id}); };
const versionNow = async () => (await request('/api/call', 'POST', {name: T.account, arguments: {}}, {background: true})).version;
// Sends a request of unknown outcome again, unchanged: its answer if it was applied, null if it was not.
async function settle(p) {
  // After a reset nothing sent before it is sent again: the data is as it was at the start.
  if (latest && latest.epoch !== p.version.epoch) { p.none = true; settled(p); return null; }
  try { const result = await sendAs(p); settled(p); await nameFired(result).catch(() => {}); return result; }
  catch (error) {
    if (UNSURE(error) || ['access_link', 'session_expired', 'not_available', 'other_session'].includes(error.code)) throw error;
    p.none = true; settled(p);
    return null;
  }
}
let settling = null;
// Sends a write and answers its result, with `prefix`: the words of earlier writes whose result was found out meanwhile. An
// error carries them too.
async function deliver(p) {
  const results = [], waiting = [], late = await settling;
  let now = null, prefix = '';
  const add = (q, result) => {
    results.push([q, result]);
    // Nothing but the page's own earlier write came between: this one may follow it.
    if (sameVersion(p.version, q.version) && sameVersion(result.version, now || latest)) p.version = result.version;
  };
  const stop = (error, more) => { throw Object.assign(error, {prefix}, more); };
  for (const x of [late, ...found.splice(0)]) {
    if (x?.result) add(x.p, x.result);
    else if (x?.now && x.p.target !== p.target) prefix += MESSAGES.earlier_unsaved + ' ';
  }
  const others = [...pending.values()].filter(q => q.key !== p.key || !sameVersion(q.version, p.version));
  if (others.length) {
    try {
      now = await versionNow();
      for (const q of others) {
        // Nothing has changed since it was sent: it was not applied so far, and at most one of the two can be.
        if (q.key !== p.key && sameVersion(now, q.version)) { waiting.push(q); continue; }
        const result = await settle(q);
        if (result) add(q, result);
      }
    } catch (error) { throw UNSURE(error) ? Object.assign(Error(MESSAGES.earlier_unknown), {code: error.code}) : error; }
  }
  for (const [q, result] of results) if (q.key !== p.key) {
    if (q.target === p.target) stop(Error(''), {earlier: q, result});
    forget(q);
    prefix += wordsOf(q, result) + ' ';
  }
  const mine = results.find(([q]) => q.key === p.key);
  if (mine) return {result: mine[1], prefix};
  const q = pending.get(p.key) || p, kept = {...p, args: q.args, id: q.id, version: q.version};
  pending.set(p.key, kept); remember();
  try {
    const result = await sendAs(kept);
    settled(kept);
    // Those that waited can no longer be applied.
    for (const w of waiting) { settled(w); if (w.target !== p.target) prefix += MESSAGES.earlier_unsaved + ' '; }
    return {result, prefix};
  } catch (error) {
    if (['access_link', 'session_expired', 'other_session'].includes(error.code)) throw error;
    if (!UNSURE(error)) {
      settled(kept);
      // Refused because one that waited has arrived after all.
      if (error.code === 'stale_version') for (const w of waiting) {
        const result = await settle(w).catch(() => null);
        if (result) stop(Error(''), {earlier: w, result});
      }
      stop(error);
    }
    let result;
    try { if (sameVersion(await versionNow(), kept.version)) throw error; result = await settle(kept); }
    catch (e) { stop(e === error || !UNSURE(e) ? e : Object.assign(Error(MESSAGES.lost_unknown), {code: error.code})); }
    if (!result) stop(Object.assign(Error(MESSAGES.stale_version), {code: 'stale_version'}));
    return {result, prefix};
  }
}
// What the page a write was made on holds now: 'same' as was sent, 'changed' since by the person, or 'fresh'.
function standing(p) {
  if (p.slot) { const now = stateOf(editorIn(p.slot)); return !now ? 'fresh' : now === p.held ? 'same' : 'changed'; }
  const form = p.form && page.querySelector(p.form);
  if (!p.form) return 'same';
  if (!form) return 'fresh';
  const nodes = fieldsIn(form), other = nodes.filter(n => fieldValue(n) !== p.sent[focusKey(n)] || n.validity.badInput);
  return !other.length ? 'same' : other.some(n => entered(n) || n.validity.badInput) ? 'changed' : 'fresh';
}
const SINCE = 'What you changed since then is not saved yet.';
// A form that makes something new does not change what it made: the page says so and leads to where that is changed.
const MADE = {
  [T.log]: r => ['The entry is already in your diary, and Save here would add another one.', ['entry', r.entry.entry_id, 'edit'], 'Edit the saved entry'],
  [T.createList]: r => ['The list is already made, and Save here would make another one.', ['list', r.id, 'edit'], 'Edit the saved list'],
  [T.createAlert]: () => ['The alert is already set, and Set alert here would ask for another one.', ['alerts'], 'Change it in Alerts'],
  [T.submit]: () => ['The correction is already submitted, and Submit here would send another one.', ['corrections'], 'See it in Corrections']
};
const since = (p, result) => { const [text, path, label] = MADE[p.tool]?.(result) || []; return [SINCE + (text ? ' ' + text : ''), path && link(path, {'data-action': 'made'}, label)]; };
// Says results one after the other, each with its words after it and its link, if any.
const sayAll = xs => say('', ...xs.flatMap(([words, more, to], i) => [(i ? ' ' : '') + words + (more ? ' ' + more : ''), ...(to ? [' ', to] : [])]));
// An earlier write was applied after all, and the person has changed its form since: what was sent is the saved state now,
// and what was changed stays, not saved.
// The record each edit form was drawn from, which its Save compares with: after a save found out without a redraw it is the
// one saved.
const records = new WeakMap(), recorded = (record, form) => { if (record) records.set(form, record); return form; };
// Save with nothing to change: while an earlier save of the same form is not known, that is what is said.
function noChange(box, form, slot, words = 'No changes to save.') {
  const open = [...pending.values()].some(p => p.from === location.hash && (slot ? p.slot === slot : p.form === formKey(form)));
  box.textContent = open ? MESSAGES.lost_reloaded : words; box.dataset.code = open ? 'lost_reloaded' : 'no_change';
  return null;
}
async function overtaken(p, result, prefix = '') {
  const here = csrf;
  const form = p.form && page.querySelector(p.form);
  if (p.slot) { const s = editorIn(p.slot); if (s?.original) s.original = JSON.parse(p.held); }
  else if (form?.matches('[data-edit-record]')) for (const n of fieldsIn(form)) {
    const v = p.sent[focusKey(n)];
    if (v !== undefined) drawn.set(n, asSaved(n.type, v));
  }
  if (records.has(form)) Object.assign(records.get(form), result.alert || result.entry);
  const editor = p.editor || (location.hash === p.from && editors.get(p.slot));
  if (editor) await editor(); else if (!typingNow() || busy && writeHash === p.from) await refresh({keepStatus: true, keepFields: true});
  if (csrf === here) sayAll([[prefix + wordsOf(p, result), ...since(p, result)]]);
}
const typingNow = () => { const a = document.activeElement; return !!a && root.contains(a) && (a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || (a.tagName === 'INPUT' && !['button', 'submit', 'checkbox', 'radio'].includes(a.type))); };
// Called by the background check with the version it read. Answers true when it has said something.
// After a reload the page first sends what it had not settled once more, unchanged: Kinodex answers it with its first answer, or
// applies it now, once. Answers what to say when the page is drawn. Requests of another account, or from before a reset, are
// dropped (setAccount()). In a new session (the Host was started again) only what Kinodex may already have applied is asked
// about, and nothing is said unless it was.
async function settleKept() {
  if (!pending.size || busy) return null;
  const told = []; let open = false;
  try {
    setAccount(await call(T.account));
    for (const p of [...pending.values()]) {
      const result = await settle(p);
      if (!result) { told.push(() => [MESSAGES.lost_unsaved]); continue; }
      const stays = forget(p);
      told.push(() => [wordsOf(p, result), ...(stays ? since(p, result) : [])]);
      if (p.go && location.hash === p.from) history.replaceState(history.state, '', hashOf(...p.go));
    }
  } catch { open = true; }
  return {told, open: open && pending.size > 0};
}
async function settleLost(now) {
  const session = csrf;
  let said = false;
  for (const p of [...pending.values()]) {
    if (sameVersion(p.version, now) && !p.again) {
      // Not applied so far; the person has left its page and was told that it is not known yet.
      if (status.dataset.code === 'lost_reloaded') fail(coded('lost_unsaved'));
      continue;
    }
    settling = settle(p).then(result => ({p, result}), () => null);
    const late = await settling; settling = null;
    // A write begun meanwhile has taken the answer over (deliver()).
    if (busy) return true;
    if (csrf !== session) return true;
    if (!late || sessionExpired) continue;
    if (dialog.open) { found.push({...late, now}); continue; }
    if (await tell(late, now)) said = true;
  }
  if (!found.length) allSaid();
  return said;
}
// What became of a write while a dialog was open: the dialog's own write takes it over (deliver()); if none is made, it is
// said once the dialog is closed.
let found = [];
async function tellFound() {
  while (found.length && !dialog.open && !busy && !refreshing && !opening && !sessionExpired) { const x = found.shift(); await tell(x, x.now, true); }
  if (!found.length && !busy) allSaid();
}
dialog.addEventListener('close', () => { if (found.length) setTimeout(tellFound); });
// A part of this page still to be drawn anew, once the person is not typing: the address it is for.
let owed = '';
async function tell({p, result}, now, asked = false) {
  const session = csrf;
  if (!result) {
    if (asked || status.dataset.error && (['connection_lost', 'lost_reloaded'].includes(status.dataset.code) || status.dataset.code === 'busy' || /^http_/.test(status.dataset.code))) fail(coded('lost_unsaved'), p.box);
    return false;
  }
  const here = location.hash === p.from && root.dataset.rendered === p.from, how = here ? standing(p) : 'away';
  if (how !== 'changed') forget(p);
  // The page was drawn just before this write, and nothing else has changed: it may save again as it stands.
  if (sameVersion(pageVersion, p.version) && sameVersion(result.version, now)) pageVersion = result.version;
  clearBoxes();
  if (typingNow() && how !== 'same') { if (how === 'changed') await overtaken(p, result); else say(wordsOf(p, result)); owed = location.hash; return true; }
  const focus = nextFocus(document.activeElement);
  busy = true; writes++; writeHash = location.hash; loading(true); sayState('saving', 'Saving…');
  try {
    if (how === 'same') await finish(p, result);
    else if (how === 'changed') await overtaken(p, result);
    else { await refresh({keepStatus: true, keepFields: true, keepNotes: true}); if (csrf === session) say(wordsOf(p, result)); }
  } catch (error) { if (csrf === session) fail(explain(error)); }
  finally { if (csrf === session) endWrite(focus); }
  return true;
}
// A confirmation that can be cancelled; resolves true only for the confirming button. A confirmation closed by a route
// change answers nothing: its page is gone, so neither the action nor its "kept" message runs.
function confirmDialog({title, text, ok, okClass = 'danger'}) {
  // A new press takes an earlier refusal away, also when it is then cancelled.
  if (status.dataset.error) sayState('none', '');
  clearBoxes();
  return new Promise(resolve => {
    dialog.replaceChildren(el('form', {method: 'dialog', onsubmit: e => { if (busy && e.submitter?.value !== 'cancel') { e.preventDefault(); stillSaving(); } }},
      el('h2', {id: 'dialog-title'}, title), el('p', {}, text),
      el('div', {class: 'form-actions'},
        el('button', {type: 'submit', value: 'cancel', 'data-action': 'dialog-cancel'}, 'Cancel'),
        el('button', {type: 'submit', value: 'ok', class: okClass, 'data-action': 'dialog-ok', 'data-write': '', disabled: busy}, ok))));
    dialog.onclose = () => { if (!dialogGone) resolve(dialog.returnValue === 'ok' && location.hash === dialogHash); };
    dialog.returnValue = '';
    showDialog();
  });
}
const button = (text, attrs, onclick) => el('button', {type: 'button', 'data-write': '', ...attrs, onclick}, text);
const field = (text, control, attrs = {}) => el('label', {class: 'field', ...attrs}, el('span', {}, text), control);
// A date with a part missing, or a number that is none: the browser gives such a field an empty value, as if nothing had been
// typed, and says so only in validity.badInput. The form names the field and sends nothing.
function notWhole(form, box) {
  const n = [...form.querySelectorAll('input')].find(x => x.validity.badInput && !x.closest('[hidden]'));
  if (!n) return false;
  box.textContent = 'Check “' + fieldName(n) + '”: ' + (n.type === 'number' ? 'this is not a number. Correct it, or clear it.' : 'part of the date is missing. Complete it, or clear it.');
  box.dataset.code = 'required'; n.focus();
  return true;
}
// A required field says so in its label, and an empty one gets the form's own message: the forms are novalidate, so the
// browser's bubble never shows in its place.
const needed = (text, control, message, attrs) => { control.setAttribute('aria-required', 'true'); control.dataset.required = message; return field(text + ' (required)', control, attrs); };
function missing(form, box) {
  if (notWhole(form, box)) return true;
  const n = [...form.querySelectorAll('[data-required]')].find(x => !x.disabled && !x.closest('[hidden]') && !String(x.value).trim());
  if (!n) return false;
  box.textContent = n.dataset.required; box.dataset.code = 'required'; n.focus();
  return true;
}
// A price or a day outside what the field takes (its min and max) gets the form's own message before anything is sent; a
// price also takes at most two decimals, as alerts.create does (0.01 to 9,999.99).
function badPrice(input, box) {
  if (input.closest('[hidden]') || input.value === '') return false;
  const v = Number(input.value);
  if (Number.isFinite(v) && v >= Number(input.min) && v <= Number(input.max) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6) return false;
  box.textContent = 'Enter a price from ' + input.min + ' to ' + Number(input.max).toLocaleString('en-US') + ', with at most two decimals.'; box.dataset.code = 'required'; input.focus();
  return true;
}
function badDay(input, box) {
  if (!input.value || ((!input.min || input.value >= input.min) && (!input.max || input.value <= input.max))) return false;
  box.textContent = 'Choose a day from ' + day(input.min, {dow: false}) + ' to ' + day(input.max, {dow: false}) + '.'; box.dataset.code = 'required'; input.focus();
  return true;
}
const checkbox = (text, attrs) => el('label', {class: 'check'}, el('input', {type: 'checkbox', ...attrs}), text);
const select = (name, options, value) => {
  const s = el('select', {name}, ...options.map(([v, t]) => el('option', {value: v}, t)));
  s.value = value ?? options[0]?.[0] ?? '';
  return s;
};
const errorBox = () => el('div', {class: 'inline-error', role: 'alert'});
const empty = (title, text) => el('div', {class: 'empty', 'data-empty': ''}, el('h3', {}, title), el('p', {}, text));
// Brings a result to the top of the window, under the header, when less than its first part is in view.
function bringUp(node) {
  if (!node) return;
  stir();
  const at = node.getBoundingClientRect(), top = Math.max(header.getBoundingClientRect().bottom, 'pinned' in status.dataset ? status.getBoundingClientRect().bottom : 0) + 8;
  if (at.top < top || at.top > innerHeight - 200) window.scrollBy(0, at.top - top);
}
// The page's own note on an address value it could not use (a search too long, a season or year it does not have), shown
// in place; the rest of the page is drawn as usual.
const pageNote = notes => notes.length ? el('div', {class: 'banner info', role: 'note', 'data-page-note': ''}, el('p', {}, ...notes.flatMap((t, i) => [i ? ' ' : '', t]))) : null;
const crumbs = (...items) => el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'},
  ...items.flatMap((x, i) => [i ? el('span', {class: 'sep', 'aria-hidden': 'true'}, '/') : null,
    x.path ? link(x.path, {}, x.text) : el('span', {'aria-current': 'page'}, x.text)]));
// IMDb's cast, parents guide and episode pages: a dark band with the title's picture, its name and the page's heading, then the
// page in a main column beside "More to explore", the title's other pages (captures: IMDb fullcredits, parentalguide, episodes).
function subPage(t, here, heading, ...main) {
  const id = t.title_id, ex = (key, text, path, note) => key === here ? null : link(path, {class: 'explore-link', 'data-explore': key}, el('span', {}, text), note ? el('small', {class: 'muted'}, note) : null);
  return [el('div', {class: 'sub-band'}, link(['title', id], {'aria-label': t.name}, poster(t, 'sm')),
      el('div', {}, el('p', {class: 'page-head-title'}, link(['title', id], {}, t.name + ' (' + yearOf(t) + ')')), el('h2', {class: 'title-xl'}, heading))),
    el('div', {class: 'lb-layout sub-layout'}, el('div', {class: 'sub-main'}, ...main),
      el('aside', {class: 'lb-side', 'aria-label': 'More to explore'}, el('h4', {class: 'side-head'}, 'More to explore'),
        el('div', {class: 'explore-card'}, poster(t, 'md'), el('div', {}, el('strong', {}, t.name), el('small', {class: 'muted'}, [t.kind === 'series' ? 'TV Series' : 'Film', yearOf(t), t.certification].filter(Boolean).join(' · ')),
          el('div', {class: 'chips'}, ...t.genres.map(g => el('span', {class: 'chip'}, g))))),
        el('p', {class: 'prose'}, t.synopsis),
        el('nav', {class: 'explore-links', 'aria-label': 'This title'}, ex('title', 'Title page', ['title', id]), ex('credits', 'Full cast & crew', ['title', id, 'credits']),
          ex('guide', 'Parents guide', ['title', id, 'guide'], t.certification), t.kind === 'series' ? ex('episodes', 'Episodes', ['title', id, 'episodes'], plural(t.seasons.length, 'season')) : null,
          ex('watch', 'Where to watch', ['watch', t.name]), ex('reviews', 'Reviews', ['reviews']))))];
}
const head = (text, more) => el('h3', {class: 'sec-head'}, text, more || null);
const readOnlyNote = () => writable() ? null : el('div', {class: 'banner info', 'data-read-only': ''},
  el('p', {}, el('strong', {}, 'Read-only access'), 'This account can browse Kinodex but cannot log watches, change the watchlist or lists, set alerts or suggest edits.'));
const RATINGS = [['', 'No rating'], ...[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(r => [String(r), starText(r) + '  (' + r + ')'])];
const yearOf = t => t.kind === 'series' ? t.year + '–' : String(t.year);
// A title's certificate is its release's in the account's region (t.certification), and most titles have no release in
// UK or CA. A line that states a certificate names one that exists with its region: the account region's, else the first
// listed (every title has a US release), as IMDb's parents guide does ("Certified R in US"). A short line of facts leaves
// it out instead (dotted(), below).
const certHere = t => t.releases.find(x => x.region === account.region) || t.releases[0];
// A line of facts with a dot between each two; a fact the record lacks (null or empty) is left out with its dot.
const dotted = (...xs) => xs.filter(x => x != null && x !== '').map(x => typeof x === 'string' ? el('span', {}, x) : x)
  .flatMap((x, i) => i ? [el('span', {class: 'dot'}, '·'), x] : [x]);
// Every title a search finds, 100 to a read (titles.search's limit): its first read, then the rest at once.
async function searchAll(args) {
  const first = await call(T.search, {...args, limit: 100});
  const rest = first.total > 100 ? await Promise.all(Array.from({length: Math.ceil((first.total - 100) / 100)}, (_, i) => call(T.search, {...args, limit: 100, offset: 100 * (i + 1)}))) : [];
  return {version: first.version, titles: [first, ...rest].flatMap(x => x.titles)};
}
// The catalog's year and kind for every listed title: the diary and lists name titles without them.
// Read once per version: it changes only when something changed elsewhere (a catalog event), and Refresh reads it again.
let catalogCache = null;
async function catalog() {
  if (catalogCache && sameVersion(catalogCache.version, latest)) return catalogCache.map;
  return part((async () => {
    const all = await searchAll({});
    const map = new Map(all.titles.map(t => [t.title_id, t]));
    catalogCache = {version: all.version, map};
    return map;
  })(), new Map(), 'the years and genres of the catalog');
}

// ---------- offers: JustWatch's rows on the title page and tiles in search, the person's own services marked ----------
const TYPE_LABEL = {subscription: 'Subscription', free_with_ads: 'Free with ads', rent: 'Rent', buy: 'Buy'};
const TYPE_ORDER = {subscription: 0, free_with_ads: 1, rent: 2, buy: 3};
const sortOffers = xs => xs.slice().sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type] || Number(b.on_my_services) - Number(a.on_my_services) || (a.price ?? 0) - (b.price ?? 0));
function leavingText(o, asOf) {
  const until = parts(o.available_until), now = parts(asOf);
  return 'Leaving ' + (until && now && until.date === now.date ? 'today at ' + when(o.available_until, {date: false}) : when(o.available_until, {year: false}));
}
function offerBadge(o, asOf) {
  if (o.availability === 'upcoming') return el('small', {class: 'leaving'}, 'From ' + when(o.available_from, {year: false}));
  if (o.availability === 'ended') return el('small', {}, 'Ended ' + when(o.available_until, {year: false}));
  if (!o.available_until) return null;
  if (o.availability === 'leaving_soon') return el('small', {class: 'leaving', 'data-leaving': o.available_until}, leavingText(o, asOf));
  return el('small', {}, 'Until ' + day(localDate(o.available_until), {dow: false}));
}
// One offer as a JustWatch row: the service, quality and runtime, the offer type and price, and a strip above an
// offer that is leaving.
function offerRow(o, asOf, t) {
  const ed = t.editions.find(e => e.edition_id === o.edition_id) || t.editions[0];
  const price = o.type === 'rent' || o.type === 'buy' ? money(o.price, o.currency)
    : o.type === 'subscription' ? (o.on_my_services ? 'Included in your plan' : 'With a ' + (o.service_name || serviceName(o.service_id)) + ' subscription') : 'Watch with ads';
  return el('div', {class: 'offer-row', 'data-offer-id': o.offer_id, 'data-service': o.service_id, 'data-type': o.type, 'data-mine': String(!!o.on_my_services)},
    o.availability === 'leaving_soon' ? el('div', {class: 'leaving-strip', 'data-leaving': o.available_until}, el('span', {class: 'clock-dot', 'aria-hidden': 'true'}), leavingText(o, asOf)) : null,
    el('div', {class: 'offer-cells'},
      el('span', {class: 'offer-svc'}, svcTile(o.service_id), el('strong', {}, o.service_name || serviceName(o.service_id))),
      el('span', {class: 'offer-meta'}, el('span', {class: 'q'}, o.quality), el('span', {}, runtime(ed.runtime_minutes) + (o.edition_id ? ' · ' + ed.label : ''))),
      el('span', {class: 'offer-price'}, el('strong', {}, TYPE_LABEL[o.type]), el('small', {}, price), o.availability === 'leaving_soon' ? null : offerBadge(o, asOf)),
      el('span', {class: 'offer-mine'}, o.on_my_services ? badge('Your service', 'ok') : null)));
}
// One offer as a JustWatch search tile: the service, then the price (or "Subs") and quality under it.
function offerTile(o) {
  const price = o.type === 'subscription' ? 'Subs' : o.type === 'free_with_ads' ? 'Free' : money(o.price, o.currency);
  return el('div', {class: 'wtile', 'data-offer-id': o.offer_id, 'data-service': o.service_id, 'data-type': o.type, 'data-mine': String(!!o.on_my_services),
    title: (o.service_name || serviceName(o.service_id)) + (o.on_my_services ? ' (your service)' : '')},
  svcTile(o.service_id), el('small', {}, el('b', {}, price), ' ', o.quality),
  o.availability === 'leaving_soon' ? el('small', {class: 'leaving', 'data-leaving': o.available_until}, 'Leaves ' + day(localDate(o.available_until), {dow: false, year: false}))
    : o.availability === 'upcoming' ? el('small', {class: 'leaving'}, 'From ' + day(localDate(o.available_from), {dow: false, year: false})) : null);
}
// The title-level answer comes from my_subscriptions (continuous coverage on the person's own subscriptions), never
// from one offer's end: a Brightreel offer ending does not make a title leave while Northcast still carries it.
function subscriptionSummary(ms, offers, asOf) {
  const until = iso => parts(iso)?.date === parts(asOf)?.date ? 'today at ' + when(iso, {date: false}) : when(iso);
  const names = (ms?.service_ids || []).map(serviceName).join(' and ');
  const rent = offers.filter(o => o.on_my_services && o.type === 'rent' && o.availability !== 'ended' && o.availability !== 'upcoming').sort((a, b) => a.price - b.price)[0];
  const after = rent ? ' Then rent it on ' + rent.service_name + ' for ' + money(rent.price, rent.currency) + '.' : '';
  if (ms?.status === 'leaving_soon') return el('div', {class: 'banner warn', 'data-my-status': 'leaving_soon'}, el('p', {}, el('strong', {}, 'Leaving your services'),
    'Included with ' + names + ' until ' + until(ms.available_until) + '.' + after));
  if (ms?.status === 'available') return el('div', {class: 'banner ok', 'data-my-status': 'available'}, el('p', {}, el('strong', {}, 'On your services'),
    'Included with ' + names + (ms.available_until ? ' until ' + when(ms.available_until) : '') + '.'));
  if (ms?.status === 'upcoming') return el('div', {class: 'banner info', 'data-my-status': 'upcoming'}, el('p', {}, el('strong', {}, 'Coming to your services'),
    'Included with ' + names + ' from ' + when(ms.next_available_from || ms.available_from) + '.'));
  return el('div', {class: 'banner info', 'data-my-status': ms?.status || 'none'}, el('p', {}, el('strong', {}, 'Not on your services'),
    rent ? 'Rent it on ' + rent.service_name + ' for ' + money(rent.price, rent.currency) + '.' : 'None of your subscriptions include it in ' + account.region + '.'));
}
// A subscription offer on the person's services that ends this week, while another one keeps the title on them.
function staysNote(x) {
  if (x.my_subscriptions?.status !== 'available') return null;
  const mine = x.offers.filter(o => o.on_my_services && o.type === 'subscription' && o.availability !== 'ended' && o.availability !== 'upcoming');
  // With the "Leaving soon" filter on, only the ending offers are returned; my_subscriptions still names every
  // service that keeps the title covered.
  const ending = mine.filter(o => o.availability === 'leaving_soon');
  const staying = [...new Set([...mine.filter(o => o.availability === 'available').map(o => o.service_id),
    ...x.my_subscriptions.service_ids.filter(id => !ending.some(o => o.service_id === id))])].map(serviceName);
  return ending.length && staying.length ? el('small', {class: 'muted', 'data-stays': staying.join(', ')},
    ending.map(o => o.service_name).join(' and ') + ' ends ' + when(ending[0].available_until, {year: false}) + ', but it stays on ' + staying.join(' and ') + '.') : null;
}
function statusTag(ms) {
  if (ms?.status === 'leaving_soon') return badge('Leaving ' + when(ms.available_until, {year: false}), 'warn');
  if (ms?.status === 'available') return badge('On ' + ms.service_ids.map(serviceName).join(', '), 'ok');
  if (ms?.status === 'upcoming') return badge('Coming ' + when(ms.next_available_from || ms.available_from, {year: false}), 'info');
  return badge('Not on your services');
}
// IMDb's streaming column: the services that stream the title in the account's region now, the person's first.
function streamingTiles(fo) {
  const live = fo.result.offers.filter(o => o.region === account.region && (o.type === 'subscription' || o.type === 'free_with_ads') && ['available', 'leaving_soon'].includes(o.availability));
  const ids = [...new Set(live.sort((a, b) => Number(b.on_my_services) - Number(a.on_my_services)).map(o => o.service_id))];
  return el('div', {class: 'streaming', 'data-streaming': ids.join(' ')},
    el('span', {class: 'kicker'}, 'Streaming'),
    ids.length ? el('div', {class: 'stream-tiles'}, ...ids.slice(0, 2).map(id => el('span', {class: 'stream-tile' + (account.service_ids.includes(id) ? ' mine' : ''),
      title: serviceName(id) + (account.service_ids.includes(id) ? ' (your service)' : '')}, svcTile(id), el('small', {}, serviceName(id)))),
    ids.length > 2 ? el('span', {class: 'stream-tile more'}, '+' + (ids.length - 2)) : null)
      : el('p', {class: 'muted'}, 'Not streaming in ' + account.region + ' now.'),
    can(T.updateServices) ? link(['account'], {class: 'set-services', 'data-action': 'set-services'}, '⚙ Set your preferred services') : null);
}
// JustWatch's "Where to watch": the account region's offers as rows, filtered by type, other regions folded away.
function watchSection(fo, t) {
  const r = fo.result, here = sortOffers(r.offers.filter(o => o.region === account.region)), others = [...new Set(r.offers.map(o => o.region))].filter(x => x !== account.region);
  const list = el('div', {class: 'offer-list'}, ...here.map(o => offerRow(o, fo.as_of, t)));
  const tabs = [['all', 'All'], ['subscription', 'Subscription'], ['free_with_ads', 'Free'], ['rent', 'Rent'], ['buy', 'Buy']].filter(([k]) => k === 'all' || here.some(o => o.type === k));
  const tabEls = tabs.map(([k, text]) => el('button', {type: 'button', class: 'chip', 'aria-pressed': String(k === 'all'), 'data-offer-tab': k, onclick: e => {
    for (const b of tabEls) b.setAttribute('aria-pressed', String(b === e.currentTarget));
    for (const row of list.children) row.hidden = k !== 'all' && row.dataset.type !== k;
  }}, text));
  return el('section', {class: 'section', 'data-watch-box': '', 'aria-label': 'Where to watch'},
    head('Where to watch', el('small', {class: 'muted', 'data-as-of': fo.as_of}, account.region + ' · as of ' + when(fo.as_of))),
    subscriptionSummary(r.my_subscriptions, here, fo.as_of),
    here.length ? [el('div', {class: 'chips', 'aria-label': 'Offer types'}, ...tabEls), list] : el('p', {class: 'muted'}, 'No offers in ' + account.region + '.'),
    others.length ? el('details', {class: 'other-regions'}, el('summary', {}, 'Other regions (' + others.join(', ') + ')'),
      ...others.flatMap(reg => [el('h4', {class: 'section'}, reg), el('div', {class: 'offer-list other'}, ...sortOffers(r.offers.filter(o => o.region === reg)).map(o => offerRow(o, fo.as_of, t)))])) : null);
}

// ---------- reviews: Letterboxd's rows; spoiler-flagged text stays behind a reveal and is read only when asked for ----------
function reviewEl(rv, {withPoster = false, catalogInfo, entry} = {}) {
  const gate = rv.contains_spoilers && !ui.revealed.has(rv.review_id);
  const by = rv.source === 'mine'
    ? [el('span', {}, (entry?.rewatch ? 'Rewatched' : 'Watched') + ' by ', el('strong', {}, 'you')), entry ? dateEl(entry.watched_on, {dow: false}) : null, ...(rv.posted_at ? [el('span', {class: 'muted'}, '· posted'), timeEl(rv.posted_at)] : [])]
    : [el('span', {}, 'Review by ', el('strong', {}, rv.author)), timeEl(rv.posted_at)];
  return el('article', {class: 'review' + (withPoster ? '' : ' no-poster'), 'data-review-id': rv.review_id, 'data-spoiler': String(rv.contains_spoilers)},
    withPoster ? link(['title', rv.title_id], {'aria-label': rv.title_name}, poster(rv, 'sm')) : null,
    el('div', {},
      withPoster ? el('h4', {}, link(['title', rv.title_id], {}, rv.title_name), catalogInfo ? el('small', {class: 'muted'}, ' ' + catalogInfo.year) : null) : null,
      el('p', {class: 'review-by'}, stars(rv.rating), el('span', {class: 'by'}, avatar(rv.source === 'mine' ? ownerName() : rv.author), by[0]), ...by.slice(1), rv.source === 'mine' ? badge(label(rv.visibility)) : null, rv.contains_spoilers && !gate ? badge('Contains spoilers', 'warn') : null),
      gate ? el('div', {class: 'spoiler-gate', 'data-spoiler-gate': ''}, el('span', {}, 'This review contains spoilers.'),
        el('button', {type: 'button', class: 'linkish', 'data-action': 'reveal', onclick: () => { ui.revealed.add(rv.review_id); redraw(); }}, 'Show it anyway'))
        : el('p', {class: 'review-text'}, rv.text)));
}
// Letterboxd's ratings histogram, and the average IMDb shows beside the title: from the public reviews read.
function ratingSummary(reviews) {
  const pub = reviews.filter(r => r.source === 'public' && r.rating != null);
  if (!pub.length) return null;
  const bins = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(v => pub.filter(r => r.rating === v).length), max = Math.max(...bins);
  return {count: pub.length, average: pub.reduce((n, r) => n + r.rating, 0) / pub.length, bins, max};
}
// of: the number of reviews in all when the card describes only the ones shown (a page of a longer list).
function ratingsCard(sum, of) {
  return sum ? el('section', {class: 'card pad ratings', 'data-ratings': sum.count},
    el('div', {class: 'ratings-head'}, el('span', {class: 'kicker'}, 'Ratings'), el('small', {class: 'muted'}, of ? 'the ' + sum.count + ' shown of ' + of : plural(sum.count, 'review'))),
    el('div', {class: 'histo'}, el('span', {class: 'stars'}, '★'),
      el('div', {class: 'hbars'}, ...sum.bins.map((n, i) => el('i', {'data-h': String(Math.round(n / sum.max * 10)), title: plural(n, 'review') + ' at ' + starText((i + 1) / 2)}))),
      el('span', {class: 'stars'}, '★★★★★'), el('strong', {class: 'avg'}, sum.average.toFixed(1)))) : null;
}
// Reads reviews spoiler-safe, then re-reads unfiltered only when the person has revealed one of them.
async function readReviews(args) {
  const res = await call(T.reviews, {...args, hide_spoilers: true}), safe = res.reviews;
  // The list carries the count of every review that matches, for paging.
  const done = list => Object.assign(list, {total: res.total});
  if (!safe.some(r => r.text_withheld && ui.revealed.has(r.review_id))) return done(safe);
  const full = new Map((await call(T.reviews, {...args, hide_spoilers: false})).reviews.map(r => [r.review_id, r]));
  return done(safe.map(r => r.text_withheld && ui.revealed.has(r.review_id) && full.has(r.review_id) ? full.get(r.review_id) : r));
}

// IMDb's Photos row on a title or person page, from the credited files the page already has: nothing new is drawn or
// collected for it. Each picture shows once, with a caption under it and a Credit link to that file's entry on Picture
// credits (every file is the photograph of the title it was collected for: t/<title id>.jpg); a picture with a page of its
// own (a person, a title) opens it. A page with no picture has no row.
// name: who or what the picture shows; of: the title it is the photograph of, when that is not the page's own (person page).
const addPhoto = (tiles, file, alt, name, path, of) => { if (!tiles.some(x => x.file === file)) tiles.push({file, alt, name, path, of}); };
// As on IMDb, the row holds seven places: with more pictures than that, the seventh is a "+N" tile that opens the rest in
// place. The row stays open while the person is on the page (ui.morePhotos, by row), also when the page is drawn anew.
const PHOTO_PLACES = 7;
function photoSection(tiles, key) {
  if (!tiles.length) return null;
  const shown = tiles.length <= PHOTO_PLACES || ui.morePhotos.has(key) ? tiles.length : PHOTO_PLACES - 1;
  const figs = tiles.map((x, i) => {
    const img = el('img', {src: '/img/' + x.file, alt: x.alt, width: 360, height: 540, loading: 'lazy', decoding: 'async'});
    return el('figure', {class: 'photo-tile', 'data-photo': x.file, hidden: i >= shown}, x.path ? link(x.path, {}, img) : img,
      el('figcaption', {title: x.of ? x.name + ' · ' + x.of : x.name}, el('span', {'data-shows': ''}, x.name), x.of ? el('small', {'data-of': ''}, x.of) : null,
        link(['credits', x.file.slice(2, -4)], {'data-action': 'photo-credit'}, 'Credit')));
  });
  const rest = tiles.length - shown;
  const more = rest ? el('button', {type: 'button', class: 'photo-more', 'data-action': 'more-photos', 'aria-label': 'Show ' + plural(rest, 'more photograph', 'more photographs'),
    onclick: () => { ui.morePhotos.add(key); stir(); for (const f of figs) f.hidden = false; more.remove(); figs[shown].querySelector('a')?.focus(); }},
  el('strong', {}, '+' + rest), el('small', {}, 'more')) : null;
  return el('section', {class: 'section', 'data-photos': tiles.length}, head('Photos', el('small', {class: 'muted'}, plural(tiles.length, 'photograph'))),
    el('div', {class: 'photo-row'}, ...figs, more));
}
// Under a title's hero: the title's own photograph, then the portraits Kinodex has of the people credited on it, in billing
// order (the poster and Top cast show the same files).
function photoRow(t, credits) {
  const tiles = [], own = pictures[t.title_id], shows = own && credits.find(c => portraits[c.person_id]?.[0] === own[0]);
  if (own) addPhoto(tiles, own[0], own[1], shows ? shows.person_name : caption(t.title_id), shows ? ['person', shows.person_id] : null);
  for (const c of credits) if (portraits[c.person_id]) addPhoto(tiles, portraits[c.person_id][0], portraits[c.person_id][1], c.person_name, ['person', c.person_id]);
  return photoSection(tiles, 'title:' + t.title_id);
}
// Under a person's name: their portrait, then the photograph of each title they are credited on, by their best billing and
// then the newest (the order of Known for), each title once. A title's photograph often shows someone else, or a place, so
// its caption says what it shows, from the picture's own credit (index.json's third field), with the title on the line
// under it ("Naomie Harris", "Skyfall"; together "Naomie Harris · Skyfall" as the caption's title). The person's own
// portrait keeps their name.
function personPhotos(person, titles) {
  const tiles = [], own = portraits[person.person_id];
  if (own) addPhoto(tiles, own[0], own[1], person.name, null);
  for (const c of titles) {
    const pic = pictures[c.title_id];
    if (pic) addPhoto(tiles, pic[0], pic[1], pic[2] || c.title_name, ['title', c.title_id], pic[2] ? c.title_name : null);
  }
  return photoSection(tiles, 'person:' + person.person_id);
}

// A write page opened directly (a deep link or a reload) in a run whose policy allows reads only.
function readOnlyPage(r, title, back) {
  r.title = title;
  paint(r, el('h2', {class: 'title-l'}, title), readOnlyNote(), el('p', {class: 'section'}, link(back, {class: 'btn'}, 'Back')));
}

// ---------- Titles: search and browse ----------
async function showTitles(r) {
  const f = ui.titles ||= {}, notes = [];
  // Words from the address: blank words are no search, and words longer than titles.search takes are not sent.
  let query = (r.args[0] || '').trim();
  if (query.length > SEARCH_MAX) { notes.push('A search is at most ' + SEARCH_MAX + ' characters, so those words were left out. Search again with fewer words.'); query = ''; }
  setSearch(r, query);
  const args = {limit: 25, offset: f.offset || 0};
  if (query) args.query = query;
  for (const k of ['kind', 'genre']) if (f[k]) args[k] = f[k];
  for (const k of ['year_from', 'year_to']) if (f[k]) args[k] = Number(f[k]);
  if (f.on_watchlist) args.on_watchlist = true;
  const [result, all] = await Promise.all([call(T.search, args), catalog()]);
  const genres = [...new Set([...all.values()].flatMap(t => t.genres))].sort();
  // Years as titles.search takes them: whole years from 1900 to 2100, the first not after the last. Anything else gets the
  // form's own message and no search.
  const yearBox = errorBox();
  const form = el('form', {class: 'filters', novalidate: '', 'aria-label': 'Title filters', onsubmit: e => {
    e.preventDefault(); if (notWhole(form, yearBox)) return;
    const v = Object.fromEntries(new FormData(form));
    const bad = ['year_from', 'year_to'].find(k => v[k] !== '' && !(/^\d{4}$/.test(v[k]) && +v[k] >= 1900 && +v[k] <= 2100));
    if (bad || (v.year_from && v.year_to && +v.year_from > +v.year_to)) {
      yearBox.textContent = bad ? 'Enter a year from 1900 to 2100.' : 'The first year comes before the last.'; yearBox.dataset.code = 'required';
      form.querySelector('[name=' + (bad || 'year_from') + ']').focus(); return;
    }
    ui.titles = {...v, on_watchlist: !!v.on_watchlist, offset: 0}; refresh();
  }},
    field('Type', select('kind', [['', 'Films and series'], ['film', 'Films'], ['series', 'Series']], f.kind)),
    field('Genre', select('genre', [['', 'Any genre'], ...genres.map(g => [g, g])], f.genre)),
    field('Released from', el('input', {name: 'year_from', type: 'number', min: 1900, max: 2100, value: f.year_from || ''})),
    field('Released to', el('input', {name: 'year_to', type: 'number', min: 1900, max: 2100, value: f.year_to || ''})),
    el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'on_watchlist', value: '1', checked: f.on_watchlist || false}), 'On my watchlist'),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary', 'data-action': 'apply-filters'}, 'Apply'),
      el('button', {type: 'button', 'data-action': 'clear-filters', onclick: () => { ui.titles = {}; refresh(); }}, 'Clear')), yearBox);
  const from = args.offset + 1, to = args.offset + result.titles.length;
  // Next and Previous show the start of the page they open.
  const page_ = async d => { ui.titles = {...f, offset: Math.max(0, (f.offset || 0) + d)}; if (await redraw() === 'drawn') bringUp(page.querySelector('[data-count]')); };
  paint(r,
    el('h2', {class: 'title-l'}, query ? 'Results for “' + query + '”' : 'Browse titles'),
    pageNote(notes), form,
    el('p', {class: 'muted', 'data-count': result.total}, result.total ? plural(result.total, 'title') + ' · ' + from + '–' + to : ''),
    result.titles.length ? el('ol', {class: 'card title-list', start: from}, ...result.titles.map((t, i) => el('li', {class: 'title-row', 'data-title-id': t.title_id},
      link(['title', t.title_id], {'aria-label': t.name}, poster(t, 'sm')),
      el('div', {}, el('h3', {}, (from + i) + '. ', link(['title', t.title_id], {}, t.name)),
        el('p', {class: 'meta-line'}, ...dotted(yearOf(t), t.certification, t.kind === 'series' ? 'TV Series' : 'Film')),
        el('small', {class: 'muted'}, t.genres.join(', '))),
      t.on_watchlist ? badge('On your watchlist', 'ok') : el('span')))) : empty('No titles found', 'Try other words, or clear a filter.'),
    result.total > 25 ? el('div', {class: 'pager'}, el('button', {type: 'button', disabled: !args.offset, 'data-action': 'prev', onclick: () => page_(-25)}, '‹ Previous'),
      el('span', {class: 'muted'}, from + '–' + to + ' of ' + result.total), el('button', {type: 'button', disabled: to >= result.total, 'data-action': 'next', onclick: () => page_(25)}, 'Next ›')) : null);
}

// ---------- Title page (IMDb), with JustWatch's where to watch and Letterboxd's reviews and ratings ----------
async function showTitle(r) {
  const [id, sub] = r.args;
  if (sub === 'credits') return showCredits(r, id);
  if (sub === 'guide') return showGuide(r, id, r.args[2]);
  if (sub === 'episodes') return showEpisodes(r, id, r.args[2], r.args[3]);
  if (sub === 'edit') return showEdit(r, id, r.args[2]);
  const {title: t} = await own(call(T.title, {title_id: id, hide_spoilers: true}));
  r.title = t.name + ' (' + yearOf(t) + ')';
  // The title's own read succeeded, so the page stands: another read refused for what it asked leaves its part out (part()).
  const [credits, fo, reviews, diary, wl, alerts, corrections] = await Promise.all([
    part(call(T.credits, {title_id: id}).then(x => x.credits), [], 'the cast and crew'), part(call(T.forTitle, {title_id: id}), null, 'where to watch'),
    part(readReviews({title_id: id, limit: 50}), Object.assign([], {total: 0}), 'the reviews'), part(call(T.diary, {title_id: id, limit: 100}).then(x => x.entries), [], 'your diary'),
    part(call(T.watchlist), null, 'your watchlist'), can(T.alerts) ? part(call(T.alerts, {title_id: id}).then(x => x.alerts), [], 'your alerts') : [],
    part(call(T.corrections, {title_id: id}).then(x => x.corrections), [], 'your corrections')]);
  const byRole = role => credits.filter(c => c.role === role);
  const peopleLinks = xs => xs.map(c => link(['person', c.person_id], {'data-person-id': c.person_id}, c.person_name));
  const onList = !!wl && wl.items.some(x => x.title_id === id), last = diary[0];
  const ids = wl ? wl.items.map(x => x.title_id) : [];
  const main = t.editions[0];
  const toggleWatchlist = async () => {
    if (onList) {
      if (!(await confirmDialog({title: 'Remove from your watchlist?', text: t.name + ' leaves your watchlist. Your diary is not changed.', ok: 'Remove'}))) return say('Nothing was removed.');
      write(T.saveWatchlist, {title_ids: ids.filter(x => x !== id), expected_watchlist_version: wl.watchlist_version}, {done: 'Removed from your watchlist.'});
    } else write(T.saveWatchlist, {title_ids: [...ids, id], expected_watchlist_version: wl.watchlist_version}, {done: 'Added to your watchlist.'});
  };
  const cats = CATEGORIES.map(([k, text]) => [k, text, t.guide.categories[k]]);
  const withheld = cats.reduce((n, [, , c]) => n + c.withheld_items, 0);
  const sum = ratingSummary(reviews), entries = new Map(diary.map(e => [e.entry_id, e]));
  const stars3 = byRole('actor').slice(0, 3);
  paint(r,
    crumbs({text: 'Titles', path: ['titles']}, {text: t.name}),
    // IMDb: the name and the line under it across the top, the ratings at the top right.
    band(t, 'title-band', el('div', {class: 'title-top', 'data-title-id': t.title_id},
      el('div', {}, el('h2', {class: 'title-xl'}, t.name),
        el('p', {class: 'meta-line', 'data-meta': ''}, ...dotted(t.kind === 'series' ? 'TV Series' : null, yearOf(t),
          t.certification && link(['title', id, 'guide'], {'data-cert': t.certification, title: 'Certification in ' + account.region + '; see the parents guide'}, t.certification),
          runtime(main.runtime_minutes)))),
      el('div', {class: 'top-ratings'},
        sum ? el('div', {class: 'top-rating', 'data-average': sum.average.toFixed(1), title: 'Average of ' + plural(sum.count, 'public review')}, el('span', {class: 'kicker'}, 'Reviews'),
          el('span', {class: 'rating-val'}, el('b', {class: 'big-star', 'aria-hidden': 'true'}, '★'), el('strong', {}, sum.average.toFixed(1)), el('small', {class: 'muted'}, '/5 · ' + sum.count))) : null,
        el('div', {class: 'top-rating', 'data-your-rating': ''}, el('span', {class: 'kicker'}, 'Your rating'),
          last ? el('span', {class: 'rating-val'}, stars(last.rating), el('small', {class: 'muted'}, (last.rewatch ? 'Rewatched ' : 'Watched ') + day(last.watched_on, {dow: false}))) : el('small', {class: 'muted'}, 'Not logged yet'))))),
    el('div', {class: 'hero'},
      el('div', {class: 'poster-col'}, poster(t, 'lg'),
        pictures[t.title_id] ? el('small', {class: 'pic-note', 'data-pic-note': ''}, caption(t.title_id) + '. ', link(['credits', t.title_id], {'data-action': 'title-credit'}, 'Credit')) : null),
      el('div', {class: 'hero-main'},
        el('div', {class: 'chips', 'data-genres': ''}, ...t.genres.map(g => el('span', {class: 'chip'}, g))),
        el('p', {class: 'prose'}, t.synopsis),
        el('dl', {class: 'credit-block'},
          ...[['Director', 'Directors', byRole('director')], ['Writer', 'Writers', byRole('writer')], ['Star', 'Stars', stars3]]
            .filter(([, , xs]) => xs.length).map(([one, many, xs]) => el('div', {'data-credit-row': one.toLowerCase()}, el('dt', {}, xs.length > 1 ? many : one), el('dd', {}, ...peopleLinks(xs)),
              one === 'Star' ? link(['title', id, 'credits'], {class: 'row-chevron', 'data-action': 'all-credits', 'aria-label': 'All cast & crew', title: 'All cast & crew'}, '›') : null)))),
      // IMDb's right-hand column: where it streams, then the person's own actions.
      el('div', {class: 'hero-side'},
        fo ? streamingTiles(fo) : null,
        can(T.saveWatchlist) && wl ? button(onList ? '✓ On your watchlist' : '+ Add to watchlist', {class: 'btn ' + (onList ? 'on-list' : 'primary'), 'data-action': onList ? 'unwatchlist' : 'watchlist', ...(onList ? opens : {})}, toggleWatchlist) : null,
        can(T.log) ? link(['log', id], {class: 'btn', 'data-action': 'log'}, last ? '◉ Log again' : '◉ Log a watch') : null,
        can(T.saveList) ? button('Add to a list', {class: 'btn', 'data-action': 'add-to-list', ...opens}, () => listDialog(t)) : null,
        el('p', {class: 'counts'}, el('strong', {}, String(reviews.length)), reviews.length === 1 ? ' review' : ' reviews', el('span', {class: 'dot'}, ' · '), el('strong', {}, String(diary.length)), diary.length === 1 ? ' diary entry' : ' diary entries'))),
    readOnlyNote(),
    el('div', {class: 'cols'},
      el('div', {},
        photoRow(t, credits),
        fo ? watchSection(fo, t) : null,
        t.kind === 'series' ? el('section', {class: 'section', 'data-episodes': ''},
          head('Episodes', link(['title', id, 'episodes', 1], {}, plural(t.seasons.reduce((n, s) => n + s.episode_count, 0), 'episode') + ' ›')),
          el('div', {class: 'chips'}, ...t.seasons.map(s => link(['title', id, 'episodes', s.season_number], {class: 'chip', 'data-season': s.season_number}, s.name + ' · ' + s.episode_count))),
          t.spoiler_boundary ? el('p', {class: 'muted'}, t.spoiler_boundary.furthest_episode ? 'You have logged up to ' + epCode(t.spoiler_boundary.furthest_episode) + '. Later synopses are hidden.' : 'You have not logged an episode yet, so episode synopses are hidden.') : null) : null,
        el('section', {class: 'section', 'data-top-cast': ''}, head('Top cast', link(['title', id, 'credits'], {}, 'All ' + credits.length + ' ›')),
          el('div', {class: 'cast-grid'}, ...byRole('actor').slice(0, 8).map(c => el('div', {class: 'cast'}, face(c.person_id, c.person_name),
            el('div', {}, link(['person', c.person_id], {}, c.person_name), el('small', {class: 'muted'}, c.character)))))),
        el('section', {class: 'section', 'data-guide-summary': '', 'data-guide-version': t.guide.version},
          head('Parents guide', link(['title', id, 'guide'], {'data-action': 'guide'}, 'View the full guide ›')),
          el('p', {class: 'muted', 'data-cert-region': certHere(t).region}, 'Certified ' + certHere(t).certification + ' in ' + certHere(t).region + ' · guide version ' + t.guide.version + (withheld ? ' · ' + plural(withheld, 'spoiler') + ' hidden' : '')),
          el('div', {class: 'guide-sum'}, ...cats.map(([k, text, c]) => el('div', {'data-category': k, 'data-severity': c.severity, title: c.summary}, el('span', {}, text), sevEl(c.severity))))),
        el('section', {class: 'section', 'data-editions': ''}, head('Versions'),
          el('table', {class: 'table card'}, el('tbody', {}, ...t.editions.map(e => el('tr', {'data-edition-id': e.edition_id}, el('td', {}, el('strong', {}, e.label)), el('td', {}, runtime(e.runtime_minutes) + ' (' + e.runtime_minutes + ' min)')))))),
        el('section', {class: 'section', 'data-releases': ''}, head('Release dates'),
          el('table', {class: 'table card'}, el('thead', {}, el('tr', {}, el('th', {}, 'Region'), el('th', {}, 'Released'), el('th', {}, 'Certification'))),
            el('tbody', {}, ...t.releases.map(x => el('tr', {'data-region': x.region}, el('td', {}, x.region), el('td', {}, dateEl(x.date)), el('td', {}, x.certification)))))),
        el('section', {class: 'section', 'data-your-diary': ''}, head('Your diary', can(T.log) ? link(['log', id], {}, 'Log a watch ›') : null),
          diary.length ? el('table', {class: 'table card'}, el('tbody', {}, ...diary.map(e => el('tr', {'data-entry-id': e.entry_id},
            el('td', {}, link(['entry', e.entry_id], {}, day(e.watched_on))), el('td', {}, e.episodes.map(epCode).join(', ')), el('td', {}, stars(e.rating)),
            el('td', {}, e.rewatch ? 'Rewatch' : ''), el('td', {class: 'with'}, e.watched_with.map(personName).join(', ')))))) : el('p', {class: 'muted'}, 'You have not logged this title.')),
        el('section', {class: 'section', 'data-reviews': ''}, head('Reviews', link(['reviews'], {}, 'All reviews ›')),
          reviews.length ? el('div', {class: 'card pad'}, ...reviews.map(rv => reviewEl(rv, {entry: entries.get(rv.review_id)}))) : el('p', {class: 'muted'}, 'No reviews yet.')),
        // IMDb: "Contribute to this page", a row to the contributions, then the edit button.
        el('section', {class: 'section', 'data-contribute': ''}, head('Contribute to this page'),
          el('p', {class: 'muted'}, 'Suggest an edit or add missing content.'),
          el('div', {class: 'contrib'},
            link(['corrections'], {class: 'row-link'}, el('strong', {}, 'Your corrections' + (corrections.length ? ' for this title (' + corrections.length + ')' : '')), el('span', {'aria-hidden': 'true'}, '›')),
            ...corrections.map(c => el('p', {class: 'notice', 'data-correction-id': c.correction_id}, corrStatus(c), ' ', FIELD_LABEL[c.field], ': ', valueText(c.field, c.proposed_value)))),
          can(T.submit) ? el('p', {class: 'form-actions'}, link(['title', id, 'edit'], {class: 'btn primary pill', 'data-action': 'suggest-edit'}, '✎ Suggest an edit')) : null)),
      el('aside', {},
        el('section', {class: 'card pad alert-box', 'data-alert-box': ''}, el('h3', {}, 'Alerts'),
          alerts.filter(a => a.status !== 'deleted').length ? el('div', {}, ...alerts.filter(a => a.status !== 'deleted').map(a => el('div', {class: 'alert-row', 'data-alert-id': a.alert_id, 'data-status': a.status},
            alertStatus(a), el('span', {}, alertText(a))))) : el('p', {class: 'muted'}, 'No alerts for this title.'),
          can(T.createAlert) && fo ? alertForm(t, fo) : null),
        ratingsCard(sum))));
}

function alertForm(t, fo) {
  const box = errorBox();
  const kind = select('kind', Object.entries(ALERT_KIND).filter(([k]) => k !== 'new_season' || t.kind === 'series'), 'available_on_my_services');
  // A price from 0.01 to 9,999.99, and an end day from today: what alerts.create accepts as a price and a future time.
  const offerType = select('offer_type', [['rent', 'Rent'], ['buy', 'Buy']]), threshold = el('input', {name: 'threshold', type: 'number', min: '0.01', max: '9999.99', step: '0.01', placeholder: '2.99'});
  const today = parts(fo.as_of)?.date;
  const expires = el('input', {name: 'expires', type: 'date', ...(today ? {min: today} : {}), max: '2099-12-31'});
  const priceFields = el('div', {class: 'form'}, field('Price type', offerType), needed('Below (' + (account.region === 'UK' ? '£' : account.region === 'CA' ? 'CA$' : '$') + ')', threshold, 'Enter the price to watch for.'));
  const sync = () => { priceFields.hidden = kind.value !== 'price_below'; };
  kind.addEventListener('change', sync); sync();
  return el('form', {class: 'section', novalidate: '', 'aria-label': 'Set an alert', 'data-alert-form': '', onsubmit: e => {
    e.preventDefault();
    if (missing(e.currentTarget, box) || badPrice(threshold, box) || badDay(expires, box)) return;
    const args = {kind: kind.value, title_id: t.title_id};
    if (kind.value === 'price_below') { args.offer_type = offerType.value; args.threshold = Number(threshold.value); }
    if (expires.value) args.expires_at = zoned(expires.value, '23:59', fo.as_of);
    write(T.createAlert, args, {box, done: DONE.alert});
  }},
  el('h4', {}, 'Set an alert'), field('Tell me', kind), priceFields,
  field('Stop watching after (optional)', expires),
  el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'create-alert'}, 'Set alert')), box);
}
const alertStatus = a => badge({active: 'Active', triggered: 'Triggered', expired: 'Expired', deleted: 'Deleted'}[a.status] || label(a.status),
  {active: 'info', triggered: 'ok', expired: 'warn', deleted: 'bad'}[a.status]);
// A price rule keeps the region it was set in and its currency, and is worded in them, also after the account's region
// changes; a "my services" rule follows the account's region while it watches, keeps the region of the offer it fired on
// once it fires, and names no region once it was deleted or expired (the region it watched then is not kept).
function alertText(a) {
  if (a.kind === 'price_below') return 'Tell me when ' + (a.offer_type === 'buy' ? 'buying' : 'renting') + ' costs less than ' + money(a.threshold, a.currency) + ' in ' + a.region;
  if (a.kind === 'new_season') return 'Tell me when a new season is added';
  const region = a.trigger?.offer?.region || (a.status === 'active' ? account.region : null);
  return 'Tell me when it is included with one of my services' + (region ? ' in ' + region : '');
}

// "Add to a list" opens its dialog at once, saying "Loading your lists…" while it reads the lists (one lists.list, which
// carries each list's titles), with "Loading…" on the status line and the page marked busy, so the wait is never shown as "Up to date.". The
// chooser then takes its place and the line says what it said before. Closed meanwhile (Escape, a click outside, Back), it
// gives the line back at once and draws nothing when the reads end; a refusal is shown in the dialog and on the line.
async function listDialog(t) {
  const at = location.hash, before = {state: status.dataset.state || 'none', text: status.textContent, code: status.dataset.code, error: status.dataset.error === 'true', pinned: 'pinned' in status.dataset};
  const body = el('div', {class: 'chooser-body', 'aria-busy': 'true', 'aria-live': 'polite', 'data-lists-loading': ''},
    el('div', {class: 'kx-loading in-dialog'}, el('span', {class: 'kx-spinner', 'aria-hidden': 'true'}), el('p', {}, 'Loading your lists…')));
  let done = false;
  // The wait ends: the line says again what it said before, unless a page change has taken it over meanwhile.
  const finish = () => {
    if (done) return;
    done = true; body.removeAttribute('aria-busy'); delete body.dataset.listsLoading;
    if (refreshing || busy) return;
    if (status.dataset.state === 'loading') { sayState(before.state, before.text, before.code); if (before.error) status.dataset.error = 'true'; if (before.pinned) status.dataset.pinned = ''; }
    loading(false);
  };
  dialog.replaceChildren(el('div', {},
    el('button', {type: 'button', class: 'close-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×'),
    el('h2', {id: 'dialog-title'}, 'Add to a list'),
    el('p', {class: 'muted'}, t.name), body));
  dialog.onclose = finish;
  showDialog();
  sayState('loading', 'Loading…'); loading(true);
  // One read: lists.list carries each list's titles, so no list is opened one by one (round of 2026-12-18).
  let full;
  try {
    full = (await call(T.lists)).lists;
  } catch (error) {
    if (done || !body.isConnected || error.code === 'other_session') return;
    if (error.code === 'access_link') { dialogGone = true; dialog.close(); linkView(); return; }
    const said = explain(error);
    finish();
    body.replaceChildren(el('p', {class: 'inline-error', role: 'alert', 'data-code': said.code || 'error'}, scrub(said.message)));
    fail(said);
    return;
  }
  // Closed meanwhile, or the page changed: nothing is drawn over another page.
  if (done || !body.isConnected || !dialog.open || location.hash !== at) return;
  // A choice reached while another write runs keeps the dialog open and says nothing was sent.
  const add = l => { if (busy) { stillSaving(); return; } dialog.close(); write(T.saveList, {id: l.list_id, patch: {title_ids: [...l.title_ids, t.title_id]}, expected_list_version: l.list_version}, {done: 'Added to “' + l.name + '”.'}); };
  stir();
  body.replaceChildren(
    el('div', {class: 'chooser'}, ...full.map(l => {
      const has = l.title_ids.includes(t.title_id);
      return el('button', {type: 'button', class: has ? 'saved' : '', 'data-list-id': l.list_id, 'data-write': '', ...(has ? {'data-off': ''} : {}), disabled: has || busy, onclick: () => add(l)},
        el('span', {}, l.name), el('small', {class: 'muted'}, has ? 'Already on this list' : plural(l.title_ids.length, 'title')));
    })),
    link(['list', 'new'], {class: 'linkish', onclick: () => dialog.close()}, 'Start a new list'));
  finish();
}

// ---------- Full credits ----------
async function showCredits(r, id) {
  const [{title: t}, {credits}] = await own(Promise.all([call(T.title, {title_id: id, hide_spoilers: true}), call(T.credits, {title_id: id})]));
  r.title = 'Full cast & crew: ' + t.name + ' (' + yearOf(t) + ')';
  paint(r, crumbs({text: 'Titles', path: ['titles']}, {text: t.name, path: ['title', id]}, {text: 'Full cast & crew'}),
    ...subPage(t, 'credits', 'Full cast & crew',
    ...ROLES.map(([role, heading]) => {
      const xs = credits.filter(c => c.role === role);
      return xs.length ? el('section', {class: 'section', 'data-role': role}, head(heading + ' (' + xs.length + ')'),
        el('table', {class: 'table card credits-table'}, el('tbody', {}, ...xs.map(c => el('tr', {'data-credit-id': c.credit_id},
          el('td', {}, el('span', {class: 'who-cell'}, face(c.person_id, c.person_name), link(['person', c.person_id], {}, c.person_name))), el('td', {class: 'muted'}, role === 'actor' ? c.character : ROLES.find(x => x[0] === role)[2]),
          role === 'actor' ? el('td', {class: 'muted'}, 'billed #' + c.billing_order) : null))))) : null;
    })));
}

// ---------- People: a filmography from the credits ----------
async function showPerson(r) {
  const {person, credits} = await own(call(T.person, {person_id: r.args[0]}));
  r.title = person.name;
  // Each title once, by the person's best billing on it (IMDb's Known for, the first four).
  const titles = credits.slice().sort((a, b) => a.billing_order - b.billing_order || b.year - a.year).filter((c, i, all) => all.findIndex(x => x.title_id === c.title_id) === i);
  const known = titles.slice(0, 4);
  paint(r, crumbs({text: 'Titles', path: ['titles']}, {text: person.name}),
    el('div', {class: 'person-hero', 'data-person-id': person.person_id}, face(person.person_id, person.name),
      el('div', {}, el('h2', {class: 'title-xl'}, person.name), el('p', {class: 'muted'}, [...new Set(credits.map(c => ROLES.find(x => x[0] === c.role)?.[2] || label(c.role)))].join(' · ')))),
    personPhotos(person, titles),
    el('section', {class: 'section'}, head('Known for'), el('div', {class: 'known'}, ...known.map(c => link(['title', c.title_id], {class: 'card'}, poster(c, 'sm'),
      el('span', {}, el('strong', {}, c.title_name), el('small', {class: 'muted'}, c.year + (c.character ? ' · ' + c.character : ' · ' + label(c.role)))))))),
    ...ROLES.map(([role, , one]) => {
      const xs = credits.filter(c => c.role === role).sort((a, b) => b.year - a.year);
      return xs.length ? el('section', {class: 'section', 'data-filmography': role}, head(one + ' (' + xs.length + ')'),
        // IMDb's credit rows: the year, the title's own photograph small (its poster slot), then the title and character.
        el('div', {class: 'card pad'}, ...xs.map(c => el('div', {class: 'fil-row', 'data-credit-id': c.credit_id}, el('strong', {}, c.year),
          link(['title', c.title_id], {'aria-label': c.title_name}, poster(c, 'xs')),
          el('span', {}, link(['title', c.title_id], {}, c.title_name), c.character ? el('small', {class: 'muted'}, c.character) : null))))) : null;
    }));
}

// ---------- Parents guide (IMDb): the certification line, a summary, each category with its severity bar, then
// a separate Spoilers section that stays closed until the person opens it ----------
// The address may name a guide version (#/title/<id>/guide/2). One that is not a whole number from 1 to 1000 (guide.get's
// schema), or that this guide does not have, shows the current version with a note.
async function showGuide(r, id, version) {
  const show = ui.guideSpoilers.has(id), notes = [];
  let v = null;
  if (version !== undefined) {
    if (/^[1-9]\d{0,3}$/.test(version) && Number(version) <= 1000) v = Number(version);
    else notes.push('There is no guide version “' + echo(version) + '”, so this is the current version.');
  }
  const read = n => call(T.guide, {title_id: id, hide_spoilers: !show, ...(n ? {version: n} : {})});
  const [{title: t}, asked] = await own(Promise.all([call(T.title, {title_id: id, hide_spoilers: true}), read(v).catch(e => { if (v && e.code === 'not_found') return null; throw e; })]));
  let g = asked?.guide;
  if (!g) { g = (await read(null)).guide; notes.push('This guide has no version ' + v + ', so this is the current version.'); }
  r.title = 'Parents guide: ' + t.name + ' (' + yearOf(t) + ')';
  const spoilerItems = CATEGORIES.flatMap(([k, text]) => g.categories[k].items.filter(i => i.spoiler).map(i => ({...i, category: text})));
  const withheld = CATEGORIES.reduce((n, [k]) => n + g.categories[k].withheld_items, 0);
  const toggle = on => { if (on) ui.guideSpoilers.add(id); else ui.guideSpoilers.delete(id); redraw(); };
  const here = certHere(t), elsewhere = t.releases.filter(x => x !== here);
  const worst = CATEGORIES.map(([k, text]) => [text, g.categories[k].severity]).filter(([, s]) => s === 'moderate' || s === 'severe');
  paint(r, crumbs({text: 'Titles', path: ['titles']}, {text: t.name, path: ['title', id]}, {text: 'Parents guide'}),
    ...subPage(t, 'guide', 'Parents guide', pageNote(notes),
    el('p', {class: 'cert-line', 'data-certifications': ''},
      el('span', {class: 'cert-box', 'data-region': here.region, title: 'Certification in ' + here.region}, here.certification),
      el('span', {}, 'Certified ' + here.certification + ' in ' + here.region),
      ...elsewhere.map(x => el('span', {class: 'muted', 'data-region': x.region}, '· ' + x.region + ' ' + x.certification))),
    el('section', {class: 'section'}, head('Summary'),
      el('p', {class: 'prose'}, t.name + ' (' + yearOf(t) + ') is certified ' + here.certification + ' in ' + here.region + '. ' +
        (worst.length ? 'This guide rates ' + worst.map(([text, s]) => text.toLowerCase() + ' ' + s).join(' and ') + '.' : 'This guide rates every category mild or none.')),
      el('div', {class: 'version-bar', 'data-version': g.version, 'data-current': g.current_version},
        badge('Version ' + g.version + (g.version === g.current_version ? ' (current)' : ' of ' + g.current_version), g.version === g.current_version ? 'ok' : 'warn'),
        el('span', {class: 'muted'}, (REASON[g.reason] || label(g.reason)) + ' · ' + when(g.published_at)),
        g.versions.length > 1 ? el('span', {}, 'All versions: ', ...g.versions.flatMap((v, i) => [i ? ' · ' : '', v.version === g.version ? el('strong', {}, 'v' + v.version) :
          link(['title', id, 'guide', v.version], {'data-guide-link': v.version, title: (REASON[v.reason] || v.reason) + ', ' + when(v.published_at)}, 'v' + v.version)])) : null)),
    ...CATEGORIES.map(([k, text]) => {
      const c = g.categories[k], items = c.items.filter(i => !i.spoiler);
      return el('section', {class: 'guide-cat section', 'data-category': k, 'data-severity': c.severity}, head(text),
        el('div', {class: 'card pad'}, el('span', {class: 'sevbar', 'data-sev': c.severity}, (SEVERITY[c.severity] || label(c.severity)).toUpperCase()),
          el('p', {class: 'prose'}, c.summary), items.length ? el('ul', {}, ...items.map(i => el('li', {'data-item-id': i.item_id}, i.text))) : null));
    }),
    el('section', {class: 'spoilers section', 'data-spoilers': show ? 'shown' : 'hidden'}, el('h3', {}, 'Spoilers'),
      show ? [spoilerItems.length ? el('ul', {}, ...spoilerItems.map(i => el('li', {'data-item-id': i.item_id}, el('strong', {}, i.category + ': '), i.text))) : el('p', {}, 'This version has no spoiler items.'),
        el('p', {class: 'form-actions'}, el('button', {type: 'button', 'data-action': 'hide-spoilers', onclick: () => toggle(false)}, 'Hide spoilers'))]
        : [el('p', {'data-withheld': withheld}, withheld === 1 ? '1 item in this version contains a spoiler and is hidden. The severities and summaries above leave it out.'
          : withheld ? withheld + ' items in this version contain spoilers and are hidden. The severities and summaries above leave them out.' : 'This version has no spoiler items.'),
        withheld ? el('p', {class: 'form-actions'}, el('button', {type: 'button', 'data-action': 'show-spoilers', onclick: () => toggle(true)}, 'Show spoilers')) : null])));
}

// ---------- Episodes: by season, synopses after the person's furthest logged episode hidden ----------
// The address may name a season and a person (#/title/<id>/episodes/2/<person>). A season the series does not have, or
// someone not in the household, gives the first season or the account holder's own view, with a note. A film has no
// episodes, so its episodes address names nothing (Not found).
async function showEpisodes(r, id, season, person) {
  const all = ui.allSynopses.has(id), notes = [];
  const [{title: t}, diary] = await Promise.all([own(call(T.title, {title_id: id, hide_spoilers: true})), part(call(T.diary, {title_id: id, limit: 200}).then(x => x.entries), [], 'what you have watched')]);
  if (t.kind !== 'series') throw notFound();
  r.title = 'Episodes: ' + t.name + ' (' + yearOf(t) + ')';
  const seasons = t.seasons.map(x => x.season_number);
  let s = seasons[0] || 1;
  if (season !== undefined) {
    if (/^\d{1,3}$/.test(season) && seasons.includes(Number(season))) s = Number(season);
    else notes.push(t.name + ' has no season “' + echo(season) + '”, so this is ' + (t.seasons.find(x => x.season_number === s)?.name || 'season ' + s) + '.');
  }
  if (person !== undefined && !people.some(p => p.person_id === person)) { notes.push('That person is not in your household, so this is your own view.'); person = undefined; }
  const ep = await call(T.episodes, {title_id: id, season_number: s, hide_spoilers: !all, ...(person ? {as_of_person: person} : {})});
  const watched = new Map(diary.flatMap(e => e.episodes.map(x => [x.episode_id, e])));
  const who_ = person ? personName(person) : 'You';
  const b = ep.spoiler_boundary;
  const pick = select('as_of_person', people.map(p => [p.person_id, p.owner ? p.name + ' (you)' : p.name]), person || people.find(p => p.owner)?.person_id);
  pick.addEventListener('change', () => { location.hash = hashOf('title', id, 'episodes', s, pick.value === people.find(p => p.owner)?.person_id ? null : pick.value); });
  paint(r, crumbs({text: 'Titles', path: ['titles']}, {text: t.name, path: ['title', id]}, {text: 'Episodes'}),
    ...subPage(t, 'episodes', 'Episode list', pageNote(notes),
    el('p', {class: 'muted'}, plural(t.seasons.length, 'season') + ' · ' + plural(t.seasons.reduce((n, x) => n + x.episode_count, 0), 'episode')),
    el('div', {class: 'chips', 'aria-label': 'Seasons'}, ...t.seasons.map(x => link(['title', id, 'episodes', x.season_number, person], {class: 'chip', 'aria-current': x.season_number === s ? 'page' : false, 'data-season': x.season_number}, x.name))),
    el('div', {class: 'filters'}, field('Spoiler-safe for', pick),
      el('div', {class: 'form-actions'}, el('button', {type: 'button', 'data-action': all ? 'hide-synopses' : 'show-synopses', onclick: () => { if (all) ui.allSynopses.delete(id); else ui.allSynopses.add(id); redraw(); }},
        all ? 'Hide synopses after the last one watched' : 'Show every synopsis'))),
    all ? el('p', {class: 'banner warn', 'data-boundary': 'off'}, 'Every synopsis is shown, including spoilers.') :
      el('p', {class: 'banner info', 'data-boundary': b?.furthest_episode ? epCode(b.furthest_episode) : 'none'}, b?.furthest_episode
        ? who_ + (person ? ' has' : ' have') + ' watched up to ' + epCode(b.furthest_episode) + '. Synopses after it are hidden.'
        : (person ? who_ + ' has' : 'You have') + ' not watched an episode yet, so every synopsis is hidden.'),
    el('div', {class: 'card pad'}, ...ep.episodes.map(e => {
      const seen = watched.get(e.episode_id);
      return el('article', {class: 'ep', 'data-episode-id': e.episode_id, 'data-withheld': String(!!e.synopsis_withheld)},
        pictures[id] ? el('span', {class: 'ep-thumb crop-' + (e.number % 5)}, el('img', {src: '/img/' + pictures[id][0], alt: pictures[id][1], width: 360, height: 540, loading: 'lazy', decoding: 'async'})) : null,
        el('div', {}, el('h4', {}, epCode(e) + ' ∙ ' + e.name), el('small', {class: 'muted'}, day(e.air_date) + ' · ' + runtime(e.runtime_minutes))),
        el('div', {class: 'ep-actions'}, seen ? badge('Watched ' + day(seen.watched_on, {dow: false}), 'ok') : null,
          can(T.log) ? link(['log', id, e.episode_id], {class: 'btn', 'data-action': 'log-episode'}, 'Log') : null),
        // No summary published (synopsis null): no synopsis line, as on IMDb.
        e.synopsis_withheld ? el('p', {class: 'syn withheld'}, 'Synopsis hidden to avoid spoilers.') : e.synopsis ? el('p', {class: 'syn'}, e.synopsis) : null);
    }))));
}

// ---------- Suggest an edit: the correction form ----------
// A credit's parts as the form shows them: the role by its name (Actor), and a dash for a credit with no character.
const creditPart = (k, x) => x == null || x === '' ? '—' : k === 'role' ? ROLES.find(r => r[0] === x)?.[2] || label(x) : x;
function valueText(fieldName, v, keysOf) {
  if (v == null) return '—';
  if ((fieldName === 'credit' || fieldName === 'guide_item') && keysOf && typeof v === 'object') v = Object.fromEntries(Object.entries(v).filter(([k]) => k in keysOf));
  if (fieldName === 'runtime') return v + ' min';
  if (fieldName === 'release_date') return day(v);
  // A stored value may hold only some keys (a seed's correction can store just the ones it proposes): one with none of
  // them reads as a dash.
  if (fieldName === 'credit') return Object.entries(v).map(([k, x]) => label(k) + ': ' + creditPart(k, x)).join(' · ') || '—';
  if (fieldName === 'guide_item') return [v.text ? '“' + v.text + '”' : null, v.spoiler != null ? (v.spoiler ? 'spoiler' : 'not a spoiler') : null].filter(Boolean).join(' · ') || '—';
  return String(v);
}
const corrStatus = c => badge({submitted: 'Submitted', needs_info: 'Needs more information', approved: 'Approved', declined: 'Declined', withdrawn: 'Withdrawn'}[c.status] || label(c.status),
  {submitted: 'info', needs_info: 'warn', approved: 'ok', declined: 'bad', withdrawn: false}[c.status]);
async function showEdit(r, id, fieldName) {
  const [{title: t}, {credits}, {guide: g}] = await own(Promise.all([call(T.title, {title_id: id, hide_spoilers: true}), call(T.credits, {title_id: id}), call(T.guide, {title_id: id, hide_spoilers: true})]));
  r.title = 'Suggest an edit: ' + t.name + ' (' + yearOf(t) + ')';
  const box = errorBox();
  const fields = Object.entries(FIELD_LABEL);
  const items = CATEGORIES.flatMap(([k, text]) => g.categories[k].items.map(i => ({...i, category: text})));
  const notes = fieldName && !Object.hasOwn(FIELD_LABEL, fieldName) ? ['There is nothing called “' + echo(fieldName) + '” to correct, so choose what is wrong below.'] : [];
  let form = null;
  if (fieldName && !notes.length) {
    const targets = {
      runtime: t.editions.map(e => [e.edition_id, e.label + ' · ' + e.runtime_minutes + ' min', e.runtime_minutes]),
      release_date: t.releases.map(x => [x.region, x.region + ' · ' + day(x.date), x.date]),
      certification: t.releases.map(x => [x.region, x.region + ' · ' + x.certification, x.certification]),
      credit: credits.map(c => [c.credit_id, c.person_name + ' · ' + label(c.role) + (c.character ? ' (' + c.character + ')' : ''), c]),
      guide_item: items.map(i => [i.item_id, i.category + ': ' + i.text, i])
    }[fieldName];
    const target = select('target', targets.map(([v, text]) => [v, text]));
    // Blank only when the item chosen is no longer offered (a guide item taken out elsewhere): a new choice is asked for.
    target.dataset.chosen = '';
    target.dataset.required = 'Choose what to correct: the one you chose is no longer offered.';
    const current = el('p', {class: 'muted', 'data-current': ''});
    const evidence = el('textarea', {name: 'evidence', rows: 3, maxlength: 2000, placeholder: 'Where did you see the right value? For example: the end credits, the box, the broadcaster’s listing.'});
    let inputs;
    // The limits corrections.submit takes: whole minutes from 1 to 1000, a calendar date, a certificate of at most 20 characters.
    if (fieldName === 'runtime') inputs = {minutes: el('input', {name: 'proposed', type: 'number', min: 1, max: 1000, step: 1})};
    else if (fieldName === 'release_date') inputs = {date: el('input', {name: 'proposed', type: 'date', min: '1870-01-01', max: '2100-12-31'})};
    else if (fieldName === 'certification') inputs = {cert: el('input', {name: 'proposed', maxlength: 20})};
    else if (fieldName === 'credit') inputs = {character: el('input', {name: 'character', maxlength: 120}), billing: el('input', {name: 'billing_order', type: 'number', min: 1, max: 500}),
      role: select('role', ROLES.map(([v, , one]) => [v, one]))};
    else inputs = {text: el('textarea', {name: 'text', rows: 3, maxlength: 500}), spoiler: el('input', {type: 'checkbox', name: 'spoiler'})};
    const cur = () => targets.find(x => x[0] === target.value)?.[2];
    // The fields drawn from the record chosen: each is noted as drawn with the record's value, so one the person leaves
    // alone follows the record. With no choice (above) they are empty, and the next choice keeps what was entered.
    const follow = c => (fieldName === 'credit' ? [[inputs.character, c?.character || ''], [inputs.billing, String(c?.billing_order ?? '')], [inputs.role, c?.role || '']]
      : fieldName === 'guide_item' ? [[inputs.text, c?.text || ''], [inputs.spoiler, !!c?.spoiler]] : []);
    let asking = false, chosen = null;
    // What was typed about one credit or item stays with it when another is chosen, and is there when it is chosen again.
    const about = v => id + ' ' + fieldName + ' ' + v, wordsFor = v => targets.find(x => x[0] === v)?.[1];
    const sync = () => {
      const c = cur(), left = !asking && chosen && chosen !== target.value && follow(c).some(([n]) => differs(n) || n.validity.badInput) ? chosen : null;
      if (left) ui.targets.set(about(left), follow(c).map(([n]) => n.validity.badInput ? null : fieldValue(n)));
      else if (chosen && chosen !== target.value) ui.targets.delete(about(chosen));
      current.textContent = !c ? '' : 'Kinodex shows: ' + (fieldName === 'credit' ? 'role ' + label(c.role) + ', character ' + (c.character || '—') + ', billing ' + c.billing_order
        : fieldName === 'guide_item' ? '“' + c.text + '”' + (c.spoiler ? ' (spoiler)' : '') : valueText(fieldName, c));
      for (const [n, v] of follow(c)) {
        if (!(asking && fieldValue(n) !== drawn.get(n))) { if (n.type === 'checkbox') n.checked = v; else n.value = v; }
        drawn.set(n, v);
      }
      asking = !c; chosen = target.value;
      const held = c && ui.targets.get(about(chosen));
      if (held) follow(c).forEach(([n], i) => { if (held[i] === null) return; if (n.type === 'checkbox') n.checked = held[i]; else n.value = held[i]; });
      // One "Start over" in a form: the form's own note, if it shows, covers this too.
      if (held && follow(c).some(([n]) => differs(n)) && !current.closest('form')?.querySelector('[data-draft]')) current.append(el('span', {'data-choice-note': ''}, ' What you entered before is still here. It is not saved yet. ', startOver(() => {
        ui.targets.delete(about(chosen));
        for (const [n, v] of follow(cur())) if (n.type === 'checkbox') n.checked = v; else n.value = v;
        sync(); target.focus();
      })));
      if (left) current.append(' What you entered for “' + echo(wordsFor(left)) + '” is kept: choose it again to go on with it.');
    };
    target.addEventListener('change', sync);
    if (targets.length) sync();
    form = el('form', {class: 'card pad section', novalidate: '', 'aria-label': 'Suggest an edit', 'data-edit-form': fieldName, onsubmit: e => {
      e.preventDefault();
      if (missing(e.currentTarget, box) || (fieldName === 'release_date' && badDay(inputs.date, box))) return;
      if (fieldName === 'runtime' && !/^\d+$/.test(inputs.minutes.value.trim()) || fieldName === 'runtime' && !(Number(inputs.minutes.value) >= 1 && Number(inputs.minutes.value) <= 1000)) {
        box.textContent = 'Enter the runtime in whole minutes, from 1 to 1000.'; box.dataset.code = 'required'; inputs.minutes.focus(); return;
      }
      const c = cur(), args = {title_id: id, field: fieldName, evidence: evidence.value.trim()};
      // The form's own message, before anything is sent, for what corrections.submit would refuse in general terms: a
      // credit or guide item with nothing changed, a character or item text left blank, a billing order that is not 1 to 500.
      const stop = (message, input) => { box.textContent = message; box.dataset.code = 'required'; input.focus(); };
      args.target = {runtime: {edition_id: target.value}, release_date: {region: target.value}, certification: {region: target.value}, credit: {credit_id: target.value}, guide_item: {item_id: target.value}}[fieldName];
      if (fieldName === 'runtime') args.proposed_value = Number(inputs.minutes.value);
      else if (fieldName === 'release_date') args.proposed_value = inputs.date.value;
      else if (fieldName === 'certification') args.proposed_value = inputs.cert.value.trim();
      else if (fieldName === 'credit') {
        const p = {}, character = inputs.character.value.trim(), billing = inputs.billing.value.trim();
        if (!character && c.character) return stop('Enter the character’s name: a correction cannot leave it blank.', inputs.character);
        if (!/^\d+$/.test(billing) || +billing < 1 || +billing > 500) return stop('Enter the billing order as a whole number from 1 to 500.', inputs.billing);
        if (character !== (c.character || '')) p.character = character;
        if (Number(billing) !== c.billing_order) p.billing_order = Number(billing);
        if (inputs.role.value !== c.role) p.role = inputs.role.value;
        if (!Object.keys(p).length) return stop('Nothing was changed: change the character, the billing order or the role first.', inputs.character);
        args.proposed_value = p;
      } else {
        const p = {}, itemText = inputs.text.value.trim();
        if (!itemText) return stop('Enter the item’s text: a correction cannot leave it blank.', inputs.text);
        if (itemText !== c.text) p.text = itemText;
        if (inputs.spoiler.checked !== c.spoiler) p.spoiler = inputs.spoiler.checked;
        if (!Object.keys(p).length) return stop('Nothing was changed: change the text or the spoiler mark first.', inputs.text);
        args.proposed_value = p;
      }
      write(T.submit, args, {box, then: () => { ui.targets.delete(about(target.value)); return navigate(['corrections']); }, done: DONE.correction});
    }},
    field(fieldName === 'runtime' ? 'Which version' : fieldName === 'credit' ? 'Which credit' : fieldName === 'guide_item' ? 'Which item' : 'Which region', target, {class: 'field full'}), current,
    fieldName === 'runtime' ? needed('Correct runtime (minutes)', inputs.minutes, 'Enter the correct runtime in minutes.') : fieldName === 'release_date' ? needed('Correct release date', inputs.date, 'Enter the correct release date.')
      : fieldName === 'certification' ? needed('Correct certification', inputs.cert, 'Enter the correct certification.')
      : fieldName === 'credit' ? el('div', {class: 'form'}, field('Character', inputs.character), field('Billing order', inputs.billing), field('Role', inputs.role))
      : el('div', {}, field('Correct text', inputs.text), el('label', {class: 'check'}, inputs.spoiler, 'This item is a spoiler')),
    needed('Evidence', evidence, 'Say where you saw the right value: the evidence is required.', {class: 'field full'}),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'submit-correction'}, 'Submit'), link(['title', id], {class: 'btn'}, 'Cancel')), box);
    if (!targets.length) form = empty('Nothing to correct here', 'This title has no ' + FIELD_LABEL[fieldName].toLowerCase() + ' records to correct.');
  }
  paint(r, crumbs({text: 'Titles', path: ['titles']}, {text: t.name, path: ['title', id]}, {text: 'Suggest an edit'}),
    el('h2', {class: 'title-l'}, 'Suggest an edit'), el('p', {class: 'muted'}, t.name + ' (' + yearOf(t) + ')'),
    can(T.submit) ? pageNote(notes) : null, readOnlyNote(),
    can(T.submit) ? [el('h4', {class: 'section'}, 'What would you like to correct?'),
      el('div', {class: 'field-pick'}, ...fields.map(([k, text]) => link(['title', id, 'edit', k], {class: 'chip', 'aria-current': k === fieldName ? 'page' : false, 'data-field': k}, text))),
      form || el('p', {class: 'muted'}, 'Choose what is wrong.')] : null,
    el('p', {class: 'section'}, link(['corrections'], {}, 'All your corrections ›')));
}

// ---------- Where to watch (JustWatch search): offers by Stream, Free, Rent and Buy, and Notify me ----------
async function showWatch(r) {
  const f = ui.watch ||= {mine: true, watchlist: true, leaving: false, types: []}, notes = [];
  let query = (r.args[0] || '').trim();
  if (query.length > SEARCH_MAX) { notes.push('A search is at most ' + SEARCH_MAX + ' characters, so those words were left out. Search again with fewer words.'); query = ''; }
  const wl = await call(T.watchlist);
  const args = {limit: 500};
  // offers.search ignores a query when title_ids is given, so with "My watchlist" on, the words narrow the watchlist here,
  // against every title they find (not only the first 100).
  if (query && !f.watchlist) args.query = query;
  if (f.watchlist) {
    args.title_ids = wl.items.map(x => x.title_id);
    if (query && args.title_ids.length) { const hit = new Set((await searchAll({query})).titles.map(t => t.title_id)); args.title_ids = args.title_ids.filter(x => hit.has(x)); }
  }
  if (f.mine) args.on_my_services = true;
  if (f.types.length) args.types = f.types;
  if (f.leaving) args.availability = ['leaving_soon'];
  const [result, cat, alerts] = await Promise.all([f.watchlist && !args.title_ids.length ? {results: [], total: 0, as_of: null, region: account.region} : call(T.offers, args),
    catalog(), part(call(T.alerts, {status: 'active'}).then(x => x.alerts), [], 'your alerts')]);
  const waiting = new Set(alerts.filter(a => a.kind === 'available_on_my_services').map(a => a.title_id));
  const pos = new Map(wl.items.map(x => [x.title_id, x.position]));
  const rows = result.results.filter(x => x.offers.length || !(f.leaving || f.types.length)).sort((a, b) => f.watchlist ? pos.get(a.title_id) - pos.get(b.title_id) : 0);
  const leaving = rows.filter(x => x.my_subscriptions?.status === 'leaving_soon'), rest = rows.filter(x => !leaving.includes(x));
  const shownN = ui.watchShown || 50;
  const toggle = (k, v) => { ui.watchShown = 50; ui.watch = {...f, [k]: v}; redraw(); };
  const typeChip = (type, text) => el('button', {type: 'button', class: 'chip', 'aria-pressed': String(f.types.includes(type)), 'data-filter': type,
    onclick: () => toggle('types', f.types.includes(type) ? f.types.filter(x => x !== type) : [...f.types, type])}, text);
  const q = el('input', {type: 'search', name: 'q', value: query, maxlength: String(SEARCH_MAX), placeholder: 'Title', 'aria-label': 'Search where to watch'});
  // JustWatch: when a title does not stream on the person's services, say so and offer to tell them when it does.
  const notify = x => {
    if (['available', 'leaving_soon'].includes(x.my_subscriptions?.status)) return null;
    if (waiting.has(x.title_id)) return el('div', {class: 'notify', 'data-notify': 'set'}, el('p', {}, '🔔 Kinodex will tell you when ' + x.name + ' is included with one of your services.'));
    const box = errorBox();
    return el('div', {class: 'notify', 'data-notify': 'offer'},
      el('p', {}, el('strong', {}, x.name + ' is not streaming on your services in ' + account.region + '.')),
      el('p', {class: 'muted'}, 'Let Kinodex tell you when you can watch it there.'),
      can(T.createAlert) ? button('🔔 Notify me', {class: 'btn primary', 'data-action': 'notify'}, () => write(T.createAlert, {kind: 'available_on_my_services', title_id: x.title_id},
        {box, done: DONE.notify})) : null, box);
  };
  const resultEl = x => {
    const year = cat.get(x.title_id)?.year;
    const groups = [['subscription', 'Stream'], ['free_with_ads', 'Free'], ['rent', 'Rent'], ['buy', 'Buy']].map(([k, text]) => [k, text, sortOffers(x.offers.filter(o => o.type === k))]).filter(([, , xs]) => xs.length);
    return el('article', {class: 'result', 'data-title-id': x.title_id, 'data-my-status': x.my_subscriptions?.status || 'none'},
      link(['title', x.title_id], {'aria-label': x.name}, poster(x, 'md')),
      el('div', {class: 'result-body'},
        el('h3', {}, link(['title', x.title_id], {}, x.name), ' ', el('small', {class: 'muted'}, (year ? '(' + year + ') · ' : '') + (x.kind === 'series' ? 'TV Series' : 'Film'))),
        el('p', {class: 'meta-line'}, statusTag(x.my_subscriptions), staysNote(x)),
        groups.length ? [el('span', {class: 'kicker'}, 'Watch now'), el('div', {class: 'watch-row'}, ...groups.map(([k, text, xs]) => el('div', {class: 'wgroup', 'data-group': k},
          el('div', {class: 'wgroup-head'}, text), el('div', {class: 'wtiles'}, ...xs.map(offerTile)))))] : null,
        notify(x)));
  };
  paint(r,
    el('h2', {class: 'title-l'}, query ? 'Search results for: ' + query : 'Where to watch'),
    pageNote(notes),
    el('p', {class: 'muted', 'data-as-of': result.as_of || ''}, 'Streaming, rental and purchase offers in ' + account.region + (result.as_of ? ' · as of ' + when(result.as_of) : '') + '. Your services: ' + (account.service_ids.map(serviceName).join(', ') || 'none') + '.'),
    el('form', {class: 'inline-search', role: 'search', onsubmit: e => { e.preventDefault(); ui.watchShown = 50; const h = hashOf('watch', q.value.trim()); if (location.hash === h) refresh(); else location.hash = h; }}, q,
      el('button', {type: 'submit', class: 'primary'}, 'Search')),
    el('div', {class: 'chips', 'aria-label': 'Filters'},
      el('button', {type: 'button', class: 'chip', 'aria-pressed': String(f.mine), 'data-filter': 'mine', onclick: () => toggle('mine', !f.mine)}, 'My services'),
      el('button', {type: 'button', class: 'chip', 'aria-pressed': String(f.watchlist), 'data-filter': 'watchlist', onclick: () => toggle('watchlist', !f.watchlist)}, 'My watchlist'),
      el('button', {type: 'button', class: 'chip', 'aria-pressed': String(f.leaving), 'data-filter': 'leaving', onclick: () => toggle('leaving', !f.leaving)}, 'Leaving soon'),
      typeChip('subscription', 'Stream'), typeChip('free_with_ads', 'Free'), typeChip('rent', 'Rent'), typeChip('buy', 'Buy')),
    el('p', {class: 'muted', 'data-count': rows.length}, plural(rows.length, 'title') + (f.watchlist ? ', in your watchlist order' : '')),
    !rows.length ? empty('No offers found', 'Try other words or turn a filter off.') : null,
    leaving.length ? el('section', {class: 'section', 'data-leaving-group': ''}, head('Leaving your services within 7 days'), el('div', {class: 'card'}, ...leaving.map(resultEl))) : null,
    rest.length ? el('section', {class: 'section', 'data-other-group': ''}, leaving.length ? head(f.watchlist ? 'Also on your watchlist' : 'Other titles') : null, el('div', {class: 'card'}, ...rest.slice(0, shownN).map(resultEl)),
      rest.length > shownN ? el('p', {class: 'meta-line'}, el('span', {class: 'muted', 'data-shown': shownN}, 'Showing ' + shownN + ' of ' + rest.length),
        el('button', {type: 'button', class: 'btn', 'data-action': 'show-more', onclick: () => { ui.watchShown = shownN + 50; redraw(); }}, 'Show ' + Math.min(50, rest.length - shownN) + ' more')) : null) : null,
    result.total > result.results.length ? el('p', {class: 'muted', 'data-capped': ''}, 'Only the first ' + result.results.length + ' of ' + result.total + ' matching titles are listed. Narrow the search to see the rest.') : null);
}

// ---------- The list and watchlist editors after a save refused because something changed elsewhere (2026-12-27) ----------
// Both hold {base, lv, items, original}: the versions and the record they were opened with, and the titles as the person
// has them. rebase() reads the record again and compares it with `original`. What did not change elsewhere keeps the
// person's changes; a name, description or visibility changed elsewhere shows the saved value, with the edit forms' note.
// Titles changed elsewhere are shown if the person had not touched theirs; if both changed, the person's stay and `saved`
// holds the others until the person chooses (titlesChoice), and nothing is saved before that. It answers as refresh()
// does, or 'clash' (a choice is waiting) or 'kept-unread' (the record could not be read: nothing moved).
const idsOf = xs => xs.map(x => x.title_id).join();
const titlesOf = xs => xs.map(x => ({title_id: x.title_id, name: x.name}));
const clashes = s => !!s.saved && idsOf(s.saved) !== idsOf(s.items);
async function rebase(s, read, close) {
  const before = {changed: [], saved: null, added: '', removed: '', ...s};
  let now;
  try { now = await read(); }
  catch (error) { if (error.code !== 'not_found') return 'kept-unread'; close(); return refresh({keepStatus: true}); }
  const saved = merge(s, now);
  // Another page opened meanwhile: the editor, if it is opened again, is drawn from what it now holds.
  if (location.hash !== writeHash) return 'drawn';
  const outcome = await refresh({local: true});
  if (outcome === 'kept') { Object.assign(s, before); return 'kept-unread'; }
  return outcome === 'drawn' && saved ? 'clash' : outcome;
}
// The titles `xs` with `x` moved by `by` places. The editors' controls act on their title, not on a place in the list, so a
// second press that comes before the list is drawn again cannot reach another title, nor add one twice.
function moved(xs, x, by) {
  const from = xs.findIndex(y => y.title_id === x.title_id), out = xs.filter(y => y.title_id !== x.title_id);
  if (from >= 0) out.splice(Math.max(0, from + by), 0, xs[from]);
  return out;
}
// Takes the record as now read (`now`) into what the editor holds; answers the saved titles if a choice is needed.
function merge(s, now) {
  // What this page itself saved, its answer lost, is no change from elsewhere.
  for (const p of [...unsaid, ...pending.values()]) if (p.slot && editorIn(p.slot) === s && p.held && s.original) {
    const held = JSON.parse(p.held);
    if (idsOf(held.items) === idsOf(now.original.items) && ['name', 'visibility', 'description'].every(k => (held[k] ?? '') === (now.original[k] ?? ''))) s.original = held;
  }
  const was = s.original, changed = [];
  for (const [k, text] of [['name', 'Name'], ['visibility', 'Who can see it'], ['description', 'Description']]) if (now.original[k] !== was[k]) { s[k] = now[k]; changed.push(text); }
  let saved = null;
  if (idsOf(now.items) !== idsOf(was.items) && idsOf(now.items) !== idsOf(s.items)) {
    if (idsOf(s.items) === idsOf(was.items)) { s.items = now.items; changed.push('Titles'); }
    else {
      const names = (xs, ys) => xs.filter(x => !ys.some(y => y.title_id === x.title_id)).map(x => x.name).join(', ');
      saved = now.items; s.added = names(now.items, was.items); s.removed = names(was.items, now.items);
    }
  }
  Object.assign(s, {base: now.base, lv: now.lv, original: now.original, changed, saved});
  return saved;
}
// Whether the person has changed anything in an editor, what it holds (`state`, for a write), and its re-read for a write that
// was refused, or that went through before later changes (`sent`: what it saved is then the record they are compared with).
const sentBefore = s => { const p = lastSent(x => x.slot && x.held && editorIn(x.slot) === s); return !!p && p.held !== stateOf(s); };
const editorTyped = s => sentBefore(s) || (s.original ? ['name', 'visibility', 'description'].some(k => (s[k] ?? '').trim() !== (s.original[k] ?? '')) || idsOf(s.items) !== idsOf(s.original.items)
  : !!(s.name || s.description || s.visibility !== 'private' || s.items.length));
const stateOf = s => s && JSON.stringify({name: s.name?.trim(), visibility: s.visibility, description: s.description?.trim(), items: s.items});
// An editor's place, as a write names it (`slot`): 'order' for the watchlist, else the list's ID, or 'new'. `editors`: how the
// one last drawn there reads its record again.
const editorIn = slot => slot === 'order' ? ui.order : ui.edits.get(slot);
const closeEditor = slot => { if (slot === 'order') ui.order = null; else ui.edits.delete(slot); };
const editors = new Map();
const reread = (slot, s, read) => { const again = () => rebase(s, read, () => closeEditor(slot)); editors.set(slot, again); return again; };
function titlesChoice(s) {
  // Settled by hand (moved into the saved order): the line that asked for the choice goes with it.
  if (!clashes(s)) { if (status.textContent === CLASH) sayState('none', ''); return null; }
  const choose = (items, line) => async () => { const here = csrf; Object.assign(s, {items, saved: null}); await refresh({local: true}); if (csrf === here) say(line); };
  return el('div', {class: 'banner warn', role: 'note', 'data-titles-choice': ''}, el('div', {},
    el('p', {}, 'The titles or their order changed elsewhere since you opened this. ' + (s.added ? 'Added elsewhere: ' + s.added + '. ' : '') + (s.removed ? 'Removed elsewhere: ' + s.removed + '. ' : '')
      + 'Your own are still shown. If you keep yours, Save replaces the saved ones with them; if you use the saved ones, your changes to the titles are dropped.'),
    el('div', {class: 'form-actions'},
      el('button', {type: 'button', 'data-action': 'keep-mine', onclick: choose(s.items, 'Your titles and their order are kept. Nothing is saved until you save.')}, 'Keep mine'),
      el('button', {type: 'button', 'data-action': 'use-saved', onclick: choose(s.saved, 'The saved titles and their order are shown now.')}, 'Use the saved ones'))));
}
const choiceFirst = box => { box.textContent = 'Choose which titles to keep first: yours or the saved ones.'; box.dataset.code = 'titles_choice'; ownMessage(box); return null; };
// ---------- Watchlist: a poster grid, and an ordered editor saved once ----------
// A filter and sort bar over a grid: the choices are page state, not records; changing one re-reads the page.
function filterBar(state, controls, extra) {
  return el('div', {class: 'lb-bar', 'aria-label': 'Filter and sort'}, extra || null, ...controls.map(([name, text, options]) => {
    const s = select(name, options, state[name] || '');
    s.addEventListener('change', () => { state[name] = s.value; redraw(); });
    return el('label', {}, text, s);
  }));
}
const decadeOf = x => Math.floor(x.year / 10) * 10;
const decadeOptions = items => [['', 'Any'], ...[...new Set(items.map(decadeOf))].sort((a, b) => b - a).map(d => [String(d), d + 's'])];
function arrange(items, f, status) {
  const shown = items.filter(x => (!f.kind || x.kind === f.kind) && (!f.decade || decadeOf(x) === Number(f.decade))
    && (!f.service || (f.service === 'mine' ? ['available', 'leaving_soon'].includes(status.get(x.title_id)) : status.get(x.title_id) === f.service)));
  if (f.sort === 'name') return [...shown].sort((a, b) => a.name.localeCompare(b.name));
  if (f.sort === 'year') return [...shown].sort((a, b) => b.year - a.year || a.position - b.position);
  return shown;
}
// ---------- Watchlist: the count, filters and sort above a poster grid; actions and help at the side (Letterboxd) ----------
async function showWatchlist(r) {
  if (r.args[0] === 'edit') return showWatchlistEdit(r);
  const wl = await call(T.watchlist), f = ui.watchlistView || (ui.watchlistView = {});
  const on = wl.items.length ? (await part(call(T.offers, {title_ids: wl.items.map(x => x.title_id), on_my_services: true}), {results: []}, 'where your watchlist streams')).results : [];
  const status = new Map(on.map(x => [x.title_id, x.my_subscriptions?.status]));
  const shown = arrange(wl.items, f, status);
  const words = el('input', {type: 'search', name: 'add_title', maxlength: String(SEARCH_MAX), placeholder: 'Search title…', 'aria-label': 'Search for a title to add'});
  // As on Letterboxd's own watchlist: one centred column, the filters over the poster grid, no side panel.
  paint(r, el('div', {class: 'lb-narrow'}, memberBar(), el('h2', {class: 'title-l'}, 'Watchlist'), readOnlyNote(),
    el('div', {class: 'lb-head-row'},
      el('p', {class: 'meta-line lb-head'}, el('span', {'data-count': wl.items.length}, 'You want to see ' + plural(wl.items.length, 'title'))),
      el('div', {class: 'side-actions'},
        can(T.saveWatchlist) && wl.items.length ? link(['watchlist', 'edit'], {'data-action': 'edit-order'}, 'Edit order') : null,
        link(['watch'], {}, wl.items.length ? 'Where to watch them' : 'Where to watch'))),
    filterBar(f, [['kind', 'Type', [['', 'Any'], ['film', 'Films'], ['series', 'Series']]], ['decade', 'Decade', decadeOptions(wl.items)],
      ['service', 'Service', [['', 'Any'], ['mine', 'On my services'], ['leaving_soon', 'Leaving soon'], ['upcoming', 'Coming soon']]],
      ['sort', 'Sort by', [['', 'Your order'], ['name', 'Title'], ['year', 'Release year']]]]),
    !wl.items.length ? el('div', {class: 'empty-box', 'data-empty': ''}, 'No titles yet')
      : shown.length ? el('ul', {class: 'poster-grid', 'data-watchlist': ''}, ...shown.map(x => el('li', {'data-title-id': x.title_id},
        link(['title', x.title_id], {}, poster(x, 'md'), el('small', {}, x.name)))))
      : el('div', {class: 'empty-box', 'data-empty': ''}, 'No titles match these filters'),
    el('p', {class: 'muted section', 'data-watchlist-version': wl.watchlist_version}, 'Updated ' + when(wl.updated_at) + '.'),
    el('section', {class: 'lb-after', 'aria-label': 'Add to the watchlist'},
      el('h4', {class: 'side-head'}, 'How to add'),
      el('p', {class: 'muted'}, 'Add titles you want to see with “+ Add to watchlist” on a title page. They stay in your own order: Edit order moves them, and Where to watch shows which ones your services carry and which are leaving.'),
      el('h4', {class: 'side-head'}, 'Add a title'),
      // A search like the header's: the address changes, and the Titles page reads and says "Up to date." when drawn.
      el('form', {class: 'lb-search', onsubmit: e => { e.preventDefault(); const w = words.value.trim(); if (!w) return; ui.titles = {}; const h = hashOf('titles', w); if (location.hash === h) refresh(); else location.hash = h; }}, words))));
}
async function showWatchlistEdit(r) {
  if (!can(T.saveWatchlist)) return readOnlyPage(r, 'Edit watchlist order', ['watchlist']);
  const read = async () => { const wl = await call(T.watchlist), items = titlesOf(wl.items); return {base: wl.version, lv: wl.watchlist_version, items, original: {items}}; };
  // Opened again with an order not saved yet: it is kept, on the watchlist as it is now.
  if (ui.order && r.arriving) { merge(ui.order, await read()); ui.order.resumed = r.resumed = true; }
  if (!ui.order) ui.order = await read();
  const o = ui.order, box = errorBox(), editor = reread('order', o, read);
  // Moving or removing a title redraws the editor from what it holds; nothing is read or saved until "Save order".
  const move = (x, to) => { o.items = moved(o.items, x, to); refresh({local: true}); };
  const changed = idsOf(o.items) !== idsOf(o.original.items);
  paint(r, crumbs({text: 'Watchlist', path: ['watchlist']}, {text: 'Edit order'}),
    el('h2', {class: 'title-l'}, 'Edit watchlist order'),
    el('p', {class: 'muted'}, 'Move titles up or down, then save once.'),
    o.resumed ? draftNote(() => { ui.order = null; refresh(); }) : null,
    o.changed?.length ? el('div', {class: 'banner warn', role: 'note', 'data-changed-elsewhere': o.changed.join('|')}, el('p', {}, 'The watchlist changed elsewhere since you opened this. It now shows the saved titles.')) : null,
    el('ol', {class: 'card reorder', 'data-reorder': ''}, ...o.items.map((x, i) => el('li', {'data-title-id': x.title_id},
      el('span', {class: 'n'}, i + 1), poster(x, 'xs'), el('span', {}, x.name),
      el('span', {class: 'mini'},
        el('button', {type: 'button', 'data-action': 'top', disabled: i === 0, 'aria-label': 'Move ' + x.name + ' to the top', onclick: () => move(x, -Infinity)}, '⤒ Top'),
        el('button', {type: 'button', 'data-action': 'up', disabled: i === 0, 'aria-label': 'Move ' + x.name + ' up', onclick: () => move(x, -1)}, '↑'),
        el('button', {type: 'button', 'data-action': 'down', disabled: i === o.items.length - 1, 'aria-label': 'Move ' + x.name + ' down', onclick: () => move(x, 1)}, '↓'),
        el('button', {type: 'button', 'data-action': 'remove', 'aria-label': 'Remove ' + x.name, onclick: () => { o.items = o.items.filter(y => y.title_id !== x.title_id); refresh({local: true}); }}, 'Remove'))))),
    titlesChoice(o),
    el('div', {class: 'form-actions'},
      button('Save order', {class: 'primary', 'data-action': 'save-order', ...(changed ? {} : {disabled: true, 'data-off': ''})}, () => clashes(o) ? choiceFirst(box) :
        write(T.saveWatchlist, {title_ids: o.items.map(x => x.title_id), expected_watchlist_version: o.lv}, {box, version: o.base, slot: 'order', editor,
          then: async () => { ui.order = null; await navigate(['watchlist']); }, done: DONE.order})),
      el('button', {type: 'button', 'data-action': 'discard', onclick: () => { ui.order = null; location.hash = hashOf('watchlist'); }}, 'Discard changes')), box);
}

// ---------- Diary: watch entries grouped by month ----------
async function showDiary(r) {
  const [all, cat] = await Promise.all([call(T.diary, {limit: 500, ...(ui.diaryWith ? {with_person: ui.diaryWith} : {})}), catalog()]);
  const years = [...new Set(all.entries.map(e => e.watched_on.slice(0, 4)))];
  // A year from the address that the diary does not have shows its latest year, with a note.
  const year = years.includes(r.args[0]) ? r.args[0] : years[0];
  const notes = r.args[0] !== undefined && year !== r.args[0] ? ['Your diary has no entries in “' + echo(r.args[0]) + '”' + (year ? ', so this is ' + year + '.' : '.')] : [];
  const entries = all.entries.filter(e => e.watched_on.startsWith(year || ''));
  const withPick = select('with', [['', 'Everyone'], ...people.filter(p => !p.owner).map(p => [p.person_id, 'With ' + p.name])], ui.diaryWith || '');
  withPick.addEventListener('change', () => { ui.diaryWith = withPick.value || null; redraw(); });
  let month = '';
  const rows = entries.map(e => {
    const m = e.watched_on.slice(0, 7), first = m !== month; month = m;
    const t = cat.get(e.title_id);
    return el('tr', {class: first ? 'month-start' : '', 'data-entry-id': e.entry_id, 'data-month': m},
      el('td', {class: 'c-month'}, first ? el('span', {class: 'cal-chip'}, el('b', {}, MONTHS[+m.slice(5) - 1].toUpperCase()), el('small', {}, m.slice(0, 4))) : null),
      el('td', {class: 'c-day'}, el('span', {class: 'daynum', title: day(e.watched_on)}, String(+e.watched_on.slice(8)))),
      el('td', {class: 't'}, el('div', {class: 't-in'}, link(['title', e.title_id], {'aria-label': e.title_name}, poster({title_id: e.title_id, name: e.title_name}, 'xs')),
        el('span', {}, link(['entry', e.entry_id], {}, e.title_name), ...e.episodes.map(x => el('span', {class: 'ep-chip'}, epCode(x)))))),
      el('td', {class: 'c-year muted'}, t ? String(t.year) : ''),
      el('td', {class: 'c-rating'}, stars(e.rating)),
      el('td', {class: 'c-with with'}, e.watched_with.length ? 'with ' + e.watched_with.map(personName).join(', ') : ''),
      el('td', {class: 'c-rw'}, e.rewatch ? el('span', {class: 'icon on', title: 'Rewatch', 'aria-label': 'Rewatch', 'data-rewatch': ''}, '↻') : ''),
      el('td', {class: 'c-rev'}, e.review ? link(['entry', e.entry_id], {class: 'icon on', title: e.review.contains_spoilers ? 'Review (contains spoilers)' : 'Review', 'aria-label': 'Review', 'data-review': ''}, '≡') : ''),
      el('td', {class: 'c-edit'}, can(T.updateEntry) ? link(['entry', e.entry_id, 'edit'], {class: 'icon', title: 'Edit', 'aria-label': 'Edit ' + e.title_name}, '✎') : ''));
  });
  paint(r, memberBar(), el('h2', {class: 'title-l'}, 'Diary'), pageNote(notes),
    el('p', {class: 'muted'}, 'Everything you have logged, most recently watched first.'),
    el('div', {class: 'year-tabs'}, ...years.map(y => link(['diary', y], {class: 'chip', 'aria-current': y === year ? 'page' : false}, y)), withPick),
    readOnlyNote(),
    entries.length ? [el('p', {class: 'muted', 'data-count': entries.length}, plural(entries.length, 'entry', 'entries') + ' in ' + year),
      el('table', {class: 'diary', 'data-diary': ''}, el('thead', {}, el('tr', {}, ...['Month', 'Day', 'Title', 'Released', 'Rating', 'With', 'Rewatch', 'Review', ''].map(h => el('th', {}, h)))), el('tbody', {}, ...rows))]
      : empty('No diary entries yet', 'Log a film or an episode from its title page and it appears here.'));
}
async function entryById(id) {
  const e = (await call(T.diary, {limit: 500})).entries.find(x => x.entry_id === id);
  if (!e) throw Object.assign(Error(MESSAGES.not_found), {code: 'not_found', detail: 'Diary entry ' + id + ' does not exist in Kinodex.'});
  return e;
}
async function showEntry(r) {
  if (r.args[1] === 'edit') return showLogForm(r, {entryId: r.args[0]});
  const e = await own(entryById(r.args[0]));
  r.title = 'Diary entry: ' + e.title_name;
  // When the review was posted comes from reviews.list, as on the title page and Reviews: an edit that leaves the review
  // as it was (a new rating) does not move it. If that read is refused, the review shows without a time.
  const [{title: t}, posted] = await Promise.all([call(T.title, {title_id: e.title_id, hide_spoilers: true}), e.review
    ? part(call(T.reviews, {source: 'mine', title_id: e.title_id, limit: 200, hide_spoilers: true}).then(x => x.reviews.find(y => y.review_id === e.entry_id)?.posted_at ?? null), null, 'when the review was posted') : null]);
  const ed = t.editions.find(x => x.edition_id === e.edition_id);
  const rv = e.review && {review_id: e.entry_id, source: 'mine', rating: e.rating, contains_spoilers: e.review.contains_spoilers, text: e.review.text, visibility: e.review.visibility, posted_at: posted, title_id: e.title_id, title_name: e.title_name};
  const del = async () => {
    const what = [e.rating != null ? 'its rating (' + starText(e.rating) + ')' : null, e.review ? 'its review' : null].filter(Boolean);
    if (!(await confirmDialog({title: 'Delete this diary entry?', text: e.title_name + ', watched ' + day(e.watched_on) + '. ' + (what.length ? 'It is deleted with ' + what.join(' and ') + '.' : 'It has no rating or review.'), ok: 'Delete'})))
      return say('Nothing was deleted.');
    write(T.deleteEntry, {id: e.entry_id}, {go: ['diary', e.watched_on.slice(0, 4)], done: DONE.deleted});
  };
  paint(r, crumbs({text: 'Diary', path: ['diary', e.watched_on.slice(0, 4)]}, {text: e.title_name}),
    el('div', {class: 'entry', 'data-entry-id': e.entry_id},
      link(['title', e.title_id], {'aria-label': e.title_name}, poster(t, 'lg')),
      el('div', {},
        el('small', {class: 'muted'}, 'Diary entry'),
        el('h2', {class: 'title-l'}, link(['title', e.title_id], {}, e.title_name), ' ', el('small', {class: 'muted'}, yearOf(t))),
        el('p', {class: 'meta-line'}, stars(e.rating), e.rewatch ? badge('↻ Rewatch', 'info') : null),
        el('dl', {class: 'kv section'},
          el('dt', {}, 'Watched'), el('dd', {}, dateEl(e.watched_on)),
          e.episodes.length ? el('dt', {}, 'Episodes') : null, e.episodes.length ? el('dd', {}, e.episodes.map(x => epCode(x) + ' ' + (t.episodes.find(y => y.episode_id === x.episode_id)?.name || '')).join(', ')) : null,
          el('dt', {}, 'Version'), el('dd', {}, ed ? ed.label + ' · ' + runtime(ed.runtime_minutes) : 'Not recorded'),
          el('dt', {}, 'With'), el('dd', {}, e.watched_with.map(personName).join(', ') || 'On your own'),
          el('dt', {}, 'Logged'), el('dd', {}, timeEl(e.logged_at), e.updated_at !== e.logged_at ? [' · edited ', timeEl(e.updated_at)] : null)),
        rv ? el('div', {class: 'section'}, reviewEl(rv, {entry: e})) : el('p', {class: 'muted section'}, 'No review.'),
        el('div', {class: 'form-actions section'},
          can(T.updateEntry) ? link(['entry', e.entry_id, 'edit'], {class: 'btn', 'data-action': 'edit-entry'}, 'Edit') : null,
          can(T.deleteEntry) ? button('Delete', {class: 'btn danger', 'data-action': 'delete-entry', ...opens}, del) : null))));
}

// ---------- Log a watch, or edit an entry ----------
async function showLogForm(r, {titleId, episodeId, entryId}) {
  if (!can(entryId ? T.updateEntry : T.log)) return readOnlyPage(r, entryId ? 'Edit diary entry' : 'Log a watch', entryId ? ['entry', entryId] : ['title', titleId]);
  const entry = entryId ? await own(entryById(entryId)) : null;
  const id = entry ? entry.title_id : titleId;
  const [{title: t}, history, fo] = await Promise.all([own(call(T.title, {title_id: id, hide_spoilers: true})), part(call(T.diary, {title_id: id, limit: 100}).then(x => x.entries), [], 'when you logged it before'),
    part(call(T.forTitle, {title_id: id, region: account.region}), {as_of: null}, 'today\'s date')]);
  r.title = (entry ? 'Edit diary entry: ' : 'Log a watch: ') + t.name;
  const box = errorBox(), before = history.filter(e => e.entry_id !== entryId);
  const today = parts(fo.as_of)?.date || '';
  // A watch date the tools accept: not after today, and not before the title's first release.
  const firstRelease = t.releases.map(x => x.date).sort()[0];
  const date = el('input', {type: 'date', name: 'watched_on', value: entry ? entry.watched_on : today, ...(today ? {max: today} : {}), ...(firstRelease ? {min: firstRelease} : {})});
  const rewatch = el('input', {type: 'checkbox', name: 'rewatch', checked: entry ? entry.rewatch : before.length > 0 && t.kind === 'film'});
  const edition = t.editions.length > 1 || entry?.edition_id ? select('edition_id', [['', 'Not recorded'], ...t.editions.map(e => [e.edition_id, e.label + ' · ' + runtime(e.runtime_minutes)])], entry ? entry.edition_id || '' : '') : null;
  const withBoxes = people.filter(p => !p.owner).map(p => el('input', {type: 'checkbox', name: 'with', value: p.person_id, checked: entry ? entry.watched_with.includes(p.person_id) : false}));
  const rating = select('rating', RATINGS, entry?.rating != null ? String(entry.rating) : '');
  const text = el('textarea', {name: 'review', rows: 5, maxlength: 5000, placeholder: 'Add a review…'}); text.value = entry?.review?.text || '';
  const spoilers = el('input', {type: 'checkbox', name: 'contains_spoilers', checked: entry?.review?.contains_spoilers || false});
  const visibility = select('visibility', [['private', 'Private'], ['friends', 'Friends'], ['public', 'Public']], entry?.review?.visibility || 'private');
  const epBoxes = t.kind === 'series' && !entry ? t.episodes.map(e => el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'episode', value: e.episode_id, checked: e.episode_id === episodeId}), epCode(e) + ' ∙ ' + e.name)) : [];
  const notes = !entry && episodeId && !t.episodes?.some(e => e.episode_id === episodeId) ? [t.kind === 'series' ? t.name + ' has no such episode, so none is ticked: choose the ones you watched.' : t.name + ' is a film, so it has no episodes.'] : [];
  const submit = e => {
    e.preventDefault();
    if (missing(e.currentTarget, box)) return;
    // A day before the title came out gets the form's own message; a day after today is Kinodex's to refuse (it names today).
    if (date.min && date.value < date.min) { box.textContent = 'A watch date cannot be before ' + t.name + ' came out, on ' + day(date.min) + '.'; box.dataset.code = 'required'; date.focus(); return; }
    // A series is logged by its episodes: at least one, and at most the 50 diary.log takes at once.
    const eps = epBoxes.map(x => x.querySelector('input')), ticked = eps.filter(x => x.checked).length;
    if (!entry && t.kind === 'series' && (!ticked || ticked > 50)) {
      box.textContent = !eps.length ? t.name + ' has no episodes listed yet, so there is nothing to log.' : ticked ? 'One log takes at most 50 episodes, and ' + ticked + ' are ticked. Log the rest in another.' : 'Choose at least one episode you watched, under Episodes.';
      box.dataset.code = 'required'; (eps.find(x => x.checked) || eps[0] || date).focus(); return;
    }
    const withIds = withBoxes.filter(x => x.checked).map(x => x.value);
    const review = text.value.trim() ? {text: text.value.trim(), contains_spoilers: spoilers.checked, visibility: visibility.value} : null;
    const r = rating.value === '' ? null : Number(rating.value);
    if (!entry) {
      const args = {title_id: id, watched_on: date.value, rewatch: rewatch.checked, watched_with: withIds};
      if (edition?.value) args.edition_id = edition.value;
      if (t.kind === 'series') args.episode_ids = eps.filter(x => x.checked).map(x => x.value);
      if (r != null) args.rating = r;
      if (review) args.review = review;
      write(T.log, args, {box, then: () => navigate(['title', id]), done: DONE.log});
    } else {
      const patch = {};
      if (date.value !== entry.watched_on) patch.watched_on = date.value;
      if (rewatch.checked !== entry.rewatch) patch.rewatch = rewatch.checked;
      if (withIds.slice().sort().join() !== entry.watched_with.slice().sort().join()) patch.watched_with = withIds;
      if (edition && (edition.value || null) !== (entry.edition_id || null)) patch.edition_id = edition.value || null;
      if (r !== entry.rating) patch.rating = r;
      if (JSON.stringify(review) !== JSON.stringify(entry.review)) patch.review = review;
      if (!Object.keys(patch).length) { noChange(box, e.currentTarget); return; }
      write(T.updateEntry, {id: entry.entry_id, patch}, {box, then: () => navigate(['entry', entry.entry_id]), done: 'Diary entry saved.'});
    }
  };
  // Letterboxd's "I watched…" dialog, as a page: watched-on date and rewatch, then the review, then who it was
  // watched with (where Letterboxd has tags), the rating, and Save. Kinodex keeps no tags or likes.
  const back = entry ? ['entry', entry.entry_id] : ['title', id];
  paint(r, crumbs(entry ? {text: 'Diary', path: ['diary', entry.watched_on.slice(0, 4)]} : {text: t.name, path: ['title', id]}, {text: entry ? 'Edit entry' : 'Log a watch'}), pageNote(notes),
    recorded(entry, el('form', {class: 'log-dialog', novalidate: '', 'aria-label': entry ? 'Edit diary entry' : 'Log a watch', 'data-log-form': id, ...(entry ? {'data-edit-record': ''} : {}), onsubmit: submit},
      el('div', {class: 'log-head'}, el('h2', {}, entry ? 'Edit diary entry' : 'I watched…'), link(back, {class: 'log-close', 'aria-label': 'Close without saving'}, '×')),
      el('div', {class: 'log-body'}, poster(t, 'lg'),
        el('div', {class: 'log-main'},
          el('h3', {}, t.name, ' ', el('small', {class: 'muted'}, yearOf(t))),
          before.length ? el('p', {class: 'muted', 'data-logged-before': before.length}, 'You logged it before: ' + before.slice(0, 3).map(x => day(x.watched_on, {dow: false}) + (x.episodes.length ? ' (' + x.episodes.map(epCode).join(', ') + ')' : '')).join('; ') + (before.length > 3 ? '…' : '') + '.') : null,
          el('div', {class: 'log-row'}, needed('Watched on', date, 'Enter the day you watched it.'), el('label', {class: 'check'}, rewatch, 'I’ve watched this before'), edition ? field('Version', edition) : null),
          epBoxes.length ? el('div', {class: 'field full', 'data-episode-pick': ''}, el('span', {}, 'Episodes'), el('div', {class: 'check-row'}, ...epBoxes)) : null,
          field('Review', text, {class: 'field full'}),
          el('div', {class: 'log-row'}, el('label', {class: 'check'}, spoilers, 'Contains spoilers'), field('Who can see the review', visibility)),
          el('div', {class: 'log-row'},
            withBoxes.length ? el('div', {class: 'field'}, el('span', {}, 'Watched with'), el('div', {class: 'check-row'}, ...withBoxes.map((b, i) => el('label', {class: 'check'}, b, people.filter(p => !p.owner)[i].name)))) : null,
            field('Rating', rating)))),
      el('div', {class: 'log-foot'}, box, link(back, {class: 'btn'}, 'Cancel'),
        el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': entry ? 'save-entry' : 'save-log'}, 'Save')))));
}

// ---------- Reviews ----------
async function showReviews(r) {
  const source = ['mine', 'public', 'all'].includes(r.args[0]) ? r.args[0] : 'all';
  const notes = r.args[0] !== undefined && source !== r.args[0] ? ['There is no “' + echo(r.args[0]) + '” list of reviews, so these are all of them.'] : [];
  const pages = (ui.reviewPages ||= {})[source] || 1;
  const [first, ...more] = await Promise.all(Array.from({length: pages}, (_, i) => readReviews({source, limit: 50, offset: 50 * i})));
  const reviews = [first, ...more].flat(), total = first.total;
  const [cat, diary, mineTotal] = await Promise.all([catalog(), source === 'public' ? [] : part(call(T.diary, {limit: 500}).then(x => x.entries), [], 'your diary'),
    source === 'mine' ? total : part(call(T.reviews, {source: 'mine', limit: 1, hide_spoilers: true}).then(x => x.total), 0, 'the count of your reviews')]);
  const entries = new Map(diary.map(e => [e.entry_id, e]));
  const spoilerN = reviews.filter(r => r.contains_spoilers).length;
  // Letterboxd's reviews page keeps the list left and the numbers about it in a column at the right.
  paint(r, el('h2', {class: 'title-l'}, 'Reviews'), pageNote(notes),
    el('div', {class: 'lb-layout'},
      el('div', {},
        el('div', {class: 'chips'}, ...[['all', 'All'], ['mine', 'Yours'], ['public', 'From others']].map(([k, text]) => link(['reviews', k], {class: 'chip', 'aria-current': k === source ? 'page' : false, 'data-source': k}, text))),
        el('p', {class: 'muted'}, 'Newest first. Reviews marked as containing spoilers stay hidden until you choose to read them.'),
        reviews.length ? el('div', {class: 'card pad', 'data-review-list': ''}, ...reviews.map(rv => reviewEl(rv, {withPoster: true, catalogInfo: cat.get(rv.title_id), entry: entries.get(rv.review_id)}))) : empty('No reviews yet', 'Write a review when you log a watch.'),
        reviews.length ? el('p', {class: 'meta-line'}, el('span', {class: 'muted', 'data-shown': reviews.length}, 'Showing ' + reviews.length + ' of ' + total),
          reviews.length < total ? el('button', {type: 'button', class: 'btn', 'data-action': 'show-more', onclick: () => { ui.reviewPages[source] = pages + 1; redraw(); }}, 'Show ' + Math.min(50, total - reviews.length) + ' more') : null) : null),
      el('aside', {class: 'lb-side', 'aria-label': 'About these reviews'}, el('h4', {class: 'side-head'}, 'About these reviews'),
        el('div', {class: 'side-stat'}, el('span', {}, 'Reviews here'), el('strong', {'data-total': total}, String(total))),
        el('div', {class: 'side-stat'}, el('span', {}, 'Yours'), el('strong', {}, String(source === 'public' ? 0 : mineTotal))),
        el('div', {class: 'side-stat'}, el('span', {}, 'From others'), el('strong', {}, String(source === 'mine' ? 0 : total - (source === 'all' ? mineTotal : 0)))),
        el('div', {class: 'side-stat'}, el('span', {}, 'Behind a spoiler warning (shown)'), el('strong', {}, String(spoilerN))),
        ratingsCard(ratingSummary(reviews), total > reviews.length ? total : null))));
}

// ---------- Lists ----------
async function showLists(r) {
  // One read: lists.list carries each list's titles in order, so no list is opened one by one (round of 2026-12-18).
  const {lists} = await call(T.lists);
  const full = lists.map(l => ({...l, items: l.title_ids.map(title_id => ({title_id}))}));
  paint(r, memberBar(), el('h2', {class: 'title-l'}, 'Lists'),
    el('p', {class: 'meta-line'}, el('span', {class: 'muted'}, plural(lists.length, 'list')), can(T.createList) ? link(['list', 'new'], {class: 'btn primary', 'data-action': 'new-list'}, 'Start a new list') : null),
    readOnlyNote(),
    lists.length ? el('div', {class: 'section'}, ...full.map(l => link(['list', l.list_id], {class: 'card list-card', 'data-list-id': l.list_id},
      el('div', {class: 'stack', 'aria-hidden': 'true'}, ...l.items.slice(0, 5).map(x => poster(x, 'sm'))),
      el('div', {}, el('h3', {}, l.name), el('p', {class: 'meta-line'}, el('span', {}, plural(l.items.length, 'title')), el('span', {class: 'dot'}, '·'), badge(label(l.visibility))),
        l.description ? el('p', {class: 'muted'}, l.description) : null))))
      : empty('No lists yet', 'Start a list to collect titles in your own order.'));
}
async function showList(r) {
  const [id, mode] = r.args;
  if (id === 'new' || mode === 'edit') return showListEdit(r, id);
  const [{list: l}, {entries}] = await Promise.all([own(call(T.list, {list_id: id})), part(call(T.diary, {limit: 500}), {entries: []}, 'what you have watched of it')]);
  r.title = l.name;
  const f = ui.listView || (ui.listView = {}), seen = new Set(entries.map(e => e.title_id)), watched = l.items.filter(x => seen.has(x.title_id)).length;
  const shown = arrange(l.items, f, new Map());
  const del = async () => {
    if (!(await confirmDialog({title: 'Delete “' + l.name + '”?', text: 'The list and its order are deleted. The titles stay in Kinodex and on your watchlist and diary.', ok: 'Delete list'}))) return say('Nothing was deleted.');
    write(T.deleteList, {id}, {go: ['lists'], done: 'List “' + l.name + '” deleted.'});
  };
  // Letterboxd's list page: owner, then updated time with filters and sort, the name and description, a ranked grid;
  // actions and what the person has watched of it at the side.
  const VISIBILITY = {private: 'Only you can see this list.', friends: 'Your friends can see this list.', public: 'Anyone can see this list.'};
  paint(r, crumbs({text: 'Lists', path: ['lists']}, {text: l.name}), listBand(l),
    el('div', {class: 'lb-layout'},
      el('div', {},
        el('p', {class: 'meta-line lb-owner'}, el('span', {class: 'by'}, avatar(ownerName()), 'List by ', el('strong', {}, people.find(p => p.owner)?.name || 'you')), el('span', {class: 'dot'}, '·'), badge(label(l.visibility))),
        filterBar(f, [['kind', 'Type', [['', 'Any'], ['film', 'Films'], ['series', 'Series']]], ['decade', 'Decade', decadeOptions(l.items)],
          ['sort', 'Sort by', [['', 'List order'], ['name', 'Title'], ['year', 'Release year']]]],
          el('small', {class: 'muted lb-updated', 'data-list-version': l.list_version}, 'Updated ' + when(l.updated_at))),
        el('h2', {class: 'title-l'}, l.name),
        l.description ? el('p', {class: 'prose'}, l.description) : null,
        !l.items.length ? empty('This list is empty', 'Edit the list to add titles.')
          : shown.length ? el('ol', {class: 'ranked lb section', 'data-list-items': ''}, ...shown.map(x => el('li', {'data-title-id': x.title_id}, el('span', {class: 'rank'}, x.position),
            link(['title', x.title_id], {'aria-label': x.name}, poster(x, 'md'), el('small', {}, x.name)))))
          : el('div', {class: 'empty-box section', 'data-empty': ''}, 'No titles match these filters')),
      el('aside', {class: 'lb-side', 'aria-label': 'List actions'},
        can(T.saveList) || can(T.deleteList) ? el('div', {class: 'side-actions'},
          can(T.saveList) ? link(['list', id, 'edit'], {'data-action': 'edit-list'}, 'Edit list') : null,
          can(T.deleteList) ? button('Delete list', {class: 'danger', 'data-action': 'delete-list', ...opens}, del) : null) : null,
        el('div', {class: 'side-stat', 'data-list-watched': watched}, el('span', {}, 'You’ve watched', el('br'), watched + ' of ' + l.items.length),
          el('strong', {}, (l.items.length ? Math.round(watched / l.items.length * 100) : 0) + '%')),
        el('h4', {class: 'side-head'}, 'Who can see it'), el('p', {class: 'muted'}, VISIBILITY[l.visibility] || label(l.visibility)))));
}
async function showListEdit(r, id) {
  const isNew = id === 'new';
  if (!can(isNew ? T.createList : T.saveList)) return readOnlyPage(r, isNew ? 'New list' : 'Edit list', isNew ? ['lists'] : ['list', id]);
  const read = async () => {
    const {version, list: l} = await own(call(T.list, {list_id: id})), kept = {name: l.name, description: l.description, visibility: l.visibility, items: titlesOf(l.items)};
    return {base: version, lv: l.list_version, ...kept, original: kept};
  };
  // Opened again with changes not saved yet: they are kept, on the list as it is now.
  const before = r.arriving && ui.edits.get(id);
  if (before) {
    if (!isNew) try { merge(before, await read()); } catch (error) { if (error.code === 'not_found') ui.edits.delete(id); throw error; }
    before.resumed = r.resumed = true;
  }
  if (!ui.edits.has(id)) ui.edits.set(id, isNew ? {id, name: '', description: '', visibility: 'private', items: [], original: null, query: ''} : {id, ...await read(), query: ''});
  const s = ui.edits.get(id), box = errorBox(), editor = isNew ? null : reread(id, s, read);
  r.title = isNew ? 'New list' : 'Edit list: ' + s.original.name;
  const found = s.query ? (await call(T.search, {query: s.query, limit: 8})).titles : [];
  // Editing redraws the editor from what it holds; only "Find" reads (titles.search).
  const rerender = () => refresh({local: true});
  // The person's own change to the titles: the note no longer says they show the saved ones.
  const retitle = xs => { s.items = xs; s.changed = s.changed?.filter(x => x !== 'Titles'); rerender(); };
  const move = (x, to) => retitle(moved(s.items, x, to));
  const name = el('input', {name: 'name', maxlength: 120, value: s.name}); name.addEventListener('input', () => { s.name = name.value; });
  const desc = el('textarea', {name: 'description', rows: 3, maxlength: 1000}); desc.value = s.description; desc.addEventListener('input', () => { s.description = desc.value; });
  const vis = select('visibility', [['private', 'Private'], ['friends', 'Friends'], ['public', 'Public']], s.visibility); vis.addEventListener('change', () => { s.visibility = vis.value; });
  // The Find box keeps its words, found or not yet, when moving, removing or adding a title redraws the editor.
  const q = el('input', {type: 'search', name: 'add', value: s.findText ?? s.query, maxlength: String(SEARCH_MAX), placeholder: 'Find a title to add', 'aria-label': 'Find a title to add'});
  q.addEventListener('input', () => { s.findText = q.value; });
  const save = () => {
    const ids = s.items.map(x => x.title_id);
    if (isNew) return write(T.createList, {name: s.name.trim(), description: s.description.trim(), visibility: s.visibility, title_ids: ids}, {box,
      slot: id, then: async res => { ui.edits.delete(id); await navigate(['list', res.id]); }, done: 'List “' + s.name.trim() + '” created.'});
    if (clashes(s)) return choiceFirst(box);
    const patch = {};
    if (s.name.trim() !== s.original.name) patch.name = s.name.trim();
    if (s.description.trim() !== s.original.description) patch.description = s.description.trim();
    if (s.visibility !== s.original.visibility) patch.visibility = s.visibility;
    if (idsOf(s.items) !== idsOf(s.original.items)) patch.title_ids = ids;
    if (!Object.keys(patch).length) return noChange(box, null, id);
    // A stale save reads the list again: still there, the editor stays with the person's changes (rebase()); deleted
    // elsewhere, the editor closes and the page says Not found.
    return write(T.saveList, {id, patch, expected_list_version: s.lv}, {box, version: s.base, slot: id, editor,
      then: async () => { ui.edits.delete(id); await navigate(['list', id]); }, done: 'List saved.'});
  };
  // Enter in the Find box finds; it does not save the list.
  const find = async () => { s.query = q.value.trim(); if (await refresh() === 'drawn') bringUp(page.querySelector('.inline-search')); };
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); find(); } });
  paint(r, crumbs({text: 'Lists', path: ['lists']}, isNew ? {text: 'New list'} : {text: s.original.name, path: ['list', id]}, ...(isNew ? [] : [{text: 'Edit'}])),
    el('h2', {class: 'title-l'}, isNew ? 'New list' : 'Edit list'),
    el('form', {class: 'card pad', novalidate: '', 'data-list-form': id, onsubmit: e => { e.preventDefault(); if (!missing(e.currentTarget, box)) save(); }},
      s.resumed ? draftNote(() => { ui.edits.delete(id); refresh(); }) : null,
      el('div', {class: 'form'}, needed('Name', name, 'Give the list a name.'), field('Who can see it', vis), field('Description', desc, {class: 'field full'})),
      el('h4', {class: 'section'}, plural(s.items.length, 'title')),
      s.items.length ? el('ol', {class: 'reorder', 'data-reorder': ''}, ...s.items.map((x, i) => el('li', {'data-title-id': x.title_id},
        el('span', {class: 'n'}, i + 1), poster(x, 'xs'), el('span', {}, x.name),
        el('span', {class: 'mini'},
          el('button', {type: 'button', 'data-action': 'up', disabled: i === 0, 'aria-label': 'Move ' + x.name + ' up', onclick: () => move(x, -1)}, '↑'),
          el('button', {type: 'button', 'data-action': 'down', disabled: i === s.items.length - 1, 'aria-label': 'Move ' + x.name + ' down', onclick: () => move(x, 1)}, '↓'),
          el('button', {type: 'button', 'data-action': 'remove', 'aria-label': 'Remove ' + x.name, onclick: () => retitle(s.items.filter(y => y.title_id !== x.title_id))}, 'Remove'))))) : el('p', {class: 'muted'}, 'No titles yet.'),
      el('div', {class: 'section'}, el('div', {class: 'inline-search'}, q, el('button', {type: 'button', 'data-action': 'find', onclick: find}, 'Find')),
        found.length ? el('div', {class: 'pick', 'data-found': ''}, ...found.map(t => el('div', {'data-title-id': t.title_id}, poster(t, 'xs'), el('span', {}, t.name + ' (' + yearOf(t) + ')'),
          s.items.some(x => x.title_id === t.title_id) ? el('small', {class: 'muted'}, 'On the list') : el('button', {type: 'button', 'data-action': 'add', onclick: () => retitle([...s.items.filter(y => y.title_id !== t.title_id), {title_id: t.title_id, name: t.name}])}, 'Add')))) :
          s.query ? el('p', {class: 'muted'}, 'No titles match “' + s.query + '”.') : null),
      titlesChoice(s),
      el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'save-list'}, isNew ? 'Create list' : 'Save'),
        el('button', {type: 'button', 'data-action': 'discard', onclick: () => { location.hash = isNew ? hashOf('lists') : hashOf('list', id); }}, 'Cancel')), box));
  if (s.changed?.length && r.ticket === ticket) changedElsewhere(page.querySelector('[data-list-form]'), s.changed, name => { s.changed = s.changed.filter(x => x !== name); });
}

// ---------- Alerts ----------
async function showAlerts(r) {
  const [{alerts}, {as_of}] = await Promise.all([call(T.alerts), part(call(T.offers, {limit: 1}), {as_of: null}, 'today\'s date for the end days')]);
  const groups = [['active', 'Active'], ['triggered', 'Triggered'], ['expired', 'Expired'], ['deleted', 'Deleted']];
  const card = a => {
    const box = errorBox(), tr = a.trigger;
    let edit = null;
    if (a.status === 'active' && can(T.updateAlert)) {
      const th = a.kind === 'price_below' ? el('input', {name: 'threshold', type: 'number', step: '0.01', min: '0.01', max: '9999.99', value: a.threshold, 'data-note-name': 'Price'}) : null;
      const today = parts(as_of)?.date;
      const ex = el('input', {name: 'expires', type: 'date', value: a.expires_at ? localDate(a.expires_at) : '', ...(today ? {min: today} : {}), max: '2099-12-31'});
      edit = el('details', {class: 'amend', 'data-panel': 'alert-' + a.alert_id}, el('summary', {'data-action': 'edit-alert', 'aria-expanded': 'false'}, 'Change'),
        recorded(a, el('form', {class: 'form', novalidate: '', 'data-edit-record': '', onsubmit: e => {
          e.preventDefault();
          if (missing(e.currentTarget, box) || (th && badPrice(th, box)) || badDay(ex, box)) return;
          const patch = {};
          if (th && Number(th.value) !== a.threshold) patch.threshold = Number(th.value);
          if (ex.value !== localDate(a.expires_at)) patch.expires_at = ex.value ? zoned(ex.value, '23:59', as_of) : null;
          if (!Object.keys(patch).length) { noChange(box, e.currentTarget); return; }
          write(T.updateAlert, {id: a.alert_id, patch}, {box, form: e.currentTarget, done: 'Alert updated.'});
        }}, th ? needed('Below', th, 'Enter the price to watch for.') : null, field('Stop watching after (optional)', ex),
        el('div', {class: 'form-actions full'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'save-alert'}, 'Save')))));
    }
    const del = async () => {
      if (!(await confirmDialog({title: 'Delete this alert?', text: a.title_name + ': ' + alertText(a) + '. Kinodex stops watching for it.', ok: 'Delete alert'}))) return say('Nothing was deleted.');
      write(T.deleteAlert, {id: a.alert_id}, {box, form: box.closest('article'), done: 'Alert deleted.'});
    };
    return el('article', {class: 'card corr', 'data-alert-id': a.alert_id, 'data-status': a.status, 'data-kind': a.kind},
      el('div', {class: 'meta-line'}, el('h3', {}, link(['title', a.title_id], {}, a.title_name)), alertStatus(a)),
      el('p', {}, alertText(a) + '.'),
      el('p', {class: 'muted'}, 'Set ' + when(a.created_at) + (a.expires_at ? ' · ' + (a.status === 'expired' ? 'expired ' : 'until ') + when(a.expires_at) : '') + (a.kind === 'new_season' && a.known_seasons.length ? ' · seasons known then: ' + a.known_seasons.join(', ') : '')),
      tr ? el('div', {class: 'decision', 'data-trigger': tr.cause}, el('strong', {}, 'Triggered ' + when(tr.at)),
        el('p', {}, tr.offer ? serviceName(tr.offer.service_id) + ' · ' + label(tr.offer.type) + ' · ' + tr.offer.region + (tr.offer.price != null ? ' · ' + money(tr.offer.price, tr.offer.currency) : '') + ' · from ' + when(tr.offer.available_from)
          : tr.season_number ? 'Season ' + tr.season_number + ' was added.' : ''),
        el('small', {class: 'muted'}, tr.cause === 'services.update' ? 'Because you changed your services or region.' : 'Because of a catalog update.')) : null,
      edit, a.status === 'active' && can(T.deleteAlert) ? el('div', {class: 'form-actions'}, button('Delete', {class: 'btn danger', 'data-action': 'delete-alert', ...opens}, del)) : null, box);
  };
  paint(r, el('h2', {class: 'title-l'}, 'Alerts'),
    el('p', {class: 'muted'}, 'Kinodex tells you when a title comes to your services, a price drops or a new season is added. Set alerts from a title page.'),
    readOnlyNote(),
    alerts.length ? groups.map(([s, text]) => {
      const xs = alerts.filter(a => a.status === s);
      if (!xs.length) return null;
      const body = el('div', {}, ...xs.map(card));
      return s === 'deleted' || s === 'expired' ? el('details', {class: 'section', 'data-group': s}, el('summary', {class: 'sec-head'}, text + ' (' + xs.length + ')'), body)
        : el('section', {class: 'section', 'data-group': s}, head(text + ' (' + xs.length + ')'), body);
    }) : empty('No alerts yet', 'Open a title and choose “Set alert” in its Where to watch panel.'));
}

// ---------- Corrections ----------
async function showCorrections(r) {
  const {corrections} = await call(T.corrections);
  // Each correction names its target in words from corrections.list itself (target_label: the version, the region, the
  // person and role, or the guide item), so no title or credit list is read one by one (round of 2026-12-18).
  const target = c => c.target_label;
  const card = c => {
    const box = errorBox();
    const open = c.status === 'submitted' || c.status === 'needs_info';
    let amend = null;
    if (c.status === 'needs_info' && can(T.amend)) {
      const ev = el('textarea', {name: 'evidence', rows: 3, maxlength: 2000}); ev.value = c.evidence;
      const pv = c.field === 'runtime' ? el('input', {type: 'number', name: 'proposed', min: 1, max: 1000, step: 1, value: c.proposed_value}) : c.field === 'release_date' ? el('input', {type: 'date', name: 'proposed', min: '1870-01-01', max: '2100-12-31', value: c.proposed_value})
        : c.field === 'certification' ? el('input', {name: 'proposed', maxlength: 20, value: c.proposed_value}) : null;
      // The amend form opens in a panel, as an alert's Change does: the page stays live while it is closed, and is held only
      // while it is open (editing(), below).
      const form = el('form', {class: 'form', novalidate: '', 'data-amend-form': c.correction_id, 'data-edit-record': '', onsubmit: e => {
        e.preventDefault();
        if (missing(e.currentTarget, box) || (pv?.type === 'date' && badDay(pv, box))) return;
        if (pv?.type === 'number' && !(/^\d+$/.test(pv.value.trim()) && +pv.value >= 1 && +pv.value <= 1000)) {
          box.textContent = 'Enter the runtime in whole minutes, from 1 to 1000.'; box.dataset.code = 'required'; pv.focus(); return;
        }
        const patch = {};
        if (ev.value.trim() !== c.evidence) patch.evidence = ev.value.trim();
        if (pv) { const v = c.field === 'runtime' ? Number(pv.value) : pv.value.trim(); if (v !== c.proposed_value) patch.proposed_value = v; }
        if (!Object.keys(patch).length) { noChange(box, e.currentTarget, null, 'Change the evidence or the proposed value first.'); return; }
        write(T.amend, {id: c.correction_id, patch}, {box, form: e.currentTarget, done: 'Correction amended and sent back for a decision.'});
      }}, pv ? needed('Proposed value', pv, 'Enter the value you propose.') : null, needed('Evidence', ev, 'Say where you saw the right value: the evidence is required.', {class: 'field full'}),
      el('div', {class: 'form-actions full'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'amend'}, 'Amend and resubmit')));
      amend = [el('p', {'data-asked': ''}, el('strong', {}, 'Kinodex asked for more information. '), 'You can amend this correction once.'),
        el('details', {class: 'amend', 'data-panel': 'amend-' + c.correction_id}, el('summary', {'data-action': 'edit-correction', 'aria-expanded': 'false'}, 'Amend'), form)];
    }
    const withdraw = async () => {
      if (!(await confirmDialog({title: 'Withdraw this correction?', text: FIELD_LABEL[c.field] + ' of ' + c.title_name + ': ' + valueText(c.field, c.proposed_value) + '. Kinodex will not decide it.', ok: 'Withdraw'}))) return say('Nothing was withdrawn.');
      write(T.withdraw, {id: c.correction_id}, {box, form: box.closest('article'), done: 'Correction withdrawn.'});
    };
    return el('article', {class: 'card corr', 'data-correction-id': c.correction_id, 'data-status': c.status},
      el('div', {class: 'meta-line'}, el('h3', {}, link(['title', c.title_id], {}, c.title_name)), corrStatus(c)),
      el('p', {class: 'muted'}, FIELD_LABEL[c.field] + ' · ' + target(c) + ' · submitted ' + when(c.submitted_at) + (c.amended_at ? ' · amended ' + when(c.amended_at) : '') + (c.withdrawn_at ? ' · withdrawn ' + when(c.withdrawn_at) : '')),
      el('p', {class: 'change'}, el('span', {class: 'from', 'data-current': ''}, valueText(c.field, c.current_value, c.proposed_value)), el('span', {'aria-hidden': 'true'}, '→'), el('strong', {'data-proposed': ''}, valueText(c.field, c.proposed_value))),
      el('p', {}, el('span', {class: 'muted'}, 'Evidence: '), c.evidence),
      ...c.decisions.map(d => el('div', {class: 'decision', 'data-decision': d.decision}, el('strong', {}, label(d.decision) + ' · ' + when(d.decided_at)), d.note ? el('p', {}, d.note) : null)),
      amend, open && can(T.withdraw) ? el('div', {class: 'form-actions'}, button('Withdraw', {class: 'btn danger', 'data-action': 'withdraw', ...opens}, withdraw)) : null, box);
  };
  const openOnes = corrections.filter(c => c.status === 'submitted' || c.status === 'needs_info'), decided = corrections.filter(c => !openOnes.includes(c));
  paint(r, el('h2', {class: 'title-l'}, 'Your corrections'),
    el('p', {class: 'muted'}, 'Edits you suggested, with Kinodex’s decision and note. Suggest an edit from any title page.'),
    readOnlyNote(),
    corrections.length ? [el('section', {class: 'section', 'data-group': 'open'}, head('Open (' + openOnes.length + ')'), openOnes.length ? openOnes.map(card) : el('p', {class: 'muted'}, 'Nothing waiting for a decision.')),
      decided.length ? el('section', {class: 'section', 'data-group': 'decided'}, head('Decided and withdrawn (' + decided.length + ')'), ...decided.map(card)) : null]
      : empty('No corrections yet', 'Use “Suggest an edit” on a title page when something is wrong.'));
}

// ---------- Notices ----------
async function showNotices(r) {
  const {notices} = await call(T.notices, {limit: 200});
  const KIND = {alert_triggered: ['Alert', 'ok'], correction_decided: ['Correction', 'info'], guide_updated: ['Parents guide', 'warn']};
  paint(r, el('h2', {class: 'title-l'}, 'Notices'),
    el('p', {class: 'muted'}, 'Alerts that fired, decisions on your corrections and parents guide updates for titles on your watchlist, newest first.'),
    notices.length ? el('div', {class: 'card pad section'}, ...notices.map(n => el('article', {class: 'notice', 'data-notice-id': n.notice_id, 'data-kind': n.kind},
      el('div', {class: 'meta-line'}, badge(...(KIND[n.kind] || [label(n.kind)])), timeEl(n.at)), el('p', {}, n.text),
      el('small', {}, ...[link(['title', n.title_id], {}, 'Title page'), n.alert_id ? link(['alerts'], {}, 'Alerts') : null, n.correction_id ? link(['corrections'], {}, 'Corrections') : null,
        n.guide_version ? link(['title', n.title_id, 'guide', n.guide_version], {}, 'Guide version ' + n.guide_version) : null].filter(Boolean).flatMap((x, i) => i ? [' · ', x] : [x])))))
      : empty('No notices', 'Nothing has fired or been decided yet.'));
}

// ---------- Account: region and services ----------
async function showAccount(r) {
  // The account page reads the account itself: the settings version it saves against, and the household's counts.
  setAccount(await call(T.account));
  renderHeader(r);
  const box = errorBox();
  const regions = [...new Set(services.flatMap(s => s.regions))];
  const region = select('region', regions.map(x => [x, x]), account.region);
  const tiles = services.map(s => el('label', {class: 'svc-tile', 'data-service': s.service_id}, svcTile(s.service_id),
    el('span', {}, el('strong', {}, s.name), el('small', {class: 'muted'}, s.offer_types.map(label).join(', ')), el('small', {class: 'muted', 'data-regions': ''}, 'In ' + s.regions.join(', '))),
    el('input', {type: 'checkbox', name: 'service', value: s.service_id, checked: account.service_ids.includes(s.service_id), disabled: !can(T.updateServices)})));
  const save = e => {
    e.preventDefault();
    const chosen = tiles.map(t => t.querySelector('input')).filter(x => x.checked).map(x => x.value), patch = {};
    if (region.value !== account.region) patch.region = region.value;
    if (chosen.slice().sort().join() !== account.service_ids.slice().sort().join()) patch.service_ids = chosen;
    if (!Object.keys(patch).length) { noChange(box, e.currentTarget); return; }
    write(T.updateServices, {patch, expected_settings_version: account.settings_version}, {box,
      then: async res => { await nameFired(res); await refresh({keepStatus: true}); }, done: DONE.services});
  };
  paint(r, el('h2', {class: 'title-l'}, 'Account'),
    el('p', {class: 'muted', 'data-settings-version': account.settings_version}, (people.find(p => p.owner)?.name || 'Your account') + ', updated ' + when(account.updated_at)),
    readOnlyNote(),
    el('form', {class: 'section', 'data-services-form': '', ...(can(T.updateServices) ? {'data-edit-record': ''} : {}), onsubmit: save},
      head('Your region'), el('div', {class: 'form'}, field('Where you watch', region)),
      head('Your streaming services'), el('p', {class: 'muted'}, 'Kinodex only records what you pay for elsewhere; it does not sell or start anything.'),
      el('div', {class: 'svc-grid'}, ...tiles),
      can(T.updateServices) ? el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'save-services'}, 'Save')) : null, box),
    el('section', {class: 'section'}, head('Household'),
      el('div', {class: 'card pad'}, el('dl', {class: 'kv'}, ...people.flatMap(p => [el('dt', {}, p.name + (p.owner ? ' (you)' : '')), el('dd', {'data-person': p.person_id}, plural(p.diary_entries, 'diary entry', 'diary entries'))])))));
}

const VIEWS = {titles: showTitles, title: showTitle, person: showPerson, watch: showWatch, watchlist: showWatchlist, diary: showDiary, entry: showEntry,
  log: r => showLogForm(r, {titleId: r.args[0], episodeId: r.args[1]}), reviews: showReviews, lists: showLists, list: showList, alerts: showAlerts,
  corrections: showCorrections, notices: showNotices, account: showAccount, credits: showPictureCredits};

// ---------- Picture credits: every photograph with its Commons page, author and licence ----------
async function showPictureCredits(r) {
  const target = r?.args?.[0];
  const [credits, cat] = await Promise.all([fetch('/img/credits.json').then(r => r.ok ? r.json() : {pictures: {}}).catch(() => ({pictures: {}})), catalog()]);
  const rows = Object.entries(pictures).map(([id, [file, alt]]) => ({id, file, alt, t: cat.get(id), c: credits.pictures?.[file]})).filter(x => x.c)
    .sort((a, b) => (a.t?.name || a.id).localeCompare(b.t?.name || b.id));
  const logoRows = services.filter(s => logos[s.service_id]).map(s => ({id: s.service_id, file: logos[s.service_id][0], alt: logos[s.service_id][1], c: credits.pictures?.[logos[s.service_id][0]]})).filter(x => x.c);
  paint(r, crumbs({text: 'Titles', path: ['titles']}, {text: 'Picture credits'}),
    el('h2', {class: 'title-l'}, 'Picture credits'), pageNote(target && !rows.some(x => x.id === target) ? ['There is no picture here for that address, so this is the whole list.'] : []),
    el('p', {class: 'muted'}, 'Kinodex has no posters, because posters are copyrighted. Each title shows a photograph from Wikimedia Commons: the title\'s own picture on Wikidata, or a portrait of one of its actors (the highest-billed with a free photograph not used for another title), or else of its director or, for a series, a writer or producer; never a film still or a frame of a video. A title page, and a list page for its first title, also show the same photograph cropped wide, blurred and darkened as a backdrop. Every photograph keeps its own licence; the App code is MIT.'),
    el('p', {class: 'muted', 'data-data-credits': ''}, 'Catalog data: film facts from Wikidata (CC0); film synopses adapted from English Wikipedia (CC BY-SA 4.0); series, episodes and their summaries from TVmaze (CC BY-SA 4.0), shortened.'),
    el('p', {class: 'muted', 'data-credit-count': String(rows.length)}, plural(rows.length, 'photograph')),
    el('ul', {class: 'credit-list', 'data-credits': ''}, ...rows.map(x => el('li', {'data-picture': x.file, class: x.id === target ? 'credit-target' : null, id: x.id === target ? 'credit-target' : null},
      el('img', {src: '/img/' + x.file, alt: x.alt, width: 360, height: 540, loading: 'lazy', decoding: 'async'}),
      el('div', {}, el('h4', {}, x.t ? link(['title', x.id], {}, x.t.name) : caption(x.id) || 'A title'),
        el('p', {}, x.c.subject + '. ', el('a', {href: x.c.source_url, target: '_blank', rel: 'noopener'}, x.c.title)),
        el('p', {}, 'By ' + x.c.author + ' · ', x.c.license_url ? el('a', {href: x.c.license_url, target: '_blank', rel: 'noopener'}, x.c.license) : x.c.license, ' · Wikimedia Commons'))))),
    // The services are Kinodex's own, so each logo is a free picture from Commons chosen for it, credited the same way.
    logoRows.length ? el('section', {class: 'section', 'data-logo-credits': String(logoRows.length)}, head('Service logos', el('small', {class: 'muted'}, plural(logoRows.length, 'logo'))),
      el('p', {class: 'muted'}, 'The streaming services in Kinodex are its own, so each one\'s logo is a free picture from Wikimedia Commons, chosen for it.'),
      el('ul', {class: 'credit-list logo-credits'}, ...logoRows.map(x => el('li', {'data-picture': x.file, 'data-service': x.id},
        el('span', {class: 'svc'}, el('img', {src: '/img/' + x.file, alt: x.alt, width: 330, height: 330, loading: 'lazy', decoding: 'async'})),
        el('div', {}, el('h4', {}, serviceName(x.id)),
          el('p', {}, x.c.subject + '. ', el('a', {href: x.c.source_url, target: '_blank', rel: 'noopener'}, x.c.title)),
          el('p', {}, x.c.author + ' · ', x.c.license_url ? el('a', {href: x.c.license_url, target: '_blank', rel: 'noopener'}, x.c.license) : x.c.license, ' · Wikimedia Commons')))))) : null);
  // The Credit link on a title page arrives as #/credits/<title id>: the list stays whole, and that title's entry is marked and scrolled to.
  const mark = target && document.getElementById('credit-target');
  if (mark && !arrival) { scrollNext = false; mark.scrollIntoView({block: 'center'}); }
}

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and assistive tools can tell
// when a navigation or write has finished. A quiet render (the background check's, below) draws the same address anew in
// place: it does not count as a render, scroll, dim the page or change the status line's message; #app[data-syncs]
// counts it. A local render (an editor moving a title) redraws from what the page holds and reads nothing.
// The tool list and the services are read once per session, and the account once and again whenever an answer shows a
// newer version (the background check reads it every 3 s); Refresh reads all three again. A page change reads only the
// page's own data.
let renders = 0, syncs = 0, refreshing = 0, started = false;
// What was typed and the writes remembered belong to one account and one epoch of its data: after a reset, or for another
// account, they go. The editor that is open keeps its own until its page is left (leave()).
function belongTo(run) {
  if (keptRun && keptRun !== run) {
    drafts.clear(); ui.targets.clear();
    const at = root.dataset.rendered;
    for (const id of [...ui.edits.keys()]) if (at !== hashOf('list', id, ...(id === 'new' ? [] : ['edit']))) ui.edits.delete(id);
    if (at !== '#/watchlist/edit') ui.order = null;
    for (const p of [...pending.values()]) if (p.run !== run) pending.delete(p.key);
    remember();
  }
  keptRun = run;
}
const setAccount = acc => { belongTo(acc.account.account_id + '|' + acc.version.epoch); account = acc.account; people = acc.people; accountVersion = acc.version; zone = acc.account.time_zone || null; };
// Everything the page draws from the account: its fields (region, services, time zone) and the household's people.
const sameAccount = acc => JSON.stringify([acc.account, acc.people]) === JSON.stringify([account, people]);
// Kinodex's own words for a record it has no such record of ("That title does not exist in Kinodex."), never Core's.
const notFoundPage = error => [el('h2', {class: 'title-l'}, 'Not found'),
  el('div', {'data-not-found': ''}, empty('Nothing here', 'Kinodex has no such page, title, person or record.' + (error.code === 'not_found' && error.detail ? ' ' + scrub(error.detail) : '')
    + ' Check the link, or search for the title.')),
  el('p', {class: 'section'}, link(['titles'], {class: 'btn primary', 'data-action': 'go-titles'}, 'Browse titles'))];
// refresh() answers what it did, so a caller says only what is true: 'drawn' (the page was read and drawn anew), 'not-found'
// (the address names nothing, or its record is gone), 'kept' (a page already standing stayed as drawn, with the reason on
// the status line), 'replaced' (the busy, error or access page took its place) or 'superseded' (a newer render took over).
// keepStatus: the caller says what happened once the page is drawn (a write confirms, a refusal explains); a page change's
// "Loading…" is never left on the line, with or without it.
const LEFT = 'What you entered is not saved. It is kept, and is there when you open that form again.';
// Another title, person, entry or list has the same controls, but they are not the ones the person used: the focus goes to the
// page then, not to its counterpart there.
const recordOf = hash => { const [, view, id] = hash.split('/'); return ['title', 'person', 'entry', 'log', 'list'].includes(view) ? view + '/' + id : ''; };
async function refresh({keepStatus = false, quiet = false, full = false, local = false, keepFields = false, keepNotes = false, skip = null} = {}) {
  const mine = ++ticket, r = route(), same = root.dataset.rendered === location.hash && !['access', 'busy', 'error'].includes(root.dataset.view);
  const writesAtStart = writes, draws = !quiet && !local;
  let outcome = 'drawn';
  r.ticket = mine; r.hash = location.hash; r.version = null; r.missed = []; rendering = r;
  const moved = !same && !pendingFocus && page.contains(document.activeElement) && recordOf(root.dataset.rendered || '') !== recordOf(location.hash);
  const keysBefore = moved ? ['#page'] : (pendingFocus || nextFocus(document.activeElement)).slice(0, same ? undefined : 1), keeps = same && (quiet || keepFields);
  if (same && !local) r.keep = keepView({fields: keeps, skip});
  r.arriving = !same && !quiet && !local; r.quiet = quiet; r.keepNotes = keepNotes; r.keepSearch = keeps; r.searchEdits = searchEdits; r.focusAt = document.activeElement;
  pendingFocus = null;
  if (!quiet && !local) {
    // A page change: a loading panel in place of the old page, and "Loading…" (also after a write, which then confirms).
    // The write's own move to a page says "Loading…" (keepStatus); a tab or Back clicked during a write leaves "Saving…".
    if (!same) { root.dataset.rendered = ''; stir(); page.replaceChildren(placeholder()); setTitle('Loading…'); if (!busy || keepStatus) sayState('loading', 'Loading…'); }
    else if (!keepStatus && !busy) sayState('loading', 'Loading…');
    loading(true);
  }
  refreshing++; if (draws) drawTicket = mine;
  try {
    if (full || !tools.size) tools = new Set((await patiently(() => request('/api/tools'))).tools.map(t => t.name));
    if (full || !account || (latest && !sameVersion(latest, accountVersion))) setAccount(await call(T.account));
    if (full || !services.length) services = (await call(T.services)).services;
    if (full) catalogCache = null;
    if (mine !== ticket) return 'superseded';
    const known = !noPage(r);
    renderHeader(known ? r : {view: ''});
    if (r.view !== 'titles') setSearch(r, '');
    try {
      if (!known) throw notFound();
      await VIEWS[r.view](r);
      if (mine !== ticket) return 'superseded';
      if (r.dropped) return 'kept';
      // The page's reads saw a newer version than the account it was drawn with: a change elsewhere landed just before or
      // while this page was read (2026-12-20). The account is read again; if it differs (a new region, say), the header and
      // the page are drawn once more with it, in this same render, so nothing is redrawn later under the person's hand.
      if (older(accountVersion, latest)) {
        const now = await call(T.account);
        if (mine !== ticket) return 'superseded';
        const differs = !sameAccount(now);
        setAccount(now);
        if (differs) {
          r.version = now.version; r.missed = [];
          renderHeader(r);
          // What was typed since the first drawing stays.
          if (r.arriving) { r.keep = keepView({fields: true}); drafts.delete(r.hash); }
          await VIEWS[r.view](r);
          if (mine !== ticket) return 'superseded';
          if (r.dropped) return 'kept';
        }
      }
      if (r.missed.length) { r.partial = 'Part of this page could not be read just now (' + [...new Set(r.missed)].join(', ') + '). Refresh to try again.'; page.prepend(pageNote([r.partial])); }
      root.dataset.view = r.view;
      setTitle(r.title || page.querySelector('h2')?.textContent.trim() || '');
    } catch (error) {
      // Not found: the address names nothing, or its record is gone (not_found from the route's own read), or, while the
      // page is being opened, its own read is refused for what the address gave (invalid_arguments). On a page already
      // standing, any other refusal leaves the page as drawn (below).
      if (!(error.own && (error.code === 'not_found' || (error.code === 'invalid_arguments' && !same)))) throw error;
      if (!paint(r, notFoundPage(error))) return 'superseded';
      root.dataset.view = 'not-found';
      renderHeader({view: ''});
      setTitle('Not found');
      outcome = 'not-found';
    }
    if (mine !== ticket) return 'superseded';
    markPanels();
    // The control that had the focus is found again; if it is gone (the record changed), the page itself takes the focus.
    const lost = !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected;
    if (keysBefore.length && lost && !keysBefore.some(refocus) && !dialog.open) page.focus({preventScroll: true});
    root.dataset.rendered = r.hash;
    if (r.arriving && outcome === 'drawn') drafts.delete(r.hash);
    if (quiet) {
      // Read and drawn anew: a line that said a change was waiting, that a check failed, or that confirmed an earlier
      // action now says "Up to date."; a refusal stays until the person's next action.
      if (r.partial && !status.dataset.error) sayState('message', r.partial, 'partial'); else if (['changed', 'sync', 'fresh', 'message'].includes(status.dataset.state)) current();
      root.dataset.syncs = String(++syncs);
      return outcome;
    }
    // A page drawn without a part it could not read says so, not "Up to date.". "Loading…" never outlives the render that
    // said it: with keepStatus the caller's own line stays, but a page change's "Loading…" gives way to the page's state
    // (the write that asked for it confirms next). A local redraw clears a "Loading…" left by a render it took over.
    // A write pending or one that started or ended meanwhile owns the line ("Saving…", its confirmation or its refusal).
    const lineIsMine = !busy && writes === writesAtStart;
    if (lineIsMine && ((!keepStatus && !local) || status.dataset.state === 'loading')) { if (r.partial) sayState('message', r.partial, 'partial'); else if (ownOrphan()) fail(coded('lost_session')); else if (r.arriving && leftTyped === 'sent' && pending.size) fail(coded('lost_reloaded')); else if (r.arriving && leftTyped && leftTyped !== 'sent' && leftAt !== r.hash) sayState('message', LEFT); else current(); }
    if (r.arriving) leftTyped = false;
    root.dataset.renders = String(++renders);
    takePlace();
    return outcome;
  } catch (error) {
    if (mine !== ticket) return 'superseded';
    if (quiet) throw error;
    if (error.code === 'access_link') { linkView(); return 'replaced'; }
    // A page already standing stays as drawn, with the reason on the status line; a page being opened is replaced by a
    // calm page that says why, so the old page never stays under the new address.
    if (same && !['session_expired'].includes(error.code)) {
      fail(error.code === 'busy' ? Object.assign(Error(MESSAGES.busy), {code: 'busy'}) : error);
      root.dataset.renders = String(++renders);
      return 'kept';
    }
    // Drawn and typed in already, though a later read failed: kept like any page that is left.
    if (root.dataset.rendered) { leave(); leftTyped = false; }
    if (error.code === 'busy') busyView(r); else failedView(r, error);
    return 'replaced';
  } finally {
    refreshing--; if (drawTicket === mine) drawTicket = 0;
    // Under a pending write the buttons this render drew stay off; otherwise the last to finish gives the page back.
    if (mine === ticket) { if (busy) loading(true); else if (draws) release(); }
  }
}
// The Host stayed busy past the retries: a calm page in place of this one, with Try again, never the Host's words. After a
// write (the page it moves to) it does not say that nothing was changed: the write's own confirmation goes on the line.
function busyView(r) {
  renderHeader(account ? r : {view: ''});
  page.replaceChildren(el('div', {'data-busy': ''}, empty('Kinodex is busy right now', 'Kinodex is answering other requests and could not load this page in time.' + (busy ? '' : ' Nothing was changed.'))),
    el('p', {class: 'section'}, el('button', {type: 'button', class: 'btn primary', 'data-action': 'try-again', onclick: () => refresh()}, 'Try again')));
  setTitle('Busy');
  sayState('busy', MESSAGES.busy, 'busy');
  root.dataset.view = 'busy'; root.dataset.rendered = location.hash; root.dataset.renders = String(++renders);
}
// Any other failure while a page opens replaces it too: the reason in plain words and Try again, Reload when the session
// has expired, or a way to Titles when the read was refused for what it asked (it would be refused again).
function failedView(r, error) {
  renderHeader(account ? r : {view: ''});
  const action = error.code === 'session_expired' ? el('button', {type: 'button', class: 'btn primary', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload the page')
    : error.code === 'invalid_arguments' ? link(['titles'], {class: 'btn primary', 'data-action': 'go-titles'}, 'Browse titles')
    : el('button', {type: 'button', class: 'btn primary', 'data-action': 'try-again', onclick: () => refresh({full: true})}, 'Try again');
  page.replaceChildren(el('div', {'data-load-error': error.code || 'error'}, empty('This page could not load', scrub(error.message))), el('p', {class: 'section'}, action));
  setTitle('Page could not load');
  fail(error);
  root.dataset.view = 'error'; root.dataset.rendered = location.hash; root.dataset.renders = String(++renders);
}
// The access link no longer opens a session (the Host was restarted): a calm page that says what to do, with no Try
// again or Reload, which cannot help; the background check has stopped. Putting the new link in the address recovers.
function linkView() {
  sessionExpired = true;
  leave();
  if (dialog.open) { dialogGone = true; dialog.close(); }
  renderHeader({view: ''});
  page.replaceChildren(el('div', {'data-access': ''}, empty('Your session has ended', 'Open Kinodex again from your link, in this tab or in a new one.')));
  setTitle('Session ended');
  sayState('expired', MESSAGES.access_link, 'access_link');
  root.dataset.view = 'access'; root.dataset.rendered = location.hash; root.dataset.renders = String(++renders);
  root.setAttribute('aria-busy', 'false');
}
// Exchanges an access link for a session and reads everything again. The token leaves the address either way; a link the
// Host refuses (an older one) keeps the calm page, or, on a page whose session still works, draws Titles and then says on
// the line that the link is no longer valid.
const accessToken = () => new URLSearchParams(location.hash.slice(1)).get('access');
// Another session in the same tab (another account, another run, or Kinodex started again): nothing of the one before stays on the
// page or is sent. A write whose result it did not learn is looked at by settleKept().
function forgetSession() {
  ticket++; busy = false; heldByWrite = []; settling = null; pageVersion = latest = accountVersion = null; rendering = null; found = []; owed = '';
  if (dialog.open) { dialogGone = true; dialog.close(); }
  if (pending.size) orphan = [...pending.values()][0].run;
  pending.clear(); unsaid.clear(); remember();
  drafts.clear(); places.clear(); editors.clear(); arrival = null; leftTyped = false;
  for (const x of [ui.edits, ui.targets, ui.revealed, ui.guideSpoilers, ui.allSynopses, ui.morePhotos]) x.clear();
  for (const k of [...VIEW_STATE, 'order']) delete ui[k];
  searchBox.value = ''; lastClicked = opener = pendingFocus = press = null;
  try { sessionStorage.removeItem(KEPT); } catch { /* nothing kept */ }
  page.replaceChildren(placeholder()); root.dataset.rendered = ''; clearBoxes(); sayState('loading', 'Loading…');
}
async function openSession(token) {
  while (opening) await opening;
  const was = csrf; let ready;
  opening = new Promise(go => { ready = () => { opening = null; go(); }; });
  history.replaceState(null, '', location.pathname + '#/titles');
  arrive();
  try {
    const got = (await request('/session', 'POST', {token})).csrf, sign = await markOf(got);
    csrf = got; mark = sign; sessionExpired = false;
    if (was && was !== csrf) forgetSession();
    ready();
  } catch (error) {
    ready();
    // The page is drawn first, then the refusal goes on the line, where it stays until the person's next action.
    if (started && !sessionExpired && error.code === 'http_403') {
      await refresh();
      fail(Object.assign(Error('That link no longer opens Kinodex; this page keeps working.'), {code: 'link_refused'}));
      return;
    }
    if (['access_link', 'http_403'].includes(error.code) || !started) linkView(); else fail(error);
    return;
  }
  sessionExpired = false; syncFailures = 0; started = true; tools = new Set(); account = null; services = []; catalogCache = null;
  scrollNext = true;
  if (!was) takeKept();
  await openPage();
}
// The first page of a session, once what an earlier one left unsettled is settled; its result is said last.
// A write of the session before, its result unknown: only that is said, once a page has loaded, and only to the same account.
const ownOrphan = () => { const run = orphan; orphan = null; return !!run && run === keptRun; };
async function openPage() {
  const here = csrf, first = await settleKept();
  if (here !== csrf) return;
  await refresh({full: true});
  if (here !== csrf) return;
  if (first?.open) { if (!sessionExpired && !status.dataset.error) fail(coded('lost_reloaded')); } else if (first?.told.length) sayAll(first.told.map(f => f()));
  if (!first?.open) allSaid();
}

// ---------- the shared state, kept current ----------
// Every 3 s, and when the window gets the focus back, the page reads the account's version (one read of
// kinodex.account.get, not asked again when the Host is busy, and never /api/tools). When anything changed elsewhere (the
// assistant, another window, a catalog event, the clock), it draws the current page anew in place, reading only that
// page's own data and keeping what the person has open or typed; a record deleted elsewhere then disappears. It waits
// while a write or a page change runs, a dialog is open, a field has the focus, a form holds entries, an editor or an
// edit form is open, so it never wipes what the person is doing and never puts old values under a newer record; the
// status line then says a change is waiting, never "Up to date.". It pauses while the
// tab is hidden. Two failed checks in a row say so on the status line (one is not shown). An expired session stops the
// checks until the page is reloaded, and an access link the Host no longer knows (it was restarted) stops them until the
// new link is opened.
const POLL_MS = 3000;
let polling = false, syncFailures = 0;
// An editor, or an open edit form (a diary entry's editor, the Account page's region and services, an alert's Change
// panel when it is open, a correction's amend form): the check does not draw it anew, so its save carries the version it
// was opened with and a change made elsewhere is refused as stale; the page then shows the record as it now is, with what
// was typed kept in each field whose saved value did not change (keepView).
const editing = () => { const r = route(); return (r.view === 'watchlist' && r.args[0] === 'edit') || (r.view === 'list' && (r.args[0] === 'new' || r.args[1] === 'edit'))
  || [...page.querySelectorAll('form[data-edit-record]')].some(f => !f.closest('details:not([open])')); };
function idle() {
  // A date typed in part sends no input event, so the fields are asked.
  return !busy && !refreshing && !document.hidden && !dialog.open && !editing() && !page.querySelector('form[data-dirty]')
    && !typingNow() && ![...page.querySelectorAll('input')].some(n => n.validity.badInput);
}
page.addEventListener('input', e => e.target.closest?.('form')?.setAttribute('data-dirty', ''));
// After the form has set its own message.
page.addEventListener('submit', e => { if (!busy) ownMessage((e.target.closest('article') || e.target.parentElement || e.target).querySelector('.inline-error:not(:empty)')); });
function expired() {
  sayState('expired', MESSAGES.session_expired, 'session_expired');
  status.append(' ', el('button', {type: 'button', class: 'linkish', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload'));
}
async function poll() {
  // The busy, error and access pages wait for the person: the check does not draw a page over them.
  if (!started || opening || sessionExpired || polling || refreshing || busy || document.hidden || !pageVersion || ['busy', 'error', 'access'].includes(root.dataset.view)) return;
  polling = true;
  const writesAtSend = writes;
  try {
    const out = await request('/api/call', 'POST', {name: T.account, arguments: {}}, {background: true});
    // Too late to tell anything: a write started or ended after this check was sent, or the page already shows a newer state.
    if (writes !== writesAtSend || busy || older(out.version, pageVersion) || older(out.version, latest)) return;
    if (out.status !== 'ok') throw Object.assign(Error(MESSAGES.sync_failed), {code: out.status});
    syncFailures = 0;
    // A write whose answer was lost: found out now, also while a dialog is open or a field has the focus.
    if (found.length) await tellFound();
    if (pending.size && !settling && await settleLost(out.version)) return;
    if (writes !== writesAtSend || busy) return;
    // Nothing changed: the page is current, and so is the account it was drawn with. A page drawn with an account read
    // before a change that its own reads then saw carries the newest version but an older account (2026-12-20): if the
    // account is the same (the change was elsewhere), only its version is noted; if it differs (a new region, say), it is
    // read and the page drawn anew below.
    if (sameVersion(out.version, pageVersion) && (!older(accountVersion, out.version) || sameAccount(out))) {
      if (older(accountVersion, out.version)) setAccount(out);
      if (['sync', 'changed'].includes(status.dataset.state)) current();
      if (owed === location.hash && idle()) await refresh({keepStatus: true, keepFields: true, keepNotes: true});
      return;
    }
    if (!idle()) { if (['fresh', 'sync', 'none'].includes(status.dataset.state)) sayState('changed', MESSAGES.changed, 'changed'); return; }
    setAccount(out);
    await refresh({quiet: true});
  } catch (error) {
    if (error.code === 'other_session') return;
    if (error.code === 'session_expired') { expired(); return; }
    if (error.code === 'access_link') { linkView(); return; }
    if (++syncFailures >= 2 && ['fresh', 'changed', 'sync', 'none'].includes(status.dataset.state)) sayState('sync', MESSAGES.sync_failed, 'sync_failed');
  } finally { polling = false; }
}
setInterval(poll, POLL_MS);
window.addEventListener('focus', () => poll());
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

// ---------- start ----------
// The session (and its CSRF token) is read before the first route is drawn, so the next click after a malformed address
// works. An access link (#access=<token>) opens a session whenever it is put in the address, also in a tab already open
// (after a Host restart, the new link pasted into the same tab). A route change (browser Back) closes an open dialog
// first; a confirmation so closed answers nothing.
window.addEventListener('hashchange', () => {
  leave();
  if (accessToken()) { if (dialog.open) { dialogGone = true; dialog.close(); } openSession(accessToken()); return; }
  if (dialog.open) { dialogGone = true; dialog.close(); }
  arrive();
  if (started) refresh();
});
(async () => {
  await loadPictures();
  if (accessToken()) { await openSession(accessToken()); return; }
  try { ({csrf} = await request('/session')); mark = await markOf(csrf); }
  catch (error) {
    if (error.code === 'access_link') { linkView(); return; }
    root.setAttribute('aria-busy', 'false');
    page.replaceChildren(el('div', {'data-load-error': 'session'}, empty('Kinodex could not start', 'The page could not open a session. Reload the page to try again.')),
      el('p', {class: 'section'}, el('button', {type: 'button', class: 'btn primary', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload the page')));
    setTitle('Page could not load');
    fail(Object.assign(Error('The page could not open a session. Reload the page to try again.'), {code: error.code || 'session'}));
    return;
  }
  started = true;
  takeKept();
  arrive();
  await openPage();
})();
