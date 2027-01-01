// The pictures of the pages carried from weather.gov stand in ZIP archives without compression, /img/site/<name>.zip
// (dev/packs.cjs makes them): a file for each picture would make thousands. An archive is read when a page first needs it, and
// its pictures get addresses of the browser's own (blob:). No other part of the App fetches anything, and this one fetches
// these files of the App's own package alone.
const opened=new Map(),held=new Map();
async function open(name){
  const answer=await fetch('/img/site/'+name+'.zip');if(!answer.ok)throw Error('The pictures of this page could not be read.');
  const b=await answer.arrayBuffer(),v=new DataView(b),text=new TextDecoder(),end=b.byteLength-22;
  // The record at the end says where the list of the files begins; an entry of the list says where its file stands.
  for(let n=v.getUint16(end+10,true),p=v.getUint32(end+16,true);n;n--){
    const size=v.getUint32(p+24,true),long=v.getUint16(p+28,true),at=v.getUint32(p+42,true),from=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true);
    held.set(text.decode(new Uint8Array(b,p+46,long)),URL.createObjectURL(new Blob([new Uint8Array(b,from,size)],{type:'image/webp'})));
    p+=46+long+v.getUint16(p+30,true)+v.getUint16(p+32,true);
  }
}
// The pictures of the archives named, each by its name: the address to show it from.
export async function pictures(names){
  await Promise.all(names.map(n=>{if(!opened.has(n))opened.set(n,open(n).catch(e=>{opened.delete(n);throw e;}));return opened.get(n);}));
  return held;
}
