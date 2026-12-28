#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
const file=path.join(__dirname,'../fixtures/evaluation-history.json'),dataset=JSON.parse(fs.readFileSync(file,'utf8')),args=process.argv.slice(2),option=name=>{const index=args.indexOf(name);return index<0?null:args[index+1];},month=option('--month'),action=option('--action');
if(month&&!/^\d{4}-\d{2}$/.test(month))throw Error('--month must be YYYY-MM');
if(action&&!['registration','renewal','transfer'].includes(action))throw Error('--action must be registration, renewal or transfer');
const records=dataset.records.filter(row=>(!month||row.occurred_at.startsWith(month))&&(!action||row.action_category===action));
process.stdout.write(JSON.stringify({dataset_id:dataset.dataset_id,month,action,count:records.length,records},null,2)+'\n');
