/*
 * A file the page uploads, as an attachment or a file Send.
 *
 *   uploadFile(file)  the Host's transfer() of a chosen file, with a PNG's or JPEG's width
 *                     and height added: the Host keeps a picture's size and refuses one without it.
 */
import {transfer} from '/shared/client.js';

// Read from the file's header, as the Host reads a PNG's, so nothing is decoded.
function pictureSize(bytes, mime) {
  const view = new DataView(bytes.buffer);
  if (mime === 'image/png' && bytes.length >= 24) return {width:view.getUint32(16), height:view.getUint32(20)};
  if (mime !== 'image/jpeg') return null;
  for (let i = 2; i + 9 < bytes.length && bytes[i] === 0xFF;) {
    const marker = bytes[i + 1];
    // The start-of-frame segments hold the size; C4, C8 and CC are other segments in that range.
    if (marker >= 0xC0 && marker <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(marker)) return {width:view.getUint16(i + 7), height:view.getUint16(i + 5)};
    i += 2 + view.getUint16(i + 2);
  }
  return null;
}

export async function uploadFile(file) {
  const out = await transfer(file);
  const size = pictureSize(new Uint8Array(await file.arrayBuffer()), out.mime_type);
  return size ? {...out, media:{image:size}} : out;
}
