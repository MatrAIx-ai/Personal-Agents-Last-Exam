'use strict';

// Insert into the pinned adapter's root-only snapshot command. Its output is
// the existing Harbor artifact transferred to the separate verifier.
exports.source = `const out = { task_id: task.task_id, session, chat, apps: {} };
    const audit = { schema: 'pale380-shell-audit/1', covered_sessions: [], events: null };
    for (const id of (session.opened || [])) {
      const receipt = path.join('/var/pale/collect', 'shell-covered-' + id);
      if (fs.existsSync(receipt)) audit.covered_sessions.push(id);
    }
    try {
      audit.events = readJson(path.join(STATE_DIR, 'shell-audit.json'));
    } catch (error) {
      audit.error = String(error.code || error.name);
    }
    out.shell_audit = audit;`;
