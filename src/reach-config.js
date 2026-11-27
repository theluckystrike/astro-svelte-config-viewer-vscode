'use strict';
module.exports = {
  prefix: 'zovoAstroview',
  triesKey: 'zovoAstroview.proTrial',
  slot: '#protools',
  tools: [
    { id: 'auditAstroSvelteConfig', title: 'Audit Astro & Svelte config security', command: 'zovoAstroview.auditAstroSvelteConfig' },
    { id: 'diffAstroSvelteConfigs', title: 'Compare two framework configs', command: 'zovoAstroview.diffAstroSvelteConfigs' },
    { id: 'exportAstroSvelteInventory', title: 'Export framework config inventory', command: 'zovoAstroview.exportAstroSvelteInventory' },
  ],
};
