import type { GameDef, GameState } from './types.js';
import type { EffectEngine } from './effectEngine.js';
import type { EventBus } from './eventBus.js';

export interface ProducerSystem {
  tick(state: GameState, delta: number): void;
  buy(producerId: string, state: GameState): boolean;
}

export function createProducerSystem(
  gamedef: GameDef,
  effectEngine: EffectEngine,
  eventBus: EventBus,
): ProducerSystem {
  function tick(state: GameState, delta: number): void {
    // Snapshot amounts at start of tick for starvation checks
    const snapshot: Record<string, number> = {};
    for (const id of Object.keys(state.resources)) {
      snapshot[id] = state.resources[id].amount;
    }

    // Accumulate net deltas across all producers
    const deltas: Record<string, number> = {};

    for (const def of gamedef.producers) {
      const ps = state.producers[def.id];
      if (!ps || ps.owned === 0) continue;

      const rates: Record<string, number> = {};
      for (const resourceId of Object.keys(def.rates)) {
        rates[resourceId] = effectEngine.getProducerRate(def.id, resourceId, state);
      }

      const behaviour = def.starvationBehaviour ?? 'pause';
      let scaleFactor = 1;

      // Identify consumed resources (negative rate)
      for (const [resourceId, rate] of Object.entries(rates)) {
        if (rate >= 0) continue;
        const needed = Math.abs(rate) * ps.owned * delta;
        const available = snapshot[resourceId] ?? 0;

        if (behaviour === 'pause') {
          if (available < needed) {
            scaleFactor = 0;
            break;
          }
        } else {
          // 'scale'
          const ratio = needed > 0 ? Math.min(1, available / needed) : 1;
          if (ratio < scaleFactor) scaleFactor = ratio;
        }
      }

      if (scaleFactor === 0) continue;

      for (const [resourceId, rate] of Object.entries(rates)) {
        const delta_r = rate * ps.owned * delta * scaleFactor;
        deltas[resourceId] = (deltas[resourceId] ?? 0) + delta_r;
      }
    }

    // Apply deltas to state
    const changed: string[] = [];
    for (const [resourceId, delta_r] of Object.entries(deltas)) {
      const rs = state.resources[resourceId];
      if (!rs) continue;

      const cap = effectEngine.getResourceCap(resourceId, state);
      const before = rs.amount;
      rs.amount = Math.max(0, Math.min(cap, rs.amount + delta_r));
      if (delta_r > 0) rs.lifetime += delta_r;

      if (rs.amount !== before) changed.push(resourceId);
    }

    if (changed.length > 0) {
      eventBus.emit('resources.changed', { changed });
    }
  }

  function buy(producerId: string, state: GameState): boolean {
    const def = gamedef.producers.find(p => p.id === producerId);
    if (!def) return false;

    const ps = state.producers[producerId];
    if (!ps) return false;

    if (def.maxOwned != null && ps.owned >= def.maxOwned) return false;

    const cost = effectEngine.getProducerCost(producerId, state);
    for (const [resourceId, amount] of Object.entries(cost)) {
      if ((state.resources[resourceId]?.amount ?? 0) < amount) return false;
    }

    for (const [resourceId, amount] of Object.entries(cost)) {
      state.resources[resourceId].amount -= amount;
    }

    ps.owned += 1;
    eventBus.emit('producer.bought', { id: producerId, owned: ps.owned });
    return true;
  }

  return { tick, buy };
}
