'use strict';
// Draws the GUI pictures: one per menu package and one page banner. They are
// original illustrations generated from this script with a fixed seed; no
// photograph or third-party artwork is used. Output: gui/public/img/*.jpg.
//   node apps/tableplan/scripts/build-pictures.cjs
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const out=path.resolve(__dirname,'../gui/public/img');
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
let R=rng(1);
const f=n=>Number(n.toFixed(1)),pick=list=>list[Math.floor(R()*list.length)],between=(a,b)=>a+R()*(b-a);
const at=(x,y,rot,s,body)=>`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})">${body}</g>`;
// Food pieces, drawn around the origin at roughly 24 px across.
const piece={
 rice:()=>`<ellipse rx="5" ry="2" fill="${pick(['#f7f2e6','#fbf8ef','#efe8d6'])}" stroke="#ddd3bd" stroke-width=".5"/>`,
 leaf:()=>`<path d="M0-13C9-8 9 8 0 13C-9 8-9-8 0-13Z" fill="${pick(['#4f8a3c','#69a44a','#3f7434','#86b75a'])}"/><path d="M0-11V11" stroke="#2f5c28" stroke-width="1" opacity=".55"/>`,
 kale:()=>`<path d="M0-12C5-13 7-8 11-7C9-3 13 1 9 5C9 9 4 9 2 12C-2 9-7 12-8 7C-13 5-9 0-12-4C-8-6-8-12 0-12Z" fill="${pick(['#2f6b3a','#3d7d45','#27592f'])}"/>`,
 tomato:()=>`<circle r="10" fill="#d9412f"/><circle r="6.5" fill="#ef6a4c"/><circle cx="-3" cy="-3" r="2.2" fill="#fff" opacity=".45"/>`,
 cucumber:()=>`<circle r="11" fill="#d7e8b0" stroke="#5c8f3a" stroke-width="2.5"/><circle r="4.5" fill="#c4dc97"/>`,
 carrot:()=>`<path d="M-11 3C-5-6 5 6 11-3" fill="none" stroke="${pick(['#ee8a2a','#f29d3d'])}" stroke-width="4" stroke-linecap="round"/>`,
 chickpea:()=>`<circle r="6" fill="${pick(['#e2bf82','#d9b070','#ecd09a'])}"/><circle cx="-2" cy="-2" r="1.6" fill="#fff" opacity=".4"/>`,
 squash:()=>`<rect x="-8" y="-8" width="16" height="16" rx="3.5" fill="${pick(['#e98f2c','#f0a23c','#dd7d22'])}"/><rect x="-8" y="-8" width="16" height="5" rx="2.5" fill="#fff" opacity=".18"/>`,
 olive:()=>`<ellipse rx="7" ry="5.5" fill="${pick(['#3b2a3f','#2f3a26','#4a3350'])}"/><circle cx="2" r="1.8" fill="#8a2f2a"/>`,
 pita:()=>`<path d="M-13 9L0-13L13 9Q0 13-13 9Z" fill="#e7c88f" stroke="#c9a56a" stroke-width="1"/><circle cx="-2" cy="2" r="1.6" fill="#c2975a"/><circle cx="4" cy="5" r="1.2" fill="#c2975a"/>`,
 pasta:()=>`<path d="M-8 4C-8-8 8-8 8 4" fill="none" stroke="${pick(['#f3c44f','#f7d167','#ecb63c'])}" stroke-width="5.5" stroke-linecap="round"/>`,
 potato:()=>`<path d="M-11 5Q0-12 11 5Q0 10-11 5Z" fill="${pick(['#e3b04b','#d99e37','#ecc063'])}" stroke="#b9822a" stroke-width="1"/>`,
 pea:()=>`<circle r="4.5" fill="${pick(['#7fb24a','#8fc257','#6ea23f'])}"/>`,
 tofu:()=>`<rect x="-8" y="-8" width="16" height="16" rx="2.5" fill="#f4ecd6" stroke="#c99a52" stroke-width="2"/>`,
 edamame:()=>`<ellipse rx="6.5" ry="4" fill="${pick(['#9bcb5a','#88bd4b'])}"/>`,
 cabbage:()=>`<path d="M-11-3C-4 6 4-6 11 3" fill="none" stroke="${pick(['#8e3f8f','#a24fa3','#73307a'])}" stroke-width="3.5" stroke-linecap="round"/>`,
 avocado:()=>`<path d="M-12 4Q0-13 12 4Q0-2-12 4Z" fill="#cfe08a" stroke="#4d7a2c" stroke-width="2"/>`,
 radish:()=>`<circle r="8" fill="#fbf3f3" stroke="#d9457a" stroke-width="2.5"/>`,
 onion:()=>`<path d="M-9 0A9 9 0 0 1 9 0" fill="none" stroke="${pick(['#d8468d','#e56aa6'])}" stroke-width="3" stroke-linecap="round"/>`,
 herb:()=>`<circle r="2" fill="${pick(['#3f7a2f','#5a9a3d'])}"/>`,
 sesame:()=>`<ellipse rx="2.4" ry="1.3" fill="#f3e2b8"/>`,
 pepper:()=>`<path d="M-10-4Q0 8 10-4" fill="none" stroke="${pick(['#d63a2c','#e8b02d'])}" stroke-width="5" stroke-linecap="round"/>`,
 beef:()=>`<path d="M-12-4Q-4-10 6-7Q13-3 11 5Q2 10-8 7Q-14 3-12-4Z" fill="${pick(['#8a3b34','#9c4a3f'])}"/><path d="M-6-1Q2-4 7 1" fill="none" stroke="#c98478" stroke-width="2"/>`,
 lemon:()=>`<path d="M-11 5A11 11 0 0 1 11 5Z" fill="#f6dd5b" stroke="#e0b92e" stroke-width="2"/>`,
 bread:()=>`<ellipse rx="12" ry="8" fill="#d9a35c" stroke="#b77d3a" stroke-width="1.5"/><path d="M-5-3L-2 3M1-4L4 2" stroke="#f1d3a0" stroke-width="2" stroke-linecap="round"/>`
};
function scatter(kind,n,cx,cy,radius,scale=1){let s='';for(let i=0;i<n;i++){const a=R()*Math.PI*2,d=Math.sqrt(R())*radius;s+=at(cx+Math.cos(a)*d,cy+Math.sin(a)*d,R()*360,scale*between(.85,1.15),piece[kind]());}return s;}
// A sector of a bowl filled with one ingredient, so bowls read as arranged rather than mixed.
function sector(kind,n,cx,cy,radius,from,to,scale=1){let s='';if(to<from)to+=360;n=Math.round(n*2.8);radius*=1.22;for(let i=0;i<n;i++){const a=(from+R()*(to-from))*Math.PI/180,d=Math.sqrt(between(.03,1))*radius;s+=at(cx+Math.cos(a)*d,cy+Math.sin(a)*d,R()*360,scale*between(.85,1.15),piece[kind]());}return s;}
let clipId=0;
function bowl(cx,cy,r,{rim='#f4f1ea',inside='#fbfaf6',body=''}){const id='c'+(++clipId);return `<ellipse cx="${cx+r*.06}" cy="${cy+r*.1}" rx="${r*1.03}" ry="${r*1.03}" fill="#000" opacity=".22" filter="url(#blur)"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${rim}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#rim)"/><circle cx="${cx}" cy="${cy}" r="${f(r*.86)}" fill="${inside}"/><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${f(r*.86)}"/></clipPath><g clip-path="url(#${id})">${body}<circle cx="${cx}" cy="${cy}" r="${f(r*.86)}" fill="url(#shade)"/></g>`;}
const hummus=(cx,cy,r)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ead8aa"/><path d="M${cx-r*.6} ${cy}a${r*.6} ${r*.6} 0 1 1 ${r*.6} ${r*.6}a${r*.38} ${r*.38} 0 1 1-${r*.38}-${r*.38}" fill="none" stroke="#f6ecc9" stroke-width="${f(r*.13)}" stroke-linecap="round"/><ellipse cx="${cx+r*.15}" cy="${cy+r*.1}" rx="${r*.24}" ry="${r*.18}" fill="#c9a227" opacity=".8"/>`;
const sauce=(cx,cy,r,color)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/><ellipse cx="${cx-r*.3}" cy="${cy-r*.3}" rx="${r*.3}" ry="${r*.18}" fill="#fff" opacity=".25"/>`;
const frame=(w,h,table,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><filter id="blur"><feGaussianBlur stdDeviation="7"/></filter><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .5 0"/></filter><filter id="weave"><feTurbulence type="fractalNoise" baseFrequency=".02 .6" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .35 0"/></filter><radialGradient id="rim"><stop offset=".82" stop-color="#000" stop-opacity="0"/><stop offset=".9" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></radialGradient><radialGradient id="shade" cx=".4" cy=".35"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></radialGradient></defs><rect width="${w}" height="${h}" fill="${table}"/><rect width="${w}" height="${h}" filter="url(#weave)"/>${body}<rect width="${w}" height="${h}" filter="url(#grain)" opacity=".35"/></svg>`;
// Bowl fillings shared by the package pictures and the banner.
const fill={
 garden:(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#f1ead8"/>`+scatter('rice',260,x,y,r)+sector('leaf',22,x,y,r*.8,180,300,r/95)+sector('cucumber',9,x,y,r*.75,300,30,r/95)+sector('carrot',26,x,y,r*.78,40,120,r/95)+sector('radish',7,x,y,r*.7,120,180,r/95)+scatter('sesame',60,x,y,r*.8),
 harvest:(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#efe6d0"/>`+scatter('rice',200,x,y,r)+sector('squash',22,x,y,r*.8,200,330,r/95)+sector('kale',20,x,y,r*.8,330,90,r/95)+sector('chickpea',34,x,y,r*.78,90,200,r/95)+scatter('herb',40,x,y,r*.8),
 mezze:(x,y,r)=>hummus(x,y,r*.9)+scatter('chickpea',9,x,y,r*.3,r/95)+scatter('herb',26,x,y,r*.7),
 salad:(x,y,r)=>scatter('leaf',46,x,y,r*.82,r/95)+scatter('tomato',12,x,y,r*.7,r/95)+scatter('cucumber',9,x,y,r*.7,r/95)+scatter('olive',12,x,y,r*.75,r/95)+scatter('onion',14,x,y,r*.75,r/95),
 pasta:(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#f0c45a"/>`+scatter('pasta',150,x,y,r*.9,r/95)+scatter('herb',30,x,y,r*.8),
 roast:(x,y,r)=>scatter('potato',75,x,y,r*.85,r/95)+scatter('herb',40,x,y,r*.8)+scatter('lemon',2,x,y,r*.5,r/95),
 peas:(x,y,r)=>scatter('pea',150,x,y,r*.9,r/95),
 banquet:(x,y,r)=>sector('beef',14,x,y,r*.8,180,320,r/80)+sector('potato',18,x,y,r*.8,320,70,r/95)+sector('pepper',18,x,y,r*.8,70,180,r/95)+scatter('herb',50,x,y,r*.85),
 plant:(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#f1ead8"/>`+scatter('rice',170,x,y,r)+sector('tofu',14,x,y,r*.78,190,290,r/95)+sector('edamame',36,x,y,r*.78,290,20,r/95)+sector('cabbage',34,x,y,r*.8,20,110,r/95)+sector('avocado',8,x,y,r*.7,110,190,r/95)+scatter('sesame',50,x,y,r*.8),
 tomatoes:(x,y,r)=>scatter('tomato',26,x,y,r*.85,r/80)+scatter('herb',30,x,y,r*.8),
 pickles:(x,y,r)=>scatter('onion',90,x,y,r*.9,r/70),
 peppers:(x,y,r)=>scatter('pepper',60,x,y,r*.9,r/75),
 bread:(x,y,r)=>scatter('bread',12,x,y,r*.7,r/80)
};
const B=(x,y,r,kind,opts={})=>bowl(x,y,r,{...opts,body:fill[kind](x,y,r*.86)});
const pictures={
 'package-1':()=>frame(480,480,'#e8e2d5',B(205,245,170,'garden')+bowl(400,95,62,{inside:'#3b2a1e',body:sauce(400,95,54,'#5a3a22')})+scatter('sesame',30,395,380,60)+at(395,385,20,3.2,piece.lemon())),
 'package-2':()=>frame(480,480,'#7b5a3c',B(250,250,180,'harvest',{rim:'#e9e2d3'})+bowl(80,80,58,{rim:'#d9cfbb',body:sauce(80,80,50,'#b5482e')})+scatter('herb',40,410,60,50)),
 'package-3':()=>frame(480,480,'#dfe7e8',B(170,170,130,'mezze',{rim:'#3f6f8a',inside:'#f6f3ea'})+B(340,330,120,'salad')+scatter('pita',7,120,380,70,1.9)+scatter('olive',6,400,90,45,1.4)),
 'package-4':()=>frame(480,480,'#c9483a',`<path d="M0 0H480V480H0Z" fill="url(#check)"/>`+B(180,200,150,'pasta',{rim:'#fff'})+B(375,340,92,'roast',{rim:'#fff'})+B(385,95,66,'peas',{rim:'#fff'})),
 'package-5':()=>frame(480,480,'#2e3436',B(240,240,205,'banquet',{rim:'#d8d2c4',inside:'#efe9da'})+B(70,70,54,'tomatoes',{rim:'#bfb8a8'})+B(415,415,54,'pickles',{rim:'#bfb8a8'})),
 'package-6':()=>frame(480,480,'#cfd8c4',B(255,235,185,'plant',{rim:'#263b32',inside:'#f4f2ea'})+bowl(75,400,56,{rim:'#263b32',body:sauce(75,400,48,'#7a4a1f')})+scatter('edamame',16,410,420,45,1.5)),
 banner:()=>frame(1600,243,'#dfe3e6',B(110,140,190,'banquet',{rim:'#cfd6d9',inside:'#eef1f1'})+B(420,40,130,'roast',{rim:'#2b2f31',inside:'#3a3f41'})+B(520,250,110,'tomatoes',{rim:'#2b2f31',inside:'#3a3f41'})+B(760,120,165,'mezze',{rim:'#cfd6d9',inside:'#eef1f1'})+B(1030,60,120,'salad')+B(1160,235,105,'pickles',{rim:'#f1efe9'})+B(1340,90,150,'peppers',{rim:'#cfd6d9',inside:'#eef1f1'})+B(1560,210,140,'garden',{rim:'#2f5a6b'}))
};
(async()=>{
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch();
 try{const page=await browser.newPage({deviceScaleFactor:1});
  for(const [name,draw] of Object.entries(pictures)){R=rng(name.length*977+name.charCodeAt(name.length-1));clipId=0;const svg=draw().replace('</defs>','<pattern id="check" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="40" height="80" fill="#fff" opacity=".16"/><rect width="80" height="40" fill="#fff" opacity=".16"/></pattern></defs>');
   const [,w,h]=/width="(\d+)" height="(\d+)"/.exec(svg);await page.setViewportSize({width:Number(w),height:Number(h)});await page.setContent('<body style="margin:0">'+svg+'</body>');
   await page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:86,clip:{x:0,y:0,width:Number(w),height:Number(h)}});console.log(name+'.jpg');}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
