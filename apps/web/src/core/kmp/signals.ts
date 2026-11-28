import {
  computed,
  type ReadonlySignal as PreactReadonlySignal,
  type Signal,
} from "@preact/signals-core";

/**
 * Reactive read-only view of a value, matching React's
 * `useSyncExternalStore` contract: subscribe for changes, read `value`.
 */
export interface ReadonlySignal<T> {
  readonly value: T;
  peek(): T;
  subscribe(listener: (value: T) => void): () => void;
}

export function toReadonly<T>(
  s: Signal<T> | PreactReadonlySignal<T>,
): ReadonlySignal<T> {
  return {
    get value() {
      return s.value;
    },
    peek: () => s.peek(),
    subscribe: (listener) => {
      let first = true;
      return s.subscribe((v) => {
        if (first) {
          first = false;
          return;
        }
        listener(v);
      });
    },
  };
}

export function constantSignal<T>(value: T): ReadonlySignal<T> {
  return { value, peek: () => value, subscribe: () => () => {} };
}

/**
 * A read-only view of `pick(source.value)`, recomputed only when the source
 * changes. Takes the Preact signal itself: a `toReadonly` view already hides
 * the first emit, so deriving from one would miss the first real change.
 */
export function deriveSignal<T, U>(
  source: Signal<T> | PreactReadonlySignal<T>,
  pick: (value: T) => U,
): ReadonlySignal<U> {
  return toReadonly(computed(() => pick(source.value)));
}

/**
 * Like `deriveSignal`, but keeps handing out the previous value while
 * `equals` says the new one is the same, so subscribers comparing by
 * identity (React's `useSyncExternalStore`) skip the update.
 */
export function deriveStableSignal<T, U>(
  source: Signal<T> | PreactReadonlySignal<T>,
  pick: (value: T) => U,
  equals: (a: U, b: U) => boolean,
): ReadonlySignal<U> {
  let last: { from: T; to: U } | undefined;
  const memo = (from: T): U => {
    if (last?.from === from) return last.to;
    const next = pick(from);
    const to = last && equals(last.to, next) ? last.to : next;
    last = { from, to };
    return to;
  };
  return deriveSignal(source, memo);
}

/** Same members, in any order. */
export const sameSet = <T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean =>
  a.size === b.size && [...a].every((item) => b.has(item));
