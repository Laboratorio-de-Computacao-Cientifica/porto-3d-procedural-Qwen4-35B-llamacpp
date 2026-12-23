/**
 * Gerador pseudoaleatório com seed (memorial.txt §3.2).
 * Algoritmo mulberry32: determinístico, rápido e sem dependências.
 * A mesma seed produz sempre a mesma sequência.
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    // Garante estado inicial não nulo.
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  /** Próximo valor em [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Valor real em [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Inteiro em [min, max] (inclusivo). */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Elemento aleatório de um array. */
  pick<T>(items: readonly T[]): T {
    return items[this.int(0, items.length - 1)];
  }

  /** true com probabilidade p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Amostra gaussiana (Box-Muller) com média e desvio padrão. */
  gauss(mean = 0, stdDev = 1): number {
    const u1 = Math.max(this.next(), 1e-9);
    const u2 = this.next();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + z * stdDev;
  }

  /** Reinicia a sequência para o mesmo estado inicial. */
  reset(): void {
    this.state = (this.state >>> 0) || 0x9e3779b9;
  }
}