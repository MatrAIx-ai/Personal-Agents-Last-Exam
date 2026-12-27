'use strict';
// Deterministic dataset generator (seed 358).
// Real/mixed part: scripts/catalogue.cjs + scripts/categories.cjs, collected
// 2026-12-14 from public pages (see evidence/data/record-kinds.md); producers,
// places and links anonymised, stock and pictures synthetic, so products are
// `mixed`, categories `real`, share options `mixed` (published prices/sizes).
// Synthetic part: households, shares, boxes, add-on orders, credits and
// pickup sites for 2025-01-01..2026-12-31, with CSA seasonality: boxes peak
// Jun-Oct, shoulder Apr-May/Nov, winter-storage Dec-Mar. Earlier catalogue
// months are filled in from the collected records and labelled `filled` in
// evidence/data/labels.json (availability history), not observed facts.
// Usage: node scripts/generate-dataset.cjs
const fs=require('node:fs'),path=require('node:path');
const CATEGORIES=require('./categories.cjs');
const {PRODUCERS,PRODUCTS}=require('./catalogue.cjs');
const appDir=path.resolve(__dirname,'..');
let state=358;
const rnd=()=>{state=(state*1103515245+12345)%2147483648;return state/2147483648;};
const pick=a=>a[Math.floor(rnd()*a.length)];
const pad=(n,w=3)=>String(n).padStart(w,'0');
const iso=(y,m,d,h=9)=>`${y}-${pad(m,2)}-${pad(d,2)}T${pad(h,2)}:00:00-${m>=3&&m<=10?'07':'08'}:00`;
const dateOnly=(y,m,d)=>`${y}-${pad(m,2)}-${pad(d,2)}`;
const FIRST=['Maya','Jonas','Priya','Tom','Elena','Marcus','Sofia','David','Amara','Leo','Nina','Omar','Grace','Henry','Lena','Victor','Iris','Sam','Ruth','Paul','Tara','Felix','June','Alan','Mira','Noah','Clara','Ben','Ada','Hugo'];
const LAST=['Alvarez','Kim','Novak','Singh','Brown','Garcia','Meyer','Osei','Larsen','Petrov','Nguyen','Haddad','Fischer','Okafor','Lindqvist','Marsh','Iversen','Costa','Reed','Vance'];
const STREETS=['Maple','Cedar','Juniper','Willow','Birch','Alder','Hawthorn','Rowan','Juniper','Linden'];

// Picture matched by product keyword to the licensed library image terms
// (evidence/data/pictures.json); unmatched products use a farm scene.
const PICTURE_RULES=[[ /kale/,1],[/strawberr/,2],[/apple/,3],[/pear/,4],[/squash/,5],[/carrot/,6],
 [/egg/,7],[/bread|sourdough/,8],[/tomato/,11],[/broccoli/,12],[/spinach|chard|greens/,13],
 [/orange/,14],[/lemon|lime/,15],[/blueberr/,16],[/raspberr/,17],[/grape/,18],[/avocado/,19],
 [/pepper/,20],[/mushroom/,21],[/potato/,22],[/beet/,23],[/cabbage/,24],[/onion|garlic/,25],
 [/celery/,26],[/herb|basil|cilantro|parsley|dill|mint|rosemary|thyme/,27],[/cheese/,28],
 [/yogurt|milk|cream|butter/,29],[/chicken|turkey|duck/,30],[/honey/,31],[/pickle|kimchi|sauerkraut/,32],
 [/pumpkin/,33],[/sweet potato/,34],[/lettuce/,35],[/cucumber|zucchini/,36],[/corn/,37],
 [/peach|nectarine/,38],[/plum/,39],[/watermelon|melon/,40],[/banana/,41],[/citrus|grapefruit/,42],
 [/share|box/,47],[/soup|stew/,52],[/salad/,53],[/jam|preserves|jelly/,54],[/coffee|tea/,55],
 [/flower|bouquet/,56],[/beef|pork|lamb|bacon|sausage|deli/,49],[/goat/,50],[/bakery|pastry|cookie|cake|muffin/,51]];
function pictureFor(name,category,i){
  const n=name.toLowerCase();
  for(const [re,pic] of PICTURE_RULES)if(re.test(n))return 'img/pic-'+pad(pic,2)+'.jpg';
  const byCat={fruit:48,vegetables:10,'herbs-aromatics':27,'dairy-eggs':49,eggs:7,cheese:28,
    'meat-seafood':49,bakery:51,pantry:54,'prepared-foods':52,drinks:55,frozen:10};
  return 'img/pic-'+pad(byCat[category]||[9,10,43,46,47,48,60][i%7],2)+'.jpg';
}
function catalogue(){
  const categories=CATEGORIES.map(cat=>({id:'cat-'+cat.id,name:cat.name,slug:cat.id,
    level:cat.level,parent_id:cat.parent_id?'cat-'+cat.parent_id:null,listed_at:'2026-11-15T09:00:00-08:00',provenance:'real'}));
  const products=PRODUCTS.map((p,i)=>({id:'p'+(i+1),name:p[0],
    category_id:'cat-'+p[1],subcategory:p[2],producer:PRODUCERS[p[6]],price_cents:p[3],sale_price_cents:p[4],
    unit:p[5],stock:3+Math.floor(rnd()*40),featured:!!p[7],
    image:pictureFor(p[0],p[1],i),listed_at:'2026-11-15T09:00:00-08:00',provenance:'mixed'}));
  // One deliberately out-of-stock swap target for the error demonstration.
  const eggs=products.find(p=>p.name==='Pasture-raised Brown Eggs'); if(eggs)eggs.stock=6;
  const share_options=[
    {id:'option-small',name:'Small Farm Box',size:'small',price_cents:4900,frequency:'weekly',season_weeks:20,items_per_box:'6-8 items'},
    {id:'option-medium',name:'Medium Farm Box',size:'medium',price_cents:7900,frequency:'weekly',season_weeks:20,items_per_box:'8-11 items'},
    {id:'option-large',name:'Large Farm Box',size:'large',price_cents:10900,frequency:'weekly',season_weeks:20,items_per_box:'11-14 items'},
    {id:'option-medium-biweekly',name:'Medium Farm Box, every other week',size:'medium',price_cents:7900,frequency:'biweekly',season_weeks:20,items_per_box:'8-11 items'},
    {id:'option-winter-small',name:'Winter Storage Share, small',size:'small',price_cents:2000,frequency:'weekly',season_weeks:12,items_per_box:'5-7 storage items'},
    {id:'option-winter-medium',name:'Winter Storage Share, medium',size:'medium',price_cents:3000,frequency:'weekly',season_weeks:12,items_per_box:'7-9 storage items'},
    {id:'option-winter-large',name:'Winter Storage Share, large',size:'large',price_cents:5000,frequency:'weekly',season_weeks:12,items_per_box:'9-12 storage items'},
    {id:'option-summer-20',name:'Summer Organic Farm Share (20 Weeks)',size:'medium',price_cents:3500,frequency:'weekly',season_weeks:20,items_per_box:'6-14 items'},
  ].map(o=>({...o,listed_at:'2026-11-15T09:00:00-08:00',provenance:'mixed'}));
  return {categories,products,share_options};
}
function sites(){
  const defs=[['Riverbend Farm Stand','Friday',90],['Maple Street Market','Saturday',70],
    ['Northgate Community Hall','Wednesday',55],['Linden Avenue Depot','Thursday',60],
    ['Harborview School Gym','Friday',45],['Old Mill Courtyard','Tuesday',40],
    ['Juniper Park Pavilion','Saturday',65],['Eastfield Library Lot','Wednesday',50]];
  return defs.map((s,i)=>({id:'site-'+pad(i+1),name:s[0],day:s[1],
    cutoff:'Wednesday 17:00 before pickup',capacity:s[2],assigned_count:i===4?s[2]:Math.floor(s[2]*(0.45+rnd()*0.4)),
    opened_at:iso(2025,1,6)}));
}
function build({full=true}={}){
  const {categories,products,share_options}=catalogue();
  const pickup_sites=sites();
  const produce=products.filter(p=>['cat-fruit','cat-vegetables','cat-herbs-aromatics'].includes(p.category_id));
  const households=[],shares=[],boxes=[],addon_orders=[],credits=[];
  const householdCount=full?400:3, shareCount=full?500:12; // minimal keeps all 24 asset subjects
  for(let i=1;i<=householdCount;i++){
    households.push({id:'household-'+pad(i),
      name:i===1?'Maya Alvarez household':pick(FIRST)+' '+pick(LAST)+' household',
      person_id:i===1?'person-member-001':null,pickup_site_id:pick(pickup_sites).id,
      dislikes:i===1?[products.find(p=>p.name==='Green Curly Kale').id]:[pick(produce).id],
      joined_at:iso(2025,1+Math.floor(rnd()*3),1+Math.floor(rnd()*27))});
  }
  households[0].pickup_site_id='site-001';
  // Box counts by month band (proposal row 3): Jun-Oct 400/mo, Apr-May/Nov
  // 250/mo, Dec-Mar about 62/mo; total 6,000 over the two years.
  const monthBoxes=[];
  for(const y of [2025,2026])for(let m=1;m<=12;m++){
    const base=(m>=6&&m<=10)?400:([4,5,11].includes(m)?250:62);
    monthBoxes.push({y,m,n:base});
  }
  // 400*10+250*6+62*8=5,996 planned boxes, plus the member's 4 boxes below = 6,000.
  let boxSeq=0;
  const boxPlan=[];
  if(full)for(const mb of monthBoxes)for(let k=0;k<mb.n;k++)boxPlan.push(mb);
  for(let i=1;i<=shareCount;i++){
    const household=households[(i-1)%householdCount];
    const option=pick(share_options);
    // Sign-ups concentrate Jan-Mar and Aug-Sep.
    const signMonth=pick([1,2,3,8,9,1,2,8]);
    const signYear=i%2?2025:2026;
    shares.push({id:'share-'+pad(i),household_id:household.id,option_id:option.id,
      size:option.size,status:i<=Math.floor(shareCount*0.62)?'active':pick(['cancelled','renewed','held','active']),
      subscribed_at:iso(signYear,signMonth,1+Math.floor(rnd()*27)),pickup_site_id:household.pickup_site_id,
      ...(i<=12?{agreement_asset_id:'agreement-'+pad(i,2)}:{})});
  }
  shares[0]={...shares[0],household_id:'household-001',option_id:'option-medium',size:'medium',status:'active',
    subscribed_at:'2026-08-24T09:00:00-07:00',pickup_site_id:'site-001',agreement_asset_id:'agreement-01'};
  const makeBox=(share,y,m,day,status)=>{
    boxSeq++;
    const itemCount=share.size==='large'?11:share.size==='small'?6:8;
    const items=[];const seen=new Set();
    while(items.length<itemCount){const p=pick(produce);if(!seen.has(p.id)){seen.add(p.id);items.push(p.id);}}
    const pickup=dateOnly(y,m,day);
    const cutoffDate=new Date(Date.UTC(y,m-1,day)-2*86400000).toISOString().slice(0,10);
    return {id:'box-'+pad(boxSeq,4),share_id:share.id,pickup_date:pickup,
      status,pickup_site_id:share.pickup_site_id,items};
  };
  if(full){
    for(const mb of boxPlan){
      // A share can only receive boxes after it subscribed.
      let day=1+Math.floor(rnd()*27);
      let eligible=shares.filter(s=>Date.parse(s.subscribed_at)<=Date.parse(dateOnly(mb.y,mb.m,day)));
      if(!eligible.length){day=28;eligible=shares.filter(s=>Date.parse(s.subscribed_at)<=Date.parse(dateOnly(mb.y,mb.m,day)));}
      const share=pick(eligible);
      const when=Date.parse(dateOnly(mb.y,mb.m,day)),now=Date.parse('2026-11-15');
      const status=when<now?pick(['collected','collected','collected','held','donated','customised'])
        :(mb.y===2026&&mb.m===11&&day<15?'collected':'planned');
      boxes.push(makeBox(share,mb.y,mb.m,day,status==='customised'&&when<now?'collected':status));
    }
  }
  // Member's own upcoming boxes around the seed clock (2026-11-15), always present.
  const kale=products.find(p=>p.name==='Green Curly Kale');
  const memberItems=[kale.id,...produce.filter(p=>p.featured&&p.id!==kale.id).slice(0,7).map(p=>p.id)];
  const memberBox=(id,pickup,status)=>({id,share_id:'share-001',pickup_date:pickup,
    cutoff_at:new Date(Date.parse(pickup+'T00:00:00Z')-2*86400000).toISOString().slice(0,10)+'T17:00:00-08:00',
    status,pickup_site_id:'site-001',items:[...memberItems]});
  boxes.push(memberBox('box-member-001','2026-11-20','planned'));
  boxes.push(memberBox('box-member-002','2026-11-27','planned'));
  boxes.push(memberBox('box-member-003','2026-12-04','planned'));
  boxes.push({...memberBox('box-member-past','2026-11-13','collected')});
  if(!full){
    boxes.push(makeBox(shares[1],2026,11,21,'planned'));
  }
  const addonProducts=products.filter(p=>!['cat-produce','cat-fruit','cat-vegetables','cat-herbs-aromatics'].includes(p.category_id));
  const addonCount=full?1800:4;
  for(let i=1;i<=addonCount;i++){
    const y=i%2?2025:2026;const m=pick([6,7,8,9,10,6,7,8,11,4,5,12]);
    const product=pick(addonProducts);const household=pick(households);
    addon_orders.push({id:'addon-'+pad(i,4),household_id:household.id,
      product_id:product.id,ordered_at:iso(y,m,1+Math.floor(rnd()*27)),
      status:Date.parse(iso(y,m,15))<Date.parse('2026-11-15')?pick(['fulfilled','fulfilled','cancelled']):'ordered',
      quantity:1+Math.floor(rnd()*2),price_cents:product.sale_price_cents??product.price_cents});
  }
  const creditCount=full?600:12;
  for(let i=1;i<=creditCount;i++){
    const y=i%2?2025:2026;const m=pick([6,7,8,9,10,11,6,7,8]);
    const issued=iso(y,m,1+Math.floor(rnd()*27));
    const amount=300+Math.floor(rnd()*900);
    const expired=Date.parse(issued)+90*86400000<Date.parse('2026-11-15');
    credits.push({id:'credit-'+pad(i),household_id:full?pick(households).id:'household-00'+(2+(i%2)),
      issued_at:issued,expires_at:new Date(Date.parse(issued)+90*86400000).toISOString(),
      amount_cents:amount,status:expired?'expired':'issued',reason:'harvest_short',
      ...(i<=12?{statement_asset_id:'statement-'+pad(i,2)}:{})});
  }
  credits[0]={id:'credit-001',household_id:'household-001',box_id:'box-member-past',
    issued_at:'2026-11-13T09:00:00-08:00',expires_at:new Date(Date.parse('2026-11-13T09:00:00-08:00')+90*86400000).toISOString(),
    amount_cents:650,status:'issued',reason:'harvest_short',statement_asset_id:'statement-01'};
  return {account_id:'household-001',owner_person_id:'person-member-001',
    member:{person_id:'person-member-001',name:'Maya Alvarez',household_id:'household-001',mail_account_id:'mail-maya'},
    farm:{id:'farm-001',name:'HarvestShare — Riverbend Farm',timezone:'America/Los_Angeles',
      note:'One anonymised farm; catalogue facts collected from public pages, member records synthetic.'},
    categories,products,share_options,pickup_sites,households,shares,boxes,addon_orders,credits,notifications:[]};
}
if(require.main===module){
  const full=build({full:true});
  const seedPath=path.join(appDir,'dataset/seeds/farm-001.json');
  fs.writeFileSync(seedPath,JSON.stringify(full)+'\n');
  const minimal=build({full:false});
  // Minimal smoke fixture: keep the member workflow, trim catalogue bulk.
  minimal.categories=minimal.categories.filter(cat=>['cat-produce','cat-fruit','cat-vegetables','cat-herbs-aromatics','cat-dairy-eggs','cat-eggs','cat-bakery','cat-bread','cat-featured'].includes(cat.id));
  minimal.products=minimal.products.filter(p=>minimal.categories.some(cat=>cat.id===p.category_id));
  minimal.addon_orders=minimal.addon_orders.filter(o=>minimal.products.some(p=>p.id===o.product_id));
  fs.writeFileSync(path.join(appDir,'fixtures/minimal.json'),JSON.stringify(minimal,null,2)+'\n');
  const counts=Object.fromEntries(['categories','products','share_options','pickup_sites','households','shares','boxes','addon_orders','credits'].map(k=>[k,full[k].length]));
  console.log(JSON.stringify({seed:seedPath,bytes:fs.statSync(seedPath).size,counts},null,2));
}
module.exports={build};
