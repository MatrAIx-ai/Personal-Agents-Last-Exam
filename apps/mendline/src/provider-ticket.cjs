'use strict';
// A provider's production draft is a separately identified scope. It may differ
// from the estimate's part selection; only a fresh exact-ticket approval permits work.
function scope(data,j,t,q){
 if(!t.provider_ticket_spec_id)return q;
 const s=(data.provider_ticket_specs||[]).find(s=>s.id===t.provider_ticket_spec_id);
 if(!s||s.item_id!==j.item_id||s.service_episode!==j.service_episode||s.assessment_spec_id!==q.assessment_spec_id||s.method!==q.method)throw Error('Provider ticket specification does not match this item, episode and quote.');
 return {...q,part_ids:s.part_ids,part_costs:s.part_costs};
}
module.exports={scope};
