import {el,download} from '/shared/client.js';
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
const date=v=>new Date(v).toLocaleDateString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',year:'numeric'});
const labels={draft:'Not submitted',submitted:'Submitted',returned:'Sent back',approved:'Approved',partially_approved:'Partially approved',rejected:'Rejected',discarded:'Discarded'};
let csrf,workspace,version,available=new Set(),busy=false,section='report',tab='expenses',reportId='report-1',lineId='line-1',sourceId='merchant-1-v1';
const pending = new Map(), disabled = new WeakMap(), previews = new Map();
const payerNames = {company_card: 'Company card', personal_card: 'Out of pocket', cash: 'Cash'};
const sections = [['reports', 'Expense Reports'], ['report', 'Expenses'], ['receipts', 'Available Receipts'],
  ['payments', 'Payments'], ['policy', 'Policy']];
const pathFor = id => '#' + (id === 'report' ? 'expenses' : id);
const readable = value => value.replaceAll('_', ' ').replace(/^./, char => char.toUpperCase());
const app=document.querySelector('#app'),status=el('p',{id:'status',role:'status','aria-live':'polite'}),content=el('main'),nav=el('nav',{'aria-label':'Claimline navigation'});
const dialog=el('dialog',{'aria-label':'Expense editor'});document.body.append(dialog);
app.append(el('header',{class:'topbar'},el('div',{class:'wordmark'},'Claim',el('span',{},'line')),nav,el('div',{class:'person'},'Maya Chen',el('small',{},'Northstar Labs'))),el('div',{class:'crumbs'},'Expense / Employee workspace'),content);
const button=(text,fn,cls='')=>el('button',{type:'button',class:cls,onclick:async()=>{try{await fn();}catch(e){showError(e);}}},text);
const badge=value=>el('span',{class:'badge '+value},labels[value]||value);
const kv=(key,value)=>el('div',{class:'kv'},el('span',{},key),el('strong',{},value));
const field=(label,input)=>el('label',{class:'field'},el('span',{},label),input);
const currentReport=()=>workspace.reports.find(r=>r.id===reportId)||workspace.reports[0];
const reportLines=report=>report.line_ids.map(id=>workspace.lines.find(l=>l.id===id));
const editable=report=>['draft','returned'].includes(report.status);
const errorMessage = e => e.code === 'stale_version'
  ? 'This report changed. Close the form, refresh, and review before you try again.'
  : e.message;
function showError(e) {
  status.textContent = errorMessage(e);
  status.dataset.error = 'true';
}
function loading(value){busy=value;app.setAttribute('aria-busy',String(value));for(const b of app.querySelectorAll('button')){if(value){disabled.set(b,b.disabled);b.disabled=true;}else if(disabled.has(b)){b.disabled=disabled.get(b);disabled.delete(b);}}}
async function request(path,method='GET',body){const r=await fetch(path,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(method==='POST'?{body:JSON.stringify(body)}:{})});const result=await r.json();if(!r.ok)throw Error(result.error||'Request failed.');return result;}
async function call(name,args={}){const r=await request('/api/call','POST',{name:'claimline.'+name,arguments:args});if(!['ok','committed'].includes(r.status))throw Object.assign(Error(r.message||r.status),{code:r.status});return r;}
async function write(name,args={}){const key=name+JSON.stringify(args);if(!pending.has(key))pending.set(key,{...structuredClone(args),request_id:'claimline-web-'+crypto.randomUUID(),expected_version:structuredClone(version)});try{const r=await call(name,pending.get(key));pending.delete(key);return r;}catch(e){if(e.code)pending.delete(key);throw e;}}
async function refresh(){if(busy)return;loading(true);try{available=new Set((await request('/api/tools')).tools.map(t=>t.name));if(!available.has('claimline.workspace.get'))throw Error('This workspace is not available under the selected permissions.');const r=await call('workspace.get');workspace=r.workspace;version=r.version;previews.clear();render();status.textContent='';delete status.dataset.error;}finally{loading(false);}}
async function mutate(fn){if(busy)return;loading(true);try{const result=await fn();loading(false);await refresh();return result;}catch(e){showError(e);throw e;}finally{loading(false);}}
function totals(lines){let gross=0,company=0,employee=0,personal=0;for(const l of lines){const p=l.itemizations.length?l.itemizations.filter(i=>i.personal).reduce((n,i)=>n+i.amount_cents,0):l.personal?l.amount_cents:0;gross+=l.amount_cents;personal+=p;if(l.payment_type==='company_card')company+=l.amount_cents-p;else employee+=l.amount_cents-p;}return {gross,company,employee,personal};}
function metric(title,value,caption){return el('div',{class:'metric'},el('span',{},title),el('strong',{},money(value)),el('small',{},caption));}
function navigate(id) {
  if (location.hash !== pathFor(id)) history.pushState(null, '', pathFor(id));
  section = id;
  render();
  window.scrollTo(0, 0);
}
function readLocation() {
  section = sections.find(([id]) => pathFor(id) === location.hash)?.[0] || 'report';
}
window.addEventListener('popstate', () => { readLocation(); if (workspace) render(); });
function render() {
  app.querySelector('.person').replaceChildren(workspace.employee_name, el('small', {}, workspace.company_name));
  nav.replaceChildren(...sections.map(([id, title]) => {
    const control = button(title, () => navigate(id));
    if (section === id) control.setAttribute('aria-current', 'page');
    return control;
  }));
  content.replaceChildren(status);
  if (section === 'reports') renderReports();
  else if (section === 'receipts') renderReceipts();
  else if (section === 'payments') renderPayments();
  else if (section === 'policy') renderPolicy();
  else renderReport();
}
function heading(title,subtitle,actions=[]){return el('div',{class:'heading'},el('div',{},el('h1',{},title),el('p',{},subtitle)),el('div',{class:'heading-actions'},...actions));}
function renderReports(){content.append(heading('Expense Reports','Create, prepare and track your employee expense reports.',[button('Create Report',createReport,'primary')]));const cards=el('div',{class:'cards'});for(const r of workspace.reports){const t=totals(reportLines(r));cards.append(el('button',{type:'button',class:'report-card','data-report-id':r.id,onclick:()=>{reportId=r.id;tab='expenses';navigate('report');}},badge(r.status),el('h3',{},r.name),el('p',{},workspace.trips.find(t=>t.id===r.trip_id)?.name),el('strong',{class:'card-amount'},money(t.gross)),el('p',{},r.line_ids.length+' expenses · Revision '+r.revision)));}content.append(cards);}
function openExpense(id) {
  lineId = id;
  tab = 'expenses';
  render();
  if (matchMedia('(max-width: 900px)').matches) reveal('.detail-panel h2');
  else content.querySelector('[data-line-id="' + CSS.escape(id) + '"] button')?.focus({preventScroll: true});
}

function reveal(selector) {
  const heading = content.querySelector(selector);
  heading?.focus({preventScroll: true});
  heading?.scrollIntoView({block: 'start'});
}

function renderReport() {
  const report = currentReport();
  if (!report) { renderReports(); return; }
  reportId = report.id;
  const lines = reportLines(report);
  const trip = workspace.trips.find(item => item.id === report.trip_id);
  const amounts = totals(lines);
  const actions = [
    button('Refresh', refresh, 'quiet'),
    button('Export', () => exportReport(report), 'quiet')
  ];
  if (editable(report)) actions.push(button('Check Policy', () => showPolicyFindings(report)));
  const submit = editable(report) ? button('Submit Report', async () => {
    await mutate(() => write('reports.submit', {id: report.id}));
    status.textContent = 'Report submitted for review.';
  }) : null;
  if (submit) actions.push(submit);
  if (report.status === 'submitted') actions.push(button('Withdraw', () => mutate(
    () => write('reports.withdraw', {id: report.id})
  )));
  const headline = heading(report.name, [
    date(trip.start_date + 'T12:00:00Z') + ' – ' + date(trip.end_date + 'T12:00:00Z'), trip.cost_center
  ].join(' · '), actions);
  headline.firstChild.append(el('div', {class: 'report-meta'}, badge(report.status),
    el('span', {}, 'Report version ' + report.revision)));
  content.append(headline, el('div', {class: 'metrics'},
    metric('Total expenses', amounts.gross, lines.length + ' expenses'),
    metric('Company paid', amounts.company, 'Business costs on company cards'),
    metric('Employee claim', amounts.employee, 'Personal card and cash'),
    metric('Personal items', amounts.personal, 'Employee responsibility')),
    reportNotice(report, submit));

  const tabs = el('div', {class: 'report-tabs', 'aria-label': 'Report sections'});
  for (const [id, label] of [['expenses', 'Expenses (' + lines.length + ')'],
    ['review', 'Review & history'], ['payment', 'Payment details']]) {
    const control = button(label, () => { tab = id; render(); }, tab === id ? 'active' : '');
    control.setAttribute('aria-pressed', String(tab === id));
    tabs.append(control);
  }
  content.append(tabs);
  if (tab === 'review') { renderReview(report); return; }
  if (tab === 'payment') { renderPayments(report); return; }
  if (!lines.some(line => line.id === lineId)) lineId = lines[0]?.id;
  const list = el('section', {class: 'panel'}, el('div', {class: 'panel-head'},
    el('h2', {}, 'Expense entries'), editable(report) ? button('Add Expense', () => editExpense(null, report)) : null));
  const table = el('table', {class: 'expense-table', role: 'table', 'aria-label': 'Report expenses'},
    el('thead', {role: 'rowgroup'}, el('tr', {role: 'row'},
      ['Expense / Vendor', 'Date', 'Payment', 'Receipt', 'Amount'].map(label => el('th', {scope: 'col', role: 'columnheader'}, label)))),
    el('tbody', {role: 'rowgroup'}, lines.map(line => expenseRow(line))));
  if (lines.length) list.append(el('div', {class: 'table-scroll'}, table),
    el('div', {class: 'table-foot'}, el('span', {}, 'Report total'), el('strong', {}, money(amounts.gross))));
  else list.append(el('p', {class: 'blank'}, 'No expenses yet. Add an expense to start this report.'));
  content.append(el('div', {class: 'report-grid'}, list, expenseDetail(lines.find(line => line.id === lineId), report)));
}

function expenseRow(line) {
  const selection = button(line.merchant, () => openExpense(line.id), 'expense-link');
  selection.setAttribute('aria-pressed', String(line.id === lineId));
  return el('tr', {role: 'row', 'data-line-id': line.id, class: line.id === lineId ? 'selected' : ''},
    el('td', {class: 'expense-vendor', role: 'cell'}, selection, el('small', {}, readable(line.category))),
    el('td', {class: 'expense-date', role: 'cell'}, date(line.date + 'T12:00:00Z')),
    el('td', {class: 'expense-payer', role: 'cell'}, payerNames[line.payment_type] || readable(line.payment_type)),
    el('td', {class: 'expense-receipt', role: 'cell'},
      el('span', {class: line.receipt_id ? 'receipt-status' : 'receipt-status missing'}, line.receipt_id ? 'Attached' : 'No receipt'),
      editable(currentReport()) ? button(line.receipt_id ? 'Replace' : 'Attach', () => {
        openExpense(line.id);
        attachReceipt(line);
      }, 'line-attach') : null),
    el('td', {class: 'amount', role: 'cell'}, money(line.amount_cents)));
}

function policyPreview(id) {
  if (!previews.has(id)) {
    const promise = call('reports.preview', {id}).then(result => result.preview);
    previews.set(id, promise);
    promise.catch(() => { if (previews.get(id) === promise) previews.delete(id); });
  }
  return previews.get(id);
}

function reportNotice(report, submit) {
  const latestReview = workspace.reviews.slice().reverse().find(item => item.report_id === report.id
    && item.report_revision === report.revision);
  const box = el('div', {class: 'notice', 'aria-live': 'polite'});
  if (!editable(report)) {
    box.classList.add('good');
    box.textContent = (labels[report.status] || readable(report.status))
      + (latestReview ? ' · ' + latestReview.reason : ' · Your expense evidence is saved.');
    return box;
  }
  box.textContent = 'Checking report policy…';
  policyPreview(report.id).then(preview => {
    if (!box.isConnected) return;
    box.classList.toggle('good', preview.can_submit);
    submit?.classList.toggle('primary', preview.can_submit);
    const count = preview.findings.length;
    box.replaceChildren(el('div', {},
      el('strong', {}, preview.can_submit ? 'Ready to submit' : count + (count === 1 ? ' policy exception' : ' policy exceptions')),
      el('p', {}, report.status === 'returned' && latestReview ? 'Sent back · ' + latestReview.reason
        : preview.can_submit ? 'Policy check passed.' : 'Resolve these items before you submit.')),
      preview.can_submit ? null : button('View findings', () => showPolicyFindings(report), 'primary'));
  }).catch(() => { if (box.isConnected) box.textContent = 'Policy check unavailable. Refresh to try again.'; });
  return box;
}

function expenseDetail(line, report) {
  const panel = el('aside', {class: 'panel detail-panel', 'aria-label': 'Expense and original receipt'},
    el('div', {class: 'panel-head'}, el('strong', {}, 'Expense details'), line ? badge(readable(line.category)) : null));
  const body = el('div', {class: 'panel-content'});
  panel.append(body);
  if (!line) return panel;
  body.append(el('div', {class: 'detail-header'},
    el('div', {}, el('h2', {class: 'detail-title', tabindex: -1}, line.merchant),
      el('p', {class: 'detail-meta'}, date(line.date + 'T12:00:00Z'))),
    el('strong', {class: 'detail-total'}, money(line.amount_cents))),
    kv('Payment type', payerNames[line.payment_type] || readable(line.payment_type)),
    kv('Business purpose', line.purpose || 'Add a business purpose'),
    kv('Cost center', line.cost_center));
  if (editable(report)) {
    const actions = el('div', {class: 'detail-actions'},
      button('Edit Expense', () => editExpense(line, report)),
      button('Itemize', () => itemize(line)),
      button(line.receipt_id ? 'Change Receipt' : 'Attach Receipt', () => attachReceipt(line), line.receipt_id ? '' : 'primary'));
    if (line.receipt_id) actions.append(button('Separate', () => mutate(
      () => write('matches.separate', {line_id: line.id})
    )));
    body.append(actions);
  }

  body.append(el('h3', {class: 'receipt-heading'}, 'Original receipt'));
  if (line.receipt_id) body.append(el('p', {class: 'detail-meta'}, revisionLabel(attachedSource(line))), receiptPreview('receipts.read', line.receipt_id));
  else body.append(el('div', {class: 'empty-receipt'}, 'No receipt attached',
    editable(report) ? button('Browse Available Receipts', () => navigate('receipts')) : null));
  if (line.attendees.length) body.append(kv('Attendees', line.attendees.join(', ')));
  if (line.itemizations.length && line.receipt_id && editable(report)) body.append(el('p', {class:'notice'}, reviewSplit));
  if (line.itemizations.length) body.append(el('h3', {class: 'receipt-heading'}, 'Itemization'),
    ...line.itemizations.map(item => kv(item.label + (item.personal ? ' · Personal' : ''), money(item.amount_cents))));
  return panel;
}

function receiptPreview(tool, id) {
  const host = el('div', {class: 'receipt-preview', 'aria-live': 'polite'});
  async function load() {
    host.dataset.previewState = 'loading';
    host.replaceChildren(el('p', {class: 'empty-receipt'}, 'Loading original…'));
    try {
      const {file} = await call(tool, {id});
      if (!host.isConnected) return;
      const bytes = Uint8Array.from(atob(file.base64), char => char.charCodeAt(0));
      if (/^image\/(png|jpeg|webp)$/.test(file.mime_type)) {
        const url = URL.createObjectURL(new Blob([bytes], {type: file.mime_type}));
        const image = el('img', {alt: 'Original receipt'});
        try {
          image.src = url;
          await image.decode();
          if (!host.isConnected) return;
          host.replaceChildren(el('div', {class: 'receipt-paper'}, image));
        } finally { URL.revokeObjectURL(url); }
      } else if (file.mime_type.startsWith('text/')) {
        host.replaceChildren(el('pre', {class: 'receipt-paper'}, new TextDecoder().decode(bytes)));
      } else {
        host.replaceChildren(el('p', {class: 'empty-receipt'}, 'Open the original file to view the receipt.'));
      }
      host.append(button('Download original', () => download(file.filename, file.mime_type, bytes), 'quiet'));
      host.dataset.previewState = 'ready';
    } catch (error) {
      if (!host.isConnected) return;
      host.dataset.previewState = 'failed';
      host.replaceChildren(el('p', {class: 'empty-receipt'}, error.message), button('Try again', load, 'quiet'));
    }
  }
  void load();
  return host;
}
function renderReceipts() {
  content.append(heading('Available Receipts', 'Review merchant originals and match saved receipts to expenses.'));
  const cards = el('div', {class: 'document-list'});
  const source = workspace.receipt_sources.find(item => item.id === sourceId) || workspace.receipt_sources[0];
  if (!source) {
    content.append(el('p', {class: 'empty-receipt'}, 'No receipts are available.'));
    return;
  }
  sourceId = source.id;
  for (const item of workspace.receipt_sources) {
    const saved = workspace.receipts.find(receipt => receipt.source_record_id === item.id);
    const matched = saved && workspace.lines.some(line => line.receipt_id === saved.id);
    cards.append(el('button', {type: 'button', class: 'document-card', 'data-source-id': item.id,
      'aria-pressed': String(item.id === sourceId), onclick: () => {
        sourceId = item.id; render();
        if (matchMedia('(max-width: 900px)').matches) reveal('.detail-panel h2');
        else content.querySelector('[data-source-id="' + CSS.escape(item.id) + '"]')?.focus({preventScroll: true});
      }}, el('strong', {}, item.merchant),
      el('small', {}, date(item.date + 'T12:00:00Z') + ' · ' + money(item.amount_cents)),
      el('small', {}, revisionLabel(item)),
      el('small', {class: 'receipt-status'}, matched ? 'Matched' : saved ? 'Saved' : 'Available')));
  }
  const saved = workspace.receipts.find(receipt => receipt.source_record_id === source.id);
  const matchedLine = saved && workspace.lines.find(line => line.receipt_id === saved.id);
  const actions = el('div', {class: 'detail-actions'});
  if (!saved) actions.append(button('Save Original', () => mutate(async () => {
    const {file} = await call('receipts.download', {id: source.id});
    await write('receipts.register', {source_record_id: source.id, file});
  }), 'primary'));
  else if (!matchedLine) actions.append(button('Match to Expense', () => attachSavedReceipt(saved), 'primary'));
  else actions.append(button('Open matched expense', () => {
    reportId = matchedLine.report_id; lineId = matchedLine.id; tab = 'expenses'; navigate('report'); reveal('.detail-panel h2');
  }, 'primary'));
  const panel = el('aside', {class: 'panel detail-panel', 'aria-label': 'Selected receipt'},
    el('div', {class: 'panel-head'}, el('strong', {}, saved ? 'Saved original' : 'Merchant original')),
    el('div', {class: 'panel-content'},
      el('h2', {class: 'detail-title', tabindex: -1}, source.merchant),
      kv('Date', date(source.date + 'T12:00:00Z')), kv('Amount', money(source.amount_cents)), actions,
      el('h3', {class: 'receipt-heading'}, 'Original receipt'),
      receiptPreview(saved ? 'receipts.read' : 'receipts.download', saved ? saved.id : source.id)));
  content.append(el('div', {class: 'report-grid receipts-grid'}, cards, panel));
}
async function attachSavedReceipt(receipt){const r=await call('matches.preview',{receipt_id:receipt.id});if(!r.candidates.length)throw Error('No exact unmatched merchant/date/amount candidate. Edit or separate an expense first.');showForm('Confirm receipt match',[{key:'line_id',label:'Matching expense',options:r.candidates.map(c=>[c.line_id,c.merchant+' · '+money(c.amount_cents)]),value:r.candidates[0].line_id}],v=>mutate(()=>write('matches.confirm',{line_id:v.line_id,receipt_id:receipt.id})),'Confirm Match');}
function sourceFor(receipt) {
  return workspace.receipt_sources.find(source => source.id === receipt?.source_record_id
    && source.source_revision === receipt.source_revision && source.sha256 === receipt.sha256);
}
function attachedSource(line) {
  return sourceFor(workspace.receipts.find(receipt => receipt.id === line.receipt_id));
}
function revisionLabel(source) {
  return (source.source_revision === 1 ? 'Original' : 'Corrected') + ' v' + source.source_revision
    + ' · ' + date(source.available_at) + ' · ' + source.sha256.slice(0, 10);
}
const reviewSplit = 'Your existing items are preserved. Review the split against this receipt before submitting.';
function attachReceipt(line) {
  const matches = workspace.receipts.filter(receipt => {
    const source = sourceFor(receipt);
    return source && source.status === 'ready' && source.merchant === line.merchant
      && source.date === line.date && source.amount_cents === line.amount_cents
      && !workspace.lines.some(other => other.id !== line.id && other.receipt_id === receipt.id);
  }).sort((a, b) => b.source_revision - a.source_revision || b.registered_at.localeCompare(a.registered_at));
  if (!matches.length) { navigate('receipts'); return; }
  const choices = matches.map(receipt => [receipt.id, revisionLabel(sourceFor(receipt))]);
  showForm('Attach an original', [{key:'receipt_id',label:'Saved original',options:choices,
    value:choices[0][0],full:true}], values => mutate(() => write('matches.confirm',
      {line_id:line.id,receipt_id:values.receipt_id})), 'Confirm Match');
  const picker = dialog.querySelector('select');
  const paper = el('div', {class:'picker-preview'});
  picker.closest('.modal-grid').after(paper);
  function preview() {
    const receipt = matches.find(item => item.id === picker.value);
    const source = sourceFor(receipt);
    paper.replaceChildren(el('strong', {}, source.merchant + ' · ' + money(source.amount_cents)),
      el('p', {class:'detail-meta'}, date(source.date + 'T12:00:00Z') + ' · ' + revisionLabel(source)),
      line.itemizations.length ? el('p', {class:'notice',role:'status'}, reviewSplit) : '',
      receiptPreview('receipts.read', receipt.id));
  }
  picker.addEventListener('change', preview);
  preview();
}
function editExpense(line,report){
 const specs=[{key:'merchant',label:'Vendor',value:line?.merchant||''},{key:'date',label:'Expense date',type:'date',value:line?.date||workspace.trips.find(t=>t.id===report.trip_id).start_date},{key:'amount',label:'Amount (USD)',value:line?String(line.amount_cents/100):'',type:'number'},{key:'category',label:'Expense type',value:line?.category||'meals',options:['airfare','hotel','ground_transport','meals','conference','parking','toll','rail','other'].map(v=>[v,v.replaceAll('_',' ')])},{key:'payment_type',label:'Payment type',value:line?.payment_type||'personal_card',options:[['company_card','Company Card'],['personal_card','Out of Pocket'],['cash','Cash']]},{key:'attendees',label:'Attendees (comma separated)',value:line?.attendees.join(', ')||'',required:false},{key:'purpose',label:'Business purpose',value:line?.purpose||'',full:true},{key:'purpose_source_ref',label:'Business purpose source',value:line?.purpose_source_ref||workspace.trips.find(t=>t.id===report.trip_id).source_ref},{key:'explanation',label:'Policy explanation',value:line?.explanation||'',required:false}];
 showForm(line?'Edit Expense':'Add Expense',specs,v=>{const patch={merchant:v.merchant,date:v.date,amount_cents:parseMoney(v.amount),category:v.category,payment_type:v.payment_type,attendees:v.attendees.split(',').map(s=>s.trim()).filter(Boolean),purpose:v.purpose,purpose_source_ref:v.purpose_source_ref,explanation:v.explanation};return mutate(()=>write(line?'lines.update':'lines.create',line?{id:line.id,patch}:{...patch,report_id:report.id}));},'Save Expense');
}
function parseMoney(value){if(!/^\d+(\.\d{1,2})?$/.test(value))throw Error('Use a nonnegative dollar amount with at most two decimals.');const [whole,part='']=value.split('.');const cents=Number(whole)*100+Number(part.padEnd(2,'0'));if(!Number.isSafeInteger(cents))throw Error('Amount is too large.');return cents;}
function itemize(line){
 const source=attachedSource(line),items=structuredClone(line.itemizations.length?line.itemizations:source?.items.length?source.items:[{label:'Business expense',category:line.category,date:line.date,amount_cents:line.amount_cents,personal:false}]);
 const form=el('form'),rows=el('div'),error=el('p',{class:'form-error',role:'alert'});function row(item){const label=el('input',{value:item.label,'aria-label':'Item label',required:true}),amount=el('input',{value:String(item.amount_cents/100),'aria-label':'Item amount',type:'number',step:'.01',min:0,required:true}),personal=el('input',{type:'checkbox','aria-label':'Personal item'});personal.checked=item.personal;const box=el('div',{class:'item-row'},field('Item',label),field('USD',amount),field('Personal',personal));box.item=()=>({category:personal.checked?'personal':item.category,label:label.value,date:item.date,amount_cents:parseMoney(amount.value),personal:personal.checked});rows.append(box);}items.forEach(row);
 form.append(el('h2',{},'Itemize Expense'),el('p',{class:'detail-meta'},line.merchant+' · The items must total '+money(line.amount_cents)),
   source ? el('p',{class:'detail-meta'},revisionLabel(source)) : '',
   source && line.itemizations.length ? el('p',{class:'notice',role:'status'},reviewSplit) : '',
   rows,button('Add Item',()=>row({label:'',category:line.category,date:line.date,amount_cents:0,personal:false})),error,el('div',{class:'form-actions'},button('Close',()=>dialog.close()),el('button',{type:'submit',class:'primary'},'Save Itemization')));form.onsubmit=async e=>{e.preventDefault();if(busy)return;try{await mutate(()=>write('lines.itemize',{id:line.id,items:[...rows.children].map(r=>r.item())}));dialog.close();}catch(err){error.textContent=errorMessage(err);}};dialog.replaceChildren(form);dialog.showModal();
}
function showForm(title,specs,submit,label='Save'){
 const form=el('form'),grid=el('div',{class:'modal-grid'}),inputs={},error=el('p',{class:'form-error',role:'alert'});for(const s of specs){const input=s.options?el('select',{'data-field':s.key,'aria-label':s.label},...s.options.map(([v,t])=>el('option',{value:v},t))):el('input',{type:s.type||'text','data-field':s.key,'aria-label':s.label,step:s.type==='number'?'.01':null});input.value=s.value??'';input.required=s.required!==false;const f=field(s.label,input);if(s.full)f.classList.add('full');grid.append(f);inputs[s.key]=input;}form.append(el('h2',{},title),grid,error,el('div',{class:'form-actions'},button('Close',()=>dialog.close()),el('button',{type:'submit',class:'primary'},label)));form.onsubmit=async e=>{e.preventDefault();if(busy)return;try{await submit(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])));dialog.close();}catch(err){error.textContent=errorMessage(err);}};dialog.replaceChildren(form);dialog.showModal();grid.querySelector('input,select')?.focus();
}
function createReport(){showForm('Create Report',[{key:'name',label:'Report name',value:''},{key:'trip_id',label:'Trip',options:workspace.trips.map(t=>[t.id,t.name]),value:workspace.trips[0]?.id}],async v=>{const result=await mutate(()=>write('reports.create',v));reportId=result.report.id;tab='expenses';navigate('report');},'Create Report');}
async function showPolicyFindings(report) {
  const preview = await policyPreview(report.id);
  const panel = el('div', {}, el('h2', {}, 'Policy Check'));
  for (const finding of preview.findings) {
    const line = workspace.lines.find(item => item.id === finding.line_id);
    panel.append(el('div', {class: 'finding'},
      el('strong', {}, line ? line.merchant + ' · ' + date(line.date+'T12:00:00Z') + ' · ' + money(line.amount_cents) : 'Report'), el('p', {}, finding.message),
      line ? button('Open expense', () => { dialog.close(); openExpense(line.id); }, 'quiet') : null));
  }
  if (preview.can_submit) panel.append(el('p', {class: 'notice good'}, 'No blocking findings. This report is ready to submit.'));
  panel.append(el('div', {class: 'form-actions'}, button('Close', () => dialog.close())));
  dialog.replaceChildren(panel);
  dialog.showModal();
}
function renderReview(report){const timeline=el('div',{class:'panel panel-content timeline'});for(const s of report.snapshots)timeline.append(el('div',{class:'timeline-entry'},el('strong',{},'Revision '+s.revision+' submitted'),el('p',{},s.lines.length+' saved expense lines · '+money(s.totals.employee_claim_cents)+' employee claim'),el('small',{},date(s.submitted_at))));for(const r of workspace.reviews.filter(r=>r.report_id===report.id))timeline.append(el('div',{class:'timeline-entry'},el('strong',{},labels[r.decision]||r.decision),el('p',{},r.reason),el('small',{},'Revision '+r.report_revision+' · '+date(r.at))));if(!timeline.children.length)timeline.append(el('p',{class:'blank'},'Review history begins when the report is submitted.'));content.append(timeline);}
function renderPayments(report){const reports=report?[report]:workspace.reports;if(!report)content.append(heading('Payments','Approval is separate from scheduled and completed reimbursement.'));for(const r of reports){const review=workspace.reviews.find(v=>v.report_id===r.id&&v.report_revision===r.revision&&['approved','partially_approved'].includes(v.decision)),snapshot=r.snapshots.find(s=>s.revision===r.revision),approved=review&&snapshot?snapshot.lines.filter(l=>l.payment_type!=='company_card').reduce((n,l)=>n+(review.approved_line_amounts[l.id]||0),0):0,payments=workspace.payments.filter(p=>p.report_id===r.id&&p.report_revision===r.revision),paid=payments.filter(p=>p.status==='paid').reduce((n,p)=>n+p.amount_cents,0);content.append(el('section',{class:'panel',style:null},el('div',{class:'panel-head'},el('strong',{},r.name),badge(r.status)),el('div',{class:'panel-content'},kv('Approved employee amount',money(approved)),kv('Actually paid',money(paid)),kv('Outstanding',money(approved-paid)),...payments.map(p=>kv(readable(p.status)+' · '+date(p.history.at(-1).at),money(p.amount_cents))),el('p',{class:'source-note'},'Payment records require trusted payment evidence. A scheduled or failed transfer does not count as paid.'))));}}
function renderPolicy(){content.append(heading('Company Policy','Published policy versions apply by the expense occurrence date.'));const grid=el('div',{class:'policy-grid'});for(const p of workspace.policies)grid.append(el('section',{class:'panel'},el('div',{class:'panel-head'},el('strong',{},'Travel Policy · Version '+p.revision),badge(p.effective_until?'historical':'current')),el('div',{class:'panel-content'},kv('Effective from',p.effective_from),kv('Effective until',p.effective_until||'Current'),kv('Receipt threshold',money(p.receipt_required_cents)),kv('Meal limit',money(p.meal_limit_cents)),kv('Submission deadline',p.submit_days+' calendar days'),el('p',{},p.description))));content.append(grid);}
async function exportReport(report){const {file}=await call('reports.export',{id:report.id});download(file.filename,file.mime_type,Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0)));}
try{readLocation();const token=new URLSearchParams(location.hash.slice(1)).get('access');if(token){history.replaceState(null,'',location.pathname+pathFor(section));({csrf}=await request('/session','POST',{token}));}else({csrf}=await request('/session'));await refresh();}catch(e){showError(e);content.replaceChildren(status);}
