import type { GameDef, GameState } from './types.js';
import type { EventBus } from './eventBus.js';

export interface UnlockSystem {
  evaluate(state: GameState): void;
}

export function createUnlockSystem(gamedef: GameDef, eventBus: EventBus): UnlockSystem {
  function tryCondition(
    fn: ((s: GameState) => boolean) | undefined,
    state: GameState,
    context: string,
  ): boolean {
    if (!fn) return false;
    try {
      return fn(state);
    } catch (err) {
      console.error(`[unlockSystem] Error in condition for ${context}:`, err);
      return false;
    }
  }

  function evaluate(state: GameState): void {
    for (const def of gamedef.producers) {
      const ps = state.producers[def.id];
      if (!ps || ps.unlocked) continue;
      if (tryCondition(def.unlockCondition, state, `producer "${def.id}"`)) {
        ps.unlocked = true;
        eventBus.emit('unlock.triggered', { type: 'producer', id: def.id });
      }
    }

    for (const def of gamedef.upgrades) {
      const us = state.upgrades[def.id];
      if (!us || us.unlocked) continue;
      if (tryCondition(def.unlockCondition, state, `upgrade "${def.id}"`)) {
        us.unlocked = true;
        eventBus.emit('unlock.triggered', { type: 'upgrade', id: def.id });
      }
    }

    for (const def of gamedef.technologies) {
      const ts = state.technologies[def.id];
      if (!ts || ts.unlocked) continue;
      if (tryCondition(def.evolutionCondition, state, `technology "${def.id}"`)) {
        ts.unlocked = true;
        eventBus.emit('unlock.triggered', { type: 'technology', id: def.id });
      }
    }

    for (const def of gamedef.actions) {
      const as_ = state.actions[def.id];
      if (!as_ || as_.unlocked) continue;
      if (tryCondition(def.unlockCondition, state, `action "${def.id}"`)) {
        as_.unlocked = true;
        eventBus.emit('unlock.triggered', { type: 'action', id: def.id });
      }
    }
  }

  return { evaluate };
}
