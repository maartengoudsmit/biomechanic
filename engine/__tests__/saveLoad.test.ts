import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createSaveLoad } from '../saveLoad.js';
import { createEventBus } from '../eventBus.js';
import { createState } from '../state.js';
import type { GameDef } from '../types.js';

const gamedef: GameDef = {
  resources: [{ id: 'biomass', label: '', description: '', cap: 1000 }],
  producers: [{ id: 'algae', label: '', description: '', cost: {}, costScaling: 1.15, rates: {} }],
  upgrades: [{ id: 'upg', label: '', description: '', cost: {}, effects: [] }],
  technologies: [{
    id: 'tech',
    label: '',
    tier: 1,
    evolutionCondition: () => false,
    prestigeEffects: [],
    resetScope: [],
  }],
  actions: [{ id: 'act', label: '', description: '', yields: {} }],
};

// Mock localStorage
const storage: Record<string, string> = {};
const localStorageMock = {
  getItem: (key: string) => storage[key] ?? null,
  setItem: (key: string, value: string) => { storage[key] = value; },
  removeItem: (key: string) => { delete storage[key]; },
};

beforeEach(() => {
  Object.keys(storage).forEach(k => delete storage[k]);
  vi.stubGlobal('localStorage', localStorageMock);
});

describe('saveLoad', () => {
  it('returns null when no save exists', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    const result = sl.load(state);
    expect(result).toBeNull();
  });

  it('saves and loads state', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    state.resources['biomass'].amount = 42;
    state.producers['algae'].owned = 3;
    sl.save(state);

    const freshState = createState(gamedef);
    sl.load(freshState);
    expect(freshState.resources['biomass'].amount).toBe(42);
    expect(freshState.producers['algae'].owned).toBe(3);
  });

  it('does not copy unknown keys from saved state into fresh state', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    sl.save(state);

    // Manually inject an unknown key into saved data
    const raw = JSON.parse(storage['exogenesis_save']);
    raw.resources['biomass']['unknownKey'] = 'hacked';
    storage['exogenesis_save'] = JSON.stringify(raw);

    const freshState = createState(gamedef);
    sl.load(freshState);
    expect((freshState.resources['biomass'] as Record<string, unknown>)['unknownKey']).toBeUndefined();
  });

  it('calculates offline seconds from savedAt', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    sl.save(state);

    // Fake savedAt to be 60 seconds ago
    const raw = JSON.parse(storage['exogenesis_save']);
    raw.meta.savedAt = Date.now() - 60_000;
    storage['exogenesis_save'] = JSON.stringify(raw);

    const freshState = createState(gamedef);
    const offlineSec = sl.load(freshState);
    expect(offlineSec).toBeCloseTo(60, 0);
  });

  it('caps offline progress at 8 hours', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    sl.save(state);

    const raw = JSON.parse(storage['exogenesis_save']);
    raw.meta.savedAt = Date.now() - 100 * 3600 * 1000; // 100 hours ago
    storage['exogenesis_save'] = JSON.stringify(raw);

    const freshState = createState(gamedef);
    const offlineSec = sl.load(freshState);
    expect(offlineSec).toBe(8 * 3600);
  });

  it('emits save.loaded on successful load', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    sl.save(state);

    const handler = vi.fn();
    bus.on('save.loaded', handler);

    const freshState = createState(gamedef);
    sl.load(freshState);
    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ offlineSec: expect.any(Number) }));
  });

  it('deleteSave removes the save', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    sl.save(state);
    sl.deleteSave();

    const freshState = createState(gamedef);
    expect(sl.load(freshState)).toBeNull();
  });

  it('does not mutate live state meta when saving', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    const metaBefore = { ...state.meta };
    sl.save(state);
    expect(state.meta).toEqual(metaBefore);
  });

  it('new gamedef entities present in freshState after loading old save', () => {
    const bus = createEventBus();
    const sl = createSaveLoad(gamedef, bus);
    const state = createState(gamedef);
    state.resources['biomass'].amount = 10;
    sl.save(state);

    // New gamedef adds a resource not in the save
    const newGamedef: GameDef = {
      ...gamedef,
      resources: [
        ...gamedef.resources,
        { id: 'energy', label: '', description: '', cap: 500 },
      ],
    };
    const newBus = createEventBus();
    const newSl = createSaveLoad(newGamedef, newBus);
    const freshState = createState(newGamedef);
    newSl.load(freshState);

    expect(freshState.resources['biomass'].amount).toBe(10); // restored
    expect(freshState.resources['energy'].amount).toBe(0);   // default
  });
});
