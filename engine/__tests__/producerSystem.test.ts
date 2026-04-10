import { describe, it, expect, vi } from 'vitest';
import { createProducerSystem } from '../producerSystem.js';
import { createEffectEngine } from '../effectEngine.js';
import { createEventBus } from '../eventBus.js';
import { createState } from '../state.js';
import type { GameDef, GameState } from '../types.js';

const gamedef: GameDef = {
  resources: [
    { id: 'biomass', label: 'Biomass', description: '', cap: 1000 },
    { id: 'energy', label: 'Energy', description: '', cap: 500 },
  ],
  producers: [
    {
      id: 'producer',
      label: 'Producer',
      description: '',
      cost: { biomass: 10 },
      costScaling: 1.15,
      rates: { biomass: 1 },
      starvationBehaviour: 'pause',
    },
    {
      id: 'consumer',
      label: 'Consumer',
      description: '',
      cost: { biomass: 10 },
      costScaling: 1.15,
      rates: { energy: 1, biomass: -0.5 },
      starvationBehaviour: 'scale',
    },
    {
      id: 'pauser',
      label: 'Pauser',
      description: '',
      cost: { biomass: 10 },
      costScaling: 1.15,
      rates: { energy: 1, biomass: -1 },
      starvationBehaviour: 'pause',
    },
  ],
  upgrades: [],
  technologies: [],
  actions: [],
};

function setup() {
  const bus = createEventBus();
  const ee = createEffectEngine(gamedef);
  const ps = createProducerSystem(gamedef, ee, bus);
  const state = createState(gamedef);
  return { bus, ee, ps, state };
}

describe('producerSystem.tick', () => {
  it('produces resources per owned count and delta', () => {
    const { ps, state } = setup();
    state.producers['producer'].owned = 2;
    ps.tick(state, 1); // 1 second
    // 1 rate * 2 owned * 1s = +2
    expect(state.resources['biomass'].amount).toBe(2);
  });

  it('increments lifetime only on production', () => {
    const { ps, state } = setup();
    state.producers['producer'].owned = 1;
    ps.tick(state, 1);
    expect(state.resources['biomass'].lifetime).toBe(1);
  });

  it('does not increment lifetime on consumption', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 10;
    state.producers['consumer'].owned = 1;
    const lifetimeBefore = state.resources['biomass'].lifetime;
    ps.tick(state, 1);
    expect(state.resources['biomass'].lifetime).toBe(lifetimeBefore);
  });

  it('emits resources.changed with affected ids', () => {
    const { ps, state, bus } = setup();
    const handler = vi.fn();
    bus.on('resources.changed', handler);
    state.producers['producer'].owned = 1;
    ps.tick(state, 1);
    expect(handler).toHaveBeenCalledWith({ changed: expect.arrayContaining(['biomass']) });
  });

  it('does not emit resources.changed if nothing changed', () => {
    const { ps, state, bus } = setup();
    const handler = vi.fn();
    bus.on('resources.changed', handler);
    // No producers owned → nothing changes
    ps.tick(state, 1);
    expect(handler).not.toHaveBeenCalled();
  });

  it('clamps amount to cap', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 999;
    state.producers['producer'].owned = 10;
    ps.tick(state, 1); // would add 10, cap is 1000
    expect(state.resources['biomass'].amount).toBe(1000);
  });

  it('clamps amount to 0 minimum', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 0;
    state.producers['consumer'].owned = 1;
    ps.tick(state, 1); // tries to consume 0.5 biomass, but has 0
    // scale behaviour: scaleFactor = 0/0.5 = 0 → no production either
    expect(state.resources['biomass'].amount).toBeGreaterThanOrEqual(0);
  });

  it('pause starvation: skips producer when insufficient resources', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 0;
    state.producers['pauser'].owned = 1;
    ps.tick(state, 1); // needs 1 biomass, has 0 → paused
    // energy should NOT increase
    expect(state.resources['energy'].amount).toBe(0);
  });

  it('scale starvation: scales output to available resources', () => {
    const { ps, state } = setup();
    // consumer: rates { energy: +1, biomass: -0.5 }, owned=1, delta=1
    // needs 0.5 biomass; has 0.25 → scaleFactor = 0.25/0.5 = 0.5
    state.resources['biomass'].amount = 0.25;
    state.resources['energy'].amount = 0;
    state.producers['consumer'].owned = 1;
    ps.tick(state, 1);
    // energy += 1 * 1 * 1 * 0.5 = 0.5
    expect(state.resources['energy'].amount).toBeCloseTo(0.5, 5);
  });

  it('starvation checks use snapshot at start of tick, not running total', () => {
    const { ps, state } = setup();
    // Both producer (adds biomass) and pauser (consumes biomass) owned=1
    // Start with 0 biomass. Pauser needs 1 biomass → should be paused.
    // Even though producer adds 1 biomass during same tick, starvation uses start snapshot.
    state.producers['producer'].owned = 1;
    state.producers['pauser'].owned = 1;
    state.resources['biomass'].amount = 0;
    ps.tick(state, 1);
    // pauser is paused (0 biomass at start), energy stays 0
    expect(state.resources['energy'].amount).toBe(0);
    // producer adds 1 biomass
    expect(state.resources['biomass'].amount).toBe(1);
  });
});

describe('producerSystem.buy', () => {
  it('returns false if cannot afford', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 5; // cost is 10
    expect(ps.buy('producer', state)).toBe(false);
    expect(state.producers['producer'].owned).toBe(0);
  });

  it('returns true and increments owned on success', () => {
    const { ps, state } = setup();
    state.resources['biomass'].amount = 10;
    expect(ps.buy('producer', state)).toBe(true);
    expect(state.producers['producer'].owned).toBe(1);
    expect(state.resources['biomass'].amount).toBe(0);
  });

  it('emits producer.bought on success', () => {
    const { ps, state, bus } = setup();
    const handler = vi.fn();
    bus.on('producer.bought', handler);
    state.resources['biomass'].amount = 10;
    ps.buy('producer', state);
    expect(handler).toHaveBeenCalledWith({ id: 'producer', owned: 1 });
  });

  it('respects maxOwned limit', () => {
    const gd: GameDef = {
      ...gamedef,
      producers: [
        {
          id: 'limited',
          label: '',
          description: '',
          cost: { biomass: 1 },
          costScaling: 1,
          rates: {},
          maxOwned: 1,
        },
      ],
    };
    const bus = createEventBus();
    const ee = createEffectEngine(gd);
    const ps = createProducerSystem(gd, ee, bus);
    const state = createState(gd);
    state.resources['biomass'].amount = 100;
    expect(ps.buy('limited', state)).toBe(true);
    expect(ps.buy('limited', state)).toBe(false);
    expect(state.producers['limited'].owned).toBe(1);
  });
});
