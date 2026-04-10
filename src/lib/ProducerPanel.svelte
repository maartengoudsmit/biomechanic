<script lang="ts">
  import { store } from '../store.svelte.js';
  import { producerSystem, state } from '../engine.js';
  import { format, fmtRate } from './fmt.js';
  import { gamedef } from '../../gamedef/index.js';

  // Build a label map once
  const resourceLabels: Record<string, string> = Object.fromEntries(
    gamedef.resources.map(r => [r.id, r.label])
  );

  function buy(id: string) {
    producerSystem.buy(id, state);
  }
</script>

{#if store.producers.length > 0}
  <section class="producer-panel">
    <h2 class="section-title">Producers</h2>

    <div class="card-list">
      {#each store.producers as prod (prod.id)}
        <div class="producer-card" class:affordable={prod.canAfford}>
          <div class="card-header">
            <span class="card-name">{prod.label}</span>
            <span class="owned-badge">{prod.owned} owned</span>
          </div>

          <p class="card-desc">{prod.description}</p>
          {#if prod.flavor}
            <p class="card-flavor">{prod.flavor}</p>
          {/if}

          <div class="card-stats">
            <div class="stat-row">
              <span class="stat-label">Rate</span>
              <span class="stat-values">
                {#each Object.entries(prod.rates) as [resId, rate]}
                  <span class="stat-chip" class:negative={rate < 0}>
                    {fmtRate(rate)}&nbsp;{resourceLabels[resId] ?? resId}
                  </span>
                {/each}
              </span>
            </div>

            <div class="stat-row">
              <span class="stat-label">Cost</span>
              <span class="stat-values">
                {#each Object.entries(prod.cost) as [resId, amt]}
                  <span class="stat-chip cost-chip">
                    {format(amt)}&nbsp;{resourceLabels[resId] ?? resId}
                  </span>
                {/each}
              </span>
            </div>
          </div>

          <div class="card-footer">
            <button
              class="buy-btn"
              class:can-afford={prod.canAfford}
              disabled={!prod.canAfford}
              onclick={() => buy(prod.id)}
            >
              Buy
            </button>
          </div>
        </div>
      {/each}
    </div>
  </section>
{/if}

<style>
  .producer-panel {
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

  .producer-card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    transition: border-color 0.2s;
  }

  .producer-card.affordable {
    border-color: var(--border-bright);
  }

  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .card-name {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text);
    letter-spacing: 0.03em;
  }

  .owned-badge {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--accent);
    background: rgba(90, 255, 122, 0.08);
    padding: 2px 8px;
    border-radius: 12px;
    border: 1px solid rgba(90, 255, 122, 0.2);
  }

  .card-desc {
    font-size: 0.78rem;
    color: var(--text-dim);
    margin: 0;
    line-height: 1.4;
  }

  .card-flavor {
    font-size: 0.72rem;
    color: var(--text-dim);
    font-style: italic;
    margin: 0;
    opacity: 0.7;
    line-height: 1.4;
  }

  .card-stats {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .stat-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .stat-label {
    font-size: 0.65rem;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--text-dim);
    min-width: 32px;
  }

  .stat-values {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .stat-chip {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--number);
    background: var(--bg-deep);
    padding: 2px 7px;
    border-radius: 3px;
    border: 1px solid var(--border);
  }

  .stat-chip.negative {
    color: var(--danger);
  }

  .cost-chip {
    color: var(--text);
  }

  .card-footer {
    display: flex;
    justify-content: flex-end;
    padding-top: 4px;
  }

  .buy-btn {
    padding: 6px 20px;
    background: var(--bg-deep);
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--text-dim);
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: not-allowed;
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
