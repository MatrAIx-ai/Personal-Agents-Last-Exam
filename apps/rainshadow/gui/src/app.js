// Rainshadow business pages: saved places with their forecasts, alerts, watches, notices and settings, laid out
// as the National Weather Service's forecast site lays out its pages (the one product they follow): a point
// forecast per place with its hourly weather graph and tabular forecast, the watches, warnings and advisories for
// the account's places as products with their text and a zone map. This controller is the App's own: its
// navigation, its addresses, forms and how forecasts, alert threads and watch evaluations are shown. The shared Host
// serves it with the files of gui/www (the page, its stylesheet and its pictures) and forwards only the Agent's
// permitted tools. Every value shown comes from those tools; the page keeps no business data of its own and never
// uses the browser clock for a business decision.
import {mount,el} from '/shared/client.js';

const TOOL={
  search:'rainshadow.places.search',places:'rainshadow.places.list',sources:'rainshadow.sources.list',
  issuances:'rainshadow.forecast.issuances',hourly:'rainshadow.forecast.hourly',daily:'rainshadow.forecast.daily',
  conditions:'rainshadow.conditions.get',alerts:'rainshadow.alerts.list',alert:'rainshadow.alerts.get',
  watches:'rainshadow.watches.list',watch:'rainshadow.watches.get',notices:'rainshadow.notices.list',
  preferences:'rainshadow.preferences.get',save:'rainshadow.places.save',update:'rainshadow.places.update',
  remove:'rainshadow.places.remove',settings:'rainshadow.preferences.update',acknowledge:'rainshadow.alerts.acknowledge',
  create:'rainshadow.watches.create',edit:'rainshadow.watches.update',cancel:'rainshadow.watches.cancel'
};

// ---- presentation: gui/www/style.css (pale.web "style"), the pictures under gui/www/img (pale.web "root") -------

const fmts=new Map();
const formatter=(tz,options)=>{const key=tz+JSON.stringify(options);if(!fmts.has(key))fmts.set(key,new Intl.DateTimeFormat('en-US',{timeZone:tz,...options}));return fmts.get(key);};
// Times are shown in the zone of the place they belong to (or the account's zone), never the browser's.
let clockYear=null; // the year of the App's virtual clock, from the last refresh
const yearOf=iso=>String(iso).slice(0,4);
const when=(iso,tz)=>iso?formatter(tz,{weekday:'short',month:'short',day:'numeric',...(clockYear&&yearOf(iso)!==clockYear?{year:'numeric'}:{}),hour:'numeric',minute:'2-digit'}).format(new Date(iso)):'—';
const hourOf=(iso,tz)=>formatter(tz,{weekday:'short',hour:'numeric'}).format(new Date(iso));
const zoneName=(tz,iso)=>formatter(tz,{timeZoneName:'short'}).formatToParts(iso?new Date(iso):new Date(0)).find(p=>p.type==='timeZoneName')?.value||tz;
const dayOf=date=>formatter('UTC',{weekday:'short',month:'short',day:'numeric',...(clockYear&&yearOf(date)!==clockYear?{year:'numeric'}:{})}).format(new Date(date+'T12:00:00Z'));
const span=(a,b,tz)=>when(a,tz)+' – '+when(b,tz);
function wall(ms,tz){const o={};for(const p of formatter(tz,{hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(ms)))o[p.type]=p.value;return o;}
const offsetAt=(ms,tz)=>{const o=wall(ms,tz);return Date.UTC(+o.year,+o.month-1,+o.day,+o.hour,+o.minute,+o.second)-Math.floor(ms/1000)*1000;};
// A wall time typed for a place ('2026-11-21T10:00') as an ISO time with that place's offset.
function wallToIso(local,tz){
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local||'');if(!m)return '';
  const guess=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);let off=offsetAt(guess,tz);const second=offsetAt(guess-off,tz);if(second!==off)off=second;
  const a=Math.abs(off)/60000;return m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':00'+(off<0?'-':'+')+String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0');
}
const isoToWall=(iso,tz)=>{const o=wall(Date.parse(iso),tz);return o.year+'-'+o.month+'-'+o.day+'T'+o.hour+':'+o.minute;};
const addHours=(local,hours,tz)=>isoToWall(new Date(Date.parse(wallToIso(local,tz))+hours*3600000).toISOString(),tz);
const localHour=(iso,tz)=>Number(formatter(tz,{hour:'numeric',hourCycle:'h23'}).format(new Date(iso)));
// An hour and its weekday, as the weather service writes the end of a hazard on its tile: "4:00 AM Sat".
const shortWhen=(iso,tz)=>{const p=Object.fromEntries(formatter(tz,{hour:'numeric',minute:'2-digit',weekday:'short'}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));return p.hour+':'+p.minute+' '+p.dayPeriod+' '+p.weekday;};
// A product's time line, as a weather service writes it: "300 PM MST Fri Nov 20 2026".
function productTime(iso,tz){
  const p=Object.fromEntries(formatter(tz,{hour:'numeric',minute:'2-digit',hour12:true,timeZoneName:'short',weekday:'short',month:'short',day:'numeric',year:'numeric'}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));
  return p.hour+p.minute+' '+p.dayPeriod+' '+p.timeZoneName+' '+p.weekday+' '+p.month+' '+p.day+' '+p.year;
}

const SKY={clear:['☾','Clear'],mostly_clear:['☼','Mostly clear'],sunny:['☀','Sunny'],partly_cloudy:['⛅','Partly cloudy'],mostly_cloudy:['☁','Mostly cloudy'],cloudy:['☁','Cloudy'],fog:['≋','Fog'],haze:['≋','Haze'],smoke:['≋','Smoke'],drizzle:['☂','Drizzle'],rain:['☂','Rain'],heavy_rain:['☔','Heavy rain'],sleet:['❄','Sleet'],snow:['❄','Snow'],thunderstorm:['⚡','Thunderstorms']};
const sky=value=>SKY[value]||['•',String(value||'—').replace(/_/g,' ')];
const words=value=>String(value||'').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
const num=(value,digits=1)=>value===null||value===undefined?'—':Number(value).toFixed(digits).replace(/\.0$/,'');
const temp=(value,u)=>num(value)+' °'+(u?.temperature||'C');
const SEVERITY=['minor','moderate','severe','extreme'];
const zoneLong=(tz,iso)=>formatter(tz,{timeZoneName:'long'}).formatToParts(iso?new Date(iso):new Date(0)).find(p=>p.type==='timeZoneName')?.value||tz;

// ---- pictures: files under gui/www/img, served by the Host ------------------------------------------------
const IMG='/img/';
const picture=(src,alt,attrs={})=>el('img',{src,alt,decoding:'async',...attrs});
// The sky of an hour or an observation as the icon of a forecast tile; night icons between 18:00 and 06:00.
const SKYCODE={clear:'skc',mostly_clear:'few',sunny:'skc',partly_cloudy:'sct',mostly_cloudy:'bkn',cloudy:'ovc',fog:'fg',haze:'hz',smoke:'fu',drizzle:'ra',rain:'ra',heavy_rain:'hra',sleet:'ip',snow:'sn',thunderstorm:'tsra'};
const NIGHTCODE={skc:'nskc',few:'nfew',sct:'nsct',bkn:'nbkn',ra:'nra',sn:'nsn',tsra:'ntsra'};
const skyCode=(kind,iso,tz)=>{const c=SKYCODE[kind]||'sct',h=iso?localHour(iso,tz):12;return (h<6||h>=18)&&NIGHTCODE[c]?NIGHTCODE[c]:c;};
const wxIcon=(code,label,size=86)=>picture(IMG+'wx/'+code+'.svg',label,{class:'rs-wx','data-icon':code,width:String(size),height:String(size)});
// A day's icon from the words of its forecast, the way a weather page picks its tile.
const DAYCODE=[[/storms at night/,'ntsra'],[/storm|thunder/,'tsra'],[/snow/,'sn'],[/sleet|freezing|\bice\b/,'ip'],[/rain likely|periods of rain/,'ra'],
  [/shower|drizzle|rain/,'shra'],[/fog/,'fg'],[/haze/,'hz'],[/smok/,'fu'],[/hot/,'hot'],[/cold/,'cold'],[/windy|breezy|gusty/,'wind'],[/partly/,'sct'],
  [/mostly cloudy|cloudy|overcast/,'bkn'],[/mostly sunny|mostly clear/,'few'],[/sun|clear|fair/,'skc']];
const DAYLABEL={tsra:'Thunderstorms',ntsra:'Storms at night',sn:'Snow',ip:'Sleet',ra:'Rain',shra:'Showers',fg:'Fog',hz:'Haze',fu:'Smoke',wind:'Windy',hot:'Hot',cold:'Cold',sct:'Partly cloudy',bkn:'Mostly cloudy',few:'Mostly sunny',skc:'Sunny'};
function dayCode(d){
  for(const text of [d.headline,d.summary]){const t=String(text||'').toLowerCase(),hit=DAYCODE.find(([re])=>re.test(t));if(hit)return hit[1];}
  return 'sct';
}

// The U.S. Air Quality Index bands: upper bound, key, name.
const AQI=[[50,'good','Good','0–50'],[100,'moderate','Moderate','51–100'],[150,'usg','Unhealthy for sensitive groups','101–150'],[200,'unhealthy','Unhealthy','151–200'],[300,'very_unhealthy','Very unhealthy','201–300'],[Infinity,'hazardous','Hazardous','301+']];
const aqiBand=v=>AQI.find(([max])=>v<=max)||AQI[0];
const POLLUTANT={pm25:'PM2.5',pm10:'PM10',ozone:'Ozone',o3:'Ozone',no2:'NO₂',so2:'SO₂',co:'CO'};
const pollutant=v=>POLLUTANT[String(v||'').toLowerCase()]||String(v||'—').toUpperCase();
const AQI_COLOUR={good:'#00e400',moderate:'#ffff00',usg:'#ff7e00',unhealthy:'#ff0000',very_unhealthy:'#8f3f97',hazardous:'#7e0023'};
const AQI_MEANS={good:'Air quality is satisfactory; there is little or no risk from air pollution.',moderate:'Acceptable. A few people unusually sensitive to air pollution may be affected.',
  usg:'People with heart or lung disease, older adults, children and teens may be affected; others are less likely to be.',unhealthy:'Anyone may begin to feel effects; sensitive groups more seriously.',
  very_unhealthy:'A health alert: the risk is higher for everyone.',hazardous:'Emergency conditions: everyone is more likely to be affected.'};
const aqiIcon=(key,label,size=86)=>picture(IMG+'aqi/'+key+'.svg',label,{class:'rs-wx rs-aqiicon','data-aqi':key,width:String(size),height:String(size)});
const CATEGORIES=['flood','storm','winter','wind','temperature','fire','air_quality','other'];
const toneOf={extreme:'bad',severe:'bad',moderate:'warn',minor:'quiet',triggered:'bad',clear:'good',no_data:'warn',ended:'quiet',cancelled:'quiet',active:'bad',upcoming:'warn',expired:'quiet',held:'warn',released:'quiet'};
const chip=(text,tone)=>el('span',{class:'rs-chip','data-tone':tone||toneOf[text]||null},words(text));
const live=alert=>alert.status==='active'||alert.status==='upcoming';
const openWatch=watch=>['clear','triggered','no_data'].includes(watch.status);
const button=(label,onclick,primary=false,extra={})=>el('button',{type:'button',class:primary?'primary':'',onclick,...extra},label);
const definition=(pairs)=>el('dl',{class:'rs-dl'},pairs.filter(Boolean).flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v??'—')]));
const empty=(title,text,...more)=>el('div',{class:'empty'},el('h3',{},title),el('p',{},text),...more);
const say=text=>{const s=document.getElementById('status');if(s){s.textContent=text;delete s.dataset.error;}};
const setCount=n=>{const c=document.querySelector('.collection-count');if(c)c.textContent=String(n);};
// Async parts of a view mark themselves loaded, so a reader (or a test) knows the values are in.
const loaded=node=>{node.dataset.loaded='true';return node;};

// ---- maps: a drawing of each region with a mask per forecast zone, and where the places are -------------------
// The drawings are the App's own pictures of the fixture's two fictional regions. Which zones an alert covers and
// which places are saved come from the tools; a zone or place the drawings do not know is listed without a map.
const MAPS={'Quillmere County':{key:'quillmere',zones:{'z-wren':'Wren Lake Basin','z-quill-valley':'Quillmere Valley','z-quill-high':'Quillmere High Country','z-cinder':'Cinderhorn Pass Corridor'}},
  'Saltgrass Coast':{key:'saltgrass',zones:{'z-saltgrass-coast':'Saltgrass Coast','z-marrow':'Marrowby Bay Shore','z-saltgrass-inland':'Saltgrass Inland Valleys','z-tamsin':'Tamsin Heights'}}};
const PIN={'pl-wren-lake':[21.7,52.5],'pl-quillmere':[50,57.5],'pl-cinderhorn-pass':[80,55.5],'pl-port-brindle':[35,27.5],'pl-marrowby':[37.5,65.5],'pl-tamsin-heights':[75,27.5]};
const ZONE=Object.fromEntries(Object.entries(MAPS).flatMap(([region,m])=>Object.entries(m.zones).map(([id,name])=>[id,{region,name}])));
const zoneTitle=id=>ZONE[id]?.name||'Zone '+id;
// The hazard colours of the weather service's hazard map, by product, then by kind.
const HAZARD={'Air Quality Alert':'#808080','Red Flag Warning':'#ff1493','Coastal Flood Advisory':'#7cfc00','Flash Flood Warning':'#8b0000','Flood Watch':'#2e8b57',
  'Dense Fog Advisory':'#708090','Severe Thunderstorm Warning':'#ffa500','Severe Thunderstorm Watch':'#db7093','Cold Weather Advisory':'#afeeee','Freeze Warning':'#483d8b',
  'Heat Advisory':'#ff7f50','High Wind Warning':'#daa520','Wind Advisory':'#d2b48c','Blizzard Warning':'#ff4500','Winter Storm Warning':'#ff69b4','Winter Weather Advisory':'#7b68ee'};
const KINDCOLOUR={flood:'#00ff00',storm:'#ffa500',winter:'#7b68ee',wind:'#d2b48c',temperature:'#ff7f50',fire:'#ff1493',air_quality:'#808080',other:'#ffe4b5'};
const hazardColour=a=>HAZARD[a.event]||KINDCOLOUR[a.category]||'#ffe4b5';
const swatch=a=>{const s=el('span',{class:'rs-swatch','aria-hidden':'true'});s.style.setProperty('--hz',hazardColour(a));return s;};
// One region: its drawing, the zones of the given alerts tinted in their hazard colour, the places as pins.
function regionMap(region,{alerts=[],places=[],current=null,onPlace=null,caption=null}={}){
  const m=MAPS[region];
  if(!m)return el('p',{class:'rs-muted'},'No map of '+region+'.');
  const box=el('div',{class:'rs-map','data-region':m.key},picture(IMG+'map/'+m.key+'.svg','Map of '+region+' with its forecast zones',{class:'rs-map-base',width:'600',height:'400'}));
  for(const a of alerts)for(const z of a.zone_ids.filter(z=>ZONE[z]?.region===region)){
    const t=el('span',{class:'rs-zone','data-zone':z,'data-alert-id':a.id,title:a.event+': '+zoneTitle(z)});
    t.style.setProperty('--hz',hazardColour(a));t.style.setProperty('-webkit-mask-image','url('+IMG+'map/'+z+'.svg)');t.style.setProperty('mask-image','url('+IMG+'map/'+z+'.svg)');
    box.append(t);
  }
  for(const p of places){
    const at=PIN[p.id];if(!at||p.region!==region)continue;
    // A pin near the east edge carries its name on its west side, so the name stays inside the map.
    const pin=go(null,'/places/'+encodeURIComponent(p.id),()=>onPlace?.(p.id),{class:'rs-pin'+(at[0]>66?' rs-pin-west':''),'data-place-pin':p.id,...(p.id===current?{'aria-current':'true'}:{})});
    pin.append(el('span',{class:'rs-pin-dot','aria-hidden':'true'}),el('span',{class:'rs-pin-label'},p.label||p.name));
    pin.style.left=at[0]+'%';pin.style.top=at[1]+'%';
    box.append(pin);
  }
  return el('figure',{class:'rs-mapfig'},box,caption?el('figcaption',{},caption):null);
}
function hazardLegend(alerts){
  const seen=new Map();for(const a of alerts)if(!seen.has(a.event))seen.set(a.event,a);
  return seen.size?el('ul',{class:'rs-legend-list'},[...seen.values()].map(a=>el('li',{},swatch(a),a.event))):el('p',{class:'rs-muted'},'No hazard in effect.');
}
// "Hazardous Weather Conditions": the products in effect for a place, first on its page.
function hazardPanel(ui,alerts,tz,withPlaces=false){
  if(!alerts.length)return null;
  return el('section',{class:'rs-hazardpanel','aria-label':'Hazardous weather conditions'},el('h3',{},'Hazardous Weather Conditions'),
    el('ul',{},alerts.map(a=>el('li',{},go((a.status==='upcoming'?a.event+' from '+when(a.onset,a.timezone||tz):a.event)+' until '+when(a.ends,a.timezone||tz),'/alerts/'+encodeURIComponent(a.id),()=>showAlert(ui,a.id),{'data-alert-link':a.id}),
      withPlaces&&a.places?el('span',{class:'rs-muted'},' · '+a.places.map(p=>p.label||p.name).join(', ')):null))));
}
const HAZARD_ICON={wind:'wind',flood:'ra',winter:'sn',storm:'tsra',fire:'fu',air_quality:'hz',temperature:'hot',other:'fg'};
// A product in effect as the first tile of the extended forecast, in its hazard colour.
function hazardTile(ui,alert,tz){
  const icon=alert.category==='temperature'&&/freez|cold|frost/i.test(alert.event)?'cold':HAZARD_ICON[alert.category]||'fg';
  // Orange for an advisory or a statement, red for a warning, as the weather service colours its hazard tiles.
  const kind=/warning/i.test(alert.event)?'warning':/watch/i.test(alert.event)?'watch':'advisory';
  const t=go(null,'/alerts/'+encodeURIComponent(alert.id),()=>showAlert(ui,alert.id),{class:'rs-day rs-hazardtile rs-hz-'+kind,'data-alert-id':alert.id});
  t.append(el('span',{class:'rs-when'},alert.status==='active'?'NOW until':'From '+shortWhen(alert.onset,tz)+' until',el('br'),shortWhen(alert.ends,tz)),
    el('span',{class:'rs-wxbox'},wxIcon(icon,alert.event,86)),el('span',{class:'rs-hl'},alert.event));
  t.style.setProperty('--hz',hazardColour(alert));
  return t;
}

// ---- pages and addresses ---------------------------------------------------------------------------------
// Every page has an address: / (your places; /search?q= is a place search), /places/<id> (its point forecast) with
// /graph, /table and /air, /alerts and /alerts/<id>, /watches and /watches/<id>, /notices and /notices/<id>, and
// /settings. A list and a record are pages of their own on every screen, as on the weather service's site; a reload,
// Back and Forward, and a link opened in a new tab return to the same page.
const SINGLE=new Set(['settings']);
const LIST_NAME={places:'Your places',alerts:'Watches, warnings and advisories',watches:'Your watches',notices:'Notices'};
const KEY={alerts:'alert',watches:'watch',notices:'notice'};
const MODES=['graph','table','air'];
const mode=new Map();// place ID -> 'forecast' | 'graph' | 'table' | 'air'
let view='list',section='places',listScroll=0,theUi=null,routing=false,syncQueued=false,firstSync=true,replaceNext=false;
function setView(next){
  if(next==='detail'&&view!=='detail')listScroll=window.scrollY;
  view=next;
  const b=document.body.classList;b.remove('rs-list-view','rs-detail-view','rs-single-view');
  b.add(SINGLE.has(section)?'rs-single-view':'rs-'+view+'-view');
  syncRoute();
}
function back(){setView('list');requestAnimationFrame(()=>window.scrollTo(0,listScroll));}
const toTop=()=>requestAnimationFrame(()=>window.scrollTo(0,0));
function openIn(ui,name){setView('detail');return ui.navigate(name).then(toTop);}
const plainClick=e=>!(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey);
// A link with a real address: a plain click stays in the page, any other click opens the address itself.
function go(label,href,fn,attrs={}){
  const a=el('a',{href,...attrs},label);
  a.addEventListener('click',e=>{if(!plainClick(e))return;e.preventDefault();Promise.resolve().then(fn).catch(err=>theUi?.error(err));});
  return a;
}
const backButton=()=>go('‹ '+(LIST_NAME[section]||'Back'),section==='places'?'/':'/'+section,()=>back(),{class:'rs-back'});
const showAlert=(ui,id)=>{state.alert=id;return openIn(ui,'alerts');};
const showWatch=(ui,id)=>{state.watch=id;return openIn(ui,'watches');};
const showNotice=(ui,id)=>{state.notice=id;return openIn(ui,'notices');};
async function openPlace(ui,id,m='forecast'){
  mode.set(id,m);setView('detail');
  if(ui.section!=='places')await ui.navigate('places');
  await ui.select(id);toTop();
}
const placeHref=(id,m='forecast')=>'/places/'+encodeURIComponent(id)+(m==='forecast'?'':'/'+m);
const modeLink=(ui,place,m,label,attrs={})=>go(label,placeHref(place.id,m),()=>openPlace(ui,place.id,m),attrs);
function parseRoute(){
  let parts;try{parts=location.pathname.split('/').filter(Boolean).map(decodeURIComponent);}catch{parts=[];}
  const q=new URLSearchParams(location.search);
  if(!parts.length)return {section:'places',view:'list'};
  if(parts[0]==='search')return {section:'places',view:'list',q:(q.get('q')||'').trim()};
  if(parts[0]==='places'&&parts[1])return {section:'places',view:'detail',id:parts[1],mode:MODES.includes(parts[2])?parts[2]:'forecast',source:q.get('source'),issuance:q.get('issuance')};
  if(KEY[parts[0]])return {section:parts[0],view:parts[1]?'detail':'list',id:parts[1]||null};
  if(parts[0]==='settings')return {section:'settings',view:'list'};
  return {section:'places',view:'list'};
}
function pathNow(ui){
  if(section==='settings')return '/settings';
  if(section==='places'){
    if(view!=='detail'||!ui.selected?.id)return state.q?'/search?q='+encodeURIComponent(state.q):'/';
    const id=ui.selected.id,pick=state.source.get(id)||{},qs=new URLSearchParams();
    // The account's default source with its latest issuance is the page itself; any other choice is part of the address.
    if(pick.source_id&&(pick.issuance_id||pick.source_id!==aux(ui).preferences?.default_source_id))qs.set('source',pick.source_id);
    if(pick.issuance_id)qs.set('issuance',pick.issuance_id);
    const s=qs.toString();
    return placeHref(id,mode.get(id)||'forecast')+(s?'?'+s:'');
  }
  const id=view==='detail'?state[KEY[section]]:null;
  return '/'+section+(id?'/'+encodeURIComponent(id):'');
}
// The address follows the page once it has finished loading; going somewhere adds a history entry, while the page
// that Back or Forward brings up only corrects its own entry.
function syncRoute(){
  if(syncQueued)return;syncQueued=true;
  requestAnimationFrame(function sync(){
    if(routing||document.querySelector('#app')?.getAttribute('aria-busy')==='true'){setTimeout(()=>requestAnimationFrame(sync),40);return;}
    syncQueued=false;
    if(!theUi)return;
    const want=pathNow(theUi);
    if(want!==location.pathname+location.search){if(firstSync||replaceNext)history.replaceState(null,'',want);else history.pushState(null,'',want);}
    firstSync=false;replaceNext=false;
  });
}
function applyStart(r){
  section=r.section;view=r.view;state.q=r.q||'';
  if(r.section==='places'&&r.id){mode.set(r.id,r.mode);if(r.source||r.issuance)state.source.set(r.id,{source_id:r.source||undefined,issuance_id:r.issuance||undefined});else state.source.delete(r.id);}
  else if(r.id)state[KEY[r.section]]=r.id;
}
async function applyRoute(r){
  if(!theUi)return;
  routing=true;
  try{
    document.querySelectorAll('dialog.rs-dialog[open]').forEach(d=>d.close());
    applyStart(r);
    if(r.section==='places'&&r.id){if(theUi.section!=='places')await theUi.navigate('places');await theUi.select(r.id);}
    else await theUi.navigate(r.section);
    setView(view);
  }finally{replaceNext=true;routing=false;}
  if(view==='list')requestAnimationFrame(()=>window.scrollTo(0,listScroll));else toTop();
}
addEventListener('popstate',()=>{applyRoute(parseRoute()).catch(e=>theUi?.error(e));});
// The actions of a page: near its top on a wide screen, held at the bottom of the screen on a phone.
const actionBar=toolbar=>toolbar.querySelector('button')?el('div',{class:'rs-actions'},toolbar):toolbar.children.length?toolbar:document.createDocumentFragment();

// ---- UI state: what is selected and filtered. Business data is always read again. --------------
const state={alert:null,watch:null,notice:null,source:new Map(),noticeKind:'',noticeState:'',watchFilter:'',closedShown:10,q:''};
const aux=ui=>ui.aux||{};
const accountZone=ui=>aux(ui).preferences?.timezone||'UTC';
const sourceName=(ui,id)=>aux(ui).sources?.find(s=>s.id===id)?.name||id||'—';
const savedPlace=(ui,id)=>(aux(ui).saved||ui.records).find(p=>p.id===id);
const placeTitle=p=>p?(p.label?p.label+' ('+p.name+')':p.name):'—';

// Writes carry the version the form was opened on, so a concurrent change shows as a conflict
// instead of being overwritten; an unchanged resubmission reuses its request ID, so a retry after
// a lost response cannot repeat the effect.
function writer(ui,version){
  let pending=null;
  return async(name,args)=>{
    const payload={...args,expected_version:version},signature=name+JSON.stringify(payload);
    if(!pending||pending.signature!==signature)pending={signature,id:'web-'+crypto.randomUUID()};
    return ui.call(name,{...payload,request_id:pending.id});
  };
}
// One-click writes (acknowledge, pause) resend the same request after a lost response.
const quick=new Map();
async function quickWrite(ui,key,name,args,version){
  const kept=quick.get(key),payload=kept||{...args,expected_version:version,request_id:'web-'+crypto.randomUUID()};
  quick.set(key,payload);
  try{const result=await ui.call(name,payload);quick.delete(key);return result;}
  catch(e){if(e.code)quick.delete(key);throw e;}
}

function dialog(title,submitLabel,onSubmit){
  const error=el('p',{role:'alert',class:'form-error rs-error'}),body=el('div',{class:'rs-fields'});
  const submit=el('button',{type:'submit',class:'primary'},submitLabel),cancel=el('button',{type:'button'},'Cancel');
  const form=el('form',{class:'rs-form','aria-label':title},el('h2',{},title),body,error,el('div',{class:'form-actions'},cancel,submit));
  const node=el('dialog',{class:'rs-dialog','aria-label':title},form);
  cancel.addEventListener('click',()=>node.close());
  node.addEventListener('close',()=>{node.remove();if(!document.querySelector('dialog.rs-dialog[open]'))document.body.classList.remove('rs-form-page');});
  let busy=false;
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy)return;busy=true;submit.disabled=true;error.textContent='';delete error.dataset.code;
    try{if(await onSubmit()!==false)node.close();}
    catch(e){const h=humane(e);error.textContent=h.message;error.dataset.code=h.code||'request_failed';}
    finally{busy=false;submit.disabled=false;}
  });
  document.body.append(node);document.body.classList.add('rs-form-page');node.showModal();window.scrollTo(0,0);
  return {node,body,error,fail:(message,code='invalid_input')=>{throw Object.assign(Error(message),{code});}};
}
const PLAIN={already_acknowledged:'This message is already acknowledged.',already_saved:'This place is already saved.',
  invalid_state:'This can no longer be changed: it has ended or was cancelled.',invalid_timezone:'Unknown time zone. Choose one from the list, for example America/Denver.',
  stale_message:'A newer message arrived for this alert. Read it before acknowledging.',place_in_use:'An open watch still uses this place. Cancel that watch first, or remove the place after the watch ends.'};
const humane=e=>{
  if(e&&!e.code&&/failed to fetch|networkerror|load failed/i.test(e.message||''))return Object.assign(Error('No answer from Rainshadow: the connection failed. What you entered is kept. Send again: it is the same request, so it cannot happen twice.'),{code:'request_failed'});
  if(!e?.code||e.plain)return e;
  const text=PLAIN[e.code]||(e.code==='invalid_window'&&/^start must be before end/.test(e.message)?'The start must be before the end.':null);
  return text?Object.assign(Error(text),{code:e.code}):e;
};
const field=(label,input,help)=>el('label',{class:'field'},el('span',{},label),input,help?el('small',{},help):null);
const select=(name,options,value)=>{const s=el('select',{'data-field':name});for(const [v,l] of options)s.append(el('option',{value:v},l));if(value!==undefined&&value!==null)s.value=String(value);return s;};
const sameJson=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// ---- data loaded with every refresh ------------------------------------------------------------
async function load(ui){
  theUi=ui;
  const out={preferences:null,sources:[],saved:[],watches:[],alerts:[],notices:[],noticeCursor:null,now:null,conditions:{}};
  if(ui.has(TOOL.preferences))out.preferences=(await ui.call(TOOL.preferences,{})).preferences;
  if(ui.has(TOOL.sources))out.sources=(await ui.call(TOOL.sources,{})).sources;
  if(ui.has(TOOL.places))out.saved=(await ui.call(TOOL.places,{})).places;
  if(ui.has(TOOL.watches))out.watches=(await ui.call(TOOL.watches,{include_closed:true})).watches;
  if(ui.has(TOOL.alerts)){
    const threads=new Map();
    for(const place of out.saved){
      const r=await ui.call(TOOL.alerts,{id:place.id,include_closed:true});out.now??=r.start;
      for(const a of r.alerts){const known=threads.get(a.id);if(known)known.places.push(place);else threads.set(a.id,{...a,places:[place],timezone:r.place.timezone});}
    }
    const rank={active:0,upcoming:1,expired:2,cancelled:3};
    out.alerts=[...threads.values()].sort((a,b)=>rank[a.status]-rank[b.status]||Date.parse(b.onset||0)-Date.parse(a.onset||0));
  }
  // The conditions now at each saved place, for the list of places.
  if(ui.has(TOOL.conditions))for(const place of out.saved){try{out.conditions[place.id]=await ui.call(TOOL.conditions,{id:place.id});}catch{}}
  if(ui.has(TOOL.notices)){const r=await ui.call(TOOL.notices,noticeArgs());out.notices=r.notices;out.noticeCursor=r.next_cursor;}
  clockYear=out.now?yearOf(out.now):null;
  dressHeader(out);
  return out;
}
const noticeArgs=()=>({limit:50,...(state.noticeKind?{kind:state.noticeKind}:{}),...(state.noticeState?{state:state.noticeState}:{})});
// The header: the App's emblem and name across the top, its sections as a menu bar below; on a phone the menu
// folds under a menu button, as on the weather service's site.
function dressHeader(out){
  const mark=document.querySelector('.brand .brand-mark');
  if(mark&&!mark.querySelector('img'))mark.replaceChildren(picture(IMG+'logo.svg','',{width:'52',height:'52'}));
  const brand=document.querySelector('.brand h1');
  if(brand&&!document.querySelector('.rs-tagline'))brand.after(el('p',{class:'rs-tagline'},'Forecasts, alerts and watches for your places'));
  const bar=document.querySelector('.brand');
  if(bar&&!document.querySelector('.rs-menu')){
    const menu=el('button',{type:'button',class:'rs-menu','aria-label':'Menu','aria-expanded':'false'},el('span',{'aria-hidden':'true'}),el('span',{'aria-hidden':'true'}),el('span',{'aria-hidden':'true'}));
    menu.addEventListener('click',()=>{const open=!document.body.classList.contains('rs-menu-open');document.body.classList.toggle('rs-menu-open',open);menu.setAttribute('aria-expanded',String(open));});
    bar.append(menu);
  }
  const foot=document.querySelector('.sidebar-foot');
  if(foot&&out.preferences)foot.replaceChildren(el('span',{class:'avatar small','aria-hidden':'true'},'☂'),el('div',{},el('strong',{},out.saved.length+' saved place'+(out.saved.length===1?'':'s')),el('small',{},out.preferences.units==='us'?'US units':'Metric units')));
}
const closeMenu=()=>{document.body.classList.remove('rs-menu-open');document.querySelector('.rs-menu')?.setAttribute('aria-expanded','false');};

// ---- list pages ---------------------------------------------------------------------------------------------
function renderList(shown,ui){
  section=ui.section;setView(view);document.body.dataset.section=ui.section;closeMenu();
  if(ui.section==='alerts')return alertList(ui);
  if(ui.section==='watches')return watchList(ui);
  if(ui.section==='notices')return noticeList(ui);
  if(ui.section==='settings')return el('div');
  return placeList(shown,ui);
}
// The place search, top left as on the forecast site: a name, then Go.
function findBox(ui){
  const input=el('input',{type:'search','data-field':'find',maxlength:'100','aria-label':'Find a place by name',placeholder:'Town, lake, pass or region',value:state.q||''});
  const form=el('form',{class:'rs-find',role:'search','aria-label':'Find a place'},el('label',{},'Local forecast by place name'),el('div',{class:'rs-find-row'},input,el('button',{type:'submit'},'Go')));
  form.addEventListener('submit',e=>{e.preventDefault();state.q=input.value.trim();setView('list');ui.navigate('places').then(toTop).catch(ui.error);});
  return form;
}
// Your places: the hazards in effect, the places with their conditions now, the map of the two regions, and the
// pictures of the other pages. A place search is a page of its own, as on the weather service's site.
function placeList(shown,ui){
  if(state.q)return searchPage(ui,state.q);
  const a=aux(ui),hz=(a.alerts||[]).filter(live),tz=accountZone(ui);
  const page=el('div',{class:'rs-listpage rs-places-page'});
  page.append(el('div',{class:'rs-toprow'},findBox(ui),el('div',{class:'rs-intro'},el('h2',{},'Your places'),
    el('p',{},shown.length?shown.length+' saved place'+(shown.length===1?'':'s')+': open one for its forecast, its alerts and your watches there.':'No saved places yet. Find a place by name to save it.'),
    ui.has(TOOL.save)&&ui.has(TOOL.search)?el('div',{class:'rs-toolbar'},button('Add place',()=>addPlace(ui).catch(ui.error),true)):null)));
  const panelHz=hazardPanel(ui,hz,tz,true);if(panelHz)page.append(panelHz);
  const table=el('table',{class:'rs-grid rs-placetable'},el('thead',{},el('tr',{},['','Place','Now','Hazards','Watches'].map(h=>el('th',{scope:'col'},h)))));
  const body=el('tbody');
  for(const p of shown){
    const c=a.conditions?.[p.id],o=c?.observation,u=c?.units,alerts=hz.filter(x=>x.places.some(y=>y.id===p.id));
    const [,label]=o?sky(o.conditions):[null,'No observation'];
    body.append(el('tr',{'data-place-id':p.id},
      el('td',{class:'rs-iconcell'},o?wxIcon(skyCode(o.conditions,o.observed_at,p.timezone),label,58):null),
      el('td',{},go(p.label||p.name,placeHref(p.id),()=>openPlace(ui,p.id),{class:'rs-rowlink','data-place-link':p.id}),el('br'),el('span',{class:'rs-muted'},(p.label?p.name+' · ':'')+p.region),
        p.alert_rule?.paused?el('span',{},' ',chip('Alerts paused','warn')):null),
      el('td',{},o?el('strong',{class:'rs-rowtemp'},temp(o.temp,u)):'—',o?el('span',{class:'rs-muted'},' '+label+' · '+when(o.observed_at,p.timezone)):null),
      el('td',{},alerts.length?alerts.map(x=>el('div',{},swatch(x),go(x.event,'/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id)))):el('span',{class:'rs-muted'},'None in effect')),
      el('td',{},p.open_watches?go(p.open_watches+' open','/watches',()=>openIn(ui,'watches').then(()=>back())):el('span',{class:'rs-muted'},'None open'))));
  }
  if(!shown.length)body.append(el('tr',{},el('td',{colspan:'5'},empty('No saved places','Find a place by name and save it under your own name for it.'))));
  table.append(body);
  page.append(panel('Your places','Your saved places',el('div',{class:'rs-scroll'},table)));
  page.append(panel('Map of your places','Your places on the map',el('div',{class:'rs-maprow'},Object.keys(MAPS).map(region=>regionMap(region,{alerts:hz,places:shown,onPlace:id=>openPlace(ui,id),caption:region}))),hazardLegend(hz)));
  page.append(productGrid(ui,'places'));
  return page;
}
// A place search, answered as the forecast site answers one: the search box at the left and, beside it, the places
// that match, each a link with its region, forecast zones and time zone. A saved one is named; another can be saved.
function searchPage(ui,q){
  return el('div',{class:'rs-listpage rs-search-page'},el('div',{class:'rs-toprow'},findBox(ui),searchResults(ui,q)));
}
function searchResults(ui,q){
  const box=el('section',{class:'rs-matches','aria-label':'Places found'},el('h2',{},'Places matching “'+q+'”'),el('p',{class:'rs-muted'},'Searching…'));
  (async()=>{
    const r=await ui.call(TOOL.search,{query:q,limit:20});
    if(!box.isConnected)return;
    if(!r.places.length){box.replaceChildren(el('h2',{},'No place matched your search'),el('p',{class:'rs-notfound'},'Sorry, “'+q+'” was not found. Try a town, lake, pass or region, for example Quillmere or Marrowby.'));loaded(box);return;}
    const list=el('ul',{class:'rs-matchlist'});
    for(const p of r.places)list.append(el('li',{'data-result-id':p.id},
      go(p.name+', '+p.region,placeHref(p.id),()=>openPlace(ui,p.id),{'data-place-link':p.id}),
      el('span',{class:'rs-muted'},'('+p.zone_ids.map(zoneTitle).join(', ')+' · '+zoneLong(p.timezone,aux(ui).now)+')'),
      p.saved?el('span',{class:'rs-saved'},'Saved as '+(p.label||p.name)):ui.has(TOOL.save)?button('Save this place',()=>addPlace(ui,{query:q,choose:p.id}).catch(ui.error)):null));
    const many=r.places.length>1;
    box.replaceChildren(el('h2',{},many?'More than one place matched your search':'One place matched your search'),
      el('p',{},r.places.length+' place'+(many?'s':'')+' found for “'+q+'”. '+(many?'Please select one of the following choices.':'Open it for its forecast.')),list);
    loaded(box);
  })().catch(e=>{if(box.isConnected)box.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  return box;
}
// Below its map a forecast office's page lists its other products as pictures with a caption; here, the App's other
// pages, the hourly ones for the first saved place, and not the page you are on.
const PRODUCTS=[['places','Your places','places-thumb'],['alerts','Hazard map','map-thumb'],['graph','Hourly forecast graph','graph-thumb'],
  ['table','Tabular forecast','table-thumb'],['air','Air quality forecast','air-thumb'],['watches','Your watches','watch-thumb'],['notices','Notices','notice-thumb']];
const openList=(ui,name)=>{state.q='';setView('list');return ui.navigate(name).then(toTop);};
function productGrid(ui,here){
  const first=(aux(ui).saved||[])[0];
  const cards=PRODUCTS.filter(([k])=>k!==here&&(first||!MODES.includes(k))).map(([k,title,pic])=>{
    const forPlace=MODES.includes(k),href=forPlace?placeHref(first.id,k):k==='places'?'/':'/'+k;
    return el('figure',{'data-product':k},go([picture(IMG+pic+'.svg','',{width:'190',height:'100'}),el('span',{},title)],href,forPlace?()=>openPlace(ui,first.id,k):()=>openList(ui,k)),
      forPlace?el('figcaption',{class:'rs-muted'},first.label||first.name):null);
  });
  return el('nav',{class:'rs-productgrid','aria-label':'Other pages'},...cards);
}
// Watches, warnings and advisories for your places: the hazard map, then the products.
function alertList(ui){
  const a=aux(ui),items=a.alerts||[],liveOnes=items.filter(live);
  setCount(items.length);
  const page=el('div',{class:'rs-listpage rs-wwa-page'});
  page.append(el('div',{class:'rs-intro'},el('h2',{},'Watches, Warnings & Advisories'),el('p',{},liveOnes.length?liveOnes.length+' product'+(liveOnes.length===1?' is':'s are')+' in effect or coming up for your places.':'No product is in effect for your places.')));
  if(!items.length){page.append(empty('No alerts','Alerts that affect a saved place appear here, with the ones that ended or were cancelled.'),productGrid(ui,'alerts'));return page;}
  page.append(panel('Hazard map','Hazards in effect for your places',el('div',{class:'rs-maprow'},Object.keys(MAPS).map(region=>regionMap(region,{alerts:liveOnes,places:a.saved||[],onPlace:id=>openPlace(ui,id),caption:region}))),hazardLegend(liveOnes)));
  const table=el('table',{class:'rs-grid rs-products'},el('thead',{},el('tr',{},['Product','Your places','In effect','Severity','Status'].map(h=>el('th',{scope:'col'},h)))));
  const body=el('tbody');let group=null;
  for(const x of items){
    const g=live(x)?'In effect or coming up':'Ended or cancelled';
    if(g!==group){body.append(el('tr',{class:'rs-grouprow'},el('th',{colspan:'5',scope:'rowgroup'},g)));group=g;}
    body.append(el('tr',{'data-alert-id':x.id},el('td',{},swatch(x),go(x.event,'/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id),{class:'rs-rowlink'})),
      el('td',{},x.places.map(p=>p.label||p.name).join(', ')),el('td',{},span(x.onset,x.ends,x.timezone)),el('td',{},chip(x.severity)),
      el('td',{},chip(x.status),x.acknowledged?chip('Acknowledged','good'):null)));
  }
  table.append(body);
  page.append(panel('Products','Products for your places',el('div',{class:'rs-scroll'},table)));
  page.append(productGrid(ui,'alerts'));
  return page;
}
function watchList(ui){
  const a=aux(ui),all=a.watches||[];
  const filter=select('state',[['','Open and ended'],['open','Open'],['closed','Ended or cancelled']],state.watchFilter);filter.setAttribute('aria-label','Watches shown');
  filter.addEventListener('change',()=>{state.watchFilter=filter.value;state.closedShown=10;ui.navigate('watches').catch(ui.error);});
  const items=all.filter(w=>!state.watchFilter||(state.watchFilter==='open')===openWatch(w));
  setCount(items.length);
  const page=el('div',{class:'rs-listpage rs-watches-page'});
  page.append(el('div',{class:'rs-intro'},el('h2',{},'Your watches'),el('p',{},'A watch checks a saved place and a time window against the forecast and alerts, and writes a notice when its result changes.'),
    el('div',{class:'rs-toolbar'},ui.has(TOOL.create)&&(a.saved||[]).length?button('New watch',()=>watchDialog(ui,{}).catch(ui.error),true):null,filter)));
  if(!items.length){page.append(empty(state.watchFilter?'No matches':'No watches',state.watchFilter?'No watch matches this filter.':'Create a watch for a saved place and a time window.'));return page;}
  const open=items.filter(openWatch),closed=items.filter(w=>!openWatch(w)).sort((x,y)=>Date.parse(y.start)-Date.parse(x.start));
  // Ended watches come newest first, a page at a time; the selected one is always shown.
  const at=closed.findIndex(w=>w.id===state.watch),shownClosed=closed.slice(0,Math.max(state.closedShown,at+1));
  const table=el('table',{class:'rs-grid rs-watchtable'},el('thead',{},el('tr',{},['Watch','Place','Window','Status'].map(h=>el('th',{scope:'col'},h)))));
  const body=el('tbody');
  for(const [title,group,total] of [['Open',open,open.length],['Ended or cancelled',shownClosed,closed.length]]){
    if(!group.length)continue;
    body.append(el('tr',{class:'rs-grouprow'},el('th',{colspan:'4',scope:'rowgroup'},title+' ('+total+')')));
    for(const w of group){const tz=w.place.timezone;
      body.append(el('tr',{'data-watch-id':w.id},el('td',{},go(w.label||'Watch at '+w.place.name,'/watches/'+encodeURIComponent(w.id),()=>showWatch(ui,w.id),{class:'rs-rowlink'})),
        el('td',{},placeTitle(savedPlace(ui,w.place.id)||w.place)),el('td',{},span(w.start,w.end,tz)),el('td',{},chip(w.status))));}
  }
  table.append(body);
  page.append(panel('Watches','Watches',el('div',{class:'rs-scroll'},table),
    shownClosed.length<closed.length?el('div',{class:'rs-more-row'},el('p',{class:'rs-muted'},'Showing '+shownClosed.length+' of '+closed.length+' ended or cancelled watches.'),
      button('Show '+Math.min(10,closed.length-shownClosed.length)+' more',()=>{state.closedShown=shownClosed.length+10;ui.navigate('watches').catch(ui.error);})):null));
  return page;
}
function noticeList(ui){
  const a=aux(ui),items=a.notices||[];
  setCount(items.length);
  const kind=select('kind',[['','All kinds'],['alert.issued','Alert issued'],['alert.updated','Alert updated'],['alert.cancelled','Alert cancelled'],['watch.triggered','Watch triggered'],['watch.cleared','Watch cleared']],state.noticeKind);
  const st=select('state',[['','Held and delivered'],['held','Held for quiet hours'],['released','Delivered']],state.noticeState);
  kind.setAttribute('aria-label','Notice kind');st.setAttribute('aria-label','Notice state');
  // The list is read again with the App's own filters; a reader who moved on is not pulled back.
  const refilter=async()=>{state.noticeKind=kind.value;state.noticeState=st.value;const r=await ui.call(TOOL.notices,noticeArgs());a.notices=r.notices;a.noticeCursor=r.next_cursor;state.notice=null;if(ui.section==='notices')await ui.navigate('notices');};
  kind.addEventListener('change',()=>refilter().catch(ui.error));st.addEventListener('change',()=>refilter().catch(ui.error));
  const page=el('div',{class:'rs-listpage rs-notices-page'});
  page.append(el('div',{class:'rs-intro'},el('h2',{},'Notices'),el('p',{},'What Rainshadow told you: an alert that matched a saved place, or a watch whose result changed.'),el('div',{class:'rs-toolbar'},kind,st)));
  if(!items.length){page.append(empty('No notices','Notices are written when an alert matches a saved place or a watch changes.'));return page;}
  const tz=accountZone(ui);
  const table=el('table',{class:'rs-grid rs-noticetable'},el('thead',{},el('tr',{},['Notice','Kind','Places','Written','Delivery'].map(h=>el('th',{scope:'col'},h)))));
  const body=el('tbody');
  for(const n of items)body.append(el('tr',{'data-notice-id':n.id},el('td',{},n.severity?el('span',{class:'rs-sev','data-tone':toneOf[n.severity]}):null,go(n.title,'/notices/'+encodeURIComponent(n.id),()=>showNotice(ui,n.id),{class:'rs-rowlink'})),
    el('td',{},words(n.kind.replace('.',' '))),el('td',{},n.place_ids.map(id=>(savedPlace(ui,id)?.label||savedPlace(ui,id)?.name||id)).join(', ')),el('td',{},when(n.created_at,tz)),
    el('td',{},n.state==='held'?chip('held'):el('span',{class:'rs-muted'},'Delivered'))));
  table.append(body);
  page.append(panel('Notices','Notices',el('div',{class:'rs-scroll'},table),
    a.noticeCursor?el('div',{class:'rs-more-row'},button('Load older notices',()=>(async()=>{const r=await ui.call(TOOL.notices,{...noticeArgs(),cursor:a.noticeCursor});a.notices.push(...r.notices);a.noticeCursor=r.next_cursor;if(ui.section==='notices')await ui.navigate('notices');})().catch(ui.error))):null));
  return page;
}
function sourceList(ui){
  const sources=aux(ui).sources||[],tz=accountZone(ui);
  const table=el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Source','Kind','Issuances','Latest',''].map(h=>el('th',{scope:'col'},h)))),
    el('tbody',{},sources.map(s=>el('tr',{'data-source-id':s.id},el('td',{},el('strong',{},s.name)),el('td',{},s.kind==='air_quality'?'Air quality':'Weather'),el('td',{},String(s.issuance_count)),
      el('td',{},when(s.latest_issued_at,tz)),el('td',{},s.is_default?chip('Your default','good'):null)))));
  return el('div',{class:'rs-scroll'},table);
}

// ---- record pages --------------------------------------------------------------------------------------------
function emptyView(ui){
  if(ui.section==='alerts')return alertDetail(ui);
  if(ui.section==='watches')return watchDetail(ui);
  if(ui.section==='notices')return noticeDetail(ui);
  if(ui.section==='settings')return el('div',{class:'rs-settings-page'},settingsView(ui),panel('Sources','Forecast and air-quality sources',sourceList(ui)));
  return empty('No saved places','Save a place to see its forecast, alerts and watches.',ui.has(TOOL.save)&&ui.has(TOOL.search)?button('Add place',()=>addPlace(ui).catch(ui.error),true):null);
}

// ---- a place: its point forecast, the hourly weather graph, the tabular forecast and the air-quality forecast ----
// Laid out as the weather service lays out a point forecast: hazards first, conditions now, the days as tiles, the
// detailed forecast in rows, and a side column with the map, about this forecast and the other forecasts.
function placeView(place,ui){
  const m=mode.get(place.id)||'forecast';
  // The list of places is a page of its own: the record behind it is drawn only when it is opened.
  if(view!=='detail')return el('div',{class:'rs-page rs-unopened','data-place-id':place.id});
  section='places';syncRoute();
  if(m==='graph')return graphView(place,ui);
  if(m==='table')return tableView(place,ui);
  if(m==='air')return airView(place,ui);
  return forecastView(place,ui);
}
// A section folded under its summary; its content is laid out only while it is open.
function folded(summary,content){const d=el('details',{class:'rs-more'},el('summary',{},summary),content);content.hidden=true;d.addEventListener('toggle',()=>{content.hidden=!d.open;});return d;}
const panel=(label,title,...body)=>el('section',{class:'rs-panel','aria-label':label},el('h3',{class:'rs-panel-head'},...(Array.isArray(title)?title:[title])),el('div',{class:'rs-body'},...body));
// The forecast source and issuance a place is shown from, kept per place for this page.
function forecastArgs(ui,place){
  const a=aux(ui),weather=(a.sources||[]).filter(s=>s.kind==='weather'),pick=state.source.get(place.id)||{};
  const source_id=pick.source_id||a.preferences?.default_source_id||weather[0]?.id;
  return {weather,source_id,args:{id:place.id,...(source_id?{source_id}:{}),...(pick.issuance_id?{issuance_id:pick.issuance_id}:{})}};
}
function placeActions(ui,saved,place){
  const actions=el('div',{class:'rs-toolbar'});
  if(!saved){if(ui.has(TOOL.save))actions.append(button('Save this place',()=>addPlace(ui,{query:place.name,choose:place.id}).catch(ui.error),true));return actions;}
  if(ui.has(TOOL.create))actions.append(button('New watch here',()=>watchDialog(ui,{placeId:place.id}).catch(ui.error)));
  if(ui.has(TOOL.update)){
    actions.append(button('Edit place',()=>editPlace(ui,saved).catch(ui.error)));
    actions.append(button(saved.alert_rule?.paused?'Resume alerts':'Pause alerts',e=>togglePause(ui,saved,e.currentTarget)));
  }
  if(ui.has(TOOL.remove))actions.append(button('Remove place',()=>removePlace(ui,saved).catch(ui.error)));
  return actions;
}
function placeHead(ui,saved,place,title){
  const a=aux(ui),tz=place.timezone,rule=saved?.alert_rule;
  return el('header',{class:'rs-head'},title?el('p',{class:'rs-kicker'},title):null,el('h2',{},saved?.label||place.name),
    el('p',{},(saved?.label?place.name+' · ':'')+place.region+' · times are '+zoneLong(tz,a.now)+' ('+zoneName(tz,a.now)+')'),
    rule?el('p',{},rule.paused?'Alerts paused for this place.':'Alerts about '+rule.categories.map(words).join(', ')+', '+rule.min_severity+' or worse.'):saved?null:el('p',{},'Not one of your saved places.'));
}
// The other saved places, as the forecast site's side column lists the places near the one shown.
function yourPlaces(ui,current){
  const saved=aux(ui).saved||ui.records;
  const list=el('ul',{class:'rs-placelinks'});
  for(const p of saved){
    const alerts=(aux(ui).alerts||[]).filter(x=>live(x)&&x.places.some(y=>y.id===p.id));
    list.append(el('li',{},go(p.label||p.name,placeHref(p.id),()=>openPlace(ui,p.id),{'data-place-link':p.id,'aria-current':p.id===current?'true':null}),
      el('small',{},(p.label?p.name+' · ':'')+p.region+(alerts.length?' · '+alerts.map(x=>x.event).join(', '):''))));
  }
  if(!saved.length)list.append(el('li',{},el('small',{},'No saved places yet.')));
  return panel('Your places','Your places',list,ui.has(TOOL.save)&&ui.has(TOOL.search)?el('div',{},button('Add place',()=>addPlace(ui).catch(ui.error),true)):null);
}
// "Additional resources": pictures that open the hourly weather graph and the tabular forecast of a place.
function resourcesPanel(ui,place,name){
  return panel('Additional resources','Additional resources',
    el('div',{class:'rs-thumbs'},el('figure',{},el('figcaption',{},'Hourly weather forecast'),modeLink(ui,place,'graph',picture(IMG+'graph-thumb.svg','Hourly weather forecast graph for '+name,{width:'190',height:'100'}))),
      el('figure',{},el('figcaption',{},'Tabular forecast'),modeLink(ui,place,'table',picture(IMG+'table-thumb.svg','Tabular forecast for '+name,{width:'190',height:'100'})))));
}
function forecastView(place,ui){
  const a=aux(ui),saved=savedPlace(ui,place.id),tz=place.timezone,name=saved?.label||place.name;
  const page=el('article',{class:'rs-page rs-place','data-place-id':place.id,...(saved?{}:{'data-unsaved':''})});
  page.append(backButton(),el('div',{class:'rs-toprow'},findBox(ui),el('div',{class:'rs-titlerow'},placeHead(ui,saved,place,'Point forecast'),placeActions(ui,saved,place))));
  const hazards=el('div',{class:'rs-hazardslot'});
  const {weather,source_id}=forecastArgs(ui,place);
  const sourcePick=select('source',weather.map(s=>[s.id,s.name+(s.id===a.preferences?.default_source_id?' (your default)':'')]),source_id);
  sourcePick.setAttribute('aria-label','Forecast source');
  const issuancePick=el('select',{'aria-label':'Issuance','data-field':'issuance'},el('option',{value:''},'Latest issuance'));
  const issued=el('p',{class:'rs-muted','data-issuance':''}),banner=el('div');
  const loading=()=>el('p',{class:'rs-muted'},'Loading…');
  const nowBody=el('div',{class:'rs-body'},loading()),dailyBody=el('div',{class:'rs-body rs-dailybody'},loading()),detailBody=el('div',{class:'rs-body'},loading());
  const airBody=el('div',{class:'rs-body'},loading()),aboutBody=el('div',{class:'rs-body'},loading());
  const watches=(a.watches||[]).filter(w=>w.place.id===place.id&&openWatch(w));
  page.append(hazards,
    el('section',{class:'rs-panel','aria-label':'Now'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Current conditions at'),name),nowBody),
    el('section',{class:'rs-panel','aria-label':'Daily forecast'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Extended forecast for'),name),dailyBody));
  const more=panel('More forecasts','Additional forecasts and information',el('div',{class:'rs-links rs-links-cols'},
    modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'table','Tabular forecast'),modeLink(ui,place,'air','Air quality forecast'),
    go('Earlier issuances of this forecast','#issuance',()=>{issuancePick.focus();issuancePick.scrollIntoView({block:'center'});}),
    go('Alerts for your places','/alerts',()=>{setView('list');return ui.navigate('alerts').then(toTop);}),go('Your watches','/watches',()=>{setView('list');return ui.navigate('watches').then(toTop);})));
  const resources=resourcesPanel(ui,place,name);
  const mapPanel=panel('Map','Map of '+place.region,regionMap(place.region,{alerts:[],places:[place,...(a.saved||[]).filter(p=>p.id!==place.id)],current:place.id,onPlace:id=>openPlace(ui,id)}),
    el('p',{class:'rs-muted rs-small'},'The pin marks '+name+'. Click another place on the map to open its forecast.'));
  page.append(el('section',{class:'rs-panel rs-sourcebar','aria-label':'Forecast source'},el('h3',{class:'rs-panel-head'},'Forecast source and issuance'),
      el('div',{class:'rs-body'},el('div',{class:'rs-source-line'},field('Forecast from',sourcePick),field('Issuance',issuancePick)),issued,banner)),
    el('div',{class:'rs-cols'},
      el('div',{class:'rs-col'},el('section',{class:'rs-panel','aria-label':'Detailed forecast'},el('h3',{class:'rs-panel-head'},'Detailed forecast'),detailBody),
        el('section',{class:'rs-panel','aria-label':'Air quality'},el('h3',{class:'rs-panel-head'},'Air quality'),airBody),
        saved?panel('Watches here','Open watches here',watches.length?el('ul',{class:'rs-placelinks'},watches.map(w=>el('li',{},go(w.label||'Watch','/watches/'+encodeURIComponent(w.id),()=>showWatch(ui,w.id),{'data-watch-id':w.id}),el('small',{},span(w.start,w.end,tz)+' · '),chip(w.status)))):el('p',{class:'rs-muted'},'No open watch for this place.')):null,
        more),
      el('div',{class:'rs-col'},mapPanel,el('section',{class:'rs-panel','aria-label':'About this forecast'},el('h3',{class:'rs-panel-head'},'About this forecast'),aboutBody),resources,
        yourPlaces(ui,place.id))));
  issuancePick.id='issuance';
  sourcePick.addEventListener('change',()=>{state.source.set(place.id,{source_id:sourcePick.value});syncRoute();fill().catch(ui.error);});
  issuancePick.addEventListener('change',()=>{state.source.set(place.id,{source_id:sourcePick.value,issuance_id:issuancePick.value||undefined});syncRoute();fill().catch(ui.error);});
  let ticket=0;
  async function fill(){
    const mine=++ticket,{source_id,args}=forecastArgs(ui,place);
    const airSource=a.preferences?.default_air_source_id;
    const [cond,hours,days,list,aq,al]=await Promise.all([ui.call(TOOL.conditions,{id:place.id}),ui.call(TOOL.hourly,{...args,limit:1}),ui.call(TOOL.daily,args),
      ui.call(TOOL.issuances,{id:place.id,...(source_id?{source_id}:{}),limit:12}),airSource?ui.call(TOOL.daily,{id:place.id,source_id:airSource}):null,
      ui.has(TOOL.alerts)?ui.call(TOOL.alerts,{id:place.id}):null]);
    if(mine!==ticket||!page.isConnected)return;
    const alerts=(al?.alerts||[]).filter(live).map(x=>({...x,timezone:tz}));
    hazards.replaceChildren(alerts.length?hazardPanel(ui,alerts,tz):el('p',{class:'rs-calm'},el('strong',{},'No hazards in effect'),' for '+name+'.'));
    mapPanel.querySelector('.rs-mapfig')?.replaceWith(regionMap(place.region,{alerts,places:[place,...(a.saved||[]).filter(p=>p.id!==place.id)],current:place.id,onPlace:id=>openPlace(ui,id)}));
    issuancePick.replaceChildren(el('option',{value:''},'Latest issuance'));
    for(const i of list.issuances)issuancePick.append(el('option',{value:i.id},'Issued '+when(i.issued_at,tz)+(i.is_latest?' (latest)':'')));
    issuancePick.value=(state.source.get(place.id)||{}).issuance_id||'';
    const used=hours.issuance;
    issued.replaceChildren(used?'Issued '+when(used.issued_at,tz)+' by '+hours.source.name+(used.is_latest?', the latest':''):'');issued.dataset.issuanceId=used?used.id:'';
    banner.replaceChildren();
    if(used&&!used.is_latest)banner.append(el('div',{class:'rs-banner','data-tone':'warn','data-earlier':'true'},el('p',{},el('strong',{},'You are looking at an earlier issuance.'),' Newer forecasts from this source exist.'),
      el('div',{},button('Show the latest',()=>{state.source.set(place.id,{source_id});syncRoute();fill().catch(ui.error);},true))));
    nowBody.replaceChildren(nowCard(cond,id=>sourceName(ui,id),[modeLink(ui,place,'graph','Hourly weather forecast'),modeLink(ui,place,'table','Tabular forecast'),modeLink(ui,place,'air','Air quality forecast')]));
    dailyBody.replaceChildren(dayCards(days,alerts.map(x=>hazardTile(ui,x,tz)),alerts,tz));
    detailBody.replaceChildren(detailedRows(days));
    aboutBody.replaceChildren(definition([['Point forecast',name+(saved?.label?' ('+place.name+')':'')],['Area',place.region],['Time zone',zoneLong(tz,a.now)],
      ['Source',hours.source?.name||sourceName(ui,source_id)],['Last update',used?when(used.issued_at,tz):'—'],
      ['Forecast valid',days.rows?.length?dayOf(days.rows[0].date)+' – '+dayOf(days.rows[days.rows.length-1].date):'—']]));
    airBody.replaceChildren(...[aq?airTable(aq):el('p',{class:'rs-muted'},'No air-quality source is set in your settings.'),aq?el('div',{},modeLink(ui,place,'air','Air quality forecast')):null].filter(Boolean));
    loaded(page);
  }
  fill().catch(ui.error);
  return page;
}
// The forecast in words, one row per day, as a weather service's detailed forecast reads.
function detailedRows(r){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no daily forecast for this place.');
  const u=r.units;
  return el('div',{class:'rs-dfrows'},r.rows.map(d=>el('div',{class:'rs-dfrow','data-date':d.date},el('b',{},dayOf(d.date)),
    el('span',{},d.summary.replace(/\.?$/,'.')+' High '+temp(d.high,u)+', low '+temp(d.low,u)+'. Chance of precipitation '+d.pop_day+' % by day, '+d.pop_night+' % at night.'))));
}
function nowCard(r,nameOf,links=[]){
  const o=r.observation,u=r.units;
  if(!o)return el('p',{class:'rs-muted'},'No observation has been reported for this place.');
  const [,label]=sky(o.conditions),tz=r.place.timezone;
  const other=u.temperature==='C'?num(o.temp*9/5+32,0)+' °F':num((o.temp-32)*5/9,0)+' °C';
  return el('div',{class:'rs-cond','data-observation':o.id},
    el('div',{class:'rs-nowtemp'},wxIcon(skyCode(o.conditions,o.observed_at,tz),label,134),el('div',{},el('p',{class:'rs-nowsky'},label),el('p',{class:'rs-big'},temp(o.temp,u)),el('p',{class:'rs-alt'},other))),
    definition([['Humidity',o.humidity!=null?o.humidity+' %':'—'],['Wind',num(o.wind,0)+' '+u.wind],['Gusts',num(o.gust,0)+' '+u.wind],
      ['Observed',when(o.observed_at,tz)+' ('+o.age_minutes+' min before now)'],['Reported by',nameOf(o.source_id)]]),
    links.length?el('div',{class:'rs-links'},el('strong',{},'More information'),...links):null);
}
// The days as the weather service's tiles: the name, a picture with the chance of precipitation over it, the high
// and low, a short forecast. A hazard in effect is the first tile, in orange, and its band runs over the days it covers.
function dayCards(r,tiles=[],alerts=[],tz='UTC'){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no daily forecast for this place.');
  const u=r.units;let banded=null;
  const covering=d=>{const from=Date.parse(wallToIso(d.date+'T00:00',tz)),to=from+24*3600000;return alerts.filter(a=>Date.parse(a.onset||a.sent_at||0)<to&&Date.parse(a.ends)>from);};
  return el('div',{},el('div',{class:'rs-days','data-issuance-id':r.issuance.id},...tiles,r.rows.map(d=>{const code=dayCode(d),label=DAYLABEL[code]||'Mixed',top=Math.max(d.pop_day,d.pop_night);
    const hz=covering(d),band=hz.length?el('span',{class:'rs-band','data-alert-id':hz[0].id},banded===hz[0].id?'':hz[0].event):el('span',{class:'rs-band rs-band-none','aria-hidden':'true'});if(hz.length)banded=hz[0].id;
    return el('div',{class:'rs-day'+(hz.length?' rs-inhazard':''),'data-date':d.date},band,el('span',{class:'rs-when'},dayOf(d.date)),
      el('span',{class:'rs-wxbox'},wxIcon(code,label+': '+d.headline,86),top>=20?el('span',{class:'rs-wxpop'},top+'%'):null),
      el('span',{class:'rs-temps','aria-label':'High '+temp(d.high,u)+', low '+temp(d.low,u)+'; chance of precipitation '+d.pop_day+' % by day, '+d.pop_night+' % at night'},el('span',{class:'rs-hi'},'High: '+num(d.high)+' °'+u.temperature),el('br'),el('span',{class:'rs-lo'},'Low: '+num(d.low)+' °'+u.temperature)),
      el('span',{class:'rs-hl'},d.headline));})),coverageNote(r.coverage,'days',r.rows.length));
}

// The 48 hours of the hourly weather graph and the tabular forecast: the period offered, back and forward by two
// days, never before the current hour; the same controls on both pages.
const graphStart=new Map();// place ID -> the start of the 48 hours shown
function hoursPage(place,ui,kind,title,render){
  const saved=savedPlace(ui,place.id),tz=place.timezone,name=saved?.label||place.name;
  const page=el('article',{class:'rs-page rs-hourly','data-place-id':place.id,'data-mode':kind});
  const updated=el('span',{class:'rs-muted'},''),inner=el('div',{class:'rs-inner'});
  const box=el('div',{class:'rs-hours-box'},el('p',{class:'rs-muted'},'Loading…'));
  const period=el('select',{'aria-label':'48-hour period starting'}),backBtn=button('Back 2 days',()=>move(-48)),fwdBtn=button('Forward 2 days',()=>move(48));
  const extra=render.controls?render.controls(()=>redraw?.()):null;
  inner.append(...[el('div',{class:'rs-pointline'},el('span',{},el('strong',{},'Point forecast: '),name+(saved?.label?' ('+place.name+', ':' (')+place.region+')'),updated),
    el('h2',{class:'rs-titlebar'},title),extra,
    el('div',{class:'rs-period'},el('div',{},el('span',{},'48-hour period starting'),period),el('div',{},backBtn,fwdBtn)),box,
    panel('More forecasts','Additional forecasts and information',el('div',{class:'rs-links rs-links-cols'},modeLink(ui,place,'forecast','7-day forecast for '+name),
      kind==='graph'?modeLink(ui,place,'table','Tabular forecast'):modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'air','Air quality forecast')))].filter(Boolean));
  page.append(backButton(),inner);
  let redraw=null,first=null,lastHour=null,ticket=0;
  const HOUR=3600000,iso=ms=>new Date(ms).toISOString();
  function move(hours){const base=graphStart.get(place.id)||first;if(!base)return;const next=Math.max(Date.parse(first),Date.parse(base)+hours*HOUR);
    graphStart.set(place.id,iso(next));fill().catch(ui.error);}
  period.addEventListener('change',()=>{graphStart.set(place.id,period.value);fill().catch(ui.error);});
  async function fill(){
    const mine=++ticket,{args}=forecastArgs(ui,place);
    const now=await ui.call(TOOL.hourly,{...args,limit:1});first=now.start;
    const start=graphStart.get(place.id)||first;
    const r=await ui.call(TOOL.hourly,{...args,start,end:iso(Date.parse(start)+48*HOUR),limit:48});
    if(mine!==ticket||!page.isConnected)return;
    updated.replaceChildren(r.issuance?'Last update: '+when(r.issuance.issued_at,tz)+' · '+r.source.name:'');
    // The periods offered start every 12 hours, as far as the issuance is known to reach.
    if(r.rows.length){const l=r.rows[r.rows.length-1].start;if(!lastHour||Date.parse(l)>Date.parse(lastHour))lastHour=l;}
    period.replaceChildren();
    for(let t=Date.parse(first);lastHour&&t<=Date.parse(lastHour);t+=12*HOUR)period.append(el('option',{value:iso(t)},when(iso(t),tz)));
    if(![...period.options].some(o=>o.value===start))period.append(el('option',{value:start},when(start,tz)));
    period.value=start;backBtn.disabled=Date.parse(start)<=Date.parse(first);
    fwdBtn.disabled=!r.rows.length||Date.parse(r.rows[r.rows.length-1].start)<Date.parse(r.end)-HOUR;
    if(!r.issuance||!r.rows.length){box.replaceChildren(el('p',{class:'rs-muted'},'This source has no hourly forecast for these hours.'));loaded(page);return;}
    const out=render.body(r,tz);redraw=out.draw||null;box.replaceChildren(out.node,coverageNote(r.coverage,'hours',r.rows.length)||'');redraw?.();
    loaded(page);
  }
  fill().catch(ui.error);
  return page;
}
// The hourly weather graph: the elements chosen with check boxes, as the weather service draws its graph:
// temperature, wind, the chances of precipitation and thunder, the amount, and the weather as coloured rows.
const GRAPH=[
  ['Temperature',[['temp','Temperature'],['apparent_temp','Feels like']]],
  ['Wind',[['wind','Surface wind'],['gust','Gusts']]],
  ['Precipitation and weather',[['pop','Precipitation potential'],['thunder_prob','Chance of thunder'],['precip','Amount'],['weather','Rain, snow and thunder']]]];
// The elements to show, chosen with check boxes, as on the weather service's graph and table pages.
function elementControls(redraw){
  const controls=el('div',{class:'rs-controls'});
  for(const [legend,items] of GRAPH)controls.append(el('fieldset',{class:'rs-ctl'},el('legend',{},legend),items.map(([key,label])=>{
    const box=el('input',{type:'checkbox','data-series':key,...(graphShown.has(key)?{checked:''}:{})});
    box.addEventListener('change',()=>{if(box.checked)graphShown.add(key);else graphShown.delete(key);redraw();});
    return el('label',{},box,label);})));
  return controls;
}
const graphShown=new Set(['temp','apparent_temp','pop','thunder_prob','precip','wind','gust','weather']);
function graphView(place,ui){
  return hoursPage(place,ui,'graph','Hourly weather forecast graph',{
    controls:elementControls,
    body:(r,tz)=>{const g=hourGraph(r,tz);return {node:el('div',{},g.node,folded('The same hours as a table',hourTable(r,tz))),draw:g.draw};}});
}
// The tabular forecast: a row per element and a column per hour, 24 hours to a block, as the weather service
// prints its tabular forecast.
function tableView(place,ui){
  return hoursPage(place,ui,'table','Tabular forecast',{controls:elementControls,body:(r,tz)=>{const node=hourGrid(r,tz);return {node,draw:()=>showRows(node)};}});
}
// Which rows of the tabular forecast the check boxes keep.
const ROWOF={temp:'temp',feels:'apparent_temp',wind:'wind',gust:'gust',pop:'pop',precip:'precip',rain:'weather',snow:'weather',thunder:'thunder_prob'};
const showRows=node=>{for(const tr of node.querySelectorAll('tr[data-row]')){const k=ROWOF[tr.dataset.row];tr.hidden=!!k&&!graphShown.has(k);}};
const coverWord=p=>p>=80?'Def':p>=60?'Lkly':p>=30?'Chc':p>=15?'SChc':'';
function weatherOf(h){
  const snowy=h.sky==='snow'||h.sky==='sleet';
  return {rain:snowy?0:h.pop,snow:snowy?h.pop:0,thunder:h.thunder_prob};
}
function hourGrid(r,tz){
  const u=r.units,zone=zoneName(tz,r.rows[0]?.start);
  const ROWS=[
    ['Temperature (°'+u.temperature+')','temp',h=>num(h.temp,0)],['Feels like (°'+u.temperature+')','feels',h=>num(h.apparent_temp,0)],
    ['Surface wind ('+u.wind+')','wind',h=>num(h.wind,0)],['Gust ('+u.wind+')','gust',h=>num(h.gust,0)],
    ['Sky','sky',h=>picture(IMG+'wx/'+skyCode(h.sky,h.start,tz)+'.svg',sky(h.sky)[1],{class:'rs-gridicon',width:'26',height:'26'})],
    ['Precipitation potential (%)','pop',h=>String(h.pop)],['Precipitation ('+u.precipitation+')','precip',h=>num(h.precip)],
    ['Rain','rain',h=>coverWord(weatherOf(h).rain)||'--'],['Snow','snow',h=>coverWord(weatherOf(h).snow)||'--'],['Thunder','thunder',h=>coverWord(weatherOf(h).thunder)||'--']];
  const wrap=el('div',{class:'rs-grids','data-issuance-id':r.issuance.id});
  for(let i=0;i<r.rows.length;i+=24){
    const hours=r.rows.slice(i,i+24),table=el('table',{class:'rs-tabular','data-block':String(i/24)});
    // The date row: one cell per day, as wide as its hours.
    const dateRow=el('tr',{},el('th',{scope:'row',class:'rs-rowname'},'Date'));
    let run=null;
    for(const h of hours){const d=formatter(tz,{month:'2-digit',day:'2-digit'}).format(new Date(h.start));
      if(run&&run.d===d){run.cell.colSpan+=1;}else{run={d,cell:el('th',{scope:'colgroup',class:'rs-datecell'},d)};dateRow.append(run.cell);}}
    const hourRow=el('tr',{},el('th',{scope:'row',class:'rs-rowname'},'Hour ('+zone+')'),hours.map(h=>el('th',{scope:'col'},String(localHour(h.start,tz)).padStart(2,'0'))));
    const body=el('tbody',{},dateRow,hourRow,ROWS.map(([label,k,cell])=>el('tr',{'data-row':k},el('th',{scope:'row',class:'rs-rowname','data-k':k},label),
      hours.map(h=>{const v=cell(h);return el('td',{class:k==='pop'&&h.pop>=50||k==='thunder'&&h.thunder_prob>=30?'rs-hot':''},v);}))));
    table.append(body);wrap.append(el('div',{class:'rs-scroll'},table));
  }
  return wrap;
}
function hourGraph(r,tz){
  const u=r.units,rows=r.rows,n=rows.length;
  const canvas=el('canvas',{class:'rs-graph',role:'img','data-hours':String(n),'aria-label':'Hourly weather graph, '+n+' hours from '+hourOf(rows[0].start,tz)});
  const readout=el('p',{class:'rs-muted rs-readout','aria-live':'polite'});
  let active=-1;
  const M={l:58,r:46,t:30};
  const PANELS=[
    {title:'Temperature (°'+u.temperature+')',h:210,keys:[['temp','#d92d20',[],2.5,'line'],['apparent_temp','#7a5af8',[5,3],1.6,'line']]},
    {title:'Surface wind and gusts ('+u.wind+')',h:150,keys:[['wind','#175cd3',[],2,'line'],['gust','#175cd3',[2,3],1.4,'line']]},
    {title:'Precipitation potential and chance of thunder (%)',h:150,max:100,keys:[['pop','#8cc4f2',[],0,'bar'],['thunder_prob','#e36414',[],2,'line']]},
    {title:'Precipitation amount ('+u.precipitation+')',h:110,keys:[['precip','#2f9e44',[],0,'bar']]},
    {title:'Rain, snow and thunder (chance, likely, definite)',h:92,weather:true,keys:[['weather']]}];
  const tell=i=>{const h=rows[i];if(!h){readout.textContent=(matchMedia('(hover:none)').matches?'Tap':'Point at')+' an hour to read its values.';return;}
    readout.textContent=hourOf(h.start,tz)+': '+temp(h.temp,u)+' (feels like '+temp(h.apparent_temp,u)+'), '+sky(h.sky)[1].toLowerCase()+', '+h.pop+' % chance of precipitation, '+h.thunder_prob+' % of thunder, '+num(h.precip)+' '+u.precipitation+', wind '+num(h.wind,0)+' '+u.wind+' gusting '+num(h.gust,0);};
  const SHADE={rain:['#c9e7c9','#7fc97f','#2e8b2e'],snow:['#cfe0f7','#88b4ea','#3a6fc4'],thunder:['#fde2c3','#f6a65a','#d9530b']};
  function draw(){
    const cssW=Math.max(320,Math.round(canvas.getBoundingClientRect().width||800)),gap=34;
    const panels=PANELS.filter(p=>p.keys.some(([k])=>graphShown.has(k)));
    const cssH=M.t+panels.reduce((s,p)=>s+p.h+gap,0)+10,dpr=Math.min(3,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(cssW*dpr)||canvas.height!==Math.round(cssH*dpr)){canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);}
    const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,cssW,cssH);c.fillStyle='#fff';c.fillRect(0,0,cssW,cssH);
    const w=cssW-M.l-M.r,step=w/n,x=i=>M.l+(i+.5)*step,every=[3,6,12].find(k=>k*step>=34)||12;
    c.font='11px system-ui,-apple-system,"Segoe UI",sans-serif';c.textBaseline='middle';
    const day=iso=>formatter(tz,{weekday:'short',month:'short',day:'numeric'}).format(new Date(iso));
    c.fillStyle='#344054';c.textAlign='left';c.fillText(day(rows[0].start),M.l,12);
    let top=M.t;
    if(!panels.length){c.fillStyle='#98a2b3';c.textAlign='center';c.fillText('Nothing chosen to show',M.l+w/2,M.t+20);}
    for(const p of panels){
      const keys=p.keys.filter(([k])=>graphShown.has(k)),h=p.h;
      c.fillStyle='#1f2937';c.textAlign='left';c.font='600 11px system-ui,-apple-system,"Segoe UI",sans-serif';c.fillText(p.title,M.l,top+8);c.font='11px system-ui,-apple-system,"Segoe UI",sans-serif';
      const y0=top+18,ph=h-18;
      c.strokeStyle='#c9d3dc';c.strokeRect(M.l,y0,w,ph);
      rows.forEach((row,i)=>{if(localHour(row.start,tz)===0&&i>0){c.strokeStyle='#98a7b6';c.beginPath();c.moveTo(M.l+i*step,y0);c.lineTo(M.l+i*step,y0+ph);c.stroke();if(p===panels[0]){c.fillStyle='#344054';c.textAlign='left';c.fillText(day(row.start),M.l+i*step+4,12);}}});
      if(p.weather){
        // Three rows, as the weather service draws them: a cell per hour shaded by chance, likely or definite.
        const names=['rain','snow','thunder'],rh=ph/3;
        names.forEach((k,j)=>{c.fillStyle='#475467';c.textAlign='right';c.fillText(words(k),M.l-6,y0+rh*j+rh/2);
          rows.forEach((row,i)=>{const v=weatherOf(row)[k],lvl=v>=80?2:v>=60?1:v>=30?0:-1;if(lvl<0)return;c.fillStyle=i===active?'#101828':SHADE[k][lvl];c.fillRect(M.l+i*step+1,y0+rh*j+2,step-2,rh-4);});
          if(j)c.strokeStyle='#e4e7ec',c.beginPath(),c.moveTo(M.l,y0+rh*j),c.lineTo(M.l+w,y0+rh*j),c.stroke();});
        top+=h+gap;continue;
      }
      const vals=keys.flatMap(([k])=>rows.map(r=>r[k])).filter(v=>v!==null&&v!==undefined);
      let lo=p.max?0:Math.floor(Math.min(0,...vals)),hi=p.max||Math.ceil(Math.max(1,...vals));
      if(!p.max&&p.keys[0][0]==='temp'&&vals.length){lo=Math.floor(Math.min(...vals))-1;hi=Math.ceil(Math.max(...vals))+1;}
      const y=v=>y0+ph-(v-lo)/(hi-lo||1)*ph;
      const tick=[0.1,0.2,0.5,1,2,5,10,20,25,50].find(t=>(hi-lo)/t<=5)||50;
      c.textAlign='right';
      for(let v=Math.ceil(lo/tick)*tick;v<=hi+1e-9;v+=tick){c.strokeStyle='#eef1f6';c.beginPath();c.moveTo(M.l,y(v));c.lineTo(M.l+w,y(v));c.stroke();c.fillStyle='#667085';c.fillText(String(Math.round(v*10)/10),M.l-6,y(v));}
      for(const [k,color,dash,width,kind] of keys){
        if(kind==='bar'){rows.forEach((row,i)=>{const v=row[k];if(v===null||v===undefined)return;c.fillStyle=i===active?'#3d8fdc':color;c.fillRect(x(i)-step*.36,y(v),step*.72,y0+ph-y(v));});continue;}
        c.save();c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.lineJoin='round';c.beginPath();let on=false;
        rows.forEach((row,i)=>{const v=row[k];if(v===null||v===undefined){on=false;return;}if(on)c.lineTo(x(i),y(v));else{c.moveTo(x(i),y(v));on=true;}});c.stroke();c.restore();
        if(k==='temp')rows.forEach((row,i)=>{if(i%every||row.temp==null)return;c.fillStyle='#7a271a';c.textAlign='center';c.fillText(num(row.temp,0),x(i),y(row.temp)-9);});
      }
      if(active>=0){c.strokeStyle='#101828';c.setLineDash([2,3]);c.beginPath();c.moveTo(x(active),y0);c.lineTo(x(active),y0+ph);c.stroke();c.setLineDash([]);}
      top+=h+gap;
    }
    c.fillStyle='#667085';c.textAlign='center';
    rows.forEach((row,i)=>{if(i%every===0)c.fillText(formatter(tz,{hour:'numeric'}).format(new Date(row.start)).replace(' ','').toLowerCase(),x(i),top-gap+12);});
  }
  const pick=e=>{const b=canvas.getBoundingClientRect(),i=Math.floor((e.clientX-b.left-M.l)/((b.width-M.l-M.r)/n));active=i>=0&&i<n?i:-1;tell(active);draw();};
  canvas.addEventListener('pointermove',pick);canvas.addEventListener('pointerdown',pick);
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;active=-1;tell(-1);draw();});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(canvas.isConnected)draw();}).observe(canvas);
  requestAnimationFrame(()=>{if(canvas.isConnected)draw();});tell(-1);
  const legend=el('p',{class:'rs-legend'},el('span',{},el('i',{'data-k':'temp'}),'Temperature'),el('span',{},el('i',{'data-k':'feels'}),'Feels like'),el('span',{},el('i',{'data-k':'wind'}),'Wind, gusts dashed'),
    el('span',{},el('i',{'data-k':'pop'}),'Precipitation potential'),el('span',{},el('i',{'data-k':'thunder'}),'Chance of thunder'),el('span',{},el('i',{'data-k':'precip'}),'Amount'),
    el('span',{},el('i',{'data-k':'rain'}),'Rain'),el('span',{},el('i',{'data-k':'snow'}),'Snow'),el('span',{},el('i',{'data-k':'tstm'}),'Thunder'));
  return {node:el('div',{class:'rs-graph-wrap'},canvas,legend,readout),draw};
}

// The air-quality forecast of a place, in the forecast page's own layout: today's index as conditions now, the days
// as tiles, the forecast in rows, and the side column with the map, about this forecast and what the index means.
function airBars(rows,tz){
  const W=1080,H=200,c=el('canvas',{class:'rs-airbars',role:'img','aria-label':'Air quality index by day','data-days':String(rows.length),width:String(W*2),height:String(H*2)});
  const g=c.getContext('2d');if(!g)return c;g.scale(2,2);
  const M={l:40,r:16,t:16,b:30},w=W-M.l-M.r,h=H-M.t-M.b,max=Math.max(100,...rows.map(r=>r.aqi)),step=w/Math.max(1,rows.length);
  g.font='11px system-ui,-apple-system,"Segoe UI",sans-serif';g.textBaseline='middle';
  for(const [lo,hi,k] of [[0,50,'good'],[50,100,'moderate'],[100,150,'usg'],[150,200,'unhealthy']]){if(lo>=max)break;g.fillStyle=AQI_COLOUR[k]+'22';g.fillRect(M.l,M.t+h-Math.min(hi,max)/max*h,w,(Math.min(hi,max)-lo)/max*h);}
  g.fillStyle='#667085';g.textAlign='right';for(const v of [0,50,100,150,200,300])if(v<=max)g.fillText(String(v),M.l-6,M.t+h-v/max*h);
  rows.forEach((r,i)=>{const [,k]=aqiBand(r.aqi),bh=r.aqi/max*h;g.fillStyle=AQI_COLOUR[k];g.strokeStyle='#00000033';g.fillRect(M.l+i*step+step*.25,M.t+h-bh,step*.5,bh);g.strokeRect(M.l+i*step+step*.25,M.t+h-bh,step*.5,bh);
    g.fillStyle='#101828';g.textAlign='center';g.fillText(String(r.aqi),M.l+i*step+step/2,M.t+h-bh-9);g.fillStyle='#475467';g.fillText(dayOf(r.date),M.l+i*step+step/2,M.t+h+15);});
  return c;
}
function airView(place,ui){
  const a=aux(ui),saved=savedPlace(ui,place.id),tz=place.timezone,name=saved?.label||place.name;
  const page=el('article',{class:'rs-page rs-air','data-place-id':place.id,'data-mode':'air'});
  const inner=el('div',{class:'rs-inner'},el('p',{class:'rs-muted'},'Loading…'));
  page.append(backButton(),inner);
  (async()=>{
    const airSource=a.preferences?.default_air_source_id;
    const [r,al]=await Promise.all([airSource?ui.call(TOOL.daily,{id:place.id,source_id:airSource}):null,ui.has(TOOL.alerts)?ui.call(TOOL.alerts,{id:place.id}):null]);
    if(!page.isConnected)return;
    const links=el('div',{class:'rs-links rs-links-cols'},modeLink(ui,place,'forecast','7-day forecast for '+name),modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'table','Tabular forecast'));
    const head=el('div',{class:'rs-pointline'},el('span',{},el('strong',{},'Point forecast: '),name+(saved?.label?' ('+place.name+', ':' (')+place.region+')'));
    if(!r||!r.issuance||!r.rows.length){inner.replaceChildren(head,el('h2',{class:'rs-titlebar'},'Air quality forecast for '+name),
      el('p',{class:'rs-muted'},r?'No air-quality forecast for this place from '+r.source.name+'.':'No air-quality source is set in your settings.'),panel('More forecasts','Additional forecasts and information',links));loaded(page);return;}
    const airAlerts=(al?.alerts||[]).filter(x=>live(x)&&x.category==='air_quality').map(x=>({...x,timezone:tz}));
    const today=r.rows[0],[,key,band]=aqiBand(today.aqi),cat=today.category||band;
    const tiles=el('div',{class:'rs-days rs-airdays','data-issuance-id':r.issuance.id},airAlerts.map(x=>hazardTile(ui,x,tz)),r.rows.map(d=>{const [,k,n]=aqiBand(d.aqi);
      return el('div',{class:'rs-day rs-airday','data-date':d.date},el('span',{class:'rs-when'},dayOf(d.date)),el('span',{class:'rs-wxbox'},aqiIcon(k,(d.category||n)+', index '+d.aqi,86)),
        el('span',{class:'rs-aqival'},'AQI '+d.aqi),el('span',{class:'rs-hl'},d.category||n),el('span',{class:'rs-muted'},pollutant(d.pollutant)));}));
    const rowsDetail=el('div',{class:'rs-dfrows'},r.rows.map(d=>{const [,k,n]=aqiBand(d.aqi);return el('div',{class:'rs-dfrow','data-date':d.date},el('b',{},dayOf(d.date)),
      el('span',{},(d.category||n)+', air quality index '+d.aqi+'. Main pollutant '+pollutant(d.pollutant)+'. '+AQI_MEANS[k]));}));
    const scale=el('table',{class:'rs-grid rs-aqiscale'},el('tbody',{},AQI.map(([,k,label,range])=>el('tr',{'data-aqi':k,...(k===key?{'aria-current':'true'}:{})},el('td',{class:'rs-aqicell','data-aqi':k},range),el('td',{},label)))));
    inner.replaceChildren(...[head,el('h2',{class:'rs-titlebar'},'Air quality forecast for '+name),
      airAlerts.length?hazardPanel(ui,airAlerts,tz):null,
      el('section',{class:'rs-panel','aria-label':'Air quality today'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Air quality today at'),name),
        el('div',{class:'rs-body'},el('div',{class:'rs-cond'},el('div',{class:'rs-nowtemp rs-aqi','data-issuance-id':r.issuance.id},aqiIcon(key,'Air quality index '+today.aqi+', '+cat,134),
          el('div',{},el('p',{class:'rs-nowsky'},cat),el('p',{class:'rs-big rs-aqi-badge','data-aqi':key},'AQI '+today.aqi),el('p',{class:'rs-alt'},'Main pollutant '+pollutant(today.pollutant)))),
          definition([['Day',dayOf(today.date)],['Index',String(today.aqi)+' ('+cat+')'],['Main pollutant',pollutant(today.pollutant)],['Source',r.source.name],['Issued',when(r.issuance.issued_at,tz)]]),
          el('div',{class:'rs-links'},el('strong',{},'What it means'),el('span',{},AQI_MEANS[key]))))),
      el('section',{class:'rs-panel','aria-label':'Air quality forecast'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Air quality forecast for'),name),el('div',{class:'rs-body'},tiles,coverageNote(r.coverage,'days',r.rows.length)||'')),
      el('div',{class:'rs-cols'},
        el('div',{class:'rs-col'},panel('Detailed air quality forecast','Detailed air quality forecast',rowsDetail),panel('Index by day','Air quality index by day',airBars(r.rows,tz)),panel('More forecasts','Additional forecasts and information',links)),
        el('div',{class:'rs-col'},panel('Map','Map of '+place.region,regionMap(place.region,{alerts:airAlerts,places:[place],current:place.id,onPlace:id=>openPlace(ui,id,'air')})),
          panel('About this forecast','About this forecast',definition([['Place',name+(saved?.label?' ('+place.name+')':'')],['Area',place.region],['Source',r.source.name],['Issued',when(r.issuance.issued_at,tz)],
            ['Forecast valid',dayOf(r.rows[0].date)+' – '+dayOf(r.rows[r.rows.length-1].date)]])),
          panel('What the index means','What the index means',scale)))].filter(Boolean));
    loaded(page);
  })().catch(ui.error);
  return page;
}

function coverageNote(c,unit,shown){
  if(!c||!c.missing?.length)return null;
  if(c.reason==='no_issuance')return el('p',{class:'rs-muted'},'This source has no forecast for this place.');
  return el('p',{class:'rs-muted'},shown===undefined?'This forecast does not reach '+c.missing.length+' of the '+unit+' asked for.':'This forecast reaches '+shown+' of the '+(shown+c.missing.length)+' '+unit+' asked for.');
}
function hourTable(r,tz){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no forecast for this place. Another source may have one.');
  const u=r.units,table=el('table',{class:'rs-table','data-issuance-id':r.issuance.id},el('thead',{},el('tr',{},['Time','Sky','Temp','Feels like','Rain','Thunder','Precip.','Wind','Gusts'].map(h=>el('th',{scope:'col',class:h==='Sky'?'rs-left':''},h)))));
  const body=el('tbody');
  for(const h of r.rows){const [,label]=sky(h.sky);
    body.append(el('tr',{'data-start':h.start},el('td',{},hourOf(h.start,tz)),el('td',{class:'rs-left'},picture(IMG+'wx/'+skyCode(h.sky,h.start,tz)+'.svg','',{class:'rs-gridicon',width:'20',height:'20'}),' '+label),el('td',{},temp(h.temp,u)),el('td',{},temp(h.apparent_temp,u)),
      el('td',{class:h.pop>=50?'rs-hot':''},h.pop+' %'),el('td',{class:h.thunder_prob>=20?'rs-hot':''},h.thunder_prob+' %'),el('td',{},num(h.precip)+' '+u.precipitation),
      el('td',{},num(h.wind,0)+' '+u.wind),el('td',{},num(h.gust,0)+' '+u.wind)));}
  table.append(body);
  return el('div',{},el('div',{class:'rs-scroll'},table),coverageNote(r.coverage,'hours',r.rows.length));
}
function airTable(r){
  if(!r.issuance)return el('p',{class:'rs-muted'},'No air-quality forecast for this place from '+r.source.name+'.');
  const today=r.rows[0];
  if(!today)return el('p',{class:'rs-muted'},'No air-quality value for these days.');
  const [,key,name]=aqiBand(today.aqi);
  const days=el('div',{class:'rs-aqi-days'},r.rows.map(d=>{const [,k,n]=aqiBand(d.aqi);return el('div',{class:'rs-aqi-day','data-date':d.date},el('strong',{},dayOf(d.date)),
    el('span',{},el('b',{'data-aqi':k},String(d.aqi)),d.category||n),el('span',{class:'rs-muted'},'Main pollutant '+pollutant(d.pollutant)));}));
  return el('div',{'data-issuance-id':r.issuance.id},el('div',{class:'rs-aqi'},aqiIcon(key,'',58),el('div',{class:'rs-aqi-badge','data-aqi':key,role:'img','aria-label':'Air quality index '+today.aqi+', '+(today.category||name)},String(today.aqi),el('small',{},today.category||name)),
      el('div',{},el('strong',{},dayOf(today.date)+': '+(today.category||name)),el('p',{class:'rs-muted'},'Main pollutant '+pollutant(today.pollutant)+' · '+r.source.name+', issued '+when(r.issuance.issued_at,r.place.timezone)))),
    days,coverageNote(r.coverage,'days',r.rows.length));
}

// ---- an alert: the product as the weather service prints it, its zones on the map, and its messages ------------
const wrapText=(text,width=69,indent='')=>{const out=[];let line='';for(const w of String(text).split(/\s+/).filter(Boolean)){if(line&&(line+' '+w).length>width){out.push(line);line=indent+w;}else line=line?line+' '+w:w;}if(line)out.push(line);return out.join('\n');};
function productText(a,m,tz){
  const up=s=>String(s||'').toUpperCase(),zones=a.zone_ids.map(zoneTitle);
  const places=a.affected_places.map(p=>p.name);
  const lines=[up(m.type==='cancel'?(m.event||a.event)+' cancelled':m.event||a.event),a.source.name,productTime(m.sent_at,tz),'',zones.join('-')+'-'];
  if(places.length)lines.push(wrapText('Including the places of '+places.join(', ')));
  lines.push(productTime(m.sent_at,tz),'','...'+up(m.headline||a.event)+'...','');
  if(m.type==='cancel'){if(m.description)lines.push(wrapText(m.description),'');}
  else{
    if(m.description)lines.push(wrapText('* WHAT...'+m.description,69,'  '),'');
    lines.push(wrapText('* WHERE...'+zones.join(', ')+'.',69,'  '),'');
    if(m.onset)lines.push(wrapText('* WHEN...'+span(m.onset,m.ends,tz)+'.',69,'  '),'');
    lines.push(wrapText('* SEVERITY...'+words(m.severity||a.severity)+'. Urgency '+(m.urgency||a.urgency)+', certainty '+(m.certainty||a.certainty)+'.',69,'  '),'');
    if(m.instruction)lines.push('PRECAUTIONARY/PREPAREDNESS ACTIONS...','',wrapText(m.instruction),'');
  }
  lines.push('$$');
  return lines.join('\n');
}
function alertDetail(ui){
  const id=state.alert,known=(aux(ui).alerts||[]).find(a=>a.id===id);
  if(!known)return el('div',{},backButton(),empty('No alert selected','Choose an alert to read its messages.'));
  const page=el('article',{class:'rs-page rs-product','data-alert-id':id},backButton(),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.alert,{id}),a=r.alert,tz=known.timezone;
    if(state.alert!==id||!page.isConnected)return;
    const actions=el('div',{class:'rs-toolbar'});
    if(live(a)&&!a.acknowledged&&ui.has(TOOL.acknowledge))actions.append(button('Acknowledge',e=>acknowledge(ui,a,e.currentTarget),true));
    if(a.acknowledged)actions.append(chip('Acknowledged','good'));
    const order=new Map(a.messages.map((m,i)=>[m.message_id,i+1])),kindOf=m=>m.type==='alert'?'the alert as issued':m.type==='update'?'an update':'the cancellation';
    const ackText=x=>{const m=a.messages.find(y=>y.message_id===x.message_id);return 'Message '+order.get(x.message_id)+' of '+a.messages.length+(m?' ('+kindOf(m)+', sent '+when(m.sent_at,tz)+')':'')+'; acknowledged '+when(x.acknowledged_at,tz);};
    const newest=[...a.messages].reverse();
    const messages=el('ol',{class:'rs-thread'},newest.map((m,i)=>el('li',{class:'rs-message','data-message-id':m.message_id},
      el('h4',{},i?((m.type==='alert'?'Issued':m.type==='update'?'Update':'Cancelled')+', sent '+when(m.sent_at,tz)):(m.type==='alert'?'The product as issued':m.type==='update'?'The latest update':'The cancellation')+', sent '+when(m.sent_at,tz)),
      el('pre',{class:'rs-product-text'},productText(a,m,tz)))));
    const saved=a.affected_places.filter(p=>p.saved).map(p=>p.label||p.name);
    const region=ZONE[a.zone_ids.find(z=>ZONE[z])]?.region;
    const where=el('section',{class:'rs-panel','aria-label':'Where it applies'},el('h3',{class:'rs-panel-head'},'Where it applies'),el('div',{class:'rs-body'},
      region?regionMap(region,{alerts:[a],places:(aux(ui).saved||[]).filter(p=>p.region===region),onPlace:pid=>openPlace(ui,pid)}):null,
      el('p',{class:'rs-muted'},a.zone_ids.length+' forecast zone'+(a.zone_ids.length===1?'':'s')+': '+a.zone_ids.map(zoneTitle).join(', ')+'. The places Rainshadow knows in '+(a.zone_ids.length===1?'it':'them')+':'),
      el('ul',{class:'rs-where'},a.affected_places.map(p=>el('li',{...(p.saved?{'data-saved':''}:{})},p.saved?(p.label||p.name)+(p.label?' ('+p.name+')':'')+' · saved':p.name)))));
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('h2',{},'Watches, Warnings & Advisories'),
        el('p',{},(a.message_count===1?'One message':a.message_count+' messages')+' issued by '+a.source.name+' for: '+(saved.join(', ')||a.affected_places.map(p=>p.name).join(', ')))),
      el('div',{class:'rs-cols'},
        el('div',{class:'rs-col'},el('h3',{class:'rs-product-name'},swatch(a),a.event),el('div',{class:'rs-chips'},chip(a.severity),chip(a.status),chip(a.urgency,'quiet'),chip(a.certainty,'quiet')),actionBar(actions),
          el('h3',{class:'rs-sub'},'Messages, newest first'),messages),
        el('div',{class:'rs-col'},where,panel('About this product','About this product',definition([['In effect',span(a.onset,a.ends,tz)],['Kind',words(a.category)],['Messages',String(a.message_count)],
          ['Acknowledged',a.acknowledgements.length?a.acknowledgements.map(ackText).join('; '):'Not yet']])))));
    loaded(page);
  })().catch(e=>{if(page.isConnected){page.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));}});
  return page;
}
async function acknowledge(ui,alert,node){
  node.disabled=true;
  try{
    // Read the thread again: a newer message would need reading before it can be acknowledged.
    const fresh=await ui.call(TOOL.alert,{id:alert.id});
    if(fresh.alert.latest_message_id!==alert.latest_message_id)throw Object.assign(Error('A newer message arrived for this alert. Read it before acknowledging.'),{code:'stale_message'});
    await quickWrite(ui,'ack:'+alert.id+':'+alert.latest_message_id,TOOL.acknowledge,{id:alert.id,message_id:alert.latest_message_id},fresh.version);
    await ui.refresh();say('Alert acknowledged.');
  }catch(e){ui.error(humane(e));node.disabled=false;}
}

const VARIABLES={pop:['Chance of rain',['%']],thunder_prob:['Chance of thunder',['%']],precip:['Precipitation in an hour',['mm','in']],wind_gust:['Wind gusts',['km/h','mph']],
  wind_speed:['Wind speed',['km/h','mph']],temp:['Temperature',['C','F']],apparent_temp:['Feels-like temperature',['C','F']],aqi:['Air quality index',['index']],alert:['An alert',[]]};
const conditionText=c=>c.variable==='alert'?'An alert about '+(c.category&&c.category!=='any'?words(c.category):'anything')+', '+(c.min_severity||'minor')+' or worse'
  :VARIABLES[c.variable][0]+' '+(c.op==='lte'?'≤':'≥')+' '+c.value+(c.unit==='%'?' %':c.unit==='index'?'':' '+(c.unit==='C'||c.unit==='F'?'°'+c.unit:c.unit));
function matchText(m,tz){
  if(m.alert_id)return 'an alert ('+m.severity+', '+words(m.category).toLowerCase()+')';
  return (m.start?hourOf(m.start,tz):dayOf(m.date))+': '+m.value+(m.unit==='%'?' %':m.unit==='index'?'':' '+m.unit);
}
function watchDetail(ui){
  const id=state.watch,known=(aux(ui).watches||[]).find(w=>w.id===id);
  if(!known)return el('div',{},backButton(),empty('No watch selected','Choose a watch, or create one for a saved place.'));
  const page=el('article',{class:'rs-page rs-watchpage','data-watch-id':id},backButton(),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.watch,{id}),w=r.watch,tz=w.place.timezone,ev=w.evaluation;
    if(state.watch!==id||!page.isConnected)return;
    const actions=el('div',{class:'rs-toolbar'});
    if(openWatch(w)&&ui.has(TOOL.edit))actions.append(button('Edit watch',()=>watchDialog(ui,{watch:w}).catch(ui.error)));
    if(openWatch(w)&&ui.has(TOOL.cancel))actions.append(button('Cancel watch',()=>cancelWatch(ui,w).catch(ui.error)));
    // The conditions as the rows of a detailed forecast: what is watched for, then what the latest evaluation found.
    const conditions=el('div',{class:'rs-dfrows rs-conditions'});
    w.conditions.forEach((c,i)=>{const result=ev.conditions.find(x=>x.index===i);
      conditions.append(el('div',{class:'rs-dfrow','data-condition':String(i)},el('b',{},conditionText(c)),
        el('span',{},result?(result.evaluable?chip(result.met?'met':'not met',result.met?'bad':'good'):chip('cannot tell yet','warn')):null,' ',
          result?.matches?.length?'Matched: '+result.matches.slice(0,6).map(m=>matchText(m,tz)).join(' · ')+(result.matches.length>6?' …':''):result?.evaluable?'No hour or day of the window matches.':'')));});
    const rowsOf=pairs=>el('div',{class:'rs-dfrows'},pairs.filter(Boolean).map(([k,v])=>el('div',{class:'rs-dfrow'},el('b',{},k),el('span',{},v))));
    const notices=(aux(ui).notices||[]).filter(n=>n.object.type==='watch'&&n.object.id===w.id);
    const cause=ev.cause,place=savedPlace(ui,w.place.id)||w.place;
    const status=ev.status==='triggered'?el('section',{class:'rs-hazardpanel','aria-label':'Watch result'},el('h3',{},'Watch triggered'),el('ul',{},el('li',{},'A condition of this watch is met for '+placeTitle(place)+', '+span(w.start,w.end,tz)+'.')))
      :el('p',{class:'rs-calm','aria-label':'Watch result'},el('strong',{},words(ev.status)),ev.status==='clear'?' · no condition is met in this window yet.':ev.status==='no_data'?' · the forecast does not reach this window yet.':'');
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('p',{class:'rs-kicker'},'Watch'),el('h2',{},w.label||'Watch at '+w.place.name),el('p',{},go(placeTitle(place),placeHref(w.place.id),()=>openPlace(ui,w.place.id)),' · '+span(w.start,w.end,tz))),
      el('div',{class:'rs-chips'},chip(w.status)),actionBar(actions),status,
      el('div',{class:'rs-cols'},
        el('div',{class:'rs-col'},panel('Conditions','Conditions (any one is enough)',conditions),
          panel('Latest evaluation','Latest evaluation',rowsOf([
            ['Status',words(ev.status)],['Evaluated',when(ev.evaluated_at,tz)],
            ['Because of',cause.kind==='create'?'The watch was created':cause.kind==='update'?'The watch was changed':cause.kind==='forecast.issued'?'A new forecast was issued':cause.kind.startsWith('alert')?'An alert message arrived':cause.kind==='clock'?'Time passed':words(cause.kind)],
            w.conditions.some(c=>c.variable!=='aqi'&&c.variable!=='alert')?['Forecast used',ev.issuance?sourceName(ui,w.source_id)+', issued '+when(ev.issuance.issued_at,tz):'None yet']:null,
            w.aq_source_id?['Air quality used',ev.aq_issuance?sourceName(ui,w.aq_source_id)+(ev.aq_issuance.issued_at?', issued '+when(ev.aq_issuance.issued_at,tz):''):'None yet']:null,
            ev.hours.considered||ev.hours.missing.length?['Hours checked',ev.hours.considered+(ev.hours.missing.length?' ('+ev.hours.missing.length+' not covered)':'')]:null,
            ev.dates.considered?['Days checked',String(ev.dates.considered)+(ev.dates.missing.length?' ('+ev.dates.missing.length+' not covered)':'')]:null])),
          panel('More about this place','Additional forecasts and information',el('div',{class:'rs-links rs-links-cols'},modeLink(ui,place,'forecast','7-day forecast for '+placeTitle(place)),
            modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'table','Tabular forecast'),modeLink(ui,place,'air','Air quality forecast')))),
        el('div',{class:'rs-col'},panel('Map','Map of '+(place.region||''),regionMap(place.region,{places:[place],current:place.id,onPlace:pid=>openPlace(ui,pid)}),
            el('p',{class:'rs-muted rs-small'},'The pin marks '+placeTitle(place)+'.')),
          panel('About this watch','About this watch',definition([['Place',placeTitle(place)],['Window',span(w.start,w.end,tz)],['Forecast from',sourceName(ui,w.source_id)],
            ['Created',when(w.created_at,tz)],w.updated_at?['Changed',when(w.updated_at,tz)]:null,w.cancelled_at?['Cancelled',when(w.cancelled_at,tz)]:null,
            w.linked_object?['Linked to','An item in '+words(w.linked_object.app_id)]:null])),
          resourcesPanel(ui,place,placeTitle(place)),
          panel('Notices from this watch','Notices from this watch',notices.length?el('ul',{class:'rs-placelinks'},notices.map(n=>el('li',{},go(n.title,'/notices/'+encodeURIComponent(n.id),()=>showNotice(ui,n.id)),el('small',{},when(n.created_at,accountZone(ui))))))
            :el('p',{class:'rs-muted'},'No notice from this watch yet: a notice is written when its result changes.')))));
    loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
}
function noticeDetail(ui){
  const n=(aux(ui).notices||[]).find(x=>x.id===state.notice);
  if(!n)return el('div',{},backButton(),empty('No notice selected','Choose a notice to read it.'));
  const tz=accountZone(ui),places=n.place_ids.map(id=>placeTitle(savedPlace(ui,id)||{name:id})).join(', ');
  const open=n.object.type==='alert'?button('Open alert',()=>showAlert(ui,n.object.id),true):button('Open watch',()=>showWatch(ui,n.object.id),true);
  return loaded(el('article',{class:'rs-page rs-noticepage','data-notice-id':n.id},backButton(),el('header',{class:'rs-head'},el('p',{class:'rs-kicker'},'Notice'),el('h2',{},n.title),el('p',{},'Written '+when(n.created_at,tz))),
    el('div',{class:'rs-chips'},chip(n.kind.replace('.',' ')),n.state==='held'?chip('Held for quiet hours','warn'):chip('Delivered','quiet'),n.severity?chip(n.severity):null),
    panel('The notice as sent','The notice as sent',el('pre',{class:'rs-product-text'},n.title+'\n\n'+wrapText(n.body))),actionBar(el('div',{class:'rs-toolbar'},open)),
    panel('Delivery','Delivery',definition([['Places',places],['Delivery',n.state==='held'?'Held for quiet hours until '+when(n.release_at,tz):'Delivered '+when(n.release_at,tz)],['Email copy',n.email_copy?'Sent to your email too':'Not emailed']]))));
}

// ---- settings ------------------------------------------------------------------------------------
function settingsView(ui){
  const page=el('article',{class:'rs-page','data-settings':''},el('header',{class:'rs-head'},el('h2',{},'Settings'),el('p',{},'Units, default sources, quiet hours and email copies of notices.')),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.preferences,{}),p=r.preferences,write=writer(ui,r.version),sources=aux(ui).sources||[];
    if(!page.isConnected)return;
    const editable=ui.has(TOOL.settings);
    const units=select('units',[['metric','Metric (°C, km/h, mm)'],['us','US (°F, mph, in)']],p.units);
    const source=select('default_source_id',sources.filter(s=>s.kind==='weather').map(s=>[s.id,s.name]),p.default_source_id);
    const airSource=select('default_air_source_id',[['','None'],...sources.filter(s=>s.kind==='air_quality').map(s=>[s.id,s.name])],p.default_air_source_id||'');
    const zone=el('input',{type:'text','data-field':'timezone',value:p.timezone,maxlength:'64',list:'rs-zones'});
    let known=[];try{known=Intl.supportedValuesOf('timeZone');}catch{}
    const zones=el('datalist',{id:'rs-zones'},[...new Set([p.timezone,...(aux(ui).saved||[]).map(x=>x.timezone).filter(Boolean),...known])].map(z=>el('option',{value:z})));
    const quiet=el('input',{type:'checkbox','data-field':'quiet_hours.enabled'});quiet.checked=p.quiet_hours.enabled;
    const from=el('input',{type:'time','data-field':'quiet_hours.start',value:p.quiet_hours.start,step:'60'}),to=el('input',{type:'time','data-field':'quiet_hours.end',value:p.quiet_hours.end,step:'60'});
    const email=el('input',{type:'checkbox','data-field':'email_notices'});email.checked=p.email_notices;
    for(const input of [units,source,airSource,zone,quiet,from,to,email])input.disabled=!editable;
    const error=el('p',{role:'alert',class:'form-error rs-error'}),save=el('button',{type:'submit',class:'primary'},'Save settings');
    const form=el('form',{class:'rs-settings','aria-label':'Settings'},
      el('fieldset',{},el('legend',{},'Display'),field('Units',units),field('Time zone for notices and quiet hours',zone,'Start typing a city, for example Denver. Forecast times always use each place’s own zone.'),zones),
      el('fieldset',{},el('legend',{},'Default sources'),field('Weather forecasts',source),field('Air quality',airSource)),
      el('fieldset',{},el('legend',{},'Quiet hours'),el('label',{class:'rs-check'},quiet,'Hold notices that are not urgent during quiet hours'),el('div',{class:'rs-pair'},field('From',from),field('Until',to)),
        el('p',{class:'rs-muted'},p.in_quiet_hours?'Quiet hours are on now.':'Quiet hours are not on now.')),
      el('fieldset',{},el('legend',{},'Email'),el('label',{class:'rs-check'},email,'Send an email copy of each notice')),
      error,editable?el('div',{class:'form-actions'},save):el('p',{class:'rs-muted'},'Changing settings is not allowed for this account and policy.'));
    form.addEventListener('submit',async event=>{
      event.preventDefault();save.disabled=true;error.textContent='';delete error.dataset.code;
      try{
        const patch={};
        if(units.value!==p.units)patch.units=units.value;
        if(source.value!==p.default_source_id)patch.default_source_id=source.value;
        if((airSource.value||null)!==(p.default_air_source_id||null))patch.default_air_source_id=airSource.value||null;
        if(zone.value.trim()!==p.timezone)patch.timezone=zone.value.trim();
        const q={};if(quiet.checked!==p.quiet_hours.enabled)q.enabled=quiet.checked;if(from.value!==p.quiet_hours.start)q.start=from.value;if(to.value!==p.quiet_hours.end)q.end=to.value;
        if(Object.keys(q).length)patch.quiet_hours=q;
        if(email.checked!==p.email_notices)patch.email_notices=email.checked;
        if(!Object.keys(patch).length)throw Object.assign(Error('No changes to save.'),{code:'no_changes'});
        await write(TOOL.settings,{patch});
        await ui.refresh();say('Settings saved.');
      }catch(e){const h=humane(e);error.textContent=h.message;error.dataset.code=h.code||'request_failed';save.disabled=false;}
    });
    page.replaceChildren(page.firstChild,form);loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
}

// ---- place forms -------------------------------------------------------------------------------------
function ruleFields(rule={categories:CATEGORIES,min_severity:'moderate',paused:false},withPause){
  const boxes=CATEGORIES.map(c=>{const b=el('input',{type:'checkbox',value:c,'data-field':'alert_rule.categories'});b.checked=rule.categories.includes(c);return [c,b];});
  const severity=select('alert_rule.min_severity',SEVERITY.map(s=>[s,words(s)+' or worse']),rule.min_severity);
  const paused=el('input',{type:'checkbox','data-field':'alert_rule.paused'});paused.checked=!!rule.paused;
  const node=el('fieldset',{},el('legend',{},'Alerts for this place'),el('div',{class:'rs-checks'},boxes.map(([c,b])=>el('label',{},b,words(c)))),field('Only alerts that are at least',severity),
    withPause?el('label',{class:'rs-check'},paused,'Pause alerts for this place'):null);
  return {node,read:()=>({categories:boxes.filter(([,b])=>b.checked).map(([c])=>c),min_severity:severity.value,...(withPause?{paused:paused.checked}:{})})};
}
async function addPlace(ui,{query:initial='',choose=null}={}){
  const base=await ui.call(TOOL.places,{}),write=writer(ui,base.version);
  let chosen=null;
  const query=el('input',{type:'search','data-field':'query',maxlength:'100',placeholder:'Town, lake, pass or region',value:initial}),results=el('div',{class:'rs-results',role:'radiogroup','aria-label':'Places found'});
  const label=el('input',{type:'text','data-field':'label',maxlength:'80',placeholder:'For example: Mom\'s house'}),rule=ruleFields(undefined,false);
  const find=async()=>{
    const q=query.value.trim();results.replaceChildren();chosen=null;if(!q)return;
    const r=await ui.call(TOOL.search,{query:q,limit:10});
    if(!r.places.length)results.append(el('p',{class:'rs-muted'},'No place matches “'+q+'”.'));
    for(const p of r.places){const radio=el('input',{type:'radio',name:'rs-place',value:p.id,disabled:p.saved});radio.addEventListener('change',()=>{chosen=p.id;});
      if(choose===p.id&&!p.saved){radio.checked=true;chosen=p.id;}
      results.append(el('label',{'data-result-id':p.id},radio,el('span',{},el('strong',{},p.name),' · '+p.region+(p.saved?' · already saved as '+p.label:''))));}
  };
  const d=dialog('Add place','Save place',async()=>{
    if(!chosen)d.fail('Choose a place from the search results.');
    const r=rule.read(),args={id:chosen,alert_rule:{categories:r.categories,min_severity:r.min_severity}};
    if(label.value.trim())args.label=label.value.trim();
    const result=await write(TOOL.save,args);
    state.q='';mode.set(result.id||chosen,'forecast');setView('detail');await ui.refresh(result.id||chosen);if(ui.selected?.id!==(result.id||chosen))await ui.select(result.id||chosen);toTop();say('Place saved.');
  });
  const goBtn=button('Search',()=>find().catch(e=>{d.error.textContent=e.message;}));
  query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();goBtn.click();}});
  d.body.append(el('div',{class:'rs-pair'},field('Find a place',query),el('div',{},goBtn)),results,field('Your name for it (optional)',label),rule.node);
  if(initial)await find().catch(e=>{d.error.textContent=e.message;});
  (initial?label:query).focus();
}
async function editPlace(ui,place){
  const base=await ui.call(TOOL.places,{}),current=base.places.find(p=>p.id===place.id);
  if(!current)throw Object.assign(Error('This place is no longer saved. Refresh the page.'),{code:'not_found'});
  const write=writer(ui,base.version),label=el('input',{type:'text','data-field':'label',maxlength:'80',value:current.label||''}),rule=ruleFields(current.alert_rule,true);
  const d=dialog('Edit '+(current.label||current.name),'Save changes',async()=>{
    // Only what changed is sent: a task may allow changing the alert rule but not the label.
    const patch={},r=rule.read(),was=current.alert_rule,changed={};
    if(label.value.trim()&&label.value.trim()!==(current.label||''))patch.label=label.value.trim();
    if(!sameJson([...r.categories].sort(),[...was.categories].sort()))changed.categories=r.categories;
    if(r.min_severity!==was.min_severity)changed.min_severity=r.min_severity;
    if(r.paused!==was.paused)changed.paused=r.paused;
    if(Object.keys(changed).length)patch.alert_rule=changed;
    if(!Object.keys(patch).length)d.fail('No changes to save.','no_changes');
    await write(TOOL.update,{id:current.id,patch});
    await ui.refresh(current.id);say('Place updated.');
  });
  d.body.append(el('p',{class:'rs-muted'},current.name+' · '+current.region),field('Your name for it',label),rule.node);
}
async function togglePause(ui,place,node){
  node.disabled=true;
  try{
    const base=await ui.call(TOOL.places,{}),current=base.places.find(p=>p.id===place.id);
    if(!current||current.alert_rule.paused!==place.alert_rule.paused)throw Object.assign(Error('This place changed. Refresh before trying again.'),{code:'stale_version'});
    const paused=!current.alert_rule.paused;
    await quickWrite(ui,'pause:'+place.id+':'+paused,TOOL.update,{id:place.id,patch:{alert_rule:{paused}}},base.version);
    await ui.refresh(place.id);say(paused?'Alerts paused for this place.':'Alerts resumed for this place.');
  }catch(e){ui.error(humane(e));node.disabled=false;}
}
async function removePlace(ui,place){
  const base=await ui.call(TOOL.places,{}),write=writer(ui,base.version);
  const d=dialog('Remove '+(place.label||place.name)+'?','Remove place',async()=>{
    try{await write(TOOL.remove,{id:place.id});}
    catch(e){
      // Name the watches that keep the place, as the page lists them.
      const open=e.code==='place_in_use'&&ui.has(TOOL.watches)?((await ui.call(TOOL.watches,{}).catch(()=>null))?.watches||[]).filter(w=>w.place.id===place.id&&openWatch(w)):[];
      if(open.length)throw Object.assign(Error('Still watched: '+open.map(w=>'“'+(w.label||'Watch')+'”, '+span(w.start,w.end,w.place.timezone)).join('; ')+'. Cancel '+(open.length>1?'those watches':'that watch')+' first, or remove the place after '+(open.length>1?'they end':'it ends')+'.'),{code:e.code,plain:true});
      throw e;
    }
    setView('list');await ui.refresh();say('Place removed.');});
  d.body.append(el('p',{},'It leaves your saved places. Earlier notices and ended watches stay in your history. A place with an open watch cannot be removed.'));
}

// ---- watch forms -------------------------------------------------------------------------------------
function conditionRow(c,prefs,onRemove){
  const metric=prefs?.units!=='us';
  const variable=select('condition.variable',Object.entries(VARIABLES).map(([k,[l]])=>[k,l]),c.variable);variable.setAttribute('aria-label','Watch for');
  const op=select('condition.op',[['gte','at least'],['lte','at most']],c.op||'gte');op.setAttribute('aria-label','Comparison');
  const value=el('input',{type:'number',step:'any','data-field':'condition.value','aria-label':'Value'});if(c.value!==undefined)value.value=String(c.value);
  const unit=el('select',{'data-field':'condition.unit','aria-label':'Unit'});
  const category=select('condition.category',[['any','Any alert'],...CATEGORIES.map(x=>[x,words(x)])],c.category||'any');category.setAttribute('aria-label','Alert about');
  const severity=select('condition.min_severity',SEVERITY.map(s=>[s,words(s)+' or worse']),c.min_severity||'moderate');severity.setAttribute('aria-label','Alert severity');
  const numeric=el('div',{class:'rs-pair'},field('Is',op),field('Value',value)),alertBits=el('div',{class:'rs-pair'},field('About',category),field('Severity',severity));
  const unitField=field('Unit',unit),remove=button('Remove',()=>onRemove(node),false,{'aria-label':'Remove condition'});
  const node=el('div',{class:'rs-condition','data-condition-row':''},field('Watch for',variable),numeric,unitField,alertBits,remove);
  const sync=(keep)=>{
    const v=variable.value,isAlert=v==='alert',units=VARIABLES[v][1];
    numeric.hidden=isAlert;unitField.hidden=isAlert||units.length<2;alertBits.hidden=!isAlert;
    const fallback=units.find(u=>metric?['C','km/h','mm','%','index'].includes(u):['F','mph','in','%','index'].includes(u))||units[0];
    unit.replaceChildren(...units.map(u=>el('option',{value:u},u==='C'||u==='F'?'°'+u:u)));
    unit.value=keep&&units.includes(c.unit)?c.unit:fallback;
  };
  variable.addEventListener('change',()=>sync(false));sync(true);
  return {node,read:()=>{
    if(variable.value==='alert')return {variable:'alert',category:category.value,min_severity:severity.value};
    if(value.value==='')throw Object.assign(Error('Every condition needs a value.'),{code:'invalid_input'});
    return {variable:variable.value,op:op.value,value:Number(value.value),unit:unit.value||VARIABLES[variable.value][1][0]};
  }};
}
async function watchDialog(ui,{watch=null,placeId=null}){
  const a=aux(ui),prefs=a.preferences;
  // The form is based on what the App holds now; its version is what the write expects.
  const base=watch?await ui.call(TOOL.watch,{id:watch.id}):await ui.call(TOOL.places,{});
  const current=watch?base.watch:null,places=watch?[]:base.places;
  if(!watch&&!places.length)throw Object.assign(Error('Save a place before creating a watch.'),{code:'not_found'});
  const write=writer(ui,base.version),weather=(a.sources||[]).filter(s=>s.kind==='weather'),air=(a.sources||[]).filter(s=>s.kind==='air_quality');
  const place=select('id',places.map(p=>[p.id,placeTitle(p)]),placeId||places[0]?.id);place.setAttribute('aria-label','Place');
  const zoneOf=()=>watch?current.place.timezone:places.find(p=>p.id===place.value).timezone;
  const label=el('input',{type:'text','data-field':'label',maxlength:'80',value:current?.label||'',placeholder:'For example: Saturday hike'});
  const start=el('input',{type:'datetime-local','data-field':'start',step:'60'}),end=el('input',{type:'datetime-local','data-field':'end',step:'60'});
  const zoneNote=el('small',{});
  const source=select('source_id',weather.map(s=>[s.id,s.name]),current?.source_id||prefs?.default_source_id);source.setAttribute('aria-label','Weather source');
  const airSource=select('aq_source_id',air.map(s=>[s.id,s.name]),current?.aq_source_id||prefs?.default_air_source_id||air[0]?.id);airSource.setAttribute('aria-label','Air-quality source');
  const airField=field('Air-quality source',airSource,'Used by the air quality condition.');
  const rows=el('div',{class:'rs-conditions-edit'}),conditions=[];
  const refreshAir=()=>{airField.hidden=!conditions.some(c=>c.node.querySelector('[data-field="condition.variable"]').value==='aqi');};
  const addRow=c=>{const r=conditionRow(c,prefs,node=>{if(conditions.length===1)return;conditions.splice(conditions.findIndex(x=>x.node===node),1);node.remove();refreshAir();});
    conditions.push(r);rows.append(r.node);r.node.querySelector('[data-field="condition.variable"]').addEventListener('change',refreshAir);refreshAir();};
  const setTimes=()=>{const tz=zoneOf();zoneNote.textContent='Local time at the place: '+zoneName(tz,a.now)+' ('+tz+').';};
  if(current){const tz=current.place.timezone;start.value=isoToWall(current.start,tz);end.value=isoToWall(current.end,tz);current.conditions.forEach(addRow);}
  else{
    const tz=zoneOf(),now=a.now?isoToWall(a.now,tz):null;
    if(now){const next=addHours(now.slice(0,14)+'00',2,tz);start.value=next;end.value=addHours(next,3,tz);}
    addRow({variable:'pop',op:'gte',value:40,unit:'%'});
  }
  place.addEventListener('change',()=>{
    // Keep the typed wall times; they are read in the newly chosen place's zone.
    setTimes();
  });
  setTimes();
  const title=current?'Edit watch':'New watch';
  const d=dialog(title,current?'Save changes':'Create watch',async()=>{
    const tz=zoneOf(),s=wallToIso(start.value,tz),e=wallToIso(end.value,tz);
    if(!s||!e)d.fail('Enter a start and an end.');
    const list=conditions.map(c=>c.read()),hasAqi=list.some(c=>c.variable==='aqi');
    if(!current){
      const args={id:place.value,start:s,end:e,conditions:list,source_id:source.value};
      if(label.value.trim())args.label=label.value.trim();
      if(hasAqi&&airSource.value)args.aq_source_id=airSource.value;
      const result=await write(TOOL.create,args);
      state.watch=result.watch?.id||result.id;
    }else{
      // Only edited fields are sent; times that name the same instant are unchanged.
      const patch={};
      if(label.value.trim()&&label.value.trim()!==(current.label||''))patch.label=label.value.trim();
      if(Date.parse(s)!==Date.parse(current.start))patch.start=s;
      if(Date.parse(e)!==Date.parse(current.end))patch.end=e;
      if(!sameJson(list,current.conditions))patch.conditions=list;
      if(source.value!==current.source_id)patch.source_id=source.value;
      if(hasAqi&&airSource.value&&airSource.value!==current.aq_source_id)patch.aq_source_id=airSource.value;
      if(!Object.keys(patch).length)d.fail('No changes to save.','no_changes');
      await write(TOOL.edit,{id:current.id,patch});
      state.watch=current.id;
    }
    await ui.refresh();await openIn(ui,'watches');say(current?'Watch updated.':'Watch created.');
  });
  d.body.append(current?el('p',{class:'rs-muted'},placeTitle(savedPlace(ui,current.place.id)||current.place)):field('Place',place),
    field('Name (optional)',label),el('div',{class:'rs-pair'},field('From',start),field('Until',end)),zoneNote,field('Weather source',source),
    el('fieldset',{},el('legend',{},'Tell me if any of these happens'),rows,el('div',{},button('Add condition',()=>{if(conditions.length<6)addRow({variable:'thunder_prob',op:'gte',value:20,unit:'%'});}))),airField);
}
async function cancelWatch(ui,watch){
  const base=await ui.call(TOOL.watch,{id:watch.id}),write=writer(ui,base.version);
  const d=dialog('Cancel '+(watch.label||'this watch')+'?','Cancel watch',async()=>{await write(TOOL.cancel,{id:watch.id});await ui.refresh();say('Watch cancelled.');});
  d.body.append(el('p',{},'The watch stops checking the forecast and alerts. It stays in your history.'));
}

export const config={
  id:'rainshadow',title:'Rainshadow',description:'Forecasts, alerts and weather watches for your saved places.',symbol:'☂',
  searchLabel:'Search places, alerts, watches and notices',initialSection:'places',
  list:TOOL.places,collection:'places',get:TOOL.conditions,item:'place',
  heading:p=>p.label||p.name,subtitle:p=>p.name+' · '+p.region,actions:[],
  sections:ui=>{const a=aux(ui),alerts=(a.alerts||[]).filter(live).length,watches=(a.watches||[]).filter(openWatch).length,held=(a.notices||[]).filter(n=>n.state==='held').length;
    return [{id:'places',label:'Places',symbol:'⌂'},{id:'alerts',label:'Alerts'+(alerts?' · '+alerts:''),symbol:'⚠',filter:()=>false,count:false},
      {id:'watches',label:'Watches'+(watches?' · '+watches+' open':''),symbol:'◎',filter:()=>false,count:false},
      {id:'notices',label:'Notices'+(held?' · '+held+' held':''),symbol:'✉',filter:()=>false,count:false},{id:'settings',label:'Settings',symbol:'⚙',filter:()=>false,count:false}];},
  load,renderList,emptyView,view:placeView
};
// The page starts where its address says: the section, the record and, for a place, which of its pages.
const start=parseRoute();
applyStart(start);
sessionStorage.setItem(config.id+'-section',start.section);
if(start.section==='places'&&start.id)sessionStorage.setItem(config.id+'-selected',start.id);
document.body.classList.add(SINGLE.has(start.section)?'rs-single-view':'rs-'+view+'-view');
// A tap on a section always opens its list.
document.addEventListener('click',event=>{if(event.target.closest('.sidebar nav button')){state.q='';setView('list');closeMenu();}},true);
await mount(config);
// A place that is not saved (opened from a search) is shown once the saved places are in.
if(start.section==='places'&&start.id&&theUi&&theUi.selected?.id!==start.id)await theUi.select(start.id).catch(e=>theUi.error(e));
setView(view);
