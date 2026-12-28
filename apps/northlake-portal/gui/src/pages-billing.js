// Billing summary, the billing account with its five tabs, charge pages, payments, statements, insurance and the
// personal information page.
import {T, fmt, tzOf, nowOf, icon, tileIcon, avatar, initialAvatar, notice, pageHead, backLink, btn, kv, qs, segmented, filterPanel, STATUS, plain, actionLabel, reasonLabel} from '/src/ui.js';
import {download} from '/shared/client.js';
const toBytes = f => Uint8Array.from(atob(f.base64), c => c.charCodeAt(0));
const dollars = v => Math.round(Number(String(v).replace(/[^0-9.]/g, '')) * 100);
const covered = c => c.status === 'in_adjudication' ? 0 : c.insurance_adjustment_cents + c.insurance_paid_cents;
const isOpen = c => c.open_balance_cents > 0 || c.status === 'in_adjudication' || c.status === 'reprocessing';
// A charge is named on a page by what it was and when, never by its record ID.
const chargeName = c => c.description + (c.kind === 'fee' ? '' : ' (' + fmt.day(c.service_date) + ')');
// How a payment was made, in words; the record keeps a code.
const methodOf = p => ({portal_card_on_file:'card', portal_refund:'refund to your card'}[p.method] || plain(p.method).toLowerCase()) + (p.last4 ? ' ending ' + p.last4 : '');
const pillOf = (el, c) => c.status === 'in_adjudication' ? el('span', {class:'pill soft'}, 'With your insurer') : c.status === 'reprocessing' ? el('span', {class:'pill soft'}, 'Being reprocessed') : c.open_balance_cents > 0 ? el('span', {class:'pill' + (c.flags.includes('past_due') ? ' warn' : '')}, c.flags.includes('past_due') ? 'Past due' : 'Outstanding') : el('span', {class:'pill ok'}, 'Paid off');
async function providerNames(ctx) {const m = new Map(); for (const p of (await ctx.call(T + 'providers.search', {})).providers) m.set(p.id, p.name + ', ' + p.credentials); return m;}
function amounts(el, c) {
  return el('div', {class:'amounts'}, el('div', {}, el('span', {}, 'Billed'), el('span', {}, fmt.money(c.billed_cents))),
    c.status === 'in_adjudication' ? el('div', {class:'green'}, el('span', {}, 'Insurance review'), el('span', {}, 'pending')) : el('div', {class:'green'}, el('span', {}, 'Insurance covered'), el('span', {}, fmt.money(-covered(c)))),
    c.paid_by_patient_cents ? el('div', {class:'green'}, el('span', {}, 'Paid out-of-pocket'), el('span', {}, fmt.money(-c.paid_by_patient_cents))) : null,
    el('div', {class:'total'}, el('span', {}, 'Outstanding balance'), el('span', {}, fmt.money(c.open_balance_cents))));
}
function visitAccount(ctx, c, names, open = false) {
  const {el} = ctx, a = ctx.account, tz = tzOf(ctx);
  const details = el('div', {class:'va-details'},
    el('h4', {}, 'Benefits Summary from Insurance'), el('p', {class:'muted', style:false}, a.patient.insurance.plan_name),
    el('div', {class:'lines'}, el('div', {}, el('span', {}, 'Billed to insurance'), el('span', {}, fmt.money(c.billed_cents))),
      c.status === 'in_adjudication' ? el('div', {}, el('span', {}, 'Insurance decision'), el('span', {}, 'pending')) : [el('div', {class:'green'}, el('span', {}, 'Insurance covered'), el('span', {}, fmt.money(-covered(c)))), el('div', {}, el('span', {}, 'Remaining responsibility'), el('span', {}, fmt.money(c.patient_responsibility_cents))), el('div', {class:'sub'}, el('span', {}, c.kind === 'fee' ? 'Fee' : 'Copay'), el('span', {}, fmt.money(c.patient_responsibility_cents)))],
      c.reason_code ? el('div', {class:'sub'}, el('span', {}, 'Insurer reason'), el('span', {}, reasonLabel(c.reason_code))) : null),
    el('div', {class:'sep'}), el('h4', {}, 'Detailed Account Information'),
    el('div', {class:'lines'}, el('div', {}, el('span', {}, c.description), el('span', {}, fmt.money(c.billed_cents)))),
    el('h4', {}, 'Payments and Adjustments'),
    el('div', {class:'lines'}, c.insurance_adjustment_cents ? el('div', {class:'green'}, el('span', {}, a.patient.insurance.payer + ' adjustment'), el('span', {}, fmt.money(-c.insurance_adjustment_cents))) : null, c.insurance_paid_cents ? el('div', {class:'green'}, el('span', {}, a.patient.insurance.payer + ' payment'), el('span', {}, fmt.money(-c.insurance_paid_cents))) : null,
      c.paid_by_patient_cents ? el('div', {class:'green'}, el('span', {}, 'Your payments'), el('span', {}, fmt.money(-c.paid_by_patient_cents))) : null, !c.insurance_adjustment_cents && !c.insurance_paid_cents && !c.paid_by_patient_cents ? el('div', {}, el('span', {}, 'None yet'), el('span', {}, '')) : null),
    el('p', {}, el('a', {href:'/billing/claims/' + encodeURIComponent(c.id)}, 'View claim history, ask a question or request a refund →')));
  return el('article', {class:'visit-account', 'data-id':c.id},
    el('div', {class:'va-top'}, el('div', {class:'date-block'}, ...Object.entries(fmt.dayParts(c.service_date)).map(([k, v]) => el('span', {class:'db-' + k}, v))),
      el('div', {class:'va-main'}, el('strong', {}, c.description), (c.kind === 'lab' ? 'Laboratory Services' : c.kind === 'fee' ? 'Administrative fee' : 'Physician Services'), el('br', {}), c.provider_id ? 'Provider: ' + (names.get(c.provider_id) || c.provider_id) : 'Provider: ' + a.health_system.name, el('br', {}), 'Patient: ' + a.patient.name, el('br', {}), 'Primary insurance: ' + a.patient.insurance.plan_name, el('br', {}), 'Account #' + c.id.toUpperCase()),
      el('div', {class:'va-side'}, pillOf(el, c), amounts(el, c))),
    el('details', {open:open ? 'open' : false}, el('summary', {}, open ? 'Hide details' : 'View details'), details));
}

// ---- billing summary ----
async function billing(ctx) {
  const {el} = ctx, a = ctx.account, s = a.summary;
  const b = await ctx.call(T + 'billing.list', {});
  const last = b.statements.slice().sort((x, y) => y.generated_at.localeCompare(x.generated_at))[0];
  const link = (ico, text, href) => el('li', {}, el('a', {href}, icon(el, ico, 22), text));
  return el('div', {class:'page'}, pageHead(el, 'Billing Summary', icon(el, 'print', 28, 'Print')),
    el('h2', {class:'section-title'}, 'Accounts you are responsible for'),
    el('div', {class:'account-card'},
      el('div', {class:'ac-top'}, el('div', {}, el('strong', {}, a.health_system.name, ' ', icon(el, 'leaf', 18, 'Paperless')), el('p', {}, 'Account #' + a.patient.mrn + ' (' + a.patient.name + ')'), el('p', {}, 'Patients included: You')), icon(el, 'hospital', 60)),
      el('div', {class:'ac-money'}, el('div', {}, el('small', {}, 'Amount Due'), el('div', {class:'amt'}, fmt.money(s.balance_due_cents)), s.balance_due_cents > 0 ? btn(el, 'Make a payment', '/billing/pay', 'btn btn-green') : el('span', {class:'muted'}, 'Nothing to pay')),
        el('div', {}, el('small', {}, s.past_due_cents ? fmt.money(s.past_due_cents) + ' is past due' : 'Can’t pay all at once?'), el('div', {class:'amt', style:false}, s.pending_insurance_cents ? el('small', {}, fmt.money(s.pending_insurance_cents) + ' is with your insurer') : el('small', {}, 'Ask about a payment plan')), btn(el, 'Ask about a payment plan', '/messages/new?category=billing_office&subject=' + encodeURIComponent('Payment plan for my balance'), 'btn btn-primary'))),
      el('ul', {class:'ac-links'}, link('details', 'View balance details - go to details for more information', '/billing/account'), link('request', 'Request a refund or fee waiver on a charge', '/billing/account?tab=details'),
        last ? link('statement', 'View last statement (' + fmt.day(last.period_end) + ')', '/billing/statements/' + encodeURIComponent(last.id)) : null, link('inbox', 'Contact the billing office', '/messages/new?category=billing_office'), link('card', 'Payment method on file: ' + a.patient.card_on_file.brand + ' ending ' + a.patient.card_on_file.last4, '/billing/account?tab=info'))),
    el('p', {class:'paperless'}, icon(el, 'leaf', 18), 'You are opted in to paperless billing. Statements are posted here and announced by notice; nothing is mailed. ', el('a', {href:'/billing/account?tab=documents'}, 'Statements')),
    el('div', {class:'faq-band'}, el('div', {class:'faq'},
      el('h2', {}, 'What is a guarantor?'), el('p', {}, 'The guarantor is the person responsible for paying the balance of an account. You are the guarantor of this account.'),
      el('h2', {}, 'What if I can’t pay all at once?'), el('p', {}, 'Message the billing office to ask about a payment plan. Balances more than ' + a.health_system.past_due_after_days + ' days past due may be referred to collections.'),
      el('h2', {}, 'What if a charge looks wrong?'), el('p', {}, 'Open the charge from your balance details and ask a question or request a refund or fee waiver. The billing office answers in your messages.'))));
}
// ---- billing account with tabs ----
async function billingAccount(ctx) {
  const {el, query} = ctx, a = ctx.account, tz = tzOf(ctx), tab = query.tab || 'overview';
  const [b, names, requests] = await Promise.all([ctx.call(T + 'billing.list', {}), providerNames(ctx), ctx.call(T + 'billing.requests.list', {}).then(r => r.requests)]);
  const s = b.summary, alert = el('p', {role:'alert', class:'form-error'});
  const tabs = el('nav', {class:'tabs', 'aria-label':'Billing account'}, ...[['overview', 'Overview', 'home'], ['details', 'Details', 'details'], ['payments', 'Payments', 'card'], ['documents', 'Documents', 'statement'], ['info', 'Account info', 'idcard']]
    .map(([id, label, ico]) => el('a', {class:'tab', href:'/billing/account' + (id === 'overview' ? '' : '?tab=' + id), 'aria-current':tab === id ? 'page' : false}, tileIcon(el, ico, 40), label)));
  let body;
  if (tab === 'overview') {
    const recent = b.payments.slice().sort((x, y) => y.at.localeCompare(x.at)).slice(0, 3);
    // The two bars of the insurance card. The record holds no deductible or out-of-pocket limit, so each bar measures
    // this year's charges on file: what the patient has paid of their share, and what the plan has covered of the amount billed.
    const yearNow = String(nowOf(ctx) || b.payments.map(x => x.at).sort().pop() || '2026').slice(0, 4), sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
    const thisYear = b.claims.filter(c => c.service_date.startsWith(yearNow));
    const yr = {share:sum(thisYear, c => c.patient_responsibility_cents), paid:sum(thisYear, c => c.paid_by_patient_cents), billed:sum(thisYear, c => c.billed_cents), plan:sum(thisYear, c => c.insurance_paid_cents + c.insurance_adjustment_cents)};
    // The fill width is set through the style object: the Host's policy (style-src 'self') refuses a style attribute.
    const meter = (label, done, total, doneText, restText) => {
      const fill = el('span', {}); fill.style.width = (total > 0 ? Math.min(100, Math.round(done * 100 / total)) : 0) + '%';
      return el('div', {class:'benefit-meter'}, el('div', {class:'mrow'}, el('strong', {}, label), el('strong', {}, fmt.money(total))),
        el('div', {class:'meter', role:'img', 'aria-label':fmt.money(done) + ' of ' + fmt.money(total)}, fill),
        el('div', {class:'mrow'}, el('span', {}, fmt.money(done) + ' ' + doneText), el('span', {}, fmt.money(Math.max(0, total - done)) + ' ' + restText)));
    };
    body = el('div', {class:'two-col'},
      el('div', {}, el('h2', {class:'section-title', style:false}, 'Balances'),
        el('div', {class:'card', style:false}, el('div', {class:'balances'}, el('div', {}, el('small', {}, 'Amount Due'), el('div', {class:'amt'}, fmt.money(s.balance_due_cents)), s.balance_due_cents > 0 ? btn(el, 'Make a payment', '/billing/pay', 'btn btn-green') : el('span', {class:'muted'}, 'Nothing to pay')),
          el('div', {}, el('small', {}, 'With your insurer'), el('div', {class:'amt'}, fmt.money(s.pending_insurance_cents)), el('small', {}, fmt.plural(s.open_claims, 'open charge', 'open charges')))),
          el('div', {class:'charity'}, s.past_due_cents ? fmt.money(s.past_due_cents) + ' is more than ' + a.health_system.past_due_after_days + ' days past due. ' : 'Questions about a charge? ', el('a', {href:'/messages/new?category=billing_office'}, 'Contact the billing office'))),
        el('h2', {class:'section-title'}, 'Recent payments'),
        ...(recent.length ? recent.map(p => el('div', {class:'pay-row', 'data-id':p.id}, el('div', {class:'date-block'}, ...Object.entries(fmt.parts(p.at, tz)).map(([k, v]) => el('span', {class:'db-' + k}, v))), el('div', {class:'what'}, p.kind === 'refund' ? 'Refund' : 'Online payment', el('small', {}, fmt.money(p.amount_cents) + ' ' + methodOf(p) + ' · ' + p.confirmation_number)))) : [el('div', {class:'empty-box'}, 'No payments have been made yet.')]),
        el('p', {class:'center-link'}, el('a', {href:'/billing/account?tab=payments'}, 'All payments →'))),
      el('div', {}, el('h2', {class:'section-title', style:false}, 'Insurance benefits'),
        el('div', {class:'card benefit-card'}, el('div', {class:'plan'}, el('div', {}, el('h2', {}, a.patient.insurance.plan_name), el('p', {class:'muted'}, 'Benefits are shown for ' + fmt.first(a.patient.name) + ' (you) and may change when other claims are processed.')), icon(el, 'shield', 44)),
          el('dl', {class:'mlist'}, el('dt', {}, 'Member ID'), el('dd', {}, a.patient.insurance.member_id), el('dt', {}, 'Group'), el('dd', {}, a.patient.insurance.group_number || '—'), el('dt', {}, 'Coverage since'), el('dd', {}, fmt.day(a.patient.insurance.effective_from)),
            ),
          meter('Your share of this year\u2019s charges', yr.paid, yr.share, 'paid by you', 'left to pay'),
          meter('Covered by your plan this year', yr.plan, yr.billed, 'paid or adjusted by your plan', 'your share or still with your insurer'),
          el('p', {}, el('a', {href:'/insurance'}, icon(el, 'idcard', 22), ' View insurance summary'))),
        el('h2', {class:'section-title'}, 'Requests'),
        el('div', {class:'card'}, requests.length ? el('ul', {class:'history', style:false}, ...requests.map(r => el('li', {}, el('a', {href:'/billing/claims/' + encodeURIComponent(r.claim_id)}, (r.kind === 'fee_waiver' ? 'Fee waiver' : 'Refund') + ' on ' + (b.claims.some(c => c.id === r.claim_id) ? chargeName(b.claims.find(c => c.id === r.claim_id)) : 'a charge')), ' · ' + (STATUS[r.status] || plain(r.status)) + (r.decision_note ? ' — ' + plain(r.decision_note) : '')))) : el('p', {}, 'No open refund or fee-waiver requests. Open a charge to request one.'),
          el('p', {}, el('a', {href:'/billing/account?tab=details'}, icon(el, 'request', 22), ' See your charges')))));
  } else if (tab === 'details') {
    const range = query.range || 'active', year = b.claims.map(c => c.service_date).sort().pop().slice(0, 4);
    let claims = b.claims.slice().sort((x, y) => y.service_date.localeCompare(x.service_date));
    if (range === 'active') claims = claims.filter(isOpen); else if (range === 'ytd') claims = claims.filter(c => c.service_date.startsWith(year)); else if (range === 'last') claims = claims.filter(c => c.service_date.startsWith(String(Number(year) - 1)));
    const outstanding = claims.filter(isOpen), zero = claims.filter(c => !isOpen(c));
    body = el('div', {}, el('div', {class:'results-top'}, el('h2', {}, 'Visit Accounts'), el('span', {}, el('a', {href:'/messages/new?category=billing_office&subject=' + encodeURIComponent('Itemized bill request')}, 'Get itemized bill'), ' | ', icon(el, 'print', 22, 'Print'))),
      filterPanel(el, {active:'Active accounts', ytd:'Year to date', last:'Last year', all:'All accounts'}[range], segmented(el, '/billing/account', {tab:'details', ...query}, 'range', [['active', 'Active accounts'], ['ytd', 'Year to date'], ['last', 'Last year'], ['all', 'All accounts']])),
      el('div', {class:'results-top'}, el('h2', {}, 'Outstanding balance'), el('a', {href:'/billing/account?tab=details&range=' + range + '&open=1'}, 'View all details')),
      ...(outstanding.length ? outstanding.map(c => visitAccount(ctx, c, names, !!query.open)) : [el('div', {class:'empty-box'}, 'No outstanding visit accounts in this range.')]),
      el('p', {class:'total-line'}, 'The total balance for outstanding visit accounts: ', el('strong', {}, fmt.money(outstanding.reduce((t, c) => t + c.open_balance_cents, 0)))),
      el('h2', {class:'section-title'}, 'Zero balance'), ...(zero.length ? zero.map(c => visitAccount(ctx, c, names, !!query.open)) : [el('div', {class:'empty-box'}, 'No settled visit accounts in this range.')]),
      el('p', {class:'center-link'}, el('a', {href:'/billing/account?tab=details&range=all'}, 'Don’t see the visit account you are looking for? Show all accounts.')));
  } else if (tab === 'payments') {
    const range = query.range || 'statement', last = b.statements.slice().sort((x, y) => y.generated_at.localeCompare(x.generated_at))[0];
    let pays = b.payments.slice().sort((x, y) => y.at.localeCompare(x.at)), year = pays.map(p => p.at).sort().pop().slice(0, 4);
    if (range === 'statement' && last) pays = pays.filter(p => p.at >= last.generated_at); else if (range === 'ytd') pays = pays.filter(p => p.at.startsWith(year)); else if (range === 'last') pays = pays.filter(p => p.at.startsWith(String(Number(year) - 1)));
    body = el('div', {}, el('div', {class:'results-top'}, el('h2', {}, 'Past Payments'), icon(el, 'print', 22, 'Print')),
      filterPanel(el, {statement:'Payments since last statement', ytd:'Year to date', last:'Last year', all:'All payments'}[range], segmented(el, '/billing/account', {tab:'payments', ...query}, 'range', [['statement', 'Since last statement'], ['ytd', 'Year to date'], ['last', 'Last year'], ['all', 'All payments']])),
      pays.length ? el('div', {}, ...pays.map(p => el('div', {class:'pay-row', 'data-id':p.id}, el('div', {class:'date-block'}, ...Object.entries(fmt.parts(p.at, tz)).map(([k, v]) => el('span', {class:'db-' + k}, v))), el('div', {class:'what'}, p.note ? plain(p.note) : p.kind === 'refund' ? 'Refund' : 'Online payment', el('small', {}, fmt.money(p.amount_cents) + ' ' + methodOf(p) + ' · confirmation ' + p.confirmation_number)),
        el('div', {class:'muted'}, 'Applied to ' + p.allocations.map(x => b.claims.some(c => c.id === x.claim_id) ? chargeName(b.claims.find(c => c.id === x.claim_id)) : 'a charge').join('; '))))) : [el('p', {}, 'No payments found'), el('div', {class:'empty-box'}, 'No payments have been made in this date range.')],
      el('p', {class:'center-link'}, el('a', {href:'/billing/account?tab=payments&range=all'}, 'Don’t see the payment you are looking for? Show all payments.')));
  } else if (tab === 'documents') {
    const stmts = b.statements.slice().sort((x, y) => y.generated_at.localeCompare(x.generated_at)), shown = query.all ? stmts : stmts.slice(0, 3);
    body = el('div', {}, el('h2', {class:'section-title'}, 'Statements'),
      ...shown.map(st => el('div', {class:'stmt-card', 'data-id':st.id}, el('div', {class:'sc-top'}, el('div', {class:'date-block'}, ...Object.entries(fmt.parts(st.generated_at, tz)).map(([k, v]) => el('span', {class:'db-' + k}, v))), el('div', {}, el('strong', {}, 'Statement for ' + fmt.money(st.balance_due_cents) + (st.past_due_cents ? ' (' + fmt.money(st.past_due_cents) + ' past due)' : '')), el('small', {}, fmt.day(st.period_start) + ' to ' + fmt.day(st.period_end) + ' · sent electronically'))),
        el('div', {class:'sc-foot'}, el('a', {href:'/billing/statements/' + encodeURIComponent(st.id)}, icon(el, 'statement', 22), 'View statement (PDF)')))),
      query.all ? null : el('p', {class:'center-link'}, el('a', {href:'/billing/account?tab=documents&all=1'}, 'Show all statements')),
      el('h2', {class:'section-title'}, 'Itemized Bills'), el('p', {}, 'These documents provide detailed billing information that may not appear on the monthly statement.'),
      el('p', {}, el('a', {href:'/messages/new?category=billing_office&subject=' + encodeURIComponent('Itemized bill request')}, '+ Get new itemized bill')),
      el('div', {class:'empty-box'}, 'Itemized bills you request from the billing office appear here and in your messages.'));
  } else {
    body = el('div', {}, el('h2', {class:'section-title'}, 'Responsible for Payment'),
      el('div', {class:'fact'}, icon(el, 'idcard', 32), el('div', {}, a.patient.name, el('small', {}, 'Account #' + a.patient.mrn), el('small', {}, a.patient.address.line1 + (a.patient.address.line2 ? ' ' + a.patient.address.line2 : '')), el('small', {}, a.patient.address.city + ' ' + a.patient.address.state + ' ' + a.patient.address.postal_code))),
      el('div', {class:'fact'}, icon(el, 'phone', 24), el('div', {}, a.patient.phone)), el('div', {class:'fact'}, icon(el, 'inbox', 24), el('div', {}, a.patient.email)),
      el('h2', {class:'section-title'}, 'Patients Included'), el('div', {class:'fact'}, icon(el, 'group', 32), el('div', {}, a.patient.name + ' (You)')),
      el('h2', {class:'section-title'}, 'Payment Method on File'), el('div', {class:'fact'}, icon(el, 'card', 32), el('div', {}, a.patient.card_on_file.brand + ' ending ' + a.patient.card_on_file.last4, el('small', {}, 'Used for online payments. To change it, ', el('a', {href:'/messages/new?category=billing_office&subject=' + encodeURIComponent('Update my payment method')}, 'contact the billing office'), '.'))),
      el('h2', {class:'section-title'}, 'Paperless Billing'), el('div', {class:'fact'}, icon(el, 'leaf', 32), el('div', {}, 'Enabled for this account', el('small', {}, 'Statements are posted to the portal and announced by notice.'))));
  }
  return el('div', {class:'page'}, backLink(el, '/billing', 'Billing Summary'),
    el('div', {class:'acct-head'}, el('div', {}, el('h1', {}, 'Billing for ' + a.patient.name), el('p', {}, 'Physician and Hospital Services for Account #' + a.patient.mrn)), icon(el, 'hospital', 44)),
    tabs, body, alert);
}
// ---- one charge ----
async function claim(ctx, id) {
  const {el, query} = ctx, a = ctx.account, tz = tzOf(ctx);
  const [r, names, requests, b] = await Promise.all([ctx.call(T + 'billing.get_claim', {id}), providerNames(ctx), ctx.call(T + 'billing.requests.list', {}).then(x => x.requests.filter(q => q.claim_id === id)), ctx.call(T + 'billing.list', {})]);
  // A payment is named by its confirmation number and a statement by its closing day; neither by its record ID.
  const confirmation = pid => (b.payments.find(p => p.id === pid) || {}).confirmation_number || null, onStatement = b.statements.find(st => st.id === (r.claim.statement_id || ''));
  // Conversations about the charge are named by their subject, never by their record ID.
  const subjects = await Promise.all(r.thread_ids.map(t => ctx.has(T + 'messages.get') ? ctx.call(T + 'messages.get', {id:t}).then(x => x.thread.subject, () => 'A conversation about this charge') : 'A conversation about this charge'));
  const c = r.claim, alert = el('p', {role:'alert', class:'form-error'}), panel = el('div', {});
  const banner = query.asked ? notice(el, 'ok', 'Your question was sent to the billing office.', 'The answer arrives in your messages.') : query.requested ? notice(el, 'ok', 'Your request was submitted.', 'The billing office decides it and you are notified.') : query.paid ? notice(el, 'ok', 'Payment posted.', 'Confirmation ' + query.paid + '.') : null;
  const actions = el('div', {class:'claim-actions'});
  if (c.open_balance_cents > 0 && ctx.has(T + 'billing.pay.preview')) actions.append(btn(el, 'Pay ' + fmt.money(c.open_balance_cents), '/billing/pay?claim=' + encodeURIComponent(id), 'btn btn-green', {'data-action':'pay'}));
  if (ctx.has(T + 'billing.question')) {
    const ask = el('button', {type:'button', class:'btn btn-outline', 'data-action':'question'}, 'Ask about this charge');
    ask.onclick = () => {
      const body = el('textarea', {'data-field':'body', 'aria-label':'Your question', placeholder:'What would you like to ask about this charge?'}), send = el('button', {type:'button', class:'btn btn-primary', 'data-action':'send-question'}, 'Send question');
      send.onclick = async () => {alert.textContent = ''; if (!body.value.trim()) {alert.textContent = 'Write your question first.'; return;} send.disabled = true; try {await ctx.write(T + 'billing.question', {id, body:body.value.trim()}); await ctx.navigate('/billing/claims/' + encodeURIComponent(id) + '?asked=1');} catch (e) {alert.textContent = e.message; send.disabled = false;}};
      panel.replaceChildren(el('div', {class:'book-panel', 'data-panel':'question'}, el('h2', {}, 'Ask the billing office'), el('div', {class:'form-field'}, body), el('div', {class:'form-actions'}, send, el('button', {type:'button', class:'btn btn-outline', onclick:() => panel.replaceChildren()}, 'Cancel'))));
    };
    actions.append(ask);
  }
  if (ctx.has(T + 'billing.requests.create')) {
    const req = el('button', {type:'button', class:'btn btn-outline', 'data-action':'request'}, c.kind === 'fee' ? 'Request a fee waiver' : 'Request a refund');
    req.onclick = () => {
      const kind = c.kind === 'fee' ? 'fee_waiver' : 'refund';
      const reason = el('textarea', {'data-field':'reason', 'aria-label':'Reason', placeholder:'Why should this ' + (kind === 'refund' ? 'payment be refunded' : 'fee be waived') + '?'}), amount = el('input', {type:'text', 'data-field':'amount', inputmode:'decimal', placeholder:'Full amount', 'aria-label':'Amount in dollars (optional)'});
      const send = el('button', {type:'button', class:'btn btn-primary', 'data-action':'send-request'}, 'Submit request');
      send.onclick = async () => {alert.textContent = ''; if (!reason.value.trim()) {alert.textContent = 'A reason is required.'; return;} send.disabled = true;
        try {const args = {id, kind, reason:reason.value.trim()}; if (kind === 'refund' && amount.value.trim()) args.amount_cents = dollars(amount.value); await ctx.write(T + 'billing.requests.create', args); await ctx.navigate('/billing/claims/' + encodeURIComponent(id) + '?requested=1');} catch (e) {alert.textContent = e.message; send.disabled = false;}};
      panel.replaceChildren(el('div', {class:'book-panel', 'data-panel':'request'}, el('h2', {}, kind === 'refund' ? 'Request a refund' : 'Request a fee waiver'), el('div', {class:'form-field'}, el('label', {}, 'Reason'), reason), kind === 'refund' ? el('div', {class:'form-field'}, el('label', {}, 'Amount in dollars (leave empty for the full ' + fmt.money(c.paid_by_patient_cents) + ' you paid)'), amount) : null, el('div', {class:'form-actions'}, send, el('button', {type:'button', class:'btn btn-outline', onclick:() => panel.replaceChildren()}, 'Cancel'))));
    };
    actions.append(req);
  }
  return el('div', {class:'page claim-page'}, backLink(el, '/billing/account?tab=details', 'Billing account details'), banner,
    pageHead(el, c.description, pillOf(el, c), fmt.longDay(c.service_date) + ' · ' + (c.provider_id ? names.get(c.provider_id) : a.health_system.name) + ' · Account #' + c.id.toUpperCase() + (onStatement ? ' · on the statement of ' + fmt.day(onStatement.period_end) : '')),
    visitAccount(ctx, c, names, true), actions.childElementCount ? actions : null, panel, alert,
    requests.length ? el('div', {class:'card'}, el('h3', {}, 'Requests on this charge'), el('ul', {class:'history'}, ...requests.map(q => el('li', {}, (q.kind === 'fee_waiver' ? 'Fee waiver' : 'Refund') + ' · ' + (STATUS[q.status] || plain(q.status)) + (q.decision_note ? ' — ' + plain(q.decision_note) : '') + ' · ' + fmt.dateTime(q.updated_at || q.created_at, tz))))) : null,
    el('h2', {class:'section-title'}, 'Claim history'), el('ol', {class:'history'}, ...c.history.map(h => el('li', {}, el('time', {}, fmt.dateTime(h.at, tz)), ' ', el('strong', {}, actionLabel(h.action)), h.status ? ' (' + (STATUS[h.status] || plain(h.status)) + ')' : '', h.detail ? ' — ' + plain(h.detail) : ''))),
    r.allocations.length ? [el('h2', {class:'section-title'}, 'Payments applied'), el('ul', {class:'history'}, ...r.allocations.map(x => el('li', {}, (x.kind === 'refund' ? 'Refund ' : 'Payment ') + fmt.money(x.amount_cents) + ' · ' + fmt.date(x.at, tz) + (confirmation(x.payment_id) ? ' · confirmation ' + confirmation(x.payment_id) : ''))))] : null,
    r.thread_ids.length ? [el('h2', {class:'section-title'}, 'Messages about this charge'), el('ul', {class:'history'}, ...r.thread_ids.map((t, i) => el('li', {}, el('a', {href:'/messages/' + encodeURIComponent(t)}, subjects[i]))))] : null);
}
// ---- pay ----
async function pay(ctx) {
  const {el, query} = ctx, a = ctx.account, tz = tzOf(ctx);
  const b = await ctx.call(T + 'billing.list', {});
  const open = b.claims.filter(c => c.open_balance_cents > 0), chosen = query.claim ? open.filter(c => c.id === query.claim) : open;
  const max = chosen.reduce((t, c) => t + c.open_balance_cents, 0);
  const alert = el('p', {role:'alert', class:'form-error'}), panel = el('div', {});
  if (!chosen.length) return el('div', {class:'page'}, backLink(el, '/billing', 'Billing Summary'), pageHead(el, 'Make a payment'), el('div', {class:'empty-box'}, 'There is no open balance to pay.'));
  const amount = el('input', {type:'text', inputmode:'decimal', 'data-field':'amount', value:(max / 100).toFixed(2), 'aria-label':'Amount in dollars'});
  const next = el('button', {type:'button', class:'btn btn-green', 'data-action':'continue'}, 'Continue');
  next.onclick = async () => {
    alert.textContent = ''; next.disabled = true;
    try {
      const cents = dollars(amount.value); if (!cents) throw Error('Enter an amount.');
      const pv = await ctx.write(T + 'billing.pay.preview', {amount_cents:cents, claim_ids:chosen.map(c => c.id)});
      const confirm = el('button', {type:'button', class:'btn btn-green', 'data-action':'confirm-payment'}, 'Pay ' + fmt.money(pv.amount_cents));
      confirm.onclick = async () => {alert.textContent = ''; confirm.disabled = true; try {const r = await ctx.write(T + 'billing.pay.confirm', {id:pv.id});
        panel.replaceChildren(el('div', {class:'receipt', 'data-receipt':r.id}, el('h2', {}, 'Thank you, your payment was posted'), el('p', {}, 'Confirmation ' + r.confirmation_number + ' · ' + fmt.money(r.amount_cents) + ' on ' + fmt.dateTime(r.paid_at, tz) + ' to ' + a.patient.card_on_file.brand + ' ending ' + a.patient.card_on_file.last4 + '.'), el('p', {}, 'Your balance is now ' + fmt.money(r.balance_cents) + '.'), el('div', {class:'form-actions'}, btn(el, 'Billing summary', '/billing'), btn(el, 'See your charges', '/billing/account?tab=details', 'btn btn-outline'))));
        document.querySelector('.pay-form').hidden = true;} catch (e) {alert.textContent = e.message; confirm.disabled = false;}};
      panel.replaceChildren(el('div', {class:'book-panel', 'data-panel':'review', 'data-preview':pv.id}, el('h2', {}, 'Review your payment'),
        el('ul', {}, ...pv.allocations.map(x => el('li', {}, fmt.money(x.amount_cents) + ' to ' + (b.claims.find(c => c.id === x.claim_id) || {description:x.claim_id}).description)), el('li', {}, 'Balance ' + fmt.money(pv.balance_before_cents) + ' → ' + fmt.money(pv.balance_after_cents)), el('li', {}, a.patient.card_on_file.brand + ' ending ' + a.patient.card_on_file.last4), el('li', {}, 'Nothing is charged until you confirm; this review expires at ' + fmt.time(pv.expires_at, tz) + '.')),
        pv.approval_required ? notice(el, '', 'Your confirmation is required.', 'This account needs your approval in the portal before a payment posts.') : null,
        el('div', {class:'form-actions'}, ctx.has(T + 'billing.pay.confirm') ? confirm : notice(el, 'warn', 'Confirming payments is withheld for this account and policy.'), el('button', {type:'button', class:'btn btn-outline', onclick:() => {panel.replaceChildren(); next.disabled = false;}}, 'Change amount'))));
    } catch (e) {alert.textContent = e.message; next.disabled = false;}
  };
  return el('div', {class:'page'}, backLink(el, query.claim ? '/billing/claims/' + encodeURIComponent(query.claim) : '/billing', query.claim ? 'Charge' : 'Billing Summary'), pageHead(el, 'Make a payment'),
    el('div', {class:'card pay-form'}, el('h3', {}, chosen.length === 1 ? chosen[0].description : fmt.plural(chosen.length, 'open charge', 'open charges')), el('p', {class:'muted'}, 'Outstanding ' + fmt.money(max) + '. Payments go to the oldest open charge first.'),
      el('div', {class:'form-field'}, el('label', {}, 'Amount (dollars)'), amount), el('div', {class:'form-field'}, el('span', {class:'label'}, 'Payment method'), el('strong', {}, a.patient.card_on_file.brand + ' ending ' + a.patient.card_on_file.last4)),
      el('div', {class:'form-actions'}, ctx.has(T + 'billing.pay.preview') ? next : notice(el, 'warn', 'Payments are not allowed for this account and policy.'))),
    panel, alert);
}
async function statement(ctx, id) {
  const {el} = ctx, a = ctx.account, tz = tzOf(ctx);
  const b = await ctx.call(T + 'billing.list', {}), st = b.statements.find(x => x.id === id);
  if (!st) return el('div', {class:'page error-page'}, el('h1', {}, 'Statement not found'));
  const alert = el('p', {role:'alert', class:'form-error'});
  const dl = el('button', {type:'button', class:'btn btn-primary', 'data-action':'download'}, 'Download PDF');
  dl.onclick = async () => {alert.textContent = ''; try {const r = await ctx.call(T + 'billing.statement', {id}); download(r.file.filename, r.file.mime_type, toBytes(r.file));} catch (e) {alert.textContent = e.message;}};
  const claims = b.claims.filter(c => st.claim_ids.includes(c.id));
  return el('div', {class:'page'}, backLink(el, '/billing/account?tab=documents', 'Documents'), pageHead(el, 'Statement for ' + fmt.money(st.balance_due_cents), dl, fmt.day(st.period_start) + ' to ' + fmt.day(st.period_end) + ' · generated ' + fmt.dateTime(st.generated_at, tz) + ' · ' + st.filename),
    st.past_due_note ? notice(el, 'warn', 'Past-due notice on this statement.', 'Balances more than ' + a.health_system.past_due_after_days + ' days past due may be referred to collections.') : null,
    el('div', {class:'card'}, el('div', {class:'two-col'}, kv(el, 'Balance due', fmt.money(st.balance_due_cents)), kv(el, 'Past due', fmt.money(st.past_due_cents)), kv(el, 'Charges on this statement', String(st.claim_ids.length)), kv(el, 'Payments in this period', String(st.payment_ids.length)))),
    el('h2', {class:'section-title'}, 'Charges on this statement'), ...claims.map(c => el('div', {class:'pay-row', 'data-id':c.id}, el('div', {class:'date-block'}, ...Object.entries(fmt.dayParts(c.service_date)).map(([k, v]) => el('span', {class:'db-' + k}, v))), el('div', {class:'what'}, el('a', {href:'/billing/claims/' + encodeURIComponent(c.id)}, c.description), el('small', {}, 'Billed ' + fmt.money(c.billed_cents) + ' · you owe ' + fmt.money(c.patient_responsibility_cents) + ' · open ' + fmt.money(c.open_balance_cents))), pillOf(el, c))),
    alert);
}
// ---- insurance and profile ----
function insurance(ctx) {
  const {el} = ctx, a = ctx.account, i = a.patient.insurance;
  return el('div', {class:'page'}, pageHead(el, 'Insurance Summary'), el('h2', {class:'section-title'}, 'Insurance on file'),
    el('div', {class:'two-col'},
      el('div', {class:'coverage-card'}, el('div', {class:'cc-top'}, el('h3', {}, i.plan_name + ' / ' + i.payer), kv(el, 'Subscriber legal name', a.patient.name), kv(el, 'Subscriber number', i.member_id), kv(el, 'Group number', i.group_number || '—'), kv(el, 'Coverage effective', fmt.day(i.effective_from)),
        el('div', {class:'card-art', style:false}, el('img', {src:'/insurance-card.png', alt:'', width:'200', height:'120'}), 'Your card on file. Bring it to each visit.')),
        el('div', {class:'cc-foot'}, el('a', {href:'/messages/new?category=billing_office&subject=' + encodeURIComponent('Update my insurance coverage')}, icon(el, 'edit', 22), 'Update coverage'), el('a', {href:'/messages/new?category=billing_office&subject=' + encodeURIComponent('Remove a coverage')}, icon(el, 'trash', 22), 'Remove coverage'))),
      el('div', {class:'dashed'}, el('a', {href:'/messages/new?category=billing_office&subject=' + encodeURIComponent('Add a coverage')}, '+ Add a coverage'))),
    el('div', {class:'center-actions', style:false}, btn(el, 'Back to the home page', '/', 'btn btn-outline')));
}
function profile(ctx) {
  const {el} = ctx, a = ctx.account, p = a.patient;
  const edit = subject => btn(el, 'Edit', '/messages/new?category=clinic&subject=' + encodeURIComponent(subject), 'btn btn-outline');
  return el('div', {class:'page'}, pageHead(el, 'Personal Information'),
    el('section', {class:'profile-section profile-layout'},
      el('div', {class:'profile-avatar'}, el('div', {class:'big', 'aria-hidden':'true'}, fmt.initial(p.name), el('span', {}, '✎')), el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Update my name')}, fmt.first(p.name))),
      el('div', {class:'card'}, el('h3', {}, 'Contact Information'), el('div', {class:'contact-grid'},
        el('div', {class:'fact'}, icon(el, 'pin', 24), el('div', {}, el('small', {}, 'Address'), p.address.line1, el('br', {}), p.address.line2 ? [p.address.line2, el('br', {})] : null, p.address.city + ' ' + p.address.state + ' ' + p.address.postal_code)),
        el('div', {class:'fact'}, icon(el, 'phone', 24), el('div', {}, el('small', {}, 'Contact methods'), 'Email: ' + p.email, el('br', {}), 'Mobile: ' + p.phone + ' (preferred)'))), el('div', {class:'edit-row'}, edit('Update my contact information')))),
    el('section', {class:'profile-section card'}, el('h3', {}, 'Details About Me'), el('p', {}, el('a', {href:'/health-summary'}, 'ⓘ Learn more about these terms')),
      el('div', {class:'detail-grid'}, kv(el, 'Preferred first name', fmt.first(p.name)), kv(el, 'Date of birth', fmt.day(p.date_of_birth)), kv(el, 'Medical record number', p.mrn), kv(el, 'Preferred language', 'English'), kv(el, 'Insurance on file', p.insurance.plan_name), kv(el, 'Payment method', p.card_on_file.brand + ' ending ' + p.card_on_file.last4)), el('div', {class:'edit-row'}, edit('Update my details'))),
    el('section', {class:'profile-section'}, el('h2', {class:'section-title'}, 'Patient Contacts'), el('p', {}, 'If you’re looking for information about health care agents, go to ', el('a', {href:'/letters'}, 'Letters'), '.'),
    el('div', {class:'dashed'}, el('a', {href:'/messages/new?category=clinic&subject=' + encodeURIComponent('Add an emergency contact')}, '+ Add contact'))));
}
export const BILLING = {billing, billingAccount, claim, pay, statement, insurance, profile};
