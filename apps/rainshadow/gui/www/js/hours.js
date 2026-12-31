// The hourly pages of a forecast point, "Hourly Weather Forecast Graph" and "Tabular Forecast", as forecast.weather.gov lays
// them out: the box of elements with its units, the 48 hours shown, the graph's eight panels or the table's two blocks of 24
// hours. Loaded by gui/src/app.js, which hands over its helpers. Every value stands at an hour its source published; no hour is
// filled in between.
const HOUR=3600000;
// How widely a kind of weather is expected, in the words of the service's pages: slight chance, chance, likely, occasional.
const COVERWORD={S:'SChc',C:'Chc',L:'Lkly',D:'Ocnl',O:'Ocnl',I:'Iso',N:'Num',W:'Wide',A:'Areas',P:'Patchy'};
const COVERLEVEL={S:0,I:0,P:0,C:1,A:1,L:2,N:2,D:3,O:3,W:3};
const COVERLONG={S:'Slight Chance',C:'Chance',L:'Likely',D:'Occasional',O:'Occasional',I:'Isolated',N:'Numerous',W:'Widespread',A:'Areas',P:'Patchy'};
// The kinds of weather a panel or a row stands for, by the codes of the forecast matrices.
const WEATHER=[['rain','Rain','#009900',['rain','rain_showers','drizzle']],['thunder','Thunder','#ff0000',['tstms']],['snow','Snow','#1d8fd1',['snow','snow_showers']],['freezing_rain','Freezing Rain','#c88fc8',['freezing_rain','freezing_drizzle']],['sleet','Sleet','#f26522',['sleet']]];
const FOGCODE=/^(PF|F\+?|FG|BR)$/;
const coverOf=(h,codes)=>{let best=null;for(const c of codes){const v=h?.wx?.[c];if(v&&(best===null||(COVERLEVEL[v[0]]??1)>(COVERLEVEL[best[0]]??1)))best=v;}return best;};
const OBVIS={F:'Fog',PF:'Patchy Fog','F+':'Dense Fog',FG:'Fog',BR:'Mist',HZ:'Haze',K:'Smoke',BS:'Blowing Snow',BD:'Blowing Dust',BN:'Blowing Sand'};
const PTYPE={R:'Rain',S:'Snow',Z:'Freezing'};
// The wind can be read in another unit than the account's, as the unit menu of the service's page offers.
const WINDUNITS=['kt','mph','km/h','m/s'],TOKMH={mph:1.609344,kt:1.852,'km/h':1,'m/s':3.6};
// What the reader chose holds for every point until the page is loaded anew, as does the start of the 48 hours of each point.
const chosen={shown:new Set(['temp','dewpoint','wind_chill','wind','sky','pop','humidity','rain','thunder','snow','freezing_rain','sleet']),wind:null,dashes:false,bw:false,menu:true},starts=new Map();
const DASH={dewpoint:[7,3],wind_chill:[2,2],heat_index:[2,2],gust:[7,3],pop:[7,3],sky:[2,2]};
const COMPASS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];

export default ({el,num,formatter,zoneName,when,aux,localHour,isNight,compass,button,panel,pageLink,modeLink,unitsLink,officeOf,officeSource,gridSource,hoursOf,updateTime,absentLink,absentWhy,ABSENT,openPlace,placeHref,loaded})=>{
  const windIn=(v,u)=>v==null?null:v*TOKMH[u.wind]/TOKMH[chosen.wind||u.wind];
  const skyRange=h=>h.sky_cover!=null?String(Math.round(h.sky_cover)):h.sky_cover_min!=null?h.sky_cover_min===h.sky_cover_max?String(h.sky_cover_min):h.sky_cover_min+'–'+h.sky_cover_max:h.clouds;
  // The service's own forecast, from an office's matrices or from the national grid.
  const isOffice=(ui,r)=>[officeSource(ui),gridSource(ui)].includes(r.source?.id);
  const has=(rows,k)=>rows.some(h=>h[k]!=null);
  // The elements: the key, its row name, its value as printed, its colour and the check box that shows it. The weather rows
  // are always there for the service's own forecast, with "--" where none is forecast.
  function hourRows(r,office){
    const u=r.units,rows=r.rows,w=chosen.wind||u.wind;
    return [['temp','Temperature (°'+u.temperature+')',h=>num(h.temp,0),'#ff0000','temp',true],['dewpoint','Dewpoint (°'+u.temperature+')',h=>h.dewpoint==null?'':num(h.dewpoint,0),'#009900','dewpoint',has(rows,'dewpoint')],
      ['wind_chill','Wind Chill (°'+u.temperature+')',h=>h.wind_chill==null?'':num(h.wind_chill,0),'#0000cc','wind_chill',has(rows,'wind_chill')||(office&&!has(rows,'heat_index'))],['heat_index','Heat Index (°'+u.temperature+')',h=>h.heat_index==null?'':num(h.heat_index,0),'#ff6600','wind_chill',has(rows,'heat_index')],
      ['wind','Surface Wind ('+w+')',h=>h.wind==null?'':num(windIn(h.wind,u),0),'#990099','wind',has(rows,'wind')],['dir','Wind Dir',h=>h.wind_from||(h.wind_dir!=null?compass(h.wind_dir):''),'#666666','wind',rows.some(h=>h.wind_from||h.wind_dir!=null)],
      ['gust','Gust',h=>h.gust==null?'':num(windIn(h.gust,u),0),'#000066','wind',office||has(rows,'gust')],['sky','Sky Cover (%)',h=>skyRange(h)??'','#0000cc','sky',has(rows,'clouds')||has(rows,'sky_cover')],
      ['pop','Precipitation Potential (%)',h=>h.pop??'','#996633','pop',has(rows,'pop')],
      ['humidity','Relative Humidity (%)',h=>h.humidity==null?'':String(Math.round(h.humidity)),'#006600','humidity',has(rows,'humidity')],['thunder_prob','Thunder (%)',h=>h.thunder_prob??'','#cc0000','thunder',has(rows,'thunder_prob')],
      ...WEATHER.map(([key,name,colour,codes])=>[key,name,h=>{const v=coverOf(h,codes);return v?COVERWORD[v[0]]||v:'--';},colour,key,office||rows.some(h=>coverOf(h,codes))]),
      ['fog','Fog',h=>FOGCODE.test(h.wx?.obvis||'')?OBVIS[h.wx.obvis]:'--','#666666','fog',office||rows.some(h=>h.wx?.obvis)],['obvis','Obstructions',h=>h.wx?.obvis&&!FOGCODE.test(h.wx.obvis)?OBVIS[h.wx.obvis]||h.wx.obvis:'--','#666666','fog',rows.some(h=>h.wx?.obvis&&!FOGCODE.test(h.wx.obvis))],
      ['ptype','Precipitation Type',h=>h.wx?.precip_type?PTYPE[h.wx.precip_type]||h.wx.precip_type:'--','#666666','rain',rows.some(h=>h.wx?.precip_type)]].filter(x=>x[5]);
  }
  // The rain expected over the spans of hours (six, for the digital database) that the rows name, a span once.
  function spans(rows){
    const out=new Map();for(const h of rows){if(h.precip==null||!h.precip_hours)continue;const long=h.precip_hours*HOUR,end=(Math.floor(Date.parse(h.start)/long)+1)*long;out.set(end,{from:end-long,to:end,amount:h.precip});}
    return [...out.values()];
  }

  // ---- the box of elements, in the site's three columns; it takes effect with Submit, as the period does ----
  const unitMenu=(units,label)=>el('select',{'aria-label':label},WINDUNITS.map(x=>el('option',{value:x,...(x===(chosen.wind||units.wind)?{selected:''}:{})},x)));
  function controls(r){
    const units=r.units,heat=has(r.rows,'heat_index')&&!has(r.rows,'wind_chill');
    const T=' (°'+units.temperature+')',boxes=[],unit=unitMenu(units,'Wind unit');unit.dataset.field='wind_unit';
    const row=(key,label,...after)=>{const box=el('input',{type:'checkbox','data-series':key});box.checked=chosen.shown.has(key);boxes.push([key,box]);return el('span',{class:'rs-ctlrow'},el('label',{},box,label),...after);};
    const off=label=>{const box=el('input',{type:'checkbox','data-series':'fire'}),why=el('small',{class:'rs-why',role:'status'});box.addEventListener('change',()=>{why.textContent=box.checked?'Not available here: '+ABSENT['fire-elements'][2]:'';});return el('span',{class:'rs-ctlrow'},el('label',{},box,label),unitMenu(units,label+' unit'),why);};
    const node=el('div',{class:'rs-controls'},
      el('div',{class:'rs-ctl',role:'group','aria-label':'Weather Elements'},el('div',{class:'rs-ctlhead'},'Weather Elements'),row('temp','Temperature'+T),row('dewpoint','Dewpoint'+T),row('wind_chill',(heat?'Heat Index':'Wind Chill')+T),el('hr',{}),row('wind','Surface Wind',unit),row('sky','Sky Cover (%)'),row('pop','Precipitation Potential (%)'),row('humidity','Relative Humidity (%)')),
      el('div',{class:'rs-ctl',role:'group','aria-label':'Weather/Precipitation'},el('div',{class:'rs-ctlhead'},'Weather/Precipitation'),[...WEATHER.map(([k,n])=>[k,n]),['fog','Fog']].map(([k,n])=>row(k,n))),
      el('div',{class:'rs-ctl',role:'group','aria-label':'Other winds'},el('div',{class:'rs-ctlhead rs-ctlblank'},'\u00a0'),off('Trans. Wind'),off('20ft Wind')));
    return {node,apply(){chosen.shown=new Set(boxes.filter(([,b])=>b.checked).map(([k])=>k));chosen.wind=unit.value;}};
  }

  // ---- the page of either kind ----
  const startName=(iso,tz)=>{const p=Object.fromEntries(formatter(tz,{weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric'}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));return p.hour+p.dayPeriod.toLowerCase()+' '+p.weekday+', '+p.month+' '+p.day+' '+p.year;};
  const state=place=>/, /.test(place.region)?' '+place.region.split(', ').pop():'';
  function page(ui,place,node,kind){
    const tz=place.timezone,office=officeOf(ui,place.office_id),oq=office?'?office='+office.id:'',graph=kind==='graph';
    const updated=el('span',{},''),box=el('div',{class:'rs-hours-box'},el('p',{class:'rs-muted'},'Loading…')),choices=el('div',{}),period=el('select',{'aria-label':'48-hour period starting'});
    const backBtn=button('Back 2 Days',()=>move(-48)),fwdBtn=button('Forward 2 Days',()=>move(48)),submit=button('Submit',()=>{box_?.apply();starts.set(place.id,period.value);return fill().catch(ui.error);});
    const turn=(text,done)=>{const b=el('button',{type:'button',class:'rs-hourlink'},text());b.addEventListener('click',()=>{done();b.textContent=text();if(shownNow)show(shownNow);menu();});return b;};
    const links=el('p',{class:'rs-hourlinks'},...(graph?[turn(()=>chosen.dashes?'[solid lines]':'[dashes/dots]',()=>{chosen.dashes=!chosen.dashes;}),' | ',turn(()=>chosen.bw?'[color]':'[b/w]',()=>{chosen.bw=!chosen.bw;}),' | ']:[]),turn(()=>chosen.menu?'[hide menu]':'[show menu]',()=>{chosen.menu=!chosen.menu;}),pageLink('XML',placeHref(place.id,'xml')+'?hourly=1',{class:'rs-badge rs-badge-xml','aria-label':'Get as XML'}));
    const spot=place.lat==null?null:num(Math.abs(place.lat),2)+'N '+num(Math.abs(place.lon),2)+'W'+(place.elevation_ft!=null?' (Elev. '+place.elevation_ft+' ft)':''),periodRow=el('div',{class:'rs-period'},el('div',{},el('span',{},'48-Hour Period Starting:'),period,submit),el('div',{},backBtn,fwdBtn));
    const discussion=office?.product_types.some(t=>t.type==='AFD')?pageLink('Forecast Discussion','/products?office='+office.id+'&type=AFD'):absentLink('discussion');
    node.replaceChildren(el('div',{class:'rs-inner'},el('div',{class:'rs-pointline'},el('span',{},el('strong',{},'Point Forecast: '),place.name+state(place),spot?el('br'):null,spot),updated),el('h2',{class:'rs-titlebar'},graph?'Hourly Weather Forecast Graph':'Tabular Forecast'),
      el('div',{class:'rs-hourbox'},links,choices,periodRow,box),
      el('section',{class:'rs-footbox','aria-label':'Additional forecasts and information'},el('h3',{},'Additional Forecasts & Information'),el('div',{},unitsLink(ui,place),discussion),el('div',{},modeLink(ui,place,'forecast','7-Day Forecast'),graph?modeLink(ui,place,'table','Tabular Forecast'):modeLink(ui,place,'graph','Hourly Weather Graph')),el('div',{class:'rs-footgap'}),el('div',{},pageLink('River Stage Summary','/forecast/rivers'+oq),pageLink('24 Hour Precipitation Summary','/current/precipitation')),el('div',{class:'rs-footlast'},pageLink('NWS Office Map',office?'/'+office.id.toLowerCase():'/offices')))));
    let box_=null,first=null,last=null,ticket=0,shownNow=null;
    const iso=ms=>new Date(ms).toISOString(),menu=()=>{choices.hidden=!chosen.menu;};
    // The 48 hours shown are kept per place; Back and Forward stay inside the forecast.
    function move(hours){const base=starts.get(place.id)||first;if(!base||!first)return;
      const next=Math.min(Math.max(Date.parse(first),Date.parse(base)+hours*HOUR),Date.parse(last||first));
      starts.set(place.id,iso(next));fill().catch(ui.error);}
    function show(r){const out=graph?draw(ui,r,tz,{open:()=>openPlace(ui,place.id,'table')}):{node:grid(ui,r,tz)};box.replaceChildren(out.node);out.draw?.();}
    async function fill(){
      const mine=++ticket;
      // The page opens at the current hour, in one read; a period chosen before may lie elsewhere and is read once the first
      // hour is known.
      const now=aux(ui).now,direct=now&&!starts.get(place.id),two=start=>({start,end:iso(Date.parse(start)+48*HOUR),limit:48});
      let r=await hoursOf(ui,place,direct?{end:iso(Math.floor(Date.parse(now)/HOUR)*HOUR+48*HOUR),limit:48}:{limit:1},{onward:true});
      first=r.start;last=r.issuance?.last_hour||null;
      let start=starts.get(place.id)||first;
      if(Date.parse(start)<Date.parse(first)||(last&&Date.parse(start)>Date.parse(last)))start=first;
      if(!direct&&r.issuance)r=await hoursOf(ui,place,two(start),{onward:true});
      if(mine!==ticket||!node.isConnected)return;
      if(!box_){box_=controls(r);choices.replaceChildren(box_.node);menu();}
      updated.replaceChildren(r.issuance?'Last Update: '+updateTime(r.issuance.issued_at,tz):'');
      period.replaceChildren();
      for(let t=Date.parse(first);last&&t<=Date.parse(last);t+=HOUR)period.append(el('option',{value:iso(t)},startName(iso(t),tz)));
      if(![...period.options].some(o=>Date.parse(o.value)===Date.parse(start)))period.prepend(el('option',{value:start},startName(start,tz)));
      period.value=[...period.options].find(o=>Date.parse(o.value)===Date.parse(start)).value;
      backBtn.disabled=Date.parse(start)<=Date.parse(first);
      fwdBtn.disabled=!last||Date.parse(start)+48*HOUR>Date.parse(last);
      if(!r.issuance||!r.rows.length){shownNow=null;box.replaceChildren(el('p',{class:'rs-muted'},r.issuance?'This forecast has no hours in this period.':'No hourly forecast is available for this place.'));loaded(node);return;}
      shownNow=r;show(r);loaded(node);
    }
    fill().catch(ui.error);
    return node;
  }
  // Which hours the forecast has: the digital forecast database gives every hour of the first day and a half and every third
  // after it; an office's matrices every third to the third day and every sixth after it.
  const note=(ui,r)=>(r.grid_until?'The hours to '+when(r.grid_until,r.place.timezone)+' are the National Digital Forecast Database’s: every hour for the first 36 hours and every third hour after that. The later ones are the forecast office’s own, about every six hours, with sky cover as the range its class stands for.'
    :r.source?.id==='ndfd'?'The National Digital Forecast Database publishes every hour for the first 36 hours and every third hour after that.'
    :isOffice(ui,r)?'The forecast office publishes these hours, every three to the third day and every six after it, with sky cover as the range its class stands for.':'These are the hours the guidance publishes.')
    +' No hour is filled in between.'+(has(r.rows,'pop')&&r.rows.some(h=>h.pop_hours>1)?' Precipitation potential is the chance over the '+[...new Set(r.rows.map(h=>h.pop_hours).filter(Boolean))].join(' or ')+' hours that hold the hour.':'');

  // ---- the tabular forecast: a row per element, two blocks of 24 hours, an empty cell where no hour is published ----
  function grid(ui,r,tz,{compact=false}={}){
    const zone=zoneName(tz,r.rows[0]?.start),rows=hourRows(r,isOffice(ui,r)).filter(x=>chosen.shown.has(x[4])),wrap=el('div',{class:'rs-grids','data-issuance-id':r.issuance.id}),from=Date.parse(r.start),byHour=new Map(r.rows.map(h=>[Date.parse(h.start),h]));
    const ends=Math.max(...byHour.keys()),blocks=[];
    for(let b=0;from+b*24*HOUR<=ends;b++){const hours=Array.from({length:24},(_,i)=>from+(b*24+i)*HOUR).filter(t=>!compact||byHour.has(t));if(hours.some(t=>byHour.has(t)))blocks.push(hours);}
    blocks.forEach((hours,b)=>{
      const table=el('table',{class:'rs-tabular'+(compact?'':' rs-tabular-day'),'data-block':String(b)}),dates=el('tr',{},el('th',{scope:'row',class:'rs-rowname'},'Date'));
      table.style.setProperty('--hours',String(hours.length));
      // The date stands over the first hour of its day.
      let shown=null;for(const t of hours){const d=formatter(tz,{month:'2-digit',day:'2-digit'}).format(new Date(t));dates.append(d===shown?el('td',{}):el('th',{scope:'col',class:'rs-datecell'},d));shown=d;}
      table.append(el('tbody',{},dates,el('tr',{},el('th',{scope:'row',class:'rs-rowname'},'Hour ('+zone+')'),hours.map(t=>el('th',{scope:'col'},String(localHour(new Date(t).toISOString(),tz)).padStart(2,'0')))),
        rows.map(([k,label,cell,colour])=>{const tr=el('tr',{'data-row':k},el('th',{scope:'row',class:'rs-rowname'},label),hours.map(t=>{const h=byHour.get(t);return el('td',{},h?String(cell(h)):'');}));tr.style.setProperty('--row',colour);return tr;})));
      wrap.append(el('div',{class:'rs-scroll'},table));
    });
    wrap.append(el('p',{class:'rs-muted rs-small'},note(ui,r)));
    return wrap;
  }

  // ---- the graph ----
  // A wind barb at a point of the wind's line: the staff points to where the wind blows from, with a pennant for 50 knots, a full
  // feather for 10 and a half feather for 5.
  function barb(c,x,y,dir,speed,unit,len){
    const kt=Math.round(speed*TOKMH[unit]/1.852/5)*5,a=dir*Math.PI/180,v=[Math.sin(a),-Math.cos(a)],q=[-v[1],v[0]];
    if(kt<5)return;
    const end=[x+v[0]*len,y+v[1]*len],along=d=>[end[0]-v[0]*d,end[1]-v[1]*d],f=len*.42;c.beginPath();c.moveTo(x,y);c.lineTo(end[0],end[1]);c.stroke();
    let left=kt,at=0;
    while(left>=50){const a0=along(at),a1=along(at+6);c.beginPath();c.moveTo(a0[0],a0[1]);c.lineTo(a0[0]+q[0]*f+v[0]*2,a0[1]+q[1]*f+v[1]*2);c.lineTo(a1[0],a1[1]);c.closePath();c.fill();at+=7;left-=50;}
    while(left>=10){const p=along(at);c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(p[0]+q[0]*f+v[0]*3,p[1]+q[1]*f+v[1]*3);c.stroke();at+=4;left-=10;}
    if(left>=5){if(!at)at=4;const p=along(at);c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(p[0]+q[0]*f*.55+v[0]*1.500,p[1]+q[1]*f*.55+v[1]*1.500);c.stroke();}
  }
  // Drawn as the service draws its own: the night shaded, a line at every hour and a darker one at midnight, black marks at the
  // forecast hours with a value at every third, the names in coloured tabs. Temperature, dewpoint and wind chill; surface wind
  // with its barbs, and gusts; humidity, precipitation potential and sky cover; then a panel for each kind of weather, a bar as
  // high as its chance, with the rain expected over the same hours on a yellow band.
  function draw(ui,r,tz,{small=false,open=null}={}){
    const u=r.units,rows=r.rows,from=Date.parse(r.start),N=48,office=isOffice(ui,r),wu=chosen.wind||u.wind,bw=chosen.bw&&!small,dashes=(chosen.dashes||chosen.bw)&&!small,on=k=>chosen.shown.has(k);
    const canvas=el('canvas',{class:'rs-graph',role:'img','data-rows':String(rows.length),'aria-label':'Hourly weather graph of forecast elements, 48 hours from '+when(r.start,tz),title:small?'':'Hourly weather graph of forecast elements. Click for text representation.'});
    const readout=el('div',{class:'rs-readout','aria-live':'polite'}),slot=h=>Math.round((Date.parse(h.start)-from)/HOUR),at=new Map(rows.map(h=>[slot(h),h]));let active=-1;
    const T='°'+u.temperature,panels=[
      {id:'temp',h:140,lines:[['temp','Temperature ('+T+')','#ff0000','temp',-1],['dewpoint','Dewpoint ('+T+')','#009900','dewpoint',1],['wind_chill','Wind Chill ('+T+')','#0000cc','wind_chill',1],['heat_index','Heat Index ('+T+')','#ff6600','wind_chill',-1]].filter(([k,,,b])=>on(b)&&has(rows,k))},
      {id:'wind',h:140,lines:on('wind')?[['wind','Surface Wind ('+wu+')','#990099','wind',1],['gust','Gusts ('+wu+')','#000066','wind',1]].filter(([k])=>has(rows,k)||(k==='gust'&&office)):[]},
      {id:'moist',h:140,lines:[['sky','Sky Cover (%)','#0000cc','sky',-1],['pop','Precipitation Potential (%)','#996633','pop',-1],['humidity','Relative Humidity (%)','#006600','humidity',-1]].filter(([k,,,b])=>on(b)&&(k==='sky'?has(rows,'sky_cover')||has(rows,'sky_cover_min'):has(rows,k)))},
      ...(has(rows,'thunder_prob')&&on('thunder')?[{id:'thunder_prob',h:140,lines:[['thunder_prob','Thunder (%)','#cc0000','thunder',-1]]}]:[]),
      ...WEATHER.filter(([k,,,codes])=>on(k)&&(office||rows.some(h=>coverOf(h,codes)))).map(([k,name,colour,codes])=>({id:k,h:90,codes,lines:[[k,name,colour]]})),
      ...(on('fog')&&(office||rows.some(h=>FOGCODE.test(h.wx?.obvis||'')))?[{id:'fog',h:90,fog:true,lines:[['fog','Fog','#666666']]}]:[])].filter(p=>p.lines.length&&(!small||['temp','wind','moist'].includes(p.id)));
    const table=hourRows(r,office),value=(h,k)=>k==='wind'||k==='gust'?windIn(h[k],u):h[k==='sky'?'sky_cover':k],rain=spans(rows);
    // The values of an hour in words, under the graph.
    const tell=i=>{
      const h=at.get(i);if(!h){readout.replaceChildren(el('span',{class:'rs-muted'},(matchMedia('(hover:none)').matches?'Tap':'Point at')+' a forecast hour to read its values.'));return;}
      const p=Object.fromEntries(formatter(tz,{weekday:'long',month:'long',day:'numeric',hour:'numeric'}).formatToParts(new Date(h.start)).map(x=>[x.type,x.value])),cell=k=>{const row=table.find(x=>x[0]===k),v=row?String(row[2](h)):'';return v===''?'N/A':v;};
      const wind=h.wind==null?'N/A':cell('dir')+' '+cell('wind')+(h.gust!=null?'G'+cell('gust'):'')+wu,line=(...parts)=>el('span',{},parts.filter(Boolean).map(([n,v])=>el('span',{},n+': '+v))),pct=k=>cell(k)==='N/A'?'N/A':cell(k)+'%',deg=k=>cell(k)==='N/A'?'N/A':cell(k)+' '+T;
      readout.replaceChildren(el('b',{},p.weekday+', '+p.month+' '+p.day+' at '+p.hour+p.dayPeriod.toLowerCase()),line(['Temperature',deg('temp')],['Dewpoint',deg('dewpoint')],h.heat_index!=null?['Heat Index',deg('heat_index')]:['Wind Chill',deg('wind_chill')],['Surface Wind',wind]),
        line(['Sky Cover (%)',pct('sky')],['Precipitation Potential (%)',pct('pop')],['Relative Humidity (%)',pct('humidity')]),line(...WEATHER.map(([,name,,codes])=>{const v=coverOf(h,codes);return [name,v?COVERLONG[v[0]]||v:'--'];}),on('fog')?['Fog',FOGCODE.test(h.wx?.obvis||'')?OBVIS[h.wx.obvis]:'--']:null));
    };
    const night=i=>isNight(new Date(from+i*HOUR).toISOString(),tz),hourAt=i=>localHour(new Date(from+i*HOUR).toISOString(),tz);
    function paint(){
      const W=small?800:Math.max(320,Math.round(canvas.getBoundingClientRect().width||800)),H=panels.reduce((s,p)=>s+p.h,0)+(panels.length?2:40),dpr=Math.min(3,window.devicePixelRatio||1),PAD=W>=600?15:11,step=(W-2*PAD)/(N-1),x=i=>PAD+i*step,every=W>=600?3:6;
      if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);}
      const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#fff';c.fillRect(0,0,W,H);c.textBaseline='middle';
      const F='Arial,Helvetica,sans-serif',ink=colour=>bw?'#000':colour,day=i=>{const p=Object.fromEntries(formatter(tz,{weekday:'short',month:'short',day:'numeric',year:'numeric'}).formatToParts(new Date(from+i*HOUR)).map(q=>[q.type,q.value]));return p.weekday+', '+p.month+' '+p.day+' '+p.year;};
      const line=(x0,y0,x1,y1,colour,width=1)=>{c.strokeStyle=colour;c.lineWidth=width;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();},say=(text,px,py,font,colour,align)=>{c.font=font;c.fillStyle=colour;c.textAlign=align;c.fillText(text,px,py);};
      if(!panels.length)say('Nothing chosen to show',W/2,20,'12px '+F,'#667085','center');
      let top=1;
      for(const p of panels){
        const ph=p.h,Y=v=>top+v,foot=Y(ph-8);
        for(let i=0;i<N;i++)if(night(i)){c.fillStyle='#e1e1e1';const a=i?x(i):0,b=i===N-1?W:x(i+1);c.fillRect(a,top,b-a+.5,ph);}
        for(let i=0;i<N;i++)line(Math.round(x(i))+.5,Y(13),Math.round(x(i))+.5,Y(ph-14),hourAt(i)===0?'#8a8a8a':'#cfcfcf');
        // The date at the first hour and at every midnight.
        c.font='11px '+F;let clear=-99;const marks=[...Array(N).keys()].filter(i=>hourAt(i)===0);if(!marks.length||marks[0]*step>c.measureText(day(0)).width+10)marks.unshift(0);
        for(const i of marks){if(x(i)<clear)continue;line(Math.round(x(i))+.5,Y(1),Math.round(x(i))+.5,Y(12),'#555');say(day(i),x(i)+3,Y(7),'11px '+F,'#222','left');clear=x(i)+c.measureText(day(i)).width+8;}
        const scale=(text,y)=>{for(const [px,align] of [[2,'left'],[W-2,'right']])say(text,px,y,'italic 11px '+F,'#222',align);};
        if(p.fog){for(const h of rows)if(FOGCODE.test(h.wx?.obvis||'')){c.fillStyle='#777';c.fillRect(x(slot(h))-step*.27,Y(30),step*.54,44);}}
        else if(p.codes){
          const LEVEL=[61,46,32,17];['SChc','Chc','Lkly','Ocnl'].forEach((name,j)=>{line(0,Math.round(Y(LEVEL[j]))+.5,W,Math.round(Y(LEVEL[j]))+.5,'#cfcfcf');scale(name,Y(LEVEL[j]));});
          for(const h of rows){const v=coverOf(h,p.codes);if(!v)continue;const y=LEVEL[COVERLEVEL[v[0]]??1];c.fillStyle=ink(p.lines[0][2]);c.fillRect(x(slot(h))-step*.27,Y(y),step*.54,75-y);}
          if(p.id==='rain')for(const s of rain){if(!(s.amount>0))continue;const a=Math.max(0,x((s.from-from)/HOUR)),b=Math.min(W,x((s.to-from)/HOUR));if(b-a<4)continue;c.fillStyle='#ffffcc';c.fillRect(a,Y(62),b-a,11);c.strokeStyle='#000';c.lineWidth=1;c.strokeRect(Math.round(a)+.5,Y(62)+.5,Math.round(b-a),11);
            const amount=num(s.amount,2)+u.precipitation;c.font='10px '+F;const long='Rain:'+amount,text=c.measureText(long).width<b-a-4?long:c.measureText(amount).width<b-a-2?amount:'';say(text,(a+b)/2,Y(68),'10px '+F,ink('#009900'),'center');}
        }else{
          const all=p.lines.flatMap(([k])=>rows.map(h=>value(h,k))).filter(v=>v!=null),pc=p.id==='moist'||p.id==='thunder_prob';let lo=0,hi=pc?100:20;
          if(p.id==='temp'&&all.length){lo=Math.floor(Math.min(...all)/10)*10;hi=Math.ceil(Math.max(...all)/10)*10;if(hi-lo<20){if(hi-Math.max(...all)<=Math.min(...all)-lo)hi+=10;else lo-=10;}}
          if(p.id==='wind')hi=Math.max(20,Math.ceil(Math.max(0,...all)/10)*10);
          const tick=pc?20:hi-lo>60?20:10,y=v=>Y(112-(v-lo)/(hi-lo)*(pc?92:82)),mark=pc?'%':p.id==='temp'?'°':'';
          for(let v=lo;v<=hi+1e-9;v+=tick){line(0,Math.round(y(v))+.5,W,Math.round(y(v))+.5,'#cfcfcf');scale(v+mark,y(v));}
          const taken=[];
          for(const [k,,colour,,side] of [...p.lines].reverse()){
            const pts=rows.filter(h=>value(h,k)!=null).map(h=>[slot(h),value(h,k),!!h.onward]);c.lineJoin='round';
            // Sky cover published as a class: a bar over the range of sky it stands for.
            if(k==='sky')for(const h of rows){if(h.sky_cover!=null||h.sky_cover_min==null)continue;c.globalAlpha=.35;c.fillStyle=ink(colour);c.fillRect(x(slot(h))-3,y(h.sky_cover_max),6,Math.max(2,y(h.sky_cover_min)-y(h.sky_cover_max)));c.globalAlpha=1;}
            // A line through the forecast hours, broken where the element is missing and where another source's hours begin.
            c.setLineDash(dashes?DASH[k]||[]:[]);for(let j=1;j<pts.length;j++){const [i,v,late]=pts[j],[a,b,was]=pts[j-1];if(late===was&&!rows.some(h=>slot(h)>a&&slot(h)<i))line(x(a),y(b),x(i),y(v),ink(colour),1.200);}c.setLineDash([]);
            if(k==='wind'){c.strokeStyle=c.fillStyle='#777';c.lineWidth=1;for(const h of rows)if(h.wind!=null&&(h.wind_dir!=null||h.wind_from))barb(c,x(slot(h)),y(value(h,k)),h.wind_dir??COMPASS.indexOf(h.wind_from)*22.5,h.wind,u.wind,17);}
            c.fillStyle='#000';for(const [i,v] of pts)c.fillRect(x(i)-1.500,y(v)-1.500,3,3);
            for(const [j,[i,v]] of pts.entries()){
              const alone=(j===0||i-pts[j-1][0]>2)&&(j===pts.length-1||pts[j+1][0]-i>2);if(!(alone||(hourAt(i)%every===2&&!pts.some(([o])=>Math.abs(o-i)<every&&o!==i&&hourAt(o)%every===2))))continue;
              const wide=mark==='%'?13:9,free=yy=>!taken.some(([tx,ty])=>Math.abs(tx-x(i))<wide*2&&Math.abs(ty-yy)<10),yy=[side*9,-side*9,side*18].map(d=>y(v)+d).find(yy=>yy>Y(13)&&yy<Y(ph-14)&&free(yy))??y(v)+side*9;taken.push([x(i),yy]);say(num(v,0)+mark,Math.min(W-12,Math.max(12,x(i))),yy,'11px '+F,ink(colour),'center');}
          }
        }
        // The names as coloured tabs at the panel's right, and the hours along its foot.
        let right=W-1;c.font='bold 10px '+F;for(const [,name,colour] of p.lines){c.font='bold 10px '+F;const tw=c.measureText(name).width+8;right-=tw;c.fillStyle=ink(colour);c.fillRect(right,Y(1),tw,11);c.strokeStyle='#000';c.lineWidth=1;c.strokeRect(Math.round(right)+.5,Y(1)+.5,Math.round(tw)-1,10.500);say(name,right+4,Y(7),'bold 10px '+F,'#fff','left');right-=1;}
        for(let i=0;i<N;i++){const h=hourAt(i);if(h%every===2&&x(i)>8&&x(i)<W-8)say((h%12||12)+(h<12?'am':'pm'),x(i),foot,'italic 11px '+F,'#222','center');}
        if(active>=0)line(x(active),Y(13),x(active),Y(ph-14),'#101828');
        line(0,Y(0),W,Y(0),'#000',2);top+=ph;
      }
      if(panels.length){c.strokeStyle='#000';c.lineWidth=1;c.strokeRect(.5,.5,W-1,H-1);}
    }
    if(small)return {canvas,draw:paint};
    const pick=e=>{const b=canvas.getBoundingClientRect(),pad=b.width>=600?15:11,i=Math.round((e.clientX-b.left-pad)/((b.width-2*pad)/(N-1)));active=at.has(i)?i:-1;tell(active);paint();};
    canvas.addEventListener('pointermove',pick);canvas.addEventListener('pointerdown',pick);
    canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;active=-1;tell(-1);paint();});
    canvas.addEventListener('click',e=>{if(e.pointerType==='touch'||matchMedia('(hover:none)').matches)return;open?.();});
    if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(canvas.isConnected)paint();}).observe(canvas);
    requestAnimationFrame(()=>{if(canvas.isConnected)paint();});tell(-1);
    return {node:el('div',{class:'rs-graph-wrap'},canvas,readout,el('hr',{}),el('p',{class:'rs-muted rs-small'},note(ui,r)+' A gust is drawn only where one was forecast.')),draw:paint};
  }
  return {page,grid,draw};
};
