// The radar pages, laid out as the weather service's radar site (radar.weather.gov): its bar with the three buttons and their
// panels, the standard view of the nation, of a region or of one station, and the enhanced view, a map to move and enlarge.
// The site plays the last hour; here one picture stands for each time, so the parts that play say so. Loaded by gui/src/app.js.
const WARNED=[['Tornado Warning','TORNADO','#ff0000'],['Severe Thunderstorm Warning','SEVERE\nTHUNDERSTORM','#ffee00'],['Flash Flood Warning','FLASH\nFLOOD','#128412'],['Special Marine Warning','SPECIAL\nMARINE','#ffa500'],['Snow Squall Warning','SNOW\nSQUALL','#c71585']];
const OFFICE={KMUX:'MTR',KFTG:'BOU',KATX:'SEW',KVTX:'LOX',KIWA:'PSR',KFWS:'FWD',KLOT:'LOT',KOKX:'OKX',KLWX:'LWX',KAMX:'MFL',KHGX:'HGX',KDIX:'PHI',KEWX:'EWX',KNKX:'SGX'};
const NATION={w:-126,e:-65,n:50,s:23};
// The base maps that are pictures: the country from satellites and the topographic map, both of the USGS National Map.
const GROUND={Satellite:'radar-satellite.webp',Topographic:'radar-topographic.webp'};
// What the reader chose in the enhanced view holds until the page is loaded anew.
const kept={favorites:[],recent:[],overlays:new Set(['States']),basemap:'Standard',labels:true,opacity:{hazards:80,radar:80,stations:80},limit:false,all:false};

import mover from '/js/mover.js';

export default ({TOOL,IMG,el,drawing,picture,formatter,num,aux,state,shared,pageLink,go,openPage,openPlace,officeOf,absentLink,ABSENT,infoFile,mapFile,unitArg,officeSource,obIcon,periods,placeHref,openAlerts,showAlert,hoursOf,hazardColour,byRank,nationalHazards,nearestPoint,loaded,MENU})=>{
  const stampAt=(iso,tz)=>{const d=new Date(iso),p=z=>Object.fromEntries(formatter(z,{month:'2-digit',day:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value])),u=p('UTC'),l=tz&&p(tz);
    return u.month+'/'+u.day+'/'+u.year+' '+u.hour+':'+u.minute+' UTC'+(l?' ('+l.hour+':'+l.minute+' '+formatter(tz,{timeZoneName:'short'}).formatToParts(d).find(x=>x.type==='timeZoneName').value+')':'');};
  const icon=paths=>{const s=drawing('svg',{viewBox:'0 0 16 16',width:16,height:16,'aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':2});for(const d of paths)s.append(drawing('path',d.startsWith('f ')?{d:d.slice(2),fill:'currentColor',stroke:'none'}:{d}));return s;};
  const ICON={pan:['M1.5 5V1.5H5M11 1.5h3.500V5M14.500 11v3.500H11M5 14.500H1.500V11'],high:['M1.500 1.500h13v13h-13z','M4 14.500V12M7 14.500V12M10 14.500V12M1.500 4H4M1.500 7H4M1.500 10H4'],large:['M1.500 1.500h13v13h-13zM6 1.500v13M10.500 1.500v13M1.500 6h13M1.500 10.500h13'],find:['M11 6.500a4.500 4.500 0 1 1-9 0a4.500 4.500 0 0 1 9 0zM10 10l5 5'],down:['M3 5.500l5 5l5-5'],talk:['M2 3h12v8H7l-3 3v-3H2z'],views:['M5 5h9.500v9.500H5z','M11 5V1.500H1.500V11H5'],menu:['M1.500 3.500h13M1.500 8h13M1.500 12.500h13'],
    plus:['M14.500 8a6.500 6.500 0 1 1-13 0a6.500 6.500 0 0 1 13 0zM8 4.500v7M4.500 8h7'],minus:['M14.500 8a6.500 6.500 0 1 1-13 0a6.500 6.500 0 0 1 13 0zM4.500 8h7'],play:['f M3.500 2l10 6l-10 6z'],first:['f M13 2.500v11l-8-5.500zM3 2.500h2v11H3z'],back:['f M8 2.500v11l-7-5.500zM15 2.500v11l-7-5.500z'],next:['f M8 2.500v11l7-5.500zM1 2.500v11l7-5.500z'],last:['f M3 2.500v11l8-5.500zM11 2.500h2v11h-2z']};
  const lines=parts=>parts.map(p=>p[0]==='h'?el('h3',{},p[1]):p[0]==='h1'?el('h2',{},p[1]):p[0]==='list'?el('ul',{},p.slice(1).map(([name,text])=>el('li',{},el('strong',{},name),el('p',{},text)))):p[0]==='links'?el('ul',{},p.slice(1).map(([l,to])=>el('li',{},pageLink(l,to)))):el('p',{},p.slice(1).map(x=>Array.isArray(x)?pageLink(x[0],x[1]):x)));

  // The site's bar with its three buttons; each opens a panel over the left of the page, and "Explore More Weather" the menu.
  function head(info,view){
    const panel=el('aside',{class:'rs-radarpanel',hidden:'','aria-label':'About the radar pages'}),body=el('div',{}),buttons=[];
    const close=()=>{panel.hidden=true;for(const b of buttons)b.setAttribute('aria-expanded','false');};
    const about=()=>[...lines(info.about.slice(0,1)),el('ul',{class:'rs-radarviews'},el('li',{},pageLink('Enhanced Radar','/radar?view=enhanced',view==='enhanced'?{'aria-current':'page'}:{})),el('li',{},pageLink('Standard Radar (Low-Bandwidth)','/radar',view==='enhanced'?{}:{'aria-current':'page'}))),...lines(info.about.slice(2))];
    const opens=[['More about the radar pages',ICON.down,about],['Help','?',()=>lines(info.help)],['Radar feedback',ICON.talk,()=>[...lines(info.feedback),el('p',{class:'rs-why'},'Not available here: this site sends no answers to the weather service.')]]];
    for(const [name,sign,words] of opens){const b=el('button',{type:'button','aria-label':name,'aria-expanded':'false'},typeof sign==='string'?sign:icon(sign));b.addEventListener('click',()=>{const was=b.getAttribute('aria-expanded')==='true';close();if(was)return;body.replaceChildren(...words());panel.hidden=false;b.setAttribute('aria-expanded','true');});buttons.push(b);}
    const more=el('button',{type:'button'},icon(ICON.large),'Explore More Weather'),shut=el('button',{type:'button'},'✕  Close');shut.addEventListener('click',close);
    more.addEventListener('click',()=>body.replaceChildren(pageLink('Search','/find'),...MENU.filter(m=>!['Home','Search','My Rainshadow'].includes(m[0])).map(([name,to,items])=>items?el('details',{},el('summary',{},name),el('ul',{},items.map(([l,h])=>el('li',{},pageLink(l,h))))):el('p',{},pageLink(name,to)))));
    panel.append(body,el('footer',{},shut,more));
    return [el('header',{class:'rs-radarhead'},el('h1',{},pageLink('Rainshadow','/'),el('span',{},' | Radar')),el('span',{class:'rs-radarbuttons'},buttons)),panel];
  }

  // The storm-based warnings in effect, drawn over the echoes in the colours of the strip above the picture.
  const warned=ui=>shared(ui,'radar warnings',async()=>{
    const list=(await ui.call(TOOL.alerts,{limit:200})).alerts.filter(a=>WARNED.some(w=>w[0]===a.event)&&!['expired','cancelled','ended'].includes(a.state));
    return (await Promise.all(list.map(a=>ui.call(TOOL.alert,{id:a.id}).then(r=>r.alert)))).filter(a=>a.polygon);
  }).catch(()=>[]);
  function outlines(alerts,f){
    const s=drawing('svg',{viewBox:'0 0 1000 1000',preserveAspectRatio:'none',class:'rs-radarwarned','aria-hidden':'true'});
    for(const a of alerts){const d=a.polygon.map(([x,y])=>((x-f.w)/(f.e-f.w)*1000).toFixed(1)+','+((f.n-y)/(f.n-f.s)*1000).toFixed(1)).join(' ');for(const [stroke,w] of [['#000',5],[WARNED.find(x=>x[0]===a.event)[2],3]])s.append(drawing('polygon',{points:d,fill:'none',stroke,'stroke-width':w,'vector-effect':'non-scaling-stroke'}));}
    return s;
  }
  // A part of the national mosaic with the state and county lines over it and the towns of the radar stations.
  function cut(p,f,stations,alerts,big=false){
    const W=(NATION.e-NATION.w)/(f.e-f.w)*100,H=(NATION.n-NATION.s)/(f.n-f.s)*100,layer=el('div',{class:'rs-skylayer'},picture(IMG+'map/radar-base.svg','',{'aria-hidden':'true'}),picture(IMG+'map/radar-counties.svg','',{'aria-hidden':'true'}),picture(p.file,p.title,{'data-picture':p.id}),picture(IMG+'map/radar-lines.svg','',{'aria-hidden':'true'}));
    Object.assign(layer.style,{width:W+'%',height:H+'%',left:-(f.w-NATION.w)/(f.e-f.w)*100+'%',top:-(NATION.n-f.n)/(f.n-f.s)*100+'%'});
    const box=el('div',{class:'rs-radarcut'},layer,outlines(alerts,f)),named=new Set(),taken=[];
    if(!big)for(const [,city,lat,lon] of stations){const name=city.replace(/[/,].*$/,''),x=(lon-f.w)/(f.e-f.w)*100,y=(f.n-lat)/(f.n-f.s)*100;if(x<2||x>90||y<3||y>97||named.has(city)||taken.some(([a,b])=>Math.abs(a-x)<16&&Math.abs(b-y)<5))continue;named.add(city);taken.push([x,y]);const n=el('span',{class:'rs-radartown'},name);n.style.left=x+'%';n.style.top=y+'%';box.append(n);}
    box.style.aspectRatio=String((f.e-f.w)*(big?1:Math.cos((f.n+f.s)/2*Math.PI/180))/(f.n-f.s)*(big?.86:1));
    return box;
  }
  // The mosaic around one of the fourteen offices, kept at a finer detail than the national one.
  async function near(p,office,alerts){
    const id=office.id.toLowerCase(),m=await mapFile(id),over=n=>picture(IMG+'map/'+id+'-'+n+'.svg','',{'aria-hidden':'true'});
    return el('div',{class:'rs-sky rs-sky-radar rs-sky-office rs-sky-own'},over('base'),picture(p.file,p.title,{'data-picture':p.id}),over('radar'),outlines(alerts,m));
  }
  const strip=()=>el('div',{class:'rs-radarstrip'},el('strong',{},'RAINSHADOW'),el('span',{},WARNED.map(([,label,color])=>{const i=el('i',{});i.style.background=color;return el('span',{},i,el('small',{},label));})));
  function scale(ramp,right){
    const bar=el('div',{class:'rs-radarscale'}),colors=el('i',{});colors.style.background='linear-gradient(90deg,'+ramp.flatMap(([,c],i)=>['#'+c+' '+(i/ramp.length*100).toFixed(2)+'%','#'+c+' '+((i+1)/ramp.length*100).toFixed(2)+'%']).join(',')+')';
    const lo=ramp[0][0],hi=ramp.at(-1)[0];for(let v=-30;v<=80;v+=10){const n=el('small',{},String(v));n.style.left=(v-lo)/(hi-lo)*96+1+'%';colors.append(n);}
    bar.append(el('span',{},el('small',{},'nd')),colors,el('span',{},el('small',{},'dBZ')),el('b',{},right));return bar;
  }
  const held=async ui=>(await shared(ui,'pictures',()=>ui.call(TOOL.pictures,{}))).pictures.filter(x=>x.kind==='radar');

  async function standard(ui,q,info){
    const all=await held(ui),mosaic=all.find(x=>!x.office_id),byOffice=q.get('office')&&Object.keys(OFFICE).find(k=>OFFICE[k]===q.get('office').toUpperCase()),id=(byOffice||q.get('station')||'').toUpperCase(),station=info.stations.find(s=>s[0]===id),regionKey=q.get('region')||'conus',region=info.regions.find(r=>r[0]===regionKey)||info.regions.find(r=>r[0]==='conus');
    const office=station&&OFFICE[id]?officeOf(ui,OFFICE[id]):null,own=office&&all.find(x=>x.office_id===office.id),large=!station&&region[0]==='conus-large',[head_,panel]=head(info,'standard');
    if(!mosaic)return [head_,panel,el('p',{class:'rs-muted'},'No radar picture is held for this time.')];
    const alerts=await warned(ui),box=el('div',{class:'rs-radarbox'+(large?' rs-radarlarge':'')});
    let f=station?(d=>({w:station[3]-d*1.17/Math.cos(station[2]*Math.PI/180),e:station[3]+d*1.17/Math.cos(station[2]*Math.PI/180),s:station[2]-d,n:station[2]+d}))(2.1):region[2]!=null?{w:region[2],e:region[3],s:region[4],n:region[5]}:null;
    const outside=station&&(station[2]<NATION.s||station[2]>NATION.n||station[3]<NATION.w||station[3]>NATION.e),shown=own||mosaic,view=el('div',{class:'rs-radarpic'}),why=t=>el('p',{class:'rs-radarnone'},t);
    const draw=async()=>view.replaceChildren(strip(),!f||outside?why('Not available here: the national mosaic held for this site is that of the conterminous states.'):own&&!moved?await near(own,office,alerts):cut(mosaic,f,info.stations,alerts,!station&&region[0].startsWith('conus')),scale(info.ramp,stampAt(shown.valid_at,office?.timezone)+(station?' '+id:'')));
    // Pan: the arrows move the view across the national mosaic by a third of its width or height.
    let moved=false;const arrows=el('div',{class:'rs-radararrows',hidden:''},[['▲',0,1,'north'],['◀',-1,0,'west'],['▶',1,0,'east'],['▼',0,-1,'south']].map(([sign,x,y,name])=>{const b=el('button',{type:'button','aria-label':'Pan '+name,'data-to':name},sign);b.addEventListener('click',()=>{const dx=(f.e-f.w)/3*x,dy=(f.n-f.s)/3*y,g={w:f.w+dx,e:f.e+dx,s:f.s+dy,n:f.n+dy};if(g.w<NATION.w-1||g.e>NATION.e+1||g.s<NATION.s-1||g.n>NATION.n+1)return;f=g;moved=true;draw().catch(ui.error);});return b;}));
    const pan=el('button',{type:'button','aria-pressed':'false'},icon(ICON.pan),'Pan');pan.addEventListener('click',()=>{if(!f||outside)return;arrows.hidden=!arrows.hidden;pan.setAttribute('aria-pressed',String(!arrows.hidden));});
    const find=el('button',{type:'button','aria-expanded':'false'},icon(ICON.find),station?id:region[1]),over=el('div',{class:'rs-radarover',hidden:''});
    const overlay=(button,...kids)=>{const was=button.getAttribute('aria-expanded')==='true';for(const b of box.querySelectorAll('[aria-expanded=true]'))b.setAttribute('aria-expanded','false');over.hidden=was;if(was)return;button.setAttribute('aria-expanded','true');const shut=el('button',{type:'button'},'Close');shut.addEventListener('click',()=>{over.hidden=true;button.setAttribute('aria-expanded','false');});over.replaceChildren(...kids,el('footer',{},shut));};
    // The choice of a station or a region: "Search for location" keeps the rows that have the words typed.
    find.addEventListener('click',()=>{
      const words=el('input',{type:'text','aria-label':'Search for location',maxlength:'60'}),list=el('ul',{class:'rs-radarlist'}),radio=(v,label,on)=>{const i=el('input',{type:'radio',name:'rs-radarkind',value:v,...(on?{checked:''}:{})});i.addEventListener('change',fill);return el('label',{},i,label);};
      let kind=station||region[0]==='conus'?'stations':'regions';
      const fill=e=>{if(e?.target?.value)kind=e.target.value;const t=words.value.trim().toLowerCase();list.replaceChildren(...(kind==='stations'?info.stations.map(s=>[s[0],s[1],'/radar?station='+s[0],s[2]<NATION.s||s[2]>NATION.n||s[3]<NATION.w]):info.regions.map(r=>[r[1],'','/radar?region='+r[0],r[2]==null])).filter(r=>(r[0]+' '+r[1]).toLowerCase().includes(t)).map(([a,b,to,none])=>el('li',{},pageLink(a,to,none?{class:'rs-off'}:{}),b?el('span',{},b):null,none?el('small',{class:'rs-why'},'Not available here: the mosaic held is that of the conterminous states.'):null)));};
      words.addEventListener('input',fill);
      overlay(find,el('p',{},el('strong',{},station?'Local Station '+id:region[1]),station?el('span',{},station[1]):null),el('label',{},'Search for location',words),el('div',{},radio('stations','Stations',kind==='stations'),radio('regions','Regions',kind==='regions')),list);fill();});
    const bar=el('div',{class:'rs-radarbar'},pan,pageLink([icon(ICON.high),'High Res'],'/radar?view=enhanced'+(station?'&station='+id:'')),!station&&region[0]==='conus'?pageLink([icon(ICON.large),'Enlarge'],'/radar?region=conus-large'):null,find);
    let product=null;
    if(station){const b=el('button',{type:'button','aria-expanded':'false'},'Regional Composite Reflectivity ',icon(ICON.down));b.addEventListener('click',()=>overlay(b,el('h2',{},'Products'),el('p',{},el('b',{'aria-current':'true'},'Regional Composite Reflectivity')),el('p',{},absentLink('radar-products','Composite Reflectivity')),el('p',{},absentLink('radar-products','Super Resolution Base Velocity'))));product=el('div',{class:'rs-radarproduct'},b);}
    const play=el('button',{type:'button',role:'switch','aria-checked':'false'},el('i',{}),'Auto Playback'),note=el('small',{role:'status'});play.addEventListener('click',()=>{note.textContent=note.textContent?'':'Not available here: '+ABSENT['radar-loop'][2];});
    await draw();
    box.append(bar,...(product?[product]:[]),el('div',{class:'rs-radarstage'},view,arrows,over),el('div',{class:'rs-radarplay'},play,note));
    const rows=[station?['Office',office?pageLink(office.id+' - '+office.name,'/'+office.id.toLowerCase()):el('span',{},station[1])]:null,['Page Updated',new Date(shown.valid_at).toISOString().replace('.000Z','+00:00')],['Image Loop',absentLink('radar-loop','radar-loop.gif')],['Latest Image',el('a',{href:shown.file,target:'_blank',rel:'noopener'},shown.file.split('/').slice(2).join('/'))]].filter(Boolean);
    return [head_,panel,box,el('dl',{class:'rs-radarrows'},rows.flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v)])),el('p',{class:'rs-muted rs-small'},shown.title+'. '+shown.credit+'. Gray and tan specks near a radar are often birds, insects or the ground.')];
  }

  // ---- the enhanced view: the national mosaic as a map to drag and enlarge, in the site's three views ----
  // A card that folds, a switch and a slider, as the site's panels have them.
  const fold=(title,...body)=>{const d=el('details',{class:'rs-radarfold',open:''},el('summary',{},title),...body);return d;};
  const toggle=(label,on,turn)=>{const b=el('button',{type:'button',role:'switch','aria-checked':String(on),class:'rs-radarswitch'},el('i',{}),label);b.addEventListener('click',()=>{const now=b.getAttribute('aria-checked')!=='true';b.setAttribute('aria-checked',String(now));turn(now,b);});return b;};
  const slider=(label,value,turn)=>{const i=el('input',{type:'range',min:'0',max:'100',value:String(value),'aria-label':label+' opacity'});i.addEventListener('input',()=>turn(+i.value));return el('label',{class:'rs-radaropacity'},label,i);};
  async function enhanced(ui,q,info){
    const all=await held(ui),mosaic=all.find(x=>!x.office_id),[head_,panel]=head(info,'enhanced');
    if(!mosaic)return [head_,panel,el('p',{class:'rs-muted'},'No radar picture is held for this time.')];
    const station=info.stations.find(s=>s[0]===(q.get('station')||'').toUpperCase()),show=q.get('show')||(q.get('place')?'local':station?'station':''),view=info.views.find(v=>v[0]===show),names=(await mapFile('radar')),[storms,hz]=await Promise.all([warned(ui),show==='local'||kept.all?nationalHazards(ui):null]);
    const place=q.get('place')?await shared(ui,'report '+q.get('place')+' '+state.unit,()=>ui.call(TOOL.conditions,{id:q.get('place'),...unitArg()})):null,home=place?.place,W=NATION.e-NATION.w,H=NATION.n-NATION.s,u=lon=>(lon-NATION.w)/W,v=lat=>(NATION.n-lat)/H;
    const at=(q.get('at')||'').split(',').map(Number),from=at.length===3&&at.every(Number.isFinite)?{lat:at[0],lon:at[1],z:at[2]}:home?.lat!=null?{lat:home.lat,lon:home.lon,z:7}:station?{lat:station[2],lon:station[3],z:7}:{lat:38,lon:-96,z:1};
    const to=patch=>{const p=new URLSearchParams();for(const [k,x] of Object.entries({view:'enhanced',show,station:station?.[0],place:q.get('place'),...patch}))if(x)p.set(k,x);return '/radar?'+p.toString();},open=patch=>openPage(ui,to(patch)).catch(ui.error);
    const map=el('div',{class:'rs-radarmap'+(kept.basemap==='Dark Canvas'?' rs-radardark':''),tabindex:'0',role:'application','aria-label':'Radar map: drag to move it, use the wheel or the plus and minus keys to enlarge it'}),towns=el('div',{class:'rs-radartowns'}),part=(name,cls)=>picture(IMG+'map/'+name+'.svg','',{'aria-hidden':'true',draggable:'false',...(cls?{class:cls}:{})});
    // The layers, from the ground up: the base map, the hazards, the echoes, the boundaries, the storm-based warnings.
    const radar=picture(mosaic.file,mosaic.title,{'data-picture':mosaic.id,draggable:'false'}),zones=drawing('svg',{viewBox:'0 0 3660 1620',preserveAspectRatio:'none',class:'rs-radarwarned rs-radarzones','aria-hidden':'true'}),storm=outlines(storms,NATION),bounds=el('div',{class:'rs-radarbounds'}),layer=el('div',{class:'rs-skylayer'},part('radar-map','rs-radarground'),zones,radar,bounds,storm);
    map.append(layer,towns);
    const paint=()=>{bounds.replaceChildren(...info.boundaries.filter(([n,file])=>file&&kept.overlays.has(n)).map(([,file])=>part(file)));map.classList.toggle('rs-radardark',kept.basemap==='Dark Canvas');const ground=map.querySelector('.rs-radarground'),to=IMG+'map/'+(GROUND[kept.basemap]||'radar-map.svg');if(ground&&ground.getAttribute('src')!==to)ground.src=to;map.classList.toggle('rs-radarnamed',kept.basemap==='Topographic');};
    const strength=()=>{const o=kept.opacity;radar.style.opacity=o.radar/100;zones.style.opacity=storm.style.opacity=o.hazards/100;towns.style.setProperty('--stations',o.stations/100);};
    if(hz&&(show==='local'||show==='national'))mapFile('radar-zones').then(shapes=>{for(const h of [...hz.hazards].sort(byRank).reverse())for(const z of h.zones)if(shapes[z])zones.append(drawing('path',{d:shapes[z],fill:hazardColour(h),stroke:'#333','stroke-width':'.6','vector-effect':'non-scaling-stroke','data-event':h.event}));map.dataset.tinted=String(zones.childElementCount);}).catch(ui.error);
    const here=home?.lat!=null?[home.lat,home.lon]:null;
    // The names that fit: the states while the whole country shows, then the largest towns; in the local view the stations.
    const label=({W,H,z,at})=>{
      const taken=[],out=[],put=(name,lat,lon,cls,room,make)=>{const [x,y]=at(u(lon),v(lat));if(x<6||x>W-24||y<8||y>H-8||(x<364&&y<44)||(x<356&&y>H-92)||(room&&taken.some(([a,b])=>Math.abs(a-x)<room&&Math.abs(b-y)<20)))return;taken.push([x,y]);const n=(make||((n,c)=>el('span',{class:c},n)))(name,cls);n.style.left=x+'px';n.style.top=y+'px';out.push(n);};
      if(here)put(home.name,...here,'rs-here',0);
      if(show==='station')for(const x of info.stations){const on=x[0]===station?.[0];put(x[0],x[2],x[3],'rs-tower'+(on?' rs-on':''),0,(name,cls)=>pageLink(z<3&&!on?'':name,to({show:'station',station:name}),{class:cls,title:'Station '+name+', '+x[1],'aria-label':'Station '+name+', '+x[1]}));}
      if(kept.labels){if(z<3)for(const [n,lat,lon] of names.states)put(n,lat,lon,'rs-statename',1);let count=0;for(const [n,lat,lon] of names.towns){if(count>=(z<1.500?20:60))break;const was=out.length;put(n,lat,lon,'rs-town',z<1.500?88:96);if(out.length>was)count++;}}
      towns.replaceChildren(...out);
    };
    const moves=mover(map,layer,{ratio:.5603,x:u(from.lon),y:v(from.lat),z:from.z,cover:true,changed:label,settled:c=>{const p=new URLSearchParams(state.page.split('?')[1]||'');p.set('at',[(NATION.n-c.y*H).toFixed(2),(NATION.w+c.x*W).toFixed(2),c.z.toFixed(2)].join(','));state.page='/radar?'+p.toString().replace(/%2C/g,',');history.replaceState(history.state,'',state.page);if(kept.limit&&refresh)refresh();}});
    let refresh=null;paint();strength();
    // One panel at a time under the bar at the left.
    const side=el('div',{class:'rs-radarside',hidden:''}),buttons=[],shut=()=>{side.hidden=true;refresh=null;for(const b of buttons)b.setAttribute('aria-expanded','false');};
    const close=(...more)=>{const b=el('button',{type:'button'},'Close');b.addEventListener('click',shut);return el('footer',{},b,...more);};
    const opens=(b,kids)=>{buttons.push(b);b.setAttribute('aria-expanded','false');b.addEventListener('click',()=>{const was=b.getAttribute('aria-expanded')==='true';shut();if(was)return;b.setAttribute('aria-expanded','true');side.replaceChildren(...[kids()].flat().filter(Boolean));side.hidden=false;});return b;};
    const why=key=>'Not available here: '+(ABSENT[key]?.[2]||key);
    // "Select View", with the words of each view behind its arrow.
    const views=()=>[el('p',{},'Select a view to display relevant radar products and weather information. Use the down arrow to see details about each view.'),...info.views.map(([k,name,text,list])=>{const more=el('div',{hidden:''},el('p',{},text),el('ul',{},list.map(x=>el('li',{},x)))),arrow=el('button',{type:'button',class:'rs-radararrow','aria-label':'Details of '+name,'aria-expanded':'false'},icon(ICON.down));arrow.addEventListener('click',()=>{more.hidden=!more.hidden;arrow.setAttribute('aria-expanded',String(!more.hidden));});return el('div',{class:'rs-radarview'},el('div',{},pageLink(name,to({show:k,place:k==='local'?q.get('place'):null,station:k==='station'?station?.[0]:null}),k===show?{'aria-current':'page'}:{}),arrow),more);}),close()];
    // The search: the forecast points and the radar stations, the ones kept with a star, and the last ones opened.
    const entry=(name,href)=>{const kept_=()=>kept.favorites.some(f=>f[1]===href),star=el('button',{type:'button',class:'rs-radarstar','aria-label':'Favorite: '+name,'aria-pressed':String(kept_())},kept_()?'★':'☆');star.addEventListener('click',()=>{kept.favorites=kept_()?kept.favorites.filter(f=>f[1]!==href):[...kept.favorites,[name,href]];star.textContent=kept_()?'★':'☆';star.setAttribute('aria-pressed',String(kept_()));listed();});const a=pageLink(name,href);a.addEventListener('click',()=>{kept.recent=[[name,href],...kept.recent.filter(r=>r[1]!==href)].slice(0,5);},{capture:true});return el('li',{},star,a);};
    const found=el('div',{role:'status'}),favorites=el('div',{}),recent=el('div',{}),listed=()=>{favorites.replaceChildren(kept.favorites.length?el('ul',{},kept.favorites.map(f=>entry(...f))):el('p',{},'Click a search result star to add a favorite'));recent.replaceChildren(kept.recent.length?el('ul',{},kept.recent.map(f=>entry(...f))):el('p',{},'You do not have any recent searches'));};
    const search=el('input',{type:'text',name:'location','aria-label':'City, ZIP, Radar, or Common Name',placeholder:'City, ZIP, Radar, or Common Name',maxlength:'100',autocomplete:'off'});let asked=0;
    search.addEventListener('input',()=>{const t=search.value.trim(),mine=++asked;if(t.length<3)return found.replaceChildren(el('p',{},'Provide at least three letters to search'));setTimeout(()=>{if(mine!==asked)return;ui.call(TOOL.search,{query:t,limit:12}).then(r=>{if(mine!==asked)return;const towers=info.stations.filter(s=>(s[0]+' '+s[1]).toLowerCase().includes(t.toLowerCase())).slice(0,8);
      found.replaceChildren(r.places.length||towers.length?el('ul',{},r.places.map(p=>entry(p.match?p.match.text+' ('+p.name+', '+p.match.distance_mi+(p.match.distance_mi===1?' mile away)':' miles away)'):p.name+', '+p.region,'/radar?view=enhanced&show=local&place='+encodeURIComponent(p.id))),towers.map(s=>entry('Station '+s[0]+' in '+s[1],'/radar?view=enhanced&show=station&station='+s[0]))):el('p',{},'Nothing was found for “'+t+'”.'));}).catch(ui.error);},250);});
    const where=()=>{found.replaceChildren(el('p',{},'Provide at least three letters to search'));listed();setTimeout(()=>search.focus(),0);const mine=el('button',{type:'button',class:'rs-radarline'},'➤ Use my location'),note=el('small',{class:'rs-why',role:'status'});mine.addEventListener('click',()=>{note.textContent=note.textContent?'':why('this site does not ask the browser where you are.');});return [el('div',{class:'rs-radarfind'},search),mine,note,fold('Search Results',found),fold('★ Favorites',favorites),fold('Recent Searches',recent),close()];};
    // The menu: the base map, the boundaries, and the site's own support options behind "Advanced".
    const basic=()=>{
      const hide=el('button',{type:'button',class:'rs-radarline'},'Hide Menu'),reset=el('button',{type:'button',class:'rs-radarline'},'↺ Reset Map'),pick=el('select',{'aria-label':'Basemap'},info.basemaps.map(b=>el('option',{...(b===kept.basemap?{selected:''}:{})},b))),note=el('small',{class:'rs-why',role:'status'}),labels=el('input',{type:'checkbox',...(kept.labels?{checked:''}:{})}),more=el('button',{type:'button'},'Advanced');
      hide.addEventListener('click',()=>{shut();map.classList.add('rs-radarbare');});reset.addEventListener('click',()=>{Object.assign(kept,{overlays:new Set(['States']),basemap:'Standard',labels:true,opacity:{hazards:80,radar:80,stations:80}});paint();strength();moves.home();side.replaceChildren(...basic());});
      pick.addEventListener('change',()=>{const ok=pick.value!=='Ocean';note.textContent=ok?'':why('no such map is held.');if(ok){kept.basemap=pick.value;paint();}});labels.addEventListener('change',()=>{kept.labels=labels.checked;moves.draw();});more.addEventListener('click',()=>side.replaceChildren(...advanced()));
      return [hide,reset,fold('Basemap',el('div',{class:'rs-radarbase'},pick,el('label',{},labels,'Show Labels')),note),fold('Boundary Overlays',...info.boundaries.map(([n,file])=>{const line=el('small',{class:'rs-why',role:'status'});return el('div',{},toggle(n,kept.overlays.has(n),(now,b)=>{if(!file){b.setAttribute('aria-checked','false');line.textContent=line.textContent?'':why('these lines are not held.');return;}kept.overlays[now?'add':'delete'](n);paint();}),line);})),close(more)];
    };
    const advanced=()=>{const back=el('button',{type:'button'},'Basic');back.addEventListener('click',()=>side.replaceChildren(...basic()));return [el('p',{},'These options are for support and do not affect the map display.'),el('label',{class:'rs-radarbase'},'Logging level ',el('select',{},['Error','Warning','Info','Debug'].map(x=>el('option',{...(x==='Warning'?{selected:''}:{})},x)))),toggle('Event logging',false,()=>{}),toggle('Session State logging',false,()=>{}),el('p',{},el('b',{},'Metrics'),el('br'),'Tile Latency: 0.0 (one picture, no tiles)'),close(back)];};
    // The panel of the view: its line, its tabs and the options behind the three dots.
    const options=(...layers)=>()=>[show==='station'&&station?el('p',{},el('span',{class:'rs-radarline'},'Download KML for '+station[0]+' SR_BREF'),el('small',{class:'rs-why'},why('radar-products'))):null,show==='station'&&station?pageLink('✕ Clear selected radar',to({station:null}),{class:'rs-radarline'}):null,el('h3',{},'Layer Options'),...layers.map(([key,name])=>slider(name,kept.opacity[key],x=>{kept.opacity[key]=x;strength();})),close()];
    const inView=a=>{const c=moves.view,s=map.clientWidth/map.clientHeight,h=.5/c.z,w=Math.min(.5,h*s*.5603);return a.polygon.some(([x,y])=>Math.abs(u(x)-c.x)<w+.02&&Math.abs(v(y)-c.y)<h+.02);};
    const alertRow=(a,zones)=>{const see=el('button',{type:'button',class:'rs-radarlink'},'Show on Map');see.addEventListener('click',()=>{if(a.polygon){const xs=a.polygon.map(p=>p[0]),ys=a.polygon.map(p=>p[1]);moves.to(u((Math.min(...xs)+Math.max(...xs))/2),v((Math.min(...ys)+Math.max(...ys))/2),12);}else if(here)moves.to(u(here[1]),v(here[0]),6);});return el('li',{},el('i',{style:'background:'+hazardColour(a)}),el('div',{},el('span',{},a.event),el('span',{class:'rs-radaracts'},see,' ',go('Show Details','/alerts/'+encodeURIComponent(a.id),()=>showAlert(ui,a.id)),zones?el('small',{},zones):null)));};
    const stormTab=()=>{const box=el('div',{}),fill=()=>{const list=storms.filter(a=>!kept.limit||inView(a)),kinds=[...new Set(list.map(a=>a.event))];box.replaceChildren(...(kinds.length?kinds.map(k=>{const of=list.filter(a=>a.event===k);return el('details',{class:'rs-radarkind'},el('summary',{},el('i',{style:'background:'+hazardColour(of[0])}),k+' ('+of.length+')'),el('ul',{class:'rs-radaralerts'},of.map(a=>alertRow(a))));}):[el('p',{},'No storm based warnings are in effect at the forecast points of this site.')]));};fill();refresh=fill;
      return [el('p',{},'Active alerts are only for the time of this site.'),el('p',{},'Too many alerts?'),toggle('Limit alerts to map view',kept.limit,now=>{kept.limit=now;fill();}),pageLink('Switch to Weather for a Location',to({show:'local',station:null}),{class:'rs-radarline'}),box,close()];};
    const products=()=>{const list=info.products[show==='station'?'station':'national'],holds=show==='national'?'Base Reflectivity':null;return [el('p',{},'Select the '+(show==='station'?'local':'national')+' radar product:'),show==='station'?el('p',{class:'rs-radarproduct1'},el('b',{'aria-current':'true'},'Base Reflectivity of the national mosaic')):null,...list.map(n=>el('p',{class:'rs-radarproduct1'},n===holds?el('b',{'aria-current':'true'},n):absentLink('radar-products',n))),close()];};
    const tabs=[],tab=(label,kids)=>{const b=opens(el('button',{type:'button',class:'rs-radartab'},label),kids);tabs.push(b);return b;},dots=(...layers)=>{const b=opens(el('button',{type:'button',class:'rs-radardots','aria-label':'Layer options'},'⋮'),options(...layers));tabs.push(b);};
    let line='',ask=null;
    if(show==='station'){line=station?'Local radar for Base Reflectivity':'Local radar';if(station){tab('✔ Status',()=>[el('h3',{},'Local Station Information'),el('p',{},station[0]+', '+station[1]),el('p',{},'Station latency and state: '+why('the state of a radar is published for the last hours only.')),close()]);tab('Product',products);tab('✔ '+storms.length+' Alert'+(storms.length===1?'':'s'),stormTab);}else ask=el('em',{},'Select a ● WSR-88D station');dots(['hazards','Hazards'],['radar','Local Radar'],['stations','Local Stations']);}
    if(show==='national'){line='National radar for Base Reflectivity';tab('Product',products);tab('✔ '+storms.length+' Alert'+(storms.length===1?'':'s'),stormTab);tabs.push(toggle('All Hazards',kept.all,now=>{kept.all=now;open({});}));dots(['hazards','Hazards'],['radar','National Radar']);}
    if(show==='local'){
      line='Weather for a location';
      if(home){
        const o=place.observation||{},un=place.units,mine=openAlerts(ui).filter(a=>a.place_ids.includes(home.id)),office=officeOf(ui,home.office_id);
        tab(o.temp!=null?num(o.temp,0)+'°'+un.temperature:'Weather',()=>[el('p',{},'Your local forecast office is:',el('br'),office?pageLink(office.name+' ('+office.id+')','/'+office.id.toLowerCase()):home.office||'not named'),fold('Hourly Forecast',locationHours(ui,home,o,un)),locationDays(ui,home),el('p',{},go('Full forecast',placeHref(home.id),()=>openPlace(ui,home.id))),close()]);
        tab('✔ '+mine.length+' Alert'+(mine.length===1?'':'s'),()=>[el('p',{},'Active alerts are only for the time of this site.'),mine.length?el('ul',{class:'rs-radaralerts'},mine.map(a=>alertRow(a,a.zone_ids?.length?a.zone_ids.length+(a.zone_ids.length===1?' zone ':' zones ')+(office?.id||''):null))):el('p',{},'No alerts are in effect at this location.'),close()]);
      }else ask=el('em',{},'Select a location on the map or search.');
      dots(['hazards','Hazards'],['radar','National Radar']);
      // A click on the map, not a drag, takes the forecast point nearest to it.
      let down=null;map.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});map.addEventListener('click',e=>{if(e.target.closest('a,button,input,select,label,summary,.rs-radarside,.rs-radarhead2,.rs-radarplayer')||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const b=layer.getBoundingClientRect(),lon=NATION.w+(e.clientX-b.left)/b.width*W,lat=NATION.n-(e.clientY-b.top)/b.height*H,near=nearestPoint((aux(ui).offices||[]).flatMap(x=>x.places),lat,lon);if(near)open({place:near.id});});
    }
    const bar=el('div',{class:'rs-radarbar'},opens(el('button',{type:'button','aria-label':'Select View'},icon(ICON.views),show?'':'Select View'),views),opens(el('button',{type:'button',class:'rs-radarwhere'},icon(ICON.find),show==='local'&&home?home.name+', '+home.region.split(', ').pop():show==='station'&&station?'Station '+station[0]+' in '+station[1].replace(/, .*/,''):show?'City, ZIP, Radar, or Common Name':'Location'),where),opens(el('button',{type:'button','aria-label':'Menu'},icon(ICON.menu)),basic));
    const show_=el('button',{type:'button',class:'rs-radarunhide'},'Show Menu');show_.addEventListener('click',()=>map.classList.remove('rs-radarbare'));
    // The player's bar: one picture is held for each time. The stations' colours stand where the scale is, until one is chosen.
    const note=el('small',{role:'status'}),control=(sign,label,fn)=>{const b=el('button',{type:'button','aria-label':label},icon(ICON[sign]));b.addEventListener('click',fn);return b;},still=()=>{note.textContent=note.textContent?'':why('radar-loop');};
    const player=el('div',{class:'rs-radarplayer'},el('p',{},el('b',{},stampAt(mosaic.valid_at,home?.timezone||null).replace(/^(\S+) (\S+) UTC.*$/,'$1 $2 UTC')),el('span',{},'1 / 1')),el('div',{},control('plus','Zoom in',()=>moves.zoom(1.6)),control('minus','Zoom out',()=>moves.zoom(1/1.6)),control('play','Play',still),control('first','First picture',still),control('back','Earlier picture',still),control('next','Later picture',still),control('last','Last picture',still)),
      show==='station'&&!station?el('p',{class:'rs-radarstate'},el('span',{},'Up'),el('span',{},'Warning'),el('span',{},'Down'),el('span',{},'Unknown')):scale(info.ramp.filter(([x])=>x>=-20&&x<=75),''),note);
    map.append(el('div',{class:'rs-radarleft'},bar,view?el('div',{class:'rs-radarhead2'},el('p',{},line),el('div',{},ask,...tabs)):null,side),show_,player);
    return [head_,panel,map,el('p',{class:'rs-muted rs-small'},mosaic.title+', '+stampAt(mosaic.valid_at)+'. '+mosaic.credit+'.')];
  }
  // The next days at the location, hour by hour: the temperature as a line over the chance of precipitation, then the hour ahead.
  function locationHours(ui,home,o,un){
    const box=el('div',{},el('p',{class:'rs-muted'},'Loading…'));
    hoursOf(ui,home,{end:new Date(Math.floor(Date.parse(aux(ui).now)/3600000)*3600000+168*3600000).toISOString(),limit:168},{onward:true}).then(r=>{
      const rows=r.rows.filter(h=>h.temp!=null);if(!rows.length)return box.replaceChildren(el('p',{},'No hourly forecast is available for this place.'));
      const t0=Date.parse(rows[0].start),t1=Date.parse(rows.at(-1).start),lo=Math.floor((Math.min(...rows.map(h=>h.temp))-2)/10)*10,hi=Math.ceil((Math.max(...rows.map(h=>h.temp))+2)/10)*10,X=t=>30+(t-t0)/(t1-t0||1)*262,Y=x=>96-(x-lo)/(hi-lo)*76,s=drawing('svg',{viewBox:'0 0 300 104',role:'img','aria-label':'Temperature and chance of precipitation, hour by hour'}),text=(x,y,w,a)=>drawing('text',{x,y,'font-size':'9','text-anchor':a||'middle',fill:'#333'},w);
      for(let x=lo;x<=hi;x+=10)s.append(drawing('path',{d:'M30 '+Y(x)+'H292',stroke:'#ddd'}),text(26,Y(x)+3,x+'°','end'));
      const wet=rows.filter(h=>h.pop!=null);if(wet.length>1)s.append(drawing('path',{d:'M'+X(Date.parse(wet[0].start))+' 96'+wet.map(h=>'L'+X(Date.parse(h.start)).toFixed(1)+' '+(96-h.pop*.76).toFixed(1)).join('')+'L'+X(Date.parse(wet.at(-1).start))+' 96z',fill:'#bfe3f5',stroke:'#7cc0e0'}));
      s.append(drawing('path',{d:rows.map((h,i)=>(i?'L':'M')+X(Date.parse(h.start)).toFixed(1)+' '+Y(h.temp).toFixed(1)).join(''),fill:'none',stroke:'#d22','stroke-width':'1.5'}));
      const seen=new Set();let lastX=-99;for(const h of rows){const p=Object.fromEntries(formatter(home.timezone,{weekday:'short',month:'numeric',day:'numeric'}).formatToParts(new Date(h.start)).map(x=>[x.type,x.value])),k=p.month+'/'+p.day;if(seen.has(k))continue;const x=X(Date.parse(h.start));if(x>280||x-lastX<26)continue;seen.add(k);lastX=x;s.append(text(x+12,7,p.weekday),text(x+12,16,k));}
      const next=rows[0],later=rows[1],feel=later&&later.temp<next.temp?'and cooling':later&&later.temp>next.temp?'and warming':'and steady';
      box.replaceChildren(s,el('p',{},'In the next hour…'),el('div',{class:'rs-radarnow'},el('p',{},el('strong',{},num(next.temp,0)+'°'+r.units.temperature),el('small',{},feel)),o.temp!=null?obIcon(o,home.timezone,52):null,el('p',{},el('strong',{},next.pop!=null?next.pop+'%':'—'),el('small',{},'Precipitation'))));
    }).catch(e=>box.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message)));
    return box;
  }
  function locationDays(ui,home){
    const box=el('div',{class:'rs-radardaylist'},el('p',{class:'rs-muted'},'Loading…'));
    ui.call(TOOL.daily,{id:home.id,source_id:officeSource(ui),...unitArg()}).then(r=>box.replaceChildren(...periods(r).filter(p=>p.text).map(p=>el('section',{},el('h4',{},el('span',{},p.name),p.temp!=null?el('span',{class:p.kind==='day'?'rs-hi':'rs-lo'},num(p.temp,0)+'°'+r.units.temperature):null),el('p',{},p.text))))).catch(e=>box.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message)));
    return box;
  }

  // The page: the one view or the other, in a frame of its own below the menu of the site.
  return (ui,q,page)=>{(async()=>{const info=await infoFile('radar'),kids=await (q.get('view')==='enhanced'?enhanced:standard)(ui,q,info);page.replaceChildren(...kids.filter(Boolean));loaded(page);})().catch(e=>{page.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));loaded(page);});return page;};
};
