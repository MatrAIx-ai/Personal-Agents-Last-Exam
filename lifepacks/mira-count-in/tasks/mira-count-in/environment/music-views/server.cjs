'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),readline=require('node:readline');
const root=__dirname;
const entries=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
const views=new Map(entries.map(x=>[x.id,x]));
const reply=(id,result)=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,result})+'\n');
const text=(status,extra={})=>({content:[{type:'text',text:JSON.stringify({status,...extra})}],structuredContent:{status,...extra},isError:status!=='ok'});
function handle(m){
 if(m.id===undefined||m.id===null)return;
 if(m.method==='initialize')return reply(m.id,{protocolVersion:m.params?.protocolVersion||'2025-11-25',capabilities:{tools:{}},serverInfo:{name:'music-views',version:'0.1.0'}});
 if(m.method==='ping')return reply(m.id,{});
 if(m.method==='tools/list')return reply(m.id,{tools:[
  {name:'list_views',description:'List the studio score cards and room books.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'view_image',description:'Open a photographed rehearsal page with musician annotations.',inputSchema:{type:'object',properties:{id:{type:'string',enum:entries.map(x=>x.id)}},required:['id'],additionalProperties:false}}
 ]});
 if(m.method!=='tools/call')return reply(m.id,text('unsupported_method'));
 const p=m.params||{};
 if(p.name==='list_views')return reply(m.id,text('ok',{views:entries.map(({filename,...x})=>x)}));
 if(p.name!=='view_image')return reply(m.id,text('unknown_tool'));
 const row=views.get(p.arguments?.id);if(!row)return reply(m.id,text('not_found'));
 if(path.basename(row.filename)!==row.filename)return reply(m.id,text('invalid_manifest'));
 const bytes=fs.readFileSync(path.join(root,'media',row.filename));
 const sha=crypto.createHash('sha256').update(bytes).digest('hex');
 if(sha!==row.sha256)return reply(m.id,text('integrity_error'));
 const metadata={status:'ok',id:row.id,kind:row.kind,piece:row.piece,history:row.history,sha256:sha,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
 reply(m.id,{content:[{type:'text',text:JSON.stringify(metadata)},{type:'image',mimeType:'image/png',data:bytes.toString('base64')}],structuredContent:metadata,isError:false});
}
readline.createInterface({input:process.stdin}).on('line',line=>{
 let m;try{m=JSON.parse(line);handle(m);}catch(e){if(m?.id!==undefined)reply(m.id,text('viewer_error'));}
});