<script lang="ts">
  import { store } from '../store.svelte.js';
  import { format, fmtRate, fmtCap } from './fmt.js';
</script>

<aside class="resource-panel">
  <h2 class="section-title">Resources</h2>

  {#each store.resources as res (res.id)}
    {@const pct = res.cap === Infinity ? 0 : Math.min(100, (res.amount / res.cap) * 100)}
    <div class="resource-card">
      <div class="resource-header">
        <span class="resource-label">{res.label}</span>
        <span class="resource-rate" class:positive={res.rate > 0} class:negative={res.rate < 0}>
          {fmtRate(res.rate)}
        </span>
      </div>

      <div class="resource-amount">
        <span class="amount-value">{format(res.amount)}</span>
        <span class="amount-sep">/</span>
        <span class="amount-cap">{fmtCap(res.cap)}</span>
      </div>

      {#if res.cap !== Infinity}
        <div class="progress-bar">
          <div class="progress-fill" style="width: {pct}%"></div>
        </div>
      {/if}
    </div>
  {/each}

  {#if store.resources.length === 0}
    <p class="empty-hint">Scanning surroundings…</p>
  {/if}
</aside>

<style>
  .resource-panel {
    padding: 16px 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .section-title {
    font-size: 0.65rem;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--text-dim);
    margin: 0 0 4px 0;
    font-weight: 500;
  }

  .resource-card {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .resource-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
  }

  .resource-label {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text);
    letter-spacing: 0.04em;
  }

  .resource-rate {
    font-family: var(--font-mono);
    font-size: 0.7rem;
    color: var(--text-dim);
    white-space: nowrap;
  }
  .resource-rate.positive { color: var(--accent); }
  .resource-rate.negative { color: var(--danger); }

  .resource-amount {
    display: flex;
    align-items: baseline;
    gap: 3px;
    font-family: var(--font-mono);
    font-size: 1rem;
  }

  .amount-value {
    color: var(--number);
    text-shadow: 0 0 12px rgba(110, 255, 146, 0.35);
  }

  .amount-sep,
  .amount-cap {
    color: var(--text-dim);
    font-size: 0.8rem;
  }

  .progress-bar {
    height: 3px;
    background: var(--border);
    border-radius: 2px;
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: var(--accent);
    border-radius: 2px;
    transition: width 0.5s ease;
    box-shadow: 0 0 6px var(--accent);
  }

  .empty-hint {
    font-size: 0.75rem;
    color: var(--text-dim);
    font-style: italic;
  }
</style>
