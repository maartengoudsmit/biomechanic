import { describe, it, expect } from 'vitest';
import { createEffectEngine } from '../effectEngine.js';
import { createState } from '../state.js';
import type { GameDef } from '../types.js';

// Minimal gamedef for testing
const baseGamedef: GameDef = {
  resources: [
    { id: 'biomass', label: 'Biomass', description: '', cap: 1000 },
    { id: 'energy', label: 'Energy', description: '', cap: 500 },
  ],
  producers: [
    {
      id: 'algaePatch',
      label: 'Algae Patch',
      description: '',
      cost: { biomass: 10 },
      costScaling: 1.15,
      rates: { biomass: 0.5 },
    },
  ],
  upgrades: [
    {
      id: 'rateAdd',
      label: 'Rate Add',
      description: '',
      cost: { biomass: 50 },
      effects: [
        {
          target: { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' },
          operation: 'add',
          value: 1,
        },
      ],
    },
    {
      id: 'rateMul',
      label: 'Rate Mul',
      description: '',
      cost: { biomass: 100 },
      effects: [
        {
          target: { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' },
          operation: 'multiply',
          value: 2,
        },
      ],
    },
    {
      id: 'scalingReduce',
      label: 'Scaling Reduce',
      description: '',
      cost: { biomass: 50 },
      effects: [
        {
          target: { type: 'producerScaling', producer: 'algaePatch' },
          operation: 'add',
          value: -0.1,
        },
      ],
    },
    {
      id: 'wildcardRate',
      label: 'Wildcard Rate',
      description: '',
      cost: { biomass: 50 },
      effects: [
        {
          target: { type: 'producerRate', producer: '*', resource: '*' },
          operation: 'add',
          value: 0.5,
        },
      ],
    },
  ],
  technologies: [
    {
      id: 'techA',
      label: 'Tech A',
      tier: 1,
      evolutionCondition: () => false,
      prestigeEffects: [
        {
          target: { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' },
          operation: 'multiply',
          value: 3,
        },
      ],
      resetScope: ['resources'],
    },
  ],
  actions: [
    {
      id: 'scrape',
      label: 'Scrape',
      description: '',
      yields: { biomass: 1 },
    },
  ],
};

function makeState(gamedef: GameDef) {
  return createState(gamedef);
}

describe('effectEngine.resolve', () => {
  it('returns baseValue unchanged with no active effects', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    const result = ee.resolve(5, { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' }, state);
    expect(result).toBe(5);
  });

  it('applies additive effect', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    state.upgrades['rateAdd'].bought = true;
    // base 5 + add 1 = 6, no multiplier
    const result = ee.resolve(5, { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' }, state);
    expect(result).toBe(6);
  });

  it('applies multiplicative effect', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    state.upgrades['rateMul'].bought = true;
    // base 5 * 2 = 10
    const result = ee.resolve(5, { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' }, state);
    expect(result).toBe(10);
  });

  it('applies additive before multiplicative: (base + add) * mul', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    state.upgrades['rateAdd'].bought = true;
    state.upgrades['rateMul'].bought = true;
    // (5 + 1) * 2 = 12, not 5*2 + 1 = 11
    const result = ee.resolve(5, { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' }, state);
    expect(result).toBe(12);
  });

  it('stacks multiple multipliers multiplicatively', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    state.upgrades['rateMul'].bought = true;
    state.technologies['techA'].completions = 1;
    // base 5, multipliers: 2 * 3 = 6 → 5 * 6 = 30
    const result = ee.resolve(5, { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' }, state);
    expect(result).toBe(30);
  });

  it('effects from both upgrades and technologies are combined', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    state.upgrades['rateAdd'].bought = true;   // +1
    state.technologies['techA'].completions = 1; // *3
    // (5 + 1) * 3 = 18
    const result = ee.resolve(5, { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' }, state);
    expect(result).toBe(18);
  });
});

describe('effectEngine wildcard matching', () => {
  it('wildcard producer and resource matches any producer/resource', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    state.upgrades['wildcardRate'].bought = true;
    // base 2, wildcard adds 0.5 → 2.5
    const result = ee.resolve(2, { type: 'producerRate', producer: 'algaePatch', resource: 'biomass' }, state);
    expect(result).toBe(2.5);
  });
});

describe('effectEngine.getProducerCost', () => {
  it('returns base cost when no effects active and owned=0', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    const cost = ee.getProducerCost('algaePatch', state);
    // ceil(10 * 1.15^0) = 10
    expect(cost['biomass']).toBe(10);
  });

  it('scales cost with owned count', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    state.producers['algaePatch'].owned = 2;
    const cost = ee.getProducerCost('algaePatch', state);
    // ceil(10 * 1.15^2) = ceil(13.225) = 14
    expect(cost['biomass']).toBe(14);
  });

  it('applies producerScaling floor at 1.001', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    state.upgrades['scalingReduce'].bought = true;
    state.producers['algaePatch'].owned = 1;
    // effectiveScaling = max(1.001, 1.15 - 0.1) = 1.05
    const cost = ee.getProducerCost('algaePatch', state);
    // ceil(10 * 1.05^1) = ceil(10.5) = 11
    expect(cost['biomass']).toBe(11);
  });

  it('enforces scaling floor of 1.001 even with extreme reduction', () => {
    // Create a gamedef where scaling reduction exceeds the base
    const gd: GameDef = {
      ...baseGamedef,
      upgrades: [
        {
          id: 'massiveReduction',
          label: '',
          description: '',
          cost: {},
          effects: [
            {
              target: { type: 'producerScaling', producer: 'algaePatch' },
              operation: 'add',
              value: -10, // would bring scaling below 1
            },
          ],
        },
      ],
      technologies: [],
    };
    const ee = createEffectEngine(gd);
    const state = makeState(gd);
    state.upgrades['massiveReduction'].bought = true;
    state.producers['algaePatch'].owned = 1;
    const cost = ee.getProducerCost('algaePatch', state);
    // effectiveScaling = max(1.001, 1.15 - 10) = 1.001
    // ceil(10 * 1.001^1) = ceil(10.01) = 11
    expect(cost['biomass']).toBe(11);
  });
});

describe('effectEngine.getResourceCap', () => {
  it('returns cap value', () => {
    const ee = createEffectEngine(baseGamedef);
    const state = makeState(baseGamedef);
    expect(ee.getResourceCap('biomass', state)).toBe(1000);
  });

  it('returns Infinity when cap is null', () => {
    const gd: GameDef = {
      ...baseGamedef,
      resources: [{ id: 'biomass', label: '', description: '', cap: null }],
      upgrades: [],
      technologies: [],
    };
    const ee = createEffectEngine(gd);
    const state = makeState(gd);
    expect(ee.getResourceCap('biomass', state)).toBe(Infinity);
  });
});

describe('effectEngine.validate', () => {
  it('throws on unknown target type', () => {
    const gd: GameDef = {
      ...baseGamedef,
      upgrades: [
        {
          id: 'bad',
          label: '',
          description: '',
          cost: {},
          effects: [{ target: { type: 'unknownType' as never }, operation: 'add', value: 1 }],
        },
      ],
      technologies: [],
    };
    const ee = createEffectEngine(gd);
    expect(() => ee.validate(gd)).toThrow(/Unknown target type/);
  });

  it('throws when producerScaling uses multiply', () => {
    const gd: GameDef = {
      ...baseGamedef,
      upgrades: [
        {
          id: 'bad',
          label: '',
          description: '',
          cost: {},
          effects: [
            {
              target: { type: 'producerScaling', producer: 'algaePatch' },
              operation: 'multiply',
              value: 2,
            },
          ],
        },
      ],
      technologies: [],
    };
    const ee = createEffectEngine(gd);
    expect(() => ee.validate(gd)).toThrow(/producerScaling/);
  });

  it('throws on unknown producer id in effect', () => {
    const gd: GameDef = {
      ...baseGamedef,
      upgrades: [
        {
          id: 'bad',
          label: '',
          description: '',
          cost: {},
          effects: [
            {
              target: { type: 'producerRate', producer: 'nonexistent', resource: 'biomass' },
              operation: 'add',
              value: 1,
            },
          ],
        },
      ],
      technologies: [],
    };
    const ee = createEffectEngine(gd);
    expect(() => ee.validate(gd)).toThrow(/nonexistent/);
  });

  it('does not throw on valid gamedef', () => {
    const ee = createEffectEngine(baseGamedef);
    expect(() => ee.validate(baseGamedef)).not.toThrow();
  });
});
