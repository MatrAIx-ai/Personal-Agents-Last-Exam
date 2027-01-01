// What the air quality viewer and the viewer of the forecast database share: the projection of their maps, a value read back
// from the color of a picture, the towns' names on a map that moves, and where a point lies seen from the nearest town.
// Both maps are Lambert conformal, true at 25 degrees north along 95 degrees west (dev/pictures.cjs draws them so).
const RAD=Math.PI/180,R=6371200,N=Math.sin(25*RAD),F=Math.cos(25*RAD)*Math.tan(Math.PI/4+12.5*RAD)**N/N;
const plane=(lat,lon)=>{const rho=R*F/Math.tan(Math.PI/4+lat*RAD/2)**N,t=N*(lon+95)*RAD;return [rho*Math.sin(t),-rho*Math.cos(t)];};
export const GRID={air:{dx:5079,la1:12.19,lo1:-133.459,i0:290,j0:130,ni:1040,nj:645},ndfd:{dx:2539.703,la1:20.191999,lo1:-121.554001,i0:-.5,j0:-.5,ni:2145,nj:1377}};
// From latitude and longitude to parts of the map's width and height, 0 to 1 from its upper left corner, and back.
export function lambert({dx,la1,lo1,i0,j0,ni,nj}){
  const [x0,y0]=plane(la1,lo1);
  return {to:(lat,lon)=>{const [x,y]=plane(lat,lon);return [((x-x0)/dx-i0)/ni,1-((y-y0)/dx-j0)/nj];},
    from:(u,v)=>{const x=x0+(i0+u*ni)*dx,y=y0+(j0+(1-v)*nj)*dx,rho=Math.hypot(x,y),t=Math.atan2(x,-y);return [(2*Math.atan((R*F/rho)**(1/N))-Math.PI/2)/RAD,t/RAD/N-95];}};
}
// The color of a picture at a part of its width and height, or null where it has none.
export function reader(img){
  let g=null;const c=document.createElement('canvas');
  const open=()=>{if(g||!img.complete||!img.naturalWidth)return;c.width=img.naturalWidth;c.height=img.naturalHeight;g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);};
  return (u,v)=>{open();if(!g||u<0||v<0||u>=1||v>=1)return null;const p=g.getImageData(Math.floor(u*c.width),Math.floor(v*c.height),1,1).data;return p[3]<128?null:[p[0],p[1],p[2]];};
}
const apart=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
export const nearestColor=(rgb,list)=>list.reduce((best,x,i)=>{const d=apart(rgb,x);return best&&best[1]<=d?best:[i,d];},null)?.[0];
export const milesTo=(a,b)=>{const p=(b[0]-a[0])*RAD,q=(b[1]-a[1])*RAD,h=Math.sin(p/2)**2+Math.cos(a[0]*RAD)*Math.cos(b[0]*RAD)*Math.sin(q/2)**2;return 3958.8*2*Math.asin(Math.sqrt(h));};
const POINTS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
// "16 miles SW of Grand Rapids, MI": towns are [name, latitude, longitude, state].
export function townNear(towns,lat,lon){
  const [town,miles]=towns.reduce((best,t)=>{const d=milesTo([lat,lon],[t[1],t[2]]);return best&&best[1]<=d?best:[t,d];},null),name=town[0]+', '+town[3];
  if(miles<3)return name;
  const y=Math.sin((lon-town[2])*RAD)*Math.cos(lat*RAD),x=Math.cos(town[1]*RAD)*Math.sin(lat*RAD)-Math.sin(town[1]*RAD)*Math.cos(lat*RAD)*Math.cos((lon-town[2])*RAD);
  return Math.round(miles)+' miles '+POINTS[Math.round(((Math.atan2(y,x)/RAD+360)%360)/22.5)%16]+' of '+name;
}
export const degrees=(lat,lon,n=2)=>Math.abs(lat).toFixed(n)+(lat<0?' S':' N')+', '+Math.abs(lon).toFixed(n)+(lon<0?' W':' E');
// Words at points of a map that moves: the first of the list wins where two would touch. Each is [latitude, longitude, node].
export function labels(box,map,list,{wide=34,high=14,most=Infinity}={}){
  const spots=list.map(([lat,lon,node])=>[...map.to(lat,lon),node]);let shown=new Set();
  return at=>{
    const W=box.clientWidth,H=box.clientHeight,taken=new Map(),now=new Set();
    for(const [u,v,node] of spots){
      if(now.size>=most)break;
      const [x,y]=at(u,v);if(x<4||y<4||x>W-4||y>H-4)continue;
      const a=Math.round(x/wide),b=Math.round(y/high);let free=true;
      for(let i=a-1;i<=a+1&&free;i++)for(let j=b-1;j<=b+1&&free;j++){const t=taken.get(i+','+j);if(t&&Math.abs(t[0]-x)<wide&&Math.abs(t[1]-y)<high)free=false;}
      if(!free)continue;
      taken.set(a+','+b,[x,y]);now.add(node);if(!shown.has(node))box.append(node);node.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';
    }
    for(const node of shown)if(!now.has(node))node.remove();shown=now;
  };
}
