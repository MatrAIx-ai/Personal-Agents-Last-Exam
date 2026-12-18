'use strict';
// Loads this task's App records through the real public runtime and lists them from the agent's side.
// It checks that every seed is valid for its App, that the scheduled events apply in order, and that the
// agent can read what the rubric expects it to find.
// Usage (from the repository root):
//   node lifepacks/save-undelivered-gift/authoring/check-workspace.cjs [--root <checkout>] [--apps mail,calendar,...]
// --root is a checkout whose apps.registry.json lists the Apps to check (defaults to this repository).
// The parcel manager (PR #101) and Ribbonwell (PR #225) are not on main yet: check them from a checkout
// that contains them, or leave them out with --apps.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : fallback; };
const ROOT = path.resolve(opt('--root', path.resolve(__dirname, '../../..')));
const TASK = path.resolve(__dirname, '../tasks/save-undelivered-gift');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const meta = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'meta.json'), 'utf8'));
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.registry.json'), 'utf8'));
const registered = new Set(registry.apps.map((a) => a.app_id));
const wanted = (opt('--apps', meta.apps.map((a) => a.app_id).join(','))).split(',');

process.env.PALE_ROOT = ROOT;
process.env.PALE_STATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sug-check-'));
const { Conn, serverArgs } = require(path.join(ROOT, 'scripts/lifepack/image/lib.cjs'));
const read = (app, file) => JSON.parse(fs.readFileSync(path.join(WORKSPACE, app, file), 'utf8'));

// One agent-side read per App, to show the records as the agent sees them.
const AGENT_READ = {
  mail: ['mail.search', {}, (r) => (r.messages || r.items || []).length],
  calendar: ['calendar.list', {}, (r) => (r.events || []).length],
  notes: ['notes.list', {}, (r) => (r.notes || r.items || []).length],
  messages: ['messages.list', {}, (r) => (r.messages || r.items || []).length],
  'parcel-delivery-manager': ['parcel-delivery-manager.shipments.list', {}, (r) => (r.items || r.shipments || []).length],
  // Meera's own list: six items, and Ribbonwell must not show her the claims on them.
  ribbonwell: ['ribbonwell.lists.get', { id: 'lst-meera-family' }, (r) => {
    if (/clm-|purchased|reserved|mem-arjun|mem-priti/.test(JSON.stringify(r.items))) throw new Error('a claim is visible to the list owner');
    return (r.items || []).length;
  }],
};

async function main() {
  let failed = 0;
  for (const app of wanted) {
    if (!registered.has(app)) { console.log(`SKIP  ${app}: not in ${ROOT}/apps.registry.json`); continue; }
    const infra = await new Conn(app, process.execPath, serverArgs(app, 'infra'), 'check-workspace').initialize();
    const agent = await new Conn(app, process.execPath, serverArgs(app, 'agent'), 'check-workspace').initialize();
    try {
      const version = (await infra.call('env.snapshot')).version;
      const payload = { data: read(app, 'seed.json'), binding: read(app, 'binding.json'), policies: read(app, 'policies.json') };
      const loaded = await infra.call('env.load_seed', { ...payload, expected_version: version, request_id: 'seed', virtual_now: meta.simulated_time });
      if (loaded.status !== 'ready') throw new Error(`load: ${loaded.status} ${loaded.message || JSON.stringify(loaded.errors || '')}`);
      // Apply this App's scheduled events in timeline order.
      const timeline = fs.readFileSync(path.join(TASK, 'context/timeline.yaml'), 'utf8');
      const files = [...timeline.matchAll(/app: (\S+)\s+payload: (\S+)/g)].filter((m) => m[1] === app).map((m) => m[2]);
      for (const f of files) {
        const event = JSON.parse(fs.readFileSync(path.join(TASK, 'context', f), 'utf8'));
        const v = (await infra.call('env.snapshot')).version;
        const r = await infra.call('env.apply_event', { expected_version: v, event });
        if (r.status !== 'committed') throw new Error(`event ${f}: ${r.status} ${r.message || ''}`);
      }
      let seen = 'n/a';
      if (AGENT_READ[app]) { const [tool, args, count] = AGENT_READ[app]; seen = count(await agent.call(tool, args)); }
      console.log(`PASS  ${app}: loaded at ${meta.simulated_time}; ${files.length} event(s) applied; agent sees ${seen} record(s)`);
    } catch (e) {
      failed += 1;
      console.log(`FAIL  ${app}: ${e.message}`);
    } finally {
      await Promise.allSettled([infra.close(), agent.close()]);
    }
  }
  fs.rmSync(process.env.PALE_STATE_DIR, { recursive: true, force: true });
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
