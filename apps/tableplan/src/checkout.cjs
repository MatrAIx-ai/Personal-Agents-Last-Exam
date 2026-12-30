'use strict';
const {check,copy}=require('./domain.cjs');
const {postcode,validPhone}=require('../gui/public/basket.js');

function customer(ctx,data){
  return ctx.binding.people.find(person=>person.person_id===data.owner_person_id).name;
}
function validateProfile(p){
  const email=s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  check(p.first_name.trim()&&p.last_name.trim()&&!/[\r\n]/.test(p.first_name+p.last_name),
    'invalid_profile','Enter a first and last name.');
  check(email(p.email)&&(!p.additional_email||email(p.additional_email)&&p.additional_email.toLowerCase()!==p.email.toLowerCase()),
    'invalid_profile','Enter valid, distinct email addresses.');
  check(validPhone(p.telephone)&&(!p.mobile||validPhone(p.mobile)),'invalid_profile','Check the telephone and mobile numbers.');
  check(['en-GB','en-US'].includes(p.locale)&&typeof p.marketing==='boolean','invalid_profile','Check your preferences.');
}
function validateAddress(address){
  check(address?.country==='United Kingdom'&&address.street?.trim()&&address.city?.trim()&&
    postcode(address.postcode)&&postcode(address.postcode)===address.postcode,
    'invalid_address','Enter a street, city and UK postcode in canonical form.');
}
function updateAddresses(data,{operation,address_id,address}){
  const entries=data.addresses||[];
  const index=entries.findIndex(entry=>entry.id===address_id);
  if(operation==='add'){
    check(address_id===undefined,'invalid_arguments','New addresses get an ID automatically.');
    check(entries.length<40,'address_limit','Remove a saved address before adding another.');
    validateAddress(address);
    let n=1;
    while(entries.some(entry=>entry.id==='address-'+n))n++;
    entries.push({id:'address-'+n,address:copy(address)});
  }else{
    check(index>=0,'not_found','Select a saved address in this account.');
    if(operation==='remove'){
      check(address===undefined,'invalid_arguments','Remove by address ID only.');
      entries.splice(index,1);
    }else{
      check(operation==='edit','invalid_arguments','Unknown address operation.');
      validateAddress(address);
      entries[index].address=copy(address);
    }
  }
  data.addresses=entries;
  return {addresses:copy(entries)};
}
function validateCheckout(config){
  const detail=config.checkout;
  check(detail,'checkout_required','Enter delivery, contact and billing details.');
  validateAddress(detail.delivery);
  validateAddress(detail.billing);
  check(detail.delivery.city.toLowerCase()==='london'&&detail.delivery.street===config.address&&
    detail.delivery.postcode===postcode(config.postcode),'invalid_address','Delivery must match the selected London address.');
  check(detail.contact?.trim()&&validPhone(detail.telephone)&&(!detail.mobile||validPhone(detail.mobile)),
    'invalid_contact','Enter a delivery contact and a valid telephone number.');
  check(typeof detail.po_number==='string'&&detail.po_number.length<=64&&!/[\x00-\x1f]/.test(detail.po_number),
    'invalid_po','Use a single line of up to 64 characters for the PO number.');
}
module.exports={validateProfile,customer,validateAddress,updateAddresses,validateCheckout};
