import type { ResourceDef } from '../engine/types.js';

export const resources: ResourceDef[] = [
  {
    id: 'biomass',
    label: 'Biomass',
    description: 'Primordial biological matter harvested from the alien soil.',
    initial: 0,
    cap: 1000,
    displayPriority: 1,
  },
  {
    id: 'energy',
    label: 'Energy',
    description: 'Electrical energy produced by living organisms.',
    initial: 0,
    cap: 500,
    displayPriority: 2,
  },
];
