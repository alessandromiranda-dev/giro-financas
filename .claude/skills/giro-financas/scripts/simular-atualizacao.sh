#!/usr/bin/env bash
# Simula a atualização do app instalado: abre a versão A, publica a B e "volta para a tela".
# Confere que o service worker procura versão nova sozinho (src/components/Pwa.tsx).
# Uso (na raiz do repositório): bash .claude/skills/giro-financas/scripts/simular-atualizacao.sh
set -eu
AQUI="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(git -C "$AQUI" rev-parse --show-toplevel)"
T="$(mktemp -d)"
cd "$RAIZ"
trap 'kill $SERV 2>/dev/null; git checkout -q src/components/Layout.tsx; rm -rf "$T"' EXIT
BASE_PATH=/giro-financas/ npx vite build >/dev/null 2>&1 && cp -r dist "$T/dist-a"
# versão B: mesma coisa com uma marca visível no menu lateral
sed -i "s#Finanças pessoais</div>#Finanças pessoais v2</div>#" src/components/Layout.tsx
BASE_PATH=/giro-financas/ npx vite build >/dev/null 2>&1 && cp -r dist "$T/dist-b"
git checkout -q src/components/Layout.tsx
BASE_PATH=/giro-financas/ npx vite build >/dev/null 2>&1
mkdir -p "$T/site2" && cp -r "$T/dist-a" "$T/site2/giro-financas"
(cd "$T/site2" && exec python3 -m http.server 4181 >/dev/null 2>&1) & SERV=$!
sleep 2
node "$AQUI/simular-atualizacao.cjs" "$T"
