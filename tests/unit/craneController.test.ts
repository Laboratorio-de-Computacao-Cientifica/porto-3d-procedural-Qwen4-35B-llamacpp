import { describe, it, expect } from "vitest";
import {
  CraneController,
  craneTransitions,
  easeInOutCubic,
  type CranePhase,
  type CraneTask
} from "../../src/simulation/CraneController";

function makeTask(): CraneTask {
  return {
    containerId: "PRTU 100001",
    from: { gantry: -20, trolley: -42, hoist: 38 },
    to: { gantry: 10, trolley: 15, hoist: 40 },
    direction: "discharge"
  };
}

function runUntil(controller: CraneController, predicate: () => boolean, maxSeconds = 120): void {
  const dt = 0.05;
  let t = 0;
  while (!predicate() && t < maxSeconds) {
    controller.update(dt);
    t += dt;
  }
  expect(predicate(), `tempo esgotado após ${maxSeconds}s`).toBe(true);
}

describe("CraneController — FSM do guindaste (§6.3)", () => {
  it("inicia ocioso (idle)", () => {
    const c = new CraneController();
    expect(c.phase).toBe("idle");
    expect(c.isBusy()).toBe(false);
  });

  it("todas as transições declaradas são válidas na tabela", () => {
    for (const [phase, targets] of Object.entries(craneTransitions)) {
      for (const t of targets) {
        expect(craneTransitions).toHaveProperty(t);
        expect(t).toBeTruthy();
        expect(phase).toBeTruthy();
      }
    }
  });

  it("executa um ciclo completo de descarga em sequência válida", () => {
    const c = new CraneController();
    const visited: CranePhase[] = [];
    c.onEvent = (type, payload) => {
      if (type === "phase") visited.push(payload as CranePhase);
    };

    expect(c.setTask(makeTask())).toBe(true);
    runUntil(c, () => c.phase === "idle" && c.cyclesCompleted === 1, 90);

    // Sequência esperada do ciclo (§6.3): posiciona → desce → acopla →
    // eleva → transporta → deposita → desacopla → recolhe → retorna.
    const expected: CranePhase[] = [
      "positionGantry",
      "position",
      "lower",
      "couple",
      "hoist",
      "travel",
      "lowerLoad",
      "deposit",
      "uncouple",
      "raise",
      "return",
      "idle"
    ];
    const filtered = visited.filter((p) => p !== "idle");
    expect(filtered).toEqual(expected.slice(0, -1));
  });

  it("emite picked/dropped e controla o estado 'carrying'", () => {
    const c = new CraneController();
    let picked = false;
    let dropped = false;
    let carryingDuringTravel = false;
    c.onEvent = (type) => {
      if (type === "picked") picked = true;
      if (type === "dropped") dropped = true;
    };
    c.setTask(makeTask());
    runUntil(c, () => c.phase === "travel");
    carryingDuringTravel = c.getPose().carrying;
    runUntil(c, () => c.phase === "idle" && c.cyclesCompleted === 1);
    expect(picked).toBe(true);
    expect(dropped).toBe(true);
    expect(carryingDuringTravel).toBe(true);
    expect(c.getPose().carrying).toBe(false);
  });

  it("pose interpola sem saltos (movimento suave, §6.4)", () => {
    const c = new CraneController();
    c.setTask(makeTask());
    // Durante "position", o trolley deve se mover monotonicamente.
    const trolleys: number[] = [];
    runUntil(c, () => c.phase === "position", 30);
    for (let i = 0; i < 30; i++) {
      c.update(0.05);
      trolleys.push(c.getPose().trolley);
      if (c.phase !== "position") break;
    }
    // O movimento deve ser monotônico em uma única direção (sem saltos
    // nem inversões), pois interpola home→origem com easing.
    const direction = Math.sign(trolleys[trolleys.length - 1] - trolleys[0]);
    expect(direction).not.toBe(0);
    let monotonic = true;
    for (let i = 1; i < trolleys.length; i++) {
      const delta = (trolleys[i] - trolleys[i - 1]) * direction;
      if (delta < -1e-9) monotonic = false;
    }
    expect(monotonic).toBe(true);
  });

  it("respeita limites mecânicos do trolley e do hoist", () => {
    const c = new CraneController({
      trolleyMin: -50,
      trolleyMax: 10,
      hoistMin: 5,
      hoistMax: 45
    });
    c.setTask({
      containerId: "X",
      from: { gantry: 0, trolley: -999, hoist: 999 },
      to: { gantry: 0, trolley: 999, hoist: 2 },
      direction: "discharge"
    });
    runUntil(c, () => c.phase === "idle" && c.cyclesCompleted === 1, 90);
    const pose = c.getPose();
    expect(pose.trolley).toBeGreaterThanOrEqual(-50);
    expect(pose.trolley).toBeLessThanOrEqual(10);
    expect(pose.hoist).toBeGreaterThanOrEqual(5);
    expect(pose.hoist).toBeLessThanOrEqual(45);
  });

  it("tarefa enfileirada durante ciclo só inicia ao voltar a idle", () => {
    const c = new CraneController();
    c.setTask(makeTask());
    runUntil(c, () => c.phase === "travel");
    // Segunda tarefa durante o ciclo → pendente.
    const queued = c.setTask(makeTask());
    expect(queued).toBe(true);
    expect(c.isBusy()).toBe(true);
    runUntil(c, () => c.phase !== "idle" && c.cyclesCompleted >= 1, 90);
    // Após completar o 1º ciclo, a pendente deve ter sido aceita.
    runUntil(c, () => c.isBusy(), 10);
    expect(c.isBusy()).toBe(true);
  });

  it("reset interrompe o ciclo e recolhe à origem", () => {
    const c = new CraneController({ homeGantry: 3, homeTrolley: -7, homeHoist: 9 });
    c.setTask(makeTask());
    runUntil(c, () => c.phase === "travel");
    c.reset();
    expect(c.phase).toBe("idle");
    const pose = c.getPose();
    expect(pose.gantry).toBe(3);
    expect(pose.trolley).toBe(-7);
    expect(pose.hoist).toBe(9);
    expect(pose.carrying).toBe(false);
  });

  it("setTask com guindaste desabilitado é rejeitado", () => {
    const c = new CraneController();
    c.enabled = false;
    expect(c.setTask(makeTask())).toBe(false);
    expect(c.phase).toBe("idle");
  });

  it("easeInOutCubic: 0→0, 0.5→0.5, 1→1 e monotônica", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 6);
    expect(easeInOutCubic(1)).toBe(1);
    let prev = -1;
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const v = easeInOutCubic(t);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
  });

  it("atualização com dt=0 não avança a FSM", () => {
    const c = new CraneController();
    c.setTask(makeTask());
    const phase = c.phase;
    for (let i = 0; i < 10; i++) c.update(0);
    expect(c.phase).toBe(phase);
  });
});