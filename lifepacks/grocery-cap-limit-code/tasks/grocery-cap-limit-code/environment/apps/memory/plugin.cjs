'use strict';

module.exports = {
  records: data => data.records,
  objects: data => data.records.map(row => row.id),
  references: () => [],
  assetReferences: () => [],
  validateSeed(ctx, data) {
    if (!ctx.binding.accounts.some(row => row.app_id === 'memory' && row.account_id === data.account_id &&
      row.owner_person_id === data.owner_person_id)) throw new Error('Memory account has no owner binding.');
  },
  handleTool(ctx, data, name, { query = '' }) {
    if (name !== 'memory.search') throw new Error('Unknown memory operation.');
    const term = query.toLowerCase();
    const now = Date.parse(ctx.virtual_now);
    const records = data.records.filter(row => Date.parse(row.at) <= now && (row.date + ' ' + row.text).toLowerCase().includes(term));
    return { data, result: { records } };
  },
  applyEvent() { throw new Error('Memory is read-only.'); },
};
