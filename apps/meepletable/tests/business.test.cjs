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
 assert.equal(seed.reservations.length,4800);assert.equal(seed.sessions.length,3900);assert.equal(seed.waitlist.length,700);assert.equal(seed.incidents.length,240);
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
 assert.equal(tools.length,19);
 assert.equal(new Set(tools.map(t=>t.description)).size,19,'descriptions are distinct');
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
