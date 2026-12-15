import { el, download } from '/shared/client.js';
const $ = (s) => document.querySelector(s),
  main = $('main');
let csrf,
  version,
  busy = false,
  serial = 0;
const tag = (t, ...xs) => el(t, {}, ...xs);
const div = (cls, ...xs) => el('div', { class: cls }, ...xs);
const link = (name, path) => el('a', { href: '#/' + path }, name);
const button = (name, action, attrs = {}) =>
  el('button', { type: 'button', onclick: () => run(action), ...attrs }, name);
const badge = (name) => el('img', { src: '/badges/' + name + '.svg', alt: '', width: 62, height: 62 });
const input = (name, placeholder, value = '', type = 'text', props = {}) =>
  el('input', { name, placeholder, 'aria-label': placeholder, value, type, ...props });
const select = (name, items, selected) =>
  el(
    'select',
    { name, 'aria-label': name },
    items.map(([value, label]) => el('option', { value, selected: value === selected }, label)),
  );
const form = (name, fn, ...children) =>
  el(
    'form',
    {
      'aria-label': name,
      onsubmit: (e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        run(() => fn(values));
      },
    },
    ...children,
  );
const submit = (name) => el('button', { type: 'submit' }, name);
const date = (s) =>
  new Date(s).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
const path = (f) => 'filing/' + f.accession_number;
const routes = () => [
  link('Company Search', ''),
  link('Latest Filings', 'latest'),
  link('Workspace', 'workspace'),
];
const flag = (x) => (x.recused ? ' · Restricted' : x.conflict_flagged ? ' · Conflict flagged' : '');
function show(id, text = '') {
  const n = $(id);
  n.textContent = text;
  n.hidden = !text;
}
function fail(e) {
  show('#error', e.message);
  $('#error').scrollIntoView({ block: 'center' });
}
async function run(action) {
  if (busy) return;
  busy = true;
  show('#error');
  show('#status');
  try {
    await action();
  } catch (e) {
    fail(e);
  } finally {
    busy = false;
  }
}
async function api(op, args = {}, write = false) {
  const payload = write ? { ...args, request_id: crypto.randomUUID(), expected_version: version } : args;
  const r = await fetch('/api/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf },
    body: JSON.stringify({ name: 'edgardesk.' + op, arguments: payload }),
  });
  const x = await r.json();
  if (!['ok', 'committed'].includes(x.status)) throw Error(x.error || x.status + ' · ' + x.message);
  return x;
}
async function write(op, args, feedback) {
  const x = await api(op, args, true);
  if (x.brief) sessionStorage.brief = x.brief.brief_id;
  await render();
  show('#status', feedback + ' · saved at revision ' + x.version.revision);
  return x;
}
function heading(title, icon = 'ED') {
  $('#head').replaceChildren(el('header', {}, badge(icon), tag('strong', title), tag('nav', routes())));
}
function table(head, rows) {
  return div(
    'scroll',
    tag(
      'table',
      tag(
        'thead',
        tag(
          'tr',
          head.map((k) => tag('th', k)),
        ),
      ),
      tag(
        'tbody',
        rows.map((row) =>
          tag(
            'tr',
            row.map((x) => tag('td', x)),
          ),
        ),
      ),
    ),
  );
}
const search = () =>
  form(
    'Company search',
    (a) => {
      location.hash = '#/?q=' + encodeURIComponent(a.query.trim());
    },
    input(
      'query',
      'Name, ticker symbol, or CIK',
      new URLSearchParams(location.hash.split('?')[1]).get('q') || '',
      'search',
    ),
    submit('SUBMIT'),
  );
const families = [
  ['8-K', '8-K (current reports)'],
  ['10-K', '10-K (annual reports)'],
  ['10-Q', '10-Q (quarterly reports)'],
  ['DEF 14A', 'Proxy and information statements'],
  ['4', 'Ownership disclosures'],
  ['144', 'Proposed sales'],
];
async function home(q) {
  const { entities, version: v } = await api('entities.search', q ? { query: q } : {});
  $('#head').replaceChildren(
    div('ribbon', 'Public filing archive · Independent research workspace'),
    div(
      'mast',
      badge('ED'),
      tag('strong', 'EdgarDesk', tag('small', 'Corporate Disclosures')),
      tag('nav', routes()),
    ),
    div(
      'tabs',
      families.map(([k, label]) => link(label, 'latest?form_family=' + encodeURIComponent(k))),
    ),
  );
  const side = el(
    'aside',
    {},
    tag('strong', 'SEARCH FILINGS'),
    link('Company Search', ''),
    link('Latest Filings Search', 'latest'),
    link('CIK Lookup', '?q='),
    link('Disclosure Watches', 'workspace#watches'),
    link('Research Briefs', 'workspace'),
    families.map(([k, label]) => link(label, 'latest?form_family=' + encodeURIComponent(k))),
  );
  const resources = [
    ['Latest Filings', 'Filter by form, filing date, issuer or material event item.', 'latest'],
    [
      'Annual Reports',
      'Inspect revenue, net income and balance sheet facts.',
      'latest?form_family=10-K',
    ],
    ['Proxy Statements', 'Find meeting details and voting cutoffs.', 'latest?form_family=DEF%2014A'],
    ['Ownership', 'Check director transactions and schedules.', 'latest?form_family=4'],
    ['Disclosure Watches', 'Review material events and account exclusions.', 'workspace#watches'],
    ['Research Briefs', 'Verify citations against later amendments.', 'workspace'],
  ];
  const body = div(
    'body',
    div('hero', tag('small', 'Home  ›  Search Filings'), tag('h1', 'Search Filings'), badge('ED')),
    div(
      'inner',
      tag(
        'p',
        'Search public company filings and structured financial facts from the EDGAR archive. Fictional issuers and benchmark disclosures are labeled separately.',
      ),
      tag('h2', 'Company Search'),
      div('box', tag('b', 'Search By'), search(), link('more search options', 'latest')),
      tag(
        'p',
        'Find periodic reports, current disclosures and ownership filings by company name, ticker symbol, industry code or CIK.',
      ),
    ),
  );
  const inner = body.lastChild;
  if (q !== null)
    inner.append(
      tag('h2', entities.length + ' companies found'),
      ...entities.map((e) =>
        div(
          'result',
          link(e.name + ' (' + e.ticker + ')', 'entity/' + e.cik),
          e.cik + ' · SIC ' + e.sic + ' · ' + e.provenance + flag(e),
        ),
      ),
    );
  else
    inner.append(
      tag('h2', 'EDGAR Search Tools'),
      tag('p', 'Browse by filing type or work with your saved evidence.'),
      div(
        'cards',
        resources.map(([k, desc, p]) => div('card', link(k, p), tag('p', desc), link('→', p))),
      ),
    );
  return [v, div('home', side, body)];
}
function filingLinks(rows) {
  return tag(
    'ul',
    rows.map((f) =>
      tag(
        'li',
        link(f.filing_date + ' – ' + f.form_type + ' · ' + f.headline, path(f)),
        tag('small', f.items.join(' · ')),
      ),
    ),
  );
}
async function entity(cik) {
  const { entity: e, version: v } = await api('entity.get', { cik });
  const { filings: rows } = await api('filings.search', { cik });
  heading('EdgarDesk | Company Search Results', e.provenance === 'synthetic' ? e.ticker : 'ED');
  const box = div(
    'page',
    link('Home', ''),
    ' » Company Search',
    tag('h1', e.name, tag('small', '  ' + e.tickers.join(', ') + ' · ' + e.provenance + flag(e))),
    tag(
      'details',
      tag('summary', 'Company Information'),
      tag('p', 'CIK ' + e.cik + ' · SIC ' + e.sic + ' · Fiscal year end ' + e.fiscal_year_end),
      tag('p', 'Former names · ' + (e.former_names.join(', ') || 'None reported')),
      tag('p', e.governance),
    ),
    div(
      'two',
      div(
        'panel',
        tag('h2', 'Latest Filings (excluding insider transactions)'),
        filingLinks(rows.filter((f) => !f.form_type.startsWith('4')).slice(0, 5)),
        link('View filings', 'latest?cik=' + cik),
      ),
      div(
        'selected',
        tag('h2', 'Selected Filings'),
        families.map(([k, label]) =>
          tag(
            'details',
            tag('summary', label),
            rows.some((f) => f.form_type.startsWith(k))
              ? filingLinks(rows.filter((f) => f.form_type.startsWith(k)))
              : tag('p', 'No records in this selection.'),
          ),
        ),
      ),
    ),
    tag('h2', 'Investor Resources'),
    div(
      'two',
      div(
        'box',
        link('Watch this issuer', 'workspace?cik=' + cik),
        tag('p', 'Create alerts for changes that matter to your research.'),
      ),
      div(
        'box',
        link('Research briefs', 'workspace'),
        tag('p', 'Review source versions and check for corrected disclosures.'),
      ),
    ),
  );
  return [v, box];
}
async function latest(q) {
  const args = Object.fromEntries(
    ['cik', 'form_family', 'from', 'to', 'amendment_status']
      .filter((k) => q.get(k))
      .map((k) => [k, q.get(k)]),
  );
  if (q.get('item')) args.item_codes = [q.get('item')];
  if (q.get('form')) args.form_types = [q.get('form')];
  if (q.has('exclude')) args.exclude_recused = true;
  const { filings: rows, version: v } = await api('filings.search', args);
  const page = Number(q.get('page') || 0);
  const controls = form(
    'Filter filings',
    (o) => {
      location.hash = '#/latest?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v));
    },
    input('cik', 'CIK', q.get('cik') || ''),
    select('form_family', [['', 'All families'], ...families], q.get('form_family')),
    input('form', 'Exact form', q.get('form') || ''),
    input('item', 'Item code', q.get('item') || ''),
    input('from', 'From', q.get('from') || '', 'date'),
    input('to', 'Through', q.get('to') || '', 'date'),
    select(
      'amendment_status',
      [
        ['', 'Any version'],
        ['current', 'Current'],
        ['superseded', 'Superseded'],
      ],
      q.get('amendment_status'),
    ),
    tag(
      'label',
      input('exclude', 'Exclude recused', 'yes', 'checkbox', { checked: q.has('exclude') }),
      ' Hide restricted',
    ),
    submit('Retrieve Filings'),
    link('Clear', 'latest'),
  );
  const windowRows = rows.slice(page * 40, page * 40 + 40);
  const listing = windowRows.map((f) => [
    f.form_type,
    link('Index', path(f)),
    div(
      'description',
      link(f.ticker + ' · ' + f.headline, path(f)),
      tag('small', f.provenance + ' · ' + f.amendment_status + flag(f)),
    ),
    date(f.accepted_at),
    f.filing_date,
    f.items.join(', '),
  ]);
  const go = (n) => {
    q.set('page', String(n));
    location.hash = '#/latest?' + q;
  };
  return [
    v,
    div(
      'latest',
      tag('h1', 'Latest Filings Received and Processed'),
      tag(
        'p',
        'The archive is ordered by acceptance time in New York. Date filters use the official filing date.',
      ),
      div(
        'two',
        div(
          'guide',
          tag('b', 'Key to Descriptions'),
          families.map(([k, t]) => tag('p', tag('b', k + '   '), t)),
        ),
        controls,
      ),
      div(
        'line',
        tag('b', rows.length + ' filings · Page ' + (page + 1)),
        page > 0 ? button('Previous', () => go(page - 1)) : null,
        rows.length > (page + 1) * 40 ? button('Next', () => go(page + 1)) : null,
      ),
      table(['Form', 'Formats', 'Description', 'Accepted', 'Filing Date', 'Items'], listing),
      div(
        'mobile-feed',
        windowRows.map((f) =>
          div(
            'feedrow',
            tag('b', f.form_type),
            div(
              'summaryline',
              link(f.headline, path(f)),
              tag('small', f.filing_date + ' · ' + f.provenance + flag(f)),
              tag('small', date(f.accepted_at) + ' ET'),
              tag('small', f.items.join(' · ') || f.amendment_status),
            ),
          ),
        ),
      ),
    ),
  ];
}
function pinning(briefs) {
  const drafts = briefs.filter((b) => b.status === 'draft');
  return drafts.length
    ? tag(
        'label',
        'Pin to ',
        select(
          'brief_id',
          drafts.map((b) => [b.brief_id, b.title]),
          sessionStorage.brief,
        ),
      )
    : link('Create a draft in Workspace', 'workspace');
}
async function filing(accession_number, viewer) {
  const { filing: f, version: v } = await api('filing.get', { accession_number });
  const { briefs } = await api('briefs.list');
  const { entity: e } = await api('entity.get', { cik: f.cik });
  const p = div(
    viewer ? 'viewer' : 'index',
    link('Company Search', ''),
    ' » ',
    link(e.name, 'entity/' + f.cik),
    ' » Current Page',
    tag('h1', viewer ? 'Form ' + f.form_type : 'Filing Detail'),
  );
  const facts = f.sections.some((s) => s.concept);
  if (viewer) {
    heading('Inline facts · ' + f.primary_document);
    p.append(
      tag('h2', e.name),
      tag('p', 'For the period ended ' + f.report_period),
      link('Filing index', path(f)),
      input('fact', 'Search Facts', '', 'search', {
        oninput: (ev) => {
          for (const a of document.querySelectorAll('article'))
            a.hidden = !a.textContent.toLowerCase().includes(ev.target.value.toLowerCase());
        },
      }),
    );
  } else {
    p.append(
      tag('h2', f.form_type + ' · ' + f.headline, tag('small', '    Accession No. ' + accession_number)),
      div(
        'summary',
        div('', tag('b', 'Filing Date'), f.filing_date, tag('b', 'Accepted'), date(f.accepted_at)),
        div(
          '',
          tag('b', 'Period of Report'),
          f.report_period || '—',
          tag('b', 'Source'),
          f.provenance + flag(f),
        ),
        div(
          '',
          tag('b', 'Items'),
          f.items.join(', ') || '—',
          tag('b', 'Amendment status'),
          f.amendment_status,
        ),
      ),
      facts ? link('Interactive Data', path(f) + '/facts') : '',
    );
  }
  if (f.superseded_by_accession)
    p.append(
      div(
        'warning',
        link('Open amendment ' + f.superseded_by_accession, 'filing/' + f.superseded_by_accession),
      ),
    );
  if (f.amends_accession) {
    const { comparison } = await api('filing.compare_amendment', {
      base_accession: f.amends_accession,
      amended_accession: accession_number,
    });
    p.append(
      tag('h2', 'Amendment comparison'),
      tag(
        'p',
        comparison.lineage.map((x) =>
          link(x.accession_number + ' · ' + date(x.accepted_at) + '  ', path(x)),
        ),
      ),
      table(
        ['Section', 'Previous evidence', 'Replacement', 'Change'],
        comparison.sections.map((s) => [
          s.section_id,
          s.before?.text || 'Unavailable',
          s.status === 'unchanged' ? 'Retain original' : s.after.text || 'No replacement supplied',
          div(
            s.after.missing ? 'warning' : '',
            s.status,
            s.delta !== null && s.delta !== 0 ? ' · ' + s.delta.toLocaleString('en-US') : null,
          ),
        ]),
      ),
    );
  }
  if (!viewer && f.exhibits.length) {
    for (const group of [false, true]) {
      const docs = f.exhibits.filter((x) => /^(EX-101|XML)/.test(x.exhibit_id) === group);
      if (!docs.length) continue;
      p.append(
        tag('h3', group ? 'Data Files' : 'Document Format Files'),
        table(
          ['Seq', 'Description', 'Document', 'Type', 'Availability'],
          docs.map((x) => {
            const [type, name] = x.exhibit_id.split(' · ');
            return [
              f.exhibits.indexOf(x) + 1,
              e.name,
              button(
                name || x.exhibit_id,
                async () => {
                  const { exhibit: a } = await api('filing.exhibit_get', {
                    accession_number,
                    exhibit_id: x.exhibit_id,
                  });
                  if (a.source_url) return show('#status', 'Link only · ' + a.source_url);
                  download(
                    a.filename,
                    a.mime_type,
                    Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0)),
                  );
                  show('#status', 'Verified SHA-256 · ' + a.sha256);
                },
                { class: 'text' },
              ),
              type,
              x.asset_id ? 'Download' : 'Link only',
            ];
          }),
        ),
      );
    }
  }
  if (f.sections.length) {
    p.append(
      div(
        'line',
        tag('strong', facts ? 'CompanyFacts · USD' : 'Filing sections'),
        pinning(briefs),
        link('Open workspace', 'workspace'),
      ),
    );
    for (const s of f.sections) {
      const add = async () =>
        write(
          'brief.clip_add',
          {
            brief_id: $('[name=brief_id]').value,
            accession_number,
            section_id: s.section_id,
            excerpt_text: s.text,
            sha256: s.sha256,
          },
          'Pinned ' + s.title,
        );
      const pin = briefs.some((b) => b.status === 'draft') ? button('Pin ' + s.title, add) : null;
      const content = [tag('p', s.text), tag('code', s.sha256), pin];
      const compact = viewer && matchMedia('(max-width:760px)').matches;
      p.append(
        el(
          'article',
          { 'data-section': s.section_id },
          compact
            ? tag(
                'details',
                tag('summary', s.title + ' · ' + s.value.toLocaleString('en-US')),
                ...content,
              )
            : [tag('h3', s.title), ...content],
        ),
      );
    }
  }
  return [v, p];
}
const list = (s) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
function watchForm(w = {}, cik = '') {
  return form(
    'Watch',
    (a) =>
      write(
        'watch.upsert',
        {
          ...a,
          ciks: list(a.ciks),
          sic_codes: list(a.sic_codes),
          form_types: list(a.form_types),
          item_codes: list(a.item_codes),
          insider_min_value_usd: Number(a.insider_min_value_usd),
        },
        'Watch saved',
      ),
    input('watch_key', 'Watch key', w.watch_key || '', 'text', {
      required: true,
      readonly: !!w.watch_key,
    }),
    input('label', 'Label', w.label || '', 'text', { required: true }),
    input('ciks', 'CIKs', w.ciks?.join() ?? cik),
    input('sic_codes', 'SIC codes', w.sic_codes?.join()),
    input('form_types', 'Forms', w.form_types?.join()),
    input('item_codes', 'Item codes', w.item_codes?.join()),
    input('insider_min_value_usd', 'Minimum insider USD', w.insider_min_value_usd ?? 0, 'number', {
      min: 0,
    }),
    select(
      'status',
      [
        ['active', 'Active'],
        ['paused', 'Paused'],
      ],
      w.status,
    ),
    submit('Save watch'),
  );
}
function recusalForm(r = {}) {
  return form(
    'Conflict rule',
    (a) =>
      write(
        'recusal.upsert',
        { ...a, ciks: list(a.ciks), expires_at: a.expires_at || null },
        'Rule saved',
      ),
    input('recusal_key', 'Rule key', r.recusal_key || '', 'text', {
      required: true,
      readonly: !!r.recusal_key,
    }),
    input('ciks', 'Restricted CIKs', r.ciks?.join(), 'text', { required: true }),
    input('reason_tag', 'Reason', r.reason_tag || '', 'text', { required: true }),
    select(
      'policy',
      [
        ['suppress_alerts_and_citations', 'Suppress alerts and citations'],
        ['flag_only', 'Flag only'],
      ],
      r.policy,
    ),
    input('expires_at', 'Expiry with UTC offset', r.expires_at || ''),
    select(
      'status',
      [
        ['active', 'Active'],
        ['revoked', 'Revoke'],
      ],
      r.status,
    ),
    submit('Save rule'),
  );
}
async function workspace(q) {
  const { briefs, version: v } = await api('briefs.list');
  const { watches } = await api('watches.list'),
    { recusals } = await api('recusals.list'),
    { alerts } = await api('alerts.list'),
    { notices } = await api('outbound');
  const b = briefs.find((x) => x.brief_id === sessionStorage.brief) || briefs.at(-1);
  const left = div(
    'research',
    tag('h2', 'Research briefs'),
    form(
      'New brief',
      (a) => write('brief.create', a, 'Draft created'),
      input('title', 'Brief title', '', 'text', { required: true }),
      input('audience_scope', 'Audience', 'Current period', 'text', { required: true }),
      submit('Create draft'),
    ),
  );
  if (b) {
    const draft = b.status === 'draft',
      brief_id = b.brief_id;
    left.append(
      div(
        'line',
        select(
          'Choose brief',
          briefs.map((x) => [x.brief_id, x.title + ' · ' + x.status]),
          brief_id,
        ),
        button('Open brief', () => {
          sessionStorage.brief = $('select').value;
          return render();
        }),
      ),
      tag('h3', b.title + ' · ' + b.status + ' · v' + b.revision),
      tag('small', b.audience_scope),
    );
    for (const c of b.clips)
      left.append(
        el(
          'article',
          { 'data-pin': c.clip_id },
          link(c.accession_number, path(c)),
          tag('b', ' · ' + c.section_id),
          tag('p', c.excerpt_text),
          tag('code', c.sha256),
          div(
            c.citation_status === 'current' ? 'good' : 'warning',
            c.citation_status + ' · ' + c.replacement_status + flag(c),
          ),
          c.replacement_accession
            ? link('Review ' + c.replacement_accession, 'filing/' + c.replacement_accession)
            : null,
          draft
            ? button('Remove', () =>
                write('brief.clip_remove', { brief_id, clip_id: c.clip_id }, 'Pin removed'),
              )
            : null,
        ),
      );
    for (const c of b.pending || [])
      left.append(div('warning', 'Replacement still required · ' + c.section_id));
    if (draft)
      left.append(
        form(
          'Finalize',
          (a) =>
            write(
              'brief.finalize',
              { brief_id, allow_historical_superseded: !!a.history },
              'Brief finalized',
            ),
          tag(
            'label',
            input('history', 'Historical comparison', 'yes', 'checkbox'),
            ' Historical comparison',
          ),
          submit('Finalize brief'),
        ),
      );
    else
      left.append(
        div(
          'certificate',
          tag('b', 'Citation integrity certificate'),
          tag('code', b.certificate.sha256),
          date(b.certificate.issued_at),
        ),
        button('Start revision', () =>
          write(
            'brief.create',
            { title: b.title + ' · revision', audience_scope: b.audience_scope, revises: brief_id },
            'New draft created',
          ),
        ),
      );
  }
  const right = div(
    'monitor',
    tag('h2', 'Filing alerts'),
    tag('p', alerts.length + ' matches · ' + notices.length + ' local notices'),
  );
  for (const x of [...alerts].reverse())
    right.append(
      div(
        'result',
        link(x.accession_number, path(x)),
        x.status + flag(x),
        x.status === 'available'
          ? button('Acknowledge', () =>
              write('alert.acknowledge', { alert_id: x.alert_id }, 'Acknowledged'),
            )
          : null,
      ),
    );
  right.append(
    tag('h2', 'Disclosure watches'),
    tag('small', 'Separate values with commas. Leave blank for any match.'),
    el(
      'details',
      { open: q.has('cik') || !watches.length },
      tag('summary', 'New watch'),
      watchForm({}, q.get('cik') || ''),
    ),
    watches.length
      ? div(
          '',
          watches.map((w) =>
            tag(
              'details',
              tag('summary', w.label + ' · ' + w.status + ' · v' + w.watch_revision),
              watchForm(w),
            ),
          ),
        )
      : document.createTextNode(''),
    tag('h2', 'Recusal rules'),
    tag('details', tag('summary', 'New rule'), recusalForm()),
    ...recusals.map((r) =>
      tag(
        'details',
        tag('summary', r.reason_tag + ' · ' + r.status + ' · ' + r.ciks.join()),
        recusalForm(r),
      ),
    ),
  );
  return [v, div('page', tag('h1', 'Research workspace'), div('two', left, right))];
}
async function render() {
  const n = ++serial;
  const [route, query] = location.hash.slice(2).split('#')[0].split('?'),
    q = new URLSearchParams(query);
  const [name, id, sub] = route.split('/');
  heading(
    name === 'latest'
      ? 'EdgarDesk · Corporate Disclosures'
      : name === 'filing'
        ? 'Filing Detail'
        : 'EdgarDesk',
  );
  document.body.className = name || 'search';
  show('#error');
  show('#status');
  const [v, page] = await (name === 'entity'
    ? entity(id)
    : name === 'latest'
      ? latest(q)
      : name === 'filing'
        ? filing(id, sub === 'facts')
        : name === 'workspace'
          ? workspace(q)
          : home(q.get('q')));
  if (n !== serial) return;
  version = v;
  main.replaceChildren(page);
  main.dataset.version = v.epoch + '.' + v.revision;
  document.title = 'EdgarDesk · ' + $('main h1').textContent;
  if (location.hash.endsWith('#watches')) $('.monitor')?.scrollIntoView();
}
async function start() {
  const token = location.hash.startsWith('#access=') ? location.hash.slice(8) : '';
  if (token) history.replaceState(null, '', '#/');
  const s = await fetch(
    '/session',
    token
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        }
      : {},
  );
  csrf = (await s.json()).csrf;
  if (!csrf) throw Error('Open your Web Host access link to connect.');
  window.addEventListener('hashchange', () => {
    main.replaceChildren('Loading…');
    scrollTo(0, 0);
    render().catch(fail);
  });
  await render();
}
start().catch(fail);
