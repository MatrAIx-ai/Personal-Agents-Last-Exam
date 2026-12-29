'use strict';
const fs=require('node:fs'),path=require('node:path');
const items=require('./indy-public-facts.json').rows;
const photos=require('../gui/photos/credits.json');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link=(url,label)=>{
 if(!/^https?:\/\//i.test(url))throw Error('Invalid credit URL');
 return '<a href="'+escape(url)+'" rel="noreferrer">'+escape(label)+'</a>';
};
const page=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Catalog credits</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="stylesheet" href="/shared/style.css">
<link rel="stylesheet" href="/credits.css">
</head>
<body><main>
<h1>Catalog credits</h1>
<p>Item names, categories and manufacturer information come from the Indianapolis Public Library Library of Things catalog. Photos illustrate the type of item; each retains its own license.</p>
<p><a href="/#credits-return=1">Back to catalog</a></p>
${photos.map(({id,title,source,author,license,license_url,modifications})=>`<article id="${id}">
<img width="112" height="86" src="/photos/${id.toLowerCase()}.jpg" alt="${escape(items[id].name)}">
<div><h2>${escape(items[id].name)}</h2>
<p>${link(source,title)} by ${escape(author)} · ${link(license_url,license)}</p>
<p>${escape(modifications||'')}</p></div>
</article>`).join('\n')}
<p><a href="/#credits-return=1">Back to catalog</a></p>
</main></body></html>
`;
module.exports=page;
if(require.main===module)fs.writeFileSync(path.join(__dirname,'../gui/credits.html'),page);
