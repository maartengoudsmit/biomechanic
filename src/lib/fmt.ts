import { format } from '../../engine/notation.js';

/** Format a resource amount — delegates to engine notation */
export { format };

/** Format a rate with +/- sign and /s suffix */
export function fmtRate(rate: number): string {
  if (Math.abs(rate) < 0.001) return '—';
  const sign = rate > 0 ? '+' : '';
  return `${sign}${format(rate, { precision: 2 })}/s`;
}

/** Format a cost map as a readable string list */
export function fmtCost(cost: Record<string, number>, labels: Record<string, string>): string {
  return Object.entries(cost)
    .map(([id, amt]) => `${format(amt)} ${labels[id] ?? id}`)
    .join(', ');
}

/** Cap display: number or ∞ */
export function fmtCap(cap: number): string {
  return cap === Infinity ? '∞' : format(cap);
}
