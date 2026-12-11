import {mount,el,tag,textBlock,metadata,human} from '/shared/client.js';
// Four views: Documents, Return draft, File/extension/amended, Notices.
// Pages and taxfile.* tools share one run state through the Host MCP bridge.
const money=c=>'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2});
export const config={
 id:'taxfile',title:'TaxFile',description:'Prepare, file and track a synthetic personal tax return.',
 symbol:'§',searchLabel:'Search returns',initialSection:'draft',
 list:'taxfile.returns.list',collection:'items',listArgs:{limit:100},get:'taxfile.returns.get',item:'item',
 heading:r=>r.tax_year+' return',subtitle:r=>human(r.status)+' · refund '+money(r.refund_cents),
 labels:{tax_year:'Tax year',deductions_cents:'Deductions (cents)',credits_cents:'Credits (cents)',amount_cents:'Amount (cents)',withholding_cents:'Withholding (cents)'},
 load:async ui=>({documents:(await ui.call('taxfile.documents.list',{limit:100})).items,
   notices:(await ui.call('taxfile.notices.list',{limit:100})).items}),
 sections:ui=>[
  {id:'documents',label:'Documents',symbol:'▤',filter:()=>true},
  {id:'draft',label:'Return draft',symbol:'✎',filter:r=>r.status==='draft'},
  {id:'file',label:'File / extension / amended',symbol:'➤',filter:r=>r.status!=='draft'},
  {id:'notices',label:'Notices',symbol:'✉',filter:()=>true}],
 row:(r,ui)=>ui.record(r,el('span',{class:'record-title'},r.tax_year+' return'+(r.amended_of?' (amended)':'')),
   el('span',{class:'record-subtitle'},human(r.status)+(r.stale?' · stale':'')+' · income '+money(r.income_cents)+' · refund '+money(r.refund_cents))),
 view:(r,ui)=>el('article',{},el('span',{class:'kicker'},human(r.filing_status)),
   el('h2',{},r.tax_year+' return'),el('div',{class:'tags'},tag(human(r.status)),r.stale?tag('stale'):null),
   metadata('Income',money(r.income_cents)),metadata('Taxable',money(r.taxable_cents)),
   metadata('Tax',money(r.tax_cents)),metadata('Withholding',money(r.withholding_cents)),
   metadata('Refund',money(r.refund_cents)),metadata('Amount owed',money(r.amount_owed_cents)),
   metadata('Deadline',r.deadline),metadata('Documents',r.document_ids.join(', ')||'none'),
   r.rejection_reason?textBlock('Rejected: '+r.rejection_reason):null,
   el('section',{},el('h3',{},'Documents'),(ui.aux.documents||[]).map(d=>el('p',{},d.type+' · '+d.payer+' · '+money(d.amount_cents)))),
   el('section',{},el('h3',{},'Notices'),(ui.aux.notices||[]).map(n=>el('p',{},n.type+' · '+human(n.status)+' · by '+n.deadline)))),
 actions:[
  {label:'Import document',tool:'taxfile.documents.import',primary:true},
  {label:'Prepare draft',tool:'taxfile.returns.prepare_draft'},
  {label:'Update draft',tool:'taxfile.returns.update_draft',selected:true,prefill:r=>({id:r.id,deductions_cents:r.deductions_cents,credits_cents:r.credits_cents})},
  {label:'File return',tool:'taxfile.returns.file',selected:true,prefill:r=>({id:r.id})},
  {label:'Request extension',tool:'taxfile.returns.request_extension',selected:true,prefill:r=>({return_id:r.id})},
  {label:'File amended',tool:'taxfile.returns.file_amended',selected:true,prefill:r=>({original_return_id:r.id})},
  {label:'Respond to notice',tool:'taxfile.notices.respond'}]
};
mount(config);
