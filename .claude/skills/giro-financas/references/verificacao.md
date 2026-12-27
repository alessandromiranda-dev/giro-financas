# Como verificar uma mudança no Giro

Antes de abrir um PR, confira tudo com os scripts em `scripts/`. Eles precisam de Node 22 e do Playwright com Chromium, que já vêm no ambiente do Claude Code na nuvem (não rode `playwright install`). Rode sempre a partir da raiz do repositório.

## Tudo de uma vez
```bash
bash .claude/skills/giro-financas/scripts/verificar.sh /tmp/giro-verificacao
```
O script faz, nesta ordem:
- `npm test` e `tsc -b`;
- o build do site (`BASE_PATH=/giro-financas/`), conferindo o `sw.js` e o aviso de 500 kB;
- as baterias no navegador contra o `vite preview`;
- os prints no claro e no escuro;
- o build do Android (`CAPACITOR=1`, sem `sw.js`) e o `teste-nativo`.

No fim, deixa o `dist/` com o build do site e devolve o código 1 se algo falhar.

**Números esperados** (dezembro de 2026):

| Verificação | Resultado esperado |
|---|---|
| testes | 65 |
| teste-interacao | 23 OK |
| teste-tema | 10 OK |
| teste-metas | 19 OK |
| teste-contas | 20 OK |
| teste-importar | 20 OK |
| teste-ajustes | 14 OK |
| teste-seguranca | 20 OK |
| teste-nuvem | 14 OK |
| teste-investir | 25 OK |
| teste-nativo | 5 OK |

Se você acrescentar passos a uma bateria, atualize esta tabela.

- **Sem acesso à internet** (BCB e brapi): use `SEM_INTERNET=1`, que pula a bateria Investir.
- **Se o host estiver bloqueado** na rede do ambiente, peça para liberar `api.bcb.gov.br` e `brapi.dev`.

## Scripts avulsos
| Script | Para quê |
|---|---|
| `seed-e-prints.cjs <pasta>` | Grava dados de exemplo (4 meses de lançamentos, 3 dívidas, 1 pendência, 3 metas) e tira prints de todas as telas no celular (iPhone 13) e no computador (1280×800). Use `ESCURO=1` para o modo escuro. |
| `teste-interacao.cjs` | Boas-vindas, lançamento rápido (criar, editar, validar, Esc, excluir), recorrentes, troca de mês, menu Mais, criar dívida |
| `teste-tema.cjs` | Claro, Escuro e Automático, cor da barra, sem piscar ao abrir, acompanhar o sistema |
| `teste-metas.cjs` | Fluxo completo de metas |
| `teste-contas.cjs` | Saldo das contas: cadastrar, negativo, lançar numa conta, data antiga e futura, corrigir, renomear, trocar de conta, excluir |
| `teste-importar.cjs` | Importar extrato: OFX em Windows-1252, categorias, fatura desmarcada, importar, reimportar sem duplicar, arquivo inválido, CSV de cartão e inverter sinais |
| `teste-ajustes.cjs` | Tela Ajustes no celular (via Mais) e no computador, seta ← de voltar no celular, tema, backup baixado como JSON válido, versão, e Android simulado (`window.androidBridge`) mostrando "App Android (APK)" e o texto certo no Backup |
| `teste-seguranca.cjs` | Criar PIN (fraco e diferente recusados), travar e destravar, PIN errado, começar travado, travar ao voltar, 5 erros = espera, modo discreto, backup com senha (exportar criptografado, senha errada, importar) e "Esqueci o PIN" |
| `teste-nuvem.cjs` | Sincronização com o Google simulado (o script responde `accounts.google.com` e `googleapis.com`): dois aparelhos, arquivo criptografado só na pasta do app, senha errada, junção sem duplicar, offline e volta da internet, desconectar |
| `teste-investir.cjs` | Travas, quizzes, reserva por perfil, cotações, chave da brapi, falha de rede, dívida cara travando de novo |
| `teste-nativo.cjs` | Build do Android: sem service worker e sem botão Instalar |
| `simular-atualizacao.sh` | Abre a versão A, publica a B, "volta para a tela" e confere que o app se atualizou sozinho |
| `cert-apk.py <apk>` | SHA-256 do certificado de assinatura v2 do APK (o `keytool` não lê a v2) |

O endereço é configurado por `GIRO_URL`. Por padrão, as baterias usam `http://localhost:4173/giro-financas/`; suba o servidor com `npx vite preview --port 4173 --base /giro-financas/`.

## Olhar os prints
Leia os PNGs gerados com a ferramenta de leitura de imagens. Confira no celular e no computador, nos modos claro e escuro. Erros já pegos assim:
- menu cortado;
- `capitalize` deixando "Novembro **De** 2026";
- "R$" afastado do valor;
- coluna espremida.

Para mostrar ao Alessandro, monte uma imagem lado a lado com o PIL e envie com `SendUserFile`.

## Conferir o APK publicado
```bash
curl -sSL -o /tmp/giro.apk https://github.com/alessandromiranda-dev/giro-financas/releases/download/android-latest/giro.apk
python3 .claude/skills/giro-financas/scripts/cert-apk.py /tmp/giro.apk
keytool -list -v -keystore android/app/giro-debug.keystore -storepass giro-debug -alias giro | grep SHA256
```
Os dois SHA-256 precisam ser iguais: `14:CD:C1:E6:…:8F:38:C7`. Se forem diferentes, o Android vai recusar atualizar o app.

## Conferir o site no ar
O site no ar é `https://alessandromiranda-dev.github.io/giro-financas/`, e o host `alessandromiranda-dev.github.io` precisa estar liberado na rede do ambiente. Compare o `assets/index-*.js` do `index.html` publicado com o da branch `gh-pages`:
```bash
git fetch origin gh-pages
git show FETCH_HEAD:index.html | grep -o 'assets/index-[^"]*'
```
