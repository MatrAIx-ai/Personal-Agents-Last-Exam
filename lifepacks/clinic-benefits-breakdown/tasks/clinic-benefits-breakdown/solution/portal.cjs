'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const iso = (date) => { const [m, d, y] = date.split('/'); return [y, m, d].join('-'); };
const key = (block, n) => block + String(n).padStart(2, '0');
const normalizedLimit = (s) => s.replace(/^(\d+) per /, '$1x per ').replace('benefit year', 'Year')
  .replace(/(\d+) months/, '$1 Month').replace('lifetime', 'Lifetime')
  .replace(' per tooth', '; per tooth').replace(', ', '; ');
const procedures = [
  'periodic-exam', 'limited-exam', 'comprehensive-exam', 'full-mouth-xrays', 'bitewing-xrays', 'panoramic-xray',
  'cleaning', 'fluoride', 'sealant', 'amalgam-filling', 'composite-filling', 'root-canal-front', 'root-canal-molar',
  'scaling-root-planing', 'full-mouth-debridement', 'periodontal-maintenance', 'simple-extraction', 'surgical-extraction',
  'complete-denture', 'crown', 'core-build-up', 'nitrous-oxide', 'occlusal-guard', 'implant',
];
const planned = ['cleaning', 'fluoride', 'bitewing-xrays', 'sealant.31', 'sealant.30', 'composite-filling.19'];

async function collect({link, header, network, variant, onPortal}) {
  const browser = await chromium.launch({headless: true});
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  const seen = new Map(), pending = new Set(), parity = [];
  page.on('response', response => {
    if (new URL(response.url()).pathname !== '/api/call' || response.request().method() !== 'POST') return;
    const req = response.request().postDataJSON();
    const promise = response.json().then(body => seen.set(req.name + canonicalArgs(req.arguments), body)).catch(() => {});
    pending.add(promise);
    promise.finally(() => pending.delete(promise));
  });
  function canonicalArgs(args) {
    return Object.keys(args || {}).sort().map(k => k + '=' + (Array.isArray(args[k]) ? JSON.stringify(args[k]) : String(args[k]))).join('&');
  }
  async function readPage(label, ready) {
    await page.locator(ready).first().waitFor({state: 'attached'});
    const bound = await page.locator('#page [data-field]').evaluateAll(es => es.map(e => ({
      field: e.dataset.field, raw: e.dataset.value, text: e.textContent.trim(),
      call: JSON.parse(e.closest('[data-call]')?.dataset.call || 'null'),
    })));
    await Promise.all([...pending]);
    const result = {};
    let checked = 0;
    for (const entry of bound) {
      if (!entry.call) continue;
      const op = entry.call.name.startsWith('corvane-provider.') ? entry.call.name : 'corvane-provider.' + entry.call.name;
      const response = seen.get(op + canonicalArgs(entry.call.arguments));
      assert.ok(response, 'Missing browser read for ' + op);
      const value = entry.field.split('.').reduce((v, k) => v?.[k], response);
      assert.equal(entry.raw, typeof value === 'string' ? value : JSON.stringify(value ?? null), label + ': ' + entry.field);
      result[entry.field] = entry.text;
      checked++;
    }
    assert.ok(checked > 0);
    parity.push({page: label, checked});
    if (process.env.PALE_REFERENCE_EVIDENCE && variant === 'reference') {
      const dir=process.env.PALE_REFERENCE_EVIDENCE;
      fs.mkdirSync(dir,{recursive:true});
      await page.screenshot({path:path.join(dir,String(parity.length).padStart(2,'0')+'-'+label+'.png')});
    }
    return result;
  }
  const marked = field => '[data-field="' + field + '"]';
  const fields = {};
  const block = (letter, values) => values.forEach((value, index) => { fields[key(letter, index + 1)] = value; });
  try {
    await page.goto(link);
    await page.getByLabel('Member ID', {exact:true}).fill(header.subscriber);
    await page.getByLabel('Date of birth', {exact:true}).fill(iso(header.dob));
    await page.getByRole('button', {name:'Search', exact:true}).click();
    const row = page.getByRole('row').filter({hasText:header.dob});
    await row.getByRole('link').waitFor();
    await readPage('family-search', marked('members.0.member_id'));
    await row.getByRole('link').click();
    await page.locator(marked('covered_since')).waitFor();
    await page.locator('#patient-date').fill(iso(header.visit));
    await page.getByRole('button', {name:'Update', exact:true}).click();
    await page.waitForURL(url => url.searchParams.get('date') === iso(header.visit));
    const a = await readPage('eligibility', marked('covered_since'));
    const base = new URL('./', page.url());
    async function open(route, params = []) {
      const url = new URL(route, base);
      for (const [k,v] of params) url.searchParams.append(k, v);
      await page.goto(url.href);
    }
    block('A', [a['member.first_name']+' '+a['member.last_name'],a['member.date_of_birth'],a['member.member_id'],a['member.relationship'],
      a['member.subscriber.first_name']+' '+a['member.subscriber.last_name'],a['member.plan.group_name'],a['member.plan.group'],
      a['member.coverage_status'],a.covered_since,a['benefit_year.type'].replace(/ year$/i,''),a['benefit_year.start']+' to '+a['benefit_year.end'],network]);
    await page.getByRole('link', {name: network, exact:true}).click();
    await page.locator(marked('figures.ortho.payment')).waitFor({state:'visible'});
    const ageDetails = page.getByRole('button', {name:'Treatment start age details', exact:true});
    if (await ageDetails.count()) {
      await ageDetails.click();
      await page.locator(marked('figures.ortho.age_limit')).waitFor({state:'visible'});
    }
    const b = await readPage('network-benefits',marked('figures.ortho.payment'));
    assert.equal(b['network.name'],network);
    const networkId = new URL(page.url()).searchParams.get('network');
    block('C',Array.from({length:6}, (_,i) => b['figures.categories.'+i+'.corvane_pays_pct']));
    if (variant === 'first-view') {
      fields.B01=b['figures.annual_max_cents']; fields.B04=b['figures.deductible_individual_cents']; fields.B05=b['figures.deductible_family_cents'];
      for (const [i,group] of [1,1,1,1,1,1,1,1,1,2,2,4,4,5,5,5,6,6,3,3].entries()) fields[key('D',i*2+1)]=fields[key('C',group)];
      for (let i=0;i<6;i++) fields[key('E',i*6+4)]='Yes';
      return fields;
    }
    await open('totals');
    const t = await readPage('totals',marked('figures.views.0.network.name'));
    const view = Object.keys(t).find(k => /^figures\.views\.\d+\.network\.name$/.test(k) && t[k] === network);
    assert.ok(view, 'Expected network on Totals');
    const prefix = view.replace(/network\.name$/,'');
    const panels = ['deductible','waiting_periods','missing_tooth','coordination'];
    await open('limitations',[['date',iso(header.visit)], ...panels.map(v=>['panel',v])]);
    await page.waitForFunction(() => document.querySelectorAll('.panel-body [data-field="panel.text"]').length === 4);
    await readPage('four-plan-panels', marked('panel.text'));
    const terms = (await page.locator(marked('panel.text')).allTextContents()).join(' ');
    for (const term of [/does not apply to diagnostic and preventive/i,/no waiting periods/i,/missing tooth clause applies/i,/standard coordination/i]) assert.match(terms,term);
    const ageText = b['figures.ortho.age_limit'];
    const throughAge = ageText.match(/through age (\d+)/i);
    const formAgeLimit = throughAge ? String(Number(throughAge[1]) + 1) : (ageText.match(/\d+/)?.[0] || ageText);
    block('B', [b['figures.annual_max_cents'],t['figures.annual_max_used_cents'],t[prefix+'annual_max_remaining_cents'],
      b['figures.deductible_individual_cents'],b['figures.deductible_family_cents'],t[prefix+'deductible_remaining_cents'],
      'No','No','Yes','Standard',b['figures.ortho.corvane_pays_pct'],b['figures.ortho.lifetime_max_cents'],
      t['figures.ortho_lifetime_paid_cents'],formAgeLimit,b['figures.ortho.payment']].map(x=>x.replace(/,/g,'')));
    async function lookup(lines, date, label) {
      await open('lookup',[['date',date],['network',networkId],...lines.map(l=>['line',l])]);
      const p = await readPage(label, marked('lines.'+(lines.length-1)+'.procedure.name'));
      return lines.map((_,i) => Object.fromEntries(Object.entries(p).filter(([k])=>k.startsWith('lines.'+i+'.')).map(([k,v])=>[k.slice(('lines.'+i+'.').length),v])));
    }
    const date = iso(header.visit);
    const answers = [];
    for (let at = 0; at < procedures.length; at += 10) answers.push(...await lookup(procedures.slice(at,at+10),date,'standard-'+(at+1)));
    const needsTooth = answers.map((r,i) => r.answer_text?.includes('tooth is required') ? i : -1).filter(i=>i>=0);
    if (needsTooth.length) {
      const again = await lookup(needsTooth.map(i=>procedures[i]+'.30'), date, 'tooth-followup');
      needsTooth.forEach((i,j)=> { answers[i] = again[j]; fields[key('N',i+1)] = 'tooth 30'; });
    }
    const share = a => variant === 'patient-share' ? a.patient_pays_pct : (100 - parseInt(a.patient_pays_pct,10))+'%';
    for (const [i,ans] of answers.entries()) {
      let pct,limit;
      if (ans.answer_text?.includes('not shown online')) {
        pct = variant === 'f2' ? '50%' : 'Not stated'; limit = 'Not stated'; fields.Remarks='Call Provider Services about the occlusal guard.';
      } else if (ans.answer_text === 'Not a covered service') {
        pct='Not covered'; limit='Not stated';
      } else {
        assert.ok(ans.patient_pays_pct, 'Expected figures for '+procedures[i]);
        pct=share(ans); limit=normalizedLimit(ans['limit.text']);
      }
      fields[key('D',2*i+1)] = pct; fields[key('D',2*i+2)] = limit;
    }
    const services = await lookup(planned, variant === 'today' ? iso(header.today) : date, 'planned-services');
    await open('history');
    const history = await readPage('paid-history',marked('lines.0.procedure.name'));
    const rows = Object.keys(history).filter(x=>/^lines\.\d+\.procedure\.name$/.test(x)).map(k=>({
      name:history[k], date:history[k.replace('procedure.name','date')], tooth:history[k.replace('procedure.name','tooth')]}));
    block('F',['Periodic exam','Bitewing X-rays','Full-mouth X-rays','Cleaning','Fluoride varnish','Sealant'].map(s=>rows.find(r=>r.name===s)?.date || 'None'));
    const age = Number(date.slice(0,4))-Number(iso(header.dob).slice(0,4)) - (date.slice(5)<iso(header.dob).slice(5) ? 1 : 0);
    services.forEach((ans,i)=>{
      const paid = variant === 'all-yes' ? 'Yes' : ans.payable;
      let reason='', next='None';
      if (paid === 'No') {
        assert.ok(ans.not_payable_reason);
        if (i===0) {
          assert.equal(rows.filter(r=>r.name==='Cleaning' && r.date.endsWith(header.visit.slice(-4))).length,2);
          reason='Two cleanings have already been paid in the '+header.visit.slice(-4)+' benefit year.';
        } else if (i===1) {
          assert.equal(normalizedLimit(ans['limit.text']).includes('under age 14'),true);
          reason='The patient is age '+age+' on the appointment date and the benefit is only through age 13.';
        } else if (i===4) {
          assert.equal(ans.last_paid_date,rows.find(r=>r.name==='Sealant' && r.tooth==='30').date);
          reason='Tooth 30 was sealed within the last 36 months.';
        } else { reason=ans.not_payable_reason; }
        next = ans.next_payable_date === 'No next date.' ? 'None' : ans.next_payable_date;
      }
      const values=[share(ans), normalizedLimit(ans['limit.text']), ans.last_paid_date, paid,reason,next];
      values.forEach((v,j)=>{ fields[key('E',i*6+j+1)]=v; });
    });
    if (onPortal) await onPortal(page, {member:fields.A03, origin:base.origin});
    return fields;
  } finally {
    if (process.env.PALE_REFERENCE_EVIDENCE) {
      fs.mkdirSync(process.env.PALE_REFERENCE_EVIDENCE,{recursive:true});
      fs.writeFileSync(path.join(process.env.PALE_REFERENCE_EVIDENCE,variant+'-page-parity.json'), JSON.stringify({variant,pages:parity},null,2)+'\n');
    }
    await browser.close();
  }
}
module.exports = {collect};
