import { el } from "./dom";

/**
 * Painel de ajuda (§16.2/§22): atalhos de teclado, controles de mouse,
 * explicação rápida do cenário e dos modos de apresentação.
 */
export class HelpPanel {
  readonly panel: HTMLElement;

  constructor(onClose: () => void) {
    this.panel = el("div");
    this.panel.id = "help-panel";
    this.panel.classList.add("hidden");

    const box = el("div", "help-box");
    box.innerHTML = `
      <h2>Ajuda — Porto Industrial 3D Procedural</h2>
      <p>
        Cenário portuário gerado 100% por código (Three.js): navio
        porta-contêineres atracado, guindaste STS em ciclo de
        movimentação, pátio logístico, veículos, iluminação dinâmica
        e mar procedural. Toda a geometria é parametrizada e
        reprodutível por seed.
      </p>

      <h3>Mouse</h3>
      <table>
        <tr><td>Arrastar (esq.)</td><td>Rotacionar câmera</td></tr>
        <tr><td>Scroll</td><td>Zoom</td></tr>
        <tr><td>Arrastar (dir.)</td><td>Deslocar câmera (pan)</td></tr>
        <tr><td>Clique simples</td><td>Selecionar objeto</td></tr>
        <tr><td>Clique duplo</td><td>Centralizar no objeto</td></tr>
      </table>

      <h3>Teclado</h3>
      <table>
        <tr><td>Espaço</td><td>Pausar / retomar simulação</td></tr>
        <tr><td>F</td><td>Centralizar seleção</td></tr>
        <tr><td>R</td><td>Restaurar câmera inicial</td></tr>
        <tr><td>H</td><td>Exibir/ocultar esta ajuda</td></tr>
        <tr><td>1 / 2 / 3 / 4</td><td>Vista orbital / aérea / isométrica / cinematográfica</td></tr>
        <tr><td>5</td><td>Câmera de acompanhamento (seleção)</td></tr>
        <tr><td>Esc</td><td>Cancelar seleção / sair do modo cinematográfico</td></tr>
        <tr><td>P</td><td>Painel de desempenho</td></tr>
      </table>

      <h3>Operação</h3>
      <p>
        O guindaste STS alterna ciclos de descarga (navio → staging) e
        embarque (staging → navio). Caminhões circulam pela portaria;
        a cancela abre quando há veículo próximo. Use o painel de
        controle para velocidade, horário, clima e perfil gráfico.
      </p>
    `;

    const closeRow = el("div", "row");
    closeRow.style.marginTop = "14px";
    closeRow.style.justifyContent = "flex-end";
    const closeBtn = el("button", undefined, "Fechar [H]");
    closeBtn.addEventListener("click", onClose);
    closeRow.appendChild(closeBtn);
    box.appendChild(closeRow);

    this.panel.appendChild(box);
    this.panel.addEventListener("click", (e) => {
      if (e.target === this.panel) onClose();
    });
  }

  setVisible(visible: boolean): void {
    this.panel.classList.toggle("hidden", !visible);
  }

  isVisible(): boolean {
    return !this.panel.classList.contains("hidden");
  }
}