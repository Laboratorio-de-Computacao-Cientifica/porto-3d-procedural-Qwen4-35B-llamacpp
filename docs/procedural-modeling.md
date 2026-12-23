# Modelagem Procedural — Porto Industrial 3D

> Como cada elemento do cenário é construído por código (memorial.txt
> §3, §5–§11, §20). Nenhum modelo 3D externo é utilizado.

## 1. Princípio

Toda a geometria é gerada programaticamente a partir de primitivas
(`BoxGeometry`, `CylinderGeometry`, `ConeGeometry`, `SphereGeometry`,
`PlaneGeometry`, `TorusGeometry`, `LatheGeometry`, `ExtrudeGeometry`,
`TubeGeometry`) combinadas, além de `BufferGeometry` personalizada e
curvas paramétricas. A mesma *seed* reproduz o mesmo cenário (§3.2).

## 2. Gerador pseudoaleatório

`SeededRandom` implementa o algoritmo **mulberry32**: determinístico,
rápido e sem dependências. Fornece `next()`, `range()`, `int()`,
`pick()`, `chance()` e `gauss()` (Box-Muller). A seed controla:

- distribuição e cores dos contêineres;
- variações de materiais e marcas de desgaste;
- posições de veículos e objetos cenográficos;
- estrelas, nuvens e colinas do horizonte.

## 3. Fábricas

### `TextureFactory` — texturas via `CanvasTexture`
Desenhadas em `<canvas>` 2D e mantidas em cache (descartáveis):
concreto (manchas + juntas), asfalto (marcas de pneus), chapa metálica
rebitada, faixas de perigo, **atlas de faces do contêiner** (painel
ondulado + portas com barras), fachadas com janelas, telha corrugada,
sinalização de piso (zebra/seta/stop/velocidade), nome do navio,
marcações de calado, partículas suaves, nuvem e placas.

### `MaterialFactory` — materiais PBR reutilizáveis
Aço pintado/galvanizado/oxidado, concreto, asfalto, borracha, vidro,
madeira, plástico, superfícies emissivas e sinalização. Cada material é
criado uma vez e compartilhado (§20.1).

### `GeometryFactory` — biblioteca de geometrias
Geometrias unitárias em cache + helpers de construção:
- `bar(a, b, thickness, material)`: viga orientada entre dois pontos
  (base das treliças, corrimões, cabos);
- `truss(a, b, width, thickness, bays, material)`: treliça retangular
  com 4 cordes, diagonais em zig-zag e montantes;
- `ibeam(...)`: perfil "I" via `ExtrudeGeometry`;
- `wheel(...)`: pneu (torus) + aro + cubo mesclados;
- `railing(...)`, `stairs(...)`, `bollard()`, `trafficCone()`.

## 4. Navio (§5)

O casco **não** é um paralelepípedo: é gerado por **loftagem de seções
transversais** (`buildHullGeometry`):

1. ~26 estações ao longo do compasso (proa → popa);
2. cada estação define meia-boca (`halfBeamAt`), linha de fundo
   (`keelYAt`) e pontal/sheer (`deckYAt`);
3. a seção transversal tem 9 pontos (quilha, 4 por bombordo, 4 por
   boreste) com perfil de bilge;
4. estações consecutivas são unidas por *quads*; a proa afila até quase
   um ponto, a popa fecha com transsom;
5. as cores (bootstrap vermelho, faixa, naval) são **vertex colors**
   por altura.

Superestrutura de 3 pavimentos com faixa de janelas (material próprio,
emissivo à noite), ponte de comando, chaminé, mastro, radar rotativo,
antenas, botes salva-vidas, escadas, corrimões e luzes de navegação.
O convés traz carenas de porão (instanciadas), passadiços, guinchos,
cabeços de amarração, âncora e sinalização horizontal.

## 5. Guindaste STS (§6)

Estrutura treliçada construída com `bar()`/`truss()`:
- 4 pernas + vigas transversais/longitudinais + contraventamentos;
- lança horizontal (treliça) sobre o mar com tirantes da torre "A";
- contrapeso, casa de máquinas, plataforma e corrimãos;
- bogies com rodas que giram conforme o deslocamento;
- faixas amarelas/pretas e beacons emissivos piscantes.

Componentes móveis hierarquizados: **trolley** (move ao longo da lança),
**cabos** (4 vias, comprimento atualizado por frame), **spreader**
(telescópico com twistlocks). A pose vem da FSM pura (`CraneController`).

## 6. Contêineres (§7)

`buildContainerGeometry` gera cada tipo (20 pés, 40 pés, high-cube,
reefer) com corpo, colunas de canto, trilhos, portas com barras de
travamento e dobradiças. A geometria tem **dois grupos de material**:
o shell usa o atlas de faces (UVs por face) e as peças de aço usam
vertex color. A cor de cada contêiner vem de `instanceColor` no
`InstancedMesh` — **uma draw call por tipo** para todos os contêineres
da cena (navio + pátio + staging + içados + reboques).

## 7. Veículos (§10)

- **Caminhão**: cabine, para-brisa, retrovisores, chassi, rodas, tanque,
  carreta esquelética, faróis/lanternas emissivos e identificação
  fictícia (determinística por seed).
- **Reach stacker**: chassi pesado, pneus industriais, cabine elevada,
  braço telescópico com spreader (movimentação angular + extensão
  demonstrativas).
- **Empilhadeira**: mastro, garfos que sobem/descem, contrapeso, beacon.
- **Rebocador**: casco por extrusão de perfil em planta, cabine,
  chaminé, defensas, luzes e esteira de água.

## 8. Edificações e infraestrutura (§8, §11)

Armazém (telhado em duas águas, docas, ventiladores, tubulações),
prédio administrativo (fachada com janelas, estacionamento), portaria
(guarita, cancela animada, semáforo, cerca), cais (muro, defensas,
cabeços, trilhos, escadas à água, tubulações), vias (asfalto, faixas
tracejadas instanciadas, zebras, setas, placas) e torres de iluminação.

## 9. Elementos cenográficos (§11.4)

Cones, barreiras, paletes, tambores, caixas, transformadores, quadros
elétricos, hidrantes, postes com luminárias, cerca perimetral, câmeras,
bandeiras animadas pelo vento, árvores, colinas no horizonte e boias
marítimas com luz intermitente e balanço.

## 10. Reprodutibilidade

```typescript
// Mesma seed ⇒ mesmo cenário (contêineres, cores, veículos, props).
const rng = new SeededRandom(2026);
manager.populate(2026, 120); // determinístico
```

A regeneração (`regenerate(seed)`) descarta a geração anterior e
reconstrói tudo com a nova seed, preservando reprodutibilidade.