'use strict';
// Synthetic descriptions, ratings, reviews and questions, only for the invented brands.
const rngOf=key=>require('./build.cjs').rng(key);
const NAMES=['Tessa W.','Omar K.','Lena P.','Curtis B.','Yuki S.','Gail R.','Hector M.','Bianca D.','Neil F.','Rosalind T.','Dmitri V.','Aisha N.','Paul G.','Corinne L.','Wendell H.','Ines C.'];
const GOOD=[['Does the job','Used it over a weekend and had no trouble. {spec} is as listed.'],['Would buy again','This is my second one. The first has held up for more than a year.'],['Matches the description','I checked the {label} before buying and it is right: {value}.'],['Good value','Cheaper than what my contractor quoted, and it looks the same once it is in place.'],['Easy to work with','Took less time than I planned. Read the instructions first, though.']];
const MID=[['Fine, with one gripe','Works well, but the packaging was torn when I picked it up.'],['Check your measurements','Good quality. I ordered the wrong one the first time, so compare the {label} ({value}).'],['OK for the price','Not the sturdiest I have owned, but fine for occasional use.']];
const LOW=[['Not for me','Mine had a flaw out of the box. The store took it back without fuss.'],['Expected more','It works, but I would spend a little more next time.']];
const pick=(r,a)=>a[Math.floor(r()*a.length)];
const date=(r)=>new Date(Date.UTC(2025,1,1)+Math.floor(r()*640)*86400000).toISOString().slice(0,10);
function text(sku,name,f,specs){
  const r=rngOf('text '+sku),entries=Object.entries(specs),rating=Math.round((3.7+r()*1.2)*10)/10,review_count=8+Math.floor(r()*r()*2400);
  const fill=s=>{const [label,value]=pick(r,entries);return s.replace(/\{spec\}/g,label+' '+value).replace(/\{label\}/g,label.toLowerCase()).replace(/\{value\}/g,value);};
  const used=new Set(),reviews=[];
  for(const [set,stars] of [[GOOD,5],[GOOD,4],[r()>.5?MID:GOOD,r()>.5?3:4],...(r()>.7?[[LOW,2]]:[])]){const t=pick(r,set);if(used.has(t[0]))continue;used.add(t[0]);reviews.push({author:pick(r,NAMES),rating:stars,date:date(r),title:t[0],text:fill(t[1])});}
  const [label,value]=pick(r,entries);
  return {description:`${name}. ${entries.slice(0,3).map(([k,v])=>`${k}: ${v}`).join('. ')}.`,rating,review_count,reviews:reviews.sort((a,b)=>a.date<b.date?1:-1),
    questions:[{question:`What is the ${label.toLowerCase()}?`,answer:`${value}. It is also listed under Specifications.`,date:date(r)}]};
}
module.exports={text};
