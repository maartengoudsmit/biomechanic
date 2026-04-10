import type { GameDef, GameState } from './types.js';

export function createState(gamedef: GameDef): GameState {
  const now = Date.now();

  const resources: GameState['resources'] = {};
  for (const def of gamedef.resources) {
    resources[def.id] = {
      amount: def.initial ?? 0,
      lifetime: 0,
    };
  }

  const producers: GameState['producers'] = {};
  for (const def of gamedef.producers) {
    producers[def.id] = {
      owned: 0,
      unlocked: false,
    };
  }

  const upgrades: GameState['upgrades'] = {};
  for (const def of gamedef.upgrades) {
    upgrades[def.id] = {
      bought: false,
      unlocked: false,
    };
  }

  const technologies: GameState['technologies'] = {};
  for (const def of gamedef.technologies) {
    technologies[def.id] = {
      unlocked: false,
      completions: 0,
    };
  }

  const actions: GameState['actions'] = {};
  for (const def of gamedef.actions) {
    actions[def.id] = {
      unlocked: false,
      lastUsed: null,
      totalUses: 0,
    };
  }

  return {
    resources,
    producers,
    upgrades,
    technologies,
    actions,
    meta: {
      startedAt: now,
      lastTick: now,
      totalPlayTime: 0,
      version: 1,
    },
  };
}
