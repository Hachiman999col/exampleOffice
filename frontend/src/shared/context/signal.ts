export type Subscriber<T> = (value: T) => void;

export type Unsubscribe = () => void;

export interface Signal<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(subscriber: Subscriber<T>): Unsubscribe;
}

export function createSignal<T>(initial: T): Signal<T> {
  let value = initial;
  const subscribers = new Set<Subscriber<T>>();

  return {
    get() {
      return value;
    },

    set(next) {
      const resolved = typeof next === 'function' ? (next as (prev: T) => T)(value) : next;

      // Object.is: same value means no change, so no notification.
      if (Object.is(resolved, value)) return;

      value = resolved;
      subscribers.forEach((subscriber) => subscriber(value));
    },

    subscribe(subscriber) {
      subscribers.add(subscriber);
      return () => {
        subscribers.delete(subscriber);
      };
    },
  };
}
