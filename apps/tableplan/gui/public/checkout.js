import {el,metadata} from '/shared/client.js';
import '/basket.js';
const {postcode,validPhone,voucherCredit}=globalThis.tableplanBasket;
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
.market [hidden]{display:none!important}
.market .checkout-fields{padding:0;border:0}
.checkout-fields h3{font-size:21px;margin:22px 0 14px}
.market .checkout-fields label{display:grid;gap:5px;font-size:14px;margin:12px 0}
.market .checkout-fields .pair{margin:0}
.checkout-fields .address-actions,.address-dialog footer{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.address-dialog{width:min(580px,calc(100vw - 20px));max-height:92dvh;margin:3.5dvh auto 0;overflow:auto;padding:0;border:0;border-radius:7px;box-sizing:border-box}
.address-dialog form{gap:0;display:block;padding:0 21px 16px}
.address-dialog footer{position:static;background:none;color:inherit;padding:14px 0 0;min-height:0;justify-content:flex-start;border-top:1px solid #ddd}
.address-dialog input{box-sizing:border-box;padding:8px;min-width:0;width:100%;border:1px solid #bbb;border-radius:5px}
.address-dialog::backdrop{background:#0007}
.address-dialog input:read-only{background:#f3f3f3;color:#555}
.address-dialog .dialog-title{display:flex;align-items:center;justify-content:space-between;margin:0 -21px 16px;padding:14px 16px;background:#ffebe2}
.address-dialog h2{margin:0;font-size:18px;font-weight:500}
.address-dialog .dialog-title button{background:none;border:0;font-size:25px;color:#444;padding:4px 10px}
.address-dialog [role=alert]:empty{display:none}
.address-dialog footer .primary{background:#df4700;color:white;flex:1}
.address-dialog label{display:grid;gap:3px;font-size:14px;margin:8px 0}
.address-dialog small{color:#555}
.address-dialog [role=alert],.checkout-fields [role=alert]{color:#a33011}
.market .checkout-fields .same{display:flex;align-items:center;gap:10px}
.market .same input{width:auto}
.checkout-fields .address-preview,.order-detail-main .contact-box{background:#f2f2f2;padding:14px 16px;border-radius:4px;overflow-wrap:anywhere}
.contact-box p,.address-preview p{margin:4px 0}
.contact-box strong{display:block;margin:0 0 6px}
.checkout-summary{min-width:0;overflow-wrap:anywhere}
.checkout-summary .metadata-line{grid-template-columns:minmax(100px,1fr) minmax(0,1.5fr);gap:12px}
.checkout-summary .metadata-line strong{white-space:pre-wrap}
.order-detail-main .line-item{padding:15px 0;border-bottom:1px solid #eee}
.order-detail-main .order-tools{display:flex;gap:12px;flex-wrap:wrap;margin:20px 0}
.order-detail-main .order-tools button{margin:0}
dialog.cancel h2{margin:0;font-weight:500}
dialog.cancel .cancel-actions{display:flex;justify-content:flex-end;gap:12px;padding:0 18px}
dialog.cancel .cancel-actions button{min-width:78px;margin:18px 0 0}
dialog.cancel .cancel-actions button:last-child{background:#222}
dialog.cancel [role=alert]{margin:0 18px;color:#992020}
.confirmation-head,.contact-box,.address-dialog{overflow-wrap:anywhere}
.contact-box p{white-space:pre-wrap}
@media(min-width:801px){.checkout-fields .mobile-preview{display:none}}
@media(max-width:550px){.checkout-summary .metadata-line{grid-template-columns:1fr;gap:4px}}
`);
document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
export const addressText=a=>[a.deliver_to,a.street,a.street2,a.street3,a.street4,a.city,a.postcode,a.country].filter(Boolean).join(', ');
const equal=(a,b)=>a&&b&&['deliver_to','street','street2','street3','street4','city','postcode','country'].every(k=>(a[k]||'')===(b[k]||''));
const label=(text,field)=>el('label',{},text,field);
const pair=(...fields)=>el('div',{class:'pair'},fields);
const input=(value='',maxlength=100,attrs={})=>el('input',{value,maxlength,...attrs});
const plainButton=(name,onclick)=>el('button',{type:'button',onclick},name);

export function checkoutFields({initial,book,update,locked,zip,title,guests,notes,reprice}){
 const saved=initial.checkout;
 const root=el('fieldset',{class:'checkout-fields',hidden:true});
 const contact=input(saved?.contact??book.customer,100,{required:true});
 const telephone=input(saved?.telephone??book.telephone,28,{type:'tel',required:true});
 const mobile=input(saved?.mobile??book.mobile,28,{type:'tel'});
 const building=input(saved?.building,80,{readonly:locked}),room=input(saved?.room,80,{readonly:locked});
 const instructions=el('textarea',{'aria-label':'Delivery Instructions',rows:3,maxlength:1000},saved?.delivery_instructions||'');
 const po=input(saved?.po_number,64);
 let applied=saved?.voucher;
 const voucher=input(applied,24,{placeholder:'Enter code'});
 const feedback=el('small',{role:'status'});
 const apply=plainButton('Apply voucher',()=>{
  if(applied){applied=undefined;voucher.value='';}
  else{
   const code=voucher.value.trim().toUpperCase();
   try{voucherCredit(code,500);}catch(e){feedback.textContent=e.message;voucher.focus();return;}
   applied=code;voucher.value=code;
  }
  showVoucher();reprice();
 });
 function showVoucher(){
  voucher.readOnly=!!applied;
  apply.textContent=applied?'Remove voucher':'Apply voucher';
  feedback.textContent=applied?'Voucher applied':'';
 }
 showVoucher();
 voucher.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!applied)apply.click();}};
 const same=el('input',{type:'checkbox',checked:!saved||equal(saved.delivery,saved.billing)});
 const state={delivery:saved?.delivery,billing:saved?.billing};
 const error=el('p',{role:'alert',tabindex:-1});
 const slots={delivery:el('div'),billing:el('div')};
 const matches=(kind,a)=>kind==='billing'||(a.postcode===postcode(zip.value)&&a.city.toLowerCase()==='london');
 function draw(){
  for(const [kind,slot] of Object.entries(slots)){
   const value=state[kind],caption=kind==='delivery'?'Delivery':'Billing';
   const entries=book.addresses.filter(e=>matches(kind,e.address));
   const current=entries.find(e=>equal(e.address,value));
   const choice=el('select',{'aria-label':caption+' address',onchange:e=>{
    state[kind]=entries.find(item=>item.id===e.target.value)?.address;error.textContent='';draw();
   }},el('option',{value:''},value&&!current?'Address from this order':'Select Address'),
    entries.map(e=>el('option',{value:e.id,selected:e.id===current?.id},addressText(e.address))));
   const fixed=kind==='delivery'&&locked;
   slot.hidden=kind==='billing'&&same.checked;
   slot.replaceChildren(fixed||(!entries.length&&!value)?'':choice,value?el('p',{class:fixed||!current?'address-preview':'address-preview mobile-preview'},addressText(value)):'',
    fixed?'':el('div',{class:'address-actions'},
     plainButton('Add '+kind+' address',()=>dialog(kind)),
     current?plainButton('Edit '+kind+' address',()=>dialog(kind,current)):'',
     current?plainButton('Remove '+kind+' address',()=>dialog(kind,current,true)):''));
  }
 }
 same.onchange=draw;
 function dialog(kind,current,remove=false){
  const delivery=kind==='delivery',value=current?.address;
  const heading=(remove?'Remove':current?'Edit':'Add')+' '+kind+' address';
  const modal=el('dialog',{class:'address-dialog','aria-label':heading});
  const street=input(value?.street||(!current&&delivery?initial.address:''),200,{required:true});
  const extra=['street2','street3','street4'].map(key=>({key,field:input(value?.[key],120)}));
  const recipient=input(value?.deliver_to,100);
  const city=input(value?.city||'London',80,{required:true,readonly:delivery});
  const code=input(delivery?postcode(zip.value):value?.postcode||postcode(zip.value),10,{required:true,readonly:delivery});
  const warning=el('p',{role:'alert'});
  const submit=el('button',{class:'primary',type:'submit'},remove?'Remove address':'Save address');
  const cancel=plainButton('Cancel',()=>modal.close());
  const close=el('button',{type:'button','aria-label':'Close address dialog',onclick:()=>modal.close()},'×');
  const form=el('form',{},el('div',{class:'dialog-title'},el('h2',{},heading),close),
   el('div',{class:'address-content'},
   remove?el('p',{},addressText(value)+' · Saved orders keep their original address.'):
   el('div',{},label('Country',input('United Kingdom',40,{readonly:true})),
    label('Street address',street),...extra.map(({field},i)=>label('Address line '+(i+2),field)),label('City',city),label('Address postcode',code),
    delivery?el('small',{},'Change delivery to select another postcode.'):'',
    delivery?label('Deliver to',recipient):''),
   warning,el('footer',{},remove?[cancel,submit]:[submit,cancel])));
  modal.append(form);document.body.append(modal);
  modal.onclose=()=>modal.remove();
  modal.oncancel=e=>{if(submit.disabled)e.preventDefault();};
  let pending;
  form.onsubmit=async e=>{
   e.preventDefault();
   const address={street:street.value.trim(),city:city.value.trim(),postcode:postcode(code.value),country:'United Kingdom'};
   for(const {key,field} of extra)if(field.value.trim())address[key]=field.value.trim();
   if(recipient.value.trim())address.deliver_to=recipient.value.trim();
   if(!remove&&(!address.street||!address.city||!address.postcode)){
    warning.textContent='Enter a street, city and valid UK postcode.';return;
   }
   const args={operation:remove?'remove':current?'edit':'add',...(current?{address_id:current.id}:{}),...(remove?{}:{address})};
   const key=JSON.stringify(args);
   if(pending&&key!==pending.key){warning.textContent='Reload to check the last save before editing again.';return;}
   pending??={key,request_id:crypto.randomUUID()};
   submit.disabled=cancel.disabled=close.disabled=true;
   try{
    await update({...args,request_id:pending.request_id});
    state[kind]=remove?null:address;
    error.textContent='';draw();modal.close();
   }catch(err){warning.textContent=err.message;submit.disabled=cancel.disabled=close.disabled=false;if(err.code)pending=null;}
  };
  modal.showModal();(remove?cancel:street).focus();
 }
 const voucherPanel=el('div',{class:'voucher-panel'},el('div',{class:'voucher-line'},label('Voucher code',voucher),apply),feedback);
 root.append(el('h2',{},'Delivery Details'),slots.delivery,
  el('h3',{},'Order details'),pair(label('Event name',title),label('Number of guests',guests)),label('Special requests',notes),
  el('h3',{},'Contact details'),pair(label('Building',building),label('Room',room)),label('Delivery Contact',contact),
  pair(label('Delivery Telephone',telephone),label('Delivery Mobile',mobile)),label('Delivery Instructions',instructions),
  el('h3',{},'Payment method'),el('p',{},'One Time · Simulated payment. No card details or charge.'),
  el('h3',{},'Billing Details'),label('PO Number',po),el('label',{class:'same'},same,'Use delivery address for billing'),
  slots.billing,
  voucherPanel,error);
 return {root,voucherPanel,updateDefaults(profile){
  for(const [field,value] of [[contact,profile.first_name+' '+profile.last_name],[telephone,profile.telephone],[mobile,profile.mobile]]){
   if(field.value===field.defaultValue)field.value=value;
   field.defaultValue=value;
  }
 },get voucher(){return applied;},open(){
  if(state.delivery&&!matches('delivery',state.delivery))state.delivery=null;
  draw();error.textContent='';
  if(!state.delivery&&!book.addresses.some(e=>matches('delivery',e.address)))dialog('delivery');
 },read(){
  const delivery=state.delivery,billing=same.checked?delivery:state.billing;
  const invalid=msg=>{error.textContent=msg;error.focus();return null;};
  if(!delivery||!matches('delivery',delivery))return invalid('Select a delivery address for this postcode.');
  if(!billing)return invalid('Select a billing address.');
  const detail={delivery,billing,building:building.value.trim(),room:room.value.trim(),contact:contact.value.trim(),
   telephone:telephone.value.trim(),mobile:mobile.value.trim(),delivery_instructions:instructions.value,po_number:po.value.trim()};
  if(voucher.value.trim()&&!applied)return invalid('Apply or clear the voucher code before continuing.');
  if(applied)detail.voucher=applied;
  if(!detail.contact)return invalid('Enter a delivery contact.');
  if(!validPhone(detail.telephone)||(detail.mobile&&!validPhone(detail.mobile)))return invalid('Check the delivery telephone and mobile numbers.');
  return detail;
 }};
}
export function contactBox(detail){
 return el('section',{class:'contact-box'},el('strong',{},'Delivery contact'),
  el('p',{},detail.contact),el('p',{},[detail.telephone,detail.mobile].filter(Boolean).join(' · ')),
  el('p',{},[detail.building,detail.room].filter(Boolean).join(' · ')),
  detail.delivery_instructions?el('p',{},detail.delivery_instructions):'');
}
export function billingSummary(detail){
 return el('div',{class:'checkout-summary'},metadata('Billing address',addressText(detail.billing)),
  metadata('PO Number',detail.po_number||'Not supplied'),detail.voucher?metadata('Voucher',detail.voucher):'');
}
