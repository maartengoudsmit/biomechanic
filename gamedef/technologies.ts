import type { TechnologyDef } from '../engine/types.js';

export const technologies: TechnologyDef[] = [
  {
    id: 'primordialEvolution',
    label: 'Primordial Evolution',
    tier: 1,
    evolutionCondition: (state) =>
      (state.resources['biomass']?.lifetime ?? 0) >= 500 &&
      (state.producers['algaePatch']?.owned ?? 0) >= 10,
    prestigeEffects: [
      {
        target: { type: 'globalMultiplier', resource: 'biomass' },
        operation: 'multiply',
        // +10% per completion
        value: (state) => 1 + 0.1 * (state.technologies['primordialEvolution']?.completions ?? 0),
      },
    ],
    resetScope: ['resources', 'producers', 'upgrades'],
    unlocks: ['solarEel'],
  },
];
