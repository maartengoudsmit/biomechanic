import { describe, it, expect, vi } from 'vitest';
import { createPrestigeSystem } from '../prestigeSystem.js';
import { createUnlockSystem } from '../unlockSystem.js';
import { createEventBus } from '../eventBus.js';
import { createState } from '../state.js';
import type { GameDef } from '../types.js';

const gamedef: GameDef = {
  resources: [
    { id: 'biomass', label: '', description: '', initial: 0, cap: 1000 },
  ],
  producers: [
    {
      id: 'algae',
      label: '',
      description: '',
      cost: {},
      costScaling: 1.15,
      rates: {},
    },
    {
      id: 'lockedProducer',
      label: '',
      description: '',
      cost: {},
      costScaling: 1.15,
      rates: {},
    },
  ],
  upgrades: [
    {
      id: 'upg1',
      label: '',
      description: '',
      cost: {},
      effects: [],
    },
  ],
  technologies: [
    {
      id: 'evo1',
      label: 'Evolution 1',
      tier: 1,
      evolutionCondition: (state) => state.resources['biomass'].amount >= 10,
      prestigeEffects: [],
      resetScope: ['resources', 'producers', 'upgrades'],
      unlocks: ['lockedProducer'],
    },
    {
      id: 'evo2',
      label: 'Evolution 2',
      tier: 1,
      evolutionCondition: () => true,
      prestigeEffects: [],
      resetScope: ['resources'],
    },
  ],
  actions: [],
};

function setup() {
  const bus = createEventBus();
  const unlockSystem = createUnlockSystem(gamedef, bus);
  const ps = createPrestigeSystem(gamedef, unlockSystem, bus);
  const state = createState(gamedef);
  return { bus, ps, state };
}

describe('prestigeSystem.evolve', () => {
  it('returns false if evolutionCondition not met', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 0; // needs 10
    expect(ps.evolve('evo1', state)).toBe(false);
    expect(state.technologies['evo1'].completions).toBe(0);
  });

  it('returns true and increments completions when condition met', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 10;
    expect(ps.evolve('evo1', state)).toBe(true);
    expect(state.technologies['evo1'].completions).toBe(1);
  });

  it('resets resource amounts but preserves lifetime', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 10;
    state.resources['biomass'].lifetime = 999;
    ps.evolve('evo1', state);
    expect(state.resources['biomass'].amount).toBe(0); // reset to initial
    expect(state.resources['biomass'].lifetime).toBe(999); // preserved
  });

  it('resets producer owned but preserves unlocked', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 10;
    state.producers['algae'].owned = 5;
    state.producers['algae'].unlocked = true;
    ps.evolve('evo1', state);
    expect(state.producers['algae'].owned).toBe(0); // reset
    expect(state.producers['algae'].unlocked).toBe(true); // preserved
  });

  it('resets upgrade bought but preserves unlocked', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 10;
    state.upgrades['upg1'].bought = true;
    state.upgrades['upg1'].unlocked = true;
    ps.evolve('evo1', state);
    expect(state.upgrades['upg1'].bought).toBe(false); // reset
    expect(state.upgrades['upg1'].unlocked).toBe(true); // preserved
  });

  it('applies unlocks unconditionally after reset', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 10;
    expect(state.producers['lockedProducer'].unlocked).toBe(false);
    ps.evolve('evo1', state);
    expect(state.producers['lockedProducer'].unlocked).toBe(true);
  });

  it('emits prestige.reset event', () => {
    const { ps, state, bus } = setup();
    const handler = vi.fn();
    bus.on('prestige.reset', handler);
    state.resources['biomass'].amount = 10;
    ps.evolve('evo1', state);
    expect(handler).toHaveBeenCalledWith({ technologyId: 'evo1', tier: 1 });
  });

  it('only resets specified scopes', () => {
    // evo2 only resets 'resources', not producers or upgrades
    const { ps, state } = setup();
    state.producers['algae'].owned = 5;
    state.upgrades['upg1'].bought = true;
    ps.evolve('evo2', state); // evolutionCondition: always true
    expect(state.producers['algae'].owned).toBe(5); // not reset
    expect(state.upgrades['upg1'].bought).toBe(true); // not reset
  });

  it('throws if resetScope contains "technologies"', () => {
    const gd: GameDef = {
      ...gamedef,
      technologies: [
        {
          id: 'bad',
          label: '',
          tier: 1,
          evolutionCondition: () => true,
          prestigeEffects: [],
          resetScope: ['technologies' as never],
        },
      ],
    };
    const bus = createEventBus();
    const unlockSystem = createUnlockSystem(gd, bus);
    const ps = createPrestigeSystem(gd, unlockSystem, bus);
    const state = createState(gd);
    expect(() => ps.evolve('bad', state)).toThrow(/"technologies"/);
  });
});
