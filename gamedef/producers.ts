import type { ProducerDef } from '../engine/types.js';

export const producers: ProducerDef[] = [
  {
    id: 'algaePatch',
    label: 'Algae Patch',
    description: 'A cultivated mat of alien algae. Slowly converts nutrients into biomass.',
    flavor: 'It pulses faintly, as if breathing.',
    cost: { biomass: 10 },
    costScaling: 1.15,
    rates: { biomass: 0.5 },
    starvationBehaviour: 'pause',
    unlockCondition: (state) => (state.resources['biomass']?.amount ?? 0) >= 5,
    maxOwned: null,
  },
  {
    id: 'solarEel',
    label: 'Solar Eel',
    description: 'A bioluminescent eel that converts biomass into electrical energy.',
    flavor: '"Never look directly at a solar eel." — escape pod manual, p. 47',
    cost: { biomass: 50, energy: 20 },
    costScaling: 1.18,
    rates: { energy: 1.0, biomass: -0.2 },
    starvationBehaviour: 'scale',
    unlockCondition: (state) =>
      (state.resources['biomass']?.lifetime ?? 0) >= 50 &&
      (state.producers['algaePatch']?.owned ?? 0) >= 3,
    maxOwned: null,
  },
];
