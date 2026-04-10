<script lang="ts">
  import { onMount } from 'svelte';
  import { store, sync } from '../store.svelte.js';
  import { actionSystem, state } from '../engine.js';
  import { format } from './fmt.js';

  function trigger(id: string) {
    actionSystem.trigger(id, state);
    sync(); // immediately re-check cooldowns
  }

  // Re-sync cooldowns at 10fps so the UI stays accurate
  onMount(() => {
    const interval = setInterval(sync, 100);
    return () => clearInterval(interval);
  });
</script>

{#if store.actions.length > 0}
  <section class="action-panel">
    <h2 class="section-title">Manual Actions</h2>
    <div class="action-row">
      {#each store.actions as action (action.id)}
        <button
          class="action-btn"
          class:cooldown={action.onCooldown}
          disabled={action.onCooldown}
          onclick={() => trigger(action.id)}
          title={action.flavor || action.description}
        >
          <span class="action-label">{action.label}</span>
          <span class="action-yields">
            {#each Object.entries(action.yields) as [resId, amt]}
              <span class="yield-chip">+{format(amt)} {resId}</span>
            {/each}
          </span>
          {#if action.onCooldown}
            <span class="cooldown-badge">{action.cooldownRemaining.toFixed(1)}s</span>
          {/if}
        </button>
      {/each}
    </div>
  </section>
{/if}

<style>
  .action-panel {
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

  .action-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .action-btn {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 10px 16px;
    background: var(--bg-card);
    border: 1px solid var(--border-bright);
    border-radius: 6px;
    color: var(--text);
    cursor: pointer;
    transition: background 0.1s, border-color 0.1s, box-shadow 0.1s;
    min-width: 120px;
  }

  .action-btn:hover:not(:disabled) {
    background: var(--bg-hover);
    border-color: var(--accent);
    box-shadow: 0 0 12px rgba(90, 255, 122, 0.15);
  }

  .action-btn:active:not(:disabled) {
    background: var(--bg-active);
    box-shadow: 0 0 18px rgba(90, 255, 122, 0.3);
  }

  .action-btn.cooldown {
    opacity: 0.5;
    cursor: not-allowed;
    border-color: var(--border);
  }

  .action-label {
    font-size: 0.8rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent);
  }

  .action-yields {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }

  .yield-chip {
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--number);
    background: var(--bg-deep);
    padding: 1px 6px;
    border-radius: 3px;
    border: 1px solid var(--border);
  }

  .cooldown-badge {
    position: absolute;
    top: 6px;
    right: 8px;
    font-family: var(--font-mono);
    font-size: 0.65rem;
    color: var(--text-dim);
  }
</style>
