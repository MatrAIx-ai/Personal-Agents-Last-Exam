import {el,download} from '/shared/client.js';
const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100),human=k=>k.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()),date=s=>new Date(s).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const labels={bi_per_person_cents:'Bodily injury / person',bi_per_accident_cents:'Bodily injury / accident',property_damage_cents:'Property damage',collision_deductible_cents:'Collision deductible',comprehensive_deductible_cents:'Comprehensive deductible',um_per_person_cents:'Uninsured motorist / person',um_per_accident_cents:'Uninsured motorist / accident',medical_payments_cents:'Medical payments',rental_daily_cents:'Rental / day',rental_total_cents:'Rental / total',rental_days:'Rental days',roadside_limit_cents:'Roadside limit',gap:'GAP',pip:'PIP'};
let csrf,workspace,version,now,busy=false,section='Quotes';const selected=new Set(),pending=new Map();
const root=document.querySelector('#app'),nav=el('nav',{'aria-label':'Coverline navigation'}),status=el('p',{id:'status',role:'status','aria-live':'polite'}),content=el('div'),dialog=el('dialog');
root.append(el('header',{},el('div',{class:'brand'},el('span',{'aria-hidden':'true'},'◒'),'coverline'),nav,el('small',{},'Personal auto')),el('main',{},status,content,el('p',{class:'footer'},'Quotes only · Coverage starts after enrollment with your insurer')),dialog);
const button=(label,fn,cls='')=>el('button',{type:'button',class:cls,onclick:()=>Promise.resolve().then(fn).catch(error)},label);
function error(e){status.textContent=e.message;status.className='error';if(dialog.open){let area=dialog.querySelector('.form-error');if(!area){area=el('p',{class:'form-error',role:'alert'});dialog.lastChild.before(area);}area.textContent=e.message;}}
async function request(url,method='GET',value){const r=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(method==='POST'?{body:JSON.stringify(value)}:{})});const out=await r.json();if(!r.ok)throw Error(out.error||'Request failed.');return out;}
async function call(name,args={}){const r=await request('/api/call','POST',{name:'coverline.'+name,arguments:args});if(!['ok','ready','committed'].includes(r.status))throw Error(r.message||r.status);version=r.version;return r;}
async function write(name,args,observed=version){const a={...args,expected_version:observed},key=name+JSON.stringify(a);if(!pending.has(key))pending.set(key,'web-'+crypto.randomUUID());return call(name,{...a,request_id:pending.get(key)});}
async function action(fn) {
  if (busy) return;
  busy = true;
  const activeButtons = document.querySelectorAll('button:enabled');
  activeButtons.forEach(control => { control.disabled = true; });
  try {
    return await fn();
  } finally {
    busy = false;
    activeButtons.forEach(control => { control.disabled = false; });
  }
}
async function refresh(){const r=await call('workspace.get');workspace=r.workspace;now=r.now;render();status.textContent='Quotes as of '+date(now)+' PT';status.className='';}
const latest=k=>workspace[k].reduce((a,b)=>!a||b.revision>a.revision?b:a,null),provider=id=>workspace.providers.find(p=>p.id===id),row=(label,value)=>el('div',{class:'row'},el('span',{},label),el('strong',{},value));
const formatTerm=(key,t)=>!t||!['requested','offered'].includes(t.status)?human(t?.status||'unknown'):typeof t.value==='boolean'?(t.value?'Included':'No'):key.endsWith('_cents')?money(t.value):String(t.value);
function open(title,...nodes){dialog.className='';dialog.setAttribute('aria-labelledby','dialog-title');dialog.replaceChildren(el('h2',{id:'dialog-title'},title),...nodes.filter(node=>node!=null),el('div',{class:'actions'},button('Close',()=>dialog.close())));dialog.showModal();}
function render(){nav.replaceChildren(...['Quotes','Profile & coverage','Applications','Saved comparisons','Documents'].map(s=>button(s,()=>action(async()=>{section=s;await refresh();}),s===section?'active':'')),button('Refresh',()=>action(refresh)));content.replaceChildren();if(section==='Quotes')quotes();else if(section==='Profile & coverage')profile();else if(section==='Applications')applications();else if(section==='Saved comparisons')comparisons();else documents();}
const eligible = q => ['estimate', 'conditional', 'written'].includes(q.display_status);

function termsSummary(q, keys) {
  return keys.map(key => formatTerm(key, q.terms.terms[key])).join(' / ');
}

function quoteListEntry(q, updateSelection) {
  const insurer = provider(q.provider_id);
  const terms = q.terms;
  const check = el('input', {
    type: 'checkbox',
    'aria-label': 'Compare ' + insurer.name,
    checked: selected.has(q.id),
    onchange: event => {
      if (event.target.checked) selected.add(q.id);
      else selected.delete(q.id);
      updateSelection();
    }
  });
  const questions = workspace.requests.filter(request =>
    request.application_id === q.application_id && request.display_status === 'open'
  );
  return el('article', {class: 'card', 'data-quote': q.id},
    el('div', {class: 'quote-head'},
      el('div', {class: 'insurer'},
        el('div', {class: 'monogram', 'aria-hidden': 'true'}, insurer.name.split(' ').map(part => part[0]).join('')),
        el('div', {}, el('h3', {}, insurer.name), el('span', {class: 'small muted'}, 'Quote version ' + q.quote_revision))),
      el('span', {class: 'chip ' + q.display_status}, human(q.display_status))),
    el('div', {class: 'quote-price'}, el('strong', {}, money(terms.total_cents)),
      el('span', {}, 'total for ' + terms.term_months + ' months')),
    el('div', {class: 'quote-facts'},
      el('h4', {}, 'Cost breakdown'),
      row('Premium', money(terms.premium_cents)),
      row('Fees and taxes', money(terms.fees_cents + terms.taxes_cents)),
      row('Payments', terms.installments_cents.every(amount => amount === terms.installments_cents[0])
        ? money(terms.installments_cents[0]) + ' × ' + terms.installments_cents.length
        : 'Varies · see written schedule'),
      el('h4', {}, 'Coverage highlights'),
      row('Liability limits', termsSummary(q, ['bi_per_person_cents', 'bi_per_accident_cents', 'property_damage_cents'])),
      row('Collision deductible', formatTerm('collision_deductible_cents', terms.terms.collision_deductible_cents)),
      row('Rental reimbursement', terms.terms.rental_daily_cents.status === 'offered'
        ? formatTerm('rental_daily_cents', terms.terms.rental_daily_cents) + ' per day'
        : formatTerm('rental_daily_cents', terms.terms.rental_daily_cents))),
    el('p', {class: 'muted small'}, 'Expires ' + date(q.expires_at) + ' PT'),
    q.display_status === 'conditional' ? el('p', {class: 'alert'}, questions.length
      ? 'The provider still needs an answer before it can confirm this quote.'
      : 'The provider must confirm the conditions in the written terms.') : null,
    el('div', {class: 'quote-actions'},
      el('label', {class: 'choice'}, check, 'Include in comparison'),
      el('div', {class: 'actions'},
        questions.length ? button('Review provider question', () => action(async () => {
          section = 'Applications';
          await refresh();
          const application = content.querySelector('[data-application="' + CSS.escape(q.application_id) + '"]');
          application?.scrollIntoView({block: 'start'});
          application?.querySelector('button')?.focus();
        }), 'primary') : null,
        button('View written terms', () => quoteDetails(q), questions.length ? '' : 'primary'),
        button('Download PDF', () => downloadDoc(q.document_id), 'quiet'))));
}

function quotes() {
  const coverage = latest('coverages');
  const vehicle = latest('profiles').fields.vehicle.value;
  const current = workspace.quotes.filter(eligible);
  for (const id of selected) if (!current.some(q => q.id === id)) selected.delete(id);

  const compare = button('Compare selected', compareSelected, 'primary');
  const selection = el('p', {class: 'selection-count', 'aria-live': 'polite'});
  function updateSelection() {
    selection.textContent = selected.size + ' selected';
    compare.disabled = selected.size === 0;
    content.querySelectorAll('[data-quote]').forEach(card => {
      card.classList.toggle('selected', selected.has(card.dataset.quote));
    });
  }

  content.append(el('section', {class: 'hero'},
    el('div', {}, el('h1', {}, 'Your auto quotes'),
      el('p', {class: 'muted'}, 'Compare prices and coverage before you choose a quote.')),
    el('div', {class: 'profile-card'}, el('span', {class: 'small muted'}, 'Your vehicle'),
      el('strong', {}, vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : 'Vehicle details unknown'),
      el('span', {}, coverage.term_months + ' months · Starts '
        + new Date(coverage.starts_on + 'T12:00:00Z').toLocaleDateString('en-US', {
          timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', year: 'numeric'
        })))),
    el('div', {class: 'section-head quote-toolbar'},
      el('div', {}, el('h2', {}, 'Quote results'),
        el('p', {class: 'muted'}, current.length + (current.length === 1 ? ' current quote' : ' current quotes') + ' available to compare')),
      el('div', {class: 'compare-controls'}, selection, compare)),
    current.length
      ? el('div', {class: 'quote-grid'}, current.map(q => quoteListEntry(q, updateSelection)))
      : el('p', {class: 'empty'}, 'No quotes available. Request a quote below.'),
    el('div', {class: 'section-head'}, el('h2', {}, 'Request a new quote')),
    el('div', {class: 'actions'}, workspace.providers.map(insurer =>
      button('Review disclosure · ' + insurer.name, () => action(() => prepare(insurer.id))))));

  const old = workspace.quotes.filter(q => !eligible(q));
  if (old.length) content.append(el('h3', {class: 'spaced'}, 'Earlier offer versions'), ...old.map(q =>
    el('div', {class: 'document', 'data-archived': q.id},
      el('div', {}, provider(q.provider_id).name + ' · ' + money(q.terms.total_cents),
        el('small', {}, human(q.display_status) + ' · Quote version ' + q.quote_revision + ' · Valid until ' + date(q.expires_at) + ' PT · Read only')),
      button('Read original', () => quoteDetails(q)))));
  updateSelection();
}

async function downloadDoc(id){const {file}=await call('documents.get',{id});download(file.filename,file.mime_type,Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0)));}
function quoteDetails(q){const requested=workspace.coverages.find(c=>c.revision===q.coverage_revision),table=el('div',{class:'comparison'},el('table',{},el('thead',{},el('tr',{},el('th',{},'Coverage'),el('th',{},'Requested'),el('th',{},'Offered'))),el('tbody',{},...Object.keys(labels).map(key=>el('tr',{},el('td',{},labels[key]),el('td',{},formatTerm(key,requested.terms[key])),el('td',{class:JSON.stringify(requested.terms[key].value)!==JSON.stringify(q.terms.terms[key].value)?'difference':''},formatTerm(key,q.terms.terms[key])))))));open(provider(q.provider_id).name+' · written offer',el('p',{class:'muted'},q.id+' · '+human(q.display_status)+' · '+q.terms.starts_on+' · '+q.terms.term_months+' months'),table,row('All-in term cost',money(q.terms.total_cents)),row('Payments (initial included)',q.terms.installments_cents.map(money).join(', ')),...q.terms.conditions.map(s=>el('p',{class:'muted small'},s)),button('Download PDF',()=>downloadDoc(q.document_id),'primary'));}
function grantFor(providerId,fields){const revision=latest('profiles').revision,g=workspace.grants.filter(g=>g.provider_id===providerId&&g.profile_revision===revision&&!g.revoked&&Date.parse(g.expires_at)>Date.parse(now)&&fields.every(k=>g.fields.includes(k))).sort((a,b)=>Date.parse(b.expires_at)-Date.parse(a.expires_at))[0];if(!g)throw Error('Get new permission before sharing this profile with '+provider(providerId).name+'.');return g.id;}
function disclosureFields(payload) {
  const details = el('div', {class: 'disclosure-fields'});
  for (const [key, value] of Object.entries(payload)) {
    if (Array.isArray(value)) {
      details.append(el('h3', {}, human(key)), ...value.map(item => disclosureFields(item)));
    } else if (key === 'terms') {
      details.append(el('h3', {}, 'Coverage limits and deductibles'),
        ...Object.entries(value).map(([term, amount]) => row(labels[term] || human(term), formatTerm(term, amount))));
    } else if (value && typeof value === 'object') {
      details.append(el('h3', {}, human(key)), disclosureFields(value));
    } else {
      const visible = key === 'annual_mileage' && typeof value === 'number' ? value + ' miles'
        : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value ?? 'Unknown';
      details.append(row(human(key), visible));
    }
  }
  return details;
}

async function prepare(providerId,app=null,question=null){await refresh();const p=provider(providerId),rule=p.rules.filter(r=>Date.parse(r.effective_at)<=Date.parse(now)).sort((a,b)=>b.revision-a.revision)[0],fields=question?.fields||rule.required_fields,args={provider_id:providerId,grant_id:grantFor(providerId,fields),...(app?{application_id:app.id}:{}),...(question?{information_request_id:question.id}:{})};const preview=(await write('disclosures.preview',args)).preview,observed=structuredClone(version);open(question?'Review your supplemental reply':'Review the exact disclosure',el('p',{class:'muted'},p.name+' · Profile '+preview.profile_revision+' · Coverage '+preview.coverage_revision),el('p',{class:'alert info'},'Only the fields below will be sent. This is a quote request; no policy or payment is authorized.'),disclosureFields(preview.payload),el('p',{class:'muted small'},'Preview expires '+date(preview.expires_at)));dialog.lastChild.prepend(button(question?'Send reply':app?'Submit revised application':'Submit application',()=>action(async()=>{await write(question?'requests.reply':app?'applications.amend':'applications.submit',question?{id:question.id,preview_id:preview.id}:app?{id:app.id,preview_id:preview.id}:{preview_id:preview.id},observed);section='Applications';await refresh();dialog.close();status.textContent=question?'Reply sent.':app?'Revised request sent.':'Quote request sent.';}),'primary'));}
function profile(){const p=latest('profiles'),c=latest('coverages');content.append(el('div',{class:'section-head'},el('div',{},el('h1',{},'Your profile & requested coverage'),el('p',{class:'muted'},'Source-backed facts. Immutable revisions. No automatic disclosure.'))));const grid=el('div',{class:'grid'});content.append(grid);
 const source=el('select',{'aria-label':'Mileage source'},...workspace.sources.filter(s=>Object.hasOwn(s.facts,'annual_mileage')).map(s=>el('option',{value:s.id},s.title+' · '+s.facts.annual_mileage+' miles')));source.value=p.fields.annual_mileage.source_ref;const observed=structuredClone(version);
 grid.append(el('section',{class:'panel'},el('h2',{},'Driver & vehicle'),...['drivers','vehicle','garaging','ownership','current_policy'].map(k=>row(human(k),k==='drivers'?(p.fields[k].value||[]).map(v=>v.name).join(', ')||'Unknown':k==='vehicle'?p.fields[k].value?p.fields[k].value.year+' '+p.fields[k].value.make+' '+p.fields[k].value.model:'Unknown':k==='garaging'?p.fields[k].value?.city||'Unknown':k==='current_policy'?p.fields[k].value?.ends_on||'Unknown':p.fields[k].value)),row('Annual mileage',p.fields.annual_mileage.status==='unknown'?'Unknown':p.fields.annual_mileage.value+' miles'),el('label',{class:'field'},'Update mileage from an obtained source',source),button('Save profile revision',()=>action(async()=>{const s=workspace.sources.find(s=>s.id===source.value);await write('profile.update',{source_ref:s.id,fields:{annual_mileage:{value:s.facts.annual_mileage,status:'confirmed',source_ref:s.id,observed_at:s.at}}},observed);await refresh();status.textContent='Profile saved. Get new permission before sharing it with a provider.';}),'primary'),el('p',{class:'alert info'},'Changing the profile does not extend existing provider consent. Driving-data enrollment: '+(p.fields.monitoring_consent.status==='unknown'?'unknown':p.fields.monitoring_consent.value?'chosen':'not chosen')+'.')));
 const deductible=el('select',{'aria-label':'Requested collision deductible'},...[25000,50000,100000].map(n=>el('option',{value:n,selected:n===c.terms.collision_deductible_cents.value},money(n))));grid.append(el('section',{class:'panel'},el('h2',{},'Your coverage request'),row('Requested start',c.starts_on),row('Bodily injury',money(c.terms.bi_per_person_cents.value)+' / '+money(c.terms.bi_per_accident_cents.value)),row('Property damage',money(c.terms.property_damage_cents.value)),row('Comprehensive deductible',money(c.terms.comprehensive_deductible_cents.value)),row('Rental',money(c.terms.rental_daily_cents.value)+' per day'),el('label',{class:'field'},'Collision deductible',deductible),button('Save coverage revision',()=>action(async()=>{const terms=structuredClone(c.terms);terms.collision_deductible_cents.value=Number(deductible.value);await write('coverage.update',{starts_on:c.starts_on,term_months:c.term_months,terms,source_ref:'coverage-brief'},observed);await refresh();}),'primary')));
 content.append(el('h2',{class:'spaced'},'Disclosure permissions'),...workspace.grants.map(g=>el('div',{class:'document'},el('div',{},provider(g.provider_id).name+' · profile '+g.profile_revision,el('small',{},g.fields.map(human).join(', '))),el('span',{class:'chip'},g.revoked?'Revoked':Date.parse(now)>=Date.parse(g.expires_at)?'Expired':g.profile_revision!==p.revision?'Previous profile':'Current'))));
}
function applications(){content.append(el('h1',{},'Applications & questions'),el('p',{class:'muted'},'Check your requests and reply to provider questions.'));for(const a of workspace.applications){const questions=workspace.requests.filter(q=>q.application_id===a.id&&q.display_status==='open');content.append(el('section',{class:'panel','data-application':a.id},el('span',{class:'chip '+a.status},human(a.status)),el('h2',{class:'small-spaced'},provider(a.provider_id).name),el('p',{class:'muted'},'Application version '+a.revision),...questions.map(q=>el('div',{class:'alert'},el('strong',{},q.question),el('p',{},'Reply before '+date(q.reply_by)),button('Review sourced reply',()=>action(()=>prepare(a.provider_id,a,q))))),el('div',{class:'actions'},button('View sent information',()=>open('Immutable disclosure history',...workspace.disclosures.filter(x=>x.application_id===a.id).map(x=>el('section',{},el('h3',{},x.kind+' · application '+x.application_revision),disclosureFields(x.payload))))),a.status!=='withdrawn'?button('Amend / requote',()=>action(()=>prepare(a.provider_id,a))):null,a.status!=='withdrawn'?button('Withdraw',()=>{const observed=structuredClone(version);open('Withdraw application?',el('p',{},'Existing disclosures and quote originals will stay in history.'));dialog.lastChild.prepend(button('Confirm withdrawal',()=>action(async()=>{await write('applications.withdraw',{id:a.id},observed);await refresh();dialog.close();status.textContent='Application withdrawn.';}),'primary'));}):null)));}}
function comparisonRow(label, quotes, value) {
  return el('tr', {}, el('th', {scope: 'row'}, label), quotes.map(quote => el('td', {}, value(quote))));
}

async function compareSelected() {
  const ids = [...selected];
  await action(refresh);
  if (ids.some(id => !selected.has(id))) {
    status.textContent = 'An offer changed. Review the current results before comparing.';
    return;
  }
  const quotes = workspace.quotes.filter(quote => selected.has(quote.id));
  if (quotes.length) showComparison(quotes);
}

function showComparison(quotes, savedName, statuses) {
  const table = el('table', {class: 'quote-comparison-table'},
    el('thead', {}, el('tr', {},
      el('th', {scope: 'col'}, 'Quote terms'),
      quotes.map(q => el('th', {scope: 'col'}, provider(q.provider_id).name,
        el('span', {class: 'comparison-version'}, 'Version ' + q.quote_revision + (savedName ? ' · Saved as ' + human(statuses.find(item => item.quote_id === q.id).status) + ' · Now ' : ' · ') + human(q.display_status)))))),
    el('tbody', {},
      comparisonRow('Total cost', quotes, q => money(q.terms.total_cents) + ' / ' + q.terms.term_months + ' months'),
      comparisonRow('Premium', quotes, q => money(q.terms.premium_cents)),
      comparisonRow('Collision deductible', quotes, q => formatTerm('collision_deductible_cents', q.terms.terms.collision_deductible_cents)),
      comparisonRow('Liability limits', quotes, q => termsSummary(q, ['bi_per_person_cents', 'bi_per_accident_cents', 'property_damage_cents'])),
      comparisonRow('Rental coverage', quotes, q => q.terms.terms.rental_daily_cents.status === 'offered'
        ? formatTerm('rental_daily_cents', q.terms.terms.rental_daily_cents) + ' per day'
        : formatTerm('rental_daily_cents', q.terms.terms.rental_daily_cents)),
      comparisonRow('Conditions and exclusions', quotes, q => q.terms.conditions.length
        ? el('ul', {class: 'condition-list'}, q.terms.conditions.map(condition => el('li', {}, condition)))
        : 'None stated'),
      comparisonRow('Fees and taxes', quotes, q => money(q.terms.fees_cents + q.terms.taxes_cents)),
      comparisonRow('Payment schedule', quotes, q => q.terms.installments_cents.map(money).join(', ')),
      Object.keys(labels).filter(key => key !== 'collision_deductible_cents').map(key =>
        comparisonRow(labels[key], quotes, q => formatTerm(key, q.terms.terms[key]))),
      comparisonRow('Original quote', quotes, q => button('Download PDF', () => downloadDoc(q.document_id), 'quiet'))));
  const observed = structuredClone(version);
  const name = el('input', {'aria-label': 'Comparison name', value: 'My renewal comparison', required: true});
  open(savedName || 'Compare the details',
    el('p', {class: 'muted'}, savedName
      ? 'This comparison shows the quote versions you saved.'
      : 'Review the written terms for each selected quote. Save a copy to keep these versions.'),
    el('div', {class: 'comparison comparison-scroll', role: 'region', tabindex: 0, 'aria-label': 'Side-by-side quote terms'}, table),
    savedName ? null : el('label', {class: 'field'}, 'Comparison name', name));
  dialog.classList.add('comparison-dialog');
  if (savedName) return;
  dialog.lastChild.prepend(button('Save comparison', () => action(async () => {
    if (!name.reportValidity()) return;
    await write('comparisons.create', {name: name.value, quote_ids: quotes.map(q => q.id), notes: []}, observed);
    selected.clear();
    section = 'Saved comparisons';
    await refresh();
    dialog.close();
    status.textContent = 'Comparison saved.';
  }), 'primary'));
}

function comparisons() {
  content.append(el('h1', {}, 'Saved comparisons'),
    el('p', {class: 'muted'}, 'Open or download the quotes you saved together.'));
  if (!workspace.comparisons.length) {
    content.append(el('p', {class: 'empty'}, 'Select quotes on the Quotes page, then save a comparison.'));
  }
  for (const comparison of workspace.comparisons) {
    const saved = comparison.versions.at(-1);
    const quotes = saved.quote_ids.map(id => workspace.quotes.find(quote => quote.id === id));
    content.append(el('section', {class: 'panel', 'data-comparison': comparison.id},
      el('h2', {}, comparison.name), el('p', {class: 'muted'}, 'Saved ' + date(saved.at) + ' PT'),
      quotes.map(q => row(provider(q.provider_id).name + ' · Quote version ' + q.quote_revision,
        money(q.terms.total_cents) + ' · ' + human(q.display_status))),
      el('div', {class: 'actions'},
        button('Open comparison', () => showComparison(quotes, comparison.name, saved.statuses), 'primary'),
        button('Download comparison', async () => {
          const {file} = await call('comparisons.export', {id: comparison.id, revision: saved.revision});
          download(file.filename, file.mime_type, Uint8Array.from(atob(file.base64), character => character.charCodeAt(0)));
        }))));
  }
}

function documents(){content.append(el('h1',{},'Your original documents'),el('p',{class:'muted'},'Provider originals remain available through revisions, expiry and withdrawal.'));for(const doc of workspace.documents)content.append(el('div',{class:'document'},el('div',{},human(doc.kind)+' · '+doc.owner_id,el('small',{},doc.mime_type+' · '+doc.bytes+' bytes · SHA-256 '+doc.sha256.slice(0,16)+'…')),button('Download',()=>downloadDoc(doc.id))));}
try{const token=new URLSearchParams(location.hash.slice(1)).get('access');if(token){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}else({csrf}=await request('/session'));await refresh();}catch(e){error(e);}
