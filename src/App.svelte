<script lang="ts">
  import { store } from './store.svelte.js';
  import { prestigeSystem, state } from './engine.js';
  import ResourcePanel from './lib/ResourcePanel.svelte';
  import ActionPanel from './lib/ActionPanel.svelte';
  import ProducerPanel from './lib/ProducerPanel.svelte';
  import UpgradePanel from './lib/UpgradePanel.svelte';

  function evolve() {
    if (!store.evolutionReady) return;
    prestigeSystem.evolve(store.evolutionReady.id, state);
  }
</script>

<svelte:head>
  <title>Exogenesis</title>
</svelte:head>

<div class="app">
  <!-- Header -->
  <header class="header">
    <div class="header-left">
      <span class="logo-mark">◈</span>
      <span class="title">EXOGENESIS</span>
    </div>
    <div class="header-right">
      {#if store.evolutionReady}
        <button class="evolve-btn" onclick={evolve}>
          <span class="evolve-icon">⟳</span>
          <span>EVOLVE — {store.evolutionReady.label}</span>
        </button>
      {/if}
      <span class="header-hint">Tier {store.evolutionReady?.tier ?? 0}</span>
    </div>
  </header>

  <!-- Body -->
  <div class="body">
    <!-- Left sidebar: resources -->
    <div class="sidebar">
      <ResourcePanel />
    </div>

    <!-- Main area: actions + producers + upgrades -->
    <main class="main">
      <ActionPanel />
      <ProducerPanel />
      <UpgradePanel />

      {#if store.producers.length === 0 && store.upgrades.length === 0 && store.actions.length === 0}
        <div class="bootstrap-hint">
          <p class="hint-line">Escape pod telemetry active.</p>
          <p class="hint-line">Biological residue detected nearby.</p>
          <p class="hint-line dim">Gathering resources will reveal new options.</p>
        </div>
      {/if}
    </main>
  </div>
</div>

<style>
  /* ── Global reset + variables ─────────────────────────────────────── */
  :global(*, *::before, *::after) {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  :global(html, body) {
    height: 100%;
    background: #050a05;
    color: #c4d8c4;
    font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
    font-size: 14px;
    -webkit-font-smoothing: antialiased;
  }

  :global(#app) {
    height: 100%;
  }

  :global(:root) {
    --bg-deep:       #050a05;
    --bg-panel:      #081208;
    --bg-card:       #0c1a0c;
    --bg-hover:      #112011;
    --bg-active:     #172a17;
    --border:        #193219;
    --border-bright: #2a5a2a;
    --text:          #c4d8c4;
    --text-dim:      #507050;
    --number:        #7eff9e;
    --accent:        #5aff7a;
    --accent-dim:    #2a8040;
    --danger:        #ff7070;
    --font-mono:     'Share Tech Mono', 'Courier New', monospace;
  }

  :global(button) {
    font-family: inherit;
  }

  /* ── App layout ───────────────────────────────────────────────────── */
  .app {
    display: grid;
    grid-template-rows: 44px 1fr;
    height: 100vh;
    overflow: hidden;
  }

  /* ── Header ───────────────────────────────────────────────────────── */
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 20px;
    background: var(--bg-panel);
    border-bottom: 1px solid var(--border);
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .logo-mark {
    color: var(--accent);
    font-size: 1.1rem;
    text-shadow: 0 0 14px rgba(90, 255, 122, 0.6);
  }

  .title {
    font-size: 0.85rem;
    font-weight: 700;
    letter-spacing: 0.25em;
    color: var(--accent);
    text-shadow: 0 0 18px rgba(90, 255, 122, 0.3);
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .header-hint {
    font-size: 0.65rem;
    color: var(--text-dim);
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .evolve-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 14px;
    background: rgba(90, 255, 122, 0.08);
    border: 1px solid var(--accent);
    border-radius: 4px;
    color: var(--accent);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    cursor: pointer;
    transition: all 0.15s;
    animation: pulse-border 2s ease-in-out infinite;
  }

  .evolve-btn:hover {
    background: rgba(90, 255, 122, 0.16);
    box-shadow: 0 0 20px rgba(90, 255, 122, 0.3);
  }

  .evolve-icon {
    font-size: 1rem;
    animation: spin 4s linear infinite;
    display: inline-block;
  }

  /* ── Body ─────────────────────────────────────────────────────────── */
  .body {
    display: grid;
    grid-template-columns: 220px 1fr;
    overflow: hidden;
  }

  .sidebar {
    background: var(--bg-panel);
    border-right: 1px solid var(--border);
    overflow-y: auto;
  }

  .sidebar::-webkit-scrollbar { width: 4px; }
  .sidebar::-webkit-scrollbar-track { background: transparent; }
  .sidebar::-webkit-scrollbar-thumb { background: var(--border-bright); border-radius: 2px; }

  .main {
    overflow-y: auto;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 28px;
  }

  .main::-webkit-scrollbar { width: 4px; }
  .main::-webkit-scrollbar-track { background: transparent; }
  .main::-webkit-scrollbar-thumb { background: var(--border-bright); border-radius: 2px; }

  /* ── Bootstrap hint ───────────────────────────────────────────────── */
  .bootstrap-hint {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 24px 0;
  }

  .hint-line {
    font-size: 0.8rem;
    color: var(--text-dim);
    font-style: italic;
  }

  .hint-line.dim {
    opacity: 0.6;
    font-size: 0.72rem;
  }

  /* ── Animations ───────────────────────────────────────────────────── */
  @keyframes pulse-border {
    0%, 100% { box-shadow: 0 0 8px rgba(90, 255, 122, 0.15); }
    50%       { box-shadow: 0 0 18px rgba(90, 255, 122, 0.35); }
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to   { transform: rotate(360deg); }
  }
</style>
