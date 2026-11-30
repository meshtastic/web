import { signal } from "@preact/signals-core";
import { describe, expect, it } from "vitest";
import {
  deriveSignal,
  deriveStableSignal,
  sameSet,
  toReadonly,
} from "./signals.ts";

describe("deriveSignal", () => {
  it("tells subscribers about the first change", () => {
    const source = signal(1);
    const doubled = deriveSignal(source, (n) => n * 2);
    const seen: number[] = [];
    doubled.subscribe((n) => seen.push(n));
    source.value = 2;
    source.value = 3;
    expect(seen).toEqual([4, 6]);
    expect(doubled.value).toBe(6);
  });

  it("only takes the Preact signal, not a toReadonly view of it", () => {
    // @ts-expect-error a toReadonly view hides its first emit
    deriveSignal(toReadonly(signal(1)), (n) => n);
  });
});

describe("deriveStableSignal", () => {
  it("keeps the previous value while it is the same", () => {
    const source = signal<readonly number[]>([1, 2]);
    const members = deriveStableSignal(
      source,
      (list) => new Set(list),
      sameSet,
    );
    const seen: Array<ReadonlySet<number>> = [];
    members.subscribe((set) => seen.push(set));
    const first = members.value;
    source.value = [2, 1];
    expect(members.value).toBe(first);
    source.value = [3];
    expect(seen).toEqual([new Set([3])]);
  });
});
