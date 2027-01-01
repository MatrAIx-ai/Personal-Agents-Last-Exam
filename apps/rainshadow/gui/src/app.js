// Rainshadow's web pages, laid out as the National Weather Service lays out its site (weather.gov and forecast.weather.gov,
// the one product they follow): the front page with the nation's hazards on a map, the forecast offices, a point forecast with
// its hourly graph, tabular forecast and 3 day history, the watches, warnings and advisories as products with their text, the
// other text products, radar and satellite pictures and the pages of the menu; and, apart from them under My Rainshadow, the
// account's saved places, watches, notices and settings. This controller is the App's own: its navigation, its addresses,
// forms and how the records are shown. The shared Host serves it with the files of gui/www (the page, its stylesheet, its
// pictures and the outlines of its maps) and forwards only the Agent's permitted tools. Every value shown comes from those
// tools; the page keeps no business data of its own and never uses the browser clock for a business decision.
import {mount,el} from '/shared/client.js';

const TOOL={
  search:'rainshadow.places.search',places:'rainshadow.places.list',sources:'rainshadow.sources.list',
  issuances:'rainshadow.forecast.issuances',hourly:'rainshadow.forecast.hourly',daily:'rainshadow.forecast.daily',
  conditions:'rainshadow.conditions.get',alerts:'rainshadow.alerts.list',alert:'rainshadow.alerts.get',
  watches:'rainshadow.watches.list',watch:'rainshadow.watches.get',notices:'rainshadow.notices.list',
  preferences:'rainshadow.preferences.get',save:'rainshadow.places.save',update:'rainshadow.places.update',
  remove:'rainshadow.places.remove',settings:'rainshadow.preferences.update',acknowledge:'rainshadow.alerts.acknowledge',
  offices:'rainshadow.offices.list',office:'rainshadow.offices.get',products:'rainshadow.products.list',product:'rainshadow.products.get',hazards:'rainshadow.hazards.get',pictures:'rainshadow.pictures.list',gauges:'rainshadow.gauges.list',gauge:'rainshadow.gauges.get',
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
// "January 2, 04:00 AM PST", "30 Dec 11:43 PM PST", "12:26 am PST Dec 31, 2026" and "12am PST Dec 31, 2026": the forms in which the
// weather service's forecast pages print a time.
const timeParts=(iso,tz,o)=>Object.fromEntries(formatter(tz,{...o,timeZoneName:'short'}).formatToParts(new Date(iso)).map(p=>[p.type,p.value]));
const hazardTime=(iso,tz)=>{const p=timeParts(iso,tz,{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});return p.month+' '+p.day+', '+p.hour+':'+p.minute+' '+p.dayPeriod+' '+p.timeZoneName;};
const reportTime=(iso,tz)=>{const p=timeParts(iso,tz,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});return p.day+' '+p.month+' '+p.hour+':'+p.minute+' '+p.dayPeriod+' '+p.timeZoneName;};
const updateTime=(iso,tz)=>{const p=timeParts(iso,tz,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});return p.hour+':'+p.minute+' '+p.dayPeriod.toLowerCase()+' '+p.timeZoneName+' '+p.month+' '+p.day+', '+p.year;};
const validTime=(iso,tz)=>{const p=timeParts(iso,tz,{month:'short',day:'numeric',year:'numeric',hour:'numeric'});return p.hour+p.dayPeriod.toLowerCase()+' '+p.timeZoneName+' '+p.month+' '+p.day+', '+p.year;};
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

const words=value=>String(value||'').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
const num=(value,digits=1)=>value===null||value===undefined?'—':Number(value).toFixed(digits).replace(/\.0$/,'').replace(/^-(0(\.0+)?)$/,'$1');
const temp=(value,u)=>num(value,0)+' °'+(u?.temperature||'C');
const SEVERITY=['minor','moderate','severe','extreme'];
const zoneLong=(tz,iso)=>formatter(tz,{timeZoneName:'long'}).formatToParts(iso?new Date(iso):new Date(0)).find(p=>p.type==='timeZoneName')?.value||tz;

// ---- pictures: the National Weather Service's forecast icons (photographs; public domain) under gui/www/img/nws ----
// dev/pictures.cjs copies them as api.weather.gov serves them; gui/www/img/credits.json lists every picture with its
// source and licence. A forecast period's picture follows its own published words, an observation's what the station
// reported; with neither, no picture is shown.
const IMG='/img/';
const picture=(src,alt,attrs={})=>el('img',{src,alt,decoding:'async',...attrs});
const isNight=(iso,tz)=>{const h=iso?localHour(iso,tz):12;return h<6||h>=18;};
const nwsIcon=(name,night,label,size=86)=>picture(IMG+'nws/'+(night?'night':'day')+'/'+name+'.png',label,{class:'rs-wx','data-icon':name,width:String(size),height:String(size)});
// The icon of a forecast's words: the weather first, then the sky; wind with its sky.
const WXWORDS=[[/blizzard/,'blizzard'],[/thunder|t-storm/,'tsra'],[/freezing (rain|drizzle)/,'fzra'],[/sleet/,'sleet'],[/rain and snow|snow and rain|rain or snow|snow or rain|wintry mix/,'rain_snow'],
  [/snow|flurr/,'snow'],[/shower/,'rain_showers'],[/rain|drizzle/,'rain'],[/fog/,'fog'],[/smoke/,'smoke'],[/haze/,'haze'],[/blowing dust|\bdust\b/,'dust'],[/\bhot\b/,'hot'],[/\bcold\b/,'cold']];
const SKYWORDS=[[/partly (cloudy|sunny)/,'sct'],[/mostly cloudy/,'bkn'],[/\bcloudy|overcast/,'ovc'],[/mostly (sunny|clear)/,'few'],[/sunny|clear|fair/,'skc']];
function iconOfWords(text){
  const t=String(text||'').toLowerCase();if(!t)return null;
  const wx=WXWORDS.find(([re])=>re.test(t));if(wx)return wx[1];
  const sky=SKYWORDS.find(([re])=>re.test(t))?.[1];
  if(/windy|breezy|blustery|gusty/.test(t))return 'wind_'+(sky||'skc');
  return sky||null;
}
// A period's picture: one icon, or two halves when its words change ("Snow likely then partly cloudy"), as the weather
// service splits a tile; the chance of precipitation in the corner.
function periodPicture(words,night,pop,size=86){
  const parts=String(words||'').split(/\bthen\b/i).map(s=>s.trim()).filter(Boolean),codes=parts.map(iconOfWords);
  const box=el('span',{class:'rs-wxbox'});
  if(parts.length>=2&&codes[0]&&codes[parts.length-1]&&codes[0]!==codes[parts.length-1]){
    box.classList.add('rs-split');
    box.append(nwsIcon(codes[0],night,parts[0],size),nwsIcon(codes[parts.length-1],night,parts[parts.length-1],size));
  }else if(codes.find(Boolean))box.append(nwsIcon(codes.find(Boolean),night,words,size));
  else box.classList.add('rs-noicon');
  if(pop!=null&&pop>=20&&box.children.length)box.append(el('span',{class:'rs-wxpop'},pop+'%'));
  return box;
}
// An observation's icon and words: its reported weather, else its sky, in the weather service's words.
const SKYICON={clear:'skc',sunny:'skc',mostly_clear:'few',partly_cloudy:'sct',mostly_cloudy:'bkn',cloudy:'ovc',fog:'fog',haze:'haze',smoke:'smoke',drizzle:'rain',rain:'rain',heavy_rain:'rain',sleet:'sleet',snow:'snow',thunderstorm:'tsra'};
const SKYWORD={clear:'Fair',sunny:'Fair',mostly_clear:'A Few Clouds',partly_cloudy:'Partly Cloudy',mostly_cloudy:'Mostly Cloudy',cloudy:'Overcast',fog:'Fog',haze:'Haze',smoke:'Smoke',drizzle:'Drizzle',rain:'Rain',heavy_rain:'Heavy Rain',sleet:'Sleet',snow:'Snow',thunderstorm:'Thunderstorm'};
const COVER={SKC:'Clear',CLR:'Clear',FEW:'Few clouds',SCT:'Scattered clouds',BKN:'Broken clouds',OVC:'Overcast',VV:'Vertical visibility'};
// METAR present weather in words: "-SN BR" is "Light Snow, Mist".
const WXCODE={DZ:'Drizzle',RA:'Rain',SN:'Snow',SG:'Snow Grains',IC:'Ice Crystals',PL:'Ice Pellets',GR:'Hail',GS:'Small Hail',UP:'Unknown Precipitation',BR:'Mist',FG:'Fog',FU:'Smoke',VA:'Volcanic Ash',DU:'Dust',SA:'Sand',HZ:'Haze',PY:'Spray',PO:'Dust Whirls',SQ:'Squalls',FC:'Funnel Cloud',SS:'Sandstorm',DS:'Duststorm',TS:'Thunderstorm',SH:'Showers',FZ:'Freezing',BL:'Blowing',DR:'Drifting',MI:'Shallow',BC:'Patches',PR:'Partial'};
function wxWords(code){
  return String(code||'').split(/\s+/).filter(Boolean).map(g=>{
    const m=/^([+-]|VC)?([A-Z]{2,})$/.exec(g);if(!m)return g;
    const parts=m[2].match(/.{2}/g).map(c=>WXCODE[c]||c);
    return (m[1]==='-'?'Light ':m[1]==='+'?'Heavy ':'')+parts.join(' ')+(m[1]==='VC'?' in the Vicinity':'');}).join(', ');
}
const obIcon=(o,tz,size=86)=>{const w=String(o.weather||'');
  const name=/TS/.test(w)?'tsra':/FZ(RA|DZ)/.test(w)?'fzra':/PL/.test(w)?'sleet':/SN/.test(w)&&/RA/.test(w)?'rain_snow':/SN|SG/.test(w)?'snow':/SH/.test(w)?'rain_showers':/RA|DZ/.test(w)?'rain':/FG/.test(w)?'fog':/FU/.test(w)?'smoke':/HZ/.test(w)?'haze':/DU|SA/.test(w)?'dust':SKYICON[o.conditions];
  return name?nwsIcon(name,isNight(o.observed_at,tz),o.weather?wxWords(o.weather):SKYWORD[o.conditions]||'',size):null;};
const obWords=o=>o.weather?wxWords(o.weather):SKYWORD[o.conditions]||words(o.conditions);

// "a, b and c".
const listed=items=>items.length>1?items.slice(0,-1).join(', ')+' and '+items.at(-1):items.join('');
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
const loaded=node=>{delete node.dataset.late;node.dataset.loaded='true';requestAnimationFrame(retitle);return node;};

// ---- maps: the nation, the area of a forecast office, and a place ------------------------------------------------
// dev/pictures.cjs draws the base maps from public outlines and writes every forecast zone, county and marine zone as a
// path (gui/www/map): the zones of a hazard are laid over the base in the weather service's colour for it, and the
// county, state and marine lines and the towns over them. A place's own map is the U.S. Geological Survey's.
// The hazards in the weather service's order of priority with its map colours (weather.gov/help-map).
const HAZARDS=[['Tsunami Warning','#fd6347'],['Tornado Warning','#ff0000'],['Extreme Wind Warning','#ff8c00'],['Severe Thunderstorm Warning','#ffa500'],['Flash Flood Warning','#8b0000'],['Flash Flood Statement','#8b0000'],
  ['Severe Weather Statement','#00ffff'],['Shelter In Place Warning','#fa8072'],['Evacuation Immediate','#7fff00'],['Civil Danger Warning','#ffb6c1'],['Nuclear Power Plant Warning','#4b0082'],['Radiological Hazard Warning','#4b0082'],
  ['Hazardous Materials Warning','#4b0082'],['Fire Warning','#a0522d'],['Civil Emergency Message','#ffb6c1'],['Law Enforcement Warning','#c0c0c0'],['Storm Surge Warning','#b524f7'],['Hurricane Force Wind Warning','#cd5c5c'],
  ['Hurricane Warning','#dc143c'],['Typhoon Warning','#dc143c'],['Special Marine Warning','#ffa500'],['Blizzard Warning','#ff4500'],['Snow Squall Warning','#c71585'],['Ice Storm Warning','#8b008b'],['Heavy Freezing Spray Warning','#00bfff'],
  ['Winter Storm Warning','#ff69b4'],['Lake Effect Snow Warning','#008b8b'],['Dust Storm Warning','#ffe4c4'],['Blowing Dust Warning','#ffe4c4'],['High Wind Warning','#daa520'],['Tropical Storm Warning','#b22222'],['Storm Warning','#9400d3'],
  ['Tsunami Advisory','#d2691e'],['Tsunami Watch','#ff00ff'],['Avalanche Warning','#1e90ff'],['Earthquake Warning','#8b4513'],['Volcano Warning','#2f4f4f'],['Ashfall Warning','#a9a9a9'],['Flood Warning','#00ff00'],['Coastal Flood Warning','#228b22'],
  ['Lakeshore Flood Warning','#228b22'],['Ashfall Advisory','#696969'],['High Surf Warning','#228b22'],['Extreme Heat Warning','#c71585'],['Tornado Watch','#ffff00'],['Severe Thunderstorm Watch','#db7093'],['Flash Flood Watch','#2e8b57'],
  ['Gale Warning','#dda0dd'],['Flood Statement','#00ff00'],['Extreme Cold Warning','#0000ff'],['Freeze Warning','#483d8b'],['Red Flag Warning','#ff1493'],['Storm Surge Watch','#db7ff7'],['Hurricane Watch','#ff00ff'],['Hurricane Force Wind Watch','#9932cc'],
  ['Typhoon Watch','#ff00ff'],['Tropical Storm Watch','#f08080'],['Storm Watch','#ffe4b5'],['Tropical Cyclone Local Statement','#ffe4b5'],['Winter Weather Advisory','#7b68ee'],['Avalanche Advisory','#cd853f'],['Cold Weather Advisory','#afeeee'],
  ['Heat Advisory','#ff7f50'],['Flood Advisory','#00ff7f'],['Coastal Flood Advisory','#7cfc00'],['Lakeshore Flood Advisory','#7cfc00'],['High Surf Advisory','#ba55d3'],['Dense Fog Advisory','#708090'],['Dense Smoke Advisory','#f0e68c'],
  ['Small Craft Advisory','#d8bfd8'],['Brisk Wind Advisory','#d8bfd8'],['Hazardous Seas Warning','#d8bfd8'],['Dust Advisory','#bdb76b'],['Blowing Dust Advisory','#bdb76b'],['Lake Wind Advisory','#d2b48c'],['Wind Advisory','#d2b48c'],
  ['Frost Advisory','#6495ed'],['Freezing Fog Advisory','#008080'],['Freezing Spray Advisory','#00bfff'],['Low Water Advisory','#a52a2a'],['Local Area Emergency','#c0c0c0'],['Winter Storm Watch','#4682b4'],['Rip Current Statement','#40e0d0'],
  ['Beach Hazards Statement','#40e0d0'],['Gale Watch','#ffc0cb'],['Avalanche Watch','#f4a460'],['Hazardous Seas Watch','#483d8b'],['Heavy Freezing Spray Watch','#bc8f8f'],['Flood Watch','#2e8b57'],['Coastal Flood Watch','#66cdaa'],
  ['Lakeshore Flood Watch','#66cdaa'],['High Wind Watch','#b8860b'],['Extreme Heat Watch','#800000'],['Extreme Cold Watch','#5f9ea0'],['Freeze Watch','#00ffff'],['Fire Weather Watch','#ffdead'],['Extreme Fire Danger','#e9967a'],
  ['911 Telephone Outage','#c0c0c0'],['Coastal Flood Statement','#6b8e23'],['Lakeshore Flood Statement','#6b8e23'],['Special Weather Statement','#ffe4b5'],['Marine Weather Statement','#ffdab9'],['Air Quality Alert','#808080'],['Air Stagnation Advisory','#808080']];
const rankOf=new Map(HAZARDS.map(([name],i)=>[name,i])),rank=event=>rankOf.get(event)??HAZARDS.length,colourOf=new Map(HAZARDS);
const byRank=(a,b)=>rank(a.event)-rank(b.event)||(a.event<b.event?-1:1);
const KINDCOLOUR={flood:'#00ff00',storm:'#ffa500',winter:'#7b68ee',wind:'#d2b48c',temperature:'#ff7f50',fire:'#ff1493',air_quality:'#808080',other:'#ffe4b5'};
const hazardColour=a=>colourOf.get(a.event)||a.color||KINDCOLOUR[a.category]||'#ffe4b5';
const swatch=a=>{const s=el('span',{class:'rs-swatch','aria-hidden':'true'});s.style.setProperty('--hz',hazardColour(a));return s;};
const zoneList=a=>(a.zones||a.zone_ids.map(id=>({id,name:id}))).map(z=>z.name).join('; ');
const asHazard=a=>({event:a.event,category:a.category,zones:a.zone_ids,alert_ids:[a.id]});
const mapFiles=new Map();
const mapFile=name=>{if(!mapFiles.has(name))mapFiles.set(name,import('/map/'+name+'.js').then(m=>m.default));return mapFiles.get(name);};
// The words and lists of the pages behind the menu (gui/www/info), read when such a page opens.
const infoFiles=new Map();
const infoFile=name=>{if(!infoFiles.has(name))infoFiles.set(name,import('/info/'+name+'.js').then(m=>m.default));return infoFiles.get(name);};
const drawing=(tag,attrs={},...kids)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))if(v!=null)n.setAttribute(k,v);n.append(...kids);return n;};
const at=(node,[x,y])=>{node.style.left=x+'%';node.style.top=y+'%';return node;};
// A fire weather product is written for the fire weather zones, whose outlines differ from the public zones of the same number.
const isFire=event=>/^(Red Flag|Fire Weather|Extreme Fire)/.test(event);
// A drawn map: the base, the zones of the hazards tinted (the highest priority on top, as on the weather service's map), the
// lines. Resolves once the tints are in.
function drawnMap(name,label,hazards,extra=[]){
  const box=el('div',{class:'rs-drawn','data-map':name,role:'img','aria-label':label},picture(IMG+'map/'+name+'-base.svg','',{'aria-hidden':'true'}));
  const lines=picture(IMG+'map/'+name+'-lines.svg','',{'aria-hidden':'true'});
  box.append(lines,...extra);
  const ready=mapFile(name).then(m=>{
    const layer=drawing('svg',{viewBox:'0 0 '+m.width+' '+m.height,'aria-hidden':'true'}),over=new Map();
    for(const h of hazards)for(const z of h.zones){if(!over.has(z))over.set(z,[]);over.get(z).push(h.event);}
    if(name==='us'){const clip=drawing('clipPath',{id:'rs-mainland'},drawing('path',{d:'M0 0H1604V1004H496V770H0z'}));layer.append(clip);}
    const main=drawing('g',name==='us'?{'clip-path':'url(#rs-mainland)'}:{}),inset=drawing('g');layer.append(main,inset);
    for(const h of [...hazards].sort(byRank).reverse())for(const z of h.zones){
      const s=(isFire(h.event)&&m.fire[z])||m.zones[z];if(!s)continue;
      const p=drawing('path',{d:Array.isArray(s)?s[1]:s,fill:hazardColour(h),'data-zone':z,'data-event':h.event},drawing('title',{},[...new Set(over.get(z))].join(', ')));
      (name==='us'&&/^(AK|PK|HI|PH)/.test(z)?inset:main).append(p);
    }
    lines.before(layer);box.dataset.tinted=String(layer.querySelectorAll('path[data-zone]').length);return m;
  });
  return {box,ready};
}
// The map of an office's area, 356 by 325 pixels on the weather service's page: its forecast points are links.
function officeMap(ui,office,hazards,{points=true,current=null,label=null,clicks=false}={}){
  const {box,ready}=drawnMap(office.id.toLowerCase(),label||'Map of the area of the forecast office '+office.name+' with the hazards in effect',hazards);
  box.classList.add('rs-officemap');
  if(points)ready.then(m=>{const spots=office.places.filter(p=>p.lat!=null).map(p=>({p,name:shortPlace(p.name),x:(p.lon-m.w)/(m.e-m.w)*356,y:(m.n-p.lat)/(m.n-m.s)*325}));
    for(const {spot:{p,name,x,y},side} of labelled(spots,(m.names||[]).map(b=>b.map(v=>v/2)))){const pin=go(null,placeHref(p.id),()=>openPlace(ui,p.id),{class:'rs-pin rs-pin-'+side,'data-place-pin':p.id,...(p.id===current?{'aria-current':'true'}:{})});
      pin.append(el('span',{class:'rs-pin-dot','aria-hidden':'true'}),el('span',{class:'rs-pin-label'},name));box.append(at(pin,[x/3.56,y/3.25]));}});
  // A click beside the names opens the forecast point nearest to it, or the marine forecast when it falls on the water.
  if(clicks)ready.then(m=>{box.classList.add('rs-clickmap');box.addEventListener('click',e=>{if(e.target.closest('a'))return;
    const b=box.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height,lon=m.w+x*(m.e-m.w),lat=m.n-y*(m.n-m.s),c=document.createElement('canvas').getContext('2d');
    if(Object.entries(m.zones).some(([z,d])=>WATERS.test(z)&&c.isPointInPath(new Path2D(d),x*m.width,y*m.height)))return openPage(ui,'/forecast/marine?office='+office.id).catch(ui.error);
    const near=nearestPoint(office.places,lat,lon);if(near)openPlace(ui,near.id).catch(ui.error);});});
  return box;
}
const WATERS=/^(AM|GM|AN|LC|LE|LH|LO|SL|LM|LS|PH|PK|PZ|PM|PS)Z/;
const nearestPoint=(places,lat,lon)=>places.filter(p=>p.lat!=null).map(p=>({p,d:Math.hypot((p.lon-lon)*Math.cos(lat*Math.PI/180),p.lat-lat)})).sort((a,b)=>a.d-b.d)[0]?.p||null;
// Which side of its point each name of an office's map stands on: east, west, above or below, the first of them that
// covers no other name or point, or the one that covers least where points are close. "drawn" are the boxes of the names
// already on the map.
function labelled(spots,drawn=[]){
  const taken=[...spots.map(s=>[s.x-4,s.y-4,s.x+4,s.y+4]),...drawn],out=[];
  const covers=(a,own)=>a[0]<0||a[2]>356||a[1]<0||a[3]>325?1e6:taken.reduce((n,b,i)=>i===own?n:n+Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1])),0);
  const boxes=s=>{const w=s.name.length*6+3;return {east:[s.x+6,s.y-5,s.x+6+w,s.y+5],west:[s.x-6-w,s.y-5,s.x-6,s.y+5],north:[s.x-w/2,s.y-16,s.x+w/2,s.y-6],south:[s.x-w/2,s.y+6,s.x+w/2,s.y+16]};};
  for(const [i,s] of [...spots.entries()].sort((a,b)=>a[1].y-b[1].y)){
    const b=boxes(s),side=['east','west','north','south'].map(k=>[k,covers(b[k],i)]).sort((x,y)=>x[1]-y[1])[0][0];
    taken.push(b[side]);out.push({spot:s,side});
  }
  return out;
}
const shortPlace=name=>name.replace(/ International Airport$| Airport$/,'').replace(/^Copper Mountain, Red Cliff Pass$/,'Copper Mountain').replace(/^Greater /,'');
// The hazards of a map, each a link to its product or its list: the legend beside an office's map and under the nation's.
function legend(ui,hazards,{link=null,direct=!link}={}){
  const list=[...hazards].sort(byRank);
  return list.length?el('ul',{class:'rs-legend-list'},list.map(h=>el('li',{'data-event':h.event},swatch(h),(h.alert_ids?.length===1&&h.zones.length<=3&&direct)?go(h.event,'/alerts/'+encodeURIComponent(h.alert_ids[0]),()=>showAlert(ui,h.alert_ids[0]),{'data-alert-link':h.alert_ids[0]})
    :pageLink(h.event,(link||'/alerts?event=')+encodeURIComponent(h.event))))):el('p',{class:'rs-muted'},'No hazard in effect.');
}
// The place's own map: the U.S. Geological Survey's topographic map centred on the point, its forecast area as the green
// square of the weather service's map, and the zoom buttons below.
const ZOOMS=[1,1.5,2,3];
const BASEMAPS=[['topographic','Topographic',true],['standard','Streets',false],['satellite','Satellite',true],['ocean','Ocean',false]];
function placeMap(place,ui=null){
  let zoom=0;
  const base=picture(IMG+'topo/'+encodeURIComponent(place.id)+'.jpg','Topographic map around '+place.name,{class:'rs-topo',width:'728',height:'656'});
  const layer=el('div',{class:'rs-map-layer'},base,at(el('span',{class:'rs-fcarea','data-forecast-area':place.id,title:'Forecast area'}),[50,50])),box=el('div',{class:'rs-map','data-map':'topo'},layer);
  const zoomBtn=(label,glyph,step)=>{const b=el('button',{type:'button',class:'rs-zoombtn','aria-label':label,title:label},glyph);
    b.addEventListener('click',()=>{zoom=Math.max(0,Math.min(ZOOMS.length-1,zoom+step));box.style.setProperty('--z',String(ZOOMS[zoom]));box.dataset.zoom=String(ZOOMS[zoom]);inBtn.disabled=zoom===ZOOMS.length-1;outBtn.disabled=zoom===0;});return b;};
  const inBtn=zoomBtn('Zoom in','+',1),outBtn=zoomBtn('Zoom out','−',-1);outBtn.disabled=true;
  // The picture is 728 by 656 pixels of the web map at its tenth zoom level, centred on the point: a click there is a
  // position, and the forecast point of this site nearest to it opens.
  const said=el('p',{class:'rs-mapcredit rs-mapsaid','aria-live':'polite'}),canMove=ui&&place.lat!=null&&(aux(ui).offices||[]).length>0;
  if(canMove){box.classList.add('rs-clickmap');box.addEventListener('click',e=>{
    const b=box.getBoundingClientRect(),z=ZOOMS[zoom],px=(e.clientX-b.left-b.width/2)/b.width*728/z,py=(e.clientY-b.top-b.height/2)/b.width*728/z,world=256*1024,R=Math.PI/180;
    const lon=place.lon+px*360/world,merc=Math.log(Math.tan(Math.PI/4+place.lat*R/2))-py*2*Math.PI/world,lat=(2*Math.atan(Math.exp(merc))-Math.PI/2)/R;
    const near=nearestPoint((aux(ui).offices||[]).flatMap(o=>o.places),lat,lon);
    if(near&&near.id!==place.id)openPlace(ui,near.id).catch(ui.error);else said.textContent=place.name+' is the nearest forecast point to that spot.';});}
  // The base maps that the site offers; the two that are held are the Geological Survey's.
  const basemap=el('select',{'aria-label':'Basemap Options','data-field':'basemap'},BASEMAPS.map(([v,label])=>el('option',{value:v},label))),why=el('p',{class:'rs-why',role:'status'});
  basemap.addEventListener('change',()=>{const [v,label,held]=BASEMAPS.find(([k])=>k===basemap.value);why.textContent=held?'':label+' is not available here: no such map is held.';if(held)base.src=IMG+(v==='satellite'?'aerial/':'topo/')+encodeURIComponent(place.id)+'.jpg';});
  const fig=el('figure',{class:'rs-mapfig rs-mapfig-controls'},ui?el('p',{class:'rs-basemaps'},el('label',{},'Basemap Options',el('br'),basemap),why):null,canMove?el('p',{class:'rs-mapcall2'},'Click map to change the forecast location'):null,box,el('div',{class:'rs-mapbar'},inBtn,outBtn),
    el('div',{class:'rs-maplegend'},el('span',{},el('span',{class:'rs-fcarea-key','aria-hidden':'true'}),' Forecast Area'),ui?pageLink('Disclaimer','/about/disclaimer'):null,el('span',{},'Tiles ©',ui?pageLink('USGS','/not-available/site?address=basemap.nationalmap.gov'):'USGS')),said);
  base.addEventListener('error',()=>fig.replaceChildren(el('p',{class:'rs-muted'},'No map of this place.')));
  return fig;
}
// "Hazardous Weather Conditions": the products in effect for a place, first on its page.
function hazardPanel(ui,place,alerts,tz){
  if(!alerts.length)return null;
  return el('section',{class:'rs-hazardpanel','aria-label':'Hazardous weather conditions'},el('h3',{},'Hazardous Weather Conditions'),
    el('ul',{},alerts.map(a=>el('li',{},go((a.status==='upcoming'?a.event+' in effect from '+hazardTime(a.onset,a.timezone||tz):a.event)+' until '+hazardTime(a.ends,a.timezone||tz),placeHref(place.id,'hazards')+'?alert='+encodeURIComponent(a.id),()=>openPlace(ui,place.id,'hazards','alert='+encodeURIComponent(a.id)),{'data-hazard-link':a.id})))));
}
const HAZARD_ICON={wind:'wind_skc',flood:'rain',winter:'snow',storm:'tsra',fire:'smoke',air_quality:'haze',temperature:'hot',other:'fog'};
// The weather service colours a hazard by its level: red for a warning, yellow for a watch, orange for the rest.
const levelOf=a=>/warning/i.test(a.event)?'warning':/watch/i.test(a.event)?'watch':'advisory';
// The hazards of a point with their times, a line each: "Flood Watch December 31, 12:38am until January 2, 04:00am".
const hazardTimes=(alerts,tz)=>alerts.map(a=>{const t=iso=>{const p=timeParts(iso,a.timezone||tz,{month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});return p.month+' '+p.day+', '+p.hour+':'+p.minute+p.dayPeriod.toLowerCase();};return el('span',{},a.event+' '+(a.onset?t(a.onset)+' ':'')+'until '+t(a.ends));});
// The first hazard of a point as the first tile of the extended forecast, in the colour of its level.
function hazardTile(ui,place,alerts,tz){
  const alert=alerts[0],now=alerts.filter(a=>a.status==='active'),name=alert.category==='temperature'&&/freez|cold|frost|chill/i.test(alert.event)?'cold':/fog/i.test(alert.event)?'fog':/surf|beach|rip/i.test(alert.event)?'rain_showers':HAZARD_ICON[alert.category]||'fog';
  // Several hazards in effect at once share the tile; it opens the list of them with their times.
  if(now.length>1){
    const list=el('span',{class:'rs-hazardtimes',hidden:''},hazardTimes(now,tz)),b=el('button',{type:'button',class:'rs-day rs-hazardtile rs-hz-'+levelOf(alert),'data-alert-id':alert.id,'aria-expanded':'false'},el('span',{class:'rs-when'},'NOW: Multiple hazards in effect'),el('span',{class:'rs-wxbox'},nwsIcon(name,isNight(aux(ui).now,tz),alert.event,86)),el('span',{class:'rs-hl'},'Click HERE for Details'),list);
    b.addEventListener('click',()=>{list.hidden=!list.hidden;b.setAttribute('aria-expanded',String(!list.hidden));});return b;
  }
  const t=go(null,placeHref(place.id,'hazards')+'?alert='+encodeURIComponent(alert.id),()=>openPlace(ui,place.id,'hazards','alert='+encodeURIComponent(alert.id)),{class:'rs-day rs-hazardtile rs-hz-'+levelOf(alert),'data-alert-id':alert.id});
  t.append(el('span',{class:'rs-when'},alert.status==='active'?'NOW until':'From '+shortWhen(alert.onset,tz)+' until',el('br'),shortWhen(alert.ends,tz)),
    el('span',{class:'rs-wxbox'},nwsIcon(name,false,alert.event,86)),el('span',{class:'rs-hl'},alert.event));
  return t;
}

// ---- pages and addresses ---------------------------------------------------------------------------------
// Every page has an address, as on the weather service's site: / (the front page) and /search?q= (a place search);
// /places/<id> (a point forecast) with /graph, /table, /history and /text; a forecast office at its three letters (/mtr);
// /products/<id> (a text product); /alerts and /alerts/<id>; /radar, /satellite, /current, /forecast/…, /past, /safety and
// the other pages of the menu (PAGES below); and the account's own: /places (My Rainshadow), /my/<id> (a saved place),
// /my/alerts and /my/alerts/<id>, /watches and /watches/<id>, /notices and /notices/<id>, /settings. A reload, Back and Forward, and a link opened in a new tab return to the same page.
const SINGLE=new Set(['settings']);
const LIST_NAME={places:'My Rainshadow',alerts:'Active alerts',watches:'My watches',notices:'My notices'};
const KEY={alerts:'alert',watches:'watch',notices:'notice'};
const MODES=['graph','table','history','text','print','zone','kml','xml','hazards'];
const mode=new Map();// place ID -> 'forecast' | one of MODES
let opening=null;// the place about to be drawn: the shell opens no other in its stead
let view='list',section='home',listScroll=0,theUi=null,routing=false,syncQueued=false,firstSync=true,replaceNext=false;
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
  a.addEventListener('click',e=>{if(!plainClick(e))return;e.preventDefault();closeMenu();Promise.resolve().then(fn).catch(err=>theUi?.error(err));});
  return a;
}
// A link to any page by its address alone.
const pageLink=(label,href,attrs={})=>go(label,href,()=>openPage(theUi,href),attrs);
async function openPage(ui,href){applyStart(parseRoute(href));setView(view);await ui.navigate(section);if(view==='list')toTop();}
const backButton=()=>go('‹ '+(LIST_NAME[section]||'Back'),'/'+section,()=>back(),{class:'rs-back'});
const showAlert=(ui,id)=>{state.alert=id;return openIn(ui,'alerts');};
const showWatch=(ui,id)=>{state.watch=id;return openIn(ui,'watches');};
const showNotice=(ui,id)=>{state.notice=id;return openIn(ui,'notices');};
async function openPlace(ui,id,m='forecast',more=''){
  mode.set(id,m);state.more=more;setView('detail');
  if(ui.section!=='places'){opening=id;try{await ui.navigate('places');}finally{opening=null;}}
  await ui.select(id);toTop();
}
const placeHref=(id,m='forecast')=>'/places/'+encodeURIComponent(id)+(m==='forecast'?'':'/'+m);
const modeLink=(ui,place,m,label,attrs={})=>go(label,placeHref(place.id,m),()=>openPlace(ui,place.id,m),attrs);
function parseRoute(href=location.pathname+location.search+location.hash){
  const u=new URL(href,location.origin),q=u.searchParams;
  let parts;try{parts=u.pathname.split('/').filter(Boolean).map(decodeURIComponent);}catch{parts=[];}
  if(!parts.length)return {section:'home',view:'list'};
  if(parts[0]==='search')return {section:'home',view:'list',search:true,q:(q.get('q')||'').trim()};
  if(parts[0]==='places')return parts[1]?{section:'places',view:'detail',id:parts[1],mode:MODES.includes(parts[2])?parts[2]:'forecast',unit:q.get('unit')==='1'?'metric':q.get('unit')==='0'?'us':null,more:(q.delete('unit'),q.toString())}:{section:'places',view:'list'};
  if(parts[0]==='alerts'&&!parts[1])return {section:'alerts',view:'list',alerts:{state:q.get('state')||'',event:q.get('event')||'',office:q.get('office')||''}};
  if(KEY[parts[0]])return {section:parts[0],view:parts[1]?'detail':'list',id:parts[1]||null};
  if(parts[0]==='settings')return {section:'settings',view:'list'};
  return {section:'page',view:'list',page:u.pathname.replace(/\/+$/,'')+u.search+u.hash};
}
const query=pairs=>{const q=new URLSearchParams();for(const [k,v] of Object.entries(pairs))if(v)q.set(k,v);const s=q.toString();return s?'?'+s:'';};
function pathNow(ui){
  if(section==='settings')return '/settings';
  if(section==='home')return state.search?'/search?q='+encodeURIComponent(state.q):'/';
  if(section==='page')return state.page;
  if(section==='places'){
    if(view!=='detail'||!ui.selected?.id)return '/places';
    const q=[state.unit?'unit='+(state.unit==='metric'?1:0):'',state.more].filter(Boolean).join('&');
    return placeHref(ui.selected.id,mode.get(ui.selected.id)||'forecast')+(q?'?'+q:'');
  }
  const id=view==='detail'?state[KEY[section]]:null;
  return '/'+section+(id?'/'+encodeURIComponent(id):section==='alerts'?query(state.alerts):'');
}
// The address follows the page once it has finished loading; going somewhere adds a history entry, while the page
// that Back or Forward brings up only corrects its own entry.
// The title of the browser's tab: the page's own, as on the weather service's site.
const POINT_PAGE={graph:'Hourly Weather Forecast Graph',table:'Tabular Forecast',history:'3 Day History',text:'Text Only Forecast',print:'Printable Forecast',zone:'Zone Area Forecast',kml:'KML',xml:'XML',hazards:'Watches, Warnings & Advisories'};
const VIEWER={'wrh/climate':'Climate','about/glossary':'Glossary',radar:'Radar',air:'Air Quality Forecast Guidance','forecast/graphical':'Graphical Forecast'};
function titleOf(ui,address){
  const [one='',two,three]=address.split('?')[0].split('/').slice(1).map(decodeURIComponent),a=aux(ui);let t='';
  if(one==='places'&&two){const p=(a.offices||[]).flatMap(o=>o.places).find(x=>x.id===two)||(a.saved||[]).find(x=>x.id===two);t=[POINT_PAGE[three],p?.name||'Forecast'].filter(Boolean).join(': ');}
  else if(one==='places')t='My Rainshadow';
  else if(one==='my')t=two==='alerts'?three?(a.every||[]).find(x=>x.id===three)?.event||'Alert':'Alerts of my places':placeTitle((a.saved||[]).find(x=>x.id===two))+' | My Rainshadow';
  else if(one==='alerts')t=two?(a.every||[]).find(x=>x.id===two)?.event||'Alert':'Active Alerts';
  else if(one==='watches'||one==='notices')t=two?one==='watches'?'Watch':'Notice':one==='watches'?'My watches':'My notices';
  else if(one==='settings')t='Settings';
  else if(one==='search')t='Place search';
  else if(one==='products'&&two)t='Text product';
  else if(one==='not-available')t='Not available here';
  else if(one)t=VIEWER[one+(two?'/'+two:'')]||officeOf(ui,one)?.name||document.querySelector('.collection [data-title]')?.dataset.title||document.querySelector('.collection h1')?.textContent||'';
  return t?t+' | Rainshadow':'Rainshadow';
}
// A page that comes later than its address brings its title when it has come.
function retitle(){if(theUi&&!routing)document.title=titleOf(theUi,location.pathname+location.search);}
function syncRoute(){
  if(syncQueued)return;syncQueued=true;
  requestAnimationFrame(function sync(){
    if(routing||document.querySelector('#app')?.getAttribute('aria-busy')==='true'){setTimeout(()=>requestAnimationFrame(sync),40);return;}
    syncQueued=false;
    if(!theUi)return;
    const want=pathNow(theUi);
    if(want!==location.pathname+location.search){if(firstSync||replaceNext)history.replaceState(null,'',want);else history.pushState(null,'',want);}
    document.title=titleOf(theUi,want);
    firstSync=false;replaceNext=false;
  });
}
function applyStart(r){
  section=r.section;view=r.view;state.q=r.q||'';state.search=!!r.search;state.page=r.page||'';state.alerts=r.alerts||{state:'',event:'',office:''};
  if(r.section==='places'&&r.id){mode.set(r.id,r.mode);state.unit=r.unit||null;state.more=r.more||'';}
  else if(r.id)state[KEY[r.section]]=r.id;
}
// An address of a place that is not here keeps its address and says so on a page.
function noPlace(id,e){if(e.code!=='not_found')throw e;applyStart({section:'page',view:'list',page:'/places/'+encodeURIComponent(id)});setView('list');return theUi.navigate('page');}
async function applyRoute(r){
  if(!theUi)return;
  routing=true;
  try{
    document.querySelectorAll('dialog.rs-dialog[open]').forEach(d=>d.close());
    applyStart(r);
    if(r.section==='places'&&r.id){if(theUi.section!=='places'){opening=r.id;try{await theUi.navigate('places');}finally{opening=null;}}await theUi.select(r.id).catch(e=>noPlace(r.id,e));}
    else await theUi.navigate(r.section);
    setView(view);
  }finally{replaceNext=true;routing=false;}
  if(view==='list')requestAnimationFrame(()=>window.scrollTo(0,listScroll));else toTop();
}
addEventListener('popstate',()=>{applyRoute(parseRoute()).catch(e=>theUi?.error(e));});
// The actions of a page: near its top on a wide screen, held at the bottom of the screen on a phone.
const actionBar=toolbar=>toolbar.querySelector('button')?el('div',{class:'rs-actions'},toolbar):toolbar.children.length?toolbar:document.createDocumentFragment();

// ---- UI state: what is selected and filtered. Business data is always read again. --------------
const state={alert:null,watch:null,notice:null,unit:null,more:'',noticeKind:'',noticeState:'',watchFilter:'',closedShown:10,q:'',page:'',alerts:{state:'',event:'',office:''},found:null};
const aux=ui=>ui.aux||{};
const accountZone=ui=>aux(ui).preferences?.timezone||'UTC';
const sourceName=(ui,id)=>aux(ui).sources?.find(s=>s.id===id)?.name||id||'—';
const savedPlace=(ui,id)=>(aux(ui).saved||ui.records).find(p=>p.id===id);
// The units of the weather pages: the account's, or the other system once the page's link has changed it (?unit=1, as in the
// weather service's own addresses).
const unitArg=()=>state.unit?{units:state.unit}:{};
const unitsNow=ui=>state.unit||aux(ui).preferences?.units||'us';
const myHref=id=>'/my/'+encodeURIComponent(id);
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
// The Host runs one call after another, each about a third of a second on a full seed, so a page asks only for what it
// shows. Every page needs the account's preferences, the sources, the offices and the alerts, whose window opens at the
// App's clock; the rest is read by the page that shows it, once until the next refresh (`shared`).
// The Host waits six seconds for an answer, the calls before it included, so a page that asks for every office sends two
// calls at a time: on a slow computer it takes longer and still gets each answer. What the user does goes first.
const LANES=2,held=[];let flying=0;
const inTurn=call=>Object.assign(async(name,args)=>{
  if(flying<LANES)flying++;else await new Promise(go=>held[args?.request_id?'unshift':'push'](go));
  try{return await call(name,args);}
  finally{const go=held.shift();if(go)go();else flying--;}
},{inTurn:true});
async function load(ui){
  theUi=ui;if(!ui.call.inTurn)ui.call=inTurn(ui.call);
  const read=(tool,args,pick)=>ui.has(tool)?ui.call(tool,args).then(pick):null;
  const [preferences,sources,offices,alerts]=await Promise.all([read(TOOL.preferences,{},r=>r.preferences),read(TOOL.sources,{},r=>r.sources),read(TOOL.offices,{},r=>r.offices),read(TOOL.alerts,{include_closed:true,limit:500},r=>r)]);
  const out={preferences,sources:sources||[],offices:(offices||[]).map(o=>({...o,name:o.name.replace(/^NWS /,'')})),saved:[...ui.records],every:alerts?.alerts||[],alerts:[],now:alerts?.start||null,shared:new Map()};
  // The alerts of the saved places, each with the places it covers.
  const order={active:0,upcoming:1,expired:2,cancelled:3};
  out.alerts=out.every.map(a=>({...a,places:out.saved.filter(p=>a.place_ids.includes(p.id))})).filter(a=>a.places.length).sort((a,b)=>order[a.status]-order[b.status]||Date.parse(b.onset||0)-Date.parse(a.onset||0));
  clockYear=out.now?yearOf(out.now):null;
  dressHeader(out);
  return out;
}
const noticeArgs=()=>({limit:50,...(state.noticeKind?{kind:state.noticeKind}:{}),...(state.noticeState?{state:state.noticeState}:{})});
// The account's watches and its newest notices: read when a page first shows them.
async function needWatches(ui){
  const a=aux(ui);a.watches??=(await shared(ui,'watches',async()=>ui.has(TOOL.watches)?ui.call(TOOL.watches,{include_closed:true}):{watches:[]})).watches;return a.watches;
}
async function needNotices(ui){
  const a=aux(ui);if(!a.notices){const r=await shared(ui,'notices',async()=>ui.has(TOOL.notices)?ui.call(TOOL.notices,noticeArgs()):{notices:[],next_cursor:null});if(!a.notices){a.notices=[...r.notices];a.noticeCursor=r.next_cursor;}}return a.notices;
}
// A page that stands on one of these reads: drawn at once when it is in, else as soon as it is.
const standsOn=(ui,key,read,draw)=>aux(ui)[key]?draw():later(async()=>{await read(ui);return draw();},{class:'rs-later'});
// ---- the header and the footer ---------------------------------------------------------------------------------
// What the weather service's site has and this one cannot answer keeps its place there and can be opened: its page says that
// it is not available here, and why. The key is the end of its address, /not-available/<key>; the last words are the reason
// as its own row gives it.
const ABSENT={
  'nws-employees':['For NWS Employees','These pages open only to the weather service’s own staff, with their NOAA sign-in.','it opens only to the weather service’s own staff.'],
  'international-observations':['International Observations','The records collected for this site are of the United States; a station abroad would have no forecast here to stand beside.','the records of this site are of the United States.'],
  'observations-map':['Surface Observations Map Display','The weather service shows them on a map that draws itself while it is open, from data that viewer.weather.noaa.gov sends it. The newest report at each forecast point of this site is in the table of Current Conditions, and three days of reports are on each point’s page.','a map that a program draws; the reports are in the table below.'],
  'model-charts':['Model Analyses and Guidance','The charts of the national forecast models are pictures drawn anew several times a day; none was archived with the records of this site. What a model says for a station in numbers is under Forecast Models.','none of these charts was archived with the records of this site.'],
  'air-elements':['Air quality by the hour, smoke and dust','The weather service publishes these as grids for every hour, with and without the correction for the model’s usual errors. Only the corrected maps for a whole day were kept with the records of this site: ozone as the highest hour and the highest eight hours, fine particles (PM2.5) as the average of the day and its highest hour, for three days ahead.','only the corrected maps for a whole day were kept.'],
  'air-domains':['Air quality for Alaska and Hawaii','The guidance kept with the records of this site is the grid of the conterminous states.','the grid kept is that of the conterminous states.'],
  feeds:['Alerts and news as files for other programs','The weather service also offers its alerts (in the XML/CAP v1.2 and ATOM formats) and its news (as RSS feeds) as files that other programs fetch from its own addresses. This site sends no such files: a program reads the same records with its tools.','this site sends no feeds.'],
  outlying:['Forecast maps of Alaska, Hawaii, Guam and Puerto Rico','The forecast points of this site are in the conterminous states, so it has no values to draw on a map of these areas. The alerts in effect there are under Active alerts.','the forecast points are in the conterminous states.'],
  'radar-products':['Products of a single radar','Each radar of the network also makes pictures of its own: reflectivity at its finest detail, how fast the rain moves toward or away from it, and the rain that has fallen. They are published for some hours only; what is archived for the times of this site is the mosaic of all the radars.','of the archive, the mosaic of all radars is held here.'],
  'radar-loop':['Radar loop','One radar picture was kept for each time of this site, so there is nothing to play.','one picture was kept for each time.'],
  'satellite-loop':['Satellite loop','One satellite picture was kept for each time of this site, so there is nothing to play.','one picture was kept for each time.'],
  'precip-totals':['Precipitation totals of the year','The weather service adds them from the reports of the station since January 1 or October 1. The reports held here at one time reach back some days, so a total would be wrong; the office’s climate reports give the year’s rain day by day, under Past Weather.','the reports held here do not reach back to the start of the year.'],
  'table-interface':['Forecast Weather Table Interface','It is a program of the weather service’s Western Region, on a server of its own, that lets a reader build a table from its forecast database. The same hours of this site’s forecast points are in the Tabular Forecast, with its own choice of elements.','a program on another server; the hours are in the Tabular Forecast.'],
  discussion:['Forecast Discussion','No forecast discussion of this office is held for this time.','none of this office is held for this time.'],
  'fire-potential':['Wildland Fire Potential Outlooks','The National Interagency Coordination Center publishes them once a month as a file of maps; none was kept with the records of this site.','published once a month as a file of maps.'],
  'hazards-outlooks':['Day 3-7 and Day 8-14 Hazards Outlooks','They are published as maps alone, and none was kept with the records of this site. The center’s words for the same days are under Long Range Forecasts.','published as maps alone.'],
  'hot-dry-windy':['Hot-Dry-Windy Index','The Forest Service draws it as a map and gives no values by place, so there is no record of it here.','drawn as a map, with no values by place.'],
  'heat-risk':['HeatRisk','It is published as maps alone, and none was kept with the records of this site. The heat warnings and advisories in effect are under Active alerts.','published as maps alone.'],
  'storm-severity':['Winter Storm Severity Index','It is published as maps alone, and none was kept with the records of this site. The center’s words on heavy snow and icing are under Winter Weather Outlooks.','published as maps alone.'],
  'fire-elements':['Transport wind, 20 foot wind and the other fire weather elements','The forecast records of this site do not have them hour by hour. The offices give them by day in their fire weather planning forecasts, under Fire Weather.','not in the hourly records of this site.']};
const absentWhy=key=>el('small',{class:'rs-why'},'Not available here: '+ABSENT[key][2]);
const absentLink=(key,label=ABSENT[key][0],why=true)=>pageLink(why?[label,absentWhy(key)]:label,'/not-available/'+key,{class:'rs-off'});
// An entry of a menu or a list: a link, with the reason in its row where no page stands behind it.
const entryLink=(label,to)=>to.startsWith('/not-available/')&&ABSENT[to.slice(15)]?absentLink(to.slice(15),label):pageLink(label,to);
function absentPage(ui,key){
  const [title,why]=ABSENT[key]||['This page','There is no such page here.'];
  return sitePage(ui,title,[title],panel('Not available here','Not available here',el('p',{},why),el('p',{},'It keeps its place because the weather service’s site has it there.')),el('p',{},go('Back','/',()=>history.length>1?history.back():openPage(ui,'/')),' · ',pageLink('Front page','/')));
}
// The account's own pages, under the last entry of the menu.
const MYMENU=[['My places','/places'],['Alerts of my places','/my/alerts'],['My watches','/watches'],['My notices','/notices'],['Settings','/settings']];
// The menu of the weather service's site with its drop-downs: [name, address].
const MENU=[
  ['Home','/'],
  ['Forecast','/forecastmaps',[['Local','/'],['Graphical','/forecast/graphical'],['Aviation','/forecast/aviation'],['Marine','/marine'],
    ['Rivers and Lakes','/forecast/rivers'],['Hurricanes','/forecast/hurricanes'],['Severe Weather','/forecast/severe'],['Fire Weather','/fire'],['Sunrise/Sunset','/forecast/sun'],['Long Range Forecasts','/forecast/long-range'],['Climate Prediction','/forecast/climate'],['Space Weather','/forecast/space']]],
  ['Past Weather','/past',[['Past Weather','/past'],['Astronomical Data','/forecast/sun'],['Certified Weather Data','/past/certified']]],
  ['Safety','/safety'],
  ['Information','/informationcenter',[['Wireless Emergency Alerts','/wrn/wea'],['Brochures','/owlie/publication_brochures'],['Weather-Ready Nation','/wrn'],['Cooperative Observers','/coop'],
    ['Daily Briefing','/briefing'],['Damage/Fatality/Injury Statistics','/hazstat'],['Forecast Models','/information/models'],['GIS Data Portal','/gis'],
    ['NOAA Weather Radio','/nwr'],['Publications','/publications'],['SKYWARN Storm Spotters','/skywarn'],['StormReady','/stormready'],['TsunamiReady','/tsunamiready'],['Service Change Notices','/notification']]],
  ['Education','/education'],['News','/news'],['Search','/find',null,'form'],
  ['About','/about',[['About NWS','/about'],['Organization','/organization'],['For NWS Employees','/not-available/nws-employees'],['National Centers','/ncep'],['Careers','/careers'],['Contact Us','/contact'],['Glossary','/about/glossary'],['Social Media','/socialmedia'],['NWS Transformation','/about/transformation']]],
  ['My Rainshadow','/places',MYMENU]];
// "Search For": the box of the site's menu and of its Search page, with the choice between this site and all of NOAA's.
function searchForm(text=''){
  const input=el('input',{type:'search','data-field':'site-search',maxlength:'100','aria-label':'Search for',value:text}),way=(label,value,on)=>el('label',{},el('input',{type:'radio',name:'where',value,...(on?{checked:''}:{})}),label);
  const form=el('form',{class:'rs-find rs-sitesearch',role:'search','aria-label':'Search this site'},el('label',{},'Search For'),el('div',{class:'rs-find-row'},input,el('button',{type:'submit'},'Go')),el('div',{class:'rs-findwhere'},way('NWS','nws',true),way('All NOAA','noaa',false),el('small',{class:'rs-why'},'All NOAA is not available here: this site does not reach the other sites of NOAA.')));
  form.addEventListener('submit',e=>{e.preventDefault();openPage(theUi,form.elements.where.value==='noaa'?'/not-available/site?address='+encodeURIComponent('search.usa.gov/search?affiliate=noaa.gov'):'/find'+query({q:input.value.trim()})).catch(theUi.error);});
  return form;
}
function siteMenu(){
  const nav=el('nav',{class:'rs-topmenu','aria-label':'Site menu'}),list=el('ul',{});
  for(const [name,href,items,form] of MENU){
    const li=el('li',{},pageLink(name,href,{class:'rs-toplink'}));
    // The forecast pages of the weather service mark these three as menus too, though they open none.
    if(['Safety','Education','News'].includes(name))li.append(el('span',{class:'rs-caretmark','aria-hidden':'true'},'▾'));
    if(items||form){
      const id='rs-menu-'+name.toLowerCase().replace(/\W+/g,'-'),caret=el('button',{type:'button',class:'rs-caret','aria-label':name+' menu','aria-expanded':'false','aria-controls':id},'▾');
      const sub=form?el('div',{id,class:'rs-submenu rs-searchmenu'},searchForm()):el('ul',{id,class:'rs-submenu'},items.map(([label,to])=>el('li',{},entryLink(label,to))));
      caret.addEventListener('click',()=>{const open=!li.classList.contains('rs-open');for(const x of list.children){x.classList.remove('rs-open');x.querySelector('.rs-caret')?.setAttribute('aria-expanded','false');}li.classList.toggle('rs-open',open);caret.setAttribute('aria-expanded',String(open));});
      li.append(caret,sub);
    }
    list.append(li);
  }
  nav.append(list);
  return nav;
}
const closeMenu=()=>{document.body.classList.remove('rs-menu-open');document.querySelector('.rs-menu')?.setAttribute('aria-expanded','false');
  for(const li of document.querySelectorAll('.rs-topmenu .rs-open')){li.classList.remove('rs-open');li.querySelector('.rs-caret')?.setAttribute('aria-expanded','false');}
  if(document.activeElement?.closest?.('.rs-topmenu,.rs-officemenu'))document.activeElement.blur();};
addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
// The banner: Rainshadow's own emblem and name across the top, as the weather service's site has its own; the menu bar
// below it, folded under a button on a phone. The shell's status line speaks only when there is something to say.
function dressHeader(out){
  const bar=document.querySelector('.brand'),side=document.querySelector('.sidebar');
  if(bar&&!bar.classList.contains('rs-siteband')){
    bar.classList.add('rs-siteband');
    document.querySelector('.brand .brand-mark')?.replaceChildren(picture(IMG+'logo.svg','',{width:'44',height:'44'}));
    document.querySelector('.brand h1')?.after(el('p',{class:'rs-tagline'},'Weather forecasts and alerts'));
    const menu=el('button',{type:'button',class:'rs-menu','aria-label':'Menu','aria-expanded':'false'},el('span',{'aria-hidden':'true'}),el('span',{'aria-hidden':'true'}),el('span',{'aria-hidden':'true'}));
    menu.addEventListener('click',()=>{const open=!document.body.classList.contains('rs-menu-open');document.body.classList.toggle('rs-menu-open',open);menu.setAttribute('aria-expanded',String(open));});
    bar.append(menu);side?.append(siteMenu());
    const status=document.getElementById('status'),idle=()=>{if(status.textContent==='All changes saved'&&!status.dataset.error)status.dataset.idle='';else delete status.dataset.idle;};
    if(status){new MutationObserver(idle).observe(status,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-error']});idle();}
  }
  document.querySelector('.sidebar-foot')?.replaceChildren();
  const main=document.querySelector('.app-main');
  if(main){document.querySelector('.rs-footer')?.remove();main.append(siteFooter());}
}
// The foot of the page as the weather service's: the address block, with the forecast office whose page or point is shown,
// and its two columns of links.
const FOOT=[[['Disclaimer','/about/disclaimer'],['Information Quality','/about/quality'],['Help','/help'],['Glossary','/about/glossary']],
  [['Privacy Policy','/about/privacy'],['Freedom of Information Act (FOIA)','/about/foia'],['About Us','/about/rainshadow'],['Career Opportunities','/careers']]];
let footOf=null;
const footAddress=o=>o?[el('span',{},'Forecast office: '+o.issuer),...(o.address||'').split(/,\s*(?=[^,]*,\s*[A-Z]{2} \d{5})/).filter(Boolean).map(x=>el('span',{},x)),o.phone?el('span',{},o.phone):null,o.website?el('span',{},'On the web: '+o.website):null].filter(Boolean):[];
const footOffice=o=>{footOf=o;document.querySelector('.rs-footoffice')?.replaceChildren(...footAddress(o));};
function siteFooter(){
  return el('footer',{class:'rs-footer'},el('span',{class:'rs-footmark'},picture(IMG+'logo.svg','',{width:'40',height:'40'})),
    el('address',{},el('strong',{},'Rainshadow'),el('span',{},'An independent weather site, not a government one'),el('span',{class:'rs-footoffice'},footAddress(footOf)),pageLink('Comments? Questions? Please Contact Us.','/contact',{class:'rs-footcontact'})),
    FOOT.map(links=>el('ul',{},links.map(([label,to])=>el('li',{},pageLink(label,to))))));
}

// ---- list pages ---------------------------------------------------------------------------------------------
function renderList(shown,ui){
  section=ui.section;setView(view);document.body.dataset.section=ui.section;closeMenu();footOffice(null);
  // The weather service's front page and its offices are 960 pixels wide, its forecast pages 1,124.
  // The pages of forecast.weather.gov (a point's, the text products) are the wide ones; those of www.weather.gov the narrow.
  document.body.classList.toggle('rs-narrow',ui.section==='places'?view==='list':!(ui.section==='page'&&/^\/products\b(?!\?office=\w+$)/.test(state.page||'')));
  if(ui.section==='home')return state.search?searchPage(ui,state.q):homePage(ui);
  if(ui.section==='page')return otherPage(ui);
  if(ui.section==='alerts')return view==='list'?alertList(ui):el('div');
  if(ui.section==='watches')return view==='list'?standsOn(ui,'watches',needWatches,()=>watchList(ui)):el('div');
  if(ui.section==='notices')return view==='list'?standsOn(ui,'notices',needNotices,()=>noticeList(ui)):el('div');
  if(ui.section==='settings')return el('div');
  return view==='list'?myPage(ui):el('div');
}
// Reads that parts of the pages share, kept until the next refresh.
const shared=(ui,key,read)=>{const a=aux(ui);a.shared??=new Map();if(!a.shared.has(key))a.shared.set(key,read());return a.shared.get(key);};
const nationalHazards=ui=>shared(ui,'hazards',()=>ui.call(TOOL.hazards,{}));
// The alerts still open, for the offices and the points: the list every page loads has them.
const openAlerts=ui=>(aux(ui).every||[]).filter(live).sort(byRank);
const productList=(ui,args)=>shared(ui,'products '+JSON.stringify(args),async()=>(await ui.call(TOOL.products,{...args,limit:200})).products);
const productOf=(ui,id)=>shared(ui,'product '+id,async()=>(await ui.call(TOOL.product,{id})).product);
const latestProduct=(ui,args)=>shared(ui,'latest '+JSON.stringify(args),()=>ui.call(TOOL.product,args).then(r=>r.product,e=>{if(e.code==='not_found')return null;throw e;}));
// An office with the newest report and the days ahead at each of its points, in one read: from the forecast office's own
// forecast unless another source is named.
const officeNow=(ui,id,source_id=officeSource(ui))=>shared(ui,'office '+id+' '+source_id+' '+state.unit,()=>ui.call(TOOL.office,{id,...(source_id?{source_id}:{}),...unitArg()}));
const officeTexts=(ui,id)=>shared(ui,'texts '+id,async()=>(await ui.call(TOOL.products,{office_id:id,with_text:true,limit:200})).products);
// The newest report at a place, read with its office's other points when the office is held.
async function reportAt(ui,place){
  if(officeOf(ui,place.office_id)){const r=await officeNow(ui,place.office_id),at=r.points.find(x=>x.place.id===place.id);if(at)return {observation:at.observation,units:r.units};}
  return shared(ui,'report '+place.id+' '+state.unit,()=>ui.call(TOOL.conditions,{id:place.id,...unitArg()}));
}
const officeOf=(ui,id)=>(aux(ui).offices||[]).find(o=>o.id===String(id||'').toUpperCase())||null;
// The weather pages show the weather service's own forecast, whatever source the account reads by default: the forecast
// office's, in periods and words, and its digital forecast database's hours for the graph and the table.
const officeSource=ui=>{const w=aux(ui).sources||[];return (w.find(s=>s.id==='nws')||w.find(s=>s.id===aux(ui).preferences?.default_source_id)||w[0])?.id;};
const gridSource=ui=>(aux(ui).sources||[]).find(s=>s.id==='ndfd')?.id||officeSource(ui);
// A part of a page that is filled once its data is read; it says so when the data cannot be read.
function filled(node,read){
  node.dataset.late='';   // until its content is there
  (async()=>{const parts=await read();if(parts!==undefined)node.replaceChildren(...[parts].flat().filter(Boolean));loaded(node);})()
    .catch(e=>{node.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));loaded(node);});
  return node;
}
const later=(read,attrs={})=>filled(el('div',attrs,el('p',{class:'rs-muted'},'Loading…')),read);

// The place search, top left on every page as on the weather service's: a city and state or a ZIP code, then Go. One answer
// near enough opens its forecast at once; several places of the name, none, or one far from every forecast point here are
// answered on a page.
const NEAR=50;
async function findPlace(ui,q,{remember=false}={}){
  state.found=null;
  if(!q)return openPage(ui,'/search?q=');
  const r=await ui.call(TOOL.search,{query:q,limit:50}),one=r.places.length===1&&!(r.places[0].match?.distance_mi>NEAR)?r.places[0]:null;
  if(!one)return openPage(ui,'/search?q='+encodeURIComponent(q));
  if(one.match&&!one.match.text.toLowerCase().startsWith(one.name.toLowerCase()+','))state.found={id:one.id,text:one.match.text,miles:one.match.distance_mi};
  await openPlace(ui,one.id);
  if(remember&&!one.saved&&ui.has(TOOL.save))await addPlace(ui,{query:one.name,choose:one.id});
}
function findBox(ui,plain=false){
  const input=el('input',{type:'search','data-field':'find',maxlength:'100','aria-label':'City and state, or ZIP code',placeholder:plain?'':'Enter location ...',value:state.q||''});
  const form=el('form',{class:'rs-find'+(plain?' rs-find-plain':''),role:'search','aria-label':'Find a place'},plain?null:el('label',{},'Local forecast by',el('br'),'"City, St" or ZIP code'),el('div',{class:'rs-find-row'},input,el('button',{type:'submit'},'Go')),pageLink(plain?'View Location Examples':'Location Help','/search?q=',{class:'rs-locationhelp'}));
  form.addEventListener('submit',e=>{e.preventDefault();findPlace(ui,input.value.trim()).catch(ui.error);});
  return form;
}
// The Weather Prediction Center's short range discussion, its own headlines and opening: the headline across the top.
async function nationalHeadline(ui){
  const p=ui.has(TOOL.products)?await latestProduct(ui,{type:'PMDSPD'}):null;if(!p)return {};
  const paras=p.text.split(/\n\s*\n/).map(x=>x.replace(/\s+/g,' ').trim()),isHead=x=>/^\.\.\..*\.\.\.$/.test(x),heads=paras.filter(isHead).map(x=>x.replace(/^\.+|\.+$/g,''));
  const body=paras.slice(paras.findLastIndex(isHead)+1).find(x=>x.length>80)||'';
  return {id:p.id,headline:heads[0]||p.title,text:body.split(/(?<=\.)\s+/).slice(0,2).join(' ')};
}
function newsBox(ui,after=null){
  return later(async()=>{
    await after;
    const {id,headline,text}=await nationalHeadline(ui);
    const mark=el('span',{class:'rs-newsmark','aria-hidden':'true'},(()=>{const s=drawing('svg',{viewBox:'0 0 40 36',width:'38',height:'34'});s.append(drawing('path',{d:'M20 1.500 38.500 34h-37z',fill:'#fff',stroke:'#fff','stroke-width':'3','stroke-linejoin':'round'}),drawing('path',{d:'M20 11v12M20 26.500v4',stroke:'#135997','stroke-width':'4.500'}));return s;})());
    if(!id)return [mark,el('div',{},el('h2',{},'No national headline'),el('p',{},'No short range forecast discussion is available.'))];
    return [mark,el('div',{},el('h2',{},headline),el('p',{},text+' ',pageLink('Read More >','/products/'+id,{class:'rs-readmore'})))];
  },{class:'rs-topnews'});
}
const topRow=ui=>el('div',{class:'rs-toprow rs-sitetop'},findBox(ui),newsBox(ui));
// A program of the weather service with headlines of its own in that place: five, and the others after a click.
const programNews=name=>later(async()=>{
  const list=(await siteIndex()).programs[name]?.news||[],row=([text,to],i)=>el('li',i<5?{}:{class:'rs-morenews'},pageLink(text,to||'/'+name)),ul=el('ul',{},list.map(row)),more=el('button',{type:'button',class:'rs-linkbutton'},'Additional Headlines');
  more.addEventListener('click',()=>{ul.classList.add('rs-allnews');more.remove();});
  return [el('h2',{},'News Headlines'),ul,list.length>5?more:null];
},{class:'rs-programnews'});
// The lists of a program or a region at the foot of its pages.
const footLists=list=>el('div',{class:'rs-biglist rs-regionlist'},list.map(([h,to,items])=>el('section',{},el('h2',{},to?pageLink(h,to):h),el('ul',{},items.map(([l,t])=>el('li',{},t?pageLink(l,t):l))))));
// "Customize Your …": the green box of the weather service's site. It opens the forecast of the place typed; with Remember Me
// the place is kept as well, under My Rainshadow.
function customizeBox(ui){
  const input=el('input',{type:'text','data-field':'customize',maxlength:'100','aria-label':'Your city and state, or ZIP code',placeholder:'City, ST'});
  const remember=el('input',{type:'checkbox','data-field':'remember'}),form=el('form',{class:'rs-customform','aria-label':'Get weather'},input,el('span',{},'Enter Your City, ST or ZIP Code'),
    ui.has(TOOL.save)?el('label',{},remember,'Remember Me'):null,el('button',{type:'submit'},'Get Weather'),pageLink('Privacy Policy','/about/privacy',{class:'rs-customnote'}));
  form.addEventListener('submit',e=>{e.preventDefault();findPlace(ui,input.value.trim(),{remember:remember.checked}).catch(ui.error);});
  return el('aside',{class:'rs-customize','aria-label':'Customize Your Rainshadow'},el('h2',{},'Customize Your Rainshadow'),form);
}

// ---- the front page: the nation's hazards on a map --------------------------------------------------------------
const TABS=[['Active alerts','/alerts'],['Forecast maps','/forecastmaps'],['Radar','/radar',[['Standard Radar (Low Bandwidth)','/radar'],['Enhanced Radar','/radar?view=enhanced']]],['Rivers, lakes, rainfall','/forecast/rivers'],['Air quality','/air'],['Satellite','/satellite'],['Current','/current']];
const stamp=iso=>{const d=formatter('UTC',{month:'2-digit',day:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(iso)).split(', ');return d[0]+' at '+d[1]+' UTC';};
// The band to the safety pages at the foot of the front page, with the weather service's own pictures of the weather.
const safetyBand=()=>{const band=pageLink(null,'/safety',{class:'rs-safetyband'});
  band.append(el('span',{class:'rs-safetypics','aria-hidden':'true'},[['cold',false],['blizzard',false],['rain',false],['tsra_hi',false],['snow',true],['fzra',false],['hot',false],['dust',false],['tornado',false],['hurricane',false],['rain_showers',false],['tsra',true],['fog',false],['smoke',false],['snow',false],['wind_sct',false]].map(([n,night])=>picture(IMG+'nws/'+(night?'night':'day')+'/'+n+'.png','',{width:'86',height:'86'}))),
    el('span',{class:'rs-safetysay'},el('strong',{},'Weather Safety'),el('span',{},'Before, During, and After Hazardous Weather')));
  return band;};
// The row at the foot of the site's pages: where the weather service can be followed on other sites, and its feed. This site
// reaches neither, and says so in the row; each entry opens the page that says it in full.
const FOLLOW=[['X','twitter.com/nws'],['Facebook','www.facebook.com/nws'],['YouTube','www.youtube.com/usweathergov'],['Instagram','instagram.com/nws'],['Bluesky','bsky.app/profile/nws.noaa.gov']];
const followRow=(links=FOLLOW.slice(0,3),feed='NWS')=>el('div',{class:'rs-follow'},el('ul',{},links.map(([name,to])=>el('li',{},pageLink([picture(IMG+'follow.svg','',{width:'16',height:'16'}),'Follow us on '+name],'/not-available/site?address='+encodeURIComponent(to))))),
  pageLink([picture(IMG+'follow.svg','',{width:'16',height:'16'}),feed+' RSS Feed'],'/not-available/feeds'),el('small',{class:'rs-why'},'Not available here: this site reaches no other site and sends no feeds.'));
function homePage(ui){
  const page=el('div',{class:'rs-listpage rs-home'}),mapBox=el('div',{class:'rs-usmap'},el('p',{class:'rs-muted'},'Loading…')),key=el('div',{class:'rs-uslegend'});
  page.append(topRow(ui),el('div',{class:'rs-homecols'},customizeBox(ui),el('div',{class:'rs-homemain'},el('nav',{class:'rs-hometabs','aria-label':'National maps'},el('ul',{class:'rs-officemenu'},TABS.map(([label,href,more])=>el('li',{},pageLink(label,href),more?el('div',{class:'rs-drop'},el('ul',{},more.map(([l,to])=>el('li',{},pageLink(l,to))))):null)))),mapBox,
    el('p',{class:'rs-maphint'},el('span',{},'Click on the map above for detailed alerts'),absentLink('feeds','Public Alerts in XML/CAP v1.2 and ATOM Formats')),key)),safetyBand(),followRow(FOLLOW));
  (async()=>{
    const r=await nationalHazards(ui),{box,ready}=drawnMap('us','Map of the watches, warnings and advisories in effect across the United States: '+(r.hazards.map(h=>h.event+' ('+h.zones.length+' zones)').join(', ')||'none'),r.hazards,
      [el('p',{class:'rs-mapstamp'},'Created: '+stamp(r.valid_at)),el('p',{class:'rs-territories'},[['American Samoa','AS'],['Guam','GU'],['Puerto Rico/Virgin Islands','PR']].map(([label,s])=>pageLink(label,'/alerts?state='+s)))]);
    mapBox.replaceChildren(box);key.replaceChildren(legend(ui,r.hazards));
    const m=await ready;
    // A click opens the forecast office of the county or marine zone clicked, or the alerts of its state.
    box.addEventListener('click',e=>{if(e.target.closest('a'))return;const b=box.getBoundingClientRect(),hit=zoneAt(m,(e.clientX-b.left)/b.width*m.width,(e.clientY-b.top)/b.height*m.height);
      if(hit)openPage(ui,officeOf(ui,hit.office)?'/'+hit.office.toLowerCase():'/alerts?state='+hit.zone.slice(0,2)).catch(ui.error);});
    loaded(page);
  })().catch(e=>{mapBox.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));loaded(page);});
  return page;
}
function zoneAt(m,x,y){
  const c=document.createElement('canvas').getContext('2d');
  for(const [zone,[office,d]] of Object.entries(m.zones))if(zone[2]==='C'||!/^[A-Z]{2}[CZ]/.test(zone)||WATERS.test(zone))if(c.isPointInPath(new Path2D(d),x,y))return {zone,office:m.offices[office]};
  return null;
}

// ---- a forecast office ------------------------------------------------------------------------------------------
const officeTitle=o=>'Forecast Office '+o.name;
const crumbs=(...parts)=>el('p',{class:'rs-crumbs'},pageLink('Rainshadow','/'),...parts.flatMap(p=>[' > ',p]));
// The office's drop-downs under its name, each with the entries the office has there on the weather service's site
// (gui/www/info/office-menus.js). An entry without a page here says why in its row, and opens the page that says so.
const OFFICEWHY={own:'a page of the office’s own.',map:'a map that a program draws.',program:'a program of weather.gov.',site:'another site.',file:'a file.',form:'a form that writes to the office.',product:'none is held for this office.',station:'its reports are not held.'};
function officeMenus(ui,o){
  const nav=el('nav',{class:'rs-officelinks','aria-label':'Office sections'}),point=o.places[0]?.id||'';
  return filled(nav,async()=>el('ul',{class:'rs-officemenu'},((await infoFile('office-menus'))[o.id]?.menus||[]).map(([name,rows])=>el('li',{},
    el('button',{type:'button','aria-haspopup':'true'},name),
    el('div',{class:'rs-drop'},el('ul',{},rows.map(([label,to,why])=>el('li',{},pageLink(why?[label,el('small',{class:'rs-why'},'Not available here: '+OFFICEWHY[why])]:label,to.replace('{point}',encodeURIComponent(point)),why?{class:'rs-off'}:{})))))))));
}
// The arrows beside the office's map lead to the offices around it, and "Zoom Out" to the nation's map. A neighbor that is
// not one of this site's offices keeps its arrow, which opens the page that says so.
function officeArrows(ui,o){
  return later(async()=>{
    const around=(await infoFile('office-menus'))[o.id]?.around||{},cell=at=>{
      if(!at)return pageLink('Zoom Out','/',{class:'rs-zoomout'});
      const next=around[at],s=drawing('svg',{viewBox:'0 0 16 16','aria-hidden':'true'},drawing('path',{d:'M8 1 14 9H10.5V15H5.5V9H2Z',transform:'rotate('+45*['n','ne','e','se','s','sw','w','nw'].indexOf(at)+' 8 8)'}));
      if(!next)return el('span',{class:'rs-arrow'},s);
      const mine=officeOf(ui,next[0]),name=mine?mine.name:next[1]+' (not one of the forecast offices of this site)',a=pageLink(null,mine?'/'+next[0].toLowerCase():'/not-available/site?address='+encodeURIComponent('www.weather.gov/'+next[0].toLowerCase()),{class:'rs-arrow',title:name,'aria-label':'Forecast office: '+name});
      a.append(s);return a;
    };
    return ['nw','n','ne','w',null,'e','sw','s','se'].map(cell);
  },{class:'rs-arrows'});
}
function officePage(ui,o){
  const id=o.id,tz=o.timezone,q='?office='+id,page=el('div',{class:'rs-listpage rs-office','data-office':id});
  footOffice(o);
  const row=(...kids)=>el('div',{class:'rs-officerow'},...kids);
  const links=officeMenus(ui,o);
  const mapRow=later(async()=>{
    const r=await nationalHazards(ui),m=await mapFile(id.toLowerCase()),seen=r.hazards.map(h=>({...h,zones:h.zones.filter(z=>(isFire(h.event)&&m.fire[z])||m.zones[z])})).filter(h=>h.zones.length);
    return [el('p',{class:'rs-mapcall'},'Click a location below for detailed forecast.'),
      el('div',{class:'rs-officemaprow'},officeMap(ui,o,seen,{clicks:true}),el('div',{class:'rs-hazardkey'},el('div',{class:'rs-hazardhead'},pageLink('Watches, Warnings & Advisories','/alerts'+q),officeArrows(ui,o)),legend(ui,seen,{link:'/alerts'+q+'&event=',direct:true}))),
      el('p',{class:'rs-mapupdate'},'Last Map Update: '+when(r.valid_at,tz)+' '+zoneName(tz,r.valid_at))];
  },{class:'rs-officemapbox'});
  page.append(topRow(ui),el('div',{class:'rs-homecols'},customizeBox(ui),el('div',{class:'rs-homemain rs-officemain'},
    row(el('div',{class:'rs-officehead'},el('div',{},el('h1',{class:'rs-officetitle'},officeTitle(o)),crumbs(o.name)),el('div',{class:'rs-officearea'},el('strong',{},o.name),el('span',{},'Weather Forecast Office')))),
    row(links),row(headlineStories(ui,o)),row(mapRow),row(productSelector(ui,o)))),thumbnails(ui,o),later(async()=>followRow((await infoFile('office-menus'))[id]?.follow,id)));
  return page;
}
// The headline graphics: a tab for each hazard in effect in the office's zones, as an office shows its top stories, each a
// card with the product's own what, where, when and impacts beside the map of its zones; with none in effect, the weather
// at the office's points now.
function headlineStories(ui,o){
  return later(async()=>{
    // Three headlines, of different events when there are as many.
    const mine=openAlerts(ui).filter(x=>x.office_id===o.id),first=mine.filter((x,i)=>mine.findIndex(y=>y.event===x.event)===i),stories=[...first,...mine.filter(x=>!first.includes(x))].slice(0,3);
    if(!stories.length){
      const r=await officeNow(ui,o.id),now=r.points.map(x=>[x.place,{observation:x.observation,units:r.units}]);
      return [el('div',{class:'rs-storytabs'},el('span',{class:'rs-storyone'},'No watches, warnings or advisories for the forecast points')),
        el('div',{class:'rs-storypanel'},el('div',{class:'rs-storycard'},el('div',{class:'rs-storytitle'},el('h4',{},'Weather now'),el('span',{},'Weather Forecast Office',el('br'),o.name)),
          el('div',{class:'rs-storybody'},el('div',{class:'rs-storytext'},el('ul',{},now.map(([p,c])=>el('li',{},p.name+': '+(c.observation?num(c.observation.temp,0)+'°'+c.units.temperature+', '+obWords(c.observation):'no report'))))),
            valueMap(ui,o,new Map(now.filter(([,c])=>c.observation).map(([p,c])=>[p.id,num(c.observation.temp,0)+'°'])),'Temperatures now'))))];
    }
    const tabs=el('div',{class:'rs-storytabs',role:'tablist'}),panels=el('div',{class:'rs-storypanels'});
    stories.forEach((x,i)=>{
      const tab=el('button',{type:'button',role:'tab',id:'rs-story-tab-'+i,'aria-selected':String(i===0),'aria-controls':'rs-story-'+i},x.event+' until '+shortWhen(x.ends,x.timezone||o.timezone));
      const pane=el('div',{class:'rs-storypanel',role:'tabpanel',id:'rs-story-'+i,'aria-labelledby':'rs-story-tab-'+i},storyCard(ui,o,x));pane.hidden=i!==0;
      tab.addEventListener('click',()=>{for(const t of tabs.children)t.setAttribute('aria-selected',String(t===tab));for(const pn of panels.children)pn.hidden=pn!==pane;});
      tabs.append(tab);panels.append(pane);
    });
    return [tabs,panels];
  },{class:'rs-stories','aria-label':'Headlines'});
}
// One headline graphic, from the alert's latest message: the product's own What, Where, When and Impacts sections and its
// precautions when it is written that way; otherwise its headline alone. Nothing is added to the product's words.
function storyCard(ui,o,x){
  const zone=x.timezone||o.timezone,text=later(async()=>{
    const m=ui.has(TOOL.alert)?(await ui.call(TOOL.alert,{id:x.id})).alert:null,msg=m?.messages?.[m.messages.length-1],parts=storyParts(msg?.description||'');
    const own=[['What',parts.WHAT],['Where',parts.WHERE],['When',parts.WHEN],['Impacts',parts.IMPACTS]].filter(([,v])=>v),words=msg?.headline||x.headline;
    return own.length?own.flatMap(([k,v])=>[el('h5',{},k),el('p',{},v)]):[el('p',{},words?'...'+words+'...':x.event)];
  },{class:'rs-storytext'});
  const card=el('div',{class:'rs-storycard','data-alert-id':x.id},el('div',{class:'rs-storytitle'},swatch(x),el('h4',{},x.event),el('span',{},'Weather Forecast Office',el('br'),o.name,el('br'),dayOf(isoToWall(x.onset,zone).slice(0,10)))),
    el('div',{class:'rs-storybody'},text,el('div',{class:'rs-storymap'},officeMap(ui,o,[asHazard(x)],{points:false,label:'Map of the zones of the '+x.event}),el('div',{class:'rs-storykey'},el('b',{},'Hazards'),el('span',{},swatch(x),x.event)))));
  const caption=el('p',{class:'rs-storycaption'},x.headline?'...'+x.headline+'...':x.event);caption.hidden=true;
  const show=el('button',{type:'button',class:'rs-linkbutton','aria-expanded':'false'},'Show Caption');
  show.addEventListener('click',()=>{caption.hidden=!caption.hidden;show.textContent=caption.hidden?'Show Caption':'Hide Caption';show.setAttribute('aria-expanded',String(!caption.hidden));});
  return el('div',{},card,el('div',{class:'rs-storyfoot'},show,go('Read the product','/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id))),caption);
}
// "* WHAT...", "* WHERE...", "* WHEN...", "* IMPACTS..." sections of a weather service product, when it has them.
function storyParts(description){
  const out={},re=/\*\s*(WHAT|WHERE|WHEN|IMPACTS)\.\.\.([\s\S]*?)(?=\n\s*\*\s*[A-Z ]+\.\.\.|$)/g;
  for(const m of String(description).matchAll(re))out[m[1]]=m[2].replace(/\s+/g,' ').trim();
  return out;
}
// An office's product goes by its kind, with the station where there are several; a national center's by its own title.
const BASIN={TWOAT:' (Atlantic)',TWOEP:' (Eastern North Pacific)'};
const WATERS_OF={OFFPZ5:'Washington and Oregon',OFFPZ6:'California',OFFNT1:'New England',OFFNT2:'west central North Atlantic',HSFAT1:'North Atlantic',HSFEP1:'North Pacific'};
const productLabel=p=>p.office_id?p.name+(p.station?' ('+p.station+')':''):WATERS_OF[p.type]?p.name+': '+WATERS_OF[p.type]:/^(PMDEPD|PMD90D|QPF|UVI|TSU|COD)/.test(p.type)?p.name:p.title+(BASIN[p.type]||'');
// The zone forecasts of an office's points: the words of its zone forecast product, which a point's own page prints.
const zoneForecasts=async(ui,o)=>(await officeNow(ui,o.id,officeSource(ui))).points.filter(x=>x.issued_at&&/^iss-nws-/.test(x.issuance_id||'')).map(x=>({id:'zfp:'+x.place.id,type:'ZFP',name:'Zone Forecast Product ('+x.place.name+')',office_id:o.id,station:null,title:'Zone Forecast Product',issuer:o.issuer,issued_at:x.issued_at,is_latest:true,href:'/places/'+encodeURIComponent(x.place.id)+'/text'}));
const productHref=p=>p.href||'/products/'+p.id;
const clockDay=(iso,tz)=>formatter(tz,{hour:'2-digit',minute:'2-digit'}).format(new Date(iso)).toLowerCase()+' '+formatter(tz,{weekday:'short'}).format(new Date(iso));
// The text product selector: the office's latest products, newest first, each with its time and its type as the weather
// service's selector prints them; the selected one opens in this window.
function productSelector(ui,o){
  const pick=el('select',{'aria-label':'Text product'},el('option',{value:''},'Latest Text Products Issued by '+o.id));
  filled(el('div'),async()=>{const all=[...(await officeTexts(ui,o.id)).filter(p=>p.is_latest),...await zoneForecasts(ui,o)].sort((a,b)=>Date.parse(b.issued_at)-Date.parse(a.issued_at)||(a.name<b.name?-1:1));
    for(const p of all)pick.append(el('option',{value:productHref(p),'data-type':p.type},clockDay(p.issued_at,o.timezone)+': ('+p.type+') '+productLabel(p)));});
  pick.addEventListener('change',()=>{if(pick.value)openPage(ui,pick.value).catch(ui.error);});
  return el('section',{class:'rs-productpick','aria-label':'Text product selector'},el('h3',{},'Text Product Selector (selected product opens in current window)'),el('div',{},pick));
}
// The picture tiles at the foot of an office's page: the ones the office has there, in its order and words, each with the
// site's own picture where that is a drawing that stays, and where it is a map or a report of the day, with this site's.
const TEXTS={'/forecast/fire':['FWF'],'/forecast/marine':['CWF','NSH','SRF'],'/forecast/aviation':['TAF'],'/past':['CLI','CF6']},CENTER={'/forecast/hurricanes':['TWOAT','TWOEP'],'/forecast/winter':['QPFHSD'],'/forecast/severe':['SWODY1'],'/forecast/rainfall':['QPFERD']};
function thumbnails(ui,o){
  const small=lines=>el('span',{class:'rs-thumbtext'},lines.join('\n')),none=()=>el('span',{class:'rs-thumbnone'},'None now'),words=p=>p?small(p.text.split('\n').slice(3,24)):none();
  const values=async(read,label)=>valueMap(ui,o,new Map((await officeNow(ui,o.id)).points.map(x=>[x.place.id,read(x)]).filter(([,v])=>v!=null)),label);
  const drawn=async to=>{
    const u=new URL(to,location.origin),path=u.pathname,mine=u.searchParams.get('office')===o.id,type=u.searchParams.get('type'),texts=async()=>(await officeTexts(ui,o.id)).filter(p=>p.is_latest);
    if(path==='/radar'||path==='/satellite')return skyPicture(ui,path.slice(1),o);
    if(path==='/forecast/chart')return drawnPicture(ui,{what:'chart'});
    if(path==='/forecast/graphical')return mine?values(x=>{const d=x.days.find(d=>d.high!=null);return d?num(d.high,0)+'°':null;},'High temperatures'):drawnPicture(ui,{what:'high'});
    if(path==='/current')return values(x=>x.observation?num(x.observation.temp,0)+'°':null,'Temperatures now');
    if(path==='/forecast/drought')return values(x=>x.place.drought?x.place.drought.class||'None':null,'Drought');
    if(path==='/forecast/rivers')return gaugeMap(ui,o,(await allGauges(ui)).filter(g=>g.office_id===o.id),false);
    if(path==='/alerts'){const r=await nationalHazards(ui),m=await mapFile(o.id.toLowerCase());return officeMap(ui,o,r.hazards.map(h=>({...h,zones:h.zones.filter(z=>(isFire(h.event)&&m.fire[z])||m.zones[z])})).filter(h=>h.zones.length),{points:false});}
    if(path==='/products')return type?words((await texts()).find(p=>p.type===type)):small((await texts()).map(productLabel));
    if(path==='/past'&&mine){const chart=await (await kit('climate')).stamp(ui,o);if(chart)return chart;}
    if(TEXTS[path]){const all=await texts();return words(TEXTS[path].map(t=>all.find(p=>p.type===t)).find(Boolean));}
    if(CENTER[path]){for(const t of CENTER[path]){const p=await latestProduct(ui,{type:t});if(p)return words(p);}return none();}
    if(path.endsWith('/graph'))return small((await officeNow(ui,o.id)).points[0].days.slice(0,7).map(d=>[d.day_name||d.date,d.high!=null?'High '+num(d.high,0):'',d.low!=null?'Low '+num(d.low,0):''].filter(Boolean).join('  ')));
    return null;
  };
  const tile=([label,to,why,pic],point)=>{
    const a=pageLink(null,to.replace('{point}',encodeURIComponent(point)),{class:'rs-thumb'+(why?' rs-off':'')}),away=!!why||to.startsWith('/not-available/'),box=el('span',{class:'rs-thumbpic'});
    if(pic)box.append(picture(IMG+'offices/'+pic,'',{loading:'lazy'}));else if(away)box.append(el('span',{class:'rs-thumbnone'},'Not available here'));else box.append(later(async()=>await drawn(a.getAttribute('href'))||none(),{class:'rs-thumbmap'}));
    a.append(box,el('span',{},label));if(away)a.append(el('small',{class:'rs-why'},'Not available here: '+(why?OFFICEWHY[why]:ABSENT[to.slice(15)][2])));return a;
  };
  return filled(el('nav',{class:'rs-thumbs','aria-label':'More from this office'}),async()=>((await infoFile('office-menus'))[o.id]?.tiles||[]).map(t=>tile(t,o.places[0]?.id||'')));
}
// The office's map with a value printed at each of its points: the weather service's graphical forecast at the forecast
// points the data has, not a grid between them.
function valueMap(ui,o,values,label){
  const {box,ready}=drawnMap(o.id.toLowerCase(),label+': '+o.places.filter(p=>values.has(p.id)).map(p=>p.name+' '+values.get(p.id)).join(', '),[]);
  box.classList.add('rs-officemap','rs-valuemap');
  ready.then(m=>{
    const spots=o.places.filter(p=>values.has(p.id)&&p.lat!=null).map(p=>({text:values.get(p.id),x:(p.lon-m.w)/(m.e-m.w)*100,y:(m.n-p.lat)/(m.n-m.s)*100})),all=spots.map(s=>at(el('span',{class:'rs-value'},s.text),[s.x,s.y]));
    box.append(...all);thinned(box,spots,all);
  });
  return box;
}
// On a map as small as a stamp, and on the nation's, the values that would cover one another are left out; the page behind
// the stamp, and the table under the national map, have them all.
function thinned(box,spots,all,always=false){
  const thin=()=>{const w=box.clientWidth,h=box.clientHeight,kept=[];if(!w)return;spots.forEach((s,i)=>{const big=w>240,half=(s.text.length*(big?8:4.6))/2+(big?6:1),tall=big?11:5,b=[s.x*w/100-half,s.y*h/100-tall,s.x*w/100+half,s.y*h/100+tall],clash=(always||w<=460)&&kept.some(k=>b[0]<k[2]&&k[0]<b[2]&&b[1]<k[3]&&k[1]<b[3]);all[i].hidden=clash;if(!clash)kept.push(b);});};
  if(typeof ResizeObserver==='function')new ResizeObserver(thin).observe(box);else thin();
}

// ---- a place search, answered as the forecast site answers one ---------------------------------------------------
// The forecast site answers a search on a page of its own: a blue band that says how many places matched, the search again in
// a box at the left, and the places as a list of links, "Name, ST (County)".
function searchPage(ui,q){
  if(!q)return el('div',{class:'rs-listpage rs-search-page'},topRow(ui),el('div',{class:'rs-matches'},el('h2',{},'Location Help'),locationHelp(ui,false)));
  const page=(first,second,...body)=>[el('header',{class:'rs-answerband'},el('h2',{},first),el('p',{},second)),el('div',{class:'rs-answercols'},findBox(ui),el('div',{},...body))];
  return el('div',{class:'rs-listpage rs-search-page'},later(async()=>{
    const r=await ui.call(TOOL.search,{query:q,limit:50});
    if(!r.places.length)return page('Location not found','Please try another search',el('p',{class:'rs-notfound'},'Sorry, “'+q+'” was not found.'),locationHelp(ui));
    // A town or a ZIP code under its own name, with the forecast point that answers for it; a forecast point under its own.
    const list=el('ul',{class:'rs-matchlist'},r.places.map(p=>{const [county,st]=p.region.split(/, (?=[A-Z]{2}$)/),own=p.name+(st?', '+st:'')+' ('+county+')',m=p.match;return el('li',{'data-result-id':p.id,...(m?{'data-match':m.text}:{})},
      go(m?m.text:own,placeHref(p.id),()=>{state.found=m?{id:p.id,text:m.text,miles:m.distance_mi}:null;return openPlace(ui,p.id);},{'data-place-link':p.id}),
      m?el('span',{class:'rs-muted'},(m.distance_mi>NEAR?'no forecast of its own here; the nearest forecast point is ':'forecast point: ')+p.name+(st?', '+st:'')+(m.distance_mi>=1?', '+m.distance_mi+(m.distance_mi===1?' mile':' miles')+' away':'')):null);}));
    const many=r.places.length>1;
    return page(many?'More than one location matched your submission':'One location matched your submission',many?'Please select one of the following choices':'Open it for its forecast',list,r.total>r.places.length?el('p',{class:'rs-muted'},'The first '+r.places.length+' of '+r.total+' are listed. Type more of the name to see fewer.'):null);
  },{class:'rs-matches','aria-label':'Places found'}));
}
function locationHelp(ui,titled=true){
  const offices=aux(ui).offices||[],n=offices.reduce((s,o)=>s+o.places.length,0);
  return el('div',{class:'rs-help'},titled?el('h3',{},'Location help'):null,el('p',{},'Type a city and state (Berkeley, CA), a five-digit ZIP code, an airport or a county. The answer is the nearest of the '+n+' forecast points of this site, with its distance; a name that several towns share lists them all.'),
    el('dl',{class:'rs-officepoints'},offices.flatMap(o=>[el('dt',{},pageLink(o.name,'/'+o.id.toLowerCase())),el('dd',{},o.places.flatMap((p,i)=>[i?', ':'',go(p.name,placeHref(p.id),()=>openPlace(ui,p.id))]))])));
}
const openList=(ui,name)=>{state.q='';state.search=false;setView('list');return ui.navigate(name).then(toTop);};

// ---- My Rainshadow: the account's own pages ------------------------------------------------------------------------
// The weather service's site remembers one place; Rainshadow remembers several, under the holder's own names, with an alert
// rule each, and keeps watches, notices and which alerts were acknowledged. All of it lives here; no weather page shows it.
const myNav=here=>el('nav',{class:'rs-hometabs rs-mynav','aria-label':'My Rainshadow'},MYMENU.map(([label,href])=>pageLink(label,href,href===here?{'aria-current':'page'}:{})));
const myFrame=(here,title,lead,...body)=>el('div',{class:'rs-listpage rs-places-page'},myNav(here),el('div',{class:'rs-intro'},el('h2',{},title),lead?el('p',{},lead):null),...body);
const myAlertLink=(x,label=x.event)=>pageLink(label,'/my/alerts/'+encodeURIComponent(x.id),{'data-alert-link':x.id});
function myPage(ui){
  const a=aux(ui),shown=a.saved||[],hz=(a.alerts||[]).filter(live),tz=accountZone(ui);
  const table=el('table',{class:'rs-grid rs-placetable'},el('thead',{},el('tr',{},['Place','Now','Alerts','Watches','Alert rule'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},shown.map(p=>{
    const alerts=hz.filter(x=>x.places.some(y=>y.id===p.id));
    return el('tr',{'data-place-id':p.id},el('td',{},pageLink(p.label||p.name,myHref(p.id),{class:'rs-rowlink','data-place-link':p.id}),el('br'),el('small',{class:'rs-muted'},(p.label?p.name+' · ':'')+p.region+' · ',go('Forecast',placeHref(p.id),()=>openPlace(ui,p.id)))),
      el('td',{},filled(el('span',{class:'rs-myplacenow'},el('span',{class:'rs-muted'},'…')),async()=>{const {observation:o,units}=await reportAt(ui,p);return o?[obIcon(o,p.timezone,30),el('span',{},el('strong',{},num(o.temp,0)+'°'+units.temperature),' '+obWords(o))]:el('span',{class:'rs-muted'},'No observation');})),
      el('td',{},alerts.length?alerts.map(x=>el('span',{class:'rs-myplacehz'},swatch(x),myAlertLink(x))):el('span',{class:'rs-muted'},'None in effect'),p.alert_rule?.paused?chip('Alerts paused','warn'):null),
      el('td',{},p.open_watches?pageLink(p.open_watches+' open','/watches'):el('span',{class:'rs-muted'},'None')),el('td',{},el('small',{class:'rs-muted'},p.alert_rule?.paused?'Paused':words(p.alert_rule?.min_severity||'minor')+' or worse')));})));
  return myFrame('/places','My Rainshadow','Your saved places, the watches on them and what Rainshadow told you about them.',
    ui.has(TOOL.save)&&ui.has(TOOL.search)?el('div',{class:'rs-toolbar'},button('Add place',()=>addPlace(ui).catch(ui.error),true)):null,
    panel('My places','My places',shown.length?el('div',{class:'rs-scroll'},table):el('p',{class:'rs-muted'},'No saved places yet. Find a place and save it under your own name for it.')),
    el('div',{class:'rs-pairpanels'},panel('Open watches','Open watches',later(async()=>{const open=(await needWatches(ui)).filter(openWatch);return open.length?el('ul',{class:'rs-placelinks'},open.map(w=>el('li',{},go(w.label||'Watch','/watches/'+encodeURIComponent(w.id),()=>showWatch(ui,w.id),{'data-watch-id':w.id}),el('small',{},placeTitle(savedPlace(ui,w.place.id)||w.place)+' · '+span(w.start,w.end,w.place.timezone)+' · '+words(w.status))))):el('p',{class:'rs-muted'},'No open watch.');}),pageLink('All watches','/watches')),
      panel('Latest notices','Latest notices',later(async()=>{const notices=(await needNotices(ui)).slice(0,5);return notices.length?el('ul',{class:'rs-placelinks'},notices.map(n=>el('li',{},go(n.title,'/notices/'+encodeURIComponent(n.id),()=>showNotice(ui,n.id)),el('small',{},when(n.created_at,tz)+(n.state==='held'?' · held for quiet hours':''))))):el('p',{class:'rs-muted'},'No notices.');}),pageLink('All notices','/notices'))));
}
// A saved place's own page: the holder's name for it and its alert rule, the alerts in effect with their acknowledgement,
// its watches, and the forecasts of it, the latest and the earlier ones, from each source.
function myPlacePage(ui,id,q){
  const saved=savedPlace(ui,id);
  if(!saved)return myFrame(null,'Not one of your places','Save a place to keep a name, an alert rule and watches for it.',el('div',{class:'rs-toolbar'},ui.has(TOOL.save)?button('Add place',()=>addPlace(ui,{query:id.startsWith('pl-')?id.slice(3).replace(/-/g,' '):''}).catch(ui.error),true):null),pageLink('My places','/places'));
  const tz=saved.timezone,rule=saved.alert_rule,every=CATEGORIES.every(c=>rule.categories.includes(c)),alerts=(aux(ui).alerts||[]).filter(x=>live(x)&&x.places.some(y=>y.id===id));
  return myFrame(null,placeTitle(saved),saved.region,el('p',{},go('The forecast for '+saved.name,placeHref(id),()=>openPlace(ui,id),{class:'rs-buttonlink'})),placeActions(ui,saved,saved),
    el('div',{class:'rs-pairpanels'},
      panel('Alerts','Alerts',el('p',{},rule.paused?'Alerts are paused for this place.':'You are told of '+(every?'every alert':'alerts about '+listed(rule.categories.map(c=>c==='other'?'other hazards':words(c).toLowerCase())))+' that '+(every?'is ':'are ')+rule.min_severity+' or worse.'),
        alerts.length?el('ul',{class:'rs-placelinks'},alerts.map(x=>el('li',{},swatch(x),myAlertLink(x),el('small',{},span(x.onset,x.ends,x.timezone||tz)+' · '+(x.acknowledged?'acknowledged':'not acknowledged'))))):el('p',{class:'rs-muted'},'None in effect.')),
      panel('Watches','Watches',later(async()=>{const mine=(await needWatches(ui)).filter(w=>w.place.id===id),list=[...mine.filter(openWatch),...mine.filter(w=>!openWatch(w)).reverse()].slice(0,8);
        return list.length?el('ul',{class:'rs-placelinks'},list.map(w=>el('li',{},go(w.label||'Watch','/watches/'+encodeURIComponent(w.id),()=>showWatch(ui,w.id),{'data-watch-id':w.id}),el('small',{},span(w.start,w.end,tz)+' · '+words(w.status))))):el('p',{class:'rs-muted'},'No watch on this place yet.');}),pageLink('All watches','/watches'))),
    earlierForecasts(ui,saved,q));
}
// The forecasts held for a place, by source and by the time each was issued: what a watch was checked against, and how a
// forecast changed. The chosen one is part of the address.
function earlierForecasts(ui,place,q){
  const a=aux(ui),tz=place.timezone,sources=a.sources||[],source=sources.find(s=>s.id===q.get('source'))?.id||a.preferences?.default_source_id||sources[0]?.id,wanted=q.get('issuance')||'';
  const at=patch=>openPage(ui,myHref(place.id)+query({source,issuance:wanted,...patch})).catch(ui.error);
  const sourcePick=select('source',sources.map(s=>[s.id,s.name+(s.is_default?' (your default)':'')]),source),issued=el('select',{'aria-label':'Issued','data-field':'issuance'},el('option',{value:''},'Latest'));
  sourcePick.addEventListener('change',()=>at({source:sourcePick.value,issuance:''}));issued.addEventListener('change',()=>at({issuance:issued.value}));
  const body=later(async()=>{
    const pick={id:place.id,source_id:source,...(wanted?{issuance_id:wanted}:{})},[days,list]=await Promise.all([ui.call(TOOL.daily,pick),allIssuances(ui,place.id,source)]),used=days.issuance;
    issued.replaceChildren(el('option',{value:''},'Latest'+(list[0]?' ('+when(list[0].issued_at,tz)+')':'')),...list.slice(1).map(i=>el('option',{value:i.id},when(i.issued_at,tz))));issued.value=wanted;
    if(!used)return el('p',{class:'rs-muted'},'This source has no forecast for this place.');
    const hours=used.first_hour?await ui.call(TOOL.hourly,{...pick,start:used.first_hour,end:new Date(Date.parse(used.first_hour)+48*3600000).toISOString(),limit:48}):null;
    return [el('p',{class:'rs-muted rs-madefrom'},'Issued '+when(used.issued_at,tz)+' '+zoneName(tz,used.issued_at)+(used.is_latest?', the latest of '+list.length:', one of '+list.length)+(used.products?.length?'. Made from '+used.products.map(p=>'the '+p.title+(p.issued_at?' issued '+when(p.issued_at,tz):'')).join(' and ')+(used.products[0].issuer?', '+used.products[0].issuer:''):'')+'.'),
      days.rows.length?dayCards(days,null,[],tz):null,days.rows.some(d=>d.summary||d.night_summary)?detailedRows(days):null,hours?.rows.length?later(async()=>(await kit('hours')).grid(ui,hours,tz,{compact:true})):null];
  },{class:'rs-earlier','data-issuance-id':wanted||'latest'});
  return panel('Forecasts held','Forecasts of this place',el('div',{class:'rs-source-line'},field('Forecast from',sourcePick),field('Issued',issued)),body);
}
// Every alert held, whatever its age, read once.
const everyAlert=ui=>shared(ui,'every alert',async()=>{const at=Date.parse(aux(ui).now),window={start:new Date(at-800*86400000).toISOString(),end:new Date(at+40*86400000).toISOString()},all=[];let cursor;
  do{const r=await ui.call(TOOL.alerts,{...window,include_closed:true,limit:500,...(cursor?{cursor}:{})});all.push(...r.alerts);cursor=r.next_cursor;}while(cursor);return all.sort((x,y)=>Date.parse(y.onset)-Date.parse(x.onset));});
// The alerts for the zones of the saved places: those in effect or announced, then the earlier ones, with what was
// acknowledged.
function myAlertsPage(ui){
  const tz=accountZone(ui),saved=aux(ui).saved||[];
  const rows=list=>list.map(x=>el('tr',{'data-alert-id':x.id},el('td',{},swatch(x),myAlertLink(x)),el('td',{},x.places.map(p=>p.label||p.name).join(', ')),el('td',{},span(x.onset,x.ends,x.timezone||tz)+(live(x)?'':' · '+words(x.status))),el('td',{},x.acknowledged?'Yes':'No')));
  const table=body=>el('div',{class:'rs-scroll'},el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Alert','Places','When','Acknowledged'].map(h=>el('th',{scope:'col'},h)))),body));
  return myFrame('/my/alerts','Alerts of my places','The watches, warnings and advisories for the zones of your saved places.',later(async()=>{
    const mine=(await everyAlert(ui)).map(a=>({...a,places:saved.filter(p=>a.place_ids.includes(p.id))})).filter(a=>a.places.length),open=mine.filter(live),past=mine.filter(x=>!live(x));
    const body=el('tbody',{}),more=el('div',{class:'rs-more-row'});let shown=50;
    const draw=()=>{body.replaceChildren(...rows(past.slice(0,shown)));more.replaceChildren(...(past.length>shown?[el('p',{class:'rs-muted'},'Showing '+shown+' of '+past.length+' earlier alerts.'),button('Show more',()=>{shown+=50;draw();})]:[]));};draw();
    return [panel('In effect','In effect',open.length?table(el('tbody',{},rows(open))):el('p',{class:'rs-muted'},'None in effect.')),panel('Earlier','Earlier alerts',past.length?table(body):el('p',{class:'rs-muted'},'No earlier alert.'),more)];
  },{class:'rs-myalerts'}));
}
// One of them: the product's messages, which of the account's places it covers, and the acknowledgement.
function myAlertPage(ui,id){
  return el('div',{class:'rs-listpage rs-places-page'},myNav('/my/alerts'),later(async()=>{
    const r=await ui.call(TOOL.alert,{id}).catch(e=>{if(e.code==='not_found')return null;throw e;});
    if(!r)return empty('No such alert','This alert is not on this site.',pageLink('Alerts of my places','/my/alerts'));
    const a=r.alert,tz=a.timezone||accountZone(ui),order=new Map(a.messages.map((m,i)=>[m.message_id,i+1])),mine=a.affected_places.filter(p=>p.saved),actions=el('div',{class:'rs-toolbar'});
    const ackText=x=>'Message '+order.get(x.message_id)+' of '+a.messages.length+', acknowledged '+when(x.acknowledged_at,tz);
    if(live(a)&&!a.acknowledged&&ui.has(TOOL.acknowledge))actions.append(button('Acknowledge',e=>acknowledge(ui,a,e.currentTarget),true));
    return el('article',{class:'rs-page rs-product','data-alert-id':id},el('header',{class:'rs-head'},el('h2',{},swatch(a),a.event),el('p',{},inEffect(a)+': '+span(a.onset,a.ends,tz)+(a.acknowledged?' · Acknowledged':''))),actionBar(actions),
      el('div',{class:'rs-cols'},el('div',{class:'rs-col'},messageList(a,tz)),el('div',{class:'rs-col'},
        panel('Your places','Your places in its zones',mine.length?el('ul',{class:'rs-where'},mine.map(p=>el('li',{'data-saved':''},pageLink(placeTitle(p),myHref(p.id))))):el('p',{class:'rs-muted'},'None of your saved places is in its zones.')),
        panel('Acknowledged','Acknowledged',el('p',{},a.acknowledgements.length?a.acknowledgements.map(ackText).join('; ')+'.':'Not yet.')),
        pageLink('The alert as the weather service shows it','/alerts/'+encodeURIComponent(a.id)))));
  }));
}

// ---- active alerts: the nation's by event or state, and the products held ---------------------------------------
const STATES={AL:'Alabama',AK:'Alaska',AS:'American Samoa',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',GU:'Guam',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',MP:'Northern Mariana Islands',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',PR:'Puerto Rico',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VI:'Virgin Islands',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',FM:'Micronesia',MH:'Marshall Islands',PW:'Palau',
  AM:'Atlantic south of North Carolina and the Caribbean',AN:'Atlantic north of South Carolina',GM:'Gulf waters',LC:'Lake St. Clair',LE:'Lake Erie',LH:'Lake Huron',LM:'Lake Michigan',LO:'Lake Ontario',LS:'Lake Superior',SL:'St. Lawrence River',PH:'Waters around Hawaii',PK:'Waters around Alaska',PM:'Waters around the Marianas',PS:'Waters around Samoa',PZ:'Pacific along the West Coast'};
const stateOf=z=>STATES[z.slice(0,2)]||(/^[A-Z]{2}[CZ]\d{3}$/.test(z)?z.slice(0,2):'Other zones');
const zoneNames=(names,zones)=>[...new Set(zones.map(z=>names[z]||z))];
function alertList(ui){
  const f=state.alerts,office=officeOf(ui,f.office);
  const set=patch=>openPage(ui,'/alerts'+query({...f,...patch})).catch(ui.error);
  const body=later(async()=>{
    const [r,names,held]=await Promise.all([nationalHazards(ui),mapFile('names'),productList(ui,{})]),frame=office?await mapFile(office.id.toLowerCase()):null;
    const states=[...new Set(r.hazards.flatMap(h=>h.zones.map(z=>z.slice(0,2))))].sort((a,b)=>(STATES[a]||a)<(STATES[b]||b)?-1:1);
    const hits=r.hazards.filter(h=>!f.event||h.event===f.event).map(h=>({...h,zones:h.zones.filter(z=>(!f.state||z.startsWith(f.state)||(f.state==='PR'&&z.startsWith('VI')))&&(!frame||frame.zones[z]||frame.fire[z]))})).filter(h=>h.zones.length).sort(byRank);
    const byState=el('select',{'aria-label':'State or waters','data-field':'state'},el('option',{value:''},'Every state and marine area'),states.map(s=>el('option',{value:s,...(s===f.state?{selected:''}:{})},STATES[s]||s)));
    const byEvent=el('select',{'aria-label':'Alert','data-field':'event'},el('option',{value:''},'Every watch, warning, advisory and statement'),[...r.hazards].sort(byRank).map(h=>el('option',{value:h.event,...(h.event===f.event?{selected:''}:{})},h.event)));
    byState.addEventListener('change',()=>set({state:byState.value,office:''}));byEvent.addEventListener('change',()=>set({event:byEvent.value}));
    const wide=!f.state&&!f.event&&!office;
    // By event: the places it covers; the whole nation is listed by state, a state or an event by zone. Those held in full open.
    const covered=h=>wide?[...h.zones.reduce((m,z)=>m.set(stateOf(z),(m.get(stateOf(z))||0)+1),new Map())].map(([s,n])=>s+' ('+n+')').sort().join(', '):zoneNames(names,h.zones).join('; ');
    const table=el('table',{class:'rs-grid rs-alerttable'},el('thead',{},el('tr',{},['Alert',wide?'States and waters, with the number of zones':'Zones and counties','Text'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},hits.map(h=>{
      // The alerts for this site's own forecast zones open as alerts; the others' texts are the offices' products, by the office.
      const own=h.alert_ids,texts=(h.product_ids||[]).map(id=>held.find(p=>p.id===id)).filter(Boolean),office=p=>p.issuer.replace(/^.*National Weather Service /,'');
      return el('tr',{'data-event':h.event},el('td',{},el('span',{class:'rs-eventname'},swatch(h),f.event?h.event:pageLink(h.event,'/alerts'+query({...f,event:h.event})))),el('td',{},covered(h)),
        el('td',{class:'rs-alerttexts'},own.length||texts.length?[...own.map((id,i)=>go(own.length>1?'Alert '+(i+1):'Alert','/alerts/'+encodeURIComponent(id),()=>showAlert(ui,id),{'data-alert-link':id})),...texts.map(p=>pageLink(office(p),'/products/'+p.id,{'data-product-link':p.id}))]:el('span',{class:'rs-muted'},'Not available')));})));
    return [el('div',{class:'rs-source-line'},field('State or waters',byState),field('Alert',byEvent),f.state||f.event||f.office?button('Show all',()=>set({state:'',event:'',office:''})):null),
      hits.length?el('div',{class:'rs-scroll'},table):el('p',{class:'rs-muted'},'None in effect'+(f.state?' in '+(STATES[f.state]||f.state):office?' around '+office.name:'')+'.'),
      f.event&&hits.length?later(async()=>{
        // One kind of alert: the texts themselves, as the weather service prints them on its page of that kind.
        const mine=(await Promise.all(hits.flatMap(h=>h.alert_ids).slice(0,20).map(id=>ui.call(TOOL.alert,{id}).then(r=>r.alert)))).map(a=>[a.event,productText(a,a.messages.at(-1),a.timezone||accountZone(ui))]),others=(await Promise.all(hits.flatMap(h=>h.product_ids||[]).slice(0,8).map(id=>productOf(ui,id).catch(()=>null)))).filter(Boolean).map(p=>[f.event,p.text]);
        return [...mine,...others].map(([name,text])=>el('div',{},el('h3',{class:'rs-prodname'},name),el('div',{class:'rs-prodbox'},el('pre',{class:'rs-product-text'},text))));}):null,
      el('p',{class:'rs-muted rs-small'},'In effect at '+stamp(r.valid_at)+(r.source?' ('+r.source+')':'')+'. The last column opens the text: the alerts for the zones of this site’s forecast points, and for every kind of alert the product of an office that has it in effect.')];
  });
  const inEffectNow=panel('Alerts in effect','Watches, warnings and advisories in effect',body),chosen=f.state||f.event||office;
  // The list of the weather service's own page stands first, unless a state, an event or an office was asked for.
  return siteFrame(ui,'rs-wwa-page',el('h1',{},'Active Alerts'+(office?': '+office.name:'')),crumbs('Active Alerts'),chosen?null:offerList(OUTLOOKS,true),inEffectNow,chosen?panel('Outlooks','Outlooks',offerList(OUTLOOKS)):null,alertArchive(ui));
}
// The entries of weather.gov's own Active Alerts page, in its order: each opens its page here or says why it has none.
const OUTLOOKS=[['NWS API','/information/api'],['Excessive Rainfall','/forecast/rainfall'],['National River Flooding','/forecast/rivers'],['Thunderstorm/Tornado Outlook','/forecast/severe'],['Hurricanes','/forecast/hurricanes'],['Fire Weather Outlooks','/forecast/fire'],
  ['UV Alerts','/forecast/uv'],['Tsunamis','/forecast/tsunami'],['Drought','/forecast/drought'],['Space Weather','/forecast/space'],['Winter Weather Outlooks','/forecast/winter']];
const offerList=(items,plain=false)=>el('ul',{class:plain?'rs-plainlist':'rs-offers'},items.map(([label,to,more])=>el('li',{},entryLink(label,to),more?' '+more:null)));
// The products held for the forecast zones here, newest first, a hundred at a time: every alert in the data opens from here,
// whether or not it is still in effect.
function alertArchive(ui){
  const tz=accountZone(ui),line=el('p',{class:'rs-muted'}),list=el('ol',{class:'rs-archive'}),more=el('div',{class:'rs-more-row'});
  const all=[],day=x=>dayOf(isoToWall(x.onset,tz).slice(0,10));let shown=100;
  const draw=()=>{
    const hits=all;
    line.textContent=hits.length?hits.length+(hits.length===1?' product, ':' products, ')+(hits.length>1?day(hits.at(-1))+' to ':'')+day(hits[0])+'; each opens as issued.':'None for these zones.';
    list.replaceChildren(...hits.slice(0,shown).map(x=>el('li',{'data-alert-id':x.id},swatch(x),go(x.event,'/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id),{class:'rs-rowlink'}),
      el('span',{},' · '+zoneList(x)),el('span',{class:'rs-muted'},' · '+span(x.onset,x.ends,x.timezone||tz)+' · '+(x.status==='active'?'In effect':words(x.status))))));
    more.replaceChildren(...(hits.length>shown?[button('Show more',()=>{shown+=100;draw();})]:[]));
  };
  return panel('Product archive','Product archive',later(async()=>{
    all.push(...await everyAlert(ui));
    if(!all.length)return el('p',{class:'rs-muted'},'No product is available.');
    draw();
    return [line,list,more];
  }));
}

// ---- the other pages of the menu ----------------------------------------------------------------------------------
const sitePage=(ui,title,trail,...body)=>siteFrame(ui,'rs-sitepage',el('h1',{},title),crumbs(...trail),...body);
// The frame of weather.gov's own pages: the green box at the left; the page's title, its path and the site's name over its
// content.
const siteFrame=(ui,cls,title,path,...body)=>el('div',{class:'rs-listpage '+cls},el('div',{class:'rs-homecols'},el('div',{class:'rs-homemain'},title?siteHead(title,path):null,...body),customizeBox(ui)),followRow());
const siteHead=(title,path)=>el('div',{class:'rs-officehead'},el('div',{class:'rs-intro'},title,path),el('div',{class:'rs-officearea'},el('strong',{},'Rainshadow'),el('span',{},'National Pages')));
// ---- pages of weather.gov that the App carries ------------------------------------------------------------------------
// gui/www/site/ holds the pages behind the weather service's Safety, Information, Education and About with their words and
// looks (dev/site.cjs), a section of the site to a file, and js/packs.js opens their pictures: a page is a tree of [element,
// number of its look, attributes, ...children]. It is drawn by the DOM alone. What a page cannot do here keeps its place and
// opens a page that says why.
let siteTable=null;
const siteIndex=()=>siteTable??=import('/site/index.js').then(m=>{const ix=m.default,low=o=>new Map(Object.entries(o).map(([k,v])=>[sitePath(k),v]));return {pages:low(Object.fromEntries(Object.entries(ix.pages).map(([k,v])=>[k,[...v,k]]))),out:low(ix.out),also:low(ix.also||{}),programs:ix.programs||{}};});
const sitePath=p=>decodeURIComponent(p).toLowerCase().replace(/\/index\.html?$/,'').replace(/\.(s?html?|php)$/,'').replace(/\/+$/,'')||'/';
// A copied page's title, its file and its address there, or null.
async function siteEntry(path){const ix=await siteIndex(),p=sitePath(path),at=ix.pages.get(p)||ix.pages.get(String(ix.also.get(p)||'').toLowerCase());return at?{file:at[0],title:at[1],address:at[2]}:null;}
// `held` has the addresses of the pictures of its archives.
function siteTree(ui,page,held){
  const shown=file=>held?.get(file)||'',looks=page.looks.map(l=>l.replace(/url\("\/img\/site\/([^"]+)"\)/g,(m,f)=>'url("'+shown(f)+'")'));
  const root=el('div',{class:'rs-site'}),parts=new Map(),openers=[],tabs=[],slides=[],series=new Map(),maps=new Map();Object.assign(root.style,page.base);
  const press=(e,act)=>{e.setAttribute('role','button');e.tabIndex=0;e.addEventListener('click',x=>{x.preventDefault();act();});e.addEventListener('keydown',x=>{if(x.key==='Enter'||x.key===' '){x.preventDefault();act();}});};
  const link=(e,href)=>{
    const picture=href.startsWith('/img/site/');e.setAttribute('href',picture?shown(href.slice(10)):href);
    if(picture||href.startsWith('/img/')){e.target='_blank';e.rel='noopener';return;}
    e.addEventListener('click',x=>{if(x.metaKey||x.ctrlKey||x.shiftKey)return;x.preventDefault();if(href.startsWith('#'))seek(root,href.slice(1));else openPage(ui,href).catch(ui.error);});
  };
  const show=(id,open)=>{const part=parts.get(id);if(!part)return;part.hidden=!open;for(const o of openers)if(o.id===id){o.e.setAttribute('aria-expanded',String(open));const sign=o.e.querySelector('[data-sign]');if(sign)sign.textContent=open?'–':'+';}requestAnimationFrame(()=>roomy(root));};
  // The forms of a page that this site answers: "place" opens a place's forecast or the list of places, "site" the search.
  const forms=new Map(),send=what=>{const f=forms.get(what),q=(f?.input?.value||'').trim();openPage(ui,what==='place'?'/search'+query({q}):f?.wide?.checked?'/not-available/site?address='+encodeURIComponent('search.usa.gov/search?affiliate=noaa.gov'):'/find'+query({q})).catch(ui.error);};
  let within=0;const today=isoToWall(aux(ui).now||'2999-01-01T00:00:00Z',accountZone(ui)).slice(0,10);
  const draw=n=>{
    if(typeof n==='string')return n;
    const [tag,look,a,...kids]=n,css=looks[look]||'';
    if(tag==='own')return a.what==='customize'?customizeBox(ui):a.what==='follow'?followRow(a.links||FOLLOW,a.feed):a.what==='loaded'?el('div',{class:'rs-loadedat'},'Loaded: '+isoToWall(aux(ui).now||'2026-01-01T00:00:00Z',accountZone(ui)).replace(/-/g,'/').replace('T',' ').slice(0,16)+':00'):a.program?el('div',{class:'rs-toprow rs-sitetop'},findBox(ui),programNews(page.path.split('/')[1])):topRow(ui);
    if(tag==='nation'){const box=el('div',{class:'rs-sitenation'},later(async()=>{const r=await nationalHazards(ui),m=pageLink(null,'/',{'aria-label':'The map of the front page'});m.append(drawnMap('us','Watches, warnings and advisories in effect',r.hazards).box);return m;}));box.style.cssText=css;box.style.maxWidth=a.w+'px';return box;}
    if(tag==='drop'){const list=el('ul',{},kids.map(([t,h])=>{const x=el('a',{},t);if(h)link(x,h);return el('li',{},x);}));return el('div',{class:'rs-drop'},list);}
    if(tag==='slides'){if(a)series.set(a.id,kids);else slides.push(...kids);return null;}
    // A picture that the site draws anew all day, drawn here from the records of the site's own time, in its size.
    if(tag==='drawn'){const box=el(within?'span':'div',{class:'rs-sitedrawn'+(a.w<200?' rs-thumbmap':''),'data-what':a.what});if(css)box.style.cssText=css;Object.assign(box.style,{width:a.w+'px',height:a.h+'px'});box.append(el('span',{class:'rs-muted'},'Loading…'));return filled(box,()=>drawnPicture(ui,a));}
    if(tag==='turn'){const box=turning(kids.map(draw).filter(x=>x!==null),a);if(css)box.style.cssText=css;return box;}
    if(tag==='compare'){const box=comparing(kids.map(draw),a);box.style.cssText=css+';width:'+a.w+'px;height:'+a.h+'px';return box;}
    if(tag==='pick'){const s=el('select',{'aria-label':a.options[0]?.[0]||'Choose'},a.options.map(([t,h])=>el('option',{value:h},t)));s.addEventListener('change',()=>{if(s.value)openPage(ui,s.value).catch(ui.error);});return s;}
    // A form that this site can answer (a place's forecast, the search of the site), a field that shows only the rows with
    // its word, and a field of a form that goes to the weather service: that one says so when it is used.
    if(tag==='field'){
      const ask=()=>openPage(ui,'/not-available/site?kind=form&address='+encodeURIComponent(a.to)).catch(ui.error),name=a.hint||(a.kind==='choice'?a.options[0]:'Field of a form'),tick=a.kind==='checkbox'||a.kind==='radio',live=a.form||a.filter;
      if(a.kind==='choice'){const s=el('select',{'aria-label':name},a.options.map(t=>el('option',{},t)));s.addEventListener('change',ask);return s;}
      const f=el(a.kind==='area'?'textarea':'input',{class:'rs-sitefield','aria-label':name,...(a.kind==='area'?{}:{type:tick?a.kind:a.form?'search':'text'}),...(a.hint&&!tick?{placeholder:a.hint}:{}),...(live?{}:{readonly:''})});
      if(css)f.style.cssText=css;if(!tick)Object.assign(f.style,{width:a.w+'px',height:a.h+'px',boxSizing:'border-box'});if(a.on)f.checked=true;
      if(a.form){const form=forms.get(a.form)||forms.set(a.form,{}).get(a.form);if(tick){f.name='rs-'+a.form;if(a.value==='noaa.gov')form.wide=f;}else{form.input=f;f.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();send(a.form);}});}return f;}
      if(a.filter){f.addEventListener('input',()=>{const t=parts.get(a.filter),q=f.value.toUpperCase();for(const r of [...(t?.rows||[])].slice(1))r.hidden=![...r.querySelectorAll('td')].some(c=>c.textContent.toUpperCase().includes(q));});return f;}
      f.addEventListener('click',e=>{e.preventDefault();ask();});f.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();ask();}});return f;
    }
    if(tag==='act'){
      const b=button(a.text,()=>{if(a.top)return window.scrollTo({top:0,behavior:'smooth'});if(a.all)return [...parts.keys()].forEach(id=>show(id,a.all==='open'));if(a.form)return send(a.form);if(a.open)return show(a.open,parts.get(a.open)?.hidden);openPage(ui,'/not-available/site?kind=form&address='+encodeURIComponent(a.to)).catch(ui.error);});
      if(css)b.style.cssText=css;if(a.open)openers.push({id:a.open,e:b});return b;
    }
    // The place of a program's emblem or of a photograph of the staff, which this site does not show, in the picture's size.
    if(tag==='away'&&['emblem','portrait','theirs','header'].includes(a.kind)){const box=el('span',{class:'rs-away','data-kind':'emblem'},a.title?el('strong',{},a.title):null,el('span',{},{emblem:'Emblem not shown here',theirs:'Picture of another owner, not shown here',header:'Picture of a page with the service’s emblems, not shown here'}[a.kind]||'Photo not shown here'));if(css)box.style.cssText=css;Object.assign(box.style,{display:'inline-grid',width:a.w+'px',minHeight:a.h+'px'});return box;}
    // A small picture of a list keeps its square.
    if(tag==='away'&&a.kind==='small'){const box=el('span',{class:'rs-away',role:'img','aria-label':(a.title?a.title+': p':'P')+'icture not shown here',title:(a.title?a.title+': p':'P')+'icture not shown here'});box.style.cssText=css;Object.assign(box.style,{width:a.w+'px',height:a.h+'px',boxSizing:'border-box'});return box;}
    if(tag==='away'){
      // Inside a link the place of a picture says only what is missing: the link goes where it goes.
      const to='/not-available/site?kind='+a.kind+'&address='+encodeURIComponent(a.to),box=el(within?'span':'div',{class:'rs-away','data-kind':a.kind},el('strong',{},{video:'Video',form:'Form',map:'Map',list:'List',file:'File',page:'Page of the site'}[a.kind]||'Picture'),a.title?el('span',{},a.title):null,within?el('span',{},'Not available here'):el('span',{},pageLink('Not available here',to),a.here?[' · ',pageLink('The records of this site',a.here)]:null));
      if(css)box.style.cssText=css;if(a.w)Object.assign(box.style,{width:a.w+'px',height:'auto',minHeight:a.h+'px'},css?{display:'inline-grid'}:{});return box;
    }
    const e=el(tag==='img'?'img':tag);if(css)e.style.cssText=css;
    if(tag==='img'){
      e.src=a.own?'/'+a.own:shown(a.src);e.alt=a.alt||'';e.loading='lazy';e.decoding='async';
      if(typeof a.w==='number'){e.style.width=a.w+'px';if(a.r)e.style.aspectRatio=String(a.r);}else if(a.w)e.style.width=a.w;
      if(a.map){e.useMap='#site-'+a.map;const fit=()=>{const m=maps.get(a.map),k=e.clientWidth/(typeof a.w==='number'?a.w:e.naturalWidth);if(m&&k)for(const x of m.children)x.coords=x.dataset.coords.split(',').map(v=>Math.round(v*k)).join(',');};e.addEventListener('load',fit);addEventListener('resize',fit);}
      if(a.show){press(e,()=>gallery(slides,a.show-1,shown));e.classList.add('rs-siteshow');}
      return e;
    }
    if(tag==='map'){e.name='site-'+a.name;maps.set(a.name,e);}
    if(tag==='area'){e.shape=a.shape;e.coords=a.coords;e.dataset.coords=a.coords;e.alt=a.alt||a.href;e.title=a.alt||'';link(e,a.href);return e;}
    for(const k of ['colspan','rowspan','scope','start','span'])if(a[k]!==undefined)e.setAttribute(k,a[k]);
    if(a.id){e.id='site-'+a.id;parts.set(a.id,e);}
    if(a.href)link(e,a.href);
    if(a.fold)e.classList.add('rs-fold');
    if(a.head)e.classList.add('rs-sitename');
    if(a.menu)e.classList.add('rs-sitemenu');
    if(a.sign)e.dataset.sign='1';
    if(a.date){e.dataset.date=a.date;if(a.date>today)e.hidden=true;}
    if(a.shut)e.hidden=true;
    if(a.pane)e.dataset.pane='1';
    if(a.open){openers.push({id:a.open,e,group:a.group});if(a.bar)e.classList.add('rs-sitebar');if(a.mark)e.classList.add('rs-sitemark');press(e,()=>{const open=parts.get(a.open)?.hidden;if(open&&a.group)for(const o of openers)if(o.group&&o.id!==a.open)show(o.id,false);show(a.open,open);});}
    if(a.gallery)press(e,()=>gallery(series.get(a.gallery)||[],0,shown));
    if(a.sort){press(e,()=>sortRows(e.closest('table'),...a.sort));e.setAttribute('role','columnheader');}
    if(a.tab){tabs.push({e,off:css,on:looks[a.on]||css,id:a.tab});if(a.chosen)e.style.cssText=looks[a.on]||css;press(e,()=>{for(const t of tabs){const on=t.id===a.tab;t.e.style.cssText=on?t.on:t.off;t.e.setAttribute('aria-selected',String(on));const part=parts.get(t.id);if(part)part.hidden=!on;}requestAnimationFrame(()=>roomy(root));});e.setAttribute('role','tab');e.setAttribute('aria-selected',String(Boolean(a.chosen)));}
    if(a.href)within++;
    e.append(...kids.map(draw).filter(x=>x!==null));
    if(a.href)within--;
    return e;
  };
  root.append(...page.tree.map(draw).filter(x=>x!==null));
  for(const o of openers)o.e.setAttribute('aria-expanded',String(!parts.get(o.id)?.hidden));
  // A list with nothing in it yet goes with its heading; so does a year of the news, whose tab gives way to the newest one.
  const bare=x=>{const all=[...x.querySelectorAll('[data-date]')];return all.length>0&&all.every(d=>d.hidden);};
  for(const u of root.querySelectorAll('ul'))if(bare(u)){u.hidden=true;for(let h=u.previousElementSibling;h;h=h.previousElementSibling)if(/^H[1-6]$/.test(h.tagName)){h.hidden=true;break;}}
  const early=tabs.filter(t=>parts.get(t.id)&&bare(parts.get(t.id)));for(const t of early)t.e.hidden=true;
  if(early.some(t=>t.e.getAttribute('aria-selected')==='true'))tabs.find(t=>!t.e.hidden)?.e.click();
  root.showPart=id=>{const part=parts.get(id);for(let x=part;x&&x!==root;x=x.parentElement)if(x.hidden){const own=[...parts].find(([,v])=>v===x)?.[0];if(own)show(own,true);}return part;};
  return root;
}
// A chart, a map of the nation with the offices' values, or the satellite picture, as a carried page has them.
async function drawnPicture(ui,{what,hours,type,part}){
  if(what==='satellite')return skyPicture(ui,'satellite');
  // The words of an outlook in small print where the site has its map: the maps were not kept, the words were.
  if(what==='words'){const p=await latestProduct(ui,{type}),t=p?p.text:'',i=part?Math.max(0,t.search(new RegExp('^\\W*'+part+'\\b','im'))):0;return p?el('span',{class:'rs-thumbtext'},t.slice(i).split('\n').slice(part?0:3,46).join('\n')):el('span',{class:'rs-muted'},'None now.');}
  if(what==='drought'){const points=(await Promise.all((aux(ui).offices||[]).map(o=>officeNow(ui,o.id)))).flatMap(r=>r.points).filter(x=>x.place.drought),map=nationMap(ui,points,new Map(points.map(x=>[x.place.id,x.place.drought.class||'None'])),'Drought');map.classList.add('rs-droughtmap');return map;}
  if(what==='chart'||what==='surface'){const charts=await chartsOf(ui,what==='chart'?'CODSRP':'CODSUS'),near=[...charts].sort((a,b)=>Math.abs(a.chart.hours-(hours||0))-Math.abs(b.chart.hours-(hours||0)))[0];return near?chartMap(near.chart,what==='chart'?'National forecast chart':'Surface analysis'):'No chart is available.';}
  if(what==='high'||what==='low'||what==='pop')return forecastPicture(ui,what);
  const points=(await Promise.all((aux(ui).offices||[]).map(o=>officeNow(ui,o.id)))).flatMap(r=>r.points),day=dayOfMost(points,what),of=x=>{const d=x.days.find(d=>d.date===day);return d?SHOW[what][1](d):null;};
  return nationMap(ui,points,new Map(points.map(x=>[x.place.id,of(x)]).filter(([,v])=>v!=null)),SHOW[what][0]);
}
// On a phone a column beside another can be too narrow for its words: the columns of that row go one under another.
function roomy(root){
  if(!matchMedia('(max-width:700px)').matches)return;
  for(const u of root.querySelectorAll('ul'))if(u.firstElementChild&&getComputedStyle(u.firstElementChild).float!=='none'&&/^(block|flow-root)$/.test(getComputedStyle(u).display)){u.classList.add('rs-holds');if(getComputedStyle(u).float!=='none'&&u.parentElement!==root)u.parentElement.classList.add('rs-holds');}
  for(const e of root.querySelectorAll('div,section,aside,article')){
    const w=e.getBoundingClientRect().width;if(!w||w>=150)continue;const t=e.innerText.trim().length;if(t<(w<80?12:40))continue;
    const row=e.parentElement,flex=getComputedStyle(row).display==='flex';if(!flex&&getComputedStyle(e).float==='none')continue;
    if(flex)row.classList.add('rs-wrapped');for(const x of row.children)if(flex||getComputedStyle(x).float!=='none')x.classList.add('rs-alone');
  }
}
// A table that a click on a column's head sorts, up and down in turn. Its last rows, a sum and a key, may stay.
function sortRows(table,column,kind,last=0){
  const rows=[...table.rows].slice(1,last?-last:undefined),up=table.dataset.up!==column+'+',text=r=>r.cells[column]?.innerText.trim()??'',some=rows.map(text).filter(Boolean);
  if(kind==='any')kind=some.every(t=>/^\d+\/\d+\/\d+$/.test(t))?'date':some.every(t=>/^-?[$\d.,\s]+$/.test(t))?'number':'text';
  const value=r=>{const t=text(r);if(kind==='number')return t==='unkn'?9999:t==='mid 20s'?25:Number(t.replace(/[$,\s]/g,''));if(kind==='date'){const [m,d,y]=t.split('/').map(Number);return (y||0)*10000+m*100+d;}return t.toLowerCase();};
  const list=rows.map(r=>[value(r),r]).sort(([x],[y])=>(x<y?-1:x>y?1:0)*(up?1:-1)),place=rows.at(-1).nextSibling,body=rows.at(-1).parentNode;for(const [,r] of list)body.insertBefore(r,place);
  table.dataset.up=column+(up?'+':'-');for(const [i,c] of [...table.rows[0].cells].entries())if(i===column)c.setAttribute('aria-sort',up?'ascending':'descending');else c.removeAttribute('aria-sort');
}
// Two pictures one over the other: the bar between them, drawn or moved with the arrow keys, shows more of one or the other.
function comparing([before,after]){
  const bar=el('div',{class:'rs-comparebar',role:'slider',tabindex:'0','aria-label':'Before and after','aria-valuemin':'0','aria-valuemax':'100'}),box=el('div',{class:'rs-compare'},before,after,bar);
  const put=v=>{const x=Math.max(0,Math.min(100,v));after.style.clipPath='inset(0 0 0 '+x+'%)';bar.style.left=x+'%';bar.setAttribute('aria-valuenow',String(Math.round(x)));},at=e=>{const r=box.getBoundingClientRect();put((e.clientX-r.left)/r.width*100);};
  bar.addEventListener('pointerdown',e=>{e.preventDefault();bar.setPointerCapture(e.pointerId);bar.onpointermove=at;});for(const k of ['pointerup','pointercancel'])bar.addEventListener(k,()=>{bar.onpointermove=null;});
  bar.addEventListener('keydown',e=>{const d={ArrowLeft:-5,ArrowRight:5}[e.key];if(d){e.preventDefault();put(+bar.getAttribute('aria-valuenow')+d);}});put(50);return box;
}
const seek=(root,id)=>{const part=root.showPart?.(id);if(part)part.scrollIntoView({block:'start'});else if(id==='top')window.scrollTo(0,0);};
// The pictures of a page's gallery, one at a time over the page.
// Pictures that take turns in one frame, as the site shows them: the next one after four seconds unless the pointer or the
// keyboard is on them, the one before and the next by the buttons, any by its mark below.
function turning(list,{w,h}){
  let at=0;
  const marks=el('span',{class:'rs-turnmarks'},list.map((_,i)=>el('button',{type:'button','aria-label':'Picture '+(i+1)+' of '+list.length,onclick:()=>turn(i)}))),frame=el('div',{class:'rs-turnframe'},list);
  const turn=i=>{at=(i+list.length)%list.length;list.forEach((x,k)=>{x.hidden=k!==at;});[...marks.children].forEach((b,k)=>b.toggleAttribute('aria-current',k===at));};
  const box=el('div',{class:'rs-turn',role:'group','aria-roledescription':'carousel','aria-label':'Pictures'},frame,button('prev',()=>turn(at-1),false,{class:'rs-turnprev','aria-label':'Previous picture'}),button('next',()=>turn(at+1),false,{class:'rs-turnnext','aria-label':'Next picture'}),marks);
  frame.style.width=w+'px';frame.style.minHeight=h+'px';turn(0);
  let seen=false;const clock=setInterval(()=>{if(box.isConnected)seen=true;else if(seen)return clearInterval(clock);if(seen&&!document.hidden&&!box.matches(':hover,:focus-within')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)turn(at+1);},4000);
  return box;
}
function gallery(slides,first,shown){
  let at=first;const box=el('dialog',{class:'rs-gallery','aria-label':'Pictures'}),frame=el('div',{class:'rs-galleryframe'}),count=el('span',{class:'rs-muted'});
  const step=d=>{do at=(at+d+slides.length)%slides.length;while(!slides[at]&&d);paint();},paint=()=>{const s=slides[at];frame.replaceChildren(s?picture(shown(s[2].src),s[2].alt||''):el('p',{},'This picture is not available here.'));count.textContent=(at+1)+' / '+slides.length;};
  box.append(el('div',{class:'rs-gallerybar'},count,button('‹',()=>step(-1),false,{'aria-label':'Previous picture'}),button('›',()=>step(1),false,{'aria-label':'Next picture'}),button('×',()=>box.close(),false,{'aria-label':'Close'})),frame);
  box.addEventListener('close',()=>box.remove());paint();document.body.append(box);box.showModal();
}
function copiedPage(ui,u){
  const box=el('div',{class:'rs-listpage rs-copied'},el('p',{class:'rs-muted'},'Loading…'));
  return filled(box,async()=>{
    const at=await siteEntry(u.pathname);
    if(!at){const out=(await siteIndex()).out.get(sitePath(u.pathname));return out?siteAbsent(ui,'www.weather.gov'+u.pathname,''):sitePage(ui,'Page not found',['Not found'],el('p',{},'There is no page at '+u.pathname+'.'),pageLink('Go to the front page','/'));}
    const page=(await import('/site/'+at.file)).default[at.address],tree=siteTree(ui,page,page.packs&&await (await import('/js/packs.js')).pictures(page.packs));box.dataset.title=page.title;
    requestAnimationFrame(()=>requestAnimationFrame(()=>roomy(tree)));
    if(u.hash.length>1)requestAnimationFrame(()=>requestAnimationFrame(()=>seek(tree,decodeURIComponent(u.hash.slice(1)))));
    const foot=(await siteIndex()).programs[page.path.split('/')[1]]?.foot;
    return [tree,foot?footLists(foot):null,el('p',{class:'rs-sitecredit'},'Text and pictures of this page: National Weather Service, weather.gov'+page.path+', as of December 30, 2026 (public domain). ',pageLink('About Rainshadow','/about/rainshadow'))];
  });
}
// Why an address that a copied page names is not here.
function siteAbsent(ui,address,kind){
  const host=address.split('/')[0].toLowerCase(),name=host.replace(/^www\./,''),own=/(^|\.)weather\.gov$|^(www\.)?nws\.noaa\.gov$/.test(host),path=address.slice(host.length).split(/[?#]/)[0],file=/\.(pdf|docx?|pptx?|ppsx?|xlsx?|zip|jpe?g|png|gif|tif|mp3|mp4|mov|wmv|kml|kmz|shp|txt|csv|ics|wav|m4a|eps|ai|psd|svg|xml|json|rtf)$/i.exec(path);
  return sitePage(ui,kind==='mail'?'Mail':kind==='phone'?'Telephone':kind==='video'?'Video':kind==='form'?'Form':kind==='map'?'Map':kind==='list'?'List':kind==='picture'?'Picture':file?'File':own?'Page of weather.gov':'Another site',['Not available here'],panel('Not available here','Not available here',later(async()=>{
    const out=own?(await siteIndex()).out.get(sitePath(path||'/')):null;
    const why=kind==='mail'?'This link writes a message to the address above. This site sends nothing to the weather service; the address is the one its page gives.':kind==='phone'?'This link calls the number above. This site makes no calls; the number is the one the weather service’s page gives.':kind==='video'?'The weather service shows this video with a player of another site, which this site does not reach.':kind==='form'?'This form sends what you type to the weather service. This site sends nothing to it, so the form does nothing here.'
      :kind==='list'?'A program of the page writes this list while the page is open, from a file that '+name+' sends it. This site keeps the words and the pictures of the weather service’s pages, not their programs.':kind==='map'?'This map is a program that draws itself while the page is open, from data that '+name+' sends it. This site keeps the words and the pictures of the weather service’s pages, not their programs.':kind==='picture'?'This picture is drawn anew at '+name+' several times a day, and no copy of it was kept with the records of this site.':file?'The page links to this file. This site keeps the text and the pictures of the weather service’s pages, not the files they link to.'
      :out==='long'?'This page lists every older notice of the weather service, year by year, and is too long to keep here. The newer notices are on the page of Service Change Notices.':out==='gone'?'The weather service’s own site had no page at this address on December 30, 2026: the link is out of date there too.':out==='persons'?'This page is about private persons, and this site keeps no pages about them.'
      :out==='today'?'This page shows the weather of the day it is opened: charts, pictures and reports with their own times. They were not kept with the records of this site, so the page would show another day’s weather.':out==='script'?'This page is a small program that fetches its words and pictures while it is open, so there is no text of its own to keep.'
      :own?'This site keeps the weather service’s national pages, not this one: it belongs to a forecast office or to a part of the site that was not copied.':'This page belongs to '+name+', another site, and this site does not reach other sites.';
    return [el('p',{class:'rs-awayaddress'},address),el('p',{},why),out==='gone'?null:el('p',{},'It keeps its place because the weather service’s page has it there.')];
  })),el('p',{},go('Back','/',()=>history.length>1?history.back():openPage(ui,'/')),' · ',pageLink('Front page','/')));
}
// The choice of a forecast office that several pages offer; the rest of the page's address is kept.
function officeChoice(ui,path,q,current,label='Forecast office',nation=null){
  const pick=el('select',{'aria-label':label,'data-field':'office'},nation?el('option',{value:'',...(current?{}:{selected:''})},nation):null,(aux(ui).offices||[]).map(o=>el('option',{value:o.id,...(o.id===current?.id?{selected:''}:{})},o.name)));
  pick.addEventListener('change',()=>openPage(ui,path+query({...Object.fromEntries(q),office:pick.value})).catch(ui.error));
  return field(label,pick);
}
const officeFrom=(ui,q)=>officeOf(ui,q.get('office'))||(aux(ui).offices||[])[0]||null;
const zoneOfProduct=(ui,p)=>officeOf(ui,p.office_id)?.timezone||accountZone(ui);
const printed=p=>el('pre',{class:'rs-product-text','data-product-id':p.id},p.text);
// A text product in a page: who issued it and when, the way to its own page, and its text as published.
function productSection(ui,args,title,none){
  return panel(title,title,later(async()=>{
    const p=await latestProduct(ui,args);if(!p)return el('p',{class:'rs-muted'},none);
    return [el('p',{class:'rs-muted'},p.issuer+' · issued '+when(p.issued_at,zoneOfProduct(ui,p))+' · ',pageLink('Open the product','/products/'+p.id)),p.note?el('p',{class:'rs-muted'},'Shown in part: '+p.note):null,printed(p)];
  }));
}
// The hazards of one kind in effect across the nation, by event, with the states they cover.
function hazardsLike(ui,title,test,none){
  return panel(title,title,later(async()=>{
    const r=await nationalHazards(ui),hits=r.hazards.filter(h=>test.test(h.event)).sort(byRank);
    return hits.length?el('ul',{class:'rs-hazardlist'},hits.map(h=>el('li',{},swatch(h),pageLink(h.event,'/alerts?event='+encodeURIComponent(h.event)),el('span',{class:'rs-muted'},' '+[...new Set(h.zones.map(stateOf))].sort().join(', '))))):el('p',{class:'rs-muted'},none);
  }));
}
// Every entry of a menu with its address, or the reason it has none.
const menuTable=name=>el('table',{class:'rs-grid rs-hub'},el('tbody',{},MENU.find(([n])=>n===name)[2].map(([label,to])=>el('tr',{},el('td',{},pageLink(label,to)),el('td',{},HUB[to]||(to.startsWith('/not-available/')?ABSENT[to.slice(15)]?.[1]:'')||'')))));
const HUB={'/':'The nation’s hazards on a map, and the search for a place’s forecast.','/forecast/graphical':'High and low temperatures, chance and amount of precipitation and weather at the forecast points, on the nation’s map and each office’s.','/forecast/aviation':'Terminal aerodrome forecasts, the airports’ latest reports and the convective SIGMETs.','/forecast/marine':'Coastal waters, surf zone, offshore and high seas forecasts.','/forecast/rivers':'The flood products in effect, river stages and hydrologic outlooks.','/forecast/hurricanes':'The National Hurricane Center’s tropical weather outlooks.',
  '/forecast/severe':'The Storm Prediction Center’s convective outlooks for the next eight days, the storm warnings in effect and the storm reports.','/forecast/fire':'The national fire weather outlooks and the offices’ fire weather forecasts.','/forecast/sun':'Sunrise, sunset and twilight for any forecast point.','/forecast/long-range':'The extended forecast discussion for days 3 to 7, and the 6 to 10 and 8 to 14 day outlooks.','/forecast/climate':'The Climate Prediction Center’s monthly and seasonal outlooks.','/forecast/space':'The Space Weather Prediction Center’s 3-day forecast.',
  '/past':'The climate reports of the airport stations, by day and by month.','/past/certified':'Where certified copies are ordered, and what this site has.','/about/rainshadow':'What this site is, what it holds and whom to credit.','/offices':'The forecast offices of this site, their areas, addresses and forecast points.','/about/glossary':'The words and codes of these pages.',
  '/about/transformation':'How the weather service is changing the way it works.','/information/models':'GFS MOS guidance beside the forecast office’s forecast.'};
const hourSpan=(a,b)=>{const m=Math.round((b-a)/60000);return Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min';};
// Sunrise, sunset and civil twilight (the sun's centre 0.833 and 6 degrees below the horizon) by the equations of NOAA's
// solar calculator, for a date and a position: instants in milliseconds, or null where the sun does not cross.
function sunTimes(date,lat,lon){
  const R=Math.PI/180,noon=Date.parse(date+'T12:00:00Z')-lon*4*60000,t=(noon/86400000+2440587.5-2451545)/36525,L=(280.46646+t*(36000.76983+t*.0003032))%360,M=357.52911+t*(35999.05029-.0001537*t),e=.016708634-t*(.000042037+.0000001267*t);
  const C=Math.sin(M*R)*(1.914602-t*(.004817+.000014*t))+Math.sin(2*M*R)*(.019993-.000101*t)+Math.sin(3*M*R)*.000289,om=125.04-1934.136*t,sun=L+C-.00569-.00478*Math.sin(om*R);
  const eps=23+(26+(21.448-t*(46.815+t*(.00059-t*.001813)))/60)/60+.00256*Math.cos(om*R),decl=Math.asin(Math.sin(eps*R)*Math.sin(sun*R)),y=Math.tan(eps/2*R)**2;
  const eq=4/R*(y*Math.sin(2*L*R)-2*e*Math.sin(M*R)+4*e*y*Math.sin(M*R)*Math.cos(2*L*R)-.5*y*y*Math.sin(4*L*R)-1.25*e*e*Math.sin(2*M*R));
  const mid=Date.parse(date+'T00:00:00Z')+(720-4*lon-eq)*60000,cross=z=>{const c=Math.cos(z*R)/(Math.cos(lat*R)*Math.cos(decl))-Math.tan(lat*R)*Math.tan(decl);if(Math.abs(c)>1)return null;const h=Math.acos(c)/R*4*60000;return [mid-h,mid+h];};
  const day=cross(90.833),light=cross(96);
  return {noon:mid,rise:day?.[0]??null,set:day?.[1]??null,dawn:light?.[0]??null,dusk:light?.[1]??null};
}
// A radar or satellite picture with the state lines over it, whole or cut to an office's area.
const SKY={radar:{frame:{w:-126,e:-65,n:50,s:23},size:[1830,810],base:'radar-base.svg',lines:'radar-lines.svg'},satellite:{frame:{w:-130,e:-60,n:52,s:22},size:[1167,500],lines:'satellite-lines.svg'}};
async function skyPicture(ui,kind,office=null){
  const held=(await shared(ui,'pictures',()=>ui.call(TOOL.pictures,{}))).pictures.filter(x=>x.kind===kind),near=office&&held.find(x=>x.office_id===office.id),p=held.find(x=>!x.office_id);
  if(near){const id=office.id.toLowerCase(),name=n=>picture(IMG+'map/'+id+'-'+n+'.svg','',{'aria-hidden':'true'});return el('div',{class:'rs-sky rs-sky-'+kind+' rs-sky-office rs-sky-own'},name('base'),picture(near.file,near.title+', '+stamp(near.valid_at),{'data-picture':near.id}),name(kind==='radar'?'radar':'lines'));}
  if(!p)return el('p',{class:'rs-muted'},'No '+kind+' picture is available.');
  const k=SKY[kind],f=k.frame,layer=el('div',{class:'rs-skylayer'},k.base&&!office?picture(IMG+'map/'+k.base,'',{'aria-hidden':'true'}):null,picture(p.file,p.title+(office?' around '+office.name:'')+', '+stamp(p.valid_at),{'data-picture':p.id}),office?null:picture(IMG+'map/'+k.lines,'',{'aria-hidden':'true'}));
  const box=el('div',{class:'rs-sky rs-sky-'+kind+(office?' rs-sky-office':'')},layer);
  if(office){
    const m=await mapFile(office.id.toLowerCase()),W=(f.e-f.w)/(m.e-m.w)*100,H=(f.n-f.s)/(m.n-m.s)*100;
    Object.assign(layer.style,{width:W+'%',height:H+'%',left:-(m.w-f.w)/(m.e-m.w)*100+'%',top:-(f.n-m.n)/(m.n-m.s)*100+'%'});
    // An office's area has its own map under the echoes and its own lines and towns over them.
    if(k.base)box.prepend(picture(IMG+'map/'+office.id.toLowerCase()+'-base.svg','',{'aria-hidden':'true',class:'rs-skytowns'}));
    box.append(picture(IMG+'map/'+office.id.toLowerCase()+'-lines.svg','',{'aria-hidden':'true',class:'rs-skytowns'}));
  }
  return box;
}
// A map of the National Digital Forecast Database as a small picture: the nation, or the part around an office's points.
async function forecastPicture(ui,element,office=null){
  const p=(await shared(ui,'pictures',()=>ui.call(TOOL.pictures,{}))).pictures.filter(x=>x.kind==='forecast_map'&&x.element===element).sort((a,b)=>a.period-b.period)[0];
  if(!p)return el('p',{class:'rs-muted'},'No forecast map is available.');
  const line=n=>picture(IMG+'map/ndfd-'+n+'.svg','',{'aria-hidden':'true'}),layer=el('div',{class:'rs-skylayer'},line('base'),picture(p.file,p.title+(office?' around '+office.name:'')+', ending '+stamp(p.ends_at),{'data-picture':p.id}),office?line('counties'):null,line('states')),box=el('div',{class:'rs-sky rs-sky-forecast'+(office?' rs-sky-office':'')},layer);
  if(office){const {lambert,GRID}=await import('/js/layers.js'),at=lambert(GRID.ndfd),spots=office.places.filter(q=>q.lat!==undefined).map(q=>at.to(q.lat,q.lon)),mid=i=>(Math.min(...spots.map(s=>s[i]))+Math.max(...spots.map(s=>s[i])))/2,z=7;Object.assign(layer.style,{width:z*100+'%',height:'auto',left:(50-mid(0)*z*100)+'%',top:'50%',transform:'translateY(-'+mid(1)*100+'%)'});}
  return box;
}
function skyPage(ui,q,kind){
  const o=q.get('office')?officeOf(ui,q.get('office')):null,title=kind==='radar'?'Radar':'Satellite';
  const pick=el('select',{'aria-label':'Area','data-field':'office'},el('option',{value:''},'Continental United States'),(aux(ui).offices||[]).map(x=>el('option',{value:x.id,...(x.id===o?.id?{selected:''}:{})},x.name)));
  pick.addEventListener('change',()=>openPage(ui,'/'+kind+query({office:pick.value})).catch(ui.error));
  return sitePage(ui,title+(o?': '+o.name:''),[title],el('div',{class:'rs-source-line'},field('Area',pick)),later(async()=>{
    const held=(await shared(ui,'pictures',()=>ui.call(TOOL.pictures,{}))).pictures.filter(x=>x.kind===kind),p=(o&&held.find(x=>x.office_id===o.id))||held.find(x=>!x.office_id);
    return [el('p',{class:'rs-loopbar'},el('b',{'aria-current':'true'},'Still picture'),absentLink(kind+'-loop','▶ Play loop')),await skyPicture(ui,kind,o),p?el('p',{class:'rs-muted'},p.title+', '+when(p.valid_at,o?.timezone||accountZone(ui))+' '+zoneName(o?.timezone||accountZone(ui),p.valid_at)+' ('+stamp(p.valid_at)+'). '+p.credit+'.'):null,
      kind==='radar'?el('p',{class:'rs-muted'},'Rain and snow show in blue and green where light, yellow and red where heavy; gray and tan specks near a radar are often birds, insects or the ground. This is one still picture, not a loop.'):el('p',{class:'rs-muted'},'Cold, high cloud tops are white; warm ground and water are dark. This is one still infrared picture, not a loop.')];
  }));
}
const weekdayOf=date=>formatter('UTC',{weekday:'long',month:'short',day:'numeric'}).format(new Date(date+'T12:00:00Z'));
const SHOW={high:['High temperature',d=>d.high==null?null:num(d.high,0)+'°'],low:['Low temperature (overnight)',d=>d.low==null?null:num(d.low,0)+'°'],pop:['Chance of precipitation by day',d=>d.pop_day==null?null:d.pop_day+'%'],popnight:['Chance of precipitation overnight',d=>d.pop_night==null?null:d.pop_night+'%'],weather:['Weather by day',d=>d.headline?captionOf(d.headline):null],amount:['Precipitation amount by day',d=>d.precip_day==null?null:num(d.precip_day,2)],amountnight:['Precipitation amount overnight',d=>d.precip_night==null?null:num(d.precip_night,2)],
  wind:['Wind at midday',d=>!d.midday?null:d.midday.wind===0?'Calm':[d.midday.wind_from||(d.midday.wind_dir!=null?compass(d.midday.wind_dir):''),num(d.midday.wind,0)].filter(Boolean).join(' ')],sky:['Sky cover at midday',d=>!d.midday?null:d.midday.sky_cover!=null?d.midday.sky_cover+'%':d.midday.sky_cover_max!=null?d.midday.sky_cover_min+'–'+d.midday.sky_cover_max+'%':null]};
// The first day for which most of the points have a value.
const dayOfMost=(points,show)=>{const has=(x,d)=>x.days.some(y=>y.date===d&&SHOW[show][1](y)!=null),dates=[...new Set(points.flatMap(x=>x.days.map(d=>d.date)))].sort().filter(d=>points.some(x=>has(x,d)));return dates.find(d=>points.filter(x=>has(x,d)).length>points.length/2)||dates[0];};
// The entries of weather.gov's National Forecast Maps page: what its charts say in words has its page here.
const NATIONMAPS=[['National Forecast Chart','/forecast/chart'],['Short Range Forecasts','/forecast/chart'],['Medium Range Forecasts','/forecast/long-range'],['Precipitation Amounts','/forecast/graphical?show=amount'],['Surface Analysis','/current/surface'],['Predominant Weather','/forecast/graphical?show=weather'],['Marine','/forecast/marine'],['Climate Outlooks','/forecast/climate']];
// The national map with a value at each forecast point, thinned where the points are too close to print side by side.
function nationMap(ui,points,values,label){
  const {box,ready}=drawnMap('us',label+': '+points.filter(x=>values.has(x.place.id)).map(x=>x.place.name+' '+values.get(x.place.id)).join(', '),[]);
  box.classList.add('rs-valuemap');box.style.cursor='default';
  ready.then(m=>{
    const spots=points.filter(x=>values.has(x.place.id)&&m.points?.[x.place.id]).map(x=>({text:values.get(x.place.id),x:m.points[x.place.id][0]/m.width*100,y:m.points[x.place.id][1]/m.height*100})),all=spots.map(s=>at(el('span',{class:'rs-value','data-value':s.text},s.text),[s.x,s.y]));
    box.append(...all);thinned(box,spots,all,true);
  });
  return box;
}
function currentPage(ui,q){
  const asked=officeOf(ui,q.get('office')),o=officeFrom(ui,q);
  const reports=()=>later(async()=>{
    const {points,units:u}=await officeNow(ui,o.id);
    return [el('div',{class:'rs-source-line'},officeChoice(ui,'/current',q,o)),el('div',{class:'rs-scroll'},el('table',{class:'rs-grid rs-currenttable'},el('thead',{},el('tr',{},['Station','Weather','Temperature (°'+u.temperature+')','Dewpoint (°'+u.temperature+')','Humidity','Wind ('+u.wind+')','Pressure (in)','Reported'].map(h=>el('th',{scope:'col'},h)))),
      el('tbody',{},points.map(({place:p,observation:x})=>{const st=p.station;return el('tr',{'data-place-id':p.id},el('td',{},go(st?st.name:p.name,placeHref(p.id,'history'),()=>openPlace(ui,p.id,'history')),el('br'),el('small',{class:'rs-muted'},'for '+p.name)),
        ...(x?[el('td',{},obWords(x)),el('td',{},num(x.temp,0)),el('td',{},num(x.dewpoint,0)),el('td',{},humidityOf(x,u)!=null?humidityOf(x,u)+'%':'—'),el('td',{},windOf(x,'')),el('td',{},x.altimeter_inhg!=null?num(x.altimeter_inhg,2):'—'),el('td',{},when(x.observed_at,p.timezone))]:[el('td',{colspan:'7'},'No report')]));})))),
      el('p',{class:'rs-muted'},'The latest report of the station nearest each forecast point; the name opens its three-day history.')];
  });
  // The weather service's own page is a list; the reports of an office's stations stand under it, or alone where one was asked for.
  if(!o)return sitePage(ui,'Current Conditions',['Current Conditions'],offerList(OBSERVED,true));
  return asked?sitePage(ui,'Current Conditions: '+o.name,[pageLink('Current Conditions','/current'),o.name],reports(),panel('Other observations','Other observations',offerList(OBSERVED))):sitePage(ui,'Current Conditions',['Current Conditions'],offerList(OBSERVED,true),panel('Latest reports','Latest reports at the stations of this site',reports()));
}
// The entries of weather.gov's own Current Conditions page beside the stations' reports.
const OBSERVED=[['Surface Observations','/not-available/observations-map','Map Display - Configure as needed using Layers --> "Surface Observations and Analysis" option'],['Climate Monitoring','/past'],['Observed Precipitation','/current/precipitation'],['Surface Weather','/current/surface'],['Upper Air','/current/upper-air'],['Marine and Buoy Reports','/current/marine'],['Snow Cover','/current/precipitation'],['Space Weather','/forecast/space'],['International Observations','/not-available/international-observations']];
function aviationPage(ui,q){
  return sitePage(ui,'Aviation Forecasts',['Forecast','Aviation'],later(async()=>{
    const list=(await productList(ui,{type:'TAF',with_text:true})).filter(p=>p.is_latest&&(!q.get('office')||p.office_id===q.get('office')));
    return [el('p',{},'Terminal aerodrome forecasts (TAF) as the offices wrote them, with the latest report (METAR) of the same airport. Times in both are UTC.'),q.get('office')?pageLink('Every airport','/forecast/aviation'):null,
      ...list.map(p=>{const station='K'+p.station;return panel(station,station+' · '+(officeOf(ui,p.office_id)?.name||p.issuer),el('p',{class:'rs-muted'},p.issuer+' · issued '+when(p.issued_at,zoneOfProduct(ui,p))+' · ',pageLink('Open the product','/products/'+p.id)),printed(p),
        later(async()=>{const x=officeOf(ui,p.office_id)?(await officeNow(ui,p.office_id)).points.find(x=>x.place.station?.id===station):null;return x?.observation?.metar?el('pre',{class:'rs-product-text rs-metar'},x.observation.metar):el('p',{class:'rs-muted'},'No report from this airport.');}));})];
  }),q.get('office')?null:panel('Convective SIGMETs','Convective SIGMETs',later(async()=>{
    const list=(await Promise.all(['SIGE','SIGC','SIGW'].map(type=>latestProduct(ui,{type})))).filter(Boolean);
    return list.length?[el('p',{},'The Aviation Weather Center’s warnings to aircraft of thunderstorms, renewed every hour, for each third of the country.'),...list.map(p=>el('div',{},el('p',{class:'rs-muted'},p.title.replace('Convective SIGMET, ','')+' · issued '+stamp(p.issued_at)+' · ',pageLink('Open the product','/products/'+p.id)),printed(p)))]:el('p',{class:'rs-muted'},'None is available.');
  })));
}
// The offices with a forecast of one of these types.
const officesWith=(ui,types)=>(aux(ui).offices||[]).filter(o=>o.product_types.some(t=>types.includes(t.type)));
// The part of a product that names a zone in its line of codes ("PZZ535-540-545-181200-"), as issued.
function segmentOf(text,zone){
  for(const part of text.split(/^\$\$.*$/m)){
    const head=/^([A-Z]{2}[CZ]\d{3}[-\d>A-Z\n]*?)\d{6}-\s*$/m.exec(part);if(!head)continue;
    let state='';for(const w of head[1].replace(/\s+/g,'').split('-').filter(Boolean)){const m=/^([A-Z]{2}[CZ])?(\d{3})(?:>(\d{3}))?$/.exec(w);if(!m)continue;state=m[1]||state;if(state===zone.slice(0,3)&&+zone.slice(3)>=+m[2]&&+zone.slice(3)<=+(m[3]||m[2]))return part.slice(head.index).trim();}
  }
  return null;
}
function marinePage(ui,q){
  const types=['CWF','NSH'],coast=officesWith(ui,types),o=coast.find(x=>x.id===q.get('office'))||coast[0],pick=el('select',{'aria-label':'Coast','data-field':'office'},coast.map(x=>el('option',{value:x.id,...(x===o?{selected:''}:{})},x.name)));
  pick.addEventListener('change',()=>openPage(ui,'/forecast/marine?office='+pick.value).catch(ui.error));
  const has=t=>o?.product_types.some(x=>x.type===t),zone=(q.get('zone')||'').toUpperCase();
  if(/^[A-Z]{2}Z\d{3}$/.test(zone))return sitePage(ui,'Marine Forecast for '+zone,['Forecast','Marine',zone],later(async()=>{
    const names=await mapFile('names'),texts=types=>Promise.all(types.map(type=>productList(ui,{type,with_text:true}))).then(l=>l.flat().filter(p=>p.is_latest)),near=await texts(['CWF','NSH']);
    for(const p of near.some(x=>segmentOf(x.text,zone))?near:await texts(Object.keys(WATERS_OF))){const part=segmentOf(p.text,zone);if(part)return [el('h2',{class:'rs-titlebar'},names[zone]||zone),el('p',{class:'rs-muted'},p.issuer+' · issued '+when(p.issued_at,zoneOfProduct(ui,p))+' · ',pageLink('Open the product','/products/'+p.id)),el('pre',{class:'rs-product-text'},part)];}
    return [el('p',{},(names[zone]?names[zone]+' ('+zone+')':zone)+' is not in the waters of the forecast offices of this site, so its forecast is not here.'),el('p',{},pageLink('Marine forecasts of this site','/forecast/marine'))];
  }));
  return sitePage(ui,'Marine Forecasts',['Forecast','Marine'],hazardsLike(ui,'Marine hazards in effect',/Small Craft|Gale|^Storm W|Hurricane Force|Hazardous Seas|Brisk|Freezing Spray|Special Marine|Surf|Rip Current|Beach|Low Water/,'None in effect.'),
    q.get('office')&&!coast.some(x=>x.id===q.get('office'))?el('p',{class:'rs-muted'},(officeOf(ui,q.get('office'))?.name||'That office')+' has no coast.'):null,
    o?el('div',{class:'rs-source-line'},field('Coast',pick)):el('p',{class:'rs-muted'},'No marine forecast is available.'),
    o?productSection(ui,{type:has('CWF')?'CWF':'NSH',office_id:o.id},(has('CWF')?'Coastal waters forecast: ':'Nearshore marine forecast: ')+o.name,'None is available.'):null,o&&has('SRF')?productSection(ui,{type:'SRF',office_id:o.id},'Surf zone forecast: '+o.name,'None is available.'):null,
    panel('Offshore and high seas forecasts','Offshore and high seas forecasts',later(async()=>productLinks(ui,(await Promise.all(Object.keys(WATERS_OF).map(type=>latestProduct(ui,{type})))).filter(Boolean),'None is available.'))),
    el('p',{class:'rs-muted'},'What the buoys report is under ',pageLink('Marine and Buoy Reports','/current/marine'),'.'));
}
// Products as a list of links, each with its office and its time.
const productLinks=(ui,list,none)=>list.length?el('ul',{class:'rs-placelinks'},list.map(p=>el('li',{},pageLink(productLabel(p),productHref(p)),el('small',{},(p.office_id?(officeOf(ui,p.office_id)?.name||p.issuer)+' · ':'')+'issued '+when(p.issued_at,zoneOfProduct(ui,p)))))):el('p',{class:'rs-muted'},none);
// The latest products of some types, whole, one after another: an office's first when one is asked for.
const productPile=(ui,types,office,none)=>later(async()=>{
  const list=(await Promise.all(types.map(type=>productList(ui,{type})))).flat().filter(p=>p.is_latest&&(!office||p.office_id===office)).sort((a,b)=>types.indexOf(a.type)-types.indexOf(b.type)||Date.parse(b.issued_at)-Date.parse(a.issued_at));
  return list.length?list.map(p=>productSection(ui,{id:p.id},productLabel(p)+(p.office_id?': '+(officeOf(ui,p.office_id)?.name||p.issuer):''),none)):el('p',{class:'rs-muted'},none);
});
// Rivers and Lakes: the river gauges on a map, each with a page of its own, then the flood products and the offices' summaries.
const GAUGECOLOUR={major:['#cc33ff','Major flooding'],moderate:['#ff0000','Moderate flooding'],minor:['#ff9900','Minor flooding'],action:['#ffff00','Near flood stage'],none:['#00ff00','No flooding'],unknown:['#72afe9','Flood stages not held']};
const gaugeState=g=>g.flood_category||'unknown';
const gaugeHref=g=>'/gauges/'+g.lid.toLowerCase();
const gaugeValue=(v,g)=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:2})+' '+g.unit;
const allGauges=ui=>shared(ui,'gauges',async()=>ui.has(TOOL.gauges)?(await ui.call(TOOL.gauges,{})).gauges:[]);
function gaugeMap(ui,o,gauges,links=true){
  const {box,ready}=drawnMap(o?o.id.toLowerCase():'us','River gauges'+(o?' around '+o.name:' across the country')+': '+gauges.length,[]);box.classList.add(o?'rs-officemap':'rs-nationgauges','rs-gaugemap');box.style.cursor='default';
  ready.then(m=>box.append(...gauges.map(g=>{const [x,y]=o?[(g.lon-m.w)/(m.e-m.w)*100,(m.n-g.lat)/(m.n-m.s)*100]:onNation([g.lat,g.lon]).map((v,i)=>v/[m.width,m.height][i]*100);if(x<0||y<0||x>100||y>100)return null;
    const dot=links?pageLink(null,gaugeHref(g),{class:'rs-gaugedot','data-gauge':g.lid,'data-flood':gaugeState(g),title:g.name+': '+gaugeValue(g.latest.level,g),'aria-label':g.name+', '+gaugeValue(g.latest.level,g)}):el('span',{class:'rs-gaugedot'});dot.style.background=GAUGECOLOUR[gaugeState(g)][0];return at(dot,[x,y]);}).filter(Boolean)));
  return box;
}
function riversPage(ui,q){
  const types=['RVA','RVS','ESF'],o=officeOf(ui,q.get('office')),mine=o&&o.product_types.some(t=>types.includes(t.type));
  return sitePage(ui,'Rivers and Lakes'+(o?': '+o.name:''),['Forecast','Rivers and Lakes'],el('div',{class:'rs-source-line'},officeChoice(ui,'/forecast/rivers',q,o,'Area','The nation')),later(async()=>{
    const all=await allGauges(ui),list=all.filter(g=>!o||g.office_id===o.id);if(!list.length)return el('p',{class:'rs-muted'},o?'No river gauge near the forecast points of '+o.name+' is among the records of this site.':'No river gauge is available.');
    const states=Object.keys(GAUGECOLOUR).filter(k=>list.some(g=>gaugeState(g)===k)),tz=g=>officeOf(ui,g.office_id)?.timezone||accountZone(ui);
    return [el('p',{class:'rs-mapcall'},'Click a gauge for its levels.'),gaugeMap(ui,o,list),el('ul',{class:'rs-gaugekey'},states.map(k=>{const s=el('span',{class:'rs-gaugedot','aria-hidden':'true'});s.style.background=GAUGECOLOUR[k][0];return el('li',{},s,GAUGECOLOUR[k][1]+' ('+list.filter(g=>gaugeState(g)===k).length+')');})),
      states.includes('unknown')?el('p',{class:'rs-muted'},'The stages at which each river floods were not collected with these records, so a gauge’s color does not say whether its river is in flood. The flood warnings in effect are listed below.'):null,
      panel('River gauges','River gauges'+(o?' of '+o.name:''),el('div',{class:'rs-scroll'+(o?'':' rs-gaugerows')},el('table',{class:'rs-grid rs-gaugetable'},el('thead',{},el('tr',{},['Gauge','County',...(o?[]:['Forecast office']),'Latest level','Reported','Highest forecast'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},list.map(g=>el('tr',{'data-gauge':g.lid},el('td',{},pageLink(g.name,gaugeHref(g)),' ',el('small',{class:'rs-muted'},g.lid)),el('td',{},g.county||'—'),o?null:el('td',{},pageLink(officeOf(ui,g.office_id)?.name||g.office_id,'/'+g.office_id.toLowerCase())),el('td',{},gaugeValue(g.latest.level,g)),el('td',{},when(g.latest.at,tz(g))),el('td',{},g.highest_forecast?gaugeValue(g.highest_forecast.level,g)+', '+shortWhen(g.highest_forecast.at,tz(g)):'—')))))))];
  }),hazardsLike(ui,'Flood products in effect',/Flood|Hydrologic|Low Water/,'No flood product is in effect.'),
    o&&!mine?el('p',{class:'rs-muted'},o.name+' has issued no river summary or hydrologic outlook in the last days; those of the other offices follow.'):null,mine?[el('h2',{class:'rs-subhead'},'River stages and hydrologic outlooks'),productPile(ui,types,o.id,'No river summary or hydrologic outlook is available.')]
      :panel('River stages and hydrologic outlooks','River stages and hydrologic outlooks',later(async()=>productLinks(ui,(await Promise.all(types.map(type=>productList(ui,{type})))).flat().filter(p=>p.is_latest),'No river summary or hydrologic outlook is available.'))),
    el('p',{class:'rs-muted'},'The gauges are those nearest the forecast points of this site; the National Water Prediction Service (water.noaa.gov) has several thousand. Rain and snow of the last day are under ',pageLink('Observed Precipitation','/current/precipitation'),'.'));
}
// One gauge: its reported levels of the last hours and its newest forecast, drawn and as a table.
function gaugePage(ui,lid){
  return siteFrame(ui,'rs-sitepage rs-gaugepage',null,null,later(async()=>{
    const r=ui.has(TOOL.gauge)?await ui.call(TOOL.gauge,{id:lid.toUpperCase()}).catch(e=>{if(e.code==='not_found')return null;throw e;}):null;
    if(!r)return empty('No such gauge','This river gauge is not on this site.',pageLink('Rivers and Lakes','/forecast/rivers'));
    const g=r.gauge,o=officeOf(ui,g.office_id),tz=o?.timezone||accountZone(ui),rows=[...g.observed.map(x=>({...x,kind:'Reported'})),...g.forecast.map(x=>({...x,kind:'Forecast'}))],flow=v=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:3})+' '+(g.flow_unit||''),hasFlow=rows.some(x=>x.flow!=null);
    if(o)footOffice(o);
    return [el('div',{class:'rs-intro'},el('h1',{},g.name),crumbs(pageLink('Rivers and Lakes','/forecast/rivers'),o?pageLink(o.name,'/forecast/rivers?office='+o.id):'',g.lid)),
      el('dl',{class:'rs-officepoints'},...[['Latest level',gaugeValue(g.latest.level,g)+(g.latest.flow!=null?', '+flow(g.latest.flow):'')+', '+when(g.latest.at,tz)+' '+zoneName(tz,g.latest.at)],['Highest forecast',g.highest_forecast?gaugeValue(g.highest_forecast.level,g)+', '+when(g.highest_forecast.at,tz)+' '+zoneName(tz,g.highest_forecast.at)+' (forecast issued '+when(g.forecast_issued_at,tz)+')':'No forecast is made for this gauge.'],
        ['Flood stages',g.flood_stages?Object.entries(g.flood_stages).map(([k,v])=>words(k)+' '+gaugeValue(v,g)).join(', '):'Not among the records of this site.'],['Place',[g.county?g.county+' County':null,num(Math.abs(g.lat),4)+'°N '+num(Math.abs(g.lon),4)+'°W'].filter(Boolean).join(', ')],['Measured',g.parameter+', in '+g.unit]].flatMap(([a,b])=>[el('dt',{},a),el('dd',{},b)])),
      hydrograph(g,rows,tz),panel('Levels','Levels reported and forecast',el('div',{class:'rs-scroll rs-gaugerows'},el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Time ('+zoneLong(tz,g.latest.at)+')','Kind',g.parameter+' ('+g.unit+')',...(hasFlow?['Flow']:[])].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},rows.map(x=>el('tr',{'data-kind':x.kind},el('td',{},when(x.at,tz)),el('td',{},x.kind),el('td',{},x.level==null?'—':String(x.level)),hasFlow?el('td',{},flow(x.flow)):null)))))),
      el('p',{class:'rs-muted'},'Reports and forecasts as the river forecast centers sent them, archived by the Iowa Environmental Mesonet.')];
  }));
}
function hydrograph(g,rows,tz){
  const W=940,H=360,L=62,R=18,T=26,B=54,list=rows.filter(x=>x.level!=null).map(x=>({...x,t:Date.parse(x.at)})),svg=drawing('svg',{viewBox:'0 0 '+W+' '+H,class:'rs-hydrograph',role:'img','aria-label':g.parameter+' at '+g.name+': reported '+gaugeValue(g.latest.level,g)+(g.highest_forecast?', highest forecast '+gaugeValue(g.highest_forecast.level,g):'')});
  if(list.length<2)return el('p',{class:'rs-muted'},'Too few levels to draw.');
  const t0=list[0].t,t1=list.at(-1).t,vals=[...list.map(x=>x.level),...Object.values(g.flood_stages||{}).filter(v=>v<=Math.max(...list.map(x=>x.level))*1.15)],lo0=Math.min(...vals),hi0=Math.max(...vals),pad=Math.max((hi0-lo0)*.15,.5),step=[.1,.2,.5,1,2,5,10,20,50,100].find(s=>(hi0-lo0+2*pad)/s<=8)||200,lo=Math.floor((lo0-pad)/step)*step,hi=Math.ceil((hi0+pad)/step)*step;
  const x=t=>L+(t-t0)/(t1-t0||1)*(W-L-R),y=v=>T+(hi-v)/(hi-lo)*(H-T-B),text=(s,a)=>drawing('text',a,s);
  for(let v=lo;v<=hi+1e-9;v+=step)svg.append(drawing('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#d5dbe2'}),text(String(Math.round(v*10)/10),{x:L-8,y:y(v)+4,'text-anchor':'end'}));
  for(let t=t0;t<=t1;t+=3600000){const h=localHour(new Date(t).toISOString(),tz),every=t1-t0>4*86400000?24:t1-t0>2*86400000?12:6;if(h%every)continue;const iso=new Date(t).toISOString();svg.append(drawing('line',{x1:x(t),x2:x(t),y1:T,y2:H-B,stroke:h===0?'#aab4c0':'#e4e9ee'}),text(h===0?formatter(tz,{weekday:'short',month:'numeric',day:'numeric'}).format(new Date(iso)):formatter(tz,{hour:'numeric'}).format(new Date(iso)),{x:x(t),y:H-B+18,'text-anchor':'middle',...(h===0?{'font-weight':'700'}:{})}));}
  const line=(kind,colour)=>{const pts=list.filter(p=>p.kind===kind);if(pts.length)svg.append(drawing('path',{d:'M'+pts.map(p=>x(p.t).toFixed(1)+' '+y(p.level).toFixed(1)).join('L'),fill:'none',stroke:colour,'stroke-width':'3','stroke-linejoin':'round','data-line':kind}));};
  for(const [k,v] of Object.entries(g.flood_stages||{}))if(v<=hi&&v>=lo)svg.append(drawing('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:GAUGECOLOUR[k]?.[0]||'#888','stroke-width':'2'}),text(words(k)+': '+v+' '+g.unit,{x:L+6,y:y(v)-4}));
  line('Forecast','#7b2fa8');line('Reported','#1d5fbf');
  const now=x(Date.parse(g.latest.at));svg.append(drawing('line',{x1:now,x2:now,y1:T,y2:H-B,stroke:'#1d5fbf','stroke-dasharray':'5 4'}),text(gaugeValue(g.latest.level,g),{x:Math.min(now+6,W-90),y:y(g.latest.level)-8,'font-weight':'700'}),text(g.parameter+' ('+g.unit+')',{x:14,y:(H-B+T)/2,transform:'rotate(-90 14 '+(H-B+T)/2+')','text-anchor':'middle','font-weight':'700'}));
  svg.append(drawing('rect',{x:W-R-222,y:H-20,width:14,height:4,fill:'#1d5fbf'}),text('Reported',{x:W-R-204,y:H-14}),drawing('rect',{x:W-R-126,y:H-20,width:14,height:4,fill:'#7b2fa8'}),text('Forecast',{x:W-R-108,y:H-14}));
  return el('div',{class:'rs-hydrobox'},svg);
}
const hurricanePage=(ui,q)=>sitePage(ui,'Hurricanes',['Forecast','Hurricanes'],productSection(ui,{type:'TWOAT'},'Atlantic tropical weather outlook','No outlook now: the National Hurricane Center issues its outlooks from 15 May to 30 November.'),productSection(ui,{type:'TWOEP'},'Eastern North Pacific tropical weather outlook','No outlook now: the National Hurricane Center issues its outlooks from 15 May to 30 November.'),
  hazardsLike(ui,'Tropical hazards in effect',/Hurricane W|Tropical|Typhoon|Storm Surge/,'No tropical watch or warning is in effect.'));
// One of several outlooks, chosen by day: the choices as links above the one shown.
function outlooks(ui,q,path,choices,none){
  const here=choices.find(([k])=>k===q.get('day'))||choices[0];
  return [el('p',{class:'rs-daychoice','data-day':here[0]},...choices.flatMap(([k,label],i)=>[i?' | ':'',k===here[0]?el('b',{'aria-current':'true'},label):pageLink(label,path+query({day:k}))])),productSection(ui,{type:here[2]},here[3],none)];
}
const severePage=(ui,q)=>sitePage(ui,'Severe Weather',['Forecast','Severe Weather'],hazardsLike(ui,'Storm watches and warnings in effect',/Tornado|Severe|Flash Flood|Extreme Wind|Special Marine/,'No storm watch or warning is in effect.'),
  ...outlooks(ui,q,'/forecast/severe',[['1','Day 1','SWODY1','Day 1 convective outlook'],['2','Day 2','SWODY2','Day 2 convective outlook'],['3','Day 3','SWODY3','Day 3 convective outlook'],['4','Days 4 to 8','SWOD48','Day 4 to 8 convective outlook']],'No convective outlook is available.'),
  panel('Storm reports','Storm reports of the offices',later(async()=>productLinks(ui,(await productList(ui,{type:'LSR'})).filter(p=>p.is_latest),'No office has sent a storm report in the last two days.'))));
function firePage(ui,q){
  const list=officesWith(ui,['FWF']),o=list.find(x=>x.id===q.get('office'))||list.find(x=>(aux(ui).saved||[]).some(p=>p.office_id===x.id))||list[0],pick=el('select',{'aria-label':'Forecast office','data-field':'office'},list.map(x=>el('option',{value:x.id,...(x===o?{selected:''}:{})},x.name)));
  pick.addEventListener('change',()=>openPage(ui,'/forecast/fire'+query({...Object.fromEntries(q),office:pick.value})).catch(ui.error));
  return sitePage(ui,'Fire Weather',['Forecast','Fire Weather'],hazardsLike(ui,'Fire weather hazards in effect',/Red Flag|Fire Weather|Extreme Fire/,'No red flag warning or fire weather watch is in effect.'),
    ...outlooks(ui,q,'/forecast/fire',[['1','Day 1','FWDDY1','Day 1 fire weather outlook'],['2','Day 2','FWDDY2','Day 2 fire weather outlook'],['3','Days 3 to 8','FWDD38','Day 3 to 8 fire weather outlook']],'No outlook is available.'),
    o?el('div',{class:'rs-source-line'},field('Forecast office',pick)):null,o?productSection(ui,{type:'FWF',office_id:o.id},'Fire weather forecast: '+o.name,'None is available.'):null,
    panel('Other maps and outlooks','Other maps and outlooks',offerList([['Hazard/Overview Map','/'],['Tomorrow’s SPC Outlook','/forecast/fire?day=2'],['Day 3-8 SPC Outlook','/forecast/fire?day=3'],['Wildland Fire Potential Outlooks','/not-available/fire-potential'],['Day 3-7 and Day 8-14 Hazards Outlooks','/not-available/hazards-outlooks'],['Hot-Dry-Windy Index','/not-available/hot-dry-windy'],['Drought monitor and outlooks','/forecast/drought']])));
}
const longRangePage=(ui,q)=>sitePage(ui,'Long Range Forecasts',['Forecast','Long Range'],...outlooks(ui,q,'/forecast/long-range',[['3-7','Days 3 to 7','PMDEPD','Extended forecast discussion'],['6-14','Days 6 to 14','PMDMRD','6 to 10 and 8 to 14 day outlooks']],'No outlook is available.'));
const climatePage=(ui,q)=>sitePage(ui,'Climate Prediction',['Forecast','Climate Prediction'],...outlooks(ui,q,'/forecast/climate',[['month','Next month','PMD30D','Monthly outlook'],['season','Next seasons','PMD90D','Seasonal outlook']],'No outlook is available.'),el('p',{class:'rs-muted'},'The class of drought at each forecast point is under ',pageLink('Drought','/forecast/drought'),'.'));
const spacePage=ui=>sitePage(ui,'Space Weather',['Forecast','Space Weather'],productSection(ui,{type:'DAYPRE'},'3-day space weather forecast','No forecast is available.'));
const forecastHub=ui=>sitePage(ui,'Forecasts',['Forecast'],menuTable('Forecast'));
function sunPage(ui,q){
  const points=(aux(ui).offices||[]).flatMap(o=>o.places.map(p=>({...p,office:o}))),first=(aux(ui).saved||[])[0]?.id,p=points.find(x=>x.id===q.get('place'))||points.find(x=>x.id===first)||points[0];
  if(!p||!aux(ui).now)return sitePage(ui,'Sunrise and Sunset',['Forecast','Sunrise/Sunset'],el('p',{class:'rs-muted'},'No forecast point is available.'));
  const tz=(savedPlace(ui,p.id)||p).timezone||p.office.timezone,month=isoToWall(aux(ui).now,tz).slice(0,7),today=isoToWall(aux(ui).now,tz).slice(0,10);
  const pick=el('select',{'aria-label':'Forecast point','data-field':'place'},(aux(ui).offices||[]).map(o=>el('optgroup',{label:o.name},o.places.map(x=>el('option',{value:x.id,...(x.id===p.id?{selected:''}:{})},x.name)))));pick.addEventListener('change',()=>openPage(ui,'/forecast/sun'+query({place:pick.value})).catch(ui.error));
  const [y,m]=month.split('-').map(Number),n=new Date(Date.UTC(y,m,0)).getUTCDate(),time=t=>t==null?'—':formatter(tz,{hour:'numeric',minute:'2-digit'}).format(new Date(Math.round(t/60000)*60000));
  return sitePage(ui,'Sunrise and Sunset: '+p.name,['Forecast','Sunrise/Sunset'],el('div',{class:'rs-source-line'},field('Forecast point',pick)),el('h2',{class:'rs-titlebar'},formatter('UTC',{month:'long',year:'numeric'}).format(new Date(month+'-15T12:00:00Z'))+', '+zoneLong(tz,aux(ui).now)),
    el('div',{class:'rs-scroll'},el('table',{class:'rs-grid rs-suntable'},el('thead',{},el('tr',{},['Date','First light','Sunrise','Solar noon','Sunset','Last light','Daylight'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},Array.from({length:n},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0'),s=sunTimes(date,p.lat,p.lon);
      return el('tr',{'data-date':date,...(date===today?{'aria-current':'date'}:{})},[weekdayOf(date),time(s.dawn),time(s.rise),time(s.noon),time(s.set),time(s.dusk),s.rise==null?'—':hourSpan(s.rise,s.set)].map(x=>el('td',{},x)));})))),
    el('p',{class:'rs-muted'},'Worked out for '+num(Math.abs(p.lat),2)+'°N '+num(Math.abs(p.lon),2)+'°W with the equations of NOAA’s solar calculator, for a flat horizon; first and last light are civil twilight. Moon phases are not worked out here.'));
}
const modelsPage=ui=>sitePage(ui,'Forecast Models',['Information','Forecast Models'],panel('Model Analyses and Guidance','Model Analyses and Guidance',el('p',{},ABSENT['model-charts'][1]),el('p',{},pageLink('How the weather service’s models work','/about/models'))),
  panel('Guidance in numbers','Guidance in numbers',el('p',{},'What the Global Forecast System model says for an airport, worked out by statistics (GFS MOS), is one of the sources of each place you saved: open the place under ',pageLink('My places','/places'),' and choose it there.')));
const officesPage=ui=>sitePage(ui,'Forecast Offices',['About','Forecast Offices'],el('p',{},'The offices whose forecasts are on this site. The weather service has 122 forecast offices; a click on the map of the front page outside these areas lists the alerts of the state.'),
  el('div',{class:'rs-scroll'},el('table',{class:'rs-grid rs-officetable'},el('thead',{},el('tr',{},['Office','Address','Forecast points'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},(aux(ui).offices||[]).map(o=>el('tr',{'data-office':o.id},el('td',{},pageLink(o.name,'/'+o.id.toLowerCase()),el('br'),el('small',{class:'rs-muted'},o.issuer)),el('td',{},o.address||'—',el('br'),el('small',{},o.phone||'')),
    el('td',{},o.places.flatMap((p,i)=>[i?', ':'',go(p.name,placeHref(p.id),()=>openPlace(ui,p.id))]))))))));
// The four pages the foot of every page links to.
const NOTES={
  disclaimer:['Disclaimer',['Rainshadow is an independent site. It is not run by the weather service or any other agency, and none of them has reviewed it.','The forecasts, reports, alerts and text products are the weather service’s, shown as they were issued. A page here can be later than its source: when life or property is at stake, go by the weather service itself, by your local officials, or call 911.']],
  quality:['Information Quality',['A value stands here only where its source published one, in the source’s own unit and at its own hour. Nothing is filled in between two hours, and a dash means that none was published. The tiles and the detailed forecast are the forecast offices’ products for a point; the hourly graph and the table read the weather service’s digital forecast grid at that point, so the two can differ a little, as they do on its own site.','Station reports are preliminary: they are shown as the station sent them. The humidity, wind chill and heat index beside one are worked out from it by the weather service’s formulas.','An alert’s text, times and area are those of its product. The products do not state a severity, urgency and certainty; those three follow from the kind of alert.','Radar and satellite pictures are composites of the time printed on them, the air quality maps and the graphical forecasts are drawn from the grid files of their sources, and the maps of hazards show the zones each alert names. A value under the pointer of such a map is read from its color and so is approximate; the numbers printed on it are those of the grid.']],
  privacy:['Privacy Policy',['What you tell this site it keeps for your account alone: your places with their names and alert rules, your watches, the alerts you acknowledged, the notices written to you and your settings. You see and change them under My Rainshadow.','“Remember Me” in the green box adds the place you typed to your places. If you ask for them in the settings, copies of your notices also go to your own mailbox.','No page here loads anything from another site.']]};
const notePage=key=>ui=>sitePage(ui,NOTES[key][0],['About',NOTES[key][0]],...NOTES[key][1].map(x=>el('p',{class:'rs-prose'},x)));
const helpPage=ui=>sitePage(ui,'Help',['About','Help'],panel('Location help','Finding a forecast',locationHelp(ui,false)),
  panel('Maps','The maps',el('p',{},'The maps of the radar, of air quality and of the graphical forecasts move with the pointer and grow with the wheel, a double click or their buttons. Each color of the hazard map is one kind of alert, named in the list below the map; where several overlap, the most urgent is drawn. A click on the map of the front page opens the forecast office of that area, or the alerts of the state where the office is not on this site; a click on an office’s map opens the nearest forecast point.')),
  panel('Forecast pages','The forecast pages',el('p',{},'A forecast point has its forecast as tiles and in words, an hourly graph, the same hours as a table, and the last three days of its station’s reports. The graph and the table have every hour of the first day and a half of the digital forecast and every third hour to the end of the third day. Words such as dew point or PoP are in the ',pageLink('glossary','/about/glossary'),'.')),
  panel('My Rainshadow','My Rainshadow',el('p',{},'Places you save, with a rule for the alerts you want to hear of, windows of time that are checked against the forecast for you, and the notices that follow are under ',pageLink('My Rainshadow','/places'),'.')));
const aboutPage=ui=>{const a=aux(ui),points=(a.offices||[]).reduce((n,o)=>n+o.places.length,0);return sitePage(ui,'About Rainshadow',['About'],
  panel('What this is','What this is',el('p',{},'Rainshadow is an independent site that shows the weather service’s forecasts, reports, alerts and text products for '+points+' forecast points of '+(a.offices||[]).length+' forecast offices, laid out as the weather service lays out its own site, and keeps your places, watches and notices apart under My Rainshadow. It is not a government site and is not run by the weather service.'),
    el('p',{},'Every value and every text is a published record, shown as it was issued, but for the humidity, wind chill and heat index worked out from a station’s report; nothing is filled in between, and where something is not available its place says so. Times are in each place’s own zone. ',pageLink('How this site is used','/about/help'),'.')),
  panel('Sources and credits','Sources and credits',el('ul',{class:'rs-credits'},[['Forecasts, alerts, text products, station reports, offices, zones and forecast icons','National Weather Service (public domain), in part as archived by the Iowa Environmental Mesonet of Iowa State University'],['Radar mosaics','National Weather Service radars; mosaics by the Iowa Environmental Mesonet'],['Satellite pictures','NOAA GOES satellites; composites by the Iowa Environmental Mesonet'],['Hourly graph and table, graphical forecasts','National Digital Forecast Database of the National Weather Service, from NOAA’s public archive (public domain)'],['Air quality maps','National Air Quality Forecast Capability of NOAA, drawn from its public grid files (public domain)'],['River gauges','NOAA’s river forecast centers and the U.S. Geological Survey’s gauges, archived by the Iowa Environmental Mesonet (public domain)'],['The pages under Safety, Information, Education and About, the glossary and the help of the viewers, with their pictures','National Weather Service, weather.gov (public domain), as of December 30 and 31, 2026; the emblems of the agencies, pages about private persons and the files the pages link to are left out'],['Drought classes','U.S. Drought Monitor: National Drought Mitigation Center at the University of Nebraska-Lincoln, U.S. Department of Agriculture and NOAA'],['News and notices','weather.gov (public domain), as of December 27, 2026'],['Topographic maps, aerial and satellite base maps','U.S. Geological Survey, The National Map (public domain)'],
    ['State and county lines','U.S. Census Bureau (public domain)'],['Neighboring countries, highways and built-up areas','Natural Earth (public domain)'],['Radar stations','names from radar.weather.gov; positions as listed in the Python ARM Radar Toolkit (BSD license)'],['Towns','GeoNames, geonames.org (CC BY 4.0)'],['ZIP codes','U.S. Census Bureau, ZIP Code Tabulation Areas (public domain)']].map(([w,c])=>el('li',{},el('b',{},w),': '+c+'.')))));};
// The site's own search: forecast points, pages, the products held and the alerts in effect whose names have the words.
function findPage(ui,q){
  const text=(q.get('q')||'').trim();
  const has=s=>text.toLowerCase().split(/\s+/).every(w=>String(s).toLowerCase().includes(w));
  return sitePage(ui,'Search',['Search'],el('h2',{class:'rs-orange'},'Can’t Find Something?'),el('p',{},'If you haven’t already, please use the box below to search this site: its forecast points, its pages, the text products and the alerts in effect.'),searchForm(text),text?later(async()=>{
    const [places,list,hz,ix]=await Promise.all([ui.call(TOOL.search,{query:text,limit:10}),productList(ui,{}),nationalHazards(ui),siteIndex()]),pages=MENU.flatMap(([n,h,items])=>[[n,h],...(items||[]).map(([l,to])=>[l,to])]).filter(([l,to],i,all)=>to&&has(l+' '+(HUB[to]||''))&&all.findIndex(x=>x[1]===to)===i);
    for(const [to,[,title]] of ix.pages)if(has(title)&&!pages.some(x=>x[1]===to)&&pages.length<40)pages.push([title,to]);
    const products=list.filter(p=>p.is_latest&&has([p.name,p.title,p.issuer,p.type,p.station].join(' '))).slice(0,20),alerts=hz.hazards.filter(h=>has(h.event)),part=(title,items)=>items.length?panel(title,title,el('ul',{class:'rs-placelinks'},items.map(x=>el('li',{},x)))):null;
    const out=[part('Forecast points',places.places.map(p=>[go(p.name+', '+p.region,placeHref(p.id),()=>openPlace(ui,p.id)),p.match?el('small',{},'The nearest forecast point to '+p.match.text):null])),part('Pages',pages.map(([l,to])=>pageLink(l,to))),part('Alerts in effect',alerts.map(h=>pageLink(h.event,'/alerts?event='+encodeURIComponent(h.event)))),
      part('Text products',products.map(p=>pageLink(productLabel(p)+' · '+p.issuer+' · '+when(p.issued_at,zoneOfProduct(ui,p)),'/products/'+p.id)))].filter(Boolean);
    return out.length?out:el('p',{class:'rs-muted'},'Nothing here matches “'+text+'”.');
  }):null);
}
// A text product on its own page, as the weather service's product page prints one: its versions as numbers, the newest
// first, then the text as issued; /products lists them all.
const pastPage=(ui,q)=>{const page=el('div',{class:'rs-listpage rs-climate'});return part('climate',page,k=>k.climate(ui,page,q));};
const wordsPage=(cls,draw)=>{const page=el('div',{class:cls});return part('products',page,k=>draw(k,page));};
const productPage=(ui,id,q)=>wordsPage('rs-listpage rs-textproduct',(k,page)=>k.product(ui,page,{id},q));
function productsPage(ui,q){
  const o=officeOf(ui,q.get('office')),type=q.get('type')||'',pick=el('select',{'aria-label':'Issued by','data-field':'office'},el('option',{value:''},'Every office and center'),(aux(ui).offices||[]).map(x=>el('option',{value:x.id,...(x.id===o?.id?{selected:''}:{})},x.name)));
  pick.addEventListener('change',()=>openPage(ui,'/products'+query({office:pick.value,type})).catch(ui.error));
  // One type of one office is its latest product itself, as the weather service's product links open.
  if(o&&type)return wordsPage('rs-listpage rs-textproduct',(k,page)=>k.product(ui,page,{office_id:o.id,type,station:q.get('station')},q));
  if(!o)return wordsPage('rs-listpage rs-textproduct',(k,page)=>type?k.sites(ui,page,type.toUpperCase()):k.types(ui,page,q));
  return sitePage(ui,'Text Products'+(o?': '+o.name:''),['Text Products'],el('div',{class:'rs-source-line'},field('Issued by',pick)),later(async()=>{
    const list=[...await productList(ui,{...(o?{office_id:o.id}:{}),...(type?{type}:{})}),...(o&&!type?await zoneForecasts(ui,o):[])].sort((a,b)=>Date.parse(b.issued_at)-Date.parse(a.issued_at));
    return list.length?[el('p',{class:'rs-muted'},list.length+(list.length===1?' product':' products')+(o?' of '+o.name:'')+(type?' of this type':'')+', newest first; an earlier version of one is on its page.'),el('div',{class:'rs-scroll'},el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Product','Issued by','Issued'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},list.map(p=>el('tr',{'data-product-id':p.id},el('td',{},pageLink(productLabel(p),productHref(p))),el('td',{},p.issuer),el('td',{},when(p.issued_at,zoneOfProduct(ui,p))+' '+zoneName(zoneOfProduct(ui,p),p.issued_at)))))))]:el('p',{class:'rs-muted'},'None is available'+(type?' of this type':'')+(o?' for '+o.name:'')+'.');
  }));
}
// ---- pages of words and lists ----------------------------------------------------------------------------------------
// A line of words with links in it; the blocks of a page in gui/www/info/pages.js.
const wording=x=>Array.isArray(x)?x.map(y=>Array.isArray(y)?pageLink(y[0],y[1]):y):[x];
const cellOf=x=>Array.isArray(x)?pageLink(x[0],x[1]):x;
const infoBlock=b=>typeof b==='string'||Array.isArray(b)?el('p',{class:'rs-prose'},wording(b)):panel(b.title,b.title,...(b.p||[]).map(x=>el('p',{},wording(x))),b.list?el('ul',{class:'rs-bullets'},b.list.map(x=>el('li',{},wording(x)))):null,b.rows?el('table',{class:'rs-grid rs-hub'},el('tbody',{},b.rows.map(([a,c])=>el('tr',{},el('td',{},a),el('td',{},cellOf(c)))))):null,b.links?el('ul',{class:'rs-placelinks'},b.links.map(([l,to])=>el('li',{},pageLink(l,to)))):null);
const INFO={'/information/api':['Information','NWS API'],'/past/certified':['Past Weather','Certified Weather Data'],'/about/transformation':['About','NWS Transformation'],'/about/foia':['About','Freedom of Information Act'],'/education/jetstream':['Education','JetStream']};
const infoPage=path=>ui=>{const [parent,title,more]=INFO[path];return sitePage(ui,title,[parent,title],later(async()=>((await infoFile('pages'))[path]||[]).map(infoBlock)),more?.(ui));};
// The day on one page, as weather.gov's Daily Briefing: each chart or outlook has its page here.

// ---- charts and tables read from the centers' coded products --------------------------------------------------------------
// The highs, lows and fronts of a coded chart: a position is two digits of latitude and the longitude west ("44111"), or in
// the finer form both in tenths ("4441103"). A center's pressure stands before its position; a few have none, or 0000.
function codedChart(text){
  const charts=[],spot=w=>w.length===7?[+w.slice(0,3)/10,-w.slice(3)/10]:[+w.slice(0,2),-w.slice(2)];let at=null,kind=null,line=null,pressure=null;
  for(const row of text.split('\n')){
    const v=/^(?:(\d+)HR PROG )?VALID (\d\d)(\d\d)(\d\d)Z/.exec(row.trim());
    if(v){at={hours:v[1]?+v[1]:null,digits:[v[2],v[3],v[4]],highs:[],lows:[],fronts:[]};charts.push(at);kind=null;continue;}
    if(!at||/^\$\$/.test(row))continue;
    for(const w of row.trim().split(/\s+/)){
      if(/^[A-Z]+$/.test(w)){if(/^(HIGHS|LOWS)$/.test(w)){kind=w;pressure=null;line=null;}else if(/^(COLD|WARM|STNRY|OCFNT|TROF)$/.test(w)){kind=w;line={kind:w,points:[]};at.fronts.push(line);}continue;}
      if(!/^(\d{3,5}|\d{7})$/.test(w)||!kind)continue;
      if(line){if(w.length>3)line.points.push(spot(w));continue;}
      if(pressure===null&&w.length<5&&(+w===0||(+w>=850&&+w<=1075)))pressure=+w;else{(kind==='HIGHS'?at.highs:at.lows).push({pressure:pressure||null,at:spot(w)});pressure=null;}
    }
  }
  return charts.filter(c=>c.highs.length||c.lows.length||c.fronts.length);
}
// The projection of the national map (dev/pictures.cjs): a cone touching 45 degrees north, straight down at 99.5 west.
const onNation=(()=>{const R=Math.PI/180,n=Math.sin(45*R),F=Math.cos(45*R)*Math.tan(Math.PI/4+45*R/2)**n/n;return ([lat,lon])=>{const r=F/Math.tan(Math.PI/4+lat*R/2)**n,t=n*(lon+99.5)*R;return [1858.6*r*Math.sin(t)+755,1858.6*r*Math.cos(t)-1579.4];};})();
const FRONTS={COLD:['Cold front','#1f4fd8'],WARM:['Warm front','#d32020'],STNRY:['Stationary front','#1f4fd8'],OCFNT:['Occluded front','#8a2bb8'],TROF:['Trough','#b0651d']};
// A front with its marks every 44 half-pixels on the side it moves to: triangles for cold air, half circles for warm.
function frontLine(kind,points){
  const g=drawing('g',{class:'rs-front','data-front':kind}),colour=FRONTS[kind][1],pts=points.map(onNation),d='M'+pts.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L');
  g.append(drawing('path',{d,fill:'none',stroke:colour,'stroke-width':'4.5','stroke-linejoin':'round',...(kind==='TROF'?{'stroke-dasharray':'14 9'}:{})}));
  if(kind==='TROF')return g;
  let left=22,n=0;
  for(let i=1;i<pts.length;i++){
    const [x0,y0]=pts[i-1],[x1,y1]=pts[i],len=Math.hypot(x1-x0,y1-y0);if(!len)continue;
    const ux=(x1-x0)/len,uy=(y1-y0)/len;let done=0;
    while(len-done>=left){done+=left;left=44;const x=x0+ux*done,y=y0+uy*done,warm=kind==='WARM'||(kind!=='COLD'&&n%2===1),side=kind==='STNRY'&&!warm?-1:1,nx=uy*side,ny=-ux*side,a=[x-ux*11,y-uy*11],b=[x+ux*11,y+uy*11],to=v=>v.map(k=>k.toFixed(1)).join(' ');
      g.append(drawing('path',{d:warm?'M'+to(a)+'A11 11 0 0 '+(side>0?1:0)+' '+to(b)+'z':'M'+to(a)+'L'+to([x+nx*17,y+ny*17])+'L'+to(b)+'z',fill:kind==='STNRY'?warm?'#d32020':'#1f4fd8':colour}));n++;}
    left-=len-done;
  }
  return g;
}
function chartMap(chart,label){
  const {box,ready}=drawnMap('us',label,[]);box.classList.add('rs-valuemap','rs-chart');box.style.cursor='default';
  ready.then(m=>{
    const layer=drawing('svg',{viewBox:'0 0 '+m.width+' '+m.height,'aria-hidden':'true',class:'rs-fronts'});
    for(const f of chart.fronts)if(f.points.length>1)layer.append(frontLine(f.kind,f.points));
    for(const [list,letter,colour] of [[chart.highs,'H','#1f3fbf'],[chart.lows,'L','#c41818']])for(const c of list){const [x,y]=onNation(c.at);if(x<20||y<30||x>m.width-20||y>m.height-30||(y>760&&x<500))continue;
      layer.append(drawing('text',{x,y,'text-anchor':'middle',class:'rs-center',fill:colour},letter));if(c.pressure)layer.append(drawing('text',{x,y:y+26,'text-anchor':'middle',class:'rs-pressure',fill:colour},String(c.pressure)));}
    box.append(layer);box.dataset.fronts=String(layer.querySelectorAll('.rs-front').length);
  });
  return box;
}
const chartKey=()=>el('ul',{class:'rs-chartkey'},Object.entries(FRONTS).map(([k,[name]])=>{const s=drawing('svg',{viewBox:'0 0 100 40','aria-hidden':'true'}),d=k==='TROF'?'M6 24H94':'M6 24H94';s.append(drawing('path',{d,stroke:FRONTS[k][1],'stroke-width':'5',fill:'none',...(k==='TROF'?{'stroke-dasharray':'14 9'}:{})}));
  if(k!=='TROF')[28,72].forEach((x,i)=>{const warm=k==='WARM'||(k!=='COLD'&&i===1),down=k==='STNRY'&&!warm;s.append(drawing('path',{d:warm?'M'+(x-11)+' 24A11 11 0 0 1 '+(x+11)+' 24z':'M'+(x-11)+' 24L'+x+' '+(down?40:7)+'L'+(x+11)+' 24z',fill:k==='STNRY'?warm?'#d32020':'#1f4fd8':FRONTS[k][1]}));});return el('li',{},s,name);}),el('li',{},el('b',{class:'rs-key-h'},'H'),'High, in millibars'),el('li',{},el('b',{class:'rs-key-l'},'L'),'Low, in millibars'));
// The instant a chart is valid: month, day and hour on an analysis, day, hour and minute on a forecast.
function chartTime(chart,issued){const [a,b,c]=chart.digits.map(Number),t=new Date(issued);if(chart.hours===null)return new Date(Date.UTC(t.getUTCFullYear()+(a===1&&t.getUTCMonth()===11?1:0),a-1,b,c)).toISOString();return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+(a<t.getUTCDate()?1:0),a,b,c)).toISOString();}
// The charts held of a coded product: the newest of each hour ahead, in the order of the times they are valid for.
async function chartsOf(ui,type){
  const out=new Map();
  for(const p of await productList(ui,{type,with_text:true}))for(const chart of codedChart(p.text))if(!out.has(chart.hours)||Date.parse(p.issued_at)>Date.parse(out.get(chart.hours).p.issued_at))out.set(chart.hours,{p,chart,valid:chartTime(chart,p.issued_at)});
  return [...out.values()].sort((a,b)=>Date.parse(a.valid)-Date.parse(b.valid));
}
function chartPage(ui,q,path,type,title,trail,about,none){
  return sitePage(ui,title,trail,later(async()=>{
    const charts=await chartsOf(ui,type),want=Number(q.get('hours'))||0,one=[...charts].sort((a,b)=>Math.abs(a.chart.hours-want)-Math.abs(b.chart.hours-want))[0],p=one?one.p:await latestProduct(ui,{type});if(!p)return el('p',{class:'rs-muted'},none);
    const sent=panel('As coded','The chart as the center sends it',el('p',{class:'rs-muted'},p.issuer+' · issued '+when(p.issued_at,accountZone(ui))+' · ',pageLink('Open the product','/products/'+p.id)),printed(p));
    if(!one)return [el('p',{},'The newest message has no positions to draw.'),sent];
    const {chart,valid}=one,tz=accountZone(ui),name=c=>when(c.valid,tz)+' '+zoneName(tz,c.valid);
    return [q.get('hours')&&String(chart.hours)!==q.get('hours')?el('p',{class:'rs-muted'},'No chart for '+q.get('hours')+' hours ahead is held; this is the nearest one that is.'):null,charts.length>1?el('p',{class:'rs-daychoice'},charts.flatMap((c,i)=>[i?' | ':'',c===one?el('b',{'aria-current':'true'},name(c)):pageLink(name(c),path+query({hours:c.chart.hours}))])):null,el('h2',{class:'rs-titlebar'},'Valid '+name(one)+' ('+stamp(valid)+')'),chartMap(chart,title+': '+[...chart.highs.map(h=>'high '+(h.pressure||'')),...chart.lows.map(l=>'low '+(l.pressure||''))].map(t=>t.trim()).join(', ')),chartKey(),el('p',{class:'rs-prose'},about),sent];
  }));
}
const surfacePage=(ui,q)=>chartPage(ui,q,'/current/surface','CODSUS','Surface Analysis',['Current','Surface Analysis'],'The highs, lows, fronts and troughs of the Weather Prediction Center’s analysis, at the positions it codes, to the nearest degree or tenth of a degree. A front moves to the side its marks point to.','No surface analysis is available.');
const forecastChartPage=(ui,q)=>chartPage(ui,q,'/forecast/chart','CODSRP','National Forecast Chart',['Forecast','National Forecast Chart'],'Where the Weather Prediction Center expects the highs, lows and fronts, at the positions it codes, to the nearest degree. The center also shades the areas of rain, snow and storms on its own chart, which it draws as a picture; the discussion under News describes them.','No forecast chart is available.');
// A balloon sounding's mandatory levels (the TTAA part): for each a height, the temperature with the dew point below it by a
// depression, and the wind. A temperature with an odd last digit is below zero. Above the highest level with a wind the
// wind's group is left out: it was given when the group after it begins the next level or a new part.
function sounding(text){
  const all=text.replace(/=/g,' ').split(/\s+/),t=all.slice(all.indexOf('TTAA')+1),levels=[],LEVELS=[['00',1000],['92',925],['85',850],['70',700],['50',500],['40',400],['30',300],['25',250],['20',200],['15',150],['10',100]];
  const height=(p,h)=>{if(!/^\d{3}$/.test(h))return null;const n=+h;return p===1000?(n>500?500-n:n):p===925?n:p===850?1000+n:p===700?(n<500?3000:2000)+n:p===500||p===400?n*10:p===300||p===250?n*10+(n<500?10000:0):n*10+10000;};
  const ends=g=>!g||/^(88|77|66)(\d{3})$/.test(g)||/^(31313|51515|TTBB|NNNN|\$\$)$/.test(g);
  for(let i=2,next=0;i+1<t.length;){
    const surface=!levels.length&&t[i].startsWith('99'),k=surface?-1:LEVELS.findIndex(([code],n)=>n>=next&&t[i].startsWith(code));if(!surface&&k<0)break;
    const after=g=>ends(g)||(LEVELS[k+1]&&g.startsWith(LEVELS[k+1][0])),given=!ends(t[i+2])&&(after(t[i+3])||!after(t[i+2])),rest=t[i].slice(2);
    const m=/^(\d{3})(\d\d|\/\/)$/.exec(t[i+1]),w=given?/^([0-3]\d\d)(\d\d)$/.exec(t[i+2]):null,temp=m?(+m[1])/10*(+m[1]%2?-1:1):null,depression=m&&m[2]!=='//'?(+m[2]<=50?+m[2]/10:+m[2]-50):null;
    const p=surface?(+rest<100?1000+ +rest:+rest):LEVELS[k][1];
    if(m||w)levels.push({pressure:p,surface,height:surface?null:height(p,rest),temp,dewpoint:temp!==null&&depression!==null?temp-depression:null,direction:w?Math.floor(+w[1]/5)*5:null,speed:w?+w[2]+100*(+w[1]%5):null});
    i+=given?3:2;next=k+1;
  }
  return {day:+t[0].slice(0,2)-50,hour:+t[0].slice(2,4),station:t[1],levels};
}
const BALLOONS={OAK:'Oakland, California',UIL:'Quillayute, Washington',FWD:'Fort Worth, Texas',OKX:'Upton, New York',IAD:'Sterling, Virginia',MFL:'Miami, Florida'};
function upperAirPage(ui,q){
  return sitePage(ui,'Upper Air',['Current','Upper Air'],later(async()=>{
    const list=(await productList(ui,{type:'MAN',with_text:true})).filter(p=>p.is_latest),full=list.filter(x=>sounding(x.text).levels.length),p=list.find(x=>x.station===q.get('station'))||full.find(x=>x.office_id===q.get('office'))||full.find(x=>(aux(ui).saved||[]).some(y=>y.office_id===x.office_id))||full[0]||list[0];
    if(!p)return el('p',{class:'rs-muted'},'No sounding is available.');
    const name=x=>BALLOONS[x.station]||'Station '+x.station,pick=el('select',{'aria-label':'Balloon station','data-field':'station'},list.map(x=>el('option',{value:x.station,...(x===p?{selected:''}:{})},name(x)))),r=sounding(p.text);pick.addEventListener('change',()=>openPage(ui,'/current/upper-air?station='+pick.value).catch(ui.error));
    return [el('p',{class:'rs-prose'},'Balloons carry instruments up to about 100,000 feet, as a rule twice a day from each station. These are the levels that every station reports.'),el('div',{class:'rs-source-line'},field('Balloon station',pick)),el('h2',{class:'rs-titlebar'},name(p)+', '+String(r.hour).padStart(2,'0')+' UTC on the '+r.day+(['th','st','nd','rd'][r.day%10>3||Math.floor(r.day/10)===1?0:r.day%10])),
      !r.levels.length?el('p',{},'This report has no levels; it is printed below as it was sent.'):el('table',{class:'rs-grid rs-sounding'},el('thead',{},el('tr',{},['Pressure (mb)','Height (ft)','Temperature (°C)','Dew point (°C)','Wind (knots)'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},r.levels.map(l=>el('tr',{},el('td',{},l.pressure+(l.surface?' (surface)':'')),el('td',{},l.height===null?'—':Math.round(l.height/.3048).toLocaleString('en-US')),el('td',{},num(l.temp)),el('td',{},num(l.dewpoint)),el('td',{},l.speed===null?'—':l.speed?compassOf(l.direction)+' '+l.speed:'Calm'))))),
      panel('As coded','The report as sent',el('p',{class:'rs-muted'},p.issuer+' · ',pageLink('Open the product','/products/'+p.id)),printed(p))];
  }));
}
const compassOf=deg=>['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(deg/22.5)%16];
// The ultraviolet index by city, read from the forecast's own table.
const UV=[[11,'Extreme'],[8,'Very high'],[6,'High'],[3,'Moderate'],[0,'Low']];
const uvPage=ui=>sitePage(ui,'Ultraviolet Index',['Forecast','UV Index'],later(async()=>{
  const p=await latestProduct(ui,{type:'UVICAC'});if(!p)return el('p',{class:'rs-muted'},'No UV forecast is available.');
  const body=p.text.slice(p.text.indexOf('CITY ')),rows=[...body.matchAll(/([A-Z][A-Z .'\/-]*?)\s{2,}([A-Z]{2})\s+(\d+)(?=\s|$)/g)].map(m=>[titled(m[1]),m[2],+m[3]]).filter(r=>r[0]!=='City').sort((a,b)=>b[2]-a[2]||(a[0]<b[0]?-1:1)),valid=/VALID ([A-Z]{3} \d+ \d{4})/.exec(p.text)?.[1];
  return [el('p',{class:'rs-prose'},'The strength of the sun’s ultraviolet rays at noon'+(valid?' on '+titled(valid):'')+', from 0 upward, for '+rows.length+' cities. From 3 on, seek shade around noon and wear a hat, a shirt and sunscreen; from 8 on, unprotected skin burns quickly.'),
    el('table',{class:'rs-grid rs-uv'},el('thead',{},el('tr',{},['City','State','UV index','Exposure'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},rows.map(([city,state,i])=>{const level=UV.find(([from])=>i>=from)[1];return el('tr',{'data-uv':level.toLowerCase().replace(' ','-')},el('td',{},city),el('td',{},state),el('td',{},String(i)),el('td',{},level));}))),
    panel('As issued','The forecast as issued',el('p',{class:'rs-muted'},p.issuer+' · issued '+when(p.issued_at,accountZone(ui))+' · ',pageLink('Open the product','/products/'+p.id)),printed(p))];
}));
const titled=t=>t.toLowerCase().replace(/(^|[\s.\/-])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
const tsunamiPage=ui=>sitePage(ui,'Tsunamis',['Forecast','Tsunamis'],hazardsLike(ui,'Tsunami warnings, advisories and watches in effect',/Tsunami/,'No tsunami warning, advisory or watch is in effect.'),el('p',{class:'rs-prose'},'The National Tsunami Warning Center watches the coasts of the mainland, Alaska and Canada around the clock. Once a month it sends a test, which says so in its first line. ',pageLink('What to do in a tsunami','/safety'),'.'),productSection(ui,{type:'TSUWCA'},'Newest message for the West Coast and Alaska','No message is available.'));
const rainfallPage=ui=>sitePage(ui,'Excessive Rainfall',['Forecast','Excessive Rainfall'],hazardsLike(ui,'Flood watches, warnings and advisories in effect',/Flood/,'None is in effect.'),productSection(ui,{type:'QPFERD'},'Excessive rainfall discussion','No discussion is available.'),el('p',{class:'rs-muted'},'A risk is the chance that the rain exceeds what the ground can take within 25 miles of a point: marginal from 5 percent, slight from 15, moderate from 40, high from 70.'));
const winterPage=ui=>sitePage(ui,'Winter Weather',['Forecast','Winter Weather'],hazardsLike(ui,'Winter hazards in effect',/Winter|Blizzard|Ice Storm|Snow|Freez|Frost|Cold|Wind Chill/,'None is in effect.'),productSection(ui,{type:'QPFHSD'},'Heavy snow and icing discussion','No discussion now: the Weather Prediction Center writes it from the middle of September to the middle of May.'));
// The class of the U.S. Drought Monitor at every forecast point.
const DROUGHT={D0:'Abnormally dry',D1:'Moderate drought',D2:'Severe drought',D3:'Extreme drought',D4:'Exceptional drought'};
const droughtPage=ui=>sitePage(ui,'Drought',['Forecast','Drought'],later(async()=>{
  const reads=await Promise.all((aux(ui).offices||[]).map(o=>officeNow(ui,o.id))),points=reads.flatMap(r=>r.points.map(x=>({...x,office:r.office}))).filter(x=>x.place.drought);
  if(!points.length)return el('p',{class:'rs-muted'},'No drought class is available.');
  const map=nationMap(ui,points,new Map(points.map(x=>[x.place.id,x.place.drought.class||'None'])),'Drought');map.classList.add('rs-bigmap','rs-droughtmap');
  return [el('h2',{class:'rs-titlebar'},'U.S. Drought Monitor, '+dayOf(points[0].place.drought.valid_on)),map,el('ul',{class:'rs-droughtkey'},Object.entries(DROUGHT).map(([k,t])=>el('li',{},el('span',{class:'rs-drought','data-drought':k},k),' '+t))),
    el('p',{class:'rs-prose'},'The class at each forecast point on the newest weekly map. The map is drawn every week from rain, soil, rivers and reports by the National Drought Mitigation Center, the Department of Agriculture and NOAA; it comes out on Thursdays for the Tuesday before.'),
    el('table',{class:'rs-grid rs-droughttable'},el('thead',{},el('tr',{},['Forecast point','Forecast office','Drought'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},points.map(x=>el('tr',{'data-place-id':x.place.id},el('td',{},go(x.place.name,placeHref(x.place.id),()=>openPlace(ui,x.place.id))),el('td',{},pageLink(x.office.name,'/'+x.office.id.toLowerCase())),el('td',{},x.place.drought.class?[el('span',{class:'rs-drought','data-drought':x.place.drought.class},x.place.drought.class),' '+DROUGHT[x.place.drought.class]]:'None'))))),
    panel('Drought information statements','Drought information statements of the offices',later(async()=>productLinks(ui,(await productList(ui,{type:'DGT'})).filter(p=>p.is_latest),'No office has issued one in the last days.')))];
}));
const marineReportsPage=ui=>sitePage(ui,'Marine and Buoy Reports',['Current','Marine and Buoy Reports'],el('p',{class:'rs-prose'},'Wind, temperature, pressure and waves at the buoys, and water temperatures, as the forecast offices collect them for their coasts.'),productPile(ui,['OMR'],null,'No report is available.'),el('p',{class:'rs-muted'},'The forecasts for the same waters are under ',pageLink('Marine Forecasts','/forecast/marine'),'.'));
// Rain and snow at the climate stations, read from the daily reports, and the offices' lists of cooperative stations.
const precipitationPage=ui=>sitePage(ui,'Observed Precipitation and Snow',['Current','Observed Precipitation and Snow'],later(async()=>{
  const list=(await productList(ui,{type:'CLI',with_text:true})).filter(p=>p.is_latest).sort((a,b)=>a.station<b.station?-1:1);if(!list.length)return el('p',{class:'rs-muted'},'No climate report is available.');
  const part=(text,head)=>{const i=text.search(new RegExp('^'+head,'m'));return i<0?'':text.slice(i,i+900).split(/\n\s*\n/)[0];},read=(text,row)=>{const v=new RegExp('^\\s*'+row+'\\s+(MM|T|[\\d.]+)','m').exec(text)?.[1];return v===undefined||v==='MM'?'—':v==='T'?'Trace':v;};
  return el('div',{class:'rs-scroll'},el('table',{class:'rs-grid rs-raintable'},el('thead',{},el('tr',{},['Station','Report','Precipitation (in)','Month to date','Since January 1','Snowfall (in)','Snow on the ground (in)'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},list.map(p=>{const rain=part(p.text,'PRECIPITATION \\(IN\\)'),snow=part(p.text,'SNOWFALL \\(IN\\)');
    return el('tr',{},el('td',{},pageLink(p.station+', '+(officeOf(ui,p.office_id)?.name||p.issuer),'/past?station='+p.station)),el('td',{},/^\s*YESTERDAY/m.test(rain)?'Yesterday':'Today'),el('td',{},read(rain,'(?:TODAY|YESTERDAY)')),el('td',{},read(rain,'MONTH TO DATE')),el('td',{},read(rain,'SINCE JAN 1')),el('td',{},read(snow,'(?:TODAY|YESTERDAY)')),el('td',{},read(snow,'SNOW DEPTH')));}))));
}),el('p',{class:'rs-muted'},'From the newest daily climate report of each station; a dash means that the station does not report it.'),productPile(ui,['HYD'],null,'No list of cooperative stations is available.'));
const PAGES={...Object.fromEntries(Object.keys(INFO).map(k=>[k,infoPage(k)])),'/current/surface':surfacePage,'/current/upper-air':upperAirPage,'/current/marine':marineReportsPage,'/current/precipitation':precipitationPage,
  '/forecast/chart':forecastChartPage,'/forecast/rainfall':rainfallPage,'/forecast/winter':winterPage,'/forecast/uv':uvPage,'/forecast/tsunami':tsunamiPage,'/forecast/drought':droughtPage,'/forecast':forecastHub,'/forecast/graphical':(ui,q)=>{const page=el('div',{class:'rs-listpage rs-graphicalpage'});return part('graphical',page,show=>show(ui,q,page));},'/forecast/aviation':aviationPage,'/forecast/marine':marinePage,'/forecast/rivers':riversPage,'/forecast/hurricanes':hurricanePage,'/forecast/severe':severePage,'/forecast/fire':firePage,'/forecast/sun':sunPage,'/forecast/long-range':longRangePage,'/forecast/climate':climatePage,'/forecast/space':spacePage,
  '/radar':(ui,q)=>{const page=el('div',{class:'rs-radarpage'},el('p',{class:'rs-muted'},'Loading…'));return part('radar',page,show=>show(ui,q,page));},'/satellite':(ui,q,u)=>q.get('office')?skyPage(ui,q,'satellite'):copiedPage(ui,u),'/current':currentPage,'/air':(ui,q)=>{const page=el('div',{class:'rs-airpage'});return part('air',page,show=>show(ui,q,page));},'/past':pastPage,'/wrh/climate':pastPage,'/wrh/LocalWeather':(ui,q)=>{const page=el('div',{class:'rs-listpage rs-localweather'});return part('climate',page,k=>k.localWeather(ui,page,q));},'/information/models':modelsPage,'/about/rainshadow':aboutPage,'/about/glossary':(ui,q)=>wordsPage('rs-listpage rs-glossarypage',(k,page)=>k.glossary(ui,page,q)),'/wrh/TextProduct':(ui,q)=>wordsPage('rs-listpage rs-tpviewer',(k,page)=>k.viewer(ui,page,q)),'/about/help':helpPage,'/about/disclaimer':notePage('disclaimer'),'/about/quality':notePage('quality'),'/about/privacy':notePage('privacy'),'/offices':officesPage,'/find':findPage,'/products':productsPage};
function otherPage(ui){
  const u=new URL(state.page||'/',location.origin),path=u.pathname,office=/^\/[a-z]{3}$/i.test(path)?officeOf(ui,path.slice(1)):null;
  if(office)return officePage(ui,office);
  if(path.startsWith('/products/'))return productPage(ui,decodeURIComponent(path.slice(10)),u.searchParams);
  if(path.startsWith('/gauges/'))return gaugePage(ui,decodeURIComponent(path.slice(8)));
  if(path==='/my/alerts')return myAlertsPage(ui);
  if(path.startsWith('/my/alerts/'))return myAlertPage(ui,decodeURIComponent(path.slice(11)));
  if(path.startsWith('/my/'))return myPlacePage(ui,decodeURIComponent(path.slice(4)),u.searchParams);
  if(path.startsWith('/places/'))return sitePage(ui,'No such forecast point',['Not found'],el('p',{},'There is no forecast point at this address. Type a city and state or a ZIP code to find the nearest one.'),findBox(ui),el('p',{},pageLink('The forecast offices and their points','/offices')));
  if(path==='/not-available/site')return siteAbsent(ui,u.searchParams.get('address')||'',u.searchParams.get('kind')||'');
  if(path.startsWith('/not-available/'))return absentPage(ui,decodeURIComponent(path.slice(15)));
  return PAGES[path]?PAGES[path](ui,u.searchParams,u):copiedPage(ui,u);
}

// ---- the account's watches and notices ------------------------------------------------------------------------------
function watchList(ui){
  const a=aux(ui),all=a.watches||[];
  const filter=select('state',[['','Open and ended'],['open','Open'],['closed','Ended or cancelled']],state.watchFilter);filter.setAttribute('aria-label','Watches shown');
  filter.addEventListener('change',()=>{state.watchFilter=filter.value;state.closedShown=10;ui.navigate('watches').catch(ui.error);});
  const items=all.filter(w=>!state.watchFilter||(state.watchFilter==='open')===openWatch(w));
  setCount(items.length);
  const page=el('div',{class:'rs-listpage rs-watches-page'});
  page.append(myNav('/watches'),el('div',{class:'rs-intro'},el('h2',{},'My watches'),el('p',{},'A watch checks a saved place and a time window against the forecast and alerts, and writes a notice when its result changes.'),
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
  page.append(myNav('/notices'),el('div',{class:'rs-intro'},el('h2',{},'My notices'),el('p',{},'What Rainshadow told you: an alert that matched a saved place, or a watch whose result changed.'),el('div',{class:'rs-toolbar'},kind,st)));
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
  const table=el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Source','Issuances','Latest'].map(h=>el('th',{scope:'col'},h)))),
    el('tbody',{},sources.map(s=>el('tr',{'data-source-id':s.id},el('td',{},el('strong',{},s.name),s.is_default?[' ',chip('Your default','good')]:null),el('td',{},String(s.issuance_count)),
      el('td',{},s.latest_issued_at?when(s.latest_issued_at,tz):'—')))));
  return el('div',{class:'rs-scroll'},table);
}

// ---- record pages --------------------------------------------------------------------------------------------
function emptyView(ui){
  if(ui.section==='home'||ui.section==='page'||opening)return el('div');
  if(ui.section==='alerts')return alertDetail(ui);
  if(ui.section==='watches')return el('div',{class:'rs-page'},myNav('/watches'),watchDetail(ui));
  if(ui.section==='notices')return el('div',{class:'rs-page'},myNav('/notices'),noticeDetail(ui));
  if(ui.section==='settings')return el('div',{class:'rs-page rs-settings-page'},myNav('/settings'),settingsView(ui),panel('Sources','Forecast sources',sourceList(ui)));
  return empty('No saved places','Save a place to see its forecast, alerts and watches.',ui.has(TOOL.save)&&ui.has(TOOL.search)?button('Add place',()=>addPlace(ui).catch(ui.error),true):null);
}

// ---- a place: its point forecast, the hourly weather graph, the tabular forecast and the air-quality forecast ----
// Laid out as the weather service lays out a point forecast: hazards first, conditions now, the days as tiles, the
// detailed forecast in rows, and a side column with the map, about this forecast and the other forecasts.
function placeView(place,ui){
  const m=mode.get(place.id)||'forecast';
  // The list of places is a page of its own: the record behind it is drawn only when it is opened.
  if(view!=='detail')return el('div',{class:'rs-page rs-unopened','data-place-id':place.id});
  section='places';syncRoute();footOffice(officeOf(ui,place.office_id));
  if(m==='graph'||m==='table'){const page=el('article',{class:'rs-page rs-hourly','data-place-id':place.id,'data-mode':m});return part('hours',page,h=>h.page(ui,place,page,m));}
  if(m==='history')return historyView(place,ui);
  if(['text','print','kml','xml'].includes(m)){const page=el('article',{class:'rs-page rs-hourly rs-forecastform','data-place-id':place.id,'data-mode':m});return part('forecasts',page,show=>show(ui,place,page,m));}
  if(m==='hazards'){const page=el('article',{class:'rs-page rs-textproduct','data-place-id':place.id,'data-mode':m});return part('products',page,k=>k.hazards(ui,page,place,new URLSearchParams(state.more||'').get('alert')));}
  return forecastView(place,ui,m==='zone');
}
const panel=(label,title,...body)=>el('section',{class:'rs-panel','aria-label':label},el('h3',{class:'rs-panel-head'},...(Array.isArray(title)?title:[title])),el('div',{class:'rs-body'},...body));
function placeActions(ui,saved,place){
  const actions=el('div',{class:'rs-toolbar'});
  if(ui.has(TOOL.create))actions.append(button('New watch here',()=>watchDialog(ui,{placeId:place.id}).catch(ui.error)));
  if(ui.has(TOOL.update)){
    actions.append(button('Edit place',()=>editPlace(ui,saved).catch(ui.error)));
    actions.append(button(saved.alert_rule?.paused?'Resume alerts':'Pause alerts',e=>togglePause(ui,saved,e.currentTarget)));
  }
  if(ui.has(TOOL.remove))actions.append(button('Remove place',()=>removePlace(ui,saved).catch(ui.error)));
  return actions;
}
function forecastView(place,ui,zoneOnly=false){
  const a=aux(ui),tz=place.timezone,name=place.name,office=officeOf(ui,place.office_id),oq=office?'?office='+office.id:'';
  const page=el('article',{class:'rs-page rs-place','data-place-id':place.id,...(zoneOnly?{'data-mode':'zone'}:{})});
  // What stands beside the forecast (the headline, the small pictures) is read after the forecast itself.
  let first;const forecastIn=new Promise(r=>{first=r;});
  page.append(el('div',{class:'rs-toprow rs-pointtop'},el('div',{class:'rs-pointfind'},findBox(ui,true),el('div',{class:'rs-localoffice'},el('p',{},'Your local forecast office is'),el('h2',{},office?pageLink(office.name,'/'+office.id.toLowerCase()):place.office||'not named'),
    state.found?.id===place.id?el('p',{class:'rs-found'},'Showing '+name+', the nearest forecast point to '+state.found.text+(state.found.miles>=1?', '+state.found.miles+(state.found.miles===1?' mile':' miles')+' away':'')+'.'):null)),newsBox(ui,forecastIn)));
  const hazards=el('div',{class:'rs-hazardslot'}),loading=()=>el('p',{class:'rs-muted'},'Loading…');
  const nowBody=el('div',{class:'rs-body'},loading()),dailyBody=el('div',{class:'rs-body rs-dailybody'},loading()),detailBody=el('div',{class:'rs-body'},loading()),about=el('div',{},loading());
  const st=place.station;
  page.append(hazards,
    el('section',{class:'rs-panel rs-nowpanel','aria-label':'Current conditions'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Current conditions at'),st?st.name+' ('+st.id+')':name,
      st?.lat!=null?el('small',{class:'rs-stationpos'},el('b',{},'Lat: '),num(Math.abs(st.lat),5)+'°'+(st.lat<0?'S':'N')+' ',el('b',{},'Lon: '),num(Math.abs(st.lon),5)+'°'+(st.lon<0?'W':'E')+' ',el('b',{},'Elev: '),num(st.elevation_m*3.28084,0)+'ft.'):null),nowBody),
    zoneOnly?null:el('section',{class:'rs-panel','aria-label':'Daily forecast'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Extended Forecast for'),name),dailyBody));
  // The other forecasts and pages of the point, as the weather service lists them; what is not held keeps its line and says why.
  const discussion=()=>office?.product_types.some(t=>t.type==='AFD')?pageLink('Forecast Discussion','/products?office='+office.id+'&type=AFD'):absentLink('discussion');
  const zoneLink=zoneOnly?el('p',{class:'rs-zonelink'},el('span',{},'Zone Area Forecast for ',zoneTitle(place))):el('p',{class:'rs-zonelink'},modeLink(ui,place,'zone',['Zone Area Forecast for ',zoneTitle(place)])),column=(...links)=>el('ul',{},links.map(l=>el('li',{},l)));
  const more=panel('Additional forecasts and information','Additional Forecasts and Information',zoneLink,el('div',{class:'rs-linkblocks'},
    column(discussion(),modeLink(ui,place,'print','Printable Forecast'),modeLink(ui,place,'text','Text Only Forecast')),
    zoneOnly?column(modeLink(ui,place,'table','Tabular Forecast'),modeLink(ui,place,'graph','Hourly Weather Forecast')):column(modeLink(ui,place,'graph','Hourly Weather Forecast'),modeLink(ui,place,'table','Tabular Forecast')),
    zoneOnly?column():column(pageLink('Air Quality Forecasts','/air'),unitsLink(ui,place),absentLink('table-interface','Forecast Weather Table Interface')),
    column(pageLink('River Stage Summary','/forecast/rivers'+oq)),column(pageLink('24 Hour Precipitation Summary','/current/precipitation')),column(pageLink('NWS Office Map',office?'/'+office.id.toLowerCase():'/offices'))));
  const thumb=(label,href,read)=>{const l=pageLink(null,href,{class:'rs-thumb'});l.append(el('span',{class:'rs-thumbpic'},later(async()=>{await forecastIn;return read();},{class:'rs-thumbmap'})),el('span',{},label));return l;};
  const group=(title,...kids)=>el('div',{class:'rs-resgroup'},el('h4',{},title),...kids);
  // The graph's first three panels as a small picture, as the weather service's page shows them, a link to the graph.
  const smallGraph=modeLink(ui,place,'graph','');smallGraph.classList.add('rs-smallgraph');smallGraph.setAttribute('aria-label','Hourly Weather Forecast Graph');
  smallGraph.append(later(async()=>{await forecastIn;const r=await hoursOf(ui,place,a.now?{end:new Date(Math.floor(Date.parse(a.now)/3600000)*3600000+48*3600000).toISOString(),limit:48}:{limit:48});
    if(!r.rows.length)return el('span',{class:'rs-muted'},'No hourly forecast is available for this place.');const g=(await kit('hours')).draw(ui,r,tz,{small:true});requestAnimationFrame(()=>g.draw());return g.canvas;}));
  const resources=panel('Additional resources','Additional Resources',
    office?group('Radar & Satellite Image',el('div',{class:'rs-resources'},thumb('Radar image','/radar'+oq,()=>skyPicture(ui,'radar',office)),thumb('Satellite image','/satellite'+oq,()=>skyPicture(ui,'satellite',office)))):null,
    group('Hourly Weather Forecast',smallGraph),
    office?group('National Digital Forecast Database',el('div',{class:'rs-resources'},thumb('High Temperature','/forecast/graphical'+oq+'&show=high',()=>forecastPicture(ui,'high',office)),thumb('Chance of Precipitation','/forecast/graphical'+oq+'&show=pop',()=>forecastPicture(ui,'pop',office)))):null);
  page.append(el('div',{class:'rs-cols'},
    el('div',{class:'rs-col'},el('section',{class:'rs-panel','aria-label':'Detailed forecast'},el('h3',{class:'rs-panel-head'},...(zoneOnly?[el('span',{class:'rs-kicker'},'Detailed forecast for'),zoneTitle(place)]:['Detailed Forecast'])),detailBody),more),
    el('div',{class:'rs-col'},el('section',{class:'rs-panel rs-mappanel','aria-label':'Map'},placeMap(place,ui)),panel('About this forecast','ABOUT THIS FORECAST',about),resources)));
  (async()=>{
    const [cond,days]=await Promise.all([ui.call(TOOL.conditions,{id:place.id,...unitArg()}),ui.call(TOOL.daily,{id:place.id,source_id:officeSource(ui),...unitArg()})]);
    if(!page.isConnected)return;
    // Those in effect first, then those announced.
    const alerts=openAlerts(ui).filter(x=>x.place_ids.includes(place.id)).map(x=>({...x,timezone:x.timezone||tz})).sort((x,y)=>(x.status==='upcoming')-(y.status==='upcoming')),used=days.issuance;
    hazards.replaceChildren(...(alerts.length?[hazardPanel(ui,place,alerts,tz)]:[]));page.dataset.issuanceId=used?used.id:'';
    nowBody.replaceChildren(nowCard(cond,place,[office?pageLink('Local Forecast Office','/'+office.id.toLowerCase()):null,office?pageLink('More Local Wx','/wrh/LocalWeather?zone='+(place.zone_ids||[]).find(z=>/^[A-Z]{2}Z\d/.test(z))):null,modeLink(ui,place,'history','3 Day History'),modeLink(ui,place,'graph','Hourly Weather Forecast')].filter(Boolean)));
    dailyBody.replaceChildren(dayCards(days,alerts.length?hazardTile(ui,place,alerts,tz):null,alerts,tz));
    detailBody.replaceChildren(detailedRows(days));first();
    about.replaceChildren(aboutForecast(ui,place,used,tz,discussion()));
    loaded(page);
  })().catch(e=>{first();ui.error(e);});
  return page;
}
// "About this Forecast": the point, when its forecast was last updated, the span it is valid for, the office's discussion and
// the same forecast as files for other programs.
const GLOSS=(word,label)=>[pageLink(label,'/about/glossary?word='+encodeURIComponent(word)),':'];
const badge=(ui,place,kind)=>modeLink(ui,place,kind.toLowerCase(),kind,{class:'rs-badge rs-badge-'+kind.toLowerCase(),'aria-label':'Get as '+kind});
const aboutForecast=(ui,place,used,tz,discussion=null)=>el('dl',{class:'rs-aboutrows'},[['Point Forecast:',el('span',{},place.name+(/, /.test(place.region)?' '+place.region.split(', ').pop():''),place.lat!=null?el('br'):null,place.lat!=null?num(Math.abs(place.lat),2)+'°N '+num(Math.abs(place.lon),2)+'°W'+(place.elevation_ft!=null?' (Elev. '+place.elevation_ft+' ft)':''):null)],
  [GLOSS('Last update','Last Update'),used?el('span',{'data-issuance':'','data-issuance-id':used.id},updateTime(used.issued_at,tz)):'—'],
  [GLOSS('forecast valid for','Forecast Valid'),used?.first_hour?validTime(used.first_hour,tz)+'-'+validTime(used.last_hour,tz):used?.first_date?dayOf(used.first_date)+' – '+dayOf(used.last_date):'—'],
  discussion?['',discussion]:null,ui?['',el('span',{class:'rs-badges'},badge(ui,place,'KML'),badge(ui,place,'XML'))]:null].filter(Boolean).flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v)]));
// The name of a point's forecast zone ("San Francisco Bay Shoreline, CA"), once the list of zones is in.
const zoneTitle=place=>{const z=(place.zone_ids||[]).find(x=>/Z\d/.test(x)),n=el('span',{'data-zone':z||null},place.region);if(z)mapFile('names').then(names=>{if(names[z])n.textContent=names[z]+', '+z.slice(0,2);}).catch(()=>{});return n;};
// The page in the other system of units, as the weather service's own link does it.
function unitsLink(ui,place){
  const to=unitsNow(ui)==='metric'?'us':'metric',m=mode.get(place.id)||'forecast';
  return go(to==='metric'?'International System of Units':'English Units',placeHref(place.id,m)+'?unit='+(to==='metric'?1:0),()=>{state.unit=to;return openPlace(ui,place.id,m);},{'data-units':to});
}
// The hours of a place for the graph and the table: the digital forecast database's, every hour of the first day and a half
// and every third after it; where it has none, the forecast office's matrices. The two pages of the hours go on past the
// database's last hour with the matrices, which reach the seventh day: those hours are marked, and the page says whose they are.
async function hoursOf(ui,place,args,{onward=false}={}){
  const grid=gridSource(ui),office=officeSource(ui),read=source_id=>ui.call(TOOL.hourly,{id:place.id,source_id,...args,...unitArg()}),r=await read(grid);
  if(grid===office||(r.issuance&&!onward))return r;
  const o=await read(office);if(!r.issuance)return o;
  const end=Date.parse(r.issuance.last_hour);if(!o.issuance||Date.parse(o.issuance.last_hour)<=end)return r;
  const rest=o.rows.filter(h=>Date.parse(h.start)>end).map(h=>({...h,onward:true}));
  if(!r.rows.length&&rest.length)return {...o,rows:rest};
  return {...r,rows:[...r.rows,...rest],issuance:{...r.issuance,last_hour:o.issuance.last_hour},grid_until:rest.length?r.issuance.last_hour:null};
}

const pointLine=(place,right=null)=>el('div',{class:'rs-pointline'},el('span',{},el('strong',{},'Point Forecast: '),place.name+', '+place.region,place.lat!=null?el('br'):null,place.lat!=null?num(Math.abs(place.lat),2)+'N '+num(Math.abs(place.lon),2)+'W'+(place.elevation_ft!=null?' (Elev. '+place.elevation_ft+' ft)':''):null),right);
// The links to a point's pages, on the page of one of its alerts.
const otherForecasts=(ui,place)=>panel('Additional forecasts and information','Additional Forecasts and Information',el('div',{class:'rs-links rs-links-cols'},[['forecast','7-Day Forecast for '+place.name],['graph','Hourly Weather Forecast'],['table','Tabular Forecast'],['history','3 Day History'],['zone','Zone Area Forecast']].map(([m,label])=>modeLink(ui,place,m,label)),pageLink('Air Quality Forecasts','/air')));
// A tile's caption in the weather service's short form ("Chance Rain", "Mostly Sunny then Slight Chance Showers"): the sky
// or the weather that the period's opening sentences name, in their order, with the chance they give it.
const SKYPHRASE='mostly sunny|partly sunny|mostly clear|partly clear|partly cloudy|mostly cloudy|increasing clouds|decreasing clouds|sunny|clear|cloudy|overcast|clearing',
  WXPHRASE='freezing rain|freezing drizzle|rain and snow showers|snow and rain showers|rain and snow|snow and rain|rain or snow|snow or rain|rain showers|snow showers|showers and thunderstorms|thunderstorms and showers|thunderstorms|showers|blowing snow|flurries|wintry mix|rain|snow|drizzle|sleet|dense fog|fog|haze|smoke|blowing dust|frost',
  PHRASE=new RegExp('(?:(slight chance of|chance of|(\\d+) percent chance of|scattered|isolated|numerous|widespread|occasional|periods of|patchy|areas of|light|heavy)\\s+)?\\b('+WXPHRASE+')\\b(\\s+likely)?|\\b('+SKYPHRASE+')\\b','g');
function captionOf(text){
  const said=[];
  for(const s of String(text||'').split(/(?<=[.!?])\s+/)){if(said.length&&/^(Lows?|Highs?|Near|Temperatures?|(North|South|East|West)\w*|Light winds?|Winds?|Gusts?|Snow (level|accumulation)|Additional|Total|Storm|Little|Chance of [a-z ]+ \d)/.test(s))break;said.push(s);if(said.length===5)break;}
  const t=said.join(' ').toLowerCase(),sky=[],wx=[],title=s=>s.replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/ (And|Or|Of) /g,m=>m.toLowerCase());
  for(const m of t.matchAll(PHRASE)){
    if(m[5]){if(sky.at(-1)!==m[5])sky.push(m[5]);continue;}
    const n=m[2]?+m[2]:null,q=n!==null?(n<25?'slight chance ':n<55?'chance ':n<75?'likely':''):m[1]?m[1].replace(/ of$/,'')+' ':'',phrase=q==='likely'||m[4]?m[3]+' likely':q+m[3];
    if(!wx.includes(phrase))wx.push(phrase);
  }
  const from=wx.length?wx:sky,pair=from.length>1?[from[0],from.at(-1)]:from,breeze=/\bwindy\b/.test(t)?'Windy':/\bbreezy\b|\bblustery\b/.test(t)?'Breezy':null;
  if(!pair.length)return said[0]?said[0].replace(/[.!?]$/,'').split(/\s+/).slice(0,4).join(' '):null;
  return pair.map(title).join(' then ')+(breeze&&!wx.length&&pair.length===1?' and '+breeze:'');
}
// Every issuance of a source for a place, newest first, read a hundred at a time.
async function allIssuances(ui,id,source_id){
  const out=[];let cursor;
  do{const r=await ui.call(TOOL.issuances,{id,...(source_id?{source_id}:{}),limit:100,...(cursor?{cursor}:{})});out.push(...r.issuances);cursor=r.next_cursor;}while(cursor&&out.length<5000);
  return out;
}
// The periods of a daily forecast under the names its source published ("Rest of Today", "Tonight", "Friday Night"),
// each with its own words; a source that names no period (model guidance) gives a weekday and no words. A published
// period that spans several ("Monday Night Through Wednesday") is one row of the detailed forecast; its tiles are
// named by their own day and night.
const titleWords=s=>String(s||'').toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/ (Of|And|The|Through) /g,w=>w.toLowerCase());
function periods(r,{tiles=false}={}){
  const out=[],weekday=date=>formatter('UTC',{weekday:'long'}).format(new Date(date+'T12:00:00Z'));
  const named=(name,own)=>!name?own:tiles&&/\b(THROUGH|AND)\b/i.test(name)?own:titleWords(name);
  for(const d of r.rows){
    if(d.day_name||d.summary||d.high!=null)out.push({kind:'day',date:d.date,name:named(d.day_name,weekday(d.date)),span:d.day_name,temp:d.high,pop:d.pop_day,short:d.headline||null,text:d.summary||null});
    if(d.night_name||d.night_summary||d.low!=null)out.push({kind:'night',date:d.date,name:named(d.night_name,weekday(d.date)+' Night'),span:d.night_name,temp:d.low,pop:d.pop_night,short:d.night_headline||null,text:d.night_summary||null});
  }
  // From six in the evening the latest forecast starts with the night: today's own period is over, as on the service's page.
  const now=r.issuance?.is_latest?aux(theUi).now:null,wallNow=now?isoToWall(now,r.place.timezone):'';
  if(out[0]?.kind==='day'&&out[0].date===wallNow.slice(0,10)&&wallNow.slice(11)>='18:00')out.shift();
  if(tiles)return out;
  return out.filter((p,i)=>!(i&&out[i-1].span&&out[i-1].span===p.span&&out[i-1].text===p.text));
}
// The forecast in words, a row per period, as a weather service's detailed forecast reads.
function detailedRows(r){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no daily forecast for this place.');
  const ps=periods(r).filter(p=>p.text);
  if(!ps.length)return el('p',{class:'rs-muted'},'This source publishes no forecast text: its periods are in the tiles above and the tabular forecast.');
  return el('div',{class:'rs-dfrows'},ps.map(p=>el('div',{class:'rs-dfrow','data-date':p.date,'data-period':p.kind},el('b',{},p.name),el('span',{},p.text))));
}
// Humidity as the weather service gives it for a station that reports none: from the temperature and dew point.
function humidityOf(o,u){
  const c=v=>u.temperature==='F'?(v-32)*5/9:v;
  return o.humidity!=null?o.humidity:o.temp!=null&&o.dewpoint!=null?Math.round(100*Math.exp(17.625*c(o.dewpoint)/(243.04+c(o.dewpoint)))/Math.exp(17.625*c(o.temp)/(243.04+c(o.temp)))):null;
}
// Wind chill (50 °F or colder with more than 3 miles an hour of wind) and heat index (80 °F or hotter) of a report by the
// weather service's formulas, to a whole degree Celsius first as in its own table; undefined where neither applies.
function feelsOf(o,u){
  if(o.temp==null)return {};
  const f=u.temperature==='F'?o.temp:o.temp*9/5+32,mph=o.wind==null?0:o.wind/({mph:1,'km/h':1.609344,kph:1.609344,kt:.868976}[u.wind]||1),out=x=>{const c=Math.round((x-32)*5/9);return u.temperature==='F'?Math.round(c*9/5+32):c;};
  if(f<=50&&mph>3)return {chill:out(35.74+.6215*f+(.4275*f-35.75)*mph**.16)};
  const h=humidityOf(o,u);if(f<80||h==null)return {};
  let x=-42.379+2.04901523*f+10.14333127*h-.22475541*f*h-.00683783*f*f-.05481717*h*h+.00122874*f*f*h+.00085282*f*h*h-.00000199*f*f*h*h;
  if(h<13&&f<=112)x-=(13-h)/4*Math.sqrt((17-Math.abs(f-95))/17);else if(h>85&&f<=87)x+=(h-85)/10*(87-f)/5;
  const simple=.5*(f+61+(f-68)*1.2+h*.094);
  return {heat:out((simple+f)/2<80?simple:x)};
}
const windOf=(o,unit)=>o.wind==null?'—':o.wind===0?'Calm':(o.wind_dir!=null?compass(o.wind_dir)+' ':o.wind_variable?'Vrbl ':'')+num(o.wind,0)+(o.gust!=null?' G '+num(o.gust,0):'')+unit;
function nowCard(r,place,links=[]){
  const o=r.observation,u=r.units,tz=place.timezone;
  if(!o)return el('p',{class:'rs-muted'},'No observation has been reported for this place.');
  const f=u.temperature==='F',cOf=v=>f?(v-32)*5/9:v,fOf=v=>f?v:v*9/5+32,other=v=>f?num(cOf(v),0)+'°C':num(fOf(v),0)+'°F';
  const rh=humidityOf(o,u),wind=o.wind==null?null:windOf(o,' '+u.wind);
  const feels=feelsOf(o,u),rows=[['Humidity',rh!=null?rh+'%':'NA'],['Wind Speed',wind||'NA'],['Barometer',o.altimeter_inhg!=null?num(o.altimeter_inhg,2)+' in'+(o.pressure_mb!=null?' ('+num(o.pressure_mb,1)+' mb)':''):'NA'],
    ['Dewpoint',o.dewpoint!=null?num(o.dewpoint,0)+'°'+u.temperature+' ('+other(o.dewpoint)+')':'NA'],['Visibility',o.visibility_mi!=null?num(o.visibility_mi,2)+' mi':'NA'],
    feels.chill!=null?['Wind Chill',num(feels.chill,0)+'°'+u.temperature+' ('+other(feels.chill)+')']:feels.heat!=null?['Heat Index',num(feels.heat,0)+'°'+u.temperature+' ('+other(feels.heat)+')']:null,['Last update',reportTime(o.observed_at,tz)]].filter(Boolean);
  return el('div',{class:'rs-cond','data-observation':o.id},
    el('div',{class:'rs-nowtemp'},obIcon(o,tz,134),el('div',{},el('p',{class:'rs-nowsky'},obWords(o)),el('p',{class:'rs-big'},num(o.temp,0)+'°'+u.temperature),el('p',{class:'rs-alt'},other(o.temp)))),
    definition(rows),
    links.length?el('div',{class:'rs-links'},el('strong',{},'More Information:'),...links):null);
}
// The periods as the weather service's tiles: the name, a picture with the chance of precipitation in its corner, a caption
// of two or three words and one temperature, the high by day and the low by night. Nine tiles, as the service shows: with a
// hazard in effect or announced its tile is the first of them, and every hazard has a band over the periods it covers, the
// first one lowest, in the colour of its level.
function dayCards(r,tile=null,alerts=[],tz='UTC'){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no daily forecast for this place.');
  const u=r.units,covers=(a,p)=>{const from=Date.parse(wallToIso(p.date+'T'+(p.kind==='day'?'06:00':'18:00'),tz));return Date.parse(a.onset||0)<from+12*3600000&&Date.parse(a.ends)>from;};
  const ps=periods(r,{tiles:true}).slice(0,tile?8:9).map(p=>({...p,caption:captionOf(p.text||p.short)}));
  const bands=alerts.map(a=>({a,from:ps.findIndex(p=>covers(a,p)),to:ps.findLastIndex(p=>covers(a,p))})).filter(b=>b.from>=0).reverse(),inside=(b,i)=>i>=b.from&&i<=b.to;
  // A tile's share of the bands: a row for each, its name written once over its whole length; under a band its colour runs on.
  const strip=i=>bands.length?el('span',{class:'rs-bands'},bands.map((b,k)=>{
    const over=bands.slice(0,k).filter(x=>inside(x,i)).at(-1),name=i===b.from?el('span',{class:'rs-bandname'},b.a.event):null;name?.style.setProperty('--n',String(b.to-b.from+1));
    return el('span',inside(b,i)?{class:'rs-band rs-lv-'+levelOf(b.a),'data-alert-id':b.a.id}:{class:'rs-band'+(over?' rs-under-'+levelOf(over.a):'')},name);})):null;
  const row=el('div',{class:'rs-days','data-issuance-id':r.issuance.id},tile,ps.map((p,i)=>{
    const hz=bands.filter(b=>inside(b,i)).at(-1);
    const t=p.temp==null?null:p.kind==='day'?el('span',{class:'rs-hi'},'High: '+num(p.temp,0)+' °'+u.temperature):el('span',{class:'rs-lo'},'Low: '+num(p.temp,0)+' °'+u.temperature);
    return el('div',{class:'rs-day'+(hz?' rs-in-'+levelOf(hz.a):''),'data-date':p.date,'data-period':p.kind},strip(i),el('span',{class:'rs-when'},p.name),
      periodPicture(p.caption||p.short,p.kind==='night',p.pop),el('span',{class:'rs-temps'},t),el('span',{class:'rs-hl'},p.caption||(p.pop!=null?'Precipitation '+p.pop+'%':'')));}));
  row.style.setProperty('--bands',String(bands.length));
  let details=null;
  if(alerts.length){const list=el('span',{class:'rs-hazardtimes',hidden:''},hazardTimes(alerts,tz)),b=el('button',{type:'button',class:'rs-hazardinfo','aria-expanded':'false'},el('i',{'aria-hidden':'true'},'i'),el('span',{},'Click here for hazard details and duration'));b.addEventListener('click',()=>{list.hidden=!list.hidden;b.setAttribute('aria-expanded',String(!list.hidden));});details=el('div',{class:'rs-hazardinfobox'},b,list);}
  return el('div',{class:'rs-daysbox'},details,row,coverageNote(r.coverage,'days',r.rows.length));
}

const COMPASS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const compass=d=>d==null?'--':COMPASS[Math.round(d/22.5)%16];
// The larger pages that follow programs of the weather service's own (its time series viewer, radar and air quality sites, its
// graphical forecasts) are modules of their own under gui/www/js, loaded when they are opened; each is given this file's helpers.
const helpers=()=>({footLists,TOOL,IMG,el,drawing,picture,siteTree,valueMap,drawnMap,followRow,weekdayOf,num,formatter,zoneName,when,aux,state,unitsNow,unitArg,compass,humidityOf,feelsOf,pageLink,go,crumbs,officeOf,absentLink,absentWhy,ABSENT,openPlace,openPage,loaded,later,infoFile,mapFile,panel,select,button,nationMap,skyPicture,officeNow,shared,siteMenu,MENU,OFFICEWHY,siteFrame,sitePage,siteHead,thinned,onNation,words,at,officeSource,obIcon,obWords,periodPicture,periods,captionOf,placeHref,openAlerts,showAlert,updateTime,validTime,wallToIso,modeLink,unitsLink,localHour,isNight,gridSource,hoursOf,hazardColour,byRank,nationalHazards,nearestPoint,isFire,live,productList,productOf,latestProduct,productLabel,productHref,zoneOfProduct,zoneForecasts,productText,topRow});
const kit=name=>import('/js/'+name+'.js').then(m=>m.default(helpers()));
const part=(name,node,draw)=>{if(!node.childNodes.length)node.append(el('p',{class:'rs-muted'},'Loading…'));kit(name).then(draw).catch(e=>{node.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));loaded(node);});return node;};
function historyView(place,ui){
  const page=el('article',{class:'rs-page rs-hourly rs-history','data-place-id':place.id,'data-mode':'history'});
  return part('timeseries',page,show=>show(ui,place,page));
}
function coverageNote(c,unit,shown){
  if(!c||!c.missing?.length)return null;
  if(c.reason==='no_issuance')return el('p',{class:'rs-muted'},'This source has no forecast for this place.');
  return el('p',{class:'rs-muted'},shown===undefined?'This forecast does not reach '+c.missing.length+' of these '+unit+'.':'This forecast ends after '+shown+' '+(shown===1?unit.replace(/s$/,''):unit)+'.');
}
// ---- an alert: the product as the weather service prints it, its zones on the map, and its messages ------------
const wrapText=(text,width=69,indent='')=>{const out=[];let line='';for(const w of String(text).split(/\s+/).filter(Boolean)){if(line&&(line+' '+w).length>width){out.push(line);line=indent+w;}else line=line?line+' '+w:w;}if(line)out.push(line);return out.join('\n');};
// A message as the weather service printed it: its title, office and time, then the segment: the zone line (UGC), the event
// codes (VTEC), the zones' names, the time, the headline, the text and the precautions, then $$. Every line is the product's
// own; one the product does not have is not there (a river product prints no zone names), nor one a synthetic alert lacks.
function productText(a,m,tz){
  const time=m.issued||productTime(m.sent_at,tz),lines=[];
  if(m.title)lines.push(m.title);
  lines.push(m.office||a.source.name,time,'');
  const head=[m.ugc,m.codes,m.areas].filter(Boolean);if(head.length)lines.push(...head,time,'');
  if(m.headline)lines.push('...'+m.headline+'...','');
  if(m.description)lines.push(m.description,'');
  if(m.instruction)lines.push('PRECAUTIONARY/PREPAREDNESS ACTIONS...','',m.instruction,'');
  lines.push('$$');
  return lines.join('\n');
}
const inEffect=a=>({active:'In effect',upcoming:'Not yet in effect',expired:'Expired',cancelled:'Cancelled'})[a.status]||words(a.status);
// The messages of an alert, the newest first, each as printed.
const messageList=(a,tz)=>el('ol',{class:'rs-thread'},[...a.messages].reverse().map((m,i)=>el('li',{class:'rs-message','data-message-id':m.message_id},
  el('h4',{},(i?'':'Latest: ')+(m.type==='alert'?'Issued':m.type==='update'?'Update':'Cancellation')+', sent '+when(m.sent_at,tz)),el('pre',{class:'rs-product-text'},productText(a,m,tz)))));
function alertDetail(ui){
  const id=state.alert;
  if(!id)return el('div',{},backButton(),empty('No alert selected','Choose an alert to read its messages.'));
  const page=el('article',{class:'rs-page rs-product','data-alert-id':id},backButton(),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.alert,{id}),a=r.alert,tz=a.timezone||accountZone(ui),office=officeOf(ui,a.office_id);
    if(state.alert!==id||!page.isConnected)return;
    const where=el('section',{class:'rs-panel','aria-label':'Where it applies'},el('h3',{class:'rs-panel-head'},'Where it applies'),el('div',{class:'rs-body'},
      office?officeMap(ui,office,[asHazard(a)],{label:'Map of the zones of the '+a.event}):null,
      el('p',{},el('strong',{},'Zones: '),zoneList(a)+'.'),
      a.affected_places.length?el('ul',{class:'rs-where'},a.affected_places.map(p=>el('li',{},go(p.name,placeHref(p.id),()=>openPlace(ui,p.id))))):el('p',{class:'rs-muted'},'No forecast point of this site is in these zones.')));
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('h2',{},'Watches, Warnings & Advisories'),
        el('p',{},(a.message_count===1?'One message':a.message_count+' messages')+' from the '+(a.messages.at(-1).office||a.source.name))),
      el('div',{class:'rs-cols'},
        el('div',{class:'rs-col'},el('h3',{class:'rs-product-name'},swatch(a),a.event),el('p',{class:'rs-status'},inEffect(a)+': '+span(a.onset,a.ends,tz)),messageList(a,tz)),
        el('div',{class:'rs-col'},where,panel('About this product','About this product',definition([['In effect',span(a.onset,a.ends,tz)],['Status',inEffect(a)],['Messages',String(a.message_count)]])))));
    loaded(page);
  })().catch(e=>{if(page.isConnected){page.replaceChildren(backButton(),e.code==='not_found'?empty('No such alert','This alert is not on this site.'):el('p',{role:'alert',class:'rs-error'},e.message));}});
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
  wind_speed:['Wind speed',['km/h','mph']],temp:['Temperature',['C','F']],apparent_temp:['Feels-like temperature',['C','F']],alert:['An alert',[]]};
const conditionText=c=>c.variable==='alert'?'An alert about '+(c.category&&c.category!=='any'?words(c.category):'anything')+', '+(c.min_severity||'minor')+' or worse'
  :VARIABLES[c.variable][0]+' '+(c.op==='lte'?'≤':'≥')+' '+c.value+(c.unit==='%'?' %':' '+(c.unit==='C'||c.unit==='F'?'°'+c.unit:c.unit));
function matchText(m,tz){
  if(m.alert_id)return 'an alert ('+m.severity+', '+words(m.category).toLowerCase()+')';
  return hourOf(m.start,tz)+': '+m.value+(m.unit==='%'?' %':' '+m.unit);
}
function watchDetail(ui){
  const id=state.watch;
  if(!id)return el('div',{},backButton(),empty('No watch selected','Choose a watch, or create one for a saved place.'));
  const page=el('article',{class:'rs-page rs-watchpage','data-watch-id':id},backButton(),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.watch,{id}).catch(e=>{if(e.code==='not_found')return null;throw e;});
    if(state.watch!==id||!page.isConnected)return;
    if(!r){page.replaceChildren(backButton(),empty('No such watch','This account has no such watch. Choose one from My watches, or create one for a saved place.'));loaded(page);return;}
    const w=r.watch,tz=w.place.timezone,ev=w.evaluation;
    const actions=el('div',{class:'rs-toolbar'});
    if(openWatch(w)&&ui.has(TOOL.edit))actions.append(button('Edit watch',()=>watchDialog(ui,{watch:w}).catch(ui.error)));
    if(openWatch(w)&&ui.has(TOOL.cancel))actions.append(button('Cancel watch',()=>cancelWatch(ui,w).catch(ui.error)));
    // The conditions as the rows of a detailed forecast: what is watched for, then what the latest evaluation found.
    const conditions=el('div',{class:'rs-dfrows rs-conditions'});
    w.conditions.forEach((c,i)=>{const result=ev.conditions.find(x=>x.index===i);
      conditions.append(el('div',{class:'rs-dfrow','data-condition':String(i)},el('b',{},conditionText(c)),
        el('span',{},result?(result.evaluable?chip(result.met?'met':'not met',result.met?'bad':'good'):chip('cannot tell yet','warn')):null,' ',
          result?.matches?.length?'Matched: '+result.matches.slice(0,6).map(m=>matchText(m,tz)).join(' · ')+(result.matches.length>6?' …':''):result?.evaluable?'No hour of the window matches.':'')));});
    const rowsOf=pairs=>el('div',{class:'rs-dfrows'},pairs.filter(Boolean).map(([k,v])=>el('div',{class:'rs-dfrow'},el('b',{},k),el('span',{},v))));
    const notices=(await shared(ui,'notices of watches',async()=>ui.has(TOOL.notices)?[...(await ui.call(TOOL.notices,{kind:'watch.triggered',limit:100})).notices,...(await ui.call(TOOL.notices,{kind:'watch.cleared',limit:100})).notices]:[])).filter(n=>n.object.type==='watch'&&n.object.id===w.id).sort((x,y)=>Date.parse(y.created_at)-Date.parse(x.created_at));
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
            w.conditions.some(c=>c.variable!=='alert')?['Forecast used',ev.issuance?sourceName(ui,w.source_id)+', issued '+when(ev.issuance.issued_at,tz):'None yet']:null,
            ev.hours.considered||ev.hours.missing.length?['Hours checked',ev.hours.considered+(ev.hours.missing.length?' ('+ev.hours.missing.length+' not covered)':'')]:null])),
          otherForecasts(ui,place)),
        el('div',{class:'rs-col'},el('section',{class:'rs-panel rs-mappanel','aria-label':'Map'},placeMap(savedPlace(ui,place.id)||place)),
          panel('About this watch','About this watch',definition([['Place',placeTitle(place)],['Window',span(w.start,w.end,tz)],['Forecast from',sourceName(ui,w.source_id)],
            ['Created',when(w.created_at,tz)],w.updated_at?['Changed',when(w.updated_at,tz)]:null,w.cancelled_at?['Cancelled',when(w.cancelled_at,tz)]:null,
            w.linked_object?['Linked to','An item in '+words(w.linked_object.app_id)]:null])),
          panel('Notices from this watch','Notices from this watch',notices.length?el('ul',{class:'rs-placelinks'},notices.map(n=>el('li',{},go(n.title,'/notices/'+encodeURIComponent(n.id),()=>showNotice(ui,n.id)),el('small',{},when(n.created_at,accountZone(ui))))))
            :el('p',{class:'rs-muted'},'No notice from this watch yet: a notice is written when its result changes.')))));
    loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
}
function noticeDetail(ui){
  const id=state.notice;
  if(!id)return el('div',{},backButton(),empty('No notice selected','Choose a notice to read it.'));
  const page=el('article',{class:'rs-page rs-noticepage','data-notice-id':id},backButton(),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const n=(aux(ui).notices||[]).find(x=>x.id===id)||(await ui.call(TOOL.notices,{id})).notices[0];
    // The page is filled even while the shell has it out of the document: it may be put back.
    if(state.notice!==id)return;
    if(!n){page.replaceChildren(backButton(),empty('No such notice','This notice is not in your list.'));return;}
    const tz=accountZone(ui),places=n.place_ids.map(pid=>placeTitle(savedPlace(ui,pid)||{name:'a place no longer saved'})).join(', ');
    const open=n.object.type==='alert'?pageLink('Open the alert','/my/alerts/'+encodeURIComponent(n.object.id),{class:'rs-buttonlink'}):go('Open the watch','/watches/'+encodeURIComponent(n.object.id),()=>showWatch(ui,n.object.id),{class:'rs-buttonlink'});
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('p',{class:'rs-kicker'},'Notice'),el('h2',{},n.title),el('p',{},'Written '+when(n.created_at,tz))),
      panel('The notice as sent','The notice as sent',el('pre',{class:'rs-product-text'},n.title+'\n\n'+wrapText(n.body))),actionBar(el('div',{class:'rs-toolbar'},open)),
      panel('Delivery','Delivery',definition([['Kind',words(n.kind.replace('.',' '))],['Places',places],['Delivery',n.state==='held'?'Held for quiet hours until '+when(n.release_at,tz):'Delivered '+when(n.release_at,tz)],['Email copy',n.email_copy?'Sent to your email too':'Not emailed']])));
    loaded(page);
  })().catch(e=>{page.replaceChildren(backButton(),el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
}

// ---- settings ------------------------------------------------------------------------------------
function settingsView(ui){
  const page=el('article',{class:'rs-page','data-settings':''},el('header',{class:'rs-head'},el('h2',{},'Settings'),el('p',{},'Units, the default source, quiet hours and email copies of notices.')),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.preferences,{}),p=r.preferences,write=writer(ui,r.version),sources=aux(ui).sources||[];
    if(!page.isConnected)return;
    const editable=ui.has(TOOL.settings);
    const units=select('units',[['metric','Metric (°C, km/h, mm)'],['us','US (°F, mph, in)']],p.units);
    const source=select('default_source_id',sources.map(s=>[s.id,s.name]),p.default_source_id);
    const zone=el('input',{type:'text','data-field':'timezone',value:p.timezone,maxlength:'64',list:'rs-zones'});
    let known=[];try{known=Intl.supportedValuesOf('timeZone');}catch{}
    const zones=el('datalist',{id:'rs-zones'},[...new Set([p.timezone,...(aux(ui).saved||[]).map(x=>x.timezone).filter(Boolean),...known])].map(z=>el('option',{value:z})));
    const quiet=el('input',{type:'checkbox','data-field':'quiet_hours.enabled'});quiet.checked=p.quiet_hours.enabled;
    const from=el('input',{type:'time','data-field':'quiet_hours.start',value:p.quiet_hours.start,step:'60'}),to=el('input',{type:'time','data-field':'quiet_hours.end',value:p.quiet_hours.end,step:'60'});
    const email=el('input',{type:'checkbox','data-field':'email_notices'});email.checked=p.email_notices;
    for(const input of [units,source,zone,quiet,from,to,email])input.disabled=!editable;
    const error=el('p',{role:'alert',class:'form-error rs-error'}),save=el('button',{type:'submit',class:'primary'},'Save settings');
    const form=el('form',{class:'rs-settings','aria-label':'Settings'},
      el('fieldset',{},el('legend',{},'Display'),field('Units',units),field('Time zone for notices and quiet hours',zone,'Start typing a city, for example Denver. Forecast times always use each place’s own zone.'),zones),
      el('fieldset',{},el('legend',{},'Default source'),field('Forecasts for new watches and under My Rainshadow',source,'The weather pages always show the weather service’s own.')),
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
  const query=el('input',{type:'search','data-field':'query',maxlength:'100',placeholder:'City and state, ZIP code or county',value:initial}),results=el('div',{class:'rs-results',role:'radiogroup','aria-label':'Places found'});
  const label=el('input',{type:'text','data-field':'label',maxlength:'80',placeholder:'For example: Mom\'s house'}),rule=ruleFields(undefined,false);
  const find=async()=>{
    const q=query.value.trim();results.replaceChildren();chosen=null;if(!q)return;
    const r=await ui.call(TOOL.search,{query:q,limit:10});
    if(!r.places.length)results.append(el('p',{class:'rs-muted'},'No place matches “'+q+'”.'));
    for(const p of r.places){const radio=el('input',{type:'radio',name:'rs-place',value:p.id,disabled:p.saved});radio.addEventListener('change',()=>{chosen=p.id;});
      if(choose===p.id&&!p.saved){radio.checked=true;chosen=p.id;}
      results.append(el('label',{'data-result-id':p.id},radio,el('span',{},el('strong',{},p.name),' · '+p.region+(p.match?' · the nearest point to '+p.match.text:'')+(p.saved?' · already saved as '+p.label:''))));}
  };
  const d=dialog('Add place','Save place',async()=>{
    if(!chosen)d.fail('Choose a place from the search results.');
    const r=rule.read(),args={id:chosen,alert_rule:{categories:r.categories,min_severity:r.min_severity}};
    if(label.value.trim())args.label=label.value.trim();
    const result=await write(TOOL.save,args);
    const id=result.id||chosen;state.q='';state.search=false;
    await ui.refresh();await openPage(ui,myHref(id));
    say('Place saved.');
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
    await ui.refresh();await openPage(ui,'/places');say('Place removed.');});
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
    const fallback=units.find(u=>metric?['C','km/h','mm','%'].includes(u):['F','mph','in','%'].includes(u))||units[0];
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
  const write=writer(ui,base.version);
  const place=select('id',places.map(p=>[p.id,placeTitle(p)]),placeId||places[0]?.id);place.setAttribute('aria-label','Place');
  const zoneOf=()=>watch?current.place.timezone:places.find(p=>p.id===place.value).timezone;
  const label=el('input',{type:'text','data-field':'label',maxlength:'80',value:current?.label||'',placeholder:'For example: Saturday hike'});
  const start=el('input',{type:'datetime-local','data-field':'start',step:'60'}),end=el('input',{type:'datetime-local','data-field':'end',step:'60'});
  const zoneNote=el('small',{});
  const source=select('source_id',(a.sources||[]).map(s=>[s.id,s.name]),current?.source_id||prefs?.default_source_id);source.setAttribute('aria-label','Forecast source');
  const rows=el('div',{class:'rs-conditions-edit'}),conditions=[];
  const addRow=c=>{const r=conditionRow(c,prefs,node=>{if(conditions.length===1)return;conditions.splice(conditions.findIndex(x=>x.node===node),1);node.remove();});
    conditions.push(r);rows.append(r.node);};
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
    const list=conditions.map(c=>c.read());
    if(!current){
      const args={id:place.value,start:s,end:e,conditions:list,source_id:source.value};
      if(label.value.trim())args.label=label.value.trim();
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
      if(!Object.keys(patch).length)d.fail('No changes to save.','no_changes');
      await write(TOOL.edit,{id:current.id,patch});
      state.watch=current.id;
    }
    await ui.refresh();await openIn(ui,'watches');say(current?'Watch updated.':'Watch created.');
  });
  d.body.append(current?el('p',{class:'rs-muted'},placeTitle(savedPlace(ui,current.place.id)||current.place)):field('Place',place),
    field('Name (optional)',label),el('div',{class:'rs-pair'},field('From',start),field('Until',end)),zoneNote,field('Forecast source',source),
    el('fieldset',{},el('legend',{},'Tell me if any of these happens'),rows,el('div',{},button('Add condition',()=>{if(conditions.length<6)addRow({variable:'thunder_prob',op:'gte',value:20,unit:'%'});}))));
}
async function cancelWatch(ui,watch){
  const base=await ui.call(TOOL.watch,{id:watch.id}),write=writer(ui,base.version);
  const d=dialog('Cancel '+(watch.label||'this watch')+'?','Cancel watch',async()=>{await write(TOOL.cancel,{id:watch.id});await ui.refresh();say('Watch cancelled.');});
  d.body.append(el('p',{},'The watch stops checking the forecast and alerts. It stays in your history.'));
}

export const config={
  id:'rainshadow',title:'Rainshadow',description:'The weather service’s forecasts, alerts and text products, and your own places and weather watches.',symbol:'☂',
  searchLabel:'Search places, alerts, watches and notices',initialSection:'home',
  list:TOOL.places,collection:'places',get:TOOL.conditions,item:'place',
  heading:p=>p.label||p.name,subtitle:p=>p.name+' · '+p.region,actions:[],
  // The shell's own navigation is not shown: the site's menu bar is the App's (siteMenu).
  sections:()=>[['home','Home','⌂'],['page','Weather pages','▤'],['places','My places','★'],['alerts','Alerts','⚠'],['watches','Watches','◎'],['notices','Notices','✉'],['settings','Settings','⚙']].map(([id,label,symbol])=>({id,label,symbol,count:false,filter:()=>id==='places'&&view==='detail'&&!opening})),
  load,renderList,emptyView,view:placeView
};
// The page starts where its address says: the section, the record and, for a place, which of its pages.
const start=parseRoute();
applyStart(start);
sessionStorage.setItem(config.id+'-section',start.section);
if(start.section==='places'&&start.id)sessionStorage.setItem(config.id+'-selected',start.id);
document.body.classList.add(SINGLE.has(start.section)?'rs-single-view':'rs-'+view+'-view');
await mount(config);
// A place that is not saved (opened from a search) is shown once the saved places are in.
if(start.section==='places'&&start.id&&theUi&&theUi.selected?.id!==start.id)await theUi.select(start.id).catch(e=>noPlace(start.id,e)).catch(e=>theUi.error(e));
setView(view);
