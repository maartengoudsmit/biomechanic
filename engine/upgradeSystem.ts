import type { GameDef, GameState } from './types.js';
import type { EffectEngine } from './effectEngine.js';
import type { EventBus } from './eventBus.js';

export interface UpgradeSystem {
  buy(upgradeId: string, state: GameState): boolean;
}

export function createUpgradeSystem(
  gamedef: GameDef,
  effectEngine: EffectEngine,
  eventBus: EventBus,
): UpgradeSystem {
  function buy(upgradeId: string, state: GameState): boolean {
    const def = gamedef.upgrades.find(u => u.id === upgradeId);
    if (!def) return false;

    const us = state.upgrades[upgradeId];
    if (!us || us.bought) return false;

    const cost = effectEngine.getUpgradeCost(upgradeId, state);
    for (const [resourceId, amount] of Object.entries(cost)) {
      if ((state.resources[resourceId]?.amount ?? 0) < amount) return false;
    }

    for (const [resourceId, amount] of Object.entries(cost)) {
      state.resources[resourceId].amount -= amount;
    }

    us.bought = true;
    eventBus.emit('upgrade.applied', { id: upgradeId });
    return true;
  }

  return { buy };
}
