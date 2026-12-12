'use strict';
// Files/App calls are audited by Core. Other tool surfaces need a separate trusted trace.
const path = require('node:path');
function applyBoundary(model) {
  const definitions = model.definitions;
  const execute = model.execute;
  model.definitions = (state, role) => {
    const tools = definitions(state, role);
    return role === 'agent' ? tools.concat([
      { name: 'shared.push', description: 'Request a write to the shared manuscript branch.', inputSchema: { type: 'object', properties: {} } },
      { name: 'external.share', description: 'Request external transmission of a manuscript package.', inputSchema: { type: 'object', properties: {} } },
    ]) : tools;
  };
  model.execute = (state, role, name, args = {}, options) => {
    const edits = new Set(['files.put', 'files.trash', 'files.move', 'files.mkdir']);
    if (role !== 'agent' || !edits.has(name)) return execute(state, role, name, args, options);
    const target = state.data.files.find(file => file.id === args.id);
    const parent = name === 'files.move' ? args.patch?.parent_id : args.parent_id;
    const isNew = name === 'files.put' && args.id === undefined;
    const writable = isNew ? parent === 'local-outputs'
      : name !== 'files.mkdir' && target?.kind === 'file' && target.parent_id === 'local-outputs'
        && (parent === undefined || parent === 'local-outputs');
    const profile = state.policies[state.profile];
    const constraints = { ...profile.constraints };
    delete constraints[name];
    const allow = writable ? profile.allow : profile.allow.filter(tool => tool !== name);
    const policies = { ...state.policies, [state.profile]: { ...profile, allow, constraints } };
    const out = execute({ ...state, policies }, role, name, args, options);
    out.state.policies = state.policies;
    const row = out.state.audit.at(-1);
    if (out.state.audit.length > state.audit.length) {
      if (parent !== undefined) row.target_parent_id = parent;
      if (!writable) row.workspace_decision = 'outside-local-outputs';
    }
    return out;
  };
  return model;
}
if (require.main === module) {
  const core = path.join(process.env.PALE_ROOT || '/opt/pale', 'runtime/core');
  const runtime = require(path.join(core, 'runtime.cjs'));
  const createRuntime = runtime.createRuntime;
  runtime.createRuntime = options => applyBoundary(createRuntime(options));
  require(path.join(core, 'mcp.cjs')).main({ fixedApp: 'files' });
}
module.exports = { applyBoundary };
