'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {catalog}=require('../scripts/photos.cjs');

function fixture(t){
  const app=fs.mkdtempSync(path.join(os.tmpdir(),'tablewise-photo-test-'));
  t.after(()=>fs.rmSync(app,{force:true,recursive:true}));
  const venue='https://restaurant.example.test/r/first',other='https://restaurant.example.test/r/second';
  for(const dir of ['scripts','fixtures','gui/media/restaurants/first','gui/media/restaurants/second'])
    fs.mkdirSync(path.join(app,dir),{recursive:true});
  const venues=[
    {listing:{url:venue,dishes:['Risotto'],private_rooms:[{name:'Patio'}]}},
    {listing:{url:other,photo_url:'https://image.example.test/second.jpg?width=50'}}
  ];
  fs.writeFileSync(path.join(app,'fixtures/minimal.json'),JSON.stringify({venues}));
  // A transparent pixel in a temporary fixture. No restaurant media is used.
  const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const photo={restaurant_url:venue,source_url:'https://image.example.test/first.png',license:'Test asset',
    reviewed:true,redistribution_permitted:true,alt:'A dish on a table',dish:'Risotto',room:'Patio',
    sha256:crypto.createHash('sha256').update(bytes).digest('hex'),path:'restaurants/first/dinner.png'};
  const file=relative=>path.join(app,'gui/media',relative);
  fs.writeFileSync(file(photo.path),bytes);
  const build=(...entries)=>{
    fs.writeFileSync(path.join(app,'scripts/photos.json'),JSON.stringify(entries));
    return catalog(app);
  };
  return {app,photo,build,file,other};
}

test('no photo manifest yields an empty catalog and a reviewed image exposes only display metadata',t=>{
  const {app,photo,build}=fixture(t);
  assert.deepEqual(catalog(app),{});
  assert.deepEqual(build(photo),{[photo.restaurant_url]:[
    {src:'/'+photo.path,alt:photo.alt,dish:photo.dish,room:photo.room}
  ]});
});

test('photo review fails closed on missing rights, wrong listing, wrong labels, unsafe paths and hash mismatch',t=>{
  const {photo,build,file,other}=fixture(t);
  for(const change of [
    {license:''},{reviewed:false},{redistribution_permitted:false},{restaurant_url:other},
    {dish:'Soup'},{room:'Booth'},{source_url:'https://image.example.test/second.jpg?width=150'},
    {source_url:'file:///tmp/no'},{sha256:'0'.repeat(64)},{path:'../first.png'},{path:'/absolute.png'},
    {path:'restaurants/first/../second.png'},{path:'restaurants/first/picture.svg'}
  ])assert.throws(()=>build({...photo,...change}),/photo review/);
  const link='restaurants/first/link.png';
  fs.symlinkSync(file(photo.path),file(link));
  assert.throws(()=>build({...photo,path:link}),/local file/);
});

test('a second restaurant cannot reuse the source or identical image bytes under a new path',t=>{
  const {photo,build,file,other}=fixture(t);
  const copy={...photo,restaurant_url:other,dish:undefined,room:undefined,path:'restaurants/second/copy.png'};
  fs.copyFileSync(file(photo.path),file(copy.path));
  assert.throws(()=>build(photo,copy),/duplicate source/);
  assert.throws(()=>build(photo,{...copy,source_url:'https://image.example.test/copy.png'}),/reused image/);
});

const shipped=require('../scripts/photos.json');
const venues=require('../fixtures/minimal.json').venues;
const media=path.join(__dirname,'../gui/media');
const licenses={
  'CC BY 4.0':'https://creativecommons.org/licenses/by/4.0',
  'CC BY-SA 4.0':'https://creativecommons.org/licenses/by-sa/4.0',
  'CC BY 2.0':'https://creativecommons.org/licenses/by/2.0',
  'CC0':'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
  'Public domain':'https://commons.wikimedia.org/wiki/Template:PD-self'
};

test('all 14 shipped photographs map to the reviewed branches and expose only local images and their credits',()=>{
  const display=catalog();
  const credits=fs.readFileSync(path.join(__dirname,'../scripts/PHOTOS.md'),'utf8');
  const counts={};
  const sources=new Set();
  assert.equal(shipped.length,14);
  assert.equal(Object.keys(display).length,7);
  for(const row of shipped){
    const listing=venues.find(v=>v.listing?.url===row.restaurant_url)?.listing;
    assert.equal(listing?.name,row.venue);
    assert.equal(listing.address,row.address);
    assert.equal(row.license_url,licenses[row.license]);
    assert.equal(new URL(row.commons_url).origin,'https://commons.wikimedia.org');
    assert.equal(decodeURIComponent(new URL(row.commons_url).pathname).replaceAll('_',' '),'/wiki/File:'+row.title);
    assert.equal(new URL(row.source_url).origin,'https://thumb.wikimedia.org');
    assert.equal(new URL(row.original_url).origin,'https://upload.wikimedia.org');
    assert.ok(!sources.has(row.commons_url),'duplicate Commons work');
    sources.add(row.commons_url);
    assert.equal(fs.statSync(path.join(media,row.path)).size,row.bytes);
    const index=counts[row.venue]||0;
    assert.deepEqual(display[row.restaurant_url][index],{
      src:'/'+row.path,alt:row.alt,
      credit:{author:row.author,title:row.title,work:row.commons_url,license:row.license,url:row.license_url}
    });
    const entry=credits.split('\n').find(line=>line.includes(row.commons_url));
    assert.ok(entry&&[row.venue,row.title,row.author,row.license,row.license_url].every(value=>entry.includes(value)),
      'missing or mismatched published credit for '+row.title);
    counts[row.venue]=index+1;
  }
  assert.deepEqual(counts,{
    'Bestia':3,'Osteria Mozza':1,'Musso & Frank Grill':4,'Katsuya - L.A. Live':1,
    'La Boucherie':1,'Takami Sushi & Robata Restaurant':3,'Crossroads Kitchen - Melrose':1
  });
});

test('a shipped photo with a partial credit, unsafe link, or wrong branch cannot enter the catalog',t=>{
  const {app,build,file}=fixture(t);
  // Exercise copies so failures cannot overwrite the reviewed manifest or photos.
  fs.writeFileSync(path.join(app,'fixtures/minimal.json'),JSON.stringify({venues}));
  for(const row of shipped){
    fs.mkdirSync(path.dirname(file(row.path)),{recursive:true});
    fs.copyFileSync(path.join(media,row.path),file(row.path));
    assert.deepEqual(build(row)[row.restaurant_url][0].credit.work,row.commons_url);
    for(const key of ['author','title','license_url','commons_url']){
      assert.throws(()=>build({...row,[key]:' '}),/incomplete attribution/);
    }
    for(const key of ['license_url','commons_url']){
      assert.throws(()=>build({...row,[key]:'http://example.test/credit'}),/public HTTPS source/);
      assert.throws(()=>build({...row,[key]:'https://user@example.test/credit'}),/public HTTPS source/);
    }
    assert.throws(()=>build({...row,venue:'Other restaurant'}),/identity differs/);
    assert.throws(()=>build({...row,address:'Different branch'}),/identity differs/);
  }
});
