import type { GameState } from './types.js';
import type { ProducerSystem } from './producerSystem.js';
import type { ActionSystem } from './actionSystem.js';
import type { UnlockSystem } from './unlockSystem.js';
import type { SaveLoad } from './saveLoad.js';
import type { EventBus } from './eventBus.js';

const TICK_RATE = 20;
const TICK_MS = 1000 / TICK_RATE;          // 50ms
const AUTOSAVE_INTERVAL_MS = 30_000;

export interface Systems {
  producerSystem: ProducerSystem;
  actionSystem: ActionSystem;
  unlockSystem: UnlockSystem;
  saveLoad: SaveLoad;
}

export interface GameLoop {
  start(): void;
  stop(): void;
}

export function createGameLoop(
  state: GameState,
  systems: Systems,
  eventBus: EventBus,
): GameLoop {
  let rafId: number | null = null;
  let lastFrameTime: number | null = null;
  let msSinceLastSave = 0;

  function tick(delta: number): void {
    systems.producerSystem.tick(state, delta);
    systems.actionSystem.tick(state, delta);
    systems.unlockSystem.evaluate(state);

    const now = Date.now();
    state.meta.totalPlayTime += delta * 1000;
    state.meta.lastTick = now;
  }

  function applyOfflineProgress(offlineSec: number): void {
    if (offlineSec <= 0) return;
    systems.producerSystem.tick(state, offlineSec);
    systems.unlockSystem.evaluate(state);
    eventBus.emit('offline.applied', { seconds: offlineSec });
  }

  function frame(timestamp: number): void {
    if (lastFrameTime === null) lastFrameTime = timestamp;

    let elapsed = timestamp - lastFrameTime;

    while (elapsed >= TICK_MS) {
      const delta = TICK_MS / 1000; // seconds
      tick(delta);
      elapsed -= TICK_MS;
      lastFrameTime! += TICK_MS;
      msSinceLastSave += TICK_MS;
    }

    if (msSinceLastSave >= AUTOSAVE_INTERVAL_MS) {
      systems.saveLoad.save(state);
      msSinceLastSave = 0;
    }

    rafId = requestAnimationFrame(frame);
  }

  function start(): void {
    const offlineSec = systems.saveLoad.load(state) ?? 0;
    applyOfflineProgress(offlineSec);

    lastFrameTime = null;
    msSinceLastSave = 0;
    rafId = requestAnimationFrame(frame);
    eventBus.emit('gameloop.started', {});
  }

  function stop(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    systems.saveLoad.save(state);
    eventBus.emit('gameloop.stopped', {});
  }

  return { start, stop };
}
