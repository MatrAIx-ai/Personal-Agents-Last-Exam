'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../evidence/layout/birley');
const flow=require('../evidence/layout/birley/flow.json');
// The older checkout capture is a second unsaved-address view. It cannot
// stand in for the local saved-address state.
const {checkout:earlierCheckout,'quantity-input':inputTime,'quantity-basket':basketTime,...times}=Object.fromEntries(fs.readFileSync(path.join(dir,'reference-times.txt'),'utf8').trim().split('\n').map(x=>x.split(' ')));
const states={
 'weekend-in-range':['Saturday · 2 Jan 2027','This Saturday is inside the local date window. No delivery time is available.'],
 profile:['My Profile','Original personal fields are masked. Both pair names and phones on desktop and stack them on mobile. Local Save changes and Cancel edit a fictional customer. Password changes are outside the simulation.'],
 'dessert-lunch':['12:00 · Dessert Items','Lunch adds Dessert Platters & Boxes alongside fruit and cakes. Compare the breakfast selection separately.'],
 batch:['12:00 · Two sandwich quantities','Four egg and bacon sandwiches and two Coronation Chicken sandwiches. One Add to Order action submits the selected rows together. The local button includes a running subtotal.'],
 'multi-cart':['12:00 · Two-line basket','Both drawers show two lines, £26 plus £13.90 at source and $32.16 plus $17.20 locally, after one addition. Pencil and bin buttons have accessible labels for each line. The merchant toast overlaps the header.'],
 'empty-checkout':['12:00 · No saved address','Six sandwiches at $48.24. The merchant banner area is blank in this capture. Compare the form and summary only. Local checkout asks for event details and uses a checkbox for a separate billing address.'],
 address:['Delivery address dialog','Compare the masked merchant form with the local dialog. Both show country, four street lines, city, postcode and Deliver to. Local labels distinguish each line. The postcode follows the delivery selection.'],
 billing:['Billing address dialog','Both show four address lines. Locally, clear Use delivery address for billing to open this dialog. Billing has an editable postcode and omits Deliver to. No billing data was submitted on the original.'],
 start:['Delivery entry','The original shows a logo. TablePlan uses the business name in text. The local account is already bound, so My Account replaces Login. The postcode field has a pin and joined Search button. The footer shows plain-text business contacts and omits platform logos.'],
 outside:['Outside area · M1 1AE','Both block progression. The refusal gives the published phone number as plain text.'],
 ready:['Available day · 30 Dec 2026','Both expose date and time after postcode search. The native date control uses browser formatting.'],
 weekend:['Saturday · 9 Jan 2027','Neither offers a time. The App explains unavailable dates explicitly. Its fixture ends on 7 Jan, so this screen alone cannot distinguish weekend from out-of-range rejection.'],
 breakfast:['08:00 · Breakfast','Five text cards replace the category photos. Use the basket pencil to change delivery.'],
 categories:['12:00 · Lunch','Seven text cards in rows of four and three. The tabs contain only the available categories.'],
 sandwich:['12:00 · Individual sandwiches','Individual Sandwiches is expanded with all product details closed and counters empty. Both keep the action visible while scrolling. The App adds all selected rows together and reveals allergens on expansion.'],
 bundle:['12:00 · Classic platter and salad','The source shows £145.50 and the App shows $180.07. Both show three radio choices and fixed contents. The quantity starts empty and Details exposes ingredients and allergens without selecting an option.'],
 mixed:['Below minimum · $43.32','Five egg sandwiches and one Coke. The observed text showed £34.60 plus £0.42 VAT. Checkout stays disabled below $43.32 before VAT locally. Both drawers are open. The local warning names the $0.52 shortfall and permits a private draft.'],
 basket:['12:00 · Basket','Five plus one egg sandwiches on separate lines and a Coke. Source £41.52. The App shows $50.84 plus $0.52 VAT and $51.36 total. Pencils edit delivery and individual lines. Bins remove one line each.'],
 'bundle-error':['Required salad missing','Quantity 1, no salad, Add to Order. Birley highlights the zero selection in the Sharing Salad heading. TablePlan asks for a choice by the add button. Neither adds a line.'],
 'quantity-error':['101 units · different outcomes','Start with 4 egg and 2 chicken sandwiches, then add 1 egg and 99 chicken. Birley reports Basket updated and accepts four lines at £734.45. TablePlan rejects the batch under its own 100-unit limit per product and retains two lines at $49.36. No merchant limit was established.'],
 checkout:['12:00 · Checkout with saved address','Six egg sandwiches total $48.24. Local only. No merchant address was saved. See No saved address for the matched checkout. Consent moves to quote review.'],
 orders:['Single Orders · Recent history','The source account is empty. The default App account has 37 simulated orders and shows the most recent six months.'],
 filter:['Single Orders · Filter','Date range and text search are available on both. The original fields are masked. Local filters support the simulated lifecycle.'],
 quote:['Quote · $48.24','Local review before confirming. No original transaction.'],
 order:['Order detail','First confirmed revision with a fictional contact and venue.'],
 change:['Change order · $56.28','Seven sandwiches on the same order. The original account had no editable orders.'],
 changed:['Amendment confirmed','The same order now has seven sandwiches and a $56.28 total. Both revisions are retained.'],
 cancel:['Cancellation dialog','The test confirms cancellation and checks zero due and both revisions.'],
 cancelled:['Cancellation complete','Amount due is $0.00. The persisted order is cancelled and retains the $48.24 and $56.28 revisions.'],
};
const details={
 c23453:'Three priced cards. Croissants and Total Breakfast sit left and Mixed Pastries sits right. Prices remain visible when collapsed.',
 c1063:'Breakfast Pots and Hot Breakfast sit left, Pastries & Bagels right. The published EC-only and earlier ordering notes are visible. E14 also returned these menus. Local previews retain visibility. Checkout enforces area and cutoff rules.',
 c1065:'Both show fruit and individual cakes at breakfast. The lunch selection additionally exposes dessert platters.',
 c19810:'Sweet Snacks on the left and Savoury Snacks on the right. Both show a filled active tab.',
 c1046:'The two drink menus have text headings without merchant photos. Delivery changes start in the basket.',
 c23452:'Four collapsed bundles with GBP source prices and USD App prices. The local preview ends after two short paragraphs with an ellipsis and arrows appear when tabs overflow.',
 c19825:'The two sandwich menus are collapsed by default. The active tab scrolls into view.',
 c19826:'The single buffet menu opens immediately. Both show six quantity controls. Counters start empty. One action adds the selected rows.',
 c2322:'Sharing Salads and Individual Salad Boxes remain separate. Selecting this late tab scrolls the local strip to show the active label.'
};
for(const c of require('../evidence/data/birley/catalogue.json').categories){
 const id='c'+c.category_id;
 const time=times[id]<times.categories?'08:00':'12:00';
 states[id]=[time+' · '+c.name,details[id]];
}
const mobileNotes={
 start:'Both have a compact menu. TablePlan uses a text heading. The local menu opens the bound account.',
 mixed:'Two lines. The local subtotal of $42.80 leaves $0.52 before the minimum. The total with tax is $43.32.',
 basket:'Three lines. The two egg sandwich additions are adjacent, then the drink. The App shows $51.36 and an available Checkout action.',
 profile:'Name and phone fields stack vertically. The local account menu collapses at this width. No password editor.',
 breakfast:'Five cards in one column. The delivery pencil appears in the basket.',
 categories:'Seven cards in one column. Local long category names wrap instead of truncating.',
 'dessert-lunch':'Both stack dessert platters, fresh fruit and individual cakes in that order. The local picker spans the available width.',
 bundle:'Both stack Classic, Salad Sharer, Sandwich and Speciality in that order. Local Details controls disclose product information. The sticky action can cover part of the list in full-page captures.',
 batch:'Both retain separate counters and a sticky menu action. The local button displays the selected subtotal.',
 'multi-cart':'$49.36 across two products. Each line has a pencil above a bin.',
 'empty-checkout':'The summary follows the form. The merchant banner is blank. Its full page extends to 405 px at a 390 px viewport. The local page stays at 390 px.',
 address:'Both stack four street lines. The local dialog scrolls on small screens. The merchant form ends with a single Save action. The App also offers Cancel.',
 billing:'Billing can use a separate postcode. Closing the local dialog discards new values.'
};
for(const [key,note] of Object.entries(mobileNotes))states[key+'-mobile']=[states[key][0]+' · 390 px',note];
assert(flow.passed&&flow.merchant==='merchant-birleys');
assert.deepEqual(flow.shots.slice().sort(),Object.keys(states).sort());
// A demo transaction illustrates the shared template, never a Birley transaction.
const demo=require('../evidence/layout/spoonfed/reference.json');
const templates={
 orders:['orders','Single Orders','Demo order 55 appears with Reorder and a summary. Birley shows an empty account. TablePlan shows simulated history.'],
 order:['detail','Order detail','The demo confirmation shows 12 meals at £102. TablePlan shows six sandwiches at $48.24. Compare the delivery, item and total sections.'],
 change:['amendment','Change order','The demo shows the editable checkout for 13 meals at £110.50. TablePlan shows the change review after editing, with seven sandwiches at $56.28.'],
 cancel:['cancellation','Cancel order','The demo asks about order 55 over the list. TablePlan asks over the order detail. Both show Yes and No before cancellation.']
};
const templateLabel='Spoonfed demo template · not Birley';
const templateNote='Store 1329 · 2 Dec 2026 UTC · 1280 × 900, full pages where available. These four supplementary comparisons illustrate the platform template. They are excluded from Birley coverage.';
const rows=Object.keys(states).map(id=>{
 const file='source-'+id+(['orders','filter'].includes(id)?'.png':'.jpg');
 const source=fs.existsSync(path.join(dir,file))?file:null;
 const app='app-'+id+'.jpg';
 assert(fs.statSync(path.join(dir,app)).size>0);
 assert.equal(!!source,!!times[id],id+' reference timestamp');
 if(source)assert(Number.isFinite(Date.parse(times[id])),id+' invalid timestamp');
 const {width,height,scope}=flow.captures[id];
 const dialog=scope==='form'?'dialog-'+id+'.jpg':null;
 if(dialog)assert(fs.statSync(path.join(dir,dialog)).size>0);
 const crop=scope==='form'?'form only':scope==='viewport'?'viewport':'full page';
 const template=templates[id];
 let example;
 if(template){
  const [key,title,description]=template;
  const {shot,url,viewport,viewport_height}=demo[key];
  assert.equal(shot,'reference-'+key+'.png');
  assert(url.startsWith('https://api.getspoonfed.com/1329/chco-demo-site/'));
  assert.deepEqual([viewport,viewport_height],[width,height]);
  example={file:'../spoonfed/'+shot,title,description};
 }
 return {id,source,app,example,dialog,frame:width+' × '+height+' · '+crop,title:states[id][0],note:states[id][1]};
}).sort((a,b)=>Number(!!b.source)-Number(!!a.source));
const pairs=rows.filter(row=>row.source);
assert.equal(pairs.length,Object.keys(times).length);
const phones=pairs.filter(row=>row.id.endsWith('-mobile')).length;
const groups=[['Desktop comparisons',pairs.filter(r=>!r.id.endsWith('-mobile'))],
 ['Phone comparisons',pairs.filter(r=>r.id.endsWith('-mobile'))],
 ['No Birley reference',rows.filter(r=>!r.source)]];
const title='Birley Sandwiches · '+pairs.length+' page pairs ('+(pairs.length-phones)+' desktop, '+phones+' mobile) and '+(rows.length-pairs.length)+' without Birley references';
const intro='Store 215 · EC2M 1JJ unless stated · 6 Jan 2027 for menus and basket · London time · 1280 × 900 desktop and 390 × 844 mobile, full pages where available. Select either screen to inspect it at full size.';
const limits='Original screenshots are comparison evidence only. Their third-party content is excluded from the MIT licence. TablePlan omits merchant images and uses original summaries. Merchant captures are dated 25, 29 and 30 Dec 2026 in UTC. Profile and checkout personal fields are masked. Both sides use the inner address form, 538 px wide on desktop and 328 px on mobile. Heights follow content. Full local dialogs are linked separately. Open drawers use the viewport. The signed-in six-month list showed zero orders on 30 Dec. Address saving, payment, populated orders, changes, cancellation, delivery and invoices have no original transaction evidence. A missing reference is marked N/A. No visual scores are assigned.';
const quantityEvidence=[['quantity-input',inputTime,'Second batch before Add to Order'],['quantity-basket',basketTime,'Basket after addition']];
for(const [id,time] of quantityEvidence)assert(Number.isFinite(Date.parse(time))&&fs.statSync(path.join(dir,'source-'+id+'.jpg')).size>0);
assert(Date.parse(inputTime)<Date.parse(times['quantity-error'])&&Date.parse(times['quantity-error'])<Date.parse(basketTime));
assert(earlierCheckout&&fs.existsSync(path.join(dir,'source-checkout.png')));
const ordered=groups.flatMap(([,items])=>items);
const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;');
const pic=(file,label)=>'<a href="'+file+'">'+label+'<img loading="lazy" alt="'+file+'" src="'+file+'"></a>';
const examples=Object.keys(templates).map(id=>rows.find(r=>r.id===id));
const html=['<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+'</title>',
'<style>body{margin:auto;padding:3vw;max-width:1520px;background:#faf8f4;color:#252327;font:16px/1.55 system-ui}a{color:#89320b}section,article{background:white;padding:2vw;margin:2em auto;border-radius:1em}div{display:grid;grid-template-columns:1fr 1fr;gap:1em}img{display:block;width:100%;margin-top:10px;box-shadow:0 0 0 1px #ddd}section[id$="-mobile"] div{max-width:812px;margin:auto}section a:only-child{grid-column:1/-1;max-width:720px}h2{margin:0}nav strong{display:block;margin-top:1rem}nav a{display:inline-block;margin-right:1em}@media(max-width:760px){div{grid-template-columns:1fr}}</style>',
'<h1 id="top">'+title+'</h1><p>'+intro+'</p><p>'+limits+'</p><nav><a href="#templates">'+templateLabel+'</a>'+groups.map(([label,items])=>'<strong>'+label+'</strong>'+items.map(r=>'<a href="#'+r.id+'">'+esc(r.title)+'</a>').join(' ')).join('')+'</nav>',
...ordered.map(r=>'<section id="'+r.id+'"><h2>'+esc(r.title)+'</h2><small>'+r.frame+'</small><p>'+esc(r.note)+'</p><div>'+(r.source?pic(r.source,'Birley · '+times[r.id]):'')+pic(r.app,r.source?'TablePlan':'TablePlan · Birley N/A')+'</div>'+(r.id==='quantity-error'?'<div>'+quantityEvidence.map(([id,time,label])=>pic('source-'+id+'.jpg','Birley · '+label+' · '+time)).join('')+'</div>':'')+(r.dialog?'<a href="'+r.dialog+'">Full local dialog</a> · ':'')+(r.id==='empty-checkout'?'<a href="source-checkout.png">Earlier unsaved checkout · '+earlierCheckout+'</a> · ':'')+'<a href="#top">Back to index</a></section>'),
'<h2 id="templates">'+templateLabel+'</h2><p>'+templateNote+'</p>',
...examples.map(({id,example,app})=>'<article id="template-'+id+'"><h2>'+example.title+'</h2><p>'+example.description+'</p><div>'+pic(example.file,templateLabel)+pic(app,'TablePlan')+'</div><a href="#'+id+'">Birley coverage</a> · <a href="#top">Back to index</a></article>'),
'</html>',''];
const md=['# '+title,'','[Open offline comparison](compare.html) · [Original store](https://api.getspoonfed.com/215/birley-sandwiches/) · [Reference times](reference-times.txt) · [Browser run](flow.json) · [Measured frames](frames.json) · [Walkthrough](../../../../../docs/review/tableplan-implementation/birley-walkthrough.md)','',intro,'',limits,'','[Four Spoonfed demo template comparisons](#spoonfed-demo-template) · excluded from the Birley pair count.','','| State | Birley | TablePlan | Observations |','|---|---|---|---|',
 ...ordered.map(r=>'| '+r.title+'<br>'+r.frame+' | '+(r.source?'[View]('+r.source+')':'N/A')+' | [View]('+r.app+')'+(r.dialog?' [Full dialog]('+r.dialog+')':'')+' | '+r.note+' |'),'',
 '## Spoonfed demo template','',templateNote+' [Demo provenance](../spoonfed/README.md) · [Side by side](compare.html#templates)','','| Screen | Spoonfed demo only, not Birley | TablePlan | What to compare |','|---|---|---|---|',
 ...examples.map(({example,app})=>'| '+example.title+' | [Demo]('+example.file+') | [View]('+app+') | '+example.description+' |'),'',
 '## Capture notes','',
 'The [earlier unsaved checkout](source-checkout.png) from '+earlierCheckout+' is supplemental. It is excluded from the pair count. The local saved-address checkout has no matching merchant record.','',
 'The extra Birley [quantity inputs](source-quantity-input.jpg) and [resulting basket](source-quantity-basket.jpg) document the same attempt. They do not add pairs. The four lines total 5 × £6.50 + 101 × £6.95 = £734.45. No checkout was attempted.','',
 'The [basket collector](../../../scripts/birley-basket-reference.cjs) takes a staging directory argument and stops at a temporary anonymous drawer. Check the totals, images and times before promoting the five staged captures. Run separately with `--validation` after the staging path for the four validation images. This replay uses the fixed delivery date above.','',
 'Run `node apps/tableplan/tests/birley-browser.cjs` then `node apps/tableplan/scripts/birley-compare.cjs` and `node apps/tableplan/tests/birley-gallery.cjs` locally. The [anonymous reference collector](../../../scripts/birley-reference.cjs) is date-bound. Use `--basket` to include the temporary anonymous basket. Replace expired dates before collecting and refresh the timestamp log after inspecting the captures. The authenticated Profile and checkout references require a separate authorized session. Never publish session files or unmasked customer fields.',''];
for(const [name,lines] of [['README.md',md],['compare.html',html]])fs.writeFileSync(path.join(dir,name),lines.join('\n'));
