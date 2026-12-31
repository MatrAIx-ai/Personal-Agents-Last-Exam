// The text products and the glossary, laid out as the weather service's pages: a product with its versions and the glossary's
// words marked (forecast.weather.gov/product.php), the viewer of text products (weather.gov/wrh/TextProduct), the products in
// effect at a place (showsigwx.php) and the glossary (glossary.php). Loaded by gui/src/app.js, which hands over its helpers.

// Everyday words of the glossary that the service's own pages leave unmarked.
const PLAIN=new Set('a,about,advisory,air,am,chance,clear,cold,day,degree,eve,few,forecast,high,hot,in,inch,location,low,max,min,month,night,on,pm,precipitation,pressure,pst,rain,record,report,snow,speed,spring,stage,storm,sun,top,track,trace,warm,weather,widespread,wind,winter,year'.split(','));
const SHORT=new Set(['ft','mb','nm','kt']);

export default ({TOOL,el,formatter,zoneName,when,aux,shared,pageLink,go,crumbs,openPage,officeOf,later,infoFile,siteTree,panel,openPlace,placeHref,showAlert,loaded,live,byRank,productList,productOf,latestProduct,productLabel,productHref,zoneOfProduct,zoneForecasts,productText,closeOnBack})=>{
  const query=o=>{const s=new URLSearchParams(Object.entries(o).filter(([,v])=>v!==undefined&&v!==null&&v!=='')).toString();return s?'?'+s:'';};
  const said=(iso,tz)=>formatter(tz,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso)).replace(/, (\d+:)/,' $1');

  // ---- the glossary's words in a text ----
  let index=null;
  const words=async()=>index??=(await infoFile('glossary-words')).reduce((m,w)=>{const low=w.toLowerCase();if(PLAIN.has(low)||w.length<2)return m;const key=/^[\w']+/.exec(low)?.[0];if(!key)return m;if(!m.has(key))m.set(key,[]);m.get(key).push({w,low,re:new RegExp('^'+w.split(/\s+/).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+')+'(?![\\w])',w.length===2&&!SHORT.has(low)?'':'i')});return m;},new Map());
  async function marked(text){
    const list=await words();for(const l of list.values())if(!l.sorted){l.sort((a,b)=>b.w.length-a.w.length);l.sorted=true;}
    const out=[],find=/[A-Za-z][\w']*/g;let from=0,m;
    while((m=find.exec(text))){const hit=(list.get(m[0].toLowerCase())||[]).map(x=>[x,x.re.exec(text.slice(m.index,m.index+120))]).find(x=>x[1]);if(!hit)continue;out.push(text.slice(from,m.index),wordLink(hit[0].w,hit[1][0]));from=m.index+hit[1][0].length;find.lastIndex=from;}
    out.push(text.slice(from));return out;
  }
  const wordLink=(word,shown)=>{const a=el('a',{href:'/about/glossary'+query({word}),class:'rs-gloss'},shown);a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();define(word);});return a;};
  const entries=async word=>{const low=word.toLowerCase(),list=await infoFile('glossary-'+(/^[a-z]/.test(low)?low[0]:'number'));return list.filter(([t])=>t.toLowerCase()===low);};
  const meaning=text=>typeof text==='string'?text.split('\n').map(p=>el('p',{},p)):[siteTree({},{base:{},looks:[''],tree:text})];
  // The small window with the meaning of a word.
  async function define(word){
    const node=el('dialog',{class:'rs-dialog rs-glosspop','aria-label':'Glossary: '+word}),shut=el('button',{type:'button','aria-label':'Close'},'✕');shut.addEventListener('click',()=>node.close());node.addEventListener('close',()=>node.remove());
    const list=await entries(word);node.append(el('h2',{},'National Weather Service Glossary',shut),el('dl',{},(list.length?list:[[word,'No entry.']]).flatMap(([t,d])=>[el('dt',{},t),el('dd',{},meaning(d))])),el('p',{},el('a',{href:'/about/glossary'},'Glossary')));
    document.body.append(node);node.showModal();
  }

  // ---- what an issuance changed: the lines that the one before does not have ----
  function changedLines(text,before){
    const a=before.split('\n'),b=text.split('\n'),norm=x=>x.trim().replace(/\s+/g,' '),old=new Map();for(const l of a){const k=norm(l);old.set(k,(old.get(k)||0)+1);}
    return b.map(l=>{const k=norm(l);if(!k)return false;const n=old.get(k)||0;if(n){old.set(k,n-1);return false;}return true;});
  }
  async function printed(p,{glossary,highlight,before,size}){
    const pre=el('pre',{class:'rs-product-text','data-product-id':p.id});if(size)pre.style.fontSize=size+'px';
    if(!highlight||!before){pre.append(...(glossary?await marked(p.text):[p.text]));return pre;}
    const flags=changedLines(p.text,before),lines=p.text.split('\n');pre.append(el('strong',{},'-- Discussion containing changed information from previous version are highlighted. --\n'));
    for(let i=0;i<lines.length;){const on=flags[i];let j=i;while(j<lines.length&&(flags[j]===on||(on&&!lines[j].trim()&&flags[j+1])))j++;const t=lines.slice(i,j).join('\n')+'\n',part=glossary?await marked(t):[t];pre.append(...(on?[el('span',{class:'rs-changed'},'-- Changed Discussion --\n',...part,'-- End Changed Discussion --\n')]:part));i=j;}
    return pre;
  }

  // ---- a product, as product.php has it ----
  async function product(ui,page,{id,office_id,type,station},q){
    document.body.classList.remove('rs-narrow');
    const p=id?await productOf(ui,id).catch(e=>{if(e.code==='not_found')return null;throw e;}):await latestProduct(ui,{office_id,type,...(station?{station}:{})}),o=officeOf(ui,p?p.office_id:office_id);
    if(!p){page.replaceChildren(el('h1',{class:'rs-prodtitle'},o?'Text Products: '+o.name:'No such product'),el('p',{},o?'No product of this type is available for '+o.name+'.':'This text product is not on this site.'),el('p',{},pageLink('Product List','/products')));loaded(page);return;}
    const glossary=q.get('glossary')!=='0',format=q.get('format'),highlight=q.get('highlight')==='on',at=p.versions.findIndex(v=>v.id===p.id),older=p.versions[at+1],to=(id,patch={})=>'/products/'+id+query({glossary:glossary?null:'0',highlight:highlight?'on':null,...patch});
    if(format==='txt'){page.replaceChildren(el('pre',{class:'rs-textonly','data-product-id':p.id},p.text),el('p',{class:'rs-noprint'},pageLink('The page with its versions and the glossary',to(p.id))));loaded(page);return;}
    const print_=el('button',{type:'button',class:'rs-linkbutton'},'Print');print_.addEventListener('click',()=>print());
    const row=[pageLink('Home','/'),at===0?el('b',{},'Current Version'):pageLink('Current Version',to(p.versions[0].id)),older?pageLink('Previous Version',to(older.id)):el('span',{class:'rs-muted'},'Previous Version'),pageLink('Text Only',to(p.id,{format:'txt'})),print_,pageLink('Product List','/products'),pageLink('Glossary '+(glossary?'Off':'On'),to(p.id,{glossary:glossary?'0':null}))];
    const before=highlight&&older?(await productOf(ui,older.id)).text:null;
    page.replaceChildren(el('header',{class:'rs-prodhead'},el('h1',{class:'rs-prodtitle'},productLabel(p)),el('p',{},'Issued by '+(o?'NWS '+o.name:p.issuer)),el('p',{class:'rs-prodbar'},row.flatMap((x,i)=>[i?' |  ':'',x])),el('p',{class:'rs-versions'},'Versions: ',p.versions.flatMap((v,i)=>[i?' ':'',v.id===p.id?el('b',{'aria-current':'true'},String(i+1)):pageLink(String(i+1),to(v.id),{title:said(v.issued_at,zoneOfProduct(ui,p))})]))),
      p.type==='AFD'&&older?el('p',{class:'rs-highlight'},pageLink(highlight?'-- Remove Highlighting --':'-- Highlight Changed Discussion --',to(p.id,{highlight:highlight?null:'on'}))):'',p.note?el('p',{class:'rs-muted'},'Shown in part: '+p.note):'',el('div',{class:'rs-prodbox'},await printed(p,{glossary,highlight,before})));
    loaded(page);
  }

  // ---- the viewer of text products: weather.gov/wrh/TextProduct?product=AFDMTR ----
  async function viewer(ui,page,q){
    const wanted=(q.get('product')||'').toUpperCase().split(',').map(x=>x.trim()).filter(Boolean),all=await productList(ui,{}),offices=aux(ui).offices||[],size=Math.min(40,Math.max(8,Number(q.get('font'))||16)),on=/^(on|1|true)$/.test(q.get('glossary')||'');
    const codeOf=p=>p.type.slice(0,3)+(p.station||p.office_id||p.type.slice(3)||''),find=code=>{const c=code.length>6?code.slice(-6):code,type=c.slice(0,3),rest=c.slice(3);return all.filter(p=>p.is_latest!==false&&p.type.slice(0,3)===type&&(p.station===rest||(p.office_id===rest&&!p.station)||(!p.office_id&&p.type===c)))[0]||(rest&&officeOf(ui,rest)?all.find(p=>p.type.slice(0,3)===type&&p.office_id===rest):null);};
    const link=patch=>'/wrh/TextProduct'+query({product:q.get('product'),glossary:q.get('glossary'),font:q.get('font'),version:q.get('version'),...patch}),body=el('div',{class:'rs-tpbody'}),press=(label,act,cls)=>{const b=el('button',{type:'button',...(cls?{class:cls}:{})},label);b.addEventListener('click',act);return b;};
    // The list of every product held, then of the places it is issued for.
    const everything=()=>{const kinds=new Map();for(const p of all)if(!kinds.has(p.type.slice(0,3)))kinds.set(p.type.slice(0,3),p.name);const box=el('div',{class:'rs-tplist'},el('h2',{},'Click on a product'),el('ul',{},[...kinds].sort((a,b)=>a[1]<b[1]?-1:1).map(([t,n])=>el('li',{},press(n+' ('+t+')',()=>{const of=all.filter(p=>p.type.slice(0,3)===t);box.replaceChildren(el('h2',{},n+': click on a location'),el('ul',{},of.map(p=>el('li',{},pageLink((p.station||officeOf(ui,p.office_id)?.name||p.title)+' ('+codeOf(p)+')','/wrh/TextProduct?product='+codeOf(p))))),press('All products',()=>body.replaceChildren(everything()),'rs-linkbutton'));},'rs-linkbutton')))));return box;};
    const dictionary=()=>{const show=el('div',{}),box=el('div',{class:'rs-tplist'},el('h2',{},'Dictionary'),el('p',{class:'rs-letters'},[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c=>press(c,async()=>show.replaceChildren(el('dl',{class:'rs-glossary'},(await infoFile('glossary-'+c.toLowerCase())).flatMap(([t,d])=>[el('dt',{},t),el('dd',{},meaning(d))])))),'rs-linkbutton')),show);return box;};
    const about=async()=>{const tabs=await infoFile('textproduct'),panels=tabs.map(([n,t])=>el('div',{role:'tabpanel','aria-label':n,hidden:''},siteTree(ui,t))),node=el('dialog',{class:'rs-dialog rs-ts-dialog','aria-label':'About this page'}),shut=el('button',{type:'button',class:'rs-ts-close','aria-label':'Close'},'✕'),row=el('div',{class:'rs-ts-tabs',role:'tablist'},tabs.map(([n],i)=>press(n,()=>show(i)))),show=i=>panels.forEach((p,k)=>{p.hidden=k!==i;row.children[k].setAttribute('aria-selected',String(k===i));});
      for(const b of row.children)b.setAttribute('role','tab');shut.addEventListener('click',()=>node.close());node.addEventListener('close',()=>node.remove());node.append(el('h2',{},'About this page',shut),row,...panels);show(0);document.body.append(node);node.showModal();};
    const letter=(px,label)=>{const b=press('A',()=>openPage(ui,link({font:px})).catch(ui.error));b.style.fontSize=px+'px';b.setAttribute('aria-label',label);return b;};
    const bar=el('div',{class:'rs-tpbar'},press('Show All Products',()=>body.replaceChildren(everything())),press('Browse Dictionary',()=>body.replaceChildren(dictionary())),pageLink('Turn Dictionary '+(on?'Off':'On'),link({glossary:on?null:'on'})),el('span',{},el('strong',{},'Font: '),letter(Math.max(8,size-2),'Decrease font size'),letter(16,'Reset font size to default'),letter(Math.min(40,size+4),'Increase font size')),press('Printer Friendly',()=>print()),press('About This Page',()=>about().catch(ui.error),'rs-tpabout'));
    const shown=[];for(const code of wanted.slice(0,12)){const p=find(code);shown.push([code,p&&await productOf(ui,p.id)]);}
    const first=shown.find(x=>x[1])?.[1],o=first&&officeOf(ui,first.office_id);
    // One product under its menu of versions; more of them under tabs.
    async function sheet(p){
      const box=el('div',{}),tz=zoneOfProduct(ui,p),zone=(q.get('parse')||'').toUpperCase().split(',').filter(z=>/^[A-Z]{2}[CZ]\d{3}$/.test(z));
      const draw=async v=>{
        const x=await productOf(ui,v.id),i=p.versions.findIndex(k=>k.id===v.id),older=p.versions[i+1],pick=el('select',{'aria-label':'Other Versions'},p.versions.map(k=>el('option',{value:k.id,...(k.id===v.id?{selected:''}:{})},said(k.issued_at,tz))));
        pick.addEventListener('change',()=>draw(p.versions.find(k=>k.id===pick.value)).catch(ui.error));const old=press('Older Version',()=>draw(older).catch(ui.error));old.disabled=!older;
        let text=x.text;if(zone.length){const parts=text.split(/^\$\$[ \t]*\n?/m),mine=parts.filter(t=>{const u=/^([A-Z]{2}[CZ]\d{3}[-0-9A-Z>\n]*)-\d{6}-/m.exec(t);return u&&zone.some(z=>covers(u[1],z));});if(mine.length)text=mine.map(t=>t.trim()).join('\n\n$$\n\n')+'\n\n$$\n';}
        const pre=await printed({...x,text},{glossary:on,size});box.replaceChildren(el('p',{class:'rs-tpversions rs-noprint'},'For other versions of this product select from this menu ',pick,' or click here: ',old,'  ',pageLink('Link to this version','/products/'+x.id)),x.note?el('p',{class:'rs-muted'},'Shown in part: '+x.note):'',pre);
      };
      await draw(p.versions[Math.min(p.versions.length-1,Math.max(0,Number(q.get('version'))||0))]||{id:p.id});return box;
    }
    if(!wanted.length)body.append(everything());
    else if(shown.length===1)body.append(shown[0][1]?await sheet(shown[0][1]):el('p',{},'No product '+shown[0][0]+' is available here.'),shown[0][1]?'':everything());
    else{const boxes=[];for(const [code,p] of shown)boxes.push(p?await sheet(p):el('p',{},'No product '+code+' is available here.'));const tabs=el('div',{class:'rs-ts-tabs',role:'tablist'},shown.map(([code],i)=>press(code,()=>show(i)))),show=i=>boxes.forEach((b,k)=>{b.hidden=k!==i;tabs.children[k].setAttribute('aria-selected',String(k===i));});for(const b of tabs.children)b.setAttribute('role','tab');show(0);body.append(tabs,...boxes);}
    page.replaceChildren(el('div',{class:'rs-officehead'},el('div',{class:'rs-intro'},el('h1',{},first?productLabel(first):'Text Products'),o?crumbs(pageLink(o.name,'/'+o.id.toLowerCase())):crumbs('Text Products')),o?el('div',{class:'rs-officearea'},el('strong',{},o.name),el('span',{},'Weather Forecast Office')):el('div',{class:'rs-officearea'},el('strong',{},'Rainshadow'),el('span',{},'National Pages'))),bar,body);
    loaded(page);
  }
  // Does a line of zone codes ("CAZ006-502>506-508") name a zone?
  function covers(ugc,zone){let state='';for(const part of ugc.replace(/\s+/g,'').split('-')){const m=/^([A-Z]{2}[CZ])?(\d{3})(?:>(\d{3}))?$/.exec(part);if(!m)continue;state=m[1]||state;const n=Number(zone.slice(3));if(state===zone.slice(0,3)&&n>=Number(m[2])&&n<=Number(m[3]||m[2]))return true;}return false;}

  // ---- the products in effect at a place, the one that was clicked first ----
  async function hazards(ui,page,place,first){
    document.body.classList.remove('rs-narrow');
    const list=(aux(ui).every||[]).filter(a=>live(a)&&a.place_ids.includes(place.id)).sort(byRank).sort((a,b)=>(b.id===first)-(a.id===first)),full=await Promise.all(list.map(a=>ui.call(TOOL.alert,{id:a.id}).then(r=>r.alert)));
    page.replaceChildren(el('h1',{class:'rs-prodtitle'},'Watches, Warnings & Advisories'),el('p',{class:'rs-wwacount'},full.length+(full.length===1?' product':' products')+' issued by NWS for: ',go(place.name+(/, ([A-Z]{2})$/.exec(place.region||'')?' '+/, ([A-Z]{2})$/.exec(place.region)[1]:''),placeHref(place.id),()=>openPlace(ui,place.id))),
      ...full.flatMap(a=>[el('h3',{class:'rs-prodname','data-alert-id':a.id},a.event),el('div',{class:'rs-prodbox'},el('pre',{class:'rs-product-text'},productText(a,a.messages.at(-1),a.timezone||place.timezone))),el('p',{class:'rs-noprint'},go('Zones, map and every message of this '+a.event,'/alerts/'+encodeURIComponent(a.id),()=>showAlert(ui,a.id),{'data-alert-link':a.id}))]),
      full.length?'':el('p',{},'No watch, warning or advisory is in effect here.'),el('p',{class:'rs-noprint'},go('Back to the forecast','/places/'+encodeURIComponent(place.id),()=>openPlace(ui,place.id))));
    loaded(page);
  }

  // ---- the glossary ----
  async function glossary(ui,page,q){
    const input=el('input',{type:'text','aria-label':'Search the glossary',maxlength:'60',value:q.get('word')||''}),form=el('form',{class:'rs-glossfind',role:'search'},input,el('button',{type:'submit'},'Search')),letter=(q.get('letter')||'').toLowerCase(),word=(q.get('word')||'').trim();
    form.addEventListener('submit',e=>{e.preventDefault();if(input.value.trim())openPage(ui,'/about/glossary'+query({word:input.value.trim()})).catch(ui.error);});
    const list=rows=>el('dl',{class:'rs-glossary'},rows.flatMap(([t,d])=>[el('dt',{},t),el('dd',{},meaning(d))])),search=[el('p',{},'Search:'),form,el('p',{},'Browse by letter:'),el('p',{class:'rs-letters'},['#',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c=>pageLink(c,'/about/glossary?letter='+(c==='#'?'number':c.toLowerCase()),(c==='#'?'number':c.toLowerCase())===letter?{'aria-current':'true'}:{})))];
    let found=null;
    if(/^([a-z]|number)$/.test(letter))found=[el('p',{},'Here are the results for the letter ',el('b',{},letter)),list(await infoFile('glossary-'+letter).catch(()=>[]))];
    else if(word){const low=word.toLowerCase(),names=(await infoFile('glossary-words')).filter(w=>w.toLowerCase().includes(low)),letters=[...new Set(names.map(w=>w[0].toLowerCase()))],rows=(await Promise.all(letters.map(c=>infoFile('glossary-'+(/[a-z]/.test(c)?c:'number')).catch(()=>[])))).flat().filter(([t])=>t.toLowerCase().includes(low)).sort((a,b)=>(b[0].toLowerCase()===low)-(a[0].toLowerCase()===low));
      found=[el('p',{},'Here are the results for the word ',el('b',{},word)),rows.length?list(rows):el('p',{},'No word of the glossary contains it.')];}
    page.replaceChildren(...(found||[el('h2',{},'National Weather Service Glossary'),el('p',{},'This glossary contains information on more than 2000 terms, phrases and abbreviations used by the NWS. Many of these terms and abbreviations are used by NWS forecasters to communicate between each other and have been in use for many years and before many NWS products were directly available to the public. It is the purpose of this glossary to aid the general public in better understanding NWS products.'),el('p',{},'You can either type in the word you are looking for in the box below or browse by letter.')]),...search);
    loaded(page);
  }
  // ---- the products by identifier, and the offices that issue one (product_types.php and product_sites.php) ----
  const away=(label,to)=>pageLink(label,'/not-available/site?address='+encodeURIComponent(to)),none=text=>el('small',{class:'rs-why'},' Not available here: '+text);
  async function types(ui,page,q){
    const info=await infoFile('products'),held=new Set((await productList(ui,{})).map(p=>p.type.slice(0,3)).concat('ZFP')),by=q.get('sortby')==='description'?1:0,down=q.get('order')==='DESC'?-1:1,rows=[...info.types].sort((a,b)=>a[by]===b[by]?0:a[by]<b[by]?-down:down);
    const head=(label,key,i)=>el('th',{scope:'col','aria-sort':by===i?(down===1?'ascending':'descending'):'none'},pageLink(label,'/products'+query({sortby:key,order:by===i&&down===1?'DESC':'ASC'})));
    page.replaceChildren(el('h1',{class:'rs-listtitle'},'Weather Forecast Office Product Listing'),el('p',{},'Click on the product identifier or description to view products:'),el('table',{class:'rs-producttypes'},el('thead',{},el('tr',{},head('Product Identifier','id',0),head('Product Description','description',1))),
      el('tbody',{},rows.map(([id,name])=>{const here=held.has(id),link=label=>here?pageLink(label,'/products?type='+id):away(label,'forecast.weather.gov/product_sites.php?product='+id);return el('tr',{'data-type':id},el('td',{},link(id)),el('td',{},link(name),here?null:none('none is held')));}))));
    loaded(page);
  }
  async function sites(ui,page,type){
    const info=await infoFile('products'),kind=type.slice(0,3),name=(info.types.find(t=>t[0]===kind)||[])[1]||type,all=type==='ZFP'?(await Promise.all((aux(ui).offices||[]).map(o=>zoneForecasts(ui,o)))).flat():(await productList(ui,{})).filter(p=>p.type===type||p.type.slice(0,3)===type),named=new Map(info.offices),newest=new Map();
    // Who issues it: a station for the reports of one, an office, or a center by the rest of the identifier.
    const whose=p=>{const code=p.station||(p.type.length>3?p.type.slice(3):p.office_id||/^\d+-[A-Z]([A-Z]{3})-/.exec(p.id)?.[1]||''),office=p.station?null:(aux(ui).offices||[]).find(o=>o.id===code)?.name||named.get(code);return [code,office||p.title];};
    for(const p of all){const [code,label]=whose(p),key=type==='ZFP'?p.id:code,was=newest.get(key);if(!was||Date.parse(p.issued_at)>Date.parse(was.p.issued_at))newest.set(key,{p,label:code+' - '+label});}
    const rows=[...newest.values()].map(({p,label})=>[label,el('tr',{'data-product-id':p.id},el('td',{},pageLink(label,productHref(p))))]);
    if(kind==='AFD')for(const [code,label] of info.offices)if(!newest.has(code))rows.push([code+' - '+label,el('tr',{},el('td',{},away(code+' - '+label,'forecast.weather.gov/product.php?product=AFD&issuedby='+code),none('not one of the offices of this site')))]);
    page.replaceChildren(el('h1',{class:'rs-listtitle'},name),el('p',{},'Click on the specific site below to view the '+name+' product(s):'),rows.length?el('table',{class:'rs-producttypes'},el('thead',{},el('tr',{},el('th',{scope:'col'},'Weather Forecast Office Identifier'))),el('tbody',{},rows.sort((a,b)=>a[0]<b[0]?-1:1).map(r=>r[1]))):el('p',{class:'rs-why'},'Not available here: none of this kind is held at this time.'),
      kind==='AFD'?null:el('p',{class:'rs-muted'},'Listed is who issued the products held here; the weather service’s page lists every office that issues one.'),el('p',{},pageLink('Product List','/products')));
    loaded(page);
  }
  return {product,viewer,hazards,glossary,printed,marked,types,sites};
};
