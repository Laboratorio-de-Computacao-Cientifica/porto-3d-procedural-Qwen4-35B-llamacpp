#!/usr/bin/env bash
# ============================================================
# start.sh — inicia o serviço do simulador (Porto 3D Procedural)
#
# Compila o projeto (npm run build) e serve o build de produção
# com `vite preview` em segundo plano. Grava o PID em .simulator.pid
# e o log em logs/simulator.log.
#
# Variáveis opcionais:
#   HOST=0.0.0.0      interface de escuta
#   PORT=4173         porta HTTP
#   SKIP_BUILD=1      não recompila (reutiliza dist/ existente)
#   PID_FILE=...      caminho do arquivo de PID
#   LOG_FILE=...      caminho do log
#
# Uso:  ./start.sh
# ============================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

HOST="${HOST:-0.0.0.0}"
PORT="${PORT:-4173}"
PID_FILE="${PID_FILE:-$SCRIPT_DIR/.simulator.pid}"
LOG_FILE="${LOG_FILE:-$SCRIPT_DIR/logs/simulator.log}"

is_running() {
  [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null
}

if is_running; then
  echo "Simulador já está em execução (PID $(cat "$PID_FILE")) — http://${HOST}:${PORT}"
  exit 0
fi
# PID file obsoleto (processo não existe mais).
rm -f "$PID_FILE"

command -v node >/dev/null 2>&1 || {
  echo "ERRO: Node.js não encontrado (requer Node.js >= 20.19)." >&2
  exit 1
}

if [[ ! -d node_modules ]]; then
  echo "→ Instalando dependências (npm install)..."
  npm install --no-audit --no-fund
fi

if [[ "${SKIP_BUILD:-0}" != "1" ]]; then
  echo "→ Compilando o simulador (npm run build)..."
  npm run build
fi

if [[ ! -f "$SCRIPT_DIR/dist/index.html" ]]; then
  echo "ERRO: dist/index.html ausente. Execute 'npm run build' ou remova SKIP_BUILD=1." >&2
  exit 1
fi

mkdir -p "$(dirname "$LOG_FILE")"
echo "→ Iniciando servidor em http://${HOST}:${PORT} ..."

# Invoca o CLI do Vite diretamente (PID = processo node do servidor).
VITE_BIN="$SCRIPT_DIR/node_modules/vite/bin/vite.js"
if [[ -f "$VITE_BIN" ]]; then
  nohup node "$VITE_BIN" preview --host "$HOST" --port "$PORT" --strictPort \
    >"$LOG_FILE" 2>&1 &
else
  nohup npx vite preview --host "$HOST" --port "$PORT" --strictPort \
    >"$LOG_FILE" 2>&1 &
fi
PID=$!
echo "$PID" > "$PID_FILE"

# Aguarda o servidor responder (até ~30 s).
READY_URL="http://127.0.0.1:${PORT}/"
for _ in $(seq 1 60); do
  if ! kill -0 "$PID" 2>/dev/null; then
    echo "ERRO: o servidor encerrou durante a inicialização. Últimas linhas do log:" >&2
    tail -n 20 "$LOG_FILE" >&2 || true
    rm -f "$PID_FILE"
    exit 1
  fi
  if command -v curl >/dev/null 2>&1; then
    if curl -fsS -o /dev/null "$READY_URL" 2>/dev/null; then
      echo "✔ Simulador em execução (PID $PID) — http://${HOST}:${PORT}"
      exit 0
    fi
  else
    # Fallback sem curl: verifica se a porta aceita conexão TCP.
    if (exec 3<>"/dev/tcp/127.0.0.1/${PORT}") 2>/dev/null; then
      exec 3>&- 2>/dev/null || true
      echo "✔ Simulador em execução (PID $PID) — http://${HOST}:${PORT}"
      exit 0
    fi
  fi
  sleep 0.5
done

echo "ERRO: timeout aguardando o servidor em ${READY_URL}. Log:" >&2
tail -n 20 "$LOG_FILE" >&2 || true
kill "$PID" 2>/dev/null || true
rm -f "$PID_FILE"
exit 1