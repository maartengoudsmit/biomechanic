export type Handler = (data: unknown) => void;
export type WildcardHandler = (event: string, data: unknown) => void;

export interface EventBus {
  on(event: string, handler: Handler | WildcardHandler): () => void;
  emit(event: string, data?: unknown): void;
}

export function createEventBus({ dev = false }: { dev?: boolean } = {}): EventBus {
  const listeners = new Map<string, Set<Handler>>();
  const wildcards = new Set<WildcardHandler>();

  function on(event: string, handler: Handler | WildcardHandler): () => void {
    if (event === '*') {
      const wh = handler as WildcardHandler;
      wildcards.add(wh);
      let removed = false;
      return () => {
        if (!removed) {
          wildcards.delete(wh);
          removed = true;
        }
      };
    }

    if (!listeners.has(event)) listeners.set(event, new Set());
    const set = listeners.get(event)!;
    set.add(handler as Handler);
    let removed = false;
    return () => {
      if (!removed) {
        set.delete(handler as Handler);
        removed = true;
      }
    };
  }

  function emit(event: string, data: unknown = undefined): void {
    if (dev) console.log(`[EventBus] ${event}`, data);

    const set = listeners.get(event);
    if (set) {
      for (const handler of set) {
        try {
          handler(data);
        } catch (err) {
          console.error(`[EventBus] Error in listener for "${event}":`, err);
        }
      }
    }

    for (const wh of wildcards) {
      try {
        wh(event, data);
      } catch (err) {
        console.error(`[EventBus] Error in wildcard listener for "${event}":`, err);
      }
    }
  }

  return { on, emit };
}
