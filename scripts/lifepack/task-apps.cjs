'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { IGNORED, sourceHash } = require('./integrity.cjs');

// Task Apps are reviewed executable packages, not agent-provided programs.
// Resolve everything before the builder replaces any previous output.
function resolveTaskApps(taskDir, apps, registry) {
  const ids = new Set();
  const registered = new Set(registry.apps.map((a) => a.app_id));
  const additions = [];
  for (const app of apps) {
    if (ids.has(app.app_id)) throw new Error(`duplicate task App: ${app.app_id}`);
    ids.add(app.app_id);
    if (!app.task_app) {
      if (!registered.has(app.app_id)) throw new Error(`App ${app.app_id} is not registered and has no task_app`);
      continue;
    }
    if (registered.has(app.app_id)) throw new Error(`task App cannot replace registered App ${app.app_id}`);
    const spec = app.task_app;
    if (typeof spec.path !== 'string' || path.isAbsolute(spec.path) ||
        !/^\d+\.\d+\.\d+$/.test(spec.version || '')) throw new Error(`invalid task_app for ${app.app_id}`);
    const root = path.resolve(taskDir, 'environment/task-apps');
    const dir = path.resolve(taskDir, spec.path);
    if (!dir.startsWith(root + path.sep) || path.relative(taskDir, dir).split(path.sep).some((p) => IGNORED.has(p))) {
      throw new Error(`task_app path must remain inside environment/task-apps: ${spec.path}`);
    }
    // Reject links in ancestors as well as the package contents, even when their target is inside the task.
    let ancestor = dir;
    while (ancestor !== path.resolve(taskDir)) {
      if (fs.lstatSync(ancestor).isSymbolicLink()) throw new Error('task_app symlinks are not supported');
      ancestor = path.dirname(ancestor);
    }
    const sha256 = sourceHash(dir, ['.']);
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8'));
    if (manifest.app_id !== app.app_id || manifest.version !== spec.version) throw new Error(`task App identity/version mismatch: ${app.app_id}`);
    additions.push({ app_id: app.app_id, version: spec.version, source: spec.path, dir,
      path: `task-apps/${app.app_id}`, sha256 });
  }
  return additions;
}
module.exports = { resolveTaskApps };
