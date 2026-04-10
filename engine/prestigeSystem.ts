import type { GameDef, GameState } from './types.js';
import type { UnlockSystem } from './unlockSystem.js';
import type { EventBus } from './eventBus.js';

export interface PrestigeSystem {
  evolve(technologyId: string, state: GameState): boolean;
}

export function createPrestigeSystem(
  gamedef: GameDef,
  unlockSystem: UnlockSystem,
  eventBus: EventBus,
): PrestigeSystem {
  function evolve(technologyId: string, state: GameState): boolean {
    const def = gamedef.technologies.find(t => t.id === technologyId);
    if (!def) return false;

    // Validate resetScope at creation time would be better, but check here too
    for (const scope of def.resetScope) {
      if ((scope as string) === 'technologies') {
        throw new Error(
          `[prestigeSystem] "technologies" is not a valid resetScope in technology "${technologyId}"`,
        );
      }
    }

    let conditionMet = false;
    try {
      conditionMet = def.evolutionCondition(state);
    } catch (err) {
      console.error(`[prestigeSystem] Error in evolutionCondition for "${technologyId}":`, err);
    }
    if (!conditionMet) return false;

    // Increment completions
    state.technologies[technologyId].completions += 1;

    // Atomic reset — all scopes before any event
    for (const scope of def.resetScope) {
      if (scope === 'resources') {
        for (const resDef of gamedef.resources) {
          state.resources[resDef.id].amount = resDef.initial ?? 0;
          // lifetime is NOT reset
        }
      } else if (scope === 'producers') {
        for (const prodDef of gamedef.producers) {
          state.producers[prodDef.id].owned = 0;
          // unlocked is NOT reset
        }
      } else if (scope === 'upgrades') {
        for (const upgDef of gamedef.upgrades) {
          state.upgrades[upgDef.id].bought = false;
          // unlocked is NOT reset
        }
      }
    }

    // Permanently reveal unlocks
    for (const id of def.unlocks ?? []) {
      if (state.producers[id]) {
        state.producers[id].unlocked = true;
      } else if (state.upgrades[id]) {
        state.upgrades[id].unlocked = true;
      }
    }

    eventBus.emit('prestige.reset', { technologyId, tier: def.tier });

    // Evaluate unlocks immediately post-reset
    unlockSystem.evaluate(state);

    return true;
  }

  return { evolve };
}
