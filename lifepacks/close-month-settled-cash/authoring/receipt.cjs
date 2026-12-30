'use strict';
// Original 5x7 pixel lettering on an RGB transfer slip. No imported fonts or assets.
const { deflateSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const glyphs = {
  ' ':[0,0,0,0,0,0,0], '$':[4,15,20,14,5,30,4], ',':[0,0,0,0,0,4,8],
  '0':[14,17,19,21,25,17,14], '1':[4,12,4,4,4,4,14], '2':[14,17,1,2,4,8,31],
  '7':[31,1,2,4,8,8,8], '8':[14,17,17,14,17,17,14],
  A:[14,17,17,31,17,17,17], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  J:[7,2,2,2,2,18,12], L:[16,16,16,16,16,16,31], N:[17,25,25,21,19,19,17],
  O:[14,17,17,17,17,17,14], R:[30,17,17,30,20,18,17], S:[15,16,16,14,1,1,30],
  T:[31,4,4,4,4,4,4], X:[17,17,10,4,10,17,17],
};
const width = 480, height = 310, stride = 1 + 3 * width;
const pixels = Buffer.alloc(stride * height, 255);
for (let y=0; y<height; y++) pixels[y*stride] = 0;
function line(text, top, scale, rgb) {
  const left = Math.floor((width - (text.length*6-1)*scale)/2);
  for (let i=0; i<text.length; i++) {
    for (let y=0; y<7*scale; y++) for (let x=0; x<5*scale; x++) {
      if (glyphs[text[i]][Math.floor(y/scale)] & (16 >> Math.floor(x/scale)))
        pixels.set(rgb,(y+top)*stride+1+3*(left+i*6*scale+x));
    }
  }
}
const ink = [12,42,68], teal = [0,112,99];
line('TRANSFER SENT',28,4,teal);
line('$1,200',86,10,ink);
line('JO LEE TO ALEX',190,4,ink);
line('JAN 28 2027',246,4,teal);
function word(n) { const b = Buffer.alloc(4); b.writeUInt32BE(n>>>0); return b; }
function chunk(type, data) {
  const bytes = Buffer.concat([Buffer.from(type),data]);
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i=0;i<8;i++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
  }
  return Buffer.concat([word(data.length),bytes,word(~crc)]);
}
const png = Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([word(width),word(height),Buffer.from([8,2,0,0,0])])),
  chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
module.exports = { filename:'transfer.png', media:{image:{width,height,animated:false}}, mime_type:'image/png', base64:png.toString('base64'),
  sha256:createHash('sha256').update(png).digest('hex') };
