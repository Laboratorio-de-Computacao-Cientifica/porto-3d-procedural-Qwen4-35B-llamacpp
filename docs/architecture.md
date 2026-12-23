# Arquitetura — Porto Industrial 3D Procedural

> Documento técnico de arquitetura (memorial.txt §18). Descreve a
> organização modular, as responsabilidades de cada camada e as
> decisões de design estruturais.

## 1. Visão geral

A aplicação é uma SPA (single-page application) em **TypeScript puro +
Three.js**, empacotada com **Vite**. Não há framework de UI: os painéis
são construídos com DOM nativo, mantendo o projeto didático e leve.

O fluxo de dados é unidirecional e baseado em eventos:

```mermaid
flowchart TD
    UI["Interface Web (ui/)"] -->|ações do usuário| APP["Application Controller"]
    APP --> SIM["Simulation Manager"]
    APP --> SCENE["Scene Manager"]
    APP --> CAM["Camera Manager"]
    APP --> INT["Interaction Manager"]

    SCENE --> SHIP["Ship Generator"]
    SCENE --> CRANE["Crane Generator"]
    SCENE --> YARD["Container Field"]
    SCENE --> VEH["Vehicle Generators"]
    SCENE --> ENV["Environment"]
    SCENE --> INFRA["Infrastructure"]

    SIM --> CRANE
    SIM --> VEH
    SIM --> ENV

    INT --> SCENE
    INT --> UI

    APP --> RENDER["Render Manager"]
    RENDER --> GPU["WebGL Renderer"]
```

## 2. Princípio de separação: lógica pura × cena

A decisão arquitetural mais importante é separar **toda a lógica de
simulação** (que não conhece Three.js) da **representação 3D**:

| Camada | Pacote | Depende de Three.js? | Testável em NODE? |
|---|---|---|---|
| Lógica pura | `src/simulation/` | Não (exceto `RouteManager`/`VehicleController`, que usam apenas matemática de curvas) | Sim |
| Representação | `src/entities/`, `src/environment/` | Sim | Não (requer WebGL) |
| Fábricas | `src/procedural/` | Sim (materiais/geometrias) | Parcial |
| Núcleo | `src/core/` | Sim | Não |

Isso permite testar a máquina de estados do guindaste, a ocupação de
contêineres, as rotas e o ciclo dia/noite com **Vitest em Node**, sem
navegador (51 testes unitários).

> Exceção pragmática: `RouteManager` e `VehicleController` importam
> `three` apenas para `CatmullRomCurve3`/`Vector3` (matemática pura, sem
> WebGL). Esses módulos rodam em Node normalmente.

## 3. Responsabilidades dos módulos

### `src/app/Application.ts` — Controlador
Inicializa os módulos, constrói o cenário procedural, roda o loop de
animação (`requestAnimationFrame` via `setAnimationLoop`), trata erros
de WebGL e expõe a API de depuração `window.__porto`.

### `src/core/` — Núcleo
- **`EventBus.ts`**: barramento de eventos operacionais (`PortEvent`) com
  histórico curto para o log de operações.
- **`SceneManager.ts`**: organiza a cena em **camadas** (`Group`) que
  podem ser exibidas/ocultas e descartadas na regeneração.
- **`RenderManager.ts`**: renderer, sombras, pós-processamento
  (bloom), tone mapping, redimensionamento e monitoramento de
  desempenho. **Sempre renderiza via `EffectComposer`** (RenderPass →
  bloom opcional → OutputPass) para garantir color space/tone mapping
  consistentes, inclusive nos shaders customizados.
- **`CameraManager.ts`**: câmeras orbital, aérea, isométrica (ortográfica),
  cinematográfica (curvas Catmull-Rom) e de acompanhamento, com transições
  suavizadas.
- **`SimulationManager.ts`**: relógio virtual com delta time limitado,
  escala temporal (0,25x–4x), pausa e reinicialização.
- **`InteractionManager.ts`**: raycasting, seleção, destaque (BoxHelper ou
  tint para instâncias) e eventos de mouse/toque.

### `src/simulation/` — Lógica pura
- **`CraneController.ts`**: máquina de estados do ciclo do guindaste
  (12 fases), com transições válidas declaradas e interpolação suave.
- **`ContainerManager.ts`**: inventário e ocupação de contêineres
  (navio/pátio/staging), impedindo sobreposição.
- **`RouteManager.ts`**: rotas Catmull-Rom a partir de waypoints.
- **`VehicleController.ts`**: cinemática sobre rotas (progresso por arco,
  orientação por tangente, paradas, seguimento de líder).
- **`DayNightCycle.ts`**: conversão puro de horário → estado do céu/sol.
- **`PortCoordinator.ts`**: orquestra guindaste + contêineres + frota +
  portaria, emitindo eventos e mantendo contadores.

### `src/procedural/` — Fábricas
- **`SeededRandom.ts`**: PRNG mulberry32 determinístico por seed.
- **`TextureFactory.ts`**: texturas procedurais via `CanvasTexture`
  (concreto, asfalto, contêineres, sinalização, etc.), com cache e descarte.
- **`MaterialFactory.ts`**: materiais PBR reutilizáveis.
- **`GeometryFactory.ts`**: biblioteca de geometrias reutilizáveis e
  helpers (barra entre pontos, treliça, perfil "I", roda, corrimão, escada).

### `src/entities/` — Representação 3D
`ship/`, `crane/`, `container/`, `vehicles/`, `buildings/`,
`infrastructure/`. Cada entidade constrói sua geometria/malha a partir
das fábricas e expõe `update(dt, ...)` e metadados de seleção.

### `src/environment/` — Ambiente
`Water.ts` (shader de ondas + Fresnel), `Sky.ts` (domo de gradiente,
sol, estrelas, nuvens), `Lighting.ts` (sol/hemisférica/ambiente + registro
de luminárias noturnas), `Weather.ts` (chuva/neblina/vento),
`DayNightController.ts` (relógio), `Smoke.ts` (partículas),
`Environment.ts` (environment map PMREM procedural para IBL).

## 4. Hierarquia de objetos (guindaste)

```mermaid
flowchart TD
    G["Crane (group: eixo X = gantry)"] --> B["Base estrutural (pernas/portal)"]
    G --> L["Lança (treliça horizontal)"]
    G --> T["Trolley (group: eixo Z = trolley)"]
    T --> C["Cabos de içamento (4 vias)"]
    C --> S["Spreader"]
    S -.contêiner içado.-> CT["ContainerField (instância dinâmica)"]
    G --> I["Iluminação (beacons emissivos)"]
```

O contêiner içado **não** é um mesh filho do guindaste: ele é uma
instância do `ContainerField` reposicionada a cada frame na ponta do
spreader (representação única, selecionável e colorida coherentemente).

## 5. Pipeline de renderização

```mermaid
flowchart LR
    P["Parâmetros (seed/config)"] --> G["Geração geométrica"]
    G --> M["Materiais (PBR + IBL)"]
    M --> O["Objetos 3D (layers)"]
    O --> S["Cena"]
    S --> R["RenderPass → Bloom → OutputPass"]
    R --> I["Imagem no navegador"]
```

## 6. Decisões arquiteturais

1. **Sempre composer**: evita dupla conversão de cor entre materiais
   built-in e `ShaderMaterial` customizados (céu/água/fumaça). O
   `OutputPass` aplica tone mapping + sRGB de forma uniforme.
2. **Environment map procedural (IBL)**: sem ele, materiais metálicos
   (metalness alto) e vidros renderizam quase pretos. Gerado uma vez via
   `PMREMGenerator` a partir de um gradiente céu/solo; a intensidade é
   modulada dia/noite via `scene.environmentIntensity`.
3. **Instanciamento para repetitivos**: contêineres (4 `InstancedMesh`,
   um por tipo), dormentes, faixas de via e carenas usam instancing
   (§21.1).
4. **Lógica pura testável**: FSM, ocupação, rotas e ciclo solar sem
   dependência de WebGL.
5. **Camadas descartáveis**: a regeneração com nova seed descarta
   geometrias/materiais/texturas da geração anterior (`dispose()`),
   evitando vazamento de GPU.

## 7. Gerenciamento de recursos

- `TextureFactory`, `MaterialFactory` e `GeometryFactory` mantêm caches e
  expõem `dispose()`.
- `SceneManager.clearLayer()` faz descarte recursivo de geometrias e
  materiais dos mesh filhos.
- `ContainerField.dispose()` libera os `InstancedMesh` e geometrias.
- Na perda de contexto WebGL, a aplicação exibe mensagem e tenta
  recuperação (§30).

## 8. Limitações arquiteturais conhecidas

- O environment map é estático (gerado para dia); à noite apenas sua
  intensidade é reduzida. Um IBL que mudasse com o horário seria mais
  correto, ao custo de regenerar o PMREM.
- Draw calls (~1000) ainda são altos; as treliças do guindaste e os
  postes de cerca são meshes individuais. A fusão (merge) de geometrias
  estáticas reduziria isso — ver `docs/performance.md`.