'use strict';
// Keep recorded runs bound to the exact 65-record inputs they actually used.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const bytes=fs.readFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/before-history-6b667f1.json.gz'));
assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'1ba33ca021c4ffa84e3e49401f7535029703643904e7df628a71edf760440f7a');
const archive=JSON.parse(zlib.gunzipSync(bytes));
function priorBytes(file){const e=archive.files[file];assert.ok(e,'Missing frozen history input: '+file);const b=Buffer.from(e.base64,'base64');assert.equal(crypto.createHash('sha256').update(b).digest('hex'),e.sha256);return b;}
const priorRead=file=>JSON.parse(priorBytes(file));
const priorHash=file=>crypto.createHash('sha256').update(priorBytes(file)).digest('hex');
module.exports={priorRead,priorHash};
