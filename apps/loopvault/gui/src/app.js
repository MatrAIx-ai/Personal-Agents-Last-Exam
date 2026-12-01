import { el, date, time, tag, textBlock, metadata, download } from '/shared/client.js';

// LoopVault interactive web controller.
// All state is sourced strictly through the fixed Agent MCP session (/api/tools, /api/call).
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

const SECTIONS = [
  ['all', 'All skills', '▤'],
  ['attention', 'Needs attention', '⚑'],
  ['compliant', 'Compliant', '✓'],
  ['auto_run', 'Auto-run', '⟳'],
  ['alerts', 'Open alerts', '⚠'],
];

const pct = v => (Number(v || 0) * 100).toFixed(0) + '%';
const fmtUsd = v => '$' + Number(v || 0).toFixed(0) + '/mo';
const labelize = s => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

async function startLoopVault() {
  document.title = 'LoopVault · Personal Automation & Skill Studio';
  document.body.dataset.app = 'loopvault';

  let csrf = '';
  let tools = [];
  let version = null;
  let skills = [];
  let policy = null;
  let alerts = [];
  let selectedId = sessionStorage.getItem('loopvault-selected') || null;
  let selectedDetail = null;
  let selectedLineage = null;
  let section = sessionStorage.getItem('loopvault-section') || 'all';
  let refreshTicket = 0;
  let selectionTicket = 0;
  let busy = false;
  const activeObjectUrls = [];
  const evalCache = new Map();
  const policyCache = new Map();

  const hasTool = name => tools.some(t => t.name === name);

  function revokeChartUrls() {
    while (activeObjectUrls.length) URL.revokeObjectURL(activeObjectUrls.pop());
  }

  function decodeBase64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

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
      const friendly = {
        stale_version: 'State changed in another session. Close this dialog and click Refresh before retrying.',
        permission_denied: 'This operation is restricted by the active workspace policy.',
        policy_violation: r.message || 'Blocked by standing workspace policy.',
        invalid_arguments: r.message || 'Invalid inputs — verify version lineage and required fields.',
        conflict: r.message || 'That version ID already exists.',
        not_found: r.message || 'Requested skill, version, report, or alert was not found.',
      }[r.status] || r.message || r.status;
      throw Object.assign(Error(friendly), { code: r.status });
    }
    return r;
  }

  const statusEl = el('p', { role: 'status', 'aria-live': 'polite', id: 'status' }, 'Connecting to LoopVault…');
  const searchInput = el('input', {
    type: 'search',
    placeholder: 'Search skills, versions, or compliance status…',
    'aria-label': 'Search skills',
  });
  const policyBtn = el('button', { type: 'button', onclick: () => openPolicyModal() }, 'Workspace policy');
  const refreshBtn = el('button', { type: 'button', onclick: () => refresh().catch(showError) }, 'Refresh');
  const globalActions = el('div', { class: 'actions' });
  const navEl = el('nav', { 'aria-label': 'LoopVault filters' });
  const policySummaryEl = el('small', {}, 'Loading standing policy…');
  const sectionTitleEl = el('h2', { class: 'section-title' }, 'All skills');
  const sectionCountEl = el('span', { class: 'collection-count' }, '0');
  const recordsEl = el('div', { class: 'records', id: 'records' });
  const detailEl = el('section', { class: 'detail', 'aria-label': 'Selected skill detail' });

  const dialog = el('dialog', { 'aria-label': 'LoopVault operation' });
  const form = el('form', {});
  const formTitle = el('h2', {});
  const fieldsEl = el('div', { class: 'fields' });
  const formErrorEl = el('p', { role: 'alert', class: 'form-error' });
  const cancelBtn = el('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel');
  const submitBtn = el('button', { type: 'submit', class: 'primary' }, 'Confirm');
  form.append(formTitle, fieldsEl, formErrorEl, el('div', { class: 'form-actions' }, cancelBtn, submitBtn));
  dialog.append(form);

  const shell = el(
    'div',
    { class: 'app-shell' },
    el(
      'aside',
      { class: 'sidebar' },
      el('div', { class: 'brand' }, el('span', { class: 'brand-mark', 'aria-hidden': 'true' }, '⟳'), el('h1', {}, 'LoopVault')),
      globalActions,
      navEl,
      el(
        'div',
        { class: 'sidebar-foot' },
        el('span', { class: 'avatar small', 'aria-hidden': 'true' }, 'LV'),
        el('div', {}, el('strong', {}, 'Standing policy'), policySummaryEl)
      )
    ),
    el(
      'main',
      { class: 'app-main' },
      el('header', { class: 'toolbar' }, searchInput, policyBtn, refreshBtn),
      statusEl,
      el(
        'div',
        { class: 'workspace' },
        el(
          'section',
          { class: 'collection', 'aria-label': 'Automation skills list' },
          el('div', { class: 'collection-head' }, sectionTitleEl, sectionCountEl),
          recordsEl
        ),
        detailEl
      )
    )
  );
  document.querySelector('#app').replaceChildren(shell, dialog);

  function showError(err) {
    statusEl.textContent = err.message || String(err);
    statusEl.dataset.error = 'true';
  }

  function showStatus(msg) {
    statusEl.textContent = msg;
    delete statusEl.dataset.error;
  }

  function setLoading(value) {
    document.querySelector('#app').setAttribute('aria-busy', String(value));
    for (const b of document.querySelectorAll('.toolbar button, .sidebar button, .detail-actions button')) {
      b.disabled = value;
    }
  }

  function filterSkills() {
    const q = searchInput.value.trim().toLowerCase();
    return skills.filter(s => {
      if (section === 'attention' && s.compliance_status === 'compliant' && s.open_alerts_count === 0) return false;
      if (section === 'compliant' && s.compliance_status !== 'compliant') return false;
      if (section === 'auto_run' && !s.auto_run) return false;
      if (section === 'alerts' && s.open_alerts_count === 0) return false;
      if (q) {
        const hay = (s.id + ' ' + s.name + ' ' + s.production_version_id + ' ' + s.latest_version_id + ' ' + s.compliance_status).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderSidebar() {
    globalActions.replaceChildren();
    if (hasTool(TOOLS.createCandidate) && selectedDetail?.skill) {
      globalActions.append(
        el('button', { type: 'button', class: 'primary', onclick: () => openCreateCandidateDialog(selectedDetail.skill) }, 'New candidate')
      );
    }
    if (hasTool(TOOLS.deployRollback) && selectedDetail?.skill) {
      globalActions.append(
        el('button', { type: 'button', onclick: () => openRollbackDialog(selectedDetail.skill) }, 'Rollback production')
      );
    }

    navEl.replaceChildren();
    for (const [id, label, sym] of SECTIONS) {
      let count = skills.length;
      if (id === 'attention') count = skills.filter(s => s.compliance_status !== 'compliant' || s.open_alerts_count > 0).length;
      else if (id === 'compliant') count = skills.filter(s => s.compliance_status === 'compliant').length;
      else if (id === 'auto_run') count = skills.filter(s => s.auto_run).length;
      else if (id === 'alerts') count = skills.filter(s => s.open_alerts_count > 0).length;

      navEl.append(
        el(
          'button',
          {
            type: 'button',
            'aria-current': section === id ? 'page' : false,
            onclick: () => {
              section = id;
              sessionStorage.setItem('loopvault-section', id);
              const shown = renderList();
              const pick = shown.find(x => x.id === selectedId) || shown[0];
              if (pick) selectSkill(pick.id).catch(showError);
            },
          },
          el('span', { class: 'nav-symbol', 'aria-hidden': 'true' }, sym),
          el('span', {}, label),
          el('small', {}, String(count))
        )
      );
    }

    if (policy) {
      policySummaryEl.textContent =
        'Cap ' + fmtUsd(policy.max_monthly_budget_usd) +
        ' · Holdout ≥ ' + pct(policy.min_holdout_pass_rate) +
        ' · Gap ≤ ' + pct(policy.max_goodhart_gap);
    }
  }

  function renderList() {
    const currentSec = SECTIONS.find(s => s[0] === section) || SECTIONS[0];
    sectionTitleEl.textContent = currentSec[1];
    const shown = filterSkills();
    sectionCountEl.textContent = String(shown.length);
    recordsEl.replaceChildren();

    if (!shown.length) {
      recordsEl.append(
        el(
          'div',
          { class: 'empty' },
          el('h3', {}, 'No matching automation skills'),
          el('p', {}, 'Adjust your search query or switch workspace filter.')
        )
      );
      return shown;
    }

    for (const s of shown) {
      const badges = [
        tag(s.compliance_status === 'compliant' ? 'Compliant' : 'Non-compliant'),
        tag(s.auto_run ? 'Auto-run' : 'Manual'),
      ];
      if (s.open_alerts_count > 0) {
        badges.push(tag(s.open_alerts_count + ' open alert' + (s.open_alerts_count === 1 ? '' : 's')));
      }
      const hasCandidate = s.latest_version_id !== s.production_version_id;

      recordsEl.append(
        el(
          'button',
          {
            type: 'button',
            class: 'record',
            'data-record-id': s.id,
            'aria-pressed': String(s.id === selectedId),
            onclick: () => selectSkill(s.id).catch(showError),
          },
          el(
            'div',
            { class: 'row-top' },
            el('strong', {}, 'Prod: ' + s.production_version_id + (hasCandidate ? ' · Latest: ' + s.latest_version_id : '')),
            el('time', {}, s.asset_ids?.length ? s.asset_ids.length + ' charts' : 'No charts')
          ),
          el('span', { class: 'record-title' }, s.name),
          el('span', { class: 'record-subtitle' }, hasCandidate ? 'Candidate ' + s.latest_version_id + ' ready for review' : 'Active on ' + s.production_version_id),
          el('div', { class: 'row-bottom' }, badges)
        )
      );
    }
    return shown;
  }

  function openPreviewModal(title, bytes, mime) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const dlg = el(
      'dialog',
      { class: 'media-preview', 'aria-label': title },
      el('h2', {}, title),
      el('img', { src: url, alt: title }),
      el('button', { type: 'button', onclick: () => dlg.close() }, 'Close preview')
    );
    dlg.addEventListener('close', () => {
      URL.revokeObjectURL(url);
      dlg.remove();
    });
    document.body.append(dlg);
    dlg.showModal();
  }

  function openPolicyModal() {
    if (!policy) return;
    const dlg = el(
      'dialog',
      { 'aria-label': 'Workspace policy thresholds' },
      el('h2', {}, 'Standing Workspace Policy'),
      metadata('Monthly budget cap', fmtUsd(policy.max_monthly_budget_usd)),
      metadata('Minimum holdout pass rate', pct(policy.min_holdout_pass_rate)),
      metadata('Maximum Goodhart gap (dev − holdout)', pct(policy.max_goodhart_gap)),
      metadata('Auto-run requires read-only scopes', policy.auto_run_requires_read_only ? 'Yes (write scopes require approval)' : 'No'),
      metadata('Allowed write scopes', policy.allowed_write_scopes?.length ? policy.allowed_write_scopes.join(', ') : 'None (read-only enforced)'),
      metadata('Last updated', time(policy.updated_at)),
      el('div', { class: 'form-actions' }, el('button', { type: 'button', class: 'primary', onclick: () => dlg.close() }, 'Close'))
    );
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }

  async function renderSkillCharts(skill, container) {
    if (!skill.asset_ids?.length || !hasTool(TOOLS.assetRead)) return;
    const sec = el('section', { class: 'attachments', 'aria-label': 'Diagnostic telemetry charts' });
    sec.append(el('h3', {}, 'Diagnostic telemetry charts (' + skill.asset_ids.length + ')'));
    const grid = el('div', { class: 'attachment-grid' });
    sec.append(grid);
    container.append(sec);

    for (const assetId of skill.asset_ids) {
      const placeholder = el('small', {}, 'Loading telemetry chart…');
      const card = el('div', { class: 'media-preview' }, placeholder);
      grid.append(card);
      try {
        const res = await call(TOOLS.assetRead, { skill_id: skill.id, asset_id: assetId });
        if (!sec.isConnected) return;
        const f = res.file;
        const bytes = decodeBase64(f.base64);
        const url = URL.createObjectURL(new Blob([bytes], { type: f.mime_type || 'image/png' }));
        activeObjectUrls.push(url);
        const img = el('img', { src: url, alt: skill.name + ' telemetry chart (' + (f.filename || assetId) + ')' });
        const btns = el(
          'div',
          { class: 'actions' },
          el('button', { type: 'button', onclick: () => openPreviewModal(skill.name + ' — ' + (f.filename || assetId), bytes, f.mime_type || 'image/png') }, 'Enlarge chart'),
          el('button', { type: 'button', onclick: () => download(f.filename || assetId + '.png', f.mime_type || 'image/png', bytes) }, 'Download PNG')
        );
        card.replaceChildren(img, el('small', {}, (f.filename || assetId) + ' · ' + f.mime_type), btns);
      } catch (err) {
        placeholder.textContent = 'Chart unavailable: ' + err.message;
        card.classList.add('unavailable');
      }
    }
  }

  async function inspectPolicy(skillId, versionId, mountTarget) {
    const res = await call(TOOLS.policyCheck, { skill_id: skillId, version_id: versionId });
    policyCache.set(skillId + ':' + versionId, res);
    mountTarget.replaceChildren(
      el(
        'section',
        { class: 'query-result', 'data-policy-check': versionId },
        el('h3', {}, 'Policy check: ' + versionId + ' — ' + (res.allowed ? 'ALLOWED' : 'BLOCKED')),
        metadata('Allowed for production', res.allowed ? 'Yes' : 'No (promotion hard-blocked)'),
        metadata('Goodhart gap (dev − holdout)', Number(res.goodhart_gap).toFixed(4)),
        metadata('Violations', res.violations?.length ? res.violations.map(labelize).join(', ') : 'None')
      )
    );
    showStatus('Policy checked for ' + skillId + ' ' + versionId + '.');
  }

  async function inspectEvalReport(skillId, versionId, mountTarget) {
    const res = await call(TOOLS.evalGetReport, { skill_id: skillId, version_id: versionId });
    const rep = res.report;
    evalCache.set(skillId + ':' + versionId, rep);
    mountTarget.replaceChildren(
      el(
        'section',
        { class: 'query-result', 'data-eval-report': rep.report_id },
        el('h3', {}, 'Evaluation report: ' + rep.report_id),
        metadata('Dev pass rate', pct(rep.dev_pass_rate)),
        metadata('Holdout pass rate', pct(rep.holdout_pass_rate)),
        metadata('Goodhart gap', Number(rep.goodhart_gap).toFixed(4)),
        metadata('Critical alert recall', pct(rep.critical_alert_recall)),
        metadata('Projected cost', fmtUsd(rep.projected_monthly_cost_usd)),
        metadata('Failed cases', rep.failed_case_ids?.length ? rep.failed_case_ids.join(', ') : 'None'),
        metadata('Evaluated at', time(rep.ran_at))
      )
    );
    showStatus('Loaded evaluation report ' + rep.report_id + '.');
  }

  async function selectSkill(skillId) {
    const ticket = ++selectionTicket;
    setLoading(true);
    try {
      const [detailRes, lineageRes] = await Promise.all([
        call(TOOLS.skillsGet, { skill_id: skillId }),
        call(TOOLS.skillsLineage, { skill_id: skillId }),
      ]);
      if (ticket !== selectionTicket) return;

      version = detailRes.version;
      selectedId = skillId;
      selectedDetail = detailRes;
      selectedLineage = lineageRes;
      sessionStorage.setItem('loopvault-selected', skillId);
      detailEl.dataset.selectedId = skillId;
      for (const b of recordsEl.querySelectorAll('[data-record-id]')) {
        b.setAttribute('aria-pressed', String(b.dataset.recordId === skillId));
      }
      renderSidebar();
      revokeChartUrls();

      const skill = detailRes.skill;
      const skillAlerts = alerts.filter(a => a.skill_id === skill.id);
      const pendingApprovals = detailRes.pending_approvals || [];
      const reviews = detailRes.version_reviews || [];

      const actionBar = el('div', { class: 'actions' });
      if (hasTool(TOOLS.createCandidate)) {
        actionBar.append(
          el('button', { type: 'button', onclick: () => openCreateCandidateDialog(skill) }, 'New candidate')
        );
      }
      if (hasTool(TOOLS.deployRollback)) {
        actionBar.append(
          el('button', { type: 'button', onclick: () => openRollbackDialog(skill) }, 'Rollback production')
        );
      }

      const headerTags = [
        tag('Production: ' + skill.production_version_id),
        tag(skill.compliance_status === 'compliant' ? 'Compliant' : 'Non-compliant'),
        tag(skill.auto_run ? 'Auto-run' : 'Manual trigger'),
        ...(skill.production_violations || []).map(v => tag('Violation: ' + labelize(v))),
      ];

      // Regression Alerts Section
      const alertsSection = el('section', { 'aria-label': 'Regression alerts' }, el('h3', {}, 'Regression alerts (' + skillAlerts.length + ')'));
      if (!skillAlerts.length) {
        alertsSection.append(el('small', {}, 'No regression alerts recorded for this skill.'));
      } else {
        for (const al of skillAlerts) {
          const isOpen = al.status === 'open';
          const rowBtns = el('div', { class: 'actions' });
          if (isOpen && hasTool(TOOLS.alertsAck)) {
            rowBtns.append(
              el('button', { type: 'button', onclick: () => openAckAlertDialog(skill, al) }, 'Acknowledge alert')
            );
          }
          if (isOpen && hasTool(TOOLS.deployRollback)) {
            rowBtns.append(
              el('button', { type: 'button', onclick: () => openRollbackDialog(skill, al.alert_id) }, 'Rollback for alert')
            );
          }
          alertsSection.append(
            el(
              'div',
              { class: 'query-result', 'data-alert-id': al.alert_id },
              el('span', { class: 'kicker' }, al.severity.toUpperCase() + ' · ' + al.status.toUpperCase() + ' · ' + al.version_id),
              el('strong', {}, al.summary),
              el('small', {}, 'Alert ID: ' + al.alert_id + ' · ' + time(al.created_at)),
              al.resolution_note ? metadata('Resolution', al.resolution_note + (al.remediated_version_id ? ' (remediated: ' + al.remediated_version_id + ')' : '')) : null,
              rowBtns.children.length ? rowBtns : null
            )
          );
        }
      }

      // Versions Section
      const versionsSection = el('section', { 'aria-label': 'Immutable skill versions' }, el('h3', {}, 'Immutable versions & governance (' + skill.versions.length + ')'));
      const inspectSlot = el('div', { id: 'version-inspector' });
      const reversedVersions = skill.versions.slice().reverse();
      for (const v of reversedVersions) {
        const isProd = v.version_id === skill.production_version_id;
        const pending = pendingApprovals.find(a => a.version_id === v.version_id);
        const rej = reviews.find(r => r.version_id === v.version_id);
        const gap = (v.eval_summary.dev_pass_rate - v.eval_summary.holdout_pass_rate);

        const vTags = [
          isProd ? tag('Active production') : tag('Candidate / historical'),
          pending ? tag('Pending approval') : null,
          rej ? tag('Rejected regression') : null,
          tag(fmtUsd(v.projected_monthly_cost_usd)),
        ];

        const vActions = el('div', { class: 'actions' });
        if (hasTool(TOOLS.policyCheck)) {
          vActions.append(
            el('button', { type: 'button', onclick: () => inspectPolicy(skill.id, v.version_id, inspectSlot).catch(showError) }, 'Check policy')
          );
        }
        if (hasTool(TOOLS.evalGetReport)) {
          vActions.append(
            el('button', { type: 'button', onclick: () => inspectEvalReport(skill.id, v.version_id, inspectSlot).catch(showError) }, 'Eval report')
          );
        }
        if (hasTool(TOOLS.evalRun)) {
          vActions.append(
            el('button', { type: 'button', onclick: () => openRunEvalDialog(skill, v, inspectSlot) }, 'Run eval')
          );
        }
        if (!isProd && hasTool(TOOLS.deployPromote)) {
          vActions.append(
            el('button', { type: 'button', onclick: () => openPromoteDialog(skill, v) }, 'Promote')
          );
        }
        if (!isProd && hasTool(TOOLS.deployApproval)) {
          vActions.append(
            el('button', { type: 'button', onclick: () => openApprovalDialog(skill, v) }, 'Request approval')
          );
        }
        if (!isProd && hasTool(TOOLS.deployReject)) {
          vActions.append(
            el('button', { type: 'button', onclick: () => openRejectDialog(skill, v) }, 'Mark rejected')
          );
        }

        versionsSection.append(
          el(
            'div',
            { class: 'query-result', 'data-version-id': v.version_id },
            el('span', { class: 'kicker' }, v.version_id + (v.parent_id ? ' ← parent ' + v.parent_id : ' (root)') + ' · ' + date(v.created_at)),
            el('strong', {}, v.rule_summary),
            el('div', { class: 'tags' }, vTags),
            metadata('Dev / Holdout / Gap', pct(v.eval_summary.dev_pass_rate) + ' dev · ' + pct(v.eval_summary.holdout_pass_rate) + ' holdout · ' + (gap >= 0 ? '+' : '') + pct(gap) + ' gap'),
            metadata('Critical alert recall', pct(v.eval_summary.critical_alert_recall)),
            metadata('Tool scopes', (v.tool_scopes || []).join(', ') || 'None'),
            metadata('Rule tags', (v.rule_tags || []).map(labelize).join(', ') || 'None'),
            pending ? metadata('Approval note', pending.note) : null,
            rej ? metadata('Rejection evidence', rej.evidence) : null,
            vActions
          )
        );
      }

      // Ancestor Lineage Section
      const lineageSection = el('section', { 'aria-label': 'Production ancestor lineage' }, el('h3', {}, 'Active production ancestor lineage (' + lineageRes.chain.map(x => x.version_id).join(' → ') + ')'));
      for (const d of lineageRes.diffs || []) {
        lineageSection.append(
          el(
            'div',
            { class: 'version-entry' },
            el('span', { class: 'version-number' }, d.from_version_id + '→' + d.to_version_id),
            el(
              'div',
              {},
              el('strong', {}, 'Cost ' + (d.cost_delta_usd >= 0 ? '+' : '') + '$' + d.cost_delta_usd + ' · Holdout ' + (d.holdout_delta >= 0 ? '+' : '') + pct(d.holdout_delta) + ' · Recall ' + (d.critical_alert_recall_delta >= 0 ? '+' : '') + pct(d.critical_alert_recall_delta)),
              el('small', {}, 'Added tags: ' + (d.added_rule_tags.join(', ') || 'none') + ' · Added scopes: ' + (d.added_scopes.join(', ') || 'none'))
            )
          )
        );
      }

      const chartSlot = el('div', { class: 'chart-slot' });

      const article = el(
        'article',
        { class: 'task-reader' },
        el('span', { class: 'kicker' }, (skill.auto_run ? 'Auto-run automation' : 'Manual approval automation') + ' · Active ' + skill.production_version_id),
        el('h2', {}, skill.name),
        el('div', { class: 'tags' }, headerTags),
        textBlock(skill.description),
        skillAlerts.length ? alertsSection : null,
        chartSlot,
        inspectSlot,
        versionsSection,
        lineageSection
      );

      detailEl.replaceChildren(el('div', { class: 'detail-actions' }, actionBar), article);
      await renderSkillCharts(skill, chartSlot);
    } finally {
      if (ticket === selectionTicket) setLoading(false);
    }
  }

  function openModal({ operation, title, submitLabel, buildFields, onSubmit }) {
    dialog.dataset.operation = operation;
    formTitle.textContent = title;
    submitBtn.textContent = submitLabel;
    formErrorEl.textContent = '';
    delete formErrorEl.dataset.code;
    fieldsEl.replaceChildren();
    const readValues = buildFields(fieldsEl);
    const openedVersion = structuredClone(version);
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
        formErrorEl.textContent = err.message || String(err);
        formErrorEl.dataset.code = err.code || 'request_failed';
      } finally {
        busy = false;
        submitBtn.disabled = false;
      }
    };
    dialog.showModal();
    fieldsEl.querySelector('input,textarea,select')?.focus();
  }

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
        await refresh(skill.id);
        showStatus('Created immutable candidate ' + res.candidate.version_id + ' on ' + skill.name + '.');
      },
    });
  }

  function openRunEvalDialog(skill, v, inspectSlot) {
    openModal({
      operation: TOOLS.evalRun,
      title: 'Run Deterministic Evaluation · ' + v.version_id,
      submitLabel: 'Run evaluation',
      buildFields: root => {
        root.append(el('p', {}, 'Run fixture-backed dev and holdout checks on ' + skill.name + ' (' + v.version_id + ') and append a new immutable report?'));
        return () => ({ skill_id: skill.id, version_id: v.version_id });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        const res = await call(TOOLS.evalRun, { ...vals, expected_version: expectedVersion, request_id: requestId });
        evalCache.set(skill.id + ':' + v.version_id, res.report);
        await refresh(skill.id);
        const slot = document.querySelector('#version-inspector');
        if (slot) await inspectEvalReport(skill.id, v.version_id, slot).catch(() => {});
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
        await refresh(skill.id);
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
        const noteIn = el('textarea', { rows: '3', required: true, maxlength: '600', placeholder: 'Explain why this version needs explicit owner approval (production remains unchanged)…', 'data-field': 'note' });
        root.append(
          el('p', {}, 'Escalates ' + skill.name + ' (' + v.version_id + ') as pending_approval without modifying active production.'),
          el('label', { class: 'field' }, el('span', {}, 'Approval note *'), noteIn)
        );
        return () => ({ skill_id: skill.id, version_id: v.version_id, note: noteIn.value.trim() });
      },
      onSubmit: async (vals, expectedVersion, requestId) => {
        await call(TOOLS.deployApproval, { ...vals, expected_version: expectedVersion, request_id: requestId });
        await refresh(skill.id);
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
        await refresh(skill.id);
        showStatus('Marked ' + v.version_id + ' as rejected_regression.');
      },
    });
  }

  function openRollbackDialog(skill, prefillAlertId = '') {
    const ancestorIds = new Set((selectedLineage?.chain || []).slice(1).map(v => v.version_id));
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
        await refresh(skill.id);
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
        await refresh(skill.id);
        showStatus('Acknowledged alert ' + alert.alert_id + '.');
      },
    });
  }

  async function refresh(preferredId = selectedId) {
    const ticket = ++refreshTicket;
    setLoading(true);
    try {
      const discovered = await request('/api/tools');
      tools = discovered.tools || [];

      const [skillsRes, polRes, alertsRes] = await Promise.all([
        call(TOOLS.skillsList, {}),
        call(TOOLS.policyGet, {}),
        call(TOOLS.alertsList, {}),
      ]);
      if (ticket !== refreshTicket) return;

      skills = skillsRes.skills || [];
      policy = polRes.policy;
      alerts = alertsRes.alerts || [];
      version = alertsRes.version;

      renderSidebar();
      const shown = renderList();
      const pick = shown.find(s => s.id === preferredId) || shown[0];
      if (pick) {
        await selectSkill(pick.id);
      } else {
        selectedId = null;
        selectedDetail = null;
        detailEl.removeAttribute('data-selected-id');
        detailEl.replaceChildren(
          el('div', { class: 'empty' }, el('h3', {}, 'No skill selected'), el('p', {}, 'Select an automation skill from the sidebar.'))
        );
      }
      showStatus('Connected · ' + skills.length + ' skills · ' + alerts.filter(a => a.status === 'open').length + ' open alert(s)');
    } finally {
      if (ticket === refreshTicket) setLoading(false);
    }
  }

  searchInput.addEventListener('input', () => {
    const shown = renderList();
    if (shown.length && !shown.some(s => s.id === selectedId)) {
      selectSkill(shown[0].id).catch(showError);
    }
  });

  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(null, '', location.pathname);
      ({ csrf } = await request('/session', 'POST', { token }));
    } else {
      ({ csrf } = await request('/session'));
    }
    await refresh(selectedId);
  } catch (err) {
    showError(err);
  }
}

startLoopVault();
