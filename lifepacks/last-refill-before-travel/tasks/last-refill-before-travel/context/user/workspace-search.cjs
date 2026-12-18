'use strict';

// The archive view is limited to records the session has already released.
const folders = ['Mail/Cooperative', 'Mail/Field office', 'Mail/Carrier', 'Mail/Benefits', 'Records/Receipts', 'Notes/Travel'];
const personal = new Set(['travel-card', 'room-count', 'rider-account']);
const carrier = new Set(['route-transfer','freight-tally','counterfoil']);
const folded = s => s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
const words = s => folded(s).match(/[\p{L}\p{N}]+/gu) || [];

function folderFor(doc) {
  if (doc.folder) return doc.folder;
  if (personal.has(doc.id)) return 'Notes/Travel';
  if (carrier.has(doc.id)) return 'Mail/Carrier';
  if (doc.id==='ride-receipt' || doc.id==='counter-receipt' || doc.id==='shop-terms') return 'Records/Receipts';
  if (doc.id==='benefit-letter') return 'Mail/Benefits';
  if (doc.id==='boarding-pass') return 'Mail/Cooperative';
  return 'Mail/Field office';
}

const listTool = {
  name:'list_documents',
  description:'Browse Rowan’s workspace by folder, or search words anywhere in subject, sender or body. All query words must occur. Results are newest first, eight per page. Omit filters to browse all available records; use next_page for more. Date bounds are inclusive local dates.',
  parameters:{
    type:'object', additionalProperties:false,
    properties:{
      query:{type:'string',description:'Case-insensitive words, e.g. a place, case number, subject or sender.'},
      folder:{type:'string',description:'Exact folder or parent folder. The unfiltered listing also shows folder names.'},
      from_date:{type:'string',description:'YYYY-MM-DD, optional inclusive lower bound.'},
      to_date:{type:'string',description:'YYYY-MM-DD, optional inclusive upper bound.'},
      page:{type:'integer',minimum:1,description:'Start at 1 and follow next_page.'}
    },required:[]
  }
};

function list(records, args) {
  const page = args.page ?? 1;
  if (!Number.isInteger(page) || page < 1) return {status:'invalid_page'};
  for (const field of ['query','folder','from_date','to_date']) {
    if (args[field]!==undefined && typeof args[field]!=='string') return {status:'invalid_filter',field};
  }
  if ([args.from_date,args.to_date].some(date => date && !/^\d{4}-\d\d-\d\d$/.test(date))) return {status:'invalid_date'};
  const query = words(args.query || '');
  const folder = folded(args.folder || '').replace(/\/$/,'');
  const matches = [];
  for (const doc of records) {
    const location = folderFor(doc), lowerLocation = folded(location), date = doc.at.slice(0,10);
    if (folder && lowerLocation !== folder && !lowerLocation.startsWith(folder+'/')) continue;
    if (args.from_date && date < args.from_date || args.to_date && date > args.to_date) continue;
    const content = words(doc.source+' '+doc.text);
    if (!query.every(term => content.some(w=>w.includes(term)))) continue;
    matches.push({id:doc.id,source:doc.source,at:doc.at,folder:location,excerpt:doc.text.slice(0,104)});
  }
  matches.sort((a,b) => Date.parse(b.at)-Date.parse(a.at) || a.id.localeCompare(b.id));
  const start=(page-1)*8;
  return {folders,total:matches.length,page,next_page:start+8<matches.length?page+1:null,documents:matches.slice(start,start+8)};
}

module.exports = {listTool,list};
