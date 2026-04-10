# Exogenesis — idle game engine spec

## Overview

This document is the authoritative specification for the Exogenesis idle game engine. It is intended to be fed directly to a coding agent. All design decisions described here are final unless explicitly marked as open questions.

The engine is framework-agnostic vanilla ES modules. The UI layer (Svelte recommended) connects exclusively via the EventBus — it never calls engine systems directly except through the public action API (`producerSystem.buy`, `upgradeSystem.buy`, `actionSystem.trigger`). There is no global state object; all state is encapsulated and passed explicitly between systems.

---

## Theme context (informs naming and design choices)

The player has crashed on an alien world. Using technology salvaged from their escape pod, they scan their surroundings and discover primordial biological matter. They manipulate and evolve these lifeforms into increasingly complex organisms: biological solar panels, radio-emitting eels, tunnelling worms, organic drones, and beyond. Evolution resets lower-tier organisms in exchange for permanent multipliers — the core prestige loop.

---

## Module structure

```
engine/
  state.js          — state factory and shape definition
  eventBus.js       — pub/sub communication layer
  effectEngine.js   — resolves all modifiers into effective values
  producerSystem.js — ticks producers, handles resource flow and starvation
  upgradeSystem.js  — validates and applies upgrade purchases
  actionSystem.js   — handles manual player actions
  unlockSystem.js   — evaluates and fires visibility conditions
  prestigeSystem.js — handles evolution resets and permanent rewards
  saveLoad.js       — serialization, deserialization, offline progress
  gameLoop.js       — orchestrates tick timing and autosave
  notation.js       — formats large numbers for display

gamedef/
  resources.js
  producers.js
  upgrades.js
  technologies.js
  actions.js
  index.js          — assembles and exports the full gamedef object
```

The `gamedef/` folder is entirely separate from the engine. It contains only plain data objects. No gamedef file may import from the engine. The engine imports from gamedef only at initialisation time via `gamedef/index.js`.

---

## Gamedef schema

All gamedef entities are plain objects. The only functions permitted in gamedef are `unlockCondition`, `evolutionCondition`, `cap` on resources, and `value` on prestige effects — all of which receive `state` as their sole argument and must be pure (no side effects, no external references).

### Resource

```js
{
  id: string,
  label: string,
  description: string,
  initial: number,          // default 0
  cap: number               // maximum storable amount
      | null                // null = no cap
      | (state) => number,  // dynamic cap
  displayPriority: number,  // ascending order in the resource panel
}
```

### Producer

```js
{
  id: string,
  label: string,
  description: string,
  flavor: string,           // lore text, shown below description

  cost: { [resourceId]: number },      // base purchase cost per resource
  costScaling: number,                 // base exponent; default 1.15
                                       // reduced by producerScaling effects (additive only)
                                       // engine enforces a floor of 1.001

  rates: { [resourceId]: number },     // base units per second per owned unit
                                       // negative = consumption

  starvationBehaviour: 'pause'         // stop all output when any consumed resource
                       | 'scale',      // scale output to most-constrained resource
                                       // default: 'pause'

  unlockCondition: (state) => boolean, // when to reveal this producer in the UI
  maxOwned: number | null,             // null = unlimited
}
```

### Upgrade

```js
{
  id: string,
  label: string,
  description: string,

  cost: { [resourceId]: number },

  effects: [
    {
      target: {
        type: 'producerRate'      // modifies a producer's rate for a resource
             | 'producerCost'     // modifies a producer's base purchase cost
             | 'producerScaling'  // modifies a producer's costScaling exponent
             | 'upgradeCost'      // modifies another upgrade's purchase cost
             | 'actionYield'      // modifies a manual action's pulse yield
             | 'resourceCap'      // modifies a resource's storage cap
             | 'globalMultiplier',// multiplies all production of a resource

        // Additional fields depending on type:
        // producerRate:    { producer: string | '*', resource: string | '*' }
        // producerCost:    { producer: string | '*', resource: string | '*' }
        // producerScaling: { producer: string | '*' }
        // upgradeCost:     { upgrade: string | '*', resource: string | '*' }
        // actionYield:     { action: string | '*', resource: string | '*' }
        // resourceCap:     { resource: string | '*' }
        // globalMultiplier:{ resource: string | '*' }
      },

      operation: 'add'      // adds value to base before multiplication
               | 'multiply',// multiplies into the combined multiplier

      value: number,        // static value
    }
  ],

  unlockCondition: (state) => boolean,
  // one-time purchase; engine tracks bought: boolean
}
```

### Technology (prestige layer)

```js
{
  id: string,
  label: string,
  tier: number,             // evolution depth; tier 1 is first available

  evolutionCondition: (state) => boolean, // when the evolve button becomes available

  prestigeEffects: [
    {
      target: { ... },      // same target schema as upgrade effects
      operation: 'add' | 'multiply',
      value: number | (state) => number, // may be a function to scale with completions
    }
  ],

  resetScope: Array<'resources' | 'producers' | 'upgrades'>,
              // 'technologies' is never in resetScope — tech state always persists

  unlocks: string[],        // producer or upgrade ids permanently revealed after first completion
}
```

### Action

```js
{
  id: string,
  label: string,
  description: string,
  flavor: string,

  yields: {
    [resourceId]: number | (state) => number,  // pulse amount on activation
  },

  cooldown: number | null,  // seconds; null = no cooldown (spammable)

  automationUpgrade: string | null, // upgrade id that auto-triggers this action
                                    // when that upgrade is bought, the action fires
                                    // once per second automatically

  unlockCondition: (state) => boolean,
}
```

---

## System specifications

---

### 1. `state.js`

**Purpose:** Defines and initialises the single mutable game state object. All other systems read from and write to this object. The UI layer treats it as read-only.

**Behaviour:**

`createState(gamedef)` returns a fresh state object initialised from the provided gamedef. It does not load from storage — that is `saveLoad`'s responsibility.

**State shape:**

```js
{
  resources: {
    [resourceId]: {
      amount: number,   // current held amount
      lifetime: number, // total ever produced, never decreases
    }
  },

  producers: {
    [producerId]: {
      owned: number,
      unlocked: boolean,
    }
  },

  upgrades: {
    [upgradeId]: {
      bought: boolean,
      unlocked: boolean,
    }
  },

  technologies: {
    [technologyId]: {
      unlocked: boolean,
      completions: number,
    }
  },

  actions: {
    [actionId]: {
      unlocked: boolean,
      lastUsed: number | null,  // timestamp ms
      totalUses: number,
    }
  },

  meta: {
    startedAt: number,       // timestamp ms
    lastTick: number,        // timestamp ms
    totalPlayTime: number,   // accumulated ms across sessions
    version: number,         // save schema version; current = 1
  }
}
```

**Constraints:**
- `createState` must not mutate the gamedef.
- All numeric fields initialise to `0` unless the gamedef specifies otherwise (`resource.initial`).
- `unlocked` initialises to `false` for all entities; the `unlockSystem` is responsible for setting it to `true`.

---

### 2. `eventBus.js`

**Purpose:** Decouples engine systems from each other and from the UI. Systems communicate only by emitting and subscribing to named events. No system holds a reference to another system directly.

**Interface:**

```js
createEventBus({ dev?: boolean })
  // dev: if true, logs all events to console

  .on(event: string, handler: (data) => void) => unsubscribe: () => void
  // Registers a listener. Returns a function that removes it.
  // '*' subscribes to all events: handler receives (eventName, data).

  .emit(event: string, data: any) => void
  // Dispatches synchronously to all registered listeners.
```

**Constraints:**
- Listeners are called synchronously in registration order.
- Errors thrown inside a listener must be caught and logged without interrupting other listeners.
- The returned unsubscribe function must be idempotent (calling it twice is safe).

**Event catalogue** — all events the engine emits:

| Event | Data | Emitted by |
|---|---|---|
| `resources.changed` | `{ changed: string[] }` | producerSystem, actionSystem |
| `producer.bought` | `{ id, owned }` | producerSystem |
| `upgrade.applied` | `{ id }` | upgradeSystem |
| `action.triggered` | `{ id, yields }` | actionSystem |
| `unlock.triggered` | `{ type, id }` | unlockSystem |
| `prestige.reset` | `{ technologyId, tier }` | prestigeSystem |
| `offline.applied` | `{ seconds }` | gameLoop |
| `save.loaded` | `{ offlineSec }` | saveLoad |
| `gameloop.started` | `{}` | gameLoop |
| `gameloop.stopped` | `{}` | gameLoop |

No system may emit events not listed here without adding them to this catalogue.

---

### 3. `effectEngine.js`

**Purpose:** The single authority for resolving any game value that can be modified by upgrades or technologies. All other systems call into the effect engine rather than computing modified values themselves.

**Behaviour:**

The effect engine scans active effects (bought upgrades + completed technologies) on every call. It does not cache results. This is safe because effect resolution is pure and fast — it is just arithmetic over a small list.

**Effect resolution order** (applied per resolved value):
1. Collect all matching effects.
2. Sum all `add` operation values → additive total.
3. Multiply all `multiply` operation values together → combined multiplier.
4. Result = `(baseValue + additive) * combinedMultiplier`.

This means multiply effects never chain through each other's output. Three upgrades each multiplying by `2` yield `base * 2 * 2 * 2 = base * 8`, not `((base * 2) * 2) * 2` (which is the same) — but importantly, an additive bonus is always added to base before any multiplier is applied.

**Wildcard matching:** In effect targets, a field value of `'*'` matches any value for that field. Wildcard resolution is done by skipping the filter for that field, not by string matching.

**`producerScaling` effects:**
- Only `add` operations are valid. The engine must throw a descriptive error at startup if a `producerScaling` effect uses `multiply`.
- Effective scaling = `max(1.001, baseScaling + sumOfAdditiveDeltas)`.

**Interface:**

```js
createEffectEngine(gamedef)

  .resolve(baseValue: number, targetQuery: object, state) => number
  // Core resolver. All convenience methods call this internally.

  .getProducerRate(producerId: string, resourceId: string, state) => number
  // Effective rate (per second per owned unit) for a producer/resource pair.
  // Negative = consumption.

  .getProducerCost(producerId: string, state) => { [resourceId]: number }
  // Effective purchase cost at current owned count.
  // Formula: ceil(effectiveBaseCost * effectiveScaling ^ owned)
  // effectiveBaseCost is base cost after producerCost effects.
  // effectiveScaling is base costScaling after producerScaling effects, floored at 1.001.

  .getUpgradeCost(upgradeId: string, state) => { [resourceId]: number }
  // Effective purchase cost after upgradeCost effects. Values are ceil'd.

  .getActionYield(actionId: string, state) => { [resourceId]: number }
  // Effective yield per activation. Base yields that are functions are evaluated
  // before effect resolution.

  .getResourceCap(resourceId: string, state) => number
  // Effective cap after resourceCap effects. Returns Infinity if resource.cap is null.

  .validate(gamedef) => void
  // Called once at startup. Throws descriptive errors for:
  //   - Unknown target types
  //   - producerScaling effects with operation !== 'add'
  //   - Effects referencing ids not present in the gamedef
  //   - Invalid operation values
```

---

### 4. `producerSystem.js`

**Purpose:** Advances the resource simulation each tick. Applies producer output and consumption, handles starvation, and provides the buy action.

**Behaviour:**

**Tick (`tick(state, delta)`):**

For each producer with `owned > 0`:

1. Resolve effective rates for all resources in `def.rates` via `effectEngine.getProducerRate`.
2. Check starvation for all consumed resources (negative rates):
   - `'pause'`: if `amount < |rate| * owned * delta` for any consumed resource, skip this producer entirely for this tick.
   - `'scale'`: compute `scaleFactor = min(1, amount / (|rate| * owned * delta))` across all consumed resources, use the lowest. Apply this factor to all rates for this producer this tick.
3. Accumulate `rate * owned * delta * scaleFactor` into a per-resource delta map.

After all producers are processed, apply deltas to `state.resources`:
- `amount = clamp(0, cap, amount + delta)` where cap comes from `effectEngine.getResourceCap`.
- `lifetime += delta` only if `delta > 0` (production only, never consumption).
- Collect the ids of all resources whose `amount` changed.

Emit `resources.changed` with the list of changed resource ids if any changed.

**Buy (`buy(producerId, state)`):**

1. Compute cost via `effectEngine.getProducerCost`.
2. Check affordability: all required resources must have `amount >= cost`. If not, return `false`.
3. If `def.maxOwned` is set and `owned >= maxOwned`, return `false`.
4. Deduct costs from resource amounts.
5. Increment `owned`.
6. Emit `producer.bought`.
7. Return `true`.

**Constraints:**
- The tick function must not emit per-producer events — only the aggregate `resources.changed` at the end.
- Starvation checks use the amount at the start of the tick, not after other producers have run. All producers read from the same snapshot and write to a delta accumulator.

---

### 5. `upgradeSystem.js`

**Purpose:** Validates and applies upgrade purchases. Upgrades are one-time purchases; once bought, their effects are permanently active and resolved by the effect engine on every call.

**Interface:**

```js
createUpgradeSystem(gamedef, effectEngine, eventBus)

  .buy(upgradeId: string, state) => boolean
  // 1. Return false if already bought.
  // 2. Compute cost via effectEngine.getUpgradeCost.
  // 3. Return false if any cost resource is insufficient.
  // 4. Deduct costs.
  // 5. Set state.upgrades[upgradeId].bought = true.
  // 6. Emit 'upgrade.applied'.
  // 7. Return true.
```

**Constraints:**
- The upgrade system has no tick function. Effects are applied passively via the effect engine.
- Buying an upgrade does not trigger unlock evaluation — that is the unlock system's responsibility, which listens to the event bus.

---

### 6. `actionSystem.js`

**Purpose:** Handles manual player-triggered actions. Actions produce a one-time resource pulse rather than a continuous rate.

**Interface:**

```js
createActionSystem(gamedef, effectEngine, eventBus)

  .trigger(actionId: string, state) => boolean
  // 1. Return false if not unlocked.
  // 2. If cooldown is set, return false if Date.now() - lastUsed < cooldown * 1000.
  // 3. Compute yields via effectEngine.getActionYield.
  // 4. Add yields to resource amounts, respecting caps.
  // 5. Update lifetime for positive yields.
  // 6. Set state.actions[actionId].lastUsed = Date.now().
  // 7. Increment state.actions[actionId].totalUses.
  // 8. Emit 'action.triggered' with { id, yields }.
  // 9. Emit 'resources.changed' with affected resource ids.
  // 10. Return true.

  .tick(state, delta) => void
  // For each action with automationUpgrade set:
  //   If state.upgrades[automationUpgrade].bought === true,
  //   fire trigger() once per second (accumulate time, fire when >= 1s elapsed).
  // Automation ignores cooldown.
```

---

### 7. `unlockSystem.js`

**Purpose:** Evaluates unlock conditions each tick and fires events when something becomes visible for the first time. Unlock state is stored in `state` and persists across saves.

**Behaviour:**

`evaluate(state)` iterates over all producers, upgrades, technologies, and actions. For each entity that is not yet unlocked, it calls `def.unlockCondition(state)` (or `def.evolutionCondition(state)` for technologies). If the condition returns `true`, it sets `unlocked = true` and emits `unlock.triggered`.

**Constraints:**
- `evaluate` is called once per tick by the game loop. It is also called by the prestige system after a reset, since a reset may immediately unlock new content.
- Condition functions are called with the current state and must be treated as untrusted — wrap each call in try/catch and log failures without crashing the engine.
- Once `unlocked` is `true`, the condition is never evaluated again for that entity.
- Upgrades that have been bought remain unlocked (the unlock flag is never reset on purchase).

---

### 8. `prestigeSystem.js`

**Purpose:** Handles evolution resets. When the player triggers an evolution, a technology's `resetScope` wipes the specified state sections back to their initial values, and `prestigeEffects` are registered permanently.

**Behaviour:**

`evolve(technologyId, state)`:

1. Check `def.evolutionCondition(state)`. Return `false` if not met.
2. Increment `state.technologies[technologyId].completions`.
3. For each scope in `def.resetScope`:
   - `'resources'`: reset all resource `amount` to `initial` (from gamedef). `lifetime` is NOT reset — it is a permanent record.
   - `'producers'`: reset all producer `owned` to `0`. `unlocked` is NOT reset.
   - `'upgrades'`: reset all upgrade `bought` to `false`. `unlocked` is NOT reset.
4. Apply `def.unlocks`: set `unlocked = true` for each listed producer/upgrade id, unconditionally. This is how post-prestige content is permanently revealed.
5. Emit `prestige.reset` with `{ technologyId, tier: def.tier }`.
6. Call `unlockSystem.evaluate(state)` immediately after reset to catch anything newly unlockable in the post-reset state.
7. Return `true`.

**Constraints:**
- Prestige effects do not need to be "applied" at reset time — they are automatically picked up by the effect engine on subsequent calls because it checks `completions > 0`.
- `'technologies'` is never a valid value in `resetScope`. The engine must throw if it appears.
- The reset must be atomic from the caller's perspective: all scope resets happen before the event is emitted.

---

### 9. `saveLoad.js`

**Purpose:** Serializes game state to localStorage, deserializes on load, and calculates offline progress.

**Behaviour:**

**`save(state)`:** Serializes state to JSON and writes to `localStorage` under the key `'exogenesis_save'`. Adds `savedAt: Date.now()` to `meta` in the serialized output (without mutating the live state object).

**`load(freshState)`:**
1. Read and parse from localStorage. Return `null` if absent or unparseable.
2. Run `migrate(saved)` to bring old saves up to the current schema version.
3. Call `applyToState(freshState, migrated)`: merge saved values into the fresh state. Only copy keys present in the fresh state — extra keys in saved state are silently discarded. This ensures new gamedef entities added since the last save are present with defaults.
4. Calculate `offlineSec = clamp(0, 8 * 3600, (Date.now() - saved.meta.savedAt) / 1000)`.
5. Emit `save.loaded` with `{ offlineSec }`.
6. Return `offlineSec`.

**`migrate(saved)`:** A switch-on-version function. The current version is `1`. This function is a no-op at version 1 but must be present for future use. It must always return the (possibly modified) saved object.

**`deleteSave()`:** Removes the localStorage key.

**Constraints:**
- `save` must catch and log localStorage errors without throwing (private browsing may deny writes).
- Offline progress is capped at 8 hours to prevent extreme catch-up that could destabilise the game economy.
- `applyToState` copies all five sections: `resources`, `producers`, `upgrades`, `technologies`, `actions`, and `meta`.

---

### 10. `gameLoop.js`

**Purpose:** Drives the simulation. Calls system tick functions at a fixed rate, applies offline progress on startup, and triggers autosaves.

**Constants:**
- `TICK_RATE = 20` (ticks per second)
- `TICK_MS = 1000 / TICK_RATE` (50ms)
- `AUTOSAVE_INTERVAL_MS = 30_000` (30 seconds)

**Behaviour:**

Uses `requestAnimationFrame` as the scheduling primitive. On each animation frame, computes elapsed time since last tick. Only advances the simulation when `elapsed >= TICK_MS`. This keeps the simulation rate stable regardless of display frame rate.

**`tick(state, delta)`** (called internally each simulation step):
1. `producerSystem.tick(state, delta)`
2. `actionSystem.tick(state, delta)`
3. `unlockSystem.evaluate(state)`
4. Update `state.meta.lastTick` and `state.meta.totalPlayTime`.

**`applyOfflineProgress(offlineSec, state)`:**
Applies offline progress as a single large tick. This is intentionally simple — a single call to `producerSystem.tick(state, offlineSec)` followed by `unlockSystem.evaluate(state)`. The engine does not simulate intermediate unlock cascades for offline progress.

**Interface:**

```js
createGameLoop(state, systems, eventBus)
  // systems: { producerSystem, actionSystem, unlockSystem, saveLoad }

  .start() => void
  // Loads save via saveLoad.load(state).
  // Applies offline progress via applyOfflineProgress if offlineSec > 0.
  // Starts the rAF loop.
  // Emits 'gameloop.started'.

  .stop() => void
  // Cancels rAF. Saves state. Emits 'gameloop.stopped'.
```

---

### 11. `notation.js`

**Purpose:** Formats large numbers for display. The engine never formats numbers — that is exclusively the UI layer's job, using this utility.

**Interface:**

```js
format(n: number, opts?: { precision?: number }) => string
// Returns a human-readable string.
// Examples:
//   0–999:        '742'
//   1e3–9.99e5:   '1.23K'
//   1e6–9.99e8:   '1.23M'
//   1e9+:         scientific notation '1.23e9'
// Default precision: 2 decimal places in abbreviated form.
```

**Constraints:**
- `format` must handle `Infinity`, `-Infinity`, and `NaN` gracefully (return `'∞'`, `'-∞'`, `'?'`).
- The function is pure with no side effects.

---

## Startup sequence

The following sequence must be followed in order:

```
1. Import gamedef from gamedef/index.js
2. effectEngine.validate(gamedef)        — throws on schema errors
3. state = createState(gamedef)
4. eventBus = createEventBus({ dev })
5. effectEngine = createEffectEngine(gamedef)
6. producerSystem = createProducerSystem(gamedef, effectEngine, eventBus)
7. upgradeSystem = createUpgradeSystem(gamedef, effectEngine, eventBus)
8. actionSystem = createActionSystem(gamedef, effectEngine, eventBus)
9. unlockSystem = createUnlockSystem(gamedef, eventBus)
10. prestigeSystem = createPrestigeSystem(gamedef, unlockSystem, eventBus)
11. saveLoad = createSaveLoad(gamedef, eventBus)
12. gameLoop = createGameLoop(state, systems, eventBus)
13. gameLoop.start()                     — loads save, applies offline, begins ticking
```

---

## Testing expectations

Each system must be independently testable by passing mock state and a mock event bus. No system may use global variables. The effect engine in particular should have comprehensive unit tests covering:
- Additive and multiplicative effects in combination
- Wildcard matching
- `producerScaling` floor behaviour
- Effects from both upgrades and technologies in the same resolve call

---

## Open questions (not blocking implementation)

- Should `'destroy'` be added as a third `starvationBehaviour`? Not in scope for the initial engine but the schema should not preclude it.
- Bulk-buy (`buy 10`, `buy max`) for producers: the cost formula supports analytical computation (geometric series), so this can be added to `producerSystem` without schema changes.
- A `statistics` module tracking aggregate milestones (total resources produced, total upgrades bought, etc.) would be straightforward to add as an event bus listener with no engine changes required.
