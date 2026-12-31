// The Time Series Viewer behind "3 Day History": the reports of a point's station over the last three days as
// weather.gov/wrh/timeseries shows them, a line chart over a table, with its bar of choices between title and chart. Loaded by
// gui/src/app.js, which hands over its helpers. Every value is the station's own report; what the site works out from a report
// (relative humidity, wind chill, heat index, station pressure) is worked out here by the same formulas.

const HOUR=3600000;
// [address, name, what a report gives, unit, axis]: the entries of "Select Graph".
const GRAPHS=[['temperature','Temperature',r=>r.temp,u=>'°'+u.temperature],['dewpt','Dew Point',r=>r.dew,u=>'°'+u.temperature],['rh','Relative Humidity',r=>r.rh,()=>'%'],['wind_chill','Wind Chill',r=>r.chill,u=>'°'+u.temperature],['heat_index','Heat Index',r=>r.heat,u=>'°'+u.temperature],
  ['wind_dir','Wind Direction',r=>r.dir,()=>'°'],['wind_speedgust','Wind Speed & Gusts',r=>r.speed,u=>' '+u.wind],['vsby','Visibility',r=>r.vis,()=>' miles'],['slp','Sea Level Pressure',r=>r.slp,()=>' mb'],['alstg','Altimeter Setting',r=>r.alt,()=>' in Hg'],
  ['one_hour_pcpn','1 Hour Precip',r=>r.p1,u=>' '+u.precipitation],['three_hour_pcpn','3 Hour Precip',r=>r.p3,u=>' '+u.precipitation],['six_hour_pcpn','6 Hour Precip',r=>r.p6,u=>' '+u.precipitation],['twentyfour_hour_pcpn','24 Hour Precip',r=>r.p24,u=>' '+u.precipitation]];
// The weather of a report in the short words of the site's table ("Lt rain, Mist").
const SHORT={DZ:'drizzle',RA:'rain',SN:'snow',SG:'snow grains',IC:'ice crystals',PL:'ice pellets',GR:'hail',GS:'small hail',UP:'unknown precip',BR:'Mist',FG:'Fog',FU:'Smoke',VA:'Volcanic ash',DU:'Dust',SA:'Sand',HZ:'Haze',PY:'Spray',PO:'Dust whirls',SQ:'Squalls',FC:'Funnel cloud',SS:'Sand storm',DS:'Dust storm',TS:'T-storm',SH:'showers',FZ:'freezing',BL:'blowing',DR:'drifting',MI:'shallow',BC:'patches of',PR:'partial'};
const inShort=code=>String(code||'').split(/\s+/).filter(Boolean).map(g=>{
  const m=/^([+-]|VC)?([A-Z]{2,})$/.exec(g);if(!m)return g;
  const say=((m[1]==='-'?'Lt ':m[1]==='+'?'Hvy ':'')+m[2].match(/.{2}/g).map(c=>SHORT[c]||c).map((w,i)=>i||m[1]==='-'||m[1]==='+'?w.toLowerCase():w).join(' ')).trim();
  return say[0].toUpperCase()+say.slice(1)+(m[1]==='VC'?' in vicinity':'');}).join(', ');
// What only the remarks of a report give: the day's highest and lowest temperature (4xxxxyyyy) and the 24 hours' rain (7xxxx).
function remarks(metar,u){
  const rmk=String(metar||'').split(/\sRMK\s/)[1]||'',t=/\s4([01])(\d{3})([01])(\d{3})(?=\s|$|=)/.exec(' '+rmk),p=/\s7(\d{4})(?=\s|$|=)/.exec(' '+rmk);
  const deg=(sign,v)=>{const c=(sign==='1'?-1:1)*v/10;return u.temperature==='F'?c*9/5+32:c;},rain=v=>u.precipitation==='in'?v/100:v*.254;
  return {...(t?{x24:deg(t[1],+t[2]),n24:deg(t[3],+t[4])}:{}),...(p?{p24:rain(+p[1])}:{})};
}

export default ({TOOL,el,drawing,num,formatter,aux,state,unitsNow,compass,humidityOf,feelsOf,pageLink,go,crumbs,officeOf,absentLink,openPlace,loaded,infoFile,siteTree})=>{
  const say=(v,d)=>v==null?'':num(v,d),date=(t,tz)=>formatter(tz,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(t)).replace(/ ([AP]M)$/,(_,x)=>' '+x.toLowerCase());
  const amount=v=>v==null?'':v===0?'T':v.toFixed(2);
  const option=()=>Object.fromEntries(new URLSearchParams(state.more||''));
  // The address of the same page with one choice changed; a choice at its first value leaves the address.
  const changed=(place,set)=>{const q=new URLSearchParams(state.more||'');for(const [k,v] of Object.entries(set))if(v==null||v==='')q.delete(k);else q.set(k,v);return q.toString();};

  function read(o,u,st,kt){
    const f=feelsOf(o,u),w=v=>v==null?null:kt?v*.868976:v,h=st?.elevation_m;
    return {t:Date.parse(o.observed_at),temp:o.temp,dew:o.dewpoint,rh:humidityOf(o,u),chill:f.chill,heat:f.heat,dir:o.wind===0?null:o.wind_dir,vrb:o.wind_variable,speed:w(o.wind),gust:w(o.gust),vis:o.visibility_mi,wx:inShort(o.weather),
      sky:(o.sky||[]).map(s=>s.cover+(s.base_ft!=null?String(Math.round(s.base_ft/100)).padStart(3,'0'):'')),slp:o.pressure_mb,alt:o.altimeter_inhg,stn:o.altimeter_inhg==null||h==null?null:o.altimeter_inhg*((288-.0065*h)/288)**5.2561,
      p1:o.precip,p3:o.precip_3h,p6:o.precip_6h,x6:o.max_6h,n6:o.min_6h,...remarks(o.metar,u),metar:o.metar,id:o.id};
  }
  // The viewer's colors, as its Color Coding tab lists them: blue, red and magenta from three speeds in miles per hour.
  const TOMPH={mph:1,kts:1.15078,'km/h':.621371,'m/s':2.23694},mph=(v,u)=>v*(TOMPH[u.wind]||1),tone=(v,[a,b,c])=>v>=c?'rs-ts-magenta':v>=b?'rs-ts-red':v>=a?'rs-ts-blue':'';
  // The table's columns: [the lines of its head, value, class, always shown, the graph its head loads].
  const columns=u=>[[['Temp.','','(°'+u.temperature+')'],r=>say(r.temp,0),'',1,'temperature'],[['Dew','Point','(°'+u.temperature+')'],r=>say(r.dew,0),'',1,'dewpt'],[['Relative','Humidity','(%)'],r=>say(r.rh,0),'',1,'rh'],[['Wind','Chill','(°'+u.temperature+')'],r=>say(r.chill,0),'',0,'wind_chill'],[['Heat','Index','(°'+u.temperature+')'],r=>say(r.heat,0),'',0,'heat_index'],
    [['Wind','Direction',''],r=>r.speed===0?'N/A':r.dir!=null?compass(r.dir):r.vrb?'VRB':'','',1,'wind_dir'],[['Wind','Speed','('+u.wind+')'],r=>r.speed==null?'':r.speed===0?'CALM':[el('span',{class:tone(mph(r.speed,u),[20,40,58])},num(r.speed,0)),r.gust!=null?el('span',{class:tone(mph(r.gust,u),[11,12,13])},'G'+num(r.gust,0)):null],'',1,'wind_speedgust'],[['Visibility','','(miles)'],r=>r.vis==null?'':r.vis.toFixed(2),r=>r.vis==null||r.vis>=7?'':r.vis<=1?'rs-ts-magenta':r.vis<=3?'rs-ts-red':'rs-ts-orange',1,'vsby'],
    [['Weather','',''],r=>r.wx,'rs-left',1],[['Clouds','','(x100 ft)'],r=>r.sky.flatMap((s,i)=>[i?' ':'',/^(BKN|OVC|VV)/.test(s)?el('span',{class:+s.slice(-3)<=10?'rs-ts-magenta':+s.slice(-3)<=30?'rs-ts-red':+s.slice(-3)<=80?'rs-ts-orange':''},s):s]),'rs-left',1],[['Sea Level','Pressure','(mb)'],r=>r.slp==null?'':r.slp.toFixed(2),'',1,'slp'],[['Station','Pressure','(in Hg)'],r=>r.stn==null?'':r.stn.toFixed(2),'',1],[['Altimeter','Setting','(in Hg)'],r=>r.alt==null?'':r.alt.toFixed(2),'',1,'alstg'],
    ...[['1','p1','one_hour_pcpn'],['3','p3','three_hour_pcpn'],['6','p6','six_hour_pcpn'],['24','p24','twentyfour_hour_pcpn']].map(([n,k,g])=>[[n+' Hour','Precip','('+u.precipitation+')'],r=>amount(r[k]),'rs-ts-green',1,g]),
    [['6 Hr','Max','(°'+u.temperature+')'],r=>say(r.x6,0),'rs-ts-red',1],[['6 Hr','Min','(°'+u.temperature+')'],r=>say(r.n6,0),'rs-ts-blue',1],[['24 Hr','Max','(°'+u.temperature+')'],r=>say(r.x24,0),'rs-ts-red',1],[['24 Hr','Min','(°'+u.temperature+')'],r=>say(r.n24,0),'rs-ts-blue',1]];

  // ---- the chart: temperature and dew point on the left axis with the humidity on the right, or the one element chosen ----
  function chart(rows,tz,u,graph,title){
    const narrow=innerWidth<700,W=narrow?560:1070,H=narrow?360:400,M={l:62,r:graph?24:66,t:44,b:66},w=W-M.l-M.r,h=H-M.t-M.b,unit=g=>GRAPHS.find(x=>x[0]===g)[3](u),pick=g=>GRAPHS.find(x=>x[0]===g);
    const lines=graph==='wind_speedgust'?[['Wind Speed',r=>r.speed,'#7cb5ec',0,unit(graph)],['Wind Gusts',r=>r.gust,'#d02020',0,unit(graph),'dots']]:graph?[[pick(graph)[1],pick(graph)[2],'#7cb5ec',0,unit(graph),/pcpn/.test(graph)?'bars':graph==='wind_dir'?'dots':'']]:[['Temperature',r=>r.temp,'#7cb5ec',0,unit('temperature')],['Dew Point',r=>r.dew,'#434348',0,unit('dewpt')],['Relative Humidity',r=>r.rh,'#2db52d',1,'%']];
    const all=[...rows].reverse(),end=all.at(-1).t,first=all[0].t;let from=first,to=end+(narrow?2:6)*HOUR;const hidden=new Set();
    const box=el('div',{class:'rs-ts-chart'}),svg=drawing('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':'Line chart: '+lines.map(l=>l[0]).join(', ')+', '+date(first,tz)+' to '+date(end,tz)}),tip=el('div',{class:'rs-ts-tip',hidden:''}),reset=el('button',{type:'button',class:'rs-ts-reset',hidden:''},'Reset zoom');
    const text=(x,y,s,a={})=>{const n=drawing('text',{x,y,...a});n.textContent=s;return n;},x=t=>M.l+(t-from)/(to-from)*w;
    const legend=el('div',{class:'rs-ts-legend'},lines.map(([name,,color],i)=>{const b=el('button',{type:'button','aria-pressed':'true'},el('i',{}),name);b.firstChild.style.background=color;b.addEventListener('click',()=>{if(hidden.has(i))hidden.delete(i);else hidden.add(i);b.setAttribute('aria-pressed',String(!hidden.has(i)));draw();});return b;}));
    const ticks=(lo,hi,n=6)=>{const s=[.01,.02,.05,.1,.2,.25,.5,1,2,5,10,20,25,50,100].find(s=>(hi-lo)/s<=n)||100,a=Math.floor(lo/s)*s,b=Math.ceil(hi/s)*s,out=[];for(let v=a;v<=b+s/1000;v+=s)out.push(+v.toFixed(4));if(out.length<2)out.push(+(b+s).toFixed(4));return out;};
    let axes=[];
    function draw(){
      svg.replaceChildren();const seen=all.filter(r=>r.t>=from&&r.t<=to);
      const hourAt=t=>+formatter(tz,{hour:'numeric',hourCycle:'h23'}).format(new Date(t)),start=Math.ceil(from/HOUR)*HOUR,marks=[];for(let t=start;t<=to;t+=HOUR)if(hourAt(t)%6===0)marks.push(t);
      // The six hours before noon and before midnight stand on a shaded band.
      for(const t of [marks[0]?marks[0]-6*HOUR:from,...marks]){const a=Math.max(from,t),b=Math.min(to,t+6*HOUR),hh=hourAt(t);if((hh===6||hh===18)&&b>a)svg.append(drawing('rect',{x:x(a),y:M.t,width:x(b)-x(a),height:h,fill:'#f4f0e9'}));}
      axes=[0,1].map(side=>{const vs=lines.flatMap((l,i)=>l[3]===side&&!hidden.has(i)?seen.map(l[1]).filter(v=>v!=null):[]);if(!lines.some(l=>l[3]===side))return null;
        const t=side===1||graph==='rh'?[0,25,50,75,100]:graph==='wind_dir'?[0,90,180,270,360]:vs.length?ticks(/pcpn|speed|vsby/.test(graph||'')?0:Math.min(...vs),Math.max(...vs)):[0,1];return {lo:t[0],hi:t.at(-1),t};});
      const y=(v,side)=>M.t+h-(v-axes[side].lo)/(axes[side].hi-axes[side].lo)*h;
      for(const [side,a] of axes.entries()){if(!a)continue;const color=side?'#2db52d':graph?'#666':'#5a9bd5';for(const v of a.t){if(!side)svg.append(drawing('line',{x1:M.l,x2:M.l+w,y1:y(v,0),y2:y(v,0),stroke:'#e6e6e6'}));svg.append(text(side?M.l+w+8:M.l-8,y(v,side)+4,String(v),{'text-anchor':side?'start':'end',fill:color,'font-size':12}));}
        const cx=side?W-14:14,cy=M.t+h/2;svg.append(text(cx,cy,side?'Relative Humidity':graph?pick(graph)[1]+' ('+unit(graph).trim()+')':'Temperature & Dew Point',{'text-anchor':'middle',fill:color,'font-size':12,transform:'rotate('+(side?90:-90)+' '+cx+' '+cy+')'}));}
      svg.append(drawing('line',{x1:M.l,x2:M.l+w,y1:M.t+h,y2:M.t+h,stroke:'#ccd6eb'}));
      for(const t of marks){svg.append(drawing('line',{x1:x(t),x2:x(t),y1:M.t+h,y2:M.t+h+8,stroke:'#ccd6eb'}));if(!narrow||hourAt(t)%12===0)svg.append(text(x(t),M.t+h+22,hourAt(t)?String(hourAt(t)).padStart(2,'0')+':00':formatter(tz,{day:'numeric'}).format(new Date(t))+'. '+formatter(tz,{month:'short'}).format(new Date(t)),{'text-anchor':'middle',fill:'#555','font-size':12}));}
      for(const [i,[name,value,color,side,,kind]] of lines.entries()){if(hidden.has(i))continue;const pts=seen.map(r=>[r.t,value(r)]).filter(p=>p[1]!=null);if(!pts.length)continue;
        if(kind==='bars')for(const [t,v] of pts)svg.append(drawing('rect',{x:x(t)-3,y:Math.min(y(v,0),M.t+h-1),width:6,height:Math.max(1,M.t+h-y(v,0)),fill:color}));
        else if(kind==='dots')for(const [t,v] of pts)svg.append(drawing('circle',{cx:x(t),cy:y(v,side),r:2.6,fill:color}));
        // A line is broken where the station was silent for more than three hours.
        else {let d='',last=null;for(const [t,v] of pts){d+=(last!==null&&t-last<=3*HOUR?'L':'M')+x(t).toFixed(1)+' '+y(v,side).toFixed(1);last=t;}svg.append(drawing('path',{d,fill:'none',stroke:color,'stroke-width':1.8}));}
        if(!graph&&!narrow){const mid=pts[Math.floor(pts.length*[.52,.04,.86][i])];svg.append(text(Math.min(M.l+w-60,Math.max(M.l+45,x(mid[0]))),y(mid[1],side)+(i===1?18:-10),name,{'text-anchor':'middle',fill:color,'font-size':12,'font-weight':700}));}}
      svg.append(shade,hair);reset.hidden=from===first;
    }
    const shade=drawing('rect',{y:M.t,height:h,fill:'#335cad','fill-opacity':.2,visibility:'hidden'}),hair=drawing('line',{y1:M.t,y2:M.t+h,stroke:'#9aa4ae',visibility:'hidden'});
    const timeOf=e=>{const b=svg.getBoundingClientRect(),px=(e.clientX-b.left)/b.width*W;return from+Math.min(1,Math.max(0,(px-M.l)/w))*(to-from);};let drag=null;
    svg.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){drag=timeOf(e);svg.setPointerCapture(e.pointerId);}});
    svg.addEventListener('pointermove',e=>{const t=timeOf(e),r=all.reduce((a,b)=>Math.abs(b.t-t)<Math.abs(a.t-t)?b:a);
      if(drag!==null){const a=x(Math.min(drag,t)),b=x(Math.max(drag,t));shade.setAttribute('x',a);shade.setAttribute('width',b-a);shade.setAttribute('visibility','visible');}
      hair.setAttribute('x1',x(r.t));hair.setAttribute('x2',x(r.t));hair.setAttribute('visibility','visible');tip.hidden=false;
      tip.replaceChildren(el('small',{},formatter(tz,{weekday:'long',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(r.t))),...lines.filter((l,i)=>!hidden.has(i)&&l[1](r)!=null).map(l=>{const row=el('span',{},el('i',{},'●'),' '+l[0]+': ',el('strong',{},/pcpn/.test(graph||'')?amount(l[1](r)):num(l[1](r),/alstg/.test(graph||'')?2:0)),l[4]);row.firstChild.style.color=l[2];return row;}));
      tip.style.left=Math.min(78,Math.max(2,x(r.t)/W*100+1))+'%';});
    const leave=()=>{hair.setAttribute('visibility','hidden');tip.hidden=true;};svg.addEventListener('pointerleave',()=>{if(drag===null)leave();});
    svg.addEventListener('pointerup',e=>{if(drag===null)return;const t=timeOf(e),a=Math.min(drag,t),b=Math.max(drag,t);drag=null;shade.setAttribute('visibility','hidden');if(b-a>HOUR){from=a;to=b;draw();leave();}});
    reset.addEventListener('click',()=>{from=first;to=end+(narrow?2:6)*HOUR;draw();});
    // The menu of the chart: the whole screen, print, the chart as a picture, its values as a file or as a table below it.
    const name=(graph?pick(graph)[1]:'Temperature, Dew Point and Relative Humidity')+' at '+title,file='timeseries-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),keep=(blob,ending)=>{const a=el('a',{href:URL.createObjectURL(blob),download:file+ending});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000);};
    const stamp=t=>{const p=Object.fromEntries(formatter(tz,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute+':'+p.second;};
    const sheet=()=>[['DateTime',...lines.map(l=>l[0]+' ('+l[4].trim()+')')],...all.filter(r=>r.t>=from&&r.t<=to).map(r=>[stamp(r.t),...lines.map(l=>{const v=l[1](r);return v==null?'':+Number(v).toFixed(2);})])];
    const alone=()=>{const c=svg.cloneNode(true);c.setAttribute('xmlns','http://www.w3.org/2000/svg');c.setAttribute('width',W);c.setAttribute('height',H);c.setAttribute('font-family','Arial, Helvetica, sans-serif');c.prepend(drawing('rect',{width:W,height:H,fill:'#fff'}));for(const [i,l] of lines.entries()){const n=text(M.l+20+i*190,H-8,'● '+l[0],{fill:l[2],'font-size':13});c.append(n);}const t=text(W/2,20,name,{'text-anchor':'middle','font-size':15,fill:'#333'});c.append(t);return new XMLSerializer().serializeToString(c);};
    const painted=type=>new Promise((yes,no)=>{const img=new Image(),url=URL.createObjectURL(new Blob([alone()],{type:'image/svg+xml'}));img.onload=()=>{const c=document.createElement('canvas');c.width=W*2;c.height=H*2;const g=c.getContext('2d');g.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(b=>yes([b,c.width,c.height]),type,.92);};img.onerror=()=>no(Error('The chart could not be drawn as a picture.'));img.src=url;});
    // A PDF of one page with the chart as a JPEG picture.
    const pdf=async()=>{const [blob,w2,h2]=await painted('image/jpeg'),jpg=new Uint8Array(await blob.arrayBuffer()),enc=new TextEncoder(),parts=[],at=[];let n=0;const put=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);n+=b.length;},obj=(i,head,body)=>{at[i]=n;put(i+' 0 obj\n'+head+'\n');if(body){put('stream\n');put(body);put('\nendstream\n');}put('endobj\n');},pw=780,ph=Math.round(pw*h2/w2),draw_='q '+pw+' 0 0 '+ph+' 0 0 cm /I Do Q';
      put('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>');obj(4,'<< /Type /XObject /Subtype /Image /Width '+w2+' /Height '+h2+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>',jpg);obj(5,'<< /Length '+draw_.length+' >>',draw_);
      const x=n;put('xref\n0 6\n0000000000 65535 f \n'+[1,2,3,4,5].map(i=>String(at[i]).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'});};
    const cell=v=>/[",]/.test(String(v))?'"'+v+'"':v,values=el('div',{class:'rs-ts-values'}),said=el('p',{class:'rs-error',role:'alert'});
    const items=[['View in full screen',()=>document.fullscreenElement?document.exitFullscreen():box.requestFullscreen?.()],['Print chart',()=>{document.body.classList.add('rs-printchart');addEventListener('afterprint',()=>document.body.classList.remove('rs-printchart'),{once:true});print();}],null,
      ['Download PNG image',async()=>keep((await painted('image/png'))[0],'.png')],['Download JPEG image',async()=>keep((await painted('image/jpeg'))[0],'.jpeg')],['Download PDF document',async()=>keep(await pdf(),'.pdf')],['Download SVG vector image',()=>keep(new Blob([alone()],{type:'image/svg+xml'}),'.svg')],null,
      ['Download CSV',()=>keep(new Blob([sheet().map(r=>r.map(cell).join(',')).join('\n')+'\n'],{type:'text/csv'}),'.csv')],['Download XLS',()=>keep(new Blob(['<html><head><meta charset="utf-8"></head><body><table>'+sheet().map((r,i)=>'<tr>'+r.map(v=>i?'<td>'+v+'</td>':'<th>'+v+'</th>').join('')+'</tr>').join('')+'</table></body></html>'],{type:'application/vnd.ms-excel'}),'.xls')],
      ['View data table',()=>{if(values.firstChild){values.replaceChildren();return;}const [h1,...rs]=sheet();values.replaceChildren(el('table',{class:'rs-ts-table'},el('caption',{},name),el('thead',{},el('tr',{},h1.map(v=>el('th',{scope:'col'},String(v))))),el('tbody',{},rs.map(r=>el('tr',{},r.map(v=>el('td',{},String(v))))))));}]];
    const menu=el('details',{class:'rs-ts-menu'},el('summary',{'aria-label':'Chart menu'},'≡'),el('ul',{},items.map(x=>{if(!x)return el('li',{class:'rs-line'});const b=el('button',{type:'button'},x[0]);b.addEventListener('click',async()=>{menu.open=false;said.textContent='';try{await x[1]();}catch(e){said.textContent=e.message;}if(x[0]==='View data table')b.textContent=values.firstChild?'Hide data table':'View data table';});return el('li',{},b);})));
    draw();box.append(el('p',{},'Desktop users: Click and drag in the plot area to zoom in',el('br'),'Mobile users: Touch the plot to read its values'),menu,reset,svg,tip,legend,said,values);
    return box;
  }

  function modal(title,...body){
    const node=el('dialog',{class:'rs-dialog rs-ts-dialog','aria-label':title}),close=el('button',{type:'button',class:'rs-ts-close','aria-label':'Close'},'✕');
    close.addEventListener('click',()=>node.close());node.addEventListener('close',()=>node.remove());node.append(el('h2',{},title,close),...body);document.body.append(node);node.showModal();return node;
  }
  // "About This Page": the site's own words about its viewer, under its tabs.
  async function about(ui){
    const tabs=await infoFile('timeseries'),panels=tabs.map(([name,page])=>el('div',{role:'tabpanel','aria-label':name,hidden:''},siteTree(ui,page)));
    const bar=el('div',{class:'rs-ts-tabs',role:'tablist'},tabs.map(([name],i)=>{const b=el('button',{type:'button',role:'tab','aria-selected':'false'},name);b.addEventListener('click',()=>show(i));return b;})),show=i=>{for(const [k,p] of panels.entries()){p.hidden=k!==i;bar.children[k].setAttribute('aria-selected',String(k===i));}};
    show(0);modal('About this page',bar,...panels);
  }
  // "Advanced Options": the site's own form of settings.
  function advanced(ui,place,now){
    const o=option(),radio=(name,list,value)=>el('fieldset',{},...list.map(([v,label])=>el('label',{},el('input',{type:'radio',name,value:v,...(v===value?{checked:''}:{})}),label))),pick=(name,list,value)=>el('select',{name},list.map(([v,label])=>el('option',{value:v,...(String(v)===String(value)?{selected:''}:{})},label)));
    const graphs=pick('graph',[['','Select Graph ......'],...GRAPHS.map(g=>[g[0],g[1]])],o.graph||''),old=el('input',{type:'checkbox',name:'past'}),cells=[
      ['Unit of Measurement',radio('units',[['us','Standard (w/mph)'],['metric','Metric'],['kts','Standard (w/kts)']],o.wind==='kts'?'kts':unitsNow(ui))],['Number of Hours to Retrieve',pick('hours',Array.from({length:168},(_,i)=>[i+1,i+1]),o.hours||72)],['Page Headers',radio('headers',[['','Standard'],['min','Minimal'],['none','None']],o.headers||'')],['See Chart',radio('chart',[['','On'],['off','Off']],o.chart||'')],
      ['Permanent Chart',graphs],['Gather Historical Data',el('label',{},old,'On')],['Observation Type',radio('obs',[['','Tabular'],['raw','METARs (NWS/FAA Only)']],o.obs||'')],['Show Only Hourly Data',radio('hourly',[['1','Yes'],['','No']],o.hourly||'')],['Font Size',pick('font',Array.from({length:23},(_,i)=>[i+8,i+8]),o.font||12)],['Precip. View',radio('pview',[['full','Full'],['','Standard'],['measured','Measured']],o.pview||'')]];
    const note=el('p',{class:'rs-why',role:'status'}),form=el('form',{method:'dialog'},el('div',{class:'rs-ts-options'},cells.map(([name,input])=>el('div',{},el('strong',{},name),input)),el('button',{type:'submit'},'Apply Settings')),note),node=modal('Advanced Settings',form);
    old.addEventListener('change',()=>{note.textContent=old.checked?'Not available here: the records of this site at this time are the last days before its clock. The earlier months are under Past Weather.':'';});
    form.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(form),v=k=>d.get(k)||'';node.close();state.unit=v('units')==='metric'?'metric':v('units')?'us':state.unit;
      openPlace(ui,place.id,'history',changed(place,{wind:v('units')==='kts'?'kts':'',hours:v('hours')==='72'?'':v('hours'),headers:v('headers'),chart:v('chart'),graph:v('graph'),obs:v('obs'),hourly:v('hourly'),font:v('font')==='12'?'':v('font'),pview:v('pview')})).catch(ui.error);});
  }

  return function timeSeries(ui,place,page){
    const tz=place.timezone,st=place.station,o=option(),now=aux(ui).now,office=officeOf(ui,place.office_id),hours=Math.min(168,Math.max(1,+o.hours||72)),kt=o.wind==='kts',metric=unitsNow(ui)==='metric',raw=o.obs==='raw',graph=GRAPHS.some(g=>g[0]===o.graph)?o.graph:'';
    const to=(label,set,unit,attrs={})=>{const next=changed(place,set),u=unit===undefined?state.unit:unit;return go(label,'/places/'+encodeURIComponent(place.id)+'/history'+((q=>q?'?'+q:'')([u?'unit='+(u==='metric'?1:0):'',next].filter(Boolean).join('&'))),()=>{state.unit=u;return openPlace(ui,place.id,'history',next);},attrs);};
    const choose=el('select',{'aria-label':'Select Graph'},el('option',{value:''},'Select Graph ......'),GRAPHS.map(g=>el('option',{value:g[0],...(g[0]===graph?{selected:''}:{})},g[1]))),chartBox=el('div',{}),tableBox=el('div',{class:'rs-hours-box'},el('p',{class:'rs-muted'},'Loading…'));
    const about_=el('button',{type:'button'},'About This Page'),more=el('button',{type:'button'},'Advanced Options');about_.addEventListener('click',()=>about(ui).catch(ui.error));more.addEventListener('click',()=>advanced(ui,place,now));
    const bar=el('div',{class:'rs-ts-bar'},choose,to(hours>72?'3 Days':'7 Days',{hours:hours>72?'':168}),to(raw?'Tabular Observations':'Raw Observations',{obs:raw?'':'raw'}),to(o.hourly?'Show All Data':'Show Hourly Data',{hourly:o.hourly?'':1}),to(metric?'Switch to Standard Units':'Switch to Metric Units',{},metric?'us':'metric'),
      el('span',{class:'rs-ts-font'},el('strong',{},'Font: '),[[10,'Small'],[12,'Medium'],[16,'Large']].map(([px,name])=>{const a=to('A',{font:px===12?'':px},undefined,{'aria-label':name+' type'});a.style.fontSize=px+(px>12?4:0)+'px';return a;})),el('span',{class:'rs-ts-more'},about_,more));
    const title=st?st.name:place.name,area=/, ([A-Z]{2})$/.exec(place.region||'')?.[1];
    page.replaceChildren(el('div',{class:'rs-ts'},o.headers==='none'?null:el('div',{class:'rs-officehead'},el('div',{class:'rs-intro'},el('h1',{},title),o.headers?null:crumbs(pageLink(place.name,'/places/'+encodeURIComponent(place.id)),'Time Series Viewer')),office&&!o.headers?el('div',{class:'rs-officearea'},el('strong',{},office.name),el('span',{},'Weather Forecast Office')):null),
      o.headers?null:el('p',{class:'rs-ts-note'},'The data displayed on this page is considered preliminary and is subject to quality control review and adjustment.'),bar,chartBox,
      el('div',{class:'rs-ts-station'},el('p',{},el('strong',{},'Weather conditions for:',el('br'),title+(area?', '+area:'')+' (ASOS/AWOS',office?[' - ',pageLink(office.id,'/'+office.id.toLowerCase())]:null,')',el('br'),st?.elevation_m!=null?'Elev: '+(metric?num(st.elevation_m,1)+' m':(st.elevation_m/.3048).toFixed(1)+' ft')+'; Lat/Lon: '+st.lat+'/'+st.lon:null)),
        el('ul',{},el('li',{},absentLink('precip-totals','Get Yearly Precip Total (non QA/QC’d data)',false)),el('li',{},absentLink('precip-totals','Get Water Year Precip Total (non QA/QC’d data)',false)),el('li',{class:'rs-plain'},'For selected observations near this location: ',pageLink('click here','/current'+(office?'?office='+office.id:''))))),tableBox));
    (async()=>{
      const r=await ui.call(TOOL.conditions,{id:place.id,start:new Date(Date.parse(now)-hours*HOUR).toISOString(),end:now,limit:500,...(state.unit?{units:state.unit}:{})});if(!page.isConnected)return;
      const u={...r.units,wind:kt&&!metric?'kts':r.units.wind},every=(r.observations||[]).map(x=>read(x,r.units,st,kt&&!metric)),minutes=new Map();
      // The hourly report of a station goes out at the same minute of every hour: the minute most of its reports have.
      for(const x of every){const m=new Date(x.t).getUTCMinutes();minutes.set(m,(minutes.get(m)||0)+1);}
      const usual=[...minutes].sort((a,b)=>b[1]-a[1])[0]?.[0],rows=o.hourly?every.filter(x=>Math.abs(new Date(x.t).getUTCMinutes()-usual)<=2):every;
      if(!rows.length){tableBox.replaceChildren(el('p',{class:'rs-muted'},'No observation was reported in the past '+(hours===72?'three days':hours+' hours')+'.'));loaded(page);return;}
      const draw=g=>chartBox.replaceChildren(chart(rows,tz,u,g,title));if(o.chart!=='off')draw(graph);
      choose.addEventListener('change',()=>{chartBox.hidden=false;draw(choose.value);});
      const load=g=>{choose.value=g;draw(g);chartBox.scrollIntoView({block:'nearest'});},cols=columns(u).filter(c=>c[3]||rows.some(x=>{const v=c[1](x);return Array.isArray(v)?v.length:v!=='';}));
      const head=c=>{const lines=c[0].flatMap((l,i)=>[i?el('br'):null,l||'\u00a0']).filter(Boolean);if(!c[4]||!rows.some(x=>GRAPHS.find(g=>g[0]===c[4])[2](x)!=null))return el('th',{scope:'col'},lines);const b=el('button',{type:'button',title:'Show in the chart'},lines);b.addEventListener('click',()=>load(c[4]));return el('th',{scope:'col'},b);};
      const table=raw?el('table',{class:'rs-ts-table rs-ts-raw'},el('thead',{},el('tr',{},el('th',{scope:'col'},'Date/Time (L)'),el('th',{scope:'col'},'METAR'))),el('tbody',{},rows.map(x=>el('tr',{'data-observation':x.id},el('td',{},date(x.t,tz)),el('td',{class:'rs-left'},x.metar||'')))))
        :el('table',{class:'rs-ts-table'},el('thead',{},el('tr',{},el('th',{scope:'col'},'Date/Time',el('br'),'\u00a0',el('br'),'(L)'),cols.map(head))),el('tbody',{},rows.map(x=>el('tr',{'data-observation':x.id},el('td',{},date(x.t,tz)),cols.map(c=>el('td',{class:typeof c[2]==='function'?c[2](x):c[2]},c[1](x)))))));
      if(o.font)table.style.fontSize=Math.min(30,Math.max(8,+o.font||12))+'px';
      const oldest=+new Date(rows.at(-1).t),short=oldest-(Date.parse(now)-hours*HOUR)>3*HOUR;
      tableBox.replaceChildren(...(short?[el('p',{class:'rs-why rs-ts-short'},'Not available here: the reports of this station from before '+date(oldest,tz)+'. For this time only its later ones are held.')]:[]),el('div',{class:'rs-scroll'},table),el('p',{class:'rs-muted rs-small'},rows.length+' report'+(rows.length===1?'':'s')+' of station '+(st?.id||'')+', from '+date(rows.at(-1).t,tz)+' to '+date(rows[0].t,tz)+' ('+formatter(tz,{timeZoneName:'short'}).formatToParts(new Date(now)).find(p=>p.type==='timeZoneName').value+'). Relative humidity, wind chill, heat index and station pressure are worked out from each report.'));
      loaded(page);
    })().catch(e=>{if(page.isConnected)tableBox.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  };
};
