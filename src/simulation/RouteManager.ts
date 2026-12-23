import * as THREE from "three";

/**
 * Rotas dos veículos (§10.4): waypoints convertidos em curvas
 * Catmull-Rom fechadas/abertas, com pontos de parada opcionais.
 * Sem estado de render — apenas geometria de trajetória.
 */

export interface RouteStop {
  /** Parâmetro normalizado [0,1] ao longo da rota. */
  u: number;
  /** Tempo de espera no ponto (segundos de simulação). */
  dwell: number;
  /** Rótulo para eventos (ex.: "Área de carregamento"). */
  label: string;
}

export interface RouteDef {
  name: string;
  points: THREE.Vector3[];
  loop: boolean;
  stops?: RouteStop[];
  /** Velocidade base sugerida (m/s). */
  speed?: number;
}

export interface Route {
  name: string;
  curve: THREE.CatmullRomCurve3;
  length: number;
  loop: boolean;
  stops: RouteStop[];
  speed: number;
}

export class RouteManager {
  private routes = new Map<string, Route>();

  addRoute(def: RouteDef): Route {
    const curve = new THREE.CatmullRomCurve3(
      def.points.map((p) => p.clone()),
      def.loop,
      "centripetal",
      0.5
    );
    const length = curve.getLength();
    const route: Route = {
      name: def.name,
      curve,
      length: Math.max(length, 0.001),
      loop: def.loop,
      stops: def.stops ?? [],
      speed: def.speed ?? 8
    };
    this.routes.set(def.name, route);
    return route;
  }

  get(name: string): Route {
    const r = this.routes.get(name);
    if (!r) throw new Error(`Rota desconhecida: ${name}`);
    return r;
  }

  has(name: string): boolean {
    return this.routes.has(name);
  }

  /** Todas as rotas cadastradas (para depuração didática). */
  all(): Route[] {
    return [...this.routes.values()];
  }

  /** Punto sobre a rota por parâmetro de arco (uniforme em distância). */
  point(route: Route, u: number, out?: THREE.Vector3): THREE.Vector3 {
    return route.curve.getPointAt(this.wrapU(route, u), out);
  }

  /** Tangente (direção de deslocamento) em u. */
  tangent(route: Route, u: number, out?: THREE.Vector3): THREE.Vector3 {
    return route.curve.getTangentAt(this.wrapU(route, u), out);
  }

  /** Normaliza u respeitando rota fechada (loop) ou aberta (vai-e-vem). */
  private wrapU(route: Route, u: number): number {
    if (route.loop) return ((u % 1) + 1) % 1;
    return THREE.MathUtils.clamp(u, 0, 1);
  }
}