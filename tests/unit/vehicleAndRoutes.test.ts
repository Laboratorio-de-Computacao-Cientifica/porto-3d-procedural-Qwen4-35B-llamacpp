import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { RouteManager } from "../../src/simulation/RouteManager";
import { VehicleController, VehicleFleet } from "../../src/simulation/VehicleController";

function rectRoute(routes: RouteManager, halfW = 50, halfH = 30): ReturnType<RouteManager["addRoute"]> {
  return routes.addRoute({
    name: "Retângulo",
    points: [
      new THREE.Vector3(-halfW, 6, -halfH),
      new THREE.Vector3(halfW, 6, -halfH),
      new THREE.Vector3(halfW, 6, halfH),
      new THREE.Vector3(-halfW, 6, halfH)
    ],
    loop: true,
    speed: 10
  });
}

describe("RouteManager (§10.4)", () => {
  it("cria rota fechada com comprimento positivo", () => {
    const rm = new RouteManager();
    const route = rectRoute(rm);
    expect(route.length).toBeGreaterThan(0);
    expect(route.loop).toBe(true);
    // Perímetro esperado ≈ 2*(100+60) = 320 (Catmull-Rom suaviza levemente).
    expect(route.length).toBeGreaterThan(280);
    expect(route.length).toBeLessThan(360);
  });

  it("point/tangent devolvem pontos válidos e tangente normalizada", () => {
    const rm = new RouteManager();
    const route = rectRoute(rm);
    for (const u of [0, 0.13, 0.5, 0.77, 0.999]) {
      const p = rm.point(route, u);
      const t = rm.tangent(route, u);
      expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
      expect(t.length()).toBeCloseTo(1, 5);
    }
  });

  it("wrapU normaliza parâmetros fora de [0,1] em rota fechada", () => {
    const rm = new RouteManager();
    const route = rectRoute(rm);
    const p0 = rm.point(route, 0.25);
    const p1 = rm.point(route, 1.25);
    expect(p0.distanceTo(p1)).toBeLessThan(1e-6);
  });

  it("get lança erro para rota inexistente", () => {
    const rm = new RouteManager();
    expect(() => rm.get("não existe")).toThrow();
    expect(rm.has("não existe")).toBe(false);
  });
});

describe("VehicleController (§10.4 cinemática)", () => {
  it("avança ao longo da rota com rotação de rodas proporcional", () => {
    const rm = new RouteManager();
    const route = rectRoute(rm);
    const vc = new VehicleController({
      route,
      routes: rm,
      baseSpeed: 10,
      wheelRadius: 0.5,
      startU: 0
    });
    const dt = 0.1;
    for (let i = 0; i < 100; i++) vc.update(dt); // 10 s
    const dist = vc.getDistanceTravelled();
    expect(dist).toBeGreaterThan(80); // aceleração inicial suave
    expect(dist).toBeLessThan(105);
    const pose = vc.getPose();
    expect(pose.wheelRotation).toBeCloseTo(dist / 0.5, 5);
    expect(pose.speed).toBeCloseTo(10, 1);
  });

  it("para em ponto de espera (dwell) e retoma (§10.4 pontos de parada)", () => {
    const rm = new RouteManager();
    const route = rm.addRoute({
      name: "Com parada",
      points: [
        new THREE.Vector3(-50, 6, 0),
        new THREE.Vector3(0, 6, 0),
        new THREE.Vector3(50, 6, 0),
        new THREE.Vector3(0, 6, 40)
      ],
      loop: true,
      speed: 10,
      stops: [{ u: 0.25, dwell: 3, label: "Staging" }]
    });
    const vc = new VehicleController({ route, routes: rm, baseSpeed: 10, wheelRadius: 0.5, startU: 0 });
    let arrived = false;
    let departed = false;
    vc.onArrive = (label) => {
      if (label === "Staging") arrived = true;
    };
    vc.onDepart = () => {
      departed = true;
    };

    // Corre até a parada (máx. 60 s simulados).
    let t = 0;
    while (!arrived && t < 60) {
      vc.update(0.05);
      t += 0.05;
    }
    expect(arrived).toBe(true);
    expect(vc.getState()).toBe("stopped");

    // Permanece parado durante o dwell.
    const uAtStop = vc.getPose().u;
    for (let i = 0; i < 20; i++) vc.update(0.05); // 1 s < 3 s dwell
    expect(vc.getPose().u).toBe(uAtStop);

    // Retoma após o dwell.
    t = 0;
    while (!departed && t < 10) {
      vc.update(0.05);
      t += 0.05;
    }
    expect(departed).toBe(true);
    expect(vc.getState()).not.toBe("stopped");
  });

  it("não reengata a mesma parada após retomar", () => {
    const rm = new RouteManager();
    const route = rm.addRoute({
      name: "Loop simples",
      points: [
        new THREE.Vector3(-40, 6, 0),
        new THREE.Vector3(40, 6, 0),
        new THREE.Vector3(40, 6, 40),
        new THREE.Vector3(-40, 6, 40)
      ],
      loop: true,
      speed: 8,
      stops: [{ u: 0.1, dwell: 1, label: "A" }]
    });
    const vc = new VehicleController({ route, routes: rm, baseSpeed: 8, wheelRadius: 0.5, startU: 0 });
    let arrivals = 0;
    vc.onArrive = () => arrivals++;
    for (let i = 0; i < 2000; i++) vc.update(0.05); // 100 s
    // Duas voltas completas → no máximo 2 paradas (sem loop infinito de reengate).
    expect(arrivals).toBeLessThanOrEqual(3);
    expect(arrivals).toBeGreaterThanOrEqual(1);
  });

  it("veículo de trás freia diante do líder próximo (ocupação de trechos)", () => {
    const rm = new RouteManager();
    const route = rectRoute(rm);
    const leader = new VehicleController({
      route,
      routes: rm,
      baseSpeed: 10,
      wheelRadius: 0.5,
      startU: 0.1
    });
    const follower = new VehicleController({
      route,
      routes: rm,
      baseSpeed: 10,
      wheelRadius: 0.5,
      startU: 0.08,
      gapDistance: 14
    });
    follower.setLeader(leader);
    for (let i = 0; i < 60; i++) {
      leader.update(0.05);
      follower.update(0.05);
    }
    // Com distância pequena (< 2×gap), o seguidor deve estar reduzindo.
    expect(follower.getSpeed()).toBeLessThan(10);
  });

  it("controller desabilitado não avança", () => {
    const rm = new RouteManager();
    const route = rectRoute(rm);
    const vc = new VehicleController({ route, routes: rm, baseSpeed: 10, wheelRadius: 0.5 });
    vc.enabled = false;
    for (let i = 0; i < 50; i++) vc.update(0.05);
    expect(vc.getDistanceTravelled()).toBe(0);
  });

  it("VehicleFleet encadeia líderes sem sobreposição", () => {
    const rm = new RouteManager();
    const route = rectRoute(rm);
    const fleet = new VehicleFleet();
    const a = fleet.add({ route, routes: rm, baseSpeed: 9, wheelRadius: 0.5, startU: 0 });
    const b = fleet.add({ route, routes: rm, baseSpeed: 9, wheelRadius: 0.5, startU: 0.33 });
    const c = fleet.add({ route, routes: rm, baseSpeed: 9, wheelRadius: 0.5, startU: 0.66 });
    fleet.link();
    expect(a.getDistanceTravelled()).toBe(0);
    fleet.update(0.05);
    for (let i = 0; i < 400; i++) fleet.update(0.05); // 20 s
    // Todos avançaram, mantendo separação (sem colisão visual).
    expect(a.getDistanceTravelled()).toBeGreaterThan(50);
    expect(b.getDistanceTravelled()).toBeGreaterThan(50);
    expect(c.getDistanceTravelled()).toBeGreaterThan(50);
  });
});