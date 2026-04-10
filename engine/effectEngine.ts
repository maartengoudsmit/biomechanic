import type {
  GameDef,
  GameState,
  Effect,
  PrestigeEffect,
  EffectTarget,
} from './types.js';

const SCALING_FLOOR = 1.001;

export interface EffectEngine {
  validate(gamedef: GameDef): void;
  resolve(baseValue: number, targetQuery: EffectTarget, state: GameState): number;
  getProducerRate(producerId: string, resourceId: string, state: GameState): number;
  getProducerCost(producerId: string, state: GameState): Record<string, number>;
  getUpgradeCost(upgradeId: string, state: GameState): Record<string, number>;
  getActionYield(actionId: string, state: GameState): Record<string, number>;
  getResourceCap(resourceId: string, state: GameState): number;
}

function matchesTarget(effectTarget: EffectTarget, query: EffectTarget): boolean {
  if (effectTarget.type !== query.type) return false;

  const fields = ['producer', 'resource', 'upgrade', 'action'] as const;
  for (const field of fields) {
    const qv = query[field];
    const ev = effectTarget[field];
    if (qv === undefined) continue;           // query doesn't care about this field
    if (ev === undefined) continue;           // effect doesn't set this field
    if (ev === '*') continue;                 // wildcard matches anything
    if (ev !== qv) return false;
  }
  return true;
}

function collectActiveEffects(
  gamedef: GameDef,
  state: GameState,
): Array<Effect | PrestigeEffect> {
  const active: Array<Effect | PrestigeEffect> = [];

  for (const upgDef of gamedef.upgrades) {
    if (state.upgrades[upgDef.id]?.bought) {
      for (const effect of upgDef.effects) {
        active.push(effect);
      }
    }
  }

  for (const techDef of gamedef.technologies) {
    if ((state.technologies[techDef.id]?.completions ?? 0) > 0) {
      for (const effect of techDef.prestigeEffects) {
        active.push(effect);
      }
    }
  }

  return active;
}

export function createEffectEngine(gamedef: GameDef): EffectEngine {
  function validate(gd: GameDef): void {
    const validTypes = new Set([
      'producerRate', 'producerCost', 'producerScaling',
      'upgradeCost', 'actionYield', 'resourceCap', 'globalMultiplier',
    ]);
    const validOps = new Set(['add', 'multiply']);
    const resourceIds = new Set(gd.resources.map(r => r.id));
    const producerIds = new Set(gd.producers.map(p => p.id));
    const upgradeIds = new Set(gd.upgrades.map(u => u.id));
    const actionIds = new Set(gd.actions.map(a => a.id));

    function checkEffect(effect: Effect | PrestigeEffect, context: string): void {
      const { target, operation } = effect;

      if (!validTypes.has(target.type)) {
        throw new Error(`[effectEngine] Unknown target type "${target.type}" in ${context}`);
      }
      if (!validOps.has(operation)) {
        throw new Error(`[effectEngine] Invalid operation "${operation}" in ${context}`);
      }
      if (target.type === 'producerScaling' && operation !== 'add') {
        throw new Error(
          `[effectEngine] producerScaling effects must use operation "add", got "${operation}" in ${context}`,
        );
      }

      if (target.producer && target.producer !== '*' && !producerIds.has(target.producer)) {
        throw new Error(
          `[effectEngine] Unknown producer id "${target.producer}" in ${context}`,
        );
      }
      if (target.resource && target.resource !== '*' && !resourceIds.has(target.resource)) {
        throw new Error(
          `[effectEngine] Unknown resource id "${target.resource}" in ${context}`,
        );
      }
      if (target.upgrade && target.upgrade !== '*' && !upgradeIds.has(target.upgrade)) {
        throw new Error(
          `[effectEngine] Unknown upgrade id "${target.upgrade}" in ${context}`,
        );
      }
      if (target.action && target.action !== '*' && !actionIds.has(target.action)) {
        throw new Error(
          `[effectEngine] Unknown action id "${target.action}" in ${context}`,
        );
      }
    }

    for (const upgDef of gd.upgrades) {
      for (const effect of upgDef.effects) {
        checkEffect(effect, `upgrade "${upgDef.id}"`);
      }
    }

    for (const techDef of gd.technologies) {
      for (const effect of techDef.prestigeEffects) {
        checkEffect(effect, `technology "${techDef.id}"`);
      }
    }
  }

  function resolve(
    baseValue: number,
    targetQuery: EffectTarget,
    state: GameState,
  ): number {
    const active = collectActiveEffects(gamedef, state);
    let additive = 0;
    let multiplier = 1;

    for (const effect of active) {
      if (!matchesTarget(effect.target, targetQuery)) continue;

      const value =
        typeof effect.value === 'function'
          ? (effect.value as (s: GameState) => number)(state)
          : effect.value;

      if (effect.operation === 'add') {
        additive += value;
      } else {
        multiplier *= value;
      }
    }

    return (baseValue + additive) * multiplier;
  }

  function getProducerRate(
    producerId: string,
    resourceId: string,
    state: GameState,
  ): number {
    const def = gamedef.producers.find(p => p.id === producerId);
    if (!def) return 0;
    const base = def.rates[resourceId] ?? 0;

    // Apply producerRate effects
    const rateQuery: EffectTarget = {
      type: 'producerRate',
      producer: producerId,
      resource: resourceId,
    };
    const withRate = resolve(base, rateQuery, state);

    // Apply globalMultiplier effects (only for positive/production values)
    const globalQuery: EffectTarget = {
      type: 'globalMultiplier',
      resource: resourceId,
    };
    return resolve(withRate, globalQuery, state);
  }

  function getProducerCost(
    producerId: string,
    state: GameState,
  ): Record<string, number> {
    const def = gamedef.producers.find(p => p.id === producerId);
    if (!def) return {};

    const baseScaling = def.costScaling ?? 1.15;
    const scalingQuery: EffectTarget = { type: 'producerScaling', producer: producerId };

    // producerScaling: only 'add', then floor
    const active = collectActiveEffects(gamedef, state);
    let scalingAdd = 0;
    for (const effect of active) {
      if (matchesTarget(effect.target, scalingQuery) && effect.operation === 'add') {
        const v =
          typeof effect.value === 'function'
            ? (effect.value as (s: GameState) => number)(state)
            : effect.value;
        scalingAdd += v;
      }
    }
    const effectiveScaling = Math.max(SCALING_FLOOR, baseScaling + scalingAdd);

    const owned = state.producers[producerId]?.owned ?? 0;
    const result: Record<string, number> = {};

    for (const [resourceId, baseCost] of Object.entries(def.cost)) {
      const costQuery: EffectTarget = {
        type: 'producerCost',
        producer: producerId,
        resource: resourceId,
      };
      const effectiveBase = resolve(baseCost, costQuery, state);
      result[resourceId] = Math.ceil(effectiveBase * Math.pow(effectiveScaling, owned));
    }

    return result;
  }

  function getUpgradeCost(upgradeId: string, state: GameState): Record<string, number> {
    const def = gamedef.upgrades.find(u => u.id === upgradeId);
    if (!def) return {};

    const result: Record<string, number> = {};
    for (const [resourceId, baseCost] of Object.entries(def.cost)) {
      const query: EffectTarget = {
        type: 'upgradeCost',
        upgrade: upgradeId,
        resource: resourceId,
      };
      result[resourceId] = Math.ceil(resolve(baseCost, query, state));
    }
    return result;
  }

  function getActionYield(actionId: string, state: GameState): Record<string, number> {
    const def = gamedef.actions.find(a => a.id === actionId);
    if (!def) return {};

    const result: Record<string, number> = {};
    for (const [resourceId, baseYield] of Object.entries(def.yields)) {
      const base =
        typeof baseYield === 'function' ? baseYield(state) : baseYield;
      const query: EffectTarget = {
        type: 'actionYield',
        action: actionId,
        resource: resourceId,
      };
      result[resourceId] = resolve(base, query, state);
    }
    return result;
  }

  function getResourceCap(resourceId: string, state: GameState): number {
    const def = gamedef.resources.find(r => r.id === resourceId);
    if (!def) return Infinity;

    const baseCap =
      def.cap === null
        ? Infinity
        : typeof def.cap === 'function'
        ? def.cap(state)
        : def.cap;

    if (baseCap === Infinity) return Infinity;

    const query: EffectTarget = { type: 'resourceCap', resource: resourceId };
    return resolve(baseCap, query, state);
  }

  return {
    validate,
    resolve,
    getProducerRate,
    getProducerCost,
    getUpgradeCost,
    getActionYield,
    getResourceCap,
  };
}
