import { describe, it, expect } from "vitest";
import { computeSkyState, formatHour } from "../../src/simulation/DayNightCycle";
import { DayNightController } from "../../src/environment/DayNightController";

describe("computeSkyState (§12.6 controle de horário)", () => {
  it("meio-dia: sol alto, céu diurno, luminárias apagadas", () => {
    const s = computeSkyState(12);
    expect(s.sunHeight).toBeCloseTo(1, 5);
    expect(s.sunIntensity).toBeGreaterThan(2);
    expect(s.lightsOn).toBe(false);
    expect(s.period).toBe("day");
    // Sol acima do horizonte.
    expect(s.sunDirection[1]).toBeGreaterThan(0.5);
  });

  it("meia-noite: sol abaixo do horizonte, luminárias acesas", () => {
    const s = computeSkyState(0);
    expect(s.sunHeight).toBeCloseTo(-1, 5);
    expect(s.sunIntensity).toBeLessThan(0.2);
    expect(s.lightsOn).toBe(true);
    expect(s.period).toBe("night");
  });

  it("nascer do sol (~06:00) e pôr do sol (~18:00) são dourados", () => {
    const dawn = computeSkyState(6);
    const dusk = computeSkyState(18);
    expect(dawn.sunHeight).toBeCloseTo(0, 5);
    expect(dusk.sunHeight).toBeCloseTo(0, 5);
    expect(dawn.lightsOn).toBe(true); // sol ainda baixo
    expect(dawn.goldenHour).toBe(true);
    expect(dusk.goldenHour).toBe(true);
    expect(dawn.period).toBe("dawn");
    expect(dusk.period).toBe("dusk");
    // Luz dourada mais quente (vermelho > azul) que ao meio-dia.
    expect(dawn.sunColor[0]).toBeGreaterThan(dawn.sunColor[2]);
  });

  it("direção do sol percorre leste→oeste ao longo do dia", () => {
    const morning = computeSkyState(8);
    const noon = computeSkyState(12);
    const evening = computeSkyState(16);
    // Manhã: sol a leste (+X); tarde: a oeste (-X); meio-dia: alto.
    expect(morning.sunDirection[0]).toBeGreaterThan(0);
    expect(evening.sunDirection[0]).toBeLessThan(0);
    expect(noon.sunDirection[1]).toBeGreaterThan(morning.sunDirection[1]);
  });

  it("é determinística e periódica (24h ≡ 0h)", () => {
    const a = computeSkyState(9.5);
    const b = computeSkyState(9.5);
    expect(a).toEqual(b);
    const c = computeSkyState(0);
    const d = computeSkyState(24);
    expect(c.sunHeight).toBeCloseTo(d.sunHeight, 6);
  });

  it("horários fora de [0,24] são normalizados", () => {
    const a = computeSkyState(25);
    const b = computeSkyState(1);
    expect(a.sunHeight).toBeCloseTo(b.sunHeight, 6);
  });

  it("exposição sobe à noite para compensar a escuridão", () => {
    const night = computeSkyState(2);
    const day = computeSkyState(13);
    expect(night.exposure).toBeGreaterThan(day.exposure);
  });
});

describe("formatHour", () => {
  it("formata HH:MM", () => {
    expect(formatHour(0)).toBe("00:00");
    expect(formatHour(16.5)).toBe("16:30");
    expect(formatHour(23.99)).toBe("23:59");
  });

  it("normaliza horários fora de [0,24)", () => {
    expect(formatHour(24)).toBe("00:00");
    expect(formatHour(-1)).toBe("23:00");
    expect(formatHour(25)).toBe("01:00");
  });
});

describe("DayNightController (§12.6 ciclo automático)", () => {
  it("ciclo automático avança o horário e para quando desligado", () => {
    const c = new DayNightController(12);
    c.setAutoCycle(true);
    c.setCycleSpeed(1); // 1 hora virtual por segundo
    c.update(10); // 10 s → +10 h
    expect(c.hour).toBeCloseTo(22, 5);
    c.setAutoCycle(false);
    c.update(10);
    expect(c.hour).toBeCloseTo(22, 5);
  });

  it("setHour normaliza e recalcula o estado", () => {
    const c = new DayNightController(0);
    c.setHour(30); // ≡ 06:00
    expect(c.hour).toBeCloseTo(6, 5);
    expect(c.getState().period).toBe("dawn");
  });

  it("velocidade do ciclo é limitada a um mínimo positivo", () => {
    const c = new DayNightController(12);
    c.setCycleSpeed(-5);
    expect(c.cycleSpeed).toBeGreaterThan(0);
  });
});