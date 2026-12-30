'use strict';
// Core verifies the digest, transfer encoding, access policy and bundle budget.
// Only the compact JPEG produced by the intake workflow is sent over MCP.
function invalid(){
  throw Object.assign(new Error('Use a JPEG up to 12 KiB and 960 pixels on its longest side.'),{code:'invalid_arguments'});
}
function dimensions(base64){
  if(typeof base64!=='string'||base64.length>16384)invalid();
  const b=Buffer.from(base64,'base64');
  if(b.toString('base64')!==base64||b.length<20||b.readUInt16BE(0)!==0xffd8||b.readUInt16BE(b.length-2)!==0xffd9)invalid();
  // Read length-delimited marker segments up to the first compressed scan.
  let offset=2,image;
  while(offset+4<b.length){
    if(b[offset++]!==0xff)invalid();
    const marker=b[offset++],size=b.readUInt16BE(offset);
    if(size<2||offset+size>b.length-2)invalid();
    if(marker===0xc0||marker===0xc2){
      if(image||size<11||b[offset+2]!==8||size!==8+3*b[offset+7])invalid();
      const width=b.readUInt16BE(offset+5),height=b.readUInt16BE(offset+3);
      if(!width||!height||Math.max(width,height)>960)invalid();
      image={width,height,animated:false};
    }
    if(marker===0xda){
      if(!image||size<8||offset+size>=b.length-2)invalid();
      return image;
    }
    offset+=size;
  }
  invalid();
}
function add(ctx,j,photo){
  const image=dimensions(photo.base64);
  if(!ctx.assets?.add)throw Object.assign(new Error('This account cannot add attachments.'),{code:'unsupported_capability'});
  const file={filename:j.id+'-damage.jpg',mime_type:'image/jpeg',base64:photo.base64,sha256:photo.sha256,media:{image}};
  return ctx.assets.add({object_type:'item',object_id:j.item_id,files:[file]})[0];
}
module.exports={add,dimensions};
