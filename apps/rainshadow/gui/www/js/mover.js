// A map to drag and enlarge inside its box, for the radar, air quality and graphical forecast pages: a pointer or two fingers,
// the wheel, a double click and the keys move it, unless on() says that they are switched off. A place on the picture is given in parts of its width and height, 0 to 1.
export default function mover(box,layer,{ratio,x=.5,y=.5,z=1,most=24,cover=false,on=()=>true,arrows=true,changed=()=>{},settled=()=>{}}){
  const home={x,y,z},c={x,y,z},clamp=(v,a,b)=>Math.min(b,Math.max(a,v));let wait=0;
  const size=()=>{const W=box.clientWidth||900,H=box.clientHeight||600,w=(cover?Math.max(W,H/ratio):Math.min(W,H/ratio))*c.z;return {W,H,w,h:w*ratio};};
  const draw=()=>{
    const s=size(),mx=s.w<=s.W?.5:s.W/2/s.w,my=s.h<=s.H?.5:s.H/2/s.h;c.x=clamp(c.x,mx,1-mx);c.y=clamp(c.y,my,1-my);
    const left=s.W/2-c.x*s.w,top=s.H/2-c.y*s.h;Object.assign(layer.style,{width:s.w+'px',height:s.h+'px',left:left+'px',top:top+'px'});
    changed({...s,...c,at:(u,v)=>[left+u*s.w,top+v*s.h]});
  };
  const later=()=>{clearTimeout(wait);wait=setTimeout(()=>{if(box.isConnected)settled({...c});},300);};
  const zoom=(k,px,py)=>{const s=size(),z=clamp(c.z*k,1,most),f=z/c.z,dx=(px??s.W/2)-s.W/2,dy=(py??s.H/2)-s.H/2;c.x+=dx/s.w*(1-1/f);c.y+=dy/s.h*(1-1/f);c.z=z;draw();later();};
  const move=(dx,dy)=>{const s=size();c.x-=dx/s.w;c.y-=dy/s.h;draw();later();};
  const to=(nx,ny,nz=c.z)=>{Object.assign(c,{x:nx,y:ny,z:clamp(nz,1,most)});draw();later();},own=e=>e.target.closest('a,button,input,select,label,aside,summary');
  const held=new Map();let apart=0;
  box.addEventListener('pointerdown',e=>{if(own(e)||!on())return;box.setPointerCapture(e.pointerId);held.set(e.pointerId,[e.clientX,e.clientY]);apart=0;});
  box.addEventListener('pointermove',e=>{const was=held.get(e.pointerId);if(!was)return;if(held.size===1)move(e.clientX-was[0],e.clientY-was[1]);held.set(e.pointerId,[e.clientX,e.clientY]);if(held.size===2){const [a,b]=[...held.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),r=box.getBoundingClientRect();if(apart)zoom(d/apart,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top);apart=d;}});
  for(const n of ['pointerup','pointercancel'])box.addEventListener(n,e=>{held.delete(e.pointerId);apart=0;});
  box.addEventListener('wheel',e=>{if(e.target.closest('aside')||!on())return;e.preventDefault();const r=box.getBoundingClientRect();zoom(e.deltaY<0?1.25:.8,e.clientX-r.left,e.clientY-r.top);},{passive:false});
  box.addEventListener('dblclick',e=>{if(own(e)||!on())return;const r=box.getBoundingClientRect();zoom(2,e.clientX-r.left,e.clientY-r.top);});
  box.addEventListener('keydown',e=>{if(e.target!==box||!on())return;const by={ArrowLeft:[80,0],ArrowRight:[-80,0],ArrowUp:[0,80],ArrowDown:[0,-80]}[e.key];if(by&&arrows){e.preventDefault();move(...by);}else if(e.key==='+'||e.key==='=')zoom(1.5);else if(e.key==='-')zoom(1/1.5);});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(box.isConnected)draw();}).observe(box);
  requestAnimationFrame(draw);
  return {zoom,move,to,draw,view:c,home:()=>to(home.x,home.y,home.z)};
}
