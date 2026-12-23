/**
 * Layout mundial do porto (memorial.txt §4.3 — eixo Y vertical,
 * 1 unidade ≈ 1 metro). Todas as entidades consomem estas constantes
 * para manter proporções e encaixes consistentes.
 *
 * Convenção: mar em z < 0, cais em z ∈ [0, 40], pátio em z > 48.
 */

export const layout = {
  /** Superfície da água. */
  waterY: 0,

  /** Plataforma de terra (cais + terminal). */
  land: {
    topY: 6,
    zFront: 0, // face do muro do cais (encontro com o mar)
    zBack: 205,
    xMin: -145,
    xMax: 145
  },

  /** Muro do cais (vertical, de baixo d'água até o topo). */
  quayWall: {
    yBottom: -4,
    yTop: 6,
    z: 0
  },

  /** Guindaste: trilhos e eixo do portal. */
  crane: {
    railZ: [8, 28] as const, // eixo Z dos dois trilhos
    originZ: 18, // centro do portal entre os trilhos
    boomY: 48.5, // altura do trolley (sob a lança)
    legTopY: 44, // topo das pernas estruturais
    gauge: 20, // distância entre trilhos
    gantryMin: -95,
    gantryMax: 95,
    trolleyMin: -60, // sobre o mar (lança estendida)
    trolleyMax: 16, // sobre o lado terra
    homeGantry: 0,
    homeTrolley: 0,
    homeHoist: 8,
    safetyHoist: 26 // spreader a ~22,5 m (altura de segurança)
  },

  /** Navio porta-contêineres atracado. */
  ship: {
    centerX: 0,
    centerZ: -24,
    length: 160,
    beam: 25,
    deckY: 8.2, // deck principal (boja ~8 m acima da linha d'água)
    hatchY: 8.2, // tampas de porão onde apoiam os contêineres
    bayPitch: 13.2, // distância entre baías (contêiner 40 pés + folga)
    columnPitch: 2.6, // fileiras transversais
    bowX: -80, // proa (olhando -X)
    sternX: 80 // popa
  },

  /** Pátio de contêineres. */
  yard: {
    topY: 6,
    rowZ: [56, 70, 84, 98, 112, 126], // 6 fileiras (eixo Z)
    colX0: -99,
    colPitch: 13.2,
    cols: 16,
    maxStack: 4
  },

  /** Área de staging (transferência guindaste ↔ caminhões). */
  staging: {
    z: 33,
    colX0: -42,
    colPitch: 12,
    cols: 8,
    levels: 2
  },

  /** Vias internas. */
  roads: {
    quayRoadZ: 44, // via paralela ao cais
    quayRoadWidth: 9,
    perimeterX: 112, // vias perimetrais leste/oeste
    southRoadZ: 168,
    gateZ: 178,
    gateX: 0,
    yardLaneZ: 63 // corredor entre as duas primeiras fileiras do pátio
  },

  /** Edificações. */
  buildings: {
    warehouse: { x: -55, z: 150, w: 45, d: 25, h: 12 },
    admin: { x: 58, z: 152, w: 30, d: 16, h: 10 },
    gateHouse: { x: 10, z: 176, w: 6, d: 5, h: 3.4 }
  },

  /** Torres de iluminação (bases no piso do terminal, fora das vias). */
  lightTowers: [
    { x: -122, z: 48 },
    { x: 122, z: 48 },
    { x: -122, z: 134 },
    { x: 122, z: 134 },
    { x: -60, z: 36 },
    { x: 60, z: 36 }
  ],

  /** Boias de sinalização (mar). */
  buoys: [
    { x: -140, z: -90, color: 0xc0392b },
    { x: 70, z: -130, color: 0x27ae60 },
    { x: 160, z: -70, color: 0xc0392b },
    { x: -60, z: -160, color: 0x27ae60 }
  ],

  /** Percurso do rebocador (área delimitada, sem cruzar o navio). */
  tugRoute: [
    [-230, -60],
    [-180, -140],
    [-100, -170],
    [-40, -140],
    [-90, -70],
    [-180, -40]
  ] as Array<[number, number]>,

  /** Rota principal dos caminhões (waypoints no piso do terminal). */
  truckRoute: [
    [0, 182],
    [70, 176],
    [104, 150],
    [112, 96],
    [112, 50],
    [60, 44],
    [0, 43],
    [-60, 44],
    [-112, 50],
    [-112, 96],
    [-104, 150],
    [-70, 176]
  ] as Array<[number, number]>
} as const;

/** Altura do contêiner conforme o tipo (metros). */
export function containerHeight(type: "20ft" | "40ft" | "high-cube" | "reefer"): number {
  return type === "high-cube" ? 2.89 : 2.59;
}