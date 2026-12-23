# Handoff — Porto Industrial 3D Procedural

> Documento de continuidade (memorial.txt §34). Estado real da
> implementação, pendências e próximos passos.

## 1. Resumo da implementação

Aplicação web (SPA) de modelagem, visualização e simulação de um porto
industrial 3D **gerado 100% por código** (Three.js + TypeScript + Vite).
Inclui navio porta-contêineres detalhado, guindaste STS com ciclo
completo de movimentação de carga, pátio logístico, veículos em
movimentação, iluminação dinâmica (dia/pôr do sol/noite), mar procedural
animado, interação por raycasting e interface de supervisório industrial.

## 2. Estado atual

**Funcional e validado.** Build de produção limpo, 51 testes unitários
e 10 testes e2e passando, cena renderiza sem erros críticos de console
(verificado em Chromium headless). Screenshots reais gerados via
Playwright em `public/screenshots/`.

| Verificação | Status |
|---|---|
| `npm run build` (tsc + vite) | ✅ limpo |
| `npm test` (51 unitários) | ✅ passando |
| `npm run test:e2e` (10 testes) | ✅ passando |
| Cena renderiza sem erros críticos | ✅ (headless) |
| Screenshots reais | ✅ gerados |

## 3. Funcionalidades concluídas

- **Navio** (§5): casco por loftagem de seções, superestrutura, convés
  detalhado, balanço sutil, amarras dinâmicas, radar rotativo, luzes.
- **Guindaste STS** (§6): estrutura treliçada, trolley, cabos, spreader,
  FSM de 12 fases, ciclo navio↔staging completo, rodas/luzes animadas.
- **Contêineres** (§7): 4 tipos instanciados, pátio com ocupação, staging.
- **Cais e infraestrutura** (§8): muro, defensas, cabeços, trilhos,
  sinalização, vias.
- **Mar** (§9): shader de ondas + Fresnel, boias, rebocador.
- **Veículos** (§10): caminhões, reach stacker, empilhadeira, rotas
  Catmull-Rom com paradas e seguimento de líder.
- **Edificações** (§11): armazém, administrativo, portaria com cancela.
- **Iluminação** (§12): ciclo dia/noite completo, torres, emissivos.
- **Efeitos** (§13): vento (bandeiras/água), fumaça, chuva, neblina, nuvens.
- **Câmeras** (§14): orbital, aérea, isométrica, cinematográfica, acompanhamento.
- **Interação** (§15): seleção, destaque, inspector com ações.
- **Interface** (§16): barra superior, painel de controle, camadas, ajuda.
- **Simulação** (§17): relógio virtual, velocidades, eventos, indicadores.
- **Didático** (§23/§24): rótulos 3D, trajetórias, wireframe.
- **Captura de screenshots** (§26): script determinístico + WebM do guindaste.

## 4. Funcionalidades pendentes / parciais

- **Otimização de draw calls** (~1000): fusão de geometrias estáticas
  (treliças do guindaste, cerca, detalhes) não implementada — ver
  `performance.md` §5.
- **Environment map dinâmico**: o IBL é estático (dia); à noite apenas a
  intensidade cai. Um PMREM por faixa de horário seria mais correto.
- **Validação em GPU real**: FPS medido apenas em SwiftShader (software).
  Metas de §21.3 não verificadas em hardware dedicado/integrado.
- **Modos de apresentação** (§23.5 "apresentação" em tela cheia com
  sequência cinematográfica) e **modo inspeção** (§23.4) parcialmente
  cobertos pelos controles de câmera/camadas, sem um "modo" dedicado.
- **Animação WebM do guindaste**: gerada best-effort pelo script de
  screenshots (depende de suporte a gravação do Playwright no ambiente).

## 5. Decisões arquiteturais

1. **Lógica pura separada da cena** → testável em Node (Vitest).
2. **Composer sempre ativo** (RenderPass → bloom → OutputPass) para cor/
   tone mapping consistentes entre materiais PBR e shaders customizados.
3. **Environment map procedural (IBL)** via PMREM para metais/vidros.
4. **InstancedMesh** para contêineres e repetitivos.
5. **Contêiner içado = instância do field** (não mesh filho do guindaste).
6. **Sem framework de UI** (DOM nativo) para leveza e didatismo.

## 6. Dependências

- **Runtime**: `three` ^0.188.
- **Dev**: `typescript` ~5.9, `vite` ^7, `vitest` ^3, `@playwright/test`
  ^1.66, `tsx`, `@types/three`, `@types/node`.
- Nenhuma dependência de runtime além do three.js (§28, §36.24).

## 7. Comandos importantes

```bash
npm install          # instala dependências
npm run dev          # servidor de desenvolvimento (porta 5173)
npm run build        # tsc --noEmit + vite build (gera dist/)
npm run preview      # serve o build (porta 4173)
npm test             # testes unitários (Vitest, Node)
npm run test:e2e     # testes e2e (Playwright, sobe preview)
npm run screenshots  # captura screenshots reais + WebM
npm run typecheck    # apenas tsc --noEmit
```

## 8. Configuração

Centralizada em `src/config/sceneConfig.ts` (seed, qualidade, simulação,
ambiente, navio, pátio, veículos, rendering) e `src/config/layout.ts`
(dimensões/posições do mundo em metros). A seed (`2026`) garante
reprodutibilidade; pode ser alterada na UI ("Regenerar cenário").

## 9. Limitações conhecidas

- Draw calls altos (~1000) — ver §4 e `performance.md`.
- FPS medido em software rendering (não representativo).
- Environment map estático (dia).
- Física ausente (cinemática por trajetórias, suficiente para a PoC).
- Texturas procedurais de resolução média (CanvasTexture 256–1024 px).

## 10. Resultados de testes

- **Unitários (51)**: SeededRandom (reprodutibilidade, distribuição),
  ContainerManager (ocupação, ciclos, limites), CraneController (FSM,
  transições, easing, limites), RouteManager/VehicleController (rotas,
  paradas, seguimento), DayNightCycle (sol, períodos, formatação).
- **E2E (10)**: carregamento, canvas, pausa/retomada/reinício,
  velocidade, câmeras, horário/clima, seleção, ciclo do guindaste,
  perfil gráfico, tela cheia, regeneração.

## 11. Resultados de desempenho

Ver `docs/performance.md`. Medido em SwiftShader 1280×720: ~1000 draw
calls, ~194K triângulos, 324 geometrias, 40 texturas, FPS 2–4 (software).

## 12. Próximas tarefas sugeridas

1. Fundir geometrias estáticas por material (reduce draw calls ~40%).
2. Medir FPS em GPU integrada/dedicada e registrar nas metas do §21.3.
3. Environment map por faixa de horário (IBL dinâmico).
4. Modos de apresentação/inspeção dedicados (§23.4/§23.5).
5. LOD (nível de detalhe) à distância para treliças e detalhes.
6. Exportação glTF do cenário (evolução futura §33).

## 13. Problemas encontrados e soluções

| Problema | Solução |
|---|---|
| Cena muito escura (dia e noite) | IBL (PMREM) + ganho de intensidade solar + composer sempre ativo + sky glow noturno |
| Metais/vidros pretos | Environment map procedural (`Environment.ts`) |
| Spotlights das torres sem efeito | Intensidade em candela (9000) + alvo próximo da base |
| Guindaste nunca iniciava o 1º ciclo | `scheduleNextTask()` chamado no fim do construtor do coordinator |
| `PCFSoftShadowMap` removido no three 0.188 | Trocado para `PCFShadowMap` |
| Draw calls medidos = 1 com composer | `renderer.info.autoReset = false` + reset manual por frame |
| Shaders customizados sem color space | OutputPass do composer converte de forma uniforme |
| Teste de velocidade frágil em software | Verificação determinística via `getStats().speed` |

## 14. Continuidade

Para retomar: ler `AGENTS.md`, este arquivo e `docs/architecture.md`.
A lógica pura em `src/simulation/` é o ponto de entrada para mudanças de
comportamento; a representação 3D fica em `src/entities/` e
`src/environment/`. Rodar `npm test` e `npm run build` após alterações.