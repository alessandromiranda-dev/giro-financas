#!/usr/bin/env bash
# Confere o Giro de ponta a ponta: testes, build do site, baterias no navegador e build do Android.
# Uso (na raiz do repositório): bash .claude/skills/giro-financas/scripts/verificar.sh [pasta-dos-prints]
# Precisa de Node 22 e do Playwright com Chromium (já vêm no ambiente do Claude Code na nuvem).
# SEM_INTERNET=1 pula a bateria Investir, que busca dados no Banco Central e na brapi.dev.
set -u
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(git -C "$AQUI" rev-parse --show-toplevel)"
SAIDA="${1:-${TMPDIR:-/tmp}/giro-verificacao}"
mkdir -p "$SAIDA/escuro"
cd "$RAIZ"
PIDS=()
parar() { pkill -f "vite preview --port 417[34]" 2>/dev/null; for p in "${PIDS[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null; done; PIDS=(); sleep 1; }
# espera o servidor local responder (até 30 s)
esperar() { for _ in $(seq 1 60); do curl -s -o /dev/null "$1" && return 0; sleep 0.5; done; echo "servidor $1 não subiu"; return 1; }
trap parar EXIT
falhou=0
linha() { printf '%-22s %s\n' "$1" "$2"; }

echo "== Testes e tipos"
if npm test --silent >"$SAIDA/testes.txt" 2>&1 && npx tsc -b >>"$SAIDA/testes.txt" 2>&1; then
  linha "testes" "$(grep -oE 'Tests +[0-9]+ passed' "$SAIDA/testes.txt" | tail -1)"
else linha "testes" "FALHOU (veja $SAIDA/testes.txt)"; falhou=1; fi

echo "== Build do site (GitHub Pages)"
rm -rf dist
if BASE_PATH=/giro-financas/ npx vite build >"$SAIDA/build-site.txt" 2>&1 && [ -f dist/sw.js ]; then
  linha "build do site" "ok (com sw.js)"
  grep -q "500 kB" "$SAIDA/build-site.txt" && linha "" "aviso: algum arquivo passou de 500 kB"
else linha "build do site" "FALHOU (veja $SAIDA/build-site.txt)"; falhou=1; fi

npx vite preview --port 4173 --strictPort --base /giro-financas/ >/dev/null 2>&1 & PIDS+=($!)
esperar http://localhost:4173/giro-financas/
export GIRO_URL=http://localhost:4173/giro-financas/
BATERIAS=(teste-interacao teste-tema teste-metas teste-contas teste-importar teste-ajustes teste-seguranca teste-nuvem teste-entrada)
[ -z "${SEM_INTERNET:-}" ] && BATERIAS+=(teste-investir)
for t in "${BATERIAS[@]}"; do
  node "$AQUI/$t.cjs" "$SAIDA" >"$SAIDA/$t.txt" 2>&1; codigo=$?
  linha "$t" "$(grep -c '^OK' "$SAIDA/$t.txt") OK, $(grep -c '^FALHA' "$SAIDA/$t.txt") falhas $( [ $codigo -ne 0 ] && echo '<- veja '"$SAIDA/$t.txt")"
  [ $codigo -ne 0 ] && falhou=1
done
node "$AQUI/seed-e-prints.cjs" "$SAIDA" >/dev/null 2>&1 && ESCURO=1 node "$AQUI/seed-e-prints.cjs" "$SAIDA/escuro" >/dev/null 2>&1 \
  && linha "prints" "claro em $SAIDA, escuro em $SAIDA/escuro"
parar

echo "== Build do app Android (sem service worker)"
rm -rf dist
if CAPACITOR=1 npx vite build >"$SAIDA/build-android.txt" 2>&1 && [ ! -f dist/sw.js ]; then
  npx vite preview --port 4174 --strictPort >/dev/null 2>&1 & PIDS+=($!)
  esperar http://localhost:4174/
  GIRO_URL=http://localhost:4174/ node "$AQUI/teste-nativo.cjs" >"$SAIDA/teste-nativo.txt" 2>&1; codigo=$?
  linha "teste-nativo" "$(grep -c '^OK' "$SAIDA/teste-nativo.txt") OK, $(grep -c '^FALHA' "$SAIDA/teste-nativo.txt") falhas"
  [ $codigo -ne 0 ] && falhou=1
  parar
else linha "build do Android" "FALHOU (veja $SAIDA/build-android.txt)"; falhou=1; fi
echo "== Programa para Windows (Electron)"
if [ ! -d desktop/node_modules ]; then linha "teste-windows" "pulado (rode: cd desktop && npm ci)"
elif npm run build:windows >"$SAIDA/build-windows.txt" 2>&1; then
  $(command -v xvfb-run >/dev/null && echo "xvfb-run -a") node "$AQUI/teste-windows.cjs" "$SAIDA" "$RAIZ" >"$SAIDA/teste-windows.txt" 2>&1; codigo=$?
  linha "teste-windows" "$(grep -c '^OK' "$SAIDA/teste-windows.txt") OK, $(grep -c '^FALHA' "$SAIDA/teste-windows.txt") falhas"
  [ $codigo -ne 0 ] && falhou=1
else linha "build do Windows" "FALHOU (veja $SAIDA/build-windows.txt)"; falhou=1; fi
# deixa dist/ como o build do site, que é o padrão
BASE_PATH=/giro-financas/ npx vite build >/dev/null 2>&1

echo
if [ $falhou -eq 0 ]; then echo "Tudo certo."; else echo "Algo falhou: veja os arquivos em $SAIDA"; fi
exit $falhou
