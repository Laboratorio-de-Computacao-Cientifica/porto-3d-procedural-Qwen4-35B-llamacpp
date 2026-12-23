import { describe, it, expect } from "vitest";
import { SeededRandom } from "../../src/procedural/SeededRandom";

describe("SeededRandom (§3.2 reprodutibilidade)", () => {
  it("mesma seed produz a mesma sequência", () => {
    const a = new SeededRandom(2026);
    const b = new SeededRandom(2026);
    for (let i = 0; i < 200; i++) {
      expect(a.next()).toBe(b.next());
    }
  });

  it("seeds diferentes produzem sequências diferentes", () => {
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);
    let same = 0;
    for (let i = 0; i < 50; i++) {
      if (a.next() === b.next()) same++;
    }
    expect(same).toBeLessThan(5);
  });

  it("next() permanece em [0, 1)", () => {
    const rng = new SeededRandom(42);
    for (let i = 0; i < 1000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("range() e int() respeitam os limites", () => {
    const rng = new SeededRandom(7);
    for (let i = 0; i < 500; i++) {
      const r = rng.range(-5, 10);
      expect(r).toBeGreaterThanOrEqual(-5);
      expect(r).toBeLessThan(10);
      const n = rng.int(2, 6);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(6);
    }
  });

  it("pick() devolve apenas elementos do array", () => {
    const rng = new SeededRandom(99);
    const items = ["a", "b", "c"];
    for (let i = 0; i < 100; i++) {
      expect(items).toContain(rng.pick(items));
    }
  });

  it("chance(0) é sempre falso e chance(1) sempre verdadeiro", () => {
    const rng = new SeededRandom(5);
    for (let i = 0; i < 50; i++) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
    }
  });

  it("gauss() tem média e desvio aproximados", () => {
    const rng = new SeededRandom(123);
    const n = 4000;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const v = rng.gauss(0, 2);
      sum += v;
      sumSq += v * v;
    }
    const mean = sum / n;
    const std = Math.sqrt(sumSq / n - mean * mean);
    expect(Math.abs(mean)).toBeLessThan(0.2);
    expect(std).toBeGreaterThan(1.7);
    expect(std).toBeLessThan(2.3);
  });

  it("distribuição de int() cobre todas as faces", () => {
    const rng = new SeededRandom(2026);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(rng.int(1, 6));
    expect(seen.size).toBe(6);
  });
});