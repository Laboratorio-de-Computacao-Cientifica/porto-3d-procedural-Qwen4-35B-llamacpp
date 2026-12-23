/** Helpers mínimos de construção de DOM para os painéis (sem framework). */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function section(title: string): HTMLElement {
  const s = el("div", "panel-section");
  s.appendChild(el("h4", undefined, title));
  return s;
}

export function buttonRow(...buttons: HTMLElement[]): HTMLElement {
  const r = el("div", "row");
  for (const b of buttons) r.appendChild(b);
  return r;
}

export interface SliderOpts {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  format?: (v: number) => string;
  onInput: (v: number) => void;
}

export function slider(opts: SliderOpts): HTMLElement {
  const row = el("div", "row");
  const label = el("label", undefined, opts.label);
  const input = document.createElement("input");
  input.type = "range";
  input.min = String(opts.min);
  input.max = String(opts.max);
  input.step = String(opts.step);
  input.value = String(opts.value);
  const value = el("span", "value", opts.format ? opts.format(opts.value) : String(opts.value));
  input.addEventListener("input", () => {
    const v = parseFloat(input.value);
    value.textContent = opts.format ? opts.format(v) : String(v);
    opts.onInput(v);
  });
  row.append(label, input, value);
  return row;
}

export function checkbox(labelText: string, checked: boolean, onChange: (v: boolean) => void): HTMLElement {
  const row = el("label", "checkbox-row");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  row.append(input, document.createTextNode(labelText));
  return row;
}

export function select<T extends string>(
  label: string,
  options: Array<{ value: T; label: string }>,
  current: T,
  onChange: (v: T) => void
): HTMLElement {
  const row = el("div", "row");
  if (label) row.appendChild(el("label", undefined, label));
  const sel = document.createElement("select");
  for (const opt of options) {
    const o = document.createElement("option");
    o.value = opt.value;
    o.textContent = opt.label;
    if (opt.value === current) o.selected = true;
    sel.appendChild(o);
  }
  sel.addEventListener("change", () => onChange(sel.value as T));
  row.appendChild(sel);
  return row;
}

/** Painel com cabeçalho clicável para recolher. */
export function makePanel(id: string, title: string): { panel: HTMLElement; body: HTMLElement } {
  const panel = el("div", "panel");
  panel.id = id;
  const header = el("div", "panel-header");
  header.appendChild(el("span", undefined, title));
  const mark = el("span", "collapse-mark", "—");
  header.appendChild(mark);
  header.addEventListener("click", () => {
    panel.classList.toggle("collapsed");
    mark.textContent = panel.classList.contains("collapsed") ? "+" : "—";
  });
  const body = el("div", "panel-body");
  panel.append(header, body);
  return { panel, body };
}