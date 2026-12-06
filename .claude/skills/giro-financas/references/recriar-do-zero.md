# Recriar o Giro do zero (guia de estudo)

Como o Giro foi construído, na ordem em que aconteceu (PR #1 a #9 em alessandromiranda-dev/giro-financas). Cada etapa tem:
- **o objetivo**;
- **os comandos** principais;
- **os arquivos** do repositório para ler, que são a "resposta" pronta;
- **o conceito** que ela ensina;
- **um exercício**.

Dá para seguir criando um projeto novo ao lado e comparando com o código do Giro.

## Sumário
0. [Preparar o computador](#0-preparar-o-computador)
1. [A base: React, regras de negócio e banco local](#1-a-base-react-regras-de-negócio-e-banco-local-pr-1)
2. [Virar PWA e publicar no GitHub Pages](#2-virar-pwa-e-publicar-no-github-pages-pr-1)
3. [Manter as dependências seguras](#3-manter-as-dependências-seguras-pr-2)
4. [Abrir mais rápido: code splitting](#4-abrir-mais-rápido-code-splitting-pr-3)
5. [Visual de app de banco](#5-visual-de-app-de-banco-pr-4)
6. [Modo escuro](#6-modo-escuro-pr-5)
7. [Metas e migração do banco](#7-metas-e-migração-do-banco-pr-6)
8. [Trilha de investimentos com dados da internet](#8-trilha-de-investimentos-com-dados-da-internet-pr-7)
9. [App Android (APK)](#9-app-android-apk-pr-8)
10. [Documentar para o futuro](#10-documentar-para-o-futuro-pr-9-e-seguinte)

---

## 0. Preparar o computador
- Instale o **Node 22** (nodejs.org), o **Git** e o **VS Code**. Crie uma conta no **GitHub**.
- Confira com `node -v` (precisa ser v22 ou mais) e `git --version`.

## 1. A base: React, regras de negócio e banco local (PR #1)
**Objetivo:** cadastrar receitas, despesas e dívidas e ver a sobra do mês.

```bash
npm create vite@latest giro -- --template react-ts
cd giro
npm install react-router-dom dexie dexie-react-hooks recharts
npm install -D tailwindcss@3 postcss autoprefixer vitest fake-indexeddb
npx tailwindcss init -p
```

**Arquivos para ler:**
- `src/domain/tipos.ts`: os tipos (Lancamento, Divida, Pendencia).
- `src/domain/fluxo.ts`: resumo do mês e histórico.
- `src/domain/dividas.ts`: avalanche, bola de neve e simulação.
- `src/domain/sobras.ts`: onde aplicar a sobra.
- `src/db/db.ts`: o banco Dexie.
- `src/hooks.ts`: `useLiveQuery` faz a tela atualizar sozinha quando o banco muda.
- `src/domain/domain.test.ts`: os testes.

**Conceitos:**
- **Separar regra de negócio da tela.** Tudo em `src/domain/` é função pura: recebe dados, devolve resultado, sem React. Assim dá para testar com Vitest sem abrir navegador.
- **IndexedDB:** um banco de dados dentro do navegador. O Dexie deixa ele simples. Não há servidor; os dados ficam no aparelho.
- **HashRouter** (`/#/dividas`): funciona em hospedagem estática como o GitHub Pages, que não sabe redirecionar rotas.

**Exercício:** crie uma categoria nova de despesa e um teste que confira o total dela em `gastosPorCategoria`.

## 2. Virar PWA e publicar no GitHub Pages (PR #1)
**Objetivo:** instalar como app e funcionar sem internet; publicar automaticamente.

```bash
npm install -D vite-plugin-pwa
```

**Arquivos para ler:**
- `vite.config.ts`: `VitePWA` com o manifest, os ícones e o `globPatterns` do Workbox.
- `src/components/Pwa.tsx`: o botão Instalar e o aviso de "pronto offline".
- `.github/workflows/deploy.yml`: testa, faz o build com `BASE_PATH=/giro-financas/` e publica na branch `gh-pages`.

**Conceitos:**
- **Service worker:** um script que guarda os arquivos do app no aparelho (precache) e responde mesmo offline.
- **Manifest:** nome, ícones e cores do app instalado.
- **Base path:** o site fica em `/giro-financas/`, então o build precisa saber disso.

**Exercício:** mude a cor `theme_color` do manifest, publique e veja a barra do celular mudar.

## 3. Manter as dependências seguras (PR #2)
**Objetivo:** zerar os alertas do Dependabot.

```bash
npm audit
npm install react-router-dom@^7 vite@^8 @vitejs/plugin-react@^6 vitest@^5 vite-plugin-pwa@^2
```

**Arquivos para ler:** o `"overrides"` no `package.json`. Ele força o `glob` corrigido dentro do `workbox-build`, que ainda pedia uma versão velha.

**Conceitos:**
- **Versão major** (6 → 7) pode quebrar a API: leia o changelog e rode os testes.
- **`overrides`:** troca uma dependência indireta quando o pacote do meio ainda não atualizou.

**Exercício:** rode `npm outdated` e descubra o que tem versão nova.

## 4. Abrir mais rápido: code splitting (PR #3)
**Objetivo:** tirar o aviso de arquivo acima de 500 kB.

**Arquivos para ler:** o `src/main.tsx`, onde cada página é `lazy(() => import('./pages/X'))` dentro de `<Suspense>`.

**Conceito:** o Vite separa cada página num arquivo que só é baixado quando aberto. O Recharts, que é grande, fica só no arquivo do Início.

**Exercício:** rode `npm run build` e compare o tamanho de `index-*.js` antes e depois de deixar uma página sem `lazy`.

## 5. Visual de app de banco (PR #4)
**Objetivo:** navegação de celular (abas embaixo e botão **+**), lançamento rápido e lista agrupada por dia.

```bash
npm install lucide-react
```

**Arquivos para ler:**
- `src/components/Layout.tsx`: menu lateral no computador e abas no celular.
- `src/components/ui.tsx`: o `Painel` deslizante, o `Segmentado`, o `Interruptor` e o `Vazio`.
- `src/components/NovoLancamento.tsx`: um *context* abre o formulário de qualquer tela.
- `src/components/categorias.tsx`: ícone e cor por categoria.
- `lerValor` em `src/domain/fluxo.ts`: entende 1.234,56, 1234,56 e 2.000.

**Conceitos:**
- **Mobile first:** classes `md:` do Tailwind para o computador.
- **Context do React:** compartilhar a função "abrir lançamento" entre as telas.
- **Campos de dinheiro como texto:** o `type="number"` atrapalha a vírgula brasileira.

**Exercício:** adicione uma categoria com ícone novo do lucide em `categorias.tsx`.

## 6. Modo escuro (PR #5)
**Objetivo:** Claro, Escuro ou Automático, sem piscar branco ao abrir.

**Arquivos para ler:**
- `tailwind.config.js`: as cores viram variáveis CSS (`rgb(var(--c-slate-500) / <alpha-value>)`), e a classe `.dark` troca os valores.
- `src/components/Tema.tsx`: guarda a escolha no `localStorage` e escuta `prefers-color-scheme`.
- O `<script>` no `index.html`: aplica o tema antes do React carregar.

**Conceito:** em vez de escrever `dark:` em cada elemento, mudar a paleta inteira de uma vez. Telas novas já nascem com os dois temas.

**Exercício:** troque a cor de fundo escura (`FUNDO_ESCURO`) e veja o app inteiro mudar.

## 7. Metas e migração do banco (PR #6)
**Objetivo:** objetivos com valor-alvo, prazo e histórico de guardar e retirar.

**Arquivos para ler:**
- `src/domain/metas.ts`: quanto guardar por mês.
- `src/pages/Metas.tsx`.
- `src/db/db.ts`: `this.version(2).stores({ metas: '++id' })`.
- `src/db/migracao.test.ts`: abre um banco da versão 1 e confere que nada se perdeu.
- `src/db/backup.test.ts`.

**Conceitos:**
- **Migração de banco:** quem já usa o app tem dados na versão antiga. Nunca apague; acrescente uma versão.
- **Testar com banco falso:** `fake-indexeddb` simula o IndexedDB no Node.
- **Compatibilidade de backup:** a importação aceita arquivos da versão 1 e da 2.

**Exercício:** adicione uma "cor" à meta e crie a `version(3)` com um teste de migração.

## 8. Trilha de investimentos com dados da internet (PR #7)
**Objetivo:** níveis com travas e quiz, taxas do dia e cotações.

**Arquivos para ler:**
- `src/domain/trilha.ts`: as travas.
- `src/content/trilha.ts`: os níveis, os quizzes e os ativos de exemplo.
- `src/domain/mercado.ts`: poupança, IR e leitura das respostas.
- `src/data/mercado.ts`: `fetch` com cache no `localStorage`.
- `src/pages/Investir.tsx`.
- `reg.update()` em `visibilitychange` (`src/components/Pwa.tsx`): faz o app instalado se atualizar ao voltar para a tela.

**Conceitos:**
- **CORS:** só dá para chamar do navegador as APIs que mandam `access-control-allow-origin`. O BCB e a brapi.dev mandam.
- **Cache para offline:** mostrar o último valor guardado quando a internet falha.
- **Chave de API no cliente:** fica só no aparelho, nunca no código nem no backup.
- **Responsabilidade:** recomendar ativo específico é atividade regulada pela CVM. Por isso os ativos aparecem como exemplos para estudar, com aviso.

**Exercício:** adicione a série do dólar (SGS 1) em "Taxas de hoje".

## 9. App Android (APK) (PR #8)
**Objetivo:** um `giro.apk` para instalar no celular, gerado automaticamente.

```bash
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli @capacitor/assets
npx cap add android
npx @capacitor/assets generate --android --iconBackgroundColor '#047857'
keytool -genkeypair -keystore android/app/giro-debug.keystore -alias giro -keyalg RSA -validity 10000
```

**Arquivos para ler:**
- `capacitor.config.ts`.
- `vite.config.ts`: `disable: process.env.CAPACITOR === '1'` tira o service worker do app nativo.
- `android/app/build.gradle`: `signingConfigs` e o `versionCode` vindo do `GITHUB_RUN_NUMBER`.
- `.github/workflows/android.yml`: JDK 21, `assembleDebug` e a release `android-latest`.

**Conceitos:**
- **Capacitor:** coloca o site dentro de um app nativo (WebView).
- **Assinatura:** o Android só atualiza o app se a nova versão tiver a mesma assinatura.
- **CI gera o binário:** não precisa de Android Studio no seu computador.

**Exercício:** troque o `appName` para "Giro Finanças", publique e veja o nome mudar no celular.

## 10. Documentar para o futuro (PR #9 e seguinte)
**Objetivo:** qualquer conversa nova do Claude Code já saber tudo do projeto.

**Arquivos para ler:** `.claude/skills/giro-financas/` (esta skill) e `docs/PASSO-A-PASSO.md`.

**Conceito:** uma skill é um `SKILL.md` com `name` e `description` no topo. O Claude lê a descrição para decidir quando usá-la. Detalhes longos ficam em `references/`, e ferramentas em `scripts/`.

**Exercício:** acrescente aqui a próxima funcionalidade que você criar.
