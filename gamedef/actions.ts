import type { ActionDef } from '../engine/types.js';

export const actions: ActionDef[] = [
  {
    id: 'scrape',
    label: 'Scrape',
    description: 'Scrape biological residue from the crash site wreckage.',
    flavor: 'Every gram counts.',
    yields: { biomass: 1 },
    cooldown: null,
    automationUpgrade: null,
    unlockCondition: () => true, // always unlocked from the start
  },
];
