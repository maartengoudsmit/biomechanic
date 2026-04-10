<script lang="ts">
  import { store } from '../store.svelte.js';
  import { upgradeSystem, state } from '../engine.js';
  import { format } from './fmt.js';
  import { gamedef } from '../../gamedef/index.js';

  const resourceLabels: Record<string, string> = Object.fromEntries(
    gamedef.resources.map(r => [r.id, r.label])
  );

  function buy(id: string) {
    upgradeSystem.buy(id, state);
  }
</script>

{#if store.upgrades.length > 0}
  <section class="upgrade-panel">
    <h2 class="section-title">Upgrades</h2>

    <div class="card-list">
      {#each store.upgrades as upg (upg.id)}
        <div class="upgrade-card" class:affordable={upg.canAfford}>
          <div class="card-left">
            <span class="card-name">{upg.label}</span>
            <p class="card-desc">{upg.description}</p>
            <div class="cost-row">
              <span class="cost-label">Cost:</span>
              {#each Object.entries(upg.cost) as [resId, amt]}
                <span class="cost-chip" class:can-afford={upg.canAfford}>
                  {format(amt)}&nbsp;{resourceLabels[resId] ?? resId}
                </span>
              {/each}
            </div>
          </div>
          <div class="card-right">
            <button
              class="buy-btn"
              class:can-afford={upg.canAfford}
              disabled={!upg.canAfford}
              onclick={() => buy(upg.id)}
            >
              Research
            </button>
          </div>
        </div>
      {/each}
    </div>
  </section>
{/if}

<style>
  .upgrade-panel {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .section-title {
    font-size: 0.65rem;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--text-dim);
    margin: 0;
    font-weight: 500;
  }

  .card-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .upgrade-card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    gap: 16px;
    transition: border-color 0.2s;
  }

  .upgrade-card.affordable {
    border-color: var(--border-bright);
  }

  .card-left {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .card-name {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text);
  }

  .card-desc {
    font-size: 0.75rem;
    color: var(--text-dim);
    margin: 0;
    line-height: 1.4;
  }

  .cost-row {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .cost-label {
    font-size: 0.65rem;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--text-dim);
  }

  .cost-chip {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--text-dim);
    background: var(--bg-deep);
    padding: 2px 7px;
    border-radius: 3px;
    border: 1px solid var(--border);
    transition: color 0.2s, border-color 0.2s;
  }

  .cost-chip.can-afford {
    color: var(--number);
    border-color: var(--border-bright);
  }

  .card-right {
    flex-shrink: 0;
  }

  .buy-btn {
    padding: 7px 16px;
    background: var(--bg-deep);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--text-dim);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: not-allowed;
    white-space: nowrap;
    transition: all 0.15s;
  }

  .buy-btn.can-afford {
    border-color: var(--accent);
    color: var(--accent);
    cursor: pointer;
    background: rgba(90, 255, 122, 0.06);
  }

  .buy-btn.can-afford:hover {
    background: rgba(90, 255, 122, 0.14);
    box-shadow: 0 0 10px rgba(90, 255, 122, 0.2);
  }

  .buy-btn.can-afford:active {
    background: rgba(90, 255, 122, 0.22);
  }
</style>
