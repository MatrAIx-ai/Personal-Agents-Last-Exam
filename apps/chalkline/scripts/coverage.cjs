'use strict';
const fs=require('node:fs'),path=require('node:path');
const seed=require('../dataset/seeds/gym-001.json');
const fields={certifications:'issued_at',guest_passes:'issued_at',sends:'logged_at',routes:'set_at',competitions:'starts_at'};
const out={counts:{},monthly:{},focus_member:{}};
for(const [coll,f] of Object.entries(fields)){out.counts[coll]=seed[coll].length;out.monthly[coll]={};for(let i=0;i<24;i++){const k=`${2025+Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`;out.monthly[coll][k]=seed[coll].filter(r=>String(r[f]).startsWith(k)).length;}}
out.counts.memberships=seed.memberships.length;out.counts.current_routes=seed.routes.filter(r=>r.status==='current').length;
for(const coll of ['certifications','guest_passes','sends'])out.focus_member[coll]=seed[coll].filter(r=>r.member_id==='member-001').length;
console.log(JSON.stringify(out,null,2));
