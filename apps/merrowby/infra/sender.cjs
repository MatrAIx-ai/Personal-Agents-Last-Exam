'use strict';
// Host-side delivery step. It reads new notices on an Agent connection that the
// Task policy allows and publishes them on Infra's publisher connection. It never
// writes to Merrowby, so a refused delivery leaves Merrowby as it was.
// `agent` and `router` are MCP clients with call(name, args). The router allows one
// publisher session per run, so a runner keeps `router` open for the run and calls
// deliver() again with the returned cursor whenever it wants new notices sent.
async function deliver({agent, router, after = null}) {
  const {notices} = await agent.call('merrowby.outbound', after ? {after} : {});
  const rows = [];
  let cursor = after;
  for (const message of notices) {
    // The notice ID is stable, so a retry after a lost reply returns the first receipt.
    const receipt = await router.call('router.publish', {request_id:message.id, message});
    rows.push({notice_id:message.id, status:receipt.status, code:receipt.code ?? null, event_id:receipt.event_id ?? null,
      duplicate:receipt.duplicate === true});
    // Later notices wait until this one is delivered or a person has inspected the refusal.
    if (receipt.status !== 'committed') break;
    cursor = message.id;
  }
  return {rows, cursor};
}
module.exports = {deliver};
