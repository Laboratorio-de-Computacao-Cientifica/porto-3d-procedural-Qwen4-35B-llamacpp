# Simulação Operacional — Porto Industrial 3D

> Gerenciador central, máquina de estados do guindaste, movimentação de
> carga e rotas de veículos (memorial.txt §6.3, §10.4, §17).

## 1. Controle temporal

`SimulationManager` mantém um **relógio virtual**:

- `realDelta`: delta real limitado a 0,1 s (evita saltos após aba em
  background);
- `simDelta = realDelta × speed`: delta usado pelas entidades;
- `simTime`: tempo virtual acumulado;
- estados `INITIALIZING → READY → RUNNING ⇄ PAUSED → STOPPED`.

Velocidades: **0,25x, 0,5x, 1x, 2x, 4x**. A mudança de escala afeta
todas as animações operacionais de forma consistente (guindaste, veículos,
ciclo dia/noite, água).

## 2. Máquina de estados do guindaste

O `CraneController` é **lógica pura** (testável em Node). As 12 fases
mapeiam o ciclo do §6.3:

```mermaid
stateDiagram-v2
    [*] --> Aguardando
    Aguardando --> PosicionandoPortal
    PosicionandoPortal --> PosicionandoTrolley
    PosicionandoTrolley --> Descendo
    Descendo --> Acoplar
    Acoplar --> Elevar
    Elevar --> Transportar
    Transportar --> DescendoCarga
    DescendoCarga --> Depositar
    Depositar --> Desacoplar
    Desacoplar --> Recolher
    Recolher --> Retornar
    Retornar --> Aguardando
    Aguardando --> [*]
```

Características:

- **Transições válidas** declaradas em `craneTransitions` — fora da
  tabela, a transição é ignorada (nunca quebra a simulação).
- **Easing** `easeInOutCubic` em cada fase (aceleração/desaceleração).
- **Independente de framerate**: avança por `dt` acumulado.
- Eixos: `gantry` (portal nos trilhos, X), `trolley` (carro na lança, Z)
  e `hoist` (comprimento dos cabos).
- Eventos: `picked`, `dropped`, `cycleComplete`, `phase`, `taskRejected`.

## 3. Ciclo logístico completo

O `PortCoordinator` orquestra o fluxo navio ↔ cais ↔ pátio:

```mermaid
flowchart LR
    SHIP["Navio (baías)"] -->|guindaste: descarga| STAGE["Staging (cais)"]
    STAGE -->|guindaste: embarque| SHIP
    STAGE -->|expedição (staging cheio)| YARD["Pátio"]
    TRUCK["Caminhões"] -->|circulação| STAGE
    TRUCK --> YARD
```

- **Descarga**: guindaste iça do navio → deposita no staging.
- **Embarque**: guindaste içe do staging → deposita no navio.
- **Staging cheio**: contêiner é "expedido" para o pátio
  (`placeInYard`), mantendo a simulação contínua.
- A prioridade alterna embarque/descarga para manter o fluxo equilibrado.

## 4. Ocupação de contêineres

`ContainerManager` mantém pilhas por slot (`local:linha:coluna:nível`)
e impede sobreposição indevida (§7.4). Cada contêiner tem `id`, `type`,
`color`, `location` (`ship|yard|truck|crane`), `position` e `status`.
`forEachPlacement` percorre todas as colocações ativas para o
`ContainerField` posicionar as instâncias.

## 5. Rotas e veículos

`RouteManager` converte waypoints em curvas **Catmull-Rom**
(`CatmullRomCurve3`). `VehicleController` faz a cinemática:

- progresso por **arco** (`getPointAt`/`getTangentAt` — uniforme em
  distância);
- orientação pela **tangente** (rumo = `atan2(tangent.x, tangent.z)`);
- rotação de rodas proporcional à distância (`dist / wheelRadius`);
- aceleração/desaceleração suave;
- **pontos de parada** com tempo de espera (`dwell`);
- **ocupação de trechos**: veículos de uma mesma rota encadeiam um
  "líder" e freiam quando a distância fica menor que `gapDistance`.

```mermaid
flowchart LR
    A["Portaria"] --> B["Via sul"]
    B --> C["Perimetrais"]
    C --> D["Staging (parada)"]
    D --> E["Pátio (parada)"]
    E --> A
```

Não há motor de física completo: é **simulação cinemática** baseada em
trajetórias, suficiente para a PoC (§10.4).

## 6. Eventos operacionais

O `EventBus` propaga eventos (`PortEvent`) que atualizam painéis,
contadores e o log de operações:

`CRANE_STARTED/PAUSED/RESUMED/RESET`, `CONTAINER_PICKED/DROPPED`,
`TRUCK_ARRIVED/DEPARTED`, `GATE_OPENED/CLOSED`, `LIGHTS_ENABLED/DISABLED`,
`WEATHER_CHANGED`, `TIME_CHANGED`, `QUALITY_CHANGED`, `LAYER_TOGGLED`,
`SCENARIO_REGENERATED`, `CAMERA_CHANGED`, `SELECTION_CHANGED`.

## 7. Indicadores (valores reais)

`PortCoordinator.getStats()` expõe contagens reais (navio/pátio/içado,
movimentados, ciclos concluídos, fase do guindaste, veículos em
operação). O `PerformanceMonitor` lê `renderer.info` (draw calls,
triângulos, geometrias, texturas). **Nenhum valor é fictício** (§17.4).

## 8. Portaria

A cancela abre quando um caminhão se aproxima (`distanceTo(barrier) <
16 m`), com abertura suavizada e semáforo verde/vermelho (§11.3).

## 9. Ciclo dia/noite

`DayNightController` (relógio) + `computeSkyState` (puro) convertem o
horário virtual em posição do sol, cores de céu, intensidades e
ativação das luminárias. Modos manual, ciclo automático com velocidade
ajustável e pausa (§12.6).