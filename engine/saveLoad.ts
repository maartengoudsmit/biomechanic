import type { GameDef, GameState } from './types.js';
import type { EventBus } from './eventBus.js';

const SAVE_KEY = 'exogenesis_save';
const MAX_OFFLINE_SEC = 8 * 3600;

interface SavedMeta {
  savedAt: number;
  [key: string]: unknown;
}

interface SavedState {
  resources?: unknown;
  producers?: unknown;
  upgrades?: unknown;
  technologies?: unknown;
  actions?: unknown;
  meta?: SavedMeta;
  [key: string]: unknown;
}

export interface SaveLoad {
  save(state: GameState): void;
  load(freshState: GameState): number | null;
  deleteSave(): void;
}

function migrate(saved: SavedState): SavedState {
  const version = (saved.meta as { version?: number } | undefined)?.version ?? 0;
  switch (version) {
    case 1:
      // Current version — no migration needed
      break;
    default:
      // Unknown old version — treat as current; future cases go above
      break;
  }
  return saved;
}

function applyToState(freshState: GameState, saved: SavedState): void {
  const sections = ['resources', 'producers', 'upgrades', 'technologies', 'actions'] as const;

  for (const section of sections) {
    const fresh = freshState[section] as Record<string, Record<string, unknown>>;
    const savedSection = saved[section] as Record<string, Record<string, unknown>> | undefined;
    if (!savedSection) continue;

    for (const id of Object.keys(fresh)) {
      const savedEntry = savedSection[id];
      if (!savedEntry) continue;
      for (const key of Object.keys(fresh[id])) {
        if (key in savedEntry) {
          (fresh[id] as Record<string, unknown>)[key] = savedEntry[key];
        }
      }
    }
  }

  // Merge meta (only keys present in freshState.meta)
  if (saved.meta) {
    for (const key of Object.keys(freshState.meta) as (keyof typeof freshState.meta)[]) {
      if (key in saved.meta) {
        (freshState.meta as Record<string, unknown>)[key] = saved.meta[key as string];
      }
    }
  }
}

export function createSaveLoad(_gamedef: GameDef, eventBus: EventBus): SaveLoad {
  function save(state: GameState): void {
    try {
      const serialized = JSON.stringify({
        ...state,
        meta: { ...state.meta, savedAt: Date.now() },
      });
      localStorage.setItem(SAVE_KEY, serialized);
    } catch (err) {
      console.error('[saveLoad] Failed to save:', err);
    }
  }

  function load(freshState: GameState): number | null {
    let raw: string | null;
    try {
      raw = localStorage.getItem(SAVE_KEY);
    } catch {
      return null;
    }

    if (!raw) return null;

    let saved: SavedState;
    try {
      saved = JSON.parse(raw) as SavedState;
    } catch {
      console.error('[saveLoad] Failed to parse save data');
      return null;
    }

    saved = migrate(saved);
    applyToState(freshState, saved);

    const savedAt = (saved.meta as SavedMeta | undefined)?.savedAt ?? Date.now();
    const offlineSec = Math.max(0, Math.min(MAX_OFFLINE_SEC, (Date.now() - savedAt) / 1000));

    eventBus.emit('save.loaded', { offlineSec });
    return offlineSec;
  }

  function deleteSave(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (err) {
      console.error('[saveLoad] Failed to delete save:', err);
    }
  }

  return { save, load, deleteSave };
}
