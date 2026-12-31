'use strict';
const GROUPS = ['g1-recipes', 'g2-organizers', 'g3-planner', 'g4-shopping'].map(g => require('./' + g + '.cjs'));
// The base package has 22 tools (11 reads, 11 writes); each group adds its own.
module.exports = {TOOLS: 22 + GROUPS.reduce((a, g) => a + g.tools, 0), READS: Object.assign({}, ...GROUPS.map(g => g.reads))};
