import {el} from '/shared/client.js';

export function profileForm(profile,save,button){
 const form=el('form',{class:'profile-form','aria-label':'Profile'});
 const status=el('p',{role:'status',tabindex:-1});
 const field=(key,label,type='text',maxlength=50,required=true)=>{
  const input=el('input',{name:key,value:profile[key],type,maxlength,required});
  return el('label',{},label,input);
 };
 const pair=(...nodes)=>el('div',{class:'profile-pair'},nodes);
 const locale=el('select',{name:'locale'},
  ['en-GB','en-US'].map(value=>el('option',{value,selected:value===profile.locale},value==='en-GB'?'English (UK)':'English (US)')));
 const marketing=el('input',{type:'checkbox',checked:profile.marketing});
 const submit=el('button',{class:'primary',type:'submit'},'Save changes');
 const cancel=button('Cancel',()=>{form.reset();status.textContent='';});
 form.append(
  pair(field('first_name','First name'),field('last_name','Last name')),
  field('email','Email','email',160),field('additional_email','Additional email','email',160,false),
  pair(field('telephone','Telephone','tel',28),field('mobile','Mobile','tel',28,false)),
  el('label',{},'Locale',locale),
  el('label',{class:'pref'},marketing,'Receive marketing updates'),
  el('small',{},'Simulation only. No email or text messages are sent.'),
  status,el('div',{class:'profile-actions'},submit,cancel),
  el('small',{class:'profile-note'},'Changes apply to new orders. Sign-in and passwords are managed outside this simulation.'));
 let pending;
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
  values.marketing=marketing.checked;
  const key=JSON.stringify(values);
  if(pending&&pending.key!==key){status.textContent='Reload to check your last save before editing again.';return;}
  pending??={key,request_id:crypto.randomUUID()};
  submit.disabled=cancel.disabled=true;status.textContent='Saving changes…';
  try{
   const saved=await save(values,pending.request_id);
   for(const [name,value] of Object.entries(saved)){
    if(name==='marketing')marketing.defaultChecked=value;
    else if(name==='locale')for(const option of locale.options)option.defaultSelected=option.value===value;
    else form.elements[name].defaultValue=value;
   }
   form.reset();pending=null;status.textContent='Profile saved.';
  }catch(err){status.textContent=err.message.replace(/^invalid_profile: /,'');if(err.code)pending=null;}
  finally{submit.disabled=cancel.disabled=false;status.focus();}
 };
 return form;
}
