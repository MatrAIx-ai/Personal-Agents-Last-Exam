'use strict';
const d=require('../data/evaluation-v1.json'), t=x=>Date.parse(x);
const since=(iso,minutes)=>new Date(t(iso)+minutes*60_000).toISOString();
const real=(m,p)=>d.cases.find(c=>c.source==='nyc311-snapshot'&&c.created_at.startsWith('2026-'+m)&&p(c));
const june=real('06',c=>c.recorded_closed_at?.startsWith('2026-06')&&t(c.recorded_closed_at)-t(c.created_at)>3600_000&&c.descriptor);
if(!june)throw new Error('Historical fixture has no June as-of validation anchor.');
module.exports={june,since,real};
