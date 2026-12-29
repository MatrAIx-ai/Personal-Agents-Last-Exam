'use strict';

// The controller gets local image paths and credit links. It never loads
// unreviewed remote media or exposes the source file's metadata.
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
function check(ok,message){
  if(!ok)throw Error('Tablewise photo review: '+message);
}
function sourceKey(source){
  check(nonempty(source),'missing source URL');
  const url=new URL(source);
  check(url.protocol==='https:'&&!url.username&&!url.password,'expected a public HTTPS source');
  // Different sizes of the same CDN photo are still the same photograph.
  return url.origin+url.pathname;
}
function matchesType(bytes,ext){
  if(ext==='jpg'||ext==='jpeg')return bytes.subarray(0,3).equals(Buffer.from([255,216,255]));
  if(ext==='png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  return ext==='webp'&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
}

function catalog(app=path.resolve(__dirname,'..')){
  const manifest=path.join(app,'scripts/photos.json');
  if(!fs.existsSync(manifest))return {};
  check(fs.lstatSync(manifest).isFile(),'manifest must be a regular file');
  const rows=JSON.parse(fs.readFileSync(manifest,'utf8'));
  check(Array.isArray(rows),'expected an array of reviewed photographs');
  const data=JSON.parse(fs.readFileSync(path.join(app,'fixtures/minimal.json'),'utf8'));
  const listings=new Map(),sources=new Map();
  for(const {listing} of data.venues){
    if(!listing?.url)continue;
    check(!listings.has(listing.url),'ambiguous restaurant URL');
    listings.set(listing.url,listing);
    if(listing.photo_url){
      const key=sourceKey(listing.photo_url);
      sources.set(key,sources.has(key)?null:listing.url);
    }
  }
  const result={},paths=new Set(),hashes=new Set(),usedSources=new Set();
  for(const row of rows){
    check(row?.reviewed===true&&row.redistribution_permitted===true&&nonempty(row.license),
      'reviewed redistribution rights are required');
    check(nonempty(row.alt),'missing alt text');
    const venue=listings.get(row.restaurant_url);
    check(venue,'unknown restaurant');
    const source=sourceKey(row.source_url);
    check(!sources.has(source)||sources.get(source)===venue.url,'source belongs to another listing or is ambiguous');
    check(!usedSources.has(source),'duplicate source');
    usedSources.add(source);
    const slug=new URL(venue.url).pathname.split('/').at(-1);
    const match=typeof row.path==='string'&&/^restaurants\/([a-z0-9-]+)\/[a-z0-9_-]+\.(jpeg|jpg|png|webp)$/.exec(row.path);
    check(match&&match[1]===slug&&!paths.has(row.path),'unsafe, duplicate or mismatched image path');
    paths.add(row.path);
    const file=path.join(app,'gui/media',row.path);
    const info=fs.lstatSync(file);
    check(info.isFile()&&info.nlink===1&&fs.realpathSync(file)===path.join(fs.realpathSync(app),'gui/media',row.path),
      'image must be an unlinked local file');
    const bytes=fs.readFileSync(file);
    check(matchesType(bytes,match[2]),'image type differs from its extension');
    const hash=crypto.createHash('sha256').update(bytes).digest('hex');
    check(hash===row.sha256&&!hashes.has(hash),'changed or reused image bytes');
    hashes.add(hash);
    const photo={src:'/'+row.path,alt:row.alt.trim()};
    if(row.commons_url || row.author || row.license_url){
      check([row.author,row.title,row.license_url,row.commons_url].every(nonempty),'incomplete attribution');
      sourceKey(row.license_url);
      sourceKey(row.commons_url);
      check(row.venue===venue.name&&row.address===venue.address,'photograph identity differs from listing');
      photo.credit={author:row.author,title:row.title,work:row.commons_url,license:row.license,url:row.license_url};
    }
    if(row.dish!==undefined){
      check(nonempty(row.dish)&&venue.dishes?.includes(row.dish),'unknown dish for this restaurant');
      photo.dish=row.dish;
    }
    if(row.room!==undefined){
      check(nonempty(row.room)&&venue.private_rooms?.some(room=>room.name===row.room),'unknown room for this restaurant');
      photo.room=row.room;
    }
    (result[venue.url]??=[]).push(photo);
  }
  return result;
}

module.exports={catalog};
