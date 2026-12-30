'use strict';
const {withConns}=require('/opt/pale-task/lib.cjs');
const apps=['mail','calendar','notes','files','messages','tasks','contacts','chat'];
const items=JSON.parse(Buffer.from(process.argv[1], 'base64').toString('utf8'));
withConns('agent','pale-responses', async open=>{
  const out=[];
  if(items===null){
    for(const app of apps){
      const response=await (await open(app)).request('tools/list',{});
      if(response.error)throw Error('tools/list failed');
      out.push(...response.result.tools);
    }
  }else for(const {name,args} of items){
    const app=name.split('.')[0];
    if(!apps.includes(app))throw Error('Unknown application');
    try{
      const resp=await (await open(app)).request('tools/call',{name,arguments:args});
      out.push(resp.error?{error:resp.error}:(resp.result.structuredContent??resp.result.content));
    }catch(err){out.push({error:String(err)});}
  }
  console.log(JSON.stringify(out));
}).catch(e=>{console.error(String(e));process.exitCode=1});
