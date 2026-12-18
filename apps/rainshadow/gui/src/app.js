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
const num=(value,digits=1)=>value===null||value===undefined?'—':Number(value).toFixed(digits).replace(/\.0$/,'');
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

// ---- maps: parts of Wikimedia Commons location maps with the forecast zones' outlines over them -----------------
// dev/pictures.cjs renders each part, 600 by 600 map units and equirectangular as its source map, and draws the zones'
// outlines from the National Weather Service's zone shapes, so a longitude and a latitude place a pin by straight
// proportion. A zone of an alert is tinted through its own outline, used as a mask, in the hazard's colour.
const MAPS={
  colorado:{title:'Denver and the Front Range',frame:{w:-107.05,e:-104.45,n:40.97,s:38.89},
    credit:{map:'USA Colorado location map',author:'NordNordWest',licence:'CC BY 3.0',url:'https://commons.wikimedia.org/wiki/File:USA_Colorado_location_map.svg',licence_url:'https://creativecommons.org/licenses/by/3.0'},
    zones:['COZ030','COZ031','COZ032','COZ033','COZ034','COZ035','COZ036','COZ037','COZ038','COZ039','COZ040','COZ041','COZ042','COZ043','COZ045','COZ046','COZ212','COZ213','COZ239']},
  bayarea:{title:'San Francisco Bay Area',frame:{w:-122.6445,e:-121.5871,n:38.1129,s:37.267},
    credit:{map:'United States San Francisco Bay Area location map',author:'NordNordWest',licence:'CC BY-SA 3.0',url:'https://commons.wikimedia.org/wiki/File:United_States_San_Francisco_Bay_Area_location_map.svg',licence_url:'https://creativecommons.org/licenses/by-sa/3.0'},
    zones:['CAZ006','CAZ502','CAZ505','CAZ506','CAZ508','CAZ509','CAZ510','CAZ512','CAZ513','CAZ514','CAZ515']}};
const mapOfZone=id=>Object.keys(MAPS).find(k=>MAPS[k].zones.includes(id))||null;
const inMap=(k,p)=>{const f=MAPS[k].frame;return p&&p.lat!=null&&p.lon>=f.w&&p.lon<=f.e&&p.lat>=f.s&&p.lat<=f.n;};
const mapOfPlace=p=>Object.keys(MAPS).find(k=>inMap(k,p))||null;
const mapXY=(k,p)=>{const f=MAPS[k].frame;return [(p.lon-f.w)/(f.e-f.w)*100,(f.n-p.lat)/(f.n-f.s)*100];};
const ZOOMS=[1,1.5,2,3];
// The hazard colours of the weather service's maps, by product, then by kind.
const HAZARD={'Air Quality Alert':'#808080','Avalanche Warning':'#1e90ff','Avalanche Watch':'#f4a460','Beach Hazards Statement':'#40e0d0','Blizzard Warning':'#ff4500','Blowing Dust Advisory':'#bdb76b',
  'Coastal Flood Advisory':'#7cfc00','Coastal Flood Warning':'#228b22','Coastal Flood Watch':'#66cdaa','Cold Weather Advisory':'#afeeee','Dense Fog Advisory':'#708090','Dense Smoke Advisory':'#f0e68c',
  'Extreme Cold Warning':'#0000ff','Extreme Cold Watch':'#5f9ea0','Excessive Heat Warning':'#c71585','Extreme Heat Warning':'#c71585','Fire Weather Watch':'#ffdead','Flash Flood Warning':'#8b0000',
  'Flood Advisory':'#00ff7f','Flood Warning':'#00ff00','Flood Watch':'#2e8b57','Freeze Warning':'#483d8b','Freeze Watch':'#00ffff','Frost Advisory':'#6495ed','Gale Warning':'#dda0dd','Hard Freeze Warning':'#9400d3',
  'Heat Advisory':'#ff7f50','High Surf Advisory':'#ba55d3','High Surf Warning':'#228b22','High Wind Warning':'#daa520','High Wind Watch':'#b8860b','Ice Storm Warning':'#8b008b','Lake Wind Advisory':'#d2b48c',
  'Red Flag Warning':'#ff1493','Rip Current Statement':'#40e0d0','Severe Thunderstorm Warning':'#ffa500','Severe Thunderstorm Watch':'#db7093','Small Craft Advisory':'#d8bfd8','Snow Squall Warning':'#c71585',
  'Special Weather Statement':'#ffe4b5','Wind Advisory':'#d2b48c','Wind Chill Advisory':'#afeeee','Wind Chill Warning':'#b0c4de','Winter Storm Warning':'#ff69b4','Winter Storm Watch':'#4682b4','Winter Weather Advisory':'#7b68ee'};
const KINDCOLOUR={flood:'#00ff00',storm:'#ffa500',winter:'#7b68ee',wind:'#d2b48c',temperature:'#ff7f50',fire:'#ff1493',air_quality:'#808080',other:'#ffe4b5'};
const hazardColour=a=>HAZARD[a.event]||KINDCOLOUR[a.category]||'#ffe4b5';
const swatch=a=>{const s=el('span',{class:'rs-swatch','aria-hidden':'true'});s.style.setProperty('--hz',hazardColour(a));return s;};
const at=(node,[x,y])=>{node.style.left=x+'%';node.style.top=y+'%';return node;};
const zoneList=a=>(a.zones||a.zone_ids.map(id=>({id,name:id}))).map(z=>z.name).join('; ');
// The credit line under a map: the source map, its author and licence, and the zones' source.
const mapCredit=k=>{const c=MAPS[k].credit;return el('p',{class:'rs-mapcredit'},'Map: ',el('a',{href:c.url,rel:'noopener',target:'_blank'},c.map),' by '+c.author+', ',
  el('a',{href:c.licence_url,rel:'license noopener',target:'_blank'},c.licence),', cropped. Zones: National Weather Service.');};
// One map: the zones of the given alerts tinted in their hazard colour, the zones' edges, the places as pins. With
// controls (a place's own pages, as the weather service's point forecast has them): the place's forecast area as a
// green square and a bar with the zoom buttons below.
function regionMap(key,{alerts=[],places=[],current=null,onPlace=null,caption=null,controls=false}={}){
  const m=MAPS[key];
  if(!m)return el('p',{class:'rs-muted'},'No map of this area.');
  let zoom=0;
  const layer=el('div',{class:'rs-map-layer'},picture(IMG+'map/'+key+'.png','Map of the '+m.title,{class:'rs-map-base',width:'600',height:'600'}),
    picture(IMG+'map/'+key+'-zones.svg','',{class:'rs-map-edges','aria-hidden':'true',width:'600',height:'600'}));
  const box=el('div',{class:'rs-map','data-map':key},layer);
  for(const a of alerts)for(const z of a.zone_ids.filter(z=>mapOfZone(z)===key)){
    const t=el('span',{class:'rs-zone','data-zone':z,'data-alert-id':a.id,title:a.event+': '+((a.zones||[]).find(x=>x.id===z)?.name||z)});
    t.style.setProperty('--hz',hazardColour(a));t.style.setProperty('-webkit-mask-image','url('+IMG+'map/'+z+'.svg)');t.style.setProperty('mask-image','url('+IMG+'map/'+z+'.svg)');
    layer.append(t);
  }
  const cur=places.find(p=>p.id===current);
  if(controls&&cur&&inMap(key,cur))layer.append(at(el('span',{class:'rs-fcarea','data-forecast-area':cur.id,title:'Forecast area'}),mapXY(key,cur)));
  for(const p of places){
    if(!inMap(key,p))continue;
    const [x]=mapXY(key,p);
    const pin=go(null,placeHref(p.id),()=>onPlace?.(p.id),{class:'rs-pin'+(x>62?' rs-pin-west':''),'data-place-pin':p.id,...(p.id===current?{'aria-current':'true'}:{})});
    pin.append(el('span',{class:'rs-pin-dot','aria-hidden':'true'}),el('span',{class:'rs-pin-label'},p.label||p.name));
    layer.append(at(pin,mapXY(key,p)));
  }
  const focus=cur&&inMap(key,cur)?mapXY(key,cur):[50,50];box.style.setProperty('--ox',focus[0]+'%');box.style.setProperty('--oy',focus[1]+'%');
  if(!controls)return el('figure',{class:'rs-mapfig'},box,caption?el('figcaption',{},caption):null,mapCredit(key));
  const zoomBtn=(label,glyph,step)=>{const b=el('button',{type:'button',class:'rs-zoombtn','aria-label':label,title:label},glyph);
    b.addEventListener('click',()=>{zoom=Math.max(0,Math.min(ZOOMS.length-1,zoom+step));box.style.setProperty('--z',String(ZOOMS[zoom]));box.dataset.zoom=String(ZOOMS[zoom]);inBtn.disabled=zoom===ZOOMS.length-1;outBtn.disabled=zoom===0;});return b;};
  const inBtn=zoomBtn('Zoom in','+',1),outBtn=zoomBtn('Zoom out','−',-1);outBtn.disabled=true;
  return el('figure',{class:'rs-mapfig rs-mapfig-controls'},el('p',{class:'rs-muted rs-maptools'},'Click a place on the map to open its forecast.'),
    box,el('div',{class:'rs-mapbar'},inBtn,outBtn),
    el('div',{class:'rs-maplegend'},el('span',{class:'rs-fcarea-key','aria-hidden':'true'}),el('span',{},'Forecast area')),
    caption?el('figcaption',{},caption):null,mapCredit(key));
}
// The hazards of a map, each a link to its product: the legend the weather service puts beside its hazard map.
function hazardLegend(ui,alerts){
  const seen=new Map();for(const a of alerts)if(!seen.has(a.event))seen.set(a.event,[]);for(const a of alerts)seen.get(a.event).push(a);
  return seen.size?el('ul',{class:'rs-legend-list'},[...seen].map(([event,list])=>el('li',{},swatch(list[0]),
    list.length===1?go(event,'/alerts/'+encodeURIComponent(list[0].id),()=>showAlert(ui,list[0].id),{'data-alert-link':list[0].id}):el('span',{},event,' ',...list.flatMap((a,i)=>[i?', ':'(',go(String(i+1),'/alerts/'+encodeURIComponent(a.id),()=>showAlert(ui,a.id),{'data-alert-link':a.id})]),')')))):el('p',{class:'rs-muted'},'No hazard in effect.');
}
// "Hazardous Weather Conditions": the products in effect for a place, first on its page.
function hazardPanel(ui,alerts,tz){
  if(!alerts.length)return null;
  return el('section',{class:'rs-hazardpanel','aria-label':'Hazardous weather conditions'},el('h3',{},'Hazardous Weather Conditions'),
    el('ul',{},alerts.map(a=>el('li',{},go((a.status==='upcoming'?a.event+' in effect from '+when(a.onset,a.timezone||tz):a.event)+' until '+when(a.ends,a.timezone||tz),'/alerts/'+encodeURIComponent(a.id),()=>showAlert(ui,a.id),{'data-alert-link':a.id})))));
}
const HAZARD_ICON={wind:'wind_skc',flood:'rain',winter:'snow',storm:'tsra',fire:'smoke',air_quality:'haze',temperature:'hot',other:'fog'};
// A product in effect as the first tile of the extended forecast, in its hazard colour.
function hazardTile(ui,alert,tz){
  const name=alert.category==='temperature'&&/freez|cold|frost|chill/i.test(alert.event)?'cold':/fog/i.test(alert.event)?'fog':/surf|beach|rip/i.test(alert.event)?'rain_showers':HAZARD_ICON[alert.category]||'fog';
  // Orange for an advisory or a statement, red for a warning, as the weather service colours its hazard tiles.
  const kind=/warning/i.test(alert.event)?'warning':/watch/i.test(alert.event)?'watch':'advisory';
  const t=go(null,'/alerts/'+encodeURIComponent(alert.id),()=>showAlert(ui,alert.id),{class:'rs-day rs-hazardtile rs-hz-'+kind,'data-alert-id':alert.id});
  t.append(el('span',{class:'rs-when'},alert.status==='active'?'NOW until':'From '+shortWhen(alert.onset,tz)+' until',el('br'),shortWhen(alert.ends,tz)),
    el('span',{class:'rs-wxbox'},nwsIcon(name,false,alert.event,86)),el('span',{class:'rs-hl'},alert.event));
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
const MODES=['graph','table','history','air'];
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
// The header: a picture band with the site's name across the top, as the weather service's site has one, and the
// sections as a menu bar below it; on a phone the menu folds under a menu button. The footer: the site's pages in
// columns and the forecast office's address block, as at the foot of the service's pages.
function dressHeader(out){
  const bar=document.querySelector('.brand');
  if(bar&&!bar.classList.contains('rs-siteband'))bar.classList.add('rs-siteband');
  // The site's own emblem in the banner, where the weather service has its emblems.
  const mark=document.querySelector('.brand .brand-mark');
  if(mark&&!mark.querySelector('img'))mark.replaceChildren(picture(IMG+'logo.svg','',{width:'44',height:'44'}));
  const brand=document.querySelector('.brand h1');
  if(brand&&!document.querySelector('.rs-tagline'))brand.after(el('p',{class:'rs-tagline'},'Forecasts, alerts and watches for your places'));
  if(bar&&!document.querySelector('.rs-menu')){
    const menu=el('button',{type:'button',class:'rs-menu','aria-label':'Menu','aria-expanded':'false'},el('span',{'aria-hidden':'true'}),el('span',{'aria-hidden':'true'}),el('span',{'aria-hidden':'true'}));
    menu.addEventListener('click',()=>{const open=!document.body.classList.contains('rs-menu-open');document.body.classList.toggle('rs-menu-open',open);menu.setAttribute('aria-expanded',String(open));});
    bar.append(menu);
  }
  document.querySelector('.sidebar-foot')?.replaceChildren();
  const main=document.querySelector('.app-main');
  if(main){document.querySelector('.rs-footer')?.remove();main.append(siteFooter(out));}
}
function siteFooter(out){
  const toSection=sec=>()=>{state.q='';setView('list');return theUi.navigate(sec).then(toTop);};
  const col=(title,links)=>el('section',{class:'rs-footcol'},el('h2',{},title),el('ul',{},links.map(l=>el('li',{},l))));
  const places=out.saved.map(p=>go(p.label||p.name,placeHref(p.id),()=>openPlace(theUi,p.id)));
  const offices=[...new Set(out.saved.map(p=>p.office).filter(Boolean))];
  return el('footer',{class:'rs-footer'},
    el('div',{class:'rs-footcols'},
      col('Forecasts',[go('Your places','/',toSection('places')),go('Find a place','/search?q=',()=>{state.q='';setView('list');return theUi.navigate('places').then(()=>document.querySelector('[data-field=find]')?.focus());})]),
      col('Your places',places.length?places:[el('span',{class:'rs-muted'},'No saved places')]),
      col('Alerts',[go('Watches, warnings and advisories','/alerts',toSection('alerts')),go('Notices','/notices',toSection('notices'))]),
      col('Watches',[go('Your watches','/watches',toSection('watches'))]),
      col('Settings',[go('Units, sources and quiet hours','/settings',toSection('settings'))])),
    el('div',{class:'rs-footbase'},
      el('address',{},el('strong',{},'Rainshadow'),el('span',{},offices.length?'Forecasts and alerts of the '+offices.join(' and '):'Forecasts and alerts for your places')),
      el('p',{class:'rs-footnote'},'Forecasts, observations, alerts and air quality are shown as their sources issued them, in each place’s own time. Forecast icons: National Weather Service. Maps: Wikimedia Commons, credited under each map.')));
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
// Your places, laid out as a forecast office's page on the weather service's site: the place search and the news of
// the hazards in effect across the top; at the left, the saved places in the coloured box where the office has its
// "customize" box; in the middle, the office's name and its sections, a headline graphic for each hazard in effect, the
// hazard map of the two regions with its legend, the text product selector, and the pictures of the other pages. A
// place search is a page of its own, as on the weather service's site.
function placeList(shown,ui){
  if(state.q)return searchPage(ui,state.q);
  const a=aux(ui),hz=(a.alerts||[]).filter(live),tz=accountZone(ui),offices=[...new Set(shown.map(p=>p.office).filter(Boolean))];
  const page=el('div',{class:'rs-listpage rs-places-page rs-office'});
  page.append(el('div',{class:'rs-toprow rs-officetop'},findBox(ui),hazardNews(ui,hz,shown)));
  // The middle column, as the office's page builds it: one full-width row under another.
  const row=(...kids)=>el('div',{class:'rs-officerow'},...kids);
  const main=el('div',{class:'rs-officemain'},
    row(el('div',{class:'rs-officehead'},el('div',{},el('p',{class:'rs-officetitle'},'Rainshadow'),el('p',{class:'rs-crumbs'},go('Rainshadow','/',()=>openList(ui,'places')),' > Your places')),
      el('div',{class:'rs-officearea'},el('strong',{},'Your places'),el('span',{},offices.length?offices.join(' · '):'No saved place yet')))),
    row(officeLinks(ui,shown)),
    row(headlineStories(ui,hz,shown,tz)),
    row(panel('Map of your places','Your places on the map',...hazardMaps(ui,hz,shown))),
    row(productSelector(ui,shown)));
  page.append(el('div',{class:'rs-officecols'},el('aside',{class:'rs-officeside'},myPlaces(ui,shown,hz)),main),productGrid(ui,'places'));
  return page;
}
// The hazard map of the two regions, as an office's page has it: the zones of the products in effect tinted in their
// colours, the places as pins, the legend at the right and the time of the map below.
function hazardMaps(ui,hz,places){
  const a=aux(ui),tz=accountZone(ui);
  const keys=Object.keys(MAPS).filter(k=>places.some(p=>inMap(k,p))||hz.some(x=>x.zone_ids.some(z=>mapOfZone(z)===k)));
  return [el('p',{class:'rs-mapcall'},'Click a place on a map for its detailed forecast.'),
    el('div',{class:'rs-hazardmap'},el('div',{class:'rs-maprow'},(keys.length?keys:Object.keys(MAPS)).map(k=>regionMap(k,{alerts:hz,places,onPlace:id=>openPlace(ui,id),caption:MAPS[k].title}))),
      el('div',{class:'rs-hazardkey'},el('h4',{},'Watches, warnings & advisories'),hazardLegend(ui,hz))),
    el('p',{class:'rs-mapupdate'},'Last map update: '+(a.now?when(a.now,tz):'—'))];
}
// The news across the top: the hazards in effect for the saved places, as the site's headline, with a link to them.
function hazardNews(ui,hz,shown){
  const box=el('section',{class:'rs-topnews','aria-label':'Hazards for your places'});
  if(!hz.length)return box.append(el('h2',{},'No watches, warnings or advisories for your places'),
    el('p',{},shown.length?'Forecasts, current conditions and air quality for your '+shown.length+' saved place'+(shown.length===1?'':'s')+', and your watches there.':'Save a place to follow its forecast, its alerts and your watches there.')),box;
  const at=x=>x.places.map(p=>p.label||p.name).join(' and ');
  box.append(el('h2',{},hz.map(x=>x.event+' for '+at(x)).join('; ')),
    el('p',{},hz.map(x=>x.headline?'...'+x.headline+'...':x.event).join(' ')+' ',go('Read more >','/alerts',()=>openList(ui,'alerts'),{class:'rs-readmore'})));
  return box;
}
// The office's sections, as links under its name.
function officeLinks(ui,shown){
  const first=shown[0],links=[['Current hazards','/alerts',()=>openList(ui,'alerts')]];
  if(first)links.push(['Current conditions',placeHref(first.id),()=>openPlace(ui,first.id)],['Forecasts',placeHref(first.id,'graph'),()=>openPlace(ui,first.id,'graph')],['Air quality',placeHref(first.id,'air'),()=>openPlace(ui,first.id,'air')]);
  links.push(['Watches','/watches',()=>openList(ui,'watches')],['Notices','/notices',()=>openList(ui,'notices')]);
  return el('nav',{class:'rs-officelinks','aria-label':'Office sections'},links.map(([t,h,f])=>go(t,h,f)));
}
// The saved places, in the coloured box at the left: each with its weather now, its hazards and its open watches.
function myPlaces(ui,shown,hz){
  const a=aux(ui),list=el('ul',{class:'rs-myplacelist'});
  for(const p of shown){
    const c=a.conditions?.[p.id],o=c?.observation,u=c?.units,alerts=hz.filter(x=>x.places.some(y=>y.id===p.id));
    list.append(el('li',{'data-place-id':p.id},go(p.label||p.name,placeHref(p.id),()=>openPlace(ui,p.id),{class:'rs-rowlink','data-place-link':p.id}),
      el('span',{class:'rs-muted'},(p.label?p.name+' · ':'')+p.region),
      el('span',{class:'rs-myplacenow'},o?obIcon(o,p.timezone,30):null,o?el('span',{},el('strong',{},num(o.temp,0)+'°'+u.temperature),' '+obWords(o)):el('span',{class:'rs-muted'},'No observation')),
      ...alerts.map(x=>el('span',{class:'rs-myplacehz'},swatch(x),go(x.event,'/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id)))),
      p.alert_rule?.paused?el('span',{},chip('Alerts paused','warn')):null,
      p.open_watches?go(p.open_watches+' open watch'+(p.open_watches===1?'':'es'),'/watches',()=>openList(ui,'watches'),{class:'rs-myplacewatch'}):null));
  }
  if(!shown.length)list.append(el('li',{class:'rs-muted'},'No saved places yet. Find a place by name and save it under your own name for it.'));
  return el('section',{class:'rs-myplaces','aria-label':'Your saved places'},el('h3',{},'Your places'),list,
    ui.has(TOOL.save)&&ui.has(TOOL.search)?el('div',{class:'rs-toolbar'},button('Add place',()=>addPlace(ui).catch(ui.error))):null);
}
// The headline graphics: a tab for each hazard in effect, as an office shows its top stories, each a picture card with
// what, where and when, what to do, and the map of the zones it covers; with nothing in effect, the places' weather now.
function headlineStories(ui,hz,shown,tz){
  const stories=hz.slice(0,3),box=el('section',{class:'rs-stories','aria-label':'Headlines'});
  if(!stories.length){
    const key=mapOfPlace(shown[0]);
    box.append(el('div',{class:'rs-storytabs',role:'tablist'},el('button',{type:'button',role:'tab','aria-selected':'true'},'Weather now at your places')),
      el('div',{class:'rs-storypanel',role:'tabpanel'},el('div',{class:'rs-storycard'},el('div',{class:'rs-storytitle'},el('h4',{},'No watches, warnings or advisories'),el('span',{},'Rainshadow',el('br'),'Your places')),
        el('div',{class:'rs-storybody'},el('div',{class:'rs-storytext'},el('h5',{},'Your places'),el('ul',{},shown.map(p=>{const c=aux(ui).conditions?.[p.id],o=c?.observation;
          return el('li',{},(p.label||p.name)+': '+(o?num(o.temp,0)+'°'+c.units.temperature+', '+obWords(o)+' at '+(p.station?.name||'its station'):'no observation'));}))),
          key?regionMap(key,{places:shown,onPlace:id=>openPlace(ui,id)}):null))));
    return box;
  }
  const tabs=el('div',{class:'rs-storytabs',role:'tablist'}),panels=el('div',{class:'rs-storypanels'});
  stories.forEach((x,i)=>{
    const tab=el('button',{type:'button',role:'tab',id:'rs-story-tab-'+i,'aria-selected':String(i===0),'aria-controls':'rs-story-'+i},x.event+' until '+shortWhen(x.ends,x.timezone||tz));
    const card=storyCard(ui,x,tz),pane=el('div',{class:'rs-storypanel',role:'tabpanel',id:'rs-story-'+i,'aria-labelledby':'rs-story-tab-'+i},card);
    pane.hidden=i!==0;
    tab.addEventListener('click',()=>{for(const t of tabs.children)t.setAttribute('aria-selected',String(t===tab));for(const pn of panels.children)pn.hidden=pn!==pane;});
    tabs.append(tab);panels.append(pane);
  });
  box.append(tabs,panels);
  return box;
}
// One headline graphic, from the alert's latest message: the product's own What, Where, When and Impacts sections and
// its precautions when it is written that way; otherwise its headline alone. Nothing is added to the product's words.
function storyCard(ui,x,tz){
  const zone=x.timezone||tz,key=mapOfZone(x.zone_ids.find(mapOfZone));
  const text=el('div',{class:'rs-storytext'},el('p',{class:'rs-muted'},'Loading…'));
  const card=el('div',{class:'rs-storycard','data-alert-id':x.id},
    el('div',{class:'rs-storytitle'},swatch(x),el('h4',{},x.event),el('span',{},el('span',{'data-office':''},'National Weather Service'),el('br'),when(x.onset,zone))),
    el('div',{class:'rs-storybody'},text,key?el('div',{class:'rs-storymap'},regionMap(key,{alerts:[x],places:x.places,onPlace:id=>openPlace(ui,id)}),
      el('div',{class:'rs-storykey'},el('b',{},'Hazards'),el('span',{},swatch(x),x.event))):null));
  const caption=el('p',{class:'rs-storycaption'},x.headline?'...'+x.headline+'...':x.event);caption.hidden=true;
  const show=el('button',{type:'button',class:'rs-linkbutton','aria-expanded':'false'},'Show caption');
  show.addEventListener('click',()=>{caption.hidden=!caption.hidden;show.textContent=caption.hidden?'Show caption':'Hide caption';show.setAttribute('aria-expanded',String(!caption.hidden));});
  (async()=>{
    const m=ui.has(TOOL.alert)?(await ui.call(TOOL.alert,{id:x.id})).alert:null,msg=m?.messages?.[m.messages.length-1];
    const office=card.querySelector('[data-office]');if(office&&msg?.office)office.textContent=msg.office;
    // The product's own sections; a product without them is shown by its own headline.
    const parts=storyParts(msg?.description||''),own=[['What',parts.WHAT],['Where',parts.WHERE],['When',parts.WHEN],['Impacts',parts.IMPACTS]].filter(([,v])=>v);
    const headline=el('p',{},msg?.headline?'...'+msg.headline+'...':x.headline?'...'+x.headline+'...':x.event);
    text.replaceChildren(...(own.length?[...own,...(msg?.instruction?[['Precautionary/preparedness actions',msg.instruction]]:[])].flatMap(([k,v])=>[el('h5',{},k),el('p',{},v)]):[headline]));
  })().catch(()=>text.replaceChildren(el('p',{},x.headline?'...'+x.headline+'...':x.event)));
  return el('div',{},card,show,caption);
}
// "* WHAT...", "* WHERE...", "* WHEN...", "* IMPACTS..." sections of a weather service product, when it has them.
function storyParts(description){
  const out={},re=/\*\s*(WHAT|WHERE|WHEN|IMPACTS)\.\.\.([\s\S]*?)(?=\n\s*\*\s*[A-Z ]+\.\.\.|$)/g;
  for(const m of String(description).matchAll(re))out[m[1]]=m[2].replace(/\s+/g,' ').trim();
  return out;
}
// The text product selector: the products for the saved places, the selected one opened in this window.
function productSelector(ui,shown){
  const a=aux(ui),pick=el('select',{'aria-label':'Text product'},el('option',{value:''},'Latest text products for your places'));
  const alerts=(a.alerts||[]).slice(0,30);
  if(alerts.length)pick.append(el('optgroup',{label:'Watches, warnings and advisories'},alerts.map(x=>el('option',{value:'alert:'+x.id},x.event+' · '+x.places.map(p=>p.label||p.name).join(', ')+(live(x)?'':' ('+words(x.status)+')')))));
  if(shown.length)pick.append(el('optgroup',{label:'Point forecasts'},shown.map(p=>el('option',{value:'place:'+p.id},'Point forecast · '+(p.label||p.name)))),
    el('optgroup',{label:'Tabular forecasts'},shown.map(p=>el('option',{value:'table:'+p.id},'Tabular forecast · '+(p.label||p.name)))),
    el('optgroup',{label:'Air quality forecasts'},shown.map(p=>el('option',{value:'air:'+p.id},'Air quality forecast · '+(p.label||p.name)))));
  pick.addEventListener('change',()=>{const [k,id]=pick.value.split(':');if(!id)return;
    if(k==='alert')showAlert(ui,id);else openPlace(ui,id,k==='place'?'forecast':k);});
  return el('section',{class:'rs-productpick','aria-label':'Text product selector'},el('h3',{},'Text product selector (the selected product opens in this window)'),el('div',{},pick));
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
    if(!r.places.length){box.replaceChildren(el('h2',{},'No place matched your search'),el('p',{class:'rs-notfound'},'Sorry, “'+q+'” was not found. Try a town, an airport or a county.'));loaded(box);return;}
    const list=el('ul',{class:'rs-matchlist'});
    for(const p of r.places)list.append(el('li',{'data-result-id':p.id},
      go(p.name+', '+p.region,placeHref(p.id),()=>openPlace(ui,p.id),{'data-place-link':p.id}),
      el('span',{class:'rs-muted'},'('+[p.office,zoneLong(p.timezone,aux(ui).now)].filter(Boolean).join(' · ')+')'),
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
const PRODUCTS=[['places','Your places'],['alerts','Watches, warnings and advisories'],['graph','Hourly weather forecast graph'],['table','Tabular forecast'],
  ['history','3 day history'],['air','Air quality forecast'],['watches','Your watches'],['notices','Notices']];
const openList=(ui,name)=>{state.q='';setView('list');return ui.navigate(name).then(toTop);};
function productGrid(ui,here){
  const first=(aux(ui).saved||[])[0];
  const links=PRODUCTS.filter(([k])=>k!==here&&(first||!MODES.includes(k))).map(([k,title])=>{
    const forPlace=MODES.includes(k),href=forPlace?placeHref(first.id,k):k==='places'?'/':'/'+k;
    return el('li',{'data-product':k},go(title,href,forPlace?()=>openPlace(ui,first.id,k):()=>openList(ui,k)),forPlace?el('span',{class:'rs-muted'},' · '+(first.label||first.name)):null);
  });
  return el('nav',{class:'rs-productgrid','aria-label':'Other pages'},el('h3',{},'Other pages'),el('ul',{},links));
}
// Watches, warnings and advisories for your places: the hazard map, then the products.
function alertList(ui){
  const a=aux(ui),liveOnes=(a.alerts||[]).filter(live);
  setCount(liveOnes.length);
  const page=el('div',{class:'rs-listpage rs-wwa-page'});
  page.append(el('div',{class:'rs-intro'},el('h2',{},'Watches, Warnings & Advisories'),el('p',{},liveOnes.length?liveOnes.length+' product'+(liveOnes.length===1?' is':'s are')+' in effect or coming up for your places.':'No product is in effect for your places.')));
  page.append(panel('Hazard map','Hazards in effect for your places',...hazardMaps(ui,liveOnes,a.saved||[])),alertArchive(ui));
  return page;
}
// The products of a month for the zones of the account's places, newest first, a hundred at a time: every alert in the
// data opens from here, whether or not it is still in effect.
const archive={month:null,all:false};
function alertArchive(ui){
  const a=aux(ui),tz=accountZone(ui),now=a.now||null,zones=[...new Set((a.saved||[]).flatMap(p=>p.zone_ids||[]))];
  const months=[];if(now){let [y,m]=isoToWall(now,tz).slice(0,7).split('-').map(Number);for(let i=0;i<24;i++){months.push(y+'-'+String(m).padStart(2,'0'));if(--m===0){m=12;y--;}}}
  archive.month=months.includes(archive.month)?archive.month:months[0]||null;
  const scope=el('select',{'aria-label':'Zones','data-field':'zones'},el('option',{value:'mine'},'The zones of your places'),el('option',{value:'all',...(archive.all?{selected:''}:{})},'Every zone in the data'));
  scope.addEventListener('change',()=>{archive.all=scope.value==='all';page(true).catch(ui.error);});
  const pick=el('select',{'aria-label':'Month','data-field':'month'},months.map(m=>el('option',{value:m,...(m===archive.month?{selected:''}:{})},formatter('UTC',{month:'long',year:'numeric'}).format(new Date(m+'-15T12:00:00Z')))));
  const list=el('ol',{class:'rs-archive'}),more=el('div',{class:'rs-more-row'}),note=el('p',{class:'rs-muted'},'Loading…');
  let cursor=null,ticket=0;
  const monthStart=m=>wallToIso(m+'-01T00:00',tz),nextMonth=m=>{let [y,mo]=m.split('-').map(Number);if(++mo>12){mo=1;y++;}return y+'-'+String(mo).padStart(2,'0');};
  async function page(first){
    const mine=first?++ticket:ticket,m=archive.month;if(!m)return;
    // One call per zone of the account's places, merged by thread.
    const seen=new Map();let total=0,next=null;
    for(const z of !archive.all&&zones.length?zones:[undefined]){
      const r=await ui.call(TOOL.alerts,{...(z?{zone_id:z}:{}),start:monthStart(m),end:monthStart(nextMonth(m)),include_closed:true,limit:100,...(first?{}:cursor?.[z]?{cursor:cursor[z]}:{})});
      for(const x of r.alerts)if(!seen.has(x.id))seen.set(x.id,x);total=Math.max(total,r.total);if(r.next_cursor){(next??={})[z]=r.next_cursor;}
    }
    if(mine!==ticket||!list.isConnected)return;
    if(first)list.replaceChildren();
    const known=new Set([...list.children].map(li=>li.dataset.alertId));
    for(const x of [...seen.values()].filter(x=>!known.has(x.id)).sort((p,q)=>Date.parse(q.onset)-Date.parse(p.onset))){
      const t=x.timezone||tz;
      list.append(el('li',{'data-alert-id':x.id},swatch(x),go(x.event,'/alerts/'+encodeURIComponent(x.id),()=>showAlert(ui,x.id),{class:'rs-rowlink'}),
        el('span',{},' · '+zoneList(x)),el('span',{class:'rs-muted'},' · '+span(x.onset,x.ends,t)+' · '+(x.status==='active'?'In effect':words(x.status)))));
    }
    cursor=next;
    note.replaceChildren(list.children.length?'':archive.all?'No product in this month.':'No product in this month for the zones of your places.');
    more.replaceChildren(...(next?[button('Show more',()=>page(false).catch(ui.error))]:[]));
    loaded(box);
  }
  pick.addEventListener('change',()=>{archive.month=pick.value;page(true).catch(ui.error);});
  // The last six months as cards, each with the number of products in the data and its most frequent ones.
  const cards=el('nav',{class:'rs-monthcards','aria-label':'Recent months'},months.slice(0,6).map(m=>{
    const card=el('button',{type:'button',class:'rs-monthcard','data-month':m},el('strong',{},formatter('UTC',{month:'long',year:'numeric'}).format(new Date(m+'-15T12:00:00Z'))),el('span',{class:'rs-muted'},'…'));
    card.addEventListener('click',()=>{archive.month=m;pick.value=m;page(true).catch(ui.error);});
    (async()=>{const r=await ui.call(TOOL.alerts,{start:monthStart(m),end:monthStart(nextMonth(m)),include_closed:true,limit:100});
      const by=new Map();for(const x of r.alerts)by.set(x.event,(by.get(x.event)||{n:0,a:x})),by.get(x.event).n++;
      card.replaceChildren(card.firstChild,el('span',{class:'rs-count'},r.total+' product'+(r.total===1?'':'s')+' in all zones'),...[...by.values()].sort((x,y)=>y.n-x.n).slice(0,2).map(({n,a})=>el('span',{class:'rs-monthevent'},swatch(a),a.event+(n>1?' ('+n+')':''))));})().catch(()=>{});
    return card;}));
  const box=panel('Product archive','Product archive',cards,el('div',{class:'rs-source-line'},field('Month',pick),field('Zones',scope)),
    el('p',{class:'rs-muted'},'The watches, warnings, advisories and statements of the month, newest first; each opens as issued.'),note,list,more);
  page(true).catch(ui.error);
  return box;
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
      el('td',{},s.latest_issued_at?s.kind==='air_quality'?issuedDay(s.latest_issued_at,tz):when(s.latest_issued_at,tz):'—'),el('td',{},s.is_default?chip('Your default','good'):null)))));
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
  if(m==='history')return historyView(place,ui);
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
function forecastView(place,ui){
  const a=aux(ui),saved=savedPlace(ui,place.id),tz=place.timezone,name=saved?.label||place.name,key=mapOfPlace(place);
  const page=el('article',{class:'rs-page rs-place','data-place-id':place.id,...(saved?{}:{'data-unsaved':''})});
  page.append(backButton(),el('div',{class:'rs-toprow'},findBox(ui),el('div',{class:'rs-titlerow'},placeHead(ui,saved,place,'Point forecast'),placeActions(ui,saved,place))));
  const hazards=el('div',{class:'rs-hazardslot'});
  const {weather,source_id}=forecastArgs(ui,place);
  const sourcePick=select('source',weather.map(s=>[s.id,s.name+(s.id===a.preferences?.default_source_id?' (your default)':'')]),source_id);
  sourcePick.setAttribute('aria-label','Forecast source');
  const issuancePick=el('select',{'aria-label':'Issuance','data-field':'issuance'},el('option',{value:''},'Latest issuance'));
  const issued=el('p',{class:'rs-muted','data-issuance':''}),made=el('p',{class:'rs-muted rs-madefrom'}),banner=el('div');
  const loading=()=>el('p',{class:'rs-muted'},'Loading…');
  const nowBody=el('div',{class:'rs-body'},loading()),dailyBody=el('div',{class:'rs-body rs-dailybody'},loading()),detailBody=el('div',{class:'rs-body'},loading());
  const airBody=el('div',{class:'rs-body'},loading()),aboutBody=el('div',{class:'rs-body'},loading());
  const watches=(a.watches||[]).filter(w=>w.place.id===place.id&&openWatch(w)),st=place.station;
  page.append(hazards,
    el('section',{class:'rs-panel rs-nowpanel','aria-label':'Current conditions'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Current conditions at'),st?st.name+' ('+st.id+')':name,
      st?el('small',{class:'rs-stationpos'},'Lat: '+num(Math.abs(st.lat),5)+'°'+(st.lat<0?'S':'N')+'  Lon: '+num(Math.abs(st.lon),5)+'°'+(st.lon<0?'W':'E')+'  Elev: '+num(st.elevation_m*3.28084,0)+'ft.'):null),nowBody),
    el('section',{class:'rs-panel','aria-label':'Daily forecast'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Extended forecast for'),name),dailyBody));
  const more=panel('More forecasts','Additional forecasts and information',el('div',{class:'rs-links rs-links-cols'},
    modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'table','Tabular forecast'),modeLink(ui,place,'history','3 day history'),modeLink(ui,place,'air','Air quality forecast'),
    go('Earlier issuances of this forecast','#issuance',()=>{issuancePick.focus();issuancePick.scrollIntoView({block:'center'});}),
    go('Watches, warnings and advisories','/alerts',()=>openList(ui,'alerts')),go('Your watches','/watches',()=>openList(ui,'watches'))));
  const others=(a.saved||[]).filter(p=>p.id!==place.id);
  const mapPanel=panel('Map',key?MAPS[key].title:'Map',key?regionMap(key,{places:[place,...others],current:place.id,onPlace:id=>openPlace(ui,id),controls:true}):el('p',{class:'rs-muted'},'No map of this place.'));
  page.append(el('section',{class:'rs-panel rs-sourcebar','aria-label':'Forecast source'},el('h3',{class:'rs-panel-head'},'Forecast source and issuance'),
      el('div',{class:'rs-body'},el('div',{class:'rs-source-line'},field('Forecast from',sourcePick),field('Issuance',issuancePick)),issued,made,banner)),
    el('div',{class:'rs-cols'},
      el('div',{class:'rs-col'},el('section',{class:'rs-panel','aria-label':'Detailed forecast'},el('h3',{class:'rs-panel-head'},'Detailed forecast'),detailBody),
        el('section',{class:'rs-panel','aria-label':'Air quality'},el('h3',{class:'rs-panel-head'},'Air quality'),airBody),
        saved?panel('Watches here','Open watches here',watches.length?el('ul',{class:'rs-placelinks'},watches.map(w=>el('li',{},go(w.label||'Watch','/watches/'+encodeURIComponent(w.id),()=>showWatch(ui,w.id),{'data-watch-id':w.id}),el('small',{},' '+span(w.start,w.end,tz)+' · '+words(w.status))))):el('p',{class:'rs-muted'},'No open watch for this place.')):null,
        more),
      el('div',{class:'rs-col'},mapPanel,el('section',{class:'rs-panel','aria-label':'About this forecast'},el('h3',{class:'rs-panel-head'},'About this forecast'),aboutBody),yourPlaces(ui,place.id))));
  issuancePick.id='issuance';
  sourcePick.addEventListener('change',()=>{state.source.set(place.id,{source_id:sourcePick.value});syncRoute();fill().catch(ui.error);});
  issuancePick.addEventListener('change',()=>{state.source.set(place.id,{source_id:sourcePick.value,issuance_id:issuancePick.value||undefined});syncRoute();fill().catch(ui.error);});
  let ticket=0;
  async function fill(){
    const mine=++ticket,{source_id,args}=forecastArgs(ui,place);
    const airSource=a.preferences?.default_air_source_id;
    const [cond,hours,days,list,aq,al]=await Promise.all([ui.call(TOOL.conditions,{id:place.id}),ui.call(TOOL.hourly,{...args,limit:1}),ui.call(TOOL.daily,args),
      allIssuances(ui,place.id,source_id),airSource?ui.call(TOOL.daily,{id:place.id,source_id:airSource}):null,ui.has(TOOL.alerts)?ui.call(TOOL.alerts,{id:place.id}):null]);
    if(mine!==ticket||!page.isConnected)return;
    const alerts=(al?.alerts||[]).filter(live).map(x=>({...x,timezone:x.timezone||tz}));
    hazards.replaceChildren(alerts.length?hazardPanel(ui,alerts,tz):el('p',{class:'rs-calm'},el('strong',{},'No hazards in effect'),' for '+name+'.'));
    if(key)mapPanel.querySelector('.rs-mapfig')?.replaceWith(regionMap(key,{alerts,places:[place,...others],current:place.id,onPlace:id=>openPlace(ui,id),controls:true}));
    issuancePick.replaceChildren(el('option',{value:''},'Latest issuance'));
    for(const i of list)issuancePick.append(el('option',{value:i.id},'Issued '+when(i.issued_at,tz)+(i.is_latest?' (latest)':'')));
    issuancePick.value=(state.source.get(place.id)||{}).issuance_id||'';
    const used=hours.issuance||days.issuance;
    issued.replaceChildren(used?'Issued '+when(used.issued_at,tz)+' by '+hours.source.name+(used.is_latest?', the latest of '+list.length:', one of '+list.length+' issuances'):'');issued.dataset.issuanceId=used?used.id:'';
    made.replaceChildren(used?.products?.length?'Made from '+used.products.map(p=>'the '+p.title+(p.issued_at?' issued '+when(p.issued_at,tz):'')).join(' and ')+(used.products[0].issuer?', '+used.products[0].issuer:'')+'.':'');
    banner.replaceChildren();
    if(used&&!used.is_latest)banner.append(el('div',{class:'rs-banner','data-tone':'warn','data-earlier':'true'},el('p',{},el('strong',{},'You are looking at an earlier issuance.'),' Newer forecasts from this source exist.'),
      el('div',{},button('Show the latest',()=>{state.source.set(place.id,{source_id});syncRoute();fill().catch(ui.error);},true))));
    nowBody.replaceChildren(nowCard(cond,place,[modeLink(ui,place,'history','3 day history'),modeLink(ui,place,'graph','Hourly weather forecast'),modeLink(ui,place,'table','Tabular forecast'),modeLink(ui,place,'air','Air quality forecast')]));
    dailyBody.replaceChildren(dayCards(days,alerts.map(x=>hazardTile(ui,x,tz)),alerts,tz));
    detailBody.replaceChildren(detailedRows(days));
    aboutBody.replaceChildren(definition([['Point forecast',place.name+(place.lat!=null?', '+num(Math.abs(place.lat),2)+'°N '+num(Math.abs(place.lon),2)+'°W'+(place.elevation_ft!=null?' (Elev. '+place.elevation_ft+' ft)':''):'')],
      ['Area',place.region],['Forecast office',place.office||'—'],['Source',hours.source?.name||sourceName(ui,source_id)],['Last update',used?when(used.issued_at,tz):'—'],
      ['Forecast valid',used?.first_hour?when(used.first_hour,tz)+' – '+when(used.last_hour,tz):used?.first_date?dayOf(used.first_date)+' – '+dayOf(used.last_date):'—']]));
    airBody.replaceChildren(...[aq?airTable(aq):el('p',{class:'rs-muted'},'No air-quality source is set in your settings.'),aq?el('div',{},modeLink(ui,place,'air','Air quality forecast')):null].filter(Boolean));
    loaded(page);
  }
  fill().catch(ui.error);
  return page;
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
  const named=(name,own)=>!name?own:tiles&&/\bTHROUGH\b/i.test(name)?own:titleWords(name);
  for(const d of r.rows){
    if(d.day_name||d.summary||d.high!=null)out.push({kind:'day',date:d.date,name:named(d.day_name,weekday(d.date)),span:d.day_name,temp:d.high,pop:d.pop_day,short:d.headline||null,text:d.summary||null});
    if(d.night_name||d.night_summary||d.low!=null)out.push({kind:'night',date:d.date,name:named(d.night_name,weekday(d.date)+' Night'),span:d.night_name,temp:d.low,pop:d.pop_night,short:d.night_headline||null,text:d.night_summary||null});
  }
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
function nowCard(r,place,links=[]){
  const o=r.observation,u=r.units,tz=place.timezone;
  if(!o)return el('p',{class:'rs-muted'},'No observation has been reported for this place.');
  const f=u.temperature==='F',cOf=v=>f?(v-32)*5/9:v,fOf=v=>f?v:v*9/5+32,other=v=>f?num(cOf(v),0)+'°C':num(fOf(v),0)+'°F';
  // Humidity as the weather service gives it for a station that reports none: from the temperature and dew point.
  const rh=o.humidity!=null?o.humidity:o.temp!=null&&o.dewpoint!=null?Math.round(100*Math.exp(17.625*cOf(o.dewpoint)/(243.04+cOf(o.dewpoint)))/Math.exp(17.625*cOf(o.temp)/(243.04+cOf(o.temp)))):null;
  const wind=o.wind==null?null:o.wind===0?'Calm':(o.wind_dir!=null?compass(o.wind_dir)+' ':o.wind_variable?'Variable ':'')+num(o.wind,0)+' '+u.wind+(o.gust!=null?' G '+num(o.gust,0)+' '+u.wind:'');
  const rows=[['Humidity',rh!=null?rh+'%':null],['Wind Speed',wind],['Barometer',o.altimeter_inhg!=null?num(o.altimeter_inhg,2)+' in'+(o.pressure_mb!=null?' ('+num(o.pressure_mb,1)+' mb)':''):null],
    ['Dewpoint',o.dewpoint!=null?num(o.dewpoint,0)+'°'+u.temperature+' ('+other(o.dewpoint)+')':null],['Visibility',o.visibility_mi!=null?num(o.visibility_mi,2)+' mi':null],
    ['Last update',when(o.observed_at,tz)]].filter(([,v])=>v!=null);
  return el('div',{class:'rs-cond','data-observation':o.id},
    el('div',{class:'rs-nowtemp'},obIcon(o,tz,134),el('div',{},el('p',{class:'rs-nowsky'},obWords(o)),el('p',{class:'rs-big'},num(o.temp,0)+'°'+u.temperature),el('p',{class:'rs-alt'},other(o.temp)))),
    definition(rows),
    links.length?el('div',{class:'rs-links'},el('strong',{},'More information'),...links):null);
}
// The periods as the weather service's tiles: the name, a picture with the chance of precipitation in its corner, a
// short forecast and one temperature, the high by day and the low by night. Nine periods, as the service shows. A
// hazard in effect is the first tile, in orange, and its band runs over the periods it covers.
function dayCards(r,tiles=[],alerts=[],tz='UTC'){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no daily forecast for this place.');
  const u=r.units;let banded=null;
  const covering=p=>{const from=Date.parse(wallToIso(p.date+'T'+(p.kind==='day'?'06:00':'18:00'),tz)),to=from+12*3600000;return alerts.filter(a=>Date.parse(a.onset||0)<to&&Date.parse(a.ends)>from);};
  const ps=periods(r,{tiles:true}).slice(0,9);
  return el('div',{class:'rs-daysbox'},el('div',{class:'rs-days','data-issuance-id':r.issuance.id},...tiles,ps.map(p=>{
    const hz=covering(p),band=hz.length?el('span',{class:'rs-band','data-alert-id':hz[0].id},banded===hz[0].id?'':hz[0].event):el('span',{class:'rs-band rs-band-none','aria-hidden':'true'});if(hz.length)banded=hz[0].id;
    const t=p.temp==null?null:p.kind==='day'?el('span',{class:'rs-hi'},'High: '+num(p.temp,0)+' °'+u.temperature):el('span',{class:'rs-lo'},'Low: '+num(p.temp,0)+' °'+u.temperature);
    return el('div',{class:'rs-day'+(hz.length?' rs-inhazard':''),'data-date':p.date,'data-period':p.kind},band,el('span',{class:'rs-when'},p.name),
      periodPicture(p.short,p.kind==='night',p.pop),el('span',{class:'rs-temps'},t),el('span',{class:'rs-hl'},p.short||(p.pop!=null?'Precipitation '+p.pop+'%':'')));})),coverageNote(r.coverage,'days',r.rows.length));
}

// The 48 hours of the hourly weather graph and the tabular forecast: the period offered, back and forward by two
// days inside the issuance; the same controls on both pages.
const graphStart=new Map();// place, source and issuance -> the start of the 48 hours shown
// The elements of the hourly pages: the key, its row name, its value as printed, its colour (as the weather service
// colours its tabular forecast) and the check box that shows it. A row appears only when the issuance has the element.
const COVERWORD={S:'SChc',C:'Chc',L:'Lkly',D:'Def',O:'Ocnl',I:'Iso',N:'Num',W:'Wide',A:'Areas',P:'Patchy'};
const COVERLEVEL={S:0,I:0,P:0,C:1,A:1,L:2,N:2,D:3,O:3,W:3};
const WXNAME={rain:'Rain',rain_showers:'Rain Showers',drizzle:'Drizzle',tstms:'Thunder',snow:'Snow',snow_showers:'Snow Showers',freezing_rain:'Freezing Rain',freezing_drizzle:'Freezing Drizzle',sleet:'Sleet'};
const WXCOLOUR={rain:'#008000',rain_showers:'#008000',drizzle:'#2e8b57',tstms:'#cc0000',snow:'#0000cc',snow_showers:'#0000cc',freezing_rain:'#9900cc',freezing_drizzle:'#9900cc',sleet:'#cc6600'};
const OBVIS={F:'Fog',PF:'Patchy Fog','F+':'Dense Fog',FG:'Fog',BR:'Mist',HZ:'Haze',K:'Smoke',BS:'Blowing Snow',BD:'Blowing Dust',BN:'Blowing Sand'};
const PTYPE={R:'Rain',S:'Snow',Z:'Freezing'};
// The hours a value covers ("12 hr" for a 12-hour chance), named once in the row's name.
const spanOf=(rows,k)=>{const hs=[...new Set(rows.map(h=>h[k+'_hours']).filter(Boolean))];return hs.length?' ('+hs.join('/')+' hr)':'';};
const hourRows=u=>[
  ['temp','Temperature (°'+u.temperature+')',h=>num(h.temp,0),'#ff0000','temp'],['dewpoint','Dewpoint (°'+u.temperature+')',h=>num(h.dewpoint,0),'#008000','dewpoint'],
  ['wind_chill','Wind Chill (°'+u.temperature+')',h=>num(h.wind_chill,0),'#0000ff','wind_chill'],['heat_index','Heat Index (°'+u.temperature+')',h=>num(h.heat_index,0),'#ff6600','heat_index'],
  ['wind','Surface Wind ('+u.wind+')',h=>num(h.wind,0),'#800080','wind'],['dir','Wind Dir',h=>h.wind_from||compass(h.wind_dir),'#000000','wind_dir'],
  ['gust','Gust',h=>num(h.gust,0),'#000000','gust'],['clouds','Clouds',h=>h.clouds,'#000099','clouds'],
  ['pop','Precipitation Potential (%)',h=>h.pop,'#996633','pop'],['precip','Precipitation ('+u.precipitation+')',h=>num(h.precip,2),'#996633','precip'],
  ['humidity','Relative Humidity (%)',h=>String(Math.round(h.humidity)),'#006600','humidity'],['thunder_prob','Thunder (%)',h=>h.thunder_prob,'#cc0000','thunder_prob'],
  ...Object.keys(WXNAME).map(k=>['wx.'+k,WXNAME[k],h=>COVERWORD[h.wx[k][0]]||h.wx[k],WXCOLOUR[k],'weather']),
  ['wx.obvis','Obstructions',h=>OBVIS[h.wx.obvis]||h.wx.obvis,'#666666','weather'],['wx.precip_type','Precipitation Type',h=>PTYPE[h.wx.precip_type]||h.wx.precip_type,'#666666','weather']];
const rowHas=(rows,k)=>k.startsWith('wx.')?rows.some(h=>h.wx?.[k.slice(3)]):k==='dir'?rows.some(h=>h.wind_from||h.wind_dir!=null):rows.some(h=>h[k]!=null);
const GRAPH=[
  ['Temperature',[['temp','Temperature'],['dewpoint','Dewpoint'],['wind_chill','Wind Chill'],['heat_index','Heat Index']]],
  ['Wind',[['wind','Surface Wind'],['gust','Gust'],['wind_dir','Wind Direction']]],
  ['Sky and moisture',[['humidity','Relative Humidity'],['pop','Precipitation Potential'],['thunder_prob','Thunder'],['clouds','Clouds (table)'],['precip','Amount (table)']]],
  ['Weather',[['weather','Rain, snow, thunder and fog']]]];
function hoursPage(place,ui,kind,title,render){
  const saved=savedPlace(ui,place.id),tz=place.timezone,name=saved?.label||place.name;
  const page=el('article',{class:'rs-page rs-hourly','data-place-id':place.id,'data-mode':kind});
  const updated=el('span',{class:'rs-muted'},''),inner=el('div',{class:'rs-inner'});
  const box=el('div',{class:'rs-hours-box'},el('p',{class:'rs-muted'},'Loading…'));
  const period=el('select',{'aria-label':'48-hour period starting'}),backBtn=button('Back 2 Days',()=>move(-48)),fwdBtn=button('Forward 2 Days',()=>move(48));
  const extra=render.controls?render.controls(()=>redraw?.()):null;
  inner.append(...[el('div',{class:'rs-pointline'},el('span',{},el('strong',{},'Point Forecast: '),place.name+', '+place.region,
      place.lat!=null?el('br'):null,place.lat!=null?num(Math.abs(place.lat),2)+'N '+num(Math.abs(place.lon),2)+'W'+(place.elevation_ft!=null?' (Elev. '+place.elevation_ft+' ft)':''):null),updated),
    el('h2',{class:'rs-titlebar'},title),extra,
    el('div',{class:'rs-period'},el('div',{},el('span',{},'48-Hour Period Starting:'),period),el('div',{},backBtn,fwdBtn)),box,
    panel('More forecasts','Additional forecasts and information',el('div',{class:'rs-links rs-links-cols'},modeLink(ui,place,'forecast','7-day forecast for '+name),
      kind==='graph'?modeLink(ui,place,'table','Tabular forecast'):modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'history','3 day history'),modeLink(ui,place,'air','Air quality forecast')))].filter(Boolean));
  page.append(backButton(),inner);
  let redraw=null,first=null,last=null,ticket=0;
  const HOUR=3600000,iso=ms=>new Date(ms).toISOString();
  // The 48 hours shown are kept per place, source and issuance; Back and Forward stay inside the issuance.
  const keyOf=()=>{const {args}=forecastArgs(ui,place);return place.id+'|'+(args.source_id||'')+'|'+(args.issuance_id||'latest');};
  function move(hours){const base=graphStart.get(keyOf())||first;if(!base||!first)return;
    const next=Math.min(Math.max(Date.parse(first),Date.parse(base)+hours*HOUR),Date.parse(last||first));
    graphStart.set(keyOf(),iso(next));fill().catch(ui.error);}
  period.addEventListener('change',()=>{graphStart.set(keyOf(),period.value);fill().catch(ui.error);});
  async function fill(){
    const mine=++ticket,{args}=forecastArgs(ui,place);
    // The issuance's own first hour when it is an earlier one; the current hour for the latest.
    const head=await ui.call(TOOL.hourly,{...args,limit:1});
    first=head.start;last=head.issuance?.last_hour||null;
    let start=graphStart.get(keyOf())||first;
    if(Date.parse(start)<Date.parse(first)||(last&&Date.parse(start)>Date.parse(last)))start=first;
    const r=await ui.call(TOOL.hourly,{...args,start,end:iso(Date.parse(start)+48*HOUR),limit:48});
    if(mine!==ticket||!page.isConnected)return;
    updated.replaceChildren(r.issuance?'Last Update: '+when(r.issuance.issued_at,tz)+' · '+r.source.name:'');
    period.replaceChildren();
    for(let t=Date.parse(first);last&&t<=Date.parse(last);t+=12*HOUR)period.append(el('option',{value:iso(t)},when(iso(t),tz)));
    if(![...period.options].some(o=>Date.parse(o.value)===Date.parse(start)))period.prepend(el('option',{value:start},when(start,tz)));
    period.value=[...period.options].find(o=>Date.parse(o.value)===Date.parse(start)).value;
    backBtn.disabled=Date.parse(start)<=Date.parse(first);
    fwdBtn.disabled=!last||Date.parse(start)+48*HOUR>Date.parse(last);
    if(!r.issuance||!r.rows.length){box.replaceChildren(el('p',{class:'rs-muted'},r.issuance?'This issuance has no hourly forecast for these hours.':'This source has no hourly forecast for this place.'));loaded(page);return;}
    const out=render.body(r,tz);redraw=out.draw||null;box.replaceChildren(out.node);redraw?.();
    loaded(page);
  }
  fill().catch(ui.error);
  return page;
}
function elementControls(redraw){
  const controls=el('div',{class:'rs-controls'});
  for(const [legend,items] of GRAPH)controls.append(el('fieldset',{class:'rs-ctl'},el('legend',{},legend),items.map(([key,label])=>{
    const box=el('input',{type:'checkbox','data-series':key,...(graphShown.has(key)?{checked:''}:{})});
    box.addEventListener('change',()=>{if(box.checked)graphShown.add(key);else graphShown.delete(key);redraw();});
    return el('label',{},box,label);})));
  return controls;
}
const graphShown=new Set(['temp','dewpoint','wind_chill','heat_index','wind','gust','wind_dir','humidity','pop','thunder_prob','clouds','precip','weather']);
function graphView(place,ui){
  return hoursPage(place,ui,'graph','Hourly Weather Forecast Graph',{controls:elementControls,body:(r,tz)=>hourGraph(r,tz)});
}
// The tabular forecast: a row per element and a column per forecast hour, a block per day, as the weather service
// prints its tabular forecast.
function tableView(place,ui){
  return hoursPage(place,ui,'table','Tabular Forecast',{controls:elementControls,body:(r,tz)=>{const node=hourGrid(r,tz);return {node,draw:()=>showRows(node)};}});
}
const showRows=node=>{for(const tr of node.querySelectorAll('tr[data-row]'))tr.hidden=!graphShown.has(tr.dataset.box);};
const COMPASS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const compass=d=>d==null?'--':COMPASS[Math.round(d/22.5)%16];
function hourGrid(r,tz){
  const u=r.units,zone=zoneName(tz,r.rows[0]?.start),elements=new Set(r.issuance.elements||[]);
  const ROWS=hourRows(u).filter(([k])=>rowHas(r.rows,k)||(k==='gust'&&elements.has('gust'))).map(([k,label,...rest])=>[k,['pop','precip','thunder_prob'].includes(k)?label.replace(/\)$/,'')+spanOf(r.rows,k==='thunder_prob'?'thunder':k).replace(/^ \(/,', ')+')':label,...rest]);
  const wrap=el('div',{class:'rs-grids','data-issuance-id':r.issuance.id});
  // A block per 24 hours, as the service prints them.
  const blocks=[];for(const h of r.rows){const d=Math.floor((Date.parse(h.start)-Date.parse(r.start))/86400000);(blocks[d]??=[]).push(h);}
  blocks.filter(Boolean).forEach((hours,b)=>{
    const table=el('table',{class:'rs-tabular','data-block':String(b)});
    const dateRow=el('tr',{},el('th',{scope:'row',class:'rs-rowname'},'Date'));
    let run=null;
    for(const h of hours){const d=formatter(tz,{month:'2-digit',day:'2-digit'}).format(new Date(h.start));
      if(run&&run.d===d){run.cell.colSpan+=1;}else{run={d,cell:el('th',{scope:'colgroup',class:'rs-datecell'},d)};dateRow.append(run.cell);}}
    const hourRow=el('tr',{},el('th',{scope:'row',class:'rs-rowname'},'Hour ('+zone+')'),hours.map(h=>el('th',{scope:'col'},String(localHour(h.start,tz)).padStart(2,'0'))));
    const body=el('tbody',{},dateRow,hourRow,ROWS.map(([k,label,cell,colour,boxKey])=>{
      const tr=el('tr',{'data-row':k,'data-box':boxKey},el('th',{scope:'row',class:'rs-rowname'},label),
        hours.map(h=>el('td',{},k.startsWith('wx.')?(h.wx?.[k.slice(3)]?cell(h):'--'):k==='dir'?(h.wind_from||h.wind_dir!=null?cell(h):''):h[k]==null?'':cell(h))));
      tr.style.setProperty('--row',colour);return tr;}));
    table.append(body);wrap.append(el('div',{class:'rs-scroll'},table));
  });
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
// gridline every hour and a darker one at midnight, values printed every few hours, and a legend box at the top right
// of each panel. Temperature, dew point and feels-like in one panel; surface wind and gusts with wind barbs in the
// next; sky cover, precipitation potential and relative humidity as lines in a third; then rain, snow and thunder as
// rows shaded by chance, likely and definite.
function hourGraph(r,tz){
  const u=r.units,rows=r.rows,el0=Date.parse(r.start),HOUR=3600000,N=48;
  const canvas=el('canvas',{class:'rs-graph',role:'img','data-rows':String(rows.length),'aria-label':'Hourly weather forecast graph, 48 hours from '+when(r.start,tz)});
  const readout=el('p',{class:'rs-muted rs-readout','aria-live':'polite'});
  let active=-1;
  const M={l:46,r:46,t:20};
  const FONT='11px Arial,Helvetica,sans-serif',BOLD='bold 11px Arial,Helvetica,sans-serif';
  const slot=row=>Math.round((Date.parse(row.start)-el0)/HOUR);
  const has=k=>rows.some(x=>x[k]!=null);
  const wxKeys=['rain','rain_showers','drizzle','tstms','snow','snow_showers','freezing_rain','freezing_drizzle','sleet'].filter(k=>rows.some(x=>x.wx?.[k]));
  const PANELS=[
    {id:'temp',unit:'°'+u.temperature,h:150,lines:[['temp','Temperature (°'+u.temperature+')','#ff0000'],['dewpoint','Dewpoint (°'+u.temperature+')','#008000'],['wind_chill','Wind Chill (°'+u.temperature+')','#0000ff'],['heat_index','Heat Index (°'+u.temperature+')','#ff6600']]},
    {id:'wind',unit:u.wind,h:130,lines:[['wind','Surface Wind ('+u.wind+')','#800080'],['gust','Gusts ('+u.wind+')','#0000ff']],barbs:true,zero:true},
    {id:'moist',unit:'%',h:130,max:100,lines:[['humidity','Relative Humidity (%)','#006600'],['pop','Precipitation Potential (%)','#996633'],['thunder_prob','Thunder (%)','#cc0000']]},
    ...wxKeys.map(k=>({id:'wx-'+k,h:70,wx:k,lines:[[k,WXNAME[k],WXCOLOUR[k]]]}))].map(p=>({...p,lines:p.lines.filter(([k])=>p.wx||has(k))})).filter(p=>p.lines.length);
  const ROWS=hourRows(u);
  const tell=i=>{const row=rows.find(x=>slot(x)===i);if(!row){readout.textContent=(matchMedia('(hover:none)').matches?'Tap':'Point at')+' a forecast hour to read its values.';return;}
    readout.textContent=hourOf(row.start,tz)+': '+ROWS.filter(([k])=>rowHas([row],k)).map(([,label,f])=>label+' '+f(row)).join(', ');};
  function draw(){
    const cssW=Math.max(320,Math.round(canvas.getBoundingClientRect().width||800)),gap=8;
    const shown=PANELS.filter(p=>p.lines.some(([k])=>graphShown.has(p.wx?'weather':k))||(p.barbs&&graphShown.has('wind_dir')&&has('wind')));
    const cssH=M.t+shown.reduce((s,p)=>s+p.h+gap+16,0)+4,dpr=Math.min(3,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(cssW*dpr)||canvas.height!==Math.round(cssH*dpr)){canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);}
    const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,cssW,cssH);c.fillStyle='#fff';c.fillRect(0,0,cssW,cssH);
    const w=cssW-M.l-M.r,step=w/N,x=i=>M.l+(i+.5)*step,hourAt=i=>new Date(el0+i*HOUR).toISOString();
    c.font=FONT;c.textBaseline='middle';
    const day=t=>formatter(tz,{weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(new Date(t));
    const ampm=t=>formatter(tz,{hour:'numeric',hour12:true}).format(new Date(t)).replace(/\s/g,'').toLowerCase();
    let top=M.t;
    if(!shown.length){c.fillStyle='#98a2b3';c.textAlign='center';c.fillText('Nothing chosen to show',M.l+w/2,M.t+20);}
    for(const p of shown){
      const lines=p.lines.filter(([k])=>graphShown.has(p.wx?'weather':k)),ph=p.h,y0=top+14;
      // The date at the panel's top at each midnight, night hours in grey, a gridline every hour, darker at midnight.
      for(let i=0;i<N;i++)if(isNight(hourAt(i),tz)){c.fillStyle='#e6e6e6';c.fillRect(M.l+i*step,y0,step+.5,ph);}
      // The date inside the panel's top at each midnight, and at its start when the first midnight is far enough away.
      c.fillStyle='#333';c.font=FONT;c.textAlign='left';
      const mids=[...Array(N).keys()].filter(i=>localHour(hourAt(i),tz)===0),firstGap=mids.length?mids[0]*step:Infinity;
      for(const i of [...(firstGap>c.measureText(day(hourAt(0))).width+12?[0]:[]),...mids])c.fillText(day(hourAt(i)),M.l+i*step+3,y0+8);
      for(let i=0;i<=N;i++){const t=hourAt(i);c.strokeStyle=i<N&&localHour(t,tz)===0?'#555':'#d4d8dc';c.lineWidth=1;c.beginPath();c.moveTo(Math.round(M.l+i*step)+.5,y0);c.lineTo(Math.round(M.l+i*step)+.5,y0+ph);c.stroke();}
      c.strokeStyle='#5b6670';c.lineWidth=1;c.strokeRect(M.l+.5,y0+.5,w,ph);
      if(p.wx){
        // A weather row as the service draws it: a bar per forecast hour up to its coverage, slight chance to definite.
        const levels=['SChc','Chc','Lkly','Def'],lh=(ph-6)/4;
        levels.forEach((name,j)=>{const yy=y0+ph-3-lh*(j+.5);c.fillStyle='#333';c.textAlign='right';c.fillText(name,M.l-4,yy);c.textAlign='left';c.fillText(name,M.l+w+4,yy);});
        for(const row of rows){const v=row.wx?.[p.wx];if(!v)continue;const lvl=COVERLEVEL[v[0]]??1,i=slot(row);c.fillStyle=i===active?'#101828':p.lines[0][2];c.fillRect(x(i)-Math.max(2,step*1.2)/2,y0+ph-3-lh*(lvl+1),Math.max(2,step*1.2),lh*(lvl+1));}
      }else{
        const vals=lines.flatMap(([k])=>rows.map(row=>row[k])).filter(v=>v!=null);
        let lo=p.max?0:Math.floor(Math.min(...vals,p.zero?0:Infinity)),hi=p.max||Math.ceil(Math.max(...vals,1));
        if(p.id==='temp'&&vals.length){lo=Math.floor((Math.min(...vals)-3)/10)*10;hi=Math.ceil((Math.max(...vals)+3)/10)*10;}
        if(p.id==='wind'){lo=0;hi=Math.max(10,Math.ceil(Math.max(0,...vals)*1.15/10)*10);}
        const barbs=p.barbs&&graphShown.has('wind_dir'),plotTop=y0+6,plotH=ph-(barbs?36:12),y=v=>plotTop+plotH-(v-lo)/(hi-lo||1)*plotH;
        const tick=[5,10,20,25,50].find(t=>(hi-lo)/t<=6)||50;
        for(let v=Math.ceil(lo/tick)*tick;v<=hi+1e-9;v+=tick){c.strokeStyle='#cfd5da';c.beginPath();c.moveTo(M.l,Math.round(y(v))+.5);c.lineTo(M.l+w,Math.round(y(v))+.5);c.stroke();
          c.fillStyle='#333';c.textAlign='right';c.fillText(v+(p.unit==='%'?'%':p.id==='temp'?'°':''),M.l-4,y(v));c.textAlign='left';c.fillText(v+(p.unit==='%'?'%':p.id==='temp'?'°':''),M.l+w+4,y(v));}
        for(const [k,,color] of lines){
          // A line through the forecast hours that have the element, broken where it has none; a value at every point.
          const pts=rows.filter(row=>row[k]!=null).map(row=>[slot(row),row[k]]);
          c.save();c.strokeStyle=color;c.lineWidth=1.6;c.lineJoin='round';
          for(let j=0;j<pts.length;j++){const [i,v]=pts[j],prev=pts[j-1],gapRow=prev&&rows.some(row=>slot(row)>prev[0]&&slot(row)<i&&row[k]==null);
            if(j&&!gapRow){c.beginPath();c.moveTo(x(prev[0]),y(prev[1]));c.lineTo(x(i),y(v));c.stroke();}}
          c.fillStyle=color;for(const [i,v] of pts){c.beginPath();c.arc(x(i),y(v),2.2,0,2*Math.PI);c.fill();}
          c.font=FONT;c.textAlign='center';for(const [i,v] of pts)c.fillText(num(v,0)+(p.unit==='%'?'%':p.id==='temp'?'°':''),x(i),y(v)-9);c.restore();
        }
        if(barbs){c.strokeStyle='#1f2937';c.fillStyle='#1f2937';c.lineWidth=1.2;
          for(const row of rows)if(row.wind!=null&&(row.wind_dir!=null||row.wind_from))windBarb(c,x(slot(row)),y0+ph-15,row.wind_dir??COMPASS.indexOf(row.wind_from)*22.5,row.wind,u.wind,18);}
      }
      if(active>=0){c.strokeStyle='#101828';c.setLineDash([2,3]);c.beginPath();c.moveTo(x(active),y0);c.lineTo(x(active),y0+ph);c.stroke();c.setLineDash([]);}
      // The legend as coloured tabs at the panel's top right.
      let lx=M.l+w;c.font=BOLD;
      for(const [,label,color] of [...lines].reverse()){const tw=c.measureText(label).width+10;lx-=tw+3;c.fillStyle=color;c.fillRect(lx,top-1,tw,14);c.fillStyle='#fff';c.textAlign='left';c.fillText(label,lx+5,top+6);}
      // The hours along the panel's foot, every three hours: "8pm 11pm 2am".
      c.font=FONT;c.fillStyle='#333';c.textAlign='center';
      for(let i=0;i<N;i++){const t=hourAt(i);if(localHour(t,tz)%3===localHour(hourAt(0),tz)%3)c.fillText(ampm(t),x(i),y0+ph+8);}
      top=y0+ph+gap+12;
    }
  }
  const pick=e=>{const b=canvas.getBoundingClientRect(),i=Math.floor((e.clientX-b.left-M.l)/((b.width-M.l-M.r)/N));active=rows.some(x=>slot(x)===i)?i:-1;tell(active);draw();};
  canvas.addEventListener('pointermove',pick);canvas.addEventListener('pointerdown',pick);
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;active=-1;tell(-1);draw();});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(canvas.isConnected)draw();}).observe(canvas);
  requestAnimationFrame(()=>{if(canvas.isConnected)draw();});tell(-1);
  return {node:el('div',{class:'rs-graph-wrap'},canvas,readout,el('p',{class:'rs-muted rs-small'},'Points are the forecast hours the source published; a gust is drawn only where one was forecast.')),draw};
}

// The observations of the last three days at the place's station, as the weather service's "3 Day History" prints
// them: a row per report, newest first, with what the station reported.
function historyView(place,ui){
  const saved=savedPlace(ui,place.id),tz=place.timezone,name=saved?.label||place.name,st=place.station;
  const page=el('article',{class:'rs-page rs-hourly rs-history','data-place-id':place.id,'data-mode':'history'});
  const box=el('div',{class:'rs-hours-box'},el('p',{class:'rs-muted'},'Loading…'));
  page.append(backButton(),el('div',{class:'rs-inner'},el('h2',{class:'rs-titlebar'},(st?st.name+' ('+st.id+')':name)+': weather conditions for the past three days'),
    el('p',{class:'rs-muted'},'The observations of '+(st?'station '+st.id+', '+st.name:'the station')+', reported for '+place.name+'. Times are '+zoneLong(tz,aux(ui).now)+'.'),box,
    panel('More forecasts','Additional forecasts and information',el('div',{class:'rs-links rs-links-cols'},modeLink(ui,place,'forecast','7-day forecast for '+name),modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'table','Tabular forecast')))));
  (async()=>{
    const now=aux(ui).now,start=new Date(Date.parse(now)-72*3600000).toISOString();
    const r=await ui.call(TOOL.conditions,{id:place.id,start,end:now,limit:500});
    if(!page.isConnected)return;
    const u=r.units,obs=r.observations||[];
    if(!obs.length){box.replaceChildren(el('p',{class:'rs-muted'},'No observation was reported in the past three days.'));loaded(page);return;}
    const t=v=>v==null?'':num(v,0),f=u.temperature==='F';
    const head=el('thead',{},el('tr',{},el('th',{rowspan:'3'},'Date'),el('th',{rowspan:'3'},'Time ('+zoneName(tz,now).toLowerCase()+')'),el('th',{rowspan:'3'},'Wind ('+u.wind+')'),el('th',{rowspan:'3'},'Vis. (mi.)'),
        el('th',{rowspan:'3'},'Weather'),el('th',{rowspan:'3'},'Sky Cond.'),el('th',{colspan:'4'},'Temperature (º'+u.temperature+')'),el('th',{rowspan:'3'},'Relative Humidity'),
        el('th',{colspan:'2'},'Pressure'),el('th',{colspan:'3'},'Precipitation ('+u.precipitation+'.)')),
      el('tr',{},el('th',{rowspan:'2'},'Air'),el('th',{rowspan:'2'},'Dwpt'),el('th',{colspan:'2'},'6 hour'),el('th',{rowspan:'2'},'altimeter (in)'),el('th',{rowspan:'2'},'sea level (mb)'),el('th',{rowspan:'2'},'1 hr'),el('th',{rowspan:'2'},'3 hr'),el('th',{rowspan:'2'},'6 hr')),
      el('tr',{},el('th',{},'Max.'),el('th',{},'Min.')));
    const cOf=v=>f?(v-32)*5/9:v;
    const rh=o=>o.humidity!=null?o.humidity:o.temp!=null&&o.dewpoint!=null?Math.round(100*Math.exp(17.625*cOf(o.dewpoint)/(243.04+cOf(o.dewpoint)))/Math.exp(17.625*cOf(o.temp)/(243.04+cOf(o.temp)))):null;
    const body=el('tbody',{},obs.map(o=>el('tr',{'data-observation':o.id},el('td',{},formatter(tz,{day:'2-digit'}).format(new Date(o.observed_at))),el('td',{},formatter(tz,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(o.observed_at))),
      el('td',{},o.wind==null?'':o.wind===0?'Calm':(o.wind_dir!=null?compass(o.wind_dir):o.wind_variable?'Vrbl':'')+' '+num(o.wind,0)+(o.gust!=null?' G '+num(o.gust,0):'')),
      el('td',{},o.visibility_mi==null?'':num(o.visibility_mi,2)),el('td',{class:'rs-left'},o.weather?wxWords(o.weather):''),el('td',{class:'rs-left'},(o.sky||[]).map(s=>s.cover+(s.base_ft!=null?String(Math.round(s.base_ft/100)).padStart(3,'0'):'')).join(' ')),
      el('td',{},t(o.temp)),el('td',{},t(o.dewpoint)),el('td',{},t(o.max_6h)),el('td',{},t(o.min_6h)),el('td',{},rh(o)!=null?rh(o)+'%':''),
      el('td',{},o.altimeter_inhg==null?'':num(o.altimeter_inhg,2)),el('td',{},o.pressure_mb==null?'':num(o.pressure_mb,1)),
      el('td',{},o.precip==null?'':num(o.precip,2)),el('td',{},o.precip_3h==null?'':num(o.precip_3h,2)),el('td',{},o.precip_6h==null?'':num(o.precip_6h,2)))));
    box.replaceChildren(el('div',{class:'rs-scroll'},el('table',{class:'rs-obhistory'},head,body)),el('p',{class:'rs-muted rs-small'},obs.length+' reports. Sky: cover and base in hundreds of feet, as reported (FEW, SCT, BKN, OVC). Humidity from the temperature and dew point where the report has none.'));
    loaded(page);
  })().catch(e=>{if(page.isConnected)box.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
}
// The air-quality forecast of a place, in the forecast page's own layout: the agency's days as tiles, the forecast
// in rows, and the side column with the map, about this forecast and what the index means.
function airView(place,ui){
  const a=aux(ui),saved=savedPlace(ui,place.id),tz=place.timezone,name=saved?.label||place.name,key=mapOfPlace(place);
  const page=el('article',{class:'rs-page rs-air','data-place-id':place.id,'data-mode':'air'});
  const inner=el('div',{class:'rs-inner'},el('p',{class:'rs-muted'},'Loading…'));
  page.append(backButton(),inner);
  (async()=>{
    const airSource=a.preferences?.default_air_source_id;
    const [r,al]=await Promise.all([airSource?ui.call(TOOL.daily,{id:place.id,source_id:airSource}):null,ui.has(TOOL.alerts)?ui.call(TOOL.alerts,{id:place.id}):null]);
    if(!page.isConnected)return;
    const links=el('div',{class:'rs-links rs-links-cols'},modeLink(ui,place,'forecast','7-day forecast for '+name),modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'table','Tabular forecast'),modeLink(ui,place,'history','3 day history'));
    const head=el('div',{class:'rs-pointline'},el('span',{},el('strong',{},'Point Forecast: '),place.name+', '+place.region));
    if(!r||!r.issuance||!r.rows.length){inner.replaceChildren(head,el('h2',{class:'rs-titlebar'},'Air quality forecast for '+name),
      el('p',{class:'rs-muted'},r?'No air-quality forecast for this place from '+r.source.name+'.':'No air-quality source is set in your settings.'),panel('More forecasts','Additional forecasts and information',links));loaded(page);return;}
    const airAlerts=(al?.alerts||[]).filter(x=>live(x)&&x.category==='air_quality').map(x=>({...x,timezone:x.timezone||tz}));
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
      el('section',{class:'rs-panel','aria-label':'Air quality forecast'},el('h3',{class:'rs-panel-head'},el('span',{class:'rs-kicker'},'Air quality forecast for'),area||name),el('div',{class:'rs-body'},tiles,coverageNote(r.coverage,'days',r.rows.length)||'')),
      el('div',{class:'rs-cols'},
        el('div',{class:'rs-col'},panel('Detailed air quality forecast','Detailed air quality forecast',rowsDetail),panel('More forecasts','Additional forecasts and information',links)),
        el('div',{class:'rs-col'},key?panel('Map',MAPS[key].title,regionMap(key,{alerts:airAlerts,places:[place],current:place.id,onPlace:id=>openPlace(ui,id,'air'),controls:true})):null,
          panel('About this forecast','About this forecast',definition([['Forecast area',area||place.region],['Forecast by',issuer],['Published by',r.source.name],['Issued',issuedDay(r.issuance.issued_at,tz)],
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
function airTable(r){
  if(!r.issuance)return el('p',{class:'rs-muted'},'No air-quality forecast for this place from '+r.source.name+'.');
  const today=r.rows[0];
  if(!today)return el('p',{class:'rs-muted'},'No air-quality forecast for these days.');
  const issuer=r.issuance.products?.[0]?.issuer;
  return el('div',{'data-issuance-id':r.issuance.id},el('div',{class:'rs-aqi-days'},r.rows.map(d=>{const b=aqiOf(d);return el('div',{class:'rs-aqi-day','data-date':d.date},el('strong',{},dayOf(d.date)),
      el('span',{},d.aqi!=null?el('b',{'data-aqi':b?.[1]},String(d.aqi)):el('b',{'data-aqi':b?.[1]},'—'),' '+(d.category||b?.[2]||'')),el('span',{class:'rs-muted'},d.pollutant?pollutant(d.pollutant):''));})),
    el('p',{class:'rs-muted rs-small'},'Forecast by '+(issuer||r.source.name)+' through '+r.source.name+', issued '+issuedDay(r.issuance.issued_at,r.place.timezone)+(r.rows.some(d=>d.aqi==null)?'; a dash where the agency gave a category and no index.':'.')),
    coverageNote(r.coverage,'days',r.rows.length));
}

// ---- an alert: the product as the weather service prints it, its zones on the map, and its messages ------------
const wrapText=(text,width=69,indent='')=>{const out=[];let line='';for(const w of String(text).split(/\s+/).filter(Boolean)){if(line&&(line+' '+w).length>width){out.push(line);line=indent+w;}else line=line?line+' '+w:w;}if(line)out.push(line);return out.join('\n');};
// A message as the weather service printed it: its title, office and time, the zones' line, the headline, the text and
// the precautions, then $$. Every line is the product's own; a record without one of them (a synthetic alert) skips it.
function productText(a,m,tz){
  const time=m.issued||productTime(m.sent_at,tz),lines=[];
  if(m.title)lines.push(m.title);
  lines.push(m.office||a.source.name,time,'');
  if(m.areas)lines.push(m.areas,time,'');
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
    const r=await ui.call(TOOL.alert,{id}),a=r.alert,tz=a.timezone||accountZone(ui),key=mapOfZone(a.zone_ids.find(mapOfZone));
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
      key?regionMap(key,{alerts:[a],places:(aux(ui).saved||[]).filter(p=>inMap(key,p)),onPlace:pid=>openPlace(ui,pid)}):null,
      el('p',{},el('strong',{},'Zones: '),zoneList(a)+'.'),
      a.affected_places.length?el('ul',{class:'rs-where'},a.affected_places.map(p=>el('li',{...(p.saved?{'data-saved':''}:{})},p.saved?(p.label||p.name)+(p.label?' ('+p.name+')':'')+' · saved':p.name))):el('p',{class:'rs-muted'},'None of Rainshadow’s places is in these zones.')));
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('h2',{},'Watches, Warnings & Advisories'),
        el('p',{},(a.message_count===1?'One message':a.message_count+' messages')+' from the '+(a.messages.at(-1).office||a.source.name)+(saved.length?' for '+saved.map(p=>p.label||p.name).join(', '):''))),
      el('div',{class:'rs-cols'},
        el('div',{class:'rs-col'},el('h3',{class:'rs-product-name'},swatch(a),a.event),el('p',{class:'rs-status'},status+': '+span(a.onset,a.ends,tz)+(a.acknowledged?' · Acknowledged':'')),actionBar(actions),messages),
        el('div',{class:'rs-col'},where,panel('About this product','About this product',definition([['In effect',span(a.onset,a.ends,tz)],['Status',status],['Messages',String(a.message_count)],
          ['Acknowledged',a.acknowledgements.length?a.acknowledgements.map(ackText).join('; '):'Not yet']])))));
    loaded(page);
  })().catch(e=>{if(page.isConnected){page.replaceChildren(backButton(),e.code==='not_found'?empty('No such alert','This alert is not in the data.'):el('p',{role:'alert',class:'rs-error'},e.message));}});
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
            w.aq_source_id?['Air quality used',ev.aq_issuance?sourceName(ui,w.aq_source_id)+(ev.aq_issuance.issued_at?', issued '+issuedDay(ev.aq_issuance.issued_at,tz):''):'None yet']:null,
            ev.hours.considered||ev.hours.missing.length?['Hours checked',ev.hours.considered+(ev.hours.missing.length?' ('+ev.hours.missing.length+' not covered)':'')]:null,
            ev.dates.considered?['Days checked',String(ev.dates.considered)+(ev.dates.missing.length?' ('+ev.dates.missing.length+' not covered)':'')]:null])),
          panel('More about this place','Additional forecasts and information',el('div',{class:'rs-links rs-links-cols'},modeLink(ui,place,'forecast','7-day forecast for '+placeTitle(place)),
            modeLink(ui,place,'graph','Hourly weather forecast graph'),modeLink(ui,place,'table','Tabular forecast'),modeLink(ui,place,'history','3 day history'),modeLink(ui,place,'air','Air quality forecast')))),
        el('div',{class:'rs-col'},mapOfPlace(savedPlace(ui,place.id)||place)?panel('Map',MAPS[mapOfPlace(savedPlace(ui,place.id)||place)].title,regionMap(mapOfPlace(savedPlace(ui,place.id)||place),{places:[savedPlace(ui,place.id)||place],current:place.id,onPlace:pid=>openPlace(ui,pid),controls:true}),
            el('p',{class:'rs-muted rs-small'},'The green square is the forecast area of '+placeTitle(place)+'.')):null,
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
