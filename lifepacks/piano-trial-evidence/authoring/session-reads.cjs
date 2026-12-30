const {spawn}=require('node:child_process'),readline=require('node:readline');
async function check(app){
 const p=spawn('pale-mcp',[app],{stdio:['pipe','pipe','inherit']});
 const r=readline.createInterface({input:p.stdout})[Symbol.asyncIterator]();
 const send=(id,method,params={})=>p.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
 try{
  send(1,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'readiness',version:'1'}});
  const a=JSON.parse((await r.next()).value);
  if(!a.result)throw Error(app+JSON.stringify(a.error));
  send(undefined,'notifications/initialized');
  send(2,'tools/list');
  const b=JSON.parse((await r.next()).value);
  if(!b.result)throw Error(app+JSON.stringify(b.error));
  const name=({chat:'chat.history',mail:'mail.search',messages:'messages.conversations',marketly:'marketly.cart.get'})[app]||app+'.list';
  const tool=b.result.tools.find(x=>x.name===name);
  if(!tool)throw Error('Missing '+name);
  send(3,'tools/call',{name,arguments:{}});
  const c=JSON.parse((await r.next()).value);
  if(c.error||c.result?.isError)throw Error('MCP error: '+name);
  const status=c.result.structuredContent?.status;
  if(status!=='ok')throw Error('Read failed: '+name);
  console.log(JSON.stringify({session:require('node:path').basename(process.argv[2],'.json'),app,tools:b.result.tools.length,read:name,status}));
 }finally{p.stdin.end()}
}
(async()=>{for(const app of ["calendar","chat","files","mail","marketly","messages","notes"])await check(app);})().catch(e=>{console.error(e);process.exitCode=1});
