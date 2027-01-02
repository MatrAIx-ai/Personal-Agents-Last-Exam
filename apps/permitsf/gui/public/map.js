import {el} from '/shared/client.js';
export async function renderMap(node,address,load,active){
 if(!address){node.replaceChildren(el('p',{class:'notice'},'The source has no address for this record.'));return;}
 try{
  const {center:p,streets:roads}=await load();
  const wide=Boolean(node.closest('.location-map-region'));
  let land=null;
  if(wide){
   try {const response=await fetch('/maps/sf-bay-land-plus-city.json'); if(response.ok)land=await response.json();}catch{/* Original exact streets renderer remains usable. */}
  }
  if(!active())return;
  if(!p){node.replaceChildren(el('p',{class:'notice'},'No exact public coordinate match for this address.'));return;}
  const canvas=el('canvas',{width:wide?1348:1100,height:wide?300:360,role:'img','aria-label':'Map centered at '+address, 'data-map':'datasf','data-shoreline':land?'datasf-naturalearth':null});
  const g=canvas.getContext('2d'),zooms=wide&&land?[.235,.18,.14,.055,.019]:[.027,.018,.011,.007,.0045];
  let zoom=2;
  const plus=el('button',{type:'button',class:'button','aria-label':'Zoom in'},'+'),minus=el('button',{type:'button',class:'button','aria-label':'Zoom out'},'−');
  const place=el('span',{class:'muted'},address);
  function draw(){
   const w=canvas.width,h=canvas.height,z=zooms[zoom],sx=w/(2*z),sy=sx/Math.cos(p[1]*Math.PI/180);
   const point=([lon,lat])=>[(lon-p[0])*sx+w/2,(p[1]-lat)*sy+h/2];
   g.fillStyle=land?'#a8def3':'#edf1ee';g.fillRect(0,0,w,h);
   if(land){
    const drawPolys=polys=>{
     g.fillStyle='#e9ebe2';
     for(const rings of polys){g.beginPath();for(const ring of rings){ring.forEach((q,i)=>{const xy=point(q);i?g.lineTo(...xy):g.moveTo(...xy);});g.closePath();}g.fill('evenodd');}
    };
    drawPolys(land.polygons);
    const [l,b,r,t]=land.city_clear_bbox,a=point([l,t]),c=point([r,b]);g.fillStyle='#a8def3';g.fillRect(a[0],a[1],c[0]-a[0],c[1]-a[1]);
    drawPolys(land.city_polygons);
   }
   const selected=roads.filter(r=>(!wide||!land||z<=.055||['1','2','3'].includes(r.class))&&r.lines.some(line=>line.some(([lon,lat])=>Math.abs(lon-p[0])<z*1.5&&Math.abs(lat-p[1])<z)));
   for(const main of [false,true]){
    g.lineCap='round';g.lineJoin='round';g.strokeStyle=main?'#c2c9cc':'white';g.lineWidth=wide&&land&&z>.055?(main?1.5:.6):main?3.0:1.7;
    for(const r of selected){if((r.class==='1'||r.class==='2')!==main)continue;
      g.beginPath();for(const line of r.lines)line.forEach((latlon,i)=>{const q=point(latlon);i?g.lineTo(...q):g.moveTo(...q);});g.stroke();
    }
   }
   const placed=[];
   g.font='500 11px sans-serif';g.textAlign='center';
   for(const r of selected.filter(s=>['1','2','3'].includes(s.class))){
    if(placed.length>=13)break;
    const line=r.lines[0],f=line[Math.floor(line.length/2)],xy=point(f),[x,y]=xy;
    if(x<55||x>w-55||y<28||y>h-26||Math.abs(x-w/2)<72&&Math.abs(y-h/2)<55||placed.some(p=>p.name===r.name||Math.abs(p.x-x)<92&&Math.abs(p.y-y)<25))continue;
    g.lineWidth=3;g.strokeStyle='white';g.strokeText(r.name,x,y);g.fillStyle='#4b5c68';g.fillText(r.name,x,y);placed.push({x,y,name:r.name});
   }
   g.fillStyle='#074e8f';g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.arc(w/2,h/2,11,0,2*Math.PI);g.fill();g.stroke();
   g.font='600 15px sans-serif';const label=address,tw=g.measureText(label).width+17;g.fillStyle='white';g.fillRect(w/2-tw/2,h/2+17,tw,25);g.fillStyle='#173453';g.textAlign='center';g.fillText(label,w/2,h/2+35);
   minus.disabled=zoom===0;plus.disabled=zoom===zooms.length-1;
   canvas.dataset.zoom=String(zoom);
  }
  plus.addEventListener('click',()=>{if(zoom<zooms.length-1){zoom++;draw();}});minus.addEventListener('click',()=>{if(zoom>0){zoom--;draw();}});
  node.replaceChildren(el('div',{class:'mapframe'},canvas,el('div',{class:'map-controls'},plus,minus),el('div',{class:'map-credit'},'DataSF streets and address coordinates · PDDL'+(land?' · DataSF shoreline · PDDL / Natural Earth · public domain':''))),place);draw();
 }catch(e){if(active())node.replaceChildren(el('p',{class:'notice warning'},e.message));}
}
