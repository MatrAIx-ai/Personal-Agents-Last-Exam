// Tidepool Audio business page: the signed-in family member's music library and playlists, podcasts with
// their progress, Up Next and downloads, listening history, and the family plan. Every record comes from
// Tidepool's Agent tools through the shared Web Host (runtime/web/server.cjs); nothing from the fixtures or the
// dataset is embedded here. The pages follow the products a listener would use for each job: the library,
// playlists, search and family plan as on Spotify, and show pages, Up Next, downloads and history as on Apple
// Podcasts and Pocket Casts, under Tidepool's own name, mark and colours.
import {el} from '/shared/client.js';

const T = {
  search: 'tidepool.catalog.search', item: 'tidepool.catalog.get_item', episodes: 'tidepool.shows.get_episodes',
  family: 'tidepool.family.get', members: 'tidepool.members.list', devices: 'tidepool.devices.list', history: 'tidepool.history.list',
  progress: 'tidepool.progress.get', follows: 'tidepool.follows.list', upnext: 'tidepool.upnext.get', downloads: 'tidepool.downloads.list',
  library: 'tidepool.library.list', playlists: 'tidepool.playlists.list', playlist: 'tidepool.playlists.get', notices: 'tidepool.notifications.list',
  preview: 'tidepool.plan.preview_change',
  setProgress: 'tidepool.progress.set', follow: 'tidepool.follows.add', unfollow: 'tidepool.follows.remove', followSettings: 'tidepool.follows.update_settings',
  setUpnext: 'tidepool.upnext.set', download: 'tidepool.downloads.add', removeDownload: 'tidepool.downloads.remove', save: 'tidepool.library.save',
  unsave: 'tidepool.library.unsave', createPlaylist: 'tidepool.playlists.create', editTracks: 'tidepool.playlists.update_tracks',
  playlistSettings: 'tidepool.playlists.update_settings', invite: 'tidepool.members.invite', removeMember: 'tidepool.members.remove',
  filter: 'tidepool.filters.update', confirmPlan: 'tidepool.plan.confirm_change', revokePlan: 'tidepool.plan.revoke_change'
};
const WRITES = ['setProgress', 'follow', 'unfollow', 'followSettings', 'setUpnext', 'download', 'removeDownload', 'save', 'unsave', 'createPlaylist',
  'editTracks', 'playlistSettings', 'invite', 'removeMember', 'filter', 'confirmPlan', 'revokePlan'].map(k => T[k]);
const VISIBILITY = {private: 'Private playlist', shared: 'Shared playlist', collaborative: 'Collaborative playlist'};
const VIS_HELP = {private: 'Only you can see it.', shared: 'Your family can see it and listen.', collaborative: 'The family members you choose can add, remove and reorder tracks.'};
const START = {user: 'Started by you', autoplay: 'Autoplay', queue: 'From Up Next', voice: 'Voice request'};
const END = {paused: 'paused', completed: 'finished', skipped: 'skipped', interrupted: 'interrupted', stopped: 'stopped'};
const KIND = {phone: 'Phone', earbuds: 'Earbuds', smart_speaker: 'Smart speaker', car: 'Car', tablet: 'Tablet'};
const AGE = {adult: 'Adult', teen: 'Teen', child: 'Child'};
// Why a download was removed (downloads.list gives it in status_reasons).
const REMOVED = {auto_delete: 'deleted automatically after it was played', removed_by_agent: 'removed by you or your assistant', cancelled: 'cancelled before it finished downloading',
  item_removed: 'removed from Tidepool', member_removed: 'the member left the plan', auto_download_limit: 'replaced by a newer automatic download'};
const NEEDS = {offline_check_overdue: 'the device has been offline for more than 30 days', payment_grace_expired: 'a payment is overdue'};
const root = document.querySelector('#app');
// A button that opens a menu, a chooser or a confirmation in the dialog.
const POPUP = {'aria-haspopup': 'dialog', 'aria-expanded': 'false'};
let csrf = '', tools = new Set(), fam = null, me = null;
// The version observed by the read that rendered the current page. Writes send it unchanged, so a change made
// elsewhere in the meantime (by the assistant, another device, an event or time passing) is reported as a conflict.
let pageVersion = null, busy = false;
// Counts the writes started, so a background read sent before a write can tell that its answer is older than it.
let writes = 0;
// Two versions of the same run (epoch): whether a is older than b.
const olderThan = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision < b.revision;
// The write whose answer was lost, until its result is known: its step, the version it was first sent with and its request
// ID (perform()). settling is the question about it that is running.
let unknown = null, settling = null, aside = [];
// Our own change that is said but not drawn yet, because someone was typing: the version it found and the one it left.
let behind = null;
const ui = {lib: 'all', history: {}, downloads: {}, shows: {}, plSearch: {}, pages: {}}; // per-page choices that are not records
// Long lists page to the end: a list tool takes offset and reports total, and the page reads as many pages as "Show more"
// has asked for (ui.pages, per list) and joins them.
async function paged(tool, args, key, size, list) {
  const n = Math.max(1, ui.pages[list] || 1);
  const parts = await Promise.all(Array.from({length: n}, (_, i) => call(tool, {...args, limit: size, offset: i * size})));
  return {...parts[0], [key]: parts.flatMap(p => p[key])};
}
// Every record of a list, read at the tool's largest page (for a filter the tool does not have, run over all of them).
async function everyPage(tool, args, key, size = 200) {
  const first = await call(tool, {...args, limit: size, offset: 0});
  const rest = await Promise.all(Array.from({length: Math.max(0, Math.ceil(first.total / size) - 1)}, (_, i) => call(tool, {...args, limit: size, offset: (i + 1) * size})));
  return {...first, [key]: [first, ...rest].flatMap(p => p[key])};
}
// The first n records of a list that pass a test, read a page at a time until they are found or the list ends.
async function firstMatching(tool, args, key, test, n, size = 50) {
  const found = [];
  for (let offset = 0, total = 1; offset < total && found.length < n; offset += size) {
    const p = await call(tool, {...args, limit: size, offset});
    total = p.total; found.push(...p[key].filter(test));
  }
  return found.slice(0, n);
}
const showMore = (list, shown, total, what) => shown < total ? el('div', {class: 'form-actions more'}, el('button', {type: 'button', 'data-action': 'show-more', 'data-list': list,
  onclick: () => { ui.pages[list] = (ui.pages[list] || 1) + 1; refresh(); }}, 'Show more ' + what + ' (' + shown + ' of ' + total + ' shown)')) : null;
let side = {playlists: [], library: [], follows: []};

// ---------- styling ----------
// The Host's content policy refuses style attributes and <style> elements; a constructed stylesheet is how an
// App adds CSS. It is adopted after /shared/style.css, so its rules win over the shared ones.
const CSS = `
:root{--deep:#06161b;--pane:#0d2228;--pane-2:#123039;--pane-3:#1a3d47;--hover:#1f4652;--line:#24474f;--ink:#eaf4f1;--soft-ink:#c3d6d2;--muted:#8fa9a5;--dim:#6c8682;--coral:#ff8a6b;--coral-2:#ffb199;--sea:#5ed3c3;--sand:#f2c879;--bad:#ff7b72;--ok:#7bd8a2;color-scheme:dark}
body{background:var(--deep);color:var(--ink)}
small,time,.muted{color:var(--muted)}
a{color:var(--ink)}
button{background:var(--pane-3);border-color:var(--line);color:var(--ink)}
button:hover{background:var(--hover);border-color:#3a6570}
input,select,textarea{background:var(--pane-2);border-color:var(--line);color:var(--ink)}
.primary{background:var(--coral);border-color:var(--coral);color:#1d0e09;font-weight:700;box-shadow:none}
.primary:hover{background:var(--coral-2);color:#1d0e09}
.danger{color:#ffb4ac;border-color:#6b3b39}
.danger:hover{background:#3c2422}
[hidden]{display:none!important}
#app{min-height:100vh}
.tp-shell{display:grid;grid-template-columns:300px minmax(0,1fr);gap:8px;padding:8px;min-height:100vh}
.tp-side{display:flex;flex-direction:column;gap:8px;min-width:0;position:sticky;top:8px;height:calc(100vh - 16px)}
.tp-panel{background:var(--pane);border-radius:10px}
.tp-brand{display:flex;align-items:center;gap:10px;padding:16px 18px 6px;text-decoration:none;color:var(--ink)}
.tp-mark{position:relative;display:block;width:30px;height:30px;border-radius:50%;background:var(--sea);overflow:hidden;flex-shrink:0}
.tp-mark::before{content:"";position:absolute;left:-6px;top:15px;width:24px;height:24px;border-radius:50%;background:var(--deep)}
.tp-mark::after{content:"";position:absolute;left:12px;top:12px;width:24px;height:24px;border-radius:50%;background:var(--coral)}
.tp-brand strong{font-size:20px;letter-spacing:-.03em;font-weight:750}
.tp-brand small{font-size:11px;color:var(--sea);letter-spacing:.08em;text-transform:uppercase;margin-top:3px}
.tp-nav{display:flex;flex-direction:column;padding:6px 10px 12px}
.tp-nav a{display:flex;align-items:center;gap:14px;padding:9px 10px;border-radius:6px;color:var(--soft-ink);text-decoration:none;font-weight:600;font-size:15px}
.tp-nav a:hover{color:var(--ink)}
.tp-nav a[aria-current=page]{color:var(--ink);background:var(--pane-2)}
.tp-nav .ico{width:22px;text-align:center;font-size:17px;color:var(--muted)}
.tp-nav a[aria-current=page] .ico{color:var(--sea)}
.tp-nav .sep{height:1px;background:var(--line);margin:6px 10px}
.tp-nav .nav-library{display:none}
.tp-lib{flex:1;display:flex;flex-direction:column;min-height:0}
.lib-head{display:flex;align-items:center;gap:8px;padding:14px 16px 6px}
.lib-head a{color:var(--soft-ink);text-decoration:none;font-weight:700;font-size:15px;margin-right:auto}
.lib-head button{width:32px;height:32px;padding:0;border-radius:50%;background:transparent;border:0;font-size:22px;line-height:1;color:var(--soft-ink)}
.lib-head button:hover{background:var(--pane-2)}
.chips{display:flex;flex-wrap:wrap;gap:8px;padding:6px 16px 10px}
.chips button,.chips a{border-radius:999px;padding:5px 12px;font-size:13px;background:var(--pane-2);border:0;color:var(--ink);text-decoration:none}
.chips [aria-pressed=true],.chips [aria-current=page]{background:var(--ink);color:var(--deep)}
.lib-list{flex:1;overflow:auto;padding:0 8px 10px}
.lib-item{display:grid;grid-template-columns:48px minmax(0,1fr);gap:12px;align-items:center;padding:7px 8px;border-radius:6px;text-decoration:none;color:var(--ink)}
.lib-item:hover{background:var(--pane-2)}
.lib-item[aria-current=page]{background:var(--pane-3)}
.lib-item strong{display:block;font-weight:600;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lib-item small{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lib-item[aria-current=page] strong{color:var(--sea)}
.cover{position:relative;display:block;width:48px;height:48px;border-radius:4px;overflow:hidden;flex-shrink:0;background:#0f3540;box-shadow:0 2px 8px #0006}
.cover{container-type:inline-size}
.cover img{display:block;width:100%;height:100%;object-fit:cover}
.cover .mosaic{display:grid;grid-template-columns:1fr 1fr;width:100%;height:100%}
.cover .mosaic[data-tiles="3"]{grid-template-rows:1fr 1fr}
.cover .mosaic[data-tiles="3"] img:last-child{grid-column:1 / -1}
.cover.blank,.cover.mark{display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#17505c,#0f3540)}
.cover.saved.mark{background:linear-gradient(135deg,#4b3f8f,#7be0c3)}
.cover .glyph{font-size:44cqw;line-height:1;color:#ffffffd9}
.cover .glyph.ini{font-size:34cqw;font-weight:700;letter-spacing:.02em}
.cover.round{border-radius:50%}
.cover.big{width:200px;height:200px;border-radius:6px;box-shadow:0 8px 40px #0008}
.cover.mid{width:140px;height:140px}
.cover.big.round,.cover.mid.round{border-radius:50%}
.tp-main{min-width:0;background:var(--pane);border-radius:10px;overflow:clip;display:flex;flex-direction:column}
.tp-foot{margin-top:auto;padding:18px 24px 28px;border-top:1px solid var(--line, #ffffff1a);color:var(--muted);font-size:12.5px;line-height:1.5}
.tp-foot p{margin:0;max-width:880px}
.tp-foot a{color:var(--soft-ink);text-decoration:underline}
.tp-head{position:sticky;top:0;z-index:5;background:var(--pane)}
.tp-top{display:flex;align-items:center;gap:10px;padding:12px 20px;background:var(--pane)}
.tp-search{flex:1;max-width:460px;display:flex;align-items:center;gap:8px;height:44px;padding:0 16px;border-radius:999px;background:var(--pane-2);border:1px solid transparent}
.tp-search:focus-within{border-color:var(--sea);background:var(--pane-3)}
.tp-search input{border:0;background:transparent;padding:0;height:100%;color:var(--ink)}
.tp-search input:focus-visible{outline:none}
.lens{position:relative;flex-shrink:0;width:14px;height:14px;border:2px solid var(--muted);border-radius:50%;margin-bottom:3px}
.lens::after{content:"";position:absolute;right:-5px;bottom:-5px;width:2px;height:6px;background:var(--muted);transform:rotate(-45deg)}
.tp-top .spacer{flex:1}
.icon-btn{display:grid;place-items:center;width:40px;height:40px;padding:0;border-radius:50%;background:var(--pane-2);border:0;color:var(--soft-ink);font-size:17px;text-decoration:none;flex-shrink:0}
.icon-btn:hover{background:var(--pane-3);color:var(--ink)}
.icon-btn[aria-current=page]{color:var(--sea)}
.refresh-btn{border-radius:999px;padding:8px 14px;background:var(--pane-2);border:0;font-weight:600;color:var(--soft-ink);flex-shrink:0}
.refresh-btn[aria-disabled=true],[data-waits]{opacity:.5;cursor:default}
dialog :is(button,input,textarea,select):disabled{opacity:.5;cursor:default}
.avatar-btn{display:flex;align-items:center;gap:8px;border-radius:999px;padding:3px 12px 3px 3px;background:var(--pane-2);border:0;flex-shrink:0}
.avatar-btn .who{font-weight:600;font-size:13px}
.av{display:inline-grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--coral);color:#1d0e09;font-weight:800;font-size:13px;flex-shrink:0}
.av[data-hue="1"]{background:var(--sea)}.av[data-hue="2"]{background:var(--sand)}.av[data-hue="3"]{background:#9fb1ff}.av[data-hue="4"]{background:var(--ok)}.av[data-hue="5"]{background:#e9a3d9}
.av.big{width:52px;height:52px;font-size:19px}
#status{min-height:26px;padding:3px 24px 4px;font-size:12px;color:var(--muted);background:transparent;height:auto}
#status[data-error=true]{color:#ffd0ca;background:#4a2422;padding:9px 24px;font-weight:500}
.tp-messages{background:var(--pane)}
.not-saved{padding:8px 24px 10px;font-size:12px;color:#ffd0ca;background:#4a2422;border-bottom:1px solid #6b3b39}
.not-saved ul{margin:0 0 8px;padding:0;list-style:none;overflow-wrap:anywhere}
.not-saved li+li{margin-top:5px}
.not-saved button{padding:3px 12px;font-size:12px}
.not-saved-foot{display:flex}.not-saved-foot .stop{margin-left:auto}
/* The short line for a list that is out of view takes no more room than the words had: it stands in their padding. */
.see-list{display:none;margin:0;padding:0 24px;font-size:11.5px;line-height:14px;font-weight:600;color:#ffd0ca;background:#4a2422}
.tp-messages[data-away] .see-list{display:block}
.tp-messages[data-away=alone] #status{position:absolute;width:1px;height:1px;min-height:0;padding:0;overflow:hidden;clip-path:inset(50%)}
.tp-messages[data-away=alone] .see-list{padding-block:6px}
.tp-messages[data-away=words] #status{min-height:0;padding-block:2px 0}
.tp-messages[data-away=words] .see-list{padding-bottom:2px}
.tp-messages[data-away=words]:has(#status:not([data-error])){display:flex;flex-wrap:wrap;align-items:center;min-height:26px;background:#4a2422}
.tp-messages[data-away=words] #status:not([data-error]){flex:1 0 auto;max-width:100%;padding-block:2px 0;color:var(--ink);background:transparent}
/* A control that is scrolled to lands clear of what stays at the top of the screen. */
.page :is(a,button,input,select,textarea,summary,label),.tp-foot a,.not-saved button{scroll-margin-top:var(--clear,0px)}
.page{flex:1;padding:6px 24px 64px;overflow:visible}
.page-title{font-size:30px;font-weight:800;letter-spacing:-.03em;margin:8px 0 6px}
.section{margin-top:28px}
.section>h3,.section-head h3{font-size:22px;font-weight:750;letter-spacing:-.02em;margin-bottom:12px}
.section-head{display:flex;align-items:baseline;gap:12px}
.section-head a{margin-left:auto;font-size:13px;color:var(--muted);font-weight:600;text-decoration:none;white-space:nowrap;flex-shrink:0}
.back-row{margin:6px 0 0}
.check{display:flex;align-items:center;gap:8px;font-size:14px}.check input{width:auto;flex-shrink:0}
.hero{display:flex;align-items:flex-end;gap:24px;margin:-6px -24px 0;padding:28px 24px 24px;background:linear-gradient(180deg,#1f5560 0%,#0d2228 100%)}
.hero[data-hue="0"]{background:linear-gradient(180deg,#6d3a35 0%,#0d2228 100%)}
.hero[data-hue="2"]{background:linear-gradient(180deg,#5f4a2a 0%,#0d2228 100%)}
.hero[data-hue="3"]{background:linear-gradient(180deg,#34386d 0%,#0d2228 100%)}
.hero[data-hue="5"]{background:linear-gradient(180deg,#523158 0%,#0d2228 100%)}
.hero.wash{position:relative;overflow:hidden;isolation:isolate}
.hero .wash-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(40px) saturate(1.25);opacity:.5;z-index:-1;transform:scale(1.4);pointer-events:none}
.hero .kind{font-size:13px;font-weight:600;color:var(--soft-ink)}
.hero h2{font-size:56px;font-weight:850;letter-spacing:-.045em;line-height:1.02;margin:6px 0 12px}
.hero h2.long{font-size:40px}
.hero .desc{color:var(--soft-ink);margin-bottom:8px;max-width:70ch}
.hero .meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;font-size:14px;color:var(--soft-ink)}
.hero .meta strong{color:var(--ink)}
.dot{color:var(--dim)}
.action-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:20px 0 8px}
.pill{display:inline-flex;align-items:center;gap:7px;border-radius:999px;padding:8px 16px;font-weight:700;background:transparent;border:1px solid #5b7d84;color:var(--ink);text-decoration:none;font-size:14px}
.pill:hover{border-color:var(--ink);background:transparent}
.pill.on{background:var(--sea);border-color:var(--sea);color:#06161b}
.pill.big{padding:12px 22px;font-size:15px}
.e{display:inline-grid;place-items:center;min-width:16px;height:16px;padding:0 3px;border-radius:2px;background:#bfd0cc;color:#06161b;font-size:10px;font-weight:800;line-height:1;vertical-align:1px;margin-right:6px}
.tag{display:inline-block;border-radius:4px;padding:1px 7px;font-size:11.5px;font-weight:600;background:var(--pane-3);color:var(--soft-ink)}
.tag.filtered,.tag.skip{background:#4d3a1d;color:var(--sand)}
.tag.clean{background:#1c4a3d;color:var(--ok)}
.tag.removed{background:#4a2422;color:#ffb4ac}
.tag.you{background:#1c4a45;color:var(--sea)}
.tracks{width:100%;border-collapse:collapse;font-size:14px;margin-top:6px;table-layout:fixed}
.tracks th{text-align:left;font-weight:500;font-size:13px;color:var(--muted);padding:8px 10px;border-bottom:1px solid var(--line)}
.tracks td{padding:7px 10px;vertical-align:middle;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--soft-ink)}
.tracks tbody tr:hover td{background:#ffffff0a}
.tracks td:first-child{border-radius:5px 0 0 5px}.tracks td:last-child{border-radius:0 5px 5px 0}
.tracks .n{width:44px;text-align:right;color:var(--muted)}
.tracks.results td{padding:8px 10px}
.tracks.results .cover{width:64px;height:64px;flex:none}
.tracks.results .t-row{gap:14px}
.tracks.results .kind-badge{width:160px;text-align:right}
.dur-inline{display:inline-block;min-width:40px;margin-left:8px;text-align:right;color:var(--soft-ink)}
.type-badge{display:inline-block;border-radius:4px;padding:2px 8px;background:var(--pane-3);color:var(--soft-ink);font-size:12px;font-weight:600}
.tracks .dur{width:72px;text-align:right}
.tracks .act{width:52px;text-align:right}
.tracks .date{width:130px}
.tracks .by{width:120px}
.t-title{display:flex;flex-direction:column;min-width:0}
.t-title strong{font-weight:500;color:var(--ink);font-size:15px;overflow:hidden;text-overflow:ellipsis}
.t-title small{font-size:13px;overflow:hidden;text-overflow:ellipsis}
.t-title a{text-decoration:none}.t-title a:hover{text-decoration:underline}
.tracks a{color:inherit}
.t-title small[data-marked]{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 4px}
[data-marked] .who{flex:1 1 64px;min-width:0;max-width:max-content;overflow:hidden;text-overflow:ellipsis}
[data-marked] .tag{flex:none}
:is(tr.skipped,tr.filtered) :is(td:not([data-marked]),[data-marked] :is(.cover,strong,.who)){opacity:.55}
tr.unavailable :is(td:not([data-marked]),[data-marked] :is(.cover,strong,.who)){opacity:.45}
tr.flash td{background:#5ed3c31f}
.menu-btn{width:32px;height:32px;padding:0;border-radius:50%;background:transparent;border:0;font-size:18px;line-height:1;color:var(--soft-ink)}
.menu-btn:hover{background:var(--pane-3)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}
.tile{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:8px;background:#ffffff08;text-decoration:none;color:var(--ink);min-width:0}
.tile:hover{background:#ffffff12}
.tile .cover{width:100%;height:auto;aspect-ratio:1}
.tile strong{font-weight:650;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.shelf .tile strong{white-space:normal;overflow-wrap:anywhere}
.tile small{font-size:12.5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bar{display:block;height:4px;border-radius:2px;background:#ffffff26;overflow:hidden;min-width:40px}
.bar>i{display:block;height:100%;background:var(--sea)}
.bar.store{height:8px;border-radius:4px}
.bar.store>i{background:var(--coral)}
.ep-list{display:flex;flex-direction:column}
.ep{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px;padding:16px 4px;border-top:1px solid var(--line)}
.ep:first-child{border-top:0}
.ep .date{font-size:12px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}
.ep h4{margin:2px 0 3px;font-size:16px;font-weight:650}
.ep h4 a{text-decoration:none}.ep h4 a:hover{text-decoration:underline}
.ep .notes{font-size:13.5px;color:var(--soft-ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:80ch}
.ep-state{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:8px;font-size:13px;color:var(--soft-ink)}
.ep-state .bar{width:90px}
.played{color:var(--ok);font-weight:600}
.dur-pill{display:inline-flex;align-items:center;gap:8px;border-radius:999px;padding:3px 12px;background:var(--pane-3);color:var(--sea);font-weight:700;font-size:13px}
.dur-pill .bar{width:44px}
.hero .date{display:block;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--soft-ink)}
.hero .show-link{display:inline-flex;gap:4px;align-items:center;color:var(--soft-ink);font-weight:600;text-decoration:none;margin-bottom:12px}
.hero .show-link:hover{color:var(--ink)}
.hero .meta a.artist-link{display:inline-flex;align-items:center;gap:8px}
.hero img.mini{width:24px;height:24px;object-fit:cover;flex-shrink:0;border-radius:4px}
.hero img.mini.round{border-radius:50%}
.hero .show-link img.mini{margin-right:4px}
.ep .side{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.ep.unavailable h4,.ep.unavailable .notes{opacity:.6}
.dl{font-size:12.5px;color:var(--sea);font-weight:600}
.dl.queued{color:var(--sand)}
.dl.needs{color:var(--bad)}
.card{background:var(--pane-2);border-radius:10px;padding:16px 18px}
.card+.card{margin-top:12px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.row{display:grid;grid-template-columns:32px minmax(0,1fr) auto;gap:10px 14px;align-items:center;padding:12px 6px;border-top:1px solid var(--line)}
.row:first-child{border-top:0}
.row .pos{font-weight:700;color:var(--muted);text-align:center}
.row.art{grid-template-columns:44px minmax(0,1fr) auto}
.row.art>.cover{width:44px;height:44px;border-radius:4px;box-shadow:none}
.notice>.cover{width:40px;height:40px;border-radius:4px;box-shadow:none}
.row strong{display:block;font-weight:600}
.row .acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.row .acts button{padding:5px 10px;border-radius:999px;font-size:12.5px}
.total{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:baseline;margin:6px 0 10px;color:var(--soft-ink)}
.total strong{font-size:20px;color:var(--ink)}
.banner{display:flex;gap:12px;align-items:flex-start;border-radius:10px;padding:12px 16px;margin:12px 0}
.banner p{flex:1}
.banner strong{display:block;margin-bottom:2px}
.banner.info{background:#123f4a;color:#cdeee9}
.banner.warn{background:#4a3a1a;color:#fbe3b3}
.banner.error{background:#4a2422;color:#ffd0ca}
.banner.ok{background:#1c4a3d;color:#c9f1da}
.inline-error{margin-top:10px;padding:10px 14px;border-radius:8px;background:#4a2422;color:#ffd0ca;font-weight:500}
.inline-error:empty{display:none}
/* Brought into view, it clears the sticky header above it. */
.inline-error{scroll-margin-bottom:12px}
.inline-error[data-box]{scroll-margin:var(--clear,0px) 0 12px}
.inline-error[data-box]:not(:last-child){margin-bottom:12px}
.empty{padding:40px 24px;text-align:center;color:var(--muted);background:#ffffff06;border:1px dashed var(--line);border-radius:10px}
.empty h3{margin-bottom:6px;color:var(--soft-ink);font-size:17px;font-weight:650}
.empty.boxed{max-width:480px;margin:40px auto;padding:44px 32px;border:0;border-radius:12px;background:var(--pane-2)}
.empty-ico{display:inline-flex;align-items:center;gap:4px;margin-bottom:14px;color:var(--sea);font-size:22px}
.empty-ico b{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:var(--sea);color:var(--deep)}
.empty .pill{margin-top:14px}
.queue-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin:6px 0 4px;padding:12px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);color:var(--muted);font-size:14px}
.queue-head .spacer{flex:1}
.queue-head .dot{color:var(--dim)}
.text-btn{background:none;border:0;padding:0;color:var(--soft-ink);font:inherit;font-weight:650;cursor:pointer}
.text-btn:hover{color:var(--ink);text-decoration:underline}
.qrow{grid-template-columns:48px minmax(0,1fr) auto auto;border-top:0;border-bottom:1px solid var(--line)}
.qrow small{color:var(--muted)}
/* As in Pocket Casts the title has a line to itself and the show and the queue facts share the line below it, so a row stays low. */
.qrow strong{display:block}
.qrow small{display:inline-block;margin-right:10px}
.qrow .ep-state{display:inline-flex;margin-top:0;vertical-align:baseline}
.qrow .q-when{color:var(--muted);font-size:13.5px;white-space:nowrap;text-align:right}
.qrow.drag-over{outline:2px dashed var(--sea);outline-offset:-2px}
.q-btn{display:inline-grid;place-items:center;width:32px;height:32px;padding:0;border-radius:50%;background:none;border:1px solid transparent;color:var(--soft-ink);font-size:16px}
.q-btn:hover{border-color:var(--line);color:var(--ink)}
.q-btn.ghost{color:var(--ok);border:0}
.q-btn.handle{cursor:grab;font-size:18px}
.queued-mark{color:var(--sea);font-size:13px;margin-right:6px}
.top-result{display:flex;align-items:center;gap:20px;padding:18px;border-radius:10px;background:var(--pane-2);text-decoration:none;color:var(--ink);max-width:560px}
.top-result strong{display:block;font-size:26px;font-weight:800;letter-spacing:-.01em}
.top-result small{color:var(--muted)}
.ep.with-art{display:grid;grid-template-columns:96px minmax(0,1fr);gap:16px;align-items:start}
.ep.with-art .cover{width:96px;height:96px}
.ep.art-row{grid-template-columns:minmax(0,1fr) 96px;align-items:start}
.ep.art-row .cover{width:96px;height:96px;grid-column:2;grid-row:1}
.ep.art-row .side{grid-column:2;grid-row:2;align-items:flex-end}
.ep.art-row>div:first-child{grid-row:1/span 2}
.ep.art-row .side{margin-top:-4px}
.col-episode{max-width:653px}
.shelf{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.shows-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
.plan-panel{margin:8px 0 20px}
.your-plan{position:relative;padding:44px 18px 16px;border-radius:8px;background:var(--pane-2)}
.your-plan .plan-tag{position:absolute;left:0;top:0;padding:4px 12px;border-radius:8px 0 8px 0;background:var(--pane-3);font-size:13px;font-weight:700}
.your-plan h3{font-size:30px;font-weight:800;letter-spacing:-.01em;margin-bottom:8px}
.your-plan p{margin:4px 0}
.promo-card{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:32px;align-items:center;margin:8px 0 20px;padding:32px;border-radius:10px;background:var(--pane-2)}
.promo-card h3{font-size:32px;font-weight:800;letter-spacing:-.02em;line-height:1.12;margin-bottom:14px}
.promo-card p{font-size:17px;line-height:1.45;color:var(--soft-ink);margin:0 0 20px;max-width:44ch}
.promo-photo{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px}
.plan-hero{position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;text-align:center;min-height:480px;margin:14px -24px 0;padding:32px 24px 76px}
.plan-hero-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
.plan-hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,#0d222826 0%,#0d22288c 55%,var(--pane) 100%)}
.plan-hero h2{font-size:56px;font-weight:850;letter-spacing:-.045em;line-height:1.05;margin:0 0 14px;color:#fff;text-shadow:0 2px 18px #0008}
.plan-hero p{font-size:17px;color:var(--ink);max-width:60ch;margin:0;text-shadow:0 1px 10px #0009}
.plan-hero+.plan-cards{position:relative;margin-top:-44px}
/* Without its photograph (the picture list did not load), the hero is a plain heading and the promo card one column. */
.plan-hero.bare{min-height:0;margin:6px 0 0;padding:8px 0 0;align-items:flex-start;text-align:left}
.plan-hero.bare::after{display:none}
.plan-hero.bare h2{font-size:30px;text-shadow:none}
.plan-hero.bare p{color:var(--muted);text-shadow:none}
.plan-hero.bare+.plan-cards{margin-top:28px}
.promo-card.bare{grid-template-columns:minmax(0,1fr)}
.plan-card .brand-line{display:block;font-size:13px;font-weight:700;color:var(--soft-ink);margin:6px 0 2px}
.plan-card h3{font-size:30px;font-weight:800;color:var(--coral-2)}
.plan-card hr{border:0;border-top:1px solid var(--line);margin:12px 0}
.plan-card .pill{display:block;text-align:center;margin-top:14px}
.release{grid-template-columns:48px minmax(0,1fr) auto 70px 0}
.form{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px 16px;max-width:760px}
.form .full{grid-column:1/-1}
.field{display:flex;flex-direction:column;gap:6px;font-size:13px}
.field>span{font-weight:600;color:var(--soft-ink)}
.choice{display:flex;flex-direction:column;gap:6px}
.choice label{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:8px;background:var(--pane-2);cursor:pointer}
.choice input{width:auto;margin-top:3px;flex-shrink:0}
.choice small{font-size:12.5px}
.form-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:16px;justify-content:flex-start}
.form-actions button,.btn{border-radius:999px;padding:8px 18px;font-weight:700}
.linkish{border:0;background:transparent;padding:0;color:var(--sea);text-decoration:underline;font-weight:600}
.kv{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:7px 18px;font-size:14px}
.kv dt{color:var(--muted)}.kv dd{margin:0;font-weight:500}
dialog{background:var(--pane-2);color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:22px 24px;max-width:520px;width:calc(100vw - 32px);box-shadow:0 18px 60px #000a}
dialog::backdrop{background:#020a0dcc;backdrop-filter:none}
dialog h2{font-size:22px;margin-bottom:10px}
dialog .sub{color:var(--muted);margin-bottom:14px}
dialog [data-press-again]{margin-top:12px}
:is(a,button,summary)[data-held]{outline:2px dashed var(--sand);outline-offset:2px}
dialog .close-x{position:absolute;top:12px;right:12px;width:34px;height:34px;border-radius:50%;padding:0;font-size:18px;line-height:1;background:transparent;border:0}
.menu{display:flex;flex-direction:column;gap:2px;margin:4px -8px 0}
.menu button,.menu a{display:flex;align-items:center;gap:12px;text-align:left;padding:10px 12px;border:0;border-radius:6px;background:transparent;color:var(--ink);text-decoration:none;font-weight:500}
.menu button:hover,.menu a:hover{background:var(--pane-3)}
.menu .ico{width:20px;text-align:center;color:var(--muted)}
.menu hr{border:0;border-top:1px solid var(--line);margin:4px 8px}
.devices{display:flex;flex-direction:column;gap:6px}
.devices button{display:grid;grid-template-columns:1fr auto;gap:2px 12px;text-align:left;padding:10px 12px;border-radius:8px}
.devices button small{grid-column:1/-1}
.plan-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}
.plan-card{display:flex;flex-direction:column;gap:8px;padding:20px;border-radius:12px;background:var(--pane-2);border:2px solid transparent}
.plan-card[data-current=true]{border-color:var(--sea)}
.plan-card h3{font-size:24px;font-weight:800}
.plan-card .price{font-size:18px;font-weight:700}
.plan-card ul{margin:4px 0 8px;padding-left:18px;color:var(--soft-ink)}
.plan-card .pill{align-self:flex-start;margin-top:auto}
.member{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:6px 16px;align-items:center;padding:14px 4px;border-top:1px solid var(--line)}
.member:first-child{border-top:0}
.member h4{margin:0;font-size:16px;font-weight:700}
.member .acts{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.switch{display:inline-flex;align-items:center;gap:10px;padding:6px 12px 6px 6px;border-radius:999px;background:var(--pane-3);border:0;font-size:13px;font-weight:600}
.switch::before{content:"";width:34px;height:20px;border-radius:999px;background:#4b6a6f;box-shadow:inset -14px 0 0 2px #4b6a6f,inset 0 0 0 2px #4b6a6f,inset -14px 0 0 12px #c3d6d2}
.switch[aria-checked=true]::before{background:var(--sea);box-shadow:inset 14px 0 0 2px var(--sea),inset 0 0 0 2px var(--sea),inset 14px 0 0 12px #06161b}
.lines{width:100%;border-collapse:collapse;font-size:14px}
.lines td{padding:8px 0;border-bottom:1px solid var(--line)}
.lines td:last-child{text-align:right;font-weight:600}
.lines tr.total-row td{border-bottom:0;font-size:16px}
.session-day{margin-top:22px}
.session-day>h4{font-size:15px;font-weight:700;margin:0 0 4px;color:var(--soft-ink)}
.session{display:grid;grid-template-columns:190px minmax(0,1fr) auto;gap:4px 16px;padding:10px 4px;border-top:1px solid var(--line);font-size:14px}
.session>.tag{align-self:start}
.session strong a{text-decoration:none}
.session .meta{font-size:12.5px;color:var(--muted)}
.hint{color:var(--sand);font-weight:600}
.cont{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.cont a{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:8px;background:#ffffff08;text-decoration:none;color:var(--ink)}
.cont a:hover{background:#ffffff12}
.t-row{display:flex;align-items:center;gap:12px;min-width:0}
.t-row .cover{width:40px;height:40px;border-radius:3px;box-shadow:none}
.t-row>div{min-width:0}
.cont a>div{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1}
.cont .cover{width:64px;height:64px}
.cont strong{font-weight:650}
.credit-list{display:flex;flex-direction:column;gap:2px;padding:6px 10px}
.text-credit{font-size:12.5px;margin-top:10px;max-width:90ch}
.credit-text{padding:4px 14px 12px}
.credit-row{display:flex;gap:14px;align-items:center;padding:8px 4px;border-bottom:1px solid var(--line)}
.credit-thumb{width:64px;height:64px;border-radius:4px;object-fit:cover;flex-shrink:0}
.credit-row p{font-size:14px;overflow-wrap:anywhere}
.credit-row small{color:var(--muted);font-size:12.5px;overflow-wrap:anywhere}
.credit-row .credit-changes{display:block;margin-top:2px}
.notice{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:4px 14px;align-items:center;padding:14px 4px;border-top:1px solid var(--line)}
.notice>.when{white-space:nowrap;color:var(--muted);font-size:12.5px;text-align:right}
.notice:first-child{border-top:0}
.notice .ico{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--pane-3);font-size:16px}
.notice[data-kind=playlist_edited] .ico{color:var(--sea)}
.notice[data-kind=payment_declined] .ico{color:var(--bad)}
.notice[data-kind=episode_published] .ico{color:var(--coral)}
.filters{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end;margin:6px 0 12px}
.filters .field{min-width:170px}
.chapters-box>summary{cursor:pointer;font-size:20px;font-weight:800;letter-spacing:-.02em;padding:6px 0;list-style-position:inside}
.chapters-box[open]>summary{margin-bottom:6px}
.chapters{list-style:none;margin:0;padding:0}
.chapters li{display:flex;gap:14px;padding:6px 0;border-top:1px solid var(--line)}
.chapters li:first-child{border-top:0}
.chapters time{width:64px;flex-shrink:0;font-variant-numeric:tabular-nums}
.read-only{margin-top:12px}
.store-line{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;font-size:13px;margin:8px 0 6px;color:var(--soft-ink)}
.who-list{display:flex;flex-direction:column;gap:2px;margin:10px 0}
.who-list div{display:grid;grid-template-columns:36px minmax(0,1fr);gap:10px;align-items:center;padding:6px 4px}
.who-list .av{width:30px;height:30px;font-size:12px}
/* Beside the sidebar there is not room for every column of a song table: the title keeps its place, and the others go first, the least needed before. A song's menu names them (trackMenu()). */
@media (max-width:1279px){.tracks .by{display:none}}
@media (max-width:1179px){.tracks .date{display:none}}
@media (min-width:861px) and (max-width:1099px){.tracks .alb{width:36%}}
@media (min-width:861px) and (max-width:1059px){.member{grid-template-columns:52px minmax(0,1fr)}.member .acts{grid-column:2;justify-content:flex-start}}
@media (max-width:979px){.tracks .alb{display:none}}
/* A song found by a search gives up its "Song" badge here, under the heading "Songs". Under 1280 px its "Clean version" mark, which tells it from its explicit twin, keeps its place, and the names beside it give way (below). */
@media (min-width:861px) and (max-width:1099px){.tracks.results .kind-badge{width:72px}.tracks.results .type-badge{display:none}}
/* A search row at full width keeps its names and marks on one line; there is room for both. */
@media (min-width:1280px){
.tracks.results tr:not(.skipped,.filtered,.unavailable) small[data-marked]{display:block}
.tracks.results tr:not(.skipped,.filtered,.unavailable) .who{display:contents}
}
@media (max-width:860px){
.tp-shell{display:block;padding:0}
/* The header scrolls away here; a refusal no form shows stays at the top of the screen (fail()). With no box of its own, the header lets the messages stick to the whole column. */
.tp-head{position:static;display:contents}
.tp-messages:is([data-away],:has(#status[data-pinned])){position:sticky;top:0;z-index:5}
#status[data-pinned]:not([data-error]){background:var(--pane-2);color:var(--ink);padding:9px 24px}
#status[data-pinned]:empty{display:none}
.tp-side{position:static;height:auto;gap:0}
.tp-side .tp-panel{border-radius:0}
.tp-brand{padding:12px 14px 4px}
.tp-nav{flex-direction:row;overflow-x:auto;gap:2px;padding:4px 8px 8px;scrollbar-width:none}
.tp-nav::-webkit-scrollbar{display:none}
.tp-nav a{flex-shrink:0;padding:7px 10px;font-size:13.5px;gap:7px}
.tp-nav .sep{display:none}
.tp-nav .nav-library{display:flex}
.tp-lib{display:none}
.tp-main{border-radius:0}
.tp-top{flex-wrap:wrap;padding:8px 12px;gap:8px}
.tp-search{order:3;max-width:none;flex-basis:100%;height:40px}
.avatar-btn .who{display:none}
.avatar-btn{padding:3px}
.page{padding:6px 14px 48px}
.hero{flex-direction:column;align-items:flex-start;gap:14px;margin:-6px -14px 0;padding:18px 14px}
.hero h2{font-size:32px}.hero h2.long{font-size:26px}
.cover.big{width:140px;height:140px}
.tracks .n{width:30px;padding-left:2px;padding-right:4px}
.tracks .dur{width:52px;padding-left:4px;padding-right:4px}
.tracks .act{width:40px;padding-left:2px;padding-right:2px}
.tracks td,.tracks th{padding-left:6px;padding-right:6px}
.tracks.results td{padding-left:6px;padding-right:6px}
.tracks.results .act{padding-left:2px;padding-right:2px}
.tracks.results .cover{width:48px;height:48px}
.tracks.results .t-row{gap:10px}
.tracks.results .kind-badge{width:52px}
.tracks.results .type-badge{display:none}
.tracks.results .dur-inline{min-width:0;margin-left:0}
.lines td:last-child{white-space:nowrap;padding-left:12px}
.shelf{grid-template-columns:repeat(2,minmax(0,1fr))}
.ep{grid-template-columns:minmax(0,1fr)}
.ep .side{flex-direction:row;align-items:center;justify-content:flex-start}
.row{grid-template-columns:26px minmax(0,1fr)}
.notice{grid-template-columns:40px minmax(0,1fr)}
.notice>.when{grid-column:2;text-align:left}
.row.art{grid-template-columns:40px minmax(0,1fr)}
.row.art>.cover{width:40px;height:40px}
.qrow{grid-template-columns:40px minmax(0,1fr) auto}
.qrow .q-when{display:none}
.promo-card{grid-template-columns:minmax(0,1fr);gap:18px;padding:20px 18px}
.promo-card h3{font-size:25px}
.promo-card p{font-size:15px;margin-bottom:16px}
.plan-hero{min-height:320px;margin:10px -14px 0;padding:24px 14px 52px}
.plan-hero h2{font-size:36px}
.plan-hero p{font-size:15px}
.plan-hero+.plan-cards{margin-top:-28px}
.row .acts{grid-column:2;justify-content:flex-start}
.row>.tag{grid-column:2;justify-self:start}
.member{grid-template-columns:44px minmax(0,1fr)}
.member .acts{grid-column:2;justify-content:flex-start}
.av.big{width:44px;height:44px}
.session{grid-template-columns:minmax(0,1fr)}
.session>.tag{justify-self:start}
.page-title{font-size:25px}
.kv{grid-template-columns:minmax(0,1fr)}
.kv dd{margin-bottom:6px}
}
/* Loading: another page shows placeholders in place of the page before it; the same page dims while it is read again. */
#app[aria-busy=true] .page>:not([data-loading]){opacity:.55;transition:opacity .2s .15s}
.loading-view{display:flex;flex-direction:column;gap:12px;padding-top:10px}
.sk{display:block;height:52px;border-radius:6px;background:linear-gradient(90deg,#ffffff08 0%,#ffffff17 50%,#ffffff08 100%);background-size:200% 100%;animation:sk 1.2s linear infinite}
.sk.sk-title{height:38px;width:38%;margin-bottom:14px}
@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.sk{animation:none}}
#status[data-warn=true]{color:var(--sand)}
.field .req{color:var(--muted);font-weight:400}
.tp-search{position:relative}
.search-note{position:absolute;left:18px;top:100%;margin:4px 0 0;font-size:12px;color:var(--sand);white-space:nowrap;background:var(--pane);padding:2px 6px;border-radius:4px;z-index:6}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- formatting: every time in the family's time zone ----------
// Tidepool's reads carry no time zone name. The family's billing calendar runs in its home zone's standard offset
// (family.get: each billing period starts at midnight, -08:00 for the Raman-Ellis family), so the page takes the home
// zone from that offset and shows every time in it, with its abbreviation: "Nov 22, 2026, 8:01 AM PST". A record's
// own offset, UTC and the browser's zone are never shown. Dates without a time (an album's release) stay plain dates.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const HOME_ZONES = {'-10:00': 'Pacific/Honolulu', '-09:00': 'America/Anchorage', '-08:00': 'America/Los_Angeles', '-07:00': 'America/Denver',
  '-06:00': 'America/Chicago', '-05:00': 'America/New_York', '-04:00': 'America/Halifax', '-03:30': 'America/St_Johns', '+00:00': 'Europe/London',
  '+01:00': 'Europe/Paris', '+02:00': 'Europe/Athens', '+05:30': 'Asia/Kolkata', '+09:00': 'Asia/Tokyo', '+10:00': 'Australia/Sydney'};
let homeZone = 'America/Los_Angeles';
const zoneFrom = periodStart => HOME_ZONES[/([+-]\d{2}:\d{2}|Z)$/.exec(periodStart || '')?.[1]?.replace('Z', '+00:00')] || homeZone;
const formats = new Map();
function parts(iso) {
  const t = Date.parse(iso || '');
  if (!/T\d{2}:\d{2}/.test(iso || '') || Number.isNaN(t)) return null;
  if (!formats.has(homeZone)) formats.set(homeZone, new Intl.DateTimeFormat('en-US', {timeZone: homeZone, weekday: 'long', year: 'numeric', month: 'numeric',
    day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'}));
  const p = Object.fromEntries(formats.get(homeZone).formatToParts(new Date(t)).map(x => [x.type, x.value]));
  return {y: +p.year, mo: +p.month, d: +p.day, h: p.hour, mi: p.minute, ap: p.dayPeriod, zone: p.timeZoneName, dow: p.weekday};
}
const clock = p => p.h + ':' + p.mi + ' ' + p.ap;
// "Nov 22, 2026, 8:01 AM PST" in the family's zone, whatever the browser's.
function when(iso, {year = true, date = true, time = true} = {}) {
  const p = parts(iso);
  if (!p) return /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? plainDate(iso) : iso || '';
  const d = MONTHS[p.mo - 1] + ' ' + p.d + (year ? ', ' + p.y : '');
  return date && time ? d + ', ' + clock(p) + ' ' + p.zone : date ? d : clock(p) + ' ' + p.zone;
}
const plainDate = ymd => {const [y, m, d] = ymd.split('-').map(Number); return MONTHS[m - 1] + ' ' + d + ', ' + y;};
const timeEl = (iso, opts) => el('time', {datetime: iso}, when(iso, opts));
// The calendar day of a time in the family's zone, as a key and as a heading.
const dayKey = iso => {const p = parts(iso); return p ? p.y + '-' + String(p.mo).padStart(2, '0') + '-' + String(p.d).padStart(2, '0') : '';};
function dayTitle(iso) { const p = parts(iso); return p ? p.dow + ', ' + MONTHS[p.mo - 1] + ' ' + p.d + ', ' + p.y : iso; }
// A range on one day shares its zone: "8:01 – 8:42 AM PST" reads "8:01 AM – 8:42 AM PST".
function span(from, to) {
  const a = parts(from), b = parts(to);
  if (!a || !b) return when(from, {date: false}) + ' – ' + when(to, {date: false});
  return (a.zone === b.zone ? clock(a) : clock(a) + ' ' + a.zone) + ' – ' + clock(b) + ' ' + b.zone;
}
// Text written by Tidepool (a notice, a refusal) can hold a raw time or date; show those as the page does.
const prose = text => String(text || '').replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})/g, m => when(m))
  .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, m => plainDate(m));
// Tidepool's record IDs. Text that holds one is not shown as it is.
const RECORD_ID = /\b(?:ep|tr|alb|art|show|pl|mem|person|dev|dl|ls|inv|invite|notice|fam|tidepool)-[a-z0-9][a-z0-9-]*\b/;
const pad = n => String(n).padStart(2, '0');
// Positions and track lengths read like a player: 3:47, 31:10, 1:02:50.
function mmss(s) {
  s = Math.max(0, Math.round(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? h + ':' + pad(m) + ':' + pad(x) : m + ':' + pad(x);
}
// Episode lengths read like a podcast app: 42 min, 1 hr 2 min.
function mins(s) {
  const m = Math.round((s || 0) / 60);
  return m >= 60 ? Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min';
}
// Totals of several items, as Spotify writes them: "23 min 10 sec", "1 hr 4 min".
function total(s) {
  s = Math.round(s || 0);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? h + ' hr ' + m + ' min' : m + ' min ' + x + ' sec';
}
// A size keeps its number and unit on one line (a no-break space), also where a phone's narrow line wraps.
const size = b => b >= 1e9 ? (b / 1e9).toFixed(Number.isInteger(b / 1e9) ? 0 : 2) + '\u00a0GB' : (b / 1e6).toFixed(1) + '\u00a0MB';
const money = cents => '$' + (cents / 100).toFixed(2);
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const label = text => String(text || '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
const listText = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);
const hue = id => [...String(id || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % 8;
const initials = name => String(name || '?').split(/[\s&]+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase();
// ---------- pictures ----------
// Photographs from Wikimedia Commons, stored in gui/public/img/ and served at /img/ (index.json says which file each
// album, artist and show has, with its alt text; credits.json and the Credits page give the source, author and licence).
// An artist shows a free portrait of the artist (Wikidata's image), and an album, which has no free cover, shows its artist's
// portrait; an artist with no free portrait shows initials. A show has a photograph chosen for it (never the publisher's
// logo). A song shows its album's picture, an episode its show's, a playlist a mosaic of its tracks' album pictures, and
// members are initials. The album and song headers also put the artist's portrait, small and round, before the artist's
// name, and the episode header the show's photograph before the show's name (mini). Two pages have a photograph chosen
// for the page (index.json "promos"), as Spotify's Premium pages do: the Family plan page's promo card and the plan
// chooser's hero.
let pics = {albums: {}, artists: {}, shows: {}, promos: {}};
const PIC_KIND = {album: 'albums', artist: 'artists', show: 'shows'};
const plArt = new Map(); // playlist ID -> its cover's album IDs (cover_album_ids of playlists.list and playlists.get)
const photo = (kind, id) => {
  const e = pics[PIC_KIND[kind]]?.[id];
  return e ? el('img', {src: '/img/' + e[0], alt: e[1], width: '256', height: '256', decoding: 'async'}) : null;
};
// A page's own photograph (place: family or plan), sized by its class; nothing when the index has none (no drawn tile).
const pagePhoto = (place, cls) => {
  const e = pics.promos?.[place];
  return e ? el('img', {src: '/img/' + e[0], alt: e[1], class: cls, decoding: 'async', 'data-page-photo': place}) : null;
};
// A small picture before a name in a header, as Spotify puts the artist's round picture before the artist's name on an
// album or song, and Apple Podcasts the show's artwork before the show's name on an episode: the record's own credited
// photograph, and nothing when it has none (no drawn tile). Its alt text is empty, since the name beside it says what it is.
const mini = (kind, id) => {
  const p = photo(kind, id);
  if (!p) return null;
  p.alt = ''; p.className = 'mini' + (kind === 'artist' ? ' round' : ''); p.dataset.mini = kind;
  return p;
};
// kind: album, show, playlist, artist or saved. Saved tracks and a playlist with no pictured album yet get a drawn mark
// (a heart, a note: class mark); an album, artist or show without a picture would get a plain tile with its initials
// (class blank), which no record has, since every artist in the catalogue has a portrait.
function cover(id, title, kind, cls = '') {
  let inner = null;
  if (kind === 'playlist') {
    // Distinct pictures only (two albums of one artist share its portrait; an album with no picture is skipped): 4 make a
    // grid, 3 a pair above a wide tile, 2 two halves; one picture is never repeated within a cover.
    const files = [...new Map((plArt.get(id) || []).map(x => pics.albums?.[x]).filter(Boolean).map(e => [e[0], e])).keys()].slice(0, 4);
    const albumOfFile = f => (plArt.get(id) || []).find(x => pics.albums?.[x]?.[0] === f);
    inner = files.length >= 2 ? el('span', {class: 'mosaic', 'data-tiles': String(files.length)}, ...files.map(f => photo('album', albumOfFile(f)))) : files.length ? photo('album', albumOfFile(files[0])) : null;
  } else if (kind !== 'saved') inner = photo(kind, id);
  const named = !inner && ['album', 'artist', 'show'].includes(kind) && title;
  const missing = inner ? '' : ['album', 'artist', 'show'].includes(kind) ? ' blank' : ' mark';
  return el('span', {class: 'cover ' + kind + missing + (cls ? ' ' + cls : ''), 'data-cover': kind},
    inner || el('span', {class: 'glyph' + (named ? ' ini' : ''), 'aria-hidden': 'true'}, named ? initials(title) : kind === 'saved' ? '♥' : '♪'));
}
const avatar = (m, cls = '') => el('span', {class: 'av ' + cls, 'data-hue': String(hue(m?.member_id || m?.person_id) % 6), 'aria-hidden': 'true'}, initials(m?.display_name || m?.name));
const eBadge = () => el('span', {class: 'e', title: 'Explicit', 'aria-label': 'Explicit'}, 'E');
// A progress or storage bar. Widths are set through the element's style property; the content policy refuses
// style attributes.
function bar(fraction, cls = '') {
  const fill = el('i');
  fill.style.width = (Math.max(0, Math.min(1, fraction || 0)) * 100).toFixed(1) + '%';
  return el('span', {class: 'bar ' + cls, role: 'img', 'aria-label': Math.round((fraction || 0) * 100) + '%'}, fill);
}
const memberName = id => fam?.members.find(m => m.member_id === id)?.display_name || label(String(id || '').replace(/^mem-/, ''));
// Parses 31:10, 1:02:03 or a number of minutes into seconds; null when it is not a time.
function parsePosition(text) {
  const t = String(text || '').trim();
  if (/^\d+$/.test(t)) return Number(t) * 60;
  const m = /^(?:(\d+):)?(\d{1,3}):(\d{2})$/.exec(t);
  return m && Number(m[3]) < 60 ? (Number(m[1] || 0) * 3600) + Number(m[2]) * 60 + Number(m[3]) : null;
}

// ---------- Host connection ----------
// Another session's link was opened in this tab (start()): while the Host answers it, nothing else is sent or answered here;
// and once the page is to be loaded anew (replaced), this one never sends, says or draws anything again.
let opening = null;
const stillHere = async url => { if (opening && url !== '/session') await opening; if (replaced) await new Promise(() => {}); };
async function request(url, method = 'GET', value) {
  await stillHere(url);
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { await stillHere(url); throw Object.assign(Error('The connection to Tidepool dropped before it answered.'), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => ({}));
  await stillHere(url);
  // Two session refusals, never retried and never shown in the Host's own words. 403 "Invalid request token": the browser's
  // session changed under the page (the access link was opened again, in another tab), so a reload picks up the new one.
  // 401 ("Access link required", "Open the access link printed by the Host"): the Host has no session for this browser any
  // more (it was restarted, or the session ended), so only the access link the Host printed opens the page again. The same
  // holds when /session refuses an access link (403): it is an earlier one, from before the Host was restarted.
  if (r.status === 403 && out.error === 'Invalid request token') throw Object.assign(Error(MESSAGES.session_expired), {code: 'session_expired', detail: ''});
  if (r.status === 401 || url === '/session' && r.status === 403) throw Object.assign(Error(MESSAGES.access_link), {code: 'access_link', detail: ''});
  // Any other refusal by the Host is said in the page's own words; the Host's text is kept out of sight (in `detail`,
  // which only the lock check reads, never the page).
  if (!r.ok) throw Object.assign(Error(r.status === 403 ? HOST_FORBIDDEN : UNKNOWN), {code: 'http_' + r.status, detail: String(out.error || '')});
  return out;
}
// Plain wording for every refusal Tidepool and Core can return; explain() adds what the page knows.
// What the page says when Tidepool stays locked by another app past the retry budget.
const BUSY = 'Tidepool is busy right now (another app is using it). Try again in a moment.';
const MESSAGES = {
  stale_version: 'Something changed since this page was loaded (on another device, by your assistant, a family member or time passing). The page now shows the current state: check it, then try again.',
  connection_lost: 'The connection to Tidepool dropped before it answered.',
  session_expired: 'Your session expired. Reload the page to continue.',
  access_link: 'Your session has ended. Open Tidepool again from your link.',
  not_found: 'Tidepool has no such item, or it is not available to this account yet.',
  unavailable: 'This item is no longer available in Tidepool. It stays in your history, but it can’t be queued, saved or downloaded.',
  forbidden: 'Your account can’t make this change.',
  invalid_position: 'That position is past the end of the episode.',
  storage_full: 'There isn’t enough Tidepool storage left on that device. Remove some downloads first.',
  offline_check_overdue: 'That device has been offline for more than 30 days. Connect it to the internet so it checks in, then download. Nothing was downloaded.',
  too_many_members: 'That plan has fewer places than your family has members and open invitations.',
  already_member: 'That person is already a member of your family plan.',
  already_invited: 'That person already has an open invitation.',
  no_pending_change: 'No plan change is scheduled, so there is nothing to cancel.',
  payment_due: 'A payment is overdue on this plan. Upgrades are paused until it is paid, and after the 7-day grace period so are downloads.',
  list_version_mismatch: 'This list changed since the page was loaded. The page now shows the current list: check it, then try again.',
  invalid_arguments: 'Tidepool couldn’t accept that: something is missing or not valid.',
  permission_denied: 'This page can read Tidepool but can’t make changes.',
  idempotency_conflict: 'This request was already used for a different change. Try again.',
  not_collaborator: 'Only the playlist’s owner and its collaborators can change its songs.',
  busy: BUSY
};
// A refusal the page has no words for (Core's own, such as internal_error after a handler failed, or one Tidepool may
// add later) is never shown in the words it came with: Core's words ("App handler failed", "internal_error", "MCP
// request …") and the Host's never reach the page. Core rolls back a call it could not complete, so nothing changed. An
// error of the Host proves nothing about a write, so for one these words are never used (isLost()).
const UNKNOWN = 'Tidepool couldn’t complete that, and nothing was changed.';
const HOST_FORBIDDEN = 'Tidepool doesn’t allow this page to do that.';
// Tidepool's own wording of a refusal is kept (explain() uses it) unless it is Core's.
const CORE_TEXT = /App handler failed|internal_error|MCP request|inputSchema|outputSchema|request_id|Arguments do not match/i;
// Core's file lock gives up after 2.5 s while another client (an Agent making back-to-back reads) holds it. The Host
// then answers 400 "App is locked" (Core's -32001), 400 "MCP request timed out" (its own wait for Core), 400 "Tool
// discovery failed" (its own tools/list timed out on /api/tools), or 403 "Business operation not permitted" for a tool
// this page discovered (the same on /api/call).
// None committed anything. Reads and tool discovery are retried with exponential backoff and jitter, about 7 s in
// all; a write refused this way is resent automatically at most four times, with the same arguments and so the same
// request ID (Tidepool applies it once). That automatic resend is this page's own (added with the retry standard); a
// write the person retries after a lost response is the same request too. A 403 for a tool the page did not discover is
// never retried, and nor is 403 "Invalid request token" (the page says the session expired and to reload) or a 401 (the
// Host was restarted: the page says to open the access link the Host printed). When the budget runs out the page says
// Tidepool is busy, never the Host's own text.
const READ_BACKOFF_MS = [400, 900, 1800, 3500], WRITE_BACKOFF_MS = [200, 400, 800, 1600];
const lockRefusal = (e, name) => (e.code === 'http_400' && /App is locked|-32001|Tool discovery failed|MCP request timed out/.test(e.detail || ''))
  || (e.code === 'http_403' && e.detail === 'Business operation not permitted' && !!name && !!tools && tools.has(name));
const pause = ms => new Promise(done => setTimeout(done, ms));
async function retrying(label, attemptFn, refused, schedule) {
  for (let attempt = 0; ; attempt++) {
    try { return await attemptFn(); } catch (e) {
      if (!refused(e)) throw e;
      if (attempt >= schedule.length) throw Object.assign(Error(BUSY), {code: 'busy', detail: ''});
      console.info('Tidepool retried ' + label + ' after a lock refusal (' + e.code + ')');
      await pause(schedule[attempt] + Math.round(Math.random() * 250));
    }
  }
}
const discoverTools = () => retrying('tool discovery', () => request('/api/tools'), e => lockRefusal(e, null), READ_BACKOFF_MS);
async function call(name, args = {}) {
  const write = WRITES.some(k => T[k] === name);
  const r = await retrying(name, () => request('/api/call', 'POST', {name, arguments: args}), e => lockRefusal(e, name), write ? WRITE_BACKOFF_MS : READ_BACKOFF_MS);
  if (/App is locked/.test(r.message || '')) throw Object.assign(Error(BUSY), {code: 'busy', detail: ''});
  if (!['ok', 'committed', 'ready'].includes(r.status)) {
    const known = Object.hasOwn(MESSAGES, r.status);
    throw Object.assign(Error(known ? MESSAGES[r.status] : UNKNOWN), {code: String(r.status || 'error'), detail: known && !CORE_TEXT.test(r.message || '') ? r.message : ''});
  }
  return r;
}
const can = name => tools.has(name);
const writable = () => WRITES.some(can);
const isManager = () => me && fam && me.member_id === fam.manager_member_id;
const manager = () => fam.members.find(m => m.member_id === fam.manager_member_id);

// ---------- routing: #/<view>/<arg>/<arg> (the Host refuses query strings) ----------
// An address with a malformed escape (#/artist/%E0%A4%A) is no page: it is marked, never thrown, so the page shows
// Not found and the next click works.
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  try {
    const [view, ...args] = parts.map(decodeURIComponent);
    return {view: view || 'home', args};
  } catch { return {view: parts[0] || 'home', args: [], malformed: true}; }
}
// Views that show one record: an address without its ID (#/album/) is no page.
const ID_VIEWS = ['playlist', 'album', 'artist', 'track', 'show', 'episode', 'member'];
const LIBRARY_FILTERS = ['all', 'playlists', 'albums', 'podcasts'];
// Values taken from the address are checked against the tools' schemas before any read. Every ID follows the
// schemas' pattern, so an ID that cannot be one is Not found with no read. How many parts each view takes after its
// name: a tab, filter or part the page does not have shows the page as usual, with a note saying so (addressNote()).
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
const ARITY = {home: 0, search: 2, library: 1, saved: 0, playlist: 2, 'playlist-new': 0, album: 1, artist: 1, track: 1, show: 1, episode: 1,
  upnext: 0, downloads: 0, history: 0, notifications: 1, family: 0, member: 1, plan: 1, credits: 0};
// catalog.search takes at most 200 characters (tools.json); both search boxes stop there, and a longer search in an
// address is said in the page's own words instead of being sent. Counted in UTF-16 units, as the runtime's schema
// validator and the browser's maxlength count them (a character outside the Basic Multilingual Plane counts two).
const QUERY_MAX = 200, TOO_LONG = 'A search can be at most ' + QUERY_MAX + ' characters.';
// The caps of the other text fields, from the same schemas (playlists.create and update_settings), and the largest
// position progress.set takes (86,400 s).
const NAME_MAX = 100, DESC_MAX = 300, POSITION_MAX = 86400;
// A text field stops at its tool's limit (maxlength) and, when it gets there, says so in the page's own words in
// `note` (a typed or pasted text longer than the limit is cut there by the browser).
function capped(input, max, message, note) {
  const hides = note.hidden;
  input.setAttribute('maxlength', String(max));
  input.addEventListener('input', () => {
    if (input.value.length >= max) {
      const said = note.dataset.code === 'at_limit';
      clearMessages(); note.textContent = message; note.dataset.code = 'at_limit'; note.hidden = false; note.limitOf = input;
      // Brought on screen when it first appears; the browser itself brings the field back when typing goes on.
      if (!said) showLine(note);
    }
    // Typing in another field that shares the line leaves the note.
    else if (note.dataset.code === 'at_limit' && note.limitOf === input) { note.textContent = ''; delete note.dataset.code; note.hidden = hides; }
  });
  return input;
}
// The read of the record the address names (the album, playlist, show, episode, artist, song, member or plan). Only
// its refusal, not_found or invalid_arguments (an ID Tidepool cannot read), makes the address Not found; any other
// refused read or write leaves the page standing (refresh()).
const own = promise => promise.catch(e => { throw Object.assign(e, {own: true}); });
const noRecord = message => Object.assign(Error(message), {code: 'not_found', own: true});
// A refusal about the page as a whole (busy, the session) is shown as a page, never in place.
const pageLevel = e => ['busy', 'session_expired', 'access_link'].includes(e.code);
// Why an address is no page, or null when it names one.
function noPage(r) {
  if (r.malformed || !Object.hasOwn(VIEWS, r.view)) return 'Tidepool has no such page.';
  if (ID_VIEWS.includes(r.view) && !r.args[0]) return 'This link is missing the item it points to.';
  if (ID_VIEWS.includes(r.view) && !ID_PATTERN.test(r.args[0])) return 'Tidepool has no such item.';
  return null;
}
// A part of the address this page does not have: the page shows its usual view (r.args is set to it) and says so.
function addressNote(r) {
  let note = '';
  const extra = r.args.slice(ARITY[r.view]);
  if (extra.some(Boolean)) { r.args = r.args.slice(0, ARITY[r.view]); note = 'Part of this address is not part of this page, so the page shows as usual.'; }
  if (r.view === 'search' && r.args[1] && !SEARCH_TYPES.some(x => x[0] === r.args[1])) { r.args[1] = 'all'; note = 'Search has no such kind of result, so it shows All.'; }
  if (r.view === 'library' && r.args[0] && !LIBRARY_FILTERS.includes(r.args[0])) { r.args[0] = 'all'; note = 'Your Library has no such section, so it shows everything.'; }
  if (r.view === 'notifications' && r.args[0] && !NOTICE_FILTERS.some(x => x[0] === r.args[0])) { r.args[0] = 'all'; note = 'Notifications has no such filter, so it shows All.'; }
  if (r.view === 'playlist' && r.args[1] && r.args[1] !== 'settings') { r.args[1] = ''; note = 'This playlist has no such part, so the playlist shows as usual.'; }
  return note;
}
const hashOf = (...xs) => '#/' + xs.filter(x => x != null && x !== '').map(encodeURIComponent).join('/');
let scrollNext = true;
// ---------- the place on each page, and what was typed there ----------
// Each entry of the tab's history keeps its place: how far it was scrolled, its open parts and the link last used. Back and
// Forward come to an entry that has one; a new address opens at the top. The browser's own scroll restoration is off, since
// a page is drawn only after its reads.
history.scrollRestoration = 'manual';
const places = new Map();
let entry = null, entryHash = null, arrival = null, backFocus = null;
// What a person typed in a form that saves something, and did not save, is kept when they leave its page (Cancel, a link,
// Back), and is there again when that page is opened: put back field by field, as in a redraw (putBack()). The form then
// says so and offers to start over. Search boxes and filters are not kept. drafts: address -> its unsaved choices.
const drafts = new Map();
let sentForm = null;   // the form a write has just saved: it holds nothing unsaved
const savingForms = () => [...page.querySelectorAll('form[data-form]:has([data-write])')].map(f => f.dataset.form);
const typedHere = () => { const forms = savingForms(); return unsavedChoices(sentForm).filter(c => forms.includes(c.key)); };
// Once a write of a form is made, its draft goes, unless something else was typed after it was sent: that is not saved.
function forgetDraft(job) {
  const rest = (drafts.get(job.hash) || []).filter(c => {
    const own = c.key === job.form && c.sent.find(x => x.typed === job.typed);
    return c.key !== job.form || (own && c.fields.some(x => !sameEntry(x.name, x.value, own.fields[x.name])));
  });
  if (rest.length) drafts.set(job.hash, rest); else drafts.delete(job.hash);
}
// Called as a page is left, while it is still drawn.
let leftTyped = false, keptEpoch = null, startedOver = false, orphans = [], replaced = false, textGone = '';
function leave() {
  leftTyped = false;
  if (!entry || shownRoute !== entryHash || page.querySelector(STATE_PAGES + ', [data-loading]')) return;
  const x = document.activeElement;
  places.set(entry, {y: Math.max(0, window.scrollY - room.above), open: openDetails(), focus: x && /^(A|BUTTON|SUMMARY)$/.test(x.tagName) ? focusKey(x) : null});
  if (!savingForms().length) return;
  const typed = typedHere();
  leftTyped = typed.length > 0;
  if (typed.length) drafts.set(entryHash, typed); else drafts.delete(entryHash);
}
function arrive() {
  const id = history.state?.tidepool;
  arrival = places.get(id) || null; scrollNext = !arrival;
  entry = id || crypto.randomUUID(); entryHash = location.hash;
  if (!id) history.replaceState({tidepool: entry}, '');
}
// A reload keeps the places and what was typed.
window.addEventListener('pagehide', () => { if (replaced) return; leave(); if (keptEpoch != null) store(KEPT_PAGE, {epoch: keptEpoch, refused: [...refusals], places: [...places].slice(-60), drafts: [...drafts].map(([k, v]) => [k, v.map(c => ({...c, fields: c.fields.map(x => ({...x, names: [...x.names]}))}))])}); });
function takeKept() {
  const p = stored(KEPT_PAGE), w = stored(KEPT_WRITE), a = stored(KEPT_ASIDE);
  store(KEPT_PAGE);
  if (a && !aside.length) aside = a.jobs.map(thaw);
  // A write from another session of the Host, open or given up, is never sent in this one, as this may be another run: its
  // request is dropped here. Only what it was is kept (KEPT_GONE), also over a reload, until the page has said it once.
  const gone = raw(KEPT_GONE)?.gone || [], left = [...(a ? [] : raw(KEPT_ASIDE)?.jobs.map(job => [KEPT_ASIDE, job]) || []), ...(w || !raw(KEPT_WRITE) ? [] : [[KEPT_WRITE, raw(KEPT_WRITE).job]])];
  for (const [key, job] of left) for (const j of [...lostBefore(job).reverse(), job]) gone.push({member: raw(key).member, what: whatOf(j.steps[j.at]?.tool)});
  if (gone.length) { orphans = gone; store(KEPT_GONE, {gone}); }
  if (!a) store(KEPT_ASIDE);
  if (!w) store(KEPT_WRITE);
  if (p && !pageVersion) { keptEpoch = p.epoch; for (const [k, v] of p.refused || []) refusals.set(k, v); for (const [k, v] of p.places) places.set(k, v); for (const [k, v] of p.drafts) drafts.set(k, v.map(c => ({...c, fields: c.fields.map(x => ({...x, names: new Map(x.names)}))}))); }
  if (w && !unknown && !busy) { unknown = thaw(w.job); keptEpoch ??= unknown.version.epoch; }
}
// The browser's own question before the tab is loaded again, only where something would be lost: when the browser refuses
// the storage that keeps typed text and an open write across a reload.
const canStore = () => { try { sessionStorage.setItem('tidepool.probe', '1'); sessionStorage.removeItem('tidepool.probe'); return true; } catch { return false; } };
window.addEventListener('beforeunload', e => { if (!replaced && !canStore() && (busy || unknown?.said === 'unknown' || drafts.size || typedHere().length)) e.preventDefault(); });
// The same note after a write was settled under newer text.
const keptNote = name => { if (!page.querySelector('[data-draft="' + name + '"]') && keptForms.get(name)?.kept) draftNotes([[name, keptForms.get(name)]]); };
const KEPT_THERE = ' What you typed on the page before is kept there; it is not saved.';
function draftNotes(forms) {
  for (const [name, {kept}] of forms) if (kept) still(() => formNamed(name).prepend(el('div', {class: 'banner info full', role: 'note', 'data-draft': name}, el('p', {}, 'What you typed here before is still in the form. It is not saved. ',
    el('button', {type: 'button', class: 'text-btn', 'data-action': 'start-over', onclick: () => { dirty = false; refresh({fresh: name}); }}, 'Start over')))));
}
// An access link (#access=…) pasted into a tab that is already open changes only the fragment, so the page does not load
// again: the session is opened here, as it is when the page starts.
// A page change (a link, Back or Forward) closes an open menu or dialog first, without its action: a confirmation never
// acts on a page it was not opened on.
window.addEventListener('hashchange', () => {
  leave(); arrive();
  if (dialog.open) { dialog.onclose = null; dialog.replaceChildren(); dialog.close(); }
  if (accessToken()) start(); else refresh();
});
// A real link (it can be opened in a new tab); a plain click on the current route refreshes it.
function link(path, attrs, ...children) {
  const href = hashOf(...path);
  return el('a', {href, ...attrs, onclick: e => {
    if (e.currentTarget.dataset.waits === 'answer') return e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (dialog.open) dialog.close();
    if (location.hash === href) refresh(); else location.hash = href;
  }}, ...children);
}
// After a write, move to the page that shows its result without a second render from hashchange.
async function navigate(path) {
  const href = hashOf(...path);
  if (location.hash !== href) { leave(); history.pushState(null, '', href); arrive(); }
  return refresh({keepStatus: true, own: true});
}

// ---------- layout: sidebar (Home, Search, Your Library), top bar, status, then the page ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
// Changes that were refused, or not sent, and that nobody has dismissed (refuse()), stand at the top of the page, in it,
// and scroll away with it. Only the status line stays on the screen; while the list is out of view, seeList says so there.
const dismissList = el('button', {type: 'button', 'data-action': 'dismiss-refusals', onclick: () => dismiss()}, 'Dismiss');
const stopButton = el('button', {type: 'button', class: 'stop', 'data-action': 'stop-checking', 'data-write': '', ...POPUP, onclick: () => stopChecking()}, 'Stop checking');
const notSaved = el('section', {class: 'not-saved', 'aria-label': 'Not saved', 'data-refusals': '', hidden: ''}, el('ul', {}), el('div', {class: 'not-saved-foot'}, dismissList));
const seeList = el('p', {class: 'see-list', 'data-see-list': ''});
const messages = el('div', {class: 'tp-messages'}, status, seeList);
// Empty space above and below the page, for what the page cannot be scrolled by (steady()).
const roomAbove = el('div', {'aria-hidden': 'true', 'data-room': 'above'}), roomBelow = el('div', {'aria-hidden': 'true', 'data-room': 'below'});
const nav = el('nav', {class: 'tp-nav', 'aria-label': 'Tidepool'});
const libHead = el('div', {class: 'lib-head'});
const libChips = el('div', {class: 'chips', role: 'group', 'aria-label': 'Show in Your Library'});
const libList = el('div', {class: 'lib-list', 'data-library': ''});
const searchNote = el('p', {class: 'search-note', role: 'status', 'data-search-note': '', hidden: ''});
const searchBox = capped(el('input', {type: 'search', name: 'query', placeholder: 'Search songs, albums, artists and podcasts', 'aria-label': 'Search Tidepool'}), QUERY_MAX, TOO_LONG, searchNote);
const searchForm = el('form', {class: 'tp-search', role: 'search', onsubmit: e => {
  e.preventDefault(); searchNote.hidden = true; delete searchNote.dataset.code;
  location.hash = hashOf('search', searchBox.value.trim());
}}, el('span', {class: 'lens', 'aria-hidden': 'true'}), searchBox, searchNote);
const bell = el('a', {class: 'icon-btn', href: '#/notifications', 'aria-label': 'Notifications', title: 'Notifications', 'data-action': 'notifications'}, '♪');
const accountBtn = el('button', {type: 'button', class: 'avatar-btn', 'data-action': 'account', ...POPUP, onclick: () => accountDialog()});
const page = el('main', {class: 'page', id: 'page'});
// Every page ends with the credits: the pictures' sources and licences, and the catalogue's sources (Hacker Public Radio's
// shows are CC BY-SA, so their credit is on every page, beside each episode's host). A link in the page itself, so it is
// there at every width (the sidebar's link scrolls out of the narrow navigation bar).
const foot = el('footer', {class: 'tp-foot', 'data-footer': ''},
  el('p', {}, 'Pictures: Wikimedia Commons, each under its own licence. Catalogue: MusicBrainz and Wikidata (CC0), NASA podcasts (public domain), Hacker Public Radio (CC BY-SA 4.0). ',
    el('a', {href: '#/credits', 'data-footer-credits': ''}, 'Credits')));
// Add puts a song in the table above the songs found, which stay where they are on the screen: the next Add is pressed there.
const firstFound = () => page.querySelector('[data-result]');
const paint = (...xs) => {
  const go = () => page.replaceChildren(...xs.flat().filter(x => x != null && x !== false));
  if (byItself && shownRoute === location.hash) still(() => { const open = openDetails(); go(); reopen(open); });
  else if (writeKey?.sel.includes('[data-add=') && firstFound()) steady(go, from(firstFound)); else scrollOwn(go);
};
// A view paints only for the read that is still current (r.live, set by refresh()): a read overtaken by a newer one (a
// link followed, Refresh, a write's own read), or a background re-read when a write has started since, paints nothing,
// however late its answers come. Each view reads first and paints once, at its end.
const draw = (r, ...xs) => { if (r?.live && !r.live()) return; r?.before?.(); paint(...xs); };
const dialog = el('dialog', {'aria-labelledby': 'dialog-title'});
root.replaceChildren(el('div', {class: 'tp-shell'},
  el('aside', {class: 'tp-side'},
    el('div', {class: 'tp-panel'},
      link(['home'], {class: 'tp-brand', 'aria-label': 'Tidepool home'}, el('span', {class: 'tp-mark', 'aria-hidden': 'true'}),
        el('span', {}, el('strong', {}, 'Tidepool'), el('small', {}, 'Audio'))),
      nav),
    el('section', {class: 'tp-panel tp-lib', 'aria-label': 'Your Library'}, libHead, libChips, libList)),
  el('div', {class: 'tp-main'},
    el('div', {class: 'tp-head'}, el('header', {class: 'tp-top'}, searchForm, el('span', {class: 'spacer'}),
      el('button', {type: 'button', class: 'refresh-btn', 'data-action': 'refresh', 'aria-disabled': busy ? 'true' : undefined, onclick: () => { if (!busy) refresh({force: true}); }}, '↻ Refresh'), bell, accountBtn),
    messages), notSaved, roomAbove, page, foot)), roomBelow, dialog);
const NAV = [['home', '⌂', 'Home'], ['search', '⌕', 'Search'], ['library', '▤', 'Your Library', 'nav-library'], null,
  ['upnext', '≡', 'Up Next'], ['downloads', '↓', 'Downloads'], ['history', '◷', 'History'], null, ['family', '◎', 'Family plan'], ['credits', '©', 'Credits']];
const SECTION_OF = {playlist: 'library', album: 'library', artist: 'search', track: 'search', saved: 'library', show: 'library', episode: 'library',
  'playlist-new': 'library', member: 'family', plan: 'family', credits: 'credits'};
function renderChrome(r) {
  const current = SECTION_OF[r.view] || r.view;
  nav.replaceChildren(...NAV.map(x => x ? link([x[0]], {class: x[3] || '', 'aria-current': x[0] === current ? 'page' : false, 'data-nav': x[0]},
    el('span', {class: 'ico', 'aria-hidden': 'true'}, x[1]), x[2]) : el('span', {class: 'sep', 'aria-hidden': 'true'})));
  bell.setAttribute('aria-current', r.view === 'notifications' ? 'page' : 'false');
  accountBtn.replaceChildren(avatar(me), el('span', {class: 'who'}, me.display_name));
  accountBtn.dataset.member = me.member_id;
  accountBtn.setAttribute('aria-label', 'Account: ' + me.display_name);
  libHead.replaceChildren(...[link(['library', ui.lib], {}, 'Your Library'),
    can(T.createPlaylist) ? link(['playlist-new'], {class: 'icon-btn', 'aria-label': 'Create playlist', title: 'Create playlist', 'data-action': 'create-playlist'}, '+') : null].filter(Boolean));
  renderLibrary(libChips, libList, ui.lib, r);
  const on = nav.querySelector('[aria-current=page]');
  if (on && nav.scrollWidth > nav.clientWidth) scrollOwn(() => { nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2; });
}
// Your Library: saved tracks, playlists, saved albums and followed shows, filtered by the chips.
function libraryItems() {
  const tracks = side.library.filter(x => x.item_type === 'track');
  return [
    tracks.length ? {kind: 'playlists', path: ['saved'], id: 'saved', art: 'saved', title: 'Saved tracks', sub: 'Playlist · ' + plural(tracks.length, 'track')} : null,
    ...side.playlists.map(p => ({kind: 'playlists', path: ['playlist', p.playlist_id], id: p.playlist_id, art: 'playlist', title: p.name,
      sub: (p.visibility === 'collaborative' ? 'Collaborative playlist' : 'Playlist') + ' · ' + p.owner_name})),
    // A saved album or a followed show removed from Tidepool says so first, as its own page does (the line is cut at its end where it is long).
    ...side.library.filter(x => x.item_type === 'album').map(a => ({kind: 'albums', path: ['album', a.item_id], id: a.item_id, art: 'album', title: a.title,
      sub: (a.availability === 'removed' ? 'Unavailable album · ' : 'Album · ') + (a.artist_credit || a.artist_name)})),
    ...side.follows.map(f => ({kind: 'podcasts', path: ['show', f.show_id], id: f.show_id, art: 'show', title: f.title,
      sub: (f.availability === 'removed' ? 'Removed podcast · ' : 'Podcast · ') + (f.unplayed_count ? f.unplayed_count + ' unplayed' : 'all played')}))].filter(Boolean);
}
function renderLibrary(chips, list, filter, r) {
  const items = libraryItems(), here = r ? hashOf(r.view, ...r.args.slice(0, 1)) : '';
  chips.replaceChildren(...[['playlists', 'Playlists'], ['albums', 'Albums'], ['podcasts', 'Podcasts']].map(([k, t]) =>
    el('button', {type: 'button', 'aria-pressed': String(filter === k), 'data-lib-filter': k, onclick: () => {
      ui.lib = ui.lib === k ? 'all' : k;
      if (route().view === 'library') location.hash = hashOf('library', ui.lib); else renderLibrary(chips, list, ui.lib, route());
    }}, t)));
  const shown = items.filter(x => filter === 'all' || x.kind === filter);
  list.replaceChildren(...(shown.length ? shown.map(x => link(x.path, {class: 'lib-item', 'data-lib-item': x.id, 'aria-current': hashOf(...x.path) === here ? 'page' : false},
    cover(x.id, x.title, x.art), el('span', {}, el('strong', {}, x.title), el('small', {}, x.sub))))
    : [el('div', {class: 'empty', 'data-empty': 'library'}, el('h3', {}, filter === 'all' ? 'Your Library is empty' : 'Nothing here'),
      el('p', {}, filter === 'podcasts' ? 'Follow a show to see it here.' : 'Create a playlist, save an album or follow a show.'))]));
}

// An answer (answers) that replaces a refusal held on the screen is held there in its place; any other words let go of it.
function say(text, answers = false) { steady(() => { if (!answers) delete status.dataset.pinned; delete status.dataset.held; status.setAttribute('aria-live', 'polite'); status.textContent = text; delete status.dataset.error; delete status.dataset.code; delete status.dataset.warn; delete status.dataset.loading; }); listRefusals(); }
// Holds the status line at the top of the screen on a small window too.
const pin = () => { steady(() => { status.dataset.pinned = ''; }); lookAway(); };
// A refusal, or the note naming a choice that could not be put back, waits for the person: nothing the page does by itself
// (the 3 s check, its redraw, a check that fails) replaces it.
const waiting = () => !!status.dataset.error || 'held' in status.dataset;
// An answer to an action that wrote nothing (a confirmation cancelled, nothing left to download).
// What was said of an earlier write while the dialog was open stays before it.
const answer = text => { const used = usedControl(), first = behind?.said; clearLines(); sayHere((first ? first + ' ' : '') + text); if (first) status.dataset.held = ''; uncover(used); };
// ---------- changes that were not saved ----------
// A change that was refused, or not sent, stays named at the top of the page until the person dismisses it or that change
// is settled, whatever is done, said or opened meanwhile, so that a later success never hides it. It is settled when a
// change of the same field of the same record is saved, also with another value or with the switch turned the other way.
// The reason is said once: here as soon as the status line says something else. A reload keeps the list (pagehide); a
// reset empties it.
// Every write names what it changes (about): for each field, a key and the words for it. The key is the kind of change, its
// record and its field, and for a move by one place its direction: never the words, which two records can share, and never
// the value. Up Next is always sent whole, so its arguments do not tell which episode was meant.
const refusals = new Map();   // key -> {what, reason: what the status line says, short: what the list says}
const CAME_FIRST = 'Something else had changed first. Check the page, then try again.';
const one = (what, ...key) => [[key.join('|'), what]];
// The fields a form sends (patch), each with its words.
const fieldsOf = (patch, words, ...key) => Object.keys(patch).map(k => [[...key, k].join('|'), words[k]]);
const aboutOf = job => job.about?.length ? job.about : one(capital(whatOf(job.steps[0].tool)), job.steps[0].tool, JSON.stringify(job.steps[0].args));
function listRefusals() {
  const by = new Map();   // changes with the same reason are named together
  for (const x of refusals.values()) { const why = status.textContent.includes(x.reason) ? '' : ' ' + x.short; by.set(why, [...by.get(why) || [], x.what]); }
  const shown = [...by].map(([why, names]) => [names.join('; ') + ': not saved.', why]), open = openOne();
  if (open) shown.unshift([namesOf(open) + ': not known yet.', ' It may have been saved. No other change is sent until Tidepool answers or you stop checking.']);
  const key = JSON.stringify(shown);
  if (notSaved.dataset.refusals === key || !shown.length && notSaved.hidden) return lookAway();
  steady(() => {
    notSaved.dataset.refusals = key; notSaved.hidden = !shown.length;
    notSaved.setAttribute('aria-label', open ? 'Not saved, or not known yet' : 'Not saved');
    notSaved.querySelector('ul').replaceChildren(...shown.map(([what, why]) => el('li', {}, el('strong', {}, what), why)));
    // The same two buttons all along, at the foot of the list, one at each side: neither ever moves for the other.
    dismissList.hidden = !refusals.size;
    // Only on the page while it is offered: a read-only page has no control for changes.
    if (!open) stopButton.remove();
    else if (!stopButton.isConnected) { stopButton.disabled = root.getAttribute('aria-busy') === 'true'; dismissList.after(stopButton); }
    seeList.textContent = open ? plural(refusals.size + 1, 'change') + ' to check. See the top of this page.' : plural(refusals.size, 'change') + ' not saved. See the top of this page.';
  });
  lookAway();
}
// Whether the list is out of view, and with it whether the status line's words share their place with seeList (words) or
// there are none worth keeping beside it (alone).
const narrow = matchMedia('(max-width:860px)');
const barBottom = () => Math.max(messages.getBoundingClientRect().bottom, clearBy);
let clearBy = 0;
function lookAway() {
  const at = notSaved.hidden ? null : notSaved.getBoundingClientRect();
  const gone = !!at && (at.bottom <= Math.max(0, messages.getBoundingClientRect().bottom) || at.top >= innerHeight);
  const own = status.textContent && (narrow.matches ? 'pinned' in status.dataset : status.textContent !== 'Up to date.');
  const away = gone ? own ? 'words' : 'alone' : null;
  if (away !== (messages.dataset.away ?? null)) steady(() => { if (away) messages.dataset.away = away; else delete messages.dataset.away; });
  // Room for what stays there, also for the short line that a scroll away from the list will bring.
  const stays = !narrow.matches ? messages.parentElement.offsetHeight : Math.max(getComputedStyle(messages).position === 'sticky' ? messages.offsetHeight : 0, at ? 26 : 0);
  if (stays !== clearBy) { clearBy = stays; document.documentElement.style.setProperty('--clear', (stays ? stays + 8 : 0) + 'px'); }
}
// The way out of a write that stays unknown. While it does, no other change is sent, so once it has stood in the way of one,
// or was tried again in vain (offer), the list names it with "Stop checking". After a question that says it may have been
// saved, the page puts it aside (putAside()) and the next change is sent. Dismiss never touches it.
const openOne = () => unknown?.offer && unknown.said === 'unknown' ? unknown : null;
const namesOf = job => [...new Set([job, ...lostBefore(job)].flatMap(j => aboutOf(j).map(([, what]) => what)))].join('; ');
async function stopChecking() {
  const job = openOne(); if (!job) return;
  if (!await confirmDialog({title: 'Stop checking this change?', text: namesOf(job) + ': Tidepool has not said whether this was saved, and it may have been. If you stop, this page no longer asks, and your next change is sent. Made again just the same, it is sent as the same request, so it is not made twice.', ok: 'Stop checking'})) return;
  if (unknown !== job) return;   // found out meanwhile, and said
  job.forgotten = true; unknown = settling = null; keepWrite(null); putAside(job);
  current = job;   // what it sent for its form is not taken for a change made elsewhere (sentFrom())
  let drawn; try { drawn = await alone(() => refresh({keepStatus: true})); } finally { if (current === job) current = null; }
  if (busy || unknown) return;
  saved(FORGOTTEN, drawn); status.dataset.held = '';
  if (!document.activeElement || document.activeElement === document.body) focusHeading();
}
function dismiss() {
  const said = [...refusals.values()].some(x => status.textContent.includes(x.reason));
  refusals.clear(); if (said) steady(clearMessages); listRefusals(); stir();
  if (!document.activeElement || document.activeElement === document.body) focusHeading();
}
const capital = t => t[0].toUpperCase() + t.slice(1);
function refuse(job, reason = status.textContent, code = '') {
  const short = ['stale_version', 'list_version_mismatch'].includes(code) && !reason.includes('started over') ? CAME_FIRST : reason === WAIT_FIRST ? WAITED : reason.trim();
  for (const [key, what] of aboutOf(job)) { refusals.delete(key); refusals.set(key, {what, reason: reason.trim(), short}); }
  listRefusals();
  // The form's own line stays in view.
  const line = redrawnBox(job.box);
  if (line?.dataset.box && line.textContent && !byItself) belowList(line);
}
// A form's message never stays under what is held at the top of the screen.
function belowList(line) {
  if (!line.getClientRects().length) return;
  const by = line.getBoundingClientRect().top - barBottom();
  if (by < 0) scrollOwn(() => window.scrollBy(0, by - 8));
}
function showLine(line) { scrollOwn(() => line.scrollIntoView({block: 'nearest'})); belowList(line); }
// A change was saved: what was refused of the same fields is settled. The earlier ones whose answers were lost (lost) were not
// saved: this one was applied to the version they were sent for. Each is named, but for a field that this one has set since.
function settled(job, lost = []) {
  const done = new Set(aboutOf(job).map(([key]) => key));
  for (const j of lost) { const about = aboutOf(j).filter(([key]) => !done.has(key)); if (about.length) refuse({...j, about}, LOST_NOT_SAVED, 'stale_version'); }
  // A newer value takes the place of one that was given up. What adds a record replaces nothing: its request stays kept, or the
  // first of two playlists with one name would be made twice.
  const over = j => ![T.createPlaylist, T.invite].includes(j.steps[0].tool) && aboutOf(j).some(([key]) => done.has(key));
  if (aside.some(over)) keepAside(aside.filter(j => !over(j)));
  if ([...done].map(key => refusals.delete(key)).includes(true)) listRefusals();
}
// The writes before this one whose answers were lost too, the latest first.
const lostBefore = job => { const out = []; for (let j = job.first; j; j = j.first) out.push(j); return out; };
// Tidepool's own wording of a refusal, when it names no record ID; otherwise nothing.
const shown = detail => detail && !RECORD_ID.test(detail) ? prose(detail) : '';
// A refusal is on the status line and, beside the button of the form it answers, in the form's own line, which is brought
// into view: on a small screen the status line scrolls away with the page. It is announced once, by the form's line (an
// alert) where there is one, and else by the status line. A line no longer on the page counts as none. A refusal without
// a named form line of its own (Move down, Mark as Played, Follow, Remove …) is pinned: on a small screen the status line
// then stays at the top of the screen until the next action.
function fail(error, box) {
  if (!box?.isConnected) box = null;
  status.setAttribute('aria-live', box ? 'off' : 'polite');
  steady(() => {
    if (box?.dataset.box) delete status.dataset.pinned; else status.dataset.pinned = '';
    status.textContent = error.message; status.dataset.error = 'true'; status.dataset.code = error.code || 'error'; delete status.dataset.warn; delete status.dataset.loading;
  });
  if (box) { still(() => { box.textContent = error.message; }); box.dataset.code = error.code || 'error'; box.title = /^http_/.test(error.code || '') ? '' : shown(error.detail); if (box.dataset.box && !byItself) showLine(box); }
  listRefusals();
}
// A new action, or a message of the page's own, puts every message before it out of date: the forms' lines are emptied, and
// a refusal (or the answer held in its place) leaves the status line, so it neither covers nor outlives the new one.
function clearLines() { still(() => { for (const x of page.querySelectorAll('.inline-error[data-line]')) { x.textContent = ''; delete x.dataset.code; x.title = ''; } }); }
function clearMessages() { clearLines(); if (status.dataset.error || 'pinned' in status.dataset) say(''); }
// The page's own check of a form (no name, a time it cannot read, no one chosen), said in the form's line and not sent.
function ownCheck(box, text, code, field) {
  clearMessages();
  box.textContent = text; if (code) box.dataset.code = code;
  if (field) { field.setAttribute('aria-invalid', 'true'); scrollOwn(() => field.focus()); }
  showLine(box);
}
// The control just used is never left under a refusal held at the top of the screen, nor pushed off the screen's foot by
// it. (A form's refusal is in the form's own line, brought into view there: the page is not moved again.)
function uncover(used) {
  if (!('pinned' in status.dataset)) return;
  let x = document.activeElement;
  // A refused choice confirmed in the dialog leaves the focus on nothing: it goes back to the button that opened it.
  if (used && status.dataset.error && !dialog.open && (!x || x === document.body) && used.hash === location.hash) {
    x = sameControls(used.sel)[used.at];
    x?.focus({preventScroll: true});
  }
  if (!x || !page.contains(x) || !x.matches(CONTROL)) return;   // the heading has the focus when the control is gone
  const r = x.getBoundingClientRect(), s = messages.getBoundingClientRect();
  if (r.top < s.bottom && r.bottom > s.top) scrollOwn(() => window.scrollBy(0, r.top - s.bottom - 8));
  else if (r.top < innerHeight + s.height && r.bottom > innerHeight) scrollOwn(() => window.scrollBy(0, r.bottom - innerHeight + 8));
  else return;
  // Never onto the spot of the last press, where another record's button would meet the next one: it goes just above it.
  const now = x.getBoundingClientRect(), pad = press ? press.slack + 2 : 0;
  if (press && !press.known.has(aimOf(x)) && press.x > now.left - pad && press.x < now.right + pad && press.y > now.top - pad && press.y < now.bottom + pad
    && now.top - (now.bottom + pad - press.y) > s.bottom) scrollOwn(() => window.scrollBy(0, now.bottom + pad - press.y));
}
const sameControls = sel => [...root.querySelectorAll(sel)].filter(x => !dialog.contains(x));
// The control a write starts from: the one with the focus, or the one that opened the dialog the choice was made in.
function usedControl() {
  const x = dialog.contains(document.activeElement) ? opener : document.activeElement, key = focusKey(x);
  return key && {...key, at: sameControls(key.sel).indexOf(x), place: page.contains(x) ? placeOf(x) : null};
}
// The control the pending write started from: the reads that follow the write put the focus back on it too.
let writeKey = null;
// The line of the same form on the page as drawn now: the line itself, or its successor on the same address.
const redrawnBox = box => !box || box.isConnected ? box : box.dataset.box && [...page.querySelectorAll('[data-box="' + box.dataset.box + '"]')].find(x => x.hash === box.hash) || null;
// The page is busy while a write is pending (busy) or a read of the page is in flight (reading; the quiet background
// re-render is not counted): aria-busy stays true and every control that can start a write stays disabled until both
// have finished, whichever finishes last. That is every write button, the ⋯ menu openers (their menus offer writes:
// Move down, Play Next, Download…) and, wherever they sit, the menu's write items, a confirmation's confirming button
// and the device and playlist choices. The fields of a form that writes are locked with them, so nothing is typed that
// the redraw would drop (a field that is read-only anyway stays so). While a write is pending the header Refresh is
// held: dimmed and marked aria-disabled, and a click, Enter or Space on it does nothing; a read then would only race
// the write, whose own read and words follow it.
let reading = 0;
const readWaiters = [];
const HELD = '[data-track-menu], [data-episode-menu], [data-row-menu], dialog button[role=menuitem], dialog [data-action=dialog-ok], dialog button[data-device], dialog button[data-playlist-choice]';
function controls() {
  const on = busy || reading > 0;
  // The guard against a second press counts from when the controls can be pressed again.
  if (!on && root.getAttribute('aria-busy') === 'true') stir();
  root.setAttribute('aria-busy', String(on));
  for (const b of root.querySelectorAll('[data-write]')) b.disabled = on || b.hasAttribute('data-off');
  for (const b of root.querySelectorAll(HELD)) b.disabled = on || b.hasAttribute('data-off');
  for (const x of root.querySelectorAll('form:has([data-write]) :is(input, textarea, select)')) {
    if (on && !x.disabled) { x.disabled = true; x.dataset.locked = ''; }
    else if (!on && x.hasAttribute('data-locked')) { x.disabled = false; delete x.dataset.locked; }
  }
  const again = root.querySelector('[data-action=refresh]');
  if (again) { if (busy) again.setAttribute('aria-disabled', 'true'); else again.removeAttribute('aria-disabled'); }
  holdStanding();
  if (!reading) while (readWaiters.length) readWaiters.shift()();
}
// Resolves once no read of the page is in flight.
const readsSettled = () => reading ? new Promise(done => readWaiters.push(done)) : Promise.resolve();
// Adds what the page knows to Tidepool's refusal: the episode's length, the device's free space, the plan's limit.
function explain(error, context = {}) {
  const d = error.detail || '';
  let text = error.message;
  const pos = /Position (\d+) s is beyond the episode's (\d+) s/.exec(d);
  if (error.code === 'invalid_position' && pos) text = 'That position (' + (context.typed || mmss(+pos[1])) + ') is past the end of this ' + mmss(+pos[2]) + ' episode. Nothing was changed.';
  if (error.code === 'offline_check_overdue' && context.device) text = context.device.name + ' has been offline since ' + when(context.device.last_checkin_at, {time: false}) + ', more than 30 days. Connect it to the internet so it checks in, then download. Nothing was downloaded.';
  if (error.code === 'storage_full' && context.device) text = 'There isn’t room on ' + context.device.name + ': ' + (context.bytes ? 'this needs ' + size(context.bytes) + ' and ' : '') + size(context.device.free_bytes) + ' is free. Nothing was downloaded.';
  const plain = d && !/[a-z]+\.[a-z_]+\(|inputSchema/.test(d) && !RECORD_ID.test(d);
  if (['too_many_members', 'already_invited', 'forbidden', 'not_found', 'already_member'].includes(error.code)) text = plain ? prose(d) : text + (context.owner ? ' ' + context.owner : '');
  if (error.code === 'unavailable') text = (plain ? prose(d) + ' ' : '') + 'It can’t be queued, saved or downloaded. Nothing was changed.';
  if (error.code === 'invalid_arguments' && context.invalid) text = context.invalid;
  return Object.assign(Error(text.trim()), {code: error.code, detail: error.detail});
}
// Focus after a re-render: the control that had it (or that opened the dialog the write came from) is drawn again
// as a new element, so it is found again by what names it and focused, instead of leaving focus on the page body.
const KEY_ATTRS = ['data-action', 'data-track-menu', 'data-episode-menu', 'data-row-menu', 'data-nav', 'data-lib-item', 'data-lib-filter',
  'data-search-type', 'data-device', 'data-add', 'data-list', 'data-member', 'name', 'aria-label', 'href'];
function focusKey(x) {
  if (!x || x === document.body || !root.contains(x) || dialog.contains(x)) return null;
  // A two-state button (Follow and Following, Save and Saved) is the same control in both states.
  if (x.dataset.toggle) return {sel: x.tagName.toLowerCase() + '[data-toggle="' + x.dataset.toggle + '"]', text: '', hash: location.hash};
  // The same button on each download or member ("Remove") is told apart by its row.
  const row = x.closest('[data-download-id], [data-member-id]'), of = row && ['data-download-id', 'data-member-id'].find(a => row.hasAttribute(a));
  return {sel: (row && row !== x ? '[' + of + '="' + globalThis.CSS.escape(row.getAttribute(of)) + '"] ' : '') + x.tagName.toLowerCase() + KEY_ATTRS.filter(a => x.hasAttribute(a)).map(a => '[' + a + '="' + globalThis.CSS.escape(x.getAttribute(a)) + '"]').join(''),
    text: x.textContent.trim(), hash: location.hash};
}
// The rows a control can sit in; when its row leaves the page, or the control leaves its row, the focus goes to the same
// control of the next row, or of the last one when there is none after it.
const ROWS = ['data-download-id', 'data-member-id', 'data-result', 'data-track-id', 'data-episode-id'];
const canFocus = x => !!x && !x.disabled && x.checkVisibility();
const firstControl = x => !x ? null : canFocus(x) && x.matches('a[href], button') ? x : [...x.querySelectorAll('a[href], button')].find(canFocus);
function placeOf(x) {
  const attr = ROWS.find(a => x.closest('[' + a + ']:not(.hero)')), row = attr && x.closest('[' + attr + ']:not(.hero)'), box = x.parentElement;
  const kind = ['data-action', 'data-track-menu', 'data-episode-menu', 'data-row-menu'].find(a => x.hasAttribute(a));
  // "See all" and the last "Show more" leave the page: the first row they added takes their place.
  const list = ['all-episodes', 'show-more'].includes(x.dataset.action) ? box.previousElementSibling : null;
  const nth = el => [...page.querySelectorAll(el.tagName)].filter(e => e.className === el.className).indexOf(el);
  return {row: row && page.contains(row) ? {attr, id: row.getAttribute(attr), ids: [...row.parentElement.querySelectorAll('[' + attr + ']')].map(e => e.getAttribute(attr)),
    kind: kind === 'data-action' ? '[data-action="' + x.dataset.action + '"]' : kind ? '[' + kind + ']' : x.tagName} : null,
  list: list && {tag: list.tagName, cls: list.className, nth: nth(list), count: list.childElementCount}, box: page.contains(box) ? {tag: box.tagName, cls: box.className, nth: nth(box), at: [...box.children].indexOf(x)} : null};
}
const again = p => [...page.querySelectorAll(p.tag)].filter(e => e.className === p.cls)[p.nth];
function successor(place) {
  const {row, list, box} = place;
  if (list) { const x = firstControl(again(list)?.children[list.count]); if (x) return x; }
  if (row) {
    const at = row.ids.indexOf(row.id), ids = [...row.ids.slice(at), ...row.ids.slice(0, at).reverse()];
    const rows = ids.map(id => page.querySelector('[' + row.attr + '="' + globalThis.CSS.escape(id) + '"]:not(.hero)')).filter(Boolean);
    const x = rows.map(r => [...r.querySelectorAll(row.kind)].find(canFocus)).find(Boolean) || firstControl(rows[0]);
    if (x) return x;
  }
  if (box && box.cls) { const now = again(box); if (now) return firstControl(now.children[Math.min(box.at, now.childElementCount - 1)]); }
  return null;
}
function refocus(key) {
  const now = document.activeElement;
  if (!key || dialog.open || (now && now !== document.body && now.isConnected && !now.disabled)) return;
  const all = sameControls(key.sel).filter(canFocus);
  // At another address: the library's filters are the same control there; after a write that opened its result's page
  // (Create playlist, a plan change) that page's heading has the focus.
  if (key.hash !== location.hash && !key.sel.includes('[data-lib-filter')) { if (key.wrote) focusHeading(); return; }
  const x = all.find(e => e.textContent.trim() === key.text) || all[0] || (key.place && successor(key.place));
  if (x) x.focus({preventScroll: true}); else focusHeading();
}
// The control is gone (the record it acted on left the page) and nothing took its place: the page's heading has the focus.
function focusHeading() {
  const h = page.querySelector('h2');
  if (h) { h.tabIndex = -1; h.focus({preventScroll: true}); }
}
// A write that committed says so. When the page could not be read again after it (refresh() returned false and put
// its reason on the status line), the status line keeps that reason after the write's own words.
function saved(text, shown) {
  if (shown === false) { steady(() => { status.textContent = text + ' ' + status.textContent; }); return; }
  sayHere(text);
}
// The words of an action are held at the top of the screen as a refusal is, wherever the page is scrolled, until the next
// words; uncover() keeps the control used clear of them.
function sayHere(text) { say(text); pin(); }
// A refusal that means the page is behind (a change elsewhere, a record gone or withdrawn) reads the page again,
// keeping the refusal's message, so a record deleted elsewhere disappears.
const REREAD = ['stale_version', 'list_version_mismatch', 'not_found', 'unavailable'];
// The refusal's own words are said only once that read has redrawn the page ("The page now shows the current state"
// must be true when it appears); while it reads, the status line says so. When the read finds the page's own record gone
// (deleted elsewhere, or the run reset by Infra), the page is Not found and the status line says that instead. When the
// read fails, refresh() has put its reason on the status line and the page stays as it was drawn.
const GONE = 'Something changed elsewhere and this item is no longer in Tidepool. Nothing was changed.';
// A form whose save was refused as stale keeps what was typed in it (see reread()), and the refusal says so; when a field
// of that form was changed elsewhere meanwhile, the field shows its new value and the refusal says that too, also when
// that field was the one typed in (nothing typed is left, and the new value stands in its place).
const CHANGED_SINCE = 'Something changed since this page was loaded (on another device, by your assistant, a family member or time passing), and nothing was saved. The page now shows the current state';
const STALE_KEPT = CHANGED_SINCE + ', and what you entered is still in the form: check it, then try again.';
const STALE_KEPT_CHANGED = CHANGED_SINCE + ': in the form, what was changed elsewhere shows its new value, and the rest of what you entered is still there. Check it, then try again.';
const STALE_CHANGED = CHANGED_SINCE + ': in the form, what was changed elsewhere shows its new value in place of what you entered. Check it, then try again.';
// A choice the form no longer offers (a collaborator or a person to invite who left the list meanwhile) is named, never
// dropped silently; the rest of the form is as above.
const lostText = names => listText(names) + ' can no longer be chosen here and ' + (names.length === 1 ? 'was' : 'were') + ' left out.';
const staleLost = (names, form) => CHANGED_SINCE + '. ' + lostText(names) + (form?.kept ? ' The rest of what you entered is still in the form' + (form.changed ? ', and what was changed elsewhere shows its new value' : '') + '.'
  : form?.changed ? ' In the form, what was changed elsewhere shows its new value.' : '') + ' Check the page, then try again.';
let rereading = false;   // the read after a refusal is running
async function reread(error, shown, box, before = '') {
  // Not marked as loading, so refresh() leaves this line alone and no "Up to date." comes between it and the refusal.
  say('Something changed elsewhere. Reading the page again…', true);
  // Nothing was saved, so the form whose save was refused is not drawn from Tidepool's values alone: what was typed in it
  // is put back field by field, as any unsaved choice is (putBack), and a field changed elsewhere meanwhile shows its new value.
  const own = ownForm;
  ownForm = null; textGone = '';
  rereading = true;
  const reads = refresh({keepStatus: true}); reads.finally(() => { rereading = false; });
  const drawn = await reads;
  if (drawn === false) return;
  // A newer read took over (a link followed while this one ran): the refusal is said once that read has drawn its page,
  // never dropped; only an ended session, whose calm page says what to do, takes its place.
  if (drawn !== true) { await readsSettled(); if (page.querySelector('[data-access-link], [data-session-expired]')) return; }
  // A record that went with the reset has its own words below (GONE).
  if (textGone && !(textGone === NOT_DONE && page.querySelector('[data-not-found]'))) { const gone = textGone; textGone = ''; return fail(Object.assign(Error(before + gone), {code: error.code}), redrawnBox(box)); }
  const typed = own && error.code === 'stale_version' ? keptForms.get(own) : null;
  const said = lostChoices.length && error.code === 'stale_version' ? staleLost(lostChoices, typed) : typed?.kept ? (typed.changed ? STALE_KEPT_CHANGED : STALE_KEPT) : typed?.changed ? STALE_CHANGED : null;
  fail(page.querySelector('[data-not-found]') ? Object.assign(Error(GONE), {code: error.code})
    : said ? Object.assign(Error(before + said), {code: error.code, detail: error.detail})
      : lostChoices.length ? Object.assign(Error(shown.message + ' ' + lostText(lostChoices)), {code: shown.code, detail: shown.detail}) : shown, redrawnBox(box));
}
// A write asked for while another is pending is not sent. Every control that can ask for one is disabled meanwhile, so
// this is only a safeguard: a form says so in its own line (the status line keeps the pending write's "Saving…"), and
// no caller takes the null for done.
const NOT_SENT = 'Still saving the previous change. Nothing else was sent; try again when it is done.';
function notSent(box) { if (box) { box.textContent = NOT_SENT; box.dataset.code = 'not_sent'; } return null; }
// The session ended while a write was pending (the Host was restarted, or the access link opened again elsewhere): the
// calm page is drawn at once, while the page is still busy, so the page before it is never released under the message.
const SESSION_ENDED = ['session_expired', 'access_link'];
const openAtEnd = () => unknown?.unsure || unknown?.first || aside.some(j => j.pressed) ? OPEN_AT_END : '';
function sessionEnded(error) { ++ticket; pollStopped = true; stateView(error); rendered(); }
// ---------- writes, and what became of one whose answer was lost ----------
// A write sends the version of the read that drew the page, and a request ID. When its answer is lost, the page reads
// Tidepool's version. Unmoved: nothing has been changed so far, the page says so, and the same action again sends the same
// request (same ID, same version). Moved: the same request is sent once more, which can no longer change anything new:
// Tidepool gives back the first answer when it was applied, and refuses it as stale when it was not. While neither can be
// read, the page says it is not known yet and asks again with its 3 s check (settle()). Until the result is known no new
// ID is made for it, and nothing else is sent that could be applied beside it. Should it stay so, the person can give that
// write up (stopChecking()).
const newId = () => 'web-' + crypto.randomUUID();
// A write is also kept in the tab's session storage from before it is sent until its result is said, so that a reload, also
// one while the answer is only slow, settles it first. It belongs to one session of the Host (its token, so one run and one
// account) and one epoch: in any other it is dropped, never sent (takeKept()), and so it is after a reset. Without storage the open page alone knows of it.
const KEPT_WRITE = 'tidepool.write', KEPT_PAGE = 'tidepool.page', KEPT_ASIDE = 'tidepool.aside', KEPT_GONE = 'tidepool.gone';
const store = (key, value) => { if (replaced) return; try { if (value) sessionStorage.setItem(key, JSON.stringify({session: csrf, member: me?.member_id, ...value})); else sessionStorage.removeItem(key); } catch { /* known to the open page only */ } };
const raw = key => { try { return JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { return null; } };   // of any session
const stored = key => { const x = raw(key); return x?.session === csrf ? x : null; };
const plainJob = j => j && {steps: j.steps.map(s => ({tool: s.tool, args: s.args, made: !!s.result, skipped: !!s.skipped})), at: j.at, id: j.id, version: j.version, form: j.form, typed: j.typed, hash: j.hash, said: j.said, about: j.about, offer: j.offer, plain: j.plain || null, first: plainJob(j.first)};
const keepWrite = job => store(KEPT_WRITE, job && {job: plainJob(job)});
// Writes that were given up (stopChecking()) while nothing says whether they were saved: kept with their request, also over a
// reload in the same session of the Host. They stand in the way of nothing and are never asked about by themselves, but the
// same change made again sends the same request (askAside()), so that it is never made twice.
const keepAside = jobs => { aside = jobs.slice(-20); store(KEPT_ASIDE, aside.length && {jobs: aside.map(plainJob)}); };
const putAside = job => keepAside([...aside, ...[job, ...lostBefore(job)].map(j => ({...j, first: null}))]);
const asideFor = step => aside.findLast(j => sameStep(stepNow(j), step));
// What a write was, for a page that no longer has the control it came from.
const WHAT = {setProgress: 'your change to an episode’s progress', follow: 'following a show', unfollow: 'unfollowing a show', followSettings: 'a show’s settings', setUpnext: 'your change to Up Next',
  download: 'a download', removeDownload: 'removing a download', save: 'saving to Your Library', unsave: 'removing from Your Library', createPlaylist: 'creating a playlist', editTracks: 'your change to a playlist’s songs',
  playlistSettings: 'a playlist’s details', invite: 'an invitation', removeMember: 'removing a family member', filter: 'an explicit-content setting', confirmPlan: 'a plan change', revokePlan: 'keeping your plan'};
const whatOf = tool => WHAT[Object.keys(T).find(k => T[k] === tool)] || 'your last change';
function thaw(j) {
  if (!j) return null;
  const steps = j.steps.map(s => ({tool: s.tool, args: s.args, ...(s.made ? {result: {}} : {}), ...(s.skipped ? {skipped: {}} : {})}));
  return {...j, steps, said: 'unknown', unsure: true, was: {code: 'connection_lost'}, first: thaw(j.first), words: made => j.plain || 'Before this page was loaded again: ' + whatOf(steps[0].tool) + (steps.length > 1 ? ', ' + made.length + ' of ' + steps.length : '') + '.'};
}
// Only Tidepool's own refusal says that a write was not made. A dropped connection, an answer without a status and every
// error of the Host (http_…) say nothing: Core stores a write before it answers. Where the same request is asked about again
// (asked), nor do a code this page does not know (Core's internal_error, not_available) and permission_denied, which Core
// checks before it looks for the first answer.
const isLost = (e, asked) => ['connection_lost', 'error'].includes(e.code) || /^http_/.test(e.code || '') || !!asked && (e.code === 'permission_denied' || !Object.hasOwn(MESSAGES, e.code));
const versionNow = async () => (await call(T.family)).version;
const dropped = e => e?.code === 'connection_lost' ? 'The connection dropped before Tidepool answered. ' : e?.code === 'busy' ? 'Tidepool was busy. ' : 'Tidepool’s answer was lost. ';
const unmoved = job => 'Nothing ' + (soFar(job) ? 'more ' : '') + 'has been changed so far, but your request may still arrive: this page keeps checking. Try again: the same request is sent, so it cannot be applied twice.';
const NOT_KNOWN = 'It is not known yet whether your change was saved. This page keeps checking; trying again sends the same request, so it cannot be applied twice.';
const CHECKING = 'Checking whether your last change was saved…';
const once = job => 'The first answer was lost; ' + (madeOf(job).length > 1 ? 'each change was saved once.' : 'the change was saved, once.');
const WAIT_FIRST = 'It is not known yet whether your last change was saved, so this one was not sent. Try again in a moment, or choose “Stop checking” at the top of this page.';
const WAITED = 'It was not known yet whether the change before it was saved, so this one was not sent.';
const FORGOTTEN = 'This page no longer checks your last change. It may have been saved. Made again just the same, it is sent as the same request, so it is not made twice.';
const STILL_OPEN = 'It is not known yet whether this same change was saved before, so nothing new was sent. Try again in a moment: the same request is sent, so it cannot be applied twice.';
const OPEN_AT_END = ' It is not known yet whether your last change was saved: look for it once the page is open again.';
const NOT_THIS = 'What you asked for just now was not sent: check the page, then try again.';
const LOST_NOT_SAVED = 'Tidepool’s answer was lost, and your change was not saved. ';
const TEXT_GONE = 'Tidepool was started over meanwhile, so what you typed before that is gone. This page shows the current state.';
const NOT_DONE = 'Tidepool was started over meanwhile, so what you asked for just now was not done. This page shows the current state.';
const ANEW = 'Tidepool was started over. This page shows the current state.';
const STARTED_OVER = 'Tidepool was started over meanwhile, so your last change is not in it.';
// After a reset nothing kept before it is used: the open write, typed text, places.
function newEpoch() { unknown = behind = null; drafts.clear(); places.clear(); refusals.clear(); listRefusals(); keepAside([]); store(KEPT_WRITE); store(KEPT_PAGE); }
const FOLLOWS = 'This page updates when you finish here.';
const held = (e, how) => Object.assign(Error(e.message), {code: 'held', how, was: e});
const stepNow = job => job.steps[job.at];
const sameStep = (a, b) => !!a && !!b && a.tool === b.tool && JSON.stringify(a.args) === JSON.stringify(b.args);
const formNamed = name => name && page.querySelector('form[data-form="' + name + '"]');
const formText = f => f ? JSON.stringify(formFields(f).map(x => [x.name, isBox(x) ? x.checked : x.value])) : '';
// The writes of this page's forms whose result is not drawn yet: the one being sent or concluded, the one not known, those
// before it, and the one whose late answer waits for the person to finish (behind).
let current = null;
function openWrites() {
  const out = [];
  for (let j of [current, unknown, behind]) for (; j; j = j.first) if (j.form && j.hash === shownRoute && !out.includes(j)) out.push(j);
  return out;
}
// What such a write sent for each field of its form. Where Tidepool then shows it, that is our own change and none made
// elsewhere, and what was typed since is still unsaved (unsavedChoices(), putBack()).
function sentFrom(f) {
  return openWrites().filter(j => j.form === f.dataset.form).flatMap(j => {
    const was = JSON.parse(j.typed || '[]'), xs = formFields(f), fields = {};
    if (was.length !== xs.length || xs.some((x, i) => x.name !== was[i][0])) return [];
    for (const [name, group] of fieldGroups(f)) fields[name] = isBox(group[0]) ? JSON.stringify(group.filter(x => was[xs.indexOf(x)][1]).map(x => x.value)) : was[xs.indexOf(group[0])][1];
    return [{typed: j.typed, fields, entries: xs.map((x, i) => (isBox(x) ? boxKey(x.name, x.value) : x.name + '=') + was[i][1])}];
  });
}
// Tidepool writes a time its own way and drops the spaces around a text.
const plainValue = (name, value) => name === 'position' ? parsePosition(value) ?? value : String(value ?? '').replace(/\r\n?/g, '\n').trim();
const sameEntry = (name, a, b) => a === b || (a != null && b != null && plainValue(name, a) === plainValue(name, b));
const askFor = (s, job) => call(s.tool, {...s.args, expected_version: job.version, request_id: job.id});
function took(job, result) { stepNow(job).result = result; job.version = result.version; job.at++; job.id = null; job.unsure = false; job.first = null; }
// Sends the steps in order, each with the version the one before it returned.
async function send(job) {
  let asked = false;
  while (job.at < job.steps.length) {
    job.id ??= newId();
    keepWrite(job);
    try {
      const result = await askFor(stepNow(job), job);
      if (job.unsure && result.duplicate) job.recovered = true;
      took(job, result); asked = false;
    } catch (error) {
      if (error.code === 'busy') throw held(error, job.unsure ? 'unknown' : 'busy');
      if (isLost(error, job.unsure)) {
        job.unsure = true;
        if (asked) throw held(error, 'unknown');
        asked = true;
        let now;
        try { now = await versionNow(); } catch (e) { if (SESSION_ENDED.includes(e.code)) throw e; throw held(error, 'unknown'); }
        if (sameVersion(now, job.version)) throw held(error, 'unmoved');
        continue;
      }
      if (!job.skip?.(error)) throw error;
      stepNow(job).skipped = error; job.at++; job.id = null; job.unsure = false; asked = false;
    }
  }
}
const madeOf = job => job.steps.filter(s => s.result);
const soFar = job => job.steps.length > 1 && madeOf(job).length ? madeOf(job).length + ' of ' + job.steps.length + ' done. ' : '';
const wordsOf = job => job.words(madeOf(job), job.steps.filter(s => s.skipped));
// The answer to a repeated request (duplicate) is the one Tidepool stored when it was made. It says that the change was saved
// then, not that it still holds: somebody may have changed the same thing since. So Tidepool's version is read too. '': nothing
// has changed since; 'later': something has; 'unread': that is not known. Once the page has been read again, its version
// decides (sinceDrawn()).
async function sinceOf(result) {
  if (!result?.duplicate) return '';
  try { return sameVersion(await versionNow(), result.version) ? '' : 'later'; } catch { return olderThan(result.version, pageVersion) ? 'later' : 'unread'; }
}
const sinceDrawn = (result, since, drawn) => !result?.duplicate ? '' : drawn && !finished ? (sameVersion(pageVersion, result.version) ? '' : 'later') : since;
// The words for a change found saved. again: the same change was asked for once more, and that was not sent.
function foundWords(job, since, {drawn = true, again = false, pressed = false} = {}) {
  if (!since) return wordsOf(job) + ' ' + once(job);
  const adds = job.steps[0].tool === T.createPlaylist, form = finished && job.opens;
  return soFar(job) + 'Your earlier change was saved, once (' + namesOf(job) + '), but '
    + (since === 'later' ? 'something has changed in Tidepool since then. ' + (form ? 'This form shows what you sent, not what is saved now; “' + job.opens(madeOf(job).at(-1).result)[1] + '” shows that.' : drawn ? 'This page shows what is saved now.' : 'Look at what is saved now before you go on.')
      : 'what is saved now could not be read. ' + (form ? 'Look at it before you go on: “' + job.opens(madeOf(job).at(-1).result)[1] + '”.' : 'Refresh this page before you go on.'))
    + (pressed ? '' : adds ? again ? ' No second one was made.' : '' : again ? ' ' + NOT_THIS : since === 'later' ? ' If that is not what you want, make the change again.' : '');
}
// The same change asked for once more on a page that already showed what came after the first: it is a new one. Only a new
// playlist cannot be told from the first.
const isAnew = (x, job) => !!x.result?.duplicate && job.steps[0].tool !== T.createPlaylist && olderThan(x.result.version, pageVersion);
// The same request once more, for a write whose answer was lost and whose version has moved: {job, result} when it was
// applied, {job, error} when it was not. Throws when this answer is lost too. A write sent while an earlier one was still
// open (first) shares its version, so at most one of the two was applied: when the later one was not, the earlier is asked.
// lost: the others, none of which was saved.
async function answerOf(job) {
  const lost = [];
  for (;;) {
    try { const result = await askFor(stepNow(job), job); return {job, result, lost: [...lost, ...lostBefore(job)], since: await sinceOf(result)}; } catch (error) {
      if (isLost(error, true) || error.code === 'busy' || SESSION_ENDED.includes(error.code)) throw error;
      if (!job.first) return {job, error, lost};
      lost.push(job); job = job.first;
    }
  }
}
// Create playlist, Edit details and a plan change open the page that shows their result (opens). That must never meet a
// press meant for the form, for Cancel above all:
// - For PROMPT_MS after the press the links that leave the form wait for the answer (data-waits=answer), as its fields and
//   buttons do while it is sent.
// - An answer by then opens the page. What stands there where the form stood takes no pointer for GUARD_MS (standing,
//   data-waits=page).
// - After that the links work again and the page no longer changes by itself. The form stays as it is, finished: it cannot
//   be sent again, Cancel is now Close, at the same place, the status line says what was saved, and a link beside Close
//   opens the page. Only the person (a link, Refresh) or a reset draws over it.
const PROMPT_MS = 1000, FINISHED = ' This form is finished: Close leaves it.';
let finished = null, standing = null;   // the address of a finished form; where a form stood whose page has just been left
const letWait = (xs, why) => { for (const x of xs) { x.dataset.waits = why; x.setAttribute('aria-disabled', 'true'); } };
const letGoOf = why => { for (const x of root.querySelectorAll('[data-waits=' + why + ']')) { delete x.dataset.waits; x.removeAttribute('aria-disabled'); } };
function awaitAnswer(job) {
  const open = job.press = {late: false};
  letWait(page.querySelectorAll('[data-leaves]'), 'answer');
  open.timer = setTimeout(() => { open.late = true; letGoOf('answer'); }, PROMPT_MS);
}
const inStanding = (x, y) => !!standing && x >= standing.left && x <= standing.right && y >= standing.top && y <= standing.bottom;
function holdStanding() {
  if (!standing) return;
  if (standing.drawn && standing.hash !== location.hash) return letStanding();   // another page
  letGoOf('page');
  letWait([...page.querySelectorAll(CONTROL)].filter(n => { const at = n.getBoundingClientRect(); return at.height && at.right >= standing.left && at.left <= standing.right && at.bottom >= standing.top && at.top <= standing.bottom; }), 'page');
}
function letStanding() { standing = null; letGoOf('page'); }
// An answer that no longer belongs to the press: it came later, or the person is on another page.
const isLate = job => job.hash !== location.hash || performance.now() - job.pressedAt > PROMPT_MS;
async function showResult(job, result) {
  clearTimeout(job.press?.timer);
  if (!job.opens || job.hash !== location.hash || job.hash !== shownRoute) { const draw = () => refresh({keepStatus: true}); return isLate(job) ? alone(draw) : draw(); }
  const [path, words] = job.opens(result);
  if (!job.press?.late) {
    const at = [formNamed(job.form), ...page.querySelectorAll('[data-quote], .form-actions')].filter(Boolean).map(x => x.getBoundingClientRect());
    const mine = standing = {left: Math.min(...at.map(x => x.left)), right: Math.max(...at.map(x => x.right)), top: Math.min(...at.map(x => x.top)), bottom: Math.max(...at.map(x => x.bottom)), hash: hashOf(...path), drawn: false};
    try { return await navigate(path); } finally { mine.drawn = true; setTimeout(() => { if (standing === mine) letStanding(); }, GUARD_MS); }
  }
  finished = job.hash; pageVersion = job.version; behind = null; dirty = false; clearLines();
  for (const b of page.querySelectorAll('[data-write]')) b.dataset.off = '';
  for (const x of formNamed(job.form)?.elements || []) if (x.matches('input, textarea, select')) { x.defaultValue = x.value; if (isBox(x)) x.defaultChecked = x.checked; x.disabled = true; delete x.dataset.locked; }
  const cancel = page.querySelector('[data-cancel]');
  if (cancel) {
    cancel.style.minWidth = cancel.getBoundingClientRect().width + 'px'; cancel.style.textAlign = 'center'; cancel.textContent = 'Close';
    cancel.after(link(path, {class: 'pill', 'data-action': 'open-result'}, words));
  }
  return true;
}
// Says what became of it, and draws the page with it. pressed: another action was asked for meanwhile, and is not sent.
async function conclude({job, result, error, lost = [], since = '', already = false}, {pressed = false, again = false, box} = {}) {
  const own = ownForm; ownForm = null;
  if (error) {
    const e = explain(error, stepNow(job).context);
    const shown = Object.assign(Error(soFar(job) + LOST_NOT_SAVED + e.message + (pressed ? ' ' + NOT_THIS : '')), {code: e.code, detail: e.detail});
    if (!pressed) ownForm = job.form;
    const all = [...lost].reverse();
    refuse(job, LOST_NOT_SAVED, error.code); for (const j of all) refuse(j, LOST_NOT_SAVED, error.code);
    if (REREAD.includes(error.code)) await reread(error, shown, box ?? job.box, LOST_NOT_SAVED); else fail(shown, redrawnBox(box ?? job.box));
    if (page.querySelector('[data-access-link], [data-session-expired]')) return;
    for (const j of [job, ...all]) refuse(j, status.textContent.replace(NOT_THIS, ''), error.code);
    return;
  }
  settled(job, lost);
  took(job, result);
  const here = job.hash === shownRoute, form = here ? formNamed(job.form) : null, changed = !!form && formText(form) !== job.typed, gone = gaveUp, left = job.steps.length - job.at;
  forgetDraft(job); current = job;
  if (here && !changed) ownForm = sentForm = job.form;
  const drawn = await (pressed || changed ? refresh({keepStatus: true}) : showResult(job, result));
  const then = sinceDrawn(result, since, drawn), openIt = finished && then === 'later' && already;
  let text = (already ? '“' + job.steps[0].args.name + '” had been created already, and no second one was made. Create it again to have two.' + (openIt ? ' Something has changed in Tidepool since then: “' + job.opens(result)[1] + '” shows what is saved now.' : '') : foundWords(job, then, {drawn: !!drawn, again, pressed}))
    + (left ? ' The other ' + left + (left === 1 ? ' was' : ' were') + ' not sent: choose it again for the rest.' : '') + (pressed ? ' ' + NOT_THIS : '');
  if (finished) text += FINISHED;
  sentForm = current = null; ownForm = own;
  if (changed && drawn) keptNote(job.form);
  if (gone || gaveUp) text += gone || gaveUp;
  saved(text, drawn);
}
// Called with Tidepool's version as just read (the 3 s check, a page opened, Refresh) while a result is not known.
async function settle(version) {
  const job = unknown;
  if (!job || settling || busy) return;
  if (version.epoch !== job.version.epoch) return alone(() => { newEpoch(); fail(Object.assign(Error(STARTED_OVER), {code: 'reset'})); });
  if (sameVersion(version, job.version)) {
    if (job.said === 'unknown') await alone(() => { job.said = 'unmoved'; fail(Object.assign(Error(soFar(job) + dropped(job.was) + unmoved(job)), {code: 'connection_lost'}), redrawnBox(job.box)); });
    return;
  }
  settling = answerOf(job).then(x => { if (unknown === job) unknown = null; return x; }, error => ({unanswered: error}));
  const x = await settling;
  if (job.forgotten) return;   // stopChecking()
  settling = null;
  if (busy) return;   // an action asked for meanwhile waited for this answer and says it (perform())
  if (x.unanswered) {
    if (SESSION_ENDED.includes(x.unanswered.code)) return endSession(x.unanswered);
    // Something has changed since, and it may be this: what was said before, or "Checking …", no longer holds.
    job.said = 'unknown';
    const said = status.textContent;
    if (said.startsWith(CHECKING) || said.includes(unmoved(job))) await alone(() => fail(Object.assign(Error(soFar(job) + dropped(job.was) + NOT_KNOWN), {code: 'not_known'}), redrawnBox(job.box)));
    return;
  }
  await alone(() => settleNow(x));
}
async function settleNow(x) {
  const form = x.job.hash === shownRoute ? formNamed(x.job.form) : null, same = !!form && formText(form) === x.job.typed;
  const stays = !!x.result && !!x.job.opens && x.job.hash === location.hash && x.job.hash === shownRoute && (same || !x.job.form);   // finished where it stands: nothing is drawn
  const typing = !stays && (dialog.open || !idle() && !same);
  if (typing) {
    // Someone is filling in a form, or has a menu or dialog open: nothing is drawn under them. The words stay, and the page follows when they finish.
    if (x.result) {
      // Where the page was read after the change (opened or loaded again since), it shows it already.
      const shows = !olderThan(pageVersion, x.result.version);
      forgetDraft(x.job); keepWrite(null);
      if (!shows) behind = {from: x.job.version, version: x.result.version, form: x.job.form, hash: x.job.hash, typed: x.job.typed, tool: stepNow(x.job).tool};
      took(x.job, x.result);
      const words = foundWords(x.job, x.since || (x.result.duplicate && olderThan(x.result.version, pageVersion) ? 'later' : ''), {drawn: false});
      if (behind) behind.said = words; settled(x.job, x.lost); clearLines(); sayHere(words + (shows ? gaveUp : ' ' + FOLLOWS)); status.dataset.held = '';
    } else { keepWrite(null); fail(Object.assign(Error(LOST_NOT_SAVED + 'Something else changed first. ' + FOLLOWS), {code: x.error.code})); for (const j of [x.job, ...[...x.lost].reverse()]) refuse(j, LOST_NOT_SAVED + 'Something else changed first.', x.error.code); }
    return;
  }
  const key = usedControl();
  x.job.press = {late: true};   // it was said that the answer was lost: whatever comes now answers no press
  busy = true; writes++; controls();
  try { await conclude(x); } finally { keepWrite(unknown); busy = false; ownForm = null; controls(); refocus(key); }
}
// Every write of the page: one step, or several from one control (a clean-up, "Download all"). The first refusal stops the
// rest and is shown; after a refusal that means the page is behind (REREAD) the page is read again, keeping the message. A
// refusal the caller skips (skip(error) is true: Download all's episode removed from Tidepool) commits nothing, so the run
// goes on with the same version; words(made, skipped) gets the steps written and the steps skipped.
// An earlier write has been settled instead of sending this one: where this is another change, it was not sent.
async function notBoth(x, job, same) {
  x.job.press = job.press; x.job.pressedAt = job.pressedAt;
  await conclude(x, {pressed: !same, again: same, box: job.box});
  if (!same) refuse(job, NOT_THIS);
}
// An earlier write was found out as this one was asked for. true: that was all, and it is said; else this one is sent.
async function earlier(x, job, same) {
  if (same && isAnew(x, job)) { settled(x.job, x.lost); return false; }
  await notBoth(x, job, same);
  return true;
}
// This change is not sent, as an earlier one (first) is not known yet: from now on that one can be given up (stopChecking()).
function waitFirst(job, first) {
  unknown = Object.assign(first, {said: 'unknown', offer: true});
  fail(Object.assign(Error(WAIT_FIRST), {code: 'not_known'}), job.box);
  // The same change again is the one that may have been saved: it is not listed as not saved.
  const open = new Set([first, ...lostBefore(first)].flatMap(j => aboutOf(j).map(([key]) => key))), about = aboutOf(job).filter(([key]) => !open.has(key));
  if (about.length) refuse({...job, about}, WAIT_FIRST);
  return null;
}
// The same change as one that was put aside: its request is asked about first. true: that was all, and it is said.
async function askAside(job) {
  const kept = asideFor(job.steps[0]); if (!kept) return false;
  const was = {id: job.id, version: job.version, first: job.first}, other = job.first;
  Object.assign(job, {id: kept.id, version: kept.version, first: null}); kept.pressed = true;
  let x;
  try { x = await answerOf(job); } catch (error) {
    Object.assign(job, was); unknown = other;
    if (SESSION_ENDED.includes(error.code)) throw error;
    kept.pressed = false; fail(Object.assign(Error(STILL_OPEN), {code: 'not_known'}), job.box);
    return true;
  }
  keepAside(aside.filter(j => j !== kept));
  // Not saved then, or asked for anew (isAnew()): this one is sent as a new change.
  if (x.error || isAnew(x, job)) { Object.assign(job, was); return false; }
  unknown = other;
  await conclude({job, result: x.result, since: x.since, already: x.result.duplicate && job.steps[0].tool === T.createPlaylist}, {again: true});
  return true;
}
async function perform(job) {
  if (busy) return notSent(job.box);
  byItself = null;
  // A list as it was before our own late change to it (a menu opened over it): the choice was made on the old order, so it is
  // not sent. The page is drawn with that change first and says so.
  const args = job.steps[0].args, b = behind;
  if (b && b.tool === job.steps[0].tool && sameVersion(pageVersion, b.from) && (args.expected_list_version ?? args.expected_track_version) != null)
    return void (saved(b.said + ' ' + NOT_THIS, await refresh({keepStatus: true})), refuse(job, NOT_THIS));
  const used = usedControl(); let before = [], late = false;
  Object.assign(job, {at: 0, id: null, version: pageVersion, form: submitting?.dataset.form ?? null, typed: formText(submitting), hash: location.hash, pressedAt: performance.now()});
  if (job.opens) awaitAnswer(job);
  // Only our own change, whose answer came late, stands between this page and Tidepool: it was said, and the write goes on from it.
  if (behind && sameVersion(pageVersion, behind.from)) job.version = behind.version;
  busy = true; writes++; ownForm = job.form; current = job; writeKey = used && {...used, wrote: true}; controls();
  // While the write and the read after it run, the status line says so (never the page before it's "Up to date." over the
  // dimmed page); not marked as loading, so the read leaves it until the write's own words (or its refusal) replace it.
  say('Saving…', !!status.dataset.error);
  clearLines();
  try {
    if (settling) { const x = await settling; if (!x.unanswered && await earlier(x, job, sameStep(stepNow(x.job), job.steps[0]))) return null; }
    const first = unknown;
    if (first) {
      const again = sameStep(stepNow(first), job.steps[0]);
      if (again && sameVersion(first.version, job.version)) Object.assign(job, {id: first.id, first: first.first, unsure: true, offer: true, again: true});
      else {
        let x = null;
        try {
          const now = await versionNow();
          if (now.epoch !== first.version.epoch) newEpoch(); else if (!sameVersion(now, first.version)) x = await answerOf(first);
        }
        catch (error) { if (SESSION_ENDED.includes(error.code)) throw error; return waitFirst(job, first); }
        if (x) { unknown = null; if (await earlier(x, job, again)) return null; }
        job.first = unknown;
      }
      unknown = null;
    }
    if (!job.unsure && await askAside(job)) return null;
    before = lostBefore(job);
    await send(job);
    settled(job, before); before = [];
    if (shownRoute === job.hash) sentForm = job.form; else ownForm = null;
    forgetDraft(job); current = null;
    const last = madeOf(job).at(-1)?.result, since = await sinceOf(last);
    late = isLate(job);
    const drawn = await showResult(job, job.steps[0].result), then = sinceDrawn(last, since, drawn);
    saved((then ? foundWords(job, then, {drawn: !!drawn, again: !!job.again}) : wordsOf(job) + (job.recovered ? ' ' + once(job) : '')) + (finished ? FINISHED : ''), drawn);
    return job.steps;
  } catch (error) {
    // The first of several steps was saved, and with it settled what became of those before it.
    if (madeOf(job).length) for (const j of before) refuse(j, LOST_NOT_SAVED, 'stale_version');
    if (error.code === 'held') {
      unknown = Object.assign(job, {said: error.how === 'unknown' ? 'unknown' : 'unmoved', was: error.was});
      const text = soFar(job) + (error.how === 'busy' ? BUSY : dropped(error.was) + (error.how === 'unmoved' ? unmoved(job) : NOT_KNOWN));
      if (madeOf(job).length) { ownForm = null; await refresh({keepStatus: true}); }   // the steps already made are shown
      fail(Object.assign(Error(text), {code: error.how === 'busy' ? 'busy' : error.how === 'unmoved' ? 'connection_lost' : 'not_known'}), redrawnBox(job.box));
    } else if (SESSION_ENDED.includes(error.code)) {
      // Kept with its request, in the page and in the tab's storage: it is settled once a session is open again.
      if (!unknown && job.id) unknown = Object.assign(job, {said: 'unknown', was: {code: 'connection_lost'}});
      sessionEnded(error);
    }
    else if (job.first && error.code === 'stale_version') {
      let x = null;
      try { x = await answerOf(job.first); } catch { waitFirst(job, job.first); }
      if (x) await notBoth(x, job, false);
    } else {
      if (job.first) unknown = job.first;
      const e = explain(error, stepNow(job)?.context), made = madeOf(job).length;
      const shown = Object.assign(Error((made ? made + ' of ' + job.steps.length + ' done; then: ' : '') + (job.unsure ? LOST_NOT_SAVED : '') + e.message), {code: e.code, detail: e.detail});
      // Named before the page is read again too: a reload meanwhile keeps the list, and the refused request is not asked again.
      if (REREAD.includes(error.code)) { refuse(job, shown.message, error.code); keepWrite(unknown); await reread(error, shown, job.box, job.unsure ? LOST_NOT_SAVED : ''); } else fail(shown, job.box);
      if (page.querySelector('[data-access-link], [data-session-expired]')) return null;
      refuse(job, status.textContent, error.code);
    }
    return null;
  } finally { clearTimeout(job.press?.timer); letGoOf('answer'); keepWrite(unknown); busy = false; ownForm = sentForm = current = null; controls(); refocus(writeKey); writeKey = null; if (!late) uncover(used); }
}
// about: what the change is, for the list of changes that were not saved (aboutOf()).
// opens: the page that shows what was written, with the words of a link to it (showResult()).
const write = (tool, args, {done, opens, box, context, about} = {}) => perform({steps: [{tool, args, context}], opens, box, about,
  plain: typeof done === 'string' ? done : null, words: made => typeof done === 'function' ? done(made[0].result) : done || 'Saved.'});
const writeAll = async (steps, {done, box, skip, about} = {}) => steps.length ? perform({steps, box, skip, about, words: done}) : null;
// Every menu, chooser and confirmation is this one modal dialog: Escape closes it (the browser's own cancel), and the
// control that opened it is told so (aria-expanded, for a control with aria-haspopup) and gets the focus back when it
// closes. When the dialog's choice re-renders the page, write() focuses that control again in the new page.
let opener = null;
function showDialog() {
  const x = document.activeElement;
  if (!dialog.open) opener = x && x !== document.body && root.contains(x) && !dialog.contains(x) ? x : null;
  if (opener?.hasAttribute('aria-haspopup')) opener.setAttribute('aria-expanded', 'true');
  dialog.style.marginTop = '';
  dialog.showModal();
  stir();
  if (press) clearOfPress();
}
// ---------- a second press at the same spot ----------
// Right after a press opens a dialog, closes one or changes the page, a second press at that spot can meet a control the
// person has not seen there: a confirmation's Remove, a menu's first choice, the next row's button. First by layout: a
// dialog opens where none of its controls lies under that spot. Then by the pointer: a press at the spot of the last one
// (the pointer has not moved away, nothing was scrolled, no key was pressed) soon after the change, on a control that was
// not at that spot at the first press, does nothing, and the page says so. The keyboard and assistive technology, which
// act on a control and not on a spot, are never held back, and neither is a press anywhere else.
const GUARD_MS = 1500, CONTROL = 'button, a[href], summary, input, select, textarea, label';
let press = null, stirred = -Infinity, unaimed = false, down = null, ended = null;
function stir() { stirred = performance.now(); easing(); }
const controlOf = t => { const n = t?.closest?.(CONTROL); return n ? n.control || n : t === dialog ? dialog : null; };
// A control is told apart by its record too (its row), then by its action, name or address.
const aimOf = n => dialog.contains(n) ? 'dialog|' + dialog.textContent.slice(0, 200) + '|' + n.textContent : (rowOf(n) + (focusKey(n)?.sel || n.tagName + '|' + n.textContent) + (/^(radio|checkbox)$/.test(n.type) ? '|' + n.value : ''));
const rowOf = n => { const attr = ROWS.find(a => n.closest('[' + a + ']')); return attr ? attr + '=' + n.closest('[' + attr + ']').getAttribute(attr) + '|' : ''; };
const farFrom = e => away(press, e, press.slack);
// A redraw that no press here caused (the 3 s check, or the read after a refusal) can put another record's control under a
// mouse that rests where it was, or under a finger on its way down. What stood where before it is remembered (`seen`) until
// the mouse moves away, a key is pressed, something is scrolled, another page opens or a press is made; for a finger, whose
// place is not known before it comes down, for TAP_MS. A press there on another control than the one that stood there does
// nothing, and the page says so.
// After a press that was stopped, for either reason, so does the rest of a double press: any press at that spot for GUARD_MS
// (`stopped`), unless it meets what had been there. Such a press does not make the time longer.
const TAP_MS = 700;
let mouse = null, seen = null, stopped = null, drawnAt = -Infinity;
const inView = n => n.getClientRects().length > 0 && n.checkVisibility();
const spotsNow = () => [...root.querySelectorAll(CONTROL)].filter(n => !dialog.contains(n) && inView(n)).map(n => ({aim: aimOf(n.control || n), at: n.getBoundingClientRect()}));
function lookBefore() {
  if (seen && (seen.mouse || performance.now() - seen.at < TAP_MS)) return;   // nobody has pressed since an earlier redraw: what was aimed at is from before that one
  seen = {spots: spotsNow(), mouse, at: Infinity};
}
const lookedAfter = () => { if (seen) seen.at = performance.now(); };
const away = (from, e, d) => Math.hypot(from.x - e.clientX, from.y - e.clientY) > d;
// What had been there, when another control has come to the spot since; else null.
function changedUnder(e, n) {
  const was = seen, byMouse = e.pointerType === 'mouse'; seen = null;
  if (!was || !n || dialog.contains(n) || !(byMouse ? was.mouse && !away(was.mouse, e, 6) : performance.now() - was.at < TAP_MS)) return null;
  // A finger's tap just beside a control goes to it: what counts is the control nearest to the tap, before and now.
  const reach = byMouse ? 0 : 24;
  const nearest = spots => { let best = null; for (const x of spots) { const d = Math.hypot(Math.max(x.at.left - e.clientX, 0, e.clientX - x.at.right), Math.max(x.at.top - e.clientY, 0, e.clientY - x.at.bottom)); if (d <= reach && (!best || d <= best.d)) best = {d, aim: x.aim}; } return best?.aim ?? null; };
  const before = nearest(was.spots);
  return before === aimOf(n) || before === nearest(spotsNow()) || (before === null && !byMouse) ? null : new Set([before]);
}
const offStop = e => !!stopped && away(stopped, e, stopped.slack);
function stillStopped(e, n) {
  if (offStop(e) || performance.now() >= (stopped?.until ?? 0)) stopped = null;
  return !!stopped && !!n && !stopped.known.has(aimOf(n));
}
// A scroll the page did not make itself ends all this too: by a person, or by a script that brings a button into view and
// then clicks it, which moves no mouse and turns no wheel. Scroll events come late, so it is looked for at each press and
// before each redraw too. `known` is where everything stood at the last look. When something above the controls in the page
// grows or shrinks, the browser may scroll by as much to keep the place, or as far as a shorter page goes, a frame or two
// later: `known` stays until that is over (`eased`), and only a place outside that reach is a scroll of somebody else's.
const SCROLLERS = '.lib-list, .tp-nav, dialog';
let known = null, eased = 0;
const topOf = n => n.getBoundingClientRect().top + window.scrollY;
const look = () => { known = {y: window.scrollY, low: 0, high: 0, controls: [...page.querySelectorAll(CONTROL)].filter(n => { const at = n.getBoundingClientRect(); return at.height && at.bottom > 0 && at.top < innerHeight; }).map(n => [n, topOf(n)]),
  parts: new Map([...root.querySelectorAll(SCROLLERS)].map(n => [n, [n.scrollLeft, n.scrollTop, n.scrollWidth, n.scrollHeight, n.clientWidth, n.clientHeight]]))}; };
function scrolled() {
  const still = known?.controls.filter(([n]) => n.isConnected && inView(n));
  if (!still || (known.controls.length && !still.length)) return look();   // the page has just been drawn anew
  for (const [n, top] of still) { const by = topOf(n) - top; known.low = Math.min(known.low, by); known.high = Math.max(known.high, by); }
  const by = window.scrollY - known.y, atEnd = by < 0 && window.scrollY + innerHeight >= document.scrollingElement.scrollHeight - 1;
  const moved = !atEnd && (by < known.low - 1 || by > known.high + 1) || [...known.parts].some(([n, [x, y, ...size]]) => n.isConnected
    && Math.max(Math.abs(n.scrollLeft - x), Math.abs(n.scrollTop - y)) > 1 && size.join() === [n.scrollWidth, n.scrollHeight, n.clientWidth, n.clientHeight].join());
  if (moved) { press = seen = stopped = null; if (standing?.drawn) letStanding(); }
  if (!moved && !eased && known.high - known.low > 1) easing(); else if (moved || !eased) look();
}
function easing() { eased++; scrolled(); requestAnimationFrame(() => requestAnimationFrame(() => { scrolled(); if (!--eased) look(); })); }
// Every scroll the page makes itself, and every redraw, goes through this.
function scrollOwn(go) { scrolled(); go(); look(); easing(); }
document.addEventListener('scroll', scrolled, {capture: true, passive: true});
new ResizeObserver(() => easing()).observe(document.body);
for (const type of ['scroll', 'resize']) window.addEventListener(type, lookAway, {passive: true});
new ResizeObserver(lookAway).observe(messages);
new MutationObserver(lookAway).observe(status, {attributes: true, attributeFilter: ['data-pinned']});
// The list, and every change of the status line's height, go through this: what stands in the page stays where it is on the
// screen, so that a place read before is still that of the same control. The page is scrolled by as much. At its top,
// where it cannot be scrolled back, the missing height stays as empty space above it, if any control of the page is in
// sight (in a low window there may be none), and at its end, where it cannot be scrolled on, below it. What grows next takes that space first, so it never adds up. Another page starts without it.
const room = {above: 0, below: 0};
function makeRoom(where, height) {
  height = Math.max(0, height); if (room[where] === height) return;
  room[where] = height; (where === 'above' ? roomAbove : roomBelow).style.height = height + 'px';
}
const from = what => { const top = what().getBoundingClientRect().top; return () => what() && what().getBoundingClientRect().top - top; };
function steady(change, moved = from(() => page)) {
  const inSight = [...page.querySelectorAll(CONTROL)].some(n => { const at = n.getBoundingClientRect(); return at.height && at.bottom > 0 && at.top < innerHeight; });
  scrollOwn(() => {
    change(); if (shownRoute !== location.hash) return;
    let by = moved(); if (!by) return;
    if (by > 0 && room.above) { makeRoom('above', room.above - by); by = moved(); }
    if (by) window.scrollBy(0, by);
    by = moved();
    if (by <= -0.5) { if (inSight) makeRoom('above', room.above - by); }
    else if (by >= 0.5) { makeRoom('below', room.below + Math.ceil(by)); window.scrollBy(0, by); }
  });
}
// What the page does by itself (the 3 s check, what it finds out about a write whose answer was lost, and what it draws after
// an answer that came too late for its press, isLate()) answers no press:
// it scrolls nothing into view, and the controls in sight stay where they are, whatever changes in the page (still()). Where
// they move by different distances, as when a row between them goes, the greater number stays. The songs
// found for a playlist count first, as after a press on Add: a press on one of them adds it at once. The person's next write ends it, also when a read is still on its way.
let byItself = null;
async function alone(go) {
  const outer = byItself, mine = byItself = {};
  try { return await go(); } finally { if (byItself === mine) byItself = outer; }
}
function still(change) { if (byItself) steady(change, mostInSight()); else change(); }
function mostInSight() {
  const all = () => { const nth = new Map(); return [...page.querySelectorAll(CONTROL)].filter(inView).map(n => { const aim = aimOf(n), i = nth.get(aim) || 0, at = n.getBoundingClientRect(); nth.set(aim, i + 1); return {n, key: aim + '|' + i, top: at.top, end: at.bottom}; }); };
  const bar = Math.max(0, messages.getBoundingClientRect().bottom), was = all().filter(x => x.end > bar && x.top < innerHeight);
  let kept;
  return () => {
    if (kept === undefined) {
      const now = new Map(all().map(x => [x.key, x])), same = was.filter(x => now.has(x.key)), songs = same.filter(x => x.key.startsWith('data-result=')), by = new Map();
      for (const x of songs.length ? songs : same) { const y = now.get(x.key), d = Math.round(y.top - x.top); by.set(d, [...by.get(d) || [], {n: y.n, top: x.top}]); }
      kept = [...by].sort(([a, xs], [b, ys]) => ys.length - xs.length || Math.abs(a) - Math.abs(b))[0]?.[1][0] ?? null;
    }
    return kept && kept.n.getBoundingClientRect().top - kept.top;
  };
}
// Once the page has been scrolled and rests, the empty space goes, and nothing on the screen moves: above, as much as has
// been scrolled away, by scrolling back as far; below, what is not in sight.
let resting = 0;
function giveBack() {
  if (shownRoute !== location.hash) return;
  const by = Math.min(room.above, window.scrollY), below = window.scrollY - by + innerHeight - (document.scrollingElement.scrollHeight - by - room.below);
  if (by > 0 || below < room.below) scrollOwn(() => { const top = page.getBoundingClientRect().top; makeRoom('above', room.above - by); if (by) window.scrollBy(0, page.getBoundingClientRect().top - top); makeRoom('below', Math.min(room.below, below)); });
}
window.addEventListener('scroll', () => { clearTimeout(resting); if (room.above || room.below) resting = setTimeout(giveBack, 120); }, {passive: true});
function clearOfPress() {
  const box = dialog.getBoundingClientRect(), pad = press.slack + 2;
  const spots = [...dialog.querySelectorAll(CONTROL)].map(x => x.getBoundingClientRect()).filter(r => r.height && press.x > r.left - pad && press.x < r.right + pad).map(r => [r.top - box.top - pad, r.bottom - box.top + pad]);
  const free = top => spots.every(([a, b]) => press.y < top + a || press.y > top + b);
  if (free(box.top)) return;
  const tops = [];
  for (let y = 8; y <= innerHeight - box.height - 8; y += 4) if (free(y)) tops.push(y);
  if (tops.length) dialog.style.marginTop = tops.reduce((a, b) => Math.abs(b - box.top) < Math.abs(a - box.top) ? b : a) + 'px';
}
document.addEventListener('pointerdown', e => {
  scrolled();
  if (press && farFrom(e)) press = null;
  const under = controlOf(document.elementFromPoint(e.clientX, e.clientY)), n = controlOf(e.target), now = performance.now(), slack = e.pointerType === 'mouse' ? 6 : 24;
  ended = null; down = {at: now, aim: under && aimOf(under)};
  // A control that is off for now takes no press, and pressing it does not make it one the person chose: when the finger
  // or the button is lifted after the control came back on, the click is held too.
  if (under?.disabled) { unaimed = true; return; }
  if (under?.dataset.waits || n?.dataset.waits || n && page.contains(n) && inStanding(e.clientX, e.clientY)) { unaimed = true; e.stopImmediatePropagation(); return; }
  const was = !!n && !!press && stirred >= press.at && now - stirred < GUARD_MS && !press.known.has(aimOf(n)) ? press.known : null;
  const before = changedUnder(e, n) || was, still = stillStopped(e, n);
  if (before && !still) stopped = {x: e.clientX, y: e.clientY, slack, known: before, until: now + GUARD_MS};
  unaimed = still || !!before;
  if (unaimed) { e.stopImmediatePropagation(); return; }
  const known = new Set();
  for (const dx of [0, -slack, slack]) for (const dy of [0, -slack, slack]) { const x = controlOf(document.elementFromPoint(e.clientX + dx, e.clientY + dy)); if (x) known.add(aimOf(x)); }
  press = {x: e.clientX, y: e.clientY, at: now, slack, known};
}, true);
// A finger's click goes to what lies under it when it is lifted. When the page changed while it was down, that must be the
// control it went down on.
const slidUnder = e => { const n = controlOf(e.target); return !!n && !!down && Math.max(stirred, drawnAt) >= down.at && aimOf(n) !== down.aim; };
// A press that ends without a click (a scroll, or on a control still off) holds nothing after it.
const letGo = () => { unaimed = false; down = null; };
document.addEventListener('pointercancel', letGo, true);
document.addEventListener('pointerup', () => { const mine = ended = {}; setTimeout(() => { if (ended === mine) letGo(); }, 1000); }, true);
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  if (seen?.mouse && away(seen.mouse, e, 6)) seen = null;
  if (!mouse || away(mouse, e, 6)) mouse = {x: e.clientX, y: e.clientY};
  if (press && farFrom(e)) press = null;
  if (offStop(e)) stopped = null;
}, true);
// A finger trembles while it taps: only one that goes away from the spot, as in a scroll, ends the guard.
document.addEventListener('touchmove', e => { const t = e.touches[0]; if (press && t && farFrom(t)) press = null; if (t && offStop(t)) stopped = null; }, {capture: true, passive: true});
for (const type of ['wheel', 'keydown']) document.addEventListener(type, () => { press = seen = stopped = null; letGo(); }, {capture: true, passive: true});
document.addEventListener('mousedown', e => { if (slidUnder(e)) unaimed = true; if (unaimed) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('click', e => {
  if (e.detail > 0 && (unaimed || slidUnder(e))) { e.preventDefault(); e.stopImmediatePropagation(); signHeld(controlOf(e.target)); }
  letGo();
}, true);
// A control reached with Tab is never left under what stays at the top of the screen.
let tabbing = false;
document.addEventListener('keydown', e => { tabbing = e.key === 'Tab'; }, true);
document.addEventListener('pointerdown', () => { tabbing = false; }, true);
document.addEventListener('focusin', () => { if (tabbing) requestAnimationFrame(() => {
  const x = document.activeElement, held = barBottom();
  if (![page, foot, notSaved].some(n => n.contains(x)) || x === page) return;
  const by = x.getBoundingClientRect().top - held;
  if (by < 0 && held > 0) scrollOwn(() => window.scrollBy(0, by - 8));
}); });
// A key held down presses a control once.
document.addEventListener('keydown', e => { if (e.repeat && ['Enter', ' '].includes(e.key) && e.target.closest?.('button, a, summary') && !e.target.matches('[data-action=show-more]')) e.preventDefault(); }, true);
const PRESS_AGAIN = 'Nothing was done: this appeared under your pointer just now. Press it again if you mean it.';
const HELD_BACK = ' Your press did nothing, because what is under it had just changed. Wait a moment, then press again if you want it.';
function signHeld(n) {
  if (dialog.open) { if (!dialog.querySelector('[data-press-again]')) (dialog.querySelector('form, div') || dialog).append(el('p', {class: 'muted', role: 'status', 'data-press-again': ''}, PRESS_AGAIN)); return; }
  if (n) { n.dataset.held = ''; setTimeout(() => { delete n.dataset.held; }, 1500); }
  if (!busy && !status.dataset.loading && !status.textContent.endsWith(HELD_BACK)) steady(() => { status.textContent += HELD_BACK; });
}
// A click outside the dialog's box (on its backdrop) closes it as Escape does, without its action: a confirmation
// closed so is cancelled. This holds at every width; the page has no other drawer or panel.
dialog.addEventListener('click', e => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
});
dialog.addEventListener('close', () => {
  stir();
  if (opener?.hasAttribute('aria-haspopup')) opener.setAttribute('aria-expanded', 'false');
  if (opener?.isConnected && (!document.activeElement || document.activeElement === document.body || dialog.contains(document.activeElement))) opener.focus({preventScroll: true});
});
// A confirmation that can be cancelled; resolves true only for the confirming button. Each confirmation answers from its
// own buttons (the form's submit names the button), not from the shared dialog's close: a second confirmation opened
// before the first one's close event has fired can neither take the first one's answer nor drop it. Closed any other way
// (Escape, a click outside), it is cancelled; a page change drops it without an answer (the dialog is emptied first).
function confirmDialog({title, text, ok, okClass = 'danger', extra}) {
  return new Promise(resolve => {
    const form = el('form', {method: 'dialog'},
      el('h2', {id: 'dialog-title'}, title), el('p', {}, text), extra || null,
      el('div', {class: 'form-actions'},
        el('button', {type: 'submit', value: 'cancel', 'data-action': 'dialog-cancel'}, 'Cancel'),
        el('button', {type: 'submit', value: 'ok', class: okClass, 'data-action': 'dialog-ok'}, ok)));
    let answered = false;
    const answer = value => { if (answered) return; answered = true; dialog.removeEventListener('close', closed); resolve(value); };
    // A close event that belongs to this confirmation: the dialog is shut and still shows it.
    const closed = () => { if (!dialog.open && dialog.contains(form)) answer(false); };
    form.addEventListener('submit', e => answer(e.submitter?.value === 'ok'));
    dialog.onclose = null;
    dialog.replaceChildren(form);
    dialog.addEventListener('close', closed);
    dialog.returnValue = '';
    showDialog();
  });
}
function openMenu(title, sub, items) {
  dialog.onclose = null;
  dialog.replaceChildren(el('div', {},
    el('button', {type: 'button', class: 'close-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×'),
    el('h2', {id: 'dialog-title'}, title), sub ? el('p', {class: 'sub'}, sub) : null,
    el('div', {class: 'menu', role: 'menu'}, ...items.filter(Boolean).map(x => x === '-' ? el('hr') : x.path
      ? link(x.path, {role: 'menuitem', 'data-action': x.action}, el('span', {class: 'ico', 'aria-hidden': 'true'}, x.ico || '›'), x.text)
      : el('button', {type: 'button', role: 'menuitem', 'data-action': x.action, onclick: () => {
        // The close event fires later; the action may open the next dialog (a confirmation), so it runs after it.
        dialog.addEventListener('close', () => x.run(), {once: true});
        dialog.close();
      }},
        el('span', {class: 'ico', 'aria-hidden': 'true'}, x.ico || '•'), x.text)))));
  showDialog();
}
const button = (text, attrs, onclick) => el('button', {type: 'button', 'data-write': '', ...attrs, onclick}, text);
const field = (text, control, attrs = {}) => el('label', {class: 'field', ...attrs}, el('span', {}, text), control);
const select = (name, options, value) => {
  const s = el('select', {name}, ...options.map(([v, t]) => el('option', {value: String(v)}, t)));
  s.value = String(value ?? options[0]?.[0] ?? '');
  // The option drawn as chosen is the list's default, so a choice not yet saved can be told from it (unsavedChoices).
  for (const o of s.options) o.defaultSelected = o.selected;
  return s;
};
// A form's message line. Named after its form, it is found again when the page is drawn anew (redrawnBox()).
const errorBox = name => Object.assign(el('div', {class: 'inline-error', role: 'alert', 'data-line': '', 'data-box': name || undefined}), {hash: location.hash});
const empty = (title, text, key) => el('div', {class: 'empty', 'data-empty': key || ''}, el('h3', {}, title), el('p', {}, text));
const readOnlyNote = () => writable() ? null : el('div', {class: 'banner info read-only', 'data-read-only': ''},
  el('p', {}, el('strong', {}, 'View only'), 'This page can read Tidepool but can’t change your library, playlists, Up Next, downloads or family plan.'));
const sectionHead = (title, more) => el('div', {class: 'section-head'}, el('h3', {}, title), more || null);
// The signed-in member's devices that can hold downloads, read for the page being rendered.
const offline = devices => devices.filter(d => d.offline_capable && d.storage_cap_bytes > 0);
function chooseDevice(devices, {title, sub, bytes, run}) {
  const list = offline(devices);
  dialog.onclose = null;
  dialog.replaceChildren(el('div', {},
    el('button', {type: 'button', class: 'close-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×'),
    el('h2', {id: 'dialog-title'}, title), el('p', {class: 'sub'}, sub),
    // A device more than 30 days past its check-in takes no download (Tidepool refuses it too): it stays in the list, off,
    // and says why.
    list.length ? el('div', {class: 'devices'}, ...list.map(d => el('button', {type: 'button', 'data-device': d.device_id, 'data-off': d.offline_check_overdue ? '' : undefined,
      disabled: d.offline_check_overdue ? '' : undefined, 'aria-describedby': 'dev-note-' + d.device_id, onclick: () => { if (d.offline_check_overdue) return; dialog.close(); run(d); }},
      el('strong', {}, d.name), el('span', {}, size(d.free_bytes) + ' free'),
      el('small', {id: 'dev-note-' + d.device_id}, d.offline_check_overdue ? 'Offline since ' + when(d.last_checkin_at, {time: false}) + ': connect it to the internet so it checks in before downloading to it'
        : (bytes ? 'Needs ' + size(bytes) + ' · ' : '') + 'Offline check due ' + when(d.offline_check_due_at)))))
      : empty('No device can hold downloads', 'Earbuds and speakers stream only.'),
    el('p', {class: 'muted section'}, 'Earbuds and speakers stream only and hold no downloads.')));
  showDialog();
}
function accountDialog() {
  const mgr = manager(), others = fam.members.filter(m => m.status === 'active' && !m.is_you);
  dialog.onclose = null;
  dialog.replaceChildren(el('div', {'data-account-menu': ''},
    el('button', {type: 'button', class: 'close-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×'),
    el('h2', {id: 'dialog-title'}, me.display_name),
    el('p', {class: 'sub'}, (isManager() ? 'Plan manager' : AGE[me.age_group] + ' member') + ' · ' + fam.family.name + ' · Tidepool ' + fam.plan.name),
    el('div', {class: 'menu'}, link(['family'], {}, el('span', {class: 'ico'}, '◎'), 'Family plan'), link(['notifications'], {}, el('span', {class: 'ico'}, '♪'), 'Notifications'),
      link(['history'], {}, el('span', {class: 'ico'}, '◷'), 'Listening history')),
    el('h3', {class: 'section'}, 'Family members'),
    el('div', {class: 'who-list'}, el('div', {'data-member': me.member_id}, avatar(me), el('span', {}, el('strong', {}, me.display_name + ' · signed in here'), el('small', {}, 'This page acts for ' + me.display_name + ' only'))),
      ...others.map(m => el('div', {'data-member': m.member_id}, avatar(m), el('span', {}, el('strong', {}, m.display_name), el('small', {},
        (m.member_id === mgr?.member_id ? 'Plan manager · ' : '') + 'Signs in to their own Tidepool account'))))),
    el('p', {class: 'muted'}, 'Each family member has their own account, library and history. Switching to another member means opening Tidepool signed in as them.')));
  showDialog();
}
// Each in-progress episode's show title comes with its progress row (progress.get's show_title): no read per show.
const showTitles = rows => new Map(rows.map(p => [p.show_id, p.show_title]));
const byTime = key => (a, b) => Date.parse(b[key]) - Date.parse(a[key]);
const tidy = items => items.filter(Boolean).filter((x, i, xs) => x !== '-' || (i > 0 && i < xs.length - 1 && xs[i + 1] !== '-'));
const editablePlaylists = (except) => side.playlists.filter(p => ['owner', 'collaborator'].includes(p.your_role) && p.playlist_id !== except);
const savedHas = (type, id) => side.library.some(x => x.item_type === type && x.item_id === id);

// ---------- track rows and their menu (as in a music app's row menu) ----------
function addToPlaylist(trackId, title, lists) {
  dialog.onclose = null;
  dialog.replaceChildren(el('div', {},
    el('button', {type: 'button', class: 'close-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×'),
    el('h2', {id: 'dialog-title'}, 'Add to playlist'), el('p', {class: 'sub'}, title),
    el('div', {class: 'menu'}, ...lists.map(p => el('button', {type: 'button', 'data-playlist-choice': p.playlist_id, onclick: () => {
      dialog.close();
      write(T.editTracks, {id: me.member_id, playlist_id: p.playlist_id, operations: [{op: 'add', track_id: trackId}], expected_track_version: p.track_version},
        {about: one('Add “' + title + '” to “' + p.name + '”', 'add', p.playlist_id, trackId), done: 'Added “' + title + '” to “' + p.name + '”.', context: {invalid: '“' + title + '” is already in “' + p.name + '”.'}});
    }}, cover(p.playlist_id, p.name, 'playlist'), el('span', {}, el('strong', {}, p.name), el('small', {}, plural(p.track_count, 'track') + ' · ' + (p.your_role === 'owner' ? 'yours' : p.owner_name + '’s'))))))));
  showDialog();
}
function editTracks(pl, operations, done, extra = {}) {
  return write(T.editTracks, {id: me.member_id, playlist_id: pl.playlist_id, operations, expected_track_version: pl.track_version}, {done, ...extra});
}
async function removeTrack(pl, t) {
  if (await confirmDialog({title: 'Remove from “' + pl.name + '”?', text: '“' + t.title + '” by ' + (t.artist_credit || t.artist_name) + ' leaves this playlist. It stays in the catalog and in anyone’s Saved tracks.', ok: 'Remove'}))
    editTracks(pl, [{op: 'remove', track_id: t.track_id}], 'Removed “' + t.title + '” from “' + pl.name + '”.', {about: one('Remove “' + t.title + '” from “' + pl.name + '”', 'remove', pl.playlist_id, t.track_id)});
  else answer('Nothing was removed.');
}
async function saveToggle(type, id, title, saved) {
  const where = type === 'album' ? 'Your Library' : 'Saved tracks';
  if (!saved) return write(T.save, {id: me.member_id, item_type: type, item_id: id}, {about: one('Save “' + title + '”', 'saved', type, id), done: 'Saved “' + title + '” to ' + where + '.'});
  if (await confirmDialog({title: 'Remove from ' + where + '?', text: '“' + title + '” leaves ' + where + '. Playlists and downloads that hold it are not changed.', ok: 'Remove'}))
    return write(T.unsave, {id: me.member_id, item_type: type, item_id: id}, {about: one('Remove “' + title + '” from ' + where, 'saved', type, id), done: 'Removed “' + title + '” from ' + where + '.'});
  answer('Nothing was removed.');
}
function trackMenu(t, {playlist: pl} = {}) {
  const canEdit = pl && ['owner', 'collaborator'].includes(pl.your_role) && can(T.editTracks), lists = editablePlaylists(pl?.playlist_id);
  const saved = savedHas('track', t.track_id);
  // What the song's row has no column for in a narrower window.
  const since = t.added_at || t.saved_at, facts = [t.album_title, t.added_by ? 'Added by ' + (t.added_by_name || memberName(t.added_by)) + (since ? ' on ' + when(since, {time: false}) : '') : since ? 'Added on ' + when(since, {time: false}) : ''].filter(Boolean);
  openMenu(t.title, [(t.artist_credit || t.artist_name) + (t.explicit ? ' · explicit' : ''), ...(facts.length ? [el('br'), el('span', {'data-track-facts': ''}, facts.join(' · '))] : [])], tidy([
    can(T.editTracks) && lists.length ? {text: 'Add to playlist…', action: 'add-to-playlist', ico: '+', run: () => addToPlaylist(t.track_id, t.title, lists)} : null,
    can(T.editTracks) && lists.length && t.explicit && t.clean_version_id ? {text: 'Add clean version to playlist…', action: 'add-clean-to-playlist', ico: '+', run: () => addToPlaylist(t.clean_version_id, t.title + ' (clean version)', lists)} : null,
    '-',
    // The position said is the one Tidepool stored (the track's place in the returned list), not the one asked for.
    canEdit && t.position > 1 ? {text: 'Move up', action: 'move-up', ico: '↑', run: () => editTracks(pl, [{op: 'move', track_id: t.track_id, position: t.position - 1}], res => 'Moved “' + t.title + '” to position ' + (res.track_ids.indexOf(t.track_id) + 1) + '.', {about: one('Move “' + t.title + '” up in “' + pl.name + '”', 'move', pl.playlist_id, t.track_id, 'up')})} : null,
    canEdit && t.position < pl.tracks.length ? {text: 'Move down', action: 'move-down', ico: '↓', run: () => editTracks(pl, [{op: 'move', track_id: t.track_id, position: t.position + 1}], res => 'Moved “' + t.title + '” to position ' + (res.track_ids.indexOf(t.track_id) + 1) + '.', {about: one('Move “' + t.title + '” down in “' + pl.name + '”', 'move', pl.playlist_id, t.track_id, 'down')})} : null,
    canEdit && t.explicit && t.clean_version_id ? {text: 'Replace with clean version', action: 'replace-clean', ico: '✓', run: () => editTracks(pl,
      [{op: 'remove', track_id: t.track_id}, {op: 'add', track_id: t.clean_version_id, position: t.position}], 'Replaced “' + t.title + '” with its clean version at position ' + t.position + '.', {about: one('Replace “' + t.title + '” with its clean version in “' + pl.name + '”', 'clean', pl.playlist_id, t.track_id)})} : null,
    canEdit ? {text: 'Remove from this playlist', action: 'remove-track', ico: '−', run: () => removeTrack(pl, t)} : null,
    '-',
    can(saved ? T.unsave : T.save) ? {text: saved ? 'Remove from Saved tracks' : 'Save to Saved tracks', action: saved ? 'unsave-track' : 'save-track', ico: '♥', run: () => saveToggle('track', t.track_id, t.title, saved)} : null,
    t.album_id ? {text: 'Go to album', path: ['album', t.album_id], action: 'go-album', ico: '◉'} : null,
    {text: 'Song details', path: ['track', t.track_id], action: 'go-track', ico: 'i'}]));
}
// A song is unavailable when it was removed itself or its album was (availability is the song's own, album_availability
// its album's, as playlists.get, library.list and the catalog views give them): it is marked Unavailable in every song table
// (a playlist, Saved tracks, an album, an artist's Popular) and on its own page. Home, History and Downloads: goneWord().
const unavailableSong = t => t.availability === 'removed' || t.album_availability === 'removed';
// One table for playlists, albums, saved tracks and search: #, title with the explicit badge and artist, album,
// who added it, date added and duration, then the row menu.
// results: the rows of a search, as on Spotify's: a 64 px picture, the title over the artist and album, a type badge, the length and the menu, with no header and no number.
function trackTable(tracks, {playlist, albums, added = false, by = false, album = true, numbered = true, results = false} = {}) {
  const head = results ? null : el('tr', {}, el('th', {class: 'n'}, '#'), el('th', {}, 'Title'), album ? el('th', {class: 'alb'}, 'Album') : null,
    by ? el('th', {class: 'by'}, 'Added by') : null, added ? el('th', {class: 'date'}, 'Date added') : null,
    el('th', {class: 'dur', 'aria-label': 'Duration'}, '◷'), el('th', {class: 'act', 'aria-label': 'More'}));
  const rows = tracks.map((t, i) => {
    const a = albums?.get(t.track_id) || t, removed = unavailableSong(t), prev = tracks[i - 1];
    const isClean = prev && prev.clean_version_id === t.track_id;
    const names = [t.explicit ? eBadge() : null, a.artist_id ? link(['artist', a.artist_id], {}, t.artist_credit || t.artist_name) : t.artist_credit || t.artist_name,
      ...(results && a.album_title ? [' · ', link(['album', a.album_id], {}, a.album_title)] : [])];
    // A mark is always whole: the names beside it give way with "…", a mark with no room left goes to the next line, and a dimmed row does not dim it.
    const marks = [t.skipped_for_you ? el('span', {class: 'tag skip', 'data-skipped': ''}, 'Skipped for you') : null,
      t.filtered ? el('span', {class: 'tag filtered', 'data-filtered': ''}, 'Filtered for you') : null,
      isClean ? el('span', {class: 'tag clean', 'data-clean-of': prev.track_id}, 'Clean version') : null,
      removed ? el('span', {class: 'tag removed'}, 'Unavailable') : null].filter(Boolean), marked = marks.length ? {'data-marked': ''} : {};
    return el('tr', {class: [t.skipped_for_you ? 'skipped' : '', t.filtered ? 'filtered' : '', removed ? 'unavailable' : ''].join(' ').trim(),
      'data-track-id': t.track_id, 'data-position': t.position || i + 1, 'data-added-by': t.added_by || null},
    results ? null : el('td', {class: 'n'}, String(numbered ? t.position || i + 1 : i + 1)),
    el('td', marked, el('div', {class: 't-row'}, album && a.album_id ? cover(a.album_id, a.album_title || '', 'album') : null, el('div', {class: 't-title'},
      el('strong', {}, link(['track', t.track_id], {}, t.title)),
      el('small', marked, marks.length ? el('span', {class: 'who'}, ...names) : names, ...marks.map(m => [' ', m]))))),
    album && !results ? el('td', {class: 'alb'}, a.album_id ? link(['album', a.album_id], {}, a.album_title) : '') : null,
    results ? el('td', {class: 'kind-badge'}, el('span', {class: 'type-badge'}, 'Song'), ' ', el('span', {class: 'dur-inline'}, mmss(t.duration_s ?? a.duration_s))) : null,
    by ? el('td', {class: 'by', 'data-by': t.added_by}, t.added_by_name || memberName(t.added_by)) : null,
    added ? el('td', {class: 'date'}, timeEl(t.added_at || t.saved_at, {time: false})) : null,
    results ? null : el('td', {class: 'dur'}, mmss(t.duration_s ?? a.duration_s)),
    el('td', {class: 'act'}, el('button', {type: 'button', class: 'menu-btn', 'data-track-menu': t.track_id, ...POPUP, 'aria-label': 'More options for ' + t.title,
      onclick: () => trackMenu({...a, ...t, album_id: a.album_id, artist_id: a.artist_id}, {playlist})}, '⋯')));
  });
  return el('table', {class: 'tracks' + (results ? ' results' : '')}, head ? el('thead', {}, head) : null, el('tbody', {}, ...rows));
}

// ---------- Home ----------
// An episode shows its show's art, a song its album's.
// A session's picture is its show's or album's (history.list gives the context_id), with no read per item.
const recentCover = s => cover(s.context_id, s.context_title, s.item_type === 'episode' ? 'show' : 'album');
// A row of what was played or downloaded says so first when the item, its show or its album was removed from Tidepool,
// in the words of the item's own page: an episode Removed, a song or album Unavailable.
const goneWord = x => ![x.availability, x.show_availability, x.context_availability].includes('removed') ? '' : ['track', 'album'].includes(x.item_type) ? 'Unavailable' : 'Removed';
const goneFirst = x => goneWord(x) ? goneWord(x) + ' · ' : '';
async function showHome(r) {
  // New episodes: the newest five episode notices, however many other notices are newer (notifications.list has no type filter).
  const [prog, hist, fresh] = await Promise.all([call(T.progress, {id: me.member_id}), call(T.history, {id: me.member_id, limit: 40}),
    firstMatching(T.notices, {id: me.member_id}, 'notifications', n => n.kind === 'episode_published', 5)]);
  const cont = prog.progress.filter(p => p.state === 'in_progress').sort(byTime('updated_at')).slice(0, 6);
  const shows = showTitles(cont);
  const seen = new Set(), recent = hist.sessions.filter(s => !seen.has(s.item_id) && seen.add(s.item_id)).slice(0, 8);
  // Each recently played item shows its show's or album's cover (history.list's context_id), as on the show and album pages.
  draw(r, el('h2', {class: 'page-title'}, 'Home'), readOnlyNote(),
    el('section', {class: 'section', 'data-section': 'continue'}, sectionHead('Continue listening', link(['history'], {}, 'Show all')),
      cont.length ? continueCards(cont, shows) : empty('Nothing in progress', 'Episodes you stop part-way through appear here.')),
    el('section', {class: 'section', 'data-section': 'playlists'}, sectionHead('Your playlists', link(['library', 'playlists'], {}, 'Show all')),
      side.playlists.length ? el('div', {class: 'grid'}, ...side.playlists.slice(0, 6).map(p => link(['playlist', p.playlist_id], {class: 'tile'}, cover(p.playlist_id, p.name, 'playlist'),
        el('strong', {}, p.name), el('small', {}, (VISIBILITY[p.visibility] || 'Playlist') + ' · ' + p.owner_name)))) : empty('No playlists yet', 'Create one from Your Library.')),
    el('section', {class: 'section', 'data-section': 'recent'}, sectionHead('Recently played'),
      recent.length ? el('div', {class: 'grid'}, ...recent.map(s => link(s.item_type === 'episode' ? ['episode', s.item_id] : ['track', s.item_id], {class: 'tile'},
        recentCover(s), el('strong', {}, s.title),
        el('small', {}, goneFirst(s) + s.context_title + ' · ' + s.device_name)))) : empty('Nothing played yet', 'What you listen to on any of your devices appears here.')),
    el('section', {class: 'section', 'data-section': 'new-episodes'}, sectionHead('New episodes from your shows', link(['notifications'], {}, 'Show all')),
      fresh.length ? el('div', {class: 'card'}, ...fresh.map(noticeRow)) : empty('No new episodes', 'Follow a show to hear when it publishes.')));
}
function continueCards(list, shows) {
  return el('div', {class: 'cont', 'data-continue': ''}, ...list.map(p => link(['episode', p.episode_id], {'data-episode-id': p.episode_id}, cover(p.show_id, shows.get(p.show_id) || '', 'show'),
    el('div', {}, el('small', {}, goneFirst(p) + (shows.get(p.show_id) || '')), el('strong', {}, p.title), bar(p.position_s / p.duration_s),
      el('small', {}, mmss(p.duration_s - p.position_s) + ' left · stopped at ' + mmss(p.position_s) + ' · ' + when(p.updated_at, {time: false}))))));
}

// ---------- Search ----------
// The filter chips in Spotify's order. Podcasts & Shows lists shows, then their episodes, as Spotify does.
const SEARCH_TYPES = [['all', 'All', null], ['albums', 'Albums', 'album'], ['podcasts', 'Podcasts & Shows', 'show'], ['artists', 'Artists', 'artist'], ['songs', 'Songs', 'track'], ['episodes', 'Episodes', 'episode']];
async function showSearch(r) {
  // Words of spaces only are an empty search: the search page, never "results for “ ”".
  const q = (r.args[0] || '').trim(), type = r.args[1] || 'all', kind = SEARCH_TYPES.find(x => x[0] === type) || SEARCH_TYPES[0];
  searchBox.value = q;
  if (!q) return draw(r, el('h2', {class: 'page-title'}, 'Search'), empty('Search Tidepool', 'Find songs, albums, artists, podcasts and episodes: type in the search box above.', 'search'));
  if (q.length > QUERY_MAX) return draw(r, el('h2', {class: 'page-title'}, 'Search'), empty('That search is too long', TOO_LONG + ' Type a shorter one in the search box above.', 'search-too-long'));
  const list = 'search/' + q + '/' + kind[0];
  // The search is this page's own read, driven by the address: Tidepool refusing it is said on the Search page.
  let res;
  try {
    res = kind[0] === 'podcasts'
      ? await Promise.all(['show', 'episode'].map(t => paged(T.search, {query: q, item_type: t}, 'results', 50, list))).then(([a, b]) => ({total: a.total + b.total, results: [...a.results, ...b.results]}))
      : await paged(T.search, {query: q, ...(kind[2] ? {item_type: kind[2]} : {})}, 'results', 50, list);
  } catch (e) {
    if (pageLevel(e)) throw e;
    return draw(r, el('h2', {class: 'page-title'}, 'Search'), empty('Tidepool couldn’t search for that', e.message + ' Try other words in the search box above.', 'search-refused'));
  }
  const of = t => res.results.filter(x => x.item_type === t);
  const [songs, albums, artists, shows, eps] = ['track', 'album', 'artist', 'show', 'episode'].map(of);
  const filtered = songs.filter(x => x.filtered).length;
  draw(r, el('div', {class: 'chips', 'aria-label': 'Result types'}, ...SEARCH_TYPES.map(([k, t]) => link(['search', q, k], {'aria-current': k === kind[0] ? 'page' : false, 'data-search-type': k}, t))),
    el('p', {class: 'muted', 'data-count': res.total}, plural(res.total, 'result') + ' for “' + q + '”' + (res.total > res.results.length ? ', ' + res.results.length + ' shown' : '')
      + (filtered ? ' · ' + plural(filtered, 'explicit track') + ' filtered for you, each followed by its clean version where there is one' : '')),
    !res.results.length ? empty('No results found for “' + q + '”', 'Check the spelling, or search for something else.', 'search') : null,
    // The top result is an artist, show or album whose name starts with the search, or else the first match.
    kind[0] === 'all' && res.results.length ? topResult(res.results.find(x => ['artist', 'show', 'album'].includes(x.item_type) && (x.name || x.title || '').toLowerCase().startsWith(q.toLowerCase())) || res.results[0]) : null,
    songs.length ? el('section', {class: 'section', 'data-section': 'songs'}, sectionHead('Songs'), trackTable(songs, {numbered: false, results: true})) : null,
    albums.length ? el('section', {class: 'section', 'data-section': 'albums'}, sectionHead('Albums'), el('div', {class: 'grid'}, ...albums.map(a => link(['album', a.album_id], {class: 'tile', 'data-album-id': a.album_id},
      cover(a.album_id, a.title, 'album'), el('strong', {}, a.title), el('small', {}, a.released.slice(0, 4) + ' · ' + (a.artist_credit || a.artist_name)))))) : null,
    artists.length ? el('section', {class: 'section', 'data-section': 'artists'}, sectionHead('Artists'), el('div', {class: 'grid'}, ...artists.map(a => link(['artist', a.artist_id], {class: 'tile'},
      cover(a.artist_id, a.name, 'artist', 'round'), el('strong', {}, a.name), el('small', {}, 'Artist'))))) : null,
    shows.length ? el('section', {class: 'section', 'data-section': 'podcasts'}, sectionHead('Podcasts & Shows'), el('div', {class: 'grid'}, ...shows.map(s => link(['show', s.show_id], {class: 'tile', 'data-show-id': s.show_id},
      cover(s.show_id, s.title, 'show'), el('strong', {}, s.title), el('small', {}, s.publisher + (s.following ? ' · Following' : '')))))) : null,
    eps.length ? el('section', {class: 'section', 'data-section': 'episodes'}, sectionHead('Episodes'), el('div', {class: 'ep-list'}, ...eps.map(e => el('div', {class: 'ep with-art', 'data-episode-id': e.episode_id},
      cover(e.show_id, e.show_title, 'show', 'mid'),
      el('div', {}, el('span', {class: 'date'}, when(e.published_at, {time: false}) + ' · ' + e.show_title), el('h4', {}, link(['episode', e.episode_id], {}, e.title)),
        el('div', {class: 'ep-state'}, e.explicit ? eBadge() : null, mins(e.duration_s), e.availability === 'removed' ? el('span', {class: 'tag removed'}, 'Removed') : null)))))) : null,
    showMore(list, res.results.length, res.total, 'results'));
}

// Search's top result: the first match, large, with what it is.
function topResult(x) {
  const [id, title, kind, sub, path] = x.item_type === 'track' ? [x.album_id, x.title, 'album', 'Song · ' + (x.artist_credit || x.artist_name), ['track', x.track_id]]
    : x.item_type === 'album' ? [x.album_id, x.title, 'album', 'Album · ' + (x.artist_credit || x.artist_name), ['album', x.album_id]]
    : x.item_type === 'artist' ? [x.artist_id, x.name, 'artist', 'Artist', ['artist', x.artist_id]]
    : x.item_type === 'show' ? [x.show_id, x.title, 'show', 'Podcast · ' + x.publisher, ['show', x.show_id]]
    : [x.show_id, x.title, 'show', 'Episode · ' + x.show_title, ['episode', x.episode_id]];
  return el('section', {class: 'section', 'data-section': 'top-result'}, sectionHead('Top result'),
    link(path, {class: 'top-result', 'data-top-result': x.item_type}, cover(id, kind === 'album' && x.item_type === 'track' ? x.album_title || title : title, kind, kind === 'artist' ? 'mid round' : 'mid'),
      el('div', {}, el('strong', {}, title), el('small', {}, sub))));
}

// ---------- Your Library (the full-width view, used on small screens) and Saved tracks ----------
// The line under a followed show's cover: a show removed from Tidepool says so first, as its own page does.
const followedLine = f => (f.availability === 'removed' ? 'Removed · ' : '') + (f.unplayed_count ? f.unplayed_count + ' unplayed' : f.availability === 'removed' ? 'all played' : 'All played');
async function showLibrary(r) {
  ui.lib = ['playlists', 'albums', 'podcasts'].includes(r.args[0]) ? r.args[0] : 'all';
  const chips = el('div', {class: 'chips'}), list = el('div', {class: 'lib-list'});
  renderLibrary(chips, list, ui.lib, r);
  renderLibrary(libChips, libList, ui.lib, r);
  // Podcasts, as in Pocket Casts: a grid of the followed shows' covers, or a note on how to follow one.
  const podcasts = ui.lib === 'podcasts' ? (side.follows.length
    ? el('div', {class: 'grid shows-grid', 'data-section': 'followed-shows'}, ...side.follows.map(f => link(['show', f.show_id], {class: 'tile', 'data-show-id': f.show_id},
      cover(f.show_id, f.title, 'show'), el('strong', {}, f.title), el('small', {}, followedLine(f)))))
    : el('div', {class: 'empty boxed', 'data-empty': 'podcasts'}, el('h3', {}, 'You don’t follow any podcasts yet'),
      el('p', {}, 'Shows you follow appear here, with new episodes in Notifications. Search for one and click Follow.'), link(['search'], {class: 'pill', 'data-action': 'find-podcasts'}, 'Search for podcasts'))) : null;
  draw(r, el('h2', {class: 'page-title'}, ui.lib === 'podcasts' ? 'Podcasts' : 'Your Library'), readOnlyNote(),
    can(T.createPlaylist) && ui.lib !== 'podcasts' ? el('div', {class: 'action-row'}, link(['playlist-new'], {class: 'pill', 'data-action': 'create-playlist-main'}, '+ Create playlist')) : null, chips, podcasts || list);
}
async function showSaved(r) {
  const {items} = await call(T.library, {id: me.member_id, item_type: 'track'});
  // Each saved song's album, artist and length come with it (library.list): no read per song.
  const rows = items.map((x, i) => ({...x, track_id: x.item_id, position: i + 1}));
  draw(r, el('div', {class: 'hero', 'data-hue': '1'}, cover('saved', 'Saved tracks', 'saved', 'big'),
    el('div', {}, el('span', {class: 'kind'}, 'Playlist'), el('h2', {}, 'Saved tracks'),
      el('p', {class: 'meta'}, el('strong', {}, me.display_name), el('span', {class: 'dot'}, '·'), plural(rows.length, 'song') + ', ' + total(rows.reduce((n, t) => n + (t.duration_s || 0), 0))))),
  readOnlyNote(),
  rows.length ? trackTable(rows, {added: true}) : empty('Songs you save appear here', 'Save a song from its menu (⋯).', 'saved'));
}

// ---------- Playlist page: header block, track table, then a search to add songs ----------
async function showPlaylist(r) {
  const [id, sub] = r.args;
  if (sub === 'settings') return showPlaylistForm(id, r);
  const {playlist: p} = await own(call(T.playlist, {id: me.member_id, playlist_id: id}));
  // Each entry carries its album and artist (playlists.get), and the playlist its cover's albums: no read per song.
  plArt.set(p.playlist_id, p.cover_album_ids || []);
  const editor = ['owner', 'collaborator'].includes(p.your_role) && can(T.editTracks);
  const by = p.visibility === 'collaborative' || new Set(p.tracks.map(t => t.added_by)).size > 1;
  const length = p.tracks.reduce((n, t) => n + t.duration_s, 0), skipped = p.tracks.filter(t => t.skipped_for_you).length;
  const others = p.collaborators.map(memberName);
  // "Add songs" pages to the end like every long list: 50 songs a page, with the total.
  const query = ui.plSearch[id] || '', findList = 'pl-find/' + id + '/' + query;
  // The search under the table is a read of its own: a refusal of it (or a search too long to send) is said in this
  // section and leaves the playlist standing, and the search is not kept, so the page reads normally next time.
  const tooLong = query.length > QUERY_MAX;
  let findRes = {results: [], total: 0}, findRefused = tooLong ? TOO_LONG : '';
  if (editor && query && !tooLong) {
    try { findRes = await paged(T.search, {query, item_type: 'track'}, 'results', 50, findList); }
    catch (e) { if (pageLevel(e)) throw e; findRefused = e.message; }
  }
  if (findRefused) delete ui.plSearch[id];
  const found = findRes.results;
  const inList = new Set(p.tracks.map(t => t.track_id));
  const box = errorBox(), findNote = el('p', {class: 'inline-error', role: 'alert', 'data-find-note': '', hidden: ''});
  const q = capped(el('input', {type: 'search', name: 'add-query', value: query, placeholder: 'Search for songs', 'aria-label': 'Search for songs to add'}), QUERY_MAX, TOO_LONG, findNote);
  draw(r, el('div', {class: 'hero', 'data-hue': String(hue(id) % 6), 'data-playlist-id': id},
    cover(id, p.name, 'playlist', 'big'),
    el('div', {}, el('span', {class: 'kind', 'data-visibility': p.visibility}, VISIBILITY[p.visibility]),
      el('h2', {class: p.name.length > 18 ? 'long' : ''}, p.name),
      p.description ? el('p', {class: 'desc'}, p.description) : null,
      el('p', {class: 'meta', 'data-meta': ''}, avatar({member_id: p.owner_member_id, display_name: p.owner_name}), el('strong', {}, p.owner_name),
        p.visibility === 'collaborative' && others.length ? [el('span', {class: 'dot'}, '·'), 'with ' + listText(others)] : null,
        el('span', {class: 'dot'}, '·'), plural(p.track_count, 'song') + (length ? ', ' + total(length) : '')))),
  el('div', {class: 'action-row'},
    p.your_role === 'owner' && can(T.playlistSettings) ? link(['playlist', id, 'settings'], {class: 'pill', 'data-action': 'edit-playlist'}, '✎ Edit details and sharing') : null,
    el('span', {class: 'muted', 'data-role': p.your_role}, p.your_role === 'owner' ? (p.visibility === 'collaborative' ? 'Collaborators can add, remove and reorder tracks.' : VIS_HELP[p.visibility])
      : p.your_role === 'collaborator' ? 'You’re a collaborator: you can add, remove and reorder tracks. Only ' + p.owner_name + ' can change its details and sharing.'
        : p.owner_name + ' shared this playlist with the family.')),
  readOnlyNote(),
  skipped ? el('div', {class: 'banner warn', 'data-skipped-note': ''}, el('p', {}, el('strong', {}, plural(skipped, 'explicit track') + ' skipped for you'),
    'Your explicit-content filter is on, so ' + (skipped === 1 ? 'it stays in the playlist but is' : 'they stay in the playlist but are') + ' skipped when you listen.')) : null,
  p.tracks.length ? trackTable(p.tracks, {playlist: p, added: true, by})
    : empty('This playlist is empty', editor ? 'Find songs below to add them.' : 'No songs have been added yet.', 'playlist'),
  editor ? el('section', {class: 'section', 'data-section': 'find'}, el('h3', {}, 'Add songs to this playlist'),
    el('form', {class: 'filters', 'data-form': 'playlist-find', onsubmit: e => { e.preventDefault(); ui.plSearch[id] = q.value.trim(); ui.pages['pl-find/' + id + '/' + ui.plSearch[id]] = 1; refresh().then(drawn => { if (drawn) showResults(formNamed('playlist-find')); }); }}, field('Search', q),
      el('div', {class: 'form-actions'}, el('button', {type: 'submit', 'data-action': 'find-songs'}, 'Search'))),
    query && found.length ? el('p', {class: 'muted', 'data-found': String(findRes.total)}, plural(findRes.total, 'song') + ' found for “' + query + '”' + (findRes.total > found.length ? ', ' + found.length + ' shown' : '')) : null,
    findNote, query && findRefused ? el('p', {class: 'inline-error', role: 'alert', 'data-code': tooLong ? 'too_long' : 'find_refused'}, findRefused + ' Nothing was added.') : query ? (found.length ? el('div', {class: 'card'}, ...found.map(t => el('div', {class: 'row art', 'data-result': t.track_id},
      cover(t.album_id, t.album_title, 'album'), el('div', {}, el('strong', {}, t.explicit ? eBadge() : null, t.title), el('small', {}, (t.artist_credit || t.artist_name) + ' · ' + t.album_title + ' · ' + mmss(t.duration_s))),
      el('div', {class: 'acts'}, inList.has(t.track_id) ? el('span', {class: 'tag clean'}, 'In playlist')
        : button('Add', {'data-action': 'add-track', 'data-add': t.track_id}, () => editTracks(p, [{op: 'add', track_id: t.track_id}], 'Added “' + t.title + '” to “' + p.name + '”.', {box, about: one('Add “' + t.title + '”' + (t.explicit ? ' (explicit)' : '') + ' to “' + p.name + '”', 'add', p.playlist_id, t.track_id)})))))) : empty('No songs found', 'Try other words.')) : null,
    query && !findRefused ? showMore(findList, found.length, findRes.total, 'songs') : null, box) : null);
}
// Edit details and sharing (owner), or create a playlist. A direct link opens the form for anyone; Tidepool
// refuses a change from someone who is not the owner, and the refusal is shown in the form.
async function showPlaylistForm(id, r) {
  const p = id ? (await own(call(T.playlist, {id: me.member_id, playlist_id: id}))).playlist : null;
  const box = errorBox('playlist-settings');
  const name = capped(el('input', {name: 'name', required: '', value: p?.name || ''}), NAME_MAX, 'A playlist name can be at most ' + NAME_MAX + ' characters.', box);
  const desc = capped(el('textarea', {name: 'description', rows: '2'}, p?.description || ''), DESC_MAX, 'A description can be at most ' + DESC_MAX + ' characters.', box);
  const visibility = el('div', {class: 'choice', role: 'radiogroup', 'aria-label': 'Who can see it'}, ...Object.keys(VISIBILITY).map(v => el('label', {},
    el('input', {type: 'radio', name: 'visibility', value: v, checked: (p?.visibility || 'private') === v ? '' : false, onchange: () => collabOn()}),
    el('span', {}, el('strong', {}, VISIBILITY[v]), el('small', {}, VIS_HELP[v])))));
  const owner = p ? p.owner_member_id : me.member_id;
  const family = fam.members.filter(m => m.status === 'active' && m.member_id !== owner);
  const collab = el('div', {class: 'choice', 'aria-label': 'Collaborators'}, ...family.map(m => el('label', {},
    el('input', {type: 'checkbox', name: 'collaborators', value: m.member_id, checked: p?.collaborators.includes(m.member_id) ? '' : false,
      disabled: (p?.visibility || 'private') === 'collaborative' ? undefined : ''}),
    el('span', {}, el('strong', {}, m.display_name), el('small', {}, AGE[m.age_group] + (m.explicit_filter ? ' · explicit filter on: explicit tracks are kept but skipped for them' : ''))))));
  // The collaborator boxes are open only while "Collaborative" is chosen (never while the page is busy: an open box is
  // then held, data-locked, and controls() releases it with the rest of the form).
  const collabOn = () => {
    const open = visibility.querySelector('input[name=visibility]:checked')?.value === 'collaborative', held = busy || reading > 0;
    for (const x of collab.querySelectorAll('input')) { x.disabled = !open || held; if (open && held) x.dataset.locked = ''; else delete x.dataset.locked; }
  };
  const form = el('form', {class: 'form', 'data-form': 'playlist-settings', novalidate: '', onsubmit: e => {
    e.preventDefault();
    // Only a collaborative playlist has collaborators: for a private or shared one none are sent (Tidepool clears them).
    const fd = new FormData(form), vis = fd.get('visibility');
    const values = {name: fd.get('name').trim(), description: fd.get('description').trim(), visibility: vis, collaborators: vis === 'collaborative' ? fd.getAll('collaborators') : []};
    // A required field gets the page's own message, not only the browser's bubble.
    name.removeAttribute('aria-invalid');
    if (!values.name) return ownCheck(box, 'Give the playlist a name.', 'required', name);
    if (!p) return write(T.createPlaylist, {id: me.member_id, ...values, ...(values.collaborators.length ? {} : {collaborators: undefined})}, {box, about: one('New playlist “' + values.name + '”', 'create', values.name), opens: res => [['playlist', res.playlist_id], 'Open the playlist'], done: res => 'Created “' + res.name + '”.',
      context: {invalid: values.name ? 'Tidepool couldn’t create that playlist: check the name and collaborators.' : 'Give the playlist a name.'}});
    const patch = {};
    // A text nobody changed here is never sent, also when it is stored with spaces or line breaks this form would trim.
    for (const k of ['name', 'description', 'visibility']) if (values[k] !== (p[k] || '') && (k === 'visibility' || changedHere(k === 'name' ? name : desc))) patch[k] = values[k];
    if (JSON.stringify([...values.collaborators].sort()) !== JSON.stringify([...p.collaborators].sort())) patch.collaborators = values.collaborators;
    if (!Object.keys(patch).length) return ownCheck(box, 'Nothing has changed.');
    write(T.playlistSettings, {id: me.member_id, playlist_id: p.playlist_id, patch}, {box, about: fieldsOf(patch, {name: 'Name “' + values.name + '” for “' + p.name + '”', description: 'Description of “' + p.name + '”', visibility: 'Who can see “' + p.name + '”', collaborators: 'Who can edit “' + p.name + '”'}, 'playlist', p.playlist_id), opens: () => [['playlist', p.playlist_id], 'Open the playlist'],
      // Made private or shared, the playlist keeps no collaborators: Tidepool names in replaced who can no longer edit it.
      done: res => 'Saved “' + res.name + '”.' + (res.visibility !== 'collaborative' && res.replaced?.collaborators?.length && !res.collaborators.length
        ? ' ' + listText(res.replaced.collaborators.map(memberName)) + ' can no longer edit it.' : ''),
      context: {owner: 'Only ' + p.owner_name + ', the owner, can change it.', invalid: 'Tidepool couldn’t save that: check the name and collaborators.'}});
  }},
  field(['Name ', el('span', {class: 'req'}, '(required)')], name, {class: 'field full'}), field('Description', desc, {class: 'field full'}),
  el('fieldset', {class: 'full'}, el('span', {class: 'muted'}, 'Who can see it'), visibility),
  el('fieldset', {class: 'full', 'data-collaborators': ''}, el('span', {class: 'muted'}, 'Collaborators (a collaborative playlist only: they can add, remove and reorder its songs)'), collab),
  el('div', {class: 'form-actions full'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': p ? 'save-playlist' : 'create-playlist-submit'}, p ? 'Save' : 'Create'),
    link(p ? ['playlist', p.playlist_id] : ['library'], {class: 'pill', 'data-cancel': '', 'data-leaves': ''}, 'Cancel')), el('div', {class: 'full'}, box));
  draw(r, el('h2', {class: 'page-title'}, p ? 'Edit details: ' + p.name : 'Create playlist'), readOnlyNote(),
    p && p.your_role !== 'owner' ? el('div', {class: 'banner warn', 'data-not-owner': ''}, el('p', {}, el('strong', {}, 'Only ' + p.owner_name + ' can change these settings'),
      'You are ' + (p.your_role === 'collaborator' ? 'a collaborator' : 'a viewer') + ' on this playlist. Tidepool will refuse a change from your account.')) : null,
    writable() ? form : null);
}

// A search's first results come into view under its field, which stays in view above them.
function showResults(form) {
  const top = form.getBoundingClientRect().top - (innerWidth > 860 ? root.querySelector('.tp-head').getBoundingClientRect().bottom : 0) - 12;
  let end = form.nextElementSibling;
  while (end?.nextElementSibling && !end.matches('.card, .empty, .inline-error:not([hidden])')) end = end.nextElementSibling;
  const need = Math.min(end.getBoundingClientRect().top + Math.min(end.offsetHeight, 240) + 12 - innerHeight, top);
  if (need > 0) scrollOwn(() => window.scrollBy(0, need));
}

// ---------- Album, artist and song pages ----------
async function showAlbum(r) {
  const [id] = r.args;
  const [{item: a}, devs, dls] = await Promise.all([own(call(T.item, {item_id: id})), call(T.devices, {id: me.member_id}), call(T.downloads, {id: me.member_id})]);
  const saved = savedHas('album', id), mine = dls.downloads.filter(d => d.item_id === id && d.status !== 'removed');
  draw(r, el('div', {class: 'hero', 'data-hue': String(hue(id) % 6), 'data-album-id': id}, cover(id, a.title, 'album', 'big'),
    el('div', {}, el('span', {class: 'kind'}, {single: 'Single', ep: 'EP'}[a.album_type] || 'Album'), el('h2', {class: a.title.length > 18 ? 'long' : ''}, a.title),
      el('p', {class: 'meta'}, link(['artist', a.artist_id], {class: 'artist-link'}, mini('artist', a.artist_id), el('strong', {}, a.artist_credit || a.artist_name)), el('span', {class: 'dot'}, '·'), a.released.slice(0, 4),
        el('span', {class: 'dot'}, '·'), plural(a.track_count, 'song') + ', ' + total(a.duration_s), el('span', {class: 'dot'}, '·'), size(a.bytes),
        a.explicit_tracks ? [el('span', {class: 'dot'}, '·'), plural(a.explicit_tracks, 'explicit track')] : null,
        a.availability === 'removed' ? el('span', {class: 'tag removed'}, 'Unavailable') : null))),
  el('div', {class: 'action-row'},
    can(saved ? T.unsave : T.save) ? button(saved ? '♥ Saved' : '♡ Save to Your Library', {class: 'pill' + (saved ? ' on' : ''), 'data-action': saved ? 'unsave-album' : 'save-album', 'data-toggle': 'save', 'data-saved': String(saved), ...(saved ? POPUP : {})},
      () => saveToggle('album', id, a.title, saved)) : null,
    ...mine.map(d => downloadBadge(d, devs.devices)),
    can(T.download) ? button('↓ Download', {class: 'pill', 'data-action': 'download-album', ...POPUP}, () => chooseDevice(devs.devices, {title: 'Download “' + a.title + '”', sub: plural(a.track_count, 'song') + ' · ' + size(a.bytes), bytes: a.bytes,
      run: d => write(T.download, {id: me.member_id, device_id: d.device_id, item_type: 'album', item_id: id}, {about: one('Download “' + a.title + '” to ' + d.name, 'download', d.device_id, 'album', id), done: res => 'Downloading “' + a.title + '” to ' + d.name + ': queued until ' + when(res.completes_at, {date: false}) + '.', context: {device: d, bytes: a.bytes}})})) : null),
  // A removed album's songs are removed with it: each row is marked as a removed song's is.
  readOnlyNote(), trackTable(a.tracks.map((t, i) => ({...t, position: i + 1, availability: a.availability === 'removed' ? 'removed' : t.availability})), {album: false}));
}
async function showArtist(r) {
  const {item: a} = await own(call(T.item, {item_id: r.args[0]}));
  // Popular, as on Spotify's artist page: the artist's songs most played by this member (catalog order breaks ties), five
  // at most, in the artist's own read (popular_tracks): no read per album.
  // A song of a removed album (the artist's albums, in the same read, say which) is marked as a removed song is.
  const gone = new Set(a.albums.filter(x => x.availability === 'removed').map(x => x.album_id));
  const popular = (a.popular_tracks || []).map(t => gone.has(t.album_id) ? {...t, availability: 'removed'} : t);
  // Spotify's artist page puts the artist's photograph behind the name; the artist's portrait, enlarged and blurred (it
  // is a 256 px file), sits behind the header here, as the show page's artwork does.
  const wash = photo('artist', a.artist_id);
  if (wash) { wash.className = 'wash-img'; wash.alt = ''; wash.setAttribute('aria-hidden', 'true'); }
  draw(r, el('div', {class: 'hero' + (wash ? ' wash' : ''), 'data-hue': String(hue(a.artist_id) % 6)}, wash, cover(a.artist_id, a.name, 'artist', 'big round'),
    el('div', {}, el('span', {class: 'kind'}, 'Artist'), el('h2', {}, a.name), el('p', {class: 'desc'}, a.bio))),
  popular.length ? el('section', {class: 'section', 'data-section': 'popular'}, sectionHead('Popular'), trackTable(popular)) : null,
  el('section', {class: 'section'}, sectionHead('Discography'), el('div', {class: 'grid'}, ...a.albums.map(x => link(['album', x.album_id], {class: 'tile', 'data-album-id': x.album_id},
    // A removed album says so first, as its own page does.
    cover(x.album_id, x.title, 'album'), el('strong', {}, x.title), el('small', {}, (gone.has(x.album_id) ? 'Unavailable · ' : '') + x.released.slice(0, 4) + ' · ' + ({single: 'Single', ep: 'EP'}[x.album_type] || 'Album') + ' · ' + plural(x.track_count, 'song')))))));
}
async function showTrack(r) {
  const [{item: t}, devs] = await Promise.all([own(call(T.item, {item_id: r.args[0]})), call(T.devices, {id: me.member_id})]);
  const saved = savedHas('track', t.track_id), lists = editablePlaylists();
  draw(r, el('div', {class: 'hero', 'data-hue': String(hue(t.album_id) % 6), 'data-track-id': t.track_id}, cover(t.album_id, t.album_title, 'album', 'big'),
    el('div', {}, el('span', {class: 'kind'}, 'Song'), el('h2', {class: t.title.length > 18 ? 'long' : ''}, t.title),
      el('p', {class: 'meta'}, t.explicit ? eBadge() : null, link(['artist', t.artist_id], {class: 'artist-link'}, mini('artist', t.artist_id), el('strong', {}, t.artist_credit || t.artist_name)), el('span', {class: 'dot'}, '·'),
        link(['album', t.album_id], {}, t.album_title), el('span', {class: 'dot'}, '·'), mmss(t.duration_s), el('span', {class: 'dot'}, '·'), plural(t.plays || 0, 'play') + ' by you',
        t.filtered ? el('span', {class: 'tag filtered'}, 'Filtered for you') : null, unavailableSong(t) ? el('span', {class: 'tag removed'}, 'Unavailable') : null))),
  el('div', {class: 'action-row'},
    can(saved ? T.unsave : T.save) ? button(saved ? '♥ Saved' : '♡ Save', {class: 'pill' + (saved ? ' on' : ''), 'data-action': saved ? 'unsave-track' : 'save-track', 'data-toggle': 'save', ...(saved ? POPUP : {})}, () => saveToggle('track', t.track_id, t.title, saved)) : null,
    can(T.editTracks) && lists.length ? button('+ Add to playlist', {class: 'pill', 'data-action': 'add-to-playlist', ...POPUP}, () => addToPlaylist(t.track_id, t.title, lists)) : null,
    can(T.download) ? button('↓ Download', {class: 'pill', 'data-action': 'download-track', ...POPUP}, () => chooseDevice(devs.devices, {title: 'Download “' + t.title + '”', sub: size(t.bytes), bytes: t.bytes,
      run: d => write(T.download, {id: me.member_id, device_id: d.device_id, item_type: 'track', item_id: t.track_id}, {about: one('Download “' + t.title + '” to ' + d.name, 'download', d.device_id, 'track', t.track_id), done: res => 'Downloading “' + t.title + '” to ' + d.name + ': queued until ' + when(res.completes_at, {date: false}) + '.', context: {device: d, bytes: t.bytes}})})) : null,
    t.clean_version_id ? link(['track', t.clean_version_id], {class: 'pill', 'data-action': 'clean-version'}, 'Clean version') : null),
  readOnlyNote());
}

// ---------- Podcasts: show page, episode rows and their menu, episode page ----------
function downloadBadge(d, devices) {
  const dev = devices.find(x => x.device_id === d.device_id)?.name || d.device_id;
  const text = d.status === 'queued' ? 'Queued on ' + dev + (d.completes_at ? ' · done ' + when(d.completes_at, {date: false}) : '')
    : d.status === 'needs_check' ? 'Needs a check-in on ' + dev + ((d.status_reasons || []).length ? ' (' + d.status_reasons.map(x => NEEDS[x] || label(x)).join(', ') + ')' : '') : 'Downloaded on ' + dev;
  return el('span', {class: 'dl' + (d.status === 'queued' ? ' queued' : d.status === 'needs_check' ? ' needs' : ''), 'data-download-status': d.status, 'data-device': d.device_id}, (d.status === 'downloaded' ? '↓ ' : '') + text);
}
// The episode's length, or the time left with a bar, or Played, in one pill (as on a podcast show page).
const short = s => { const m = Math.max(1, Math.round((s || 0) / 60)); return m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm'; };
function progressText(p, duration) {
  if (!p || p.state === 'unplayed') return [el('span', {class: 'dur-pill', title: mins(duration)}, short(duration))];
  if (p.state === 'played') return [el('span', {class: 'dur-pill played', 'data-played': ''}, '✓ Played')];
  return [el('span', {class: 'dur-pill', 'data-left': duration - p.position_s, title: mmss(duration - p.position_s) + ' left'}, bar(p.position_s / duration), short(duration - p.position_s) + ' left')];
}
// Episode actions shared by the show page, the episode page and Up Next: Play Next, Play Last, download, played.
function queueWith(q, ids, done, about) { return write(T.setUpnext, {id: me.member_id, episode_ids: ids, expected_list_version: q.list_version}, {done, about}); }
const queueIds = q => q.entries.map(e => e.episode_id);
function episodeActions(e, {q, devs, dls}) {
  const inQueue = queueIds(q).indexOf(e.episode_id), mine = dls.downloads.filter(d => d.item_id === e.episode_id && d.status !== 'removed');
  const played = e.progress?.state === 'played';
  return tidy([
    can(T.setUpnext) && inQueue < 0 ? {text: 'Play Next', action: 'play-next', ico: '⤒', run: () => queueWith(q, [e.episode_id, ...queueIds(q)], '“' + e.title + '” is next in Up Next.', one('Play “' + e.title + '” next', 'queue', e.episode_id, 'next'))} : null,
    can(T.setUpnext) && inQueue < 0 ? {text: 'Play Last', action: 'play-last', ico: '⤓', run: () => queueWith(q, [...queueIds(q), e.episode_id], '“' + e.title + '” is last in Up Next.', one('Play “' + e.title + '” last', 'queue', e.episode_id, 'last'))} : null,
    can(T.setUpnext) && inQueue >= 0 ? {text: 'Remove from Up Next', action: 'unqueue', ico: '≡', run: () => queueWith(q, queueIds(q).filter(x => x !== e.episode_id), 'Removed “' + e.title + '” from Up Next.', one('Remove “' + e.title + '” from Up Next', 'queue', e.episode_id, 'remove'))} : null,
    '-',
    can(T.download) ? {text: mine.length ? 'Download to another device…' : 'Download…', action: 'download', ico: '↓', popup: true, run: () => downloadEpisode(e, devs.devices)} : null,
    can(T.removeDownload) ? mine.map(d => ({text: 'Remove download from ' + (devs.devices.find(x => x.device_id === d.device_id)?.name || d.device_id), action: 'remove-download', ico: '✕', run: () => removeDownload(d, devs.devices)})) : null,
    '-',
    can(T.setProgress) ? {text: played ? 'Mark as Unplayed' : 'Mark as Played', action: played ? 'mark-unplayed' : 'mark-played', ico: '✓',
      run: () => write(T.setProgress, {id: me.member_id, episode_id: e.episode_id, state: played ? 'unplayed' : 'played'}, {about: one('Mark “' + e.title + '” as ' + (played ? 'unplayed' : 'played'), 'progress', e.episode_id, 'played'), done: res => '“' + e.title + '” marked as ' + (res.state === 'played' ? 'played' : 'unplayed') + '.'})} : null,
    {text: 'Go to episode', path: ['episode', e.episode_id], action: 'go-episode', ico: '›'}].flat());
}
function downloadEpisode(e, devices) {
  chooseDevice(devices, {title: 'Download “' + e.title + '”', sub: e.show_title + ' · ' + mins(e.duration_s) + (e.bytes ? ' · ' + size(e.bytes) : ''), bytes: e.bytes,
    run: d => write(T.download, {id: me.member_id, device_id: d.device_id, item_type: 'episode', item_id: e.episode_id},
      {about: one('Download “' + e.title + '” to ' + d.name, 'download', d.device_id, 'episode', e.episode_id), done: res => 'Downloading “' + e.title + '” to ' + d.name + ': queued until ' + when(res.completes_at, {date: false}) + '.', context: {device: d, bytes: e.bytes}})});
}
async function removeDownload(d, devices) {
  const dev = devices.find(x => x.device_id === d.device_id)?.name || d.device_id;
  if (await confirmDialog({title: d.status === 'queued' ? 'Cancel this download?' : 'Remove download?', text: '“' + d.title + '” (' + size(d.bytes) + ') leaves ' + dev + '. Your progress, Up Next and library are not changed.', ok: 'Remove'}))
    write(T.removeDownload, {id: me.member_id, download_id: d.download_id}, {about: one('Remove “' + d.title + '” from ' + dev, 'undownload', d.download_id), done: res => 'Removed “' + d.title + '” from ' + dev + ': ' + size(res.bytes_freed) + ' freed, ' + size(res.free_bytes_after) + ' free now.'});
  else answer('Nothing was removed.');
}
function episodeRow(e, ctx, art) {
  const mine = ctx.dls.downloads.filter(d => d.item_id === e.episode_id && d.status !== 'removed'), pos = queueIds(ctx.q).indexOf(e.episode_id);
  return el('div', {class: 'ep' + (art ? ' art-row' : '') + (e.availability === 'removed' ? ' unavailable' : ''), 'data-episode-id': e.episode_id, 'data-state': e.progress?.state || 'unplayed'},
    el('div', {}, el('span', {class: 'date'}, when(e.published_at, {time: false}) + (epLabel(e) ? ' · ' + epLabel(e) : '')),
      // A queued episode carries Pocket Casts' queued marker before its title.
      el('h4', {}, pos >= 0 ? el('span', {class: 'queued-mark', 'data-queued-mark': pos + 1, 'aria-label': 'In Up Next'}, '▸≡') : null, link(['episode', e.episode_id], {}, e.title)), e.notes ? el('p', {class: 'notes', ...feedText(e.show_id)}, plainText(e.notes)) : null,
      el('div', {class: 'ep-state'}, e.explicit ? eBadge() : null, ...progressText(e.progress, e.duration_s),
        e.availability === 'removed' ? el('span', {class: 'tag removed'}, 'Removed') : null,
        pos >= 0 ? el('span', {class: 'tag you', 'data-in-queue': pos + 1}, 'In Up Next · #' + (pos + 1)) : null,
        ...mine.map(d => downloadBadge(d, ctx.devs.devices)))),
    art ? cover(e.show_id || art, e.show_title || '', 'show', 'mid') : null,
    el('div', {class: 'side'}, writable() ? el('button', {type: 'button', class: 'menu-btn', 'data-episode-menu': e.episode_id, ...POPUP, 'aria-label': 'More options for ' + e.title,
      onclick: () => openMenu(e.title, e.show_title + ' · ' + when(e.published_at, {time: false}), episodeActions(e, ctx))}, '⋯') : null));
}
const DELETE_DAYS = [null, 1, 2, 3, 7, 14, 30];
// The four real shows' description and episode notes are their RSS feed's own text, under the feed's own licence or
// copyright statement; the other four shows' text is Tidepool's own. The credits file (/img/credits.json, its "texts")
// names each real show's feed, the feed's statement and licence, and what was changed: the text is plain text, with the
// feed's HTML, links, e-mail addresses and phone numbers left out (each such sentence whole), cut at a sentence end where
// it ran past 600 characters, and Hacker Public Radio's without its Markdown marks and with "• " for a list's "* " (plainText()). Each real show credits it on its page, under its episodes' notes and on the credits page.
let creditsFile = null, textCredits = {};
async function loadCredits() {
  if (!creditsFile) { creditsFile = await request('/img/credits.json'); textCredits = creditsFile.texts || {}; }
  return creditsFile;
}
// The feed's own text is marked as such (data-feed-text), so a reader and the tests can tell it from Tidepool's own words.
const feedText = showId => textCredits[showId] ? {'data-feed-text': ''} : {};
function textCredit(showId, {host = null, what = 'Description and episode notes'} = {}) {
  const c = textCredits[showId];
  if (!c) return null;
  return el('p', {class: 'muted text-credit', 'data-text-credit': showId}, what + ': from the ', outside(c.site, c.feed + ' feed', {'data-text-source': ''}),
    ', by ' + (host || c.by) + ' · ', outside(c.licence_url, c.licence, {'data-text-licence': ''}), '. ' + c.changes);
}
// A few of Hacker Public Radio's notes were written in Markdown or keep part of an HTML entity; the page shows them as
// plain text: ```code``` and a `code` span, **bold**, *emphasis*, a "### heading ###" that opens the notes and a ":- "
// list mark before bold text, each without its marks, a "~~" standing alone left out, and "&amp" as "&". The "* " before
// each point of a list, two or more in one text, each before a capital, shows as "• ". Everything else stays as written: a crontab
// line's stars, a lone "* " and a "marked *", rows of dashes or equals signs, what is inside
// code, a shell command run in backticks (wget `curl … | head -1`), "# 2", "# a comment" and a name such as "Rho`n".
// The records keep their text; only the page drops the marks.
function plainText(text) {
  const point = /(?<=[^\s*]) \* (?=[A-Z])/g, list = (text.match(point) || []).length > 1;
  return text.split(/(```[\s\S]+?```|(?<!\w)`[^`\n]+`(?!\w))/).map((part, i) =>
    i % 2 === 0 ? part.replace(/^(#{2,6}) +([^#\n]+?) +\1(?!#)/, (all, marks, words) => i ? all : words)
      .replace(/:- (?=\*\*)/g, ': ')
      .replace(/(^|\s)~~(?=\s|$)/g, '')
      .replace(point, list ? ' • ' : '$&')
      .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
      .replace(/(^|[\s("'])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?=[\s.,;:!?)"']|$)/g, '$1$2')
      : part.startsWith('```') ? part.slice(3, -3).trim() : /^`\w+ /.test(part) ? part : part.slice(1, -1))
    .join('').replace(/&amp(?:;|(?![\w;=]))/g, '&');
}
// An episode's number as its show's feed gives it: "S8 E5" where the feed numbers episodes within seasons (season set),
// "Episode 115" where it numbers them straight through, nothing where it gives no number.
const epLabel = e => e.number == null ? '' : e.season != null ? 'S' + e.season + ' E' + e.number : 'Episode ' + e.number;
async function showShow(r) {
  const [id] = r.args, all = ui.shows[id] === 'all';
  const [eps, {item: info}, dls, devs, q] = await Promise.all([own(all ? paged(T.episodes, {show_id: id}, 'episodes', 200, 'show/' + id) : call(T.episodes, {show_id: id, limit: 20})), own(call(T.item, {item_id: id})),
    call(T.downloads, {id: me.member_id}), call(T.devices, {id: me.member_id}), call(T.upnext, {id: me.member_id}), loadCredits().catch(() => null)]);
  const s = eps.show, f = side.follows.find(x => x.show_id === id), ctx = {q, devs, dls}, box = errorBox('follow-settings');
  // Each episode's notes come in the episode list itself (shows.get_episodes): no read per episode.
  const editable = can(T.followSettings), more = side.follows.filter(x => x.show_id !== id).slice(0, 4);
  // Every count follows.update_settings takes (0 to 10), so a count set elsewhere is always shown, and kept by a save.
  const dl = select('auto_download_count', Array.from({length: 11}, (_, n) => [n, n ? 'Newest ' + plural(n, 'episode') : 'Off']), f?.auto_download_count ?? 0);
  const days = [...new Set([...DELETE_DAYS, f?.auto_delete_days ?? null])].sort((a, b) => (a ?? 0) - (b ?? 0));
  const del = select('auto_delete_days', days.map(n => [n ?? '', n == null ? 'Never' : plural(n, 'day') + ' after playing']), f?.auto_delete_days ?? '');
  if (!editable) dl.disabled = del.disabled = true;
  const settings = f ? el('form', {class: 'card section', 'data-follow-settings': '', 'data-form': 'follow-settings', onsubmit: e => {
    e.preventDefault();
    // A count the list could not show (none chosen) is left as saved, never sent as Off.
    const patch = {}, n = dl.value === '' ? f.auto_download_count : Number(dl.value), d = del.value === '' ? null : Number(del.value);
    if (n !== f.auto_download_count) patch.auto_download_count = n;
    if (d !== f.auto_delete_days) patch.auto_delete_days = d;
    if (!Object.keys(patch).length) return ownCheck(box, 'Nothing has changed.');
    write(T.followSettings, {id: me.member_id, show_id: id, patch}, {box, about: fieldsOf(patch, {auto_download_count: 'Automatic downloads of ' + s.title, auto_delete_days: 'Remove played downloads of ' + s.title}, 'show', id), done: 'Settings for ' + s.title + ' saved.'});
  }}, el('h3', {}, 'Settings for this show'),
  el('div', {class: 'filters'}, field('Automatic downloads', dl), field('Remove played downloads', del),
    can(T.followSettings) ? el('div', {class: 'form-actions'}, el('button', {type: 'submit', 'data-write': '', 'data-action': 'save-follow-settings'}, 'Save settings')) : null), box,
  el('p', {class: 'muted'}, 'New episodes: a notice in Tidepool for every show you follow. Automatic downloads go to your devices with automatic downloads on' +
    (offline(devs.devices).filter(d => d.auto_download).length ? ' (' + offline(devs.devices).filter(d => d.auto_download).map(d => d.name).join(', ') + ').' : '; none of your devices has it on.'))) : null;
  // Apple Podcasts washes a show's header with its artwork; the same picture, enlarged and blurred, sits behind the header here.
  const wash = photo('show', id);
  if (wash) { wash.className = 'wash-img'; wash.alt = ''; wash.setAttribute('aria-hidden', 'true'); }
  draw(r, el('div', {class: 'hero' + (wash ? ' wash' : ''), 'data-hue': String(hue(id) % 6), 'data-show-id': id}, wash, cover(id, s.title, 'show', 'big'),
    el('div', {}, el('span', {class: 'kind'}, 'Podcast'), el('h2', {class: s.title.length > 18 ? 'long' : ''}, s.title),
      el('p', {class: 'meta'}, el('strong', {}, s.publisher), el('span', {class: 'dot'}, '·'), plural(s.episode_count, 'episode'), s.explicit ? [el('span', {class: 'dot'}, '·'), eBadge()] : null,
        s.availability === 'removed' ? el('span', {class: 'tag removed'}, 'Removed') : null),
      info.description ? el('p', {class: 'desc', ...feedText(id)}, plainText(info.description)) : null)),
  el('div', {class: 'action-row'},
    f ? (can(T.unfollow) ? button('✓ Following', {class: 'pill on', 'data-action': 'unfollow', 'data-toggle': 'follow', 'data-following': 'true', ...POPUP}, async () => {
      if (await confirmDialog({title: 'Unfollow ' + s.title + '?', text: 'New episodes stop arriving and pending automatic deletions are cancelled. Episodes already downloaded stay on your devices until you remove them.', ok: 'Unfollow'}))
        write(T.unfollow, {id: me.member_id, show_id: id}, {about: one('Unfollow ' + s.title, 'followed', id), done: res => 'Unfollowed ' + s.title + '.' + (res.downloads_kept ? ' Its ' + plural(res.downloads_kept, 'download') + ' ' + (res.downloads_kept === 1 ? 'was' : 'were') + ' kept.' : '')});
      else answer('You still follow ' + s.title + '.');
    }) : el('span', {class: 'pill on', 'data-following': 'true'}, '✓ Following'))
      : can(T.follow) ? button('+ Follow', {class: 'pill', 'data-action': 'follow', 'data-toggle': 'follow', 'data-following': 'false'}, () => write(T.follow, {id: me.member_id, show_id: id}, {about: one('Follow ' + s.title, 'followed', id), done: 'Following ' + s.title + '.'})) : null,
    s.latest_episode_id ? link(['episode', s.latest_episode_id], {class: 'pill', 'data-action': 'latest-episode'}, 'Latest episode') : null,
    f ? el('span', {class: 'muted', 'data-followed-at': f.followed_at}, 'Following since ' + when(f.followed_at, {time: false}) + ' · ' + (f.unplayed_count ? f.unplayed_count + ' unplayed' : 'all played')) : null),
  readOnlyNote(),
  el('section', {class: 'section'}, sectionHead('Episodes', el('span', {class: 'muted'}, all || eps.total <= eps.episodes.length ? plural(eps.total, 'episode') + ', newest first' : 'Newest ' + eps.episodes.length + ' of ' + eps.total)),
    // A removed show's episodes are removed with it: each row is marked as a removed episode's is.
    eps.episodes.length ? el('div', {class: 'ep-list'}, ...eps.episodes.map(e => episodeRow(s.availability === 'removed' ? {...e, availability: 'removed'} : e, ctx, id))) : empty('No episodes yet', 'New episodes appear here when they are published.'),
    !all && eps.total > eps.episodes.length ? el('div', {class: 'form-actions'}, el('button', {type: 'button', 'data-action': 'all-episodes', onclick: () => { ui.shows[id] = 'all'; refresh(); }}, 'See all ' + plural(eps.total, 'episode'))) : null,
    all ? showMore('show/' + id, eps.episodes.length, eps.total, 'episodes') : null),
  settings,
  more.length ? el('section', {class: 'section', 'data-section': 'more-shows'}, sectionHead('More shows you follow'), el('div', {class: 'shelf'}, ...more.map(m => link(['show', m.show_id], {class: 'tile', 'data-show-id': m.show_id},
    cover(m.show_id, m.title, 'show'), el('strong', {}, m.title), el('small', {}, followedLine(m)))))) : null,
  textCredit(id));
}
async function showEpisode(r) {
  const [id] = r.args;
  const [{item: e}, prog, dls, devs, q] = await Promise.all([own(call(T.item, {item_id: id})), call(T.progress, {id: me.member_id, episode_ids: [id]}).catch(() => ({progress: []})),
    call(T.downloads, {id: me.member_id}), call(T.devices, {id: me.member_id}), call(T.upnext, {id: me.member_id}), loadCredits().catch(() => null)]);
  if (e.item_type !== 'episode') throw noRecord('That is not an episode.');
  const p = prog.progress[0], ctx = {q, devs, dls}, pos = queueIds(q).indexOf(id), box = errorBox('resume');
  const mine = dls.downloads.filter(d => d.item_id === id && d.status !== 'removed');
  const input = el('input', {name: 'position', value: mmss(e.progress.position_s || 0), inputmode: 'numeric', 'aria-label': 'Position (minutes:seconds)'});
  const state = e.progress.state;
  const who = p?.updated_at ? (p.set_by === 'agent' ? 'Set in Tidepool ' + when(p.updated_at) + (p.replaced ? '; it replaced ' + replacedText(p.replaced) : '') + '.'
    : 'From your listening, ' + when(p.updated_at) + '.') : 'You haven’t listened to this episode.';
  draw(r, el('div', {class: 'hero', 'data-hue': String(hue(e.show_id) % 6), 'data-episode-id': id}, cover(e.show_id, e.show_title, 'show', 'big'),
    el('div', {}, el('span', {class: 'date'}, el('time', {datetime: e.published_at, title: when(e.published_at)}, when(e.published_at, {time: false})), epLabel(e) ? ' · ' + epLabel(e) : ''),
      el('h2', {class: e.title.length > 18 ? 'long' : ''}, e.title),
      link(['show', e.show_id], {class: 'show-link', 'data-show-link': e.show_id}, mini('show', e.show_id), e.show_title + ' ›'),
      el('p', {class: 'meta'}, ...progressText(e.progress, e.duration_s), state === 'unplayed' ? null : [el('span', {class: 'dot'}, '·'), mins(e.duration_s)], el('span', {class: 'dot'}, '·'), size(e.bytes),
        e.explicit ? [el('span', {class: 'dot'}, '·'), eBadge()] : null))),
  el('div', {class: 'col-episode'}, removedEntry(e) ? el('div', {class: 'banner error', 'data-removed': ''}, el('p', {}, el('strong', {}, 'No longer available on Tidepool'), 'It stays in your history and progress, but it can’t be added to Up Next, saved or downloaded.')) : null,
  e.notes ? el('section', {class: 'section'}, sectionHead('Episode notes'), el('p', {class: 'desc', ...feedText(e.show_id)}, plainText(e.notes)), textCredit(e.show_id, {host: e.host, what: 'Notes'})) : null,
  readOnlyNote(),
  el('section', {class: 'card section', 'data-progress': state, 'data-position': e.progress.position_s, 'data-set-by': p?.set_by || ''},
    el('h3', {}, state === 'played' ? '✓ Played' + (e.played_at ? ' · ' + when(e.played_at) : '') : state === 'in_progress' ? 'In progress' : 'Not started'),
    state === 'in_progress' ? el('div', {class: 'ep-state'}, bar(e.progress.position_s / e.duration_s), mmss(e.progress.position_s) + ' of ' + mmss(e.duration_s) + ' · ' + mmss(e.duration_s - e.progress.position_s) + ' left') : null,
    el('p', {class: 'muted', 'data-who': ''}, who),
    can(T.setProgress) ? el('form', {class: 'filters', 'data-form': 'resume', onsubmit: ev => {
      ev.preventDefault();
      const s = parsePosition(input.value);
      if (s == null) return ownCheck(box, 'Enter a time such as 31:10, or a number of minutes.', 'format');
      // progress.set takes a position from 1 s to its schema's 86,400 s: a time outside that is said in the page's own
      // words and not sent (0:00, or a number of minutes so large it is past any episode). Within it, Tidepool itself
      // refuses a position past this episode's end, and the page explains that refusal.
      if (s < 1) return ownCheck(box, 'Enter a time after 0:00, such as 31:10.', 'range');
      if (s > POSITION_MAX) return ownCheck(box, 'That position is past the end of this ' + mmss(e.duration_s) + ' episode. Nothing was changed.', 'range');
      write(T.setProgress, {id: me.member_id, episode_id: id, state: 'in_progress', position_s: s}, {box, about: one('Resume “' + e.title + '” from ' + input.value.trim(), 'progress', id, 'position'), context: {typed: input.value.trim()}, done: res => '“' + e.title + '” set to ' + mmss(res.position_s) + ' (' + mmss(e.duration_s - res.position_s) + ' left).'});
    }}, field(['Resume from (min:sec) ', el('span', {class: 'req'}, '(required)')], input), el('div', {class: 'form-actions'}, el('button', {type: 'submit', 'data-write': '', 'data-action': 'set-position'}, 'Set position'))) : null, box),
  el('div', {class: 'action-row'},
    pos >= 0 ? el('span', {class: 'tag you', 'data-in-queue': pos + 1}, 'In Up Next · #' + (pos + 1)) : null, ...mine.map(d => downloadBadge(d, devs.devices)),
    ...episodeActions({...e, progress: e.progress}, ctx).filter(x => x !== '-' && !x.path).map(x => button(x.text, {class: 'pill', 'data-action': x.action, ...(x.popup ? POPUP : {})}, x.run))),
  e.chapters?.length ? el('details', {class: 'section chapters-box', 'data-section': 'chapters', 'data-details': 'chapters'}, el('summary', {}, 'Chapters', el('span', {class: 'muted'}, ' · ' + e.chapters.length)), el('ol', {class: 'chapters'}, ...e.chapters.map(c => el('li', {}, el('time', {}, mmss(c.start_s)), c.title)))) : null));
}
const replacedText = x => x.state === 'in_progress' ? 'in progress at ' + mmss(x.position_s) : label(x.state).toLowerCase();

// ---------- Up Next: an ordered queue with its total time ----------
// An episode is removed when it was removed itself or its show was (availability is the episode's own, show_availability
// its show's): it is marked Removed and offers no download.
const removedEntry = e => e.availability === 'removed' || e.show_availability === 'removed';
async function showUpnext(r) {
  const [q, devs] = await Promise.all([call(T.upnext, {id: me.member_id}), call(T.devices, {id: me.member_id})]);
  // Each row shows its show's art and the episode's date, both in the queue read (upnext.get): no read per episode.
  const ids = queueIds(q), move = (from, to) => { const x = [...ids]; x.splice(to, 0, ...x.splice(from, 1)); return x; };
  const moveTo = (e, from, to, top = false) => to >= 0 && to < ids.length && to !== from ? queueWith(q, move(from, to), res => 'Moved “' + e.title + '” to #' + (res.episode_ids.indexOf(e.episode_id) + 1) + '.', one('Move “' + e.title + '” ' + (top ? 'to the top' : to < from ? 'up' : 'down') + ' in Up Next', 'queue', e.episode_id, top ? 'top' : to < from ? 'up' : 'down')) : null;
  let run = 0, dragging = -1;
  // As in Pocket Casts: art, title over show, date and length, then the row menu, the row's main control (here
  // Download, as Tidepool does not play audio) and a drag handle. Drag a row, or focus its handle and use the arrow keys.
  const rows = q.entries.map((e, i) => {
    run += e.remaining_s;
    const gone = removedEntry(e);
    const dl = (e.downloads || []).filter(d => d.status !== 'removed');
    const menuItems = writable() && can(T.setUpnext) ? [
      i > 0 ? {text: 'Move to top', action: 'top', ico: '⤒', run: () => moveTo(e, i, 0, true)} : null,
      i > 0 ? {text: 'Move up', action: 'up', ico: '↑', run: () => moveTo(e, i, i - 1)} : null,
      i < ids.length - 1 ? {text: 'Move down', action: 'down', ico: '↓', run: () => moveTo(e, i, i + 1)} : null,
      {text: 'Remove from Up Next', action: 'unqueue', ico: '×', run: () => queueWith(q, ids.filter(x => x !== e.episode_id), 'Removed “' + e.title + '” from Up Next.', one('Remove “' + e.title + '” from Up Next', 'queue', e.episode_id, 'remove'))},
      '-', {text: 'Go to episode', action: 'go-episode', path: ['episode', e.episode_id]}] : [{text: 'Go to episode', action: 'go-episode', path: ['episode', e.episode_id]}];
    const row = el('div', {class: 'row qrow', 'data-episode-id': e.episode_id, 'data-position': e.position, draggable: writable() && can(T.setUpnext) ? 'true' : null,
      ondragstart: ev => { dragging = i; ev.dataTransfer.effectAllowed = 'move'; },
      ondragover: ev => { if (dragging >= 0) { ev.preventDefault(); row.classList.add('drag-over'); } },
      ondragleave: () => row.classList.remove('drag-over'),
      ondrop: ev => { ev.preventDefault(); row.classList.remove('drag-over'); const from = dragging; dragging = -1; if (from >= 0) moveTo(q.entries[from], from, i); }},
      cover(e.show_id, e.show_title, 'show'),
      el('div', {}, el('strong', {}, link(['episode', e.episode_id], {}, e.title)), el('small', {}, e.show_title),
        el('div', {class: 'ep-state'}, e.state === 'in_progress' ? [bar(e.position_s / e.duration_s), mmss(e.remaining_s) + ' left of ' + mins(e.duration_s)] : e.state === 'played' ? [el('span', {class: 'played'}, '✓ Played'), ' · plays again from the start'] : null,
          el('span', {class: 'muted', 'data-done-after': run}, (e.state === 'unplayed' ? '' : '· ') + 'done after ' + mmss(run) + ' at 1×'),
          gone ? el('span', {class: 'tag removed'}, 'Removed') : null,
          ...dl.map(d => downloadBadge({...d, title: e.title}, devs.devices)))),
      el('span', {class: 'q-when'}, (e.published_at ? when(e.published_at, {time: false, year: false}) + '  ' : '') + (e.state === 'in_progress' ? mmss(e.remaining_s) + ' left' : mins(e.duration_s))),
      el('div', {class: 'acts'},
        el('button', {type: 'button', class: 'q-btn', 'data-row-menu': '', ...POPUP, 'aria-label': 'More for ' + e.title, onclick: () => openMenu(e.title, e.show_title, menuItems)}, '⋯'),
        writable() && can(T.download) && !dl.length && !gone ? button('↓', {class: 'q-btn', 'data-action': 'download', ...POPUP, 'aria-label': 'Download ' + e.title}, () => downloadEpisode({...e, bytes: null}, devs.devices)) : el('span', {class: 'q-btn ghost', 'aria-hidden': 'true'}, dl.length ? '✓' : ''),
        writable() && can(T.setUpnext) ? button('≡', {class: 'q-btn handle', 'data-action': 'drag', 'aria-label': 'Reorder “' + e.title + '”: drag, or use the up and down arrow keys',
          onkeydown: ev => { if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); moveTo(e, i, i + (ev.key === 'ArrowUp' ? -1 : 1)); } }}, () => {}) : null));
    return row;
  });
  // An episode removed from Tidepool can't be downloaded: Download all leaves it out, downloads the rest and names the ones
  // left out, in queue order. One the queue marks removed (its own removal or its show's) is not sent; one Tidepool still
  // refuses as removed (removed since the page read the queue) is skipped, and the run goes on.
  const notOn = device => q.entries.filter(e => !(e.downloads || []).some(d => d.device_id === device.device_id && d.status !== 'removed'));
  const missing = device => notOn(device).filter(e => !removedEntry(e));
  const removedRefusal = e => e.code === 'unavailable' && /removed from Tidepool\.$/.test(e.detail || '');
  const leftOut = ids => { const x = q.entries.filter(e => ids.has(e.episode_id)).map(e => '“' + e.title + '”');
    return x.length ? ' ' + listText(x) + (x.length === 1 ? ' was' : ' were') + ' left out: removed from Tidepool.' : ''; };
  const downloadAll = () => chooseDevice(devs.devices, {title: 'Download Up Next', sub: 'Episodes not yet on the device you choose are downloaded, in queue order.',
    run: d => {
      const marked = new Set(notOn(d).filter(removedEntry).map(e => e.episode_id));
      if (!missing(d).length) return answer('Everything in Up Next ' + (marked.size ? 'that can be downloaded ' : '') + 'is already on ' + d.name + '.' + leftOut(marked));
      return writeAll(missing(d).map(e => ({tool: T.download, args: {id: me.member_id, device_id: d.device_id, item_type: 'episode', item_id: e.episode_id}, context: {device: d}})), {skip: removedRefusal, about: one('Download Up Next to ' + d.name, 'download-queue', d.device_id),
        done: (made, skipped) => (made.length ? 'Downloading ' + plural(made.length, 'episode') + ' to ' + d.name + ': ' + size(made.reduce((n, s) => n + s.result.bytes, 0)) + ' reserved, ' + size(made.at(-1).result.free_bytes_after) + ' free.'
          : 'Nothing was downloaded to ' + d.name + '.') + leftOut(new Set([...marked, ...skipped.map(s => s.args.item_id)]))});
    }});
  const clearAll = async () => {
    if (await confirmDialog({title: 'Clear Up Next?', text: 'All ' + plural(ids.length, 'episode') + ' leave the queue. Progress and downloads stay.', ok: 'Clear'})) queueWith(q, [], 'Up Next cleared.', one('Clear Up Next', 'queue', 'clear'));
    else answer('Up Next was kept.');
  };
  draw(r, el('h2', {class: 'page-title'}, 'Up Next'), readOnlyNote(),
    q.entries.length ? el('div', {class: 'queue-head', 'data-total': q.total_remaining_s},
      el('span', {}, plural(q.entries.length, 'episode')), el('span', {class: 'dot'}, '·'), el('span', {}, total(q.total_remaining_s) + ' total time remaining at 1×'),
      writable() && can(T.setUpnext) ? [el('span', {class: 'dot'}, '·'), button('Clear all', {class: 'text-btn', 'data-action': 'clear-queue', ...POPUP}, clearAll)] : null,
      el('span', {class: 'spacer'}),
      writable() && can(T.download) ? button('↓ Download all…', {class: 'pill', 'data-action': 'download-all', ...POPUP}, downloadAll) : null,
      q.updated_at ? el('small', {class: 'muted'}, 'Updated ' + when(q.updated_at)) : null) : null,
    q.entries.length ? el('div', {class: 'queue', 'data-queue': '', 'data-list-version': q.list_version}, ...rows)
      : el('div', {class: 'empty boxed', 'data-empty': 'upnext'}, el('div', {class: 'empty-ico', 'aria-hidden': 'true'}, el('b', {}, '0'), ' ≡'),
        el('h3', {}, 'Nothing in Up Next'), el('p', {}, 'Queue episodes to play next with Play Next or Play Last in the ⋯ menu on an episode row.')));
}

// ---------- Downloads: storage per device, clean-up of played episodes, the list ----------
async function showDownloads(r) {
  const [dl, devs] = await Promise.all([call(T.downloads, {id: me.member_id, include_removed: true}), call(T.devices, {id: me.member_id})]);
  const active = dl.downloads.filter(d => d.status !== 'removed'), removed = dl.downloads.filter(d => d.status === 'removed');
  const following = new Set(side.follows.map(f => f.title)), withFollowed = !!ui.downloads.followed;
  const candidates = active.filter(d => d.item_type === 'episode' && d.played === true && (withFollowed || !following.has(d.context_title)));
  const shows = [...new Set(candidates.map(d => d.context_title))];
  const devName = id => devs.devices.find(x => x.device_id === id)?.name || 'another device';
  // Each row starts with its picture, as in Spotify's Downloads: an episode's show, a song's or album's album.
  const row = d => el('div', {class: 'row art', 'data-download-id': d.download_id, 'data-status': d.status, 'data-item-id': d.item_id},
    d.item_type === 'episode' ? cover(d.show_id, d.context_title, 'show') : cover(d.album_id, d.item_type === 'album' ? d.title : d.context_title, 'album'),
    el('div', {}, el('strong', {}, link(d.item_type === 'episode' ? ['episode', d.item_id] : d.item_type === 'album' ? ['album', d.item_id] : ['track', d.item_id], {}, d.title)),
      el('small', {}, d.context_title + ' · ' + label(d.item_type) + ' · ' + size(d.bytes) + ' · ' + (d.source === 'auto' ? 'automatic download' : 'downloaded by you') + ' ' + when(d.requested_at, {time: false})
        + (d.played ? ' · played' : '') + (d.auto_delete_at && d.status !== 'removed' ? ' · deletes ' + when(d.auto_delete_at) : '')),
      el('div', {class: 'ep-state'}, d.status === 'removed' ? el('span', {class: 'muted', 'data-removed-reason': d.status_reasons[0] || ''}, 'Removed ' + when(d.removed_at) + (d.status_reasons[0] ? ': ' + (REMOVED[d.status_reasons[0]] || label(d.status_reasons[0])) : '')) : downloadBadge(d, devs.devices),
        // A download that ended because its item was removed says so already.
        goneWord(d) && d.status_reasons[0] !== 'item_removed' ? el('span', {class: 'tag removed'}, goneWord(d)) : null)),
    d.status !== 'removed' && can(T.removeDownload) ? el('div', {class: 'acts'}, button(d.status === 'queued' ? 'Cancel' : 'Remove', {'data-action': 'remove-download', ...POPUP}, () => removeDownload(d, devs.devices))) : el('span'));
  const deviceCard = d => {
    const here = active.filter(x => x.device_id === d.device_id);
    return el('section', {class: 'card', 'data-device-id': d.device_id},
      el('div', {class: 'section-head'}, el('h3', {}, d.name), el('span', {class: 'muted'}, KIND[d.kind] || label(d.kind))),
      d.storage_cap_bytes ? [bar(d.used_bytes / d.storage_cap_bytes, 'store'),
        el('div', {class: 'store-line', 'data-free': d.free_bytes}, el('span', {}, size(d.used_bytes) + ' of ' + size(d.storage_cap_bytes) + ' used for Tidepool'), el('strong', {}, size(d.free_bytes) + ' free'))]
        : el('p', {class: 'muted'}, 'Streams only: no downloads on this device.'),
      el('p', {class: 'muted', 'data-checkin': d.last_checkin_at}, 'Last online ' + when(d.last_checkin_at) + ' · ' + (d.auto_download ? 'automatic downloads on' : 'automatic downloads off')),
      d.storage_cap_bytes ? (d.offline_check_overdue ? el('div', {class: 'banner error', 'data-offline-due': d.offline_check_due_at}, el('p', {}, el('strong', {}, 'Downloads need a check-in'),
        'This device has been offline since ' + when(d.last_checkin_at) + '. Connect it to the internet to play its downloads again.'))
        : el('div', {class: 'banner warn', 'data-offline-due': d.offline_check_due_at}, el('p', {}, el('strong', {}, 'Go online by ' + when(d.offline_check_due_at)),
          'Downloads stay playable offline for 30 days after the device was last online.'))) : null,
      here.length ? el('div', {}, ...here.map(row)) : d.storage_cap_bytes ? el('p', {class: 'muted section'}, 'Nothing downloaded on this device.') : null);
  };
  const shown = devs.devices.filter(d => d.storage_cap_bytes || active.some(x => x.device_id === d.device_id));
  const box = errorBox();
  draw(r, el('h2', {class: 'page-title'}, 'Downloads'), readOnlyNote(),
    active.length && writable() && can(T.removeDownload) ? el('section', {class: 'card', 'data-cleanup': ''}, el('h3', {}, 'Clean up'),
      el('div', {class: 'choice'}, el('label', {}, el('input', {type: 'checkbox', checked: '', disabled: ''}), el('span', {}, el('strong', {}, 'Played episodes'), el('small', {}, 'Episodes you have finished'))),
        el('label', {}, el('input', {type: 'checkbox', name: 'followed', 'data-action': 'include-followed', checked: withFollowed ? '' : false, onchange: e => { ui.downloads.followed = e.target.checked; refresh(); }}),
          el('span', {}, el('strong', {}, 'Include shows you follow'), el('small', {}, 'Leave this off to clear only shows you no longer follow')))),
      el('p', {class: 'store-line', 'data-candidates': candidates.length}, el('span', {}, candidates.length ? plural(candidates.length, 'episode') + ' from ' + listText(shows) : 'No played episodes to clear'),
        el('strong', {}, size(candidates.reduce((n, d) => n + d.bytes, 0)))),
      candidates.length ? el('div', {class: 'form-actions'}, button('Remove ' + plural(candidates.length, 'played episode'), {class: 'primary', 'data-action': 'clean-up', ...POPUP}, async () => {
        const freed = candidates.reduce((n, d) => n + d.bytes, 0);
        if (await confirmDialog({title: 'Remove ' + plural(candidates.length, 'played episode') + '?', text: size(freed) + ' is freed on ' + listText([...new Set(candidates.map(d => devName(d.device_id)))]) + '. Progress, Up Next and your follows are not changed.', ok: 'Remove',
          extra: el('ul', {}, ...shows.map(t => el('li', {}, t + ': ' + plural(candidates.filter(d => d.context_title === t).length, 'episode'))))}))
          writeAll(candidates.map(d => ({tool: T.removeDownload, args: {id: me.member_id, download_id: d.download_id}})), {box, about: one('Remove played episodes', 'clean-up'), done: steps => 'Removed ' + plural(steps.length, 'played episode') + ': ' + size(steps.reduce((n, s) => n + s.result.bytes_freed, 0)) + ' freed.'});
        else answer('Nothing was removed.');
      })) : null, box) : null,
    shown.length ? el('div', {class: 'section', 'data-devices': ''}, ...shown.map(deviceCard)) : empty('No downloads yet', 'Download episodes, albums and songs to listen without a connection.', 'downloads'),
    !active.length && shown.length ? empty('No downloads yet', 'Download episodes, albums and songs to listen without a connection.', 'downloads') : null,
    removed.length ? el('details', {class: 'section', 'data-removed-downloads': removed.length, 'data-details': 'removed-downloads'}, el('summary', {}, 'Removed downloads (' + removed.length + ')'), el('div', {class: 'card'}, ...removed.sort(byTime('removed_at')).map(row))) : null);
}

// ---------- History: Continue listening, then every session by day ----------
async function showHistory(r) {
  const f = ui.history, args = {id: me.member_id}, size = Number(f.limit || 50), list = 'history/' + [f.device_id, f.item_type, size].join('/');
  if (f.device_id) args.device_id = f.device_id;
  if (f.item_type) args.item_type = f.item_type;
  // A filter Tidepool refuses is said above the list, which then shows the whole history; the filter is not kept.
  let filterRefused = '', shownList = list;
  const filtered = () => paged(T.history, args, 'sessions', size, list).catch(e => {
    if (pageLevel(e) || !(f.device_id || f.item_type || (f.limit && Number(f.limit) !== 50))) throw e;
    filterRefused = e.message; ui.history = {}; shownList = 'history///50';
    return paged(T.history, {id: me.member_id}, 'sessions', 50, shownList);
  });
  const [h, prog, devs] = await Promise.all([filtered(), call(T.progress, {id: me.member_id}), call(T.devices, {id: me.member_id})]);
  const cont = prog.progress.filter(p => p.state === 'in_progress').sort(byTime('updated_at')).slice(0, 8);
  const shows = showTitles(cont);
  // Each session shows its show's or album's picture, as Pocket Casts' history does (history.list names it).
  const days = [];
  for (const s of h.sessions) { const k = dayKey(s.started_at); if (days.at(-1)?.key !== k) days.push({key: k, at: s.started_at, list: []}); days.at(-1).list.push(s); }
  const cur = ui.history;   // the filter applied (none after a refusal)
  const form = el('form', {class: 'filters', 'data-form': 'history-filters', 'aria-label': 'History filters', onsubmit: e => { e.preventDefault(); ui.history = Object.fromEntries(new FormData(form)); refresh(); }},
    field('Device', select('device_id', [['', 'All devices'], ...devs.devices.map(d => [d.device_id, d.name])], cur.device_id)),
    field('Type', select('item_type', [['', 'Episodes and songs'], ['episode', 'Episodes'], ['track', 'Songs']], cur.item_type)),
    field('Page size', select('limit', [[50, '50 at a time'], [100, '100 at a time'], [200, '200 at a time']], cur.limit || 50)),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', 'data-action': 'filter-history'}, 'Apply')));
  draw(r, el('h2', {class: 'page-title'}, 'History'),
    el('section', {class: 'section', 'data-section': 'continue'}, sectionHead('Continue listening'),
      cont.length ? continueCards(cont, shows) : empty('Nothing in progress', 'Episodes you stop part-way through appear here.', 'continue')),
    el('section', {class: 'section', 'data-section': 'sessions'}, sectionHead('Listening history'), form,
      filterRefused ? el('p', {class: 'inline-error', role: 'alert', 'data-code': 'filter_refused'}, filterRefused + ' The whole history is shown instead.') : null,
      el('p', {class: 'muted', 'data-total': h.total}, h.total ? 'Showing ' + h.sessions.length + ' of ' + plural(h.total, 'session') + ', newest first. Each is recorded under the account signed in on that device.' : ''),
      h.sessions.length ? days.map(d => el('div', {class: 'session-day', 'data-day': d.key}, el('h4', {}, dayTitle(d.at)), ...d.list.map(x => sessionRow(x))))
        : empty('No listening yet', 'Episodes and songs you play on any of your devices appear here.', 'history'),
      showMore(shownList, h.sessions.length, h.total, 'sessions')));
}
function sessionRow(s) {
  return el('div', {class: 'session', 'data-session-id': s.session_id, 'data-device': s.device_id, 'data-item-id': s.item_id},
    el('div', {}, el('strong', {}, span(s.started_at, s.ended_at)),
      el('small', {}, s.device_name)),
    el('div', {class: 't-row'}, recentCover(s), el('div', {}, el('strong', {}, link(s.item_type === 'episode' ? ['episode', s.item_id] : ['track', s.item_id], {}, s.title)), el('small', {}, goneWord(s) ? [el('span', {class: 'tag removed'}, goneWord(s)), ' '] : null, s.context_title),
      el('div', {class: 'meta'}, (START[s.start_reason] || label(s.start_reason)) + ' · ' + s.speed + '× · ' + mmss(s.start_position_s) + ' → ' + mmss(s.end_position_s) + ', ' + (END[s.end_reason] || s.end_reason)),
      s.speaker_hint ? el('div', {class: 'meta hint', 'data-speaker-hint': s.speaker_hint}, 'Voice match: “' + s.speaker_hint + '” (a hint, not verified; recorded under ' + me.display_name + '’s account)') : null)),
    el('span', {class: 'tag'}, s.item_type === 'episode' ? 'Episode' : 'Song'));
}

// ---------- Notifications ----------
const NOTICE_ICON = {episode_published: '●', playlist_edited: '♫', payment_declined: '!'};
function noticeRow(n) {
  const path = n.object_type === 'episode' ? ['episode', n.object_id] : n.object_type === 'playlist' ? ['playlist', n.object_id] : ['family'];
  return el('article', {class: 'notice', 'data-notice-id': n.notice_id, 'data-kind': n.kind},
    n.kind === 'episode_published' && n.show_id ? cover(n.show_id, '', 'show') : n.kind === 'playlist_edited' && n.object_type === 'playlist' ? cover(n.object_id, '', 'playlist')
      : el('span', {class: 'ico', 'aria-hidden': 'true'}, NOTICE_ICON[n.kind] || '•'),
    el('div', {}, el('p', {}, link(path, {}, prose(n.text))), el('small', {}, label(n.kind))),
    // As on Pocket Casts' New Releases: the picture, the text, then the date in a column of its own (under the text at 390 px).
    el('small', {class: 'when', 'data-when': n.created_at}, when(n.created_at)));
}
// As Spotify's What's New: filter chips over the feed. As Pocket Casts' New Releases: the newest episodes of the shows
// you follow, each with its art, show, queued marker, date and length.
const NOTICE_FILTERS = [['all', 'All', null], ['episodes', 'New episodes', 'episode_published'], ['playlists', 'Playlists', 'playlist_edited'], ['billing', 'Billing', 'payment_declined']];
async function showNotifications(r) {
  const kind = NOTICE_FILTERS.find(x => x[0] === r?.args?.[0]) || NOTICE_FILTERS[0];
  // All: 100 notices at a time. A type tab reads every notice (notifications.list has no type filter), so a notice of
  // that type beyond the first 100 is found at once, and shows 100 of its own type at a time.
  const list = kind[2] ? 'notices/' + kind[0] : 'notices';
  const [{notifications, total}, q, latest] = await Promise.all([kind[2] ? everyPage(T.notices, {id: me.member_id}, 'notifications') : paged(T.notices, {id: me.member_id}, 'notifications', 100, list),
    call(T.upnext, {id: me.member_id}), side.follows.map(f => f.latest_episodes || [])]);
  const queued = queueIds(q), releases = latest.flat().sort(byTime('published_at')).slice(0, 6);
  const matching = kind[2] ? notifications.filter(n => n.kind === kind[2]) : notifications;
  const shown = kind[2] ? matching.slice(0, 100 * Math.max(1, ui.pages[list] || 1)) : matching;
  draw(r, el('h2', {class: 'page-title'}, 'Notifications'),
    el('div', {class: 'chips', 'aria-label': 'Notification types'}, ...NOTICE_FILTERS.map(([k, t]) => link(['notifications', k], {'aria-current': k === kind[0] ? 'page' : false, 'data-notice-filter': k}, t))),
    ['all', 'episodes'].includes(kind[0]) && releases.length ? el('section', {class: 'section', 'data-section': 'new-releases'}, sectionHead('New releases'),
      el('div', {class: 'queue'}, ...releases.map(e => el('div', {class: 'row qrow release', 'data-episode-id': e.episode_id},
        cover(e.show_id, e.show_title, 'show'),
        el('div', {}, el('strong', {}, link(['episode', e.episode_id], {}, e.title)),
          el('small', {}, queued.includes(e.episode_id) ? el('span', {class: 'queued-mark', 'aria-label': 'In Up Next'}, '▸≡') : null, e.show_title)),
        el('span', {class: 'q-when'}, when(e.published_at, {time: false, year: false})), el('span', {class: 'q-when'}, mins(e.duration_s)), el('span'))))) : null,
    el('section', {class: 'section', 'data-section': 'notices'}, sectionHead(kind[0] === 'all' ? 'All notifications' : kind[1]),
      shown.length ? el('div', {class: 'card'}, ...shown.map(noticeRow)) : empty('Nothing new yet', 'New episodes of the shows you follow, changes others make to your playlists and billing notices appear here.', 'notifications'),
      kind[2] ? showMore(list, shown.length, matching.length, 'notifications') : showMore(list, notifications.length, total, 'notifications')));
}

// ---------- Family plan: the plan, members and their filters, invitations; change plan with a preview ----------
// What removing a member ends, each part stated only when there is one: a count of 0 (a collaboration already ended by a
// playlist made private, say) would say nothing true about the removal. With nothing to end, one plain sentence says so.
function memberImpact(m) {
  const x = m.if_removed;
  if (!x) return [];
  return [x.downloads_removed ? plural(x.downloads_removed, 'download') + ' removed (' + size(x.bytes_freed) + ')' : null,
    x.collaborations_ended ? 'edit access to ' + plural(x.collaborations_ended, 'collaborative playlist') + ' ends' : null,
    x.owned_playlists_hidden ? plural(x.owned_playlists_hidden, 'own shared playlist') + ' leaves the family view' : null].filter(Boolean);
}
const NOTHING_ENDS = ' has no downloads, collaborator places or shared playlists of their own, so nothing else ends.';
async function removeMember(m) {
  if (await confirmDialog({title: 'Remove ' + m.display_name + ' from the plan?', text: m.display_name + ' loses Tidepool ' + fam.plan.name + (memberImpact(m).length ? ': ' + memberImpact(m).join(', ') + '.' : '. ' + m.display_name + NOTHING_ENDS)
    + ' Tracks they added to playlists stay.', ok: 'Remove ' + m.display_name}))
    write(T.removeMember, {id: m.member_id}, {about: one('Remove ' + m.display_name + ' from the plan', 'remove-member', m.member_id), done: res => {
      const ended = [res.downloads_removed ? plural(res.downloads_removed, 'download') + ' removed' : null, res.collaborations_ended ? plural(res.collaborations_ended, 'collaboration') + ' ended' : null].filter(Boolean);
      return m.display_name + ' was removed' + (ended.length ? ': ' + ended.join(', ') + '.' : '. Nothing else needed to end.');
    }});
  else answer(m.display_name + ' stays on the plan.');
}
const filterSwitch = m => el('button', {type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(m.explicit_filter), 'data-write': '', 'data-action': 'filter', 'data-member': m.member_id,
  onclick: () => write(T.filter, {id: m.member_id, patch: {explicit_filter: !m.explicit_filter}}, {about: one('Explicit content for ' + m.display_name, 'explicit', m.member_id), done: res => 'Explicit content for ' + m.display_name + ': ' + (res.explicit_filter ? 'filtered.' : 'allowed.'),
    context: {owner: 'Only ' + manager().display_name + ', the plan manager, can change filters.'}})}, 'Filter explicit content');
// People the plan manager can invite, by name. Tidepool has no read of the family's contacts; members.list keeps every
// invitation with the invitee's name, and former members can be invited back. Active members are left out; someone
// with an open invitation stays in the list, marked, so that Tidepool's own refusal is shown if they are chosen.
function invitable(roster) {
  const people = new Map();
  for (const i of roster.invitations) people.set(i.person_id, {name: i.display_name, open: i.status === 'open'});
  for (const m of roster.members.filter(x => x.status !== 'active')) if (!people.has(m.person_id)) people.set(m.person_id, {name: m.display_name, open: false});
  for (const m of roster.members.filter(x => x.status === 'active')) people.delete(m.person_id);
  return [...people.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([id, p]) => [id, p.name + (p.open ? ' (invitation open)' : '')]);
}
async function showFamily(r) {
  const [devs, roster] = await Promise.all([call(T.devices, {id: me.member_id}), isManager() && can(T.invite) ? call(T.members) : null]);
  const mgr = isManager(), b = fam.billing, s = fam.plan.scheduled_change, slots = fam.slots;
  const active = fam.members.filter(m => m.status === 'active'), gone = fam.members.filter(m => m.status !== 'active');
  const people = roster ? invitable(roster) : [];
  const box = errorBox('invite'), who = select('person', [['', 'Choose a person'], ...people], ''), kidFilter = el('input', {type: 'checkbox', name: 'explicit_filter'});
  const memberRow = m => el('div', {class: 'member', 'data-member-id': m.member_id, 'data-status': m.status, 'data-filter': String(m.explicit_filter)},
    avatar(m, 'big'),
    el('div', {}, el('h4', {}, mgr ? link(['member', m.member_id], {}, m.display_name) : m.display_name, ' ', m.is_you ? el('span', {class: 'tag you'}, 'You') : null, ' ',
      m.role === 'manager' ? el('span', {class: 'tag'}, 'Plan manager') : null),
    el('small', {}, AGE[m.age_group] + ' · joined ' + when(m.joined_at, {time: false}) + (m.downloads ? ' · ' + plural(m.downloads.downloaded + m.downloads.queued + m.downloads.needs_check, 'download') + ', ' + size(m.downloads.bytes) : '')),
    el('small', {'data-filter-text': ''}, 'Explicit content: ' + (m.explicit_filter ? 'filtered (kept in shared playlists, skipped for ' + m.display_name + ')' : 'allowed'))),
    el('div', {class: 'acts'}, mgr && can(T.filter) ? filterSwitch(m) : null,
      mgr && can(T.removeMember) && m.member_id !== fam.manager_member_id ? button('Remove', {class: 'pill danger', 'data-action': 'remove-member', ...POPUP}, () => removeMember(m)) : null));
  const promo = pagePhoto('family', 'promo-photo');
  const nextLine = b.next_invoice ? 'Next bill ' + money(b.next_invoice.amount_cents) + ' on ' + when(b.next_invoice.period_start, {time: false}) + (b.next_invoice.plan_id !== fam.plan.plan_id ? ' (Tidepool ' + label(b.next_invoice.plan_id) + ')' : '') : '';
  draw(r, el('h2', {class: 'page-title'}, 'Family plan'), readOnlyNote(),
    // As Spotify's account overview: "Your plan" with the plan's name.
    el('section', {class: 'plan-panel', 'data-plan': fam.plan.plan_id, 'data-billing': b.status},
      el('div', {class: 'your-plan'}, el('span', {class: 'plan-tag'}, 'Your plan'), el('h3', {}, 'Tidepool ' + fam.plan.name),
        el('p', {}, el('strong', {}, money(fam.plan.monthly_price_cents) + ' / month'), ' · ' + fam.family.name + ' · managed by ' + manager().display_name + (mgr ? ' (you)' : '')),
        el('p', {class: 'muted'}, 'Billing period ' + when(b.period_start, {time: false}) + ' – ' + when(b.period_end, {time: false}) + ' · current bill ' + money(b.current_invoice.amount_cents) + ' (' + label(b.current_invoice.status).toLowerCase() + ')'),
        el('p', {'data-next-bill': b.next_invoice?.amount_cents}, nextLine))),
    s ? el('div', {class: 'banner warn', 'data-scheduled': s.plan_id}, el('p', {}, el('strong', {}, 'Your plan changes to ' + label(s.plan_id) + ' on ' + when(s.effective_at, {time: false})),
      'Until then you keep ' + fam.plan.name + '. Invitations count against the smaller plan’s ' + plural(slots.limit_after_scheduled_change, 'place') + '.'),
      mgr && can(T.revokePlan) ? button('Keep ' + fam.plan.name, {class: 'pill', 'data-action': 'revoke-change'}, () => write(T.revokePlan, {id: me.member_id}, {about: one('Keep ' + fam.plan.name, 'keep-plan'), done: res => 'The change to ' + label(res.revoked.plan_id) + ' is cancelled. You keep ' + label(res.plan_id) + '.'})) : null) : null,
    b.payment_due ? el('div', {class: 'banner error', 'data-payment-due': b.payment_due.invoice_id}, el('p', {}, el('strong', {}, 'Payment due: ' + money(b.payment_due.amount_cents) + ', declined ' + when(b.payment_due.declined_at)),
      b.payment_due.grace_expired ? 'The 7-day grace period ended ' + when(b.payment_due.grace_ends_at) + '. Downloads need a check-in and plan upgrades are paused until the payment goes through.'
        : 'Downloads keep working until ' + when(b.payment_due.grace_ends_at) + '. Plan upgrades are paused until the payment goes through.')) : null,
    // As the promo sections of Spotify's Premium Family page: a heading and text beside a photograph. Its button only
    // opens the plans; nothing is bought here.
    el('section', {class: 'promo-card' + (promo ? '' : ' bare'), 'data-promo': 'family'},
      el('div', {class: 'promo-text'}, el('h3', {}, 'One plan, a library for everyone'),
        el('p', {}, 'Each member signs in to their own account, with their own library, downloads and listening history.'),
        link(['plan'], {class: 'pill', 'data-action': 'change-plan'}, mgr && can(T.confirmPlan) ? 'Change plan' : 'See plans')),
      promo),
    el('section', {class: 'section', 'data-section': 'members'}, sectionHead('Members', el('span', {class: 'muted', 'data-slots': slots.active_members + '/' + slots.limit},
      slots.active_members + ' of ' + plural(slots.limit, 'place') + ' used' + (slots.open_invitations ? ', ' + plural(slots.open_invitations, 'open invitation') : '') + ' · ' + plural(slots.available, 'place') + ' free'
        + (s && slots.limit_after_scheduled_change != null ? ' (' + label(s.plan_id) + ', from ' + when(s.effective_at, {time: false}) + ', has ' + slots.limit_after_scheduled_change + ')' : ''))),
    el('p', {class: 'muted', 'data-plan-note': ''}, 'Tidepool ' + fam.plan.name + ' is for up to ' + plural(slots.limit, 'member') + ', including the plan manager. Each member has their own account and signs in with their own details.'),
    el('div', {class: 'card'}, ...active.map(memberRow)),
    !mgr ? el('p', {class: 'muted section'}, 'Only ' + manager().display_name + ', the plan manager, can invite or remove members, change explicit-content filters or change the plan.') : null),
    fam.invitations.length ? el('section', {class: 'section', 'data-section': 'invitations'}, sectionHead('Invitations'), el('div', {class: 'card'}, ...fam.invitations.map(i => el('div', {class: 'row', 'data-invitation': i.person_id},
      el('span', {class: 'pos'}, '✉'), el('div', {}, el('strong', {}, i.display_name || label(String(i.person_id).replace(/^person-/, ''))), el('small', {}, 'Invited ' + when(i.invited_at) + ' · waiting for an answer')), el('span', {class: 'tag'}, label(i.status || 'open')))))) : null,
    mgr && can(T.invite) ? el('section', {class: 'section', 'data-section': 'invite'}, sectionHead('Invite someone'),
      people.length ? el('form', {class: 'card', 'data-form': 'invite', onsubmit: e => {
        e.preventDefault();
        const id = who.value, name = who.selectedOptions[0]?.textContent.replace(/ \(invitation open\)$/, '');
        who.removeAttribute('aria-invalid');
        if (!id) return ownCheck(box, 'Choose who to invite.', 'required', who);
        write(T.invite, {id, ...(kidFilter.checked ? {explicit_filter: true} : {})}, {box, about: one('Invitation to ' + name, 'invite', id), done: res => 'Invitation sent to ' + name + '. It holds ' + (res.slots.limit === 1 ? 'the plan’s only place' : 'one of the ' + res.slots.limit + ' places') + ' until it is answered.'});
      }}, el('p', {class: 'muted'}, 'Invite someone you have invited before, or a former member. An open invitation holds a place until they accept or decline.'),
      el('div', {class: 'filters'}, field(['Person ', el('span', {class: 'req'}, '(required)')], who), el('label', {class: 'check'}, kidFilter, 'Filter explicit content for them'),
        el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'invite'}, 'Send invitation'))), box)
        : [el('p', {class: 'muted card', 'data-no-invitees': ''}, 'There is no one to invite from this account yet. People you have invited before and former members are listed here.'), box]) : null,
    gone.length ? el('details', {class: 'section', 'data-details': 'former-members'}, el('summary', {}, 'Former members (' + gone.length + ')'), el('div', {class: 'card'}, ...gone.map(m => el('div', {class: 'member', 'data-member-id': m.member_id, 'data-status': m.status},
      avatar(m, 'big'), el('div', {}, el('h4', {}, m.display_name), el('small', {}, label(m.status))), el('span'))))) : null,
    el('section', {class: 'section', 'data-section': 'devices'}, sectionHead('Your devices'), el('div', {class: 'card'}, ...devs.devices.map(d => el('div', {class: 'row', 'data-device-id': d.device_id},
      el('span', {class: 'pos'}, d.kind === 'phone' ? '▯' : d.kind === 'earbuds' ? '◖' : d.kind === 'car' ? '◫' : '◉'),
      el('div', {}, el('strong', {}, d.name), el('small', {}, (KIND[d.kind] || label(d.kind)) + ' · last online ' + when(d.last_checkin_at) + (d.storage_cap_bytes ? ' · ' + size(d.free_bytes) + ' of ' + size(d.storage_cap_bytes) + ' free' : ' · streams only'))),
      el('span', {})))),
      el('p', {class: 'muted'}, 'Each member’s devices and listening are private to their own account.')));
}
async function showMember(r) {
  const m = fam.members.find(x => x.member_id === r.args[0]);
  if (!m) throw noRecord('No such member in this family.');
  const mgr = isManager();
  draw(r, el('div', {class: 'back-row'}, link(['family'], {class: 'pill', 'data-action': 'back'}, '‹ Family plan')),
    el('div', {class: 'member section', 'data-member-id': m.member_id}, avatar(m, 'big'), el('div', {}, el('h2', {class: 'page-title'}, m.display_name),
      el('small', {}, AGE[m.age_group] + ' · ' + (m.role === 'manager' ? 'plan manager' : 'member') + ' · ' + label(m.status) + ' · joined ' + when(m.joined_at, {time: false}))), el('span')),
    readOnlyNote(),
    !mgr ? el('div', {class: 'banner warn', 'data-not-manager': ''}, el('p', {}, el('strong', {}, 'Only ' + manager().display_name + ' can change this'),
      'You’re signed in as ' + me.display_name + '. Tidepool refuses changes to another member’s settings from your account.')) : null,
    el('section', {class: 'card section', 'data-filter': String(m.explicit_filter)}, el('h3', {}, 'Explicit content'),
      el('p', {class: 'muted'}, m.explicit_filter ? 'Filtered: explicit tracks are marked in search, kept in shared playlists and skipped when ' + m.display_name + ' listens.' : 'Allowed.'),
      m.status === 'active' && can(T.filter) ? el('div', {class: 'action-row'}, filterSwitch(m)) : null),
    mgr && m.status === 'active' && m.member_id !== fam.manager_member_id && can(T.removeMember) ? el('section', {class: 'card section'}, el('h3', {}, 'Remove from the plan'),
      el('p', {class: 'muted'}, memberImpact(m).length ? 'If removed: ' + memberImpact(m).join(', ') + '.' : m.display_name + NOTHING_ENDS), el('div', {class: 'action-row'}, button('Remove ' + m.display_name, {class: 'pill danger', 'data-action': 'remove-member', ...POPUP}, () => removeMember(m)))) : null);
}
const PLAN_IDS = ['individual', 'duo', 'family'];
const BLOCKED = {
  too_many_members: q => label(q.to_plan_id) + ' allows ' + plural(q.new_limit, 'member') + '. Your family has ' + plural(q.members_counted, 'member or open invitation', 'members and open invitations') + ', so ' + (q.members_counted - q.new_limit) + ' would have to leave first.',
  payment_due: () => MESSAGES.payment_due, same_plan: () => 'This is your current plan.', already_scheduled: q => 'The change to ' + label(q.to_plan_id) + ' is already scheduled.'
};
const planPrice = q => q.next_invoice.lines.find(l => l.kind === 'plan' && l.plan_id === q.to_plan_id)?.amount_cents;
async function showPlan(r) {
  const [id] = r.args;
  if (id) return showPreview(id, r);
  const quotes = await Promise.all(PLAN_IDS.map(p => call(T.preview, {plan_id: p}).then(x => x.quote)));
  const prices = {[fam.plan.plan_id]: fam.plan.monthly_price_cents};
  const mgr = isManager() && can(T.confirmPlan), hero = pagePhoto('plan', 'plan-hero-photo');
  draw(r, el('div', {class: 'back-row'}, link(['family'], {class: 'pill', 'data-action': 'back'}, '‹ Family plan')),
    // As Spotify's Premium page: a photograph across the page with the heading over it, and the plan cards below.
    el('section', {class: 'plan-hero' + (hero ? '' : ' bare'), 'data-hero': 'plan'}, hero,
      el('h2', {class: 'page-title'}, 'Change plan'),
      el('p', {}, 'You’re on Tidepool ' + fam.plan.name + ' with ' + plural(fam.slots.active_members, 'member') + '. Upgrades start right away; a change to a smaller plan starts when the billing period ends.')),
    readOnlyNote(),
    el('div', {class: 'plan-cards section'}, ...quotes.map(q => {
      const price = prices[q.to_plan_id] ?? planPrice(q), current = q.to_plan_id === fam.plan.plan_id, scheduled = fam.plan.scheduled_change?.plan_id === q.to_plan_id;
      return el('div', {class: 'plan-card', 'data-plan-id': q.to_plan_id, 'data-current': String(current)},
        current ? el('span', {class: 'tag you'}, 'Your plan') : scheduled ? el('span', {class: 'tag'}, 'Starts ' + when(fam.plan.scheduled_change.effective_at, {time: false})) : el('span', {class: 'tag'}, label(q.change)),
        el('span', {class: 'brand-line'}, '◐ Tidepool'), el('h3', {}, label(q.to_plan_id)), price != null ? el('div', {class: 'price'}, money(price) + ' / month') : el('div', {class: 'price muted', 'data-price-blocked': q.blocked_by || ''},
          q.blocked_by === 'too_many_members' ? 'Not available while your family has ' + plural(q.members_counted, 'member') : 'Not available right now'), el('hr'),
        el('ul', {}, el('li', {}, q.new_limit === 1 ? '1 account' : q.new_limit === 2 ? '2 accounts' : 'Up to ' + q.new_limit + ' accounts, each with its own library and history'),
          el('li', {}, q.new_limit > 1 ? 'An explicit-content filter for each member, set by the plan manager' : 'An explicit-content filter for your account'),
          el('li', {}, 'Downloads to listen offline on your phones, tablet and car')),
        q.allowed || !current ? (mgr && !current ? link(['plan', q.to_plan_id], {class: 'pill', 'data-action': 'choose-plan'}, 'Choose ' + label(q.to_plan_id)) : null) : null);
    })),
    !isManager() ? el('p', {class: 'muted section'}, 'Only ' + manager().display_name + ', the plan manager, can change the plan.') : null);
}
async function showPreview(id, r) {
  if (!PLAN_IDS.includes(id)) throw noRecord('Tidepool has no such plan.');
  const {quote: q} = await own(call(T.preview, {plan_id: id}));
  const box = errorBox(), up = q.change === 'upgrade', nextTotal = q.next_invoice.amount_cents;
  const lineText = l => l.kind === 'plan' ? 'Tidepool ' + label(l.plan_id) + ', ' + when(q.next_invoice.period_start, {time: false}) + ' – ' + when(q.next_invoice.period_end, {time: false})
    : l.kind === 'upgrade_proration' ? 'Upgrade to ' + label(l.plan_id) + ' for the rest of this period' : label(l.kind);
  draw(r, el('div', {class: 'back-row'}, link(['plan'], {class: 'pill', 'data-action': 'back', 'data-leaves': ''}, '‹ Plans')),
    el('h2', {class: 'page-title section'}, (q.change === 'keep' || q.blocked_by === 'same_plan' ? 'Keep ' : 'Change to ') + 'Tidepool ' + label(q.to_plan_id)), readOnlyNote(),
    el('section', {class: 'card', 'data-quote': q.change, 'data-allowed': String(q.allowed), 'data-blocked-by': q.blocked_by || ''},
      el('dl', {class: 'kv'},
        el('dt', {}, 'From'), el('dd', {}, 'Tidepool ' + label(q.from_plan_id)),
        el('dt', {}, 'To'), el('dd', {}, 'Tidepool ' + label(q.to_plan_id) + ' · ' + (q.new_limit === 1 ? '1 account' : 'up to ' + q.new_limit + ' accounts')),
        el('dt', {}, 'Starts'), el('dd', {'data-effective': q.effective_at}, (up ? 'Right away: ' : q.change === 'downgrade' ? 'When this billing period ends: ' : '') + when(q.effective_at)),
        el('dt', {}, 'Members'), el('dd', {}, plural(q.members_counted, 'member or open invitation', 'members and open invitations') + ' counted'),
        up ? [el('dt', {}, 'Prorated charge'), el('dd', {'data-proration': q.proration_cents}, money(q.proration_cents) + ' for the rest of this period, added to your next bill')] : null,
        q.change === 'downgrade' ? [el('dt', {}, 'This period'), el('dd', {}, 'You keep ' + label(q.from_plan_id) + ' until then; no credit is given for the rest of the period')] : null,
        q.replaces_scheduled_change ? [el('dt', {}, 'Replaces'), el('dd', {}, 'the change to ' + label(q.replaces_scheduled_change.plan_id) + ' scheduled for ' + when(q.replaces_scheduled_change.effective_at, {time: false}))] : null),
      el('h3', {class: 'section'}, 'Your next bill · ' + when(q.next_invoice.period_start, {time: false})),
      el('table', {class: 'lines', 'data-next-invoice': nextTotal}, el('tbody', {}, ...q.next_invoice.lines.map(l => el('tr', {}, el('td', {}, lineText(l)), el('td', {}, money(l.amount_cents)))),
        el('tr', {class: 'total-row'}, el('td', {}, el('strong', {}, 'Total')), el('td', {}, money(nextTotal)))))),
    !q.allowed ? el('div', {class: 'banner error', 'data-blocked': q.blocked_by}, el('p', {}, el('strong', {}, q.blocked_by === 'same_plan' ? 'Nothing to change' : 'This change isn’t possible now'),
      (BLOCKED[q.blocked_by] || (() => MESSAGES[q.blocked_by] || label(q.blocked_by)))(q))) : null,
    el('div', {class: 'form-actions'},
      q.allowed && isManager() && can(T.confirmPlan) ? button(up ? 'Upgrade now' : q.change === 'downgrade' ? 'Schedule change' : 'Confirm', {class: 'primary', 'data-action': 'confirm-plan'},
        () => write(T.confirmPlan, {id: me.member_id, plan_id: id}, {box, about: one('Change to Tidepool ' + label(id), 'plan'), opens: () => [['family'], 'Family plan'],
          done: res => res.change === 'upgrade' ? 'You’re on Tidepool ' + label(res.plan_id) + ' now. ' + money(res.proration_cents) + ' is added to your next bill (' + money(res.next_invoice.amount_cents) + ').'
            : res.scheduled_change ? 'Tidepool ' + label(res.scheduled_change.plan_id) + ' starts ' + when(res.scheduled_change.effective_at) + '. Your next bill is ' + money(res.next_invoice.amount_cents) + '.'
              : 'You keep Tidepool ' + label(res.plan_id) + '.'})) : null,
      link(['plan'], {class: 'pill', 'data-action': 'cancel-plan', 'data-cancel': '', 'data-leaves': ''}, 'Cancel')), box);
}

// ---------- Credits: the real shows' text, and every photograph with its Commons page, author and licence ----------
let credits = null; // the picture credits (credits.json's "pictures")
const outside = (href, text, attrs = {}) => el('a', {href, target: '_blank', rel: 'noopener noreferrer external', class: 'outside-link', ...attrs}, text, el('span', {'aria-hidden': 'true'}, ' ↗'));
async function showCredits(r) {
  if (!credits) credits = (await loadCredits()).pictures;
  const KIND = {r: 'Artist portrait', s: 'Show picture', p: 'Plan page photograph'};
  const rows = Object.entries(credits).sort(([x, a], [y, b]) => x[0] !== y[0] ? (x < y ? 1 : -1) : String(a.person || a.subject || x).localeCompare(String(b.person || b.subject || y)));
  draw(r, el('h2', {class: 'page-title'}, 'Credits'),
    el('p', {class: 'muted', 'data-note': 'picture-credits'}, 'Every picture is a resized photograph from Wikimedia Commons, used under its own licence. An artist’s picture is a portrait of the artist; an album shows its artist’s portrait, because album covers are not free to reuse, and an artist with no free portrait shows initials. A show’s picture is a photograph chosen for it, never the publisher’s logo. The Family plan and Change plan pages each show a photograph chosen for the page. Pictures under CC BY-SA stay under that licence: anyone who reuses them must credit the author and share the result alike.'),
    el('p', {class: 'muted', 'data-note': 'catalogue-sources'}, 'Catalogue: artists, albums and songs from MusicBrainz, with artists’ facts from Wikidata (both CC0); episodes of NASA’s podcasts (public domain in the United States); and episodes of Hacker Public Radio (CC BY-SA 4.0), each credited to its host under its notes. Titles, dates and lengths are as the sources publish them.'),
    el('section', {class: 'section', 'data-section': 'text-credits'}, sectionHead('Show and episode text'),
      el('div', {class: 'card credit-text'}, ...Object.keys(textCredits).map(id => textCredit(id)))),
    sectionHead('Pictures'),
    el('div', {class: 'card credit-list'}, ...rows.map(([key, c]) => el('article', {class: 'credit-row', 'data-credit-file': key},
      el('img', {class: 'credit-thumb', src: '/img/' + key, width: '64', height: '64', alt: (c.subject || 'Photograph') + ' (photograph)'}),
      el('div', {}, el('p', {}, outside(c.source_url, el('span', {'data-verbatim': ''}, c.title.replace(/\.\w+$/, '')), {'data-credit-source': ''})),
        el('small', {}, (KIND[key[0]] || 'Picture') + (c.person ? ' of ' + c.person : '') + ' · by ', el('span', {'data-verbatim': ''}, c.author), ' · ', c.license_url ? outside(c.license_url, c.license, {'data-credit-licence': ''}) : el('span', {'data-credit-licence-note': ''}, c.license + ' (no licence page: the licence is stated on the Commons file page linked above)'), ' · Source: Wikimedia Commons'),
        c.changes ? el('small', {class: 'credit-changes', 'data-credit-changes': ''}, c.changes + '.') : null)))));
}

const VIEWS = {home: showHome, search: showSearch, library: showLibrary, saved: showSaved, playlist: showPlaylist, 'playlist-new': r => showPlaylistForm(null, r),
  album: showAlbum, artist: showArtist, track: showTrack, show: showShow, episode: showEpisode, upnext: showUpnext, downloads: showDownloads,
  history: showHistory, notifications: showNotifications, family: showFamily, member: showMember, plan: showPlan, credits: showCredits};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and assistive tools
// can tell when a navigation or write has finished. A quiet render (the shared-state check below) re-renders in place:
// it does not count as a render, scroll, show the loading state or move the focus; #app[data-syncs] counts them.
let ticket = 0, renders = 0, syncs = 0, refreshing = 0, shownRoute = null;
// The browser tab names the page: an item page by its title (as Spotify's tab names the album or song), any other page
// by its section, and a page that could not be shown (Not found, busy, session ended, could not load) by its heading.
const TAB = {home: 'Home', search: 'Search', library: 'Your Library', upnext: 'Up Next', downloads: 'Downloads', history: 'History',
  notifications: 'Notifications', family: 'Family plan', plan: 'Plans', credits: 'Credits', 'playlist-new': 'New playlist'};
const STATE_PAGES = '[data-not-found], [data-busy], [data-session-expired], [data-access-link], [data-load-error]';
function tabTitle(r) {
  const state = page.querySelector(STATE_PAGES) ? page.querySelector('h2.page-title') : null;
  const named = ['album', 'artist', 'track', 'show', 'episode', 'playlist', 'saved', 'member'].includes(r.view) ? page.querySelector('.hero h2, h2.page-title') : null;
  const t = (state && state.textContent.trim()) || (named && named.textContent.trim()) || TAB[r.view] || TAB.home;
  document.title = t + ' – Tidepool Audio';
}
function rendered(quiet = false) {
  tabTitle(route());
  if (shownRoute !== location.hash) { seen = stopped = null; makeRoom('above', 0); makeRoom('below', 0); }   // another page
  finished = null;
  root.dataset.rendered = shownRoute = location.hash; drawnAt = performance.now(); lookedAfter(); holdStanding();
  if (quiet) { root.dataset.syncs = String(++syncs); return; }
  root.dataset.renders = String(++renders);
  stir();
  dirty = false;
  if (scrollNext) { scrollNext = false; scrollOwn(() => window.scrollTo(0, 0)); }
  if (arrival) {
    const {y, open, focus} = arrival; arrival = null;
    for (const d of page.querySelectorAll('details[data-details]')) if (open.includes(d.dataset.details)) d.open = true;
    scrollOwn(() => window.scrollTo(0, y)); backFocus = focus;
  }
}
// While another page loads, placeholders stand where it will be, so the page before it never shows under the new
// address; the status line says so. A same-page read (Refresh, Show more, after a write) dims the page instead.
const loadingView = () => el('div', {class: 'loading-view', 'data-loading': '', 'aria-hidden': 'true'},
  el('i', {class: 'sk sk-title'}), ...Array.from({length: 6}, () => el('i', {class: 'sk'})));
// The pages for an address that is no page, and for a read that failed: each its own heading and tab title.
function notFoundView(message) {
  paint(el('h2', {class: 'page-title'}, 'Not found'), el('div', {'data-not-found': ''}, empty('Nothing here', message + ' Check the link, or go back to Home.')),
    el('p', {class: 'section'}, link(['home'], {class: 'pill'}, 'Go to Home')));
}
function stateView(error) {
  if (error.code === 'busy') {
    // Out of retries while another app holds Tidepool: a calm page with Try again, never the Host's text.
    paint(el('h2', {class: 'page-title'}, 'Tidepool is busy'), el('div', {'data-busy': ''}, empty('Busy, try again', BUSY, 'busy')),
      el('p', {class: 'section'}, el('button', {type: 'button', 'data-action': 'try-again', onclick: () => refresh()}, 'Try again')));
    say('Busy, try again in a moment.');
  } else if (error.code === 'access_link') accessLinkView();
  else if (error.code === 'session_expired') {
    // The session ended: a calm page with Reload, never the Host's text; nothing is retried.
    paint(el('h2', {class: 'page-title'}, 'Session expired'), el('div', {'data-session-expired': ''}, empty('Your session expired', 'Reload the page to continue.', 'session')),
      el('p', {class: 'section'}, el('button', {type: 'button', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload')));
    say(MESSAGES.session_expired + openAtEnd());
  } else {
    // Any other failure (a dropped connection, say): the page says it could not load, with Try again, instead of
    // leaving the page before it under the new address.
    paint(el('h2', {class: 'page-title'}, 'This page couldn’t load'), el('div', {'data-load-error': error.code || 'error'}, empty('Nothing was changed', error.message, 'load-error')),
      el('p', {class: 'section'}, transient(error) ? el('button', {type: 'button', 'data-action': 'try-again', onclick: () => (csrf ? refresh() : start())}, 'Try again')
        : link(['home'], {class: 'pill', 'data-action': 'go-home'}, 'Go to Home')));
    fail(error);
  }
}
// The open <details> (chapters, removed downloads, former members) stay open across a quiet render.
const openDetails = () => [...page.querySelectorAll('details[open][data-details]')].map(d => d.dataset.details);
const reopen = open => { for (const d of page.querySelectorAll('details[data-details]')) if (open.includes(d.dataset.details)) d.open = true; };
// The tools and the sidebar's lists (playlists, library, follows) are read once and again only when Tidepool's
// version changed (or on Refresh); every page change reads family.get, which is also the version check.
let sideVersion = null;
const sameVersion = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
// The choices behind the page last drawn (Show more pages, a show's "See all", searches and filters), restored when a
// read of the same page fails, so a refused "Show more" is not kept either.
let lastUi = structuredClone(ui);
// A failure Try again could get past (a dropped connection, the Host's own error); any other refusal would be refused
// the same way, so its page offers Home instead.
const transient = e => e.code === 'connection_lost' || /^http_5\d\d$/.test(e.code || '');
// The values each edit form on the page holds, by form (data-form). A background re-read redraws a form only while nobody is
// using it (the page is idle: no field has the focus, nothing typed); when the values it then shows differ from the ones
// it showed, the record changed elsewhere, and the status line says so: the form shows the current values, and a save
// from it keeps that change. A form in use is never redrawn: its save carries the version it was opened with, and a
// change made elsewhere meanwhile is refused as stale.
const formValues = () => new Map([...page.querySelectorAll('form[data-form]')].map(f => [f.dataset.form, JSON.stringify([...new FormData(f)])]));
// The name a field has on the page, without its hint in brackets.
const fieldLabel = x => ((isBox(x) && x.closest('fieldset')?.querySelector('legend, span') || x.closest('label')?.querySelector('span') || x.closest('label'))?.textContent || 'A field').replace(/\s*\(.*$/, '').trim();
const gaveWay = k => k.replaced.length ? ' ' + listText(k.replaced.map(x => '“' + x + '”')) + (k.replaced.length === 1 ? ' shows its new value' : ' show their new values') + ' in place of what you typed.' + (k.kept ? ' The rest of what you typed is still there.' : '') : '';
const FORM_CHANGED = 'Changed elsewhere: the form below now shows the current values. Check them before you save.';
// Choices made in a form and not yet saved or applied (a field that differs from what the form was drawn with). When
// another control draws the same page again (a write such as a filter switch or Mark as Played, Show more, Refresh),
// they are put back in the form drawn anew, so they are never lost; the form whose own submit sent the write (or
// applied the filter) is drawn from what Tidepool saved. The 3 s check never redraws a page with such choices (idle()).
// submitting is the form whose submit is running: set before its own handler runs, cleared after it.
let submitting = null, ownForm = null;
// What the last read of the page put back, by form: how many choices, and whether its saved values changed elsewhere.
let keptForms = new Map(), gaveUp = '';   // gaveUp: the words for typed text it could not put back
// The choices that read could not put back because the form no longer offers them, by the name the page showed.
let lostChoices = [];
page.addEventListener('submit', e => {
  // The form still shows what was there before our own late change to it: it is drawn with that change first, with what was
  // typed since in it, and then sent.
  const b = behind, f = e.target;
  if (b && !busy && b.form === f.dataset.form && b.hash === location.hash) {
    e.preventDefault(); e.stopImmediatePropagation();
    const by = e.submitter?.dataset.action;
    refresh({keepStatus: true}).then(drawn => {
      const now = formNamed(b.form);
      // Changed elsewhere as well: the page says so, and the person looks before it is sent.
      if (drawn && !keptForms.get(b.form)?.changed) now?.requestSubmit(now.querySelector('[data-action="' + by + '"]'));
    });
    return;
  }
  submitting = f;
}, true);
page.addEventListener('submit', () => { submitting = null; });
const isBox = x => ['checkbox', 'radio'].includes(x.type);
const drawnValue = x => isBox(x) ? x.defaultChecked
  : x.tagName === 'SELECT' ? ([...x.options].find(o => o.defaultSelected) || x.options[0])?.value
  // As the browser shows a stored text: a one-line field drops its line breaks, a textarea writes each as \n.
  : x.tagName === 'TEXTAREA' ? x.defaultValue.replace(/\r\n?/g, '\n') : x.defaultValue.replace(/[\r\n]/g, '');
const changedHere = x => x.value !== drawnValue(x);
const formFields = f => [...f.elements].filter(x => x.name && !['submit', 'button', 'hidden'].includes(x.type));
// What the form was drawn with, field by field (a box by its value), to tell whether its saved values changed meanwhile.
const drawnForm = f => formFields(f).map(x => (isBox(x) ? boxKey(x.name, x.value) : x.name + '=') + drawnValue(x)).sort();
const boxKey = (name, value) => name + '=' + value + ':';
// The name the page shows for each value a field offers: a list's option, or a box's label.
const offered = xs => new Map(xs[0].tagName === 'SELECT' ? [...xs[0].options].map(o => [o.value, o.textContent.replace(/ \(invitation open\)$/, '')])
  : isBox(xs[0]) ? xs.map(x => [x.value, x.closest('label')?.querySelector('strong')?.textContent || x.value]) : []);
// A form's fields by name: a radio group, or boxes that share a name (the collaborators), is one field.
const fieldGroups = f => { const m = new Map(); for (const x of formFields(f)) m.set(x.name, [...(m.get(x.name) || []), x]); return m; };
// A field's value as chosen now, or as it was drawn: the boxes ticked (a radio group's one choice), or the list's or text's value.
const fieldValue = (xs, drawn) => isBox(xs[0]) ? JSON.stringify(xs.filter(x => drawn ? x.defaultChecked : x.checked).map(x => x.value)) : drawn ? drawnValue(xs[0]) : xs[0].value;
function unsavedChoices(skip) {
  const out = [];
  for (const f of page.querySelectorAll('form[data-form]')) {
    if (f.dataset.form === skip) continue;
    const sent = sentFrom(f);
    const fields = [...fieldGroups(f)].filter(([name, xs]) => fieldValue(xs) !== fieldValue(xs, true) || sent.some(x => !sameEntry(name, fieldValue(xs), x.fields[name]))).map(([name, xs]) => ({name, value: fieldValue(xs), drawn: fieldValue(xs, true), box: isBox(xs[0]), names: offered(xs)}));
    if (fields.length) out.push({key: f.dataset.form, drawn: drawnForm(f), fields, sent});
  }
  return out;
}
// Puts the choices back. When the form is drawn with saved values that changed meanwhile (elsewhere), the status line
// says so (FORM_CHANGED), and a choice whose own field changed (a radio group or a set of boxes as a whole) shows the
// new value instead. A choice the form no longer offers is left out and named (lost), and the other boxes ticked beside it
// are put back. Returns how many choices were put back and how many forms changed elsewhere, both by form, and lost.
function putBack(choices) {
  const n = {kept: 0, changed: 0, forms: new Map(), lost: [], replaced: []};
  for (const {key, drawn, fields, sent} of choices) {
    const f = page.querySelector('form[data-form="' + key + '"]');
    const lose = (c, values) => n.lost.push(...values.map(v => c.names.get(v))), chosen = c => c.box ? JSON.parse(c.value) : [c.value];
    // With no one left to invite the page has no invitation form: the person chosen in it is named all the same.
    if (!f) { for (const c of fields) if (c.name === 'person') lose(c, chosen(c)); continue; }
    const groups = fieldGroups(f), goneBoxes = new Set(), form = {kept: 0, changed: false};
    n.forms.set(key, form);
    for (const c of fields) {
      const xs = groups.get(c.name);
      if (!xs) { if (c.names.size) lose(c, chosen(c)); continue; }
      let value = c.value, was = c.drawn;
      if (c.names.size) {
        const now = offered(xs), gone = chosen(c).filter(v => !now.has(v));
        lose(c, gone);
        if (gone.length && !c.box) continue;
        // Without the boxes no longer offered, the others are compared and put back as usual.
        for (const v of gone) goneBoxes.add(boxKey(c.name, v));
        if (c.box) [value, was] = [value, was].map(x => JSON.stringify(JSON.parse(x).filter(v => now.has(v))));
      }
      // Our own change, made with a write whose answer came late, is what was there before the newer choice.
      const shows = fieldValue(xs, true);
      if (shows !== was && sent.some(x => sameEntry(c.name, x.fields[c.name], shows))) { was = shows; if (sameEntry(c.name, value, shows)) continue; }
      // A choice whose field changed elsewhere is not put back, and one with nothing left of it has nothing to put back.
      if (fieldValue(xs, true) !== was || value === was) {
        if (value !== was && fieldValue(xs, true) !== value) n.replaced.push(fieldLabel(xs[0]));
        continue;
      }
      if (isBox(xs[0])) {
        const want = JSON.parse(value);
        // A box closed for now (the page is busy, or a collaborator while the playlist, made shared elsewhere, is not
        // collaborative) takes the choice too: it is there when the box opens again, as when the visibility is changed here.
        for (const x of xs) if (x.checked !== want.includes(x.value)) {
          x.checked = want.includes(x.value); x.dispatchEvent(new Event('change', {bubbles: true}));
        }
      } else {
        xs[0].value = value; xs[0].dispatchEvent(new Event('change', {bubbles: true}));
      }
      if (fieldValue(xs) === value) { n.kept++; form.kept++; }
    }
    // The saved values changed elsewhere when a field is drawn otherwise than before, a box named in lost aside.
    const before = drawn.filter(x => ![...goneBoxes].some(k => x.startsWith(k))), entry = x => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)];
    const now = drawnForm(f), ours = x => sent.some(s => s.entries.some(y => { const [n, v] = entry(x), [m, w] = entry(y); return n === m && sameEntry(n, v, w); }));
    form.changed = before.length !== now.length || now.some((x, i) => x !== before[i] && !before.includes(x) && !ours(x));
    if (form.changed) n.changed++;
  }
  return n;
}
// Returns true when the page was drawn, false when it was not (a later refresh took over, or the read failed).
async function refresh({keepStatus = false, quiet = false, force = false, own = false, fresh = null} = {}) {
  const mine = ++ticket, r = route(), moving = location.hash !== shownRoute, at = writes;
  const typedBefore = !quiet && (drafts.size > 0 || typedHere().length > 0);
  const skip = fresh ?? ownForm ?? submitting?.dataset.form;   // fresh: the form started over
  let unsaved = quiet || moving ? [] : unsavedChoices(skip), painted = false, reset = false, resetSeen = false;
  if (!quiet) { keptForms = new Map(); lostChoices = []; }
  let noted = quiet || moving ? [] : [...page.querySelectorAll('[data-draft]')].map(x => x.dataset.draft).filter(x => x !== fresh);
  // A background read may only draw while nobody is using the page: whoever starts typing, choosing or opens a dialog while
  // it runs keeps the page as it is, and the next check reads again.
  r.live = () => mine === ticket && (!quiet || (writes === at && (painted || idle())));
  // Every step below that can paint (the sidebar, Not found, the view, its error page) first asks whether this read is
  // still live: overtaken, it returns undefined (the newer read decides); a background read dropped for a write, or for
  // something the person started since, returns false.
  const dropped = () => quiet ? false : undefined;
  // A refusal of a stale write stays on the status line when the header Refresh reads the same page again: the page is read
  // under it, and nothing says "Loading…" or "Up to date." over it. Whatever is done next (a write, a search, a filter, Show
  // more, another page) replaces it.
  if (force && !moving && status.dataset.error && REREAD.includes(status.dataset.code)) keepStatus = true;
  // A page whose own read succeeded and that stands under this address: a read of it that fails leaves it standing.
  const standing = !moving && !page.querySelector(STATE_PAGES + ', [data-loading]') && !!page.childElementCount;
  const key = quiet ? null : writeKey ?? usedControl(), sync = quiet ? {focus: usedControl(), open: openDetails()} : null;
  let toFocus = null, failed = false;
  refreshing++;
  if (!quiet) {
    reading++; controls();
    // A page change says so, also the move to the page that shows a write's result (navigate(): Create playlist, Save
    // details, a plan change), whose status line would otherwise keep the page before it's "Up to date.". While a write
    // is pending its "Saving…" stays: a link followed meanwhile changes the page, not the status line (the write's own
    // move to its result page, own, says "Loading…" as any page change does; the write's words follow its redraw).
    if ((!keepStatus || moving) && (!busy || own)) { say('Loading…'); status.dataset.loading = 'true'; }
    // The tab names the page being opened as soon as it is known (a section), and never keeps the page before it.
    // Until it is drawn no page is shown, so coming back to the page before it draws that one anew, with what was typed there.
    if (moving) { shownRoute = null; makeRoom('above', 0); makeRoom('below', 0); paint(loadingView()); document.title = (!ID_VIEWS.includes(r.view) && TAB[r.view] && !noPage(r) ? TAB[r.view] + ' – ' : '') + 'Tidepool Audio'; }
  }
  try {
    if (force || !tools.size) tools = new Set((await discoverTools()).tools.map(t => t.name));
    const f = await call(T.family);
    if (!r.live()) return dropped();
    // A background read whose answer is older than a write started after it was sent, or than the page, is dropped: the
    // write's own read follows, and the page's version never moves back.
    if (quiet && (writes !== at || olderThan(f.version, pageVersion))) return false;
    // pageVersion, which writes send, changes only with the page that shows it (below), never before.
    if (pageVersion ? pageVersion.epoch !== f.version.epoch : keptEpoch != null && keptEpoch !== f.version.epoch) {
      // A reset: what was typed before it is not put back, also in the form that is open, and the page says so.
      const open = !!unknown;
      newEpoch(); unsaved = []; noted = []; leftTyped = dirty = false; reset = true;
      if (busy) textGone = typedBefore ? TEXT_GONE : NOT_DONE; else if (open || typedBefore) startedOver = open ? STARTED_OVER + (typedBefore ? ' What you typed before that is gone too.' : '') : TEXT_GONE;
      else resetSeen = true;
    }
    keptEpoch = f.version.epoch;
    fam = f; me = f.members.find(m => m.is_you); homeZone = zoneFrom(f.billing?.period_start);
    if (force || !sameVersion(f.version, sideVersion)) {
      const [p, l, fo] = await Promise.all([call(T.playlists, {id: me.member_id}), call(T.library, {id: me.member_id}), call(T.follows, {id: me.member_id})]);
      if (!r.live()) return dropped();
      side = {playlists: p.playlists, library: l.items, follows: fo.follows}; sideVersion = f.version;
      // Each playlist's cover comes in the list itself (cover_album_ids): no read per playlist.
      plArt.clear(); for (const x of side.playlists) plArt.set(x.playlist_id, x.cover_album_ids || []);
    }
    const missing = noPage(r), note = missing ? '' : addressNote(r);
    if (quiet || rereading) lookBefore();
    still(() => renderChrome(r));
    root.dataset.view = missing ? 'not-found' : r.view;
    // Leaving Search empties the box; a redraw of the same page (a write, Refresh) keeps what is typed in it.
    if (r.view !== 'search' && !quiet && moving) { searchBox.value = ''; searchNote.hidden = true; delete searchNote.dataset.code; }
    let found = !missing;
    const formsBefore = quiet ? formValues() : null;
    // Just before the page is drawn: where the focus is, what is open and what is typed by now, not when the read began.
    r.before = () => {
      if (quiet || rereading) lookBefore();
      if (painted) return;
      painted = true;
      if (quiet) Object.assign(sync, {focus: usedControl(), open: openDetails()});
      else if (!moving && !reset) unsaved = unsavedChoices(skip);
    };
    if (missing) notFoundView(missing);
    else try { await VIEWS[r.view](r); if (note && r.live()) still(() => page.prepend(el('div', {class: 'banner info', 'data-address-note': ''}, el('p', {}, note)))); }
    catch (error) {
      // Only the read of the record the address names makes the page Not found: Tidepool has no such record, or cannot
      // read the ID at all (#/artist/%20). Any other refusal is shown in place by the view, or as the page's error page.
      // invalid_arguments means the ID cannot be read only while the page is being opened: on a page that stands (its own
      // read succeeded; "See all", Show more, Refresh, the read after a write), the ID was just read, so the refusal is
      // about the read's other arguments and the page stays as drawn (the catch below). A not_found still means the
      // record is gone (deleted elsewhere), so it is Not found whenever it comes.
      if (!(error.own && ['not_found', 'invalid_arguments'].includes(error.code)) || (standing && error.code === 'invalid_arguments')) throw error;
      if (!r.live()) return dropped();
      found = false;
      notFoundView(error.code === 'not_found' ? error.message : 'Tidepool has no such item.');
    }
    if (!r.live()) return dropped();
    // Also when the page's first read failed and it is drawn only now; never over a page that stands, whose own text is newer.
    const draft = found && !standing ? drafts.get(location.hash) : null;
    const kept = found ? putBack(draft || unsaved) : {kept: 0, changed: 0, forms: new Map(), lost: []};
    if (draft) { drafts.delete(location.hash); draftNotes(kept.forms); }
    else if (noted.length) draftNotes([...kept.forms].filter(([k]) => noted.includes(k)));
    if (!quiet) { keptForms = kept.forms; lostChoices = kept.lost; gaveUp = kept.replaced?.length ? gaveWay(kept) : ''; }
    pageVersion = f.version; behind = null; pollStopped = false;
    if (quiet) still(() => reopen(sync.open));
    // A form drawn again with values changed elsewhere: by the 3 s check, or under an unsaved choice put back (putBack).
    const formChanged = found && (quiet ? [...formValues()].some(([k, v]) => formsBefore.has(k) && formsBefore.get(k) !== v) : kept.changed > 0);
    // "Up to date." only after the page has read its data; Not found claims nothing. While a write is pending (busy) its
    // "Saving…" stays and its own words, or its refusal, follow once it has finished: never "Up to date." over it.
    if (busy) { /* the write's words come next */ }
    // Refresh found a choice no longer offered: it is named, also in place of an earlier refusal kept on the line.
    else if (kept.lost.length) { say((kept.changed ? FORM_CHANGED + gaveWay(kept) + ' ' : '') + lostText(kept.lost)); status.dataset.code = 'form_changed'; status.dataset.warn = 'true'; status.dataset.held = ''; pin(); }
    else if (!quiet && formChanged && !status.dataset.error) { say(FORM_CHANGED + gaveWay(kept)); status.dataset.code = 'form_changed'; status.dataset.warn = 'true'; if (kept.replaced.length) { status.dataset.held = ''; pin(); } }
    else if (!keepStatus) { say(found ? 'Up to date.' + (moving && leftTyped ? KEPT_THERE : '') : ''); if (moving) leftTyped = false; }
    // A re-read that finds the page's own record gone (the 3 s check, Refresh, the read after a write) never leaves
    // "Up to date." or "Something changed elsewhere …" over Not found; a refusal the person needs to read stays.
    else if (!found) { if (!waiting()) say(''); }
    // While a write runs (busy), its own words follow this read at once, so the read says nothing in between.
    else if (formChanged && !waiting()) { say(FORM_CHANGED); status.dataset.code = 'form_changed'; status.dataset.warn = 'true'; }
    else if (status.dataset.loading || status.dataset.code === 'sync_failed' || status.dataset.code === 'changed_elsewhere') say('Up to date.');
    rendered(quiet);
    // Choices put back are still unsaved: the 3 s check keeps waiting, as it did before the redraw.
    if (kept.kept) dirty = true;
    // The page just drawn has new controls: they follow the page's busy state at once.
    controls();
    if (!quiet) lastUi = structuredClone(ui);
    if (status.textContent.endsWith(' ' + FOLLOWS)) steady(() => { status.textContent = status.textContent.slice(0, -FOLLOWS.length - 1); });   // it has
    if (aside.some(j => j.version.epoch !== f.version.epoch)) keepAside(aside.filter(j => j.version.epoch === f.version.epoch));
    if (orphans.length) {
      // Another account is not told what was asked for in this one.
      const what = [...new Set(orphans.filter(x => x.member === me.member_id).map(x => x.what))], many = what.length > 1; orphans = []; store(KEPT_GONE);
      if (what.length) fail(Object.assign(Error('Tidepool was opened anew before it answered your last change' + (many ? 's' : '') + ' (' + what.join('; ') + '), so it is not known whether ' + (many ? 'those were' : 'that was') + ' saved. Check here before you make ' + (many ? 'them' : 'it') + ' again.'), {code: 'opened_anew'}));
    }
    if (startedOver) { const said = startedOver; startedOver = false; fail(Object.assign(Error(said), {code: 'reset'})); }
    // Nothing was open or typed: the page only says why it looks different. What was said of the reset already stays.
    else if (resetSeen && status.dataset.code !== 'reset') { sayHere(ANEW); status.dataset.code = 'reset'; status.dataset.held = ''; }
    if (unknown && !busy && !quiet && (unknown.said === 'unknown' || !sameVersion(f.version, unknown.version))) { say(CHECKING); status.dataset.held = ''; setTimeout(() => settle(f.version)); }
    if (quiet) { refocus(sync.focus); syncState(true); } else toFocus = key;
    return true;
  } catch (error) {
    // Superseded (the newer read decides what the page says), or a background read dropped for a write started since.
    if (!r.live()) return dropped();
    // An ended session met by a quiet render is passed on to poll(), which shows the calm page once this read has
    // finished (endSession() waits while a read runs, and this one is still running here).
    if (quiet) { if (['session_expired', 'access_link'].includes(error.code)) throw error; syncState(false); return false; }
    if (error.code === 'access_link' || error.code === 'session_expired') { pollStopped = true; stateView(error); rendered(); return false; }
    if (standing) {
      // The page stays as it was drawn, with its choices as they were; the status line says why it was not read again.
      for (const k of Object.keys(ui)) ui[k] = structuredClone(lastUi[k]);
      fail(Object.assign(Error((error.code === 'busy' ? BUSY : error.message) + ' The page shows what was read before.'), {code: error.code || 'error', detail: error.detail}));
      root.dataset.standing = String(Number(root.dataset.standing || 0) + 1);
      toFocus = key; failed = true;
      return false;
    }
    stateView(error);
    rendered();
    return false;
  }
  finally {
    refreshing--; if (!quiet) reading--; controls(); if (seen?.at === Infinity) lookedAfter();
    // The focus goes back once the controls are open again; while a write is pending, perform() does it at its end.
    if (!busy && mine === ticket) { const back = backFocus; backFocus = null; if (back || toFocus) refocus(back || toFocus); if (failed && !byItself) uncover(); }
  }
}

// The Host has no session for this browser: a calm page that says to open Tidepool again from the person's link, in
// plain words (no Host, no access link), never the Host's text.
function accessLinkView() {
  paint(el('h2', {class: 'page-title'}, 'Session ended'), el('div', {'data-access-link': ''}, empty('Your session has ended', 'Open Tidepool again from your link to continue.', 'access')));
  say(MESSAGES.access_link + openAtEnd());
}

// ---------- shared state: the page re-reads Tidepool every 3 s ----------
// Every 3 s, and when the tab comes back into view, the page reads Tidepool's version (family.get). When anything
// changed elsewhere (the assistant, another device, a family member, an event or the clock), it re-renders in place,
// so a record deleted elsewhere does not stay on the page while it says "Up to date.". It waits while a write or a
// read is running, a dialog is open, a field has the focus or a form has unsaved input, and says on the status line
// that the page will update; it never fights the person's own action or wipes what they are typing. Two failed
// checks in a row say so on the status line; an ended session (403 "Invalid request token" or 401) stops the checks
// until a new session opens, and shows the same calm page a click would.
const POLL_MS = 3000;
let polling = false, pollStopped = false, syncFailures = 0, dirty = false;
page.addEventListener('input', e => { if (e.target.closest('form')) dirty = true; });
// A message in the page itself (a form's own check or refusal, a refused search or filter) also keeps the page as it is,
// since the redraw would take it away. A button's refusal is on the status line, so the page goes on updating under it.
const messageShown = () => [...page.querySelectorAll('.inline-error[data-box], .inline-error:not([data-line])')].some(x => !x.hidden && x.textContent);
// Something typed or chosen and not saved. A field put back to what it was, or a form that still holds just what a late
// answer said was saved (behind), is finished: the page follows.
const unsavedHere = () => dirty && unsavedChoices().some(c => !(behind?.form === c.key && formText(formNamed(c.key)) === behind.typed));
function idle() {
  const a = document.activeElement;
  return !dialog.open && !unsavedHere() && !messageShown() && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
function syncState(ok) {
  if (ok) {
    syncFailures = 0; root.dataset.sync = 'ok';
    if (status.dataset.code === 'sync_failed' && !busy) say('Up to date.');
    return;
  }
  if (++syncFailures < 2) return;
  root.dataset.sync = 'failed';
  // A message the person needs to read (a refusal) is not replaced, nor a pending write's "Saving…".
  if (waiting() || busy) return;
  say('Couldn’t check for changes. Trying again every few seconds.'); status.dataset.code = 'sync_failed'; status.dataset.warn = 'true';
}
function endSession(error) {
  pollStopped = true;
  if (busy || refreshing) return;
  stateView(error);
  rendered();
}
async function poll() {
  if (pollStopped || polling || busy || refreshing || settling || document.hidden || !pageVersion) return;
  polling = true;
  const at = writes, was = pageVersion;
  try {
    const {version} = await call(T.family);
    if (pollStopped) return;
    // A late answer is ignored: a write started after it was sent, or a read has drawn the page since (its version is
    // then at least as new), or it is older than the page. The next check reads again.
    if (writes !== at || pageVersion !== was || olderThan(version, pageVersion)) return;
    syncState(true);
    if (busy || refreshing) return;
    if (version.epoch !== pageVersion.epoch && !dialog.open && typedHere().length) return void await alone(() => refresh());
    // Also under an open menu or dialog: settle() then draws nothing, and its words stay until the person has seen them.
    if (unknown && (unknown.said === 'unknown' || !sameVersion(version, unknown.version))) return await settle(version);
    if (finished === location.hash && version.epoch === pageVersion.epoch) return;
    if (sameVersion(version, pageVersion) || settling || (behind && sameVersion(version, behind.version) && !idle())) return;
    if (idle()) {
      if (await alone(() => refresh({keepStatus: true, quiet: true})) || idle()) return;
      // Not drawn, as the person started something while it was read: the page says so now and follows when they finish.
      if (busy || refreshing || pollStopped || writes !== at || pageVersion !== was) return;
    }
    if (!waiting() && status.dataset.code !== 'changed_elsewhere') { say('Something changed elsewhere. This page updates when you finish here.'); status.dataset.code = 'changed_elsewhere'; status.dataset.warn = 'true'; }
  } catch (error) {
    if (['session_expired', 'access_link'].includes(error.code)) endSession(error); else syncState(false);
  } finally { polling = false; }
}
setInterval(poll, POLL_MS);
window.addEventListener('focus', poll);
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
// Escape closes an open disclosure (chapters, removed downloads, former members) that has the focus, as it closes the
// dialog, and the focus returns to its summary.
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || dialog.open) return;
  const d = document.activeElement?.closest?.('details[open]');
  if (d) { e.preventDefault(); d.open = false; d.querySelector('summary')?.focus(); }
});

// ---------- start ----------
// The page opens its session from the access link the Host printed (#access=<token>, exchanged once, then dropped from the
// address), or from the session cookie it already has, before it reads the address, so the next click works whatever the
// address held. It runs when the page loads and again when an access link is pasted into the open tab (after a Host
// restart, say).
function accessToken() { return new URLSearchParams(location.hash.slice(1)).get('access'); }
let picturesLoaded = false;
async function start() {
  try {
    const token = accessToken();
    if (replaced) return location.reload();   // one more link, while the page is already being loaded: it is opened then
    if (token) {
      const before = csrf, asked = request('/session', 'POST', {token});
      const over = opening = asked.catch(() => {}).then(() => { if (opening === over) opening = null; });
      const now = await asked;
      history.replaceState(null, '', location.pathname + '#/home');
      // A link to another session of the Host (another account or run, or the Host restarted) opened in this tab: the page is
      // loaded anew, so that nothing it holds passes over: typed text, places, choices, searches, messages, and a write still
      // on its way, which ends with the page. Its token is no longer valid here, so the Host refuses whatever is still sent.
      if (before && before !== now.csrf) {
        store(KEPT_PAGE); replaced = pollStopped = true;
        document.title = 'Tidepool Audio'; root.replaceChildren(el('p', {class: 'page', 'data-opening': ''}, 'Opening Tidepool…'));
        location.reload(); return;
      }
      csrf = now.csrf;
    } else ({csrf} = await request('/session'));
    // A new session: the tools and the sidebar are read again, and the shared-state check runs again.
    tools = new Set(); sideVersion = null; pollStopped = false; syncFailures = 0;
    if (!picturesLoaded) try { pics = await request('/img/index.json'); picturesLoaded = true; } catch { /* covers fall back to plain tiles */ }
    takeKept(); arrive();
    await refresh();
  } catch (error) { if (error.code === 'access_link') { pollStopped = true; accessLinkView(); rendered(); } else { stateView(error); rendered(); } }
}
start();
