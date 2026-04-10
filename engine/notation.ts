export interface FormatOptions {
  precision?: number;
}

export function format(n: number, opts: FormatOptions = {}): string {
  if (Number.isNaN(n)) return '?';
  if (n === Infinity) return '∞';
  if (n === -Infinity) return '-∞';

  const precision = opts.precision ?? 2;
  const abs = Math.abs(n);

  if (abs < 1_000) {
    return String(Math.trunc(n));
  }
  if (abs < 1_000_000) {
    return (n / 1_000).toFixed(precision) + 'K';
  }
  if (abs < 1_000_000_000) {
    return (n / 1_000_000).toFixed(precision) + 'M';
  }
  return n.toExponential(precision);
}
