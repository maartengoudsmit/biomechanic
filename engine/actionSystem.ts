import type { GameDef, GameState } from './types.js';
import type { EffectEngine } from './effectEngine.js';
import type { EventBus } from './eventBus.js';

export interface ActionSystem {
  trigger(actionId: string, state: GameState): boolean;
  tick(state: GameState, delta: number): void;
}

export function createActionSystem(
  gamedef: GameDef,
  effectEngine: EffectEngine,
  eventBus: EventBus,
): ActionSystem {
  // Accumulated time per automated action (seconds)
  const automationAccumulator: Record<string, number> = {};

  function applyYields(
    actionId: string,
    yields: Record<string, number>,
    state: GameState,
  ): string[] {
    const changed: string[] = [];
    for (const [resourceId, amount] of Object.entries(yields)) {
      const rs = state.resources[resourceId];
      if (!rs) continue;

      const cap = effectEngine.getResourceCap(resourceId, state);
      const before = rs.amount;
      rs.amount = Math.max(0, Math.min(cap, rs.amount + amount));
      if (amount > 0) rs.lifetime += Math.min(amount, rs.amount - before + amount);
      if (rs.amount !== before) changed.push(resourceId);
    }
    return changed;
  }

  function trigger(actionId: string, state: GameState, ignoresCooldown = false): boolean {
    const def = gamedef.actions.find(a => a.id === actionId);
    if (!def) return false;

    const as_ = state.actions[actionId];
    if (!as_ || !as_.unlocked) return false;

    if (!ignoresCooldown && def.cooldown != null && def.cooldown > 0) {
      const now = Date.now();
      if (as_.lastUsed !== null && now - as_.lastUsed < def.cooldown * 1000) {
        return false;
      }
    }

    const yields = effectEngine.getActionYield(actionId, state);

    const changed = applyYields(actionId, yields, state);

    as_.lastUsed = Date.now();
    as_.totalUses += 1;

    eventBus.emit('action.triggered', { id: actionId, yields });
    if (changed.length > 0) {
      eventBus.emit('resources.changed', { changed });
    }

    return true;
  }

  function tick(state: GameState, delta: number): void {
    for (const def of gamedef.actions) {
      if (!def.automationUpgrade) continue;
      const upgradeState = state.upgrades[def.automationUpgrade];
      if (!upgradeState?.bought) continue;

      automationAccumulator[def.id] = (automationAccumulator[def.id] ?? 0) + delta;
      while (automationAccumulator[def.id] >= 1) {
        automationAccumulator[def.id] -= 1;
        trigger(def.id, state, true); // automation ignores cooldown
      }
    }
  }

  return { trigger, tick };
}
