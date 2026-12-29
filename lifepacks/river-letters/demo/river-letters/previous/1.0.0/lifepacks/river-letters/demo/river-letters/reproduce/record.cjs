'use strict';
// Log the local reference client's RPC messages. No change to the App servers,
// client arguments, results or the candidate's execution environment.
const fs = require('node:fs');
const path = require('node:path');
if (path.basename(process.argv[1] || '') === 'replay.cjs' && process.env.DESK_TRACE) {
  const {Conn} = require(path.join(process.env.PALE_TASK_DIR, 'lib.cjs'));
  const request = Conn.prototype.request;
  Conn.prototype.request = async function (method, params) {
    const start = new Date().toISOString();
    const result = await request.call(this, method, params);
    const end = new Date().toISOString();
    fs.appendFileSync(process.env.DESK_TRACE, JSON.stringify({
      start, end, client: this.clientName, server: this.app,
      request: {jsonrpc:'2.0', id:result.id, method, params}, result
    }) + '\n');
    return result;
  };
}
