/**
 * Engine singleton — initialises all systems in spec-defined order and
 * exposes the public action API for UI use.
 */
import { gamedef } from '../gamedef/index.js';
import { createEffectEngine } from '../engine/effectEngine.js';
import { createEventBus } from '../engine/eventBus.js';
import { createState } from '../engine/state.js';
import { createProducerSystem } from '../engine/producerSystem.js';
import { createUpgradeSystem } from '../engine/upgradeSystem.js';
import { createActionSystem } from '../engine/actionSystem.js';
import { createUnlockSystem } from '../engine/unlockSystem.js';
import { createPrestigeSystem } from '../engine/prestigeSystem.js';
import { createSaveLoad } from '../engine/saveLoad.js';
import { createGameLoop } from '../engine/gameLoop.js';

// 1. Validate gamedef at startup
const _validationEngine = createEffectEngine(gamedef);
_validationEngine.validate(gamedef);

// 2–4. Core primitives
export const state = createState(gamedef);
export const bus = createEventBus({ dev: import.meta.env.DEV });
export const effectEngine = createEffectEngine(gamedef);

// 5–11. Systems
export const producerSystem = createProducerSystem(gamedef, effectEngine, bus);
export const upgradeSystem = createUpgradeSystem(gamedef, effectEngine, bus);
export const actionSystem = createActionSystem(gamedef, effectEngine, bus);
export const unlockSystem = createUnlockSystem(gamedef, bus);
export const prestigeSystem = createPrestigeSystem(gamedef, unlockSystem, bus);
export const saveLoad = createSaveLoad(gamedef, bus);

// 12. Game loop
export const gameLoop = createGameLoop(
  state,
  { producerSystem, actionSystem, unlockSystem, saveLoad },
  bus,
);

export { gamedef };
