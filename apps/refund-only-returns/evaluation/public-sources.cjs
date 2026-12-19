'use strict';
const {products,policy}=require('./catalogue.json');
const salesTerms='https://store.arduino.cc/policies/terms-of-service';
const scale=(source_id,uri,date,description)=>({
 source_id, kind:'collected', description, uri,
 license:'Arduino Official Store Sales Conditions ('+salesTerms+'); this attribution is not a license for product photographs.',
 usage:'review_required',
 collection:{method:'Public factual snapshot; source records date precision only (UTC midnight is a date encoding, not an observed capture time).',collected_at:date+'T00:00:00Z'},
 generation:null
});
module.exports=[
 ...products.map(p=>scale('arduino-'+new URL(p.listing).pathname.split('/').at(-1),p.listing,p.collected_at,
  'Arduino Store listing for '+p.name+': product name, public currency and price; not a historical price observation.')),
 scale('arduino-refund-policy',policy.source_url,policy.collected_at,'Arduino Store refund policy: eligibility and return window facts; no private return or payment records.')
];
