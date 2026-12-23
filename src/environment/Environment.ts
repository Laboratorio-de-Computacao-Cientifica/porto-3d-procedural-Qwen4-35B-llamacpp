import * as THREE from "three";

/**
 * Environment map procedural via PMREM (memorial.txt §12.5
 * "Environment lighting procedural"). Sem ele, materiais metálicos
 * (metalness alto) e vidros renderizam quase pretos, porque não têm
 * o que refletir. Geramos um céu/ground gradient simples uma única vez
 * e modulamos `scene.environmentIntensity` conforme o horário.
 */

const envVertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const envFragmentShader = /* glsl */ `
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uGround;
varying vec3 vDir;
void main() {
  float h = vDir.y;
  vec3 col;
  if (h >= 0.0) {
    col = mix(uSkyHorizon, uSkyTop, pow(h, 0.5));
  } else {
    col = mix(uSkyHorizon, uGround, pow(-h, 0.5));
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

export interface ProceduralEnvironment {
  texture: THREE.Texture;
  dispose(): void;
}

/**
 * Constrói um environment map de gradiente (céu + solo) pré-filterado.
 * As cores são em espaço linear (o PMREM trabalha nesse espaço).
 */
export function buildProceduralEnvironment(
  renderer: THREE.WebGLRenderer,
  opts: {
    skyTop?: number;
    skyHorizon?: number;
    ground?: number;
  } = {}
): ProceduralEnvironment {
  const skyTop = new THREE.Color(opts.skyTop ?? 0x4a7dbb).convertSRGBToLinear();
  const skyHorizon = new THREE.Color(opts.skyHorizon ?? 0xbcd4e6).convertSRGBToLinear();
  const ground = new THREE.Color(opts.ground ?? 0x4a5348).convertSRGBToLinear();

  const envScene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uSkyTop: { value: skyTop },
      uSkyHorizon: { value: skyHorizon },
      uGround: { value: ground }
    },
    vertexShader: envVertexShader,
    fragmentShader: envFragmentShader,
    side: THREE.BackSide,
    depthWrite: false
  });
  const sphere = new THREE.Mesh(geo, mat);
  envScene.add(sphere);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const renderTarget = pmrem.fromScene(envScene, 0, 0.1, 200);
  pmrem.dispose();
  geo.dispose();
  mat.dispose();

  return {
    texture: renderTarget.texture,
    dispose() {
      renderTarget.dispose();
    }
  };
}