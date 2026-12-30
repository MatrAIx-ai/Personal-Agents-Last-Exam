'use strict';
// Test-only transport fault: drop a completed confirmation's JSON-RPC response and
// close the client pipe. The actual shared MCP server performs the transaction.
const {spawn}=require('node:child_process'),readline=require('node:readline'),path=require('node:path');
const child=spawn(process.execPath,[path.resolve(__dirname,'../../../runtime/mcp-server.cjs'),...process.argv.slice(2)],{stdio:['pipe','pipe','inherit']});
let target=null;
readline.createInterface({input:process.stdin}).on('line',line=>{const request=JSON.parse(line);if(request.method==='tools/call'&&request.params.name==='tableplan.orders.confirm')target=request.id;child.stdin.write(line+'\n');});
readline.createInterface({input:child.stdout}).on('line',line=>{const response=JSON.parse(line);if(target!==null&&response.id===target){child.stdin.end();process.stdout.end();child.once('exit',()=>process.exit(0));}else process.stdout.write(line+'\n');});
process.stdin.on('end',()=>child.stdin.end());child.on('error',()=>process.exit(1));
