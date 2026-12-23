# Porto 3D Procedural e Interativo

> Prova de conceito (PoC) para avaliar modelagem procedural, renderização
> em tempo real, animação de máquinas industriais, simulação logística,
> iluminação dinâmica, interação 3D e arquitetura modular — um porto
> industrial tridimensional **gerado inteiramente por código**, executado
> diretamente no navegador.

![Visão panorâmica do porto](public/screenshots/01-visao-geral.png)

**Three.js · TypeScript · Vite · WebGL 2** · _sem engines comerciais,
sem plugins, sem modelos 3D externos_

---

## Caracterização do experimento

Este projeto constitui uma prova de conceito (*Proof of Concept — PoC*)
realizada em 23/12/2026 e destinada a avaliar a capacidade de um modelo
de linguagem de grande escala (*Large Language Model — LLM*) no
desenvolvimento de aplicações web tridimensionais por meio de técnicas
de **modelagem e programação procedural**.

O experimento utilizou o modelo *Qwen4 35B com motor de inferência
llama.cpp* como agente de apoio ao processo de desenvolvimento, incluindo
a geração, estruturação e implementação de código para construção de um
ambiente 3D interativo executado diretamente no navegador.

A aplicação consiste em uma simulação procedural de um ambiente portuário
industrial, contemplando a composição geométrica de elementos
tridimensionais, como navio porta-contêineres, guindastes, estruturas
operacionais e veículos de apoio. Também foram implementados mecanismos
de animação, movimentação de componentes, iluminação e interação com a
cena.

Do ponto de vista técnico, o estudo busca avaliar a aplicabilidade de
modelos de IA na geração de aplicações gráficas interativas,
especialmente quanto à capacidade de produzir estruturas geométricas por
código, implementar comportamentos dinâmicos e integrar diferentes
componentes de uma aplicação 3D para a web.

### Considerações

O experimento demonstra uma aplicação prática do desenvolvimento
assistido por IA na construção de ambientes tridimensionais procedurais
para a web. Além da avaliação funcional da simulação, a PoC permite
observar a relação entre capacidade de geração de código, complexidade
da implementação e custo de utilização do modelo.

Os resultados constituem uma referência inicial para estudos posteriores
envolvendo engenharia de software assistida por IA, geração procedural
de conteúdo 3D e desenvolvimento de aplicações gráficas interativas com
baixo custo de prototipagem.

## AGRADECIMENTOS ESPECIAIS

Centro de Supercomputação para Inovação Industrial do SENAI CIMATEC por
possibilitar a realização do experimento e fornecer infraestrutura de
computação de alto desempenho para treinamento e execução do modelo de
linguagem.

---

## Sumário técnico

**Contexto do experimento:** [Caracterização do experimento](#caracterização-do-experimento) · [Agradecimentos especiais](#agradecimentos-especiais)

| # | Seção | # | Seção |
|---:|---|---:|---|
| 1 | [Descrição](#1-descrição) | 14 | [Sistema de iluminação](#14-sistema-de-iluminação) |
| 2 | [Objetivos](#2-objetivos) | 15 | [Interações](#15-interações) |
| 3 | [Demonstração visual](#3-demonstração-visual) | 16 | [Modos de câmera](#16-modos-de-câmera) |
| 4 | [Funcionalidades](#4-funcionalidades) | 17 | [Galeria de screenshots](#17-galeria-de-screenshots) |
| 5 | [Tecnologias utilizadas](#5-tecnologias-utilizadas) | 18 | [Diagramas](#18-diagramas) |
| 6 | [Arquitetura](#6-arquitetura) | 19 | [Testes](#19-testes) |
| 7 | [Estrutura de diretórios](#7-estrutura-de-diretórios) | 20 | [Desempenho](#20-desempenho) |
| 8 | [Pré-requisitos](#8-pré-requisitos) | 21 | [Configuração](#21-configuração) |
| 9 | [Instalação](#9-instalação) | 22 | [Limitações](#22-limitações) |
| 10 | [Execução](#10-execução) | 23 | [Próximas evoluções](#23-próximas-evoluções) |
| 11 | [Controles](#11-controles) | 24 | [Licença](#24-licença) |
| 12 | [Modelagem procedural](#12-modelagem-procedural) | 25 | [Créditos e referências técnicas](#25-créditos-e-referências-técnicas) |
| 13 | [Sistema de animação](#13-sistema-de-animação) | | |

**Documentação técnica complementar:** [Arquitetura](docs/architecture.md) · [Modelagem procedural](docs/procedural-modeling.md) · [Simulação](docs/simulation.md) · [Desempenho](docs/performance.md) · [Handoff](docs/handoff.md)

---

## 1. Descrição

Uma aplicação web que representa um **terminal portuário de contêineres
em funcionamento**: navio porta-contêineres atracado, guindaste *ship-to-shore*
(STS) movimentando carga entre navio e cais, pátio logístico, caminhões e
equipamentos circulando, mar animado e ciclo completo de iluminação
diurna, pôr do sol e noturna.

Toda a geometria é **procedural** — construída por código a partir de
primitivas, curvas paramétricas e texturas geradas em `Canvas` — e
**reproduzível por seed**: a mesma seed gera sempre o mesmo cenário.

## 2. Objetivos

- Modelagem 3D procedural (sem assets externos).
- Renderização gráfica em tempo real no navegador (WebGL 2).
- Interação humana em ambientes tridimensionais.
- Animação de máquinas e equipamentos industriais.
- Simulação de processos logísticos (ciclo de contêineres).
- Iluminação e efeitos visuais (dia/noite, bloom, névoa, chuva).
- Movimentação de veículos por rotas.
- Gerenciamento de múltiplos objetos 3D com otimização.
- Desempenho adequado em navegadores (incl. GPU integrada).
- Arquitetura de software modular e didática.
- Documentação técnica completa.

## 3. Demonstração visual

![Guindaste movimentando carga](public/screenshots/03-guindaste.png)

O guindaste STS executa um ciclo completo de movimentação: posiciona o
trolley sobre o contêiner, desce o spreader, acopla, eleva, transporta,
deposita e recolhe — com cabos conectados e interpolação suave.

### Animação — ciclo do guindaste (WebM)

<video controls muted loop playsinline width="100%" poster="public/screenshots/03-guindaste.png">
  <source src="public/screenshots/guindaste-ciclo.webm" type="video/webm" />
</video>

> Vídeo gravado pela própria aplicação (`npm run screenshots`). Caso o
> player não seja exibido no seu visualizador, abra
> [`public/screenshots/guindaste-ciclo.webm`](public/screenshots/guindaste-ciclo.webm)
> diretamente (ou baixe o arquivo).

## 4. Funcionalidades

- **Navio procedural detalhado**: casco por loftagem de seções
  transversais (proa afilada, transsom, bootstrap), superestrutura de
  múltiplos pavimentos, convés com contêineres, guinchos, corrimões,
  radar rotativo, luzes de navegação e balanço sutil.
- **Guindaste STS**: estrutura treliçada, trolley, cabos de içamento,
  spreader telescópico e máquina de estados de 12 fases.
- **Pátio de contêineres**: 4 tipos (20 pés, 40 pés, high-cube,
  refrigerado), instanciados, com ocupação que impede sobreposição.
- **Veículos**: caminhões semi-reboque, reach stacker, empilhadeira e
  rebocador, circulando por rotas Catmull-Rom com paradas e seguimento.
- **Infraestrutura**: cais, armazém, prédio administrativo, portaria com
  cancela animada, vias, sinalização e torres de iluminação.
- **Mar procedural**: shader de ondas com Fresnel, brilho solar e espuma.
- **Clima**: vento, fumaça, chuva e neblina opcionais.
- **Ciclo dia/noite**: horário manual ou automático (00:00–23:59).
- **Interação**: seleção por raycasting, inspector com informações e ações.
- **Câmeras**: orbital, aérea, isométrica, cinematográfica e de acompanhamento.
- **Interface de supervisório**: painéis de controle, camadas, desempenho e ajuda.
- **Modo didático**: rótulos 3D, trajetórias e wireframe.

## 5. Tecnologias utilizadas

| Tecnologia | Finalidade |
|---|---|
| [Three.js](https://threejs.org) 0.188 | Renderização e modelagem 3D (WebGL 2) |
| [TypeScript](https://www.typescriptlang.org) 5.9 | Tipagem estática e modularidade |
| [Vite](https://vite.dev) 7 | Desenvolvimento e empacotamento |
| [Vitest](https://vitest.dev) 3 | Testes unitários (Node) |
| [Playwright](https://playwright.dev) 1.66 | Testes e2e e captura de screenshots |
| HTML5 / CSS3 | Estrutura e identidade visual |
| Mermaid | Diagramas de arquitetura |

> **React não foi utilizado** — não há justificativa arquitetural que o
> justifique; TypeScript puro com Three.js reduz dependências e facilita
> a compreensão didática.

## 6. Arquitetura

Separação em módulos independentes, com **lógica de simulação pura**
(testável em Node) isolada da **representação 3D**:

```mermaid
flowchart TD
    UI["Interface Web"] --> APP["Application Controller"]
    APP --> SIM["Simulation Manager"]
    APP --> SCENE["Scene Manager"]
    APP --> CAM["Camera Manager"]
    APP --> INT["Interaction Manager"]
    SCENE --> ENT["Entidades (navio, guindaste, pátio, veículos)"]
    SCENE --> ENV["Ambiente (água, céu, luz, clima)"]
    SIM --> CRANE["CraneController (FSM pura)"]
    SIM --> VEH["VehicleController (cinemática)"]
    SIM --> YARD["ContainerManager (ocupação)"]
    APP --> RENDER["Render Manager → WebGL"]
```

Detalhes completos em [`docs/architecture.md`](docs/architecture.md).

## 7. Estrutura de diretórios

```text
porto-3d-procedural/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── playwright.config.ts
├── public/
│   ├── favicon.svg
│   └── screenshots/          # capturas reais (README)
├── src/
│   ├── main.ts               # entry + API de depuração (__porto)
│   ├── app/Application.ts    # controlador + loop
│   ├── core/                 # EventBus, Scene/Render/Camera/Simulation/Interaction
│   ├── procedural/           # SeededRandom, Texture/Material/Geometry factories
│   ├── entities/             # ship, crane, container, vehicles, buildings, infrastructure
│   ├── environment/          # Water, Sky, Lighting, Weather, Smoke, Environment
│   ├── simulation/           # CraneController, ContainerManager, Route/Vehicle, Coordinator
│   ├── ui/                   # ControlPanel, Inspector, PerfMonitor, Help, TopBar, Layers
│   ├── config/               # sceneConfig.ts, layout.ts
│   ├── types/
│   └── styles/main.css
├── tests/
│   ├── unit/                 # Vitest (lógica pura)
│   └── e2e/                  # Playwright
├── scripts/
│   └── capture-screenshots.ts
└── docs/
    ├── architecture.md
    ├── procedural-modeling.md
    ├── simulation.md
    ├── performance.md
    └── handoff.md
```

## 8. Pré-requisitos

- **Node.js** ≥ 20.19 (recomendado 22 LTS) e npm.
- **Navegador** com WebGL 2: Chrome/Edge 113+, Firefox 115+, Safari 16+.
- (Opcional) Chromium do Playwright para testes e2e e screenshots:
  `npx playwright install chromium`.

## 9. Instalação

```bash
git clone <repositório>
cd porto-3d-procedural-Qwen4-35B-llamacpp
npm install
```

## 10. Execução

```bash
npm run dev          # desenvolvimento (http://localhost:5173)
npm run build        # build de produção (dist/)
npm run preview      # serve o build (http://localhost:4173)
npm test             # testes unitários
npm run test:e2e     # testes e2e (Playwright)
npm run screenshots  # captura screenshots reais
```

Acesso pela rede local (quando configurado):

```bash
npm run dev -- --host 0.0.0.0
```

### Serviço em segundo plano (`start.sh` / `stop.sh`)

Para rodar o simulador como serviço local (build de produção servido por
`vite preview`, em segundo plano, com PID e log):

```bash
./start.sh           # compila (npm run build) e inicia em http://0.0.0.0:4173
./stop.sh            # encerra o serviço
```

- `start.sh` grava o PID em `.simulator.pid` e o log em `logs/simulator.log`;
  é idempotente (se já estiver rodando, apenas informa o PID/URL).
- Variáveis opcionais: `HOST` (padrão `0.0.0.0`), `PORT` (padrão `4173`),
  `SKIP_BUILD=1` (reutiliza `dist/` sem recompilar).
- `stop.sh` envia SIGTERM e, se necessário, SIGKILL após ~5 s; confirma
  pelo `/proc/<pid>/cmdline` que o PID pertence ao servidor Vite antes
  de encerrar.
- Logs e PID são ignorados pelo Git (`.gitignore`).

```bash
# exemplo: outra porta, sem recompilar
PORT=8080 SKIP_BUILD=1 ./start.sh
./stop.sh
```

## 11. Controles

| Controle | Ação |
|---|---|
| Arrastar (botão esq.) | Rotacionar câmera |
| Scroll | Zoom |
| Arrastar (botão dir.) | Deslocar câmera (pan) |
| Clique simples | Selecionar objeto |
| Clique duplo | Centralizar no objeto |
| `Espaço` | Pausar / retomar |
| `F` | Centralizar seleção |
| `R` | Restaurar câmera |
| `H` | Exibir/ocultar ajuda |
| `P` | Painel de desempenho |
| `1` `2` `3` `4` `5` | Orbital / Aérea / Isométrica / Cinematográfica / Seguir |
| `Esc` | Cancelar seleção / sair do modo cinematográfico |

Atalhos de toque são suportados via OrbitControls (um dedo gira, dois
fazem zoom/pan).

## 12. Modelagem procedural

Todos os elementos são gerados por código: o **casco do navio** por
loftagem de ~26 seções transversais, o **guindaste** por treliças de
baras orientadas entre pontos, os **contêineres** por geometria fusionada
com dois grupos de material, e as **texturas** (concreto, asfalto,
sinalização, atlas de contêineres) desenhadas em `CanvasTexture`.

A reprodutibilidade vem de um PRNG **mulberry32** com seed: a mesma seed
produz a mesma distribuição de contêineres, cores, veículos e props.

Detalhes em [`docs/procedural-modeling.md`](docs/procedural-modeling.md).

## 13. Sistema de animação

- **Guindaste**: máquina de estados pura (12 fases) com easing
  `easeInOutCubic`, independente de framerate; cabos e spreader
  atualizados por frame; contêiner içado como instância dinâmica.
- **Veículos**: cinemática sobre curvas Catmull-Rom (progresso por arco,
  orientação por tangente, rodas proporcionais à distância, paradas com
  espera e seguimento de líder).
- **Navio**: balanço sutil (heave/roll/pitch) com amarras que acompanham.
- **Controle temporal**: relógio virtual com delta limitado e velocidades
  0,25x–4x afetam todas as animações de forma consistente.

Detalhes em [`docs/simulation.md`](docs/simulation.md).

## 14. Sistema de iluminação

- **Sol** direcional com sombras (PCF), **hemisférica** e **ambiente**.
- **Environment map procedural** (IBL via PMREM) para metais/vidros.
- **Ciclo dia/noite**: posição do sol, cores do céu, intensidades e
  exposição interpoladas por horário (00:00–23:59), com pôr do sol dourado.
- **Luminárias noturnas**: torres com SpotLights reais (limitadas por
  perfil) + materiais emissivos (janelas, faróis, beacons) — sem excesso
  de luzes dinâmicas.
- **Pós-processamento**: bloom moderado (UnrealBloomPass) + tone mapping
  ACES Filmic.

## 15. Interações

Raycasting para seleção. Ao clicar em um objeto: destaque (BoxHelper ou
tint para instâncias), nome, tipo, informações técnicas, estado
operacional e ações. Exemplos:

- **Guindaste**: centralizar, seguir, pausar/retomar, reiniciar.
- **Navio**: centralizar, alternar iluminação.
- **Contêiner**: identificação, tipo, localização, centralizar, seguir.
- **Caminhão/veículos**: velocidade, pausar/retomar, seguir.
- **Torres**: ligar/desligar iluminação, modo automático.

## 16. Modos de câmera

| Modo | Descrição |
|---|---|
| **Orbital** | OrbitControls livre com damping e limites |
| **Aérea** | Vista elevada da distribuição do porto |
| **Isométrica** | Câmera ortográfica (aspecto de maquete) |
| **Cinemática** | Sequência automática por curvas, interrompível |
| **Acompanhamento** | Segue um objeto selecionado (veículo, guindaste, contêiner) |

A aplicação abre com uma composição atraente (navio + guindaste + pátio
+ água), evitando iniciar dentro de objetos.

## 17. Galeria de screenshots

Capturas **reais** da aplicação (geradas por `npm run screenshots`,
seed 2026, perfil alto):

| | |
|---|---|
| ![Visão geral](public/screenshots/01-visao-geral.png) <br>**01 · Visão geral** | ![Navio](public/screenshots/02-navio.png) <br>**02 · Navio** |
| ![Guindaste](public/screenshots/03-guindaste.png) <br>**03 · Guindaste em operação** | ![Pátio](public/screenshots/04-patio.png) <br>**04 · Pátio de contêineres** |
| ![Veículos](public/screenshots/05-veiculos.png) <br>**05 · Veículos** | ![Noturno](public/screenshots/06-modo-noturno.png) <br>**06 · Modo noturno** |
| ![Interação](public/screenshots/07-interacao.png) <br>**07 · Interação** | ![Áerea](public/screenshots/08-vista-aerea.png) <br>**08 · Vista aérea** |
| ![Pôr do sol](public/screenshots/09-por-do-sol.png) <br>**09 · Pôr do sol** | ![Didático](public/screenshots/10-modo-didatico.png) <br>**10 · Modo didático** |

**Animação (WebM):** [`guindaste-ciclo.webm`](public/screenshots/guindaste-ciclo.webm)
— ciclo do guindaste em vídeo (ver também a [Demonstração visual](#3-demonstração-visual)).

## 18. Diagramas

```mermaid
flowchart LR
    P["Parâmetros (seed)"] --> G["Geração geométrica"]
    G --> M["Materiais PBR + IBL"]
    M --> O["Objetos 3D (layers)"]
    O --> S["Cena"]
    S --> R["RenderPass → Bloom → OutputPass"]
    R --> I["Imagem no navegador"]
```

Máquina de estados do guindaste, ciclo logístico e fluxo de eventos:
ver [`docs/simulation.md`](docs/simulation.md) e
[`docs/architecture.md`](docs/architecture.md).

## 19. Testes

```bash
npm test          # 51 testes unitários (Vitest, Node)
npm run test:e2e  # 10 testes e2e (Playwright + Chromium)
```

- **Unitários**: gerador pseudoaleatório, reprodutibilidade da seed,
  ocupação de contêineres, máquina de estados do guindaste, interpolação,
  rotas, controle de velocidade e ciclo dia/noite.
- **E2E**: carregamento, canvas, pausa/retomada/reinício, velocidade,
  seleção, mudança de câmera/iluminação/clima, perfil gráfico, tela
  cheia, regeneração e ausência de erros críticos.

## 20. Desempenho

Medido em Chromium headless (SwiftShader, software rendering) a
1280×720 — **não representativo de GPU**:

| Perfil | Draw calls | Triângulos |
|---|---|---|
| Baixo | 862 | 114.503 |
| Médio | 1.005 | 194.473 |
| Alto/Ultra | 1.018 | 194.486 |

Técnicas: InstancedMesh, compartilhamento de materiais/geometrias,
frustum culling, controle de pixel ratio, limitação de luzes dinâmicas,
sombras controladas e descarte correto de recursos. Metas e técnicas
completas em [`docs/performance.md`](docs/performance.md).

> As metas de FPS (30+ GPU integrada / 60+ dedicada) **não foram
> verificadas** neste ambiente (sem GPU); devem ser medidas no hardware
> destino. Nenhum resultado de desempenho é inventado.

## 21. Configuração

Centralizada em `src/config/sceneConfig.ts`:

```typescript
export const sceneConfig = {
  seed: 2026,
  quality: "medium",
  simulation: { autoStart: true, speed: 1, craneEnabled: true,
    vehiclesEnabled: true, tugboatEnabled: true },
  environment: { hour: 16.5, weather: "clear", windSpeed: 0.3,
    waterAnimation: true, fogEnabled: true },
  ship: { length: 160, beam: 25, containerLevels: 3 },
  yard: { containerCount: 120, maxStackHeight: 4 },
  vehicles: { trucks: 4, reachStackers: 1, forklifts: 1 },
  rendering: { shadows: true, bloom: false, maxPixelRatio: 1.5 }
};
```

As dimensões e posições do mundo (em metros) ficam em
`src/config/layout.ts`. A seed pode ser alterada na interface ("Regenerar
cenário").

## 22. Limitações

- **Draw calls (~1000)** altos para GPU integrada; a fusão de geometrias
  estáticas (treliças, cerca) reduziria ~40% — documentado como evolução.
- **FPS medido em software rendering** (sem GPU no ambiente de teste).
- **Environment map estático** (gerado para dia; à noite só a intensidade cai).
- **Sem motor de física** — cinemática por trajetórias (suficiente para a PoC).
- Modos de apresentação/inspeção parcialmente cobertos por controles de
  câmera/camadas.

## 23. Próximas evoluções

Documentadas (não obrigatórias): integração com ThingsBoard/MQTT/OPC UA,
digital twin, simulação de filas logísticas, múltiplos
berços/guindastes/navios, marés, sistema de física, WebGPU, WebXR,
exportação glTF e integração com sistemas de gestão portuária. A
arquitetura modular permite evoluir sem reescrita integral.

## 24. Licença

MIT License — Copyright 2026 William da Silva Vianna. Consulte
[`LICENSE`](LICENSE).

## 25. Créditos e referências técnicas

- [Three.js](https://threejs.org) — motor de renderização WebGL.
- [OrbitControls](https://threejs.org/examples/),
  [EffectComposer/UnrealBloomPass](https://threejs.org/examples/) —
  addons do three.js.
- Algoritmo PRNG **mulberry32** (determinístico).
- Modelagem de casco por loftagem de seções transversais (técnica naval
  estilizada).
- [Mermaid](https://mermaid.js.org) — diagramas.

> Todos os assets (geometrias, texturas, materiais) são gerados por
> código. Nenhuma imagem, modelo ou textura externa foi utilizada para
> simular resultados.