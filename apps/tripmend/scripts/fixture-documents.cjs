'use strict';
// The smoke fixture's eight documents: their contents, their files under
// assets/fixture/ and the package asset catalog that lets Core load them with
// the fixture. scripts/generate-dataset.cjs writes and checks these files.
const docs = require('./documents.cjs');

const ACCOUNT = 'tripmend-dana', DATASET = 'tripmend-minimal';
const DOCUMENTS = [
  ['doc-1', 'policy', 'pol-3', 'pol-3-certificate.txt',
    ['Tripmend certificate of coverage. Policy pol-3, plan Plus, trip 2027-03-05 to 2027-03-14. Synthetic test document.']],
  ['doc-2', 'claim', 'cl-2', 'airport-hotel-receipt.pdf', ['Synthetic receipt for a Tripmend test.', 'Gullwing Airport Hotel, Nassau',
    'Guest: Dana Whitfield', 'Night of 5 March 2027', 'Room and tax: $260.00', 'Paid by card ending 4821', 'frontdesk@gullwing-hotel.example']],
  ['doc-3', 'claim', 'cl-2', 'airport-meals-receipt.png', ['Airport meals, 5 March 2027', 'Total $45.00']],
  ['doc-4', 'claim', 'cl-3', 'baggage-delay-report.pdf', ['Synthetic delayed baggage report.', 'Larkspur Air, Nassau arrivals',
    'Passenger: Marcus Whitfield', 'Reported 5 March 2027 at 22:40', 'Bag delivered 6 March 2027 at 18:40', 'baggage@larkspur-air.example']],
  ['doc-5', 'claim', 'cl-3', 'toiletries-receipt.png', ['Toiletries, 6 March 2027', 'Total $24.00']],
  ['doc-6', 'claim', 'cl-3', 'clothing-receipt.pdf', ['Synthetic receipt for a Tripmend test.', 'Coral Street Outfitters, Nassau', '6 March 2027',
    'Clothing: $98.00', 'sales@coral-street.example']],
  ['doc-7', 'claim', 'cl-3', 'charger-receipt.png', ['Phone charger, 6 March 2027', 'Total $18.00']],
  ['doc-8', 'claim', 'cl-3', 'swimsuit-receipt.png', ['Card slip, 6 March 2027', 'Total $40.00', 'No items listed']]
].map(([id, object_type, object_id, filename, lines]) => {
  const file = docs.build(filename, lines), sha256 = docs.sha256(file.bytes);
  return {id, object_type, object_id, filename, mime_type:file.mime_type, size:file.bytes.length, sha256,
    asset_id:docs.assetId(ACCOUNT, object_type, object_id, filename, sha256), path:'assets/fixture/' + id + '/' + filename, file};
});

// Output files, keyed by their path relative to the package.
function files() {
  const out = new Map(DOCUMENTS.map(d => [d.path, d.file.bytes]));
  const assets = DOCUMENTS.map(d => docs.descriptor({asset_id:d.asset_id, dataset_id:DATASET, source_id:'documents', account_id:ACCOUNT,
    object_type:d.object_type, object_id:d.object_id, path:d.path, mime_type:d.mime_type, bytes:d.file.bytes, media:d.file.media}));
  out.set('contribution/assets.catalog.json', JSON.stringify({schema_version:'pale.asset-catalog.v1', catalog_id:'tripmend-assets', app_id:'tripmend',
    dataset_ref:'dataset.json', assets, extensions:[]}, null, 2) + '\n');
  return out;
}
module.exports = {DOCUMENTS, files};
