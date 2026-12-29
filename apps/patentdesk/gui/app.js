import { el } from '/shared/client.js';
import {
  route,
  arm,
  edits,
  business,
  date,
  explain,
  searchDates,
  checkWatch,
  responseFields,
  historyEntry,
} from '/controller.mjs';
import { sheets } from '/sheets.mjs';
const main = document.querySelector('main'),
  status = document.querySelector('#status'),
  dialog = document.querySelector('dialog');
const node = (name, ...children) =>
  el(name, {}, ...children.flat(Infinity).filter((x) => x !== false && x != null));
const tag = (cls, ...children) =>
  el('div', { class: cls }, ...children.flat(Infinity).filter((x) => x !== false && x != null));
const row = (...xs) =>
    tag(
      'row',
      ...xs
        .flat(Infinity)
        .filter((x) => x !== false && x != null)
        .map((x) => (typeof x === 'string' || typeof x === 'number' ? node('span', String(x)) : x)),
    ),
  card = (...xs) => node('article', ...xs),
  grid = (...xs) => tag('grid', ...xs);
const h = (...xs) => node('h2', ...xs),
  p = (...xs) => node('p', ...xs),
  small = (...xs) => node('small', ...xs);
const link = (url, text) => el('a', { href: url }, text),
  patentLink = (id) => link('/patents/' + id, id);
const labels = {
  annual_fee_budget_cap_usd: 'Annual fee budget cap (USD)',
  do_not_renew_patent_ids: 'Do-not-renew patents',
  block_submission_on_unaddressed_prior_art: 'Prior art coverage',
  grace_surcharge: 'Grace period surcharge',
  deadline_within_14_days: 'Deadline within 14 days',
  patent_ids: 'Patent numbers',
  cpc_codes: 'CPC prefixes',
  ipc_codes: 'IPC prefixes',
  assignees: 'Assignees',
  hard_block: 'Hard guardrail',
  soft_warning: 'Warning',
  office_action_issued: 'Office action issued',
  prior_art_cited: 'Prior art cited',
  maintenance_fee_due: 'Maintenance fee due',
  patent_status_changed: 'Patent status changed',
  deadline_extended: 'Deadline extended',
  maintenance_fee_settled: 'Maintenance fee settled',
};
const human = (x) =>
    Object.hasOwn(labels, x)
      ? labels[x]
      : String(x)
          .replaceAll('_', ' ')
          .replace(/^./, (c) => c.toUpperCase()),
  money = (x) =>
    x == null
      ? 'Unlimited'
      : x.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const badge = (x) => tag('badge', x.is_user_owned ? 'Synthetic · owned' : 'Public record');
const field = (label, input) => node('label', label, input);
const input = (value = '', type = 'text') => el('input', { type, value: value ?? '' });
const area = (value) => el('textarea', {}, value || '');
function select(values, value) {
  return el(
    'select',
    {},
    values.map((v) => el('option', { value: v, selected: v === value }, human(v) || 'Any')),
  );
}
const report = (e) => {
  status.textContent = explain(e);
};
// Keep the action locked when a mutation replaces the button under the pointer.
const locks = new Map();
let lastToggle;
const button = (label, fn, primary = false, lock = label) =>
  el(
    'button',
    {
      type: 'button',
      class: primary ? 'primary' : '',
      onclick: async (event) => {
        const target = event.currentTarget;
        // Ignore a second pointer click at the same coordinates after a form redraw.
        if (
          event.detail &&
          lastToggle &&
          Date.now() < lastToggle.until &&
          Math.hypot(event.clientX - lastToggle.x, event.clientY - lastToggle.y) < 6
        )
          return;
        if (target.disabled || (lock && locks.get(lock) > Date.now())) return;
        const toggle = lock?.startsWith('toggle/');
        if (toggle) lastToggle = { x: event.clientX, y: event.clientY, until: Infinity };
        if (lock) locks.set(lock, Infinity);
        target.disabled = true;
        try {
          await fn();
          if (lock) locks.set(lock, Date.now() + (lock === 'save/watch/' ? 1200 : 700));
        } catch (e) {
          if (lock) locks.delete(lock);
          report(e);
        } finally {
          if (toggle) lastToggle.until = Date.now() + 700;
          target.disabled = false;
        }
      },
    },
    label,
  );
const title = (x) => {
  document.title = x + ' · PatentDesk';
  main.append(node('h1', x));
};
const csv = (i) =>
  i.value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
let csrf,
  run,
  dirty,
  leaving = false,
  pending = false;
async function request(url, payload) {
  const res = await fetch(
    url,
    payload
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || '' },
          body: JSON.stringify(payload),
        }
      : {},
  );
  const json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
const call = async (name, args = {}) =>
  business(await request('/api/call', { name: 'patentdesk.' + name, arguments: args }));
function retryable(name, args, expected_version) {
  const payload = { ...args, expected_version, request_id: 'web-' + crypto.randomUUID() };
  return async () => {
    if (pending) throw Error('A request is already in progress.');
    pending = true;
    try {
      return await call(name, payload);
    } finally {
      pending = false;
    }
  };
}
history.scrollRestoration = 'manual';
const entry = history.state?.entry || crypto.randomUUID();
history.replaceState({ ...history.state, entry }, '');
const scrollKey = 'patentdesk/scroll/' + entry;
window.addEventListener('pagehide', () => sessionStorage.setItem(scrollKey, String(window.scrollY)));
function go(url) {
  leaving = true;
  if (url) location.assign(url);
  else location.reload();
}
function write(name, args, version, url) {
  const send = retryable(name, args, version);
  return async () => {
    await send();
    go(url);
  };
}
function confirmDecision(label, details, send) {
  const guard = arm(),
    error = node('p'),
    cancel = button('Cancel', () => dialog.close(), false, null);
  const yes = button(
    'Confirm ' + label,
    async () =>
      guard(async () => {
        yes.disabled = cancel.disabled = true;
        try {
          await send();
          dialog.close();
        } catch (e) {
          yes.disabled = cancel.disabled = false;
          error.textContent = explain(e);
          throw e;
        }
      }),
    true,
  );
  yes.disabled = true;
  dialog.replaceChildren(
    h('Review ' + label),
    p(details),
    small('Simulation only. No US filing or payment will be made.'),
    error,
    row(cancel, yes),
  );
  dialog.showModal();
  setTimeout(() => {
    yes.disabled = false;
  }, 510);
}
window.addEventListener('beforeunload', (e) => {
  if (!leaving && dirty?.current) {
    e.preventDefault();
    e.returnValue = '';
  }
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('a') || !dirty?.current || e.ctrlKey || e.metaKey) return;
  if (!dirty.mayLeave((message) => window.confirm(message))) e.preventDefault();
  else leaving = true;
});
window.addEventListener('pageshow', (e) => {
  leaving = false;
  if (e.persisted && !dirty?.current) location.reload();
});
async function search() {
  title('Patent & prior-art search');
  const params = new URLSearchParams(location.search),
    keys = {
      query: 'Keywords',
      number: 'Patent or application number',
      cpc: 'CPC prefix',
      ipc: 'IPC prefix',
      assignee: 'Assignee',
      status: 'Legal status',
      date_field: 'Date field',
      date_from: 'From',
      date_to: 'Through',
    };
  const controls = Object.entries(keys).map(([key, label]) => {
    const value = params.get(key) || '',
      control =
        key === 'status'
          ? select(['', 'pending', 'under_examination', 'allowed', 'granted', 'expired', 'abandoned'], value)
          : key === 'date_field'
            ? select(['publication_date', 'filing_date', 'grant_date'], value)
            : input(value, key.startsWith('date_') ? 'date' : 'text');
    control.name = key;
    if (key === 'number')
      control.addEventListener('change', () => {
        control.value = control.value.trim();
      });
    return field(label, control);
  });
  const filters = el(
    'form',
    { action: '/search', method: 'get' },
    ...controls,
    row(el('button', { class: 'primary' }, 'Search'), link('/search', 'Clear')),
  );
  filters.addEventListener('submit', (event) => {
    try {
      searchDates(Object.fromEntries(new FormData(filters)));
    } catch (e) {
      event.preventDefault();
      report(e);
    }
  });
  const results = node('section');
  main.classList.add('research');
  filters.className = 'research-filters';
  results.className = 'results';
  main.append(filters, results);
  const args = Object.fromEntries(
    Object.keys(keys)
      .filter((k) => params.get(k))
      .map((k) => [k, params.get(k)]),
  );
  const offset = Number(params.get('offset') || 0);
  searchDates(args);
  const { items, total, version } = await call('patent.search', { ...args, offset, limit: 25 });
  const page = (n) => {
    const q = new URLSearchParams(params);
    q.set('offset', n);
    return '/search?' + q;
  };
  const comparison = tag('comparison');
  const key = ['patentdesk', run, version.epoch, 'compare', entry].join('/');
  const chosen = new Set(JSON.parse(sessionStorage.getItem(key) || '[]'));
  function compare() {
    comparison.replaceChildren();
    if (!chosen.size) return;
    const selected = [...chosen].map((id) => items.find((x) => x.patent_id === id)).filter(Boolean);
    comparison.append(
      wideTable(
        node(
          'table',
          node(
            'thead',
            node(
              'tr',
              ['Patent', 'CPC', 'Assignee', 'Filed', 'Status'].map((label) => node('th', label)),
            ),
          ),
          node(
            'tbody',
            selected.map((v) =>
              node(
                'tr',
                node('td', patentLink(v.patent_id)),
                node('td', v.cpc_codes.slice(0, 2).join(', ')),
                node('td', v.assignee_name || 'Undisclosed'),
                node('td', date(v.filing_date)),
                node('td', human(v.legal_status)),
              ),
            ),
          ),
        ),
        'compare all columns',
      ),
    );
  }
  results.append(h(total + ' results'), comparison);
  compare();
  for (const x of items) {
    const box = input('', 'checkbox');
    box.checked = chosen.has(x.patent_id);
    box.onchange = () => {
      if (box.checked) chosen.add(x.patent_id);
      else chosen.delete(x.patent_id);
      sessionStorage.setItem(key, JSON.stringify([...chosen]));
      compare();
    };
    results.append(
      card(
        x.representative_drawing &&
          link('/patents/' + x.patent_id, drawing(x.representative_drawing, 0, true)),
        row(badge(x), small(x.publication_number || x.patent_id), small(human(x.legal_status))),
        h(link('/patents/' + x.patent_id, x.title)),
        small(
          x.assignee_name || 'Undisclosed',
          ' · Filed ',
          date(x.filing_date),
          ' · ',
          x.cpc_codes.slice(0, 2).join(', '),
        ),
        p(x.abstract),
        row(field('Compare ', box), link('/patents/' + x.patent_id + '/history', 'File history')),
      ),
    );
  }
  results.append(
    row(
      offset > 0 && link(page(offset - 25), 'Previous'),
      offset + 25 < total && link(page(offset + 25), 'Next'),
    ),
  );
}
function drawing(d, index, thumbnail = false, id) {
  if (!thumbnail && Object.hasOwn(sheets, id)) {
    const img = new Image(...sheets[id]);
    img.alt = id + ' · Drawing sheet 1';
    const zoom = tag('zoom', img);
    const figure = node(
      'figure',
      node('figcaption', img.alt),
      zoom,
      button(
        'Toggle original size',
        () => {
          figure.classList.toggle('large');
          zoom.scrollTo(
            (zoom.scrollWidth - zoom.clientWidth) / 2,
            (zoom.scrollHeight - zoom.clientHeight) / 2,
          );
        },
        false,
        null,
      ),
    );
    img.src = '/sheets/' + id + '.png';
    return figure;
  }
  const canvas = node('canvas'),
    [x, y, w, h] = d.crop;
  const number = /^\d+[a-z]?$/i.test(d.figure_number) ? d.figure_number : index + 1;
  const caption =
    d.figure_number === 'Front page'
      ? 'Publication front page — no drawings filed'
      : 'Figure ' + number + (index ? '' : ' — Representative drawing');
  canvas.setAttribute('aria-label', caption);
  const scale = thumbnail ? Math.min(1, 260 / Math.max(w, h)) : 1;
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const figure = thumbnail
    ? tag('thumbnail', canvas)
    : node(
        'figure',
        node('figcaption', caption),
        d.asset_id === 'probe-illustration' && small('Illustrative optical probe · US10031021B2'),
        tag('zoom', canvas),
        button('Toggle original size', () => figure.classList.toggle('large'), false, null),
      );
  const img = new Image();
  img.onload = () => {
    canvas.getContext('2d').drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
  };
  img.onerror = () => canvas.replaceWith(p('Figure unavailable'));
  img.src = '/' + encodeURIComponent(d.asset_id) + '.png';
  return figure;
}
const claims = (cs) =>
  cs.map((c) =>
    p(
      node('strong', c.claim_number + '. '),
      node(
        'span',
        c.status === 'original' ? '' : human(c.status) + ' · ',
        c.text,
        c.depends_on.length ? small('Depends on ' + c.depends_on.join(', ')) : null,
      ),
    ),
  );
const oaLink = (o) =>
  link('/office-actions/' + o.oa_id, o.oa_type + ' · ' + o.oa_id + ' · ' + human(o.status));
function deadline(o) {
  if (!o.past_due) return null;
  const q = o.required_extension;
  return tag(
    'late',
    node('strong', o.past_maximum ? 'Past statutory maximum · late' : 'Past due'),
    p(
      o.past_maximum
        ? 'The six-month statutory limit has passed. No response can be filed.'
        : q
          ? '37 CFR 1.136(a) · ' +
            q.extension_months +
            ' month' +
            (q.extension_months === 1 ? '' : 's') +
            ' total required · estimated additional fee ' +
            money(q.amount_usd) +
            ' · due ' +
            date(q.deadline)
          : 'No further extension available.',
    ),
  );
}
function wideTable(table, hint) {
  const wrap = tag('table-wrap', table);
  wrap.tabIndex = 0;
  return tag('transactions', tag('scroll-hint', 'Swipe or scroll horizontally to ' + hint + ' →'), wrap);
}
function transactions(x, actions) {
  const table = node(
    'table',
    node(
      'thead',
      node(
        'tr',
        ['Date', 'Event', 'Code', 'Document', 'Notes'].map((v) => node('th', v)),
      ),
    ),
    node(
      'tbody',
      x.file_history
        .slice()
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
        .map((t) => {
          const oa = actions.find((a) => a.document_id === t.document_id);
          const { code, document, note } = historyEntry(t);
          const doc = oa
            ? link('/office-actions/' + oa.oa_id, oa.oa_type + ' office action')
            : t.code === 'RESPONSE'
              ? link('/responses/' + t.document_id, document)
              : document;
          return node(
            'tr',
            node('td', date(t.at)),
            node('td', t.label),
            node('td', code),
            node('td', doc),
            node('td', oa ? 'Due ' + date(oa.effective_due_at) : note),
          );
        }),
    ),
  );
  return wideTable(table, 'view Code, Document and Notes');
}
async function detail(id, history = false) {
  const { patent: x } = await call('patent.get', { patent_id: id }),
    actions = (await call('oa.list', { patent_id: id })).items;
  const windows = (await call('fee.list', { patent_id: id })).items;
  const counterpart = x.file_history.find(
    (t) => t.code === 'GRANT' && t.document_id !== id && /^US\d+B[12]$/.test(t.document_id),
  )?.document_id;
  const mailings = x.file_history.filter((t) =>
    /^(?:NON[ -]FINAL ACTION MAILED|FINAL REJECTION MAILED|EX PARTE QUAYLE ACTION MAILED|CTNF|CTFR|NON_FINAL|FINAL|office_action_issued)$/.test(
      t.code,
    ),
  ).length;
  title(history ? 'File history & transactions' : x.title);
  const side = node(
    'aside',
    badge(x),
    h(x.patent_id),
    tag('badge', human(x.legal_status)),
    x.legal_status === 'expired' &&
      x.file_history.some((t) => ['LAPS', 'EXP.'].includes(t.code)) &&
      tag('badge', 'Lapsed for nonpayment'),
    p(x.assignee_name || 'Assignee undisclosed'),
    small('Application ', x.application_number),
    small('Filed ', date(x.filing_date)),
    small('Published ', date(x.publication_date)),
    x.grant_date && small('Granted ', date(x.grant_date)),
    counterpart && small('Grant number ', counterpart),
    p('IPC · ' + (x.ipc_codes.join(', ') || 'Not listed')),
    p('CPC · ' + x.cpc_codes.join(', ')),
    p('Family · ' + (x.family.join(', ') || 'None listed')),
    history
      ? link('/patents/' + id, x.title)
      : link('/patents/' + id + '/history', 'File history & transactions'),
    windows.length
      ? p(link('/fees?patent=' + encodeURIComponent(id), 'Maintenance schedule'))
      : small(
          !x.grant_date
            ? 'Maintenance fees apply only after grant. This application has no issued patent.'
            : 'No maintenance window for this grant is included in the packaged schedule.',
        ),
    h('Office actions'),
    actions.length
      ? actions.map((o) => tag('action', oaLink(o), deadline(o)))
      : small(
          mailings
            ? 'File history lists ' +
                mailings +
                ' USPTO Office Action event' +
                (mailings === 1 ? '' : 's') +
                '. Examiner letter text is not included in the packaged dataset for this record.'
            : 'No Office Actions recorded in this snapshot.',
        ),
  );
  if (history) {
    main.append(grid(side, transactions(x, actions)));
    return;
  }
  main.classList.add('publication');
  const description = card(
    h('Specification'),
    x.specification_passages.map((s) => p(node('strong', s.paragraph_ref + ' · ' + s.section + ' '), s.text)),
  );
  main.append(
    tag(
      'document-columns',
      node(
        'section',
        card(h('Abstract'), p(x.abstract)),
        card(
          h('Images'),
          x.drawings.map((d, i) => drawing(d, i, false, id)),
        ),
        description,
      ),
      node(
        'section',
        side,
        tag(
          'claim-list',
          h('Claims (' + x.claims.length + ')'),
          x.claims.length ? claims(x.claims) : small('Bibliographic sample only'),
        ),
      ),
    ),
  );
}
function grounds(o) {
  return o.rejections.map((r) =>
    card(
      h(r.rejection_id + ' · ' + human(r.statutory_ground)),
      small('Claims ' + (r.examiner_claims || r.affected_claims).join(', ')),
      r.examiner_claims && small('Matching published numbers · ' + (r.affected_claims.join(', ') || 'None')),
      p(r.examiner_text),
      r.cited_references.map((x) =>
        node('blockquote', x.publication_number + ' · ' + x.pinpoint, p(x.excerpt)),
      ),
    ),
  );
}
const responseTitle = (d) => 'Response to ' + d.oa_id + ' (' + d.patent_id + ')';
const responseLink = (d) => link('/responses/' + d.draft_id, responseTitle(d) + ' · ' + human(d.status));
async function action(id) {
  const { oa: o, claims: cs, version } = await call('oa.get', { oa_id: id }),
    drafts = (await call('draft.list', { oa_id: id })).items;
  title(o.oa_type + ' office action · ' + id);
  const side = node(
    'aside',
    badge(o),
    p(patentLink(o.patent_id)),
    small(o.is_user_owned ? 'Mailed ' : 'Recorded mailing ', date(o.mailed_at)),
    p((o.is_user_owned ? 'Due ' : 'Calculated due date ') + date(o.effective_due_at)),
    deadline(o),
    small('Statutory limit ', date(o.max_extended_due_at)),
    h('Responses'),
    drafts.map((d) => p(responseLink(d))),
  );
  if (o.is_user_owned && o.status === 'open' && !o.past_maximum) {
    const draft_id = 'D-' + crypto.randomUUID();
    side.append(
      button(
        'New response',
        write(
          'draft.upsert',
          { draft_id, oa_id: id, patent_id: o.patent_id },
          version,
          '/responses/' + draft_id,
        ),
        true,
      ),
    );
  }
  main.append(
    grid(
      side,
      node(
        'section',
        card(
          h(o.is_user_owned ? 'Examiner summary' : 'Public record'),
          !o.is_user_owned &&
            tag(
              'source-note',
              'These prior-art rejection excerpts come from the 102rejection field of deter3/office-action-triplets-training-9047-applicantscpc. Other rejection grounds or administrative sections of the full USPTO examiner letter may be omitted.',
            ),
          p(o.examiner_summary),
          o.is_user_owned
            ? [h('Examined claims · v' + o.claim_version), claims(cs)]
            : node('details', node('summary', 'Published claims (' + cs.length + ')'), claims(cs)),
        ),
        grounds(o),
      ),
    ),
  );
}
function acknowledgements(parent, policies, values = []) {
  const inputs = policies
    .filter((x) => x.enforcement === 'soft_warning' && x.status === 'active')
    .map((x) => {
      const i = input(values.find((v) => v.policy_id === x.policy_id)?.acknowledgement_reason);
      parent.append(field('Reason to acknowledge ' + human(x.kind) + ' (' + x.policy_id + ')', i));
      return () => ({ policy_id: x.policy_id, acknowledgement_reason: i.value.trim() });
    });
  return () => inputs.map((fn) => fn()).filter((x) => x.acknowledgement_reason);
}
async function response(id) {
  const result = await call('draft.validate', { draft_id: id }),
    { draft: d, version, quote } = result;
  const { oa: o, claims: cs } = await call('oa.get', { oa_id: d.oa_id });
  const policies = (await call('policy.list')).items;
  const { patent } = await call('patent.get', { patent_id: d.patent_id });
  title(responseTitle(d));
  main.append(p(patent.title + ' · ' + human(d.status)), ...[deadline(o)].filter(Boolean));
  const left = node(
    'section',
    card(oaLink(o), p(patentLink(d.patent_id)), badge(o), h('Examined claims'), claims(cs)),
    grounds(o),
  );
  const right = node('section'),
    editor = node('fieldset');
  main.append(grid(left, right));
  const key = ['patentdesk', run, version.epoch, id].join('/');
  dirty = edits(sessionStorage, key, () => report('Tab storage unavailable. Keep this page open.'));
  const saved = dirty.current;
  const model = saved?.model || structuredClone(d);
  const closed = o.status !== 'open' || o.past_maximum;
  const locked = d.status !== 'draft' || closed;
  if (d.status === 'draft' && closed && !o.past_maximum) {
    const actions = (await call('oa.list', { patent_id: d.patent_id })).items;
    const latest = actions.find((a) => a.status === 'open' && a.oa_id !== o.oa_id);
    right.append(
      latest
        ? card(
            'A newer office action replaced this one. ',
            link('/office-actions/' + latest.oa_id, 'Open the latest action'),
          )
        : card(
            'The application is ' +
              human(patent.legal_status).toLowerCase() +
              '. No Office Action response is pending.',
          ),
    );
  }
  const remarks = area(model.remarks),
    months = select(['0', '1', '2', '3'], String(model.extension_months));
  const amendments = node('div'),
    references = node('div');
  const controls = [],
    argumentsByPatent = [];
  function addClaim(value = {}) {
    const number = input(value.claim_number, 'number'),
      kind = select(['', 'traverse', 'amend', 'cancel', 'add'], value.action ?? ''),
      addressed = input(value.addressed_rejection_ids?.join(', ')),
      body = area(value.amended_text),
      parents = input(value.depends_on?.join(', ')),
      support = patent.specification_passages.map((s) => {
        const check = input(s.passage_id, 'checkbox');
        check.checked = !!value.specification_support_refs?.includes(s.passage_id);
        return node('label', check, ' ', s.paragraph_ref + ' · ' + s.section + ' — ' + s.text.slice(0, 135));
      });
    const block = card(
      row(field('Claim number', number), field('Disposition', kind)),
      field('Rejection IDs, comma separated', addressed),
      field('Replacement text', body),
      field('Depends on claim numbers', parents),
      tag('passages', small('Supporting specification passages'), support),
    );
    const item = () => ({
      claim_number: number.value,
      action: kind.value,
      addressed_rejection_ids: csv(addressed),
      amended_text: body.value,
      depends_on: csv(parents),
      specification_support_refs: Array.from(
        block.querySelectorAll('.passages input:checked'),
        (i) => i.value,
      ),
    });
    controls.push(item);
    block.append(
      button('Remove disposition', () => {
        const index = controls.indexOf(item);
        if (index < 0) return;
        controls.splice(index, 1);
        block.remove();
        remember();
      }),
    );
    amendments.append(block);
  }
  editor.append(
    node('legend', human(d.status)),
    field('Remarks', remarks),
    h('Claim dispositions'),
    small('Separate rejection IDs and claim numbers with commas. Select passages for new or amended claims.'),
    amendments,
    button('Add disposition', () => {
      addClaim();
      remember();
    }),
    h('Prior art'),
    references,
    field('Total extension months · 0 retains current deadline', months),
  );
  for (const c of model.claim_amendments) addClaim(c);
  for (const patent of new Set([
    ...o.cited_prior_art_ids,
    ...model.reference_responses.map((x) => x.cited_patent_id),
  ])) {
    const v = model.reference_responses.find((x) => x.cited_patent_id === patent);
    const ids = input(v?.addressed_rejection_ids.join(', ')),
      body = area(v?.distinguishing_argument);
    references.append(
      card(h(patent), field('Addressed rejection IDs', ids), field('Distinguishing argument', body)),
    );
    argumentsByPatent.push(() => ({
      cited_patent_id: patent,
      addressed_rejection_ids: csv(ids),
      distinguishing_argument: body.value,
    }));
  }
  const acks = acknowledgements(editor, policies, model.soft_warning_acknowledgements);
  const flag = small(''),
    validation = card(
      h('Saved response validation'),
      result.valid ? node('strong', 'Coverage complete') : result.diagnostics.map((x) => p(explain(x))),
      quote &&
        p(
          'Due ' +
            date(quote.deadline) +
            ' · Extension ' +
            money(quote.amount_usd) +
            ' · Prior credit ' +
            money(quote.credit_usd),
        ),
      small(result.disclaimer),
    );
  validation.id = 'validation';
  const granted = o.purchases.at(-1)?.extension_months || 0;
  const align = o.required_extension?.extension_months || granted;
  if (quote?.already_granted) validation.append(p('Already granted. No additional extension fee is due.'));
  if (!locked && !o.past_maximum && (granted || align)) {
    editor.append(
      small(granted + ' months already granted. Choose a total from the original shortened deadline.'),
      button('Align extension to ' + align + ' month' + (align === 1 ? '' : 's'), () => {
        months.value = String(align);
        remember();
      }),
    );
  }
  const actions = row();
  let stale = saved && saved.revision !== version.revision;
  function remember() {
    const next = {
      draft_id: id,
      patent_id: d.patent_id,
      oa_id: d.oa_id,
      remarks: remarks.value,
      extension_months: Number(months.value),
      claim_amendments: controls.map((f) => f()),
      reference_responses: argumentsByPatent.map((f) => f()),
      soft_warning_acknowledgements: acks(),
    };
    dirty.remember({ model: next, revision: version.revision, request_id: 'edit-' + crypto.randomUUID() });
    refresh();
  }
  function refresh() {
    flag.textContent = dirty.current
      ? 'Unsaved edits in this tab. Save to validate the current text.'
      : 'Showing the saved response.';
    actions.replaceChildren();
    if (dirty.current) {
      actions.append(
        button('Discard local edits', () => {
          if (window.confirm('Discard unsaved edits?')) {
            dirty.clear();
            go();
          }
        }),
      );
      if (stale && dirty.current.revision !== version.revision)
        flag.textContent += ' The docket changed. Review the source before saving.';
      return;
    }
    if (result.valid && !locked)
      actions.append(
        button(
          'Submit response',
          () =>
            confirmDecision(
              'filing',
              d.patent_id +
                ' · ' +
                d.oa_id +
                ' · ' +
                money(quote.amount_usd) +
                ' · due ' +
                date(quote.deadline),
              write(
                'draft.submit_or_archive',
                {
                  draft_id: id,
                  action: 'submit',
                  confirmed_amount_usd: quote.amount_usd,
                  confirmed_deadline: quote.deadline,
                },
                version,
              ),
            ),
          true,
        ),
      );
    if (d.status !== 'archived')
      actions.append(
        button('Archive', () =>
          confirmDecision(
            'archive',
            responseTitle(d) + ' · no filing or fee',
            write('draft.submit_or_archive', { draft_id: id, action: 'archive' }, version),
          ),
        ),
      );
  }
  editor.disabled = locked;
  editor.addEventListener('input', remember);
  if (!locked)
    editor.append(
      button(
        'Save & validate',
        async () => {
          if (pending) return;
          if (!dirty.current && Date.now() < (history.state?.savedUntil || 0)) return;
          if (!dirty.current) remember();
          const fields = responseFields(dirty.current.model);
          if (
            stale &&
            !window.confirm('Review the changed docket. Replace the saved response with these local edits?')
          )
            return;
          editor.disabled = true;
          pending = true;
          try {
            await dirty.save((x) =>
              call('draft.upsert', { ...fields, request_id: x.request_id, expected_version: version }),
            );
            history.replaceState({ entry, savedUntil: Date.now() + 700 }, '');
            sessionStorage.setItem(scrollKey + '/validate', 'yes');
            go();
          } catch (e) {
            if (e.code === 'VERSION_CONFLICT') {
              const fresh = await call('draft.validate', { draft_id: id });
              if (fresh.version.epoch === version.epoch) {
                Object.assign(version, fresh.version);
                stale = true;
                refresh();
              }
            }
            throw e;
          } finally {
            editor.disabled = false;
            pending = false;
          }
        },
        true,
      ),
    );
  right.append(
    editor,
    flag,
    locked
      ? card(
          h(human(d.status)),
          d.filing && p('Filed ' + date(d.filing.at) + ' · ' + money(d.filing.quote.amount_usd)),
        )
      : validation,
    actions,
  );
  refresh();
}
function filters(name, label, options) {
  const params = new URLSearchParams(location.search);
  const query = input(params.get(name), 'search'),
    state = select(['all', ...options], params.get('status') || 'all');
  query.name = name;
  state.name = 'status';
  main.append(
    el(
      'form',
      { class: 'row filters', method: 'get', action: location.pathname },
      field(label, query),
      field('Status', state),
      el('button', { class: 'primary' }, 'Filter'),
      link(location.pathname, 'Clear'),
    ),
  );
  return { query: query.value.trim().toLowerCase(), state: state.value };
}
function paginate(items, key = 'page') {
  const params = new URLSearchParams(location.search);
  const last = Math.max(1, Math.ceil(items.length / 20));
  const page = Math.min(last, Math.max(1, parseInt(params.get(key), 10) || 1));
  function url(n) {
    const q = new URLSearchParams(params);
    q.set(key, n);
    return location.pathname + '?' + q;
  }
  return {
    items: items.slice((page - 1) * 20, page * 20),
    nav: row(
      small(items.length + ' results · Page ' + page + ' of ' + last),
      page > 1 && link(url(page - 1), 'Previous'),
      page < last && link(url(page + 1), 'Next'),
    ),
  };
}
async function fees() {
  const { items, version, as_of } = await call('fee.list'),
    { budget: b } = await call('budget.summary'),
    policies = (await call('policy.list')).items;
  title('Maintenance fees');
  main.classList.add('schedule');
  const owned = items.filter((f) => f.is_user_owned);
  const actionable = owned.filter((f) => f.quote.open || f.quote.in_grace);
  const tiers = items.find((f) => f.quote.rates.length === 3) || items[0];
  main.append(
    tag(
      'summary-grid',
      card(
        h('Annual budget'),
        tag('money', money(b.remaining_usd) + ' left'),
        p('Cap ' + money(b.cap_usd) + ' · ' + b.year),
        small('Reserved ' + money(b.reserved_usd) + ' · Paid ' + money(b.paid_usd)),
      ),
      card(
        h('Entity rate tiers'),
        tiers
          ? [
              small(human(tiers.window_stage) + ' base fees'),
              tiers.quote.rates.map((r) =>
                row(human(r.entity_size), node('strong', money(r.base_amount_usd))),
              ),
            ]
          : small('No fee windows'),
      ),
      card(
        h('Owned grant windows'),
        tag('money', actionable.length + ' open'),
        p(owned.length + ' owned · ' + (items.length - owned.length) + ' public'),
        small('As of ' + date(as_of)),
      ),
    ),
  );
  const { query, state } = filters('patent', 'Patent number', [
    'open',
    'in_grace',
    'upcoming',
    'paid',
    'past_due',
    'lapsed',
    'waived',
    'cancelled',
  ]);
  const compact = (v) => v.toLowerCase().replace(/[\s,\-/]/g, '');
  const page = paginate(
    items
      .filter(
        (f) => compact(f.patent_id).includes(compact(query)) && (state === 'all' || state === f.quote.status),
      )
      .sort((a, b) => Number(b.is_user_owned) - Number(a.is_user_owned)),
  );
  main.append(page.nav);
  if (!page.items.length) {
    main.append(
      p(
        'No packaged maintenance windows match these filters. Only issued utility patents with a recorded fee window appear here.',
      ),
    );
    return;
  }
  const body = node('tbody');
  main.append(
    wideTable(
      node(
        'table',
        node(
          'thead',
          node(
            'tr',
            ['Patent', 'Stage', 'Due date', 'Amount / rates', 'Status', 'Action'].map((v) => node('th', v)),
          ),
        ),
        body,
      ),
      'view Status and Actions (Authorize or Decline)',
    ),
  );
  for (const f of page.items) {
    const q = f.quote,
      box = node('td');
    const amount = q.paid
      ? 'Paid ' +
        date(q.payment_date) +
        ' · ' +
        (q.paid_amount_usd == null
          ? 'Unknown'
          : money(q.paid_amount_usd) + (q.amount_estimated ? ' est.' : ''))
      : q.expired
        ? 'Grace surcharge was ' + money(q.surcharge_amount_usd)
        : q.lapsed || q.status === 'cancelled' || q.status === 'waived'
          ? 'No payment due'
          : q.rates.map((r) => money(r.amount_usd)).join(' / ');
    const details = node(
      'details',
      node('summary', amount),
      small(
        'Opens ' +
          date(f.window_open_at) +
          ' · Regular due ' +
          date(f.regular_due_at) +
          ' · Grace ends ' +
          date(f.grace_due_at),
      ),
      q.rates.map((r) =>
        small(
          human(r.entity_size) +
            ' · ' +
            r.base.fee_code +
            ' base ' +
            money(r.base_amount_usd) +
            ' + ' +
            r.surcharge.fee_code +
            ' surcharge ' +
            money(r.surcharge_amount_usd) +
            ' · ' +
            r.rate_version,
        ),
      ),
      f.history.map((x) => small(date(x.at) + ' · ' + x.label + ' ' + (x.receipt_number || x.reason || ''))),
    );
    body.append(
      node(
        'tr',
        node('td', patentLink(f.patent_id), f.is_user_owned && small('Owned')),
        node('td', human(f.window_stage)),
        node('td', q.expired && 'Grace period ended ', date(q.deadline)),
        node('td', details),
        node(
          'td',
          tag('badge', q.expired ? 'Expired' : human(f.status === 'authorized' ? f.status : q.status)),
          q.expired && small('Patent expired for nonpayment.'),
          q.withdrawn && small('Authorization withdrawn. Payment is still due by ' + date(q.deadline) + '.'),
        ),
        box,
      ),
    );
    if (
      f.is_user_owned &&
      (f.status === 'authorized' || ((f.status === 'scheduled' || q.withdrawn) && (q.open || q.in_grace)))
    ) {
      const key = ['patentdesk', run, version.epoch, 'reasons', f.fee_id].join('/');
      const ack = acknowledgements(
        box,
        policies.filter((x) => f.status !== 'authorized' && q.warnings.includes(x.policy_id)),
        JSON.parse(sessionStorage.getItem(key) || '[]'),
      );
      box.addEventListener('input', () => sessionStorage.setItem(key, JSON.stringify(ack())));
      box.append(
        row(
          (f.status === 'authorized' ? ['withdraw'] : ['authorize', 'decline']).map((action) =>
            button(
              human(action),
              () => {
                const amount = action === 'authorize' ? q.amount_usd : 0;
                const send = retryable(
                  'fee.decide',
                  {
                    fee_id: f.fee_id,
                    action,
                    confirmed_amount_usd: amount,
                    confirmed_deadline: q.deadline,
                    soft_warning_acknowledgements: ack(),
                  },
                  version,
                );
                confirmDecision(
                  action,
                  f.patent_id +
                    ' · ' +
                    human(f.window_stage) +
                    ' · ' +
                    money(amount) +
                    ' · deadline ' +
                    date(q.deadline) +
                    (action === 'withdraw' && !q.expired
                      ? '. Withdrawing releases the reservation. Payment remains due by ' +
                        date(q.deadline) +
                        '.'
                      : ''),
                  async () => {
                    await send();
                    sessionStorage.removeItem(key);
                    go();
                  },
                );
              },
              action === 'authorize',
            ),
          ),
        ),
      );
    }
    if (!box.childElementCount) box.append(small(f.is_user_owned ? '—' : 'Read only'));
  }
  if (page.items.length) main.append(page.nav.cloneNode(true));
}
const triggers = [
  'office_action_issued',
  'prior_art_cited',
  'maintenance_fee_due',
  'patent_status_changed',
  'deadline_extended',
  'maintenance_fee_settled',
];
async function watchlist() {
  const watches = await call('watch.list'),
    policies = await call('policy.list');
  const scroll = window.scrollY;
  main.replaceChildren();
  title('Watchlist & guardrails');
  const left = node('section', h('Saved watches')),
    right = node('section', h('Budget & filing rules'));
  main.append(grid(left, right));
  main.lastChild.classList.add('watches');
  dirty = edits(sessionStorage, ['patentdesk', run, watches.version.epoch, 'forms'].join('/'), () =>
    report('Tab storage unavailable. Keep this page open.'),
  );
  function remember(key, value) {
    const forms = { ...dirty.current };
    if (value) forms[key] = value;
    else delete forms[key];
    if (Object.keys(forms).length) dirty.remember(forms);
    else dirty.clear();
  }
  function bind(box, key, inputs) {
    const values = dirty.current?.[key];
    inputs.forEach((input, i) => {
      if (values?.[i] !== undefined) input[input.type === 'checkbox' ? 'checked' : 'value'] = values[i];
      input.addEventListener('input', () =>
        remember(
          key,
          inputs.map((x) => (x.type === 'checkbox' ? x.checked : x.value)),
        ),
      );
    });
    return box;
  }
  // Keep the same ID, request and observed revision until a write is known to
  // have failed or succeeded. A missing transport reply is not a refusal.
  function writer(tool, version, key) {
    let last, send;
    return async (args, clear = true) => {
      if (pending) return;
      const fingerprint = JSON.stringify(args);
      if (fingerprint !== last) {
        send = retryable(tool, args, version);
        last = fingerprint;
      }
      const before = dirty.current?.[key];
      try {
        await send();
      } catch (e) {
        if (e.code) {
          last = null;
          await watchlist();
          if (dialog.open) dialog.close();
          throw e;
        }
        const { items, version: current } = await call(tool.replace('upsert', 'list'));
        if (
          current.epoch !== version.epoch ||
          !items.some((x) =>
            Object.entries(args).every(([k, value]) =>
              k === 'title' ? (x.title || '') === value : JSON.stringify(x[k]) === JSON.stringify(value),
            ),
          )
        )
          throw e;
      }
      if (clear && dirty.current?.[key] === before) remember(key, null);
      await watchlist();
      status.textContent = args.status
        ? human(args.status) + ' · Changes saved.'
        : tool === 'watch.upsert'
          ? 'Watch saved.'
          : 'Rule saved.';
    };
  }
  function lifecycle(x, key, save) {
    const id = x[key],
      active = x.status === 'active',
      type = x.watch_id ? 'watch' : 'warning';
    return row(
      button(
        active ? 'Pause' : 'Resume',
        () => save({ [key]: id, status: active ? 'paused' : 'active' }, false),
        false,
        'toggle/' + key + '/' + id,
      ),
      button(
        'Delete',
        () =>
          confirmDecision(
            'delete',
            'Permanently delete this ' +
              type +
              ' (' +
              (x.watch_id || human(x.kind)) +
              ')? This cannot be undone.',
            () => save({ [key]: id, status: 'deleted' }),
          ),
        false,
        'delete/' + key + '/' + id,
      ),
    );
  }
  for (const x of [...watches.items, {}]) {
    if (x.status === 'deleted') continue;
    const fields = ['patent_ids', 'cpc_codes', 'ipc_codes', 'assignees'],
      values = fields.map((k) => input(x[k]?.join(', '))),
      mail = input('', 'checkbox'),
      key = 'watch/' + (x.watch_id || ''),
      watch_id = x.watch_id || 'W-' + crypto.randomUUID(),
      save = writer('watch.upsert', watches.version, key);
    mail.checked = !!x.mail;
    const checks = triggers.map((t) => {
      const c = input('', 'checkbox');
      c.checked = !!x.triggers?.includes('patentdesk.' + t);
      return c;
    });
    const name =
      x.title ||
      (x.watch_id?.startsWith('W-')
        ? 'Watch · ' + [...x.patent_ids, ...x.cpc_codes, ...x.ipc_codes, ...x.assignees].join(', ')
        : x.watch_id || 'New watch');
    const watchTitle = input(x.title || '');
    watchTitle.placeholder = name;
    const box = card(
      h(name),
      field('Watch title', watchTitle),
      small(x.status ? human(x.status) : 'Choose targets and triggers'),
      fields.map((k, i) => field(human(k), values[i])),
      checks.map((c, i) => field(human(triggers[i]) + ' ', c)),
      field('Queue Mail notices ', mail),
      button(
        'Save watch',
        () => {
          const args = {
            watch_id,
            title: watchTitle.value.trim(),
            ...Object.fromEntries(fields.map((k, i) => [k, csv(values[i])])),
            mail: mail.checked,
            triggers: triggers.filter((_, i) => checks[i].checked).map((t) => 'patentdesk.' + t),
          };
          checkWatch(args);
          if (!x.title && !args.title) delete args.title;
          return save(args);
        },
        true,
        'save/' + key,
      ),
      x.watch_id && lifecycle(x, 'watch_id', save),
    );
    left.append(bind(box, key, [...values, ...checks, mail, watchTitle]));
  }
  for (const x of [...policies.items, {}]) {
    if (x.status === 'deleted') continue;
    const hard = x.enforcement === 'hard_block',
      locked = x.kind === 'block_submission_on_unaddressed_prior_art',
      key = 'policy/' + (x.policy_id || ''),
      policy_id = x.policy_id || 'P-' + crypto.randomUUID(),
      save = writer('policy.upsert', policies.version, key);
    const kind = select(['grace_surcharge', 'deadline_within_14_days'], x.kind);
    const value = input(Array.isArray(x.value) ? x.value.join(', ') : x.value);
    if (x.kind === 'annual_fee_budget_cap_usd') value.inputMode = 'numeric';
    function submit() {
      const args = {
        policy_id,
        enforcement: x.enforcement || 'soft_warning',
        kind: hard ? x.kind : kind.value,
        value: true,
      };
      if (!hard) return save(args);
      if (Array.isArray(x.value)) args.value = csv(value);
      else {
        if (!/^\d+$/.test(value.value.trim()) || !Number.isSafeInteger(Number(value.value)))
          throw Error('INVALID_BUDGET_CAP');
        args.value = Number(value.value);
      }
      const target = Array.isArray(args.value) ? args.value.join(', ') : money(args.value);
      confirmDecision(
        'rule change',
        human(x.kind) + ' → ' + target + '. Hard guardrails cannot be relaxed later through MCP or the GUI.',
        () => save(args),
      );
    }
    const box = card(
      h(x.kind ? human(x.kind) : 'New warning'),
      small(human(x.enforcement || 'soft_warning') + ' · ' + human(x.status || 'active')),
      hard
        ? locked
          ? p('Every rejection and reference must be addressed.')
          : field(human(x.kind), value)
        : field('Warn about', kind),
      !locked && button('Save rule', submit, true, 'save/' + key),
      !hard && x.policy_id && lifecycle(x, 'policy_id', save),
    );
    right.append(bind(box, key, [hard ? value : kind]));
  }
  window.scrollTo(0, scroll);
}
async function alerts() {
  const { items, version } = await call('alert.list'),
    notices = (await call('outbound.list')).items;
  const actions = (await call('oa.list')).items,
    ds = (await call('draft.list')).items;
  title('Docket alerts & deadlines');
  const { query, state } = filters('query', 'Patent, action or alert', [
    'open',
    'past_due',
    'unread',
    'responded',
    'archived',
    'superseded',
    'abandoned',
    'acknowledged',
    'dismissed',
    'escalated',
  ]);
  const matches = (x) =>
    [x.patent_id, x.oa_id, x.oa_type, x.title, x.body, x.examiner_summary]
      .join(' ')
      .toLowerCase()
      .includes(query) &&
    (state === 'all' || state === x.status || (state === 'past_due' && x.past_due));
  const rank = (o) => (o.is_user_owned ? 0 : 2) + (o.status === 'open' ? 0 : 1);
  const docket = paginate(
    actions
      .filter(matches)
      .sort(
        (a, b) =>
          rank(a) - rank(b) || (a.effective_due_at || '9999').localeCompare(b.effective_due_at || '9999'),
      ),
    'actions',
  );
  const alerts = paginate(
    items
      .filter(matches)
      .sort(
        (a, b) => Number(b.is_user_owned) - Number(a.is_user_owned) || Date.parse(b.at) - Date.parse(a.at),
      ),
  );
  const responses = paginate(
    ds.filter((d) => responseTitle(d).toLowerCase().includes(query)),
    'responses',
  );
  main.append(
    grid(
      node(
        'aside',
        h('Office actions'),
        docket.nav,
        docket.items.map((o) =>
          tag(
            'docket',
            badge(o),
            p(oaLink(o)),
            patentLink(o.patent_id),
            small('Due ', date(o.effective_due_at)),
            deadline(o),
          ),
        ),
      ),
      node(
        'section',
        h('Responses'),
        responses.nav,
        responses.items.map((d) => p(responseLink(d))),
        h('Alerts'),
        alerts.nav,
        alerts.items.map((a) => {
          const n = notices.find((x) => x.alert_id === a.alert_id);
          return card(
            row(badge(a), patentLink(a.patent_id), small(date(a.at)), tag('badge', a.status)),
            h(a.title),
            p(a.body),
            small(
              n
                ? 'Mail · ' + n.delivery_status + ' ' + (n.receiver_event_id || n.code || '')
                : 'Local alert only',
            ),
            a.status === 'unread' &&
              row(
                ['acknowledged', 'dismissed', 'escalated'].map((status) =>
                  button(
                    { acknowledged: 'Acknowledge', dismissed: 'Dismiss', escalated: 'Escalate' }[status],
                    write('alert.triage', { alert_id: a.alert_id, status }, version),
                  ),
                ),
              ),
          );
        }),
      ),
    ),
  );
}
async function start() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  csrf = (await request('/session', token ? { token } : undefined)).csrf;
  if (token) history.replaceState({ entry }, '', location.pathname + location.search);
  run = (await request('/api/tools')).run;
  const [page, id] = route(location.pathname);
  status.textContent = '';
  await {
    search,
    patents: detail,
    history: (id) => detail(id, true),
    'office-actions': action,
    responses: response,
    fees,
    watchlist,
    alerts,
  }[page](id);
  window.scrollTo(0, Number(sessionStorage.getItem(scrollKey) || 0));
  if (sessionStorage.getItem(scrollKey + '/validate')) {
    sessionStorage.removeItem(scrollKey + '/validate');
    requestAnimationFrame(() =>
      document.getElementById('validation')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    );
  }
}
start().catch(report);
