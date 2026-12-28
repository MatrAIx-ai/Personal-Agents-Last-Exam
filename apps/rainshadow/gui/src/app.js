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
  offices:'rainshadow.offices.list',office:'rainshadow.offices.get',products:'rainshadow.products.list',product:'rainshadow.products.get',hazards:'rainshadow.hazards.get',pictures:'rainshadow.pictures.list',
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
// AirNow publishes the date of a forecast, not its time of day: an air-quality issuance is shown by its date alone.
const issuedDay=(iso,tz)=>dayOf(isoToWall(iso,tz).slice(0,10));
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

// The U.S. Air Quality Index bands: upper bound, key, name.
const AQI=[[50,'good','Good','0–50'],[100,'moderate','Moderate','51–100'],[150,'usg','Unhealthy for Sensitive Groups','101–150'],[200,'unhealthy','Unhealthy','151–200'],[300,'very_unhealthy','Very Unhealthy','201–300'],[Infinity,'hazardous','Hazardous','301+']];
const aqiBand=v=>AQI.find(([max])=>v<=max)||AQI[0];
const AQI_KEY={good:'good',moderate:'moderate','unhealthy for sensitive groups':'usg',unhealthy:'unhealthy','very unhealthy':'very_unhealthy',hazardous:'hazardous'};
// A day's band: its index when the agency gave one, else the category it gave.
const aqiOf=d=>d.aqi!=null?aqiBand(d.aqi):AQI.find(b=>b[1]===AQI_KEY[String(d.category||'').toLowerCase()])||null;
const POLLUTANT={pm25:'PM2.5',pm10:'PM10',ozone:'Ozone',o3:'Ozone',no2:'NO₂',so2:'SO₂',co:'CO'};
const pollutant=v=>POLLUTANT[String(v||'').toLowerCase()]||String(v||'—').toUpperCase();
const AQI_MEANS={good:'Air quality is satisfactory; there is little or no risk from air pollution.',moderate:'Acceptable. A few people unusually sensitive to air pollution may be affected.',
  usg:'People with heart or lung disease, older adults, children and teens may be affected; others are less likely to be.',unhealthy:'Anyone may begin to feel effects; sensitive groups more seriously.',
  very_unhealthy:'A health alert: the risk is higher for everyone.',hazardous:'Emergency conditions: everyone is more likely to be affected.'};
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
const loaded=node=>{node.dataset.loaded='true';return node;};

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
function legend(ui,hazards,{link=null}={}){
  const list=[...hazards].sort(byRank);
  return list.length?el('ul',{class:'rs-legend-list'},list.map(h=>el('li',{'data-event':h.event},swatch(h),(h.alert_ids?.length===1&&h.zones.length<=3&&!link)?go(h.event,'/alerts/'+encodeURIComponent(h.alert_ids[0]),()=>showAlert(ui,h.alert_ids[0]),{'data-alert-link':h.alert_ids[0]})
    :pageLink(h.event,(link||'/alerts?event=')+encodeURIComponent(h.event))))):el('p',{class:'rs-muted'},'No hazard in effect.');
}
// The place's own map: the U.S. Geological Survey's topographic map centred on the point, its forecast area as the green
// square of the weather service's map, and the zoom buttons below.
const ZOOMS=[1,1.5,2,3];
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
  const fig=el('figure',{class:'rs-mapfig rs-mapfig-controls'},canMove?el('p',{class:'rs-mapcall2'},'Click map to change the forecast location'):null,box,el('div',{class:'rs-mapbar'},inBtn,outBtn),
    el('div',{class:'rs-maplegend'},el('span',{class:'rs-fcarea-key','aria-hidden':'true'}),el('span',{},'Forecast area')),el('p',{class:'rs-mapcredit'},'Map: U.S. Geological Survey, The National Map.'),said);
  base.addEventListener('error',()=>fig.replaceChildren(el('p',{class:'rs-muted'},'No map of this place.')));
  return fig;
}
// "Hazardous Weather Conditions": the products in effect for a place, first on its page.
function hazardPanel(ui,alerts,tz){
  if(!alerts.length)return null;
  return el('section',{class:'rs-hazardpanel','aria-label':'Hazardous weather conditions'},el('h3',{},'Hazardous Weather Conditions'),
    el('ul',{},alerts.map(a=>el('li',{},go((a.status==='upcoming'?a.event+' in effect from '+when(a.onset,a.timezone||tz):a.event)+' until '+when(a.ends,a.timezone||tz),'/alerts/'+encodeURIComponent(a.id),()=>showAlert(ui,a.id),{'data-alert-link':a.id})))));
}
const HAZARD_ICON={wind:'wind_skc',flood:'rain',winter:'snow',storm:'tsra',fire:'smoke',air_quality:'haze',temperature:'hot',other:'fog'};
// The weather service colours a hazard by its level: red for a warning, yellow for a watch, orange for the rest.
const levelOf=a=>/warning/i.test(a.event)?'warning':/watch/i.test(a.event)?'watch':'advisory';
// The first hazard of a point as the first tile of the extended forecast, in the colour of its level.
function hazardTile(ui,alert,tz){
  const name=alert.category==='temperature'&&/freez|cold|frost|chill/i.test(alert.event)?'cold':/fog/i.test(alert.event)?'fog':/surf|beach|rip/i.test(alert.event)?'rain_showers':HAZARD_ICON[alert.category]||'fog';
  const t=go(null,'/alerts/'+encodeURIComponent(alert.id),()=>showAlert(ui,alert.id),{class:'rs-day rs-hazardtile rs-hz-'+levelOf(alert),'data-alert-id':alert.id});
  t.append(el('span',{class:'rs-when'},alert.status==='active'?'NOW until':'From '+shortWhen(alert.onset,tz)+' until',el('br'),shortWhen(alert.ends,tz)),
    el('span',{class:'rs-wxbox'},nwsIcon(name,false,alert.event,86)),el('span',{class:'rs-hl'},alert.event));
  return t;
}

// ---- pages and addresses ---------------------------------------------------------------------------------
// Every page has an address, as on the weather service's site: / (the front page) and /search?q= (a place search);
// /places/<id> (a point forecast) with /graph, /table, /history, /text and /air; a forecast office at its three letters (/mtr);
// /products/<id> (a text product); /alerts and /alerts/<id>; /radar, /satellite, /current, /forecast/…, /past, /safety and
// the other pages of the menu (PAGES below); and the account's own: /places (My Rainshadow), /watches and /watches/<id>,
// /notices and /notices/<id>, /settings. A reload, Back and Forward, and a link opened in a new tab return to the same page.
const SINGLE=new Set(['settings']);
const LIST_NAME={places:'My Rainshadow',alerts:'Active alerts',watches:'My watches',notices:'My notices'};
const KEY={alerts:'alert',watches:'watch',notices:'notice'};
const MODES=['graph','table','history','text','air'];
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
async function openPlace(ui,id,m='forecast'){
  mode.set(id,m);setView('detail');
  if(ui.section!=='places'){opening=id;try{await ui.navigate('places');}finally{opening=null;}}
  await ui.select(id);toTop();
}
const placeHref=(id,m='forecast')=>'/places/'+encodeURIComponent(id)+(m==='forecast'?'':'/'+m);
const modeLink=(ui,place,m,label,attrs={})=>go(label,placeHref(place.id,m),()=>openPlace(ui,place.id,m),attrs);
function parseRoute(href=location.pathname+location.search){
  const u=new URL(href,location.origin),q=u.searchParams;
  let parts;try{parts=u.pathname.split('/').filter(Boolean).map(decodeURIComponent);}catch{parts=[];}
  if(!parts.length)return {section:'home',view:'list'};
  if(parts[0]==='search')return {section:'home',view:'list',search:true,q:(q.get('q')||'').trim()};
  if(parts[0]==='places')return parts[1]?{section:'places',view:'detail',id:parts[1],mode:MODES.includes(parts[2])?parts[2]:'forecast',source:q.get('source'),issuance:q.get('issuance')}:{section:'places',view:'list'};
  if(parts[0]==='alerts'&&!parts[1])return {section:'alerts',view:'list',alerts:{state:q.get('state')||'',event:q.get('event')||'',office:q.get('office')||''}};
  if(KEY[parts[0]])return {section:parts[0],view:parts[1]?'detail':'list',id:parts[1]||null};
  if(parts[0]==='settings')return {section:'settings',view:'list'};
  return {section:'page',view:'list',page:u.pathname.replace(/\/+$/,'')+u.search};
}
const query=pairs=>{const q=new URLSearchParams();for(const [k,v] of Object.entries(pairs))if(v)q.set(k,v);const s=q.toString();return s?'?'+s:'';};
function pathNow(ui){
  if(section==='settings')return '/settings';
  if(section==='home')return state.search?'/search?q='+encodeURIComponent(state.q):'/';
  if(section==='page')return state.page;
  if(section==='places'){
    if(view!=='detail'||!ui.selected?.id)return '/places';
    const id=ui.selected.id,pick=state.source.get(id)||{};
    // The account's default source with its latest issuance is the page itself; any other choice is part of the address.
    return placeHref(id,mode.get(id)||'forecast')+query({source:pick.source_id&&(pick.issuance_id||pick.source_id!==aux(ui).preferences?.default_source_id)?pick.source_id:'',issuance:pick.issuance_id});
  }
  const id=view==='detail'?state[KEY[section]]:null;
  return '/'+section+(id?'/'+encodeURIComponent(id):section==='alerts'?query(state.alerts):'');
}
// The address follows the page once it has finished loading; going somewhere adds a history entry, while the page
// that Back or Forward brings up only corrects its own entry.
// The title of the browser's tab: the page's own, as on the weather service's site.
const POINT_PAGE={graph:'Hourly Weather Forecast Graph',table:'Tabular Forecast',history:'3 Day History',text:'Zone Area Forecast',air:'Air Quality Forecast'};
function titleOf(ui,address){
  const [one='',two,three]=address.split('?')[0].split('/').slice(1).map(decodeURIComponent),a=aux(ui);let t='';
  if(one==='places'&&two){const p=(a.offices||[]).flatMap(o=>o.places).find(x=>x.id===two)||(a.saved||[]).find(x=>x.id===two);t=[POINT_PAGE[three],p?.name||'Forecast'].filter(Boolean).join(': ');}
  else if(one==='places')t='My Rainshadow';
  else if(one==='alerts')t=two?(a.every||[]).find(x=>x.id===two)?.event||'Alert':'Active Alerts';
  else if(one==='watches'||one==='notices')t=two?one==='watches'?'Watch':'Notice':one==='watches'?'My watches':'My notices';
  else if(one==='settings')t='Settings';
  else if(one==='search')t='Place search';
  else if(one==='products'&&two)t='Text product';
  else if(one)t=officeOf(ui,one)?.name||document.querySelector('.collection h1')?.textContent||'';
  return t?t+' | Rainshadow':'Rainshadow';
}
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
  if(r.section==='places'&&r.id){mode.set(r.id,r.mode);if(r.source||r.issuance)state.source.set(r.id,{source_id:r.source||undefined,issuance_id:r.issuance||undefined});else state.source.delete(r.id);}
  else if(r.id)state[KEY[r.section]]=r.id;
}
async function applyRoute(r){
  if(!theUi)return;
  routing=true;
  try{
    document.querySelectorAll('dialog.rs-dialog[open]').forEach(d=>d.close());
    applyStart(r);
    if(r.section==='places'&&r.id){if(theUi.section!=='places'){opening=r.id;try{await theUi.navigate('places');}finally{opening=null;}}await theUi.select(r.id);}
    else await theUi.navigate(r.section);
    setView(view);
  }finally{replaceNext=true;routing=false;}
  if(view==='list')requestAnimationFrame(()=>window.scrollTo(0,listScroll));else toTop();
}
addEventListener('popstate',()=>{applyRoute(parseRoute()).catch(e=>theUi?.error(e));});
// The actions of a page: near its top on a wide screen, held at the bottom of the screen on a phone.
const actionBar=toolbar=>toolbar.querySelector('button')?el('div',{class:'rs-actions'},toolbar):toolbar.children.length?toolbar:document.createDocumentFragment();

// ---- UI state: what is selected and filtered. Business data is always read again. --------------
const state={alert:null,watch:null,notice:null,source:new Map(),noticeKind:'',noticeState:'',watchFilter:'',closedShown:10,q:'',page:'',alerts:{state:'',event:'',office:''},found:null};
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
// The Host runs one call after another, each about a third of a second on a full seed, so a page asks only for what it
// shows. Every page needs the account's preferences, the sources, the offices and the alerts, whose window opens at the
// App's clock; the rest is read by the page that shows it, once until the next refresh (`shared`).
async function load(ui){
  theUi=ui;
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
// The menu of the weather service's site with its drop-downs. An entry this App cannot answer keeps its place with the
// reason in its row: [name, address] or [name, null, reason].
const MENU=[
  ['Home','/'],
  ['Forecast','/forecast',[['Local','/'],['Graphical','/forecast/graphical'],['Aviation','/forecast/aviation'],['Marine','/forecast/marine'],
    ['Rivers and Lakes','/forecast/rivers'],['Hurricanes','/forecast/hurricanes'],['Severe Weather','/forecast/severe'],['Fire Weather','/forecast/fire'],['Sunrise/Sunset','/forecast/sun'],['Long Range Forecasts','/forecast/long-range'],['Climate Prediction','/forecast/climate'],['Space Weather','/forecast/space']]],
  ['Past Weather','/past',[['Past Weather','/past'],['Astronomical Data','/forecast/sun'],['Certified Weather Data','/past/certified']]],
  ['Safety','/safety'],
  ['Information','/information',[['Wireless Emergency Alerts','/information/wireless-alerts'],['Brochures','/information/brochures'],['Weather-Ready Nation','/information/weather-ready-nation'],['Cooperative Observers','/information/cooperative-observers'],
    ['Daily Briefing','/information/briefing'],['Damage/Fatality/Injury Statistics','/information/statistics'],['Forecast Models','/information/models'],['GIS Data Portal','/information/gis'],
    ['NOAA Weather Radio','/information/weather-radio'],['Publications','/information/publications'],['SKYWARN Storm Spotters','/information/skywarn'],['StormReady','/information/stormready'],['TsunamiReady','/information/tsunamiready'],['Service Change Notices','/information/service-changes']]],
  ['Education','/education'],['News','/news'],['Search','/find'],
  ['About','/about',[['About Rainshadow','/about'],['Organization','/offices'],['For NWS Employees',null,'Opens only to the weather service’s own staff, with their NOAA sign-in.'],['National Centers','/about/centers'],['Careers','/about/careers'],['Contact Us','/offices'],['Glossary','/about/glossary'],['Social Media','/about/social-media'],['NWS Transformation','/about/transformation']]],
  ['My Rainshadow','/places',[['My places','/places'],['My watches','/watches'],['My notices','/notices'],['Settings','/settings']]]];
function siteMenu(){
  const nav=el('nav',{class:'rs-topmenu','aria-label':'Site menu'}),list=el('ul',{});
  for(const [name,href,items] of MENU){
    const li=el('li',{},pageLink(name,href,{class:'rs-toplink'}));
    if(items){
      const id='rs-menu-'+name.toLowerCase().replace(/\W+/g,'-'),caret=el('button',{type:'button',class:'rs-caret','aria-label':name+' menu','aria-expanded':'false','aria-controls':id},'▾');
      const sub=el('ul',{id,class:'rs-submenu'},items.map(([label,to,why])=>el('li',to?{}:{class:'rs-unavailable'},to?pageLink(label,to):el('span',{'aria-disabled':'true'},label,el('small',{},why)))));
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
  if(document.activeElement?.closest?.('.rs-topmenu'))document.activeElement.blur();};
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
const FOOT=[[['Disclaimer','/about/disclaimer'],['Information Quality','/about/quality'],['Help','/about/help'],['Glossary','/about/glossary']],
  [['Privacy Policy','/about/privacy'],['Freedom of Information Act (FOIA)','/about/foia'],['About Us','/about'],['Career Opportunities','/about/careers']]];
let footOf=null;
const footAddress=o=>o?[el('span',{},'Forecast office: '+o.issuer),...(o.address||'').split(/,\s*(?=[^,]*,\s*[A-Z]{2} \d{5})/).filter(Boolean).map(x=>el('span',{},x)),o.phone?el('span',{},o.phone):null,o.website?el('span',{},'On the web: '+o.website):null].filter(Boolean):[];
const footOffice=o=>{footOf=o;document.querySelector('.rs-footoffice')?.replaceChildren(...footAddress(o));};
function siteFooter(){
  return el('footer',{class:'rs-footer'},el('span',{class:'rs-footmark'},picture(IMG+'logo.svg','',{width:'40',height:'40'})),
    el('address',{},el('strong',{},'Rainshadow'),el('span',{},'An independent weather site, not a government one'),el('span',{class:'rs-footoffice'},footAddress(footOf)),pageLink('Comments? Questions? Please Contact Us.','/offices',{class:'rs-footcontact'})),
    FOOT.map(links=>el('ul',{},links.map(([label,to,why])=>el('li',to?{}:{class:'rs-unavailable'},to?pageLink(label,to):el('span',{'aria-disabled':'true'},label,el('small',{},why)))))));
}

// ---- list pages ---------------------------------------------------------------------------------------------
function renderList(shown,ui){
  section=ui.section;setView(view);document.body.dataset.section=ui.section;closeMenu();footOffice(null);
  // The weather service's front page and its offices are 960 pixels wide, its forecast pages 1,124.
  document.body.classList.toggle('rs-narrow',['home','page','alerts'].includes(ui.section));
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
const officeNow=(ui,id,source_id=officeSource(ui))=>shared(ui,'office '+id+' '+source_id,()=>ui.call(TOOL.office,{id,...(source_id?{source_id}:{})}));
const officeTexts=(ui,id)=>shared(ui,'texts '+id,async()=>(await ui.call(TOOL.products,{office_id:id,with_text:true,limit:200})).products);
// The newest report at a place, read with its office's other points when the office is held.
async function reportAt(ui,place){
  if(officeOf(ui,place.office_id)){const r=await officeNow(ui,place.office_id),at=r.points.find(x=>x.place.id===place.id);if(at)return {observation:at.observation,units:r.units};}
  return shared(ui,'report '+place.id,()=>ui.call(TOOL.conditions,{id:place.id}));
}
const officeOf=(ui,id)=>(aux(ui).offices||[]).find(o=>o.id===String(id||'').toUpperCase())||null;
// The forecast offices' own forecast, whatever source the account reads by default: every point has it.
const officeSource=ui=>{const w=(aux(ui).sources||[]).filter(s=>s.kind==='weather');return (w.find(s=>/weather service/i.test(s.name))||w.find(s=>s.id===aux(ui).preferences?.default_source_id)||w[0])?.id;};
// A part of a page that is filled once its data is read; it says so when the data cannot be read.
function filled(node,read){
  (async()=>{const parts=await read();if(parts!==undefined)node.replaceChildren(...[parts].flat().filter(Boolean));loaded(node);})()
    .catch(e=>{node.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));loaded(node);});
  return node;
}
const later=(read,attrs={})=>filled(el('div',attrs,el('p',{class:'rs-muted'},'Loading…')),read);

// The place search, top left on every page as on the weather service's: a city and state or a ZIP code, then Go. One clear
// answer opens its forecast at once; several, or none, are answered on a page.
async function findPlace(ui,q,{remember=false}={}){
  state.found=null;
  if(!q)return openPage(ui,'/search?q=');
  const r=await ui.call(TOOL.search,{query:q,limit:50}),exact=r.places.filter(p=>p.match?p.match.by==='zip_code'||p.match.text.toLowerCase().replace(/,.*$/,'')===q.toLowerCase().replace(/[, ]+[a-z]{2}$/i,'').trim():p.name.toLowerCase()===q.toLowerCase());
  const one=r.places.length===1?r.places[0]:exact.length===1?exact[0]:null;
  if(!one)return openPage(ui,'/search?q='+encodeURIComponent(q));
  if(one.match&&!one.match.text.toLowerCase().startsWith(one.name.toLowerCase()+','))state.found={id:one.id,text:one.match.text};
  await openPlace(ui,one.id);
  if(remember&&!one.saved&&ui.has(TOOL.save))await addPlace(ui,{query:one.name,choose:one.id});
}
function findBox(ui){
  const input=el('input',{type:'search','data-field':'find',maxlength:'100','aria-label':'City and state, or ZIP code',placeholder:'Enter location ...',value:state.q||''});
  const form=el('form',{class:'rs-find',role:'search','aria-label':'Find a place'},el('label',{},'Local forecast by',el('br'),'"City, St" or ZIP code'),el('div',{class:'rs-find-row'},input,el('button',{type:'submit'},'Go')),pageLink('Location Help','/search?q=',{class:'rs-locationhelp'}));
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
    if(!id)return [el('h2',{},'No national headline'),el('p',{},'No short range forecast discussion is available.')];
    return [el('h2',{},headline),el('p',{},text+' ',pageLink('Read More >','/products/'+id,{class:'rs-readmore'}))];
  },{class:'rs-topnews'});
}
const topRow=ui=>el('div',{class:'rs-toprow rs-sitetop'},findBox(ui),newsBox(ui));
// "Customize Your …": the green box in which the weather service's site remembers one place; here it holds the account's
// saved places, each with its weather now and its hazards, and the way to the account's own pages.
function customizeBox(ui){
  const a=aux(ui),hz=(a.alerts||[]).filter(live),input=el('input',{type:'text','data-field':'customize',maxlength:'100','aria-label':'Your city and state, or ZIP code',placeholder:'City, ST'});
  const remember=el('input',{type:'checkbox','data-field':'remember'}),form=el('form',{class:'rs-customform','aria-label':'Get weather'},input,el('span',{},'Enter Your City, ST or ZIP Code'),
    ui.has(TOOL.save)?el('label',{},remember,'Remember Me'):null,el('button',{type:'submit'},'Get Weather'),pageLink('Privacy Policy','/about/privacy',{class:'rs-customnote'}));
  form.addEventListener('submit',e=>{e.preventDefault();findPlace(ui,input.value.trim(),{remember:remember.checked}).catch(ui.error);});
  const saved=a.saved||[],list=el('ul',{class:'rs-myplacelist'},saved.map(p=>{const alerts=hz.filter(x=>x.places.some(y=>y.id===p.id));
    return el('li',{'data-place-id':p.id},go(p.label||p.name,placeHref(p.id),()=>openPlace(ui,p.id),{'data-place-link':p.id}),filled(el('span',{class:'rs-myplacewx'},' '),async()=>{const {observation:o,units}=await reportAt(ui,p);return [o?num(o.temp,0)+'°'+units.temperature+', '+obWords(o):'No observation'];}),
      ...alerts.map(x=>el('span',{class:'rs-myplacehz'},swatch(x),go(x.event,'/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id)))));}));
  return el('aside',{class:'rs-customize','aria-label':'Your places'},el('h2',{},'Customize Your Rainshadow'),form,saved.length?list:null,pageLink('My places, watches and notices','/places',{class:'rs-customlink'}));
}

// ---- the front page: the nation's hazards on a map --------------------------------------------------------------
const TABS=[['Active alerts','/alerts'],['Forecast maps','/forecast/graphical'],['Radar','/radar'],['Rivers, lakes, rainfall','/forecast/rivers'],['Air quality','/air'],['Satellite','/satellite'],['Current','/current']];
const stamp=iso=>{const d=formatter('UTC',{month:'2-digit',day:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(iso)).split(', ');return d[0]+' at '+d[1]+' UTC';};
// The band to the safety pages at the foot of the front page, with the weather service's own pictures of the weather.
const safetyBand=()=>{const band=pageLink(null,'/safety',{class:'rs-safetyband'});
  band.append(el('span',{class:'rs-safetypics','aria-hidden':'true'},[['snow',false],['tornado',false],['rain',false],['tsra',true],['fog',false],['smoke',false],['hot',false],['wind_sct',false]].map(([n,night])=>picture(IMG+'nws/'+(night?'night':'day')+'/'+n+'.png','',{width:'86',height:'86'}))),
    el('span',{class:'rs-safetysay'},el('strong',{},'Weather Safety'),el('span',{},'What to do before, during and after hazardous weather')));
  return band;};
function homePage(ui){
  const page=el('div',{class:'rs-listpage rs-home'}),mapBox=el('div',{class:'rs-usmap'},el('p',{class:'rs-muted'},'Loading…')),key=el('div',{class:'rs-uslegend'});
  page.append(topRow(ui),el('div',{class:'rs-homecols'},customizeBox(ui),el('div',{class:'rs-homemain'},el('nav',{class:'rs-hometabs','aria-label':'National maps'},TABS.map(([label,href])=>pageLink(label,href))),mapBox,
    el('p',{class:'rs-maphint'},el('span',{},'Click on the map above for detailed alerts'),pageLink('List of the alerts in effect','/alerts')),key)),safetyBand());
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
// The office's sections, as links under its name; one this App cannot answer says why.
function officePage(ui,o){
  const id=o.id,tz=o.timezone,q='?office='+id,page=el('div',{class:'rs-listpage rs-office','data-office':id});
  footOffice(o);
  const row=(...kids)=>el('div',{class:'rs-officerow'},...kids);
  const links=el('nav',{class:'rs-hometabs rs-officelinks','aria-label':'Office sections'},[['Current Hazards','/alerts'+q],['Current Conditions','/current'+q],['Radar','/radar'+q],['Forecasts','/forecast/graphical'+q],['Rivers and Lakes','/forecast/rivers'+q],['Climate and Past Weather','/past'+q],['Local Programs','/information']].map(([t,h])=>pageLink(t,h)));
  const mapRow=later(async()=>{
    const r=await nationalHazards(ui),m=await mapFile(id.toLowerCase()),seen=r.hazards.map(h=>({...h,zones:h.zones.filter(z=>(isFire(h.event)&&m.fire[z])||m.zones[z])})).filter(h=>h.zones.length);
    return [el('p',{class:'rs-mapcall'},'Click a location below for detailed forecast.'),
      el('div',{class:'rs-officemaprow'},officeMap(ui,o,seen,{clicks:true}),el('div',{class:'rs-hazardkey'},pageLink('Watches, Warnings & Advisories','/alerts'+q),legend(ui,seen))),
      el('p',{class:'rs-mapupdate'},'Last Map Update: '+when(r.valid_at,tz)+' '+zoneName(tz,r.valid_at))];
  },{class:'rs-officemapbox'});
  page.append(topRow(ui),el('div',{class:'rs-homecols'},customizeBox(ui),el('div',{class:'rs-homemain rs-officemain'},
    row(el('div',{class:'rs-officehead'},el('div',{},el('h1',{class:'rs-officetitle'},officeTitle(o)),crumbs(o.name)),el('div',{class:'rs-officearea'},el('strong',{},o.name),el('span',{},'Weather Forecast Office')))),
    row(links),row(headlineStories(ui,o)),row(mapRow),row(productSelector(ui,o)))),thumbnails(ui,o));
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
// Two rows of small pictures that open the office's other pages, as at the foot of an office's page. The second row is the
// office's own words: the six that most offices have there, and for one this office does not write, another that it does.
const WORDS=[['Forecast discussion',['AFD']],['Hazardous weather outlook',['HWO']],['Aviation forecasts',['TAF'],'/forecast/aviation'],['Marine and beach',['CWF','NSH','SRF'],'/forecast/marine'],['Fire weather',['FWF'],'/forecast/fire'],['Daily climate',['CLI'],'/past']];
const INSTEAD=[['Monthly climate',['CF6']],['Rivers and lakes',['RVS','RVA','ESF'],'/forecast/rivers'],['Storm reports',['LSR']],['Balloon sounding',['MAN'],'/current/upper-air'],['Marine reports',['OMR'],'/current/marine'],['Rain and snow reports',['HYD']],['Recreational forecast',['REC']]];
function thumbnails(ui,o){
  const q='?office='+o.id,thumb=(label,href,node)=>{const a=pageLink(null,href,{class:'rs-thumb'});a.append(el('span',{class:'rs-thumbpic'},node),el('span',{},label));return a;};
  const values=(read,label)=>later(async()=>valueMap(ui,o,new Map((await officeNow(ui,o.id)).points.map(x=>[x.place.id,read(x)]).filter(([,v])=>v!=null)),label),{class:'rs-thumbmap'});
  const day=(k,unit)=>x=>{const d=x.days.find(d=>d[k]!=null);return d?num(d[k],0)+unit:null;};
  const words=later(async()=>{
    const all=(await officeTexts(ui,o.id)).filter(p=>p.is_latest),of=([,types])=>types.map(t=>all.find(p=>p.type===t)).find(Boolean),spare=INSTEAD.filter(of);
    const page=lines=>el('span',{class:'rs-thumbmap'},el('span',{class:'rs-thumbtext'},lines.join('\n')));
    const tiles=WORDS.map(w=>of(w)?w:spare.shift()).map(w=>w?thumb(w[0],w[2]?w[2]+q:'/products'+q+'&type='+of(w).type,page(of(w).text.split('\n').slice(3,24))):null),short=tiles.indexOf(null);
    if(short>=0)tiles[short]=thumb('Text products','/products'+q,page(all.map(productLabel)));
    return tiles;
  },{class:'rs-thumbwords'});
  return el('nav',{class:'rs-thumbs','aria-label':'More from this office'},
    thumb('Local radar','/radar'+q,later(()=>skyPicture(ui,'radar',o),{class:'rs-thumbmap'})),thumb('Satellite images','/satellite'+q,later(()=>skyPicture(ui,'satellite',o),{class:'rs-thumbmap'})),
    thumb('Current conditions','/current'+q,values(x=>x.observation?num(x.observation.temp,0)+'°':null,'Temperatures now')),
    thumb('High temperatures','/forecast/graphical'+q+'&show=high',values(day('high','°'),'High temperatures')),thumb('Low temperatures','/forecast/graphical'+q+'&show=low',values(day('low','°'),'Low temperatures')),
    thumb('Chance of precipitation','/forecast/graphical'+q+'&show=pop',values(x=>{const d=x.days.find(d=>d.pop_night!=null||d.pop_day!=null);return d?(d.pop_day??d.pop_night)+'%':null;},'Chance of precipitation')),
    words);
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
    const list=el('ul',{class:'rs-matchlist'},r.places.map(p=>{const [county,st]=p.region.split(/, (?=[A-Z]{2}$)/);return el('li',{'data-result-id':p.id},
      go(p.name+(st?', '+st:'')+' ('+county+')',placeHref(p.id),()=>{state.found=p.match?{id:p.id,text:p.match.text}:null;return openPlace(ui,p.id);},{'data-place-link':p.id}),
      p.match||p.saved?el('span',{class:'rs-muted'},[p.match?'the nearest forecast point to '+p.match.text:null,p.saved?'saved as '+(p.label||p.name):null].filter(Boolean).join('; ')):null);}));
    const many=r.places.length>1;
    return page(many?'More than one location matched your submission':'One location matched your submission',many?'Please select one of the following choices':'Open it for its forecast',list,r.total>r.places.length?el('p',{class:'rs-muted'},'The first '+r.places.length+' of '+r.total+' are listed. Type more of the name to see fewer.'):null);
  },{class:'rs-matches','aria-label':'Places found'}));
}
function locationHelp(ui,titled=true){
  const offices=aux(ui).offices||[],n=offices.reduce((s,o)=>s+o.places.length,0);
  return el('div',{class:'rs-help'},titled?el('h3',{},'Location help'):null,el('p',{},'Type a city and state (Berkeley, CA), a five-digit ZIP code, an airport or a county. The answer is the nearest of the '+n+' forecast points of this site, when one is within 20 kilometers.'),
    el('dl',{class:'rs-officepoints'},offices.flatMap(o=>[el('dt',{},pageLink(o.name,'/'+o.id.toLowerCase())),el('dd',{},o.places.flatMap((p,i)=>[i?', ':'',go(p.name,placeHref(p.id),()=>openPlace(ui,p.id))]))])));
}
const openList=(ui,name)=>{state.q='';state.search=false;setView('list');return ui.navigate(name).then(toTop);};

// ---- My Rainshadow: the account's own page -------------------------------------------------------------------------
// The weather service's site remembers one place; Rainshadow remembers several, under the holder's own names, with an alert
// rule each, and keeps watches and notices. They live here, apart from the weather pages.
function myPage(ui){
  const a=aux(ui),shown=a.saved||[],hz=(a.alerts||[]).filter(live),tz=accountZone(ui),page=el('div',{class:'rs-listpage rs-places-page'});
  const table=el('table',{class:'rs-grid rs-placetable'},el('thead',{},el('tr',{},['Place','Now','Alerts','Watches','Alert rule'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},shown.map(p=>{
    const alerts=hz.filter(x=>x.places.some(y=>y.id===p.id));
    return el('tr',{'data-place-id':p.id},el('td',{},go(p.label||p.name,placeHref(p.id),()=>openPlace(ui,p.id),{class:'rs-rowlink','data-place-link':p.id}),el('br'),el('small',{class:'rs-muted'},(p.label?p.name+' · ':'')+p.region)),
      el('td',{},filled(el('span',{class:'rs-myplacenow'},el('span',{class:'rs-muted'},'…')),async()=>{const {observation:o,units}=await reportAt(ui,p);return o?[obIcon(o,p.timezone,30),el('span',{},el('strong',{},num(o.temp,0)+'°'+units.temperature),' '+obWords(o))]:el('span',{class:'rs-muted'},'No observation');})),
      el('td',{},alerts.length?alerts.map(x=>el('span',{class:'rs-myplacehz'},swatch(x),go(x.event,'/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id)))):el('span',{class:'rs-muted'},'None in effect'),p.alert_rule?.paused?chip('Alerts paused','warn'):null),
      el('td',{},p.open_watches?pageLink(p.open_watches+' open','/watches'):el('span',{class:'rs-muted'},'None')),el('td',{},el('small',{class:'rs-muted'},p.alert_rule?.paused?'Paused':words(p.alert_rule?.min_severity||'minor')+' or worse')));})));
  page.append(el('div',{class:'rs-intro'},el('h2',{},'My Rainshadow'),el('p',{},'Your saved places, the watches on them and what Rainshadow told you about them.'),
      ui.has(TOOL.save)&&ui.has(TOOL.search)?el('div',{class:'rs-toolbar'},button('Add place',()=>addPlace(ui).catch(ui.error),true)):null),
    panel('My places','My places',shown.length?el('div',{class:'rs-scroll'},table):el('p',{class:'rs-muted'},'No saved places yet. Find a place and save it under your own name for it.')),
    el('div',{class:'rs-pairpanels'},panel('Open watches','Open watches',later(async()=>{const open=(await needWatches(ui)).filter(openWatch);return open.length?el('ul',{class:'rs-placelinks'},open.map(w=>el('li',{},go(w.label||'Watch','/watches/'+encodeURIComponent(w.id),()=>showWatch(ui,w.id),{'data-watch-id':w.id}),el('small',{},placeTitle(savedPlace(ui,w.place.id)||w.place)+' · '+span(w.start,w.end,w.place.timezone)+' · '+words(w.status))))):el('p',{class:'rs-muted'},'No open watch.');}),pageLink('All watches','/watches')),
      panel('Latest notices','Latest notices',later(async()=>{const notices=(await needNotices(ui)).slice(0,5);return notices.length?el('ul',{class:'rs-placelinks'},notices.map(n=>el('li',{},go(n.title,'/notices/'+encodeURIComponent(n.id),()=>showNotice(ui,n.id)),el('small',{},when(n.created_at,tz)+(n.state==='held'?' · held for quiet hours':''))))):el('p',{class:'rs-muted'},'No notices.');}),pageLink('All notices','/notices'),pageLink('Settings','/settings'))));
  return page;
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
    const [r,names]=await Promise.all([nationalHazards(ui),mapFile('names')]),frame=office?await mapFile(office.id.toLowerCase()):null;
    const states=[...new Set(r.hazards.flatMap(h=>h.zones.map(z=>z.slice(0,2))))].sort((a,b)=>(STATES[a]||a)<(STATES[b]||b)?-1:1);
    const hits=r.hazards.filter(h=>!f.event||h.event===f.event).map(h=>({...h,zones:h.zones.filter(z=>(!f.state||z.startsWith(f.state)||(f.state==='PR'&&z.startsWith('VI')))&&(!frame||frame.zones[z]||frame.fire[z]))})).filter(h=>h.zones.length).sort(byRank);
    const byState=el('select',{'aria-label':'State or waters','data-field':'state'},el('option',{value:''},'Every state and marine area'),states.map(s=>el('option',{value:s,...(s===f.state?{selected:''}:{})},STATES[s]||s)));
    const byEvent=el('select',{'aria-label':'Alert','data-field':'event'},el('option',{value:''},'Every watch, warning, advisory and statement'),[...r.hazards].sort(byRank).map(h=>el('option',{value:h.event,...(h.event===f.event?{selected:''}:{})},h.event)));
    byState.addEventListener('change',()=>set({state:byState.value,office:''}));byEvent.addEventListener('change',()=>set({event:byEvent.value}));
    const wide=!f.state&&!f.event&&!office;
    // By event: the places it covers; the whole nation is listed by state, a state or an event by zone. Those held in full open.
    const covered=h=>wide?[...h.zones.reduce((m,z)=>m.set(stateOf(z),(m.get(stateOf(z))||0)+1),new Map())].map(([s,n])=>s+' ('+n+')').sort().join(', '):zoneNames(names,h.zones).join('; ');
    const table=el('table',{class:'rs-grid rs-alerttable'},el('thead',{},el('tr',{},['Alert',wide?'States and waters, with the number of zones':'Zones and counties','Text'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},hits.map(h=>{
      const own=h.alert_ids;
      return el('tr',{'data-event':h.event},el('td',{},el('span',{class:'rs-eventname'},swatch(h),f.event?h.event:pageLink(h.event,'/alerts'+query({...f,event:h.event})))),el('td',{},covered(h)),
        el('td',{},own.length?own.map((id,i)=>go(own.length>1?String(i+1)+' ':'Read','/alerts/'+encodeURIComponent(id),()=>showAlert(ui,id),{'data-alert-link':id})):el('span',{class:'rs-muted'},'Not available')));})));
    return [el('div',{class:'rs-source-line'},field('State or waters',byState),field('Alert',byEvent),f.state||f.event||f.office?button('Show all',()=>set({state:'',event:'',office:''})):null),
      hits.length?el('div',{class:'rs-scroll'},table):el('p',{class:'rs-muted'},'None in effect'+(f.state?' in '+(STATES[f.state]||f.state):office?' around '+office.name:'')+'.'),
      el('p',{class:'rs-muted rs-small'},'In effect at '+stamp(r.valid_at)+(r.source?' ('+r.source+')':'')+'. The full text is available for the forecast zones and counties of this site’s '+((aux(ui).offices||[]).reduce((n,o)=>n+o.places.length,0)||'')+' forecast points.')];
  });
  return siteFrame(ui,'rs-wwa-page',el('h1',{},'Active Alerts'+(office?': '+office.name:'')),crumbs('Active Alerts'),panel('Alerts in effect','Watches, warnings and advisories in effect',body),panel('Outlooks','Outlooks',offerList(OUTLOOKS)),alertArchive(ui));
}
// The entries of weather.gov's own Active Alerts page, in its order: each opens its page here or says why it has none.
const OUTLOOKS=[['NWS API','/information/api'],['Excessive Rainfall','/forecast/rainfall'],['National River Flooding','/forecast/rivers'],['Thunderstorm/Tornado Outlook','/forecast/severe'],['Hurricanes','/forecast/hurricanes'],['Fire Weather Outlooks','/forecast/fire'],
  ['UV Alerts','/forecast/uv'],['Tsunamis','/forecast/tsunami'],['Drought','/forecast/drought'],['Space Weather','/forecast/space'],['Winter Weather Outlooks','/forecast/winter']];
const offerList=items=>el('ul',{class:'rs-offers'},items.map(([label,to,why])=>el('li',{},to?pageLink(label,to):el('span',{class:'rs-off','aria-disabled':'true'},label,el('small',{},why)))));
// The products held for the forecast zones here, newest first, a hundred at a time: every alert in the data opens from here,
// whether or not it is still in effect.
function alertArchive(ui){
  const a=aux(ui),tz=accountZone(ui),now=a.now||null,line=el('p',{class:'rs-muted'}),list=el('ol',{class:'rs-archive'}),more=el('div',{class:'rs-more-row'});
  const mine=new Set((a.saved||[]).flatMap(p=>p.zone_ids||[])),scope=el('select',{'aria-label':'Zones','data-field':'zones'},el('option',{value:'all'},'Every forecast zone'),el('option',{value:'mine'},'The zones of my places'));
  const all=[],day=x=>dayOf(isoToWall(x.onset,tz).slice(0,10));let shown=100;
  const draw=()=>{
    const hits=all.filter(x=>scope.value==='all'||x.zone_ids.some(z=>mine.has(z)));
    line.textContent=hits.length?hits.length+(hits.length===1?' product, ':' products, ')+(hits.length>1?day(hits.at(-1))+' to ':'')+day(hits[0])+'; each opens as issued.':'None for these zones.';
    list.replaceChildren(...hits.slice(0,shown).map(x=>el('li',{'data-alert-id':x.id},swatch(x),go(x.event,'/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id),{class:'rs-rowlink'}),
      el('span',{},' · '+zoneList(x)),el('span',{class:'rs-muted'},' · '+span(x.onset,x.ends,x.timezone||tz)+' · '+(x.status==='active'?'In effect':words(x.status))))));
    more.replaceChildren(...(hits.length>shown?[button('Show more',()=>{shown+=100;draw();})]:[]));
  };
  scope.addEventListener('change',()=>{shown=100;draw();});
  return panel('Product archive','Product archive',later(async()=>{
    const at=Date.parse(now),window={start:new Date(at-800*86400000).toISOString(),end:new Date(at+40*86400000).toISOString()};let cursor;
    do{const r=await ui.call(TOOL.alerts,{...window,include_closed:true,limit:500,...(cursor?{cursor}:{})});all.push(...r.alerts);cursor=r.next_cursor;}while(cursor);
    if(!all.length)return el('p',{class:'rs-muted'},'No product is available.');
    all.sort((x,y)=>Date.parse(y.onset)-Date.parse(x.onset));draw();
    return [el('div',{class:'rs-source-line'},field('Zones',scope)),line,list,more];
  }));
}

// ---- the other pages of the menu ----------------------------------------------------------------------------------
const sitePage=(ui,title,trail,...body)=>siteFrame(ui,'rs-sitepage',el('h1',{},title),crumbs(...trail),...body);
// The frame of weather.gov's own pages: the green box at the left; the page's title, its path and the site's name over its
// content.
const siteFrame=(ui,cls,title,path,...body)=>el('div',{class:'rs-listpage '+cls},el('div',{class:'rs-homecols'},el('div',{class:'rs-homemain'},title?siteHead(title,path):null,...body),customizeBox(ui)));
const siteHead=(title,path)=>el('div',{class:'rs-officehead'},el('div',{class:'rs-intro'},title,path),el('div',{class:'rs-officearea'},el('strong',{},'Rainshadow'),el('span',{},'National Pages')));
// The choice of a forecast office that several pages offer; the rest of the page's address is kept.
function officeChoice(ui,path,q,current,label='Forecast office',nation=null){
  const pick=el('select',{'aria-label':label,'data-field':'office'},nation?el('option',{value:'',...(current?{}:{selected:''})},nation):null,(aux(ui).offices||[]).map(o=>el('option',{value:o.id,...(o.id===current?.id?{selected:''}:{})},o.name)));
  pick.addEventListener('change',()=>openPage(ui,path+query({...Object.fromEntries(q),office:pick.value})).catch(ui.error));
  return field(label,pick);
}
const officeFrom=(ui,q)=>officeOf(ui,q.get('office'))||officeOf(ui,(aux(ui).saved||[]).map(p=>p.office_id).find(Boolean))||(aux(ui).offices||[])[0]||null;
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
const menuTable=name=>el('table',{class:'rs-grid rs-hub'},el('tbody',{},MENU.find(([n])=>n===name)[2].map(([label,to,why])=>el('tr',{},el('td',{},to?pageLink(label,to):el('span',{class:'rs-off','aria-disabled':'true'},label)),el('td',{},to?HUB[to]||'':why)))));
const HUB={'/':'The nation’s hazards on a map, and the search for a place’s forecast.','/forecast/graphical':'High and low temperatures, chance and amount of precipitation and weather at the forecast points, on the nation’s map and each office’s.','/forecast/aviation':'Terminal aerodrome forecasts, the airports’ latest reports and the convective SIGMETs.','/forecast/marine':'Coastal waters, surf zone, offshore and high seas forecasts.','/forecast/rivers':'The flood products in effect, river stages and hydrologic outlooks.','/forecast/hurricanes':'The National Hurricane Center’s tropical weather outlooks.',
  '/forecast/severe':'The Storm Prediction Center’s convective outlooks for the next eight days, the storm warnings in effect and the storm reports.','/forecast/fire':'The national fire weather outlooks and the offices’ fire weather forecasts.','/forecast/sun':'Sunrise, sunset and twilight for any forecast point.','/forecast/long-range':'The extended forecast discussion for days 3 to 7, and the 6 to 10 and 8 to 14 day outlooks.','/forecast/climate':'The Climate Prediction Center’s monthly and seasonal outlooks.','/forecast/space':'The Space Weather Prediction Center’s 3-day forecast.',
  '/past':'The climate reports of the airport stations, by day and by month.','/past/certified':'Where certified copies are ordered, and what this site has.','/news':'The weather service’s news, the short range discussion and the offices’ outlooks.','/about':'What this site is, what it holds and whom to credit.','/offices':'The forecast offices of this site, their areas, addresses and forecast points.','/about/centers':'The national centers and their products on this site.','/about/glossary':'The words and codes of these pages.',
  '/about/careers':'The fields the weather service hires in, and how to apply.','/about/social-media':'The names of the forecast offices on other services.','/about/transformation':'How the weather service is changing the way it works.',
  '/information/wireless-alerts':'The emergency messages sent to phones near a hazard, and which warnings are.','/information/brochures':'The titles of the weather service’s leaflets, by hazard.','/information/weather-ready-nation':'Preparing communities before the weather strikes.','/information/cooperative-observers':'The volunteers who record the weather each day.','/information/briefing':'The day’s charts, outlooks and hazards on one page.','/information/statistics':'Deaths by hazard and damage, year by year.','/information/models':'GFS MOS guidance beside the forecast office’s forecast.',
  '/information/gis':'The outlines and formats for map programs.','/information/weather-radio':'Frequencies, and the county codes for a receiver.','/information/publications':'Newsletters and service assessments.','/information/skywarn':'Trained volunteers who report severe weather.','/information/stormready':'Communities prepared for severe weather.','/information/tsunamiready':'Coastal communities prepared for a tsunami.','/information/service-changes':'What the weather service changes in its products, by date.'};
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
  const p=(await shared(ui,'pictures',()=>ui.call(TOOL.pictures,{}))).pictures.find(x=>x.kind===kind);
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
function skyPage(ui,q,kind){
  const o=q.get('office')?officeOf(ui,q.get('office')):null,title=kind==='radar'?'Radar':'Satellite';
  const pick=el('select',{'aria-label':'Area','data-field':'office'},el('option',{value:''},'Continental United States'),(aux(ui).offices||[]).map(x=>el('option',{value:x.id,...(x.id===o?.id?{selected:''}:{})},x.name)));
  pick.addEventListener('change',()=>openPage(ui,'/'+kind+query({office:pick.value})).catch(ui.error));
  return sitePage(ui,title+(o?': '+o.name:''),[title],el('div',{class:'rs-source-line'},field('Area',pick)),later(async()=>{
    const p=(await shared(ui,'pictures',()=>ui.call(TOOL.pictures,{}))).pictures.find(x=>x.kind===kind);
    return [await skyPicture(ui,kind,o),p?el('p',{class:'rs-muted'},p.title+', '+when(p.valid_at,o?.timezone||accountZone(ui))+' '+zoneName(o?.timezone||accountZone(ui),p.valid_at)+' ('+stamp(p.valid_at)+'). '+p.credit+'.'):null,
      kind==='radar'?el('p',{class:'rs-muted'},'Rain and snow show in blue and green where light, yellow and red where heavy; gray and tan specks near a radar are often birds, insects or the ground. This is one still picture, not a loop.'):el('p',{class:'rs-muted'},'Cold, high cloud tops are white; warm ground and water are dark. This is one still infrared picture, not a loop.')];
  }));
}
const weekdayOf=date=>formatter('UTC',{weekday:'long',month:'short',day:'numeric'}).format(new Date(date+'T12:00:00Z'));
const SHOW={high:['High temperature',d=>d.high==null?null:num(d.high,0)+'°'],low:['Low temperature (overnight)',d=>d.low==null?null:num(d.low,0)+'°'],pop:['Chance of precipitation by day',d=>d.pop_day==null?null:d.pop_day+'%'],popnight:['Chance of precipitation overnight',d=>d.pop_night==null?null:d.pop_night+'%'],weather:['Weather by day',d=>d.headline?captionOf(d.headline):null],amount:['Precipitation amount by day',d=>d.precip_day==null?null:num(d.precip_day,2)],amountnight:['Precipitation amount overnight',d=>d.precip_night==null?null:num(d.precip_night,2)]};
function graphicalPage(ui,q){
  const o=officeOf(ui,q.get('office')),offices=o?[o]:aux(ui).offices||[],show=SHOW[q.get('show')]?q.get('show'):'high',set=patch=>openPage(ui,'/forecast/graphical'+query({...Object.fromEntries(q),...patch})).catch(ui.error);
  if(!offices.length)return sitePage(ui,'Graphical Forecasts',['Graphical'],el('p',{class:'rs-muted'},'No forecast office is available.'));
  const what=el('select',{'aria-label':'Element','data-field':'show'},Object.entries(SHOW).map(([k,[l]])=>el('option',{value:k,...(k===show?{selected:''}:{})},l)));what.addEventListener('change',()=>set({show:what.value}));
  return sitePage(ui,o?'Graphical Forecasts: '+o.name:'National Forecast Maps',['Graphical'],later(async()=>{
    const reads=await Promise.all(offices.map(x=>officeNow(ui,x.id))),points=reads.flatMap((r,i)=>r.points.map(x=>({...x,office:offices[i]}))),dates=[...new Set(points.flatMap(x=>x.days.filter(d=>SHOW[show][1](d)!=null).map(d=>d.date)))].sort(),most=dates.find(d=>points.filter(x=>x.days.some(y=>y.date===d&&SHOW[show][1](y)!=null)).length>points.length/2),day=dates.includes(q.get('day'))?q.get('day'):most||dates[0];
    const pick=el('select',{'aria-label':'Day','data-field':'day'},dates.map(d=>el('option',{value:d,...(d===day?{selected:''}:{})},weekdayOf(d))));pick.addEventListener('change',()=>set({day:pick.value}));
    const value=x=>{const d=x.days.find(d=>d.date===day);return d?SHOW[show][1](d):null;},values=new Map(points.map(x=>[x.place.id,value(x)]).filter(([,v])=>v!=null)),map=o?valueMap(ui,o,values,SHOW[show][0]):nationMap(ui,points,values,SHOW[show][0]);map.classList.add('rs-bigmap');
    return [el('div',{class:'rs-source-line'},officeChoice(ui,'/forecast/graphical',q,o,'Area','The nation'),field('Element',what),field('Day',pick)),el('h2',{class:'rs-titlebar'},SHOW[show][0]+(day?', '+weekdayOf(day):'')),map,
      /^amount/.test(show)?el('p',{class:'rs-muted'},'In '+(aux(ui).preferences?.units==='metric'?'millimeters':'inches')+' for the twelve hours that end at '+(show==='amount'?'00':'12')+' UTC, as the forecast matrices give them for the first two days or so.'):null,el('p',{class:'rs-muted'},(o?'The values are the office’s forecast at its forecast points.':'The values are the forecast offices’ own at the '+points.length+' forecast points of this site; where points are too close for the map, one value stands for them and the table has them all.')+' The weather service’s own maps are drawn from its 2.5 kilometer digital forecast grid; the records here are the forecasts written for the points, and no value is filled in between them.'),
      o?null:panel('Other national forecast maps','Other national forecast maps',offerList(NATIONMAPS)),
      el('table',{class:'rs-grid rs-valuetable'+(o?'':' rs-nationtable')},el('thead',{},el('tr',{},['Forecast point',...(o?[]:['Forecast office']),SHOW[show][0],'Issued'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},points.map(x=>el('tr',{'data-place-id':x.place.id},el('td',{},go(x.place.name,placeHref(x.place.id),()=>openPlace(ui,x.place.id))),o?null:el('td',{},pageLink(x.office.name,'/'+x.office.id.toLowerCase())),el('td',{},value(x)??'—'),el('td',{},x.issued_at?when(x.issued_at,x.office.timezone)+' '+zoneName(x.office.timezone,x.issued_at):'—')))))];
  }));
}
// The entries of weather.gov's National Forecast Maps page: what its charts say in words has its page here.
const NATIONMAPS=[['National Forecast Chart','/forecast/chart'],['Short Range Forecasts','/news'],['Medium Range Forecasts','/forecast/long-range'],['Precipitation Amounts','/forecast/graphical?show=amount'],['Surface Analysis','/current/surface'],['Predominant Weather','/forecast/graphical?show=weather'],['Marine','/forecast/marine'],['Climate Outlooks','/forecast/climate']];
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
  const o=officeFrom(ui,q);
  return sitePage(ui,'Current Conditions'+(o?': '+o.name:''),['Current'],o?later(async()=>{
    const {points,units:u}=await officeNow(ui,o.id);
    return [el('div',{class:'rs-source-line'},officeChoice(ui,'/current',q,o)),el('div',{class:'rs-scroll'},el('table',{class:'rs-grid rs-currenttable'},el('thead',{},el('tr',{},['Station','Weather','Temperature (°'+u.temperature+')','Dewpoint (°'+u.temperature+')','Humidity','Wind ('+u.wind+')','Pressure (in)','Reported'].map(h=>el('th',{scope:'col'},h)))),
      el('tbody',{},points.map(({place:p,observation:x})=>{const st=p.station;return el('tr',{'data-place-id':p.id},el('td',{},go(st?st.name:p.name,placeHref(p.id,'history'),()=>openPlace(ui,p.id,'history')),el('br'),el('small',{class:'rs-muted'},'for '+p.name)),
        ...(x?[el('td',{},obWords(x)),el('td',{},num(x.temp,0)),el('td',{},num(x.dewpoint,0)),el('td',{},humidityOf(x,u)!=null?humidityOf(x,u)+'%':'—'),el('td',{},windOf(x,'')),el('td',{},x.altimeter_inhg!=null?num(x.altimeter_inhg,2):'—'),el('td',{},when(x.observed_at,p.timezone))]:[el('td',{colspan:'7'},'No report')]));})))),
      el('p',{class:'rs-muted'},'The latest report of the station nearest each forecast point; the name opens its three-day history.'),panel('Other observations','Other observations',offerList(OBSERVED))];
  }):el('p',{class:'rs-muted'},'No forecast office is available.'));
}
// The entries of weather.gov's own Current Conditions page beside the stations' reports.
const OBSERVED=[['Climate Monitoring','/past'],['Observed Precipitation','/current/precipitation'],['Surface Weather','/current/surface'],['Upper Air','/current/upper-air'],['Marine and Buoy Reports','/current/marine'],['Snow Cover','/current/precipitation'],['Space Weather','/forecast/space'],['International Observations',null,'The records collected are of the United States; a station abroad would have no forecast here to stand beside.']];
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
// The offices with a forecast of one of these types: the one asked for, or the first of the account's own.
const officesWith=(ui,types)=>(aux(ui).offices||[]).filter(o=>o.product_types.some(t=>types.includes(t.type)));
function marinePage(ui,q){
  const types=['CWF','NSH'],coast=officesWith(ui,types),o=coast.find(x=>x.id===q.get('office'))||coast.find(x=>(aux(ui).saved||[]).some(p=>p.office_id===x.id))||coast[0],pick=el('select',{'aria-label':'Coast','data-field':'office'},coast.map(x=>el('option',{value:x.id,...(x===o?{selected:''}:{})},x.name)));
  pick.addEventListener('change',()=>openPage(ui,'/forecast/marine?office='+pick.value).catch(ui.error));
  const has=t=>o?.product_types.some(x=>x.type===t);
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
function riversPage(ui,q){
  const types=['RVA','RVS','ESF'],o=officeOf(ui,q.get('office')),mine=o&&o.product_types.some(t=>types.includes(t.type));
  return sitePage(ui,'Rivers and Lakes',['Forecast','Rivers and Lakes'],hazardsLike(ui,'Flood products in effect',/Flood|Hydrologic|Low Water/,'No flood product is in effect.'),
    o&&!mine?el('p',{class:'rs-muted'},o.name+' has issued no river summary or hydrologic outlook in the last days; those of the other offices follow.'):null,el('h2',{class:'rs-subhead'},'River stages and hydrologic outlooks'),productPile(ui,types,mine?o.id:null,'No river summary or hydrologic outlook is available.'),
    el('p',{class:'rs-muted'},'The gauges of the National Water Prediction Service (water.noaa.gov), several thousand of them with a graph each, are read by machines at the river; the offices’ summaries above print the stages of their own rivers. Rain and snow of the last day are under ',pageLink('Observed Precipitation','/current/precipitation'),'.'));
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
    panel('Other maps and outlooks','Other maps and outlooks',offerList([['Hazard/Overview Map','/'],['Tomorrow’s SPC Outlook','/forecast/fire?day=2'],['Day 3-8 SPC Outlook','/forecast/fire?day=3'],['Wildland Fire Potential Outlooks',null,'The National Interagency Coordination Center publishes them once a month as a PDF file of maps.'],['Day 3-7 and Day 8-14 Hazards Outlooks',null,'Published as maps; the center’s words for the same days are under Long Range Forecasts.'],['Hot-Dry-Windy Index',null,'The Forest Service draws it as a map and gives no values by place.'],['Drought monitor and outlooks','/forecast/drought']])));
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
function airPage(ui,q){
  const o=officeFrom(ui,q),source=aux(ui).preferences?.default_air_source_id||(aux(ui).sources||[]).find(s=>s.kind==='air_quality')?.id;
  return sitePage(ui,'Air Quality'+(o?': '+o.name:''),['Air Quality'],o&&source?later(async()=>{
    const held=(await officeNow(ui,o.id,source)).points.filter(x=>x.issued_at);
    return [el('div',{class:'rs-source-line'},officeChoice(ui,'/air',q,o)),held.length?el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Forecast point','Air quality forecast','Main pollutant','Issued'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},held.map(({place:p,days,issued_at})=>{const d=days[0],b=d&&aqiOf(d);return el('tr',{'data-place-id':p.id},el('td',{},go(p.name,placeHref(p.id,'air'),()=>openPlace(ui,p.id,'air'))),
        el('td',{},b?el('span',{class:'rs-aqicell','data-aqi':b[1]},(d.aqi??'')+' '+b[2]):'Not for today'),el('td',{},d?.pollutant?pollutant(d.pollutant):'—'),el('td',{},issuedDay(issued_at,o.timezone)));}))):el('p',{class:'rs-muted'},'No air-quality forecast is available for this office’s forecast points; those of the San Francisco Bay Area office have them.'),
      el('p',{class:'rs-muted'},'Forecasts of the local air agencies through '+sourceName(ui,source)+'. The weather service’s own page (airquality.weather.gov) draws model guidance for ozone and smoke as maps; these are the agencies’ forecasts for their areas.')];
  }):el('p',{class:'rs-muted'},'No air-quality source is available.'));
}
function pastPage(ui,q){
  return sitePage(ui,'Past Weather',['Past Weather'],later(async()=>{
    const list=[...await productList(ui,{type:'CLI'})].filter(p=>p.is_latest),office=q.get('office'),o=officeOf(ui,office),home=officeFrom(ui,q)?.id,p=list.find(x=>x.station===q.get('station'))||list.find(x=>x.office_id===(office||home))||list[0];
    if(!p)return el('p',{class:'rs-muted'},'No climate report is available.');
    const pick=el('select',{'aria-label':'Station','data-field':'station'},list.sort((a,b)=>a.station<b.station?-1:1).map(x=>el('option',{value:x.station,...(x===p?{selected:''}:{})},x.station+' · '+(officeOf(ui,x.office_id)?.name||''))));pick.addEventListener('change',()=>openPage(ui,'/past'+query({station:pick.value})).catch(ui.error));
    return [o&&p.office_id!==office?el('p',{class:'rs-muted'},'No climate report of '+o.name+' is available.'):null,el('div',{class:'rs-source-line'},field('Station',pick)),productSection(ui,{type:'CLI',station:p.station},'Daily climate report: '+p.station,'None is available.'),productSection(ui,{type:'CF6',station:p.station},'Preliminary monthly climate data: '+p.station,'None is available.')];
  }),el('p',{class:'rs-muted'},'The hourly reports of the last three days are on each forecast point’s 3 day history. ',pageLink('Certified Weather Data','/past/certified'),' says where certified copies are ordered.'));
}
const SAFETY=[['Air Quality',/Air Quality|Smoke|Stagnation/,'Above an index of 100 children, older adults and people with heart or lung disease should cut back on long or hard work outdoors; above 150 everyone should. Keep windows shut against smoke.'],
  ['Beach Hazards',/Surf|Beach/,'Swim near a lifeguard and ask what the water is like that day. Keep off rocks and jetties in high surf, and on steep Pacific beaches never turn your back on the ocean.'],
  ['Cold',/Cold|Wind Chill|Freeze|Frost/,'Dress in loose, dry layers and cover your head, hands and face. Numb, pale skin is a sign of frostbite; shivering, confusion or drowsiness of hypothermia, which needs medical help at once. Bring pets in and protect pipes.'],
  ['Drought',/Drought/,'A shortage of water builds over months. Keep to your supplier’s limits, mend leaks, and water a garden early or late in the day. Dry grass and brush catch fire easily.'],
  ['Dust',/Dust|Ash/,'If a wall of dust comes across the road pull off as far as you can, stop, switch off every light and take your foot off the brake, so that nobody steers toward your tail lights. Indoors shut the windows.'],
  ['Floods',/Flood/,'Six inches of fast-moving water can knock an adult over and a foot of it can carry a car away, so never walk or drive into flood water: turn around. Move to higher ground when a warning is issued, and do not camp or park beside a stream in heavy rain.'],
  ['Fog',/Fog/,'Slow down, use low beams and leave more room. If you cannot see the road, pull well off it, stop, and leave only the hazard lights on, so that nobody follows your tail lights.'],
  ['Heat',/Heat/,'Drink water, rest in the shade and check on older neighbors. Never leave a child or a pet in a parked car. Confusion, fainting or a very high body temperature is heat stroke: call 911 and cool the person while you wait.'],
  ['Hurricanes',/Hurricane|Tropical Storm|Storm Surge|Typhoon/,'Find out before the season whether you live in an evacuation zone, and leave when you are told to: most deaths are from the water, not the wind. Stay away from windows, do not go out in the calm of the eye, and run a generator outdoors only.'],
  ['Lightning',/Thunderstorm/,'If you can hear thunder you are close enough to be struck. Go into a building or a hard-topped car and stay there until half an hour after the last thunder; keep off open ground, water and lone trees.'],
  ['Rip Currents',/Rip Current/,'Do not fight a rip current: float, wave for help, and swim along the shore until you are out of it, then in. If someone else is caught, call a lifeguard and throw something that floats.'],
  ['Space Weather',/Geomagnetic|Solar/,'A strong solar storm can disturb satellite navigation, radio and the power supply; it does not harm people on the ground. Keep a battery radio, and charge what you need when a strong one is forecast.'],
  ['Thunderstorms',/Severe Thunderstorm/,'A severe thunderstorm has gusts of 58 miles an hour or more or hail an inch across. Go indoors before it arrives, stay away from windows, and put the car under cover.'],
  ['Tornado',/Tornado/,'When a warning is issued go to a basement, or an inner room on the lowest floor away from windows, and cover your head. Leave a mobile home or a car for a sturdy building.'],
  ['Tsunamis',/Tsunami/,'On the coast a long or strong earthquake, or the sea drawing back, is the warning: go inland or uphill at once, without waiting for an official one, and stay there until you are told it is over.'],
  ['Wildfire',/Red Flag|Fire/,'On red flag days fires start easily and spread fast: no campfires or burning, no tools that spark on dry grass, no dragging chains. Know two ways out and leave as soon as you are told to.'],
  ['Wind',/Wind|Gale|Small Craft|Seas|^Storm W/,'Bring in or tie down what can blow away. Stay out of woods and away from windows, slow down in a high vehicle, and keep well clear of fallen power lines. On the water read the coastal waters forecast before you go, wear a life jacket and turn back early.'],
  ['Winter',/Winter|Blizzard|Ice Storm|Snow/,'Put off the drive if you can. If you must go, carry warm clothes, water, a flashlight and a shovel, and tell someone your route. If you are stranded stay with the car, and clear snow from the exhaust pipe before running the engine.']];
function safetyPage(ui){
  return sitePage(ui,'Weather Safety',['Safety'],el('p',{},'What to do before and during each hazard, in short. The instructions in a product and those of local officials come first; in an emergency call 911.'),later(async()=>{
    const r=await nationalHazards(ui);
    return el('div',{class:'rs-safety'},SAFETY.map(([name,test,text])=>{const hits=r.hazards.filter(h=>test.test(h.event)).sort(byRank);
      return panel(name,name,el('p',{},text),el('p',{class:'rs-muted'},hits.length?['In effect now: ',...hits.flatMap((h,i)=>[i?', ':'',pageLink(h.event,'/alerts?event='+encodeURIComponent(h.event))])]:'No such alert is in effect.'));}));
  }));
}
const informationPage=ui=>sitePage(ui,'Information',['Information'],menuTable('Information'));
const modelsPage=ui=>sitePage(ui,'Forecast Models',['Information','Forecast Models'],later(async()=>{
  const guidance=(aux(ui).sources||[]).filter(s=>s.kind==='weather'&&s.id!==officeSource(ui));
  if(!guidance.length)return el('p',{class:'rs-muted'},'No model guidance is available.');
  const saved=aux(ui).saved||[];
  return guidance.map(s=>panel(s.name,s.name,el('p',{},'Statistical guidance worked out from a forecast model for an airport: a value every three or six hours, no words. '+s.issuance_count+' runs are available. Choose it under “About this forecast” on a forecast point’s page, or open it here.'),
    el('ul',{class:'rs-placelinks'},saved.map(p=>el('li',{},pageLink(p.name,placeHref(p.id)+'?source='+encodeURIComponent(s.id)))))));
}),el('p',{class:'rs-muted'},'The National Centers for Environmental Prediction publish their models’ charts as pictures at mag.ncep.noaa.gov; what the models say for a station in numbers is the guidance above.'));
const educationPage=ui=>sitePage(ui,'Education',['Education'],el('p',{},'How to read these pages.'),
  ...[['A point forecast','The forecast office writes it for a point, twice a day or more. The tiles give each day and night with its high or low and the chance of precipitation; the detailed forecast below them gives the office’s own words. “About this forecast” says when it was issued and from which products it was read.'],
    ['The hourly graph and the tabular forecast','They show the forecast hours the office published: every three hours for two and a half days, then every six. A chance of precipitation covers twelve hours, not one. Sky cover is published as a class, so it is shown as the range the class stands for: few clouds are 5 to 25 percent of the sky, overcast 87 to 100.'],
    ['A watch, a warning, an advisory','A watch says a hazard is possible: get ready. A warning says it is happening or very likely: act. An advisory is for less serious conditions that still need care.'],
    ['The codes at the head of a product','“COZ034-181200-” names the forecast zones and the time the text expires (the 18th at 12:00 UTC). “/O.NEW.KBOU.WS.W.0012.261218T0600Z-261219T1200Z/” is the event code: new, continued or cancelled; the office; the hazard and its level (a winter storm warning); the event’s number; and its start and end in UTC.'],
    ['A station report (METAR)','“KDEN 180253Z 31011KT 10SM FEW090 02/M08 A3012” is Denver on the 18th at 02:53 UTC: wind from 310 degrees at 11 knots, ten miles’ visibility, a few clouds at 9,000 feet, 2 °C with a dew point of −8, and the altimeter at 30.12 inches.']].map(([t,x])=>panel(t,t,el('p',{},x))),
  panel('NWS Education','What the weather service’s education site lists',offerList([['JetStream','/education/jetstream'],['Student Opportunities and Careers','/about/careers'],['Citizen Science','/education/citizen-science'],['Educator Resources','/education/resources'],['Data Resources for the Classroom','/current'],['Weather Safety/Other Resources','/safety'],['Outreach Activities and Materials','/education/outreach'],['Videos','/education/videos'],['Connect with the NWS','/offices']])));
// A list of dated items up to the clock, a few at a time.
function datedList(ui,items,few,draw,none){
  const today=isoToWall(aux(ui).now||'2999-01-01T00:00:00Z',accountZone(ui)).slice(0,10),mine=items.filter(x=>x.date<=today),box=el('div',{});let shown=few;
  const paint=()=>box.replaceChildren(...(mine.length?[el('ul',{class:'rs-dated'},mine.slice(0,shown).map(x=>el('li',{},el('time',{datetime:x.date},dayOf(x.date)),el('div',{},draw(x))))),mine.length>shown?el('div',{class:'rs-more-row'},button('Show more',()=>{shown+=few*2;paint();}),el('small',{class:'rs-muted'},' '+(mine.length-shown)+' older')):'']:[el('p',{class:'rs-muted'},none)]));
  paint();return box;
}
const newsPage=ui=>sitePage(ui,'National Weather News',['News'],panel('News around NOAA','News Around NOAA',later(async()=>datedList(ui,(await infoFile('weather-gov')).news,6,x=>[el('strong',{},x.title),x.text?el('p',{},x.text):null],'No news yet.'))),
  productSection(ui,{type:'PMDSPD'},'Short range forecast discussion','No discussion is available.'),panel('Hazardous weather outlooks','Hazardous weather outlooks of the offices',later(async()=>productLinks(ui,(await productList(ui,{type:'HWO'})).filter(p=>p.is_latest),'None is available.'))),
  el('p',{class:'rs-muted'},'The news is that of weather.gov/news: its headline and first lines, by date.'));
const officesPage=ui=>sitePage(ui,'Forecast Offices',['About','Forecast Offices'],el('p',{},'The offices whose forecasts are on this site. The weather service has 122 forecast offices; a click on the map of the front page outside these areas lists the alerts of the state.'),
  el('div',{class:'rs-scroll'},el('table',{class:'rs-grid rs-officetable'},el('thead',{},el('tr',{},['Office','Address','Forecast points'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},(aux(ui).offices||[]).map(o=>el('tr',{'data-office':o.id},el('td',{},pageLink(o.name,'/'+o.id.toLowerCase()),el('br'),el('small',{class:'rs-muted'},o.issuer)),el('td',{},o.address||'—',el('br'),el('small',{},o.phone||'')),
    el('td',{},o.places.flatMap((p,i)=>[i?', ':'',go(p.name,placeHref(p.id),()=>openPlace(ui,p.id))]))))))));
const CENTERS=[['Weather Prediction Center',[['Short range discussion','/news'],['Extended discussion','/forecast/long-range'],['Surface analysis','/current/surface'],['Forecast chart','/forecast/chart'],['Excessive rainfall','/forecast/rainfall'],['Heavy snow and icing','/forecast/winter']]],['Storm Prediction Center',[['Convective outlooks','/forecast/severe'],['Fire weather outlooks','/forecast/fire']]],['National Hurricane Center',[['Tropical weather outlooks','/forecast/hurricanes']]],['Climate Prediction Center',[['6 to 10 and 8 to 14 day outlooks','/forecast/long-range?day=6-14'],['Monthly and seasonal outlooks','/forecast/climate'],['UV index','/forecast/uv']]],
  ['Space Weather Prediction Center',[['3-day space weather forecast','/forecast/space']]],['Aviation Weather Center',[['Convective SIGMETs','/forecast/aviation']]],['Ocean Prediction Center',[['Offshore and high seas forecasts','/forecast/marine']]],['Environmental Modeling Center',[['Guidance from its models','/information/models']]],['NCEP Central Operations',null,'Runs the computers and sends out the other centers’ products; it writes no forecast of its own.']];
const centersPage=ui=>sitePage(ui,'National Centers',['About','National Centers'],el('table',{class:'rs-grid rs-hub'},el('tbody',{},CENTERS.map(([name,links,what])=>el('tr',{},el('td',{},links?pageLink(name,links[0][1]):name),el('td',{},links?links.flatMap(([l,to],i)=>[i?' · ':'',pageLink(l,to)]):what))))),el('p',{class:'rs-muted'},'The tsunami warning centers are the weather service’s as well: ',pageLink('Tsunami messages','/forecast/tsunami'),'.'));
const GLOSSARY=[['Advisory','A product for hazardous weather less serious than a warning’s.'],['AFD','Area forecast discussion: the forecasters’ reasoning, in their own words.'],['Altimeter','The pressure an aircraft’s altimeter is set to, in inches of mercury.'],['BKN, FEW, OVC, SCT','Clouds that cover five to seven eighths of the sky, one or two, all of it, and three or four.'],['CF6 and CLI','A station’s climate data for the month, and its report for the day.'],['Dew point','The temperature to which air must cool for its water to condense: the higher, the more humid.'],
  ['Forecast zone','A part of a county, or several counties, with much the same weather. Most products are written for zones.'],['GFS MOS','Statistics worked out from the Global Forecast System model for an airport.'],['Gust','A brief peak of the wind above its average speed; shown only where one was forecast or reported.'],['Heat index','How hot it feels with the humidity.'],['HWO','Hazardous weather outlook: the hazards of the next week for an office’s area.'],['Issuance','One forecast, as issued at one time; a newer one replaces it.'],['METAR','An airport’s routine weather report.'],
  ['PFM','Point forecast matrices: an office’s forecast for its points as a table, which the hourly pages show.'],['PoP','Probability of precipitation: the chance of a hundredth of an inch or more in the period.'],['Statement','A product that follows up a warning or tells of less urgent conditions.'],['TAF','Terminal aerodrome forecast: the forecast for the five miles around an airport.'],['UGC','The line of zone or county codes at the head of a product.'],['UTC','Universal time, seven hours ahead of Mountain Standard Time.'],['VTEC','The code of an event: its action, office, hazard, number, start and end.'],
  ['Warning','A hazard is happening, or very likely: act now.'],['Watch','A hazard is possible: be ready. (A watch of your own, under My Rainshadow, is something else: a window of time this site checks for you.)'],['Wind chill','How cold it feels with the wind.'],['ZFP','Zone forecast product: an office’s forecast in words, which the detailed forecast shows.']];
const glossaryPage=ui=>sitePage(ui,'Glossary',['About','Glossary'],el('dl',{class:'rs-glossary'},GLOSSARY.flatMap(([t,d])=>[el('dt',{},t),el('dd',{},d)])));
// The four pages the foot of every page links to.
const NOTES={
  disclaimer:['Disclaimer',['Rainshadow is an independent site. It is not run by the weather service or any other agency, and none of them has reviewed it.','The forecasts, reports, alerts and text products are the weather service’s and the air-quality forecasts AirNow’s, shown as they were issued. A page here can be later than its source: when life or property is at stake, go by the weather service itself, by your local officials, or call 911.']],
  quality:['Information Quality',['A value stands here only where its source published one, in the source’s own unit and at its own hour. Nothing is filled in between two hours, and a dash means that none was published.','Station reports are preliminary: they are shown as the station sent them. The humidity, wind chill and heat index beside one are worked out from it by the weather service’s formulas. Air-quality forecasts are preliminary too.','An alert’s text, times and area are those of its product. The products do not state a severity, urgency and certainty; those three follow from the kind of alert.','Radar and satellite pictures are the national composites of the time printed on them, and the maps of hazards show the zones each alert names.']],
  privacy:['Privacy Policy',['What you tell this site it keeps for your account alone: your places with their names and alert rules, your watches, the alerts you acknowledged, the notices written to you and your settings. You see and change them under My Rainshadow.','“Remember Me” in the green box adds the place you typed to your places. If you ask for them in the settings, copies of your notices also go to your own mailbox.','No page here loads anything from another site.']]};
const notePage=key=>ui=>sitePage(ui,NOTES[key][0],['About',NOTES[key][0]],...NOTES[key][1].map(x=>el('p',{class:'rs-prose'},x)));
const helpPage=ui=>sitePage(ui,'Help',['About','Help'],panel('Location help','Finding a forecast',locationHelp(ui,false)),
  panel('Maps','The maps',el('p',{},'Each color of the hazard map is one kind of alert, named in the list below the map; where several overlap, the most urgent is drawn. A click on the map of the front page opens the forecast office of that area, or the alerts of the state where the office is not on this site; a click on an office’s map opens the nearest forecast point.')),
  panel('Forecast pages','The forecast pages',el('p',{},'A forecast point has its forecast as tiles and in words, an hourly graph, the same hours as a table, and the last three days of its station’s reports. The forecast offices write their hours three apart for about two and a half days and six apart after that, and the graph and the table have those hours only. Words such as dew point or PoP are in the ',pageLink('glossary','/about/glossary'),'.')),
  panel('My Rainshadow','My Rainshadow',el('p',{},'Places you save, with a rule for the alerts you want to hear of, windows of time that are checked against the forecast for you, and the notices that follow are under ',pageLink('My Rainshadow','/places'),'.')));
const aboutPage=ui=>{const a=aux(ui),points=(a.offices||[]).reduce((n,o)=>n+o.places.length,0);return sitePage(ui,'About Rainshadow',['About'],
  panel('What this is','What this is',el('p',{},'Rainshadow shows the weather service’s forecasts, reports, alerts and text products for '+points+' forecast points of '+(a.offices||[]).length+' forecast offices, laid out as the weather service lays out its own site, and keeps your places, watches and notices apart under My Rainshadow. It is not a government site and is not run by the weather service.'),
    el('p',{},'Every value and every text is a published record, shown as it was issued, but for the humidity, wind chill and heat index worked out from a station’s report; nothing is filled in between, and where something is not available its place says so. Times are in each place’s own zone.')),
  menuTable('About'),
  panel('Sources and credits','Sources and credits',el('ul',{class:'rs-credits'},[['Forecasts, alerts, text products, station reports, offices, zones and forecast icons','National Weather Service (public domain), in part as archived by the Iowa Environmental Mesonet of Iowa State University'],['Radar mosaics','National Weather Service radars; mosaics by the Iowa Environmental Mesonet'],['Satellite pictures','NOAA GOES satellites; composites by the Iowa Environmental Mesonet'],['Air-quality forecasts','AirNow (U.S. EPA), the Bay Area Air District and the National Park Service; preliminary data'],['Drought classes','U.S. Drought Monitor: National Drought Mitigation Center at the University of Nebraska-Lincoln, U.S. Department of Agriculture and NOAA'],['News, notices, statistics and the titles of brochures','weather.gov (public domain), as of 27 December 2026'],['Topographic maps','U.S. Geological Survey, The National Map (public domain)'],
    ['State and county lines','U.S. Census Bureau (public domain)'],['Neighboring countries','Natural Earth (public domain)'],['Towns','GeoNames, geonames.org (CC BY 4.0)'],['ZIP codes','U.S. Census Bureau, ZIP Code Tabulation Areas (public domain)']].map(([w,c])=>el('li',{},el('b',{},w),': '+c+'.')))));};
// The site's own search: forecast points, pages, the products held and the alerts in effect whose names have the words.
function findPage(ui,q){
  const text=(q.get('q')||'').trim(),input=el('input',{type:'search','data-field':'site-search',maxlength:'100','aria-label':'Search for',value:text}),form=el('form',{class:'rs-find rs-sitesearch',role:'search','aria-label':'Search this site'},el('label',{},'Search For'),el('div',{class:'rs-find-row'},input,el('button',{type:'submit'},'Go')));
  form.addEventListener('submit',e=>{e.preventDefault();openPage(ui,'/find'+query({q:input.value.trim()})).catch(ui.error);});
  const has=s=>text.toLowerCase().split(/\s+/).every(w=>String(s).toLowerCase().includes(w));
  return sitePage(ui,'Search',['Search'],form,text?later(async()=>{
    const [places,list,hz]=await Promise.all([ui.call(TOOL.search,{query:text,limit:10}),productList(ui,{}),nationalHazards(ui)]),pages=MENU.flatMap(([n,h,items])=>[[n,h],...(items||[]).map(([l,to])=>[l,to])]).filter(([l,to],i,all)=>to&&has(l+' '+(HUB[to]||''))&&all.findIndex(x=>x[1]===to)===i);
    const products=list.filter(p=>p.is_latest&&has([p.name,p.title,p.issuer,p.type,p.station].join(' '))).slice(0,20),alerts=hz.hazards.filter(h=>has(h.event)),part=(title,items)=>items.length?panel(title,title,el('ul',{class:'rs-placelinks'},items.map(x=>el('li',{},x)))):null;
    const out=[part('Forecast points',places.places.map(p=>[go(p.name+', '+p.region,placeHref(p.id),()=>openPlace(ui,p.id)),p.match?el('small',{},'The nearest forecast point to '+p.match.text):null])),part('Pages',pages.map(([l,to])=>pageLink(l,to))),part('Alerts in effect',alerts.map(h=>pageLink(h.event,'/alerts?event='+encodeURIComponent(h.event)))),
      part('Text products',products.map(p=>pageLink(productLabel(p)+' · '+p.issuer+' · '+when(p.issued_at,zoneOfProduct(ui,p)),'/products/'+p.id)))].filter(Boolean);
    return out.length?out:el('p',{class:'rs-muted'},'Nothing here matches “'+text+'”.');
  }):el('p',{class:'rs-muted'},'Search the forecast points, the pages, the text products and the alerts in effect.'));
}
// A text product on its own page, as the weather service's product page prints one: its versions as numbers, the newest
// first, then the text as issued; /products lists them all.
function productPage(ui,id){
  return siteFrame(ui,'rs-sitepage rs-textproduct',null,null,later(async()=>{
    const p=await productOf(ui,id).catch(e=>{if(e.code==='not_found')return null;throw e;});
    return productBody(ui,p,empty('No such product','This text product is not on this site.',pageLink('All text products','/products')));
  }));
}
function productBody(ui,p,none){
    if(!p)return none;
    const o=officeOf(ui,p.office_id);
    return [el('div',{class:'rs-intro'},el('h1',{},productLabel(p)),o?crumbs(pageLink(o.name,'/'+o.id.toLowerCase()),p.name):crumbs('National centers',p.name)),
      el('p',{class:'rs-versions'},'Versions: ',...p.versions.flatMap((v,i)=>[i?' ':'',v.id===p.id?el('b',{'aria-current':'true'},String(i+1)):pageLink(String(i+1),'/products/'+v.id)]),' (1 is the latest) · issued '+when(p.issued_at,zoneOfProduct(ui,p))+' by '+p.issuer+' · ',pageLink('Product list','/products'+query({office:p.office_id}))),
      p.note?el('p',{class:'rs-muted'},'Shown in part: '+p.note):null,printed(p)];
}
function productsPage(ui,q){
  const o=officeOf(ui,q.get('office')),type=q.get('type')||'',pick=el('select',{'aria-label':'Issued by','data-field':'office'},el('option',{value:''},'Every office and center'),(aux(ui).offices||[]).map(x=>el('option',{value:x.id,...(x.id===o?.id?{selected:''}:{})},x.name)));
  pick.addEventListener('change',()=>openPage(ui,'/products'+query({office:pick.value,type})).catch(ui.error));
  // One type of one office is its latest product itself, as the weather service's product links open.
  if(o&&type)return siteFrame(ui,'rs-sitepage rs-textproduct',null,null,later(async()=>productBody(ui,await latestProduct(ui,{office_id:o.id,type}),el('div',{},el('div',{class:'rs-intro'},el('h1',{},'Text Products: '+o.name),crumbs(pageLink(o.name,'/'+o.id.toLowerCase()),'Text Products')),
    el('p',{class:'rs-muted'},'No product of this type is available for '+o.name+'.'),pageLink('The products of '+o.name,'/products?office='+o.id)))));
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
const INFO={'/information/wireless-alerts':['Information','Wireless Emergency Alerts',ui=>hazardsLike(ui,'Warnings of these kinds in effect now',/^(Tornado|Tsunami|Hurricane|Typhoon|Storm Surge|Extreme Wind|Dust Storm|Snow Squall|Severe Thunderstorm|Flash Flood) Warning$/,'No such warning is in effect.')],
  '/information/brochures':['Information','Brochures',ui=>later(async()=>[el('p',{class:'rs-prose'},'The leaflets, flyers and posters that weather.gov offers to print, by hazard. They are PDF files of that site; what they advise is under ',pageLink('Weather Safety','/safety'),' here.'),...(await infoFile('weather-gov')).brochures.map(b=>panel(b.topic,b.topic,el('ul',{class:'rs-bullets rs-columns'},b.titles.map(t=>el('li',{},t)))))])],
  '/information/weather-ready-nation':['Information','Weather-Ready Nation'],'/information/cooperative-observers':['Information','Cooperative Observers'],'/information/gis':['Information','GIS Data Portal'],
  '/information/statistics':['Information','Damage, Fatality and Injury Statistics',ui=>statistics(ui)],'/information/weather-radio':['Information','NOAA Weather Radio',ui=>radioCodes(ui)],'/information/publications':['Information','Publications'],
  '/information/skywarn':['Information','SKYWARN Storm Spotters'],'/information/stormready':['Information','StormReady'],'/information/tsunamiready':['Information','TsunamiReady'],
  '/information/service-changes':['Information','Service Change Notices',ui=>later(async()=>[el('p',{class:'rs-prose'},'What the weather service proposes or changes in its products and services, newest first: public information statements (PNS) and service change notices (SCN), by number and title, as weather.gov/notification lists them.'),datedList(ui,(await infoFile('weather-gov')).notices,30,x=>[el('strong',{},x.id),' ',x.title],'No notice yet.')])],
  '/information/api':['Information','NWS API'],'/past/certified':['Past Weather','Certified Weather Data'],'/about/careers':['About','Careers'],'/about/social-media':['About','Social Media',ui=>socialMedia(ui)],'/about/transformation':['About','NWS Transformation'],'/about/foia':['About','Freedom of Information Act'],
  '/education/jetstream':['Education','JetStream'],'/education/citizen-science':['Education','Citizen Science'],'/education/resources':['Education','Educator Resources'],'/education/outreach':['Education','Outreach Activities and Materials'],'/education/videos':['Education','Videos']};
const infoPage=path=>ui=>{const [parent,title,more]=INFO[path];return sitePage(ui,title,[parent,title],later(async()=>((await infoFile('pages'))[path]||[]).map(infoBlock)),more?.(ui));};
// Deaths by hazard in each year, and the damage, as the weather service's yearly table has them.
const statistics=ui=>later(async()=>{
  const {columns,years,average}=(await infoFile('weather-gov')).fatalities,now=Number(String(aux(ui).now||'').slice(0,4))||9999,rows=years.filter(y=>y[0]<now).reverse(),cell=(v,i)=>i===columns.length-2?'$'+Math.round(v).toLocaleString('en-US'):v.toLocaleString('en-US');
  return [el('p',{class:'rs-prose'},'People killed by each kind of weather in the United States, by year, and the damage in millions of dollars, from Storm Data, which the forecast offices compile. The figures of the last year are preliminary.'),
    el('div',{class:'rs-scroll'},el('table',{class:'rs-grid rs-statistics'},el('thead',{},el('tr',{},['Year',...columns].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},rows.map(([y,...v])=>el('tr',{},el('th',{scope:'row'},String(y)),v.map((x,i)=>el('td',{},cell(x,i))))),rows[0]?.[0]===2025?el('tr',{class:'rs-average'},el('th',{scope:'row'},'10-year average'),average.map((x,i)=>el('td',{},cell(x,i)))):null))),
    el('p',{class:'rs-muted'},'From weather.gov/hazstat, “81-Year List of Severe Weather Fatalities”. Deaths in a hurricane that its wind did not cause count under the flood, tornado or surge that did.')];
});
// The six-digit code a weather radio needs for a county: 0, the state's number, the county's.
const STATE_NUMBER={AZ:'04',CA:'06',CO:'08',CT:'09',DC:'11',FL:'12',IL:'17',MD:'24',NJ:'34',NY:'36',TX:'48',VA:'51',WA:'53'};
const radioCodes=ui=>!(aux(ui).offices||[]).length?null:panel('County codes','County codes for the forecast points of this site',later(async()=>{
  const lists=await Promise.all((aux(ui).offices||[]).map(async o=>({o,places:(await officeNow(ui,o.id)).points.map(x=>x.place)})));
  return el('table',{class:'rs-grid rs-samecodes'},el('thead',{},el('tr',{},['Forecast office','Forecast point','County','Code'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},lists.flatMap(({o,places})=>places.map((p,i)=>{const c=(p.zone_ids||[]).map(z=>/^([A-Z]{2})C(\d{3})$/.exec(z)).find(Boolean);return el('tr',{},el('td',{},i?'':pageLink(o.name,'/'+o.id.toLowerCase())),el('td',{},p.name),el('td',{},p.region),el('td',{},c&&STATE_NUMBER[c[1]]?'0'+STATE_NUMBER[c[1]]+c[2]:'—'));}))));
}));
const ACCOUNTS={MTR:['NWSBayArea','NWSBayArea','NWSBayArea'],BOU:['NWSBoulder','NWSBoulder','NWSBoulder'],SEW:['NWSSeattle','NWSSeattle','NWSSeattle'],LOX:['NWSLosAngeles','NWSLosAngeles','NWSLosAngeles'],PSR:['NWSPhoenix','NWSPhoenix','NWSPhoenix'],FWD:['nwsfortworth','NWSDallasFortWorth','NWSFortWorth'],LOT:['NWSChicago','NWSChicago','NWSChicago'],OKX:['NWSNewYorkNY','NWSNewYorkNY','NWSNewYorkNY'],LWX:['NWS_BaltWash','NWSBaltWash','NWSBaltWashDC'],MFL:['NWSMiami','NWSMiami','NWSMiami']};
const socialMedia=ui=>el('div',{class:'rs-scroll'},el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Forecast office','X','Facebook','YouTube'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},(aux(ui).offices||[]).map(o=>el('tr',{},el('td',{},pageLink(o.name,'/'+o.id.toLowerCase())),(ACCOUNTS[o.id]||['—','—','—']).map((x,i)=>el('td',{},x==='—'?x:(i?'':'@')+x)))))));
// The day on one page, as weather.gov's Daily Briefing: each chart or outlook has its page here.
const BRIEFING=[['National charts',[['Surface analysis, now','/current/surface'],['National forecast chart, tomorrow','/forecast/chart'],['Current hazards','/alerts']]],['Severe weather outlooks',[['Day 1','/forecast/severe'],['Day 2','/forecast/severe?day=2'],['Day 3','/forecast/severe?day=3'],['Days 4 to 8','/forecast/severe?day=4']]],['Excessive rainfall',[['Days 1 to 3','/forecast/rainfall']]],['Tropical outlooks',[['Atlantic and Eastern Pacific','/forecast/hurricanes']]],
  ['Fire weather outlooks',[['Day 1','/forecast/fire'],['Day 2','/forecast/fire?day=2'],['Days 3 to 8','/forecast/fire?day=3']]],['Heat and winter',[['Heavy snow and icing','/forecast/winter'],['HeatRisk',null,'Published as maps only; the heat warnings and advisories in effect are under Current hazards.'],['Winter Storm Severity Index',null,'Published as maps only.']]],['Drought',[['U.S. Drought Monitor','/forecast/drought']]],['Long range outlooks',[['Days 3 to 7','/forecast/long-range'],['Days 6 to 14','/forecast/long-range?day=6-14'],['Month and seasons','/forecast/climate']]],
  ['Water, sun and sea',[['Rivers and lakes','/forecast/rivers'],['UV index','/forecast/uv'],['Space weather','/forecast/space'],['Tsunami messages','/forecast/tsunami']]]];
const briefingPage=ui=>sitePage(ui,'Daily Briefing',['Information','Daily Briefing'],later(async()=>{const {headline,text}=await nationalHeadline(ui);return panel('The nation today',headline||'The nation today',el('p',{},text||'No short range discussion is available.'),pageLink('Read the discussion','/news'));}),el('div',{class:'rs-briefing'},BRIEFING.map(([t,items])=>panel(t,t,offerList(items)))));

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
function chartPage(ui,q,path,type,title,trail,about,none){
  return sitePage(ui,title,trail,later(async()=>{
    const p=await latestProduct(ui,{type}),charts=p?codedChart(p.text):[];if(!p)return el('p',{class:'rs-muted'},none);
    const sent=panel('As coded','The chart as the center sends it',el('p',{class:'rs-muted'},p.issuer+' · issued '+when(p.issued_at,accountZone(ui))+' · ',pageLink('Open the product','/products/'+p.id)),printed(p));
    if(!charts.length)return [el('p',{},'The newest message has no positions to draw.'),sent];
    const chart=charts.find(c=>String(c.hours)===q.get('hours'))||charts[0],valid=chartTime(chart,p.issued_at),tz=accountZone(ui),name=c=>{const t=chartTime(c,p.issued_at);return when(t,tz)+' '+zoneName(tz,t);};
    return [charts.length>1?el('p',{class:'rs-daychoice'},charts.flatMap((c,i)=>[i?' | ':'',c===chart?el('b',{'aria-current':'true'},name(c)):pageLink(name(c),path+query({hours:c.hours}))])):null,el('h2',{class:'rs-titlebar'},'Valid '+name(chart)+' ('+stamp(valid)+')'),chartMap(chart,title+': '+[...chart.highs.map(h=>'high '+(h.pressure||'')),...chart.lows.map(l=>'low '+(l.pressure||''))].map(t=>t.trim()).join(', ')),chartKey(),el('p',{class:'rs-prose'},about),sent];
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
const PAGES={...Object.fromEntries(Object.keys(INFO).map(k=>[k,infoPage(k)])),'/information/briefing':briefingPage,'/current/surface':surfacePage,'/current/upper-air':upperAirPage,'/current/marine':marineReportsPage,'/current/precipitation':precipitationPage,
  '/forecast/chart':forecastChartPage,'/forecast/rainfall':rainfallPage,'/forecast/winter':winterPage,'/forecast/uv':uvPage,'/forecast/tsunami':tsunamiPage,'/forecast/drought':droughtPage,'/forecast':forecastHub,'/forecast/graphical':graphicalPage,'/forecast/aviation':aviationPage,'/forecast/marine':marinePage,'/forecast/rivers':riversPage,'/forecast/hurricanes':hurricanePage,'/forecast/severe':severePage,'/forecast/fire':firePage,'/forecast/sun':sunPage,'/forecast/long-range':longRangePage,'/forecast/climate':climatePage,'/forecast/space':spacePage,
  '/radar':(ui,q)=>skyPage(ui,q,'radar'),'/satellite':(ui,q)=>skyPage(ui,q,'satellite'),'/current':currentPage,'/air':airPage,'/past':pastPage,'/safety':safetyPage,'/information':informationPage,'/information/models':modelsPage,'/education':educationPage,'/news':newsPage,'/about':aboutPage,'/about/centers':centersPage,'/about/glossary':glossaryPage,'/about/help':helpPage,'/about/disclaimer':notePage('disclaimer'),'/about/quality':notePage('quality'),'/about/privacy':notePage('privacy'),'/offices':officesPage,'/find':findPage,'/products':productsPage};
function otherPage(ui){
  const u=new URL(state.page||'/',location.origin),path=u.pathname,office=/^\/[a-z]{3}$/i.test(path)?officeOf(ui,path.slice(1)):null;
  if(office)return officePage(ui,office);
  if(path.startsWith('/products/'))return productPage(ui,decodeURIComponent(path.slice(10)));
  return PAGES[path]?PAGES[path](ui,u.searchParams):sitePage(ui,'Page not found',['Not found'],el('p',{},'There is no page at '+path+'.'),pageLink('Go to the front page','/'));
}

// ---- the account's watches and notices ------------------------------------------------------------------------------
function watchList(ui){
  const a=aux(ui),all=a.watches||[];
  const filter=select('state',[['','Open and ended'],['open','Open'],['closed','Ended or cancelled']],state.watchFilter);filter.setAttribute('aria-label','Watches shown');
  filter.addEventListener('change',()=>{state.watchFilter=filter.value;state.closedShown=10;ui.navigate('watches').catch(ui.error);});
  const items=all.filter(w=>!state.watchFilter||(state.watchFilter==='open')===openWatch(w));
  setCount(items.length);
  const page=el('div',{class:'rs-listpage rs-watches-page'});
  page.append(el('div',{class:'rs-intro'},el('h2',{},'My watches'),el('p',{},'A watch checks a saved place and a time window against the forecast and alerts, and writes a notice when its result changes.'),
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
  page.append(el('div',{class:'rs-intro'},el('h2',{},'My notices'),el('p',{},'What Rainshadow told you: an alert that matched a saved place, or a watch whose result changed.'),el('div',{class:'rs-toolbar'},kind,st)));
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
  const table=el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Source','Kind','Issuances','Latest'].map(h=>el('th',{scope:'col'},h)))),
    el('tbody',{},sources.map(s=>el('tr',{'data-source-id':s.id},el('td',{},el('strong',{},s.name),s.is_default?[' ',chip('Your default','good')]:null),el('td',{},s.kind==='air_quality'?'Air quality':'Weather'),el('td',{},String(s.issuance_count)),
      el('td',{},s.latest_issued_at?s.kind==='air_quality'?issuedDay(s.latest_issued_at,tz):when(s.latest_issued_at,tz):'—')))));
  return el('div',{class:'rs-scroll'},table);
}

// ---- record pages --------------------------------------------------------------------------------------------
function emptyView(ui){
  if(ui.section==='home'||ui.section==='page'||opening)return el('div');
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
  section='places';syncRoute();footOffice(officeOf(ui,place.office_id));
  if(m==='graph')return graphView(place,ui);
  if(m==='table')return tableView(place,ui);
  if(m==='history')return historyView(place,ui);
  if(m==='text')return textView(place,ui);
  if(m==='air')return airView(place,ui);
  return forecastView(place,ui);
}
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
function forecastView(place,ui){
  const a=aux(ui),saved=savedPlace(ui,place.id),tz=place.timezone,name=place.name,office=officeOf(ui,place.office_id),oq=office?'?office='+office.id:'';
  const page=el('article',{class:'rs-page rs-place','data-place-id':place.id,...(saved?{}:{'data-unsaved':''})});
  // What stands beside the forecast (the headline, the small pictures) is read after the forecast itself.
  let first;const forecastIn=new Promise(r=>{first=r;});
  page.append(el('div',{class:'rs-toprow rs-pointtop'},el('div',{class:'rs-pointfind'},findBox(ui),el('div',{class:'rs-localoffice'},el('p',{},'Your local forecast office is'),el('h2',{},office?pageLink(office.name,'/'+office.id.toLowerCase()):place.office||'not named'),
    state.found?.id===place.id?el('p',{class:'rs-found'},'Showing '+name+', the nearest forecast point to '+state.found.text+'.'):null)),newsBox(ui,forecastIn)));
  const hazards=el('div',{class:'rs-hazardslot'});
  const {weather,source_id}=forecastArgs(ui,place);
  const sourcePick=select('source',weather.map(s=>[s.id,s.name+(s.id===a.preferences?.default_source_id?' (your default)':'')]),source_id);
  sourcePick.setAttribute('aria-label','Forecast source');
  const issuancePick=el('select',{'aria-label':'Issuance','data-field':'issuance',id:'issuance'},el('option',{value:''},'Latest'));
  const made=el('p',{class:'rs-muted rs-madefrom'}),banner=el('div');
  const loading=()=>el('p',{class:'rs-muted'},'Loading…');
  const nowBody=el('div',{class:'rs-body'},loading()),dailyBody=el('div',{class:'rs-body rs-dailybody'},loading()),detailBody=el('div',{class:'rs-body'},loading()),about=el('div',{},loading());
  const st=place.station,known=saved?.label&&saved.label!==name?' ('+saved.label+')':'';
  page.append(hazards,banner,
    el('section',{class:'rs-panel rs-nowpanel','aria-label':'Current conditions'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Current conditions at'),st?st.name+' ('+st.id+')':name,
      st?.lat!=null?el('small',{class:'rs-stationpos'},el('b',{},'Lat: '),num(Math.abs(st.lat),5)+'°'+(st.lat<0?'S':'N')+' ',el('b',{},'Lon: '),num(Math.abs(st.lon),5)+'°'+(st.lon<0?'W':'E')+' ',el('b',{},'Elev: '),num(st.elevation_m*3.28084,0)+'ft.'):null),nowBody),
    el('section',{class:'rs-panel','aria-label':'Daily forecast'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Extended Forecast for'),name+known),dailyBody));
  // The other forecasts and pages of the point, as the weather service lists them; what is not held keeps its line and says why.
  const zone=(place.zone_ids||[]).find(z=>/Z/.test(z)),off=(label,why)=>el('span',{class:'rs-off',title:why},label,el('small',{},why));
  const discussion=office?.product_types.some(t=>t.type==='AFD')?pageLink('Forecast Discussion','/products?office='+office.id+'&type=AFD'):off('Forecast Discussion','None is available for this office.');
  const more=panel('Additional forecasts and information','Additional Forecasts and Information',el('div',{class:'rs-links rs-links-cols rs-links-three'},
    modeLink(ui,place,'text','Zone Area Forecast'+(zone?' for '+zone:'')),modeLink(ui,place,'graph','Hourly Weather Forecast Graph'),modeLink(ui,place,'air','Air Quality Forecasts'),
    discussion,modeLink(ui,place,'table','Tabular Forecast'),pageLink('Units: '+(a.preferences?.units==='metric'?'metric':'U.S. customary'),'/settings'),
    modeLink(ui,place,'text','Text Only Forecast'),modeLink(ui,place,'history','3 Day History'),pageLink('NWS Office Map',office?'/'+office.id.toLowerCase():'/offices'),
    pageLink('Sunrise and Sunset','/forecast/sun?place='+encodeURIComponent(place.id)),pageLink('Daily Climate Reports','/past'+oq),pageLink('River Stage Summary','/forecast/rivers'+oq)));
  const aboutPanel=panel('About this forecast','About this Forecast',about,el('div',{class:'rs-about-pick'},field('Forecast from',sourcePick),field('Issued',issuancePick)),made);
  const thumb=(label,href,read)=>{const l=pageLink(null,href,{class:'rs-thumb'});l.append(el('span',{class:'rs-thumbpic'},later(async()=>{await forecastIn;return read();},{class:'rs-thumbmap'})),el('span',{},label));return l;};
  const soon=(k,unit)=>async()=>valueMap(ui,office,new Map((await officeNow(ui,office.id)).points.map(x=>{const d=x.days.find(d=>d[k]!=null);return [x.place.id,d?num(d[k],0)+unit:null];}).filter(([,v])=>v!=null)),k==='high'?'High temperature':'Chance of precipitation');
  const group=(title,...kids)=>el('div',{class:'rs-resgroup'},el('h4',{},title),...kids);
  // The graph's first three panels as a small picture, as the weather service's page shows them, a link to the graph.
  const smallGraph=modeLink(ui,place,'graph','');smallGraph.classList.add('rs-smallgraph');smallGraph.setAttribute('aria-label','Hourly Weather Forecast Graph');
  smallGraph.append(later(async()=>{await forecastIn;const {args}=forecastArgs(ui,place),now=Date.parse(a.now),r=await ui.call(TOOL.hourly,{...args,...(args.issuance_id||!a.now?{}:{end:new Date(Math.floor(now/3600000)*3600000+48*3600000).toISOString()}),limit:48});
    if(!r.rows.length)return el('span',{class:'rs-muted'},'This source has no hourly forecast for this place.');const g=hourGraph(r,tz,{small:true});requestAnimationFrame(()=>g.draw());return g.canvas;}));
  const resources=panel('Additional resources','Additional Resources',
    office?group('Radar & Satellite Image',el('div',{class:'rs-resources'},thumb('Radar image','/radar'+oq,()=>skyPicture(ui,'radar',office)),thumb('Satellite image','/satellite'+oq,()=>skyPicture(ui,'satellite',office)))):null,
    group('Hourly Weather Forecast',smallGraph),
    office?group('Graphical Forecast',el('div',{class:'rs-resources'},thumb('High Temperature','/forecast/graphical'+oq+'&show=high',soon('high','°')),thumb('Chance of Precipitation','/forecast/graphical'+oq+'&show=pop',soon('pop_day','%')))):null);
  page.append(el('div',{class:'rs-cols'},
    el('div',{class:'rs-col'},el('section',{class:'rs-panel','aria-label':'Detailed forecast'},el('h3',{class:'rs-panel-head'},'Detailed Forecast'),detailBody),more,accountBox(ui,saved,place)),
    el('div',{class:'rs-col'},el('section',{class:'rs-panel rs-mappanel','aria-label':'Map'},placeMap(place,ui)),aboutPanel,resources)));
  sourcePick.addEventListener('change',()=>{state.source.set(place.id,{source_id:sourcePick.value});syncRoute();fill().catch(ui.error);});
  issuancePick.addEventListener('change',()=>{state.source.set(place.id,{source_id:sourcePick.value,issuance_id:issuancePick.value||undefined});syncRoute();fill().catch(ui.error);});
  let ticket=0;
  async function fill(){
    const mine=++ticket,picked=state.source.get(place.id);let {source_id,args}=forecastArgs(ui,place);
    let [cond,days]=await Promise.all([ui.call(TOOL.conditions,{id:place.id}),ui.call(TOOL.daily,args)]);
    // A point the account's default source does not reach is shown from its forecast office.
    if(!days.issuance&&!picked&&officeSource(ui)!==source_id){source_id=officeSource(ui);args={id:place.id,source_id};sourcePick.value=source_id;days=await ui.call(TOOL.daily,args);}
    if(mine!==ticket||!page.isConnected)return;
    // Those in effect first, then those announced.
    const alerts=openAlerts(ui).filter(x=>x.place_ids.includes(place.id)).map(x=>({...x,timezone:x.timezone||tz})).sort((x,y)=>(x.status==='upcoming')-(y.status==='upcoming'));
    hazards.replaceChildren(...(alerts.length?[hazardPanel(ui,alerts,tz)]:[]));
    const used=days.issuance;page.dataset.issuanceId=used?used.id:'';
    made.replaceChildren(used?.products?.length?'Made from '+used.products.map(p=>'the '+p.title+(p.issued_at?' issued '+when(p.issued_at,tz):'')).join(' and ')+(used.products[0].issuer?', '+used.products[0].issuer:'')+'.':'');
    banner.replaceChildren();
    if(used&&!used.is_latest)banner.append(el('div',{class:'rs-banner','data-tone':'warn','data-earlier':'true'},el('p',{},el('strong',{},'You are looking at an earlier issuance.'),' It was issued '+when(used.issued_at,tz)+'; newer forecasts from this source exist.'),
      el('div',{},button('Show the latest',()=>{state.source.set(place.id,{source_id});syncRoute();fill().catch(ui.error);},true))));
    nowBody.replaceChildren(nowCard(cond,place,[office?pageLink('Local Forecast Office','/'+office.id.toLowerCase()):null,office?pageLink('More Local Wx','/current'+oq):null,modeLink(ui,place,'history','3 Day History'),modeLink(ui,place,'graph','Hourly Weather Forecast')].filter(Boolean)));
    dailyBody.replaceChildren(dayCards(days,alerts.length?hazardTile(ui,alerts[0],tz):null,alerts,tz));
    detailBody.replaceChildren(detailedRows(days));first();
    about.replaceChildren(definition([['Point Forecast',el('span',{},name+(/, /.test(place.region)?' '+place.region.split(', ').pop():''),place.lat!=null?el('br'):null,place.lat!=null?num(Math.abs(place.lat),2)+'°N '+num(Math.abs(place.lon),2)+'°W'+(place.elevation_ft!=null?' (Elev. '+place.elevation_ft+' ft)':''):null)],
      ['Last Update',used?el('span',{'data-issuance':'','data-issuance-id':used.id},when(used.issued_at,tz)+' '+zoneName(tz,used.issued_at)):'—'],
      ['Forecast Valid',used?.first_hour?when(used.first_hour,tz)+' – '+when(used.last_hour,tz):used?.first_date?dayOf(used.first_date)+' – '+dayOf(used.last_date):'—']]));
    // The earlier issuances fill their menu last: nothing above waits for them.
    const list=await allIssuances(ui,place.id,source_id);if(mine!==ticket||!page.isConnected)return;
    issuancePick.replaceChildren(el('option',{value:''},'Latest'+(list[0]?' ('+when(list[0].issued_at,tz)+')':'')),...list.slice(1).map(i=>el('option',{value:i.id},when(i.issued_at,tz))));
    issuancePick.value=(state.source.get(place.id)||{}).issuance_id||'';
    loaded(page);
  }
  fill().catch(e=>{first();ui.error(e);});
  return page;
}
// The account's own hold on the point, apart from the forecast: what it is saved as, its alert rule, its open watches and
// the actions on them. The weather service's page has nothing like it.
function accountBox(ui,saved,place){
  const tz=place.timezone,rule=saved?.alert_rule;
  return el('section',{class:'rs-panel rs-account','aria-label':'My Rainshadow'},el('h3',{class:'rs-panel-head'},pageLink('My Rainshadow','/places')),el('div',{class:'rs-body'},
    el('p',{},saved?['Saved as ',el('strong',{},saved.label||place.name),'. ',rule?.paused?'Alerts are paused for it.':'You are told of '+(CATEGORIES.every(c=>rule.categories.includes(c))?'every alert':'alerts about '+listed(rule.categories.map(c=>c==='other'?'other hazards':words(c).toLowerCase())))+' that '+(CATEGORIES.every(c=>rule.categories.includes(c))?'is ':'are ')+rule.min_severity+' or worse.']:'Not one of your saved places.'),
    saved?.open_watches?later(async()=>el('ul',{class:'rs-placelinks'},(await needWatches(ui)).filter(w=>w.place.id===place.id&&openWatch(w)).map(w=>el('li',{},go(w.label||'Watch','/watches/'+encodeURIComponent(w.id),()=>showWatch(ui,w.id),{'data-watch-id':w.id}),el('small',{},span(w.start,w.end,tz)+' · '+words(w.status)))))):null,
    placeActions(ui,saved,place)));
}
// The office's words for the point's zone as plain text, as the weather service prints a zone forecast.
function textView(place,ui){
  const tz=place.timezone,page=el('article',{class:'rs-page rs-hourly','data-place-id':place.id,'data-mode':'text'});
  page.append(el('div',{class:'rs-inner'},pointLine(place),el('h2',{class:'rs-titlebar'},'Zone Area Forecast'),later(async()=>{
    const {args}=forecastArgs(ui,place),picked=state.source.get(place.id),r=await ui.call(TOOL.daily,picked?args:{id:place.id,source_id:officeSource(ui)}),used=r.issuance,product=used?.products?.find(p=>/zone/i.test(p.title))||used?.products?.[0];
    const ps=periods(r).filter(p=>p.text);if(!ps.length)return el('p',{class:'rs-muted'},'No forecast in words is available for this point.');
    const zones=(place.zone_ids||[]).filter(z=>/Z/.test(z)).slice(0,1);
    return el('pre',{class:'rs-product-text'},[product?.title,product?.issuer||place.office,productTime(product?.issued_at||used.issued_at,tz),'',zones.join('-')+(zones.length?' · ':'')+place.region,'',...ps.map(p=>wrapText('.'+String(p.span||p.name).toUpperCase()+'...'+p.text)),'','$$'].filter(x=>x!==undefined).join('\n'));
  }),otherForecasts(ui,place,'text')));
  loaded(page);
  return page;
}
const pointLine=(place,right=null)=>el('div',{class:'rs-pointline'},el('span',{},el('strong',{},'Point Forecast: '),place.name+', '+place.region,place.lat!=null?el('br'):null,place.lat!=null?num(Math.abs(place.lat),2)+'N '+num(Math.abs(place.lon),2)+'W'+(place.elevation_ft!=null?' (Elev. '+place.elevation_ft+' ft)':''):null),right);
// The links at the foot of a point's other pages.
const otherForecasts=(ui,place,here)=>panel('Additional forecasts and information','Additional Forecasts and Information',el('div',{class:'rs-links rs-links-cols'},[['forecast','7-Day Forecast'],['graph','Hourly Weather Forecast Graph'],['table','Tabular Forecast'],['history','3 Day History'],['text','Zone Area Forecast'],['air','Air Quality Forecasts']].filter(([m])=>m!==here).map(([m,label])=>modeLink(ui,place,m,label+(m==='forecast'?' for '+place.name:'')))));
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
const windOf=(o,unit)=>o.wind==null?'—':o.wind===0?'Calm':(o.wind_dir!=null?compass(o.wind_dir)+' ':o.wind_variable?'Vrbl ':'')+num(o.wind,0)+unit+(o.gust!=null?' G '+num(o.gust,0)+unit:'');
function nowCard(r,place,links=[]){
  const o=r.observation,u=r.units,tz=place.timezone;
  if(!o)return el('p',{class:'rs-muted'},'No observation has been reported for this place.');
  const f=u.temperature==='F',cOf=v=>f?(v-32)*5/9:v,fOf=v=>f?v:v*9/5+32,other=v=>f?num(cOf(v),0)+'°C':num(fOf(v),0)+'°F';
  const rh=humidityOf(o,u),wind=o.wind==null?null:windOf(o,' '+u.wind);
  const rows=[['Humidity',rh!=null?rh+'%':null],['Wind Speed',wind],['Barometer',o.altimeter_inhg!=null?num(o.altimeter_inhg,2)+' in'+(o.pressure_mb!=null?' ('+num(o.pressure_mb,1)+' mb)':''):null],
    ['Dewpoint',o.dewpoint!=null?num(o.dewpoint,0)+'°'+u.temperature+' ('+other(o.dewpoint)+')':null],['Visibility',o.visibility_mi!=null?num(o.visibility_mi,2)+' mi':null],
    ['Last update',when(o.observed_at,tz)]].filter(([,v])=>v!=null);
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
  return el('div',{class:'rs-daysbox'},row,coverageNote(r.coverage,'days',r.rows.length));
}

// The 48 hours of the hourly weather graph and the tabular forecast: the period offered, back and forward by two
// days inside the issuance; the same controls on both pages.
const graphStart=new Map();// place, source and issuance -> the start of the 48 hours shown
// The elements of the hourly pages: the key, its row name, its value as printed, its colour (as the weather service
// colours its tabular forecast) and the check box that shows it. The weather rows are always there for the forecast
// office's forecast, with "--" where none is forecast, as the weather service prints them; any other row only where the
// issuance has the element.
const COVERWORD={S:'SChc',C:'Chc',L:'Lkly',D:'Def',O:'Ocnl',I:'Iso',N:'Num',W:'Wide',A:'Areas',P:'Patchy'};
const COVERLEVEL={S:0,I:0,P:0,C:1,A:1,L:2,N:2,D:3,O:3,W:3};
// The kinds of weather a panel or a row stands for, by the codes of the forecast matrices.
const WEATHER=[['rain','Rain','#008000',['rain','rain_showers','drizzle']],['thunder','Thunder','#cc0000',['tstms']],['snow','Snow','#0000cc',['snow','snow_showers']],['freezing_rain','Freezing Rain','#9900cc',['freezing_rain','freezing_drizzle']],['sleet','Sleet','#cc6600',['sleet']]];
const FOGCODE=/^(PF|F\+?|FG|BR)$/;
const coverOf=(h,codes)=>{let best=null;for(const c of codes){const v=h.wx?.[c];if(v&&(best===null||(COVERLEVEL[v[0]]??1)>(COVERLEVEL[best[0]]??1)))best=v;}return best;};
const OBVIS={F:'Fog',PF:'Patchy Fog','F+':'Dense Fog',FG:'Fog',BR:'Mist',HZ:'Haze',K:'Smoke',BS:'Blowing Snow',BD:'Blowing Dust',BN:'Blowing Sand'};
const PTYPE={R:'Rain',S:'Snow',Z:'Freezing'};
// The wind can be read in another unit than the account's, as the unit menu of the weather service's page offers.
const WINDUNITS=['mph','kt','km/h'],TOKMH={mph:1.609344,kt:1.852,'km/h':1};
const hourly={shown:new Set(['temp','dewpoint','wind_chill','wind','sky','pop','humidity','rain','thunder','snow','freezing_rain','sleet']),wind:null};
const windIn=(v,u)=>v==null?null:v*TOKMH[u.wind]/TOKMH[hourly.wind||u.wind];
const skyRange=h=>h.sky_cover!=null?String(Math.round(h.sky_cover)):h.sky_cover_min!=null?h.sky_cover_min===h.sky_cover_max?String(h.sky_cover_min):h.sky_cover_min+'–'+h.sky_cover_max:h.clouds;
// The hours a value covers ("12 hr" for a 12-hour chance), named once in the row's name.
const spanOf=(rows,k)=>{const hs=[...new Set(rows.map(h=>h[k+'_hours']).filter(Boolean))];return hs.length?', '+hs.join('/')+' hr':'';};
const isOffice=r=>r.source?.id===officeSource(theUi);
function hourRows(r){
  const u=r.units,rows=r.rows,has=k=>rows.some(h=>h[k]!=null),office=isOffice(r),w=hourly.wind||u.wind;
  return [['temp','Temperature (°'+u.temperature+')',h=>num(h.temp,0),'#ff0000','temp',true],['dewpoint','Dewpoint (°'+u.temperature+')',h=>h.dewpoint==null?'':num(h.dewpoint,0),'#009900','dewpoint',has('dewpoint')],
    ['wind_chill','Wind Chill (°'+u.temperature+')',h=>h.wind_chill==null?'':num(h.wind_chill,0),'#0000cc','wind_chill',office||has('wind_chill')],['heat_index','Heat Index (°'+u.temperature+')',h=>h.heat_index==null?'':num(h.heat_index,0),'#ff6600','wind_chill',has('heat_index')],
    ['wind','Surface Wind ('+w+')',h=>h.wind==null?'':num(windIn(h.wind,u),0),'#990099','wind',has('wind')],['dir','Wind Dir',h=>h.wind_from||(h.wind_dir!=null?compass(h.wind_dir):''),'#990099','wind',rows.some(h=>h.wind_from||h.wind_dir!=null)],
    ['gust','Gust',h=>h.gust==null?'':num(windIn(h.gust,u),0),'#990099','wind',office||has('gust')],['sky','Sky Cover (%)',h=>skyRange(h)??'','#0000cc','sky',has('clouds')||has('sky_cover')],
    ['pop','Precipitation Potential (%'+spanOf(rows,'pop')+')',h=>h.pop??'','#996633','pop',has('pop')],['precip','Precipitation Amount ('+u.precipitation+spanOf(rows,'precip')+')',h=>h.precip==null?'':num(h.precip,2),'#996633','pop',has('precip')],
    ['humidity','Relative Humidity (%)',h=>h.humidity==null?'':String(Math.round(h.humidity)),'#006600','humidity',has('humidity')],['thunder_prob','Thunder (%'+spanOf(rows,'thunder')+')',h=>h.thunder_prob??'','#cc0000','thunder',has('thunder_prob')],
    ...WEATHER.map(([key,name,colour,codes])=>[key,name,h=>{const v=coverOf(h,codes);return v?COVERWORD[v[0]]||v:'--';},colour,key,office||rows.some(h=>coverOf(h,codes))]),
    ['fog','Fog',h=>FOGCODE.test(h.wx?.obvis||'')?OBVIS[h.wx.obvis]:'--','#666666','fog',office||rows.some(h=>h.wx?.obvis)],['obvis','Obstructions',h=>h.wx?.obvis&&!FOGCODE.test(h.wx.obvis)?OBVIS[h.wx.obvis]||h.wx.obvis:'--','#666666','fog',rows.some(h=>h.wx?.obvis&&!FOGCODE.test(h.wx.obvis))],
    ['ptype','Precipitation Type',h=>h.wx?.precip_type?PTYPE[h.wx.precip_type]||h.wx.precip_type:'--','#666666','rain',rows.some(h=>h.wx?.precip_type)]].filter(x=>x[5]);
}
// The element boxes of the weather service's hourly pages, in its three columns, with its unit menu; they take effect with
// Submit, as the period does. Two of its elements are not in the forecast matrices: their boxes stay, off, and say so.
const BOXES=[['Weather Elements',[['temp','Temperature'],['dewpoint','Dewpoint'],['wind_chill','Wind Chill / Heat Index'],['wind','Surface Wind'],['sky','Sky Cover (%)'],['pop','Precipitation Potential (%)'],['humidity','Relative Humidity (%)']]],
  ['Weather/Precipitation',[['rain','Rain'],['thunder','Thunder'],['snow','Snow'],['freezing_rain','Freezing Rain'],['sleet','Sleet'],['fog','Fog']]]];
function elementControls(units){
  const boxes=[],unit=el('select',{'aria-label':'Wind unit','data-field':'wind_unit'},WINDUNITS.map(x=>el('option',{value:x,...(x===(hourly.wind||units.wind)?{selected:''}:{})},x)));
  const node=el('div',{class:'rs-controls'},BOXES.map(([title,items])=>el('div',{class:'rs-ctl',role:'group','aria-label':title},el('div',{class:'rs-ctlhead'},title),items.map(([key,label])=>{
    const box=el('input',{type:'checkbox','data-series':key});box.checked=hourly.shown.has(key);boxes.push([key,box]);
    return el('span',{class:'rs-ctlrow'},el('label',{},box,label),key==='wind'?unit:null);}))),
    el('div',{class:'rs-ctl',role:'group','aria-label':'Fire weather'},el('div',{class:'rs-ctlhead'},'Fire Weather'),['Transport Wind','20 ft Wind'].map(label=>el('span',{class:'rs-ctlrow rs-off'},el('label',{},el('input',{type:'checkbox',disabled:''}),label),el('small',{},'Not in the forecast matrices; see Fire weather'))),pageLink('Fire weather forecasts','/forecast/fire')));
  return {node,apply(){hourly.shown=new Set(boxes.filter(([,b])=>b.checked).map(([k])=>k));hourly.wind=unit.value;}};
}
function hoursPage(place,ui,kind,title,render){
  const tz=place.timezone,page=el('article',{class:'rs-page rs-hourly','data-place-id':place.id,'data-mode':kind});
  const updated=el('span',{class:'rs-muted'},''),box=el('div',{class:'rs-hours-box'},el('p',{class:'rs-muted'},'Loading…')),controlsBox=el('div',{});
  const period=el('select',{'aria-label':'48-hour period starting'}),backBtn=button('Back 2 Days',()=>move(-48)),fwdBtn=button('Forward 2 Days',()=>move(48));
  const submit=button('Submit',()=>{controls?.apply();graphStart.set(keyOf(),period.value);return fill().catch(ui.error);});
  page.append(el('div',{class:'rs-inner'},pointLine(place,updated),el('h2',{class:'rs-titlebar'},title),el('div',{class:'rs-hourbox'},controlsBox,
    el('div',{class:'rs-period'},el('div',{},el('span',{},'48-Hour Period Starting:'),period,submit),el('div',{},backBtn,fwdBtn)),box),otherForecasts(ui,place,kind)));
  let controls=null,first=null,last=null,ticket=0;
  const HOUR=3600000,iso=ms=>new Date(ms).toISOString();
  // The 48 hours shown are kept per place, source and issuance; Back and Forward stay inside the issuance.
  let args=null;const keyOf=()=>place.id+'|'+(args?.source_id||'')+'|'+(args?.issuance_id||'latest');
  function move(hours){const base=graphStart.get(keyOf())||first;if(!base||!first)return;
    const next=Math.min(Math.max(Date.parse(first),Date.parse(base)+hours*HOUR),Date.parse(last||first));
    graphStart.set(keyOf(),iso(next));fill().catch(ui.error);}
  async function fill(){
    const mine=++ticket;args=forecastArgs(ui,place).args;
    // Opened on the latest issuance the page needs one read: it starts at the current hour. An earlier issuance starts at
    // its own first hour, and a period chosen before may lie elsewhere: both are asked for after the first hour is known.
    const now=aux(ui).now,direct=now&&!args.issuance_id&&!graphStart.get(keyOf()),two=start=>({start,end:iso(Date.parse(start)+48*HOUR),limit:48});
    let r=await ui.call(TOOL.hourly,direct?{...args,end:iso(Math.floor(Date.parse(now)/HOUR)*HOUR+48*HOUR),limit:48}:{...args,limit:1});
    if(!r.issuance&&!state.source.get(place.id)&&args.source_id!==officeSource(ui)){args={id:place.id,source_id:officeSource(ui)};r=await ui.call(TOOL.hourly,{...args,...two(r.start)});}
    first=r.start;last=r.issuance?.last_hour||null;
    let start=graphStart.get(keyOf())||first;
    if(Date.parse(start)<Date.parse(first)||(last&&Date.parse(start)>Date.parse(last)))start=first;
    if(!direct&&r.issuance)r=await ui.call(TOOL.hourly,{...args,...two(start)});
    if(mine!==ticket||!page.isConnected)return;
    if(!controls){controls=elementControls(r.units);controlsBox.replaceChildren(controls.node);}
    updated.replaceChildren(r.issuance?'Last Update: '+when(r.issuance.issued_at,tz)+' '+zoneName(tz,r.issuance.issued_at)+(isOffice(r)?'':' · '+r.source.name):'');
    period.replaceChildren();
    for(let t=Date.parse(first);last&&t<=Date.parse(last);t+=12*HOUR)period.append(el('option',{value:iso(t)},when(iso(t),tz)));
    if(![...period.options].some(o=>Date.parse(o.value)===Date.parse(start)))period.prepend(el('option',{value:start},when(start,tz)));
    period.value=[...period.options].find(o=>Date.parse(o.value)===Date.parse(start)).value;
    backBtn.disabled=Date.parse(start)<=Date.parse(first);
    fwdBtn.disabled=!last||Date.parse(start)+48*HOUR>Date.parse(last);
    if(!r.issuance||!r.rows.length){box.replaceChildren(el('p',{class:'rs-muted'},r.issuance?'This issuance has no hourly forecast for these hours.':'This source has no hourly forecast for this place.'));loaded(page);return;}
    const out=render(r,tz);box.replaceChildren(out.node);out.draw?.();
    loaded(page);
  }
  fill().catch(ui.error);
  return page;
}
const graphView=(place,ui)=>hoursPage(place,ui,'graph','Hourly Weather Forecast Graph',hourGraph);
// The tabular forecast: a row per element and a column per forecast hour, a block per day, as the weather service
// prints its tabular forecast.
const tableView=(place,ui)=>hoursPage(place,ui,'table','Tabular Forecast',(r,tz)=>({node:hourGrid(r,tz)}));
const COMPASS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const compass=d=>d==null?'--':COMPASS[Math.round(d/22.5)%16];
const EVERYTHREE='The forecast office publishes these hours, every three to the third day and every six after it, and no hour is filled in between. Sky cover is published as a class and shown as the range it stands for.';
function hourGrid(r,tz){
  const zone=zoneName(tz,r.rows[0]?.start),ROWS=hourRows(r).filter(x=>hourly.shown.has(x[4]));
  const wrap=el('div',{class:'rs-grids','data-issuance-id':r.issuance.id});
  // A block per 24 hours, as the service prints them.
  const blocks=[];for(const h of r.rows){const d=Math.floor((Date.parse(h.start)-Date.parse(r.start))/86400000);(blocks[d]??=[]).push(h);}
  blocks.filter(Boolean).forEach((hours,b)=>{
    const table=el('table',{class:'rs-tabular','data-block':String(b)}),dateRow=el('tr',{},el('th',{scope:'row',class:'rs-rowname'},'Date'));
    table.style.setProperty('--hours',String(hours.length));
    // The date stands over the first hour of its day.
    let shown=null;
    for(const h of hours){const d=formatter(tz,{month:'2-digit',day:'2-digit'}).format(new Date(h.start));dateRow.append(d===shown?el('td',{}):el('th',{scope:'col',class:'rs-datecell'},d));shown=d;}
    const hourRow=el('tr',{},el('th',{scope:'row',class:'rs-rowname'},'Hour ('+zone+')'),hours.map(h=>el('th',{scope:'col'},String(localHour(h.start,tz)).padStart(2,'0'))));
    table.append(el('tbody',{},dateRow,hourRow,ROWS.map(([k,label,cell,colour])=>{const tr=el('tr',{'data-row':k},el('th',{scope:'row',class:'rs-rowname'},label),hours.map(h=>el('td',{},String(cell(h)))));tr.style.setProperty('--row',colour);return tr;})));
    wrap.append(el('div',{class:'rs-scroll'},table));
  });
  wrap.append(el('p',{class:'rs-muted rs-small'},isOffice(r)?EVERYTHREE:'Points are the hours the guidance publishes.'));
  return wrap;
}
// A wind barb at (x, y): the staff points to where the wind blows from, with a pennant for 50 knots, a full feather
// for 10 and a half feather for 5, drawn on the side the weather service's charts draw them.
function windBarb(c,x,y,dir,speed,unit,len=22){
  const kt=Math.round((unit==='kt'?speed:unit==='mph'?speed*0.868976:speed/1.852)/5)*5,a=dir*Math.PI/180,v=[Math.sin(a),-Math.cos(a)],q=[-v[1],v[0]];
  c.beginPath();c.arc(x,y,2,0,2*Math.PI);c.fill();
  if(kt<5){c.beginPath();c.arc(x,y,4.5,0,2*Math.PI);c.stroke();return;}
  const end=[x+v[0]*len,y+v[1]*len];c.beginPath();c.moveTo(x,y);c.lineTo(end[0],end[1]);c.stroke();
  let left=kt,at=0;const step=4.2,f=len*.42;
  const along=d=>[end[0]-v[0]*d,end[1]-v[1]*d];
  while(left>=50){const p0=along(at),p1=along(at+step*1.6);c.beginPath();c.moveTo(p0[0],p0[1]);c.lineTo(p0[0]+q[0]*f+v[0]*2,p0[1]+q[1]*f+v[1]*2);c.lineTo(p1[0],p1[1]);c.closePath();c.fill();at+=step*2;left-=50;}
  while(left>=10){const p0=along(at);c.beginPath();c.moveTo(p0[0],p0[1]);c.lineTo(p0[0]+q[0]*f+v[0]*4,p0[1]+q[1]*f+v[1]*4);c.stroke();at+=step;left-=10;}
  if(left>=5){if(at===0)at=step;const p0=along(at);c.beginPath();c.moveTo(p0[0],p0[1]);c.lineTo(p0[0]+q[0]*f*.55+v[0]*2,p0[1]+q[1]*f*.55+v[1]*2);c.stroke();}
}
// The hourly weather graph, drawn as the weather service draws its own: 48 hours across, night hours shaded grey, a
// gridline every hour and a darker one at midnight, values printed at the forecast hours, and a legend at the top right
// of each panel. Temperature, dewpoint and wind chill in one panel; surface wind and gusts with wind barbs in the next;
// relative humidity, precipitation potential and sky cover in a third; then a panel each for rain, thunder, snow, freezing
// rain and sleet, shaded by slight chance, chance, likely and definite, drawn whether or not any is forecast.
function hourGraph(r,tz,{small=false}={}){
  const u=r.units,rows=r.rows,el0=Date.parse(r.start),HOUR=3600000,N=48,office=isOffice(r),w0=hourly.wind||u.wind;
  const canvas=el('canvas',{class:'rs-graph',role:'img','data-rows':String(rows.length),'aria-label':'Hourly weather forecast graph, 48 hours from '+when(r.start,tz)});
  const readout=el('p',{class:'rs-muted rs-readout','aria-live':'polite'});
  let active=-1;
  const M={l:34,r:34,t:1},GAP=0,HEAD=13,FOOT=15;
  const FONT='11px Arial,Helvetica,sans-serif',BOLD='bold 11px Arial,Helvetica,sans-serif';
  const slot=row=>Math.round((Date.parse(row.start)-el0)/HOUR),has=k=>rows.some(x=>x[k]!=null),on=k=>hourly.shown.has(k);
  const PANELS=[
    {id:'temp',h:112,lines:[['temp','Temperature (°'+u.temperature+')','#ff0000','temp'],['dewpoint','Dewpoint (°'+u.temperature+')','#009900','dewpoint'],['wind_chill','Wind Chill (°'+u.temperature+')','#0000cc','wind_chill'],['heat_index','Heat Index (°'+u.temperature+')','#ff6600','wind_chill']].filter(([k,,,box])=>on(box)&&has(k))},
    {id:'wind',h:112,barbs:true,lines:on('wind')?[['wind','Surface Wind ('+w0+')','#990099'],['gust','Gusts ('+w0+')','#000066']].filter(([k])=>has(k)||(k==='gust'&&office)):[]},
    {id:'moist',h:112,max:100,lines:[['sky','Sky Cover (%)','#0000cc','sky'],['pop','Precipitation Potential (%)','#996633','pop'],['humidity','Relative Humidity (%)','#006600','humidity']].filter(([k,,,box])=>on(box)&&(k==='sky'?has('sky_cover')||has('sky_cover_min'):has(k)))},
    ...(has('thunder_prob')&&on('thunder')?[{id:'thunder_prob',h:90,max:100,lines:[['thunder_prob','Thunder (%)','#cc0000']]}]:[]),
    ...WEATHER.filter(([k,,,codes])=>on(k)&&(office||rows.some(h=>coverOf(h,codes)))).map(([k,name,colour,codes])=>({id:k,h:62,codes,lines:[[k,name,colour]]})),
    ...(on('fog')&&(office||rows.some(h=>FOGCODE.test(h.wx?.obvis||'')))?[{id:'fog',h:30,fog:true,lines:[['fog','Fog','#666666']]}]:[])].filter(p=>p.lines.length&&(!small||['temp','wind','moist'].includes(p.id)));
  const ROWS=hourRows(r);
  const tell=i=>{const row=rows.find(x=>slot(x)===i);if(!row){readout.textContent=(matchMedia('(hover:none)').matches?'Tap':'Point at')+' a forecast hour to read its values.';return;}
    readout.textContent=hourOf(row.start,tz)+': '+ROWS.map(([,label,f])=>[label,f(row)]).filter(([,v])=>v!==''&&v!=='--').map(([l,v])=>l+' '+v).join(', ');};
  const value=(row,k)=>k==='wind'||k==='gust'?windIn(row[k],u):row[k];
  function draw(){
    const cssW=small?800:Math.max(320,Math.round(canvas.getBoundingClientRect().width||800)),cssH=M.t+PANELS.reduce((s,p)=>s+HEAD+p.h+FOOT+GAP,0)+(PANELS.length?0:40),dpr=Math.min(3,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(cssW*dpr)||canvas.height!==Math.round(cssH*dpr)){canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);}
    const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,cssW,cssH);c.fillStyle='#fff';c.fillRect(0,0,cssW,cssH);
    const w=cssW-M.l-M.r,step=w/N,x=i=>M.l+(i+.5)*step,hourAt=i=>new Date(el0+i*HOUR).toISOString();
    c.font=FONT;c.textBaseline='middle';
    const day=t=>formatter(tz,{weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(new Date(t)),ampm=t=>formatter(tz,{hour:'numeric',hour12:true}).format(new Date(t)).replace(/\s/g,'').toLowerCase();
    let top=M.t;
    if(!PANELS.length){c.fillStyle='#667085';c.textAlign='center';c.fillText('Nothing chosen to show',M.l+w/2,M.t+16);}
    for(const p of PANELS){
      const ph=p.h,y0=top+HEAD;
      for(let i=0;i<N;i++)if(isNight(hourAt(i),tz)){c.fillStyle='#e6e6e6';c.fillRect(M.l+i*step,y0,step+.5,ph);}
      for(let i=0;i<=N;i++){const t=hourAt(i);c.strokeStyle=i<N&&localHour(t,tz)===0?'#555':'#d4d8dc';c.lineWidth=1;c.beginPath();c.moveTo(Math.round(M.l+i*step)+.5,y0);c.lineTo(Math.round(M.l+i*step)+.5,y0+ph);c.stroke();}
      // The date above the panel at each midnight, and at its start when the first midnight is far enough away.
      c.fillStyle='#333';c.font=FONT;c.textAlign='left';
      const mids=[...Array(N).keys()].filter(i=>localHour(hourAt(i),tz)===0),firstGap=mids.length?mids[0]*step:Infinity;
      for(const i of [...(firstGap>c.measureText(day(hourAt(0))).width+12?[0]:[]),...mids])c.fillText(day(hourAt(i)),M.l+i*step+3,top+7);
      const both=(text,yy)=>{c.fillStyle='#333';c.textAlign='right';c.fillText(text,M.l-4,yy);c.textAlign='left';c.fillText(text,M.l+w+4,yy);};
      if(p.fog){
        for(const row of rows)if(FOGCODE.test(row.wx?.obvis||'')){c.fillStyle='#666';c.fillRect(x(slot(row))-step*.8,y0+6,step*1.6,ph-12);}
      }else if(p.codes){
        // A weather panel as the service draws it: a bar per forecast hour up to its coverage, slight chance to definite.
        const lh=(ph-4)/4;['SChc','Chc','Lkly','Def'].forEach((name,j)=>{const yy=y0+ph-2-lh*(j+.5);if(j){c.strokeStyle='#cfd5da';c.beginPath();c.moveTo(M.l,Math.round(y0+ph-2-lh*j)+.5);c.lineTo(M.l+w,Math.round(y0+ph-2-lh*j)+.5);c.stroke();}both(name,yy);});
        for(const row of rows){const v=coverOf(row,p.codes);if(!v)continue;const lvl=COVERLEVEL[v[0]]??1,i=slot(row);c.fillStyle=i===active?'#101828':p.lines[0][2];c.fillRect(x(i)-Math.max(2,step*1.2)/2,y0+ph-2-lh*(lvl+1),Math.max(2,step*1.2),lh*(lvl+1));}
      }else{
        const vals=p.lines.flatMap(([k])=>rows.map(row=>value(row,k))).filter(v=>v!=null);
        let lo=0,hi=p.max||10;
        if(p.id==='temp'&&vals.length){lo=Math.floor((Math.min(...vals)-3)/10)*10;hi=Math.ceil((Math.max(...vals)+3)/10)*10;}
        if(p.id==='wind')hi=Math.max(10,Math.ceil(Math.max(0,...vals)*1.15/10)*10);
        const barbs=p.barbs,plotTop=y0+6,plotH=ph-(barbs?34:12),y=v=>plotTop+plotH-(v-lo)/(hi-lo||1)*plotH,tick=[5,10,20,25,50].find(t=>(hi-lo)/t<=6)||50,suffix=p.max?'%':p.id==='temp'?'°':'';
        for(let v=Math.ceil(lo/tick)*tick;v<=hi+1e-9;v+=tick){c.strokeStyle='#cfd5da';c.beginPath();c.moveTo(M.l,Math.round(y(v))+.5);c.lineTo(M.l+w,Math.round(y(v))+.5);c.stroke();both(v+suffix,y(v));}
        const placed=new Map();
        for(const [k,,color] of p.lines){
          c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.6;c.lineJoin='round';
          if(k==='sky'){
            // Sky cover is published as a class: a bar over the range of sky it stands for.
            for(const row of rows){const a=row.sky_cover??row.sky_cover_min,b=row.sky_cover??row.sky_cover_max;if(a==null)continue;const xx=x(slot(row)),half=Math.max(1.5,step*.35);c.globalAlpha=.35;c.fillRect(xx-half,y(b),half*2,Math.max(2,y(a)-y(b)));c.globalAlpha=1;for(const v of a===b?[a]:[a,b]){c.beginPath();c.moveTo(xx-half,y(v));c.lineTo(xx+half,y(v));c.stroke();}}
            c.restore();continue;
          }
          // A line through the forecast hours that have the element, broken where it has none; a value at every point.
          const pts=rows.filter(row=>row[k]!=null).map(row=>[slot(row),value(row,k)]);
          for(let j=0;j<pts.length;j++){const [i,v]=pts[j],prev=pts[j-1],gapRow=prev&&rows.some(row=>slot(row)>prev[0]&&slot(row)<i&&row[k]==null);
            if(j&&!gapRow){c.beginPath();c.moveTo(x(prev[0]),y(prev[1]));c.lineTo(x(i),y(v));c.stroke();}}
          for(const [i,v] of pts){c.beginPath();c.arc(x(i),y(v),2.2,0,2*Math.PI);c.fill();}
          // Each value above its point, or under it where another line's value stands there already.
          c.font=FONT;c.textAlign='center';for(const [i,v] of pts){
            const under=p.lines.some(([j])=>{const o=j===k||j==='sky'?null:value(rows.find(row=>slot(row)===i),j);return o!=null&&o>=v&&y(v)-y(o)<20;}),tries=(under?[y(v)+9,y(v)-9]:[y(v)-9,y(v)+9]).filter(yy=>yy>=plotTop&&yy<=plotTop+plotH+6),yy=tries.find(yy=>!(placed.get(i)||[]).some(t=>Math.abs(t-yy)<11))??tries[0]??y(v)-9;c.fillText(num(v,0)+suffix,x(i),yy);placed.set(i,[...(placed.get(i)||[]),yy]);}c.restore();
        }
        if(barbs){c.strokeStyle='#1f2937';c.fillStyle='#1f2937';c.lineWidth=1.2;
          for(const row of rows)if(row.wind!=null&&(row.wind_dir!=null||row.wind_from))windBarb(c,x(slot(row)),y0+ph-14,row.wind_dir??COMPASS.indexOf(row.wind_from)*22.5,row.wind,u.wind,17);}
      }
      c.strokeStyle='#5b6670';c.lineWidth=1;c.strokeRect(M.l+.5,y0+.5,w,ph);
      if(active>=0){c.strokeStyle='#101828';c.setLineDash([2,3]);c.beginPath();c.moveTo(x(active),y0);c.lineTo(x(active),y0+ph);c.stroke();c.setLineDash([]);}
      // The legend as coloured tabs at the panel's top right.
      let lx=M.l+w;c.font=BOLD;
      for(const [,label,color] of p.lines){const tw=c.measureText(label).width+10;lx-=tw;c.fillStyle=color;c.fillRect(lx,top,tw,HEAD);c.fillStyle='#fff';c.textAlign='left';c.fillText(label,lx+5,top+7.5);lx-=2;}
      // The hours along the panel's foot, every three hours: "8pm 11pm 2am".
      c.font=FONT;c.fillStyle='#333';c.textAlign='center';
      for(let i=0;i<N;i++){const t=hourAt(i);if(localHour(t,tz)%3===localHour(hourAt(0),tz)%3)c.fillText(ampm(t),x(i),y0+ph+8);}
      top=y0+ph+FOOT+GAP;
    }
  }
  if(small)return {canvas,draw};
  const pick=e=>{const b=canvas.getBoundingClientRect(),i=Math.floor((e.clientX-b.left-M.l)/((b.width-M.l-M.r)/N));active=rows.some(x=>slot(x)===i)?i:-1;tell(active);draw();};
  canvas.addEventListener('pointermove',pick);canvas.addEventListener('pointerdown',pick);
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;active=-1;tell(-1);draw();});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(canvas.isConnected)draw();}).observe(canvas);
  requestAnimationFrame(()=>{if(canvas.isConnected)draw();});tell(-1);
  return {node:el('div',{class:'rs-graph-wrap'},canvas,readout,el('p',{class:'rs-muted rs-small'},(office?EVERYTHREE:'Points are the hours the guidance publishes.')+' A gust is drawn only where one was forecast.')),draw};
}

// The observations of the last three days at the place's station, as the weather service's "3 Day History" prints
// them: a row per report, newest first, with what the station reported.
function historyView(place,ui){
  const saved=savedPlace(ui,place.id),tz=place.timezone,name=saved?.label||place.name,st=place.station;
  const page=el('article',{class:'rs-page rs-hourly rs-history','data-place-id':place.id,'data-mode':'history'});
  const box=el('div',{class:'rs-hours-box'},el('p',{class:'rs-muted'},'Loading…'));
  page.append(el('div',{class:'rs-inner'},el('header',{class:'rs-obhead'},el('p',{},'Weather observations for the past three days for'),el('h2',{},st?st.name:name),
      el('p',{class:'rs-obunits'},aux(ui).preferences?.units==='metric'?'Metric (':'Imperial (',pageLink(aux(ui).preferences?.units==='metric'?'Imperial':'Metric','/settings'),')')),box,
    el('p',{class:'rs-muted'},(st?'Station '+st.id+', the nearest to '+place.name+'. ':'')+'Times are '+zoneLong(tz,aux(ui).now)+'.'),otherForecasts(ui,place,'history')));
  (async()=>{
    const now=aux(ui).now,start=new Date(Date.parse(now)-72*3600000).toISOString();
    const r=await ui.call(TOOL.conditions,{id:place.id,start,end:now,limit:500});
    if(!page.isConnected)return;
    const u=r.units,obs=r.observations||[];
    if(!obs.length){box.replaceChildren(el('p',{class:'rs-muted'},'No observation was reported in the past three days.'));loaded(page);return;}
    const t=v=>v==null?'':num(v,1);
    const head=el('thead',{},el('tr',{},el('th',{rowspan:'3'},'Date'),el('th',{rowspan:'3'},'Time ('+zoneName(tz,now).toLowerCase()+')'),el('th',{rowspan:'3'},'Wind ('+u.wind+')'),el('th',{rowspan:'3'},'Vis. (mi.)'),
        el('th',{rowspan:'3'},'Weather'),el('th',{rowspan:'3'},'Sky Cond.'),el('th',{colspan:'4'},'Temperature (º'+u.temperature+')'),el('th',{rowspan:'3'},'Relative Humidity'),el('th',{rowspan:'3'},'Wind Chill (°'+u.temperature+')'),el('th',{rowspan:'3'},'Heat Index (°'+u.temperature+')'),
        el('th',{colspan:'2'},'Pressure'),el('th',{colspan:'3'},'Precipitation ('+u.precipitation+')')),
      el('tr',{},el('th',{rowspan:'2'},'Air'),el('th',{rowspan:'2'},'Dwpt'),el('th',{colspan:'2'},'6 hour'),el('th',{rowspan:'2'},'altimeter (in)'),el('th',{rowspan:'2'},'sea level (mb)'),el('th',{rowspan:'2'},'1 hr'),el('th',{rowspan:'2'},'3 hr'),el('th',{rowspan:'2'},'6 hr')),
      el('tr',{},el('th',{},'Max.'),el('th',{},'Min.')));
    const rh=o=>humidityOf(o,u);
    const body=el('tbody',{},obs.map(o=>el('tr',{'data-observation':o.id},el('td',{},formatter(tz,{day:'2-digit'}).format(new Date(o.observed_at))),el('td',{},formatter(tz,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(o.observed_at))),
      el('td',{},o.wind==null?'':o.wind===0?'Calm':(o.wind_dir!=null?compass(o.wind_dir):o.wind_variable?'Vrbl':'')+' '+num(o.wind,0)+(o.gust!=null?' G '+num(o.gust,0):'')),
      el('td',{},o.visibility_mi==null?'':num(o.visibility_mi,2)),el('td',{class:'rs-left'},obWords(o)),el('td',{class:'rs-left'},(o.sky||[]).flatMap((s,i)=>[i?el('br'):null,s.cover+(s.base_ft!=null?String(Math.round(s.base_ft/100)).padStart(3,'0'):'')])),
      el('td',{},t(o.temp)),el('td',{},t(o.dewpoint)),el('td',{},t(o.max_6h)),el('td',{},t(o.min_6h)),el('td',{},rh(o)!=null?rh(o)+'%':''),el('td',{},t(feelsOf(o,u).chill)),el('td',{},t(feelsOf(o,u).heat)),
      el('td',{},o.altimeter_inhg==null?'':num(o.altimeter_inhg,2)),el('td',{},o.pressure_mb==null?'':num(o.pressure_mb,1)),
      el('td',{},o.precip==null?'':num(o.precip,2)),el('td',{},o.precip_3h==null?'':num(o.precip_3h,2)),el('td',{},o.precip_6h==null?'':num(o.precip_6h,2)))));
    box.replaceChildren(el('div',{class:'rs-scroll'},el('table',{class:'rs-obhistory'},head,body)),el('p',{class:'rs-muted rs-small'},obs.length+' report'+(obs.length===1?'':'s')+', from '+when(obs.at(-1).observed_at,tz)+'. Weather is the sky in words where the station reports none; Sky Cond. is the cover and its base in hundreds of feet, as reported (FEW, SCT, BKN, OVC). Humidity, wind chill and heat index are worked out from the report, as the weather service works them out.'));
    loaded(page);
  })().catch(e=>{if(page.isConnected)box.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
}
// The air-quality forecast of a place, in the forecast page's own layout: the agency's days as tiles, the forecast
// in rows, and the side column with the map, about this forecast and what the index means.
function airView(place,ui){
  const a=aux(ui),saved=savedPlace(ui,place.id),tz=place.timezone,name=place.name;
  const page=el('article',{class:'rs-page rs-air','data-place-id':place.id,'data-mode':'air'});
  const inner=el('div',{class:'rs-inner'},el('p',{class:'rs-muted'},'Loading…'));
  page.append(inner);
  (async()=>{
    const airSource=a.preferences?.default_air_source_id;
    const r=airSource?await ui.call(TOOL.daily,{id:place.id,source_id:airSource}):null;
    if(!page.isConnected)return;
    const links=()=>otherForecasts(ui,place,'air'),head=pointLine(place);
    if(!r||!r.issuance||!r.rows.length){inner.replaceChildren(head,el('h2',{class:'rs-titlebar'},'Air quality forecast for '+name),
      el('p',{class:'rs-muted'},r?'No air-quality forecast for this place from '+r.source.name+'.':'No air-quality source is set in your settings.'),links());loaded(page);return;}
    const airAlerts=openAlerts(ui).filter(x=>x.place_ids.includes(place.id)&&x.category==='air_quality').map(x=>({...x,timezone:x.timezone||tz}));
    const issuer=r.issuance.products?.[0]?.issuer||r.source.name,area=r.issuance.products?.[0]?.title||'';
    // The agency's forecast as published: a day per tile in its category's colour, the index when it gave one.
    const tiles=el('div',{class:'rs-days rs-airdays','data-issuance-id':r.issuance.id},airAlerts.map(x=>hazardTile(ui,x,tz)),r.rows.map(d=>{const b=aqiOf(d);
      return el('div',{class:'rs-day rs-airday','data-date':d.date},el('span',{class:'rs-when'},dayOf(d.date)),
        el('span',{class:'rs-aqibox','data-aqi':b?.[1]},d.aqi!=null?String(d.aqi):b?.[2]||'—'),
        el('span',{class:'rs-hl'},d.category||b?.[2]||''),el('span',{class:'rs-muted'},d.pollutant?pollutant(d.pollutant):''));}));
    const rowsDetail=el('div',{class:'rs-dfrows'},r.rows.map(d=>{const b=aqiOf(d);return el('div',{class:'rs-dfrow','data-date':d.date},el('b',{},dayOf(d.date)),
      el('span',{},[d.category||b?.[2],d.aqi!=null?'air quality index '+d.aqi:null,d.pollutant?'main pollutant '+pollutant(d.pollutant):null].filter(Boolean).join(', ')+'.'));}));
    const today=aqiOf(r.rows[0]);
    const scale=el('table',{class:'rs-grid rs-aqiscale'},el('tbody',{},AQI.map(([,k,label,range])=>el('tr',{'data-aqi':k,...(k===today?.[1]?{'aria-current':'true'}:{})},el('td',{class:'rs-aqicell','data-aqi':k},range),el('td',{},label),el('td',{class:'rs-muted'},AQI_MEANS[k])))));
    inner.replaceChildren(...[head,el('h2',{class:'rs-titlebar'},'Air quality forecast for '+name),
      airAlerts.length?hazardPanel(ui,airAlerts,tz):null,
      el('section',{class:'rs-panel','aria-label':'Air quality forecast'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Air quality forecast for'),area.replace(/^AirNow forecast for /,'')||name),el('div',{class:'rs-body'},tiles)),
      el('div',{class:'rs-cols'},
        el('div',{class:'rs-col'},panel('Detailed air quality forecast','Detailed Forecast',rowsDetail),panel('What the index means','What the Index Means',scale),links()),
        el('div',{class:'rs-col'},el('section',{class:'rs-panel rs-mappanel','aria-label':'Map'},placeMap(place,ui)),
          panel('About this forecast','About this Forecast',definition([['Forecast area',area.replace(/^AirNow forecast for /,'')||place.region],['Forecast by',issuer],['Published by',r.source.name],['Issued',issuedDay(r.issuance.issued_at,tz)],
            ['Forecast valid',dayOf(r.rows[0].date)+' – '+dayOf(r.rows[r.rows.length-1].date)]]))))].filter(Boolean));
    loaded(page);
  })().catch(ui.error);
  return page;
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
function alertDetail(ui){
  const id=state.alert;
  if(!id)return el('div',{},backButton(),empty('No alert selected','Choose an alert to read its messages.'));
  const page=el('article',{class:'rs-page rs-product','data-alert-id':id},backButton(),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.alert,{id}),a=r.alert,tz=a.timezone||accountZone(ui),office=officeOf(ui,a.office_id);
    if(state.alert!==id||!page.isConnected)return;
    const actions=el('div',{class:'rs-toolbar'});
    if(live(a)&&!a.acknowledged&&ui.has(TOOL.acknowledge))actions.append(button('Acknowledge',e=>acknowledge(ui,a,e.currentTarget),true));
    const order=new Map(a.messages.map((m,i)=>[m.message_id,i+1])),kindOf=m=>m.type==='alert'?'the alert as issued':m.type==='update'?'an update':'the cancellation';
    const ackText=x=>{const m=a.messages.find(y=>y.message_id===x.message_id);return 'Message '+order.get(x.message_id)+' of '+a.messages.length+(m?' ('+kindOf(m)+', sent '+when(m.sent_at,tz)+')':'')+'; acknowledged '+when(x.acknowledged_at,tz);};
    const newest=[...a.messages].reverse();
    const messages=el('ol',{class:'rs-thread'},newest.map((m,i)=>el('li',{class:'rs-message','data-message-id':m.message_id},
      el('h4',{},(i?'':'Latest: ')+(m.type==='alert'?'Issued':m.type==='update'?'Update':'Cancellation')+', sent '+when(m.sent_at,tz)),
      el('pre',{class:'rs-product-text'},productText(a,m,tz)))));
    const saved=a.affected_places.filter(p=>p.saved);
    const status={active:'In effect',upcoming:'Not yet in effect',expired:'Expired',cancelled:'Cancelled'}[a.status]||words(a.status);
    const where=el('section',{class:'rs-panel','aria-label':'Where it applies'},el('h3',{class:'rs-panel-head'},'Where it applies'),el('div',{class:'rs-body'},
      office?officeMap(ui,office,[asHazard(a)],{label:'Map of the zones of the '+a.event}):null,
      el('p',{},el('strong',{},'Zones: '),zoneList(a)+'.'),
      a.affected_places.length?el('ul',{class:'rs-where'},a.affected_places.map(p=>el('li',{...(p.saved?{'data-saved':''}:{})},go(p.name+(p.saved&&p.label&&p.label!==p.name?' ('+p.label+')':''),placeHref(p.id),()=>openPlace(ui,p.id))))):el('p',{class:'rs-muted'},'No forecast point of this site is in these zones.')));
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('h2',{},'Watches, Warnings & Advisories'),
        el('p',{},(a.message_count===1?'One message':a.message_count+' messages')+' from the '+(a.messages.at(-1).office||a.source.name)+(saved.length?' for '+saved.map(p=>p.label||p.name).join(', '):''))),
      el('div',{class:'rs-cols'},
        el('div',{class:'rs-col'},el('h3',{class:'rs-product-name'},swatch(a),a.event),el('p',{class:'rs-status'},status+': '+span(a.onset,a.ends,tz)+(a.acknowledged?' · Acknowledged':'')),actionBar(actions),messages),
        el('div',{class:'rs-col'},where,panel('About this product','About this product',definition([['In effect',span(a.onset,a.ends,tz)],['Status',status],['Messages',String(a.message_count)],
          ['Acknowledged',a.acknowledgements.length?a.acknowledgements.map(ackText).join('; '):'Not yet']])))));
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
  wind_speed:['Wind speed',['km/h','mph']],temp:['Temperature',['C','F']],apparent_temp:['Feels-like temperature',['C','F']],aqi:['Air quality index',['index']],alert:['An alert',[]]};
const conditionText=c=>c.variable==='alert'?'An alert about '+(c.category&&c.category!=='any'?words(c.category):'anything')+', '+(c.min_severity||'minor')+' or worse'
  :VARIABLES[c.variable][0]+' '+(c.op==='lte'?'≤':'≥')+' '+c.value+(c.unit==='%'?' %':c.unit==='index'?'':' '+(c.unit==='C'||c.unit==='F'?'°'+c.unit:c.unit));
function matchText(m,tz){
  if(m.alert_id)return 'an alert ('+m.severity+', '+words(m.category).toLowerCase()+')';
  return (m.start?hourOf(m.start,tz):dayOf(m.date))+': '+m.value+(m.unit==='%'?' %':m.unit==='index'?'':' '+m.unit);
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
          result?.matches?.length?'Matched: '+result.matches.slice(0,6).map(m=>matchText(m,tz)).join(' · ')+(result.matches.length>6?' …':''):result?.evaluable?'No hour or day of the window matches.':'')));});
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
            w.conditions.some(c=>c.variable!=='aqi'&&c.variable!=='alert')?['Forecast used',ev.issuance?sourceName(ui,w.source_id)+', issued '+when(ev.issuance.issued_at,tz):'None yet']:null,
            w.aq_source_id?['Air quality used',ev.aq_issuance?sourceName(ui,w.aq_source_id)+(ev.aq_issuance.issued_at?', issued '+issuedDay(ev.aq_issuance.issued_at,tz):''):'None yet']:null,
            ev.hours.considered||ev.hours.missing.length?['Hours checked',ev.hours.considered+(ev.hours.missing.length?' ('+ev.hours.missing.length+' not covered)':'')]:null,
            ev.dates.considered?['Days checked',String(ev.dates.considered)+(ev.dates.missing.length?' ('+ev.dates.missing.length+' not covered)':'')]:null])),
          otherForecasts(ui,place,'')),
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
    const open=n.object.type==='alert'?go('Open the alert','/alerts/'+encodeURIComponent(n.object.id),()=>showAlert(ui,n.object.id),{class:'rs-buttonlink'}):go('Open the watch','/watches/'+encodeURIComponent(n.object.id),()=>showWatch(ui,n.object.id),{class:'rs-buttonlink'});
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('p',{class:'rs-kicker'},'Notice'),el('h2',{},n.title),el('p',{},'Written '+when(n.created_at,tz))),
      panel('The notice as sent','The notice as sent',el('pre',{class:'rs-product-text'},n.title+'\n\n'+wrapText(n.body))),actionBar(el('div',{class:'rs-toolbar'},open)),
      panel('Delivery','Delivery',definition([['Kind',words(n.kind.replace('.',' '))],['Places',places],['Delivery',n.state==='held'?'Held for quiet hours until '+when(n.release_at,tz):'Delivered '+when(n.release_at,tz)],['Email copy',n.email_copy?'Sent to your email too':'Not emailed']])));
    loaded(page);
  })().catch(e=>{page.replaceChildren(backButton(),el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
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
    const id=result.id||chosen;state.q='';state.search=false;mode.set(id,'forecast');
    if(ui.section==='places'){setView('detail');await ui.refresh(id);if(ui.selected?.id!==id)await ui.select(id);toTop();}else{await ui.refresh();await openPlace(ui,id);}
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
if(start.section==='places'&&start.id&&theUi&&theUi.selected?.id!==start.id)await theUi.select(start.id).catch(e=>theUi.error(e));
setView(view);
