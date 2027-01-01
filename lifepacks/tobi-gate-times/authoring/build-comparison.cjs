#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { packageHashes, verifyPackageFiles } = require('../../../scripts/lifepack/integrity.cjs');
const {build}=require('./build-workspace.cjs');
const source=path.resolve(__dirname,'..');
const manifest=require('../manifest.json');
verifyPackageFiles(source,manifest);
const dest=process.argv[2];
if (!dest) throw Error('Supply a new directory for the comparison');
fs.mkdirSync(dest);
const rel=manifest.tasks[0].path;
fs.cpSync(path.join(source,rel),path.join(dest,rel),{recursive:true});
build(path.join(dest,rel),true);
fs.writeFileSync(path.join(dest,'README.md'),'# Tobi, comparison history\n\nThe same tasks and requests with standard times and immediate departure. Build and run as for the original.\n');
manifest.package_id+='-comparison';
manifest.files=packageHashes(dest);
fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
