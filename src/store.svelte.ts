/**
 * Reactive game store — syncs engine state to Svelte reactive state on
 * EventBus events. Components read from here; never from engine state directly.
 */
import { state, bus, effectEngine } from './engine.js';
import { gamedef } from '../gamedef/index.js';

export interface ResourceUI {
  id: string;
  label: string;
  amount: number;
  cap: number;       // Infinity if uncapped
  rate: number;      // net production per second (theoretical, ignores starvation)
}

export interface ProducerUI {
  id: string;
  label: string;
  description: string;
  flavor: string;
  owned: number;
  cost: Record<string, number>;
  canAfford: boolean;
  rates: Record<string, number>; // effective rate per owned unit per second
}

export interface UpgradeUI {
  id: string;
  label: string;
  description: string;
  cost: Record<string, number>;
  canAfford: boolean;
}

export interface ActionUI {
  id: string;
  label: string;
  description: string;
  flavor: string;
  yields: Record<string, number>;
  onCooldown: boolean;
  cooldownRemaining: number; // seconds remaining
}

export interface EvolutionUI {
  id: string;
  label: string;
  tier: number;
}

// ---------------------------------------------------------------------------
// Shared reactive state (Svelte 5 universal reactive $state)
// ---------------------------------------------------------------------------

export const store: {
  resources: ResourceUI[];
  producers: ProducerUI[];
  upgrades: UpgradeUI[];
  actions: ActionUI[];
  evolutionReady: EvolutionUI | null;
} = $state({
  resources: [],
  producers: [],
  upgrades: [],
  actions: [],
  evolutionReady: null,
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function canAfford(cost: Record<string, number>): boolean {
  for (const [id, amount] of Object.entries(cost)) {
    if ((state.resources[id]?.amount ?? 0) < amount) return false;
  }
  return true;
}

function netRate(resourceId: string): number {
  let total = 0;
  for (const def of gamedef.producers) {
    const owned = state.producers[def.id]?.owned ?? 0;
    if (owned === 0) continue;
    total += effectEngine.getProducerRate(def.id, resourceId, state) * owned;
  }
  return total;
}

// ---------------------------------------------------------------------------
// Sync — recomputes UI data from engine state
// ---------------------------------------------------------------------------

export function sync(): void {
  // Resources (sorted by displayPriority)
  store.resources = gamedef.resources
    .slice()
    .sort((a, b) => (a.displayPriority ?? 0) - (b.displayPriority ?? 0))
    .map(def => ({
      id: def.id,
      label: def.label,
      amount: state.resources[def.id]?.amount ?? 0,
      cap: effectEngine.getResourceCap(def.id, state),
      rate: netRate(def.id),
    }));

  // Producers (unlocked only)
  store.producers = gamedef.producers
    .filter(def => state.producers[def.id]?.unlocked)
    .map(def => {
      const cost = effectEngine.getProducerCost(def.id, state);
      const rates: Record<string, number> = {};
      for (const resourceId of Object.keys(def.rates)) {
        rates[resourceId] = effectEngine.getProducerRate(def.id, resourceId, state);
      }
      return {
        id: def.id,
        label: def.label,
        description: def.description,
        flavor: def.flavor ?? '',
        owned: state.producers[def.id]?.owned ?? 0,
        cost,
        canAfford: canAfford(cost),
        rates,
      };
    });

  // Upgrades (unlocked + not yet bought)
  store.upgrades = gamedef.upgrades
    .filter(def => state.upgrades[def.id]?.unlocked && !state.upgrades[def.id]?.bought)
    .map(def => {
      const cost = effectEngine.getUpgradeCost(def.id, state);
      return {
        id: def.id,
        label: def.label,
        description: def.description,
        cost,
        canAfford: canAfford(cost),
      };
    });

  // Actions (unlocked)
  store.actions = gamedef.actions
    .filter(def => state.actions[def.id]?.unlocked)
    .map(def => {
      const as_ = state.actions[def.id];
      const elapsed = as_.lastUsed !== null ? (Date.now() - as_.lastUsed) / 1000 : Infinity;
      const cooldownSec = def.cooldown ?? 0;
      const onCooldown = cooldownSec > 0 && elapsed < cooldownSec;
      return {
        id: def.id,
        label: def.label,
        description: def.description,
        flavor: def.flavor ?? '',
        yields: effectEngine.getActionYield(def.id, state),
        onCooldown,
        cooldownRemaining: onCooldown ? cooldownSec - elapsed : 0,
      };
    });

  // First technology whose evolutionCondition is met and is unlocked
  const ready = gamedef.technologies.find(def => {
    if (!state.technologies[def.id]?.unlocked) return false;
    try { return def.evolutionCondition(state); } catch { return false; }
  });
  store.evolutionReady = ready
    ? { id: ready.id, label: ready.label, tier: ready.tier }
    : null;
}

// ---------------------------------------------------------------------------
// Subscribe to relevant engine events
// ---------------------------------------------------------------------------

bus.on('resources.changed', sync);
bus.on('producer.bought', sync);
bus.on('upgrade.applied', sync);
bus.on('unlock.triggered', sync);
bus.on('action.triggered', sync);
bus.on('prestige.reset', sync);
bus.on('save.loaded', sync);

// Run an initial sync so the store is populated on page load
sync();
