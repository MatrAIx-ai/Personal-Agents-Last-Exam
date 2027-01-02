'use strict';
const manifest=require('./evidence/legacy-records.manifest.json');
const records=manifest.shards.flatMap(s=>require('./'+s.path).records);
const sourceUrl=manifest.source;
module.exports={records,manifest,sourceUrl};
