import { describe, it, expect, vi } from 'vitest';
import { createEventBus } from '../eventBus.js';

describe('createEventBus', () => {
  it('calls listeners when event is emitted', () => {
    const bus = createEventBus();
    const handler = vi.fn();
    bus.on('test', handler);
    bus.emit('test', { x: 1 });
    expect(handler).toHaveBeenCalledWith({ x: 1 });
  });

  it('calls multiple listeners in registration order', () => {
    const bus = createEventBus();
    const order: number[] = [];
    bus.on('e', () => order.push(1));
    bus.on('e', () => order.push(2));
    bus.emit('e');
    expect(order).toEqual([1, 2]);
  });

  it('returns idempotent unsubscribe', () => {
    const bus = createEventBus();
    const handler = vi.fn();
    const unsub = bus.on('e', handler);
    unsub();
    unsub(); // should not throw
    bus.emit('e');
    expect(handler).not.toHaveBeenCalled();
  });

  it('wildcard handler receives all events', () => {
    const bus = createEventBus();
    const wildcard = vi.fn();
    bus.on('*', wildcard);
    bus.emit('foo', 1);
    bus.emit('bar', 2);
    expect(wildcard).toHaveBeenCalledWith('foo', 1);
    expect(wildcard).toHaveBeenCalledWith('bar', 2);
  });

  it('catches errors in listeners without interrupting others', () => {
    const bus = createEventBus();
    const bad = vi.fn(() => { throw new Error('boom'); });
    const good = vi.fn();
    bus.on('e', bad);
    bus.on('e', good);
    expect(() => bus.emit('e')).not.toThrow();
    expect(good).toHaveBeenCalled();
  });

  it('does not call unsubscribed handlers', () => {
    const bus = createEventBus();
    const handler = vi.fn();
    const unsub = bus.on('e', handler);
    unsub();
    bus.emit('e');
    expect(handler).not.toHaveBeenCalled();
  });
});
