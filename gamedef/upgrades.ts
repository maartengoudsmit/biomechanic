import type { UpgradeDef } from '../engine/types.js';

export const upgrades: UpgradeDef[] = [
  {
    id: 'efficientGrowth',
    label: 'Efficient Growth',
    description: 'Optimised nutrient cycling increases algae output by 0.5 biomass/s per patch.',
    cost: { biomass: 75 },
    effects: [
      {
        target: { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' },
        operation: 'add',
        value: 0.5,
      },
    ],
    unlockCondition: (state) => (state.producers['algaePatch']?.owned ?? 0) >= 5,
  },
  {
    id: 'solarBoost',
    label: 'Solar Boost',
    description: 'Selective pressure doubles energy output from solar eels.',
    cost: { biomass: 200, energy: 50 },
    effects: [
      {
        target: { type: 'producerRate', producer: 'solarEel', resource: 'energy' },
        operation: 'multiply',
        value: 2,
      },
    ],
    unlockCondition: (state) => (state.producers['solarEel']?.owned ?? 0) >= 2,
  },
];
