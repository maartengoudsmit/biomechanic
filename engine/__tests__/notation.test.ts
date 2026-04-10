import { describe, it, expect } from 'vitest';
import { format } from '../notation.js';

describe('format', () => {
  it('returns plain integer for 0–999', () => {
    expect(format(0)).toBe('0');
    expect(format(1)).toBe('1');
    expect(format(742)).toBe('742');
    expect(format(999)).toBe('999');
  });

  it('truncates decimals below 1000', () => {
    expect(format(3.9)).toBe('3');
  });

  it('formats 1K–999K', () => {
    expect(format(1_000)).toBe('1.00K');
    expect(format(1_234)).toBe('1.23K');
    expect(format(999_999)).toBe('1000.00K'); // just below 1M boundary
  });

  it('formats 1M–999M', () => {
    expect(format(1_000_000)).toBe('1.00M');
    expect(format(12_345_678)).toBe('12.35M');
    expect(format(999_999_999)).toBe('1000.00M'); // just below 1B
  });

  it('formats ≥1B as scientific notation', () => {
    expect(format(1_000_000_000)).toBe('1.00e+9');
    expect(format(1.5e12)).toBe('1.50e+12');
  });

  it('handles boundary exactly at 1000', () => {
    expect(format(999)).toBe('999');
    expect(format(1000)).toBe('1.00K');
  });

  it('handles boundary exactly at 1_000_000', () => {
    expect(format(999_999)).toBe('1000.00K');
    expect(format(1_000_000)).toBe('1.00M');
  });

  it('handles Infinity', () => {
    expect(format(Infinity)).toBe('∞');
  });

  it('handles -Infinity', () => {
    expect(format(-Infinity)).toBe('-∞');
  });

  it('handles NaN', () => {
    expect(format(NaN)).toBe('?');
  });

  it('respects precision option', () => {
    expect(format(1_234, { precision: 0 })).toBe('1K');
    expect(format(1_234, { precision: 3 })).toBe('1.234K');
  });

  it('handles negative numbers', () => {
    expect(format(-500)).toBe('-500');
    expect(format(-1_234)).toBe('-1.23K');
  });
});
