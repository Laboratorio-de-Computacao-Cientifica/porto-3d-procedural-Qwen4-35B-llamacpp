# PROMPT MASTER — Porto Industrial 3D Procedural e Interativo

## 1. Contextualização do projeto

Desenvolva uma aplicação web completa de modelagem, visualização e simulação de um ambiente portuário industrial tridimensional, construído predominantemente de forma procedural por meio de código.

O projeto deverá funcionar como uma prova de conceito (PoC) para avaliar:

- Modelagem 3D procedural.
- Renderização gráfica em tempo real.
- Interação humana em ambientes tridimensionais.
- Animação de máquinas e equipamentos industriais.
- Simulação de processos logísticos.
- Iluminação e efeitos visuais.
- Movimentação de veículos.
- Gerenciamento de múltiplos objetos 3D.
- Desempenho gráfico em navegadores.
- Arquitetura de software modular.
- Documentação técnica e didática.
- Capacidade de geração de ambientes 3D por agentes de inteligência artificial.

A aplicação deverá ser executada diretamente em um navegador moderno, sem necessidade de instalação de engines comerciais, plugins ou softwares adicionais para visualização.

O resultado não deverá ser apenas uma representação geométrica simplificada. Deve apresentar uma composição visual coerente, detalhada, industrial e cenográfica, com identidade própria e aparência próxima de uma maquete digital industrial de alta qualidade.

---

## 2. Tecnologias recomendadas

Utilizar preferencialmente:

| Tecnologia | Finalidade |
|---|---|
| Three.js | Renderização e modelagem 3D |
| TypeScript | Implementação tipada e modular |
| Vite | Desenvolvimento e empacotamento |
| WebGL 2 | Aceleração gráfica |
| HTML5 | Estrutura da aplicação |
| CSS3 | Interface e identidade visual |
| OrbitControls | Navegação tridimensional |
| Raycaster | Seleção de objetos |
| InstancedMesh | Otimização de objetos repetitivos |
| EffectComposer | Pós-processamento gráfico |
| UnrealBloomPass | Brilhos e iluminação cenográfica |
| Playwright | Testes e captura de screenshots |
| Vitest | Testes unitários |
| Markdown | Documentação |
| Mermaid | Diagramas de arquitetura |

Utilizar React somente se houver justificativa arquitetural. A implementação inicial pode utilizar TypeScript puro com Three.js para reduzir dependências e facilitar a compreensão didática.

Evitar dependências desnecessárias.

---

## 3. Princípio fundamental: modelagem procedural

Todos os elementos principais deverão ser construídos programaticamente.

Não utilizar modelos 3D prontos baixados da Internet como dependência obrigatória.

Utilizar recursos como:

- BoxGeometry.
- CylinderGeometry.
- ConeGeometry.
- SphereGeometry.
- PlaneGeometry.
- TorusGeometry.
- TubeGeometry.
- ExtrudeGeometry.
- Shape.
- BufferGeometry personalizada.
- LatheGeometry, quando apropriado.
- Curvas paramétricas.
- Extrusão de perfis estruturais.
- Materiais procedurais.
- Texturas geradas por Canvas.
- Shaders personalizados quando necessário.
- Instanciamento de geometrias repetitivas.

As geometrias básicas deverão ser combinadas para produzir objetos visualmente reconhecíveis.

Por exemplo, um guindaste não deverá ser representado apenas por uma caixa e uma haste. Ele deverá possuir estrutura metálica, contrapesos, cabos, cabine, rodas, passarelas, motores, iluminação e mecanismos móveis.

### 3.1. Parametrização

Cada objeto deverá possuir parâmetros configuráveis.

Exemplo:

```typescript
interface ShipConfig {
  length: number;
  beam: number;
  hullHeight: number;
  containerRows: number;
  containerColumns: number;
  containerLevels: number;
  hullColor: number;
  deckColor: number;
  seed: number;
}
```

Os parâmetros deverão permitir gerar variações do mesmo objeto sem reescrever sua implementação.

### 3.2. Reprodutibilidade

Implementar um gerador pseudoaleatório baseado em seed.

A mesma seed deverá produzir a mesma distribuição de:

- Contêineres.
- Cores.
- Marcas de desgaste.
- Veículos.
- Pequenos objetos cenográficos.
- Variações de materiais.
- Elementos decorativos.

Disponibilizar uma opção para regenerar o cenário com uma nova seed.

---

# 4. Conceito visual do ambiente

Criar um porto industrial fictício, inspirado em terminais marítimos de movimentação de cargas conteinerizadas.

O ambiente deverá apresentar:

- Escala industrial.
- Profundidade visual.
- Perspectiva cinematográfica.
- Materiais fisicamente coerentes.
- Organização espacial funcional.
- Sinalização industrial.
- Movimentação contínua.
- Elementos de segurança operacional.
- Atmosfera marítima.
- Iluminação dinâmica.
- Cenários diurnos e noturnos.

A cena deverá transmitir a sensação de um porto em funcionamento.

## 4.1. Referência de composição

A composição deverá contemplar:

1. Mar com superfície animada.
2. Navio cargueiro atracado.
3. Cais industrial.
4. Guindaste portuário principal.
5. Área de armazenamento de contêineres.
6. Caminhões e veículos em circulação.
7. Edificações industriais.
8. Torres de iluminação.
9. Vias internas.
10. Equipamentos auxiliares.
11. Horizonte e elementos de fundo.

## 4.2. Planta conceitual

```mermaid
flowchart TB
    subgraph MAR["Área marítima"]
        M["Mar procedural"]
        N["Navio cargueiro atracado"]
        B["Boias e sinalização"]
    end

    subgraph CAIS["Área de atracação"]
        G["Guindaste portuário"]
        C["Cais industrial"]
        A["Amarras e defensas"]
    end

    subgraph TERMINAL["Terminal logístico"]
        P["Pátio de contêineres"]
        V["Caminhões e veículos"]
        R["Vias internas"]
        W["Armazéns"]
        T["Torres de iluminação"]
        E["Portaria e acesso"]
    end

    M --- N
    N --- A
    A --- C
    C --- G
    G --- P
    P --- V
    V --- R
    R --- W
    R --- E
    T --- P
```

## 4.3. Distribuição espacial

Adotar o eixo Y como vertical.

Utilizar metros como unidade de referência, considerando uma unidade Three.js equivalente a aproximadamente um metro.

Dimensões iniciais sugeridas:

| Elemento | Dimensão aproximada |
|---|---|
| Área terrestre | 250 × 180 m |
| Navio | 160 × 25 m |
| Altura visível do casco | 8 m |
| Cais | 220 × 35 m |
| Guindaste | 55 a 65 m de altura |
| Contêiner de 20 pés | 6,06 × 2,44 × 2,59 m |
| Contêiner de 40 pés | 12,19 × 2,44 × 2,59 m |
| Caminhão | 16 × 2,5 × 4 m |
| Torre de iluminação | 25 a 35 m |
| Armazém | 45 × 25 × 12 m |

As dimensões poderão ser ajustadas para melhorar a composição visual.

Manter proporções consistentes entre os objetos.

---

# 5. Modelagem procedural do navio

O navio deverá ser o principal elemento visual do ambiente.

Criar um navio porta-contêineres detalhado, atracado lateralmente ao cais.

## 5.1. Casco

O casco deverá apresentar:

- Proa afilada.
- Popa geometricamente diferenciada.
- Laterais com curvatura.
- Transição entre proa e corpo principal.
- Linha d'água.
- Faixa inferior de cor vermelha ou vinho.
- Parte superior azul-marinho, preta ou cinza-escura.
- Convés metálico.
- Bordas de proteção.
- Detalhes de soldagem estilizados.
- Marcas de desgaste discretas.
- Identificação visual fictícia.
- Marcações de calado estilizadas.
- Numeração decorativa.

Não utilizar apenas um paralelepípedo como casco.

Construir o casco por meio de seções transversais e geração de malha personalizada ou extrusão de perfis adequados.

## 5.2. Superestrutura

Construir a ponte de comando na região de popa, incluindo:

- Cabine de comando.
- Janelas panorâmicas.
- Múltiplos pavimentos.
- Guarda-corpos.
- Escadas externas.
- Passarelas.
- Portas.
- Escotilhas.
- Chaminé.
- Antenas.
- Radar.
- Mastro.
- Luzes de navegação.
- Botes salva-vidas estilizados.
- Iluminação interna aparente.

As janelas deverão possuir material diferenciado e emissão luminosa no modo noturno.

## 5.3. Convés

Adicionar:

- Contêineres empilhados.
- Corredores de circulação.
- Guarda-corpos.
- Tampas de porões.
- Cabos.
- Guinchos.
- Cabeços de amarração.
- Pequenos equipamentos industriais.
- Sinalização horizontal.
- Luzes de segurança.

## 5.4. Animações do navio

O navio deverá permanecer atracado, apresentando apenas movimentos sutis:

- Oscilação vertical de baixa amplitude.
- Pequena inclinação.
- Movimento suave de antenas ou equipamentos selecionados.
- Rotação lenta do radar.
- Piscamento das luzes de navegação.

As oscilações deverão ser discretas e não poderão comprometer visualmente a atracação.

As amarras deverão acompanhar o movimento do navio, preferencialmente por meio de curvas.

---

# 6. Guindaste portuário principal

Desenvolver um guindaste portuário do tipo ship-to-shore (STS), destinado à movimentação de contêineres entre o navio e o cais.

O guindaste deverá ser um dos elementos de maior detalhamento do projeto.

## 6.1. Estrutura metálica

Modelar proceduralmente:

- Quatro pernas estruturais.
- Vigas longitudinais.
- Vigas transversais.
- Contraventamentos diagonais.
- Estrutura treliçada.
- Plataforma superior.
- Lança horizontal.
- Contrapeso.
- Cabine de operação.
- Casa de máquinas.
- Escadas metálicas.
- Passarelas.
- Guarda-corpos.
- Trilhos.
- Rodas de deslocamento.
- Motores e conjuntos mecânicos simplificados.
- Sinalização de segurança.
- Faixas amarelas e pretas.
- Luzes de advertência.

Utilizar perfis metálicos com seções retangulares, cilíndricas ou em I simplificado.

As treliças deverão ser construídas com barras individuais ou instanciadas.

## 6.2. Sistema móvel

O guindaste deverá possuir componentes independentes organizados hierarquicamente.

```mermaid
flowchart TD
    G["Guindaste"]
    G --> B["Base estrutural"]
    G --> L["Lança"]
    G --> T["Trolley"]
    G --> C["Cabos"]
    G --> S["Spreader"]
    G --> I["Iluminação"]
    T --> C
    C --> S
    S --> CT["Contêiner movimentado"]
```

Componentes móveis:

- Trolley.
- Cabos de içamento.
- Spreader.
- Contêiner suspenso.
- Rodas.
- Luzes de advertência.
- Lança articulada opcional.

## 6.3. Ciclo de movimentação de carga

Implementar uma máquina de estados para representar um ciclo operacional.

Etapas:

1. Aguardar comando.
2. Posicionar trolley sobre o contêiner.
3. Descer o spreader.
4. Acoplar o contêiner.
5. Elevar o contêiner.
6. Garantir altura livre de obstáculos.
7. Deslocar trolley até o destino.
8. Descer a carga.
9. Depositar o contêiner.
10. Desacoplar o spreader.
11. Recolher o mecanismo.
12. Retornar à posição inicial.
13. Iniciar novo ciclo, se habilitado.

```mermaid
stateDiagram-v2
    [*] --> Aguardando
    Aguardando --> Posicionar
    Posicionar --> Descer
    Descer --> Acoplar
    Acoplar --> Elevar
    Elevar --> Transportar
    Transportar --> Depositar
    Depositar --> Desacoplar
    Desacoplar --> Recolher
    Recolher --> Aguardando
    Aguardando --> [*]
```

## 6.4. Requisitos da animação

- Utilizar interpolação suave.
- Evitar movimentos instantâneos.
- Utilizar aceleração e desaceleração.
- Manter os cabos conectados ao trolley e ao spreader.
- Atualizar o comprimento dos cabos durante o içamento.
- Garantir que o contêiner acompanhe o spreader.
- Evitar atravessamento de estruturas.
- Evitar colisão visual com outros contêineres.
- Implementar uma oscilação pendular discreta, opcional.
- Permitir alteração da velocidade da simulação.
- Permitir pausa e retomada.

A movimentação deverá utilizar tempo decorrido e não depender da taxa de quadros.

---

# 7. Contêineres e pátio logístico

Criar um gerador procedural de contêineres marítimos.

## 7.1. Geometria

Cada contêiner deverá possuir:

- Corpo metálico.
- Nervuras laterais.
- Reforços de canto.
- Moldura superior.
- Moldura inferior.
- Portas traseiras.
- Dobradiças estilizadas.
- Barras de travamento.
- Identificação alfanumérica fictícia.
- Pequenas etiquetas.
- Marcas de desgaste opcionais.

## 7.2. Tipos

Gerar pelo menos:

- Contêiner de 20 pés.
- Contêiner de 40 pés.
- Contêiner High Cube.
- Contêiner refrigerado estilizado.
- Contêiner vazio ou aberto como elemento opcional.

## 7.3. Paleta de cores

Utilizar uma distribuição equilibrada de:

- Azul industrial.
- Vermelho oxidado.
- Verde.
- Laranja.
- Amarelo.
- Cinza.
- Branco.
- Azul-petróleo.
- Marrom metálico.

Evitar cores excessivamente saturadas.

## 7.4. Organização do pátio

Organizar os contêineres em:

- Fileiras.
- Colunas.
- Blocos.
- Pilhas.
- Corredores.
- Áreas de circulação.
- Áreas de carregamento.
- Áreas de descarga.

As pilhas deverão variar entre um e quatro níveis.

Implementar um sistema de ocupação de posições para impedir sobreposição indevida.

Cada contêiner deverá possuir:

```typescript
interface ContainerData {
  id: string;
  type: "20ft" | "40ft" | "high-cube" | "reefer";
  color: number;
  location: "ship" | "yard" | "truck" | "crane";
  position: {
    x: number;
    y: number;
    z: number;
  };
  status: "stored" | "moving" | "loading" | "unloading";
}
```

Utilizar instanciamento para elementos repetitivos sempre que possível.

---

# 8. Cais e infraestrutura portuária

Construir um cais industrial detalhado.

## 8.1. Elementos estruturais

- Plataforma de concreto.
- Bordas de proteção.
- Juntas de dilatação.
- Trilhos metálicos.
- Defensas de borracha.
- Cabeços de amarração.
- Escadas de acesso à água.
- Guarda-corpos.
- Tubulações.
- Canaletas.
- Caixas de inspeção.
- Faixas de segurança.
- Placas industriais.
- Áreas de acesso restrito.
- Pintura zebrada.

## 8.2. Materiais

O concreto deverá apresentar:

- Variações sutis de tonalidade.
- Textura granular.
- Manchas discretas.
- Desgaste superficial.
- Juntas visíveis.
- Marcas de pneus em áreas de circulação.

Gerar essas características proceduralmente por meio de CanvasTexture, mapas de ruído ou shaders.

Evitar superfícies completamente uniformes.

## 8.3. Sinalização

Adicionar:

- Faixas amarelas.
- Faixas brancas.
- Setas direcionais.
- Numeração de posições.
- Identificação de berços.
- Áreas de parada.
- Faixas de pedestres.
- Áreas de exclusão operacional.
- Placas de velocidade.
- Placas de identificação do terminal.

As sinalizações deverão estar posicionadas corretamente sobre o piso ou em suportes físicos.

---

# 9. Ambiente marítimo

A água deverá ser um componente visual importante.

## 9.1. Superfície do mar

Implementar água procedural com:

- Ondulação suave.
- Variação de cor.
- Reflexos aproximados.
- Efeito Fresnel.
- Brilho especular.
- Animação contínua.
- Variação de intensidade conforme iluminação.
- Reflexo estilizado de luzes portuárias.
- Espuma discreta junto ao casco.
- Transição visual entre água e cais.

Utilizar shaders ou recursos equivalentes do Three.js.

Evitar uma superfície plana de cor azul uniforme.

## 9.2. Boias marítimas

Adicionar boias com:

- Corpo cilíndrico ou cônico.
- Estrutura superior.
- Luz intermitente.
- Movimento vertical.
- Inclinação suave.
- Cores de sinalização.

## 9.3. Embarcação auxiliar

Como elemento adicional, implementar um rebocador procedural.

O rebocador deverá possuir:

- Casco.
- Cabine.
- Janelas.
- Chaminé.
- Antena.
- Defensas.
- Luzes de navegação.
- Pequena esteira de água.

O rebocador poderá realizar um percurso lento em área delimitada, sem atravessar o navio principal.

---

# 10. Veículos e movimentação terrestre

Implementar veículos industriais construídos proceduralmente.

## 10.1. Caminhão de transporte

Modelar:

- Cabine.
- Para-brisa.
- Janelas laterais.
- Retrovisores.
- Chassi.
- Rodas.
- Pneus.
- Para-choque.
- Faróis.
- Lanternas traseiras.
- Tanque de combustível.
- Carreta.
- Suporte para contêiner.
- Contêiner transportado.
- Identificação visual fictícia.

## 10.2. Empilhadeira

Criar uma empilhadeira industrial com:

- Chassi.
- Rodas.
- Cabine.
- Estrutura de proteção.
- Mastro.
- Garfos móveis.
- Cilindros hidráulicos estilizados.
- Contrapeso.
- Luz de advertência.

Os garfos deverão subir e descer durante uma operação demonstrativa.

## 10.3. Reach stacker

Criar, preferencialmente, um veículo específico para movimentação de contêineres.

Elementos:

- Chassi pesado.
- Pneus industriais.
- Cabine.
- Braço telescópico.
- Articulação.
- Cilindros hidráulicos.
- Spreader.
- Luzes.
- Contrapeso.

O braço deverá possuir movimentação angular e extensão visual.

## 10.4. Sistema de rotas

Os veículos deverão circular por rotas predefinidas.

Utilizar:

- Waypoints.
- Curvas Catmull-Rom.
- Interpolação.
- Orientação conforme tangente da trajetória.
- Rotação das rodas.
- Controle de velocidade.
- Pontos de parada.
- Espera em áreas de carga.
- Controle simples de ocupação de trechos.

Exemplo de percurso:

```mermaid
flowchart LR
    A["Portaria"] --> B["Via principal"]
    B --> C["Pátio"]
    C --> D["Área de carregamento"]
    D --> E["Espera"]
    E --> F["Saída"]
    F --> A
```

Não permitir que os veículos atravessem:

- Edificações.
- Contêineres.
- Pilares.
- Outros veículos.
- Áreas marítimas.
- Estruturas do guindaste.

Não é necessário implementar um motor de física completo na primeira versão.

Uma simulação cinemática baseada em trajetórias será suficiente.

---

# 11. Edificações e elementos cenográficos

## 11.1. Armazém industrial

Construir um armazém com:

- Estrutura metálica.
- Telhado inclinado.
- Telhas corrugadas.
- Portões industriais.
- Janelas.
- Calhas.
- Docas.
- Iluminação externa.
- Placas de identificação.
- Ventiladores de cobertura.
- Tubulações externas.

## 11.2. Prédio administrativo

Adicionar uma edificação secundária com:

- Dois ou três pavimentos.
- Janelas.
- Entrada principal.
- Escadas.
- Estacionamento.
- Iluminação interna.
- Área externa.

## 11.3. Portaria

Criar:

- Guarita.
- Cancela animada.
- Via de entrada.
- Via de saída.
- Semáforo.
- Placa de identificação.
- Iluminação.
- Cerca perimetral.

A cancela deverá abrir e fechar conforme a passagem de um caminhão.

## 11.4. Elementos complementares

Adicionar, conforme disponibilidade de desempenho:

- Postes.
- Transformadores estilizados.
- Quadros elétricos.
- Hidrantes.
- Extintores externos.
- Cones.
- Barreiras.
- Caixas metálicas.
- Paletes.
- Tambores.
- Cabos.
- Tubulações.
- Antenas.
- Câmeras industriais.
- Placas.
- Bancos.
- Cercas.
- Bandeiras animadas.
- Árvores distantes.
- Morros ou silhuetas no horizonte.

Esses elementos deverão contribuir para a composição visual sem comprometer a legibilidade do cenário.

---

# 12. Iluminação e atmosfera

Implementar um sistema de iluminação com diferentes condições ambientais.

## 12.1. Modo diurno

Características:

- Luz solar direcional.
- Sombras suaves.
- Céu azul.
- Reflexos metálicos.
- Água com tonalidade natural.
- Iluminação ambiente equilibrada.
- Boa visibilidade dos detalhes.

## 12.2. Modo pôr do sol

Características:

- Luz solar quente.
- Sombras alongadas.
- Céu alaranjado.
- Reflexos dourados na água.
- Contraste cinematográfico.
- Iluminação gradual das torres.

## 12.3. Modo noturno

Características:

- Céu escuro.
- Torres de iluminação industrial.
- Luzes de advertência.
- Janelas iluminadas.
- Faróis de veículos.
- Lanternas traseiras.
- Luzes de navegação.
- Reflexos estilizados na água.
- Iluminação de áreas operacionais.
- Sinalização luminosa.

## 12.4. Torres de iluminação

Modelar:

- Base de concreto.
- Torre metálica.
- Estrutura treliçada ou tubular.
- Plataforma superior.
- Conjunto de refletores.
- Escada de manutenção.
- Luz de advertência.

Utilizar materiais emissivos para representar luminárias.

Não criar uma luz dinâmica individual para cada pequeno objeto luminoso.

Combinar luzes reais, materiais emissivos e efeitos visuais para preservar o desempenho.

## 12.5. Sistema de iluminação

Utilizar, quando apropriado:

- DirectionalLight.
- HemisphereLight.
- AmbientLight.
- SpotLight.
- PointLight.
- Shadow maps.
- Tone mapping.
- Exposure.
- Color management.
- Fog.
- Materiais PBR.
- Environment lighting procedural.
- Bloom moderado.

Evitar excesso de brilho e iluminação artificial exagerada.

## 12.6. Controle de horário

Implementar um controle de horário de 00:00 a 23:59.

A alteração deverá modificar:

- Posição do sol.
- Intensidade solar.
- Cor da luz.
- Cor do céu.
- Intensidade ambiente.
- Ativação das luminárias.
- Exposição.
- Aparência da água.

Permitir:

- Horário manual.
- Ciclo automático.
- Pausa do ciclo.
- Velocidade do ciclo.

---

# 13. Efeitos atmosféricos e ambientais

Implementar efeitos opcionais que possam ser ativados individualmente.

## 13.1. Vento

Aplicar movimento em:

- Bandeiras.
- Água.
- Pequenos elementos suspensos.
- Cabos selecionados.

## 13.2. Fumaça

Adicionar partículas discretas à chaminé do navio ou rebocador.

Características:

- Movimento ascendente.
- Dispersão.
- Transparência.
- Direção influenciada pelo vento.
- Baixo custo computacional.

## 13.3. Chuva

Modo opcional com:

- Partículas de chuva.
- Alteração de iluminação.
- Redução de visibilidade.
- Superfícies mais escuras.
- Aparência de piso molhado.
- Aumento do brilho especular.
- Ondulações adicionais na água.

## 13.4. Neblina

Implementar neblina configurável para criar profundidade atmosférica.

A intensidade deverá ser controlada pela interface.

## 13.5. Nuvens

Utilizar uma solução procedural ou estilizada de baixo custo.

As nuvens deverão apresentar movimento lento.

Não utilizar simulações volumétricas pesadas como requisito obrigatório.

---

# 14. Sistema de câmeras

Implementar diferentes modos de visualização.

## 14.1. Câmera orbital

Permitir:

- Rotação em torno do cenário.
- Zoom.
- Pan.
- Limites de distância.
- Limites de inclinação.
- Movimento amortecido.
- Centralização em objetos.

Utilizar OrbitControls.

## 14.2. Vista aérea

Criar uma câmera elevada que permita observar:

- Distribuição do porto.
- Navio.
- Pátio.
- Guindaste.
- Vias.
- Edificações.

## 14.3. Vista isométrica

Disponibilizar uma câmera ortográfica para visualização semelhante a uma maquete industrial.

## 14.4. Câmera cinematográfica

Criar uma sequência automática de apresentação.

Sugestão:

1. Iniciar com visão aérea do porto.
2. Aproximar-se do navio.
3. Contornar parcialmente a proa.
4. Mostrar a estrutura do guindaste.
5. Acompanhar o içamento de um contêiner.
6. Mostrar a movimentação de um caminhão.
7. Finalizar com visão panorâmica.

Utilizar curvas de câmera e interpolação suave.

A sequência deverá poder ser interrompida a qualquer momento.

## 14.5. Câmera de acompanhamento

Permitir selecionar um objeto e acompanhar sua movimentação.

Objetos elegíveis:

- Caminhão.
- Rebocador.
- Guindaste.
- Contêiner movimentado.
- Reach stacker.

## 14.6. Vista inicial

A aplicação deverá abrir com uma composição visual atraente, mostrando simultaneamente:

- Navio atracado.
- Guindaste.
- Parte do pátio.
- Caminhões.
- Água.
- Infraestrutura industrial.

Evitar iniciar com a câmera dentro de objetos ou excessivamente distante.

---

# 15. Interação com os objetos

Utilizar Raycaster para seleção de objetos tridimensionais.

## 15.1. Seleção

Ao clicar em um objeto:

- Destacar visualmente o elemento.
- Exibir seu nome.
- Exibir seu tipo.
- Exibir informações técnicas.
- Exibir estado operacional.
- Exibir ações disponíveis.
- Permitir centralizar a câmera.
- Permitir acompanhar o objeto, quando aplicável.

## 15.2. Exemplo de painel de informações

```text
GUINDASTE PORTUÁRIO STS-01

Tipo: Ship-to-Shore
Altura: 58 m
Estado: Movimentando carga
Etapa: Elevação
Contêiner: PRTU-0042
Velocidade da simulação: 1.0x

[Centralizar câmera]
[Pausar equipamento]
[Retomar operação]
```

## 15.3. Interações por objeto

### Navio

- Centralizar câmera.
- Exibir informações.
- Mostrar contêineres embarcados.
- Exibir nome e identificação.
- Ativar ou desativar iluminação.

### Guindaste

- Iniciar ciclo.
- Pausar ciclo.
- Retomar ciclo.
- Reiniciar operação.
- Exibir estado atual.
- Ajustar velocidade.
- Visualizar trajetória operacional.

### Contêiner

- Exibir identificação.
- Exibir tipo.
- Exibir localização.
- Destacar posição.
- Acompanhar movimentação.

### Caminhão

- Exibir identificação.
- Exibir velocidade simulada.
- Pausar.
- Retomar.
- Acompanhar câmera.

### Torres

- Ligar iluminação.
- Desligar iluminação.
- Exibir identificação.

---

# 16. Interface web

Desenvolver uma interface moderna, responsiva e profissional.

A visualização 3D deverá ocupar a maior parte da tela.

## 16.1. Layout conceitual

```text
+----------------------------------------------------------+
| PORTO 3D | Simulação Portuária | FPS | Tela cheia        |
+----------------------------------------------------------+
|                                                          |
|                                                          |
|             AMBIENTE 3D INTERATIVO                       |
|                                                          |
|     Navio       Guindaste        Pátio                   |
|                                                          |
|                                                          |
+-------------------+--------------------------------------+
| Câmeras           | Controles da simulação               |
|                   |                                      |
| Orbital           | Play / Pause / Reset                 |
| Aérea             | Velocidade                           |
| Isométrica        | Horário                              |
| Cinematográfica   | Clima                                |
+-------------------+--------------------------------------+
```

## 16.2. Barra superior

Incluir:

- Nome do projeto.
- Estado da simulação.
- Indicador de FPS.
- Botão de tela cheia.
- Botão de configurações.
- Botão de ajuda.

## 16.3. Painel de controle

Disponibilizar controles para:

- Iniciar.
- Pausar.
- Reiniciar.
- Alterar velocidade.
- Alterar horário.
- Alterar clima.
- Ativar veículos.
- Ativar guindaste.
- Ativar água animada.
- Ativar sombras.
- Ativar pós-processamento.
- Alterar qualidade gráfica.
- Regenerar cenário.

## 16.4. Painel de camadas

Permitir exibir ou ocultar:

- Navio.
- Guindaste.
- Contêineres.
- Veículos.
- Edificações.
- Iluminação.
- Sinalização.
- Elementos marítimos.
- Elementos decorativos.

## 16.5. Identidade visual

Adotar uma estética de supervisório industrial moderno.

Utilizar:

- Fundo escuro.
- Painéis translúcidos moderados.
- Tipografia legível.
- Ícones consistentes.
- Botões com estados visuais.
- Indicadores operacionais.
- Azul industrial.
- Ciano para elementos interativos.
- Amarelo para atenção.
- Verde para operação normal.
- Vermelho para parada.

Não utilizar excesso de efeitos neon.

---

# 17. Simulação operacional

Implementar um gerenciador central de simulação.

## 17.1. Estados globais

```typescript
type SimulationState =
  | "INITIALIZING"
  | "READY"
  | "RUNNING"
  | "PAUSED"
  | "STOPPED";
```

## 17.2. Controle temporal

Utilizar:

- Delta time.
- Tempo acumulado.
- Escala temporal.
- Pausa global.
- Retomada.
- Reinicialização.
- Limitação de deltas excessivos.

Velocidades disponíveis:

- 0,25x.
- 0,5x.
- 1x.
- 2x.
- 4x.

A alteração de velocidade deverá afetar as animações operacionais de forma consistente.

## 17.3. Eventos operacionais

Criar um sistema de eventos:

```typescript
type PortEvent =
  | "CRANE_STARTED"
  | "CRANE_PAUSED"
  | "CONTAINER_PICKED"
  | "CONTAINER_DROPPED"
  | "TRUCK_ARRIVED"
  | "TRUCK_DEPARTED"
  | "LIGHTS_ENABLED"
  | "WEATHER_CHANGED";
```

Utilizar os eventos para atualizar:

- Painéis.
- Contadores.
- Indicadores.
- Histórico de operações.
- Estados dos equipamentos.

## 17.4. Indicadores operacionais

Exibir opcionalmente:

- Quantidade de contêineres.
- Contêineres movimentados.
- Ciclos concluídos.
- Veículos em operação.
- Estado do guindaste.
- Tempo de simulação.
- Horário virtual.
- FPS.
- Número de draw calls.

Todos os indicadores deverão refletir o estado real da simulação.

Não apresentar valores fictícios como se fossem medições reais.

---

# 18. Arquitetura de software

Separar responsabilidades em módulos independentes.

```mermaid
flowchart TD
    UI["Interface Web"] --> APP["Application Controller"]
    APP --> SIM["Simulation Manager"]
    APP --> SCENE["Scene Manager"]
    APP --> CAM["Camera Manager"]
    APP --> INT["Interaction Manager"]

    SCENE --> SHIP["Ship Generator"]
    SCENE --> CRANE["Crane Generator"]
    SCENE --> YARD["Container Yard"]
    SCENE --> VEH["Vehicle Generator"]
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

## 18.1. Responsabilidades

### Application Controller

- Inicialização.
- Integração dos módulos.
- Gerenciamento do ciclo de vida.
- Tratamento de erros.
- Configuração global.

### Scene Manager

- Criação da cena.
- Organização de grupos.
- Inserção de objetos.
- Remoção de objetos.
- Gerenciamento de elementos visíveis.

### Render Manager

- Configuração do renderer.
- Renderização.
- Sombras.
- Pós-processamento.
- Redimensionamento.
- Monitoramento de desempenho.

### Simulation Manager

- Relógio virtual.
- Atualização das entidades.
- Pausa.
- Retomada.
- Controle de velocidade.
- Eventos operacionais.

### Interaction Manager

- Raycasting.
- Seleção.
- Destaque.
- Informações.
- Eventos de mouse e toque.

### Camera Manager

- Câmera orbital.
- Câmera aérea.
- Câmera isométrica.
- Câmera cinematográfica.
- Acompanhamento.

### Procedural Generator

- Geração geométrica.
- Seed.
- Materiais.
- Texturas.
- Parâmetros.
- Variações.

---

# 19. Estrutura de diretórios

Organizar o repositório aproximadamente da seguinte forma:

```text
porto-3d-procedural/
├── README.md
├── LICENSE
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── index.html
├── public/
│   ├── favicon.svg
│   └── screenshots/
│       ├── 01-visao-geral.png
│       ├── 02-navio.png
│       ├── 03-guindaste.png
│       ├── 04-patio.png
│       ├── 05-veiculos.png
│       ├── 06-modo-noturno.png
│       ├── 07-interacao.png
│       └── 08-vista-aerea.png
├── src/
│   ├── main.ts
│   ├── app/
│   │   └── Application.ts
│   ├── core/
│   │   ├── SceneManager.ts
│   │   ├── RenderManager.ts
│   │   ├── CameraManager.ts
│   │   ├── SimulationManager.ts
│   │   ├── InteractionManager.ts
│   │   └── EventBus.ts
│   ├── procedural/
│   │   ├── SeededRandom.ts
│   │   ├── GeometryFactory.ts
│   │   ├── MaterialFactory.ts
│   │   └── TextureFactory.ts
│   ├── entities/
│   │   ├── ship/
│   │   ├── crane/
│   │   ├── container/
│   │   ├── vehicles/
│   │   ├── buildings/
│   │   └── infrastructure/
│   ├── environment/
│   │   ├── Water.ts
│   │   ├── Sky.ts
│   │   ├── Lighting.ts
│   │   ├── Weather.ts
│   │   └── DayNightCycle.ts
│   ├── simulation/
│   │   ├── CraneController.ts
│   │   ├── VehicleController.ts
│   │   ├── ContainerManager.ts
│   │   └── RouteManager.ts
│   ├── ui/
│   │   ├── ControlPanel.ts
│   │   ├── ObjectInspector.ts
│   │   ├── PerformanceMonitor.ts
│   │   └── HelpPanel.ts
│   ├── shaders/
│   ├── config/
│   │   └── sceneConfig.ts
│   ├── types/
│   └── styles/
│       └── main.css
├── tests/
│   ├── unit/
│   └── e2e/
├── scripts/
│   └── capture-screenshots.ts
└── docs/
    ├── architecture.md
    ├── procedural-modeling.md
    ├── simulation.md
    ├── performance.md
    └── handoff.md
```

A estrutura poderá ser adaptada conforme a implementação, desde que preserve a modularidade.

---

# 20. Modelagem e materiais procedurais

## 20.1. Fábrica de materiais

Criar materiais reutilizáveis para:

- Aço pintado.
- Aço galvanizado.
- Metal oxidado.
- Concreto.
- Borracha.
- Vidro.
- Asfalto.
- Água.
- Madeira.
- Plástico.
- Superfícies emissivas.
- Sinalização.

Utilizar MeshStandardMaterial ou MeshPhysicalMaterial conforme necessidade.

Exemplo:

```typescript
const paintedSteel = new THREE.MeshStandardMaterial({
  color: 0xd78a24,
  metalness: 0.65,
  roughness: 0.38
});
```

## 20.2. Texturas procedurais

Gerar texturas para:

- Concreto.
- Asfalto.
- Chapas metálicas.
- Contêineres.
- Sinalização.
- Desgaste.
- Ferrugem.
- Identificação alfanumérica.
- Janelas.
- Portões industriais.

Utilizar CanvasTexture quando apropriado.

As texturas deverão ser geradas localmente.

## 20.3. Biblioteca de geometrias

Reutilizar geometrias de:

- Barras.
- Tubos.
- Cabos.
- Rodas.
- Pneus.
- Parafusos estilizados.
- Perfis estruturais.
- Guarda-corpos.
- Escadas.
- Cones.
- Contêineres.

Evitar duplicação desnecessária de geometrias e materiais.

---

# 21. Otimização de desempenho

O projeto deverá ser adequado para execução em computadores convencionais, incluindo equipamentos com GPU integrada.

## 21.1. Técnicas obrigatórias

- InstancedMesh.
- Compartilhamento de materiais.
- Compartilhamento de geometrias.
- Frustum culling.
- Controle de resolução.
- Limitação de device pixel ratio.
- Reutilização de objetos.
- Limitação de luzes dinâmicas.
- Controle de sombras.
- Geometrias simplificadas à distância.
- Descarte correto de recursos.
- Redução de draw calls.
- Evitar alocações desnecessárias por frame.
- Carregamento progressivo do cenário, se necessário.

## 21.2. Perfis gráficos

### Baixo

- Resolução reduzida.
- Sombras limitadas.
- Sem bloom.
- Menor quantidade de partículas.
- Menor detalhamento geométrico.
- Água simplificada.

### Médio

- Sombras moderadas.
- Água animada.
- Iluminação equilibrada.
- Partículas limitadas.
- Detalhamento intermediário.

### Alto

- Sombras de maior resolução.
- Pós-processamento.
- Água detalhada.
- Maior detalhamento geométrico.
- Mais elementos cenográficos.

### Ultra

- Efeitos adicionais.
- Maior qualidade visual.
- Recursos opcionais para GPUs dedicadas.

O perfil Ultra não deverá ser obrigatório para utilização da aplicação.

## 21.3. Metas de desempenho

Estabelecer metas, e não garantias:

| Indicador | Meta inicial |
|---|---|
| GPU integrada | 30 FPS ou mais |
| GPU dedicada intermediária | 60 FPS ou mais |
| Resolução de referência | 1920 × 1080 |
| Tempo de resposta da interface | Preferencialmente inferior a 100 ms |
| Draw calls | Minimizar por instanciamento |
| Vazamento de memória | Não apresentar crescimento contínuo |
| Estabilidade | Simulação contínua sem travamentos |

Medir os resultados no hardware disponível.

Registrar as limitações do ambiente de teste.

Não inventar resultados de desempenho.

## 21.4. Monitoramento

Disponibilizar um painel técnico opcional com:

- FPS.
- Tempo de frame.
- Draw calls.
- Triângulos renderizados.
- Geometrias.
- Texturas.
- Perfil gráfico.
- Resolução de renderização.
- Quantidade de entidades ativas.

Utilizar informações reais do renderer.

---

# 22. Controles de navegação

Implementar controles intuitivos.

| Controle | Ação |
|---|---|
| Arrastar com botão esquerdo | Rotacionar câmera |
| Scroll | Zoom |
| Arrastar com botão direito | Deslocar câmera |
| Clique simples | Selecionar objeto |
| Duplo clique | Centralizar objeto |
| Espaço | Pausar ou retomar |
| F | Centralizar seleção |
| R | Restaurar câmera |
| H | Exibir ou ocultar ajuda |
| 1 | Vista orbital |
| 2 | Vista aérea |
| 3 | Vista isométrica |
| 4 | Vista cinematográfica |
| Esc | Cancelar seleção ou sair do modo cinematográfico |

Implementar também controles de toque quando possível.

Evitar atalhos que interfiram indevidamente em campos de entrada.

---

# 23. Modos de apresentação

## 23.1. Modo demonstração

Executar automaticamente:

- Ciclo do guindaste.
- Movimentação de caminhões.
- Movimentação de equipamentos.
- Animação da água.
- Luzes de advertência.
- Movimento do rebocador.
- Ciclo de iluminação.

## 23.2. Modo exploração

Permitir navegação livre e seleção dos objetos.

## 23.3. Modo didático

Exibir informações explicativas sobre:

- Funcionamento do porto.
- Atracação.
- Guindaste STS.
- Trolley.
- Spreader.
- Cabos de içamento.
- Contêineres.
- Logística portuária.
- Organização do pátio.
- Transporte terrestre.
- Iluminação industrial.

Adicionar rótulos tridimensionais opcionais.

Os rótulos deverão acompanhar os objetos e evitar sobreposição excessiva.

## 23.4. Modo inspeção

Permitir:

- Selecionar objetos.
- Isolar visualmente componentes.
- Ocultar elementos.
- Destacar estruturas.
- Visualizar hierarquia.
- Exibir dimensões.
- Exibir eixos locais.

## 23.5. Modo apresentação

Ocultar painéis secundários e executar uma sequência cinematográfica em tela cheia.

---

# 24. Recursos didáticos

O projeto deverá ser útil para ensino de computação gráfica, modelagem 3D e automação industrial.

## 24.1. Visualização de primitivas

Criar uma opção de depuração que permita observar:

- Malhas.
- Wireframe.
- Eixos.
- Bounding boxes.
- Pontos de controle.
- Trajetórias.
- Normais, quando apropriado.
- Hierarquia de objetos.

## 24.2. Demonstração de transformações

Permitir explicar visualmente:

- Translação.
- Rotação.
- Escala.
- Coordenadas locais.
- Coordenadas globais.
- Relação pai e filho.
- Matrizes de transformação.
- Interpolação.
- Animação baseada em tempo.

## 24.3. Demonstração de trajetória

Exibir opcionalmente:

- Curvas dos veículos.
- Waypoints.
- Direção de deslocamento.
- Área de parada.
- Área de carregamento.
- Trajetória do trolley.
- Altura de segurança.

## 24.4. Diagramas

Documentar com Mermaid:

- Arquitetura da aplicação.
- Hierarquia de objetos.
- Máquina de estados do guindaste.
- Ciclo de renderização.
- Fluxo de eventos.
- Sistema de movimentação.
- Fluxo de interação.
- Pipeline procedural.

Exemplo:

```mermaid
flowchart LR
    P["Parâmetros"] --> G["Geração geométrica"]
    G --> M["Materiais"]
    M --> O["Objetos 3D"]
    O --> S["Cena"]
    S --> R["Renderização"]
    R --> I["Imagem no navegador"]
```

---

# 25. README.md obrigatório

Criar um README.md completo, organizado e visualmente atraente.

O README deverá servir como:

- Apresentação do projeto.
- Manual de instalação.
- Documentação técnica.
- Guia de utilização.
- Material didático.
- Registro visual da modelagem.
- Documento de avaliação da PoC.

## 25.1. Estrutura obrigatória

O README deverá conter:

1. Título do projeto.
2. Descrição.
3. Objetivos.
4. Screenshot principal.
5. Demonstração visual.
6. Funcionalidades.
7. Tecnologias utilizadas.
8. Arquitetura.
9. Estrutura de diretórios.
10. Pré-requisitos.
11. Instalação.
12. Execução.
13. Controles.
14. Modelagem procedural.
15. Sistema de animação.
16. Sistema de iluminação.
17. Interações.
18. Modos de câmera.
19. Galeria de screenshots.
20. Diagramas Mermaid.
21. Testes.
22. Desempenho.
23. Configurações.
24. Limitações.
25. Próximas evoluções.
26. Licença.
27. Créditos e referências técnicas.

## 25.2. Screenshots obrigatórios

Capturar imagens reais da aplicação funcionando.

Produzir, no mínimo:

| Arquivo | Conteúdo |
|---|---|
| 01-visao-geral.png | Composição panorâmica do porto |
| 02-navio.png | Detalhes do navio |
| 03-guindaste.png | Guindaste movimentando contêiner |
| 04-patio.png | Organização dos contêineres |
| 05-veiculos.png | Caminhões e equipamentos |
| 06-modo-noturno.png | Iluminação noturna |
| 07-interacao.png | Objeto selecionado e painel |
| 08-vista-aerea.png | Distribuição espacial |
| 09-por-do-sol.png | Iluminação de pôr do sol |
| 10-modo-didatico.png | Rótulos e elementos explicativos |

Utilizar caminhos relativos no README.

Exemplo:

```markdown
## Visão geral

![Visão panorâmica do porto](public/screenshots/01-visao-geral.png)

## Operação do guindaste

![Guindaste movimentando carga](public/screenshots/03-guindaste.png)
```

As imagens deverão ser produzidas pela própria aplicação.

Não utilizar imagens externas para simular resultados da implementação.

Não criar arquivos vazios com extensão PNG.

Caso a captura não seja possível no ambiente disponível, documentar claramente a limitação e fornecer o procedimento reproduzível.

---

# 26. Captura automatizada de screenshots

Implementar captura utilizando Playwright.

Criar um mecanismo que permita configurar:

- Seed.
- Posição da câmera.
- Alvo da câmera.
- Horário.
- Clima.
- Estado da simulação.
- Estado do guindaste.
- Visibilidade dos painéis.
- Perfil gráfico.
- Resolução.
- Tempo virtual.

A captura deverá aguardar:

- Inicialização do renderer.
- Construção completa da cena.
- Disponibilidade dos materiais.
- Atualização da câmera.
- Estabilização da renderização.

Criar um comando:

```bash
npm run screenshots
```

O script deverá gerar os arquivos na pasta:

```text
public/screenshots/
```

A captura deverá utilizar estados determinísticos para que as imagens possam ser reproduzidas.

Disponibilizar uma API de depuração controlada para os testes automatizados, sem expor funcionalidades desnecessárias em produção.

Se possível, gerar também uma animação curta da operação do guindaste em formato WebM.

---

# 27. Testes automatizados

## 27.1. Testes unitários

Testar:

- Gerador pseudoaleatório.
- Reprodutibilidade da seed.
- Cálculo de posições.
- Ocupação de contêineres.
- Máquina de estados.
- Interpolação.
- Rotas.
- Controle de velocidade.
- Transições de estado.

## 27.2. Testes de integração

Verificar:

- Inicialização da cena.
- Construção do navio.
- Construção do guindaste.
- Criação dos veículos.
- Atualização do relógio.
- Seleção de objetos.
- Mudança de horário.
- Mudança de perfil gráfico.

## 27.3. Testes end-to-end

Utilizar Playwright para verificar:

- Carregamento da página.
- Disponibilidade do canvas.
- Funcionamento dos controles.
- Pausa.
- Retomada.
- Reinicialização.
- Seleção.
- Mudança de câmera.
- Mudança de iluminação.
- Tela cheia.
- Ausência de erros JavaScript críticos.

## 27.4. Testes visuais

Capturar screenshots de referência.

Verificar:

- Objetos fora de posição.
- Câmeras dentro de geometrias.
- Materiais ausentes.
- Contêineres sobrepostos.
- Cabos desconectados.
- Veículos atravessando objetos.
- Iluminação excessiva.
- Problemas de escala.
- Elementos flutuantes.

A inspeção visual deverá ser realizada antes de considerar o projeto concluído.

---

# 28. Instalação e execução

Disponibilizar comandos padronizados.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm run preview
```

```bash
npm run test
```

```bash
npm run test:e2e
```

```bash
npm run screenshots
```

O servidor de desenvolvimento deverá permitir acesso pela rede local quando explicitamente configurado.

Exemplo:

```bash
npm run dev -- --host 0.0.0.0
```

Documentar os requisitos de navegador, Node.js e WebGL.

Fixar versões compatíveis das dependências.

Incluir arquivo de lock.

---

# 29. Configuração centralizada

Criar um arquivo de configuração para o cenário.

Exemplo conceitual:

```typescript
export const sceneConfig = {
  seed: 2026,

  quality: "medium",

  simulation: {
    autoStart: true,
    speed: 1,
    craneEnabled: true,
    vehiclesEnabled: true,
    tugboatEnabled: true
  },

  environment: {
    hour: 16.5,
    weather: "clear",
    windSpeed: 0.3,
    waterAnimation: true,
    fogEnabled: true
  },

  ship: {
    length: 160,
    beam: 25,
    containerLevels: 3
  },

  yard: {
    containerCount: 120,
    maxStackHeight: 4
  },

  vehicles: {
    trucks: 4,
    reachStackers: 1,
    forklifts: 1
  },

  rendering: {
    shadows: true,
    bloom: false,
    maxPixelRatio: 1.5
  }
};
```

Os valores deverão ser ajustados após avaliação visual e testes de desempenho.

---

# 30. Tratamento de erros

Implementar tratamento para:

- WebGL indisponível.
- Falha na inicialização.
- Perda do contexto gráfico.
- Erro de shader.
- Falha de carregamento.
- Resolução incompatível.
- Recursos gráficos insuficientes.
- Redimensionamento da janela.
- Dispositivos de baixa capacidade.

Exibir mensagens compreensíveis.

Evitar tela completamente preta sem explicação.

Implementar, quando viável, recuperação após perda do contexto WebGL.

---

# 31. Etapas de implementação

O agente deverá desenvolver o projeto incrementalmente.

## Fase 1 — Fundação

- Criar projeto.
- Configurar TypeScript.
- Configurar Vite.
- Configurar Three.js.
- Criar renderer.
- Criar câmera.
- Criar controles.
- Criar piso.
- Criar água inicial.
- Validar execução.

## Fase 2 — Modelagem principal

- Modelar navio.
- Modelar casco.
- Modelar superestrutura.
- Modelar cais.
- Modelar guindaste.
- Modelar contêineres.
- Validar proporções.

## Fase 3 — Cenografia

- Pátio.
- Armazéns.
- Portaria.
- Vias.
- Sinalização.
- Torres.
- Elementos complementares.

## Fase 4 — Animação

- Máquina de estados do guindaste.
- Movimentação de carga.
- Caminhões.
- Reach stacker.
- Rebocador.
- Cancela.
- Luzes intermitentes.

## Fase 5 — Iluminação

- Sol.
- Céu.
- Sombras.
- Pôr do sol.
- Noite.
- Materiais emissivos.
- Reflexos estilizados.
- Pós-processamento.

## Fase 6 — Interação

- Seleção.
- Destaque.
- Painéis.
- Câmeras.
- Controle de simulação.
- Camadas.
- Modo didático.

## Fase 7 — Otimização

- Instanciamento.
- Reutilização de recursos.
- Perfis gráficos.
- Monitoramento.
- Testes de desempenho.

## Fase 8 — Documentação

- README.
- Diagramas.
- Screenshots.
- Guia de execução.
- Documentação procedural.
- Relatório de testes.
- Handoff.

---

# 32. Critérios de aceitação

O projeto será considerado funcional quando:

- [ ] Executar diretamente no navegador.
- [ ] Apresentar cenário portuário tridimensional.
- [ ] Possuir navio procedural detalhado.
- [ ] Possuir guindaste estruturalmente reconhecível.
- [ ] Executar ciclo completo de movimentação de contêiner.
- [ ] Possuir cabos e spreader animados.
- [ ] Possuir pátio de contêineres.
- [ ] Possuir caminhões em movimentação.
- [ ] Possuir infraestrutura industrial.
- [ ] Possuir água animada.
- [ ] Possuir iluminação diurna.
- [ ] Possuir iluminação noturna.
- [ ] Possuir modo pôr do sol.
- [ ] Permitir navegação orbital.
- [ ] Permitir seleção de objetos.
- [ ] Exibir informações operacionais.
- [ ] Permitir pausa e retomada.
- [ ] Permitir controle de velocidade.
- [ ] Possuir câmeras alternativas.
- [ ] Possuir controles de qualidade gráfica.
- [ ] Possuir elementos didáticos.
- [ ] Possuir README.md completo.
- [ ] Possuir screenshots reais.
- [ ] Possuir diagramas Mermaid.
- [ ] Possuir testes automatizados.
- [ ] Possuir instruções reproduzíveis de execução.
- [ ] Não depender de modelos 3D externos.
- [ ] Não apresentar erros críticos no console.

---

# 33. Evoluções futuras

Documentar, sem tornar obrigatória a implementação inicial:

- Integração com ThingsBoard.
- Telemetria via MQTT.
- Integração com OPC UA por meio de gateway apropriado.
- Integração com sensores industriais.
- Digital twin.
- Simulação de filas logísticas.
- Integração com APIs.
- Visualização de dados reais.
- Monitoramento de equipamentos.
- Alarmes operacionais.
- Histórico de movimentações.
- Simulação de produtividade.
- Múltiplos berços.
- Múltiplos guindastes.
- Múltiplos navios.
- Simulação de marés.
- Sistema de física.
- WebGPU.
- WebXR.
- Realidade virtual.
- Realidade aumentada.
- Exportação glTF.
- Importação de plantas.
- Controle por teclado e gamepad.
- Integração com Unity.
- Integração com sistemas de gestão portuária.

A arquitetura deverá permitir evolução sem necessidade de reescrita integral.

---

# 34. Arquivo handoff.md

Criar um documento de continuidade do projeto contendo:

- Resumo da implementação.
- Estado atual.
- Funcionalidades concluídas.
- Funcionalidades pendentes.
- Decisões arquiteturais.
- Dependências.
- Comandos importantes.
- Configurações.
- Limitações conhecidas.
- Resultados de testes.
- Resultados de desempenho.
- Próximas tarefas.
- Problemas encontrados.
- Soluções adotadas.

Atualizar o documento após cada fase relevante.

---

# 35. Arquivo .gitignore

Incluir pelo menos:

```gitignore
node_modules/
dist/
.vite/
coverage/
playwright-report/
test-results/
.env
.env.*
!.env.example
.DS_Store
Thumbs.db
*.log
*.tsbuildinfo
```

Não ignorar as screenshots oficiais utilizadas pelo README.

Não versionar dependências instaladas.

---

# 36. Regras de qualidade para o agente de implementação

1. Não entregar apenas um planejamento.
2. Implementar efetivamente a aplicação.
3. Não utilizar pseudocódigo como implementação final.
4. Não criar botões sem funcionalidade.
5. Não utilizar modelos 3D externos como requisito.
6. Não substituir elementos industriais por caixas genéricas sem detalhamento.
7. Não utilizar imagens falsas como screenshots.
8. Não inventar resultados de testes.
9. Não inventar métricas de desempenho.
10. Não afirmar que uma funcionalidade está concluída sem verificá-la.
11. Utilizar código modular.
12. Utilizar tipagem TypeScript.
13. Evitar arquivos excessivamente grandes.
14. Comentar decisões técnicas relevantes.
15. Utilizar nomes claros.
16. Manter consistência de unidades.
17. Reutilizar recursos gráficos.
18. Verificar a composição visual.
19. Garantir funcionamento em GPU integrada sempre que possível.
20. Documentar limitações reais.
21. Executar build e testes.
22. Corrigir erros antes de avançar.
23. Manter README e handoff atualizados.
24. Evitar dependências externas em tempo de execução.
25. Preservar a natureza procedural do projeto.

---

# 37. Prioridade visual

A qualidade visual é um dos principais objetivos desta PoC.

O resultado deverá apresentar:

- Navio reconhecível e proporcional.
- Casco com geometria diferenciada.
- Guindaste com estrutura treliçada.
- Contêineres com nervuras e detalhes.
- Materiais metálicos.
- Concreto texturizado.
- Água animada.
- Sombras coerentes.
- Iluminação cinematográfica.
- Movimentação suave.
- Veículos detalhados.
- Sinalização industrial.
- Composição espacial organizada.
- Identidade visual consistente.

Evitar aparência de protótipo geométrico rudimentar.

A abordagem visual poderá ser estilizada, com realismo industrial simplificado, desde que o ambiente seja rico em detalhes e visualmente convincente.

Priorizar a coerência estética em vez de tentar reproduzir fotorrealismo com custo computacional excessivo.

---

# 38. Procedimento de execução do agente

Antes de implementar:

1. Inspecionar o diretório atual.
2. Identificar arquivos existentes.
3. Verificar versões das ferramentas.
4. Identificar se já existe projeto web.
5. Evitar sobrescrever arquivos importantes.
6. Elaborar plano incremental.
7. Identificar dependências necessárias.

Durante a implementação:

1. Implementar cada módulo.
2. Executar verificações de tipagem.
3. Executar testes disponíveis.
4. Validar visualmente.
5. Corrigir problemas.
6. Atualizar documentação.
7. Registrar limitações.

Ao finalizar:

1. Executar build de produção.
2. Executar testes automatizados.
3. Validar a aplicação no navegador.
4. Capturar screenshots reais.
5. Atualizar README.md.
6. Atualizar handoff.md.
7. Apresentar relatório final.
8. Informar comandos de execução.
9. Informar funcionalidades concluídas.
10. Informar limitações e pendências.

Caso alguma ferramenta necessária não esteja disponível, informar explicitamente a limitação e fornecer o procedimento para validação posterior.

---

# 39. Resultado esperado

Entregar uma aplicação web tridimensional interativa que represente um porto industrial em funcionamento.

Ao acessar a aplicação, o usuário deverá visualizar um navio atracado, um guindaste movimentando contêineres, caminhões circulando, equipamentos industriais, iluminação dinâmica e água animada.

O usuário deverá conseguir explorar o cenário, selecionar equipamentos, acompanhar operações, modificar o horário, alterar condições ambientais e controlar a simulação.

Toda a modelagem principal deverá ser procedural, parametrizável e reproduzível.

O repositório deverá estar organizado, documentado e preparado para publicação em GitHub ou GitLab.

O README.md deverá permitir que outra pessoa compreenda o projeto, instale a aplicação, execute a simulação e identifique visualmente as funcionalidades por meio de screenshots reais, diagramas e explicações didáticas.

---

# 40. Instrução final ao agente

Inicie a implementação pela fundação do projeto e pela construção da composição visual principal.

Não interrompa o trabalho após criar apenas a estrutura de diretórios.

Não considere o projeto concluído enquanto não existir uma cena tridimensional funcional, navegável e visualmente validada.

Priorize inicialmente:

1. Navio.
2. Cais.
3. Guindaste.
4. Contêineres.
5. Ciclo de movimentação de carga.
6. Água.
7. Veículos.
8. Iluminação.
9. Interação.
10. Documentação.

Após estabelecer essa base, implemente os elementos complementares e os efeitos visuais.

A entrega deverá demonstrar a capacidade de um agente de programação de construir, animar, otimizar, testar e documentar um ambiente industrial tridimensional complexo utilizando modelagem procedural.
```