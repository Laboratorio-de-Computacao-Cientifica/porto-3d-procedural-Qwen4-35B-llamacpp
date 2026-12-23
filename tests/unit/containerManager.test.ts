import { describe, it, expect } from "vitest";
import { ContainerManager } from "../../src/simulation/ContainerManager";
import { containerDimensions } from "../../src/types";

function makeManager() {
  return new ContainerManager(7, 5, 3, 6, 16, 4, 8, 2);
}

describe("ContainerManager (§7.4 ocupação de posições)", () => {
  it("populate é determinístico para a mesma seed", () => {
    const a = makeManager();
    const b = makeManager();
    a.populate(2026, 120);
    b.populate(2026, 120);
    expect(a.containers.size).toBe(b.containers.size);
    const listA = [...a.containers.values()].map((c) => `${c.id}:${c.type}:${c.color}`);
    const listB = [...b.containers.values()].map((c) => `${c.id}:${c.type}:${c.color}`);
    expect(listA).toEqual(listB);
  });

  it("seeds diferentes geram inventários diferentes", () => {
    const a = makeManager();
    const b = makeManager();
    a.populate(2026, 120);
    b.populate(999, 120);
    const colorA = [...a.containers.values()].map((c) => c.color).join(",");
    const colorB = [...b.containers.values()].map((c) => c.color).join(",");
    expect(colorA).not.toBe(colorB);
  });

  it("contagem total respeita o alvo do pátio + navio", () => {
    const m = makeManager();
    m.populate(2026, 120);
    const counts = m.countByLocation();
    expect(counts.ship).toBeGreaterThan(0);
    expect(counts.yard).toBeGreaterThan(60);
    expect(counts.yard).toBeLessThanOrEqual(120);
    expect(counts.crane).toBe(0);
  });

  it("nenhum slot é duplicado (ocupação sem sobreposição)", () => {
    const m = makeManager();
    m.populate(2026, 120);
    const seen = new Set<string>();
    m.forEachPlacement((id, loc, a, b, level) => {
      const key = `${loc}:${a}:${b}:${level}`;
      expect(seen.has(key)).toBe(false); // sem sobreposição indevida
      seen.add(key);
      expect(m.get(id)).toBeDefined();
    });
    // Níveis dentro dos limites.
    m.forEachPlacement((_id, loc, _a, _b, level) => {
      if (loc === "ship") expect(level).toBeLessThan(3);
      if (loc === "yard") expect(level).toBeLessThan(4);
    });
  });

  it("ciclo retira do navio e deposita no staging", () => {
    const m = makeManager();
    m.populate(2026, 120);
    const pick = m.findShipPick();
    expect(pick).not.toBeNull();
    const data = m.get(pick!.id)!;
    expect(data.location).toBe("ship");

    m.removeFromShip(pick!.id);
    expect(m.get(pick!.id)!.location).toBe("crane");

    const drop = m.findStagingDrop();
    expect(drop).not.toBeNull();
    m.placeInStaging(pick!.id);
    expect(m.get(pick!.id)!.location).toBe("yard"); // staging conta como zona do pátio
  });

  it("staging cheio retorna null e placeInYard respeita maxStack", () => {
    const m = makeManager();
    m.populate(2026, 120);
    // Enche o staging (8 colunas × 2 níveis = 16).
    let placed = 0;
    for (const c of m.containers.values()) {
      if (placed >= 16) break;
      if (m.placeInStaging(c.id)) placed++;
    }
    expect(placed).toBe(16);
    expect(m.stagingIsFull()).toBe(true);
    const overflow = [...m.containers.keys()].find((id) => m.placeInStaging(id) === null);
    expect(overflow).toBeDefined();
  });

  it("findShipDropSlot respeita o limite de níveis do navio", () => {
    const m = makeManager();
    m.populate(2026, 120);
    const slot = m.findShipDropSlot();
    if (slot) {
      expect(slot.level).toBeLessThan(3);
    }
  });

  it("placeOnShip falha quando a coluna atinge o limite de níveis", () => {
    const m = makeManager();
    m.populate(2026, 120);
    // Libera um contêiner e empilha na coluna (0,0) até lotar.
    const id = [...m.containers.keys()][0];
    m.removeFromShip(id);
    let accepted = 0;
    for (let i = 0; i < 12; i++) {
      if (m.placeOnShip(id, 0, 0)) accepted++;
      else break;
    }
    // A coluna tem no máximo shipLevels (3) posições.
    expect(accepted).toBeLessThanOrEqual(3);
    expect(m.placeOnShip(id, 0, 0)).toBe(false);
  });

  it("embarque/descarga mantêm contagem total conservada", () => {
    const m = makeManager();
    m.populate(2026, 120);
    const total = m.containers.size;

    const pick = m.findShipPick()!;
    m.removeFromShip(pick.id);
    expect(m.containers.size).toBe(total);
    m.placeInStaging(pick.id);

    const stagingPick = m.findStagingPick()!;
    m.removeFromStaging(stagingPick.id);
    const drop = m.findShipDropSlot();
    expect(drop).not.toBeNull();
    m.placeOnShip(stagingPick.id, drop!.row, drop!.col);
    expect(m.containers.size).toBe(total);
    expect(m.movedCount).toBe(2);
  });

  it("dimensões dos tipos conferem com o memorial (§7.2)", () => {
    expect(containerDimensions["20ft"].l).toBeCloseTo(6.06, 2);
    expect(containerDimensions["40ft"].l).toBeCloseTo(12.19, 2);
    expect(containerDimensions["high-cube"].h).toBeCloseTo(2.89, 2);
    expect(containerDimensions.reefer.w).toBeCloseTo(2.44, 2);
  });
});