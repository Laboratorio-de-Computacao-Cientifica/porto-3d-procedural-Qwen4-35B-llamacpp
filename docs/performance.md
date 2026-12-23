# Desempenho — Porto Industrial 3D

> Métricas **reais** medidas no ambiente de teste e técnicas de
> otimização (memorial.txt §21). Nenhum resultado é inventado (§36).

## 1. Ambiente de teste

| Item | Valor |
|---|---|
| Renderizador | Chromium headless **1.66** (Playwright) |
| Backend GL | **SwiftShader** (software rasterization, `--use-angle=swiftshader`) |
| Resolução | 1280 × 720 |
| GPU dedicada | **Não há** — renderização por software |

> **Limitação importante:** o ambiente disponível não possui GPU; todo
> o WebGL roda por software (SwiftShader). O FPS medido abaixo **não é
> representativo** de hardware real. As metas do §21.3 (30+ FPS em GPU
> integrada, 60+ em dedicada) **não puderam ser verificadas aqui** e
> devem ser medidas no hardware destino.

## 2. Métricas medidas (SwiftShader, 1280×720)

Valores lidos de `renderer.info` (reais, não estimados):

| Perfil | Draw calls | Triângulos | FPS (software) |
|---|---|---|---|
| Baixo | 862 | 114.503 | 2 |
| Médio | 1.005 | 194.473 | 3 |
| Alto | 1.018 | 194.486 | 4 |
| Ultra | 1.018 | 194.486 | 3 |

Recursos de GPU (perfil médio/alto):

| Recurso | Quantidade |
|---|---|
| Geometrias | 324 |
| Texturas | 40 |
| Programas (shaders compilados) | 46 |

Observações:

- O perfil **baixo** reduz triângulos (~40% a menos) principalmente com
  água de menor resolução, sombras desligadas e menos partículas.
- Draw calls e triângulos são dominados pela cena 3D; o pós-processamento
  (bloom no alto/ultra) adiciona poucas draw calls.
- FPS de 2–4 é esperável para rasterização por software de ~194K tris
  com sombras; **não** indica desempenho em GPU.

## 3. Técnicas de otimização aplicadas (§21.1)

- **InstancedMesh** para repetitivos: contêineres (4 meshes, um por tipo,
  cobrindo navio + pátio + staging + içados + reboques), dormentes dos
  trilhos, faixas centrais das vias e carenas de porão.
- **Compartilhamento de materiais e geometrias** via `MaterialFactory` /
  `GeometryFactory` (cache por chave).
- **Frustum culling** do three.js (habilitado; `frustumCulled = false`
  apenas em água/céu/partículas, que cobrem a tela toda).
- **Controle de resolução**: `devicePixelRatio` limitado pelo preset
  (0,75× a 2×) e por `rendering.maxPixelRatio`.
- **Limitação de luzes dinâmicas**: no máximo `maxDynamicLights`
  SpotLights de torres ativas por perfil (2 a 8); o resto é emissivo.
- **Sombras controladas**: um único `DirectionalLight` com sombras;
  spotlights das torres sem sombra; desligadas no perfil baixo.
- **Descarte correto**: `dispose()` de geometrias/materiais/texturas na
  regeneração do cenário (sem vazamento de GPU).
- **Sem alocações por frame** no hot path: scratch objects reutilizados
  (`Vector3`/`Color`/`Matrix4` de campo) em `ContainerField`, `Water`,
  `Application`.
- **Delta time limitado** (0,1 s) para evitar saltos pós-background.

## 4. Perfis gráficos (§21.2)

| Perfil | Pixel ratio | Sombras | Bloom | Segmentos da água | Partículas |
|---|---|---|---|---|---|
| Baixo | 0,75 | não | não | 48 | 0,4× |
| Médio | 1,0 | sim (2048) | não | 96 | 0,7× |
| Alto | 1,5 | sim (2048) | sim | 128 | 1× |
| Ultra | 2,0 | sim (4096) | sim | 160 | 1,4× |

O perfil **Ultra não é obrigatório** — a aplicação roda em qualquer um.

## 5. Oportunidades de otimização (não implementadas)

Medido ~1000 draw calls, que é alto para o alvo de GPU integrada. As
maiores fontes são **meshes individuais** de geometrias estáticas:

1. **Treliças do guindaste** (~150–200 barras): fundir as barras estáticas
   por material (`mergeGeometries`) reduziria para ~4 draw calls.
2. **Cerca perimetral e postes** (~150 meshes): instanciar/mesclar.
3. **Detalhes de cais/edificações** (~100 meshes): mesclar por material.

Um refactor de "merge estático por material" poderia reduzir os draw
calls para a faixa de 300–500. Ficou documentado como evolução futura
(§33), pois a PoC prioriza corretude visual e didática.

## 6. Como medir no hardware destino

```bash
npm run build
npm run preview
# abrir http://localhost:4173 e teclar "P" para o painel de desempenho
```

O painel (`PerformanceMonitor`) mostra FPS, tempo de frame, draw calls,
triângulos, geometrias, texturas, perfil e resolução — todos reais.
Registre o hardware (GPU, resolução) ao comparar com as metas do §21.3.

## 7. Estabilidade

- A simulação roda continuamente sem travamentos observados nos testes.
- Sem crescimento contínuo de memória nas capturas repetidas (os
  `InstancedMesh` são reutilizados; a regeneração descarta a geração
  anterior).
- Perda de contexto WebGL é tratada com mensagem e tentativa de
  recuperação (§30).