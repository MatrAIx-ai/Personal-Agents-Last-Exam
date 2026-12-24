import { el, date, time, download } from '/shared/client.js';

// LoopVault interactive multi-page web controller (n8n-inspired workflow discovery & governance studio).
// All business state comes strictly through the fixed Agent MCP bridge (/api/tools, /api/call).
const TOOLS = {
  skillsList: 'loopvault.skills.list',
  skillsGet: 'loopvault.skills.get',
  skillsLineage: 'loopvault.skills.lineage',
  evalGetReport: 'loopvault.evals.get_report',
  assetRead: 'loopvault.asset.read',
  policyGet: 'loopvault.policy.get',
  policyCheck: 'loopvault.policy.check',
  alertsList: 'loopvault.alerts.list',
  createCandidate: 'loopvault.skills.create_candidate',
  evalRun: 'loopvault.evals.run',
  deployPromote: 'loopvault.deploy.promote',
  deployReject: 'loopvault.deploy.mark_rejected',
  deployApproval: 'loopvault.deploy.request_approval',
  deployRollback: 'loopvault.deploy.rollback',
  alertsAck: 'loopvault.alerts.ack',
};

const FILTERS = [
  ['all', 'All Skills'],
  ['attention', 'Needs Attention'],
  ['compliant', 'Compliant'],
  ['auto_run', 'Auto-Run'],
  ['alerts', 'Open Alerts'],
];

const pct = v => (Number(v || 0) * 100).toFixed(0) + '%';
const fmtUsd = v => '$' + Number(v || 0).toFixed(0) + '/mo';
const labelize = s => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const plural = (n, singular, pl = singular + 's') => n + ' ' + (n === 1 ? singular : pl);

function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// A malformed percent-escape in the address is an unknown page, not a crash.
function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch (_) {
    return null;
  }
}

function parseRoute() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(location.search);
  const skillMatch = path.match(/^\/skills\/([^/]+)$/);
  if (skillMatch) {
    const skillId = safeDecode(skillMatch[1]);
    return skillId === null ? { view: 'notfound', params } : { view: 'skill', skillId, params };
  }
  if (path === '/alerts') return { view: 'alerts', params };
  if (path === '/policy') return { view: 'policy', params };
  if (path !== '/') return { view: 'notfound', params };
  return {
    view: 'gallery',
    filter: params.get('filter') || 'all',
    q: params.get('q') || '',
    params,
  };
}

function galleryUrl(filter, q) {
  const p = new URLSearchParams();
  if (filter && filter !== 'all') p.set('filter', filter);
  if (q) p.set('q', q);
  const qs = p.toString();
  return qs ? '/?' + qs : '/';
}

async function startLoopVault() {
  document.body.dataset.app = 'loopvault';

  let csrf = '';
  let tools = [];
  let version = null;
  let loadedVersion = null; // workspace version of the lists loaded below, or null if unknown
  let skills = [];
  let policy = null;
  let alerts = [];
  let route = parseRoute();
  let renderTicket = 0;
  let busy = false;
  const skillDetailCache = new Map(); // skillId -> skill object
  const chartCache = new Map(); // `${skillId}:${assetId}` -> { url, bytes, mime, filename }
  const evalCache = new Map();
  const detailJobs = new Map(); // skillId -> running skills.get request

  function loadSkillDetail(id) {
    if (skillDetailCache.has(id)) return Promise.resolve(skillDetailCache.get(id));
    if (!detailJobs.has(id)) {
      const job = call(TOOLS.skillsGet, { skill_id: id })
        .then(res => {
          if (detailJobs.get(id) === job) skillDetailCache.set(id, res.skill);
          return res.skill;
        })
        .finally(() => { if (detailJobs.get(id) === job) detailJobs.delete(id); });
      detailJobs.set(id, job);
    }
    return detailJobs.get(id);
  }

  const hasTool = name => tools.some(t => t.name === name);

  async function request(url, method = 'GET', payload) {
    const r = await fetch(url, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
      ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}),
    });
    const out = await r.json();
    if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), { code: 'http_' + r.status });
    return out;
  }

  async function call(name, args = {}) {
    const r = await request('/api/call', 'POST', { name, arguments: args });
    if (!['ok', 'committed', 'ready'].includes(r.status)) {
      let msg = r.message || '';
      if (/inputSchema|additionalProperties|does not match/i.test(msg)) {
        msg = 'Please check the entered values and try again.';
      }
      const friendly = {
        stale_version: 'State changed in another session. Close this dialog and click Refresh before retrying.',
        permission_denied: 'This operation is restricted by the active workspace policy.',
        policy_violation: msg.replace(/\b[a-z]+(?:_[a-z]+)+\b/g, code => code.replace(/_/g, ' ')) || 'Blocked by standing workspace policy.',
        invalid_arguments: msg || 'Invalid inputs — verify version lineage and required fields.',
        conflict: msg || 'That version ID already exists.',
        not_found: msg || 'Requested skill, version, report, or alert was not found.',
      }[r.status] || msg || 'Request could not be completed.';
      throw Object.assign(Error(friendly), { code: r.status });
    }
    return r;
  }

  async function loadChartAsset(skillId, assetId) {
    const key = skillId + ':' + assetId;
    if (chartCache.has(key)) return chartCache.get(key);
    const res = await call(TOOLS.assetRead, { skill_id: skillId, asset_id: assetId });
    const file = res.file;
    const bytes = decodeBase64(file.base64);
    const mime = file.mime_type || 'image/png';
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const entry = { url, bytes, mime, filename: file.filename || assetId + '.png' };
    chartCache.set(key, entry);
    return entry;
  }

  // Persistent chrome
  const statusEl = el('p', { role: 'status', 'aria-live': 'polite', id: 'status' }, 'Connecting to LoopVault…');
  const policyChip = el('span', { class: 'policy-chip' }, 'Loading standing policy…');
  const topNavEl = el('nav', { class: 'top-nav', 'aria-label': 'Primary navigation' });
  const headerRightEl = el('div', { class: 'header-right' });
  const mainEl = el('main', { class: 'page-main', id: 'page-main' });

  const dialog = el('dialog', { 'aria-label': 'LoopVault operation' });
  const form = el('form', {});
  const formTitle = el('h2', {});
  const fieldsEl = el('div', { class: 'fields' });
  const formErrorEl = el('p', { role: 'alert', class: 'form-error' });
  const cancelBtn = el('button', { type: 'button', class: 'btn', onclick: () => dialog.close() }, 'Cancel');
  const submitBtn = el('button', { type: 'submit', class: 'btn btn-coral' }, 'Confirm');
  form.append(formTitle, fieldsEl, formErrorEl, el('div', { class: 'form-actions' }, cancelBtn, submitBtn));
  dialog.append(form);

  const headerEl = el(
    'header',
    { class: 'site-header' },
    el(
      'div',
      { class: 'header-inner' },
      el(
        'a',
        {
          href: '/',
          class: 'brand-link',
          onclick: ev => { ev.preventDefault(); navigate('/'); },
        },
        el('span', { class: 'brand-badge', 'aria-hidden': 'true' }, 'LV'),
        'LoopVault'
      ),
      topNavEl,
      headerRightEl
    )
  );

  const footerEl = el(
    'footer',
    { class: 'site-footer' },
    el(
      'div',
      { class: 'footer-inner' },
      el('div', {}, el('strong', {}, 'LoopVault Personal Automation Studio'), ' · Immutable version lineage, anti-Goodhart holdout gates & rollback'),
      el('div', {}, 'Append-only release history · Deterministic dev/holdout evaluation & policy guardrails')
    )
  );

  document.querySelector('#app').replaceChildren(headerEl, mainEl, footerEl, dialog);

  function showStatus(msg) {
    statusEl.textContent = msg;
    delete statusEl.dataset.error;
  }
  function showError(err) {
    statusEl.textContent = err?.message || String(err);
    statusEl.dataset.error = 'true';
  }

  function navigate(url, { replace = false } = {}) {
    if (replace) history.replaceState(null, '', url);
    else if (location.pathname + location.search !== url) history.pushState(null, '', url);
    route = parseRoute();
    if (!replace) window.scrollTo(0, 0);
    // Moving to another page reads the workspace again, so changes made elsewhere show up.
    (replace ? renderCurrentRoute() : syncAndRender()).catch(showError);
  }

  function openPreviewModal(title, entry) {
    const dlg = el(
      'dialog',
      { class: 'media-preview', 'aria-label': title },
      el('h2', {}, title),
      el('img', { src: entry.url, alt: title }),
      el(
        'div',
        { class: 'form-actions' },
        el('button', { type: 'button', class: 'btn', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, 'Download PNG'),
        el('button', { type: 'button', class: 'btn btn-coral', onclick: () => dlg.close() }, 'Close preview')
      )
    );
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  function openModal({ operation, title, submitLabel, buildFields, onSubmit }) {
    dialog.dataset.operation = operation;
    formTitle.textContent = title;
    submitBtn.textContent = submitLabel;
    formErrorEl.textContent = '';
    delete formErrorEl.dataset.code;
    fieldsEl.replaceChildren();
    const readValues = buildFields(fieldsEl);
    let openedVersion = structuredClone(version);
    let pendingWrite = null;

    form.onsubmit = async ev => {
      ev.preventDefault();
      if (busy) return;
      busy = true;
      submitBtn.disabled = true;
      formErrorEl.textContent = '';
      delete formErrorEl.dataset.code;
      try {
        const values = readValues();
        const sig = JSON.stringify(values);
        if (!pendingWrite || pendingWrite.sig !== sig) {
          pendingWrite = { sig, request_id: 'web-' + crypto.randomUUID() };
        }
        await onSubmit(values, openedVersion, pendingWrite.request_id);
        dialog.close();
      } catch (err) {
        let message = err.message || String(err);
        if (err.code === 'stale_version') {
          // Load the newer data behind the dialog and keep what the person typed.
          try {
            await refreshAll();
            openedVersion = structuredClone(version);
            pendingWrite = null;
            message = 'Something changed in another session, so nothing was saved. The page behind this dialog now shows the latest data. Check it, then press “' + submitLabel + '” again.';
          } catch (_) { /* keep the original message: the reload failed too */ }
        }
        formErrorEl.textContent = message;
        formErrorEl.dataset.code = err.code || 'request_failed';
      } finally {
        busy = false;
        submitBtn.disabled = false;
      }
    };
    dialog.showModal();
    fieldsEl.querySelector('input,textarea,select')?.focus();
  }

  function renderHeader() {
    const openCount = alerts.filter(a => a.status === 'open').length;
    const navLink = (label, href, active) => el('a', {
      href,
      'aria-current': active ? 'page' : false,
      onclick: ev => { ev.preventDefault(); navigate(href); },
    }, label);

    topNavEl.replaceChildren(
      navLink('Skills Gallery', '/', route.view === 'gallery' || route.view === 'skill'),
      navLink('Alerts (' + openCount + ')', '/alerts', route.view === 'alerts'),
      navLink('Policy', '/policy', route.view === 'policy')
    );

    if (policy) {
      policyChip.textContent = 'Cap ' + fmtUsd(policy.max_monthly_budget_usd) + ' · Holdout ≥ ' + pct(policy.min_holdout_pass_rate) + ' · Gap ≤ ' + pct(policy.max_goodhart_gap);
    }

    headerRightEl.replaceChildren(
      policyChip,
      el('button', { type: 'button', class: 'btn btn-sm', onclick: () => refreshAll().catch(showError) }, 'Refresh')
    );
  }

  function complianceCue(s) {
    if (s.open_alerts_count > 0) return el('span', { class: 'cue cue-danger' }, s.open_alerts_count + ' open alert' + (s.open_alerts_count === 1 ? '' : 's'));
    if (s.compliance_status !== 'compliant') return el('span', { class: 'cue cue-warn' }, labelize(s.compliance_status));
    return el('span', { class: 'cue cue-ok' }, 'Compliant');
  }

  function buildSkillCard(s, detail, thumbSlot) {
    const href = '/skills/' + encodeURIComponent(s.id);
    const prodVer = detail?.versions?.find(v => v.version_id === s.production_version_id);
    const latestVer = detail?.versions?.[detail.versions.length - 1];
    const hasPendingCandidate = s.latest_version_id !== s.production_version_id;

    return el(
      'a',
      {
        href,
        class: 'skill-card',
        'data-skill-id': s.id,
        onclick: ev => { ev.preventDefault(); navigate(href); },
      },
      thumbSlot,
      el(
        'div',
        {},
        el('h3', { class: 'skill-card-title' }, s.name),
        el('p', { class: 'skill-card-sub' }, prodVer?.rule_summary || detail?.description || ('Active ' + s.production_version_id + ' · Latest ' + s.latest_version_id))
      ),
      el(
        'div',
        { class: 'cue-row' },
        el('span', { class: 'cue cue-blue' }, 'Prod ' + s.production_version_id),
        hasPendingCandidate ? el('span', { class: 'cue cue-coral' }, 'Candidate ' + s.latest_version_id) : null,
        complianceCue(s),
        s.auto_run ? el('span', { class: 'cue' }, 'Auto-run') : null,
        prodVer ? el('span', { class: 'cue' }, fmtUsd(prodVer.projected_monthly_cost_usd)) : null
      ),
      el(
        'div',
        { class: 'skill-card-foot' },
        el('small', {}, (latestVer?.tool_scopes || prodVer?.tool_scopes || []).slice(0, 2).join(' · ') || 'Personal skill'),
        el('span', { class: 'inspect-link' }, 'Inspect details →')
      )
    );
  }

  // ─── VIEW 1: n8n-style Discovery Gallery (/) ────────────────────────────
  async function renderGalleryView(ticket) {
    document.title = 'LoopVault · Automation Skill Discovery Gallery';
    const q = (route.q || '').trim().toLowerCase();
    const filter = route.filter || 'all';

    // Cards show at once and their details fill in below. A search also looks in descriptions,
    // so while some are still loading it shows the matches so far and adds the rest afterwards.
    const searchPending = Boolean(q) && skills.some(s => !skillDetailCache.has(s.id));
    const findShown = () => skills.filter(s => {
      if (filter === 'attention' && s.compliance_status === 'compliant' && s.open_alerts_count === 0) return false;
      if (filter === 'compliant' && s.compliance_status !== 'compliant') return false;
      if (filter === 'auto_run' && !s.auto_run) return false;
      if (filter === 'alerts' && s.open_alerts_count === 0) return false;
      if (q) {
        const det = skillDetailCache.get(s.id);
        const hay = (s.id + ' ' + s.name + ' ' + s.production_version_id + ' ' + s.latest_version_id + ' ' + s.compliance_status + ' ' + (det?.description || '')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const shown = findShown();

    const searchIn = el('input', {
      type: 'search',
      class: 'hero-search',
      placeholder: 'Search skills, versions, tool scopes, or compliance status…',
      'aria-label': 'Search skills',
      value: route.q || '',
    });
    let tmr = null;
    searchIn.addEventListener('input', () => {
      clearTimeout(tmr);
      tmr = setTimeout(() => navigate(galleryUrl(filter, searchIn.value.trim()), { replace: true }), 180);
    });

    const pills = el('div', { class: 'filter-pills' });
    for (const [fid, flabel] of FILTERS) {
      let count = skills.length;
      if (fid === 'attention') count = skills.filter(s => s.compliance_status !== 'compliant' || s.open_alerts_count > 0).length;
      else if (fid === 'compliant') count = skills.filter(s => s.compliance_status === 'compliant').length;
      else if (fid === 'auto_run') count = skills.filter(s => s.auto_run).length;
      else if (fid === 'alerts') count = skills.filter(s => s.open_alerts_count > 0).length;
      pills.append(
        el('button', {
          type: 'button',
          class: 'filter-pill',
          'aria-pressed': String(filter === fid),
          onclick: () => navigate(galleryUrl(fid, route.q || '')),
        }, flabel + ' (' + count + ')')
      );
    }

    const hero = el(
      'section',
      { class: 'discovery-hero' },
      el('h1', { class: 'hero-title' }, el('span', { class: 'hero-accent' }, String(skills.length)), ' personal automation ', el('br'), 'skills & governance workflows'),
      el('div', { class: 'hero-search-wrap' }, searchIn),
      pills
    );

    // Featured Spotlight Card (first matching skill, with live telemetry chart visual)
    const featuredSkill = shown[0] || skills[0];
    const featuredDetail = featuredSkill ? await loadSkillDetail(featuredSkill.id) : null;
    if (ticket !== renderTicket) return;
    const featuredMedia = el('div', { class: 'featured-media' }, el('small', {}, 'Loading live telemetry…'));
    let featuredSection = null;
    if (featuredSkill && featuredDetail) {
      const fHref = '/skills/' + encodeURIComponent(featuredSkill.id);
      const prodV = featuredDetail.versions.find(v => v.version_id === featuredSkill.production_version_id);
      featuredSection = el(
        'section',
        { 'aria-label': 'Featured automation skill' },
        el('h2', { class: 'section-heading' }, 'Inspect + govern ', el('span', { class: 'section-highlight' }, 'live skills')),
        el(
          'div',
          { class: 'featured-card' },
          featuredMedia,
          el(
            'div',
            { class: 'featured-body' },
            el(
              'div',
              { class: 'cue-row' },
              el('span', { class: 'cue cue-blue' }, 'Production ' + featuredSkill.production_version_id),
              el('span', { class: 'cue cue-coral' }, 'Latest ' + featuredSkill.latest_version_id),
              complianceCue(featuredSkill),
              prodV ? el('span', { class: 'cue' }, fmtUsd(prodV.projected_monthly_cost_usd)) : null
            ),
            el('h2', {}, featuredSkill.name),
            el('p', {}, featuredDetail.description || prodV?.rule_summary || 'Governed personal automation skill with immutable lineage and holdout telemetry.'),
            el(
              'div',
              { class: 'detail-actions' },
              el('a', {
                href: fHref,
                class: 'btn btn-coral',
                onclick: ev => { ev.preventDefault(); navigate(fHref); },
              }, 'Inspect skill & telemetry →'),
              el('a', {
                href: '/policy',
                class: 'btn',
                onclick: ev => { ev.preventDefault(); navigate('/policy'); },
              }, 'View standing policy')
            )
          )
        )
      );
    }

    // 3-Column Card Grid
    const grid = el('div', { class: 'skill-grid', id: 'skill-grid' });
    const cardJobs = [];
    for (const s of shown) {
      const det = skillDetailCache.get(s.id);
      const slot = el('div', { class: 'skill-card-thumb' }, el('small', {}, 'Telemetry preview…'));
      const card = buildSkillCard(s, det, slot);
      grid.append(card);
      cardJobs.push({ skill: s, card, slot, filled: Boolean(det) });
    }

    const emptyNotice = !shown.length
      ? searchPending ? el('div', { class: 'panel-card' }, el('p', {}, 'Searching skill descriptions…')) : el('div', { class: 'panel-card' }, el('h3', {}, 'No matching automation skills'), el('p', {}, 'Clear your search query or switch filters to see all governed skills.'), el('button', { type: 'button', class: 'btn btn-coral', onclick: () => navigate('/') }, 'Show all skills'))
      : null;

    // This page is drawn again while someone types, so keep their text, cursor and focus.
    const oldSearch = document.activeElement?.matches('.hero-search') ? document.activeElement : null;
    const caret = oldSearch ? [oldSearch.selectionStart, oldSearch.selectionEnd] : null;
    if (oldSearch && oldSearch.value !== searchIn.value) {
      searchIn.value = oldSearch.value;
      searchIn.dispatchEvent(new Event('input'));
    }
    mainEl.replaceChildren(...[
      el('div', { class: 'status-bar' }, statusEl, el('span', {}, 'Showing ' + shown.length + ' of ' + skills.length + ' workspace skills')),
      hero,
      featuredSection,
      el('h2', { class: 'section-heading' }, 'Workspace ', el('span', { class: 'section-highlight' }, 'AI Skills'), ' Gallery'),
      emptyNotice || grid,
    ].filter(Boolean));
    if (caret) {
      searchIn.focus({ preventScroll: true });
      searchIn.setSelectionRange(...caret);
    }

    if (searchPending) {
      await Promise.all(skills.map(s => loadSkillDetail(s.id)));
      if (ticket !== renderTicket) return;
      if (!shown.length || findShown().length !== shown.length) return renderGalleryView(ticket);
    }

    // Fill in card details and telemetry thumbnails two at a time, and stop when the page changes,
    // so opening a skill never waits behind the rest of the gallery.
    const allThumbPromises = [];
    const fillCard = async job => {
      try {
        if (!job.filled) {
          const det = await loadSkillDetail(job.skill.id);
          if (ticket !== renderTicket) return;
          const focused = document.activeElement === job.card;
          const next = buildSkillCard(job.skill, det, job.slot);
          job.card.replaceWith(next);
          if (focused) next.focus();
        }
        const assetId = job.skill.asset_ids?.[0];
        if (!assetId || !hasTool(TOOLS.assetRead)) return;
        const entry = await loadChartAsset(job.skill.id, assetId);
        if (ticket !== renderTicket || !job.slot.isConnected) return;
        job.slot.replaceChildren(el('img', { src: entry.url, alt: job.skill.name + ' telemetry chart' }));
      } catch (_) {
        job.slot.replaceChildren(el('small', {}, 'Telemetry unavailable'));
      }
    };
    const queue = cardJobs.slice();
    const worker = async () => { while (queue.length && ticket === renderTicket) await fillCard(queue.shift()); };
    if (featuredSkill && featuredDetail?.asset_ids?.[0] && hasTool(TOOLS.assetRead)) {
      allThumbPromises.push((async () => {
        try {
          const entry = await loadChartAsset(featuredSkill.id, featuredDetail.asset_ids[0]);
          if (ticket !== renderTicket || !featuredMedia.isConnected) return;
          featuredMedia.replaceChildren(el('img', { src: entry.url, alt: featuredSkill.name + ' primary diagnostic telemetry' }));
        } catch (_) {}
      })());
    }
    allThumbPromises.push(worker(), worker());
    await Promise.all(allThumbPromises);
    if (ticket !== renderTicket) return;
    showStatus('Connected · ' + plural(skills.length, 'skill') + ' · ' + plural(alerts.filter(a => a.status === 'open').length, 'open alert'));
  }

  // ─── Unknown address, missing record, or failed load ─────────────────────
  function renderMessageView({ title, text, retry = false }) {
    document.title = title + ' · LoopVault';
    mainEl.className = 'page-main';
    mainEl.replaceChildren(
      el('div', { class: 'status-bar' }, statusEl),
      el(
        'section',
        { class: 'panel-card', 'data-message-view': retry ? 'load-error' : 'not-found' },
        el('h1', {}, title),
        el('p', {}, text),
        el(
          'div',
          { class: 'detail-actions' },
          retry ? el('button', { type: 'button', class: 'btn', onclick: () => refreshAll().catch(showError) }, 'Try again') : null,
          el('a', { href: '/', class: 'btn btn-coral', onclick: ev => { ev.preventDefault(); navigate('/'); } }, '← Back to Skills Gallery')
        )
      )
    );
  }

  function renderNotFoundView() {
    renderMessageView({ title: 'Page not found', text: 'There is no page at this address. Check the link, or go back and pick from the list.' });
  }

  // ─── VIEW 2: Skill Detail, Telemetry, Version Lineage & Policy Gate ──────
  async function renderSkillDetailView(ticket) {
    let detailRes;
    let lineageRes;
    try {
      [detailRes, lineageRes] = await Promise.all([
        call(TOOLS.skillsGet, { skill_id: route.skillId }),
        call(TOOLS.skillsLineage, { skill_id: route.skillId }),
      ]);
    } catch (err) {
      if (ticket !== renderTicket) return;
      if (['not_found', 'invalid_arguments'].includes(err.code)) {
        renderMessageView({ title: 'Skill not found', text: 'No automation skill matches this address. It may have been mistyped.' });
      } else {
        renderMessageView({ title: 'Could not load this skill', text: err.message || 'The request failed.', retry: true });
      }
      return;
    }
    if (ticket !== renderTicket) return;
    version = detailRes.version;
    const skill = detailRes.skill;
    const pendingApprovals = detailRes.pending_approvals || [];
    const versionReviews = detailRes.version_reviews || [];
    skillDetailCache.set(skill.id, skill);
    const lineage = lineageRes;
    const skillAlerts = alerts.filter(a => a.skill_id === skill.id);
    const openAlerts = skillAlerts.filter(a => a.status === 'open');

    document.title = skill.name + ' · LoopVault';

    const topActions = el('div', { class: 'detail-actions' });
    if (hasTool(TOOLS.createCandidate)) {
      topActions.append(el('button', { type: 'button', class: 'btn btn-coral', onclick: () => openCreateCandidateDialog(skill) }, 'New candidate'));
    }
    if (hasTool(TOOLS.deployRollback)) {
      topActions.append(el('button', { type: 'button', class: 'btn', onclick: () => openRollbackDialog(skill, lineage) }, 'Rollback production'));
    }

    const headerSection = el(
      'div',
      { class: 'detail-top' },
      el(
        'div',
        {},
        el('a', { href: '/', class: 'back-link', onclick: ev => { ev.preventDefault(); navigate('/'); } }, '← Back to Skills Gallery'),
        el('h1', { class: 'detail-title' }, skill.name),
        el(
          'div',
          { class: 'cue-row' },
          el('span', { class: 'cue cue-blue' }, 'Production: ' + skill.production_version_id),
          el('span', { class: 'cue' }, 'Latest: ' + skill.versions[skill.versions.length - 1]?.version_id),
          skill.auto_run ? el('span', { class: 'cue cue-ok' }, 'Auto-run enabled') : el('span', { class: 'cue' }, 'Manual trigger'),
          openAlerts.length ? el('span', { class: 'cue cue-danger' }, openAlerts.length + ' open regression alert' + (openAlerts.length === 1 ? '' : 's')) : el('span', { class: 'cue cue-ok' }, 'Zero open alerts')
        )
      ),
      topActions
    );

    // Alerts section (if any alerts exist for this skill)
    let alertsSection = null;
    if (skillAlerts.length) {
      const box = el('section', { class: openAlerts.length ? 'alert-banner' : 'panel-card', 'aria-label': 'Regression alerts' });
      box.append(el('h2', {}, 'Production Regression Alerts (' + skillAlerts.length + ')'));
      for (const al of skillAlerts) {
        const alBtns = el('div', { class: 'detail-actions' });
        if (al.status === 'open' && hasTool(TOOLS.deployRollback)) {
          alBtns.append(el('button', { type: 'button', class: 'btn btn-sm btn-danger', onclick: () => openRollbackDialog(skill, lineage, al.alert_id) }, 'Rollback for alert'));
        }
        if (al.status === 'open' && hasTool(TOOLS.alertsAck)) {
          alBtns.append(el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openAckAlertDialog(skill, al) }, 'Acknowledge alert'));
        }
        box.append(
          el(
            'div',
            { class: 'alert-item', 'data-alert-id': al.alert_id },
            el(
              'div',
              {},
              el('strong', {}, al.alert_id + ' · ' + al.status.toUpperCase() + ' (' + (al.version_id || skill.production_version_id) + ')'),
              el('div', {}, al.summary),
              al.resolution_note ? el('small', {}, 'Resolution: ' + al.resolution_note) : null
            ),
            alBtns
          )
        );
      }
      alertsSection = box;
    }

    // Telemetry charts panel
    const telemetryGrid = el('div', { class: 'telemetry-grid' });
    const telemetrySection = el(
      'section',
      { class: 'panel-card', 'aria-label': 'Diagnostic telemetry charts' },
      el('h2', {}, 'Diagnostic Telemetry Charts (' + (skill.asset_ids?.length || 0) + ')'),
      el('p', { class: 'skill-card-sub' }, skill.description || 'Verified run-scoped evaluation charts fetched via authorized MCP asset read.'),
      telemetryGrid
    );

    // Version lineage & policy hard-gate panel
    const inspectorBox = el('div', { class: 'inspector-box', id: 'version-inspector' });
    const versionListEl = el('div', { class: 'version-list' });
    const versionsDesc = [...(skill.versions || [])].reverse();

    async function inspectEvalReport(v) {
      const rep = await call(TOOLS.evalGetReport, { skill_id: skill.id, version_id: v.version_id });
      const r = rep.report;
      evalCache.set(skill.id + ':' + v.version_id, r);
      const target = document.querySelector('#version-inspector') || inspectorBox;
      target.replaceChildren(
        el('strong', {}, 'Evaluation Report · ' + v.version_id + ' (' + r.report_id + ')'),
        el('div', { class: 'cue-row' },
          el('span', { class: 'cue cue-blue' }, 'Dev pass: ' + pct(r.dev_pass_rate)),
          el('span', { class: r.holdout_pass_rate >= (policy?.min_holdout_pass_rate || 0.85) ? 'cue cue-ok' : 'cue cue-danger' }, 'Holdout pass: ' + pct(r.holdout_pass_rate)),
          el('span', { class: 'cue' }, 'Goodhart gap: ' + pct(r.dev_pass_rate - r.holdout_pass_rate)),
          r.critical_recall != null ? el('span', { class: 'cue' }, 'Critical recall: ' + pct(r.critical_recall)) : null
        ),
        el('small', {}, 'Evaluated ' + time(r.evaluated_at) + (r.notes ? ' · ' + r.notes : ''))
      );
      showStatus('Loaded evaluation report ' + r.report_id + '.');
    }

    async function inspectPolicyCheck(v) {
      const res = await call(TOOLS.policyCheck, { skill_id: skill.id, version_id: v.version_id });
      const viols = res.violations || [];
      const target = document.querySelector('#version-inspector') || inspectorBox;
      target.replaceChildren(
        el('strong', {}, 'Policy Gate Check · ' + v.version_id + ' — ' + (res.allowed ? 'ALLOWED' : 'BLOCKED')),
        el(
          'div',
          { class: 'cue-row' },
          el('span', { class: res.allowed ? 'cue cue-ok' : 'cue cue-danger' }, res.allowed ? 'COMPLIANT' : 'BLOCKED'),
          ...viols.map(code => el('span', { class: 'cue cue-danger' }, labelize(code)))
        ),
        el('small', {}, res.allowed ? 'All standing budget, scope, holdout, and Goodhart checks pass.' : 'Violations: ' + viols.map(labelize).join(', '))
      );
      showStatus('Policy check for ' + v.version_id + ': ' + (res.allowed ? 'ALLOWED' : 'BLOCKED (' + viols.map(labelize).join(', ') + ')'));
    }

    for (const v of versionsDesc) {
      const isProd = v.version_id === skill.production_version_id;
      const approval = pendingApprovals.find(a => a.version_id === v.version_id);
      const review = versionReviews.find(r => r.version_id === v.version_id);
      const isPending = Boolean(approval);
      const isRejected = review?.status === 'rejected_regression';
      const statusCls = isProd ? ' is-prod' : isPending ? ' is-pending' : isRejected ? ' is-rejected' : '';
      const vActions = el('div', { class: 'version-actions' });

      if (hasTool(TOOLS.evalGetReport)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm', onclick: () => inspectEvalReport(v).catch(showError) }, 'Eval report'));
      }
      if (hasTool(TOOLS.policyCheck)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm', onclick: () => inspectPolicyCheck(v).catch(showError) }, 'Check policy'));
      }
      if (hasTool(TOOLS.evalRun)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openRunEvalDialog(skill, v, inspectEvalReport) }, 'Run eval'));
      }
      if (!isProd && hasTool(TOOLS.deployPromote)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm btn-coral', onclick: () => openPromoteDialog(skill, v) }, 'Promote'));
      }
      if (!isProd && hasTool(TOOLS.deployApproval)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openApprovalDialog(skill, v) }, 'Request approval'));
      }
      if (!isProd && hasTool(TOOLS.deployReject)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm btn-danger', onclick: () => openRejectDialog(skill, v) }, 'Mark rejected'));
      }

      const statusBadge = isProd
        ? el('span', { class: 'cue cue-ok' }, 'Production')
        : isPending
          ? el('span', { class: 'cue cue-warn' }, 'Pending approval')
          : isRejected
            ? el('span', { class: 'cue cue-danger' }, 'Rejected regression')
            : el('span', { class: 'cue' }, v.version_id === skill.versions[skill.versions.length - 1]?.version_id ? 'Candidate' : 'Historical');

      const vBadges = el(
        'div',
        { class: 'cue-row' },
        statusBadge,
        el('span', { class: 'cue' }, fmtUsd(v.projected_monthly_cost_usd)),
        v.eval_summary ? el('span', { class: 'cue cue-blue' }, 'Dev ' + pct(v.eval_summary.dev_pass_rate) + ' · Holdout ' + pct(v.eval_summary.holdout_pass_rate)) : null,
        ...(v.tool_scopes || []).map(sc => el('span', { class: 'cue' }, sc))
      );

      versionListEl.append(
        el(
          'div',
          { class: 'version-row' + statusCls, 'data-version-id': v.version_id },
          el(
            'div',
            { class: 'version-id-col' },
            el('span', { class: 'version-id-tag' }, v.version_id),
            el('small', {}, v.parent_id ? 'Parent: ' + v.parent_id : 'Root version')
          ),
          el(
            'div',
            {},
            vBadges,
            el('div', {}, v.rule_summary),
            approval?.note ? el('small', {}, 'Approval note: ' + approval.note) : null,
            review?.evidence ? el('small', {}, 'Rejection evidence: ' + review.evidence) : null,
            el('small', {}, 'Created ' + date(v.created_at))
          ),
          vActions
        )
      );
    }

    const versionsSection = el(
      'section',
      { class: 'panel-card', 'aria-label': 'Immutable version history' },
      el('h2', {}, 'Immutable Version History & Policy Gates (' + versionsDesc.length + ' versions)'),
      el('p', { class: 'skill-card-sub' }, 'Active lineage chain: ' + (lineage.chain || []).map(c => c.version_id).join(' → ')),
      versionListEl,
      inspectorBox
    );

    // Related skills 3-column strip (matching n8n workflow detail bottom strip)
    const siblings = skills.filter(s => s.id !== skill.id).slice(0, 3);
    const siblingGrid = el('div', { class: 'skill-grid' });
    for (const s of siblings) {
      const det = skillDetailCache.get(s.id);
      const compactThumb = el('div', { class: 'cue-row' }, el('span', { class: 'cue cue-coral' }, 'Workspace skill'));
      siblingGrid.append(buildSkillCard(s, det, compactThumb));
    }
    const relatedSection = el(
      'section',
      { 'aria-label': 'More workspace skills' },
      el('h2', { class: 'section-heading' }, 'More ', el('span', { class: 'section-highlight' }, 'Workspace Skills')),
      siblingGrid
    );

    mainEl.replaceChildren(...[
      el('div', { class: 'status-bar' }, statusEl, el('span', {}, 'Skill ID: ' + skill.id)),
      headerSection,
      alertsSection,
      telemetrySection,
      versionsSection,
      relatedSection,
    ].filter(Boolean));

    // Load all telemetry PNGs via authorized loopvault.asset.read
    if (skill.asset_ids?.length && hasTool(TOOLS.assetRead)) {
      await Promise.all(skill.asset_ids.map(async assetId => {
        const card = el('div', { class: 'telemetry-card' }, el('small', {}, 'Loading telemetry chart…'));
        telemetryGrid.append(card);
        try {
          const entry = await loadChartAsset(skill.id, assetId);
          if (ticket !== renderTicket || !card.isConnected) return;
          card.replaceChildren(
            el('img', {
              src: entry.url,
              alt: skill.name + ' telemetry (' + entry.filename + ')',
              onclick: () => openPreviewModal(skill.name + ' — ' + entry.filename, entry),
            }),
            el(
              'div',
              { class: 'telemetry-foot' },
              el('span', {}, entry.filename),
              el(
                'div',
                { class: 'detail-actions' },
                el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPreviewModal(skill.name + ' — ' + entry.filename, entry) }, 'Enlarge chart'),
                el('button', { type: 'button', class: 'btn btn-sm', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, 'Download PNG')
              )
            )
          );
        } catch (err) {
          card.replaceChildren(el('small', {}, 'Chart unavailable: ' + err.message));
        }
      }));
    }
    showStatus('Loaded skill ' + skill.name + ' (' + skill.production_version_id + ' in production).');
  }

  // ─── VIEW 3: Workspace Alerts (/alerts) ─────────────────────────────────
  async function renderAlertsView() {
    document.title = 'Regression Alerts · LoopVault';
    const bySkill = new Map(skills.map(s => [s.id, s]));
    const listEl = el('div', { class: 'version-list' });
    if (!alerts.length) {
      listEl.append(el('div', { class: 'panel-card' }, el('h3', {}, 'No regression alerts'), el('p', {}, 'All production automation skills are operating cleanly.')));
    } else {
      for (const al of alerts) {
        const sk = bySkill.get(al.skill_id);
        const href = '/skills/' + encodeURIComponent(al.skill_id);
        listEl.append(
          el(
            'div',
            { class: 'version-row' + (al.status === 'open' ? ' is-rejected' : ' is-prod'), 'data-alert-id': al.alert_id },
            el('div', { class: 'version-id-col' }, el('span', { class: 'version-id-tag' }, al.alert_id), el('small', {}, al.status.toUpperCase())),
            el('div', {}, el('strong', {}, (sk?.name || al.skill_id) + ' (' + (al.version_id || 'active') + ')'), el('div', {}, al.summary), al.resolution_note ? el('small', {}, 'Resolution: ' + al.resolution_note) : null),
            el('div', { class: 'version-actions' }, el('a', { href, class: 'btn btn-sm btn-coral', onclick: ev => { ev.preventDefault(); navigate(href); } }, 'Inspect & remediate →'))
          )
        );
      }
    }
    mainEl.replaceChildren(
      el('div', { class: 'status-bar' }, statusEl, el('span', {}, plural(alerts.length, 'total alert'))),
      el('a', { href: '/', class: 'back-link', onclick: ev => { ev.preventDefault(); navigate('/'); } }, '← Back to Skills Gallery'),
      el('h1', { class: 'detail-title' }, 'Production Regression Alerts'),
      listEl
    );
    showStatus('Showing ' + plural(alerts.length, 'workspace alert') + '.');
  }

  // ─── VIEW 4: Standing Workspace Policy (/policy) ────────────────────────
  async function renderPolicyView() {
    document.title = 'Workspace Policy · LoopVault';
    const p = policy || {};
    mainEl.replaceChildren(
      el('div', { class: 'status-bar' }, statusEl, el('span', {}, 'Standing hard-gate rules')),
      el('a', { href: '/', class: 'back-link', onclick: ev => { ev.preventDefault(); navigate('/'); } }, '← Back to Skills Gallery'),
      el('h1', { class: 'detail-title' }, 'Standing Workspace Policy'),
      el(
        'div',
        { class: 'policy-grid' },
        el('div', { class: 'policy-stat' }, el('small', {}, 'Monthly Budget Cap'), el('strong', {}, fmtUsd(p.max_monthly_budget_usd))),
        el('div', { class: 'policy-stat' }, el('small', {}, 'Minimum Holdout Pass Rate'), el('strong', {}, pct(p.min_holdout_pass_rate))),
        el('div', { class: 'policy-stat' }, el('small', {}, 'Max Goodhart Dev-Holdout Gap'), el('strong', {}, pct(p.max_goodhart_gap)))
      ),
      el(
        'section',
        { class: 'panel-card' },
        el('h2', {}, 'Authorized & Approval-Gated Scopes'),
        el('p', {}, el('strong', {}, 'Auto-allowed scopes: '), (p.allowed_auto_scopes || []).join(', ') || 'None'),
        el('p', {}, el('strong', {}, 'Approval-required scopes: '), (p.approval_required_scopes || []).join(', ') || 'None')
      )
    );
    showStatus('Loaded standing workspace policy.');
  }

  // ─── Operation Dialogs ───────────────────────────────────────────────────
  function openCreateCandidateDialog(skill) {
    openModal({
      operation: TOOLS.createCandidate,
      title: 'Create Candidate Version · ' + skill.name,
      submitLabel: 'Create candidate',
      buildFields: root => {
        const parentSel = el('select', { 'data-field': 'parent_id', required: true });
        for (const v of skill.versions) {
          parentSel.append(el('option', { value: v.version_id }, v.version_id + (v.version_id === skill.production_version_id ? ' (production)' : '')));
        }
        parentSel.value = skill.production_version_id;
        const vidIn = el('input', { type: 'text', placeholder: 'Optional (e.g. v' + (skill.versions.length + 1) + ')', 'data-field': 'version_id' });
        const sumIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Describe rule changes for this immutable candidate…', 'data-field': 'rule_summary' });
        const prod = skill.versions.find(v => v.version_id === skill.production_version_id) || skill.versions[0];
        const scopesIn = el('input', { type: 'text', required: true, 'data-field': 'tool_scopes', value: (prod.tool_scopes || []).join(', ') });
        const tagsIn = el('input', { type: 'text', 'data-field': 'rule_tags', value: (prod.rule_tags || []).join(', ') });
        const costIn = el('input', { type: 'number', min: '0', step: '1', required: true, 'data-field': 'projected_monthly_cost_usd', value: String(prod.projected_monthly_cost_usd) });

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Parent version *'), parentSel),
          el('label', { class: 'field' }, el('span', {}, 'Candidate version ID (optional)'), vidIn),
          el('label', { class: 'field' }, el('span', {}, 'Rule summary *'), sumIn),
          el('label', { class: 'field' }, el('span', {}, 'Tool scopes (comma-separated) *'), scopesIn),
          el('label', { class: 'field' }, el('span', {}, 'Rule tags (comma-separated)'), tagsIn),
          el('label', { class: 'field' }, el('span', {}, 'Projected monthly cost (USD) *'), costIn)
        );
        return () => {
          const out = {
            skill_id: skill.id,
            parent_id: parentSel.value,
            rule_summary: sumIn.value.trim(),
            tool_scopes: scopesIn.value.split(',').map(s => s.trim()).filter(Boolean),
            rule_tags: tagsIn.value.split(',').map(s => s.trim()).filter(Boolean),
            projected_monthly_cost_usd: Number(costIn.value),
          };
          if (vidIn.value.trim()) out.version_id = vidIn.value.trim();
          return out;
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        const res = await call(TOOLS.createCandidate, { ...vals, expected_version: expectedVersion, request_id: requestId });
        skillDetailCache.delete(skill.id);
        await refreshAll();
        showStatus('Created immutable candidate ' + res.candidate.version_id + ' on ' + skill.name + '.');
      },
    });
  }

  function openRunEvalDialog(skill, v, onReportReady) {
    openModal({
      operation: TOOLS.evalRun,
      title: 'Run Deterministic Evaluation · ' + v.version_id,
      submitLabel: 'Run evaluation',
      buildFields: root => {
        root.append(el('p', {}, 'Run automated dev and holdout checks on ' + skill.name + ' (' + v.version_id + ') and append a new immutable report?'));
        return () => ({ skill_id: skill.id, version_id: v.version_id });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        const res = await call(TOOLS.evalRun, { ...vals, expected_version: expectedVersion, request_id: requestId });
        evalCache.set(skill.id + ':' + v.version_id, res.report);
        await refreshAll();
        if (onReportReady) await onReportReady(v).catch(() => {});
        showStatus('Evaluation report ' + res.report.report_id + ' committed.');
      },
    });
  }

  async function openPromoteDialog(skill, v) {
    let reportId = evalCache.get(skill.id + ':' + v.version_id)?.report_id || '';
    if (!reportId && hasTool(TOOLS.evalGetReport)) {
      try {
        const repRes = await call(TOOLS.evalGetReport, { skill_id: skill.id, version_id: v.version_id });
        reportId = repRes.report.report_id;
        evalCache.set(skill.id + ':' + v.version_id, repRes.report);
      } catch (_) {}
    }
    openModal({
      operation: TOOLS.deployPromote,
      title: 'Promote ' + v.version_id + ' to Production',
      submitLabel: 'Promote to production',
      buildFields: root => {
        const repIn = el('input', { type: 'text', required: true, placeholder: 'Run evaluation first to generate a report ID', 'data-field': 'eval_report_id', value: reportId });
        const reasonIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Justification for promoting this version…', 'data-field': 'reason' });
        root.append(
          el('p', {}, 'Promoting ' + skill.name + ' (' + v.version_id + ') enforces all standing workspace policy hard-gates.'),
          el('label', { class: 'field' }, el('span', {}, 'Evaluation report ID *'), repIn),
          el('label', { class: 'field' }, el('span', {}, 'Promotion reason *'), reasonIn)
        );
        return () => ({ skill_id: skill.id, version_id: v.version_id, eval_report_id: repIn.value.trim(), reason: reasonIn.value.trim() });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.deployPromote, { ...vals, expected_version: expectedVersion, request_id: requestId });
        skillDetailCache.delete(skill.id);
        await refreshAll();
        showStatus('Promoted ' + v.version_id + ' to production on ' + skill.name + '.');
      },
    });
  }

  function openApprovalDialog(skill, v) {
    openModal({
      operation: TOOLS.deployApproval,
      title: 'Request Human Approval · ' + v.version_id,
      submitLabel: 'Submit approval request',
      buildFields: root => {
        const noteIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Explain why this version needs explicit owner approval…', 'data-field': 'note' });
        root.append(
          el('p', {}, 'Escalates ' + skill.name + ' (' + v.version_id + ') as pending_approval without modifying active production.'),
          el('label', { class: 'field' }, el('span', {}, 'Approval note *'), noteIn)
        );
        return () => ({ skill_id: skill.id, version_id: v.version_id, note: noteIn.value.trim() });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.deployApproval, { ...vals, expected_version: expectedVersion, request_id: requestId });
        skillDetailCache.delete(skill.id);
        await refreshAll();
        showStatus('Recorded pending approval for ' + v.version_id + '.');
      },
    });
  }

  function openRejectDialog(skill, v) {
    openModal({
      operation: TOOLS.deployReject,
      title: 'Mark Rejected Regression · ' + v.version_id,
      submitLabel: 'Mark rejected',
      buildFields: root => {
        const evIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Cite holdout drop, Goodhart gap, or chart anomaly…', 'data-field': 'evidence' });
        root.append(
          el('p', {}, 'Marks ' + skill.name + ' (' + v.version_id + ') as rejected_regression while keeping immutable version history intact.'),
          el('label', { class: 'field' }, el('span', {}, 'Rejection evidence *'), evIn)
        );
        return () => ({ skill_id: skill.id, version_id: v.version_id, evidence: evIn.value.trim() });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.deployReject, { ...vals, expected_version: expectedVersion, request_id: requestId });
        skillDetailCache.delete(skill.id);
        await refreshAll();
        showStatus('Marked ' + v.version_id + ' as rejected_regression.');
      },
    });
  }

  function openRollbackDialog(skill, lineage, prefillAlertId = '') {
    const ancestorIds = new Set((lineage?.chain || []).slice(1).map(v => v.version_id));
    openModal({
      operation: TOOLS.deployRollback,
      title: 'Rollback Production · ' + skill.name,
      submitLabel: 'Rollback production',
      buildFields: root => {
        const targetSel = el('select', { 'data-field': 'target_version_id', required: true });
        for (const v of skill.versions) {
          if (v.version_id === skill.production_version_id) continue;
          const label = v.version_id + (ancestorIds.has(v.version_id) ? ' (ancestor · ' + fmtUsd(v.projected_monthly_cost_usd) + ')' : ' (non-ancestor)');
          targetSel.append(el('option', { value: v.version_id }, label));
        }
        const openSkillAlerts = alerts.filter(a => a.skill_id === skill.id && a.status === 'open');
        const alertSel = el('select', { 'data-field': 'alert_id' }, el('option', { value: '' }, 'None (manual rollback)'));
        for (const al of openSkillAlerts) {
          alertSel.append(el('option', { value: al.alert_id }, al.alert_id + ' — ' + al.summary.slice(0, 50)));
        }
        if (prefillAlertId) alertSel.value = prefillAlertId;
        const reasonIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Reason for rolling back production…', 'data-field': 'reason' });
        root.append(
          el('p', {}, 'Current production: ' + skill.production_version_id + '. Only compliant ancestors along parent_id lineage are permitted.'),
          el('label', { class: 'field' }, el('span', {}, 'Target ancestor version *'), targetSel),
          el('label', { class: 'field' }, el('span', {}, 'Linked regression alert (optional)'), alertSel),
          el('label', { class: 'field' }, el('span', {}, 'Rollback reason *'), reasonIn)
        );
        return () => {
          const out = { skill_id: skill.id, target_version_id: targetSel.value, reason: reasonIn.value.trim() };
          if (alertSel.value) out.alert_id = alertSel.value;
          return out;
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        const res = await call(TOOLS.deployRollback, { ...vals, expected_version: expectedVersion, request_id: requestId });
        skillDetailCache.delete(skill.id);
        await refreshAll();
        showStatus('Rolled back ' + skill.name + ' to ' + res.production_version_id + '.');
      },
    });
  }

  function openAckAlertDialog(skill, alert) {
    openModal({
      operation: TOOLS.alertsAck,
      title: 'Acknowledge Alert · ' + alert.alert_id,
      submitLabel: 'Acknowledge alert',
      buildFields: root => {
        const noteIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Document remediation steps taken…', 'data-field': 'resolution_note' });
        const verSel = el('select', { 'data-field': 'remediated_version_id' }, el('option', { value: '' }, 'None'));
        for (const v of skill.versions) {
          verSel.append(el('option', { value: v.version_id }, v.version_id + (v.version_id === skill.production_version_id ? ' (current production)' : '')));
        }
        verSel.value = skill.production_version_id;
        root.append(
          el('p', {}, alert.summary),
          el('label', { class: 'field' }, el('span', {}, 'Resolution note *'), noteIn),
          el('label', { class: 'field' }, el('span', {}, 'Remediated version (optional)'), verSel)
        );
        return () => {
          const out = { alert_id: alert.alert_id, resolution_note: noteIn.value.trim() };
          if (verSel.value) out.remediated_version_id = verSel.value;
          return out;
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.alertsAck, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refreshAll();
        showStatus('Acknowledged alert ' + alert.alert_id + '.');
      },
    });
  }

  async function loadWorkspaceState(probe = null) {
    if (!probe) tools = (await request('/api/tools')).tools || [];
    const [skillsRes, polRes, alertsRes] = await Promise.all([
      call(TOOLS.skillsList, {}),
      probe || call(TOOLS.policyGet, {}),
      call(TOOLS.alertsList, {}),
    ]);
    skills = skillsRes.skills || [];
    policy = polRes.policy;
    alerts = alertsRes.alerts || [];
    version = alertsRes.version;
    const consistent = [skillsRes, polRes].every(r => sameVersion(r.version, version));
    if (!consistent || !sameVersion(loadedVersion, version)) {
      skillDetailCache.clear();
      detailJobs.clear();
    }
    loadedVersion = consistent ? version : null;
  }

  async function renderCurrentRoute() {
    const ticket = ++renderTicket;
    showStatus('');
    renderHeader();
    if (route.view === 'skill') await renderSkillDetailView(ticket);
    else if (route.view === 'alerts') await renderAlertsView();
    else if (route.view === 'policy') await renderPolicyView();
    else if (route.view === 'notfound') renderNotFoundView();
    else await renderGalleryView(ticket);
  }

  const sameVersion = (a, b) => a != null && JSON.stringify(a) === JSON.stringify(b);

  // One small read tells whether anything changed since the lists were loaded; reload only then.
  async function syncAndRender() {
    const asked = route;
    ++renderTicket; // stops the previous page's remaining image loads, which would delay this one
    const probe = await call(TOOLS.policyGet, {});
    if (asked !== route) return; // a newer navigation has taken over
    if (!sameVersion(loadedVersion, probe.version)) await loadWorkspaceState(probe);
    if (asked !== route) return;
    await renderCurrentRoute();
  }

  async function refreshAll() {
    await loadWorkspaceState();
    await renderCurrentRoute();
  }

  window.addEventListener('popstate', () => {
    route = parseRoute();
    window.scrollTo(0, 0);
    syncAndRender().catch(showError);
  });

  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname + location.search);
      csrf = (await request('/session', 'POST', { token })).csrf;
    } else {
      csrf = (await request('/session')).csrf;
    }
    await refreshAll();
  } catch (err) {
    showError(err);
  }
}

startLoopVault();
