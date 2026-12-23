#!/usr/bin/env bash
# ============================================================
# stop.sh — para o serviço do simulador iniciado por start.sh
#
# Lê o PID de .simulator.pid, confirma que o processo é mesmo o
# servidor Vite (evita matar processo errado se o PID foi reutilizado)
# e encerra com SIGTERM (SIGKILL após ~5 s, se necessário).
#
# Variáveis opcionais:
#   PID_FILE=...   caminho do arquivo de PID (mesmo usado no start.sh)
#
# Uso:  ./stop.sh
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="${PID_FILE:-$SCRIPT_DIR/.simulator.pid}"

if [[ ! -f "$PID_FILE" ]]; then
  echo "Simulador não está em execução (arquivo de PID ausente)."
  exit 0
fi

PID="$(cat "$PID_FILE")"

if ! kill -0 "$PID" 2>/dev/null; then
  echo "Processo $PID não está ativo; removendo arquivo de PID obsoleto."
  rm -f "$PID_FILE"
  exit 0
fi

# Proteção contra reutilização de PID: só mata se for o servidor Vite.
if [[ -r "/proc/$PID/cmdline" ]] && ! tr '\0' ' ' < "/proc/$PID/cmdline" | grep -q "vite"; then
  echo "AVISO: PID $PID não parece ser o servidor Vite; nada foi encerrado." >&2
  rm -f "$PID_FILE"
  exit 0
fi

echo "→ Parando simulador (PID $PID)..."
kill "$PID" 2>/dev/null || true

for _ in $(seq 1 20); do
  kill -0 "$PID" 2>/dev/null || break
  sleep 0.25
done

if kill -0 "$PID" 2>/dev/null; then
  echo "→ Processo não encerrou com SIGTERM; enviando SIGKILL..."
  kill -9 "$PID" 2>/dev/null || true
fi

rm -f "$PID_FILE"
echo "✔ Simulador parado."