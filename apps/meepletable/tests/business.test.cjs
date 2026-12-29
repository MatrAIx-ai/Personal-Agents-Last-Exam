'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const plugin=require('../plugin.cjs');
function fixture(mutator){let data=structuredClone(require('../fixtures/minimal.json'));if(mutator)mutator(data);const ctx={app_id:'meepletable',virtual_now:require('../fixtures/clock.json').initial_time,binding:structuredClone(require('../fixtures/binding.json'))};plugin.validateSeed(ctx,data);
 return {ctx,get data(){return structuredClone(data)},call(n,a={}){const before=structuredClone(data);try{const o=plugin.handleTool(ctx,structuredClone(data),n,a);plugin.validateSeed(ctx,o.data);data=o.data;return o.result;}catch(e){data=before;throw e;}},event(e){const before=structuredClone(data);try{const o=plugin.applyEvent(ctx,structuredClone(data),e);plugin.validateSeed(ctx,o);data=o;ctx.virtual_now=e.at||e.time;return o;}catch(err){data=before;throw err;}}};}
test('reservation create/update/cancel, capacity, overlap, game fit, Mail',()=>{const f=fixture();
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-003',starts_at:'2026-11-21T18:00:00-08:00',group_size:4}),/too small/);
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',group_size:2,game_id:'game-002'}),/does not fit/);
 const id=f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',ends_at:'2026-11-21T20:00:00-08:00',group_size:5,game_id:'game-002'}).id;
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T19:00:00-08:00',group_size:2}),/already reserved/);
 f.call('meepletable.reservations.update',{reservation_id:id,group_size:6});
 f.call('meepletable.reservations.cancel',{reservation_id:id});
 assert.equal(f.data.reservations.find(r=>r.id===id).status,'cancelled');
 assert.equal(f.data.notifications.filter(n=>n.kind==='reservation').length,3);
 const msg=f.data.notifications[0].message;assert.equal(msg.data.channel,'channel.email');assert.equal(msg.data.recipient.id,'person-group-001');assert.deepEqual(msg.data.content.asset_ids,[]);assert.ok(!/reservation-\d|copy-\d|session-\d/.test(msg.data.content.body.text),'Mail text shows no internal ids');assert.equal(msg.dataschema,'urn:pale:email-payload:1');});
test('hold/release, unavailable copy, incident report/resolve',()=>{const f=fixture();
 const hid=f.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'}).id;
 assert.equal(f.data.copies[0].status,'held');
 assert.throws(()=>f.call('meepletable.games.hold',{copy_id:'copy-001'}),/not available/);
 f.call('meepletable.games.release_hold',{hold_id:hid});assert.equal(f.data.copies[0].status,'available');
 const iid=f.call('meepletable.incidents.report',{copy_id:'copy-001',kind:'missing_pieces',description:'One tile missing'}).id;
 assert.equal(f.data.copies[0].status,'incident_flagged');
 f.call('meepletable.incidents.resolve',{incident_id:iid});assert.equal(f.data.copies[0].status,'available');});
test('check-in/extend/end session, extension conflict',()=>{const f=fixture();
 f.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'});
 // Check-in opens 30 minutes before the 18:00 booking; at 17:45 it is
 // accepted and the session clock starts at the booked time.
 assert.throws(()=>f.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}),/Check-in opens 30 minutes/);
 f.ctx.virtual_now='2026-11-20T17:45:00-08:00';
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}).id;
 assert.equal(f.data.sessions[0].checked_in_at,'2026-11-20T18:00:00-08:00');
 assert.equal(f.data.sessions[0].ends_at,'2026-11-20T20:00:00-08:00');
 assert.equal(f.data.copies[0].status,'in_session');assert.equal(f.data.tables[0].status,'occupied');
 f.call('meepletable.sessions.extend',{session_id:sid,extend_minutes:30});
 assert.ok(f.data.sessions[0].ends_at.includes('20:30')||f.data.sessions[0].ends_at.includes('04:30'));
 f.call('meepletable.sessions.end',{session_id:sid});
 assert.equal(f.data.reservations[0].status,'completed');assert.equal(f.data.copies[0].status,'available');assert.equal(f.data.tables[0].status,'free');});
test('waitlist join/leave and offered expiry derivation',()=>{const f=fixture();
 const wid=f.call('meepletable.waitlist.join',{group_size:4,game_id:'game-001'}).id;
 f.event({event_id:'w1',at:'2026-11-15T10:00:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:wid,table_id:'table-001',offer_expires_at:'2026-11-15T10:30:00-08:00'}});
 assert.equal(f.data.waitlist[0].status,'offered');
 f.event({event_id:'w1',at:'2026-11-15T10:00:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:wid,table_id:'table-001'}});
 assert.equal(f.data.notifications.filter(n=>n.kind==='waitlist').length,1);
 f.call('meepletable.waitlist.leave',{waitlist_id:wid});assert.equal(f.data.waitlist[0].status,'left');});
test('events table.ready, cancelled_by_other promotion, game.returned, session.ending',()=>{const f=fixture();
 f.event({event_id:'t1',at:'2026-11-20T17:45:00-08:00',operation:'meepletable.table.ready',payload:{reservation_id:'reservation-001',table_id:'table-001',ready_at:'2026-11-20T17:45:00-08:00'}});
 assert.ok(f.data.reservations[0].table_ready_at);
 const wid=f.call('meepletable.waitlist.join',{group_size:3}).id;
 f.event({event_id:'c1',at:'2026-11-20T17:50:00-08:00',operation:'meepletable.reservation.cancelled_by_other',payload:{reservation_id:'reservation-001',table_id:'table-001',cancelled_at:'2026-11-20T17:50:00-08:00'}});
 assert.equal(f.data.waitlist.find(w=>w.id===wid).status,'offered');
 assert.throws(()=>f.event({event_id:'c2',at:'2026-11-20T17:55:00-08:00',operation:'meepletable.reservation.cancelled_by_other',payload:{reservation_id:'reservation-001'}}),/precondition/);
 const g=fixture();g.call('meepletable.games.hold',{copy_id:'copy-002',reservation_id:'reservation-001'});
 g.event({event_id:'r1',at:'2026-11-15T12:00:00-08:00',operation:'meepletable.game.returned',payload:{game_copy_id:'copy-002',returned_at:'2026-11-15T12:00:00-08:00'}});
 assert.equal(g.data.copies.find(x=>x.id==='copy-002').status,'available');
 g.ctx.virtual_now='2026-11-20T17:45:00-08:00';
 const sid=g.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}).id;
 g.event({event_id:'s1',at:'2026-11-20T19:30:00-08:00',operation:'meepletable.session.ending',payload:{session_id:sid,ends_at:'2026-11-20T20:00:00-08:00'}});
 assert.ok(g.data.notifications.some(n=>n.resulting_status==='ending'));});
test('lists filters/month/pagination, games.get, dataset counts/coverage, renderer escapes',async()=>{const f=fixture();
 assert.equal(f.call('meepletable.games.list',{player_count:5}).items.length,2);
 assert.equal(f.call('meepletable.games.get',{game_id:'game-001'}).item.copies.length,2);
 assert.equal(f.call('meepletable.reservations.list',{month:'2026-11'}).items.length,1);
 assert.equal(f.call('meepletable.reservations.list',{month:'2026-10'}).items.length,0);
 const seed=require('../dataset/seeds/cafe-001.json');
 assert.equal(seed.games.length,300);assert.equal(seed.copies.length,600);assert.equal(seed.tables.length,40);
 assert.equal(seed.reservations.length,4800);
 const activeRes=seed.reservations.filter(r=>['confirmed','checked_in'].includes(r.status));
 assert.ok(!activeRes.some((a,i)=>activeRes.slice(i+1).some(b=>b.table_id===a.table_id&&a.starts_at<b.ends_at&&b.starts_at<a.ends_at)),'no overlapping active reservations on a table in the seed');assert.equal(seed.sessions.length,4224);assert.equal(seed.waitlist.length,700);assert.equal(seed.incidents.length,240);
 // Dates fit the 2026-11-15T09:00 clock: only forward reservations reach
 // 2026-12, so the other kinds cover 2025-01..2026-11 (23 months).
 for(const [coll,field,expected] of [['reservations','starts_at',24],['sessions','checked_in_at',23],['waitlist','joined_at',23],['incidents','reported_at',23],['games','acquired_at',23]]){
  const months=new Set(seed[coll].map(r=>String(r[field]).slice(0,7)));assert.equal(months.size,expected,coll+' months');}
 const clock='2026-11-15T09:00';
 assert.ok(seed.reservations.every(r=>r.starts_at.slice(0,16)<=clock||['confirmed','cancelled'].includes(r.status)),'no completed/no_show after the clock');
 assert.ok(seed.sessions.every(r=>r.checked_in_at.slice(0,16)<=clock),'no sessions after the clock');
 assert.ok(seed.games.every(r=>r.acquired_at.slice(0,16)<=clock),'no games acquired after the clock');
 assert.ok(seed.waitlist.every(r=>r.joined_at.slice(0,16)<=clock),'no waitlist joins after the clock');
 assert.ok(seed.waitlist.filter(r=>r.status==='waiting').every(r=>r.joined_at>='2026-11-15T08:00'&&r.joined_at<='2026-11-15T09:00'&&r.group_size>=3),'waiting entries joined that morning, parties of 3+');
 assert.ok(seed.tables.filter(t=>t.status==='free').every(t=>t.capacity===2),'only 2-seat tables are free while parties wait');
 assert.equal(seed.sessions.filter(r=>r.status==='active').length,35,'busy morning: active sessions occupy the large tables');
 // Cross-record consistency: one group at one table at a time, one
 // waiting entry per group and none while seated, and every
 // completed booking has its ended session.
 const sessByRes=new Map();for(const x of seed.sessions){if(!sessByRes.has(x.reservation_id))sessByRes.set(x.reservation_id,[]);sessByRes.get(x.reservation_id).push(x);}
 assert.ok(seed.reservations.filter(r=>r.status==='completed').every(r=>(sessByRes.get(r.id)||[]).length===1&&sessByRes.get(r.id)[0].status==='ended'),'every completed booking has exactly one ended session');
 assert.ok(seed.reservations.filter(r=>r.status==='checked_in').every(r=>(sessByRes.get(r.id)||[]).length===1&&sessByRes.get(r.id)[0].status==='active'),'every checked-in booking has exactly one active session');
 const byGroup=new Map();for(const r of seed.reservations.filter(r=>['confirmed','checked_in','completed'].includes(r.status))){if(!byGroup.has(r.group_id))byGroup.set(r.group_id,[]);byGroup.get(r.group_id).push(r);}
 assert.ok([...byGroup.values()].every(rs=>{rs.sort((a,b)=>a.starts_at.localeCompare(b.starts_at));return rs.every((a,i)=>rs.slice(i+1).every(b=>b.starts_at>=a.ends_at||a.starts_at>=b.ends_at));}),'no group is seated at two tables at once');
 const waitingGroups=seed.waitlist.filter(w=>['waiting','offered'].includes(w.status)).map(w=>w.group_id);
 assert.equal(new Set(waitingGroups).size,waitingGroups.length,'one waiting entry per group');
 const seatedGroups=new Set(seed.reservations.filter(r=>r.status==='checked_in').map(r=>r.group_id));
 assert.ok(!waitingGroups.some(g=>seatedGroups.has(g)),'no group waits while seated');
 assert.ok(seed.incidents.every(r=>r.reported_at.slice(0,16)<=clock),'no incidents reported after the clock');
 const view=await import('../gui/src/view.js');
 const html=view.render('mt-game-library',[{id:'game-999',title:'<script>bad</script>',min_players:2,max_players:4,playing_time_minutes:30,complexity:'light',categories:[]}]);
 assert.ok(!html.includes('<script>bad'));assert.ok(!html.includes('game-999'),'record ids are not rendered');
 // Real anchor: 300 real titles labelled mixed (invented acquired_at/status
 // named), no placeholder wording, LA offsets, box art bound.
 assert.ok(seed.games.every(g=>g.provenance==='mixed'&&g.invented_fields.join(',')==='acquired_at,status'));
 assert.equal(require('../dataset/sources/snakes-and-lattes-games.json').games.length,300);
 assert.equal(seed.games.filter(g=>g.box_art_asset_id).length,0,'no box_art_asset_id after unlicensed art removal');
 assert.ok(!JSON.stringify(seed).includes('Synthetic'));
 const summer=[...seed.reservations,...seed.sessions].filter(r=>(r.starts_at||r.checked_in_at).slice(5,7)>='06'&&(r.starts_at||r.checked_in_at).slice(5,7)<='08');
 assert.ok(summer.length&&summer.every(r=>(r.starts_at||r.checked_in_at).endsWith('-07:00')),'summer uses -07:00');
 const catalog=require('../contribution/assets.catalog.json');
 assert.equal(catalog.assets.length,1);assert.equal(catalog.assets[0].asset_id,'meepletable-logo');
 const manifest=require('../assets/pictures-manifest.json');
 assert.equal(manifest.box_art.length,0);
 // Openly licensed photographs only: 3 cafe photos and 116 same-game
 // photos (CC0/CC BY/CC BY-SA via Wikimedia Commons/Flickr, each
 // visually checked against the game), every one with source, author,
 // licence and the credit shown on the page. Unlicensed box art does
 // not ship, and a game with no licensed photo shows no placeholder.
 const gamePics=manifest.pictures.filter(p=>p.kind==='game');
 assert.equal(gamePics.length,116);
 const cafe=manifest.pictures.filter(p=>p.kind==='cafe');
 assert.equal(cafe.length,3);
 assert.ok(manifest.pictures.every(p=>/CC0|CC BY/.test(p.license_basis)&&p.credit&&p.source_url&&p.collected_at));
 assert.ok(gamePics.every(p=>p.author&&p.license&&p.game_slug&&p.source_page),'game pictures record author, licence and source page');
 assert.ok(gamePics.every(p=>/^(CC0|CC BY( \d\.\d)?|CC BY-SA( \d\.\d)?)$/.test(p.license)),'game picture licences are CC0/CC BY/CC BY-SA only');
 const fs=require('node:fs'),path=require('node:path');
 assert.ok(manifest.pictures.every(p=>fs.existsSync(path.join(__dirname,'..',p.file))),'every manifest picture file exists');
 const guiCatalog=require('../gui/public/catalog.json');
 assert.equal(Object.keys(guiCatalog.games).length,116,'GUI catalog lists the licensed game pictures');
 assert.equal(guiCatalog.cafe.length,3,'GUI catalog keeps the 3 cafe photographs');
 assert.ok(gamePics.every(p=>guiCatalog.games[p.game_slug]&&guiCatalog.games[p.game_slug].picture===p.url_path&&guiCatalog.games[p.game_slug].credit===p.credit),'catalog and manifest agree on picture and credit');
 assert.equal(fs.readdirSync(path.join(__dirname,'../gui/public/pictures/games')).length,116,'116 game picture files ship');
 assert.ok(!fs.existsSync(path.join(__dirname,'../assets/box-art'))||fs.readdirSync(path.join(__dirname,'../assets/box-art')).length===0,'no box-art files ship');
 assert.ok(view.thumbHtml({title:'Azul'},guiCatalog).includes('/pictures/games/azul.jpg'),'licensed photo on the library row');
 assert.ok(view.thumbHtml({title:'Azul'},guiCatalog).includes('Gepsimos'),'credit rides with the row picture');
 assert.ok(view.thumbHtml({title:'Dominion'},guiCatalog).includes('/pictures/games/dominion.jpg'),'Dominion shows its licensed photo');
 assert.equal(view.thumbHtml({title:'Decrypto'},guiCatalog),'','no drawn placeholder for a game without a licensed picture');
 // Coverage: featured page and every seeded visible record pictured;
 // 44 of the 50 most popular pictured, the other six in the search log.
 const pictured=new Set(gamePics.map(p=>p.game_slug));
 const slugOf=t=>view.slugify(t);
 assert.ok(seed.games.slice(0,25).every(g=>pictured.has(slugOf(g.title))),'featured page 25/25 pictured');
 const titleById=new Map(seed.games.map(g=>[g.id,g.title]));
 assert.ok(seed.reservations.filter(r=>['confirmed','checked_in'].includes(r.status)).every(r=>pictured.has(slugOf(titleById.get(r.game_id)))),'seeded reservations pictured');
 const resById=new Map(seed.reservations.map(r=>[r.id,r]));
 assert.ok(seed.sessions.filter(x=>x.status==='active').every(x=>pictured.has(slugOf(titleById.get(resById.get(x.reservation_id).game_id)))),'seeded sessions pictured');
 assert.ok(seed.waitlist.filter(w=>['waiting','offered'].includes(w.status)).every(w=>pictured.has(slugOf(titleById.get(w.game_id)))),'seeded waitlist pictured');
 assert.equal(seed.games.slice(0,50).filter(g=>pictured.has(slugOf(g.title))).length,44,'44 of the 50 most popular pictured');
 const searchLog=require('../assets/picture-search-log.json');
 assert.equal(searchLog.games.length,184,'per-title search log for every unpictured game');
 assert.ok(searchLog.games.every(e=>e.searches.length&&e.reason),'search log entries carry searches and a reason');
 assert.ok(!gamePics.some(p=>/Unknown author|12:33/.test(p.author)),'no broken picture credits');
 assert.equal(view.matchesText(1),'1 game matches');assert.equal(view.matchesText(2),'2 games match');
 assert.equal(view.bestForBadge({min_players:2,max_players:2,optimal_players:8}),'','best-for hidden outside the player range');
 assert.ok(view.bestForBadge({min_players:2,max_players:5,optimal_players:4}).includes('Best for: 4 players'));
 assert.ok(view.fmtWhen('2027-12-25T19:00:00-08:00','2026-11-15T09:00:00-08:00').includes('2027'),'year shown outside the current year');
 assert.ok(!view.fmtWhen('2026-12-25T19:00:00-08:00','2026-11-15T09:00:00-08:00').includes('2026'),'no year in the current year');
 assert.equal(view.isUpcoming({ends_at:'2026-11-01T21:00:00-08:00'},'2026-11-15T09:00:00-08:00'),false,'ended booking is not upcoming');
 assert.equal(view.isReadyToCheckIn({starts_at:'2026-12-21T19:15:00-08:00',ends_at:'2026-12-21T22:15:00-08:00'},'2026-11-15T09:00:00-08:00'),false,'months-away booking is not ready');
 assert.equal(view.isReadyToCheckIn({starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00'},'2026-11-15T09:00:00-08:00'),true,'booking in its window is ready');
 assert.ok(!fs.readFileSync(path.join(__dirname,'../gui/style.css'),'utf8').includes('spine'),'no CSS initials tiles');
 assert.equal(view.playersText({min_players:1,max_players:1}),'1 player');
 assert.equal(view.complexityLabel('medium'),'Medium');
 assert.equal(view.statusLabel('held'),'On hold');
 assert.equal(view.statusLabel('available'),'Available');
 assert.equal(view.statusLabel('confirmed'),'Confirmed');
 assert.equal(view.statusLabel('waiting'),'Waiting');});
test('own-group ownership: other groups are read-only on every write',()=>{
 const other=fixture(data=>{
  data.reservations.push({...structuredClone(data.reservations[0]),id:'reservation-other',group_id:data.groups[1].id,starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00'});
  data.waitlist.push({id:'waitlist-other',group_id:data.groups[1].id,group_size:4,game_id:'game-001',status:'waiting',joined_at:'2026-11-15T08:30:00-08:00',desired_at:'2026-11-15T09:30:00-08:00',offered_table_id:null,offer_expires_at:null});
  data.sessions.push({id:'session-other',reservation_id:'reservation-other',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T09:00:00-08:00',ends_at:'2026-11-15T11:30:00-08:00',ended_at:null,extensions:0});
 });
 assert.throws(()=>other.call('meepletable.reservations.cancel',{reservation_id:'reservation-other'}),/another group/);
 assert.throws(()=>other.call('meepletable.reservations.update',{reservation_id:'reservation-other',group_size:2}),/another group/);
 assert.throws(()=>other.call('meepletable.sessions.check_in',{reservation_id:'reservation-other'}),/another group/);
 assert.throws(()=>other.call('meepletable.waitlist.leave',{waitlist_id:'waitlist-other'}),/another group/);
 assert.throws(()=>other.call('meepletable.sessions.extend',{session_id:'session-other',extend_minutes:30}),/another group/);
 assert.throws(()=>other.call('meepletable.sessions.end',{session_id:'session-other'}),/another group/);
 assert.throws(()=>other.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',group_size:2,group_id:other.data.groups[1].id}),/your own group/);
 assert.equal(other.data.reservations.find(r=>r.id==='reservation-other').status,'confirmed');
 // A 3-hour booking checked in 15 minutes early still ends at the booked
 // time: the session is exactly 3 hours, never longer.
 const f=fixture();
 const id=f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',ends_at:'2026-11-21T21:00:00-08:00',group_size:4}).id;
 f.ctx.virtual_now='2026-11-21T17:45:00-08:00';
 f.call('meepletable.sessions.check_in',{reservation_id:id});
 const s=f.data.sessions[0];
 assert.equal((Date.parse(s.ends_at)-Date.parse(s.checked_in_at))/36e5,3);});

test('re-review: booking window, offsets, incident text, check-in copy, holds list',()=>{
 const f=fixture();
 const code=fn=>{try{fn();}catch(e){return e.code;}return null;};
 // Past, outside opening hours (8 AM-11 PM), over 3 hours, unreadable date.
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-01T19:00:00-08:00',group_size:2}),/already passed/);
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T03:00:00-08:00',group_size:2}),/opening hours/);
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',ends_at:'2026-11-22T00:00:00-08:00',group_size:2}),/up to 3 hours/);
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T21:00:00-08:00',duration_minutes:180,group_size:2}),/opening hours/);
 assert.equal(code(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'not a date',group_size:2})),'invalid_arguments');
 assert.equal(code(()=>f.call('meepletable.reservations.update',{reservation_id:'reservation-001',starts_at:'not a date'})),'invalid_arguments');
 assert.throws(()=>f.call('meepletable.reservations.update',{reservation_id:'reservation-001',starts_at:'2026-11-01T19:00:00-08:00'}),/already passed/);
 assert.throws(()=>f.call('meepletable.reservations.update',{reservation_id:'reservation-001',ends_at:'2026-11-21T01:00:00-08:00'}),/up to 3 hours|opening hours/);
 // ends_at carries the same local offset as starts_at, never UTC.
 const id=f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-28T12:00:00-08:00',duration_minutes:120,group_size:4}).id;
 assert.equal(f.data.reservations.find(r=>r.id===id).ends_at,'2026-11-28T14:00:00-08:00');
 // Incident description is required with a human message.
 assert.equal(code(()=>f.call('meepletable.incidents.report',{copy_id:'copy-001',kind:'damage',description:'  '})),'invalid_arguments');
 assert.throws(()=>f.call('meepletable.incidents.report',{copy_id:'copy-001',kind:'damage'}),/Please describe/);
 // holds.list backs the GUI release-hold control.
 const hid=f.call('meepletable.games.hold',{game_id:'game-002'}).id;
 assert.equal(f.call('meepletable.holds.list',{status:'active'}).items.filter(h=>h.id===hid).length,1);
 f.call('meepletable.games.release_hold',{hold_id:hid});
 assert.equal(f.call('meepletable.holds.list',{status:'active'}).items.length,0);
 // Check-in with a reserved game and no hold puts a copy in session.
 f.ctx.virtual_now='2026-11-20T17:45:00-08:00';
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}).id;
 const session=f.data.sessions.find(x=>x.id===sid);
 assert.equal(session.game_copy_set_aside,true);
 assert.equal(f.data.copies.filter(c=>c.game_id==='game-001'&&c.status==='in_session').length,1);
 assert.equal(f.data.copies.filter(c=>c.game_id==='game-001'&&c.status==='available').length,1,'availability drops at check-in');
 f.call('meepletable.sessions.end',{session_id:sid});
 assert.equal(f.data.copies.filter(c=>c.game_id==='game-001'&&c.status==='available').length,2,'copy returns at session end');
 // No free copy: check-in still works and records none was set aside.
 const g=fixture(data=>{for(const c of data.copies)if(c.game_id==='game-001')c.status='incident_flagged';});
 g.ctx.virtual_now='2026-11-20T17:45:00-08:00';
 const gid=g.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}).id;
 assert.equal(g.data.sessions.find(x=>x.id===gid).game_copy_set_aside,false);
 assert.ok(g.data.notifications.some(n=>/No copy of your reserved game was free/.test(n.message.data.content.body.text)));});

test('re-review 2: offset required, update duration, in-session hold, duplicate waitlist, range text, tool schemas',async()=>{
 const f=fixture();
 const code=fn=>{try{fn();}catch(e){return e.code;}return null;};
 // A bare date or a time with no offset is refused in create and update.
 assert.equal(code(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-20',group_size:2})),'invalid_arguments');
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-20',group_size:2}),/time and UTC offset/);
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00',group_size:2}),/time and UTC offset/);
 assert.throws(()=>f.call('meepletable.reservations.update',{reservation_id:'reservation-001',starts_at:'2026-11-20'}),/time and UTC offset/);
 assert.throws(()=>f.call('meepletable.reservations.update',{reservation_id:'reservation-001',ends_at:'2026-11-20'}),/time and UTC offset/);
 // duration_minutes takes effect in update, with the same checks.
 const id=f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-28T12:00:00-08:00',duration_minutes:120,group_size:4}).id;
 f.call('meepletable.reservations.update',{reservation_id:id,duration_minutes:60});
 assert.equal(f.data.reservations.find(r=>r.id===id).ends_at,'2026-11-28T13:00:00-08:00');
 assert.throws(()=>f.call('meepletable.reservations.update',{reservation_id:id,duration_minutes:400}),/up to 3 hours/);
 assert.throws(()=>f.call('meepletable.reservations.update',{reservation_id:id,starts_at:'2026-11-28T21:00:00-08:00',duration_minutes:180}),/opening hours/);
 assert.equal(code(()=>f.call('meepletable.reservations.update',{reservation_id:id,duration_minutes:0})),'invalid_arguments');
 // A copy in session cannot be released; ending the session returns it.
 const hid=f.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'}).id;
 f.ctx.virtual_now='2026-11-20T17:45:00-08:00';
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}).id;
 assert.equal(f.data.copies.find(c=>c.id==='copy-001').status,'in_session');
 assert.equal(f.call('meepletable.holds.list',{status:'active'}).items.find(h=>h.id===hid).copy_status,'in_session');
 assert.throws(()=>f.call('meepletable.games.release_hold',{hold_id:hid}),/in session/);
 assert.equal(f.data.copies.find(c=>c.id==='copy-001').status,'in_session','refused release leaves the copy in session');
 f.call('meepletable.sessions.end',{session_id:sid});
 assert.equal(f.data.copies.find(c=>c.id==='copy-001').status,'available','copy returns at session end');
 // Even a copy stranded by an earlier hold release comes back at end.
 const g=fixture(data=>{
  data.copies[0].status='in_session';
  data.holds.push({id:'hold-stranded',copy_id:'copy-001',game_id:'game-001',reservation_id:'reservation-001',group_id:data.groups[0].id,status:'released',held_at:'2026-11-15T08:00:00-08:00'});
  data.sessions.push({id:'session-stranded',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T09:00:00-08:00',ends_at:'2026-11-15T11:00:00-08:00',ended_at:null,extensions:0});
  data.reservations[0].status='checked_in';
 });
 g.call('meepletable.sessions.end',{session_id:'session-stranded'});
 assert.equal(g.data.copies.find(c=>c.id==='copy-001').status,'available','stranded in-session copy returns at session end');
 // One waiting entry per group.
 const w=fixture();
 const wid=w.call('meepletable.waitlist.join',{group_size:4,game_id:'game-001'}).id;
 assert.throws(()=>w.call('meepletable.waitlist.join',{group_size:3}),/already on the waitlist/);
 assert.equal(w.data.waitlist.filter(x=>x.status==='waiting').length,1);
 w.call('meepletable.waitlist.leave',{waitlist_id:wid});
 w.call('meepletable.waitlist.join',{group_size:3});
 assert.equal(w.data.waitlist.filter(x=>x.status==='waiting').length,1,'join works again after leaving');
 // Same-day range writes the date once.
 const view=await import('../gui/src/view.js');
 assert.equal(view.fmtRange('2026-11-19T16:00:00-08:00','2026-11-19T18:00:00-08:00','2026-11-15T09:00:00-08:00'),'Thu, Nov 19, 4:00 PM to 6:00 PM');
 assert.equal(view.fmtRange('2026-11-19T16:00:00-08:00','2026-11-20T18:00:00-08:00','2026-11-15T09:00:00-08:00'),'Thu, Nov 19, 4:00 PM to Fri, Nov 20, 6:00 PM');
 assert.ok(view.gameRow({id:'game-001',title:'Azul',min_players:2,max_players:4,playing_time_minutes:45,complexity:'light',categories:[]},null,1,'in_session').includes('In session'));
 assert.ok(!view.gameRow({id:'game-001',title:'Azul',min_players:2,max_players:4,playing_time_minutes:45,complexity:'light',categories:[]},null,1,'in_session').includes('data-release-hold'),'no Release hold for an in-session copy');
 // Every tool has its own description and its own input fields.
 const tools=require('../tools.json');
 assert.equal(tools.length,20);
 assert.equal(new Set(tools.map(t=>t.description)).size,20,'descriptions are distinct');
 assert.ok(tools.every(t=>!/^MeepleTable (read|write):/.test(t.description)&&t.description.length>60),'real descriptions');
 const create=tools.find(t=>t.name==='meepletable.reservations.create');
 for(const stray of ['month','cursor','status','session_id','waitlist_id','copy_id','incident_id'])
  assert.ok(!(stray in create.inputSchema.properties),'create does not list '+stray);
 assert.ok(tools.every(t=>Object.keys(t.inputSchema.properties).length<=11),'no shared 28-field schema');
 assert.ok(Object.values(tools.flatMap(t=>Object.values(t.inputSchema.properties))).every(p=>p.description),'every input field is described');});

test('re-review 3: sessions.end never frees another hold, library rows keep four cells',async()=>{
 // Reviewer sequence: hold a copy for a booking, release it, hold the
 // same copy for a second booking, then check in and end the first
 // booking. The second booking's hold must survive with its copy held.
 const f=fixture();
 const a=f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T09:15:00-08:00',ends_at:'2026-11-15T11:15:00-08:00',group_size:4,game_id:'game-001'}).id;
 const h1=f.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:a}).id;
 f.call('meepletable.games.release_hold',{hold_id:h1});
 const h2=f.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'}).id;
 assert.equal(f.data.copies.find(c=>c.id==='copy-001').status,'held');
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:a}).id;
 f.call('meepletable.sessions.end',{session_id:sid});
 assert.equal(f.data.holds.find(h=>h.id===h2).status,'active','the other booking hold stays active');
 assert.equal(f.data.copies.find(c=>c.id==='copy-001').status,'held','its copy is not freed by sessions.end');
 assert.equal(f.data.copies.find(c=>c.id==='copy-002').status,'available','the in-session copy returns');
 // Pictured and unpictured library rows have the same four cells.
 const view=await import('../gui/src/view.js');
 const catalog=require('../gui/public/catalog.json');
 const pictured=view.gameRow({id:'game-003',title:'Azul',min_players:2,max_players:4,playing_time_minutes:45,complexity:'light',categories:[]},catalog,1);
 const plain=view.gameRow({id:'game-999',title:'No Such Game',min_players:2,max_players:4,playing_time_minutes:45,complexity:'light',categories:[]},catalog,1);
 assert.equal((pictured.match(/<td/g)||[]).length,4,'pictured row has four cells');
 assert.equal((plain.match(/<td/g)||[]).length,4,'unpictured row has four cells');
 assert.ok(plain.includes('<td class="cell-thumb"></td>'),'empty photo cell keeps columns in line');});

test('re-review 4: late/no-show/overdue follow the clock, Trouble photo',async()=>{
 // Reviewer sequence at the seed clock: a 9:30 booking, clock moved to
 // 10:20. The booking is a no-show, check-in is refused, and sessions
 // booked until 10:00 are overdue.
 const f=fixture(data=>{
  data.reservations[0].starts_at='2026-11-15T09:30:00-08:00';
  data.reservations[0].ends_at='2026-11-15T11:30:00-08:00';
 });
 // Inside the grace: 9:45 is late but still check-in-able; exactly
 // 10:00 (30 minutes past) is the last check-in moment.
 f.ctx.virtual_now='2026-11-15T09:45:00-08:00';
 assert.equal(f.call('meepletable.reservations.list',{status:'confirmed'}).items[0].derived_status,'confirmed');
 f.ctx.virtual_now='2026-11-15T10:00:00-08:00';
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}).id;
 assert.ok(sid,'check-in at exactly 30 minutes late still works');
 // Past the grace: no-show, and every write on it is refused.
 const g=fixture(data=>{
  data.reservations[0].starts_at='2026-11-15T09:30:00-08:00';
  data.reservations[0].ends_at='2026-11-15T11:30:00-08:00';
 });
 g.ctx.virtual_now='2026-11-15T10:20:00-08:00';
 assert.equal(g.call('meepletable.reservations.list',{status:'confirmed'}).items[0].derived_status,'no_show');
 assert.throws(()=>g.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}),/held for 30 minutes.*no-show/);
 assert.equal(g.data.reservations[0].status,'confirmed','refused check-in leaves the booking untouched');
 assert.equal(g.data.sessions.length,0,'no session created for a no-show');
 assert.throws(()=>g.call('meepletable.reservations.update',{reservation_id:'reservation-001',starts_at:'2026-11-21T18:00:00-08:00'}),/no-show/,'a no-show cannot be changed back to life');
 assert.throws(()=>g.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'}),/no-show/,'no hold for a no-show');
 // Overdue sessions: derived overdue past the booked end, extendable
 // only to a time still ahead, endable as before.
 const h=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T08:00:00-08:00',ends_at:'2026-11-15T10:00:00-08:00',ended_at:null,extensions:0});
 });
 h.ctx.virtual_now='2026-11-15T10:20:00-08:00';
 assert.equal(h.call('meepletable.sessions.list',{status:'active'}).items[0].derived_status,'overdue');
 assert.throws(()=>h.call('meepletable.sessions.extend',{session_id:'session-001',extend_minutes:10}),/still end in the past/);
 h.call('meepletable.sessions.extend',{session_id:'session-001',extend_minutes:30});
 assert.equal(h.call('meepletable.sessions.list',{status:'active'}).items[0].derived_status,'active','extended past now, no longer overdue');
 // GUI helpers agree with the server at the same clock.
 const view=await import('../gui/src/view.js');
 const booking={status:'confirmed',starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00'};
 assert.equal(view.reservationState(booking,'2026-11-15T09:00:00-08:00'),'confirmed');
 assert.equal(view.reservationState(booking,'2026-11-15T09:45:00-08:00'),'late');
 assert.equal(view.reservationState(booking,'2026-11-15T10:00:00-08:00'),'late','exactly 30 minutes is still late, not no-show');
 assert.equal(view.reservationState(booking,'2026-11-15T10:20:00-08:00'),'no_show');
 assert.equal(view.isUpcoming(booking,'2026-11-15T09:45:00-08:00'),true);
 assert.equal(view.isUpcoming(booking,'2026-11-15T10:20:00-08:00'),false,'no-show leaves Upcoming');
 assert.equal(view.isReadyToCheckIn(booking,'2026-11-15T09:00:00-08:00'),true);
 assert.equal(view.isReadyToCheckIn(booking,'2026-11-15T10:00:00-08:00'),true);
 assert.equal(view.isReadyToCheckIn(booking,'2026-11-15T10:20:00-08:00'),false,'no-show leaves Ready to check in');
 const sess={status:'active',checked_in_at:'2026-11-15T08:00:00-08:00',ends_at:'2026-11-15T10:00:00-08:00'};
 assert.equal(view.sessionState(sess,'2026-11-15T09:00:00-08:00'),'active');
 assert.equal(view.sessionState(sess,'2026-11-15T10:20:00-08:00'),'overdue');
 assert.equal(view.statusLabel('overdue'),'Overdue');
 assert.equal(view.statusLabel('late'),'Late');
 // Trouble shows the Trouble game (Pop-O-Matic), not a Battleship
 // carrier: the manifest/catalog credit is the replacement photo.
 const manifest=require('../assets/pictures-manifest.json');
 const trouble=manifest.pictures.find(p=>p.game_slug==='trouble');
 assert.equal(trouble.author,'Nico Paix');
 assert.equal(trouble.license,'CC BY 2.0');
 assert.ok(trouble.source_page.includes('6790394340'));
 assert.ok(!manifest.pictures.some(p=>/Carrier in trouble/.test(p.title)),'Battleship carrier photo is gone');
 const guiCatalog=require('../gui/public/catalog.json');
 assert.equal(guiCatalog.games.trouble.credit,'Photo: Nico Paix, CC BY 2.0, via Flickr');});

test('re-review 5: no-show frees its table, overdue extend, Copilot triage fixes',async()=>{
 // Chenngzz 1: book 12:00 for 3 hours, clock to 12:40 (no-show), then
 // book the same table for 14:00. The no-show must not block it, and
 // tables.list must not report the table reserved because of it.
 const f=fixture();
 f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T12:00:00-08:00',duration_minutes:180,group_size:4});
 f.ctx.virtual_now='2026-11-15T12:40:00-08:00';
 assert.equal(f.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-002').status,'free','no-show table is not reserved');
 const rebooked=f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T14:00:00-08:00',duration_minutes:60,group_size:4}).id;
 assert.ok(rebooked,'booking after a no-show on the same table succeeds');
 // A still-live booking still blocks: 14:30 overlaps the 14:00 booking.
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T14:30:00-08:00',duration_minutes:60,group_size:4}),/already reserved/);
 // Extension past a no-show next booking succeeds; past a checked-in
 // booking it still conflicts.
 const g=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T12:00:00-08:00',ends_at:'2026-11-15T14:00:00-08:00',ended_at:null,extensions:0});
  data.reservations.push({id:'reservation-next',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',group_size:4,status:'confirmed',starts_at:'2026-11-15T14:00:00-08:00',ends_at:'2026-11-15T16:00:00-08:00'});
 });
 g.ctx.virtual_now='2026-11-15T14:40:00-08:00';
 g.call('meepletable.sessions.extend',{session_id:'session-001',new_ends_at:'2026-11-15T15:30:00-08:00'});
 assert.equal(g.data.sessions[0].ends_at,'2026-11-15T15:30:00-08:00','extension past a no-show succeeds');
 const g2=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T12:00:00-08:00',ends_at:'2026-11-15T14:00:00-08:00',ended_at:null,extensions:0});
  data.reservations.push({id:'reservation-next',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',group_size:4,status:'checked_in',starts_at:'2026-11-15T14:00:00-08:00',ends_at:'2026-11-15T16:00:00-08:00'});
 });
 g2.ctx.virtual_now='2026-11-15T13:50:00-08:00';
 assert.throws(()=>g2.call('meepletable.sessions.extend',{session_id:'session-001',new_ends_at:'2026-11-15T15:30:00-08:00'}),/conflicts/,'extension into a checked-in booking conflicts');
 // Chenngzz 2: GUI extend target is 30 minutes from now when overdue,
 // and the server accepts it; the session page does not say "No active
 // sessions" above an Overdue section.
 const view=await import('../gui/src/view.js');
 assert.equal(view.extendEndsAt('2026-11-15T11:30:00-08:00','2026-11-15T12:40:00-08:00'),'2026-11-15T21:10:00.000Z','overdue extend reaches 30 minutes from now');
 assert.equal(view.extendEndsAt('2026-11-15T14:00:00-08:00','2026-11-15T12:40:00-08:00'),'2026-11-15T22:30:00.000Z','live extend adds 30 minutes to the booked end');
 const h=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00',ended_at:null,extensions:0});
 });
 h.ctx.virtual_now='2026-11-15T12:40:00-08:00';
 h.call('meepletable.sessions.extend',{session_id:'session-001',new_ends_at:view.extendEndsAt('2026-11-15T11:30:00-08:00',h.ctx.virtual_now)});
 assert.equal(h.call('meepletable.sessions.list',{status:'active'}).items[0].derived_status,'active','overdue session extended into the future');
 const fs=require('node:fs'),path=require('node:path');
 const appJs=fs.readFileSync(path.join(__dirname,'../gui/src/app.js'),'utf8');
 assert.ok(appJs.includes('overdue sessions below are still playing'),'no "No active sessions" above an Overdue section');
 assert.ok(appJs.includes('extendEndsAt'),'GUI extend uses the from-now target');
 // Copilot: new records carry the loaded account id, not a hard-coded one.
 const common=require('../src/common.cjs');
 const fake={account_id:'cafe-xyz',games:[],copies:[],tables:[],groups:[],reservations:[],holds:[],sessions:[],waitlist:[],incidents:[],notifications:[]};
 assert.equal(common.create({virtual_now:'2026-11-15T09:00:00-08:00'},fake,'holds','hold',{status:'active'}).account_id,'cafe-xyz');
 // Copilot: a caller-supplied organiser must be the group organiser.
 const o=fixture();
 assert.throws(()=>o.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',group_size:4,organiser_person_id:'person-stranger'}),/group organiser/);
 assert.throws(()=>o.call('meepletable.waitlist.join',{group_size:4,organiser_person_id:'person-stranger'}),/group organiser/);
 assert.throws(()=>o.call('meepletable.incidents.report',{copy_id:'copy-001',description:'Missing tile',organiser_person_id:'person-stranger'}),/group organiser/);
 // Copilot: moving a booking frees the old table; cancelling or ending
 // recomputes from what remains instead of blindly freeing.
 const m=fixture();
 const mid=m.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T09:15:00-08:00',duration_minutes:60,group_size:4}).id;
 assert.equal(m.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-002').status,'reserved');
 m.call('meepletable.reservations.update',{reservation_id:mid,table_id:'table-001'});
 assert.equal(m.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-002').status,'free','old table freed after a move');
 assert.equal(m.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-001').status,'reserved','new table reserved after a move');
 const m2=fixture(data=>{
  data.reservations.push({id:'reservation-soon',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',group_size:4,status:'confirmed',starts_at:'2026-11-15T09:15:00-08:00',ends_at:'2026-11-15T11:15:00-08:00'});
 });
 m2.call('meepletable.reservations.cancel',{reservation_id:'reservation-001'});
 assert.equal(m2.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-001').status,'reserved','cancel does not free a table another booking holds');
 const m3=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T08:00:00-08:00',ends_at:'2026-11-15T09:00:00-08:00',ended_at:null,extensions:0});
  data.reservations.push({id:'reservation-soon',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',group_size:4,status:'confirmed',starts_at:'2026-11-15T09:15:00-08:00',ends_at:'2026-11-15T11:15:00-08:00'});
 });
 m3.call('meepletable.sessions.end',{session_id:'session-001'});
 assert.equal(m3.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-001').status,'reserved','ending does not free a table the next booking holds');
 // Copilot: incidents cannot flag an in-session copy, another group's
 // incident cannot be resolved here, a held copy returns to held.
 const inc=fixture(data=>{data.copies[0].status='in_session';});
 assert.throws(()=>inc.call('meepletable.incidents.report',{copy_id:'copy-001',description:'Missing tile'}),/in session/);
 const inc2=fixture(data=>{
  data.copies[0].status='incident_flagged';
  data.incidents.push({id:'incident-other',copy_id:'copy-001',kind:'damage',description:'Bent cards',status:'open',reported_at:'2026-11-15T08:00:00-08:00',resolved_at:null,organiser_person_id:'person-group-002'});
 });
 assert.throws(()=>inc2.call('meepletable.incidents.resolve',{incident_id:'incident-other'}),/another group/);
 const inc3=fixture();
 inc3.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'});
 const iid=inc3.call('meepletable.incidents.report',{copy_id:'copy-001',description:'Missing tile'}).id;
 inc3.call('meepletable.incidents.resolve',{incident_id:iid});
 assert.equal(inc3.data.copies[0].status,'held','resolved copy with an active hold returns to held');
 // Copilot: events validate the table they name, accept the documented
 // envelope, reserve an offered table, and never double-hold a copy.
 const ev=fixture();
 assert.throws(()=>ev.event({event_id:'x1',at:'2026-11-20T17:45:00-08:00',operation:'meepletable.table.ready',payload:{reservation_id:'reservation-001',table_id:'table-002'}}),/precondition/,'table.ready for the wrong table refused');
 assert.throws(()=>ev.event({event_id:'x2',at:'2026-11-20T17:45:00-08:00',operation:'meepletable.reservation.cancelled_by_other',payload:{reservation_id:'reservation-001',table_id:'table-002'}}),/precondition/,'cancelled_by_other for the wrong table refused');
 ev.event({event_id:'x3',event_type:'meepletable.table.ready',source:'urn:pale:cafe',subject:'reservation-001',time:'2026-11-20T17:45:00-08:00',data:{reservation_id:'reservation-001',table_id:'table-001',ready_at:'2026-11-20T17:45:00-08:00'}});
 assert.ok(ev.data.reservations[0].table_ready_at,'documented event envelope reaches the handler');
 const schema=JSON.parse(fs.readFileSync(path.join(__dirname,'../schemas/events.schema.json'),'utf8'));
 assert.ok(schema.properties.event_type&&schema.properties.data&&schema.properties.time,'event schema accepts the documented envelope');
 const ev2=fixture(data=>{
  data.waitlist.push({id:'waitlist-other',group_id:data.groups[1].id,group_size:4,game_id:'game-001',status:'waiting',joined_at:'2026-11-15T08:30:00-08:00',desired_at:'2026-11-15T09:30:00-08:00',offered_table_id:null,offer_expires_at:null});
 });
 ev2.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'});
 ev2.event({event_id:'r9',at:'2026-11-15T09:10:00-08:00',operation:'meepletable.game.returned',payload:{game_copy_id:'copy-001'}});
 assert.equal(ev2.data.holds.filter(x=>x.copy_id==='copy-001'&&x.status==='active').length,1,'returned copy has exactly one active hold');
 assert.equal(ev2.data.waitlist[0].status,'offered');
 const ev3=fixture();
 const wid3=ev3.call('meepletable.waitlist.join',{group_size:4}).id;
 ev3.event({event_id:'w9',at:'2026-11-15T09:05:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:wid3,table_id:'table-002',offer_expires_at:'2026-11-15T09:35:00-08:00'}});
 assert.equal(ev3.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-002').status,'reserved','an offered table is held for the offer window');
 // Copilot: offer expiry is committed and promotes the next entry;
 // accepting an offer seats the group with a session.
 const w=fixture(data=>{
  data.waitlist.push({id:'waitlist-other',group_id:data.groups[1].id,group_size:4,game_id:'game-001',status:'waiting',joined_at:'2026-11-15T08:30:00-08:00',desired_at:'2026-11-15T09:30:00-08:00',offered_table_id:null,offer_expires_at:null});
 });
 const wid=w.call('meepletable.waitlist.join',{group_size:4,game_id:'game-001'}).id;
 w.event({event_id:'w10',at:'2026-11-15T10:00:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:wid,table_id:'table-001',offer_expires_at:'2026-11-15T10:30:00-08:00'}});
 w.ctx.virtual_now='2026-11-15T10:40:00-08:00';
 w.call('meepletable.waitlist.join',{group_size:3});
 assert.equal(w.data.waitlist.find(x=>x.id===wid).status,'expired','expired offer is committed, not just derived');
 assert.equal(w.data.waitlist.find(x=>x.id==='waitlist-other').status,'offered','next waiting entry is offered instead');
 assert.throws(()=>w.call('meepletable.waitlist.accept',{waitlist_id:wid}),/expired/);
 const w2=fixture();
 const wid2=w2.call('meepletable.waitlist.join',{group_size:4,game_id:'game-001'}).id;
 w2.event({event_id:'w11',at:'2026-11-15T09:05:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:wid2,table_id:'table-002',offer_expires_at:'2026-11-15T09:35:00-08:00'}});
 w2.ctx.virtual_now='2026-11-15T09:10:00-08:00';
 w2.call('meepletable.waitlist.accept',{waitlist_id:wid2});
 assert.equal(w2.data.waitlist[0].status,'seated','accepted offer seats the group');
 assert.equal(w2.data.sessions.filter(x=>x.status==='active').length,1,'seating starts a session');
 assert.equal(w2.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-002').status,'occupied');});

test('re-review 6: active session holds its table, tables filter derives, report own copy',()=>{
 // Chenngzz 1, reviewer steps: check in the 9:30 Nook booking, extend
 // the session to 12:30 at 11:40, then book Nook 12:00-13:00. The
 // booking inside the extension is refused, and so is moving another
 // booking onto Nook then; a booking from the extended end works.
 const f=fixture();
 const morning=f.call('meepletable.reservations.create',{table_id:'table-003',starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:00:00-08:00',group_size:2}).id;
 // The group's other booking is made before it sits down: booking a
 // second table for the same time while seated is refused outright
 // (re-review 8), so this is the booking the reviewer moved.
 const elsewhere=f.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T12:00:00-08:00',ends_at:'2026-11-15T13:00:00-08:00',group_size:2}).id;
 f.ctx.virtual_now='2026-11-15T09:30:00-08:00';
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:morning}).id;
 assert.ok(f.call('meepletable.tables.list',{status:'occupied'}).items.some(t=>t.id==='table-003'),'occupied filter finds the session table');
 assert.ok(!f.call('meepletable.tables.list',{status:'free'}).items.some(t=>t.id==='table-003'),'free filter excludes the session table');
 f.ctx.virtual_now='2026-11-15T11:40:00-08:00';
 f.call('meepletable.sessions.extend',{session_id:sid,new_ends_at:'2026-11-15T12:30:00-08:00'});
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-003',starts_at:'2026-11-15T12:00:00-08:00',ends_at:'2026-11-15T13:00:00-08:00',group_size:2}),/already reserved/,'booking inside the extension is refused');
 assert.throws(()=>f.call('meepletable.reservations.update',{reservation_id:elsewhere,table_id:'table-003'}),/already reserved/,'moving a booking onto the held table is refused');
 f.call('meepletable.reservations.cancel',{reservation_id:elsewhere});
 assert.ok(f.call('meepletable.reservations.create',{table_id:'table-003',starts_at:'2026-11-15T12:30:00-08:00',ends_at:'2026-11-15T13:30:00-08:00',group_size:2}).id,'booking from the extended end works');
 assert.equal(f.data.sessions.filter(s=>s.status==='active'&&s.table_id==='table-003').length,1,'still one active session on Nook');
 // Check-in is refused while another session still holds the table
 // inside its booked time, so the table never carries two active
 // sessions. (Past its booked end the clearing grace truncates at
 // this booking's start and check-in proceeds; see re-review 7.)
 for(const sessionEnd of ['2026-11-15T11:00:00-08:00']){
  const g=fixture(data=>{
   data.reservations[0].status='checked_in';
   data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T09:00:00-08:00',ends_at:sessionEnd,ended_at:null,extensions:0});
   data.reservations.push({id:'reservation-next',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',group_size:4,status:'confirmed',starts_at:'2026-11-15T10:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00'});
  });
  g.ctx.virtual_now='2026-11-15T10:30:00-08:00';
  assert.throws(()=>g.call('meepletable.sessions.check_in',{reservation_id:'reservation-next'}),/still in use/,'check-in onto a held table is refused (session ends '+sessionEnd+')');
  assert.equal(g.data.sessions.filter(s=>s.status==='active').length,1,'no second active session created');
  assert.equal(g.data.reservations.find(r=>r.id==='reservation-next').status,'confirmed','refused check-in leaves the booking confirmed');
 }
 // An overdue session also blocks a booking starting right now, while
 // a later booking is judged against its current end.
 const od=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T09:00:00-08:00',ends_at:'2026-11-15T10:00:00-08:00',ended_at:null,extensions:0});
 });
 od.ctx.virtual_now='2026-11-15T10:20:00-08:00';
 assert.throws(()=>od.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T10:20:00-08:00',duration_minutes:60,group_size:2}),/already reserved/,'immediate booking on an overdue session table is refused');
 assert.ok(od.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T12:00:00-08:00',duration_minutes:60,group_size:2}).id,'later booking past the current end works');
 // Accepting a waitlist offer cannot seat a group at a held table.
 const wl=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T09:00:00-08:00',ends_at:'2026-11-15T11:00:00-08:00',ended_at:null,extensions:0});
  data.waitlist.push({id:'waitlist-001',group_id:data.groups[0].id,group_size:4,game_id:'game-001',status:'offered',joined_at:'2026-11-15T08:30:00-08:00',desired_at:'2026-11-15T09:00:00-08:00',offered_table_id:'table-001',offer_expires_at:'2026-11-15T09:30:00-08:00'});
 });
 assert.throws(()=>wl.call('meepletable.waitlist.accept',{waitlist_id:'waitlist-001'}),/still in use/,'accept onto a held table is refused');
 // Chenngzz 2, reviewer steps: book a free table 40 minutes out, move
 // the clock 25 minutes into its check-in window. The status filter
 // must agree with the status each row returns, both ways.
 const t=fixture();
 t.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T09:40:00-08:00',duration_minutes:60,group_size:4});
 assert.equal(t.data.tables.find(x=>x.id==='table-002').status,'free','stored status is still free before the window');
 t.ctx.virtual_now='2026-11-15T09:25:00-08:00';
 const free=t.call('meepletable.tables.list',{status:'free'}).items;
 assert.ok(free.every(x=>x.status==='free'),'free filter returns only free tables');
 assert.ok(!free.some(x=>x.id==='table-002'),'the window table is not returned as free');
 const reserved=t.call('meepletable.tables.list',{status:'reserved'}).items;
 assert.ok(reserved.every(x=>x.status==='reserved'),'reserved filter returns only reserved tables');
 assert.ok(reserved.some(x=>x.id==='table-002'),'the window table is returned as reserved');
 const offer=fixture();
 const wid=offer.call('meepletable.waitlist.join',{group_size:4}).id;
 offer.event({event_id:'w12',at:'2026-11-15T09:05:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:wid,table_id:'table-002',offer_expires_at:'2026-11-15T09:35:00-08:00'}});
 offer.ctx.virtual_now='2026-11-15T09:50:00-08:00';
 assert.ok(!offer.call('meepletable.tables.list',{status:'reserved'}).items.some(x=>x.id==='table-002'),'expired offer table is not returned as reserved');
 assert.equal(offer.call('meepletable.tables.list',{status:'free'}).items.find(x=>x.id==='table-002').status,'free','expired offer table is returned as free');
 // Chenngzz 3, reviewer steps: two copies, one at your table and one
 // on the shelf. Reporting from the session flags the table copy,
 // never the shelf copy; it is flagged for staff at session end.
 const r=fixture();
 r.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'});
 r.ctx.virtual_now='2026-11-20T17:45:00-08:00';
 const rsid=r.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'}).id;
 assert.equal(r.data.copies.find(x=>x.id==='copy-001').status,'in_session');
 const iid=r.call('meepletable.incidents.report',{copy_id:'copy-001',kind:'missing_pieces',description:'Two blue tiles missing from our box'}).id;
 assert.equal(r.data.incidents.find(i=>i.id===iid).copy_id,'copy-001','the table copy is the one reported');
 assert.equal(r.data.copies.find(x=>x.id==='copy-001').status,'in_session','reported copy stays at the table');
 assert.equal(r.data.copies.find(x=>x.id==='copy-002').status,'available','the shelf copy is untouched');
 r.call('meepletable.sessions.end',{session_id:rsid});
 assert.equal(r.data.copies.find(x=>x.id==='copy-001').status,'incident_flagged','reported copy is flagged for staff at session end');
 assert.equal(r.data.copies.find(x=>x.id==='copy-002').status,'available','shelf copy still untouched after the session');
 r.call('meepletable.incidents.resolve',{incident_id:iid});
 assert.equal(r.data.copies.find(x=>x.id==='copy-001').status,'available','resolved copy returns to the shelf');
 // Another group's in-session copy is still refused.
 const other=fixture(data=>{
  data.copies[1].status='in_session';
  data.reservations.push({id:'reservation-other',group_id:data.groups[1].id,table_id:'table-002',game_id:'game-001',group_size:4,status:'checked_in',starts_at:'2026-11-15T09:00:00-08:00',ends_at:'2026-11-15T11:00:00-08:00'});
  data.holds.push({id:'hold-other',copy_id:'copy-002',game_id:'game-001',reservation_id:'reservation-other',group_id:data.groups[1].id,status:'active',held_at:'2026-11-15T09:00:00-08:00'});
  data.sessions.push({id:'session-other',reservation_id:'reservation-other',group_id:data.groups[1].id,table_id:'table-002',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T09:00:00-08:00',ends_at:'2026-11-15T11:00:00-08:00',ended_at:null,extensions:0});
 });
 assert.throws(()=>other.call('meepletable.incidents.report',{copy_id:'copy-002',description:'Missing tile'}),/in session/,"another group's table copy cannot be reported here");
 // The session row link preselects the table copy in the form.
 const fs=require('node:fs'),path=require('node:path');
 const appJs=fs.readFileSync(path.join(__dirname,'../gui/src/app.js'),'utf8');
 assert.ok(appJs.includes('?report=table'),'session Report a problem link names the table copy');
 assert.ok(appJs.includes('At your table'),'the table copy is labelled in the form');
 assert.ok(appJs.includes("params.get('report') === 'table'"),'arriving from the session row preselects it');});

test('re-review 7: overdue expiry, incident return, closing cap, invalid values',async()=>{
 // Chenngzz 1, reviewer steps: at 9:30 book the table another group
 // is booked on until 10:30 for 12:00; at 12:00 check-in succeeds
 // because the overdue session's hold (end + 30-minute grace) ran
 // out at 11:00 and staff cleared it.
 const f=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.reservations[0].group_id=data.groups[1].id;
  data.reservations[0].starts_at='2026-11-15T08:30:00-08:00';
  data.reservations[0].ends_at='2026-11-15T10:30:00-08:00';
  data.copies[0].status='in_session';
  data.sessions.push({id:'session-other',reservation_id:'reservation-001',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T08:30:00-08:00',ends_at:'2026-11-15T10:30:00-08:00',ended_at:null,extensions:0});
 });
 f.ctx.virtual_now='2026-11-15T09:30:00-08:00';
 const noon=f.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T12:00:00-08:00',duration_minutes:60,group_size:4}).id;
 f.ctx.virtual_now='2026-11-15T10:45:00-08:00';
 assert.equal(f.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-001').status,'occupied','inside the clearing grace the table is still occupied');
 assert.equal(f.call('meepletable.sessions.list',{status:'active'}).items[0].derived_status,'overdue','inside the grace the session reads overdue');
 f.ctx.virtual_now='2026-11-15T12:00:00-08:00';
 assert.notEqual(f.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-001').status,'occupied','past the grace the table is no longer occupied');
 assert.equal(f.call('meepletable.sessions.list',{status:'active'}).items[0].derived_status,'ended','past the grace the session reads ended');
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:noon}).id;
 assert.ok(sid,'check-in at 12:00 succeeds');
 assert.equal(f.data.sessions.find(x=>x.id==='session-other').status,'ended','the overdue session was cleared');
 assert.equal(f.data.reservations.find(r=>r.id==='reservation-001').status,'completed','its booking completed');
 assert.equal(f.data.copies.find(x=>x.id==='copy-001').status,'available','its copy returned to the shelf');
 // A booking starting at once inside the grace is refused, while a
 // later booking inside the grace is accepted and seats at its
 // start, truncating the grace.
 const g=fixture(data=>{
  data.reservations[0].status='checked_in';data.reservations[0].group_id=data.groups[1].id;
  data.sessions.push({id:'session-other',reservation_id:'reservation-001',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T08:00:00-08:00',ends_at:'2026-11-15T10:00:00-08:00',ended_at:null,extensions:0});
 });
 g.ctx.virtual_now='2026-11-15T10:20:00-08:00';
 assert.throws(()=>g.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T10:20:00-08:00',duration_minutes:60,group_size:2}),/already reserved/,'immediate booking inside the grace is refused');
 const soon=g.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T10:25:00-08:00',duration_minutes:60,group_size:2}).id;
 g.ctx.virtual_now='2026-11-15T10:25:00-08:00';
 assert.ok(g.call('meepletable.sessions.check_in',{reservation_id:soon}).id,'the accepted booking seats at its start');
 // Next day the table is free however the session was left.
 const nd=fixture(data=>{
  data.reservations[0].status='checked_in';data.reservations[0].group_id=data.groups[1].id;
  data.sessions.push({id:'session-other',reservation_id:'reservation-001',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T08:00:00-08:00',ends_at:'2026-11-15T10:00:00-08:00',ended_at:null,extensions:0});
 });
 nd.ctx.virtual_now='2026-12-21T19:10:00-08:00';
 assert.equal(nd.call('meepletable.tables.list',{status:'occupied'}).items.length,0,'no table is occupied by a session from last month');
 const evening=nd.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-12-21T19:30:00-08:00',duration_minutes:60,group_size:2}).id;
 nd.ctx.virtual_now='2026-12-21T19:30:00-08:00';
 assert.ok(nd.call('meepletable.sessions.check_in',{reservation_id:evening}).id,'next-day check-in succeeds');
 // The grace is capped at closing: a session ending 22:50 holds
 // the table until 23:00, no longer.
 const late=fixture(data=>{
  data.reservations[0].status='checked_in';data.reservations[0].group_id=data.groups[1].id;
  data.sessions.push({id:'session-other',reservation_id:'reservation-001',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T20:50:00-08:00',ends_at:'2026-11-15T22:50:00-08:00',ended_at:null,extensions:0});
 });
 late.ctx.virtual_now='2026-11-15T22:55:00-08:00';
 assert.equal(late.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-001').status,'occupied','grace runs to closing');
 late.ctx.virtual_now='2026-11-15T23:00:00-08:00';
 assert.notEqual(late.call('meepletable.tables.list',{}).items.find(t=>t.id==='table-001').status,'occupied','closing ends the hold');
 // Chenngzz 2: a reported copy returned by event is flagged for
 // staff, not held for the waitlist or put back on the shelf.
 for(const waiting of [true,false]){
  const r=fixture(data=>{
   if(waiting)data.waitlist.push({id:'waitlist-other',group_id:data.groups[1].id,group_size:4,game_id:'game-001',status:'waiting',joined_at:'2026-11-15T08:30:00-08:00',desired_at:'2026-11-15T09:30:00-08:00',offered_table_id:null,offer_expires_at:null});
  });
  r.call('meepletable.games.hold',{copy_id:'copy-001',reservation_id:'reservation-001'});
  r.ctx.virtual_now='2026-11-20T17:45:00-08:00';
  r.call('meepletable.sessions.check_in',{reservation_id:'reservation-001'});
  r.call('meepletable.incidents.report',{copy_id:'copy-001',kind:'missing_pieces',description:'Two blue tiles missing from our box'});
  r.event({event_id:'ret1',at:'2026-11-20T19:00:00-08:00',operation:'meepletable.game.returned',payload:{game_copy_id:'copy-001'}});
  assert.equal(r.data.copies.find(x=>x.id==='copy-001').status,'incident_flagged','returned copy with an open incident is flagged (waiting='+waiting+')');
  assert.equal(r.data.holds.filter(h=>h.copy_id==='copy-001'&&h.status==='active').length,0,'no hold keeps the flagged copy in use');
  if(waiting)assert.equal(r.data.waitlist[0].status,'waiting','the waiting group is not offered a flagged copy');
 }
 // Chenngzz 3: sessions stay inside opening hours.
 const e=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T20:00:00-08:00',ends_at:'2026-11-15T23:00:00-08:00',ended_at:null,extensions:0});
 });
 e.ctx.virtual_now='2026-11-15T20:00:00-08:00';
 assert.throws(()=>e.call('meepletable.sessions.extend',{session_id:'session-001'}),/closes at 11:00 PM/,'extending a session ending at closing is refused');
 assert.throws(()=>e.call('meepletable.sessions.extend',{session_id:'session-001',new_ends_at:'2026-11-16T09:00:00-08:00'}),/closes at 11:00 PM/,'extending into the next day is refused');
 assert.equal(e.data.sessions[0].ends_at,'2026-11-15T23:00:00-08:00','the session still ends at closing');
 const e2=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-001',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T20:00:00-08:00',ends_at:'2026-11-15T22:00:00-08:00',ended_at:null,extensions:0});
 });
 e2.ctx.virtual_now='2026-11-15T20:00:00-08:00';
 e2.call('meepletable.sessions.extend',{session_id:'session-001',new_ends_at:'2026-11-16T09:00:00-08:00'});
 assert.equal(e2.data.sessions[0].ends_at,'2026-11-15T23:00:00-08:00','an extension past closing is capped at closing');
 const w=fixture();
 const wid=w.call('meepletable.waitlist.join',{group_size:4}).id;
 w.event({event_id:'w22',at:'2026-11-15T21:30:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:wid,table_id:'table-002',offer_expires_at:'2026-11-15T22:30:00-08:00'}});
 w.ctx.virtual_now='2026-11-15T22:00:00-08:00';
 w.call('meepletable.waitlist.accept',{waitlist_id:wid});
 assert.equal(w.data.sessions[0].ends_at,'2026-11-15T23:00:00-08:00','waitlist seating ends at closing, not midnight');
 // Chenngzz 4: values the café cannot serve are refused.
 const v=fixture();
 assert.throws(()=>v.call('meepletable.waitlist.join',{group_size:50}),/largest table seats 8/,'a group of 50 cannot join the waitlist');
 assert.throws(()=>v.call('meepletable.waitlist.join',{group_size:9}),/largest table seats 8/,'a group of 9 cannot join the waitlist');
 assert.ok(v.call('meepletable.waitlist.join',{group_size:8}).id,'a group of 8 can join');
 assert.throws(()=>v.call('meepletable.incidents.report',{copy_id:'copy-001',kind:'bogus',description:'Something odd'}),/missing_pieces, damage or worn_components/,'a bogus incident kind is refused');
 assert.equal(v.data.incidents.length,0,'no bogus incident was recorded');
 const tools=require('../tools.json');
 assert.deepEqual(tools.find(t=>t.name==='meepletable.incidents.report').inputSchema.properties.kind.enum,['missing_pieces','damage','worn_components'],'kind schema enumerates the three kinds');
 assert.ok(tools.find(t=>t.name==='meepletable.waitlist.join').inputSchema.properties.group_size.description.includes('at most 8'),'waitlist group_size schema names the largest table');
 // GUI helpers agree: another group's session ends past the grace,
 // the signed-in group's own stays overdue (re-review 8), and extend
 // is capped at closing.
 const view=await import('../gui/src/view.js');
 const sess={status:'active',group_id:'group-002',table_id:'table-001',reservation_id:'reservation-001',checked_in_at:'2026-11-15T08:30:00-08:00',ends_at:'2026-11-15T10:30:00-08:00'};
 assert.equal(view.sessionState(sess,'2026-11-15T10:45:00-08:00',[],'group-001'),'overdue');
 assert.equal(view.sessionState(sess,'2026-11-15T11:00:00-08:00',[],'group-001'),'ended');
 assert.equal(view.sessionState({...sess,group_id:'group-001'},'2026-11-15T11:00:00-08:00',[],'group-001'),'overdue','own session stays overdue past the grace');
 assert.equal(view.extendEndsAt('2026-11-15T22:45:00-08:00','2026-11-15T22:00:00-08:00'),'2026-11-16T07:00:00.000Z','GUI extend caps at 23:00 local');
 const fs=require('node:fs'),path=require('node:path');
 const appJs=fs.readFileSync(path.join(__dirname,'../gui/src/app.js'),'utf8');
 assert.ok(appJs.includes('sessionState(s, cafeNow, reservations, OWN_GROUP_ID)'),'the session page derives own overdue the same way the tools do');});

test('re-review 8: own overdue agrees, one group one table, seed tables and hours',async()=>{
 // Chenngzz 1, reviewer steps: check in 12:00-13:00, clock to 13:40.
 // The page shows Overdue and still playing; sessions.list must read
 // overdue (not ended) and the table occupied (not reserved for the
 // next booking), until the owner extends or ends the session.
 const f=fixture();
 const first=f.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T12:00:00-08:00',ends_at:'2026-11-15T13:00:00-08:00',group_size:4}).id;
 const next=f.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T13:30:00-08:00',ends_at:'2026-11-15T14:30:00-08:00',group_size:4}).id;
 f.ctx.virtual_now='2026-11-15T12:00:00-08:00';
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:first}).id;
 f.ctx.virtual_now='2026-11-15T13:40:00-08:00';
 const listed=f.call('meepletable.sessions.list',{status:'overdue'}).items;
 assert.ok(listed.some(x=>x.id===sid&&x.derived_status==='overdue'),'own overdue session is listed as overdue');
 assert.ok(!f.call('meepletable.sessions.list',{status:'ended'}).items.some(x=>x.id===sid),'own overdue session is not listed as ended');
 assert.ok(f.call('meepletable.tables.list',{status:'occupied'}).items.some(t=>t.id==='table-001'),'its table stays occupied');
 assert.ok(!f.call('meepletable.tables.list',{status:'reserved'}).items.some(t=>t.id==='table-001'),'its table is not merely reserved for the next booking');
 assert.throws(()=>f.call('meepletable.sessions.check_in',{reservation_id:next}),/already seated at another table/,'the next booking cannot check in while the group is still seated');
 f.call('meepletable.sessions.end',{session_id:sid});
 assert.ok(f.call('meepletable.sessions.check_in',{reservation_id:next}).id,'after ending, the next booking checks in');
 // Extending the overdue session also works and reads active again.
 const e=fixture();
 const eb=e.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T12:00:00-08:00',ends_at:'2026-11-15T13:00:00-08:00',group_size:4}).id;
 e.ctx.virtual_now='2026-11-15T12:00:00-08:00';
 const esid=e.call('meepletable.sessions.check_in',{reservation_id:eb}).id;
 e.ctx.virtual_now='2026-11-15T13:40:00-08:00';
 e.call('meepletable.sessions.extend',{session_id:esid,new_ends_at:'2026-11-15T14:10:00-08:00'});
 assert.equal(e.call('meepletable.sessions.list',{status:'active'}).items.find(x=>x.id===esid).derived_status,'active','extended own session reads active');
 // Chenngzz 2, reviewer steps: check in the 9:30 booking, then book
 // another table at 10:00 and check it in, then accept a waitlist
 // offer. Every step into a second simultaneous table is refused,
 // and the group cannot join the waitlist while seated either.
 const g=fixture();
 const ga=g.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00',group_size:4}).id;
 const gwid=g.call('meepletable.waitlist.join',{group_size:4}).id;
 g.ctx.virtual_now='2026-11-15T09:30:00-08:00';
 const gsid=g.call('meepletable.sessions.check_in',{reservation_id:ga}).id;
 assert.equal(g.data.waitlist.find(w=>w.id===gwid).status,'left','checking in takes the seated group off the waitlist');
 assert.throws(()=>g.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T10:00:00-08:00',duration_minutes:120,group_size:4}),/one table at a time/,'booking a second table while seated is refused');
 const later=g.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T12:00:00-08:00',duration_minutes:60,group_size:4}).id;
 assert.ok(later,'booking after the session ends is still allowed');
 assert.throws(()=>g.call('meepletable.reservations.update',{reservation_id:later,starts_at:'2026-11-15T10:00:00-08:00'}),/one table at a time/,'moving a booking into the seated time is refused');
 assert.throws(()=>g.call('meepletable.waitlist.join',{group_size:4}),/already seated/,'joining the waitlist while seated is refused');
 g.ctx.virtual_now='2026-11-15T12:00:00-08:00';
 assert.throws(()=>g.call('meepletable.sessions.check_in',{reservation_id:later}),/already seated at another table/,'checking in a second table while still seated (overdue) is refused');
 assert.equal(g.data.sessions.filter(x=>x.status==='active').length,1,'still exactly one active session');
 g.call('meepletable.sessions.end',{session_id:gsid});
 assert.ok(g.call('meepletable.waitlist.join',{group_size:4}).id,'after ending, the group can join the waitlist');
 assert.ok(g.call('meepletable.sessions.check_in',{reservation_id:later}).id,'after ending, the later booking checks in');
 // Accepting an offer while seated is refused, and so is accepting
 // into time the group already has booked at another table.
 const a=fixture(data=>{
  data.reservations[0].status='checked_in';
  data.sessions.push({id:'session-own',reservation_id:'reservation-001',group_id:data.groups[0].id,table_id:'table-001',game_id:'game-001',status:'active',checked_in_at:'2026-11-15T08:30:00-08:00',ends_at:'2026-11-15T10:30:00-08:00',ended_at:null,extensions:0});
  data.waitlist.push({id:'waitlist-own',group_id:data.groups[0].id,group_size:4,game_id:'game-001',status:'offered',joined_at:'2026-11-15T08:30:00-08:00',desired_at:'2026-11-15T09:30:00-08:00',offered_table_id:'table-002',offer_expires_at:'2026-11-15T09:30:00-08:00'});
 });
 assert.throws(()=>a.call('meepletable.waitlist.accept',{waitlist_id:'waitlist-own'}),/already seated/,'accepting a waitlist table while seated is refused');
 assert.equal(a.data.waitlist[0].status,'offered','the refused accept leaves the offer in place');
 assert.equal(a.data.sessions.filter(x=>x.status==='active').length,1,'no second session from the refused accept');
 const b=fixture();
 b.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00',group_size:4});
 const bwid=b.call('meepletable.waitlist.join',{group_size:4}).id;
 b.event({event_id:'w88',at:'2026-11-15T09:05:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:bwid,table_id:'table-002',offer_expires_at:'2026-11-15T09:35:00-08:00'}});
 b.ctx.virtual_now='2026-11-15T09:10:00-08:00';
 assert.throws(()=>b.call('meepletable.waitlist.accept',{waitlist_id:bwid}),/already has a booking at that time/,'accepting into booked time is refused');
 // Two future bookings of the group cannot overlap either, even on
 // different tables.
 const d=fixture();
 d.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-21T18:00:00-08:00',ends_at:'2026-11-21T20:00:00-08:00',group_size:4});
 assert.throws(()=>d.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T19:00:00-08:00',duration_minutes:120,group_size:4}),/already has a booking at that time/,'overlapping own bookings on different tables are refused');
 // Chenngzz 3: the whole seed — no two bookings overlap on one
 // table or for one group in any status, every booking and session
 // sits inside 08:00-23:00, and the five classes cleared last round
 // stay at zero.
 const seed=require('../dataset/seeds/cafe-001.json');
 const overlaps=(rows,key,lo='starts_at',hi='ends_at')=>{
  const by=new Map();
  for(const r of rows){if(!by.has(r[key]))by.set(r[key],[]);by.get(r[key]).push(r);}
  let n=0;
  for(const rs of by.values()){rs.sort((x,y)=>x[lo].localeCompare(y[lo]));let end='';
   for(const r of rs){if(r[lo]<end)n++;if(r[hi]>end)end=r[hi];}}
  return n;};
 assert.equal(overlaps(seed.reservations,'table_id'),0,'no same-table booking overlap in any status');
 assert.equal(overlaps(seed.reservations,'group_id'),0,'no same-group booking overlap in any status');
 const inside=(start,end)=>start.slice(0,10)===end.slice(0,10)&&start.slice(11,16)>='08:00'&&end.slice(11,16)<='23:00'&&start<end;
 assert.ok(seed.reservations.every(r=>inside(r.starts_at,r.ends_at)),'every booking inside 08:00-23:00');
 assert.ok(seed.sessions.every(x=>inside(x.checked_in_at,x.ends_at)),'every session inside 08:00-23:00');
 const resById=new Map(seed.reservations.map(r=>[r.id,r]));
 const sessRows=seed.sessions.map(x=>({...x,table_id:resById.get(x.reservation_id).table_id,group_id:resById.get(x.reservation_id).group_id}));
 assert.equal(overlaps(sessRows,'table_id','checked_in_at'),0,'no same-table session overlap');
 assert.equal(overlaps(sessRows,'group_id','checked_in_at'),0,'no same-group session overlap');
 const waiting=seed.waitlist.filter(w=>['waiting','offered'].includes(w.status));
 assert.equal(new Set(waiting.map(w=>w.group_id)).size,waiting.length,'no group waits twice');
 const seated=new Set(seed.reservations.filter(r=>r.status==='checked_in').map(r=>r.group_id));
 assert.ok(!waiting.some(w=>seated.has(w.group_id)),'no group waits while seated');
 const byRes=new Map();for(const x of seed.sessions){if(!byRes.has(x.reservation_id))byRes.set(x.reservation_id,[]);byRes.get(x.reservation_id).push(x);}
 assert.ok(seed.reservations.filter(r=>r.status==='completed').every(r=>(byRes.get(r.id)||[]).length===1&&byRes.get(r.id)[0].status==='ended'),'every completed booking has its ended session');
 assert.ok([...byRes.values()].every(v=>v.length===1),'no booking has two sessions');});

test('re-review 9: own session ends at closing, seed acquired_at precedes first use',async()=>{
 // Chenngzz 1, reviewer steps: check in the 9:30 booking, do not end
 // it, move the clock to 9:00 the next day. Same-day it still reads
 // overdue with its table occupied (re-review 8); after the 11:00 PM
 // closing it reads ended everywhere, the table and copy are free,
 // a new booking that day checks in, and table.ready for another
 // group's later booking on the table is not refused.
 const f=fixture();
 const booking=f.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00',group_size:4,game_id:'game-003'}).id;
 f.ctx.virtual_now='2026-11-15T09:30:00-08:00';
 const sid=f.call('meepletable.sessions.check_in',{reservation_id:booking}).id;
 f.ctx.virtual_now='2026-11-15T13:40:00-08:00';
 assert.ok(f.call('meepletable.sessions.list',{status:'overdue'}).items.some(x=>x.id===sid),'same day the own session still reads overdue');
 assert.ok(f.call('meepletable.tables.list',{status:'occupied'}).items.some(t=>t.id==='table-001'),'same day its table stays occupied');
 f.ctx.virtual_now='2026-11-16T09:00:00-08:00';
 assert.ok(!f.call('meepletable.sessions.list',{status:'overdue'}).items.some(x=>x.id===sid),'next day it no longer reads overdue');
 const ended=f.call('meepletable.sessions.list',{status:'ended'}).items.find(x=>x.id===sid);
 assert.ok(ended&&ended.derived_status==='ended','next day it reads ended');
 assert.ok(!f.call('meepletable.tables.list',{status:'occupied'}).items.some(t=>t.id==='table-001'),'next day its table is not occupied');
 assert.equal(f.call('meepletable.reservations.list',{}).items.find(r=>r.id===booking).derived_status,'completed','its booking reads completed');
 assert.ok(!f.call('meepletable.games.get',{game_id:'game-003'}).item.copies.some(c=>c.status==='in_session'),'its game copy is no longer in session');
 assert.equal(f.call('meepletable.games.list',{query:'Azul'}).items[0].copies_available,1,'the copy counts as available again');
 const view=await import('../gui/src/view.js');
 const sess={status:'active',group_id:'group-001',table_id:'table-001',reservation_id:booking,checked_in_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00'};
 assert.equal(view.sessionState(sess,'2026-11-15T22:59:00-08:00',[],'group-001'),'overdue','the page keeps it overdue until closing');
 assert.equal(view.sessionState(sess,'2026-11-15T23:00:00-08:00',[],'group-001'),'ended','the page ends it at closing');
 assert.equal(view.sessionState(sess,'2026-11-16T09:00:00-08:00',[],'group-001'),'ended','the page agrees the next day');
 const next=f.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-16T09:30:00-08:00',ends_at:'2026-11-16T11:30:00-08:00',group_size:4}).id;
 assert.equal(f.data.sessions.find(x=>x.id===sid).status,'ended','the next write commits the ending');
 assert.equal(f.data.sessions.find(x=>x.id===sid).ended_at,'2026-11-15T23:00:00-08:00','it ended at closing');
 assert.equal(f.data.reservations.find(r=>r.id===booking).status,'completed','its booking completed');
 assert.ok(f.data.copies.filter(c=>c.game_id==='game-003').every(c=>c.status==='available'),'its copy returned to the shelf');
 f.ctx.virtual_now='2026-11-16T09:30:00-08:00';
 assert.ok(f.call('meepletable.sessions.check_in',{reservation_id:next}).id,'a new booking that day checks in');
 // table.ready for another group's later booking on the same table.
 const g=fixture(data=>{
  data.reservations.push({id:'reservation-other',group_id:data.groups[1].id,table_id:'table-001',game_id:'game-001',group_size:4,status:'confirmed',starts_at:'2026-11-21T12:30:00-08:00',ends_at:'2026-11-21T13:30:00-08:00',table_ready_at:null});
 });
 const gbooking=g.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00',group_size:4,game_id:'game-003'}).id;
 g.ctx.virtual_now='2026-11-15T09:30:00-08:00';
 const gsid=g.call('meepletable.sessions.check_in',{reservation_id:gbooking}).id;
 g.event({event_id:'ready-other',at:'2026-11-21T12:20:00-08:00',operation:'meepletable.table.ready',payload:{reservation_id:'reservation-other',table_id:'table-001'}});
 assert.ok(g.data.reservations.find(r=>r.id==='reservation-other').table_ready_at,'table.ready for the later booking is not refused');
 assert.equal(g.data.sessions.find(x=>x.id===gsid).status,'ended','the own session was cleared at closing');
 // Chenngzz 2: no record uses a game before the café acquired it.
 const seed=require('../dataset/seeds/cafe-001.json');
 const acquired=new Map(seed.games.map(x=>[x.id,x.acquired_at]));
 const resById=new Map(seed.reservations.map(r=>[r.id,r]));
 const copyById=new Map(seed.copies.map(c=>[c.id,c]));
 assert.equal(seed.reservations.filter(r=>r.starts_at<=acquired.get(r.game_id)).length,0,'no booking before acquisition');
 assert.equal(seed.sessions.filter(x=>x.checked_in_at<=acquired.get(resById.get(x.reservation_id).game_id)).length,0,'no session before acquisition');
 assert.equal(seed.incidents.filter(i=>i.reported_at<=acquired.get(copyById.get(i.copy_id).game_id)).length,0,'no incident before acquisition');
 assert.equal(seed.waitlist.filter(w=>w.joined_at<=acquired.get(w.game_id)).length,0,'no waiting entry before acquisition');
 const gmap=new Map(seed.games.map(x=>[x.id,x]));
 assert.ok(seed.reservations.every(r=>gmap.get(r.game_id).min_players<=r.group_size&&r.group_size<=gmap.get(r.game_id).max_players),'every booking game still fits its party');
 assert.ok(seed.waitlist.every(w=>gmap.get(w.game_id).min_players<=w.group_size&&w.group_size<=gmap.get(w.game_id).max_players),'every waiting game still fits its party');});

test('re-review 10: hold ends with own session at closing, release is idempotent',()=>{
 // Chenngzz Dec 25: check in the 9:30 booking (a hold is made with
 // it), do not end it, move the clock to 9:00 the next day. The hold
 // must no longer read active, the game page must offer Hold a copy
 // (holds.list status:active backs that button), and releasing the
 // already-released hold must not fail.
 const f=fixture();
 const booking=f.call('meepletable.reservations.create',{table_id:'table-001',starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T11:30:00-08:00',group_size:4,game_id:'game-003'}).id;
 f.ctx.virtual_now='2026-11-15T09:30:00-08:00';
 f.call('meepletable.sessions.check_in',{reservation_id:booking});
 const hid=f.call('meepletable.holds.list',{status:'active'}).items.find(h=>h.reservation_id===booking).id;
 f.ctx.virtual_now='2026-11-15T22:59:00-08:00';
 const before=f.call('meepletable.holds.list',{status:'active'}).items.find(h=>h.id===hid);
 assert.ok(before&&before.copy_status==='in_session','before closing the hold is active on the table');
 f.ctx.virtual_now='2026-11-16T09:00:00-08:00';
 assert.ok(!f.call('meepletable.holds.list',{status:'active'}).items.some(h=>h.id===hid),'next day holds.list active excludes the ended session hold');
 const after=f.call('meepletable.holds.list',{}).items.find(h=>h.id===hid);
 assert.equal(after.status,'released','next day the hold reads released');
 assert.equal(after.derived_status,'released','its derived status agrees');
 assert.equal(after.copy_status,'available','its copy is back on the shelf');
 assert.ok(f.call('meepletable.holds.list',{status:'released'}).items.some(h=>h.id===hid),'the released filter finds it');
 const released=f.call('meepletable.games.release_hold',{hold_id:hid});
 assert.equal(released.item.status,'released','releasing an already-released hold succeeds');
 assert.equal(f.data.holds.find(h=>h.id===hid).status,'released','the release is committed');
 assert.equal(f.call('meepletable.games.release_hold',{hold_id:hid}).item.status,'released','releasing it again still succeeds');
 assert.throws(()=>f.call('meepletable.games.release_hold',{hold_id:'hold-nope'}),/does not exist/,'an unknown hold still fails');
 const reheld=f.call('meepletable.games.hold',{game_id:'game-003'}).id;
 assert.ok(reheld&&reheld!==hid,'Hold a copy works again the next day');});

test('re-review 11: same action twice at the same café time',()=>{
 // Chenngzz Dec 26: with the clock still, Hold a copy / Release hold
 // twice failed the second release with duplicate_records — the two
 // hold records were identical except for their id. Same for
 // book/cancel twice and the same incident report twice. Records a
 // write creates now keep that write's request id, so each repeat is
 // a distinct record and duplicate_records: "reject" stays in force.
 // The clock never moves in this test; every write carries its own
 // request id, as the runtime and the page supply.
 const f=fixture();let n=0;
 const call=(name,args={})=>f.call(name,{...args,request_id:'repeat-'+(++n)});
 const holds=[];
 for(let i=0;i<2;i++){
  const hid=call('meepletable.games.hold',{game_id:'game-003'}).id;
  assert.equal(call('meepletable.games.release_hold',{hold_id:hid}).item.status,'released','release '+(i+1)+' works');
  holds.push(f.data.holds.find(h=>h.id===hid));
 }
 assert.ok(holds[0].request_id&&holds[1].request_id&&holds[0].request_id!==holds[1].request_id,'each hold keeps its own request id');
 const bookings=[];
 for(let i=0;i<2;i++){
  const rid=call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',ends_at:'2026-11-21T20:00:00-08:00',group_size:5}).id;
  assert.equal(call('meepletable.reservations.cancel',{reservation_id:rid}).item.status,'cancelled','cancel '+(i+1)+' works');
  bookings.push(f.data.reservations.find(r=>r.id===rid));
 }
 assert.notEqual(bookings[0].request_id,bookings[1].request_id,'each booking keeps its own request id');
 const incidents=[];
 for(let i=0;i<2;i++)
  incidents.push(call('meepletable.incidents.report',{copy_id:'copy-001',kind:'missing_pieces',description:'One tile missing'}).id);
 assert.equal(f.data.incidents.filter(x=>x.status==='open').length,2,'the repeated incident report is accepted');
 for(const iid of incidents)call('meepletable.incidents.resolve',{incident_id:iid});
 assert.equal(f.data.copies.find(x=>x.id==='copy-001').status,'available','both reports resolve');
 // Audit of the other same-clock repeat paths: waitlist join/leave,
 // and book/check-in/end, each twice with identical details.
 for(let i=0;i<2;i++){
  const wid=call('meepletable.waitlist.join',{group_size:4,game_id:'game-001'}).id;
  assert.equal(call('meepletable.waitlist.leave',{waitlist_id:wid}).item.status,'left','waitlist leave '+(i+1)+' works');
 }
 for(let i=0;i<2;i++){
  const rid=call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T09:00:00-08:00',ends_at:'2026-11-15T11:00:00-08:00',group_size:5,game_id:'game-001'}).id;
  const sid=call('meepletable.sessions.check_in',{reservation_id:rid}).id;
  assert.equal(call('meepletable.sessions.end',{session_id:sid}).item.status,'ended','session end '+(i+1)+' works');
 }
 // No two records in the whole bundle share a body (id excluded) —
 // the exact check duplicate_records: "reject" applies on write.
 const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
 const bodies=plugin.records(f.data).map(r=>JSON.stringify(canon(Object.fromEntries(Object.entries(r).filter(([k])=>k!=='id')))));
 assert.equal(new Set(bodies).size,bodies.length,'no duplicate record bodies after every repeat');
 // A caller that supplies no request id still gets distinct records.
 const g=fixture();
 for(let i=0;i<2;i++){
  const hid=g.call('meepletable.games.hold',{game_id:'game-003'}).id;
  g.call('meepletable.games.release_hold',{hold_id:hid});
 }
 assert.equal(new Set(g.data.holds.map(h=>h.request_id)).size,2,'request ids are minted when none is supplied');});


// Re-review 12 (Chenngzz Dec 27): the page steps run the real controller
// (see page.cjs) against this in-memory host, which refuses arguments
// outside inputSchema and stale versions, and answers a repeated request id
// with its first result, as the runtime does. net.lose loses the next
// writes: 'request' before the host sees one, 'answer' after it was done.
// net.down loses everything, net.gate makes reads wait for a promise.
const {openPage}=require('./page.cjs');
function host(mutator){
 const f=fixture(mutator),tools=require('../tools.json'),receipts=new Map(),net={lose:[],down:false,gate:null};let revision=0,n=0;
 const is=(v,s)=>s.anyOf?s.anyOf.some(x=>is(v,x)):s.type==='null'?v===null:s.type==='integer'?Number.isInteger(v):s.type==='object'?v!==null&&typeof v==='object':typeof v===s.type;
 const run=(name,args)=>{
  const tool=tools.find(t=>t.name===name),{properties,required=[]}=tool.inputSchema,version=()=>({epoch:1,revision});
  if(required.some(k=>!(k in args))||Object.entries(args).some(([k,v])=>!properties[k]||!is(v,properties[k])))return {status:'invalid_arguments',message:'Arguments do not match inputSchema',version:version()};
  const id=args.request_id,print=JSON.stringify([name,args]);
  if(receipts.has(id)){const first=receipts.get(id);return first.print===print?{...first.out,duplicate:true}:{status:'idempotency_conflict',message:'The same request_id cannot identify different requests.',version:version()};}
  if(!tool.read_only&&args.expected_version.revision!==revision)return {status:'stale_version',version:version()};
  try{const result=f.call(name,args);if(!tool.read_only)revision++;const out={status:tool.read_only?'ok':'committed',...result,version:version()};if(!tool.read_only)receipts.set(id,{print,out});return out;}
  catch(e){return {status:e.code,message:e.message,version:version()};}};
 const web=async(name,args)=>{
  const read=/\.(list|get)$/.test(name),lost=read?null:net.lose.shift();
  if(net.down||lost==='request')throw new Error('no connection');
  if(read&&net.gate)await net.gate;
  const out=run(name,args);
  if(lost==='answer')throw new Error('connection lost');
  if(lost==='timeout')return {http:400,body:{error:'MCP request timed out: tools/call'}};
  return out;};
 return {f,net,open:hash=>openPage(web,hash),event(e){const out=f.event(e);revision++;return out;},
  mcp(name,args={}){const out=run('meepletable.'+name,/\.(list|get)$/.test(name)?args:{...args,expected_version:{epoch:1,revision},request_id:'mcp-'+(++n)});assert.ok(['ok','committed'].includes(out.status),out.message);return out;},
  booking:id=>f.data.reservations.find(r=>r.id===id)};
}
const formValues=p=>['r-date','r-time','r-size','r-table','r-game'].map(id=>p.get(id).value);

test('re-review 12.1: a booking changes with no game, and its game can be cleared',async()=>{
 const h=host(),p=await h.open('#/mt-reserve-table');
 p.set('r-table','table-002');await p.submit('reserve-form');
 const id=h.f.data.reservations.at(-1).id;assert.equal(h.booking(id).game_id,null);
 await p.press(`[data-change="${id}"]`);p.set('r-time','19:00');await p.submit('reserve-form');
 assert.equal(h.booking(id).starts_at,'2026-11-21T19:00:00-08:00',p.text);
 h.mcp('games.hold',{game_id:'game-001',reservation_id:'reservation-001'});
 await p.press('[id="refresh"]');await p.press('[data-change="reservation-001"]');p.set('r-game','');await p.submit('reserve-form');
 assert.equal(h.booking('reservation-001').game_id,null,'the game is cleared');
 assert.equal(h.f.data.copies[0].status,'available','and its copy is back on the shelf');});

test('re-review 12.2: the address names the game once, when the form opens',async()=>{
 const h=host(),p=await h.open('#/mt-reserve-table?game=azul');
 assert.equal(p.get('r-game').value,'azul');
 p.set('r-date','2026-11-20');p.set('r-table','table-001');p.set('r-game','ticket-to-ride');await p.submit('reserve-form');
 assert.match(p.text,/Table is already reserved/);assert.equal(p.get('r-game').value,'ticket-to-ride','a refusal keeps the chosen game');
 p.set('r-date','2026-11-22');await p.submit('reserve-form');
 assert.equal(h.f.data.reservations.at(-1).game_id,'game-001','the chosen game is booked');
 await p.go('#/mt-reserve-table?game=dixit');await p.press('[data-change="reservation-001"]');p.set('r-time','19:00');await p.submit('reserve-form');
 assert.equal(h.booking('reservation-001').game_id,'game-001','changing only the time keeps the game');
 // Reserve a table opens a new booking, never the one being changed.
 await p.press('[data-change="reservation-001"]');await p.go('#/mt-reserve-table?game=dixit');
 assert.equal(p.get('reserve-submit').textContent,'Reserve table');assert.equal(p.get('r-game').value,'dixit');});

test('re-review 12.3: the change form shows café time for a booking made in UTC',async()=>{
 const h=host(),id=h.mcp('reservations.create',{table_id:'table-002',starts_at:'2026-11-23T18:00:00Z',group_size:4}).id;
 const late=h.mcp('reservations.create',{table_id:'table-002',starts_at:'2026-11-25T04:00:00Z',group_size:1}).id;
 const p=await h.open('#/mt-reserve-table');
 await p.press(`[data-change="${id}"]`);assert.deepEqual(formValues(p),['2026-11-23','10:00','4','table-002','']);
 p.set('r-size','5');await p.submit('reserve-form');
 assert.equal(Date.parse(h.booking(id).starts_at),Date.parse('2026-11-23T18:00:00Z'),'the booking keeps its time');assert.equal(h.booking(id).group_size,5);
 await p.press(`[data-change="${late}"]`);assert.deepEqual(formValues(p),['2026-11-24','20:00','1','table-002',''],'the café date and a party of one are shown too');
 // Lists order by instant: 10:00 AM in UTC comes before 9:00 PM local.
 const early=h.mcp('reservations.create',{table_id:'table-002',starts_at:'2026-11-23T08:30:00-08:00',duration_minutes:60,group_size:4}).id;
 assert.deepEqual(h.mcp('reservations.list').items.map(r=>r.id),['reservation-001',early,id,late]);});

test('re-review 12.4: an open change form follows a booking changed elsewhere',async()=>{
 const h=host(),p=await h.open('#/mt-reserve-table');
 await p.press('[data-change="reservation-001"]');
 h.mcp('reservations.update',{reservation_id:'reservation-001',table_id:'table-002',starts_at:'2026-11-20T15:00:00-08:00'});
 p.set('r-size','3');await p.submit('reserve-form');
 assert.match(p.text,/has been refreshed.*changed elsewhere/);
 assert.deepEqual(formValues(p),['2026-11-20','15:00','4','table-002','ticket-to-ride']);
 await p.submit('reserve-form');
 assert.equal(h.booking('reservation-001').starts_at,'2026-11-20T15:00:00-08:00');assert.equal(h.booking('reservation-001').table_id,'table-002');
 // Someone else's change leaves what the user typed in place.
 await p.press('[data-change="reservation-001"]');h.mcp('games.hold',{game_id:'game-003'});p.set('r-size','3');await p.submit('reserve-form');
 assert.equal(p.get('r-size').value,'3');
 // A booking cancelled elsewhere is not quietly turned into a new one.
 h.mcp('reservations.cancel',{reservation_id:'reservation-001'});await p.submit('reserve-form');
 assert.match(p.text,/can no longer be changed/);assert.equal(h.f.data.reservations.length,1);});

test('re-review 12.5: a copy the group already holds is used to book and check in',async()=>{
 const h=host(),p=await h.open('#/mt-game-detail/azul');
 await p.press('[data-hold]');await p.press('a[href="#/mt-reserve-table?game=azul"]');await p.submit('reserve-form');
 assert.match(p.text,/Azul will be held at the counter/);
 assert.deepEqual(h.f.data.holds.map(x=>[x.copy_id,x.status,x.reservation_id]),[['copy-004','active',h.f.data.reservations.at(-1).id]],'the one hold moves onto the booking');
 const f=fixture();
 const rid=f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T09:30:00-08:00',group_size:4,game_id:'game-003'}).id;
 f.call('meepletable.games.hold',{game_id:'game-003'});
 assert.equal(f.call('meepletable.sessions.check_in',{reservation_id:rid}).item.game_copy_set_aside,true);
 assert.deepEqual(f.data.holds.map(x=>x.reservation_id),[rid]);assert.equal(f.data.copies.find(x=>x.id==='copy-004').status,'in_session');});

test('re-review 12.6: waitlist offers can be accepted, go in turn and end cleanly',async()=>{
 const own='group-001',other='group-002';
 const wait=(id,group_id,joined_at,more={})=>({id,group_id,group_size:4,game_id:null,status:'waiting',joined_at,desired_at:joined_at,offered_table_id:null,offer_expires_at:null,...more});
 const cancel=(f,event_id,reservation_id,at='2026-11-15T09:05:00-08:00')=>f.event({event_id,at,operation:'meepletable.reservation.cancelled_by_other',payload:{reservation_id}});
 const offers=f=>f.data.waitlist.filter(w=>w.status==='offered').map(w=>w.id);
 // The cancelled booking is for later and its table is still occupied:
 // nobody is offered it. A free table goes to whoever joined first (by
 // instant), leaving out a group booked elsewhere for that time.
 const seed=busy=>fixture(d=>{
  d.groups.push({id:'group-003',name:'Third',organiser_person_id:'person-group-003'});
  d.reservations.push({id:'reservation-later',group_id:'group-003',table_id:'table-002',game_id:null,group_size:4,status:'confirmed',starts_at:'2026-11-15T10:45:00-08:00',ends_at:'2026-11-15T12:45:00-08:00'},
   {id:'reservation-soon',group_id:'group-003',table_id:'table-001',game_id:null,group_size:4,status:'confirmed',starts_at:'2026-11-15T09:30:00-08:00',ends_at:'2026-11-15T10:30:00-08:00'});
  if(busy){d.reservations.push({id:'reservation-now',group_id:'group-003',table_id:'table-002',game_id:null,group_size:4,status:'checked_in',starts_at:'2026-11-15T08:00:00-08:00',ends_at:'2026-11-15T10:00:00-08:00'});
   d.sessions.push({id:'session-now',reservation_id:'reservation-now',status:'active',checked_in_at:'2026-11-15T08:00:00-08:00',ends_at:'2026-11-15T10:00:00-08:00'});}
  d.waitlist.push(wait('waitlist-late',own,'2026-11-15T08:40:00-08:00'),wait('waitlist-first',other,'2026-11-15T16:30:00Z'),wait('waitlist-booked','group-003','2026-11-15T08:00:00-08:00'));});
 const taken=seed(true);cancel(taken,'c61','reservation-later');
 assert.deepEqual(offers(taken),[],'an occupied table is not offered');
 const open=seed(false);cancel(open,'c62','reservation-later');
 assert.deepEqual(offers(open),['waitlist-first'],'the first to join is offered the free table');
 // Nor is the table of an offer that ran out, once it is in use.
 open.ctx.virtual_now='2026-11-15T09:40:00-08:00';
 open.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-15T10:00:00-08:00',duration_minutes:60,group_size:4});
 open.call('meepletable.waitlist.leave',{waitlist_id:'waitlist-late'});
 assert.deepEqual(offers(open),[]);
 assert.throws(()=>open.event({event_id:'o1',at:'2026-11-15T09:45:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:'waitlist-booked'}}),/does not name a table/,'an offer without a table is refused');
 // A returned game: no Accept table, and leaving gives the copy back.
 const returned=async()=>{
  const h=host(d=>{d.copies[3].status='in_session';});h.mcp('waitlist.join',{group_size:4,game_id:'game-003'});
  h.event({event_id:'g1',at:'2026-11-15T09:05:00-08:00',operation:'meepletable.game.returned',payload:{game_copy_id:'copy-004'}});
  return {h,p:await h.open('#/mt-waitlist'),copy:()=>h.f.data.copies[3].status};};
 const a=await returned();
 assert.equal(a.p.find('[data-accept]').length,0);assert.match(a.p.text,/A copy of Azul is held for your group until/);assert.equal(a.copy(),'held');
 await a.p.confirm('[data-leave]');assert.equal(a.copy(),'available','the copy is back on the shelf');
 const b=await returned();await b.p.press('a[href="#/mt-reserve-table?game=azul"]');await b.p.submit('reserve-form');
 assert.equal(b.h.f.data.holds[0].reservation_id,b.h.f.data.reservations.at(-1).id,'the offered copy goes on the booking');
 assert.equal(b.h.f.data.waitlist[0].status,'waiting','and the group keeps its place for a table');
 // Run out, the copy is held for the next group waiting for that game.
 const next=await returned();next.h.f.ctx.virtual_now='2026-11-15T09:40:00-08:00';
 const n=fixture(d=>{Object.assign(d,next.h.f.data);d.waitlist.push(wait('waitlist-next',other,'2026-11-15T09:10:00-08:00',{game_id:'game-003'}));});
 n.ctx.virtual_now='2026-11-15T09:40:00-08:00';n.call('meepletable.waitlist.join',{group_size:4});
 assert.deepEqual(offers(n),['waitlist-next']);assert.deepEqual(n.data.holds.filter(x=>x.status==='active').map(x=>[x.copy_id,x.group_id]),[['copy-004',other]]);
 // An offer that ran out is neither listed as waiting nor left, and the
 // group's own separate hold survives it.
 const h=host();const wid=h.mcp('waitlist.join',{group_size:4}).id;h.mcp('games.hold',{game_id:'game-003'});
 h.event({event_id:'o2',at:'2026-11-15T09:05:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:wid,table_id:'table-002'}});
 h.f.ctx.virtual_now='2026-11-15T09:40:00-08:00';
 const p=await h.open('#/mt-waitlist');
 assert.match(p.text,/Currently waiting \(0\)/);assert.equal(p.find('[data-leave]').length,0);
 assert.equal(h.mcp('waitlist.list',{status:'expired'}).items.length,1);assert.equal(h.mcp('waitlist.list',{status:'offered'}).items.length,0);
 await p.submit('waitlist-form');assert.match(p.text,/You are on the waitlist/);
 assert.equal(h.f.data.holds[0].status,'active','the separate Azul hold is kept');});

test('re-review 12.7: the problem report keeps its text until it is sent',async()=>{
 const h=host(),p=await h.open('#/mt-game-detail/ticket-to-ride');
 const report=()=>['incident-copy','incident-kind','incident-note'].map(id=>p.get(id).value);
 p.set('incident-copy','1');p.set('incident-kind','damage');p.set('incident-note','Corner <torn> & bent');
 await p.press('[data-hold]');assert.deepEqual(report(),['1','damage','Corner <torn> & bent'],'another action keeps it');
 h.mcp('games.hold',{game_id:'game-003'});await p.submit('incident-form');
 assert.match(p.text,/has been refreshed/);assert.deepEqual(report(),['1','damage','Corner <torn> & bent'],'so does a refusal');
 await p.submit('incident-form');assert.match(p.text,/incident was recorded/);
 assert.equal(h.f.data.incidents[0].copy_id,'copy-002');assert.equal(p.get('incident-note').value,'','a sent report is cleared');
 p.set('incident-note','Only for this game');await p.go('#/mt-game-detail/dixit');assert.equal(p.get('incident-note').value,'','and it never moves to another game');
 // The waitlist form keeps its choices through a redraw too.
 await p.go('#/mt-waitlist');p.set('w-size','6');p.set('w-game','dixit');await p.press('[id="refresh"]');
 assert.deepEqual([p.get('w-size').value,p.get('w-game').value],['6','dixit']);});

test('re-review 12.8: a new table or time clears the table-ready mark',()=>{
 const ready=()=>{const f=fixture();f.event({event_id:'t12',at:'2026-11-20T17:45:00-08:00',operation:'meepletable.table.ready',payload:{reservation_id:'reservation-001'}});return f;};
 const change=(f,args)=>f.call('meepletable.reservations.update',{reservation_id:'reservation-001',...args}).item.table_ready_at;
 const f=ready();
 assert.ok(change(f,{group_size:3}),'the party size alone keeps the mark');
 assert.ok(change(f,{starts_at:'2026-11-21T02:00:00Z',duration_minutes:60}),'so does the same start');
 assert.equal(change(f,{starts_at:'2026-11-27T18:00:00-08:00',table_id:'table-002'}),null);
 assert.ok(f.call('meepletable.tables.list').items.every(t=>t.status==='free'),'neither table is reserved a week early');
 assert.equal(change(ready(),{table_id:'table-002'}),null,'a new table clears it');
 assert.equal(change(ready(),{starts_at:'2026-11-20T19:00:00-08:00'}),null,'a new time clears it');});

// Re-review 13 (Chenngzz Dec 28). The stand-in page checks what the page
// does and asks for (state, disabled, focus, scroll target); wrapping and
// what is really in view are only checked as rules in the style sheet.
const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'../gui/style.css'),'utf8');
const enabled=p=>p.find('button').filter(b=>!b.disabled);
const booked=(id,table_id,day,hour,more={})=>({id,group_id:'group-001',table_id,game_id:null,group_size:4,status:'confirmed',starts_at:`2026-11-${day}T${hour}:00:00-08:00`,ends_at:`2026-11-${day}T${hour+2}:00:00-08:00`,...more});
const playing=d=>{d.reservations.push(booked('reservation-now','table-002',15,10,{status:'checked_in',starts_at:'2026-11-15T08:30:00-08:00',ends_at:'2026-11-15T10:30:00-08:00'}));
 d.sessions.push({id:'session-now',reservation_id:'reservation-now',group_id:'group-001',table_id:'table-002',status:'active',checked_in_at:'2026-11-15T08:30:00-08:00',ends_at:'2026-11-15T10:30:00-08:00'});};
const manyGames=d=>{for(let i=10;i<70;i++)d.games.push({...d.games[0],id:'game-0'+i,title:'Extra '+i});};

test('re-review 13.1: buttons stay disabled until the write, the reload and the redraw are done',async()=>{
 const slow=async(h,p,press)=>{let open;h.net.gate=new Promise(r=>{open=r;});
  await press();await p.pump();
  assert.equal(enabled(p).length,0,'nothing can be pressed while the page reloads');
  h.net.gate=null;open();await p.pump();
  assert.equal(enabled(p).length,0,'nor right after the redraw, for the second click of a double click');
  await p.wait(600);assert.ok(enabled(p).length>=3,'then the buttons work again');};
 const a=host(),lib=await a.open('#/mt-game-library');
 await slow(a,lib,()=>lib.click('[data-hold="ticket-to-ride"]'));
 assert.equal(a.f.data.holds.length,1,'one copy is held');assert.match(lib.text,/Ticket to Ride is held for your group/);
 const b=host(d=>{d.reservations.push(booked('reservation-002','table-002',22,18));}),res=await b.open('#/mt-reserve-table');
 await res.press('[data-cancel="reservation-001"]');
 await slow(b,res,()=>res.click('[id="ask-yes"]'));
 assert.match(res.text,/Booking cancelled/);assert.doesNotMatch(res.text,/Only a confirmed reservation/);assert.equal(b.booking('reservation-002').status,'confirmed');
 const c=host(playing),ses=await c.open('#/mt-session');
 await slow(c,ses,()=>ses.click('[data-extend]'));
 assert.match(ses.text,/now booked until Sun, Nov 15, 11:00 AM/);assert.equal(c.f.data.sessions[0].extensions,1);
 // Forms too, however fast the answer: a second submit is dropped.
 const d=host(),form=await d.open('#/mt-reserve-table');
 form.submitNow('reserve-form');await form.pump();form.submitNow('reserve-form');await form.settle();
 assert.equal(d.f.data.reservations.length,2);assert.match(form.text,/Reserved Window Table/);
 // A page opened while the action still runs has no live buttons either.
 let open;a.net.gate=new Promise(r=>{open=r;});lib.click('[data-release-hold]');await lib.pump();lib.click('a[data-nav="mt-waitlist"]');
 a.net.gate=null;open();await lib.pump();assert.match(lib.text,/Join the waitlist/);assert.equal(enabled(lib).length,0);await lib.settle();assert.ok(enabled(lib).length>1);});

test('re-review 13.2: Cancel, End session and Leave ask first, and nothing moves under the pointer',async()=>{
 const h=host(d=>{d.reservations.push(booked('reservation-000','table-002',19,18),booked('reservation-002','table-002',22,18));}),p=await h.open('#/mt-reserve-table');
 const rows=()=>p.find('[data-focus]').map(x=>x.attrs['data-focus']).filter(x=>x.startsWith('cancel-'));
 const statuses=()=>h.f.data.reservations.map(r=>r.status);const before=rows();
 p.click('[data-cancel="reservation-000"]');await p.pump();
 assert.match(p.text,/Cancel this booking\? ?Long Table for 4, Thu, Nov 19, 6:00 PM to 8:00 PM\. .*cannot be undone/);
 assert.throws(()=>p.click('[data-cancel="reservation-000"]'),/Cannot press/,'the page behind the question is out of reach');
 assert.throws(()=>p.click('[id="ask-yes"]'),/Cannot press/,'and a double click cannot confirm');
 assert.equal(p.focus,'ask-no','Enter keeps the booking');
 await p.settle();await p.press('[id="ask-no"]');assert.deepEqual(statuses(),['confirmed','confirmed','confirmed']);assert.equal(p.focus,'data-focus=cancel-reservation-000');
 await p.press('[data-cancel="reservation-000"]');p.get('ask').close();await p.settle();assert.deepEqual(statuses(),['confirmed','confirmed','confirmed'],'Escape keeps it too');
 // The question opens in the half of the window the press did not come from.
 for(const [top,side] of [[100,'ask-low'],[700,'ask-high']]){p.find('[data-cancel="reservation-000"]')[0].top=top;await p.press('[data-cancel="reservation-000"]');assert.equal(p.get('ask').className,'ask '+side);await p.press('[id="ask-no"]');}
 assert.match(css,/\.ask\{[^}]*max-height:45vh/);assert.match(css,/\.ask-high\{margin:3vh auto auto\}/);assert.match(css,/\.ask-low\{margin:auto auto 3vh\}/);
 await p.confirm('[data-cancel="reservation-000"]');
 assert.deepEqual(statuses(),['confirmed','cancelled','confirmed']);
 assert.deepEqual(rows(),before,'the cancelled booking keeps its place, so no other Cancel moves up');
 assert.equal(p.find('[data-cancel]').length,2);assert.match(p.text,/Upcoming reservations \(2\)/);assert.match(p.text,/Booking cancelled/);
 await p.go('#/mt-waitlist');await p.go('#/mt-reserve-table');assert.equal(rows().length,2,'it is gone when the page is opened again');
 // Leaving the page takes the question away unanswered.
 await p.press('[data-cancel="reservation-001"]');await p.back();assert.equal(p.get('ask').open,false);assert.equal(h.booking('reservation-001').status,'confirmed');
 const s=host(playing),q=await s.open('#/mt-session');
 await q.press('[data-end]');assert.match(q.text,/End your session\?/);assert.equal(s.f.data.sessions[0].status,'active');
 await q.press('[id="ask-no"]');await q.confirm('[data-end]');assert.equal(s.f.data.sessions[0].status,'ended');
 const w=host();w.mcp('waitlist.join',{group_size:4});const l=await w.open('#/mt-waitlist');
 await l.press('[data-leave]');assert.match(l.text,/Leave the waitlist\?/);assert.equal(w.f.data.waitlist[0].status,'waiting');
 await l.press('[id="ask-yes"]');assert.equal(w.f.data.waitlist[0].status,'left');});

test('re-review 13.3: the result message stays in view on a scrolled page',async()=>{
 const h=host(),p=await h.open('#/mt-reserve-table'),message=p.get('status');
 p.window.scrollY=2054;await p.press('[data-checkin="reservation-001"]');
 assert.equal(p.get('status'),message,'the message has one lasting place, so a screen reader hears it change');
 assert.match(p.status,/Check-in opens 30 minutes before/);assert.match(message.className,/error/);
 assert.equal(p.window.scrollY,2054,'and the page stays where the user works');
 assert.match(css,/\.status\{position:sticky;top:0;/);
 assert.equal(p.get('main').children.includes(message),true,'it sticks for the whole length of the page');
 // An action that opens another page brings its message along.
 h.f.ctx.virtual_now='2026-11-20T17:45:00-08:00';await p.press('[id="refresh"]');await p.press('[data-checkin="reservation-001"]');
 assert.equal(p.hash,'#/mt-session');assert.match(p.status,/You're checked in/);
 await p.go('#/mt-waitlist');assert.equal(p.status,'','which is gone on the next page');});

test('re-review 13.4: a page starts at its top, and Back returns to the place left',async()=>{
 const h=host(manyGames),p=await h.open('#/mt-game-library');
 // For a moment the pointer presses nothing there: the second click of a
 // double click on Next would land on whatever moved under it.
 p.window.scrollY=1616;p.click('[id="page-next"]');await p.pump();assert.equal(p.get('page').className,'quiet');await p.wait(600);assert.equal(p.get('page').className,'');assert.match(css,/\.quiet\{pointer-events:none\}/);
 assert.match(p.text,/Page 2 of 3/);assert.equal(p.window.scrollY,'results','the new part of the list is shown from its start');
 p.window.scrollY=416;await p.press('a[href="#/mt-game-detail/extra-40"]');
 assert.match(p.text,/Copies/);assert.equal(p.window.scrollY,0);
 p.window.scrollY=50;await p.back();
 assert.match(p.text,/Page 2 of 3/);assert.equal(p.window.scrollY,416);assert.equal(p.focus,'href=#/mt-game-detail/extra-40','on the link that was followed');
 p.window.scrollY=300;const again=await p.reload();assert.equal(again.window.scrollY,300,'a reload keeps the place');
 again.window.scrollY=900;await again.go('#/mt-reserve-table');assert.equal(again.window.scrollY,0);
 again.window.scrollY=1500;await again.press('[data-change="reservation-001"]');assert.equal(again.window.scrollY,0,'Change opens the form at the top');assert.equal(again.focus,'r-date');});

test('re-review 13.5: no filter of a tab that is not shown',async()=>{
 const h=host(),p=await h.open('#/mt-game-library');
 await p.press('[data-tab="az"]');await p.press('[data-letter="Z"]');assert.match(p.text,/0 games match/);
 await p.press('[data-tab="search"]');assert.match(p.text,/3 games match/);
 p.set('f-query','Azul');await p.settle();assert.match(p.text,/1 game matches/);
 await p.press('[data-tab="category"]');assert.match(p.text,/3 games match/,'the search ends with its tab');
 p.set('f-category','Party');await p.settle();assert.match(p.text,/1 game matches/);
 await p.press('[data-tab="search"]');assert.equal(p.get('f-query').value,'');
 p.set('f-query','Azul');await p.settle();assert.match(p.text,/1 game matches/,'the category ends with its tab');
 await p.press('[data-tab="search"]');assert.match(p.text,/1 game matches/,'pressing the open tab changes nothing');
 // Filters that are always shown stay on.
 p.set('f-players','6');await p.settle();assert.match(p.text,/0 games match/);await p.press('[data-tab="category"]');assert.equal(p.get('f-players').value,'6');assert.match(p.text,/1 game matches/);});

test('re-review 13.6: a retry after a lost answer has one effect, in plain words',async()=>{
 const report=async(...lose)=>{const h=host(),p=await h.open('#/mt-game-detail/ticket-to-ride');p.set('incident-note','A card is missing');h.net.lose=lose;await p.submit('incident-form');return {h,p};};
 // The page repeats the same request by itself, whichever way was lost.
 for(const lose of [['answer'],['request','answer'],['timeout','timeout']]){
  const {h,p}=await report(...lose);assert.match(p.status,/incident was recorded/,lose.join());assert.equal(h.f.data.incidents.length,1,lose.join());}
 // Still nothing: it says what is known, keeps the form, and the user's
 // own retry is the same request again.
 const {h,p}=await report('answer','request','request');
 assert.match(p.status,/did not answer.*may or may not have gone through.*will not be done twice/);assert.doesNotMatch(p.text,/Failed to fetch/);
 assert.equal(p.get('incident-note').value,'A card is missing');assert.equal(h.f.data.incidents.length,1);
 h.mcp('games.hold',{game_id:'game-003'}); // someone else changed the state meanwhile
 await p.submit('incident-form');assert.match(p.status,/incident was recorded/);assert.equal(h.f.data.incidents.length,1,'one report');
 p.set('incident-note','A card is missing');await p.submit('incident-form');assert.equal(h.f.data.incidents.length,2,'a new report after an answer is a new one');
 // Reserve table: the retry confirms the user's own booking.
 const r=host(),f=await r.open('#/mt-reserve-table');r.net.lose=['answer','request','request'];
 f.set('r-game','azul');await f.submit('reserve-form');assert.match(f.status,/did not answer/);assert.equal(r.f.data.reservations.length,2);
 await f.submit('reserve-form');assert.match(f.status,/Reserved Window Table for 4 .*Azul will be held/);assert.equal(r.f.data.reservations.length,2);assert.equal(r.f.data.holds.length,1);
 // Never arrived, and the state moved on: the retry is a first try.
 const n=host(),m=await n.open('#/mt-reserve-table');n.net.lose=['request','request','request'];
 await m.submit('reserve-form');n.mcp('games.hold',{game_id:'game-002'});await m.press('[id="refresh"]');await m.submit('reserve-form');
 assert.match(m.status,/Reserved/);assert.equal(n.f.data.reservations.length,2);
 // Extend: the page already shows the new end; the retry adds nothing.
 const s=host(playing),x=await s.open('#/mt-session');s.net.lose=['answer','request','request'];
 await x.press('[data-extend]');assert.match(x.text,/booked until Sun, Nov 15, 11:00 AM/);
 await x.press('[data-extend]');assert.equal(s.f.data.sessions[0].extensions,1);assert.match(x.status,/now booked until Sun, Nov 15, 11:00 AM/);
 await x.press('[data-extend]');assert.equal(s.f.data.sessions[0].extensions,2,'the next press extends again');
 // A saved change that got no answer is recognised, not called foreign.
 const u=host(),c=await u.open('#/mt-reserve-table');await c.press('[data-change="reservation-001"]');c.set('r-time','16:00');u.net.lose=['answer','request','request'];
 await c.submit('reserve-form');assert.match(c.status,/Your change went through/);assert.equal(c.get('reserve-submit').textContent,'Reserve table');
 // Hold, release, hold again is three actions, not a retry.
 const g=host(),l=await g.open('#/mt-game-library');g.net.lose=['answer','request','request'];
 await l.press('[data-hold="azul"]');await l.press('[data-release-hold="azul"]');await l.press('[data-hold="azul"]');
 assert.deepEqual(g.f.data.holds.map(y=>y.status),['released','active']);
 // No connection at all: the page and what was typed in it stay.
 g.net.down=true;await l.press('[data-release-hold="azul"]');assert.match(l.status,/did not answer/);assert.match(l.text,/3 games match/);
 await l.go('#/mt-waitlist');assert.match(l.text,/could not load.*could not be reached/);
 g.net.down=false;await l.press('[id="refresh"]');assert.match(l.text,/Join the waitlist/);
 const o=host();o.net.down=true;const boot=await o.open('#/mt-game-library');assert.match(boot.text,/could not be reached/);assert.doesNotMatch(boot.text,/fetch/);});

test('re-review 13.7: the keyboard focus stays on the control, or goes where the result is',async()=>{
 const h=host(manyGames),p=await h.open('#/mt-game-library');
 await p.press('[data-hold="ticket-to-ride"]');assert.equal(p.focus,'data-focus=copy-ticket-to-ride');assert.equal(p.find('[data-release-hold]').length,1);
 await p.press('[data-release-hold]');assert.equal(p.focus,'data-focus=copy-ticket-to-ride');
 await p.press('[id="page-next"]');assert.equal(p.focus,'results');await p.press('[id="page-prev"]');assert.equal(p.focus,'results');
 for(const [id,value] of [['f-players','4'],['f-time','60'],['f-sort','az'],['f-category','Party']]){p.set(id,value);await p.settle();assert.equal(p.focus,id);}
 for(const sel of ['[data-complexity="medium"]','[data-tab="az"]','[data-letter="D"]','[data-letter=""]','[data-tab="search"]']){await p.press(sel);assert.equal(p.find(sel)[0],p.app.doc.activeElement,sel);}
 p.set('f-query','Dixit');await p.settle();assert.equal(p.focus,'f-query');
 await p.press('[id="refresh"]');assert.equal(p.focus,'refresh');
 await p.press('a[href="#/mt-game-detail/dixit"]');assert.equal(p.focus,'h1','a new page starts at its title');
 await p.press('[data-hold]');assert.equal(p.focus,'data-focus=copy-dixit');
 p.set('incident-note','Bent card');await p.submit('incident-form');assert.equal(p.focus,'incident-submit');
 await p.press('a[data-nav="mt-reserve-table"]');assert.equal(p.focus,'href=#/mt-reserve-table');
 await p.submit('reserve-form');assert.equal(p.focus,'reserve-submit');
 await p.confirm('[data-cancel="reservation-001"]');assert.equal(p.focus,'data-focus=cancel-reservation-001');
 await p.go('#/mt-waitlist');await p.submit('waitlist-form');assert.equal(p.focus,'status','the form is gone: the message has it');
 // Text typed while an action finishes is kept.
 await p.go('#/mt-game-library');p.set('f-query','');await p.settle();await p.press('[data-complexity=""]');p.set('f-sort','featured');await p.settle();
 let open;h.net.gate=new Promise(r=>{open=r;});p.click('[data-hold="ticket-to-ride"]');await p.pump();
 const q=p.get('f-query');q.focus();q.value='Azu';q.oninput();h.net.gate=null;open();await p.settle();
 assert.equal(p.focus,'f-query');assert.equal(p.get('f-query').value,'Azu');p.get('f-query').onkeydown({key:'Enter'});await p.settle();assert.match(p.text,/1 game matches/);});

test('re-review 13.8: a date with a five-digit year is named in the message',async()=>{
 const h=host(),p=await h.open('#/mt-reserve-table');
 p.set('r-date','12026-11-21');await p.submit('reserve-form');
 assert.match(p.status,/12026-11-21.*is not a date we can book.*four-digit year/);assert.doesNotMatch(p.text,/Invalid time value/);
 assert.equal(p.get('r-date').value,'12026-11-21','what was typed stays');assert.equal(h.f.data.reservations.length,1);
 p.set('r-date','');await p.submit('reserve-form');assert.match(p.status,/choose a date/);
 await p.press('[data-change="reservation-001"]');p.set('r-date','12026-11-21');await p.submit('reserve-form');assert.match(p.status,/12026-11-21/);
 p.set('r-date','2026-11-22');await p.submit('reserve-form');assert.match(p.status,/Reservation updated/);});

test('re-review 13.9: a long word in a problem report wraps, and the text has a limit',async()=>{
 const h=host(),p=await h.open('#/mt-game-detail/ticket-to-ride'),word='x'.repeat(300);
 p.set('incident-note',word);await p.submit('incident-form');
 const note=p.find('li').find(x=>x.textContent.includes(word));assert.ok(note,'the report is shown on the game page');
 assert.equal(note.children.at(-1).tag,'span');
 // The rules that wrap it: the text itself, and the column it is in.
 assert.match(css,/\.table-list li span:last-child[^{]*\{min-width:0;overflow-wrap:anywhere\}/);assert.match(css,/\.detail-grid>div\{min-width:0;/);
 assert.match(css,/body\{[^}]*overflow-wrap:break-word/);
 assert.equal(p.get('incident-note').attrs.maxlength,'1000');
 const f=fixture(),report=description=>f.call('meepletable.incidents.report',{copy_id:'copy-001',description});
 report('y'.repeat(1000));assert.throws(()=>report('y'.repeat(1001)),/at most 1000 characters/);
 assert.throws(()=>f.call('meepletable.reservations.create',{table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',group_size:4,note:'y'.repeat(1001)}),/at most 1000 characters/);
 const limit=(tool,key)=>require('../tools.json').find(t=>t.name==='meepletable.'+tool).inputSchema.properties[key].maxLength;
 assert.deepEqual([limit('incidents.report','description'),limit('incidents.report','note'),limit('reservations.create','note')],[1000,1000,1000]);});

test('re-review 13.10: the waitlist text says what is offered, how to take it and until when',async()=>{
 const h=host();const id=h.mcp('waitlist.join',{group_size:4}).id;const p=await h.open('#/mt-waitlist');
 assert.match(p.text,/is waiting\. We will offer the next table that seats you/);
 h.event({event_id:'o13',at:'2026-11-15T09:05:00-08:00',operation:'meepletable.waitlist.offered',payload:{waitlist_id:id,table_id:'table-002',offer_expires_at:'2026-11-15T09:50:00-08:00'}});
 await p.press('[id="refresh"]');
 assert.match(p.text,/A table is offered to you/);assert.match(p.text,/Long Table is held for you until Sun, Nov 15, 9:50 AM\. Press Accept table below before then/);
 assert.doesNotMatch(p.text,/next table that seats you/);
 await p.press('[data-accept]');assert.equal(p.hash,'#/mt-session');assert.match(p.status,/Table claimed/);});

test('re-review 13.11: a time that cannot be read is refused in every event and tool',()=>{
 const bad=['garbage','later','','2026-11-15','2026-11-15T10:30:00','2026-02-30T18:00:00-08:00','2026-11-15T25:00:00-08:00','12026-11-21T18:00:00-08:00',7];
 const at='2026-11-15T09:05:00-08:00';
 const seed=()=>fixture(d=>{playing(d);d.copies[3].status='held';d.waitlist.push({id:'waitlist-001',group_id:'group-002',group_size:2,game_id:null,status:'waiting',joined_at:at,desired_at:at,offered_table_id:null,offer_expires_at:null});});
 const refused=(run,label)=>{const f=seed(),before=f.data;assert.throws(()=>run(f),e=>['invalid_event','invalid_arguments'].includes(e.code)&&/time/.test(e.message),label);assert.deepEqual(f.data,before,label+' changes nothing');};
 const events=[['meepletable.waitlist.offered',{waitlist_id:'waitlist-001',table_id:'table-001'},'offer_expires_at'],['meepletable.session.ending',{session_id:'session-now'},'ends_at'],['meepletable.table.ready',{reservation_id:'reservation-001'},'ready_at'],
  ['meepletable.game.returned',{game_copy_id:'copy-004'}],['meepletable.reservation.cancelled_by_other',{reservation_id:'reservation-001'}]];
 for(const [operation,payload,key] of events){
  const event=(more={},when=at)=>f=>f.event({event_id:'e13',at:when,operation,payload:{...payload,...more}});
  for(const value of bad){if(key)refused(event({[key]:value}),`${operation} ${key} ${value}`);if(value!=='')refused(event({},value),`${operation} at ${value}`);}
  event(key?{[key]:'2026-11-15T17:45:00Z'}:{})(seed());event()(seed());
 }
 assert.throws(()=>seed().event({event_id:'e14',at,operation:'meepletable.waitlist.offered',payload:{waitlist_id:'waitlist-001',table_id:'table-001',offer_expires_at:at}}),/already have run out/,'an offer nobody could accept');
 const booking={table_id:'table-002',starts_at:'2026-11-21T18:00:00-08:00',group_size:4};
 const tools=[['reservations.create',booking,['starts_at','ends_at']],['reservations.create',{...booking,duration_minutes:60},['ends_at']],
  ['reservations.update',{reservation_id:'reservation-001'},['starts_at','ends_at']],['reservations.update',{reservation_id:'reservation-001',duration_minutes:60},['ends_at']],
  ['sessions.extend',{session_id:'session-now'},['new_ends_at','ends_at']],['waitlist.join',{group_size:4},['desired_at']]];
 for(const [tool,args,keys] of tools)for(const key of keys)for(const value of bad)refused(f=>f.call('meepletable.'+tool,{...args,[key]:value}),`${tool} ${key} ${value}`);
 // No tool takes a time this test does not know, and a month is a real one.
 const schemas=require('../tools.json').map(t=>[t.name.replace('meepletable.',''),t.inputSchema.properties]);
 assert.deepEqual(schemas.flatMap(([n,p])=>Object.keys(p).filter(k=>/_at$/.test(k)).map(k=>n+' '+k)).sort(),[...new Set(tools.flatMap(([n,,keys])=>keys.map(k=>n+' '+k)))].sort());
 for(const [n,p] of schemas)if(p.month)assert.deepEqual(['2026-11','2026-13','2026-00'].map(m=>new RegExp(p.month.pattern).test(m)),[true,false,false],n);});
