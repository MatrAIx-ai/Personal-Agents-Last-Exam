// The air quality pages, laid out as the weather service's viewer (airquality.weather.gov): its bar with the model run, the
// date and the menus of elements and areas, the table of forecast hours with the slider, the map to move and enlarge with the
// color bar over it, and the four panels at the right. Loaded by gui/src/app.js. The maps are drawn from the guidance's own
// grid files (dev/pictures.cjs): the highest hour, the highest eight hours or the average of each of three days.
import mover from '/js/mover.js';
import {GRID,lambert,reader,nearestColor,townNear,milesTo,degrees,labels} from '/js/layers.js';

const SHOW={ozone_8h:['8-hour Maximum: Bias-corrected Ozone (PPB)','Bias-corrected Ozone','ozone','8-hour maximum of ozone (PPB)'],ozone_1h:['1-hour Maximum: Bias-corrected Ozone (PPB)','Bias-corrected Ozone','ozone','1-hour maximum of ozone (PPB)'],pm25_day:['Daily Average: Bias-corrected PM2.5 (µg/m^3)','Bias-corrected PM2.5','pm25','Daily average of PM2.5 (µg/m^3)'],pm25_1h:['1-hour Daily Maximum: Bias-corrected PM2.5 (µg/m^3)','Bias-corrected PM2.5','pm25','1-hour daily maximum of PM2.5 (µg/m^3)']};
const ELEMENTS=[['OZONE (Parts per Billion (PPB), based on Hourly Averaged Values)',[['Hourly:',['Ozone'],['Bias-corrected Ozone']],['8-hour Average:',['Ozone'],['Bias-corrected Ozone']],['1-hour Maximum:',['Ozone'],['Bias-corrected Ozone','ozone_1h']],['8-hour Maximum:',['Ozone'],['Bias-corrected Ozone','ozone_8h']]]],
  ['SMOKE (On the Hour, Instantaneous Values)',[['',['Near-Surface Smoke (µg/m^3)'],['Column-Integrated Smoke (mg/m^2)']]]],['DUST (µg/m^3, Hourly Averaged Values)',[['',['Surface Dust Concentration'],['Lowest 5-km Dust Concentration']]]],
  ['PM2.5 (µg/m^3, based on Hourly Averaged Values)',[['Hourly:',['PM2.5'],['Bias-corrected PM2.5']],['Daily Average:',['PM2.5'],['Bias-corrected PM2.5','pm25_day']],['1-hour Daily Maximum:',['PM2.5'],['Bias-corrected PM2.5','pm25_1h']]]]];
// The areas of the Domains menu: the middle of each on the map, in hundredths of its width and height.
const AREAS=[['Northeast',80,28.1],['Mid Atlantic',80,43.5],['Southeast',75.6,70.8],['Great Lakes',68.2,28],['Upper Mississippi',56.1,27.1],['Central Mississippi',58.9,48.3],['Southern Mississippi',57.5,72.5],['Northern Plains',43.4,23.3],['Central Plains',45.4,43],['Southern Plains',45.9,69.1],['Northern Rockies',28.4,21.4],['Central Rockies',30.4,41.5],['Southern Rockies',29.2,62.3],['Pacific Northwest',20,20],['Pacific Southwest',20,49.8]];
// The colors of the two scales, each from its value to the next one, and the values the bar prints.
const KEY={ozone:['affeaf 96fe96 7dfe7d 64fe64 4bfe4b 00fe00 00f000 00e100 00c300 00a500 008700 fefe00 e1e100 c3c300 febc2d f0981e e1740f feb4b4 fe7878 fa3c3c be0000 fac8f0 f0b4e6 e6a0dc'.split(' ').map((c,i)=>[i*5,c]),v=>v%10===0],
  pm25:[[[0,'009900'],[2,'2aaa0c'],[4,'54bb19'],[6,'7ecc26'],[8,'a8dd33'],[9,'ffff00'],[22,'f0f000'],[35,'fba201'],[45,'de9001'],[55,'fc1e27'],[90,'d81015'],[125,'ec6dfc'],[175,'b754c4'],[225,'da8e7d'],[275,'b55742']],v=>[9,35,55,125,225].includes(v)]};
const STATES=['Alabama','Arizona','California','Connecticut','District of Columbia','Georgia','Iowa','Maryland','Maine','Minnesota','North Carolina','New York','Ohio','Pennsylvania','Tennessee','Virginia'];
// What the reader chose in the panels holds until the page is loaded anew.
const kept={ground:'Physical',opacity:{ground:50,guidance:80,points:90,roads:60,cities:60,urban:60,counties:90,states:60},on:new Set(['guidance','points','states']),quiet:true,moving:true};

export default ({TOOL,IMG,el,drawing,picture,formatter,shared,pageLink,openPage,absentLink,absentWhy,infoFile,mapFile,siteTree,siteHead,crumbs})=>{
  const icon=(...paths)=>{const s=drawing('svg',{viewBox:'0 0 16 16',width:17,height:17,'aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.6});for(const d of paths)s.append(drawing('path',d.startsWith('f ')?{d:d.slice(2),fill:'currentColor',stroke:'none'}:{d}));return s;};
  const query=o=>{const s=new URLSearchParams(Object.entries(o).filter(([,v])=>v!==undefined&&v!==null&&v!=='')).toString();return s?'?'+s:'';},utc=(iso,o)=>formatter('UTC',o).format(new Date(iso)),pad=n=>String(n).padStart(3,'0');
  const run=iso=>new Date(iso).toISOString().slice(0,10)+' '+utc(iso,{weekday:'short'})+' '+new Date(iso).toISOString().slice(11,13)+'Z';

  // Another page of the viewer in its frame: the help.
  async function help(ui,page){
    const info=await infoFile('air');
    page.replaceChildren(siteHead(el('h1',{},info.help.title),crumbs(pageLink('Air Quality','/air'),'Page Help')),el('div',{class:'rs-viewerhelp'},siteTree(ui,info.help)),foot());
  }
  const foot=()=>el('footer',{class:'rs-airfoot'},el('div',{},el('strong',{},'NWS Office of Science and Technology Integration (OSTI) Air Quality Program'),[['Air Quality Program','vlab.noaa.gov/web/osti-modeling/air-quality'],['Meteorological Development Laboratory (MDL)','vlab.noaa.gov/web/mdl'],['Office of Science and Technology Integration','www.weather.gov/sti/']].map(([t,to])=>away(t,to)),pageLink('Weather.gov','/')),
    el('div',{},el('strong',{},'QUESTIONS?'),away('Contact OSTI Air Quality Program','vlab.noaa.gov/web/osti-modeling/air-quality'),away('FAQs','vlab.noaa.gov/web/osti-modeling/air-quality/faqs'),el('b',{},'Report system outages and product loss,'),el('span',{},'send email to: Senior Duty Meteorologist (SDM)')),
    el('p',{},'(*) DISCLAIMER: This website displays computer-generated guidance. For authoritative forecasts please visit AirNow.gov. NOTE: Page contents are not supported 24x7.'));
  const away=(label,to)=>pageLink(label,'/not-available/site?address='+encodeURIComponent(to));

  return async(ui,q,page)=>{
    if(q.get('page')==='help')return help(ui,page);
    const show=SHOW[q.get('show')]?q.get('show'):'ozone_8h',area=AREAS.find(([n])=>n===q.get('area')),to=patch=>'/air'+query({show,area:area?.[0],day:q.get('day'),...patch});
    const [title,name,scale]=SHOW[show],[steps,named]=KEY[scale],unit=/\(([^)]*)\)$/.exec(title)[1];
    const all=(await shared(ui,'pictures',()=>ui.call(TOOL.pictures,{}))).pictures.filter(x=>x.kind==='air_quality').sort((a,b)=>a.day-b.day),list=all.filter(x=>x.element===show);
    let at=Math.max(0,list.findIndex(x=>String(x.day)===q.get('day')));
    const ran=(list[0]||all[0])?.valid_at,drop=(label,cls,...body)=>{const d=el('details',{class:'rs-airmenu '+cls},el('summary',{},label),el('div',{},...body));d.addEventListener('toggle',()=>{if(d.open)for(const o of page.querySelectorAll('.rs-airmenu[open]'))if(o!==d)o.open=false;});return d;};
    const say=el('p',{class:'rs-why',role:'status'});
    const init=el('select',{'aria-label':'Init: the hour of the model run (UTC)'},['06','12'].map(h=>el('option',{value:h,...(ran?.slice(11,13)===h?{selected:''}:{})},h))),date=el('input',{type:'date','aria-label':'Date of the model run (UTC)',value:ran?.slice(0,10)||''});
    const other=()=>{if(!ran)return;const same=init.value===new Date(ran).toISOString().slice(11,13)&&date.value===new Date(ran).toISOString().slice(0,10);say.textContent=same?'':'Not available here: of the guidance, this site holds the run of '+run(ran)+', the newest one before its own time. The map still shows that run.';};
    init.addEventListener('change',other);date.addEventListener('change',other);
    const head=el('div',{class:'rs-airhead'},el('h1',{},pageLink('Air Quality Forecast Guidance Viewer (*)','/air')),el('label',{},el('b',{},'Init: '),init),el('label',{class:'rs-airdate'},el('span',{},ran?'UTC '+['weekday','day','month','year'].map(k=>utc(ran,{[k]:k==='day'?'2-digit':k==='year'?'numeric':'short'})).join(' '):''),date),
      drop('Air Quality Elements','rs-airelements',ELEMENTS.flatMap(([h,rows])=>[el('strong',{},h),el('ul',{},rows.map(([lead,...items])=>el('li',{},lead?lead+' ':'',items.flatMap(([label,key],i)=>[i?' | ':'',key?pageLink(label,to({show:key}),key===show?{'aria-current':'true'}:{}):absentLink('air-elements',label,false)]))))]),absentWhy('air-elements')),
      drop('Domains','',el('ul',{},el('li',{},pageLink('CONUS','/air'+query({show,day:list[at]?.day}))),el('li',{},el('ul',{},AREAS.map(([n])=>el('li',{},pageLink(n,to({area:n}),n===area?.[0]?{'aria-current':'true'}:{}))))),['Alaska','Hawaii'].map(n=>el('li',{},absentLink('air-domains',n))))),
      pageLink('Help','/air?page=help'),away('FAQs','vlab.noaa.gov/web/osti-modeling/air-quality/faqs'));
    if(!list.length){page.replaceChildren(head,el('p',{class:'rs-muted'},'No air quality guidance is available for this time.'),foot());return;}

    const clock=/\/([^/]+)-[a-z0-9]+_[a-z0-9]+-\d\.webp$/.exec(list[0].file)[1],[points,values,names]=await Promise.all([mapFile('points').then(m=>m.air),mapFile('values/'+clock),mapFile('radar')]),grid=lambert(GRID.air);
    // ---- the map: the ground, the guidance, the lines and the values, each a layer with its own opacity ----
    const layer=el('div',{class:'rs-skylayer'}),box=el('div',{class:'rs-airmap',tabindex:'0',role:'group','aria-label':title+'; plus and minus enlarge the map, the arrow keys change the day'}),pic=(file,cls)=>picture(IMG+'map/air-'+file,'',{'aria-hidden':'true',class:cls});
    const parts={ground:pic(kept.ground==='Satellite'?'satellite.webp':'base.svg','rs-airground'),guidance:picture(list[at].file,'',{class:'rs-airguidance'}),roads:pic('roads.svg'),urban:pic('urban.svg'),counties:pic('counties.svg'),states:pic('states.svg'),cities:el('div',{class:'rs-maptowns'}),points:el('div',{class:'rs-mapvalues'})};
    layer.append(parts.ground,parts.guidance,parts.urban,parts.counties,parts.roads,parts.states);
    const read={img:null,of:null},colorAt=(u,v)=>{if(read.img!==parts.guidance.src){read.img=parts.guidance.src;read.of=reader(parts.guidance);}return read.of(u,v);},classes=steps.map(([,c])=>[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)));
    const range=(u,v)=>{const c=colorAt(u,v);if(!c)return null;const i=nearestColor(c,classes);return i===classes.length-1?steps[i][0]+' or more':steps[i][0]+' to '+steps[i+1][0];};
    const nodes=points.map(([lat,lon])=>[lat,lon,el('span',{class:'rs-mapvalue'})]),towns=names.towns.map(([n,lat,lon])=>[lat,lon,el('span',{class:'rs-town'},n)]),putValues=labels(parts.points,grid,nodes,{wide:19,high:13}),putTowns=labels(parts.cities,grid,towns,{wide:92,high:18,most:60});
    const stamp=el('p',{class:'rs-airstamp'}),tip=el('p',{class:'rs-airtip',hidden:''}),mark=el('div',{class:'rs-airpoint',hidden:''});let where=null,view=null;
    const place=v=>{view=v;if(kept.on.has('points'))putValues(v.at);if(kept.on.has('cities'))putTowns(v.at);if(where){const [x,y]=v.at(...grid.to(where[0],where[1]));const free=box.clientWidth-(side.hidden?0:side.offsetWidth),left=Math.max(130,Math.min(x,free-130));mark.style.left=left+'px';mark.style.setProperty('--tip',Math.max(14,Math.min(236,125+x-left))+'px');mark.style.top=y+'px';mark.hidden=x<0||y<0||x>box.clientWidth||y>box.clientHeight;mark.classList.toggle('rs-below',y<170);}};
    const look=()=>{for(const [k,node] of Object.entries(parts)){const shown=k==='ground'||kept.on.has(k);node.style.display=shown?'':'none';node.style.opacity=kept.opacity[k]/100;}if(view)place(view);};
    const map=mover(box,layer,{ratio:GRID.air.nj/GRID.air.ni,...(area?{x:area[1]/100,y:area[2]/100,z:2.5}:{}),cover:true,arrows:false,on:()=>kept.moving,changed:place});
    parts.guidance.addEventListener('load',()=>{read.img=null;if(where)point(...where);});
    const parted=e=>{const r=box.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(!view)return null;const u=(x-view.at(0,0)[0])/view.w,v=(y-view.at(0,0)[1])/view.h;return u<0||v<0||u>1||v>1?null:[u,v,x,y];};
    box.addEventListener('pointermove',e=>{const p=e.pointerType==='mouse'&&!e.target.closest('aside,button,.rs-airpoint')&&parted(e),v=p&&range(p[0],p[1]);tip.hidden=!v;if(!v)return;tip.replaceChildren(el('span',{},name+' : ',el('b',{},v)),el('span',{},degrees(...grid.from(p[0],p[1]))));tip.style.left=Math.min(p[2]+14,box.clientWidth-200)+'px';tip.style.top=Math.max(p[3]-48,4)+'px';});
    box.addEventListener('pointerleave',()=>{tip.hidden=true;});
    let down=null;box.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
    box.addEventListener('click',e=>{if(e.target.closest('aside,button,a,input,label,.rs-airpoint')||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const p=parted(e);if(p)point(...grid.from(p[0],p[1]));});

    // ---- a point of the map: what lies there, and the table of the guidance at the nearest point with values ----
    const table=el('div',{class:'rs-airtable','aria-live':'polite'}),near=(lat,lon)=>points.map((p,i)=>[i,milesTo([lat,lon],p)]).reduce((a,b)=>b[1]<a[1]?b:a);
    const shown=v=>v==null?'—':String(Math.round(v));
    function point(lat,lon,label){
      // At a point whose value was kept the value itself; elsewhere the range that the color of the map stands for.
      where=[lat,lon,label];const [i,miles]=near(lat,lon),own=miles<2?values[show]?.[list[at].day-1]?.[i]:null,v=own!=null?shown(own):range(...grid.to(lat,lon)),ticks=[['O3','ozone'],['K',null],['D',null],['PM2.5','pm25'],['ALL','all']],boxes=ticks.map(([l,k])=>[k,el('input',{type:'checkbox','aria-label':l,...(k===scale?{checked:''}:{}),...(k===null?{disabled:'',title:'Smoke and dust are not available here'}:{})})]);
      boxes[4][1].addEventListener('change',()=>{for(const [k,b] of boxes)if(k&&k!=='all')b.checked=boxes[4][1].checked;});
      const shut=el('button',{type:'button','aria-label':'Close'},'✕');shut.addEventListener('click',()=>{where=null;mark.hidden=true;});
      const make=el('button',{type:'button',class:'rs-linkbutton'},'Generate Guidance Table');make.addEventListener('click',()=>guidance(lat,lon,label,boxes.filter(([k,b])=>k&&k!=='all'&&b.checked).map(([k])=>k)));
      mark.replaceChildren(shut,el('strong',{},label||townNear(names.towns,lat,lon)),el('span',{},name+(v?'='+v:': no guidance here')),el('small',{},'Lat: '+degrees(lat,lon).split(', ')[0]+'  Lon: '+degrees(lat,lon).split(', ')[1]),el('table',{},el('thead',{},el('tr',{},ticks.map(([l])=>el('th',{scope:'col'},l)))),el('tbody',{},el('tr',{},boxes.map(([,b])=>el('td',{},b))))),make);
      mark.hidden=false;if(view)place(view);
    }
    function guidance(lat,lon,label,kinds){
      const [i,miles]=near(lat,lon),of=all.filter(x=>kinds.includes(SHOW[x.element][2])),keys=Object.keys(SHOW).filter(k=>of.some(x=>x.element===k));
      if(!keys.length){table.replaceChildren(el('p',{class:'rs-why'},'Choose O3 or PM2.5 for the table.'));return;}
      table.replaceChildren(el('h2',{},'Air Quality Forecast Guidance: '+(label||townNear(names.towns,lat,lon))),el('p',{class:'rs-muted'},'Model run '+run(ran)+'. The values are those of the nearest of the '+points.length+' points at which values of the guidance were kept, '+townNear(names.towns,points[i][0],points[i][1])+(miles<2?'':', '+Math.round(miles)+' miles from the point chosen')+'.'),
        el('div',{class:'rs-scroll'},el('table',{class:'rs-grid'},el('thead',{},el('tr',{},['Bias-corrected element','Day 1','Day 2','Day 3'].map(h=>el('th',{scope:'col'},h)))),el('tbody',{},keys.map(k=>el('tr',{},el('th',{scope:'row'},SHOW[k][3]),of.filter(x=>x.element===k).map(x=>el('td',{},el('b',{},shown(values[k]?.[x.day-1]?.[i])),el('br'),el('small',{},'ending '+run(x.ends_at))))))))));
      table.scrollIntoView({block:'nearest'});
    }

    // ---- the table of the forecast hours, with the slider beside it ----
    const hours=x=>Math.round((Date.parse(x.ends_at)-Date.parse(x.valid_at))/3600000),cells=list.map((x,i)=>{const b=el('button',{type:'button','data-day':String(x.day),'aria-label':'Ending '+run(x.ends_at)},el('strong',{},new Date(x.ends_at).toISOString().slice(11,13)),el('small',{},'F'+pad(hours(x))));b.addEventListener('click',()=>turn(i));b.addEventListener('mouseover',()=>{if(!kept.quiet&&i!==at)turn(i);});return b;});
    const slide=el('input',{type:'range',min:'0',max:String(list.length-1),step:'1',value:String(at),'aria-label':'Forecast hour'}),flag=el('output',{});slide.addEventListener('input',()=>turn(Number(slide.value)));
    const days=el('div',{class:'rs-airdays'},el('table',{'aria-label':'Forecast hours'},el('thead',{},el('tr',{},list.map(x=>el('th',{scope:'col'},utc(x.ends_at,{weekday:'short'}))))),el('tbody',{},el('tr',{},cells.map(c=>el('td',{},c))))),el('div',{class:'rs-airslide'},flag,slide));
    function turn(i,first){
      at=i;const x=list[i];if(!first){parts.guidance.src=x.file;history.replaceState(history.state,'',to({day:x.day}));}
      parts.guidance.alt=x.title+', '+(area?area[0]:'the conterminous United States')+', ending '+run(x.ends_at);parts.guidance.dataset.picture=x.id;slide.value=String(i);flag.textContent=pad(hours(x));
      cells.forEach((c,k)=>{if(k===i)c.setAttribute('aria-current','true');else c.removeAttribute('aria-current');});
      stamp.replaceChildren(el('span',{},'Model run: '+run(x.valid_at)),el('span',{},'From: '+run(new Date(Date.parse(x.ends_at)-86400000).toISOString())),el('span',{},'Ending: '+run(x.ends_at)));
      nodes.forEach(([,,node],k)=>{node.textContent=shown(values[show]?.[x.day-1]?.[k]);});
    }

    // ---- the four panels at the right ----
    const fader=(k,label)=>{const r=el('input',{type:'range',min:'0',max:'100',value:String(kept.opacity[k]),'aria-label':'Opacity of '+label}),n=el('span',{},'Opacity: '+kept.opacity[k]);r.addEventListener('input',()=>{kept.opacity[k]=Number(r.value);n.textContent='Opacity: '+r.value;look();});return el('div',{class:'rs-airfade'},n,r);};
    const tick=(k,label)=>{const b=el('input',{type:'checkbox',...(kept.on.has(k)?{checked:''}:{})});b.addEventListener('change',()=>{if(b.checked)kept.on.add(k);else kept.on.delete(k);look();});return [el('label',{},b,label),fader(k,label)];};
    const option=(label,key)=>{const b=el('input',{type:'checkbox',...(kept[key]?{checked:''}:{})});b.addEventListener('change',()=>{kept[key]=b.checked;});return el('label',{},b,label);};
    const grounds=()=>['Physical','Satellite'].map(n=>{const b=el('input',{type:'radio',name:'rs-airground',...(kept.ground===n?{checked:''}:{})});b.addEventListener('change',()=>{kept.ground=n;parts.ground.src=IMG+'map/air-'+(n==='Satellite'?'satellite.webp':'base.svg');});return el('label',{},b,n);});
    const locate=async()=>{
      const lat=el('input',{type:'text',inputmode:'decimal',placeholder:'Latitude e.g. 35.1 (North Latitude)','aria-label':'Latitude'}),lon=el('input',{type:'text',inputmode:'decimal',placeholder:'Longitude e.g. -96.5 (West Longitude)','aria-label':'Longitude'}),bad=el('p',{class:'rs-error',role:'alert'}),list=(await infoFile('air')).stations;
      const go=(a,b,label)=>{const [u,v]=grid.to(a,b);if(u<0||v<0||u>1||v>1){bad.textContent='This point is outside the map.';return;}bad.textContent='';map.to(u,v,Math.max(view.z,3));point(a,b,label);};
      const form=el('form',{},el('label',{},el('b',{},'Latitude'),lat),el('label',{},el('b',{},'Longitude'),lon),el('button',{type:'submit'},'Submit'));
      form.addEventListener('submit',e=>{e.preventDefault();const a=Number(lat.value),b=Number(lon.value);if(!lat.value.trim()||!Number.isFinite(a)||a<0||a>90){bad.textContent='Enter a latitude between 0 and 90.';return;}if(!lon.value.trim()||!Number.isFinite(b)||b>0||b<-180){bad.textContent='Enter a longitude between -180 and 0: west longitudes are negative.';return;}go(a,b);});
      const pick=el('input',{type:'text',list:'rs-airstations',placeholder:'Click to search locations list...','aria-label':'Location'});pick.addEventListener('change',()=>{const x=list.find(s=>s[2]===pick.value);if(x)go(x[0],x[1],x[2]);else bad.textContent='No location of that name is on the list.';});
      return [form,bad,el('label',{},el('b',{},'Location'),pick),el('datalist',{id:'rs-airstations'},list.map(s=>el('option',{value:s[2]})))];
    };
    const states=()=>{
      const radios=STATES.map((s,i)=>el('input',{type:'radio',name:'rs-airstate',value:s,...(i?{}:{checked:''})})),bad=el('p',{class:'rs-error',role:'alert'}),get=el('button',{type:'button'},'Download');
      get.addEventListener('click',()=>{
        const s=radios.find(r=>r.checked).value,mine=points.map((p,i)=>[i,...p]).filter(p=>p[3]===s);if(!mine.length){bad.textContent='None of the points at which values were kept lies in '+s+'.';return;}bad.textContent='';
        const keys=Object.keys(SHOW).filter(k=>values[k]),rows=[['Latitude','Longitude','Near',...keys.flatMap(k=>[1,2,3].map(d=>SHOW[k][3]+', day '+d))],...mine.map(([i,lat,lon])=>[lat,lon,townNear(names.towns,lat,lon),...keys.flatMap(k=>[0,1,2].map(d=>values[k][d]?.[i]??''))])],text='# NOAA air quality forecast guidance, bias-corrected, model run '+run(ran)+', at the points held by Rainshadow in '+s+'\n'+rows.map(r=>r.map(c=>/[",]/.test(String(c))?'"'+c+'"':c).join(',')).join('\n')+'\n';
        const a=el('a',{download:'aqfg-'+s.toLowerCase().replace(/ /g,'-')+'-'+clock+'.csv',href:URL.createObjectURL(new Blob([text],{type:'text/csv'}))});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
      });
      return [el('div',{class:'rs-airstates'},radios.map((r,i)=>el('label',{},r,STATES[i]))),get,bad];
    };
    const PANELS=[['Map View Options',icon('M1.5 3.500h2M5.500 3.500h9M1.500 8h2M5.500 8h9M1.500 12.500h2M5.500 12.500h9'),()=>[el('h3',{},'Basemaps'),...grounds(),fader('ground','the base map'),el('h3',{},'Data Overlays'),...tick('guidance','AQ Forecast Guidance'),...tick('points','Points'),el('h3',{},'Map Interactions'),option('Disable Table Mouseover','quiet'),option('Enable Map Zoom/Pan','moving')]],
      ['GIS Overlays',icon('M6 1.500L2 14.500M10 1.500l4 13M8 2v2.500M8 7v2.500M8 12v2.500'),()=>[['roads','Roads'],['cities','Cities'],['urban','Population Centers'],['counties','Counties'],['states','Boundaries']].flatMap(([k,l])=>tick(k,l))],
      ['Locate by Lat/Lon or Name',icon('M8 14.500C4 9.500 3.500 7.500 3.500 6a4.500 4.500 0 0 1 9 0c0 1.500-.5 3.500-4.500 8.500zM9.500 6a1.500 1.500 0 1 1-3 0a1.500 1.500 0 0 1 3 0z'),locate],['State AQFG Tables',icon('M4.500 11.500a3 3 0 0 1 0-6a4 4 0 0 1 7.500 1a2.500 2.500 0 0 1 0 5M8 8v6M5.800 12L8 14.300L10.200 12'),states]];
    const side=el('aside',{class:'rs-airside',hidden:''}),rail=el('div',{class:'rs-airrail'},PANELS.map(([label,sign,draw],i)=>{const b=el('button',{type:'button','aria-label':label,title:label,'aria-expanded':'false'},sign);b.addEventListener('click',async()=>{const was=b.getAttribute('aria-expanded')==='true';for(const x of rail.children)x.setAttribute('aria-expanded','false');side.hidden=was;if(view)place(view);if(was)return;b.setAttribute('aria-expanded','true');const shut=el('button',{type:'button'},'▸ '+label);shut.addEventListener('click',()=>b.click());side.replaceChildren(el('h2',{},shut),el('div',{},await draw()));});return b;}));
    const plus=el('button',{type:'button','aria-label':'Zoom in'},'+'),minus=el('button',{type:'button','aria-label':'Zoom out'},'−'),full=el('button',{type:'button',class:'rs-airfull','aria-label':'View Fullscreen'},'⤢');
    plus.addEventListener('click',()=>map.zoom(1.5));minus.addEventListener('click',()=>map.zoom(1/1.5));
    const key=el('div',{class:'rs-airkey',role:'img','aria-label':title+': the colors from low (left) to high (right), '+steps[0][0]+' to '+steps.at(-1)[0]+' and more'},steps.map(([v,c])=>{const s=el('span',{},v&&named(v)?String(v):'');s.style.background='#'+c;return s;})),stage=el('div',{class:'rs-airstage'},el('div',{class:'rs-airmapped'},key,box),rail);
    full.addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();else stage.requestFullscreen?.().catch(()=>{});});
    box.append(layer,parts.cities,parts.points,stamp,el('div',{class:'rs-airzoom'},plus,minus),full,tip,mark,side);
    page.replaceChildren(head,say,el('h2',{class:'rs-airtitle'},title),el('div',{class:'rs-aircols'},days,stage),table,el('p',{class:'rs-muted rs-airnote'},list[0].credit+', drawn from its grid files in the colors of the viewer. A still map stands for each day; the hour-by-hour maps, the values before correction, smoke and dust were not kept with the records of this site, and a value under the pointer is read from the color of the map, so it is a range.'),foot());
    // As on the viewer: the arrow keys go through the forecast hours, wherever nothing else takes them.
    page.tabIndex=-1;page.addEventListener('keydown',e=>{const by={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];if(!by||e.target.closest('input,select,summary,aside'))return;e.preventDefault();const i=at+by;if(i>=0&&i<list.length)turn(i);});
    turn(at,true);look();
  };
};
