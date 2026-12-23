#!/usr/bin/env node
'use strict';
// Convenience CLI for plain text files. Uses the same Files agent connection as a direct MCP client.
const fs = require('node:fs');
const path = require('node:path');
const {createHash, randomUUID} = require('node:crypto');
const {withConns} = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function index(items) {
  const byID = new Map(items.map(item=>[item.id,item])), byName = new Map();
  for (const item of items) {
    const parts = [];
    for(let x=item; x; x=byID.get(x.parent_id)) {
      if(!x.name || /[\\/\x00-\x1f]/.test(x.name) || ['.','..'].includes(x.name) || parts.length>items.length) throw Error('Invalid file path.');
      parts.unshift(x.name);
    }
    const name = parts.join('/');
    if(byName.has(name)) throw Error('Multiple live entries named '+name+'. Inspect with files.list.');
    byName.set(name,item);
  }
  return byName;
}
async function useDesk(action) {
  await withConns('agent','proof-desk',async open=>{
    const files=await open('files');
    const list = async () => {
      const result=await files.call('files.list',{});
      if (!result.items) throw Error(JSON.stringify(result));
      return {byName:index(result.items),version:result.version};
    };
    async function read(name) {
      const item=(await list()).byName.get(name);
      if(item?.kind!=='file') throw Error('Not a file: '+name);
      const result=await files.call('files.read',{id:item.id});
      if(!result.file) throw Error(JSON.stringify(result));
      const data=Buffer.from(result.file.base64,'base64');
      if(sha(data)!==result.file.sha256) throw Error('Checksum mismatch');
      return data;
    }
    async function put(name, data) {
      const {byName,version}=await list();
      const previous=byName.get(name), parent=byName.get(path.posix.dirname(name));
      if(path.posix.dirname(name)!=='.' && parent?.kind!=='folder') throw Error('Choose a file in an existing folder.');
      const response=await files.call('files.put',{
        ...(previous?{id:previous.id}:{}), parent_id:parent?.id ?? null,
        expected_version:version,request_id:randomUUID(),
        file:{filename:path.posix.basename(name),mime_type:'text/plain',base64:data.toString('base64'),sha256:sha(data)}
      });
      if(response.status!=='committed') throw Error(JSON.stringify(response));
      return {name,id:response.id,version:response.version,sha256:sha(data)};
    }
    await action({list,read,put});
  });
}
if(require.main===module){
  const [op,...names]=process.argv.slice(2);
  useDesk(async ({list,read,put})=>{
    if(op==='list' && names.length===0){
      for(const [p,f] of (await list()).byName) console.log(p+(f.kind==='folder'?'/':''));
    } else if(op==='cat' && names.length){
      for(const name of names) {
        if(names.length>1) console.log('\n--- '+name+' ---');
        process.stdout.write(await read(name));
      }
    } else if(op==='put' && names.length===1){
      console.log(JSON.stringify(await put(names[0],fs.readFileSync(0))));
    } else throw Error('Use proof-desk list | cat PATH [PATH...] | put PATH < textfile');
  }).catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={useDesk};
