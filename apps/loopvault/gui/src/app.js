import { el, date, download } from '/shared/client.js';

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

// Amounts keep their decimals: a rounded value could look inside a limit it breaks.
const pct = v => Number((Number(v || 0) * 100).toFixed(2)) + '%';
const fmtUsd = v => '$' + Number(v || 0).toFixed(Number.isInteger(Number(v || 0)) ? 0 : 2) + '/mo';
// Dates are shown in the account's own time zone, whatever the browser is set to.
const TIME_ZONE = 'America/Los_Angeles';
const day = v => date(v, { year: 'numeric', timeZone: TIME_ZONE });
const moment = v => date(v, { year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TIME_ZONE });
const complianceLabel = status => (status === 'compliant' ? 'Compliant' : 'Non-compliant');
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
  let searchTimer = null;
  let toastTimer = null;
  let scrollSaveTimer = null;
  let suppressScrollSaveUntil = 0;
  let navSeq = 1;
  let currentNavId = (history.state && typeof history.state === 'object' && Number.isFinite(history.state.navId)) ? history.state.navId : navSeq;
  let lastPointerPos = null;
  let modalOpenPos = null;
  let modalInteracted = false;
  let modalClosePos = null;
  let modalOpenerEl = null;
  let modalOpenerKey = '';
  let openingAsyncModal = false;
  const skillDetailCache = new Map(); // skillId -> skill object
  const chartCache = new Map(); // `${skillId}:${assetId}` -> { url, bytes, mime, filename }
  const detailJobs = new Map(); // skillId -> running skills.get request

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const nearPoint = (ev, pos, radius = 64) => {
    if (!pos) return false;
    const x = Number(ev.clientX || 0);
    const y = Number(ev.clientY || 0);
    if (!x && !y) return false;
    return Math.hypot(x - pos.x, y - pos.y) <= radius;
  };

  function capturePointer(ev) {
    const x = Number(ev.clientX || 0);
    const y = Number(ev.clientY || 0);
    if (x || y) lastPointerPos = { x, y, t: Date.now() };
  }

  document.addEventListener('pointerdown', capturePointer, true);
  document.addEventListener('mousedown', capturePointer, true);

  function saveNavState(scrollY = window.scrollY) {
    const prev = history.state && typeof history.state === 'object' ? history.state : {};
    history.replaceState(
      { ...prev, navId: currentNavId, scrollY: Math.max(0, Math.round(Number(scrollY) || 0)) },
      '',
      location.pathname + location.search + location.hash
    );
  }

  window.addEventListener('scroll', () => {
    if (Date.now() < suppressScrollSaveUntil) return;
    clearTimeout(scrollSaveTimer);
    scrollSaveTimer = setTimeout(() => {
      if (Date.now() >= suppressScrollSaveUntil) saveNavState(window.scrollY);
    }, 80);
  }, { passive: true });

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
    let r;
    try {
      r = await fetch(url, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
        ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}),
      });
    } catch (_) {
      throw Object.assign(Error('Cannot connect to LoopVault. Check your connection and try again.'), { code: 'network_error' });
    }
    let out = {};
    try {
      out = await r.json();
    } catch (_) {
      out = {};
    }
    if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), { code: 'http_' + r.status });
    return out;
  }

  function friendlySchemaError(msg) {
    if (/projected_monthly_cost_usd/i.test(msg)) return 'Projected monthly cost must be 0 or greater.';
    if (/rule_summary/i.test(msg)) return 'Rule summary must be 600 characters or fewer.';
    if (/resolution_note/i.test(msg)) return 'Resolution note must be 600 characters or fewer.';
    if (/\bevidence\b/i.test(msg)) return 'Rejection evidence must be 600 characters or fewer.';
    if (/\breason\b/i.test(msg)) return 'Reason must be 600 characters or fewer.';
    if (/\bnote\b/i.test(msg)) return 'Approval note must be 600 characters or fewer.';
    if (/tool_scopes/i.test(msg)) return 'Each tool scope must be 80 characters or fewer.';
    if (/rule_tags/i.test(msg)) return 'Each rule tag must be 60 characters or fewer.';
    return 'Please check the entered values and try again.';
  }

  async function call(name, args = {}) {
    const r = await request('/api/call', 'POST', { name, arguments: args });
    if (!['ok', 'committed', 'ready'].includes(r.status)) {
      let msg = r.message || '';
      if (/inputSchema|additionalProperties|does not match|must be <=|must be >=|must NOT have more than/i.test(msg)) {
        msg = friendlySchemaError(msg);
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
  const toastEl = el('div', { class: 'lv-toast', role: 'status', 'aria-live': 'polite', hidden: true });
  const policyChip = el('span', { class: 'policy-chip' }, 'Loading standing policy…');
  const refreshBtn = el('button', {
    type: 'button',
    class: 'btn btn-sm',
    'data-focus-key': 'header-refresh',
    onclick: () => refreshAll({ toastMessage: 'Workspace refreshed.' }).catch(err => showError(err, { toast: true })),
  }, 'Refresh');
  const topNavEl = el('nav', { class: 'top-nav', 'aria-label': 'Primary navigation' });
  const headerRightEl = el('div', { class: 'header-right' }, policyChip, refreshBtn);
  const mainEl = el('main', { class: 'page-main', id: 'page-main' });

  const dialog = el('dialog', { 'aria-label': 'LoopVault operation' });
  const form = el('form', { novalidate: true });
  const formTitle = el('h2', {});
  const fieldsEl = el('div', { class: 'fields' });
  const formErrorEl = el('p', { role: 'alert', class: 'form-error' });
  const cancelBtn = el('button', { type: 'button', class: 'btn', onclick: () => closeModalSafely() }, 'Cancel');
  const submitBtn = el('button', { type: 'submit', class: 'btn btn-coral' }, 'Confirm');
  form.append(formTitle, fieldsEl, formErrorEl, el('div', { class: 'form-actions' }, cancelBtn, submitBtn));
  dialog.append(form);

  function markModalInteracted() { modalInteracted = true; }
  dialog.addEventListener('keydown', markModalInteracted, true);
  dialog.addEventListener('input', markModalInteracted, true);
  dialog.addEventListener('change', markModalInteracted, true);
  for (const evtName of ['pointerdown', 'mousedown', 'click']) {
    dialog.addEventListener(evtName, ev => {
      if (!modalInteracted && modalOpenPos && Date.now() - modalOpenPos.t < 650 && nearPoint(ev, modalOpenPos, 64)) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (evtName === 'pointerdown' || evtName === 'mousedown') modalInteracted = true;
    }, true);
    document.addEventListener(evtName, ev => {
      if (!dialog.open && !document.querySelector('dialog.media-preview[open]') && modalClosePos && Date.now() - modalClosePos.t < 800 && nearPoint(ev, modalClosePos, 64)) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);
  }

  function restoreModalFocus() {
    const key = modalOpenerKey;
    const opener = modalOpenerEl;
    modalOpenerEl = null;
    modalOpenerKey = '';
    if (opener && opener.isConnected) {
      opener.focus({ preventScroll: true });
      return;
    }
    if (key) {
      const target = document.querySelector('[data-focus-key="' + CSS.escape(key) + '"]');
      if (target) target.focus({ preventScroll: true });
    }
  }

  function closeModalSafely(pos = null) {
    const base = pos || (lastPointerPos && Date.now() - lastPointerPos.t < 400 ? lastPointerPos : null);
    modalClosePos = base ? { x: base.x, y: base.y, t: Date.now() } : null;
    if (dialog.open) dialog.close();
    restoreModalFocus();
  }

  dialog.addEventListener('cancel', () => {
    modalClosePos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { ...lastPointerPos } : null;
    queueMicrotask(restoreModalFocus);
  });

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

  document.querySelector('#app').replaceChildren(headerEl, mainEl, footerEl, dialog, toastEl);

  function showToast(msg, { error = false } = {}) {
    clearTimeout(toastTimer);
    if (!msg) {
      toastEl.textContent = '';
      delete toastEl.dataset.error;
      toastEl.hidden = true;
      return;
    }
    toastEl.textContent = msg;
    if (error) toastEl.dataset.error = 'true';
    else delete toastEl.dataset.error;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4500);
  }

  function showStatus(msg, { toast = false } = {}) {
    statusEl.textContent = msg;
    delete statusEl.dataset.error;
    if (toast && msg) showToast(msg, { error: false });
  }
  function showError(err, { toast = true } = {}) {
    const msg = err?.message || String(err);
    statusEl.textContent = msg;
    statusEl.dataset.error = 'true';
    if (toast && msg) showToast(msg, { error: true });
  }

  function navigate(url, { replace = false, fromSearch = false } = {}) {
    clearTimeout(searchTimer);
    clearTimeout(scrollSaveTimer);
    if (!replace) saveNavState(window.scrollY);
    suppressScrollSaveUntil = Date.now() + 250;
    if (replace) {
      history.replaceState(
        { navId: currentNavId, scrollY: Math.max(0, Math.round(window.scrollY)) },
        '',
        url
      );
    } else if (location.pathname + location.search !== url) {
      currentNavId = ++navSeq;
      history.pushState({ navId: currentNavId, scrollY: 0 }, '', url);
    }
    route = parseRoute();
    const restoreScrollY = replace ? null : 0;
    // Moving to another page reads the workspace again, so changes made elsewhere show up.
    (replace ? renderCurrentRoute({ restoreScrollY, fromSearch }) : syncAndRender({ restoreScrollY, fromSearch })).catch(err => {
      renderMessageView({
        title: err?.code === 'network_error' ? 'Cannot connect to LoopVault' : 'Could not load this page',
        text: err?.message || String(err),
        retry: true,
      });
      showError(err, { toast: true });
    });
  }

  function openPreviewModal(title, entry) {
    if (document.querySelector('dialog.media-preview[open]')) return;
    const opener = document.activeElement;
    const previewOpenPos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { x: lastPointerPos.x, y: lastPointerPos.y, t: Date.now() } : null;
    let previewInteracted = false;
    const closePreview = () => {
      const base = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? lastPointerPos : null;
      modalClosePos = base ? { x: base.x, y: base.y, t: Date.now() } : null;
      dlg.close();
    };
    const dlg = el(
      'dialog',
      { class: 'media-preview', 'aria-label': title },
      el('h2', {}, title),
      el('img', { src: entry.url, alt: title }),
      el(
        'div',
        { class: 'form-actions' },
        el('button', { type: 'button', class: 'btn', onclick: () => download(entry.filename, entry.mime, entry.bytes) }, 'Download PNG'),
        el('button', { type: 'button', class: 'btn btn-coral', onclick: closePreview }, 'Close preview')
      )
    );
    dlg.addEventListener('keydown', () => { previewInteracted = true; }, true);
    for (const evtName of ['pointerdown', 'mousedown', 'click']) {
      dlg.addEventListener(evtName, ev => {
        if (!previewInteracted && previewOpenPos && Date.now() - previewOpenPos.t < 650 && nearPoint(ev, previewOpenPos, 64)) {
          ev.preventDefault();
          ev.stopPropagation();
          return;
        }
        if (evtName === 'pointerdown' || evtName === 'mousedown') previewInteracted = true;
      }, true);
    }
    dlg.addEventListener('close', () => {
      dlg.remove();
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    });
    document.body.append(dlg);
    dlg.showModal();
  }

  // Text typed in a dialog, or a plain message when blank or over the schema limit.
  function typed(input, label, maxLen = 600) {
    const value = input.value.trim();
    if (!value) throw Object.assign(Error(label + ' cannot be blank.'), { code: 'invalid_arguments' });
    if (maxLen && value.length > maxLen) {
      throw Object.assign(Error(label + ' must be ' + maxLen + ' characters or fewer (currently ' + value.length + ').'), { code: 'invalid_arguments' });
    }
    return value;
  }

  function openModal({ operation, title, submitLabel, buildFields, onSubmit, canSubmit = true, openerEl = null, openerKey = '', openPos = null }) {
    if (dialog.open) return; // a second quick click must not rebuild the dialog that is already open
    modalOpenerEl = openerEl || (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    modalOpenerKey = openerKey || modalOpenerEl?.dataset?.focusKey || '';
    const baseOpen = openPos || (lastPointerPos && Date.now() - lastPointerPos.t < 400 ? lastPointerPos : null);
    modalOpenPos = baseOpen ? { x: baseOpen.x, y: baseOpen.y, t: Date.now() } : null;
    modalInteracted = false;
    dialog.dataset.operation = operation;
    formTitle.textContent = title;
    submitBtn.textContent = submitLabel;
    submitBtn.hidden = !canSubmit;
    formErrorEl.textContent = '';
    delete formErrorEl.dataset.code;
    fieldsEl.replaceChildren();
    const readValues = buildFields(fieldsEl);
    let openedVersion = structuredClone(version);
    let pendingWrite = null;

    form.onsubmit = async ev => {
      ev.preventDefault();
      if (busy || !canSubmit) return;
      const submitTapPos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { ...lastPointerPos } : null;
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
        closeModalSafely(submitTapPos);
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

    if (policyChip.parentNode !== headerRightEl) headerRightEl.prepend(policyChip);
    if (refreshBtn.parentNode !== headerRightEl) headerRightEl.append(refreshBtn);
  }

  // Whether production meets the policy and whether alerts are open are separate facts: show both.
  function complianceCues(s) {
    return [
      s.open_alerts_count > 0 ? el('span', { class: 'cue cue-danger' }, plural(s.open_alerts_count, 'open alert')) : null,
      el('span', { class: s.compliance_status === 'compliant' ? 'cue cue-ok' : 'cue cue-warn' }, complianceLabel(s.compliance_status)),
    ];
  }

  // The policy's own verdict in words. The backend decides; this only adds the numbers behind it.
  function explainViolation(code, v) {
    const es = v.eval_summary || {};
    return {
      budget_exceeded: 'Cost of ' + fmtUsd(v.projected_monthly_cost_usd) + ' is over the ' + fmtUsd(policy?.max_monthly_budget_usd) + ' cap.',
      unauthorized_write_scope: 'Its tool scopes include a write permission the policy does not allow (scopes: ' + (v.tool_scopes || []).join(', ') + ').',
      holdout_below_threshold: 'Holdout pass rate of ' + pct(es.holdout_pass_rate) + ' is below the ' + pct(policy?.min_holdout_pass_rate) + ' minimum.',
      goodhart_overfit: 'Gap of ' + pct(es.dev_pass_rate - es.holdout_pass_rate) + ' between dev and holdout is over the ' + pct(policy?.max_goodhart_gap) + ' maximum.',
    }[code] || labelize(code) + '.';
  }

  function alertFacts(al) {
    return el('div', { class: 'note-line' }, labelize(al.severity) + ' severity · ' + labelize(al.metric) + ' measured ' + al.observed_value + ', threshold ' + al.threshold + ' · Raised ' + moment(al.created_at));
  }
  function alertOutcome(al) {
    if (al.status === 'open') return null;
    return el('div', { class: 'note-line' }, 'Resolution: ' + al.resolution_note + (al.remediated_version_id ? ' · Fixed by version ' + al.remediated_version_id : '') + ' · Acknowledged ' + moment(al.acknowledged_at));
  }

  function buildSkillCard(s, detail, thumbSlot) {
    const href = '/skills/' + encodeURIComponent(s.id);
    const prodVer = detail?.versions?.find(v => v.version_id === s.production_version_id);
    const scopes = prodVer?.tool_scopes || [];
    const hasNewerVersion = s.latest_version_id !== s.production_version_id;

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
        hasNewerVersion ? el('span', { class: 'cue cue-coral' }, 'Latest ' + s.latest_version_id) : null,
        ...complianceCues(s),
        s.auto_run ? el('span', { class: 'cue' }, 'Auto-run') : null,
        prodVer ? el('span', { class: 'cue' }, fmtUsd(prodVer.projected_monthly_cost_usd)) : null
      ),
      el(
        'div',
        { class: 'skill-card-foot' },
        el('small', {}, scopes.slice(0, 2).join(' · ') + (scopes.length > 2 ? ' · +' + (scopes.length - 2) + ' more' : '') || 'Personal skill'),
        el('span', { class: 'inspect-link' }, 'Inspect details →')
      )
    );
  }

  // ─── VIEW 1: n8n-style Discovery Gallery (/) ────────────────────────────
  async function renderGalleryView(ticket, onDomReady = null, { fromSearch = false, detailSearchDone = false, detailSearchFailed = false } = {}) {
    document.title = 'LoopVault · Automation Skill Discovery Gallery';
    const q = (route.q || '').trim().toLowerCase();
    const filter = route.filter || 'all';
    let hadLoadError = Boolean(detailSearchFailed);

    // Cards show at once and their details fill in below. A search also looks in descriptions,
    // so while some are still loading it shows the matches so far and adds the rest afterwards.
    const searchPending = !detailSearchDone && Boolean(q) && skills.some(s => !skillDetailCache.has(s.id));
    const findShown = () => skills.filter(s => {
      if (filter === 'attention' && s.compliance_status === 'compliant' && s.open_alerts_count === 0) return false;
      if (filter === 'compliant' && s.compliance_status !== 'compliant') return false;
      if (filter === 'auto_run' && !s.auto_run) return false;
      if (filter === 'alerts' && s.open_alerts_count === 0) return false;
      if (q) {
        const det = skillDetailCache.get(s.id);
        const hay = (s.id + ' ' + s.name + ' ' + s.production_version_id + ' ' + s.latest_version_id + ' ' + complianceLabel(s.compliance_status) + ' ' + (det?.description || '') + ' ' + (det?.versions || []).map(v => v.version_id + ' ' + v.tool_scopes.join(' ')).join(' ')).toLowerCase();
        if (!hay.includes(q) && !hay.replace('non-compliant', 'non compliant').includes(q)) return false;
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
    searchIn.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => navigate(galleryUrl(filter, searchIn.value.trim()), { replace: true, fromSearch: true }), 180);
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
          'data-focus-key': 'lv-filter-' + fid,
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
    const featuredSkill = shown[0] || null;
    let featuredDetail = null;
    if (featuredSkill) {
      try {
        featuredDetail = await loadSkillDetail(featuredSkill.id);
      } catch (err) {
        if (ticket !== renderTicket) return;
        hadLoadError = true;
        showError(err, { toast: true });
      }
    }
    if (ticket !== renderTicket) return;
    const featuredMedia = el('div', { class: 'featured-media' }, el('small', {}, featuredDetail?.asset_ids?.length ? 'Loading live telemetry…' : 'No telemetry charts'));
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
              ...complianceCues(featuredSkill),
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
      const slot = el('div', { class: 'skill-card-thumb' }, el('small', {}, s.asset_ids?.length ? 'Telemetry preview…' : 'No telemetry charts'));
      const card = buildSkillCard(s, det, slot);
      grid.append(card);
      cardJobs.push({ skill: s, card, slot, filled: Boolean(det) });
    }

    const emptyNotice = !shown.length
      ? searchPending
        ? el('div', { class: 'panel-card' }, el('p', {}, 'Searching skill descriptions…'))
        : detailSearchFailed
          ? el('div', { class: 'panel-card' }, el('h3', {}, 'Could not search all skill descriptions'), el('p', {}, 'Some skill details could not be loaded while offline. Reconnect and try again, or clear your search query.'), el('button', { type: 'button', class: 'btn btn-coral', onclick: () => navigate('/') }, 'Show all skills'))
          : el('div', { class: 'panel-card' }, el('h3', {}, 'No matching automation skills'), el('p', {}, 'Clear your search query or switch filters to see all governed skills.'), el('button', { type: 'button', class: 'btn btn-coral', onclick: () => navigate('/') }, 'Show all skills'))
      : null;

    // This page is drawn again while someone types, so keep their text, cursor and focus.
    const oldSearch = fromSearch && document.activeElement?.matches('.hero-search') ? document.activeElement : null;
    const caret = oldSearch ? [oldSearch.selectionStart, oldSearch.selectionEnd] : null;
    const activeFocusKey = !oldSearch && mainEl.contains(document.activeElement) ? (document.activeElement?.dataset?.focusKey || '') : '';
    if (oldSearch && oldSearch.value !== searchIn.value) {
      const sameTrimmed = oldSearch.value.trim() === searchIn.value.trim();
      searchIn.value = oldSearch.value;
      if (!sameTrimmed) searchIn.dispatchEvent(new Event('input'));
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
    } else if (activeFocusKey) {
      mainEl.querySelector('[data-focus-key="' + CSS.escape(activeFocusKey) + '"]')?.focus({ preventScroll: true });
    }
    if (onDomReady) onDomReady();

    if (searchPending) {
      const settled = await Promise.allSettled(skills.map(s => loadSkillDetail(s.id)));
      if (ticket !== renderTicket) return;
      const firstErr = settled.find(r => r.status === 'rejected');
      if (firstErr) {
        hadLoadError = true;
        showError(firstErr.reason, { toast: true });
      }
      if (!shown.length || findShown().length !== shown.length) {
        return renderGalleryView(ticket, null, { fromSearch, detailSearchDone: true, detailSearchFailed: Boolean(firstErr) });
      }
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
        hadLoadError = true;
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
        } catch (_) {
          hadLoadError = true;
        }
      })());
    }
    allThumbPromises.push(worker(), worker());
    await Promise.all(allThumbPromises);
    if (ticket !== renderTicket) return;
    if (!hadLoadError) {
      showStatus('Connected · ' + plural(skills.length, 'skill') + ' · ' + plural(alerts.filter(a => a.status === 'open').length, 'open alert'));
    }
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
  async function renderSkillDetailView(ticket, onDomReady = null) {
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
        renderMessageView({
          title: err.code === 'network_error' ? 'Cannot connect to LoopVault' : 'Could not load this skill',
          text: err.message || 'The request failed.',
          retry: true,
        });
      }
      if (onDomReady) onDomReady();
      return;
    }
    if (ticket !== renderTicket) return;
    version = detailRes.version;
    const skill = detailRes.skill;
    const pendingApprovals = detailRes.pending_approvals || [];
    const versionReviews = detailRes.version_reviews || [];
    const deployments = detailRes.deployments || [];
    skillDetailCache.set(skill.id, skill);
    const lineage = lineageRes;
    const skillAlerts = alerts.filter(a => a.skill_id === skill.id);
    const openAlerts = skillAlerts.filter(a => a.status === 'open');

    document.title = skill.name + ' · LoopVault';

    const topActions = el('div', { class: 'detail-actions' });
    if (hasTool(TOOLS.createCandidate)) {
      topActions.append(el('button', { type: 'button', class: 'btn btn-coral', 'data-focus-key': 'skill-new-candidate', onclick: () => openCreateCandidateDialog(skill) }, 'New candidate'));
    }
    if (hasTool(TOOLS.deployRollback)) {
      topActions.append(el('button', { type: 'button', class: 'btn', 'data-focus-key': 'skill-rollback', onclick: () => openRollbackDialog(skill, lineage).catch(showError) }, 'Rollback production'));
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
          openAlerts.length ? el('span', { class: 'cue cue-danger' }, openAlerts.length + ' open regression alert' + (openAlerts.length === 1 ? '' : 's')) : el('span', { class: 'cue cue-ok' }, 'Zero open alerts'),
          el('span', { class: skill.compliance_status === 'compliant' ? 'cue cue-ok' : 'cue cue-warn' }, complianceLabel(skill.compliance_status))
        )
      ),
      topActions
    );

    // Production can stop meeting the policy without being changed itself: say why and what to do.
    const prodVersion = skill.versions.find(v => v.version_id === skill.production_version_id);
    const complianceSection = skill.compliance_status === 'compliant' ? null : el(
      'section',
      { class: 'alert-banner', 'aria-label': 'Production does not meet the policy', 'data-compliance-reasons': '' },
      el('h2', {}, 'Production version ' + skill.production_version_id + ' does not meet the workspace policy'),
      ...(skill.production_violations || []).map(code => el('div', {}, explainViolation(code, prodVersion))),
      el('div', { class: 'note-line' }, 'Policy last changed ' + moment(policy?.updated_at) + '. This version keeps running until you roll back, promote a version that meets the policy, or request an approval.')
    );

    // Alerts section (if any alerts exist for this skill)
    let alertsSection = null;
    if (skillAlerts.length) {
      const box = el('section', { class: openAlerts.length ? 'alert-banner' : 'panel-card', 'aria-label': 'Regression alerts' });
      box.append(el('h2', {}, 'Production Regression Alerts (' + skillAlerts.length + ')'));
      for (const al of skillAlerts) {
        const alBtns = el('div', { class: 'detail-actions' });
        const stillRunning = al.version_id === skill.production_version_id;
        if (al.status === 'open' && stillRunning && hasTool(TOOLS.deployRollback)) {
          alBtns.append(el('button', { type: 'button', class: 'btn btn-sm btn-danger', 'data-focus-key': 'lv-alert-' + al.alert_id + '-rollback', onclick: () => openRollbackDialog(skill, lineage, al.alert_id).catch(showError) }, 'Rollback for alert'));
        }
        if (al.status === 'open' && hasTool(TOOLS.alertsAck)) {
          alBtns.append(el('button', { type: 'button', class: 'btn btn-sm', 'data-focus-key': 'lv-alert-' + al.alert_id + '-ack', onclick: () => openAckAlertDialog(skill, al) }, 'Acknowledge alert'));
        }
        box.append(
          el(
            'div',
            { class: 'alert-item', 'data-alert-id': al.alert_id },
            el(
              'div',
              {},
              el('strong', {}, labelize(al.status) + ' · version ' + al.version_id),
              el('div', {}, al.summary),
              alertFacts(al),
              al.status === 'open' && !stillRunning ? el('div', { class: 'note-line' }, 'Version ' + al.version_id + ' is no longer in production. Acknowledge the alert to close it.') : null,
              alertOutcome(al)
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
      skill.asset_ids?.length ? telemetryGrid : el('p', {}, 'No charts have been added for this skill.')
    );

    // Version lineage & policy hard-gate panel
    const inspectorBox = el('div', { class: 'inspector-box', id: 'version-inspector' });
    const versionListEl = el('div', { class: 'version-list' });
    const versionsDesc = [...(skill.versions || [])].reverse();

    // The result opens directly under the version it belongs to.
    function showInspector(v, ...nodes) {
      const box = document.querySelector('#version-inspector') || inspectorBox;
      box.replaceChildren(...nodes.filter(Boolean));
      document.querySelector('.version-row[data-version-id="' + CSS.escape(v.version_id) + '"]')?.after(box);
      box.scrollIntoView({ block: 'nearest' });
    }

    async function inspectEvalReport(v) {
      let r;
      try {
        r = (await call(TOOLS.evalGetReport, { skill_id: skill.id, version_id: v.version_id })).report;
      } catch (err) {
        if (err.code !== 'not_found') throw err;
        const text = 'Version ' + v.version_id + ' has no evaluation report yet.' + (hasTool(TOOLS.evalRun) ? ' Press “Run eval” to create one.' : '');
        showInspector(v, el('strong', {}, 'Evaluation Report · ' + v.version_id), el('div', {}, text));
        showStatus(text);
        return;
      }
      const failed = r.failed_case_ids || [];
      showInspector(v,
        el('strong', {}, 'Evaluation Report · ' + v.version_id),
        el('div', { class: 'cue-row' },
          el('span', { class: 'cue cue-blue' }, 'Dev pass: ' + pct(r.dev_pass_rate)),
          el('span', { class: r.holdout_pass_rate >= (policy?.min_holdout_pass_rate ?? 0) ? 'cue cue-ok' : 'cue cue-danger' }, 'Holdout pass: ' + pct(r.holdout_pass_rate) + ' (minimum ' + pct(policy?.min_holdout_pass_rate) + ')'),
          el('span', { class: r.goodhart_gap <= (policy?.max_goodhart_gap ?? 1) ? 'cue' : 'cue cue-danger' }, 'Goodhart gap: ' + pct(r.goodhart_gap) + ' (maximum ' + pct(policy?.max_goodhart_gap) + ')'),
          el('span', { class: 'cue' }, 'Critical alert recall: ' + pct(r.critical_alert_recall)),
          el('span', { class: 'cue' }, 'Cost: ' + fmtUsd(r.projected_monthly_cost_usd))
        ),
        el('div', { 'data-failed-cases': String(failed.length) }, failed.length ? plural(failed.length, 'failed test case') + ': ' + failed.join(', ') : 'No failed test cases are listed in this report.'),
        el('div', { class: 'note-line' }, 'Evaluated ' + moment(r.ran_at))
      );
      showStatus('Loaded the evaluation report for ' + v.version_id + '.');
    }

    async function inspectPolicyCheck(v) {
      const res = await call(TOOLS.policyCheck, { skill_id: skill.id, version_id: v.version_id });
      const viols = res.violations || [];
      showInspector(v,
        el('strong', {}, 'Policy Gate Check · ' + v.version_id + ' — ' + (res.allowed ? 'ALLOWED' : 'BLOCKED')),
        el(
          'div',
          { class: 'cue-row' },
          el('span', { class: res.allowed ? 'cue cue-ok' : 'cue cue-danger' }, res.allowed ? 'COMPLIANT' : 'BLOCKED'),
          ...viols.map(code => el('span', { class: 'cue cue-danger' }, labelize(code)))
        ),
        ...(res.allowed ? [el('div', {}, 'All standing budget, scope, holdout, and Goodhart checks pass.')] : viols.map(code => el('div', {}, explainViolation(code, v))))
      );
      showStatus('Policy check for ' + v.version_id + ': ' + (res.allowed ? 'ALLOWED' : 'BLOCKED (' + viols.map(labelize).join(', ') + ')'));
    }

    const latestId = skill.versions[skill.versions.length - 1]?.version_id;
    for (const v of versionsDesc) {
      const isProd = v.version_id === skill.production_version_id;
      const approval = pendingApprovals.findLast(a => a.version_id === v.version_id); // the newest request
      const review = versionReviews.find(r => r.version_id === v.version_id);
      const isPending = Boolean(approval);
      const isRejected = review?.status === 'rejected_regression';
      const lastRelease = deployments.findLast(d => d.from_version_id === v.version_id || d.to_version_id === v.version_id);
      const wasRolledBack = !isProd && lastRelease?.action === 'rollback' && lastRelease.from_version_id === v.version_id;
      const statusCls = isProd ? ' is-prod' : isPending ? ' is-pending' : isRejected ? ' is-rejected' : '';
      const vActions = el('div', { class: 'version-actions' });

      if (hasTool(TOOLS.evalGetReport)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm', 'data-focus-key': 'lv-ver-' + v.version_id + '-report', onclick: () => inspectEvalReport(v).catch(showError) }, 'Eval report'));
      }
      if (hasTool(TOOLS.policyCheck)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm', 'data-focus-key': 'lv-ver-' + v.version_id + '-policy', onclick: () => inspectPolicyCheck(v).catch(showError) }, 'Check policy'));
      }
      if (hasTool(TOOLS.evalRun)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm', 'data-focus-key': 'lv-ver-' + v.version_id + '-eval', onclick: () => openRunEvalDialog(skill, v, inspectEvalReport) }, 'Run eval'));
      }
      if (!isProd && hasTool(TOOLS.deployPromote)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm btn-coral', 'data-focus-key': 'lv-ver-' + v.version_id + '-promote', onclick: () => openPromoteDialog(skill, v).catch(showError) }, 'Promote'));
      }
      // Production needs an approval only when it no longer meets the policy.
      if ((!isProd || skill.compliance_status !== 'compliant') && hasTool(TOOLS.deployApproval)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm', 'data-focus-key': 'lv-ver-' + v.version_id + '-approve', onclick: () => openApprovalDialog(skill, v) }, 'Request approval'));
      }
      if (!isProd && hasTool(TOOLS.deployReject)) {
        vActions.append(el('button', { type: 'button', class: 'btn btn-sm btn-danger', 'data-focus-key': 'lv-ver-' + v.version_id + '-reject', onclick: () => openRejectDialog(skill, v) }, 'Mark rejected'));
      }

      // These can be true together, so each one is shown.
      const statusBadges = [
        isProd ? el('span', { class: 'cue cue-ok' }, 'Production') : null,
        isPending ? el('span', { class: 'cue cue-warn' }, 'Pending approval') : null,
        isRejected ? el('span', { class: 'cue cue-danger' }, 'Rejected regression') : null,
        wasRolledBack ? el('span', { class: 'cue cue-danger' }, 'Rolled back') : null,
      ].filter(Boolean);
      if (!statusBadges.length) statusBadges.push(el('span', { class: 'cue' }, v.version_id === latestId ? 'Candidate' : 'Historical'));

      const vBadges = el(
        'div',
        { class: 'cue-row' },
        ...statusBadges,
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
            approval?.note ? el('div', { class: 'note-line' }, 'Approval note: ' + approval.note + ' · Requested ' + moment(approval.requested_at)) : null,
            review?.evidence ? el('div', { class: 'note-line' }, 'Rejection evidence: ' + review.evidence + ' · Rejected ' + moment(review.reviewed_at)) : null,
            el('div', { class: 'note-line' }, 'Created ' + day(v.created_at))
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

    // Why production moved: every promotion and rollback with its reason, newest first.
    const historySection = el(
      'section',
      { class: 'panel-card', 'aria-label': 'Release history' },
      el('h2', {}, 'Release History (' + deployments.length + ')'),
      deployments.length ? null : el('p', {}, 'No promotions or rollbacks have been recorded for this skill.'),
      el('div', { class: 'version-list' }, [...deployments].reverse().map(d => {
        const cause = d.alert_id ? skillAlerts.find(a => a.alert_id === d.alert_id) : null;
        return el(
          'div',
          { class: 'release-item', 'data-release': d.action },
          el('strong', {}, (d.action === 'rollback' ? 'Rolled back from ' : 'Promoted from ') + d.from_version_id + ' to ' + d.to_version_id),
          el('div', {}, 'Reason: ' + d.reason),
          cause ? el('div', {}, 'Because of the alert: ' + cause.summary) : null,
          el('div', { class: 'note-line' }, moment(d.at))
        );
      }))
    );

    // Related skills 3-column strip (matching n8n workflow detail bottom strip)
    const others = skills.filter(s => s.id !== skill.id);
    const siblings = others.slice(0, 3);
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
      siblingGrid,
      others.length > siblings.length ? el('p', { class: 'more-link' }, 'Showing ' + siblings.length + ' of ' + others.length + ' other skills. ', el('a', { href: '/', onclick: ev => { ev.preventDefault(); navigate('/'); } }, 'See all skills')) : null
    );

    mainEl.replaceChildren(...[
      el('div', { class: 'status-bar' }, statusEl, el('span', {}, plural(skill.versions.length, 'version'))),
      headerSection,
      complianceSection,
      alertsSection,
      telemetrySection,
      versionsSection,
      historySection,
      relatedSection,
    ].filter(Boolean));
    if (onDomReady) onDomReady();

    // Load all telemetry PNGs via authorized loopvault.asset.read
    if (skill.asset_ids?.length && hasTool(TOOLS.assetRead)) {
      await Promise.all(skill.asset_ids.map(async assetId => {
        const card = el('div', { class: 'telemetry-card' }, el('small', {}, 'Loading telemetry chart…'));
        telemetryGrid.append(card);
        try {
          const entry = await loadChartAsset(skill.id, assetId);
          if (ticket !== renderTicket || !card.isConnected) return;
          // The picture's name in words; the download keeps the file name.
          const caption = labelize(entry.filename.replace(/\.[a-z]+$/i, '').replace('chart-' + skill.id + '-', '').replace(/-/g, '_'));
          card.replaceChildren(
            el('img', {
              src: entry.url,
              alt: skill.name + ' telemetry: ' + caption,
              onclick: () => openPreviewModal(skill.name + ' — ' + caption, entry),
            }),
            el(
              'div',
              { class: 'telemetry-foot' },
              el('span', {}, caption),
              el(
                'div',
                { class: 'detail-actions' },
                el('button', { type: 'button', class: 'btn btn-sm', onclick: () => openPreviewModal(skill.name + ' — ' + caption, entry) }, 'Enlarge chart'),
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
  async function renderAlertsView(onDomReady = null) {
    document.title = 'Regression Alerts · LoopVault';
    const bySkill = new Map(skills.map(s => [s.id, s]));
    const listEl = el('div', { class: 'version-list' });
    if (!alerts.length) {
      listEl.append(el('div', { class: 'panel-card' }, el('h3', {}, 'No regression alerts'), el('p', {}, 'No regression has been reported for any skill.')));
    } else {
      for (const al of alerts) {
        const sk = bySkill.get(al.skill_id);
        const href = '/skills/' + encodeURIComponent(al.skill_id);
        listEl.append(
          el(
            'div',
            { class: 'version-row' + (al.status === 'open' ? ' is-rejected' : ' is-prod'), 'data-alert-id': al.alert_id },
            el('div', { class: 'version-id-col' }, el('span', { class: 'version-id-tag' }, al.status === 'open' ? 'Open' : 'Closed'), el('small', {}, al.status === 'open' ? 'Needs action' : 'Acknowledged')),
            el('div', {}, el('strong', {}, (sk?.name || 'Skill') + ' (' + al.version_id + ')'), el('div', {}, al.summary), alertFacts(al), alertOutcome(al)),
            el('div', { class: 'version-actions' }, el('a', { href, class: 'btn btn-sm btn-coral', onclick: ev => { ev.preventDefault(); navigate(href); } }, al.status === 'open' ? 'Inspect & remediate →' : 'View skill →'))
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
    if (onDomReady) onDomReady();
    showStatus('Showing ' + plural(alerts.length, 'workspace alert') + '.');
  }

  // ─── VIEW 4: Standing Workspace Policy (/policy) ────────────────────────
  async function renderPolicyView(onDomReady = null) {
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
        el('h2', {}, 'Tool Scopes & Automatic Runs'),
        el('p', {}, el('strong', {}, 'Write scopes allowed: '), (p.allowed_write_scopes || []).join(', ') || 'None'),
        el('p', {}, el('strong', {}, 'Skills that run automatically: '), p.auto_run_requires_read_only ? 'may only use read scopes' : 'may also use the write scopes allowed above'),
        el('p', { class: 'note-line' }, 'Policy last changed ' + moment(p.updated_at))
      )
    );
    if (onDomReady) onDomReady();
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
        const scopesIn = el('input', { type: 'text', placeholder: 'Leave empty if it uses no tools', 'data-field': 'tool_scopes', value: (prod.tool_scopes || []).join(', ') });
        const tagsIn = el('input', { type: 'text', 'data-field': 'rule_tags', value: (prod.rule_tags || []).join(', ') });
        const costIn = el('input', { type: 'number', min: '0', step: 'any', required: true, 'data-field': 'projected_monthly_cost_usd', value: String(prod.projected_monthly_cost_usd) });

        root.append(
          el('label', { class: 'field' }, el('span', {}, 'Parent version *'), parentSel),
          el('label', { class: 'field' }, el('span', {}, 'Candidate version ID (optional)'), vidIn),
          el('label', { class: 'field' }, el('span', {}, 'Rule summary *'), sumIn),
          el('label', { class: 'field' }, el('span', {}, 'Tool scopes (comma-separated)'), scopesIn),
          el('label', { class: 'field' }, el('span', {}, 'Rule tags (comma-separated)'), tagsIn),
          el('label', { class: 'field' }, el('span', {}, 'Projected monthly cost (USD) *'), costIn)
        );
        const listOf = input => [...new Set(input.value.split(',').map(s => s.trim()).filter(Boolean))];
        return () => {
          const vid = vidIn.value.trim();
          if (vid && !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(vid)) throw Object.assign(Error('A version ID starts with a letter or number and can contain only letters, numbers, dots, dashes, underscores and colons.'), { code: 'invalid_arguments' });
          const summary = typed(sumIn, 'Rule summary', 600);
          const scopes = listOf(scopesIn);
          if (scopes.some(s => s.length > 80)) throw Object.assign(Error('Each tool scope must be 80 characters or fewer.'), { code: 'invalid_arguments' });
          const tags = listOf(tagsIn);
          if (tags.some(t => t.length > 60)) throw Object.assign(Error('Each rule tag must be 60 characters or fewer.'), { code: 'invalid_arguments' });
          if (costIn.validity?.badInput) {
            throw Object.assign(Error('Projected monthly cost must be a valid number 0 or greater.'), { code: 'invalid_arguments' });
          }
          const costRaw = costIn.value.trim();
          const cost = Number(costRaw);
          if (costRaw === '' || !Number.isFinite(cost) || cost < 0) {
            throw Object.assign(Error('Projected monthly cost must be 0 or greater.'), { code: 'invalid_arguments' });
          }
          const out = {
            skill_id: skill.id,
            parent_id: parentSel.value,
            rule_summary: summary,
            tool_scopes: scopes,
            rule_tags: tags,
            projected_monthly_cost_usd: cost,
          };
          if (vid) out.version_id = vid;
          return out;
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        const res = await call(TOOLS.createCandidate, { ...vals, expected_version: expectedVersion, request_id: requestId });
        skillDetailCache.delete(skill.id);
        await refreshAll();
        showStatus('Created immutable candidate ' + res.candidate.version_id + ' on ' + skill.name + '.', { toast: true });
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
        await call(TOOLS.evalRun, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refreshAll();
        if (onReportReady) await onReportReady(v).catch(() => {});
        showStatus('Evaluation of ' + v.version_id + ' finished. The new report is saved.', { toast: true });
      },
    });
  }

  async function openPromoteDialog(skill, v) {
    if (dialog.open || openingAsyncModal) return;
    openingAsyncModal = true;
    const startTicket = renderTicket;
    const openerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const openerKey = openerEl?.dataset?.focusKey || '';
    const openPos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { ...lastPointerPos } : null;
    try {
      const latestReport = async () => {
        try {
          return (await call(TOOLS.evalGetReport, { skill_id: skill.id, version_id: v.version_id })).report;
        } catch (err) {
          if (err.code === 'not_found') return null;
          throw err;
        }
      };
      const report = await latestReport();
      if (startTicket !== renderTicket || dialog.open) return;
      openModal({
        operation: TOOLS.deployPromote,
        title: 'Promote ' + v.version_id + ' to Production',
        submitLabel: 'Promote to production',
        canSubmit: Boolean(report),
        openerEl,
        openerKey,
        openPos,
        buildFields: root => {
          const reasonIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Justification for promoting this version…', 'data-field': 'reason' });
          root.append(
            el('p', {}, 'Promoting ' + skill.name + ' (' + v.version_id + ') enforces all standing workspace policy hard-gates.'),
            el('p', {}, report ? 'Evaluation used: ' + moment(report.ran_at) + ' · Dev ' + pct(report.dev_pass_rate) + ' · Holdout ' + pct(report.holdout_pass_rate) : 'This version has no evaluation report yet. Close this dialog and press “Run eval” first.'),
            ...(report ? [el('label', { class: 'field' }, el('span', {}, 'Promotion reason *'), reasonIn)] : [])
          );
          return () => ({ skill_id: skill.id, version_id: v.version_id, eval_report_id: report.report_id, reason: typed(reasonIn, 'Promotion reason', 600) });
        },
        onSubmit: async (vals, expectedVersion, requestId) => {
          await call(TOOLS.deployPromote, { ...vals, expected_version: expectedVersion, request_id: requestId });
          skillDetailCache.delete(skill.id);
          await refreshAll();
          showStatus('Promoted ' + v.version_id + ' to production on ' + skill.name + '.', { toast: true });
        },
      });
    } finally {
      openingAsyncModal = false;
    }
  }

  function openApprovalDialog(skill, v) {
    openModal({
      operation: TOOLS.deployApproval,
      title: 'Request Human Approval · ' + v.version_id,
      submitLabel: 'Submit approval request',
      buildFields: root => {
        const noteIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Explain why this version needs explicit owner approval…', 'data-field': 'note' });
        root.append(
          el('p', {}, 'Escalates ' + skill.name + ' (' + v.version_id + ') to the workspace owner. The production version does not change.'),
          el('label', { class: 'field' }, el('span', {}, 'Approval note *'), noteIn)
        );
        return () => ({ skill_id: skill.id, version_id: v.version_id, note: typed(noteIn, 'Approval note', 600) });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.deployApproval, { ...vals, expected_version: expectedVersion, request_id: requestId });
        skillDetailCache.delete(skill.id);
        await refreshAll();
        showStatus('Recorded pending approval for ' + v.version_id + '.', { toast: true });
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
          el('p', {}, 'Marks ' + skill.name + ' (' + v.version_id + ') as a rejected regression. The version stays in the history.'),
          el('label', { class: 'field' }, el('span', {}, 'Rejection evidence *'), evIn)
        );
        return () => ({ skill_id: skill.id, version_id: v.version_id, evidence: typed(evIn, 'Rejection evidence', 600) });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.deployReject, { ...vals, expected_version: expectedVersion, request_id: requestId });
        skillDetailCache.delete(skill.id);
        await refreshAll();
        showStatus('Marked ' + v.version_id + ' as rejected.', { toast: true });
      },
    });
  }

  async function openRollbackDialog(skill, lineage, prefillAlertId = '') {
    if (dialog.open || openingAsyncModal) return;
    openingAsyncModal = true;
    const startTicket = renderTicket;
    const openerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const openerKey = openerEl?.dataset?.focusKey || '';
    const openPos = lastPointerPos && Date.now() - lastPointerPos.t < 400 ? { ...lastPointerPos } : null;
    try {
      // Only earlier versions in production's own history can be chosen, and the policy check decides which.
      const ancestors = (lineage?.chain || []).slice(1);
      const checks = await Promise.all(ancestors.map(v => call(TOOLS.policyCheck, { skill_id: skill.id, version_id: v.version_id })));
      if (startTicket !== renderTicket || dialog.open) return;
      const canSubmit = checks.some(c => c.allowed);
      openModal({
        operation: TOOLS.deployRollback,
        title: 'Rollback Production · ' + skill.name,
        submitLabel: 'Rollback production',
        canSubmit,
        openerEl,
        openerKey,
        openPos,
        buildFields: root => {
          root.append(el('p', {}, 'Current production: ' + skill.production_version_id + '. You can go back to an earlier version in its history that meets the current policy.'));
          if (!canSubmit) {
            root.append(el('p', { 'data-no-target': '' }, ancestors.length
              ? 'None of the ' + plural(ancestors.length, 'earlier version') + ' meets the current policy. Create and promote a new candidate, or request an approval.'
              : 'This version has no earlier version to go back to.'));
          }
          const targetSel = el('select', { 'data-field': 'target_version_id', required: true });
          ancestors.forEach((v, i) => {
            const allowed = checks[i].allowed;
            targetSel.append(el('option', { value: v.version_id, disabled: !allowed }, v.version_id + ' · ' + fmtUsd(v.projected_monthly_cost_usd) + ' · critical recall ' + pct(v.eval_summary.critical_alert_recall) + (allowed ? '' : ' (not allowed: ' + checks[i].violations.map(labelize).join(', ').toLowerCase() + ')')));
          });
          const nearest = ancestors.find((v, i) => checks[i].allowed);
          if (nearest) targetSel.value = nearest.version_id;
          const openSkillAlerts = alerts.filter(a => a.skill_id === skill.id && a.status === 'open');
          const alertSel = el('select', { 'data-field': 'alert_id' }, el('option', { value: '' }, 'None (manual rollback)'));
          for (const al of openSkillAlerts) {
            alertSel.append(el('option', { value: al.alert_id }, al.version_id + ' — ' + (al.summary.length > 50 ? al.summary.slice(0, 50) + '…' : al.summary)));
          }
          if (prefillAlertId) alertSel.value = prefillAlertId;
          const reasonIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Reason for rolling back production…', 'data-field': 'reason' });
          if (canSubmit) root.append(
            el('label', { class: 'field' }, el('span', {}, 'Go back to version *'), targetSel),
            el('label', { class: 'field' }, el('span', {}, 'Linked regression alert (optional)'), alertSel),
            el('label', { class: 'field' }, el('span', {}, 'Rollback reason *'), reasonIn)
          );
          return () => {
            const out = { skill_id: skill.id, target_version_id: targetSel.value, reason: typed(reasonIn, 'Rollback reason', 600) };
            if (alertSel.value) out.alert_id = alertSel.value;
            return out;
          };
        },
        onSubmit: async (vals, expectedVersion, requestId) => {
          const res = await call(TOOLS.deployRollback, { ...vals, expected_version: expectedVersion, request_id: requestId });
          skillDetailCache.delete(skill.id);
          await refreshAll();
          showStatus('Rolled back ' + skill.name + ' to ' + res.production_version_id + '.', { toast: true });
        },
      });
    } finally {
      openingAsyncModal = false;
    }
  }

  function openAckAlertDialog(skill, alert) {
    openModal({
      operation: TOOLS.alertsAck,
      title: 'Acknowledge Alert · ' + skill.name + ' (' + alert.version_id + ')',
      submitLabel: 'Acknowledge alert',
      buildFields: root => {
        const noteIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Document remediation steps taken…', 'data-field': 'resolution_note' });
        const verSel = el('select', { 'data-field': 'remediated_version_id' }, el('option', { value: '' }, 'None'));
        // The version the alert is about cannot be its own fix.
        for (const v of skill.versions.filter(x => x.version_id !== alert.version_id)) {
          verSel.append(el('option', { value: v.version_id }, v.version_id + (v.version_id === skill.production_version_id ? ' (current production)' : '')));
        }
        verSel.value = skill.production_version_id === alert.version_id ? '' : skill.production_version_id;
        root.append(
          el('p', {}, alert.summary),
          el('label', { class: 'field' }, el('span', {}, 'Resolution note *'), noteIn),
          el('label', { class: 'field' }, el('span', {}, 'Remediated version (optional)'), verSel)
        );
        return () => {
          const out = { alert_id: alert.alert_id, resolution_note: typed(noteIn, 'Resolution note', 600) };
          if (verSel.value) out.remediated_version_id = verSel.value;
          return out;
        };
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.alertsAck, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refreshAll();
        showStatus('Acknowledged the alert on ' + skill.name + ' (' + alert.version_id + ').', { toast: true });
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

  async function renderCurrentRoute({ restoreScrollY = null, fromSearch = false } = {}) {
    const ticket = ++renderTicket;
    showStatus('');
    renderHeader();
    const onDomReady = () => {
      if (restoreScrollY !== null && Number.isFinite(restoreScrollY)) {
        suppressScrollSaveUntil = Date.now() + 250;
        window.scrollTo(0, restoreScrollY);
        requestAnimationFrame(() => window.scrollTo(0, restoreScrollY));
      }
    };
    if (route.view === 'skill') await renderSkillDetailView(ticket, onDomReady);
    else if (route.view === 'alerts') await renderAlertsView(onDomReady);
    else if (route.view === 'policy') await renderPolicyView(onDomReady);
    else if (route.view === 'notfound') {
      renderNotFoundView();
      onDomReady();
    } else await renderGalleryView(ticket, onDomReady, { fromSearch });
  }

  const sameVersion = (a, b) => a != null && JSON.stringify(a) === JSON.stringify(b);

  // One small read tells whether anything changed since the lists were loaded; reload only then.
  async function syncAndRender({ restoreScrollY = null, fromSearch = false } = {}) {
    const asked = route;
    ++renderTicket; // stops the previous page's remaining image loads, which would delay this one
    const probe = await call(TOOLS.policyGet, {});
    if (asked !== route) return; // a newer navigation has taken over
    if (!sameVersion(loadedVersion, probe.version)) await loadWorkspaceState(probe);
    if (asked !== route) return;
    await renderCurrentRoute({ restoreScrollY, fromSearch });
  }

  async function ensureSession() {
    if (csrf) return;
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      const out = await request('/session', 'POST', { token });
      csrf = out.csrf;
      history.replaceState({ navId: currentNavId, scrollY: 0 }, '', location.pathname + location.search);
    } else {
      saveNavState(0);
      csrf = (await request('/session')).csrf;
    }
  }

  async function refreshAll({ toastMessage = '' } = {}) {
    await ensureSession();
    await loadWorkspaceState();
    await renderCurrentRoute();
    if (toastMessage) showStatus(toastMessage, { toast: true });
  }

  window.addEventListener('popstate', () => {
    clearTimeout(searchTimer);
    clearTimeout(scrollSaveTimer);
    suppressScrollSaveUntil = Date.now() + 300;
    if (dialog.open) dialog.close();
    for (const preview of document.querySelectorAll('dialog.media-preview[open]')) preview.close();
    currentNavId = (history.state && typeof history.state === 'object' && Number.isFinite(history.state.navId)) ? history.state.navId : ++navSeq;
    const targetScrollY = (history.state && typeof history.state === 'object' && Number.isFinite(history.state.scrollY)) ? history.state.scrollY : 0;
    route = parseRoute();
    syncAndRender({ restoreScrollY: targetScrollY, fromSearch: false }).catch(err => {
      renderMessageView({
        title: err?.code === 'network_error' ? 'Cannot connect to LoopVault' : 'Could not load this page',
        text: err?.message || String(err),
        retry: true,
      });
      showError(err, { toast: true });
    });
  });

  try {
    await refreshAll();
  } catch (err) {
    renderMessageView({
      title: err?.code === 'network_error' ? 'Cannot connect to LoopVault' : 'Could not load LoopVault',
      text: err?.message || String(err),
      retry: true,
    });
    showError(err, { toast: true });
  }
}

startLoopVault();
