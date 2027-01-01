'use strict';

// Notes 1.0 stores the appendix's one choice in its otherwise unused tag list.
// Translate before the Core transaction so the text and choice share a receipt,
// version check and rollback. Raw tag writes are never exposed through the adapter.
const choices = ['SWITCH', 'STAY', 'HOLD'];

function describe(tool) {
  if (tool.name !== 'notes.update') return tool;
  const schema = structuredClone(tool.inputSchema);
  const patch = schema.properties.patch;
  patch.properties = {
    body: patch.properties.body,
    final_recommendation: {
      type: 'string', enum: [...choices],
      description: 'Single choice on notes that have this field. Initially blank. To correct it, update this field. Omit it to leave the selection unchanged.'
    }
  };
  return {...tool, inputSchema:schema};
}

function execute(state, apply, name, args) {
  const patch = args?.patch;
  if (name === 'notes.update' && patch && typeof patch === 'object') {
    if (Object.hasOwn(patch, 'tags')) {
      return {state, result:{status:'invalid_arguments', message:'Tags are read-only. Use final_recommendation on the appendix.'}};
    }
    if (Object.hasOwn(patch, 'final_recommendation')) {
      const {final_recommendation: choice, ...rest} = patch;
      if (args.id !== 'appendix' || !choices.includes(choice)) {
        return {state, result:{status:'invalid_arguments', message:'Only the appendix accepts final_recommendation. Choose exactly one of SWITCH, STAY or HOLD.'}};
      }
      return apply({...args, patch:{...rest, tags:[choice]}});
    }
  }
  const response = apply(args);
  const {item, items} = response.result;
  for (const note of items || (item ? [item] : [])) {
    if (note.id === 'appendix') {
      note.final_recommendation = note.tags[0] ?? null;
      delete note.tags;
    }
  }
  return response;
}

module.exports = {describe, execute};
