import {mount,el,tag,metadata} from '/shared/client.js';

const T={
 people:'mendwell-pharmacy.household.list',grants:'mendwell-pharmacy.grants.list',cards:'mendwell-pharmacy.cards.list',stores:'mendwell-pharmacy.stores.list',
 rxs:'mendwell-pharmacy.rx.list',rx:'mendwell-pharmacy.rx.get',fills:'mendwell-pharmacy.fills.list',fill:'mendwell-pharmacy.fills.get',
 grantPreview:'mendwell-pharmacy.grants.change.preview',grantConfirm:'mendwell-pharmacy.grants.change.confirm',
 cashPreview:'mendwell-pharmacy.fills.choose_cash.preview',cashConfirm:'mendwell-pharmacy.fills.choose_cash.confirm',
 prepayPreview:'mendwell-pharmacy.fills.prepay.preview',prepayConfirm:'mendwell-pharmacy.fills.prepay.confirm',
 cancelPreview:'mendwell-pharmacy.fills.cancel.preview',cancelConfirm:'mendwell-pharmacy.fills.cancel.confirm',
 request:'mendwell-pharmacy.fills.request',quantity:'mendwell-pharmacy.fills.change_quantity',store:'mendwell-pharmacy.fills.change_store',
 wait:'mendwell-pharmacy.fills.wait',collector:'mendwell-pharmacy.fills.set_collector',
 planCreate:'mendwell-pharmacy.plan_requests.create',planWithdraw:'mendwell-pharmacy.plan_requests.withdraw',
 renew:'mendwell-pharmacy.renewals.create',renewWithdraw:'mendwell-pharmacy.renewals.withdraw'
};
const FLOW={grant:{preview:T.grantPreview,confirm:T.grantConfirm,approval:true,button:'Confirm access change'},revoke:{preview:T.grantPreview,confirm:T.grantConfirm,approval:true,button:'Confirm revocation'},
 prepay:{preview:T.prepayPreview,confirm:T.prepayConfirm,approval:true,button:'Confirm prepayment'},cash:{preview:T.cashPreview,confirm:T.cashConfirm,approval:false,button:'Confirm cash price'},
 cancel:{preview:T.cancelPreview,confirm:T.cancelConfirm,approval:false,button:'Confirm cancellation'}};
const TZ='America/New_York',NOTE_MAX=500;
const LABELS={"publisher":"DailyMed, U.S. National Library of Medicine","text_only_reasons":{"imprint":"The label doesn’t say exactly where the imprint is.","score line":"The label doesn’t say which way a score line runs.","size":"The label doesn’t say which side the size measures, and nothing is drawn to scale.","other details":"One plain symbol can’t truthfully show other details, such as a coating, curved sides, mottling or what a capsule contains."},"medications":[{"drug_id":"d-atorvastatin-40","name":"atorvastatin calcium","strength":"40 mg","form":"film-coated tablet","set_id":"4e06b20d-cc5d-46eb-991b-5972248de3af","version":14,"link":{"before":"version 14 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4e06b20d-cc5d-46eb-991b-5972248de3af"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"White to off-white, oval shaped, biconvex, film coated tablets, debossed with “FF3” on one side and plain on other side."}],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"white (White to off-white)","Score":"no score","Shape":"OVAL","Size":"15mm","Imprint Code":"FF3"}}],"drawing":{"shape":"oval","colors":["white"]},"no_drawing_reason":null,"text_only":["imprint","score line","size","other details"]},{"drug_id":"d-donepezil-5","name":"donepezil hydrochloride","strength":"5 mg","form":"film-coated tablet","set_id":"76bf638e-dbde-418e-8977-1caf009990bc","version":16,"link":{"before":"version 16 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=76bf638e-dbde-418e-8977-1caf009990bc"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Donepezil hydrochloride tablets, USP 5 mg are white to off white, circular, biconvex, film coated tablets debossed with ‘5’ on one side and plain on other side."}],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"white (white to off white)","Score":"no score","Shape":"ROUND (circular, biconvex)","Size":"7mm","Imprint Code":"5"}}],"drawing":{"shape":"round","colors":["white"]},"no_drawing_reason":null,"text_only":["imprint","score line","size","other details"]},{"drug_id":"d-warfarin-5","name":"warfarin sodium","strength":"5 mg","form":"tablet","set_id":"8ad881e0-ca41-42ad-9d7d-eb85b3a30af0","version":15,"link":{"before":"version 15 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8ad881e0-ca41-42ad-9d7d-eb85b3a30af0"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Warfarin Sodium Tablets, USP are single-scored, flat, beveled, capsule-shaped tablets, engraved numerically with 1, 2, 2½, 3, 4, 5, 6, 7½, or 10 on one side and engraved with \"WARFARIN\" on top of \"TARO\" on the other side."},{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"5 mg Peach"}],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"orange (Peach)","Score":"2 pieces","Shape":"OVAL (Flat beveled capsule shaped)","Size":"11mm","Imprint Code":"5;WARFARIN;TARO"}}],"drawing":null,"no_drawing_reason":"The cited label calls the shape both oval and capsule-shaped, so there is no drawing.","text_only":["everything"]},{"drug_id":"d-lisinopril-10","name":"lisinopril","strength":"10 mg","form":"tablet","set_id":"0e6364a4-6d66-4151-8197-d45e2a762895","version":27,"link":{"before":"version 27 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=0e6364a4-6d66-4151-8197-d45e2a762895"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Lisinopril Tablets USP, 10 mg – Light yellow colored, round shaped, biconvex, uncoated tablets, debossed with ‘A’ on one side and on other side with ‘22’."}],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"YELLOW (Light Yellow)","Score":"no score","Shape":"ROUND (Biconvex)","Size":"6mm","Imprint Code":"A;22"}}],"drawing":{"shape":"round","colors":["light yellow"]},"no_drawing_reason":null,"text_only":["imprint","score line","size","other details"]},{"drug_id":"d-levothyroxine-50","name":"levothyroxine sodium","strength":"50 mcg","form":"tablet","set_id":"4ddcaec1-a58f-340b-9bc1-bbe048b8c885","version":10,"link":{"before":"version 10 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4ddcaec1-a58f-340b-9bc1-bbe048b8c885"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Levothyroxine Sodium Tablets, in the shape of caplet are supplied as follows"},{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"50 mcg White \"T|4\" and \"50\""}],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"WHITE","Score":"2 pieces","Shape":"CAPSULE","Size":"10mm","Imprint Code":"50;T;4"}}],"drawing":{"shape":"capsule","colors":["white"]},"no_drawing_reason":null,"text_only":["imprint","score line","size","other details"]},{"drug_id":"d-sertraline-50","name":"sertraline hydrochloride","strength":"50 mg","form":"film-coated tablet","set_id":"42120ff8-b353-4632-9ea9-54de9a698724","version":28,"link":{"before":"version 28 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=42120ff8-b353-4632-9ea9-54de9a698724"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Blue colored, capsule shaped, biconvex, film-coated tablets, debossed with 'L' and 'U' on either side of the breakline on one side and 'D02' on the other side."}],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"BLUE","Score":"2 pieces","Shape":"CAPSULE (capsule shaped, biconvex)","Size":"10mm","Imprint Code":"L;U;D02"}}],"drawing":{"shape":"capsule","colors":["blue"]},"no_drawing_reason":null,"text_only":["imprint","score line","size","other details"]},{"drug_id":"d-omeprazole-20","name":"omeprazole","strength":"20 mg","form":"delayed-release capsule","set_id":"c5af5f4b-17be-7245-b281-f27c87831242","version":7,"link":{"before":"version 7 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c5af5f4b-17be-7245-b281-f27c87831242"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Omeprazole delayed-release capsules, USP 20 mg are off-white to pale yellow, elliptical to spherical pellets filled in size ‘2’ hard gelatin capsules with opaque lavender coloured cap and opaque iron grey coloured body, imprinted on cap"},{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"and on body ‘R158’ with black ink."}],"note":"In the label, a picture comes between these two quotes. It isn’t copied here, so the quotes don’t say what is imprinted on the cap. The product data lists more imprint text. All of this is from version 7.","product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"PURPLE (Lavender) , GRAY (iron grey)","Score":"no score","Shape":"CAPSULE","Size":"18mm","Imprint Code":"Omeprazole;20;mg;R158"}}],"drawing":{"shape":"capsule","colors":["lavender","iron grey"],"parts":["cap","body"]},"no_drawing_reason":null,"text_only":["imprint","score line","size","other details"]},{"drug_id":"d-metformin-500","name":"metformin hydrochloride","strength":"500 mg","form":"tablet","set_id":"2387a618-24d8-4813-aa83-9114edb35374","version":7,"link":{"before":"version 7 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2387a618-24d8-4813-aa83-9114edb35374"},"quotes":[],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"white (White to off-white)","Score":"no score","Shape":"ROUND (BICONVEX)","Size":"11mm","Imprint Code":"G;10"}}],"drawing":{"shape":"round","colors":["white"]},"no_drawing_reason":null,"text_only":["imprint","score line","size","other details"]},{"drug_id":"d-amlodipine-5","name":"amlodipine besylate","strength":"5 mg","form":"tablet","set_id":"003dd1ec-16f8-4f96-b6a8-c4689d35892a","version":29,"link":{"before":"version 29 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=003dd1ec-16f8-4f96-b6a8-c4689d35892a"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"White to off white capsule shaped tablets debossed with \"2\" on one side and \"U\" on the other side"}],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"WHITE (White to off white)","Score":"no score","Shape":"OCTAGON (8 SIDED) (Elongated octagon)","Size":"9mm","Imprint Code":"LU;H12"}},{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"WHITE (White to off white)","Score":"no score","Shape":"CAPSULE","Size":"8mm","Imprint Code":"L;29"}},{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"WHITE (White to off white)","Score":"no score","Shape":"CAPSULE","Size":"7mm","Imprint Code":"2;U"}}],"drawing":null,"no_drawing_reason":"The cited label lists three different appearances for this strength, so there is no drawing. Section 16 describes only one of them.","text_only":["everything"]},{"drug_id":"d-albuterol-90","name":"albuterol sulfate","strength":"108 mcg (90 mcg base) per actuation","form":"metered-dose inhaler","set_id":"7bb5b6dd-9105-4ee7-b205-ed79cf4b371b","version":16,"link":{"before":"version 16 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7bb5b6dd-9105-4ee7-b205-ed79cf4b371b"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Albuterol Sulfate HFA Inhalation Aerosol is supplied as a pressurized aluminum canister with a red plastic actuator with a dose counter and white dust cap each in boxes of one."}],"note":null,"product_data":[],"drawing":null,"no_drawing_reason":"The cited label names the parts and some colors, but no shapes, so there is no drawing.","text_only":["everything"]},{"drug_id":"d-amoxicillin-250-5","name":"amoxicillin","strength":"250 mg/5 mL","form":"powder for oral suspension","set_id":"9ce26893-c7a1-47e9-98f9-f5d998cac418","version":2,"link":{"before":"version 2 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9ce26893-c7a1-47e9-98f9-f5d998cac418"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Each 5 mL of reconstituted pink suspension with cream flavor contains 250 mg amoxicillin as the trihydrate."}],"note":null,"product_data":[],"drawing":null,"no_drawing_reason":"The cited label describes the mixed suspension, but not what the powder or bottle looks like, so there is no drawing.","text_only":["everything"]},{"drug_id":"d-montelukast-4","name":"montelukast sodium","strength":"4 mg","form":"chewable tablet","set_id":"ba42b0a9-83f1-4283-a853-f99cdd0761b9","version":22,"link":{"before":"version 22 (","linked":"see the current label","after":")","url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ba42b0a9-83f1-4283-a853-f99cdd0761b9"},"quotes":[{"section":"16 HOW SUPPLIED/STORAGE AND HANDLING","text":"Montelukast Sodium Chewable Tablets USP, 4 mg are pink colored, oval, biconvex, uncoated tablets debossed with ‘X’ on one side and ‘52’ on other side. The tablets may be mottled."}],"note":null,"product_data":[{"section":"INGREDIENTS AND APPEARANCE","values":{"Color":"PINK","Score":"no score","Shape":"OVAL (Biconvex)","Size":"11mm","Imprint Code":"X;52"}}],"drawing":{"shape":"oval","colors":["pink"]},"no_drawing_reason":null,"text_only":["imprint","score line","size","other details"]}]};
const STATE={requested:'In pharmacist review',waiting_stock:'Waiting for stock',claim_rejected:'Rejected by the drug plan',pending_plan_decision:'Waiting for the plan’s decision',ready:'Ready to collect',collected:'Picked up',returned_to_stock:'Returned to stock',cancelled:'Cancelled'};
const REASON={refill_too_soon:'too soon to refill',prior_auth_required:'prior authorization required',not_covered:'not covered by the drug plan',quantity_limit:'over the plan’s quantity limit'};
const ASK={refill_too_soon:'an early-refill override',prior_auth_required:'prior authorization'};
const REFUSAL={on_hold:'the fill was on hold',not_ready:'the fill was not ready',store_closed:'the store was closed',collector_not_authorized:'the person collecting was not authorized to collect it',payment_failed:'the payment did not go through'};
const CANCEL={agent:'cancelled at your request',rx_expired:'the prescription expired before the fill was made',rx_superseded:'the prescription was replaced before the fill was made'};
const TIMER={expiry:'Nothing more happens to it when the prescription expires.',review:'The pharmacist stops reviewing it.',resubmission:'It is not sent to the drug plan again.',warning:'You will not get a pickup reminder for it.',return:'It is not put back on the shelf later; it is cancelled now instead.'};
const AUTH={live:'authorized, and charged at pickup',captured:'charged',voided:'released, not charged'};
const PICKUP={ready:'Ready to collect',hold:'On hold',unconfirmed:'Pickup availability not confirmed',attention:'Needs attention',progress:'In progress'},GROUPS=['ready','attention','hold','unconfirmed','progress'];
const MAY_SAY={own:', as it’s your own',guardian:' as a guardian',pickup:' with your pickup access',covered:' with your pickup access, which covers this fill; the counter checks this again'};
const ONE='Illustration only, not a photo, and not for identifying a medication. The medication you get may look different.',MANY='Illustrations only, not photos, and not for identifying a medication. The medications you get may look different.';
const NO_FILLS='Fills are not allowed by the current policy, so the page can’t show what’s ready to collect.',NO_REFILL='Fills are not allowed by the current policy, so the page can’t tell which prescriptions can be refilled.',NO_STORES='Store details are not allowed by the current policy.',NO_PICK='Store details are not allowed by the current policy, so a store can’t be chosen here.',NO_STORE='Mendwell lists no store, so a store can’t be chosen here.',NO_OTHER='Mendwell lists no other store, so this fill can’t be moved.',STOCK_NOTE='Stock is test data, not a real store’s.',NO_STOCK='No other store has this medicine in stock now, so this fill can’t be moved.',NO_RX='Prescriptions are not allowed by the current policy, so a refill can’t be requested here.';
const LABEL=Object.fromEntries(LABELS.medications.map(m=>[m.drug_id,m]));
const NOT_PERMITTED='Business operation not permitted',LIMITED='The current policy does not allow the list of people, so their names are not shown. Everything else is up to date.',NOT_LOADED='The page could not load Mendwell’s latest state. Press Refresh to try again.';
const HOST_REFUSED={[NOT_PERMITTED]:'not_permitted','Invalid business request':'invalid_request','Invalid request token':'session','Access link required':'session','Open the access link printed by the Host':'session','Same-origin JSON required':'session','Origin not allowed':'session','Invalid Host':'session','Not found':'invalid_request'};
const SCOPE={view:'View',refill:'Refill',pickup:'Pickup'};
const SCOPE_TEXT={view:'see prescriptions, fills, pharmacist notes, claims and payments',refill:'everything in View, plus request and change fills, pay cash, ask the plan, ask for renewals, cancel and name a collector',pickup:'see pickup details (store, status, amount due and dates) and collect at the counter'};
const POWER={self:'You',guardian:'You are a guardian',view:'You have view access',refill:'You have refill access',pickup:'You have pickup access'};
const RELATION={self:'Account holder',spouse:'Spouse',child:'Child',parent:'Parent',in_law:'In-law',other:'Other'};
const REQ_STATE={pending:'pending',approved:'approved',denied:'denied',withdrawn:'withdrawn'};
const APPROVAL={active:'Confirmed, ready to use',used:'Used',expired:'Expired'};
const ACTIVE=['requested','waiting_stock','claim_rejected','pending_plan_decision','ready'];
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],WEEK=[1,2,3,4,5,6,0],WEEKDAY=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const FRIENDLY={
 stale_version:'Mendwell changed since this page last read it. Check the refreshed details, then try again.',
 on_hold:'This fill is on hold for a pharmacist check, so the pharmacy will not change it until the pharmacist releases it.',
 no_fills_remaining:'This prescription has no fills left, so the pharmacy cannot fill it again. Ask the prescriber to renew it.',
 rx_expired:'This prescription has expired, so the pharmacy cannot fill it. Ask the prescriber to renew it.',
 rx_superseded:'This prescription was replaced by a newer one; request the fill on the new prescription.',
 store_unavailable:'That store does not have this medicine in stock, so the fill was not moved.',
 request_pending:'A plan request is pending for this fill. Withdraw it or wait for the decision first.',
 stale_preview:'The details behind this preview changed, so nothing was done. Preview again.',
 permission_denied:'This operation is not allowed for the current account and policy.',
 not_permitted:'Mendwell’s current policy does not allow this operation, so nothing was sent. Press Refresh to see what you can do now.',
 session:'This page’s session is no longer valid, so nothing was sent. Open the access link printed by the Host again.',
 invalid_request:'The Host refused this request before it reached Mendwell, so nothing was done.',
 invalid_state:'The pharmacy cannot do that for this record in its current state, so nothing was changed. Check the details below.',
 not_authorized:'This account is not allowed to do that for this person, so nothing was changed.',
 not_found:'Mendwell no longer has that record, so nothing was changed.',
 invalid_arguments:'Mendwell did not accept those details, so nothing was changed. Check the form and try again.',
 request_not_pending:'That request is no longer pending, so nothing was changed.',
 quantity_not_allowed:'That quantity is not one this medicine comes in, so nothing was changed.',
 duplicate_request:'Mendwell already has the same request in progress, so nothing new was sent.',
 invalid_event:'Mendwell did not accept that update, so nothing was changed.',
 invalid_seed:'Mendwell’s records could not be loaded, so nothing was changed.',
 unknown_tool:'Mendwell does not offer that operation, so nothing was sent.',
 payment_failed:'The card was declined or has expired, so nothing was authorized.',
 confirmation_required:'This change still needs its confirmation.',
 confirmation_invalid:'The confirmation for this preview is no longer usable, so nothing was changed.'
};
const UNSURE=['unconfirmed','unconfirmed_pending','connection_lost'];
const ANSWER={made:'Your change was made.',refused:'Your change was not made.',unsure:'Your change is not confirmed.'};
const plainError=(code,plain,raw)=>{const v=plain?.[code];return (typeof v==='function'?v(raw||''):v)||FRIENDLY[code]||'Mendwell refused this, so nothing was changed.';};
const allowedQuantities=raw=>{const m=/quantities ([\d, ]+)/.exec(raw);return 'That quantity is not one this medicine comes in'+(m?'; it comes in '+m[1].trim().replace(/, (\d+)$/,' or $1'):'')+'. Nothing was changed.';};
const GRANT_REFUSALS=[
 [/is not after the current time/,'That end time has already passed, so nothing was changed. Choose a later end, or leave it empty for no end date.'],
 [/already gives this access with this expiry/,'This person already has exactly this access with the same end, so there is nothing to change.'],
 [/after the last supported time/,'That end date is later than Mendwell supports (the end of 2199), so nothing was changed. Choose an earlier date.'],
 [/belongs to another patient/,'That fill belongs to someone else, so it cannot be part of this access. Nothing was changed.'],
 [/has already ended/,'This access has already ended, so there is nothing to revoke. Press Refresh to see the current list.']
];
const grantRefusal=(kind,e)=>(kind==='grant'||kind==='revoke')&&e.code==='invalid_state'?coded('invalid_state',(GRANT_REFUSALS.find(([re])=>re.test(e.message||''))||[null,'Mendwell cannot make this access change in the current state of these records, so nothing was changed.'])[1]):e;
const NO_PERSON='No person with that ID is known to Mendwell, so nothing was done. Check the ID.';
const READS=new Set(['household.list','grants.list','cards.list','stores.list','rx.list','rx.get','fills.list','fills.get'].map(x=>'mendwell-pharmacy.'+x));
const nativeFetch=window.fetch.bind(window);
let tick=0;
window.fetch=async(url,init)=>{
 const at=++tick,r=await nativeFetch(url,init);
 if(url==='/api/tools'&&r?.ok)await seeTools(r,at);
 if(url!=='/api/call'||!r)return r;
 let body=null;
 try{body=typeof r.clone==='function'?await r.clone().json():typeof r.json==='function'?await r.json():null;}catch{body=null;}
 if(body?.version){const old=S.epoch;seeEpoch(body.version.epoch);if(old!=null&&S.epoch!==old)redraw();}
 if(r.ok&&body?.status==='ok')observe(init,body);
 await seeRead(r,init,body,at);
 if(!r.ok||typeof r.clone!=='function'||typeof Response!=='function'||!body?.status||['ok','committed','ready','stale_version','permission_denied'].includes(body.status))return r;
 if(!READS.has(JSON.parse(init?.body||'{}').name))return r;
 const message=['not_authorized','not_found'].includes(body.status)?'This record is not visible to this account.':'Mendwell refused to show its current state, so the page still shows what it last read. Press Refresh to try again.';
 return new Response(JSON.stringify({...body,message}),{status:r.status,statusText:r.statusText,headers:r.headers});
};
let UI=null,alone=null;
const ended=name=>(!!S.listed&&!S.listed.has(name))||!!S.reads.get(name)?.denied;
const can=(ui,name)=>ui.has(name)&&!ended(name);
const pair=(ui,kind)=>can(ui,FLOW[kind].preview)&&can(ui,FLOW[kind].confirm);
const unsure=()=>S.doubtAt>S.listedAt;
const redraw=()=>{if(UI&&S.version)UI.navigate(UI.section).catch(()=>{});};
async function seeTools(r,at){
 const body=typeof r.clone==='function'?await r.clone().json().catch(()=>null):null;
 if(!Array.isArray(body?.tools)||at<=S.listedAt)return;
 const before=S.listed;
 S.listed=new Set(body.tools.map(t=>t.name));S.listedAt=at;
 endTools();
 if(UI&&S.version&&before&&[...before].some(name=>!READS.has(name)&&!S.listed.has(name))){dropForms(UI);redraw();}
}
async function seeRead(r,init,body,at){
 let name;try{name=JSON.parse(init?.body||'{}').name;}catch{return;}
 const forbidden=r.status===403&&body?.error===NOT_PERMITTED;
 if(forbidden)S.doubtAt=++tick;
 if(!READS.has(name))return;
 if(r.ok&&['ok','permission_denied'].includes(body?.status)){
  if(at>(S.reads.get(name)?.at||0))S.reads.set(name,{at,denied:body.status!=='ok'});
 }else if(forbidden){
  const again=++tick,list=await nativeFetch('/api/tools').catch(()=>null);
  if(list?.ok)await seeTools(list,again);
 }else return;
 endTools();
 if(name===T.people&&ended(name))loadAlone();
}
const CLEAR={
 [T.people]:()=>{S.people=[];S.me=S.personId=null;},
 [T.grants]:()=>{S.grants=[];S.approvals=[];S.grantsAllowed=false;},
 [T.cards]:()=>{S.cards=[];},
 [T.stores]:()=>{S.stores=[];S.today=S.rxStock=S.fillStock=S.stock=null;},
 [T.rxs]:()=>{S.rxs=[];S.rx=S.rxId=S.rxStock=null;},
 [T.rx]:()=>{S.rx=S.rxs.find(r=>r.rx_id===S.rx?.rx_id)||null;},
 [T.fills]:()=>{S.fills=[];S.fill=S.fillId=S.planId=S.fillStock=null;},
 [T.fill]:()=>{S.fill=S.fills.find(f=>f.fill_id===S.fill?.fill_id)||null;}
};
const USES={access:[T.people,T.grants],grant:[T.people,T.grants,T.fills],collector:[T.people,T.grants,T.fills],store:[T.people,T.stores,T.fills],quantity:[T.people,T.fills],plan:[T.people,T.fills],
 prepay:[T.cards,T.fills],cash:[T.people,T.stores,T.fills],cancel:[T.people,T.fills],request:[T.people,T.stores,T.rxs,T.fills],renew:[T.people,T.rxs],fill:[T.people,T.fills],rx:[T.people,T.rxs]};
function endTools(){
 const now=new Set([...READS].filter(ended)),fresh=[...now].filter(name=>!S.gone.has(name)),lost=kind=>USES[kind].some(name=>fresh.includes(name));
 S.gone=now;
 if(!fresh.length)return;
 S.endedAt=++tick;S.removed++;
 if(!UI||!S.version)return;
 for(const name of fresh)CLEAR[name]();
 for(const k of [...Object.keys(S.drafts),...Object.keys(S.notes)])if(lost(kindOf(k))){delete S.drafts[k];delete S.notes[k];}
 if(S.open&&lost(kindOf(S.open)))S.open=null;
 if(S.ask&&lost(kindOf(S.ask.scope)))S.ask=null;
 for(const at of [S,S.shown])if(at.flow&&lost(at.flow.fillId?at.flow.kind:'access'))at.flow=null;
 if(S.error&&!S.error.neutral)S.error=lasting(S.error);
 if(S.flash&&!S.flashFor?.neutral)neutralFlash();
 if(S.unknown)S.unknown.quiet=true;
 dropForms(UI);closeLost();
 S.lost='The current policy no longer allows some of what this page showed, so the page removed it.';
 UI.navigate(UI.section).catch(()=>{});
}
function loadAlone(){
 if(!UI)return;
 const done=load(UI,true),mine=loads;
 alone=done.then(()=>UI.navigate(UI.section)).then(()=>{
  const status=document.getElementById('status');
  if(mine===loads&&status&&!S.busy){status.textContent=outcome()||LIMITED;status.dataset.error='true';}
  return true;
 },e=>{if(mine===loads)UI.error(e);return false;});
}
async function renew(ui){
 const before=alone;
 try{await ui.refresh();}
 catch(e){
  if(alone===before)throw e;
  let run,loaded;
  do{run=alone;loaded=await run;}while(run!==alone);
  if(!loaded)throw e;
 }
}
function observe(init,body){
 let req;try{req=JSON.parse(init?.body||'{}');}catch{return;}
 const args=req.arguments||{};
 if(req.name===T.people&&!Object.keys(args).length&&Array.isArray(body.people))dropLost(body.people);
 else if(req.name===T.grants&&args.patient_id===undefined&&Array.isArray(body.grants))dropPickups(body.grants);
}
function seeEpoch(e){
 if(typeof e!=='number')return;
 if(S.epoch==null||e<S.epoch){if(S.epoch==null)S.epoch=e;return;}
 if(e===S.epoch)return;
 S.epoch=e;
 const old=S.flow&&S.flow.epoch!==e,had=Object.keys(S.drafts).length||S.open||old||S.ask;
 S.drafts={};S.notes={};S.open=null;S.ask=null;if(old)S.flow=null;
 if(S.unknown&&S.unknown.request.expected_version.epoch!==e)S.unknown.reset=true;
 if(had)S.lost='Mendwell was reset or reloaded, so the forms and previews you had open were closed. Nothing from before was sent.';
}
const PAGE=5;
const S={version:null,me:null,people:[],grants:[],approvals:[],cards:[],stores:[],today:null,spot:null,rxs:[],fills:[],rx:null,fill:null,rxStock:null,fillStock:null,stock:null,
 section:null,personId:null,rxId:null,fillId:null,planId:null,storeId:null,drafts:{},notes:{},open:null,opened:null,past:false,epoch:null,selectFailed:false,ask:null,flow:null,flowRev:0,unknown:null,lost:null,error:null,flash:null,flashFor:null,flashSection:null,busy:false,stale:false,wrote:false,intent:0,removed:0,sending:null,goto:null,
 listed:null,listedAt:0,reads:new Map(),gone:new Set(),endedAt:0,doubtAt:0,waiting:false,shown:{unknown:null,flow:null},answer:null,who:'',rxWho:'',rxOnly:'',rxDrug:'',services:[],openNow:false,show:PAGE,filters:false,credits:false,photos:null,unseen:new Set(),miss:null,want:null,push:false,searchIn:null};
let loads=0;
const fmt=(iso,o)=>iso?new Intl.DateTimeFormat('en-US',{timeZone:TZ,...o}).format(new Date(iso)):'—';
const when=iso=>fmt(iso,{weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const zoned=when;
const clock=iso=>fmt(iso,{hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const soon=iso=>fmt(iso,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
const onDay=iso=>fmt(iso,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const dated=iso=>fmt(iso,{month:'short',day:'numeric',year:'numeric'});
const shortDay=iso=>fmt(iso,{month:'short',day:'numeric'});
const day=d=>d?new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(new Date(d+'T00:00:00Z')):'—';
const money=c=>c==null?'—':(c<0?'−':'')+'$'+(Math.abs(c)/100).toFixed(2);
const span=ms=>{const m=Math.round(ms/60000),d=Math.floor(m/1440),h=Math.floor(m%1440/60),r=m%60;return [d?d+' d':'',h?h+' h':'',r||(!d&&!h)?r+' min':''].filter(Boolean).join(' ');};
const twelve=t=>{const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM');};
const zoneName=()=>new Intl.DateTimeFormat('en-US',{timeZone:TZ,timeZoneName:'longGeneric'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||TZ;
const searchText=()=>(document.querySelector('.toolbar input[type=search]')?.value||'').trim().toLowerCase().slice(0,80);
const transport=e=>e instanceof TypeError&&/fetch|network|load failed/i.test(e.message);
const coded=(code,message)=>Object.assign(Error(message),{code,plainMessage:message});
const same=(a,b)=>!!a&&!!b&&a.epoch===b.epoch&&a.revision===b.revision;
const SECTIONS=[['home','Home'],['prescriptions','Prescriptions'],['fills','Fills'],['household','Household'],['plan','Plan requests'],['stores','Stores'],['account','Account']];
const ICONS={home:['M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z'],prescriptions:['M6 4h12v16H6z','M9 9h6M9 13h6M9 17h3'],fills:['M5 8.5h14l-1 11.5H6z','M9 8.5V7a3 3 0 0 1 6 0v1.5'],
 household:['M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z','M3.5 19.5c0-3.3 2.4-5.5 5.5-5.5s5.5 2.2 5.5 5.5','M15.5 5.3a3 3 0 0 1 0 5.5M17 14.3c2.2.6 3.5 2.6 3.5 5.2'],
 plan:['M5 5h14v14H5z','M8.5 12.5l2.5 2.5 4.5-5.5'],stores:['M12 21s6.5-6 6.5-11.2a6.5 6.5 0 0 0-13 0C5.5 15 12 21 12 21z','M12 12.2a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z'],account:['M12 12a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6z','M4.5 20.5c0-4 3.3-6.5 7.5-6.5s7.5 2.5 7.5 6.5'],back:['M15 5l-7 7 7 7'],check:['M5.5 12.5l4 4 9-9.5'],right:['M9 5l7 7-7 7'],
 pin:['M12 21s6.5-6 6.5-11.2a6.5 6.5 0 0 0-13 0C5.5 15 12 21 12 21z','M12 12.2a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z'],hold:['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z','M10 9v6M14 9v6'],
 clock:['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z','M12 7.5V12l3 2'],done:['M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z','M8.5 12.5l2.5 2.5 4.5-5.5'],alert:['M12 4.5 21 19.5H3z','M12 10v4M12 16.6v.3'],filters:['M4 7h16M7 12h10M10 17h4'],phone:['M8.4 4.5l2 4.3-2 1.6a11.5 11.5 0 0 0 5.2 5.2l1.6-2 4.3 2v2.6a1.8 1.8 0 0 1-2 1.8A14.6 14.6 0 0 1 4 6.5a1.8 1.8 0 0 1 1.8-2z']};
const SHAPES={round:['M32 9a23 23 0 1 0 0 46a23 23 0 1 0 0-46z'],oval:['M6 32a26 17 0 1 0 52 0a26 17 0 1 0-52 0z'],capsule:['M18 20h28a12 12 0 0 1 0 24H18a12 12 0 0 1 0-24z'],parts:['M32 20H18a12 12 0 0 0 0 24h14z','M32 20h14a12 12 0 0 1 0 24H32z']};
const FRONT=[['M5 56h54','front-ground'],['M9 24h46v32H9z','front-wall'],['M7 11h50v11H7z','front-sign'],['M29.5 13.5h5v2.5H37v5h-2.5v2.5h-5V21H27v-5h2.5z','front-cross'],['M6 22h52l-3 7H9z','front-awning'],['M13 34h12v11H13zM39 34h12v11H39z','front-window'],['M27 35h10v21H27z','front-door']];
const PACK=[['M15 20h34l3 36H12z','pack-bag'],['M15 20l3-8h28l3 8z','pack-fold'],['M22 30h20v18H22z','pack-label'],['M29.5 33h5v3.5H38v5h-3.5V45h-5v-3.5H26v-5h3.5z','pack-cross']];
const START=[['refill','#/refill','Refill a prescription','Choose one with fills left and request it',[['M17 14h22v8H17z','start-cap'],['M19 22h18c4 2 6 6 6 10v22H13V32c0-4 2-8 6-10z','start-bottle'],['M13 34h30v13H13z','start-paper'],['M18 39h12M18 43h8','start-line'],['M39 47a9.5 9.5 0 1 1 3 6.9','start-turn'],['M38.5 55.5l3.3-2 2.2 3.3','start-turn']]],
 ['prescriptions','#/prescriptions','Manage prescriptions','See fills left and past fills, or ask for a renewal',[['M14 12h36v44H14z','start-board'],['M19 19h26v32H19z','start-paper'],['M25 8h14v8H25z','start-cap'],['M24 27h9M24 34h16M24 41h16','start-line'],['M37 24.5h3v3h3v3h-3v3h-3v-3h-3v-3h3z','start-cross']]],
 ['people','#/household','Pickup people','See who may collect a fill, and give or end access',[['M22 31a8 8 0 1 0 0-16 8 8 0 0 0 0 16z','start-face'],['M7 54c0-10 6-17 15-17s15 7 15 17z','start-shirt'],['M38 34h18l2 20H36z','start-bag'],['M42 34v-3a5 5 0 0 1 10 0v3','start-turn'],['M45.5 39h3v3.5H52v3h-3.5V49h-3v-3.5H42v-3h3.5z','start-cross']]]];
const REFRESH=['M19.5 12a7.5 7.5 0 1 1-2.2-5.3','M19.5 4.5v4h-4'];
const SVG='http://www.w3.org/2000/svg';
function draw(size,paths,attrs){
 const svg=document.createElementNS(SVG,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 '+size+' '+size,'aria-hidden':'true',focusable:'false',...attrs}))svg.setAttribute(k,v);
 for(const [d,kind] of paths){const path=document.createElementNS(SVG,'path');path.setAttribute('d',d);if(kind)path.setAttribute('class',kind);svg.append(path);}
 return svg;
}
const icon=name=>draw(24,ICONS[name].map(d=>[d,null]),{class:'icon'});
const unavailable=text=>el('div',{class:'empty','data-unavailable':'true'},el('h3',{},'Not available'),el('p',{},text));

function parts(t){return Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:TZ,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(t)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));}
function offset(t){const p=parts(t);return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(t/1000)*1000;}
function zonedIso(date,time){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!/^\d{2}:\d{2}$/.test(time||''))return {error:'Enter both a date and a time for the end of access.'};
 const [y,m,d]=date.split('-').map(Number),[h,mi]=time.split(':').map(Number),want=Date.UTC(y,m-1,d,h,mi);
 const found=[...new Set([-1,0,1].map(k=>offset(want+k*86400000)))].map(o=>want-o).filter(t=>{const p=parts(t);return +p.year===y&&+p.month===m&&+p.day===d&&+p.hour===h&&+p.minute===mi;}).sort((a,b)=>a-b);
 if(!found.length)return {error:'There is no '+time+' on '+date+' in Eastern Time (the clocks change that night). Choose another time.'};
 const o=offset(found[0])/60000,a=Math.abs(o),pad=n=>String(n).padStart(2,'0');
 return {iso:date+'T'+time+':00'+(o<0?'-':'+')+pad(Math.floor(a/60))+':'+pad(a%60)};
}

const person=id=>S.people.find(p=>p.person_id===id);
const nameOf=id=>id==null?'—':person(id)?.name||(ended(T.people)?'someone':'a family member you do not have access to');
const optionName=id=>person(id)?.name||'Another family member (reference '+id+')';
const cap=t=>t?t[0].toUpperCase()+t.slice(1):t;
const powers=id=>person(id)?.powers||[];
const full=id=>powers(id).some(p=>p==='self'||p==='guardian');
const canRefill=id=>full(id)||powers(id).includes('refill');
const store=id=>S.stores.find(s=>s.store_id===id);
const storeName=id=>store(id)?.name||'Store not shown';
const rxOf=id=>S.rxs.find(r=>r.rx_id===id)||(S.rx?.rx_id===id?S.rx:null);
const plainName=name=>cap(name.replace(/ (calcium|hydrochloride|sodium|besylate|sulfate)$/i,''));
const drugName=d=>plainName(d.generic_name)+' '+d.strength.replace(/(\d) (?=[a-z])/gi,'$1');
const fillDrug=f=>{const r=f.rx_id&&rxOf(f.rx_id);return r?drugName(r.drug):'Prescription pickup';};
const drugWords=d=>[drugName(d),plainName(d.generic_name)+' '+d.strength,d.generic_name+' '+d.strength,d.form].join(' ');
const patientOf=f=>f?.view==='full'&&f.patient_id||null;
const holderOf=f=>{
 if(f.patient_id)return f.patient_id;
 const mine=S.grants.filter(g=>g.grantee_id===S.me&&g.scope==='pickup'&&g.state==='active');
 const exact=mine.find(g=>g.fill_id===f.fill_id);if(exact)return exact.patient_id;
 const all=[...new Set(mine.filter(g=>g.fill_id===null&&!canSee(g.patient_id)).map(g=>g.patient_id))];
 return all.length===1?all[0]:null;
};
const canSee=id=>full(id)||powers(id).includes('view');
const last=f=>f.timeline?.length?f.timeline[f.timeline.length-1].at:f.ready_at||null;
const fillTitle=f=>fillDrug(f)+(patientOf(f)?' · '+nameOf(patientOf(f)):'');
const activeFillOf=rx=>S.fills.find(f=>f.rx_id===rx.rx_id&&ACTIVE.includes(f.state));
function pickupOf(f){
 if(!f||!ACTIVE.includes(f.state))return 'past';
 if(f.view==='full'&&f.hold)return 'hold';
 return f.state==='ready'?(f.view==='full'?'ready':'unconfirmed'):f.state==='claim_rejected'?'attention':'progress';
}
function stateText(f){
 const k=pickupOf(f);
 return k==='ready'||k==='unconfirmed'?PICKUP[k]:k==='hold'?(f.state==='ready'?PICKUP.hold:STATE[f.state]+' · on hold'):STATE[f.state];
}
const fillBadge=f=>'Fill '+(pickupOf(f)==='hold'?'on hold':stateText(f).toLowerCase());
function mayCollect(f){
 if(!f||f.state!=='ready'||!S.me)return null;
 const mine=S.grantsAllowed&&UI&&can(UI,T.grants)?S.grants.filter(g=>g.grantee_id===S.me&&g.scope==='pickup'&&g.state==='active'):null;
 if(f.view!=='full')return !mine?'unknown':mine.some(g=>g.fill_id===f.fill_id||g.fill_id===null)?'covered':'no';
 if(f.patient_id===S.me)return 'own';
 if(powers(f.patient_id).includes('guardian'))return 'guardian';
 return !mine?'unknown':mine.some(g=>g.patient_id===f.patient_id&&(g.fill_id===null||g.fill_id===f.fill_id))?'pickup':'no';
}
const byDate=(a,b)=>(a.return_at?Date.parse(a.return_at):Infinity)-(b.return_at?Date.parse(b.return_at):Infinity)||(a.fill_id<b.fill_id?-1:1);
const byRecent=(a,b)=>Date.parse(last(b)||0)-Date.parse(last(a)||0)||(a.fill_id<b.fill_id?-1:1);
function payText(f,auth){
 const prepaid=auth?.state==='live'&&f.amount_due_cents!=null&&auth.amount_cents>=f.amount_due_cents;
 return f.amount_due_cents==null?'Set when the fill is ready':prepaid?money(auth.amount_cents)+', authorized, and charged at pickup':f.amount_due_cents===0?'Nothing':money(f.amount_due_cents)+(f.state==='ready'?' at pickup':'');
}
function labelFor(drug,facts){
 const l=drug&&Object.hasOwn(LABEL,drug.drug_id)?LABEL[drug.drug_id]:null;
 if(!l||l.name!==drug.generic_name||l.strength!==drug.strength||l.form!==drug.form)return null;
 if(facts&&(!facts.length||facts.some(x=>x.source.publisher!==LABELS.publisher||x.source.set_id!==l.set_id||x.source.version!==l.version||x.source.url!==l.link.url)))return null;
 return l;
}
function labelOfFill(f){
 if(f?.view!=='full'||!UI||!can(UI,T.rxs))return null;
 const r=rxOf(f.rx_id);
 return r&&r.drug.drug_id===f.drug_id?labelFor(r.drug):null;
}
const drawable=l=>!!l?.drawing&&!!SHAPES[l.drawing.shape]&&l.drawing.colors.length===(l.drawing.parts?.length===2&&l.drawing.shape==='capsule'?2:1);
function drawing(l,attrs={}){
 if(!drawable(l))return null;
 const two=l.drawing.colors.length===2,paths=two?SHAPES.parts:SHAPES[l.drawing.shape];
 return el('span',{class:'drawn-pic',...attrs},el('span',{class:'pic','data-drawing':l.drug_id},draw(64,paths.map((d,i)=>[d,'shape tone-'+l.drawing.colors[i].replace(/ /g,'-')]),{})),el('span',{},'Illustration only'));
}
const labelLink=(l,text,spoken)=>el('a',{href:l.link.url,target:'_blank',rel:'noopener noreferrer','aria-label':spoken||'See the current label for '+plainName(l.name)},text);
const CASH='The cash price is an estimate: this quantity at the average unit cost that Medicaid publishes, plus New York Medicaid’s dispensing fee.',cashNote=()=>muted(CASH,{'data-cash-note':''}),cashLine=f=>f.cash?'Cash price, an estimate from public price data':null;
const NOTE='note-list',phoneOnly=n=>{n.classList.add('phone-only');return n;};
const listNote=()=>el('p',{class:'pic-note page-note',id:NOTE,'data-page-note':'',hidden:''});
function pageNote(){
 const note=document.getElementById(NOTE);if(!note)return;
 const ids=[...new Set([...document.querySelectorAll('#records [data-drawing]')].filter(n=>!n.closest('[hidden]')).map(n=>n.dataset.drawing))];
 sources(note,ids.map(id=>LABEL[id]).filter(Boolean));
}
const drawingNote=(l,id)=>el('p',{class:'pic-note',id,'data-drawing-note':l.drug_id},'Drawn from the cited label, '+l.link.before,labelLink(l,l.link.linked),l.link.after+'. '+ONE);
function sources(note,ls){
 const word=l=>plainName(l.name),many=ls.length>1;
 note.hidden=!ls.length;
 note.replaceChildren(...(ls.length?[many?'Drawn from the cited labels: ':'Drawn from the cited label: ',...ls.flatMap((l,i)=>[i?', ':'',labelLink(l,word(l),word(l)+': see the current label'),' version '+l.version]),many?'. Links open the current labels. '+MANY:'. The link opens the current label. '+ONE]:[]));
}
function appearance(l){
 if(!l)return null;
 return el('section',{class:'appearance','data-appearance':l.drug_id},heading('Appearance in the cited label'),
  l.no_drawing_reason?el('p',{'data-no-drawing':''},l.no_drawing_reason):null,
  ...l.quotes.map(q=>el('blockquote',{'data-quote':''},el('p',{},q.text),el('small',{},'Section '+q.section))),
  l.note?el('p',{'data-label-note':''},l.note):null,
  ...l.product_data.map((x,i,all)=>el('blockquote',{'data-product':''},el('p',{},Object.entries(x.values).map(([k,v])=>k+': '+v).join(' · ')),el('small',{},'Product data'+(all.length>1?' '+(i+1)+' of '+all.length:'')))),
  drawable(l)?el('div',{class:'text-only','data-text-only':''},el('p',{},'Only in words, not in the drawing:'),el('ul',{},...l.text_only.map(k=>el('li',{},LABELS.text_only_reasons[k])))):null,
  el('p',{},LABELS.publisher+'. Quoted from version '+l.version+'. ',labelLink(l,'See the current label')),
  muted('Mendwell doesn’t record which manufacturer’s product a fill contains. The medication you get may look different. Don’t use this to identify a medication.'));
}
const byStreet=s=>s.address.startsWith(s.name+', '),placeLine=s=>byStreet(s)?s.address:s.name+', '+s.address,townLine=s=>byStreet(s)?s.address.slice(s.name.length+2):s.address;
const placeOf=id=>store(id)?placeLine(store(id)):'Store details not shown';
const stop=text=>text.replace(/\.?$/,'.');
const dayOf=t=>t&&Number.isInteger(t.day)&&t.day>=0&&t.day<=6&&/^\d{4}-\d{2}-\d{2}$/.test(t.date||'')?{day:t.day,date:t.date}:null;
const spansOn=(s,d)=>s.hours.filter(x=>x.day===d).sort((a,b)=>a.open<b.open?-1:a.open>b.open?1:0);
const gapsOn=(s,d)=>{const h=spansOn(s,d);return h.slice(1).map((x,i)=>[h[i].close,x.open]);};
const breaksOf=s=>{const days=WEEK.filter(d=>gapsOn(s,d).length),key=d=>JSON.stringify(gapsOn(s,d));return days.every(d=>key(d)===key(days[0]))?(days.length?gapsOn(s,days[0]):[]):null;};
const hoursOn=(s,d)=>{const h=spansOn(s,d),end=h[h.length-1];return !h.length?'Closed':!breaksOf(s)?h.map(x=>twelve(x.open)+' – '+twelve(x.close)).join(', '):h[0].open==='00:00'&&end.close==='00:00'?'Open 24 hours':twelve(h[0].open)+' – '+twelve(end.close);};
const lunchText=s=>{
 const b=breaksOf(s);if(!b||!b.length)return null;
 const whole=WEEK.filter(d=>spansOn(s,d).length===1).map(d=>WEEKDAY[d]);
 return (b.length===1?'Pharmacy closes for lunch from '+twelve(b[0][0])+' to '+twelve(b[0][1]):'Pharmacy closes from '+b.map(([x,y])=>twelve(x)+' to '+twelve(y)).join(' and from '))+(whole.length?', except on '+whole.join(', ').replace(/, (?=[^,]*$)/,' and '):'');
};
const storeTag=s=>el('span',{class:'tag'+(s.open_now?' open':'')},s.open_now?'Open now':'Closed now');
const phoneOf=s=>s.phone?el('span',{class:'phone','data-phone':s.store_id},s.phone):null;
const tagLine=s=>el('div',{class:'tag-line'},storeTag(s),phoneOf(s));
const LEAD=['In-store pickup','Immunizations'],leading=list=>[...LEAD.filter(x=>list.includes(x)),...list.filter(x=>!LEAD.includes(x))].slice(0,2);
const lunchLine=s=>{const t=lunchText(s);return t?el('p',{class:'lunch','data-lunch':s.store_id},t):null;};
const hoursHead=()=>el('h4',{class:'hours-head'},'Pharmacy hours');
const serviceRows=xs=>xs.map(x=>el('li',{},icon('check'),el('span',{},x)));
const todayTag=()=>el('span',{class:'today-tag'},'Today');
const todayAttrs=on=>on?{'data-today':'true','aria-current':'date'}:{};
function weekRows(s){
 const now=S.today?S.today.day:null,out=[];
 for(const d of WEEK){const t=hoursOn(s,d),prev=out[out.length-1];if(prev&&prev.text===t&&prev.last!==now&&d!==now)prev.last=d;else out.push({first:d,last:d,text:t});}
 return out.map(x=>({days:DAYS[x.first]+(x.last!==x.first?'–'+DAYS[x.last]:''),text:x.text,today:x.first===now}));
}
const week=(s,attrs={})=>el('dl',{class:'hours','data-week':s.store_id,...attrs},...weekRows(s).map(x=>el('div',{class:'hours-row',...todayAttrs(x.today)},el('dt',{},x.days,x.today?[' ',todayTag()]:null),el('dd',{},x.text))));
const todayLine=s=>S.today?el('p',{class:'today-hours','data-today-hours':String(S.today.day)},el('strong',{},'Pharmacy hours today: '),hoursOn(s,S.today.day)):null;
function detailsLink(ui,s,attrs={}){
 return el('a',{href:pathOf('stores',s.store_id),class:'text-link','data-action':'store-details','data-store-id':s.store_id,'aria-label':'Store details: '+s.name,...attrs,
  onclick:e=>{if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();openStore(ui,s.store_id);}},'Store details');
}
function storefront(name,attrs={}){
 return el('span',{class:'drawn-pic storefront',role:'img','aria-label':'Illustration only: a drawing of a Mendwell storefront, not a photo of '+name,...attrs},el('span',{class:'pic','data-storefront':''},draw(64,FRONT,{})),el('span',{'aria-hidden':'true'},'Illustration only'));
}
const outside=(url,text)=>/^https:\/\/[^\s]+$/.test(url||'')?el('a',{href:url,target:'_blank',rel:'noopener noreferrer'},text):text;
const licence=p=>outside(p.license_url,p.license_name||p.license);
const SHOWN={building:'The building at this address.',block:'Near this store.'},captionOf=p=>p.match==='area'?p.caption:SHOWN[p.match];
const photoFor=s=>(S.photos||[]).find(p=>p.id===s.store_id&&p.name===s.name);
const pictures=new Map();
function storePicture(s,where){
 const p=photoFor(s),drawn=()=>storefront(s.name,{class:'drawn-pic storefront '+where});
 if(!p||S.unseen.has(p.file))return drawn();
 const key=where+' '+p.file;let img=pictures.get(key);
 if(!img){
  img=el('img',{src:'/'+p.file,width:p.width,height:p.height,alt:p.alt});pictures.set(key,img);
  img.addEventListener('error',()=>{S.unseen.add(p.file);pictures.delete(key);img.closest('figure')?.replaceWith(drawn());});
 }
 return el('figure',{class:'store-photo '+where,'data-photo':s.store_id,'data-anchor':p.anchor},img,el('figcaption',{'data-credit':p.id},captionOf(p)+' Photo: '+(p.author||'author not named')+', ',licence(p),', ',outside(p.page_url,p.provider)));
}
async function readPhotos(){
 if(S.photos)return;
 try{const r=await nativeFetch('/PHOTOS.json'),list=r.ok?(await r.json()).photos:null;if(Array.isArray(list))S.photos=list.filter(p=>p.kind==='store'&&captionOf(p)&&/^[\w-]+\.jpg$/.test(p.file));}catch{}
}
const creditsLink=()=>S.stores.some(photoFor)?el('a',{href:'#/photo-credits'},'Photo credits'):null;
function creditsList(ui){
 if(!can(ui,T.stores))return unavailable(NO_STORES);
 const box=el('div',{'data-list':'credits',class:'credits'},heading('Photo credits'),el('p',{},'Mendwell is invented; the addresses, phone numbers, pharmacy hours and services of its stores are the published ones of a real chain’s stores. The people and shops named here have nothing to do with Mendwell, and a credit is no endorsement. The photos were cropped and scaled; a changed photo under a CC BY-SA licence is offered under the same licence.'));
 const used=S.stores.filter(photoFor),shown=used.filter(matchStore);
 if(shown.length)box.append(el('ul',{class:'credit-rows'},...shown.map(s=>{
  const p=photoFor(s);
  return el('li',{class:'card','data-credit-for':s.store_id},el('h4',{},el('a',{href:pathOf('stores',s.store_id)},s.name)),
   el('p',{},'“',outside(p.page_url,(p.title||p.file).replace(/^File:|\.\w{3,4}$/g,'')),'” by ',outside(p.author_url,p.author||'an author not named'),', ',licence(p),', from '+p.provider+'. '+p.alt),p.edits?muted('Changed: '+p.edits):null);
 })));
 else box.append(el('div',{class:'empty'},el('h3',{},used.length?'No stores found':'No photographs'),el('p',{},used.length?'Try a different search.':'The stores are shown with a drawing, so there are no photographs to credit.')));
 box.append(el('p',{},el('a',{class:'text-link',href:'#/stores'},'All stores')));
 return box;
}
function storeCard(ui,id,kicker){
 const s=store(id),head=(...rest)=>el('div',{class:'store-head'},icon('pin'),el('small',{},kicker),...rest);
 if(!s)return el('section',{class:'card store','data-store-card':id,id:'store-'+id,tabindex:'-1','aria-label':kicker},head(el('h3',{},'Store details not shown')),el('p',{class:'muted','data-store-unavailable':''},can(ui,T.stores)?'Store details are not available.':NO_STORES));
 return el('section',{class:'card store','data-store-card':id,'data-store':id,id:'store-'+id,tabindex:'-1','aria-label':kicker+': '+s.name},head(el('h3',{},s.name),el('p',{},townLine(s)),tagLine(s)),
  hoursHead(),lunchLine(s),week(s),el('small',{},'Eastern Time'),
  el('div',{class:'actions'},detailsLink(ui,s)));
}
const openStore=(ui,id)=>choose(ui,{storeId:id},'stores');
const wide=()=>matchMedia('(min-width: 761px)').matches;
function spotStore(ui,id){if(pageBusy()||S.spot===id)return;S.spot=id;ui.navigate(ui.section).then(()=>document.querySelector('[data-preview="'+id+'"]')?.focus({preventScroll:true})).catch(ui.error);}
const fits=(s,services,open)=>(!open||s.open_now)&&services.every(x=>s.services.includes(x));
function clearFilters(ui){
 return button('Clear filters',()=>{if(pageBusy())return;S.services=[];S.openNow=false;S.show=PAGE;ui.navigate(ui.section).then(()=>document.querySelector('[data-action=filters]')?.focus({preventScroll:true})).catch(ui.error);},{class:'link','data-action':'clear-filters'});
}
function filterPanel(ui,found,offered,active){
 const option=(value,text,on,services,open,set)=>{
  const n=found.filter(s=>fits(s,services,open)).length,box=el('input',{type:'checkbox',value,disabled:n||on?false:''});
  box.checked=on;
  box.addEventListener('change',()=>{
   if(pageBusy()){box.checked=on;return;}
   set(box.checked);S.show=PAGE;
   ui.navigate(ui.section).then(()=>([...document.querySelectorAll('#store-filters input')].find(x=>x.value===value&&!x.disabled)||document.querySelector('[data-action=filters]')).focus({preventScroll:true})).catch(ui.error);
  });
  return el('label',{class:'choice'},box,el('span',{},text+' ',el('span',{class:'muted','data-filter-count':String(n)},'('+n+')')));
 };
 return el('section',{class:'card store-filters',id:'store-filters','aria-label':'Filters',hidden:S.filters?false:''},
  option('open','Open now',S.openNow,S.services,true,on=>{S.openNow=on;}),
  el('fieldset',{},el('legend',{},'In-store services'),el('div',{class:'filter-list'},...offered.map(x=>option(x,x,S.services.includes(x),[...S.services,x],S.openNow,on=>{S.services=on?[...S.services,x]:S.services.filter(y=>y!==x);})))),
  active?el('div',{class:'actions'},clearFilters(ui)):null);
}
function storesList(ui){
 if(!can(ui,T.stores))return unavailable(NO_STORES);
 const open=can(ui,T.fills)?S.fills.filter(f=>ACTIVE.includes(f.state)):[],n=S.stores.length,text=searchText(),box=el('div',{'data-list':'stores',class:'stores-results'});
 if(!n){box.append(el('p',{class:'count','data-store-count':'0'},'No stores'),el('div',{class:'empty'},el('h3',{},'No stores'),el('p',{},'Mendwell lists no store.')));return box;}
 const offered=[...new Set(S.stores.flatMap(s=>s.services))].sort((a,b)=>a.localeCompare(b));
 S.services=offered.filter(x=>S.services.some(y=>y.toLowerCase()===x.toLowerCase()));
 const found=S.stores.filter(matchStore),all=found.filter(s=>fits(s,S.services,S.openNow)),k=all.length,active=S.services.length+(S.openNow?1:0),pages=x=>Math.max(1,Math.ceil(x/PAGE))*PAGE;
 S.show=Math.min(pages(S.show),pages(k));
 const shown=all.slice(0,S.show),rest=k-shown.length;
 box.append(el('div',{class:'store-bar'},k?el('p',{class:'count','data-store-count':String(k)},(k===n?n+(n===1?' store':' stores'):k+' of '+n+' stores'+(k===1?' matches':' match'))+(rest?' · showing '+shown.length:'')+' · pharmacy hours in Eastern Time'):null,
  el('div',{class:'actions'},button([icon('filters'),'Filters'+(active?' ('+active+')':'')],()=>{if(pageBusy())return;S.filters=!S.filters;ui.navigate(ui.section).then(()=>document.querySelector('[data-action=filters]')?.focus({preventScroll:true})).catch(ui.error);},{class:'filters-button','data-action':'filters','aria-expanded':String(S.filters),'aria-controls':'store-filters'}))),filterPanel(ui,found,offered,active));
 if(!k){
  box.append(el('div',{class:'empty','data-stores-empty':''},el('h3',{},'No stores found'),el('p',{},!active?'No store’s name, street, town or ZIP code matches the search. Try a different search.':text?'No store matches both the search and the filters.':'No store matches these filters.'),active&&!S.filters?el('div',{class:'actions'},clearFilters(ui)):null));
  return box;
 }
 const spot=shown.find(s=>s.store_id===S.spot)||shown[0],at=shown.indexOf(spot),column=el('ol',{class:'store-column','aria-label':'Stores found'});
 shown.forEach((s,i)=>{
  const here=open.filter(f=>f.store_id===s.store_id),ready=here.filter(f=>pickupOf(f)==='ready').length,on=s===spot,more=s.services.length-2;
  column.append(el('li',{},el('section',{class:'card store result'+(on?' spot':''),'data-store-card':s.store_id,'data-store':s.store_id,'data-spot':String(on),'aria-label':s.name,onclick:e=>{if(wide()&&!e.target.closest('a,button'))spotStore(ui,s.store_id);}},
   el('div',{class:'store-head'},el('span',{class:'marker','aria-hidden':'true'},String(i+1)),
    el('h3',{},el('button',{type:'button',class:'pick','data-action':'preview-store','data-preview':s.store_id,'aria-pressed':String(on),'aria-controls':'store-preview',onclick:()=>spotStore(ui,s.store_id)},s.name),el('span',{class:'pick-plain'},s.name)),
    el('p',{},townLine(s)),tagLine(s)),
   todayLine(s),lunchLine(s),
   s.services.length?el('div',{class:'services-line'},el('ul',{class:'services','data-services':s.store_id,'aria-label':'Services at '+s.name},...serviceRows(leading(s.services))),more>0?el('span',{class:'muted','data-more-services':String(more)},'+'+more+' more'):null):null,
   here.length?el('p',{class:'store-fills','data-store-fills':String(here.length)},here.length+(here.length===1?' open fill':' open fills')+' here'+(ready?', '+ready+' ready to collect':'')):null,
   el('div',{class:'actions'},detailsLink(ui,s)))));
 });
 const next=()=>{
  if(pageBusy())return;
  const first=all[shown.length].store_id;S.show+=PAGE;
  ui.navigate(ui.section).then(()=>{const card=document.querySelector('[data-list=stores] [data-store-card="'+first+'"]');card?.querySelector(wide()?'.pick':'[data-store-id]').focus({preventScroll:true});card?.scrollIntoView({block:'nearest'});}).catch(ui.error);
 };
 const credits=creditsLink();
 box.append(el('div',{class:'locator'},el('div',{class:'store-found'},column,rest?el('div',{class:'actions'},button('Show next '+Math.min(PAGE,rest)+' locations',next,{'data-action':'more-stores'})):null,credits?el('p',{class:'muted'},credits):null),
  el('aside',{class:'card store-preview',id:'store-preview','data-store-preview':spot.store_id,'aria-label':'Store '+(at+1)+': '+spot.name},
   storePicture(spot,'in-preview'),el('div',{class:'store-head preview-head'},el('span',{class:'marker','aria-hidden':'true'},String(at+1)),el('h3',{},spot.name),el('p',{},townLine(spot)),tagLine(spot)),
   el('div',{class:'preview-hours'},heading('Pharmacy hours'),lunchLine(spot),week(spot),el('small',{},'Eastern Time')),
   el('div',{class:'actions'},detailsLink(ui,spot,{'data-action':'preview-details','data-store-id':false})))));
 return box;
}
function hereForm(ui,kind,id,storeId){
 if(pageBusy())return;
 const key=kind+':'+id,r=kind==='request'?S.rxs.find(x=>x.rx_id===id):null;
 if(!formAllowed(ui,key))return;
 S.drafts[key]={...(r?{quantity:S.drafts[key]?.quantity??String(r.quantity)}:{}),store:storeId,stamp:stampOf(key),dirty:true,conflict:false};delete S.notes[key];
 choose(ui,r?{rxId:id}:{fillId:id},r?'prescriptions':'fills',key).then(()=>{if(S.open===key)focusForm(key,true);});
}
function requestHere(ui,s){
 if(!can(ui,T.rxs))return [muted(NO_RX,{'data-here-none':'request'})];
 if(!can(ui,T.fills))return [muted(NO_REFILL,{'data-here-none':'request'})];
 if(!can(ui,T.request))return [muted('Requesting a fill is not allowed by the current policy.',{'data-here-none':'request'})];
 const list=S.rxs.filter(r=>rxOffers(ui,r).has('request')).sort((a,b)=>a.drug.generic_name.localeCompare(b.drug.generic_name)||(a.rx_id<b.rx_id?-1:1));
 if(!list.length)return [muted('No prescription can be requested now. A prescription needs fills left and no fill in progress.',{'data-here-none':'request'})];
 return list.map(r=>el('div',{class:'record here','data-request-here':r.rx_id},el('span',{class:'record-title'},drugName(r.drug)),el('span',{class:'record-subtitle'},nameOf(r.patient_id)+' · '+r.fills_remaining+' of '+r.fills_authorized+' fills left'),
  el('div',{class:'actions'},button('Request a fill here',()=>hereForm(ui,'request',r.rx_id,s.store_id),{'data-action':'request-here','aria-label':'Request a fill of '+plainName(r.drug.generic_name)+' for '+nameOf(r.patient_id)+' at '+s.name}))));
}
function moveHere(ui,s){
 if(!can(ui,T.fills))return [muted('Fills are not allowed by the current policy.',{'data-here-none':'move'})];
 if(!can(ui,T.store))return [muted('Moving a fill is not allowed by the current policy.',{'data-here-none':'move'})];
 const list=S.fills.filter(f=>f.store_id!==s.store_id&&fillOffers(ui,f).has('store')&&(targets(f)||[]).some(x=>x.store_id===s.store_id)).sort(byRecent);
 if(!list.length)return [muted('No fill can be moved here now. A fill can be moved while it is in pharmacist review, waiting for stock, rejected by the drug plan or waiting for the plan’s decision, unless it is on hold; a fill waiting for stock moves only to a store that has its medicine in stock.',{'data-here-none':'move'})];
 return [...list.map(f=>el('div',{class:'record here','data-move-here':f.fill_id},el('span',{class:'record-title'},fillTitle(f)),el('span',{class:'record-subtitle'},stateText(f)+' · now at '+storeName(f.store_id)),
  el('div',{class:'actions'},button('Move here',()=>hereForm(ui,'store',f.fill_id,s.store_id),{'data-action':'move-here','aria-label':'Move the '+fillDrug(f)+' fill to '+s.name})))),list.some(f=>f.state==='waiting_stock')?muted(STOCK_NOTE,{'data-stock-note':''}):null];
}
function storeView(ui){
 if(!can(ui,T.stores))return el('article',{},unavailable(NO_STORES));
 const s=store(S.storeId);if(!s)return el('div',{class:'empty'},el('h3',{},'No store selected'),el('p',{},'Choose a store.'));
 if(!matchStore(s))return el('div',{class:'empty','data-search-empty':'true'},el('h3',{},'Not in the search results'),el('p',{},'The store you had open does not match the search. Choose one from the list.'));
 const days=WEEK.map(d=>{const now=S.today?.day===d;return el('div',{class:'metadata-line'+(now?' today':''),'data-day':String(d),...todayAttrs(now)},el('span',{},WEEKDAY[d]),el('strong',{},hoursOn(s,d)),now?todayTag():null);});
 const here=can(ui,T.fills)?S.fills.filter(f=>f.store_id===s.store_id&&ACTIVE.includes(f.state)).sort(byRecent):[];
 return el('article',{class:'store-page','data-store-page':s.store_id},
  el('div',{class:'store-front'},storePicture(s,'across'),el('div',{class:'store-cards'},
   el('div',{class:'card store-main','data-store-top':''},el('span',{class:'kicker','data-store-number':s.store_number||''},s.store_number?'Store ID: #'+s.store_number:'Store'),title(placeLine(s),{'data-store-address':''}),el('div',{class:'tags'},storeTag(s)),s.phone?el('p',{class:'phone-line'},icon('phone'),phoneOf(s)):null,todayLine(s),lunchLine(s),
    heading('In-store services'),s.services.length?el('ul',{class:'service-list','data-service-list':s.store_id,'aria-label':'In-store services'},...serviceRows(s.services)):muted('This store lists no in-store services.',{'data-service-list':s.store_id}),
    heading('Request a fill here'),...requestHere(ui,s),heading('Move a fill here'),...moveHere(ui,s)),
   el('section',{class:'card get-started','data-get-started':'','aria-label':'Get started'},heading('Get started'),...START.map(([id,href,head,line,paths])=>el('a',{class:'start-card',href,'data-start':id},draw(64,paths,{class:'start-pic'}),el('span',{},el('strong',{},head),el('small',{},line)),icon('right')))))),
  el('section',{class:'card store-week','aria-label':'Pharmacy hours'},heading('Pharmacy hours'),el('div',{class:'week','data-hours':''},...days),muted('Eastern Time. Pickups and pharmacist reviews follow these hours.')),
  el('div',{class:'card rest'},heading('Your open fills here'),!can(ui,T.fills)?muted('Fills are not allowed by the current policy.'):here.length?here.map(f=>row({'data-fill-id':f.fill_id,'data-state':f.state},()=>choose(ui,{fillId:f.fill_id},'fills'),fillTitle(f),stateText(f),last(f)?when(last(f)):null)):muted('No open fills at this store.')));
}
function toStore(id){const n=document.getElementById('store-'+id);if(!n)return;n.scrollIntoView({block:'start'});n.focus({preventScroll:true});}
function bandOf(f){
 const k=pickupOf(f),place=placeOf(f.store_id);
 if(k==='ready')return ['ok','fills',PICKUP.ready,f.return_at?'Collect by '+soon(f.return_at):'Ready since '+soon(f.ready_at),place];
 if(k==='unconfirmed')return ['info','fills','Pickup access doesn’t show holds',PICKUP.unconfirmed,place];
 if(k==='hold')return ['hold','hold',f.state==='ready'?'Cannot be collected yet':STATE[f.state],'On hold for a pharmacist check',place];
 if(k==='attention')return ['bad','alert',STATE.claim_rejected,f.view!=='full'?'Pickup access doesn’t show the reason':f.resubmission_due_at?'Resubmission to the plan scheduled for '+onDay(f.resubmission_due_at):f.claim?cap(REASON[f.claim.reason])+(f.claim.eligible_on?'. Earliest date to resubmit: '+day(f.claim.eligible_on):''):'See the details',place];
 if(k==='progress')return ['wait','clock',PICKUP.progress,STATE[f.state]+(f.state==='requested'&&f.review_due_at?', due '+soon(f.review_due_at):''),place];
 return ['past',f.state==='collected'?'done':'fills',STATE[f.state],last(f)?soon(last(f)):'Closed',place];
}
const bandBox=([tone,symbol,small,main,place])=>el('div',{class:'band '+tone,'data-band':''},icon(symbol),el('span',{class:'band-text'},el('small',{},small),el('strong',{},main),el('span',{},place)));
const viewScope=()=>S.section==='household'?'person:'+S.personId:S.fill?'fill:'+S.fill.fill_id:null;
const FILL_FORMS=['quantity','store','plan','prepay','collector'],RX_FORMS=['request','renew'],BOUND=['quantity','store','plan','collector','request','renew'];
const FORM_NAME={grant:'grant',request:'request',renew:'renewal',quantity:'quantity',store:'store',plan:'plan',prepay:'prepay',collector:'collector'};
const kindOf=k=>k.slice(0,k.indexOf(':'));
const liveAuth=f=>f.authorization?.state==='live'||f.own_authorization?.state==='live';
function fillOffers(ui,f){
 const o=new Set();if(!f||!ACTIVE.includes(f.state))return o;
 const write=f.view!=='logistics'&&canRefill(f.patient_id),reason=f.claim?.reason,held=!!f.hold;
 if(write&&!held&&(f.state==='requested'||(f.state==='claim_rejected'&&reason==='quantity_limit'))&&can(ui,T.quantity))o.add('quantity');
 if(write&&f.state==='claim_rejected'&&reason==='refill_too_soon'&&!f.resubmission_due_at&&can(ui,T.wait))o.add('wait');
 if(write&&f.state==='claim_rejected'&&ASK[reason]&&can(ui,T.planCreate))o.add('plan');
 if(write&&f.state==='pending_plan_decision'&&f.plan_request?.state==='pending'&&can(ui,T.planWithdraw))o.add('withdraw-plan');
 if(write&&!held&&f.state==='claim_rejected'&&pair(ui,'cash'))o.add('cash');
 if(write&&!held&&['requested','waiting_stock','claim_rejected','pending_plan_decision'].includes(f.state)&&can(ui,T.store))o.add('store');
 if(!held&&f.state==='ready'&&f.amount_due_cents>0&&!liveAuth(f)&&pair(ui,'prepay')&&S.cards.length)o.add('prepay');
 if(write&&f.state==='ready'&&can(ui,T.collector))o.add('collector');
 if(write&&pair(ui,'cancel'))o.add('cancel');
 return o;
}
function rxOffers(ui,r){
 const o=new Set();if(!r||!canRefill(r.patient_id))return o;
 const pending=r.renewals.some(x=>x.state==='pending');
 if(r.state==='active'&&r.fills_remaining>0&&can(ui,T.fills)&&!activeFillOf(r)&&can(ui,T.request))o.add('request');
 if(r.state!=='superseded'&&(r.fills_remaining===0||r.state==='expired')&&!pending&&can(ui,T.renew))o.add('renew');
 if(pending&&can(ui,T.renewWithdraw))o.add('withdraw-renewal');
 return o;
}
function formAllowed(ui,key){
 const kind=kindOf(key),id=keyId(key);
 if(FILL_FORMS.includes(kind)){const f=S.fills.find(x=>x.fill_id===id);return fillOffers(ui,f).has(kind)&&(kind!=='store'||pickable(ui,f));}
 if(RX_FORMS.includes(kind))return rxOffers(ui,S.rxs.find(x=>x.rx_id===id)).has(kind)&&(kind!=='request'||pickable(ui));
 if(kind==='grant')return full(id)&&!!S.grantsAllowed&&pair(ui,'grant');
 return false;
}
function stampOf(key){
 const kind=kindOf(key),id=keyId(key);
 if(FILL_FORMS.includes(kind)){const f=S.fills.find(x=>x.fill_id===id);return f?JSON.stringify({...f,approvals:null}):'';}
 if(RX_FORMS.includes(kind)){const r=S.rxs.find(x=>x.rx_id===id);return r?JSON.stringify(r):'';}
 return '';
}
function visibleTarget(t){
 if(t.fillId){const f=S.fills.find(x=>x.fill_id===t.fillId);return !!f&&(t.need==='pickup'||(f.view==='full'&&(ended(T.people)||canRefill(f.patient_id))));}
 if(t.rxId){const r=S.rxs.find(x=>x.rx_id===t.rxId);return !!r&&(ended(T.people)||canRefill(r.patient_id));}
 return t.personId?ended(T.people)||full(t.personId):true;
}
function guardUnknown(){
 const u=S.unknown;if(!u||u.hidden||!u.target)return;
 if(!visibleTarget(u.target)){u.hidden=true;u.label='make a change to records this account can no longer see or change';if(S.error?.scope==='unknown'&&!S.error.neutral)S.error=null;}
}
const scopeOf=t=>t.fillId?'fill:'+t.fillId:t.rxId?'rx:'+t.rxId:'person:'+t.personId;
function kept(ui,scope){
 const id=keyId(scope);
 if(scope.startsWith('fill:'))return can(ui,T.fills)&&S.fills.some(f=>f.fill_id===id);
 if(scope.startsWith('rx:'))return can(ui,T.rxs)&&S.rxs.some(r=>r.rx_id===id);
 return can(ui,T.grants)&&!!person(id);
}
function standing(ui,m){
 if(m.neutral)return 'kept';
 if(!m.about.every(scope=>kept(ui,scope)))return 'gone';
 return m.epoch===S.epoch||S.version?.epoch===S.epoch?'kept':'unknown';
}
const lasting=e=>e.scope==='unknown'?neutralError(S.unknown||UNSURE.includes(e.code)?'unsure':'refused',e.code):null;
const neutralError=(result,code)=>({scope:'unknown',code:UNSURE.includes(code)?code:'access_changed',message:ANSWER[result],neutral:true});
function neutralFlash(){S.flash=ANSWER.made;S.flashFor={neutral:true};}
function dropAnswer(){if(!S.error?.neutral)S.error=null;if(!S.flashFor?.neutral)S.flash=null;}
function tidy(ui){
 if(S.error&&standing(ui,S.error)==='gone')S.error=lasting(S.error);
 if(S.flash&&standing(ui,S.flashFor)==='gone')neutralFlash();
}
function showNeutral(a,known){
 S.flash=S.error=null;S.flashSection=a.origin;
 if(a.result==='made')neutralFlash();
 else S.error=a.code==='reset'&&!known?a.error:neutralError(a.result||'refused',a.result==='unsure'?a.code:null);
}
function reveal(ui,listedAt){
 const u=S.unknown,a=S.answer,waiting=S.waiting;
 if(u&&!u.checked&&listedAt>u.at){u.checked=true;u.quiet=u.quiet||accessEnded(ui,u.sent);}
 if(!a||listedAt<=a.at||unsure())return;
 S.answer=null;S.waiting=false;
 if(accessEnded(ui,a.sent)){
  S.flash=S.error=null;
  if(a.result||!waiting||!S.flow)showNeutral(a,true);
  return;
 }
 if(a.flow&&a.flow.epoch===S.epoch&&flowAllowed(ui,a.flow))S.flow=a.flow;
 S.error=a.error;S.flash=a.flash;S.flashFor=a.flashFor;
 S.goto=a.live&&a.goto&&kept(ui,'fill:'+a.goto)?a.goto:null;S.flashSection=S.goto?'fills':a.origin;
}
function unchecked(){
 const a=S.answer,old=S.shown.flow;
 S.waiting=false;
 if(S.flow&&S.flow!==old){a.flow=S.flow;S.flow=old&&old.epoch===S.epoch&&flowAllowed(UI,old)?old:null;}
 showNeutral(a,accessEnded(UI,a.sent));
}
function moveOn(){S.error=S.flash=S.answer=null;}
const quiet=(ui,u)=>!!u.quiet||!u.checked||S.waiting||(!u.hidden&&!!u.target&&!kept(ui,scopeOf(u.target)));
const unknownLabel=(ui,u)=>quiet(ui,u)?'make a change':labelOf(u.label);
const retryable=(ui,u)=>!u.hidden&&!u.reset&&can(ui,u.name);
const reach=ui=>new Set([...[...READS].filter(name=>can(ui,name)),...S.people.flatMap(p=>p.powers.map(x=>p.person_id+' '+x)),...S.grants.filter(g=>g.grantee_id===S.me&&g.state==='active').map(g=>g.grant_id),
 ...S.rxs.map(r=>r.rx_id),...S.fills.map(f=>f.fill_id+' '+f.view),...S.stores.map(s=>s.store_id),...S.cards.map(c=>c.card_id)]);
function accessEnded(ui,sent){
 if(sent.quiet||S.removed!==sent.removed)return true;
 const now=reach(ui);
 return [...sent.reach].some(x=>!now.has(x));
}
function leaveUnanswered(ui,u){
 S.unknown={...u,hidden:false,quiet:accessEnded(ui,S.sending),checked:false,at:++tick,sent:S.sending};
 if(S.unknown.quiet)guardUnknown();
}
const flowAllowed=(ui,f)=>f.fillId?fillOffers(ui,S.fills.find(x=>x.fill_id===f.fillId)).has(f.kind):full(f.patientId)&&!!S.grantsAllowed&&pair(ui,'grant');

async function read(ui,name,args){
 if(!ui.has(name)||(S.listed&&!S.listed.has(name)))return {value:null,version:null,denied:'policy'};
 try{const r=await ui.call(name,args);return {value:r,version:r.version};}
 catch(e){if(ended(name))return {value:null,version:null,denied:'policy'};if(['not_authorized','not_found'].includes(e.code))return {value:null,version:null,denied:e.code,message:e.message};throw e;}
}
const keyId=k=>k.slice(k.indexOf(':')+1);
function forget(ui,kind,id,message){
 S.removed++;
 const record=kind==='fill'?(S.fill?.fill_id===id?S.fill:S.fills.find(f=>f.fill_id===id)):(S.rx?.rx_id===id?S.rx:S.rxs.find(r=>r.rx_id===id));
 const pid=record?holderOf(record):null,keep=pid&&full(pid);
 const gone=x=>(kind==='fill'?x.fill_id===id:x.rx_id===id)||(!keep&&pid&&holderOf(x)===pid);
 const ids=new Set([id,...S.fills.filter(gone).map(f=>f.fill_id),...S.rxs.filter(gone).map(r=>r.rx_id),...(pid&&!keep?[pid]:[])]);
 S.fills=S.fills.filter(f=>!gone(f));S.rxs=S.rxs.filter(r=>!gone(r));
 if(!keep&&pid)S.people=S.people.filter(p=>p.person_id!==pid);
 if(S.fill&&gone(S.fill)){S.fill=null;S.fillId=null;S.fillStock=null;}
 if(S.rx&&gone(S.rx)){S.rx=null;S.rxId=null;S.rxStock=null;}
 if(kind==='fill'&&S.fillId===id){S.fillId=null;S.fill=null;}
 if(S.planId&&ids.has(S.planId))S.planId=null;
 if(S.opened&&ids.has(S.opened.id))S.opened=null;
 if(S.ask&&ids.has(keyId(S.ask.scope)))S.ask=null;
 if(kind==='rx'&&S.rxId===id){S.rxId=null;S.rx=null;}
 for(const k of Object.keys(S.drafts))if(ids.has(keyId(k)))delete S.drafts[k];
 if(S.flow&&(ids.has(S.flow.fillId)||(!keep&&pid&&S.flow.patientId===pid)))S.flow=null;
 if(S.open&&ids.has(keyId(S.open)))S.open=null;
 for(const k of Object.keys(S.notes))if(ids.has(keyId(k)))delete S.notes[k];
 if(pid&&!keep)dropAnswer();
 guardUnknown();
 S.lost=(kind==='fill'?'That fill':'That prescription')+' is no longer visible to this account, so the page removed it'+(pid&&!keep?' together with the other records of the person who shared it':'')+'.';
 S.intent++;
 ui.navigate(ui.section).catch(ui.error);
}
function dropLost(roster){
 const now=new Set(roster.filter(p=>p.powers.some(x=>x!=='pickup')).map(p=>p.person_id));
 purge(S.people.filter(p=>p.powers.some(x=>x!=='pickup')&&!now.has(p.person_id)).map(p=>p.person_id),[]);
}
function dropPickups(grants){
 if(!S.me)return;
 const live=list=>list.filter(g=>g.grantee_id===S.me&&g.scope==='pickup'&&g.state==='active'),mine=live(grants);
 const wideEnded=live(S.grants).some(g=>g.fill_id===null&&!mine.some(x=>x.grant_id===g.grant_id));
 const covered=f=>{const pid=holderOf(f);return mine.some(g=>g.fill_id===f.fill_id||(g.fill_id===null&&(pid===null?!wideEnded:g.patient_id===pid)));};
 purge([],[...S.fills,...(S.fill?[S.fill]:[])].filter(f=>f.view==='logistics'&&!covered(f)).map(f=>f.fill_id));
}
function purge(lost,pickups){
 if(!lost.length&&!pickups.length)return;
 S.removed++;
 const gone=x=>lost.includes(holderOf(x))||pickups.includes(x.fill_id),ids=new Set([...lost,...pickups,...S.fills.filter(gone).map(f=>f.fill_id),...S.rxs.filter(gone).map(r=>r.rx_id)]);
 S.fills=S.fills.filter(f=>!gone(f));S.rxs=S.rxs.filter(r=>!gone(r));S.people=S.people.filter(p=>!lost.includes(p.person_id));
 if(S.fill&&ids.has(S.fill.fill_id)){S.fill=null;S.fillStock=null;}
 if(S.rx&&ids.has(S.rx.rx_id)){S.rx=null;S.rxStock=null;}
 if(S.planId&&ids.has(S.planId))S.planId=null;
 for(const k of Object.keys(S.drafts))if(ids.has(keyId(k)))delete S.drafts[k];
 for(const k of Object.keys(S.notes))if(ids.has(keyId(k)))delete S.notes[k];
 if(S.open&&ids.has(keyId(S.open)))S.open=null;
 if(S.ask&&ids.has(keyId(S.ask.scope)))S.ask=null;
 if(S.flow&&(ids.has(S.flow.fillId)||lost.includes(S.flow.patientId)))S.flow=null;
 dropAnswer();
 if(S.unknown&&S.unknown.target?.need!=='pickup')guardUnknown();
 S.lost='Access to another person’s records ended, so the page removed what it showed of them.';
 if(UI)UI.navigate(UI.section).catch(()=>{});
}
async function allStores(get,args={}){
 const stores=[];let page;
 do{page=await get({...args,limit:50,offset:stores.length});if(!page)return null;stores.push(...page.stores);}while(page.stores.length&&stores.length<page.total);
 return {...page,stores};
}
async function readOnce(ui,own){
 if(S.miss)aim(S.miss);
 const N={versions:[]},take=r=>{if(r.version)N.versions.push(r.version);return r.value;},stores=args=>allStores(async a=>take(await read(ui,T.stores,a)),args);
 const listed=own?{value:null,version:null,denied:'policy'}:await read(ui,T.people,{});
 if(listed.denied&&listed.denied!=='policy')throw coded(listed.denied,listed.message);
 N.people=take(listed)?.people||[];
 if(listed.value)dropLost(N.people);
 const g=take(await read(ui,T.grants,{}));N.grants=g?.grants||[];N.approvals=g?.approvals||[];N.grantsAllowed=!!g;
 if(g)dropPickups(N.grants);
 N.cards=take(await read(ui,T.cards,{}))?.cards||[];
 const shops=await stores();N.stores=shops?.stores||[];N.today=dayOf(shops?.today);
 N.rxs=take(await read(ui,T.rxs,{}))?.prescriptions||[];
 N.fills=take(await read(ui,T.fills,{}))?.fills||[];
 N.rxId=S.rxId&&N.rxs.some(r=>r.rx_id===S.rxId)?S.rxId:null;
 if(S.rxId&&!N.rxId&&S.rxs.some(r=>r.rx_id===S.rxId))forget(ui,'rx',S.rxId,null);
 N.rxId=N.rxId||N.rxs.find(r=>r.state==='active')?.rx_id||N.rxs[0]?.rx_id||null;
 N.fillId=S.fillId&&N.fills.some(f=>f.fill_id===S.fillId)?S.fillId:null;
 if(S.fillId&&!N.fillId&&S.fills.some(f=>f.fill_id===S.fillId))forget(ui,'fill',S.fillId,null);
 N.fillId=N.fillId||N.fills.find(f=>f.state==='claim_rejected')?.fill_id||N.fills.find(f=>ACTIVE.includes(f.state))?.fill_id||N.fills[0]?.fill_id||null;
 N.planId=S.planId&&N.fills.some(f=>f.fill_id===S.planId&&f.plan_request)?S.planId:null;
 if(S.planId&&!N.planId&&!N.fills.some(f=>f.fill_id===S.planId)&&S.fills.some(f=>f.fill_id===S.planId))forget(ui,'fill',S.planId,null);
 N.rx=null;N.fill=null;N.rxStock=null;N.fillStock=null;
 const want=S.section==='plan'?N.planId:N.fillId;
 if(N.rxId){const r=await read(ui,T.rx,{rx_id:N.rxId});if(r.denied&&r.denied!=='policy'){forget(ui,'rx',N.rxId,r.message);N.denied=true;return N;}N.rx=take(r)?.prescription||N.rxs.find(x=>x.rx_id===N.rxId)||null;}
 if(want){const r=await read(ui,T.fill,{fill_id:want});if(r.denied&&r.denied!=='policy'){forget(ui,'fill',want,r.message);N.denied=true;return N;}N.fill=take(r)?.fill||N.fills.find(x=>x.fill_id===want)||null;}
 if(N.rx&&N.rx.state==='active'){const s=await stores({drug_id:N.rx.drug.drug_id});N.rxStock=s?.stores||null;}
 if(N.fill?.view==='full'&&['requested','waiting_stock','claim_rejected','pending_plan_decision'].includes(N.fill.state)){const s=await stores({drug_id:N.fill.drug_id});N.fillStock=s?.stores||null;}
 N.stock=null;
 if(S.opened?.section==='stores'&&S.storeId){N.stock={};for(const d of waiting(N.fills)){const s=await stores({drug_id:d});N.stock[d]=s?.stores||null;}}
 return N;
}
async function load(ui,own=false){
 UI=ui;
 const seq=++loads,intent=S.intent,listedAt=S.listedAt;S.section=ui.section;
 try{
  await readPhotos();
  for(let attempt=0;attempt<3;attempt++){
   const began=++tick,N=await readOnce(ui,own);
   if(seq!==loads)return {};
   if(began<S.endedAt||N.denied||!N.versions.every(v=>same(v,N.versions[0])))continue;
   if(intent!==S.intent&&!S.lost)return {};
   apply(N,ui,listedAt);return {};
  }
  throw coded('inconsistent','Mendwell kept changing while the page was reading it. Press Refresh to see one consistent view.');
 }finally{if(seq===loads)closeLost();}
}
function apply(N,ui,listedAt){
 const version=N.versions[0]||S.version,before=new Set(S.people.filter(p=>p.powers.some(x=>x!=='pickup')).map(p=>p.person_id));
 const reset=S.version&&S.version.epoch!==version.epoch;
 for(const k of ['people','grants','approvals','cards','stores','today','rxs','fills','rx','fill','rxStock','fillStock','rxId','fillId','planId','grantsAllowed'])S[k]=N[k];
 S.stock=N.stock&&{version,map:N.stock};
 seeEpoch(version.epoch);
 if(reset&&S.unknown&&S.unknown.request.expected_version.epoch!==version.epoch)S.unknown.reset=true;
 if(['refresh_needed','selection_failed','preview_open','unanswered'].includes(S.error?.code))S.error=null;
 S.version=version;S.stale=false;S.selectFailed=false;
 S.me=S.people.find(p=>p.powers.includes('self'))?.person_id||null;
 if(!S.people.some(p=>p.person_id===S.personId))S.personId=S.me;
 if(S.planId&&!S.fills.some(f=>f.fill_id===S.planId))S.planId=null;
 if([...before].some(id=>!S.people.some(p=>p.person_id===id&&p.powers.some(x=>x!=='pickup'))))dropAnswer();
 for(const k of Object.keys(S.drafts)){
  if(!formAllowed(ui,k)){delete S.drafts[k];delete S.notes[k];continue;}
  const d=S.drafts[k];
  if(BOUND.includes(kindOf(k))){const now=stampOf(k);if(now!==d.stamp){if(d.dirty){d.conflict=true;d.stamp=now;}else{delete S.drafts[k];S.notes[k]=true;}}}
 }
 dropForms(ui);
 if(S.flow&&S.flow.epoch!==version.epoch)S.flow.reset=true;
 reveal(ui,listedAt);
 settleRoute();
}
function dropForms(ui){
 for(const k of [...Object.keys(S.drafts),...Object.keys(S.notes)])if(!formAllowed(ui,k)){delete S.drafts[k];delete S.notes[k];}
 if(S.open&&!formAllowed(ui,S.open))S.open=null;
 if(S.flow&&!flowAllowed(ui,S.flow))S.flow=null;
 if(S.ask&&!askAllowed(ui,S.ask))S.ask=null;
 guardUnknown();
}

function askRef(scope,offer){
 const id=keyId(scope);
 if(scope.startsWith('fill:')){const f=S.fills.find(x=>x.fill_id===id);return offer==='withdraw-plan'?f?.plan_request?.plan_request_id:f?.claim?.claim_id;}
 return S.rxs.find(x=>x.rx_id===id)?.renewals.find(x=>x.state==='pending')?.renewal_id;
}
function askAllowed(ui,q){
 const id=keyId(q.scope);
 const offered=q.scope.startsWith('fill:')?fillOffers(ui,S.fills.find(x=>x.fill_id===id)).has(q.offer):rxOffers(ui,S.rxs.find(x=>x.rx_id===id)).has(q.offer);
 return offered&&askRef(q.scope,q.offer)===q.ref;
}
const labelOf=x=>typeof x==='function'?x():x;
function applied(r){if(r.version)S.version=r.version;S.wrote=true;}
const hostRefusal=e=>!e.code&&HOST_REFUSED[e.message]?Object.assign(Error(e.message),{code:HOST_REFUSED[e.message]}):null;
async function commit(ui,name,args,label,done,version=null,target=null,plain=null){
 const request={expected_version:version||S.version,request_id:'web-'+crypto.randomUUID()};let r;
 if(unsure())throw coded('not_checked','The page could not check what Mendwell allows now, so nothing was sent. Press Refresh, then try again.');
 S.sending.change=true;
 try{r=await ui.call(name,{...args,...request});}
 catch(e){if(e.code&&plain)e.plain=plain;const refused=hostRefusal(e);if(refused)throw refused;if(!e.code)leaveUnanswered(ui,{name,args,request,label,done,target,reason:transport(e)?'the connection dropped':e.message});throw e;}
 if(!r.version||r.version.epoch!==request.expected_version.epoch){leaveUnanswered(ui,{name,args,request,label,done,target,reset:true,reason:'Mendwell answered from a different run'});throw coded('unconfirmed','Mendwell answered from a different run than the one this change was made for, so whether it took effect cannot be confirmed. Check the records before trying again.');}
 applied(r);done(r);return r;
}
async function retryUnknown(ui){
 const u=S.unknown,list=[T.people,T.grants,T.cards,T.stores,T.rxs,T.fills].find(name=>can(ui,name))||T.people;let r;
 const now=(await ui.call(list,{})).version;
 if(u.reset||now.epoch!==u.request.expected_version.epoch){S.unknown=null;throw coded('unconfirmed','Mendwell was reset or reloaded after the earlier request to '+labelOf(u.label)+', so whether it took effect cannot be confirmed, and it was not sent again. Check the records before trying again.');}
 if(unsure())throw coded('not_checked','The page could not check what Mendwell allows now, so the request was not sent again. Press Refresh, then Retry.');
 try{r=await ui.call(u.name,{...u.args,...u.request});}
 catch(e){
  if(!e.code||e.code==='permission_denied')throw e;
  const now=(await ui.call(list,{}).catch(()=>null))?.version;
  if(!now)throw coded('unconfirmed_pending','Mendwell answered, but the page could not read its current state to tell whether the earlier request took effect. Retry again.');
  S.unknown=null;
  const sameEpoch=now.epoch===u.request.expected_version.epoch;
  throw coded(sameEpoch?'not_applied':'unconfirmed',sameEpoch?'Mendwell did not apply the earlier request to '+labelOf(u.label)+'; nothing was done. Start it again if you still want it.':'Mendwell was reset or reloaded after the earlier request to '+labelOf(u.label)+', so whether it took effect cannot be confirmed. Check the records before trying again.');
 }
 if(!r.version||r.version.epoch!==u.request.expected_version.epoch||r.version.epoch!==S.epoch){S.unknown=null;throw coded('unconfirmed','Mendwell answered the earlier request to '+labelOf(u.label)+' from a different run than the one it was made for, so whether it took effect cannot be confirmed. Check the records before trying again.');}
 S.unknown=null;applied(r);u.done(r);
}
const said=(r,text,label)=>r.duplicate?'Your earlier request to '+labelOf(label)+' had already gone through; it was not applied twice.':text;
function lock(){
 for(const b of document.querySelectorAll('#records button,.messages button,.detail button,.detail input,.detail select,.detail textarea'))b.disabled=true;
 const status=document.getElementById('status');if(status){status.textContent='Working…';delete status.dataset.error;}
}
function refuse(ui,scope,code,message,...also){
 moveOn();S.error={scope,code,message,about:[scope,...also],epoch:S.epoch};
 ui.navigate(ui.section).catch(ui.error);
}
async function act(ui,scope,run,resolving=false){
 if(S.busy||S.waiting)return;
 S.goto=null;
 if(S.selectFailed&&!resolving)return refuse(ui,scope,'selection_failed','The page could not open what you chose. Press Refresh before changing anything.');
 if(S.stale&&!resolving)return refuse(ui,scope,'refresh_needed','The page could not load Mendwell’s latest state after the last change. Press Refresh before changing anything else.');
 const origin=ui.section,pending=S.unknown;S.wrote=false;
 if(pending&&!resolving){
  const named=pending.target&&!pending.hidden&&!quiet(ui,pending)?[scopeOf(pending.target)]:[];
  return refuse(ui,scope,'unanswered','Mendwell has not answered the earlier request to '+stop(unknownLabel(ui,pending))+(retryable(ui,pending)?' Retry or dismiss it first.':' Dismiss it first.'),...named);
 }
 moveOn();S.lost=null;S.busy=S.waiting=true;S.shown={unknown:pending,flow:S.flow};lock();
 const about=!resolving?[scope]:pending.target?[scopeOf(pending.target)]:[];
 const sent=S.sending={reach:reach(ui),removed:S.removed,quiet:!!pending?.quiet,change:resolving};
 let error=null;
 try{await run();}
 catch(e){
  let refused=hostRefusal(e)||e;
  if(refused.code==='on_hold'&&S.fills.find(f=>'fill:'+f.fill_id===scope)?.view==='logistics')refused={code:'refused'};
  error=refused.code?{code:refused.code,message:refused.plainMessage||plainError(refused.code,refused.plain,refused.message)}:transport(e)?sent.change?{code:'connection_lost',message:'The connection dropped before Mendwell answered.'}:{code:'not_sent',message:'The connection dropped before Mendwell answered. '+ANSWER.refused}:{code:/not permitted/i.test(e.message)?'not_permitted':'request_failed',message:e.message};
  if(S.unknown&&S.unknown!==pending)error.message='Mendwell did not confirm this request; see “Waiting for Mendwell”.';
  Object.assign(error,{scope,about,epoch:S.epoch});
 }
 finally{S.busy=false;S.intent++;}
 const wrote=S.wrote,code=error?.code,status=document.getElementById('status');
 const answer=S.answer={at:++tick,sent,error,code,origin,flash:S.flash,flashFor:{about:S.goto?[...about,'fill:'+S.goto]:about,epoch:S.epoch},goto:S.goto,live:true,
  result:wrote?'made':S.unknown||(sent.change&&UNSURE.includes(code))?'unsure':code?'refused':null};
 if(S.unknown)Object.assign(S.unknown,{checked:false,at:answer.at,sent});
 S.flash=S.goto=null;
 if(status){status.textContent=wrote?'Saved. Loading the latest state…':'Checking Mendwell…';delete status.dataset.error;}
 await ui.navigate(ui.section).catch(()=>{});
 let failed=null;
 try{await renew(ui);}catch(e){failed=e;}
 answer.live=false;
 if(S.answer===answer&&S.waiting&&!appBusy())unchecked();
 if(failed){
  if(wrote)S.stale=true;
  await ui.navigate(ui.section).catch(()=>{});
  ui.error(wrote?Error('Your change was saved, but the page could not load Mendwell’s latest state. Press Refresh.'):failed);
 }else{
  if(S.goto){if(S.goto===S.fillId)S.opened={section:'fills',id:S.fillId};S.goto=null;S.miss=null;S.push=true;await ui.navigate('fills').catch(ui.error);scrollTo(0,0);land();}
  else await ui.navigate(ui.section).catch(ui.error);
  if(!S.waiting&&outcome()&&status){status.textContent=outcome();status.dataset.error='true';}
 }
 if(!showMessages())document.querySelector('.detail [data-flow]')?.scrollIntoView({block:'nearest'});
}
let picks=0,listAt={},told=[];
const RECORD={prescriptions:()=>S.rxId,fills:()=>S.fillId,plan:()=>S.planId,stores:()=>S.storeId};
const listed=(section,id)=>section==='prescriptions'?S.rxs.some(r=>r.rx_id===id):section==='stores'?S.stores.some(s=>s.store_id===id):S.fills.some(f=>f.fill_id===id);
const onRecord=section=>S.opened?.section===section&&S.opened.id===RECORD[section]()&&listed(section,S.opened.id);
const floor=()=>{const nav=document.querySelector('nav');return getComputedStyle(nav).position==='sticky'?nav.getBoundingClientRect().top:innerHeight;};
function land(){
 if(document.activeElement&&document.activeElement!==document.body)return;
 (document.querySelector('.detail h2')||document.querySelector('[data-back]'))?.focus({preventScroll:true});
}
function leave(){picks++;picking=false;S.opened=null;if(S.rxOnly==='renew')S.rxWho='';S.rxOnly=S.rxDrug='';S.credits=false;S.miss=null;S.push=true;}
function closeLost(){if(S.opened&&!onRecord(S.opened.section))S.opened=null;}
function arrive(){scrollTo(0,0);document.querySelector('.section-title').focus({preventScroll:true});}
function go(ui,section){if(pageBusy())return;leave();ui.navigate(section).then(arrive).catch(ui.error);}
function back(ui){
 if(pageBusy())return;
 const {section,id}=S.opened,y=listAt.section===section?listAt.y:0;
 leave();
 ui.navigate(section).then(()=>{
  scrollTo(0,y);
  const row=[...document.querySelectorAll('#records [data-fill-id],#records [data-rx-id],#records [data-store-id]')].find(n=>(n.dataset.fillId||n.dataset.rxId||n.dataset.storeId)===id)||document.querySelector('.section-title');
  row.focus({preventScroll:true});
  const at=row.getBoundingClientRect();if(at.top<0||at.bottom>floor())row.scrollIntoView({block:'nearest'});
 }).catch(ui.error);
}
const fillTarget=()=>S.section==='plan'?S.planId:S.fillId;
let syncing=false,picking=false;
async function sync(ui){
 if(syncing||picking||S.selectFailed||pageBusy())return;syncing=true;const seq=picks;
 try{const got=await pickRead(ui);if(seq!==picks)return;if(got)Object.assign(S,got);else await renew(ui);}
 catch(e){S.selectFailed=true;ui.error(e);}
 finally{syncing=false;}
 await ui.navigate(ui.section).catch(()=>{});
}
async function choose(ui,changes,section,openKey=null){
 if(pageBusy())return;
 const seq=++picks,to=section||ui.section;
 if(!onRecord(ui.section))listAt={section:ui.section,y:scrollY};
 Object.assign(S,changes);S.intent++;S.flowRev++;if(!S.answer)S.flash=null;S.lost=null;S.open=openKey;S.selectFailed=false;S.ask=null;S.miss=null;S.push=true;
 S.section=to;S.opened=RECORD[to]?{section:to,id:RECORD[to]()}:null;
 picking=true;
 try{
  await ui.navigate(to);
  if(S.opened)scrollTo(0,0);
  else if(matchMedia('(max-width: 760px)').matches)document.querySelector('.detail')?.scrollIntoView({block:'start'});
  const got=await pickRead(ui);
  if(seq!==picks)return;
  if(got){Object.assign(S,got);await ui.navigate(ui.section);}
  else await renew(ui);
 }
 catch(e){if(seq!==picks)return;S.selectFailed=true;await ui.navigate(ui.section).catch(()=>{});ui.error(e);}
 finally{if(seq===picks){picking=false;land();}}
}
async function pickRead(ui){
 const out={},versions=[],began=++tick;
 const one=async(name,args,kind,id)=>{const r=await read(ui,name,args);if(r.denied&&r.denied!=='policy'){if(kind)forget(ui,kind,id,null);return null;}if(r.version)versions.push(r.version);return r.value;},stores=args=>allStores(a=>one(T.stores,a),args);
 if(S.rxId&&S.rx?.rx_id!==S.rxId){const id=S.rxId,r=await one(T.rx,{rx_id:id},'rx',id);if(!r)return null;out.rx=r.prescription;out.rxStock=null;if(out.rx.state==='active'){const st=await stores({drug_id:out.rx.drug.drug_id});out.rxStock=st?.stores||null;}}
 const want=fillTarget();
 if(want&&S.fill?.fill_id!==want){const r=await one(T.fill,{fill_id:want},'fill',want);if(!r)return null;out.fill=r.fill;out.fillStock=null;if(out.fill.view==='full'&&['requested','waiting_stock','claim_rejected','pending_plan_decision'].includes(out.fill.state)){const st=await stores({drug_id:out.fill.drug_id});out.fillStock=st?.stores||null;}}
 if(S.opened?.section==='stores'&&S.storeId&&can(ui,T.stores)){const map={};for(const d of waiting(S.fills)){const st=await stores({drug_id:d});map[d]=st?.stores||null;}out.stock={version:S.version,map};}
 return began>S.endedAt&&versions.every(v=>same(v,S.version))?out:null;
}
const appBusy=()=>document.querySelector('#app')?.getAttribute('aria-busy')==='true',pageBusy=()=>S.busy||S.waiting||appBusy();
function edited(){S.flowRev++;}
const local=code=>el('p',{role:'alert',class:'form-error','data-code':code});
const openScope=ui=>onRecord(ui.section)?(ui.section==='prescriptions'?'rx:':'fill:')+RECORD[ui.section]():null;
const placed=(ui,m,text)=>{const at=openScope(ui);return !at||m.neutral||m.scope==='unknown'||!m.about.length||m.about.includes(at)?text:'From another page: '+text;};
const refusal=e=>el('p',{role:'alert',class:'form-error','data-code':e.code},e.message);
const note=(attrs,...children)=>el('p',{role:'status',class:'note',...attrs},...children);
const muted=(text,attrs={})=>el('p',{class:'muted',...attrs},text);
const title=(text,attrs={})=>el('h2',{tabindex:'-1',...attrs},text);
function button(label,onclick,attrs={}){return el('button',{type:'button',disabled:pageBusy()?'':false,...attrs,onclick},label);}
function row(attrs,onclick,title,...lines){return el(onclick?'button':'div',{...(onclick?{type:'button',onclick,disabled:pageBusy()?'':false}:{}),class:'record',...attrs},el('span',{class:'record-title'},title),...lines.filter(Boolean).map(l=>el('span',{class:'record-subtitle'},l)));}
function panel(label,attrs,...children){return el('section',{class:'panel','aria-label':label,...attrs},el('h3',{},label),...children.flat().filter(Boolean));}
function heading(text){return el('h3',{class:'group'},text);}
function field(label,input,...hints){return el('label',{class:'field'},el('span',{},label),input,...hints.filter(Boolean).map(h=>typeof h==='string'?el('small',{},h):h));}
function choiceLabel(input,...text){return el('label',{class:'choice'},input,el('span',{},...text));}
function group(legendText){return el('fieldset',{},el('legend',{},legendText));}
function actions(...buttons){return el('div',{class:'actions form-actions'},...buttons.filter(Boolean));}
function draft(key,base){if(!S.drafts[key])S.drafts[key]={...base,stamp:stampOf(key),dirty:false,conflict:false};return S.drafts[key];}
function touch(key){const d=S.drafts[key];if(d){d.dirty=true;d.conflict=false;}delete S.notes[key];}
function settle(key){delete S.drafts[key];delete S.notes[key];}
function toggle(ui,key){
 if(S.busy||S.waiting)return;const opening=S.open!==key;S.open=opening?key:null;delete S.notes[key];moveOn();edited();
 ui.navigate(ui.section).then(()=>focusForm(key,opening)).catch(ui.error);
}
function focusForm(key,opening){
 const kind=kindOf(key);
 if(opening)document.querySelector('[data-form="'+FORM_NAME[kind]+'"]')?.querySelector('select,textarea,input:not([type=radio]),input')?.focus();
 else document.querySelector('[data-action="open-'+FORM_NAME[kind]+'"]')?.focus();
}
function changedNote(key,noun){
 if(S.drafts[key]?.conflict)return note({'data-conflict':'true'},'This '+noun+' changed since you opened this form. Your entry is kept; check it against the current details before saving.');
 if(S.notes[key])return note({'data-refreshed':'true'},'This '+noun+' changed since you opened this form, so the form now shows its current details.');
 return null;
}
const saveLabel=(key,text)=>S.drafts[key]?.conflict?'Save anyway':text;
const shortCode=token=>{const h=String(token).split('-').pop();return /^[0-9a-f]{32}$/.test(h)?(h.slice(0,4)+'-'+h.slice(4,8)).toUpperCase():'';};
function cardText(c){return c.label+' •••• '+c.last4+' · expiry '+String(c.exp_month).padStart(2,'0')+'/'+c.exp_year;}

function approvalsFor(token){return [...S.approvals,...(S.fill?.approvals||[])].filter(a=>a.token===token).sort((a,b)=>({active:0,used:1,expired:2}[a.state]-{active:0,used:1,expired:2}[b.state])||Date.parse(b.confirmed_at)-Date.parse(a.confirmed_at));}
function flowMeta(kind,args){
 if(kind==='grant'){
  const pid=args.patient_id,id=args.grantee_id,sc=SCOPE[args.scope].toLowerCase(),whose=pid===S.me?'your':nameOf(pid)+'’s';
  return {scope:'person:'+pid,target:{personId:pid},patientId:pid,granteeId:id,title:'Give '+nameOf(id)+' '+sc+' access to '+whose+' records',label:()=>'give '+nameOf(id)+' '+sc+' access',done:()=>{settle('grant:'+pid);return 'Gave '+nameOf(id)+' '+sc+' access.';}};
 }
 if(kind==='revoke'){
  const g=S.grants.find(x=>x.grant_id===args.grant_id);if(!g)return null;
  const who=g.grantee_id===S.me?'you':nameOf(g.grantee_id),sc=SCOPE[g.scope].toLowerCase();
  return {scope:'person:'+g.patient_id,target:{personId:g.patient_id},patientId:g.patient_id,granteeId:g.grantee_id,title:'Revoke '+sc+' access for '+who,label:()=>'revoke '+sc+' access for '+(g.grantee_id===S.me?'you':nameOf(g.grantee_id)),done:()=>'Revoked '+sc+' access for '+(g.grantee_id===S.me?'you':nameOf(g.grantee_id))+'.'};
 }
 const f=S.fills.find(x=>x.fill_id===args.fill_id);if(!f)return null;
 const what=()=>{const cur=S.fills.find(x=>x.fill_id===f.fill_id);return cur&&cur.view!=='logistics'?'the '+fillDrug(cur)+' fill':'a pickup';};
 const base={scope:'fill:'+f.fill_id,target:{fillId:f.fill_id},fillId:f.fill_id,patientId:holderOf(f)};
 if(kind==='prepay'){const c=S.cards.find(k=>k.card_id===args.card_id),card=c?c.label+' •••• '+c.last4:'the chosen card';
  return {...base,target:{fillId:f.fill_id,need:'pickup'},title:'Prepay '+money(f.amount_due_cents)+' with '+card,label:()=>'prepay '+what(),done:()=>{settle('prepay:'+f.fill_id);return 'Prepaid '+money(f.amount_due_cents)+' with '+card+'; it is charged when the fill is collected.';}};}
 if(kind==='cash')return {...base,title:'Pay the cash price instead of the plan',label:()=>'switch '+what()+' to the cash price',done:r=>'Switched to the cash price; '+STATE[r.fill.state].toLowerCase()+'.'};
 return {...base,title:'Cancel this fill?',label:()=>'cancel '+what(),done:()=>'Fill cancelled.'};
}
function startFlow(ui,kind,args){
 const meta=flowMeta(kind,args);if(!meta)return;
 const rev=S.flowRev,scope=meta.scope,epoch=S.version?.epoch;
 if(scope!==viewScope())return;
 if(S.flow&&S.flow.scope!==scope)return refuse(ui,scope,'preview_open','Another preview is still open ('+(flowMeta(S.flow.kind,S.flow.args)?.title||S.flow.title)+'). Confirm or discard it there before starting a new one.',S.flow.scope);
 act(ui,scope,async()=>{
  let r;
  try{r=await ui.call(FLOW[kind].preview,args);}
  catch(e){if(kind==='grant'&&e.code==='not_found')throw coded('not_found',NO_PERSON);if(grantRefusal(kind,e)!==e)throw grantRefusal(kind,e);if(e.code==='quantity_not_allowed')throw coded(e.code,allowedQuantities(e.message));throw e;}
  if(r.version.epoch!==epoch||r.version.epoch!==S.epoch){if(S.flow&&S.flow.epoch!==S.epoch)S.flow=null;throw coded('reset','Mendwell was reset or reloaded while this preview was being prepared, so it was not kept and cannot be confirmed. Preview the change again.');}
  if(rev!==S.flowRev||scope!==viewScope())throw coded('details_changed','The details changed while the preview was being prepared. Preview again.');
  S.flow={kind,args,scope,...meta,token:r.preview.token,changes:r.preview.changes,confirmer:r.preview.required_confirmer||null,epoch:r.version.epoch,waiting:false,changed:false,reset:false};
  S.open=null;
 });
}
function confirmFlow(ui){
 const f=S.flow,rev=S.flowRev;if(!f)return;
 act(ui,f.scope,async()=>{
  if(f.reset){S.flow=null;throw coded('reset','Mendwell was reset after this preview, so it no longer applies. Preview the change again.');}
  let r;
  try{r=await ui.call(FLOW[f.kind].preview,f.args);}
  catch(e){if(S.flow===f)S.flow=null;throw grantRefusal(f.kind,e);}
  if(r.version.epoch!==f.epoch||r.version.epoch!==S.epoch){S.flow=null;throw coded('reset','Mendwell was reset after this preview, so it no longer applies. Preview the change again.');}
  if(rev!==S.flowRev||S.flow!==f||f.scope!==viewScope())throw coded('details_changed','The details changed while the change was being checked, so nothing was sent. Review the preview and confirm again.');
  if(r.preview.token!==f.token||JSON.stringify(r.preview.changes)!==JSON.stringify(f.changes)){
   S.flow={...f,token:r.preview.token,changes:r.preview.changes,confirmer:r.preview.required_confirmer||null,epoch:r.version.epoch,waiting:false,changed:true};
   throw coded('preview_changed','The details behind this preview changed since it was shown, so nothing was sent. Check the updated preview'+(FLOW[f.kind].approval?' (it needs a new confirmation)':'')+' and confirm again.');
  }
  try{await commit(ui,FLOW[f.kind].confirm,{...f.args,token:f.token},f.label,res=>{S.flow=null;S.flash=said(res,f.done(res),f.label);},r.version,f.target);}
  catch(e){
   if(e.code==='confirmation_required'){if(S.flow===f)S.flow={...f,waiting:true,changed:false};return;}
   if(S.flow===f)S.flow=['stale_preview','payment_failed','invalid_state','not_authorized','not_found','on_hold'].includes(e.code)?null:{...f,waiting:false};
   if(e.code==='confirmation_invalid')throw Object.assign(coded(e.code,''),{plainMessage:'The confirmation for this preview has expired, was already used, or came from someone other than '+(f.confirmer===S.me?'you':nameOf(f.confirmer))+', so nothing was changed. '+(f.confirmer===S.me?'Confirm it again':cap(nameOf(f.confirmer))+' needs to confirm it again')+' outside this app, then press Refresh.'});
   throw grantRefusal(f.kind,e);
  }
 });
}
function effects(f){
 const c=f.changes,rows=[];
 if(f.kind==='grant'||f.kind==='revoke'){
  const shape=x=>x?SCOPE[x.scope]+' access'+(x.fill_id?' for one fill'+fillRef(x.fill_id):' to all records')+(x.expires_at?', until '+zoned(x.expires_at):', no end date')+' · '+x.state:'No grant';
  rows.push(metadata('Patient',cap(nameOf(f.patientId))),metadata('Person',cap(nameOf(f.granteeId))),el('div',{class:'metadata-line','data-before':''},el('span',{},'Before'),el('strong',{},shape(c.before))),el('div',{class:'metadata-line','data-after':''},el('span',{},'After'),el('strong',{},shape(c.after))));
 }
 if(f.kind==='prepay'){const card=S.cards.find(k=>k.card_id===c.card_id);rows.push(metadata('Card',card?cardText(card):'one of your cards'),el('div',{class:'metadata-line','data-amount':String(c.amount_cents)},el('span',{},'Amount'),el('strong',{},money(c.amount_cents)+' will be authorized, and charged at pickup')));}
 if(f.kind==='cash'){rows.push(el('div',{class:'metadata-line','data-price':String(c.price_cents)},el('span',{},'Cash price'),el('strong',{},money(c.price_cents))),cashNote(),metadata('Store',storeName(c.store_id)),el('div',{class:'metadata-line','data-result':c.resulting_state},el('span',{},'Fill becomes'),el('strong',{},STATE[c.resulting_state]||c.resulting_state)),
  el('div',{class:'metadata-line','data-cleared':c.cleared_resubmission?c.cleared_resubmission.due_at:''},el('span',{},'Resubmission'),el('strong',{},c.cleared_resubmission?'The resubmission scheduled for '+zoned(c.cleared_resubmission.due_at)+' is cleared':'None scheduled')));}
 if(f.kind==='cancel'){
  const paused=c.cancelled_timers.some(t=>!t.due_at);
  rows.push(metadata('Drug plan',c.claim_reversal?'The plan’s payment for this fill is reversed':'Nothing to reverse: the plan has not paid for this fill'),
   el('div',{class:'metadata-line','data-void':c.authorization_void?String(c.authorization_void.amount_cents):''},el('span',{},'Prepayment'),el('strong',{},c.authorization_void?'The '+money(c.authorization_void.amount_cents)+' prepayment is released; nothing is charged':'No prepayment to release')),
   metadata('Plan request',c.plan_request_withdrawal?'The pending plan request is withdrawn':'None pending'),
   el('div',{class:'metadata-line','data-timers':String(c.cancelled_timers.length)},el('span',{},'Afterwards'),el('strong',{},c.cancelled_timers.length?c.cancelled_timers.map(t=>TIMER[t.kind]||'').filter(Boolean).join(' ')+(paused?' (The fill is on hold, so these were already paused.)':''):'Nothing else was planned for this fill.')),
   muted('Fills left on the prescription stay as they are.'));
 }
 return rows;
}
function flowPanel(ui){
 const f=S.waiting?S.shown.flow:S.flow;if(!f||(S.waiting&&!flowAllowed(ui,f))||f.scope!==viewScope()||(f.fillId&&f.args.fill_id!==S.fill?.fill_id))return null;
 const spec=FLOW[f.kind],found=spec.approval?approvalsFor(f.token):[],best=found[0];
 const self=f.confirmer===S.me,who=self?'You ('+nameOf(f.confirmer)+')':cap(nameOf(f.confirmer)),what=f.kind==='prepay'?'prepayment':'change';
 const approval=spec.approval?el('div',{'data-approval':best?best.state:'none'},
  el('p',{'data-confirm-help':'true'},who+' '+(self?'confirm':'confirms')+' this '+what+' outside this app, the same way as answering a code sent to '+(self?'you':'them')+'. Once it is confirmed, press Refresh: the confirmation shows here, and then '+spec.button+' makes the '+what+'. A confirmation stays valid for 30 minutes and works once.'),
  muted('No code is sent from this page. The confirmation reaches Mendwell from outside this app.',{'data-local-preview':'true'}),
  muted('After a reload, preview the same change again. You get the same code, and its confirmation still works, only if the details and '+(f.fillId?'the fill’s version':'the access records')+' haven’t changed and the code is still valid and unused.',{'data-reload-help':'true'}),
  el('p',{class:'muted'},'Reference code: ',el('span',{class:'code','data-token':f.token},shortCode(f.token))),
  el('div',{class:'metadata-line','data-approval-state':best?best.state:'none'},el('span',{},'Confirmation'),el('strong',{},!best?'Not confirmed yet':best.state==='active'?'Confirmed at '+clock(best.confirmed_at)+', valid until '+clock(best.expires_at):best.state==='expired'?'Expired at '+clock(best.expires_at)+' (confirmed at '+clock(best.confirmed_at)+')':'Already used (confirmed at '+clock(best.confirmed_at)+')'))):null;
 const waiting=f.waiting&&!best?note({'data-waiting':'true'},(self?'Waiting for your confirmation':'Waiting for '+nameOf(f.confirmer)+' to confirm')+'. Nothing has changed yet. Once '+(self?'you have':'they have')+' confirmed outside this app, press Refresh and then '+spec.button+'.'):null;
 const changed=f.changed?note({'data-changed':'true'},'Updated preview: the details changed since the first preview.'):null;
 const reset=f.reset?note({'data-reset':'true'},'Mendwell was reset after this preview. Discard it and preview again.'):null;
 return panel(flowMeta(f.kind,f.args)?.title||f.title,{'data-flow':f.kind},changed,reset,effects(f),approval,waiting,
  actions(button(f.kind==='cancel'?'Keep fill':'Discard',()=>{if(S.busy||S.waiting)return;S.flow=S.error=S.answer=null;edited();ui.navigate(ui.section).catch(ui.error);},{'data-action':'discard-flow'}),
   f.epoch!==S.epoch?muted('This preview belongs to Mendwell before it was reset or reloaded, so it cannot be confirmed. Discard it and preview again.'):can(ui,spec.confirm)?button(spec.button,()=>confirmFlow(ui),{class:'primary','data-action':'confirm-flow'}):muted('Confirming is not allowed by the current policy.')));
}
function unknownBanner(ui,u,error){
 if(u.hidden||u.reset)return panel('Waiting for Mendwell',{'data-unknown':u.hidden?'hidden':'reset'},el('p',{},u.hidden?'Mendwell did not confirm an earlier request about records this account can no longer see or change, so it may or may not have taken effect. It cannot be retried from this page. Dismiss it to continue; other changes wait until then.':'Mendwell was reset or reloaded after an earlier request that it did not confirm, so whether that request took effect cannot be confirmed. It is not sent again. Check the records, then dismiss it; other changes wait until then.'),
  error?.scope==='unknown'?refusal(error):null,actions(button('Dismiss',()=>{if(S.busy||S.waiting)return;S.unknown=S.error=S.answer=null;ui.navigate(ui.section).catch(ui.error);},{'data-action':'dismiss-unknown'})));
 const plain=quiet(ui,u);
 return panel('Waiting for Mendwell',{},el('p',{'data-ref':!plain&&(u.target?.fillId||u.target?.rxId)||false},'Mendwell did not confirm the request to '+unknownLabel(ui,u)+(plain?'':' ('+u.reason+')')+', so it may or may not have taken effect. Retry sends exactly the same request again: it takes effect at most once, and the result stays unconfirmed if Mendwell still can’t verify it. Other changes wait until this is settled.'),
  error?.scope==='unknown'?refusal(error):null,actions(button('Dismiss',()=>{if(S.busy||S.waiting)return;S.unknown=S.error=S.answer=null;ui.navigate(ui.section).catch(ui.error);},{'data-action':'dismiss-unknown'}),
   can(ui,u.name)?button('Retry',()=>act(ui,'unknown',()=>retryUnknown(ui),true),{class:'primary','data-action':'retry-unknown'}):el('p',{},'This operation is no longer allowed by the current policy; check the records, then dismiss.')));
}

function householdList(ui){
 if(!can(ui,T.people))return unavailable('The list of people is not allowed by the current policy.');
 const box=el('div',{'data-list':'people',class:'people'},heading('People you act for'));
 for(const p of S.people)box.append(el('button',{type:'button',class:'record person','data-person-id':p.person_id,'aria-pressed':String(p.person_id===S.personId),disabled:pageBusy()?'':false,onclick:()=>choose(ui,{personId:p.person_id})},
  el('span',{class:'initials','aria-hidden':'true'},p.name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase()),
  el('span',{class:'med-text'},el('span',{class:'record-title'},p.name+(p.person_id===S.me?' (you)':'')),el('span',{class:'record-subtitle'},(RELATION[p.relation]||p.relation)+(p.is_minor?' · minor':'')),el('span',{class:'record-subtitle'},p.powers.map(x=>POWER[x]||x).join(' · ')))));
 const limited=S.grants.filter(g=>g.grantee_id===S.me&&g.state==='active'&&!S.people.some(p=>p.person_id===g.patient_id));
 if(limited.length){box.append(heading('Pickup access from others'));for(const g of limited)box.append(row({'data-grant-id':g.grant_id,'data-ref':g.patient_id},null,cap(nameOf(g.patient_id)),SCOPE[g.scope]+' access'+(g.fill_id?' for one fill'+fillRef(g.fill_id):' to all of their fills')+(g.expires_at?' until '+when(g.expires_at):''),'Their name is not shown because you can only see their pickup details. Reference '+g.patient_id+'.'));}
 return box;
}
function grantLine(ui,g,canChange,viewer){
 const who=g.grantee_id===S.me?'You':cap(nameOf(g.grantee_id));
 const text=who+' · '+SCOPE[g.scope]+' access'+(g.fill_id?' for one fill'+fillRef(g.fill_id):' to all of '+(g.patient_id===S.me?'your':nameOf(g.patient_id)+'’s')+' records'),sub=(g.expires_at?(g.state==='active'?'Until ':'Ended ')+zoned(g.expires_at):'No end date')+' · granted by '+(g.grantor_id===S.me?'you':nameOf(g.grantor_id))+' · '+g.state;
 const revoke=canChange&&g.state==='active'&&pair(ui,'grant')?button('Revoke',()=>startFlow(ui,'revoke',{action:'revoke',grant_id:g.grant_id}),{'data-action':'revoke','data-grant-id':g.grant_id,'aria-label':'Revoke '+who+'’s '+SCOPE[g.scope].toLowerCase()+' access'}):null;
 return el('div',{class:'record','data-grant':g.grant_id,'data-state':g.state},el('span',{class:'record-title'},text),el('span',{class:'record-subtitle'},sub),[g.grantee_id,g.grantor_id,g.patient_id].some(x=>x&&!person(x))?el('small',{},'Reference '+[...new Set([g.grantee_id,g.grantor_id,g.patient_id].filter(x=>x&&!person(x)))].join(', ')):null,revoke?el('div',{class:'actions'},revoke):null);
}
function grantForm(ui,p){
 const d=draft('grant:'+p.person_id,{grantee:'',other:'',scope:'pickup',fill:'',date:'',time:''}),check=local('invalid_arguments');
 const known=[...new Set([...S.people.map(x=>x.person_id),...S.grants.flatMap(g=>[g.grantee_id,g.grantor_id,g.patient_id])])].filter(id=>id!==p.person_id);
 const grantee=el('select',{'aria-label':'Person','data-field':'grantee'},el('option',{value:''},'Choose a person'),...known.map(id=>el('option',{value:id},optionName(id))),el('option',{value:'other'},'Someone else (enter their ID)'));
 grantee.value=d.grantee;const other=el('input',{type:'text','aria-label':'Person ID','data-field':'grantee-other',maxlength:'80',placeholder:'For example p-4'});other.value=d.other;
 const otherField=field('Person ID',other);otherField.hidden=d.grantee!=='other';
 grantee.addEventListener('change',()=>{d.grantee=grantee.value;touch('grant:'+p.person_id);otherField.hidden=d.grantee!=='other';edited();});other.addEventListener('input',()=>{d.other=other.value;touch('grant:'+p.person_id);edited();});
 const scopes=group('Access');
 for(const s of ['view','refill','pickup']){const input=el('input',{type:'radio',name:'scope-'+p.person_id,value:s,'data-scope':s,'aria-label':SCOPE[s]});input.checked=d.scope===s;input.addEventListener('change',()=>{d.scope=s;fillField.hidden=s!=='pickup';sync();edited();});scopes.append(choiceLabel(input,el('strong',{},SCOPE[s]),' — '+SCOPE_TEXT[s]));}
 const fills=S.fills.filter(f=>f.patient_id===p.person_id&&ACTIVE.includes(f.state));
 if(d.fill&&!fills.some(f=>f.fill_id===d.fill)){d.fill='';d.fillGone=true;}
 const unchosen=d.fillGone?el('option',{value:'unchosen',disabled:''},'Choose again'):null;
 const fill=el('select',{'aria-label':'Fill','data-field':'grant-fill'},unchosen,el('option',{value:''},'All of '+p.name+'’s fills'),...fills.map(f=>el('option',{value:f.fill_id},fillDrug(f)+' · '+stateText(f)+(f.timeline?.[0]?.at?' · requested '+dated(f.timeline[0].at):''))));fill.value=d.fillGone?'unchosen':d.fill;
 fill.addEventListener('change',()=>{if(fill.value==='unchosen')return;d.fill=fill.value;d.fillGone=false;gone.remove();unchosen?.remove();check.textContent='';sync();edited();});
 const gone=d.fillGone?note({'data-fill-gone':'true'},'The fill this access was limited to is no longer open, so the limit was cleared. Choose another fill, or all of '+p.name+'’s fills, before previewing.'):el('span');
 const fillField=el('div',{class:'fields'},field('Pickup covers',fill,'A pickup grant can be limited to one fill.'),gone);fillField.hidden=d.scope!=='pickup';
 const date=el('input',{type:'date','aria-label':'End date','data-field':'grant-date'}),time=el('input',{type:'time','aria-label':'End time','data-field':'grant-time'});date.value=d.date;time.value=d.time;
 date.addEventListener('input',()=>{d.date=date.value;edited();});time.addEventListener('input',()=>{d.time=time.value;edited();});
 const blocked=()=>d.scope==='pickup'&&!!d.fillGone;
 const preview=button('Preview change',()=>{
  if(blocked()){check.textContent='Choose which fills the pickup access covers first.';return;}
  const id=d.grantee==='other'?d.other.trim():d.grantee;
  let problem=!id?'Choose who gets access.':id===p.person_id?p.name+' already has full access to their own records.':null,expires=null;
  if(!problem&&d.date){const z=zonedIso(d.date,d.time||'23:59');if(z.error)problem=z.error;else expires=z.iso;}
  check.textContent=problem||'';if(problem)return;
  const args={action:'grant',patient_id:p.person_id,grantee_id:id,scope:d.scope,fill_id:d.scope==='pickup'&&d.fill?d.fill:null,expires_at:expires};
  startFlow(ui,'grant',args);
 },{class:'primary','data-action':'preview-grant'});
 const sync=()=>{preview.setAttribute('aria-disabled',String(blocked()));};
 sync();
 return panel('Give access to '+(p.person_id===S.me?'your':p.name+'’s')+' records',{'data-form':'grant'},el('div',{class:'fields'},field('Person',grantee),otherField,scopes,fillField,
  el('div',{class:'fields pair'},field('Access ends (optional)',date,'Eastern Time; leave empty for no end date.'),field('At (optional)',time,'Empty means the end of that day (11:59 PM).'))),
  check,actions(button('Close',()=>toggle(ui,'grant:'+p.person_id)),preview));
}
function approvalList(){
 if(!S.approvals.length)return muted('No confirmations yet. A confirmation is given outside this page for one preview and is valid for 30 minutes.');
 return el('div',{'data-list':'approvals'},...S.approvals.map(a=>el('div',{class:'metadata-line','data-approval-token':a.token,'data-state':a.state},el('span',{},APPROVAL[a.state]),
  el('strong',{},'Confirmed '+zoned(a.confirmed_at)+' · '+(a.state==='expired'?'expired ':'valid until ')+clock(a.expires_at),el('small',{class:'code'},'Code '+shortCode(a.token))))));
}
function personView(ui){
 if(!can(ui,T.people))return S.grantsAllowed?el('article',{},title('Access grants'),...S.grants.map(g=>grantLine(ui,g,false))):null;
 const p=person(S.personId);if(!p)return el('div',{class:'empty'},el('h3',{},'Household'),el('p',{},'Choose a person.'));
 if(!S.grantsAllowed)return el('article',{},title(p.name),unavailable('Access grants are not allowed by the current policy.'));
 const mine=full(p.person_id),given=S.grants.filter(g=>g.patient_id===p.person_id).sort((a,b)=>(a.state==='active'?0:1)-(b.state==='active'?0:1));
 const received=p.person_id===S.me?S.grants.filter(g=>g.grantee_id===S.me&&g.patient_id!==S.me):[];
 const formKey='grant:'+p.person_id,open=S.open===formKey;
 return el('article',{'data-person':p.person_id},el('span',{class:'kicker'},RELATION[p.relation]||p.relation),title(p.name),
  el('div',{class:'tags'},...p.powers.map(x=>tag(POWER[x]||x)),p.is_minor?tag('Minor'):null),
  mine?muted(p.person_id===S.me?'You decide who can see, refill or pick up your prescriptions. Every change needs your confirmation.':'As a guardian you decide who can see, refill or pick up '+p.name+'’s prescriptions. Every change needs your confirmation.'):muted(p.name+' decides who has access to their records; changes they make arrive from outside this page.'),
  flowPanel(ui),
  mine&&pair(ui,'grant')&&S.flow?.scope!=='person:'+p.person_id?(open?grantForm(ui,p):actions(button('Give access',()=>toggle(ui,formKey),{class:'primary','data-action':'open-grant'}))):null,
  heading('Access to '+(p.person_id===S.me?'your':p.name+'’s')+' records'),given.length?given.map(g=>grantLine(ui,g,mine,p.person_id)):muted('Nobody else has access.'),
  received.length?[heading('Access you have to others’ records'),...received.map(g=>grantLine(ui,g,false,p.person_id))]:null,
  p.person_id===S.me&&pair(ui,'grant')?[heading('Your confirmations'),approvalList()]:null);
}

function rxList(ui){
 if(!can(ui,T.rxs))return unavailable('Prescriptions are not allowed by the current policy.');
 const text=searchText(),here=ui.section==='prescriptions',only=here?S.rxOnly:'',box=el('div',{'data-list':'prescriptions',class:'cards'});
 if(S.rxWho&&!person(S.rxWho))S.rxWho='';
 if(S.rxDrug&&!S.rxs.some(r=>r.drug.drug_id===S.rxDrug))S.rxDrug='';
 const listed=r=>only==='renew'?renewable(ui,r)&&(!S.rxDrug||r.drug.drug_id===S.rxDrug):!only||rxOffers(ui,r).has('request');
 const shown=S.rxs.filter(matchRx).filter(listed).filter(r=>!here||!S.rxWho||r.patient_id===S.rxWho);
 if(!pickable(ui)&&shown.some(r=>r.state==='active'&&rxOffers(ui,r).has('request')))box.append(muted(pickWhy(ui),{id:'no-pick-cards','data-no-pick':''}));
 if(!can(ui,T.fills)&&can(ui,T.request)&&shown.some(r=>r.state==='active'&&r.fills_remaining>0&&canRefill(r.patient_id)))box.append(muted(NO_REFILL,{'data-no-refill':''}));
 if(only)box.append(el('div',{class:'actions'},only==='renew'?muted((S.rxDrug?drugName(S.rxs.find(r=>r.drug.drug_id===S.rxDrug).drug)+' prescriptions':'Prescriptions')+' that can be renewed now. Choose one to ask its prescriber for a renewal.',{'data-renewable':'true'}):muted('Prescriptions that can be requested now. Choose one to request its fill.',{'data-requestable':'true'}),button('Show all prescriptions',()=>{if(pageBusy())return;if(only==='renew')S.rxWho='';S.rxOnly=S.rxDrug='';S.push=true;ui.navigate(ui.section).catch(ui.error);},{'data-action':'all-prescriptions'})));
 const menu=here?rxPersonMenu(ui):null;if(menu)box.append(el('div',{class:'filters'},menu));
 const rank=r=>{const i=S.people.findIndex(p=>p.person_id===r.patient_id);return i<0?S.people.length:i;};
 const order=xs=>xs.sort((a,b)=>rank(a)-rank(b)||a.drug.generic_name.localeCompare(b.drug.generic_name)||(a.rx_id<b.rx_id?-1:1));
 const active=order(shown.filter(r=>r.state==='active')),old=order(shown.filter(r=>r.state!=='active'));
 if(shown.length)box.append(el('p',{class:'count','data-active':String(active.length)},active.length+' active prescription'+(active.length===1?'':'s')));
 for(const r of active)box.append(rxCard(ui,r));
 if(old.length){box.append(heading('Expired or replaced'));for(const r of old)box.append(rxCard(ui,r));}
 if(!shown.length){
  const [head,line]=text?['No prescriptions','Try a different search.']:only==='renew'?['No prescription can be renewed now',can(ui,T.renew)?'A prescription can be renewed when it has no fills left and no renewal request is pending.':'Asking for a renewal is not allowed by the current policy.']:only?(can(ui,T.request)&&!can(ui,T.fills)?['No prescription can be requested now',NO_REFILL]:can(ui,T.request)?[S.rxWho?'No prescription of this person can be requested now':'No prescription can be requested now','A prescription needs fills left and no fill in progress.']:['No prescription can be requested now','Requesting a fill is not allowed by the current policy.']):['No prescriptions',S.rxWho&&here?'This person has no prescriptions you can see.':'Prescriptions you can see appear here.'];
  box.append(el('div',{class:'empty','data-rx-empty':''},el('h3',{},head),el('p',{},line)));
 }
 return box;
}
function rxPersonMenu(ui){
 if(!can(ui,T.people)||!S.people.length)return null;
 const sel=el('select',{'aria-label':'Show prescriptions for','data-field':'rx-person-filter'},el('option',{value:''},'Everyone'),...S.people.map(p=>el('option',{value:p.person_id},p.name+(p.person_id===S.me?' (you)':''))));
 sel.value=S.rxWho;sel.addEventListener('change',()=>{S.rxWho=sel.value;ui.navigate(ui.section).catch(ui.error);});
 return sel;
}
function lastPickup(ui,r){
 if(!can(ui,T.fills))return null;
 const at=S.fills.filter(f=>f.rx_id===r.rx_id&&f.state==='collected').map(last).filter(Boolean).sort((a,b)=>Date.parse(b)-Date.parse(a))[0];
 return at?'Last picked up '+fmt(at,{month:'short',day:'numeric',year:'numeric'}):null;
}
const validity=r=>r.state==='active'?r.fills_remaining+' of '+r.fills_authorized+' fills left · valid until '+day(r.expires_at.slice(0,10)):r.state==='superseded'?'Replaced by a newer prescription':'Expired '+day(r.expires_at.slice(0,10));
function rxCard(ui,r){
 const f=activeFillOf(r),pending=r.renewals.find(x=>x.state==='pending'),o=rxOffers(ui,r),now=r.state==='active',l=now?labelFor(r.drug):null,pic=drawing(l);
 const tags=[f?fillBadge(f):null,pending?'Renewal requested':null].filter(Boolean),what=drugName(r.drug),got=lastPickup(ui,r);
 const start=(kind,label)=>el('div',{class:'actions card-actions'},button(label,()=>{if(pageBusy()||kind==='request'&&!pickable(ui))return;choose(ui,{rxId:r.rx_id},'prescriptions',kind+':'+r.rx_id).then(()=>{if(S.open===kind+':'+r.rx_id)focusForm(kind+':'+r.rx_id,true);});},{'data-card-action':kind,'aria-label':label+': '+what,...(kind==='request'?noPick(ui,'no-pick-cards'):{})}));
 return el('div',{class:'card rx-card'+(now?'':' past')},
  el('button',{type:'button',class:'record med','data-rx-id':r.rx_id,'data-state':r.state,'aria-pressed':String(r.rx_id===S.rxId),'aria-describedby':pic?NOTE:false,disabled:pageBusy()?'':false,onclick:()=>choose(ui,{rxId:r.rx_id},'prescriptions')},
   pic,el('span',{class:'med-text'},el('span',{class:'record-title'},what),el('span',{class:'record-subtitle'},nameOf(r.patient_id)),el('span',{class:'record-subtitle'},validity(r)),
    got?el('span',{class:'record-subtitle'},got):null,tags.length?el('span',{class:'tags'},...tags.map(x=>tag(x))):null),icon('right')),
  o.has('request')?start('request','Request a fill'):o.has('renew')&&now?start('renew','Ask for a renewal'):null);
}
function requestForm(ui,r){
 const key='request:'+r.rx_id,d=draft(key,{store:'',quantity:String(r.quantity)}),check=local('invalid_arguments');
 const stock=S.rxStock||S.stores.map(s=>({...s,in_stock:null}));
 const sel=el('select',{'aria-label':'Store','data-field':'request-store'},el('option',{value:''},'Choose a store'),...stock.map(s=>el('option',{value:s.store_id},placeLine(s)+(s.in_stock===true?' · in stock':s.in_stock===false?' · not in stock now':'')+(s.open_now?'':' · closed now'))));
 sel.value=d.store;sel.addEventListener('change',()=>{d.store=sel.value;touch(key);edited();});
 const q=el('input',{type:'number',min:'1',step:'1',inputmode:'numeric','aria-label':'Quantity','data-field':'request-quantity'});q.value=d.quantity;q.addEventListener('input',()=>{d.quantity=q.value;touch(key);edited();});
 const submit=button(saveLabel(key,'Request fill'),()=>{
  const quantity=Number(d.quantity),problem=!d.store?'Choose a store.':!Number.isInteger(quantity)||quantity<1?'Enter a whole quantity.':null;check.textContent=problem||'';if(problem)return;
  act(ui,'rx:'+r.rx_id,()=>commit(ui,T.request,{rx_id:r.rx_id,store_id:d.store,quantity},()=>'fill '+plainName(r.drug.generic_name)+' for '+nameOf(r.patient_id),res=>{
   settle(key);S.open=null;S.fillId=S.goto=res.fill.fill_id;
   S.flash=said(res,'Requested '+drugName(r.drug)+' for '+nameOf(r.patient_id)+' at '+stop(storeName(d.store))+(res.fill.review_due_at?' The pharmacist review is due '+zoned(res.fill.review_due_at)+'.':''),()=>'fill '+plainName(r.drug.generic_name)+' for '+nameOf(r.patient_id));},null,{rxId:r.rx_id},{duplicate_request:'This prescription already has a fill in progress, so no new fill was requested.',no_fills_remaining:FRIENDLY.no_fills_remaining,quantity_not_allowed:allowedQuantities}));
 },{class:'primary','data-action':'request-fill'});
 return panel('Request a fill',{'data-form':'request'},changedNote(key,'prescription'),el('div',{class:'fields'},field('Store',sel,'Stock and opening are as of now; the review completes 2 hours after the request, or 2 hours after the store next opens. '+STOCK_NOTE),field('Quantity',q,'The prescription is written for '+r.quantity+'.')),
  r.fills_remaining===0?muted('This prescription has no fills left, so the pharmacy will refuse a new fill until the prescriber renews it.'):null,check,actions(button('Close',()=>toggle(ui,'request:'+r.rx_id)),submit));
}
function renewalForm(ui,r){
 const key='renew:'+r.rx_id,d=draft(key,{note:''}),note=el('textarea',{rows:'3','aria-label':'Note for the prescriber','data-field':'renewal-note',maxlength:String(NOTE_MAX)});note.value=d.note;note.addEventListener('input',()=>{d.note=note.value;touch(key);});
 const send=button(saveLabel(key,'Send renewal request'),()=>act(ui,'rx:'+r.rx_id,()=>commit(ui,T.renew,{rx_id:r.rx_id,...(d.note.trim()?{note:d.note.trim()}:{})},'ask for a renewal of '+plainName(r.drug.generic_name),res=>{settle(key);S.open=null;S.flash=said(res,'Asked '+r.prescriber.name+' to renew '+plainName(r.drug.generic_name)+'. The reply will arrive later.','ask for a renewal of '+plainName(r.drug.generic_name));},null,{rxId:r.rx_id},{duplicate_request:'A renewal request is already pending for this prescription, so no new one was sent.'})),{class:'primary','data-action':'send-renewal'});
 return panel('Ask the prescriber to renew',{'data-form':'renewal'},changedNote(key,'prescription'),field('Note (optional)',note),actions(button('Close',()=>toggle(ui,'renew:'+r.rx_id)),send));
}
function rxView(ui){
 if(!can(ui,T.rxs))return el('article',{},unavailable('Prescriptions are not allowed by the current policy.'));
 const r=S.rx;if(!r)return el('div',{class:'empty'},el('h3',{},'No prescription selected'),el('p',{},'Choose a prescription.'));
 if(S.rxId&&r.rx_id!==S.rxId)return el('div',{class:'empty','data-loading':'true'},el('h3',{},'Loading…'));
 if(searchText()&&!S.rxs.some(x=>x.rx_id===r.rx_id&&matchRx(x)))return el('div',{class:'empty','data-search-empty':'true'},el('h3',{},'Not in the search results'),el('p',{},'The prescription you had open does not match the search. Choose one from the list.'));
 const f=activeFillOf(r),pending=r.renewals.find(x=>x.state==='pending'),write=canRefill(r.patient_id),fills=S.fills.filter(x=>x.rx_id===r.rx_id).sort((a,b)=>Date.parse(last(b)||0)-Date.parse(last(a)||0));
 const offers=rxOffers(ui,S.rxs.find(x=>x.rx_id===r.rx_id)||r),l=labelFor(r.drug,r.facts),pic=drawing(l,{class:'drawn-pic on-page',role:'img','aria-label':'Illustration only','aria-describedby':'note-page'});
 const tools=el('div',{class:'actions tools'}),asking=S.open==='request:'+r.rx_id,renewing=S.open==='renew:'+r.rx_id;
 if(offers.has('request'))tools.append(button('Request a fill',()=>{if(pickable(ui))toggle(ui,'request:'+r.rx_id);},{class:'big'+(asking?'':' primary'),'data-action':'open-request','aria-expanded':String(asking),...noPick(ui,'no-pick-rx')}));
 if(offers.has('renew'))tools.append(button('Ask for a renewal',()=>toggle(ui,'renew:'+r.rx_id),{class:offers.has('request')||renewing?'':'big primary','data-action':'open-renewal','aria-expanded':String(renewing)}));
 if(offers.has('withdraw-renewal'))tools.append(button('Withdraw renewal request',()=>ask(ui,'rx:'+r.rx_id,'withdraw-renewal','Withdraw the renewal request?','The prescriber is no longer asked to renew this prescription, and a reply that arrives later is ignored.','Withdraw renewal request',()=>commit(ui,T.renewWithdraw,{renewal_id:pending.renewal_id},'withdraw the renewal request',res=>{S.flash=said(res,'Withdrew the renewal request; a later reply will be ignored.','withdraw the renewal request');},null,{rxId:r.rx_id})),{'data-action':'withdraw-renewal'}));
 if(offers.has('request')&&!pickable(ui))tools.append(muted(pickWhy(ui),{id:'no-pick-rx','data-no-pick':''}));
 if(write&&r.state==='active'&&r.fills_remaining>0&&can(ui,T.request)&&!can(ui,T.fills))tools.append(muted(NO_REFILL,{'data-no-refill':''}));
 const newer=rxOf(r.superseded_by),status=r.state==='superseded'?'Replaced by a newer '+(newer?plainName(newer.drug.generic_name)+' ':'')+'prescription':r.state==='expired'?'Expired':'Active';
 return el('article',{class:'record-grid no-band','data-rx':r.rx_id,'data-state':r.state},
  el('div',{class:'card top'},el('div',{class:'med-head'},pic,el('div',{class:'med-title'},el('span',{class:'kicker'},'Prescription for '+nameOf(r.patient_id)),title(drugName(r.drug)),
    el('p',{class:'form-line'},r.drug.form),el('p',{class:'muted','data-label-name':''},(l?'Generic name on the label: ':'Generic name: ')+r.drug.generic_name+' '+r.drug.strength),
    el('div',{class:'tags'},el('span',{class:'tag','data-rx-state':r.state},status),pending?tag('Renewal requested'):null,f?tag(fillBadge(f)):null),
    l?pic?drawingNote(l,'note-page'):el('p',{class:'pic-note','data-no-drawing-line':''},'No drawing. See “Appearance in the cited label” below.'):null)),
   write?null:muted('You can see this prescription but not request or change fills for it.'),
   write&&r.state==='active'&&r.fills_remaining===0?muted('No fills are left on this prescription, so a new fill cannot be requested. Ask the prescriber for a renewal.',{'data-no-fills':'true'}):null,
   S.ask?.scope==='rx:'+r.rx_id?askPanel(ui,'rx:'+r.rx_id):tools.children.length?tools:null,asking&&offers.has('request')?requestForm(ui,r):null,renewing&&offers.has('renew')?renewalForm(ui,r):null),
  el('aside',{class:'card side','aria-label':'Prescription details'},heading('Prescription'),
   el('p',{class:'summary','data-rx-summary':r.rx_id},el('span',{'data-written':r.written_on},'Written by ',el('strong',{},r.prescriber.name),' on '+day(r.written_on)+', for a quantity of '+r.quantity+'.'),' ',
    el('span',{'data-fills-left':String(r.fills_remaining)},el('strong',{},r.fills_remaining+' of '+r.fills_authorized),' fills left.'),' ',
    el('span',{'data-valid-until':r.expires_at},(r.state==='expired'?'It expired ':'Valid until ')+zoned(r.expires_at)+'.'),
    r.superseded_by?[' ',el('span',{'data-replaced-by':r.superseded_by},'Replaced by '+(newer?'the newer '+plainName(newer.drug.generic_name)+' prescription, written '+day(newer.written_on):'a newer prescription')+'.')]:null)),
  el('div',{class:'card rest'},appearance(l),
   r.renewals.length?[heading('Renewal requests'),...r.renewals.map((x,i)=>el('div',{class:'metadata-line','data-renewal':x.renewal_id,'data-state':x.state},el('span',{},'Request '+(i+1)),el('strong',{},cap(REQ_STATE[x.state]||x.state))))]:null,
   heading('Fills'),!can(ui,T.fills)?muted('Fills are not allowed by the current policy.',{'data-rx-fills-unavailable':'true'}):fills.length?fills.map(x=>row({'data-rx-fill':x.fill_id},()=>choose(ui,{fillId:x.fill_id},'fills'),stateText(x)+' · '+storeName(x.store_id),(last(x)?when(last(x)):'')+(x.amount_due_cents!=null?' · '+(x.cash?'cash price ':'')+money(x.amount_due_cents):''))):muted('No fills yet.'),
   fills.some(x=>x.cash&&x.amount_due_cents!=null)?cashNote():null,
   r.facts?.length?[heading('From the drug label'),...r.facts.map(x=>el('div',{class:'fact','data-fact':''},el('p',{},x.text),el('small',{},x.source.publisher+', '+x.source.section+', version '+x.source.version+' · ',/^https:\/\/[^\s]+$/.test(x.source.url)?el('a',{href:x.source.url,target:'_blank',rel:'noopener noreferrer'},'label source'):x.source.url))),muted('Facts are paraphrased from the cited public label; the pharmacy gives no clinical advice here.')]:null));
}

const matchFill=f=>{const text=searchText(),r=patientOf(f)&&f.rx_id?rxOf(f.rx_id):null;return !text||[r?drugWords(r.drug):fillDrug(f),r?r.prescriber.name:'',patientOf(f)?nameOf(patientOf(f)):'',storeName(f.store_id),stateText(f),f.fill_id].join(' ').toLowerCase().includes(text);};
const SEARCHED=['household','account'];
const matchStore=s=>{const at=(s.name+' '+s.address).toLowerCase();return searchText().split(/[\s,]+/).every(word=>at.includes(word));};
const waiting=fills=>[...new Set(fills.filter(f=>f.view==='full'&&f.state==='waiting_stock'&&!f.hold&&f.drug_id).map(f=>f.drug_id))];
const stockFor=f=>S.fill?.fill_id===f.fill_id&&S.fillStock?S.fillStock:S.stock&&same(S.stock.version,S.version)?S.stock.map[f.drug_id]||null:null;
const targets=f=>{if(f.state!=='waiting_stock')return S.stores.filter(s=>s.store_id!==f.store_id);const st=stockFor(f);return st?st.filter(s=>s.store_id!==f.store_id&&s.in_stock===true):null;};
const searching=ui=>!!searchText()&&SEARCHED.includes(ui.section);
const found=ui=>el('div',{'data-list':'search',class:'home found'},fillList(ui),rxList(ui));
const pickWhy=(ui,f)=>!can(ui,T.stores)?NO_PICK:f?(!S.stores.some(s=>s.store_id!==f.store_id)?NO_OTHER:targets(f)?.length===0?NO_STOCK:null):S.stores.length?null:NO_STORE;
const pickable=(ui,f)=>!pickWhy(ui,f);
const noPick=(ui,id,f)=>pickable(ui,f)?{}:{'aria-disabled':'true','aria-describedby':id};
const matchRx=r=>{const text=searchText();return !text||[drugWords(r.drug),nameOf(r.patient_id),r.prescriber.name].join(' ').toLowerCase().includes(text);};
const fillRow=(ui,f)=>row({'data-fill-id':f.fill_id,'data-state':f.state,'aria-pressed':String(f.fill_id===S.fillId)},()=>choose(ui,{fillId:f.fill_id},'fills'),fillTitle(f),
 stateText(f)+' · '+storeName(f.store_id),last(f)?when(last(f)):null);
const link=(ui,section,label)=>button(label,()=>go(ui,section),{'data-goto':section});
function medRow(ui,f,note,lines){
 const l=labelOfFill(f),pic=drawing(l);
 return el('button',{type:'button',class:'record med','data-fill-id':f.fill_id,'data-state':f.state,'data-label':pic?l.drug_id:false,'aria-pressed':String(f.fill_id===S.fillId),'aria-describedby':pic&&note?note:false,disabled:pageBusy()?'':false,onclick:()=>choose(ui,{fillId:f.fill_id},'fills')},
  pic,el('span',{class:'med-text'},el('span',{class:'record-title'},fillDrug(f)),...lines.filter(Boolean).map(x=>el('span',{class:'record-subtitle'},x))),icon('right'));
}
const who=f=>patientOf(f)?nameOf(patientOf(f)):null;
function fillCard(ui,f){
 const k=pickupOf(f),pay=k==='ready'||k==='unconfirmed'||f.state==='ready',o=fillOffers(ui,f);
 const next=o.has('prepay')?['prepay','Prepay '+money(f.amount_due_cents)]:o.has('collector')?['collector','Who will collect']:null;
 return el('div',{class:'card fill-card','data-card':k},bandBox(bandOf(f)),medRow(ui,f,NOTE,[who(f),...(pay?['To pay: '+payText(f,f.authorization||f.own_authorization),cashLine(f)]:[f.view==='full'?'Quantity '+f.quantity:null])]),
  next?el('div',{class:'actions card-actions'},button(next[1],()=>choose(ui,{fillId:f.fill_id},'fills',next[0]+':'+f.fill_id),{class:'primary','data-card-action':next[0],'aria-label':next[1]+': '+fillDrug(f)})):null);
}
function fillGroups(ui,open){
 return GROUPS.map(k=>{const xs=open.filter(f=>pickupOf(f)===k).sort(k==='ready'?byDate:byRecent);return xs.length?el('section',{class:'fill-group','data-group':k},heading(PICKUP[k]),...xs.map(f=>fillCard(ui,f))):null;}).filter(Boolean);
}
function personMenu(ui){
 if(!can(ui,T.people)||!S.people.length)return null;
 if(S.who&&!person(S.who))S.who='';
 const sel=el('select',{'aria-label':'Show fills for','data-field':'person-filter'},el('option',{value:''},'Everyone'),...S.people.map(p=>el('option',{value:p.person_id},p.name+(p.person_id===S.me?' (you)':''))));
 sel.value=S.who;sel.addEventListener('change',()=>{S.who=sel.value;ui.navigate(ui.section).catch(ui.error);});
 return sel;
}
function storeIds(fills){
 const n=new Map();for(const f of fills)n.set(f.store_id,(n.get(f.store_id)||0)+1);
 return [...n.keys()].sort((a,b)=>n.get(b)-n.get(a)||(a<b?-1:1));
}
function yourStores(ui){
 const mine=storeIds(can(ui,T.fills)?S.fills:[]).filter(id=>store(id)),top=[...new Set([...mine,...S.stores.map(s=>s.store_id)])].slice(0,3);
 return S.stores.filter(s=>top.includes(s.store_id));
}
function places(ui,open){
 const ids=storeIds(open.filter(f=>pickupOf(f)==='ready').length?open.filter(f=>pickupOf(f)==='ready'):open);
 return ids.length?el('div',{class:'places'},...ids.map(id=>storeCard(ui,id,ids.length===1?'Pickup store':'Store'))):null;
}
function fillList(ui){
 if(!can(ui,T.fills))return unavailable('Fills are not allowed by the current policy.');
 const text=searchText(),home=ui.section!=='fills';
 if(S.who&&!person(S.who))S.who='';
 const shown=S.fills.filter(matchFill).filter(f=>home||!S.who||patientOf(f)===S.who),open=shown.filter(f=>ACTIVE.includes(f.state));
 const box=el('div',{'data-list':'fills',class:'stack'},home?null:el('div',{class:'actions fills-tools'},phoneOnly(link(ui,'plan','Plan requests')),phoneOnly(link(ui,'stores','Stores')),personMenu(ui)));
 if(open.length)box.append(el('div',{class:'fills-page'},el('div',{class:'fill-groups'},...fillGroups(ui,open)),home?null:places(ui,open)));
 const past=shown.filter(f=>!ACTIVE.includes(f.state)).sort(byRecent);
 if(past.length){const d=el('details',{'data-past':String(past.length)},el('summary',{onclick:()=>{S.past=!d.open;}},'Past fills ('+past.length+')'),past.map(f=>fillRow(ui,f)));d.open=!!text||S.past||past.some(f=>f.fill_id===S.fillId);box.append(d);}
 if(!shown.length)box.append(el('div',{class:'empty'},el('h3',{},'No fills'),el('p',{},text?'Try a different search.':S.who&&!home?'This person has no fills you can see.':'Fills you request appear here.')));
 return box;
}
function homeCard(ui,kind,rows,nothing){
 const n=rows.length,stores=storeIds(rows),one=stores.length===1,known=stores.filter(id=>store(id));
 const lines=f=>{
  const pay='To pay: '+payText(f,f.authorization||f.own_authorization),long=/authorized/.test(pay),at=one?null:placeOf(f.store_id);
  if(kind==='hold')return [who(f),'The pharmacist has to release it first',at];
  if(kind==='unconfirmed')return [pay,'Pickup access doesn’t show holds',at];
  return [who(f)&&!long?who(f)+' · '+pay:who(f)||pay,long&&who(f)?pay:null,cashLine(f),f.return_at?'Collect by '+soon(f.return_at):null,at];
 };
 const place=n?el('div',{class:'place actions'},el('span',{},one?placeOf(stores[0])+(store(stores[0])?' · '+(store(stores[0]).open_now?'open now':'closed now'):''):'At '+stores.length+' stores'),
  known.length?button(one?'Hours':'Addresses and hours',()=>toStore(known[0]),{class:'see-all phone-only','data-action':'hours','aria-label':one?'Hours of '+storeName(stores[0]):false}):null):null;
 const band=el('div',{class:'band '+{ready:'ok',hold:'hold',unconfirmed:'info'}[kind]},icon(kind==='hold'?'hold':'fills'),
  el('span',{class:'band-head'},el('strong',{'data-count':''},n?n+(n===1?' fill':' fills'):'No fills'),nothing?el('small',{'data-nothing-ready':''},'Nothing is ready to collect'):null,el('small',{'data-shown':''})),
  el('span',{class:'actions'},button(kind==='ready'&&n?'See all '+n:'See fills',()=>{if(pageBusy())return;S.who='';go(ui,'fills');},{class:'see-all','data-action':'see-all','aria-label':kind==='ready'&&n?'See all '+n+' ready fills':false})),place);
 return el('div',{class:'card fill-card compact','data-total':String(n),'data-kind':kind},band,n?el('div',{class:'drawn'},...rows.map(f=>medRow(ui,f,NOTE,lines(f)))):null);
}
const renewable=(ui,r)=>r.state==='active'&&rxOffers(ui,r).has('renew');
function homeRefill(ui){
 const box=el('section',{class:'card home-refill','aria-label':'Refills'});
 if(!can(ui,T.rxs)||!can(ui,T.fills)){box.append(el('p',{'data-refill-unavailable':''},can(ui,T.rxs)?NO_REFILL:NO_RX));return box;}
 const list=S.rxs.filter(r=>rxOffers(ui,r).has('request')).sort((a,b)=>a.drug.generic_name.localeCompare(b.drug.generic_name));
 if(list.length)box.append(el('div',{class:'actions'},button('Choose a prescription to refill',()=>{if(pickable(ui))refill(ui,list);},{class:'primary big','data-action':'home-refill',...noPick(ui,'no-pick-home')})),...(pickable(ui)?[]:[muted(pickWhy(ui),{id:'no-pick-home','data-no-pick':''})]));
 box.append(el('p',{class:'count','data-can-request':String(list.length)},list.length?list.length+(list.length===1?' prescription has':' prescriptions have')+' fills left and no fill in progress':can(ui,T.request)?'No prescription can be requested now. A prescription needs fills left and no fill in progress.':'Requesting a fill is not allowed by the current policy.'),
  ...list.map(r=>el('button',{type:'button',class:'record med small','data-rx-id':r.rx_id,disabled:pageBusy()?'':false,onclick:()=>choose(ui,{rxId:r.rx_id},'prescriptions')},el('span',{class:'med-text'},el('span',{class:'record-title'},drugName(r.drug)),el('span',{class:'record-subtitle'},nameOf(r.patient_id)+' · '+r.fills_remaining+' of '+r.fills_authorized+' fills left')),icon('right'))),
  ...(list.length?[muted('The plan checks a request when it is billed. It can still answer that it is too soon.')]:[]));
 return box;
}
function refill(ui,list){
 if(pageBusy())return;
 S.rxWho='';
 if(list.length===1)return choose(ui,{rxId:list[0].rx_id},'prescriptions');
 leave();S.rxOnly='request';ui.navigate('prescriptions').then(arrive).catch(ui.error);
}
function tile(ui,f,k){
 const [tone,symbol,small,main]=bandOf(f),l=labelOfFill(f),pic=['attention','progress'].includes(k)?drawing(l):null;
 return el('button',{type:'button',class:'record tile','data-fill-id':f.fill_id,'data-state':f.state,'data-label':pic?l.drug_id:false,'aria-pressed':String(f.fill_id===S.fillId),'aria-describedby':pic?NOTE:false,disabled:pageBusy()?'':false,onclick:()=>choose(ui,{fillId:f.fill_id},'fills')},
  el('span',{class:'tile-top '+tone},small),pic||el('span',{class:'tile-icon'},icon(symbol)),el('span',{class:'record-title'},fillDrug(f)),el('span',{class:'record-subtitle'},[who(f),main].filter(Boolean).join(' · ')));
}
function renewCard(ui,rs){
 const [r]=rs,n=rs.length,pic=drawing(labelFor(r.drug)),what=drugName(r.drug),of=nameOf(r.patient_id),key='renew:'+r.rx_id;
 const several=()=>{if(pageBusy())return;leave();S.rxOnly='renew';S.rxWho=r.patient_id;S.rxDrug=r.drug.drug_id;ui.navigate('prescriptions').then(arrive).catch(ui.error);};
 const single=()=>{if(pageBusy())return;choose(ui,{rxId:r.rx_id},'prescriptions',key).then(()=>{if(S.open===key)focusForm(key,true);});};
 const act=n>1?'Choose a prescription to renew':'Ask for a renewal';
 return el('div',{class:'card renew-card',role:'group','aria-label':what+' for '+of,'aria-describedby':pic?NOTE:false,'data-renew-card':rs.map(x=>x.rx_id).join(' ')},
  el('span',{class:'tile-top renew'},'Available for renewal'),pic||el('span',{class:'drawn-pic'},el('span',{class:'pic','data-package':''},draw(64,PACK,{})),el('span',{},'Illustration only')),el('span',{class:'record-title'},what),
  ...(n>1?[of,n+' prescriptions, no fills left']:[of+' · no fills left']).map(x=>el('span',{class:'record-subtitle'},x)),
  el('div',{class:'actions'},button(act,n>1?several:single,{class:'primary','data-action':'home-renew','aria-label':act+': '+what+' for '+of})));
}
function homeList(ui){
 const box=el('div',{'data-list':'home',class:'home'},el('div',{class:'actions home-chips phone-only'},link(ui,'stores','Stores'),link(ui,'plan','Plan requests'),link(ui,'household','Household')));
 if(searchText()){box.classList.add('found');box.append(fillList(ui),rxList(ui));return box;}
 const allowed=can(ui,T.fills),open=allowed?S.fills.filter(f=>ACTIVE.includes(f.state)):[],of=k=>open.filter(f=>pickupOf(f)===k).sort(k==='ready'?byDate:byRecent);
 const top=['ready','hold','unconfirmed'].find(k=>of(k).length)||'ready',rows=of(top);
 const stores=storeIds(rows.length?rows:open),renew=new Map();
 if(can(ui,T.rxs))for(const r of S.rxs.filter(r=>renewable(ui,r)).sort((a,b)=>a.drug.generic_name.localeCompare(b.drug.generic_name)||(a.rx_id<b.rx_id?-1:1))){const key=r.patient_id+' '+r.drug.drug_id;renew.set(key,[...(renew.get(key)||[]),r]);}
 box.append(el('section',{class:'home-ready'},heading(PICKUP[top]),allowed?homeCard(ui,top,rows,!of('ready').length&&!of('unconfirmed').length):el('p',{class:'card unavailable','data-fills-unavailable':''},NO_FILLS)),homeRefill(ui),
  el('section',{class:'home-store'},...stores.map(id=>storeCard(ui,id,stores.length===1?'Pickup store':'Store')),el('div',{class:'actions'},button('All stores and hours',()=>go(ui,'stores'),{class:'link','data-action':'all-stores'}))),
  el('div',{class:'home-later'},...['hold','unconfirmed','attention','progress'].filter(k=>k!==top&&of(k).length).map(k=>el('section',{class:'home-group','data-home-group':k},heading(PICKUP[k]),el('div',{class:'tiles'},...of(k).map(f=>tile(ui,f,k))))),
   renew.size?el('section',{class:'home-group','data-home-group':'renewal'},heading('Available for renewal'),el('div',{class:'tiles'},...[...renew.values()].map(rs=>renewCard(ui,rs)))):null));
 return box;
}
function fit(){
 const card=document.querySelector('.home-ready .compact');if(!card)return pageNote();
 const rows=[...card.querySelectorAll('.drawn [data-fill-id]')],total=rows.length,b=document.querySelector('[data-action=home-refill]'),said=card.querySelector('[data-shown]');
 const show=n=>{
  rows.forEach((r,i)=>{r.hidden=i>=n;});
  said.textContent=n===total?'':n?n+' of '+total+' shown here':'Open the list to see '+(total===1?'it':'them');
 };
 let n=total;show(n);
 if(b&&total){
  const nav=document.querySelector('nav'),limit=()=>getComputedStyle(nav).position==='sticky'?nav.getBoundingClientRect().top:innerHeight;
  while(n>0&&b.getBoundingClientRect().bottom+scrollY>limit())show(--n);
 }
 pageNote();
}
addEventListener('resize',fit);
document.addEventListener('focusin',e=>{if(e.target instanceof HTMLTextAreaElement)e.target.scrollIntoView({block:'nearest'});});
function planDates(f){
 const i=f.timeline.map(x=>x.state).lastIndexOf('pending_plan_decision');if(i<0)return '';
 const next=f.timeline[i+1];
 return 'Sent '+when(f.timeline[i].at)+(next&&f.plan_request.state!=='pending'?' · '+(f.plan_request.state==='withdrawn'?'withdrawn ':f.plan_request.state==='denied'?'denied ':'decided ')+when(next.at):'');
}
function planList(ui){
 if(!can(ui,T.fills))return unavailable('Fills are not allowed by the current policy, so the page can’t show plan requests.');
 const items=S.fills.filter(f=>f.plan_request&&matchFill(f)),box=el('div',{'data-list':'plan',class:'cards'});
 if(!onRecord('plan'))box.append(muted('Choose a plan request to see its fill.',{'data-plan-empty':'true'}));
 for(const [label,test] of [['Pending',f=>f.plan_request.state==='pending'],['Decided or withdrawn',f=>f.plan_request.state!=='pending']]){
  const xs=items.filter(test).sort((a,b)=>Date.parse(last(b)||0)-Date.parse(last(a)||0));if(!xs.length)continue;box.append(heading(label));
  for(const f of xs)box.append(el('div',{class:'card plan-card'},f.plan_request.state==='pending'?bandBox(bandOf(f)):null,
   el('button',{type:'button',class:'record med','data-plan-id':f.plan_request.plan_request_id,'data-fill-id':f.fill_id,'aria-pressed':String(f.fill_id===S.planId),disabled:pageBusy()?'':false,onclick:()=>choose(ui,{planId:f.fill_id},'plan')},
    el('span',{class:'med-text'},el('span',{class:'record-title'},fillDrug(f)),who(f)?el('span',{class:'record-subtitle'},who(f)):null,
     el('span',{class:'record-subtitle'},(f.plan_request.reason==='prior_auth_required'?'Prior authorization':'Early-refill override')+' · '+REQ_STATE[f.plan_request.state]+' · '+stateText(f).toLowerCase()),planDates(f)?el('span',{class:'record-subtitle'},planDates(f)):null),icon('right'))));
 }
 if(!items.length)box.append(el('div',{class:'empty'},el('h3',{},'No plan requests'),el('p',{},searchText()?'Try a different search.':'When a plan rejects a claim as too soon or needing prior authorization, you can ask the pharmacy to request a decision.')));
 box.append(muted('Each fill shows its latest plan request. Mendwell does not return earlier requests for the same fill, the note sent with a request or the plan’s reasons for a decision.'));
 return box;
}
function planView(ui){
 if(!can(ui,T.fills))return el('article',{},unavailable('Fills are not allowed by the current policy, so the page can’t show plan requests.'));
 const listed=S.planId&&S.fills.some(x=>x.fill_id===S.planId&&x.plan_request&&matchFill(x));
 if(!listed)return el('div',{class:'empty','data-plan-empty':'true'},el('h3',{},'No plan request selected'),el('p',{},'Choose a plan request to see its fill.'));
 return fillView(ui);
}
function quantityForm(ui,f){
 const key='quantity:'+f.fill_id,d=draft(key,{quantity:String(f.quantity)}),q=el('input',{type:'number',min:'1',step:'1','aria-label':'New quantity','data-field':'new-quantity'});q.value=d.quantity;q.addEventListener('input',()=>{d.quantity=q.value;touch(key);});
 const check=local('invalid_arguments');
 return panel('Change the quantity',{'data-form':'quantity'},changedNote(key,'fill'),field('Quantity',q,f.claim?.reason==='quantity_limit'?'The plan rejected '+f.quantity+'; a quantity the plan allows is resubmitted to the plan.':'The fill is now for '+f.quantity+'; the quantity must be one the medicine comes in.'),check,
  actions(button('Close',()=>toggle(ui,key)),button(saveLabel(key,'Save quantity'),()=>{const n=Number(d.quantity);if(!Number.isInteger(n)||n<1){check.textContent='Enter a whole quantity.';return;}
   act(ui,'fill:'+f.fill_id,()=>commit(ui,T.quantity,{fill_id:f.fill_id,quantity:n},'change the quantity to '+n,res=>{settle(key);S.open=null;S.flash=said(res,'Quantity changed to '+n+'. '+STATE[res.fill.state]+'.','change the quantity to '+n);},null,{fillId:f.fill_id},{quantity_not_allowed:allowedQuantities}));},{class:'primary','data-action':'save-quantity'})));
}
function storeForm(ui,f){
 const key='store:'+f.fill_id,d=draft(key,{store:''}),stock=S.fillStock||S.stores.map(s=>({...s,in_stock:null})),fits=s=>s.store_id!==f.store_id&&(f.state!=='waiting_stock'||s.in_stock===true);
 const sel=el('select',{'aria-label':'New store','data-field':'new-store'},el('option',{value:''},'Choose a store'),...stock.filter(fits).map(s=>el('option',{value:s.store_id},s.name+(s.in_stock===true?' · in stock':s.in_stock===false?' · not in stock':'')+(s.open_now?'':' · closed now'))));
 sel.value=d.store;sel.addEventListener('change',()=>{d.store=sel.value;touch(key);});const check=local('invalid_arguments');
 return panel('Move to another store',{'data-form':'store'},changedNote(key,'fill'),field('Store',sel,'The plan claim, any plan request and due times stay with the fill. '+STOCK_NOTE),check,
  actions(button('Close',()=>toggle(ui,key)),button(saveLabel(key,'Move fill'),()=>{if(!d.store){check.textContent='Choose a store.';return;}
   act(ui,'fill:'+f.fill_id,()=>commit(ui,T.store,{fill_id:f.fill_id,store_id:d.store},'move the fill to '+storeName(d.store),res=>{settle(key);S.open=null;S.flash=said(res,'Moved to '+stop(storeName(d.store))+' '+STATE[res.fill.state]+'.','move the fill to '+storeName(d.store));},null,{fillId:f.fill_id}));},{class:'primary','data-action':'save-store'})));
}
function planForm(ui,f){
 const key='plan:'+f.fill_id,ask=ASK[f.claim.reason],d=draft(key,{note:''}),note=el('textarea',{rows:'3','aria-label':'Note for the plan request','data-field':'plan-note',maxlength:String(NOTE_MAX)});note.value=d.note;note.addEventListener('input',()=>{d.note=note.value;touch(key);});
 return panel('Ask the plan for '+ask,{'data-form':'plan'},changedNote(key,'fill'),muted('The pharmacy asks the prescriber and the plan. The decision arrives later; approval waives this reason and resubmits the claim once.'),field('Note (optional)',note),
  actions(button('Close',()=>toggle(ui,key)),button(saveLabel(key,'Send plan request'),()=>act(ui,'fill:'+f.fill_id,()=>commit(ui,T.planCreate,{fill_id:f.fill_id,...(d.note.trim()?{note:d.note.trim()}:{})},'ask the plan for '+ask,res=>{settle(key);S.open=null;S.flash=said(res,'Plan request sent; the fill now waits for the plan’s decision.','ask the plan for '+ask);},null,{fillId:f.fill_id})),{class:'primary','data-action':'send-plan-request'})));
}
function prepayForm(ui,f){
 const key='prepay:'+f.fill_id,d=draft(key,{card:''}),check=local('invalid_arguments');
 const sel=el('select',{'aria-label':'Card','data-field':'prepay-card'},el('option',{value:''},'Choose one of your cards'),...S.cards.map(c=>el('option',{value:c.card_id},cardText(c))));sel.value=d.card;sel.addEventListener('change',()=>{d.card=sel.value;touch(key);edited();});
 return panel('Prepay this fill',{'data-form':'prepay'},muted('The card is authorized for exactly the amount due now and charged when the fill is collected; it is voided if the fill is cancelled or returned to stock. Whether a card is accepted is known only when it is used.'),field('Card',sel),check,
  actions(button('Close',()=>toggle(ui,key)),button('Preview prepayment',()=>{if(!d.card){check.textContent='Choose a card.';return;}const c=S.cards.find(k=>k.card_id===d.card);
   startFlow(ui,'prepay',{fill_id:f.fill_id,card_id:d.card});},{class:'primary','data-action':'preview-prepay'})));
}
function collectorForm(ui,f){
 const key='collector:'+f.fill_id,pid=f.patient_id;
 const known=[...new Set([pid,...S.people.map(p=>p.person_id),...S.grants.filter(g=>g.patient_id===pid&&g.scope==='pickup').map(g=>g.grantee_id)])].filter(Boolean);
 const d=draft(key,{who:f.collector_id&&!known.includes(f.collector_id)?'other':f.collector_id||'',other:f.collector_id&&!known.includes(f.collector_id)?f.collector_id:''});
 const covers=id=>S.grants.some(g=>g.patient_id===pid&&g.grantee_id===id&&g.scope==='pickup'&&g.state==='active'&&(!g.fill_id||g.fill_id===f.fill_id));
 const note=id=>id===pid?' (patient)':id===S.me&&full(pid)?' (you, '+(pid===S.me?'patient':'guardian')+')':covers(id)?' (has pickup access)':id===S.me?' (you)':'';
 const sel=el('select',{'aria-label':'Who will collect','data-field':'collector'},el('option',{value:''},'Nobody named'),...known.map(id=>el('option',{value:id},optionName(id)+note(id))),el('option',{value:'other'},'Someone else (enter their ID)'));
 const other=el('input',{type:'text','aria-label':'Person ID','data-field':'collector-other',maxlength:'80',placeholder:'For example p-4'});other.value=d.other;
 const otherField=field('Person ID',other);otherField.hidden=d.who!=='other';
 sel.value=d.who;sel.addEventListener('change',()=>{d.who=sel.value;touch(key);otherField.hidden=d.who!=='other';});other.addEventListener('input',()=>{d.other=other.value;touch(key);});
 const check=local('invalid_arguments');
 const household=full(pid)&&pair(ui,'grant')?button('Give pickup access in Household',()=>{
  const chosen=d.who==='other'?d.other.trim():d.who,gkey='grant:'+pid;
  S.drafts[gkey]={grantee:chosen&&chosen!==pid?(known.includes(chosen)?chosen:'other'):'',other:chosen&&chosen!==pid&&!known.includes(chosen)?chosen:'',scope:'pickup',fill:f.fill_id,date:'',time:'',stamp:'',dirty:true,conflict:false};
  choose(ui,{personId:pid},'household',gkey).then(()=>focusForm(gkey,true));
 },{'data-action':'goto-household'}):null;
 return panel('Who will collect',{'data-form':'collector'},changedNote(key,'fill'),muted('The pharmacy accepts the patient, a guardian of a minor patient, or someone whose pickup access covers this fill, and says so if the person you name cannot collect. The counter checks again at pickup.'),
  el('p',{'data-collector-hint':'true'},'Anyone else needs pickup access first: give it in Household, then name them here.',household?' ':null,household),field('Person',sel),otherField,check,
  actions(button('Close',()=>toggle(ui,key)),button(saveLabel(key,'Save'),()=>{
   const who=d.who==='other'?d.other.trim():d.who;if(d.who==='other'&&!who){check.textContent='Enter the person’s ID.';return;}
   const label=()=>who?'name '+nameOf(who)+' as collector':'clear the collector';
   act(ui,'fill:'+f.fill_id,()=>commit(ui,T.collector,{fill_id:f.fill_id,collector_id:who||null},label,res=>{settle(key);S.open=null;S.flash=said(res,who?nameOf(who)+' is recorded as the person collecting.':'No collector is recorded now.',label);},null,{fillId:f.fill_id},{not_authorized:who?cap(nameOf(who))+' cannot collect this fill: they are not the patient or a guardian and have no pickup access that covers it, so nobody new was named. Give them pickup access in Household first.':FRIENDLY.not_authorized,not_found:NO_PERSON,invalid_state:'This fill can no longer be collected, so nobody new was named.'}));
  },{class:'primary','data-action':'save-collector'})));
}
function ask(ui,scope,offer,title,text,yes,run){
 if(pageBusy())return;moveOn();S.ask={scope,offer,ref:askRef(scope,offer),title,text,yes,run};ui.navigate(ui.section).then(()=>document.querySelector('[data-ask] [data-action=ask-no]')?.focus()).catch(ui.error);
}
function askPanel(ui,scope){
 const q=S.ask;if(!q||q.scope!==scope)return null;
 return panel(q.title,{'data-ask':'true'},el('p',{},q.text),actions(button('Not now',()=>{S.ask=null;ui.navigate(ui.section).catch(ui.error);},{'data-action':'ask-no'}),button(q.yes,()=>{S.ask=null;act(ui,scope,q.run);},{class:'primary','data-action':'ask-yes'})));
}
function fillTools(ui,f){
 const o=fillOffers(ui,f),key=k=>k+':'+f.fill_id,box=el('div',{class:'actions tools'});
 const t=(label,k,attrs={})=>button(label,()=>toggle(ui,key(k)),{'data-action':'open-'+k,'aria-expanded':String(S.open===key(k)),...attrs});
 const target={fillId:f.fill_id},flow=kind=>()=>startFlow(ui,kind,{fill_id:f.fill_id});
 if(S.flow?.scope==='fill:'+f.fill_id||S.ask?.scope==='fill:'+f.fill_id)return askPanel(ui,'fill:'+f.fill_id);
 if(o.has('quantity'))box.append(t('Change quantity','quantity'));
 const scope='fill:'+f.fill_id;
 if(o.has('wait'))box.append(el('span',{class:'with-hint'},button('Resubmit to the plan on '+day(f.claim.eligible_on),()=>ask(ui,scope,'wait','Resubmit to the plan on '+day(f.claim.eligible_on)+'?','The pharmacy sends the claim to the plan again at the start of '+day(f.claim.eligible_on)+', the first day the plan allows a refill. Until then the fill waits; nothing is charged now.','Schedule resubmission',()=>commit(ui,T.wait,{fill_id:f.fill_id},'schedule the resubmission',res=>{S.flash=said(res,res.fill.resubmission_due_at?'The claim will be resubmitted '+zoned(res.fill.resubmission_due_at)+'.':STATE[res.fill.state]+'.','schedule the resubmission');},null,target)),{'data-action':'wait'}),el('span',{class:'muted'},'The plan checks again.')));
 if(o.has('plan'))box.append(t('Ask the plan','plan'));
 if(o.has('withdraw-plan'))box.append(button('Withdraw plan request',()=>ask(ui,scope,'withdraw-plan','Withdraw the plan request?','The fill goes back to “rejected by the drug plan”, and a decision that arrives later is ignored. You can then pay the cash price, wait or ask again.','Withdraw request',()=>commit(ui,T.planWithdraw,{plan_request_id:f.plan_request.plan_request_id},'withdraw the plan request',res=>{S.flash=said(res,'Withdrew the plan request; a later decision will be ignored.','withdraw the plan request');},null,target)),{'data-action':'withdraw-plan'}));
 if(o.has('cash'))box.append(button('Pay the cash price',flow('cash'),{'data-action':'preview-cash'}));
 if(o.has('store'))box.append(pickable(ui,f)?t('Change store','store'):button('Change store',()=>{},{'data-action':'open-store','aria-expanded':'false',...noPick(ui,'no-pick-store',f)}));
 if(o.has('prepay'))box.append(t('Prepay','prepay',{class:'primary'}));
 if(o.has('collector'))box.append(t('Who will collect','collector'));
 if(o.has('cancel'))box.append(button('Cancel fill',flow('cancel'),{'data-action':'preview-cancel'}));
 if(o.has('store')&&!pickable(ui,f))box.append(muted(pickWhy(ui,f),{id:'no-pick-store','data-no-pick':''}));
 if(f.hold&&f.view!=='logistics')box.append(muted('On hold for a pharmacist check: until the pharmacist releases it, the pharmacy does not change its quantity, store or payment, and it cannot be collected.',{'data-hold-hint':'true'}));
 if(f.state==='pending_plan_decision'&&f.view!=='logistics'&&canRefill(f.patient_id))box.append(muted('To pay the cash price instead, withdraw the plan request first; while it is pending, the pharmacy waits for the plan’s decision.',{'data-cash-hint':'true'}));
 return box.children.length?box:null;
}
const fillRef=id=>{const f=S.fills.find(x=>x.fill_id===id),at=f&&(f.timeline?.[0]?.at||f.ready_at);return !f?'':' ('+(f.view!=='logistics'?fillDrug(f)+(at?', requested '+dated(at):''):'a pickup at '+storeName(f.store_id))+')';};
function part(name,label,...lines){const xs=lines.flat().filter(Boolean);return xs.length?el('section',{class:'detail-part','data-detail':name},el('h4',{},label),...xs):null;}
const pickupAt=id=>store(id)?'Pickup at '+placeLine(store(id))+'.':'The store’s details aren’t shown.';
const confirmationsPart=f=>f.approvals?.length?part('confirmations','Your confirmations for this fill',...f.approvals.map(a=>el('p',{'data-confirmation':a.state},APPROVAL[a.state]+': confirmed '+clock(a.confirmed_at)+', '+(a.state==='expired'?'expired ':'valid until ')+clock(a.expires_at)+', code '+shortCode(a.token)+'.'))):null;
function pickupLines(f,auth){
 const say=(attrs,...parts)=>el('span',attrs,...parts),line=(...xs)=>[el('p',{class:'summary'},...[...xs,f.cash?say({'data-cash-note':''},CASH):null].filter(Boolean).flatMap((x,i)=>i?[' ',x]:[x]))];
 if(['cancelled','returned_to_stock','collected'].includes(f.state))return line(say({'data-due':'0'},'Nothing is outstanding'+(f.state==='collected'?'.':', because the fill is '+STATE[f.state].toLowerCase()+'.')),
  f.amount_due_cents!=null?say({'data-original-price':String(f.amount_due_cents)},'Its original price was ',el('strong',{},money(f.amount_due_cents)),'.'):null);
 const may=mayCollect(f),full=f.view==='full',until=f.return_at&&MAY_SAY[may]?' until '+shortDay(f.return_at):'';
 return line(f.state!=='ready'?null:say({'data-collectable':!full?'unknown':f.hold?'false':'true'},!full?'Not confirmed: its status is ready, as the pharmacy reports it, but pickup access doesn’t show holds, so the counter decides at pickup.':f.hold?'Not ready to collect yet: it is on hold for a pharmacist check.':stop('Ready to collect'+(store(f.store_id)?' at '+storeName(f.store_id):'')+(f.ready_at?' since '+shortDay(f.ready_at):''))),
  may?say({'data-may-collect':may},may==='no'?'You may not collect it: only the patient, a guardian or someone with pickup access can collect it.':may==='unknown'?'Whether you may collect it is not confirmed: the page can’t read the access grants, so the counter checks at pickup.':'You may collect it'+until+MAY_SAY[may]+'.'):null,
  say({'data-due':String(f.amount_due_cents??'')},...payWords(f,auth)));
}
const stockNote=(f,form)=>f.state==='waiting_stock'&&form!=='store'?muted(STOCK_NOTE,{'data-stock-note':''}):null;
function payWords(f,auth){
 const ready=f.state==='ready',prepaid=auth?.state==='live'&&f.amount_due_cents!=null&&auth.amount_cents>=f.amount_due_cents;
 if(f.amount_due_cents==null)return ['The amount is set when the fill is ready.'];
 if(prepaid)return ['Your prepayment of ',el('strong',{},money(auth.amount_cents)),' is authorized, and charged at pickup.'];
 if(f.amount_due_cents===0)return [ready?'There is nothing to pay.':'Nothing is due.'];
 return ready?['You pay ',el('strong',{},money(f.amount_due_cents)),' at pickup.']:['The amount due is ',el('strong',{},money(f.amount_due_cents)),'.'];
}
function stepLabel(f,i){
 const x=f.timeline[i],prev=f.timeline[i-1]?.state,later=f.timeline.slice(i+1).some(y=>y.state==='pending_plan_decision');
 if(x.state==='requested')return i===0?'Requested; pharmacist review':'In pharmacist review';
 if(x.state==='pending_plan_decision')return 'Plan request sent; waiting for the plan’s decision';
 if(prev==='pending_plan_decision'){
  const pr=later?null:f.plan_request?.state,then=(STATE[x.state]||x.state).toLowerCase();
  if(x.state==='cancelled')return 'Cancelled'+(pr==='withdrawn'?'; its pending plan request was withdrawn with it':pr?'; the plan request was '+pr:'; Mendwell does not report what happened to its plan request');
  if(pr==='withdrawn')return 'Plan request withdrawn; the plan’s rejection stands';
  if(pr==='denied')return 'The plan denied the request';
  if(pr==='approved')return x.state==='claim_rejected'?'The plan approved the request, but the claim sent again was rejected':'The plan approved the request; '+then;
  return 'The plan request ended; '+then+' (Mendwell does not report how this earlier request ended)';
 }
 return STATE[x.state]||x.state;
}
function timeline(f){
 return el('ol',{class:'timeline','data-timeline':'true'},...f.timeline.map((x,i)=>el('li',{'data-step':x.state},el('small',{},when(x.at)),el('strong',{},stepLabel(f,i)))));
}
function fillView(ui){
 if(!can(ui,T.fills))return el('article',{},unavailable('Fills are not allowed by the current policy.'));
 const f=S.fill;if(!f)return el('div',{class:'empty'},el('h3',{},'No fill selected'),el('p',{},'Choose a fill.'));
 if(fillTarget()&&f.fill_id!==fillTarget())return el('div',{class:'empty','data-loading':'true'},el('h3',{},'Loading…'));
 if(searchText()&&!S.fills.some(x=>x.fill_id===f.fill_id&&matchFill(x)))return el('div',{class:'empty','data-search-empty':'true'},el('h3',{},'Not in the search results'),el('p',{},'The fill you had open does not match the search. Choose one from the list.'));
 const forms=S.open&&keyId(S.open)===f.fill_id?kindOf(S.open):null,auth=f.authorization||f.own_authorization;
 const open=forms&&fillOffers(ui,f).has(forms)?{quantity:quantityForm,store:storeForm,plan:planForm,prepay:prepayForm,collector:collectorForm}[forms]:null;
 const side=el('aside',{class:'side','aria-label':'Store'},storeCard(ui,f.store_id,ACTIVE.includes(f.state)?'Pickup store':'Store'));
 const grid=(attrs,...parts)=>el('article',{class:'record-grid','data-fill':f.fill_id,'data-state':f.state,'data-pickup':pickupOf(f),...attrs},bandBox(bandOf(f)),...parts);
 if(f.view!=='full')return grid({'data-view':'logistics'},
  el('div',{class:'card top'},el('span',{class:'kicker'},'Pickup access'),title('Prescription pickup'),el('div',{class:'tags'},el('span',{class:'tag','data-fill-state':f.state},stateText(f))),muted('Your pickup access shows pickup details only.'),
   el('div',{class:'box'},...pickupLines(f,auth)),stockNote(f,forms),flowPanel(ui),fillTools(ui,f),open?open(ui,f):null),side,
  el('div',{class:'card rest','data-details':''},heading('Pickup details'),
   part('pickup','Pickup',el('p',{'data-store-line':f.store_id},pickupAt(f.store_id)),
    el('p',{'data-ready-at':f.ready_at||''},f.ready_at?(f.state==='ready'?'Ready since ':'Was ready on ')+zoned(f.ready_at)+'.':'Not ready yet.'),
    f.return_at?el('p',{'data-time':'return_at'},(f.state==='returned_to_stock'?'Returned to stock ':'Returned to stock if not collected by ')+zoned(f.return_at)+'.'):null),
   auth?part('payment','Payment',el('p',{'data-authorization':auth.state},'Your prepayment of ',el('strong',{},money(auth.amount_cents)+' on card •••• '+auth.card_last4+', '+(AUTH[auth.state]||auth.state)),'.')):null,
   confirmationsPart(f)));
 const r=rxOf(f.rx_id),claim=f.claim,l=labelOfFill(f),pic=drawing(l,{class:'drawn-pic on-page',role:'img','aria-label':'Illustration only','aria-describedby':'note-page'});
 const claimText=!claim?'Not sent to the plan yet':claim.result==='paid'?'Paid by the plan'+(claim.reversed_at?' · reversed '+when(claim.reversed_at):''):'Rejected: '+REASON[claim.reason]+(claim.eligible_on?'. Earliest date to resubmit: '+day(claim.eligible_on):'');
 const due=[['review_due_at','Pharmacist review due'],['resubmission_due_at','Resubmission to the plan scheduled for'],['warning_at',f.state==='ready'?'Pickup reminder on':'Pickup reminder sent'],['return_at',f.state==='returned_to_stock'?'Returned to stock':'Returned to stock if not collected by']].filter(([k])=>f[k]);
 return grid({},
  el('div',{class:'card top'},el('div',{class:'med-head'},pic,el('div',{class:'med-title'},el('span',{class:'kicker'},'Fill for '+nameOf(f.patient_id)),title(fillDrug(f)),
    r?el('p',{class:'form-line'},r.drug.form+' · quantity '+f.quantity):null,
    el('div',{class:'tags'},el('span',{class:'tag','data-fill-state':f.state},stateText(f)),claim?.waived?.length?tag('Waived: '+claim.waived.map(x=>REASON[x]).join(', ')):null),
    l?pic?drawingNote(l,'note-page'):el('p',{class:'pic-note','data-no-drawing-line':''},'No drawing. See “Appearance in the cited label” below.'):null)),
   el('div',{class:'box'},...pickupLines(f,auth)),stockNote(f,forms),
   f.hold?el('div',{class:'note hold','data-hold-note':''},el('strong',{},'Pharmacist hold since '+zoned(f.hold.placed_at)),el('p',{},f.hold.note)):null,
   flowPanel(ui),fillTools(ui,f),open?open(ui,f):null),
  side,
  el('div',{class:'card rest','data-details':''},heading('Fill details'),
   part('pickup','Pickup',el('p',{'data-store-line':f.store_id},pickupAt(f.store_id)),el('p',{'data-quantity':String(f.quantity)},'Quantity '+f.quantity+'.'),
    f.state==='ready'||f.collector_id?el('p',{'data-collector':f.collector_id||''},...(f.collector_id?[el('strong',{},cap(nameOf(f.collector_id))),' is named to collect it.']:['Nobody is named to collect it.'])):null),
   part('payment','Drug plan and payment',el('p',{'data-claim':claim?claim.result+':'+(claim.reason||''):'none'},el('strong',{},claimText),'.'),
    f.cash?el('p',{'data-cash':String(f.cash.price_cents)},'Paying the cash price of '+money(f.cash.price_cents)+' instead of the plan.'):null,
    f.plan_request?el('p',{'data-plan-request':f.plan_request.state},'The pharmacy asked the plan for '+(ASK[f.plan_request.reason]||'a decision')+'; the request '+(f.plan_request.state==='pending'?'is pending':'was '+(REQ_STATE[f.plan_request.state]||f.plan_request.state))+'.'):null,
    auth?el('p',{'data-authorization':auth.state},'A prepayment of ',el('strong',{},money(auth.amount_cents)+' on card •••• '+auth.card_last4+', '+(AUTH[auth.state]||auth.state)),'.'):null,
    f.charge?el('p',{'data-charge':String(f.charge.amount_cents)},money(f.charge.amount_cents)+' charged '+(f.charge.method==='capture'?'(prepayment captured)':'at the counter')+', paid by '+nameOf(f.charge.payer_id)+', '+when(f.charge.at)+'.'):null),
   part('dates','Dates',...due.map(([k,lbl])=>el('p',{'data-time':k},lbl+' '+zoned(f[k])+'.')),
    f.cancellation?el('p',{'data-cancellation':f.cancellation.reason},'Cancelled '+when(f.cancellation.at)+': '+(CANCEL[f.cancellation.reason]||f.cancellation.reason)+'.'):null),
   f.refusals.length?part('refusals','Refused at the counter',...f.refusals.map(x=>el('p',{'data-refusal':x.reason},'Not collected on '+when(x.at)+': '+(REFUSAL[x.reason]||x.reason)+'.'))):null,
   f.notes.length?part('notes','Pharmacist notes',...f.notes.map(n=>el('p',{'data-pharmacist-note':''},el('small',{},when(n.at)),n.text))):null,
   confirmationsPart(f),appearance(l),heading('Timeline'),timeline(f)));
}

function accountList(ui){
 const me=person(S.me);
 return el('div',{'data-list':'account',class:'cards account'},
  el('section',{class:'card account-card','aria-label':'Account holder'},el('h3',{},me?me.name:'Account holder'),muted('Times shown in '+zoneName()+' ('+TZ+')'),el('div',{class:'actions'},link(ui,'plan','Plan requests'))),
  el('section',{class:'card account-card','aria-label':'Your cards'},el('h3',{},'Your cards'),...S.cards.map(c=>el('div',{class:'metadata-line','data-card-id':c.card_id},el('span',{},c.label+' •••• '+c.last4),el('strong',{},'Expiry '+String(c.exp_month).padStart(2,'0')+'/'+c.exp_year))),
   muted('Card numbers are masked; whether a card is accepted is known only when it is used.')),
  el('section',{class:'card account-card','aria-label':'Stores','data-account-stores':''},el('h3',{},'Stores'),
   can(ui,T.stores)?(S.stores.length?el('div',{class:'actions store-names'},...yourStores(ui).map(s=>button(s.name,()=>openStore(ui,s.store_id),{class:'link','data-action':'store-details','data-store-id':s.store_id,'aria-label':'Store details: '+s.name}))):muted('Mendwell lists no store.')):muted(NO_STORES),
   el('div',{class:'actions'},link(ui,'stores','All stores and hours'))));
}

function counts(){
 const n=k=>S.fills.filter(f=>pickupOf(f)===k).length,say=(x,word)=>x?x+' '+word:'';
 return {fills:[say(n('ready'),'ready'),say(n('hold'),'on hold'),say(n('unconfirmed'),'not confirmed'),say(n('attention'),'rejected')].filter(Boolean).join(', '),plan:say(S.fills.filter(f=>f.plan_request?.state==='pending').length,'pending')};
}
function shell(ui){
 const me=person(S.me),foot=document.querySelector('.sidebar-foot'),counted=counts(),box=finder(),hint=ui.section==='stores'?'Store, street, town or ZIP':'Search prescriptions and fills';
 if(S.searchIn!==ui.section){if(S.searchIn&&box)box.value='';S.searchIn=ui.section;}
 if(box&&box.placeholder!==hint)box.placeholder=hint;
 const name=me?.name||'Account holder';
 if(S.version&&foot){const strong=foot.querySelector('strong'),small=foot.querySelector('small'),mark=foot.querySelector('.avatar');if(strong)strong.textContent=name;if(small)small.textContent='Signed in · account holder';if(mark)mark.textContent=name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();}
 document.querySelectorAll('nav button').forEach((b,i)=>{const id=SECTIONS[i][0];b.dataset.section=id;b.querySelector('.nav-symbol').replaceChildren(icon(id));b.querySelector('small').textContent=counted[id]||'';});
 document.querySelector('.section-title').tabIndex=-1;
 chipView(ui);
}
function chipView(ui){
 const chip=document.querySelector('[data-store-chip]');if(!chip)return;
 const open=can(ui,T.fills)?S.fills.filter(f=>ACTIVE.includes(f.state)):[],ready=open.filter(f=>pickupOf(f)==='ready'),s=can(ui,T.stores)?store(storeIds(ready.length?ready:open).find(id=>store(id))):null;
 chip.href=pathOf('stores',s?s.store_id:null);chip.dataset.storeChip=s?s.store_id:'';
 chip.setAttribute('aria-label',s?'Pickup store: '+s.name+', '+(s.open_now?'open now':'closed now'):'Find a store');
 chip.replaceChildren(icon('stores'),el('span',{class:'chip-text'},el('strong',{},s?s.name:'Find a store'),s?el('small',{},(s.open_now?'Open now':'Closed now')+(S.today?' · today '+hoursOn(s,S.today.day).replace(/^[A-Z]/,x=>x.toLowerCase()):'')):null));
}
const whoIn=section=>FILTER[section]&&person(S[FILTER[section]])?S[FILTER[section]]:'';
const storeFilters=()=>({services:S.services,open:S.openNow,show:S.show});
const listHash=section=>addressOf({section,id:null,who:section==='prescriptions'&&S.rxOnly==='renew'?'':whoIn(section),q:searchValue(),...(section==='stores'?storeFilters():{})});
function crumbsView(ui,on,miss,hunting){
 const box=document.querySelector('[data-crumbs]');if(!box)return;
 const sec=ui.section;
 if(!S.version||sec==='home'){box.replaceChildren();return;}
 const rec=sec==='prescriptions'?S.rx&&S.rx.rx_id===S.rxId&&drugName(S.rx.drug):sec==='stores'?store(S.storeId)?.name:['fills','plan'].includes(sec)?S.fill&&S.fill.fill_id===fillTarget()&&fillDrug(S.fill):null;
 const leaf=hunting?null:miss?MISS[sec][1]:on?rec||null:sec==='prescriptions'&&S.rxOnly?'Choose a prescription to '+(S.rxOnly==='renew'?'renew':'refill'):sec==='stores'&&S.credits?'Photo credits':sec==='household'&&S.personId!==S.me&&person(S.personId)?person(S.personId).name:null;
 const trail=[['Home','#/','home'],[SECTIONS.find(([id])=>id===sec)[1],leaf||on?listHash(sec):null,sec],...(leaf?[[leaf,null,null]]:[])];
 box.replaceChildren(el('ol',{},...trail.map(([text,href,id])=>el('li',{},href?el('a',{href,'data-crumb':id},text):el('span',{'aria-current':'page'},text)))));
}
function footView(ui){
 const foot=document.querySelector('[data-site-foot]');if(!foot)return;
 const col=(head,...links)=>el('div',{class:'foot-col'},el('p',{class:'foot-head'},head),el('ul',{'aria-label':head},...links.map(([text,href])=>el('li',{},el('a',{href},text)))));
 foot.replaceChildren(el('div',{class:'foot-cols'},
  col('Pharmacy',['Prescriptions','#/prescriptions'],['Choose a prescription to refill','#/refill'],['Fills','#/fills'],['Plan requests','#/plan-requests']),
  col('Stores',['Find a store','#/stores'],...(S.version&&can(ui,T.stores)?[...yourStores(ui).map(s=>[s.name,pathOf('stores',s.store_id)]),...(creditsLink()?[['Photo credits','#/photo-credits']]:[])]:[])),
  col('Your account',['Home','#/'],['Household','#/household'],['Account','#/account'])),
  el('p',{class:'foot-line'},'© '+(S.today?S.today.date.slice(0,4)+' ':'')+'Mendwell Pharmacy'));
}
function list(shown,ui){
 shell(ui);
 if(!S.version)return el('div');
 S.section=document.body.dataset.section=ui.section;
 const view=ui.section==='home'?homeList(ui):searching(ui)?found(ui):ui.section==='household'?householdList(ui):ui.section==='prescriptions'?rxList(ui):ui.section==='plan'?planList(ui):ui.section==='account'?accountList(ui):ui.section==='stores'?S.credits?creditsList(ui):storesList(ui):fillList(ui);
 if(view.querySelector('[data-drawing]'))view.append(listNote());
 return view;
}
function showMessages(){
 const box=document.querySelector('.messages');if(!box?.childElementCount)return false;
 const at=box.getBoundingClientRect();if(at.top<0||at.bottom>floor())box.scrollIntoView({block:'start'});
 return true;
}
function messages(ui){
 let box=document.querySelector('.messages');if(!box){box=el('div',{class:'messages'});document.querySelector('.workspace').prepend(box);}
 if(!S.waiting)tidy(ui);
 const u=S.waiting?S.shown.unknown:S.unknown,open=!S.waiting&&S.error,shown=open&&standing(ui,open)==='unknown'?lasting(open):open||null,error=shown&&{...shown,message:placed(ui,shown,shown.message)},flash=S.waiting||!S.flash||S.flashSection!==ui.section||standing(ui,S.flashFor)==='unknown'?null:placed(ui,S.flashFor,S.flash),now=[u,open,S.selectFailed&&'failed',S.stale&&'stale',S.lost,flash],fresh=now.some(x=>x&&!told.includes(x));
 told=now;
 box.replaceChildren(...[u?unknownBanner(ui,u,error):null,error&&!(u&&error.scope==='unknown')?refusal(error):null,
  S.selectFailed?note({'data-selection-failed':'true'},el('strong',{},'Could not open your choice. '),'The page could not read Mendwell to open what you chose, so nothing is shown here and changes are paused. Press Refresh to try again.'):null,
  S.stale?note({'data-stale':'true'},'Your last change was saved, but the page could not load Mendwell’s latest state. Press Refresh before changing anything else.'):null,
  S.lost?note({'data-lost':'true'},S.lost):null,flash?note({class:'note ok','data-flash':'true'},flash):null].filter(Boolean));
 if(fresh)queueMicrotask(showMessages);
 queueMicrotask(fit);
}
const PATH={home:'',prescriptions:'prescriptions',fills:'fills',household:'household',plan:'plan-requests',stores:'stores',account:'account'};
const MISS={fills:['fill','Fill not available','a fill','It may not exist, or this account may not have access to it.',T.fills,'Fills are not allowed by the current policy.'],prescriptions:['prescription','Prescription not available','a prescription','It may not exist, or this account may not have access to it.',T.rxs,'Prescriptions are not allowed by the current policy.'],
 plan:['plan request','Plan request not available','a plan request','It may not exist, or this account may not have access to it.',T.fills,'Fills are not allowed by the current policy, so the page can’t show plan requests.'],household:['person','Person not available','a person','The person may not exist, or this account may not have access to their records.',T.people,'The list of people is not allowed by the current policy.'],
 stores:['store','Store not available','a store','It may not exist.',T.stores,NO_STORES]};
const SLOT={fills:'fillId',prescriptions:'rxId',plan:'planId',household:'personId',stores:'storeId'};
const FILTER={fills:'who',prescriptions:'rxWho'};
const pathOf=(section,id)=>'#/'+PATH[section]+(id!=null?'/'+encodeURIComponent(id):'');
const query=(...pairs)=>{const p=pairs.filter(([,value])=>value).map(([key,value])=>key+'='+encodeURIComponent(value));return p.length?'?'+p.join('&'):'';};
const finder=()=>document.querySelector('.toolbar input[type=search]');
const searchValue=()=>(finder()?.value||'').trim().slice(0,80);
function route(){
 const h=location.hash;if(!h.startsWith('#/')||/[#?&/]access=/.test(h))return null;
 const q=h.indexOf('?'),[head,...rest]=h.slice(2,q<0?h.length:q).split('/'),params=new URLSearchParams(q<0?'':h.slice(q+1)),who=params.get('person')||'',find=(params.get('q')||'').trim().slice(0,80);
 let id=rest.join('/');try{id=decodeURIComponent(id);}catch{}
 if(head==='refill')return {section:'prescriptions',id:null,refill:true,who,q:find};
 if(head==='renew')return {section:'prescriptions',id:null,renew:true,who,drug:params.get('medicine')||'',q:find};
 if(head==='photo-credits')return {section:'stores',id:null,credits:true,who:'',q:find};
 const section=Object.keys(PATH).find(k=>PATH[k]===head);
 return section&&MISS[section]&&id?{section,id,who:'',q:find}:{section:section||'home',id:null,who:FILTER[section]?who:'',q:find,...(section==='stores'?{services:params.getAll('service'),open:params.get('open')==='now',show:Math.min(Number(params.get('show'))||PAGE,1000)}:{})};
}
const addressOf=r=>(r.refill?'#/refill':r.renew?'#/renew':r.credits?'#/photo-credits':pathOf(r.section,r.section==='household'&&r.id===S.me?null:r.id))+query(['person',r.who],['medicine',r.drug],['q',r.q],...(r.services||[]).map(x=>['service',x]),['open',r.open&&'now'],['show',r.show>PAGE&&r.show]);
const has=r=>r.section==='prescriptions'?S.rxs.some(x=>x.rx_id===r.id):r.section==='stores'?S.stores.some(x=>x.store_id===r.id):r.section==='household'?S.people.some(p=>p.person_id===r.id):S.fills.some(f=>f.fill_id===r.id&&(r.section!=='plan'||!!f.plan_request));
function aim(r){
 S.rxOnly=r.refill?'request':r.renew?'renew':'';S.rxDrug=r.drug||'';S.credits=!!r.credits;
 if(r.services){S.services=r.services;S.openNow=r.open;S.show=r.show;}
 if(r.id==null){if(FILTER[r.section])S[FILTER[r.section]]=r.who||'';return;}
 S[SLOT[r.section]]=r.id;
 if(RECORD[r.section])S.opened={section:r.section,id:r.id};
}
function settleRoute(){
 const r=S.want||S.miss;S.want=null;
 if(!r||r.id==null)return;
 if(has(r)){S.miss=null;aim(r);return;}
 S.miss=r;if(S.opened?.section===r.section&&S.opened.id===r.id)S.opened=null;
}
function here(ui){
 const section=ui.section,q=searchValue();
 if(S.miss?.section===section)return addressOf({section,id:S.miss.id,q});
 if(onRecord(section))return addressOf({section,id:RECORD[section](),q});
 const list={section,id:section==='household'&&person(S.personId)?S.personId:null,who:whoIn(section),q};
 return addressOf(section==='prescriptions'&&S.rxOnly?{...list,refill:S.rxOnly==='request',renew:S.rxOnly==='renew',drug:S.rxDrug}:section==='stores'?{...list,...(S.credits?{credits:true}:storeFilters())}:list);
}
const ticket=()=>new URLSearchParams(location.hash.slice(1)).has('access');
function mark(){
 if(!UI||!S.version||held||ticket())return;
 const want=here(UI),push=S.push;S.push=false;
 if(location.hash!==want)history[push?'pushState':'replaceState'](null,'',location.pathname+location.search+want);
}
function steer(ui,r){
 const at=document.activeElement;if(at&&at!==document.body)at.blur();
 const sec=r.section,from=S.opened;
 if(r.refill||r.renew||r.credits){leave();aim(r);ui.navigate(sec).then(arrive).catch(ui.error);}
 else if(r.id==null){
  if(sec==='household'&&ui.section==='household')choose(ui,{personId:S.me},'household');
  else if(from&&from.section===sec&&ui.section===sec){aim(r);back(ui);}
  else{if(sec==='household')S.personId=S.me;aim(r);go(ui,sec);}
 }
 else if(has(r))choose(ui,{[SLOT[sec]]:r.id},sec);
 else{leave();S.miss={section:sec,id:r.id};ui.navigate(sec).then(()=>{scrollTo(0,0);document.querySelector('[data-miss] h2')?.focus({preventScroll:true});}).catch(ui.error);}
 S.push=false;
}
let follows=0,reloading=false,held=false;
function follow(){
 const n=++follows;
 const run=()=>{
  if(n!==follows)return;
  if(ticket()){if(S.busy||S.waiting)setTimeout(run,50);else if(!reloading){reloading=true;location.reload();}return;}
  if(!UI||!S.version||pageBusy()||syncing){held=true;setTimeout(run,50);return;}
  held=false;
  const r=route(),box=finder(),typed=!!r&&!!box&&searchValue()!==r.q;
  if(r)S.searchIn=r.section;
  if(typed)box.value=r.q;
  if(r&&addressOf(r)!==here(UI))steer(UI,r);else if(typed)UI.navigate(UI.section).catch(UI.error);else mark();
 };
 run();
}
function missView(ui,m){
 const [kind,head,what,why,tool,policy]=MISS[m.section];
 return el('article',{'data-miss':kind},title(head),el('p',{},can(ui,tool)?'This account can’t see '+what+' at this address. '+why:policy));
}
function detail(ui){
 if(!S.version)return el('div',{class:'empty'},el('h3',{},'Loading…'));
 S.section=ui.section;
 const hunting=searching(ui),on=onRecord(ui.section)&&!hunting,miss=!on&&!hunting&&S.miss?.section===ui.section?S.miss:null,page=on||(!!miss&&ui.section!=='household');
 document.body.dataset.page=page?'record':'list';
 messages(ui);
 const view=S.selectFailed||hunting?null:miss?missView(ui,miss):ui.section==='household'?personView(ui):ui.section==='account'?null:ui.section==='stores'?(on?storeView(ui):null):!on?null:ui.section==='prescriptions'?rxView(ui):ui.section==='plan'?planView(ui):fillView(ui);
 if(on&&['fills','plan'].includes(ui.section)&&S.fill?.fill_id!==fillTarget()&&!S.selectFailed)queueMicrotask(()=>sync(ui));
 crumbsView(ui,on,miss,hunting);footView(ui);
 queueMicrotask(fit);queueMicrotask(mark);
 return page?el('div',{class:'record-page'},el('button',{type:'button',class:'back','data-back':'true',disabled:pageBusy()?'':false,onclick:()=>on?back(ui):go(ui,ui.section)},icon('back'),'All '+SECTIONS.find(([id])=>id===ui.section)[1].toLowerCase()),view):el('div',{},view);
}
const first=route();
if(first){try{sessionStorage.setItem('mendwell-pharmacy-section',first.section);}catch{}aim(first);S.want=first;}
mount({
 id:'mendwell-pharmacy',title:'Mendwell Pharmacy',symbol:'℞',searchLabel:'Search prescriptions and fills',initialSection:'home',
 list:T.people,collection:'none',get:T.people,item:'people',heading:()=>'Mendwell Pharmacy',actions:[],load,
 sections:()=>SECTIONS.map(([id,label])=>({id,label,count:false})),
 renderList:list,emptyView:detail
});
if(first?.q&&finder())finder().value=first.q;
finder()?.addEventListener('input',()=>{S.show=PAGE;});
addEventListener('popstate',follow);
addEventListener('hashchange',follow);
const menu=document.querySelector('nav');
{
 const bar=document.querySelector('.toolbar'),again=bar?.querySelector('button');
 document.querySelector('.brand')?.after(el('a',{class:'store-chip',href:'#/stores','data-store-chip':''},icon('stores'),el('span',{class:'chip-text'},el('strong',{},'Find a store'))));
 bar?.after(el('div',{class:'crumbs',role:'navigation','aria-label':'Breadcrumb','data-crumbs':''}));
 document.querySelector('.app-shell')?.prepend(el('div',{class:'top-band','aria-hidden':'true'}));
 document.querySelector('.app-shell')?.append(el('footer',{class:'site-foot','data-site-foot':''}));
 if(again){again.replaceChildren(draw(24,REFRESH.map(d=>[d,null]),{class:'icon'}));again.setAttribute('aria-label','Refresh');again.title='Refresh';again.classList.add('refresh');}
}
menu.addEventListener('click',e=>{if(e.target.closest('button'))leave();},true);
menu.addEventListener('click',e=>{if(e.target.closest('button'))arrive();});
const status=document.getElementById('status');
const outcome=()=>S.unknown||UNSURE.includes(S.error?.code)?'Whether your last change took effect cannot be confirmed. See the message on the page.':S.error?'Nothing was changed. See the message on the page.':null;
if(status)new MutationObserver(()=>{
 if(status.textContent===NOT_PERMITTED&&!ended(T.people))status.textContent=NOT_LOADED;
 else if(S.busy&&status.textContent!=='Working…')queueMicrotask(lock);
 else if(S.waiting&&S.answer&&!S.answer.live&&!appBusy()&&(status.dataset.error||status.textContent==='All changes saved')){unchecked();UI.navigate(UI.section).catch(()=>{});}
 else if(status.textContent==='All changes saved'&&outcome()){status.textContent=outcome();status.dataset.error='true';}
 else if(UI&&status.dataset.error)messages(UI);
}).observe(status,{childList:true,characterData:true,subtree:true});
const NEUTRAL=['All changes saved','Up to date','Saved'];
const hush=()=>{if(!status)return;if(NEUTRAL.includes(status.textContent.trim())&&status.dataset.error!=='true')status.dataset.quiet='';else delete status.dataset.quiet;};
if(status){new MutationObserver(hush).observe(status,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-error']});hush();}
